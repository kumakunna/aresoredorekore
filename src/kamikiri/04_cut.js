
/* ---------- 8. 切る ---------- */
const cv=$('#cv'), cx=cv.getContext('2d',{alpha:false});
const view={w:0,h:0,dpr:1,s:1,ox:0,oy:0,lite:0}, cam={x:0,y:0,z:1,k:0};
let W=893,H=470;                                            // マットの大きさ
let E=[],PC=[],BL=[],PT=[],FX=[],TX=[],GL=[],RG=[],TK=[],ST=[],SH=null;   // 敵・切れ端・弾・粒・線の効果・文字・のり・音の波・画びょう・たこ糸・シュレッダー
let Q=[];                                                   // 「◯秒後にこれをする」の予約(実時間)
const G={phase:'title',run:false,paused:false,wave:0,tools:{},ts:1,freeze:0,slowT:0,shake:0,flash:0,chain:0,chainT:0,clock:0,r:Math.random,mat:MATS[0]};
const P={x:0,y:0,rot:0,look:0,st:'idle',hp:3,hpMax:3,ch:3,chMax:3,inv:0,grace:0,safe:0,vx:0,vy:0,focus:1,r:8,open:0,jaw:.35,walk:0,bug:BUGS[0],sh:0,shC:0,shU:0,lam:0,ka:0,kz:[0,0],feel:null,aim:null,hold:false};
const lv=id=>G.tools[id]||0, MD=()=>MODES[G.mode]||MODES.normal;
const later=(t,fn)=>Q.push({t,fn}), HOOK={cut:null,dead:null,pick:null,tick:null};            // 対戦モードがつなぐ所
const edgeCol=()=>[P.bug.cut,'#ffffff','#ff5a3c','#ffd23c','#7ddcff'][opt('cut')];
const redPen=()=>lv('aka')&&P.hp===1;                        // 赤鉛筆が効いている時
const film=()=>CFG.lami*(MD().lam||1)*(G.touch?1.25:1)*(G.wave>14?clamp(1-(G.wave-14)*.04,.25,1):1);   // ラミネートの無敵時間。15枚目からは少しずつはがれて短くなる
const SHRED=8;                                              // シュレッダーが、また動くまでの秒数
const guarded=()=>P.inv>0||P.grace>0||P.safe>0||P.lam>0;    // いま、当たってもダメージを受けないか
const heavy=e=>(P.bug.pow||0)+(e.hp>1||e.boss?lv('sen'):0)+(redPen()?1:0)+(lv('dansai')?e.boss?1:99:0)+(e.weak||0);      // 上乗せの威力
const stat={                                                // 虫と文房具から決まる強さ
  range:()=>G.run?CFG.range*P.bug.range*(1+.2*lv('jougi'))*(RC?RC.mul():MD().far||1):2000,
  blade:()=>CFG.blade*P.bug.width*(1+.5*lv('oogata'))*(G.run&&MD().wide||1)*(1+(P.bug.glow||0)*(G.run?P.chg||0:0)),
  regen:()=>CFG.regen/(P.bug.regen*(1+.45*lv('kezuri'))*(G.run&&MD().fast||1)),
  // 指の操作は、ねらう時間を長く・ゆっくりにしてある
  slow:()=>CFG.slow*(1-.27*lv('suna'))*(G.touch?.78:1)*(P.bug.sense?.72:1)*(G.run&&MD().rush||1), focus:()=>CFG.focus*(1+.5*lv('suna'))*(G.touch?1.6:1)*(P.bug.sense?2:1),
  lines:()=>[[0],[0,30],[0,30,-30],[0,30,-30,60,-60]][lv('carbon')],
  mult:()=>(1+min(G.chain,20)*.1)*(redPen()?3:1)*MD().mul, chainSec:()=>CFG.chain*(1+.35*lv('marker'))*(G.touch?1.35:1),
};

