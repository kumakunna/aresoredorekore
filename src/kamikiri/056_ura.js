
/* ---------- 10c. 裏モード ----------
   タイトルでカミキリを回し続けると、カッターマットが裏返って入れる。紙を大量に出す。
   「軽い紙」は、千羽鶴の群れと同じ入れ物(FL)に p:1 を付けて入れる。ふつうの敵よりずっと軽いので、何百枚でも出せる */
const UMAT=(bg,ln,hue)=>({bg,ln,hue,paint(c,w,h,s,ox,oy,W,H){
  const u=max(.8,s*.7),v=(p,q,a,b)=>c.fillRect(p,q,a,b),r=rng(9);c.fillStyle=ln;
  for(let i=1;i*24<W;i++){c.globalAlpha=i%5?.08:.24;v(ox+(W-i*24)*s,oy,u,H*s)}for(let i=1;i*24<H;i++){c.globalAlpha=i%5?.08:.24;v(ox,oy+i*24*s,W*s,u)}
  c.globalAlpha=.09;c.save();c.translate(ox+W*s/2,oy+H*s/2);c.scale(-1,1);c.font=`${min(W,H)*.86*s}px ${DISP}`;c.textAlign='center';c.textBaseline='middle';c.fillText('裏',0,0);c.restore();      // 裏から見ているので、左右が逆
  c.save();c.translate(ox+W*s,oy);c.scale(-1,1);c.font=`700 ${max(9,8.5*s)}px ${BODY}`;c.textAlign='left';c.textBaseline='alphabetic';c.globalAlpha=.55;for(let i=1;i*120<W;i++)c.fillText(i*5,i*120*s+3,H*s-4);c.restore();
  for(let i=0;i<130;i++){c.globalAlpha=.03+r()*.09;c.save();c.translate(r()*w,r()*h);c.rotate(r()*3);v(0,0,(20+r()*90)*s,1.1*s);c.restore()}c.globalAlpha=1;      // 裏は、すり傷だらけ
}});
const URA=[UMAT('#151217','#ff5a3c',['#ff4a2e','#ffd23c','#ff7fb0','#3fd0ff','#b58cff']),UMAT('#2a0b14','#ff9a7a',['#ff6a3c','#ffe14a','#7fe0d0','#ff8fc4','#8fc4ff']),UMAT('#0b1626','#7db8ff',['#ff5a4a','#ffd23c','#5fe3ff','#c59bff','#a8e84a'])];
/* sw=軽い紙の数[はじめ, 1枚ごとに足す分, 一度に出る数, 速さ, 1枚ごとに速くなる割合] pace=[はじめ, 1枚ごと] 本編でいう何枚目の激しさか rush=ねらっている間の時間の進み(ふつうの何倍か) gr=着地した直後の無敵(同じ) pk0=始める時に選べる文房具の数 pk=1枚ごとに選べる数 gust=着地の風で紙を飛ばす広さ wide=刃の太さ far=距離 */
Object.assign(MODES,{
  ultra:{n:'ウルトラハード',d:'大量の紙が押しよせる12枚。体力はわずか。文房具は、1枚ごとに2つ選べる',hp:-2,spd:1.45,pace:[1.5,2.2],cnt:1.2,cap:1.25,mul:1,ply:.3,L:2,ura:1,rush:2,gr:.4,sw:[70,60,22,95,.17],pk0:3,pk:2,slots:14,gust:38,wide:1.35,far:1.12},
  hless:{n:'ハードエンドレス',d:'終わりなし。はじめから激しくて、奥へ行くほど紙がふえていく',hp:-1,spd:1.35,pace:[1,2.4],cnt:1.15,cap:1.15,mul:1,ply:.22,L:1,ura:1,rush:2,gr:.4,sw:[36,36,15,95,.15],pk0:2,pk:1,slots:12,gust:36,wide:1.2,far:1.06},
  storm:{n:'千枚嵐',d:'1000枚切りきるまで止まらない、紙の嵐。かかった時間を競う',hp:0,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,ura:1,rush:2.4,gr:.35,pk0:2,slots:16,gust:34,wide:1.55,far:1.2},
});
const slots=()=>MD().slots||CFG.slots, longRun=()=>G.mode==='endless'||G.mode==='hless'||G.endless;

