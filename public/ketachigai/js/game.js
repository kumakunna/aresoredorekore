/* ケタちがい ── ゲーム本体
   座標は「紙面の中」(0..360, 0..600) が基準。画面への拡大は view が受け持つ。 */

const RULE = {
  time:45, extendGoal:10, extendMore:5,    /* 秒 */
  cutR:8.5, tapR:17, feverR:50,            /* 刃の届く広さ */
  feverSec:4.2, feverPen:3.2,
  penFrom:11, penBonus:9, cleanBonus:20, couponBonus:10, streakMax:6, rushSec:10,
  looseSec:4.6, pickR:40, maxLoss:.35      /* 1回で落とすのは多くても35% */
};
const PX=6, PY=68, STAGE_W=372, STAGE_H=674;

/* ---------- 記録 ---------- */
const Save = {
  key:'ketachigai.v1', d:{best:0,runs:0,words:{},skin:'classic',mute:false,buzz:true,seen:{}},
  load(){ try{ const j=JSON.parse(localStorage.getItem(this.key)||'null'); if(j&&typeof j==='object') Object.assign(this.d,j); }catch(e){} if(!SKINS[this.d.skin]) this.d.skin='classic'; },
  put(){ try{ localStorage.setItem(this.key,JSON.stringify(this.d)); }catch(e){} },
  get found(){ return Object.keys(this.d.words).length; }
};
const REDUCED = window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 画面 ---------- */
const cvs=document.getElementById('game'), ctx=cvs.getContext('2d',{alpha:false});
const view={s:1,ox:0,oy:0,dpr:1,W:0,H:0,mat:null};
function layout(){
  const W=innerWidth,H=innerHeight; if(!W||!H) return; view.W=W; view.H=H; view.dpr=Math.min(devicePixelRatio||1,W*H>900000?2:3,view.cap||9);
  view.s=Math.min(W/STAGE_W,H/(STAGE_H+2)); view.ox=(W-STAGE_W*view.s)/2; const spare=H-STAGE_H*view.s; view.oy=Math.min(spare/2,spare*.36);
  cvs.width=Math.round(W*view.dpr); cvs.height=Math.round(H*view.dpr); cvs.style.width=W+'px'; cvs.style.height=H+'px';
  view.mat=makeCanvas(cvs.width,cvs.height); paintMat(view.mat,view.s*view.dpr,(view.ox/view.s)+PX,(view.oy/view.s)+PY);
  document.documentElement.style.setProperty('--s',view.s); document.documentElement.style.setProperty('--ox',view.ox+'px'); document.documentElement.style.setProperty('--oy',view.oy+'px');
  document.body.classList.toggle('wide',view.ox>232&&H>=600); document.body.classList.toggle('side',view.ox>150&&view.s<.85);
}
const sheetScale=()=>clamp(view.s*view.dpr,1.6,3.1);

/* ---------- 切れ端の絵（1枚の大きな絵にまとめて置く） ---------- */
const Atlas={ cv:null,c:null,k:3,cw:28,ch:30,cols:24,rows:20,gen:[],next:0,base:0,
  init(){ this.k=clamp(sheetScale(),2,3); this.cv=makeCanvas(this.cw*this.k*this.cols,this.ch*this.k*this.rows); this.c=this.cv.getContext('2d'); this.gen=new Array(this.cols*this.rows).fill(0); this.next=0;
    const st=[['dela',C.ink,C.paperHi],['go',C.ink,C.white],['min',C.ink,C.paper],['dela',C.white,C.red]]; for(let v=0;v<4;v++) for(let d=0;d<10;d++) this.paint(v*10+d,String(d),{font:st[v][0],color:st[v][1],bg:st[v][2]}); this.base=40; this.next=40; },
  paint(i,ch,o){ const c=this.c,k=this.k,x=(i%this.cols)*this.cw,y=Math.floor(i/this.cols)*this.ch,R=Math.random; c.setTransform(k,0,0,k,0,0); c.clearRect(x,y,this.cw,this.ch); c.save(); c.beginPath(); c.rect(x,y,this.cw,this.ch); c.clip(); c.translate(x+this.cw/2-1,y+this.ch/2-1);
    const j=()=>(R()-.5)*2.2, p=[[-10+j(),-11.4+j()],[10+j(),-11.4+j()],[10+j(),11.4+j()],[-10+j(),11.4+j()]]; const path=(dx,dy)=>{ c.beginPath(); p.forEach((q,n)=>n?c.lineTo(q[0]+dx,q[1]+dy):c.moveTo(q[0]+dx,q[1]+dy)); c.closePath(); };
    path(1.8,2.2); c.fillStyle='rgba(16,18,14,.42)'; c.fill(); path(0,0); c.fillStyle=o.bg||C.paper; c.fill(); c.save(); c.clip();
    if((o.bg||C.paper)===C.paper){ c.fillStyle='rgba(60,58,52,.26)'; for(let n=0;n<3;n++) c.fillRect(-11+n*9+R()*2,R()<.5?-12:9.6,5.4,1.7); } /* となりの活字の切れはし */
    let f=o.font||'go'; if(f==='body') f='min'; const s=isArabic(ch)?19.5:17; c.font=s+'px '+FACE[f]; c.textAlign='center'; c.textBaseline='alphabetic'; const w=glyphAdv(f,ch)*s; c.scale(Math.min(1.12,16.6/w),1); const dy=s*glyphDy(f,isArabic(ch)?ch:'国');
    if(o.stroke){ const [col]=o.stroke[0]; c.lineJoin='round'; c.strokeStyle=col; c.lineWidth=4; c.strokeText(ch,0,dy); } c.fillStyle=o.color&&o.color!==C.body?o.color:C.ink; c.fillText(ch,0,dy); c.restore();
    path(0,0); c.strokeStyle='rgba(20,20,16,.42)'; c.lineWidth=.7; c.stroke(); c.restore(); },
  make(ch,o){ const i=this.next; this.next++; if(this.next>=this.cols*this.rows) this.next=this.base; this.gen[i]++; this.paint(i,ch,o); return i; },
  draw(c,i,x,y,rot,s){ const k=this.k,cw=this.cw,ch=this.ch; c.save(); c.translate(x,y); if(rot) c.rotate(rot); if(s!==1) c.scale(s,s); c.drawImage(this.cv,(i%this.cols)*cw*k,Math.floor(i/this.cols)*ch*k,cw*k,ch*k,-cw/2+1,-ch/2+1,cw,ch); c.restore(); }
};

