// tests/kamikiri.js — カミキリ（/kamikiri/）の対戦の部屋（本物のサーバー＋本物の socket.io-client）
//
// 見ているもの：
//   1 部屋に入る（番号・名前の決まり・8人まで・同じ名前）
//   2 全員が準備OKを押すまで始まらない・始まる時は全員に同じ並び（seed）が届く
//   3 送った紙が、自分以外の残っている人へ順番に届く。多すぎる・速すぎる・力つきた人の分は通らない
//   4 順位と決着。時間切れは、送った枚数の多い順
//   5 人がいなくなる道（ぬける・切れる・数えている間・対戦中）のどれでも、残った人が止まらない（落とし穴17）
//   6 切れた人は同じ席へもどれる。席の鍵は、ほかの人に見えない
//   7 おかしな頼みが来ても、サーバーは落ちない
//   8 画面とサーバーで、知らせと頼みの名前がそろっている
//   9 レース：遊び方を変えられるのは先頭の人だけ・飛んだ先が届く・タイム順・時間切れ・ぬける
//   10 WebSocket を止めている回線でも、部屋を作れて入れる
//   11 協力：紙の山とボスの体力を分けあう・たおれる・助ける・切れてもぬけても止まらない
//   12 ボスラッシュの対戦：レースと同じ決まりで決まり、待つ時間だけが長い
//   13 部屋を作る人だけ、ログインがいる。入る人は要らない（決まりは host-gate.js）
//
// 時間は検査の側だけ縮める（遊びの数字は変えない・落とし穴24）。
// 待ち方は「◯ms待つ」ではなく「そうなるまで待つ」（until）。
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { io: ioClient } = require('socket.io-client');

const { createRunner, assert, assertEqual } = require('./harness');
const { mountKamikiri } = require('../kamikiri-room');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, what, ms) {
  const t0 = Date.now();
  for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > (ms || 4000)) throw new Error('待っても来ない：' + what); await sleep(10); }
}
const T = { countMs: 120, awayMs: 500, lobbyAwayMs: 300, emptyMs: 400, suddenMs: 60000, suddenStepMs: 60000, closeMs: 60000, liveMs: 30, raceTailMs: 60000, raceMaxMs: 60000,
  bossTailMs: 60000, bossMaxMs: 60000, pickMs: 60000, pick0Ms: 60000, quietMs: 60000, teamAwayMs: 500 };

// 名前は startTestServer のまま（tools/run-tests.js は、この名前で「実サーバーは単独で回す」と決めている）
function startTestServer(times, gate) {
  const app = express(); const httpServer = http.createServer(app); const io = new Server(httpServer);
  // つなぐ時のログイン（本番は server.js が session を通す）。ふだんは 7 番の人。?guest=1 はログインしていない人、?user=番号 はその人
  io.engine.use((req, res, next) => { const u = /[?&]user=(\d+)/.exec(req.url || ''); req.session = /[?&]guest=1/.test(req.url || '') ? {} : { userId: u ? Number(u[1]) : 7 }; next(); });
  if (gate) io.hostGate = gate;      // 本番は、あつまれが作った物が入っている
  const kk = mountKamikiri(app, io, { times: Object.assign({}, T, times || {}), sweepMs: 20 });
  return new Promise((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve({
    url: 'http://127.0.0.1:' + httpServer.address().port, rooms: kk.rooms.rooms, logic: kk.rooms,
    close: () => new Promise((r) => { kk.stop(); io.close(() => httpServer.close(() => r())); })
  })));
}
/** 1台の端末。届いた知らせを全部おぼえる */
function phone(srv, query) {
  const s = ioClient(srv.url + '/kamikiri', { transports: ['websocket'], forceNew: true, reconnection: false, query: query || {} });
  const got = {}; ['state', 'count', 'go', 'in', 'live', 'down', 'sudden', 'run', 'fin', 'end', 'wave', 'clear', 'team', 'aid', 'fly', 'fell', 'up', 'share'].forEach((e) => { got[e] = []; s.on(e, (d) => got[e].push(d)); });
  const p = { s, got, last: (e) => got[e][got[e].length - 1], close: () => s.close(),
    ask: (ev, d) => new Promise((r, ng) => { const t = setTimeout(() => ng(new Error(ev + ' の返事が来ない')), 3000); s.emit(ev, d, (a) => { clearTimeout(t); r(a); }); }) };
  return new Promise((r, ng) => { s.on('connect', () => r(p)); s.on('connect_error', ng); });
}
/** names の人数ぶん、同じ部屋に入れる */
async function party(srv, names) {
  const ps = [];
  for (const name of names) {
    const p = await phone(srv);
    const a = ps.length ? await p.ask('join', { code: ps[0].code, name, bug: 'ruri' }) : await p.ask('create', { name, bug: 'goma' });
    assert(a.ok, name + ' が入れない：' + JSON.stringify(a));
    Object.assign(p, { code: a.code, id: a.id, key: a.key, name }); ps.push(p);
  }
  return ps;
}
async function begin(ps) {
  for (const p of ps) assert((await p.ask('ready', { on: true })).ok, '準備OKが通らない');
  for (const p of ps) await until(() => p.got.go.length, 'はじまりの合図');
}
const done = async (srv, ps) => { ps.forEach((p) => p.close()); await srv.close(); };

