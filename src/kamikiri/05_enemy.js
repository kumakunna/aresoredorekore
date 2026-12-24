
/* ---------- 9. 敵 ---------- */
const KIND={
  sq:{n:'色紙',r:21,sp:44,pts:10},
  plane:{n:'紙飛行機',r:20,sp:340,pts:20,fly:1},
  frog:{n:'かえる',r:20,sp:0,pts:20},
  balloon:{n:'紙風船',r:23,sp:28,pts:15},
  shuriken:{n:'手裏剣',r:19,sp:135,pts:25,fly:1},
  yakko:{n:'やっこさん',r:22,sp:52,pts:30},
  kabuto:{n:'かぶと',r:26,sp:35,pts:40,hp:2},
  boat:{n:'二そう舟',r:24,sp:48,pts:20},
  boatS:{n:'小舟',r:15,sp:86,pts:15},
  tsuru:{n:'折り鶴',r:22,sp:120,pts:30,fly:1},
  semi:{n:'せみ',r:21,sp:0,pts:35},
  kitsune:{n:'きつね',r:21,sp:66,pts:45},
  sumo:{n:'紙ずもう',r:50,sp:0,pts:1200,fly:1},
  dan:{n:'段ボール',r:29,sp:38,pts:60,hp:4},
  gold:{n:'金の鶴',r:20,sp:185,pts:200,fly:1,harm:false},
  bead:{n:'鶴',r:18,sp:0,pts:25,fly:1},
  kusu:{n:'くす玉',r:56,sp:0,pts:1500,fly:1},
  kami:{n:'紙さま',r:100,sp:0,pts:5000,fly:1},
  roll:{n:'トイレットペーパー',r:42,sp:0,pts:1200,fly:1},paku:{n:'ぱくぱく',r:46,sp:0,pts:1500,fly:1},shiki:{n:'式神',r:27,sp:0,pts:300,fly:1},kirie:{n:'切り絵のカミキリ',r:30,sp:0,pts:3000,fly:1},
  senba:{n:'千羽鶴',r:118,sp:0,pts:5000,fly:1},printer:{n:'プリンター',r:112,sp:0,pts:9000,fly:1},page:{n:'印刷した紙',r:33,sp:0,pts:15,fly:1},hang:{n:'つまった紙',r:36,sp:0,pts:0,fly:1},
};
const PLAIN=new Set(['sq','plane','frog','balloon','shuriken','yakko','kabuto','boat','boatS','tsuru','semi','kitsune','dan']);      // ふつうに出てくる紙(ボスと、その手下のほか)
function spawn(type,x,y,o={}){
  const K=KIND[type],r=G.r,hue=G.mat.hue,a=hue[floor(r()*hue.length)],b=hue[(hue.indexOf(a)+1+floor(r()*(hue.length-1)))%hue.length];
  const e={type,K,x,y,r:K.r,sc:1,sx:1,sy:1,rot:0,z:0,vx:0,vy:0,vr:0,kx:0,ky:0,hp:K.hp||1,t:0,w:0,ph:r()*TAU,st:'drop',dt:.75,s:'',stun:0,pin:0,heat:0,fire:-1,inv:0,jolt:0,
    harm:K.harm!==false,pts:K.pts,fly:!!K.fly,shape:SHAPE[type]||SHAPE.sq,pal:pal(a),dead:false,mark:null};
  if(type==='sq'){e.shape=[SHAPE.sq,SHAPE.sq,SHAPE.sqB,SHAPE.sqC][floor(r()*4)];e.rot=r()*TAU;e.vr=(r()-.5)*1.6}
  if(type==='sq'&&!o.plain&&G.ply&&r()<G.ply){               // 重ね折り: 上から1枚ずつ切れる。エンドレスの奥では枚数がふえる
    const n=1+(G.thick?1+floor(r()*G.thick):0),hs=Array.from({length:n},()=>pal(hue[floor(r()*hue.length)]));e.under=hs.map(p=>({shape:SHAPE.sq,r:K.r,pal:p}));e.hp=n+1;e.pts=10+8*n;
    e.hurt=cut=>{const go=e.under.splice(0,max(1,e.under.length+1-e.hp)),q=go.pop();if(!q)return;slice({...e,under:null},cut,null,.8);for(const u of go.slice(0,3))slice({...e,under:null,pal:u.pal,shape:u.shape},cut,null,.8);A.snip(1+go.length);
      tip('ply','重なった紙は、1回で上の1枚だけ切れる。「千枚通し」や「断裁機」があると、まとめて切れる');e.pal=q.pal;e.shape=SHAPE.sq;e.kx=cut.dx*150;e.ky=cut.dy*150;e.stun=.2}}
  if(type==='semi')e.pal=PAL_SEMI;if(type==='kitsune')e.pal=PAL_KITSUNE;
  if(type==='shuriken')e.pal=pal2(a,b);
  if(type==='balloon'){e.pal=PAL_BALLOON;e.vr=(r()-.5)*1.2;e.onDie=D=>blast(e.x,e.y,88,D)}
  if(type==='kabuto'){e.pal=[...pal2(a,'#ffcf3a').slice(0,5),'#fff6d8'];e.hurt=cut=>{A.clang();e.kx=cut.dx*260;e.ky=cut.dy*260;e.stun=.35;
    slice({...e,shape:HORN},cut,null,.9);e.shape=SHAPE.kabutoIn;e.r=22*(MD().big||1);confetti(e.x,e.y,5,['#ffcf3a',CREAM],150)}}
  if(type==='dan'){e.pal=PAL_DAN;e.hp=3+floor(max(0,paceOf(G.wave)-12)/3);e.hurt=cut=>{A.noise(520,.12,.7,{type:'lowpass'});A.noise(2400,.05,.25);e.kx=cut.dx*170;e.ky=cut.dy*170;confetti(e.x,e.y,5,PAL_DAN,150)}}
  if(type==='boat')e.onDie=(D,cut)=>{const c=cut||randCut(e);for(const g of[1,-1])spawn('boatS',clamp(e.x+c.nx*g*16,20,W-20),clamp(e.y+c.ny*g*16,20,H-20),{now:true,inv:.32,calm:.6,pal:e.pal,kx:c.nx*g*330,ky:c.ny*g*330,stun:.3,shape:SHAPE.boat})};
  if(type==='tsuru'||type==='bead')e.rot=r()*TAU;
  if(type==='gold'){e.pal=PAL_GOLD;e.shape=SHAPE.tsuru;e.free=true;e.onDie=()=>{A.chime([4,5,7,9]);confetti(e.x,e.y,22,['#ffd23c','#fff0a6','#fff'],220);if(P.hp<P.hpMax){P.hp++;say(e.x,e.y-34,'体力 +1',17,{c:'#c9ef5a'})}}}
  if(!o.free&&!o.now&&lv('fusen')&&r()<[0,.1,.16,.22][lv('fusen')])e.note=true;
  if(MD().big&&PLAIN.has(type))e.r*=MD().big;Object.assign(e,o);if(o.now)e.st='live';
  if(MD().boom&&PLAIN.has(type)&&type!=='balloon'&&!e.strand&&!e.boss&&!e.free&&G.run){const die=e.onDie;e.onDie=(D,cut)=>{die?.(D,cut);burst(e,MD().boom,D)}}      // 今週のお題「はじける紙」
  E.push(e);return e;
}
function blast(x,y,r,D){                                    // 紙風船の破裂。となりの風船にも伝わる
  A.pop();bump(6);FX.push({k:'burst',x,y,r,t:0,life:.3});confetti(x,y,10,PAL_BALLOON,230);
  const C=D||newCut();areaMark(x,y,r,C).forEach((e,i)=>{const m=e.mark;later(.06+i*.04,()=>damage(e,C,m,1))});
}
const shoot=(x,y,a,v,col=CREAM)=>BL.push({x,y,vx:cos(a)*v,vy:sin(a)*v,rot:a,vr:R(-7,7),t:0,col});
const steer=(e,sp,k,dt,off=0)=>{const a=atan2(P.y-e.y,P.x-e.x)+off,q=damp(k,dt);e.vx+=(cos(a)*sp-e.vx)*q;e.vy+=(sin(a)*sp-e.vy)*q;e.x+=e.vx*dt;e.y+=e.vy*dt};
function edgeSpot(e){                                       // プレイヤーから離れたマットの端
  for(let i=0;i<14;i++){const s=floor(G.r()*4),u=.12+G.r()*.76;e.x=s<2?u*W:s===2?20:W-20;e.y=s>1?u*H:s===0?20:H-20;if(hypot(e.x-P.x,e.y-P.y)>190)break}
  e.rot=atan2(P.y-e.y,P.x-e.x);e.pop=.25;
}
const AI={
  sq(e,dt){steer(e,e.K.sp*G.spd*(.75+.75*max(0,sin(e.t*3.1+e.ph))),3,dt);e.rot+=e.vr*dt},
  plane(e,dt){
    if(!e.s){e.s='aim';e.w=1.1}
    e.w-=dt;
    if(e.s==='aim'){if(e.w>.3)e.rot=turn(e.rot,atan2(P.y-e.y,P.x-e.x),3.4*dt);if(e.w<=0){e.s='go';A.noise(2600,.16,.1,{to:900})}}
    else if(e.s==='go'){const v=e.K.sp*(.8+.2*G.spd)*dt;e.x+=cos(e.rot)*v;e.y+=sin(e.rot)*v;if(e.x<-46||e.y<-46||e.x>W+46||e.y>H+46){e.s='off';e.w=left()<4?.25:.5+G.r()*.7}}
    else if(e.w<=0){edgeSpot(e);e.s='aim';e.w=1.05}
  },
  frog(e,dt){
    const a=atan2(P.y-e.y,P.x-e.x);if(!e.s){e.s='sit';e.w=.4+G.r()*.9;e.rot=a}
    if(e.s==='sit'){e.rot=turn(e.rot,a,3*dt);e.w-=dt;e.sx=e.sy=1;if(e.w<0){e.s='low';e.w=.28}}
    else if(e.s==='low'){e.w-=dt;e.sx=.82;e.sy=1.12;if(e.w<0){const d=min(150,hypot(P.x-e.x,P.y-e.y)+30),b=a+(G.r()-.5)*.5;e.s='hop';e.w=0;e.rot=b;e.x0=e.x;e.y0=e.y;e.x1=clamp(e.x+cos(b)*d,24,W-24);e.y1=clamp(e.y+sin(b)*d,24,H-24)}}
    else{e.w=min(1,e.w+dt*G.spd/.44);e.x=lerp(e.x0,e.x1,e.w);e.y=lerp(e.y0,e.y1,e.w);e.z=sin(PI*e.w)*25;e.sx=1.14;e.sy=.9;if(e.w>=1){e.z=0;e.s='sit';e.w=(.85+G.r()*.7)/G.spd}}
  },
  balloon(e,dt){steer(e,e.K.sp*G.spd,1.6,dt,sin(e.t*1.7+e.ph)*.7);e.rot+=e.vr*dt;e.sc=1+sin(e.t*2.6+e.ph)*.05},
  shuriken(e,dt){
    if(!e.s){e.s='go';e.a=atan2(P.y-e.y,P.x-e.x)+(G.r()-.5)}
    const v=e.K.sp*G.spd*dt;e.x+=cos(e.a)*v;e.y+=sin(e.a)*v;e.rot+=9*dt;
    if(e.x<18&&cos(e.a)<0||e.x>W-18&&cos(e.a)>0)e.a=PI-e.a;if(e.y<18&&sin(e.a)<0||e.y>H-18&&sin(e.a)>0)e.a=-e.a;
  },
  yakko(e,dt){
    if(!e.s){e.s='go';e.w=1.4+G.r();e.sg=G.r()<.5?-1:1}
    const a=atan2(P.y-e.y,P.x-e.x),d=hypot(P.x-e.x,P.y-e.y),m=clamp((d-195)/60,-1,1),sp=e.K.sp*G.spd,q=damp(2.5,dt);
    e.vx+=((cos(a)*m-sin(a)*e.sg*.55)*sp-e.vx)*q;e.vy+=((sin(a)*m+cos(a)*e.sg*.55)*sp-e.vy)*q;e.x+=e.vx*dt;e.y+=e.vy*dt;
    if(e.x<30||e.x>W-30||e.y<30||e.y>H-30)e.sg*=-1;
    e.w-=dt;e.rot=sin(e.t*3+e.ph)*.07;e.warn=e.w<.5;e.sx=e.warn?1.12+.08*sin(e.w*50):1;if(e.w<=0){shoot(e.x,e.y-6,a,158*(.8+.2*G.spd));A.noise(3000,.06,.12);e.w=(2.5+G.r()*.9)/G.spd}
  },
  kabuto(e,dt){steer(e,e.K.sp*G.spd,2,dt);e.rot=sin(e.t*2+e.ph)*.06},
  dan(e,dt){steer(e,e.K.sp*G.spd,1.6,dt);e.rot=sin(e.t*1.4+e.ph)*.1},
  boat(e,dt){steer(e,e.K.sp*G.spd,2.2,dt,sin(e.t*2+e.ph)*.8);e.rot=sin(e.t*3+e.ph)*.16},
  boatS(e,dt){steer(e,e.K.sp*G.spd,2.8,dt,sin(e.t*2.4+e.ph)*.5);e.rot=sin(e.t*5+e.ph)*.2},
  semi(e,dt){                                               // とまって鳴く。音の波に当たるとダメージ
    const go=()=>{let x=e.x,y=e.y;for(let i=0;i<12;i++){const a=G.r()*TAU,d=130+G.r()*110;x=clamp(P.x+cos(a)*d,30,W-30);y=clamp(P.y+sin(a)*d,30,H-30);if(hypot(x-P.x,y-P.y)>115)break}e.s='fly';e.w=0;e.x0=e.x;e.y0=e.y;e.x1=x;e.y1=y};
    if(!e.s)go();
    if(e.s==='fly'){e.w=min(1,e.w+dt*G.spd/.75);const u=e.w*e.w*(3-2*e.w);e.x=lerp(e.x0,e.x1,u);e.y=lerp(e.y0,e.y1,u);e.z=sin(PI*e.w)*22;e.rot=sin(e.t*30)*.08;if(e.w>=1){e.z=0;e.rot=0;e.s='sit';e.w=1.5;e.n=0}}
    else{e.w-=dt*G.spd;e.warn=e.w<.75;e.sx=e.warn?1+.07*sin(e.w*70):1;if(e.w<=0){wave(e.x,e.y,138,150,e);A.cry();e.w=1.9;if(++e.n>=2)go()}}
  },
  kitsune(e,dt,dtR){                                        // ねらわれ続けると、ひょいとよける
    e.cool=max(0,(e.cool||0)-dtR);
    if(e.jt>0){e.jt-=dtR;e.x+=e.jx*dtR;e.y+=e.jy*dtR;e.sx=.8;return}e.sx=1;
    steer(e,e.K.sp*G.spd,2.6,dt,sin(e.t*2.3+e.ph)*1.1);e.rot=sin(e.t*3)*.08;
    e.eye=e.hi&&P.hold&&P.aim?(e.eye||0)+dtR:0;
    if(e.eye>(G.touch?.7:.42)&&!e.cool){const a=P.aim,s=G.r()<.5?-1:1;e.jx=-a.dy*s*560;e.jy=a.dx*s*560;e.jt=.17;e.cool=2.6;e.eye=0;A.whoosh();say(e.x,e.y-26,'ひらり',14,{c:'#ffd9a8',life:.6});for(let i=0;i<7;i++)PT.push({k:'e',x:e.x+R(-12,12),y:e.y+R(-12,12),z:0,vx:R(-30,30),vy:R(-30,30),vz:10,rot:0,vr:0,f:0,vf:0,s:R(4,8),col:'rgba(255,255,255,.7)',t:0,life:.4})}
  },
  tsuru(e,dt){e.rot=turn(e.rot,atan2(P.y-e.y,P.x-e.x)+sin(e.t*1.3+e.ph)*.5,2.0*G.spd*dt);const v=e.K.sp*G.spd*dt;e.x+=cos(e.rot)*v;e.y+=sin(e.rot)*v;e.sy=.74+.26*cos(e.t*10+e.ph)},
  gold(e,dt){if(!e.s){e.s='go';e.dir=G.r()<.5?1:-1;e.x=e.dir>0?-40:W+40;e.y0=H*(.25+G.r()*.5)}
    e.x+=e.dir*e.K.sp*dt;e.y=e.y0+sin(e.t*3.2)*52;e.rot=atan2(cos(e.t*3.2)*166,e.dir*e.K.sp);e.sy=.74+.26*cos(e.t*12);if(Math.random()<dt*20)PT.push({k:'e',x:e.x,y:e.y,z:2,vx:R(-12,12),vy:R(-12,12),vz:20,rot:0,vr:0,f:0,vf:0,s:R(1.5,3),col:'#ffe58a',t:0,life:.6});
    if(e.x<-60||e.x>W+60)e.dead=true},
  bead(e){e.sy=.74+.26*cos(e.t*11+e.ph)},
  kusu(){},kami(){},sumo(){},
};
/* 広がる輪(せみの声・四股の衝撃)。輪に当たる瞬間だけ危ない。切り抜けていれば当たらない */
const wave=(x,y,R,v,src)=>RG.push({x,y,r:14,R,v,src,hit:false});
const trapped=(x,y,q)=>E.find(e=>canCut(e)&&!e.free&&hypot(e.x-x,e.y-y)<(e.rect?min(e.hw,e.hh):e.r)+q);
function updGear(dt,dtR){                                   // 音の波と、置いた文房具
  for(const g of RG){g.r+=g.v*dt;if(g.r>g.R){g.dead=true;continue}
    if(!g.hit&&abs(hypot(P.x-g.x,P.y-g.y)-g.r)<6+P.r&&P.st==='idle'&&!guarded()){g.hit=true;hurt(g.src)}}
  RG=RG.filter(g=>!g.dead);if(!G.run)return;
  for(let i=TK.length-1;i>=0;i--){const k=TK[i];k.t+=dt;if(k.t>14){TK.splice(i,1);continue}if(k.t<.25)continue;       // 画びょう
    const e=trapped(k.x,k.y,7);if(e){TK.splice(i,1);A.noise(5200,.05,.3);FX.push({k:'wave',x:k.x,y:k.y,r:30,t:0,life:.2});damage(e,null,null,1)}}
  for(let i=ST.length-1;i>=0;i--){const g=ST[i];g.t+=dt;if(g.t>6||g.n<=0){ST.splice(i,1);continue}if(g.t<.25)continue;   // たこ糸
    for(const e of E){if(!canCut(e)||e.free)continue;const s=g.segs.find(s=>segHit(e,s.x1,s.y1,s.x2,s.y2,2));if(!s)continue;A.noise(6400,.05,.25,{q:3});g.t=max(g.t,.1);damage(e,null,{nx:-s.dy,ny:s.dx,dx:s.dx,dy:s.dy,px:s.x1,py:s.y1},1);if(--g.n<=0)break}}
  if(lv('kaza')&&P.st!=='dead'){P.ka+=dt*2.7;for(const i of[0,1]){P.kz[i]-=dt;if(P.kz[i]>0)continue;const[x,y]=kzAt(i),e=trapped(x,y,11);if(e){P.kz[i]=.65;A.noise(4200,.06,.3);damage(e,null,null,1)}else if(FL.length&&reap(null,o=>hypot(o.x-x,o.y-y)<20))P.kz[i]=.3}}
  if(G.shT>0&&(G.shT-=dtR)<=0){A.chime([4,7]);if(P.st!=='dead')say(P.x,P.y-36,'シュレッダー OK',15,{c:'#ffe14a',life:1})}
  if(SH){const D=SH.D;SH.u+=dtR/.85;const p=lerp(-30,(SH.x?W:H)+30,SH.u),c=SH.x?{nx:0,ny:1,dx:1,dy:0}:{nx:1,ny:0,dx:0,dy:1};
    for(const e of E)if((SH.x?e.x:e.y)<p&&canCut(e)&&!D.set.has(e)){mark(e,D,{...c,px:e.x+R(-5,5),py:e.y+R(-5,5),pow:2});const m=e.mark;later(.02,()=>damage(e,D,m,2))}
    if(FL.length)reap(D,o=>(SH.x?o.x:o.y)<p,{...c,px:p,py:p});
    for(const b of BL)if((SH.x?b.x:b.y)<p)b.dead=true;for(const g of RG)if((SH.x?g.x:g.y)<p)g.dead=true;bump(3);if(SH.u>=1)SH=null}
}
const kzAt=i=>{const a=P.ka+i*PI;return[P.x+cos(a)*62,P.y+sin(a)*62]};
function magnet(segs,dtR){                                  // ねらっている線へ、近くの紙を引きよせる
  const m=lv('jishaku');if(!m||G.phase!=='play')return;const q=[0,58,84,112][m],v=[0,62,82,108][m]*dtR;
  for(const e of E){if(!canCut(e)||e.boss||e.strand||e.free)continue;let b=null,bd=1e9;for(const s of segs){const t=clamp((e.x-s.x1)*s.dx+(e.y-s.y1)*s.dy,min(46,s.len),s.len),x=s.x1+s.dx*t,y=s.y1+s.dy*t,d=hypot(x-e.x,y-e.y);if(d<bd){bd=d;b=[x,y]}}
    if(bd>2&&bd<q+e.r){const k=min(bd,v)/bd;e.x+=(b[0]-e.x)*k;e.y+=(b[1]-e.y)*k}}
}
const glued=e=>{for(const g of GL)for(const s of g.segs){const t=clamp((e.x-s.x1)*s.dx+(e.y-s.y1)*s.dy,0,s.len),q=16+e.r*.5;if((s.x1+s.dx*t-e.x)**2+(s.y1+s.dy*t-e.y)**2<q*q)return true}return false};
const touching=e=>{if(e.z>18)return false;
  if(e.rect){const c=cos(e.rot),s=sin(e.rot),x=P.x-e.x,y=P.y-e.y;return abs(x*c+y*s)<e.hw*.92+5&&abs(y*c-x*s)<e.hh*.92+5}
  const q=e.r*e.sc*(e.strand?.5:.68)+P.r;return(e.x-P.x)**2+(e.y-P.y)**2<q*q};