/* ---------- 状態 ---------- */
const NODES=84;
const G={ state:'boot',sheet:null,next:null,page:0,issue:1,t:0,left:RULE.time,running:false,
  dv:[],dc:[],dg:[],shown:0,rank:-1,maxRank:-1,rankWait:0,
  px:180,py:300,sx:180,sy:330,lx:180,ly:300,down:false,hover:false,lift:0,snap:0,open:.5,tilt:0,vx:0,size:1,
  rope:Array.from({length:NODES},()=>({x:180,y:360,ox:180,oy:360})),
  path:[],fly:[],pay:[],payT:0,pens:[],penT:0,loose:[],bits:[],tags:[],finds:[],stamps:[],notes:[],out:[],enter:0,ear:0,earHold:0,
  streak:{v:'',n:0},reach:0,sinceCut:9,fever:0,jack:null,lastJack:-9,stop:0,slow:1,
  jx:0,jy:0,jr:0,jvx:0,jvy:0,jvr:0,jolt:0,sealPop:0,hot:0,
  stat:null,order:[],used:null,endT:0,result:null,resT:0,clock:0,demo:false,real:0,lesson:0,idle:0 };
const count=()=>G.dv.length;
const pan=x=>clamp((x-180)/220,-.8,.8);

/* ---------- 面を用意する ---------- */
function makePageCtx(no,used,issue){ return {no,issue,used,
  take(R){ let a=ARTICLE_POOL.filter(k=>!used.has(k)); if(!a.length){ used.clear(); a=ARTICLE_POOL; } /* 大きな単位が入った記事は少しだけ出にくくする */ const w=a.map(k=>['kyoku','senzai','wasuremono','mizo'].includes(k)?.45:['shogatsu','kouetsu','janken'].includes(k)?.7:1); let r=R()*w.reduce((x,y)=>x+y); let i=0; while((r-=w[i])>0&&i<a.length-1) i++; used.add(a[i]); return a[i]; },
  takeOf(R,L){ const a=L.filter(k=>!used.has(k)); if(!a.length) return this.take(R); const v=a[Math.floor(R()*a.length)]; used.add(v); return v; }}; }
function planOrder(){
  const R=Math.random, first=Save.d.runs<3; let o=[first||R()<.6?'flyer':'poster','news','stock',...shuffle(PAGE_ORDER,R)]; if(!first) o=[o[0],...shuffle(o.slice(1,5),R),...o.slice(5)];
  if(R()<.25) o.splice(4+Math.floor(R()*4),0,'correct'); return o;
}
function buildSheet(no,run=G){
  const {order,used,issue}=run; if(no>order.length) order.push(...shuffle(PAGE_ORDER,Math.random)); const kind=order[no-1], sh=new Sheet(sheetScale(),Math.floor(Math.random()*1e9)); sh.name=kind; const pg=makePageCtx(no,used,issue); if(kind==='news'&&!used.has('tokyo')&&no<=4){ pg.main='tokyo'; used.add('tokyo'); }
  sh.add(()=>header(sh,pg)); PAGES[kind](sh,pg);
  sh.add(()=>{ sh.food=sh.food.filter(f=>f.x+(PAGE_H-f.y)>EAR+13&&f.x>2&&f.x<PAGE_W-2&&f.y>2&&f.y<PAGE_H-2);
    for(const x of [TIMER.dx1,TIMER.dx2]) sh.addFood({ch:'0',kind:'t',val:'0',x,y:TIMER.dy,w:12.4,h:16,font:'dela',color:C.white,bg:C.ink,ten:x===TIMER.dx1});
    sh.finish(G.sheet&&G.sheet.cv); sh.total=remain(sh); });
  return sh;
}
/* 次の回の1面を、待ち時間のうちに組んでおく */
function prepareRun(){ const run={order:planOrder(),used:new Set(),issue:Save.d.runs+1}; run.sheet=buildSheet(1,run); run.scale=sheetScale(); G.pre=run; }
const remain=sh=>{ let n=0; for(const f of sh.food) if(!f.cut&&f.kind!=='t'&&f.kind!=='x') n++; return n; };

/* タイトルを見ているあいだに、重い網点写真を先に焼いておく */
const Warm={list:null,t:0,
  run(real){ if(!this.list){ const a=[]; for(const k in ART){ if(k==='culprit') continue; a.push([k,142,100],[k,118,82]); } a.push(['train',132,106],['apology',180,104],['batter',176,124],['portrait',112*.40,146*.36],['cat',112*.48,146*.44,{cell:1.9}],['portrait',40,42,{cell:1.7}],['portrait',88,112,{cell:2.4}]); this.list=a; } this.t-=real; if(this.t>0||!this.list.length) return; this.t=.09; const [k,w,h,o]=this.list.shift(); halftoned(k,w,h,sheetScale(),o||{}); } };

/* ---------- 進行 ---------- */
function toTitle(){
  G.state='title'; G.running=false; G.issue=Save.d.runs+1; G.used=new Set(); resetRun(); const sh=new Sheet(sheetScale(),42); sh.name='front'; PAGES.front(sh,{issue:G.issue}); sh.add(()=>sh.finish(null)); sh.work(1e9); sh.total=0; G.sheet=sh; G.enter=0; G.shown=Save.d.best; G.px=G.lx=296; G.py=G.ly=548; G.sx=296; G.sy=548; setRope(296,580); prepareRun(); UI.show('title');
}
function resetRun(){
  Object.assign(G,{t:0,left:RULE.time,dv:[],dc:[],dg:[],shown:0,rank:-1,maxRank:-1,rankWait:0,path:[],fly:[],pay:[],payT:0,pens:[],penT:RULE.penFrom,loose:[],bits:[],tags:[],finds:[],stamps:[],notes:[],out:[],ear:0,earHold:0,lastHit:-9,streak:{v:'',n:0},reach:0,sinceCut:9,fever:0,jack:null,lastJack:-9,stop:0,slow:1,size:1,endT:0,result:null,clock:0,hot:0,lesson:0,idle:0});
  G.stat={pages:0,pens:0,found:0,zoro:0,lost:0,holes:0,word:null,sec:RULE.time,ext:0}; Sound.resetMusic(); Sound.tempo(1);
}
/* lesson：練習の1枚から始める（「遊び方」の中のボタン） */
function startRun(cell,lesson){
  if(!G.pre||G.pre.scale!==sheetScale()) prepareRun(); const pre=G.pre; G.pre=null; Save.d.runs++; Save.put(); G.issue=Save.d.runs; G.used=pre.used; G.order=pre.order; resetRun(); G.page=0; G.next=pre.sheet; if(cell===undefined) cell=Atlas.make('1',{font:'dela',color:C.red,bg:C.white});
  pushDigit('1',cell); G.shown=1; G.state='play'; G.running=false; UI.show('play'); Sound.press(.35); if(window.BoxCount) BoxCount.start();
  if(lesson||(!Save.d.seen.lesson&&!Save.d.seen.ear)){ startLesson(); return; }
  turnPage(true); if(!Save.d.seen.scrub) note(G.mouse?['押したまま動かすと','なぞった数字が切れる']:['数字をなぞって','ぜんぶ切る'],G.mouse?120:104,112,{rot:-.05,id:'scrub',ttl:9});
}
function turnPage(first){
  const old=G.sheet; if(old) G.out.push({cv:old.cv,t:0,a:Math.random()<.5?-1:1}); if(!G.next) G.next=buildSheet(G.page+1); G.next.work(1e9); G.sheet=G.next; G.page++; if(!first) G.stat.pages++; else G.stat.pages=1; G.next=null; G.enter=.26; G.earHold=0; G.ear=0; G.streak={v:'',n:0}; G.path.length=0; for(const p of G.pens) if(p.st==='warn') p.st='gone';
  Sound.flip(); prepNext();
}
function prepNext(){ G.prepAt=.35; }

