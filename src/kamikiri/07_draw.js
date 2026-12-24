
/* ---------- 12. 描画 ----------
   遊んでいる間の画面は「先に描いておいた小さな絵(pic)を写す」と「四角を塗る」だけで作る。
   毎回、形や線から描くと、枚数がふえる後半ほど重くなるため。 */
let BUGK=.9;                                                // 虫の大きさ(タイトルでは大きく見せる)
let BK=1,BX=0,BY=0;                                         // いまの倍率と、ずれ
const PIC=new Map(),LAB=new Map(),ids=new WeakMap(),used=[];let idn=0,PV=0;
const idOf=o=>{let i=ids.get(o);if(!i)ids.set(o,i=++idn);return i};
const noPics=()=>{PIC.clear();LAB.clear();PV++};            // 画面の大きさや色が変わったら作りなおす
const pk=()=>max(1.7,view.s*view.dpr);                      // 絵の細かさ(マットの1あたりの点の数)
const toss=p=>{p.c.width=p.c.height=1;if(used.length<40)used.push(p.c)};      // もう使わない絵。中身は、すぐに捨てる
function draft(x,y,w,h,kx,ky,draw){                         // (x,y)から w×h の範囲を絵にする
  const c=used.pop()||document.createElement('canvas');c.width=max(1,ceil(w*kx));c.height=max(1,ceil(h*ky));const g=c.getContext('2d');
  g.setTransform(kx,0,0,ky,-x*kx,-y*ky);draw(g);return{c,x,y,w:c.width/kx,h:c.height/ky};
}
const pic=(key,w,h,draw,q=1)=>{let p=PIC.get(key);if(!p)PIC.set(key,p=draft(-w,-h,w*2,h*2,pk()*q,pk()*q,draw));return p};
const putPic=(c,p)=>c.drawImage(p.c,p.x,p.y,p.w,p.h);
const putAt=(c,p,x,y,s=1)=>c.drawImage(p.c,x+p.x*s,y+p.y*s,p.w*s,p.h*s);
const spinPic=(c,p,x,y,a,s=1,t=s)=>{const u=cos(a)*BK,v=sin(a)*BK;c.setTransform(u*s,v*s,-v*t,u*t,BX+x*BK,BY+y*BK);putPic(c,p);c.setTransform(BK,0,0,BK,BX,BY)};
const bar=(c,x,y,dx,dy,a,b,w,col)=>{c.setTransform(dx*BK,dy*BK,-dy*BK,dx*BK,BX+x*BK,BY+y*BK);c.fillStyle=col;c.fillRect(a,-w/2,b-a,w)};   // 向き(dx,dy)の棒。終わったら flat(c)
const flat=c=>c.setTransform(BK,0,0,BK,BX,BY);
const disc=col=>pic('d'+col,9,9,g=>dot(g,0,0,8,col));
const hoop=(col,t=12)=>pic('h'+col+t,108,108,g=>{g.strokeStyle=col;g.lineWidth=t;g.beginPath();g.arc(0,0,100,0,TAU);g.stroke()},.8);

/* 敵・札・題字の絵。b=本体 k=影 w=白い面 o=白いふち c=うら h=こげ始め n=こげ */
const boxOf=sh=>{if(!sh.box){let a=9,b=9,c=-9,d=-9;for(const f of sh.f)for(let i=1;i<f.length;i+=2){a=min(a,f[i]);c=max(c,f[i]);b=min(b,f[i+1]);d=max(d,f[i+1])}sh.box=[a,b,c,d]}return sh.box};
const FLAT={k:'#000',w:'#fff',o:'#fff',h:'#ff9628',n:'#26140a'};
function look(e,id){
  let s=e.sp;if(!s||s.v!==PV||s.sh!==e.shape||s.p!==e.pal||s.r!==e.r)s=e.sp={v:PV,sh:e.shape,p:e.pal,r:e.r};
  if(s[id])return s[id];
  const sh=e.shape,r=e.r,own=e.boss&&!e.keep||e.info||e.type==='letter',key=own?'':idOf(sh)+'/'+(id==='b'||id==='c'?id+idOf(e.pal):id)+'/'+round(r)+(e.dim?'d':'');let q=own?null:PIC.get(key);
  if(!q){const[x0,y0,x1,y1]=boxOf(sh),kx=(e.info?e.info.w:r)*pk(),ky=(e.info?e.info.h:r)*pk(),m=id==='o'?4.6*pk():2.2,px=m/kx,py=m/ky;
    q=draft(x0-px,y0-py,x1-x0+px*2,y1-y0+py*2,kx,ky,g=>{
      if(id==='b'&&e.type==='letter'){                      // 題字は紙テープを重ねて貼ったように
        for(const f of sh.f){g.save();g.translate(.012,.02);trace(g,[f]);g.fillStyle='rgba(0,0,0,.2)';g.fill();g.restore();trace(g,[f]);g.fillStyle=e.pal[f[0]];g.fill();g.strokeStyle='rgba(255,255,255,.28)';g.lineWidth=.007;g.stroke()}return}
      if(id==='b'){paint(g,sh.f,e.pal,e.info||e.dim||e.pal.ash?0:min(.045,1/r));if(e.dim)g.globalAlpha=.5;(sh.deco||e.deco)?.(g,e.info);return}
      trace(g,sh.f);
      if(id==='c'){g.fillStyle=e.pal[3];g.fill();g.fillStyle='rgba(60,40,20,.09)';trace(g,sh.f.filter((_,i)=>i%2));g.fill();return}
      if(id==='o'){g.strokeStyle='#fff';g.lineWidth=6.5/r;g.lineJoin='round';g.stroke()}
      g.fillStyle=FLAT[id];g.fill()});
    if(!own)PIC.set(key,q)}
  return s[id]=q;
}

/* ふちどり文字。同じ文字はとっておいて使い回す */
function label(c,t,s,col,f){
  const key=t+'|'+s+col+f;let q=LAB.get(key);if(q&&G.clock-q.at<2.5)return q;
  if(q){LAB.delete(key);used.push(q.c)}else if(LAB.size>60){const[k,v]=LAB.entries().next().value;LAB.delete(k);used.push(v.c)}
  const lw=max(3,s*.2),set=g=>{g.font=`${s}px ${f}`;g.textAlign='center';g.textBaseline='middle'};c.save();set(c);const w=c.measureText(t).width/2+lw,h=s*.75+lw;c.restore();
  q=draft(-w,-h,w*2,h*2,pk(),pk(),g=>{set(g);g.lineJoin='round';g.lineWidth=lw;g.strokeStyle=INK;g.strokeText(t,0,0);g.fillStyle=col;g.fillText(t,0,0)});q.at=G.clock;LAB.set(key,q);return q;
}
const outline=(c,t,x,y,s,col,f=DISP)=>putAt(c,label(c,t,s,col,f),x,y);

