// tools/box-film.js — タイトルと動きを、本物の Chrome でコマに撮って、明るさが跳ねないか・途中で止まらないかを見る（指示80 束4）
//
//   node tools/box-film.js [--only sp,pc] [--out docs/監査_指示80の画像/動き]
//
// 場面：開いた時・スタート・札を選ぶ（PC）・ゲームを始める（ゲームのページが出るまで）・ブラウザの「もどる」・1台で遊ぶ・一覧からもどる
// 画面配信（Page.startScreencast）のコマを、場面ごとに1枚に並べる（<大きさ>_<場面>.jpg）。明るさは、コマを小さく描いた平均（0〜1）。
// 跳ねた＝始まりと終わりの**両方より 0.12 以上明るいコマ**がある（tools/flash-film.js と同じ物差し）。
// あわせて：連打・途中で「もどる」・途中で大きさが変わる、のあとに幕が残らない／長さ（ボタンを押してから終わるまで）／1コマの重さ（いちばん長い間）。
// 検証用サーバーを自分で立てて、終わったら止める。本番には向けない。
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), { launch, sleep } = require('./cdp.js');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const OUT = path.resolve(ROOT, arg('out', 'docs/監査_指示80の画像/動き')), ONLY = arg('only', 'sp,pc').split(','), PORT = 3495, H = 'http://localhost:' + PORT, S = '#scr-v2-home ';
let bad = 0; const lines = {}, 跳ね = 0.12;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const b = await launch({ port: 9895 });
  const paper = await b.newDevice('paper', { width: 1500, height: 900, mobile: false, deviceScaleFactor: 1 }); await paper.go('about:blank');
  let 紙 = Promise.resolve(); const 順に = (f) => (紙 = 紙.then(f, f));
  async function one(id) {
    const pc = id === 'pc', L = lines[id] = [], ok = (w, v, x) => { if (!v) bad++; L.push((v ? '  ✅ ' : '  ❌ ') + w + (x === undefined ? '' : '  ' + x)); };
    const d = await b.newDevice(id, pc ? { width: 1440, height: 810, mobile: false, deviceScaleFactor: 1, title: true } : { width: 390, height: 844, mobile: true, deviceScaleFactor: 2, title: true });
    const js = (s) => d.ev('(function(){' + s + '})()'), tap = (s) => js(`document.querySelector(${JSON.stringify(s)}).click(); return 1;`);
    const 静か = () => d.until("!V2Move.live()&&!document.querySelector('[data-box-veil]')", 7000, '動き終わる');
    /** fn の間のコマを撮って、1枚に並べて、明るさを見る */
    async function film(name, ms, fn, 地) {
      const F = []; const off = d.onEvent((m) => { if (m.method !== 'Page.screencastFrame') return; F.push({ t: m.params.metadata.timestamp * 1000, data: m.params.data }); d.raw('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {}); });
      await d.raw('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: pc ? 720 : 300, maxHeight: 650, everyNthFrame: 1 }); await sleep(250);
      const t0 = Date.now(); await fn(); await sleep(ms); await d.raw('Page.stopScreencast'); off();
      const use = F.filter((f) => f.t >= t0 - 60); if (!use.length) { ok(name, false, 'コマが撮れなかった'); return; }
      const v = await 順に(() => paper.ev(`(async function(){ var F=${JSON.stringify(use.map((f) => f.data))}, B=[], c=document.createElement('canvas'), g=c.getContext('2d',{willReadFrequently:true}); c.width=48; c.height=48; window.__im=[];
        for(var i=0;i<F.length;i++){ var m=new Image(); m.src='data:image/jpeg;base64,'+F[i]; await m.decode(); window.__im.push(m); g.drawImage(m,0,0,48,48); var p=g.getImageData(0,0,48,48).data,n=0; for(var k=0;k<p.length;k+=4) n+=.2126*p[k]+.7152*p[k+1]+.0722*p[k+2]; B.push(n/2304/255); }
        var pick=[]; for(var j=0;j<Math.min(12,F.length);j++) pick.push(Math.round(j*(F.length-1)/Math.max(1,Math.min(12,F.length)-1)));
        document.body.style.cssText='margin:0;background:#666'; document.body.innerHTML=''; pick.forEach(function(x){ var w=window.__im[x]; w.style.cssText='width:${pc ? 370 : 240}px;margin:2px;vertical-align:top'; document.body.appendChild(w); }); return B; })()`).then(async (B) => { await paper.shot(path.join(OUT, id + '_' + name + '.jpg')); return B; }));
      const 端 = Math.max(v[0], v[v.length - 1], 地 || 0), 最 = Math.max(...v), 間 = use.slice(1).map((f, i) => f.t - use[i].t);
      ok(name + '：明るさが跳ねない', 最 - 端 < 跳ね, 'はじめ ' + v[0].toFixed(2) + '・いちばん明るい ' + 最.toFixed(2) + '・終わり ' + v[v.length - 1].toFixed(2) + '（' + use.length + 'コマ）');
    }
    const 長さ = async (name, sel, wait, 上限) => { const ms = await d.ev(`new Promise(function(r){ document.querySelector(${JSON.stringify(sel)}).click(); var t=performance.now(), last=t, 大=0; (function f(){ var n=performance.now(); 大=Math.max(大,n-last); last=n; if(${wait}) r([Math.round(n-t),Math.round(大)]); else if(n-t>8000) r([9999,0]); else requestAnimationFrame(f); })(); })`); ok(name + '：長さ', ms[0] < 上限, ms[0] + 'ms（1コマの最長 ' + ms[1] + 'ms）'); };
    const 開く = async () => { await d.go(H + '/js/version.js'); await js("localStorage.setItem('acac-safety-seen','1');localStorage.setItem('acac-app-prefs',JSON.stringify({}));localStorage.setItem('acac-logo-day',(function(d){return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()})(new Date())); return 1;"); await d.raw('Page.navigate', { url: H + '/' }); };
    const T = "!!document.querySelector('#scr-v2-home [data-box-title]')";
    await film('1_開いた時', 1700, async () => { await 開く(); await d.until(T, 15000, 'タイトル'); }, .87);   // 絵が集まる前は、地の色だけの紙（0.87）
    const m = await js("var s=document.querySelector('[data-box-start]').getBoundingClientRect(), g=[].slice.call(document.querySelectorAll('[data-box-pick]')).map(function(n){return n.getBoundingClientRect()}), R=document.createRange(), l=(R.selectNodeContents(document.querySelector('[data-box-logo]')),[].slice.call(R.getClientRects())); return {外:g.filter(function(r){return r.left<-4||r.right>innerWidth+4||r.top<-4}).length, 題に重なる:g.filter(function(r){return l.some(function(k){return r.left<k.right-24&&r.right>k.left&&r.top<k.bottom-k.height*.16&&r.bottom>k.top})}).length, スタートに重なる:g.filter(function(r){return r.bottom>s.top+6&&r.left<s.right&&r.right>s.left}).length, 見える:s.bottom<=innerHeight&&s.top>0, 幅:document.documentElement.scrollWidth<=innerWidth};");
    ok('タイトル：絵が画面の中・題とスタートに重ならない', !m.外 && !m.題に重なる && !m.スタートに重なる && m.見える && m.幅, JSON.stringify(m)); await 静か(); await d.shot(path.join(OUT, id + '_タイトル.jpg'));
    await film('2_スタート', 900, () => tap('[data-box-start]')); await 静か(); ok('中に入った', !(await d.ev(T)));
    const h = await js("var R=document.createRange(), t=document.querySelector('#scr-v2-home .v2-hd-ttl'), q=function(s){return document.querySelector('#scr-v2-home '+s).getBoundingClientRect()}; R.selectNodeContents(t); var r=R.getBoundingClientRect(); return {行:R.getClientRects().length, もどるの右:r.left>=q('[data-box-act=\"title\"]').right-1, 歯車の左:r.right<=q('[data-v2-act=\"gear\"]').left+1};");
    ok('見出し：1行で、‹ と ⚙ に重ならない', h.行 === 1 && h.もどるの右 && h.歯車の左, JSON.stringify(h));
    if (pc) await film('3_札を選ぶ', 800, () => tap(S + '[data-box-id="gakon"]'));
    await 静か();
    await film('4_始まる', 2300, () => tap(S + '[data-box-play="gakon"]')); await d.until("location.pathname==='/gakon/'", 6000, 'ゲームへ');
    await film('5_もどる', 1500, () => js('history.back(); return 1;')); await d.until("!!document.querySelector('#scr-v2-home.active [data-box-list]')", 12000, 'もどる'); await sleep(600); await 静か();
    ok('もどった所：タイトルを出さず、そのゲームの所', !(await d.ev(T)) && (await d.ev('location.search')) === '?box=gakon'); ok('もどったあと、幕が残っていない', !(await d.ev("!!document.querySelector('[data-box-veil]')")));
    if (pc) { await tap(S + '[data-box-id="party"]'); await 静か(); }
    await film('6_1台で遊ぶ', 1000, () => tap(S + '[data-home-act="one"]')); await 静か(); ok('一覧へ', (await d.screen()) === 'scr-v2-pick');
    await film('7_一覧からもどる', 900, () => tap('#scr-v2-pick [data-home-act="pick-exit"]')); await 静か(); ok('箱の中へ', (await d.screen()) === 'scr-v2-home');
    // 長さ（コマを撮らずに）と、意地悪
    await tap(S + '[data-box-act="title"]'); await 静か(); await 長さ('スタート', '[data-box-start]', "!V2Move.live()", 1100);
    await tap(S + '[data-box-act="title"]'); await js("var s=document.querySelector('[data-box-start]'); for(var i=0;i<12;i++) s.click(); return 1;"); await sleep(900); ok('スタートを12回たたく：箱の中で止まる', (await d.screen()) === 'scr-v2-home' && !(await d.ev(T)) && (await d.ev('location.pathname')) === '/'); await 静か();
    if (pc) { await js("var r=document.querySelectorAll('#scr-v2-home [data-box-list] [data-box-id]'); for(var i=0;i<40;i++) r[i%r.length].click(); return 1;").catch(() => {}); await sleep(800); if ((await d.ev('location.pathname')) !== '/') { await js('history.back(); return 1;'); await d.until("!!document.querySelector('#scr-v2-home.active [data-box-list]')", 12000, 'もどる'); } await 静か(); ok('札を続けて押す：円が残らない', (await d.ev("document.querySelectorAll('.v2-mv-disc,.v2-mv-base').length")) === 0); }
    await js(`var q=document.querySelector('${S}[data-box-play="ketachigai"]')||document.querySelector('${S}[data-box-id="ketachigai"]'); q.click(); return 1;`); if (pc) { await sleep(60); await tap(S + '[data-box-play="ketachigai"]'); }
    await sleep(200); await d.raw('Emulation.setDeviceMetricsOverride', { width: pc ? 1300 : 390, height: pc ? 760 : 700, deviceScaleFactor: 1, mobile: !pc }); await d.until("location.pathname==='/ketachigai/'", 6000, '大きさが変わっても進む'); ok('始まる途中で大きさが変わる：止まらずゲームへ', true);
    ok('エラー0', !d.logs.length, d.logs.length ? JSON.stringify(d.logs.slice(0, 4)) : ''); await d.close();
  }
  try { await Promise.all(ONLY.map((s) => one(s).catch((e) => { bad++; (lines[s] = lines[s] || []).push('  ❌ 止まった：' + e.message); }))); } finally { await b.close(); srv.kill(); }
  Object.keys(lines).forEach((k) => console.log('■ ' + k + '\n' + lines[k].join('\n')));
  console.log(bad ? '\n❌ ' + bad + '件' : '\n✅ 全部通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
