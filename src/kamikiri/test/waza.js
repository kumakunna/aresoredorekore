// 切り抜き・乱れ切り・文鎮落とし・紙一重を、本物のマウスと指で
const {SHOT}=require('./env');
const {open}=require('./lib.js');(async()=>{let ng=0;const ok=(t,v,x='')=>{console.log((v?'○ ':'× ')+t,x);if(!v)ng++};
for(const touch of [0,1]){const {b,c,p,errs}=await open(touch?{viewport:{width:412,height:915},hasTouch:true,isMobile:true,deviceScaleFactor:1.5}:{viewport:{width:1280,height:720}});
  console.log(touch?'--- 指':'--- マウス');
  await p.evaluate(()=>{const K=__kami;K.META.tips=new Proxy({},{get:()=>1});K.META.plays=5;K.newRun({mode:'normal'});K.G.wz=0});await p.waitForTimeout(2600);
  // 決まった場所に紙を置く
  const put=()=>p.evaluate(()=>{const K=__kami,{G,P}=K;for(const e of K.E)e.dead=true;G.dir.q=[];P.x=K.W*.5;P.y=K.H*.85;G.wz=1;P.safe=30;const cx=K.W*.5,cy=K.H*.42;for(let i=0;i<9;i++){const a=i/9*6.283,r=i%2?26:52;K.spawn('sq',cx+Math.cos(a)*r,cy+Math.sin(a)*r,{now:true,calm:60}).stun=60}K.spawn('sq',K.W*.12,K.H*.12,{now:true,calm:60}).stun=60;return{cx:cx*K.view.s+K.view.ox,cy:cy*K.view.s+K.view.oy,s:K.view.s,k:G.st.kills}});
  const hasSpawn=await p.evaluate(()=>typeof __kami.spawn==='function');if(!hasSpawn){console.log('spawn が出ていない');process.exit(1)}
  let q=await put();await p.waitForTimeout(150);
  const vis=await p.evaluate(()=>{const e=document.querySelector('#wz'),r=e.getBoundingClientRect();return{on:e.classList.contains('on'),h:e.hidden,x:r.x+r.width/2,y:r.y+r.height/2}});ok('ボタンが光る',vis.on&&!vis.h);await p.screenshot({path:SHOT+`wz${touch}a.png`});
  if(touch)await p.touchscreen.tap(vis.x,vis.y);else await p.keyboard.press('Space');await p.waitForTimeout(260);ok('時間が止まる',await p.evaluate(()=>__kami.WZ.on&&__kami.G.ts<.05),await p.evaluate(()=>__kami.G.ts.toFixed(3)));await p.screenshot({path:SHOT+`wz${touch}b.png`});
  const R=92*q.s,pt=a=>[q.cx+Math.cos(a)*R,q.cy+Math.sin(a)*R];
  if(touch){const s=await c.newCDPSession(p),T=(type,x,y)=>s.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});await T('touchStart',...pt(-1.5));for(let i=1;i<=17;i++){await T('touchMove',...pt(-1.5+i*.3));if(i===13)await p.screenshot({path:SHOT+`wz${touch}c.png`});await p.waitForTimeout(12)}if(await p.evaluate(()=>__kami.WZ.on)){for(let i=18;i<22;i++){await T('touchMove',...pt(-1.5+i*.3));await p.waitForTimeout(12)}}await T('touchEnd')}
  else{await p.mouse.move(...pt(-1.5));await p.mouse.down();for(let i=1;i<=22;i++){await p.mouse.move(...pt(-1.5+i*.3));if(i===13)await p.screenshot({path:SHOT+`wz${touch}c.png`});await p.waitForTimeout(12)}await p.mouse.up()}
  await p.waitForTimeout(430);await p.screenshot({path:SHOT+`wz${touch}d.png`});await p.waitForTimeout(700);
  const r=await p.evaluate(()=>({k:__kami.G.st.kills,n:__kami.G.st.maxN,l:__kami.E.filter(e=>!e.dead).length,wz:__kami.G.wz,w:__kami.G.st.waza,on:__kami.WZ.on}));ok('囲んだ9枚が切れて、外の1枚は残る',r.k-q.k===9&&r.l===1,JSON.stringify(r));ok('ゲージは使い切る',r.wz<.05&&r.w===1&&!r.on);
  // 乱れ切り・文鎮落とし
  q=await put();await p.evaluate(()=>{const K=__kami,r=K.bugRec(K.P.bug.id);r.k=700;r.w='midare'});await p.waitForTimeout(120);await p.evaluate(()=>__kami.wzGo());await p.waitForTimeout(180);await p.screenshot({path:SHOT+`wz${touch}e.png`});await p.waitForTimeout(800);const m=await p.evaluate(()=>__kami.G.st.kills);ok('乱れ切りで8枚',m-q.k>=8,m-q.k);
  q=await put();await p.evaluate(()=>{const K=__kami;K.bugRec(K.P.bug.id).w='omori'});await p.waitForTimeout(100);await p.evaluate(()=>__kami.wzGo());await p.waitForTimeout(450);await p.screenshot({path:SHOT+`wz${touch}f.png`});ok('文鎮で、まわりが遅くなる',await p.evaluate(()=>__kami.G.ts<.2&&__kami.G.omo>2));await p.waitForTimeout(3000);ok('3秒でもどる',await p.evaluate(()=>!(__kami.G.omo>0)));
  // かき直し・時間切れ・ポーズ
  await put();await p.evaluate(()=>{const K=__kami;K.bugRec(K.P.bug.id).w='nuki'});await p.waitForTimeout(100);await p.evaluate(()=>__kami.wzGo());await p.waitForTimeout(4200);ok('かかなければ、4秒でもどる(ゲージは残る)',await p.evaluate(()=>!__kami.WZ.on&&__kami.G.wz===1));
  await p.evaluate(()=>__kami.wzGo());await p.waitForTimeout(100);await p.click('#bPause');ok('ポーズで取りやめ',await p.evaluate(()=>!__kami.WZ.on&&__kami.G.paused&&__kami.G.wz===1));await p.click('#bGo');
  // 紙一重
  await put();const h=await p.evaluate(()=>{const K=__kami,{G,P}=K;for(const e of K.E)e.dead=true;G.wz=0;P.safe=0;P.grace=0;P.kc=0;P.ch=3;K.spawn('sq',P.x+27,P.y,{now:true});const c=K.closeCall();K.fireDash(-1,0,120);return{c,near:G.st.near,wz:G.wz}});ok('紙一重',h.c&&h.near===1&&h.wz>.15,JSON.stringify(h));await p.waitForTimeout(200);await p.screenshot({path:SHOT+`wz${touch}g.png`});
  ok('エラーなし',!errs.filter(x=>typeof x==='string').length,errs.filter(x=>typeof x==='string').join(' / '));await b.close()}
console.log(ng?'だめ '+ng:'ALL OK');process.exit(ng?1:0)})();
