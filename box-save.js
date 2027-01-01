// box-save.js — 箱に入れたゲーム（public/<id>/）の記録の控えを預かる（指示80）
//
// 記録はふだん端末のブラウザ（localStorage）にある。ブラウザが消すことがある（iPhone の Safari は、7日さわらないと消す）ので、
// 同じ物をここにも置いておき、消えていた時に戻す。ログインは要らない。形はカミキリの kamikiri-save.js と同じ考え方。
// **ログインしている人の記録は、端末ごとではなく、アカウントごとに1つ**（下の表で acc の付いたゲーム。PC とスマホで、続きから遊べる）。
// アカウントは「あつまれ」の物をそのまま使う（ログイン・登録は server.js の /api/auth/）。どちらの続きにするかは、画面の側（public/js/box-acc.js）が決める。
//
//   GET /box/api/save/<id>          … 預けてある記録。{ ok, data, at }（無ければ data は null）
//        acc のゲームは user（ログインしている人 { id, name }。いなければ null）も返す。いれば、data はアカウントの記録で、
//        vv（どの端末で遊んだ分まで入っているか）と、dev（ログインする前に、この端末から預けた分）が付く。
//        ?at=<最後に見た時の at> を付けて聞いて、そのままなら { ok, same:1, at, user } だけ（開いたままの画面が、ときどき聞くため）
//   PUT /box/api/save/<id> { data } … 預ける。はじめての端末には、ここで番号（cookie）を渡す
//   PUT /box/api/save/<id> { data, base, u, vv } … アカウントに預ける。
//        base … 最後に見た時の at。ほかの端末が先に預けていたら、上書きせずに 409 { why:'old', data, at, vv } を返す（画面が合わせてから、もう一度送る）
//        u    … この記録の持ち主（画面の覚え）。いまログインしている人とちがえば、409 { why:'who', … }
//        base の無い頼み（前の画面が開いたままの端末）は、ログインしていても、端末の分として預かる。アカウントの記録を、古い画面が上書きしないように
//
// ・端末の見分けは cookie の番号だけ（HttpOnly・当てられない長さ）。DB には、番号そのものではなく、その SHA-256 を置く
// ・data は「localStorage の名前 → 中身の字（JSON）」。**人の名前は送らない・置かない**（端末で外し、ここでも外す）
// ・中身の意味は知らない。大きさと形だけを見る
// ・400日さわっていない記録は消す。数が多すぎる時は、古い順に消す
//
// ゲームを足す時は、下の GAMES に1行。

'use strict';

const crypto = require('crypto');

const COOKIE = 'box_id';
/**
 * keys：預かる localStorage の名前　bytes：1人分の大きさ　drop：名前など、置かない所（box-kit.js の data-drop と同じ書き方）
 * acc：ログインした人の記録を、アカウントごとに1つにする（ゲームの側は /js/box-acc.js を使う）
 */
const GAMES = {
  gakon: { keys: ['gakon.save.v1'], bytes: 32 * 1024, drop: ['name', 'riv.*.name'], acc: true },   // 始めは約1KB・全部のばして約14KB・友だちの名刺50枚で約21KB
  ketachigai: { keys: ['ketachigai.v1'], bytes: 8 * 1024, drop: [] },
  tsundenai: { keys: ['tsundenai.v1'], bytes: 24 * 1024, drop: [] }      // ふだん約1.5KB。途中で保存した勝負が入っている時で、約4KB
};
const LIMITS = {
  rows: 3000,                          // 1本のゲームで預かる人数（端末の分）
  users: 20000,                        // 同じく、アカウントの分。端末の分がどれだけ増えても、こちらは押し出されない
  keepMs: 400 * 24 * 3600 * 1000,      // さわらない記録を残す長さ（cookie の長さも同じ。Chrome の上限が400日）
  windowMs: 10 * 60 * 1000, puts: 1500, fresh: 300,  // 1つの IP から、10分に何回まで（学校は全員が同じ IP なので、ゆるめ）
  mine: 300                            // ログインしている人は、IP ではなく1人ごとに数える（10分に何回まで）
};

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** o の中の、p（['riv','*','name'] など）の所を空にする */
function drop(o, p, i = 0) {
  if (!o || typeof o !== 'object') return;
  if (i === p.length - 1) { if (Object.prototype.hasOwnProperty.call(o, p[i])) o[p[i]] = ''; return; }
  if (p[i] === '*') Object.keys(o).forEach((k) => drop(o[k], p, i + 1));
  else if (Object.prototype.hasOwnProperty.call(o, p[i])) drop(o[p[i]], p, i + 1);
}

