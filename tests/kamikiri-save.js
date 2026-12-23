// tests/kamikiri-save.js — カミキリ（/kamikiri/）の記録を預かる所（本物のサーバー＋メモリの中の DB）
//
// 見ているもの：
//   1 預けると、同じ端末（cookie）にだけ返る。cookie は画面のスクリプトから読めない形
//   2 DB に、端末の番号そのもの・名前を残さない
//   3 形がちがう物・大きすぎる物は受け取らない。おかしな頼みが来ても落ちない
//   4 引っこし番号：打ち方のゆれ・回数・時間切れ・総当たり
//   5 古い記録の掃除と、多すぎる時に古い順に消すこと
//   6 消したら、もう返らない
//   7 置いてある画面の部品（アプリの説明書・アイコン・電波が切れた時の係）がそろっている
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const Database = require('better-sqlite3');

const { createRunner, assert, assertEqual } = require('./harness');
const { mountKamikiriSave, LIMITS } = require('../kamikiri-save');

const DAY = 24 * 3600 * 1000;

// 名前は startTestServer のまま（tools/run-tests.js は、この名前で「実サーバーは単独で回す」と決めている）
function startTestServer(opts) {
  const db = new Database(':memory:'), clock = { t: 1700000000000 };
  const app = express(); app.use(express.json());
  const store = mountKamikiriSave(app, Object.assign({ db, now: () => clock.t, secure: false }, opts || {}));
  const srv = http.createServer(app);
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const base = 'http://127.0.0.1:' + srv.address().port + '/kamikiri/api/';
    /** 1台の端末。もらった cookie を持って、次からいっしょに送る */
    const phone = (cookie) => {
      const p = { cookie: cookie || '', set: '' };
      p.ask = async (method, url, body, raw) => {
        const h = {}; if (p.cookie) h.cookie = p.cookie; if (body !== undefined || raw !== undefined) h['content-type'] = 'application/json';
        const r = await fetch(base + url, { method, headers: h, body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body) });
        const c = r.headers.get('set-cookie'); if (c) { p.set = c; p.cookie = c.split(';')[0]; }
        let o = null; try { o = await r.json(); } catch (e) { /* 返事が JSON でない */ }
        return { status: r.status, o, cache: r.headers.get('cache-control') };
      };
      return p;
    };
    resolve({ db, clock, store, phone, close: () => new Promise((r) => srv.close(r)) });
  }));
}
const REC = { meta: { best: 12345, plays: 7, name: 'くまくん' }, save: { v: 1, wave: 5 } };

