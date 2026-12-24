// スマホの「もどる」: 遊んでいる途中に、画面を出てしまわないか。 U=サーバーの住所(vsdev.js)
const {chromium}=require('./env').pw;const U=process.env.U||'http://127.0.0.1:4391';let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++};
(async()=>{const b=await chromium.launch({executablePath:require('./env').CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio']});const c=await b.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true,locale:'ja-JP'});
  await c.addInitScript(()=>{try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta','{"tips":{"practice":1},"plays":3,"ura":1,"set":{"fs":0},"tr":{"sq1":1},"nb":["goma"]}')}catch{}});const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.route(/fonts\.g/,r=>r.abort());
  await p.goto(U+'/kamikiri/index.html?before');await p.goto('about:blank');await p.goto(U+'/kamikiri/');await p.waitForTimeout(900);
  const tap=(x,y)=>p.touchscreen.tap(x,y),back=async()=>{await p.evaluate(()=>history.back());await p.waitForTimeout(500)},st=()=>p.evaluate(()=>{const K=window.__kami;if(!K)return{url:location.href};const s=[...document.querySelectorAll('.scr')].find(e=>!e.hidden);return{run:K.G.run,ph:K.G.phase,sc:K.G.scene,sh:s?.id||'',pa:K.G.paused}});
  const cut=async k=>{const q=await p.evaluate(k=>{const K=__kami,e=K.E.find(e=>e.btn===k),v=K.view;return[e.x*v.s+v.ox,e.y*v.s+v.oy]},k);await tap(...q);await p.waitForTimeout(1900)};
  await p.tap('#bHelp');await p.waitForTimeout(300);await back();let s=await st();ok('遊び方を開いて「もどる」→ タイトル',s.sc==='title'&&!s.sh,JSON.stringify(s));
  await cut('mode');s=await st();ok('モード選び',s.sc==='modes',JSON.stringify(s));await back();await p.waitForTimeout(1200);s=await st();ok('モード選びで「もどる」→ タイトル',s.sc==='title',JSON.stringify(s));
  await cut('new');s=await st();ok('始まる',s.run&&s.ph==='play',JSON.stringify(s));await tap(200,300);await p.waitForTimeout(200);await back();s=await st();ok('遊んでいる途中の「もどる」→ ひとやすみ(画面を出ない)',s.run&&s.pa&&s.sh==='pause',JSON.stringify(s));
  await p.tap('#bGo');await p.waitForTimeout(200);s=await st();ok('つづけられる',s.run&&!s.pa,JSON.stringify(s));await back();await p.tap('#pMode').catch(()=>{});await back();s=await st();ok('ひとやすみで、もう一度「もどる」→ タイトル',!s.run&&s.sc==='title',JSON.stringify(s));
  await tap(20,400);await p.waitForTimeout(200);await back();await p.waitForTimeout(600);const u=p.url();ok('タイトルで「もどる」→ 前のページへ出る',u==='about:blank',u);
  await p.goto(U+'/kamikiri/');await p.waitForTimeout(700);await p.goBack({timeout:4000}).catch(()=>{});ok('まだ何もさわっていない時は、ふつうにもどる',!/kamikiri\/$/.test(p.url()),p.url());
  ok('エラーなし',!errs.length,JSON.stringify(errs));await b.close();console.log(ng?'NG '+ng:'ALL OK')})();
