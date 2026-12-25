
/* ---------- 15c. ランキング ----------
   「あつまれ」のサーバーに置いた版だけ。はじめる時に整理券をもらい、終わったら結果を出す。
   名前を付けるまでは、だれの画面にも出ない(入れる順位だけ分かる)。鍵(META.rk)が、その人のしるし */
const RK={id:'',b:'',st:'',r:null,res:null,run:0,gh:null,why:''};
const rkApi=async(m,u,d)=>{const h={};if(META.rk)h['x-kk']=META.rk;if(d)h['content-type']='application/json';const r=await fetch('api/rank/'+u,{method:m,headers:h,body:d?JSON.stringify(d):undefined,credentials:'same-origin'});const o=await r.json().catch(()=>({}));if(!r.ok||!o.ok)throw Object.assign(new Error('rank'),{why:o.why,st:r.status});return o};
const rkWho=o=>{if(o.name===undefined)return;if(o.name){if(META.rn!==o.name){META.rn=o.name;saveMeta()}}else if(META.rk&&'rows'in o){delete META.rk;delete META.rn;saveMeta()}};      // サーバーが知っている名前に合わせる。知らない鍵なら、付け直せるように捨てる
const RKS=['easy','normal','hard','endless','rush','ultra','hless','storm','kami'];
const rkOf=()=>RC?RC.id?'race'+RC.id:RC.vs?'':'race0:'+today():VS.on?'':G.daily?'daily:'+G.daily:G.mode==='week'?'week:'+G.wk:RKS.includes(G.mode)?G.mode:'';
/* はじまり: 整理券をもらう。つづきからなら、前の整理券のまま */
async function rkBegin(save){
  const me=++RK.run;Object.assign(RK,{id:'',b:WEB?rkOf():'',st:'',r:null,res:null,why:''});if(!RK.b)return;
  if(save){RK.id=/^[0-9a-f]{32}$/.test(save.rk)?save.rk:'';if(!RK.id)RK.why='前の版ではじめた回は、ランキングに入らない';return}
  for(const w of[0,1500,4000,9000]){if(w)await new Promise(r=>setTimeout(r,w));if(me!==RK.run)return;try{const o=await rkApi('POST','run',{b:RK.b});if(me===RK.run)RK.id=o.id;return}catch(e){if(e.st===400)return}}
}
const rkRes=()=>{
  const o={w:G.wave,bug:P.bug.id,c:lookN(P.bug.id)},T=x=>max(1,round(x*1000)),t=T(G.top?G.top.time:G.st.time);
  if(RC)return{...o,w:0,v:0,t:T(RC.t),gh:RC.rec};if(G.mode==='rush')return{...o,v:G.top?RUSH.length:max(0,G.wave-1),t};if(tally())return{...o,v:floor(stormN()),t};return{...o,v:floor(G.score),t:T(G.st.time)}};
