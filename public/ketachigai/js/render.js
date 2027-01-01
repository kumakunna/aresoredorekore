/* ケタちがい ── 描画 */

const ease=u=>1-Math.pow(1-u,3);
const hash=i=>{ const x=Math.sin(i*127.1+3.7)*43758.5453; return x-Math.floor(x); };

function render(){
  const c=ctx,k=view.s*view.dpr; c.setTransform(1,0,0,1,0,0); if(view.mat) c.drawImage(view.mat,0,0);
  if(G.state==='result'){ drawResult(c); return; }
  if(!G.sheet) return;
  c.setTransform(k,0,0,k,view.ox*view.dpr,view.oy*view.dpr); drawHud(c);
  c.translate(PX,PY); drawWorld(c,false);
}

/* ---------- 上の計器 ---------- */
function drawHud(c){
  const n=count(), jolt=-G.sealPop*2.4, dg=Math.max(4,String(Math.round(G.shown)).length);
  if(G.state==='title'){ drawCounter(c,8,8,Save.d.best,Math.max(4,String(Save.d.best).length),0); c.font='8.6px '+FACE.go; c.fillStyle='#e9f1b8'; c.textAlign='left'; c.textBaseline='alphabetic'; c.fillText('自己最高',10,66); return; }
  drawCounter(c,8,5,G.shown,dg,jolt);
  const x0=dg>4?178:154, cur=G.rank>=0?RANKS[G.rank]:null, nx=RANKS[G.rank+1];
  /* いまの段位 */
  const r=20*(1+G.sealPop*.32); c.save(); c.translate(x0+20,29); c.beginPath(); c.arc(1.6,2.6,r+3,0,TAU); c.fillStyle='rgba(4,28,20,.45)'; c.fill(); c.beginPath(); c.arc(0,0,r+3,0,TAU); c.fillStyle=C.paperHi; c.fill(); c.strokeStyle=C.ink; c.lineWidth=1.5; c.stroke();
  if(cur){ const s=r*2.16; c.drawImage(sealSprite(cur.k),-s/2,-s/2,s,s); } else { c.font='19px '+FACE.min; c.fillStyle=C.faint; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillText('一',0,7); } c.restore();
  /* つぎの段位まで */
  const x=x0+48,w=STAGE_W-8-x; c.fillStyle='rgba(4,28,20,.45)'; c.fillRect(x+2.6,8.4,w,43); c.fillStyle=C.paperHi; c.fillRect(x,5,w,43); c.strokeStyle=C.ink; c.lineWidth=1.4; c.strokeRect(x,5,w,43);
  c.textBaseline='alphabetic'; if(nx){ const base=cur?cur.n:1, left=Math.max(0,nx.n-n); c.fillStyle=C.ink; c.textAlign='left'; c.font='10px '+FACE.go; c.fillText('あと',x+7,20); const t=String(left); c.font='19px '+FACE.dela; c.fillText(t,x+30,24); const tw=c.measureText(t).width; c.font='10px '+FACE.go; c.fillText('桁で',x+34+tw,20);
    c.textAlign='right'; let s=17; c.font=s+'px '+FACE.min; const room=w-(40+tw+24)-6; const kw=c.measureText(nx.k).width; if(kw>room){ s=Math.max(8,s*room/kw); c.font=s+'px '+FACE.min; } c.fillStyle=C.red; c.fillText(nx.k,x+w-6,24);
    const u=clamp((n-base)/Math.max(1,nx.n-base),0,1); c.fillStyle='#b9bbb2'; c.fillRect(x+7,31,w-14,10); c.fillStyle=C.red; c.fillRect(x+7,31,(w-14)*u,10); if(nx.n-base<=4){ c.fillStyle=C.paperHi; for(let i=1;i<4;i++) c.fillRect(x+7+(w-14)*i/4-.8,31,1.6,10); } c.strokeStyle=C.ink; c.lineWidth=1.1; c.strokeRect(x+7,31,w-14,10); }
  else { c.font='14px '+FACE.go; c.fillStyle=C.red; c.textAlign='center'; c.fillText('もう単位がない',x+w/2,31); }
  /* 締切までのテープ */
  const tot=G.stat.sec, u=clamp(G.left/tot,0,1), hot=G.left<=10; c.fillStyle='rgba(4,28,20,.5)'; c.fillRect(PX,58,PAGE_W,5.6); c.save(); c.beginPath(); c.rect(PX,57,PAGE_W*u,5.6); c.clip(); c.fillStyle=hot?C.red:C.yellow; c.fillRect(PX,57,PAGE_W,5.6); c.fillStyle='rgba(0,0,0,.16)'; for(let i=0;i<64;i++){ c.beginPath(); c.moveTo(PX+i*6,57); c.lineTo(PX+i*6+2.6,57); c.lineTo(PX+i*6-.4,62.6); c.lineTo(PX+i*6-3,62.6); c.fill(); } c.restore();
}

