/* ---------- 13c2. 着がえ ----------
   帽子・マント・めがね。トロフィーのごほうびで、強さは変わらない。
   絵は「頭の方を上」にして描いた紙のシール。マントは、自分の虫だけ、飛ぶとなびく。
   番号は、ランキングと部屋へ送る数字(lookN)になるので、あとから入れかえない・ぬかない。足す時は後ろへ */
const sheen=(c,x,y,a,b,r=0)=>{c.fillStyle='rgba(255,255,255,.34)';c.beginPath();c.ellipse(x,y,a,b,r,0,TAU);c.fill()};
const fillP=(c,col,p)=>{c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()};
const oval=(c,col,x,y,a,b)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill()};
const HATS=[null,
  {id:'hana',n:'花かざり',dr(c){for(let i=0;i<5;i++){const a=i/5*TAU-PI/2;dot(c,5.4+cos(a)*3.5,-3+sin(a)*3.5,3,'#ff8fb1')}dot(c,5.4,-3,2.5,'#ffe14a')}},
  {id:'hachi',n:'はちまき',dr(c){fillP(c,'#f3efe6',[-6,-3,-14,-7.4,-12.6,-3.2]);fillP(c,'#fffdf7',[-6,-1.6,-13.4,1.6,-10.8,3.6]);c.fillStyle='#fffdf7';c.fillRect(-7,-3.8,14,4.6);dot(c,0,-1.5,1.9,'#d2371c')}},
  {id:'mugi',n:'麦わら帽子',dr(c){oval(c,'#d9ab4a',0,0,13,4);oval(c,'#ecc873',0,-.7,13,3.6);c.fillStyle='#f3d78c';c.beginPath();c.moveTo(-7.2,-1);c.bezierCurveTo(-7.4,-12.6,7.4,-12.6,7.2,-1);c.fill();c.fillStyle='#d2371c';c.fillRect(-7.3,-4.6,14.6,3.2);c.strokeStyle='rgba(140,95,20,.45)';c.lineWidth=.6;for(const y of[-6.4,-8.2]){c.beginPath();c.moveTo(-6.4,y);c.lineTo(6.4,y);c.stroke()}}},
  {id:'party',n:'パーティー帽',dr(c){fillP(c,'#5cc4f2',[-6.6,0,6.6,0,0,-17]);c.save();c.beginPath();c.moveTo(-6.6,0);c.lineTo(6.6,0);c.lineTo(0,-17);c.clip();c.strokeStyle='#ffe14a';c.lineWidth=2.4;for(let i=0;i<4;i++){c.beginPath();c.moveTo(-8,-1-i*5);c.lineTo(8,-5-i*5);c.stroke()}c.restore();dot(c,0,-17,3,'#ff6a4a')}},
  {id:'cap',n:'野球帽',dr(c){c.fillStyle='#2b4fa8';c.beginPath();c.arc(0,-.6,8,PI,0);c.fill();oval(c,'#1f3a80',0,.2,9.4,2.7);c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=.6;c.beginPath();c.moveTo(0,-8.6);c.lineTo(0,-1);c.stroke();dot(c,0,-4.4,2.5,'#fffdf7');fillP(c,'#d2371c',[-1.3,-5.9,-1.3,-2.9,1.6,-4.4]);dot(c,0,-8.8,1.1,'#d2371c')}},
  {id:'silk',n:'シルクハット',dr(c){oval(c,'#121116',0,0,11,2.8);fillP(c,'#26252d',[-6.2,-.6,-7,-14,7,-14,6.2,-.6]);oval(c,'#34333d',0,-14,7,1.9);c.fillStyle='#d2371c';c.fillRect(-6.4,-4.4,12.8,2.9);c.fillStyle='rgba(255,255,255,.16)';c.fillRect(-4.9,-13,2,8.4)}},
  {id:'crown',n:'王冠',dr(c){fillP(c,'#ffc62b',[-8,0,-9,-9,-4.3,-4.9,0,-12,4.3,-4.9,9,-9,8,0]);c.fillStyle='#e09a10';c.fillRect(-8,-2.6,16,2.6);for(const[x,y,q]of[[-9,-9.4,'#ff6a4a'],[0,-12.4,'#5cc4f2'],[9,-9.4,'#ff6a4a']])dot(c,x,y,1.7,q);for(const[x,q]of[[-4.4,'#5cc4f2'],[0,'#d2371c'],[4.4,'#5cc4f2']])dot(c,x,-1.3,1,q)}},
  {id:'majo',n:'魔女の帽子',dr(c){oval(c,'#2a1a48',0,0,13.4,3.6);c.fillStyle='#4a2f7d';c.beginPath();c.moveTo(-6.8,-.8);c.quadraticCurveTo(-3,-12,7.4,-17);c.quadraticCurveTo(3.4,-10,6.8,-.8);c.fill();c.fillStyle='#ff8a3c';c.beginPath();c.moveTo(-6.8,-.8);c.lineTo(-5.7,-4);c.lineTo(6,-4);c.lineTo(6.8,-.8);c.fill();c.strokeStyle='#ffe14a';c.lineWidth=1;c.strokeRect(-1.7,-3.7,3.4,2.6)}},
  {id:'kabuto',n:'折り紙のかぶと',dr(c){fillP(c,'#ffcf3a',[-3,-7,-13.4,-16,-7.6,-3.4]);fillP(c,'#ffcf3a',[3,-7,13.4,-16,7.6,-3.4]);fillP(c,'#d2371c',[-10,0,10,0,0,-12.4]);fillP(c,'#a82813',[-10,0,0,0,0,-12.4]);fillP(c,'#ffcf3a',[-10,0,10,0,6.6,-4,-6.6,-4]);fillP(c,'#fff0a6',[-2,-6.4,0,-10.4,2,-6.4,0,-4.8])}},
  {id:'cook',n:'コック帽',dr(c){for(const[x,y,r]of[[-5.4,-8.4,5],[5.4,-8.4,5],[0,-10.6,6]])dot(c,x,y,r,'#fffdf7');c.fillStyle='#fffdf7';c.fillRect(-6.4,-7,12.8,7);c.strokeStyle='rgba(120,110,90,.4)';c.lineWidth=.7;for(const x of[-3,0,3]){c.beginPath();c.moveTo(x,-7.6);c.lineTo(x*.9,-4);c.stroke()}c.fillStyle='#e6dfd0';c.fillRect(-6.4,-3,12.8,3)}},
  {id:'santa',n:'サンタ帽',dr(c){c.fillStyle='#d2371c';c.beginPath();c.moveTo(-7.2,-1);c.bezierCurveTo(-6,-13,3,-17,11,-8.6);c.bezierCurveTo(7,-9.6,6.6,-6,7.2,-1);c.fill();c.fillStyle='rgba(0,0,0,.14)';c.beginPath();c.moveTo(7.2,-1);c.bezierCurveTo(6.4,-6,7,-9.6,11,-8.6);c.bezierCurveTo(6,-12,3,-8,3.4,-1);c.fill();dot(c,11.6,-7.6,3,'#fffdf7');c.fillStyle='#fffdf7';c.beginPath();c.roundRect?.(-8.6,-3,17.2,4.6,2.3);c.fill()}},
  {id:'kagami',n:'かがみもち',dr(c){fillP(c,'#d2371c',[-11,.6,0,-3,11,.6,0,4]);oval(c,'#e9e2d2',0,-2.4,9.6,4.3);oval(c,'#fffdf7',0,-3.1,9.6,4.1);oval(c,'#e9e2d2',0,-8,6.8,3.4);oval(c,'#fffdf7',0,-8.6,6.8,3.2);dot(c,0,-13,3.5,'#ff9a2e');fillP(c,'#3d9a4a',[0,-16,5,-18.4,4,-15]);sheen(c,-1.2,-14,1.1,.7)}},
  {id:'wakka',n:'天使のわ',dr(c){c.lineWidth=2.8;c.strokeStyle='#e6a80f';c.beginPath();c.ellipse(0,-8.4,8,2.9,0,0,TAU);c.stroke();c.lineWidth=1.4;c.strokeStyle='#fff3a8';c.beginPath();c.ellipse(0,-8.7,8,2.8,0,0,TAU);c.stroke()}},
  {id:'met',n:'レーサーのヘルメット',dr(c){c.fillStyle='#d2371c';c.beginPath();c.arc(0,0,9.4,PI,0);c.lineTo(9.4,1.6);c.lineTo(-9.4,1.6);c.fill();c.fillStyle='#fffdf7';c.fillRect(-1.8,-9.3,3.6,8);c.fillStyle='#17161a';c.beginPath();c.roundRect?.(-8,-3.6,16,4.4,2);c.fill();c.fillStyle='#5cc4f2';c.fillRect(-6.4,-2.8,5,1.5)}},
  {id:'enpi',n:'耳のえんぴつ',dr(c){c.save();c.translate(5,-3);c.rotate(.62);c.fillStyle='#ffb81c';c.fillRect(-1.9,-9,3.8,15);c.fillStyle='#e09a10';c.fillRect(.6,-9,1.3,15);c.fillStyle='#ff8fb1';c.fillRect(-1.9,6,3.8,3);c.fillStyle='#c9ced6';c.fillRect(-1.9,4.8,3.8,1.6);fillP(c,'#f3dcb4',[-1.9,-9,1.9,-9,0,-14]);fillP(c,'#17161a',[-.8,-11.9,.8,-11.9,0,-14]);c.restore()}},
  {id:'hako',n:'段ボールの箱',dr(c){fillP(c,'#a87a44',[-9,-9,-13,-12,-4,-13,0,-9.6]);fillP(c,'#b98a52',[9,-9,13,-12,4,-13,0,-9.6]);c.fillStyle='#d0a468';c.fillRect(-9,-9.6,18,11);c.fillStyle='rgba(255,240,205,.75)';c.fillRect(-1.8,-9.6,3.6,11);c.strokeStyle='rgba(90,55,15,.5)';c.lineWidth=.7;c.strokeRect(-9,-9.6,18,11)}},
];
/* a=表 b=ふち・うら p=もよう(1つの節ごとに呼ばれる。w=そこの幅の半分 i=何番目 l=節の長さ) */
const CAPES=[null,
  {id:'aka',n:'赤いマント',a:'#d2371c',b:'#8c1f10'},
  {id:'kuro',n:'黒いマント',a:'#24222b',b:'#c1272d',p(c,w){c.fillStyle='#c1272d';for(const s of[-1,1])c.fillRect(-3,s*w-(s>0?1.5:0),6,1.5)}},
  {id:'kara',n:'からくさのふろしき',a:'#1f7a45',b:'#0f4a28',p(c,w,i){c.strokeStyle='#d8f0d0';c.lineWidth=.8;for(const s of i%2?[-.5,.5]:[0]){c.beginPath();c.arc(0,s*w,1.7,0,PI*1.5);c.stroke();c.beginPath();c.arc(1.7,s*w,.8,PI,PI*2.4);c.stroke()}}},
  {id:'hoshi',n:'星空のマント',a:'#22307a',b:'#0f1740',p(c,w,i){for(const[x,y,r]of[[-1,.6,.9],[1.4,-.55,1.2],[0,.05,.6]])dot(c,x,(i%2?-y:y)*w,r,'#ffe58a')}},
  {id:'shin',n:'新聞紙のマント',a:'#e9e3d4',b:'#a39b88',p(c,w,i){c.fillStyle='#6d675c';if(i===1){c.fillRect(-1.6,-w*.62,2.6,w*1.24);return}for(const y of[-.62,-.2,.22,.62])c.fillRect(-1.9,y*w-.5,3.8,.7)}},
  {id:'saku',n:'さくらのマント',a:'#ffc3d6',b:'#e0799b',p(c,w,i){for(const[x,y]of i%2?[[0,-.5],[1,.45]]:[[-.4,.05]])for(let k=0;k<5;k++){const a=k/5*TAU+i;dot(c,x+cos(a)*1.1,y*w+sin(a)*1.1,.95,'#ff7fa6')}}},
  {id:'niji',n:'にじのマント',a:'#ff6a4a',b:'#ffffff',p(c,w,i,l){const q=['#ff6a4a','#ffb81c','#ffe14a','#7ccf5a','#5cc4f2','#a78bf0'];q.forEach((k,j)=>{c.fillStyle=k;c.fillRect(-l*.62,-w+j*w/3,l*1.24,w/3+.2)})}},
  {id:'kin',n:'金のマント',a:'#ffc62b',b:'#b87a08',p(c,w,i){c.fillStyle='rgba(255,255,255,.55)';c.save();c.rotate(.5);c.fillRect(-.8+(i%2),-w*.7,1.2,w*1.2);c.restore()}},
];
const FACES=[null,
  {id:'maru',n:'丸めがね',dr(c){for(const s of[-1,1]){oval(c,'rgba(255,255,255,.55)',s*3.6,1.2,3,3);c.strokeStyle='#17161a';c.lineWidth=1.2;c.beginPath();c.arc(s*3.6,1.2,3,0,TAU);c.stroke();dot(c,s*3.6,1.2,1.1,'#17161a')}c.beginPath();c.moveTo(-.8,.8);c.lineTo(.8,.8);c.stroke()}},
  {id:'san',n:'サングラス',dr(c){for(const s of[-1,1]){c.fillStyle='#17161a';c.beginPath();c.moveTo(s*.4,-1.2);c.lineTo(s*7.4,-1.6);c.quadraticCurveTo(s*7.2,4.6,s*3.8,4.4);c.quadraticCurveTo(s*1,4.2,s*.4,-1.2);c.fill();fillP(c,'rgba(255,255,255,.5)',[s*2,-.4,s*3.6,-.5,s*2.8,2.4,s*1.8,1.6])}c.fillStyle='#17161a';c.fillRect(-1,-1.3,2,1.2)}},
  {id:'star',n:'星のめがね',dr(c){for(const s of[-1,1]){const p=[];for(let k=0;k<10;k++){const r=k%2?2:4.5,a=k*PI/5-PI/2;p.push(s*3.9+cos(a)*r,1.4+sin(a)*r)}fillP(c,'#ffd23c',p);dot(c,s*3.9,1.5,1.7,'#ff5a8a')}}},
  {id:'gog',n:'ゴーグル',dr(c){c.fillStyle='#4a2f1c';c.fillRect(-8.6,-.8,17.2,3.4);for(const s of[-1,1]){dot(c,s*3.8,1,3.9,'#c98a1c');dot(c,s*3.8,1,2.7,'#8fd8ff');sheen(c,s*3.8-.8,.1,1,.7,-.5)}}},
];
/* 白いふち(シールの切り口)を付けて描く */
function sticker(c,w,h,dr,edge){
  if(!edge){dr(c);return}const z=3,mk=()=>{const o=document.createElement('canvas');o.width=w*2*z;o.height=h*2*z;return o},o=mk(),g=o.getContext('2d'),q=mk(),k=q.getContext('2d');g.translate(w*z,h*z);g.scale(z,z);dr(g);
  k.drawImage(o,0,0);k.globalCompositeOperation='source-in';k.fillStyle=edge;k.fillRect(0,0,q.width,q.height);for(let i=0;i<14;i++){const a=i/14*TAU;c.drawImage(q,-w+cos(a)*1.9,-h+sin(a)*1.9,w*2,h*2)}c.drawImage(o,-w,-h,w*2,h*2);
}
/* 頭にのせる物。頭のいちばん前が(0,0)、前が上 */
function drawWear(c,b,edge){
  const w=b.wear;if(!w)return;const on=(x,o)=>{if(!o)return;c.save();c.translate(x,0);c.rotate(PI/2);sticker(c,17,21,o.dr,edge);c.restore()};on(16.4,FACES[w.f]);on(17.2,HATS[w.h]);
}
/* マント。p=首から先への点の列(虫の向きの座標でも、台の座標でもよい) k=大きさ */
function drawCape(c,o,p,k,edge){
  const n=p.length,L=[],R_=[],W_=i=>lerp(4.8,10.8,(i/(n-1))**.8)*k;
  for(let i=0;i<n;i++){const a=p[max(0,i-1)],b=p[min(n-1,i+1)],l=hypot(b.x-a.x,b.y-a.y)||1,x=-(b.y-a.y)/l*W_(i),y=(b.x-a.x)/l*W_(i);L.push([p[i].x+x,p[i].y+y]);R_.push([p[i].x-x,p[i].y-y])}
  const path=()=>{c.beginPath();c.moveTo(...L[0]);for(let i=1;i<n;i++){const[a,b]=L[i-1],[x,y]=L[i];c.quadraticCurveTo(a,b,(a+x)/2,(b+y)/2)}c.lineTo(...L[n-1]);const e=p[n-1],q=p[n-2];c.quadraticCurveTo(e.x+(e.x-q.x)*.5,e.y+(e.y-q.y)*.5,...R_[n-1]);for(let i=n-2;i>=0;i--){const[a,b]=R_[i+1],[x,y]=R_[i];c.quadraticCurveTo(a,b,(a+x)/2,(b+y)/2)}c.lineTo(...R_[0]);c.closePath()};
  c.save();c.lineJoin='round';if(edge){path();c.strokeStyle=edge;c.lineWidth=3.6*k;c.stroke()}path();c.fillStyle=o.a;c.fill();
  if(o.p){c.clip();for(let i=0;i<n-1;i++){const a=p[i],b=p[i+1],l=hypot(b.x-a.x,b.y-a.y);c.save();c.translate((a.x+b.x)/2,(a.y+b.y)/2);c.rotate(atan2(b.y-a.y,b.x-a.x));c.scale(k,k);o.p(c,(W_(i)+W_(i+1))/2/k,i,l/k);c.restore()}}
  c.strokeStyle='rgba(0,0,0,.16)';c.lineWidth=1.1*k;for(const s of[-.42,.4]){c.beginPath();for(let i=1;i<n;i++){const x=lerp(p[i].x,(s<0?L:R_)[i][0],abs(s)),y=lerp(p[i].y,(s<0?L:R_)[i][1],abs(s));i>1?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}c.restore();
  c.save();path();c.strokeStyle=o.b;c.lineWidth=.9*k;c.stroke();c.restore();for(const q of[L[0],R_[0]])dot(c,q[0],q[1],1.5*k,'#ffd23c');
}
const capeRest=(t=0)=>Array.from({length:6},(_,i)=>({x:5.4-i*5.5,y:sin(i*.9+t)*i*.32}));
/* 飛ぶと、なびく。根もとから順に、少し遅れてついてくる(触角と同じ考え) */
function updCape(dt){
  const w=P.bug.wear;if(!w?.m){P.cape=null;return}const k=BUGK*(P.bug.big||1),c=cos(P.rot),s=sin(P.rot),fast=P.st==='dash',L=5.5*k*(fast?1.5:1);
  if(!P.cape||P.cape.length!==6)P.cape=Array.from({length:6},(_,i)=>({x:P.x+c*(5.4-i*5.5)*k,y:P.y+s*(5.4-i*5.5)*k}));const q=P.cape;q[0].x=P.x+c*5.4*k;q[0].y=P.y+s*5.4*k;
  for(let i=1;i<6;i++){const a=P.rot+PI+sin(G.clock*(fast?26:3.2)-i*(fast?1.5:.9))*(fast?.3:.09)*(i/5),b=q[i-1],e=q[i],u=damp(34-i*4.4,dt);e.x+=(b.x+cos(a)*L-e.x)*u;e.y+=(b.y+sin(a)*L-e.y)*u;const d=hypot(e.x-b.x,e.y-b.y)||1,m=clamp(d,L*.8,L*1.5);e.x=b.x+(e.x-b.x)/d*m;e.y=b.y+(e.y-b.y)/d*m}
}
/* いまの服。w={h:帽子 m:マント f:めがね} */
const WKIND=[['h','帽子',HATS],['m','マント',CAPES],['f','めがね',FACES]];
const wearNow=()=>{const w=META.wear||{},o={h:0,m:0,f:0};for(const[k,,l]of WKIND)if(l[w[k]|0]&&hasWear(k,w[k]|0))o[k]=w[k]|0;return o.h||o.m||o.f?o:null};
const attire=(b,w)=>w&&(w.h||w.m||w.f)?{...b,wear:w,look:(b.look||b.id)+`~${w.h}.${w.m}.${w.f}`}:b;
/* 見た目を1つの数にする: 色 + 帽子×10 + マント×1000 + めがね×100000。部屋とランキングへ送る */
const lookN=(id=myBug().id)=>{const w=wearNow()||{h:0,m:0,f:0};return skinI(id)+w.h*10+w.m*1000+w.f*100000};
const lookOf=(id,n)=>{n=floor(+n||0);const b=bugOf(id),k=n%10,w={h:floor(n/10)%100,m:floor(n/1000)%100,f:floor(n/100000)%100};if(!HATS[w.h])w.h=0;if(!CAPES[w.m])w.m=0;if(!FACES[w.f])w.f=0;return attire(SKINS[k]&&k?dress(b,k,null):b,w)};
