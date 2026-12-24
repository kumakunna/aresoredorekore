// 記録が、すぐ閉じても残るか(localStorage が書ききれていない・消された時に、もう1つの保存場所から戻る)
const {open}=require('./lib.js');let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++};
(async()=>{const {b,c,p,errs}=await open({viewport:{width:390,height:780},hasTouch:true,isMobile:true});
  const M=()=>p.evaluate(()=>({best:__kami.META.best,line:__kami.opt('line'),save:__kami.store.get('save',null)?.wave,btn:__kami.E.filter(e=>e.btn).map(e=>e.btn).join(),name:__kami.META.name}));
  await p.evaluate(()=>{const K=__kami;K.META.name='くま';K.META.best=4321;K.META.plays=2;K.setOpt('line',2);K.META.tips.practice=1;K.manual=true;K.newRun({mode:'normal',seed:3});K.startWave(4)});await p.waitForTimeout(250);
  await p.evaluate(()=>{for(const k of Object.keys(localStorage))localStorage.removeItem(k)});await p.reload();await p.waitForTimeout(900);let m=await M();ok('全部消えても、もどる',m.best===4321&&m.line===2&&m.save===4&&m.btn.includes('save')&&m.name==='くま',JSON.stringify(m));
  // 古い localStorage と、新しい控え
  await p.evaluate(()=>{const K=__kami,old={...localStorage};K.META.best=9000;K.setOpt('line',1);window.__old=old});await p.waitForTimeout(250);await p.evaluate(()=>{for(const[k,v]of Object.entries(window.__old))localStorage.setItem(k,v)});await p.reload();await p.waitForTimeout(900);m=await M();ok('書ききれていなかった分だけ、もどる',m.best===9000&&m.line===1,JSON.stringify(m));
  // 控えが古い時は、使わない
  await p.evaluate(()=>{localStorage.setItem('kamikiri.meta',JSON.stringify({...__kami.META,best:12000}));localStorage.setItem('kamikiri.at',JSON.stringify({meta:Date.now()+5000,save:Date.now()+5000}));localStorage.setItem('kamikiri.save','null')});await p.reload();await p.waitForTimeout(900);m=await M();ok('控えの方が古ければ、そのまま',m.best===12000&&m.save===undefined&&!m.btn.includes('save'),JSON.stringify(m));
  // すぐ閉じる(書いた直後に読みこみ直し)を、くり返す
  let lost=0;for(let i=1;i<=12;i++){await p.evaluate(i=>{__kami.META.best=20000+i;__kami.store.set('meta',__kami.META)},i);await p.reload();await p.waitForTimeout(500);if((await M()).best!==20000+i)lost++}ok('書いた直後に閉じても残る(12回)',lost===0,'消えた回数 '+lost);
  // 使えない所でも動く
  const q=await c.newPage();await q.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{get(){throw new Error('SecurityError')}});Object.defineProperty(window,'localStorage',{get(){throw new Error('SecurityError')}})});const er=[];q.on('pageerror',e=>er.push(e.message));await q.goto('file://'+require('./env').PAGE);await q.waitForTimeout(700);await q.evaluate(()=>{__kami.META.best=5;__kami.setOpt('line',2);__kami.newRun({})});await q.waitForTimeout(300);ok('保存がまったく使えない所でも遊べる',!er.length,er.join());
  const e=errs.filter(x=>typeof x==='string');ok('エラーなし',!e.length,e.join('\n'));await b.close();console.log(ng?'NG '+ng:'ALL OK')})();
