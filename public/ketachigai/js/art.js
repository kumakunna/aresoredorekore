/* ケタちがい ── 挿し絵
   ART: 白黒の濃淡で描き、paper.js の screenPrint で網点写真にする。
   ITEM: チラシ用の色刷りの絵。色版をわざと少しずらして印刷物らしくする。 */

const gray = v => { v=Math.round(clamp(v,0,1)*255); return `rgb(${v},${v},${v})`; };
function vgrad(c,x,y,w,h,...st){ const g=c.createLinearGradient(0,y,0,y+h); st.forEach(([p,v])=>g.addColorStop(p,gray(v))); c.fillStyle=g; c.fillRect(x,y,w,h); }
function poly(c,p,fill){ c.beginPath(); p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])); c.closePath(); if(fill!==undefined){ c.fillStyle=typeof fill==='number'?gray(fill):fill; c.fill(); } }
function ell(c,x,y,rx,ry,fill,rot=0){ c.beginPath(); c.ellipse(x,y,rx,ry,rot,0,TAU); if(fill!==undefined){ c.fillStyle=typeof fill==='number'?gray(fill):fill; c.fill(); } }
function limb(c,pts,w,v){ c.strokeStyle=typeof v==='number'?gray(v):v; c.lineWidth=w; c.lineCap='round'; c.lineJoin='round'; c.beginPath(); pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])); c.stroke(); }

