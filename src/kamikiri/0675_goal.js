/* ---------- 13c3. トロフィーと、つぎの目標 ----------
   遊んだ人の声「目標がないから、はまらない」(2026-12-24)への答え。どれも、あとどれだけかが数字で分かるようにする。
   とった物は META.tr に日付で残す。前からの記録でも、条件を満たしていれば、もらえる。数えるだけの物は META.ct に置く */
const ctAdd=(k,n=1)=>{const C=META.ct=META.ct||{};C[k]=(C[k]||0)+n}, ctMax=(k,v)=>{const C=META.ct=META.ct||{};C[k]=max(C[k]||0,v)}, ctMin=(k,v)=>{const C=META.ct=META.ct||{};C[k]=min(C[k]||1e9,v)}, ct=k=>META.ct?.[k]||0;
const RS={n:'near',w:'waza',b:'boss'}, liveS=k=>(META.sta?.[k]||0)+(G.run?max(0,(G.st[RS[k]]||0)-(G.stc?.[k]||0)):0);      // いま遊んでいる回の分も入れる
const recW=k=>max(META.rec[k]?.w||0,G.run&&G.mode===k&&!G.daily&&!G.endless?G.wave:0), recWin=k=>META.rec[k]?.win||0, w12=k=>recWin(k)?[12,12]:[min(11,recW(k)),12];
const golds=()=>RIDS.filter(i=>META.rec.race?.['t'+i]&&medalOf(i,META.rec.race['t'+i])[0]==='金').length, ownB=()=>BUGS.filter(found).length, topLv=()=>max(1,...BUGS.map(b=>bugLv(b.id)));
const season=(a,b)=>{const d=new Date(),n=(d.getMonth()+1)*100+d.getDate();return n>=a&&n<=b&&META.plays+(G.run?1:0)>0?1:0};
const SEAS=['all','xmas','ny'], GRADE=['','銅','銀','金','虹'], TRG=['はじめの一歩','切る','ボス','モード','レース','友だち','あつめる','かくし'];
/* [しるし, 組, 色(1銅 2銀 3金 4虹), 名前, すること, 進みぐあい [いま, 目標], ごほうび(h帽子 m マント f めがね), ひみつか] */
const TR=[
  ['sq1',0,1,'はじめの一枚','紙を1枚切る',()=>[META.total+(G.run?G.st.kills:0),1],'h1'],
  ['n5',0,1,'まとめ切り','一度に5枚切る',()=>[topN(),5],'h2'],
  ['tl',0,1,'道具えらび','文房具を10回選ぶ',()=>[Object.values(META.tl).reduce((a,b)=>a+b,0),10],'h15'],
  ['b1',0,1,'はじめてのボス','ボスを1体たおす',()=>[liveS('b'),1],'m1'],
  ['wz1',0,1,'わざあり','ゲージをためて、わざを1回使う',()=>[liveS('w'),1],'f1'],
  ['n12',1,1,'ざっくり','一度に12枚切る',()=>[topN(),12]],
  ['n25',1,2,'大そうじ','一度に25枚切る',()=>[topN(),25],'h10'],
  ['n40',1,3,'紙けむり','一度に40枚切る',()=>[topN(),40]],
  ['c30',1,2,'つなぎ上手','つなぎを30まで続ける',()=>[topC(),30]],
  ['c80',1,3,'とぎれない','つなぎを80まで続ける',()=>[topC(),80]],
  ['k1',1,1,'千枚','全部で1,000枚切る',()=>[allK(),1000],'m5'],
  ['k10',1,2,'一万枚','全部で10,000枚切る',()=>[allK(),10000],'m3'],
  ['k100',1,3,'十万枚','全部で100,000枚切る',()=>[allK(),100000]],
  ['near',1,2,'紙一重','当たる直前に飛び立つ「紙一重」を30回',()=>[liveS('n'),30],'f2'],
  ['wz',1,2,'わざ師','わざを100回使う',()=>[liveS('w'),100]],
  ['b30',2,2,'ボスハンター','ボスを30体たおす',()=>[liveS('b'),30],'h9'],
  ['rush',2,3,'免許皆伝','ボスラッシュで、9体に全勝',()=>[META.rec.rush?.n9?9:min(8,(META.rec.rush?.w||1)-1),9],'h7'],
  ['rush5',2,4,'早切り','ボスラッシュを、5分以内に全勝',()=>[(META.rec.rush?.t9||1e9)<=300?1:0,1]],
  ['prin',2,3,'紙づまり','ボスラッシュの、10体目に勝つ',()=>[META.rec.rush?.ura?1:0,1]],
  ['pb9',2,2,'全員と手合わせ','ボス練習で、9体全部に勝つ',()=>[Object.keys(META.rec.pb||{}).filter(k=>RUSH.includes(k)).length,9],'f3'],
  ['pb0',2,2,'かすりもしない','ボス練習で、一度も当たらずに勝つ',()=>[ct('pp'),1]],
  ['norm',3,2,'カミを切った','「ふつう」をクリアする',()=>w12('normal'),'h3'],
  ['clean',3,2,'無傷の4枚','一度も当たらずに、4枚目のボスをたおす',()=>[META.clean?1:0,1],'h13'],
  ['hard',3,3,'かたい紙','「ハード」をクリアする',()=>w12('hard'),'h6'],
  ['e20',3,2,'どこまでも','「エンドレス」で20枚目まで行く',()=>[recW('endless'),20],'m4'],
  ['e30',3,3,'まだまだ','「エンドレス」で30枚目まで行く',()=>[recW('endless'),30]],
  ['day3',3,1,'日替わり','日替わりを、ちがう日に3回遊ぶ',()=>[max(ct('dd'),META.day.s?1:0),3],'h5'],
  ['day14',3,3,'皆勤賞','日替わりを、ちがう日に14回遊ぶ',()=>[max(ct('dd'),META.day.s?1:0),14]],
  ['wk6',3,1,'お題に挑戦','「今週のお題」で、6枚目まで行く',()=>[max(ct('wk'),recW('week')),6],'m6'],
  ['wk12',3,2,'お題を切る','「今週のお題」をクリアする',()=>META.rec.week?.wc?[12,12]:[min(11,max(ct('wk'),recW('week'))),12],'h16'],
  ['wk3',3,3,'お題の達人','ちがう週のお題を、3つクリアする',()=>[META.rec.week?.wc||0,3]],
  ['rv1',3,1,'ライバル現る','ひとりの対戦で、ライバルに1人勝つ',()=>[rvN(),1]],
  ['rv5',3,3,'ライバルなし','ライバル5人に勝つ',()=>[rvN(),RVS.length]],
  ['run1',4,1,'完走','レースで1回ゴールする',()=>[min(1,META.rec.race?.n||0),1]],
  ['gold1',4,2,'金メダル','レースで金メダルを1つとる',()=>[golds(),1],'h14'],
  ['gold3',4,2,'三冠','レースの3つのコースで、金メダルをとる',()=>[golds(),3],'f4'],
  ['gold5',4,3,'全コース制覇','レースの5コース全部で、金メダルをとる',()=>[golds(),5]],
  ['vs1',5,1,'いっしょに','友だちと1回遊ぶ',()=>[ct('vs'),1],'h4'],
  ['win1',5,2,'一等賞','友だちとの対戦で、1位になる',()=>[max(META.vw||0,ct('vw')),1]],
  ['help',5,2,'命の恩人','協力で、友だちを3回助ける',()=>[ct('hp'),3]],
  ['cobo',5,3,'力を合わせて','協力ボスラッシュで、10体に全勝',()=>[META.rec.cobo?.win?10:min(9,META.rec.cobo?.w||0),10],'m7'],
  ['name',5,1,'名をのこす','ランキングに、名前をのせる',()=>[META.rk?1:0,1]],
  ['top3',5,3,'表彰台','ランキングで、3位以内に入る',()=>[ct('rk')&&ct('rk')<4?1:0,1]],
  ['bug5',6,1,'標本づくり','虫を5匹あつめる',()=>[ownB(),5]],
  ['bug10',6,2,'虫博士','虫を10匹あつめる',()=>[ownB(),10]],
  ['bugs',6,4,'標本箱の完成','虫を全部あつめる',()=>[ownB(),BUGS.length]],
  ['lv5',6,2,'相棒','虫1匹を、レベル5にする',()=>[topLv(),5]],
  ['lv10',6,3,'一心同体','虫1匹を、レベル10にする',()=>[topLv(),10]],
  ['tls',6,3,'筆箱いっぱい','文房具を、全部の種類見つける',()=>[Object.keys(META.tl).filter(k=>META.tl[k]&&k in TOOLS).length,COMMON.length+RARES.length]],
  ['wear',6,1,'おしゃれ','帽子とマントの両方を着て、1回遊ぶ',()=>[ct('we'),1]],
  ['ura',7,2,'うらがえし','マットの裏側を見つける',()=>[META.ura?1:0,1],'h8',1],
  ['ultra',7,4,'裏も切った','「ウルトラハード」をクリアする',()=>w12('ultra'),'m2',1],
  ['storm',7,3,'千枚おろし','千枚嵐を、切りきる',()=>[META.rec.storm?.t9?1000:min(999,META.rec.storm?.k||0),1000],'',1],
  ['god',7,4,'神をも切る','神を切る',()=>[META.rec.kami?.t9?1:0,1],'',1],
  ['sp',7,2,'見送り','最後の一羽を、切らずに見送る',()=>[ct('sp'),1],'',1],
  ['h1',7,2,'首の皮一枚','体力1で、ボスをたおす',()=>[ct('h1'),1],'',1],
  ['logo',7,1,'題字切り','タイトルの4文字を、いっぺんに切る',()=>[ct('tl'),1],'',1],
  ['xmas',7,1,'メリークリスマス','クリスマスのころ(12月20日から31日)に遊ぶ',()=>[season(1220,1231),1],'h11'],
  ['ny',7,1,'あけおめ','お正月(1月1日から15日)に遊ぶ',()=>[season(101,115),1],'h12'],
  ['all',7,4,'全部切った','ほかのトロフィーを、全部とる(季節の2つは、なくてもいい)',()=>{const l=TR.filter(t=>!SEAS.includes(t.id));return[l.filter(t=>META.tr?.[t.id]).length,l.length]},'m8'],
].map(([id,grp,g,n,d,p,w,s])=>({id,grp,g,n,d,p,w:w||'',s:!!s}));
const topN=()=>max(META.maxN,G.run&&!MD().ura?G.st.maxN:0), topC=()=>max(META.sta?.c||0,G.run?G.st.maxChain:0), allK=()=>META.total+(G.run?max(0,G.st.kills-G.counted):0);
const trOf=id=>TR.find(t=>t.id===id), trBy={};for(const t of TR)if(t.w)trBy[t.w]=t;
const gotWear=(k,i)=>!i||!!(trBy[k+i]&&META.tr?.[trBy[k+i].id]), hasWear=(k,i)=>gotWear(k,i)||keyOn();      // gotWear=トロフィーでもらった hasWear=着られる
const wearIt=w=>{const l=WKIND.find(q=>q[0]===w[0]);return{k:w[0],i:+w.slice(1),kn:l[1],o:l[2][+w.slice(1)]}};      // 'h3' → 麦わら帽子
/* つぎの目標: まだの物のうち、あと少しの物から。「はじめの一歩」と、いま選んでいるモードの物を、少し先に */
function nextGoals(n){
  const m=META.mode,fit={normal:['norm','clean'],easy:['norm'],hard:['hard'],endless:['e20','e30'],rush:['rush','rush5','prin'],week:['wk6','wk12','wk3']}[m]||[];
  return TR.filter(t=>!META.tr?.[t.id]&&!t.s&&t.id!=='all'&&!['xmas','ny'].includes(t.id)).map(t=>{const[a,b]=t.p();return{t,a:min(a,b),b,k:min(.97,a/b)+(4-t.g)*.24+(fit.includes(t.id)?.35:0)+(t.w?.12:0)+(t.grp?0:.3)}}).sort((x,y)=>y.k-x.k).slice(0,n);
}
const goalN=(a,b)=>b>1?`${fmt(a)} / ${fmt(b)}`:'';

