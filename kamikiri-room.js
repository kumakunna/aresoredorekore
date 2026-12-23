// kamikiri-room.js — 紙切りのゲーム「カミキリ」（public/kamikiri/）の対戦の部屋
//
// 遊び（敵・切る・当たり）は1人ずつ手元の端末で動く。ここが受け持つのは、
//   部屋の番号・名簿・準備OK・はじまりの合図・送った紙の届け先・レースの今いる所・順位
// だけ。遊びの中身は何も知らない。
//
// ・知らない人どうしは組ませない（大切なこと4）。入れるのは、番号かQRを教えてもらった人だけ
// ・全員が「準備OK」を押すまで始まらない（大切なこと6）
// ・何も残さない。部屋はメモリの中だけで、だれもいなくなれば1分で消える。DBには触らない
// ・socket.io の /kamikiri だけを使う。あつまれの部屋（realtime.js）とは混ざらない
//
// 端末 → サーバー（どれも返事つき。返事は { ok, … }・だめな時は { ok:false, why }）
//   create { name, bug }            … 部屋を作って入る
//   join   { code, name, bug }      … 入る。{ code, id, key } なら、切れた人が同じ席へもどる
//   bug    { bug } / ready { on }   … 虫を変える・準備OK
//   cut    { n }                    … まとめて切ったので、n枚を相手へ送る。返事の to が届け先の名前
//   stat   { hp, wave, left, q }    … いまのようす（ほかの人の画面に出すだけ。勝ち負けには使わない）
//   rule   { kind, course }         … 遊び方を変える（duel＝生き残り・race＝レース）。部屋の先頭の人だけ
//   run    { d, u, ms }             … レース：飛んだ先。ほかの人の画面に出すだけ
//   goal   { ms }                   … レース：ゴールした。タイムは端末のもの（サーバーの時計と大きくちがえば直す）
//   out / leave                     … 力つきた・ぬける
// サーバー → 端末
//   state … 部屋の全部 / count { ms, seed, kind, course } / go { seed, kind, course } / in { n, name } / live / down /
//   sudden { lv, ms } / run { id, d, u, ms } / fin { id, name, ms, rank, left } / end { list, why }

'use strict';

const crypto = require('crypto');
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
  liveMs: 400           // ようすを配る間
};
const MAX_PLAYERS = 8;
const MAX_ROOMS = 200;
const MAX_SEND = 12;    // 1回で送れる枚数
const HP = 4;
const COURSES = 3;      // レースのコースの数（1〜3。0は、毎回ちがう「おまかせ」）

const intIn = (v, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const bugId = (v) => (/^[a-z]{1,12}$/.test(String(v || '')) ? String(v) : 'goma');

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
  create(p) {
    if (this.rooms.size >= MAX_ROOMS) return { ok: false, why: 'busy' };
    const c = NameFilter.check(p && p.name);
    if (!c.ok) return { ok: false, why: c.reason };
    let code;
    for (let i = 0; i < 60 && (!code || this.rooms.has(code)); i++) code = String(crypto.randomInt(0, 10000)).padStart(4, '0');
    if (this.rooms.has(code)) return { ok: false, why: 'busy' };
    const room = { code, phase: 'lobby', players: [], seed: 0, startAt: 0, lv: 0, emptyAt: 0, dirty: false, liveAt: 0,
      kind: 'duel', course: 1, goalAt: 0 };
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
      name: NameFilter.dedupe(name, room.players.map((q) => q.name)), bug: bugId(p && p.bug),
      sock: null, awayAt: this.now(), ready: false, playing: false, alive: false, rank: 0, win: 0,
      hp: HP, wave: 1, left: 0, q: 0, sent: 0, last: '', d: 0, ms: 0, tokens: 10, tokenAt: this.now()
    };
    room.players.push(me);
    return { ok: true, room, me };
  }

  /** ほかの人に見せてよい形。key とつながりの印は出さない */
  view(room) {
    return {
      code: room.code, phase: room.phase, kind: room.kind, course: room.course,
      players: room.players.map((q) => ({ id: q.id, name: q.name, bug: q.bug, on: !!q.sock, ready: q.ready, playing: q.playing,
        alive: q.alive, rank: q.rank, win: q.win, hp: q.hp, wave: q.wave, left: q.left, q: q.q, d: q.d, ms: q.ms }))
    };
  }

  /** 遊び方を変える。待合の間だけ・部屋の先頭の人だけ。変わったら、全員の準備OKは取り消す（知らないうちに始まらないように） */
  rule(room, me, p) {
    if (room.phase !== 'lobby') return { ok: false, why: 'phase' };
    if (room.players[0] !== me) return { ok: false, why: 'host' };
    const kind = p && p.kind === 'race' ? 'race' : 'duel', course = p && p.course !== undefined ? intIn(p.course, 0, COURSES) : room.course;
    if (kind === room.kind && course === room.course) return { ok: true, same: true };
    room.kind = kind; room.course = course; room.players.forEach((q) => { q.ready = false; });
    return { ok: true };
  }

  // ---- はじめる ----
  begin(room) {
    room.phase = 'play'; room.startAt = this.now(); room.lv = 0; room.goalAt = 0;
    room.players.forEach((q) => Object.assign(q, { playing: q.ready, alive: q.ready, ready: false, rank: 0, hp: HP, wave: 1, left: 0, q: 0, sent: 0, last: '', d: 0, ms: 0 }));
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
    if (room.phase !== 'play' || room.kind !== 'race' || !me.alive || me.ms) return null;
    const d = intIn(p.d, -200, 60000), u = Math.max(0, Math.min(1, Number(p.u) || 0)), ms = intIn(p.ms, 0, 2000);
    me.d = Math.max(me.d, d);
    return { id: me.id, d, u: Math.round(u * 1000) / 1000, ms };
  }

  /** ゴールした。タイムは端末の時計（通信の遅れで損をしない）。サーバーの時計より先へは進めず、15秒より前にもできない（ゴールした時に切れていた人は、つなぎ直してから届くので、その分の幅） */
  goal(room, me, p) {
    if (room.phase !== 'play' || room.kind !== 'race' || !me.alive || me.ms) return null;
    const t = this.now(), el = t - room.startAt;
    me.ms = Math.max(1, Math.min(el, Math.max(el - 15000, intIn(p.ms, 1, 3600000))));
    if (!room.goalAt) room.goalAt = t;
    return { id: me.id, name: me.name, ms: me.ms, rank: room.players.filter((q) => q.ms && q.ms < me.ms).length + 1, left: Math.max(0, this.t.raceTailMs - (t - room.goalAt)) };
  }

  /** レースの決着。ゴールした人はタイムの速い順、まだの人は進んだ順、ぬけた・切れた人は最後 */
  raceUp(room, why) {
    room.players.filter((q) => q.playing).sort((a, b) => (a.ms ? 0 : 1) - (b.ms ? 0 : 1) || (a.ms - b.ms) || (b.alive - a.alive) || b.d - a.d).forEach((q, i) => { q.rank = i + 1; });
    return this.close(room, why);
  }

  stat(room, me, s) {
    if (room.phase !== 'play' || !me.alive) return;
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
    if (room.kind === 'race') return left.length < 2 || left.every((q) => q.ms) ? this.raceUp(room, left.every((q) => q.ms) ? 'goal' : 'last') : null;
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
    const list = room.players.filter((q) => q.playing).sort((a, b) => a.rank - b.rank);
    if (list[0] && list[0].rank === 1) list[0].win += 1;
    room.phase = 'lobby';
    room.players.forEach((q) => { q.playing = false; q.alive = false; q.ready = false; });
    return { why, list: list.map((q) => ({ id: q.id, name: q.name, rank: q.rank, sent: q.sent, d: q.d, ms: q.ms })) };
  }
}

