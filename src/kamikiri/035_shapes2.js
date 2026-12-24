/* ---------- 4b. あとから来たボスの形 ---------- */
const PAL_ROLL=['#fffdf7','#eee7d8','#d9d0bc','#fffdf7','#c3b89f','#b08a5c'];
const PAL_PAKU=['#ee4b2b','#4fb6ec','#ffc62b','#fffdf7','#7cc75a','#c93a1f','#3a93c4','#dd9f12','#5fa53f','#7a1622','#fffdf7'];
const PAL_SHIKI=['#fffdf7','#ece4d3','#d8cdb6','#fffdf7','#d2371c','#c9bda2'];
const PAL_KIRIE=['#17161a','#24222a','#0c0b0e','#fffdf7','#d2371c'];
const PAL_PRINT=['#dfe3e6','#f4f6f7','#a9b0b6','#fffdf7','#2a2f36','#c4cacf'];
const PAL_PAGE=['#fffdf7','#f1ecdf','#dfd7c4','#fffdf7'];
const PAL_SENBA=['#ee4b2b','#ff9a2e','#ffd23c','#7cc75a','#4fb6ec','#a78bf0'].map(pal);PAL_SENBA.push(['#fffefa','#ece5d6','#d3c9b4','#ffffff','#d8cdb5']);      // 7番目は、神の白い鶴
const INKS=[['#19a7dc','シアン'],['#e0348b','マゼンタ'],['#f5c400','イエロー'],['#17161a','ブラック']];
const SHAPE2={
  // トイレットペーパーを真上から見た形。x が転がる向き
  roll:shape([[4,-1,-1,-.72,-1,-.72,1,-1,1],[2,-.72,-1,-.4,-1,-.4,1,-.72,1],[0,-.4,-1,.12,-1,.12,1,-.4,1],[1,.12,-1,.6,-1,.6,1,.12,1],[2,.6,-1,.86,-1,.86,1,.6,1],[4,.86,-1,1,-1,1,1,.86,1],[5,-.3,-1.1,.3,-1.1,.3,-1,-.3,-1],[5,-.3,1,.3,1,.3,1.1,-.3,1.1]],
    c=>{c.fillStyle='rgba(120,105,80,.22)';for(let i=0;i<5;i++)for(let j=0;j<7;j++)c.fillRect(-.62+i*.3+(j%2)*.13,-.86+j*.27,.07,.05);c.setLineDash([.1,.09]);line(c,[.36,-1,.36,1],.03,'rgba(90,75,50,.5)');c.setLineDash([])}),
  page:shape([[0,-.71,-1,.71,-1,.71,1,-.71,1]]),
  sheetL:shape([[0,-1,-1,.2,-1,.2,1,-1,1],[1,.2,-1,1,-1,1,1,.2,1]]),
};
/* ぱくぱく: 0=閉じる 1=横に開く 2=たてに開く。真ん中が口の中 */
const PAKU=[0,1,2].map(k=>{
  const g=k?.36:0,q=[[-1,-1,0],[1,-1,1],[1,1,2],[-1,1,4]],f=[];if(k)f.push([9,-.8,-.8,.8,-.8,.8,.8,-.8,.8],[10,-.3,-.62,.3,-.62,0,-.1],[10,-.3,.62,0,.1,.3,.62]);
  for(const[x,y,c]of q){const ox=k===1?x*g:0,oy=k===2?y*g:0,p=(a,b)=>[x*a*.86+ox,y*b*.86+oy];f.push([c,...p(0,0),...p(1,0),...p(1,1)],[c===4?8:c+5,...p(0,0),...p(1,1),...p(0,1)])}
  return shape(f,c=>{const ox=k===1?g:0,oy=k===2?g:0;for(const s of[-1,1]){dot(c,s*(.45+ox),-.45-oy,.2,'#fff');dot(c,s*(.45+ox)-s*.05,-.4-oy,.1,INK);line(c,[s*(.68+ox),-.76-oy,s*(.3+ox),-.66-oy],.06,INK)}})});
