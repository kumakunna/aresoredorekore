// kamikiri-rank.js — 紙切りのゲーム「カミキリ」（public/kamikiri/）のランキング
//
// 本人の指示（2026-12-24）：「サーバーあるんだからランキング入れてほしい 全モード分 レースは各マップ分」。
// あつまれ本体の「個人の記録は並べない」（大切なこと5）は、そのまま。ここは、別の遊びであるカミキリの中だけの話で、
// 並べるのは「遊んだ回数」や「集めた数」ではなく、1回の勝負の結果だけ。のせるかどうかは、本人が名前を付けて決める。
//
//   POST   /kamikiri/api/rank/run  { b }              … はじめる時に、整理券をもらう。{ ok, id }
//   POST   /kamikiri/api/rank/add  { id, v, t, … }    … 終わった時に出す。名前がまだの人には、入れる順位だけ返して預かる
//   POST   /kamikiri/api/rank/name { name, ids }      … 名前を付ける・変える。預けてある結果（ids）も、ここでのせる
//   POST   /kamikiri/api/rank/old  { b, t, gh }       … 端末に残っている、レースの最速。飛んだ記録がある時だけ・いまの記録よりよい時だけ（整理券はいらない）
//   GET    /kamikiri/api/rank/list?b=台               … 上から100人と、自分の順位
//   GET    /kamikiri/api/rank/ghost?id=行             … レースの分身（飛んだ記録）
//   POST   /kamikiri/api/rank/join { b }              … 同じ人の2つの鍵を、1つにまとめる（ログインして、PC とスマホの記録が合わさった時）。b の分を、自分（x-kk）の方へ移す
//   DELETE /kamikiri/api/rank/me                      … 自分の分を、名前ごと全部消す
//   DELETE /kamikiri/api/rank/row?id=行               … 1行消す。持ち主（server.js の isTester）だけ
//
// ・台（board）：モード1つにつき1つ。レースはコースごと、日替わりは日ごと（easy・race2・daily:20261224 など）
// ・1つの台に、1人1行。いちばんよい記録だけを置く
// ・人の見分けは、名前を付けた時に渡す鍵（x-kk）だけ。DB には鍵そのものではなく SHA-256 を置く
// ・協力の結果は、端末の言うことを聞かない。部屋（kamikiri-room.js）が決めた数を、整理券に書いておく
// ・遊びは端末の中で動くので、うそを全部は防げない。ここで止めるのは、整理券の無い物・本当にたった時間より長い物・
//   ありえない点数・飛んだ記録とタイムが合わないレース。すりぬけた物は、持ち主が1行ずつ消せる
// ・「ありえない」の線は、遊びのしくみの上で、どうやっても出せない所に引く。自動プレイヤーや、ふつうの人の結果で決めない。
//   （2026-12-25：レースの線を「自動プレイヤーより少し速い所」に引いていて、工作室の 5.60秒と 5.76秒——本物の記録——をことわっていた。
//     うそを1つ通すより、本物を1つことわる方が悪い。迷ったら、ゆるい方にする）

'use strict';

const crypto = require('crypto');
const NameFilter = require('./public/js/name-filter.js');

const DAY = 24 * 3600 * 1000;
const LIMITS = {
  top: 100,                            // 1つの台で見せる行
  who: 20000,                          // 名前を付けられる人数
  runs: 200000,                        // 整理券の数
  runMs: 14 * DAY,                     // 整理券が使える長さ（「つづきから」で、日をまたいで遊べるように）
  dayMs: 60 * DAY,                     // 日替わりの台を残す長さ
  weekMs: 400 * DAY,                   // 今週のお題の台を残す長さ
  slackMs: 20000,                      // 整理券が遅れて届いた時の、時間のゆるみ
  ghost: 24000,                        // 分身1つの大きさ（字数）
  ids: 24,                             // 名前を付けた時に、いっしょにのせられる結果の数
  // 1つの IP から、10分に何回まで（学校は全員が同じ IP なので、ゆるめ）
  windowMs: 10 * 60 * 1000, run: 4000, add: 4000, name: 300, list: 12000, ghosts: 3000
};
const SPEED = 2900;                    // ひと切りの速さ（ゲームの CFG.speed と同じ）

