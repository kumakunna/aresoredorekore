// 本物の部屋サーバーにつないで、3台で対戦を最後まで通す
const {SHOT}=require('./env');
const {chromium}=require('./env').pw;const fs=require('fs'),path=require('path');
const FD=path.join(__dirname,'node_modules/@fontsource');const URLB=process.env.U||'http://127.0.0.1:4390';
const {css}=(()=>{let o='';for(const [d,fs_] of [['dela-gothic-one',['index.css']],['yusei-magic',['index.css']],['zen-kaku-gothic-new',['500.css','700.css','900.css']]])for(const f of fs_)o+=fs.readFileSync(path.join(FD,d,f),'utf8').replace(/url\(\.\/files\//g,`url(https://fonts.gstatic.com/${d}/files/`);return{css:o}})();
const ok=(n,v)=>{console.log((v?'OK  ':'NG  ')+n);if(!v)process.exitCode=1};
(async()=>{
  const b=await chromium.launch({executablePath:require('./env').CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio']});const errs=[];
  const mk=async(w,h,phone,url)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:phone?2:1,hasTouch:phone,isMobile:phone,locale:'ja-JP'});await c.addInitScript(()=>{try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta','{"tips":{"practice":1}}')}catch{}});const p=await c.newPage();
    p.on('pageerror',e=>errs.push('PAGE '+e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>m.type()==='error'&&!/ERR_/.test(m.text())&&errs.push(m.text()));
    await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:css}));await p.route('https://fonts.gstatic.com/**',r=>{const f=path.join(FD,new URL(r.request().url()).pathname);fs.existsSync(f)?r.fulfill({status:200,body:fs.readFileSync(f),headers:{'access-control-allow-origin':'*','content-type':'font/woff2'}}):r.abort()});
    await p.goto(url||URLB+'/kamikiri/');await p.waitForTimeout(900);await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});return p};
  const A=await mk(390,780,true),B=await mk(1100,640,false);
  ok('タイトルに「対戦」の札がある',await A.evaluate(()=>__kami.E.some(e=>e.btn==='vs')));await A.screenshot({path:SHOT+'v0.png'});
  await A.evaluate(()=>__kami.openVs());await A.waitForTimeout(500);await A.screenshot({path:SHOT+'v1.png'});
  await A.fill('#vsName','');await A.click('#vsMake');await A.waitForTimeout(400);ok('名前なしでは入れない: '+await A.textContent('#vsNote'),(await A.textContent('#vsNote')).includes('名前'));
  await A.fill('#vsName','くま');await A.waitForTimeout(450);await A.click('#vsMake');await A.waitForTimeout(700);const code=await A.textContent('#vsNo');ok('部屋ができる 番号'+code,/^\d{4}$/.test(code));
  await B.evaluate(()=>__kami.openVs());await B.waitForTimeout(400);await B.fill('#vsName','くま');await B.fill('#vsCode',code==='9999'?'0000':'9999');await B.click('#vsGoIn');await B.waitForTimeout(500);ok('ない番号: '+await B.textContent('#vsNote'),(await B.textContent('#vsNote')).includes('見つからない'));
  await B.fill('#vsCode',code);await B.waitForTimeout(450);await B.click('#vsGoIn');await B.waitForTimeout(600);
  const C=await mk(390,780,true,URLB+'/kamikiri/?r='+code);await C.waitForTimeout(500);ok('リンクから来ると番号が入っている',await C.inputValue('#vsCode')===code);await C.fill('#vsName','<b>ねこ');await C.click('#vsGoIn');await C.waitForTimeout(700);
  const names=await A.evaluate(()=>[...document.querySelectorAll('#vsList b')].map(b=>b.textContent));ok('3人そろう '+names.join(' / '),names.length===3&&names[1]==='くま②'&&names[2].startsWith('<b>ねこ'));await A.screenshot({path:SHOT+'v2.png'});await B.screenshot({path:SHOT+'v2b.png'});
  await A.click('#vsReady');await B.click('#vsReady');await A.waitForTimeout(400);ok('全員が準備OKになるまで始まらない: '+await A.textContent('#vsHint'),(await A.textContent('#vsHint')).includes('2 / 3'));
  await C.click('#vsReady');await A.waitForTimeout(700);await A.screenshot({path:SHOT+'v3.png'});ok('数えている',await A.evaluate(()=>!document.querySelector('#vsGo').hidden));await A.waitForTimeout(3300);
  const st=p=>p.evaluate(()=>{const K=__kami;return{run:K.G.run,mode:K.G.mode,wave:K.G.wave,seed:K.G.seed,hp:K.P.hp,phase:K.G.phase,sent:K.VS.sent,q:K.VS.q.length,on:K.VS.on}});
  const s0=[await st(A),await st(B),await st(C)];ok('同じ並びで始まる '+JSON.stringify(s0[0]),s0.every(s=>s.run&&s.mode==='vs'&&s.seed===s0[0].seed));
  const play=(p,k)=>p.evaluate(k=>{const bt=makeBot(BOTS[k]);let l=performance.now();window.__bot=setInterval(()=>{const t=performance.now();const K=__kami;if(K.VS.on&&K.P.st!=='dead')bt(Math.min(.05,(t-l)/1000));l=t},33)},k);
  await play(A,'good');await play(B,'average');await play(C,'novice');
  let shot=0,got=0;const t0=Date.now();
  for(;;){await A.waitForTimeout(1000);const s=[await st(A),await st(B),await st(C)];if(s.some(x=>x.q)&&shot<2){const i=s.findIndex(x=>x.q);await [A,B,C][i].screenshot({path:SHOT+`v4_${shot++}.png`})}if((Date.now()-t0)%20000<1100)console.log('   ',((Date.now()-t0)/1000).toFixed(0)+'s',s.map(x=>`w${x.wave} ♥${x.hp} 送${x.sent} ${x.phase}`).join(' | '));
    if(s.filter(x=>x.phase==='dying').length&&got<1){got++;await A.waitForTimeout(2300);await [A,B,C][s.findIndex(x=>x.phase==='dying')].screenshot({path:SHOT+'v5.png'})}
    if(s.every(x=>!x.on)||Date.now()-t0>330000)break}
  await A.waitForTimeout(5000);const rk=await Promise.all([A,B,C].map(p=>p.evaluate(()=>document.querySelector('#vsRank').hidden?'-':document.querySelector('#vsRank').innerText.replace(/\n+/g,' '))));ok('全員に同じ順位が出る: '+rk[0],rk[0]!=='-'&&rk.map(r=>r.replace(/^.*?の?勝ち!? /,'')).every((r,i,a)=>r===a[0]));
  await A.screenshot({path:SHOT+'v6.png'});for(const p of[A,B,C])await p.evaluate(()=>clearInterval(window.__bot));
  await C.click('#vsLeave');await A.waitForTimeout(400);ok('ぬけると名簿から消える',await A.evaluate(()=>document.querySelectorAll('#vsList li').length)===2);
  await A.click('#vsReady');await B.click('#vsReady');await A.waitForTimeout(4200);ok('もう一回できる',(await st(A)).on&&(await st(B)).on);
  // 対戦中に切れた人は、つなぎ直すと同じ席へもどる
  await B.context().setOffline(true);await A.waitForTimeout(1500);await B.context().setOffline(false);await A.waitForTimeout(3500);
  console.log('ERR',errs);await b.close();
})();
