/* ---------- 14b. レース ----------
   前へ前へと飛んで、ゴールテープを切るまでのタイムを競う。画面は虫について流れる。
   コースの中の場所は (d, u)。d=スタートからの距離、u=横の位置(0〜1)。横長の画面では右へ、たて長では上へ進む。
   マットの横はばは、どの画面でも同じ(430)。だから、スマホとPCで同じコースを走れる */
const RMAT=(bg,ln,hue,deco)=>({bg,ln,hue,tile:1,paint(c,w,h,s,ox,oy,W,H){
  const wide=W>H,L=wide?w:h,n=5*max(1,round(L/(120*s))),g=L/n,A=wide?oy:ox,B=(wide?H:W)*s;c.fillStyle='rgba(0,0,0,.2)';wide?(c.fillRect(0,0,w,oy),c.fillRect(0,oy+B,w,h)):(c.fillRect(0,0,ox,h),c.fillRect(ox+B,0,w,h));
  deco?.(c,w,h,s,A,B,wide,L,n,g);c.fillStyle=ln;const f=(p,q,a,b)=>wide?c.fillRect(p,q,a,b):c.fillRect(q,p,b,a);
  for(let i=0;i<n;i++){c.globalAlpha=i%5?.13:.32;f(i*g,A,max(1,s*.7),B)}for(let y=0;y<=B/s;y+=24){c.globalAlpha=y%120?.13:.3;f(0,A+y*s,L,max(1,s*.7))}
  c.globalAlpha=.8;f(0,A-s,L,s*2.2);f(0,A+B-s,L,s*2.2);c.globalAlpha=.1;const m=n/5,k=L/m;for(let i=0;i<m;i++){const x=(i+.5)*k,y=A+B/2,z=B*.16;c.beginPath();const P_=(a,b)=>wide?c.lineTo(x+a,y+b):c.lineTo(y+b,L-x-a);P_(z*.7,0);P_(-z*.3,-z);P_(-z*.75,-z);P_(z*.25,0);P_(-z*.75,z);P_(-z*.3,z);c.fill()}c.globalAlpha=1}});
const COURSE=[
  {n:'日替わり',s:'きょうだけのコース',c:'#ff9fbd',len:16000,w:{line:3,zig:3,arc:2,cut:3,ball:2,wall:2,nori:2,hall:1,shuri:1,plane:1},m:RMAT('#7a1f33','#f2b8b0',MATS[2].hue)},
  {n:'工作室',s:'まっすぐ、のびのび',c:'#b7dc3c',len:14000,w:{line:4,zig:3,arc:3,cut:2,ball:2,wall:1},m:RMAT('#17695a','#a5e0cb',MATS[0].hue),md:[20,28,42]},
  {n:'事務所',s:'のりと定規に注意',c:'#8fd8ff',len:18000,w:{line:3,zig:2,arc:1,cut:2,nori:4,wall:3,hall:2,plane:2},md:[30,44,68],
    m:RMAT('#3f4a55','#c6d2dc',['#19a7dc','#ff7a5c','#f5c400','#fffdf7','#7cc75a'],(c,w,h,s,A,B,wide,L,n,g)=>{const z=g*2.5;for(let i=0;i<n/2.5;i++)for(let j=-1;j*z<B+z;j++)if((i+j)%2){c.fillStyle='rgba(255,255,255,.045)';wide?c.fillRect(i*z,A+j*z,z,z):c.fillRect(A+j*z,i*z,z,z)}})},
  {n:'夜まつり',s:'手裏剣が飛びかう',c:'#a78bf0',i:'#fff',len:22000,w:{line:2,zig:3,arc:2,cut:3,ball:2,nori:2,wall:3,hall:2,shuri:4,plane:2},md:[36,52,78],
    m:RMAT('#2a1c46','#c9b3f5',['#ff6a4a','#ffd23c','#7fe0d0','#ff9fd0','#9fc4ff'],(c,w,h,s,A,B,wide,L)=>{const r=rng(3);for(let i=0;i<160;i++){c.globalAlpha=.15+r()*.5;c.fillStyle='#fff';const q=(.6+r()*1.5)*s;c.fillRect(r()*w,r()*h,q,q)}c.globalAlpha=1;for(let i=0;i<4;i++){const x=(i+.5)*L/4,y=A+B*(i%2?.12:.88),g=c.createRadialGradient(wide?x:y,wide?y:x,2,wide?x:y,wide?y:x,90*s);g.addColorStop(0,'rgba(255,150,60,.34)');g.addColorStop(1,'rgba(255,150,60,0)');c.fillStyle=g;c.fillRect(0,0,w,h)}})},
  {n:'製紙工場',s:'ベルトに乗って進もう',c:'#ffb35c',len:20000,w:{belt:6,line:3,zig:1,arc:1,cut:2,ball:2,wall:2,hall:1},md:[40,57,86],
    m:RMAT('#5c3a21','#f0c79a',['#ff6a4a','#fffdf7','#ffd23c','#7fd4ff','#b7dc3c'],(c,w,h,s,A,B,wide,L,n,g)=>{const z=g*5,f=(p,q,a,b)=>wide?c.fillRect(p,A+q,a,b):c.fillRect(A+q,p,b,a);for(let i=0;i<n/5;i++){c.fillStyle=i%2?'rgba(255,255,255,.035)':'rgba(0,0,0,.07)';f(i*z,0,z,B);c.fillStyle='rgba(0,0,0,.3)';for(const q of[.03,.97])f(i*z+z*.5-3*s,B*q-3*s,6*s,6*s)}})},
  {n:'高速道路',s:'切り取り線が、ずっと続く',c:'#5cc4f2',len:32000,w:{cut:9,line:2,arc:1,plane:2,shuri:1,ball:1},md:[41,58,88],
    m:RMAT('#26323b','#8fa6b5',['#ffd23c','#ff5a3c','#fffdf7','#7fd4ff','#b7dc3c'],(c,w,h,s,A,B,wide,L,n,g)=>{const f=(p,q,a,b)=>wide?c.fillRect(p,A+q,a,b):c.fillRect(A+q,p,b,a),k=L/round(L/(150*s));c.fillStyle='rgba(255,255,255,.2)';for(let p=0;p<L-1;p+=k)for(const q of[1/3,2/3])f(p+k*.25,B*q-2*s,k*.5,4*s);c.fillStyle='rgba(255,210,60,.5)';f(0,5*s,L,3*s);f(0,B-8*s,L,3*s)})},
];
const RIDS=COURSE.map((_,i)=>i).slice(1);                   // 日替わり(0)のほかのコース
MODES.race={n:'レース',d:'紙を切りながら前へ飛び、ゴールテープを切る。いちばん速かった時の自分と競走',hp:0,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,hide:1};
const clock2=t=>`${floor(t/60)}:${(floor(t%60*100)/100).toFixed(2).padStart(5,'0')}`;
let RC=null;
const START=90, wideR=()=>W>H, ahead=()=>wideR()?W:H, fwd=()=>wideR()?0:-PI/2;
const rx=(d,u)=>wideR()?[START+d-RC.D,u*H]:[u*W,H-START-(d-RC.D)];
const myD=()=>wideR()?P.x-START+RC.D:H-START-P.y+RC.D, myU=()=>wideR()?P.y/H:P.x/W;

