
/* ---------- 4. 折り紙の形 ----------
   形は「面」の集まり。面 = [色番号, x1,y1, x2,y2, ...]。半径およそ1の大きさで書いておき、出すときに拡大する。
   面がすべて凸多角形なので、どんな線でも簡単な計算(半平面クリップ)で2つに切れる。 */
const signedArea=f=>{let a=0;for(let i=1,n=f.length;i<n;i+=2){const j=i+2<n?i+2:1;a+=f[i]*f[j+1]-f[j]*f[i+1]}return a};
const orient=f=>{if(signedArea(f)>=0)return f;const o=[f[0]];for(let i=f.length-2;i>0;i-=2)o.push(f[i],f[i+1]);return o};
const shape=(f,deco)=>({f:f.map(orient),deco});
const flipY=(f,ci=f[0])=>[ci,...f.slice(1).map((v,i)=>i%2?-v:v)], flipX=(f,ci=f[0])=>[ci,...f.slice(1).map((v,i)=>i%2?v:-v)];
const spin=(f,a,ci=f[0])=>{const c=cos(a),s=sin(a),o=[ci];for(let i=1;i<f.length;i+=2)o.push(f[i]*c-f[i+1]*s,f[i]*s+f[i+1]*c);return o};
const dot=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
const line=(c,p,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke()};
const INK='#17161a', CREAM='#fbf6ea';

const SHAPE={
  sq:shape([[1,-.8,-.8,.8,-.8,0,0],[0,.8,-.8,.8,.8,0,0],[2,.8,.8,-.8,.8,0,0],[0,-.8,.8,-.8,-.8,0,0]]),
  sqB:shape([[0,-.8,-.8,.8,-.8,-.8,.8],[3,.8,-.8,.8,.8,-.8,.8],[1,-.8,-.8,0,-.8,-.8,0]]),
  sqC:shape([[1,-.8,-.8,-.28,-.8,-.28,.8,-.8,.8],[3,-.28,-.8,.28,-.8,.28,.8,-.28,.8],[2,.28,-.8,.8,-.8,.8,.8,.28,.8]]),
  plane:shape([[1,1.15,0,-.85,-.82,-.55,-.13],[0,1.15,0,-.55,.13,-.85,.82],[2,1.15,0,-.55,-.13,-.8,0,-.55,.13]]),
  frog:(()=>{const a=[[2,.35,-.4,.64,-.98,.06,-.5],[1,-.1,-.4,-.32,-1,-.98,-.74,-.5,-.3]];
    return shape([...a,...a.map(f=>flipY(f,f[0]===2?2:0)),[0,.32,-.5,.32,.5,-.5,.32,-.5,-.32],[2,.32,0,.32,.5,-.5,.32,-.5,0],[1,1,0,.32,-.5,.32,0],[0,1,0,.32,0,.32,.5]],
    c=>{for(const s of[-1,1]){dot(c,.46,s*.24,.13,'#fff');dot(c,.5,s*.24,.065,INK)}})})(),
  balloon:shape([0,1,2,3,4,5,6,7].map(k=>{const a=k*PI/4,f=[k];f.push(0,0);for(const t of[0,.25,.5,.75,1])f.push(.98*cos(a+t*PI/4),.98*sin(a+t*PI/4));return f}),
    c=>{dot(c,0,0,.2,'#cfd5dd');dot(c,0,0,.09,'#8d95a3');c.fillStyle='rgba(255,255,255,.3)';c.beginPath();c.ellipse(-.36,-.42,.3,.17,-.8,0,TAU);c.fill()}),
  shuriken:(()=>{const f=[];for(let k=0;k<4;k++){const o=k%2?4:0;f.push(spin([o,.36,-.36,1.12,.1,.36,.36],k*PI/2),spin([o+1,.36,-.36,1.12,.1,.36,0],k*PI/2))}
    f.push([0,-.36,-.36,.36,-.36,-.36,.36],[4,.36,-.36,.36,.36,-.36,.36]);return shape(f)})(),
  yakko:(()=>{const h=[[0,-1,-.42,-.34,-.42,-.34,.28],[2,-1,-.42,-.34,.28,-1,.28]];
    return shape([...h,flipX(h[0],1),flipX(h[1],0),[0,-.34,-.42,0,-.42,0,.92,-.34,.92],[2,0,-.42,.34,-.42,.34,.92,0,.92],[3,-.2,-.42,.2,-.42,0,-.08],[3,0,-1.04,.34,-.7,0,-.36,-.34,-.7],[2,0,-1.04,.17,-.87,-.17,-.87]],
    c=>{dot(c,-.1,-.7,.035,INK);dot(c,.1,-.7,.035,INK);line(c,[-.17,-.78,-.05,-.75],.035,INK);line(c,[.17,-.78,.05,-.75],.035,INK);line(c,[-.08,-.58,0,-.61,.08,-.58],.035,INK)})})(),
  kabuto:shape([[0,0,-.82,-.92,.35,0,.35],[1,0,-.82,.92,.35,0,.35],[2,-.92,.35,.92,.35,.55,.72,-.55,.72],[4,-.12,-.1,-1.04,-.92,-.6,.1],[4,.12,-.1,1.04,-.92,.6,.1],[5,0,-.5,.16,-.22,0,.08,-.16,-.22]]),
  kabutoIn:shape([[0,0,-.82,-.8,.42,0,.42],[1,0,-.82,.8,.42,0,.42],[3,-.8,.42,.8,.42,.45,.66,-.45,.66]]),
  boat:shape([[1,0,-1,0,.12,-.62,.12],[0,0,-1,.62,.12,0,.12],[0,-1.05,.12,0,.12,0,.74,-.6,.74],[2,0,.12,1.05,.12,.6,.74,0,.74]]),
  tsuru:(()=>{const w=[[1,.34,-.04,-.02,-.04,-.24,-1.1],[0,-.02,-.04,-.36,-.04,-.24,-1.1]];
    return shape([...w,flipY(w[0],0),flipY(w[1],2),[1,1,0,.18,-.15,.18,0],[2,1,0,.18,0,.18,.15],[1,-1.05,0,-.18,-.14,-.18,0],[2,-1.05,0,-.18,0,-.18,.14],[0,.36,0,0,-.22,-.36,0,0,.22],[5,1.18,.1,.98,-.07,.9,.05]])})(),
  semi:(()=>{const w=[[1,-.4,-.4,-1.02,.6,-.5,.74],[4,-.4,-.4,-.5,.74,-.04,.3]];
    return shape([...w,flipX(w[0],4),flipX(w[1],1),[0,-.42,-.42,0,-.42,0,.98],[2,0,-.42,.42,-.42,0,.98],[2,-.6,-.62,.6,-.62,.46,-.38,-.46,-.38],[0,-.5,-.88,.5,-.88,.62,-.6,-.62,-.6],[2,-.2,-.88,.2,-.88,0,-.66]],
    c=>{for(const s of[-1,1]){dot(c,s*.55,-.74,.17,INK);dot(c,s*.51,-.79,.055,'#fff')}line(c,[-.26,.02,.26,.02],.04,'rgba(255,236,190,.7)');line(c,[-.18,.28,.18,.28],.04,'rgba(255,236,190,.7)')})})(),
  kitsune:(()=>{const e=[0,-.88,-.96,-.12,-.42,-.78,.02],n=[2,-.75,-.74,-.34,-.42,-.68,-.12],k=[3,-.8,-.06,-.32,.08,0,.98];
    return shape([e,flipX(e,1),n,flipX(n),[1,-.8,-.06,0,-.5,0,.98],[0,.8,-.06,0,.98,0,-.5],k,flipX(k)],
    c=>{for(const s of[-1,1])line(c,[s*.46,-.03,s*.17,.13],.075,INK);dot(c,0,.87,.1,INK)})})(),
  sumo:(()=>{const l=[0,-.78,.98,-.28,.98,-.1,.5,-.56,.4],f=[2,-.82,1,-.26,1,-.3,.87,-.76,.87],a=[1,-.52,-.4,-1,-.05,-.9,.2,-.46,0],h=[0,-1,-.05,-1.12,.14,-.96,.28,-.88,.18],o=[l,flipX(l,2),f,flipX(f),a,flipX(a,2),h,flipX(h,2),
      [1,-.6,-.42,0,-.42,0,.46,-.64,.46],[0,0,-.42,.6,-.42,.64,.46,0,.46],[5,-.66,.3,.66,.3,.56,.62,-.56,.62],[6,-.17,.58,.17,.58,.13,.97,-.13,.97],[3,-.68,.21,.68,.21,.66,.36,-.66,.36]];
    for(const x of[-.4,0,.4])o.push([3,x-.05,.34,x+.08,.34,x+.03,.5,x-.1,.5],[3,x-.01,.48,x+.12,.48,x+.07,.64,x-.06,.64]);
    o.push([1,-.26,-.86,.26,-.86,.3,-.42,-.3,-.42],[4,-.3,-.98,.3,-.98,.28,-.76,-.28,-.76],[4,-.07,-1.15,.07,-1.15,.12,-.96,-.12,-.96]);
    return shape(o,c=>{for(const s of[-1,1]){line(c,[s*.2,-.68,s*.07,-.65],.045,INK);line(c,[s*.17,-.58,s*.08,-.57],.04,INK);line(c,[s*.12,-.2,s*.4,-.18],.03,'rgba(120,60,20,.5)')}line(c,[-.08,-.49,0,-.51,.08,-.49],.035,INK);dot(c,0,.1,.03,'rgba(120,60,20,.55)')})})(),
  strip:shape([[0,-.5,-.5,.5,-.5,.5,.5,-.5,.5]]),
  dan:shape([[1,-.86,-.8,0,-.8,0,.8,-.86,.8],[0,0,-.8,.86,-.8,.86,.8,0,.8],[2,-.86,-.8,-.5,-.8,-.86,-.44],[2,.86,.8,.5,.8,.86,.44],[4,-.15,-.8,.15,-.8,.15,.8,-.15,.8]],
    c=>{for(let i=-3;i<=3;i++){line(c,[-.8,i*.22,-.66,i*.22],.04,'rgba(60,35,10,.45)');line(c,[.66,i*.22,.8,i*.22],.04,'rgba(60,35,10,.45)')}}),
};
const HORN={f:SHAPE.kabuto.f.filter(q=>q[0]===4||q[0]===2)};   // かぶとの、はずれる角
/* くす玉: 花びらの数が残り体力 */
const kusuShape=n=>{const f=[],b=[7];for(let k=0;k<12;k++)b.push(.8*cos(k*TAU/12),.8*sin(k*TAU/12));f.push(b);
  const P=(r,a)=>[r*cos(a),r*sin(a)],petal=(a,h,r0,r1,r2,o)=>{f.push([o,...P(r0,a),...P(r1,a-h),...P(r2,a)],[o+2,...P(r0,a),...P(r2,a),...P(r1,a+h)])};
  for(let k=0;k<min(12,n);k++)petal(k*TAU/12*5%TAU,TAU/24,.34,.74,1.04,k%2?4:0);
  for(let k=0;k<6;k++)petal(k*TAU/6+.26,TAU/12,0,.36,.6,k%2?0:4);
  return shape(f)};
