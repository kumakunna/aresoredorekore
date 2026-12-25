// kamikiri-save.js — 紙切りのゲーム「カミキリ」（public/kamikiri/）の記録を預かる
//
// 記録はふだん端末のブラウザ（localStorage）にある。ブラウザが消すことがあるので、同じ物をここにも置いておき、
// 消えていた時に戻す。ログインは要らない。
// **ログインしている人の記録は、端末ごとではなく、アカウントごとに1つ**（PC とスマホで、同じ記録になる）。
// アカウントは「あつまれ」の物をそのまま使う（ログイン・登録は server.js の /api/auth/）。ここは、だれがログインしているかを見るだけ。
//
//   GET    /kamikiri/api/save                … 預けてある記録。{ ok, data, at, user, wipe, dev }
//            user … ログインしている人 { id, name }（していなければ null）。wipe … 「記録を消す」をした時刻（ほかの端末にも消してもらう）
//            dev  … ログインした人の端末に、ログインする前から預けてあった記録（まだアカウントに入れていない分）
//   PUT    /kamikiri/api/save { data, base, u } … 預ける。はじめての端末には、ここで番号（cookie）を渡す
//            base … 受け取った時の at。ほかの端末が先に預けていたら、上書きせずに 409 { why:'old', data, at } を返す（画面が合わせてから、もう一度送る）
//            u    … この記録の持ち主（画面の覚え）。いまログインしている人とちがえば、409 { why:'who', … }
//   DELETE /kamikiri/api/save                … 消す（画面の「記録を消す」）
//   POST   /kamikiri/api/code { data }       … 引っこし番号を出す（8けた・24時間）
//   POST   /kamikiri/api/take { code }       … 引っこし番号で受け取る
//
// ・端末の見分けは cookie の番号だけ（HttpOnly・当てられない長さ）。DB には、番号そのものではなく、その SHA-256 を置く
// ・base の無い頼み（v2.40 までの画面が開いたままの端末）は、ログインしていても、端末の分として預かる。アカウントの記録を、古い画面が上書きしないように
// ・中身は点数・設定・見つけた物だけ。**名前は端末が外してから送る**（ここでも外す）
// ・中身の意味は知らない。大きさと形（オブジェクトか）だけを見る。受け取った端末が、使う前に項目ごとに確かめる
// ・400日さわっていない記録は消す。数が多すぎる時は、古い順に消す

'use strict';

const crypto = require('crypto');