/* ---------- 練習の1枚 ----------
   角を自分で切ったことがない人だけ。時計は動かさない。「なぞって切る」「角を切る」の2つができたら、本番の1面へ */
function startLesson(){
  const real=G.next, sh=new Sheet(sheetScale(),7); sh.name='lesson'; PAGES.lesson(sh); sh.add(()=>{ sh.finish(null); sh.total=remain(sh); }); G.next=sh; turnPage(true); G.page=0; G.next=real; G.prepAt=undefined; G.lesson=1; G.idle=0;
}
function lessonUpdate(){
  const n=count(); while(RANKS[G.rank+1]&&n>=RANKS[G.rank+1].n){ G.maxRank=++G.rank; G.sealPop=1; }
  if(G.lesson===1&&remain(G.sheet)===0){ G.lesson=2; G.idle=0; G.stamps.push({k:'済',x:LESSON.seal[0],y:LESSON.seal[1],sz:66,rot:.16,t:0,big:true,sh:G.sheet}); Sound.rank(1,true); buzz(22); kick(0,90,.3); } }
function endLesson(){
  G.lesson=0; Object.assign(Save.d.seen,{lesson:1,ear:1,scrub:1}); Save.put(); turnPage(true); tag('ここから本番',180,196,{size:34,bg:C.red,color:C.white,line:C.white,dur:1.5}); tag('締切まで45秒',180,244,{size:19,dur:1.5});
}

/* ---------- 数の列 ---------- */
const ropeLen=n=>15.5*n/(1+n/66);
function setRope(x,y){ G.rope.forEach((p,i)=>{ p.x=p.ox=x; p.y=p.oy=y+i*.2; }); }
function pushDigit(v,cell){ G.dv.push(v); G.dc.push(cell); G.dg.push(Atlas.gen[cell]||0); }
function digitCell(i){ const c=G.dc[i]; if(c>=Atlas.base&&Atlas.gen[c]!==G.dg[i]) return (i*7%4)*10+(+G.dv[i]); return c; }
function ropeAt(u){ const f=clamp(u,0,1)*(NODES-1), i=Math.min(NODES-2,Math.floor(f)), k=f-i, a=G.rope[i], b=G.rope[i+1]; return [a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k]; }
function segU(i,n){ return n<2?.1:(i+.6)/n; }
function attach(v,cell){
  pushDigit(v,cell); G.sealPop=Math.max(G.sealPop,.25); Sound.step(1); }

/* 切れ端を列のうしろへ飛ばす */
function launch(v,cell,x,y,o={}){ if(G.fly.length>90){ attach(v,cell); return; } G.fly.push({v,cell,x,y,x0:x,y0:y,t:0,d:o.d||.20+Math.random()*.06,r:Math.random()*.5-.25,sp:(Math.random()-.5)*9,arc:o.arc===undefined?18+Math.random()*24:o.arc}); }
/* 0や同じ数字がまとめて出てくる「払い出し」 */
const rush=()=>G.state==='play'&&G.running&&G.left<=RULE.rushSec; /* 締切直前は、切った桁がぜんぶ2倍 */
function payout(v,n,x,y,st){ if(rush()) n*=2; for(let i=0;i<n;i++) G.pay.push({v,x,y,st}); }

/* ---------- 切る ---------- */
function gainWord(f){
  if(!f.word||!WORDS.includes(f.word)) return false; G.stat.found++; const z=f.val.length; if(f.kind==='u'&&(!G.stat.word||z>G.stat.word[1])) G.stat.word=[f.word,z]; if(Save.d.words[f.word]) return false; Save.d.words[f.word]=1; Save.put(); return true; }