/* ---------- 紙面のまわり ---------- */
function drawWorld(c,photo){
  const play=G.state!=='title', sh=G.sheet;
  c.save(); c.translate(180+G.jx,300+G.jy); c.rotate(G.jr); c.translate(-180,-300);
  if(!photo) for(const o of G.out){ const u=o.t/.42,e=u*u; c.save(); c.translate(180+o.a*e*560,300-e*520); c.rotate(o.a*e*1.1); c.translate(-180,-300); c.drawImage(o.cv,0,0,PAGE_W,PAGE_H); c.restore(); }
  c.save(); if(G.enter>0&&!photo){ const e=1-ease(clamp(1-G.enter/.26,0,1)); c.translate(180+e*400,300+e*140); c.rotate(e*.30); c.scale(1+e*.12,1+e*.12); c.translate(-180,-300); c.fillStyle='rgba(6,30,22,.35)'; c.fillRect(8+e*20,12+e*26,PAGE_W,PAGE_H); }
  c.fillStyle='rgba(5,30,22,.55)'; c.fillRect(PAGE_W-1,5,4.6,PAGE_H); c.fillRect(4,PAGE_H-1,PAGE_W-4,4.6);
  c.drawImage(sh.cv,0,0,PAGE_W,PAGE_H);
  if(G.fever>0){ /* 紙を白くとばしてから黄色を刷り重ねる */ c.globalCompositeOperation='color-dodge'; c.fillStyle='#2b2b2b'; c.fillRect(0,0,PAGE_W,PAGE_H); c.globalCompositeOperation='multiply'; c.fillStyle=G.fever<.8&&Math.floor(G.fever*6)%2?'#fff3a6':'#ffe000'; c.fillRect(0,0,PAGE_W,PAGE_H); c.globalCompositeOperation='source-over'; }
  if(play){ drawTimer(c,sh); if(sh.coupon) drawCoupon(c,sh.coupon); if(G.reach>0) drawMarker(c,sh); if(!photo&&G.enter<=0) drawLoosening(c,sh); if(!photo) drawEar(c,sh); if(G.lesson&&!photo&&G.enter<=0) drawLesson(c,sh); }
  else drawTitleOne(c,sh);
  c.restore();
  if(!photo) for(const s of G.stamps) if(!s.put){ const u=clamp(s.t/.085,0,1), z=s.sz*lerp(2.6,1,u); c.save(); c.globalAlpha=.35+.65*u; c.translate(s.x,s.y); c.rotate(s.rot); c.drawImage(sealSprite(s.k),-z/2,-z/2,z,z); c.restore(); }
  for(const s of G.stamps) if(s.put&&!photo){ const u=(s.t-.085)/.215; c.save(); c.globalAlpha=(1-u)*.7; c.strokeStyle=C.red; c.lineWidth=(s.big?5:2.6)*(1-u); c.beginPath(); c.arc(s.x,s.y,s.sz*(.5+u*.42),0,TAU); c.stroke(); c.restore(); }
  for(const p of G.pens) if(p.st==='warn') drawWarn(c,p);
  c.restore();
  for(const l of G.loose){ const lt=RULE.looseSec-l.t; if(lt<1.3&&Math.floor(lt*9)%2) continue; Atlas.draw(c,l.cell,l.x,l.y,l.r,.80); }
  drawRope(c);
  for(const f of G.fly) Atlas.draw(c,f.cell,f.x,f.y,f.r,.84+Math.sin(clamp(f.t,0,1)*Math.PI)*.34);
  for(const p of G.pens) drawPen(c,p);
  drawHand(c); drawBits(c);
  if(photo) return;
  if(G.hot>0){ c.save(); c.globalAlpha=G.hot*.6; c.strokeStyle=C.red; c.lineWidth=12; c.strokeRect(2,2,PAGE_W-4,PAGE_H-4); c.restore(); }
  for(const n of G.notes){ const a=clamp(n.t/.16,0,1), z=clamp((n.ttl-n.t)/.2,0,1); drawNote(c,n.x+Math.sin(G.real*5)*1.2,n.y,n.lines,{rot:n.rot,scale:lerp(1.3,1,ease(a))*lerp(.6,1,z)}); }
  G.finds.forEach((f,i)=>{ const a=ease(clamp(f.t/.14,0,1)), z=clamp((1.5-f.t)/.2,0,1), y=520-(G.finds.length-1-i)*25, tx=`「${f.word}」${f.z}桁`; c.save(); c.globalAlpha=z; c.font='14px '+FACE.go; const w=c.measureText(tx).width+48; c.translate(lerp(-w,6,a),y); c.fillStyle='rgba(10,10,8,.36)'; c.fillRect(3,-8,w,22); c.fillStyle=C.paperHi; c.fillRect(0,-11,w,22); c.fillStyle=C.red; c.fillRect(0,-11,36,22); c.textBaseline='alphabetic'; c.textAlign='center'; c.fillStyle=C.white; c.fillText('発見',18,5); c.textAlign='left'; c.fillStyle=C.ink; c.fillText(tx,40,5); c.restore(); });
  for(const t of G.tags) drawPop(c,t);
  if(G.jack) drawJack(c);
  if(G.state==='end') drawEnd(c);
}
function drawPop(c,t){ const a=clamp(t.t/.10,0,1), z=clamp((t.d-t.t)/.16,0,1); drawTag(c,t.x,t.y-(1-z)*16,t.text,{size:t.size||16,bg:t.bg,color:t.color,line:t.line,rot:t.rot,scale:lerp(1.55,1,ease(a)),alpha:z,font:t.font||'go'}); }

