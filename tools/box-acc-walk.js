// tools/box-acc-walk.js — ガコンの「スマホと PC で続きから」を、本物の Chrome 2台で通す（指示80 の続き・2026-12-25）
//
//   node tools/box-acc-walk.js [--out .cache/box-acc-walk]
//
// 見る所：ゲームの中だけでアカウントを作れる・PC の最初の画面から入ると続きになる・交互にさわっても選ばされない・両方で別々に遊んだ時だけ選ぶ・
//         ログアウト・ログインが切れた・新しいアカウントを作った人の記録が消えない・最初からやり直す・同じブラウザで2枚・ログインしない人は今まで通り。
// どちらの続きにするかの決まりそのもの（でたらめに何千回も）は tests/box-acc.js、サーバーの側は tests/box-save.js。
// 検証用サーバー（tools/dev-server.js）を自分で立てて、終わったら止める。本番には向けない。
'use strict';
const path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), { launch, sleep } = require('./cdp.js');
const oi = process.argv.indexOf('--out'), OUT = path.resolve(ROOT, oi === -1 ? '.cache/box-acc-walk' : process.argv[oi + 1]);
const PORT = 3498, H = 'http://localhost:' + PORT, URL_ = H + '/gakon/', T = String(Date.now()).slice(-7), PW = 'tameshi-' + T;
let bad = 0, n = 0; const ok = (what, v, x) => { n++; if (!v) bad++; console.log((v ? '  ✅ ' : '  ❌ ') + what + (x === undefined || v ? '' : '  → ' + JSON.stringify(x))); };
const SP = { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 }, PC = { width: 1440, height: 810, mobile: false, deviceScaleFactor: 1 };

