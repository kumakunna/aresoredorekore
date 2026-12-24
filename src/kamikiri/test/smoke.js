// 起動して各モードを自動で少し遊び、エラーが出ないかを見る
const {open}=require('./lib.js');const fs=require('fs');
(async()=>{
  const phone=process.argv[2]==='sp',f=process.argv[3];
  const {b,p,errs}=await open({viewport:phone?{width:390,height:780}:{width:1280,height:720},deviceScaleFactor:phone?2:1,hasTouch:phone,isMobile:phone,file:f});
  await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});await p.addScriptTag({content:fs.readFileSync(__dirname+'/racebot.js','utf8')});
  console.log(await p.evaluate(()=>{const K=__kami,{G,P}=K;K.manual=true;const o={W:Math.round(K.W),H:Math.round(K.H),s:+K.view.s.toFixed(2)};for(let i=0;i<30;i++){K.tick(1/60);K.render()}
    K.META.tips=new Proxy({},{get:()=>1});
    for(const m of Object.keys(K.MODES)){m==='race'?K.startRace(1):m==='pb'?(K.META.bs={roll:1},K.pbStart('roll')):K.newRun({mode:m});const bt=m==='race'?raceBot('good'):makeBot(BOTS.good);let t=0,n=0;const seen=new Set();while(G.phase!=='over'&&t<150){bt(1/60);K.tick(1/60);t+=1/60;if(++n%5===0)K.render();for(const e of K.E)seen.add(e.type)}o[m]=G.phase+' '+G.wave+' '+Math.round(G.score)+' '+Math.round(t)+'s '+[...seen].join(',')+' | '+Object.entries(G.tools).map(a=>a.join('')).join(' ');K.toTitle()}
    return o}));
  console.log('ERR',errs.filter(x=>typeof x==='string'));await b.close();
})();