const inMat=e=>e.x>=-6&&e.y>=-6&&e.x<=W+6&&e.y<=H+6;          // マットの中にいるか
function updEnemy(e,dt,dtR){
  if(e.dead||e.mark)return;
  if(e.inv>0)e.inv-=dt;if(e.jolt>0)e.jolt-=dtR;if(e.pop>0)e.pop-=dt;
  if(e.calm>0)e.calm-=dt;
  if(e.st==='drop'){
    e.dt-=dt;keepOff(e,dtR);if(e.dt<=0){e.st='live';e.t=0;e.calm=max(e.calm||0,e.boss?1:.3);e.landed?.();if(e.boss)shove(e)}return}
  e.t+=dt;
  if(e.kx||e.ky){e.x+=e.kx*dt;e.y+=e.ky*dt;const q=exp(-6*dt);e.kx*=q;e.ky*=q;if(abs(e.kx)+abs(e.ky)<4)e.kx=e.ky=0}
  if(e.fire>=0){                                            // 燃えている
    e.fire+=max(dt,dtR*.6);if(Math.random()<dtR*26)PT.push({k:'e',x:e.x+R(-e.r,e.r)*.7,y:e.y+R(-e.r,e.r)*.7,z:0,vx:R(-14,14),vy:R(-50,-16),vz:26,rot:0,vr:0,f:0,vf:0,s:R(2,4.6),col:pickR(['#ffb03a','#ff7a1f','#ffe07a']),t:0,life:.45});
    if(!e.lit&&e.fire>.42){e.lit=true;const k=[0,.55,.85,.95][lv('megane')]||.5;for(const o of E)if(o!==e&&canCut(o)&&o.fire<0&&!o.boss&&hypot(o.x-e.x,o.y-e.y)<e.r+o.r+14&&G.r()<k)o.fire=0}
    if(e.fire>.95&&!e.boss){damage(e,null,null,9,'ash');return}
  }
  if(!e.boss&&!e.strand){
    if(!inMat(e)){e.stun=e.pin=0;if(!e.free&&(e.lost=(e.lost||0)+dt)>2.4){e.lost=0;e.kx=e.ky=e.vx=e.vy=0;e.s='';edgeSpot(e)}}else e.lost=0;   // 外では止まらない。長く戻れない時は端へ戻す
    if((e.stun>0||e.pin>0)&&e.type==='frog'&&e.z>0){e.z=max(0,e.z-dt*90);e.s='sit';e.w=.6}
    if(e.stun>0)e.stun-=dt;else if(e.pin>0)e.pin-=dt;else AI[e.type]?.(e,dt*(!e.fly&&GL.length&&glued(e)?.36:1),dtR);
    if(!e.fly){e.x=clamp(e.x,e.r*.8,W-e.r*.8);e.y=clamp(e.y,e.r*.8,H-e.r*.8)}else if(e.type==='shuriken'||e.type==='tsuru'){e.x=clamp(e.x,4,W-4);e.y=clamp(e.y,4,H-4)}
  }else if(e.rc)e.rc(e,dt);else if(e.type==='bead')AI.bead(e);
  if(e.harm&&!(e.calm>0)&&touching(e))hurt(e);
}
const reach=e=>e.rect?hypot(e.hw,e.hh)*.82:e.r;             // 中心からのおおよその大きさ
function keepOff(e,dt){                                     // 落ちてくる場所をプレイヤーからずらす
  if(e.btn||e.type==='letter')return;const m=reach(e)+P.r+(e.boss?46:18);let dx=e.x-P.x,dy=e.y-P.y,d=hypot(dx,dy);if(d>=m)return;
  const x0=e.x,y0=e.y,go=min(m-d,420*dt),b=min(e.r*.8,40);if(d<1){dx=W/2-P.x||1;dy=H/2-P.y;d=hypot(dx,dy)||1}
  e.x=clamp(e.x+dx/d*go,b,W-b);e.y=clamp(e.y+dy/d*go,b,H-b);
  if(hypot(e.x-x0,e.y-y0)<go*.4){const a=atan2(H/2-P.y,W/2-P.x);e.x=clamp(x0+cos(a)*go,b,W-b);e.y=clamp(y0+sin(a)*go,b,H-b)}   // すみに詰まったら中央側へ
}
function shove(e){                                          // ボスの着地の風圧で、近くのプレイヤーを押し出す
  let dx=P.x-e.x,dy=P.y-e.y,d=hypot(dx,dy);const m=reach(e)+40;if(d>m)return;if(d<1){dx=W/2-e.x||1;dy=H/2-e.y;d=hypot(dx,dy)||1}P.vx=dx/d*(m-d+30)*7;P.vy=dy/d*(m-d+30)*7;
}
const farSpot=(l)=>l.reduce((a,b)=>hypot(b[0]-P.x,b[1]-P.y)>hypot(a[0]-P.x,a[1]-P.y)?b:a);   // 候補のうちプレイヤーから一番遠い場所
function separate(){                                        // 重なった敵どうしを少し離す
  const a=E.filter(e=>!e.dead&&!e.mark&&!e.fly&&e.st==='live'&&e.z<2);
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const p=a[i],q=a[j],dx=q.x-p.x,dy=q.y-p.y,m=(p.r+q.r)*.9,d2=dx*dx+dy*dy;if(d2<m*m&&d2>.01){const d=sqrt(d2),k=(m-d)*.16/d;p.x-=dx*k;p.y-=dy*k;q.x+=dx*k;q.y+=dy*k}}
}
const sting=()=>G.mode==='endless'||G.mode==='hless'||G.endless?1+floor(max(0,G.wave-6)/15):coSting();    // エンドレスの奥と、協力ボスラッシュの終わりの方では、1回で減る体力もふえる
function hurt(src){
  if(P.st==='dash'||guarded()||G.phase!=='play'||P.st==='dead')return;
  if(RC){raceHit(src);return}
  if(P.sh>0){                                               // 両面テープの盾が身代わりになる
    P.sh--;P.inv=1;A.clang();bump(7);FX.push({k:'wave',x:P.x,y:P.y,r:110,t:0,life:.3});confetti(P.x,P.y,14,[CREAM,'#5cc4f2','#ffb81c'],190);
    for(const e of E)if(!e.dead&&!e.boss&&!e.strand&&!e.fly){const l=hypot(e.x-P.x,e.y-P.y)||1;if(l<110){e.kx=(e.x-P.x)/l*330;e.ky=(e.y-P.y)/l*330;e.stun=max(e.stun,.4)}}puff(130,520,.8);return}
  const pain=min(P.hp,sting());P.hp-=pain;P.inv=CFG.inv;G.st.hurt++;G.chain=0;G.freeze=.15;G.flash=calm?.25:.55;G.flashC='210,40,20';bump(15);A.hurt();buzz(60);
  FX.push({k:'wave',x:P.x,y:P.y,r:140,t:0,life:.36});
  for(const e of E)if(!e.dead&&!e.boss&&!e.strand&&!e.fly){const l=hypot(e.x-P.x,e.y-P.y)||1;if(l<140){e.kx=(e.x-P.x)/l*380;e.ky=(e.y-P.y)/l*380;e.stun=max(e.stun,.5)}}
  for(const b of BL)if(hypot(b.x-P.x,b.y-P.y)<170)b.dead=true;for(const g of RG)g.hit=true;for(const o of FL)if(!o.p&&hypot(o.x-P.x,o.y-P.y)<60)o.gone=true;puff(170,620,1);
  confetti(P.x,P.y,8,['#17161a','#fff'],170);
  if(P.hp>0){say(P.x,P.y-32,'体力 -'+pain,20,{c:'#ff6a4a',life:1});return}
  if(lv('tape')){say(P.x,P.y-36,'修正テープ!',26,{life:1.7,big:true});G.tools.tape=0;P.hp=1;P.inv=3;G.flash=1;G.flashC='255,255,255';BL.length=0;for(const e of E)if(canCut(e)&&!e.boss&&!e.strand)e.stun=1.6;puff(300,900,1.6);A.chime([0,2,4,7,9]);toast('修正テープを使って、ダメージをなかったことにした');return}
  die(src);
}

