// tests/fes.js — 文化祭の部屋（指示66-2）。本物のサーバーを立て、socket.io の端末で流れを回す
//
// 長さだけ縮める（fesTimes・3-2-1 は 0）。**遊びの数字は fes-room.js の TIMES のまま**（落とし穴24）。
// 実時間の長さが本当に効くかは、通し（門1）で見る。
const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const { io: ioClient } = require('socket.io-client');

const { createRunner, assert, assertEqual } = require('./harness');
const { attachRealtime, RoomStore } = require('../realtime');
const { createFesStore, RETAIN_MS } = require('../fes-store');
const { mountFesRoutes } = require('../fes-routes');
const FesRoom = require('../fes-room');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OWNER = 900, STAFF = 901, NOBODY = 902;
const T = { lobbyMs: 300, idleMs: 600, voteMs: 400, decideMs: 100, readyMs: 500, resultMs: 300, endGraceMs: 100 };

// 16人を入れる検査だけは待合を長くする。縮めた長さのままだと、重い時は入れている間に 投票→決定→準備OK と進み、
// 準備OK を押さなかった人が外れて席が空く＝17人目が入れてしまう（満員の判定ではなく、検査の書き方の穴・2026-10-28）
const 待合を長く = Object.assign({}, T, { lobbyMs: 60000 });

