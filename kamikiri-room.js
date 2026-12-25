// kamikiri-room.js — 紙切りのゲーム「カミキリ」（public/kamikiri/）の対戦の部屋
//
// 遊び（敵・切る・当たり）は1人ずつ手元の端末で動く。ここが受け持つのは、
//   部屋の番号・名簿・準備OK・はじまりの合図・送った紙の届け先・レースの今いる所・順位
//   協力の時の、みんなで分けあう数（のこりの紙・ボスの体力）と、たおれた人・助けた人
// だけ。遊びの中身は何も知らない。
//
// 遊び方（kind）：duel＝生き残り・race＝レース・boss＝ボスラッシュの速さくらべ・coop＝協力エンドレス・cobo＝協力ボスラッシュ
//
// ・知らない人どうしは組ませない（大切なこと4）。入れるのは、番号かQRを教えてもらった人だけ
// ・全員が「準備OK」を押すまで始まらない（大切なこと6）
// ・何も残さない。部屋はメモリの中だけで、だれもいなくなれば1分で消える。DBには触らない
//   （協力の結果だけは、opts.onTeam があれば知らせる。ランキングにのせるかは、名前を付けた本人が決める）
// ・socket.io の /kamikiri だけを使う。あつまれの部屋（realtime.js）とは混ざらない
//
// 端末 → サーバー（どれも返事つき。返事は { ok, … }・だめな時は { ok:false, why }）
//   create { name, bug, c }         … 部屋を作って入る。c は見た目（色・帽子・マント・めがね）の数。**作る人だけ、ログインがいる**（決まりは host-gate.js。入る人は要らない）
//                                     断る時は why が login（ログインしていない）・many（開きすぎ）・stopped（止められた人）・busy
//   join   { code, name, bug, c }   … 入る。{ code, id, key } なら、切れた人が同じ席へもどる
//   bug    { bug, c } / ready { on } … 虫と見た目を変える・準備OK
//   cut    { n }                    … まとめて切ったので、n枚を相手へ送る。返事の to が届け先の名前
//   stat   { hp, wave, left, q }    … いまのようす（ほかの人の画面に出すだけ。勝ち負けには使わない）
//                                     協力では left＝手元の紙・q＝もらった数・k＝切った数・f＝友だちの虫が切ってくれた数（人ごと）・m＝まとめ切りの最高
//   rule   { kind, course }         … 遊び方を変える。部屋の先頭の人だけ
//   run    { d, u, ms }             … レース：飛んだ先。ボスラッシュ：何体目のどこまで。ほかの人の画面に出すだけ
//   goal   { ms }                   … レース・ボスラッシュ：終わった。タイムは端末のもの（サーバーの時計と大きくちがえば直す）
//   out / leave                     … 力つきた・ぬける
//   ここから協力だけ（w＝いま何枚目か。ずれていたら通さない）
//   take   { w, n, all }            … みんなの紙の山から n枚もらう。返事の n がもらえた数。all はこの枚数に出る全部の数
//   give   { w, n }                 … 手元の紙を n枚、山へもどす
//   beg    { w }                    … 山も手元も空。いちばん多く残っている人に、半分もどしてもらう
//   hit    { w, d, end }            … ボスの体力を d（0〜1）へらした。end＝たおした
//   fly    { s, w, l }              … 飛んだ線。ほかの人のマットの上でも、同じように飛ぶ
//   down   { w, a, b } / help { id } … たおれた・助けた
//   picked                          … 文房具を選び終わった
// サーバー → 端末
//   state … 部屋の全部 / count { ms, seed, kind, course } / go { seed, kind, course } / in { n, name } / live / down /
//   sudden { lv, ms } / run { id, d, u, ms } / fin { id, name, ms, rank, left } / end { list, why, n }
//   協力だけ：wave { n, k } … 次の枚数へ（kは人数）/ clear { n } … 全部切った・ボスをたおした / team … みんなのようす /
//   aid { id, h } … ボスの体力の残り / fly { id, s, w, l } / fell { id, name, a, b } / up { id, by, name } / share { n } /
//   rank { b, id } … おしまいの後、1人ずつに。ランキング（kamikiri-rank.js）へ出す時の整理券

'use strict';

const crypto = require('crypto');
const { createHostGate } = require('./host-gate');
const NameFilter = require('./public/js/name-filter.js');