/* 飛ぶ道すじ。輪ゴムがあれば端ではね返り、なければ端に沿ってすべる */
function buildPath(x,y,dx,dy,len){
  const m=21,segs=[];let b=G.run?lv('gomu'):0;
  for(let k=0;k<6&&len>1;k++){
    const tx=dx>1e-6?(W-m-x)/dx:dx<-1e-6?(m-x)/dx:1e9, ty=dy>1e-6?(H-m-y)/dy:dy<-1e-6?(m-y)/dy:1e9, t=max(0,min(len,tx,ty));
    const x2=x+dx*t,y2=y+dy*t;if(t>.5)segs.push({x1:x,y1:y,x2,y2,dx,dy,len:t});
    if(t>=len-.01)break;
    x=x2;y=y2;len-=t;const side=tx<ty;
    if(b>0){b--;if(side)dx=-dx;else dy=-dy;len+=k?40:90}
    else{const q=side?abs(dy):abs(dx);if(q<.3)break;if(side){dx=0;dy=Math.sign(dy)}else{dy=0;dx=Math.sign(dx)}len*=q}
  }
  return RC&&G.run?raceWalls(segs):segs;
}
function segHit(e,x1,y1,x2,y2,w){                           // 線分が敵にふれるか
  if(e.rect){const c=cos(e.rot),s=sin(e.rot),ax=(x1-e.x)*c+(y1-e.y)*s,ay=(y1-e.y)*c-(x1-e.x)*s,bx=(x2-e.x)*c+(y2-e.y)*s,by=(y2-e.y)*c-(x2-e.x)*s;
    let t0=0,t1=1;for(const[p,q,h]of[[ax,bx,e.hw+w],[ay,by,e.hh+w]]){const d=q-p;if(abs(d)<1e-6){if(abs(p)>h)return false;continue}
      let u=(-h-p)/d,v=(h-p)/d;if(u>v)[u,v]=[v,u];t0=max(t0,u);t1=min(t1,v);if(t0>t1)return false}return true}
  const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy,t=l?clamp(((e.x-x1)*dx+(e.y-y1)*dy)/l,0,1):0,q=e.r*.92+w;
  return(x1+dx*t-e.x)**2+(y1+dy*t-e.y)**2<=q*q;
}
const canCut=e=>!e.dead&&!e.mark&&e.z<26&&e.st!=='drop'&&!(e.inv>0)&&!(G.only&&e.btn&&e!==G.only);
function pickStrip(x,y){                                    // タイトル: ねらいの先に一番近い札
  let b=null,bd=34;for(const e of E)if(e.btn&&!e.dead){const d=hypot(max(0,abs(x-e.x)-e.hw),max(0,abs(y-e.y)-e.hh));if(d<bd){bd=d;b=e}}
  if(b)return b;const s=buildPath(P.x,P.y,cos(atan2(y-P.y,x-P.x)),sin(atan2(y-P.y,x-P.x)),hypot(x-P.x,y-P.y));let l=null,ld=1e9;   // 近くになければ、通り道の最後の札
  for(const e of E)if(e.btn&&!e.dead&&s.some(q=>segHit(e,q.x1,q.y1,q.x2,q.y2,8))){const d=hypot(e.x-x,e.y-y);if(d<ld){ld=d;l=e}}return l;
}
const newCut=()=>({n:0,pts:0,set:new Set(),list:[],hit:false,tx:null,zap:0,sx:0,sy:0,bul:0});
const randCut=e=>{const a=R(0,TAU);return{nx:cos(a),ny:sin(a),dx:-sin(a),dy:cos(a),px:e.x,py:e.y,pow:1}};

function mark(e,D,cut){
  e.mark=cut;e.heat=0;D.set.add(e);D.list.push(e);P.focus=min(1,P.focus+.07);
  if(!D.hit){D.hit=true;if(G.run){P.ch=min(P.chMax,P.ch+1);G.chain++;G.chainT=1;G.st.maxChain=max(G.st.maxChain,G.chain);const h=lv('hanko');if(h&&G.chain%[0,8,6,4][h]===0)D.stamp=true}}
  if(D.list.length===3)P.ch=P.chMax;
}
function sweep(x1,y1,x2,y2,dx,dy,D){                        // 刃が通った区間にいる敵へ印をつける
  const nx=-dy,ny=dx,w=D.w||stat.blade(),ls=D.ls||stat.lines(),got=[];      // D.fr=友だちの虫が切った時(刃の太さと本数も、友だちのもの)
  for(const e of E){if(D.set.has(e)||!canCut(e)||D.fr&&e.boss)continue;let c=0,o=0;
    for(const k of ls)if(segHit(e,x1+nx*k,y1+ny*k,x2+nx*k,y2+ny*k,w)){if(!c)o=k;c++}
    if(c){mark(e,D,{nx,ny,dx,dy,px:x1+nx*o,py:y1+ny*o,pow:min(3,c)+heavy(e)});got.push(e)}}
  for(const b of BL){if(b.dead)continue;for(const k of ls)if(segHit({x:b.x,y:b.y,r:9},x1+nx*k,y1+ny*k,x2+nx*k,y2+ny*k,w)){b.dead=true;D.bul++;confetti(b.x,b.y,3,[CREAM],70);break}}
  if(PC.length<110)for(let i=PC.length-1;i>=0;i--){const p=PC[i];if(p.z>4&&p.size>10&&p.by!==D&&segHit({x:p.x,y:p.y,r:p.size*.5},x1,y1,x2,y2,2))reCut(p,i,{nx,ny,dx,dy,px:x1,py:y1},D)}
  if(!D.fr)G.dir?.boss?.slash?.(x1,y1,x2,y2,dx,dy,D);
  if(FL.length)reap(D,o=>{for(const k of ls)if(dotHit(o,x1+nx*k,y1+ny*k,x2+nx*k,y2+ny*k,w))return true},{nx,ny,dx,dy,px:x1,py:y1});
  return got;
}
function areaMark(x,y,r,D){                                 // 円の中の敵へ印をつける
  const got=[];for(const e of E){if(D.set.has(e)||!canCut(e))continue;const d=hypot(e.x-x,e.y-y);if(d>r+(e.rect?min(e.hw,e.hh):e.r*.6))continue;
    const a=d>1?atan2(e.y-y,e.x-x):R(0,TAU);mark(e,D,{nx:cos(a),ny:sin(a),dx:-sin(a),dy:cos(a),px:e.x,py:e.y,pow:1});got.push(e)}
  if(FL.length)reap(D,o=>hypot(o.x-x,o.y-y)<r+7);
  return got;
}
const popAll=(list,D,at)=>{const step=min(.055,.6/max(1,list.length));list.forEach((e,i)=>{const m=e.mark;later(at+i*step,()=>damage(e,D,m,m?.pow||1))});return at+list.length*step};

