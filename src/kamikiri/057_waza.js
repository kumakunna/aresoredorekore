/* ---------- 10d. 虫の育ち・わざ・紙一重 ----------
   「飛んで切る」のほかの、もう1つの動き。紙を切るとゲージがたまり、いっぱいになると「わざ」が1回使える。
   虫は使うほどレベルが上がるが、ふえるのは「わざ」と色だけ。強さの数字は変えない(ランキングが、長く遊んだ順にならないように) */
const LVS=[0,60,180,360,600,1000,1600,2500,4000,6000];      // レベル1〜10になるのに要る、その虫で切った枚数
const lvOf=k=>{let l=1;while(l<LVS.length&&k>=LVS[l])l++;return l}, bugLv=id=>lvOf(META.bugs?.[id]?.k||0), useLv=id=>keyOn()?99:bugLv(id);      // useLv=わざと色を選べるレベル
const bugRec=id=>{const m=META.bugs=META.bugs||{};return m[id]=m[id]||{d:0,n:0,k:0}};      // d=見つけた日 n=遊んだ回数 k=切った枚数 w=えらんだわざ c=えらんだ色
const WAZA={
  nuki:{n:'切り抜き',lv:1,d:'時間を止めて、線をかく。ぐるっと囲むと、中の紙が全部切れる',
    ic:svg('<circle cx="32" cy="32" r="25" fill="none" stroke="#17161a" stroke-width="4" stroke-dasharray="8 5.1"/><g transform="translate(13 12) scale(.6)"><path d="m17 4 23 38-6 4L13 7z" fill="#aeb6c2"/><path d="M47 4 24 42l6 4L51 7z" fill="#dfe4ea"/><circle cx="21" cy="50" r="8" fill="none" stroke="#d2371c" stroke-width="6"/><circle cx="43" cy="50" r="8" fill="none" stroke="#d2371c" stroke-width="6"/></g>')},
  midare:{n:'乱れ切り',lv:3,d:'近い紙から順に、8回続けて飛んで切る',
    ic:svg('<path d="M7 45 57 19M9 18l46 30M22 58 42 6" stroke="#17161a" stroke-width="9" stroke-linecap="round"/><path d="M7 45 57 19M9 18l46 30M22 58 42 6" stroke="#d2371c" stroke-width="4.5" stroke-linecap="round"/>')},
  omori:{n:'文鎮落とし',lv:5,d:'3秒の間、まわりの動きをほとんど止める。飛んでいる弾も消える',
    ic:svg('<path d="M6 40h52v14H6z" fill="#2f3645"/><path d="M6 40h52l-6-8H12z" fill="#5d6980"/><path d="M27 24h10v9H27z" fill="#d79a1a"/><circle cx="32" cy="18" r="9" fill="#ffc62b"/><circle cx="29" cy="15" r="3" fill="#fff0b8"/>')},
};
const SKINS=[{n:'もとの色',lv:1},{n:'さくら',lv:2,c:'#ff8fb1'},{n:'そら',lv:4,c:'#5cc4f2'},{n:'わかば',lv:6,c:'#8fcf4a'},{n:'すみ',lv:8,c:'#2c2c36'},{n:'金',lv:10,c:'#ffc62b'}];
const skinI=id=>{const k=META.bugs?.[id]?.c|0;return SKINS[k]&&useLv(id)>=SKINS[k].lv?k:0};
const dress=(b,k=skinI(b.id),w=wearNow())=>{                // 折り紙の色にそめて、いまの服を着せた虫
  if(!k)return attire(b,w);const s=SKINS[k].c,d=mix(s,'#17161a',k===4?.5:.58);return attire({...b,wing:s,head:d,neck:b.neck?mix(s,'#ffffff',.3):d,leg:mix(s,'#17161a',.68),ant:[mix(s,'#17161a',.7),mix(s,'#ffffff',k===4?.3:.25)],cut:k===4?'#ffffff':mix(s,'#ffffff',.45),look:b.id+'_'+k},w)};