/** つなぎ。返り値の stop() は検査の後片づけ用 */
function mountKamikiri(app, io, opts) {
  const R = new KamikiriRooms(opts);
  const nsp = io.of('/kamikiri');
  const flow = (room) => 'kk:' + room.code;
  const state = (room) => nsp.to(flow(room)).emit('state', R.view(room));

  /** 人数や準備が変わった後は、必ずここを通す（切れた・ぬけた・力つきた・準備OK、のどれでも同じ） */
  function after(room) {
    const r = R.settle(room);
    if (r === 'count') nsp.to(flow(room)).emit('count', { ms: R.t.countMs, seed: room.seed, kind: room.kind, course: room.course });
    state(room);
    finish(room, r);
  }
  function finish(room, r) { if (r && r.list) nsp.to(flow(room)).emit('end', { list: r.list, why: r.why }); }
  function fall(room, me) {
    const q = R.out(room, me);
    if (q) nsp.to(flow(room)).emit('down', { id: q.id, name: q.name, rank: q.rank });
  }
  function leave(room, me) { fall(room, me); R.remove(room, me); after(room); }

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
      r.me.sock = s.id; r.me.awayAt = 0; r.room.emptyAt = 0; s.data.at = { room: r.room, me: r.me }; s.join(flow(r.room));
      state(r.room);
      return { ok: true, code: r.room.code, id: r.me.id, key: r.me.key, state: R.view(r.room) };
    };
    let last = 0;
    // 部屋を作り続ける・番号を当てずっぽうに試す、を遅くする（席へもどる頼みは数えない。もどれなかった時、すぐ入り直すので）
    const slow = (fn) => (d) => { if (!d.id) { const t = R.now(); if (t - last < 400) return { ok: false, why: 'busy' }; last = t; } return fn(d); };

    on('create', slow((d) => enter(R.create(d))));
    on('join', slow((d) => enter(R.join(d))));
    on('bug', inRoom((room, me, d) => { me.bug = bugId(d.bug); state(room); return { ok: true }; }));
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
    on('stat', inRoom((room, me, d) => { R.stat(room, me, d); return { ok: true }; }));
    on('out', inRoom((room, me) => { fall(room, me); after(room); return { ok: true }; }));
    on('leave', inRoom((room, me) => { s.data.at = null; s.leave(flow(room)); leave(room, me); return { ok: true }; }));
    s.on('disconnect', () => {
      const a = at();
      if (!a) return;
      a.me.sock = null; a.me.awayAt = R.now();
      after(a.room);
    });
  });

  function sweep() {
    const t = R.now();
    R.rooms.forEach((room, code) => {
      if (room.phase === 'count' && t >= room.startAt) { R.begin(room); state(room); nsp.to(flow(room)).emit('go', { seed: room.seed, kind: room.kind, course: room.course }); }
      const wait = room.phase === 'play' ? R.t.awayMs : R.t.lobbyAwayMs;
      room.players.filter((q) => !q.sock && t - q.awayAt >= wait).forEach((q) => leave(room, q));
      if (room.phase === 'play' && room.kind === 'race') {
        if ((room.goalAt && t - room.goalAt >= R.t.raceTailMs) || t - room.startAt >= R.t.raceMaxMs) { const r = R.raceUp(room, 'time'); state(room); finish(room, r); return; }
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

module.exports = { mountKamikiri, KamikiriRooms, MAX_PLAYERS, MAX_ROOMS, MAX_SEND, HP, COURSES, TIMES };
