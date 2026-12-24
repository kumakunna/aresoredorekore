// tests/kanri.js — くまくんだけの画面 /kanri（kanri-routes.js・指示80）
//
//   1 見られるのは、くまくんだけ（ログインなし 401・ほかの人と先生 403）。押す所も、全部同じ門
//   2 登録を閉める・もどす    3 アカウントを止める・もどす（部屋もとじる）    4 パスワードを作り直す    5 名前は字のまま出る

const http = require('http');
const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const { createRunner, assert, assertEqual } = require('./harness');
const { createAccounts } = require('../accounts');
const { createHostGate } = require('../host-gate');
const { SqliteSessionStore } = require('../session-store');
const { mountKanri } = require('../kanri-routes');

async function startServer() {
  const db = new Database(':memory:');
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')), display_name TEXT, stopped_at TEXT)");
  const store = new SqliteSessionStore({ db }), A = createAccounts({ db, forget: (id) => store.forget(id) });
  const id = {}; for (const n of ['owner', 'sensei', 'tomo', '<b>x</b>']) id[n] = (await A.register({ username: n, password: 'pass-1234' }, '1.1.1.1')).user.id;
  const gate = createHostGate({ db }), rooms = [];
  const door = gate.game('toy', { rooms: () => rooms, owner: (r) => r.by, empty: () => false, close: (r) => rooms.splice(rooms.indexOf(r), 1) });
  const app = express(); app.use(express.json());
  app.use(session({ secret: 'test-kanri', store, resave: false, saveUninitialized: false, cookie: { sameSite: 'lax' } }));
  app.post('/login', async (req, res) => { const r = await A.login(req.body, req.ip); if (r.ok) req.session.userId = r.user.id; res.status(r.ok ? 200 : r.status).json(r); });
  app.get('/me', (req, res) => res.json({ id: req.session.userId || null }));
  mountKanri(app, { fesRoleOf: (u) => (u === id.owner ? 'owner' : u === id.sensei ? 'staff' : null), hostGate: gate }, { accounts: A });
  const hs = http.createServer(app); await new Promise((r) => hs.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + hs.address().port;
  async function person(name, password) {
    const res = await fetch(url + '/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: password || 'pass-1234' }) });
    const cookie = (res.headers.getSetCookie() || []).map((c) => c.split(';')[0]).join('; ');
    return { status: res.status, cookie,
      get: async (p) => { const r = await fetch(url + p, { headers: { cookie } }); return { status: r.status, text: await r.text() }; },
      post: async (p, b) => { const r = await fetch(url + p, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(b || {}) }); return { status: r.status, body: await r.json() }; } };
  }
  const nobody = { get: async (p) => ({ status: (await fetch(url + p)).status }), post: async (p, b) => ({ status: (await fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}) })).status }) };
  return { A, id, rooms, door, person, nobody, close: () => new Promise((r) => hs.close(r)) };
}