/* 締切の数字（1秒ごとに刷り直される） */
function drawTimer(c,sh){
  const s=Math.ceil(Math.max(0,G.left)), hot=s<=10&&G.running, fr=G.left-Math.floor(G.left); for(const f of sh.food){ if(f.kind!=='t'||f.cut) continue; const v=f.ten?Math.floor(s/10):s%10; if(f.ten&&!v) continue; const z=17.5*(hot?1+.28*Math.max(0,fr-.72)/.28:1); c.font=z+'px '+FACE.dela; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillStyle=hot?C.yellow:C.white; c.fillText(String(v),f.x,f.y+z*glyphDy('dela','0')); }
}
/* リーチの蛍光ペン */
function drawMarker(c,sh){
  if(G.streak.n<2&&G.reach<=0) return; const v=G.streak.v; c.save(); c.globalCompositeOperation='multiply'; c.strokeStyle=G.streak.n>=3?'#ff9ad0':'#fff000'; c.lineCap='butt'; let i=0;
  for(const f of sh.food){ if(f.cut||f.val!==v||(f.kind!=='d'&&f.kind!=='k')) continue; const u=clamp(G.reach*1.6-hash(f.id)*.6,0,1); if(u<=0) continue; const w=f.w+7,h=Math.min(f.h+5,60); c.lineWidth=h; c.globalAlpha=.95; c.beginPath(); c.moveTo(f.x-w/2,f.y+1); c.lineTo(f.x-w/2+w*u,f.y-1); c.stroke(); i++; }
  c.restore();
}
/* 刃が近づくと、活字がうきあがって震える。かくれた漢字のありかも、これで分かる */
function drawLoosening(c,sh){
  if(G.fever>0) return; let n=0; for(const f of sh.food){ if(f.cut||f.kind==='t') continue; const d=Math.hypot(f.x-G.sx,f.y-G.sy)-Math.min(f.w,f.h)*.3; if(d>40) continue; if(++n>16) break; const p=1-Math.max(0,d)/40, big=Math.min(f.w,f.h)>34; if(big) continue;
    const w=G.real*34+f.id, ox=Math.sin(w)*1.1*p, oy=Math.cos(w*1.3)*1.1*p, z=1+.20*p; for(let q=0;q<(f.parts?f.parts.length:1);q++){ const b=f.parts?f.parts[q]:f; c.save(); c.translate(b.x+ox,b.y+oy); c.rotate(Math.sin(w*.8+q)*.09*p); c.scale(z,z); c.fillStyle='rgba(10,12,10,.30)'; c.fillRect(-b.w/2+1.2,-b.h/2+1.6,b.w,b.h); c.fillStyle=f.bg; c.fillRect(-b.w/2,-b.h/2,b.w,b.h);
      const ch=f.parts?f.ch[q]:f.ch, s=Math.min(f.size||12,b.h*1.12); c.font=s+'px '+FACE[f.font||'go']; c.textAlign='center'; c.textBaseline='alphabetic'; const adv=glyphAdv(f.font||'go',ch)*s; if(adv>b.w) c.scale(b.w/adv,1); if(f.stroke){ c.strokeStyle=f.stroke[0][0]; c.lineWidth=2; c.lineJoin='round'; c.strokeText(ch,0,s*glyphDy(f.font||'go',isArabic(ch)?ch:'国')); } c.fillStyle=f.kind==='u'?C.red:f.color===C.body?C.ink:f.color; c.fillText(ch,0,s*glyphDy(f.font||'go',isArabic(ch)?ch:'国')); c.restore(); } }
}
function drawCoupon(c,q){
  if(!q.done){ c.lineCap='butt'; for(const p of q.pts){ c.beginPath(); const l=3.6; if(p.v){ c.moveTo(p.x,p.y-l); c.lineTo(p.x,p.y+l); } else { c.moveTo(p.x-l,p.y); c.lineTo(p.x+l,p.y); } c.strokeStyle=p.cut?C.mat:C.ink; c.lineWidth=p.cut?3.4:2; c.stroke(); } const left=q.left,tot=q.pts.length; if(left<tot){ c.font='11px '+FACE.go; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillStyle=C.blue; c.fillText(`あと${Math.ceil(left/tot*100)}%`,q.x+q.w/2,q.y+q.h-4); } return; }
  if(q.t<.62){ const u=q.t/.62; c.save(); c.translate(q.x+q.w/2,q.y+q.h/2-ease(u)*90); c.rotate(Math.sin(u*9)*.12); const z=1+Math.sin(Math.min(1,u*1.4)*Math.PI)*.34; c.scale(z*Math.cos(u*Math.PI*1.0>1.5?0:0),z); c.globalAlpha=1-Math.max(0,u-.7)/.3; c.drawImage(q.sprite,-q.w/2-4,-q.h/2-4,q.w+8,q.h+8); c.restore(); }
}
/* 左下のめくり。残りの数がそのまま切れる */
function drawEar(c,sh){
  const left=remain(sh), low=G.lesson?G.lesson===2:sh.total&&left<sh.total*.42, pulse=low?Math.sin(G.real*7)*1.8+1.8:0, E=EAR-4+G.ear*9+pulse, Y=PAGE_H;
  c.save(); c.beginPath(); c.moveTo(-1,Y-E); c.lineTo(E,Y+1); c.lineTo(-1,Y+6); c.closePath(); c.clip(); if(G.next&&G.next.ready) c.drawImage(G.next.cv,0,0,PAGE_W,PAGE_H); else { c.fillStyle=C.paperLo; c.fillRect(0,Y-E,E,E+6); } c.fillStyle='rgba(10,14,10,.66)'; c.fillRect(-2,Y-E,E+4,E+8);
  c.textAlign='left'; c.textBaseline='alphabetic'; c.fillStyle=C.yellow; c.font='12.6px '+FACE.go; c.fillText('次の',3,Y-18); c.fillText('面へ',3,Y-4.4); c.restore();
  c.beginPath(); c.moveTo(3,Y-E+4); c.lineTo(E+3.4,Y-E+5); c.lineTo(E+3,Y+2); c.closePath(); c.fillStyle='rgba(10,14,10,.34)'; c.fill();
  c.beginPath(); c.moveTo(0,Y-E); c.quadraticCurveTo(E*.55,Y-E+1.6,E-1,Y-E+1); c.quadraticCurveTo(E-1.6,Y-E*.45,E,Y); c.closePath(); c.fillStyle=low?C.yellow:C.white; c.fill(); c.strokeStyle=C.ink; c.lineWidth=1.3; c.lineJoin='round'; c.stroke();
  c.beginPath(); c.moveTo(0,Y-E); c.lineTo(E,Y); c.lineTo(E-8,Y-E*.0-14); c.lineTo(14,Y-E+7); c.closePath(); c.fillStyle='rgba(0,0,0,.10)'; c.fill();
  c.textAlign='center'; c.textBaseline='alphabetic'; c.fillStyle=C.ink; c.font='7.6px '+FACE.go; c.fillText('残り',E*.66,Y-E+13); const t=String(left), s=t.length>2?16:20; c.font=s+'px '+FACE.dela; c.fillStyle=low?C.red:C.ink; c.fillText(t,E*.70,Y-E*.50+s*.12);
}
/* 練習の1枚：いまやる方だけを、はっきり見せる */
function drawLesson(c,sh){
  const two=G.lesson===2, L=LESSON, [x,y,w,h]=two?L.one:L.two, t=G.real; c.save(); c.fillStyle='rgba(215,216,209,.66)'; c.fillRect(x-1,y-1,w+5,h+6);
  const b=two?L.two:L.one; c.strokeStyle=C.red; c.lineWidth=3.4+Math.sin(t*6)*1.1; c.strokeRect(b[0],b[1],b[2],b[3]);
  c.strokeStyle=C.blue; c.fillStyle=C.blue; c.lineWidth=5; c.lineCap='butt'; c.setLineDash([11,7]); c.lineDashOffset=-t*34; c.beginPath();
  if(two){ c.moveTo(40,L.two[1]+L.two[3]-34); c.lineTo(40,522); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(26,520); c.lineTo(54,520); c.lineTo(40,540); c.closePath(); }
  else { c.moveTo(L.x0,L.y+46); c.lineTo(L.x1-20,L.y+46); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(L.x1-22,L.y+32); c.lineTo(L.x1,L.y+46); c.lineTo(L.x1-22,L.y+60); c.closePath(); }
  c.fill(); c.restore();
}
function drawTitleOne(c,sh){
  const f=sh.food.find(q=>q.kind==='start'); if(!f||f.cut) return; const near=Math.hypot(G.sx-f.x,G.sy-f.y)<78, a=G.real*(near?16:3.2), z=1+(near?.045:.018)*Math.sin(a), r=(near?.03:.012)*Math.sin(a*.7); c.save(); c.translate(f.x,f.y); c.rotate(r); c.scale(z*1.12,z); c.font='128px '+FACE.dela; c.textAlign='center'; c.textBaseline='alphabetic'; const dy=128*glyphDy('dela','1'); c.fillStyle='rgba(20,16,12,.25)'; c.fillText('1',2.4,dy+3.4); c.fillStyle=C.red; c.fillText('1',0,dy); c.restore();
}

