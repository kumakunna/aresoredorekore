/* ---------- 13b. 設定 ---------- */
const SETS=[
  ['音',[['mus','音楽'],['se','効果音'],['cutse','切る音',CUTSE]]],
  ['操作',[['ctl','指の操作',['さわった所へ','なぞった向きへ']],['snap','ねらいの手助け(指)',['なし','弱め','ふつう']],['vib','振動',['なし','あり']],['blur','画面を離れたら止める',['しない','する']],['wzp','わざのボタンの場所',['右下','左下']]]],
  ['見やすさ',[['line','ねらいの線の色',['白','黄','水色','桃']],['thick','ねらいの線の太さ',['細い','ふつう','太い']],['edge','敵の白いふち',['なし','あり']],['cnt','ねらった枚数を出す',['出さない','出す']],['nums','得点の文字を出す',['出さない','出す']]]],
  ['演出',[['shake','画面のゆれ'],['flash','光の強さ'],['conf','紙ふぶきの量'],['cut','切り口の色',['虫の色','白','赤','金','水色']],['mat','マットの色',['おまかせ','緑','青','赤']]]],
  ['そのほか',[['help','あぶない時にゆっくりにする',['しない','指の時だけ','いつも']],['timer','時間を出す',['出さない','出す']],['q','画質',['自動','きれい','軽い']],['fps','コマ数を出す',['出さない','出す']],['fs','全画面',['しない','タイトルで自動']],['full','全部ひらく(管理の人だけ)',['しない','する']]]],
];
let setFrom='';
function openSet(){
  setFrom=shown==='#pause'?'#pause':'';const val=k=>k==='ctl'?+(META.ctl==='rel'):opt(k);
  $('#setList').innerHTML=SETS.map(([h,l])=>`<h3>${h}</h3>`+l.filter(q=>q[0]==='fs'?fsCan():q[0]!=='full'||META.acc?.all).map(([k,n,o])=>o?`<div class="opt"><span>${n}</span><div class="seg" role="group" aria-label="${n}">${o.map((t,i)=>`<button type="button" data-k="${k}" data-v="${i}" aria-pressed="${val(k)===i}">${t}</button>`).join('')}</div></div>`
    :`<label class="opt"><span>${n}</span><span class="rng"><input type="range" min="0" max="100" step="5" value="${val(k)}" data-k="${k}"><b>${val(k)}</b></span></label>`).join('')).join('');
  $('#setOut').textContent=WEB?'引っこし番号を出す':'引っこしコードをコピー';$('#setLoad').textContent=WEB?'引っこし番号を入れる':'コードを読みこむ';$('#setAcc').hidden=!WEB;$('#setAcc').textContent=ACC.u?`アカウント(${ACC.u.name})`:'ログイン';$('#setKeep').textContent=WEB?ACC.u?`記録は、アカウント「${ACC.u.name}」に入っている。同じアカウントでログインすると、PC でもスマホでも、同じ記録で遊べる。`:'記録は、この端末と「あつまれ」のサーバーの両方に置いてある(名前は、部屋に入る時と、ランキングにのせると決めた時だけ送る)。ログインすると、PC とスマホで同じ記録になる。1回だけ移すなら、引っこし番号でもできる。':VS_SITE?'記録は、このブラウザの中だけにある。消えにくくするには、タイトルの「WEB版へ」から引っこす。':'記録は、このブラウザの中だけにある。';
  $('#setMsg').textContent='';$('#setIn').hidden=true;wipeAsk(false);show('#set');
}
function applySet(k){
  if(k==='fs'){FS.no=false;opt('fs')?goFull():offFull()}if(k==='mus'||k==='se')A.levels();if(k==='edge'||k==='cut'||k==='line')noPics();
  if(k==='q'){view.lite=0;quality();const o=mat;flushLand();sharp();makeMat();matc.save();matc.setTransform(1,0,0,1,0,0);matc.drawImage(o,0,0,mat.width,mat.height);matc.restore()}
  if(k==='full'){noPics();if(!G.run){P.bug=dress(myBug());P.feel=P.cape=null}}
  if(k==='mat'){const m=matOf(max(1,G.wave));if(m!==G.mat){G.mat=m;document.documentElement.style.setProperty('--mat',m.bg);makeMat()}}
}
$('#setList').addEventListener('input',e=>{const t=e.target;if(t.type!=='range')return;setOpt(t.dataset.k,+t.value);t.nextElementSibling.textContent=t.value;applySet(t.dataset.k)});
$('#setList').addEventListener('change',e=>{const k=e.target.dataset.k;if(k==='se'||k==='mus')A.snip(3);if(k==='shake'){bump(12)}if(k==='flash'){G.flash=.6;G.flashC='255,255,255'}});
$('#setList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const{k,v}=b.dataset;if(k==='ctl'){META.ctl=+v?'rel':'abs';saveMeta()}else setOpt(k,+v);
  for(const q of b.parentNode.children)q.setAttribute('aria-pressed',q===b);A.unlock();if(k==='cutse')A.demo();else A.snip(1);if(k==='vib'&&+v)buzz(40);applySet(k)});
