
/* ---------- 11d. 今週のお題 ----------
   月曜日に変わる「変わりルール」。12枚のつくり・点の数え方・ボスは「ふつう」と同じで、きまりが1つだけちがう。ランキングも週ごと。
   きまりは、上から順にまわる(2026-12-21 の週が1番目)。mat=その週の台 */
const WEEK0={n:'今週のお題',d:'月曜日に変わる、変わりルールの12枚',hp:0,spd:1.04,cnt:1.05,cap:1.05,mul:1,ply:0,L:0,week:1,sw:0,gust:0,gr:0,pk0:0,pk:0,slots:0,wide:0,far:0,boom:0,big:0,ice:0,mag:0,dark:0,fast:0,wzk:0,nohp:0,mat:null};
const WEEKS=[
  {id:'boom',t:'はじける紙',s:'切った紙が、はじける。となりも切れて、つぎつぎつながる',boom:58,cnt:1.6,cap:1.6,spd:1.14,mat:{bg:'#8a3b12',ln:'#ffd2a8',hue:['#ffd23c','#5cc4f2','#fff1d0','#ff9fbd','#b7dc3c']}},
  {id:'snow',t:'紙ふぶき',s:'軽い紙が、ずっとふぶいてくる。立ち止まらずに、まとめて切る',hp:2,sw:[34,26,15,86,.05],gr:.45,gust:36,cnt:.8,cap:.8,mat:{bg:'#2f4a63',ln:'#d7ecff',hue:['#ffffff','#9fd8ff','#ff8fb1','#ffd23c','#c9b4ff']}},
  {id:'ice',t:'こおった台',s:'着地しても、すべって止まらない。すべる先まで考えて飛ぶ',ice:1,spd:.92,mat:{bg:'#23718f',ln:'#dff6ff',hue:['#ff5a3c','#ffc12e','#ffffff','#ff9fbd','#b7dc3c']}},
  {id:'mag',t:'じしゃくの台',s:'着地すると、まわりの紙が寄ってくる。集めて、まとめて切る',mag:250,cnt:1.4,cap:1.35,mat:{bg:'#444a58',ln:'#d3daea',hue:['#ff5a3c','#5cc4f2','#ffd23c','#ff9fbd','#b7dc3c']}},
  {id:'dark',t:'停電',s:'明かりは、虫のまわりだけ。光る目をたよりに切る',dark:1,spd:.96,mat:{bg:'#1d2440',ln:'#8f9ad0',hue:['#ff6a4a','#ffd23c','#ff9fbd','#7fd4ff','#c9ef5a']}},
  {id:'fast',t:'早送り',s:'紙も、虫も、音楽も、早送り',fast:1.22,spd:1.5,cnt:1.15,mat:{bg:'#5b2a86',ln:'#e2c8ff',hue:['#ffd23c','#ff6a4a','#7fd4ff','#ff9fbd','#c9ef5a']}},
  {id:'big',t:'巨大な紙',s:'紙が、全部大きい。よける場所がせまい',big:1.7,cnt:.8,cap:.62,spd:.92,mul:1.4,mat:{bg:'#1f6b3a',ln:'#b9f0c4',hue:['#ff5a3c','#ffc12e','#ff9fbd','#5cc4f2','#ffe9c2']}},
  {id:'waza',t:'切り抜きまつり',s:'切り抜きのゲージが、4倍の速さでたまる',wzk:4,cnt:1.5,cap:1.5,spd:1.12,mat:{bg:'#8c2f5e',ln:'#ffc6de',hue:['#ffd23c','#7fd4ff','#fff1d0','#b7dc3c','#ff8a5c']}},
  {id:'one',t:'一撃',s:'体力は1つだけ。1回当たると、おわり。得点3倍',hp:-99,nohp:1,mul:3,spd:.98,mat:{bg:'#17181c',ln:'#ff7a5c',hue:['#ff5a3c','#ffd23c','#ffffff','#7fd4ff','#ff9fbd']}},
  {id:'ply',t:'重ね折り',s:'紙が、全部2枚重ね。1回で切れるのは、上の1枚だけ',ply:1,cnt:.72,cap:.68,spd:.95,mul:1.3,mat:{bg:'#6f5119',ln:'#ffe2a8',hue:['#ff5a3c','#5cc4f2','#ffe9c2','#ff9fbd','#b7dc3c']}},
  {id:'tool',t:'文房具まつり',s:'はじめに5つ、そのあとも2つずつ、文房具が選べる。紙も、はげしい',pk0:5,pk:2,slots:14,cnt:1.4,cap:1.4,spd:1.24,mat:{bg:'#2b4fa8',ln:'#c4d6ff',hue:['#ff5a3c','#ffc12e','#ff9fbd','#b7dc3c','#ffe9c2']}},
];
const ymd=t=>t.getFullYear()*1e4+(t.getMonth()+1)*100+t.getDate();
const weekAt=(d=0)=>{const t=new Date();t.setHours(12,0,0,0);t.setDate(t.getDate()-(t.getDay()+6)%7+d*7);return ymd(t)};      // d週あとの、月曜日(YYYYMMDD)
const weekNo=k=>round((Date.UTC(floor(k/1e4),floor(k/100)%100-1,k%100)-Date.UTC(2026,11,21))/6048e5), weekRule=k=>WEEKS[((weekNo(k)%WEEKS.length)+WEEKS.length)%WEEKS.length];
const weekLeft=()=>7-(new Date().getDay()+6)%7;             // きょうを入れて、あと何日
const weekOk=k=>/^20\d{6}$/.test(k)&&+k>=20261221&&(Date.UTC(floor(k/1e4),floor(k/100)%100-1,k%100)-Date.UTC(2026,11,21))%6048e5===0;      // 正しい月曜日か
const setWeek=k=>{G.wk=k;Object.assign(MODES.week,WEEK0,weekRule(k))};
const weekBest=()=>{const r=META.rec.week;return r&&r.wk===weekAt()?r:null};
MODES.week={...WEEK0};
/* 週が変わったら、自己ベストをその週のものに入れかえる。wp=遊んだ週の数 wc=12枚切った週の数 */
function weekTurn(){const r=META.rec.week;if(r?.wk===G.wk)return;META.rec.week={wk:G.wk,s:0,w:0,wp:(r?.wp||0)+1,wc:r?.wc||0,win:0}}