function createBoxStore(db, opts) {
  const o = opts || {}, L = Object.assign({}, LIMITS, o.limits || {}), T = o.games || GAMES, now = o.now || (() => Date.now());
  db.exec(`
    CREATE TABLE IF NOT EXISTS box_saves (
      game TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (game, id)
    );
    CREATE INDEX IF NOT EXISTS box_saves_at ON box_saves(game, at);
    CREATE TABLE IF NOT EXISTS box_accounts (
      game TEXT NOT NULL,
      user INTEGER NOT NULL,
      data TEXT NOT NULL,
      vv TEXT NOT NULL,
      at INTEGER NOT NULL,
      PRIMARY KEY (game, user)
    );
    CREATE INDEX IF NOT EXISTS box_accounts_at ON box_accounts(game, at);
  `);
  const q = {
    get: db.prepare('SELECT data, at FROM box_saves WHERE game = ? AND id = ?'),
    put: db.prepare('INSERT INTO box_saves (game, id, data, at) VALUES (?, ?, ?, ?) ON CONFLICT(game, id) DO UPDATE SET data = excluded.data, at = excluded.at'),
    count: db.prepare('SELECT COUNT(*) AS n FROM box_saves WHERE game = ?'),
    old: db.prepare('DELETE FROM box_saves WHERE at < ?'),
    trim: db.prepare('DELETE FROM box_saves WHERE game = ? AND id IN (SELECT id FROM box_saves WHERE game = ? ORDER BY at LIMIT ?)'),
    del: db.prepare('DELETE FROM box_saves WHERE game = ? AND id = ?'),
    aGet: db.prepare('SELECT data, vv, at FROM box_accounts WHERE game = ? AND user = ?'),
    aPut: db.prepare('INSERT INTO box_accounts (game, user, data, vv, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(game, user) DO UPDATE SET data = excluded.data, vv = excluded.vv, at = excluded.at'),
    aCount: db.prepare('SELECT COUNT(*) AS n FROM box_accounts WHERE game = ?'),
    aOld: db.prepare('DELETE FROM box_accounts WHERE at < ?'),
    aTrim: db.prepare('DELETE FROM box_accounts WHERE game = ? AND user IN (SELECT user FROM box_accounts WHERE game = ? ORDER BY at LIMIT ?)')
  };
  /** 印（端末 → そこで遊んだ回数）。中身の意味は知らない。形と数だけを見る */
  function marks(v) {
    const r = {};
    if (isObj(v)) Object.keys(v).slice(0, 64).forEach((k) => { if (/^[A-Za-z][\w-]{0,15}$/.test(k) && Number.isSafeInteger(v[k]) && v[k] > 0) r[k] = v[k]; });
    return r;
  }
  const row = (r) => (r ? { data: JSON.parse(r.data), vv: JSON.parse(r.vv), at: r.at } : null);
  /** 預けてよい形か。よければ文字列、だめなら null */
  function pack(game, data) {
    const g = T[game]; if (!g || !isObj(data)) return null;
    const out = {};
    for (const k of g.keys) {
      if (typeof data[k] !== 'string' || data[k].length > g.bytes) continue;
      let v; try { v = JSON.parse(data[k]); } catch (e) { continue; }
      if (!isObj(v)) continue;
      g.drop.forEach((p) => drop(v, p.split('.')));
      out[k] = JSON.stringify(v);
    }
    if (!Object.keys(out).length) return null;
    const s = JSON.stringify(out);
    return Buffer.byteLength(s) <= g.bytes ? s : null;
  }
  return {
    limits: L, has: (game) => Object.prototype.hasOwnProperty.call(T, game),
    get(game, id) { const r = q.get.get(game, sha(id)); return r ? { data: JSON.parse(r.data), at: r.at } : null; },
    put(game, id, data) {
      const s = pack(game, data); if (!s) return null;
      const key = sha(id), at = now();
      if (!q.get.get(game, key)) { const over = q.count.get(game).n + 1 - L.rows; if (over > 0) q.trim.run(game, game, over); }
      q.put.run(game, key, s, at);
      return at;
    },
    del(game, id) { q.del.run(game, sha(id)); },
    /** アカウントの分を使うゲームか */
    acc: (game) => !!T[game].acc,
    mine(game, user) { return row(q.aGet.get(game, user)); },
    /** アカウントに預ける。{ at } か { why, … }。base とちがう版があれば、上書きしない */
    putMine(game, user, data, vv, base) {
      const old = q.aGet.get(game, user), s = pack(game, data);
      if (!s) return { why: 'shape' };
      if (base !== (old ? old.at : 0)) return Object.assign({ why: 'old' }, row(old) || { data: null, vv: {}, at: 0 });
      if (!old) { const over = q.aCount.get(game).n + 1 - L.users; if (over > 0) q.aTrim.run(game, game, over); }
      const at = old ? Math.max(now(), old.at + 1) : now();      // 同じ時刻に2回来ても、かならず進む
      q.aPut.run(game, user, s, JSON.stringify(marks(vv)), at);
      return { at };
    },
    purge() { q.old.run(now() - L.keepMs); q.aOld.run(now() - L.keepMs); }
  };
}