/* ---------- 数の列 ---------- */
function drawRope(c){
  const n=count(); if(!n) return; const cap=230, m=Math.min(n,cap), st=n/m, s=n<30?.86:n<120?lerp(.86,.78,(n-30)/90):lerp(.78,.70,clamp((n-120)/500,0,1));
  for(let j=m-1;j>=0;j--){ const i=Math.floor(j*st), [x,y]=ropeAt(segU(i,n)), h=hash(i), w=Math.sin(G.real*5-i*.35)*(G.down?.03:.055); Atlas.draw(c,digitCell(i),x,y,(h-.5)*.34+w,s); }
}

/* ---------- はさみ ---------- */
function drawHand(c){
  if(G.state==='end'&&G.endT>.4) return; const sn=G.snap, open=lerp(.50,.02,sn>.5?1:sn*2), z=.76*G.size*(1+G.lift*.05); c.save(); c.translate(G.sx,G.sy); c.rotate(G.tilt); c.scale(z,z); c.translate(0,33);
  const d=3+G.lift*4; c.save(); c.translate(d,d*1.4); c.strokeStyle='rgba(10,14,10,.32)'; c.fillStyle='rgba(10,14,10,.32)'; c.lineCap='round'; for(const s of [1,-1]){ c.save(); c.scale(s,1); c.rotate(-open/2); c.lineWidth=8; c.beginPath(); c.moveTo(-3,6); c.lineTo(-1.4,-50); c.stroke(); c.beginPath(); c.moveTo(2,8); c.lineTo(11,24); c.stroke(); c.lineWidth=6; c.beginPath(); c.ellipse(18,39,11,16,-.16,0,TAU); c.stroke(); c.restore(); } c.restore();
  drawScissors(c,open,Save.d.skin); c.restore();
  if(G.fever>0){ c.save(); c.lineWidth=5; c.strokeStyle='rgba(27,26,24,.55)'; c.beginPath(); c.arc(G.sx,G.sy,RULE.feverR+5,0,TAU); c.stroke(); c.strokeStyle=C.red; c.beginPath(); c.arc(G.sx,G.sy,RULE.feverR+5,-Math.PI/2,-Math.PI/2+TAU*clamp(G.fever/RULE.feverSec,0,1)); c.stroke(); c.restore(); }
}

