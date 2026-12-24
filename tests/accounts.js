// tests/accounts.js — アカウントの決まり（accounts.js・指示80）
//
//   1 だれでも作れる（名前とパスワードだけ）       2 だめな形は断る
//   3 同じ名前は、同時に来ても1つだけ              4 係の名前は、だれにも渡さない
//   5 合言葉がいる形に、いつでもできる・もどせる    6 作れる数の上限
//   7 まちがいが続いたら休む（本人は、ほかの所から入れる）  8 止める・もどす  9 パスワードを作り直す
//   10 本物の server.js につながっている（登録・AI・記録の大きさ）
//
// 数の期待値は、実装の LIMITS を読まずに具体の数で書く（落とし穴10-a）。時計だけを進める。

const path = require('path');
const { spawn } = require('child_process');
const Database = require('better-sqlite3');
const { createRunner, assert, assertEqual } = require('./harness');
const { createAccounts, LIMITS } = require('../accounts');

const MIN = 60 * 1000, HOUR = 60 * MIN;
function fresh(limits) {
  const db = new Database(':memory:');
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')), display_name TEXT, stopped_at TEXT)");
  const t = { at: Date.UTC(2026, 11, 24, 10) }, forgot = [];
  const A = createAccounts({ db, now: () => t.at, limits, reserved: () => ['kakari-sensei'], forget: (id) => forgot.push(id) });
  return { db, A, t, forgot, n: () => db.prepare('SELECT COUNT(*) AS n FROM users').get().n };
}
const make = (x, username, ip, code) => x.A.register({ username, password: 'pass-1234', code }, ip || '1.1.1.1');
const enter = (x, username, password, ip) => x.A.login({ username, password: password || 'pass-1234' }, ip || '1.1.1.1');

/** 本物の server.js を、手元だけの番号で立てる（fixes48 の 48-8 と同じやり方。DB も本物なので、使った人は消す） */
async function startTestServer(port) {
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PORT: String(port), GEMINI_API_KEY: '' }), stdio: 'ignore' });
  const url = 'http://127.0.0.1:' + port; let cookie = '';
  for (let i = 0; i < 80; i++) { try { await fetch(url + '/api/auth/me'); break; } catch (e) { await new Promise((r) => setTimeout(r, 250)); } }
  return { stop: () => srv.kill(), forget() { cookie = ''; },
    async call(method, p, body) {
      const res = await fetch(url + p, { method, headers: Object.assign({ 'content-type': 'application/json' }, cookie ? { cookie } : {}), body: body === undefined ? undefined : JSON.stringify(body) });
      const c = (res.headers.getSetCookie() || []).map((x) => x.split(';')[0]).join('; '); if (c) cookie = c;
      return { status: res.status, body: await res.json().catch(() => null) };
    } };
}