function fireDash(dx,dy,len){
  if(RC&&G.run&&(RC.st!=='go'||P.stun>0)){A.dry();return false}
  const segs=buildPath(P.x,P.y,dx,dy,len);if(!segs.length){A.dry();return false}
  if(wzCan()&&G.phase==='play'&&closeCall())hitoe();
  if(G.phase==='title'){const q=segs[segs.length-1];G.only=pickStrip(q.x2,q.y2)}
  const D=newCut();P.st='dash';if(G.run&&MD().ice)P.vx=P.vy=0;P.dash={segs,k:0,u:0,D};P.aim=null;P.look=P.rot=atan2(dy,dx);
  if(G.run){P.ch-=1;G.st.dash++;G.st.fly=(G.st.fly||0)+segs.reduce((a,s)=>a+s.len,0)}
  if(RC&&G.run)raceDash(P.dash);if(CO&&G.run)coFly(segs);
  A.whoosh(P.x);
  if(lv('punch')){const r=[0,48,64,82][lv('punch')];FX.push({k:'hole',x:P.x,y:P.y,r,t:0,life:.4});areaMark(P.x,P.y,r,D)}
  return true;
}
function moveDash(dt){
  const d=P.dash;let go=CFG.speed*dt;
  while(go>0&&P.dash){
    const s=d.segs[d.k],step=min(go,s.len-d.u,46),x1=P.x,y1=P.y;
    d.u+=step;go-=step;P.x=s.x1+s.dx*d.u;P.y=s.y1+s.dy*d.u;P.rot=P.look=atan2(s.dy,s.dx);
    sweep(x1,y1,P.x,P.y,s.dx,s.dy,d.D);
    if(d.u>=s.len-.01){P.x=s.x2;P.y=s.y2;d.k++;d.u=0;if(d.k>=d.segs.length){endDash(d);return}if(lv('gomu')&&!d.wz)A.tone(300,520,.09,.2)}
  }
}
let CUTS=[];                                                // マットに残る切り傷。切れ端といっしょに焼きつける
const scar=segs=>{if(!noPaint&&!RC)CUTS.push([segs,stat.lines()])};
const armR=()=>{const c=[0,58,80,104][lv('compass')],a=P.bug.arm||0;return a&&c?max(a,c)+16:max(a,c)};      // 着地した所で、まわりを切る広さ(コンパスと、長い前あし)
function endDash(d){
  const D=d.D,n=D.list.length;P.st='idle';P.dash=null;P.grace=(CFG.grace+(G.touch?.1:0))*(G.run&&MD().gr||1);P.jaw=1;
  FX.push({k:'slash',segs:d.segs,off:stat.lines(),t:0,life:.26,w:stat.blade()*.9,c:edgeCol()});scar(d.segs);if(RC&&G.run)raceLand(d);if(CO&&G.run){P.ls=d.segs;P.lat=G.clock;for(const f of pals_())if(f.ls&&G.clock-f.at<.9)coCross(d.segs,f.ls)}
  let at=popAll(D.list.slice(),D,.03);
  const big=n+min(9,(D.fl||0)*.4);if(big>=1){G.freeze=max(G.freeze,min(.13,.04+big*.013));bump(2+min(9,big*1.2));cam.k=min(.075,.012+big*.009)*opt('shake')/100;if(big>=5)G.slowT=max(G.slowT,.32)}
  else if(!RC&&!d.wz&&!D.hit&&!D.bul&&G.phase==='play'&&E.some(e=>canCut(e)&&!e.free)){                 // からぶり
    G.st.miss++;if(G.chain>=4)say(P.x,P.y-30,'からぶり',15,{c:'#fff',life:.7});G.chain=floor(G.chain/2);tip('miss','からぶりすると、続けて切れる回数がへる。紙を切ると、もどる')}
  A.land(P.x);if(n+(D.fl||0)>=4)later(at,()=>A.fin(D.n,P.x));if(!G.run)return;P.chg=0;gust();if(G.mode==='week')weekLand(d);if(d.wz)wzEnd(d);
  if(lv('lami'))P.lam=film();
  const it=lv('ito');if(it){ST.push({segs:d.segs,n:it,t:0});if(ST.length>4)ST.shift()}
  if(lv('trace')){const m=d.segs.map(s=>({...s,x1:W-s.x1,y1:H-s.y1,x2:W-s.x2,y2:H-s.y2,dx:-s.dx,dy:-s.dy}));later(.1,()=>{FX.push({k:'slash',segs:m,off:stat.lines(),t:0,life:.28,w:stat.blade()*.8,c:'#ffd0de'});scar(m);const got=[];for(const s of m)got.push(...sweep(s.x1,s.y1,s.x2,s.y2,s.dx,s.dy,D));popAll(got,D,.02)})}
  if(lv('laser')){const s=d.segs[d.segs.length-1],x=P.x,y=P.y,l=rayOut(x,y,atan2(s.dy,s.dx));if(l>30)later(.07,()=>{FX.push({k:'beam',x,y,dx:s.dx,dy:s.dy,l,t:0,life:.3});A.beam();const got=[];for(const e of E)if(!D.set.has(e)&&canCut(e)&&segHit(e,x,y,x+s.dx*l,y+s.dy*l,7)){mark(e,D,{nx:-s.dy,ny:s.dx,dx:s.dx,dy:s.dy,px:x,py:y,pow:1+heavy(e)});got.push(e)}if(FL.length)reap(D,o=>dotHit(o,x,y,x+s.dx*l,y+s.dy*l,7));popAll(got,D,.02)})}
  const r_=armR();if(r_){const r=r_;FX.push({k:'ring',x:P.x,y:P.y,r,t:0,life:.34,c:edgeCol()});at=popAll(areaMark(P.x,P.y,r,D),D,at)}
  const b=lv('bunchin');if(b){const r=[0,105,145][b];let q=0;for(const e of E)if(canCut(e)&&!e.boss&&!e.strand&&inMat(e)){const l=hypot(e.x-P.x,e.y-P.y)||1;if(l<r+e.r){q++;e.kx=(e.x-P.x)/l*430;e.ky=(e.y-P.y)/l*430;e.stun=max(e.stun,.75)}}if(q){FX.push({k:'wave',x:P.x,y:P.y,r,t:0,life:.3});A.tone(140,70,.12,.4)}}
  if(D.stamp){const x=P.x,y=P.y;later(.14,()=>stampDown(x,y,D))}
  const gb=lv('gabyo');if(gb&&G.phase==='play'){TK.push({x:P.x,y:P.y,t:0});if(TK.length>[0,2,4,6][gb])TK.shift()}
  const ks=lv('keshi');if(ks){const r=[0,95,150][ks];let q=0;for(const b of BL)if(!b.dead&&hypot(b.x-P.x,b.y-P.y)<r){b.dead=true;q++}for(const g of RG)if(!g.dead&&abs(hypot(g.x-P.x,g.y-P.y)-g.r)<r){g.dead=true;q++}if(FL.length)q+=reap(D,o=>hypot(o.x-P.x,o.y-P.y)<r);if(q){FX.push({k:'wave',x:P.x,y:P.y,r,t:0,life:.3});A.rustle(.2)}}
  const h=lv('hochi');if(h){E.filter(e=>canCut(e)&&!e.boss&&!e.strand&&inMat(e)&&!(e.pin>0)&&hypot(e.x-P.x,e.y-P.y)<300).sort((a,b)=>hypot(a.x-P.x,a.y-P.y)-hypot(b.x-P.x,b.y-P.y)).slice(0,h*2).forEach(e=>{e.pin=2.1;FX.push({k:'wire',x1:P.x,y1:P.y,x2:e.x,y2:e.y,t:0,life:.14});A.noise(4600,.03,.18)})}
  if(lv('nori'))GL.push({segs:d.segs,t:0,life:[0,2.8,4.2,5.8][lv('nori')]});
  for(let k=1;k<=lv('hasami')+(P.bug.echo||0);k++)later(.42*k,()=>{if(P.st==='dead')return;const got=[];FX.push({k:'slash',segs:d.segs,off:stat.lines(),t:0,life:.24,w:stat.blade()*.7,c:'#ffb0a2'});A.noise(5600,.05,.25);for(const s of d.segs)got.push(...sweep(s.x1,s.y1,s.x2,s.y2,s.dx,s.dy,D));popAll(got,D,.02)});
}