/* ---------- 10. ボス ---------- */
const bossK=()=>clamp(min(W,H)/470,.74,1);                  // せまい画面ではボスも小さくする
/* 鶴: ひもでつながった鶴の列。途中を切ると後ろが新しい列になる */
function bossTsuru(L){
  const N=12+L*5,M=8+L*4,X=round((N+M*2)*(bossMul()-1)),B={name:'鶴',st:[],t:0,wait:M*2+X,total:N+M*2+X,done:false,help:5};      // X=協力の時に、人数の分だけふえる鶴
  const left=()=>B.st.reduce((a,s)=>a+s.c.length,0)+B.wait;B.ratio=()=>left()/B.total;B.label=()=>`鶴 のこり${left()}羽`;
  const cut=e=>{const s=e.strand,i=s.c.indexOf(e);if(i<0)return;const back=s.c.slice(i+1);s.c.length=i;
    if(back.length){const t=s.tr.slice((i+1)*6);const n={c:back,tr:t,x:back[0].x,y:back[0].y,m:0,a:atan2(t[0][1]-t[1][1],t[0][0]-t[1][0])+(G.r()-.5),sp:s.sp+9,ph:G.r()*TAU,dive:0,dt:1.5+G.r()*3};back.forEach(b=>b.strand=n);B.st.push(n)}
    B.st=B.st.filter(q=>q.c.length)};
  const add=(n,side)=>{const p=[[-30,H*.3,0],[W+30,H*.7,PI],[W*.3,-30,PI/2],[W*.7,H+30,-PI/2]][side],s={c:[],tr:[],x:p[0],y:p[1],m:0,a:p[2],sp:(98+L*24),ph:G.r()*TAU,dive:0,dt:3.5+G.r()*2};
    for(let k=0;k<n*6+12;k++)s.tr.push([p[0]-cos(p[2])*k*5,p[1]-sin(p[2])*k*5]);
    for(let i=0;i<n;i++){const e=spawn('bead',s.tr[i*6][0],s.tr[i*6][1],{now:true,shape:SHAPE.tsuru});e.strand=s;e.onDie=()=>cut(e);s.c.push(e)}B.st.push(s)};
  add(N,W>H?(P.x<W/2?1:0):(P.y<H/2?3:2));                   // プレイヤーと反対側から入ってくる
  B.aid=x=>{B.ow=(B.ow||0)+x*B.total;while(B.ow>=1){B.ow--;const c=B.st.flatMap(s=>s.c).filter(e=>!e.dead&&!e.mark);if(B.wait&&c.length<5){B.wait--;continue}const e=c[c.length-1];if(!e)return;e.quiet=true;kill(e,null,randCut(e))}};      // 友だちが切った分
  B.upd=dt=>{
    B.t+=dt;
    if(B.wait&&left()-B.wait<=3){const m=min(M*2,B.wait);B.wait-=m;add(ceil(m/2),W>H?1:3);if(m>1)add(floor(m/2),W>H?0:2);A.rustle()}
    for(const s of B.st){
      if(s.c.some(e=>e.mark))continue;const h=s.c[0],slow=h.pin>0||h.stun>0?0:1;for(const e of s.c){if(e.pin>0)e.pin-=dt;if(e.stun>0)e.stun-=dt}
      s.dt-=dt;if(s.dt<0){s.dive=.95;s.dt=4+G.r()*3}s.dive-=dt;
      const out=s.x<0||s.y<0||s.x>W||s.y>H,want=atan2(P.y-s.y,P.x-s.x)+(out?0:sin(B.t*1.5+s.ph)*(s.dive>0?.05:1));
      s.a=turn(s.a,want,(s.dive>0?2.8:2)*dt);const v=s.sp*(s.dive>0?1.9:1)*dt*slow;s.x+=cos(s.a)*v;s.y+=sin(s.a)*v;s.m+=v;
      while(s.m>=5){s.m-=5;s.tr.unshift([s.x-cos(s.a)*s.m,s.y-sin(s.a)*s.m])}s.tr.length=min(s.tr.length,s.c.length*6+14);
      s.c.forEach((e,i)=>{if(!i){e.x=s.x;e.y=s.y;e.rot=s.a;e.warn=s.dive>.55;return}const k=min(i*6,s.tr.length-1),p=s.tr[k],q=s.tr[max(0,k-1)],u=s.m/5;e.x=lerp(p[0],q[0],u);e.y=lerp(p[1],q[1],u);e.rot=atan2(q[1]-p[1],q[0]-p[0])});
    }
    helpers(B,dt,3);if(!left())B.done=true;
  };
  return B;
}
const helpers=(B,dt,n)=>{B.help-=dt;if(B.help<0){B.help=6;if(E.filter(e=>!e.dead&&!e.strand&&!e.boss).length<3)spawnGroup({list:Array(n).fill('sq'),form:'line'})}};

