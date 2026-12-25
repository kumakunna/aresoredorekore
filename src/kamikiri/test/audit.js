// 画面の監査: 全部の画面を、いろいろな大きさで開いて、はみ出し・小さい字・うすい字・小さいボタン・重なりを数える。  node audit.js [360x640,…] [写真の置き場]
const {open}=require('./lib.js');const fs=require('fs');
const SZ=(process.argv[2]||'360x640,390x844,667x375,820x1180,1280x720').split(',').map(s=>s.split('x').map(Number)),DIR=process.argv[3]||'';
const old={v:1,tips:{practice:1},plays:142,total:14210,maxN:27,wave:12,wins:6,best:188000,kusu:3,clean:1,ura:1,set:{fs:0},seen:{sq:3000,plane:900,frog:700,ball:500,star:400,yakko:300,kabuto:200,cicada:90,boat:90,fox:40,box:44,gtsuru:12,tsuru:9,roll:7,sumo:6,paku:5,sama:4,shiki:3,kage:2},tl:{jougi:40,carbon:30,compass:50,futoi:9,hasami:4},rec:{easy:{s:22000,w:12,win:1},normal:{s:188000,w:12,win:4},hard:{s:99000,w:9,win:0},endless:{s:288000,w:19,win:0},rush:{s:0,w:9,win:1,t9:391.2,n9:1},ultra:{s:12000,w:5,win:0},race:{s:0,w:0,n:14,t1:19.4,t2:26.1,t3:31.9}},bugs:{goma:{d:20261201,n:90,k:9700},ruri:{d:20261204,n:20,k:1700},shiro:{d:20261205,n:3,k:200}},sta:{b:44,n:320,w:220,c:41,k:20261220,t:15000,f:900000,h:90,m:40,z:30},name:'くまのこ',rn:'くまのこ'};
const probe=()=>{
  const out=[],W=innerWidth,H=innerHeight,vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&+s.opacity>.05&&!e.closest('[hidden]')};
  const lum=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},rgb=s=>{const m=s.match(/[\d.]+/g);return m?m.map(Number):null};
  const bgOf=e=>{let q=e;while(q){const s=getComputedStyle(q);if(s.backgroundImage!=='none'&&!/^linear-gradient\(rgba?\(0, 0, 0, 0/.test(s.backgroundImage)&&s.backgroundImage.includes('url('))return null;const b=rgb(s.backgroundColor);if(b&&(b.length<4||b[3]>.9))return b;if(b&&b[3]>.05)return null;q=q.parentElement}return null};
  const open=[...document.querySelectorAll('.scr:not([hidden]),#menu:not([hidden]),#hud:not([hidden]),#result:not([hidden]),#gotS:not([hidden])')];const tag=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:''))+'「'+(e.innerText||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').slice(0,18)+'」';
  const top=[...document.querySelectorAll('#gotS:not([hidden])')][0]||open[open.length-1];if(!top)return out;const all=[...document.querySelectorAll('body *')].filter(e=>vis(e)&&(e===top||top.contains(e)||(!document.querySelector('.scr:not([hidden])')&&!e.closest('script,style'))));
  for(const e of all){
    if(/^(SVG|PATH|G|USE|CIRCLE|RECT|CANVAS|SCRIPT|STYLE)$/i.test(e.tagName)||e.closest('svg'))continue;const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
    if(own){const f=parseFloat(s.fontSize);if(f<11.5)out.push(['小さい字',f.toFixed(1)+'px',tag(e)]);
      const fg=rgb(s.color),bg=bgOf(e);if(fg&&bg&&(fg.length<4||fg[3]>.95)&&!e.closest(':disabled')){const a=lum(fg),b=lum(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<(f>=18.6&&+s.fontWeight>=700||f>=24?3:4.5))out.push(['うすい字',k.toFixed(2),tag(e)])}
      if((s.overflowX==='hidden'||s.textOverflow==='ellipsis')&&e.scrollWidth>e.clientWidth+1)out.push(['切れた字',`${e.scrollWidth}/${e.clientWidth}`,tag(e)]);
      if(r.right>W+1||r.left<-1)out.push(['横にはみ出し',`${r.left|0}..${r.right|0}/${W}`,tag(e)])}
    if(/^(BUTTON|A|INPUT|SELECT)$/.test(e.tagName)&&!e.disabled){if(r.height<38||r.width<38)out.push(['小さいボタン',`${r.width|0}×${r.height|0}`,tag(e)]);
      const x=r.left+r.width/2,y=r.top+r.height/2;if(x>0&&x<W&&y>0&&y<H){const q=document.elementFromPoint(x,y);if(q&&q!==e&&!e.contains(q)&&!q.contains(e))out.push(['何かの下',tag(q),tag(e)])}}
  }
  const sc=[top,...top.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&/auto|scroll/.test(getComputedStyle(e).overflowX)&&e.clientWidth>0).map(tag);if(sc.length)out.push(['横に動く',sc.slice(0,2).join(),'']);
  return out};