/* コースを作る。種(seed)が同じなら、だれが走っても同じ */
function makeCourse(id,seed){
  const C=COURSE[id],r=rng(seed),o=[],put=(k,d,u,x={})=>o.push({k,d,u:clamp(u,.06,.94),...x}),U=430,pool=Object.entries(C.w).flatMap(([k,n])=>Array(n).fill(k));let d=190,last='',u0=.5;
  const T={
    line(){const n=5+floor(r()*3),a=(r()-.5)*.5;for(let i=0;i<n;i++)put('sq',d+i*46,u0+a*i/n+sin(i*.9)*.03);u0=clamp(u0+a,.2,.8);return n*46+80},
    zig(){const s=r()<.5?1:-1;for(let k=0;k<3;k++)for(let i=0;i<4;i++)put('sq',d+k*178+i*40,.5+(k%2?-1:1)*s*(-.3+i*.2));u0=.5;return 560},
    arc(){const s=r()<.5?1:-1;for(let i=0;i<8;i++)put('sq',d+i*44,.5+s*sin(i/7*PI)*.34);return 420},
    cut(){const a=(r()-.5)*.7,u=clamp(u0,.3,.7);put('sq',d,u);put('sq',d+44,u);const m=d+170;put('cut',m,u+sin(a)*.0,{a,len:150});const v=u+sin(a)*150/U*1.6;for(let i=0;i<4;i++)put('sq',m+150+i*62,v+sin(a)*i*.06);u0=clamp(v,.2,.8);return 560},
    ball(){const u=.3+r()*.4;put('ball',d+90,u);for(let i=0;i<7;i++){const b=i/7*TAU;put('sq',d+90+cos(b)*62,u+sin(b)*62/U)}return 270},
    wall(){let s=r()<.5?1:-1;for(let k=0;k<2;k++){const g=.5+s*(.16+r()*.12),q=.17,z=d+60+k*230;put('wall',z,.5,{d1:z+17,a0:0,a1:g-q});put('wall',z,.5,{d1:z+17,a0:g+q,a1:1});for(let i=0;i<4;i++)put('sq',z-80+i*48,g);u0=g;s=-s}return 470},
    hall(){const g=.3+r()*.4,q=.15,l=260;put('wall',d+40,.5,{d1:d+40+l,a0:g-q-.035,a1:g-q});put('wall',d+40,.5,{d1:d+40+l,a0:g+q,a1:g+q+.035});for(let i=0;i<6;i++)put('sq',d+50+i*50,g+(i%2?-.05:.05));for(let i=0;i<3;i++)put('sq',d+90+i*90,g>.5?g-.38:g+.38);u0=g;return l+110},
    nori(){const p=[];for(let i=0;i<6;i++){const a=d+30+r()*330,b=.1+r()*.8,z=28+r()*16;if(p.some(q=>hypot(q[0]-a,(q[1]-b)*U)<q[2]+z+34))continue;p.push([a,b,z]);put('nori',a,b,{r:z})}for(let i=0;i<9;i++){const a=d+r()*380,b=.1+r()*.8;if(!p.some(q=>hypot(q[0]-a,(q[1]-b)*U)<q[2]+22))put('sq',a,b)}return 430},
    shuri(){const n=2+floor(r()*2);for(let i=0;i<n;i++)put('shuri',d+70+i*120,.2+r()*.6,{v:(r()<.5?-1:1)*(120+r()*70)});for(let i=0;i<n*3;i++)put('sq',d+20+i*44,.5+sin(i*1.1)*.16);return n*120+90},
    belt(){const s=r()<.5?1:-1,g=.5+s*.25,l=420;put('belt',d+20,g,{d1:d+20+l,hu:.19,v:330});put('belt',d+20,1-g,{d1:d+20+l,hu:.19,v:-210});for(let i=0;i<5;i++)put('sq',d+50+i*88,g+(i%2?-.05:.05));for(let i=0;i<3;i++)put('sq',d+90+i*120,1-g);u0=g;return l+70},
    plane(){const u=.15+r()*.7;put('plane',d+420,u,{v:250});for(let i=0;i<6;i++)put('sq',d+i*52,u>.5?u-.32+i*.02:u+.32-i*.02);return 360},
  };
  while(d<C.len-420){let k;do k=pool[floor(r()*pool.length)];while(k===last&&r()<.8);last=k;d+=T[k]()}
  for(let i=0;i<5;i++)put('sq',C.len-300+i*48,.5);return o.sort((a,b)=>a.d-b.d);
}

