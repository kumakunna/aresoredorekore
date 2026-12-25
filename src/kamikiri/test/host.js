// 部屋を作る人だけ、ログインがいる: 入る人は、いらない。部屋の知らせが、紙にかくれずに見えるか。本物の server.js につないで通す(host-gate.js の入った版から)
//   先に: PORT=4400 SESSION_SECRET=なんでも node server.js    → node host.js   (ACC_URL で場所を変えられる。DB にためしのアカウントが残るので、本番ではやらない)
const env=require('./env'),{SHOT,CHROME}=env;const fs=require('fs'),path=require('path');const S=process.env.ACC_URL||'http://127.0.0.1:4400',U=S+'/kamikiri/',CODE=process.env.CODE||'',J=JSON.stringify;
let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++};const NA='heya_'+Date.now().toString(36),PW='himitsu-1';
(async()=>{const b=await env.pw.chromium.launch({executablePath:CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio']}),errs=[];
  const mk=async(w,h,touch,plays=3)=>{const c=await b.newContext({viewport:{width:w,height:h},hasTouch:!!touch,isMobile:!!touch,locale:'ja-JP',timezoneId:'Asia/Tokyo'});await c.addInitScript(plays=>{try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta',JSON.stringify({plays,best:500,tips:{prac:9}}))}catch{}},plays);
    return c};
  const open=async(c,u=U)=>{const p=await c.newPage();p.on('pageerror',e=>errs.push('PAGE '+e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>m.type()==='error'&&!/40[0-9]|409|ERR_|Failed to load/.test(m.text())&&errs.push(m.text()));await p.goto(u);await p.waitForTimeout(900);return p};
  const until=async(p,f,ms=8000,a)=>{try{await p.waitForFunction(f,a,{timeout:ms});return true}catch{return false}},seen=(p,s)=>p.isVisible(s),at=(p,s)=>until(p,s=>!document.querySelector(s).hidden,8000,s),vs=async p=>{await p.evaluate(()=>__kami.openVs());await at(p,'#vs');await p.waitForTimeout(500)};
  const login=(p,u,w)=>p.evaluate(([username,password])=>fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username,password})}).then(r=>r.ok),[u,w]);

  // ---- ログインしていない人 ----
  const ca=await mk(390,780,true),A=await open(ca);await vs(A);
  ok('ログインしていない人には、「ログインする」が出る',await seen(A,'#vsLogin')&&!await seen(A,'#vsMake'));ok('番号で入る所は、そのまま使える',await seen(A,'#vsGoIn')&&await seen(A,'#vsCode'));await A.screenshot({path:SHOT+'host_1.png'});
  const raw=await A.evaluate(()=>new Promise(r=>{const s=__kami.VS.s;s?s.emit('create',{name:'ずる'},r):r('つながっていない')}));ok('画面を通さずに頼んでも、サーバーが断る',raw.ok===false&&raw.why==='login',J(raw));
  await A.fill('#vsName','くま');await A.fill('#vsCode','0000');await A.tap('#vsLogin');ok('ログインの紙がひらく',await at(A,'#acc'));
  await A.tap('#accSeg [data-m="1"]');const go=async code=>{await A.fill('#accF [name=u]',NA);await A.fill('#accF [name=p]',PW);if(code)await A.fill('#accF [name=c]',code);await A.tap('#accGo')};await go();await until(A,()=>document.querySelector('#acc').hidden||!document.querySelector('#accC').hidden);if(await seen(A,'#accC'))await go(CODE);
  ok('ログインすると、「友だちと遊ぶ」へもどる',await at(A,'#vs'),await A.textContent('#accEr'));await A.waitForTimeout(700);ok('「新しい部屋を作る」に変わる',await seen(A,'#vsMake')&&!await seen(A,'#vsLogin'));ok('打った名前と番号は、残っている',await A.inputValue('#vsName')==='くま'&&await A.inputValue('#vsCode')==='0000',J([await A.inputValue('#vsName'),await A.inputValue('#vsCode')]));await A.screenshot({path:SHOT+'host_2.png'});
  await A.tap('#vsMake');ok('部屋が作れる',await at(A,'#vsRoom'),await A.textContent('#vsNote'));const code=await A.textContent('#vsNo');ok('番号が出る',/^\d{4}$/.test(code),code);

  // ---- 入る人は、ログインなし ----
  const cb=await mk(1280,720),B=await open(cb,U+'?r='+code);ok('招待のリンクから、番号が入って開く',await at(B,'#vs')&&await B.inputValue('#vsCode')===code&&!B.url().includes('?'));ok('入る人は、ログインしていない',await seen(B,'#vsLogin'));await B.waitForTimeout(500);await B.fill('#vsName','ゲスト');await B.screenshot({path:SHOT+'host_3.png'});await B.click('#vsGoIn');ok('ログインなしで入れる',await at(B,'#vsRoom'),await B.textContent('#vsNote'));
  await A.waitForTimeout(500);await A.tap('#vsRule [data-kind="race"]');ok('遊び方が変わった知らせが、部屋の紙にかくれずに出る',await until(B,()=>{const e=document.querySelector('#toast'),q=e.getBoundingClientRect();e.style.pointerEvents='auto';const at=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);e.style.pointerEvents='';return/遊び方が「レース/.test(e.textContent)&&at===e&&q.top>=0}));await B.screenshot({path:SHOT+'host_6.png'});await A.tap('#vsRule [data-kind="duel"]');
  await A.waitForTimeout(500);await A.tap('#vsReady');await B.click('#vsReady');ok('2人とも、対戦がはじまる',await until(A,()=>__kami.VS.on,15000)&&await until(B,()=>__kami.VS.on,15000));
  await B.evaluate(()=>{__kami.VS.s.emit('leave')});ok('ログインなしの人がぬけても、決着がつく',await at(A,'#vsRoom')&&await until(A,()=>!document.querySelector('#vsRank').hidden),'');await A.screenshot({path:SHOT+'host_4.png'});

  // ---- 開きすぎ ----
  const ck=(await ca.cookies()).map(c=>c.name+'='+c.value).join('; '),{io}=env.mod('socket.io-client'),sk=[];for(let i=0;i<4;i++){const s=io(S+'/kamikiri',{transports:['websocket'],forceNew:true,reconnection:false,extraHeaders:{cookie:ck}});await new Promise(r=>s.on('connect',r));const a=await new Promise(r=>s.emit('create',{name:'へや'+i},r));if(!a.ok)ok('手元から部屋を作る',false,J(a));sk.push(s)}
  const c2=await mk(390,664,true);await c2.addCookies(await ca.cookies());const C=await open(c2);await vs(C);ok('あつまれでログインしている人には、はじめから「新しい部屋を作る」が出る',await seen(C,'#vsMake'));await C.fill('#vsName','むっつめ');await C.tap('#vsMake');await C.waitForTimeout(500);ok('6つ目は、開きすぎと言う',/開いている部屋が多すぎる/.test(await C.textContent('#vsNote')),await C.textContent('#vsNote'));await C.screenshot({path:SHOT+'host_5.png'});for(const s of sk)s.close();

  // ---- ほかの画面で、ログアウト・ログイン ----
  await C.evaluate(()=>fetch('/api/auth/logout',{method:'POST'}));await C.evaluate(()=>__kami.cloud.pull());await C.waitForTimeout(700);ok('ログアウトすると、「ログインする」にもどる',await seen(C,'#vsLogin')&&!await seen(C,'#vsMake'));
  ok('ログインし直すと、つなぎ直して、また作れる',await login(C,NA,PW)&&await C.evaluate(()=>__kami.cloud.pull())&&await until(C,()=>__kami.VS.s?.connected&&!document.querySelector('#vsMake').hidden));await C.tap('#vsMake');ok('部屋が作れる(つなぎ直したあと)',await at(C,'#vsRoom'),await C.textContent('#vsNote'));

  // ---- ほかの所から来た人 ----
  const cd=await mk(390,780,true),D=await open(cd,U+'?vs=1');ok('?vs=1 で「友だちと遊ぶ」が開いて、URL から消える',await at(D,'#vs')&&!D.url().includes('?'),D.url());await D.tap('#vsLogin');await at(D,'#acc');await D.tap('#bAccX');ok('とじると、「友だちと遊ぶ」にもどる',await at(D,'#vs'));
  // ---- ログインのことを、何回か遊んだ人に、1度だけ ----
  const said=async(c,u)=>{const p=await open(c,u);await until(p,()=>__kami.cloud.ok);await p.evaluate(()=>{if(!document.querySelector('#toast').classList.contains('on'))__kami.toTitle()});const r=await until(p,()=>{const e=document.querySelector('#toast');return e.classList.contains('on')&&/「ログイン」から入る/.test(e.textContent)},2600);await p.close();return r};
  const ce=await mk(390,780,true,6);ok('6回遊んだ人には、ログインのことを知らせる',await said(ce));await ce.newPage().then(p=>p.close());ok('2度は言わない',!await said(ce));ok('遊びはじめの人には、言わない',!await said(await mk(390,780,true,2)));const cf=await mk(390,780,true,6);await cf.addCookies(await c2.cookies());ok('ログインしている人には、言わない',!await said(cf));
  ok('エラーなし',!errs.length,J(errs));await b.close();console.log(ng?'NG '+ng:'ALL OK')})().catch(e=>{console.log('× とまった',String(e.message).slice(0,500),e.stack?.split('\n').filter(l=>/host\.js/.test(l))[0]);process.exit(1)});