/* ---------- 赤鉛筆 ---------- */
function drawWarn(c,p){
  const u=clamp(p.t/p.warn,0,1), col=p.kind==='man'?C.blue:C.red; c.save(); c.lineCap='butt'; c.globalAlpha=.16+.10*Math.sin(p.t*26); c.strokeStyle=col; c.lineWidth=17; c.beginPath(); c.moveTo(p.ax,p.ay); c.lineTo(p.bx,p.by); c.stroke(); c.globalAlpha=.9; c.lineWidth=1.8; c.setLineDash([7,6]); c.lineDashOffset=-p.t*70; c.beginPath(); c.moveTo(p.ax,p.ay); c.lineTo(p.bx,p.by); c.stroke(); c.setLineDash([]); c.lineWidth=5; c.globalAlpha=.8; c.beginPath(); c.moveTo(p.ax,p.ay); c.lineTo(p.ax+p.dx*p.len*u,p.ay+p.dy*p.len*u); c.stroke(); c.restore();
}
function drawPen(c,p){
  const a=Math.atan2(p.dy,p.dx); let d=p.u; if(p.st==='warn'){ const u=clamp(p.t/.2,0,1); d=lerp(-30,30,ease(u))-Math.max(0,p.t/p.warn-.72)/.28*24; } c.save(); c.translate(p.ax+p.dx*d,p.ay+p.dy*d); c.rotate(a); if(p.st==='warn') c.translate(Math.sin(p.t*70)*1.6,Math.cos(p.t*83)*1.6); c.save(); c.translate(3,6); c.globalAlpha=.28; c.fillStyle='#0a0e0a'; c.fillRect(-PEN_LEN,-6,PEN_LEN-14,13); c.restore(); if(Math.abs(a)>Math.PI/2) c.scale(1,-1); drawPencil(c,0,p.kind); c.restore();
}
function drawBits(c){
  for(const b of G.bits){ const z=1-b.t/b.d; c.save(); c.translate(b.x,b.y); c.rotate(b.r); if(b.pen){ c.globalAlpha=clamp(z*3,0,1); c.translate(b.pen===1?40:90,0); drawPencil(c,b.pen,b.kind); } else if(b.k===1){ c.globalAlpha=clamp(z*3,0,1); c.fillStyle=b.c; c.scale(1,Math.abs(Math.cos(b.t*9+b.vr))*.8+.2); c.beginPath(); c.arc(0,0,b.s,0,TAU); c.fill(); } else { c.globalAlpha=clamp(z*2.4,0,1); c.fillStyle=b.c; c.beginPath(); c.moveTo(-b.s,-b.s*.7); c.lineTo(b.s,-b.s*.4); c.lineTo(b.s*.3,b.s); c.closePath(); c.fill(); } c.restore(); }
}