const TIMES = {
  countMs: 3000,        // 3・2・1
  awayMs: 15000,        // 対戦中に切れた人を待つ長さ
  lobbyAwayMs: 12000,   // 待合で切れた人を待つ長さ
  emptyMs: 60000,       // だれもいない部屋を消すまで
  suddenMs: 100000,     // 大詰め（全員に紙が降りはじめ、体力の上限も下がっていく）まで
  suddenStepMs: 10000,  // 大詰めが1段きびしくなる間
  closeMs: 90000,       // 大詰めから時間切れまで。残った人は、送った枚数の多い順
  raceTailMs: 30000,    // レース：1人目がゴールしてから、終わりにするまで
  raceMaxMs: 240000,    // レース：だれもゴールしなくても終わりにするまで
  bossTailMs: 60000,    // ボスラッシュ：1人目が終わってから、終わりにするまで
  bossMaxMs: 900000,    // ボスラッシュ：だれも終わらなくても終わりにするまで
  pickMs: 24000,        // 協力：文房具を選ぶのを待つ長さ
  pick0Ms: 60000,       // 協力ボスラッシュ：はじめに3つ選ぶのを待つ長さ
  quietMs: 6000,        // 協力：画面を閉じている（ようすが届かない）人を、待たないことにするまで
  teamAwayMs: 60000,    // 協力：切れた人の席をとっておく長さ（待たずに先へ進めるので、長くてよい）
  teamMaxMs: 7200000,   // 協力：つけっぱなしの部屋を終わりにするまで
  liveMs: 400           // ようすを配る間
};
const MAX_PLAYERS = 8;
const MAX_ROOMS = 200;
const MAX_SEND = 12;    // 1回で送れる枚数
const HP = 4;
const COURSES = 5;      // レースのコースの数（1〜5。0は、毎回ちがう「おまかせ」）
const KINDS = ['duel', 'race', 'boss', 'coop', 'cobo'];
const RUNS = ['race', 'boss'];     // 「どこまで進んだか」と「終わった時間」で決まる遊び方
const TEAMS = ['coop', 'cobo'];    // 協力
const TEAM_BOSSES = 10;            // 協力ボスラッシュの、ボスの数（ひとりの時の9体と、最後にプリンター）
const MAX_POOL = 3000;             // 協力：1枚（1ステージ）に出る紙の数の上限

const intIn = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const bugId = (v) => (/^[a-z]{1,12}$/.test(String(v || '')) ? String(v) : 'goma');
const lookNo = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < 1e7 ? n : 0; };   // 見た目（色・帽子・マント・めがねを1つの数にした物）。中身の意味は画面だけが知っている

class KamikiriRooms {
  /** opts: { times, now, seed }。検査だけが時間を縮める（遊びの数字は変えない・落とし穴24） */
  constructor(opts) {
    const o = opts || {};
    this.t = Object.assign({}, TIMES, o.times || {});
    this.now = o.now || (() => Date.now());
    this.seed = o.seed || (() => crypto.randomInt(1, 1e9));
    this.rooms = new Map();
  }

  // ---- 部屋に入る ----
  create(p, owner) {
    if (this.rooms.size >= MAX_ROOMS) return { ok: false, why: 'busy' };
    const c = NameFilter.check(p && p.name);
    if (!c.ok) return { ok: false, why: c.reason };
    let code;
    for (let i = 0; i < 60 && (!code || this.rooms.has(code)); i++) code = String(crypto.randomInt(0, 10000)).padStart(4, '0');
    if (this.rooms.has(code)) return { ok: false, why: 'busy' };
    const room = { code, phase: 'lobby', players: [], seed: 0, startAt: 0, lv: 0, emptyAt: 0, dirty: false, liveAt: 0,
      kind: 'duel', course: 1, goalAt: 0, co: null, owner: owner || null };      // owner … 作った人のアカウントの番号。画面へは送らない
    this.rooms.set(code, room);
    return this.seat(room, c.name, p);
  }

  join(p) {
    const room = this.rooms.get(String((p && p.code) || ''));
    if (!room) return { ok: false, why: 'none' };
    if (p.id) {                                            // 切れた人が、同じ席へもどる
      const me = room.players.find((q) => q.id === p.id && q.key === p.key);
      return me ? { ok: true, room, me, back: true } : { ok: false, why: 'none' };
    }
    const c = NameFilter.check(p.name);
    if (!c.ok) return { ok: false, why: c.reason };
    if (room.players.length >= MAX_PLAYERS) return { ok: false, why: 'full' };
    return this.seat(room, c.name, p);
  }

  seat(room, name, p) {
    const me = {
      id: crypto.randomBytes(5).toString('hex'), key: crypto.randomBytes(12).toString('hex'),
      name: NameFilter.dedupe(name, room.players.map((q) => q.name)), bug: bugId(p && p.bug), c: lookNo(p && p.c),
      sock: null, awayAt: this.now(), ready: false, playing: false, alive: false, rank: 0, win: 0,
      hp: HP, wave: 1, left: 0, q: 0, sent: 0, last: '', d: 0, ms: 0, tokens: 10, tokenAt: this.now(),
      have: 0, got: 0, tookAt: 0, statAt: 0, quiet: false, down: false, picked: false, kills: 0, cutBy: {}, best: 0, helps: 0, falls: 0
    };
    room.players.push(me);
    return { ok: true, room, me };
  }

