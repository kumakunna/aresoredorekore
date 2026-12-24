/* ケタちがい ── 文房具
   はさみ・赤鉛筆・はんこ・カッティングマット・桁カウンター・付箋。すべて手描きの図形。 */

/* ---------- はさみ ---------- 原点=支点。刃は上(-y)、持ち手は下(+y)。open は開き(ラジアン) */
const SKINS = {
  classic:{name:'事務ばさみ', h:C.blue, d:C.blueDk, l:C.blueHi, blade:'plain', need:0},
  kids:   {name:'工作ばさみ', h:C.yellow, d:'#d99a00', l:'#fff3a8', blade:'round', need:8},
  zigzag: {name:'ギザギザばさみ', h:C.magenta, d:'#93004a', l:'#ff8fbf', blade:'zigzag', need:20},
  tailor: {name:'裁ちばさみ', h:'#2a2927', d:'#0c0b0a', l:'#85827b', blade:'long', need:40},
  gold:   {name:'金のはさみ', h:'#eab308', d:'#9a6a00', l:'#fff0a0', blade:'gold', need:65},
  crab:   {name:'カニ', h:'#e2431f', d:'#9f1f08', l:'#ff9a75', blade:'crab', need:100}
};
function drawScissors(c,open,skin){
  const k=SKINS[skin]||SKINS.classic;
  if(k.blade==='crab') return drawCrab(c,open,k);
  const gold=k.blade==='gold', st=gold?'#f5cf4a':C.steel, stD=gold?'#b07e08':C.steelDk, stH=gold?'#fff6c9':C.steelHi, L=k.blade==='long'?62:k.blade==='round'?46:54;
  c.lineJoin='round'; c.lineCap='round';
  for(const s of [1,-1]){
    c.save(); c.scale(s,1); c.rotate(-open/2);
    /* 刃 */
    const b=new Path2D(); b.moveTo(-7,9); b.quadraticCurveTo(-10,-8,-8.4,-L*.52);
    if(k.blade==='round') b.bezierCurveTo(-7.6,-L*.92,-2,-L,1.8,-L*.90); else b.quadraticCurveTo(-6,-L*.82,1.2,-L);
    if(k.blade==='zigzag'){ for(let y=-L+4;y<-6;y+=5){ b.lineTo(4.6,y+1.4); b.lineTo(1.4,y+4.2); } } else b.lineTo(2.6,-L*.5);
    b.lineTo(4,-2); b.lineTo(7,8); b.closePath(); c.fillStyle=st; c.fill(b); c.save(); c.clip(b);
    c.fillStyle=stD; c.beginPath(); c.moveTo(-14,14); c.lineTo(-14,-L-2); c.lineTo(-4.6,-L-2); c.quadraticCurveTo(-5.6,-L*.4,-3.6,14); c.closePath(); c.fill();
    c.fillStyle=stH; c.fillRect(0,-L-2,12,L+16); c.restore();
    c.strokeStyle=C.ink; c.lineWidth=1.7; c.stroke(b);
    /* 持ち手 */
    c.beginPath(); c.moveTo(-3,3); c.bezierCurveTo(2,14,5,18,7,25); c.lineTo(15,21); c.bezierCurveTo(12,12,9,7,6,0); c.closePath(); c.fillStyle=k.h; c.fill(); c.stroke();
    c.save(); c.translate(18,39); c.rotate(-.16);
    c.beginPath(); c.ellipse(0,0,14.5,19.5,0,0,TAU); c.ellipse(-.4,.4,8,12.6,0,0,TAU,true); c.fillStyle=k.h; c.fill('evenodd');
    c.beginPath(); c.ellipse(0,0,14.5,19.5,0,.1,Math.PI*.86); c.ellipse(-.4,.4,8,12.6,0,Math.PI*.86,.1,true); c.closePath(); c.fillStyle=k.d; c.fill();
    c.beginPath(); c.ellipse(-.2,.1,11.4,16.2,0,Math.PI*1.12,Math.PI*1.52); c.strokeStyle=k.l; c.lineWidth=2.4; c.stroke();
    c.strokeStyle=C.ink; c.lineWidth=1.7; c.beginPath(); c.ellipse(0,0,14.5,19.5,0,0,TAU); c.stroke(); c.beginPath(); c.ellipse(-.4,.4,8,12.6,0,0,TAU); c.stroke(); c.restore();
    c.restore();
  }
  c.beginPath(); c.arc(0,2,4.4,0,TAU); c.fillStyle=stD; c.fill(); c.strokeStyle=C.ink; c.lineWidth=1.5; c.stroke(); c.beginPath(); c.moveTo(-2.4,3.6); c.lineTo(2.4,.4); c.stroke();
}
function drawCrab(c,open,k){
  c.lineJoin='round'; c.lineCap='round'; c.strokeStyle=C.ink;
  for(const s of [1,-1]){ c.save(); c.scale(s,1); c.rotate(-open/2); const b=new Path2D(); b.moveTo(2,10); b.bezierCurveTo(-18,4,-20,-28,-6,-54); b.bezierCurveTo(-4,-44,-1,-36,3,-34); b.lineTo(-1.4,-27); b.lineTo(4,-22); b.lineTo(-1,-14); b.lineTo(4,-6); b.closePath(); c.fillStyle=k.h; c.fill(b); c.save(); c.clip(b); c.beginPath(); c.moveTo(-24,12); c.lineTo(-24,-50); c.quadraticCurveTo(-13,-20,-6,12); c.closePath(); c.fillStyle=k.d; c.fill(); c.restore(); c.lineWidth=1.8; c.stroke(b); for(let i=0;i<3;i++){ c.beginPath(); c.arc(-8+i*1.4,-30+i*11,1.5,0,TAU); c.fillStyle=k.l; c.fill(); } c.restore(); }
  c.beginPath(); c.moveTo(-9,10); c.lineTo(9,10); c.lineTo(12,30); c.lineTo(-12,30); c.closePath(); c.fillStyle=k.d; c.fill(); c.lineWidth=1.8; c.stroke();
  c.beginPath(); c.ellipse(0,42,25,17,0,0,TAU); c.fillStyle=k.h; c.fill(); c.stroke(); c.beginPath(); c.ellipse(0,49,19,8,0,0,TAU); c.fillStyle=k.d; c.fill();
  for(const s of [-1,1]){ c.beginPath(); c.moveTo(s*8,28); c.lineTo(s*9,22); c.stroke(); c.beginPath(); c.arc(s*9,20,5,0,TAU); c.fillStyle='#fff'; c.fill(); c.stroke(); c.beginPath(); c.arc(s*9,19,2.1,0,TAU); c.fillStyle=C.ink; c.fill(); }
}