/* ---- 軽い紙 ---- */
let HV=[],LHV=[];                                           // 切れた半分ずつ・落ちた半分ずつ
const sheets=()=>{let n=0;for(const o of FL)if(o.p&&!o.dead&&!o.gone)n++;return n};
const swK=()=>[1,.7,.5][view.lite]*roomy();                 // 端末の速さと画面の広さに合わせて、同時に出す数を決める
const sheetCol=(i,dim)=>{const h=G.mat.hue,p=pal(h[i%h.length]);return dim?dull(p,.64):p};
const sheetArt=(g,p)=>{g.fillStyle=p[0];g.fillRect(-11.5,-11.5,23,23);g.fillStyle=p[1];g.beginPath();g.moveTo(-11.5,-11.5);g.lineTo(11.5,-11.5);g.lineTo(-11.5,11.5);g.fill();g.fillStyle='rgba(255,255,255,.4)';g.fillRect(-11.5,-11.5,23,1.4);g.fillRect(-11.5,-11.5,1.4,23)};
const sheetPic=i=>pic('sh'+i,17,17,g=>{g.fillStyle='rgba(0,0,0,.36)';g.fillRect(-9,-7,23.5,23.5);sheetArt(g,sheetCol(i))});
const halfPic=(i,h,dim)=>pic(`hf${i}/${h}${dim?'d':''}`,17,17,g=>{const a=(h>>1)*1.05+.35,s=h&1?-1:1;g.save();g.beginPath();g.moveTo(cos(a)*30,sin(a)*30);g.lineTo(-cos(a)*30,-sin(a)*30);g.lineTo(-cos(a)*30-sin(a)*30*s,-sin(a)*30+cos(a)*30*s);g.lineTo(cos(a)*30-sin(a)*30*s,sin(a)*30+cos(a)*30*s);g.clip();sheetArt(g,sheetCol(i,dim));g.restore()});
/* cr=切れる広さ hr=ふれる広さ(2乗) kx,ky=風で飛ばされている分 */
function sheet(x,y,u,o={}){const q={p:1,x,y,u,rot:R(0,TAU),vr:R(-2.4,2.4),c:floor(G.r()*5),ph:Math.random()*9,t:0,calm:.2,cr:13,hr:270,vx:0,vy:0,kx:0,ky:0,...o};FL.push(q);return q}
const hunt=sp=>(q,dt)=>{const a=atan2(P.y-q.y,P.x-q.x)+sin(q.t*1.4+q.ph)*.62,k=damp(2.6,dt);q.vx+=(cos(a)*sp-q.vx)*k;q.vy+=(sin(a)*sp-q.vy)*k;q.x+=q.vx*dt;q.y+=q.vy*dt};
function updSheets(dt){                                     // 風で飛ばされた分と、重なりすぎた紙を少し離す。近い紙だけを調べる
  const z=27,C=ceil((W+80)/z),n=C*ceil((H+80)/z),head=new Int32Array(n).fill(-1),nx=new Int32Array(FL.length);
  for(let i=0;i<FL.length;i++){const o=FL[i];if(!o.p)continue;if(o.kx||o.ky){o.x+=o.kx*dt;o.y+=o.ky*dt;const q=exp(-6*dt);o.kx*=q;o.ky*=q;if(abs(o.kx)+abs(o.ky)<5)o.kx=o.ky=0}o.rot+=o.vr*dt;
    const a=floor((o.x+40)/z),b=floor((o.y+40)/z),k=b*C+a;if(a<0||a>=C||k<0||k>=n)continue;
    for(let j=head[k];j>=0;j=nx[j]){const w=FL[j],dx=o.x-w.x,dy=o.y-w.y,d2=dx*dx+dy*dy;if(d2<500&&d2>.01){const d=sqrt(d2),m=(22.4-d)*.22/d;o.x+=dx*m;o.y+=dy*m;w.x-=dx*m;w.y-=dy*m}}nx[i]=head[k];head[k]=i}
}
const puff=(r,v=330,s=.32)=>{let q=0;for(const o of FL)if(o.p){const dx=o.x-P.x,dy=o.y-P.y,l=hypot(dx,dy)||1;if(l<r){q++;o.kx=dx/l*v;o.ky=dy/l*v;o.calm=max(o.calm,s)}}return q};      // 虫のまわりの軽い紙を、風で外へ飛ばす
const gust=()=>{const r=MD().gust;if(r&&FL.length&&puff(r))FX.push({k:'wave',x:P.x,y:P.y,r,t:0,life:.24})};      // 着地の風
const paySheets=(n,D)=>{const v=round(10*min(D?D.n:1,40)*stat.mult()*P.bug.mult*(1+.25*lv('marker')))*n;G.score+=v;if(D)D.pts+=v};
const scatter=()=>{const l=FL.filter(o=>o.p&&!o.dead&&!o.gone),d=o=>(o.x-P.x)**2+(o.y-P.y)**2;FL=[];if(l.length)l.sort((a,b)=>d(a)-d(b)).slice(0,240).forEach(o=>halves(o,null))};      // 残った軽い紙を、いっぺんに散らす
function halves(o,cut){                                     // 半分ずつになって飛んでいく
  if(HV.length>(view.lite?140:460))return;const a=cut?atan2(cut.dy,cut.dx):R(0,TAU),h=(((round((a-o.rot-.35)/1.05)%3)+3)%3)*2;
  for(const g of[0,1]){const s=g?-1:1,v=R(50,130),b=a+s*PI/2;HV.push({x:o.x,y:o.y,z:3,c:o.c,h:h+g,rot:o.rot,vr:s*R(1,7),f:0,vf:R(4,9),vx:cos(b)*v+cos(a)*R(20,90),vy:sin(b)*v+sin(a)*R(20,90),vz:R(110,230)})}
}
function updHalves(dv){
  const q=exp(-1.7*dv);let n=0;for(const p of HV){p.vz=max(-160,p.vz-640*dv);p.z+=p.vz*dv;p.vx*=q;p.vy*=q;p.x+=p.vx*dv;p.y+=p.vy*dv;p.rot+=p.vr*dv;p.f+=p.vf*dv;if(p.z>0)HV[n++]=p;else if(!noPaint&&!RC&&LHV.length<400)LHV.push(p)}HV.length=n;
}
function drawHalves(c){for(const p of HV){const k=cos(p.f),s=1+p.z*.003;spinPic(c,halfPic(p.c,p.h),p.x,p.y-p.z*.1,p.rot,s,s*(k<0?-1:1)*max(.1,abs(k)))}}
const drawLanded=c=>{c.globalAlpha=.9;for(const p of LHV)spinPic(c,halfPic(p.c,p.h,true),p.x,p.y,p.rot);c.globalAlpha=1};      // 焼きつける前の、落ちたばかりの分
function landHalves(m,art){const s=art?ART:view.s*view.dpr,ox=art?0:view.ox*view.dpr,oy=art?0:view.oy*view.dpr;m.save();m.globalAlpha=art?1:.9;for(const p of LHV){const u=cos(p.rot)*s,v=sin(p.rot)*s;m.setTransform(u,v,-v,u,ox+p.x*s,oy+p.y*s);putPic(m,halfPic(p.c,p.h,!art))}m.restore()}