const COOKIE = 'kk_id';
const LIMITS = {
  bytes: 16 * 1024,                    // 1人分の大きさ（ふだんは 2〜4KB）
  rows: 10000,                         // 預かる人数
  keepMs: 400 * 24 * 3600 * 1000,      // さわらない記録を残す長さ（cookie の長さも同じ。Chrome の上限が400日）
  codeMs: 24 * 3600 * 1000,            // 引っこし番号が使える長さ
  codes: 2000,
  takes: 5,                            // 1つの番号で受け取れる回数
  // 1つの IP から、10分に何回まで（学校は全員が同じ IP なので、ゆるめ）
  windowMs: 10 * 60 * 1000, puts: 1500, fresh: 300, code: 60, take: 60
};
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // まぎらわしい字（0 O 1 I L）は使わない

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function createKamikiriStore(db, opts) {
  const o = opts || {};
  const L = Object.assign({}, LIMITS, o.limits || {});
  const now = o.now || (() => Date.now());
  db.exec(`
    CREATE TABLE IF NOT EXISTS kamikiri_saves (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS kamikiri_saves_at ON kamikiri_saves(at);
    CREATE TABLE IF NOT EXISTS kamikiri_codes (
      code TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      until INTEGER NOT NULL,
      left INTEGER NOT NULL
    );
  `);
  const q = {
    get: db.prepare('SELECT data, at FROM kamikiri_saves WHERE id = ?'),
    put: db.prepare('INSERT INTO kamikiri_saves (id, data, at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, at = excluded.at'),
    del: db.prepare('DELETE FROM kamikiri_saves WHERE id = ?'),
    count: db.prepare('SELECT COUNT(*) AS n FROM kamikiri_saves'),
    old: db.prepare('DELETE FROM kamikiri_saves WHERE at < ?'),
    trim: db.prepare('DELETE FROM kamikiri_saves WHERE id IN (SELECT id FROM kamikiri_saves ORDER BY at LIMIT ?)'),
    cGet: db.prepare('SELECT data, until, left FROM kamikiri_codes WHERE code = ?'),
    cPut: db.prepare('INSERT INTO kamikiri_codes (code, data, until, left) VALUES (?, ?, ?, ?)'),
    cUse: db.prepare('UPDATE kamikiri_codes SET left = left - 1 WHERE code = ?'),
    cOld: db.prepare('DELETE FROM kamikiri_codes WHERE until < ? OR left <= 0'),
    cCount: db.prepare('SELECT COUNT(*) AS n FROM kamikiri_codes')
  };
  /** 預けてよい形か。よければ文字列、だめなら null。sat … 途中の1回（save）を、端末が書いた時刻。wipe … 前に「記録を消す」をした時刻 */
  function pack(data, wipe) {
    if (!isObj(data) || !isObj(data.meta)) return null;
    const meta = Object.assign({}, data.meta);
    delete meta.name;
    const o = { meta, save: isObj(data.save) ? data.save : null }, sat = Math.floor(Number(data.sat));
    if (sat > 0 && sat < 1e14) o.sat = sat;
    if (wipe) o.wipe = wipe;
    const s = JSON.stringify(o);
    return Buffer.byteLength(s) <= L.bytes ? s : null;
  }
  const ACC = (uid) => 'user:' + uid;   // アカウントの分の番号（端末の番号は16進32けたなので、ぶつからない）
  return {
    limits: L, ACC,
    get(id) { const r = q.get.get(sha(id)); return r ? { data: JSON.parse(r.data), at: r.at } : null; },
    /** 預ける。{ at } か { why, … }。base を渡した時は、それより新しい物があれば上書きしない */
    put(id, data, base) {
      const key = sha(id), r = q.get.get(key), old = r && JSON.parse(r.data), s = pack(data, old && old.wipe);
      if (!s) return { why: 'shape' };
      if (r && base !== undefined && base !== r.at) return { why: 'old', data: old, at: r.at };
      if (!r) { const over = q.count.get().n + 1 - L.rows; if (over > 0) q.trim.run(over); }
      const at = r ? Math.max(now(), r.at + 1) : now();       // 同じ時刻に2回来ても、かならず進む
      q.put.run(key, s, at);
      return { at };
    },
    del(id) { q.del.run(sha(id)); },
    /** アカウントの「記録を消す」。消した時刻だけを残して、ほかの端末が古い記録を持ってきても、そこで気づけるようにする */
    wipe(id) {
      const key = sha(id), r = q.get.get(key), t = r ? Math.max(now(), r.at + 1) : now();
      q.put.run(key, JSON.stringify({ meta: {}, save: null, sat: t, wipe: t }), t);
      return t;
    },
    code(data) {
      const s = pack(data); if (!s) return null;
      q.cOld.run(now());
      if (q.cCount.get().n >= L.codes) return null;
      let c;
      do { c = Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); } while (q.cGet.get(c));
      const until = now() + L.codeMs;
      q.cPut.run(c, s, until, L.takes);
      return { code: c, until };
    },
    take(code) {
      const c = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (c.length !== 8) return null;
      const r = q.cGet.get(c);
      if (!r || r.until < now() || r.left <= 0) return null;
      q.cUse.run(c);
      return JSON.parse(r.data);
    },
    purge() { q.old.run(now() - L.keepMs); q.cOld.run(now()); }
  };
}