/* ---- 手に入った物 ----
   遊んでいる間は、上に小さく出す。終わった画面では、もらった物をまとめて1枚の紙で見せる */
const GOT={l:[],pop:[],t:0,on:0};
/* 目がはなせない時(れんしゅう・ボス・レース・対戦・神切り)は、出さずに待つ。1枚切り終わった時の分は、文房具を選ぶ画面で出す */
const pickFull=()=>{if(innerHeight<=460)return false;const l=[...$('#pick').children].filter(e=>e.offsetHeight).pop();return!!l&&l.getBoundingClientRect().bottom>innerHeight-56};      // 文房具を選ぶ画面の下に、知らせを出す所が空いていない(小さいスマホ)。その時は、次の紙か、終わった後に出す
const popWait=()=>G.run&&(G.phase==='clear'||G.phase==='pick'&&(toastT>0||pickFull())||G.phase==='play'&&!!(G.prac||RC||VS.on||G.mode==='kami'||G.dir?.boss&&!G.dir.boss.done));
const popEnd=()=>{const e=$('#got');clearTimeout(GOT.t);e.classList.remove('on');GOT.t=setTimeout(()=>{e.hidden=true;GOT.on=0;gotPop()},260)};
function trCheck(o={}){
  if(!o.hold&&!o.quiet&&GOT.pop.length)gotPop();
  const T=META.tr=META.tr||{},n=[];for(let k=0;k<2;k++)for(const t of TR){if(T[t.id])continue;const[a,b]=t.p();if(a>=b){T[t.id]=today();n.push(t)}}      // 2回目は「全部切った」のため
  const N=META.nb=META.nb||BUGS.filter(found).map(b=>b.id),bugs=BUGS.filter(b=>found(b)&&!N.includes(b.id));for(const b of bugs){N.push(b.id);const r=META.bugs?.[b.id];if(r&&!r.d)r.d=today()}      // 鍵で先に使っていた虫にも、見つけた日を入れる
  if(!n.length&&!bugs.length)return 0;saveMeta();if(o.quiet)return n.length;
  for(const b of bugs)GOT.l.push({k:'bug',id:b.id});for(const t of n){GOT.l.push({k:'tr',id:t.id});GOT.pop.push(t)}for(const b of bugs)GOT.pop.push(b);if(!o.hold)gotPop();return n.length;
}
/* 自己ベストをこえた、その時に、1回だけ知らせる(点を競うモードだけ) */
const bestOf=()=>G.daily?META.day.k===G.daily?META.day.s:0:G.mode==='week'?META.rec.week?.wk===G.wk?META.rec.week.s:0:META.rec[G.mode]?.s||0;
function bestCheck(){if(G.bst||!(G.bs0>0)||G.score<=G.bs0||timed()||VS.on||RC||G.mode==='pb')return;G.bst=1;GOT.pop.unshift({best:G.bs0});gotPop()}
function gotPop(){                                          // 上から出る、小さな知らせ。遊んでいる間は、1行だけの小さい形
  if(GOT.on||!GOT.pop.length||popWait())return;const q=GOT.pop.shift(),e=$('#got'),tr=!!q.p,mini=G.run&&G.phase!=='over',w=tr&&q.w&&!mini?wearIt(q.w):null;GOT.on=1;e.classList.toggle('mini',mini);
  if(q.best)e.innerHTML=`${$('#bRank svg').outerHTML}<span><small>前は ${fmt(q.best)}点</small><b>自己ベストをこえた</b></span>`;else e.innerHTML=`${tr?cup(q.g):'<canvas width="96" height="96"></canvas>'}<span><small>${tr?mini?'トロフィー':`トロフィー(${GRADE[q.g]})`:'新しい虫'}</small><b>${tr?q.n:q.name}</b>${w?`<i>${w.kn}「${w.o.n}」をもらった</i>`:''}</span>`;if(!tr&&!q.best)bugPicture(e.querySelector('canvas'),q);
  e.hidden=false;e.classList.remove('on');void e.offsetWidth;e.classList.add('on');A.chime(q.best?[5,7,9,10,12]:tr?[4,7,9,q.g>2?12:11]:[2,4,7,9]);buzz(20);clearTimeout(GOT.t);
  GOT.t=setTimeout(popEnd,GOT.pop.length>3?1500:2600);
}
/* 終わった画面: もらった物を、まとめて見せる */
function gotShow(){
  const l=GOT.l;GOT.l=[];GOT.pop=[];if(!l.length)return;const seen=new Set(),rows=l.filter(q=>{const k=q.k+q.id;return!seen.has(k)&&(q.k!=='tr'||trOf(q.id))&&seen.add(k)});if(!rows.length)return;
  const w=(k,i)=>META.wear?.[k]===i;$('#gotN').textContent=`${rows.length>9?rows.length+'個 ':rows.length>1?rows.length+'つ':''}手に入れた!`;
  $('#gotL').innerHTML=rows.map(q=>{
    if(q.k==='bug'){const b=bugOf(q.id);return`<li class="big"><canvas width="220" height="220" data-b="${b.id}"></canvas><div><small>新しい虫</small><b>${b.name}</b><p>${b.note}</p><button type="button" class="btn" data-use="${b.id}">この虫にする</button></div></li>`}
    if(q.k==='lv')return`<li><canvas width="120" height="120" data-b="${q.id}"></canvas><div><small>レベル${q.b}</small><b>${bugOf(q.id).name}</b><p>${q.got.length?q.got.join('と')+'が、標本箱で選べる':'育った'}</p></div></li>`;
    const t=trOf(q.id),r=t.w?wearIt(t.w):null;return`<li class="g${t.g}">${r?`<canvas width="150" height="150" data-w="${t.w}"></canvas>`:cup(t.g)}<div><small>トロフィー(${GRADE[t.g]})</small><b>${t.n}</b><p>${t.d}</p>${r?`<p class="rw">${r.kn}「${r.o.n}」をもらった</p><button type="button" class="btn" data-wear="${t.w}">${w(r.k,r.i)?'着ている':'着る'}</button>`:''}</div></li>`}).join('');
  for(const c of $('#gotL').querySelectorAll('canvas')){const q=c.dataset;if(q.b)bugPicture(c,dress(bugOf(q.b),undefined,null));else wearPic(c,q.w)}
  $('#gotS').hidden=false;$('#gotS').scrollTop=0;A.chime([0,2,4,7,9,12]);setTimeout(()=>$('#gotX').focus({preventScroll:true}),60);
}
const gotClose=()=>{$('#gotS').hidden=true};
$('#gotS').addEventListener('click',e=>{const b=e.target.closest('button');if(!b){if(e.target.id==='gotS')gotClose();return}A.unlock();const q=b.dataset;
  if(q.use){META.bug=q.use;saveMeta();if(!G.run||G.phase==='over'){P.bug=dress(bugOf(q.use));P.feel=P.cape=null}A.snip(3);b.textContent='この虫にした';b.disabled=true}
  else if(q.wear){wearOn(q.wear,true);A.snip(2);b.textContent='着た';b.disabled=true}else if(b.id==='gotX'){A.snip(1);gotClose()}else if(b.id==='gotA'){gotClose();openGoal()}});