  /** ほかの人に見せてよい形。key とつながりの印は出さない */
  view(room) {
    return {
      code: room.code, phase: room.phase, kind: room.kind, course: room.course,
      co: room.co && { n: room.co.n, sub: room.co.sub, k: room.co.k, pool: room.co.pool, h: room.co.boss },
      players: room.players.map((q) => ({ id: q.id, name: q.name, bug: q.bug, c: q.c, on: !!q.sock, ready: q.ready, playing: q.playing,
        alive: q.alive, rank: q.rank, win: q.win, hp: q.hp, wave: q.wave, left: q.left, q: q.q, d: q.d, ms: q.ms,
        down: q.down, picked: q.picked, kills: q.kills }))
    };
  }

  /** 遊び方を変える。待合の間だけ・部屋の先頭の人だけ。変わったら、全員の準備OKは取り消す（知らないうちに始まらないように） */
  rule(room, me, p) {
    if (room.phase !== 'lobby') return { ok: false, why: 'phase' };
    if (room.players[0] !== me) return { ok: false, why: 'host' };
    const kind = p && KINDS.includes(p.kind) ? p.kind : 'duel', course = p && p.course !== undefined ? intIn(p.course, 0, COURSES) : room.course;
    if (kind === room.kind && course === room.course) return { ok: true, same: true };
    room.kind = kind; room.course = course; room.players.forEach((q) => { q.ready = false; });
    return { ok: true };
  }

  // ---- はじめる ----
  begin(room) {
    room.phase = 'play'; room.startAt = this.now(); room.lv = 0; room.goalAt = 0;
    room.players.forEach((q) => Object.assign(q, { playing: q.ready, alive: q.ready, ready: false, rank: 0, hp: HP, wave: 1, left: 0, q: 0, sent: 0, last: '', d: 0, ms: 0,
      have: 0, got: 0, statAt: room.startAt, quiet: false, down: false, picked: false, kills: 0, cutBy: {}, best: 0, helps: 0, falls: 0 }));
    room.co = null;
    if (TEAMS.includes(room.kind)) {                       // 協力エンドレスは1枚目から。協力ボスラッシュは、先に文房具を選ぶ
      room.co = { n: 0, sub: 'pick', k: 1, pool: null, boss: 1, pickAt: room.startAt + this.t.pick0Ms, shareAt: 0, dirty: true, all: 0 };
      room.co.k = room.co.all = this.mates(room).length;
      if (room.kind === 'coop') this.nextWave(room);
    }
  }

  // ---- 遊んでいる間 ----
  /** n枚を、まだ残っている相手へ。相手は順番に回す（1人に集まらない）。早すぎる連打はためた分だけ通す */
  cut(room, me, n) {
    const k = Math.floor(Number(n));
    if (room.phase !== 'play' || room.kind !== 'duel' || !me.alive || !(k >= 1)) return { ok: false, why: 'phase' };
    const t = this.now();
    me.tokens = Math.min(10, me.tokens + (t - me.tokenAt) / 1000 * 3); me.tokenAt = t;
    if (me.tokens < 1) return { ok: false, why: 'fast' };
    me.tokens -= 1;
    const foes = room.players.filter((q) => q.alive && q !== me);
    if (!foes.length) return { ok: false, why: 'phase' };
    const i = foes.findIndex((q) => q.id === me.last), to = foes[(i + 1) % foes.length], m = Math.min(MAX_SEND, k);
    me.last = to.id; me.sent += m;
    return { ok: true, to, n: m };
  }

  // ---- レースの間 ----
  /** 飛んだ先。後ろへ下がることもあるので、順位に使う距離は「いちばん進んだ所」 */
  run(room, me, p) {
    if (room.phase !== 'play' || !RUNS.includes(room.kind) || !me.alive || me.ms) return null;
    const d = intIn(p.d, -200, 60000), u = Math.max(0, Math.min(1, Number(p.u) || 0)), ms = intIn(p.ms, 0, 2000);
    me.d = Math.max(me.d, d);
    return { id: me.id, d, u: Math.round(u * 1000) / 1000, ms };
  }