/* 虫 */
function updFeel(dt){                                       // 触角。根もとから順に少し遅れてついてくる
  updCape(dt);const b=P.bug,k=BUGK*(b.big||1),L=6.6*b.al*k,c=cos(P.rot),s=sin(P.rot);
  if(!P.feel)P.feel=[0,1].map(()=>Array.from({length:9},(_,i)=>({x:P.x+c*(13+i*4)*k,y:P.y+s*(13+i*4)*k})));
  P.feel.forEach((f,j)=>{const g=j?1:-1;f[0].x=P.x+(c*13-s*g*3.4)*k;f[0].y=P.y+(s*13+c*g*3.4)*k;let a=P.rot+g*(P.st==='dash'?.25:.55)+sin(G.clock*2.1+j*1.7)*.1;
    for(let i=1;i<9;i++){a+=g*.1+sin(G.clock*1.9+i*.6+j*2)*.05;const p=f[i-1],q=f[i],u=damp(38-i*3.2,dt);q.x+=(p.x+cos(a)*L-q.x)*u;q.y+=(p.y+sin(a)*L-q.y)*u;const d=hypot(q.x-p.x,q.y-p.y)||1;q.x=p.x+(q.x-p.x)/d*L;q.y=p.y+(q.y-p.y)/d*L}});
}
const isDark=m=>m.dark??(m.dark=hexv(m.bg).reduce((a,v,i)=>a+v*[.3,.59,.11][i],0)<52);
function drawPlayer(c){
  const b=P.bug,k=BUGK*(b.big||1),dead=P.st==='dead';
  if(G.run&&!dead&&(G.phase==='play'||G.phase==='clear')){  // まわりの輪 = 続けて切れる回数
    const n=P.chMax,m=min(n,floor(P.ch+1e-6)),j=round((P.ch-m)*10),z=b.big||1,w=TAU/n,g=min(.22,1.1/n);
    const arc=(q,i,u)=>{const a=-PI/2+i*w+g/2;q.moveTo(cos(a)*31,sin(a)*31);q.arc(0,0,31,a,a+(w-g)*u)},line_=(q,lw,col,f)=>{q.strokeStyle=col;q.lineWidth=lw;q.beginPath();f();q.stroke()};
    putAt(c,pic(`r${n}/${m}`,36,36,q=>{const all=()=>{for(let i=0;i<n;i++)arc(q,i,1)};line_(q,4.6,'rgba(0,0,0,.3)',all);line_(q,2.4,'rgba(255,255,255,.26)',all);line_(q,3,'#fff',()=>{for(let i=0;i<m;i++)arc(q,i,1)})}),P.x,P.y,z);
    if(m<n&&j>0)spinPic(c,pic(`p${n}/${j}`,36,36,q=>line_(q,3,'rgba(255,255,255,.6)',()=>arc(q,0,j/10))),P.x,P.y,m*w,z);
    if(P.hold||P.focus<.98)putAt(c,pic('f'+ceil(P.focus*30),42,42,q=>line_(q,2,'#ffd23c',()=>q.arc(0,0,37,-PI/2,-PI/2+TAU*ceil(P.focus*30)/30))),P.x,P.y,z);
  }
  if(isDark(G.mat)&&!dead)putAt(c,pic('halo',46,46,q=>{const g=q.createRadialGradient(0,0,6,0,0,45);g.addColorStop(0,'rgba(255,240,205,.62)');g.addColorStop(.55,'rgba(255,240,205,.26)');g.addColorStop(1,'rgba(255,240,205,0)');q.fillStyle=g;q.fillRect(-46,-46,92,92)},.6),P.x,P.y,k/.9);      // 暗いマットでは、黒い虫が見えるように下から照らす
  const cg=G.run&&P.chg>.08&&!dead?ceil(P.chg*6):0;if(cg)putAt(c,pic('glow'+cg,46,46,q=>{const g=q.createRadialGradient(0,0,4,0,0,45);g.addColorStop(0,`rgba(225,255,110,${.2+cg*.12})`);g.addColorStop(.5,`rgba(190,255,90,${.08+cg*.05})`);g.addColorStop(1,'rgba(190,255,90,0)');q.fillStyle=g;q.fillRect(-46,-46,92,92)},.6),P.x-cos(P.rot)*9,P.y-sin(P.rot)*9,k/.9);      // ホタルカミキリが光る
  const ga=P.inv>0&&!dead&&floor(P.inv*13)%2?.4:1;c.globalAlpha=ga;
  spinPic(c,pic('bs',21,11,q=>{q.fillStyle='rgba(0,0,0,.3)';q.beginPath();q.ellipse(-1,0,20,9.5,0,0,TAU);q.fill()}),P.x+3,P.y+5,P.rot,k);
  if(P.feel){for(const e of[1,0])for(const f of P.feel)for(let i=0;i<8;i++){const p=f[i],q=f[i+1],dx=q.x-p.x,dy=q.y-p.y,l=hypot(dx,dy)||1;if(e)bar(c,p.x,p.y,dx/l,dy/l,-.9,l+.9,4.2,'#fff');else{bar(c,p.x,p.y,dx/l,dy/l,-.4,l+.4,i?1.9:2.4,b.ant[i%2]);if(i&&b.saw)bar(c,p.x,p.y,dx/l*.7+dy/l*.7,dy/l*.7-dx/l*.7,-1.9,1.9,3.8,b.ant[0]);if(i&&b.id==='ruri')bar(c,p.x,p.y,dx/l,dy/l,-1.6,1.6,3.2,INK)}}flat(c)}
  if(dead){c.save();c.translate(P.x,P.y);c.rotate(P.rot);c.scale(k,-k*.92);drawBug(c,{...b,deco(){},wing:mix(b.wing,'#5a3a22',.6)},{walk:G.clock*16,jaw:.9});c.restore()}
  else{const z=ceil(k*4)/4,o=round(P.open*4),j=round(clamp(P.jaw,0,1)*4),w=o?0:((round(P.walk/TAU*10)%10)+10)%10;   // 形の変化は、何段階かの絵で見せる
    spinPic(c,pic(`b${lookId(b)}${z}/${o}/${j}/${w}`,bugW(b),o?34:21,g=>drawBug(g,b,{open:o/4,jaw:j/4,walk:w/10*TAU,cape:false}),z),P.x,P.y,P.rot,k);if(P.cape)drawCape(c,CAPES[b.wear.m],P.cape,k,'#fff')}
  c.globalAlpha=1;
}