/* はんこ: 大きな「済」を押して、まわりを切る。跡はマットに残る */
function stampDown(x,y,D){
  if(!G.run||P.st==='dead')return;const r=118;FX.push({k:'stamp',x,y,r,t:0,life:.5});A.slam();bump(10);popAll(areaMark(x,y,r,D),D,.04);
  const ink=(c,a)=>{c.save();c.translate(x,y);c.rotate(-.16);c.globalAlpha=a;c.strokeStyle=c.fillStyle='#d2371c';c.lineWidth=5;c.beginPath();c.arc(0,0,46,0,TAU);c.stroke();c.font=`54px ${DISP}`;c.textAlign='center';c.textBaseline='middle';c.fillText('済',0,3);c.restore()};
  if(!noPaint){if(matc)ink(matc,.5);if(artc)ink(artc,.85)}
}
/* 指の操作の助け: ねらいの近くで、いちばん多く切れて安全な向きへ少しだけ寄せる */
let snapI=0;
function assist(a){
  const es=E.filter(canCut);if(!es.length&&!FL.length||!G.run||G.mode==='puzzle')return a;
  const sn=opt('snap');if(!sn)return a;const th=atan2(a.dy,a.dx),A0=clamp(atan2(30/view.s,max(50,a.fd||a.len)),.06,.36)*(sn===1?.5:1),R0=stat.range(),ls=stat.lines(),w=stat.blade(),all=E.filter(e=>!e.dead&&e.harm&&e.st!=='drop'),fr=FL.length?FL.filter(o=>!o.dead&&(o.x-P.x)**2+(o.y-P.y)**2<(R0+90)**2):FL,mass=fr.length>60;let best=a,bs=-1e9,bi=0;
  for(let i=-5;i<=5;i++)for(const l of[0,28,58]){const len=min(R0,a.len+l);if(l&&len===min(R0,a.len+l-28))continue;
    const t=th+i/5*A0,dx=cos(t),dy=sin(t),segs=buildPath(P.x,P.y,dx,dy,len);if(!segs.length)continue;const q=segs[segs.length-1],hit=new Set();let fl=0;
    for(const e of es)if(segs.some(s=>ls.some(k=>segHit(e,s.x1-s.dy*k,s.y1+s.dx*k,s.x2-s.dy*k,s.y2+s.dx*k,w))))hit.add(e);
    let dg=0;for(const o of all)if(!hit.has(o)){const d=hypot(o.x-q.x2,o.y-q.y2)-reach(o)-P.r;if(d<24)dg+=1-max(0,d)/24}
    for(const h of HZ)if((h.live||h.fire)&&h.t<h.warn+h.live&&inHz(h,q.x2,q.y2,6))dg+=1.4;if(fr.length){let near=0,on=0;for(const o of fr){const d=(o.x-q.x2)**2+(o.y-q.y2)**2;if(d<1156)near++;if((mass||on<12)&&segs.some(s=>dotHit(o,s.x1,s.y1,s.x2,s.y2,w)))on++}dg+=min(2,near*(mass?.18:.5));fl=min(on,12)*.22+max(0,on-12)*.1}
    const v=hit.size*2.2+fl-abs(i)/5*1.1-l/58*.35-dg*1.3+(i===snapI?.35:0);if(v>bs){bs=v;bi=i;best={...a,dx,dy,len,abs:false}}}
  snapI=bi;return best;
}