  /** ゴールした。タイムは端末の時計（通信の遅れで損をしない）。サーバーの時計より先へは進めず、15秒より前にもできない（ゴールした時に切れていた人は、つなぎ直してから届くので、その分の幅） */
  goal(room, me, p) {
    if (room.phase !== 'play' || !RUNS.includes(room.kind) || !me.alive || me.ms) return null;
    const t = this.now(), el = t - room.startAt;
    me.ms = Math.max(1, Math.min(el, Math.max(el - 15000, intIn(p.ms, 1, 3600000))));
    if (!room.goalAt) room.goalAt = t;
    return { id: me.id, name: me.name, ms: me.ms, rank: room.players.filter((q) => q.ms && q.ms < me.ms).length + 1, left: Math.max(0, this.tail(room) - (t - room.goalAt)) };
  }

  tail(room) { return room.kind === 'boss' ? this.t.bossTailMs : this.t.raceTailMs; }

  /** レースの決着。ゴールした人はタイムの速い順、まだの人は進んだ順、ぬけた・切れた人は最後 */
  raceUp(room, why) {
    room.players.filter((q) => q.playing).sort((a, b) => (a.ms ? 0 : 1) - (b.ms ? 0 : 1) || (a.ms - b.ms) || (b.alive - a.alive) || b.d - a.d).forEach((q, i) => { q.rank = i + 1; });
    return this.close(room, why);
  }

  stat(room, me, s) {
    if (room.phase !== 'play' || !me.alive) return;
    if (room.co) {                                         // 協力：手元の紙の数は、いまの枚数で、もらった数が合っている時だけ信じる（行きちがいで、早く終わらせない）
      const co = room.co;
      me.statAt = this.now(); me.quiet = false;
      me.kills = intIn(s && s.k, 0, 1e6);
      for (const q of room.players) if (q !== me && s && s.f && typeof s.f === 'object' && Object.prototype.hasOwnProperty.call(s.f, q.id)) me.cutBy[q.id] = intIn(s.f[q.id], 0, 1e6);   // 自分のマットで、友だちの虫が切った数
      me.best = intIn(s && s.m, 0, 9999); co.dirty = true;
      if (me.down || intIn(s && s.wave, 0, 9999) !== co.n) return;
      me.hp = intIn(s && s.hp, 0, 9);
      if (co.sub === 'fight' && (intIn(s && s.q, -1e6, 1e6) === me.got || this.now() - me.tookAt > 4000)) me.have = intIn(s && s.left, 0, 999);   // 4秒たっても合わない時は、手元の数を信じる（止まったままにしない）
      return;
    }
    me.hp = intIn(s && s.hp, 0, 9); me.wave = intIn(s && s.wave, 1, 999); me.left = intIn(s && s.left, 0, 999); me.q = intIn(s && s.q, 0, 999);
    room.dirty = true;
  }

  /** 力つきた。順位は「その時まだ残っている人数＋1」 */
  out(room, me) {
    if (room.phase !== 'play' || !me.alive) return null;
    me.alive = false; me.hp = 0; me.rank = room.players.filter((q) => q.alive).length + 1;
    return me;
  }

  remove(room, me) {
    const i = room.players.indexOf(me);
    if (i >= 0) room.players.splice(i, 1);
  }

  // ---- 協力 ----
  mates(room) { return room.players.filter((q) => q.alive); }

  /** 協力の頼みを通してよいか。遊んでいる間・いまの枚数の時だけ */
  fighting(room, me, w) { const co = room.co; return !!(room.phase === 'play' && co && co.sub === 'fight' && me.alive && !me.down && intIn(w, 0, 9999) === co.n); }

  /** 次の枚数（ボス）へ。たおれていた人も、ここで起きる */
  nextWave(room) {
    const co = room.co, l = this.mates(room);
    Object.assign(co, { n: co.n + 1, sub: 'fight', pool: null, boss: 1, k: Math.max(1, l.filter((q) => q.sock).length), dirty: true });
    l.forEach((q) => Object.assign(q, { have: 0, got: 0, down: false, picked: false, wave: co.n }));
    return { n: co.n, k: co.k };
  }

  /** 紙の山から取る。山の大きさは、最初に取りに来た人の数え方で決める（全員が同じ計算をしている） */
  take(room, me, p) {
    if (!this.fighting(room, me, p.w)) return { ok: false, why: 'phase' };
    const co = room.co;
    if (co.pool === null) co.pool = intIn(p.all, 1, MAX_POOL);
    const n = Math.min(intIn(p.n, 1, 60), co.pool);
    co.pool -= n; me.have += n; me.got += n; me.tookAt = this.now(); co.dirty = true;
    return { ok: true, n };
  }

  give(room, me, p) {
    if (!this.fighting(room, me, p.w) || room.co.pool === null) return { ok: false, why: 'phase' };
    const n = Math.min(intIn(p.n, 0, 99), MAX_POOL - room.co.pool);
    room.co.pool += n; me.have = Math.max(0, me.have - n); me.got -= n; me.tookAt = this.now(); room.co.dirty = true;
    return { ok: true, n };
  }