/* はじける紙: 切れた所から、輪が広がって、となりも切れる */
let popAt=0;
function burst(e,r,D){
  FX.push({k:'burst',x:e.x,y:e.y,r,t:0,life:.24});for(let i=0;i<3;i++)PT.push({k:'e',x:e.x,y:e.y,z:4,vx:R(-190,190),vy:R(-190,190),vz:R(60,160),rot:0,vr:0,f:0,vf:0,s:R(5,8),col:['#ffd23c','#ff6a4a','#fff6d8'][i],t:0,life:R(.3,.5)});
  if(G.clock-popAt>.06){popAt=G.clock;A.pop(e.x);bump(3)}const C=D||newCut();areaMark(e.x,e.y,r,C).forEach((q,i)=>{const m=q.mark;later(.07+i*.03,()=>damage(q,C,m,1))});
}
/* 着地した時に、台のきまりが効く所 */
function weekLand(d){
  const m=MD(),s=d.segs[d.segs.length-1];if(m.ice){P.vx=s.dx*340;P.vy=s.dy*340;P.grace=max(P.grace,.5)}      // すべっている間は、少し長く守られる
  if(m.mag){let q=0;for(const e of E)if(canCut(e)&&!e.boss&&!e.strand&&!e.free){const x=P.x-e.x,y=P.y-e.y,l=hypot(x,y)||1;if(l<m.mag&&l>84){const v=(l-84)*6*.86;e.kx=x/l*v;e.ky=y/l*v;e.stun=max(e.stun,.34);q++}}FX.push({k:'wave',x:P.x,y:P.y,r:m.mag*.8,t:0,life:.3});if(q>2)A.tone(210,120,.16,.24,{type:'triangle'})}
}
/* 停電: 暗い紙を、明かりの所だけ切り抜いて重ねる(4分の1の細かさで足りる) */
let dkC=null;
function drawDark(c){
  const boss=G.dir?.def?.boss,al=boss?.62:.94,w=ceil(cv.width/5),h=ceil(cv.height/5);if(!dkC)dkC=document.createElement('canvas');if(dkC.width!==w||dkC.height!==h){dkC.width=w;dkC.height=h}
  const g=dkC.getContext('2d'),k=BK/5,X=x=>(BX+x*BK)/5,Y=y=>(BY+y*BK)/5;g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);g.fillStyle=`rgba(5,7,16,${al})`;g.fillRect(0,0,w,h);g.globalCompositeOperation='destination-out';
  const hole=(x,y,r,a=1)=>{const q=g.createRadialGradient(X(x),Y(y),r*k*.25,X(x),Y(y),r*k);q.addColorStop(0,`rgba(0,0,0,${a})`);q.addColorStop(.55,`rgba(0,0,0,${a*.75})`);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(X(x)-r*k,Y(y)-r*k,r*k*2,r*k*2)};
  hole(P.x,P.y,176+4*sin(G.clock*9));if(P.hold&&P.aim){const s=buildPath(P.x,P.y,P.aim.dx,P.aim.dy,P.aim.len),e=s[s.length-1];if(e)hole(e.x2,e.y2,70,.8)}
  for(const f of FX){if(f.t<0)continue;const q=1-f.t/f.life;if(f.k==='burst'||f.k==='ring'||f.k==='wave')hole(f.x,f.y,f.r*1.5,q);else if(f.k==='slash'){g.strokeStyle=`rgba(0,0,0,${(q*.8).toFixed(2)})`;g.lineWidth=52*k;g.lineCap='round';g.beginPath();for(const s of f.segs){g.moveTo(X(s.x1),Y(s.y1));g.lineTo(X(s.x2),Y(s.y2))}g.stroke()}}
  for(const e of E)if(e.type==='gold'&&!e.dead)hole(e.x,e.y,80,.9);
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.drawImage(dkC,0,0,cv.width,cv.height);flat(c);
  const eye=pic('eye',9,7,q=>{q.fillStyle='#ffe58a';for(const s of[-1,1]){q.beginPath();q.ellipse(s*4.6,0,2.5,3.4,s*.3,0,TAU);q.fill()}});      // 光る目
  if(!boss)for(const e of E)if(!e.dead&&!e.mark&&!e.free&&e.st!=='drop'&&hypot(e.x-P.x,e.y-P.y)>112){const z=(sin(G.clock*2.3+e.ph*5)>.96?.15:1);c.globalAlpha=.9;spinPic(c,eye,e.x,e.y,0,e.r/21,e.r/21*z)}c.globalAlpha=1;flat(c);
}