/* ---------- 赤鉛筆 ---------- 原点=芯の先。軸は -x に伸びる。part: 0=全部 1=前半分 2=後ろ半分 */
const PEN_LEN=122;
function drawPencil(c,part,kind){
  const W=7.4, body=kind==='man'?['#5a5852','#2c2a27','#100f0e']:['#ff6a4a',C.red,C.redDk], brk=-70;
  c.save(); c.lineJoin='round'; c.strokeStyle=C.ink; c.lineWidth=1.6;
  const x0=part===1?brk:-PEN_LEN, x1=part===2?brk:-25;
  if(part){ c.beginPath(); if(part===1){ c.moveTo(6,-W-4); c.lineTo(brk+3,-W-4); c.lineTo(brk-5,-W*.5); c.lineTo(brk+3,-1); c.lineTo(brk-6,W*.45); c.lineTo(brk+2,W+4); c.lineTo(6,W+4); } else { c.moveTo(-PEN_LEN-6,-W-4); c.lineTo(brk+3,-W-4); c.lineTo(brk-5,-W*.5); c.lineTo(brk+3,-1); c.lineTo(brk-6,W*.45); c.lineTo(brk+2,W+4); c.lineTo(-PEN_LEN-6,W+4); } c.closePath(); c.clip(); }
  if(part!==1){ c.beginPath(); c.roundRect(-PEN_LEN,-W,14,W*2,3); c.fillStyle=kind==='man'?C.yellow:'#f4efe2'; c.fill(); c.stroke(); }
  c.fillStyle=body[0]; c.fillRect(-PEN_LEN+9,-W,PEN_LEN-34,W*.72); c.fillStyle=body[1]; c.fillRect(-PEN_LEN+9,-W+W*.72,PEN_LEN-34,W*.72); c.fillStyle=body[2]; c.fillRect(-PEN_LEN+9,W*.44,PEN_LEN-34,W*.56);
  c.fillStyle=C.yellow; c.fillRect(-PEN_LEN+16,-W,2.4,W*2); c.fillRect(-PEN_LEN+20,-W,1.2,W*2);
  c.strokeRect(-PEN_LEN+9,-W,PEN_LEN-34,W*2);
  c.save(); c.fillStyle=C.yellow; c.font='8.4px '+FACE.min; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillText(kind==='man'?'万年筆':'校閲部',-58,2.9); c.restore();
  if(part!==2){ /* 削った木と芯 */
    c.beginPath(); c.moveTo(-25,-W); c.quadraticCurveTo(-28.5,-W*.66,-25,-W*.36); c.quadraticCurveTo(-29,0,-25,W*.36); c.quadraticCurveTo(-28.5,W*.66,-25,W); c.lineTo(-1,0); c.closePath(); c.fillStyle=kind==='man'?'#e9c451':'#edcf9d'; c.fill(); c.save(); c.clip(); c.fillStyle='rgba(120,70,20,.35)'; c.fillRect(-32,W*.2,34,W); c.restore(); c.stroke();
    c.beginPath(); c.moveTo(-9,-W*.36); c.lineTo(0,0); c.lineTo(-9,W*.36); c.closePath(); c.fillStyle=kind==='man'?C.ink:C.red; c.fill(); c.stroke(); }
  if(part){ /* 折れ口 */ c.beginPath(); c.moveTo(brk+3,-W); c.lineTo(brk-5,-W*.5); c.lineTo(brk+3,-1); c.lineTo(brk-6,W*.45); c.lineTo(brk+2,W); c.lineWidth=5; c.strokeStyle='#f0d3a0'; c.stroke(); }
  c.restore();
}