function drawGuard(c){                                      // 身を守るもの: ラミネート・両面テープの盾・かざぐるま
  if(P.st==='dead'||!G.run)return;const k=P.bug.big||1;
  const g=max(P.lam,P.safe<2?P.safe:0);if(g>0&&G.phase!=='pick'){c.globalAlpha=min(1,g*4)*.9;spinPic(c,pic('film',36,24,q=>{q.fillStyle='rgba(190,232,250,.34)';q.strokeStyle='#e8f8ff';q.lineWidth=2.4;q.beginPath();q.roundRect?.(-31,-20,62,40,11);q.fill();q.stroke();q.fillStyle='rgba(255,255,255,.55)';q.beginPath();q.moveTo(4,-19);q.lineTo(13,-19);q.lineTo(-3,19);q.lineTo(-12,19);q.fill()}),P.x,P.y,P.rot,k);c.globalAlpha=1}
  for(let i=0;i<P.sh;i++){const a=G.clock*1.4+i*TAU/max(1,P.sh);spinPic(c,pic('shld',8,14,q=>{q.fillStyle='rgba(0,0,0,.3)';q.fillRect(-3,-10,9,24);q.fillStyle='#ffb81c';q.fillRect(-5,-12,9,24);q.fillStyle='#fffaf0';q.fillRect(-5,-12,3.4,24)}),P.x+cos(a)*42*k,P.y+sin(a)*42*k,a)}
  if(lv('kaza'))for(const i of[0,1]){const[x,y]=kzAt(i),on=P.kz[i]<=0;c.globalAlpha=on?1:.35;spinPic(c,pic('kaza',19,19,q=>{for(let j=0;j<4;j++){q.save();q.rotate(j*PI/2);q.fillStyle=['#d2371c','#ffb81c','#2f7fc4','#17695a'][j];q.beginPath();q.moveTo(0,0);q.lineTo(0,-17);q.lineTo(14,-17);q.fill();q.fillStyle=['#ff7a5c','#ffe58a','#8fd0f5','#7cc7a5'][j];q.beginPath();q.moveTo(0,0);q.lineTo(14,-17);q.lineTo(14,-8);q.fill();q.restore()}dot(q,0,0,3,INK)}),x,y,G.clock*(on?13:3));c.globalAlpha=1}
}

/* 敵 */
function drawEnemy(c,e){
  const s=e.r*e.sc*(e.pop>0?max(.1,1-e.pop*3):1),put=(x,y,r,kx,ky)=>{const u=cos(r)*BK,v=sin(r)*BK;c.setTransform(u*kx,v*kx,-v*ky,u*ky,BX+x*BK,BY+y*BK)};
  if(e.st==='drop'){                                        // 上から降ってくる。影で場所がわかる
    const u=clamp(e.dt/.75,0,1),k=1-u*.5,z=u*u;
    put(e.x+2,e.y+3,e.rot,s*e.sx*k,s*e.sy*k);c.globalAlpha=.34-.26*u;putPic(c,look(e,'k'));
    if(e.dt<=.75){c.globalAlpha=1-z*.9;put(e.x-u*16,e.y-u*34,e.rot+u*1.3,s*e.sx*(1+z*1.1),s*e.sy*(1+z*1.1)*(1-.45*sin(u*PI)));putPic(c,look(e,'b'))}
    c.globalAlpha=1;flat(c);return;
  }
  const j=e.jolt>0?sin(e.jolt*90)*3:0,z=e.z,k=1+z*.0032,x=e.x+j,y=e.y,tape=e.type==='strip'||e.type==='letter';
  put(x+2.4+z*.3,y+4+z*.45,e.rot,s*e.sx*k,s*e.sy*k);if(!e.pal.ash||e.dim||!e.boss){c.globalAlpha=.32-min(.14,z*.0009);putPic(c,look(e,'k'));c.globalAlpha=1}
  if(e.under)for(let i=min(3,e.under.length)-1;i>=0;i--){put(x+3.4*(i+1),y+4.4*(i+1),e.rot+.13*(i%2?-1:1),s*e.sx*k,s*e.sy*k);putPic(c,look(e.under[i],'b'))}   // 下に重なった紙
  put(x,y,e.rot,s*e.sx*k,s*e.sy*k);const bare=e.boss&&e.pal.ash;if((e.hi||opt('edge'))&&!tape&&!bare)putPic(c,look(e,'o'));putPic(c,look(e,'b'));
  if(e.fire>=0||e.heat>0){c.globalAlpha=e.fire>=0?min(.85,e.fire*.95):e.heat*.5;putPic(c,look(e,e.fire>=0?'n':'h'))}
  if((e.jolt>0||e.hi&&e.type!=='letter')&&!bare){c.globalAlpha=e.jolt>0?.55:.22;putPic(c,look(e,'w'))}
  c.globalAlpha=1;flat(c);
  if(e.note)spinPic(c,pic('note',14,14,g=>{g.fillStyle='rgba(0,0,0,.25)';g.fillRect(-7,-6,18,18);g.fillStyle='#ffe14a';g.fillRect(-9,-9,18,18);g.fillStyle='#e0b31c';g.beginPath();g.moveTo(9,3);g.lineTo(9,9);g.lineTo(3,9);g.fill();line(g,[-5,-4,5,-4],1.6,INK);line(g,[-5,0,3,0],1.6,INK)}),x+e.r*.18,y-e.r*.2,.18);
  if(e.pin>0)spinPic(c,pic('pin',10,6,g=>line(g,[-7,3,-7,-1,7,-1,7,3],2.6,'#e6ebf0')),x,y,e.ph);
  if(e.warn&&!e.mark)outline(c,'!',x,y-e.r-14,20,'#ffd23c');
  if(e.mark&&!tape){const m=e.mark,o=(m.px-e.x)*m.nx+(m.py-e.y)*m.ny,h=(e.rect?max(e.hw,e.hh):e.r)*1.25;bar(c,x+m.nx*o,y+m.ny*o,m.dx,m.dy,-h,h,2.4,'#fff');flat(c)}
}
const rayOut=(x,y,a)=>{const dx=cos(a),dy=sin(a),t=min(dx>0?(W-x)/dx:dx<0?-x/dx:1e9,dy>0?(H-y)/dy:dy<0?-y/dy:1e9);return max(0,t)};
const dashes=(c,x,y,dx,dy,len,on,off,ph,w,col)=>{const n=on+off;bar(c,x,y,dx,dy,0,0,w,col);for(let t=-(((ph%n)+n)%n);t<len;t+=n){const a=max(0,t),b=min(len,t+on);if(b>a)c.fillRect(a,-w/2,b-a,w)}};
function aimedLine(c,x,y,a,al){                             // 突進の予告線
  if(!G.run)return;const l=rayOut(x,y,a),dx=cos(a),dy=sin(a);if(!l)return;c.globalAlpha=al;bar(c,x,y,dx,dy,0,l,5,'rgba(0,0,0,.3)');dashes(c,x,y,dx,dy,l,6,8,-G.clock*60,2.6,'#ffe14a');flat(c);c.globalAlpha=1;
}