/* ---------- 11e. ボス練習 ----------
   ボスを1体だけ選んで、何度でも戦う。強さと文房具の数は、ボスラッシュでそのボスに会う時と同じくらいにする。
   記録(pb)は、ボスごとの最速。ランキングには入れない */
MODES.pb={n:'ボス練習',d:'',hp:1,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,hide:1,pk0:3};
const PBS=[...RUSH,'printer'];
const metBoss=id=>{const i=PBS.indexOf(id),r=META.rec.rush||{};return keyOn()||!!META.bs?.[id]||(i<9?i<max(1,r.w||0)||!!r.n9:!!r.ura||(r.w||0)>9)};      // 会ったことのあるボスだけ選べる
function buildBosses(){
  E=[];G.scene='bosses';const wide=W/H>1.02,l=PBS.filter((id,i)=>i<9||metBoss(id)),n=l.length,pb=META.rec.pb||{},ru=META.rec.rush||{},col=wide?5:2,row=ceil(n/col),lo=low(),g=wide?12:9,w=min(wide?186:226,(W-30-(col-1)*g)/col),top=lo?44:wide?54:58,hh=lo?46:wide?58:62;
  putStrip(W/2,top+hh/2,min(wide?420:320,W-40),hh,{k:'m:rush',t:'通しで9体',o:{fs:lo?20:25,sub:ru.t9?`最速 ${clock(ru.t9)}`:ru.w?`${rankOf(ru.w)}まで行った`:'続けて戦う',col:'#26242b',ink:'#ffd23c',dash:1}},0,{st:'drop',dt:.4});
  const y0=top+hh+(lo?16:wide?34:30),h=min(wide?96:74,(H-y0-(lo?82:wide?118:150)-(row-1)*g)/row);
  l.forEach((id,i)=>{const c=i%col,r=floor(i/col),k=r===row-1?n-r*col:col,ok=metBoss(id),t=pb[id];putStrip(W/2+(c-(k-1)/2)*(w+g),y0+h/2+r*(h+g),w,h,{k:'b:'+(ok?id:'?'),t:ok?BOSS[id].n:'？？？',o:{fs:min(21,(w-24)/7),sub:ok?t?`最速 ${clock(t)}`:rankOf(PBS.indexOf(id)+1):'まだ会っていない',col:ok?['#fffdf7','#ffe9c2','#ffd2a8','#ffb8a0','#ff9fbd'][floor(i/2)%5]:'#8d8a85',dash:1}},i,{st:'drop',dt:.45+.04*i})});
  footer(y0+row*(h+g),'mode');
}
function pbStart(id,tools){
  G.pb=id;Q=[];PC=[];LAND=[];CUTS=[];G.run=false;G.mode='pb';layout();P.x=W/2;P.y=H/2;G.pbt=tools||null;newRun({mode:'pb'});
}
/* 文房具: ボスラッシュで、そこまでに持っているはずの数を先にわたす。もう一度の時は、同じ物 */
function pbTools(){
  if(G.pbt){G.tools={...G.pbt};return}const l=COMMON.filter(t=>t!=='happa'&&t!=='tape'),n=PBS.indexOf(G.pb);for(let i=0;i<n;i++){const o=l.filter(t=>lv(t)<TOOLS[t].max&&(lv(t)||Object.keys(G.tools).length<slots())),t=o[floor(G.r()*o.length)];if(t)G.tools[t]=lv(t)+1}
}
/* 勝った時: 少し見せてから、結果の小さな紙へ */
function pbGoal(){G.phase='winning';G.slowT=1.2;G.flash=calm?.3:.8;G.flashC='255,255,255';A.play(null);A.chime([0,2,4,5,7,9]);for(let i=0;i<5;i++)later(.2+i*.2,()=>confetti(R(.15,.85)*W,R(.15,.75)*H,24,[...G.mat.hue,'#fff'],290,2.2));later(2.3,()=>pbEnd(true))}
const pbAgain=()=>pbStart(G.pb,G.pbk), pbBack=()=>{toTitle();$('#menu').hidden=true;buildBosses()};
function pbEnd(win){
  cntOut();
  const id=G.pb,q=META.rec.pb=META.rec.pb||{},t=G.st.time,old=q[id]||0,best=win&&(!old||t<old);if(best)q[id]=+t.toFixed(2);if(win&&!G.st.hurt)ctAdd('pp');const up=bank(G.st.kills);if(up.b>up.a&&up.got.length)GOT.l.push({...up,k:'lv'});wearCt();saveMeta();G.phase='over';A.muffle(false);A.play('title');
  $('#pbT').textContent=win?clock(t):'負けた';$('#pbS').textContent=win?best?old?`最速を更新(前は${clock(old)})`:'はじめて勝った':`最速 ${clock(old)}`:`ボスの体力 のこり${ceil((G.pbr??1)*100)}%`;$('#pbN').textContent=BOSS[id].n;$('#pbH').textContent=win?G.st.hurt?`当たった回数 ${G.st.hurt}`:'一度も当たらなかった':'';
  $('#hud').hidden=$('#bossbar').hidden=true;show('#pbEnd');endGoals();
}