/* 開いた時: 前からの記録で、もう条件を満たしている分をわたす。はじめて来た人には、何も出さない */
function trBoot(){const old=!META.tr&&META.plays>0;if(old)META.nb=BUGS.filter(found).map(b=>b.id);const n=trCheck({quiet:true});if(old&&n)for(const t of TR)if(META.tr[t.id])GOT.l.push({k:'tr',id:t.id});return n}
/* 着る・ぬぐ */
function wearOn(w,on){const r=wearIt(w),q=META.wear=META.wear||{};if(on===undefined)on=q[r.k]!==r.i;if(!hasWear(r.k,r.i))return false;q[r.k]=on?r.i:0;saveMeta();if(!G.run||G.phase==='over'){P.bug=dress(myBug());P.feel=P.cape=null}return on}

const wearCt=()=>{const w=wearNow();if(w?.h&&w.m)ctAdd('we')};
/* 終わった画面: もらった物と、つぎの目標を2つ */
function endGoals(){
  trCheck({hold:true});GOT.pop=[];if(GOT.on)popEnd();               // 出しそびれた知らせは、ここで捨てる(もらった物は、このあとの紙に全部出る)
  const l=nextGoals(2),e=$('#rGoal'),s=shown;e.hidden=!l.length;e.innerHTML=l.length?`<h3>つぎの目標</h3>`+l.map(q=>`<div>${q.t.w?`<canvas width="84" height="84" data-w="${q.t.w}"></canvas>`:cup(q.t.g)}<span>${q.t.d}${q.t.w?`<em>ごほうび ${wearIt(q.t.w).o.n}</em>`:''}</span><small>${goalN(q.a,q.b)}</small>${q.b>1?`<span class="pb"><i style="--w:${clamp(q.a/q.b*100,0,100).toFixed(1)}%"></i></span>`:''}</div>`).join(''):'';for(const c of e.querySelectorAll('canvas'))wearPic(c,c.dataset.w);
  if(GOT.l.length)setTimeout(()=>{if(shown===s&&G.phase==='over')gotShow()},900);
}