(async function main() {
  const r = createRunner('kanri：くまくんだけの画面');
  const sv = await startServer(), me = await sv.person('owner'), acts = ['lock', 'stop', 'password'];

  await r.test('1 くまくんだけが見られる・押せる', async () => {
    assertEqual((await sv.nobody.get('/kanri')).status, 401, 'ログインなし');
    for (const n of ['sensei', 'tomo']) {
      const p = await sv.person(n); assertEqual((await p.get('/kanri')).status, 403, n); assert(!/tomo/.test((await p.get('/kanri')).text), n + 'には、名前の一覧が届かない');
      for (const a of acts) assertEqual((await p.post('/api/kanri/' + a, { id: sv.id.tomo, on: true })).status, 403, n + ' ' + a);
    }
    for (const a of acts) assertEqual((await sv.nobody.post('/api/kanri/' + a, { id: sv.id.tomo, on: true })).status, 401, 'ログインなし ' + a);
    assertEqual(sv.A.code(), '', '何も変わっていない'); assert((await sv.person('tomo')).status === 200, 'tomo も入れるまま');
    assertEqual((await me.get('/kanri')).status, 200, 'くまくん');
  });

  await r.test('2 登録を閉めると、合言葉が画面に出る。もどすと消える', async () => {
    assert(/だれでも登録できる/.test((await me.get('/kanri')).text), 'はじめは、だれでも');
    assertEqual((await me.post('/api/kanri/lock', { on: true })).status, 200, '閉める'); const code = sv.A.code(); assertEqual(code.length, 8, '合言葉ができた');
    assert((await me.get('/kanri')).text.includes(code), '画面に合言葉が出る');
    assertEqual((await sv.A.register({ username: 'atarasii', password: 'pass-1234' }, '1.1.1.1')).why, 'code', '合言葉なしでは作れない');
    await me.post('/api/kanri/lock', { on: true }); assert(sv.A.code() !== code, '新しくできる');
    await me.post('/api/kanri/lock', { on: false }); assertEqual(sv.A.code(), '', 'もどした'); assert(!/class="code">[A-Z0-9]/.test((await me.get('/kanri')).text), '合言葉が消えた');
  });

  await r.test('3 止める：ログインが切れて、部屋がとじる。もどすと入れる。係は止められない', async () => {
    const t = await sv.person('tomo'); assertEqual(JSON.parse((await t.get('/me')).text).id, sv.id.tomo, '入っている');
    assert(sv.door.check({ userId: sv.id.tomo }).ok, '部屋を作れる'); sv.rooms.push({ by: sv.id.tomo }, { by: sv.id.owner });
    assertEqual((await me.post('/api/kanri/stop', { id: sv.id.tomo, on: true })).status, 200, '止める');
    assertEqual(JSON.parse((await t.get('/me')).text).id, null, '開いたままの画面も、ログインが切れた'); assertEqual(sv.rooms.map((x) => x.by).join(), String(sv.id.owner), 'tomo の部屋だけとじた');
    assertEqual((await sv.person('tomo')).status, 403, '入れない'); assertEqual(sv.door.check({ userId: sv.id.tomo }).why, 'stopped', '部屋も作れない'); assert(/もどす/.test((await me.get('/kanri')).text), '「もどす」が出る');
    await me.post('/api/kanri/stop', { id: sv.id.tomo, on: false }); assertEqual((await sv.person('tomo')).status, 200, 'もどすと入れる');
    for (const n of ['owner', 'sensei']) assertEqual((await me.post('/api/kanri/stop', { id: sv.id[n], on: true })).status, 400, n + 'は止められない');
    for (const bad of [{ id: 999, on: true }, { id: 'x', on: true }, {}]) assertEqual((await me.post('/api/kanri/stop', bad)).status, 400, JSON.stringify(bad));
  });

  await r.test('4 パスワードを作り直す：返事に1回だけ出て、前のでは入れない。自分のは、ここでは変えられない', async () => {
    const a = await me.post('/api/kanri/password', { id: sv.id.tomo }); assertEqual(a.status, 200, '作り直す'); assertEqual(a.body.password.length, 10, '10文字');
    assertEqual((await sv.person('tomo')).status, 401, '前のでは入れない'); assertEqual((await sv.person('tomo', a.body.password)).status, 200, '新しいので入れる');
    assert(!(await me.get('/kanri')).text.includes(a.body.password), '画面を開き直すと、もう出ない');
    assertEqual((await me.post('/api/kanri/password', { id: sv.id.owner })).status, 400, '自分のは変えられない'); assertEqual((await me.get('/kanri')).status, 200, '自分は、入ったまま');
  });

  await r.test('5 名前は字のまま出る（HTML として動かない）。名前で検索できる', async () => {
    const all = (await me.get('/kanri')).text; assert(all.includes('&lt;b&gt;x&lt;/b&gt;') && !all.includes('<b>x</b>'), '名前が字のまま');
    const one = (await me.get('/kanri?q=TOM')).text; assert(/>tomo</.test(one) && !/>sensei</.test(one), 'さがした人だけ');
    assert((await me.get('/kanri?q=' + encodeURIComponent('"><script>')) ).text.includes('&quot;&gt;&lt;script&gt;'), '検索の字も、字のまま');
  });

  await sv.close();
  r.finish();
})();