function startTestServer(times) {
  const app = express();
  const sessionMiddleware = session({ secret: 'test-fes', resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, secure: false, sameSite: 'lax' } });
  app.use(express.json());
  app.use(sessionMiddleware);
  app.post('/test-login', (req, res) => { req.session.userId = req.body.userId; res.json({ ok: true }); });
  const httpServer = http.createServer(app);
  const store = new RoomStore();
  const fesStore = createFesStore(new Database(':memory:'));
  const io = attachRealtime(httpServer, sessionMiddleware, {
    store, db: null, describe: async () => ({ description: 'x' }), countdownMs: 0, fesStore, fesTimes: times || T,
    fesRole: (uid) => (uid === OWNER ? 'owner' : uid === STAFF ? 'staff' : null)
  });
  mountFesRoutes(app, io);
  return new Promise((resolve) => httpServer.listen(0, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + httpServer.address().port;
    resolve({ url, store, io, fesStore,
      close: () => new Promise((r) => { io.stopTimers(); io.close(() => httpServer.close(() => r())); }) });
  }));
}
async function login(url, userId) {
  const res = await fetch(url + '/test-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ userId }) });
  return (res.headers.getSetCookie() || []).map((c) => c.split(';')[0]).join('; ');
}
function device(url, cookie) {
  return new Promise((resolve, reject) => {
    const opts = { transports: ['polling'], forceNew: true, reconnection: false };
    if (cookie) opts.extraHeaders = { Cookie: cookie };
    const s = ioClient(url, opts);
    const d = { socket: s, room: null, me: null, wolf: null, kicked: null, gone: [], log: [], staff: null,
      call(ev, p) { return new Promise((res) => { const t = setTimeout(() => res({ ok: false, error: 'timeout' }), 6000);
        s.emit(ev, p || {}, (r) => { clearTimeout(t); res(r || {}); }); }); },
      close() { s.close(); } };
    s.on('room:update', (r) => { d.room = r; d.log.push(JSON.stringify(r)); });
    s.on('fes:you', (p) => { d.me = p; });
    s.on('fes:staff', (p) => { d.staff = p; });
    s.on('wolf:you', (p) => { d.wolf = p; });
    s.on('room:kicked', (p) => { d.kicked = p; });
    s.on('room:memberGone', (p) => { d.gone.push(p); });
    s.on('hb:ping', () => s.emit('hb:pong'));
    s.on('connect', () => resolve(d));
    s.on('connect_error', reject);
  });
}
async function waitUntil(fn, label, ms) {
  const limit = Date.now() + (ms || 5000);
  while (Date.now() < limit) { if (fn()) return true; await sleep(25); }
  throw new Error('条件が満たされませんでした: ' + label);
}
const fesOf = (d) => (d.room && d.room.fes) || {};

// 指示68-1：いまの候補はクイズ解除だけで、投票を飛ばす。投票の流れを見る検査は、候補を全部 on にした表で部屋を作る。
// 本物の表（候補1つ）は「門5」の検査が見る
// 候補を全部 on にする。**テスト中（testing）の物はのぞく**——テスト中の物は係の入／切で出し入れする物で、
// ここで混ぜると候補が4つになり、直前に遊んだゲームが候補から外れる（candidatesFor・3つまで）。
// 門2はクイズ解除をもう一度選ぶ前提なので、指示68-3 でみんなと同じが入った時に赤くなった
const 全部on = () => FesRoom.FES_GAMES.filter((g) => !g.testing).map((g) => Object.assign({}, g, { on: true }));
async function makeFes(srv, opts) {
  const staff = await device(srv.url, await login(srv.url, STAFF));
  const c = await staff.call('fes:create', {});
  assertEqual(c.ok, true, '係は文化祭の部屋を作れる');
  if (!(opts && opts.本物の表)) srv.store.get(c.code).fes.games = 全部on();
  return { staff, code: c.code };
}
async function join(srv, code, name, diff, extra) {
  const d = await device(srv.url);
  const r = await d.call('room:join', Object.assign({ code, name, diff: diff === undefined ? 'normal' : diff }, extra || {}));
  d.res = r; d.memberId = r.memberId; d.code = code;
  // 入った直後の知らせ（部屋と、本人だけのもの）は返事のあとに届く。届くまで待つ
  if (r.ok) await waitUntil(() => d.room && (d.me || (extra && extra.role === 'bigscreen')), '入った知らせが届く');
  return d;
}

(async function main() {
  const r = createRunner('fes：文化祭の部屋（指示66-2）');

  await r.test('係でない人は文化祭の部屋を作れない・係は作れる・/fes がその部屋へ飛ぶ', async () => {
    const srv = await startTestServer();
    const nobody = await device(srv.url, await login(srv.url, NOBODY));
    assertEqual((await nobody.call('fes:create', {})).error, 'not_staff', 'ログインしていても係でなければ作れない');
    const guest = await device(srv.url);
    assertEqual((await guest.call('fes:create', {})).error, 'not_staff', 'ログインしていなければ作れない');
    const { code } = await makeFes(srv);
    const res = await fetch(srv.url + '/fes', { redirect: 'manual' });
    assertEqual(res.status, 302, '/fes は飛ばす');
    assert(res.headers.get('location').indexOf('room=' + code) !== -1, '/fes はいまの部屋へ飛ぶ（' + res.headers.get('location') + '）');
    [nobody, guest].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('門5：むずかしさを選ぶまで入れない', async () => {
    const srv = await startTestServer();
    const { code } = await makeFes(srv);
    const a = await join(srv, code, 'ふう', null);
    assertEqual(a.res.error, 'diff_required', 'むずかしさが無いと入れない');
    const b = await join(srv, code, 'ふう', 'muri');
    assertEqual(b.res.error, 'diff_required', '3つ以外のむずかしさでは入れない');
    const c = await join(srv, code, 'ふう', 'easy');
    assertEqual(c.res.ok, true, 'むずかしさを選べば入れる');
    assertEqual(c.me && c.me.diff, 'easy', '選んだむずかしさは本人にだけ届く');
    assert(!/"diff"/.test(JSON.stringify(c.room)), 'むずかしさは部屋の知らせ（みんなに配るもの）に入らない');
    // TV は名前もむずかしさも見ない（名簿に出ない）
    const tv = await join(srv, code, 'TV', null, { role: 'bigscreen' });
    assertEqual(tv.res.ok, true, 'TV はむずかしさなしで入れる');
    [a, b, c, tv].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('名前：8字まで・使えない言葉ではじく・同じ名前は「②」・はじいた名前も記録に残る', async () => {
    const srv = await startTestServer();
    const { code } = await makeFes(srv);
    assertEqual((await join(srv, code, 'あいうえおかきくけ')).res.error, 'name_long', '9字ははじく');
    assertEqual((await join(srv, code, 'ハチイチゼロ')).res.error, 'name_blocked', '数字の語呂（読み）もはじく');
    assertEqual((await join(srv, code, '８ １ ０')).res.error, 'name_blocked', '全角と空白をはさんでもはじく');
    const a = await join(srv, code, 'あいうえおかきく');
    assertEqual(a.res.ok, true, '8字は入れる');
    const b1 = await join(srv, code, 'ふう');
    const b2 = await join(srv, code, 'ふう');
    const names = b2.room.members.map((m) => m.name);
    assert(names.indexOf('ふう') !== -1 && names.indexOf('ふう②') !== -1, '2人目は「ふう②」（' + names.join('・') + '）');
    const log = srv.fesStore.listNames();
    assert(log.some((x) => x.name === 'ハチイチゼロ' && x.blocked === 1), 'はじいた名前も記録に残る');
    assert(log.some((x) => x.name === 'ふう' && x.blocked === 0), '入れた名前も記録に残る');
    [a, b1, b2].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('門3・門4：投票は外れず、投票中は票の数がだれにも届かない（決まった後だけ出る）', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const tv = await join(srv, code, 'TV', null, { role: 'bigscreen' });
    const a = await join(srv, code, 'ふう');
    const b = await join(srv, code, 'ひろ');
    await waitUntil(() => fesOf(a).phase === 'vote', '2人そろって投票へ');
    assertEqual(fesOf(a).candidates.slice().sort().join(','), 'bomb-coop,rcard', '2人の候補は、2人で始められるものだけ（進化じゃんけんは3人から）');
    const mark = tv.log.length;
    const v1 = await a.call('fes:vote', { mode: 'rcard' });
    assertEqual(v1.vote, 'rcard', '投票できる');
    const v2 = await a.call('fes:vote', { mode: 'bomb-coop' });
    assertEqual(v2.vote, 'rcard', '別のゲームを押しても、投票は変わらない');
    assertEqual(a.me.vote, 'rcard', '本人の手元の投票も変わらない');
    await b.call('fes:vote', { mode: 'rcard' });
    const during = tv.log.slice(mark).concat(a.log, b.log).filter((j) => /"phase":"vote"/.test(j));
    assert(during.length > 0, '投票中の知らせを1つ以上見ている（型(b)）');
    during.forEach((j) => {
      assert(!/"counts"/.test(j), '投票中の部屋の知らせに票の数が無い');
      assert(!/"votes"/.test(j), '投票中の部屋の知らせに、だれが何に入れたかが無い');
      assert(/"pick":null/.test(j), '投票中は決まったものも出さない');
    });
    await waitUntil(() => fesOf(tv).phase === 'decide', '決定へ');
    assertEqual(fesOf(tv).pick.mode, 'rcard', '票の多いものに決まる');
    assertEqual(fesOf(tv).pick.counts.rcard, 2, '決まった時だけ票の数が出る');
    [staff, tv, a, b].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('準備OK：押した人だけで始まる・押さなかった人は今回は入らない', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const a = await join(srv, code, 'ふう');
    const b = await join(srv, code, 'ひろ');
    const c = await join(srv, code, 'びび');
    await waitUntil(() => fesOf(a).phase === 'vote', '投票へ');
    for (const d of [a, b, c]) await d.call('fes:vote', { mode: 'bomb-coop' });
    await waitUntil(() => fesOf(a).phase === 'ready', 'ルールと準備OKへ');
    assertEqual(a.room.state.game, 'bomb', '準備OK は決まったゲームに対して押す');
    await a.call('room:ready', { game: 'bomb' });
    await b.call('room:ready', { game: 'bomb' });
    await waitUntil(() => [a, b, c].every((d) => fesOf(d).phase === 'play') && !!c.me && c.me.bench, '始まる（c にも届く。a に届いた時に c を見ると、まだ前の知らせのことがある・2027-01-02 に1回だけ赤になった）');
    const w = srv.store.get(code).bomb;
    assertEqual(w.playerIds.slice().sort().join(','), [a.memberId, b.memberId].sort().join(','), '押した2人だけがゲームに入る');
    assertEqual(c.room.members.find((m) => m.id === c.memberId).role, 'waiting', '押さなかった人は今回は待つ');
    assertEqual(c.me.miss, 1, '押さなかった数が1つ');
    assertEqual(c.me.bench, 'missed', '入らなかった理由は「押さなかった」（本人にだけ届く）');
    assert(!/"bench"/.test(JSON.stringify(c.room)), '理由は部屋の知らせ（みんなに配るもの）に入らない');
    [staff, a, b, c].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('全員が準備OKを押したら、のこりは3秒（2026-10-29 くまくん）。1人でも押していない間は縮めない・取り消しても延ばさない', async () => {
    // 準備OK を長く（60秒）して、縮んだことが分かるようにする。のこり3秒は本番の長さ（TIMES.readyAllMs）のまま
    const srv = await startTestServer(Object.assign({}, T, { readyMs: 60000 }));
    const { staff, code } = await makeFes(srv);
    const a = await join(srv, code, 'ふう');
    const b = await join(srv, code, 'ひろ');
    const c = await join(srv, code, 'びび');
    await waitUntil(() => fesOf(a).phase === 'vote', '投票へ');
    for (const d of [a, b, c]) await d.call('fes:vote', { mode: 'bomb-coop' });
    await waitUntil(() => fesOf(a).phase === 'ready', 'ルールと準備OKへ');
    const f = srv.store.get(code).fes;
    assertEqual(FesRoom.TIMES.readyAllMs, 3000, '全員そろった時の のこりは3秒');
    assertEqual(FesRoom.TIMES.decideMs, 5000, '指示68-T 5：決定は5秒（TV の台本 約3.5秒が、少し遅れて受けても途中で消えない）');
    await a.call('room:ready', { game: 'bomb' });
    await b.call('room:ready', { game: 'bomb' });
    await new Promise((res) => setTimeout(res, 700));      // 見回り（0.5秒ごと）が1回は回る
    assert(f.endsAt - Date.now() > 50000, '3人中2人の間は縮めない（のこり ' + (f.endsAt - Date.now()) + 'ms）');
    await c.call('room:ready', { game: 'bomb' });
    const left = f.endsAt - Date.now();
    assert(left <= 3000 && left > 2000, '3人目が押したら、すぐ のこり3秒（' + left + 'ms）');
    await c.call('room:ready', { game: 'bomb', ready: false });
    await new Promise((res) => setTimeout(res, 600));
    assert(f.endsAt - Date.now() <= 3000, '取り消しても のこりは延ばさない');
    await waitUntil(() => fesOf(a).phase === 'play', '3秒で始まる', 5000);
    const w = srv.store.get(code).bomb;
    assertEqual(w.playerIds.slice().sort().join(','), [a.memberId, b.memberId].sort().join(','), '取り消した人は入らない（押した人だけで始める決まりのまま）');
    [staff, a, b, c].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('むずかしさは「やさしい」「ふつう」の2つ。「むずかしい」は「ふつう」として扱う（くまくんの答え 2026-10-31）', async () => {
    assertEqual(FesRoom.DIFFS.join(','), 'easy,normal', '選べるのは2つ');
    // 古い画面（まだ「むずかしい」が出ている）から入った人
    const srv = await startTestServer();
    const { code } = await makeFes(srv);
    const h = await join(srv, code, 'ふう', 'hard');
    assertEqual(h.res.ok, true, '「むずかしい」を添えても入れる');
    assertEqual(h.me && h.me.diff, 'normal', '本人に届くむずかしさは「ふつう」');
    assertEqual(srv.store.get(code).members.get(h.memberId).fesDiff, 'normal', '部屋に残すのも「ふつう」');
    h.close();
    await srv.close();
    // すでに「むずかしい」で部屋にいる人（覚えている値が hard）
    const RT = require('../realtime');
    const room = new RT.RoomStore().create({ ownerUserId: 1 });
    ['a', 'b'].forEach((id, i) => room.members.set(id, { id, name: id, role: 'player', connected: true, joinedAt: i, readyGame: null, fesDiff: i ? 'hard' : 'easy' }));
    FesRoom.init(room, { games: 全部on() });
    room.fes.rnd = () => 0;
    assertEqual(FesRoom.privateFor(room, 'b').diff, 'normal', '本人だけの知らせでも「ふつう」');
    const started = [];
    const api = { startGameNow: (r2, p) => { started.push(p); return { ok: true }; }, clearGameState() {}, driverStateOf: () => null, removeMember() { return true; } };
    const step = () => { room.fes.endsAt = Date.now() - 1; FesRoom.tick(room, Date.now(), api); };
    FesRoom.tick(room, Date.now(), api); step();
    room.fes.candidates = ['bomb-coop'];
    FesRoom.vote(room, 'a', 'bomb-coop'); step(); step();
    ['a', 'b'].forEach((id, i) => { const m = room.members.get(id); m.readyGame = 'bomb'; m.readyAt = 1000 + i; });
    step();
    assertEqual(room.fes.phase, 'play', '始まる');
    assertEqual(JSON.stringify(started[0].fesDiffs), JSON.stringify({ a: 'easy', b: 'normal' }), 'ゲームに渡すのも「ふつう」（DIFF_CAP の上限は「むずかしい」まで）');
  });

  await r.test('クイズ解除を2回続けて遊んでも、問題が1本も重ならない（早押し・数字ちかい方と同じ覚えを分け合う・くまくんの答え 2026-11-01）', async () => {
    const BombRoom = require('../bomb-room');
    const members = new Map(['a', 'b', 'c', 'd'].map((id) => [id, { id, name: id, role: 'player', connected: true }]));
    const room = { code: 'T', members, state: { phase: 'lobby', game: 'bomb', data: {} } };
    const start = () => {
      const res = BombRoom.startGame(room, Object.assign({}, FesRoom.gameOf('bomb-coop').start), { notify() {} });
      assertEqual(res.ok, true, '始められる（' + (res.error || '') + '）');
      const qs = room.bomb.wires.map((w) => w.question);
      delete room.bomb;
      return qs;
    };
    const q1 = start(), q2 = start();
    assertEqual(q1.length, 30, '1回は30本');
    const 重なり = q2.filter((q) => q1.indexOf(q) !== -1);
    assertEqual(重なり.length, 0, '2回目は1回目の問題を出さない（重なり：' + 重なり.slice(0, 2).join('／') + '）');
    assert(q1.concat(q2).every((q) => room.quiz2Used && room.quiz2Used[q]), '出した問題は部屋の覚え（room.quiz2Used・早押しと同じ）に積む');
    // 早押しで出した問題も、クイズ解除はよける（覚えを分け合う）
    const 早押しで出した = q1.concat(q2);
    room.quiz2Used = {}; 早押しで出した.slice(0, 30).forEach((q) => { room.quiz2Used[q] = true; });
    const q3 = start();
    assertEqual(q3.filter((q) => 早押しで出した.slice(0, 30).indexOf(q) !== -1).length, 0, '覚えにある問題（早押しで出したもの）はよける');
    // 足りなくなったら全部から選び直す（何回遊んでも始められる）
    for (let i = 0; i < 12; i++) assertEqual(start().length, 30, (i + 4) + '回目も30本');
  });

  await r.test('上限より多く押した時：押した順に上限まで入り、入れなかった人の理由は「いっぱい」（くまくんの答え 2026-10-24）', async () => {
    const RT = require('../realtime');
    const room = new RT.RoomStore().create({ ownerUserId: 1 });
    for (let i = 0; i < 10; i++) room.members.set('m' + i, { id: 'm' + i, name: 'n' + i, role: 'player', connected: true, joinedAt: i, readyGame: null });
    // 10人だと上限8人のクイズ解除は候補に入らず、候補が1つだと投票を飛ばす。投票を通すために10人で遊べる仮の行を足す（候補は下で差しかえる）
    // 押した順に上限まで入る仕組みを、上限8の表で試す（クイズ解除は指示68-2 で16人までになった）
    FesRoom.init(room, { games: 全部on().map((g) => g.mode === 'bomb-coop' ? Object.assign({}, g, { max: 8 }) : g).concat([{ mode: 'x-test', game: 'x-test', min: 2, max: 16, on: true, start: { game: 'x-test' } }]) });
    room.fes.rnd = () => 0;
    const started = [];
    const api = { startGameNow: (r, p) => { started.push(p); return { ok: true }; }, clearGameState() {}, driverStateOf: () => null, removeMember() { return true; } };
    const step = () => { room.fes.endsAt = Date.now() - 1; FesRoom.tick(room, Date.now(), api); };
    FesRoom.tick(room, Date.now(), api); step();            // 待合 → 投票
    room.fes.candidates = ['bomb-coop'];
    FesRoom.vote(room, 'm0', 'bomb-coop'); step(); step();  // 決定 → 準備OK
    for (let i = 0; i < 9; i++) { const m = room.members.get('m' + i); m.readyGame = 'bomb'; m.readyAt = 1000 + i; }
    step();                                                 // しめきり：9人押した（クイズ解除は8人まで）、m9 は押さない
    assertEqual(room.fes.phase, 'play', '始まる');
    assertEqual(Object.keys(started[0].fesDiffs).sort().join(','), ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'].join(','), '押した順に8人まで');
    assertEqual(FesRoom.privateFor(room, 'm8').bench, 'full', '押したのに入れなかった人は「いっぱい」');
    assertEqual(FesRoom.privateFor(room, 'm9').bench, 'missed', '押さなかった人は「押さなかった」');
    assertEqual(FesRoom.privateFor(room, 'm0').bench, null, '入った人には理由が無い');
  });

  await r.test('門2：準備OKを2回つづけて押さなかった人の席が空く（無人のまま次の回へ進む）', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const a = await join(srv, code, 'ふう');
    const b = await join(srv, code, 'ひろ');
    const c = await join(srv, code, 'びび');
    const round = async () => {
      await waitUntil(() => fesOf(a).phase === 'vote', '投票へ', 8000);
      await a.call('fes:vote', { mode: 'bomb-coop' });
      await waitUntil(() => fesOf(a).phase === 'ready', '準備OKへ');
      await a.call('room:ready', { game: 'bomb' });
      await b.call('room:ready', { game: 'bomb' });
    };
    await round();
    await waitUntil(() => fesOf(a).phase === 'play', '1回目が始まる');
    // 本人だけの知らせ（fes:you）は部屋の知らせのあとに届くことがある。届くまで待ってから見る（重い時に赤くなった）
    await waitUntil(() => c.me && c.me.miss === 1, '押さなかった数が届く', 3000).catch(() => null);
    assertEqual(c.me.miss, 1, '1回目：押さなかった数が1つ（まだ席はある）');
    // 1回目のゲームを終わらせる（ライフがなくなるまでわざと外す＝爆発。ライフは人数の表：30本で7・指示68-T 6）。ここから先は何も押さない
    const room = srv.store.get(code);
    for (let i = 0; i < 20 && room.bomb.phase !== 'ended'; i++) {
      const uid = a.wolf.board.find((x) => !x.solved && !x.by).uid;
      await a.call('wolf:act', { targetId: uid });
      await waitUntil(() => a.wolf.open && a.wolf.open.uid === uid, '開く');
      const right = room.bomb.wires.find((x) => x.uid === uid).name;
      await a.call('wolf:vote', { targetId: a.wolf.open.choices.find((x) => x !== right) });
    }
    await waitUntil(() => fesOf(a).phase === 'result', '結果へ（人が押さなくても）');
    await waitUntil(() => fesOf(a).phase === 'lobby', '結果のあと、何も押さなくても待合へもどる');
    // 指示68-T 二の束6：本物の流れで、回ごとの記録が1つ残り、次の待合の時刻まで入る
    const rec = srv.fesStore.listRounds();
    assertEqual(rec.length, 1, '回ごとの記録が1つ（' + rec.length + '）');
    assert(rec[0].mode === 'bomb-coop' && rec[0].start_at && rec[0].result_at && rec[0].next_at && rec[0].detail && rec[0].detail.cause, '時刻と中身がそろう（' + JSON.stringify(rec[0]) + '）');
    assert(a.room.members.every((m) => m.role === 'player'), '待合にもどったら、待っていた人もまた入れる');
    await round();
    await waitUntil(() => c.kicked, '2回目も押さなかった人の席が空く');
    assertEqual(c.kicked.reason, 'fes_idle', '本人には「席を空けた」が届く');
    await waitUntil(() => !a.room.members.some((m) => m.id === c.memberId), 'ほかの人の名簿からも消える');
    assertEqual(a.gone.length, 0, '席を空けたことは、ほかの人に言葉で知らせない');
    assert(srv.store.get(code).members.has(b.memberId), '押していた人は残る');
    [staff, a, b, c].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('門6：係が名前を隠すと、スマホとTVからすぐ消える・外した人のことはほかの人に知らせない', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const tv = await join(srv, code, 'TV', null, { role: 'bigscreen' });
    const a = await join(srv, code, 'ふう');
    const bad = await join(srv, code, 'わるいなまえ');
    const w = await staff.call('fes:watch', { code });
    assertEqual(w.ok, true, '係は係の画面を開ける');
    const nobody = await device(srv.url, await login(srv.url, NOBODY));
    assertEqual((await nobody.call('fes:hide', { code, memberId: bad.memberId })).error, 'not_staff', '係でない人は隠せない');
    assertEqual((await a.call('fes:hide', { code, memberId: bad.memberId })).error, 'not_staff', '部屋の参加者も隠せない');
    assertEqual((await staff.call('fes:hide', { code, memberId: bad.memberId })).ok, true, '係は隠せる');
    for (const d of [tv, a]) {
      await waitUntil(() => d.room.members.some((m) => m.id === bad.memberId && m.name === '●●●'), '名前が ●●● になる');
      assert(!JSON.stringify(d.room).includes('わるいなまえ'), '元の名前は届かない');
      assert(d.room.fes.hidden.indexOf(bad.memberId) !== -1, 'TVの壁から消すための印が届く');
    }
    assert(w.staff && w.staff.members.length === 2, '係の画面は開いた時に名簿を受け取る（TVは入らない）');
    await waitUntil(() => staff.staff && staff.staff.members.some((m) => m.name === 'わるいなまえ' && m.hidden),
      '係の画面には元の名前が出る（もどせるように）');
    await staff.call('fes:hide', { code, memberId: bad.memberId, hidden: false });
    await waitUntil(() => tv.room.members.some((m) => m.name === 'わるいなまえ'), 'もどせる');
    assertEqual((await staff.call('fes:kick', { code, memberId: bad.memberId })).ok, true, '係は外せる');
    await waitUntil(() => bad.kicked, '外された本人に届く');
    await waitUntil(() => !tv.room.members.some((m) => m.id === bad.memberId), 'TVから消える');
    assertEqual(a.gone.length + tv.gone.length, 0, 'だれを外したかは、ほかの人に知らせない');
    [staff, tv, a, bad, nobody].forEach((d) => d.close());
    await srv.close();
  });

  // 客観検査 G2（2026-11-05）：●●● は部屋の名簿だけで、ゲームの進行役は始める時に元の名前を写していた。
  // ゲーム中・結果の TV とスマホにも、隠した名前を届けない（始める前に隠した時も、遊んでいる途中で隠した時も）
  await r.test('門6（ゲームの中）：隠した名前は、ゲーム中と結果の知らせにも出ない・もどすと戻る', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const tv = await join(srv, code, 'TV', null, { role: 'bigscreen' });
    const a = await join(srv, code, 'ふう');
    const bad = await join(srv, code, 'わるいなまえ');
    await staff.call('fes:watch', { code });
    assertEqual((await staff.call('fes:hide', { code, memberId: bad.memberId })).ok, true, '始まる前に隠す');
    await waitUntil(() => fesOf(a).phase === 'vote', '投票へ');
    for (const d of [a, bad]) await d.call('fes:vote', { mode: 'bomb-coop' });
    await waitUntil(() => fesOf(a).phase === 'ready', 'ルールと準備OKへ');
    for (const d of [a, bad]) await d.call('room:ready', { game: 'bomb' });
    await waitUntil(() => fesOf(a).phase === 'play' && a.room.state && a.room.state.data, '始まる');
    const bomb = srv.store.get(code).bomb;
    assert(bomb && bomb.playerIds.indexOf(bad.memberId) !== -1, '隠した人もゲームに入っている（型(b)：名前が配られる状況を作れている）');
    // 1本切って「〇〇 が切った」の名前が配られる形にする
    const uid = bomb.wires[0].uid;
    await bad.call('wolf:act', { targetId: uid });
    await waitUntil(() => bad.wolf && bad.wolf.open, 'コードを開ける');
    await bad.call('wolf:vote', { targetId: bad.wolf.open.choices[bad.wolf.open.correct] });
    await sleep(150);
    for (const d of [tv, a, bad]) {
      assert(!JSON.stringify(d.room).includes('わるいなまえ'), 'ゲーム中の部屋の知らせに元の名前が無い（' + (d === tv ? 'TV' : 'スマホ') + '）');
      if (d.wolf) assert(!JSON.stringify(d.wolf).includes('わるいなまえ'), '本人だけの知らせにも元の名前が無い');
    }
    // 遊んでいる途中で もどす → ゲームの知らせにも戻る。もう一度隠す → また消える
    await staff.call('fes:hide', { code, memberId: bad.memberId, hidden: false });
    await waitUntil(() => JSON.stringify(tv.room.state.data).includes('わるいなまえ'), 'もどすと、ゲームの知らせにも名前が戻る');
    await staff.call('fes:hide', { code, memberId: bad.memberId });
    await waitUntil(() => !JSON.stringify(tv.room).includes('わるいなまえ'), '遊んでいる途中で隠しても、すぐ消える');
    [staff, tv, a, bad].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('門7（サーバー）：★は1回で送られ、押し直すと上書き・ひとことは別に送る・やめた人も送れる', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const a = await join(srv, code, 'ふう');
    const s1 = await a.call('fes:feedback', { code, memberId: a.memberId, round: 1, mode: 'bomb-coop', stars: 4 });
    assertEqual(s1.ok, true, '★1回で送られる');
    let rows = srv.fesStore.listFeedback();
    assertEqual(rows.length, 1, '1行'); assertEqual(rows[0].stars, 4, '★4');
    await a.call('fes:feedback', { code, memberId: a.memberId, round: 1, mode: 'bomb-coop', stars: 2 });
    await a.call('fes:feedback', { code, memberId: a.memberId, round: 1, mode: 'bomb-coop', text: 'たのしかった' });
    rows = srv.fesStore.listFeedback();
    assertEqual(rows.length, 1, '押し直しても1行のまま');
    assertEqual(rows[0].stars, 2, '押し直した★で上書き');
    assertEqual(rows[0].text, 'たのしかった', 'ひとことは別に送られ、★を消さない');
    assertEqual((await a.call('fes:feedback', { code, memberId: a.memberId, round: 1, mode: 'bomb-coop', stars: 9 })).error, 'bad_stars', '★は1〜5');
    assertEqual((await a.call('fes:feedback', { code, memberId: a.memberId, round: 5, mode: 'bomb-coop', stars: 3 })).error, 'bad_round', 'まだ無い回には送れない');
    await a.call('room:leave', { code, memberId: a.memberId });
    assertEqual((await a.call('fes:feedback', { code, memberId: a.memberId, round: 1, mode: 'bomb-coop', stars: 5 })).ok, true, '部屋を出たあと（やめた人）も送れる');
    const stranger = await device(srv.url);
    assertEqual((await stranger.call('fes:feedback', { code, memberId: 'm-nai', round: 1, mode: 'bomb-coop', stars: 5 })).error, 'not_in_room', '部屋にいなかった人は送れない');
    [staff, a, stranger].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('門8：名前の記録と感想は1か月で消え、名前の記録はくまくん（owner）だけが見られる', async () => {
    const srv = await startTestServer();
    const now = Date.now();
    srv.fesStore.logName('OLD111', 'むかしのなまえ', false, null, now - RETAIN_MS - 60000);
    srv.fesStore.logName('NEW111', 'きょうのなまえ', false, null, now);
    srv.fesStore.saveFeedback({ room: 'OLD111', round: 1, mode: 'rcard', member: 'm1', name: 'x', stars: 3 }, now - RETAIN_MS - 60000);
    const get = async (p, uid) => {
      const headers = uid ? { Cookie: await login(srv.url, uid) } : {};
      return fetch(srv.url + p, { headers });
    };
    assertEqual((await get('/api/fes/names')).status, 401, 'ログインしていない人は見られない');
    assertEqual((await get('/api/fes/names', NOBODY)).status, 403, '係でない人は見られない');
    assertEqual((await get('/api/fes/names', STAFF)).status, 403, '先生（staff）も名前の記録は見られない');
    const own = await get('/api/fes/names', OWNER);
    assertEqual(own.status, 200, 'くまくん（owner）は見られる');
    const names = (await own.json()).names.map((x) => x.name);
    assert(names.indexOf('きょうのなまえ') !== -1, '今日の名前はある');
    assert(names.indexOf('むかしのなまえ') === -1, '1か月より前の名前は消えている');
    assertEqual((await get('/api/fes/feedback', STAFF)).status, 200, '先生は感想を見られる');
    assertEqual((await get('/api/fes/feedback', NOBODY)).status, 403, '係でない人は感想を見られない');
    assertEqual(srv.fesStore.listFeedback().length, 0, '1か月より前の感想は消えている');
    // 指示66-3：同じ記録を読む軽い画面（/fes/names）。門は JSON の道と同じ（くまくんだけ）
    assertEqual((await get('/fes/names')).status, 401, '画面も、ログインしていない人は見られない');
    assertEqual((await get('/fes/names', STAFF)).status, 403, '画面も、先生は見られない');
    // 指示68-2：クイズ解除の記録（正答率・終わり方）も、くまくんだけ。問題文は字のまま
    srv.fesStore.recordBombPlay({ room: 'B1', mode: 'coop', players: 3, codes: 1, lives: 3, timerSec: 180, cause: 'time', success: false, solved: 0, misses: 0, elapsedSec: 180,
      questions: [{ q: '<i>Q</i>', tier: 'easy', tries: 1, firstOk: false, wrong: 1, solved: false }] }, now);
    assertEqual((await get('/api/fes/bomb-stats', STAFF)).status, 403, '先生はクイズ解除の記録を見られない');
    const bs = await get('/fes/bomb-stats', OWNER);
    assertEqual(bs.status, 200, 'くまくんは記録の画面で読める');
    const bsText = await bs.text();
    assert(/時間切れ 1/.test(bsText) && bsText.indexOf('&lt;i&gt;Q&lt;/i&gt;') !== -1, '終わり方の数と、問題文を字のまま出す');
    srv.fesStore.logName('NEW111', '<b>あやしい</b>', true, 'blocked', now);
    const pg = await get('/fes/names', OWNER);
    assertEqual(pg.status, 200, 'くまくんは画面で読める');
    const html = await pg.text();
    assert(html.indexOf('きょうのなまえ') !== -1 && html.indexOf('むかしのなまえ') === -1, '画面にも今日の名前だけ');
    assert(html.indexOf('&lt;b&gt;あやしい&lt;/b&gt;') !== -1 && html.indexOf('<b>あやしい') === -1, '名前は字のまま（HTML として動かさない）');
    assert(/使えない言葉/.test(html), 'はじいた理由が読める');
    const only = await (await get('/fes/names?only=blocked', OWNER)).text();
    assert(only.indexOf('あやしい') !== -1 && only.indexOf('きょうのなまえ') === -1, 'はじいた名前だけに絞れる');
    // 消すのは「見た時」だけではない：起動のたびと1時間ごとに掃く（purge が本当に消すか）
    srv.fesStore.logName('OLD222', 'ふるい', false, null, now - RETAIN_MS - 1);
    assertEqual(srv.fesStore.purge(now).names, 1, '掃けば消える');
    await srv.close();
  });

  await r.test('係：一時停止で流れが止まり、つづけると止めた所から動く・この回をとばすと待合へもどる', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const a = await join(srv, code, 'ふう');
    const b = await join(srv, code, 'ひろ');
    await waitUntil(() => fesOf(a).phase === 'vote', '投票へ');
    assertEqual((await a.call('fes:pause', { code })).error, 'not_staff', '参加者は止められない');
    assertEqual((await staff.call('fes:pause', { code })).ok, true, '係は止められる');
    await waitUntil(() => fesOf(a).paused, '止まった印が届く');
    await sleep(T.voteMs + 800);
    assertEqual(fesOf(a).phase, 'vote', '止めている間は、締め切りを過ぎても進まない');
    await staff.call('fes:pause', { code, on: false });
    await waitUntil(() => fesOf(a).phase === 'decide' || fesOf(a).phase === 'ready', 'つづけると進む');
    await waitUntil(() => fesOf(a).phase === 'ready', '準備OKへ');
    await a.call('room:ready', { game: a.room.state.game });
    await b.call('room:ready', { game: b.room.state.game });
    await waitUntil(() => fesOf(a).phase === 'play', '始まる');
    assertEqual((await staff.call('fes:skip', { code })).ok, true, '係はこの回をとばせる');
    await waitUntil(() => fesOf(a).phase === 'lobby', '待合へもどる');
    const room = srv.store.get(code);
    assert(!room.bomb && !room.rcard && !room.shinka, 'ゲームは片付いている');
    assert(a.room.members.every((m) => m.role === 'player'), 'みんなまた入れる');
    assertEqual(a.me.miss, 0, 'とばした回は、だれの押し忘れにも数えない');
    [staff, a, b].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('16人まで：17人目は入れない（TVは数えない）', async () => {
    const srv = await startTestServer(待合を長く);
    const { staff, code } = await makeFes(srv);
    const ds = [await join(srv, code, 'TV', null, { role: 'bigscreen' })];
    for (let i = 0; i < 16; i++) ds.push(await join(srv, code, 'ひと' + 'あいうえおかきくけこさしすせそた'[i]));
    assert(ds.every((d) => d.res.ok), '16人とTVは入れる');
    const x = await join(srv, code, 'じゅうなな');
    assertEqual(x.res.error, 'room_full', '17人目は満員');
    assertEqual(fesOf(ds[1]).full, true, '満員の印が届く（TVはQRを隠す）');
    ds.concat([staff, x]).forEach((d) => d.close());
    await srv.close();
  });

  await r.test('30人が同時に入ろうとしても、入れるのは16人ちょうど（学校の Wi-Fi で一度にQRを読む時・2026-10-28）', async () => {
    // 満員の判定と人を足す所は、待ちをはさまない1つの処理（realtime.js の room:join）。同時に押しても数がずれないことを、本当に同時に送って見る
    const srv = await startTestServer(待合を長く);
    const { staff, code } = await makeFes(srv);
    const ds = await Promise.all(Array.from({ length: 30 }, () => device(srv.url)));
    const 名 = (i) => 'ど' + 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほ'[i];
    const rs = await Promise.all(ds.map((d, i) => d.call('room:join', { code, name: 名(i), diff: 'normal' })));
    assertEqual(rs.filter((x) => x.ok).length, 16, '入れたのは16人');
    assertEqual(rs.filter((x) => x.error === 'room_full').length, 14, 'ほかの14人は満員');
    const room = srv.store.get(code);
    assertEqual(Array.from(room.members.values()).filter((m) => m.role !== 'bigscreen' && m.connected).length, 16, '部屋の人数も16人');
    ds.concat([staff]).forEach((d) => d.close());
    await srv.close();
  });

  await r.test('満員の時の予約（指示66-3）：17人目は予約でき、席が空くと先頭に「どうぞ」。取っておいた席に後から来た人は入れない', async () => {
    const srv = await startTestServer(待合を長く);
    const { staff, code } = await makeFes(srv);
    const ds = [];
    for (let i = 0; i < 16; i++) ds.push(await join(srv, code, 'ひと' + 'あいうえおかきくけこさしすせそた'[i]));
    const x = await join(srv, code, 'じゅうなな');
    assertEqual(x.res.error, 'room_full', '17人目は満員');
    let turn = null, pos = null;
    x.socket.on('fes:turn', (p) => { turn = p; });
    x.socket.on('fes:queue', (p) => { pos = p.pos; });
    const rv = await x.call('fes:reserve', { code });
    assertEqual(rv.ok && rv.pos, 1, '予約できて1番目');
    const y = await join(srv, code, 'じゅうはち');
    const rv2 = await y.call('fes:reserve', { code });
    assertEqual(rv2.pos, 2, '後から来た人は2番目');
    assertEqual((await x.call('fes:reserve', { code })).pos, 1, '同じ端末が押し直しても1つのまま');
    // 1人が出る → 先頭（x）に「どうぞ」
    await ds[0].call('room:leave', {});
    await waitUntil(() => turn, '席が空いたら、先頭に「どうぞ」が届く', 3000);
    assertEqual(turn.code, code, 'どの部屋の席か');
    // 取っておいた席に、予約していない人は入れない（割り込めない）
    const z = await join(srv, code, 'わりこみ');
    assertEqual(z.res.error, 'room_full', '取っておいた席には割り込めない');
    // 2番目の人も、まだ入れない（席は1つだけ）
    const y2 = await y.call('room:join', { code, name: 'じゅうはち', diff: 'normal' });
    assertEqual(y2.error, 'room_full', '2番目の人は、まだ入れない');
    // 予約した本人は token で入れる（名前とむずかしさの門は、いつもどおり通る）
    const ng = await x.call('room:join', { code, name: 'じゅうなな', diff: null, reserve: turn.token });
    assertEqual(ng.error, 'diff_required', '予約でも、むずかしさの門はとばさない');
    const ok = await x.call('room:join', { code, name: 'じゅうなな', diff: 'normal', reserve: turn.token });
    assertEqual(ok.ok, true, '予約した本人は入れる');
    await waitUntil(() => pos === null || srv.store.get(code).fes.queue.length === 1, '予約が1つ減る', 2000);
    assertEqual(srv.store.get(code).fes.queue.length, 1, '入った人の予約は消え、2番目だけ残る');
    // 予約したまま閉じた端末の予約は、指示71 追記1 から**すぐには消さない**（60秒は順番を取っておく。
    // それまでは消していたので、つなぎ直したスマホは「予約しました」のまま順番だけが消えていた）。消えるまでは tests/fes-reserve.js が見る
    y.close();
    await waitUntil(() => { const q = srv.store.get(code).fes.queue; return q.length === 1 && q[0].socketId === null && q[0].goneAt > 0; }, '閉じた端末の予約は、切れた印を付けて取っておく', 3000);
    ds.concat([staff, x, z]).forEach((d) => d.close());
    await srv.close();
  });

  // ---- 2026-11-01 F2（くまくんの答え）：切れた人の席は30秒だけ取っておく・すぎて満員なら「つぎの回」・遊んでいる人はいつでも戻れる ----
  // 待合を飛ばして、クイズ解除だけの表（候補1つ＝投票なし）で16人で始める
  async function 十六人で遊ぶ(srv) {
    const { staff, code } = await makeFes(srv, { 本物の表: true });
    srv.store.get(code).fes.games = FesRoom.FES_GAMES.map((g) => Object.assign({}, g, { on: g.mode === 'bomb-coop', def: false }));
    const ds = [];
    for (let i = 0; i < 16; i++) ds.push(await join(srv, code, 'ひと' + 'あいうえおかきくけこさしすせそた'[i]));
    srv.store.get(code).fes.endsAt = Date.now();
    await waitUntil(() => fesOf(ds[0]).phase === 'ready', 'ルールと準備OKへ', 5000);
    // 縮めた準備OK（0.5秒）では16人が押し終わらない。押す間は締め切りを延ばす（全員そろえば3秒で始まる）
    srv.store.get(code).fes.endsAt = Date.now() + 60000;
    for (const d of ds) await d.call('room:ready', { game: 'bomb' });
    await waitUntil(() => fesOf(ds[0]).phase === 'play', '16人で始まる', 8000);
    assertEqual(srv.store.get(code).bomb.playerIds.length, 16, '16人ともゲームに入る');
    return { staff, code, ds };
  }
  const 遊ぶ人 = (srv, code) => Array.from(srv.store.get(code).members.values()).filter((m) => m.role === 'player' && m.connected && !m.fesHold);
  const つながっている = (srv, code) => Array.from(srv.store.get(code).members.values()).filter((m) => m.role !== 'bigscreen' && m.connected);

  await r.test('F2：Wi-Fi が3秒切れて全員がつなぎ直す間に、予約の人が入っても、遊んでいる人が外されない（席は30秒取っておく）', async () => {
    const srv = await startTestServer(待合を長く);
    const { staff, code, ds } = await 十六人で遊ぶ(srv);
    const x = await join(srv, code, 'よやく');
    assertEqual(x.res.error, 'room_full', '17人目は満員');
    let turn = null;
    x.socket.on('fes:turn', (p) => { turn = p; });
    assertEqual((await x.call('fes:reserve', { code })).pos, 1, '予約できる');
    // Wi-Fi が切れる：16台が一度に切れる
    ds.forEach((d) => d.close());
    await waitUntil(() => つながっている(srv, code).length === 0, '16人が切れる', 3000);
    await sleep(1500);
    // その間に、予約の人が入ろうとする（「どうぞ」が来ていれば token で、来ていなくても）
    const xr = await x.call('room:join', { code, name: 'よやく', diff: 'normal', reserve: turn ? turn.token : undefined });
    assertEqual(turn, null, '切れた人の席は取ってあるので、予約の人に「どうぞ」は出ない');
    assertEqual(xr.error, 'room_full', '予約の人は、まだ入れない');
    // 3秒たって、16台がつなぎ直す（同じ memberId で入り直す）
    await sleep(1500);
    const back = await Promise.all(ds.map(async (d, i) => {
      const n = await device(srv.url);
      const res = await n.call('room:join', { code, name: 'ひと' + 'あいうえおかきくけこさしすせそた'[i], memberId: d.memberId, diff: 'normal' });
      n.res = res; return n;
    }));
    assertEqual(back.filter((n) => n.res.ok).length, 16, '16人とも戻れる');
    assertEqual(遊ぶ人(srv, code).length, 16, '16人とも遊ぶ人のまま（つぎの回へ外されない）');
    assertEqual(つながっている(srv, code).length, 16, '部屋は16人（17人にならない）');
    assertEqual(srv.store.get(code).bomb.playerIds.length, 16, 'ゲームの中も16人');
    back.concat([staff, x]).forEach((d) => d.close());
    await srv.close();
  });

  await r.test('F2：30秒をすぎて戻った時に満員なら「つぎの回」として待合で待つ。席が空いたら遊ぶ人に戻る', async () => {
    const srv = await startTestServer(Object.assign({}, 待合を長く, { holdMs: 300 }));
    const { staff, code } = await makeFes(srv);
    const ds = [];
    for (let i = 0; i < 16; i++) ds.push(await join(srv, code, 'ひと' + 'あいうえおかきくけこさしすせそた'[i]));
    const a = ds[0];
    a.close();
    await waitUntil(() => つながっている(srv, code).length === 15, '1人が切れる', 3000);
    const y = await join(srv, code, 'すぐ');
    assertEqual(y.res.error, 'room_full', '取っておく間（30秒）は、新しい人は入れない');
    await sleep(500);
    const y2 = await join(srv, code, 'あとから');
    assertEqual(y2.res.ok, true, '30秒をすぎたら、新しい人が入れる');
    const a2 = await device(srv.url);
    const ar = await a2.call('room:join', { code, name: 'ひとあ', memberId: a.memberId, diff: 'normal' });
    assertEqual(ar.ok, true, '戻った人は締め出さない（入口に落とさない）');
    await waitUntil(() => a2.me, '本人の知らせが届く');
    assertEqual(a2.me.bench, 'hold', '本人には「満員なので、つぎの回」');
    assertEqual(遊ぶ人(srv, code).length, 16, '遊ぶ人は16人のまま');
    assertEqual((fesOf(a2).hold || []).join(','), a.memberId, 'つぎの回を待つ人は、部屋の知らせで分かる（TV の人数に数えない）');
    // 1人が出たら、待っていた人が遊ぶ人に戻る（予約の人より先）
    await y2.call('room:leave', {});
    await waitUntil(() => !srv.store.get(code).members.get(a.memberId).fesHold, '席が空いたら、待っていた人が入る', 3000);
    assertEqual(srv.store.get(code).members.get(a.memberId).role, 'player', '遊ぶ人に戻る');
    await waitUntil(() => a2.me && a2.me.bench === null, '本人の知らせも戻る', 3000);
    ds.slice(1).concat([staff, y, a2]).forEach((d) => d.close());
    await srv.close();
  });

  await r.test('F2：いま遊んでいるゲームの中にいる人は、30秒をすぎても・満員でも戻れる', async () => {
    const srv = await startTestServer(Object.assign({}, 待合を長く, { holdMs: 300 }));
    const { staff, code, ds } = await 十六人で遊ぶ(srv);
    const b = ds[3];
    b.close();
    await waitUntil(() => つながっている(srv, code).length === 15, '1人が切れる', 3000);
    await sleep(500);
    const n = await join(srv, code, 'あとから');
    assertEqual(n.res.ok, true, '30秒をすぎたので新しい人が入る（ゲームの途中なので、つぎの回から）');
    const b2 = await device(srv.url);
    const br = await b2.call('room:join', { code, name: 'ひとえ', memberId: b.memberId, diff: 'normal' });
    assertEqual(br.ok, true, 'ゲームの中の人は戻れる');
    const m = srv.store.get(code).members.get(b.memberId);
    assertEqual(!!m.fesHold, false, 'つぎの回にされない');
    assertEqual(m.role, 'player', '遊ぶ人のまま');
    ds.filter((d) => d !== b).concat([staff, n, b2]).forEach((d) => d.close());
    await srv.close();
  });

  await r.test('満員の時の予約：「どうぞ」のあと入らずに時間が切れたら、その予約は消えて次の人へ', async () => {
    const room = { members: new Map(), fes: null };
    FesRoom.init(room, {});
    const t0 = 1000000;
    FesRoom.reserve(room, 'a', t0); FesRoom.reserve(room, 'b', t0);
    assertEqual(FesRoom.queueTick(room, 16, t0).length, 0, '満員の間は「どうぞ」を出さない');
    const o1 = FesRoom.queueTick(room, 15, t0 + 10);
    assertEqual(o1.map((e) => e.socketId).join(','), 'a', '1席空いたら先頭だけ');
    assertEqual(FesRoom.held(room, null, t0 + 20), 1, '先頭のぶんの席を取っておく');
    assertEqual(FesRoom.held(room, o1[0].token, t0 + 20), 0, '本人には取っておいた席が数えられない（入れる）');
    const o2 = FesRoom.queueTick(room, 15, t0 + 10 + FesRoom.OFFER_MS + 1);
    assertEqual(o2.map((e) => e.socketId).join(','), 'b', '時間が切れたら次の人へ');
    assertEqual(room.fes.queue.map((e) => e.socketId).join(','), 'b', '切れた予約は消える');
  });

  await r.test('だれもいない時間が続くと呼び込みの画面へ・人が来たら待合へ・1人の間は時計を回さない', async () => {
    const srv = await startTestServer();
    const { staff, code } = await makeFes(srv);
    const tv = await join(srv, code, 'TV', null, { role: 'bigscreen' });
    await waitUntil(() => fesOf(tv).phase === 'idle', 'だれもいないと呼び込みへ', 4000);
    const a = await join(srv, code, 'ふう');
    await waitUntil(() => fesOf(tv).phase === 'lobby', '人が来たら待合へ');
    await sleep(T.lobbyMs + 700);
    assertEqual(fesOf(tv).phase, 'lobby', '1人の間は投票へ進まない');
    assertEqual(fesOf(tv).remainingMs, null, '1人の間は時計を出さない');
    [staff, tv, a].forEach((d) => d.close());
    await srv.close();
  });

  await r.test('むずかしさ（クイズ解除の協力版）：コードの色はそのまま、その人に出る3択だけ選んだ段が上限', async () => {
    const BombRoom = require('../bomb-room');
    const QuizBank = require('../public/js/quiz-bank');
    const T = ['easy', 'normal', 'hard', 'nanisore', 'muri'];
    const mk = (mode, diffs) => {
      const members = new Map(['e', 'n', 'h'].map((id) => [id, { id, name: id, role: 'player', connected: true }]));
      const room = { code: 'T', members, state: { phase: 'lobby', game: 'bomb', data: {} } };
      const res = BombRoom.startGame(room, Object.assign({}, FesRoom.gameOf('bomb-coop').start, { mode, fesDiffs: diffs }), { notify() {} });
      assertEqual(res.ok, true, '始められる（' + (res.error || '') + '）');
      return room;
    };
    const diffs = { e: 'easy', n: 'normal', h: 'hard' };
    const room = mk('coop', diffs);
    const w = room.bomb;
    const hard = w.wires.find((x) => x.tier === 'hard');
    assert(hard, 'むずかしい層のコードがある（型(b)：差しかえが起きる状況を作れている）');
    // やさしいを選んだ人が、だいだい（むずかしい層）のコードを開く
    assertEqual(BombRoom.submitAction(room, 'e', hard.uid).ok, true, '開ける');
    const pe = BombRoom.privateFor(room, 'e').open;
    assert(pe.description !== hard.description, 'やさしいの人には別の問題が出る');
    const sub = w.subs[hard.uid + '|e'];
    assert(T.indexOf(sub.tier) <= T.indexOf('normal'), '差しかえた問題は「ふつう」の層まで（' + sub.tier + '）');
    // 指示71 追記2g：問題のシートの札は、実際に出る問題の段（それまでは「むずかしい」のまま問題が「ふつう」だった）。盤の色は元のまま
    assertEqual(pe.tier, sub.tier, 'シートの札は差しかえた問題の段');
    assertEqual(BombRoom.privateFor(room, 'e').board.find((x) => x.uid === hard.uid).tier, 'hard', '盤のコードの色は元のまま（むずかしい）');
    // 差しかえた問題の正解で、そのコードが解ける
    const right = sub.choices[sub.correct];
    assertEqual(BombRoom.submitVote(room, 'e', right).correct, true, '差しかえた問題の正解で解ける');
    assert(BombRoom.privateFor(room, 'n').board.some((c) => c.uid === hard.uid && c.solved), 'そのコードは、みんなの盤でも切れている');
    // むずかしいを選んだ人は元の問題（別のむずかしい層のコードで見る）
    const hard2 = w.wires.find((x) => x.tier === 'hard' && x.uid !== hard.uid);
    BombRoom.submitAction(room, 'h', hard2.uid);
    assertEqual(BombRoom.privateFor(room, 'h').open.description, hard2.description, 'むずかしいの人には元の問題');
    // ふつうを選んだ人は、むずかしい層までそのまま
    const hard3 = w.wires.find((x) => x.tier === 'hard' && x.uid !== hard.uid && x.uid !== hard2.uid);
    BombRoom.submitAction(room, 'n', hard3.uid);
    assertEqual(BombRoom.privateFor(room, 'n').open.description, hard3.description, 'ふつうの人も、むずかしい層（だいだい）まではそのまま');
    // 競争版には効かせない（全員同じ問題で競うので）
    const race = mk('race', diffs);
    const rh = race.bomb.wires.find((x) => x.tier === 'hard');
    BombRoom.submitAction(race, 'e', rh.uid);
    assertEqual(BombRoom.privateFor(race, 'e').open.description, rh.description, '競争版では差しかえない');
    // 公開の知らせに差しかえの問題が漏れない
    assert(!JSON.stringify(BombRoom.publicView(room)).includes(sub.description), '差しかえた問題はみんなに配らない');

    // 客観検査 E1（2026-11-05）：差しかえた問題への答えは「その人が見た問題」として数える。
    // それまでは元のコード（むずかしい）の問題の行と、TV の「いちばん迷った問題」に入っていた
    const hard4 = w.wires.find((x) => x.tier === 'hard' && [hard.uid, hard2.uid, hard3.uid].indexOf(x.uid) === -1);
    assert(hard4, 'むずかしい層のコードがもう1本ある（型(b)）');
    BombRoom.submitAction(room, 'e', hard4.uid);
    const sub4 = w.subs[hard4.uid + '|e'];
    assert(sub4 && sub4.question !== hard4.question, 'やさしいの人には、このコードも別の問題が出る（型(b)）');
    const wrong4 = sub4.choices.find((c, i) => i !== sub4.correct);
    assertEqual(BombRoom.submitVote(room, 'e', wrong4).correct, false, '差しかえた問題をわざと外す');
    const rows = BombRoom.statsQuestions(w);
    const rowOrig = rows.find((x) => x.q === hard4.question);
    const rowSub = rows.find((x) => x.q === sub4.question);
    assert(rowOrig && rowOrig.tries === 0 && rowOrig.wrong === 0, '元の（むずかしい）問題の行には、差しかえへの答えを入れない（' + JSON.stringify(rowOrig) + '）');
    assert(rowSub && rowSub.tries === 1 && rowSub.wrong === 1 && rowSub.tier === sub4.tier && rowSub.firstOk === false,
      '差しかえた問題の行が、見せた問題・その段で1回外れとして残る（' + JSON.stringify(rowSub) + '）');
    const rowSub1 = rows.find((x) => x.q === sub.question);
    assert(rowSub1 && rowSub1.tries === 1 && rowSub1.firstOk === true, '当てた差しかえも、見せた問題の行に入る');
    assert(rows.find((x) => x.q === hard.question).tries === 0, '当てた差しかえも、元の問題の行には入らない');
    // 終わったあとの TV の「いちばん迷った問題」も、見せた問題と、その問題の正解
    const V2Fes = require('../public/js/v2-fes.js');
    const m = V2Fes.mostMissed(BombRoom.resultView(room).codes);
    assert(m && m.question === sub4.question && m.answer === sub4.choices[sub4.correct],
      'いちばん迷った問題は、外した人が見た問題と、その正解（' + JSON.stringify(m) + '）');
  });

  // 客観検査 G1（くまくんの決め 2026-11-05「4.A」）：タブを閉じて帰った人は、名簿に残り続けていた
  // （TV の待合の名前の壁と「Room n/16」に入り続け、新しく来た同じ名前の人に ② が付いた）。
  // 待合（と呼び込み）の間に、切れて2分たった人を外す。いまのゲームの中の人・TV は外さない
  await r.test('帰った人：待合で、切れて2分たった人を外す（ゲームの中の人・TV・2分たっていない人は外さない）', async () => {
    assertEqual(FesRoom.TIMES.goneMs, 120000, '外すまでの長さは2分（席の取っておき30秒より長い）');
    const RT = require('../realtime');
    const room = new RT.RoomStore().create({ ownerUserId: 1 });
    const now = Date.now();
    const add = (id, o) => room.members.set(id, Object.assign({ id, name: id, role: 'player', connected: true, joinedAt: 0, readyGame: null }, o));
    add('a'); add('b');
    add('gone', { connected: false, goneAt: now - 121000 });
    add('soon', { connected: false, goneAt: now - 60000 });
    add('tv', { role: 'bigscreen', connected: false, goneAt: now - 600000 });
    FesRoom.init(room, { games: 全部on() });
    const removed = [];
    const api = { startGameNow: () => ({ ok: true }), clearGameState() {}, driverStateOf: () => null,
      removeMember: (r2, id, why) => { removed.push(id + ':' + why); r2.members.delete(id); return true; } };
    assertEqual(room.fes.phase, 'lobby', '待合（型(b)：外す段にいる）');
    FesRoom.tick(room, now, api);
    assertEqual(removed.join(','), 'gone:fes_gone', '2分たった人だけ外す（TV と2分たっていない人は残す）');
    // 待合と呼び込みのほか（投票・決定・準備OK・遊ぶ・結果）では外さない。ゲームの中の人は、切れて何分たっても外さない（戻ればそのまま続きから）
    add('player', { connected: false, goneAt: now - 300000 });
    room.fes.played = { mode: 'bomb-coop', round: 1, ids: ['a', 'player'] };
    for (const ph of ['vote', 'decide', 'ready', 'play', 'result']) {
      room.fes.phase = ph;
      room.fes.endsAt = now + 60000;   // 段の時計で先へ進まないように
      FesRoom.tick(room, now, api);
      assertEqual(removed.length, 1, ph + ' の間は外さない');
    }
    room.fes.phase = 'lobby'; room.fes.played = null; room.fes.endsAt = null;
    FesRoom.tick(room, now, api);
    assertEqual(removed.join(','), 'gone:fes_gone,player:fes_gone', '待合にもどったら外す');
  });

  // ---- 指示68-1 門5：候補の数（1つ・2つ・4つ以上） ----
  const 表 = (modes) => modes.map((m, i) => ({ mode: m, game: m, min: 2, max: 8, on: true, start: { game: m } }));
  await r.test('門5：候補が1つなら投票を飛ばして決定のカードへ（係がほかを切にした部屋）', async () => {
    // 指示68-T 二の束1：はじめの入は、クイズ解除と 10/30 に遊んだ3本。切にした表を入れ物から読んだ形で作る
    assertEqual(FesRoom.gamesFor({}).map((g) => g.mode).join(','), 'bomb-coop,onaji-many,pittari,soroe', 'はじめの入はクイズ解除と3本');
    const RT = require('../realtime');
    const room = new RT.RoomStore().create({ ownerUserId: 1 });
    for (let i = 0; i < 4; i++) room.members.set('m' + i, { id: 'm' + i, name: 'n' + i, role: 'player', connected: true, joinedAt: i, readyGame: null });
    FesRoom.init(room, { enabled: { 'onaji-many': false, pittari: false, soroe: false } });
    const api = { startGameNow: () => ({ ok: true }), clearGameState() {}, driverStateOf: () => null, removeMember() { return true; } };
    FesRoom.tick(room, Date.now(), api);
    room.fes.endsAt = Date.now() - 1; FesRoom.tick(room, Date.now(), api);   // 待合 → 候補を決める
    assertEqual(room.fes.phase, 'decide', '投票を飛ばして決定へ');
    assertEqual(room.fes.pick && room.fes.pick.mode, 'bomb-coop', 'クイズ解除に決まる');
    assertEqual(room.fes.pick.lot, 'single', '「このゲームで遊びます！」の形（くじでも票でもない）');
  });

  await r.test('二の束1：ゲームごとの入／切。いつも2本以上は入・切ったら候補から消える', async () => {
    const f = { enabled: {} };
    assertEqual(FesRoom.switchesFor(f).map((g) => g.mode + (g.on ? '入' : '切')).join(','), 'bomb-coop入,onaji-many入,pittari入,soroe入,qhaya切,qnear切',
      '並ぶのは入／切できる物だけ（棚から下ろした進化じゃんけん・ロシアンカードは出ない）。クイズ王2の2本ははじめは切（二の束2）');
    assertEqual(FesRoom.setGame(f, 'pittari', false).ok, true, '切にできる');
    assert(FesRoom.gamesFor(f).every((g) => g.mode !== 'pittari'), '切にしたら候補に出ない');
    assertEqual(FesRoom.setGame(f, 'soroe', false).ok, true, '3本目も切にできる（残り2本）');
    const no = FesRoom.setGame(f, 'onaji-many', false);
    assertEqual(no.error, 'min_on', '入が2本の時は、それ以上切れない');
    assertEqual(FesRoom.gamesFor(f).length, 2, '2本のまま');
    assertEqual(FesRoom.setGame(f, 'pittari', true).ok, true, '入にもどせる');
    assertEqual(FesRoom.setGame(f, 'shinka', true).error, 'no_game', '棚から下ろした物は入にできない');
  });

  await r.test('二の束1：入／切は入れ物に残り、部屋を作り直しても・サーバーを作り直しても戻らない。くまくんだけが変えられる', async () => {
    const srv = await startTestServer();
    try {
      const owner = await device(srv.url, await login(srv.url, OWNER));
      const c = await owner.call('fes:create', {});
      assertEqual(c.ok, true, '部屋ができる');
      await owner.call('fes:watch', { code: c.code });
      const teacher = await device(srv.url, await login(srv.url, STAFF));
      assertEqual((await teacher.call('fes:game', { code: c.code, mode: 'pittari', on: false })).error, 'not_owner', '先生は変えられない');
      // 指示68-T 三の束2：待合の BGM は係（くまくんと先生）が入／切。はじめは切
      assertEqual(srv.store.get(c.code).fes.bgm, false, 'BGM ははじめは切');
      assertEqual((await teacher.call('fes:bgm', { code: c.code, on: true })).ok, true, '先生も BGM を入にできる');
      assertEqual(srv.store.get(c.code).fes.bgm, true, '入になる');
      assertEqual(FesRoom.publicView(srv.store.get(c.code), Date.now()).bgm, true, 'TV に知らせる');
      await teacher.call('fes:bgm', { code: c.code, on: false });
      const off = await owner.call('fes:game', { code: c.code, mode: 'pittari', on: false });
      assertEqual(off.ok, true, 'くまくんは切にできる');
      await waitUntil(() => owner.staff && owner.staff.games && owner.staff.games.some((g) => g.mode === 'pittari' && !g.on), '係の画面に切が届く');
      assert(srv.store.get(c.code).fes && FesRoom.gamesFor(srv.store.get(c.code).fes).every((g) => g.mode !== 'pittari'), '部屋の候補から消える');
      assertEqual(srv.fesStore.gameSwitches().pittari, false, '入れ物に残る');
      // 部屋を作り直す
      const c2 = await owner.call('fes:create', { recreate: true });
      assertEqual(c2.ok, true, '作り直せる');
      assert(FesRoom.gamesFor(srv.store.get(c2.code).fes).every((g) => g.mode !== 'pittari'), '作り直しても切のまま（' + c2.code + '）');
      // サーバーを作り直した形：同じ入れ物を読んで部屋を作る
      const room = new (require('../realtime').RoomStore)().create({ ownerUserId: 1 });
      FesRoom.init(room, { enabled: srv.fesStore.gameSwitches() });
      assert(FesRoom.gamesFor(room.fes).every((g) => g.mode !== 'pittari'), '入れ物から読めば切のまま');
      owner.close(); teacher.close();
    } finally { await srv.close(); }
  });

  await r.test('二の束6：回ごとの記録。結果で1つ残り、次の待合で時刻が足される。名前も memberId も残らない・1か月で消える・係なら見られる', async () => {
    const srv = await startTestServer();
    try {
      const RT = require('../realtime');
      const room = new RT.RoomStore().create({ ownerUserId: 1 });
      ['ふう', 'ひろ', 'びび'].forEach((nm, i) => room.members.set('m' + i, { id: 'm' + i, name: nm, role: 'player', connected: true, joinedAt: i, readyGame: null }));
      const calls = [];
      FesRoom.init(room, { onPhase: (rm, a, b, now) => calls.push(a + '>' + b) });
      // ぴったり10秒を遊び終えた形（本物の進行役の history の形）
      room.fes.played = { mode: 'pittari', round: 1, ids: ['m0', 'm1', 'm2'] };
      room.pittari = { phase: 'ended', history: [{ target: 10, show: true, ids: ['m0', 'm1', 'm2'], rows: [{ id: 'm1', ms: 10040, diff: 40 }, { id: 'm0', ms: 9700, diff: -300 }] }] };
      const d = FesRoom.roundDetail(room, 'pittari');
      assertEqual(JSON.stringify(d), JSON.stringify({ rounds: [{ target: 10, show: true, diffs: [40, -300] }] }), 'ぴったり10秒は目標と差だけ');
      const id = srv.fesStore.recordRound({ room: room.code, round: 1, mode: 'pittari', players: 3, lobbyAt: 1000, startAt: 31000, resultAt: 61000, detail: d, ver: 'x' }, 61000);
      srv.fesStore.nextRound(id, 76000);
      const rows = srv.fesStore.listRounds(76000);
      assertEqual(rows.length, 1, '1つ残る');
      assertEqual([rows[0].lobby_at, rows[0].start_at, rows[0].result_at, rows[0].next_at].join(','), '1000,31000,61000,76000', '待合→開始→結果→次の待合');
      assert(!/ふう|ひろ|びび|"m[0-9]"/.test(JSON.stringify(rows)), '名前も memberId も残らない（' + JSON.stringify(rows[0].detail) + '）');
      srv.fesStore.purge(61000 + RETAIN_MS + 1);
      assertEqual(srv.fesStore.listRounds(61000 + RETAIN_MS + 1).length, 0, '1か月で消える');
      // 中身の形（ほかのゲーム）
      room.fes.played = { mode: 'onaji-many', round: 2, ids: ['m0', 'm1', 'm2'] };
      room.onaji = { history: [{ q: 'おにぎりの具といえば？', choices: ['うめ', 'さけ', 'こんぶ'], answers: { m0: 1, m1: 1, m2: 0 }, ids: ['m0', 'm1', 'm2'] }] };
      assertEqual(JSON.stringify(FesRoom.roundDetail(room, 'onaji-many').rounds[0]), JSON.stringify({ q: 'おにぎりの具といえば？', top: 2, answered: 3 }), 'みんなと同じはお題といちばん多かった人数');
      room.qhaya = { history: [{ q: 'Q', tier: 'easy', rows: { m0: { pick: 1, right: true }, m1: { pick: 0, right: false }, m2: { pick: null, right: false } } }] };
      assertEqual(FesRoom.roundDetail(room, 'qhaya').rounds[0].rate, 50, '早答えは答えた人の正答率');
      room.soroe = { history: [{ n: 8, count: 7, spread: 132, flew: true }] };
      assertEqual(FesRoom.roundDetail(room, 'soroe').rounds[0].spread, 132, 'そろえて発射はそろい（ms）');
      // 本物の流れ：段階が変わるたびに onPhase
      const api = { startGameNow: () => ({ ok: true }), clearGameState() {}, driverStateOf: () => null, removeMember() { return true; } };
      FesRoom.tick(room, Date.now(), api);
      room.fes.endsAt = Date.now() - 1; FesRoom.tick(room, Date.now(), api);
      assert(calls.length >= 1 && calls[0] === 'lobby>vote', '段階が変わると呼ばれる（' + calls.join(' ') + '）');
      // 係の門：先生（staff）も見られる・ログインしていない人は見られない
      const get = async (pathname, uid) => fetch(srv.url + pathname, { headers: uid ? { cookie: await login(srv.url, uid) } : {} });
      assertEqual((await get('/api/fes/rounds', STAFF)).status, 200, '先生は見られる');
      assertEqual((await get('/api/fes/rounds', NOBODY)).status, 403, '係でない人は見られない');
      assertEqual((await get('/fes/rounds', OWNER)).status, 200, '読む画面');
    } finally { await srv.close(); }
  });

  await r.test('門5：候補が2つなら、2つで投票する', async () => {
    const f = { games: 表(['bomb-coop', 'rcard']), round: 1 };
    assertEqual(FesRoom.candidatesFor(4, f).join(','), 'bomb-coop,rcard', '2つとも出る');
  });

  await r.test('門5：候補が4つ以上なら3つ（前の回のゲームを除き、出た回が古い順・1回目はクイズ解除を必ず入れる）', async () => {
    const games = 表(['a1', 'a2', 'a3', 'bomb-coop', 'a5']);
    const one = FesRoom.candidatesFor(4, { games, round: 1, shown: {} });
    assertEqual(one.length, 3, '3つ');
    assert(one.indexOf('bomb-coop') !== -1, '1回目はクイズ解除を必ず入れる（' + one.join(',') + '）');
    const two = FesRoom.candidatesFor(4, { games, round: 2, played: { mode: 'a1' }, shown: { a1: 1, a2: 1, a3: 1, 'bomb-coop': 1 } });
    assertEqual(two.length, 3, '3つ');
    assert(two.indexOf('a1') === -1, '前の回のゲームは出さない（' + two.join(',') + '）');
    assertEqual(two[0], 'a5', 'まだ出ていない物が先');
  });

  await r.test('投票の候補の人数の幅が、アプリの MODES・GAMES と同じ（写しが腐らない）', async () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
    FesRoom.FES_GAMES.forEach((g) => {
      const line = html.split('\n').find((l) => l.indexOf('{id:"' + g.mode + '"') !== -1);
      assert(line, g.mode + ' のモードが index.html にある');
      const min = +((/minPlayers:(\d+)/.exec(line) || [])[1] || 2);
      const mMax = +((/maxPlayers:(\d+)/.exec(line) || [])[1] || Infinity);
      // ゲームの行は GAMES の配列の中から探す（同じ id でカセットの行もあるため）
      const gamesBlock = html.slice(html.indexOf('  var GAMES = ['), html.indexOf('  function gameById('));
      const gl = gamesBlock.split('\n').find((l) => l.indexOf("{ id:'" + g.game + "',") !== -1);
      assert(gl, g.game + ' のゲームが index.html にある');
      const gMax = +((/maxPlayers:(\d+)/.exec(gl) || [])[1] || 8);
      assertEqual(g.min, min, g.mode + ' の下限');
      assertEqual(g.max, Math.min(mMax, gMax), g.mode + ' の上限');
    });
    // クイズ解除の始める設定は、端末の既定（state.bombCounts・bombLives・タイマー180秒）と同じ
    const bc = /bombCounts: (\{[^}]*\})/.exec(html);
    assert(bc, '端末の bombCounts の既定が読める');
    const counts = Function('return ' + bc[1])();
    const st = FesRoom.gameOf('bomb-coop').start;
    assertEqual(JSON.stringify(st.counts), JSON.stringify(counts), 'クイズ解除の本数が端末の既定と同じ');
    assertEqual(st.lives, +(/bombLives: (\d+)/.exec(html) || [])[1], 'ライフが端末の既定と同じ');
  });

  await r.test('指示68-2 第4節：文化祭のクイズ解除は16人まで。本数・ライフ・制限時間は人数の表（BombLogic.sizeFor）から', async () => {
    const BombLogic = require('../public/js/bomb-logic');
    const Bomb = require('../bomb-room');
    assertEqual(FesRoom.gameOf('bomb-coop').max, 16, '文化祭の上限は16人');
    assertEqual(FesRoom.gameOf('bomb-coop').start.sizeByPlayers, true, '人数の表を使う');
    // 指示68-T 6（くまくんの決め 2026-10-30）：ライフは本数に比例、中身は やさしい6・ふつう13・むずかしい11
    // 客観検査（くまくんの決め 2026-11-05「1.A」）：ライフは 30本で12（本数÷2.5）。50本で20
    const s8 = BombLogic.sizeFor(8);
    assertEqual(JSON.stringify([s8.codes, s8.lives, s8.timerSec]), '[30,12,180]', '8人は30本・ライフ12・180秒');
    assertEqual([s8.counts.easy, s8.counts.normal, s8.counts.hard].join('・'), '6・13・11', '30本の中身は やさしい6・ふつう13・むずかしい11');
    const s16 = BombLogic.sizeFor(16);
    assertEqual(JSON.stringify([s16.codes, s16.lives, s16.timerSec]), '[50,20,300]', '16人は50本・ライフ20・300秒');
    assertEqual(BombLogic.MAX_LIVES, 20, 'ライフの上限は表のいちばん上（50本で20）に合わせる');
    for (let n = 2; n <= 16; n++) {
      const z = BombLogic.sizeFor(n);
      const sum = z.counts.easy + z.counts.normal + z.counts.hard;
      assertEqual(sum, z.codes, n + '人：難しさの内訳の合計が本数');
      assert(z.codes <= BombLogic.MAX_WIRES && z.lives <= BombLogic.MAX_LIVES, n + '人：上限の中');
      assert(n === 2 || z.codes >= BombLogic.sizeFor(n - 1).codes, n + '人：人数が増えて本数が減らない');
    }
    // 本物の進行役：12人の部屋で始めると、表の数字になる
    const RT = require('../realtime');
    const room = new RT.RoomStore().create({ ownerUserId: 1 });
    for (let i = 0; i < 12; i++) room.members.set('m' + i, { id: 'm' + i, name: 'n' + i, role: 'player', connected: true, joinedAt: i, readyGame: null });
    const res = Bomb.startGame(room, Object.assign({}, FesRoom.gameOf('bomb-coop').start), { notify() {} });
    assertEqual(res.ok, true, '12人で始まる');
    const s12 = BombLogic.sizeFor(12);
    assertEqual(JSON.stringify([room.bomb.wires.length, room.bomb.lives, room.bomb.timerSec]), JSON.stringify([s12.codes, s12.lives, s12.timerSec]), '12人の数字');
  });

  r.finish();
})();