/* 遊び終わった時に、その虫を育てる。返事は、上がったレベルと、もらった物 */
function grow(kills){
  const id=P.bug.id,r=bugRec(id),a=lvOf(r.k);r.n++;r.k+=max(0,round(kills));const b=lvOf(r.k),got=[];
  for(let l=a+1;l<=b;l++){for(const w of Object.values(WAZA))if(w.lv===l)got.push(`わざ「${w.n}」`);for(const s of SKINS)if(s.lv===l)got.push(`色「${s.n}」`)}
  return{id,a,b,got,k:r.k};
}
const grew=g=>g.b>g.a?`${bugOf(g.id).name}が レベル${g.b} になった${g.got.length?`。${g.got.join('と')}を、標本箱で選べる`:''}`:'';
function showLv(g){                                          // 結果の画面に、育ちぐあいを出す
  const e=$('#rLv'),b=bugOf(g.id),n=LVS[g.b],w=LVS[g.b-1];e.className=g.b>g.a?'up':'';e.innerHTML=`<span>${g.b>g.a?grew(g):`${b.name} レベル${g.b}${n?` あと${fmt(n-g.k)}枚`:''}`}</span><i style="--w:${n?((g.k-w)/(n-w)*100).toFixed(0):100}%"></i>`;
}
/* カミキリモドキ: 1枚進むごとに、ほかの虫のまねをする */
function mimic(n){
  const l=BUGS.filter(b=>!b.mim&&!['beni','goma'].includes(b.id)&&(G.daily||owned(b))),o=BUGS.find(b=>b.mim),r=rng(G.seed*7+131);for(let i=l.length-1;i>0;i--){const j=floor(r()*(i+1));[l[i],l[j]]=[l[j],l[i]]}const t=l[n%l.length];if(!t)return;      // 同じ虫が続かないように、ならべかえて順に
  P.bug={...t,...{id:o.id,name:o.name,mim:1,note:o.note,neck:o.neck,head:o.head,leg:o.leg,neckDeco:null,ant:o.ant,al:t.al*.8,sl:(t.sl||1)*.9,look:'mo'+t.id}};P.bug=attire(P.bug,wearNow());P.r=t.r||8;P.feel=null;later(1.2,()=>G.run&&toast(`「${t.name}」のまね: ${t.note}`,3.4));
}

/* ---- ゲージ ---- */
const WZ={on:false,t:0,lim:3.8,max:900,len:0,pts:null,pid:null,n:0,nt:0,want:0,out:[],used:0};
const wzId=()=>{const w=META.bugs?.[P.bug.id]?.w;return WAZA[w]&&useLv(P.bug.id)>=WAZA[w].lv?w:'nuki'};
const wzCan=()=>G.run&&!RC&&!G.prac&&G.wave>0&&G.mode!=='vs'&&G.mode!=='bv';      // 友だちとの対戦とレースでは使わない(1人だけ時間が止まるので)
function wzAdd(v){
  if(!wzCan()||WZ.on||G.wz>=1||G.phase!=='play')return;G.wz=min(1,(G.wz||0)+v*(MD().wzk||1));if(G.wz<1)return;
  A.chime([2,5,9]);say(P.x,P.y-46,WAZA[wzId()].n+' OK',17,{c:'#ffe14a',life:1.1});buzz(14);
  tip('wz',touchy?'右下の丸い札が光ったら、わざが使える。押すと時間が止まるので、紙をぐるっと囲もう':'わざが使える。スペースキーか右クリックで時間が止まるので、ドラッグで紙をぐるっと囲もう');
}
/* 紙一重: 当たる直前に飛び立った時。紙(カミ)と、かみひとえ */
function closeCall(){
  if(P.kc>0||guarded())return false;const near=(x,y,r)=>(x-P.x)**2+(y-P.y)**2<r*r;
  for(const e of E)if(!e.dead&&!e.mark&&e.harm&&e.st!=='drop'&&!(e.calm>0)&&!(e.z>18)&&(e.rect?hypot(max(0,abs((P.x-e.x)*cos(e.rot)+(P.y-e.y)*sin(e.rot))-e.hw),max(0,abs((P.y-e.y)*cos(e.rot)-(P.x-e.x)*sin(e.rot))-e.hh))<P.r+7:near(e.x,e.y,e.r*e.sc*(e.strand?.5:.68)+P.r+8)))return true;
  for(const b of BL)if(!b.dead&&near(b.x,b.y,P.r+24)&&b.vx*(P.x-b.x)+b.vy*(P.y-b.y)>0)return true;
  for(const h of HZ)if(h.live&&h.t<h.warn&&h.warn-h.t<.24&&inHz(h,P.x,P.y,2))return true;
  for(const g of RG)if(!g.hit){const q=hypot(P.x-g.x,P.y-g.y)-g.r;if(q>0&&q<P.r+13)return true}
  for(const o of FL)if(!o.dead&&!o.gone&&!(o.calm>0)&&(o.x-P.x)**2+(o.y-P.y)**2<(o.hr||190)*1.7)return true;
  return false;
}
function hitoe(){                                            // かみひとえ
  P.kc=1;G.st.near=(G.st.near||0)+1;P.ch=min(P.chMax,P.ch+1);G.slowT=max(G.slowT,.14);G.score+=round(150*stat.mult()*P.bug.mult);
  say(P.x,P.y-36,'紙一重!',22,{c:'#8ff0ff',life:.9,big:true});FX.push({k:'wave',x:P.x,y:P.y,r:88,t:0,life:.3});A.pluck(deg(9,YO),.6);A.pluck(deg(12,YO),.4);buzz(20);wzAdd(.2);tip('hitoe','当たる直前に飛び立つと「紙一重」。わざのゲージが、一気にたまる');
}

