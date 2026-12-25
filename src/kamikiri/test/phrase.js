// 文が、言葉の途中で折れていないか。iPhone の Safari は、文節で折る決まり(word-break:auto-phrase)を知らないので、/js/box-phrase.js が切れ目を置く
//   先に vsdev.js を立てて → WK=1 node phrase.js(iPhone と同じ種類)・node phrase.js(Chrome)。LIST=1 で、折れた所を全部出す。Chrome の決め方と辞書がちがう所が少しあるので、0 でなくてもよい(文の1.2%まで)
const {SHOT,CHROME,ROOT,WK}=require('./env');const {chromium}=require('./env').pw;const fs=require('fs'),path=require('path');const U=(process.env.U||'http://127.0.0.1:4391')+'/kamikiri/';
const DICT=fs.readFileSync(path.join(ROOT,'public/js/budoux-ja.js'),'utf8');
const old={v:1,tips:{practice:1},plays:142,total:14210,maxN:27,wave:12,wins:6,best:188000,kusu:3,clean:1,ura:1,set:{fs:0},seen:{sq:3000,plane:900,frog:700,ball:500,star:400,yakko:300,kabuto:200},tl:{jougi:40,carbon:30},bs:{roll:3,kabu:1,senba:1},mc:{normal:60,endless:20},ct:{runs:142,vs:4,vw:2}};
/* いま見えている箱の中の文を、1字ずつ測って、行の変わり目が文節の途中なら数える */
const probe=()=>{
  const out=[];let n=0;const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&+s.opacity>.05&&!e.closest('[hidden]')};
  const inl=e=>/^inline$|^contents$/.test(getComputedStyle(e).display);const done=new Set();
  const w=document.createTreeWalker(document.body,4);let t;while((t=w.nextNode())){let b=t.parentElement;if(!b||b.closest('script,style,svg,option,title')||!vis(b))continue;while(inl(b)&&b.parentElement)b=b.parentElement;if(done.has(b))continue;done.add(b);
    // 箱の中の字を、つながっている分ずつ(改行や、中の箱で切れる所まで)集める
    let run=[];const fin=()=>{const s=run.map(q=>q[0]).join('');if(s.length>=6&&/[ぁ-ん]/.test(s)){n++;const cut=new Set();let k=0;for(const x of BudouxJa.parse(s)){k+=x.length;cut.add(k)}
        for(let i=1;i<run.length;i++){const a=run[i-1][1],c=run[i][1];if(!a||!c||c.top<a.top+a.height*.6)continue;if(!cut.has(i)&&!/折り紙の$/.test(s.slice(0,i))&&!/[、。!?！？)」』…・:：\s]/.test(run[i-1][0])&&!/[（(「『\s]/.test(run[i][0]))out.push(s.slice(Math.max(0,i-9),i)+'／'+s.slice(i,i+7)+' '+(b.id?'#'+b.id:b.tagName+'.'+b.className))}}run=[]};
    const go=e=>{for(const c of e.childNodes){if(c.nodeType===3){const r=document.createRange();for(let i=0;i<c.length;i++){r.setStart(c,i);r.setEnd(c,i+1);const q=r.getClientRects()[0];run.push([c.data[i],q&&q.width?{top:q.top,height:q.height}:null])}}else if(c.nodeType===1){if(c.tagName==='BR'||c.tagName==='CANVAS'||c.tagName==='svg'){fin()}else if(c.tagName!=='WBR'){if(inl(c))go(c);else fin()}}}};go(b);fin()}
  return{out,n}};