const ART = {
  /* 防犯カメラに写った、二本足で歩くはさみ */
  culprit(c,w,h){
    const R=makeRng(3); vgrad(c,0,0,w,h,[0,.30],[.68,.46],[.69,.40],[1,.62]);
    const gy=h*.70;
    for(let y=6;y<gy;y+=4.4){ c.fillStyle=gray(.24); c.fillRect(w*.05,y,w*.56,1); c.fillStyle=gray(.56); c.fillRect(w*.05,y+1.4,w*.56,1.4); }
    c.fillStyle=gray(.18); c.fillRect(w*.61,0,w*.025,gy); c.fillRect(w*.025,0,w*.025,gy);
    c.fillStyle=gray(.36); c.fillRect(w*.66,h*.10,w*.30,h*.42); c.fillStyle=gray(.72); c.fillRect(w*.68,h*.13,w*.12,h*.36); c.fillRect(w*.82,h*.13,w*.12,h*.36);
    /* 街灯の光 */
    const g=c.createRadialGradient(w*.42,h*.44,3,w*.42,h*.5,w*.44); g.addColorStop(0,'rgba(255,255,255,.95)'); g.addColorStop(.55,'rgba(255,255,255,.42)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(0,0,w,h);
    ell(c,w*.44,gy+h*.12,w*.34,h*.12,'rgba(255,255,255,.75)');
    /* 影 */
    poly(c,[[w*.36,h*.87],[w*.40,h*.88],[w*.93,h*.78],[w*.98,h*.70],[w*.86,h*.71]],'rgba(0,0,0,.62)'); poly(c,[[w*.54,h*.91],[w*.57,h*.91],[w*.93,h*.80],[w*.86,h*.74]],'rgba(0,0,0,.62)');
    /* はさみ本体: 輪が頭、刃が足 */
    const px=w*.46, py=h*.47;
    const blade=(tx,ty,s)=>{ const a=Math.atan2(ty-py,tx-px), n=[-Math.sin(a),Math.cos(a)], ww=h*.052;
      poly(c,[[px+n[0]*ww,py+n[1]*ww],[tx,ty],[px-n[0]*ww,py-n[1]*ww]],.05); poly(c,[[px+n[0]*ww*s,py+n[1]*ww*s],[tx,ty],[px,py]],.32); };
    blade(w*.365,h*.885,1); blade(w*.555,h*.915,-1);
    c.lineWidth=h*.052; c.strokeStyle=gray(.04); c.beginPath(); c.moveTo(px,py); c.lineTo(px-h*.10,py-h*.13); c.moveTo(px,py); c.lineTo(px+h*.10,py-h*.13); c.stroke();
    for(const s of [-1,1]){ c.save(); c.translate(px+s*h*.145,py-h*.235); c.rotate(s*.34); c.lineWidth=h*.058; c.beginPath(); c.ellipse(0,0,h*.088,h*.128,0,0,TAU); c.fillStyle=gray(.86); c.fill(); c.stroke(); c.beginPath(); c.arc(s*-h*.012,h*.02,h*.027,0,TAU); c.fillStyle=gray(.04); c.fill(); c.restore(); }
    ell(c,px,py,h*.024,h*.024,.8);
        c.fillStyle='rgba(0,0,0,.16)'; for(let y=0;y<h;y+=3) c.fillRect(0,y,w,.9);
    c.strokeStyle=gray(1); c.lineWidth=1.1; const L=9,m=5; for(const [x,y,a,b] of [[m,m,1,1],[w-m,m,-1,1],[m,h-m,1,-1],[w-m,h-m,-1,-1]]){ c.beginPath(); c.moveTo(x+a*L,y); c.lineTo(x,y); c.lineTo(x,y+b*L); c.stroke(); }
  },
  fuji(c,w,h){
    vgrad(c,0,0,w,h*.72,[0,.42],[.6,.80],[1,.96]); vgrad(c,0,h*.72,w,h*.28,[0,.70],[1,.42]);
    const px=w*.52,py=h*.16,by=h*.72;
    c.beginPath(); c.moveTo(-4,by); c.bezierCurveTo(w*.20,h*.62,w*.36,h*.34,px-w*.055,py); c.lineTo(px-w*.01,py+h*.022); c.lineTo(px+w*.055,py-h*.004); c.bezierCurveTo(w*.70,h*.36,w*.84,h*.62,w+4,by); c.closePath(); c.fillStyle=gray(.34); c.fill();
    c.save(); c.clip(); c.beginPath(); c.moveTo(0,0); c.lineTo(w,0); c.lineTo(w*.78,h*.46); c.lineTo(w*.70,h*.38); c.lineTo(w*.665,h*.47); c.lineTo(w*.60,h*.36); c.lineTo(w*.555,h*.46); c.lineTo(w*.50,h*.37); c.lineTo(w*.45,h*.47); c.lineTo(w*.41,h*.39); c.lineTo(w*.34,h*.47); c.lineTo(w*.24,h*.44); c.closePath(); c.fillStyle=gray(.98); c.fill();
    poly(c,[[px+w*.055,py],[w,by],[w*.66,by],[px+w*.02,h*.36]],'rgba(0,0,0,.20)'); c.restore();
    for(const [x,y,r] of [[.12,.56,.16],[.27,.60,.13],[.80,.55,.17],[.95,.60,.12]]) ell(c,w*x,h*y,w*r,h*.032,.97);
    c.fillStyle='rgba(255,255,255,.5)'; for(let i=0;i<7;i++) c.fillRect(w*(.18+.05*i),h*(.76+.032*i),w*(.60-.07*i),.9);
    poly(c,[[0,h],[0,h*.90],[w*.16,h*.86],[w*.32,h*.93],[w*.55,h*.96],[w,h*.89],[w,h]],.08);
  },
  penguins(c,w,h){
    vgrad(c,0,0,w,h,[0,.55],[.5,.88],[.52,.98],[1,.86]);
    poly(c,[[0,h*.52],[w*.10,h*.36],[w*.2,h*.44],[w*.31,h*.27],[w*.45,h*.48],[w*.62,h*.40],[w*.78,h*.30],[w*.88,h*.45],[w,h*.38],[w,h*.56],[0,h*.56]],.72);
    const pg=(x,y,s,f)=>{ c.save(); c.translate(x,y); c.scale(s*f,s); ell(c,3,33,17,2.6,'rgba(0,0,0,.35)'); ell(c,0,6,13,24,.06); ell(c,2.4,10,8.6,19.5,.99); ell(c,0,-20,8.4,8.6,.06); ell(c,4.4,-17,3.6,4.6,.92); poly(c,[[6,-21],[16,-18.6],[6,-16.6]],.25); ell(c,3.4,-21.6,1.5,1.6,1); ell(c,3.8,-21.5,.7,.8,0); limb(c,[[-10,-4],[-16,9],[-13,16]],4.6,.08); limb(c,[[10,-3],[15,8]],4,.1); poly(c,[[-7,29],[1,28],[3,33],[-10,33]],.4); poly(c,[[3,29],[10,28],[14,33],[2,33]],.4); c.restore(); };
    pg(w*.22,h*.60,h/92,1); pg(w*.80,h*.60,h/96,-1); pg(w*.52,h*.63,h/80,1);
  },
  batter(c,w,h){
    const R=makeRng(11); vgrad(c,0,0,w,h,[0,.16],[.50,.50],[.60,.56],[.61,.40],[1,.66]);
    for(let i=0;i<1100;i++){ const y=R()*h*.50+h*.08; c.fillStyle=gray(.22+R()*.52); c.fillRect(R()*w,y,1.7,1.7); }
    for(const x of [.10,.86]){ for(let i=0;i<4;i++) for(let j=0;j<2;j++){ const lx=w*x+i*5.4-8,ly=h*.07+j*5.4; const g=c.createRadialGradient(lx,ly,.5,lx,ly,12); g.addColorStop(0,'rgba(255,255,255,.95)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(lx-12,ly-12,24,24);} }
    c.fillStyle=gray(.70); c.fillRect(0,h*.86,w,h*.14); c.fillStyle=gray(.92); poly(c,[[w*.30,h*.93],[w*.62,h*.93],[w*.66,h*.965],[w*.27,h*.965]],.95);
    c.save(); c.translate(w*.46,h*.15); c.scale(h/140,h/140);
    ell(c,8,114,50,4,'rgba(0,0,0,.5)');
    /* 振りぬいた打者 */
    limb(c,[[-6,62],[-22,84],[-36,108]],15,.98); limb(c,[[-24,86],[-37,107]],11,.72); limb(c,[[8,62],[26,82],[36,109]],15,1); limb(c,[[27,84],[36,108]],11,.80);
    poly(c,[[-45,108],[-29,104],[-27,113],[-47,113]],.03); poly(c,[[29,106],[44,108],[50,113],[29,113]],.03);
    poly(c,[[-15,20],[16,16],[18,64],[-12,66]],1); poly(c,[[4,18],[16,16],[18,64],[6,65]],.76);
    c.fillStyle=gray(.05); c.fillRect(-12.5,60,31,5.6);
    limb(c,[[-10,25],[-28,34],[-38,18]],10.5,.12); limb(c,[[12,22],[-8,12],[-36,14]],10.5,1); limb(c,[[-14,12],[-36,14]],8.5,.2);
    ell(c,-38,13,6,5.4,.95);
    limb(c,[[-40,14],[-62,-2]],3.4,.96); limb(c,[[-54,3],[-84,-18]],6.4,.99);
    ell(c,2,3,14.5,15.5,1); ell(c,4,6,9.4,10.4,.86); c.beginPath(); c.arc(3,3,11.8,Math.PI*.94,Math.PI*2.04); c.closePath(); c.fillStyle=gray(.02); c.fill(); poly(c,[[12,-.5],[26,1.5],[24,5.6],[11,5]],.02); ell(c,-3,7,3,3.4,.02); ell(c,-1,-3,3.4,2.2,.62,-.5); ell(c,11,9,1.3,1.6,0);
    c.restore();
    /* 打球 */
    c.strokeStyle='rgba(255,255,255,.75)'; c.lineWidth=1.3; for(let i=0;i<3;i++){ c.beginPath(); c.moveTo(w*(.70+i*.012),h*(.34+i*.028)); c.lineTo(w*(.83+i*.004),h*(.185+i*.02)); c.stroke(); } ell(c,w*.865,h*.16,h*.026,h*.026,1);
  },
  /* 横一列で深く頭を下げる人たち */
  apology(c,w,h){
    vgrad(c,0,0,w,h*.8,[0,.92],[1,.80]); c.fillStyle='rgba(0,0,0,.12)'; const q=h/9; for(let i=0;i*q<w;i++) for(let j=0;j<3;j++) if((i+j)%2) c.fillRect(i*q,j*q,q,q); vgrad(c,0,h*.80,w,h*.2,[0,.48],[1,.66]);
    const man=(x,s,hair)=>{ c.save(); c.translate(x,h*.50); c.scale(s,s); ell(c,-4,42,22,3,'rgba(0,0,0,.42)');
      limb(c,[[2,0],[3,20],[3,38]],8,.22); limb(c,[[-2,0],[-3,20],[-3,39]],8,.04); poly(c,[[-13,38],[1,38],[1,43],[-13,43]],0);
      limb(c,[[0,-3],[-21,-13]],16,.05); poly(c,[[-7,-9],[7,-10],[9,8],[-7,7]],.05); limb(c,[[3,-11],[-17,-21]],2,.50); /* 背中の光 */
      limb(c,[[-21,-10],[-24,14]],6.4,.26); ell(c,-24.4,17.6,3.4,3.8,.97);
      poly(c,[[-31,-19],[-26,-23],[-22,-7],[-28,-5]],1);
      ell(c,-37,-15,9.6,9.2,hair,-.5); ell(c,-41,-10,8.2,9,.12,.7); ell(c,-40.6,-10.4,6.6,7.4,.90,.7); ell(c,-36.4,-17,8,6.4,hair,-.5); limb(c,[[-46.4,-9.6],[-47.6,-6.6],[-45,-5.8]],1.5,.35); limb(c,[[-42.6,-12.6],[-44.6,-11]],1.6,.12); ell(c,-34.4,-10.6,2,2.6,.88); c.restore(); };
    const k=h/108; man(w*.92,k,.04); man(w*.63,k,.04); man(w*.34,k,.40);
    for(const [x,y,r] of [[.05,.17,16],[.13,.42,10]]){ const g=c.createRadialGradient(w*x,h*y,.5,w*x,h*y,r); g.addColorStop(0,'#fff'); g.addColorStop(.35,'rgba(255,255,255,.9)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(w*x-r,h*y-r,r*2,r*2); }
  },
  cat(c,w,h){
    vgrad(c,0,0,w,h,[0,.86],[1,.66]); const s=Math.min(w,h)/72; c.save(); c.translate(w/2,h*.56); c.scale(s,s);
    ell(c,0,36,27,20,.50);
    poly(c,[[-27,-8],[-24,-36],[-6,-22]],.42); poly(c,[[27,-8],[24,-36],[6,-22]],.42); poly(c,[[-22,-14],[-21,-29],[-11,-20]],.80); poly(c,[[22,-14],[21,-29],[11,-20]],.80);
    ell(c,0,0,29,25,.52); ell(c,-9,11,12,9.6,.98); ell(c,9,11,12,9.6,.98); ell(c,0,17,8,6,.98); poly(c,[[-6,-25],[6,-25],[3,6],[-3,6]],.86);
    c.strokeStyle=gray(.12); c.lineWidth=2.6; c.lineCap='round'; for(const x of [-12,-6,6,12]){ c.beginPath(); c.moveTo(x*.9,-23); c.lineTo(x,-13); c.stroke(); } for(const d of [-1,1]) for(const y of [-1,5]){ c.beginPath(); c.moveTo(d*28,y); c.lineTo(d*20,y+1.4); c.stroke(); }
    for(const d of [-1,1]){ ell(c,d*11.5,-3,7.2,7.6,1); c.strokeStyle=gray(.05); c.lineWidth=1.3; c.stroke(); ell(c,d*11.5,-3,2.7,6,.02); ell(c,d*11.5+1.6,-5.8,1.3,1.5,1); }
    poly(c,[[-3.4,6],[3.4,6],[0,9.6]],.08); c.strokeStyle=gray(.08); c.lineWidth=1.3; c.beginPath(); c.moveTo(0,9); c.lineTo(0,12); c.quadraticCurveTo(-4,16,-8,13); c.moveTo(0,12); c.quadraticCurveTo(4,16,8,13); c.stroke();
    c.lineWidth=.8; for(const d of [-1,1]) for(const k of [-3,0,3]){ c.beginPath(); c.moveTo(d*14,11+k*.6); c.lineTo(d*37,8+k*2.4); c.stroke(); }
    c.restore();
  },
  tower(c,w,h){
    vgrad(c,0,0,w,h,[0,.30],[.55,.74],[1,.94]); const R=makeRng(5);
    ell(c,w*.80,h*.24,h*.085,h*.085,1);
    for(let x=-4;x<w;){ const bw=7+R()*12,bh=h*(.12+R()*.26); c.fillStyle=gray(.42+R()*.1); c.fillRect(x,h-bh-h*.10,bw,bh+h*.1); x+=bw+.5; }
    const cx=w*.42; c.beginPath(); c.moveTo(cx-.9,h*.05); c.lineTo(cx-1.8,h*.24); c.bezierCurveTo(cx-w*.03,h*.52,cx-w*.06,h*.72,cx-w*.155,h*.97); c.lineTo(cx-w*.10,h*.97); c.bezierCurveTo(cx-w*.05,h*.82,cx+w*.05,h*.82,cx+w*.10,h*.97); c.lineTo(cx+w*.155,h*.97); c.bezierCurveTo(cx+w*.06,h*.72,cx+w*.03,h*.52,cx+1.8,h*.24); c.lineTo(cx+.9,h*.05); c.closePath(); c.fillStyle=gray(.12); c.fill();
    c.save(); c.clip(); c.strokeStyle=gray(.90); c.lineWidth=.8; for(let i=0;i<11;i++){ const y=h*(.27+i*.064), hw=w*(.014+Math.pow(i/10,1.7)*.13); c.beginPath(); c.moveTo(cx-hw,y); c.lineTo(cx+hw*1.2,y+h*.064); c.moveTo(cx+hw,y); c.lineTo(cx-hw*1.2,y+h*.064); c.stroke(); } c.restore();
    c.fillStyle=gray(.08); c.fillRect(cx-w*.042,h*.50,w*.084,h*.045); c.fillRect(cx-w*.022,h*.265,w*.044,h*.028);
    for(let x=-3;x<w;){ const bw=9+R()*14,bh=h*(.08+R()*.17); c.fillStyle=gray(.05+R()*.07); c.fillRect(x,h-bh,bw,bh); c.fillStyle=gray(.95); for(let yy=h-bh+2.4;yy<h-1.5;yy+=3.4) for(let xx=x+1.8;xx<x+bw-2;xx+=3.4) if(R()<.42) c.fillRect(xx,yy,1.5,1.7); x+=bw+.4; }
  },
  birds(c,w,h){
    vgrad(c,0,0,w,h,[0,.66],[1,.97]); ell(c,w*.18,h*.30,w*.17,h*.08,1); ell(c,w*.30,h*.26,w*.12,h*.075,1);
    c.strokeStyle=gray(.12); c.lineWidth=1.4; for(const y of [.71,.84]){ c.beginPath(); c.moveTo(0,h*(y+.02)); c.quadraticCurveTo(w*.5,h*(y+.055),w,h*(y-.01)); c.stroke(); }
    const b=(x,y,s,f)=>{ c.save(); c.translate(x,y); c.scale(s*f,s); limb(c,[[-1,10],[-1,17]],1.3,.1); limb(c,[[4,10],[4,17]],1.3,.1); poly(c,[[-9,3],[-27,15],[-24,18],[-4,10]],.08); ell(c,0,2,12.4,9.4,.10,-.35); ell(c,4,5,7.4,5.8,.82,-.3); ell(c,9.4,-8,6.8,6.4,.10); poly(c,[[15,-9.6],[22.5,-7],[15,-5]],.35); ell(c,11.6,-9.6,1.4,1.4,1); poly(c,[[-6,-3],[4,-1],[-10,9],[-17,9]],.30); c.restore(); };
    b(w*.21,h*.60,h/92,1); b(w*.50,h*.62,h/92,1); b(w*.80,h*.595,h/84,-1);
    ell(c,w*.60,h*.20,h*.062,h*.052,.28,.4); c.strokeStyle=gray(.35); c.lineWidth=1; for(let i=0;i<3;i++){ c.beginPath(); c.moveTo(w*(.40+i*.015),h*(.34+i*.03)); c.lineTo(w*(.55+i*.006),h*(.22+i*.022)); c.stroke(); }
  },
  moon(c,w,h){
    c.fillStyle=gray(.04); c.fillRect(0,0,w,h); const R=makeRng(9); for(let i=0;i<60;i++){ c.fillStyle=gray(.6+R()*.4); c.fillRect(R()*w,R()*h,1.2,1.2); }
    const r=Math.min(w,h)*.40,x=w*.56,y=h*.45; const g=c.createRadialGradient(x-r*.4,y-r*.4,r*.1,x,y,r*1.05); g.addColorStop(0,gray(1)); g.addColorStop(.7,gray(.86)); g.addColorStop(1,gray(.48)); ell(c,x,y,r,r); c.fillStyle=g; c.fill();
    for(const [a,b,q] of [[-.35,-.25,.2],[.2,-.45,.13],[.35,.1,.24],[-.15,.35,.17],[-.55,.2,.1],[.1,.02,.09],[.05,.62,.12]]){ ell(c,x+a*r,y+b*r,q*r,q*r*.9,'rgba(0,0,0,.24)'); ell(c,x+a*r+q*r*.16,y+b*r+q*r*.16,q*r*.78,q*r*.7,'rgba(255,255,255,.35)'); }
    poly(c,[[0,h],[0,h*.84],[w*.3,h*.80],[w*.7,h*.86],[w,h*.80],[w,h]],.42);
    c.save(); c.translate(w*.22,h*.60); c.scale(h/96,h/96); ell(c,0,-1,4.4,4.8,.96); limb(c,[[0,5],[0,14]],7,.96); limb(c,[[-1,16],[-5,24],[-8,26]],3.2,.9); limb(c,[[1,16],[6,22],[5,27]],3.2,.96); limb(c,[[2,7],[8,12]],2.6,.9); limb(c,[[-2,7],[-8,11]],2.6,.96); ell(c,-6.4,8,4,5,.62); c.restore();
  },
  portrait(c,w,h){
    vgrad(c,0,0,w,h,[0,.90],[1,.68]); c.save(); c.translate(w/2,h*.46); c.scale(h/96,h/96);
    c.beginPath(); c.moveTo(-38,56); c.bezierCurveTo(-36,28,-16,25,0,25); c.bezierCurveTo(16,25,36,28,38,56); c.closePath(); c.fillStyle=gray(.18); c.fill(); poly(c,[[-9,24],[9,24],[0,42]],.99); poly(c,[[-3,28],[3,28],[2,46],[-2,46]],.40);
    ell(c,0,18,8,10,.66); ell(c,0,0,18.4,22,.90); poly(c,[[6,-20],[18,-6],[17,8],[8,20],[11,0]],'rgba(0,0,0,.15)');
    c.beginPath(); c.moveTo(-19.6,0); c.bezierCurveTo(-25,-30,-6,-33,3,-30); c.bezierCurveTo(23,-31,23,-10,19.6,1); c.bezierCurveTo(17,-10,12,-14,-7,-13); c.bezierCurveTo(-15,-12,-17,-8,-19.6,0); c.fillStyle=gray(.05); c.fill();
    c.strokeStyle=gray(.05); c.lineWidth=2; for(const d of [-1,1]){ c.beginPath(); c.arc(d*8,1,6,0,TAU); c.fillStyle='rgba(255,255,255,.6)'; c.fill(); c.stroke(); ell(c,d*8,1.4,1.6,1.9,.05); } c.beginPath(); c.moveTo(-2,1); c.lineTo(2,1); c.stroke();
    limb(c,[[0,3],[-1.6,9],[1.4,9.6]],1.2,.35); limb(c,[[-5,14.6],[0,16],[5,14]],1.5,.15); c.restore();
  },
  train(c,w,h){
    vgrad(c,0,0,w,h,[0,.80],[.6,.94],[.61,.5],[1,.34]); poly(c,[[w*.24,h],[w*.40,h*.62],[w*.60,h*.62],[w*.76,h]],.58);
    c.strokeStyle=gray(.10); c.lineWidth=1.6; c.beginPath(); c.moveTo(w*.34,h); c.lineTo(w*.44,h*.66); c.moveTo(w*.66,h); c.lineTo(w*.56,h*.66); c.stroke();
    c.save(); c.translate(w*.5,h*.44); c.scale(h/84,h/84); c.fillStyle=gray(.94); c.beginPath(); c.roundRect(-24,-29,48,57,[9,9,3,3]); c.fill(); c.strokeStyle=gray(.08); c.lineWidth=1.6; c.stroke(); c.fillStyle=gray(.06); c.beginPath(); c.roundRect(-20,-21,40,22,3); c.fill(); poly(c,[[-17,-19],[-5,-19],[-13,-1],[-18,-1]],.62); c.fillStyle=gray(.30); c.fillRect(-24,6,48,7); ell(c,-16,19,4,4,1); c.stroke(); ell(c,16,19,4,4,1); c.stroke(); c.fillStyle=gray(.05); c.fillRect(-11,-27.4,22,5); c.fillStyle=gray(.18); c.fillRect(-20,28,40,6); c.restore();
    c.fillStyle=gray(.76); c.fillRect(0,h*.72,w*.22,h*.28); c.fillRect(w*.78,h*.72,w*.22,h*.28); c.fillStyle=gray(.98); c.fillRect(0,h*.72,w*.22,2.6); c.fillRect(w*.78,h*.72,w*.22,2.6);
  },
  /* 折れた赤鉛筆の山 */
  pencils(c,w,h){
    vgrad(c,0,0,w,h,[0,.96],[1,.76]); const R=makeRng(21); ell(c,w*.5,h*.88,w*.42,h*.07,'rgba(0,0,0,.32)');
    for(let i=0;i<12;i++){ const t=i/12,x=w*(.5+(R()-.5)*(.70-.45*t)),y=h*(.84-t*.52),a=(R()-.5)*2.4,L=h*(.34+R()*.22),W=h*.095; c.save(); c.translate(x,y); c.rotate(a); c.fillStyle=gray(1); c.fillRect(-L/2-1.4,-W/2-1.2,L+2.8,W+2.4); c.fillStyle=gray(.70); c.fillRect(-L/2,-W/2,L,W*.36); c.fillStyle=gray(.42); c.fillRect(-L/2,-W/2+W*.36,L,W*.36); c.fillStyle=gray(.10); c.fillRect(-L/2,-W/2+W*.72,L,W*.28); poly(c,[[L/2,-W/2],[L/2+W*1.9,0],[L/2,W/2]],.90); poly(c,[[L/2+W*1.25,-W*.17],[L/2+W*1.9,0],[L/2+W*1.25,W*.17]],.10); poly(c,[[-L/2,-W/2],[-L/2-W*.5,-W*.2],[-L/2-W*.1,0],[-L/2-W*.7,W*.3],[-L/2,W/2]],.86); c.restore(); }
  },
  /* 布団の中でスマホを見る人 */
  phone(c,w,h){
    c.fillStyle=gray(.10); c.fillRect(0,0,w,h); const g=c.createRadialGradient(w*.58,h*.42,2,w*.56,h*.42,w*.52); g.addColorStop(0,'rgba(255,255,255,.96)'); g.addColorStop(.35,'rgba(255,255,255,.48)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(0,0,w,h);
    c.save(); c.translate(w*.32,h*.48); c.scale(h/84,h/84); ell(c,-2,16,30,11,.62); ell(c,0,0,14.5,15.5,.93); c.beginPath(); c.arc(-2.4,-3,16.4,Math.PI*.62,Math.PI*1.86); c.bezierCurveTo(5,-15,-6,-9,-6,8); c.closePath(); c.fillStyle=gray(.03); c.fill(); ell(c,8,-1,2.5,2.8,1); ell(c,9,-1,1.4,1.7,0); limb(c,[[5,8.6],[10,8]],1.4,.2); c.restore();
    c.save(); c.translate(w*.66,h*.42); c.rotate(.22); c.fillStyle=gray(.03); c.beginPath(); c.roundRect(-3.4,-h*.17,7.4,h*.34,2); c.fill(); c.fillStyle=gray(1); c.fillRect(-4.8,-h*.15,2.2,h*.30); c.restore();
    c.beginPath(); c.moveTo(0,h); c.lineTo(0,h*.80); c.bezierCurveTo(w*.28,h*.60,w*.46,h*.70,w*.62,h*.60); c.bezierCurveTo(w*.80,h*.52,w,h*.62,w,h*.70); c.lineTo(w,h); c.closePath(); c.fillStyle=gray(.36); c.fill(); limb(c,[[w*.72,h*.68],[w*.69,h*.55]],h*.075,.80);
    c.strokeStyle=gray(.62); c.lineWidth=1.2; for(let i=0;i<4;i++){ c.beginPath(); c.moveTo(w*(.12+i*.22),h*.98); c.quadraticCurveTo(w*(.18+i*.22),h*.82,w*(.30+i*.2),h*.74); c.stroke(); }
  },
  /* うどんと七味 */
  udon(c,w,h){
    vgrad(c,0,0,w,h,[0,.92],[.6,.80],[.61,.56],[1,.42]); c.save(); c.translate(w*.42,h*.56); c.scale(h/80,h/80);
    ell(c,0,30,37,4.6,'rgba(0,0,0,.4)'); c.beginPath(); c.moveTo(-37,0); c.bezierCurveTo(-34,24,-19,32,0,32); c.bezierCurveTo(19,32,34,24,37,0); c.closePath(); c.fillStyle=gray(.12); c.fill(); c.strokeStyle=gray(.85); c.lineWidth=1.4; c.beginPath(); c.moveTo(-33,10); c.quadraticCurveTo(0,20,33,10); c.stroke();
    ell(c,0,0,37,11,.96); ell(c,0,1,32.5,8.8,.55); c.strokeStyle=gray(.98); c.lineWidth=2.3; for(let i=-3;i<=3;i++){ c.beginPath(); c.moveTo(-22,i*1.8+1); c.bezierCurveTo(-8,i*2.6-4,6,i*2+6,22,i*1.6+1); c.stroke(); } ell(c,-11,-1,8,3.6,.74); ell(c,12,1,6,3,.99); ell(c,12,1,2.4,1.2,.5);
    c.strokeStyle='rgba(255,255,255,.95)'; c.lineWidth=2.6; for(const x of [-13,0,13]){ c.beginPath(); c.moveTo(x,-13); c.bezierCurveTo(x-7,-21,x+7,-26,x,-37); c.stroke(); } c.restore();
    c.save(); c.translate(w*.84,h*.56); c.scale(h/80,h/80); c.fillStyle=gray(.16); c.beginPath(); c.roundRect(-8,-13,16,35,3); c.fill(); c.fillStyle=gray(.88); c.fillRect(-8,-4,16,14); ell(c,0,-14,7,5,.45); c.fillStyle=gray(.10); c.fillRect(-4.5,-1.4,9,1.6); c.fillRect(-4.5,2,9,1.6); c.fillRect(-4.5,5.4,9,1.6); c.restore();
  }
};

/* ---------- 色刷りの商品（60×50の箱に描く） ---------- */
function inked(c,shapes){ /* shapes: [描く関数, 色] 色版を少しずらす */
  c.save(); c.translate(.9,.7); for(const [f,col] of shapes) if(col){ c.beginPath(); f(c); c.fillStyle=col; c.fill(); } c.restore();
  c.strokeStyle=C.ink; c.lineWidth=1.5; c.lineJoin='round'; c.lineCap='round'; for(const [f,col,line] of shapes) if(line!==0){ c.beginPath(); f(c); c.stroke(); }
}
const ITEM = {
  tomato(c){ inked(c,[
    [c=>{c.moveTo(30,14);c.bezierCurveTo(10,8,3,22,8,34);c.bezierCurveTo(12,46,24,47,30,46);c.bezierCurveTo(36,47,48,46,52,34);c.bezierCurveTo(57,22,50,8,30,14);},'#e5311f'],
    [c=>{c.moveTo(46,20);c.bezierCurveTo(54,28,48,44,32,45);c.bezierCurveTo(44,40,48,30,46,20);},'#ad1a10',0],
    [c=>{c.moveTo(30,15);c.lineTo(18,18);c.lineTo(23,11);c.lineTo(15,7);c.lineTo(26,8);c.lineTo(30,1);c.lineTo(33,8);c.lineTo(44,6);c.lineTo(37,12);c.lineTo(42,19);c.closePath();},'#2f9b3f'],
    [c=>{c.ellipse(17,27,3,6,.4,0,TAU);},'#ffffff',0]]); },
  milk(c){ inked(c,[
    [c=>{c.moveTo(16,18);c.lineTo(44,18);c.lineTo(44,48);c.lineTo(16,48);c.closePath();},'#ffffff'],
    [c=>{c.moveTo(16,18);c.lineTo(21,8);c.lineTo(39,8);c.lineTo(44,18);c.closePath();},'#bfe3f5'],
    [c=>{c.rect(20,3,20,5);},'#ffffff'],
    [c=>{c.moveTo(16,34);c.bezierCurveTo(24,28,34,41,44,33);c.lineTo(44,48);c.lineTo(16,48);c.closePath();},'#0b8fd0'],
    [c=>{c.ellipse(30,25,7,4.6,0,0,TAU);},'#ffffff']]); c.fillStyle=C.ink; c.font='7px '+FACE.go; c.textAlign='center'; c.fillText('牛乳',30,27.6); },
  eggs(c){ const e=[]; for(let i=0;i<4;i++) e.push([c=>{const x=11+i*12.6;c.moveTo(x-5.6,24);c.bezierCurveTo(x-5.6,14,x-3,9,x,9);c.bezierCurveTo(x+3,9,x+5.6,14,x+5.6,24);c.closePath();},i%2?'#fff':'#f6e3c4']); inked(c,[...e,
    [c=>{c.moveTo(3,24);c.lineTo(57,24);c.lineTo(53,45);c.lineTo(7,45);c.closePath();},'#9fd6e6'],
    [c=>{c.moveTo(3,24);c.quadraticCurveTo(9.6,32,16.2,24);c.quadraticCurveTo(23,32,29.6,24);c.quadraticCurveTo(36,32,42.8,24);c.quadraticCurveTo(50,32,57,24);},null]]); },
  fish(c){ inked(c,[
    [c=>{c.moveTo(4,26);c.bezierCurveTo(14,8,34,9,45,24);c.lineTo(57,13);c.lineTo(54,27);c.lineTo(58,40);c.lineTo(45,30);c.bezierCurveTo(34,43,14,43,4,26);},'#7fb6cf'],
    [c=>{c.moveTo(5,28);c.bezierCurveTo(16,42,34,42,44,31);c.bezierCurveTo(30,34,18,34,5,28);},'#ffffff',0],
    [c=>{c.moveTo(18,13);c.quadraticCurveTo(24,25,18,38);},null],
    [c=>{c.moveTo(24,11);c.quadraticCurveTo(32,1,39,15);},'#4a8fb0'],
    [c=>{c.arc(11.5,23,2.6,0,TAU);},'#ffffff']]); c.fillStyle=C.ink; c.beginPath(); c.arc(11.5,23,1.3,0,TAU); c.fill(); },
  daikon(c){ c.save(); c.translate(30,26); c.rotate(-.6); c.translate(-30,-26); inked(c,[
    [c=>{c.moveTo(17,17);c.bezierCurveTo(30,14,48,20,60,27);c.bezierCurveTo(48,33,30,39,17,36);c.bezierCurveTo(12,31,12,22,17,17);},'#ffffff'],
    [c=>{c.moveTo(16,18);c.bezierCurveTo(21,20,21,33,16,35);c.bezierCurveTo(12,31,12,22,16,18);},'#b7dd8a',0],
    [c=>{c.moveTo(15,20);c.bezierCurveTo(4,12,-4,12,-8,18);c.bezierCurveTo(-2,18,4,24,14,26);c.closePath();},'#2f9b3f'],
    [c=>{c.moveTo(14,26);c.bezierCurveTo(4,24,-6,28,-9,36);c.bezierCurveTo(0,32,8,34,15,33);c.closePath();},'#47b04f'],
    [c=>{c.moveTo(30,22);c.lineTo(35,22);c.moveTo(38,30);c.lineTo(42,30);},null]]); c.restore(); },
  bread(c){ inked(c,[
    [c=>{c.moveTo(9,45);c.lineTo(9,23);c.bezierCurveTo(-1,8,19,3,30,7);c.bezierCurveTo(41,3,61,8,51,23);c.lineTo(51,45);c.closePath();},'#c97a2b'],
    [c=>{c.moveTo(14,41);c.lineTo(14,22);c.bezierCurveTo(7,12,21,8,30,12);c.bezierCurveTo(39,8,53,12,46,22);c.lineTo(46,41);c.closePath();},'#ffeccb']]); },
  onion(c){ inked(c,[
    [c=>{c.moveTo(30,6);c.bezierCurveTo(33,14,54,16,53,31);c.bezierCurveTo(52,44,38,46,30,46);c.bezierCurveTo(22,46,8,44,7,31);c.bezierCurveTo(6,16,27,14,30,6);},'#e59a34'],
    [c=>{c.moveTo(30,12);c.bezierCurveTo(16,20,16,38,27,45);c.moveTo(30,12);c.bezierCurveTo(44,20,44,38,33,45);},null],
    [c=>{c.moveTo(26,46);c.lineTo(24,50);c.moveTo(30,46);c.lineTo(30,51);c.moveTo(34,46);c.lineTo(36,50);},null]]); },
  meat(c){ inked(c,[
    [c=>{c.moveTo(3,38);c.lineTo(9,15);c.lineTo(51,15);c.lineTo(57,38);c.closePath();},'#ffffff'],
    [c=>{c.moveTo(12,33);c.bezierCurveTo(9,23,19,17,30,20);c.bezierCurveTo(43,16,51,24,48,33);c.bezierCurveTo(42,37,20,37,12,33);},'#e0435a'],
    [c=>{c.moveTo(18,30);c.quadraticCurveTo(26,22,34,28);c.moveTo(30,33);c.quadraticCurveTo(38,24,45,29);},null],
    [c=>{c.moveTo(3,38);c.lineTo(57,38);c.lineTo(55,43);c.lineTo(5,43);c.closePath();},'#d9dde0']]); }
};
/* そろばん（1 2 3 4 5 6 7 が置いてある） */
function drawSoroban(c,x,y,w,h){
  c.fillStyle='#7a4a22'; c.fillRect(x,y,w,h); c.fillStyle='#efe3c6'; c.fillRect(x+3,y+3,w-6,h-6); c.fillStyle='#7a4a22'; const by=y+h*.34; c.fillRect(x+3,by-1.2,w-6,2.4);
  const n=9,val=[0,1,2,3,4,5,6,7,0],bh=(h*.66-6)/5.6; for(let i=0;i<n;i++){ const cx=x+3+(w-6)*(i+.5)/n, v=val[i]; c.strokeStyle='#a98247'; c.lineWidth=.8; c.beginPath(); c.moveTo(cx,y+3); c.lineTo(cx,y+h-3); c.stroke();
    const bead=(cy)=>{ c.fillStyle='#3b2413'; c.beginPath(); c.moveTo(cx-(w-6)/n*.46,cy); c.lineTo(cx-2,cy-bh*.46); c.lineTo(cx+2,cy-bh*.46); c.lineTo(cx+(w-6)/n*.46,cy); c.lineTo(cx+2,cy+bh*.46); c.lineTo(cx-2,cy+bh*.46); c.closePath(); c.fill(); c.fillStyle='#8c5a2b'; c.fillRect(cx-1.8,cy-bh*.4,3.6,1); };
    bead(v>=5?by-1.4-bh*.5:y+3.4+bh*.5); const u=v%5; for(let k=0;k<4;k++) bead(k<u?by+1.6+bh*(k+.5):y+h-3.4-bh*(3-k+.5)); }
}
