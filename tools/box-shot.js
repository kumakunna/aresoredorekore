// tools/box-shot.js — 箱の中（なにで遊ぶ？）を、本物の Chrome で5つの大きさ × 場面ごとに撮って、機械で測る（指示80 束3）
//
//   node tools/box-shot.js [--out docs/監査_指示80の画像/箱の中] [--only pc1440,sp390]
//
// 場面：箱の中・検索中・見つからない時・絞り込みを開いた所・みんなであれこれを選んだ所・ひとりのゲームを選んだ所・もどる道・ログインした人
// 測る物：横にはみ出さない／字が切れない／押せる物が画面の中にあって、ほかの物の下に隠れていない（まん中を押すと、その物に当たる）／押せる大きさ／エラー0
// あわせて通す：本物の行き来（ゲームへ行く → ブラウザの「もどる」→ 箱の中のそのゲームの所・幕が残らない・また行ける）と、ゲームの中の「あつまれへ」
// 検証用サーバー（tools/dev-server.js）を自分で立てて、終わったら止める。本番には向けない。大きさごとに別の端末で、同時に撮る。
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), { launch, sleep } = require('./cdp.js');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const OUT = path.resolve(ROOT, arg('out', 'docs/監査_指示80の画像/箱の中')), ONLY = (arg('only', '') || '').split(',').filter(Boolean);
const PORT = 3496, H = 'http://localhost:' + PORT;
const SIZES = [['sp390', 390, 844, true], ['sp360', 360, 640, true], ['pc1440', 1440, 810, false], ['pc1366', 1366, 650, false], ['pc1920', 1920, 970, false]].filter((s) => !ONLY.length || ONLY.indexOf(s[0]) !== -1);
let bad = 0; const lines = {};
const S = '#scr-v2-home ';
/** 画面の中で測る。返す物は、だめだった所の字（空なら合格） */
const MEASURE = `(function(){
  var scr=document.getElementById('scr-v2-home'), W=innerWidth, H=innerHeight, out=[], pc=scr.classList.contains('is-pc'), k=pc?parseFloat(getComputedStyle(scr).getPropertyValue('--bk')):1;
  if(document.documentElement.scrollWidth>W) out.push('横にはみ出している');
  var top=scr.querySelector('.v2-sheet.is-open'), root=top||scr, name=function(n){ return (n.textContent||n.getAttribute('aria-label')||n.className).trim().slice(0,18); };
  var seen=function(n){ var r=n.getBoundingClientRect(); return r.width>0 && r.height>0 && getComputedStyle(n).visibility!=='hidden' && !n.closest('[hidden]'); };
  root.querySelectorAll('[data-box-name],small,p,.v2-bx-dn > span,.v2-hd-ttl,.v2-btn span,.v2-bx-c,.v2-bx-lab').forEach(function(n){ if(!seen(n)||(!top&&n.closest('.v2-sheet'))) return;
    if(n.scrollWidth>n.clientWidth+1 && n.clientWidth) out.push('字が切れている：'+name(n)+' '+n.scrollWidth+'>'+n.clientWidth);
    var r=n.getBoundingClientRect(); if(!n.closest('[data-box-strip]') && (r.left<-1||r.right>W+1)) out.push('画面の外：'+name(n)); });
  var q=scr.querySelector('[data-box-q]'), c=document.createElement('canvas').getContext('2d'), ps=getComputedStyle(q,'::placeholder'); c.font=ps.fontWeight+' '+ps.fontSize+' '+ps.fontFamily; var pw=c.measureText(q.placeholder).width+q.placeholder.length*(parseFloat(ps.letterSpacing)||0);
  if(!q.value&&pw>q.clientWidth) out.push('さがす箱の字が切れている：'+Math.round(pw)+'>'+q.clientWidth);
  root.querySelectorAll('button,a,input').forEach(function(n){ if(!seen(n)||(!top&&n.closest('.v2-sheet'))||n.closest('.v2-contact')) return; var r=n.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    var roll=n.closest('[data-box-scroll]')||n.closest('[data-box-list]')||n.closest('.v2-sbody'); if(roll){ var q=roll.getBoundingClientRect(); if(y<q.top||y>q.bottom-10) return; }
    if(n.closest('[data-box-strip]')){ var s=n.closest('[data-box-strip]').getBoundingClientRect(); if(x>s.right-20) return; }
    if(r.height/k<39||r.width/k<34) out.push('小さい：'+name(n)+' '+Math.round(r.width/k)+'×'+Math.round(r.height/k));
    if(x<0||x>W||y<0||y>H){ out.push('押せる物が画面の外：'+name(n)); return; }
    var h=document.elementFromPoint(x,y); if(!h||!(n===h||n.contains(h)||h.contains(n))) out.push('下に隠れている：'+name(n)+' ← '+(h&&(h.className||h.tagName))); });
  return out.filter(function(s,i){ return out.indexOf(s)===i; });
})()`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const b = await launch({ port: 9896 });
  async function one([id, width, height, mobile]) {
    const L = lines[id] = [], ok = (what, v, x) => { if (!v) bad++; L.push((v ? '  ✅ ' : '  ❌ ') + what + (x === undefined || v ? '' : '  → ' + JSON.stringify(x))); };
    const d = await b.newDevice(id, { width, height, mobile, deviceScaleFactor: mobile ? 2 : 1 }), pc = !mobile;
    const home = "(document.querySelector('.screen.active')||{}).id==='scr-v2-home'&&!!document.querySelector('#scr-v2-home [data-box-list]')";
    const type = (q) => d.ev(`(function(){ var i=document.querySelector('${S}[data-box-q]'); i.focus(); i.value=${JSON.stringify(q)}; i.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
    const scene = async (n) => { await sleep(320); await d.shot(path.join(OUT, id + '_' + n + '.jpg')); const m = await d.ev(MEASURE); ok(n, !m.length, m); };
    const js = (s) => d.ev('(function(){' + s + ' return 1; })()');
    await d.go(H + '/js/version.js'); await js("localStorage.setItem('acac-safety-seen','1');localStorage.setItem('acac-app-prefs',JSON.stringify({fxSpeed:'skip'}));");
    await d.go(H + '/'); await d.until(home, 15000, '箱の中'); await d.ev('document.fonts.ready.then(function(){return 1})');
    ok(pc ? 'PC の形' : 'スマホの形', (await d.ev("document.querySelector('[data-box-form]').getAttribute('data-box-form')")) === (pc ? 'pc' : 'sp'));
    await scene('1_箱の中');
    await type('ろけっと'); await scene('2_検索中'); await type('ぬるぬる'); await scene('3_見つからない');
    await js(`document.querySelector('${S}[data-box-act="all"]').click();`); await js(`document.querySelector('${S}[data-v2-open="#v2BoxF"]').click();`); await scene('4_絞り込み');
    await js(`document.querySelector('${S}[data-box-set="who"][data-v="friend"]').click();document.querySelector('${S}[data-box-n]').click();`); await scene('5_友だちと');
    await js(`document.querySelector('${S}[data-box-act="reset"]').click();`);
    if (pc) for (const g of ['gakon', 'ketachigai', 'kamikiri', 'party']) { await js(`document.querySelector('${S}[data-box-id="${g}"]').click();`); await scene('6_' + g); }
    if (pc) { await type('じんろう'); await scene('7_中のゲーム'); await js(`document.querySelector('${S}[data-box-act="clear"]').click();document.querySelector('${S}[data-box-id="party"]').click();`); }
    await js("boxProbe.back({back:'ABC234'});"); await scene('8_いる部屋にもどる'); await js("boxProbe.back({});");
    // 本物の行き来：ゲームへ → ブラウザの「もどる」→ そのゲームの所・幕が残らない・また行ける
    if (pc) await js(`document.querySelector('${S}[data-box-id="gakon"]').click();`); await js(`document.querySelector('${S}[data-box-play="gakon"]').click();`); await d.until("location.pathname==='/gakon/'&&document.readyState==='complete'", 9000, 'ガコンへ'); await sleep(500);
    await js('history.back();'); await d.until(home, 12000, 'もどる'); ok('「もどる」で、そのゲームの所へ', (await d.ev('location.search')) === '?box=gakon'); await scene('9_もどった所');
    ok('そのゲームの札が、画面の中に見える', await d.ev(`(function(){ var r=document.querySelector('${S}[data-box-id="gakon"]').getBoundingClientRect(); return r.top>0&&r.bottom<innerHeight; })()`));
    ok('ロゴの幕が残っていない', await d.ev("getComputedStyle(document.getElementById('scr-door')).display==='none'"));
    await js(`document.querySelector('${S}[data-box-play="gakon"]').click();`); await d.until("location.pathname==='/gakon/'", 9000, 'また行ける'); ok('もどった後も、また行ける', true);
    // ログインした人（長い名前）
    await d.go(H + '/dev-login'); await d.go(H + '/'); await d.until(home, 15000, 'ログインした人'); if (!pc) await js(`var s=document.querySelector('${S}[data-box-scroll]');s.scrollTop=9999;`); await scene('10_ログインした人のいちばん下');
    ok('「◯◯ さんでログインしています」が見える', await d.ev(`/ログインしています/.test((document.querySelector('${S}[data-box-who]:not([hidden])')||{}).textContent||'')`));
    // 画面の移り変わりの1行（@view-transition）は、いまはゲームの側だけにある（本体には束4 の 4-3 で足す）。片方だけの間、Chrome が残す「やめました」の知らせは数えない
    const both = /@view-transition/.test(fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8')), logs = d.logs.filter((l) => both || !/ViewTransition opt-in disabled/.test(l));
    ok('エラー0', !logs.length, logs.slice(0, 3)); await d.close();
  }
  try { await Promise.all(SIZES.map((s) => one(s).catch((e) => { bad++; (lines[s[0]] = lines[s[0]] || []).push('  ❌ 止まった：' + e.message); }))); }
  finally { await b.close(); srv.kill(); }
  Object.keys(lines).forEach((k) => console.log('■ ' + k + '\n' + lines[k].join('\n')));
  console.log(bad ? '\n❌ ' + bad + '件' : '\n✅ 全部通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