function cutFood(f){
  if(f.cut) return; f.cut=true; const sh=G.sheet, x=f.x, y=f.y;
  if(f.kind==='t'){ const s=Math.ceil(G.left), t=Math.floor(s/10), v=f.ten?t:s%10; if(f.ten&&!t){ f.cut=false; return; } f.val=f.ch=String(v); if(!Save.d.seen.timer){ Save.d.seen.timer=1; tag('時間を切った',x-60,y+30,{size:15}); } }
  sh.punch(f); G.stat.holes+=f.parts?f.parts.length:1; G.snap=1; G.sinceCut=0; const big=G.fever>0||Math.max(f.w,f.h)>44; Sound.cut(pan(x),big); buzz(big?11:7);
  const area=Math.min(3,Math.max(f.w,f.h)/18); bits(x,y,f.kind==='d'?2+area:4,f.bg); if(big&&G.fever<=0) kick((Math.random()-.5)*60,30,(Math.random()-.5)*.25);
  if(G.state==='title'){ if(f.kind==='x') return; if(f.val.length===1){ launch(f.val,Atlas.make(f.val,f),x,y); } else payout('0',Math.min(48,f.val.length),x,y,f); return; }
  if(!G.running&&!G.lesson){ G.running=true; Sound.press(.6); }
  if(f.kind==='x'){ startFever(RULE.feverSec,x,y); return; }
  const isNew=gainWord(f);
  if(f.kind==='d'||f.kind==='k'||f.kind==='t'){
    const v=f.val, cell=Atlas.make(f.ch,f); launch(v,cell,x,y); if(rush()) launch(v,cell,x+9,y-7,{d:.27}); if(isNew) find(f.word,1);
    if(f.kind==='t'){ return; }
    const s=G.streak; if(s.v===v&&v!=='0'){ s.n++; if(s.n>=3) zorome(+v,s.n,x,y,f); else if(s.n===2){ G.reach=0; } } else G.streak={v,n:1};
  } else {
    G.streak={v:'',n:0}; const z=f.val.length; if(z>=8) jackpot(f,z,isNew); else { payout('0',z,x,y,f); if(isNew) find(f.word,z); else if(z>=4) tag(`${f.ch} 0が${z}個`,x,y-20,{size:14}); }
  }
}
function zorome(d,n,x,y,f){
  const k=Math.min(RULE.streakMax,n-2), b=d*k*(rush()?2:1); G.stat.zoro=Math.max(G.stat.zoro,n); payout(String(d),d*k,x,y,f); G.stop=Math.max(G.stop,G.fever>0?0:.045); kick(0,46,(Math.random()-.5)*.5); Sound.zoro(n); tag(`${String(d).repeat(Math.min(6,n))} +${b}桁`,x,y-30,{size:17+Math.min(9,n*1.4),color:C.yellow,line:C.yellow,dur:1.0}); bits(x,y,12,C.yellow);
  if(!Save.d.seen.zoro){ Save.d.seen.zoro=1; note(['同じ数字を続けて切ると','その数だけ桁が増える'],180,120,{ttl:4.2,rot:-.03}); }
}
/* 京・正・載・極など。0が大量に出てくる */
function jackpot(f,z,isNew){
  const quick=G.t-G.lastJack<2.6||G.fever>0, x=f.x, y=f.y; G.lastJack=G.t;
  if(quick){ payout('0',z,x,y,f); G.stop=Math.max(G.stop,.05); Sound.jackpot(Math.min(z,20)); kick((Math.random()-.5)*80,90,(Math.random()-.5)*.8); tag(`${f.ch} 0が${z}個`,x,y-26,{size:18,bg:C.red,dur:1.1}); bits(x,y,20,C.red); }
  else { G.jack={f,z,t:0,x,y,isNew}; Sound.suck(); }
}
function burst(){ const j=G.jack; buzz([40,30,70]); payout('0',j.z,180,262,j.f); Sound.jackpot(j.z); kick((Math.random()-.5)*120,170,(Math.random()-.5)*1.4); confetti(180,262,j.z>=40?90:54); G.jack=null; }
function startFever(sec,x,y){ const on=G.fever>0; G.fever=Math.max(G.fever,sec); if(!on){ Sound.fever(true); tag('デカバサミ',180,200,{size:34,color:C.yellow,line:C.yellow,dur:1.0}); kick(0,140,.6); confetti(x,y,26); G.stop=Math.max(G.stop,.09); } }

/* ふるえ（対応しているスマホだけ） */
let buzzAt=0; function buzz(p){ if(!Save.d.buzz||!navigator.vibrate) return; const n=performance.now(); if(typeof p==='number'&&p<12&&n-buzzAt<55) return; buzzAt=n; try{ navigator.vibrate(p); }catch(e){} }

/* ---------- 演出の部品 ---------- */
function kick(vx,vy,vr){ const k=REDUCED?.25:1; G.jvx+=vx*k; G.jvy+=vy*k; G.jvr+=vr*k; G.jolt=Math.max(G.jolt,Math.min(1,Math.abs(vy)/150)); }
function bits(x,y,n,col){ if(G.bits.length>170) return; for(let i=0;i<n;i++){ const a=Math.random()*TAU,v=30+Math.random()*120; G.bits.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-70,r:Math.random()*TAU,vr:(Math.random()-.5)*16,s:1.4+Math.random()*2.6,c:col||C.paper,t:0,d:.45+Math.random()*.35,k:0}); } }
function confetti(x,y,n){ const cs=[C.yellow,C.red,C.cyan,C.magenta,C.white,C.blue]; for(let i=0;i<n;i++){ const a=Math.random()*TAU,v=90+Math.random()*330; G.bits.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-130,r:0,vr:(Math.random()-.5)*12,s:2.4+Math.random()*2.4,c:cs[i%6],t:0,d:.8+Math.random()*.7,k:1}); } }
/* 見つけたことばは左下に積む（画面のまんなかをふさがない） */
function find(word,z){ G.finds.push({word,z,t:0}); if(G.finds.length>4) G.finds.shift(); }
/* 札どうしが重ならないように、空いている高さへずらして出す */
function tag(text,x,y,o={}){ const h=(o.size||16)*.95; let yy=clamp(y,40,550); for(let k=0;k<7;k++){ const hit=G.tags.find(t=>t.t<t.d*.8&&Math.abs(t.y-yy)<h+(t.size||16)*.95); if(!hit) break; yy=hit.y+(yy<=hit.y&&hit.y>150?-1:1)*(h+(hit.size||16)*.95+1)*(k>3?-1:1); if(yy<34) yy=34+k*30; if(yy>556) yy=556-k*30; }
  const w=[...text].length*(o.size||16)*.5+8; G.tags.push({text,x:clamp(x,Math.min(180,w),Math.max(180,PAGE_W-w)),y:yy,t:0,d:o.dur||.85,rot:(Math.random()-.5)*.14,...o}); if(G.tags.length>7) G.tags.shift(); }
function note(lines,x,y,o={}){ if(!o.id){ G.notes=G.notes.filter(n=>n.id==='ear'); x=214; y=524; } G.notes.push({lines,x,y,t:0,ttl:o.ttl||5,rot:o.rot||0,id:o.id}); }
function stampSeal(r,big){ const R=Math.random, sz=big?96:54; let x=180,y=300; for(let i=0;i<8;i++){ x=70+R()*220; y=90+R()*410; if(Math.hypot(x-G.px,y-G.py)>90) break; } G.stamps.push({k:RANKS[r].k,x,y,sz,rot:(R()-.5)*.5,t:0,big,sh:G.sheet}); }

/* ---------- 段位 ---------- */
function checkRank(dt){
  G.rankWait-=dt; const n=count(); let cur=-1; for(let i=0;i<RANKS.length;i++) if(n>=RANKS[i].n) cur=i; else break; if(cur<G.rank) G.rank=cur;
  if(G.rankWait<=0&&G.rank<cur){ G.rank++; const r=G.rank; if(r>G.maxRank){ G.maxRank=r; const more=r<cur||(RANKS[r+1]&&n+G.pay.length+G.fly.length>=RANKS[r+1].n&&G.pay.length>3); G.rankWait=more?.075:.10; G.sealPop=1;
      if(r===RANK_GOAL) goal(); else { stampSeal(r,!more); Sound.rank(r,!more); if(!more) buzz(22); if(!more) kick((Math.random()-.5)*40,120,(Math.random()-.5)*.5); if(r>RANK_GOAL){ extend(RULE.extendMore); tag(`${RANKS[r].k}（${RANKS[r].y}）`,180,170,{size:25,dur:1.5,bg:C.red}); confetti(180,200,50); } } } else G.rankWait=.02; }
}
function extend(s){ G.left+=s; G.stat.sec+=s; tag(`締切延長 +${s}秒`,250,52,{size:17,bg:C.blue,dur:1.4}); }
function goal(){ buzz([50,40,50,40,90]); stampSeal(RANK_GOAL,true); Sound.goal(); kick(0,260,1.2); confetti(180,260,130); G.stop=Math.max(G.stop,.16); tag('無量大数',180,210,{size:46,color:C.yellow,line:C.yellow,dur:2.0,rot:-.05}); tag('この先は、お経の数',180,262,{size:17,dur:2.2}); extend(RULE.extendGoal); }