function startRace(id,o={}){
  Q=[];PC=[];LAND=[];CUTS=[];show(null);cancelAim();Object.assign(G,{run:false,mode:'race',course:id,mat:COURSE[id].m,go:false,scene:'title'});document.documentElement.style.setProperty('--mat',G.mat.bg);
  RC={id,day:today(),name:o.vs&&!id?'おまかせ':COURSE[id].n,D:0,t:0,st:'ready',w:o.vs?max(.02,o.w||0):3.3,n:9,o:makeCourse(id,o.seed??(id?id*7919:today()^0x3c3c)),i:0,lv:[],boost:0,rec:[],pd:0,cp:0,len:COURSE[id].len,vs:!!o.vs,foe:{},gh:null,mul(){return(1+min(G.chain,20)*.012)*(RC.boost>0?1.5:1)}};
  layout();const[x,y]=rx(0,.5);P.x=x;P.y=y;newRun({mode:'race',seed:7});
}
function raceBegin(){
  delete hudWas.rcOn;delete hudWas.marks;$('#marks').innerHTML='';
  G.dir=null;G.wave=0;G.phase='play';G.spd=1;G.ply=0;recalc();Object.assign(P,{rot:fwd(),look:fwd(),feel:null,safe:0,stun:0});A.play('race');A.muffle(false);
  if(!RC.vs){const g=RK.gh?.id===RC.id?RK.gh:store.get('gh'+RC.id,null);if(g?.r?.length&&(RC.id||g===RK.gh||g.k===RC.day))RC.gh=g;if(!RC.gh)tip('race','紙を切ると、飛べる回数がもどる。紙をつなぐほど、遠くまで飛べる')}
}
/* 画面を s だけ先へ送る。出ている物は、ぜんぶいっしょに動かす */
function raceShift(s){
  const dx=wideR()?-s:0,dy=wideR()?0:s,seen=new Set(),mv=q=>{if(!q||seen.has(q))return;seen.add(q);q.x+=dx;q.y+=dy},sg=l=>{for(const q of l||[])if(!seen.has(q)){seen.add(q);q.x1+=dx;q.x2+=dx;q.y1+=dy;q.y2+=dy}};RC.D+=s;
  for(const l of[E,PC,BL,RG,TX,PT])for(const o of l)mv(o);for(const e of E)if(e.mark){e.mark.px+=dx;e.mark.py+=dy}
  for(const f of FX){if(f.segs)sg(f.segs);else if(f.x!==undefined)mv(f)}mv(P);if(P.dash)sg(P.dash.segs);if(P.feel)for(const f of P.feel)for(const q of f)mv(q);if(P.buf?.tx!==undefined){P.buf.tx+=dx;P.buf.ty+=dy}
}
const RTIP={cut:'黄色い切り取り線にそって飛ぶと、しばらく遠くまで飛べる',nori:'のりの上に止まると、少しの間うごけない',wall:'定規は切れない。すき間を通りぬけよう',ball:'紙風船を切ると、まわりの紙もまとめて切れる',belt:'矢印のベルトに止まると、その向きへ運ばれる'};      // はじめて出た時だけの、ひとこと
const raceMarks=()=>{const l=RC.vs?(VS.room?.players||[]).filter(p=>p.playing&&p.id!==VS.me&&p.alive!==false).map(p=>[p.ms?1:(p.d||0)/RC.len,vsCol(p.id)]):RC.gh&&RC.st!=='ready'?[[ghostAt(RC.gh,RC.t)[0]/RC.len,'#7ddcff']]:[];return l.map(([x,c])=>`<u style="left:${(clamp(x,0,1)*100).toFixed(1)}%;--c:${c}"></u>`).join('')};      // 進みぐあいの線の上に出す、相手や分身の印
const RPUT={
  sq:(o,x,y)=>spawn('sq',x,y,{now:true,strand:true,plain:true,harm:false}),
  ball:(o,x,y)=>spawn('balloon',x,y,{now:true,strand:true,harm:false}),
  shuri:(o,x,y)=>{const e=spawn('shuriken',x,y,{now:true,strand:true,r:22});e.rc=(e,dt)=>{e.rot+=9*dt;const k=wideR()?'y':'x',m=wideR()?H:W;e[k]+=o.v*dt;if(e[k]<24&&o.v<0||e[k]>m-24&&o.v>0)o.v*=-1}},
  plane:(o,x,y)=>{const e=spawn('plane',x,y,{now:true,strand:true,r:24});e.rot=fwd()+PI;e.rc=(e,dt)=>{e.x-=cos(fwd())*o.v*dt;e.y-=sin(fwd())*o.v*dt}},
};
const wallBox=(o,m=0)=>{const[a,b]=rx(o.d,o.a0),[c,d]=rx(o.d1,o.a1);return[min(a,c)-m,min(b,d)-m,max(a,c)+m,max(b,d)+m]};
function raceWalls(segs){                                    // 定規の壁にぶつかる所で、道すじを止める
  for(let i=0;i<segs.length;i++){const s=segs[i];let best=1e9;
    for(const o of RC.lv){if(o.k!=='wall')continue;const[x0,y0,x1,y1]=wallBox(o,12);let t0=-1e9,t1=1e9,ok=true;for(const[p,v,a,b]of[[s.x1,s.dx,x0,x1],[s.y1,s.dy,y0,y1]]){if(abs(v)<1e-6){if(p<=a||p>=b){ok=false;break}continue}let q=(a-p)/v,w=(b-p)/v;if(q>w)[q,w]=[w,q];t0=max(t0,q);t1=min(t1,w)}
      if(ok&&t0<t1&&t0>-.5&&t0<s.len)best=min(best,max(0,t0-1.5))}
    if(best<s.len){s.len=best;s.x2=s.x1+s.dx*best;s.y2=s.y1+s.dy*best;segs.length=best>.5?i+1:i;segs.bump=true;break}}
  return segs;
}
function raceLand(d){                                        // 飛び終わった時: のり・切り取り線・壁
  if(d.segs.bump){A.clang();bump(4);say(P.x,P.y-30,'ゴツン',15,{life:.6});P.stun=max(P.stun||0,.16)}
  for(const o of RC.lv){
    if(o.k==='nori'){const[x,y]=rx(o.d,o.u);if(hypot(P.x-x,P.y-y)<o.r+3){P.stun=.75;A.noise(420,.2,.6,{type:'lowpass'});say(P.x,P.y-32,'ベタッ',19,{c:'#fff6d8',life:.8})}}
    else if(o.k==='cut'&&!o.used){const[x,y]=rx(o.d,o.u),a=fwd()+(wideR()?1:-1)*0+o.a*(wideR()?1:1);
      for(const s of d.segs){if(abs(angDiff(atan2(s.dy,s.dx),a))>.4)continue;const t=(x-s.x1)*s.dx+(y-s.y1)*s.dy,q=abs((y-s.y1)*s.dx-(x-s.x1)*s.dy),lo=max(0,t-o.len/2),hi=min(s.len,t+o.len/2);if(q<30&&hi-lo>o.len*.5){o.used=G.clock;RC.boost=3;P.ch=P.chMax;P.stun=0;A.chime([5,7,9]);A.snip(5);bump(4);say(x,y-34,'切り取り線!',24,{c:'#ffe14a',life:1,big:true});FX.push({k:'wave',x:P.x,y:P.y,r:90,t:0,life:.3});break}}}}
}
function raceHit(src){
  P.stun=.8;P.inv=1.7;G.chain=0;RC.boost=0;G.st.hurt++;bump(10);A.hurt();buzz(50);say(P.x,P.y-32,'ころんだ',20,{c:'#ff8a6a',life:.9});confetti(P.x,P.y,10,['#17161a','#fff'],170);P.vx-=cos(fwd())*300;P.vy-=sin(fwd())*300;
}
const ghostAt=(g,t)=>{let d=0,u=.5,open=0;for(const[a,b,x,y]of g.r){if(t<a)break;if(t<b){const k=(t-a)/(b-a);return[lerp(d,x,k),lerp(u,y,k),1]}d=x;u=y}return[d,u,open]};
function raceTick(dt){
  if(!RC||G.phase!=='play')return;const R_=RC;
  while(R_.i<R_.o.length&&R_.o[R_.i].d<R_.D+ahead()-START+90){const o=R_.o[R_.i++],[x,y]=rx(o.d,o.u);if(RPUT[o.k]){const n=E.length;RPUT[o.k](o,x,y);if(E.length>n)E[E.length-1].pop=0}else R_.lv.push({...o});if(RTIP[o.k]&&!R_.vs&&R_.st==='go')tip('race'+o.k,RTIP[o.k])}
  if(R_.st==='ready'){if(R_.w>0)R_.w=R_.vs?max(.01,R_.w-dt):R_.w-dt;const n=R_.vs&&R_.w<.02?0:ceil(R_.w);if(n<=3&&n>0&&n!==R_.n){R_.n=n;say(W/2,H*.44,String(n),92,{big:true,life:.85});A.pluck(deg(5-n,YO),.7)}if(R_.w<=0){R_.st='go';R_.t0=performance.now();say(W/2,H*.44,'スタート!',52,{big:true,life:.9,c:'#ffe14a'});A.chime([5,7,9]);A.whoosh()}P.ch=P.chMax;return}
  if(R_.vs)R_.t=(performance.now()-R_.t0)/1000;else R_.t+=dt;if(P.stun>0)P.stun-=dt;                      // 対戦は、だれの画面でも同じ速さで進む本物の時計で計る
  if(P.st==='idle'&&!(P.stun>0))for(const o of R_.lv)if(o.k==='belt'){const q=myD();if(q>o.d&&q<o.d1&&abs(myU()-o.u)<o.hu){const s=o.v*dt;if(wideR())P.x=max(21,P.x+s);else P.y=min(H-21,P.y-s);break}}      // ベルト: 止まっている間、運ばれる
  const f=wideR()?P.x:H-P.y,want=f-ahead()*.3;if(want>0)raceShift(want*damp(8,dt));
  R_.pd=max(R_.pd,myD());const back=e=>wideR()?e.x<-60:e.y>H+60;for(const e of E)if(back(e))e.dead=true;R_.lv=R_.lv.filter(o=>(o.d1||o.d)>R_.D-START-120);
  if(R_.gh){const k=floor(R_.pd/1500);if(k>R_.cp){R_.cp=k;const g=R_.gh.r.find(q=>q[2]>=k*1500);if(g){const v=R_.t-g[1];say(W/2,H*.2,(v<0?'-':'+')+abs(v).toFixed(2),26,{c:v<0?'#7ddcff':'#ff9a86',life:1.4,big:true})}}}
  if(R_.pd>=R_.len)raceGoal();
}
/* 飛んだ記録を残す。この端末でいちばん速い物(ほかの端末の最速のタイムだけを持っている時も、ここで走った分は残す) */
const ghKeep=(t,rec)=>{const g=store.get('gh'+RC.id,null);if(rec||!g?.r?.length||t<g.t||!RC.id&&g.k!==RC.day)store.set('gh'+RC.id,{k:RC.day,t,b:P.bug.id,c:lookN(P.bug.id),r:RC.rec})};
function raceGoal(){
  const t=RC.t,id=RC.id;RC.st='goal';G.raceT=t;G.phase='winning';G.slowT=.7;cancelAim();G.flash=calm?.2:.5;G.flashC='255,255,255';A.chime([0,2,4,5,7,9,10]);A.snip(9);
  const[x,y]=rx(RC.len,.5),L=(wideR()?H:W)/2;for(const s of[-1,1]){const q=wideR()?[0,-9,-L/2,9,-L/2,9,L/2,-9,L/2]:[0,-L/2,-9,L/2,-9,L/2,9,-L/2,9];addPiece([q],{x:wideR()?x:x+s*L/2,y:wideR()?y+s*L/2:y,z:8,vx:cos(fwd())*150+(wideR()?0:s*60),vy:sin(fwd())*150+(wideR()?s*60:0),vz:R(160,230),vr:s*R(2,4),pal:pal('#d2371c'),by:null})}
  for(let i=0;i<7;i++)later(.05+i*.16,()=>confetti(R(.15,.85)*W,R(.15,.8)*H,24,[...G.mat.hue,'#fff'],300,2.4));
  if(RC.vs){RC.ga=G.clock;const q=META.rec.race=META.rec.race||{s:0,w:0},rec=id&&(!q['t'+id]||t<q['t'+id]);if(rec){q['t'+id]=t;q.n=(q.n||0)+1;saveMeta()}if(id)ghKeep(t,rec);rkEnd(true);bank(G.st.kills);vsGoal(t,rec);return}
  const q=META.rec.race=META.rec.race||{s:0,w:0},old=id?q['t'+id]||0:META.rd?.k===RC.day?META.rd.t:0,rec=!old||t<old;q.n=(q.n||0)+1;if(rec){if(id)q['t'+id]=t;else META.rd={k:RC.day,t}}ghKeep(t,rec);
  G.lvUp=bank(G.st.kills);
  later(1,()=>{G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,440),104,clock2(t),{fs:52,sub:rec?old?`${(old-t).toFixed(2)}秒 ちぢめた`:'はじめての記録':`最速まで あと${(t-old).toFixed(2)}秒`,e:{ghost:true}})}});later(3.6,()=>raceResult(t,old,rec));
}
const medalOf=(id,t)=>{const m=COURSE[id].md||[COURSE[id].len/550,COURSE[id].len/380,COURSE[id].len/250];return t<=m[0]?['金','#ffd23c','一筆書き']:t<=m[1]?['銀','#cfd6dd','早業']:t<=m[2]?['銅','#d08a4e','道草']:['','','寄り道']};
function raceArt(){                                          // 走った線を、つづら折りの地図にして作品にする
  makeArt();const c=artc,n=7,wide=W>H,LX=wide?H:W,LY=wide?W:H;c.save();if(wide){c.translate(0,H);c.rotate(-PI/2)}const rowH=LY/(n+.6),L=RC.len/n,at=(d,u)=>{const k=min(n-1,floor(d/L)),f=(d-k*L)/L;return[LX*(.06+.88*(k%2?1-f:f)),LY-rowH*(k+.35+.3+(u-.5)*.75)]};
  c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=rowH*.7;c.lineCap='round';c.lineJoin='round';c.beginPath();for(let d=0;d<=RC.len;d+=L/10){const p=at(d,.5);d?c.lineTo(...p):c.moveTo(...p)}c.stroke();
  let p0=[0,.5];for(const[,,d,u]of RC.rec){const m=6;for(const[w,col]of[[6,'rgba(0,0,0,.35)'],[3,'#fff']]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();for(let i=0;i<=m;i++){const q=at(clamp(lerp(p0[0],d,i/m),0,RC.len),lerp(p0[1],u,i/m));i?c.lineTo(...q):c.moveTo(...q)}c.stroke()}p0=[d,u]}
  for(const[d,t,col]of[[0,'スタート','#ffe14a'],[RC.len,'ゴール','#ff6a4a']]){const q=at(d,.5);c.fillStyle=col;c.beginPath();c.arc(q[0],q[1],9,0,TAU);c.fill();c.font=`15px ${DISP}`;c.textAlign=q[0]<LX/2?'left':'right';c.fillStyle='#fff';c.fillText(t,q[0]+(q[0]<LX/2?14:-14),q[1]-12)}c.restore();
}
function raceResult(t,old,rec){
  cntOut();
  const id=RC.id,m=medalOf(id,t),C=COURSE[id],nm=m[2],s=G.st;raceArt();G.phase='over';G.run=false;A.play('title');
  $('#rScore').innerHTML=`${clock2(t)}${m[0]?`<small style="background:${m[1]};color:#17161a;padding:3px 10px">${m[0]}</small>`:''}`;$('#rWave').textContent=`${C.n}コース / 切った紙 ${s.kills}枚 / ころんだ ${s.hurt}回`;
  const rb=$('#rBest'),md=C.md||[C.len/550,C.len/380,C.len/250],nx=md.slice().reverse().find(v=>t>v);rb.className=rec?'new':'';rb.textContent=rec?old?`最速記録を更新(前は${clock2(old)})`:'はじめての記録':`最速記録 ${clock2(old)}`;if(G.lvUp){showLv(G.lvUp);if(G.lvUp.b>G.lvUp.a&&G.lvUp.got.length)GOT.l.push({...G.lvUp,k:'lv'})}$('#rNew').textContent=nx?`次のメダルまで あと${(t-nx).toFixed(2)}秒`:'';
  shareTxt=`カミキリ レース「${C.n}」\nタイム ${clock2(t)}${m[0]?` ${m[0]}メダル`:''}\n虫: ${P.bug.name}\n${HERE()}`;
  const im=$('#art');im.alt=`走った線の作品『${nm}』。タイム${clock2(t)}`;im.removeAttribute('src');cardCanvas=makeCard(true,nm);cardCanvas.toBlob(b=>{if(cardUrl)URL.revokeObjectURL(cardUrl);cardUrl=URL.createObjectURL(b);im.src=cardUrl},'image/png');
  $('#bMore').hidden=true;$('#bCont').hidden=false;$('#bCont').textContent='コースを選ぶ';$('#bCont').className='btn last';$('#hud').hidden=$('#bossbar').hidden=true;show('#result');rkEnd();wearCt();endGoals();
}
const raceDash=d=>{                                          // 飛んだ記録(分身と、対戦の相手に見せる分)
  const s=d.segs[d.segs.length-1],a=RC.t,l=d.segs.reduce((q,s)=>q+s.len,0),D=wideR()?s.x2-START+RC.D:H-START-s.y2+RC.D,u=wideR()?s.y2/H:s.x2/W,q=[round(a*100)/100,round((a+l/CFG.speed)*100)/100,round(D),round(u*1000)/1000];if(RC.rec.length<900)RC.rec.push(q);if(RC.boost>0)RC.boost--;if(RC.vs)vsRun(q[2],q[3],round(l/CFG.speed*1000))};

