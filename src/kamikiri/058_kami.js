/* ---------- 10e. 神切り ----------
   いちばん難しいモード。相手は、1枚の白い紙「神」だけ。体力は1で、1回でも当たったら終わり。
   5つの「折り」(段)があり、1段ごとに文房具を1つ選べる。切った割合(0〜1000)が記録になるので、負けても「◯%まで」が残る。
   どの攻撃にも、先に場所を見せる予告がある(見てからでも、必ずよけられる広さと時間をとる) */
const PAL_GOD=['#fffefa','#ece5d6','#d3c9b4','#ffffff','#e8402a','#ffd23c'];
SHAPE.god=shape((()=>{                                       // まん中に、二つ折りのひし形。左右に、紙垂(ギザギザの白い紙)
  const f=[];for(const s of[-1,1])for(let i=3;i>=0;i--){const x=.17+i*.165,y=-.44+i*.255,w=.27,h=.3;f.push([i%2?2:1,s*x,y,s*(x+w),y-.09,s*(x+w+.03),y+h-.09,s*(x+.03),y+h],[i%2?1:0,s*x,y,s*(x+w),y-.09,s*(x+w*.5),y+h*.62])}
  f.push([0,0,-.98,0,.7,-.36,-.16],[1,0,-.98,.36,-.16,0,.7],[2,0,.7,-.36,-.16,0,.1]);return f})(),c=>{dot(c,0,-.2,.2,'#ffd23c');dot(c,0,-.2,.155,'#e8402a');dot(c,-.045,-.25,.045,'rgba(255,255,255,.55)')});
PAL2.god=PAL_GOD;KIND.god={n:'神',r:86,sp:0,pts:9000,fly:1};
const GODMAT={bg:'#100e14',ln:'#ffcf4a',hue:['#fffaf0','#ffd23c','#ff6a4a','#bfe0ff','#ffb3c6'],paint(c,w,h,s,ox,oy,W,H){   // 黒い台に、金の後光
  const X=ox+W*s/2,Y=oy+H*s/2,L=hypot(w,h),r=rng(3);c.fillStyle='rgba(255,207,74,.05)';for(let i=0;i<28;i++){const a=i/28*TAU,q=TAU/56;c.beginPath();c.moveTo(X,Y);c.lineTo(X+cos(a-q)*L,Y+sin(a-q)*L);c.lineTo(X+cos(a+q)*L,Y+sin(a+q)*L);c.fill()}
  c.fillStyle='#ffcf4a';for(let i=1;i*24<W;i++){c.globalAlpha=i%5?.05:.16;c.fillRect(ox+i*24*s,oy,max(.8,s*.7),H*s)}for(let i=1;i*24<H;i++){c.globalAlpha=i%5?.05:.16;c.fillRect(ox,oy+i*24*s,W*s,max(.8,s*.7))}
  c.globalAlpha=.085;c.font=`${min(W,H)*.84*s}px ${DISP}`;c.textAlign='center';c.textBaseline='middle';c.fillText('神',X,Y);c.globalAlpha=1;for(let i=0;i<150;i++){c.globalAlpha=.1+r()*.35;const z=(.6+r()*1.7)*s;c.fillRect(r()*w,r()*h,z,z)}c.globalAlpha=1}};
Object.assign(MODES,{kami:{n:'神切り',d:'相手は「神」だけ。体力は1つで、1回でも当たったら終わり。どこまで切れるか',hp:-99,spd:1.2,cnt:1,cap:1,mul:1,ply:0,L:0,ura:1,rush:1.7,gr:.55,pk0:3,slots:14,gust:36,wide:1.3,far:1.12,lam:.3}});
SONGS.god={...SONGS.senba2,bpm:178};
const tally=()=>G.mode==='storm'||G.mode==='kami', tallyTxt=n=>G.mode==='kami'?(n/10).toFixed(1)+'%':n+'枚', godOpen=()=>(META.rec.ultra?.win||0)>0||keyOn();      // 切った数・割合で決まるモードか