/* 終わり。quiet=結果の画面を出さない時(友だちとのレース) */
function rkEnd(quiet){
  if(!RK.b)return rkShow();const old=RC&&!RK.id&&META.rk;      // old=整理券が間に合わなかったレース。飛んだ記録があるので、それで確かめてもらう
  if(G.cont)RK.why='途中からやり直した回は、ランキングに入らない';else if(G.endless)RK.why='「おかわり」の分は、ランキングに入らない';else if(!RK.id&&!old)RK.why=RK.why||'つながっていない時にはじめた回は、ランキングに入らない';
  if(RK.why){RK.st='no';return rkShow()}const q=rkRes();if(!RC&&!q.v){RK.b='';return rkShow()}RK.res=old?{id:'old'+Date.now(),old:1,b:RK.b,...q}:{id:RK.id,...q};RK.id='';rkSend(quiet);
}
const rkPut=d=>rkApi('POST',d.old?'old':'add',d);
const rkQ=id=>store.set('rkq',[id,...store.get('rkq',[]).filter(q=>q!==id)].slice(0,20));      // 名前を付けた時に、いっしょにのせる分
async function rkSend(quiet){
  const run=RK.run,d=RK.res;RK.st='send';RK.nx='';rkKeep(d,true);rkShow();      // 先に控えておく(すぐ閉じても、次に開いた時に送れる)
  try{const o=await rkPut(d);rkWho(o);if(o.anon)rkQ(d.id);rkKeep(d,false);RV.c={};if(run!==RK.run)return;RK.r=o;RK.st=o.anon?'ask':'done';if(!o.anon&&o.place){ctMin('rk',o.place);saveMeta();trCheck()}if(quiet){if(o.best)toast(`ランキング ${o.place}位!`,3.4)}else if(!o.anon&&o.best&&o.place<4)A.chime([5,7,9,12])}
  catch(e){const no=e.st&&e.st<500&&e.st!==429,odd=no&&e.why==='odd';rkKeep(d,!no);if(odd)rkOdd(d);if(run!==RK.run)return;RK.st=no?'no':'fail';RK.why=odd?'サーバーが受け取らなかった。記録は残してあって、あとでまた送る':'この回は、ランキングに入らなかった'}rkShow();if(!quiet&&/ask|done/.test(RK.st))rkNext(run);
}
/* 1つ上の人まで、あとどれだけか。結果の画面に出す */
async function rkNext(run){
  const b=RK.b,r=RK.r,q=RK.res;if(!r||!(r.place>1)||!q)return;
  try{const o=await rkApi('GET','list?b='+encodeURIComponent(b));o.got=performance.now();RV.c[b]=o;if(run!==RK.run)return;
    const me=o.me||q,p=o.me?o.me.p:r.place,up=o.rows.filter(x=>x.p<p).pop();if(!up)return;const dv=up.v-me.v,dt=(me.t-up.t)/1000,k=b.split(':')[0];
    const gap=!dv?dt>0?dt.toFixed(dt<10?2:1)+'秒':'':k==='rush'?dv+'体':k==='storm'?fmt(dv)+'枚':k==='kami'?(dv/10).toFixed(1)+'%':fmt(dv)+'点';if(gap){RK.nx=`${up.p}位の「${esc(up.names[0]||'')}」まで、あと ${gap}`;rkShow()}}catch{}
}
/* 送れなかった結果は、次に開いた時にもう一度 */
const rkKeep=(d,on)=>{const l=store.get('rkf',[]).filter(q=>q.id!==d.id);if(on)l.unshift(d);if(on||l.length!==store.get('rkf',[]).length)store.set('rkf',l.slice(0,5))};
/* 「ありえない」と断られた結果も、すぐには捨てない。サーバーの線の方が、まちがっていることもある。1日に1回、整理券が切れるまで(14日)送り直す */
const rkOdd=(d,on=true)=>{const l=store.get('rkx',[]).filter(q=>q.id!==d.id);if(on)l.unshift({...d,k:today()});store.set('rkx',l.slice(0,4))};
const rkAgain=async d=>{try{const o=await rkPut(d);if(o.anon)rkQ(d.id);return'ok'}catch(e){return!e.st||e.st>=500||e.st===429?'late':e.why==='odd'?'odd':'no'}};
/* 前の名前の分を、アカウントの名前にまとめる。つながらない時は、次に開いた時に */
async function rkFold(){for(const k of store.get('rkj',[])){try{await rkApi('POST','join',{b:k})}catch(e){if(!e.st||e.st>=500||e.st===429)return}store.set('rkj',store.get('rkj',[]).filter(q=>q!==k));RV.c={}}}
async function rkFlush(){
  if(RK.fl)return;RK.fl=true;
  try{await rkFold();for(const d of store.get('rkf',[])){const r=await rkAgain(d);if(r==='late')return;rkKeep(d,false);if(r==='odd')rkOdd(d)}
    for(const d of store.get('rkx',[]))if(d.k!==today()){const r=await rkAgain(d);if(r==='late')return;rkOdd(d,r==='odd')}await rkBest()}finally{RK.fl=false}
}

