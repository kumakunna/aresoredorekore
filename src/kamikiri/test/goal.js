// トロフィー・つぎの目標・着がえ・知らせの検査: node goal.js
const {open}=require('./lib.js');const fs=require('fs');let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++},J=JSON.stringify;
(async()=>{const only=process.argv[2]||'123456';
  const old={tips:{practice:1},plays:42,total:4210,maxN:17,wave:12,wins:2,set:{fs:0},seen:{sq:3000},tl:{jougi:4,carbon:3,compass:5},sta:{b:14,n:12,w:22,c:41,k:20261220},rec:{normal:{s:88000,w:12,win:2},race:{s:0,w:0,n:4,t1:19.4}},bugs:{goma:{d:1,n:20,k:700}}};
  const put=m=>`try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta',${J(J(m))})}catch{}`,sp={viewport:{width:390,height:780},hasTouch:true,isMobile:true};
  // 1. はじめて来た人
  if(only.includes('1')){const {b,p,errs}=await open({got:true,...sp,init:put({tips:{practice:1},set:{fs:0}})});await p.waitForTimeout(900);
    ok('はじめて来た人には、開いただけでは何も出ない',await p.evaluate(()=>document.querySelector('#gotS').hidden&&document.querySelector('#got').hidden&&!Object.keys(__kami.META.tr).length));
    ok('はじめての人のタイトルには、まだふせんは無い',await p.evaluate(()=>!__kami.E.some(e=>e.btn==='goal')));
    await p.evaluate(()=>{const K=__kami;K.newRun({mode:'normal',seed:5});K.G.st.kills=3;K.G.st.maxN=6;K.trCheck()});await p.waitForTimeout(500);
    ok('遊んでいる間は、上に小さく出る',await p.evaluate(()=>{const e=document.querySelector('#got'),r=e.getBoundingClientRect();return !e.hidden&&/トロフィー/.test(e.textContent)&&r.left>=0&&r.right<=innerWidth&&r.top>40&&getComputedStyle(e).pointerEvents==='none'}));
    ok('遊んでいる間は、大きな紙は出ない',await p.evaluate(()=>document.querySelector('#gotS').hidden));
    await p.evaluate(()=>{const K=__kami;K.META.maxN=12;K.G.st.kills=30;K.finish(false)});await p.waitForTimeout(1300);
    const r=await p.evaluate(()=>({h:document.querySelector('#gotS').hidden,t:document.querySelector('#gotL').innerText,g:document.querySelector('#rGoal').innerText,gh:document.querySelector('#rGoal').hidden,over:document.querySelector('#gotL').scrollWidth>document.querySelector('#gotL').clientWidth}));
    ok('終わると、もらった物が1枚の紙で出る',!r.h&&/はじめの一枚/.test(r.t)&&/まとめ切り/.test(r.t),J(r));ok('横にはみ出さない',!r.over);ok('結果に、つぎの目標が2つ出る',!r.gh&&(r.g.match(/\d+ \/ \d+/g)||[]).length>=1,r.g);
    const nb=await p.evaluate(()=>document.querySelectorAll('#gotL .big').length);ok('新しい虫も、いっしょに出る',nb>=1,nb);
    await p.click('#gotL [data-wear=h1]');ok('その場で着られる',await p.evaluate(()=>__kami.META.wear.h===1&&__kami.P.bug.wear?.h===1));
    if(nb){const id=await p.evaluate(()=>document.querySelector('#gotL [data-use]').dataset.use);await p.click('#gotL [data-use]');ok('その場で、この虫にできる',await p.evaluate(id=>__kami.META.bug===id&&__kami.P.bug.id===id,id))}
    await p.click('#gotX');ok('とじると、結果にもどる',await p.evaluate(()=>document.querySelector('#gotS').hidden&&!document.querySelector('#result').hidden));
    await p.evaluate(()=>__kami.toTitle());await p.waitForTimeout(900);ok('同じ物は、もう出ない',await p.evaluate(()=>document.querySelector('#gotS').hidden));
    // レベルが上がって、わざや色がふえた時も、同じ紙に出る
    await p.evaluate(()=>{const K=__kami,o={id:'goma',a:1,b:2,k:300,got:['わざ「乱れ切り」']};K.GOT.l=[{...o,k:'lv'}];K.gotShow()});await p.waitForTimeout(200);ok('レベルが上がって、わざがふえた時も出る',await p.evaluate(()=>/レベル2/.test(document.querySelector('#gotL').innerText)&&/乱れ切り/.test(document.querySelector('#gotL').innerText)));await p.click('#gotX');
    await p.reload();await p.waitForTimeout(1500);ok('開き直しても、トロフィーと服が残る。もう一度は出ない',await p.evaluate(()=>__kami.META.tr.sq1>20260101&&__kami.P.bug.wear?.h===1&&document.querySelector('#gotS').hidden));
    ok('1回遊ぶと、タイトルに、つぎの目標のふせんが出る',await p.evaluate(()=>{const e=__kami.E.find(e=>e.btn==='goal');return !!e&&e.info.txt.length>3}));
    ok('エラーなし',!errs.filter(x=>typeof x==='string').length,J(errs));await b.close()}
  // 2. 前から遊んでいた人
  if(only.includes('2')){const {b,p,errs}=await open({got:true,...sp,init:put(old)});await p.waitForTimeout(1300);
    ok('前からの記録の分を、まとめて1回だけわたす',await p.evaluate(()=>!document.querySelector('#gotS').hidden&&document.querySelectorAll('#gotL li').length>8),await p.evaluate(()=>document.querySelectorAll('#gotL li').length));
    ok('前から持っている虫は、「新しい虫」に入らない',await p.evaluate(()=>!document.querySelector('#gotL .big')));await p.keyboard.press('Escape');ok('Esc でとじる',await p.evaluate(()=>document.querySelector('#gotS').hidden));
    await p.reload();await p.waitForTimeout(1300);ok('次に開いた時は、出ない',await p.evaluate(()=>document.querySelector('#gotS').hidden),await p.evaluate(()=>document.querySelector('#gotL').innerText.slice(0,120)+JSON.stringify([__kami.META.nb,Object.keys(__kami.META.tr).length])));
    // 画面
    const bar=await p.evaluate(()=>{const l=[...document.querySelectorAll('.tk:not([hidden])')].map(e=>e.getBoundingClientRect());return{n:l.length,w:Math.min(...l.map(r=>r.width))|0,h:Math.min(...l.map(r=>r.height))|0,r:Math.max(...l.map(r=>r.right))|0,over:[...document.querySelectorAll('.tk:not([hidden]) span')].some(s=>s.scrollWidth>s.parentNode.clientWidth)}});ok('下の札が、1列に収まる',bar.r<=390&&bar.w>=44&&bar.h>=44&&!bar.over,J(bar));
    await p.click('#bGoal');await p.waitForTimeout(500);ok('トロフィーの画面が開く',await p.evaluate(()=>!document.querySelector('#goal').hidden&&document.querySelectorAll('#goBody li').length>50&&document.querySelector('#goBody').scrollWidth<=document.querySelector('#goBody').clientWidth));
    ok('ひみつの物は、名前もすることも出ない',await p.evaluate(()=>{const K=__kami,l=K.TR.filter(t=>t.s&&!K.META.tr[t.id]),tx=document.querySelector('#goBody').innerText;return l.length>3&&l.every(t=>!tx.includes(t.n)&&!tx.includes(t.d))}));
    await p.click('#bGoalX');await p.waitForTimeout(300);await p.click('#bBox');await p.waitForTimeout(400);await p.click('#box [data-d=wear]');await p.waitForTimeout(200);
    ok('着がえの引き出し',await p.evaluate(()=>document.querySelectorAll('#bxBed .sp').length===__kami.HATS.length+__kami.CAPES.length+__kami.FACES.length-3));
    await p.click('#bxBed [data-id=m1]');await p.click('#bxTag [data-a=wear]');ok('着る',await p.evaluate(()=>__kami.META.wear.m===1&&/着ている/.test(document.querySelector('#bxBed [data-id=m1]').textContent)));await p.click('#bxTag [data-a=wear]');ok('ぬぐ',await p.evaluate(()=>__kami.META.wear.m===0));
    await p.click('#bxTag [data-a=back]');await p.click('#bxBed [data-id=h7]');ok('まだの物は、もらい方が出て、着るボタンは無い',await p.evaluate(()=>/全勝/.test(document.querySelector('#bxTag').innerText)&&!document.querySelector('#bxTag [data-a=wear]')));
    // ふせんを切ると、トロフィーの画面
    await p.evaluate(()=>__kami.toTitle());await p.waitForTimeout(700);const q=await p.evaluate(()=>{const K=__kami,e=K.E.find(e=>e.btn==='goal'),v=K.view;return[e.x*v.s+v.ox,e.y*v.s+v.oy]});await p.touchscreen.tap(...q);await p.waitForTimeout(1500);ok('ふせんを切ると、トロフィーの画面が開く',await p.evaluate(()=>!document.querySelector('#goal').hidden));
    ok('エラーなし',!errs.filter(x=>typeof x==='string').length,J(errs));await b.close()}
  // 3. 中身
  if(only.includes('3')){const {b,p,errs}=await open({got:true,init:put(old)});await p.waitForTimeout(500);
    const r=await p.evaluate(()=>{const K=__kami,o={};K.manual=true;
      o.ids=new Set(K.TR.map(t=>t.id)).size===K.TR.length;o.names=new Set(K.TR.map(t=>t.n)).size===K.TR.length;o.num=K.TR.filter(t=>{const[a,b]=t.p();return!(a>=0&&b>0&&Number.isFinite(a+b))}).map(t=>t.id);
      const w=K.TR.map(t=>t.w).filter(Boolean),all=[...K.HATS.map((x,i)=>x&&'h'+i),...K.CAPES.map((x,i)=>x&&'m'+i),...K.FACES.map((x,i)=>x&&'f'+i)].filter(Boolean);o.wear=w.length===new Set(w).size&&all.every(x=>w.includes(x))&&w.every(x=>all.includes(x));
      // 全部とれるか: いちばん進んだ記録を作る
      const M=K.META;Object.assign(M,{total:2e5,maxN:60,wins:9,clean:1,kusu:1,wave:12,ura:1,vw:1,rk:'a'.repeat(32),plays:99});for(const k in K.TOOLS)M.tl[k]=5;Object.assign(M.sta,{b:99,n:99,w:200,c:99});for(const b of K.BUGS)M.bugs[b.id]={d:1,n:1,k:9999};
      Object.assign(M.rec,{normal:{s:1,w:12,win:1},hard:{s:1,w:12,win:1},endless:{s:1,w:31},ultra:{s:1,w:12,win:1},rush:{s:0,w:9,t9:280,n9:2,win:2,ura:1},storm:{s:1,w:1,k:1000,t9:100},kami:{s:1,w:1,k:1000,t9:100},race:{s:0,w:0,n:9,t1:10,t2:10,t3:10,t4:10,t5:10},cobo:{s:1,w:10,win:1},week:{wk:20261221,s:1,w:12,wp:3,wc:3},pb:Object.fromEntries(K.RUSH.map(x=>[x,9]))});M.ct={pp:1,dd:14,wk:12,vs:1,hp:3,rk:1,sp:1,h1:1,tl:1,we:1,rv0:1,rv1:2,rv2:1,rv3:1,rv4:1};K.trCheck({quiet:true});
      o.left=K.TR.filter(t=>!M.tr[t.id]).map(t=>t.id);o.next=K.nextGoals(3).length;
      // 見た目の数
      o.look=[];K.wearOn('h3',true);K.wearOn('m2',true);K.wearOn('f4',true);const n=K.lookN('ruri'),q=K.lookOf('ruri',n);o.look=[n,q.wear?.h,q.wear?.m,q.wear?.f,q.id];o.bad=[K.lookOf('ruri',999999999).wear?.h||0,K.lookOf('x','<b>').id,K.lookOf('goma',-5).id];
      M.tr={};o.lock=K.wearNow();o.cant=K.wearOn('h7',true);
      return o});
    ok('しるしと名前が、かぶらない',r.ids&&r.names);ok('進みぐあいは、いつも数字',!r.num.length,J(r.num));ok('着がえの1つずつに、もらえるトロフィーが1つある',r.wear);
    const m=new Date().getMonth()*100+new Date().getDate(),sea=['xmas','ny'];ok('全部のトロフィーが、とれる形になっている(季節の物をのぞく)',r.left.every(x=>sea.includes(x)),J(r.left));
    ok('見た目の数が、行って帰ってくる',J(r.look)==='[402030,3,2,4,"ruri"]'||r.look[0]%10>=0&&r.look.slice(1).join()==='3,2,4,ruri',J(r.look));ok('おかしな数でも、こわれない',r.bad[1]==='goma'&&r.bad[2]==='goma',J(r.bad));ok('持っていない服は、着られない',r.lock===null&&r.cant===false,J([r.lock,r.cant]));
    // 引っこし
    const c=await p.evaluate(()=>{const K=__kami,c=K.cleanMeta({plays:3,tr:{sq1:20261224,xx:1,god:'<b>',b1:-4},ct:{vs:3,rk:2,'<x>':1,toolongkey:2},wear:{h:99,m:'x',f:2,z:4},nb:['goma','<b>','ruri'],ws:{h1:1,h999:1},bs:{tsuru:1,x:1},rec:{pb:{tsuru:12.5,senba:80},week:{wk:20261222,s:5,w:3}}});return c});
    ok('外から来た記録は、決まった物だけ残る',J(c.tr)==='{"sq1":20261224}'&&J(c.ct)==='{"vs":3,"rk":2}'&&J(c.wear)==='{"h":0,"m":0,"f":2}'&&J(c.nb)==='["goma","ruri"]'&&J(c.ws)==='{"h1":1}'&&J(c.bs)==='{"tsuru":1}'&&c.rec.pb.tsuru===12.5&&!c.rec.week,J(c));
    const g=await p.evaluate(()=>{const K=__kami,M=K.META;M.plays=5;M.tr={sq1:20261225,b1:20261224};M.ct={rk:5,vs:1};M.wear={h:1,m:0,f:0};M.rec.pb={tsuru:12,roll:30};M.rec.week={wk:20261228,s:50,w:4,wp:2,wc:1};K.takeIn({meta:{plays:9,tr:{sq1:20261224,n5:20261223},ct:{rk:2,vs:4},wear:{h:2},rec:{pb:{tsuru:14,roll:20,paku:9},week:{wk:20261221,s:900,w:12,wp:1,wc:1}}}});const a=JSON.stringify([M.tr.sq1,M.tr.b1,M.tr.n5,M.ct.rk,M.ct.vs,M.wear.h,M.rec.pb.tsuru,M.rec.pb.roll,M.rec.pb.paku,M.rec.week.wk,M.rec.week.s,M.rec.week.wp]);K.takeIn({meta:{plays:9,rec:{week:{wk:20261228,s:80,w:3}}}});return[a,M.rec.week.s,M.rec.week.w]});
    ok('2つの記録を合わせる: 早い日・よい方・新しい週',g[0]==='[20261224,20261224,20261223,2,4,1,12,20,9,20261228,50,2]'&&g[1]===80&&g[2]===4,J(g));
    ok('エラーなし',!errs.filter(x=>typeof x==='string').length,J(errs));await b.close()}
  // 5. 自己ベストをこえた時・あと少しだった時
  if(only.includes('5')){const {b,p,errs}=await open({got:true,...sp,init:put({tips:{practice:1},plays:4,set:{fs:0},tr:{sq1:1},nb:['goma'],rec:{normal:{s:5000,w:4}},best:5000})});
    const r=await p.evaluate(async()=>{const K=__kami,G=K.G,o={},g=()=>document.querySelector('#got'),st=n=>{for(let i=0;i<n*60;i++)K.tick(1/60)};K.manual=true;for(const t of K.TR)K.META.tr[t.id]=1;
      K.newRun({mode:'normal',seed:7});st(1);G.score=4999;st(1);o.before=g().hidden;G.score=5001;st(1);o.txt=g().innerText.replace(/\s+/g,' ');o.vis=!g().hidden;await new Promise(r=>setTimeout(r,3400));o.gone=g().hidden;G.score=9000;st(2);o.once=g().hidden;
      K.newRun({mode:'normal',seed:7});G.score=4200;G.wave=3;K.finish(false);o.near=document.querySelector('#rBest').textContent;K.newRun({mode:'normal',seed:7});G.score=900;K.finish(false);o.far=document.querySelector('#rBest').textContent;
      K.META.rec.easy=undefined;K.newRun({mode:'easy',seed:7});G.score=50;st(1);o.first=g().hidden;return o});
    ok('自己ベストをこえた時に、1回だけ出る',r.before&&r.vis&&/自己ベストをこえた/.test(r.txt)&&/5,000点/.test(r.txt)&&r.gone&&r.once,J(r));ok('あと少しだった時は、あと何点かが出る',/まで、あと 800点/.test(r.near)&&!/あと/.test(r.far),J([r.near,r.far]));ok('はじめてのモードでは、出ない',r.first);ok('エラーなし',!errs.filter(x=>typeof x==='string').length,J(errs));await b.close()}
  // 6. はじめての練習の間は、知らせを出さない
  if(only.includes('6')){const {b,p,errs}=await open({got:true,...sp});await p.evaluate(()=>{const K=__kami;K.manual=true;K.newRun({mode:'normal',seed:7});for(let i=0;i<150;i++)K.tick(1/60)});const r=await p.evaluate(()=>{const K=__kami;K.GOT.pop.push(K.TR[0]);K.trCheck();const a=[!!K.G.prac,document.querySelector('#got').hidden];document.querySelector('#skip').click();for(let i=0;i<60;i++)K.tick(1/60);return[...a,!!K.G.prac,document.querySelector('#got').hidden]});ok('れんしゅうの間は待って、1枚目から出る',J(r)==='[true,true,false,false]',J(r));ok('エラーなし',!errs.filter(x=>typeof x==='string').length,J(errs));await b.close()}
  // 4. 題字をいっぺんに切る
  if(only.includes('4')){const {b,p}=await open({got:true,viewport:{width:1280,height:720},init:put(old)});await p.waitForTimeout(1200);await p.evaluate(()=>{document.querySelector('#gotX').click();const K=__kami;K.manual=true;for(const e of K.E.filter(e=>e.type==='letter'))K.kill(e,null,{nx:1,ny:0,dx:0,dy:1,px:e.x,py:e.y,pow:1});for(let i=0;i<60;i++)K.tick(1/60)});ok('題字4文字をいっぺんに切ると、ひみつのトロフィー',await p.evaluate(()=>!!__kami.META.tr.logo));await b.close()}
  console.log(ng?'NG '+ng:'ALL OK')})();
