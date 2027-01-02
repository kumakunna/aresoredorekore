/* ==================================================================
   カミキリ ― 紙を切るカミキリムシのゲーム
   目次: 1.数値とモード 2.小道具 3.音 4.折り紙の形 5.虫 6.マット 7.文房具
         8.切る 9.敵 10.ボス 11.進行 12.描画 13.画面 14.操作 15.対戦 16.起動
   ================================================================== */

/* ---------- 1. 数値(調整するならここ) ---------- */
const CFG={
  area:420000,   // マットの広さ。画面の縦横比に合わせて形だけ変わる
  range:235,     // ひと切りの距離
  speed:2900,    // 切り抜ける速さ
  blade:11,      // 刃の太さ
  charges:3,     // 続けて切れる回数
  regen:1.05,    // 1回分が自然に戻るまでの秒数
  slow:.13,      // ねらっている間の時間の速さ
  focus:1.7,     // ゆっくりでいられる秒数
  inv:1.5,       // やられた後の無敵の秒数
  grace:.17,     // 切り終わった直後の無敵の秒数
  chain:3.8,     // 「つなぎ」が途切れるまでの秒数
  lami:.8,       // ラミネートで無敵になる秒数(指の時は少し長い)
  slots:9,       // 筆箱に入る文房具の種類(エンドレスで効いてくる)
};
/* 1〜12枚目の中身。pool=出る敵(多く書くほど出やすい) n=枚数 size=一度に出る数 gap=間隔(秒) cap=同時に出ている上限 */
const WAVES=[null,
  {pool:['sq'],n:11,size:[3,4],gap:3.0,cap:7},
  {intro:['plane',2],pool:['sq','sq','sq','plane'],n:20,size:[4,5],gap:2.8,cap:11},
  {intro:['frog',3],pool:['sq','sq','sq','frog','plane'],n:28,size:[4,6],gap:2.6,cap:14},
  {boss:'tsuru'},                                          // 半分の確率で「紙ずもう」に入れかわる
  {intro:['balloon',1],pool:['sq','sq','sq','frog','balloon','plane'],n:38,size:[5,8],gap:2.5,cap:18},
  {intro:['shuriken',2],pool:['sq','sq','sq','frog','balloon','plane','shuriken'],n:48,size:[5,8],gap:2.3,cap:22},
  {intro:['yakko',2],pool:['sq','sq','sq','frog','balloon','shuriken','yakko'],n:58,size:[6,9],gap:2.2,cap:25},
  {boss:'kusu'},
  {intro:['kabuto',2],pool:['sq','sq','sq','frog','balloon','plane','kabuto','boat','yakko'],n:68,size:[6,10],gap:2.0,cap:29},
  {intro:['semi',2],pool:['sq','sq','sq','boat','balloon','shuriken','kabuto','plane','semi'],n:78,size:[7,11],gap:1.85,cap:33},
  {intro:['kitsune',2],pool:['sq','sq','sq','sq','frog','boat','balloon','plane','shuriken','yakko','kabuto','tsuru','semi','kitsune'],n:100,size:[8,12],gap:1.65,cap:39},
  {boss:'kami'},
];
/* 遊び方。hp=体力の増減 spd=敵の速さ cnt=枚数 cap=同時に出る数 mul=得点 ply=二枚重ねの割合 L=ボスの強さ */
const MODES={
  easy:{n:'やさしい',d:'体力が2つ多く、敵はゆっくり。はじめての人に',hp:2,spd:.8,cnt:.8,cap:.8,mul:1,ply:0,L:0},
  normal:{n:'ふつう',d:'12枚目のボスを切ればクリア',hp:0,spd:1.04,cnt:1.05,cap:1.05,mul:1,ply:0,L:0},
  hard:{n:'ハード',d:'速くて多い敵に、二枚重ねの紙。体力は1つ少ない。得点1.6倍',hp:-1,spd:1.14,cnt:1.15,cap:1.15,mul:1.6,ply:.2,L:1},
  endless:{n:'エンドレス',d:'終わりなし。どんどん激しくなる中で、何枚目まで行けるか',hp:0,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0},
  rush:{n:'ボスラッシュ',d:'位が上がるほど強くなるボス9体と、続けて戦う。タイムを競う',hp:1,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0},
};
/* ボスラッシュの順番と位。10番目は、条件がそろった時だけ現れる */
const RUSH=['tsuru','roll','sumo','paku','kusu','shiki','kirie','kami','senba'], RANK=['七級','五級','三級','一級','初段','三段','五段','七段','名人','規格外'];
const LONG=['tsuru','roll','sumo','paku','kusu','shiki','kami','kirie'];      // エンドレスと、12枚目より先で出る順