/* 名前を付ける */
const RKW={empty:'名前を入れてね',long:'名前は8字まで',blocked:'この名前は使えない。ほかの名前にしてね',busy:'いま、こみあっている。少し待ってからもう一度'};
const rkForm=t=>`<form class="rkF"><label>ランキングに出す名前(8字まで)<span><input name="n" type="text" maxlength="12" autocomplete="nickname" enterkeyhint="done" value="${esc(META.rn||META.name||'')}"><button class="btn main" type="submit">${t}</button></span></label><small>だれでも見られる。本名や学校の名前は、書かないでね。</small><p class="er" role="status"></p></form>`;
async function rkJoin(f){
  const er=f.querySelector('.er'),b=f.querySelector('button'),was=!!META.rk;er.textContent='';b.disabled=true;
  try{const o=await rkApi('POST','name',{name:f.elements.n.value.trim(),ids:store.get('rkq',[])});META.rk=o.key;META.rn=o.name;saveMeta();store.set('rkq',[]);RV.c={};RV.ed=false;const q=o.put.find(p=>p.b===RK.b);if(q&&RK.st==='ask'){RK.r=q;RK.st='done'}const t=VS.co?.rk&&o.put.find(p=>p.b===VS.co.kind);if(t)VS.co.rk={r:t};A.chime([4,5,7,9]);
    if(shown==='#rank')rkDraw();else if(shown==='#vsRoom')vsLobby(true);else rkShow();if(was)toast(`名前を「${o.name}」にした`,2.6);else rkBest()}
  catch(e){b.disabled=false;er.textContent=RKW[e.why]||'つながらない。少し待ってからもう一度'}
}
/* 端末に残っているレースの最速(飛んだ記録つき)で、まだのっていない分を、のせる。ランキングができる前の分も、前に断られた分も、これでのる。
   同じ物を何度も送らないように、送った物(rkb)を覚えておく。断られた物は、1日に1回だけ送り直す */
const ghGet=i=>{const g=store.get('gh'+i,null),b=i?META.rec.race?.['t'+i]:META.rd?.k===g?.k?META.rd?.t:0;return g?.r?.length&&b&&g.t>=b-.002?g:null};      // 自分の最速より速い飛んだ記録は、前にこの端末で遊んだ、ほかの人の物
async function rkBest(){
  const l=[];for(let i=0;i<COURSE.length&&META.rk;i++){const g=ghGet(i);if(!g)continue;const t=round(g.t*1000),b=i?'race'+i:'race0:'+g.k,k=[b,t,META.rk.slice(0,6)].join(),was=store.get('rkb',{})[i];if(was===k||was===k+today())continue;
    let odd='';try{const o=await rkApi('POST','old',{b,t,bug:g.b,c:g.c,gh:g.r});if(o.best)l.push(COURSE[i].n)}catch(e){if(!e.st||e.st>=500||e.st===429)break;if(e.why==='odd')odd=today()}store.set('rkb',{...store.get('rkb',{}),[i]:k+odd})}
  if(l.length){RV.c={};if(shown==='#rank')rkDraw();const say=()=>G.run&&G.phase!=='over'?setTimeout(say,2500):toast(`レースの最速(${l.join('・')})を、ランキングにのせた`,4.5);say()}
}
document.addEventListener('submit',e=>{if(!e.target.matches('.rkF'))return;e.preventDefault();A.unlock();rkJoin(e.target)});

/* 結果の画面に出す1行 */
const rkLine=(r,st,why='')=>st==='send'?'<span>ランキングに送っている…</span>':st==='done'?`<span>ランキング <b>${r.place}位</b>${r.all>1?` / ${r.all}${/^co/.test(r.b)?'組':'人'}中`:''}${r.best||r.again?'':'(前の記録のまま)'}</span><button type="button" class="tog" data-rk="see">見る</button>`
  :st==='ask'?`<span>いまの記録は、ランキング <b>${r.place}位</b></span><button type="button" class="tog hot" data-rk="ask">名前を付けてのせる</button>`:st==='fail'?'<span>ランキングにつながらない。次に開いた時に、もう一度送る</span><button type="button" class="tog" data-rk="re">いま送る</button>':why?`<span>${why}</span>`:'';