(async () => {
  const r = createRunner('カミキリの対戦の部屋');

  await r.test('1 部屋を作ると4けたの番号が付き、番号で入れる。ない番号には入れない', async () => {
    const srv = await startTestServer(); const [a, b] = await party(srv, ['あか', 'あお']);
    assert(/^\d{4}$/.test(a.code), '番号：' + a.code);
    await until(() => a.last('state') && a.last('state').players.length === 2, '2人の名簿');
    assertEqual(a.last('state').players.map((q) => q.name).join(), 'あか,あお', '名簿');
    const c = await phone(srv); const no = a.code === '0000' ? '0001' : '0000';
    assertEqual((await c.ask('join', { code: no, name: 'みどり' })).why, 'none', 'ない番号');
    await done(srv, [a, b, c]);
  });

  await r.test('1 名前の決まり：空・9字・使えない言葉は入れない。同じ名前は②が付く', async () => {
    const srv = await startTestServer(); const p = await phone(srv);
    const why = async (name) => { await sleep(410); return (await p.ask('create', { name })).why; };
    assertEqual(await why('　 '), 'empty', '空'); assertEqual(await why('あいうえおかきくけ'), 'long', '9字'); assertEqual(await why('4545'), 'blocked', '使えない言葉');
    assertEqual(srv.rooms.size, 0, '断った分の部屋は残らない');
    const ps = await party(srv, ['くま', 'くま']);
    await until(() => ps[0].last('state').players.length === 2, '2人');
    assertEqual(ps[0].last('state').players[1].name, 'くま②', '2人目');
    await done(srv, [p, ...ps]);
  });

  await r.test('1 8人まで。9人目は入れない', async () => {
    const srv = await startTestServer(); const ps = await party(srv, ['1番', '2番', '3番', '4番', '5番', '6番', '7番', '8番']);
    const p = await phone(srv); assertEqual((await p.ask('join', { code: ps[0].code, name: '9番' })).why, 'full', '9人目');
    await done(srv, [p, ...ps]);
  });

  await r.test('2 1人では始まらない。全員が準備OKを押すまで始まらず、始まる時は全員に同じ並びが届く', async () => {
    const srv = await startTestServer(); const [a, b, c] = await party(srv, ['あか', 'あお', 'きい']);
    const solo = await party(srv, ['ひとり']); await solo[0].ask('ready', { on: true });
    await a.ask('ready', { on: true }); await b.ask('ready', { on: true }); await sleep(T.countMs * 3);
    assertEqual(a.got.count.length + a.got.go.length, 0, '1人が準備中なら、数えはじめない');
    assertEqual(solo[0].got.count.length + solo[0].got.go.length, 0, '1人だけの部屋は始まらない');
    await c.ask('ready', { on: true });
    for (const p of [a, b, c]) await until(() => p.got.go.length, '合図');
    const seeds = [a, b, c].map((p) => p.last('go').seed);
    assert(seeds[0] > 0 && seeds.every((s) => s === seeds[0]), '同じ並び：' + seeds.join());
    await done(srv, [a, b, c, ...solo]);
  });

  await r.test('3 送った紙は、自分以外へ順番に届く。12枚より多くは届かない', async () => {
    const srv = await startTestServer(); const ps = await party(srv, ['あか', 'あお', 'きい']); const [a, b, c] = ps; await begin(ps);
    const to = []; for (const n of [1, 2, 99, 3]) { const x = await a.ask('cut', { n }); assert(x.ok, 'とどく'); to.push(x.to + x.n); }
    assertEqual(to.join(), 'あお1,きい2,あお12,きい3', '届け先と枚数');
    await until(() => b.got.in.length === 2 && c.got.in.length === 2, '届く');
    assertEqual(b.got.in.map((x) => x.name + x.n).join(), 'あか1,あか12', 'あおに届いた物');
    assertEqual(a.got.in.length, 0, '自分には届かない');
    for (const n of [0, -3, 'x', null]) assertEqual((await a.ask('cut', { n })).ok, false, '枚数がおかしい：' + n);
    await done(srv, ps);
  });

  await r.test('3 力つきた人・待っている人の紙は通らない。続けざまの連打は途中で止まる', async () => {
    const srv = await startTestServer(); const ps = await party(srv, ['あか', 'あお', 'きい']); const [a, b, c] = ps;
    assertEqual((await a.ask('cut', { n: 3 })).ok, false, '始まる前');
    await begin(ps); await c.ask('out', {});
    assertEqual((await c.ask('cut', { n: 3 })).ok, false, '力つきた人');
    let pass = 0; for (let i = 0; i < 30; i++) if ((await a.ask('cut', { n: 1 })).ok) pass++;
    assert(pass >= 8 && pass <= 14, '30連打で通った数：' + pass);
    assertEqual(c.got.in.length, 0, '力つきた人には、もう届かない');
    const late = await phone(srv); const j = await late.ask('join', { code: a.code, name: 'おそい' });
    assert(j.ok, '対戦中でも部屋には入れる'); assertEqual((await late.ask('cut', { n: 3 })).ok, false, '待っている人');
    assertEqual(late.got.go.length, 0, '途中からは始まらない');
    await done(srv, [...ps, late]);
  });

  await r.test('4 力つきた順に下から順位が付き、最後の1人が勝ち。そのまま、もう一回できる', async () => {
    const srv = await startTestServer(); const ps = await party(srv, ['あか', 'あお', 'きい']); const [a, b, c] = ps; await begin(ps);
    await b.ask('out', {}); await until(() => a.got.down.length === 1, 'あおの知らせ'); assertEqual(a.last('down').rank, 3, 'あおは3位');
    assertEqual(a.got.end.length, 0, 'まだ終わらない');
    await b.ask('out', {}); assertEqual(a.got.down.length, 1, '同じ人の2回目は数えない');
    await a.ask('out', {});
    for (const p of ps) await until(() => p.got.end.length === 1, '決着');
    assertEqual(c.last('end').list.map((q) => q.rank + q.name).join(), '1きい,2あか,3あお', '順位'); assertEqual(c.last('end').why, 'last', '決まり方');
    const st = a.last('state'); assertEqual(st.phase, 'lobby', '待合にもどる'); assert(st.players.every((q) => !q.ready && !q.playing), '準備は、押しなおし');
    assertEqual(st.players.find((q) => q.name === 'きい').win, 1, '勝った数');
    ps.forEach((p) => { p.got.go.length = 0; }); await begin(ps); assertEqual(a.last('state').players.every((q) => q.alive && q.hp === 4), true, '2回目は、みんな元気');
    await done(srv, ps);
  });

  await r.test('4 大詰めの知らせが来て、時間切れになったら、送った枚数の多い順で決まる', async () => {
    const srv = await startTestServer({ suddenMs: 300, suddenStepMs: 100, closeMs: 500 }); const ps = await party(srv, ['あか', 'あお', 'きい']); const [a, b, c] = ps; await begin(ps);
    await a.ask('cut', { n: 2 }); await b.ask('cut', { n: 9 }); await c.ask('cut', { n: 5 });
    await until(() => a.got.sudden.length, '大詰め'); assertEqual(a.got.sudden[0].lv, 1, '1段目から'); assert(a.got.sudden[0].ms > 0 && a.got.sudden[0].ms <= 500, 'のこり時間：' + a.got.sudden[0].ms);
    await until(() => a.got.end.length, '時間切れ');
    assert(a.got.sudden.length >= 3, '段が進んだ：' + a.got.sudden.length);
    assertEqual(a.last('end').list.map((q) => q.rank + q.name + q.sent).join(), '1あお9,2きい5,3あか2', '順位'); assertEqual(a.last('end').why, 'time', '決まり方');
    await done(srv, ps);
  });

  await r.test('5 ぬけても切れても、残った人は止まらない（待合・数えている間・対戦中）', async () => {
    const srv = await startTestServer();
    // 待合：準備していない人がぬけたら、残りの2人で始まる
    let ps = await party(srv, ['あか', 'あお', 'きい']); await ps[0].ask('ready', { on: true }); await ps[1].ask('ready', { on: true }); await ps[2].ask('leave', {});
    await until(() => ps[0].got.go.length, '残りの2人で始まる'); ps.forEach((p) => p.close());
    // 待合：準備していない人が切れたら、その人を待たずに始まる
    ps = await party(srv, ['あか', 'あお', 'きい']); await ps[0].ask('ready', { on: true }); await ps[1].ask('ready', { on: true }); ps[2].close();
    await until(() => ps[0].got.go.length, '切れた人を待たない'); ps.forEach((p) => p.close());
    // 数えている間：2人のうち1人がぬけたら、数えるのをやめる
    ps = await party(srv, ['あか', 'あお']); await ps[0].ask('ready', { on: true }); await ps[1].ask('ready', { on: true });
    await until(() => ps[0].got.count.length, '数えはじめ'); await ps[1].ask('leave', {}); await sleep(T.countMs * 3);
    assertEqual(ps[0].got.go.length, 0, '1人では始まらない'); assertEqual(ps[0].last('state').phase, 'lobby', '待合にもどる'); ps.forEach((p) => p.close());
    // 対戦中：ぬけた人は順位が付き、決着まで行く
    ps = await party(srv, ['あか', 'あお', 'きい']); await begin(ps); await ps[2].ask('leave', {}); await until(() => ps[0].got.down.length === 1, 'ぬけた知らせ');
    assertEqual(ps[0].got.end.length, 0, '2人残っている'); ps[1].close();
    await sleep(T.awayMs * 0.4); assertEqual(ps[0].got.end.length, 0, '切れてすぐには、決めない');
    await until(() => ps[0].got.end.length === 1, '切れた人を待ちきって、決着'); assertEqual(ps[0].last('end').list[0].name, 'あか', '残った人の勝ち');
    await done(srv, ps);
  });

  await r.test('6 切れた人は、鍵があれば同じ席へもどれる。鍵は、ほかの人に見えない', async () => {
    const srv = await startTestServer(); const ps = await party(srv, ['あか', 'あお']); const [a, b] = ps; await begin(ps);
    assert(a.key && !JSON.stringify([a.got, b.got]).includes(a.key) && !JSON.stringify([a.got, b.got]).includes(b.key), '鍵が、知らせに混ざっていない');
    b.close(); await until(() => a.last('state').players[1].on === false, '切れた印');
    const c = await phone(srv);
    assertEqual((await c.ask('join', { code: b.code, id: b.id, key: 'ちがう鍵' })).ok, false, 'ちがう鍵では、すわれない');
    const j = await c.ask('join', { code: b.code, id: b.id, key: b.key }); assert(j.ok && j.id === b.id, 'もどれる'); assertEqual(j.state.players.length, 2, '席は増えない');
    await sleep(T.awayMs * 1.6); assertEqual(a.got.end.length, 0, 'もどったので、外されない');
    await a.ask('cut', { n: 4 }); await until(() => c.got.in.length === 1, 'もどった端末に紙が届く');
    // 席がもう無かった時は、間をあけずに名前で入り直せる（続けざまの頼みとして断ると、もどってきた人がタイトルに落ちる）
    const d = await phone(srv); assertEqual((await d.ask('join', { code: a.code, id: 'もう無い席', key: 'x' })).why, 'none', '無い席');
    assert((await d.ask('join', { code: a.code, name: 'もどり' })).ok, 'すぐに入り直せる'); d.close();
    await done(srv, [a, c]);
  });

  await r.test('7 おかしな頼みが来ても、落ちない。だれもいない部屋は消える', async () => {
    const srv = await startTestServer(); const ps = await party(srv, ['あか', 'あお']); const [a, b] = ps;
    for (const ev of ['create', 'join', 'bug', 'ready', 'cut', 'stat', 'rule', 'run', 'goal', 'out', 'leave']) for (const d of [null, 7, 'x', [], { code: {}, name: {}, id: [], n: {}, hp: 'x' }]) { a.s.emit(ev, d); a.s.emit(ev, d, 'かえすところが字'); }
    const c = await phone(srv); await sleep(410); const x = await c.ask('create', { name: 'みどり', bug: '<img>', c: '<b>' });
    assert(x.ok, 'ほかの人は、ふつうに使える'); assertEqual(x.state.players[0].bug + x.state.players[0].c, 'goma0', '知らない虫は、いつもの虫になる');
    // 部屋の中で例外が出ても、返事は返り、サーバーは生きている（server.js は、受け取られない例外で全体を止める決まりなので）
    const say = console.error, seen = []; console.error = (...a) => seen.push(a.join(' ')); srv.logic.stat = () => { throw new Error('わざと'); };
    const e = await c.ask('stat', { hp: 1 }); console.error = say;
    assertEqual(e.why, 'error', '例外の時の返事'); assertEqual(seen.length, 1, '記録には残す'); assert((await c.ask('bug', { bug: 'ruri' })).ok, 'そのあとも動く');
    assert(srv.rooms.size >= 1, '部屋がある'); [a, b, c].forEach((p) => p.close());
    await until(() => srv.rooms.size === 0, '部屋が消える'); await srv.close();
  });

  await r.test('8 遊ぶ画面（public/kamikiri/）が、この部屋の知らせを全部聞いている', async () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'kamikiri', 'index.html'), 'utf8');
    const server = fs.readFileSync(path.join(__dirname, '..', 'kamikiri-room.js'), 'utf8');
    const says = Array.from(new Set(Array.from(server.matchAll(/\.emit\('([a-z]+)'/g)).map((m) => m[1])));
    assert(says.length >= 18, 'サーバーが出す知らせの種類：' + says.join());
    assertEqual(says.filter((e) => !html.includes("s.on('" + e + "'")).join(), '', '画面が聞いていない知らせ');
    const hears = Array.from(server.matchAll(/\n    on\('([a-z]+)'/g)).map((m) => m[1]);
    const asks = Array.from(new Set(Array.from(html.matchAll(/(?:ask|tell|sure|VS\.s\??\.emit)\('([a-z]+)'/g)).map((m) => m[1])));
    assert(asks.length >= 16, '画面が頼むこと：' + asks.join());
    assertEqual(asks.filter((e) => !hears.includes(e)).join(), '', 'サーバーが知らない頼み');
    assert(server.includes("io.of('/kamikiri')") && html.includes("io('/kamikiri'"), '同じ所につなぐ');
  });

  await r.test('8 ライバル（ひとりの対戦）の決まりが、友だちとの「生き残り」とそろっている', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'kamikiri', 'index.html'), 'utf8'), K = require('../kamikiri-room');
    const m = /RVT=\{sudden:(\d+),step:(\d+),close:(\d+)\}/.exec(html); assert(m, '画面に、時間の決まりが無い');
    assertEqual([m[1] * 1000, m[2] * 1000, (m[3] - m[1]) * 1000].join(), [K.TIMES.suddenMs, K.TIMES.suddenStepMs, K.TIMES.closeMs].join(), '大詰めまで・1段の長さ・時間切れまで');
    const f = html.slice(html.indexOf('function rvRoom(rv)'), html.indexOf('function rvStart(i)')); assert(f.includes('hp:' + K.HP + ','), '体力'); assert(f.includes('send(min(' + K.MAX_SEND + ','), '1回で届く枚数');
  });

  /** レースの部屋を作って、はじめる */
  const race = async (srv, names, course) => {
    const ps = await party(srv, names);
    assert((await ps[0].ask('rule', { kind: 'race', course: course || 1 })).ok, '遊び方を変えられない');
    await begin(ps); return ps;
  };

  await r.test('9 遊び方を変えられるのは、部屋の先頭の人だけ。変えると、全員の準備OKが取り消される', async () => {
    const srv = await startTestServer(), ps = await party(srv, ['あか', 'あお', 'きい']);
    assertEqual((await ps[1].ask('rule', { kind: 'race', course: 2 })).why, 'host', '先頭でない人');
    await ps[1].ask('ready', { on: true }); await until(() => ps[0].last('state').players[1].ready, '準備OKが見える');
    assert((await ps[0].ask('rule', { kind: 'race', course: 2 })).ok);
    const st = await until(() => { const x = ps[2].last('state'); return x.kind === 'race' && x; }, '遊び方が届く');
    assertEqual(st.course, 2, 'コース'); assert(st.players.every((q) => !q.ready), '準備OKが残っている');
    await ps[0].ask('rule', { kind: 'race', course: 99 }); await until(() => ps[2].last('state').course === 5, 'ないコースは、ある番号に直す');
    await ps[0].ask('rule', { kind: 'race', course: 0 }); await until(() => ps[2].last('state').course === 0, '0は「おまかせ」');
    await ps[0].ask('rule', { kind: 'へん' }); await until(() => ps[2].last('state').kind === 'duel', '知らない遊び方は、生き残りに直す');
    await ps[0].ask('rule', { kind: 'race', course: 1 }); await begin(ps);
    assertEqual(ps[1].last('go').kind, 'race', 'はじまりの合図に、遊び方'); assertEqual(ps[1].last('go').course, 1, 'コース');
    assertEqual(JSON.stringify([ps[1].last('count').seed, ps[1].last('count').kind, ps[1].last('count').course]), JSON.stringify([ps[2].last('go').seed, 'race', 1]), '数えはじめた時に、もう同じコースが分かる（先に見えるように）');
    assertEqual((await ps[0].ask('rule', { kind: 'duel' })).why, 'phase', '遊んでいる間は変えられない');
    await done(srv, ps);
  });

  await r.test('9 先頭の人がぬけたら、次の人が遊び方を変えられる', async () => {
    const srv = await startTestServer(), ps = await party(srv, ['あか', 'あお']); await ps[0].ask('leave');
    await until(() => ps[1].last('state').players.length === 1, 'ぬけた'); assert((await ps[1].ask('rule', { kind: 'race' })).ok, '変えられない'); await done(srv, ps);
  });

  await r.test('9 飛んだ先が、自分以外の全員へ届く。順位はタイムの速い順（着いた順ではない）', async () => {
    const srv = await startTestServer(), ps = await race(srv, ['あか', 'あお', 'きい']);
    assert((await ps[0].ask('run', { d: 235, u: 0.4, ms: 80 })).ok);
    const g = await until(() => ps[1].last('run'), '飛んだ先'); assertEqual(JSON.stringify(g), JSON.stringify({ id: ps[0].id, d: 235, u: 0.4, ms: 80 }), '中身'); await until(() => ps[2].last('run'), 'もう1人にも');
    assertEqual(ps[0].got.run.length, 0, '自分には届かない');
    await sleep(300);
    // 着いた順は あお→きい→あか、タイムの速い順は きい→あお→あか、席の順は あか→あお→きい。3つともちがう
    const a = await ps[1].ask('goal', { ms: 250 }), b = await ps[2].ask('goal', { ms: 200 });
    assert(a.ok && b.ok); assertEqual(a.rank, 1, '先に着いた時の順位'); assertEqual(b.rank, 1, '速い方が1位');
    await until(() => ps[0].got.fin.length === 2, 'ゴールの知らせ'); assertEqual(ps[0].got.end.length, 0, '残っている人がいる間は、終わらない');
    await ps[0].ask('goal', { ms: 290 }); const e = await until(() => ps[2].last('end'), '決着');
    assertEqual(e.why, 'goal'); assertEqual(e.list.map((q) => q.name).join(), 'きい,あお,あか', '順位'); assertEqual(e.list.map((q) => q.rank).join(), '1,2,3');
    const st = await until(() => { const x = ps[0].last('state'); return x.phase === 'lobby' && x; }, '待合にもどる'); assertEqual(st.players[2].win, 1, '勝った数'); assertEqual(st.kind, 'race', '遊び方は、そのまま');
    await begin(ps); const s2 = await until(() => { const x = ps[0].last('state'); return x.phase === 'play' && x; }, 'もう一回'); assert(s2.players.every((q) => q.ms === 0 && q.d === 0), '前のタイムと距離が残っている');
    assert((await ps[1].ask('goal', { ms: 5 })).ok, '2回目もゴールできる'); await sleep(60); assertEqual(ps[0].got.end.length, 1, '2回目は、まだ終わらない');
    await done(srv, ps);
  });

  await r.test('9 1人目がゴールしてから決めた時間で終わる。まだの人は、進んだ順', async () => {
    const srv = await startTestServer({ raceTailMs: 250 }), ps = await race(srv, ['あか', 'あお', 'きい']);
    await ps[1].ask('run', { d: 500, u: 0.5, ms: 80 }); await ps[2].ask('run', { d: 900, u: 0.5, ms: 80 }); await ps[2].ask('run', { d: 700, u: 0.5, ms: 80 });
    await ps[0].ask('goal', { ms: 100 }); const e = await until(() => ps[1].last('end'), '決着');
    assert(ps[1].last('fin').left > 150 && ps[1].last('fin').left <= 250, '残り時間が届く：' + ps[1].last('fin').left);
    assertEqual(e.why, 'time'); assertEqual(e.list.map((q) => q.name).join(), 'あか,きい,あお', '順位'); assertEqual(e.list[1].d, 900, '下がっても、いちばん進んだ所で数える'); await done(srv, ps);
  });

  await r.test('9 だれもゴールしなくても、いつかは終わる', async () => {
    const srv = await startTestServer({ raceMaxMs: 300 }), ps = await race(srv, ['あか', 'あお']); await ps[1].ask('run', { d: 50, u: 0.5, ms: 80 });
    const e = await until(() => ps[0].last('end'), '決着'); assertEqual(e.why, 'time'); assertEqual(e.list[0].name, 'あお'); await done(srv, ps);
  });

  await r.test('9 タイムは、サーバーの時計から大きくはずれた分を直す。ゴールは1回だけ', async () => {
    const srv = await startTestServer(), ps = await race(srv, ['あか', 'あお', 'きい']); await sleep(120);
    const a = await ps[0].ask('goal', { ms: 9e9 }); assert(a.ms < 3000, 'まだ来ていない時刻は通らない：' + a.ms);
    assertEqual((await ps[0].ask('goal', { ms: 1 })).why, 'phase', '2回目'); assertEqual((await ps[0].ask('run', { d: 9, u: 0, ms: 1 })).why, 'phase', 'ゴールの後');
    for (const bad of [{}, { ms: 'x' }, { ms: -5 }, { ms: null }]) { const b = await ps[1].ask('goal', bad); assert(b.ok ? b.ms >= 1 : b.why === 'phase', JSON.stringify(b)); }
    await done(srv, ps);
  });

  await r.test('9 生き残りの間は run・goal が、レースの間は cut が通らない。おかしな値は直す', async () => {
    const srv = await startTestServer(), ps = await party(srv, ['あか', 'あお']); await begin(ps);
    assertEqual((await ps[0].ask('run', { d: 1, u: 0, ms: 1 })).why, 'phase'); assertEqual((await ps[0].ask('goal', { ms: 1 })).why, 'phase'); await done(srv, ps);
    const sv2 = await startTestServer(), qs = await race(sv2, ['あか', 'あお']); assertEqual((await qs[0].ask('cut', { n: 5 })).why, 'phase', 'レース中の cut');
    await qs[0].ask('run', { d: 1e9, u: 'x', ms: -3 }); const g = await until(() => qs[1].last('run'), '届く'); assert(g.d === 60000 && g.u === 0 && g.ms === 0, JSON.stringify(g)); await done(sv2, qs);
  });

  await r.test('9 レース中にぬける・切れる：残った人が止まらない', async () => {
    const srv = await startTestServer(), ps = await race(srv, ['あか', 'あお', 'きい']);
    await ps[1].ask('leave'); await sleep(60); assertEqual(ps[0].got.end.length, 0, '2人残っていれば続く');
    ps[2].close(); const e = await until(() => ps[0].last('end'), '決着', 3000); assertEqual(e.list[0].name, 'あか'); await done(srv, [ps[0]]);
  });

  await r.test('13 部屋を作る人だけ、ログインがいる。ログインしていない人も、番号で入って最後まで遊べる', async () => {
    const srv = await startTestServer(), g = await phone(srv, { guest: 1 }), h = await phone(srv);
    const no = await g.ask('create', { name: 'あか', bug: 'goma' }); assertEqual(JSON.stringify(no), JSON.stringify({ ok: false, why: 'login' }), 'ログインなしで作れてしまう'); assertEqual(srv.rooms.size, 0, '部屋ができている');
    const a = await h.ask('create', { name: 'くま', bug: 'goma' }); assert(a.ok, JSON.stringify(a)); assert(!/owner/.test(JSON.stringify(a)), '作った人の番号が、画面へ出ている'); assertEqual(srv.rooms.get(a.code).owner, 7, '作った人');
    await sleep(420); const b = await g.ask('join', { code: a.code, name: 'ゲスト', bug: 'ruri' }); assert(b.ok, 'ログインなしの人が入れない：' + JSON.stringify(b));
    await begin([h, g]); await g.ask('run', { d: 1 }).catch(() => {}); await g.ask('leave'); const e = await until(() => h.last('end'), '決着'); assertEqual(e.list[0].name, 'くま'); assert(!/owner/.test(JSON.stringify(h.got.state)), '知らせに、作った人の番号が出ている'); await done(srv, [h, g]);
  });

  await r.test('13 1人が開ける部屋は5つまで。ほかの人・空になった部屋は数えない', async () => {
    const srv = await startTestServer({ emptyMs: 60000, lobbyAwayMs: 60000 }), ps = [];
    for (let i = 0; i < 5; i++) { const p = await phone(srv); assert((await p.ask('create', { name: 'へや' + i })).ok, (i + 1) + 'つ目'); ps.push(p); }
    const x = await phone(srv), y = await phone(srv, { user: 8 }); assertEqual((await x.ask('create', { name: 'むっつめ' })).why, 'many', '6つ目が作れてしまう'); assert((await y.ask('create', { name: 'べつの人' })).ok, 'ほかの人が作れない');
    ps[0].close(); await until(() => [...srv.rooms.values()].filter((q) => q.owner === 7 && q.players.some((z) => z.sock)).length === 4, '1つ空く'); await sleep(420); assert((await x.ask('create', { name: 'あいた' })).ok, '空いたのに作れない'); await done(srv, [...ps.slice(1), x, y]);
  });

  await r.test('13 部屋をとじると、いる人のつながりが切れて、もう入れない', async () => {
    let g = null; const { createHostGate } = require('../host-gate'), real = createHostGate();
    const srv = await startTestServer(null, { game: (id, x) => { assertEqual(id, 'kamikiri'); g = x; return real.game(id, x); } }), ps = await party(srv, ['あか', 'あお']), code = [...srv.rooms.keys()][0];
    let cut = 0; ps.forEach((p) => p.s.on('disconnect', () => { cut += 1; })); g.close(srv.rooms.get(code)); assertEqual(srv.rooms.size, 0, '部屋が残っている'); await until(() => cut === 2, 'つながりが切れない');
    const x = await phone(srv); assertEqual((await x.ask('join', { code, name: 'あと' })).why, 'none', 'とじた部屋に入れる'); await done(srv, [x]);
  });

  await r.test('10 WebSocket を止めている回線（ふつうの通信だけ）でも、部屋を作れて入れる', async () => {
    const srv = await startTestServer(), s = ioClient(srv.url + '/kamikiri', { transports: ['polling'], upgrade: false, forceNew: true, reconnection: false });
    const ask = (ev, d) => new Promise((ok) => s.emit(ev, d || {}, ok));
    const a = await ask('create', { name: 'あか' }); assert(a.ok && /^\d{4}$/.test(a.code), JSON.stringify(a));
    const b = await phone(srv); assert((await b.ask('join', { code: a.code, name: 'あお' })).ok, 'ほかの人も入れる'); s.close(); b.close(); await srv.close();
    // 画面の方で通信の種類を決めてしまうと、その種類が止められている回線では、いつまでもつながらない（v2.36 がそうだった）
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'kamikiri', 'index.html'), 'utf8'), call = html.slice(html.indexOf("window.io('/kamikiri'")).split(';')[0];
    assert(call.length > 20 && !/transports|upgrade/.test(call), '画面のつなぎ方：' + call);
  });

  /** 協力の部屋を作って、はじめる */
  const team = async (srv, names, kind) => {
    const ps = await party(srv, names);
    assert((await ps[0].ask('rule', { kind: kind || 'coop' })).ok, '遊び方を変えられない');
    await begin(ps); return ps;
  };
  const roomOf = (srv, ps) => srv.rooms.get(ps[0].code);
  /** 手元の紙が left 枚。q は、これまでにもらった数 */
  const stat = (p, w, left, q, more) => p.ask('stat', Object.assign({ wave: w, hp: 4, left, q, k: 0, m: 0 }, more || {}));

  await r.test('11 協力：同じ山から紙をもらう。全員の手元が空になったら、全員に知らせが届く', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお', 'きい']), [a, b, c] = ps;
    assertEqual(a.last('go').kind, 'coop'); const st = await until(() => { const x = c.last('state'); return x.co && x; }, '協力のようす'); assertEqual(st.co.n, 1, '1枚目から'); assertEqual(st.co.k, 3, '人数');
    assertEqual((await a.ask('take', { w: 1, n: 5, all: 12 })).n, 5); assertEqual((await b.ask('take', { w: 1, n: 5, all: 99 })).n, 5, '山の大きさは、最初の人の数'); assertEqual((await c.ask('take', { w: 1, n: 5, all: 12 })).n, 2, '残っている分だけ');
    assertEqual((await a.ask('take', { w: 1, n: 5, all: 12 })).n, 0, '空'); assertEqual((await a.ask('take', { w: 2, n: 5, all: 12 })).why, 'phase', 'まだ来ていない枚数');
    await stat(a, 1, 0, 5); await stat(b, 1, 0, 5); await stat(c, 1, 0, 0); await sleep(60);
    assertEqual(a.got.clear.length, 0, 'もらう前に送った「0枚」で終わってはいけない');
    await stat(c, 1, 1, 2); await sleep(60); assertEqual(a.got.clear.length, 0, '1枚残っている');
    await stat(c, 1, 0, 2); for (const p of ps) assertEqual((await until(() => p.last('clear'), '全部切った知らせ')).n, 1);
    assertEqual((await a.ask('take', { w: 1, n: 5, all: 12 })).why, 'phase', '選んでいる間は取れない');
    await a.ask('picked'); await b.ask('picked'); await sleep(60); assertEqual(a.got.wave.length, 0, '1人が選んでいる間は待つ');
    await c.ask('picked'); for (const p of ps) assertEqual(JSON.stringify(await until(() => p.last('wave'), '次へ')), JSON.stringify({ n: 2, k: 3 }));
    assertEqual((await b.ask('take', { w: 2, n: 3, all: 4 })).n, 3, '次の山は、また数え直す'); assertEqual((await a.ask('take', { w: 2, n: 3, all: 4 })).n, 1);
    const tm = await until(() => { const x = c.last('team'); return x && x.n === 2 && x.pool === 0 && x; }, 'みんなのようす'); assertEqual(tm.l.map((q) => q[2]).join(), '1,3,0', '手元の数');
    await done(srv, ps);
  });

  await r.test('11 協力：選ぶ時間が過ぎたら、待たずに次へ。遅れた「選んだ」で、もう1つ先へは行かない', async () => {
    const srv = await startTestServer({ pickMs: 200 }), ps = await team(srv, ['あか', 'あお']); await ps[0].ask('hit', { w: 1, end: true });
    await until(() => ps[1].last('clear'), '全部切った'); await ps[0].ask('picked'); assertEqual(ps[0].got.wave.length, 0); await until(() => ps[1].last('wave'), '時間切れで次へ');
    assertEqual((await ps[1].ask('picked')).why, 'phase'); await sleep(260); assertEqual(ps[1].got.wave.length, 1, '1回だけ'); await done(srv, ps);
  });

  await r.test('11 協力：ボスの体力は、みんなで1つ。へらした分が、ほかの人へ届く', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお', 'きい'], 'cobo'), [a, b, c] = ps;
    assertEqual((await until(() => { const x = a.last('state'); return x.co && x; }, '協力')).co.sub, 'pick', '先に文房具を選ぶ'); assertEqual((await a.ask('hit', { w: 0, d: 0.5 })).why, 'phase', '選んでいる間');
    for (const p of ps) await p.ask('picked'); assertEqual((await until(() => a.last('wave'), '1体目')).n, 1);
    assertEqual((await a.ask('hit', { w: 1, d: 0.3 })).h, 0.7, '返事に残り'); assertEqual((await until(() => b.last('aid'), 'ほかの人へ')).h, 0.7); await until(() => c.last('aid'), 'もう1人へ'); assertEqual(b.last('aid').id, a.id); assertEqual(a.got.aid.length, 0, '自分には来ない');
    assertEqual((await b.ask('hit', { w: 1, d: 0.5 })).h, 0.2); assertEqual((await b.ask('hit', { w: 2, d: 0.5 })).why, 'phase', 'ちがう枚数'); for (const d of ['x', -1, null, undefined]) assertEqual((await b.ask('hit', { w: 1, d })).h, 0.2, 'おかしな値：' + d);
    assertEqual(a.got.clear.length, 0); await c.ask('hit', { w: 1, d: 0.25 }); await until(() => a.last('clear'), '0になったら、たおした'); assertEqual((await a.ask('hit', { w: 1, d: 0.1 })).why, 'phase', '2回はたおせない'); await sleep(40); assertEqual(b.got.clear.length, 1); await done(srv, ps);
  });

  await r.test('11 協力：たおれると、持っていた紙が山へもどる。助けると、その場で起きる。全員たおれたら、おしまい', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお']), [a, b] = ps;
    await a.ask('take', { w: 1, n: 6, all: 10 }); await b.ask('take', { w: 1, n: 4, all: 10 }); assert((await a.ask('down', { w: 1, a: 300, b: 700 })).ok);
    assertEqual(JSON.stringify(await until(() => b.last('fell'), 'たおれた知らせ')), JSON.stringify({ id: a.id, name: 'あか', a: 300, b: 700 })); assertEqual(a.got.fell.length, 0, '自分には来ない'); assertEqual(roomOf(srv, ps).co.pool, 6, '山へもどる');
    assertEqual((await a.ask('take', { w: 1, n: 1, all: 10 })).why, 'phase', 'たおれている間は取れない'); assert(!(await a.ask('help', { id: a.id })).ok, '自分では起きられない'); assert(!(await b.ask('help', { id: b.id })).ok, '立っている人は助けられない');
    assertEqual((await b.ask('take', { w: 1, n: 9, all: 10 })).n, 6, '残った人が引き受ける'); assert((await b.ask('help', { id: a.id })).ok); assertEqual(JSON.stringify(await until(() => a.last('up'), '助かった知らせ')), JSON.stringify({ id: a.id, by: b.id, name: 'あお' }));
    assert(!(await b.ask('help', { id: a.id })).ok, '2回は助けられない'); await a.ask('down', { w: 1 }); await sleep(40); assertEqual(b.got.end.length, 0, '1人立っていれば続く'); await stat(b, 1, 3, 10, { k: 7, m: 5, f: { [a.id]: 4, [b.id]: 99, x: 5 } }); await b.ask('stat', { f: 'x' }); await stat(b, 1, 3, 10, { k: 7, m: 5 }); await b.ask('down', { w: 1 });
    const e = await until(() => a.last('end'), 'おしまい'); assertEqual(e.why, 'down'); assertEqual(e.n, 1, '何枚目まで'); assertEqual(JSON.stringify(e.list.map((q) => [q.name, q.kills, q.best, q.helps, q.falls])), JSON.stringify([['あお', 7, 5, 1, 1], ['あか', 4, 0, 0, 2]]), 'それぞれの数（友だちのマットで切った分も、切った人に入る）');
    const s = await until(() => { const x = a.last('state'); return x.phase === 'lobby' && x; }, '待合へ'); assert(s.players.every((q) => q.win === 0) && s.co === null, '勝ち負けは付かない'); await begin(ps); await until(() => { const x = b.last('state'); return x.co && x.co.n === 1 && x.players.every((q) => !q.down && q.kills === 0); }, 'もう一回'); await done(srv, ps);
  });

  await r.test('11 協力：全部切った時に、たおれていた人も起きる', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお']); await ps[0].ask('down', { w: 1 }); await ps[1].ask('hit', { w: 1, end: true }); await until(() => ps[0].last('clear'), '全部切った');
    await until(() => !roomOf(srv, ps).players[0].down, '起きている'); for (const p of ps) await p.ask('picked'); await until(() => ps[0].last('wave'), '次へ'); assert((await ps[0].ask('take', { w: 2, n: 1, all: 5 })).ok, '次は取れる'); await done(srv, ps);
  });

  await r.test('11 協力：ぬけた・切れた人の紙は山へもどり、残った人が止まらない', async () => {
    const srv = await startTestServer({ awayMs: 60, teamAwayMs: 1500 }), ps = await team(srv, ['あか', 'あお', 'きい']), [a, b, c] = ps;
    await a.ask('take', { w: 1, n: 3, all: 9 }); await b.ask('take', { w: 1, n: 3, all: 9 }); await c.ask('take', { w: 1, n: 3, all: 9 }); await b.ask('leave'); await until(() => roomOf(srv, ps).co.pool === 3, 'ぬけた人の分');
    c.close(); await until(() => roomOf(srv, ps).co.pool === 6, '切れた人の分'); assertEqual((await a.ask('take', { w: 1, n: 9, all: 9 })).n, 6); await stat(a, 1, 0, 9); await until(() => a.last('clear'), '1人でも進む'); await a.ask('picked');
    assertEqual((await until(() => a.last('wave'), '切れた人は待たない')).k, 1, 'つながっている人数'); await sleep(200); assertEqual(roomOf(srv, ps).players.length, 2, '切れた人の席は、まだある（協力では、長めにとっておく）'); await until(() => roomOf(srv, ps).players.length === 1, '席が空く'); assertEqual(a.got.end.length, 0, '1人になっても続けられる'); await done(srv, [a]);
  });

  await r.test('11 協力：切れた人がもどると、いまの枚数が分かる。もらった数は、0から数え直す', async () => {
    const srv = await startTestServer({ teamAwayMs: 5000 }), ps = await team(srv, ['あか', 'あお']), [a, b] = ps; await a.ask('take', { w: 1, n: 3, all: 9 }); a.close(); await until(() => roomOf(srv, ps).co.pool === 9, '山へもどる');
    const p = await phone(srv), j = await p.ask('join', { code: a.code, id: a.id, key: a.key }); assert(j.ok && j.state.co.n === 1 && j.state.co.sub === 'fight', JSON.stringify(j.state && j.state.co)); assertEqual((await p.ask('take', { w: 1, n: 4, all: 9 })).n, 4);
    await b.ask('take', { w: 1, n: 9, all: 9 }); await stat(b, 1, 0, 5); await p.ask('join', { code: a.code, id: a.id, key: a.key }); assertEqual(roomOf(srv, ps).co.pool, 4, 'つながったまま入り直しても、手元は空から');
    assertEqual((await p.ask('take', { w: 1, n: 4, all: 9 })).n, 4); await stat(p, 1, 0, 4); await until(() => p.last('clear'), '数が合う'); await done(srv, [p, b]);
  });

  await r.test('11 協力：手の空いた人には、いちばん多く残っている人が半分わたす', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお', 'きい']), [a, b, c] = ps; await b.ask('take', { w: 1, n: 5, all: 20 }); assert(!(await a.ask('beg', { w: 1 })).ok, '山に残っているうちは、もらわない');
    await c.ask('take', { w: 1, n: 15, all: 20 }); assert(!(await b.ask('beg', { w: 1 })).ok, '手元にある人は、もらえない'); assert((await a.ask('beg', { w: 1 })).ok); assertEqual((await until(() => c.last('share'), 'いちばん多い人へ')).n, 7); assertEqual(b.got.share.length, 0);
    assert(!(await a.ask('beg', { w: 1 })).ok, '続けては頼めない'); assert((await c.ask('give', { w: 1, n: 7 })).ok); assertEqual((await a.ask('take', { w: 1, n: 9, all: 20 })).n, 7); await stat(c, 1, 0, 8); await stat(b, 1, 0, 5); await sleep(50); assertEqual(a.got.clear.length, 0); await stat(a, 1, 0, 7); await until(() => a.last('clear'), '数が合う'); await done(srv, ps);
  });

  await r.test('11 協力：画面を閉じている人がいても、ほかの人は止まらない。もどったら、また数に入る', async () => {
    const srv = await startTestServer({ quietMs: 250 }), ps = await team(srv, ['あか', 'あお']), [a, b] = ps, beat = setInterval(() => a.s.emit('stat', { wave: 0, hp: 4 }), 60);   // あかだけが、ようすを送りつづける
    await a.ask('take', { w: 1, n: 4, all: 8 }); await b.ask('take', { w: 1, n: 4, all: 8 }); assertEqual(roomOf(srv, ps).co.pool, 0); await until(() => roomOf(srv, ps).co.pool === 4, '閉じている人の紙が、山へもどる'); assertEqual(a.got.end.length + a.got.clear.length, 0);
    assertEqual((await a.ask('take', { w: 1, n: 9, all: 8 })).n, 4, 'かわりに切れる'); await stat(a, 1, 0, 8); await until(() => a.last('clear'), '先へ進める'); await a.ask('picked'); await until(() => a.last('wave'), '選ぶのも待たない');
    assert(roomOf(srv, ps).players[1].quiet, '閉じている'); await b.ask('stat', { wave: 1 }); assert(!roomOf(srv, ps).players[1].quiet, 'ようすが届けば、また数に入る');
    const j = await b.ask('join', { code: b.code, id: b.id, key: b.key }); assert(j.ok && j.state.co.n === 2, 'つながったまま、席をたしかめられる'); assertEqual((await b.ask('take', { w: 2, n: 3, all: 6 })).n, 3); await stat(b, 2, 3, 3); await stat(a, 2, 0, 0); await b.ask('take', { w: 2, n: 3, all: 6 }); await sleep(40); assertEqual(a.got.clear.length, 1, 'もどった人の紙は、また数に入る');
    await a.ask('down', { w: 2 }); const e = await until(() => a.last('end'), '立っているのが、閉じている人だけなら、おしまい'); assertEqual(e.why, 'down'); clearInterval(beat); await done(srv, ps);
  });

  await r.test('11 協力：手元の数が合わないままでも、4秒たてば進む（止まったままにしない）', async () => {
    let now = 1e6; const { KamikiriRooms } = require('../kamikiri-room'), R = new KamikiriRooms({ now: () => now }), a = R.create({ name: 'あか' }), b = R.join({ code: a.room.code, name: 'あお' }), rm = a.room; [a.me, b.me].forEach((q, i) => { q.sock = 's' + i; q.ready = true; }); rm.kind = 'coop'; R.begin(rm);
    R.take(rm, a.me, { w: 1, n: 5, all: 5 }); R.stat(rm, a.me, { wave: 1, left: 0, q: 99 }); assertEqual(R.team(rm), null, 'すぐには信じない'); now += 4100; R.stat(rm, a.me, { wave: 1, left: 0, q: 99 }); assert(R.team(rm).clear, '4秒たったら進む');
  });

  await r.test('11 協力：飛んだ線が、自分以外へ届く。こわれた線・たおれた人の線は通らない', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお', 'きい']), [a, b, c] = ps; assert((await a.ask('fly', { s: [1, 2, 3, 4], w: 11, l: 1 })).ok);
    assertEqual(JSON.stringify(await until(() => b.last('fly'), '届く')), JSON.stringify({ id: a.id, s: [1, 2, 3, 4], w: 11, l: 1 })); await until(() => c.last('fly'), 'もう1人へ'); assertEqual(a.got.fly.length, 0);
    for (const s of [undefined, 'x', [], [1, 2, 3], [1, 2, 3, 4, 5], Array(44).fill(1)]) assert(!(await a.ask('fly', { s, w: 11, l: 0 })).ok, 'こわれた線：' + JSON.stringify(s));
    await a.ask('fly', { s: [-5, 9e9, 'x', 4], w: 999, l: 9 }); const g = await until(() => b.got.fly.length === 2 && b.last('fly'), '直して届く'); assertEqual(JSON.stringify([g.s, g.w, g.l]), JSON.stringify([[0, 1000, 0, 4], 80, 3])); await a.ask('down', { w: 1 }); assert(!(await a.ask('fly', { s: [1, 2, 3, 4], w: 11, l: 0 })).ok); await done(srv, ps);
  });

  await r.test('11 協力ボスラッシュ：10体をたおすと全勝で終わる。画面の数とそろっている', async () => {
    const srv = await startTestServer(), ps = await team(srv, ['あか', 'あお'], 'cobo');
    const N = require('../kamikiri-room').TEAM_BOSSES, page = fs.readFileSync(path.join(__dirname, '..', 'public', 'kamikiri', 'index.html'), 'utf8'); assertEqual(N, 10); assert(page.includes('const TEAMB=' + N + ';'), '画面の数とちがう');
    for (let n = 1; n <= N; n++) { for (const p of ps) await p.ask('picked'); await until(() => ps[0].last('wave') && ps[0].last('wave').n === n, n + '体目'); assertEqual(ps[1].got.end.length, 0); await ps[n % 2].ask('hit', { w: n, end: true }); }
    const e = await until(() => ps[1].last('end'), '全勝'); assertEqual(e.why, 'win'); assertEqual(e.n, N); assertEqual(ps[0].got.clear.length, N - 1, '最後は「次へ」が出ない'); await done(srv, ps);
  });

  await r.test('11 協力でない時は協力の頼みが、協力の間は対戦の頼みが、通らない', async () => {
    const srv = await startTestServer(), ps = await party(srv, ['あか', 'あお']); await begin(ps);
    for (const [ev, d] of [['take', { w: 1, n: 1, all: 5 }], ['give', { w: 1, n: 1 }], ['beg', { w: 1 }], ['hit', { w: 1, d: 0.1 }], ['fly', { s: [1, 2, 3, 4] }], ['down', { w: 1 }], ['help', { id: ps[1].id }], ['picked', {}]]) assert(!(await ps[0].ask(ev, d)).ok, '生き残りの間の ' + ev); await done(srv, ps);
    const sv2 = await startTestServer(), qs = await team(sv2, ['あか', 'あお']); for (const [ev, d] of [['cut', { n: 5 }], ['run', { d: 1, u: 0, ms: 1 }], ['goal', { ms: 1 }]]) assert(!(await qs[0].ask(ev, d)).ok, '協力の間の ' + ev); await done(sv2, qs);
  });

  await r.test('12 ボスラッシュの対戦：進んだ所が届き、先に全部たおした人の勝ち。待つ時間はレースより長い', async () => {
    const srv = await startTestServer({ raceTailMs: 80, raceMaxMs: 80, bossTailMs: 420 }), ps = await party(srv, ['あか', 'あお', 'きい']); await ps[0].ask('rule', { kind: 'boss' }); await begin(ps); assertEqual(ps[1].last('go').kind, 'boss');
    await ps[1].ask('run', { d: 2400, u: 0, ms: 0 }); await ps[2].ask('run', { d: 3100, u: 0, ms: 0 }); await until(() => ps[0].last('run'), '進んだ所'); await sleep(160); assertEqual(ps[0].got.end.length, 0, 'レースの長さで終わってはいけない');
    const g = await ps[0].ask('goal', { ms: 150 }); assertEqual(g.rank, 1); await sleep(160); assertEqual(ps[0].got.end.length, 0, 'まだ待つ'); const e = await until(() => ps[1].last('end'), '決着'); assertEqual(e.list.map((q) => q.name).join(), 'あか,きい,あお'); assert(ps[1].last('fin').left > 300, '残り時間：' + ps[1].last('fin').left); await done(srv, ps);
  });

  await r.test('2 見た目（色・帽子・マント）の数が、ほかの人に届く。おかしな数は0になる', async () => {
    const srv = await startTestServer(), a = await phone(srv), b = await phone(srv), q = await a.ask('create', { name: 'あか', bug: 'ruri', c: 201094 }), l = (s) => s.players.map((p) => p.bug + p.c).join();
    const j = await b.ask('join', { code: q.code, name: 'あお', bug: 'tora' }); assertEqual(l(j.state), 'ruri201094,tora0'); await b.ask('bug', { bug: 'goma', c: 1030 }); await until(() => a.last('state') && l(a.last('state')) === 'ruri201094,goma1030', '変えたのが届く');
    for (const c of [-1, 1e7, 1.5, 'x', null, {}, NaN]) { await b.ask('bug', { bug: 'goma', c }); await until(() => l(a.last('state')) === 'ruri201094,goma0', 'おかしな数 ' + c); await b.ask('bug', { bug: 'goma', c: 1030 }); await until(() => l(a.last('state')).endsWith('1030'), 'もどす'); }
    await done(srv, [a, b]);
  });

  await r.test('13 画面は、部品（src/kamikiri/）をつないだ物と同じ', () => {
    const { build, PARTS } = require('../src/kamikiri/build'), page = fs.readFileSync(path.join(__dirname, '..', 'public', 'kamikiri', 'index.html'), 'utf8');
    assert(PARTS.length > 20, '部品が少なすぎる'); assert(build() === page, '部品か画面のどちらかだけが直っている。部品を直して node src/kamikiri/build.js');
  });

  r.finish();
})();
