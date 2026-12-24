// 今週のお題の全部のきまりと、ボス練習の全部のボスを、画面も描きながら自動で遊ぶ。エラーが出ないか。着がえも、回ごとに変える。 node smoke2.js pc|sp
const {open}=require('./lib.js');const fs=require('fs');(async()=>{const sp=process.argv[2]==='sp';let ng=0;
const {b,p,errs}=await open({viewport:sp?{width:390,height:780}:{width:1280,height:720},deviceScaleFactor:sp?2:1,hasTouch:sp,isMobile:sp});await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});await p.addScriptTag({content:fs.readFileSync(__dirname+'/racebot.js','utf8')});
const jobs=await p.evaluate(()=>{const K=__kami;K.manual=true;K.META.tips=new Proxy({},{get:()=>1});for(const t of K.TR)(K.META.tr=K.META.tr||{})[t.id]=20261224;return[...K.WEEKS.map(w=>['week',w.id]),...K.PBS.map(i=>['pb',i]),['race',4],['race',5]]});let n=0;
for(const[m,id]of jobs){const r=await p.evaluate(([m,id,n])=>{const K=__kami,{G,P}=K;K.META.wear={h:1+n%16,m:1+n%8,f:n%5};K.META.bug=K.BUGS[n%15].id;for(const b of K.BUGS)b.ok=()=>true;K.toTitle();
  if(m==='week'){while(K.WEEKS[0].id!==id)K.WEEKS.push(K.WEEKS.shift());K.newRun({mode:'week'})}else if(m==='pb'){K.META.bs={[id]:1};K.pbStart(id)}else K.startRace(id);
  const bt=m==='race'?raceBot('good'):makeBot(BOTS.good);let t=0,k=0;while(!(G.phase==='over')&&t<(m==='week'?150:200)){bt(1/60);K.tick(1/60);t+=1/60;if(++k%6===0)K.render()}return[G.phase,G.wave,Math.round(t)]},[m,id,n++]);
  const bad=m==='week'?!(r[1]>1):r[0]!=='over';if(bad)ng++;console.log((bad?'× ':'○ ')+m+' '+id,r.join(' '))}
const e=errs.filter(x=>typeof x==='string'&&!/requestFullscreen/.test(x));if(e.length){ng++;console.log(e)}await b.close();console.log(ng?'NG '+ng:'ALL OK')})();