function rkShow(){const e=$('#rRank'),h=rkLine(RK.r,RK.st,RK.why);e.hidden=!h;e.innerHTML=h+(RK.nx&&/ask|done/.test(RK.st)?`<small class="nx">${RK.nx}</small>`:'');e.className='rkL'+(RK.st==='done'&&RK.r.best&&RK.r.place<4?' top':'')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rk]');if(!b)return;A.unlock();A.snip(1);const k=b.dataset.rk;
  if(k==='see')openRank(shown==='#vsRoom'?VS.co?.kind:RK.b,shown);else if(k==='re')rkSend();else if(k==='ask'){const p=b.parentNode;p.innerHTML=rkForm('のせる');p.querySelector('input').focus()}});

/* 協力: 部屋が結果を書いた整理券をくれる */
async function rkTeam({b,id}){
  if(!WEB||!VS.co)return;const c=VS.co;try{const o=await rkApi('POST','add',{id,bug:myBug().id,c:lookN()});rkWho(o);if(o.anon)rkQ(id);RV.c={};c.rk={r:o}}catch{return}if(shown==='#vsRoom'&&VS.co===c)vsLobby()}
const rkCo=()=>{const r=VS.co?.rk?.r;return r?`<div class="rkL">${rkLine(r,r.anon?'ask':'done')}</div>`:''};

/* ---- ランキングの画面: コルクの板に、名前の紙をとめる ---- */
const RV={g:'solo',b:{solo:'normal',race:'race1',team:'coop',ura:'ultra'},day:0,c:{},n:0,from:'',ed:false};
const RKG=[['solo','ひとり','#d2371c','#fff',[['daily','日替わり'],['week','今週のお題'],['easy','やさしい'],['normal','ふつう'],['hard','ハード'],['endless','エンドレス'],['rush','ボスラッシュ']]],['race','レース','#ffb81c','#17161a',[...RIDS.map(i=>['race'+i,COURSE[i].n]),['race0','日替わり']]],
  ['team','協力','#5cc4f2','#17161a',[['coop','エンドレス'],['cobo','ボスラッシュ']]],['ura','裏','#26242b','#ff8a6a',[['ultra','ウルトラハード'],['hless','ハードエンドレス'],['storm','千枚嵐'],['kami','神切り']]]];
const dayAt=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
const rkKey=()=>{const b=RV.b[RV.g];return b==='week'?'week:'+weekAt(RV.day):b==='daily'||b==='race0'?b+':'+dayAt(RV.day):b};
const rkVal=(b,r)=>{const k=b.split(':')[0],s=r.t/1000;
  return/^race/.test(k)?[clock2(s),medalOf(+k[4],s)[0]]:k==='rush'||k==='cobo'?r.v>(k==='rush'?RUSH.length:TEAMB)-1?[clock(s),'全勝']:[r.v+'体','たおした']:k==='storm'?r.v>999?[clock(s),'1000枚']:[r.v+'枚','']:k==='kami'?r.v>999?[clock(s),'神切り']:[(r.v/10).toFixed(1)+'%','']:k==='coop'?[floor(r.v/1e5)+'枚目',`紙${fmt(r.v%1e5)}枚`]:[fmt(r.v)+'点',r.w+'枚目']};
