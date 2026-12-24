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
/* 書体: @fontsource があれば、それを使う(ネットにつながない)。無ければ、端末の書体で調べる */
const FD=exports.FD=path.join(__dirname,'node_modules/@fontsource');
exports.css=!fs.existsSync(FD)?'':[['dela-gothic-one',['index.css']],['yusei-magic',['index.css']],['zen-kaku-gothic-new',['500.css','700.css','900.css']]].map(([d,l])=>l.map(f=>fs.readFileSync(path.join(FD,d,f),'utf8').replace(/url\(\.\/files\//g,`url(https://fonts.gstatic.com/${d}/files/`)).join('')).join('');
/* 「手に入れた!」の紙は、出たらすぐとじる。その紙を見る検査だけ newContext({got:true}) */
const noGot=()=>addEventListener('DOMContentLoaded',()=>{const e=document.querySelector('#gotS');if(e)new MutationObserver(()=>{if(!e.hidden)document.querySelector('#gotX').click()}).observe(e,{attributes:true,attributeFilter:['hidden']})});
let P;Object.defineProperty(exports,'pw',{get(){if(P)return P;const p=mod('playwright'),l=p.chromium.launch.bind(p.chromium);
  p.chromium.launch=async o=>{const b=await l(o),n=b.newContext.bind(b);b.newContext=async(q={})=>{const{got,...r}=q,c=await n(r);if(!got)await c.addInitScript(noGot);return c};return b};return P=p}});
