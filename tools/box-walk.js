// tools/box-walk.js — 箱のゲームを、本物の Chrome で通す（指示80）
//
//   node tools/box-walk.js [id…] [--out .cache/box-walk]
//
// 1本ずつ：4つの大きさの写真 → 記録を作る → 控えを送る → **記録だけ消して開き直す**（cookie は残す。iPhone の Safari が7日で消すのと同じ形）→ もどったか。
// あわせて：サーバーに人の名前が無い・ほかの端末には返らない・あつまれへ・共有・エラー0・「どうだった？」が画面の中に出て、ほかのボタンに重ならない。
// 検証用サーバー（tools/dev-server.js）を自分で立てて、終わったら止める。本番には向けない。
// ゲームを足したら、下の SEED に1行（遊んだ形の記録を、画面の中で作る式。{ make, read, want }。before … 始まりの画面がある時に押す物　ask … 何回も来た人の形にする式（before がある時だけ））
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), { launch, sleep } = require('./cdp.js'), BoxGames = require('../public/js/box-games.js');
const argv = process.argv.slice(2), oi = argv.indexOf('--out'), OUT = path.resolve(ROOT, oi === -1 ? '.cache/box-walk' : argv[oi + 1]);
const only = argv.filter((a, i) => !a.startsWith('--') && (oi === -1 || i !== oi + 1));
const PORT = 3497, H = 'http://localhost:' + PORT, NAME = 'ためしのなまえ';
const SEED = {
  gakon: { before: "document.querySelector('[data-a=start]')&&(document.querySelector('[data-a=start]').click(),1)", wait: 2600,
    make: `(function(){ S.yen=4e6; S.run=6e6; S.all=6e6; S.n[0]=30; S.name='${NAME}'; S.riv=[{name:'${NAME}2',L:3,cus:1,ach:1,p1:0,p2:0,p3:0,y:1,skin:0,uid:'abc',t:1}]; recalc(); saveNow(true); go('opt'); return 1; })()`,
    read: "[S.all>=6e6,S.n[0],S.riv.length].join()", want: 'true,30,1', ask: "(S.st.clk=9,S.st.play=2000,go('prod'),1)" },
  ketachigai: { wait: 0, make: "(function(){ Save.d.best=77; Save.d.runs=9; Save.d.words={'東京':1}; Save.put(); return 1; })()", read: "[Save.d.best,Save.d.runs].join()", want: '77,9' },
  tsundenai: { wait: 0, make: "(function(){ Save.d.pts=1234; Save.d.oil=56; Save.d.n=7; Save.put(); return 1; })()", read: "[Save.d.pts,Save.d.oil,Save.d.n].join()", want: '1234,56,7' }
};
const SIZES = [['sp', 390, 844, true], ['small', 360, 640, true], ['yoko', 844, 390, true], ['pc', 1440, 810, false]];
/** 「どうだった？」を出していい時にして（3回終わって、1分たった人）、札とほかのボタンの重なりを見る */
const ASKED = JSON.stringify({ o: 0, c: 1, d: 1, n: 3, s: 5, e: 5, t: 1, a: 1, b: 1 }), ASK = `(function(){ var c=document.querySelector('.bxask'); if(!c) return '出ていない'; var r=c.getBoundingClientRect(), out=[]; if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1) out.push('画面の外');
  var hit=function(q,p){ return Math.min(q.right,p.right)-Math.max(q.left,p.left)>1&&Math.min(q.bottom,p.bottom)-Math.max(q.top,p.top)>1; }, bs=[].slice.call(c.querySelectorAll('button'));
  bs.forEach(function(x,i){ bs.slice(i+1).forEach(function(y){ if(hit(x.getBoundingClientRect(),y.getBoundingClientRect())) out.push('札の中の「'+x.textContent+'」と「'+y.textContent+'」'); }); });
  /* 送れる一覧の中の物は、送って外へ出せればよい */
  var out2=function(b){ for(var p=b.parentElement;p;p=p.parentElement){ if(p.scrollHeight>p.clientHeight+2&&/auto|scroll/.test(getComputedStyle(p).overflowY)){ var y=p.scrollTop; b.scrollIntoView({block:'start'}); var h=hit(r,b.getBoundingClientRect()); p.scrollTop=y; return !h; } } return false; };
  [].forEach.call(document.querySelectorAll('button,a[href]'),function(b){ if(c.contains(b)||b.closest('[hidden]')) return; var q=b.getBoundingClientRect(), s=getComputedStyle(b); if(q.width>2&&q.height>2&&s.visibility!=='hidden'&&s.display!=='none'&&s.opacity!=='0'&&hit(r,q)&&!out2(b)) out.push('「'+(b.textContent||b.id).trim().slice(0,12)+'」にかぶる'); }); return out.join('・'); })()`;
