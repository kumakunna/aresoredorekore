// WEBアプリ版: 記録を預ける・戻る・引っこす・電波なしで開く・消す。U=サーバーの住所
const {SHOT}=require('./env');
const {open}=require('./lib.js');const path=require('path');const U=(process.env.U||'http://127.0.0.1:4391')+'/kamikiri/';
const fs=require('fs');let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++};const J=JSON.stringify;
(async()=>{
  const phone={viewport:{width:390,height:780},hasTouch:true,isMobile:true,deviceScaleFactor:2};
  const {b,c,p,errs}=await open({...phone});      // 書体の用意もかねて、まず、サーバーに置いていない画面から
  const visit=async(ctx,url=U)=>{const q=await ctx.newPage();q.on('pageerror',e=>errs.push('PAGEERROR '+e.message));q.on('console',m=>{if(m.type()==='error')errs.push('error '+m.text())});await q.goto(url);await q.waitForTimeout(900);return q};
  const forget=q=>q.evaluate(async()=>{const d=await __kami.vault.db;d&&d.close();localStorage.clear();await new Promise(r=>{const x=indexedDB.deleteDatabase('kamikiri');x.onsuccess=x.onerror=x.onblocked=r})});      // ブラウザの中の記録を、控えごと消す
  const M=q=>q.evaluate(()=>{const{META}=__kami;return{best:META.best,plays:META.plays,maxN:META.maxN,rec:META.rec,bug:META.bug,save:!!__kami.store.get('save',null),name:META.name,line:__kami.opt('line')}});
  const server=q=>q.evaluate(async()=>(await(await fetch('api/save')).json()).data);
  let q=await visit(c);ok('はじめて開いただけでは、何も預けない',await server(q)===null&&!(await c.cookies()).some(k=>k.name==='kk_id'));
  await q.evaluate(()=>{const K=__kami;K.META.name='くま';K.META.tips.practice=1;K.manual=true;K.newRun({mode:'normal',seed:3});K.G.score=54321;K.G.st.time=90;K.G.st.maxN=11;K.G.st.kills=90;K.startWave(5)});await q.waitForTimeout(4300);
  let s=await server(q);ok('途中の1回が預けられる',s&&s.save&&s.save.wave===5,J(s));ok('名前は送らない',s&&!('name'in s.meta));ok('cookie は画面から読めない',await q.evaluate(()=>!document.cookie.includes('kk_id')));
  await q.evaluate(()=>{const K=__kami;K.setOpt('line',2);K.finish(false)});await q.waitForTimeout(15800);s=await server(q);ok('終わった結果が預けられる',s.meta.best===54321&&s.meta.maxN===11&&s.save===null,J(s));
  // ブラウザが記録を消した
  await forget(q);await q.close();q=await visit(c);let m=await M(q);ok('ブラウザの記録が消えても、開くだけで戻る',m.best===54321&&m.maxN===11&&m.line===2,J(m));ok('戻ったと知らせる',(await q.textContent('#toast')).includes('もどした'));await q.screenshot({path:SHOT+'web_1.png'});
  // 途中の1回も戻る
  await q.evaluate(()=>{const K=__kami;K.manual=true;K.newRun({mode:'hard',seed:3});K.startWave(7)});await q.evaluate(()=>__kami.cloud.push());await q.waitForTimeout(400);await forget(q);await q.close();q=await visit(c);ok('「つづきから」も戻る',await q.evaluate(()=>__kami.E.some(e=>e.btn==='save')&&__kami.store.get('save').wave===7&&__kami.store.get('save').mode==='hard'));
  // 引っこし番号(別の端末)
  const c2=await b.newContext({...phone,locale:'ja-JP'});let r=await visit(c2);await r.evaluate(()=>{const K=__kami;K.META.best=999;K.META.maxN=20;K.META.plays=1;K.openSet()});ok('別の端末には、かってに出ない',(await M(r)).best===999);
  await q.click('#bSet');await q.waitForSelector('#set:not([hidden])');await q.waitForTimeout(350);ok('設定の文(WEB版)',(await q.textContent('#setKeep')).includes('サーバーの両方'));await q.click('#setOut');await q.waitForTimeout(500);const msg=await q.textContent('#setMsg'),code=(/([2-9A-Z]{4}-[2-9A-Z]{4})/.exec(msg)||[])[1];ok('引っこし番号が出る '+code,!!code,msg);await q.locator('#setMsg').scrollIntoViewIfNeeded();await q.screenshot({path:SHOT+'web_2.png'});
  await r.click('#setLoad');await r.fill('#setCode',code.toLowerCase());await r.click('#setLoad');await r.waitForTimeout(500);m=await M(r);ok('番号で移せて、よい方が残る',m.best===54321&&m.maxN===20,J(m));
  await r.click('#setLoad');await r.fill('#setCode','ZZZZ-ZZZZ');await r.click('#setLoad');await r.waitForTimeout(400);ok('ちがう番号は、そう言う',(await r.textContent('#setMsg')).includes('見つからない'));await r.close();await c2.close();
  // アーティファクト版から引っこす
  const site=/VS_SITE='([^']*)'/.exec(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'))[1];await p.goto('file://'+path.join(__dirname,'../index.html'));await p.waitForTimeout(500);
  const link=await p.evaluate(()=>{const K=__kami;K.META.best=77777;K.META.plays=30;K.META.rec={hard:{s:5000,w:9,win:1}};K.META.bug='ruri';K.META.name='くま';K.META.day={k:20261223,s:4000};K.begin('vs');return K.moveLink()});await p.waitForTimeout(800);await p.screenshot({path:SHOT+'web_3.png'});
  ok('引っこしのリンクは # の後ろ('+link.length+'字)',link.startsWith(site+'#kk='));ok('リンクに名前を入れない',!Buffer.from(link.split('#kk=')[1],'base64url').toString().includes('くま'));
  const c3=await b.newContext({...phone,locale:'ja-JP'});r=await visit(c3,U+'#'+link.split('#')[1]);m=await M(r);ok('リンクから開くと、記録を引きつぐ',m.best===77777&&m.rec.hard.win===1&&m.bug==='ruri',J(m));ok('住所の後ろは消える',await r.evaluate(()=>location.hash===''));await r.waitForFunction(()=>document.querySelector('#toast').textContent.includes('引きついだ'),null,{timeout:4000}).catch(()=>{});ok('引きついだと知らせる',(await r.textContent('#toast')).includes('引きついだ'),await r.textContent('#toast'));await r.screenshot({path:SHOT+'web_4.png'});await r.waitForTimeout(3200);ok('引きついだ記録も預けられる',(await server(r))?.meta.best===77777);
  // わるい記録を持ちこまれた時
  const bad=await r.evaluate(()=>{const K=__kami;window.__x=0;const evil='<img src=x onerror="window.__x=1">';K.takeIn({meta:{best:evil,maxN:evil,plays:evil,total:1e99,wave:-5,rec:{normal:{w:evil,s:evil},['__proto__']:{w:1},constructor:{w:3}},seen:{sq:evil,zz:5},tl:{lami:1,zz:9},bug:evil,mode:'vs',set:{se:999,mus:evil},tips:{[evil]:1}},save:{v:1,mode:'vs',wave:3,bug:'goma'}});K.toTitle();K.openBox();return JSON.stringify(K.META)});await r.waitForTimeout(300);ok('わるい記録は、数字と決まった名前だけ残る',!/img|onerror|zz/.test(bad)&&!await r.evaluate(()=>window.__x)&&(await M(r)).best===77777,bad);
  await r.close();await c3.close();
  // 電波なし
  await q.evaluate(()=>navigator.serviceWorker.ready);await q.reload();await q.waitForTimeout(700);await c.setOffline(true);await q.reload().catch(()=>{});await q.waitForTimeout(900);m=await M(q).catch(e=>({e:e.message}));ok('電波が切れていても開いて、記録もある',m.best===54321,J(m));
  await q.evaluate(()=>{const K=__kami;K.META.best=60000;K.setOpt('line',1)});await q.waitForTimeout(4000);await c.setOffline(false);await q.evaluate(()=>{__kami.cloud.next=0;__kami.cloud.touch()});await q.waitForTimeout(4200);ok('電波がもどったら預ける',(await server(q)).meta.best===60000,J(await server(q)));
  // 消す
  await q.evaluate(()=>__kami.openSet());await q.click('#setWipe');await q.click('#setWipe');await q.waitForTimeout(500);ok('記録を消すと、サーバーからも消える',await server(q)===null&&(await M(q)).best===0,J(await server(q)));
  await q.waitForTimeout(500);await q.close();q=await visit(c);ok('消した記録は、もどってこない',(await M(q)).best===0);
  const mf=await q.evaluate(async()=>{const l=document.querySelector('link[rel=manifest]').href;const j=await(await fetch(l)).json();const g=await Promise.all(j.icons.map(async i=>(await fetch(new URL(i.src,l))).status));return[j.name,g.join()]});ok('アプリの説明書とアイコン '+J(mf),mf[1]==='200,200,200');
  const sc=await q.evaluate(()=>({share:!document.querySelector('#bShare').hidden,menu:document.querySelector('#menu').getBoundingClientRect().height}));ok('共有ボタンが出て、下のボタンは1列 '+J(sc),sc.share&&sc.menu<90);await q.screenshot({path:SHOT+'web_5.png'});
  const e=errs.filter(x=>typeof x==='string'&&!/ERR_INTERNET_DISCONNECTED|ERR_FAILED|404|WebKit encountered an internal error/.test(x));ok('エラーなし',!e.length,e.join('\n'));await b.close();console.log(ng?'NG '+ng:'ALL OK')})();