(async()=>{let bad=0,all=0;const seen=new Set();for(const[w,h]of(process.env.S||'360x640,390x844,320x568,667x375').split(',').map(s=>s.split('x').map(Number))){
  const b=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--mute-audio']}),c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:2,locale:'ja-JP',serviceWorkers:'block'}),p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));
  await p.addInitScript(o=>{try{localStorage.setItem('kamikiri.meta',o)}catch{}},JSON.stringify(old));await p.goto(U);await p.evaluate(()=>document.fonts.ready);await p.evaluate(DICT);await p.waitForTimeout(1200);
  if(w===360){const s=await p.evaluate(()=>({k:CSS.supports('word-break','auto-phrase'),w:document.querySelectorAll('wbr').length}));console.log(WK?'WebKit':'Chrome','文節で折る決まりを知っている',s.k,'置いた切れ目',s.w)}
  let sum=0,m=0;const chk=async name=>{await p.waitForTimeout(260);const r=await p.evaluate(probe);m+=r.n;for(const s of r.out){sum++;const id=w+s;if(seen.has(id))continue;seen.add(id);if(process.env.LIST)console.log(`  ${w} ${name}: ${s}`)}};
  const K=f=>p.evaluate(f),hide=()=>K(()=>{const q=document.querySelector('#gotS');if(!q.hidden)document.querySelector('#gotX').click()});
  await hide();await chk('題字');
  for(const[n,f]of[['モード',()=>__kami.buildModes()],['コース',()=>__kami.buildCourses()],['裏',()=>__kami.buildUra()],['ボス',()=>__kami.buildBosses()]]){await K(()=>{document.querySelector('#menu').hidden=true});await K(f);await chk(n)}
  await K(()=>__kami.toTitle());for(const[n,id]of[['トロフィー','#bGoal'],['統計','#bStat'],['設定','#bSet'],['遊び方','#bHelp']]){await p.evaluate(id=>document.querySelector(id).click(),id);await chk(n);await K(()=>{for(const q of document.querySelectorAll('.scr'))q.hidden=true;__kami.toTitle()})}
  await K(()=>__kami.openVs());await p.waitForTimeout(500);await chk('友だちと遊ぶ');await K(()=>{__kami.openRv()});await chk('ライバル');await K(()=>{__kami.RI.res={i:3,win:false,first:false,sent:128,why:'time'};__kami.openRv(3)});await chk('ライバル 負け');
  await K(()=>{__kami.openAcc()});await chk('ログイン');await K(()=>__kami.accMode(true));await chk('アカウントを作る');
  for(const d of['bug','wear','paper','tool']){await p.evaluate(d=>__kami.openBox(d),d);await chk('標本箱 '+d);await K(()=>document.querySelector('#bxGrid button,#box .cell,#box [data-id]')?.click());await chk('標本箱 '+d+' くわしく')}
  await K(()=>__kami.toTitle());await K(()=>{const K=__kami;K.manual=true;K.newRun({mode:'normal',seed:7});K.tick(.05)});await chk('文房具えらび');
  await K(()=>{const K=__kami,G=K.G;for(let i=0;i<200&&/pick/.test(G.phase);i++){K.choose(0);K.tick(.05)}Object.assign(G.tools,{jougi:2,carbon:1,compass:2,hasami:1});for(let i=0;i<30;i++)K.tick(1/60);K.render();document.querySelector('#bPause').click()});await chk('一時停止');await K(()=>document.querySelector('#paTools button,#pause [data-t]')?.click());await chk('一時停止 文房具');await K(()=>document.querySelector('#bGo').click());
  await K(()=>{const K=__kami;K.G.score=43210;K.G.wave=7;K.G.st.kills=431;K.finish(false);for(let i=0;i<240;i++)K.tick(1/60)});await p.waitForTimeout(700);await hide();await chk('結果');
  console.log(`${w}x${h} 文 ${m} 言葉の途中で折れた所 ${sum}`,er.length?'エラー '+er.join(' / ').slice(0,300):'');bad+=er.length+(w>=360?sum:0);all+=m;if(w===390){await K(()=>__kami.toTitle());await K(()=>document.querySelector('#bHelp').click());await p.waitForTimeout(300);await p.screenshot({path:SHOT+`phrase_${WK?'wk':'cr'}.png`})}
  await b.close()}
  console.log(bad>all*.012?`NG ${bad} / ${all}`:`ALL OK 幅360いじょうで ${bad}か所(${all}文)`)})().catch(e=>{console.error(e);process.exit(1)});