/* ---------- はんこ（段位） ---------- かすれは白い点を抜いて作る */
const _seal={};
function sealSprite(k){
  if(_seal[k]) return _seal[k]; const n=200, cv=makeCanvas(n,n), c=cv.getContext('2d'); c.translate(n/2,n/2); c.scale(n/100,n/100); c.fillStyle=C.red; c.strokeStyle=C.red;
  c.lineWidth=3.6; c.beginPath(); c.arc(0,0,44,0,TAU); c.stroke(); c.lineWidth=1.2; c.beginPath(); c.arc(0,0,39.6,0,TAU); c.stroke();
  const T=(ch,x,y,w,h,f='min')=>{ c.save(); c.translate(x,y); const s=60; c.font=s+'px '+FACE[f]; c.textAlign='center'; c.textBaseline='alphabetic'; c.scale(w/s,h/s); c.fillText(ch,0,s*glyphDy(f,'国')); c.restore(); };
  if(k.length===1) T(k,0,0,60,60); else if(k.length===2){ T(k[0],0,-17,38,33); T(k[1],0,17,38,33); } else if(k.length===3){ for(let i=0;i<3;i++) T(k[i],0,-23+i*23,32,23); } else { T(k[0],15,-15,29,30); T(k[1],15,15,29,30); T(k[2],-15,-15,29,30); T(k[3],-15,15,29,30); }
  const R=makeRng(k.charCodeAt(0)); c.globalCompositeOperation='destination-out'; for(let i=0;i<340;i++){ const a=R()*TAU,r=R()*50; c.beginPath(); c.arc(Math.cos(a)*r,Math.sin(a)*r,R()*R()*1.5,0,TAU); c.fillStyle=`rgba(0,0,0,${.3+R()*.6})`; c.fill(); }
  const g=c.createRadialGradient(-22,26,4,-10,14,70); g.addColorStop(0,'rgba(0,0,0,.42)'); g.addColorStop(.6,'rgba(0,0,0,.06)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(-60,-60,120,120);
  return _seal[k]=cv;
}

/* ---------- カッティングマット ---------- */
function paintMat(cv,scale,ox,oy){
  const c=cv.getContext('2d'), W=cv.width/scale, H=cv.height/scale; c.setTransform(scale,0,0,scale,0,0); c.fillStyle=C.mat; c.fillRect(0,0,W,H);
  const u=11, sx=((ox%u)+u)%u, sy=((oy%u)+u)%u; const major=(v,o)=>Math.round((v-o)/u)%5===0;
  c.lineWidth=.45; c.strokeStyle='rgba(214,226,150,.20)'; c.beginPath(); for(let x=sx;x<W;x+=u) if(!major(x,ox)){ c.moveTo(x,0); c.lineTo(x,H);} for(let y=sy;y<H;y+=u) if(!major(y,oy)){ c.moveTo(0,y); c.lineTo(W,y);} c.stroke();
  c.lineWidth=.9; c.strokeStyle='rgba(222,233,158,.46)'; c.beginPath(); for(let x=sx;x<W;x+=u) if(major(x,ox)){ c.moveTo(x,0); c.lineTo(x,H);} for(let y=sy;y<H;y+=u) if(major(y,oy)){ c.moveTo(0,y); c.lineTo(W,y);} c.stroke();
  c.lineWidth=.8; c.strokeStyle='rgba(222,233,158,.30)'; c.beginPath(); for(const a of [1,-1]) for(let k=-2;k<=2;k++){ c.moveTo(W/2+k*220-a*H/2,0); c.lineTo(W/2+k*220+a*H/2,H);} c.stroke();
  /* 使いこんだ切り傷 */
  const R=makeRng(77); c.lineCap='round'; for(let i=0;i<Math.min(90,W*H/9000);i++){ const x=R()*W,y=R()*H,a=(R()<.5?0:Math.PI/2)+(R()-.5)*.5,l=12+R()*60; c.strokeStyle=R()<.5?'rgba(8,40,30,.42)':'rgba(255,255,255,.10)'; c.lineWidth=.6; c.beginPath(); c.moveTo(x,y); c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); c.stroke(); }
}