/* 軽い紙の出し方(ウルトラハードとハードエンドレス) */
function plan(n,boss){
  const s=MD().sw||(coBig()?[0,0,4+coBig()*6,84,.06]:null);if(!s||boss==='senba')return null;      // 協力ボスラッシュでも、人数が多いほど、軽い紙が押しよせる
  const tot=s[0]+s[1]*n;if(boss)return{left:1e9,size:round(s[2]*.5),gap:4.6,cap:s[2]*1.6,t:4,sp:s[3]*(1+min(2.4,n*s[4]))};
  return{left:round(tot*(G.touch?.86:1)),size:round(min(70,s[2]+n*s[2]*.16)),gap:max(.75,2-n*.09),cap:min(460,s[2]*2.6+tot*.55),t:1.2,sp:s[3]*(1+min(2.4,n*s[4]))};
}
function updSwarm(s,dt){
  s.t-=dt;if(s.left<=0||s.t>0||sheets()>s.cap*swK())return;const r=G.r,k=min(s.left,s.size),u=hunt(s.sp*G.spd**.5),f=floor(r()*4),o=r()*TAU;s.left-=k;s.t=s.gap;A.rustle(.16);
  const put=(x,y,c)=>sheet(clamp(x,-12,W+12),clamp(y,-12,H+12),u,{calm:c});
  if(f===0){const r0=min(230,max(W,H)*.34);for(let i=0;i<k;i++){const a=o+i/k*TAU;put(P.x+cos(a)*r0,P.y+sin(a)*r0,.8)}}                    // 円になって、閉じてくる
  else if(f===1){const v=W>H,far=v?P.x<W/2:P.y<H/2;for(let i=0;i<k;i++){const t=(i+.5)/k,g=(far?1:-1)*(i%2)*24;v?put((far?W+8:-8)-g,t*H,.3):put(t*W,(far?H+8:-8)-g,.3)}}      // 一辺から、列で
  else if(f===2){const x=P.x<W/2?W:0,y=P.y<H/2?H:0;for(let i=0;i<k;i++){const q=13*sqrt(i);put(x+cos(i*2.4)*q*1.6,y+sin(i*2.4)*q*1.6,.4)}}      // すみから、かたまりで
  else for(let i=0;i<k;i++)edgeSheet(u);
}
function edgeSheet(u){for(let i=0;i<8;i++){const s=floor(G.r()*4),t=G.r(),x=s<2?t*W:s===2?-13:W+13,y=s>1?t*H:s===0?-13:H+13;if(hypot(x-P.x,y-P.y)>130||i>6)return sheet(x,y,u)}}