(async () => {
  const r = createRunner('カミキリの記録を預かる');

  await r.test('1 預けた記録は、同じ端末にだけ返る。cookie はスクリプトから読めず、/kamikiri の中だけで使う', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone();
    assertEqual((await a.ask('GET', 'save')).o.data, null, 'はじめは何もない');
    assertEqual(a.set, '', '見に来ただけの端末には、cookie を付けない');
    const p = await a.ask('PUT', 'save', { data: REC }); assert(p.o.ok, '預けられない');
    assert(/^kk_id=[0-9a-f]{32}$/.test(a.cookie), 'cookie の形：' + a.cookie);
    assert(/HttpOnly/i.test(a.set) && /SameSite=Lax/i.test(a.set) && /Path=\/kamikiri/i.test(a.set), 'cookie の守り：' + a.set);
    assert(/Max-Age=34560000/i.test(a.set), '400日もつ：' + a.set);
    const g = await a.ask('GET', 'save'); assertEqual(g.o.data.meta.best, 12345, '点数'); assertEqual(g.o.data.save.wave, 5, '途中の1回');
    assertEqual(g.cache, 'no-store', '途中の機械に覚えさせない');
    assertEqual((await b.ask('GET', 'save')).o.data, null, 'ほかの端末には返らない');
    assertEqual((await s.phone('kk_id=' + 'a'.repeat(32)).ask('GET', 'save')).o.data, null, '当てずっぽうの番号');
    await s.close();
  });

  await r.test('1 本番（https）では、cookie に Secure が付く', async () => {
    const s = await startTestServer({ secure: true }), a = s.phone(); await a.ask('PUT', 'save', { data: REC });
    assert(/; Secure/i.test(a.set), a.set); await s.close();
  });

  await r.test('2 DB に、端末の番号そのもの・名前を残さない。上書きしても1行のまま', async () => {
    const s = await startTestServer(), a = s.phone();
    await a.ask('PUT', 'save', { data: REC }); await a.ask('PUT', 'save', { data: { meta: { best: 20000, name: 'くま' } } });
    const rows = s.db.prepare('SELECT * FROM kamikiri_saves').all();
    assertEqual(rows.length, 1, '1行'); assert(!JSON.stringify(rows).includes(a.cookie.split('=')[1]), '番号が残っている');
    assert(!/name|くま/.test(rows[0].data), '名前が残っている：' + rows[0].data);
    const c = (await a.ask('POST', 'code', { data: REC })).o.code; assert(c, '番号が出ない');
    assert(!/name|くま/.test(s.db.prepare('SELECT data FROM kamikiri_codes').get().data), '引っこしの方に名前が残っている');
    await s.close();
  });

  await r.test('3 形がちがう物・大きすぎる物は受け取らず、前の記録はそのまま。サーバーは落ちない', async () => {
    const s = await startTestServer(), a = s.phone(); await a.ask('PUT', 'save', { data: REC });
    for (const bad of [undefined, null, 1, 'x', [], {}, { meta: null }, { meta: [] }, { meta: { a: 'あ'.repeat(LIMITS.bytes / 3 + 10) } }]) {
      const q = await a.ask('PUT', 'save', { data: bad }); assertEqual(q.status, 400, JSON.stringify(bad === undefined ? 'なし' : bad).slice(0, 30));
    }
    for (const raw of ['', '[]', '"x"', 'null']) assert((await a.ask('PUT', 'save', undefined, raw)).status >= 400, 'おかしな中身：' + raw);
    assert((await a.ask('PUT', 'save', undefined, '{こわれた')).status >= 400, 'JSON でない');
    for (const ck of ['kk_id=', 'kk_id=zz', 'kk_id=' + 'A'.repeat(32), 'x=1; kk_id=%00']) assertEqual((await s.phone(ck).ask('GET', 'save')).o.data, null, ck);
    assertEqual((await a.ask('GET', 'save')).o.data.meta.best, 12345, '前の記録が残っている');
    await s.close();
  });

  await r.test('3 速すぎる・多すぎる頼みは断る（ほかの IP には関わらない）', async () => {
    const s = await startTestServer({ limits: { puts: 5, fresh: 3, take: 4 } });
    let ok = 0, ng = 0; for (let i = 0; i < 6; i++) ((await s.phone().ask('PUT', 'save', { data: REC })).status === 200 ? ok++ : ng++);
    assertEqual(ok, 3, 'はじめての端末は3台まで'); assert(ng === 3);
    s.clock.t += LIMITS.windowMs + 1; assertEqual((await s.phone().ask('PUT', 'save', { data: REC })).status, 200, '時間がたてば、また通る');
    await s.close();
  });

  await r.test('4 引っこし番号：8けた。小文字・ハイフン・空白があっても通り、5回・24時間まで', async () => {
    const s = await startTestServer(), a = s.phone(), b = s.phone(), q = (await a.ask('POST', 'code', { data: REC })).o;
    assert(/^[2-9A-HJKMNP-Z]{8}$/.test(q.code), '形：' + q.code);
    const loose = q.code.slice(0, 4).toLowerCase() + ' - ' + q.code.slice(4);
    const g = await b.ask('POST', 'take', { code: loose }); assertEqual(g.o.data.meta.best, 12345, '受け取れる'); assertEqual(b.set, '', '受け取っただけでは cookie を付けない');
    for (let i = 0; i < 4; i++) assertEqual((await b.ask('POST', 'take', { code: q.code })).status, 200, (i + 2) + '回目');
    assertEqual((await b.ask('POST', 'take', { code: q.code })).status, 404, '6回目は通らない');
    const q2 = (await a.ask('POST', 'code', { data: REC })).o; s.clock.t = q2.until + 1; assertEqual((await b.ask('POST', 'take', { code: q2.code })).status, 404, '24時間をすぎたら通らない');
    for (const bad of ['', null, 'ABCD', { a: 1 }, 'x'.repeat(5000), "' OR 1=1 --"]) assertEqual((await b.ask('POST', 'take', { code: bad })).status, 404, String(bad).slice(0, 20));
    await s.close();
  });

  await r.test('4 引っこし番号の総当たりは、途中で止まる', async () => {
    const s = await startTestServer({ limits: { take: 10 } }), b = s.phone(); let last = 0;
    for (let i = 0; i < 12; i++) last = (await b.ask('POST', 'take', { code: 'ABCDEFG' + (2 + i % 8) })).status;
    assertEqual(last, 429, '止まらない'); await s.close();
  });

  await r.test('5 400日さわっていない記録は掃除する。多すぎる時は、古い順に消す', async () => {
    const s = await startTestServer({ limits: { rows: 3 } }), ps = [];
    for (let i = 0; i < 5; i++) { const p = s.phone(); await p.ask('PUT', 'save', { data: { meta: { best: i } } }); ps.push(p); s.clock.t += 1000; }
    assertEqual((await ps[0].ask('GET', 'save')).o.data, null, 'いちばん古い人'); assertEqual((await ps[1].ask('GET', 'save')).o.data, null, '2番目に古い人');
    assertEqual((await ps[4].ask('GET', 'save')).o.data.meta.best, 4, '新しい人は残る');
    s.clock.t += 399 * DAY; await ps[4].ask('PUT', 'save', { data: { meta: { best: 9 } } }); s.clock.t += 2 * DAY; s.store.purge();
    assertEqual((await ps[3].ask('GET', 'save')).o.data, null, '400日さわっていない人'); assertEqual((await ps[4].ask('GET', 'save')).o.data.meta.best, 9, 'さわった人は残る');
    await s.close();
  });

  await r.test('6 消したら、もう返らない。cookie が無い端末が消しに来ても、何も起きない', async () => {
    const s = await startTestServer(), a = s.phone(); await a.ask('PUT', 'save', { data: REC });
    assert((await s.phone().ask('DELETE', 'save')).o.ok); assertEqual((await a.ask('GET', 'save')).o.data.meta.best, 12345, 'ほかの端末からは消えない');
    assert((await a.ask('DELETE', 'save')).o.ok); assertEqual((await a.ask('GET', 'save')).o.data, null, '消えていない'); await s.close();
  });

  await r.test('7 置いてある画面の部品がそろっている。電波が切れた時の係は、記録の受け渡しにさわらない', async () => {
    const d = path.join(__dirname, '..', 'public', 'kamikiri'), rd = (f) => fs.readFileSync(path.join(d, f), 'utf8');
    const html = rd('index.html'), m = JSON.parse(rd('manifest.webmanifest')), sw = rd('sw.js');
    assert(/rel="manifest" href="manifest\.webmanifest"/.test(html), '説明書へのつなぎ'); assertEqual(m.display, 'standalone', '全画面で開く'); assertEqual(m.scope, './', '受け持ちの広さ');
    m.icons.forEach((i) => { const b = fs.readFileSync(path.join(d, i.src)); assertEqual(b.toString('latin1', 1, 4), 'PNG', i.src); assertEqual(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes, i.src + ' の大きさ'); });
    for (const f of [/href="(icon-[\w.-]+)"/g, /kamikiri\/(og\.\w+)"/g]) for (const x of html.matchAll(f)) assert(fs.existsSync(path.join(d, x[1])), x[1] + ' が無い');
    assert(/startsWith\(base \+ 'api\/'\)\) return;/.test(sw), '記録の受け渡しを、よけていない');
    assert(!/claude:search|claude-share>/.test(html), 'ほかの置き場所だけの部品が残っている');
  });

  r.finish();
})();