/* ねらいの線 */
function drawAim(c){
  const a=P.aim;if(!a||P.st!=='idle')return;const segs=buildPath(P.x,P.y,a.dx,a.dy,a.len);if(!segs.length)return;const ok=!G.run||P.ch>=1,w=stat.blade(),end=segs[segs.length-1],col=['#fff','#ffe14a','#7ddcff','#ffa3c2'][opt('line')],K=[.75,1,1.7][opt('thick')];
  for(const k of stat.lines()){for(const s of segs)bar(c,s.x1-s.dy*k,s.y1+s.dx*k,s.dx,s.dy,-1,s.len+1,(k?3.4:5)*K,'rgba(0,0,0,.28)');let o=G.clock*-30;
    for(const s of segs){dashes(c,s.x1-s.dy*k,s.y1+s.dx*k,s.dx,s.dy,s.len,9,7,o,(k?1.8:2.8)*K,ok?col:'rgba(255,255,255,.4)');o+=s.len}}
  flat(c);
  const cr=armR();if(cr&&G.run)putAt(c,pic('ac'+cr,cr+2,cr+2,g=>{g.setLineDash([4,6]);g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=1.6;g.beginPath();g.arc(0,0,cr,0,TAU);g.stroke()}),end.x2,end.y2);
  const big=I?.touch&&G.run,er=big?24:round(w*.75);putAt(c,pic('ae'+er+col,er+2,er+2,g=>{g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(0,0,er,0,TAU);g.stroke()}),end.x2,end.y2);
  const mg=[0,36,46,62][lv('megane')];if(mg&&G.run)putAt(c,pic('am'+mg,mg,mg,q=>{const g=q.createRadialGradient(0,0,2,0,0,mg);g.addColorStop(0,'rgba(255,240,170,.85)');g.addColorStop(1,'rgba(255,190,60,0)');q.fillStyle=g;q.beginPath();q.arc(0,0,mg,0,TAU);q.fill()}),end.x2,end.y2);
  const j=round(2.5+2.5*sin(G.clock*14)),t=48+5*sin(G.clock*7);
  spinPic(c,pic('sc'+j,20,12,g=>{const o=.1+j*.064;for(const s of[-1,1]){g.save();g.rotate(s*o);g.fillStyle='#fff';g.beginPath();g.moveTo(-2,-1.6);g.lineTo(15,-.3);g.lineTo(15,.4);g.lineTo(-2,1.8);g.fill();g.strokeStyle='#ff6a4a';g.lineWidth=2.6;g.beginPath();g.arc(-6.5,-s*2.4,3.5,0,TAU);g.stroke();g.restore()}},1.15),P.x+segs[0].dx*t,P.y+segs[0].dy*t,atan2(segs[0].dy,segs[0].dx),1.15);
  if(opt('cnt')&&G.run&&(P.seen>1||big&&P.seen))outline(c,P.seen+'枚',clamp(big?end.x2:end.x2+end.dx*26,30,W-30),clamp(big?end.y2-58/view.s*.9:end.y2+end.dy*26,16,H-12),big?26:19,P.seen>4?'#ffd23c':'#fff');
}