/* ---------- 2. 小道具 ---------- */
const $=s=>document.querySelector(s), TAU=Math.PI*2;
const {sin,cos,atan2,hypot,min,max,abs,sqrt,exp,PI,round,floor,ceil}=Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, damp=(k,dt)=>1-exp(-k*dt);
const R=(a,b)=>a+Math.random()*(b-a), pickR=a=>a[floor(Math.random()*a.length)];   // 見た目だけに使う乱数
const rng=seed=>{let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}; // 進行に使う乱数
const angDiff=(a,b)=>((b-a+PI)%TAU+TAU)%TAU-PI, turn=(a,b,m)=>a+clamp(angDiff(a,b),-m,m);
// 動きを減らす人と、あつまれの設定で「光とゆれ」を切った人は、ひかえめに(ほかのゲームには、あつまれの box-kit.js が伝える)
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches||(()=>{try{const p=JSON.parse(localStorage.getItem('acac-app-prefs')||'{}')||{};return p.fxFlash===false||p.fxShake===false||p.fxSpeed==='skip'}catch(e){return false}})();
const mem={};                                               // 保存が使えない環境でも、開いている間は覚えておく
const store={at:{},
  get(k,d){if(k in mem)return mem[k]??d;try{return JSON.parse(localStorage.getItem('kamikiri.'+k))??d}catch{return d}},
  set(k,v,at){const s=JSON.stringify(v);mem[k]=JSON.parse(s);store.at[k]=at??max(Date.now(),(store.at[k]||0)+1);try{localStorage.setItem('kamikiri.'+k,s);localStorage.setItem('kamikiri.at',JSON.stringify(store.at))}catch{}vault.put(k,s);store.hook?.()}
};
try{store.at=JSON.parse(localStorage.getItem('kamikiri.at'))||{}}catch{}
/* もう1つの保存場所(IndexedDB)。localStorage は、書いてから本当に残るまでに間があって、すぐ閉じると消えることがある。こちらは、すぐに書ききる */
const vault={db:null,q:{},t:0,
  open(){return vault.db||(vault.db=new Promise((ok,ng)=>{const r=indexedDB.open('kamikiri',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>ng(r.error);setTimeout(()=>ng(new Error('late')),2500)}))},
  put(k,s){vault.q[k]={s,at:store.at[k]};clearTimeout(vault.t);vault.t=setTimeout(vault.flush,90)},
  async flush(){clearTimeout(vault.t);const q=vault.q,ks=Object.keys(q);if(!ks.length)return;vault.q={};try{const d=await vault.open(),t=d.transaction('kv','readwrite',{durability:'strict'});for(const k of ks)t.objectStore('kv').put(q[k],k);t.commit?.()}catch{}},      // commit: 閉じる直前でも、書いた分が捨てられないように
  async load(){                                             // こちらの方が新しければ、もどす。返事は、もどしたか
    try{const d=await vault.open(),get=k=>new Promise((ok,ng)=>{const r=d.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});let back=false;
      for(const k of['meta','save']){const o=await get(k);if(!o||!(o.at>(store.at[k]||0))||vault.q[k])continue;const v=JSON.parse(o.s);mem[k]=v;store.at[k]=o.at;try{localStorage.setItem('kamikiri.'+k,o.s);localStorage.setItem('kamikiri.at',JSON.stringify(store.at))}catch{}if(k==='meta'&&v){Object.assign(META,v);lookWas=lookKey()}back=true}
      return back}catch{return false}},
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)vault.flush()});addEventListener('pagehide',()=>vault.flush());
const META0={best:0,total:0,maxN:0,wave:0,wins:0,kusu:0,plays:0,bug:'goma',seen:{},day:{},music:true,se:true,tips:{},mode:'normal',ctl:'abs',rec:{},tl:{},ura:0,clean:0,bugs:{},sta:{}};
const META=Object.assign(JSON.parse(JSON.stringify(META0)),store.get('meta',{}));      // 前の版からの人は、持っていた虫を「見つけた物」にする(10_boot の oldBugs)
/* META.pt … 虫・着がえ・色・わざを、自分で変えた時刻。PC とスマホの記録を合わせる時に、新しい方の見た目にする */
const lookKey=()=>JSON.stringify([META.bug,META.wear,Object.entries(META.bugs||{}).filter(([,r])=>r.w||r.c).sort().map(([k,r])=>[k,r.w,r.c])]);let lookWas=lookKey();
const saveMeta=()=>{const k=lookKey();if(k!==lookWas){lookWas=k;META.pt=max(Date.now(),(META.pt||0)+1)}store.set('meta',META)};
/* 設定。音量などは0〜100、ほかは選んだ番号 */
const SET0={mus:70,se:80,vib:1,blur:1,snap:2,line:0,thick:1,cut:0,mat:0,edge:0,shake:100,flash:100,conf:100,nums:1,q:0,help:1,cnt:1,timer:0,fps:0,cutse:0,wzp:0,fs:1,full:1};
/* 鍵: このサイトの管理をする人のアカウントで入っている時だけ、全部の虫・着がえ・わざ・色・モードがひらく(15b2 の keyAsk が、サーバーに聞いて決める)。
   ひらくのは「使える」だけ。点数・統計・トロフィー・「見つけた」の数えは、本当に手に入れた分のまま */