/* ---------- 大当たり・締切 ---------- */
function bigChars(c,t,x,y,size,o){ const n=t.length, cols=n>2?2:1, s=n===1?size:n===2?size*.62:size*.52; c.font=s+'px '+FACE.min; c.textAlign='center'; c.textBaseline='alphabetic'; for(let i=0;i<n;i++){ let px=x,py=y; if(n===2){ px=x+(i?1:-1)*s*.5; } else if(n===3){ px=x+(i-1)*s; } else if(n>3){ px=x+(i%2?1:-1)*s*.5; py=y+(i<2?-1:1)*s*.52; } const dy=s*glyphDy('min','国'); c.lineJoin='round'; for(const [col,w] of o.stroke){ c.strokeStyle=col; c.lineWidth=w; c.strokeText(t[i],px,py+dy); } c.fillStyle=o.color; c.fillText(t[i],px,py+dy); } }
function drawJack(c){
  const j=G.jack, u=clamp(j.t/.15,0,1), e=ease(u), sh=j.t>.3?(j.t-.3)*26:0, x=lerp(j.x,180,e)+(Math.random()-.5)*sh, y=lerp(j.y,236,e)+(Math.random()-.5)*sh, z=lerp(26,206,e)*(1+Math.max(0,j.t-.2)*.5);
  c.save(); c.globalAlpha=.80*e; c.fillStyle='#11120f'; c.fillRect(-400,-400,1200,1500); c.globalAlpha=.5*e; c.strokeStyle='#5a5b52'; c.lineWidth=2.4; for(let i=0;i<26;i++){ const a=i/26*TAU+hash(i)*.2, r0=150+hash(i+9)*60-(j.t*200), r1=r0+90+hash(i+3)*140; c.beginPath(); c.moveTo(180+Math.cos(a)*r0,236+Math.sin(a)*r0); c.lineTo(180+Math.cos(a)*r1,236+Math.sin(a)*r1); c.stroke(); } c.globalAlpha=1;
  bigChars(c,j.f.ch,x,y,z,{color:C.white,stroke:[[C.red,22*e+2]]});
  if(j.t>.09){ const a=clamp((j.t-.09)/.09,0,1); drawTag(c,180,384,`0が${j.z}個`,{size:44,font:'dela',bg:C.yellow,color:C.ink,scale:lerp(1.7,1,ease(a)),alpha:a,rot:-.04}); if(j.f.word&&j.f.word!==j.f.ch) drawTag(c,180,96,`「${j.f.word}」の中`,{size:24,font:'min',bg:C.ink,color:C.white,scale:lerp(1.4,1,ease(a)),alpha:a,line:'#8b8a82'}); if(j.isNew) drawTag(c,292,64,'発見',{size:17,font:'go',bg:C.red,rot:.16,alpha:a}); }
  c.restore();
}
function drawEnd(c){
  const u=clamp((G.endT-.03)/.11,0,1), z=lerp(3,1,u*u); c.save(); c.globalAlpha=.42*clamp(G.endT/.2,0,1); c.fillStyle='#11120f'; c.fillRect(-400,-400,1200,1500); c.globalAlpha=clamp(u*1.6,0,1); c.translate(180,288); c.rotate(-.13); c.scale(z,z); c.fillStyle=C.paperHi; c.fillRect(-138,-70,276,140); c.strokeStyle=C.red; c.lineWidth=9; c.strokeRect(-129,-61,258,122); c.lineWidth=2.4; c.strokeRect(-119,-51,238,102); c.fillStyle=C.red; c.font='94px '+FACE.min; c.textAlign='center'; c.textBaseline='alphabetic'; c.fillText('締切',0,94*glyphDy('min','国')); c.restore();
}