/* 線や輪の効果 */
const streak=col=>pic('s'+col,64,8,g=>{g.fillStyle=col;g.beginPath();g.moveTo(-64,0);g.quadraticCurveTo(15,16,64,0);g.quadraticCurveTo(15,-16,-64,0);g.fill()});
function drawFx(c,under){
  for(const f of FX){if(f.t<0)continue;const u=f.t/f.life,q=1-u,lo=f.k==='ring'||f.k==='hole'||f.k==='wave'||f.k==='burst';if(lo!==under)continue;
    if(f.k==='slash')for(const g of[1,0]){const e=g*12,p=streak(g?f.c:'#ffffff');c.globalAlpha=g?q:1;for(const s of f.segs)for(const k of f.off){const T=g?f.w*q*(k?.8:1.25):f.w*q*q*(k?.4:.6);c.setTransform(s.dx*BK,s.dy*BK,-s.dy*BK,s.dx*BK,BX+(s.x1-s.dy*k)*BK,BY+(s.y1+s.dx*k)*BK);c.drawImage(p.c,-e,-T/2,s.len+e*2,T)}flat(c)}
    else if(f.k==='ring'){c.globalAlpha=q;spinPic(c,hoop(f.c),f.x,f.y,-u*5,f.r*(1-q*q*.5)/100)}
    else if(f.k==='hole'){c.globalAlpha=q;putAt(c,pic('hole',104,104,g=>{dot(g,0,0,100,'rgba(10,16,20,.75)');g.strokeStyle='#fff';g.lineWidth=5;g.stroke()},.7),f.x,f.y,f.r*min(1,u*5)/100)}
    else if(f.k==='wave'){c.globalAlpha=q*.8;putAt(c,hoop('#fff',7),f.x,f.y,f.r*(1-q*q)/100)}
    else if(f.k==='burst'){c.globalAlpha=q*.75;spinPic(c,pic('burst',102,102,g=>{g.fillStyle='#fff6d8';g.beginPath();for(let i=0;i<20;i++){const a=i/20*TAU,r=i%2?62:100;g.lineTo(cos(a)*r,sin(a)*r)}g.fill()},.8),f.x,f.y,f.x,f.r*(1-q*q*.6)/100)}
    else if(f.k==='stamp'){const z=1+max(0,.12-f.t)*6;c.globalAlpha=q;spinPic(c,pic('stamp',52,52,g=>{g.strokeStyle=g.fillStyle='#d2371c';g.lineWidth=6;g.beginPath();g.arc(0,0,46,0,TAU);g.stroke();g.font=`54px ${DISP}`;g.textAlign='center';g.textBaseline='middle';g.fillText('済',0,3)},1.6),f.x,f.y,-.16,z*1.5);putAt(c,hoop('#d2371c',7),f.x,f.y,f.r*min(1,u*4)/100)}
    else if(f.k==='beam'){for(const[w,col]of[[22*q,'rgba(255,40,30,.35)'],[9*q,'#ff3b2b'],[3.4*q,'#fff']])bar(c,f.x,f.y,f.dx,f.dy,0,f.l,w,col);flat(c)}
    else if(f.k==='bolt'){const r=rng(f.s*1000+floor(u*4)),n=7,p=[];for(let i=0;i<=n;i++){const v=i/n,m=i&&i<n?16:0;p.push([lerp(f.x1,f.x2,v)+(r()-.5)*m,lerp(f.y1,f.y2,v)+(r()-.5)*m])}
      for(const[w,col]of[[7*q,'rgba(255,225,74,.55)'],[2.4,'#fffbe0']])for(let i=0;i<n;i++){const[x,y]=p[i],dx=p[i+1][0]-x,dy=p[i+1][1]-y,l=hypot(dx,dy)||1;bar(c,x,y,dx/l,dy/l,-.8,l+.8,w,col)}flat(c)}
    else if(f.k==='wire'){const dx=f.x2-f.x1,dy=f.y2-f.y1,l=hypot(dx,dy)||1;bar(c,f.x1,f.y1,dx/l,dy/l,l*min(1,u*1.4),l*min(1,u*1.4+.16),3,'#e6ebf0');flat(c)}
    c.globalAlpha=1}
}

/* のり */
function drawGlue(c){
  if(!GL.length)return;
  for(const g of GL)for(const[w,col]of[[28,'rgba(255,250,225,.26)'],[13,'rgba(255,255,255,.2)']]){
    const cap=pic('g'+w,w/2+1,w/2+1,q=>{q.fillStyle=col;q.beginPath();q.arc(0,0,w/2,-PI/2,PI/2);q.fill()}),n=g.segs.length;c.globalAlpha=clamp((g.life-g.t)/.6,0,1);
    g.segs.forEach((s,i)=>{bar(c,s.x1,s.y1,s.dx,s.dy,0,s.len,w,col);if(!i)spinPic(c,cap,s.x1,s.y1,atan2(-s.dy,-s.dx));if(i===n-1)spinPic(c,cap,s.x2,s.y2,atan2(s.dy,s.dx))})}
  c.globalAlpha=1;flat(c);
}

