// tests/play-count.js — 箱のゲームが遊ばれた数（サーバー play-count.js・画面 public/js/box-count.js・見る所 /kanri。v3.1 段階1）
//
//   サーバー：1 足す・形のちがう物は捨てる  2 日本の日付で分ける・「また来た」は初めて遊んだ日の所に入る  3 だれかが分かる物を残さない
//            4 くまくんの分は数えない・多すぎる頼みは断る  5 /kanri の字（人数が足りない時・線にとどいた時）
//   画面　　：6 初めて→2回目→別の日。どれも1台で1回だけ  7 前からの人・続きから・覚えておけない端末・電波なし・「この端末は数えない」
//            8 「どうだった？」は1回だけ。負けた直後・遊んでいる間・3回より前には出ない  9 送る物が、サーバーの受け取る形と合っている
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), express = require('express'), Database = require('better-sqlite3'), { JSDOM } = require('jsdom');
const { createRunner, assert, assertEqual } = require('./harness');
const { mountPlayCount, createPlayCount, playHtml, KINDS, LIMITS, LINE } = require('../play-count');
const CODE = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'box-count.js'), 'utf8');
const DAY = 24 * 3600 * 1000, NOON = Date.UTC(2027, 0, 20, 3);      // 日本の 2027-01-20 12:00

// 名前は startTestServer のまま（tools/run-tests.js は、この名前で「実サーバーは単独で回す」と決めている）
function startTestServer(opts) {
  const db = new Database(':memory:'), clock = { t: NOON }, app = express(); app.use(express.json());
  app.use((req, res, next) => { req.session = req.headers['x-user'] ? { userId: Number(req.headers['x-user']) } : {}; next(); });
  const store = mountPlayCount(app, Object.assign({ db, now: () => clock.t, skip: (req) => req.session.userId === 1 }, opts || {})), srv = http.createServer(app);
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ db, clock, store, close: () => new Promise((r) => srv.close(r)),
    send: async (id, body, h) => { const r = await fetch('http://127.0.0.1:' + srv.address().port + '/box/api/count/' + id, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, h || {}), body: typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, text: await r.text(), cookie: r.headers.get('set-cookie') }; } })));
}
const sum = (s, a, b) => s.read(a || '2027-01-01', b || '2027-12-31').kamikiri || {};

/** 端末を1台作る。open() が「ゲームのページを開く」。次の日にする時は clock.t を進める */
function phone(o) {
  o = o || {};
  const box = Object.assign({}, o.save), clock = o.clock || { t: NOON }, sent = [], P = { box, clock, sent, online: true, fail: false };
  P.open = async () => {
    const w = new JSDOM('<!doctype html><html><head></head><body><div id="h"></div></body></html>', { runScripts: 'outside-only', url: 'https://x.test/kamikiri/', pretendToBeVisual: true }).window;
    w.eval('Date.now = function(){ return window.__t(); }'); w.__t = () => clock.t;
    Object.defineProperty(w, 'localStorage', { value: o.noStore ? { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } : { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } } });
    Object.defineProperty(w.navigator, 'onLine', { get: () => P.online });
    w.Blob = function (a) { this.s = a.join(''); };
    w.navigator.sendBeacon = (u, b) => { sent.push([u, JSON.parse(b.s)]); return true; };
    w.fetch = (u, q) => { if (P.fail) return Promise.reject(new Error('no')); sent.push([u, JSON.parse(q.body)]); return Promise.resolve({ status: 204, ok: true }); };
    Object.defineProperty(w.document, 'currentScript', { value: { getAttribute: (k) => ({ 'data-game': 'kamikiri', 'data-save': 'kamikiri.meta' })[k] || null }, configurable: true });
    w.eval(CODE); P.w = w; P.C = w.BoxCount; P.host = w.document.getElementById('h');
    return P;
  };
  P.leave = () => { P.w.dispatchEvent(new P.w.Event('pagehide')); };
  /** これまでに送った物（何を・前からの人か・何日前・値）。読んだら空にする */
  P.took = () => { const L = sent.splice(0).flatMap((x) => x[1].l); return L; };
  P.kinds = () => P.took().map((e) => e[0] + (e[1] ? '*' : '') + (e[2] ? '-' + e[2] : '') + (KINDS[e[0]] ? ':' + e[3] : '')).join(' ');
  P.play = (step) => { P.C.start(); P.C.end(step); };
  return P;
}

