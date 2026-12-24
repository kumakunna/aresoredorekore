// box-save.js — 箱に入れたゲーム（public/<id>/）の記録の控えを預かる（指示80）
//
// 記録はふだん端末のブラウザ（localStorage）にある。ブラウザが消すことがある（iPhone の Safari は、7日さわらないと消す）ので、
// 同じ物をここにも置いておき、消えていた時に戻す。ログインは要らない。形はカミキリの kamikiri-save.js と同じ考え方。
//
//   GET /box/api/save/<id>          … 預けてある記録。{ ok, data, at }（無ければ data は null）
//   PUT /box/api/save/<id> { data } … 預ける。はじめての端末には、ここで番号（cookie）を渡す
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
/** keys：預かる localStorage の名前　bytes：1人分の大きさ　drop：名前など、置かない所（box-kit.js の data-drop と同じ書き方） */
const GAMES = {
  gakon: { keys: ['gakon.save.v1'], bytes: 32 * 1024, drop: ['name', 'riv.*.name'] },   // 始めは約1KB・全部のばして約14KB・友だちの名刺50枚で約21KB
  ketachigai: { keys: ['ketachigai.v1'], bytes: 8 * 1024, drop: [] }
};
const LIMITS = {
  rows: 3000,                          // 1本のゲームで預かる人数
  keepMs: 400 * 24 * 3600 * 1000,      // さわらない記録を残す長さ（cookie の長さも同じ。Chrome の上限が400日）
  windowMs: 10 * 60 * 1000, puts: 1500, fresh: 300   // 1つの IP から、10分に何回まで（学校は全員が同じ IP なので、ゆるめ）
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
  `);
  const q = {
    get: db.prepare('SELECT data, at FROM box_saves WHERE game = ? AND id = ?'),
    put: db.prepare('INSERT INTO box_saves (game, id, data, at) VALUES (?, ?, ?, ?) ON CONFLICT(game, id) DO UPDATE SET data = excluded.data, at = excluded.at'),
    count: db.prepare('SELECT COUNT(*) AS n FROM box_saves WHERE game = ?'),
    old: db.prepare('DELETE FROM box_saves WHERE at < ?'),
    trim: db.prepare('DELETE FROM box_saves WHERE game = ? AND id IN (SELECT id FROM box_saves WHERE game = ? ORDER BY at LIMIT ?)')
  };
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
    purge() { q.old.run(now() - L.keepMs); }
  };
}

function mountBoxSave(app, opts) {
  const o = opts || {}, store = o.store || createBoxStore(o.db, o), L = store.limits, now = o.now || (() => Date.now());
  const secure = o.secure !== undefined ? o.secure : process.env.NODE_ENV === 'production';
  const hits = new Map();
  try { store.purge(); } catch (e) { console.error('[box] 記録の掃除で例外:', e); }
  const timer = setInterval(() => { try { store.purge(); hits.clear(); } catch (e) { console.error('[box] 記録の掃除で例外:', e); } }, 6 * 3600 * 1000);
  if (timer.unref) timer.unref();
  function tooMany(req, kind) {
    const k = kind + '|' + (req.ip || ''), t = now();
    let h = hits.get(k);
    if (!h || t - h.t > L.windowMs) hits.set(k, h = { t, n: 0 });
    return ++h.n > L[kind];
  }
  const idOf = (req) => { const m = /(?:^|;\s*)box_id=([0-9a-f]{32})(?:;|$)/.exec(req.headers.cookie || ''); return m ? m[1] : null; };
  const give = (res, id) => res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure, path: '/box', maxAge: L.keepMs });
  const no = (res, status, why) => res.status(status).json({ ok: false, why });
  // 1つの失敗で、サーバーごと落とさない（ほかの遊びも同じプロセスで動いている）
  const guard = (fn) => (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!store.has(req.params.game)) return no(res, 404, 'game');
    try { fn(req, res); } catch (e) { console.error('[box] 記録の受け渡しで例外:', e.message); if (!res.headersSent) no(res, 500, 'error'); }
  };
  app.get('/box/api/save/:game', guard((req, res) => {
    const id = idOf(req), r = id && store.get(req.params.game, id);
    if (r) give(res, id);                                   // 開くたびに、cookie の期限をのばす
    res.json({ ok: true, data: r ? r.data : null, at: r ? r.at : 0 });
  }));
  app.put('/box/api/save/:game', guard((req, res) => {
    let id = idOf(req);
    if (tooMany(req, 'puts') || (!id && tooMany(req, 'fresh'))) return no(res, 429, 'busy');
    if (!id) id = crypto.randomBytes(16).toString('hex');
    const at = store.put(req.params.game, id, req.body && req.body.data);
    if (!at) return no(res, 400, 'shape');
    give(res, id);
    res.json({ ok: true, at });
  }));
  return store;
}

module.exports = { mountBoxSave, createBoxStore, GAMES, LIMITS };