(async()=>{let tot=0;for(const[w,h]of SZ){
  const tp=w<1000,{b,p,errs}=await open({got:true,viewport:{width:w,height:h},hasTouch:tp,isMobile:tp,init:`try{localStorage.setItem('kamikiri.meta',${JSON.stringify(JSON.stringify(old))})}catch{}`});await p.waitForTimeout(700);
  const seen=new Set(),chk=async n=>{await p.waitForTimeout(220);const l=await p.evaluate(probe);for(const[k,v,t]of l){const id=k+t;if(seen.has(id))continue;seen.add(id);tot++;console.log(`${w}x${h} ${n}: ${k} ${v} ${t}`)}if(DIR)await p.screenshot({path:`${DIR}/${w}x${h}_${n}.png`})};
  const K=f=>p.evaluate(f),fin=async()=>{};
  await chk('もらった紙');await K(()=>{document.querySelector('#gotS').hidden=true});await chk('題字');
  for(const[n,f]of[['モード',()=>__kami.buildModes()],['コース',()=>__kami.buildCourses()],['裏',()=>__kami.buildUra()],['ボス',()=>__kami.buildBosses()]]){await K(()=>{document.querySelector('#menu').hidden=true});await K(f);await p.waitForTimeout(500);await chk(n)}
  await K(()=>__kami.toTitle());for(const[n,id]of[['トロフィー','#bGoal'],['統計','#bStat'],['設定','#bSet'],['遊び方','#bHelp']]){const e=await p.$(id);if(!e){console.log('ボタンが無い',id);continue}await p.click(id);await chk(n);await K(()=>{for(const q of document.querySelectorAll('.scr'))q.hidden=q.hidden});await p.keyboard.press('Escape');await p.waitForTimeout(150);if(await K(()=>!document.querySelector('#menu')||document.querySelector('#menu').hidden))await K(()=>__kami.toTitle())}
  // アカウント(ログインの画面は、サーバーに置いた版だけに出るので、ここでは形だけを見る)
  await K(()=>{for(const q of['#bAcc','#bShare','#bHome'])document.querySelector(q).hidden=false;__kami.accSee(null);__kami.toTitle()});await chk('題字 上の札');
  await K(()=>{const M=__kami.META;M.ct={...M.ct,rv0:12,rv1:3};__kami.RI.res=null;__kami.openRv()});await chk('ライバル');await K(()=>{__kami.RI.res={i:3,win:false,first:false,sent:128,why:'time'};for(const k of[2,3,4])__kami.META.ct['rv'+k]=1;__kami.openRv(3)});await chk('ライバル 負け');await K(()=>{__kami.RI.res={i:4,win:true,first:true,sent:36,why:'last'};__kami.openRv(4)});await chk('ライバル 勝ち');
  await K(()=>{__kami.openAcc();document.querySelector('#accEr').textContent='ユーザー名かパスワードがちがうようです。もう一度たしかめてね'});await chk('アカウント 入る');
  await K(()=>{__kami.ACC.code=true;__kami.accMode(true);document.querySelector('#accEr').textContent='登録コード（合言葉）がちがうようです。係の人にたずねてね'});await chk('アカウント 作る');
  await K(()=>{__kami.accSee({id:1,name:'とてもながいなまえのカミキリムシさん'});__kami.openAcc()});await chk('アカウント 入っている');await K(()=>document.querySelector('#bAccOut').click());await chk('アカウント 出る');
  await K(()=>__kami.toTitle());await chk('題字 名前の札');await K(()=>{__kami.accSee(null);for(const q of['#bAcc','#bShare','#bHome'])document.querySelector(q).hidden=true});
  for(const d of['bug','wear','paper','tool']){await K(d=>__kami.openBox(d),d).catch(()=>{});await p.evaluate(d=>__kami.openBox(d),d);await chk('標本箱 '+d);await p.evaluate(()=>document.querySelector('#bxGrid button,#box .cell,#box [data-id]')?.click());await chk('標本箱 '+d+' くわしく')}
  await K(()=>__kami.toTitle());
  await K(()=>{const K=__kami;K.manual=true;K.newRun({mode:'normal',seed:7});K.tick(.05)});await chk('文房具えらび');
  await K(()=>{const K=__kami,G=K.G;for(let i=0;i<200&&/pick/.test(G.phase);i++){K.choose(0);K.tick(.05)}Object.assign(G.tools,{jougi:2,carbon:1,compass:2,hasami:1,bunchin:1,shred:1,laser:1});for(let i=0;i<30;i++)K.tick(1/60);K.render()});await chk('遊んでいる時');
  await p.click('#bPause');await chk('一時停止');await p.evaluate(()=>document.querySelector('#pause button.tool,#paTools button,#pause [data-t]')?.click());await chk('一時停止 文房具');await p.click('#bGo').catch(()=>{});
  await K(()=>{const K=__kami;K.G.score=43210;K.G.wave=7;K.G.st.kills=431;K.finish(false);for(let i=0;i<240;i++)K.tick(1/60)});await p.waitForTimeout(700);await K(()=>{document.querySelector('#gotS').hidden=true});await chk('結果');
  await K(()=>{const K=__kami;K.META.bs={roll:1};K.pbStart('roll');for(let i=0;i<400&&/pick/.test(K.G.phase);i++){K.choose(0);K.tick(.05)}for(let i=0;i<240&&!K.G.dir?.boss;i++)K.tick(1/60);K.G.st.time=33.3;K.G.dir.boss.done=true;for(let i=0;i<260;i++)K.tick(1/60)});await K(()=>{document.querySelector('#gotS').hidden=true});await chk('ボス練習の結果');
  await K(()=>{const K=__kami;K.startRace(1);for(let i=0;i<60;i++)K.tick(1/60);K.render()});await chk('レース');
  const e=errs.filter(x=>typeof x==='string');if(e.length)console.log('ERR',JSON.stringify(e).slice(0,600));await b.close()}
  console.log('合計',tot)})();