/* 式神: 紙の人形。true なら胸に朱印がある */
const SHIKI=[false,true].map(real=>{const l=[[0,-.34,-.42,0,-.42,0,1,-.56,1],[1,-.34,-.42,-1.02,-.2,-1.02,.16,-.36,.06]];
  return shape([l[0],flipX(l[0],1),l[1],flipX(l[1],2),[0,-.22,-1.06,.22,-1.06,.32,-.76,.16,-.42,-.16,-.42,-.32,-.76],[5,-.36,.12,.36,.12,.37,.22,-.37,.22]],
    c=>{line(c,[-.16,-.8,-.05,-.77],.045,INK);line(c,[.16,-.8,.05,-.77],.045,INK);line(c,[-.05,-.6,.05,-.6],.04,'#d2371c');
      if(real){dot(c,0,.52,.24,'#d2371c');line(c,[-.1,.52,.1,.52],.05,'#fff');line(c,[0,.4,0,.64],.05,'#fff')}else{line(c,[0,.32,0,.8],.05,INK);line(c,[-.12,.44,.12,.44],.04,INK);line(c,[-.16,.62,.16,.62],.04,INK)}})});
/* 切り絵のカミキリ: 黒い紙を切りぬいた虫。+x を向く */
const KBUG={id:'kirie',wing:'#17161a',head:'#17161a',leg:'#17161a',ant:['#17161a','#d2371c'],al:1.25,
  deco(c){c.strokeStyle='#fffdf7';c.lineWidth=.9;for(let i=0;i<5;i++){c.beginPath();c.arc(-1-i*4,-9,4.4,.5,PI-.5);c.stroke();c.beginPath();c.arc(1-i*4,-5.2,3.4,.6,PI-.6);c.stroke()}c.fillStyle='#d2371c';c.fillRect(-20,-1.5,24,1)}};
SHAPE2.kirie=(()=>{const k=1/20,q=a=>a.map((v,i)=>i?v*k:v),w=[0,5,0,5,-6.6,-4,-8.6,-13,-6.4,-18.6,-2.4,-19.6,0];
  return shape([q(w),q(flipY(w,1)),q([2,4,-5.9,8,-8.9,12.4,-4.5,12.4,4.5,8,8.9,4,5.9]),q([0,11,-4,15,-4.9,19,-2,19,2,15,4.9,11,4])],
    c=>{c.save();c.scale(k,k);for(const s of[-1,1])drawFeeler(c,KBUG,feelerRest(KBUG,s),'#fffdf7');drawBug(c,KBUG,{edge:'#fffdf7',jaw:.8});c.restore()})})();
SHAPE2.kirie.box=[-1.35,-2.5,3.3,2.5];                      // 足と触角の分まで絵に入れる
/* 印刷された紙。中身は試し刷り */
const PAGES=INKS.map(([col],n)=>shape([[0,-.71,-1,.71,-1,.71,1,-.71,1]],c=>{c.globalAlpha*=.92;c.fillStyle=col;
  if(n===0)for(let i=0;i<9;i++)c.fillRect(-.52,-.8+i*.18,i%3===2?.6:1.04,.07);
  else if(n===1){for(let i=0;i<4;i++)c.fillRect(-.5+i*.27,.3-[.5,.9,.7,1.1][i]*.8,.19,[.5,.9,.7,1.1][i]*.8);c.fillRect(-.56,.34,1.12,.04);c.fillRect(-.5,.56,.9,.07);c.fillRect(-.5,.7,.6,.07)}
  else if(n===2){dot(c,0,-.25,.42,col);for(let i=0;i<8;i++){c.save();c.translate(0,-.25);c.rotate(i*PI/4);c.fillRect(.5,-.04,.14,.08);c.restore()}c.fillRect(-.5,.5,1,.08);c.fillRect(-.5,.68,.7,.08)}
  else{c.fillRect(-.56,-.84,1.12,1.1);c.fillStyle='#fffdf7';c.font='.3px sans-serif';c.fillRect(-.3,-.5,.6,.08);c.fillRect(-.3,-.28,.6,.08);c.fillStyle=col;c.fillRect(-.56,.42,1.12,.06);c.fillRect(-.56,.58,.8,.06);c.fillRect(-.56,.74,1,.06)}
  c.globalAlpha/=.92}));