const closeSet=()=>{if(setFrom){show(setFrom);setFrom=''}else toTitle()};
/* 外から来た記録(引っこしコード・預けた記録)は、決まった項目だけを、決まった形に直してから使う */
const num=(v,hi=1e12)=>clamp(+v||0,0,hi), nums=(o,ok,hi)=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k,v])=>ok(k)&&+v>0).map(([k,v])=>[k,num(v,hi)]));
/* 「ふつう」の記録が無い、ずっと前の版の記録 */
const oldRec=m=>{if(!m.rec.normal&&m.best)m.rec.normal={s:m.best,w:m.wave,win:m.wins};return m};
function cleanMeta(o){
  const m=JSON.parse(JSON.stringify(META0));if(!o||typeof o!=='object')return m;
  for(const k of['best','total','maxN','wave','wins','kusu','plays','vw'])m[k]=floor(num(o[k]));
  m.tr=nums(o.tr,k=>TR.some(t=>t.id===k),99999999);m.ct=nums(o.ct,k=>/^[a-z][a-z0-9]{0,3}$/.test(k));m.ws=nums(o.ws,k=>/^[hmf]\d{1,2}$/.test(k),1);m.wear={};for(const[k,,l]of WKIND)m.wear[k]=l[floor(num(o.wear?.[k],99))]?floor(num(o.wear[k],99)):0;if(Array.isArray(o.nb))m.nb=o.nb.filter(id=>BUGS.some(b=>b.id===id));
  m.seen=nums(o.seen,k=>k in KIND);m.tl=nums(o.tl,k=>k in TOOLS);for(const k in MODES)if(o.rec?.[k])m.rec[k]={s:0,w:0,...nums(o.rec[k],q=>/^[a-z0-9]{1,8}$/.test(q))};
  if(!weekOk(m.rec.week?.wk))delete m.rec.week;m.bs=nums(o.bs,k=>k in BOSS,1);
  if(num(o.rd?.k)>20200101&&num(o.rd.t)>1)m.rd={k:floor(num(o.rd.k)),t:num(o.rd.t)};if(num(o.day?.k)>20200101)m.day={k:floor(num(o.day.k)),s:num(o.day.s)};for(const k of Object.keys(o.tips||{}))if(/^[a-z]{1,14}$/i.test(k)&&o.tips[k])m.tips[k]=1;
  if(BUGS.some(b=>b.id===o.bug))m.bug=o.bug;if(MODES[o.mode]&&!MODES[o.mode].hide&&!MODES[o.mode].ura)m.mode=o.mode;if(+o.ura)m.ura=1;if(+o.clean)m.clean=1;if(num(o.pt,1e14))m.pt=floor(num(o.pt,1e14));if(/^[0-9a-f]{32}$/.test(o.rk))m.rk=o.rk;
  const S=o.sta;if(S&&typeof S==='object'){for(const k of[...STK,'r','c'])if(num(S[k]))m.sta[k]=floor(num(S[k]));if(num(S.k)>20200101)m.sta.k=floor(num(S.k,99999999));m.sta.hr=nums(S.hr,k=>/^\d{1,2}$/.test(k)&&+k<24);m.sta.day=nums(Object.fromEntries(Object.entries(S.day||{}).slice(-31)),k=>/^20\d{6}$/.test(k));m.sta.die=nums(S.die,k=>k in KIND||k in FOE)}if(o.ctl==='rel')m.ctl='rel';
  for(const b of BUGS){const r=o.bugs?.[b.id];if(r&&typeof r==='object'){m.bugs[b.id]={d:floor(num(r.d,99999999)),n:floor(num(r.n)),k:floor(num(r.k))};if(WAZA[r.w])m.bugs[b.id].w=r.w;if(num(r.c)&&SKINS[r.c|0])m.bugs[b.id].c=r.c|0}}
  m.set={};const top=k=>(SETS.flatMap(s=>s[1]).find(s=>s[0]===k)?.[2]?.length||101)-1;for(const k in SET0)if(o.set&&k in o.set)m.set[k]=floor(num(o.set[k],top(k)));if(o.music===false&&!('mus'in m.set))m.set.mus=0;if(o.se===false&&!('se'in m.set))m.set.se=0;return oldRec(m);
}
function cleanSave(o){
  if(!o||o.v!==1||!MODES[o.mode||'normal']||MODES[o.mode||'normal'].hide||!BUGS.some(b=>b.id===o.bug)||!(num(o.wave)>1))return null;
  const st=freshStat();for(const k in st)if(k!=='by')st[k]=num(o.st?.[k]);st.by=nums(o.st?.by,k=>k in KIND);
  return{v:1,mode:o.mode||'normal',seed:floor(num(o.seed)),daily:floor(num(o.daily)),bug:o.bug,wave:floor(num(o.wave,9999)),score:num(o.score),tools:nums(o.tools,k=>k in TOOLS,99),hp:max(1,floor(num(o.hp,20))),hpMax:max(1,floor(num(o.hpMax,20))),sh:floor(num(o.sh,9)),re:floor(num(o.re,9)),endless:!!o.endless,cont:floor(num(o.cont,99)),ura:!!o.ura,wz:num(o.wz,1),top:o.top?{time:num(o.top.time),old:num(o.top.old)}:null,counted:num(o.counted),shc:num(o.shc),cby:nums(o.cby,k=>k in KIND),stc:o.stc?nums(o.stc,k=>STK.includes(k)):null,wk:weekOk(o.wk)?+o.wk:0,rk:/^[0-9a-f]{32}$/.test(o.rk)?o.rk:'',st};
}
function mergeMeta(b,fresh){                                // 記録は、よい方を残す。回数も多い方
  const hi=(a,b,rec)=>{for(const[k,v]of Object.entries(b))a[k]=rec&&/^t\d*$/.test(k)&&a[k]?min(a[k],v):max(a[k]||0,v)};      // 記録の t は時間なので、短い方
  for(const k of['best','total','maxN','wave','wins','kusu','plays','ura','clean','vw'])META[k]=max(META[k]||0,b[k]||0);
  {const T=META.tr=META.tr||{};for(const[k,d]of Object.entries(b.tr||{}))T[k]=T[k]?min(T[k],d):d;GOT.l=GOT.l.filter(q=>q.k!=='tr'||!b.tr?.[q.id]);      // 前の端末で、もう見た知らせは出さない
  const C=META.ct=META.ct||{};for(const[k,v]of Object.entries(b.ct||{}))C[k]=k==='rk'&&C[k]?min(C[k],v):max(C[k]||0,v);META.ws={...b.ws,...META.ws};if(b.nb)META.nb=[...new Set([...(META.nb||[]),...b.nb])];if(fresh||!META.wear)META.wear=b.wear}
  for(const[id,r]of Object.entries(b.bugs||{})){const o=bugRec(id);if(r.d&&(!o.d||r.d<o.d))o.d=r.d;o.n=max(o.n,r.n);o.k=max(o.k,r.k);for(const q of['w','c'])if(r[q]&&(fresh||o[q]===undefined))o[q]=r[q]}
  {const S=META.sta=META.sta||{},q=b.sta||{};for(const k of[...STK,'r','c'])if(q[k])S[k]=max(S[k]||0,q[k]);if(q.k)S.k=min(S.k||q.k,q.k);for(const k of['hr','day','die'])if(q[k]){S[k]=S[k]||{};hi(S[k],q[k])}}
  hi(META.seen,b.seen);hi(META.tl,b.tl);for(const k in b.rec){if(k==='week'){const a=META.rec.week;if(!a||b.rec.week.wk>a.wk)META.rec.week={...b.rec.week,wp:max(a?.wp||0,b.rec.week.wp||0),wc:max(a?.wc||0,b.rec.week.wc||0)};else if(a.wk===b.rec.week.wk)hi(a,b.rec.week);continue}
    if(k==='pb'){const a=META.rec.pb=META.rec.pb||{};for(const[i,t]of Object.entries(b.rec.pb))if(i in BOSS&&t>0)a[i]=a[i]?min(a[i],t):t;continue}
    META.rec[k]=META.rec[k]||{s:0,w:0};hi(META.rec[k],b.rec[k],true)}META.bs={...b.bs,...META.bs};Object.assign(META.tips,b.tips);
  if(b.rd&&(b.rd.k>(META.rd?.k||0)||b.rd.k===META.rd?.k&&b.rd.t<META.rd.t))META.rd=b.rd;
  if(b.day.k&&(b.day.k>(META.day.k||0)||b.day.k===META.day.k&&b.day.s>META.day.s))META.day=b.day;
  if(b.rk&&(fresh||!META.rk)&&b.rk!==META.rk){META.rk=b.rk;delete META.rn}
  if(fresh){META.bug=b.bug;META.mode=b.mode;META.ctl=b.ctl;META.set=b.set;META.pt=b.pt}lookWas=lookKey();saveMeta();
}
/* 記録の引っこし: WEBアプリでは8けたの番号(サーバーに24時間だけ置く)、それ以外では長い文字列 */
const setMsg=t=>{$('#setMsg').textContent=t};
async function outCode(){
  if(WEB){setMsg('番号を作っている…');try{const o=await api('POST','code',{data:cloud.pack()});setMsg(`引っこし番号は ${o.code.slice(0,4)}-${o.code.slice(4)}。24時間以内に、別の端末の設定で「引っこし番号を入れる」を押して入れてね`)}catch{setMsg('いまは番号を出せない。電波のよい所でもう一度')}return}
  const t='KK1:'+pack64(cloud.pack());let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{const i=$('#setCode');$('#setIn').hidden=false;i.value=t;i.select();try{ok=document.execCommand('copy')}catch{}}
  setMsg(ok?'引っこしコードをコピーした。別の端末の「読みこむ」に貼りつける':'下のコードを、長押しでコピーしてね');
}
async function inCode(){
  const box=$('#setIn');if(box.hidden){box.hidden=false;$('#setCode').value='';$('#setCode').focus();setMsg(WEB?'8けたの番号(または、前の版の長いコード)を入れて、もう一度押す':'コードを貼りつけて、もう一度「読みこむ」を押す');return}
  const t=$('#setCode').value.replace(/\s+/g,'');let d=null;
  if(WEB&&t.replace(/[^0-9a-z]/gi,'').length===8&&!t.startsWith('KK1:')){try{d=(await api('POST','take',{code:t})).data}catch(e){setMsg(e.st===404?'その番号は見つからない。24時間をすぎていないか、打ちまちがいがないか、見てみてね':'いまは読みこめない。少し待ってからもう一度');return}}
  else try{d=open64(t.replace(/^KK1:/,''));if(!d||typeof d!=='object'||!('best'in(d.meta||d)))throw 0}catch{setMsg('このコードは読めなかった。最初から最後まで、全部貼りつけてね');return}
  takeIn(d);box.hidden=true;setMsg('読みこんだ。記録は、よい方が残る');
}
let wipeT=0;
const wipeAsk=on=>{wipeT=on?1:0;$('#setWipe').textContent=on?'本当に消す(もどせない)':'記録を消す';$('#setWipe').classList.toggle('main',on);if(on)setMsg(WEB&&ACC.u?`「${ACC.u.name}」の記録が、ほかの端末からも消える。この端末だけ片づけるなら、アカウントの「ログアウト」で`:'点数も、虫も、トロフィーも、全部消える')};      // 押す前に、何が消えるかを言う
/* この端末の記録を、まっさらにする(設定は残す)。name=部屋で使う名前も残すか */
function blank(name){
  const keep={set:META.set,ctl:META.ctl,...(name&&META.name?{name:META.name}:{})};for(const k of Object.keys(META))delete META[k];Object.assign(META,JSON.parse(JSON.stringify(META0)),keep);
  lookWas=lookKey();GOT.l=[];GOT.pop=[];for(const k of['rkq','rkf','rkx','rkj'])store.set(k,[]);store.set('rkb',{});COURSE.forEach((_,i)=>store.set('gh'+i,null));RV.c={};saveMeta();store.set('save',null,0);      // レースの飛んだ記録も消す(つぎの人の名前で、ランキングにのってしまわないように)
}
async function wipeAll(){if(!wipeT){wipeAsk(true);return}if(WEB){try{if(META.rk)await rkApi('DELETE','me')}catch{wipeAsk(false);setMsg('サーバーにつながらないので、いまは消せない');return}}if(WEB&&!await cloud.drop()){wipeAsk(false);setMsg('サーバーにつながらないので、いまは消せない');return}cloud.mute++;blank(true);if(WEB&&cloud.acc){META.acc=cloud.acc;saveMeta()}cloud.mute--;wipeAsk(false);setMsg(WEB?ACC.u?'記録を消した。ランキングの分と、同じアカウントのほかの端末の分も消える':'記録を消した。ランキングにのせた分も消えた':'記録を消した')}

/* 時間とコマ数の表示 */
let infoT=0,infoN=0;
function updInfo(dt){
  infoT+=dt;infoN++;if(infoT<.25)return;const t=opt('timer')&&G.run&&!timed()&&!RC,f=opt('fps'),e=$('#info');
  const s=[t?clock(G.st.time):'',f?`${round(infoN/infoT)}コマ/秒`:''].filter(Boolean).join('  ');if(e.textContent!==s)e.textContent=s;infoT=infoN=0;
}