/* ---- 千枚嵐 ---- 1000枚の紙そのものが体力の、ボスとして動かす */
const STORM={rate:[20,28,36,46,60],cap:[120,190,280,380,500],sp:[125,170,215,260,300]};      // 200枚ごとの、1秒にふえる数・同時に出る上限・速さ
function bossStorm(){
  const ALL=1000,GATE=[800,600,400,200,0];
  const B=script({name:'千枚嵐',left:ALL,s:'in',w:.5,ph:0,i:0,t:0,q_:0,bt:6,done:false,ratio:()=>max(0,B.left)/ALL,label:()=>`のこり${max(0,B.left)}枚`}),D=dance((x,y,u,o)=>sheet(x,y,u,{hr:230,...o}),B.at,1.05/soft());
  const SET=[[()=>D.ring(1),()=>D.aim(2)],[()=>D.walls(2),()=>D.ring(2),()=>D.aim(3)],[()=>D.spiral(),()=>D.lanes(W<H,{n:9}),()=>D.ring(3)],[()=>D.giant(2),()=>D.walls(4),()=>D.spiral()],[()=>{const a=D.spiral();B.at(1.6,()=>D.aim(3,.7));return a},()=>D.giant(3),()=>D.lanes(W<H,{n:12})]];
  B.lose=n=>{if(B.done||B.s==='rest')return;B.left=max(GATE[B.ph],B.left-n);if(B.left<=GATE[B.ph])next()};
  const next=()=>{                                          // 200枚ごとに、嵐が一度やむ。文房具を1つもらって、もっと強い嵐へ
    B.q=[];HZ=[];BL=[];G.slowT=max(G.slowT,.6);bump(10);A.fin(20);P.safe=max(P.safe,1.6);scatter();for(const e of E)if(!e.dead&&!e.free){e.quiet=true;e.onDie=null;later(.1,()=>kill(e,null,randCut(e)))}
    if(++B.ph>4){B.done=true;const q=META.rec.storm=META.rec.storm||{s:0,w:0};G.top={time:G.st.time,old:q.t9||0};q.n9=(q.n9||0)+1;q.win=(q.win||0)+1;q.t9=min(q.t9||1e9,G.st.time);saveMeta();return}
    B.s='rest';B.w=1.3;fadeScraps(.5);if(P.hp<P.hpMax){P.hp++;later(.5,()=>say(P.x,P.y-30,'体力 +1',18,{c:'#c9ef5a'}))}say(W/2,H*.36,`あと${B.left}枚`,46,{big:true,life:1.6,c:'#ffd23c'});later(1.2,()=>{if(P.st!=='dead'&&G.phase==='play'){G.picks=1;openPick()}})};
  B.upd=dt=>{
    B.t+=dt;B.w-=dt;B.run(dt);
    if(B.s==='in'||B.s==='rest'){if(B.w<0){B.w=B.s==='in'?3:1.8;B.s='go';const u=hunt(STORM.sp[B.ph]);for(let i=round(STORM.cap[B.ph]*swK()*.45);i>0;i--)edgeSheet(u);A.hit('wn',{v:.5,cut:.9});bump(5)}return}      // 始まりは、四方からどっと来る
    const cap=STORM.cap[B.ph]*swK(),n=FL.length;B.q_=min(12,B.q_+dt*STORM.rate[B.ph]*(n<cap?1:.1));const u=hunt(STORM.sp[B.ph]);while(B.q_>=1&&FL.length<cap){B.q_--;edgeSheet(u)}
    if(B.w<0){const s=SET[B.ph];B.w=max(2.4,s[B.i++%s.length]()*.8)}
    if((B.bt-=dt)<0){B.bt=8-B.ph*.6;const[x,y]=farSpot([[W*.25,H*.3],[W*.75,H*.3],[W*.25,H*.7],[W*.75,H*.7]]);spawn('balloon',x,y,{dt:.8})}      // 紙風船。切ると、まわりをまとめて片づけてくれる
  };
  return B;
}
SONGS.storm=SONGS.senba2;BOSS.storm={n:'千枚嵐',f:bossStorm};KIND.storm={n:'千枚嵐',r:20,sp:0,pts:0};