/* 千羽鶴の束。n=のこりの段数(0〜12) */
const PAL_BUNDLE=Array(4).fill('rgba(0,0,0,0)');PAL_BUNDLE.ash=true;      // 四角い面は見せない
const senbaShape=n=>{const h=.1+n*.075,s=shape([[0,-1,-h/2,1,-h/2,1,h/2,-1,h/2]],c=>{
    c.save();c.translate(0,.5-h/2);
    for(let i=0;i<11;i++){const x=-.93+i*.186,m=max(n?1:0,round(n*.86)+[0,1,2,1,2,2,1,2,1,2,0][i]-(n<3?1:0));line(c,[x,-.5,x,-.5+max(.04,m*.076+.05)],.01,'rgba(255,255,255,.7)');
      for(let j=0;j<m;j++){const p=PAL_SENBA[floor((j+.5)/13.2*6)%6];c.save();c.translate(x+(j%2?.02:-.02),-.43+j*.076);c.rotate((j+i)%2?.3:PI-.3);c.scale(.112,.096);c.save();c.translate(.1,.3);trace(c,SHAPE.tsuru.f);c.fillStyle='rgba(0,0,0,.28)';c.fill();c.restore();paint(c,SHAPE.tsuru.f,p,.05);c.restore()}
      if(m)dot(c,x,-.43+m*.076,.024,'#ffd23c')}
    line(c,[-1.03,-.5,1.03,-.5],.045,'#7a3f1c');line(c,[-1.03,-.512,1.03,-.512],.012,'#b87a48');c.restore()});s.box=[-1.12,-h/2-.08,1.12,h/2+.2];return s};
Object.assign(SHAPE,SHAPE2);
SHAPE.senba=senbaShape(12);
SHAPE.printer=shape([[0,-1,-.36,1,-.36,1,.3,-1,.3],[1,-.94,-.62,.94,-.62,1,-.36,-1,-.36],[5,-1,.3,1,.3,.92,.42,-.92,.42],[4,-.5,.12,.5,.12,.5,.24,-.5,.24]],
  c=>{c.fillStyle='#2a2f36';c.fillRect(.56,-.26,.34,.3);c.fillStyle='#0f1b22';c.fillRect(-.9,-.27,.3,.2);c.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<9;i++)c.fillRect(-.42+i*.09,-.56,.05,.14);line(c,[-1,-.36,1,-.36],.014,'rgba(0,0,0,.25)');line(c,[-.96,.36,.96,.36],.014,'rgba(0,0,0,.2)')});

