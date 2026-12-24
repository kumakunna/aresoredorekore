// tools/pc-shot.js — 箱の中のほかの画面（ゲームをえらぶ・待合・入る・ログイン・つぎは？・遊んでいる間）を、PC・タブレット・スマホの横向きの大きさで撮って測る（指示80 束5）
//
//   node tools/pc-shot.js [--only pick,room] [--size pc1440,ipad] [--public 別の作業フォルダの public] [--out docs/監査_指示80の画像/PCの形/今]
//
// 見本データ（tools/v2-lab）で描く。サーバーも bot も要らない。--public に前の版の public を渡すと、同じ場面の「前」が撮れる。
// 測る物（PC の形の画面だけ）：字が切れている・画面の外・ほかの物の下に隠れて押せない・まわりの色が柱の色とそろっているか・エラー0
'use strict';
const fs = require('fs'), path = require('path'), { launch, sleep } = require('./cdp.js'), { 配り手, 開く } = require('./v2-lab/open'), { SCENES } = require('./v2-lab/scenes');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const OUT = path.resolve(ROOT, arg('out', 'docs/監査_指示80の画像/PCの形/今')), PUB = arg('public') ? path.resolve(arg('public')) : null, ONLY = arg('only') ? arg('only').split(',') : null, PORT = +arg('port', 3497);
const SIZES = [['pc1440', 1440, 810, false], ['pc1366', 1366, 650, false], ['pc1920', 1920, 970, false], ['ipad', 820, 1180, true], ['yoko', 844, 390, true]].filter((s) => !arg('size') || arg('size').split(',').indexOf(s[0]) !== -1);
/** 名前, 場面, 状態, 撮る前にすること */
const 場面 = [
  ['box', 'home-e1', {}],
  ['pick', 'pick-list', {}], ['page', 'pick-page', {}], ['page-no', 'pick-page-no', {}], ['pick-one', 'pick-one', {}], ['pick-heads', 'pick-one-heads', {}],
  ['room', 'home-e3', {}], ['room-1', 'home-e3', { n: 1 }], ['room-16', 'home-e3-16', { long: true }], ['room-qr', 'home-e3-qr', {}], ['room-tv', 'home-e3-tv', {}], ['room-mem', 'home-e3-mem', {}], ['room-menu', 'home-e3-menu', {}], ['room-picked', 'home-e3-picked', {}],
  ['guest', 'home-e4', {}], ['guest-look', 'home-e4-look', {}], ['join-code', 'home-e2a', {}], ['join-name', 'home-e2b', {}], ['next', 'home-e5a', {}], ['next-guest', 'home-e5b', {}], ['next-close', 'home-e5-close', {}], ['login', 'home-e1', { go: 'scr-login' }]
];
const MEASURE = (id) => `(function(){ var out=[], scr=document.getElementById(${JSON.stringify(id)}), W=innerWidth, H=innerHeight, top=V2.topLayer(scr), root=top||scr;
  var name=function(n){ return (n.getAttribute('aria-label')||n.textContent||n.className||'').trim().slice(0,18); };
  var seen=function(n){ if(n.closest('[inert]')) return 0; var r=n.getBoundingClientRect(), s=getComputedStyle(n); return r.width&&r.height&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0; };
  root.querySelectorAll('*').forEach(function(n){ if(!seen(n)||(!top&&n.closest('.v2-sheet,.v2-dlg,.v2-bg'))) return; var own=[].some.call(n.childNodes,function(c){return c.nodeType===3&&c.nodeValue.trim()}); if(!own) return;
    if(n.scrollWidth>n.clientWidth+1&&n.clientWidth) out.push('字が切れている：'+name(n)+' '+n.scrollWidth+'>'+n.clientWidth);
    var r=n.getBoundingClientRect(); if(!n.closest('.v2-bx-strip')&&(r.left<-1||r.right>W+1)) out.push('横に外：'+name(n));
    var roll=n.closest('[data-home-list],.v2-sbody,.v2-mems-box'); if(!roll&&(r.bottom>H+1||r.top<-1)) out.push('縦に外：'+name(n)); });
  root.querySelectorAll('button,a,input').forEach(function(n){ if(!seen(n)||(!top&&n.closest('.v2-sheet,.v2-dlg'))) return; var r=n.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    var roll=n.closest('[data-home-list],.v2-sbody,.v2-bx-strip'); if(roll){ var q=roll.getBoundingClientRect(); if(y<q.top||y>q.bottom-14||x>q.right-24) return; }
    var h=document.elementFromPoint(x,y); if(!h||!(n===h||n.contains(h)||h.contains(n)||(n.tagName==='INPUT'&&h.closest('label')===n.closest('label')))) out.push('下に隠れている：'+name(n)+' ← '+(h&&(h.className||h.tagName))); });
  var A=[].slice.call(root.querySelectorAll('.v2-bx-dt,.v2-rules,.v2-bx-acts,.v2-pr-h,.v2-pr-l > *,.v2-pr-r > *')).filter(seen).map(function(n){return [n,n.getBoundingClientRect()]});
  A.forEach(function(a,i){ A.slice(i+1).forEach(function(b){ if(a[0].contains(b[0])||b[0].contains(a[0])) return; if(Math.min(a[1].right,b[1].right)-Math.max(a[1].left,b[1].left)>2&&Math.min(a[1].bottom,b[1].bottom)-Math.max(a[1].top,b[1].top)>2) out.push('重なる：'+a[0].className+' と '+b[0].className); }); });
  return out.filter(function(s,i){ return out.indexOf(s)===i; }); })()`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await 配り手(PORT, PUB || undefined), b = await launch({ port: 9897 }); let bad = 0; const lines = [];
  const play = SCENES.filter((s) => s.kind === 'phone' && /^(onaji|pt|so|qh|qn)-/.test(s.id)).filter((s, i, L) => L.findIndex((x) => x.screen === s.screen) === i).map((s) => ['play-' + s.id, s.id, {}]);
  const run = async ([size, w, h, mobile]) => {
    const d = await b.newDevice(size, { width: w, height: h, mobile, deviceScaleFactor: 1 });
    for (const [name, id, st] of 場面.concat(play)) {
      if (ONLY && !ONLY.some((o) => name.indexOf(o) === 0)) continue;
      const sc = Object.assign({}, SCENES.filter((s) => s.id === id)[0], st.go ? { go: st.go } : {}); if (!sc.id) { bad++; lines.push('❌ 場面が無い ' + id); continue; }
      try {
        await 開く(d, PORT, sc, Object.assign({ fx: 'skip' }, st)); if (sc.go) { await d.ev(`goToScreen('${sc.go}')||1`); sc.screen = sc.go; } await sleep(350); await d.shot(path.join(OUT, name + '_' + size + '.jpg'));
        const pc = await d.ev(`document.getElementById(${JSON.stringify(sc.screen)}).classList.contains('is-pc')`), m = PUB ? [] : pc ? await d.ev(MEASURE(sc.screen)) : [];
        // 5-4：柱のまわりが、柱（ページが開いていればそのページ）と同じ色
        if (!PUB && sc.kind === 'phone') { const c = await d.ev(`(function(){ var s=document.getElementById('${sc.screen}'), o=s.querySelector('.v2-ov.is-open')||s, f=function(n){ var c=getComputedStyle(n); return c.getPropertyValue('--wt').trim()+c.getPropertyValue('--wb').trim(); }; return [f(o), f(document.body)]; })()`); if (c[0] !== c[1] || !c[0]) m.push('まわりの色がちがう ' + c.join(' と ')); }
        // スマホの横向き：見出し・さがす・種類ごと巻ける（一覧が窓の大きさいっぱいまで見える）
        if (size === 'yoko' && !PUB && /^(box|pick|room)/.test(name)) { const y = await d.ev(`(function(){ var r=document.querySelector('#${sc.screen} [data-home-form="sp"], #${sc.screen} [data-box-form="sp"]'); r.scrollTop=9999; return { y:r.scrollTop, 残り:r.scrollHeight-r.clientHeight }; })()`); await sleep(150); await d.shot(path.join(OUT, name + '_' + size + '_下.jpg')); if (!(y.残り > 40 && y.y >= y.残り - 2)) m.push('横向きで巻けない ' + JSON.stringify(y)); }
        if (m.length) bad++; lines.push((m.length ? '❌ ' : '✅ ') + size + ' ' + name + (pc ? '（PC の形）' : '') + (m.length ? '\n     ' + m.slice(0, 8).join('\n     ') : ''));
      } catch (e) { bad++; lines.push('❌ ' + size + ' ' + name + '：止まった ' + e.message.slice(0, 160)); }
    }
    const L = d.logs.filter((l) => !/ViewTransition|401/.test(l)); if (L.length) { bad++; lines.push('❌ ' + size + ' エラー ' + JSON.stringify(L.slice(0, 3)).slice(0, 400)); }
    await d.close();
  };
  try { await Promise.all(SIZES.map(run)); } finally { await b.close(); srv.close(); }
  console.log(lines.sort().join('\n')); console.log(bad ? '❌ ' + bad + '件' : '✅ 全部通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
