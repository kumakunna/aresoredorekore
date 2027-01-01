/* ---------- 15b. WEBアプリ ----------
   「あつまれ」のサーバーに置いた版だけで動く。記録をサーバーにも預けて、ブラウザが消しても戻るようにする */
const WEB=VS.can&&!window.claude;
const api=async(m,u,d,last)=>{const r=await fetch('api/'+u,{method:m,headers:d?{'content-type':'application/json'}:{},body:d?JSON.stringify(d):undefined,keepalive:!!last,credentials:'same-origin'});const o=await r.json().catch(()=>({}));if(!r.ok||!o.ok)throw Object.assign(new Error('api'),{why:o.why,st:r.status,o});return o};
/* ログインしていない人は端末ごと、ログインしている人はアカウントごとに、1つの記録を預かってもらう(だれの分かは、サーバーが決める)。
   META.acc = {u:この端末の記録が、だれの物か, n:その人の見せる名前, wipe:その時までに「記録を消す」をした時刻}。まだだれの物でもない記録なら、無い(サーバーへは送らない) */
const cloud={ok:false,dirty:false,busy:false,t:0,next:0,mute:0,last:'',at:0,seen:0,done:0,
  pack(){const m={...META};for(const k of['name','rn','was','acc'])delete m[k];return{meta:m,save:store.get('save',null),sat:store.at.save||0}},      // 名前は預けない
  touch(){if(!WEB||cloud.mute)return;cloud.dirty=true;clearTimeout(cloud.t);cloud.t=setTimeout(()=>cloud.push(),max(3500,cloud.next-Date.now()))},
  async push(last,n=0){                                     // 預ける。先に一度受け取ってからでないと、よい記録を空で上書きしてしまう
    if(!WEB||!cloud.dirty||cloud.busy)return;if(!cloud.ok){if(!last)await cloud.pull();if(!cloud.ok)return}
    const d=cloud.pack(),s=JSON.stringify(d);if(s===cloud.last){cloud.dirty=false;return}
    cloud.busy=true;cloud.dirty=false;cloud.next=Date.now()+15000;let again=false;
    try{const o=await api('PUT','save',{data:d,base:cloud.at,u:META.acc?.u||0},last);cloud.at=o.at;cloud.last=s;cloud.done=Date.now();accSee(o.user);accSt()}
    catch(e){cloud.dirty=true;if((e.why==='old'||e.why==='who')&&n<3&&!last){cloud.got(e.o);again=true}      // ほかの端末が、先に預けていた: 合わせてから、もう一度
      else{cloud.next=Date.now()+60000;clearTimeout(cloud.t);cloud.t=setTimeout(()=>cloud.push(),60000)}}
    cloud.busy=false;if(again)return cloud.push(false,n+1);
  },
  async pull(){try{const o=await api('GET','save');cloud.ok=true;cloud.got(o);return true}catch{return false}},
  /* サーバーにある記録を受け取って、この端末の記録と合わせる */
  got(o){
    const u=o.user||null,a=META.acc||null,w=o.wipe||0,other=u&&a&&a.u!==u.id;let msg='',back=false;cloud.mute++;cloud.seen=Date.now();
    if(other||u&&a&&w>(a.wipe||0)){blank(false);if(!other)msg='ほかの端末で記録を消したので、ここの記録も消した'}      // ほかの人の記録とは、まぜない
    const had=META.plays>0;if(o.dev&&!other)back=takeIn(o.dev,true);if(o.data)back=takeIn(o.data,true)||back;
    cloud.at=o.at||0;cloud.last='';if(u&&(META.acc?.u!==u.id||META.acc.n!==u.name||(META.acc.wipe||0)!==w)){META.acc={u:u.id,n:u.name,wipe:w,...META.acc?.u===u.id&&META.acc.all?{all:1}:{}};saveMeta()}
    if(u&&(!a||other))msg=back?`「${u.name}」の記録を持ってきた`:!had||other?msg:o.data?`「${u.name}」の記録と、この端末の記録を合わせた。よい方が残る`:`「${u.name}」のアカウントに、この端末の記録を入れた`;else if(back&&!u)msg='預けてあった記録をもどした';else if(a&&!u&&!cloud.told){cloud.told=true;msg='ログインが切れている。右上の「ログイン」から入ると、また同じ記録になる'}
    cloud.mute--;cloud.msg=msg;accSee(u);if(u&&ACC.asked!==u.id)keyAsk(u);if(msg&&shown!=='#acc')toast(msg,4.5);if(META.plays||o.data)cloud.touch();
  },
  async drop(){cloud.dirty=false;clearTimeout(cloud.t);cloud.last='';try{const o=await api('DELETE','save');cloud.at=o.at||0;cloud.acc=o.user?{u:o.user.id,n:o.user.name,wipe:o.wipe||0}:null;return true}catch{return false}},
};
/* 記録が入れかわったので、タイトルを作り直す(遊んでいる途中なら、そのまま) */
function freshen(){
  A.levels();if(G.phase!=='title'||G.go||P.hold||shown)return;const m=G.scene,t=$('#toast').classList.contains('on')&&[$('#toast').textContent,toastT];
  toTitle();if(m!=='title'){$('#menu').hidden=true;G.scene=m;rebuild()}if(t)toast(...t);
}
/* 外から来た記録を取りこむ。まっさらな端末なら、途中の1回(つづきから)と設定もいっしょに。返事は、まっさらだったか
   sync=同じ人の、ほかの端末の記録(サーバーから)。見た目と「つづきから」は、新しい方にする */