function mountKamikiriSave(app, opts) {
  const o = opts || {};
  const store = o.store || createKamikiriStore(o.db, o);
  const L = store.limits;
  const now = o.now || (() => Date.now());
  const secure = o.secure !== undefined ? o.secure : process.env.NODE_ENV === 'production';
  try { store.purge(); } catch (e) { console.error('[kamikiri] 記録の掃除で例外:', e); }
  const timer = setInterval(() => { try { store.purge(); hits.clear(); } catch (e) { console.error('[kamikiri] 記録の掃除で例外:', e); } }, 6 * 3600 * 1000);
  if (timer.unref) timer.unref();

  const hits = new Map();
  function tooMany(req, kind) {
    const k = kind + '|' + (req.ip || ''), t = now();
    let h = hits.get(k);
    if (!h || t - h.t > L.windowMs) hits.set(k, h = { t, n: 0 });
    return ++h.n > L[kind];
  }
  const idOf = (req) => { const m = /(?:^|;\s*)kk_id=([0-9a-f]{32})(?:;|$)/.exec(req.headers.cookie || ''); return m ? m[1] : null; };
  const give = (res, id) => res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure, path: '/kamikiri', maxAge: L.keepMs });
  // 1つの失敗で、サーバーごと落とさない（ほかの遊びも同じプロセスで動いている）
  const guard = (fn) => (req, res) => {
    res.set('Cache-Control', 'no-store');
    try { fn(req, res); } catch (e) { console.error('[kamikiri] 記録の受け渡しで例外:', e.message); if (!res.headersSent) res.status(500).json({ ok: false, why: 'error' }); }
  };
  const no = (res, status, why) => res.status(status).json({ ok: false, why });
  // いまログインしている人。セッション（server.js）の番号から、見せる名前を引く
  let row = null;
  const userOf = o.user || ((req) => {
    const uid = req.session && req.session.userId;
    if (!uid || !o.db) return null;
    if (!row) row = o.db.prepare('SELECT id, username, display_name FROM users WHERE id = ?');
    const u = row.get(uid);
    return u ? { id: u.id, name: u.display_name || u.username } : null;
  });
  const has = (r) => !!r && Object.keys(r.data.meta).length > 0;      // 消したしるしだけの行は、記録ではない
  const out = (r) => (has(r) ? r.data : null);

  app.get('/kamikiri/api/save', guard((req, res) => {
    const id = idOf(req), dev = id && store.get(id), user = userOf(req);
    if (dev) give(res, id);                                 // 開くたびに、cookie の期限をのばす
    if (!user) return res.json({ ok: true, data: out(dev), at: dev ? dev.at : 0, user: null });
    const r = store.get(store.ACC(user.id));
    return res.json({ ok: true, data: out(r), at: r ? r.at : 0, user, wipe: (r && r.data.wipe) || 0, dev: out(dev) });
  }));
  app.put('/kamikiri/api/save', guard((req, res) => {
    const b = isObj(req.body) ? req.body : {}, user = b.base === undefined ? null : userOf(req);
    let id = idOf(req);
    if (tooMany(req, 'puts') || (!id && !user && tooMany(req, 'fresh'))) return no(res, 429, 'busy');
    if (!id && !user) id = crypto.randomBytes(16).toString('hex');
    // u … 送ってきた記録が、だれの物か（画面の覚え）。別の人がログインしていたら、まぜない
    if (user && b.u && b.u !== user.id) { const r = store.get(store.ACC(user.id)); return res.status(409).json({ ok: false, why: 'who', data: out(r), at: r ? r.at : 0, user, wipe: (r && r.data.wipe) || 0 }); }
    const r = store.put(user ? store.ACC(user.id) : id, b.data, b.base);
    if (r.why === 'old') return res.status(409).json({ ok: false, why: 'old', data: r.data, at: r.at, user, wipe: r.data.wipe || 0 });
    if (r.why) return no(res, 400, r.why);
    if (!user) give(res, id);
    else if (id) { store.del(id); res.clearCookie(COOKIE, { path: '/kamikiri' }); }       // 端末の分は、もうアカウントに入った
    return res.json({ ok: true, at: r.at, user });
  }));
  app.delete('/kamikiri/api/save', guard((req, res) => {
    const id = idOf(req), user = userOf(req);
    if (id) store.del(id);
    if (!user) return res.json({ ok: true });
    const t = store.wipe(store.ACC(user.id));
    return res.json({ ok: true, at: t, wipe: t, user });
  }));
  app.post('/kamikiri/api/code', guard((req, res) => {
    if (tooMany(req, 'code')) return no(res, 429, 'busy');
    const c = store.code(req.body && req.body.data);
    if (!c) return no(res, 400, 'shape');
    res.json({ ok: true, code: c.code, until: c.until });
  }));
  app.post('/kamikiri/api/take', guard((req, res) => {
    if (tooMany(req, 'take')) return no(res, 429, 'busy');
    const d = store.take(req.body && req.body.code);
    if (!d) return no(res, 404, 'none');
    res.json({ ok: true, data: d });
  }));
  return store;
}

module.exports = { mountKamikiriSave, createKamikiriStore, LIMITS };
