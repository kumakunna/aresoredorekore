// tests/host-gate.js — 部屋を作ってよい人の決まり（host-gate.js・指示80）
//
//   1〜3 決まりそのもの（作り物のゲーム2本で）   4〜6 本物のサーバーで、あつまれがこれを通っているか
// ほかのゲーム（カミキリなど）が通っているかは、そのゲームの検査で見る
//
// 数の期待値（1人5つ・ぜんぶで200）は、実装の LIMITS を読まずに書く（落とし穴10-a）。

const http = require('http');
const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const { io: ioClient } = require('socket.io-client');
const { createRunner, assert, assertEqual } = require('./harness');
const { createHostGate } = require('../host-gate');
const { attachRealtime, RoomStore } = require('../realtime');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label) { for (let i = 0; i < 200; i++) { if (fn()) return; await sleep(25); } throw new Error('条件が満たされませんでした: ' + label); }

/** 作り物のゲーム：部屋は { by, live } だけ */
function toy(gate, id) {
  const rooms = [], shut = [];
  const door = gate.game(id, { rooms: () => rooms, owner: (r) => r.by, empty: (r) => !r.live, close: (r) => { shut.push(r); rooms.splice(rooms.indexOf(r), 1); } });
  return { rooms, shut, make(userId, live) { const h = door.check(userId ? { userId } : {}); if (h.ok) rooms.push({ by: h.userId, live: live !== false }); return h.ok ? 'ok' : h.why; } };
}
function usersDb() {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, display_name TEXT, stopped_at TEXT)');
  for (let i = 1; i <= 60; i++) db.prepare('INSERT INTO users (id, username) VALUES (?, ?)').run(i, 'u' + i);
  return db;
}
function startServer(opts) {
  const app = express(), db = usersDb();
  const sm = session({ secret: 'test-gate', resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: 'lax' } });
  app.use(express.json()); app.use(sm);
  app.post('/test-login', (req, res) => { req.session.userId = req.body.userId; res.json({ ok: true }); });
  const hs = http.createServer(app), store = new RoomStore();
  const io = attachRealtime(hs, sm, Object.assign({ store, db: null, describe: async () => ({ description: 'x' }), countdownMs: 0, fesStore: null, hostGate: createHostGate({ db }) }, opts || {}));
  return new Promise((ok) => hs.listen(0, '127.0.0.1', () => { const url = 'http://127.0.0.1:' + hs.address().port; ok({ url, db, store, io, close: () => new Promise((r) => { io.stopTimers(); io.close(() => hs.close(() => r())); }) }); }));
}
async function cookieOf(sv, userId) {
  if (!userId) return '';
  const res = await fetch(sv.url + '/test-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ userId }) });
  return (res.headers.getSetCookie() || []).map((c) => c.split(';')[0]).join('; ');
}
async function phone(sv, userId) {
  const cookie = await cookieOf(sv, userId);
  const s = ioClient(sv.url, Object.assign({ transports: ['polling'], forceNew: true, reconnection: false }, cookie ? { extraHeaders: { Cookie: cookie } } : {}));
  const p = { s, closed: null, up: false, call: (ev, d) => new Promise((r) => { const t = setTimeout(() => r({ ok: false, error: 'timeout' }), 5000); s.emit(ev, d || {}, (a) => { clearTimeout(t); r(a || {}); }); }) };
  s.on('room:closed', (d) => { p.closed = d; }); s.on('connect', () => { p.up = true; }); s.on('hb:ping', () => s.emit('hb:pong'));
  await until(() => p.up, 'つながる'); return p;
}

(async function main() {
  const r = createRunner('host-gate：部屋を作ってよい人');

  await r.test('1 ログインしていない人と、止めた人は作れない。もどすと作れる', () => {
    const db = usersDb(), g = toy(createHostGate({ db }), 'a');
    assertEqual(g.make(null), 'login', 'ログインなし'); assertEqual(g.make(7), 'ok', 'ログインあり');
    db.prepare("UPDATE users SET stopped_at = '2026-12-24' WHERE id = 7").run(); assertEqual(g.make(7), 'stopped', '止めた人');
    db.prepare('UPDATE users SET stopped_at = NULL WHERE id = 7').run(); assertEqual(g.make(7), 'ok', 'もどした人');
    assertEqual(toy(createHostGate(), 'b').make(7), 'ok', 'DB が無い検査でも、ログインだけは見る');
  });

  await r.test('2 1人5つまで。だれもいない自分の部屋は、古い順に片付けて作れる。ほかの人の部屋にはさわらない', () => {
    const g = toy(createHostGate(), 'a');
    for (let i = 0; i < 5; i++) assertEqual(g.make(1), 'ok', (i + 1) + 'つ目');
    assertEqual(g.make(1), 'many', '6つ目は断る'); assertEqual(g.make(2), 'ok', 'ほかの人は作れる');
    g.rooms[2].live = false; const old = g.rooms[2];
    assertEqual(g.make(1), 'ok', '空いた部屋があれば作れる'); assert(g.shut.length === 1 && g.shut[0] === old, '片付けたのは、空いていた1つだけ');
    const h = toy(createHostGate(), 'b'); for (let i = 0; i < 12; i++) assertEqual(h.make(3, false), 'ok', '出てすぐ作り直す人は、何回でも作れる'); assertEqual(h.rooms.length, 5, 'たまらない');
  });

  await r.test('3 ぜんぶで200まで。数はゲームごと。止めた人の部屋は、全部のゲームでとじる', () => {
    const gate = createHostGate(), a = toy(gate, 'a'), b = toy(gate, 'b');
    for (let i = 0; i < 200; i++) assertEqual(a.make(100 + Math.floor(i / 5)), 'ok', i + '');
    assertEqual(a.make(1), 'busy', '201こ目'); assertEqual(b.make(1), 'ok', 'ほかのゲームは作れる'); assertEqual(b.make(100), 'ok', '同じ人も、ほかのゲームなら作れる');
    assertEqual(gate.count(100), 6, 'その人の部屋の数'); assertEqual(gate.count(), 202, 'ぜんぶの数');
    gate.closeAll(100); assertEqual(gate.count(100), 0, '両方のゲームでとじた'); assertEqual(gate.count(), 196, 'ほかの人の部屋は、そのまま');
  });

  await r.test('4 本物：あつまれ。ログインなしは断る・6つ目は断る・入る人はログインなし', async () => {
    const sv = await startServer(), all = [];
    try {
      const guest = await phone(sv); all.push(guest); assertEqual((await guest.call('room:create', { name: 'ゲスト' })).error, 'auth_required', 'ログインなし');
      let last; for (let i = 0; i < 5; i++) { const p = await phone(sv, 1); all.push(p); last = await p.call('room:create', { name: 'あき' }); assert(last.ok, (i + 1) + 'つ目：' + JSON.stringify(last)); }
      const six = await phone(sv, 1); all.push(six); assertEqual((await six.call('room:create', { name: 'あき' })).error, 'host_many', '6つ目');
      assert((await guest.call('room:join', { code: last.code, name: 'ゲスト' })).ok, '入る人は、ログインなし');
      all[1].s.close(); await until(() => Array.from(sv.store.rooms.values()).some((x) => Array.from(x.members.values()).every((m) => !m.connected)), '1つ空く');
      assert((await six.call('room:create', { name: 'あき' })).ok, '1つ空いたら作れる'); assertEqual(sv.store.rooms.size, 5, '空いた部屋は片付いた');
    } finally { all.forEach((p) => p.s.close()); await sv.close(); }
  });

  await r.test('5 本物：止めた人の部屋は、中の人に知らせてとじる。ほかの人の部屋は続く', async () => {
    const sv = await startServer(), all = [];
    try {
      const a = await phone(sv, 1), g = await phone(sv), b = await phone(sv, 2); all.push(a, g, b);
      const ra = await a.call('room:create', { name: 'あらし' }), rb = await b.call('room:create', { name: 'びび' });
      assert(ra.ok && rb.ok, '2つ作った'); assert((await g.call('room:join', { code: ra.code, name: 'ゲスト' })).ok, '1人入った');
      sv.db.prepare("UPDATE users SET stopped_at = '2026-12-24' WHERE id = 1").run(); sv.io.hostGate.closeAll(1);
      await until(() => a.closed && g.closed, '部屋がとじた知らせ'); assertEqual(sv.store.rooms.size, 1, 'びびの部屋だけ'); assertEqual(b.closed, null, 'びびの部屋は続く');
      assertEqual((await a.call('room:create', { name: 'あらし' })).error, 'host_stopped', 'つないだままでも、もう作れない');
    } finally { all.forEach((p) => p.s.close()); await sv.close(); }
  });

  await r.test('6 本物：使えない名前では部屋を作れない・写真は合わせた大きさで止まる', async () => {
    const sv = await startServer({ albumTotal: 3000 }), all = [];
    try {
      const a = await phone(sv, 1), b = await phone(sv, 2); all.push(a, b);
      assertEqual((await a.call('room:create', { name: 'うんこ' })).error, 'name_blocked', '使えない名前'); assertEqual(sv.store.rooms.size, 0, '部屋ができていない');
      assert((await a.call('room:create', { name: 'あき' })).ok && (await b.call('room:create', { name: 'びび' })).ok, '2つ作った');
      const photo = 'data:image/jpeg;base64,' + 'A'.repeat(2000);
      assert((await a.call('album:add', { photo })).ok, '1枚目'); assertEqual((await b.call('album:add', { photo })).error, 'album_full', 'ほかの部屋と合わせて、いっぱい');
      await a.call('album:remove'); assert((await b.call('album:add', { photo })).ok, '空いたら入る');
    } finally { all.forEach((p) => p.s.close()); await sv.close(); }
  });

  r.finish();
})();
