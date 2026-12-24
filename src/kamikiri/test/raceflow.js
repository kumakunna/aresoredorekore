// レース(1人)の通し: モードの札→コース選び→ゴール→記録・メダル・分身→もう一度→向きを変える→一時停止→日替わり
const {SHOT}=require('./env');
const {open}=require('./lib.js');const fs=require('fs');
let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++};
(async()=>{for(const phone of[true,false]){console.log(phone?'■ スマホ':'■ PC');
  const {b,c,p,errs}=await open({viewport:phone?{width:390,height:780}:{width:1280,height:720},deviceScaleFactor:1,hasTouch:phone,isMobile:phone,init:()=>{try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta','{"tips":{"practice":1},"plays":3}')}catch{}}});
  const bot=()=>p.addScriptTag({content:fs.readFileSync(__dirname+'/racebot.js','utf8')});await bot();
  const run=(f,a)=>p.evaluate(f,a);await run(()=>{window.step=(s,f)=>{const K=__kami;K.manual=true;let t=0;while(t<s){if(f?.())return t;K.tick(1/60);t+=1/60}return-1};window.go=(k,till,max=400)=>{const K=__kami,bt=raceBot(k);return step(max,()=>{if(K.G.phase!=='play'||K.RC.pd>=till)return true;bt(1/60)})}});
  // コース選びから始める
  await run(()=>{const K=__kami;K.toTitle();document.querySelector('#menu').hidden=true;K.buildCourses();step(1.4);K.render()});await p.screenshot({path:SHOT+`rf_${phone?'sp':'pc'}_0.png`});
  const st=()=>run(()=>{const K=__kami,G=K.G;return{run:G.run,mode:G.mode,course:G.course,phase:G.phase,scene:G.scene,rst:K.RC?.st,D:K.RC&&Math.round(K.RC.D),pd:K.RC&&Math.round(K.RC.pd),t:K.RC&&+K.RC.t.toFixed(2),gh:!!K.RC?.gh,rec:JSON.parse(JSON.stringify(K.META.rec.race||{})),rd:K.META.rd,wave:document.querySelector('#wave').textContent,marks:document.querySelector('#marks').children.length,rs:document.querySelector('#rScore').innerText.replace(/\n/g,' '),rb:document.querySelector('#rBest').innerText,rw:document.querySelector('#rWave').innerText,rn:document.querySelector('#rNew').innerText,W:Math.round(K.W),H:Math.round(K.H),hp:K.P.hp}});
  await p.waitForTimeout(450);      // 画面の広さが変わった直後は、本当の時間で0.3秒待ってから始まる
  await run(()=>{const K=__kami,e=K.E.find(e=>e.btn==='c:1');K.begin('c:1');step(3,()=>K.G.run)});let s=await st();ok('コースの札から始まる',s.run&&s.mode==='race'&&s.course===1,JSON.stringify(s));
  const pre=await run(()=>{const K=__kami;K.fireDash?.(1,0);step(.5);return{x:K.RC.pd,w:K.RC.w}});ok('3・2・1の間は、飛べない',pre.x<5&&pre.w>2,JSON.stringify(pre));
  await run(()=>{step(4,()=>__kami.RC.st==='go')});s=await st();ok('数え終わると始まり、時計は0から',s.rst==='go'&&s.t<.1,JSON.stringify(s));ok('あと何mか出る',/あと5\.8m|あと5\.[78]m/.test(s.wave),s.wave);
  await run(()=>go('average',5000));s=await st();ok('時計と進みぐあいが動く',s.t>3&&s.pd>=4900,JSON.stringify(s));
  // 一時停止
  await run(()=>{const K=__kami;K.pause(true)});const t0=(await st()).t;await run(()=>step(2));const t1=(await st()).t;ok('一時停止で、時計も止まる',t0===t1&&await p.isVisible('#pause'),`${t0} ${t1}`);await run(()=>__kami.pause(false));
  // 向きを変える(進んだ所が変わらない)
  const a=await st();await p.setViewportSize(phone?{width:800,height:370}:{width:640,height:820});await p.waitForTimeout(400);await run(()=>{step(.05);__kami.render()});const q=await st();ok('向きを変えても、進んだ所は変わらず、マットは画面の中におさまる',Math.abs(q.pd-a.pd)<200&&q.rst==='go'&&await run(()=>{const v=__kami.view;return v.ox>=-1&&v.ox+__kami.W*v.s<=innerWidth+1&&v.oy+__kami.H*v.s<=innerHeight+1}),JSON.stringify([a.pd,q.pd,a.W,a.H,q.W,q.H]));await p.screenshot({path:SHOT+`rf_${phone?'sp':'pc'}_1.png`});await run(()=>go('average',7000));const q2=await st();ok('変えた後も、続けて走れる',q2.pd>=6900,JSON.stringify(q2));
  await p.setViewportSize(phone?{width:390,height:780}:{width:1280,height:720});await p.waitForTimeout(400);await run(()=>step(.05));
  // ころぶ(体力は減らない・終わらない)
  await run(()=>{const K=__kami;K.P.inv=0;K.P.grace=0;K.P.safe=0;K.hurt?.({type:'shuriken',x:K.P.x,y:K.P.y})});s=await st();ok('当たっても、力つきない',s.phase==='play',JSON.stringify(s));
  await run(()=>go('good',1e9));s=await st();ok('ゴールする',s.rst==='goal',JSON.stringify(s));await run(()=>step(8,()=>__kami.G.phase==='over'));await p.waitForTimeout(500);s=await st();await p.screenshot({path:SHOT+`rf_${phone?'sp':'pc'}_2.png`});
  ok('結果が出て、記録に残る',s.phase==='over'&&Math.abs(s.rec.t1-await run(()=>__kami.G.raceT))<.01&&/はじめて/.test(s.rb)&&/工作室コース/.test(s.rw),JSON.stringify(s));console.log('   ',s.rs,'|',s.rb,'|',s.rw,'|',s.rn);
  const best=s.rec.t1;await p.click('#bAgain');await run(()=>step(4,()=>__kami.RC.st==='go'));await run(()=>{step(1);__kami.render()});s=await st();ok('もう一度: 分身と、進みぐあいの線が出る',s.gh&&s.marks===1&&s.course===1&&await p.isVisible('#bossbar'),JSON.stringify(s));await run(()=>go('average',4000));await run(()=>__kami.render());await p.screenshot({path:SHOT+`rf_${phone?'sp':'pc'}_3.png`});
  await run(()=>{__kami.RC.t+=500;go('good',1e9);step(8,()=>__kami.G.phase==='over')});await p.waitForTimeout(300);s=await st();ok('遅い時は、記録を書きかえない',s.rec.t1===best&&s.rec.n===2&&/最速記録/.test(s.rb),JSON.stringify(s));
  await p.click('#bCont');await run(()=>step(1.5));s=await st();ok('結果から、コース選びへもどる',s.scene==='courses'&&!s.run&&s.phase==='title',JSON.stringify(s));
  // 日替わり
  await run(()=>{__kami.begin('c:0');step(3,()=>__kami.G.run);step(4,()=>__kami.RC.st==='go')});const o0=await run(()=>JSON.stringify(__kami.RC.o.slice(0,40).map(o=>({...o,v:Math.abs(o.v||0)}))));await run(()=>{go('good',1e9);step(8,()=>__kami.G.phase==='over')});await p.waitForTimeout(300);s=await st();ok('日替わりの記録が残る',s.rd?.t>10&&String(s.rd.k).length===8,JSON.stringify(s));await run(()=>__kami.startRace(0));const o1=await run(()=>JSON.stringify(__kami.RC.o.slice(0,40).map(o=>({...o,v:Math.abs(o.v||0)}))));ok('日替わりは、何回やっても同じコース',o0===o1);ok('日替わりにも、きょうの分身が出る',await run(()=>{step(4,()=>__kami.RC.st==='go');step(.2);return !!__kami.RC.gh}));
  // やめてタイトルへ・ほかのモードがふつうに動く
  await run(()=>{__kami.pause(true)});await p.click('#bQuit');s=await st();ok('やめると、タイトルへ',s.phase==='title'&&!s.run);
  s=await run(()=>{const K=__kami;K.newRun({mode:'normal',seed:3});step(3);K.render();const h=document.querySelector('#hud');return{rc:K.RC,rcc:h.classList.contains('rc'),W:K.W,E:K.E.length,marks:document.querySelector('#marks').children.length,score:document.querySelector('#score').textContent}});ok('レースの後、ふつうのモードにもどる',!s.rc&&!s.rcc&&s.E>0&&!s.marks&&/点/.test(s.score),JSON.stringify(s));
  // 記録の引っこし(コード)に、レースの記録も入る
  const cp=await run(()=>{const K=__kami;K.saveMeta?.();const j=K.cloud?JSON.stringify(K.cloud.pack()):'';return j});ok('記録のコードに、レースの記録も入る',/"t1":/.test(cp)&&/"rd":/.test(cp),cp.slice(0,200));
  const e=errs.filter(x=>typeof x==='string');ok('エラーなし',!e.length,e.join('\n'));await b.close()}
  console.log(ng?'NG '+ng:'ALL OK')})();