const keyOn=()=>!!META.acc?.all&&!!opt('full');
const opt=k=>META.set?.[k]??(k==='mus'&&META.music===false||k==='se'&&META.se===false?0:SET0[k]);
const setOpt=(k,v)=>{META.set={...META.set,[k]:v};saveMeta()};
const loud=()=>opt('mus')+opt('se')>0;
const buzz=ms=>{if(opt('vib'))navigator.vibrate?.(ms)};
const today=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
const fmt=n=>round(n).toLocaleString('ja-JP'), clock=t=>`${floor(t/60)}:${String(floor(t%60)).padStart(2,'0')}.${floor(t*10%10)}`;
const kan=n=>{const k='〇一二三四五六七八九';return n<10?k[n]:n<20?'十'+(n%10?k[n%10]:''):n<100?k[floor(n/10)]+'十'+(n%10?k[n%10]:''):String(n)};
const hexv=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>{const A=hexv(a),B=hexv(b);return'#'+A.map((v,i)=>round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};

/* ---------- 3. 音(すべてその場で合成) ---------- */
const YO=[0,2,5,7,9], IN=[0,1,5,7,8];
const deg=(d,sc)=>sc[((d%5)+5)%5]+12*floor(d/5);
const seq=s=>s.trim().split(/\s+/).map(v=>v==='-'?null:+v);
const SONGS={
  title:{bpm:88,sc:YO,vol:.85,drum:0,
    mel:[seq(`5 - - - 3 - - - 4 - - - - - - -  2 - - - 3 - - - - - - - - - - -  5 - - - 6 - - - 4 - - - - - - -  3 - - - 2 - - - 0 - - - - - - -`)],
    bass:seq(`0 - - - - - - - 3 - - - - - - -  2 - - - - - - - 1 - - - - - - -  0 - - - - - - - 3 - - - - - - -  1 - - - - - - - 0 - - - - - - -`)},
  play:{bpm:118,sc:YO,vol:1,drum:1,
    mel:[seq(`5 - 4 3 - 3 - - 2 - 3 4 - - - -  5 - 6 5 - 4 - - 3 - 4 3 - - 2 -  5 - 4 3 - 3 - - 2 - 3 4 - 5 - 7  6 - 5 4 - 5 - - 5 - - - - - - -`),
         seq(`7 - - 6 5 - 6 - 5 - 4 - 3 - - -  4 - - 5 4 - 3 - 2 - - - 3 - 4 -  7 - - 6 5 - 6 - 8 - 7 - 6 - 5 -  6 - 5 - 4 - 3 - 5 - - - - - - -`)],
    bass:seq(`0 - - 0 - - 3 - 0 - - 0 - - 3 -  2 - - 2 - - 4 - 2 - - 2 - - 1 -  0 - - 0 - - 3 - 0 - - 0 - - 3 -  3 - - 3 - - 1 - 0 - - - 0 - 3 -`)},
  play2:{bpm:124,sc:YO,vol:1,drum:1,                         // 5〜8枚目
    mel:[seq(`7 - 7 - 8 - 7 5 - 5 - - 7 - 8 -  10 - - 8 - 7 8 - 7 - 5 - - - 5 -  7 - 7 - 8 - 7 5 - 4 - - 5 - 7 -  5 - 4 - 3 - 4 - 5 - - - - - - -`),
         seq(`3 - 5 - 7 - - 5 - 3 - 5 7 - - -  8 - 7 - 5 - - 7 - 8 - 10 8 - - -  10 - 10 - 12 - 10 8 - 7 - 8 10 - - -  8 - 7 - 5 - 4 - 5 - - - 5 7 8 -`)],
    bass:seq(`0 - - 0 3 - 0 - 0 - - 0 3 - 0 -  3 - - 3 5 - 3 - 3 - - 3 5 - 3 -  2 - - 2 4 - 2 - 2 - - 2 4 - 2 -  1 - - 1 3 - 1 - 0 - 0 - 0 - 3 -`)},
  play3:{bpm:130,sc:IN,vol:1,drum:2,                         // 9〜12枚目
    mel:[seq(`5 - 5 - 8 - 8 - 7 - 6 - 5 - - -  3 - 3 - 6 - 5 - 3 - 1 - 3 - - -  5 - 5 - 8 - 10 - 9 - 8 - 6 - 8 -  5 - 6 - 5 - 3 - 5 - - - - - 3 4`),
         seq(`10 - - 9 - - 8 - 6 - 8 - 9 - 8 -  8 - - 6 - - 5 - 3 - 5 - 6 - 5 -  10 - - 9 - - 8 - 10 - 11 - 13 - 11 -  10 - 8 - 6 - 5 - 3 - 4 - 5 - - -`)],
    bass:seq(`0 - 0 - - 0 3 - 0 - 0 - - 0 3 -  1 - 1 - - 1 3 - 1 - 1 - - 1 4 -  0 - 0 - - 0 3 - 3 - 3 - - 3 4 -  3 - 3 - - 1 1 - 0 - 0 - 0 - 0 -`)},
  boss:{bpm:138,sc:IN,vol:1,drum:2,
    mel:[seq(`5 5 - 5 6 - 5 - 3 - - - 4 3 - -  5 5 - 5 6 - 8 - 6 - 5 - - - - -  3 3 - 3 4 - 3 - 1 - - - 3 1 - -  0 - 1 - 3 - 4 - 5 - 6 - 8 - 6 -`),
         seq(`8 - - 6 - - 5 - 6 - 5 - 4 - 3 -  5 - - 4 - - 3 - 4 - 3 - 1 - 0 -  8 - - 6 - - 5 - 8 - 9 - 10 - 9 -  8 - 6 - 5 - 4 - 5 - - - 5 5 - -`)],
    bass:seq(`0 - 0 0 - 0 0 - 0 - 0 0 - 0 1 -  0 - 0 0 - 0 0 - 1 - 1 1 - 1 3 -  3 - 3 3 - 3 3 - 1 - 1 1 - 1 1 -  0 - 0 0 - 0 1 - 3 - 3 - 1 - 1 -`)},
  senba:{bpm:150,sc:IN,vol:1,drum:2,
    mel:[seq(`5 - 8 - 10 - 8 - 9 - 8 - 6 - 5 -  6 - 8 - 6 - 5 - 3 - - - 5 - - -  5 - 8 - 10 - 8 - 11 - 10 - 9 - 8 -  10 - - 9 - - 8 - 6 - 5 - 3 - 5 -`),
         seq(`13 - - - 11 - 10 - 11 - - - 8 - - -  10 - - - 9 - 8 - 6 - - - 5 - - -  8 8 - 8 9 - 8 - 6 6 - 6 8 - 6 -  5 - 6 - 8 - 10 - 11 - 10 - 13 - - -`)],
    bass:seq(`0 - 0 - 0 0 - 0 0 - 0 - 0 0 - 0  1 - 1 - 1 1 - 1 1 - 1 - 3 3 - 3  0 - 0 - 0 0 - 0 3 - 3 - 3 3 - 3  1 - 1 - 1 1 - 1 3 - 3 - 4 4 - 4`)},
  senba2:{bpm:166,sc:IN,vol:1,drum:2,
    mel:[seq(`5 8 10 8 5 8 10 8 6 8 10 8 6 8 10 8  5 8 10 8 5 8 10 8 4 6 8 6 3 5 8 5  5 8 10 8 5 8 10 8 6 8 11 8 6 8 11 8  10 - 9 - 8 - 6 - 8 - 6 - 5 - 3 -`),
         seq(`10 10 - 10 11 - 10 - 13 - 11 - 10 - 8 -  8 8 - 8 9 - 8 - 10 - 9 - 8 - 6 -  10 10 - 10 11 - 13 - 15 - 13 - 11 - 10 -  11 - 10 - 8 - 6 - 5 - - - 5 5 5 5`)],
    bass:seq(`0 - 0 0 0 - 0 0 1 - 1 1 1 - 1 1  0 - 0 0 0 - 0 0 3 - 3 3 3 - 3 3  0 - 0 0 0 - 0 0 1 - 1 1 1 - 1 1  3 - 3 3 3 - 3 3 4 - 4 4 4 - 4 4`)},
  race:{bpm:156,sc:YO,vol:1,drum:2,
    mel:[seq(`5 - 7 8 - 7 5 - 8 - 10 8 - 7 5 -  4 - 5 7 - 5 4 - 3 - 4 5 - - 4 -  5 - 7 8 - 7 5 - 8 - 10 12 - 10 8 -  7 - 8 7 - 5 4 - 5 - - 5 - 5 5 -`),
         seq(`10 - - 10 - 8 10 - 12 - 10 - 8 - 7 -  8 - - 8 - 7 8 - 10 - 8 - 7 - 5 -  10 - - 10 - 8 10 - 12 - 13 - 15 - 13 -  12 - 10 - 8 - 7 - 8 - - - 5 7 8 10`)],
    bass:seq(`0 - 0 - 3 - 0 - 0 - 0 - 3 - 4 -  2 - 2 - 4 - 2 - 1 - 1 - 3 - 1 -  0 - 0 - 3 - 0 - 0 - 0 - 3 - 4 -  3 - 3 - 1 - 1 - 0 - 0 - 0 0 3 -`)},
  printer:{bpm:128,sc:YO,vol:1,drum:2,
    mel:[seq(`5 - 5 - 3 - 5 - 5 - 5 - 4 - 5 -  5 - 5 - 3 - 5 - 6 - 5 - 3 - 2 -  5 - 5 - 3 - 5 - 5 - 5 - 4 - 5 -  7 - 7 - 6 - 5 - 3 3 3 - 5 - - -`),
         seq(`10 - - 8 - - 7 - 8 - - - 5 - - -  7 - - 6 - - 5 - 6 - - - 3 - - -  10 - - 8 - - 7 - 8 - 10 - 12 - - -  10 10 - 8 8 - 7 - 5 - 5 - 5 - - -`)],
    bass:seq(`0 0 - 0 0 - 0 - 0 0 - 0 2 - 2 -  3 3 - 3 3 - 3 - 3 3 - 3 1 - 1 -  0 0 - 0 0 - 0 - 0 0 - 0 2 - 2 -  3 3 - 3 2 2 - 2 0 - 0 - 0 - - -`)},
};
const heat=()=>G.run&&!RC&&G.phase==='play'?G.chain>=36?3:G.chain>=18?2:G.chain>=8?1:0:RC&&RC.st==='go'?G.chain>=30?2:G.chain>=12?1:0:0;      // 音楽のもり上がり
const A={
  c:null,hot:0,bd:0,song:null,si:0,nt:0,
  unlock(){
    if(!this.c){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{this.c=new C();this.build();this.warm()}catch{this.c=null;return}}
    if(this.c.state!=='running')this.c.resume?.().catch?.(()=>{});
  },
  build(){
    const c=this.c,sr=c.sampleRate,cp=c.createDynamicsCompressor(),out=c.createGain();out.gain.value=.93;cp.connect(out);out.connect(c.destination);
    for(const[k,v]of[['threshold',-9],['knee',6],['ratio',10],['attack',.002],['release',.14]])cp[k].value=v;      // 音が重なっても、割れないようにおさえる
    this.se=c.createGain();this.se.connect(cp);
    this.lp=c.createBiquadFilter();this.lp.type='lowpass';this.lp.frequency.value=15000;this.lp.connect(cp);
    this.mus=c.createGain();this.mus.connect(this.lp);this.levels();
    const nb=this.nb=c.createBuffer(1,sr,sr),nd=nb.getChannelData(0);for(let i=0;i<sr;i++)nd[i]=Math.random()*2-1;
    this.pl=[-24,-12,0,12].map(b=>{                      // はじいた弦の音(カープラス・ストロング法)
      const f=293.66*2**(b/12),n=floor(sr*1.4),B=c.createBuffer(1,n,sr),d=B.getChannelData(0),N=round(sr/f),z=new Float32Array(N);
      for(let i=0;i<N;i++)z[i]=Math.random()*2-1;
      for(let k=0;k<(b<-12?14:b<0?6:2);k++)for(let i=0;i<N;i++)z[i]=(z[i]+z[(i+1)%N])/2;      // 低い音ほど丸くする
      let m=0,pk=0;for(const v of z)m+=v/N;for(let i=0;i<N;i++){z[i]-=m;pk=max(pk,abs(z[i]))}for(let i=0;i<N;i++)z[i]/=pk;
      for(let i=0,j=0;i<n;i++){const a=z[j],q=z[(j+1)%N];d[i]=a*exp(-i/sr*2.2);z[j]=(a+q)*.4985;j=(j+1)%N}
      return{b,B,f:sr/(N-.5)};                               // f=実際に鳴る高さ(ずれを後で直す)
    });
  },
  levels(){if(!this.c)return;this.se.gain.value=(opt('se')/100)**1.6*1.28;this.mus.gain.value=(opt('mus')/100)**1.6*.48},
  pluck(semi,vol=.5,t=0,bus=this.se,cut=0){
    const c=this.c;if(!c)return;const p=this.pl.reduce((a,b)=>abs(b.b-semi)<abs(a.b-semi)?b:a),s=c.createBufferSource(),g=c.createGain();
    s.buffer=p.B;s.playbackRate.value=293.66*2**(semi/12)/p.f;g.gain.value=vol;t=t||c.currentTime;
    if(cut)g.gain.setTargetAtTime(0,t+cut,.05);
    s.connect(g);g.connect(bus);s.start(t);s.stop(t+(cut?cut+.4:1.4));
  },
  noise(f,dur,vol,{type='bandpass',q=.8,to=0,at=0,t=0,bus=this.se}={}){
    const c=this.c;if(!c)return;t=(t||c.currentTime)+at;const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();
    s.buffer=this.nb;s.loop=true;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);if(to)b.frequency.exponentialRampToValueAtTime(to,t+dur);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
    s.connect(b);b.connect(g);g.connect(bus);s.start(t,Math.random()*.8);s.stop(t+dur+.02);
  },
  tone(f,to,dur,vol,{type='sine',at=0,t=0,bus=this.se}={}){
    const c=this.c;if(!c)return;t=(t||c.currentTime)+at;const o=c.createOscillator(),g=c.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(max(20,to),t+dur);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.02);
  },
  snip(n=1){this.noise(5200,.04,.42);this.noise(8200,.06,.32,{type:'highpass',at:.028});this.tone(2700,2200,.05,.05,{type:'triangle',at:.028});this.pluck(deg(min(n-1,14),YO),.55)},
  whoosh(){this.noise(700,.15,.26,{to:3600,q:1.1})},
  dry(){this.noise(3200,.03,.2,{type:'highpass'})},
  clang(){this.tone(1240,1180,.2,.13,{type:'square'});this.tone(1870,1800,.16,.09,{type:'square'});this.noise(4200,.05,.3)},
  pop(){this.noise(1300,.1,.8);this.tone(430,85,.14,.5)},
  hurt(){this.noise(620,.3,.8,{type:'lowpass'});this.tone(170,48,.34,.6);this.noise(3000,.16,.3,{at:.03})},
  slam(){this.tone(120,34,.42,.9);this.noise(420,.26,.7,{type:'lowpass'})},
  cry(){for(let i=0;i<5;i++)this.tone(R(2500,2700),2300,.07,.05,{type:'sawtooth',at:i*.075});this.noise(4300,.36,.1,{q:5})},
  beam(){this.tone(1900,240,.2,.12,{type:'sawtooth'});this.noise(3600,.18,.3,{to:900,q:1.4})},
  shred(){for(let i=0;i<14;i++)this.tone(R(84,96),70,.07,.18,{type:'sawtooth',at:i*.06});this.noise(1500,.9,.26,{q:.6})},
  jam(){for(let i=0;i<7;i++)this.noise(R(420,900),.08,.7,{at:i*.085,type:'lowpass'});this.tone(96,72,.6,.26,{type:'sawtooth'});this.noise(2600,.5,.2,{q:4})},
  zap(){this.noise(3400,.07,.2,{q:3});this.tone(900,260,.07,.06,{type:'sawtooth'})},
  rustle(v=.2){for(let i=0;i<4;i++)this.noise(R(1800,4200),.05,v*R(.5,1),{at:i*.035})},
  chime(a=[0,2,4,7]){a.forEach((d,i)=>this.pluck(deg(d,YO)+12*0,.5,this.c?this.c.currentTime+i*.075:0))},
  play(id){const s=SONGS[id]||null;if(s===this.song)return;this.song=s;this.si=0;this.nt=this.c?this.c.currentTime+.08:0},
  muffle(on){if(this.lp)this.lp.frequency.setTargetAtTime(on?620:15000,this.c.currentTime,on?.03:.08)},
  tick(){                                                   // 少し先までの音符を並べていく
    const c=this.c,s=this.song;if(!c||!s||c.state!=='running'||!opt('mus'))return;
    if(this.nt<c.currentTime-.05)this.nt=c.currentTime+.04;
    while(this.nt<c.currentTime+.16){
      const i=this.si%64,bar=floor(this.si/64),t=this.nt,m=s.mel[bar%s.mel.length][i],b=s.bass[i],q=i%16,u=this.mus;if(!q)this.hot=heat();const h=s.drum?this.hot:0;if(b!==null)this.bd=b;
      if(m!==null)this.pluck(deg(m,s.sc),.62*s.vol,t,u);
      if(m!==null&&s.drum&&i%8===0)this.pluck(deg(m-3,s.sc),.3,t,u);
      if(b!==null)this.pluck(deg(b,s.sc)-24,.95*s.vol,t,u,.22);
      if(s.drum){
        if(q===0||q===6&&bar%2||q===8||s.drum>1&&(q===3||q===11))this.tone(150,46,.13,.8,{t,bus:u});
        if(q===4||q===12)this.noise(1900,.08,.42,{t,bus:u});
        if(q%4===2||s.drum>1&&q%2)this.noise(8800,.03,.24,{t,bus:u,type:'highpass'});
        if(h&&q%2)this.noise(10400,.016,.13,{t,bus:u,type:'highpass'});if(h&&m!==null&&q%4===0)this.pluck(deg(m+5,s.sc),.16*s.vol,t,u);      // つなぎが続くほど、音がふえる: 細かい刻み → 太鼓と拍子木 → はやい合いの手
        if(h>1&&(q===7||q===10||q===15))this.tone(196,66,.1,.44,{t,bus:u});if(h>1&&q===14)this.noise(2900,.028,.34,{t,bus:u,q:4});
        if(h>2&&q%2===0)this.pluck(deg((this.bd||0)+5+[0,2,4,2,0,2,5,2][q/2],s.sc),.15*s.vol,t,u);
      }
      this.nt+=60/s.bpm/4/(G.run&&MD().fast||1);this.si++;
    }
  }
};