/* ---------- 締切の瞬間を写真に撮る ---------- */
function takePhoto(){
  const w=196,h=146,z=2,cv=makeCanvas(w*z,h*z),c=cv.getContext('2d',{willReadFrequently:true}); const R=c.fillStyle='#777'; c.fillRect(0,0,cv.width,cv.height);
  const reg=300, k=w*z/reg, rh=reg*h/w, cx=clamp(G.sx,reg/2-4,PAGE_W-reg/2+4), cy=clamp(G.sy+20,rh/2,PAGE_H-rh/2); const st=G.state,fv=G.fever; c.setTransform(k,0,0,k,-(cx-reg/2)*k,-(cy-rh/2)*k); G.state='shot'; G.fever=0; c.fillStyle='#1d2b26'; c.fillRect(-60,-60,520,760); drawWorld(c,true); G.state=st; G.fever=fv; return cv;
}

/* ---------- 号外 ---------- */
function drawResult(c){
  const d=view.dpr,f=resultFit(),r=G.result,dur=.66,u=clamp(G.resT/dur,0,1),e=u*u*(3-2*u); const spin=REDUCED?0:(1-e)*TAU*2.75, z=REDUCED?1:lerp(.04,1,Math.pow(e,1.5));
  c.setTransform(f.s*d,0,0,f.s*d,f.x*d,f.y*d); c.save(); c.translate(180+G.jx,300+G.jy); c.rotate(spin+G.jr); c.scale(z,z); c.translate(-180,-300); c.fillStyle='rgba(5,30,22,.5)'; c.fillRect(6,8,PAGE_W,PAGE_H); c.drawImage(r.sh.cv,0,0,PAGE_W,PAGE_H); c.restore();
  if(u>=1&&!G.landed){ G.landed=true; Sound.land(); kick(0,230,.9); const lv=r.rank>=RANK_GOAL||r.isBest?2:r.rank>=6?1:0; setTimeout(()=>{ if(G.state==='result') Sound.fanfare(lv); },240); if(r.isBest) confetti(180,330,120); UI.show('result'); }
  drawBits(c);
}
