// tests/box-save.js — 箱に入れたゲームの記録の控えを預かる所（指示80・本物のサーバー＋メモリの中の DB）
//
// 見ているもの：
//   1 預けると、同じ端末（cookie）の、同じゲームにだけ返る。cookie は画面のスクリプトから読めない形
//   2 DB に、端末の番号そのもの・人の名前を残さない（名前ではない「name」は残す）
//   3 表に無いゲーム・形がちがう物・大きすぎる物は受け取らない。前の記録はそのまま。サーバーは落ちない
//   4 速すぎる・多すぎる頼みは断る　5 古い記録の掃除と、多すぎる時に古い順に消すこと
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
  const store = mountBoxSave(app, Object.assign({ db, now: () => clock.t, secure: false }, opts || {})), srv = http.createServer(app);
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const base = 'http://127.0.0.1:' + srv.address().port + '/box/api/save/';
    const phone = (cookie) => { const p = { cookie: cookie || '', set: '' };
      p.ask = async (method, game, data, raw) => {
        const h = {}; if (p.cookie) h.cookie = p.cookie; if (method === 'PUT') h['content-type'] = 'application/json';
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
  r.finish();
})();
