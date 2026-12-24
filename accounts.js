// accounts.js — アカウントの決まり（指示80・くまくんの決め 2026-12-24）
//
//   ・**だれでも作れる。**決めるのは、ユーザー名とパスワードだけ。合言葉はいらない（メールも聞かない）
//   ・荒らされた時は、くまくんが /kanri で「合言葉がいる」にもどせる。サーバーは動かし直さない＝部屋は消えない。
//     合言葉は、その時に新しく作る（前のは使い回さない）
//   ・止めたアカウントは、ログインできない・部屋を作れない。消さないので、もどせる
//
// ここは express も socket.io も知らない。server.js（登録とログイン）と kanri-routes.js（くまくんの画面）が使う。

'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { matchesRegisterCode } = require('./register-code');
const { createHits } = require('./hits');

const MIN = 60 * 1000, HOUR = 60 * MIN;
const LIMITS = {
  nameMax: 20, passMin: 6, passMax: 100,
  make: { ms: HOUR, n: 40 },             // 同じ所（IP）から、1時間に作れる数。学校は全員が同じ IP なので、ゆるめ
  makeAll: { ms: 24 * HOUR, n: 500 },    // ぜんぶで、1日に作れる数
  miss: { ms: 10 * MIN, n: 10 },         // 同じ所から、同じ名前に、10分にまちがえてよい数（ほかの所からの本人は止めない）
  missIp: { ms: 10 * MIN, n: 100 }       // 同じ所から、10分にまちがえてよい数
};
const T = {
  入れて: 'ユーザー名と、6文字以上のパスワードを入れてね',
  長い: 'ユーザー名は20文字までです',
  使えない: 'そのユーザー名は使えません。ほかの名前にしてね',
  もうある: 'そのユーザー名は、もう使われています。ほかの名前にしてね',
  合言葉: 'いまは、登録に合言葉がいります。知っている人にたずねてね',
  合言葉ちがい: '合言葉がちがうようです。もう一度たしかめてね',
  混んでいる: 'いま、登録がこんでいます。しばらくしてから、もう一度ためしてください',
  ちがう: 'ユーザー名かパスワードがちがうようです。もう一度たしかめてね',
  まちがい続き: 'まちがいが続いたので、少しお休みします。10分たってから、もう一度ためしてください',
  止めた: 'このアカウントは、いま使えません'
};
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // 見まちがえる字（0 O 1 I L）を使わない
const word = (n) => Array.from({ length: n }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
const no = (status, why, error) => ({ ok: false, status, why, error });

/**
 * @param {object} opts { db, reserved: () => 取っておく名前の並び（係の名前）, forget: (userId) => ログインの記憶を消す, now, limits }
 */
function createAccounts(opts) {
  const o = opts, db = o.db, now = o.now || (() => Date.now()), L = Object.assign({}, LIMITS, o.limits || {}), hits = createHits(now);
  db.exec('CREATE TABLE IF NOT EXISTS app_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  const q = {
    byName: db.prepare('SELECT * FROM users WHERE username = ?'),
    byId: db.prepare('SELECT * FROM users WHERE id = ?'),
    add: db.prepare('INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)'),
    pass: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
    stop: db.prepare('UPDATE users SET stopped_at = ? WHERE id = ?'),
    count: db.prepare("SELECT COUNT(*) AS n, SUM(created_at >= datetime('now', '-1 day')) AS day FROM users"),
    list: db.prepare("SELECT id, username, display_name, created_at, stopped_at FROM users WHERE ? = '' OR instr(lower(username), lower(?)) OR instr(lower(display_name), lower(?)) ORDER BY id DESC LIMIT ?"),
    get: db.prepare('SELECT v FROM app_settings WHERE k = ?'),
    set: db.prepare('INSERT INTO app_settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')
  };
  const out = (u) => ({ id: u.id, username: u.username, displayName: u.display_name || u.username });
  /** 係の名前（.env の FES_OWNER・FES_STAFF）。だれかが先にその名前で登録すると、係になれてしまうので、取っておく */
  const reserved = (name) => (o.reserved ? o.reserved() : []).some((x) => x.toLowerCase() === name.toLowerCase());
  /** 登録にいる合言葉。空なら、いらない（だれでも登録できる） */
  const code = () => { const r = q.get.get('register_code'); return r ? r.v : ''; };

  return {
    limits: L, code,
    /** 「合言葉がいる」にする（新しい合言葉を作って返す）／「だれでも」にもどす */
    lock() { const c = word(8); q.set.run('register_code', c); return c; },
    unlock() { q.set.run('register_code', ''); },

    async register(input, ip) {
      const b = input || {}, name = typeof b.username === 'string' ? b.username.trim() : '', pass = b.password;
      if (!name || typeof pass !== 'string' || pass.length < L.passMin || pass.length > L.passMax) return no(400, 'form', T.入れて);
      if (Array.from(name).length > L.nameMax) return no(400, 'long', T.長い);
      if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name)) return no(400, 'name', T.使えない);   // 見えない字（ほかの人の名前に見せかけられる）
      if (code() && !matchesRegisterCode(b.code, [code()])) return no(403, 'code', b.code ? T.合言葉ちがい : T.合言葉);
      if (q.byName.get(name) || reserved(name)) return no(409, 'taken', T.もうある);
      if (hits.full('make|' + ip, L.make) || hits.full('make', L.makeAll)) return no(429, 'busy', T.混んでいる);
      hits.add('make|' + ip, L.make); hits.add('make', L.makeAll);
      const hash = await bcrypt.hash(pass, 10);            // 待っている間、ほかの人の通信を止めない
      try { return { ok: true, user: out(q.byId.get(q.add.run(name, hash, name).lastInsertRowid)) }; }
      catch (e) { if (/UNIQUE/.test(e.message)) return no(409, 'taken', T.もうある); throw e; }   // 同じ名前が、同時に来た
    },

    async login(input, ip) {
      const b = input || {}, name = typeof b.username === 'string' ? b.username : '', pass = typeof b.password === 'string' ? b.password : '';
      const mine = 'miss|' + ip + '|' + name.slice(0, 40), all = 'miss|' + ip;
      if (hits.full(mine, L.miss) || hits.full(all, L.missIp)) return no(429, 'wait', T.まちがい続き);
      const u = q.byName.get(name);
      if (!u || !(await bcrypt.compare(pass, u.password_hash))) { hits.add(mine, L.miss); hits.add(all, L.missIp); return no(401, 'miss', T.ちがう); }
      if (u.stopped_at) return no(403, 'stopped', T.止めた);
      return { ok: true, user: out(u) };
    },

    // ---- くまくんの画面（/kanri）が使う ----
    get(id) { const u = q.byId.get(id); return u ? out(u) : null; },
    counts() { const r = q.count.get(); return { all: r.n, day: r.day || 0 }; },
    list(word_, n) { const w = String(word_ || '').trim().slice(0, 40); return q.list.all(w, w, w, n || 30); },
    stop(id) { q.stop.run(new Date(now()).toISOString(), id); if (o.forget) o.forget(id); },
    resume(id) { q.stop.run(null, id); },
    /** パスワードを忘れた人に、新しいパスワードを作る（1回だけ見せる）。前のログインは全部切れる */
    async newPassword(id) { const p = word(10); q.pass.run(await bcrypt.hash(p, 10), id); if (o.forget) o.forget(id); return p; }
  };
}

module.exports = { createAccounts, LIMITS };