/* ---- トロフィーの画面 ---- */
const CUPC=[['#d8c7a2','#c4b086','#e6d8b8'],['#c9793a','#9c5522','#eaa872'],['#b4bfcc','#8895a5','#e6edf4'],['#ffc62b','#d08f0a','#fff0a6'],['#ff7fa6','#5cc4f2','#ffe14a']];
const cup=(g,on=true)=>{const[a,b,c]=CUPC[on?g:0];return`<svg class="cup" viewBox="0 0 64 64" aria-hidden="true"><path d="M16 14H6c0 13 5 18 13 19M48 14h10c0 13-5 18-13 19" fill="none" stroke="${b}" stroke-width="5"/><path d="M14 8h36c0 18-4 28-18 31C18 36 14 26 14 8z" fill="${a}"/><path d="M32 8h18c0 18-4 28-18 31z" fill="${b}"/><path d="M19 12h6c0 9 1 15 4 20-7-3-10-9-10-20z" fill="${c}"/><path d="M28 38h8v9h-8z" fill="${b}"/><path d="M18 56l3-9h22l3 9z" fill="${on&&g===4?'#a78bf0':a}"/><path d="M32 47h11l3 9H32z" fill="${b}"/></svg>`};
function trRow(t){
  const on=META.tr?.[t.id],[a,b]=t.p(),hide=t.s&&!on,r=t.w?wearIt(t.w):null,k=on?1:clamp(a/b,0,1);
  return`<li class="${on?'on':''} g${t.g}">${cup(t.g,!!on)}<div><b>${hide?'？？？':t.n}</b><p>${hide?'見つけると分かる':t.d}</p>${on?`<small>${boxDay(on)}</small>`:hide?'':`<span class="pb"><i style="--w:${(k*100).toFixed(1)}%"></i></span>${b>1?`<small>${goalN(min(a,b),b)}</small>`:''}`}</div>${r&&!hide?`<figure><canvas width="112" height="112" data-w="${t.w}" data-on="${on?1:''}"></canvas><figcaption>${r.o.n.replace(/の(?=..)/,'の<wbr>')}</figcaption></figure>`:'<figure></figure>'}</li>`;
}
function openGoal(){
  trCheck({hold:true});const T=META.tr||{},n=TR.filter(t=>T[t.id]).length,nx=nextGoals(3);
  $('#goBody').innerHTML=`<header><div class="cnt"><b>${n}</b> / ${TR.length}</div><div class="gr">${[4,3,2,1].map(g=>`<span>${cup(g)}<b>${TR.filter(t=>t.g===g&&T[t.id]).length}</b></span>`).join('')}</div></header>
  ${nx.length?`<h3>つぎの目標</h3><ul class="nx">${nx.map(q=>trRow(q.t)).join('')}</ul>`:''}${TRG.map((h,i)=>{const l=TR.filter(t=>t.grp===i);return`<h3>${h}<small>${l.filter(t=>T[t.id]).length} / ${l.length}</small></h3><ul>${l.map(trRow).join('')}</ul>`}).join('')}`;
  for(const c of $('#goBody').querySelectorAll('canvas'))wearPic(c,c.dataset.w,!!c.dataset.on);show('#goal');$('#goBody').scrollTop=0;if(GOT.l.length)gotShow();
}
/* 着がえ1つ分の絵(虫なし) */
function wearPic(cv,w,on=true){                             // かざる絵。頭の横に付く物もあるので、描いてから、まん中へ寄せる
  const z=cv.width,t=document.createElement('canvas');t.width=t.height=z;const c=t.getContext('2d',{willReadFrequently:true}),r=wearIt(w);c.save();
  if(r.k==='m'){c.translate(z*.5,z*.16);c.rotate(PI/2);c.scale(z/40,z/40);drawCape(c,r.o,Array.from({length:6},(_,i)=>({x:i*5.2,y:sin(i*.9)*i*.3})),1,'#fff')}
  else{const k=r.k==='f'?z/22:z/35;c.translate(z*.5,r.k==='f'?z*.46:z*.7);c.scale(k,k);sticker(c,17,21,r.o.dr,'#fff')}c.restore();
  const d=c.getImageData(0,0,z,z).data;let a=z,b=0,p=z,q=0;for(let y=0;y<z;y+=2)for(let x=0;x<z;x+=2)if(d[(y*z+x)*4+3]>40){if(x<a)a=x;if(x>b)b=x;if(y<p)p=y;if(y>q)q=y}
  const o=cv.getContext('2d');o.clearRect(0,0,z,z);o.globalAlpha=on?1:.38;o.drawImage(t,round((z-a-b)/2),round((z-p-q)/2));o.globalAlpha=1;
}