/* ---------- 赤鉛筆 ---------- */
function spawnPen(){
  const R=Math.random,n=count(),late=clamp((G.t-RULE.penFrom)/45,0,1); let tx,ty; if(n>8&&R()<.72){ [tx,ty]=ropeAt(.12+R()*.6); } else { tx=60+R()*240; ty=80+R()*440; }
  const kind=G.t>32&&R()<.24?'man':'red', mode=R(); let a=mode<.36?0:mode<.66?Math.PI/2:(R()<.5?1:-1)*(.45+R()*.6); if(R()<.5) a+=Math.PI; const dx=Math.cos(a),dy=Math.sin(a);
  const hit=(s)=>{ let k=1e9; if(dx*s>1e-6) k=Math.min(k,(PAGE_W+10-tx)/(dx*s)); if(dx*s<-1e-6) k=Math.min(k,(-10-tx)/(dx*s)); if(dy*s>1e-6) k=Math.min(k,(PAGE_H+8-ty)/(dy*s)); if(dy*s<-1e-6) k=Math.min(k,(-8-ty)/(dy*s)); return k; };
  const k1=hit(-1),k2=hit(1); G.pens.push({ax:tx-dx*k1,ay:ty-dy*k1,bx:tx+dx*k2,by:ty+dy*k2,dx,dy,len:k1+k2,t:0,u:0,warn:lerp(1.25,.82,late)*(kind==='man'?.85:1),sp:lerp(820,1180,late)*(kind==='man'?1.2:1),st:'warn',kind,sh:G.sheet}); Sound.warn();
  if(!Save.d.seen.pen){ Save.d.seen.pen=1; note(['赤鉛筆が来る','数の列を線からどける'],180,150,{ttl:4,rot:-.04}); }
}
function segDist(px,py,ax,ay,bx,by){ const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy; const t=l?clamp(((px-ax)*dx+(py-ay)*dy)/l,0,1):0; return [Math.hypot(px-ax-dx*t,py-ay-dy*t),t]; }
function cross(a,b,c,d){ const o=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x); return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0; }
function updatePen(p,dt){
  p.t+=dt; if(p.st==='warn'){ if(p.t>=p.warn){ p.st='dash'; Sound.dash(pan(p.ax)); } return; } if(p.st!=='dash') return;
  const u0=p.u; p.u+=p.sp*dt; const x0=p.ax+p.dx*u0,y0=p.ay+p.dy*u0,x1=p.ax+p.dx*p.u,y1=p.ay+p.dy*p.u;
  /* はさみに正面から当たったら折れる */
  const [ds]=segDist(G.sx,G.sy,x0,y0,x1,y1); if(ds<(G.fever>0?58:25)){ snapPen(p,G.sx,G.sy); return; }
  if(p.sh===G.sheet){ const c=p.sh.c; c.save(); c.globalCompositeOperation='source-atop'; c.strokeStyle=p.kind==='man'?'rgba(23,72,220,.85)':'rgba(226,51,27,.85)'; c.lineWidth=2.6; c.lineCap='round'; c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke(); c.restore(); }
  /* 数の列 */
  const n=count(); if(n>=6&&!p.hit&&G.t-G.lastHit>1.3){ const vis=NODES-1; for(let i=0;i<vis;i++){ const a=G.rope[i],b=G.rope[i+1]; if(cross(a,b,{x:x0,y:y0},{x:x1,y:y1})||segDist(a.x,a.y,x0,y0,x1,y1)[0]<6){ if(G.fever>0){ snapPen(p,a.x,a.y); return; } p.hit=true; G.lastHit=G.t; cutRope((i+.5)/(NODES-1),a.x,a.y); break; } } }
  if(p.u>=p.len+PEN_LEN+20) p.st='gone';
}
function snapPen(p,x,y){
  p.st='gone'; G.stat.pens++; const v=260; for(const part of [1,2]) G.bits.push({pen:part,kind:p.kind,x:x-p.dx*(part===2?40:0),y:y-p.dy*(part===2?40:0),r:Math.atan2(p.dy,p.dx),vx:(part===1?p.dy:-p.dy)*v*.7-p.dx*120,vy:(part===1?-p.dx:p.dx)*v*.7-190,vr:(part===1?1:-1)*(8+Math.random()*6),t:0,d:1.0,s:1});
  Sound.snap(); buzz([16,24,44]); G.stop=Math.max(G.stop,G.fever>0?.05:.15); kick(p.dx*90,110,(Math.random()-.5)*1.2); bits(x,y,16,'#edcf9d'); const fv=G.fever>0;
  payout(String(1+Math.floor(Math.random()*9)),RULE.penBonus,x,y,{font:'min',color:C.white,bg:p.kind==='man'?C.ink:C.red}); if(p.kind==='man') payout('0',4,x,y,{font:'min',bg:C.paper});
  tag(p.kind==='man'?'万年筆から万が出た':'赤鉛筆を折った',x,y-34,{size:19,color:C.yellow,line:C.yellow,dur:1.1}); G.snap=1; if(!fv) startFever(RULE.feverPen,x,y); else G.fever=Math.min(RULE.feverSec,G.fever+.5);
}
function cutRope(u,x,y){
  const n=count(), keep=Math.max(1,Math.floor(u*n),Math.ceil(n*(1-RULE.maxLoss))), lost=n-keep; if(lost<1) return; G.stat.lost=Math.max(G.stat.lost,lost); const m=Math.min(26,lost);
  for(let g=0;g<m;g++){ const a=keep+Math.floor(g*lost/m), b=keep+Math.floor((g+1)*lost/m), q=ropeAt(lerp(u,1,(g+.5)/m)), an=Math.random()*TAU, v=50+Math.random()*150; G.loose.push({x:q[0],y:q[1],vx:Math.cos(an)*v,vy:Math.sin(an)*v,r:0,vr:(Math.random()-.5)*10,cell:digitCell(a),v:G.dv.slice(a,b),c:G.dc.slice(a,b),g:G.dg.slice(a,b),t:0}); }
  G.dv.length=keep; G.dc.length=keep; G.dg.length=keep; const L=u; const pts=G.rope.map((_,i)=>ropeAt(i/(NODES-1)*L)); G.rope.forEach((p,i)=>{ p.x=p.ox=pts[i][0]; p.y=p.oy=pts[i][1]; });
  Sound.lost(); buzz(75); G.stop=Math.max(G.stop,.10); kick((Math.random()-.5)*140,120,(Math.random()-.5)*1.6); tag(`-${lost}桁`,x,y,{size:26,bg:C.white,color:C.red,line:C.red,dur:1.2}); G.hot=1; G.streak={v:'',n:0};
  if(!Save.d.seen.lost){ Save.d.seen.lost=1; note(['落ちた桁は','すぐなら拾える'],180,120,{ttl:3.6,rot:.03}); }
}