/* へのへのもへじ(紙さまの顔)。横1×縦1.414の紙に描く */
const henohe=c=>{const p=(d,w=.032)=>{c.lineWidth=w;c.stroke(new Path2D(d))};c.strokeStyle=INK;c.lineCap=c.lineJoin='round';
  for(const x of[-.2,.2]){p(`M${x-.13} -.28L${x-.03} -.37L${x+.14} -.27`);p(`M${x+.01} -.19Q${x} -.06 ${x-.07} -.03Q${x-.14} -.08 ${x-.07} -.16Q${x+.02} -.22 ${x+.1} -.14Q${x+.13} -.04 ${x+.02} 0`)}
  p('M.01 .0Q-.03 .1 -.02 .17Q.02 .24 .09 .16M-.08 .06L.08 .05M-.08 .13L.07 .12');p('M-.17 .38L-.03 .29L.19 .39');
  p('M-.38 -.46Q-.44 .1 -.36 .36Q-.2 .64 .1 .6Q.32 .56 .4 .3',.036);p('M.31 -.52L.35 -.44M.4 -.55L.44 -.47')};
const sheetShape=shape([[1,-.5,-.707,0,-.707,0,0,-.5,0],[0,0,-.707,.5,-.707,.5,0,0,0],[0,-.5,0,0,0,0,.707,-.5,.707],[2,0,0,.5,0,.5,.707,0,.707]],c=>henohe(c));

const PALS={};
const pal=h=>PALS[h]||(PALS[h]=[h,mix(h,'#ffffff',.3),mix(h,'#1a0f2e',.2),'#f6efdf']);
const pal2=(a,b)=>PALS[a+b]||(PALS[a+b]=[...pal(a),b,mix(b,'#ffffff',.3),mix(b,'#1a0f2e',.2)]);
const PAL_BALLOON=['#ee4b2b','#fffaf0','#ffc62b','#fffaf0','#4fb6ec','#fffaf0','#ff8fb1','#fffaf0'];
const PAL_KUSU=['#ff7fa5','#ffb3c8','#d8527c','#fff6ea','#ffc62b','#ffe08a','#dd9212','#6b2949'];
const PAL_KAMI=['#fffdf7','#f3eee1','#e6dfcf','#fffdf7'];
const PAL_SUMO=['#f0c396','#fbe0c2','#d49c69','#fffdf7','#1c1a22','#3a4fb5','#2a3a8c'];
const PAL_SEMI=['#7a4d2a','#ffd58a','#5a361c','#f6efdf','#e9a94f'];
const PAL_KITSUNE=['#ee7f2d','#ffa95e','#7a3a12','#fffaf0'];
const PAL_DAN=['#bd8b55','#cfa06a','#8f6234','#e8d3ac','#ecdcb8'];
const PAL_GOLD=['#ffd23c','#fff0a6','#d99a12','#fff6d8','#ffd23c','#d2371c'];

/* 形の計算 */
const xform=(fs,sx,sy,rot)=>{const c=cos(rot),s=sin(rot);return fs.map(f=>{const o=[f[0]];for(let i=1;i<f.length;i+=2){const x=f[i]*sx,y=f[i+1]*sy;o.push(x*c-y*s,x*s+y*c)}return o})};
const clip=(f,nx,ny,d)=>{                                  // n・p >= d の側だけ残す
  const o=[f[0]],n=f.length;let ax=f[n-2],ay=f[n-1],da=ax*nx+ay*ny-d;
  for(let i=1;i<n;i+=2){const bx=f[i],by=f[i+1],db=bx*nx+by*ny-d;
    if((da>=0)!==(db>=0)){const t=da/(da-db);o.push(ax+(bx-ax)*t,ay+(by-ay)*t)}
    if(db>=0)o.push(bx,by);ax=bx;ay=by;da=db}
  return o};