(async () => {
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const b = await launch({ port: 9898 }), all = [];
  /** 1台。よく使う動きを足す */
  async function dev(name, size) {
    const d = await b.newDevice(name, size); all.push(d);
    d.shoot = (f) => d.shot(path.join(OUT, f + '.jpg'));
    d.open = async () => { await d.go(URL_); await d.until("typeof S!=='undefined'&&!!S&&!!RT.ready&&!HOLD", 8000, 'ガコンが開く'); await sleep(300); };
    d.press = async (k) => { const c = await d.ev("(function(){var r=app.cv.getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.62}})()"); for (let i = 0; i < k; i++) { await d.tapAt(c.x, c.y); await sleep(180); } };
    d.begin = async () => { await d.tap('[data-a=start]'); await d.until("S.tut&&!document.querySelector('#intro.on')", 6000, '始まる'); await sleep(200); };
    d.seed = (js) => d.ev('(function(){S.yen=4e6;S.run=S.era=S.all=6e6;S.n[0]=30;S.st.play=400;' + (js || '') + 'recalc();played();saveNow(true);return 1})()').then(() => sleep(400));
    d.settings = async () => { await d.ev("(closeM(),go('opt'),1)"); await sleep(300); };
    d.form = async (make, user, pw) => { await sleep(300); if (make) { await d.tap('[data-a=acmode][data-d="1"]'); await sleep(150); } await d.tap('#acu'); await d.ev('(document.querySelector("#acu").select(),1)'); await d.cdp('Input.insertText', { text: user }); await d.tap('#acp'); await d.ev('(document.querySelector("#acp").select(),1)'); await d.cdp('Input.insertText', { text: pw }); await d.tap('#acb'); await sleep(1300); };
    d.state = () => d.ev('AC.state()'); d.asks = () => d.ev("!!document.querySelector('#modal [data-a=acpick]')"); d.intro = () => d.ev("document.querySelector('#intro').classList.contains('on')");
    d.net = (off) => d.cdp('Network.emulateNetworkConditions', { offline: !!off, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); d.forget = () => d.cdp('Network.clearBrowserCookies');
    await d.cdp('Network.enable'); return d;
  }
  try {
    console.log('■ ログインしない人は、今まで通り');
    const a = await dev('スマホ', SP); await a.open(); await a.shoot('01_sp_start'); ok('最初の画面に「ログインして、続きから」', await a.ev("!!document.querySelector('#intro button.sub')")); await a.begin(); await a.press(6);
    await a.seed("S.name='ためしのなまえ';S.riv=[{name:'ともだちのなまえ',L:5,cus:3,ach:2,p1:0,p2:0,p3:0,y:1,skin:0,uid:'zz9',t:1}];"); ok('遊べて、ログインの印は無い', (await a.state()).st === 'off' && await a.ev('S.st.clk') === 6);

    console.log('■ ゲームの中だけで、アカウントを作る'); const U = 'walk' + T;
    await a.settings(); await a.shoot('02_sp_settings'); await a.tap('.acc [data-a=acopen]'); await a.form(false, U, 'chigau'); ok('まちがえると、わけが出る', /ちがう/.test(await a.ev("document.querySelector('#ace').textContent"))); await a.shoot('03_sp_login');
    await a.form(true, U, PW); ok('作れて、そのまま入る', (await a.state()).st === 'on', await a.state()); const sv = await a.ev("fetch('/box/api/save/gakon').then(function(r){return r.text()})"); ok('サーバーに、人が打った名前が無い', sv.indexOf('なまえ') === -1 && /"user":\{/.test(sv)); ok('画面の名前は、そのまま', /ためしのなまえともだちのなまえ/.test(await a.ev('S.name+S.riv[0].name'))); await a.shoot('04_sp_on');

    console.log('■ PC で続きから'); const q = await dev('PC', PC); await q.open(); await q.tap('#intro button.sub'); await q.shoot('05_pc_login'); await q.form(false, U, PW); ok('最初の画面から入ると、続きから始まる', !(await q.intro()) && await q.ev('S.n[0]') === 30, await q.state()); await q.shoot('06_pc_go');
    for (let i = 1; i <= 2; i++) {
      await a.press(3); const x = await a.ev('S.st.clk'); await sleep(11500); await q.press(1); await sleep(700); const y = await q.ev('S.st.clk'); ok(i + '回目：スマホで押す → PC を押すと、スマホの続き。選ばされない', y >= x && !(await q.asks()), [x, y]);
      await q.press(3); const z = await q.ev('S.st.clk'); await sleep(11500); await a.press(1); await sleep(700); const w = await a.ev('S.st.clk'); ok(i + '回目：PC で押す → スマホを押すと、PC の続き。選ばされない', w >= z && !(await a.asks()), [z, w]); await sleep(5500);
    }

    console.log('■ 両方で別々に遊んだ時だけ、選ぶ'); await a.net(true); await a.ev('(S.n[4]=7,S.all*=3,recalc(),1)'); await a.press(2); await a.ev('(saveNow(true),1)'); await sleep(500); ok('つながらない印', (await a.state()).st === 'far'); await q.ev('(S.n[5]=2,recalc(),1)'); await q.press(2); await q.ev('(saveNow(true),1)'); await sleep(600);
    await a.net(false); await a.ev('(ACT.acretry(),1)'); await sleep(900); ok('選ぶ画面が出る', await a.asks()); await a.shoot('07_sp_ask'); const p0 = await a.ev('S.st.play'); await sleep(700); ok('選ぶまで、進まない', await a.ev('S.st.play') === p0);
    await a.tap('[data-a=acpick][data-d=mine]'); await sleep(900); ok('えらんだ方で続く', await a.ev('S.n[4]===7&&S.n[5]===0') && (await a.state()).st === 'on'); await q.ev('AC.open()'); await sleep(500); ok('もう1台も、えらんだ方になる', await q.ev('S.n[4]===7&&S.n[5]===0') && !(await q.asks()));

    console.log('■ 同じブラウザで2枚'); await q.ev("new Promise(function(r){var f=document.createElement('iframe');f.id='two';f.src='/gakon/';f.style.cssText='position:fixed;right:0;top:0;width:390px;height:700px;z-index:99';f.onload=function(){setTimeout(r,1500)};document.body.append(f)})");
    ok('2枚目が進み、1枚目は止まる', await q.ev("AWAY===1&&document.querySelector('#two').contentWindow.eval('!AWAY&&S.n[4]===7')")); await q.shoot('08_pc_two'); await q.ev("(document.querySelector('#two').contentWindow.eval('S.n[6]=2;recalc();0'),1)"); await q.ev("(document.querySelector('[data-a=tabgo]').click(),1)"); await sleep(900);
    ok('「ここで続ける」で、2枚目の最後の分まで入って入れかわる', await q.ev("!AWAY&&S.n[6]===2&&document.querySelector('#two').contentWindow.eval('AWAY')===1")); await q.ev("(document.querySelector('#two').remove(),1)");

    console.log('■ ログアウト・ログインが切れた・新しいアカウント'); await q.settings(); await q.tap('[data-a=acout]'); await sleep(300); await q.tap('[data-a=acoutgo]'); await sleep(1100); ok('ログアウトすると、この端末には残らない', await q.intro() && await q.ev("JSON.parse(localStorage['gakon.save.v1']).all===0")); await q.open(); ok('開き直しても、出てこない', await q.ev('S.all') === 0);
    await a.ev('(saveNow(true),1)'); await sleep(500); await a.forget(); await a.open(); ok('ログインが切れても、遊べる', (await a.state()).st === 'lost' && await a.ev('S.n[4]') === 7); await a.settings(); await a.shoot('09_sp_lost'); await a.tap('.acc [data-a=acopen]'); await a.form(true, U + 'b', PW); ok('新しいアカウントを作っても、だまって消さずに聞く', await a.asks() && await a.ev('S.n[4]') === 7); await a.shoot('10_sp_carry');
    await a.tap('[data-a=acpick][data-d=mine]'); await sleep(900); ok('引き継げる', await a.ev('S.n[4]') === 7 && (await a.state()).name === U + 'b');

    console.log('■ 最初からやり直す'); await a.ev('(ACT.wipe(),1)'); await sleep(200); await a.tap('[data-a=wipego]'); await sleep(400); await a.begin(); const t0 = await a.ev('S.st.play'); await sleep(800); ok('まっさらになって、動く', await a.ev('S.all') < 1000 && await a.ev('S.st.play') > t0); await a.ev('(saveNow(true),1)'); await sleep(500); await a.open(); ok('開き直しても、前の記録は出てこない', await a.ev('S.all') < 1000);
    await a.ev('(S.p2=2,S.p1=3,ACT.sleepgo("0"),1)'); ok('夢に入って、目を覚ませる', await a.ev('S.dream') === 0 && await a.ev('(ACT.wake(),S.dream)') === -1);
    all.forEach((d) => ok(d.name + '：エラー0', !d.logs.length, d.logs.slice(0, 3)));
  } finally { await b.close(); srv.kill(); }
  console.log(bad ? '\n❌ ' + bad + '件' : '\n✅ 全部通った（' + n + '件）　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
