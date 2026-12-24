/* ---------- 15b. WEBアプリ ----------
   「あつまれ」のサーバーに置いた版だけで動く。記録をサーバーにも預けて、ブラウザが消しても戻るようにする */
const WEB=VS.can&&!window.claude;
const api=async(m,u,d,last)=>{const r=await fetch('api/'+u,{method:m,headers:d?{'content-type':'application/json'}:{},body:d?JSON.stringify(d):undefined,keepalive:!!last,credentials:'same-origin'});const o=await r.json().catch(()=>({}));if(!r.ok||!o.ok)throw Object.assign(new Error('api'),{why:o.why,st:r.status});return o};
const cloud={ok:false,dirty:false,busy:false,t:0,next:0,mute:0,last:'',
  pack(){const m={...META};for(const k of['name','rn','was'])delete m[k];return{meta:m,save:store.get('save',null)}},      // 名前は預けない
  touch(){if(!WEB||cloud.mute)return;cloud.dirty=true;clearTimeout(cloud.t);cloud.t=setTimeout(()=>cloud.push(),max(3500,cloud.next-Date.now()))},
  async push(last){                                         // 預ける。先に一度受け取ってからでないと、よい記録を空で上書きしてしまう
    if(!WEB||!cloud.dirty||cloud.busy)return;if(!cloud.ok){if(!last)await cloud.pull();if(!cloud.ok)return}
    const d=cloud.pack(),s=JSON.stringify(d);if(s===cloud.last){cloud.dirty=false;return}
    cloud.busy=true;cloud.dirty=false;cloud.next=Date.now()+15000;try{await api('PUT','save',{data:d},last);cloud.last=s}catch{cloud.dirty=true;cloud.next=Date.now()+60000;clearTimeout(cloud.t);cloud.t=setTimeout(()=>cloud.push(),60000)}cloud.busy=false;
  },
  async pull(){
    try{const o=await api('GET','save');cloud.ok=true;if(!o.data)return void(META.plays&&cloud.touch());
      cloud.mute++;const back=takeIn(o.data);cloud.mute--;cloud.last='';if(back)toast('預けてあった記録をもどした',4);cloud.touch()}catch{}
  },
  async drop(){cloud.dirty=false;clearTimeout(cloud.t);cloud.last='';try{await api('DELETE','save');return true}catch{return false}},
};
/* 記録が入れかわったので、タイトルを作り直す(遊んでいる途中なら、そのまま) */
function freshen(){
  A.levels();if(G.phase!=='title'||G.go||P.hold||shown)return;const m=G.scene,t=$('#toast').classList.contains('on')&&[$('#toast').textContent,toastT];
  toTitle();if(m!=='title'){$('#menu').hidden=true;G.scene=m;rebuild()}if(t)toast(...t);
}
/* 外から来た記録を取りこむ。まっさらな端末なら、途中の1回(つづきから)と設定もいっしょに。返事は、まっさらだったか */
function takeIn(d){
  const fresh=!META.plays&&!META.best&&!store.get('save',null),b=cleanMeta(d?.meta||d),has=b.plays||b.best,first=has&&!Object.keys(b.tr).length&&!Object.keys(META.tr||{}).length;mergeMeta(b,fresh);if(first)META.tr=null;trBoot();
  if(fresh){const s=cleanSave(d?.save);if(s)store.set('save',s)}
  freshen();return fresh&&!!has;
}
if(WEB){
  store.hook=()=>cloud.touch();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cloud.push(true)});addEventListener('pagehide',()=>cloud.push(true));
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
async function shareGame(){
  const url=location.origin+location.pathname;if(navigator.share){try{await navigator.share({title:'カミキリ',text:'カミキリムシで紙をまとめて切るゲーム',url})}catch{}return}
  let ok=false;try{await navigator.clipboard.writeText(url);ok=true}catch{}toast(ok?'リンクをコピーした':url,3);
}
