// tests/kamikiri-rank.js — カミキリ（/kamikiri/）のランキング（本物のサーバー＋メモリの中の DB）
//
// 見ているもの：
//   1 整理券が無い・使い終わった・台がちがう物は、のらない
//   2 名前を付けるまでは、だれの画面にも出ない。付けると、預けてあった分ものる
//   3 1つの台に1人1行・よい方だけ。順位・同じ記録・名前の付けかえ
//   4 うその止め方：たった時間より長い・多すぎる点・早すぎる全部・飛んだ記録と合わないレース。**うまい人の本物の記録は、ことわらない**
//     端末に残っているレースの最速（前にことわった分・整理券が無い分）は、飛んだ記録で確かめて、よい時だけのる
//   5 日替わりの台：となりの日まで・ない日・古い台の掃除
//   6 協力：部屋が決めた数だけを使い、同じ1回は1行にまとまる
//   7 DB に鍵そのものを残さない・名前の決まり・自分で全部消せる・1行消せるのは持ち主だけ・同じ人の2つの名前をまとめる
//   8 おかしな頼みが来ても落ちない・多すぎる頼みは断る
//   9 部屋とつないで：協力が終わると、1人ずつに整理券が届く。対戦では届かない
'use strict';

const http = require('http');
const express = require('express');
const Database = require('better-sqlite3');
const { Server } = require('socket.io');
const { io: connect } = require('socket.io-client');

const { createRunner, assert, assertEqual } = require('./harness');
const { mountKamikiriRank, LIMITS, BOARDS, SPEED } = require('../kamikiri-rank');
const { mountKamikiri } = require('../kamikiri-room');

const MIN = 60 * 1000, DAY = 24 * 60 * MIN;
const T0 = Date.UTC(2026, 11, 24, 3, 0, 0);                 // 2026-12-24 12:00（日本）

// 名前は startTestServer のまま（tools/run-tests.js は、この名前で「実サーバーは単独で回す」と決めている）
function startTestServer(opts) {
  const o = opts || {}, db = new Database(':memory:'), clock = { t: T0 };
  const app = express(); app.use(express.json());
  const S = mountKamikiriRank(app, Object.assign({ db, now: () => clock.t, owner: (req) => req.headers['x-test-owner'] === '1' }, o));
  app.use((e, req, res, next) => { if (res.headersSent) return next(e); return res.status(e.status || 500).json({ ok: false, why: 'body' }); });   // 読めない中身は、server.js と同じく 400
  const srv = http.createServer(app);
  // 部屋を作るには、ログインがいる（その検査は kamikiri.js の13番）ので、つなぐ人は、みんなログインしていることにする
  if (o.room) { srv.io = new Server(srv); srv.io.engine.use((req, res, next) => { req.session = { userId: 7 }; next(); }); srv.room = mountKamikiri(app, srv.io, { times: { countMs: 40, pickMs: 60, pick0Ms: 60, liveMs: 20 }, onTeam: (r) => S.team(r.kind, r) }); }
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const port = srv.address().port, base = 'http://127.0.0.1:' + port + '/kamikiri/api/rank/';
    /** 1台の端末。名前を付けた時にもらった鍵を、次からいっしょに送る */
    const phone = (key, owner) => {
      const p = { key: key || '' };
      p.ask = async (method, url, body, raw) => {
        const h = {}; if (p.key) h['x-kk'] = p.key; if (owner) h['x-test-owner'] = '1'; if (body !== undefined || raw !== undefined) h['content-type'] = 'application/json';
        const r = await fetch(base + url, { method, headers: h, body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body) });
        let j = null; try { j = await r.json(); } catch (e) { /* 返事が JSON でない */ }
        return Object.assign({ status: r.status, cache: r.headers.get('cache-control') }, j);
      };
      /** 1回遊んで出す。sec 秒たったことにする */
      p.play = async (b, res, sec) => { const q = await p.ask('POST', 'run', { b }); assert(q.ok, b + ' の整理券：' + q.why); clock.t += (sec || 300) * 1000; return Object.assign(await p.ask('POST', 'add', Object.assign({ id: q.id, t: (sec || 300) * 1000, bug: 'goma', c: 0 }, res)), { id: q.id }); };
      p.name = async (name, ids) => { const q = await p.ask('POST', 'name', { name, ids }); if (q.ok) p.key = q.key; return q; };
      return p;
    };
    const list = async (b, p) => (p || phone()).ask('GET', 'list?b=' + b);
    resolve({ db, clock, S, phone, list, port, close: () => new Promise((r) => { if (srv.room) srv.room.stop(); if (srv.io) srv.io.close(); srv.close(r); if (srv.closeAllConnections) srv.closeAllConnections(); }) });
  }));
}
/** うそでない飛び方：1回 200 ずつ、間を gap 秒あけて len まで。belt … 止まっている間に運ばれる速さ。go … 1回で進んだことにする長さ（200 より大きいと、うそ） */
function flight(len, gap, belt, go) {
  const r = []; let at = 0.2, d = 0;
  while (d < len) { d += (go || 200) + Math.round((belt || 0) * gap); r.push([+at.toFixed(2), +(at + 200 / SPEED).toFixed(2), d, 0.5]); at += 200 / SPEED + gap; }
  return { gh: r, t: Math.round(r[r.length - 1][1] * 1000) };
}
const names = (l) => l.rows.map((r) => r.p + r.names.join('＋') + r.v).join();
const until = async (fn, what, ms) => { const end = Date.now() + (ms || 2500); for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error('待ちきれない：' + what); await new Promise((r) => setTimeout(r, 10)); } };