/* ---------- 桁カウンター（回る数字） ---------- */
function drawCounter(c,x,y,v,digits,jolt){
  const cw=25, h=37, w=digits*cw+34; c.save(); c.translate(x,y+jolt);
  c.fillStyle='rgba(4,28,20,.45)'; c.beginPath(); c.roundRect(3,4,w,h+10,6); c.fill();
  c.fillStyle='#b9c1c6'; c.beginPath(); c.roundRect(0,0,w,h+10,6); c.fill(); c.fillStyle='#8b969c'; c.beginPath(); c.roundRect(0,h*.62,w,h*.38+10,[0,0,6,6]); c.fill(); c.strokeStyle=C.ink; c.lineWidth=1.8; c.beginPath(); c.roundRect(0,0,w,h+10,6); c.stroke();
  c.save(); c.beginPath(); c.rect(5,5,digits*cw,h); c.clip(); c.fillStyle='#161513'; c.fillRect(5,5,digits*cw,h);
  c.font='25px '+FACE.dela; c.textAlign='center'; c.textBaseline='alphabetic';
  for(let i=0;i<digits;i++){ const p=Math.pow(10,digits-1-i); let q=v/p; const base=Math.floor(q); let fr=q-base; if(p>1) fr=clamp((fr-(1-1/p*1))*p,0,1); const d=((base%10)+10)%10, cx=5+cw*(i+.5), lead=base===0&&v<p&&p>1;
    c.fillStyle='#24221f'; c.fillRect(5+cw*i+1,5,cw-2,h); c.fillStyle=lead?'#6a675f':'#f4f2ea';
    for(let k=-1;k<=1;k++){ const n=((d+k)%10+10)%10, yy=5+h/2+(k-fr)*h*.98; if(yy<-14||yy>h+26) continue; c.fillText(n,cx,yy+25*glyphDy('dela','0')); }
    c.fillStyle='rgba(0,0,0,.55)'; c.fillRect(5+cw*i+1,5,cw-2,6); c.fillStyle='rgba(0,0,0,.28)'; c.fillRect(5+cw*i+1,11,cw-2,5); c.fillStyle='rgba(0,0,0,.42)'; c.fillRect(5+cw*i+1,h-1,cw-2,6); c.fillStyle='rgba(255,255,255,.10)'; c.fillRect(5+cw*i+1,5+h*.42,cw-2,2); }
  c.restore(); c.strokeStyle=C.ink; c.lineWidth=1.4; c.strokeRect(5,5,digits*cw,h);
  c.font='22px '+FACE.go; c.fillStyle=C.ink; c.textAlign='center'; c.fillText('桁',5+digits*cw+14.4,5+h/2+22*glyphDy('go','国')); c.restore();
  return w;
}