/* 1回分の切れ味をあたえる。cut=切った線 how='ash'なら燃えつきた */
function damage(e,D,cut,pow=1,how){
  if(e.dead)return;e.mark=null;cut=cut||randCut(e);
  const kn=lv('knife'),hit=!!D&&kn>0&&Math.random()<[0,.085,.165,.25][kn];if(hit){pow*=3;A.pluck(deg(12,YO),.5);say(e.x,e.y-34,'会心!',18,{c:'#ffe14a',life:.8});FX.push({k:'wave',x:e.x,y:e.y,r:54,t:0,life:.2})}
  e.pw=pow;e.hp-=pow;
  if(e.hp>0){if(D&&!D.wz)wzAdd(.022);e.inv=.05;e.jolt=.16;if(e.hurt)e.hurt(cut,pow);else A.clang();return}
  if(e.last&&!e.last(cut,D))return;                          // 倒れる前に別の姿になるもの
  kill(e,D,cut,how,hit);
}
const sip=n=>{P.sp=(P.sp||0)+n;if(P.sp>=P.bug.sip){P.sp=0;if(P.hp<P.hpMax&&P.st!=='dead'){P.hp++;A.chime([4,7]);say(P.x,P.y-34,'体力 +1',17,{c:'#c9ef5a'})}}};      // キクスイカミキリ
function shredGo(){                                         // シュレッダー: 使える時だけ動く
  if(!lv('shred')||SH||G.shT>0)return;G.shT=SHRED;later(.28,()=>{if(P.st!=='dead'&&G.phase==='play'){SH={u:0,x:W>=H,D:newCut()};A.shred();say(W/2,H/2,'シュレッダー!',34,{big:true,life:1.1})}});
}
function kill(e,D,cut,how,hit){
  if(e.dead)return;e.dead=true;const un=e.under||[],n=D?D.n+=1+un.length:1;                   // 下の紙までいっしょに切れたら、その分も枚数に入れる
  A.snip(n,e.x,D?.fr?.4:1);if(G.run&&!D?.fr)buzz(n>4?16:8);
  if(how==='ash'){for(let i=0;i<9;i++)PT.push({k:'e',x:e.x+R(-12,12),y:e.y+R(-12,12),z:0,vx:R(-30,30),vy:R(-30,30),vz:R(40,120),rot:0,vr:0,f:0,vf:0,s:R(2,4),col:pickR(['#2a211d','#5b4636','#ff8a2b']),t:0,life:R(.5,1)});A.noise(900,.18,.3);slice({...e,pal:ashOf(e.pal)},cut,D,.5)}
  else{slice(e,cut,D,1);for(const u of un.slice(0,4))slice({...e,under:null,pal:u.pal,shape:u.shape,rot:e.rot+R(-.4,.4)},cut,D,.9)}
  confetti(e.x,e.y,e.boss?0:2+min(6,n),[e.pal[0],e.pal[1],CREAM],120+n*8);
  if(G.run&&!e.quiet){
    const s=G.st;s.kills++;if(D?.fr)credit(D.fr,1);else if(!D?.wz)wzAdd(e.boss?.15:1/36);if(P.bug.sip&&!D?.fr)sip(1);s.by[e.type]=(s.by[e.type]||0)+1;s.maxN=max(s.maxN,n);
    let v=e.pts*(e.boss?1:n)*stat.mult()*P.bug.mult*(1+.25*lv('marker'));
    if(e.note){v*=5;P.ch=P.chMax;P.focus=1;A.chime([4,7,9]);say(e.x,e.y-34,'ふせん ×5',16,{c:'#ffe14a'})}
    if(hit)v*=3;v=round(v);G.score+=v;
    if(D){D.pts+=v;D.sx+=e.x;D.sy+=e.y;countUp(D,n,e)}else if(opt('nums'))say(e.x,e.y-16,'+'+fmt(v),14,{life:.6});
    const past=k=>n>=k&&n-1-un.length<k;                      // いま、ちょうどk枚に届いたか
    if(past(3)&&P.bug.guard){P.safe=max(P.safe,1);A.chime([5,8])}
    const rt=lv('ryomen');if(rt&&P.sh<rt&&++P.shC>=[0,10,8,6][rt]*2**P.shU){P.shC=0;P.sh++;P.shU++;A.chime([3,5]);say(P.x,P.y-34,'盾',15,{c:'#bfe9ff'})}
    if(D&&past(4))shredGo();
    if(D&&n>=3&&HOOK.cut)HOOK.cut(n);
    if(D&&!D.fr&&!D.wz&&past(5))wzAdd(.05);if(past(3))tip('multi','まとめて切るほど、1枚ごとの得点が2倍、3倍とふえる');
    const z=lv('shitajiki');if(z&&D&&D.zap<z){let b=null,bd=150;for(const o of E)if(canCut(o)&&!D.set.has(o)){const d=hypot(o.x-e.x,o.y-e.y);if(d<bd){bd=d;b=o}}
      if(b){D.zap++;mark(b,D,randCut(b));FX.push({k:'bolt',x1:e.x,y1:e.y,x2:b.x,y2:b.y,t:0,life:.2,s:R(0,99)});A.zap();const m=b.mark;later(.09,()=>damage(b,D,m,1))}}
  }
  e.onDie?.(D,cut);
}
function countUp(D,n,e){                                    // 「◯枚切り」を数え上げる
  if(D.fr)return;  const z=n>40?min(84,58+(n-40)*.3):min(58,18+n*3.4),hw=min(W/2-4,(String(n).length*.68+3.3)*z/2),x=clamp(D.sx/n,max(70,hw),W-max(70,hw)),y=clamp(D.sy/n-26,46,H-30);      // z=字の大きさ hw=字の幅の半分(はみ出さないように)
  const show=opt('nums')&&!RC;if(n<2){if(show)D.one=say(e.x,e.y-16,'+'+fmt(D.pts),14,{life:.6});return}
  if(D.one){D.one.dead=true;D.one=null}
  if(!D.tx||D.tx.dead)D.tx=say(x,y,'',20,{life:MD().ura?.85:1.15,big:true});
  Object.assign(D.tx,{x,y,txt:n+'枚切り',sub:show?'+'+fmt(D.pts):'',size:z,t:0,c:n>=60?'#ff8fd0':n>=10?'#ff6a4a':n>=5?'#ffd23c':'#ffffff',rot:(n%2?-1:1)*.035});
}
const say=(x,y,txt,size,o={})=>{const t={x,y,txt,size,t:0,life:.9,c:'#fff',rot:0,...o};TX.push(t);if(TX.length>26)TX.shift();return t};

