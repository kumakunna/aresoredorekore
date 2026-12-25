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
//   8 ログインしている人の記録は、アカウントに1つ（PC とスマホで同じ）。2台が同時に預けても、片方が消えない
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
  // ログインは、本物の server.js と同じ形（req.session.userId と users の表）で作る。だれか、は x-user で決める
  db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, display_name TEXT)');
  db.prepare("INSERT INTO users VALUES (7, 'kuma01', 'くま'), (8, 'neko', NULL)").run();
  app.use((req, res, next) => { req.session = req.headers['x-user'] ? { userId: Number(req.headers['x-user']) } : {}; next(); });
  const store = mountKamikiriSave(app, Object.assign({ db, now: () => clock.t, secure: false }, opts || {}));
  const srv = http.createServer(app);
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const base = 'http://127.0.0.1:' + srv.address().port + '/kamikiri/api/';
    /** 1台の端末。もらった cookie を持って、次からいっしょに送る */
    const phone = (cookie) => {
      const p = { cookie: cookie || '', set: '' };
      p.ask = async (method, url, body, raw) => {
        const h = {}; if (p.cookie) h.cookie = p.cookie; if (p.user) h['x-user'] = String(p.user); if (body !== undefined || raw !== undefined) h['content-type'] = 'application/json';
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
    // 書体は、このフォルダの物だけ（外のサイトから読まない。止めている Wi-Fi がある）。画面が読む物は、全部あって、電波が切れた時の控えにも入っている
    assert(html.includes('<link rel="stylesheet" href="fonts/fonts.css">') && sw.includes("'fonts/fonts.css'"), '書体の表');
    const css = rd('fonts/fonts.css'), fonts = Array.from(css.matchAll(/url\(([\w.-]+)\)/g)).map((x) => 'fonts/' + x[1]); assert(fonts.length >= 5, '書体の数：' + fonts.join());
    for (const x of html.matchAll(/rel="preload" href="([\w./-]+)"/g)) assert(fonts.includes(x[1]), '先読みする ' + x[1] + ' が、表に無い');
    fonts.forEach((f) => { assertEqual(fs.readFileSync(path.join(d, f)).toString('latin1', 0, 4), 'wOF2', f); assert(sw.includes("'" + f + "'"), f + ' が、控えに入っていない'); });
    // 箱のほかのゲームと同じ決まり（tests/box-games.js・tests/box-phrase.js は、カミキリをとばしているので、ここで見る）
    assertEqual(require('../tools/box-fonts').missing('kamikiri').join(''), '', '書体に無い字がある。node tools/box-fonts.js kamikiri で作り直す');
    assertEqual(((html + css).match(/<(?:script|link|img|iframe|audio|video|source)\b[^>]*\b(?:src|href)=["']?(?:https?:)?\/\/[^>]*>|@import[^;]*\/\/|url\(\s*['"]?(?:https?:)?\/\//g) || []).join('\n'), '', '外のサイトから読んでいる（止めている Wi-Fi がある）');
    assert(/<script src="\/js\/box-phrase\.js"/.test(html) && sw.includes("'/js/box-phrase.js'"), 'iPhone で、文を文節で折る部品が無い');
    assert(!/claude:search|claude-share>/.test(html), 'ほかの置き場所だけの部品が残っている');
  });

  const rec = (best, more) => ({ meta: Object.assign({ best, name: 'ひみつの名前' }, more), save: { v: 1, wave: 3 }, sat: 1700000000123 });
  const login = (s, id, cookie) => { const p = s.phone(cookie); p.user = id; return p; };

  await r.test('8 ログインしている人の記録は、アカウントに1つ。PC とスマホで、同じ物が返る', async () => {
    const s = await startTestServer(), pc = login(s, 7), sp = login(s, 7), other = login(s, 8);
    const g0 = (await pc.ask('GET', 'save')).o; assertEqual(g0.data, null, 'はじめは何もない'); assertEqual(JSON.stringify(g0.user), JSON.stringify({ id: 7, name: 'くま' }), '見せる名前');
    const p = await pc.ask('PUT', 'save', { data: rec(100), base: 0 }); assert(p.o.ok && p.o.user.id === 7, '預けられない'); assertEqual(pc.set, '', 'ログインしている人には、端末の番号を付けない');
    const g = (await sp.ask('GET', 'save')).o; assertEqual(g.data.meta.best, 100, 'スマホに返る'); assertEqual(g.data.save.wave, 3, '途中の1回'); assertEqual(g.data.sat, 1700000000123, '途中の1回を書いた時刻'); assertEqual(g.at, p.o.at, '時刻');
    const o = (await other.ask('GET', 'save')).o; assertEqual(o.data, null, 'ほかの人には返らない'); assertEqual(o.user.name, 'neko', '見せる名前が無い人は、ユーザー名');
    assertEqual((await s.phone().ask('GET', 'save')).o.user, null, 'ログインしていない人');
    assert(!/ひみつ|くま|kuma01/.test(JSON.stringify(s.db.prepare('SELECT * FROM kamikiri_saves').all())), 'DB の記録に名前が残っている'); await s.close();
  });

  await r.test('8 ほかの端末が先に預けていたら、上書きせずに、その記録を返す。合わせてから送ると通る', async () => {
    const s = await startTestServer(), pc = login(s, 7), sp = login(s, 7);
    const a1 = (await pc.ask('PUT', 'save', { data: rec(100), base: 0 })).o.at, base = (await sp.ask('GET', 'save')).o.at; assertEqual(base, a1);
    const a2 = (await pc.ask('PUT', 'save', { data: rec(200), base: a1 })).o.at; assert(a2 > a1, '同じ時刻に2回来ても、進む');
    const c = await sp.ask('PUT', 'save', { data: rec(150), base }); assertEqual(c.status, 409, '上書きしてしまう'); assertEqual(c.o.why, 'old'); assertEqual(c.o.data.meta.best, 200, '新しい方を返す'); assertEqual(c.o.at, a2);
    assertEqual((await pc.ask('GET', 'save')).o.data.meta.best, 200, '断った時は、変わらない');
    assert((await sp.ask('PUT', 'save', { data: rec(200, { plays: 2 }), base: c.o.at })).o.ok, '合わせてから送れば通る'); assertEqual((await pc.ask('GET', 'save')).o.data.meta.plays, 2);
    // ログインしていない端末でも、同じ（同じブラウザで2つ開いている時）
    const x = s.phone(); await x.ask('PUT', 'save', { data: rec(1), base: 0 }); assertEqual((await x.ask('PUT', 'save', { data: rec(2), base: 0 })).status, 409, '2つ目の画面'); await s.close();
  });

  await r.test('8 ログインする前の端末の記録は、dev で返る。アカウントに預けたら、端末の分は消える', async () => {
    const s = await startTestServer(), a = s.phone(); await a.ask('PUT', 'save', { data: rec(500) }); assert(a.cookie, '端末の番号');
    a.user = 7; const g = (await a.ask('GET', 'save')).o; assertEqual(g.data, null, 'アカウントには、まだ無い'); assertEqual(g.dev.meta.best, 500, '前からの分');
    await a.ask('PUT', 'save', { data: rec(500), base: g.at }); assert(/^kk_id=;/.test(a.set) && /Path=\/kamikiri/i.test(a.set), '端末の番号を片づける：' + a.set);
    assertEqual(s.db.prepare('SELECT COUNT(*) AS n FROM kamikiri_saves').get().n, 1, 'アカウントの1行だけ'); const g2 = (await a.ask('GET', 'save')).o; assertEqual(g2.data.meta.best, 500); assertEqual(g2.dev, null); await s.close();
  });

  await r.test('8 ほかの人の記録を持ったままの画面が送ってきても、いまの人のアカウントに入れない', async () => {
    const s = await startTestServer(), a = login(s, 7); await a.ask('PUT', 'save', { data: rec(100), base: 0, u: 0 }); assert((await a.ask('PUT', 'save', { data: rec(120), base: (await a.ask('GET', 'save')).o.at, u: 7 })).o.ok, '自分の記録は通る');
    a.user = 8; const c = await a.ask('PUT', 'save', { data: rec(120), base: 0, u: 7 }); assertEqual(c.status, 409, 'まざってしまう'); assertEqual(c.o.why, 'who'); assertEqual(c.o.data, null); assertEqual(c.o.user.id, 8);
    assertEqual((await login(s, 8).ask('GET', 'save')).o.data, null, '8 の人は、空のまま'); assertEqual((await login(s, 7).ask('GET', 'save')).o.data.meta.best, 120); await s.close();
  });

  await r.test('8 前の版の画面（base を送らない）は、ログインしていても、アカウントの記録を上書きしない', async () => {
    const s = await startTestServer(), a = login(s, 7); await a.ask('PUT', 'save', { data: rec(900), base: 0 });
    const old = login(s, 7); assert((await old.ask('PUT', 'save', { data: rec(1) })).o.ok, '預かりはする'); assert(/^kk_id=[0-9a-f]{32}$/.test(old.cookie), '端末の分として');
    const g = (await a.ask('GET', 'save')).o; assertEqual(g.data.meta.best, 900, '上書きされた'); assertEqual((await old.ask('GET', 'save')).o.dev.meta.best, 1, 'あとで合わせられる'); await s.close();
  });

  await r.test('8 「記録を消す」は、アカウントごと。ほかの端末にも、消した時刻が伝わる', async () => {
    const s = await startTestServer(), pc = login(s, 7), sp = login(s, 7); const at = (await pc.ask('PUT', 'save', { data: rec(100), base: 0 })).o.at; assertEqual((await sp.ask('GET', 'save')).o.wipe, 0, 'まだ消していない');
    const d = (await pc.ask('DELETE', 'save')).o; assert(d.ok && d.wipe > at, '消した時刻'); const g = (await sp.ask('GET', 'save')).o; assertEqual(g.data, null, '消えていない'); assertEqual(g.wipe, d.wipe, 'スマホにも伝わる');
    const c = await sp.ask('PUT', 'save', { data: rec(100), base: at }); assertEqual(c.status, 409, '古い記録が、もどってしまう'); assertEqual(c.o.wipe, d.wipe);
    await pc.ask('PUT', 'save', { data: rec(5), base: d.at }); const g2 = (await sp.ask('GET', 'save')).o; assertEqual(g2.data.meta.best, 5); assertEqual(g2.wipe, d.wipe, '次に預けても、消した時刻は残る');
    assertEqual((await login(s, 8).ask('GET', 'save')).o.wipe, 0, 'ほかの人には関わらない'); await s.close();
  });

  await r.test('8 形がちがう物は、アカウントでも受け取らない。ログインの確かめで失敗しても、サーバーは落ちない', async () => {
    const s = await startTestServer(), a = login(s, 7); await a.ask('PUT', 'save', { data: rec(100), base: 0 });
    for (const bad of [null, [], {}, { meta: { a: 'x'.repeat(LIMITS.bytes) } }]) assertEqual((await a.ask('PUT', 'save', { data: bad, base: 0 })).status, 400);
    for (const base of ['x', null, -1, {}]) assertEqual((await a.ask('PUT', 'save', { data: rec(1), base })).status, 409, 'おかしな base：' + JSON.stringify(base));
    assertEqual((await a.ask('GET', 'save')).o.data.meta.best, 100, '前の記録が残っている'); const gone = login(s, 99); assertEqual((await gone.ask('GET', 'save')).o.user, null, 'もういない人'); await s.close();
    const e = console.error; console.error = () => {}; const z = await startTestServer({ user: () => { throw new Error('ためしのこわれ'); } }); assertEqual((await z.phone().ask('GET', 'save')).status, 500); assertEqual((await z.phone().ask('PUT', 'save', { data: rec(1), base: 0 })).status, 500); console.error = e; await z.close();
  });

  r.finish();
})();