function render(){
  const c=cx,d=view.dpr,k=view.s*d,z=1+cam.k,sh=G.shake,sx=sh?R(-sh,sh)*.6:0,sy=sh?R(-sh,sh)*.6:0,fx=lerp(W/2,P.x,min(1,cam.k*9)),fy=lerp(H/2,P.y,min(1,cam.k*9));
  BK=k*z;BX=view.ox*d+(fx-(fx-sx)*z)*k;BY=view.oy*d+(fy-(fy-sy)*z)*k;
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;if(z!==1||sh||oldMat||!mat){c.fillStyle=G.mat.bg;c.fillRect(0,0,cv.width,cv.height)}
  flat(c);const mx=-view.ox/view.s,my=-view.oy/view.s,mw=view.w/view.s,mh=view.h/view.s;
  if(mat)RC&&G.mat.tile?raceMat(c,mx,my,mw,mh):c.drawImage(mat,mx,my,mw,mh);if(RC)drawRace(c,0);
  if(oldMat){const u=oldT*oldT*(3-2*oldT);c.fillStyle='rgba(0,0,0,.25)';c.fillRect(mx-mw*u*1.05+mw,my,14,mh);c.drawImage(oldMat,mx-mw*u*1.05,my,mw,mh)}
  for(const p of LAND)drawPiece(c,p,p.dl,true);
  if(WZ.on||G.omo>0||WZ.out.length)drawWz(c,0);drawGlue(c);drawFx(c,true);G.dir?.boss?.draw?.(c,0);if(HZ.length)drawHz(c);
  for(const g of ST){c.globalAlpha=min(1,(6-g.t)*2)*(g.t<.25?.4:1);for(const q of g.segs)bar(c,q.x1,q.y1,q.dx,q.dy,0,q.len,4.4,'rgba(0,0,0,.3)');for(const q of g.segs){bar(c,q.x1,q.y1,q.dx,q.dy,0,q.len,2.4,'#fffdf7');dashes(c,q.x1,q.y1,q.dx,q.dy,q.len,5,7,0,2.4,'#d2371c')}flat(c);c.globalAlpha=1}
  for(const k of TK)spinPic(c,pic('tack',8,8,g=>{dot(g,1,2,6,'rgba(0,0,0,.3)');dot(g,0,0,6,'#ffb81c');dot(g,-1.5,-1.5,2.4,'#fff0a6')}),k.x,k.y,0,k.t<.12?2-k.t*8:1);
  for(const g of RG){c.globalAlpha=(1-g.r/g.R)*.75+.25;putAt(c,hoop('#ffe14a',g.r<70?14:8),g.x,g.y,g.r/100);c.globalAlpha=1}
  for(const e of E){if(e.dead)continue;if(e.type==='plane'&&e.s==='aim')aimedLine(c,e.x,e.y,e.rot,e.w<.3?.95:.5);if(e.form==='plane'&&G.dir?.boss?.s==='aim')aimedLine(c,e.x,e.y,e.rot,.9);if(e.type==='kusu'&&G.dir?.boss?.s==='tele')aimedLine(c,e.x,e.y,G.dir.boss.a??0,.9);if(e.type==='sumo'&&G.dir?.boss?.s==='ready')aimedLine(c,e.x,e.y,G.dir.boss.a??0,.9)}
  for(const e of E)if(!e.dead&&!e.fly&&e.z<=26)drawEnemy(c,e);
  for(const e of E)if(!e.dead&&e.fly&&e.z<=26)drawEnemy(c,e);
  if(LHV.length)drawLanded(c);if(FL.length)drawFlock(c);G.dir?.boss?.draw?.(c,1);if(RC)drawRace(c,1);
  for(const p of PC){if(p.ghost)c.globalAlpha=clamp(p.g??1,0,1);drawPiece(c,p,p.pal,!p.ghost);c.globalAlpha=1}if(HV.length)drawHalves(c);
  if(P.dash){const g=P.dash;c.globalAlpha=.8;for(let i=0;i<=g.k&&i<g.segs.length;i++){const s=g.segs[i];bar(c,s.x1,s.y1,s.dx,s.dy,0,i<g.k?s.len:g.u,stat.blade()*1.1,edgeCol())}c.globalAlpha=1;flat(c)}
  if(CO)drawCo(c);drawPlayer(c);drawGuard(c);
  for(const e of E)if(!e.dead&&e.z>26)drawEnemy(c,e);
  if(SH){const p=lerp(-30,(SH.x?W:H)+30,SH.u),L=SH.x?H:W,n=ceil(L/26);const put=(a,b,w,h,col)=>{c.fillStyle=col;SH.x?c.fillRect(a,b,w,h):c.fillRect(b,a,h,w)};put(p-16,0,30,L,'rgba(0,0,0,.35)');put(p-20,0,26,L,'#3a4150');put(p-20,0,7,L,'#7d8593');for(let i=0;i<n;i++)put(p+6+4*sin(G.clock*50+i*2),i*L/n+3,15,L/n-6,'#dfe4ea')}
  if(G.run&&MD().dark)drawDark(c);
  for(const b of BL){const x=cos(b.rot),y=sin(b.rot);bar(c,b.x+2,b.y+3,x,y,-8,8,6.8,'rgba(0,0,0,.35)');bar(c,b.x,b.y,x,y,-9.4,9.4,9.6,'#d2371c');bar(c,b.x,b.y,x,y,-7.6,7.6,6,b.col)}if(BL.length)flat(c);
  drawFx(c,false);
  for(const p of PT){const q=1-p.t/p.life;if(p.k==='e'){c.globalAlpha=q;putAt(c,disc(p.col),p.x,p.y-p.z*.4,p.s*q/8)}else{c.globalAlpha=min(1,q*3);bar(c,p.x,p.y,cos(p.rot),sin(p.rot),-p.s,p.s,p.s*1.4*abs(cos(p.f))+.4,p.col);flat(c)}}c.globalAlpha=1;
  if(G.scroll){const s=G.scroll,u=min(1,s.t/.35),l=150*u*(2-u),w=52,q=clamp(3.2-s.t,0,1);c.save();c.globalAlpha=q;c.translate(clamp(s.x,40,W-40),clamp(s.y,10,H-160));c.fillStyle='rgba(0,0,0,.3)';c.fillRect(-w/2+4,6,w,l);c.fillStyle='#fffdf7';c.fillRect(-w/2,0,w,l);c.fillStyle='#d2371c';c.fillRect(-w/2,0,w,7);c.fillRect(-w/2,max(0,l-7),w,7);c.beginPath();c.rect(-w/2,0,w,l);c.clip();c.fillStyle='#d2371c';c.font=`25px ${DISP}`;c.textAlign='center';c.textBaseline='middle';[...'おみごと'].forEach((t,i)=>c.fillText(t,0,32+i*30));c.restore()}
  if(G.phase==='title')drawGuide(c);
  if(WZ.on||G.omo>0||WZ.out.length)drawWz(c,1);drawAim(c);
  for(const t of TX){const q=1-t.t/t.life,b=t.big?1+.55*max(0,1-t.t/.13):1,y=t.y-(t.big?t.t*8:t.t*26);c.globalAlpha=min(1,q*3.2);if(t.txt)spinPic(c,label(c,t.txt,t.size,t.c,DISP),t.x,y,t.rot,b);if(t.sub)spinPic(c,label(c,t.sub,min(24,12+t.size*.18),'#fff',DISP),t.x-sin(t.rot)*(t.size*.5+13),y+(t.size*.5+13)*b,t.rot,b)}c.globalAlpha=1;
  if(G.ban){const b=G.ban,t=b.t+(b.t<0?1.1:0),u=clamp(t/.24,0,1),e=b.e;e.x=lerp(-e.info.w,W/2,1-(1-u)**3);drawEnemy(c,e)}
  if(VS.on)drawVs(c);
  c.setTransform(1,0,0,1,0,0);
  if(G.flash>0){c.fillStyle=`rgba(${G.flashC},${(G.flash*.6*opt('flash')/100).toFixed(3)})`;c.fillRect(0,0,cv.width,cv.height)}
  if(P.hold&&G.run&&!RC&&P.focus>0&&G.phase==='play'){c.fillStyle='rgba(6,14,30,.2)';c.fillRect(0,0,cv.width,view.oy*d);}
  if(G.flip)drawFlip();
}
/* タイトルで、はじめ方を見せる動く見本 */
function drawGuide(c){
  if(G.scene!=='title'&&!G.go)outline(c,G.scene==='modes'?'モードを選ぶ':G.scene==='ura'?'裏モード':G.scene==='bosses'?'ボスラッシュ':'コースを選ぶ',W/2,30,25,'#fff');
  if(G.go||P.hold||P.st!=='idle')return;const b=E.find(e=>e.btn==='new'&&!e.dead);if(!b)return;
  const u=(G.ghost%3.2)/3.2,x1=P.x,y1=P.y,dx=b.x+b.hw*.66-x1,dy=b.y+b.hh*.2-y1,l=hypot(dx,dy)||1,v=clamp((u-.12)/.42,0,1),e=v*v*(3-2*v),al=u>.8?max(0,1-(u-.8)*8):min(1,u*9),x=x1+dx*e,y=y1+dy*e;
  c.globalAlpha=al;if(e*l>46)dashes(c,x1+dx/l*46,y1+dy/l*46,dx/l,dy/l,e*l-46,9,7,0,2.8,'#fff');flat(c);
  const t=touchy,on=u<.62;c.globalAlpha=al*(t?on?.85:.5:1);
  putAt(c,pic('hand'+t+on,16,24,g=>{g.fillStyle='#fff';g.strokeStyle=INK;g.lineWidth=2;g.lineJoin='round';g.beginPath();if(t)g.arc(0,0,on?11:14,0,TAU);else{g.moveTo(0,0);g.lineTo(0,19);g.lineTo(5,14.6);g.lineTo(8.4,21.6);g.lineTo(11.6,20);g.lineTo(8.4,13.4);g.lineTo(14.6,13.4);g.closePath()}g.fill();g.stroke()}),x+3,y+3,on?1:1.12);
  c.globalAlpha=1;const hy=E.reduce((a,e)=>e.btn?max(a,e.y+e.hh):a,0)+19;if(hy*view.s+view.oy<view.h-navH()-8)outline(c,t?'切りたい札をタップ':'長押しでねらい、離すと切る',W/2,hy,17,'#fff');
}