function mountBoxSave(app, opts) {
  const o = opts || {}, store = o.store || createBoxStore(o.db, o), L = store.limits, now = o.now || (() => Date.now());
  const secure = o.secure !== undefined ? o.secure : process.env.NODE_ENV === 'production';
  const hits = new Map();
  try { store.purge(); } catch (e) { console.error('[box] 記録の掃除で例外:', e); }
  const timer = setInterval(() => { try { store.purge(); hits.clear(); } catch (e) { console.error('[box] 記録の掃除で例外:', e); } }, 6 * 3600 * 1000);
  if (timer.unref) timer.unref();
  function tooMany(req, kind, who) {
    const k = kind + '|' + (who || req.ip || ''), t = now();
    let h = hits.get(k);
    if (!h || t - h.t > L.windowMs) hits.set(k, h = { t, n: 0 });
    return ++h.n > L[kind];
  }
  const idOf = (req) => { const m = /(?:^|;\s*)box_id=([0-9a-f]{32})(?:;|$)/.exec(req.headers.cookie || ''); return m ? m[1] : null; };
  const give = (res, id) => res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure, path: '/box', maxAge: L.keepMs });
  const no = (res, status, why) => res.status(status).json({ ok: false, why });
  // いまログインしている人。セッション（server.js）の番号から、見せる名前を引く
  let one = null;
  const userOf = o.user || ((req) => {
    const uid = req.session && req.session.userId;
    if (!uid || !o.db) return null;
    if (!one) one = o.db.prepare('SELECT id, username, display_name FROM users WHERE id = ?');
    const u = one.get(uid);
    return u ? { id: u.id, name: u.display_name || u.username } : null;
  });
  // 1つの失敗で、サーバーごと落とさない（ほかの遊びも同じプロセスで動いている）
  const guard = (fn) => (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!store.has(req.params.game)) return no(res, 404, 'game');
    try { fn(req, res); } catch (e) { console.error('[box] 記録の受け渡しで例外:', e.message); if (!res.headersSent) no(res, 500, 'error'); }
  };
  app.get('/box/api/save/:game', guard((req, res) => {
    const g = req.params.game, id = idOf(req), r = id && store.get(g, id), acc = store.acc(g), user = acc ? userOf(req) : null;
    if (r) give(res, id);                                   // 開くたびに、cookie の期限をのばす
    if (!user) return res.json(Object.assign({ ok: true, data: r ? r.data : null, at: r ? r.at : 0 }, acc ? { user: null } : {}));
    const m = store.mine(g, user.id);
    if (m && Number(req.query && req.query.at) === m.at) return res.json({ ok: true, same: 1, at: m.at, user });
    return res.json({ ok: true, data: m ? m.data : null, at: m ? m.at : 0, vv: m ? m.vv : {}, user, dev: r ? r.data : null });
  }));
  app.put('/box/api/save/:game', guard((req, res) => {
    const g = req.params.game, b = isObj(req.body) ? req.body : {}, acc = store.acc(g), user = acc && b.base !== undefined ? userOf(req) : null;
    let id = idOf(req);
    if (user ? tooMany(req, 'mine', user.id) : tooMany(req, 'puts') || (!id && tooMany(req, 'fresh'))) return no(res, 429, 'busy');
    if (user) {
      // u … 送ってきた記録が、だれの物か（画面の覚え）。別の人がログインしていたら、まぜない
      const m = b.u === user.id ? store.putMine(g, user.id, b.data, b.vv, b.base) : Object.assign({ why: 'who' }, store.mine(g, user.id) || { data: null, vv: {}, at: 0 });
      if (m.why === 'shape') return no(res, 400, 'shape');
      if (m.why) return res.status(409).json(Object.assign({ ok: false, user }, m));
      if (id) store.del(g, id);                             // 端末の分は、もうアカウントに入った（ログアウトのあとに、出てこないように）
      return res.json({ ok: true, at: m.at, user });
    }
    if (!id) id = crypto.randomBytes(16).toString('hex');
    const at = store.put(g, id, b.data);
    if (!at) return no(res, 400, 'shape');
    give(res, id);
    return res.json(Object.assign({ ok: true, at }, acc ? { user: null } : {}));
  }));
  return store;
}

module.exports = { mountBoxSave, createBoxStore, GAMES, LIMITS };
