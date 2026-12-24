// 文房具の説明(長押し・タップ)と、数えるゲージの見た目
const {SHOT}=require('./env');
const {open}=require('./lib.js');
(async()=>{let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,x);if(!v)ng++};
for(const [T,w,h,touch] of [['sp',360,740,1],['pc',1100,620,0]]){
  const {b,c,p,errs}=await open({viewport:{width:w,height:h},hasTouch:!!touch,isMobile:!!touch,deviceScaleFactor:touch?2:1});const cdp=await c.newCDPSession(p);
  await p.evaluate(()=>{const K=__kami,{G,P}=K;K.manual=true;K.META.tips=new Proxy({},{get:()=>1});K.newRun({mode:'hard',seed:4});Object.assign(G.tools,{shred:1,ryomen:2,hanko:1,compass:2,jougi:3,sen:1,dansai:1});P.hpMax=6;P.hp=4;K.startWave(7);for(let i=0;i<150;i++)K.tick(1/60);G.shT=5.4;G.chain=3;G.chainT=1;G.score=123456;K.tick(1/60);K.render()});
  await p.waitForTimeout(150);await p.screenshot({path:SHOT+`why_${T}_1.png`});
  const box=await p.evaluate(()=>{const r=document.querySelector('#hud').getBoundingClientRect(),q=[...document.querySelectorAll('#lft>*,#lf2>*,#score,#bPause')].map(e=>e.getBoundingClientRect());return{over:q.some(a=>a.right>innerWidth+1),gear:[...document.querySelectorAll('#gear span')].map(e=>e.dataset.g+':'+e.textContent+(e.className?'*':'')),lap:['#score','#chain','#bPause'].some(k=>{const a=document.querySelector('#gear').getBoundingClientRect(),b=document.querySelector(k).getBoundingClientRect();return a.right>b.left&&a.left<b.right&&a.top<b.bottom-3&&a.bottom>b.top+3})}});
  ok(T+' ゲージ',box.gear.join()==='shred:6,ryomen:8,hanko:5'&&!box.over&&!box.lap,JSON.stringify(box));
  await p.evaluate(()=>{const K=__kami;for(let i=0;i<60*6;i++){K.P.safe=9;K.tick(1/60)}});ok(T+' シュレッダーが光る',await p.evaluate(()=>document.querySelector('#gear [data-g=shred]').className==='on'));
  await p.click('#bPause');await p.waitForTimeout(100);
  const at=async s=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},s);
  const [x,y]=await at('#ownB [data-t=compass]');
  if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await p.waitForTimeout(420);ok(T+' 長押しの間に出る',await p.isVisible('#whyB'));await p.screenshot({path:SHOT+`why_${T}_2.png`});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(100);ok(T+' 離しても残る',await p.isVisible('#whyB'))}
  else{await p.mouse.move(x,y);await p.waitForTimeout(80);ok(T+' 乗せると出る',await p.isVisible('#whyB'));await p.screenshot({path:SHOT+`why_${T}_2.png`})}
  console.log(await p.innerText('#whyB'));
  for(const k of ['shred','ryomen','sen','dansai','jougi']){const [a,q]=await at(`#ownB [data-t=${k}]`);touch?await p.touchscreen.tap(a,q):await p.mouse.click(a,q);await p.waitForTimeout(40);console.log('  '+(await p.innerText('#whyB')).replace(/\n+/g,' / '))}
  const all=await p.evaluate(()=>{const K=__kami,bad=[];for(const id in K.TOOLS)for(const l of[0,1,2,3]){if(l>K.TOOLS[id].max)continue;K.G.tools[id]=l;const t=K.whyHtml(id,l).replace(/<svg.*?<\/svg>/s,'');if(/undefined|NaN|null/.test(t))bad.push(id+l+t)}return bad});ok(T+' 全部の説明に、こわれた字がない',!all.length,all.join('|').slice(0,300));
  await p.evaluate(()=>{const K=__kami;K.pause(false);K.G.tools={shred:1,ryomen:2,hanko:1,compass:2,jougi:3,sen:1,lami:1,kaza:1};K.openPick()});await p.waitForTimeout(500);const [m,n]=await at('#ownA [data-t=lami]');touch?await p.touchscreen.tap(m,n):await p.mouse.click(m,n);await p.waitForTimeout(200);await p.screenshot({path:SHOT+`why_${T}_3.png`});ok(T+' 選ぶ画面でも出る',await p.isVisible('#whyA'));
  await p.evaluate(()=>{const K=__kami;K.toTitle();K.META.tl={kaeba:3,lami:1,laser:2,compass:4,dansai:1};K.openBox('tls')});await p.evaluate(()=>document.querySelector('#bxBed [data-id=dansai]').scrollIntoView({block:'center'}));const [s,t]=await at('#bxBed [data-id=dansai]');touch?await p.touchscreen.tap(s,t):await p.mouse.click(s,t);await p.waitForTimeout(120);await p.screenshot({path:SHOT+`why_${T}_4.png`});ok(T+' 標本箱でも出る',/断裁機/.test(await p.innerText('#bxTag')),(await p.innerText('#bxTag')).slice(0,40));
  const e=errs.filter(x=>typeof x==='string');ok(T+' エラーなし',!e.length,e.join('\n'));await b.close()}
console.log(ng?'NG '+ng:'ALL OK')})();