const trace=(c,fs)=>{c.beginPath();for(const f of fs){c.moveTo(f[1],f[2]);for(let i=3;i<f.length;i+=2)c.lineTo(f[i],f[i+1]);c.closePath()}};
const paint=(c,fs,p,lw)=>{                                 // 面を塗り、折り目を細く入れる
  trace(c,fs);c.fillStyle=p[0];c.fill();
  for(const f of fs){c.fillStyle=p[f[0]]||p[0];c.beginPath();c.moveTo(f[1],f[2]);for(let i=3;i<f.length;i+=2)c.lineTo(f[i],f[i+1]);c.fill()}
  if(lw){trace(c,fs);c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=lw;c.lineJoin='round';c.stroke()}};
const mulM=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];

/* ---------- 5. 虫 ---------- */
const BUGS=[
  {id:'goma',name:'ゴマダラカミキリ',hp:4,ch:3,range:1,width:1,regen:1,mult:1,note:'くせのない万能型',
    wing:'#1d1d26',head:'#1d1d26',leg:'#39465a',ant:['#1d1d26','#e3edf5'],al:1,cut:'#ffffff',
    deco(c){for(const[x,y,a,b]of[[2,-2.4,1.1,.9],[-.6,-5.4,1.7,1.2],[-4.4,-2.4,1.3,1],[-6.2,-6.2,1.6,1.1],[-9.4,-3.6,1.7,1.2],[-12,-6.4,1.1,.9],[-14,-2.8,1.4,1],[-16.6,-3.6,.9,.7]]){c.fillStyle='#fff';c.beginPath();c.ellipse(x,y,a,b,.3,0,TAU);c.fill()}}},
  {id:'ruri',name:'ルリボシカミキリ',hp:3,ch:5,range:.89,width:1,regen:1,mult:1,note:'手数が多い。距離は短め',un:'6枚目にたどりつく',ok:()=>META.wave>=6,
    wing:'#4fb0de',head:'#4fb0de',leg:'#3b8fbb',ant:['#17161a','#6cc4ea'],al:1.12,cut:'#a6e6ff',
    deco(c){for(const[x,y,a,b]of[[-1.2,-4.6,2.9,2.1],[-8,-4.6,3,2.4],[-14.4,-3.6,2,1.6]]){c.fillStyle='#c9eefa';c.beginPath();c.ellipse(x,y,a+.8,b+.8,0,0,TAU);c.fill();c.fillStyle='#17161a';c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill()}}},
  {id:'shiro',name:'シロスジカミキリ',hp:5,ch:2,range:1.08,width:1.45,regen:.9,mult:1,note:'タフで刃が太い。手数は少なめ',un:'一度に8枚切る',ok:()=>META.maxN>=8,
    wing:'#6f675a',head:'#6f675a',leg:'#5a5348',ant:['#57503f','#8b816d'],al:.95,cut:'#fff0b8',big:1.18,
    deco(c){for(const[x,y,a,b]of[[1,-3,1.6,.8],[-3.4,-5.4,2.2,.9],[-7.6,-2.6,2.4,.9],[-9.8,-6,1.9,.8],[-13.6,-3.8,2.2,.9]]){c.fillStyle='#f5e8b6';c.beginPath();c.ellipse(x,y,a,b,.08,0,TAU);c.fill()}}},
  {id:'tora',name:'トラフカミキリ',hp:2,ch:3,range:1.08,width:1,regen:1.6,mult:2,note:'得点2倍。そのかわり打たれ弱い',un:'くす玉を割る',ok:()=>META.kusu>=1,
    wing:'#f2b51d',head:'#8f3419',leg:'#8f3419',ant:['#8f3419','#8f3419'],al:.55,cut:'#ffd84a',
    deco(c){c.fillStyle='#17161a';for(const x of[1,-5.4,-11.4]){c.beginPath();c.moveTo(x,0);c.lineTo(x-3,0);c.lineTo(x-7,-9);c.lineTo(x-3.6,-9);c.fill()}}},
  {id:'beni',name:'ベニカミキリ',hp:3,ch:2,range:1,width:1,regen:1,mult:1,note:'文房具を2つ持って始まる',un:'通算1000枚切る',ok:()=>META.total>=1000,
    wing:'#dc3527',head:'#17161a',neck:'#dc3527',leg:'#17161a',ant:['#17161a','#17161a'],al:1.1,cut:'#ffb0a2',deco(){},
    neckDeco(c){for(const[x,y]of[[6.6,-3.2],[6.6,3.2],[9.6,-2.2],[9.6,2.2],[8,0]])dot(c,x,y,.9,INK)}},
  {id:'ooao',name:'オオアオカミキリ',hp:3,ch:3,range:1.05,width:1,regen:1.1,mult:1,guard:1,note:'3枚以上まとめて切ると、少しの間無敵',un:'ハードで8枚目に着く',ok:()=>(META.rec.hard?.w||0)>=8,
    wing:'#1d9464',head:'#1d9464',leg:'#27407c',ant:['#17161a','#27407c'],al:1.15,cut:'#9dffd2',
    deco(c){c.fillStyle='rgba(190,255,215,.5)';c.beginPath();c.ellipse(-6,-3.4,11,1.3,.05,0,TAU);c.fill();c.fillStyle='rgba(20,60,140,.28)';c.beginPath();c.ellipse(-8,-6.6,10,1.8,.06,0,TAU);c.fill()}},
  {id:'higenaga',name:'ヒゲナガカミキリ',hp:3,ch:3,range:1,width:1,regen:1,mult:1,sense:1,note:'触角が長く、ねらう時間がたっぷりある',un:'ボスラッシュで全勝する',ok:()=>!!META.rec.rush?.win,
    wing:'#34303b',head:'#26232c',leg:'#4a4554',ant:['#17161a','#a19ba9'],al:1.75,cut:'#e4d9ff',
    deco(c){for(const[x,y,a]of[[1,-3,.9],[-2,-6,.8],[-4,-2.4,.7],[-6.5,-4.8,1],[-9,-2.4,.7],[-10.5,-6.4,.8],[-13,-4,.9],[-15.6,-2.4,.6]]){c.fillStyle='#d9c79a';c.beginPath();c.ellipse(x,y,a*1.3,a*.8,.2,0,TAU);c.fill()}}},
  {id:'nokogiri',name:'ノコギリカミキリ',hp:3,ch:3,range:.96,width:1.1,regen:1,mult:1,echo:1,saw:1,note:'切った線が、あとからもう一度切れる',un:'エンドレスで12枚目に着く',ok:()=>(META.rec.endless?.w||0)>=12,
    wing:'#4a2f22',head:'#38231a',leg:'#38231a',ant:['#38231a','#5a3b2b'],al:.85,cut:'#ffcfae',big:1.1,
    deco(c){c.strokeStyle='rgba(255,220,190,.22)';c.lineWidth=.6;for(const y of[-2.4,-4.6,-6.8]){c.beginPath();c.moveTo(3,y);c.quadraticCurveTo(-8,y-.8,-17,y*.5);c.stroke()}}},
  {id:'miyama',name:'ミヤマカミキリ',hp:4,ch:3,range:1.04,width:1.1,regen:1,mult:1,pow:1,note:'一撃が重い。かぶとも一度で切れる',un:'ハードをクリアする',ok:()=>!!META.rec.hard?.win,
    wing:'#a9783f',head:'#6e4a25',leg:'#7d5529',ant:['#6e4a25','#a9783f'],al:1.3,cut:'#ffe3a6',big:1.14,
    deco(c){c.strokeStyle='rgba(70,40,10,.3)';c.lineWidth=.6;for(let i=0;i<7;i++){c.beginPath();c.moveTo(3-i*3.2,-1);c.lineTo(1-i*3.2,-8);c.stroke()}}},
  /* r=当たりの大きさ(ふつうは8) arm=着地した所で切る広さ glow=長くねらうと刃が太くなる sip=この枚数を切るごとに体力が1もどる mim=ほかの虫のまね fore=前あしの長さ mand=あごの大きさ sl=体の細さ */
  {id:'hotaru',name:'ホタルカミキリ',hp:3,ch:3,range:1,width:.9,regen:1,mult:1,glow:1.5,note:'長くねらうほど光って、刃が太くなる',un:'文房具を20種類見つける',ok:()=>Object.keys(META.tl).length>=20,
    wing:'#22355f',head:'#161d31',neck:'#d8402a',leg:'#1a2238',ant:['#161d31','#3a4f80'],al:1.02,cut:'#d9ff7a',sl:.9,
    deco(c){c.fillStyle='rgba(120,170,255,.28)';c.beginPath();c.ellipse(-5,-4.6,11,1.7,.04,0,TAU);c.fill();c.strokeStyle='rgba(8,12,24,.5)';c.lineWidth=.5;for(const y of[-2.2,-6.4]){c.beginPath();c.moveTo(4,y);c.lineTo(-16,y*.6);c.stroke()}}},
  {id:'kikusui',name:'キクスイカミキリ',hp:3,ch:3,range:.95,width:.95,regen:1.05,mult:1,sip:40,note:'紙を40枚切るごとに、体力が1つもどる',un:'通算3000枚切る',ok:()=>META.total>=3000,
    wing:'#49535f',head:'#1c2027',leg:'#dd7a2c',ant:['#1c2027','#2c333d'],al:1,cut:'#ffb27a',big:.92,sl:.92,
    deco(c){c.fillStyle='rgba(230,235,240,.16)';for(let i=0;i<26;i++){const x=3-(i*7.3)%21,y=-1.2-(i*3.7)%6.6;c.fillRect(x,y,1.3,.5)}},
    neckDeco(c){c.fillStyle='#e8402a';c.beginPath();c.ellipse(7.6,0,2.7,1.7,0,0,TAU);c.fill()}},
  {id:'keshi',name:'ケシカミキリ',hp:3,ch:5,range:.88,width:.78,regen:1.35,mult:1,r:4,note:'とても小さくて、敵や弾に当たりにくい。刃は細い',un:'一度もダメージを受けずに、4枚目のボスをたおす',ok:()=>!!META.clean,
    wing:'#a38c6c',head:'#6d5a43',leg:'#7a664c',ant:['#6d5a43','#c9b694'],al:1.25,cut:'#ffe9c4',big:.6,
    deco(c){c.fillStyle='#e9dcc0';c.beginPath();c.moveTo(-3,0);c.lineTo(-6.4,0);c.lineTo(-9.6,-9);c.lineTo(-5,-9);c.fill();c.fillStyle='rgba(60,42,24,.6)';for(const[x,y,a]of[[2,-3.4,1.1],[0,-6.4,.9],[-11.6,-3,1.2],[-13.6,-5.2,.9],[-15.6,-2,.9]]){c.beginPath();c.ellipse(x,y,a*1.2,a,0,0,TAU);c.fill()}}},
  {id:'tenaga',name:'テナガカミキリ',hp:3,ch:3,range:.94,width:1,regen:1,mult:1,arm:76,fore:1,note:'着地すると、長い前あしで、まわりの紙も切る',un:'レースで金メダルをとる',ok:()=>RIDS.some(i=>META.rec.race?.['t'+i]&&medalOf(i,META.rec.race['t'+i])[0]==='金'),
    wing:'#1f1c1a',head:'#1b1917',leg:'#24201d',ant:['#1b1917','#8a845c'],al:1.5,cut:'#ff9f8a',big:1.1,
    deco(c){for(const[col,l]of[['#c3be8c',[[4,-8.6,-1,-9,-4.6,-5.6,-1,-3.4],[-6.6,-9,-12,-7.6,-10.6,-4,-7,-5.2],[-14,-6,-18,-3,-14.4,-1,-12.2,-3.4]]],['#e5573f',[[4.6,-5.4,0,-2.8,-3.6,-.2,4.6,-.2],[-4.4,-4.8,-6,-1.6,-9.6,-.2,-5.6,-.2],[-5.4,-7.8,-6.4,-5.4,-9.4,-3.4,-7.6,-6.4],[-11.8,-6.4,-13.6,-4,-11.4,-1,-10,-3.2]]]]){c.fillStyle=col;for(const p of l){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<8;i+=2)c.lineTo(p[i],p[i+1]);c.fill()}}},
    neckDeco(c){c.fillStyle='#e5573f';for(const s of[-1,1]){c.beginPath();c.moveTo(5,s*1);c.lineTo(11,s*1.6);c.lineTo(9.4,s*4);c.lineTo(5.4,s*3.6);c.fill()}}},
  {id:'modoki',name:'カミキリモドキ',hp:3,ch:3,range:1,width:1,regen:1,mult:1,mim:1,note:'ほかの虫のまねをする。だれのまねかは、1枚進むごとに変わる',un:'標本を8種あつめる',ok:()=>BUGS.filter(b=>!b.mim&&found(b)).length>=8,
    wing:'#2f8f6e',head:'#e8922c',neck:'#e8922c',leg:'#c97a20',ant:['#5a3a1a','#5a3a1a'],al:.86,cut:'#bff5d8',sl:.8,
    deco(c){c.strokeStyle='rgba(8,50,40,.45)';c.lineWidth=.6;for(const y of[-2.4,-4.8,-7]){c.beginPath();c.moveTo(4,y);c.lineTo(-17,y*.55);c.stroke()}}},
  {id:'titan',name:'タイタンオオウスバカミキリ',sn:'タイタン',hp:5,ch:1,range:1.12,width:2.3,regen:1.3,mult:1,r:11.5,mand:1.7,note:'世界最大。刃がとても太い。からぶりすると、しばらく飛べない',un:'ウルトラハードで5枚目に着く',hint:'どこかの裏側に、大きな影がある',ok:()=>(META.rec.ultra?.w||0)>=5,
    wing:'#54301c',head:'#2f1a10',leg:'#2f1a10',ant:['#2f1a10','#4b2b19'],al:.82,cut:'#ffd9a0',big:1.5,
    deco(c){c.strokeStyle='rgba(255,205,150,.2)';c.lineWidth=.6;for(const y of[-1.8,-4,-6.2,-7.8]){c.beginPath();c.moveTo(4,y);c.quadraticCurveTo(-8,y-.6,-18,y*.4);c.stroke()}c.fillStyle='rgba(20,8,2,.35)';c.beginPath();c.moveTo(5,0);c.lineTo(5,-9);c.lineTo(1.4,-9);c.lineTo(3,0);c.fill()}},
];
const DAILY=d=>d>=20261226?BUGS:BUGS.slice(0,9);             // 日替わりで選ばれる虫。新しい虫は、26日の分から(遊んでいる途中の日のコースを変えない)
const bugOf=id=>BUGS.find(b=>b.id===id)||BUGS[0], found=b=>!b.ok||b.ok(), owned=b=>found(b)||keyOn(), myBug=()=>{const b=bugOf(META.bug);return owned(b)?b:BUGS[0]};      // found=本当に見つけた owned=使える myBug=いまの自分の虫(鍵が切れて使えなくなったら、はじめの虫)
const wingPath=c=>{c.beginPath();c.moveTo(5,0);c.lineTo(5,-6.6);c.bezierCurveTo(1,-9.2,-12,-8.8,-18.6,-2.4);c.quadraticCurveTo(-20,-.8,-19.6,0);c.closePath()};
const NECK=[0,4,-5.9,6.8,-6.6,8,-8.9,9.4,-6.2,12.4,-4.5,12.4,4.5,9.4,6.2,8,8.9,6.8,6.6,4,5.9];
/* 頭を +x に向けて描く。open=はね(0〜1) jaw=あご(0〜1) walk=足の動き */
function drawBug(c,b,{open=0,jaw=.35,walk=0,edge='#fff',cape=true}={}){
  const legs=(w,col)=>{for(const s of[-1,1])for(let i=0;i<3;i++){const x=[8,2,-5][i],d=[.95,-.1,-.85][i],k=sin(walk+i*2.1+s*1.3)*1.6;if(b.fore&&!i){line(c,[x,s*5,20+k,s*17.5,41+k*1.6,s*12.5,45+k*1.6,s*9.6],w*1.05,col);continue}line(c,[x,s*5,x+d*7+k,s*12.2,x+d*14+k*1.7,s*17.4],w,col)}};const sl=b.sl||1,md=b.mand||1;
  if(edge){legs(5,edge);c.strokeStyle=edge;c.lineWidth=4.4;c.lineJoin='round';
    for(const s of[-1,1]){c.save();c.scale(1,-s*sl);c.translate(5,-4);c.rotate(-open*.55);c.translate(-5,4);wingPath(c);c.stroke();c.restore()}
    trace(c,[NECK]);c.stroke();c.beginPath();c.ellipse(14.6,0,4.6,4.9,0,0,TAU);c.stroke()}
  legs(2.3,b.leg);
  if(open>.05){c.fillStyle='rgba(255,255,255,.62)';for(const s of[-1,1]){c.save();c.translate(3,s*5);c.rotate(s*(-PI+.95*open+.2));c.beginPath();c.ellipse(13,0,14,5.2,0,0,TAU);c.fill();c.restore()}
    c.fillStyle='#3a2a2a';c.beginPath();c.ellipse(-7,0,11,5.4,0,0,TAU);c.fill()}
  for(const s of[-1,1]){c.save();c.scale(1,-s*sl);c.translate(5,-4);c.rotate(-open*.55);c.translate(-5,4);
    wingPath(c);c.fillStyle=b.wing;c.fill();c.save();c.clip();b.deco(c);c.fillStyle='rgba(255,255,255,.16)';c.beginPath();c.ellipse(-5,-7.4,10,1.5,.05,0,TAU);c.fill();c.restore();
    c.strokeStyle='rgba(0,0,0,.42)';c.lineWidth=.7;c.beginPath();c.moveTo(5,-.1);c.lineTo(-19.4,-.1);c.stroke();c.restore()}
  trace(c,[NECK]);c.fillStyle=b.neck||b.head;c.fill();b.neckDeco?.(c);if(b.wear?.m&&cape)drawCape(c,CAPES[b.wear.m],capeRest(walk),1,edge);
  c.fillStyle='rgba(255,255,255,.14)';c.beginPath();c.ellipse(8,-3,3.4,1.2,0,0,TAU);c.fill();
  for(const s of[-1,1]){c.save();c.translate(17.6,s*1.9);c.rotate(s*(jaw*.75-.12));if(md>1)c.scale(md,md);c.fillStyle='#4a2a1c';c.beginPath();c.moveTo(-1,-s*1.2);c.quadraticCurveTo(3.4,s*1.6,5.4,-s*1.7);c.quadraticCurveTo(2.6,-s*.6,-1,s*1);c.fill();c.restore()}
  c.fillStyle=b.head;c.beginPath();c.ellipse(14.6,0,4.6,4.9,0,0,TAU);c.fill();
  for(const s of[-1,1]){dot(c,15.6,s*3.3,1.8,'#050507');dot(c,16.2,s*3.7,.6,'#fff')}
  if(b.wear)drawWear(c,b,edge);
}
const feelerRest=(b,s,sway=0)=>{const p=[13,s*3.4],n=8,L=6.6*b.al;let a=s*.55+sway*.1;for(let i=0;i<n;i++){a+=s*.1+sway*.05;p.push(p[p.length-2]+cos(a)*L,p[p.length-1]+sin(a)*L)}return p};
function drawFeeler(c,b,p,edge='#fff'){
  if(edge)line(c,p,4.2,edge);
  for(let i=0;i+3<p.length;i+=2)line(c,p.slice(i,i+4),i?1.9:2.4,b.ant[(i/2)%2]);
  if(b.saw)for(let i=2;i<p.length-2;i+=2){const x=p[i],y=p[i+1],a=atan2(y-p[i-1],x-p[i-2]);c.fillStyle=b.ant[0];c.beginPath();c.moveTo(x+cos(a)*2,y+sin(a)*2);c.lineTo(x+cos(a+2)*3.4,y+sin(a+2)*3.4);c.lineTo(x-cos(a)*2,y-sin(a)*2);c.fill()}
  if(b.id==='ruri')for(let i=2;i<p.length-2;i+=2)dot(c,p[i],p[i+1],1.7,INK);
}
const bugW=b=>max(b.fore?48:b.mand?34:30,b.wear?40:0), lookId=b=>b.look||b.id;      // 絵の大きさの半分・とっておく絵の名前(まねをしている時や、色ちがいは別の絵)
function bugPicture(cv,b,known=true){                       // 標本箱・結果用の絵
  const z=cv.width,c=cv.getContext('2d');c.clearRect(0,0,z,z);c.save();c.translate(z*.5,z*(b.wear?.h?.66:.6));c.rotate(-PI/2);c.scale(z/88,z/88);
  if(known){for(const s of[-1,1])drawFeeler(c,b,feelerRest(b,s),null);drawBug(c,b,{edge:null})}
  else{const g={...b,wing:'#b9b0a0',head:'#b9b0a0',neck:'#b9b0a0',leg:'#b9b0a0',ant:['#b9b0a0','#b9b0a0'],id:'?',deco(){},neckDeco:null};for(const s of[-1,1])drawFeeler(c,g,feelerRest(b,s),null);drawBug(c,g,{edge:null})}
  c.restore();
}