  /** 山も手元も空の人のために、いちばん多く残っている人へ「半分もどして」と頼む */
  beg(room, me, p) {
    const co = room.co, t = this.now();
    if (!this.fighting(room, me, p.w) || co.pool !== 0 || me.have || t - co.shareAt < 700) return null;
    const q = this.mates(room).filter((x) => x !== me && x.sock && !x.down).sort((a, b) => b.have - a.have)[0];
    if (!q || q.have < 4) return null;
    co.shareAt = t;
    return { to: q, n: Math.floor(q.have / 2) };
  }

  /** ボスの体力は、みんなで1つ */
  hit(room, me, p) {
    if (!this.fighting(room, me, p.w)) return { ok: false, why: 'phase' };
    const d = Math.max(0, Math.min(1, Number(p.d) || 0)), co = room.co;
    co.boss = p.end === true ? 0 : Math.max(0, co.boss - d); co.dirty = true;
    return { ok: true, h: Math.round(co.boss * 1e4) / 1e4 };
  }

  /** 画面を閉じている人がいても、ほかの人が止まらないようにする。その人の紙は山へもどし、起きてくるまで数に入れない */
  hush(room) {
    const t = this.now();
    this.mates(room).filter((q) => q.sock && !q.quiet && t - q.statAt >= this.t.quietMs).forEach((q) => { q.quiet = true; this.release(room, q); });
  }

  /** 手元の紙を、山へもどす（たおれた・切れた・ぬけた・画面を閉じた時） */
  release(room, me) { const co = room.co; if (co && co.pool !== null) co.pool += me.have; me.have = 0; me.got = 0; if (co) co.dirty = true; }

  fall(room, me, p) {
    if (!this.fighting(room, me, p.w)) return null;
    this.release(room, me); me.down = true; me.hp = 0; me.falls += 1;
    return { id: me.id, name: me.name, a: intIn(p.a, 0, 1000), b: intIn(p.b, 0, 1000) };
  }

  help(room, me, p) {
    const q = room.players.find((x) => x.id === p.id);
    if (!this.fighting(room, me, room.co && room.co.n) || !q || !q.alive || !q.down) return null;
    q.down = false; q.hp = 2; q.have = 0; q.got = 0; me.helps += 1; room.co.dirty = true;
    return { id: q.id, by: me.id, name: me.name };
  }

  /** 飛んだ線。[x1,y1,x2,y2,…] を 0〜1000 で。長すぎる・こわれた物は通さない */
  fly(room, me, p) {
    if (room.phase !== 'play' || !room.co || !me.alive || me.down || !Array.isArray(p.s) || p.s.length < 4 || p.s.length > 40 || p.s.length % 4) return null;
    return { id: me.id, s: p.s.map((v) => intIn(v, 0, 1000)), w: intIn(p.w, 4, 80), l: intIn(p.l, 0, 3) };
  }

  /**
   * 協力の数え直し。紙・ボス・人のどれが変わった時も、**ここ1か所だけ**を通す。
   * 返り値：{ list }（おしまい）・{ clear }（全部切った）・{ wave }（次へ）・null
   */
  team(room) {
    const co = room.co, l = this.mates(room);
    if (room.phase !== 'play' || !co || !l.length) return null;
    if (co.sub === 'fight') {
      if (l.some((q) => q.down) && l.every((q) => q.down || q.quiet)) return this.teamEnd(room, 'down');
      if (!(co.boss <= 0 || (co.pool === 0 && l.every((q) => !q.have)))) return null;
      if (room.kind === 'cobo' && co.n >= TEAM_BOSSES) return this.teamEnd(room, 'win');
      co.sub = 'pick'; co.pickAt = this.now() + this.t.pickMs; co.dirty = true;
      l.forEach((q) => Object.assign(q, { down: false, picked: false, have: 0, got: 0 }));
      return { clear: { n: co.n } };
    }
    if (this.now() < co.pickAt && !l.filter((q) => q.sock && !q.quiet).every((q) => q.picked)) return null;
    if (!l.some((q) => q.sock)) return null;              // 全員が切れている間は、進めない
    return { wave: this.nextWave(room) };
  }