let bad = 0; const ok = (what, v, x) => { if (!v) bad++; console.log((v ? '  ✅ ' : '  ❌ ') + what + (x === undefined || v ? '' : '  → ' + JSON.stringify(x))); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const b = await launch({ port: 9897 });
  try {
    for (const g of BoxGames.GAMES.filter((x) => !only.length || only.indexOf(x.id) !== -1)) {
      console.log('■ ' + g.name); const url = H + BoxGames.path(g);
      for (const [n, width, height, mobile] of SIZES) {
        const d = await b.newDevice(g.id + n, { width, height, mobile, deviceScaleFactor: mobile ? 2 : 1 }); await d.go(url); await sleep(4200); await d.shot(path.join(OUT, g.id + '_' + n + '.jpg'));
        ok(width + '×' + height + '：エラー0・横にはみ出さない', !d.logs.length && !(await d.ev('document.documentElement.scrollWidth>innerWidth')), d.logs);
        await d.ev(`(localStorage.setItem('box.count.${g.id}', '${ASKED}'),1)`); await d.go(url); await sleep(3400); if (SEED[g.id] && SEED[g.id].before) { await d.ev(SEED[g.id].before); await sleep(SEED[g.id].wait); await d.ev(SEED[g.id].make); await d.ev(SEED[g.id].ask); } await sleep(900);
        const hit = await d.ev(ASK); ok(width + '×' + height + '：「どうだった？」が出て、ほかのボタンに重ならない', hit === '', hit); await d.shot(path.join(OUT, g.id + '_ask_' + n + '.jpg')); await d.close();
      }
      const s = SEED[g.id]; if (!s) { console.log('  （記録の通しは無い：SEED に1行足す。自分の預け先を持つゲームは、そのゲームの検査で見る）'); continue; }
      const d = await b.newDevice(g.id, { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 }), q = await b.newDevice(g.id + 'other', { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
      await d.go(url); await sleep(3000); if (s.before) { await d.ev(s.before); await sleep(s.wait); } await d.ev(s.make); await sleep(300); await d.ev('(BoxKit.push(),1)'); await sleep(900);
      const kept = await d.ev(`fetch('/box/api/save/${g.id}').then(function(r){return r.text()})`); ok('控えがサーバーにある', /"ok":true,"data":\{/.test(kept), kept.slice(0, 80)); ok('控えに、人の名前が無い', kept.indexOf(NAME) === -1);
      await d.ev("(function(){ try{ RT.ready=0 }catch(e){} localStorage.clear(); sessionStorage.clear(); return 1; })()"); await d.go(url); await sleep(4800);
      const got = await d.ev(s.read); ok('記録だけ消して開き直すと、もどる', got === s.want, got); await d.shot(path.join(OUT, g.id + '_back.jpg'));
      await q.go(url); await sleep(3000); ok('ほかの端末には出ない', (await q.ev(`fetch('/box/api/save/${g.id}').then(function(r){return r.json()}).then(function(r){return r.data===null})`)) === true);
      await d.ev("(function(){ try{ go('opt') }catch(e){} return 1; })()"); await sleep(400); ok('共有を押すと、返事が出る', await d.ev("(function(){ BoxKit.share(); return new Promise(function(r){ setTimeout(function(){ r(!!document.getElementById('boxToast') || !!navigator.share); }, 500); }); })()"));
      await d.ev("(document.querySelector('[data-box-home]').click(),1)"); await sleep(1800); ok('あつまれへ', (await d.ev('location.pathname+location.search')) === '/?box=' + g.id, await d.ev('location.href')); await d.close(); await q.close();
    }
  } finally { await b.close(); srv.kill(); }
  console.log(bad ? '\n❌ ' + bad + '件' : '\n✅ 全部通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
