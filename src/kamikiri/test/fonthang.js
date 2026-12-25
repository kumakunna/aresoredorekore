// 書体が届かない・こわれている時も、すぐ遊べるか: node fonthang.js
const {PAGE,CHROME}=require('./env');const {chromium}=require('./env').pw;let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++};
(async()=>{const b=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio']});
  for(const mode of['返事が来ない','読みこみがこわれた']){const c=await b.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true,locale:'ja-JP'}),p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));
    await c.route('**/fonts/*.woff2',r=>mode==='返事が来ない'?new Promise(()=>{}):r.abort());
    const t0=Date.now();let at=0;p.goto('file://'+PAGE,{waitUntil:'commit'}).catch(()=>{});while(!at&&Date.now()-t0<9000){await p.waitForTimeout(100);if(await Promise.race([p.evaluate(()=>typeof __kami==='object'&&__kami.E.some(e=>e.btn==='new')).catch(()=>false),new Promise(r=>setTimeout(()=>r(false),400))]))at=Date.now()-t0}
    ok(`書体の${mode}時も、3秒以内に遊べる(${at}ms)`,at&&at<3000,at);if(!at){await c.close();continue}
    await p.evaluate(()=>__kami.newRun({mode:'normal',seed:7}));await p.waitForTimeout(500);ok('そのまま遊べる',await p.evaluate(()=>__kami.G.run&&__kami.G.st.time>.2));
    ok('エラーなし',!er.length,er.join());await c.close()}
  await b.close();console.log(ng?'NG '+ng:'ALL OK')})();
