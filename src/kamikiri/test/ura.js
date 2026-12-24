// 裏モード: タイトルでカミキリを回すと、マットが裏返る。 node ura.js pc|sp
const {SHOT}=require('./env');
const {open}=require('./lib.js');
(async()=>{const phone=process.argv[2]!=='pc',out=SHOT+'ura_'+(phone?'sp':'pc')+'_';
  const {b,c,p,errs}=await open({viewport:phone?{width:390,height:780}:{width:1280,height:720},hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1});
  const ok=(n,v,x='')=>console.log(v?'○':'×',n,x);const st=()=>p.evaluate(()=>{const K=__kami;return{scene:K.G.scene,go:K.G.go,flip:!!K.G.flip,vort:!!K.G.vort,phase:K.G.phase,mode:K.G.mode,mat:K.G.mat.bg,ura:K.META.ura,e:K.E.map(e=>e.btn).filter(Boolean).join()}});
  const pos=()=>p.evaluate(()=>{const K=__kami,v=K.view;return[K.P.x*v.s+v.ox,K.P.y*v.s+v.oy]});
  const cdp=await c.newCDPSession(p);let down=false;const touch=async(t,x,y)=>phone?cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:t==='touchEnd'?[]:[{x,y,id:1}]}):t==='touchStart'?(await p.mouse.move(x,y),await p.mouse.down()):t==='touchEnd'?p.mouse.up():p.mouse.move(x,y);
  await p.waitForTimeout(900);let[x,y]=await pos();
  // 3回だけ回してやめる → 何も起きず、もとにもどる
  const spin=async(turns,ms,r=62)=>{const n=Math.round(turns*18);for(let i=0;i<=n;i++){const a=i/18*Math.PI*2;await touch('touchMove',x+Math.cos(a)*r,y+Math.sin(a)*r);await p.waitForTimeout(ms)}};
  const e0=await p.evaluate(()=>__kami.E.filter(e=>e.btn).map(e=>[Math.round(e.x),Math.round(e.y)]).join('|'));
  await touch('touchStart',x+62,y);await spin(4,12);await p.screenshot({path:out+'1.png'});const mid=await p.evaluate(()=>__kami.E.filter(e=>e.btn).map(e=>[Math.round(e.x),Math.round(e.y)]).join('|'));ok('回すと、台の紙が引きずられる',mid!==e0);
  await touch('touchMove',x,y+4);await touch('touchEnd');await p.waitForTimeout(3500);let s=await st();ok('4回でやめると、何も起きない',s.scene==='title'&&!s.go,JSON.stringify(s));
  ok('紙が元の場所にもどる',await p.evaluate(()=>__kami.E.filter(e=>e.btn).map(e=>[Math.round(e.x),Math.round(e.y)]).join('|'))===e0);
  [x,y]=await pos();await touch('touchStart',x+62,y);let t0=Date.now(),hit=false;for(let k=0;k<22&&!hit;k++){await spin(1,10);s=await st();if(k===6)await p.screenshot({path:out+'2.png'});hit=s.vort||s.flip||s.scene==='ura'}ok('回しつづけると、裏返りはじめる',hit,((Date.now()-t0)/1000).toFixed(1)+'秒');
  await p.waitForTimeout(500);await p.screenshot({path:out+'3.png'});await touch('touchEnd');for(let i=0;i<14;i++){await p.waitForTimeout(90);s=await st();if(s.flip){await p.screenshot({path:out+'4.png'});break}}
  await p.waitForTimeout(1900);s=await st();ok('裏の面が出た',s.scene==='ura'&&!s.go&&s.ura===1,JSON.stringify(s));await p.screenshot({path:out+'5.png'});
  // もどる → モード選びに「裏」がふえている
  const cut=async k=>{const q=await p.evaluate(k=>{const K=__kami,e=K.E.find(e=>e.btn===k),v=K.view;return e&&[e.x*v.s+v.ox,e.y*v.s+v.oy]},k);if(!q)return ok('札がない '+k,false);phone?await p.touchscreen.tap(...q):await p.mouse.click(...q)};
  await cut('front');await p.waitForTimeout(2600);s=await st();ok('表にもどれる',s.scene==='title'&&!s.go&&s.mat==='#17695a',JSON.stringify(s));await p.screenshot({path:out+'6.png'});
  await cut('mode');await p.waitForTimeout(2200);s=await st();ok('モード選びに「裏」がある',/\bura\b/.test(s.e),s.e);await p.screenshot({path:out+'7.png'});await cut('ura');await p.waitForTimeout(2800);s=await st();ok('そこからも入れる',s.scene==='ura'&&!s.go,JSON.stringify(s));
  await cut('u:ultra');await p.waitForTimeout(2200);s=await st();ok('ウルトラハードが始まる',s.phase==='pick'&&s.mode==='ultra',JSON.stringify(s));await p.screenshot({path:out+'8.png'});
  for(let i=0;i<3;i++){await p.click('#cards .card:not(.half)');await p.waitForTimeout(900)}await p.waitForTimeout(3000);await p.screenshot({path:out+'9.png'});s=await st();ok('3つ選ぶと1枚目',s.phase==='play',JSON.stringify(await p.evaluate(()=>[__kami.G.wave,__kami.FL.length,__kami.left()])));
  await p.reload();await p.waitForTimeout(1200);ok('見つけたことを、おぼえている',(await st()).ura===1);ok('エラーなし',!errs.filter(x=>typeof x==='string').length,errs.filter(x=>typeof x==='string').join('\n'));await b.close()})();