/* ---- わざを使う ---- */
const wzOff=()=>{if(!WZ.on)return;WZ.on=false;WZ.pts=null;A.muffle(false)};
function wzGo(){
  if(!wzCan()||G.paused||shown||G.phase!=='play'||P.st==='dead')return;if(WZ.on){if(!WZ.pts)wzOff();return}
  if(!(G.wz>=1)){A.dry();return}if(P.st!=='idle'){WZ.want=.45;return}
  WZ.want=0;const id=wzId();cancelAim();if(id==='nuki'){WZ.on=true;WZ.t=0;WZ.pts=null;WZ.len=0;WZ.n=0;WZ.max=900;A.muffle(true);A.hit('wn',{v:.35,cut:.7});buzz(18);return}
  G.wz=0;G.st.waza=(G.st.waza||0)+1;if(id==='midare')midare();else omori();
}
const inPoly=(p,x,y)=>{let k=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)k=!k}return k};
const inkAt=(x,y)=>[clamp(x,16,W-16),clamp(y,16,H-16)];
function wzDown(x,y){WZ.pts=[inkAt(x,y)];WZ.len=0;WZ.n=0;WZ.dry=false;A.noise(5200,.04,.12)}
function wzMove(x,y){
  const l=WZ.pts;if(!l||WZ.dry)return;let[q,r]=inkAt(x,y);const p=l[l.length-1];let d=hypot(q-p[0],r-p[1]);if(d<6)return;
  if(WZ.len+d>=WZ.max){const k=(WZ.max-WZ.len)/d;q=p[0]+(q-p[0])*k;r=p[1]+(r-p[1])*k;d*=k;WZ.dry=true;A.dry()}
  for(let i=l.length-3;i>=0;i--){                           // かいている線が、前の線と交わったら、そこで輪になる
    const a=l[i],b=l[i+1],ux=q-p[0],uy=r-p[1],vx=b[0]-a[0],vy=b[1]-a[1],k=ux*vy-uy*vx;if(abs(k)<1e-6)continue;
    const s=((a[0]-p[0])*vy-(a[1]-p[1])*vx)/k,t=((a[0]-p[0])*uy-(a[1]-p[1])*ux)/k;if(s<0||s>1||t<0||t>1)continue;
    const X=[p[0]+ux*s,p[1]+uy*s],loop=[X,...l.slice(i+1)];let m=0;for(let j=1;j<loop.length;j++)m+=hypot(loop[j][0]-loop[j-1][0],loop[j][1]-loop[j-1][1]);
    if(m>150){l.push(X);wzCut(loop);return}}
  l.push([q,r]);WZ.len+=d;if(floor(WZ.len/42)!==floor((WZ.len-d)/42)){A.noise(4600+WZ.len,.02,.1);if(touchy)buzz(4)}
  if(WZ.len>170&&hypot(q-l[0][0],r-l[0][1])<26)wzCut(l.slice());
}
function wzUp(){
  const l=WZ.pts;if(!l)return;if(WZ.len<46){WZ.pts=null;return}      // ちょんと触っただけなら、かき直せる
  const a=l[0],b=l[l.length-1];wzCut(WZ.len>150&&hypot(a[0]-b[0],a[1]-b[1])<max(110,WZ.len*.34)?l.slice():null);
}
/* かいた線にそって飛ぶ。輪になっていれば、着いた時に中をまるごと切り抜く */
const segsOf=l=>{const o=[];let p=l[0];for(const q of l.slice(1)){const dx=q[0]-p[0],dy=q[1]-p[1],d=hypot(dx,dy);if(d<(q===l[l.length-1]?2:15))continue;o.push({x1:p[0],y1:p[1],x2:q[0],y2:q[1],dx:dx/d,dy:dy/d,len:d});p=q}return o};
function wzFly(pts,poly){
  const segs=segsOf([[P.x,P.y],...pts]);wzOff();if(!segs.length)return;const D=newCut();D.wz=1;P.st='dash';P.dash={segs,k:0,u:0,D,wz:{poly}};P.aim=null;P.look=P.rot=atan2(segs[0].dy,segs[0].dx);G.st.dash++;G.st.fly=(G.st.fly||0)+segs.reduce((a,s)=>a+s.len,0);A.whoosh(P.x);if(CO)coFly(segs.length>9?segs.filter((_,i)=>i%ceil(segs.length/9)===0):segs);
}
function wzCut(poly){const l=WZ.pts;G.wz=0;G.st.waza=(G.st.waza||0)+1;WZ.used++;wzFly(l,poly);bump(3)}
function wzEnd(d){
  const D=d.D,p=d.wz.poly;P.safe=max(P.safe,.9);if(!p)return;
  const got=[],pow=2,c=[0,0];for(const q of p){c[0]+=q[0]/p.length;c[1]+=q[1]/p.length}
  for(const e of E)if(!D.set.has(e)&&canCut(e)&&inPoly(p,e.x,e.y)){const a=atan2(e.y-c[1],e.x-c[0]);mark(e,D,{nx:cos(a),ny:sin(a),dx:-sin(a),dy:cos(a),px:e.x,py:e.y,pow:pow+heavy(e)});got.push(e)}
  popAll(got,D,.05);for(const b of BL)if(inPoly(p,b.x,b.y))b.dead=true;for(const g of RG)if(inPoly(p,g.x,g.y))g.dead=true;if(FL.length)reap(D,o=>inPoly(p,o.x,o.y));
  wzPiece(p,c);A.slam();bump(9);G.freeze=max(G.freeze,.09);buzz(30);
}
/* 切り抜いた所を、マットごと持ち上げて見せる */
/* 切り抜いた絵は大きいので、消えたら、すぐ片づける(ためておくと、何回も遊ぶうちにスマホのメモリが足りなくなる) */
const wzToss=o=>{toss(o.im);toss(o.ho)}, wzDrop=()=>{WZ.out.forEach(wzToss);WZ.out=[]};
function wzPiece(p,[cx_,cy_]){
  let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const[x,y]of p){a=min(a,x);b=min(b,y);c=max(c,x);d=max(d,y)}a-=3;b-=3;c+=3;d+=3;const k=view.s*view.dpr*(view.lite?.6:1),way=g=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x-cx_,y-cy_):g.moveTo(x-cx_,y-cy_));g.closePath()};
  const im=draft(a-cx_,b-cy_,c-a,d-b,k,k,g=>{g.save();way(g);g.clip();if(mat)g.drawImage(mat,-view.ox/view.s-cx_,-view.oy/view.s-cy_,view.w/view.s,view.h/view.s);g.fillStyle='rgba(255,255,255,.2)';g.fillRect(a-cx_,b-cy_,c-a,d-b);g.restore();way(g);g.strokeStyle='#fff';g.lineWidth=3.2;g.lineJoin='round';g.stroke()});
  const ho=draft(a-cx_,b-cy_,c-a,d-b,k*.6,k*.6,g=>{way(g);g.fillStyle='#0b0d12';g.fill()});WZ.out.push({x:cx_,y:cy_,im,ho,t:0,v:R(-.12,.12)});
}
function midare(){                                           // 乱れ切り: 近い紙から順に、8つまで
  const l=[],used=new Set();let x=P.x,y=P.y;
  for(let i=0;i<8;i++){
    let b=null,bd=340;for(const e of E)if(!used.has(e)&&canCut(e)){const q=hypot(e.x-x,e.y-y)*(e.free?1.4:1);if(q<bd){bd=q;b=e}}
    if(!b&&FL.length){let m=0;for(let j=0;j<26;j++){const o=FL[floor(Math.random()*FL.length)];if(o.dead||o.gone||hypot(o.x-x,o.y-y)>330||used.has(o))continue;let n=1;for(let h=0;h<FL.length;h+=3)if((FL[h].x-o.x)**2+(FL[h].y-o.y)**2<2500)n++;if(n>m){m=n;b=o}}}
    if(!b)break;used.add(b);const a=atan2(b.y-y,b.x-x),q=hypot(b.x-x,b.y-y)+34;x=clamp(x+cos(a)*q,22,W-22);y=clamp(y+sin(a)*q,22,H-22);l.push([x,y]);
  }
  if(!l.length){G.wz=1;G.st.waza--;A.dry();return}wzFly(l,null);say(P.x,P.y-44,'乱れ切り',22,{c:'#ff9f8a',life:.9,big:true});
}
function omori(){                                            // 文鎮落とし: まわりを止める
  G.omo=3;for(const b of BL)b.dead=true;for(const g of RG)g.dead=true;A.slam();bump(16);buzz(40);FX.push({k:'wave',x:W/2,y:H/2,r:hypot(W,H)*.6,t:0,life:.5});say(W/2,H*.4,'文鎮落とし',34,{c:'#cfe3ff',life:1,big:true});
}
/* 毎コマ。返事は、時間の進み */
function wzTick(dtR,ts){
  if(P.kc>0)P.kc-=dtR;for(const o of WZ.out)o.t+=dtR;while(WZ.out.length&&WZ.out[0].t>.85)wzToss(WZ.out.shift());
  if(WZ.want>0){WZ.want-=dtR;if(P.st==='idle')wzGo()}
  if(G.omo>0){G.omo-=dtR;ts=min(ts,.1)}
  if(WZ.on){
    if(!wzCan()||G.phase!=='play'||P.st!=='idle'){wzOff();return ts}
    WZ.t+=dtR;P.safe=max(P.safe,.04);ts=min(ts,.012);if(WZ.pts){if((WZ.nt-=dtR)<0){WZ.nt=.05;const p=WZ.pts;WZ.n=0;if(p.length>5){for(const e of E)if(canCut(e)&&inPoly(p,e.x,e.y))WZ.n++;for(const o of FL)if(!o.dead&&inPoly(p,o.x,o.y))WZ.n++}}}
    if(WZ.t>(WZ.pts?WZ.lim+3:WZ.lim)){if(WZ.pts&&WZ.len>=46)wzUp();else wzOff()}
  }
  return ts;
}
function wzHud(){
  const on=wzCan();put('wzs',on,v=>{$('#wz').hidden=!v;if(toastT>0)toastAt()});if(!on)return;      // 札が出た時、もう出ている知らせは、よける
  put('wzi',wzId()+(touchy?1:0),()=>{const w=WAZA[wzId()];$('#wzI').innerHTML=w.ic;$('#wzT').textContent=touchy?w.n:'Space';$('#wz').setAttribute('aria-label',w.n)});
  put('wzp',opt('wzp'),v=>$('#wz').classList.toggle('lf',!!v));put('wzg',floor((G.wz||0)*48),v=>{$('#wz').style.setProperty('--p',v/48);$('#wz').classList.toggle('on',v>=48)});
}
function drawWz(c,top){
  if(!top){                                                 // 敵より下: 暗くした台と、切り抜いたあとの穴
    if(WZ.on||G.omo>0){c.fillStyle=WZ.on?'rgba(5,10,24,.5)':`rgba(30,42,78,${(.34*min(1,G.omo*2)).toFixed(3)})`;c.fillRect(-W,-H,W*3,H*3)}
    if(G.omo>0){c.globalAlpha=.6*min(1,G.omo*2);putAt(c,pic('omori',100,70,g=>{g.fillStyle='#1b2130';g.fillRect(-92,8,184,46);g.fillStyle='#5d6c8c';g.beginPath();g.moveTo(-92,8);g.lineTo(92,8);g.lineTo(72,-16);g.lineTo(-72,-16);g.fill();g.fillStyle='#ffc62b';g.fillRect(-13,-36,26,21);dot(g,0,-44,20,'#ffc62b')},.6),W/2,H/2,min(W,H)/260);c.globalAlpha=1}
    for(const o of WZ.out){c.globalAlpha=.8*(1-o.t/.85);putAt(c,o.ho,o.x,o.y);const u=o.t/.85,e=1-(1-min(1,o.t/.2))**3;c.globalAlpha=u<.5?1:max(0,1-(u-.5)*2);spinPic(c,o.im,o.x+o.v*60*e,o.y-26*e+90*max(0,u-.4)**2,o.v*(e+u*1.6),1+.1*e-.25*max(0,u-.4))}c.globalAlpha=1;return}
  if(G.omo>0)putAt(c,pic('om'+ceil(G.omo*10),50,50,q=>{q.strokeStyle='#cfe3ff';q.lineWidth=4;q.beginPath();q.arc(0,0,46,-PI/2,-PI/2+TAU*ceil(G.omo*10)/30);q.stroke()}),P.x,P.y);
  if(!WZ.on)return;const l=WZ.pts;
  if(!l){const y=H*.2;outline(c,touchy?'紙を、指でぐるっと囲む':'紙を、ドラッグでぐるっと囲む',W/2,y,min(26,W/17),'#fff');bar(c,W/2,y+26,1,0,-90,90,6,'rgba(0,0,0,.5)');bar(c,W/2,y+26,1,0,-90,-90+180*(1-WZ.t/WZ.lim),6,'#ffe14a');flat(c);
    if(WZ.used<3){const f=E.filter(e=>canCut(e)&&!e.free);let b=null,m=0;for(const e of f){const n=f.filter(o=>hypot(o.x-e.x,o.y-e.y)<110).length;if(n>m){m=n;b=e}}if(b)for(let i=0;i<=floor(clamp(WZ.t*1.1%1.6,0,1)*22);i++){const a=i/22*TAU-PI/2,r=104;putAt(c,disc('#ffe14a'),clamp(b.x+cos(a)*r,16,W-16),clamp(b.y+sin(a)*r,16,H-16),.45)}}
    return}
  if(l.length>5){c.fillStyle='rgba(255,225,74,.2)';c.beginPath();l.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.fill()}
  const s=segsOf(l);for(const q of s)bar(c,q.x1,q.y1,q.dx,q.dy,-1.4,q.len+1.4,7,'rgba(0,0,0,.55)');for(const q of s)bar(c,q.x1,q.y1,q.dx,q.dy,-1,q.len+1,3.4,'#fff');flat(c);
  const a=l[0],b=l[l.length-1],d=hypot(a[0]-b[0],a[1]-b[1]),near=d<max(110,WZ.len*.34)&&WZ.len>150;if(d>8&&WZ.len>90)dashes(c,b[0],b[1],(a[0]-b[0])/d,(a[1]-b[1])/d,d,5,7,-G.clock*40,near?3:1.8,near?'#ffe14a':'rgba(255,255,255,.45)');flat(c);
  putAt(c,hoop('#ffe14a',14),a[0],a[1],.13+.02*sin(G.clock*9));const L=[clamp(b[0],40,W-40),b[1]>70?b[1]-52:b[1]+52];bar(c,L[0],L[1]+17,1,0,-30,30,6,'rgba(0,0,0,.6)');bar(c,L[0],L[1]+17,1,0,-30,-30+60*(1-WZ.len/WZ.max),6,WZ.dry?'#ff6a4a':'#fff');flat(c);if(WZ.n)outline(c,WZ.n+'枚',L[0],L[1],WZ.n>9?28:23,WZ.n>9?'#ff6a4a':WZ.n>4?'#ffd23c':'#fff');
}