(async function main() {
  const r = createRunner('accounts：アカウントの決まり');

  await r.test('1 名前とパスワードだけで作れて、そのまま入れる。パスワードの字は DB に無い', async () => {
    const x = fresh(), a = await make(x, '  くまさん  ');
    assert(a.ok, JSON.stringify(a)); assertEqual(a.user.username, 'くまさん', '前後の空白は落ちる'); assertEqual(a.user.displayName, 'くまさん', '見せる名前は、ユーザー名から始まる');
    assert(!/pass-1234/.test(JSON.stringify(x.db.prepare('SELECT * FROM users').all())), 'パスワードは、もとの字で残らない');
    assert((await enter(x, 'くまさん')).ok, '入れる');
  });

  await r.test('2 空・短い・21文字・見えない字・字でない物は断る。DB は増えない', async () => {
    const x = fresh();
    const bad = [['', 'pass-1234', 400], ['   ', 'pass-1234', 400], ['a', '12345', 400], ['a', 123456, 400], [{ a: 1 }, 'pass-1234', 400], ['あ'.repeat(21), 'pass-1234', 400], ['a\u200Bb', 'pass-1234', 400], ['a', 'x'.repeat(101), 400]];
    for (const [u, p, want] of bad) assertEqual((await x.A.register({ username: u, password: p }, '1.1.1.1')).status, want, JSON.stringify([u, p]).slice(0, 60));
    assertEqual((await x.A.register(undefined, '1.1.1.1')).status, 400, '中身なし');
    assertEqual(x.n(), 0, '1つも増えていない');
    assert((await make(x, 'あ'.repeat(20))).ok, '20文字は通る');
  });

  await r.test('3 同じ名前は断る。同時に2つ来ても、1つだけが通る', async () => {
    const x = fresh(), [a, b] = await Promise.all([make(x, 'dou'), make(x, 'dou')]);
    assertEqual([a.ok, b.ok].filter(Boolean).length, 1, '通ったのは1つ'); assertEqual((a.ok ? b : a).status, 409, 'もう1つは「使われています」');
    assertEqual((await make(x, 'dou')).why, 'taken', 'あとから来ても断る'); assertEqual(x.n(), 1, '1人だけ');
  });

  await r.test('4 係の名前（.env）は、まだだれも登録していなくても、渡さない', async () => {
    const x = fresh();
    for (const u of ['kakari-sensei', 'Kakari-Sensei', ' kakari-sensei ']) assertEqual((await make(x, u)).status, 409, u);
    assertEqual(x.n(), 0, '増えていない');
  });

  await r.test('5 合言葉がいる形：無いと断り（欄を出す印）、合えば通る。作り直すと前の合言葉は通らない。もどすと、いらない', async () => {
    const x = fresh(); assertEqual(x.A.code(), '', 'はじめは、いらない');
    const c1 = x.A.lock(); assertEqual(c1.length, 8, '8文字'); assert(!/[01OIL]/.test(c1), '見まちがえる字が無い');
    const none = await make(x, 'a1'); assertEqual(none.status + none.why, '403code', '合言葉なし');
    assertEqual((await make(x, 'a1', null, 'ZZZZZZZZ')).status, 403, 'ちがう合言葉');
    assert((await make(x, 'a1', null, ' ' + c1.toLowerCase() + ' ')).ok, '小文字と空白でも通る');
    const c2 = x.A.lock(); assert(c1 !== c2, '新しい合言葉になる');
    assertEqual((await make(x, 'a2', null, c1)).status, 403, '前の合言葉は通らない');
    assert((await enter(x, 'a1')).ok, 'いまある人は、そのまま入れる');
    x.A.unlock(); assert((await make(x, 'a2')).ok, 'もどすと、いらない');
  });

  await r.test('6 作れる数：同じ所から1時間に40人。ほかの所は通る。1時間たてば通る。ぜんぶで1日500人', async () => {
    assertEqual([LIMITS.make.n, LIMITS.make.ms, LIMITS.makeAll.n, LIMITS.makeAll.ms].join(), [40, HOUR, 500, 24 * HOUR].join(), '数の決まり');
    const x = fresh({ make: { ms: HOUR, n: 3 }, makeAll: { ms: 24 * HOUR, n: 5 } });
    for (let i = 0; i < 3; i++) assert((await make(x, 'm' + i)).ok, i + '人目');
    assertEqual((await make(x, 'm3')).status, 429, '同じ所の4人目');
    assert((await make(x, 'm3', '2.2.2.2')).ok, 'ほかの所は通る');
    x.t.at += HOUR; assert((await make(x, 'm4')).ok, '1時間たてば通る');
    assertEqual((await make(x, 'm5', '3.3.3.3')).status, 429, 'ぜんぶで5人をこえた');
    x.t.at += 24 * HOUR; assert((await make(x, 'm5', '3.3.3.3')).ok, '1日たてば通る');
    assertEqual((await make(x, 'm5', '4.4.4.4')).status, 409, '断ったものは、数に入らない（名前の重なりが先）');
  });

  await r.test('7 10回まちがえたら、10分お休み。本人は、ほかの所からなら入れる', async () => {
    const x = fresh(); await make(x, 'kuma');
    for (let i = 0; i < 10; i++) assertEqual((await enter(x, 'kuma', 'chigau')).status, 401, (i + 1) + '回目');
    assertEqual((await enter(x, 'kuma')).status, 429, '11回目は、合っていても待つ');
    assert((await enter(x, 'kuma', null, '9.9.9.9')).ok, 'ほかの所の本人は入れる');
    x.t.at += 10 * MIN; assert((await enter(x, 'kuma')).ok, '10分たてば入れる');
    assertEqual((await enter(x, 'inai')).status, 401, 'いない名前も、同じ返事');
  });

  await r.test('8 止める：入れない・ログインの記憶を切る。もどすと入れる（記録は消えない）', async () => {
    const x = fresh(), a = await make(x, 'arasi'); x.A.stop(a.user.id);
    assertEqual((await enter(x, 'arasi')).why, 'stopped', '入れない'); assertEqual(x.forgot.join(), String(a.user.id), 'ログインを切った');
    assertEqual((await enter(x, 'arasi', 'chigau')).status, 401, 'パスワードがちがう人には、止めたことを知らせない');
    x.A.resume(a.user.id); assert((await enter(x, 'arasi')).ok, 'もどすと入れる'); assertEqual(x.n(), 1, '消していない');
  });

  await r.test('9 パスワードを作り直す：前のでは入れない・新しいので入れる・ほかの端末のログインも切れる', async () => {
    const x = fresh(), a = await make(x, 'wasure'), p = await x.A.newPassword(a.user.id);
    assertEqual(p.length, 10, '10文字'); assertEqual((await enter(x, 'wasure')).status, 401, '前のでは入れない'); assert((await enter(x, 'wasure', p)).ok, '新しいので入れる');
    assertEqual(x.forgot.join(), String(a.user.id), 'ログインを切った');
  });

  await r.test('10 本物：合言葉なしで登録して入れる・AI はログインなしでも届く・大きすぎる記録は断り、遊びは続く', async () => {
    const NAME = 'tesuto80-accounts', db = require('../db'), wipe = () => { const u = db.prepare('SELECT id FROM users WHERE username = ?').get(NAME); if (u) { ['pairs', 'matches'].forEach((t) => db.prepare('DELETE FROM ' + t + ' WHERE user_id = ?').run(u.id)); db.prepare('DELETE FROM users WHERE id = ?').run(u.id); } };
    wipe(); const sv = await startTestServer(3463);
    try {
      assertEqual((await sv.call('POST', '/api/ai-describe', { name: '傘' })).status, 503, 'AI：ログインなしでも届く（鍵が無いので 503。401 ではない）');
      assertEqual((await sv.call('POST', '/api/ai-describe', { name: 'あ'.repeat(31) })).status, 400, 'AI：長すぎる字は断る');
      assertEqual((await sv.call('POST', '/api/matches', { player_names: ['a'] })).status, 401, '記録は、ログインした人だけ');
      const a = await sv.call('POST', '/api/auth/register', { username: NAME, password: 'pass-1234' }); assertEqual(a.status, 200, JSON.stringify(a.body)); assertEqual((await sv.call('GET', '/api/auth/me')).body.username, NAME, 'そのまま入っている');
      assertEqual((await sv.call('POST', '/api/matches', { player_names: Array(500).fill('ながいなまえ') })).status, 413, '名前が多すぎる試合');
      const m = await sv.call('POST', '/api/matches', { player_names: ['あき', 'びび'] }); assertEqual(m.status, 201, 'ふつうの試合');
      const many = Array.from({ length: 3000 }, (_, i) => 'n' + i), t0 = Date.now(); assertEqual((await sv.call('PATCH', '/api/matches/' + m.body.id + '/round', { mode: 'x', players: many })).status, 200, '名前が多すぎても、落ちない'); assert(Date.now() - t0 < 2000, 'すぐ返る（' + (Date.now() - t0) + 'ms）');
      let last = 0; for (let i = 0; i < 6 && last !== 413; i++) last = (await sv.call('PATCH', '/api/matches/' + m.body.id + '/round', { mode: 'x', detail: { t: 'x'.repeat(80000) } })).status; assertEqual(last, 413, '1試合が大きくなりすぎたら断る');
      assertEqual((await sv.call('GET', '/api/matches')).body.length, 1, '前の記録は、そのまま読める');
    } finally { sv.stop(); await new Promise((r2) => setTimeout(r2, 300)); wipe(); }
  });

  r.finish();
})();