(async () => {
  const r = createRunner('箱のゲームが遊ばれた数');

  await r.test('1 送られた分だけ足す。知らないゲーム・形のちがう物は足さない。返事は中身なし', async () => {
    const s = await startTestServer(), a = await s.send('kamikiri', { l: [['first', 0, 0, 0], ['end', 0, 0, 3], ['end', 0, 0, 3], ['start', 1, 0, 2]] });
    assertEqual(a.status + a.text, '204', '返事'); let d = sum(s.store); assertEqual(d.end[3], 2, '終わった所'); assertEqual(d.firstN.join(), '1,0', '初めて'); assertEqual(d.startN.join(), '0,1', '前からの人は、べつの所');
    for (const l of [[['bad', 0, 0, 0]], [['end', 0, 0, 11]], [['end', 0, 0, -1]], [['end', 0, 0, 1.5]], [['end', 2, 0, 1]], [['back', 0, 32, 0]], [['back', 0, -1, 0]], [['toString', 0, 0, 0]], ['end'], 'end', { 0: 1 }, null]) await s.send('kamikiri', { l });
    await s.send('kamikiri', '{"l":'); await s.send('kamikiri', '[]');
    d = sum(s.store); assertEqual(d.end.reduce((x, y) => x + y), 2, 'おかしな物を足した：' + JSON.stringify(d)); assert(!d.backN, 'さかのぼりすぎ');
    for (const id of ['nai', 'js', 'img', '..%2Fx', 'KAMIKIRI', 'a']) assertEqual((await s.send(id, { l: [['open', 0, 0, 0]] })).status, 404, id);
    assertEqual(Object.keys(s.store.read('2027-01-01', '2027-12-31')).join(), 'kamikiri', 'ほかのゲームの行ができた');
    await s.send('kamikiri', { l: Array(100).fill(['open', 0, 0, 0]) }); assertEqual(sum(s.store).openN[0], LIMITS.list, '1回に送れる数'); await s.close();
  });
  await r.test('2 日本の日付で分ける。「別の日にまた来た」は、その人が初めて遊んだ日の所に入る', async () => {
    const s = await startTestServer(); s.clock.t = Date.UTC(2027, 0, 20, 14, 59); await s.send('kamikiri', { l: [['first', 0, 0, 0]] });
    s.clock.t += 2 * 60000; await s.send('kamikiri', { l: [['first', 0, 0, 0]] });                       // 日本では、もう 21日
    assertEqual(sum(s.store, '2027-01-20', '2027-01-20').firstN[0] + ',' + sum(s.store, '2027-01-21', '2027-01-21').firstN[0], '1,1', '夜の0時で分かれる');
    s.clock.t += 3 * DAY; await s.send('kamikiri', { l: [['back', 0, 3, 0]] }); assertEqual(sum(s.store, '2027-01-21', '2027-01-21').backN[0], 1, '24日に来た人は、21日の所');
    assert(!sum(s.store, '2027-01-22', '2027-01-31').backN, '来た日の所に入れた'); await s.close();
  });
  await r.test('3 だれかが分かる物を、残さない・返さない（cookie・IP・打った文字）', async () => {
    const s = await startTestServer(), a = await s.send('kamikiri', { l: [['open', 0, 0, 0, 'くまくん']], name: 'くまくん' }, { 'x-forwarded-for': '9.8.7.6', cookie: 'box_id=' + 'a'.repeat(32) });
    assertEqual(a.cookie, null, 'cookie を出した'); const all = JSON.stringify(s.db.prepare('SELECT * FROM play_counts').all());
    assert(!/くま|9\.8|127\.0|aaaa/.test(all), all); assertEqual(s.db.prepare('PRAGMA table_info(play_counts)').all().map((c) => c.name).join(), 'day,game,kind,old,v,n', '置く欄'); await s.close();
  });
  await r.test('4 くまくんの分は数えない。多すぎる頼みは断る', async () => {
    const s = await startTestServer(); assertEqual((await s.send('kamikiri', { l: [['open', 0, 0, 0]] }, { 'x-user': '1' })).status, 204, 'くまくんにも、同じ返事'); assert(!sum(s.store).openN, 'くまくんの分を数えた');
    await s.send('kamikiri', { l: [['open', 0, 0, 0]] }, { 'x-user': '2' }); assertEqual(sum(s.store).openN[0], 1, 'ほかの人は数える');
    let n = 0, st = 0; while (st !== 429 && n++ < 200) st = (await s.send('kamikiri', { l: Array(40).fill(['open', 0, 0, 0]) })).status;
    assertEqual(st, 429, '止まらない'); assert(sum(s.store).openN[0] <= LIMITS.hits, '断ったのに足した'); s.clock.t += LIMITS.windowMs + 1000; assertEqual((await s.send('kamikiri', { l: [['open', 0, 0, 0]] })).status, 204, '時間がたてば、もどる'); await s.close();
  });
  await r.test('5 /kanri の字：人数が足りない間は線で見ない。足りたら「とどいた」「まだ」。日を選べる', async () => {
    const clock = { t: NOON }, s = createPlayCount(new Database(':memory:'), { now: () => clock.t }), many = (k, n, v) => { for (let i = 0; i < n; i++) s.add('kamikiri', [[k, 0, 0, v || 0]]); };
    const html = (f) => playHtml(s, f), text = (f) => html(f).replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '');
    assert(/まだ、1回も数えていない/.test(text()), '0の時'); s.add('gakon', [['first', 0, 0, 0], ['start', 0, 0, 1]]); many('end', 1, 10); const at = (t, n) => t.split(n)[1].split(/カミキリ|ガコン/)[0]; many('first', LINE.people - 1); many('again', 9); assert(/初めて遊んだ人 9人（10人から、下の線で見る）/.test(text()) && !/とどいた|まだ/.test(at(text(), 'カミキリ')), '9人：' + text());
    many('first', 1); many('back', 2); many('feel', 3, 3); many('feel', 1, 1); many('ask', 6); many('end', 4, 0); many('end', 2, 9); s.add('kamikiri', [['end', 1, 0, 3], ['end', 1, 0, 0], ['first', 1, 0, 0]]);      // 前からの人が終わった所は、「初めての人が、どこで終わったか」にまぜない
    const t = at(text(), 'カミキリ'); assert(/2回目も遊んだ 9人（90%）線は50%とどいた/.test(t) && /別の日にも遊んだ 2人（20%）線は30%まだ/.test(t), t); assert(/おもしろい 3・ふつう 0・つまらない 1（聞いた人 6）/.test(t) && /1枚目4/.test(t) && /10枚目から先2/.test(t) && /ほかのモード1/.test(t), t); assert(!/4枚目/.test(t) && /前からの人　遊んだ 1人/.test(t), '前からの人をまぜている：' + t);
    assert(/別の日にも遊んだ/.test(at(text(), 'ガコン')) && !/2回目|終わりまで/.test(at(text(), 'ガコン')), '終わりの無いゲームに「2回目」が出ている：' + at(text(), 'ガコン')); assert(/1月20日から数えている/.test(text()), text());
    clock.t += 5 * DAY; assert(/初めて遊んだ人 0人/.test(at(text('2027-01-21'), 'カミキリ')) && /初めて遊んだ人 10人/.test(text('2027-01-20')), '日を選べない'); assert(/初めて遊んだ人 10人/.test(text('"><b>x')) && !/"><b>x/.test(html('"><b>x')), 'おかしな日付');
  });

  await r.test('6 初めて・その日の2回目・別の日。どれも1台で1回だけ知らせる', async () => {
    const p = await phone().open(); p.play(2); p.leave(); assertEqual(p.kinds(), 'new open start:1 first end:2', '1回目');
    p.play(4); p.play(20); p.leave(); assertEqual(p.kinds(), 'start:2 again end:4 start:3 end:9', '2回目と3回目');
    await p.open(); p.play(); p.leave(); assertEqual(p.kinds(), 'open start:3 end:10', '開き直しても、初めてにならない');
    p.clock.t += 2 * DAY; await p.open(); p.play(1); p.play(1); p.leave(); assertEqual(p.kinds(), 'open start:1 back-2 end:1 start:2 end:1', '別の日（初めて遊んだ日の所へ）');
    p.clock.t += 40 * DAY; await p.open(); p.play(1); p.leave(); assertEqual(p.kinds(), 'open start:1 end:1', 'もう一度は知らせない');
  });
  await r.test('7 前からの人・続きから・途中でやめた・覚えておけない端末・電波なし・数えない端末', async () => {
    const a = await phone({ save: { 'kamikiri.meta': '{}' } }).open(); a.play(0); a.leave(); assertEqual(a.kinds(), 'new* open* start*:1 first* end*:0', '前からの人には印');
    const b = await phone().open(); b.C.start(); b.C.quit(); b.C.end(3); b.C.start(true); b.C.end(3); b.leave(); assertEqual(b.kinds(), 'new open start:1 first end:3', '同じ日の「つづきから」は、2回目ではない');
    b.clock.t += DAY; await b.open(); b.C.start(true); b.leave(); assertEqual(b.kinds(), 'open start:1 back-1', '別の日の「つづきから」は、また来た');
    const c = await phone({ noStore: true }).open(); c.play(1); c.play(1); c.leave(); assertEqual(c.kinds(), 'open start:1 end:1 start:2 end:1', '覚えておけない端末は、初めて・2回目を数えない'); assertEqual(c.C.ask(c.host), false, '聞かない');
    const d = await phone().open(); d.leave(); d.took(); d.online = false; d.play(1); d.leave(); assertEqual(d.kinds(), '', '電波なし'); d.online = true; d.clock.t += DAY; await d.open(); d.leave(); assertEqual(d.kinds(), 'first-1 open', '初めてだけ、次に開いた時に、遊んだ日の所へ');
    const e = await phone({ save: { 'box.count.off': '1' } }).open(); e.play(1); e.leave(); assertEqual(e.kinds(), '', '数えない端末');
  });
  await r.test('7 送れなかった時（サーバーが動き直している間など）は、「初めて」を次に開いた時に送り直す', async () => {
    const p = await phone().open(); p.fail = true; p.play(1); await new Promise((ok) => setTimeout(ok, 1700)); p.fail = false; assertEqual(p.kinds(), '', '送れていない');
    await p.open(); p.leave(); assertEqual(p.kinds(), 'new first open', '送り直し'); await p.open(); p.leave(); assertEqual(p.kinds(), 'open', '2度は送らない');
  });
  await r.test('8 「どうだった？」は、1台で1回だけ。負けた直後・遊んでいる間・3回より前には出ない', async () => {
    const p = await phone().open(), ask = () => p.C.ask(p.host); p.play(1); p.play(1); p.clock.t += 3600000; assertEqual(ask(), false, '2回'); p.play(1); assertEqual(ask(), false, '終わった直後');
    p.clock.t += 59000; assertEqual(ask(), false, '59秒'); p.C.start(); p.clock.t += 120000; assertEqual(ask(), false, '遊んでいる間'); p.C.quit(); assertEqual(ask(), true, '1分たって、題の画面'); assertEqual(ask(), false, '2つ出た');
    assertEqual([...p.host.querySelectorAll('button')].map((b) => b.textContent).join(), 'おもしろい,ふつう,つまらない,×', '字'); p.leave(); assert(/ ask$/.test(p.kinds()), '見せたことを数えていない'); p.host.querySelector('[data-v="1"]').click(); p.host.querySelector('.x').click(); p.leave(); assert(p.kinds() === '' && p.host.querySelectorAll('button').length === 4, '出たのと同時に押した指を、答えと数えた'); p.clock.t += 800; p.host.querySelector('[data-v="2"]').click(); p.leave(); assertEqual(p.kinds(), 'feel:2', '押した物'); assertEqual(p.host.textContent, 'ありがとう', 'お礼');
    await p.open(); assertEqual(ask(), false, '開き直したら、また出た'); p.clock.t += 30 * DAY; await p.open(); assertEqual(ask(), false, 'ひと月あとに、また出た');
    const q = await phone().open(); q.play(1); q.play(1); q.play(1); q.clock.t += DAY; await q.open(); assertEqual(q.C.ask(q.host), true, '次に開いた時'); q.C.start(); assertEqual(q.host.children.length, 0, '始めたら消える'); q.C.end(1); q.clock.t += 120000; assertEqual(q.C.ask(q.host), false, '押さなくても、二度と出ない');
  });
  await r.test('9 画面が送る物は、全部サーバーが受け取る形。サーバーの表に、使っていない物がない', async () => {
    const s = createPlayCount(new Database(':memory:')), p = await phone().open(), L = []; p.play(0); p.play(9); p.play(); p.C.share(); p.clock.t += 2 * DAY; p.C.ask(p.host); p.clock.t += 800; p.host.querySelector('[data-v="3"]').click(); p.play(5); p.leave(); L.push(...p.took());
    for (const e of L) assertEqual(s.add('kamikiri', [e]), 1, 'サーバーが捨てた：' + JSON.stringify(e)); assertEqual([...new Set(L.map((e) => e[0]))].sort().join(), Object.keys(KINDS).sort().join(), '種類');
  });
  r.finish();
})();