/* 形を線で2つに切り分ける。cg は切り口の形(もとの絵を、この形に切りぬいて写す) */
const cage=sh=>{const[a,b,c,d]=boxOf(sh),p=.08;return[0,a-p,b-p,c+p,b-p,c+p,d+p,a-p,d+p]};
function slice(e,cut,D,pw=1){
  const s=e.r*e.sc,fs=xform(e.shape.f,s*e.sx,s*e.sy,e.rot),lim=e.rect?min(e.hw,e.hh)*.7:s*.42,cg=xform([cage(e.shape)],s*e.sx,s*e.sy,e.rot)[0];
  const d=clamp((cut.px-e.x)*cut.nx+(cut.py-e.y)*cut.ny,-lim,lim),c=cos(e.rot),q=sin(e.rot),M=[c*s*e.sx,q*s*e.sx,-q*s*e.sy,c*s*e.sy,0,0];
  for(const g of[1,-1]){const h=[];for(const f of fs){const k=clip(f,g*cut.nx,g*cut.ny,g*d);if(k.length>=7)h.push(k)}
    const v=R(55,120)*pw,u=R(20,110)*pw;
    if(h.length)addPiece(h,{ghost:e.ghost,x:e.x,y:e.y,z:e.z+3,vx:g*cut.nx*v+cut.dx*u,vy:g*cut.ny*v+cut.dy*u,vz:R(130,240)*pw,vr:g*R(1,6),pal:e.pal,deco:e.deco,M,info:e.info,by:D,shape:e.shape,r:e.r,type:e.type,boss:e.boss,sp:e.sp,cg:clip(cg,g*cut.nx,g*cut.ny,g*d)})}
}
function reCut(p,i,cut,D){
  const fs=xform(p.fs,1,1,p.rot),d=clamp((cut.px-p.x)*cut.nx+(cut.py-p.y)*cut.ny,-p.size*.4,p.size*.4),c=cos(p.rot),s=sin(p.rot),M=p.M&&mulM([c,s,-s,c,0,0],p.M),cg=p.cg&&xform([p.cg],1,1,p.rot)[0],out=[];
  for(const g of[1,-1]){const h=[];for(const f of fs){const k=clip(f,g*cut.nx,g*cut.ny,g*d);if(k.length>=7)h.push(k)}if(h.length)out.push([g,h])}
  if(out.length<2)return;PC.splice(i,1);
  for(const[g,h]of out)addPiece(h,{ghost:p.ghost,g:p.g,x:p.x,y:p.y,z:p.z,vx:p.vx*.5+g*cut.nx*R(40,90)+cut.dx*R(20,70),vy:p.vy*.5+g*cut.ny*R(40,90)+cut.dy*R(20,70),vz:R(80,170),vr:g*R(2,7),pal:p.pal,deco:p.deco,M,info:p.info,by:D,shape:p.shape,r:p.r,type:p.type,boss:p.boss,sp:p.sp,cg:cg&&clip(cg,g*cut.nx,g*cut.ny,g*d)});
}
const pathOf=fs=>{const p=new Path2D();for(const f of fs){p.moveTo(f[1],f[2]);for(let i=3;i<f.length;i+=2)p.lineTo(f[i],f[i+1]);p.closePath()}return p};
function addPiece(fs,o){
  let x=0,y=0,n=0,m=0;for(const f of fs)for(let i=1;i<f.length;i+=2){x+=f[i];y+=f[i+1];n++}x/=n;y/=n;
  const g=fs.map(f=>{const q=[f[0]];for(let i=1;i<f.length;i+=2){const a=f[i]-x,b=f[i+1]-y;q.push(a,b);m=max(m,hypot(a,b))}return q});
  const p={rot:0,f:0,vf:R(3,8)*(Math.random()<.5?-1:1),ax:R(0,PI),...o,fs:g,x:o.x+x,y:o.y+y,size:m,M:o.M&&mulM([1,0,0,1,-x,-y],o.M)};
  if(p.M){p.cg=o.cg.map((v,i)=>i?v-(i%2?x:y):0);p.cp=pathOf([p.cg])}else p.pa=g.map(f=>[f[0],pathOf([f])]);
  if(m>90){p.vf*=.35;p.vr*=.3}
  PC.push(p);if(PC.length>(view.lite?70:130))settle(PC.shift());
}
function confetti(x,y,n,cols,pw=120,life=1.4){n=ceil(n*opt('conf')/100);if(calm||view.lite)n=ceil(n/2);for(let i=0;i<n&&PT.length<(view.lite?150:320);i++){const a=R(0,TAU),v=R(.2,1)*pw;PT.push({k:'c',x,y,z:4,vx:cos(a)*v,vy:sin(a)*v,vz:R(90,230),rot:R(0,TAU),vr:R(-8,8),f:R(0,TAU),vf:R(6,16),s:R(2.4,4.6),col:pickR(cols),t:0,life:life*R(.8,1.3)})}}
const bump=v=>{G.shake=max(G.shake,(calm?v*.25:v)*opt('shake')/100)};