/**
 * 台の決まり。v が大きい順・同じなら t（ミリ秒）が短い順。
 *   rate … 1秒あたりに取れる点の上限（やられない・手数がなくならない自動プレイヤーの、100倍より上）
 *   full … v の上限。minMs … full に届くのに、少なくともかかる時間（同じ自動プレイヤーの、4分の1より下）
 *   len  … レース（v は 0 のまま、t だけで決まる）。コースの長さ。belt … 止まっている間に運ばれる速さ（製紙工場）
 *   day  … 日ごとに分かれる台。week … 週ごと（月曜日の日付で呼ぶ）。team … 部屋が結果を決める台
 */
const BOARDS = {
  easy: { rate: 100000 }, normal: { rate: 100000 }, hard: { rate: 200000 }, endless: { rate: 2000000 },
  daily: { rate: 200000, day: true }, week: { rate: 1000000, week: true },
  rush: { full: 9, minMs: 20000 },
  race1: { len: 14000 }, race2: { len: 18000 }, race3: { len: 22000 }, race4: { len: 20000, belt: 340 }, race5: { len: 32000 }, race0: { len: 16000, day: true },
  ultra: { rate: 1200000 }, hless: { rate: 10000000 },
  storm: { full: 1000, minMs: 8000 }, kami: { full: 1000, minMs: 12000 },
  coop: { team: true }, cobo: { team: true }
};

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const int = (v, lo, hi) => { const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Math.round(Number(v)) : NaN; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const jst = (ms) => { const d = new Date(ms + 9 * 3600 * 1000); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
const WEEK1 = 20261221;                // 今週のお題の、いちばんはじめの週
const dayMs = (k) => Date.UTC(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100) - 9 * 3600 * 1000;

/** 台の名前を読む。知らない台・ありえない日は null */
function board(b) {
  const m = /^([a-z]{2,8}[0-5]?)(?::(\d{8}))?$/.exec(String(b || ''));
  const def = m && Object.prototype.hasOwnProperty.call(BOARDS, m[1]) ? BOARDS[m[1]] : null;
  if (!def || !!(def.day || def.week) !== !!m[2]) return null;
  if (m[2] && jst(dayMs(+m[2])) !== +m[2]) return null;     // 2月31日など
  if (def.week && (+m[2] < WEEK1 || (dayMs(+m[2]) - dayMs(WEEK1)) % (7 * DAY))) return null;      // 月曜日でない日
  return { id: m[0], def, day: m[2] ? +m[2] : 0 };
}

/** 分身：[飛んだ時刻, 着いた時刻, 着いた所, 横の位置] の列。進んだ長さと時間が合っていて、ゴールまで届いているか。
 *  1回ごとのずれは、ゆるく見る（時刻は 0.01秒で丸めてあるし、向きを変えると位置も少し動く）。ずれの合計と、全体の速さ（check の線）も見る */
function ghost(r, t, len, belt = 0) {
  if (!Array.isArray(r) || r.length < 6 || r.length > 900) return null;
  let at = -0.05, d = 0, over = 0;
  for (const q of r) {
    if (!Array.isArray(q) || q.length !== 4 || !q.every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
    if (q[0] < at || q[1] < q[0] || q[1] - q[0] > 2 || q[3] < -0.5 || q[3] > 1.5) return null;
    const more = q[2] - d - (q[1] - q[0]) * SPEED - Math.max(0, q[0] - at) * belt;          // 飛んだ時間より、よけいに進んだ分
    over += Math.max(0, more);
    if (more > 300 || over > 500 + r.length * 30) return null;
    at = q[1] - 0.05; d = q[2];
  }
  const z = r[r.length - 1], s = t / 1000, rest = Math.max(0, s - z[1]);                 // rest … さいごに着いてから、ゴールするまで（ベルトに乗ったまま、ゴールすることもある）
  if (z[2] < len - 140 - rest * belt || s < z[0] - 0.1 || (rest > 0.4 && !belt)) return null;
  const out = JSON.stringify(r.map((q) => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100, Math.round(q[2]), Math.round(q[3] * 1000) / 1000]));
  return out.length <= LIMITS.ghost ? out : null;
}

function createKamikiriRank(db, opts) {
  const o = opts || {};
  const L = Object.assign({}, LIMITS, o.limits || {});
  const now = o.now || (() => Date.now());
  db.exec(`
    CREATE TABLE IF NOT EXISTS kamikiri_rank_who (
      id INTEGER PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS kamikiri_rank (
      id INTEGER PRIMARY KEY,
      board TEXT NOT NULL,
      who INTEGER NOT NULL,
      v INTEGER NOT NULL,
      t INTEGER NOT NULL,
      w INTEGER NOT NULL,
      bug TEXT NOT NULL,
      col INTEGER NOT NULL,
      at INTEGER NOT NULL,
      run TEXT NOT NULL,
      n INTEGER NOT NULL,
      gh TEXT,
      UNIQUE (board, who)
    );
    CREATE INDEX IF NOT EXISTS kamikiri_rank_order ON kamikiri_rank(board, v DESC, t);
    CREATE INDEX IF NOT EXISTS kamikiri_rank_who_i ON kamikiri_rank(who);
    CREATE TABLE IF NOT EXISTS kamikiri_rank_run (
      id TEXT PRIMARY KEY,
      board TEXT NOT NULL,
      at INTEGER NOT NULL,
      used INTEGER NOT NULL,
      res TEXT
    );
    CREATE INDEX IF NOT EXISTS kamikiri_rank_run_at ON kamikiri_rank_run(at);
  `);
  const q = {
    who: db.prepare('SELECT id, name FROM kamikiri_rank_who WHERE key = ?'),
    whoAdd: db.prepare('INSERT INTO kamikiri_rank_who (key, name, at) VALUES (?, ?, ?)'),
    whoName: db.prepare('UPDATE kamikiri_rank_who SET name = ?, at = ? WHERE id = ?'),
    whoDel: db.prepare('DELETE FROM kamikiri_rank_who WHERE id = ?'),
    whoCount: db.prepare('SELECT COUNT(*) AS n FROM kamikiri_rank_who'),
    run: db.prepare('SELECT * FROM kamikiri_rank_run WHERE id = ?'),
    runAdd: db.prepare('INSERT INTO kamikiri_rank_run (id, board, at, used, res) VALUES (?, ?, ?, 0, ?)'),
    runRes: db.prepare('UPDATE kamikiri_rank_run SET res = ? WHERE id = ?'),
    runUse: db.prepare('UPDATE kamikiri_rank_run SET used = 1, res = NULL WHERE id = ?'),
    runOld: db.prepare('DELETE FROM kamikiri_rank_run WHERE at < ?'),
    runCount: db.prepare('SELECT COUNT(*) AS n FROM kamikiri_rank_run'),
    runTrim: db.prepare('DELETE FROM kamikiri_rank_run WHERE id IN (SELECT id FROM kamikiri_rank_run ORDER BY at LIMIT ?)'),
    mine: db.prepare('SELECT * FROM kamikiri_rank WHERE board = ? AND who = ?'),
    put: db.prepare(`INSERT INTO kamikiri_rank (board, who, v, t, w, bug, col, at, run, n, gh) VALUES (@board, @who, @v, @t, @w, @bug, @col, @at, @run, @n, @gh)
      ON CONFLICT(board, who) DO UPDATE SET v = excluded.v, t = excluded.t, w = excluded.w, bug = excluded.bug, col = excluded.col, at = excluded.at, run = excluded.run, n = excluded.n, gh = excluded.gh`),
    over: db.prepare('SELECT COUNT(DISTINCT run) AS n FROM kamikiri_rank WHERE board = @board AND (v > @v OR (v = @v AND t < @t))'),
    count: db.prepare('SELECT COUNT(DISTINCT run) AS n FROM kamikiri_rank WHERE board = ?'),
    top: db.prepare('SELECT r.id, r.who, r.v, r.t, r.w, r.bug, r.col, r.at, r.run, r.n, (r.gh IS NOT NULL) AS gh, p.name FROM kamikiri_rank r JOIN kamikiri_rank_who p ON p.id = r.who WHERE r.board = ? ORDER BY r.v DESC, r.t, r.at, r.id LIMIT ?'),
    mates: db.prepare('SELECT p.name, r.who FROM kamikiri_rank r JOIN kamikiri_rank_who p ON p.id = r.who WHERE r.board = ? AND r.run = ? ORDER BY r.id'),
    ghost: db.prepare('SELECT r.gh, r.t, r.bug, r.col, r.board, p.name FROM kamikiri_rank r JOIN kamikiri_rank_who p ON p.id = r.who WHERE r.id = ?'),
    dropRow: db.prepare('DELETE FROM kamikiri_rank WHERE id = ?'),
    rowsOf: db.prepare('SELECT id, board, v, t FROM kamikiri_rank WHERE who = ?'),
    move: db.prepare('UPDATE kamikiri_rank SET who = ? WHERE id = ?'),
    dropWho: db.prepare('DELETE FROM kamikiri_rank WHERE who = ?'),
    days: db.prepare("SELECT DISTINCT board FROM kamikiri_rank WHERE board LIKE '%:%'"),
    dropBoard: db.prepare('DELETE FROM kamikiri_rank WHERE board = ?')
  };

  /** 端末が言ってきた結果を確かめる。よければ、置いてよい形にして返す */
  function check(b, d, el) {
    const D = b.def, t = int(d.t, 1, 40 * 3600 * 1000);
    if (t === null || t > el * 1.02 + L.slackMs) return null;                             // 本当にたった時間より、長くは遊べない
    const out = { v: 0, t, w: int(d.w, 0, 9999) || 0, n: 1, gh: null };
    if (D.len) {
      if (t < D.len / SPEED * 1000 * 0.98) return null;                                   // 1コマも休まずに飛び続けても、出せない速さ。上手な人は、この線のすぐ上まで来る
      out.gh = ghost(d.gh, t, D.len, D.belt);
      return out.gh ? out : null;
    }
    out.v = int(d.v, 0, D.full || 1e13);
    if (out.v === null) return null;
    if (D.rate && out.v > 5000 + t / 1000 * D.rate) return null;
    if (D.full && out.v === D.full && t < D.minMs) return null;
    return out;
  }
  const look = (d) => ({ bug: /^[a-z]{1,12}$/.test(String(d.bug || '')) ? String(d.bug) : 'goma', col: int(d.c, 0, 9999999) || 0 });      // c は見た目の数（色 + 帽子×10 + マント×1000 + めがね×100000）
  const place = (b, r) => q.over.get({ board: b, v: r.v, t: r.t }).n + 1;
  const ago = (x) => Math.round((dayMs(jst(now())) - dayMs(x.day)) / DAY);                 // 日替わり・週替わりの台が、何日前の物か

  /** よくなった時だけ、置きかえる */
  function put(who, id, runId, res) {
    const old = q.mine.get(id, who.id), best = !old || res.v > old.v || (res.v === old.v && res.t < old.t);
    if (best) q.put.run({ board: id, who: who.id, v: res.v, t: res.t, w: res.w, bug: res.bug, col: res.col, at: now(), run: res.run || runId, n: res.n, gh: res.gh });
    const me = best ? res : old;
    return { ok: true, b: id, best, first: !old, place: place(id, me), all: q.count.get(id).n, v: me.v, t: me.t, name: who.name };
  }

  const S = {
    limits: L,
    run(b) {
      const x = board(b);
      if (!x || x.def.team) return { ok: false, why: 'shape' };
      if (x.day && (ago(x) < -1 || ago(x) > (x.def.week ? 7 : 1))) return { ok: false, why: 'day' };   // 時差の分だけ、となりの日も通す
      const more = q.runCount.get().n + 1 - L.runs;
      if (more > 0) q.runTrim.run(more);
      const id = crypto.randomBytes(16).toString('hex');
      q.runAdd.run(id, x.id, now(), null);
      return { ok: true, id };
    },
    add(d, key) {
      const r = q.run.get(String(d.id || '')), t = now();
      if (!r || t - r.at > L.runMs) return { ok: false, why: 'none' };
      const x = board(r.board), who = key ? q.who.get(sha(key)) : null;
      if (r.used) {                                                                        // 返事だけ届かなかった時に、もう一度来る
        const m = who && q.mine.get(r.board, who.id);
        return m ? { ok: true, b: r.board, best: false, again: true, place: place(r.board, m), all: q.count.get(r.board).n, v: m.v, t: m.t, name: who.name } : { ok: false, why: 'used' };
      }
      let res = r.res ? JSON.parse(r.res) : null;
      if (x.def.team ? !res.bug : !res) {
        if (!x.def.team) { res = check(x, d, t - r.at); if (!res) return { ok: false, why: 'odd' }; }
        Object.assign(res, look(d));
        q.runRes.run(JSON.stringify(res), r.id);
      }
      if (!who) return { ok: true, b: r.board, anon: true, place: place(r.board, res), all: q.count.get(r.board).n + 1, v: res.v, t: res.t };
      q.runUse.run(r.id);
      return put(who, r.board, r.id, res);
    },
    /** 名前を付ける・変える。はじめての人には、鍵を渡す */
    name(d, key) {
      const c = NameFilter.check(d.name);
      if (!c.ok) return { ok: false, why: c.reason };
      let who = key ? q.who.get(sha(key)) : null, k = key;
      if (who) q.whoName.run(c.name, now(), who.id);
      else {
        if (q.whoCount.get().n >= L.who) return { ok: false, why: 'busy' };
        k = crypto.randomBytes(16).toString('hex');
        q.whoAdd.run(sha(k), c.name, now());
      }
      const l = (Array.isArray(d.ids) ? d.ids : []).slice(0, L.ids).map((id) => { const r = q.run.get(String(id)); return r && !r.used && r.res ? S.add({ id: r.id }, k) : null; }).filter((x) => x && x.ok);
      return { ok: true, key: k, name: c.name, put: l };
    },
    /** 端末に残っている、レースの最速（ランキングができる前の分・前にことわった分・整理券が間に合わなかった分）。
     *  整理券は無いので、飛んだ記録で確かめる。よくなった時だけ、置きかわる。印（w = 1）は、整理券なしでのった行、のしるし */
    old(d, key) {
      const x = board(d.b), who = key ? q.who.get(sha(key)) : null;
      if (!who || !x || !x.def.len) return { ok: false, why: 'shape' };
      if (x.day && (ago(x) < -1 || ago(x) > 7)) return { ok: false, why: 'day' };
      const res = check(x, d, Infinity);
      if (!res) return { ok: false, why: 'odd' };
      return put(who, x.id, crypto.randomBytes(8).toString('hex'), Object.assign(res, look(d), { w: 1 }));
    },
    list(b, key) {
      const x = board(b);
      if (!x) return { ok: false, why: 'shape' };
      const who = key ? q.who.get(sha(key)) : null, rows = [];
      let p = 0, seen = 0, last = null;
      const byRun = new Map();
      for (const r of q.top.all(x.id, x.def.team ? L.top * 8 : L.top)) {
        if (x.def.team && byRun.has(r.run)) { const g = byRun.get(r.run); g.names.push(r.name); if (who && r.who === who.id) g.me = true; continue; }
        if (rows.length >= L.top) break;
        seen += 1; if (!last || last.v !== r.v || last.t !== r.t) p = seen; last = r;
        const g = { id: r.id, p, names: [r.name], v: r.v, t: r.t, w: r.w, n: r.n, bug: r.bug, c: r.col, at: r.at, gh: !!r.gh, me: !!(who && r.who === who.id) };
        rows.push(g); byRun.set(r.run, g);
      }
      const m = who && q.mine.get(x.id, who.id);
      return { ok: true, b: x.id, rows, all: q.count.get(x.id).n, name: who ? who.name : '',
        me: m ? { id: m.id, p: place(x.id, m), names: x.def.team ? q.mates.all(x.id, m.run).map((z) => z.name) : [who.name], v: m.v, t: m.t, w: m.w, n: m.n, bug: m.bug, c: m.col, at: m.at, gh: !!m.gh, me: true } : null };
    },
    ghost(id) {
      const r = q.ghost.get(int(id, 1, 1e12) || 0);
      return r && r.gh ? { ok: true, r: JSON.parse(r.gh), t: r.t, bug: r.bug, c: r.col, b: r.board, name: r.name } : { ok: false, why: 'none' };
    },
    /** 2つの鍵を1つに。台ごとに、よい方だけを残す。両方の鍵を知っている人にしかできない */
    join: db.transaction((key, from) => {
      const a = key ? q.who.get(sha(key)) : null, b = from && from !== key ? q.who.get(sha(from)) : null;
      if (!a) return { ok: false, why: 'shape' };
      if (!b) return { ok: true, n: 0, name: a.name };
      let n = 0;
      for (const x of q.rowsOf.all(b.id)) {
        const m = q.mine.get(x.board, a.id);
        if (m && (m.v > x.v || (m.v === x.v && m.t <= x.t))) continue;
        if (m) q.dropRow.run(m.id);
        q.move.run(a.id, x.id); n += 1;
      }
      q.dropWho.run(b.id); q.whoDel.run(b.id);
      return { ok: true, n, name: a.name };
    }),
    drop(key) {
      const who = key ? q.who.get(sha(key)) : null;
      if (who) { q.dropWho.run(who.id); q.whoDel.run(who.id); }
      return { ok: true };
    },
    dropRow(id) { return { ok: q.dropRow.run(int(id, 1, 1e12) || 0).changes > 0 }; },
    /** 協力が終わった時に、部屋が呼ぶ。人数分の整理券（結果を書いた物）を返す */
    team(kind, r) {
      const x = board(kind), v = int(r.v, 0, 2e9), t = int(r.t, 1, 40 * 3600 * 1000), n = int(r.n, 1, 8);
      if (!x || !x.def.team || v === null || t === null || n === null) return [];
      const run = crypto.randomBytes(8).toString('hex');
      return Array.from({ length: n }, () => { const id = crypto.randomBytes(16).toString('hex'); q.runAdd.run(id, x.id, now(), JSON.stringify({ v, t, w: int(r.w, 0, 9999) || 0, n, gh: null, run })); return id; });
    },
    purge() {
      const t = now();
      q.runOld.run(t - L.runMs);
      q.days.all().forEach((r) => { const x = board(r.board); if (!x || t - dayMs(x.day) > (x.def.week ? L.weekMs : L.dayMs)) q.dropBoard.run(r.board); });
    }
  };
  return S;
}

function mountKamikiriRank(app, opts) {
  const o = opts || {};
  const S = o.store || createKamikiriRank(o.db, o);
  const L = S.limits, now = o.now || (() => Date.now()), owner = o.owner || (() => false);
  const sweep = () => { try { S.purge(); hits.clear(); } catch (e) { console.error('[kamikiri] ランキングの掃除で例外:', e); } };
  const hits = new Map();
  sweep();
  const timer = setInterval(sweep, 6 * 3600 * 1000);
  if (timer.unref) timer.unref();

  function tooMany(req, kind) {
    const k = kind + '|' + (req.ip || ''), t = now();
    let h = hits.get(k);
    if (!h || t - h.t > L.windowMs) hits.set(k, h = { t, n: 0 });
    return ++h.n > L[kind];
  }
  const keyOf = (req) => { const k = String(req.headers['x-kk'] || ''); return /^[0-9a-f]{32}$/.test(k) ? k : null; };
  const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
  // 1つの失敗で、サーバーごと落とさない（ほかの遊びも同じプロセスで動いている）
  const on = (method, url, kind, fn) => app[method]('/kamikiri/api/rank/' + url, (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      if (kind && tooMany(req, kind)) return res.status(429).json({ ok: false, why: 'busy' });
      const r = fn(req);
      return res.status(r.ok ? 200 : r.why === 'none' ? 404 : r.why === 'owner' ? 403 : r.why === 'busy' ? 503 : 400).json(r);
    } catch (e) {
      console.error('[kamikiri] ランキングで例外:', e.message);
      return res.headersSent ? undefined : res.status(500).json({ ok: false, why: 'error' });
    }
  });
  on('post', 'run', 'run', (req) => S.run(body(req).b));
  on('post', 'add', 'add', (req) => S.add(body(req), keyOf(req)));
  on('post', 'name', 'name', (req) => S.name(body(req), keyOf(req)));
  on('post', 'old', 'add', (req) => S.old(body(req), keyOf(req)));
  on('get', 'list', 'list', (req) => { const r = S.list(req.query.b, keyOf(req)); if (r.ok && owner(req)) r.owner = true; return r; });
  on('get', 'ghost', 'ghosts', (req) => S.ghost(req.query.id));
  on('post', 'join', 'name', (req) => S.join(keyOf(req), /^[0-9a-f]{32}$/.test(String(body(req).b)) ? String(body(req).b) : null));
  on('delete', 'me', 'name', (req) => S.drop(keyOf(req)));
  on('delete', 'row', 'name', (req) => (owner(req) ? S.dropRow(req.query.id) : { ok: false, why: 'owner' }));
  return S;
}

module.exports = { mountKamikiriRank, createKamikiriRank, LIMITS, BOARDS, SPEED };
