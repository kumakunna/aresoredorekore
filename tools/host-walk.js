// tools/host-walk.js — アカウントを作る・部屋を作る・荒らされた時に閉める、を本物の Chrome で通す（指示80）
//
//   node tools/host-walk.js [--out .cache/host-walk]
//
// 通す順：①はじめての人が、名前とパスワードだけで登録して、そのまま部屋ができる → ②入る人はログインなし →
// ③1台で遊ぶのもログインなし → ④くまくんが /kanri で閉めると、合言葉の欄が出る → ⑤止めた人の部屋がとじる → ⑥パスワードの作り直し
// 検証用サーバー（tools/dev-server.js）を自分で立てて、終わったら止め、作ったアカウントを消す。本番には向けない。
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), { launch, sleep } = require('./cdp.js');
const argv = process.argv.slice(2), oi = argv.indexOf('--out'), OUT = path.resolve(ROOT, oi === -1 ? '.cache/host-walk' : argv[oi + 1]);
const PORT = 3498, H = 'http://localhost:' + PORT, TAG = 'hw' + Date.now().toString(36), PASS = 'lab-pass-1';
const SP = { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 };
let bad = 0; const ok = (what, v, x) => { if (!v) bad++; console.log((v ? '  ✅ ' : '  ❌ ') + what + (x === undefined || v ? '' : '  → ' + JSON.stringify(x))); };
const q = JSON.stringify;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const b = await launch({ port: 9898 });
  const at = (d) => d.ev("(document.querySelector('.screen.active')||{}).id"), text = (d, s) => d.ev(`(document.querySelector(${q(s)})||{}).textContent||''`), shot = (d, n) => d.shot(path.join(OUT, n + '.jpg'));
  /** あつまれを、演出と確認を飛ばして開く */
  async function open(name, view, url) {
    const d = await b.newDevice(name, view || SP); await d.go(H + '/js/version.js');
    await d.ev("(localStorage.setItem('acac-safety-seen','1'),localStorage.setItem('acac-app-prefs',JSON.stringify({fxSpeed:'skip'})),1)");
    await d.go(H + (url || '/')); if (!url) await d.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-home'", 15000, '入口'); return d;
  }
  const fill = (d, name, pass, code) => d.ev(`(function(){ var s=function(i,v){ document.getElementById(i).value=v; }; s('regUsername',${q(name)}); s('regPassword',${q(pass)}); ${code ? "s('regCode'," + q(code) + ');' : ''} document.getElementById('loginSubmitBtn').click(); return 1; })()`);
  const shown = (d, s) => d.ev(`(function(){ var e=document.querySelector(${q(s)}); return !!e && getComputedStyle(e).display!=='none' && e.getBoundingClientRect().height>0; })()`);
  try {
    console.log('■ ① はじめての人が、部屋を作る');
    const a = await open('a'); await a.click('#scr-v2-home [data-home-act="make"]'); await a.until("(document.querySelector('.screen.active')||{}).id==='scr-login'", 5000, 'ログインの画面'); await sleep(500); await shot(a, '1_ログイン');
    await a.click('#loginToggleBtn'); await sleep(400); await shot(a, '2_登録'); ok('合言葉の欄は出ていない', !(await shown(a, '#regCode'))); ok('横にはみ出さない', !(await a.ev('document.documentElement.scrollWidth>innerWidth')));
    await fill(a, TAG + 'a', '123'); await sleep(700); ok('短いパスワードは、わけを言う', /6文字以上/.test(await text(a, '#loginError')), await text(a, '#loginError'));
    await fill(a, TAG + 'a', PASS); await a.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 8000, '部屋'); const code = await a.ev("(/部屋のコード\\s*([A-Z0-9]{6})/.exec(document.querySelector('#scr-v2-room').innerText)||[])[1]||''"); ok('登録したら、そのまま部屋ができる', /^[A-Z0-9]{6}$/.test(code), code); await sleep(600); await shot(a, '3_部屋');

    console.log('■ ② 入る人・1台で遊ぶ人は、ログインなし');
    const g = await open('g', SP, '/?room=' + code); await g.until("!!document.querySelector('#scr-v2-join [data-home-name]')", 15000, '名前を入れる画面'); await sleep(300);
    await g.ev("(function(){ var i=document.querySelector('#scr-v2-join [data-home-name]'); i.value='ゲスト'; i.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()"); await g.click('#scr-v2-join [data-home-act="join-go"]'); await g.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 8000, '部屋に入る'); ok('入る人は、ログインなしで入れる', true);
    const o = await open('o'); await o.click('#scr-v2-home [data-home-act="one"]'); await sleep(900); await o.click('#scr-v2-pick [data-home-card]'); await sleep(900); await shot(o, '4_1台で遊ぶ');
    ok('下に小さく「ログインすると記録が残ります」', /ログインすると記録が残ります/.test(await text(o, '#scr-v2-pick [data-home-cta]'))); await o.click('#scr-v2-pick [data-home-act="pick-go"]'); await sleep(1500); ok('そのまま始まる（ログインを頼まれない）', ['scr-login', 'scr-v2-pick'].indexOf(await at(o)) === -1, await at(o));

    console.log('■ ③ 荒らされた時：/kanri');
    const m = await open('m', SP, '/dev-login'); await m.go(H + '/kanri'); await sleep(500); await shot(m, '5_管理'); ok('いまは、だれでも', /だれでも登録できる/.test(await text(m, 'body'))); ok('横にはみ出さない', !(await m.ev('document.documentElement.scrollWidth>innerWidth')));
    await m.click('button[data-act="lock"][data-on="1"]'); await m.until("!!document.querySelector('.box .code')", 5000, '合言葉が出る'); const word = await text(m, '.box .code'); ok('新しい合言葉が出る', /^[A-Z0-9]{8}$/.test(word)); await shot(m, '6_管理_合言葉');
    const c = await open('c'); await c.click('#scr-v2-home [data-home-act="make"]'); await c.until("(document.querySelector('.screen.active')||{}).id==='scr-login'", 5000, 'ログインの画面'); await c.click('#loginToggleBtn'); await sleep(300); await fill(c, TAG + 'c', PASS); await sleep(900); await shot(c, '7_登録_合言葉がいる時'); ok('合言葉の欄が出て、わけを言う', (await shown(c, '#regCode')) && /合言葉がいります/.test(await text(c, '#loginError')), await text(c, '#loginError'));
    await fill(c, TAG + 'c', PASS, word.toLowerCase()); await c.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 8000, '部屋'); ok('合言葉を入れると作れる', true); ok('前からの部屋は、消えていない', (await at(a)) === 'scr-v2-room' && (await at(g)) === 'scr-v2-room');
    await m.click('button[data-act="lock"][data-on="0"]'); await m.until("/だれでも登録できる/.test(document.body.textContent)", 5000, 'もどす'); ok('だれでもにもどせる', true);

    console.log('■ ④ 止める・パスワードを作り直す');
    await m.go(H + '/kanri?q=' + TAG + 'a'); await sleep(400); await m.click('button[data-act="stop"][data-on="1"]'); await m.until("!!document.querySelector('button[data-act=\"stop\"][data-on=\"0\"]')", 5000, '止まる'); await sleep(900); await shot(m, '8_管理_止めた'); await shot(g, '9_部屋がとじた');
    ok('その人の部屋がとじて、中の人にも伝わる', (await at(g)) !== 'scr-v2-room' && /とじ/.test(await text(g, 'body')), await at(g)); ok('ほかの人の部屋は続く', (await at(c)) === 'scr-v2-room');
    await a.go(H + '/'); await a.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-home'", 15000, '入口'); await a.click('#scr-v2-home [data-home-act="make"]'); await sleep(1200); ok('止めた人は、もう部屋を作れない（ログインからやり直し）', (await at(a)) === 'scr-login', await at(a));
    await a.ev(`(function(){ document.getElementById('loginUsername').value=${q(TAG + 'a')}; document.getElementById('loginPassword').value=${q(PASS)}; document.getElementById('loginSubmitBtn').click(); return 1; })()`); await sleep(900); ok('ログインもできない', /いま使えません/.test(await text(a, '#loginError')), await text(a, '#loginError'));
    await m.go(H + '/kanri?q=' + TAG + 'c'); await sleep(400); await m.click('button[data-act="password"]'); await sleep(250); ok('1回目は「もう1回押す」', (await text(m, 'button[data-act="password"]')) === 'もう1回押す'); await m.click('button[data-act="password"]'); await m.until("/^[A-Z0-9]{10}$/.test((document.querySelector('#say .code')||{}).textContent||'')", 5000, '新しいパスワード'); await shot(m, '10_管理_パスワード');
    const pw = await text(m, '#say .code'), r = await fetch(H + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: TAG + 'c', password: pw }) }); ok('新しいパスワードで入れる', r.ok, r.status);

    console.log('■ PC'); const p = await open('p', { width: 1440, height: 810, mobile: false, deviceScaleFactor: 1 }); await p.click('#scr-v2-home [data-home-act="make"]'); await sleep(900); await p.click('#loginToggleBtn'); await sleep(400); await shot(p, '11_登録_PC');
    const all = { a, g, o, m, c, p }; for (const n in all) ok('エラー0（' + n + '）', !all[n].logs.length, all[n].logs);
  } finally {
    await b.close(); srv.kill(); await sleep(400);
    try { const db = require('../db.js'); db.prepare("DELETE FROM matches WHERE user_id IN (SELECT id FROM users WHERE username LIKE ?)").run(TAG + '%'); db.prepare('DELETE FROM users WHERE username LIKE ?').run(TAG + '%'); } catch (e) { console.log('  （作ったアカウントを消せなかった：' + TAG + '…）'); }
  }
  console.log(bad ? '\n❌ ' + bad + '件' : '\n✅ 全部通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
