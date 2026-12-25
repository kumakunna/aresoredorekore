// 検査の道具の場所。Playwright と Chrome が要る。
//   Playwright が見つからない時は、npm i --no-save playwright か、NODE_PATH で場所を教える。Chrome は CHROME、写真の置き場は SHOTS
const fs=require('fs'),path=require('path'),os=require('os');
const mod=n=>{try{return require(n)}catch(e){throw new Error(`${n} が見つからない。npm i --no-save ${n} で入れるか、NODE_PATH で場所を教えてね (${e.code||e.message})`)}};
const up=path.join(__dirname,'../../..');                    // src/kamikiri/test から見た、あつまれのいちばん上
exports.mod=mod;
exports.CHROME=process.env.CHROME||'/usr/bin/google-chrome';
exports.ROOT=process.env.ROOT||up;
exports.SRV=[path.join(__dirname,'../server'),exports.ROOT].find(d=>fs.existsSync(path.join(d,'kamikiri-room.js')));       // 部屋とランキングの場所
exports.PAGE=[path.join(__dirname,'../index.html'),path.join(up,'public/kamikiri/index.html')].find(f=>fs.existsSync(f));     // 調べる画面
exports.SHOT=(process.env.SHOTS||path.join(os.tmpdir(),'kamikiri'))+'/';fs.mkdirSync(exports.SHOT,{recursive:true});
/* TU=1 … 部屋を作る検査。どの端末も、べつべつの人としてログインしていることにする(vsdev.js が読む cookie) */
/* 「手に入れた!」の紙は、出たらすぐとじる。その紙を見る検査だけ newContext({got:true}) */
const noGot=()=>addEventListener('DOMContentLoaded',()=>{const e=document.querySelector('#gotS');if(e)new MutationObserver(()=>{if(!e.hidden)document.querySelector('#gotX').click()}).observe(e,{attributes:true,attributeFilter:['hidden']})});
/* WK=1 … Chrome のかわりに WebKit(iPhone の Safari と同じ種類)で調べる。入れ方: npx playwright install webkit。指の動きを CDP で送る検査(title・input など)は、WebKit では回せない */
const WK=exports.WK=!!process.env.WK;
let P;Object.defineProperty(exports,'pw',{get(){if(P)return P;const p=mod('playwright'),q=WK?p.webkit:p.chromium,l=q.launch.bind(q);
  p.chromium.launch=async o=>{const b=await l(WK?{}:o),n=b.newContext.bind(b);b.newContext=async(q={})=>{const{got,...r}=q,c=await n(r);if(!got)await c.addInitScript(noGot);if(process.env.TU)await c.addCookies([{name:'tu',value:String(1000+Math.floor(Math.random()*9e5)),url:process.env.U||'http://127.0.0.1:4391'}]);return c};return b};return P=p}});
