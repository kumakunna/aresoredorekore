// レースを自動で走らせて、飛んだ記録がサーバーの確かめ方を通るか。いちばん短いタイムも見る: node rankghost.js <回数> [虫,…] [腕,…]
// 1つでもことわられたら、NG。うまい人の本物の記録をことわらないために、いちばん速い腕(tas)でも走らせる
const {SHOT}=require('./env');
const {open}=require('./lib.js');const fs=require('fs');const {createKamikiriRank,BOARDS,SPEED}=require(require('./env').SRV+'/kamikiri-rank.js');const D=require('./env').mod('better-sqlite3');
(async()=>{const n=+process.argv[2]||6,bugs=(process.argv[3]||'goma,ruri,titan,keshi').split(','),lvs=(process.argv[4]||'tas,expert,good,average,novice').split(',');let T=1.7e12;const S=createKamikiriRank(new D(':memory:'),{now:()=>T});let bad=0,all=0,big=0;const keep=[];
for(const [w,h,touch] of [[1280,720,0],[412,915,1]]){const {b,p,errs}=await open({viewport:{width:w,height:h},hasTouch:!!touch,isMobile:!!touch});await p.addScriptTag({content:fs.readFileSync(__dirname+'/racebot.js','utf8')});
  for(const id of (process.env.IDS||'1,2,3,4,5,0').split(',').map(Number)){const ts=[];for(let i=0;i<n;i++){const r=await p.evaluate(([id,bug,lv])=>{const K=__kami,{G,P}=K;K.manual=true;K.noPaint=true;K.META.bug=bug;K.META.tips=new Proxy({},{get:()=>1});K.startRace(id);const f=raceBot(lv);let t=0;while(K.RC&&K.RC.st!=='goal'&&t<200){f(1/60);K.tick(1/60);t+=1/60}return{t:K.RC.t,r:K.RC.rec,st:K.RC.st}},[id,bugs[i%bugs.length],lvs[i%lvs.length]]);
      if(r.st!=='goal')continue;all++;const q=S.run(id?'race'+id:'race0:20231115');if(!q.ok)throw new Error(JSON.stringify(q));T+=Math.ceil(r.t*1000);const a=S.add({id:q.id,t:Math.round(r.t*1000),gh:r.r});ts.push(r.t.toFixed(1)+(a.ok?'':'×'));big=Math.max(big,JSON.stringify(r.r).length);if(!a.ok)bad++;else if(id===1&&keep.length<1)keep.push({t:Math.round(r.t*1000),r:r.r})}
    console.log(`${w}x${h} コース${id} 休まず飛び続けて ${(BOARDS['race'+id].len/SPEED).toFixed(2)}秒  `+ts.join(' '))}
  const e=errs.filter(x=>typeof x==='string');if(e.length)console.log(e);await b.close()}
if(keep[0])fs.writeFileSync(SHOT+'ghost1.json',JSON.stringify(keep[0]));console.log(`通らない ${bad}/${all} 記録の大きさ 最大${big}字`);console.log(bad||!all?'NG':'ALL OK')})();
