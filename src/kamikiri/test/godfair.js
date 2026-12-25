// 神切り: どの攻撃も、見てから必ずよけられるか。当たらない虫を立たせておき、予告が出るたびに「1回飛べば助かる所」までの近さを測る
const {open}=require('./lib.js');(async()=>{let bad=0;for(const[w,h,t]of[[1280,720,0],[412,915,1],[360,640,1]]){const {b,p,errs}=await open({viewport:{width:w,height:h},hasTouch:!!t,isMobile:!!t});
const r=await p.evaluate(touch=>{const K=__kami,{G,P}=K;K.manual=true;K.noPaint=true;K.META.tips=new Proxy({},{get:()=>1});const out={};
for(let run=0;run<6;run++){K.newRun({mode:'kami'});G.touch=touch;let pt=0;while(G.phase!=='play'||!G.dir?.boss){if(G.phase==='pick')K.choose(0);K.tick(1/60);if(++pt>4000)break}
 for(let ph=0;ph<5;ph++){const B=G.dir.boss;B.ph=ph;B.left=1000-200*ph-60;K.HZ.length=0;let mv=0;const seen=new Set();
  for(let f=0;f<60*75;f++){B.left=1000-200*ph-60;P.safe=9;P.hp=5;P.st='idle';if((mv-=1/60)<0){mv=1.1+Math.random();P.x=30+Math.random()*(K.W-60);P.y=30+Math.random()*(K.H-60)}K.tick(1/60);
   const H=K.HZ.filter(z=>z.live&&z.t<z.warn);if(f<150){for(const z of H)seen.add(z);continue}      // 本物は、折りが変わる時に前の攻撃を片づけて一息おく。ここでは数だけ変えているので、前の折りの残りがまざる間は数えない
   for(const z of H)if(!seen.has(z)){seen.add(z);                  // 予告が出た、その時に
     const soon=K.HZ.filter(q=>q.live&&q.t<q.warn+q.live&&(q.warn-q.t)<(z.warn-z.t)+.25),k=z.k==='void'?'神隠し':z.w>60?'裁ち':'紙垂';let best=1e9;
     for(let x=16;x<K.W-16;x+=12)for(let y=16;y<K.H-16;y+=12){const d=Math.hypot(x-P.x,y-P.y);if(d<best&&!soon.some(q=>K.inHz(q,x,y,11)))best=d}
     const o=out[ph+k]=out[ph+k]||{n:0,far:0,late:9,bad:0};o.n++;o.far=Math.max(o.far,best);o.late=Math.min(o.late,z.warn-z.t);if(best>K.stat.range()*.98)o.bad++}}}}
return{out,range:K.stat.range()}},!!t);
console.log(`\n${w}x${h} 1回で飛べる距離 ${r.range.toFixed(0)}`);for(const[k,o]of Object.entries(r.out).sort()){bad+=o.bad;console.log(` ${+k[0]+1}の折り ${k.slice(1).padEnd(4,'　')} ${String(o.n).padStart(4)}回  いちばん遠い逃げ場 ${o.far.toFixed(0)}  見てからの時間 ${o.late.toFixed(2)}秒  逃げ場なし ${o.bad}`)}
const e=errs.filter(x=>typeof x==='string');if(e.length){console.log(e);bad++}await b.close()}console.log(bad?'NG '+bad:'ALL OK')})();