const rkDay=at=>{const d=new Date(at);return`${d.getMonth()+1}/${d.getDate()}`};
function openRank(b,from){
  RV.from=from==='#result'||from==='#vsRoom'?from:'';RV.ed=false;RV.day=0;if(b){const[k,d]=b.split(':');const g=RKG.find(g=>g[4].some(q=>q[0]===k));if(g){RV.g=g[0];RV.b[g[0]]=k;if(d)for(let i=0;i>-3;i--)if((k==='week'?weekAt(i):dayAt(i))===+d)RV.day=i}}
  if(RV.g==='ura'&&!uraOn())RV.g='solo';show('#rank');rkDraw();
}
const closeRank=()=>{if(RV.from){show(RV.from);if(RV.from==='#result')rkShow();else vsLobby()}else toTitle()};
async function rkDraw(){
  const key=rkKey(),n=++RV.n,wk=RV.b[RV.g]==='week',day=wk||/^(daily|race0)$/.test(RV.b[RV.g]),bed=$('#rkBed');
  $('#rkG').innerHTML=RKG.filter(g=>g[0]!=='ura'||uraOn()).map(([k,t,c,i])=>`<button type="button" role="tab" data-g="${k}" aria-selected="${k===RV.g}" style="--c:${c};--i:${i}">${t}</button>`).join('');const G_=RKG.find(g=>g[0]===RV.g);$('#rank .case').style.setProperty('--k',G_[2]);
  $('#rkT').innerHTML=G_[4].filter(q=>q[0]!=='kami'||godOpen()).map(([k,t])=>`<button type="button" data-b="${k}" aria-pressed="${k===RV.b[RV.g]}">${t}</button>`).join('');
  $('#rkD').hidden=!day;if(day){const u=wk?'週':'日',k=wk?weekAt(RV.day):dayAt(RV.day);$('#rkD').innerHTML=`<button type="button" class="tog" data-n="-1"${(wk?weekNo(k)<=0:RV.day<-29)?' disabled':''}>前の${u}</button><b>${wk?`${dayTxt(k)}〜 ${weekRule(k).t}`:dayTxt(k)}${RV.day?'':wk?'':'(きょう)'}</b><button type="button" class="tog" data-n="1"${RV.day?'':' disabled'}>次の${u}</button>`}
  let o=RV.c[key];if(!o||performance.now()-o.got>25000){if(!o){bed.innerHTML='<p class="none">読みこんでいる…</p>';$('#rkMe').innerHTML=''}
    try{o=await rkApi('GET','list?b='+encodeURIComponent(key));o.got=performance.now();rkWho(o);RV.c[key]=o}catch{if(n===RV.n&&!RV.c[key])bed.innerHTML='<p class="none">つながらない。電波のよい所で、もう一度ひらいてね</p>';return}
    if(n!==RV.n||shown!=='#rank')return}
  const race=/^race/.test(key)&&!(day&&RV.day),row=(r,i)=>{const[v,s]=rkVal(key,r),g=r.p<4?' g'+r.p:'',nm=r.names.map(esc).join('・')+(r.n>r.names.length?`<i>ほか${r.n-r.names.length}人</i>`:'');
    return`<li class="rr${g}${r.me?' me':''}" style="--r:${i<0?0:((i*37%9)-4)*.12}deg"><b class="p">${r.p}</b><canvas width="96" height="96" data-b="${esc(r.bug)}" data-c="${+r.c||0}"></canvas><span class="n">${nm}<small>${r.me?'<em>あなた</em>':''}${s}<span class="dt">${s?'・':''}${rkDay(r.at)}</span></small></span><span class="r"><b class="v">${v}</b>${race&&r.gh?`<button type="button" class="tog" data-gh="${+r.id}">勝負</button>`:''}</span>${o.owner?`<button type="button" class="del" data-del="${+r.id}">消す</button>`:''}</li>`};
  bed.innerHTML=o.rows.length?`<ol>${o.rows.map(row).join('')}</ol>`:`<p class="none">まだ、だれもいない。<br>いちばんのりになろう</p>`;bed.scrollTop=0;
  const t=RV.g==='team'?'組':'人',me=$('#rkMe'),ask=!META.rk&&(store.get('rkq',[]).length||COURSE.some((_,i)=>ghGet(i))),ed=RV.ed||ask&&RV.ask,out=o.me&&!o.rows.some(r=>r.me);me.className=ed||out||ask?'w':'';
  const ci=/^race[1-9]$/.test(key)?+key[4]:0,mt=ci&&META.rec.race?.['t'+ci]||0,lack=mt&&META.rk&&(!o.me||o.me.t>mt*1000+9)&&!(ghGet(ci)?.t<=mt+.009);      // 最速のタイムだけがあって、飛んだ記録がこの端末に無い時(ほかの端末の記録と合わさった・前の版から引っこした)
  me.innerHTML=ed?rkForm(META.rk?'変える':'のせる')+(META.rk?'<button type="button" class="tog" data-a="drop">ランキングからぬける</button>':'')
    :META.rk?(out?`<ol>${row(o.me,-1)}</ol>`:'')+`<div class="who"><span><b>${esc(META.rn||'')}</b> <small>${o.me?`${o.all}${t}中 ${o.me.p}位`:'まだ記録がない'}</small></span><button type="button" class="tog" data-a="name">名前を変える</button></div>${lack?`<p class="lk">最速 ${clock2(mt)} は、この端末で出した記録ではないので、のっていない。出した端末で開くか、もう一度走るとのる。</p>`:''}`
    :ask?`<p>名前を付けると、いままでの記録がのる</p><button type="button" class="btn main" data-a="ask">名前を付けてのせる</button>`:'<p>1回遊ぶと、結果の画面から、名前を付けてのせられる</p>';
  for(const c of document.querySelectorAll('#rank canvas')){bugPicture(c,lookOf(c.dataset.b,c.dataset.c))}
}
$('#rank').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||b.type==='submit')return;A.unlock();const q=b.dataset;
  if(b.id==='bRankX')return closeRank();if(q.g){if(q.g===RV.g)return;RV.g=q.g;RV.day=0;A.rustle(.2)}else if(q.b){RV.b[RV.g]=q.b;RV.day=0;A.snip(1)}else if(q.n)RV.day=clamp(RV.day+ +q.n,-30,0);
  else if(q.a==='name')RV.ed=true;else if(q.a==='ask')RV.ask=true;
  else if(q.a==='drop'){if(!q.ok){q.ok=1;b.textContent='本当にぬける(記録も消える)';b.classList.add('hot');return}try{await rkApi('DELETE','me');delete META.rk;delete META.rn;saveMeta();RV.c={};toast('ランキングから、名前と記録を消した',3)}catch{toast('つながらない。少し待ってからもう一度',3);return}}
  else if(q.gh)return rkRace(+q.gh);
  else if(q.del){if(!q.ok){q.ok=1;b.textContent='本当に?';return}try{await rkApi('DELETE','row?id='+(+q.del));RV.c={}}catch{toast('消せなかった',2);return}}
  else return;rkDraw();
});
/* 上の人の分身と勝負する */
async function rkRace(id){
  let g;try{g=await rkApi('GET','ghost?id='+id)}catch{toast('分身を読みこめなかった',3);return}
  const c=+g.b.replace(/^race(\d).*/,'$1');if(!Array.isArray(g.r))return;RK.gh={id:c,t:g.t/1000,b:g.bug,c:g.c,r:g.r,name:g.name};if(VS.code)vsLeave();$('#menu').hidden=true;startRace(c);
}
if(WEB)$('#bRank').hidden=false;
/* 「あつまれ」の画面から開いた時だけ、帰りの札を出す(招待のリンクや、ホーム画面から来た人には出さない) */
{let h=false;try{const u=new URL(document.referrer);h=WEB&&u.origin===location.origin&&!u.pathname.startsWith('/kamikiri')||sessionStorage.getItem('kk.home')==='1';if(h)sessionStorage.setItem('kk.home','1')}catch{try{h=WEB&&sessionStorage.getItem('kk.home')==='1'}catch{}}if(h){$('#bHome').hidden=false;document.body.classList.add('home')}}