/* ---------- 付箋・貼り紙 ---------- */
function drawNote(c,x,y,lines,o={}){
  const s=o.size||12.5, lh=s*1.34, w=o.w||Math.max(...lines.map(t=>[...t].reduce((a,ch)=>a+(isHalf(ch)?.56:1),0)))*s+18, h=lines.length*lh+13; c.save(); c.translate(x,y); c.rotate(o.rot||0); if(o.scale) c.scale(o.scale,o.scale); c.translate(-w/2,-h/2);
  c.fillStyle='rgba(20,20,16,.34)'; c.beginPath(); c.moveTo(3,4); c.lineTo(w+3,3); c.lineTo(w+1,h+4); c.lineTo(4,h+3); c.fill();
  c.fillStyle=o.bg||'#ffe45c'; c.fillRect(0,0,w,h); c.fillStyle='rgba(255,255,255,.34)'; c.fillRect(0,0,w,h*.2);
  c.fillStyle=o.color||C.ink; c.font=s+'px '+FACE[o.font||'hand']; c.textAlign='center'; c.textBaseline='alphabetic'; lines.forEach((t,i)=>c.fillText(t,w/2,6.5+lh*(i+.5)+s*.36)); c.restore();
}
/* 黒帯の見出し札 */
function drawTag(c,x,y,text,o={}){
  const s=o.size||20, f=o.font||'dela'; c.save(); c.font=s+'px '+FACE[f]; const w=c.measureText(text).width+s*.7, h=s*1.44; c.translate(x,y); c.rotate(o.rot||0); const k=o.scale||1; c.scale(k,k); c.globalAlpha=o.alpha===undefined?1:o.alpha;
  c.fillStyle='rgba(10,10,8,.36)'; c.fillRect(-w/2+3,-h/2+3.4,w,h); c.fillStyle=o.bg||C.ink; c.fillRect(-w/2,-h/2,w,h); if(o.line){ c.strokeStyle=o.line; c.lineWidth=1.6; c.strokeRect(-w/2+2,-h/2+2,w-4,h-4); }
  c.fillStyle=o.color||C.white; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillText(text,0,s*glyphDy(f,'国')); c.restore(); return w;
}