/* ---------- 6. マット ---------- */
const MATS=[
  {bg:'#17695a',ln:'#a5e0cb',hue:['#ee4b2b','#ffb81c','#ff8fb1','#5cc4f2','#b89cf0']},
  {bg:'#23458f',ln:'#adcafa',hue:['#ff5a3c','#ffc12e','#ff9fbd','#b7dc3c','#ffe9c2']},
  {bg:'#7a1f33',ln:'#f2b8b0',hue:['#ffc12e','#62c8f4','#b7dc3c','#ff9fbd','#c5adf5']},
];
const matOf=n=>opt('mat')?MATS[opt('mat')-1]:MATS[floor((max(1,n)-1)/4)%3];
function paintMat(c,w,h,s,ox,oy,m,W,H){                     // w,h=塗る大きさ s=倍率 ox,oy=マットの左上
  if(m.paint){c.save();c.fillStyle=m.bg;c.fillRect(0,0,w,h);m.paint(c,w,h,s,ox,oy,W,H);c.restore();if(!m.tile){c.save();frame_(c,s,ox,oy,W,H,m);shade(c,w,h);c.restore()}return}
  c.save();c.fillStyle=m.bg;c.fillRect(0,0,w,h);c.strokeStyle=c.fillStyle=m.ln;c.lineCap='butt';
  const v=(x,a,lw)=>{c.globalAlpha=a;c.lineWidth=lw;c.beginPath();c.moveTo(ox+x*s,oy);c.lineTo(ox+x*s,oy+H*s);c.stroke()}, z=(y,a,lw)=>{c.globalAlpha=a;c.lineWidth=lw;c.beginPath();c.moveTo(ox,oy+y*s);c.lineTo(ox+W*s,oy+y*s);c.stroke()};
  const u=max(.8,s*.7);
  for(let i=1;i*24<W;i++)v(i*24,i%5?.15:.36,i%5?u*.8:u);
  for(let i=1;i*24<H;i++)z(H-i*24,i%5?.15:.36,i%5?u*.8:u);
  c.globalAlpha=.2;c.lineWidth=u;c.save();c.beginPath();c.rect(ox,oy,W*s,H*s);c.clip();
  for(const a of[30,45,60]){const r=a*PI/180;c.beginPath();c.moveTo(ox,oy+H*s);c.lineTo(ox+cos(r)*3000*s,oy+H*s-sin(r)*3000*s);c.stroke()}
  for(const r of[72,144]){c.beginPath();c.arc(ox+W*s/2,oy+H*s/2,r*s,0,TAU);c.stroke()}
  c.restore();c.globalAlpha=.85;c.lineWidth=u*1.7;c.strokeRect(ox,oy,W*s,H*s);
  c.globalAlpha=.8;c.lineWidth=u;
  for(let i=0;i*4.8<=W;i++){const l=(i%25?i%5?3:5:8)*min(1,oy/20)*max(.7,s*.8);c.beginPath();c.moveTo(ox+i*4.8*s,oy);c.lineTo(ox+i*4.8*s,oy-l);c.stroke()}
  c.font=`700 ${max(9,8.5*s)}px "Zen Kaku Gothic New",sans-serif`;c.textAlign='left';c.textBaseline='alphabetic';
  for(let i=1;i*120<W;i++){c.globalAlpha=.7;c.fillText(i*5,ox+i*120*s+3,oy+H*s-4)}
  for(let i=1;i*120<H;i++)c.fillText(i*5,ox+4,oy+(H-i*120)*s-4);
  c.globalAlpha=1;const g=c.createLinearGradient(0,0,w*.8,h);g.addColorStop(0,'rgba(255,255,255,.13)');g.addColorStop(.5,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.2)');
  c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
}

