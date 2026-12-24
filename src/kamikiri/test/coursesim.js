// レースのメダルのタイム決め: 自動で走らせて、真ん中のタイムを見る。 node coursesim.js 回数 コース…
const {open}=require('./lib.js');const fs=require('fs');(async()=>{const n=+process.argv[2]||5,ids=process.argv.slice(3).map(Number);
const {b,p,errs}=await open({viewport:{width:1000,height:560},init:`try{localStorage.setItem('kamikiri.meta','{"tips":{"practice":1},"plays":9,"set":{"fs":0}}')}catch{}`});await p.addScriptTag({content:fs.readFileSync(__dirname+'/racebot.js','utf8')});
for(const id of ids){const o={};for(const lv of['novice','average','good','expert'])o[lv]=await p.evaluate(([id,lv,n])=>{const K=__kami,l=[];K.manual=true;for(let k=0;k<n;k++){K.startRace(id);const bt=raceBot(lv);let i=0;while(K.G.phase==='play'&&i++<60*240){bt(1/60);K.tick(1/60)}l.push(K.RC&&K.G.raceT&&K.G.phase!=='play'?+K.G.raceT.toFixed(1):999);K.toTitle()}return l.sort((a,b)=>a-b)},[id,lv,n]);
console.log(id,await p.evaluate(id=>[__kami.COURSE[id].n,__kami.COURSE[id].len,JSON.stringify(__kami.COURSE[id].md)].join(' '),id),Object.entries(o).map(([k,l])=>`${k} ${l[l.length>>1]} (${l[0]}〜${l[l.length-1]})`).join(' | '))}
if(errs.length)console.log(errs);await b.close()})();
