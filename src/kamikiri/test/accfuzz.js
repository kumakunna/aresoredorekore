// 記録の合わせ方: 2〜3台で、でたらめな順に「遊ぶ・着がえる・途中で止める・終える・切れる・つながる・開き直す」をくり返しても、最後に全部の端末が同じ記録になるか・一度でも出た良い記録が消えないか
//   node accfuzz.js <種> <手の数> <台数>      U=サーバーの住所(vsdev.js。同じ種を2回回す時は、立て直す)
const U=process.env.U||'http://127.0.0.1:4391';const {open}=require('./lib.js');const SEED=+process.argv[2]||1,STEPS=+process.argv[3]||120,DEV=+process.argv[4]||3;
let s=SEED*7919;const rnd=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},ri=n=>Math.floor(rnd()*n);
(async()=>{const {b,c:c0,p:p0,errs}=await open({viewport:{width:500,height:500}});await p0.close();const D=[];const uid=1000+SEED;
 for(let i=0;i<DEV;i++){const c=await b.newContext({viewport:{width:500,height:500},serviceWorkers:'block'});await c.addCookies([{name:'tu',value:String(uid),url:U}]);await c.route('https://fonts.**',r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));await p.goto(U+'/kamikiri/');await p.waitForTimeout(350);D.push({c,p,on:true})}
 const E=(d,f,a)=>d.p.evaluate(f,a),log=[];const best={total:0,best:0,maxN:0,k:0,plays:0,ns:0,rt:1e9,dd:0},tr=new Set();let wear=null,save=undefined;
 const push=d=>E(d,async()=>{const c=__kami.cloud;c.dirty=true;c.next=0;for(let i=0;i<60&&c.busy;i++)await new Promise(r=>setTimeout(r,30));await c.push();return!c.dirty}),pull=d=>E(d,()=>__kami.cloud.pull());
 const see=async d=>{const m=await E(d,()=>{const M=__kami.META;return{total:M.total,best:M.best,maxN:M.maxN,k:M.bugs.goma?.k||0,plays:M.plays,ns:M.rec.normal?.s||0,rt:M.rec.race?.t1||1e9,dd:M.ct?.dd||0,tr:Object.keys(M.tr||{})}});for(const k in best)best[k]=k==='rt'?Math.min(best[k],m[k]):Math.max(best[k],m[k]);m.tr.forEach(t=>tr.add(t));return m};
 for(let n=0;n<STEPS;n++){const i=ri(DEV),d=D[i],r=rnd();let op='';
  if(r<.32){op='遊ぶ';await E(d,([a,q,g,t])=>{const M=__kami.META;M.total+=a;M.plays++;M.maxN=Math.max(M.maxN,q);M.best=Math.max(M.best,g);const R=M.rec.normal=M.rec.normal||{s:0,w:0};R.s=Math.max(R.s,g);R.w=Math.max(R.w,q%12);const b=M.bugs.goma=M.bugs.goma||{d:20261225,n:0,k:0};b.n++;b.k+=a;const C=M.rec.race=M.rec.race||{s:0,w:0};C.t1=Math.min(C.t1||1e9,t);(M.ct=M.ct||{}).dd=(M.ct.dd||0)+1;__kami.trCheck({quiet:true});__kami.store.set('meta',M)},[20+ri(200),1+ri(40),100*ri(900),20+rnd()*30]);await see(d)}
  else if(r<.42){op='着がえ';const w=[ri(3),ri(3)];const ok=await E(d,w=>{const K=__kami,now=()=>[K.META.wear?.h||0,K.META.wear?.m||0],was=now().join();K.META.tr={...K.META.tr,sq1:20261225,n5:20261225,b1:20261225,k10:20261225};K.wearOn('h'+w[0],true);K.wearOn('m'+(w[1]?1:0),true);return now().join()===was?null:now()},w);if(ok)wear=ok;await see(d)}      // 同じ物を選んだ時は、変えたことにならない
 
  else if(r<.52){op='途中で止める';save=2+ri(9);await E(d,w=>{const K=__kami;K.store.set('save',{v:1,mode:'normal',seed:5,bug:'goma',wave:w,score:w*100,tools:{},hp:3,hpMax:4,st:{}})},save)}
  else if(r<.58){op='終える';save=null;await E(d,()=>__kami.store.set('save',null))}
  else if(r<.68&&d.on){op='切れる';await d.c.setOffline(true);d.on=false}
  else if(r<.80&&!d.on){op='つながる';await d.c.setOffline(false);d.on=true}
  else if(r<.86&&d.on){op='開き直す';await d.p.waitForTimeout(110);await d.p.reload();await d.p.waitForTimeout(350)}
  else if(r<.94){op='預ける';await push(d)}else{op='受け取る';await pull(d)}
  log.push(i+op);await d.p.waitForTimeout(3)}
 for(const d of D)if(!d.on){await d.c.setOffline(false);d.on=true}
 for(let k=0;k<3;k++)for(const d of D){await push(d);await pull(d)}
 const M=[];for(const d of D)M.push(await E(d,()=>{const M=__kami.META,S=__kami.store.get('save');return{total:M.total,best:M.best,maxN:M.maxN,k:M.bugs.goma?.k||0,plays:M.plays,ns:M.rec.normal?.s||0,rt:M.rec.race?.t1||1e9,dd:M.ct?.dd||0,tr:Object.keys(M.tr||{}).sort().join(),wear:[M.wear?.h||0,M.wear?.m||0].join(),save:S?S.wave:null}}));
 const bad=[];const J=JSON.stringify;for(const m of M.slice(1))if(J(m)!==J(M[0]))bad.push('端末でちがう '+J(m)+' / '+J(M[0]));
 for(const k in best)if(k==='rt'?M[0][k]>best[k]+1e-6:M[0][k]<best[k])bad.push('消えた '+k+' '+M[0][k]+' < '+best[k]);for(const t of tr)if(!M[0].tr.split(',').includes(t))bad.push('トロフィーが消えた '+t);
 if(wear&&M[0].wear!==wear.map(x=>x||0).join())bad.push('着がえが、最後の物でない '+M[0].wear+' ≠ '+wear);if(save!==undefined&&M[0].save!==save)bad.push('つづきからが、最後の物でない '+M[0].save+' ≠ '+save);
 const er=errs.filter(x=>typeof x==='string'&&/PAGEERROR/.test(x));if(er.length)bad.push(er[0]);console.log((bad.length?'× ':'○ ')+'種'+SEED,STEPS+'手',DEV+'台',bad.join(' | ').slice(0,700),bad.length?log.slice(-40).join(' '):'');await b.close();process.exit(bad.length?1:0)})();