/* 切れ端を描く。落ちた切れ端はマットの絵に焼きつけるので、増えても重くならない */
function drawPiece(c,p,pals,shadow){
  const k=cos(p.f),s=1+p.z*.0032,sq=max(.07,abs(k)),ga=c.globalAlpha;
  const t=p.M&&(pals===p.pal?p:p.dk||(p.dk={shape:p.shape,pal:pals,r:p.r,type:p.type,deco:p.deco,info:p.info,boss:p.boss,dim:true}));
  const img=id=>{c.clip(p.cp);c.transform(...p.M);putPic(c,look(t,id))};
  if(shadow){c.save();c.translate(p.x+1.6+p.z*.34,p.y+2.6+p.z*.5);c.rotate(p.ax);c.scale(s,sq*s);c.rotate(p.rot-p.ax);c.globalAlpha=ga*(.3-min(.16,p.z*.0012));if(t)img('k');else{c.fillStyle='#000';for(const q of p.pa)c.fill(q[1])}c.restore()}
  c.save();c.translate(p.x,p.y);c.rotate(p.ax);c.scale(s,(k<0?-1:1)*sq*s);c.rotate(p.rot-p.ax);
  if(t)img(k<0?'c':'b');else for(const q of p.pa){c.fillStyle=k<0?pals[3]:pals[q[0]]||pals[0];c.fill(q[1])}
  c.restore();
}
const ashes=new Map(), ashOf=p=>{let a=ashes.get(p);if(!a){ashes.set(p,a=p.map(c=>mix(c,'#1c1512',.82)));a.ash=true}return a};      // 燃えた紙の色
const dullOf=new Map();
const dull=(p,q=.45)=>{const k=G.mat.bg+q;let m=dullOf.get(k);if(!m)dullOf.set(k,m=new Map());let d=m.get(p);if(!d)m.set(p,d=p.map(c=>mix(c,G.mat.bg,q)));return d};
let noPaint=false;                                          // 自動テスト用
let LAND=[],landT=0;                                        // 落ちたばかりの切れ端。マットの絵を毎コマ書きかえると重いので、少しためて一度に
function settle(p){
  if(noPaint||p.ghost||RC)return;
  p.z=0;p.f=Math.random()<.24?PI:0;                          // 表(色の面)を上にして落ちやすくする
  p.dl=dull(p.pal,p.size>50?.66:.45);p.art=G.run;LAND.push(p);
}
function flushLand(){
  const m=matc;landT=0;
  if(m)for(const[segs,ls]of CUTS)for(const s of segs)for(const k of ls){m.save();m.translate(s.x1-s.dy*k,s.y1+s.dx*k);m.rotate(atan2(s.dy,s.dx));m.fillStyle='rgba(0,0,0,.15)';m.fillRect(0,.4,s.len,1.3);m.fillStyle='rgba(255,255,255,.15)';m.fillRect(0,-.5,s.len,.9);m.restore()}
  for(const p of LAND){if(m)drawPiece(m,p,p.dl,true);if(artc&&p.art)drawPiece(artc,p,p.pal,true)}LAND=[];CUTS=[];if(LHV.length){if(m)landHalves(m);if(artc&&G.run)landHalves(artc,1);LHV=[]}
}

