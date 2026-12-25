// tests/box-save.js — 箱に入れたゲームの記録の控えを預かる所（指示80・本物のサーバー＋メモリの中の DB）
//
// 見ているもの：
//   1 預けると、同じ端末（cookie）の、同じゲームにだけ返る。cookie は画面のスクリプトから読めない形
//   2 DB に、端末の番号そのもの・人の名前を残さない（名前ではない「name」は残す）
//   3 表に無いゲーム・形がちがう物・大きすぎる物は受け取らない。前の記録はそのまま。サーバーは落ちない
//   4 速すぎる・多すぎる頼みは断る　5 古い記録の掃除と、多すぎる時に古い順に消すこと
//   6〜9 ログインしている人の記録は、アカウントごとに1つ（どちらの続きにするかの決まりは tests/box-acc.js）
'use strict';

const http = require('http');
const express = require('express');
const Database = require('better-sqlite3');
const { createRunner, assert, assertEqual } = require('./harness');
const { mountBoxSave, GAMES, LIMITS } = require('../box-save');
const DAY = 24 * 3600 * 1000;

// 名前は startTestServer のまま（tools/run-tests.js は、この名前で「実サーバーは単独で回す」と決めている）
function startTestServer(opts) {
  const db = new Database(':memory:'), clock = { t: 1700000000000 }, app = express(); app.use(express.json());
  // ログイン：server.js のセッションの代わりに、見出し x-user の番号を入れる
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, display_name TEXT); INSERT INTO users VALUES (1, 'hanako', 'はなこ'), (2, 'jiro', NULL)");
  app.use((req, res, next) => { req.session = req.headers['x-user'] ? { userId: Number(req.headers['x-user']) } : {}; next(); });
  const store = mountBoxSave(app, Object.assign({ db, now: () => clock.t, secure: false }, opts || {})), srv = http.createServer(app);
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const base = 'http://127.0.0.1:' + srv.address().port + '/box/api/save/';
    const phone = (cookie, user) => { const p = { cookie: cookie || '', set: '', user: user || 0 };
      p.acc = (data, o) => p.ask('PUT', 'gakon', 0, JSON.stringify(Object.assign({ data, base: 0, u: p.user, vv: {} }, o)));       // アカウントに預ける
      p.ask = async (method, game, data, raw) => {
        const h = {}; if (p.cookie) h.cookie = p.cookie; if (p.user) h['x-user'] = String(p.user); if (method === 'PUT') h['content-type'] = 'application/json';
        const r = await fetch(base + game, { method, headers: h, body: method === 'PUT' ? (raw !== undefined ? raw : JSON.stringify({ data })) : undefined });
        const c = r.headers.get('set-cookie'); if (c) { p.set = c; p.cookie = c.split(';')[0]; }
        let o = null; try { o = await r.json(); } catch (e) { /* 返事が JSON でない */ }
        return { status: r.status, o, cache: r.headers.get('cache-control') };
      }; return p; };
    resolve({ db, clock, store, phone, close: () => new Promise((r) => srv.close(r)) });
  }));
}
const G = 'gakon.save.v1', K = 'ketachigai.v1';
const rec = (o) => ({ [G]: JSON.stringify(Object.assign({ v: 1, all: 777, name: 'くまくん', buffs: [{ name: 'まつり', m: 2 }], riv: [{ name: 'ともだち', L: 3 }, { name: 'もうひとり', L: 4 }] }, o || {})) });
const back = (r, k) => r.o.data && JSON.parse(r.o.data[k || G]);