(async () => {
  const r = createRunner('カミキリのランキング');

  await r.test('1 整理券が無い・使い終わった物は、のらない。台は整理券に書いてある方で決まる', async () => {
    const s = await startTestServer(), a = s.phone(); await a.name('あか');
    for (const id of [undefined, '', 'x', 'a'.repeat(32), { a: 1 }, "' OR 1=1 --"]) assertEqual((await a.ask('POST', 'add', { id, v: 100, t: 1000 })).status, 404, String(id));
    const q = await a.play('normal', { v: 5000, w: 7, b: 'hard' }); assert(q.ok && q.best && q.first, JSON.stringify(q)); assertEqual(q.b, 'normal', '台');
    const again = await a.ask('POST', 'add', { id: q.id, v: 9e5, t: 300000 }); assert(again.ok && again.again, 'もう一度送った時は、いまの記録を返す'); assertEqual(again.v, 5000, '2回目の数は使わない');
    assertEqual((await s.phone().ask('POST', 'add', { id: q.id, v: 1, t: 1000 })).why, 'used', 'ほかの人は使えない');
    assertEqual(names(await s.list('normal')), '1あか5000'); assertEqual((await s.list('hard')).rows.length, 0);
    const old = await a.ask('POST', 'run', { b: 'easy' }); s.clock.t += LIMITS.runMs + 1; assertEqual((await a.ask('POST', 'add', { id: old.id, v: 10, t: 1000 })).status, 404, '14日をすぎた整理券');
    await s.close();
  });

  await r.test('2 名前を付けるまでは、だれの画面にも出ない。入れる順位だけ分かって、付けたらのる', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone(); await a.name('あか'); await a.play('normal', { v: 5000 });
    const q = await b.play('normal', { v: 3000 }); assert(q.ok && q.anon, '名前なし'); assertEqual(q.place + '/' + q.all, '2/2', '入れる順位'); assertEqual(names(await s.list('normal')), '1あか5000', 'まだ出ない');
    const h = await b.play('hard', { v: 700, bug: 'ruri', c: 101094 }), n = await b.name('あお', [q.id, h.id, 'x', null, q.id]); assert(/^[0-9a-f]{32}$/.test(n.key), '鍵'); assertEqual(n.put.length, 2, '預けてあった2つがのる（同じ物は1回）');
    assertEqual(names(await s.list('normal')), '1あか5000,2あお3000'); const l = await s.list('hard', b); assertEqual(names(l), '1あお700'); assertEqual(l.rows[0].bug + l.rows[0].c + l.rows[0].me, 'ruri101094true', '虫と見た目の数と「自分」の印'); assertEqual((await s.list('hard', a)).rows[0].me, false, 'ほかの人には、印を付けない');
    assertEqual(l.cache, 'no-store'); assert(!JSON.stringify(l).includes(b.key), '返事に鍵が入っている');
    await s.close();
  });

  await r.test('3 1つの台に1人1行・よい方だけ。同じ記録は同じ順位。名前を変えると、全部の台で変わる', async () => {
    const s = await startTestServer(), [a, b, c] = [s.phone(), s.phone(), s.phone()]; await a.name('あか'); await b.name('あお'); await c.name('きい');
    await a.play('rush', { v: 9 }, 400); await b.play('rush', { v: 9 }, 300); await c.play('rush', { v: 4 }, 100); assertEqual(names(await s.list('rush')), '1あお9,2あか9,3きい4', '全勝した人は、速い順。途中までの人は、その下');
    const w = await a.play('rush', { v: 8 }, 100); assert(w.ok && !w.best, '悪い記録で上書きしない'); assertEqual(w.place, 2); const x = await a.play('rush', { v: 9 }, 200); assert(x.best && !x.first); assertEqual(x.place + '/' + x.all, '1/3', '人数はふえない');
    await a.play('normal', { v: 100 }); await b.play('normal', { v: 100 }); await c.play('normal', { v: 100 }, 400); assertEqual((await s.list('normal')).rows.map((q) => q.p).join(), '1,1,3', '点も時間も同じなら、同じ順位');
    await a.name('みどり'); assertEqual(names(await s.list('rush')).split(',')[0], '1みどり9'); assertEqual((await s.list('normal')).rows.filter((q) => q.names[0] === 'みどり').length, 1); assertEqual((await s.list('rush', a)).me.p, 1); assertEqual((await s.list('ultra', a)).me, null, '遊んでいない台');
    await s.close();
  });

  await r.test('3 見えるのは上から100人。外にいる人にも、自分の順位は分かる', async () => {
    const s = await startTestServer(); let z; for (let i = 0; i < 103; i++) { z = s.phone(); await z.name('ひと' + i); await z.play('easy', { v: 1000 - i }, 60); }
    const l = await s.list('easy', z); assertEqual(l.rows.length, 100); assertEqual(l.all, 103); assertEqual(l.me.p, 103); assertEqual(l.me.names[0], 'ひと102'); assert(!l.rows.some((q) => q.me)); await s.close();
  });

  await r.test('4 うその止め方：たった時間より長い・多すぎる点・早すぎる全部', async () => {
    const s = await startTestServer(), a = s.phone(); await a.name('あか');
    const go = async (b, res, el) => { const q = await a.ask('POST', 'run', { b }); s.clock.t += el * 1000; return a.ask('POST', 'add', Object.assign({ id: q.id }, res)); };
    assertEqual((await go('rush', { v: 9, t: 300000 }, 200)).why, 'odd', '200秒しかたっていないのに、300秒遊んだ');
    assert((await go('rush', { v: 9, t: 300000 }, 290)).ok, '整理券が少し遅れて届いた分は、ゆるす');
    assertEqual((await go('rush', { v: 9, t: 15000 }, 40)).why, 'odd', '15秒で全勝'); assertEqual((await go('rush', { v: 10, t: 300000 }, 400)).why, 'odd', '10体'); assert((await go('storm', { v: 1000, t: 60000 }, 70)).ok); assertEqual((await go('storm', { v: 1001, t: 60000 }, 70)).why, 'odd'); assertEqual((await go('kami', { v: 1000, t: 10000 }, 70)).why, 'odd', '10秒で神を切った');
    assertEqual((await go('normal', { v: 99999999, t: 300000 }, 400)).why, 'odd', '点が多すぎる'); assertEqual((await go('normal', { v: 5000, t: 10 }, 400)).ok, true, 'はじまってすぐの点は通る');
    for (const v of [-1, 'x', '', null, undefined, 1e15, {}, [], [5], true]) assertEqual((await go('hless', { v, t: 60000 }, 70)).why, 'odd', 'v=' + String(v)); for (const t of [0, -5, 'x', undefined, 1e12]) assertEqual((await go('hless', { v: 5, t }, 70)).why, 'odd', 't=' + String(t));
    assertEqual((await s.list('normal')).rows.length, 1); await s.close();
  });

  await r.test('4 レース：速い順。飛んだ記録が、タイム・ゴール・飛べる速さと合わない物は、のらない', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone(); await a.name('あか'); await b.name('あお'); const F = flight(14000, 0.35), G = flight(14000, 0.2), sec = (f) => Math.ceil(f.t / 1000);
    assert((await a.play('race1', F, sec(F))).ok); const q = await b.play('race1', Object.assign({ v: 999 }, G), sec(G)); assert(q.ok); assertEqual(q.v, 0, 'レースに点は無い'); assertEqual((await s.list('race1')).rows.map((z) => z.p + z.names[0] + z.gh).join(), '1あおtrue,2あかtrue');
    const id = (await s.list('race1')).rows[0].id, g = await s.phone().ask('GET', 'ghost?id=' + id); assert(g.ok); assertEqual(g.t, G.t); assertEqual(g.r.length, G.gh.length); assertEqual(g.name + g.b, 'あおrace1');
    const bad = (o, why, el) => a.play('race1', Object.assign({}, G, o), el || sec(G)).then((z) => assertEqual(z.why, 'odd', why));
    await bad({ gh: undefined }, '記録なし'); await bad(flight(12000, 0.25), 'ゴールの手前で終わっている'); await bad({ gh: G.gh.slice(0, 40) }, '途中まで'); await bad({ t: G.t - 2000 }, 'タイムだけ2秒速い'); await bad({ gh: G.gh.map((z, i) => (i < 9 ? z : [z[0], z[1], z[2] + 900, z[3]])) }, '途中でわざと先へ'); await bad({ gh: G.gh.map((z) => [z[0], z[1], 'x', z[3]]) }, '字がまざる'); await bad({ gh: G.gh.map((z) => [z[0] / 3, z[1] / 3, z[2], z[3]]), t: Math.round(G.t / 3) }, '3倍の速さ');
    await bad(flight(14000, 0.0001, 0, 500), '1回ごとのゆるみを、全部ごまかしに使った', 9); await bad({ gh: Array(2000).fill([1, 1, 1, 0.5]) }, '長すぎる');
    { const K = flight(20000, 0.6, 330), L = flight(14000, 0.6, 330), M = flight(20000, 0.6, 900); assert((await a.play('race4', K, sec(K))).ok, 'ベルトで運ばれた分は、ゆるす'); assertEqual((await a.play('race1', L, sec(L))).why, 'odd', 'ベルトの無いコースでは、だめ'); assertEqual((await a.play('race4', M, sec(M))).why, 'odd', 'ベルトより速く運ばれた'); const N = flight(32000, 0.3); assert((await a.play('race5', N, sec(N))).ok, '高速道路'); }
    for (const k of ['0', '999', 'x', '', '1e99']) assertEqual((await a.ask('GET', 'ghost?id=' + k)).status, 404, 'ghost ' + k); await s.close();
  });

  // 2026-12-25：レースの線を「自動プレイヤーより少し速い所」に引いていて、工作室の 5.60秒と 5.76秒（どちらも本物）をことわっていた
  await r.test('4 うまい人の本物の記録を、ことわらない：どのコースも、着いたコマで次を飛び続けたタイムまで通る', async () => {
    const s = await startTestServer(), a = s.phone(); await a.name('あか');
    const pro = (len, end) => { const n = Math.ceil(len / 260), hop = 260 / SPEED, gap = (end - n * hop) / (n - 1), r = []; assert(gap >= 0, 'この速さは出せない'); for (let i = 0; i < n; i++) { const at = i * (hop + gap); r.push([+at.toFixed(2), +(at + hop).toFixed(2), (i + 1) * 260, 0.5]); } return { gh: r, t: Math.round(end * 1000) }; };
    for (const end of [5.76, 5.6, 5.3, 5.0]) { const q = await a.play('race1', pro(14000, end), 9); assert(q.ok && q.best, '工作室 ' + end + '秒：' + q.why); assertEqual(q.t, Math.round(end * 1000)); }
    for (const [b, D] of Object.entries(BOARDS)) if (D.len) { const x = b + (D.day ? ':20261224' : ''), n = Math.ceil(D.len / 260), f = pro(D.len, n * 260 / SPEED + (n - 1) / 60); const q = await a.play(x, f, 30); assert(q.ok && (q.best || b === 'race1'), x + ' ' + f.t + 'ミリ秒：' + q.why); assertEqual((await a.ask('POST', 'old', Object.assign({ b: x }, f))).ok, true, x + '（端末に残っている分として）'); }
    { const tiny = Array.from({ length: 500 }, (_, i) => [i / 500, i / 500, (i + 1) * 29, 0.5]), g = await a.play('race1', { gh: tiny, t: 1000 }, 9); assertEqual(g.why, 'odd', '休まず飛び続けても、4.83秒はかかる（小さなずれを500回ためて、1秒でゴール）'); }
    const slow = (len, rest, belt) => { const f = flight(len - 300, 0.3, belt); return { gh: f.gh, t: f.t + rest * 1000 }; }; assert((await a.play('race4', slow(20000, 1.2, 330), 90)).ok !== false, 'ベルトに乗ったまま、ゴールした人'); assertEqual((await a.play('race1', slow(14000, 1.2), 90)).why, 'odd', 'ベルトの無いコースで、止まったままゴール'); { const f = flight(14000, 0.2); assertEqual((await a.play('race1', { gh: f.gh, t: f.t + 1500 }, 90)).why, 'odd', 'ゴールしてから、1.5秒もたったタイム'); }
    for (const [b, v, t] of [['rush', 9, 60000], ['storm', 1000, 20000], ['kami', 1000, 30000], ['normal', 3000000, 200000], ['ultra', 90000000, 200000], ['hless', 900000000, 400000]]) assert((await a.play(b, { v, t }, 400)).ok, b + ' のとても強い人');
    await s.close();
  });

  await r.test('4 端末に残っているレースの最速：飛んだ記録がある時だけ・いまの記録よりよい時だけ、のせる（前にことわった分・ランキングができる前の分）', async () => {
    const s = await startTestServer(), a = s.phone(), F = flight(18000, 0.3), old = (o) => a.ask('POST', 'old', Object.assign({ b: 'race2', bug: 'ruri', c: 101 }, F, o)); assertEqual((await old()).why, 'shape', '名前がまだの人'); await a.name('あか');
    assertEqual((await old({ gh: undefined })).why, 'odd', '飛んだ記録なし'); assertEqual((await old({ t: F.t - 3000 })).why, 'odd', 'タイムが合わない'); for (const b of ['normal', 'daily:20261224', 'race0', 'coop', 'x', null]) assertEqual((await old({ b })).why, 'shape', String(b));
    const q = await old(); assert(q.ok && q.first && q.best && q.place === 1, JSON.stringify(q)); const l = await s.list('race2'); assertEqual(l.rows[0].w + l.rows[0].bug + l.rows[0].c + l.rows[0].gh, '1ruri101true', '整理券なしのしるし・虫と見た目・飛んだ記録');
    const same = await old(); assert(same.ok && !same.best, '同じ物をもう一度送っても、何も変わらない'); const worse = await old(flight(18000, 0.4)); assert(worse.ok && !worse.best && worse.t === F.t, 'おそい物では、上書きしない'); assertEqual((await s.list('race2')).rows.length, 1);
    const G = flight(18000, 0.01), up = await old(G); assert(up.ok && up.best && up.t === G.t, '速い物なら、置きかわる：' + up.why); await a.play('race2', flight(18000, 0.2), 60); assertEqual((await s.list('race2')).rows[0].t, G.t); assert((await a.play('race2', flight(18000, 0), 60)).best); assertEqual((await s.list('race2')).rows[0].w, 0, '整理券のある記録になれば、しるしは消える');
    const day = async (k) => { const z = await a.ask('POST', 'old', Object.assign({ b: 'race0:' + k }, flight(16000, 0.1))); return z.ok ? 'ok' : z.why; }; assertEqual([await day(20261224), await day(20261223), await day(20261217), await day(20261216), await day(20261226)].join(), 'ok,ok,ok,day,day', '日替わりのコースは、7日前の分まで'); await s.close();
  });

  await r.test('5 日替わり：きょうと、となりの日だけ始められる。日ごとに別の台で、60日で消える', async () => {
    const s = await startTestServer(), a = s.phone(); await a.name('あか'); for (const [b, ok] of [['daily:20261224', 1], ['daily:20261223', 1], ['daily:20261225', 1], ['daily:20261222', 0], ['daily:20261226', 0], ['race0:20261224', 1], ['race0:20270101', 0]]) assertEqual((await a.ask('POST', 'run', { b })).ok, !!ok, b);
    for (const b of ['daily', 'normal:20261224', 'daily:20260231', 'daily:2026122', 'toString', 'constructor', '__proto__', 'coop', 'cobo', '', null, {}, 'race6']) assertEqual((await a.ask('POST', 'run', { b })).status, 400, String(b));
    for (const b of ['daily:20260231', 'daily:20261301', 'daily', 'normal:20261224']) assertEqual((await s.list(b)).status, 400, '見る方も：' + b);
    await a.play('daily:20261224', { v: 100 }); s.clock.t = T0 + DAY; await a.play('daily:20261225', { v: 50 }); assertEqual(names(await s.list('daily:20261224')) + '|' + names(await s.list('daily:20261225')), '1あか100|1あか50');
    s.clock.t = T0 + 60 * DAY; s.S.purge(); assertEqual((await s.list('daily:20261224')).rows.length, 0, '60日をすぎた台'); assertEqual((await s.list('daily:20261225')).rows.length, 1, 'まだの台'); await s.close();
  });

  await r.test('5 今週のお題：月曜日の日付で呼ぶ。その週だけ始められて、日替わりより長く残る', async () => {
    const s = await startTestServer(), a = s.phone(); await a.name('あか'); const go = async (b) => { const q = await a.ask('POST', 'run', { b }); return q.status + (q.why || ''); };
    for (const b of ['week', 'week:20261222', 'week:20261227', 'week:20261214', 'week:20261301', 'week:x']) { assertEqual((await a.ask('POST', 'run', { b })).status, 400, b); assertEqual((await s.list(b)).status, 400, '見る方も：' + b); }
    assertEqual(await go('week:20261221'), '200', '今週'); assert(/day$/.test(await go('week:20261228')), 'まだ来ない週'); await a.play('week:20261221', { v: 900, w: 7 }); assertEqual(names(await s.list('week:20261221')), '1あか900');
    s.clock.t = T0 + 3 * DAY; assertEqual(await go('week:20261228'), '200', '日曜日（時差の分）'); s.clock.t = T0 + 4 * DAY; assertEqual(await go('week:20261221'), '200', 'つぎの月曜日（時差の分）'); s.clock.t = T0 + 5 * DAY; assert(/day$/.test(await go('week:20261221')), '終わった週');
    s.clock.t = T0 + 100 * DAY; s.S.purge(); assertEqual((await s.list('week:20261221')).rows.length, 1, '100日たっても残る'); s.clock.t = T0 + 401 * DAY; s.S.purge(); assertEqual((await s.list('week:20261221')).rows.length, 0, '400日をすぎた台'); await s.close();
  });

  await r.test('6 協力：部屋が決めた数だけを使う。同じ1回は1行にまとまり、名前を付けた人だけが出る', async () => {
    const s = await startTestServer(), [a, b, c, d] = [s.phone(), s.phone(), s.phone(), s.phone()]; await a.name('あか'); await b.name('あお'); await d.name('きい');
    const T = s.S.team('coop', { v: 1200345, t: 600000, w: 12, n: 3 }); assertEqual(T.length, 3, '人数分'); const x = await a.ask('POST', 'add', { id: T[0], v: 9e9, t: 1, bug: 'tora' }); assertEqual(x.v + '/' + x.t, '1200345/600000', '端末の数は聞かない');
    await b.ask('POST', 'add', { id: T[1] }); assert((await c.ask('POST', 'add', { id: T[2] })).anon, '名前なしの人'); const l = await s.list('coop', b); assertEqual(names(l), '1あか＋あお1200345'); assertEqual(l.rows[0].n + '人' + l.rows[0].me + l.all, '3人true1'); assertEqual(l.me.names.join(), 'あか,あお');
    const U = s.S.team('coop', { v: 1500000, t: 1, w: 15, n: 2 }); await d.ask('POST', 'add', { id: U[0] }); s.clock.t += 50; await a.ask('POST', 'add', { id: U[1] }); assertEqual(names(await s.list('coop')), '1きい＋あか1500000,2あお1200345', 'よくなった人だけ、上の行へうつる'); assertEqual((await s.list('coop', b)).me.p, 2);
    assertEqual((await b.ask('POST', 'add', { id: T[1] })).again, true); assertEqual(s.S.team('duel', { v: 1, t: 1, n: 2 }).length, 0, '協力でない台'); for (let i = 0; i < 102; i++) { const z = s.phone(); await z.name('く' + i); await z.ask('POST', 'add', { id: s.S.team('cobo', { v: 3, t: 1000 + i, n: 2 })[0] }); } assertEqual((await s.list('cobo')).rows.length, 100, '協力も、上から100組'); assertEqual(s.S.team('coop', { v: -1, t: 1, n: 2 }).length, 0); await s.close();
  });

  await r.test('7 DB に鍵そのものを残さない。名前の決まり。自分で全部消せる', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone(); await a.name('あか'); await b.name('あお'); await a.play('normal', { v: 10 }); await a.play('hard', { v: 10 }); await b.play('normal', { v: 5 });
    const all = ['kamikiri_rank_who', 'kamikiri_rank', 'kamikiri_rank_run'].map((t) => JSON.stringify(s.db.prepare('SELECT * FROM ' + t).all())).join(); assert(!all.includes(a.key) && all.includes('あか'), '鍵が残っている');
    for (const [n, ok] of [['うんこ', 0], ['', 0], ['   ', 0], ['123456789', 0], ['１２３４５６７８', 1], ['<b>x</b>', 1]]) assertEqual((await s.phone().name(n)).ok, !!ok, n); for (const n of [null, undefined, {}, [], 5, 'あ'.repeat(9999)]) assert((await s.phone().ask('POST', 'name', { name: n })).status < 500, '落ちる：' + String(n).slice(0, 9));
    assertEqual((await s.phone('f'.repeat(32)).ask('DELETE', 'me')).ok, true, '知らない鍵では、何も起きない'); assertEqual((await s.list('normal')).rows.length, 2); await a.ask('DELETE', 'me'); assertEqual(names(await s.list('normal')) + '|' + names(await s.list('hard')), '1あお5|', '自分の分だけ消える'); assertEqual((await s.list('normal', a)).name, '', '名前も消える'); await s.close();
  });

  await r.test('7 1行消せるのは持ち主だけ。ほかの人には、消す印も返さない', async () => {
    const s = await startTestServer(), a = s.phone(), o = s.phone('', true); await a.name('あか'); await a.play('normal', { v: 10 }); const l = await s.list('normal'); assertEqual(l.owner, undefined); const id = l.rows[0].id;
    assertEqual((await a.ask('DELETE', 'row?id=' + id)).status, 403, '自分の行でも、この道からは消せない'); assertEqual((await s.list('normal')).rows.length, 1); assertEqual((await s.list('normal', o)).owner, true); assertEqual((await o.ask('DELETE', 'row?id=' + id)).ok, true); assertEqual((await s.list('normal')).rows.length, 0); assertEqual((await o.ask('DELETE', 'row?id=x')).ok, false); await s.close();
  });

  await r.test('7 同じ人の2つの名前を、1つにまとめる（ログインして、PC とスマホが合わさった時）。台ごとに、よい方だけが残る', async () => {
    const s = await startTestServer(), pc = s.phone(), sp = s.phone(), c = s.phone(); await pc.name('くま'); await sp.name('スマホ'); await c.name('ねこ');
    await pc.play('normal', { v: 5000 }); await sp.play('normal', { v: 7000 }); await c.play('normal', { v: 6000 }); await pc.play('hard', { v: 900 }); await sp.play('hard', { v: 100 }); await sp.play('easy', { v: 30 });
    const key = sp.key; for (const bad of [undefined, null, 'x', key.toUpperCase(), { a: 1 }, 'f'.repeat(32), pc.key]) { const q = await pc.ask('POST', 'join', { b: bad }); assert(q.ok && !q.n, 'まとまってしまう：' + String(bad)); }
    assertEqual((await s.phone().ask('POST', 'join', { b: key })).status, 400, '自分の鍵が無い人'); assertEqual((await s.phone('e'.repeat(32)).ask('POST', 'join', { b: key })).status, 400, '知らない鍵の人'); assertEqual(names(await s.list('normal')), '1スマホ7000,2ねこ6000,3くま5000', 'まだ、そのまま');
    const j = await pc.ask('POST', 'join', { b: key }); assert(j.ok && j.n === 2 && j.name === 'くま', JSON.stringify(j));
    assertEqual(names(await s.list('normal')), '1くま7000,2ねこ6000', 'よい方が残る'); assertEqual(names(await s.list('hard')), '1くま900', '自分の方がよい台は、そのまま'); assertEqual(names(await s.list('easy')), '1くま30', '片方だけにある台');
    assertEqual((await s.list('normal', pc)).me.v, 7000, '自分の行'); assertEqual((await s.list('normal', sp)).name, '', '前の鍵は、もう使えない'); assertEqual(s.db.prepare('SELECT COUNT(*) AS n FROM kamikiri_rank_who').get().n, 2, '名前の行も片づく');
    const again = await pc.ask('POST', 'join', { b: key }); assert(again.ok && again.n === 0, '2回目は何も起きない'); await s.close();
  });

  await r.test('8 おかしな頼みが来ても落ちない。多すぎる頼みは断る', async () => {
    const s = await startTestServer({ limits: { run: 3, add: 60, name: 60 } }), a = s.phone();
    for (const url of ['run', 'add', 'name']) for (const raw of ['', '[]', '"x"', 'null', '5', '{"id":{"a":1},"b":[1],"name":{},"ids":{"length":9}}']) { const q = await a.ask('POST', url, undefined, raw); assert(q.status >= 400 && q.status < 600 && q.status !== 500, url + ' ' + raw + ' → ' + q.status); }
    for (const b of ['', 'x', '%00', 'a'.repeat(3000), 'normal&b=hard']) assert((await a.ask('GET', 'list?b=' + b)).status < 500, 'list ' + b.slice(0, 9)); assertEqual((await a.ask('POST', 'run', { b: 'normal' })).status, 429, '数えすぎ'); s.clock.t += LIMITS.windowMs + 1; assertEqual((await a.ask('POST', 'run', { b: 'normal' })).status, 200, '時間がたてば、また通る');
    const t = await startTestServer({ limits: { who: 2, runs: 3 } }); assert((await t.phone().name('あ1')).ok && (await t.phone().name('あ2')).ok); assertEqual((await t.phone().name('あ3')).why, 'busy', '人数の上限'); for (let i = 0; i < 6; i++) { await t.phone().ask('POST', 'run', { b: 'easy' }); t.clock.t += 10; } assertEqual(t.db.prepare('SELECT COUNT(*) AS n FROM kamikiri_rank_run').get().n, 3, '整理券は、古い順に消える');
    await s.close(); await t.close();
  });

  await r.test('8 台の決まりが、ゲームのモードとそろっている', async () => {
    assertEqual(Object.keys(BOARDS).sort().join(), 'cobo,coop,daily,easy,endless,hard,hless,kami,normal,race0,race1,race2,race3,race4,race5,rush,storm,ultra,week');
  });

  await r.test('9 部屋とつないで：協力が終わると、1人ずつに整理券が届いて、のせられる。対戦では届かない', async () => {
    const s = await startTestServer({ room: true, now: undefined }), P = [];
    for (const n of ['あか', 'あお']) { const k = connect('http://127.0.0.1:' + s.port + '/kamikiri', { transports: ['websocket'], forceNew: true }), p = { k, end: null, rank: null, wave: 0 }; k.on('end', (d) => { p.end = d; }); k.on('rank', (d) => { p.rank = d; }); k.on('wave', (d) => { p.wave = d.n; }); k.on('go', () => { p.go = true; }); p.ask = (e, d) => new Promise((z) => k.emit(e, d || {}, z)); await new Promise((z) => k.on('connect', z)); P.push(p); p.n = n; }
    const [a, b] = P, room = await a.ask('create', { name: 'あか', bug: 'goma' }); await b.ask('join', { code: room.code, name: 'あお', bug: 'ruri' });
    const play = async (kind) => { P.forEach((p) => { p.end = p.rank = p.go = null; }); await a.ask('rule', { kind }); await a.ask('ready', { on: true }); await b.ask('ready', { on: true }); await until(() => a.go && b.go, kind + ' のはじまり'); };
    await play('coop'); await a.ask('stat', { k: 30, wave: 1, left: 0, q: 0, hp: 4 }); await b.ask('stat', { k: 12, wave: 1, left: 0, q: 0, hp: 4 }); await a.ask('down', { w: 1 }); await b.ask('down', { w: 1 }); await until(() => a.rank && b.rank, '整理券'); assert(a.rank.id !== b.rank.id, '1人ずつちがう'); assertEqual(a.rank.b, 'coop'); assert(a.end, '「おしまい」が先'); assertEqual(Object.keys(a.end).sort().join(), 'list,n,why', 'みんなに配る方に、よけいな物（整理券）が入っていない');
    const x = s.phone(); await x.name('そら'); const q = await x.ask('POST', 'add', { id: a.rank.id, bug: 'goma' }); assertEqual(q.v, 100042, '1枚目・2人で42枚'); assertEqual((await s.list('coop')).rows[0].n, 2);
    await play('cobo'); await until(() => a.wave === 1 || a.end, '1体目'); await a.ask('hit', { w: 1, d: 1, end: true }); await until(() => a.wave === 2, '2体目', 4000); await a.ask('down', { w: 2 }); await b.ask('down', { w: 2 }); await until(() => a.rank, '協力ボスラッシュの整理券'); assertEqual((await x.ask('POST', 'add', { id: a.rank.id })).v, 1, 'たおしたのは1体');
    await play('duel'); await a.ask('out'); await until(() => b.end, '対戦の決着'); await new Promise((z) => setTimeout(z, 80)); assertEqual(a.rank, null, '対戦では届かない'); P.forEach((p) => p.k.close()); await s.close();
  });

  r.finish();
})();