function takeIn(d,sync){
  const fresh=!META.plays&&!META.best&&!store.get('save',null),b=cleanMeta(d?.meta||d),has=b.plays||b.best,first=has&&!Object.keys(b.tr).length&&!Object.keys(META.tr||{}).length,rk=META.rk,pt=META.pt||0;mergeMeta(b,fresh);
  if(sync&&!fresh&&b.pt>pt){META.bug=b.bug;META.wear={...b.wear};for(const x of BUGS){const r=b.bugs[x.id],o=META.bugs?.[x.id];if(!o)continue;for(const q of['w','c'])if(r?.[q])o[q]=r[q];else delete o[q]}META.pt=b.pt;lookWas=lookKey();saveMeta()}
  if(sync&&b.rk&&rk&&b.rk!==rk){META.rk=b.rk;delete META.rn;saveMeta();store.set('rkj',[rk,...store.get('rkj',[]).filter(k=>k!==rk&&k!==b.rk)].slice(0,5));rkFold()}      // ランキングの名前が2つある: アカウントの方に、まとめる
  if(first)META.tr=null;trBoot();
  if(sync&&d.sat){if(!G.run&&d.sat>(store.at.save||0))store.set('save',cleanSave(d.save),d.sat)}else if(fresh){const s=cleanSave(d?.save);if(s)store.set('save',s)}
  freshen();return fresh&&!!has;
}
if(WEB){
  store.hook=()=>cloud.touch();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cloud.push(true)});addEventListener('pagehide',()=>cloud.push(true));
  const back=()=>{if(!document.hidden&&cloud.ok&&!G.run&&!cloud.busy&&Date.now()-cloud.seen>20000){cloud.seen=Date.now();cloud.pull()}};      // ほかの端末で遊んでから、もどってきた時
  document.addEventListener('visibilitychange',back);addEventListener('focus',back);
}

/* アーティファクト版から: リンクの後ろに付けて運んできた記録を取りこむ(#より後ろは、サーバーへは送られない) */
const pack64=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))), open64=s=>JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))));
const moveLink=()=>{const d=cloud.pack();return VS_SITE+'#kk='+pack64(d).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
function fromLink(){
  const m=/^#kk=([\w-]{20,60000})$/.exec(location.hash);if(!m)return;try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  try{takeIn(open64(m[1]));later(1.2,()=>toast('前の版の記録を引きついだ',5))}catch{later(1.2,()=>toast('記録を読めなかった。設定の「引っこし」からもう一度ためしてね',5))}
}

/* アプリとして入れる・人に教える */
let inst=null;
if(WEB){
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();inst=e;$('#appBox').hidden=false});
  addEventListener('appinstalled',()=>{inst=null;$('#appBox').hidden=true;toast('ホーム画面に入った。次からは、そこから開ける',4)});
  if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});      // 電波が切れても開けるように
  if(!/Firefox/.test(navigator.userAgent))navigator.storage?.persist?.().catch(()=>{});                          // ブラウザに「消さないで」と頼む
  $('#bShare').hidden=false;const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!navigator.standalone;if(ios){$('#appBox').hidden=false;$('#bInst').hidden=true;$('#appTxt').textContent='iPhoneは、下(または上)の共有ボタン →「ホーム画面に追加」で、アプリのように開ける。'}
}
/* 遊ばれた数(あつまれの /js/box-count.js。名前は送らない)。読めなかった時と、あつまれの外では、何もしない。
   cntOut の n は、どこまで進んだか(0＝1枚目)。「ふつう」の時だけ渡す */
const CNT=()=>WEB&&window.BoxCount||null,cntIn=c=>CNT()?.start(!!c),cntOut=n=>CNT()?.end(n),cntShare=()=>CNT()?.share();
/* 共有と、コピーした結果の文に付けるリンク。読んだ人が、そのまま遊びに来られるように */
const HERE=()=>WEB?location.origin+location.pathname:VS_SITE;
async function shareGame(){
  cntShare();
  const url=HERE();if(navigator.share){try{await navigator.share({title:'カミキリ',text:'カミキリムシで紙をまとめて切るゲーム',url})}catch{}return}
  let ok=false;try{await navigator.clipboard.writeText(url);ok=true}catch{}toast(ok?'リンクをコピーした':url,3);
}
/* iPhone: 文節で折る部品(/js/box-phrase.js)が切れ目を置いた文では、Safari は「( のすぐ後ろ」や「1,000 の途中」でも折ってしまう。そういう文節だけ、ひとかたまりにする。
   あつまれの部品の方で直ったら、ここは何もしない(もう、ただの字ではなくなっているため) */
const PH=/[「『(（]|\d[,.]\d/;
if(WEB&&!CSS.supports('word-break','auto-phrase'))new MutationObserver(l=>{const at=new Set();for(const m of l)for(const n of m.addedNodes)if(n.nodeName==='WBR'&&n.parentNode)at.add(n.parentNode);
  for(const p of at)for(const t of[...p.childNodes])if(t.nodeType===3&&PH.test(t.data))t.replaceWith(...t.data.match(/[^。、!?！？]+[。、!?！？]*|[。、!?！？]+/g).flatMap((x,i)=>{let e=x;if(PH.test(x)){e=document.createElement('span');e.className='ph';e.textContent=x}return i?[document.createElement('wbr'),e]:[e]}))}).observe(document.body,{childList:true,subtree:true});