/* マットの絵(背景+切りくず)と、結果画面用の絵 */
let mat=null,matc=null,art=null,artc=null,oldMat=null,oldT=0;
const ART=2;
let clean=null,spare=null;                                  // 何も落ちていないマット・使い終わった画用紙
function makeMat(){
  flushLand();const w=cv.width,h=cv.height,d=view.dpr,c=spare||document.createElement('canvas');spare=null;
  clean=clean||document.createElement('canvas');clean.width=c.width=w;clean.height=c.height=h;
  paintMat(clean.getContext('2d'),w,h,view.s*d,view.ox*d,view.oy*d,G.mat,W,H);
  const g=c.getContext('2d');g.drawImage(clean,0,0);
  g.setTransform(view.s*d,0,0,view.s*d,view.ox*d,view.oy*d);mat=c;matc=g;noPics();
}
function makeArt(){art=art||document.createElement('canvas');art.width=ceil(W*ART);art.height=ceil(H*ART);artc=art.getContext('2d');artc.setTransform(ART,0,0,ART,0,0)}
function fadeScraps(a){                                     // 古い切りくずをマットの色へなじませる
  if(!matc||noPaint)return;flushLand();matc.save();matc.setTransform(1,0,0,1,0,0);matc.globalAlpha=a;matc.drawImage(clean,0,0);matc.restore();
}