/* 神隠し: 光る輪の中だけが助かる */
const VOIDR=()=>G.touch?52:46;
function voidPic(h){return h.im||(h.im=draft(0,0,W,H,.5,.5,g=>{g.fillStyle='#fff';g.beginPath();g.rect(0,0,W,H);for(const[x,y,r]of h.safe){g.moveTo(x+r,y);g.arc(x,y,r,0,TAU,true)}g.fill('evenodd')}))}
function drawVoid(c,h){
  const u=min(1,h.t/h.warn),on=h.t>=h.warn,p=voidPic(h);c.globalAlpha=on?.95*max(0,1-(h.t-h.warn)/(h.live+h.fade)):.1+.16*u;putPic(c,p);
  if(!on)for(const[x,y,r]of h.safe){c.globalAlpha=.95;putAt(c,hoop(u>.72?'#ff6a4a':'#7fe3ff',7),x,y,r/100);c.globalAlpha=.5;putAt(c,hoop('#7fe3ff',5),x,y,r*(1+1.6*(1-u))/100)}c.globalAlpha=1;
}

function bossGod(){
  const Z=bossK(),ALL=1000,GATE=[800,600,400,200,1],e=spawn('god',W/2,-130,{now:true,boss:true,keep:1,pal:PAL_GOD,r:88*Z,shape:SHAPE.god,calm:3});e.hp=1e9;
  const B=script({name:'神',e,left:ALL,s:'in',w:2.4,ph:0,i:0,t:0,tx:W/2,ty:H*.32,mv:0,sw:0,done:false,help:5,ratio:()=>max(0,B.left)/ALL,label:()=>B.s==='one'?'一枚の紙':`神 のこり${(max(0,B.left)/10).toFixed(1)}%`});
  const wide=W>H,vel=()=>[1.15,1.34,1.52,1.7,1.9][B.ph]/soft(),T=t=>t*soft()/[1.06,1.18,1.3,1.42,1.55][B.ph];
  const mk=(x,y,u,o={})=>crane(x,y,u,{c:6,...o});let D=dance(mk,B.at,vel());const go=(s,w)=>{B.s=s;B.w=w};

  /* 逃げ場: いまの場所から1回飛べば助かる所が、1つも無くなる攻撃は出さない。22=すき間が細すぎて、ねらえない所は数えない */
  const spots=()=>{const r=stat.range()*.9,l=[];for(let i=0;i<64;i++){const a=i*2.4,d=r*sqrt(i/63);l.push([P.x+cos(a)*d,P.y+sin(a)*d])}for(const h of HZ)if(h.k==='void')for(const[x,y]of h.safe)if(hypot(x-P.x,y-P.y)<r)l.push([x,y]);return l.filter(([x,y])=>x>18&&y>18&&x<W-18&&y<H-18)};
  const guard=fn=>{const n=HZ.length;fn();if(HZ.length===n||spots().some(([x,y])=>!HZ.some(h=>h.live&&h.t<h.warn+h.live&&inHz(h,x,y,22))))return true;HZ.length=n;return false};

  /* 紙垂: ギザギザの光が、上から下(横長の台では左から右も)へ走る */
  const bolt=(p,vert)=>{const L=vert?H:W,n=max(4,round(L/118)),z=L/n,o=G.r()<.5?1:-1,at=i=>{const q=i*z,m=p+(i&&i<n?(i%2?1:-1)*o*26:0);return vert?[m,q]:[q,m]};
    for(let i=0;i<n;i++){const[a,b]=at(i),[c,d]=at(i+1);lane(a,b,atan2(d-b,c-a),{len:hypot(c-a,d-b),w:25,warn:.8/[1,1.07,1.14,1.21,1.28][B.ph],live:.2,col:'255,232,150',hit:'255,250,220',arrow:0,src:e,fire:i?null:()=>{A.beam();bump(4)}})}};
  const bolts=(k,gap=.42)=>{const vert=wide||G.r()<.4,S=vert?W:H;for(let j=0;j<k;j++)B.at(j*T(gap),()=>{const me=vert?P.x:P.y;A.tone(900,1300,.1,.1,{type:'triangle'});guard(()=>bolt(clamp(me+(G.r()-.5)*24,14,S-14),vert));const q=me+(G.r()<.5?-1:1)*(95+G.r()*70);if(q>20&&q<S-20)guard(()=>bolt(q,vert))});return T(gap)*k+T(.9)};
  /* 裁ち落とし: 台の片がわが、まるごと落ちる */
  const chop=k=>{let last=0;for(let j=0;j<k;j++)B.at(j*T(1.28),()=>{const vert=wide?G.r()<.75:G.r()<.25,S=vert?W:H,O=vert?H:W,me=vert?P.x:P.y,s0=last||(me<S/2?1:-1);last=0;const cut=s=>()=>{let b=clamp(me+s*(46+G.r()*62),S*.16,S*.84);if(s>0?S-b<70:b<70)b=S/2;const w=s>0?b:S-b,m=s>0?b/2:(b+S)/2;
    lane(vert?m:0,vert?0:m,vert?PI/2:0,{len:O,w,warn:1/[1,1.07,1.14,1.21,1.28][B.ph],live:.2,col:'255,150,120',hit:'255,255,255',arrow:0,src:e,fire:()=>{A.slam();A.snip(9);bump(12)}})};if(guard(cut(s0))||guard(cut(-s0)))A.tone(240,160,.6,.16,{type:'triangle'})});return T(1.28)*k+T(.7)};
  /* 神隠し */
  const hide=k=>{for(let j=0;j<k;j++)B.at(j*T(1.95),()=>{const r=VOIDR(),safe=[];const free=(x,y)=>safe.every(([a,b])=>hypot(a-x,b-y)>r*2.6)&&hypot(x-e.x,y-e.y)>e.r*.7+r;
    for(let i=0;i<60&&!safe.length;i++){const a=G.r()*TAU,d=105+G.r()*95,x=P.x+cos(a)*d,y=P.y+sin(a)*d;if(x>r+6&&x<W-r-6&&y>r+6&&y<H-r-6&&free(x,y))safe.push([x,y,r])}      // 1つは、必ず1回で届く所に
    if(!safe.length)safe.push([clamp(P.x,r+6,W-r-6),clamp(P.y,r+6,H-r-6),r]);for(let i=0;i<40&&safe.length<(B.ph>3?2:3);i++){const x=r+8+G.r()*(W-r*2-16),y=r+8+G.r()*(H-r*2-16);if(free(x,y))safe.push([x,y,r])}
    if(!guard(()=>HZ.push({k:'void',t:0,safe,warn:1.45*soft()/[1,1.07,1.14,1.21,1.28][B.ph],live:.12,fade:.3,src:e,fire:()=>{A.slam();A.beam();bump(10)}})))return;A.tone(520,1100,1.1,.12,{type:'triangle'});if((B.hid=(B.hid||0)+1)<4)say(W/2,H*.16,'光る輪の中へ!',28,{c:'#7fe3ff',life:1.4,big:true})});return T(1.95)*k+T(.5)};
  const both=(a,t,b)=>()=>{const x=a();let y=0;B.at(T(t),()=>{y=b()});return x+T(t)*.6};
  const SET=[
    [()=>bolts(4),()=>D.aim(3),()=>chop(2),()=>D.ring(2)],
    [()=>hide(1),()=>D.walls(3),()=>bolts(6,.36),both(()=>D.ring(2),.8,()=>D.aim(2,.8)),()=>chop(3)],
    [both(()=>D.spiral(),1.4,()=>D.aim(3,.8)),()=>hide(2),()=>D.lanes(!wide,{n:8}),both(()=>chop(2),.7,()=>bolts(3,.9)),()=>D.giant(2)],
    [()=>D.giant(3),both(()=>D.walls(4),1.2,()=>bolts(3,1)),()=>hide(3),both(()=>D.spiral(),1.2,()=>bolts(4,.9)),()=>chop(4),both(()=>D.ring(3),.9,()=>D.aim(3,.9))],
    [both(()=>D.spiral(),1,()=>{D.aim(3,.7);return 0}),both(()=>hide(3),.5,()=>D.aim(3,1.5)),both(()=>chop(4),.55,()=>bolts(4,1.1)),both(()=>D.giant(3),.8,()=>bolts(4,1)),both(()=>D.lanes(!wide,{n:9}),.7,()=>D.ring(2))],
  ];
  const SAY=['二の折り。紙が、するどくなった','三の折り。もう、目では追えない','四の折り。空が、紙でうまっていく','終の折り。神が、こちらを見ている'];
  B.lose=(n,raw)=>{if(B.s==='rest'||B.s==='in'||B.s==='one'||B.done)return;B.left=max(GATE[B.ph],B.left-n);if(B.left<=GATE[B.ph])next()};
  e.hurt=(cut,pow)=>{const n=5+2*min(4,pow-1);A.snip(4);bump(4);e.inv=.13;for(let i=0;i<3;i++)slice({type:'bead',x:e.x+R(-.6,.6)*e.r,y:e.y+R(-.6,.6)*e.r,z:6,r:13,sc:1,sx:1,sy:1,rot:R(0,TAU),shape:SHAPE.sq,pal:PAL_GOD},randCut(e),null,.9);say(clamp(cut.px,50,W-50),clamp(e.y+e.r*.8,40,H-20),`-${(n/10).toFixed(1)}%`,16,{c:'#ffe58a',life:.6});gain();B.lose(n)};
  const clear=()=>{for(const o of FL){if(o.p)continue;o.calm=9;const a=R(0,TAU);o.u=(q,dt)=>{q.y-=540*dt;q.x+=cos(a)*90*dt;if(q.y<-40)q.gone=true}}scatter();HZ=[];BL=[];RG=[];B.q=[]};
  const next=()=>{
    clear();G.slowT=max(G.slowT,.7);G.flash=calm?.25:.6;G.flashC='255,250,230';bump(11);A.fin(16);P.safe=max(P.safe,2);for(const o of E)if(!o.dead&&!o.boss&&!o.free){o.quiet=true;o.onDie=null;later(.1,()=>kill(o,null,randCut(o)))}
    if(B.ph===4){last();return}B.ph++;B.i=0;D=dance(mk,B.at,vel());B.s='rest';B.w=1.5;B.fold=1;fadeScraps(.5);toast(SAY[B.ph-1],3.2);say(W/2,H*.4,`${100-20*B.ph}%`,50,{big:true,life:1.5,c:'#ffd23c'});A.chime([7,5,4,2]);
    later(1.3,()=>{if(P.st!=='dead'&&G.phase==='play'){G.picks=1;openPick()}})};
  const last=()=>{                                           // 神は、もとの1枚の白い紙にもどる
    go('one',99);A.play(null);B.left=1;e.dead=true;confetti(e.x,e.y,50,['#fffefa','#ffd23c','#ece5d6'],320,2.6);const o=spawn('sq',W/2,-40,{now:true,free:true,quiet:true,harm:false,pal:PAL_GOD,shape:SHAPE.sq,r:26});o.boss=true;o.vr=0;B.one=o;o.onDie=()=>{B.left=0;B.done=true;G.st.by.god=1;const q=META.rec.kami=META.rec.kami||{s:0,w:0};G.top={time:G.st.time,old:q.t9||0};q.n9=(q.n9||0)+1;q.win=(q.win||0)+1;q.t9=min(q.t9||1e9,G.st.time);saveMeta();party(o,['#fffefa','#ffd23c','#e8402a'])};later(.9,()=>toast('神は、一枚の白い紙にもどった',4))};
  const spotFar=m=>{for(let i=0;i<30;i++){const x=W*(.13+.74*G.r()),y=H*(.16+.68*G.r());if(hypot(x-P.x,y-P.y)>e.r+m&&hypot(x-e.x,y-e.y)>90)return[x,y]}return[e.x,e.y]};
  AI.god=()=>{};
  B.upd=dt=>{
    B.t+=dt;B.w-=dt;B.run(dt);
    if(B.s==='one'){const o=B.one;if(o&&!o.dead&&!o.mark){const u=clamp((99-B.w)/3,0,1);o.x=W/2+sin(B.t*.8)*46;o.y=lerp(-40,H*.42,1-(1-u)**3)+sin(B.t*1.6)*9;o.rot=sin(B.t*.9)*.5;o.inv=u<.9?.1:0}return}
    if(e.dead)return;if(B.s!=='in'&&!B.tp&&(B.mv-=dt)<0){B.mv=[3.2,2.8,2.6,2.2,1.8][B.ph];[B.tx,B.ty]=spotFar(80);if(B.ph>1){B.tp=.0001;zone(B.tx,B.ty,e.r*.8,{warn:.62,live:0,col:'255,226,130'});A.rustle(.3)}}
    e.rot=sin(B.t*1.1)*.07;e.sy=1+.03*sin(B.t*2.6);e.sx=1;if(B.fold>0){B.fold=max(0,B.fold-dt*1.4);e.sx=max(.06,abs(cos(B.fold*PI*2.5)))}
    if(B.s==='in'){const k=damp(1.6,dt);e.x+=(B.tx-e.x)*k;e.y+=(B.ty-e.y)*k}
    else if(B.tp){                                          // 折りたたむ → 消える → 開く
      const was=B.tp;B.tp+=dt/.42/soft();e.calm=max(e.calm,.35);if(was<1&&B.tp>=1){e.x=B.tx;e.y=B.ty;A.whoosh(e.x)}e.sx=max(.04,B.tp<1?1-B.tp:min(1,B.tp-1));if(B.tp>=2){B.tp=0;e.sx=1}}
    else{const dx=B.tx-e.x,dy=B.ty-e.y,d=hypot(dx,dy),v=B.ph>1?0:min(d,[62,78][B.ph]*dt);if(d>1){e.x+=dx/d*v;e.y+=dy/d*v}e.y+=cos(B.t*1.9)*9*dt}
    if(B.s==='in'){e.calm=1;if(B.w<0){toast('神は、一枚の紙でできている',3);go('rest',.7)}return}
    if(B.s==='rest'){if(B.w<0){const s=SET[B.ph],f=s[B.i++%s.length];go('act',f())}}
    else if(B.s==='act'&&B.w<0&&!HZ.some(h=>h.t<h.warn))go('rest',[.5,.36,.26,.18,.1][B.ph]);
    if(B.ph>1&&(B.sw-=dt)<0&&FL.length<[0,0,26,46,64][B.ph]*swK()){B.sw=[0,0,.34,.24,.18][B.ph];edgeSheet(hunt([0,0,120,150,180][B.ph]))}      // 三の折りからは、軽い紙も降ってくる
    helpers(B,dt,4);
  };
  B.draw=(c,l)=>{if(l||e.dead)return;const g=pic('gohi',104,104,q=>{const w=q.createRadialGradient(0,0,20,0,0,102);w.addColorStop(0,'rgba(255,226,130,.5)');w.addColorStop(1,'rgba(255,226,130,0)');q.fillStyle=w;q.fillRect(-104,-104,208,208);q.strokeStyle='rgba(255,226,130,.55)';q.lineWidth=1.6;for(let i=0;i<24;i++){const a=i/24*TAU,r=i%2?92:80;q.beginPath();q.moveTo(cos(a)*62,sin(a)*62);q.lineTo(cos(a)*r,sin(a)*r);q.stroke()}},.7);c.globalAlpha=.9;spinPic(c,g,e.x,e.y,B.t*.16,e.r/62*(1+.03*sin(B.t*3)));c.globalAlpha=1};
  return B;
}
BOSS.god={n:'神',f:bossGod};
