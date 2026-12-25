// 対戦の「切れた・もどった」: 待合で長く切れる / 対戦中に短く切れる / 対戦中に長く切れる
process.env.TU='1';const {chromium}=require('./env').pw;const cp=require('child_process');
const ok=(n,v)=>{console.log((v?'OK  ':'NG  ')+n);if(!v)process.exitCode=1};
(async()=>{
  const sv=cp.spawn('node',[__dirname+'/vsdev.js'],{env:{...process.env,PORT:'4392',T:JSON.stringify({lobbyAwayMs:1500,awayMs:3000,countMs:900})}});await new Promise(r=>sv.stdout.once('data',r));
  const b=await chromium.launch({executablePath:require('./env').CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio']});const errs=[];
  const mk=async n=>{const c=await b.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await c.addInitScript(()=>{const W=window.WebSocket;window.__ws=[];window.WebSocket=function(...a){const w=new W(...a);__ws.push(w);if(window.__off)setTimeout(()=>w.close(),0);return w};Object.assign(window.WebSocket,W);window.WebSocket.prototype=W.prototype});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.route('https://fonts.**',r=>r.abort());await p.goto('http://127.0.0.1:4392/kamikiri/');await p.waitForTimeout(500);await p.evaluate(()=>{__kami.META.tips=new Proxy({},{get:()=>1})});await p.evaluate(()=>__kami.openVs());await p.fill('#vsName',n);await p.waitForTimeout(400);return p};
  const cut=p=>p.evaluate(()=>{window.__off=true;const s=__kami.VS.s;s.io.opts.transports=['websocket'];__ws.forEach(w=>w.close())}),back=async p=>{await p.evaluate(()=>{window.__off=false});for(let i=0;i<40;i++){await p.waitForTimeout(200);if(await p.evaluate(()=>__kami.VS.s?.connected))return console.log('     つながるまで',((i+1)*.2).toFixed(1)+'秒')}console.log('     つながらない')};
  const A=await mk('あか'),B=await mk('あお');await A.click('#vsMake');await A.waitForTimeout(500);const code=await A.textContent('#vsNo');await B.fill('#vsCode',code);await B.click('#vsGoIn');await B.waitForTimeout(500);
  const names=()=>A.evaluate(()=>[...document.querySelectorAll('#vsList li')].map(l=>l.querySelector('b').textContent+(l.classList.contains('off')?'(切)':'')).join(' '));
  await cut(B);await A.waitForTimeout(500);ok('待合で切れると、相手の画面に出る: '+await names(),(await names()).includes('あお(切)'));
  await A.waitForTimeout(2200);ok('長く切れると、名簿から外れる: '+await names(),!(await names()).includes('あお'));
  await back(B);await B.waitForTimeout(6500);ok('もどると、自動で入り直す: '+await names(),(await names()).includes('あお')&&await B.evaluate(()=>!document.querySelector('#vsRoom').hidden));
  const start=async()=>{for(const p of[A,B])await p.evaluate(()=>document.querySelector('#vsReady').click());await A.waitForTimeout(1900)};await start();
  ok('対戦が始まる',await B.evaluate(()=>__kami.VS.on));const id=await B.evaluate(()=>__kami.VS.me);
  await cut(B);await A.waitForTimeout(700);await back(B);await B.waitForTimeout(2200);ok('対戦中に短く切れても、同じ席で続く',await B.evaluate(id=>__kami.VS.on&&__kami.VS.me===id&&__kami.VS.s.connected,id)&&await A.evaluate(()=>__kami.VS.on));
  await cut(B);await A.waitForTimeout(4200);ok('長く切れると負けになり、相手の勝ちで終わる',await A.evaluate(()=>!__kami.VS.on));await A.waitForTimeout(3800);ok('勝った人は待合にもどる: '+(await A.evaluate(()=>document.querySelector('#vsRank').innerText)).replace(/\n+/g,' '),await A.evaluate(()=>!document.querySelector('#vsRoom').hidden&&document.querySelector('#vsRank').innerText.includes('あなたの勝ち')));
  await back(B);await B.waitForTimeout(6500);ok('切れた人も、もどると待合に入り直す: '+await names(),(await names()).includes('あお')&&await B.evaluate(()=>!__kami.VS.on&&!document.querySelector('#vsRoom').hidden));
  await start();ok('もう一度始められる',await A.evaluate(()=>__kami.VS.on)&&await B.evaluate(()=>__kami.VS.on));
  sv.kill();await A.waitForTimeout(800);const sv2=cp.spawn('node',[__dirname+'/vsdev.js'],{env:{...process.env,PORT:'4392'}});await A.waitForTimeout(9000);ok('サーバーが作り直されたら、タイトルにもどる',await A.evaluate(()=>__kami.G.phase==='title'));sv2.kill();
  console.log('ERR',errs);await b.close();
})();