/* 描く */
function raceMat(c,x,y,w,h){const wide=wideR(),L=wide?w:h,k=view.s*view.dpr,o=round((((RC.D%L)+L)%L)*k)/k;if(wide){c.drawImage(mat,x-o,y,w,h);c.drawImage(mat,x-o+w,y,w,h)}else{c.drawImage(mat,x,y+o,w,h);c.drawImage(mat,x,y+o-h,w,h)}}
function drawRace(c,l){
  const wide=wideR(),L=wide?H:W,a=fwd(),across=(d,w,col,al=1)=>{const[x,y]=rx(d,0);c.globalAlpha=al;c.fillStyle=col;wide?c.fillRect(x-w/2,0,w,H):c.fillRect(0,y-w/2,W,w);c.globalAlpha=1},vis=d=>d>RC.D-START-60&&d<RC.D+ahead()+40;
  if(!l){
    for(let k=ceil((RC.D-START)/1200);k*1200<min(RC.len,RC.D+ahead());k++)if(k>0){across(k*1200,2.4,'#fff',.4);const[x,y]=rx(k*1200,.5);outline(c,`${(k*.5).toFixed(1)}m`,wide?x+26:34,wide?20:y-13,16,'#fff')}
    if(vis(0))for(let i=0;i<L/16;i++)for(const j of[0,1]){const[x,y]=rx(j*9-16,0);c.fillStyle=(i+j)%2?'#fffdf7':'#17161a';wide?c.fillRect(x-9,i*16,9,16):c.fillRect(i*16,y,16,9)}
    for(const o of RC.lv){const[x,y]=rx(o.d,o.u);
      if(o.k==='belt'){const[p,q]=rx(o.d,o.u-o.hu),[p2,q2]=rx(o.d1,o.u+o.hu),x0=min(p,p2),y0=min(q,q2),w=abs(p2-p),h=abs(q2-q),go=o.v>0;c.save();c.beginPath();c.rect(x0,y0,w,h);c.clip();c.fillStyle=go?'rgba(120,215,255,.26)':'rgba(255,96,60,.24)';c.fillRect(x0,y0,w,h);
        c.strokeStyle=go?'rgba(255,255,255,.75)':'rgba(255,190,170,.62)';c.lineWidth=7;c.lineJoin='round';const g=54,l=o.d1-o.d,m=(wide?h:w)*.26,z=go?15:-15,at=(k,v)=>{const[a,b]=rx(o.d+k,o.u);wide?c.lineTo(a,b+v):c.lineTo(a+v,b)};for(let k=((G.clock*o.v)%g+g)%g-g;k<l+g;k+=g){c.beginPath();at(k-z,-m);at(k+z,0);at(k-z,m);c.stroke()}
        c.fillStyle=go?'rgba(255,255,255,.5)':'rgba(255,150,120,.5)';wide?(c.fillRect(x0,y0,w,3),c.fillRect(x0,y0+h-3,w,3)):(c.fillRect(x0,y0,3,h),c.fillRect(x0+w-3,y0,3,h));c.restore()}
      else if(o.k==='nori')spinPic(c,pic('nr'+round(o.r),o.r+4,o.r+4,g=>{g.fillStyle='rgba(255,250,225,.62)';g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2.4;g.beginPath();for(let i=0;i<=24;i++){const b=i/24*TAU,z=o.r*(.9+.1*sin(b*3+o.r));g.lineTo(cos(b)*z,sin(b)*z)}g.fill();g.stroke();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(-o.r*.3,-o.r*.35,o.r*.24,o.r*.12,-.6,0,TAU);g.fill()}),x,y,o.d%6);
      else if(o.k==='cut'){const b=a+o.a,on=!o.used;c.globalAlpha=on?1:max(0,.6-(G.clock-o.used));spinPic(c,pic('ctl'+o.len,o.len/2+22,22,g=>{g.fillStyle='rgba(255,225,74,.2)';g.fillRect(-o.len/2,-15,o.len,30);g.setLineDash([11,7]);line(g,[-o.len/2,0,o.len/2,0],4,'#ffe14a');g.setLineDash([]);g.translate(-o.len/2-10,0);for(const s of[-1,1]){g.save();g.rotate(s*.32);g.fillStyle='#fff';g.fillRect(-2,-1.4,17,2.6);g.strokeStyle='#ff6a4a';g.lineWidth=2.8;g.beginPath();g.arc(-6,-s*2.6,3.8,0,TAU);g.stroke();g.restore()}}),x,y,b);c.globalAlpha=1}}
    if(vis(RC.len)&&RC.st!=='goal'){across(RC.len,30,'rgba(0,0,0,.22)');for(let i=0;i<L/22;i++){const[x,y]=rx(RC.len,0);c.fillStyle=i%2?'#fffdf7':'#d2371c';wide?c.fillRect(x-9,i*22,18,22):c.fillRect(i*22,y-9,22,18)}const[x,y]=rx(RC.len,.5);outline(c,'ゴール',wide?x+48:x,wide?y:y-30,28,'#ffe14a')}
    const gb=(b,d,u,al,nm,op,col='#fff')=>{if(!vis(d))return;const[x,y]=rx(d,u);c.globalAlpha=al;spinPic(c,pic(`gb${lookId(b)}${op?1:0}`,bugW(b),op?34:21,g=>drawBug(g,b,{open:op?1:0,jaw:.5})),x,y,a,.9*(b.big||1));c.globalAlpha=1;if(nm)outline(c,nm,x,y-30,14,col,BODY)};
    if(RC.gh&&RC.st!=='ready'){const[d,u,op]=ghostAt(RC.gh,RC.t);gb(lookOf(RC.gh.b,RC.gh.c),d,u,.42,RC.gh.name||'最速の自分',op)}
    for(const[id,f]of Object.entries(RC.foe)){const k=clamp((performance.now()-f.at)/max(1,f.ms),0,1);gb(lookOf(f.bug,f.c),lerp(f.d0,f.d,k),lerp(f.u0,f.u,k),.6,f.name,k<1,vsCol(id))}
  }else{
    for(const o of RC.lv)if(o.k==='wall'){const[x0,y0,x1,y1]=wallBox(o),w=x1-x0,h=y1-y0,v=h>w,n=(v?h:w)/9;c.fillStyle='rgba(0,0,0,.32)';c.fillRect(x0+4,y0+6,w,h);c.fillStyle='#ffd25e';c.fillRect(x0,y0,w,h);c.fillStyle='#fff0b8';v?c.fillRect(x0,y0,w*.3,h):c.fillRect(x0,y0,w,h*.3);c.fillStyle='#6d4a00';for(let i=1;i<n;i++){const z=i%5?.35:.62;v?c.fillRect(x1-w*z,y0+i*9,w*z,1.3):c.fillRect(x0+i*9,y1-h*z,1.3,h*z)}}
    if(P.stun>0&&P.st==='idle')for(let i=0;i<3;i++){const b=G.clock*6+i*TAU/3;putAt(c,pic('star',7,7,g=>{g.fillStyle='#ffe14a';g.beginPath();for(let k=0;k<10;k++){const r=k%2?2.8:6.4,z=k*PI/5-PI/2;g.lineTo(cos(z)*r,sin(z)*r)}g.fill()}),P.x+cos(b)*20,P.y-20+sin(b)*6)}
    if(RC.vs&&VS.tail){const s=ceil((VS.tail-performance.now())/1000);if(shown==='#vsWatch')put('vsW',max(0,s),v=>$('#vsWs').textContent=`あと${v}秒で、まだの人も終わりになる。`);if(s>=0&&RC.st==='go')outline(c,`あと${s}秒`,W/2,H-24,s<11?28:21,s<11?'#ff6a4a':'#ffd23c')}      // だれかがゴールした後の、残り時間
    if(RC.boost>0){c.globalAlpha=.6+.3*sin(G.clock*14);putAt(c,hoop('#ffe14a',7),P.x,P.y,.4);c.globalAlpha=1}
  }
}
/* コース選び */
function buildCourses(){
  RK.gh=null;E=[];G.scene='courses';const q=META.rec.race||{};
  cardGrid(COURSE.map((C,i)=>({i,C,t:i?q['t'+i]:META.rd?.k===today()?META.rd.t:0})).sort((a,b)=>(a.i||99)-(b.i||99)).map(({i,C,t})=>({k:'c:'+i,t:C.n,s:C.s,r:t?`最速 ${clock2(t)}${medalOf(i,t)[0]?` ${medalOf(i,t)[0]}`:''}`:'まだ記録なし',c:C.c,i:C.i})),'mode');
}
