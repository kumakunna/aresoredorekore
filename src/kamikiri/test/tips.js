// ヒント(下の字)と知らせ(上の札)の出し方: node tips.js
const {open}=require('./lib.js');let ng=0;const ok=(n,v,x='')=>{console.log((v?'○ ':'× ')+n,v?'':x);if(!v)ng++},J=JSON.stringify;
(async()=>{const put=m=>`try{localStorage.setItem('kamikiri.meta',${J(J(m))})}catch{}`,base={tips:{practice:1},plays:4,set:{fs:0},nb:['goma'],tr:{}};
  // 1. わざの札をよける
  for(const [w,h] of [[360,640],[390,780],[800,370]])for(const left of [0,1]){const {b,p}=await open({viewport:{width:w,height:h},hasTouch:true,isMobile:true,init:put({...base,set:{fs:0,wzp:left}})});
    const r=await p.evaluate(()=>{const K=__kami;K.manual=true;K.newRun({mode:'normal',seed:7});for(let i=0;i<90;i++)K.tick(1/60);K.tip('near','当たる直前に飛び立つと「紙一重」。わざのゲージが、一気にたまる');document.getAnimations().forEach(a=>{try{a.finish()}catch{}});const a=document.querySelector('#toast').getBoundingClientRect(),c=document.querySelector('#wz').getBoundingClientRect(),z=Math.min(a.right,c.right)-Math.max(a.left,c.left),y=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);return{on:document.querySelector('#toast').classList.contains('on'),wz:c.width,lap:z>0&&y>0,out:a.left<0||a.right>innerWidth||a.bottom>innerHeight,left:c.left<innerWidth/2}});
    ok(`${w}x${h} わざの札が${left?'左':'右'}: ヒントとかぶらない`,r.on&&r.wz>30&&!r.lap&&!r.out&&r.left===!!left,J(r));await b.close()}
  // 2. 文房具の画面が開くと引っこみ、次の紙で出し直す。読み終わるころの物は、出し直さない
  {const {b,p,errs}=await open({viewport:{width:390,height:780},hasTouch:true,isMobile:true,init:put(base)});
    const r=await p.evaluate(()=>{const K=__kami,o={},T=document.querySelector('#toast'),on=()=>T.classList.contains('on'),st=n=>{for(let i=0;i<n*60;i++)K.tick(1/60)};K.manual=true;K.newRun({mode:'normal',seed:7});st(.5);K.tip('ply','ためしのヒント');o.a=on();K.openPick();o.b=on();K.choose(0);st(1.2);o.c=on();st(1.6);o.d=on()&&T.textContent==='ためしのヒント'&&K.G.phase==='play';st(5);o.e=on();
      K.tip('half','ふたつめ');st(3.4);o.f=on();K.openPick();K.choose(0);st(3);o.g=on()&&T.textContent==='ふたつめ';return o});
    ok('ヒントは、文房具の画面で引っこみ、次の紙でもう一度出る',r.a&&!r.b&&!r.c&&r.d&&!r.e,J(r));ok('読み終わるころだったヒントは、出し直さない',r.f&&!r.g,J(r));ok('エラーなし',!errs.filter(x=>typeof x==='string').length,J(errs));await b.close()}
  // 3. ボスの間に自己ベストをこえて終わった時、その知らせが、つぎの回に出てこない
  {const {b,p}=await open({got:true,viewport:{width:390,height:780},hasTouch:true,isMobile:true,init:put({...base,rec:{normal:{s:500,w:4}}})});
    const r=await p.evaluate(async()=>{const K=__kami,g=document.querySelector('#got'),st=n=>{for(let i=0;i<n*60;i++)K.tick(1/60)},w=ms=>new Promise(r=>setTimeout(r,ms));for(const t of K.TR)K.META.tr[t.id]=1;K.manual=true;K.newRun({mode:'normal',seed:7});st(1);K.G.dir.boss={done:false,upd(){},ratio:()=>1};K.G.score=900;K.bestCheck();const held=K.GOT.pop.length===1&&g.hidden;K.finish(false);await w(400);const end=g.hidden;K.newRun({mode:'normal',seed:8});st(2);await w(400);return{held,end,next:g.hidden,left:K.GOT.pop.length}});
    ok('ボスの間は出さず、終わったら捨てる。つぎの回に、前の知らせが出ない',r.held&&r.end&&r.next&&!r.left,J(r));await b.close()}
  // 4. はじめての人の目標は、「はじめの一歩」から
  {const {b,p}=await open({init:put({tips:{},set:{fs:0}})});const r=await p.evaluate(()=>__kami.nextGoals(3).map(q=>q.t.grp+q.t.n));ok('はじめての人の「つぎの目標」は、はじめの一歩から',r.length===3&&r.every(t=>t[0]==='0'),J(r));await b.close()}
  // 5. 1枚切り終わった時の知らせは、文房具を選ぶ画面で出て、次の紙が始まると引っこむ
  for(const [w,h] of [[390,780],[800,370]]){const {b,p}=await open({got:true,viewport:{width:w,height:h},hasTouch:true,isMobile:true,init:put({...base,tr:{sq1:1}})});
    const r=await p.evaluate(async()=>{const K=__kami,g=document.querySelector('#got'),st=n=>{for(let i=0;i<n*60;i++)K.tick(1/60)},w=ms=>new Promise(r=>setTimeout(r,ms)),o={};K.manual=true;K.newRun({mode:'normal',seed:7});st(1);K.G.phase='clear';K.GOT.pop.push(K.TR[1]);K.gotPop();o.clear=g.hidden;K.G.phase='play';K.openPick();st(.5);await w(350);const q=g.getBoundingClientRect(),C=[...document.querySelectorAll('#pick .card,#pick h2')].map(e=>e.getBoundingClientRect());o.pick=!g.hidden&&g.classList.contains('on');o.lap=C.some(c=>Math.min(q.right,c.right)-Math.max(q.left,c.left)>4&&Math.min(q.bottom,c.bottom)-Math.max(q.top,c.top)>4);o.out=q.left<0||q.right>innerWidth||q.bottom>innerHeight||q.top<0;K.choose(0);st(1);await w(400);o.gone=g.hidden;return o});
    ok(`${w}x${h} 切り終わった時の知らせは、選ぶ画面で、カードにかぶらずに出る`,r.clear&&r.pick&&!r.lap&&!r.out,J(r));ok(`${w}x${h} 次の紙が始まると、引っこむ`,r.gone,J(r));await b.close()}
  // 6. 指をはなした時(touchend)だけでも、音の用意ができる(iPhone は、指を置いた時には音を出させてくれない)
  {const {b,p}=await open({viewport:{width:390,height:664},hasTouch:true,isMobile:true,init:put(base)});const r=await p.evaluate(()=>{const K=__kami,a=!!K.A.c;document.querySelector('#cv').dispatchEvent(new Event('touchend',{bubbles:true}));return[a,!!K.A.c]});ok('指をはなすだけで、音の用意ができる',!r[0]&&r[1],J(r));
    ok('字を打つ所は、どれも 16px より大きい(iPhone が勝手に拡大しない)',await p.evaluate(()=>[...document.querySelectorAll('input:not([type=range]),textarea')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16)));await b.close()}
  console.log(ng?'NG '+ng:'ALL OK')})();