  /** 協力のおしまい。順位は付けない（close が、切った数の多い順に並べるだけ） */
  teamEnd(room, why) {
    const n = room.co.n, kind = room.kind, max = room.co.all, ms = this.now() - room.startAt, l = room.players.filter((q) => q.playing), all = l.map((q) => q.kills + l.reduce((a, x) => a + (x === q ? 0 : x.cutBy[q.id] || 0), 0));
    l.forEach((q, i) => { q.rank = 0; q.kills = all[i]; });              // 切った数は、だれのマットの紙でも、切った人の分に数える
    // ランキングの数：協力エンドレスは「枚数 → 切った紙」、協力ボスラッシュは「たおしたボスの数」（同じなら速い順）
    const cut = Math.min(99999, all.reduce((a, b) => a + b, 0)), team = kind === 'coop' ? { kind, v: n * 100000 + cut } : { kind, v: why === 'win' ? TEAM_BOSSES : Math.max(0, n - 1) };
    return Object.assign(this.close(room, why), { n, team: Object.assign(team, { t: Math.max(1, ms), w: n, n: Math.max(1, max) }) });
  }

  /**
   * 人が減った・準備が変わった後の数え直し。**ここ1か所だけ**（落とし穴17）。
   * 返り値：'count'（数え始める）・'stop'（数えるのをやめる）・{ list }（決着）・null
   */
  settle(room) {
    const on = room.players.filter((q) => q.sock);
    if (room.phase === 'lobby') {
      if (on.length < 2 || !on.every((q) => q.ready)) return null;
      room.phase = 'count'; room.seed = this.seed(); room.startAt = this.now() + this.t.countMs;
      return 'count';
    }
    if (room.phase === 'count') {
      if (room.players.filter((q) => q.ready && q.sock).length >= 2) return null;
      room.phase = 'lobby';
      return 'stop';
    }
    const left = room.players.filter((q) => q.alive);
    if (room.co) return left.length ? null : this.teamEnd(room, 'down');
    if (RUNS.includes(room.kind)) return left.length < 2 || left.every((q) => q.ms) ? this.raceUp(room, left.every((q) => q.ms) ? 'goal' : 'last') : null;
    if (left.length > 1) return null;
    if (left[0]) left[0].rank = 1;
    return this.close(room, 'last');
  }

  /** 時間切れ。残っている人を、送った枚数の多い順（同じなら体力の多い順）に並べる */
  timeUp(room) {
    room.players.filter((q) => q.alive).sort((a, b) => b.sent - a.sent || b.hp - a.hp).forEach((q, i) => { q.rank = i + 1; });
    return this.close(room, 'time');
  }

  /** 決着。順位を配る形にして、部屋を待合へもどす */
  close(room, why) {
    const list = room.players.filter((q) => q.playing).sort((a, b) => a.rank - b.rank || b.kills - a.kills);
    if (list[0] && list[0].rank === 1) list[0].win += 1;
    room.phase = 'lobby'; room.co = null;
    room.players.forEach((q) => { q.playing = false; q.alive = false; q.ready = false; });
    return { why, list: list.map((q) => ({ id: q.id, name: q.name, rank: q.rank, sent: q.sent, d: q.d, ms: q.ms, kills: q.kills, best: q.best, helps: q.helps, falls: q.falls })) };
  }
}