/* ---------- 刃を通す ---------- */
const active=f=>!f.cut&&(G.state==='play'||(G.state==='title'&&f.kind!=='start'));
function sweep(ax,ay,bx,by,r){
  const hit=[]; for(const f of G.sheet.food){ if(!active(f)) continue; const ps=f.parts||[f]; for(const p of ps){ const [d,t]=segDist(p.x,p.y,ax,ay,bx,by); if(d<r+Math.min(p.w,p.h)*.42){ hit.push([t,f]); break; } } }
  hit.sort((a,b)=>a[0]-b[0]); for(const h of hit) cutFood(h[1]);
  const q=G.sheet.coupon; if(q&&!q.done&&G.state==='play'){ let k=0; for(const p of q.pts) if(!p.cut&&segDist(p.x,p.y,ax,ay,bx,by)[0]<r+3.5){ p.cut=true; q.left--; k++; Sound.dashcut(q.pts.length-q.left); G.snap=1; bits(p.x,p.y,1,C.white); if(!G.running) G.running=true; } if(k&&q.left<=0) couponDone(q); }
}
function tapCut(x,y){
  let best=null,bd=1e9; for(const f of G.sheet.food){ if(!active(f)) continue; for(const p of f.parts||[f]){ const dx=Math.max(0,Math.abs(p.x-x)-p.w*.5),dy=Math.max(0,Math.abs(p.y-y)-p.h*.5),d=Math.hypot(dx,dy)+Math.hypot(p.x-x,p.y-y)*.02; if(d<bd){ bd=d; best=f; } } }
  if(best&&bd<RULE.tapR) cutFood(best); else { G.snap=1; }
}
function couponDone(q){ q.done=true; const cx=q.x+q.w/2,cy=q.y+q.h/2,sh=G.sheet; q.sprite=makeCanvas((q.w+8)*2,(q.h+8)*2); const c=q.sprite.getContext('2d'); c.drawImage(sh.cv,q.x*sh.scale,q.y*sh.scale,q.w*sh.scale,q.h*sh.scale,8,8,q.w*2,q.h*2); sh.punch({x:cx,y:cy,w:q.w-1,h:q.h-1}); q.t=0; G.stop=Math.max(G.stop,.08); kick(0,120,.5); Sound.coupon(); tag(`引換 +${RULE.couponBonus}桁`,cx,cy-46,{size:20,color:C.yellow,line:C.yellow,dur:1.2}); for(let i=0;i<RULE.couponBonus;i++) payout(String(1+Math.floor(Math.random()*9)),1,cx,cy,{font:'dela',color:C.red,bg:C.white}); confetti(cx,cy,30); }

/* ---------- 毎フレーム ---------- */
function update(real){
  G.real+=real; let dt=real; if(G.jack){ G.jack.t+=real; dt*=.05; if(G.jack.t>.46) burst(); } if(G.stop>0){ G.stop-=real; dt=0; }
  moveScissors(real,dt); if(G.state==='play') playUpdate(dt,real); if(G.state==='title'||G.state==='play'||G.state==='end') ropeUpdate(dt,real);
  effects(dt,real); Sound.tick(real);
  if(G.prepAt!==undefined&&G.state==='play'){ G.prepAt-=real; if(G.prepAt<=0){ if(!G.next) G.next=buildSheet(G.page+1); if(G.next.work(2.6)) G.prepAt=undefined; } }
  if((G.state==='title'||(G.state==='result'&&G.resT>1.2))&&G.pre&&!G.pre.sheet.ready) G.pre.sheet.work(2.6); else if(G.state==='title'&&G.real>.8) Warm.run(real);
  if(G.state==='end') endUpdate(real); if(G.state==='result') G.resT+=real;
}
function moveScissors(real,dt){
  const feverOn=G.fever>0&&G.state==='play', r=feverOn?RULE.feverR:RULE.cutR; const can=(G.state==='play'&&G.enter<.10&&!G.jack)||G.state==='title';
  if(G.demo) G.demo(real);
  if(G.state==='title'&&!G.touched){ const t=(G.real%3.4)/3.4, a=t<.28?ease(t/.28):t<.62?1:1-ease((t-.62)/.38); G.px=G.lx=lerp(296,228,a); G.py=G.ly=lerp(548,470,a); if((t>.32&&t<.335)||(t>.42&&t<.435)||(t>.52&&t<.535)) G.snap=1; }
  if(G.lesson){ G.idle=G.down||G.path.length?0:G.idle+real; if(G.idle>.9&&G.enter<=0) lessonDemo(G.idle-.9); }
  const bx=G.px,by=G.py; while(G.path.length){ const p=G.path.shift(); if(p.tap){ G.lx=p.x; G.ly=p.y; if(can){ earTap(p.x,p.y)||tapCut(p.x,p.y); if(feverOn) sweep(p.x,p.y,p.x,p.y,r); } } else { if((p.cut||feverOn)&&can) sweep(G.lx,G.ly,p.x,p.y,r); G.lx=p.x; G.ly=p.y; } G.px=p.x; G.py=p.y; }
  if(feverOn&&can) sweep(G.px,G.py,G.px,G.py,r);
  const k=1-Math.exp(-real*(G.down?46:30)), ox=G.sx; G.sx+=(G.px-G.sx)*k; G.sy+=(G.py-G.sy)*k; const vx=(G.sx-ox)/Math.max(real,.001); G.vx+=(vx-G.vx)*Math.min(1,real*10); G.tilt+=(clamp(G.vx*.0011,-.62,.62)-G.tilt)*Math.min(1,real*12);
  G.snap=Math.max(0,G.snap-real*8.5); const want=feverOn?2.35:1; G.size+=(want-G.size)*Math.min(1,real*(feverOn?13:9)); G.lift+=((G.down?0:1)-G.lift)*Math.min(1,real*18);
  /* めくり */
  if(G.state==='play'){ const inEar=G.px+(PAGE_H-G.py)<EAR-4&&G.px>-14&&G.py<PAGE_H+14; /* 速く通りすぎただけのときは数えない */ if(inEar&&G.down&&G.enter<=0){ G.earHold+=real*(Math.hypot(G.px-bx,G.py-by)<real*420?1:.2); if(G.earHold>.14) cutEar(); } else G.earHold=0; G.ear+=((inEar?1:0)-G.ear)*Math.min(1,real*12); }
}
function lessonDemo(t){
  const L=LESSON, one=G.lesson===1, d=one?2.5:1.7, u=(t%d)/d, a=u*d, [x0,y0]=one?[L.x0,L.y]:[92,500], [x1,y1]=one?[L.x1,L.y]:[22,578];
  const k=one?ease(clamp((a-.45)/1.25,0,1)):ease(clamp((a-.15)/.55,0,1)), tx=lerp(x0,x1,k), ty=lerp(y0,y1,k), m=Math.min(1,G.real-(G.demoAt||0)<.05?.34:.2); G.demoAt=G.real; G.px=G.lx=G.px+(tx-G.px)*m; G.py=G.ly=G.py+(ty-G.py)*m;
  if(one?(a>.5&&a<1.6&&Math.floor(a*9)!==Math.floor((a-.017)*9)):(a>.8&&a<1.5&&Math.floor(a*6)!==Math.floor((a-.017)*6))) G.snap=1;
}
function earTap(x,y){ if(G.state==='play'&&x+(PAGE_H-y)<EAR&&G.enter<=0){ cutEar(); return true; } return false; }
/* auto：全部切れて、ひとりでにめくれた時。「ここを切ると次の面」の案内は、自分で切るまで消さない */
function cutEar(auto){
  if(G.enter>0) return; const left=remain(G.sheet), s=String(left); Sound.cut(-.6,false); if(left>0) for(const ch of s) launch(ch,Atlas.make(ch,{font:'dela',color:C.ink,bg:C.white}),24,578); if(G.lesson){ endLesson(); return; } if(!G.running) G.running=true;
  if(left===0){ const cb=RULE.cleanBonus+G.page*5; payout('9',cb,180,300,{font:'dela',color:C.yellow,bg:C.ink}); tag(`完全切り抜き +${rush()?cb*2:cb}桁`,180,250,{size:24,color:C.yellow,line:C.yellow,dur:1.4}); Sound.clean(); confetti(180,280,60); } if(!auto) Save.d.seen.ear=1; G.notes=G.notes.filter(n=>n.id!=='ear'); turnPage(); }