/* ---------- 時間を進める ---------- */
function danger(){                                          // もうすぐ何かに当たりそうか
  for(const e of E){if(e.dead||e.mark||!e.harm||e.st==='drop'||e.calm>0||e.z>18)continue;const d=hypot(e.x-P.x,e.y-P.y)-reach(e)*.8-P.r;if(d<20&&(e.boss||e.fly||d<11))return true}
  for(const b of BL)if(!b.dead){const dx=P.x-b.x,dy=P.y-b.y,d=hypot(dx,dy);if(d<62&&(b.vx*dx+b.vy*dy)/(d*hypot(b.vx,b.vy)||1)>.94)return true}
  for(const h of HZ)if(h.live&&h.warn-h.t<.42&&h.t<h.warn&&inHz(h,P.x,P.y,2))return true;let near=0;for(const o of FL)if(!(o.calm>0)&&(o.x-P.x)**2+(o.y-P.y)**2<1150&&(!o.p||++near>2))return true;
  return false;
}
let trT=.5;
function tick(dtR){
  BUGK+=((G.phase==='title'?1.75:.9)-BUGK)*damp(7,dtR);
  G.clock+=dtR;if(toastT>0&&(toastT-=dtR)<=0)$('#toast').classList.remove('on');
  if(G.paused)return;HOOK.tick?.(dtR);
  for(const q of Q)q.t-=dtR;const due=Q.filter(q=>q.t<=0);if(due.length){Q=Q.filter(q=>q.t>0);due.sort((a,b)=>a.t-b.t).forEach(q=>q.fn())}
  if(G.phase==='over')return;
  const live=G.phase==='play'||G.phase==='clear'||G.phase==='title';let ts=1;
  if(P.hold&&live&&!(RC&&G.run)){ts=P.focus>0?stat.slow():.6;if(G.run)P.focus=max(0,P.focus-dtR/stat.focus())}else P.focus=min(1,P.focus+dtR*.6);
  if(G.freeze>0){G.freeze-=dtR;ts=min(ts,.04)}if(G.slowT>0){G.slowT-=dtR;ts=min(ts,.22)}
  ts=wzTick(dtR,ts);if(P.bug.glow&&P.hold&&P.aim&&G.run&&P.st==='idle'){const w=P.chg||0;P.chg=min(1,w+dtR/.85);if(w<1&&P.chg>=1){A.pluck(deg(7,YO),.35);buzz(8)}}
  G.ts+=(ts-G.ts)*damp(ts<G.ts?42:22,dtR);const dt=dtR*G.ts,dv=dtR*max(G.ts,.3);
  if(G.run&&G.phase==='play'){G.st.time+=dtR;if((trT-=dtR)<=0){trT=.5;bestCheck();trCheck()}}
  // 虫
  if(P.st==='dash')moveDash(dtR);if(RC)raceTick(dtR);
  if(G.phase==='title'){                                    // 台の上: 虫は定位置へ歩いてもどる。はらいのけた紙は上へ
    if(G.home&&P.st==='idle'&&!P.hold&&!G.go){const q=damp(5,dtR);P.x+=(G.home[0]-P.x)*q;P.y+=(G.home[1]-P.y)*q}
    if(G.out){const o=G.out;o.t+=dtR;for(const e of E)if((e.off+=dtR)>0){e.vo=(e.vo||0)+6200*dtR;e.y-=e.vo*dtR;e.rot+=dtR*((e.x>W/2)-.5)*3}if(o.t>.62){E=[];G.out=null;o.fn()}}
    if(G.vort)updVort(dtR);
    if((G.scene==='modes'||G.scene==='ura')&&P.hold&&/^[mu]:/.test(G.only?.btn||'')){const k=G.only.btn.slice(2),t=k==='daily'?'全員が同じ虫・同じ文房具・同じ並び。1日に何度でも挑める':k==='week'?weekRule(weekAt()).s:MODES[k]?.d;if(t&&$('#toast').textContent!==t)toast(t,.4);else toastT=.4}
  }
  if(P.safe>0)P.safe-=dt;if(P.vx||P.vy){if(P.st==='idle'){P.x=clamp(P.x+P.vx*dtR,21,W-21);P.y=clamp(P.y+P.vy*dtR,21,H-21)}const q=exp((G.run&&MD().ice?-2.3:-7)*dtR);P.vx*=q;P.vy*=q;if(abs(P.vx)+abs(P.vy)<6)P.vx=P.vy=0}
  if(P.inv>0)P.inv-=dt;if(P.grace>0)P.grace-=max(dt,dtR*.45);if(P.lam>0)P.lam-=dtR;if(G.cry>0)G.cry-=dtR;P.ch=min(P.chMax,P.ch+(G.omo>0?dtR:dt)/stat.regen());
  if(P.st==='idle'){
    if(I)aimNow();
    if(P.buf){P.buf.t-=dtR;if(!G.run||P.ch>=1){const b=P.buf;P.buf=null;const a=b.abs?b.as?assist(aimTo(b.tx,b.ty,44)):aimTo(b.tx,b.ty):b;if(a)fireDash(a.dx,a.dy,a.len)}else if(P.buf.t<=0){P.buf=null;A.dry()}}
    const w=P.aim?atan2(P.aim.dy,P.aim.dx):P.hover&&!touchy&&!G.vort?atan2(P.hover[1]-P.y,P.hover[0]-P.x):null;if(w!==null&&P.st==='idle'){P.walk+=abs(angDiff(P.rot,w))*dtR*30;P.rot=turn(P.rot,w,(P.aim?26:G.phase==='title'?14:5)*dtR)}
  }
  if(G.phase==='title'){updSpin(dtR);if(G.flip)updFlip(dtR)}
  P.open+=((P.st==='dash'?1:0)-P.open)*damp(P.st==='dash'?60:14,dtR);P.jaw+=((P.hold?.95:.35)-P.jaw)*damp(18,dtR);if(P.st==='dead')P.walk+=dtR*14;updFeel(dtR);
  // ねらった先の数・虫めがね
  P.seen=0;const a=P.st==='idle'&&P.aim;for(const e of E)e.hi=false;
  if(a){const segs=buildPath(P.x,P.y,a.dx,a.dy,a.len);if(G.run&&P.hold)magnet(segs,dtR);if(G.phase==='title'&&segs.length){const q=segs[segs.length-1];G.only=pickStrip(q.x2,q.y2)}const ls=stat.lines(),w=stat.blade();for(const e of E)if(canCut(e)&&segs.some(s=>ls.some(k=>segHit(e,s.x1-s.dy*k,s.y1+s.dx*k,s.x2-s.dy*k,s.y2+s.dx*k,w)))){e.hi=true;P.seen++}
    for(const o of FL)if(segs.some(s=>ls.some(k=>dotHit(o,s.x1-s.dy*k,s.y1+s.dx*k,s.x2-s.dy*k,s.y2+s.dx*k,w))))P.seen++;
    const g=[0,36,46,62][lv('megane')],q=segs[segs.length-1];if(g&&q&&G.phase==='play')for(const e of E)if(canCut(e)&&e.fire<0){if(hypot(e.x-q.x2,e.y-q.y2)<g+e.r*.5){e.heat+=dtR*1.9;if(e.heat>=1){e.heat=0;if(e.boss)damage(e,null,null,1);else{e.fire=0;A.noise(1200,.25,.16)}}}else e.heat=max(0,e.heat-dtR)}}
  if(I?.touch&&G.run&&P.seen>P.was)buzz(6);P.was=P.seen;      // ねらいに紙が入るたび、指へ小さく伝える
  if((opt('help')===2||opt('help')===1&&(G.touch||MD().hp>1))&&!RC&&G.run&&G.phase==='play'&&!P.hold&&P.st==='idle'&&!guarded()&&!(G.cry>0)&&danger()){G.slowT=max(G.slowT,.5);G.cry=3.4;FX.push({k:'wave',x:P.x,y:P.y,r:64,t:0,life:.4});say(P.x,P.y-40,'あぶない!',17,{c:'#ffe14a',life:.6})}
  // 進行と敵
  updDir(dt);
  if(live||G.phase==='dying'||G.phase==='winning'){for(const e of E)updEnemy(e,dt,dtR);if(G.run&&!RC)separate();updGear(dt,dtR);if(HZ.length)updHz(dt);if(FL.length)updFlock(dt);
    for(const b of BL){b.t+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.rot+=b.vr*dt;if(b.x<-20||b.y<-20||b.x>W+20||b.y>H+20)b.dead=true;else if(!b.dead&&(b.x-P.x)**2+(b.y-P.y)**2<(P.r+6)**2&&P.st==='idle'&&!guarded()){b.dead=true;hurt(null)}}}
  if(G.chain&&G.phase==='play'&&E.some(e=>!e.dead&&!e.free&&e.st!=='drop')){G.chainT-=dt/stat.chainSec();if(G.chainT<=0)G.chain=0}
  E=E.filter(e=>!e.dead);BL=BL.filter(b=>!b.dead);
  for(const g of GL)g.t+=dt;GL=GL.filter(g=>g.t<g.life);
  // 切れ端・粒・文字
  for(let i=PC.length-1;i>=0;i--){const p=PC[i];p.vz=max(-150,p.vz-640*dv);p.z+=p.vz*dv;const q=exp(-1.7*dv);p.vx*=q;p.vy*=q;p.x+=p.vx*dv;p.y+=p.vy*dv;p.rot+=p.vr*dv;p.f+=p.vf*dv;if(p.ghost){p.g=(p.g??1.25)-dtR*1.9;if(p.g<=0)p.z=0}if(p.z<=0){PC.splice(i,1);settle(p)}}
  if(HV.length)updHalves(dv);if((LAND.length||CUTS.length||LHV.length)&&((landT+=dtR)>.24||LAND.length>16))flushLand();
  for(const p of PT){p.t+=dv;const q=exp(-2.2*dv);p.vx*=q;p.vy*=q;if(p.k==='c'){p.vz=max(-90,p.vz-420*dv);p.z=max(0,p.z+p.vz*dv);p.f+=p.vf*dv;p.rot+=p.vr*dv;if(p.z<=0&&p.t>.2)p.t=max(p.t,p.life-.25)}p.x+=p.vx*dv;p.y+=p.vy*dv}PT=PT.filter(p=>p.t<p.life);
  for(const f of FX)f.t+=dtR;FX=FX.filter(f=>f.t<f.life);for(const t of TX)t.t+=dtR;TX=TX.filter(t=>!t.dead&&t.t<t.life);
  if(G.scroll&&(G.scroll.t+=dtR)>3.2)G.scroll=null;
  if(G.ban){const b=G.ban;b.t+=dtR;if(b.t>1.02){const e=b.e,q=R(-.35,.35);e.x=W/2;slice(e,{nx:-sin(q),ny:cos(q),dx:cos(q),dy:sin(q),px:e.x+R(-40,40),py:e.y,pow:1},null,1.1);FX.push({k:'slash',segs:[{x1:e.x-cos(q)*e.hw*1.15,y1:e.y-sin(q)*e.hw*1.15,x2:e.x+cos(q)*e.hw*1.15,y2:e.y+sin(q)*e.hw*1.15,dx:cos(q),dy:sin(q)}],off:[0],t:0,life:.24,w:9,c:'#fff'});A.snip(1);G.ban=null}}
  if(oldMat){oldT+=dtR/.75;if(oldT>=1){spare=oldMat;oldMat=null}}
  G.ghost=(G.ghost||0)+dtR;G.shake=max(0,G.shake-dtR*(20+G.shake*7));G.flash=max(0,(G.flash||0)-dtR*2.4);cam.k*=exp(-7*dtR);if(cam.k<.0005)cam.k=0;
  updHud();
}