/* ボスラッシュの舞台。paint(c, 幅,高さ, 倍率, 左上x,y, マットの幅,高さ) */
const frame_=(c,s,ox,oy,W,H,m)=>{c.globalAlpha=.8;c.strokeStyle=m.ln;c.lineWidth=max(1.4,s*1.4);c.strokeRect(ox,oy,W*s,H*s);c.globalAlpha=1};
const shade=(c,w,h,a=.13,b=.26)=>{const g=c.createLinearGradient(0,0,w*.8,h);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.5,'rgba(255,255,255,0)');g.addColorStop(1,`rgba(0,0,0,${b})`);c.fillStyle=g;c.fillRect(0,0,w,h)};
const STAGE={
  tsuru:MATS[0],
  roll:{bg:'#2f7f94',ln:'#c9eef4',hue:['#ff6a4a','#ffc62b','#ff9fbd','#fff0c2','#b7dc3c'],paint(c,w,h,s,ox,oy,W,H){  // トイレのタイル
    const z=44*s,r=rng(7);for(let y=(oy%z)-z,j=0;y<h;y+=z,j++)for(let x=(ox%z)-z,i=0;x<w;x+=z,i++){const v=r();c.fillStyle=v<.12?'#48a3b8':v<.24?'#276e82':v<.3?'#8fd0dd':'#34899f';c.fillRect(x+1.2*s,y+1.2*s,z-2.4*s,z-2.4*s);c.fillStyle='rgba(255,255,255,.12)';c.fillRect(x+1.2*s,y+1.2*s,z-2.4*s,4*s)}}},
  sumo:{bg:'#8a5b36',ln:'#f0d9a8',hue:['#ee4b2b','#4fb6ec','#ffd23c','#ff9fbd','#c5e04a'],paint(c,w,h,s,ox,oy,W,H){          // 土俵
    const r=rng(11);for(let i=0;i<900;i++){c.fillStyle=r()<.5?'rgba(255,235,200,.07)':'rgba(40,20,5,.09)';c.fillRect(r()*w,r()*h,(2+r()*9)*s,(1+r()*2)*s)}
    const q=24*s,n=(a,b,x,y,dx,dy)=>{for(let t=0;t<a;t+=b){c.save();c.translate(x+dx*t,y+dy*t);c.rotate(atan2(dy,dx));c.fillStyle='rgba(0,0,0,.25)';c.fillRect(3*s,-3*s,b-4*s,13*s);c.fillStyle='#d9b56c';c.fillRect(2*s,-6*s,b-4*s,12*s);c.fillStyle='rgba(120,80,20,.45)';for(let k=1;k<4;k++)c.fillRect(2*s+(b-4*s)*k/4,-6*s,1.6*s,12*s);c.restore()}};
    const a=9*s,X=ox+a,Y=oy+a,WW=W*s-a*2,HH=H*s-a*2,bw=WW/round(WW/(46*s)),bh=HH/round(HH/(46*s));n(WW-1,bw,X,Y,1,0);n(WW-1,bw,X,Y+HH,1,0);n(HH-1,bh,X,Y,0,1);n(HH-1,bh,X+WW,Y,0,1);
    c.fillStyle='rgba(255,250,235,.75)';for(const k of[-1,1])c.fillRect(ox+W*s/2+k*34*s-3.5*s,oy+H*s/2-30*s,7*s,60*s)}},
  paku:{bg:'#a8743f',ln:'#ffe6b8',hue:['#ee4b2b','#2f7fc4','#ffd23c','#5bb35a','#ff9fbd'],paint(c,w,h,s,ox,oy,W,H){         // 教室の机
    const r=rng(5);for(let y=0;y<h;y+=5*s){c.fillStyle=`rgba(${r()<.5?'70,35,8':'255,215,150'},${.05+r()*.1})`;c.fillRect(0,y,w,(1+r()*4)*s)}
    c.strokeStyle='rgba(60,30,8,.35)';c.lineWidth=2*s;for(const[x,y]of[[.24,.3],[.77,.66]])for(let k=1;k<5;k++){c.beginPath();c.ellipse(ox+W*s*x,oy+H*s*y,k*13*s,k*5*s,.06,0,TAU);c.stroke()}
    c.strokeStyle='rgba(30,26,34,.32)';c.lineWidth=1.8*s;c.lineCap='round';const T=(x,y,k,d)=>{c.save();c.translate(ox+W*s*x,oy+H*s*y);c.scale(s*k,s*k);c.stroke(new Path2D(d));c.restore()};      // らくがき
    T(.12,.8,1,'M0 0C10-24 34-18 26 0C38 4 30 24 12 20C-8 26-14 6 0 0M8 2L9 3M20 2L21 3M8 11Q14 16 21 10');T(.8,.16,1.1,'M0 20L18-10L36 20ZM18-10V-22M8 20V8H18V20');T(.5,.9,1,'M0 0L12-16L24 0M12-16V14M30-12H52M30-2H46M30 8H52')}},
  kusu:{bg:'#9c2338',ln:'#ffd9a0',hue:['#ffc62b','#ff9fbd','#62c8f4','#fffaf0','#c5e04a'],paint(c,w,h,s,ox,oy,W,H){         // 祝いの幕
    const z=max(46*s,w/22);for(let x=0,i=0;x<w;x+=z,i++){const g=c.createLinearGradient(x,0,x+z,0),a=i%2?'#a82b40':'#8c1c30';g.addColorStop(0,a);g.addColorStop(.5,i%2?'#b83950':'#992439');g.addColorStop(1,a);c.fillStyle=g;c.fillRect(x,0,z+1,h)}
    c.fillStyle='rgba(255,210,60,.5)';const r=rng(21);for(let i=0;i<90;i++){c.save();c.translate(r()*w,r()*h);c.rotate(r()*TAU);c.fillRect(-4*s,-1.6*s,8*s,3.2*s);c.restore()}}},
  shiki:{bg:'#2a1c46',ln:'#c9b3f5',hue:['#ff6a4a','#ffd23c','#7fe0d0','#ff9fd0','#9fc4ff'],paint(c,w,h,s,ox,oy,W,H){         // 夜の陣
    const r=rng(3);for(let i=0;i<220;i++){c.globalAlpha=.15+r()*.6;c.fillStyle='#fff';const q=(.6+r()*1.5)*s;c.fillRect(r()*w,r()*h,q,q)}c.globalAlpha=1;
    const X=ox+W*s/2,Y=oy+H*s/2,q=min(W,H)*.43*s;c.strokeStyle='rgba(201,179,245,.42)';c.lineWidth=2.2*s;for(const k of[1,.94,.52]){c.beginPath();c.arc(X,Y,q*k,0,TAU);c.stroke()}
    c.beginPath();for(let i=0;i<=5;i++){const a=-PI/2+i*TAU*2/5;c[i?'lineTo':'moveTo'](X+cos(a)*q*.94,Y+sin(a)*q*.94)}c.stroke();c.fillStyle='rgba(201,179,245,.5)';c.font=`${22*s}px "Dela Gothic One",sans-serif`;c.textAlign='center';c.textBaseline='middle';[...'木火土金水'].forEach((t,i)=>{const a=-PI/2+i*TAU/5;c.fillText(t,X+cos(a)*q*.73,Y+sin(a)*q*.73)})}},
  kirie:{bg:'#8a8171',ln:'#f3ead6',hue:['#d2371c','#f0b429','#2f6f8f','#e9e0cc','#c65f8a'],paint(c,w,h,s,ox,oy,W,H){         // 障子
    const r=rng(9);for(let i=0;i<700;i++){c.fillStyle=r()<.5?'rgba(255,250,235,.1)':'rgba(40,34,24,.07)';c.save();c.translate(r()*w,r()*h);c.rotate(r()*TAU);c.fillRect(0,0,(6+r()*22)*s,.8*s);c.restore()}
    c.fillStyle='rgba(52,44,32,.5)';const n=round(W/112),m=round(H/92);for(let i=1;i<n;i++)c.fillRect(ox+W*s*i/n-2.5*s,0,5*s,h);for(let i=1;i<m;i++)c.fillRect(0,oy+H*s*i/m-2*s,w,4*s)}},
  kami:{bg:'#1c3f86',ln:'#cfe0ff',hue:['#ff6a4a','#ffc62b','#ff9fbd','#b7dc3c','#8fd8ff'],paint(c,w,h,s,ox,oy,W,H){          // 製図
    c.strokeStyle='#cfe0ff';const g=(z,a,l)=>{c.globalAlpha=a;c.lineWidth=l*s;c.beginPath();for(let x=ox%z;x<w;x+=z){c.moveTo(x,0);c.lineTo(x,h)}for(let y=oy%z;y<h;y+=z){c.moveTo(0,y);c.lineTo(w,y)}c.stroke()};g(12*s,.1,.6);g(60*s,.24,1);
    c.globalAlpha=.3;c.lineWidth=2*s;let x=ox+W*s*.08,y=oy+H*s*.1,a=W*s*.84,b=H*s*.8;for(let i=0;i<6;i++){c.strokeRect(x,y,a,b);if(a>b){a/=2;x+=i%4<2?a:0}else{b/=2;y+=i%4<2?b:0}}
    c.globalAlpha=.4;c.fillStyle='#cfe0ff';c.font=`${26*s}px "Dela Gothic One",sans-serif`;c.textAlign='left';c.fillText('A0',ox+W*s*.1,oy+H*s*.1+30*s);c.globalAlpha=1}},
  senba:{bg:'#2a1a40',ln:'#ffcfa0',hue:['#ff7a5c','#ffd23c','#ff9fd0','#9fd8ff','#d8c4ff'],paint(c,w,h,s,ox,oy,W,H){         // 夕やけの終わり
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#151232');g.addColorStop(.45,'#3b2056');g.addColorStop(.8,'#7c2f4e');g.addColorStop(1,'#a8503f');c.fillStyle=g;c.fillRect(0,0,w,h);
    const r=rng(17);for(let i=0;i<260;i++){const y=r()**1.7*h*.8;c.globalAlpha=(.2+r()*.7)*(1-y/h);c.fillStyle='#fff';const q=(.7+r()*1.7)*s;c.fillRect(r()*w,y,q,q)}
    c.globalAlpha=.16;c.fillStyle='#ffd9a0';c.beginPath();c.arc(w*.5,oy+H*s*.98,min(w,h)*.34,0,TAU);c.fill();c.globalAlpha=.12;c.beginPath();c.arc(w*.5,oy+H*s*.98,min(w,h)*.44,0,TAU);c.fill();c.globalAlpha=1}},
  printer:{bg:'#3f4a55',ln:'#c6d2dc',hue:['#19a7dc','#e0348b','#f5c400','#fffdf7','#7cc75a'],paint(c,w,h,s,ox,oy,W,H){       // 事務所の床
    const z=70*s,r=rng(13);for(let y=(oy%z)-z,j=0;y<h;y+=z,j++)for(let x=(ox%z)-z,i=0;x<w;x+=z,i++){const v=(i+j)%2;c.fillStyle=v?'#444f5b':'#3a454f';c.fillRect(x,y,z+1,z+1);c.fillStyle=v?'rgba(255,255,255,.035)':'rgba(0,0,0,.06)';for(let k=0;k<7;k++)v?c.fillRect(x+k*z/7,y,z/16,z):c.fillRect(x,y+k*z/7,z,z/16)}
    for(let i=0;i<500;i++){c.fillStyle=r()<.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.08)';c.fillRect(r()*w,r()*h,2*s,2*s)}}},
};