/* ---- 回すと、裏返る ---- */
const SPINS=10,SP={r:0,n:0,k:0};
function updSpin(dtR){                                      // カミキリが同じ向きに回った数を数える
  const d=angDiff(SP.r,P.rot);SP.r=P.rot;if(G.scene!=='title'||G.go||P.st!=='idle'||abs(d)>1.6){SP.n=SP.k=0;pull(0);return}
  if(d*SP.n<0)SP.n*=exp(-10*dtR);SP.n+=d;SP.w=abs(d)<1.5*dtR?(SP.w||0)+dtR:0;if(SP.w>.35)SP.n*=exp(-1.8*dtR);const t=abs(SP.n)/TAU,k=floor(t);pull(t);
  if(k>SP.k){SP.k=k;A.pluck(deg(k+1,YO),.4+k*.03);A.hit('go',{v:.1+k*.03,rate:.8+k*.06});FX.push({k:'ring',x:P.x,y:P.y,r:34+k*13,t:0,life:.4,c:k<4?'#ffffff':k<8?'#ffd23c':'#ff5a3c'});buzz(6+k*2);if(k>5)bump(k-4);
    if(k===3)say(P.x,P.y-64,'くるくる',20,{life:.8});else if(k===6)say(P.x,P.y-70,'くるくるくる',25,{life:.8,c:'#ffd23c'});else if(k===8)say(P.x,P.y-76,'目が回る!',30,{life:.9,c:'#ff8a5a'})}
  else if(t<SP.k-.7)SP.k=k;
  if(t>=SPINS)openUra(Math.sign(SP.n));
}
function pull(t){const u=clamp((t-2.5)/7.5,0,1);if(!u&&!SP.u)return;SP.u=u;      // 回るほど、台の紙が引きずられる
  for(const e of E){if(!e.btn&&e.type!=='letter'||e.st==='drop'||e.dead)continue;e.b0=e.b0||[e.x,e.y,e.rot];const[x,y,r]=e.b0,a=Math.sign(SP.n||1)*u*(.16+.05*sin(G.clock*9+x)),k=1-u*.13,c=cos(a),s=sin(a),dx=(x-G.home[0])*k,dy=(y-G.home[1])*k;e.x=G.home[0]+dx*c-dy*s;e.y=G.home[1]+dx*s+dy*c;e.rot=r+a*1.4;if(!u)e.b0=null}}
function openUra(dir=1){
  cancelAim();SP.n=SP.k=SP.u=0;G.go=true;G.only=null;$('#menu').hidden=true;$('#toast').classList.remove('on');A.play(null);A.hit('wn',{v:.8});for(const e of E){e.onDie=null;e.b0=null}
  if(calm){turnMat(()=>buildUra(true));return}G.vort={t:0,dir};later(1.12,()=>{G.vort=null;turnMat(()=>buildUra(true))});
}
function updVort(dtR){const v=G.vort;v.t+=dtR;P.rot+=(16+46*v.t)*dtR*v.dir;P.look=P.rot;bump(2+v.t*5);const a=(2+9*v.t)*dtR*v.dir,c=cos(a),s=sin(a),k=exp(-(.5+4.6*v.t*v.t)*dtR);
  for(const e of E){const dx=(e.x-P.x)*k,dy=(e.y-P.y)*k;e.x=P.x+dx*c-dy*s;e.y=P.y+dx*s+dy*c;e.rot+=a*1.6;e.sc*=exp(-(.2+2.6*v.t*v.t)*dtR)}
  if(Math.random()<dtR*70){const b=R(0,TAU),l=R(120,300);PT.push({k:'c',x:P.x+cos(b)*l,y:P.y+sin(b)*l,z:2,vx:-cos(b)*l*1.9-sin(b)*l*v.dir*1.5,vy:-sin(b)*l*1.9+cos(b)*l*v.dir*1.5,vz:30,rot:R(0,TAU),vr:R(-9,9),f:0,vf:9,s:R(2.4,5),col:pickR(G.mat.hue),t:0,life:.6})}}
