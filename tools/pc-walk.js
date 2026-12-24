#!/usr/bin/env node
// tools/pc-walk.js — PC の進行役（1440×810）・iPad の参加者・TV を、本物のサーバーで通す（指示80 束5）
//
//   node tools/pc-walk.js [--game onaji] [--port 3498]
//
// 部屋をつくる → 人の札を押す → ゲームをえらぶ（キーとさがす。そのあいだ TV は変わらない）→ Enter で決める → 始める → 遊んでいる間の画面とまわりの色。
// 写真は docs/監査_指示80の画像/PCの形/通し/（git に入れない）
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), { launch, sleep } = require('./cdp');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const PORT = +arg('port', 3498), GAME = arg('game', 'onaji'), OUT = path.join(ROOT, 'docs/監査_指示80の画像/PCの形/通し');
let bad = 0; const ok = (what, v, x) => { if (!v) bad++; console.log((v ? '✅ ' : '❌ ') + what + (v || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const S = '(document.querySelector(".screen.active")||{}).id';
const 押す = (d, sel) => d.ev('(function(){var b=document.querySelector(' + JSON.stringify(sel) + ');if(b&&!b.disabled&&b.offsetParent!==null){b.click();return true;}return false;})()');
const 入れる = (d, sel, v) => d.ev(`(function(){var i=document.querySelector(${JSON.stringify(sel)}); i.focus(); i.value=${JSON.stringify(v)}; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
const KEYS = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, '/': 191 };
const キー = async (d, k) => { const o = { key: k, code: k === '/' ? 'Slash' : k, windowsVirtualKeyCode: KEYS[k], text: k === 'Enter' ? '\r' : k === '/' ? '/' : undefined }; await d.raw('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, o)); await d.raw('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: o.code, windowsVirtualKeyCode: KEYS[k] }); await sleep(60); };
const TVの形 = "(function(){var s=document.getElementById('scr-v2-room-tv'); return s.classList.contains('active') + s.querySelector('.v2-thd').textContent + !!s.querySelector('.v2-tqr svg') + s.querySelectorAll('.v2-tmem-nm').length; })()";
/** 画面の柱の上と下の色が、まわり（body）の塗りと同じか。theme の塗りの画面は、同じ仕組みの前の書き方なので見ない */
const まわり = "(function(){var s=document.querySelector('.screen.active'), c=getComputedStyle(s), b=getComputedStyle(document.body); return { id:s.id, around:s.classList.contains('v2-around'), 柱:c.getPropertyValue('--wt').trim()+c.getPropertyValue('--wb').trim(), 外:b.getPropertyValue('--wt').trim()+b.getPropertyValue('--wb').trim(), 絵:b.backgroundImage.slice(0,15) }; })()";

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' }), H = 'http://localhost:' + PORT, G = 'http://127.0.0.1:' + PORT;
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const b = await launch({ port: 9899 }), host = await b.newDevice('進行役PC', { width: 1440, height: 810, mobile: false, deviceScaleFactor: 1 }), guest = await b.newDevice('参加者iPad', { width: 820, height: 1180, mobile: true, deviceScaleFactor: 1 }), tv = await b.newDevice('TV', { width: 1280, height: 720, mobile: false, deviceScaleFactor: 1 }), all = [host, guest, tv];
  const shot = async (d, n) => { await sleep(500); await d.shot(path.join(OUT, n + '.jpg')); };
  const open = async (d, base, url) => { await d.go(base + '/js/version.js'); await d.ev("localStorage.setItem('acac-safety-seen','1')&&1"); await d.go(base + url); await d.until(S + "&&" + S + "!=='scr-door'", 12000, '扉'); };
  try {
    await host.go(H + '/dev-login'); await open(host, H, '/'); await 押す(host, '#scr-v2-home [data-home-act="make"]'); await host.until(S + "==='scr-v2-room'", 9000, '待合');
    const code = await host.ev("document.querySelector('#scr-v2-room .v2-ecode b').textContent");
    for (const [d, base, n] of [[guest, G, 'ひろ']]) { await open(d, base, '/?room=' + code); await d.until("!!document.querySelector('#scr-v2-join [data-home-name]')", 9000, '名前'); await 入れる(d, '#scr-v2-join [data-home-name]', n); await 押す(d, '#scr-v2-join [data-home-act="join-go"]'); await d.until(S + "==='scr-v2-room'", 9000, '参加者の待合'); }
    const third = await b.newDevice('参加者PC', { width: 1366, height: 650, mobile: false, deviceScaleFactor: 1 }); all.push(third); await open(third, G, '/?room=' + code); await third.until("!!document.querySelector('#scr-v2-join [data-home-name]')", 9000, '名前'); await 入れる(third, '#scr-v2-join [data-home-name]', 'ちか'); await キー(third, 'Enter'); await sleep(300); if (await third.ev(S) !== 'scr-v2-room') await 押す(third, '#scr-v2-join [data-home-act="join-go"]'); await third.until(S + "==='scr-v2-room'", 9000, 'PC の参加者の待合');
    await open(tv, H, '/tv'); await tv.until("!!document.querySelector('#scr-v2-join [data-home-code]')", 9000, 'TV のコード'); ok('TV として入る画面は、PC の形でない', !(await tv.ev("document.querySelector('#scr-v2-join').classList.contains('is-pc')"))); await shot(tv, '00_TVの入る画面');
    await 入れる(tv, '#scr-v2-join [data-home-code]', code); await 押す(tv, '#scr-v2-join [data-home-act="code-go"]'); await tv.until(S + "==='scr-v2-room-tv'", 9000, 'TV の待合'); await sleep(600);
    ok('進行役は PC の形', await host.ev("document.querySelector('#scr-v2-room').classList.contains('is-pc')")); ok('入った人 3人', (await host.ev("document.querySelectorAll('#scr-v2-room .v2-mem').length")) === 3);
    await shot(host, '01_待合_進行役'); await shot(third, '02_待合_参加者PC'); await shot(tv, '03_待合_TV');
    await host.click ? await host.click('#scr-v2-room .v2-mem[data-v2-open]') : await 押す(host, '#scr-v2-room .v2-mem[data-v2-open]'); await sleep(400);
    ok('人の札を押すと、枠が開く', await host.ev("!!document.querySelector('#scr-v2-room .v2-sheet.is-open')")); await shot(host, '04_人の札'); await キー(host, 'Escape'); await sleep(400); ok('Esc で枠が閉じる', !(await host.ev("!!document.querySelector('#scr-v2-room .v2-sheet.is-open')")));
    const 前 = await tv.ev(TVの形); await 押す(host, '#scr-v2-room [data-home-act="room-pick"]'); await host.until(S + "==='scr-v2-pick'", 9000, 'えらぶ');
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', '/']) await キー(host, k); await shot(host, '05_えらぶ'); ok('えらんでいる間、TV は変わらない', (await tv.ev(TVの形)) === 前);
    ok('まわりの色が、柱と同じ', await host.ev(まわり).then((m) => m.柱 === m.外 && /gradient/.test(m.絵)));
    const 名 = { onaji: 'みんなと同じ', pittari: 'ぴったり', soroe: 'そろえて', bakudan: 'ばくだん' }[GAME]; await 入れる(host, '#scr-v2-pick [data-box-q]', 名); await sleep(400);
    ok('さがすと1本になる', (await host.ev("[].map.call(document.querySelectorAll('#scr-v2-pick [data-home-card]'),function(n){return n.dataset.homeId}).join()")) === GAME); await shot(host, '06_さがす');
    await キー(host, 'Enter');
    for (let i = 0; i < 160; i++) {   // 決める → ルール → 準備OK → 始める → 遊ぶ画面
      const s = await host.ev(S); if (new RegExp('^scr-v2-' + GAME + '$').test(s)) break;
      for (const d of [host, guest, third]) for (const q of ['#gameNextBtn', '#modeAutoBtn', '#modeNextBtn', '#rulesStartBtn', '.screen.active [data-home-act="room-ready"]', '#rtRulesOkBtn', '#rtReadyBtn', '.screen.active #rtStartBtn', '.screen.active [data-home-act="room-start"]']) await 押す(d, q);
      if (i === 8) await shot(host, '07_ルール'); if (i % 20 === 19) console.log('  …', s, await host.ev("[].filter.call(document.querySelectorAll('.screen.active button'),function(b){return b.offsetParent}).map(function(b){return b.id||b.dataset.homeAct||b.textContent.trim().slice(0,10)}).join(' / ')")); await sleep(250);
    }
    const s = await host.ev(S); ok('遊ぶ画面まで行けた', s === 'scr-v2-' + GAME, s); await sleep(1500);
    for (const [d, n] of [[host, '08_遊ぶ_進行役PC'], [guest, '09_遊ぶ_iPad'], [third, '10_遊ぶ_参加者PC']]) { const m = await d.ev(まわり); ok(n + '：まわりの色が柱と同じ', m.around && m.柱 === m.外 && m.柱.length > 5, m); await d.shot(path.join(OUT, n + '.jpg')); }
    ok('TV の body は、塗りを変えていない', !(await tv.ev("!!document.querySelector('.v2-around.active')"))); await shot(tv, '11_遊ぶ_TV');
    all.forEach((d) => ok(d.name + '：エラー0', !d.logs.length, d.logs.slice(0, 3)));
  } catch (e) { bad++; console.log('❌ 止まった：' + e.message); for (const d of all) try { await d.shot(path.join(OUT, '99_' + d.name + '.jpg')); console.log('   ', d.name, await d.ev(S)); } catch (x) { /* 撮れない */ } }
  finally { await b.close(); srv.kill(); }
  console.log(bad ? '❌ ' + bad + '件' : '✅ 通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})();