function playUpdate(dt,real){
  G.enter=Math.max(0,G.enter-real); G.sinceCut+=dt; if(G.lesson){ lessonUpdate(); return; }
  if(G.running){ G.t+=dt; const a=Math.ceil(G.left); G.left-=dt; const b=Math.ceil(G.left); if(b<a&&b>=0){ Sound.clock(b); if(b===RULE.rushSec){ tag('締切直前 桁2倍',180,210,{size:32,bg:C.red,color:C.white,line:C.white,dur:1.5}); Sound.tempo(1.2); Sound.rush(); kick(0,150,.6); } } if(G.left<=0){ timeUp(); return; } }
  if(G.fever>0){ G.fever-=dt; if(G.fever<=0){ G.fever=0; Sound.fever(false); } }
  if(G.streak.n>=2&&G.sinceCut>.10){ if(G.reach===0){ Sound.reach(+G.streak.v); if(!Save.d.seen.reach&&G.t>6){ Save.d.seen.reach=1; note([`リーチ ${G.streak.v} を続けて切る`,'タップなら1つだけ切れる'],180,560,{ttl:3.6,rot:.02}); } } G.reach=Math.min(1,G.reach+dt*7); } else if(G.streak.n<2) G.reach=Math.max(0,G.reach-dt*9);
  if(G.running&&G.page>=2&&G.fever<=0){ G.penT-=dt; if(G.penT<=0){ const late=clamp((G.t-RULE.penFrom)/45,0,1); spawnPen(); if(G.t>38&&Math.random()<.28) spawnPen(); G.penT=lerp(5.2,2.7,late)*(.8+Math.random()*.4); } }
  for(const p of G.pens) updatePen(p,dt); G.pens=G.pens.filter(p=>p.st!=='gone');
  /* めくりの案内 */
  if(!Save.d.seen.ear&&G.running&&G.sheet.total&&remain(G.sheet)<G.sheet.total*.45&&!G.notes.some(n=>n.id==='ear')) note(['ここを切ると','次の面'],92,528,{ttl:99,rot:-.06,id:'ear'});
  if(G.t>3){ if(!Save.d.seen.scrub){ Save.d.seen.scrub=1; } for(const n of G.notes) if(n.id==='scrub') n.ttl=Math.min(n.ttl,n.t+.3); }
  if(G.sheet&&G.enter<=0&&remain(G.sheet)===0&&G.sheet.total>0&&!G.jack){ G.cleanWait=(G.cleanWait||0)+dt; if(G.cleanWait>.35){ G.cleanWait=0; cutEar(true); } } else G.cleanWait=0;
  checkRank(dt);
}
function timeUp(){
  G.left=0; for(const f of G.fly) pushDigit(f.v,f.cell); for(const p of G.pay) pushDigit(p.v,(count()*3%4)*10+(+p.v)); G.fly=[]; G.pay=[]; if(G.jack) G.jack=null; G.fever=0; Sound.fever(false); G.rankWait=0; while(true){ const r=G.rank; checkRank(1); if(G.rank===r) break; }
  G.state='end'; G.endT=0; G.pens=[]; G.notes=[]; G.down=false; Sound.deadline(); buzz(110); Sound.press(0); kick(0,330,1.0); G.endStamp=0;
}
function endUpdate(real){ G.endT+=real; if(G.endT>1.05&&!G.result) makeResult(); }
function makeResult(){
  const n=count(), best0=Save.d.best, isBest=n>best0; if(isBest) Save.d.best=n; let rank=-1; RANKS.forEach((r,i)=>{ if(n>=r.n) rank=i; }); Save.put(); if(window.BoxCount) BoxCount.end(n/8);
  const photo=takePhoto(), sh=new Sheet(clamp(resultFit().s*view.dpr,2,3),Math.floor(Math.random()*1e9)); G.stat.sec=Math.round(G.t);
  const scraps=[]; for(let i=0;i<Math.min(n,400);i++) scraps.push(digitCell(i));
  PAGES.extra(sh,{n,rank,best:Save.d.best,best0,isBest,issue:G.issue,photo,stats:G.stat,scraps,drawScrap:(c,i,x,y,a,s)=>Atlas.draw(c,i,x,y,a,s)}); sh.add(()=>sh.finish(null)); sh.work(1e9);
  G.result={sh,n,rank,isBest}; prepareRun(); G.state='result'; G.resT=0; G.spinStep=0; G.landed=false; for(let i=0;i<4;i++) setTimeout(()=>{ if(G.state==='result') Sound.spin(i); },i*150);
}
function resultFit(){ const bar=Math.max(60,document.getElementById('end').offsetHeight||86), s=Math.min((view.W-14)/PAGE_W,(view.H-bar-10)/PAGE_H,2.2); return {s,x:(view.W-PAGE_W*s)/2,y:Math.max(5,(view.H-bar-PAGE_H*s)/2)}; }