/* マットを裏返す。いまの画面を写した絵を細くしていき、まん中で中身を入れかえて、また広げる */
function turnMat(mid){G.flip={t:0,d:calm?.3:.66,mid,a:null};G.go=true;A.whoosh();A.rustle(.4)}
function updFlip(dtR){const f=G.flip;f.t+=dtR;if(f.mid&&f.t>=f.d/2){const m=f.mid;f.mid=null;m();G.go=true;A.slam();bump(9)}if(f.t>=f.d){G.flip=null;G.go=false}}
let flipC=null;
function drawFlip(){
  const f=G.flip,c=cx,w=cv.width,h=cv.height,u=f.t/f.d,snap=()=>{flipC=flipC||document.createElement('canvas');flipC.width=w;flipC.height=h;flipC.getContext('2d').drawImage(cv,0,0)};
  if(u<.5){if(!f.a){snap();f.a=1}}else snap();const k=calm?1:abs(cos(PI*u)),W_=max(2,w*k),dim=calm?1-abs(1-2*u):.55*(1-k);
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.fillStyle='#08070a';c.fillRect(0,0,w,h);c.drawImage(flipC,(w-W_)/2,0,W_,h);c.fillStyle=`rgba(8,7,10,${dim.toFixed(3)})`;c.fillRect((w-W_)/2,0,W_,h);
}
const unUra=()=>{$('#toast').classList.remove('on');E=[];PC=[];PT=[];G.scene='title';G.mat=MATS[0];oldMat=null;document.documentElement.style.setProperty('--mat',G.mat.bg);makeMat();$('#menu').hidden=false;buildTitle();A.play('title')};      // 表へもどす
const uraOn=()=>!!META.ura||keyOn();                         // マットの裏へ行けるか
const uraCards=()=>{const r=k=>META.rec[k]||{},u=r('ultra'),e=r('hless'),s=r('storm'),g=r('kami');
  return[{k:'u:ultra',t:'ウルトラハード',c:'#e8341c',i:'#fff',s:'大量の紙と、強いボス',r:u.s?`${fmt(u.s)}点${u.win?' クリア':` ${u.w}枚目`}`:'まだ記録なし'},{k:'u:hless',t:'ハードエンドレス',c:'#3b1f6b',i:'#fff',s:'終わりなしの地獄',r:e.s?`${fmt(e.s)}点 ${e.w}枚目`:'まだ記録なし'},{k:'u:storm',t:'千枚嵐',c:'#ffd23c',s:'1000枚切るまで止まらない',r:s.t9?`最速 ${clock(s.t9)}`:s.k?`${s.k}枚まで`:'まだ記録なし'},
    godOpen()?{k:'u:kami',t:'神切り',c:'#fffaf0',i:'#d2371c',s:'体力1。相手は、神だけ',r:g.t9?`神を切った ${clock(g.t9)}`:g.k?`${(g.k/10).toFixed(1)}%まで`:'まだ記録なし'}:{k:'u:lock',t:'？？？',c:'#2b2733',i:'#a79fb8',s:'ウルトラハードをクリア',r:'すると開く'}]};
function buildUra(first){
  E=[];PC=[];PT=[];G.scene='ura';G.phase='title';if(G.mat!==URA[0]){G.mat=URA[0];oldMat=null;document.documentElement.style.setProperty('--mat',G.mat.bg);makeMat()}
  if(first&&!META.ura){META.ura=1;saveMeta();later(1,()=>toast('マットの裏側を見つけた。モード選びからも、来られるようになった',5))}A.play('boss');A.muffle(false);
  const wide=W/H>1.02,l=uraCards(),n=l.length,g=wide?16:12,w=wide?min(236,(W-44-(n-1)*g)/n):min(300,W-50),h=wide?124:min(94,(H-300)/n-g),top=low()?50:wide?H*.24:78;
  l.forEach((m,i)=>putStrip(wide?W/2+(i-(n-1)/2)*(w+g):W/2,wide?top+h/2:top+h/2+i*(h+g),w,h,{k:m.k,t:m.t,o:{fs:min(26,(w-26)/8),sub:m.s,rec:m.r,col:m.c,ink:m.i,dash:1}},i,{st:'drop',dt:.45+.07*i}));
  footer(wide?top+h:top+n*(h+g),'front','表にもどる');P.x=G.home[0];P.y=G.home[1];P.rot=P.look=PI/2;P.feel=null;
}