/** つなぎ。返り値の stop() は検査の後片づけ用 */
function mountKamikiri(app, io, opts) {
  const R = new KamikiriRooms(opts), onTeam = opts && opts.onTeam;
  const nsp = io.of('/kamikiri');
  const flow = (room) => 'kk:' + room.code;
  // 部屋を作ってよい人か。決まりは、あつまれの全部のゲームで1つ（host-gate.js）
  const door = (io.hostGate || createHostGate()).game('kamikiri', {
    rooms: () => R.rooms.values(), owner: (room) => room.owner, empty: (room) => !room.players.some((q) => q.sock),
    // とじる：部屋を消して、つながりを切る。画面は自分でつなぎ直して「部屋がなくなった」と出る
    close: (room) => { R.rooms.delete(room.code); room.players.forEach((q) => { const c = q.sock && nsp.sockets.get(q.sock); if (c) c.conn.close(); }); }
  });
  const state = (room) => nsp.to(flow(room)).emit('state', R.view(room));

  /** 人数や準備が変わった後は、必ずここを通す（切れた・ぬけた・力つきた・準備OK、のどれでも同じ） */
  function after(room) {
    const r = R.settle(room);
    if (r === 'count') nsp.to(flow(room)).emit('count', { ms: R.t.countMs, seed: room.seed, kind: room.kind, course: room.course });
    state(room);
    finish(room, r);
    team(room);
  }
  function finish(room, r) {
    if (!r || !r.list) return;
    nsp.to(flow(room)).emit('end', { list: r.list, why: r.why, n: r.n || 0 });
    if (!r.team || !r.team.v || !onTeam) return;
    let ids = [];
    try { ids = onTeam(r.team) || []; } catch (e) { console.error('[kamikiri] 協力の結果をランキングへ渡す所で例外:', e.message); }
    room.players.filter((q) => q.sock && r.list.some((x) => x.id === q.id)).forEach((q, i) => { if (ids[i]) nsp.to(q.sock).emit('rank', { b: r.team.kind, id: ids[i] }); });
  }
  /** 協力：数え直して、変わったことを知らせる */
  function team(room) {
    const r = R.team(room);
    if (!r) return;
    if (r.wave) nsp.to(flow(room)).emit('wave', r.wave);
    if (r.clear) nsp.to(flow(room)).emit('clear', r.clear);
    if (r.list) { state(room); finish(room, r); }
  }
  function fall(room, me) {
    const q = R.out(room, me);
    if (q) nsp.to(flow(room)).emit('down', { id: q.id, name: q.name, rank: q.rank });
  }
  function leave(room, me) { R.release(room, me); fall(room, me); R.remove(room, me); after(room); }

  nsp.on('connection', (s) => {
    const at = () => { const a = s.data.at; return a && R.rooms.get(a.room.code) === a.room && a.room.players.includes(a.me) && a.me.sock === s.id ? a : null; };
    /** 1つの頼みで例外が出ても、サーバーは落とさない（つないだだけの人が、あつまれを止められないように） */
    let gas = 60, gasAt = R.now();                          // 頼みの出しすぎを止める（ふつうに遊ぶ分には届かない量）
    const on = (ev, fn) => s.on(ev, (d, cb) => {
      const back = typeof cb === 'function' ? cb : typeof d === 'function' ? d : () => {};
      const t = R.now(); gas = Math.min(60, gas + (t - gasAt) / 1000 * 20); gasAt = t;
      if (gas < 1) return back({ ok: false, why: 'fast' });
      gas -= 1;
      try { back(fn(d && typeof d === 'object' ? d : {}) || { ok: false, why: 'none' }); }
      catch (e) { console.error('[kamikiri] ' + ev + ' で例外:', e); back({ ok: false, why: 'error' }); }
    });
    const inRoom = (fn) => (d) => { const a = at(); return a ? fn(a.room, a.me, d) : { ok: false, why: 'none' }; };
    const enter = (r) => {
      if (!r.ok) return r;
      const was = at();
      if (was && was.me !== r.me) { s.leave(flow(was.room)); leave(was.room, was.me); }   // 前の部屋に入ったままにしない
      if (r.back) { R.release(r.room, r.me); r.me.statAt = R.now(); r.me.quiet = false; }   // もどった人の手元は、空から数え直す
      r.me.sock = s.id; r.me.awayAt = 0; r.room.emptyAt = 0; s.data.at = { room: r.room, me: r.me }; s.join(flow(r.room));
      state(r.room);
      return { ok: true, code: r.room.code, id: r.me.id, key: r.me.key, state: R.view(r.room) };
    };
    let last = 0;
    // 部屋を作り続ける・番号を当てずっぽうに試す、を遅くする（席へもどる頼みは数えない。もどれなかった時、すぐ入り直すので）
    const slow = (fn) => (d) => { if (!d.id) { const t = R.now(); if (t - last < 400) return { ok: false, why: 'busy' }; last = t; } return fn(d); };

    on('create', slow((d) => { const h = door.check(s.request && s.request.session); return h.ok ? enter(R.create(d, h.userId)) : { ok: false, why: h.why }; }));
    on('join', slow((d) => enter(R.join(d))));
    on('bug', inRoom((room, me, d) => { me.bug = bugId(d.bug); me.c = lookNo(d.c); state(room); return { ok: true }; }));
    on('ready', inRoom((room, me, d) => {
      if (room.phase !== 'lobby') return { ok: false, why: 'phase' };
      me.ready = !!d.on; after(room); return { ok: true };
    }));
    on('rule', inRoom((room, me, d) => { const r = R.rule(room, me, d); if (r.ok && !r.same) after(room); return r; }));
    on('run', inRoom((room, me, d) => {
      const r = R.run(room, me, d);
      if (!r) return { ok: false, why: 'phase' };
      s.to(flow(room)).emit('run', r);
      return { ok: true };
    }));
    on('goal', inRoom((room, me, d) => {
      const r = R.goal(room, me, d);
      if (!r) return { ok: false, why: 'phase' };
      nsp.to(flow(room)).emit('fin', r); after(room);
      return { ok: true, rank: r.rank, ms: r.ms };
    }));
    on('cut', inRoom((room, me, d) => {
      const r = R.cut(room, me, d.n);
      if (!r.ok) return r;
      if (r.to.sock) nsp.to(r.to.sock).emit('in', { n: r.n, name: me.name });
      return { ok: true, to: r.to.name, n: r.n };
    }));
    on('stat', inRoom((room, me, d) => { R.stat(room, me, d); if (room.co) team(room); return { ok: true }; }));
    // 協力
    on('take', inRoom((room, me, d) => R.take(room, me, d)));
    on('give', inRoom((room, me, d) => R.give(room, me, d)));
    on('beg', inRoom((room, me, d) => { const r = R.beg(room, me, d); if (r) nsp.to(r.to.sock).emit('share', { n: r.n }); return { ok: !!r }; }));
    on('hit', inRoom((room, me, d) => { const r = R.hit(room, me, d); if (r.ok) { s.to(flow(room)).emit('aid', { id: me.id, h: r.h }); team(room); } return r; }));
    on('fly', inRoom((room, me, d) => { const r = R.fly(room, me, d); if (r) s.to(flow(room)).emit('fly', r); return { ok: !!r }; }));
    on('down', inRoom((room, me, d) => { const r = R.fall(room, me, d); if (r) { s.to(flow(room)).emit('fell', r); team(room); } return { ok: !!r }; }));
    on('help', inRoom((room, me, d) => { const r = R.help(room, me, d); if (r) nsp.to(flow(room)).emit('up', r); return { ok: !!r }; }));
    on('picked', inRoom((room, me) => { if (!room.co || room.co.sub !== 'pick' || !me.alive) return { ok: false, why: 'phase' }; me.picked = true; room.co.dirty = true; team(room); return { ok: true }; }));
    on('out', inRoom((room, me) => { fall(room, me); after(room); return { ok: true }; }));
    on('leave', inRoom((room, me) => { s.data.at = null; s.leave(flow(room)); leave(room, me); return { ok: true }; }));
    s.on('disconnect', () => {
      const a = at();
      if (!a) return;
      a.me.sock = null; a.me.awayAt = R.now(); R.release(a.room, a.me);
      after(a.room);
    });
  });

  function sweep() {
    const t = R.now();
    R.rooms.forEach((room, code) => {
      if (room.phase === 'count' && t >= room.startAt) { R.begin(room); state(room); nsp.to(flow(room)).emit('go', { seed: room.seed, kind: room.kind, course: room.course }); }
      const wait = room.phase !== 'play' ? R.t.lobbyAwayMs : room.co ? R.t.teamAwayMs : R.t.awayMs;
      room.players.filter((q) => !q.sock && t - q.awayAt >= wait).forEach((q) => leave(room, q));
      if (room.phase === 'play' && room.co) {
        if (t - room.startAt >= R.t.teamMaxMs) { const r = R.teamEnd(room, 'time'); state(room); finish(room, r); return; }
        R.hush(room); team(room);
        const co = room.co;
        if (co && co.dirty && t - room.liveAt >= R.t.liveMs) { co.dirty = false; room.liveAt = t; nsp.to(flow(room)).emit('team', { n: co.n, pool: co.pool, h: co.boss, l: R.mates(room).map((q) => [q.id, q.hp, q.have, q.down ? 1 : 0, q.kills, q.picked ? 1 : 0]) }); }
      } else if (room.phase === 'play' && RUNS.includes(room.kind)) {
        if ((room.goalAt && t - room.goalAt >= R.tail(room)) || t - room.startAt >= (room.kind === 'boss' ? R.t.bossMaxMs : R.t.raceMaxMs)) { const r = R.raceUp(room, 'time'); state(room); finish(room, r); return; }
      } else if (room.phase === 'play') {
        const lv = Math.max(0, 1 + Math.floor((t - room.startAt - R.t.suddenMs) / R.t.suddenStepMs));
        if (t - room.startAt >= R.t.suddenMs + R.t.closeMs) { const r = R.timeUp(room); state(room); finish(room, r); return; }
        if (lv > room.lv) { room.lv = lv; nsp.to(flow(room)).emit('sudden', { lv, ms: room.startAt + R.t.suddenMs + R.t.closeMs - t }); }
        if (room.dirty && t - room.liveAt >= R.t.liveMs) { room.dirty = false; room.liveAt = t; nsp.to(flow(room)).emit('live', room.players.filter((q) => q.playing).map((q) => [q.id, q.hp, q.wave, q.left, q.q])); }
      }
      if (room.players.some((q) => q.sock)) room.emptyAt = 0;
      else if (!room.emptyAt) room.emptyAt = t;
      else if (t - room.emptyAt >= R.t.emptyMs) R.rooms.delete(code);
    });
  }
  const timer = setInterval(() => { try { sweep(); } catch (e) { console.error('[kamikiri] 見回りで例外:', e); } }, (opts && opts.sweepMs) || 200);
  if (timer.unref) timer.unref();
  return { rooms: R, sweep, stop: () => clearInterval(timer) };
}

module.exports = { mountKamikiri, KamikiriRooms, MAX_PLAYERS, MAX_ROOMS, MAX_SEND, HP, COURSES, KINDS, TEAM_BOSSES, TIMES };