/* くす玉: 転がる → 紙ふぶきをまく → なかまを出す、のくり返し */
function bossKusu(L){
  const low=P.y<H/2,e=spawn('kusu',W/2,low?H+70:-70,{now:true,boss:true,pal:PAL_KUSU,harm:true,calm:2,r:56*bossK()});        // プレイヤーと反対側から転がってくる
  e.hp=e.hpM=(32+L*14)*bossMul();e.shape=kusuShape(12);
  const B={name:'くす玉',e,t:0,i:0,s:'in',w:1.3,done:false,ratio:()=>max(0,e.hp)/e.hpM,label:()=>'くす玉',help:9};
  const go=(s,w)=>{B.s=s;B.w=w},rage=()=>e.hp<e.hpM*.5;
  e.hurt=(cut,pow)=>{A.snip(3);A.noise(900,.09,.4);bump(4);if(rage()&&!B.gold){B.gold=true;spawn('gold',0,0,{now:true})}const k=max(0,ceil(e.hp/e.hpM*12)),now=e.shape.f.length;e.shape=kusuShape(k);
    const lost=(now-e.shape.f.length)/2;for(let i=0;i<max(1,lost);i++){const a=R(0,TAU),f=xform([[pickR([0,4]),.34,0,.7,-.2,1,0],[pickR([2,6]),.34,0,1,0,.7,.2]].map(orient),e.r,e.r,a);addPiece(f,{x:e.x,y:e.y,z:8,vx:cos(a)*R(90,190),vy:sin(a)*R(90,190),vz:R(150,260),vr:R(-5,5),pal:e.pal,by:null})}
    confetti(e.x,e.y,7,e.pal,180);G.score+=round(60*stat.mult()*P.bug.mult)};
  e.onDie=()=>{B.done=true;META.kusu++;saveMeta();for(let i=0;i<5;i++)later(i*.12,()=>confetti(e.x+R(-40,40),e.y+R(-40,40),26,[...PAL_KUSU.slice(0,3),'#ffc62b','#5cc4f2','#b7dc3c'],330,2.4));G.scroll={x:e.x,y:e.y,t:0};A.chime([0,2,4,5,7,9])};
  B.upd=dt=>{
    if(e.dead||e.mark)return;const k=(1+L*.12)*(rage()?1.2:1);B.t+=dt;B.w-=dt*(B.s==='roll'?1:k);
    const a=atan2(P.y-e.y,P.x-e.x);e.sc+=(1-e.sc)*damp(8,dt);
    if(B.s==='in'){e.y=lerp(e.y,H*(low?.7:.3),damp(2.6,dt));e.rot+=dt;if(B.w<0)go('float',1)}
    else if(B.s==='float'){e.x+=cos(a)*44*k*dt;e.y+=sin(a)*44*k*dt;e.rot+=dt*.7;
      if(B.w<0){const n=['roll','burst','spawn','burst'][B.i++%4];if(n==='roll')go('tele',.75);else if(n==='burst')go('swell',.65);else go('open',.5)}}
    else if(B.s==='tele'){if(B.w>.28)B.a=a;e.x+=sin(B.t*70)*.9;if(B.w<0){go('roll',1.15);A.noise(300,.5,.4,{to:700,type:'lowpass'})}}
    else if(B.s==='roll'){const v=(430+L*40)*dt;e.x+=cos(B.a)*v;e.y+=sin(B.a)*v;e.rot+=v/e.r;const m=e.r*.8;
      if(e.x<m&&cos(B.a)<0||e.x>W-m&&cos(B.a)>0){B.a=PI-B.a;bump(5);A.slam()}if(e.y<m&&sin(B.a)<0||e.y>H-m&&sin(B.a)>0){B.a=-B.a;bump(5);A.slam()}if(B.w<0)go('float',1.3)}
    else if(B.s==='swell'){e.sc=1.1+.06*sin(B.t*40);if(B.w<0){const n=rage()?16:13,o=G.r()*TAU,f=q=>{for(let i=0;i<n;i++)shoot(e.x+cos(i/n*TAU+o+q)*30,e.y+sin(i/n*TAU+o+q)*30,i/n*TAU+o+q,128,pickR(['#fffdf7','#ffe08a','#ffb3c8']))};f(0);A.pop();if(rage())later(.38,()=>{if(!e.dead)f(PI/n)});go('float',1.5)}}
    else if(B.s==='open'){e.sc=.88;if(B.w<0){A.rustle(.3);for(let i=0;i<4+L;i++){const q=i/(4+L)*TAU+G.r();spawn(i===0?'balloon':'sq',clamp(e.x+cos(q)*115,30,W-30),clamp(e.y+sin(q)*115,30,H-30),{dt:.5})}go('float',1.5)}}
    const m=e.r*.8;if(B.s!=='in'){e.x=clamp(e.x,m,W-m);e.y=clamp(e.y,m,H-m)}
    helpers(B,dt,3);
  };
  return B;
}