function ropeUpdate(dt,real){
  const n=Math.max(1,count()), rest=ropeLen(n)/(NODES-1), k=G.size*.76; const a=G.tilt, hx=G.sx-Math.sin(a)*70*k*.9, hy=G.sy+Math.cos(a)*70*k*.9; const R=G.rope; R[0].x=hx; R[0].y=hy;
  const damp=Math.pow(.02,real);
  for(let i=1;i<NODES;i++){ const p=R[i]; const vx=(p.x-p.ox)*damp,vy=(p.y-p.oy)*damp; p.ox=p.x; p.oy=p.y; p.x+=vx*.55; p.y+=vy*.55; const q=R[i-1]; let dx=p.x-q.x,dy=p.y-q.y; const d=Math.hypot(dx,dy); if(d>rest&&d>0){ const m=rest/d; p.x=q.x+dx*m; p.y=q.y+dy*m; } if(p.x<5) p.x=5; else if(p.x>PAGE_W-5) p.x=PAGE_W-5; if(p.y<5) p.y=5; else if(p.y>PAGE_H-3) p.y=PAGE_H-3; }
  /* 払い出し */
  if(G.pay.length&&dt>0){ G.payT+=dt*(58+G.pay.length*1.7); while(G.payT>=1&&G.pay.length){ G.payT-=1; const p=G.pay.shift(); const st=p.st||{}; const cell=G.pay.length%2?Atlas.make(p.v,{font:['dela','go','min'][Math.floor(Math.random()*3)],color:st.color===C.body?C.ink:st.color,bg:st.bg}):(Math.floor(Math.random()*4)*10+(+p.v)); launch(p.v,cell,p.x+(Math.random()-.5)*30,p.y+(Math.random()-.5)*30,{d:.17,arc:30}); if(p.v==='0') Sound.zero(G.pay.length%50,pan(p.x)); } }
  const [tx,ty]=ropeAt(1);
  for(const f of G.fly){ f.t+=dt/f.d; const u=clamp(f.t,0,1),e=u*u*(3-2*u); f.x=lerp(f.x0,tx,e); f.y=lerp(f.y0,ty,e)-Math.sin(u*Math.PI)*f.arc; f.r+=f.sp*dt; if(u>=1){ f.done=true; if(G.state==='title'){ pushDigit(f.v,f.cell); Sound.step(1); if(count()>240){ G.dv.splice(0,60); G.dc.splice(0,60); G.dg.splice(0,60); } } else attach(f.v,f.cell); } } G.fly=G.fly.filter(f=>!f.done);
  /* 落ちた桁 */
  const pr=G.fever>0?74:RULE.pickR; for(const l of G.loose){ l.t+=dt; l.x+=l.vx*dt; l.y+=l.vy*dt; const fr=Math.pow(.02,dt); l.vx*=fr; l.vy*=fr; l.r+=l.vr*dt; l.vr*=fr; l.x=clamp(l.x,8,PAGE_W-8); l.y=clamp(l.y,36,PAGE_H-10); if(l.t>.28&&Math.hypot(l.x-G.sx,l.y-G.sy)<pr){ l.done=true; Sound.pick(G.pickN=((G.pickN||0)+1)%14); const m=l.v.length; for(let i=0;i<m;i++){ const cell=(l.c[i]>=Atlas.base&&Atlas.gen[l.c[i]]!==l.g[i])?(i%4)*10+(+l.v[i]):l.c[i]; if(i<4) launch(l.v[i],cell,l.x,l.y,{d:.16,arc:10}); else pushDigit(l.v[i],cell); } } if(l.t>RULE.looseSec) l.done=true; } G.loose=G.loose.filter(l=>!l.done);
}
function effects(dt,real){
  const st=(G.jx*-420-G.jvx*17), sy=(G.jy*-420-G.jvy*17), sr=(G.jr*-420-G.jvr*17); const h=Math.min(real,.033); G.jvx+=st*h; G.jvy+=sy*h; G.jvr+=sr*h; G.jx+=G.jvx*h; G.jy+=G.jvy*h; G.jr+=G.jvr*h*.06; G.jolt=Math.max(0,G.jolt-real*4); G.sealPop=Math.max(0,G.sealPop-real*4.5); G.hot=Math.max(0,G.hot-real*1.6);
  for(const b of G.bits){ const k=G.jack?dt:real; b.t+=k; b.vy+=(b.pen?760:560)*k; b.x+=b.vx*k; b.y+=b.vy*k; b.r+=b.vr*k; if(b.k===1){ b.vx*=Math.pow(.2,k); b.vy=Math.min(b.vy,130); } } G.bits=G.bits.filter(b=>b.t<b.d);
  for(const t of G.tags) t.t+=real; G.tags=G.tags.filter(t=>t.t<t.d); for(const f of G.finds) f.t+=real; G.finds=G.finds.filter(f=>f.t<1.5); for(const n of G.notes) n.t+=real; G.notes=G.notes.filter(n=>n.t<n.ttl); for(const o of G.out){ o.t+=real; if(o.t>=.42) Sheet.recycle(o.cv); } G.out=G.out.filter(o=>o.t<.42);
  for(const s of G.stamps){ s.t+=real; if(s.t>.085&&!s.put){ s.put=true; const c=s.sh.c; if(s.sh===G.sheet){ c.save(); c.globalCompositeOperation='source-atop'; c.globalAlpha=.86; c.translate(s.x,s.y); c.rotate(s.rot); c.drawImage(sealSprite(s.k),-s.sz/2,-s.sz/2,s.sz,s.sz); c.restore(); } } } G.stamps=G.stamps.filter(s=>s.t<.30);
  const q=G.sheet&&G.sheet.coupon; if(q&&q.done) q.t+=real;
  if(G.state!=='title'){ const n=count(), d=n-G.shown; G.shown+=d*Math.min(1,real*(Math.abs(d)>40?9:13)); if(Math.abs(n-G.shown)<.02) G.shown=n; }
}