/* ---------- 7. 文房具(強化) ---------- */
const svg=s=>`<svg viewBox="0 0 64 64" aria-hidden="true">${s}</svg>`;
const TOOLS={
  kaeba:{n:'替え刃',c:'#5cc4f2',max:3,d:['続けて切れる回数 +1'],
    ic:'<path d="M8 44 44 8h12v12L20 56H8z" fill="#dfe4ea"/><path d="M44 8h12v12z" fill="#fff"/><path d="M8 44 44 8h5L11 46z" fill="#fff"/><path d="m17 35 12 12M25 27l12 12M33 19l12 12" stroke="#7d8593" stroke-width="2.5"/>'},
  jougi:{n:'定規',c:'#b89cf0',max:3,d:['ひと切りの距離がのびる'],
    ic:'<path d="M6 42 42 6l16 16-36 36z" fill="#ffd25e"/><path d="M6 42 42 6l5 5-36 36z" fill="#fff0b8"/><path d="m15 33 5 5M21 27l8 8M27 21l5 5M33 15l8 8M39 9l5 5" stroke="#6d4a00" stroke-width="2.5"/>'},
  oogata:{n:'大型刃',c:'#ffb81c',max:3,d:['刃が太くなり、かすっただけでも切れる'],
    ic:'<g transform="rotate(-45 32 32)"><path d="M0 23h38v18H0z" fill="#d2371c"/><path d="M0 23h38v5H0z" fill="#ff7a5c"/><path d="M38 24h16l10 16H38z" fill="#e6ebf0"/><path d="m46 24 10 16" stroke="#7d8593" stroke-width="2.5"/><path d="M9 30h18v6H9z" fill="#17161a"/></g>'},
  carbon:{n:'カーボン紙',c:'#ff8fb1',max:3,d:['切り筋がとなりに1本写る','切り筋が両どなりに写る','切り筋が両どなりに2本ずつ写る'],
    ic:'<path d="M6 16h36v42H6z" fill="#2b3a67"/><path d="m12 50 22-18" stroke="#8fa4e0" stroke-width="3"/><path d="M20 6h38v42H20z" fill="#fffaf0"/><path d="m27 40 24-20" stroke="#17161a" stroke-width="3.5"/>'},
  compass:{n:'コンパス',c:'#b7dc3c',max:3,d:['止まった場所で、まわりを円く切る','円が大きくなる','円がもっと大きくなる'],
    ic:'<path d="M12 40a22 22 0 0 0 40 0" fill="none" stroke="#17161a" stroke-width="3" stroke-dasharray="6 4"/><path d="M32 10 15 56l5 1 15-40z" fill="#7d8593"/><path d="m32 10 17 46-5 1-15-40z" fill="#fff"/><circle cx="32" cy="11" r="7" fill="#d2371c"/>'},
  hasami:{n:'はさみ',c:'#5cc4f2',max:2,d:['少し遅れて、同じ線をもう一度切る','さらにもう一度切る'],
    ic:'<path d="m17 4 23 38-6 4L13 7z" fill="#c9ced6"/><path d="M47 4 24 42l6 4L51 7z" fill="#fff"/><circle cx="21" cy="50" r="8" fill="none" stroke="#d2371c" stroke-width="5.5"/><circle cx="43" cy="50" r="8" fill="none" stroke="#d2371c" stroke-width="5.5"/>'},
  gomu:{n:'輪ゴム',c:'#a5e0cb',max:3,d:['マットの端ではね返って、切り続ける','2回まではね返る','3回まではね返る'],
    ic:'<ellipse cx="32" cy="32" rx="24" ry="15" transform="rotate(-28 32 32)" fill="none" stroke="#a86a1a" stroke-width="6.5"/><ellipse cx="31" cy="31" rx="24" ry="15" transform="rotate(-28 32 32)" fill="none" stroke="#f0b04a" stroke-width="3.5"/>'},
  shitajiki:{n:'下じき',c:'#c5adf5',max:3,d:['切ると静電気が飛び、近くの紙も1枚切れる','静電気が2枚に飛ぶ','静電気が3枚に飛ぶ'],
    ic:'<path d="M8 6h40l8 8v44H8z" fill="#ff8fb1"/><path d="M48 6v8h8z" fill="#ffd0de"/><path d="M36 14 20 36h11l-5 16 18-24H33z" fill="#ffe14a" stroke="#17161a" stroke-width="2" stroke-linejoin="round"/>'},
  megane:{n:'虫めがね',c:'#ffb81c',max:3,d:['ねらった先の紙が日光で燃えだす','燃え広がりやすくなる','ねらった先を広く燃やす'],
    ic:'<path d="m38 38 18 18" stroke="#6b4326" stroke-width="9" stroke-linecap="round"/><circle cx="26" cy="26" r="18" fill="#d8f0fa" stroke="#17161a" stroke-width="5"/><path d="M26 38c-6 0-9-4-8-9 1 2 3 3 4 2 0-5 1-9 5-12 0 5 7 7 7 12 0 4-3 7-8 7z" fill="#f2641c"/>'},
  nori:{n:'のり',c:'#ff8fb1',max:3,d:['通ったあとがベタつき、紙の足が遅くなる','のりが長く残る','のりがもっと長く残る'],
    ic:'<path d="M18 28h28v30H18z" fill="#2f7fc4"/><path d="M18 28h28v7H18z" fill="#fffaf0"/><path d="M22 12h20v16H22z" fill="#fff"/><path d="m22 12 20-5v5z" fill="#e3e8ee"/><path d="M24 42h16v9H24z" fill="#ffd25e"/>'},
  hochi:{n:'ホチキス',c:'#b7dc3c',max:3,d:['切るたび、近くの紙2枚を2秒とめる','近くの紙4枚をとめる','近くの紙6枚をとめる'],
    ic:'<path d="M4 44h54v8H4z" fill="#7d8593"/><path d="M8 40 13 20h38l8 14-12 4z" fill="#2f7fc4"/><path d="m13 20 38 0 3 5H12z" fill="#7cc0f0"/><path d="M6 40h8v4H6z" fill="#17161a"/>'},
  punch:{n:'穴あけパンチ',c:'#ee6a4b',max:3,d:['飛び出した場所に穴をあけ、まわりを切る','穴が大きくなる','穴がもっと大きくなる'],
    ic:'<path d="M8 6h48v52H8z" fill="#fffaf0"/><circle cx="24" cy="22" r="8" fill="#17161a"/><circle cx="24" cy="44" r="8" fill="#17161a"/><circle cx="46" cy="18" r="4" fill="#ffb81c"/><circle cx="44" cy="34" r="4" fill="#5cc4f2"/><circle cx="47" cy="49" r="4" fill="#d2371c"/>'},
  bunchin:{n:'文鎮',c:'#ffe9c2',max:2,d:['着地の重みで、まわりの紙をはじき飛ばす','はじく範囲が広がる'],
    ic:'<path d="M6 36h52v12H6z" fill="#17161a"/><path d="m6 36 7-9h45v9z" fill="#4b4e5e"/><path d="M29 18h8v10h-8z" fill="#dd9212"/><circle cx="33" cy="17" r="7" fill="#ffc62b"/>'},
  kezuri:{n:'鉛筆けずり',c:'#5cc4f2',max:3,d:['切れる回数のもどりが速くなる'],
    ic:'<path d="M10 24h30v26H10z" fill="#d2371c"/><path d="m10 24 6-9h18l6 9z" fill="#ff7a5c"/><path d="M40 31h16l5 6-5 6H40z" fill="#ffc62b"/><path d="m56 31 5 6-5 6z" fill="#17161a"/><path d="M16 50c-6 2-6 8 0 9 7 0 6-6 12-7" fill="none" stroke="#f0d9a8" stroke-width="4"/>'},
  suna:{n:'砂時計',c:'#b89cf0',max:2,d:['ねらう間、時間がもっとゆっくり長く流れる'],
    ic:'<path d="M12 4h40v7H12zM12 53h40v7H12z" fill="#6b4326"/><path d="M17 11h30c0 13-11 15-11 21s11 8 11 21H17c0-13 11-15 11-21s-11-8-11-21z" fill="#e4f5fb"/><path d="M22 20h20c-2 6-7 8-10 12-3-4-8-6-10-12zM21 53c0-7 7-9 11-11 4 2 11 4 11 11z" fill="#ffb81c"/>'},
  marker:{n:'蛍光ペン',c:'#17695a',max:3,d:['得点 +25%。つなぎも切れにくくなる'],
    ic:'<path d="M6 54h40v7H6z" fill="#e6ff4a"/><g transform="rotate(38 34 30)"><path d="M25 0h18v34H25z" fill="#e6ff4a"/><path d="M25 0h6v34h-6z" fill="#f6ffb0"/><path d="M25 34h18l-4 9H29z" fill="#17161a"/><path d="M29 43h10v8l-10-4z" fill="#c3e01c"/></g>'},
  fusen:{n:'ふせん',c:'#ff8fb1',max:3,d:['ふせん付きの紙がまざる。切ると得点5倍で、回数も全回復','ふせん付きがふえる','ふせん付きがもっとふえる'],
    ic:'<path d="M8 8h40v40H8z" fill="#dd9212"/><path d="M15 15h42v28L43 57H15z" fill="#ffe14a"/><path d="M43 57V43h14z" fill="#e0b31c"/><path d="M23 27h24M23 35h16" stroke="#17161a" stroke-width="3"/>'},
  tape:{n:'修正テープ',c:'#a5e0cb',max:1,d:['力つきても一度だけ、なかったことにする'],
    ic:'<path d="M8 28a21 21 0 0 1 42 0v14l9 13H28C14 53 8 42 8 28z" fill="#ff9fbd"/><circle cx="29" cy="28" r="12" fill="#fffaf0"/><circle cx="29" cy="28" r="5" fill="#17161a"/><path d="M40 55h22v5H40z" fill="#fff"/>'},
  gabyo:{n:'画びょう',c:'#ffe9c2',max:3,d:['着地した場所に画びょうを置く。踏んだ紙が切れる','4個まで置いておける','6個まで置いておける'],
    ic:'<path d="M18 8h28v9H18z" fill="#d2371c"/><path d="M23 17h18l5 17H18z" fill="#ff7a5c"/><path d="M13 34h38v8H13z" fill="#d2371c"/><path d="M29 42h6l-3 19z" fill="#7d8593"/>'},
  ryomen:{n:'両面テープ',c:'#5cc4f2',max:3,d:['10枚切ると、紙くずの盾が付いて1回だけ身代わりになる。付けるほど次は遠くなる','8枚切ると付く。2つまで持てる','6枚切ると付く。3つまで持てる'],
    ic:'<path d="M30 52h30v8H30z" fill="#dd9212"/><path d="M34 44h26v8H34z" fill="#fff"/><circle cx="29" cy="32" r="24" fill="#dd9212"/><circle cx="29" cy="32" r="19" fill="#fffaf0"/><circle cx="29" cy="32" r="9" fill="#17161a"/>'},
  keshi:{n:'消しゴム',c:'#b7dc3c',max:2,d:['着地すると、まわりの弾と音の波を消す','消える範囲が広がる'],
    ic:'<g transform="rotate(-28 32 32)"><path d="M4 21h56v24H4z" fill="#fff"/><path d="M22 21h38v24H22z" fill="#2f7fc4"/><path d="M33 21h6v24h-6zM47 21h6v24h-6z" fill="#fff"/><path d="M4 38h56v7H4z" fill="#17161a" opacity=".16"/></g>'},
  hanko:{n:'はんこ',c:'#ffe9c2',max:3,d:['つなぎが8になるたび、大きなはんこを押してまわりを切る','つなぎ6ごとに押せる','つなぎ4ごとに押せる'],
    ic:'<path d="M23 4h18v24H23z" fill="#d2371c"/><path d="M23 4h8v24h-8z" fill="#ff7a5c"/><path d="M13 27h38v11H13z" fill="#8f2413"/><circle cx="32" cy="50" r="11" fill="none" stroke="#d2371c" stroke-width="3.6"/><path d="M27 47h10M27 53h10M32 44v12" stroke="#d2371c" stroke-width="2.4"/>'},
  jishaku:{n:'マグネット',c:'#5cc4f2',max:3,d:['ねらっている間、近くの紙が線へ引きよせられる','引きよせる範囲が広がる','もっと広く、強く引きよせる'],
    ic:'<path d="M9 8h16v26a7 7 0 0 0 14 0V8h16v26a23 23 0 0 1-46 0z" fill="#d2371c"/><path d="M9 34V19h7v15a16 16 0 0 0 16 16v7A23 23 0 0 1 9 34z" fill="#ff7a5c"/><path d="M9 8h16v11H9zM39 8h16v11H39z" fill="#fff"/><path d="M9 14h16v5H9zM39 14h16v5H39z" fill="#c9ced6"/>'},
  ito:{n:'たこ糸',c:'#b89cf0',max:3,d:['通った線に糸が張られ、ふれた紙が切れる','1本の糸で2枚まで切れる','1本の糸で3枚まで切れる'],
    ic:'<path d="M12 7h40v9H12zM12 48h40v9H12z" fill="#a86a1a"/><path d="M12 7h40v4H12zM12 48h40v4H12z" fill="#d99a4a"/><path d="M17 16h30v32H17z" fill="#fffaf0"/><path d="m17 21 30 4M17 28l30 4M17 35l30 4M17 42l30 4" stroke="#d2371c" stroke-width="2.6"/><path d="M47 43c9 1 12 8 7 18" fill="none" stroke="#d2371c" stroke-width="2.6"/>'},
  sen:{n:'千枚通し',c:'#ffc12e',max:2,d:['重なった紙や、かぶと・段ボールを、1回で2枚分切る。ボスへの威力も +1','1回で3枚分切る。ボスへの威力は +2'],
    ic:'<g transform="rotate(45 32 32)"><path d="M25-6h14v32H25z" fill="#a86a1a"/><path d="M25-6h6v32h-6z" fill="#e0a85a"/><path d="M27 26h10v7H27z" fill="#fff0a6"/><path d="M29.500 33h5L32 72z" fill="#fff"/><path d="M32 33h2.500L32 72z" fill="#9aa3b2"/></g>'},
  knife:{n:'ペーパーナイフ',c:'#a5e0cb',max:3,d:['12枚に1枚くらい「会心」が出て、威力も得点も3倍','会心が6枚に1枚くらいに','会心が4枚に1枚くらいに'],
    ic:'<g transform="rotate(-45 32 32)"><path d="M-6 26h24v12H-6z" fill="#8f2413"/><path d="M-6 26h24v5H-6z" fill="#d2371c"/><path d="M18 25h36c9 0 14 7 14 7s-5 7-14 7H18z" fill="#dfe4ea"/><path d="M18 25h36c9 0 14 7 14 7H18z" fill="#fff"/></g>'},
  /* ここからレア。ボスを倒した後は必ず1枚まざり、それ以外の時はめったに出ない */
  lami:{n:'ラミネート',rare:1,max:1,d:['着地してから約1秒、無敵になる'],
    ic:'<rect x="4" y="10" width="56" height="44" rx="7" fill="#bfe6f7"/><path d="M12 18h40v28H12z" fill="#fffaf0"/><path d="m16 42 10-15 8 10 5-6 9 11z" fill="#17695a"/><circle cx="41" cy="25" r="4" fill="#d2371c"/><path d="M42 10h10L30 54H20z" fill="#fff" opacity=".8"/>'},
  laser:{n:'レーザーカッター',rare:1,max:1,d:['切り終わりの先へ、マットの端までレーザーが走る'],
    ic:'<path d="M14 4h36v20H14z" fill="#3a4150"/><path d="M14 4h36v7H14z" fill="#7d8593"/><path d="M24 24h16l-8 10z" fill="#c9ced6"/><path d="M32 33v22" stroke="#ff2d2d" stroke-width="5"/><path d="M32 33v22" stroke="#fff" stroke-width="1.8"/><path d="M4 55h56v5H4z" fill="#17161a"/><path d="m32 45 9 9M32 45l-9 9M32 54l14-6M32 54l-14-6" stroke="#ffb81c" stroke-width="2.4"/>'},
  kaza:{n:'かざぐるま',rare:1,max:1,d:['2つの風車がまわりを回り、ふれた紙を切る'],
    ic:'<path d="M32 28v36" stroke="#a86a1a" stroke-width="4"/>'+[['#d2371c','#ff7a5c'],['#ffb81c','#ffe58a'],['#2f7fc4','#8fd0f5'],['#17695a','#7cc7a5']].map((c,i)=>`<g transform="rotate(${i*90} 32 28)"><path d="M32 28V4h20z" fill="${c[0]}"/><path d="M32 28 52 4v12z" fill="${c[1]}"/></g>`).join('')+'<circle cx="32" cy="28" r="4" fill="#17161a"/>'},
  shred:{n:'シュレッダー',rare:1,max:1,d:['一度に4枚切ると、刃の列が通りぬけて、マットの紙を全部切る。次に使えるのは8秒後'],
    ic:'<path d="M19 2h26v22H19z" fill="#fffaf0"/><path d="M24 8h16M24 14h11" stroke="#9aa3b2" stroke-width="2.6"/><path d="M5 20h54v18H5z" fill="#3a4150"/><path d="M5 20h54v6H5z" fill="#7d8593"/><path d="M13 27h38v4H13z" fill="#17161a"/><path d="M12 38h5v21h-5zM21 38h5v17h-5zM30 38h5v23h-5zM39 38h5v16h-5zM48 38h5v20h-5z" fill="#fffaf0"/>'},
  trace:{n:'トレーシングペーパー',rare:1,max:1,d:['切るたび、マットのちょうど反対側にも同じ線が走る'],
    ic:'<path d="M27 10v44L5 46V22z" fill="#d2371c"/><path d="M27 10v44l-8-3V13z" fill="#ff7a5c"/><path d="M37 10v44l22-8V22z" fill="#d2371c" opacity=".42"/><path d="M32 2v60" stroke="#17161a" stroke-width="2.6" stroke-dasharray="5 4"/>'},
  dansai:{n:'断裁機',rare:1,max:1,d:['何枚重なっていても、かぶとも段ボールも、一度で切り落とす'],
    ic:'<path d="M5 50h54v9H5z" fill="#7d8593"/><path d="M10 41h38v9H10z" fill="#fffaf0"/><path d="M10 44h38M10 47h38" stroke="#c9bd9f" stroke-width="1.4"/><path d="M8 18h6v32H8zM50 18h6v32h-6z" fill="#2b3a67"/><path d="M8 14h48v9H8z" fill="#3f5491"/><path d="M14 23h36v9L14 38z" fill="#e6ebf0"/><path d="m14 38 36-6v3L14 41z" fill="#fff"/><path d="M52 16 61 3" stroke="#17161a" stroke-width="5" stroke-linecap="round"/><circle cx="61" cy="4" r="3" fill="#d2371c"/>'},
  aka:{n:'赤鉛筆',rare:1,max:1,d:['体力が残り1の間、得点3倍・威力 +1'],
    ic:'<g transform="rotate(45 32 32)"><path d="M24-8h16v48H24z" fill="#d2371c"/><path d="M24-8h6v48h-6z" fill="#ff7a5c"/><path d="M24 40h16l-8 20z" fill="#ffe0b8"/><path d="m28.800 52 3.200 8 3.200-8z" fill="#8f2413"/></g>'},
  fuku:{n:'福袋',rare:1,max:99,d:['文房具が2つ入っている。中身は開けてのお楽しみ'],
    ic:'<path d="M12 20h40l6 40H6z" fill="#d2371c"/><path d="M12 20h20v40H6z" fill="#ee4b2b"/><path d="M21 20c0-19 22-19 22 0" fill="none" stroke="#17161a" stroke-width="4"/><circle cx="32" cy="41" r="13" fill="#fffaf0"/><path d="M32 32v18M24 38h16M26 45h12" stroke="#d2371c" stroke-width="3.4"/>'},
  happa:{n:'葉っぱ',c:'#ffe9c2',max:99,d:['体力を1つ回復。満タンなら上限が1つふえる'],
    ic:'<path d="M56 8C24 6 6 24 10 54c30 2 48-16 46-46z" fill="#4f9e3a"/><path d="M56 8C24 6 6 24 10 54z" fill="#7cc75a"/><path d="M8 58 46 18M22 42l-3-14M30 34l-2-13M24 41l14 3M32 33l14 2" stroke="#fffaf0" stroke-width="2.6" fill="none"/>'},
};
for(const t of Object.values(TOOLS))t.ic=svg(t.ic);
const RARES=Object.keys(TOOLS).filter(k=>TOOLS[k].rare), COMMON=Object.keys(TOOLS).filter(k=>!TOOLS[k].rare);
const LEAF=on=>`<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M56 8C24 6 6 24 10 54c30 2 48-16 46-46z" fill="${on?'#b7dc3c':'rgba(0,0,0,.35)'}"/>${on?'<path d="M10 54 46 18" stroke="#3d6e1c" stroke-width="4"/>':''}</svg>`;