const KAMI=[{n:'A0',l:236,hp:10},{n:'A1',l:168,hp:10},{n:'A2',l:120,hp:8},{n:'A3',l:86,hp:7},{n:'A4',l:62,hp:6},{n:'A5',l:46,hp:1},{n:'A6',l:36,hp:1},{n:'A7',l:28,hp:1}];
/* 紙ずもう: トントンと寄ってきて、突っぱりと四股で攻める。切ると押し返せて、マットの外へ出せば「押し出し」で勝ち */
function bossSumo(L){
  const Z=bossK(),[bx,by]=farSpot([[W/2,H*.3],[W/2,H*.7],[W*.27,H/2],[W*.73,H/2]]),e=spawn('sumo',bx,by,{boss:true,pal:PAL_SUMO,dt:1.5,r:50*Z});e.hp=e.hpM=(20+L*11)*bossMul();
  const B={name:'紙ずもう',e,s:'stand',w:1.2,i:0,st:0,t:0,push:0,done:false,help:6,ratio:()=>max(0,e.hp)/e.hpM,label:()=>'紙ずもう'};
  const go=(s,w)=>{B.s=s;B.w=w},k=1+L*.14;
  e.landed=()=>{A.slam();bump(9);confetti(e.x,e.y,10,[CREAM,'#e6dfcf'],220);say(e.x,e.y-e.r-18,'はっけよい',20,{life:1.2})};
  e.hurt=(cut,pow)=>{A.snip(3);A.noise(700,.1,.5,{type:'lowpass'});bump(4);const h=(e.x<e.r*1.3||e.x>W-e.r*1.3||e.y<e.r*1.3||e.y>H-e.r*1.3)?.8:1;   // 切った向きへ押す
    e.kx=cut.dx*(250+min(3,pow)*70)*h;e.ky=cut.dy*(250+min(3,pow)*70)*h;B.push=.35;confetti(e.x,e.y,6,[CREAM,'#3a4fb5','#f0c396'],170);G.score+=round(60*stat.mult()*P.bug.mult)};
  const fin=t=>{B.done=true;G.tech=t;say(clamp(e.x,90,W-90),clamp(e.y,60,H-40),t,40,{c:'#ffd23c',life:1.8,big:true});A.chime([0,2,4,5,7,9]);for(let i=0;i<4;i++)later(i*.12,()=>confetti(clamp(e.x,40,W-40)+R(-40,40),clamp(e.y,40,H-40)+R(-40,40),22,['#fffdf7','#ffc62b','#3a4fb5','#d2371c'],300,2.2))};
  e.onDie=()=>{if(!B.done)fin('切り返し')};                 // 「切り返し」は本当にある決まり手
  B.upd=dt=>{
    if(e.dead||e.mark||e.st==='drop')return;B.t+=dt;B.push-=dt;const a=atan2(P.y-e.y,P.x-e.x);
    if(e.x<4||e.x>W-4||e.y<4||e.y>H-4){G.score+=round(2500*stat.mult()*P.bug.mult);fin('押し出し');e.onDie=null;kill(e,null,randCut(e));return}
    if(B.push>0)return;B.w-=dt*k;e.sy+=(1-e.sy)*damp(10,dt);
    if(B.s==='stand'){e.rot+=(0-e.rot)*damp(10,dt);if(B.w<0){const n=['walk','rush','stomp','walk','stomp','rush'][B.i++%6];if(n==='walk')go('walk',2);else if(n==='rush'){go('ready',L?.75:.95);say(e.x,e.y-e.r-14,'つっぱり',16,{life:.8})}else{go('lift',L?.7:.85);say(e.x,e.y-e.r-14,'四股',18,{life:.8})}}}
    else if(B.s==='walk'){B.st-=dt*k;if(B.st<0){B.st=.27;B.sg=-(B.sg||1);A.noise(260,.05,.5,{type:'lowpass'})}e.rot+=(B.sg*.13-e.rot)*damp(16,dt);const v=(L?92:68)*k*G.spd**.3*dt;e.x+=cos(a)*v;e.y+=sin(a)*v;if(B.w<0)go('stand',.45)}
    else if(B.s==='ready'){e.sy=.88;e.x+=sin(B.t*70)*.7;if(B.w>.3)B.a=a;if(B.w<0){go('rush',.62);A.whoosh()}}
    else if(B.s==='rush'){const v=(L?430:365)*k**.5*dt;e.x=clamp(e.x+cos(B.a)*v,e.r*.55,W-e.r*.55);e.y=clamp(e.y+sin(B.a)*v,e.r*.55,H-e.r*.55);e.rot=sin(B.t*46)*.09;if(B.w<0)go('stand',1.15)}
    else if(B.s==='lift'){e.rot+=((B.sg||1)*.36-e.rot)*damp(9,dt);if(B.w<0){e.rot=0;A.slam();bump(12);wave(e.x,e.y,(L?210:180)*Z,L?215:180,e);if(L)later(.3,()=>{if(!e.dead)wave(e.x,e.y,210*Z,215,e)});go('stand',1)}}
    helpers(B,dt,3);
  };
  return B;
}
/* 紙さま: 真っ白なA0の紙。切られるたびに A1, A2 … と半分になり、小さく速くなる */
function bossKami(L){                                        // L=1以上(ハードなど)では A7 まで小さくなる
  const K=KAMI.slice(0,L?8:6),Z=bossK(),end=K.length-1;
  const [bx,by]=farSpot([[W/2,H*.32],[W/2,H*.68],[W*.27,H/2],[W*.73,H/2]]),e=spawn('kami',bx,by,{boss:true,pal:PAL_KAMI,dt:1.5});
  const B={name:'紙さま',e,i:0,s:'hover',w:2,t:0,n:0,done:false,help:5};
  const hpOf=k=>k.hp>1?(k.hp+L*2)*bossMul():1,rest=K.map((_,i)=>K.slice(i+1).reduce((a,k)=>a+hpOf(k),0)),all=K.reduce((a,k)=>a+hpOf(k),0);
  B.ratio=()=>(rest[B.i]+max(0,e.hp))/all;B.label=()=>`紙さま ${K[B.i].n}判`;
  const go=(s,w)=>{B.s=s;B.w=w};
  const form=f=>{const l=K[B.i].l*Z;e.rect=f==='sheet';if(e.rect){e.shape=sheetShape;e.r=l/1.414;e.hw=l/2.828;e.hh=l/2}else{e.shape=SHAPE[f];e.r=l*(f==='plane'?.46:.42)}e.form=f};
  const stage=i=>{B.i=i;e.hp=hpOf(K[i]);form('sheet');e.rot=0;e.z=0;B.n=0;go('hover',i<2?1.9:.5);e.harm=i<5;G.kamiAt=K[i].n};
  stage(0);e.landed=()=>{if(B.i>=5)e.inv=1.1;A.slam();bump(max(3,10-B.i));confetti(e.x,e.y,8,[CREAM],200)};
  e.hurt=()=>{A.snip(2+B.i);bump(4);confetti(e.x,e.y,6,[CREAM,'#e6dfcf'],170);G.score+=round(80*stat.mult()*P.bug.mult)};
  e.last=(cut,D)=>{
    if(D){D.n++;A.snip(D.n)}G.slowT=.45;bump(13);cam.k=.06;BL.forEach(b=>b.dead=true);
    if(B.i>=end){B.done=true;return true}
    slice(e,cut,D,1.15);A.slam();G.score+=round(400*stat.mult()*P.bug.mult);G.st.kills++;stage(B.i+1);
    e.st='drop';e.dt=1.15;e.x=clamp(e.x,90,W-90);e.y=clamp(e.y,90,H-90);
    if(B.i===1)tip('half','切られるたびに半分の大きさになり、速くなる');if(B.i>=5)toast(K[B.i].n+'判が逃げだした!');
    spawnGroup({list:['sq','sq','sq'],form:'line'});if(B.i===2||B.i===4)later(1,()=>spawn('gold',0,0,{now:true}));return false};
  B.aid=x=>{if(e.dead||e.mark||e.st!=='live')return;const h=x*all;if(e.hp>h){e.hp-=h;e.jolt=.16;e.hurt()}else if(B.i<end){e.hp=0;e.last(randCut(e),null)}};      // 友だちが切った分
  const ring=(n,v)=>{const o=G.r()*TAU;for(let i=0;i<n;i++)shoot(e.x+cos(i/n*TAU+o)*24,e.y+sin(i/n*TAU+o)*24,i/n*TAU+o,v)};
  B.upd=dt=>{
    if(e.dead||e.mark||e.st==='drop')return;B.t+=dt;B.w-=dt;const a=atan2(P.y-e.y,P.x-e.x),d=hypot(P.x-e.x,P.y-e.y),k=1+L*.12,i=B.i;
    if(i<2){                                                // のしかかり
      if(B.s==='hover'){const v=(42+i*16)*k*dt;e.x+=cos(a)*v;e.y+=sin(a)*v;e.rot=sin(B.t*1.8)*.12;
        if(i===1&&!B.f&&B.w<1){B.f=true;for(let q=-2;q<=2;q++)shoot(e.x,e.y,a+q*.24,150)}if(B.w<0){B.f=false;go('lift',.5);A.rustle(.3)}}
      else if(B.s==='lift'){e.z=min(170,e.z+dt*380);if(B.w<0)go('hang',.75)}
      else if(B.s==='hang'){if(B.w>.22){const v=min(d,330*k*dt);e.x+=cos(a)*v;e.y+=sin(a)*v}e.rot*=.9;if(B.w<0)go('slam',.15)}
      else if(B.s==='slam'){e.z=max(0,e.z-dt*1300);if(e.z<=0){A.slam();bump(12);ring(i?12:10,125+i*15);FX.push({k:'wave',x:e.x,y:e.y,r:K[i].l*Z*.8,t:0,life:.3});go('flat',1.25)}}
      else if(B.w<0)go('hover',1.7);
    }else if(i===2){                                        // 紙飛行機に折れて突進
      if(B.s==='hover'){if(B.w<0){form('plane');A.rustle(.3);B.n=0;go('aim',.8)}}
      else if(B.s==='aim'){if(B.w>.22)e.rot=turn(e.rot,a,5*dt);if(B.w<0){go('fly',3);A.whoosh()}}
      else if(B.s==='fly'){const v=570*k*dt;e.x+=cos(e.rot)*v;e.y+=sin(e.rot)*v;if(e.x<-60||e.y<-60||e.x>W+60||e.y>H+60){if(++B.n>=3){form('sheet');e.rot=0;e.x=W/2+(G.r()-.5)*W*.4;e.y=H/2+(G.r()-.5)*H*.4;e.st='drop';e.dt=.6;go('flat',1.5)}else{edgeSpot(e);go('aim',.72)}}}
      else if(B.w<0)go('hover',.2);
    }else if(i===3){                                        // 手裏剣に折れてはね回る
      if(B.s==='hover'){if(B.w<0){form('shuriken');A.rustle(.3);B.a=a+(G.r()-.5)*.6;go('spin',4.2)}}
      else if(B.s==='spin'){const v=290*k*dt;e.x+=cos(B.a)*v;e.y+=sin(B.a)*v;e.rot+=13*dt;let hit=false;const m=30;
        if(e.x<m&&cos(B.a)<0||e.x>W-m&&cos(B.a)>0){B.a=PI-B.a;hit=true}if(e.y<m&&sin(B.a)<0||e.y>H-m&&sin(B.a)>0){B.a=-B.a;hit=true}
        if(hit){ring(5,135);bump(4);A.clang()}if(B.w<0){form('sheet');e.rot=0;go('flat',1.5)}}
      else if(B.w<0)go('hover',.2);
    }else if(i===4){                                        // まわりを回りながら撃つ
      const v=165*k*dt,m=clamp((d-165)/50,-1,1);e.x+=(cos(a)*m-sin(a))*v*.8;e.y+=(sin(a)*m+cos(a))*v*.8;e.rot=sin(B.t*7)*.3;if(B.w<0){for(let q=-1;q<=1;q++)shoot(e.x,e.y,a+q*.26,165);A.noise(3000,.06,.14);B.w=1.25/k}
    }else{                                                  // 逃げる
      let fx=-cos(a)+cos(a+PI/2)*sin(B.t*3.4)*.9,fy=-sin(a)+sin(a+PI/2)*sin(B.t*3.4)*.9;const q=85;
      if(e.x<q)fx+=(q-e.x)/34;if(e.x>W-q)fx-=(e.x-W+q)/34;if(e.y<q)fy+=(q-e.y)/34;if(e.y>H-q)fy-=(e.y-H+q)/34;
      const l=hypot(fx,fy)||1,z=damp(6,dt),v=(d<230?250:130)*k;e.vx+=(fx/l*v-e.vx)*z;e.vy+=(fy/l*v-e.vy)*z;e.x+=e.vx*dt;e.y+=e.vy*dt;e.rot=sin(B.t*9)*.35;
    }
    if(B.s!=='fly'&&B.s!=='aim'){const m=min(40,K[i].l*Z*.3);e.x=clamp(e.x,m,W-m);e.y=clamp(e.y,m,H-m)}
    helpers(B,dt,3);
  };
  return B;
}
const BOSS={tsuru:{n:'千羽鶴',f:bossTsuru},sumo:{n:'紙ずもう',f:bossSumo},kusu:{n:'くす玉',f:bossKusu},kami:{n:'紙さま',f:bossKami}};
