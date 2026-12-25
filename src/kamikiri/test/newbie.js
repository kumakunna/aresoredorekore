// はじめて遊ぶ人・前から遊んでいる人が、v2.40 で見る順番に、画面を撮る: node newbie.js new|old [幅x高さ]
const {open}=require('./lib.js');const fs=require('fs');const {SHOT,mod}=require('./env'),sharp=mod('sharp');
(async()=>{const who=process.argv[2]||'new',[w,h]=(process.argv[3]||'390x780').split('x').map(Number),touch=w<1000,lv=process.argv[4]||'novice',J=JSON.stringify;
  const old={tips:{practice:1},plays:42,best:88000,total:4210,maxN:17,wave:12,wins:2,set:{fs:0},seen:{sq:3000},tl:{jougi:4,carbon:3,compass:5},sta:{b:14,n:12,w:22,c:41,k:20261220},rec:{normal:{s:88000,w:12,win:2},hard:{s:52000,w:7,win:0},race:{s:0,w:0,n:4,t1:19.4,t2:30.1},rush:{w:5,s:0}},bugs:{goma:{d:1,n:20,k:700}}};
  const {b,c,p,errs}=await open({got:true,viewport:{width:w,height:h},deviceScaleFactor:1.5,hasTouch:touch,isMobile:touch,...(who==='old'?{init:`try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta',${J(J(old))})}catch{}`}:{})});
  await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});const S=[],shot=async n=>{S.push([n,await p.screenshot()]);process.stdout.write(n+' ')};
  const wait=ms=>p.waitForTimeout(ms),WK=!!process.env.WK,cdp=WK?null:await c.newCDPSession(p);
  const tap=async k=>{const q=await p.evaluate(k=>{const K=__kami,e=K.E.find(e=>e.btn===k),v=K.view;return e&&{x:e.x*v.s+v.ox,y:e.y*v.s+v.oy}},k);if(!q)return false;if(WK&&touch)await p.touchscreen.tap(q.x,q.y);else if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[q]});await wait(40);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else await p.mouse.click(q.x,q.y);return true};
  const run=async(sec,until)=>p.evaluate(([s,u])=>{const f=u&&new Function('K','return '+u),K=__kami;for(let i=0;i<s*60;i++){bt(1/60);K.tick(1/60);if(f&&f(K)){K.render();return i/60}}K.render();return -1},[sec,until]);
  await wait(1200);await shot('1 開いた');if(who==='old'){await p.evaluate(()=>{const e=document.querySelector('#gotX');if(!document.querySelector('#gotS').hidden)e.click()});await wait(500);await shot('2 とじた')}
  await tap('new');await wait(1500);await shot('3 はじめる');await p.evaluate(lv=>{const K=__kami;K.manual=true;window.bt=makeBot(BOTS[lv])},lv);
  await run(6);await wait(80);await shot('4 れんしゅう');await run(40,'!K.G.prac&&K.G.wave>=1&&K.G.t>2');await wait(80);await shot('5 1枚目');
  let r=await run(90,"!document.querySelector('#got').hidden");await wait(350);await shot('6 知らせ '+r.toFixed(0));
  r=await run(90,"K.G.phase==='pick'");await wait(500);await shot('7 文房具 '+r.toFixed(0));
  r=await run(400,"K.G.dir?.boss&&K.G.phase==='play'");if(r>=0){await run(2.5);await wait(80);await shot('8 ボス '+r.toFixed(0))}
  r=await run(1500,"K.G.phase==='over'");await run(1.2);await p.evaluate(()=>{__kami.manual=false});await wait(2300);await shot('9 終わり '+r.toFixed(0));
  await p.evaluate(()=>{const e=document.querySelector('#gotS');if(!e.hidden)document.querySelector('#gotX').click()});await wait(700);await shot('10 結果');
  await p.evaluate(()=>{const e=document.querySelector('#result');const s=[...document.querySelectorAll('#result *')].concat(e).filter(q=>q.scrollHeight>q.clientHeight+20&&/auto|scroll/.test(getComputedStyle(q).overflowY))[0];if(s)s.scrollTop=9999});await wait(300);await shot('11 結果の下');
  const st=await p.evaluate(()=>{const K=__kami;return{w:K.G.wave,s:K.G.score,hit:K.G.st.hurt,k:K.G.st.kills,n:K.G.st.maxN,c:K.G.st.maxChain,tr:Object.keys(K.META.tr)}});
  await p.evaluate(()=>__kami.toTitle());await wait(1500);await shot('12 タイトル');if(await tap('goal'))await wait(1900);await shot('13 目標');await p.evaluate(()=>__kami.toTitle());await wait(700);
  await p.evaluate(()=>{document.querySelector('#bBox')?.click()});await wait(900);await shot('14 標本箱');await p.evaluate(()=>__kami.toTitle());await wait(900);await tap('mode');await wait(2300);await shot('15 モード');
  if(who==='old'){await tap('m:week');await wait(2600);await shot('16 お題')}
  console.log('\n',JSON.stringify(st),'ERR',errs.filter(x=>typeof x==='string'));
  const W=w>h?500:250,cN=w>h?3:6,im=await Promise.all(S.map(async([n,x])=>{const i=await sharp(x).resize(W).toBuffer({resolveWithObject:true});return{n,i}})),H=im[0].i.info.height,pg=Math.ceil(im.length/(cN*2));
  for(let k=0;k<pg;k++){const l=im.slice(k*cN*2,(k+1)*cN*2);await sharp({create:{width:(W+6)*cN,height:(H+24)*Math.ceil(l.length/cN),channels:3,background:'#222'}}).composite(l.flatMap((x,i)=>[{input:x.i.data,left:(W+6)*(i%cN),top:(H+24)*Math.floor(i/cN)+20},{input:Buffer.from(`<svg width="${W}" height="20"><text x="4" y="15" font-size="14" fill="#fff" font-family="Noto Sans CJK JP">${x.n}</text></svg>`),left:(W+6)*(i%cN),top:(H+24)*Math.floor(i/cN)}])).jpeg({quality:82}).toFile(`${SHOT}nb_${who}_${w}_${k}${WK?'_wk':''}.jpg`)}
  await b.close()})();