(async () => {
  const r = createRunner('箱のゲームの記録の控え');

  await r.test('1 預けた記録は、同じ端末の、同じゲームにだけ返る。cookie はスクリプトから読めず、/box の中だけで使う', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone();
    assertEqual((await a.ask('GET', 'gakon')).o.data, null, 'はじめは何もない'); assertEqual(a.set, '', '見に来ただけの端末には、cookie を付けない');
    assert((await a.ask('PUT', 'gakon', rec())).o.ok, '預けられない'); assert(/^box_id=[0-9a-f]{32}$/.test(a.cookie), 'cookie の形：' + a.cookie);
    assert(/HttpOnly/i.test(a.set) && /SameSite=Lax/i.test(a.set) && /Path=\/box/i.test(a.set) && /Max-Age=34560000/i.test(a.set), 'cookie の守り：' + a.set);
    const g = await a.ask('GET', 'gakon'); assertEqual(back(g).all, 777, '中身'); assertEqual(g.cache, 'no-store', '途中の機械に覚えさせない');
    assertEqual((await a.ask('GET', 'ketachigai')).o.data, null, 'ほかのゲームには返らない'); await a.ask('PUT', 'ketachigai', { [K]: '{"best":77}' });
    assertEqual(back(await a.ask('GET', 'gakon')).all, 777, 'ほかのゲームを預けても、消えない'); assertEqual(back(await a.ask('GET', 'ketachigai'), K).best, 77, '2本目');
    assertEqual((await b.ask('GET', 'gakon')).o.data, null, 'ほかの端末'); assertEqual((await s.phone('box_id=' + 'a'.repeat(32)).ask('GET', 'gakon')).o.data, null, '当てずっぽうの番号'); await s.close();
  });

  await r.test('1 本番（https）では、cookie に Secure が付く', async () => {
    const s = await startTestServer({ secure: true }), a = s.phone(); await a.ask('PUT', 'gakon', rec()); assert(/; Secure/i.test(a.set), a.set); await s.close();
  });

  await r.test('2 DB に、端末の番号そのもの・人の名前を残さない（名前ではない name は残す）。上書きしても1行のまま', async () => {
    const s = await startTestServer(), a = s.phone(); await a.ask('PUT', 'gakon', rec()); await a.ask('PUT', 'gakon', rec({ all: 888 }));
    const rows = s.db.prepare('SELECT * FROM box_saves').all(); assertEqual(rows.length, 1, '1行');
    const t = JSON.stringify(rows); assert(!t.includes(a.cookie.split('=')[1]), '番号が残っている'); assert(!/くまくん|ともだち|もうひとり/.test(t), '名前が残っている：' + rows[0].data);
    const g = back(await a.ask('GET', 'gakon')); assertEqual(g.riv.length + '/' + g.riv[1].L, '2/4', '友だちの名刺の、名前のほかは残る'); assertEqual(g.buffs[0].name, 'まつり', '名前ではない name'); await s.close();
  });

  await r.test('3 表に無いゲーム・形がちがう物・大きすぎる物は受け取らない。前の記録はそのまま', async () => {
    const s = await startTestServer(), a = s.phone(); await a.ask('PUT', 'gakon', rec());
    for (const id of ['nanika', '__proto__', 'constructor', 'kamikiri']) { assertEqual((await a.ask('GET', id)).status, 404, id); assertEqual((await a.ask('PUT', id, rec())).status, 404, id); }
    for (const bad of [undefined, null, 1, 'x', [], {}, { [G]: 1 }, { [G]: '{こわれた' }, { [G]: '[1]' }, { [G]: 'null' }, { [K]: '{"best":1}' }, { [G]: JSON.stringify({ a: 'x'.repeat(GAMES.gakon.bytes) }) }]) assertEqual((await a.ask('PUT', 'gakon', bad)).status, 400, String(JSON.stringify(bad)).slice(0, 40));
    for (const raw of ['', '[]', '"x"', 'null', '{こわれた']) assert((await a.ask('PUT', 'gakon', 0, raw)).status >= 400, 'おかしな中身：' + raw);
    for (const ck of ['box_id=', 'box_id=zz', 'box_id=' + 'A'.repeat(32), 'x=1; box_id=%00']) assertEqual((await s.phone(ck).ask('GET', 'gakon')).o.data, null, ck);
    assertEqual(back(await a.ask('GET', 'gakon')).all, 777, '前の記録が残っている'); await s.close();
  });

  await r.test('4 速すぎる・多すぎる頼みは断る', async () => {
    const s = await startTestServer({ limits: { fresh: 3 } }); let ok = 0; for (let i = 0; i < 6; i++) if ((await s.phone().ask('PUT', 'gakon', rec())).status === 200) ok++;
    assertEqual(ok, 3, 'はじめての端末は3台まで'); s.clock.t += LIMITS.windowMs + 1; assertEqual((await s.phone().ask('PUT', 'gakon', rec())).status, 200, '時間がたてば、また通る'); await s.close();
  });

  await r.test('5 400日さわっていない記録は掃除する。多すぎる時は、そのゲームの古い順に消す', async () => {
    const s = await startTestServer({ limits: { rows: 3 } }), ps = [], o = s.phone(); await o.ask('PUT', 'ketachigai', { [K]: '{"best":5}' });
    for (let i = 0; i < 5; i++) { s.clock.t += 1000; const p = s.phone(); await p.ask('PUT', 'gakon', rec({ all: i })); ps.push(p); }
    assertEqual((await ps[1].ask('GET', 'gakon')).o.data, null, '2番目に古い人'); assertEqual(back(await ps[4].ask('GET', 'gakon')).all, 4, '新しい人は残る'); assertEqual(back(await o.ask('GET', 'ketachigai'), K).best, 5, 'ほかのゲームの人は消えない');
    s.clock.t += 399 * DAY; await ps[4].ask('PUT', 'gakon', rec({ all: 9 })); s.clock.t += 2 * DAY; s.store.purge();
    assertEqual((await ps[3].ask('GET', 'gakon')).o.data, null, '400日さわっていない人'); assertEqual(back(await ps[4].ask('GET', 'gakon')).all, 9, 'さわった人は残る'); await s.close();
  });
  await r.test('6 ログインしている人の記録は、どの端末から見ても1つ。端末の控えは片づけて、ログアウトのあとに出てこない', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone('', 1), c = s.phone('', 2); await a.ask('PUT', 'gakon', rec({ all: 5 })); assertEqual((await a.ask('GET', 'gakon')).o.user, null, 'ログインしていない印');
    a.user = 1; let g = (await a.ask('GET', 'gakon')).o; assertEqual(JSON.stringify(g.user), '{"id":1,"name":"はなこ"}', 'だれか'); assertEqual(g.data + '/' + g.at, 'null/0', 'アカウントには、まだ無い'); assertEqual(JSON.parse(g.dev[G]).all, 5, 'ログインする前の、端末の控え');
    const p = await a.acc(rec({ all: 6 }), { vv: { da: 1 } }); assert(p.o.ok && p.o.at > 0 && p.o.user.id === 1, '預けられない'); g = (await b.ask('GET', 'gakon')).o; assertEqual(JSON.parse(g.data[G]).all + '/' + g.at + '/' + JSON.stringify(g.vv) + '/' + g.dev, '6/' + p.o.at + '/{"da":1}/null', '別の端末から');
    assertEqual((await c.ask('GET', 'gakon')).o.data, null, '別の人'); assertEqual((await c.ask('GET', 'gakon')).o.user.name, 'jiro', '見せる名前が無ければ、ユーザー名'); a.user = 0; assertEqual((await a.ask('GET', 'gakon')).o.data, null, 'ログアウトのあとに、端末の控えが出てこない');
    assert(!/くまくん|ともだち/.test(JSON.stringify(s.db.prepare('SELECT * FROM box_accounts').all())), '人の名前を残さない'); await s.close();
  });

  await r.test('7 ほかの端末が先に預けていたら、上書きしないで、その記録を返す。だれの記録かもたしかめる', async () => {
    const s = await startTestServer(), a = s.phone('', 1), b = s.phone('', 1); const at1 = (await a.acc(rec({ all: 1 }))).o.at, x = await b.acc(rec({ all: 2 })); assertEqual(x.status + x.o.why, '409old', '0から始めた2台目'); assertEqual(back(x).all + '/' + x.o.at, '1/' + at1, '返ってくる記録');
    const at2 = (await b.acc(rec({ all: 2 }), { base: at1 })).o.at; assert(at2 > at1, '同じ時刻でも、版は進む'); assertEqual((await a.acc(rec({ all: 3 }), { base: at1 })).status, 409, '古い版から'); for (const base of ['x', null, -1, at2 + 1, String(at2)]) assertEqual((await a.acc(rec({ all: 3 }), { base })).status, 409, '形のちがう版：' + base);
    a.user = 2; const w = await a.acc(rec({ all: 4 }), { u: 1 }); assertEqual(w.status + w.o.why + w.o.user.id + w.o.data, '409who2null', '開いている間に、人が変わった'); assertEqual((await a.acc(rec(), { u: undefined })).o.why, 'who', '持ち主を書かない頼み'); assertEqual((await a.ask('GET', 'gakon')).o.data, null, '2人目の所に、1人目の記録は入らない');
    for (const bad of [null, {}, { [G]: '{こわれた' }]) assertEqual((await b.acc(bad, { base: at2 })).status, 400, '形'); assertEqual(back(await b.ask('GET', 'gakon')).all, 2, '前の記録のまま'); await s.close();
  });

  await r.test('7 前の画面が開いたままの端末（base を送らない）と、ログインが切れた端末は、端末の分として預かる。アカウントの分は変わらない', async () => {
    const s = await startTestServer(), a = s.phone('', 1); const at = (await a.acc(rec({ all: 10 }))).o.at; const p = await a.ask('PUT', 'gakon', rec({ all: 99 })); assertEqual(p.status, 200, '前の画面'); assertEqual(back(await s.phone('', 1).ask('GET', 'gakon')).all, 10, 'アカウント');
    a.user = 0; const q = await a.acc(rec({ all: 11 }), { base: at, u: 1 }); assertEqual(q.status + '/' + q.o.user, '200/null', 'ログインが切れたと分かる'); assertEqual(back(await a.ask('GET', 'gakon')).all, 11, '端末の分には入っている'); assertEqual(back(await s.phone('', 1).ask('GET', 'gakon')).all, 10, 'アカウント'); await s.close();
  });

  await r.test('7 開いたままの画面が、ときどき聞く時：前に見た版のままなら、中身を送らない。ちがう版・人が変わった時は、中身から', async () => {
    const s = await startTestServer(), a = s.phone('', 1), b = s.phone('', 2); const at = (await a.acc(rec())).o.at; s.clock.t += 5;
    let x = (await a.ask('GET', 'gakon?at=' + at)).o; assertEqual(JSON.stringify(x), JSON.stringify({ ok: true, same: 1, at, user: { id: 1, name: 'はなこ' } }), 'そのまま');
    for (const q of [at - 1, at + 1, 0, 'x', '']) { x = (await a.ask('GET', 'gakon?at=' + q)).o; assert(!x.same && x.data && x.at === at, 'ちがう版：' + q); }
    x = (await b.ask('GET', 'gakon?at=' + at)).o; assert(!x.same && x.data === null && x.user.id === 2, '別の人'); x = (await b.ask('GET', 'gakon?at=0')).o; assert(!x.same && x.data === null, 'まだ記録の無い人が 0 で聞いても'); await s.close();
  });
  await r.test('7 送りすぎの見張りは、ログインしている人は1人ごと（同じ Wi-Fi の、ほかの人の分で断られない）', async () => {
    const s = await startTestServer({ limits: Object.assign({}, LIMITS, { puts: 2, mine: 3, fresh: 9 }) }), x = s.phone(), a = s.phone('', 1), b = s.phone('', 2); for (let i = 0; i < 4; i++) await x.ask('PUT', 'gakon', rec()); assertEqual((await x.ask('PUT', 'gakon', rec())).status, 429, 'ログインしていない端末');
    let at = 0; for (let i = 0; i < 3; i++) { const z = await a.acc(rec(), { base: at }); assertEqual(z.status, 200, i + '回目'); at = z.o.at; } assertEqual((await a.acc(rec(), { base: at })).status, 429, '4回目'); assertEqual((await b.acc(rec())).status, 200, 'もう1人は、通る'); await s.close();
  });
  await r.test('8 アカウントの分を使わないゲームは、ログインしていても今まで通り。印は、形のおかしい物を捨てる', async () => {
    const s = await startTestServer(), a = s.phone('', 1), b = s.phone('', 1); assert(!GAMES.ketachigai.acc && GAMES.gakon.acc, '表'); await a.ask('PUT', 'ketachigai', 0, JSON.stringify({ data: { [K]: '{"best":7}' }, base: 0, u: 1 })); const g = (await a.ask('GET', 'ketachigai')).o;
    assertEqual(Object.keys(g).join() + '/' + JSON.parse(g.data[K]).best, 'ok,data,at/7', '返事の形'); assertEqual((await b.ask('GET', 'ketachigai')).o.data, null, 'ほかの端末には出ない');
    const many = {}; for (let i = 0; i < 200; i++) many['k' + i] = 1; await a.acc(rec(), { vv: Object.assign({ '<b>': 1, 1: 5, ok: 3, z: -1, y: 1.5, x: 'x', w: 1e300, ['a'.repeat(40)]: 1 }) }); let v = (await b.ask('GET', 'gakon')).o; assertEqual(JSON.stringify(v.vv), '{"ok":3}', '印'); const at = v.at;
    await a.acc(rec(), { base: at, vv: many }); v = (await b.ask('GET', 'gakon')).o; assert(Object.keys(v.vv).length <= 64, '印の数'); await a.acc(rec(), { base: v.at, vv: 'こわれた' }); assertEqual(JSON.stringify((await b.ask('GET', 'gakon')).o.vv), '{}', '印が無い'); await s.close();
  });

  await r.test('9 アカウントの分は、端末の分がどれだけ増えても押し出されない。400日の掃除と、アカウントの上限は別', async () => {
    const s = await startTestServer({ limits: { rows: 3, users: 2 } }), a = s.phone('', 1); await a.acc(rec({ all: 1 })); for (let i = 0; i < 8; i++) { s.clock.t += 1000; await s.phone().ask('PUT', 'gakon', rec({ all: i })); } assertEqual(back(await a.ask('GET', 'gakon')).all, 1, '残っている');
    s.db.exec("INSERT INTO users VALUES (3, 'c', NULL)"); s.clock.t += 1000; await s.phone('', 2).acc(rec({ all: 2 })); s.clock.t += 1000; await s.phone('', 3).acc(rec({ all: 3 })); assertEqual((await a.ask('GET', 'gakon')).o.data, null, '上限をこえたら、古い順'); assertEqual(back(await s.phone('', 2).ask('GET', 'gakon')).all, 2, '新しい人は残る');
    s.clock.t += 399 * DAY; s.store.purge(); assertEqual(back(await s.phone('', 3).ask('GET', 'gakon')).all, 3, '399日'); s.clock.t += 2 * DAY; s.store.purge(); assertEqual((await s.phone('', 3).ask('GET', 'gakon')).o.data, null, '401日'); await s.close();
  });
  r.finish();
})();
