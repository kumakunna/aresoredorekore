
/* ---------- 11. 進行 ---------- */
const DISP='"Dela Gothic One","Hiragino Kaku Gothic StdN","Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif', BODY='"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",Meiryo,"Noto Sans JP",sans-serif', HAND='"Yusei Magic","Klee One","Hiragino Sans","Noto Sans JP",sans-serif';
const stripDeco=(c,o)=>{c.scale(1/o.w,1/o.h);c.textAlign='center';c.textBaseline='middle';const ink=o.ink||INK;
  if(o.dash){c.setLineDash([7,5]);c.lineWidth=1.5;c.strokeStyle=ink;c.strokeRect(-o.w/2+5,-o.h/2+5,o.w-10,o.h-10);c.setLineDash([])}
  c.fillStyle=ink;c.font=o.body?`900 ${o.fs}px ${BODY}`:`${o.fs}px ${DISP}`;c.fillText(o.txt,0,o.rec?-o.h*.2:o.sub?-o.h*.145:o.fs*.04,o.w-26);if(o.sub){c.font=`700 ${o.body?12.5:o.rec?13.5:o.fs*.6}px ${BODY}`;c.fillText(o.sub,0,o.rec?o.h*.09:o.h*.225,o.w-24)}if(o.rec){c.globalAlpha=.78;c.font=`700 12.5px ${BODY}`;c.fillText(o.rec,0,o.h*.29,o.w-24);c.globalAlpha=1}};
const strip=(x,y,w,h,txt,o={})=>({type:'strip',K:KIND.sq,x,y,r:1,sc:1,sx:w,sy:h,rot:0,z:0,rect:true,hw:w/2,hh:h/2,shape:SHAPE.strip,deco:stripDeco,pal:pal(o.col||CREAM),info:{w,h,txt,fs:h*.46,...o},
  hp:1,t:0,st:'live',harm:false,free:true,quiet:true,ph:0,heat:0,fire:-1,pin:0,stun:0,inv:0,jolt:0,kx:0,ky:0,pts:0,...o.e});
const banner=(txt,sub,red)=>{G.ban={t:0,e:strip(W/2,H*.42,min(W*.86,sub?430:300),sub?104:78,txt,{sub,fs:sub?50:46,col:red?'#d2371c':CREAM,ink:red?'#fff':INK,e:{ghost:true}})}};

/* ---- 何枚目に何が出るか ---- */
const deep=k=>{const a=WAVES[11];return{intro:k===1?['dan',2]:null,pool:[...a.pool,...Array(min(12,1+k)).fill('dan')],n:a.n+min(110,k*7),size:[8+min(6,k>>1),12+min(9,k)],gap:max(.65,1.6-k*.08),cap:min(70,36+k*3)}};   // 12枚目より先
const LADDER=[1,2,3,5,6,7,9,10,11], endl=()=>G.mode==='endless'||G.mode==='hless'||G.mode==='coop', bossy=()=>G.mode==='rush'||G.mode==='cobo'||G.mode==='bv'||G.mode==='pb', timed=()=>bossy()||G.mode==='storm'||G.mode==='kami', bossList=()=>G.mode==='bv'&&VS.bl||RUSH;      // 終わりのないモードか・タイムを競うモードか
function waveDef(n){
  const m=G.mode;
  if(m==='pb')return{boss:G.pb};if(bossy())return{boss:bossList()[n-1]||'printer'};
  if(m==='vs')return vsDef(n);if(m==='storm')return{boss:'storm'};if(m==='kami')return{boss:'god'};if(m==='ultra'&&n%4===0&&n<13)return{boss:n>8?'senba':(n>4?['shiki','kirie','kusu']:['tsuru','sumo','roll'])[(G.seed>>n)%3]};
  if(endl()){if(n%4===0)return{boss:LONG[(n/4-1)%8]};const l=paceOf(n);return l>12?deep(ceil(l-12)):WAVES[LADDER[min(8,floor((l-1)/11*9))]]}
  if(n===4)return{boss:['tsuru','sumo','roll'][(G.seed>>3)%3]};if(n===8)return{boss:['kusu','paku'][(G.seed>>5)%2]};
  if(n<=12)return WAVES[n];
  return n%4===0?{boss:LONG[(n/4+1)%8]}:deep(n-12);
}
const paceOf=n=>G.mode==='vs'?n+2:G.mode==='endless'||G.mode==='coop'?1+(n-1)*1.4+max(0,n-10)*.9:MD().pace?MD().pace[0]+n*MD().pace[1]:tally()?10:bossy()?min(12,5+n):n;      // 本編でいう何枚目くらいの激しさか
const LIMIT={dan:4,plane:3,yakko:2,shuriken:3,kabuto:3,tsuru:3,balloon:2,boat:3,frog:4,semi:2,kitsune:2};      // 1組に入れてよい数
const roomy=()=>clamp((W*H/CFG.area)**.75,.5,1);            // せまい画面では同時に出る数を減らす
function makeGroups(def,r){
  const q=[],k=G.touch?.85:1;let n=round(def.n*MD().cnt*k);if(def.intro){const[t,c]=def.intro;q.push({list:Array(c).fill(t),form:'line'});n-=c}
  while(n>0){const s=max(2,round(min(n,def.size[0]+floor(r()*(def.size[1]-def.size[0]+1)))*k)),any=()=>def.pool[floor(r()*def.pool.length)],m=any(),cnt={},list=[];
    for(let i=0;i<s;i++){let t=r()<.62?m:any();cnt[t]=(cnt[t]||0)+1;if(cnt[t]>(LIMIT[t]||99))t='sq';list.push(t)}
    q.push({list,form:['line','line','arc','cluster','ring'][floor(r()*5)]});n-=s}
  return q;
}
function formation(form,n){                                 // 並べ方。プレイヤーに近すぎない場所を選ぶ
  const r=G.r,m=32;let best=null,bs=-1;
  for(let k=0;k<20;k++){
    const a=r()*TAU,cx0=m+r()*(W-2*m),cy0=m+r()*(H-2*m),p=[],fit=min(abs(cos(a))>.05?(W-2*m)/abs(cos(a)):1e9,abs(sin(a))>.05?(H-2*m)/abs(sin(a)):1e9),row=max(2,min(n,floor(fit/42)+1));
    for(let i=0;i<n;i++){let x,y;
      if(form==='line'){const c=min(row,n-floor(i/row)*row),d=(i%row-(c-1)/2)*42,o=floor(i/row)*44;x=cx0+cos(a)*d-sin(a)*o;y=cy0+sin(a)*d+cos(a)*o}   // 入りきらない長さなら2列に折る
      else if(form==='arc'){const b=a+(i-(n-1)/2)*.3;x=P.x+cos(b)*195;y=P.y+sin(b)*195}
      else if(form==='ring'){const b=a+i/n*TAU;x=P.x+cos(b)*205;y=P.y+sin(b)*205}
      else{const b=a+i*2.4,d=33*sqrt(i);x=cx0+cos(b)*d;y=cy0+sin(b)*d}
      p.push([x,y])}
    if(form==='line'||form==='cluster')for(const i of[0,1]){const lo=min(...p.map(q=>q[i])),hi=max(...p.map(q=>q[i])),z=i?H:W,s=lo<m?m-lo:hi>z-m?z-m-hi:0;p.forEach(q=>q[i]+=s)}
    p.forEach(q=>{q[0]=clamp(q[0],m,W-m);q[1]=clamp(q[1],m,H-m);if(hypot(q[0]-P.x,q[1]-P.y)<120)for(let j=0;j<8;j++){q[0]=m+r()*(W-2*m);q[1]=m+r()*(H-2*m);if(hypot(q[0]-P.x,q[1]-P.y)>=150)break}});
    const s=min(...p.map(q=>hypot(q[0]-P.x,q[1]-P.y)));if(s>bs){bs=s;best=p}if(s>=140)break;
  }
  return best;
}
function spawnGroup(g){
  const land=g.list.filter(k=>!KIND[k].fly),fly=g.list.filter(k=>KIND[k].fly);
  if(land.length){const p=formation(g.form,land.length);land.forEach((k,i)=>spawn(k,p[i][0],p[i][1],{dt:.75+i*.07}))}
  fly.forEach((k,i)=>{const e=spawn(k,0,0,{now:true});edgeSpot(e);if(k==='plane'){e.s='aim';e.w=1.15+i*.24}});
  if(land.length)A.rustle(.13);
}

const freshStat=()=>({kills:0,by:{},maxN:0,dash:0,miss:0,hurt:0,time:0,maxChain:0,near:0,waza:0,sh:0,boss:0,fly:0});
const dailyBug=r=>{const l=DAILY(today());return l[floor(r()*l.length)].id};
function newRun({mode='normal',daily=false,save=null,seed=null}={}){
  if(save){mode=save.mode||'normal'}else if(daily)mode='normal';
  G.mode=mode;if(mode==='week')setWeek(save?.wk||weekAt());if(!VS.on)CO=null;seed=seed??(save?save.seed:daily?today():floor(Math.random()*1e9));const dr=rng(seed^0x5a5a);
  const bug=save||daily?bugOf(save?save.bug:dailyBug(dr)):myBug(),hp=mode==='vs'?4:max(1,bug.hp+MD().hp);
  Object.assign(G,{run:true,phase:'play',paused:false,go:false,only:null,seed,touch:touchy,daily:save?save.daily:daily?today():0,wave:0,score:save?save.score:0,tools:save?{...save.tools}:{},chain:0,chainT:0,re:save?save.re:2,endless:!!save?.endless,freeze:0,slowT:0,dir:null,scroll:null,kamiAt:null,ura:!!save?.ura,top:save?.top||null,spared:false,cont:save?.cont||0,last:null,killer:null,tech:'',ban:null,prac:null,picks:1,ply:0,cry:0,r:rng(seed+777),counted:save?.counted||0,cby:save?.cby||{},shc:save?.shc||0,stc:save?.stc||null,had:BUGS.filter(found).map(b=>b.id),
    st:save?{...save.st,by:{...save.st.by}}:freshStat()});
  E=[];BL=[];GL=[];FX=[];RG=[];HZ=[];FL=[];HV=[];LHV=[];TK=[];ST=[];SH=null;Q=[];G.shT=0;G.cry=0;G.flip=G.vort=null;hudWas.score=null;$('#score').lastChild.textContent=timed()?'':mode==='vs'?'枚送った':'点';
  G.wz=save?.wz||0;G.omo=0;wzOff();wzDrop();WZ.want=0;
  Object.assign(P,{bug:dress(bug),r:bug.r||8,chg:0,kc:0,sp:0,st:'idle',hpMax:save?save.hpMax:hp,hp:save?save.hp:hp,inv:0,grace:0,safe:0,vx:0,vy:0,sh:save?.sh||0,shC:0,lam:0,kz:[0,0],was:0,focus:1,aim:null,hold:false,dash:null,open:0});
  if(mode!=='race')RC=null;rkBegin(save);if(!save&&mode!=='race'&&(daily||bug.id==='beni')){const k=COMMON.filter(t=>t!=='happa'&&t!=='tape');for(let i=0;i<2;i++)G.tools[k.splice(floor(dr()*k.length),1)[0]]=1}
  makeArt();show(null);$('#menu').hidden=true;$('#hud').hidden=false;toastOff();tipB='';GOT.pop=GOT.pop.filter(q=>!q.best);G.bs0=bestOf();G.bst=0;
  cntIn(save);if(mode==='race')raceBegin();
  else if(mode==='pb'){G.wave=PBS.indexOf(G.pb);const again=!!G.pbt;pbTools();recalc();if(again)startWave(G.wave+1);else{G.picks=3;openPick()}}
  else if(save)startWave(save.wave);
  else if(mode==='rush'||MD().pk0){recalc();G.picks=MD().pk0||3;openPick()}
  else if(!META.tips.practice&&!daily&&(mode==='normal'||mode==='easy')&&(!META.plays||touchy&&META.ctl==='abs'))startPractice();
  else startWave(1);
}
const recalc=()=>{P.chMax=P.bug.ch+lv('kaeba');P.ch=P.chMax};
function startWave(n){
  const def=waveDef(n),m=bossy()?opt('mat')?matOf(1):STAGE[def.boss]:G.mode==='kami'?GODMAT:MD().ura&&!opt('mat')?URA[floor((n-1)/4)%3]:MD().mat&&!opt('mat')?MD().mat:matOf(n),l=paceOf(n);G.wave=n;G.phase='play';G.prac=null;$('#skip').hidden=true;
  G.spd=(l<=12?.9+.058*(l-1):min(4.6,1.54+.075*(l-12)))*MD().spd*coSpd()*(G.touch?.88:1);G.ply=MD().ply+(endl()?clamp((n-4)*.04,0,.8):n>12?.15:0);G.thick=l>20?floor((l-20)/9)+1:0;
  if(P.bug.mim)mimic(n);recalc();P.focus=1;P.lam=0;P.shU=0;P.chg=0;BL=[];RG=[];HZ=[];FL=[];SH=null;E=E.filter(e=>e.type==='gold');P.safe=1.6;          // 前の敵は残さない。始まってすぐは当たらない
  if(m!==G.mat){oldMat=mat;oldT=0;G.mat=m;document.documentElement.style.setProperty('--mat',m.bg);makeMat();A.rustle(.4)}else if(n>1)fadeScraps(MD().ura?.62:.3);
  const L=MD().L+(G.mode==='ultra'?floor((n-1)/4):endl()?floor(n/(MD().ura?6:9)):floor((n-1)/12))+coLv(),r=rng(G.seed+n*7919);
  G.dir={def,q:CO?coWave(def):def.boss?[]:makeGroups(def,r),sw:plan(n,def.boss),t:.35,boss:null,end:false,gold:!def.boss&&n>1&&r()<.5?4+r()*8:0};
  if(G.mode==='pb')G.pbk={...G.tools};if(def.boss&&!META.bs?.[def.boss]){(META.bs=META.bs||{})[def.boss]=1;saveMeta()}
  if(def.boss){banner(BOSS[def.boss].n,G.mode==='storm'?'1000枚、切りきれ':G.mode==='kami'?'神を、切れ':cnt(n),true);later(1.5,()=>{if(G.dir&&!G.dir.end)G.dir.boss=BOSS[def.boss].f(L)})}
  else if(G.mode==='week'&&n===1){const w=weekRule(G.wk);banner(w.t,'今週のお題',true);later(1.5,()=>toast(w.s,4.6))}
  else banner(n+'枚目');
  if(GOT.on&&G.wave>1)popEnd();                               // 文房具を選ぶ画面で出した知らせは、始まる前に引っこめる
  if(tipB){const t=tipB;tipB='';later(1.5,()=>{if(G.phase==='play'&&toastT<=0)toast(t,4.2)})}
  if(lv('lami')&&(G.wave===18||G.wave===27))later(1.6,()=>toast('ラミネートがはがれてきて、無敵の時間が短くなった',4));
  if(sting()>1&&(CO?G.wave===max(7,12-coBig()):(G.wave-6)%15===0))later(1.6,()=>toast(`ここからは、当たると体力が${sting()}へる`,4));
  A.play(def.boss?SONGS[def.boss]?def.boss:'boss':MD().ura?'play3':['play','play2','play3'][floor((n-1)/4)%3]);A.muffle(false);
  if(n>1&&!VS.on&&G.mode!=='pb'){
    const d={v:1,mode:G.mode,seed:G.seed,daily:G.daily,bug:P.bug.id,wave:n,score:G.score,tools:{...G.tools},hp:P.hp,hpMax:P.hpMax,sh:P.sh,re:G.re,endless:G.endless,counted:G.counted,cby:{...G.cby},shc:G.shc||0,st:{...G.st,by:{...G.st.by}},cont:G.cont,ura:G.ura,top:G.top,wz:G.wz,rk:RK.id,stc:G.stc,wk:G.mode==='week'?G.wk:0};
    G.last=JSON.stringify(d);store.set('save',d)}
}
const left=()=>CO?coRest():G.dir?G.dir.q.reduce((a,g)=>a+g.list.length,0)+E.reduce((a,e)=>a+(!e.dead&&!e.free?1:0),0)+(G.dir.sw?(G.dir.def.boss?0:G.dir.sw.left)+sheets():0):0;
const goal=()=>G.mode==='pb'?G.wave:G.mode==='bv'?bossList().length:G.mode==='rush'?RUSH.length+(G.ura?1:0):tally()?1:endl()||G.mode==='vs'||G.endless?0:12;       // 最後の枚数(0は終わりなし)
function updDir(dt){
  if(G.prac)return updPractice(dt);if(CO)return updCo(dt);
  const d=G.dir;if(!d||G.phase!=='play'||d.end)return;
  if(d.def.boss){const b=d.boss;if(!b)return;b.upd(dt);if(d.sw)updSwarm(d.sw,dt);if(b.done){d.end=true;if(G.mode!=='storm')G.st.boss++;wipe();if(d.def.boss==='senba')beatSenba(b);if(G.wave===goal())G.mode==='bv'?bvGoal():G.mode==='pb'?pbGoal():winning();else waveClear(1.7)}return}
  if(G.ban&&G.ban.t<.8)return;
  if(d.sw)updSwarm(d.sw,dt);const alive=E.reduce((a,e)=>a+(!e.dead&&!e.free?1:0),0),cap=max(5,round(d.def.cap*MD().cap*roomy()));d.t-=dt;if(alive<=2)d.t=min(d.t,.3);
  if(d.gold){d.gold-=dt;if(d.gold<=0){d.gold=0;spawn('gold',0,0,{now:true})}}
  if(d.q.length&&d.t<=0&&(alive+d.q[0].list.length<=cap+2||!alive)){spawnGroup(d.q.shift());d.t=d.def.gap;return}   // 出した直後は数え直しを次のコマに回す
  if(!d.q.length&&!alive&&!(d.sw&&(d.sw.left>0||sheets()))){d.end=true;waveClear(.95)}
}
/* 名人(千羽鶴)に勝った時点で、全勝。よく切りぬけた時と、2回目からは、裏の相手が出てくる */
function beatSenba(b){
  const q=META.rec.rush=META.rec.rush||{s:0,w:0};G.ura=G.mode==='rush'&&!!(q.n9||b.spared||G.st.hurt<=3);G.spared=b.spared;if(b.spared)ctAdd('sp');if(G.mode!=='rush')return;
  G.top={time:G.st.time,old:q.t9||0};q.n9=(q.n9||0)+1;q.win=(q.win||0)+1;q.w=max(q.w,RUSH.length);if(!G.cont)q.t9=min(q.t9||1e9,G.st.time);saveMeta();
  if(G.ura)later(2,()=>{bump(10);A.jam();toast('どこかで、紙のつまる音がする…',4)});
}
function wipe(){let i=0;for(const e of E)if(!e.dead){const f=e;f.quiet=true;f.onDie=null;f.last=null;f.inv=0;f.st='live';later(.1+.05*i++,()=>kill(f,null,randCut(f)))}BL=[];RG=[];HZ=[];scatter();SH=null}
function waveClear(t){
  if(G.wave===4&&!G.st.hurt&&!META.clean&&!timed()&&!VS.on){META.clean=1;saveMeta()}      // 一度もダメージを受けずに、4枚目まで
  G.phase='clear';BL=[];RG=[];HZ=[];FL=[];SH=null;A.chime([0,2,4]);const boss=G.dir.def.boss;if(boss&&P.hp===1&&!VS.on)ctAdd('h1');
  if(boss&&P.hp<P.hpMax&&coHeal()){P.hp++;later(.6,()=>say(P.x,P.y-30,'体力 +1',18,{c:'#c9ef5a'}))}
  if(!boss&&!calm){G.slowT=max(G.slowT,.36);cam.k=max(cam.k,.085*opt('shake')/100)}      // 最後の1枚: 少しゆっくりになって、寄る
  G.picks=MD().pk||1;later(t,openPick);
}
function winning(){
  G.phase='winning';G.slowT=1.5;G.flash=calm?.3:.9;G.flashC='255,255,255';A.play(null);A.chime([0,2,4,5,7,9,10]);
  for(let i=0;i<9;i++)later(.3+i*.22,()=>confetti(R(.1,.9)*W,R(.1,.8)*H,26,[...G.mat.hue,'#fff'],300,2.4));
  const rush=timed();later(1.1,()=>{G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,470),104,G.mode==='storm'?'千枚切り':G.mode==='kami'?'神切り':rush?G.wave>RUSH.length?'規格外':G.spared?'見送った一羽':'全勝':G.mode==='ultra'?'裏も切った':'カミを切った',{fs:52,sub:rush?`タイム ${clock(G.top?.time??G.st.time)}`:P.bug.name+'の勝ち',e:{ghost:true}})}});later(4.4,()=>finish(true));
}
function die(src){if(CO){coDown();return}P.st='dead';P.aim=null;P.hold=false;G.phase='dying';G.killer=src?.type||'bullet';G.slowT=1.1;A.play(null);A.tone(300,60,.7,.3);
  later(.55,()=>{G.ban={t:-1.1,e:strip(W/2,P.y<H*.5?P.y+H*.26:P.y-H*.26,min(W*.84,400),84,'紙に切られた',{fs:44,e:{ghost:true}})}});if(HOOK.dead)HOOK.dead();else if(G.mode==='pb'){G.pbr=G.dir?.boss?.ratio?.()??1;later(1.7,()=>pbEnd(false))}else later(2.3,()=>finish(false))}

/* ---- れんしゅう(はじめての時だけ) ---- */
function startPractice(){G.phase='play';G.wave=0;G.spd=1;G.prac={s:0,t:0};G.dir=null;recalc();P.safe=9999;banner('れんしゅう');A.play('play');$('#skip').hidden=false}
function endPractice(){META.tips.practice=1;saveMeta();$('#skip').hidden=true;$('#toast').classList.remove('on');G.score=0;G.st=freshStat();G.chain=0;E=[];P.safe=0;G.prac=null;startWave(1)}
function updPractice(dt){
  const p=G.prac;if(G.ban||G.phase!=='play')return;p.t+=dt;const n=E.filter(e=>!e.dead).length,put=(x,y)=>spawn('sq',clamp(x,36,W-36),clamp(y,36,H-36),{dt:.5,plain:true,still:true,harm:false}),tap=touchy?'タップ':'クリック';
  const row=()=>{const a=atan2(H/2-P.y,W/2-P.x)||0,far=hypot(W/2-P.x,H/2-P.y)>40?a:-PI/2;for(let i=0;i<4;i++)put(P.x+cos(far)*(74+i*46),P.y+sin(far)*(74+i*46));p.max=G.st.maxN=0};
  if(p.s===0){put(P.x+(P.x<W/2?1:-1)*min(120,W*.3),P.y-80);toast(`紙を${tap}すると、そこへ飛んで切る`,999);p.s=1}
  else if(p.s===1&&!n){p.s=2;p.w=.7;toast('いいね!',999);A.chime([2,4,5])}
  else if(p.s===2&&(p.w-=dt)<0){row();toast(touchy?'押さえたまま動かすと、ねらいを決められる。4枚まとめて切ろう':'長押しすると、ねらいを決められる。4枚まとめて切ろう',999);p.s=3}
  else if(p.s===3&&!n&&E.length===0){if(G.st.maxN>=3){p.s=4;p.w=1.5;toast('うまい! まとめて切るほど高得点',999);A.chime([0,2,4,5,7])}else{p.s=5;p.w=.9;toast('おしい! 一直線にねらってみよう',999)}}
  else if(p.s===4&&(p.w-=dt)<0)endPractice();
  else if(p.s===5&&(p.w-=dt)<0){row();p.s=3}
}

/* ---- 文房具えらび ---- */
const deal=k=>{                                             // 3枚くばる。日替わりは全員同じ並びになる
  const r=rng(G.seed+G.wave*101+k*7+5+(G.picks-1)*1009+(tally()?(G.dir?.boss?.ph||0)*313:0)+(CO?CO.me*977:0)),rush=timed(),held=Object.keys(G.tools).filter(k=>lv(k)&&k!=='tape').length,full=held>=slots(),won=!rush&&G.wave>0&&!!waveDef(G.wave).boss,lucky=r()<(won?1:rush?.3:.09);      // ボスの後は、必ずレアが1枚
  const pool=COMMON.filter(id=>lv(id)<TOOLS[id].max&&(!full||lv(id)||id==='happa'||id==='tape')&&(id!=='tape'||G.wave>=3||rush)&&!(id==='happa'&&(rush&&!G.wave||G.mode==='vs'&&VS.lv))&&!((G.mode==='kami'||MD().nohp)&&(id==='happa'||id==='tape'))),out=[],w=id=>id==='happa'?(P.hp<P.hpMax?1.7:.45):id==='tape'?.7:lv(id)?1.35:1;
  while(out.length<3){const p=pool.filter(i=>!out.includes(i));if(!p.length)break;let x=r()*p.reduce((a,i)=>a+w(i),0);for(const i of p){x-=w(i);if(x<=0){out.push(i);break}}}
  if(lucky){const q=RARES.filter(id=>lv(id)<TOOLS[id].max&&(!full||id==='fuku')&&!(id==='lami'&&G.mode==='vs')),id=q[floor(r()*q.length)];if(id)out[floor(r()*3)%max(1,out.length)]=id}
  return out;
};
let hand=[];
const ownHtml=()=>{const l=Object.keys(G.tools).filter(k=>lv(k));return l.length?l.map(k=>`<button type="button" data-t="${k}" aria-pressed="false"${TOOLS[k].rare?' class="rare"':''}>${TOOLS[k].ic}${TOOLS[k].n}${lv(k)>1?' '+lv(k):''}</button>`).join('')+`<p>文房具を${touchy?'長押し':'クリック'}すると、くわしい説明が出る</p>`:''};
/* 文房具のくわしい説明。いまの強さの数字は、ここで計算して出す */
const MORE={
  kaeba:l=>`いま、続けて${P.bug.ch+l}回切れる`,jougi:l=>`いまの距離は +${20*l}%`,oogata:l=>`いまの太さは +${50*l}%`,kezuri:()=>`いま、1回分は${stat.regen().toFixed(1)}秒でもどる`,suna:()=>`いま、ゆっくりは最大${stat.focus().toFixed(1)}秒`,marker:l=>`いまの得点は +${25*l}%`,
  hasami:l=>`0.4秒ごとに、あと${l}回切る`,nori:l=>`いま、のりは${[0,2.8,4.2,5.8][l]}秒残る`,hochi:()=>'とめる時間は約2秒。ボスには効かない',bunchin:()=>'はじかれた紙は、少しの間うごけない。ボスには効かない',
  hanko:l=>`つなぎが${[0,8,6,4][l]}・${[0,16,12,8][l]}・${[0,24,18,12][l]}…になった時に押す。画面の数字は、押すまでの残り`,
  ryomen:l=>`盾は${l}つまで。付けるたびに、次の盾までに切る枚数が2倍になる(次のステージで元にもどる)。画面の数字は、次の盾までの残り`,
  tape:()=>'力つきた時に自動で使われて、体力1で立ち上がる。使うとなくなる',gabyo:l=>`いま、${[0,2,4,6][l]}個まで。14秒たつと消える`,ito:l=>`糸は6秒で消える。いま、1本で${l}枚まで`,fusen:()=>'ふせん付きの紙は、黄色い紙がはってある',
  knife:()=>'ボスにも出る。はさみやコンパスで切った時にも出る',sen:l=>`いま、1回で${l+1}枚分。まとめて切れた分は「◯枚切り」にも数える`,megane:()=>'ねらったまま待つほど、火がつきやすい',compass:l=>`いまの円は、はしからはしまで色紙${[0,4,5,7][l]}枚分くらい`,
  shred:()=>`画面の上に、使えるまでの秒数が出る。光っている時に、一度に4枚切ると動く。数えている間に4枚切っても動かない`,dansai:()=>'下の紙までまとめて切れて、その分も「◯枚切り」に数える。ボスへの威力は +1',
  lami:()=>`いま、着地してから${film().toFixed(1)}秒。15枚目からは、少しずつ短くなる`,laser:()=>'止まった場所から、飛んできた向きへまっすぐ出る',kaza:()=>'1つの風車は、1枚切ると0.7秒休む。飛んでいる間も回っている',trace:()=>'反対側の線でも、同じだけ切れる。まとめ切りの枚数にも数える',aka:()=>'体力が1になると、虫が赤く光る',fuku:()=>'持っている文房具が強くなることもある',
  shitajiki:l=>`ひと切りごとに、${l}枚まで飛ぶ`,punch:()=>'敵の近くから飛ぶほど得をする',carbon:()=>'となりの線でも切れるので、かたい紙には2倍・3倍効く',gomu:l=>`いま、${l}回まではね返る`,jishaku:()=>'紙は引きよせるだけで、ダメージはふえない。ボスには効かない',keshi:()=>'弾と、せみや四股の輪を消す',
};
function whyHtml(id,l){
  const t=TOOLS[id],m=t.d.length,own=l>0,q=own&&m>1&&l>1?`<p>${t.d[0]}</p><p><b>${t.d[min(l,m)-1]}</b></p>`:`<p>${t.d[0]}</p>`,more=MORE[id]&&(own||!/いま|\$\{/.test(MORE[id].toString()))?`<p>${MORE[id](max(1,l))}</p>`:'';
  return`${t.ic}<h3>${t.n}<small>${t.rare?'レア':t.max>1?own?`${l} / ${t.max}段階`:`${t.max}段階まで`:''}</small></h3>${q}${more}${own&&l<t.max&&t.max<9?`<p class="nx">次の段階: ${t.d[min(l,m-1)]}</p>`:!own&&m>1?`<p class="nx">2段階目から: ${t.d.slice(1).join(' → ')}</p>`:own&&t.max>1&&t.max<9?'<p class="nx">これ以上は強くならない</p>':''}`;
}
function openWhy(list,box,b){for(const q of list.querySelectorAll('[data-t]'))q.setAttribute('aria-pressed',q===b);box.hidden=!b;if(b){box.innerHTML=whyHtml(b.dataset.t,G.run?lv(b.dataset.t):0);if(box.id==='whyB')box.scrollIntoView({block:'nearest'})}}
for(const[a,b]of[['#ownA','#whyA'],['#ownB','#whyB']]){              // 長押しでも、タップでも、マウスを乗せても出る
  const list=$(a),box=$(b);let t=0;const at=e=>e.target.closest('[data-t]');
  list.addEventListener('pointerdown',e=>{const q=at(e);clearTimeout(t);if(q)t=setTimeout(()=>{openWhy(list,box,q);buzz(12)},e.pointerType==='touch'?260:0)});
  for(const k of['pointerup','pointercancel','pointerleave'])list.addEventListener(k,()=>clearTimeout(t));
  list.addEventListener('click',e=>{const q=at(e);if(q)openWhy(list,box,q)});list.addEventListener('pointerover',e=>{const q=at(e);if(q&&e.pointerType==='mouse')openWhy(list,box,q)});list.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('click',e=>{if(!box.hidden&&!at(e))openWhy(list,box,null)});
}
function drawHand(){
  $('#cards').innerHTML=hand.map((id,i)=>{const t=TOOLS[id],l=lv(id),n=min(l,t.d.length-1);
    return`<button type="button" class="card${t.rare?' rare':''}" data-i="${i}" style="--c:${t.c}"><span class="ic">${t.ic}</span><span class="tx"><h3>${t.n}</h3>${t.max<9&&t.max>1?`<span class="pips" aria-label="${l+1}段階目">${Array.from({length:t.max},(_,k)=>`<i class="${k<l?'on':k===l?'new':''}"></i>`).join('')}</span>`:''}<p>${t.d[n]}</p></span><kbd>${i+1}</kbd></button>`}).join('');
  $('#bRe').hidden=!G.re;$('#bRe').textContent=`引き直す(あと${G.re}回)`;$('#ownA').innerHTML=ownHtml();$('#whyA').hidden=true;
}
function openPick(){
  if(!G.run)return;cancelAim();tipHold();G.phase='pick';G.dealt=0;hand=deal(0);const nx=waveDef(G.wave+1);
  const gift=hand.some(id=>TOOLS[id].rare),full=Object.keys(G.tools).filter(k=>lv(k)&&k!=='tape').length>=slots(),boss=G.wave&&!timed()&&waveDef(G.wave).boss,sto=tally()&&G.wave;if(gift)later(.3,()=>A.chime([4,5,7,9]));
  $('#pickSub').innerHTML=(G.picks>1?`あと${G.picks}つ選べる`:sto?`嵐の切れ間。のこり${G.dir.boss.left}枚`:nx.boss?`次はボス「${BOSS[nx.boss].n}」`:`次は${cnt(G.wave+1)}`)+(gift?`<br><b>${boss?'ボスのごほうびに、':''}金色の「レア」が出た</b>`:'')+(full?`<br>筆箱がいっぱい(${slots()}種類)。持っている文房具だけが強くなる`:'');drawHand();A.muffle(true);show('#pick');HOOK.pick?.();GOT.on?popEnd():later(.35,gotPop);
}
function choose(i){
  if(G.phase!=='pick'||!hand[i])return;const id=hand[i];G.phase='picked';
  if(id==='happa'){if(P.hp<P.hpMax)P.hp++;else if(P.hpMax<8){P.hpMax++;P.hp++}}else if(id==='fuku'){const got=[];for(let i=0;i<2;i++){const n=Object.keys(G.tools).filter(k=>lv(k)&&k!=='tape').length,q=COMMON.filter(k=>k!=='happa'&&k!=='tape'&&lv(k)<TOOLS[k].max&&!got.includes(k)&&(n<slots()||lv(k))),k=q[floor(G.r()*q.length)];if(!k)break;G.tools[k]=lv(k)+1;got.push(k);META.tl[k]=(META.tl[k]||0)+1}later(.7,()=>toast(`福袋から${got.map(k=>`「${TOOLS[k].n}」`).join('と')}が出てきた`,4.5))}else G.tools[id]=lv(id)+1;
  META.tl[id]=(META.tl[id]||0)+1;saveMeta();if(TOOLS[id].rare)A.chime([5,7,9,12]);
  A.snip(4);const b=$(`.card[data-i="${i}"]`);
  if(b&&!calm){const q=b.getBoundingClientRect();for(const s of[0,1]){const h=b.cloneNode(true);h.className=b.className+' half';h.style.cssText+=`left:${q.left}px;top:${q.top}px;width:${q.width}px;height:${q.height}px;clip-path:polygon(${s?'100% 0,100% 100%,0 100%,0 62%,100% 38%':'0 0,100% 0,100% 38%,0 62%'})`;$('#pick').append(h);requestAnimationFrame(()=>requestAnimationFrame(()=>{h.style.transform=s?'translate(34px,130px) rotate(9deg)':'translate(-30px,-70px) rotate(-8deg)';h.style.opacity=0}))}b.style.visibility='hidden'}
  later(.5,()=>{document.querySelectorAll('.half').forEach(h=>h.remove());if(G.picks>1){G.picks--;openPick();return}show(null);if(CO){coPicked();return}if(tally()&&G.wave){G.phase='play';recalc();P.focus=1;P.safe=1.6;A.muffle(false)}else startWave(G.wave+1)});
}
/* ボスラッシュ: 負けた相手から、体力を満タンにしてやり直す(タイムは記録に残らない) */
function retryBoss(){
  if(G.mode==='race'){toTitle();$('#menu').hidden=true;buildCourses();return}if(!G.last)return;const d=JSON.parse(G.last);Object.assign(d,{hp:d.hpMax,cont:G.cont+1,counted:G.st.kills,cby:{...G.st.by}});d.st={...d.st,by:{...G.st.by},kills:G.st.kills};
  Q=[];PC=[];LAND=[];CUTS=[];G.run=false;G.mode='rush';layout();P.x=W/2;P.y=H/2;newRun({save:d});
}
function reroll(){if(G.phase!=='pick'||!G.re)return;G.re--;hand=deal(++G.dealt);A.rustle(.3);drawHand()}

/* ひとことヒント(同じものは一度だけ) */
let toastT=0,tipL='',tipB='';
const toastAt=()=>{                                          // せまい画面では、右下(左下)のわざの札をよけて出す。紙の画面が開いている時は、紙にかくれないように、いちばん上に出す
  const e=$('#toast'),up=!!shown&&shown!=='#pick',w=$('#wz'),q=!w.hidden&&!$('#hud').hidden&&innerWidth<700?w.offsetWidth+22:0,l=!!opt('wzp');
  e.classList.toggle('up',up);e.style.bottom=up?'auto':$('#menu').hidden?G.phase==='pick'?'8px':'':'74px';e.style.left=q&&l?q+'px':'';e.style.right=q&&!l?q+'px':'';e.style.maxWidth=q?`calc(100vw - ${q+10}px)`:''};
const toast=(t,s=3.4)=>{$('#toast').textContent=t;tipL='';toastAt();$('#toast').classList.add('on');toastT=s};
const toastOff=()=>{$('#toast').classList.remove('on');toastT=0;tipL=''};
const tip=(id,t)=>{if(META.tips[id]||G.prac||RC&&!/^race/.test(id))return;META.tips[id]=1;saveMeta();toast(t,4.2);tipL=t};
/* 文房具の画面が開いたら、下に出ている字は引っこめる。ヒントは1度しか出ないので、まだ読めていなければ、次の紙でもう一度出す */
const tipHold=()=>{if(toastT>0){if(tipL&&toastT>1.2)tipB=tipL;toastOff()}};

/* 結果 = 作品カード */
const STAMPS=[[0,['がんばり','ましょう']],[3000,['もう','すこし']],[12000,['よく','できました']],[36000,['たいへん','よく','できました']],[100000,['紙わざ','です']]];
const stampOf=(s,win)=>STAMPS[max(win?3:0,STAMPS.filter(a=>s>=a[0]).length-1)][1];
function artName(win){
  const s=G.st;if(G.mode==='storm')return win?s.hurt?'千枚おろし':'無傷の千枚おろし':'紙ふぶきの下';if(G.mode==='kami'){const n=stormN();return win?'神切り':n>=800?'神の一歩手前':n>=600?'神だのみ':n>=400?'神業':n>=200?'神のいたずら':'神のみぞ知る'}if(win&&G.mode==='ultra')return s.hurt?'裏も表もない':'無傷の裏返し';if(win)return G.mode==='rush'?G.wave>RUSH.length?'紙づまり':G.spared?'見送った一羽':s.hurt?'千羽をこえて':'無傷の千羽切り':s.hurt?'カミを切った日':'無傷でカミを切る';
  const k=G.killer,b=waveDef(max(1,G.wave)).boss;
  if(b==='kami')return(G.kamiAt||'A0')+'の壁';const bn={senba:'千羽にとどかず',tsuru:'連なる鶴',roll:'巻かれた日',paku:'大凶',shiki:'どれが本物',kirie:'切り絵の影',printer:'印刷中'}[b];if(bn)return bn;if(b==='kusu')return'祝えなかった日';if(b==='sumo')return'土俵ぎわ';
  if(s.kills<16)return'はじめての工作';if(s.maxN>=8)return kan(s.maxN)+'枚おろし';if(s.dash>30&&s.miss/s.dash>.38)return'空を切る';
  return{bullet:'流れ弾',plane:'墜落',frog:'井の外のかえる',balloon:'破裂',shuriken:'忍びの一撃',yakko:'やっこの逆襲',kabuto:'かぶとを脱ぐ',boat:'二そうに分かれて',boatS:'二そうに分かれて',tsuru:'鶴の恩返し',dan:'段ボールの壁',semi:'夏の終わり',kitsune:'きつねに化かされて'}[k]||kan(G.wave)+'枚目の夜';
}
function sakura(g,x,y,r,ls){
  g.save();g.translate(x,y);g.rotate(-.13);g.strokeStyle=g.fillStyle='#d2371c';g.lineWidth=r*.06;g.lineJoin='round';g.globalAlpha=.9;
  const p=(a,q)=>[cos(a)*q*r,sin(a)*q*r];g.beginPath();
  for(let k=0;k<5;k++){const a=-PI/2+k*TAU/5,h=TAU/10;if(!k)g.moveTo(...p(a-h,.7));g.quadraticCurveTo(...p(a-h*.95,1.0),...p(a-h*.34,1.1));g.lineTo(...p(a,.95));g.lineTo(...p(a+h*.34,1.1));g.quadraticCurveTo(...p(a+h*.95,1.0),...p(a+h,.7))}
  g.closePath();g.stroke();const f=ls.length>2?.27:.31;g.font=`${r*f}px ${DISP}`;g.textAlign='center';g.textBaseline='middle';ls.forEach((t,i)=>g.fillText(t,0,(i-(ls.length-1)/2)*r*f*1.22,r*1.36));g.restore();
}
function makeCard(win,name){
  const c=cardCv=cardCv||document.createElement('canvas'),w=1080,h=1350;c.width=w;c.height=h;const g=c.getContext('2d'),s=G.st,wide=W>H,a=wide?H:W,b=wide?W:H,k=max(w/a,h/b);
  paintMat(g,w,h,2,0,0,G.mat,w/2,h/2);
  flushLand();g.save();g.translate(w/2,h/2-(b*k>h?0:0));if(wide)g.rotate(PI/2);g.scale(k,k);if(art)g.drawImage(art,-W/2,-H/2,W,H);g.restore();
  g.save();g.translate(540,1106);g.rotate(-.012);g.fillStyle='rgba(0,0,0,.32)';g.fillRect(-466,-196,952,414);g.fillStyle='#fffdf7';g.fillRect(-478,-212,952,414);
  g.fillStyle='rgba(255,184,28,.86)';g.save();g.translate(-300,-212);g.rotate(-.05);g.fillRect(-90,-24,180,46);g.restore();g.save();g.translate(290,-212);g.rotate(.04);g.fillRect(-90,-22,180,46);g.restore();
  g.textBaseline='alphabetic';g.textAlign='left';const lab=(t,y)=>{g.fillStyle='#6d665a';g.font=`700 27px ${BODY}`;g.fillText(t,-436,y)};
  lab('作品名',-128);g.fillStyle=INK;g.font=`62px ${HAND}`;g.fillText(`『${name}』`,-342,-118,560);
  lab('作者',-56);g.fillStyle=INK;g.font=`38px ${HAND}`;g.fillText(P.bug.name,-322,-53);
  const by=Object.entries(s.by).filter(([i])=>KIND[i]).sort((p,q)=>q[1]-p[1]).slice(0,2).map(([i,n])=>`${KIND[i].n}${n}`).join('・');
  lab('材料',4);g.fillStyle=INK;g.font=`38px ${HAND}`;g.fillText(`紙${s.kills}枚(${by||'なし'}ほか)`,-322,7,478);
  const rc=G.mode==='race',sto=tally()&&!G.top,rush=rc||timed()&&!!G.top;g.font=`84px ${DISP}`;const t=rc?clock2(G.raceT):rush?clock(G.top.time):sto?tallyTxt(stormN()):fmt(G.score);g.fillText(t,-438,132,560);const tw=min(560,g.measureText(t).width);g.font=`34px ${DISP}`;if(!rush&&!sto)g.fillText('点',-426+tw,130);
  g.fillStyle='#6d665a';g.font=`700 27px ${BODY}`;g.fillText(rc?`${COURSE[G.course].n}コース / ころんだ${s.hurt}回`:`${doneTxt(win)} / 最高${s.maxN}枚切り`,-436,178);
  sakura(g,322,14,142,rc?[['たいへん','よく','できました'],['よく','できました'],['もう','すこし'],['がんばり','ましょう']][['金','銀','銅',''].indexOf(medalOf(G.course,G.raceT)[0])]:stampOf(G.score,win||G.top));g.restore();
  g.save();g.translate(30,30);g.fillStyle='rgba(0,0,0,.3)';g.fillRect(6,8,250,74);g.fillStyle=CREAM;g.fillRect(0,0,250,74);g.fillStyle=INK;g.font=`42px ${DISP}`;g.textAlign='center';g.textBaseline='middle';g.fillText('カミキリ',125,39);g.restore();
  const tag=G.daily?`日替わり ${dayTxt(G.daily)}`:G.mode==='week'?weekRule(G.wk).t:G.mode!=='normal'?MD().n:'';if(tag){g.save();g.translate(1050,30);g.fillStyle='#d2371c';g.fillRect(-250,0,250,74);g.fillStyle='#fff';g.font=`32px ${DISP}`;g.textAlign='center';g.textBaseline='middle';g.fillText(tag,-125,39,230);g.restore()}
  return c;
}
const dayTxt=d=>`${floor(d/100)%100}/${d%100}`, rankOf=n=>RANK[clamp(n,1,RANK.length)-1], cnt=n=>G.mode==='bv'?n+'体目':bossy()?rankOf(n):G.mode==='storm'?'千枚嵐':G.mode==='kami'?'神切り':n+'枚目', stormN=()=>1000-max(0,G.dir?.boss?.left??1000), doneTxt=win=>G.mode==='kami'?win?'神を切った':`${tallyTxt(stormN())}で力つきた`:G.mode==='storm'?win?'1000枚切りきった':`${stormN()}枚で力つきた`:win?G.mode==='rush'?G.wave>RUSH.length?'裏の相手にも勝った':'ボス9体に全勝':'12枚目まで切りきった':G.top?'ボス9体に全勝':cnt(G.wave)+'まで';
let shareTxt='',cardCanvas=null,cardUrl='',cardCv=null;      // cardCv=使い回す1枚(毎回作ると、何回も遊ぶうちにメモリがふえる)
function finish(win){
  cntOut(G.mode==='normal'&&!G.daily?G.wave-1:null);
  const late=G.mode==='week'&&(META.rec.week?.wk||0)>G.wk;if(G.mode==='week'&&!late)weekTurn();const s=G.st,m=G.mode,name=artName(win),sto=tally(),god=m==='kami',rush=timed(),old=late?{s:0,w:0}:G.daily?{s:META.day.k===G.daily?META.day.s:0,w:0}:{s:0,w:0,...META.rec[m]},top=G.top,rec=rush?!!top&&!G.cont&&(!top.old||top.time<top.old):G.score>old.s;G.phase='over';store.set('save',null);A.muffle(false);A.play('title');
  META.plays++;META.total+=s.kills-G.counted;if(!MD().ura)META.maxN=max(META.maxN,s.maxN);if(!rush)META.wave=max(META.wave,G.wave);if(win&&!rush)META.wins++;
  for(const[k,n]of Object.entries(s.by))META.seen[k]=(META.seen[k]||0)+n-(G.cby[k]||0);const lvUp=grow(s.kills-G.counted-.75*((s.sh||0)-(G.shc||0)));staAdd(s.kills-G.counted);if(!win&&P.st==='dead')staDie(G.killer||'x');G.shc=s.sh||0;G.counted=s.kills;G.cby={...s.by};
  let best;if(G.daily){const o=META.day.k===G.daily?META.day.s:0;best=max(o,G.score);if(G.daily>=(META.day.k||0)){if(META.day.k!==G.daily)ctAdd('dd');META.day={k:G.daily,s:best}}}if(m==='week')ctMax('wk',G.wave);wearCt();
  if(m==='normal'&&!G.daily)META.best=max(META.best,G.score);if(late&&win)META.rec.week.wc=(META.rec.week.wc||0)+1;
  const q=late||G.daily?{s:0,w:0}:META.rec[m]=META.rec[m]||{s:0,w:0};      // 日替わりは META.day に残す(「ふつう」の記録には入れない)
  q.s=max(q.s,G.score);q.w=max(q.w,G.wave);if(win&&!rush){q.win=(q.win||0)+1;if(m==='week'&&q.win===1)q.wc=(q.wc||0)+1}if(win&&m==='rush'&&G.wave>RUSH.length)q.ura=(q.ura||0)+1;const ok=q.k||0;if(sto)q.k=max(ok,stormN());saveMeta();
  $('#rScore').innerHTML=rush?top?`${clock(top.time)}<small>で${god?'神を切った':sto?'切りきった':'全勝'}</small>`:god?`${tallyTxt(stormN())}<small>まで切った</small>`:sto?`${stormN()}<small>枚切った</small>`:`${cnt(G.wave)}<small>で敗れた</small>`:`${fmt(G.score)}<small>点</small>`;
  const rb=$('#rBest'),pre=m==='normal'?'':MD().n+'の';rb.className=rec?'new':'';
  rb.textContent=late?'前の週のお題なので、今週の記録には入らない':G.daily?`日替わり ${dayTxt(G.daily)} の${rec?old.s?`自己ベスト更新(前は${fmt(old.s)}点)`:'はじめての記録':`自己ベスト ${fmt(best)}点${G.score>=best*.5&&G.score<best?`まで、あと ${fmt(best-G.score)}点`:''}`}`:rush?top?rec?(top.old?`最速記録を更新(前は${clock(top.old)})`:god?'はじめて、神を切った':sto?'はじめて切りきった':'はじめての全勝'):G.cont?`途中からやり直したので、タイムは記録に残らない`:`最速記録 ${clock(top.old)}`:old.t9?`最速記録 ${clock(old.t9)}`:sto?ok&&stormN()>ok?`記録更新(前は${tallyTxt(ok)})`:ok?`最高記録 ${tallyTxt(ok)}`:god?'100%切ると、神を切ったことになる':'1000枚切りきると、タイムが記録に残る':'名人に勝つと、タイムが記録に残る':rec?(old.s?`${pre}自己ベスト更新(前は${fmt(old.s)}点)`:`${pre}はじめての記録`):`${pre}自己ベスト ${fmt(old.s)}点${G.score>=old.s*.5&&G.score<old.s?`まで、あと ${fmt(old.s-G.score)}点`:''}`;
  $('#rWave').textContent=sto?`最高${s.maxN}枚切り`:rush?G.wave>RUSH.length?win?'裏の相手「プリンター」にも勝った':'裏の相手「プリンター」には敗れた':top&&!META.rec.rush.ura?'まだ、だれかいるらしい。もう一度全勝すると…':G.cont?`やり直し${G.cont}回`:'':`${doneTxt(win)}${endl()&&old.w?` / 最高${max(old.w,G.wave)}枚目`:''}`;
  const nw=BUGS.filter(b=>found(b)&&!G.had.includes(b.id));$('#rNew').textContent=nw.length?`標本箱に「${nw.map(b=>b.name).join('」「')}」がふえた`:'';G.had=BUGS.filter(found).map(b=>b.id);
  showLv(lvUp);if(lvUp.b>lvUp.a&&lvUp.got.length)GOT.l.push({...lvUp,k:'lv'});
  shareTxt=`カミキリ${G.daily?` 日替わり${dayTxt(G.daily)}`:m==='week'?` 今週のお題「${weekRule(G.wk).t}」`:m==='normal'?'':' '+MD().n}『${name}』\n${rush?top?'タイム '+clock(top.time):sto?tallyTxt(stormN()):rankOf(G.wave)+'で敗れた':fmt(G.score)+'点'}「${stampOf(G.score,win||G.top).join('')}」\n${doneTxt(win)} / 切った紙${s.kills}枚 / 最高${s.maxN}枚切り\n虫: ${P.bug.name}\n${HERE()}`;
  const im=$('#art'),run=G.seed,ready=document.fonts?.load?Promise.race([Promise.all([document.fonts.load('62px "Yusei Magic"',`作品『${name}』${P.bug.name}紙枚ほか・0123456789`+Object.values(KIND).map(k=>k.n).join('')),document.fonts.load('30px "Dela Gothic One"','カミキリ点日替わり0123456789,/:.'+Object.values(MODES).map(m=>m.n).join('')+STAMPS.flatMap(a=>a[1]).join('')),document.fonts.load('700 27px "Zen Kaku Gothic New"','作品名者材料枚まで最高切りすべてったボスに全勝裏の相手にも勝級段名人規格外初一二三四五六七きで力つた/0123456789')]),new Promise(r=>setTimeout(r,900))]):Promise.resolve();
  im.alt=`作品『${name}』。切った紙が散らかったマットと、${fmt(G.score)}点の作品カード`;im.removeAttribute('src');
  ready.catch(()=>{}).then(()=>{if(G.seed!==run||G.phase!=='over')return;cardCanvas=makeCard(win,name);cardCanvas.toBlob(b=>{if(cardUrl)URL.revokeObjectURL(cardUrl);cardUrl=URL.createObjectURL(b);im.src=cardUrl},'image/png')});
  $('#bMore').hidden=!win||rush;$('#bCont').hidden=!(rush&&!win&&G.last&&G.wave>1);$('#bCont').className='btn main';$('#bCont').textContent=`「${BOSS[waveDef(G.wave).boss]?.n||''}」からやり直す`;$('#hud').hidden=true;$('#bossbar').hidden=true;show('#result');rkEnd();endGoals();
}
async function copyShare(){
  cntShare();
  const b=$('#bCopy');let ok=false;try{await navigator.clipboard.writeText(shareTxt);ok=true}catch{
    const t=document.createElement('textarea');t.value=shareTxt;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();try{ok=document.execCommand('copy')}catch{}t.remove()}
  b.textContent=ok?'コピーした':'コピーできなかった';setTimeout(()=>b.textContent='結果をコピー',1800);
}
let saver=null;
window.claude?.use?.('downloads').then(d=>{saver=d;$('#bSave').hidden=!d}).catch(()=>{});
const savePng=()=>cardCanvas?.toBlob(async b=>{try{await saver.save({filename:'kamikiri.png',data:b})}catch(e){if(e?.code&&e.code!=='declined')toast('画像を保存できなかった。画像の長押しか右クリックでも保存できる')}},'image/png');

/* ---------- 13. 画面 ---------- */
let shown=null;
const show=id=>{for(const s of document.querySelectorAll('.scr'))s.hidden='#'+s.id!==id;shown=id;if(toastT>0&&(!id||id==='#pick')&&$('#toast').classList.contains('up'))toastOff();if(id){const e=$(id);e.scrollTop=0;if(id==='#pick'||id==='#result'){e.style.pointerEvents='none';setTimeout(()=>e.style.pointerEvents='',380)}}const f=id&&$(id+' .main');if(f&&!touchy)f.focus({preventScroll:true})};
const hudWas={};
/* 数を数える文房具。0(はんこは1)になると光る */
const GEAR={shred:()=>max(0,ceil(G.shT)),ryomen:()=>{const l=lv('ryomen');return P.sh>=l?0:[0,10,8,6][l]*2**P.shU-P.shC},hanko:()=>{const h=[0,8,6,4][lv('hanko')];return h-G.chain%h}};
const put=(k,v,fn)=>{if(hudWas[k]!==v){hudWas[k]=v;fn(v)}};
/* 「つなぎ」の字。友だちのようすの札が右まで来ている時は、その下に出す */
const chainAt=()=>{const f=$('#foes'),l=f.hidden?[]:[...f.children].map(e=>e.getBoundingClientRect());$('#chain').style.top=l.length&&max(...l.map(r=>r.right))>innerWidth-215?max(...l.map(r=>r.bottom))+6+'px':''};
function updHud(){
  if(!G.run||G.phase==='over')return;wzHud();
  put('life',P.hp+'/'+P.hpMax,()=>{const o=$('#life'),was=o.children.length?+o.dataset.hp:99;o.dataset.hp=P.hp;o.classList.remove('hit');if(P.hp<was&&G.st.hurt){void o.offsetWidth;o.classList.add('hit')}$('#life').innerHTML=Array.from({length:P.hpMax},(_,i)=>LEAF(i<P.hp)).join('');$('#life').setAttribute('aria-label',`体力 ${P.hp}`)});
  if(RC){put('rcOn',true,()=>{$('#hud').classList.add('rc');$('#bossbar').hidden=false;$('#hud').classList.add('bs')});put('wave','rc'+RC.name,()=>$('#wave b').textContent=RC.name);put('left',(RC.vs?vsPlace()+'位 ':'')+'あと'+(max(0,RC.len-RC.pd)/2400).toFixed(1)+'m',v=>$('#wave span').textContent=v);put('score',clock2(RC.t),v=>$('#score').firstChild.data=v);put('br',clamp(RC.pd/RC.len,0,1).toFixed(3),v=>$('#bossbar i').style.transform=`scaleX(${v})`);put('marks',raceMarks(),v=>$('#marks').innerHTML=v);const c=G.chain>1;put('chOn',c,v=>{$('#chain').hidden=!v;if(v)chainAt()});if(c){put('ch',G.chain,v=>$('#chain span').textContent=`つなぎ${v}`);$('#chain i').style.transform=`scaleX(${clamp(G.chainT,0,1).toFixed(3)})`}put('gear','',()=>$('#gear').innerHTML='');return}
  put('rcOn',false,()=>{$('#hud').classList.remove('rc');$('#marks').innerHTML='';delete hudWas.marks});
  put('wave',G.prac?-1:G.wave+G.mode,()=>$('#wave b').textContent=G.prac?'れんしゅう':G.wave?cnt(G.wave):MD().n);
  const b=G.dir?.boss,bo=b&&!b.done&&G.phase==='play';put('left',bo?b.label():G.prac||G.dir?.def.boss||G.phase!=='play'?(G.mode==='normal'||G.prac||!G.wave?'':MD().n):'のこり'+left(),v=>$('#wave span').textContent=v);
  put('score',timed()?clock(CO?coTime():G.st.time):fmt(G.mode==='vs'?VS.sent:G.score),v=>$('#score').firstChild.data=v);
  const c=G.chain>1&&G.phase==='play';put('chOn',c,v=>{$('#chain').hidden=!v;if(v)chainAt()});if(c){put('ch',G.chain,v=>$('#chain span').textContent=`つなぎ${v} ×${stat.mult().toFixed(1)}`);$('#chain i').style.transform=`scaleX(${clamp(G.chainT,0,1).toFixed(3)})`}
  const gk=Object.keys(GEAR).filter(k=>lv(k));put('gear',gk.join(),()=>{$('#gear').innerHTML=gk.map(k=>`<span data-g="${k}">${TOOLS[k].ic}<b></b></span>`).join('');for(const k of gk)delete hudWas['g_'+k]});
  for(const k of gk){const n=GEAR[k]();put('g_'+k,n,v=>{const e=$(`#gear [data-g="${k}"]`);e.lastChild.textContent=v>0?v:'';e.classList.toggle('on',k==='hanko'?v===1:v<=0)})}
  put('bo',!!bo,v=>{$('#bossbar').hidden=!v;$('#hud').classList.toggle('bs',v)});if(bo)put('br',b.ratio().toFixed(3),v=>$('#bossbar i').style.transform=`scaleX(${v})`);
}
function pause(on,auto){
  if(VS.on&&!VS.cpu&&G.run){if(auto)return;cancelAim();$('#bRetry').hidden=true;$('#ownB').innerHTML=ownHtml();$('#whyB').hidden=true;$('#pMode').textContent=CO?'協力中は止まりません':'対戦は止まりません';show(on?'#pause':G.phase==='pick'?'#pick':null);return}      // 対戦中は、時間を止めない
  $('#bRetry').hidden=false;if(on&&(!G.run||!['play','clear'].includes(G.phase)||G.paused))return;if(!on&&!G.paused)return;
  wzOff();G.paused=on;cancelAim();A.muffle(on);if(on){$('#ownB').innerHTML=ownHtml();$('#whyB').hidden=true;$('#pMode').textContent=G.daily?'日替わり':VS.cpu?RVS[RI.i].n:MD().n;show('#pause')}else show(null);
}
const PAL2={roll:PAL_ROLL,paku:PAL_PAKU,shiki:PAL_SHIKI,kirie:PAL_KIRIE,senba:PAL_BUNDLE,printer:PAL_PRINT,page:PAL_PAGE};
function figure(cv,type){                                   // 図鑑用の小さな絵
  const z=cv.width,c=cv.getContext('2d'),k={sq:['#ee4b2b'],plane:['#5cc4f2'],frog:['#7cc75a'],shuriken:['#ee4b2b','#ffb81c'],yakko:['#ee6a4b'],kabuto:['#4a5fb0','#ffcf3a'],boat:['#b89cf0'],tsuru:['#ff8fb1'],bead:['#ffb81c']}[type]||['#ffb81c'];
  const p=type==='balloon'?PAL_BALLOON:type==='gold'?PAL_GOLD:type==='kusu'?PAL_KUSU:type==='kami'?PAL_KAMI:type==='sumo'?PAL_SUMO:type==='semi'?PAL_SEMI:type==='kitsune'?PAL_KITSUNE:type==='dan'?PAL_DAN:PAL2[type]?PAL2[type]:type==='kabuto'?[...pal2(...k).slice(0,5),'#fff6d8']:k[1]?pal2(...k):pal(k[0]),s=type==='kusu'?kusuShape(12):type==='kami'?sheetShape:type==='paku'?PAKU[1]:type==='shiki'?SHIKI[1]:type==='page'?PAGES[1]:SHAPE[type]||SHAPE[{gold:'tsuru',bead:'tsuru',boatS:'boat'}[type]];
  c.clearRect(0,0,z,z);c.save();c.translate(z/2,z/2);c.scale(z*.4,z*.4);if(['plane','frog','tsuru','gold','bead'].includes(type))c.rotate(-PI/4);if(type==='kami')c.scale(1.25,1.25);if(type==='page')c.scale(.95,.95);if(type==='kirie')c.rotate(-PI/2);if(type==='senba'){c.scale(1.1,1.1);c.translate(0,-.1)}
  c.save();c.translate(.05,.1);trace(c,s.f);c.fillStyle='rgba(0,0,0,.24)';c.fill();c.restore();paint(c,s.f,p,.03);s.deco?.(c);c.restore();
}
const HELP=[['sq',()=>touchy?META.ctl==='abs'?'切りたい所をタップすると、そこへ飛んで切る。押さえたまま指を動かすと、ねらいを決めてから切れる。虫の上で離すと、とりやめ。':'なぞった向きへねらいが出て、指を離すと切り抜ける。タップした所へも飛べる。':'マウスを長押しするとねらいが出て、離すと切り抜ける。クリックだけでも飛べる。右クリックで、とりやめ。'],
  ['bug','ねらっている間は時間がゆっくりになる。虫のまわりの輪が、続けて切れる回数。切るたびに1つ、3枚まとめて切ると全部もどる。'],
  [WAZA.nuki.ic,()=>`紙を切ると、${opt('wzp')?'左':'右'}下の丸い札のゲージがたまる。いっぱいになったら${touchy?'押すと':'、スペースキーか右クリックで'}時間が止まる。紙をぐるっと囲むと、中が全部切れる。`],
  ['plane','敵に当たる直前に飛び立つと「紙一重」。わざのゲージが、一気にたまる。'],
  ['shuriken','まとめて切るほど、2枚目は2倍、3枚目は3倍と得点がふえる。からぶりせずに切り続けると「つなぎ」の倍率も上がる。'],
  ['balloon','紙風船は切ると破裂して、まわりの紙も切ってくれる。'],['kabuto','かぶとは2回切るとたおせる。飛んでくる紙きれも切れる。'],
  ['semi','せみが鳴くと音の輪が広がる。輪にふれる前に切るか、輪を切り抜けてよける。'],
  ['kami','ふつうは、4枚ごとにボスが出て、12枚目のボスを切ればクリア。途中でやめても「つづきから」遊べる。'],
  ['bug','虫は、使うほどレベルが上がる。強さは変わらないが、「標本箱」で新しいわざと色を選べるようになる。'],
  ['frog','「レース」は、紙を切って回数をもどしながら、ゴールまで飛ぶ。黄色い切り取り線にそって飛ぶと、しばらく遠くまで飛べる。'],
  ['tsuru','「トロフィー」には、つぎの目標がならんでいる。とると、帽子やマントがもらえる物もある。「標本箱」の「着がえ」で着せられる。見た目だけで、強さは変わらない。'],
  ['yakko','「今週のお題」は、月曜日に変わる、変わりルールの12枚。「ボスラッシュ」の画面では、会ったことのあるボスを1体選んで、練習もできる。'],
  ['gold','金色の札は、めったに出ない「レア」の文房具。ボスをたおした後は、必ず1枚まざる。']];
function openHelp(){
  $('#helpList').innerHTML='';for(const[k,t]of[...HELP,...VS.can?[['kabuto','「ランキング」は、モードごと、コースごとにある。結果の画面で名前を付けると、のせられる。レースでは、上の人の分身と勝負できる。'],['yakko','「対戦・協力」は、友だちと2〜8人で遊べる。部屋を作る人だけ、ログインがいる。ひとりの時は「ライバル」と対戦できる。協力では、紙の山とボスの体力をみんなで分けあう。たおれた友だちは、名札を3回切ると助けられる。'],...WEB?[[accFace.replace('width="18" height="18"','width="44" height="44"'),'右上の「ログイン」から入ると、PC とスマホで、同じ記録の続きから遊べる。友だちと遊ぶ時の部屋も、作れるようになる。']]:[]]:[]]){const li=document.createElement('li');li.innerHTML=(k[0]==='<'?k:'<canvas width="120" height="120"></canvas>')+'<span></span>';li.lastChild.innerHTML=(typeof t==='function'?t():t).replace(/「[^」]+」/g,'<wbr><span style="white-space:nowrap">$&</span>');const c=li.firstChild;if(k[0]!=='<')k==='bug'?bugPicture(c,P.bug):figure(c,k);$('#helpList').append(li)}
  show('#help');
}

const navH=()=>view.h<=460?60:88;                              // 下の帯(標本箱・遊び方…)がふさぐ高さ
/* タイトルとモード選び: どちらも、台に置いた紙を切ってえらぶ */
const LETTERS=[
  {col:'#ee4b2b',k:[0,1,0,2,1,0],f:[[5,25,91,19,92,36,6,43],[74,24,92,20,86,72,69,72],[69,71,86,71,80,96,64,96],[46,79,66,80,64,96,46,95],[38,2,56,2,51,46,33,44],[33,43,51,45,22,99,4,90]]},
  {col:'#ffb81c',k:[1,0,0],f:[[15,8,84,20,81,37,12,25],[17,39,80,50,77,67,14,56],[9,70,91,84,88,101,6,87]]},
  {col:'#ff8fb1',k:[0,0,1],f:[[10,25,86,14,88,31,12,43],[4,56,94,44,96,61,6,74],[35,1,53,-1,70,99,52,102]]},
  {col:'#5cc4f2',k:[0,1,0,2],f:[[14,7,33,7,33,61,14,61],[65,4,85,4,85,54,65,54],[65,53,85,53,72,84,55,74],[55,73,72,83,42,101,31,87]]},
].map(l=>({col:l.col,shape:shape(l.f.map((f,i)=>[l.k[i],...f.map(v=>(v-50)/100)]))}));
function toTitle(){
  CNT()?.quit();if(VS.code)vsLeave();RC=null;RK.gh=null;RK.run++;
  Object.assign(G,{run:false,phase:'title',paused:false,wave:1,mat:MATS[0],tools:{},dir:null,ban:null,scroll:null,chain:0,freeze:0,slowT:0,spd:1,go:false,only:null,ghost:0,prac:null,touch:false,scene:'title',out:null,flip:null,vort:null,mode:MODES[META.mode]&&!MODES[META.mode].hide&&!MODES[META.mode].ura?META.mode:'normal'});
  document.documentElement.style.setProperty('--mat',G.mat.bg);BL=[];GL=[];RG=[];HZ=[];FL=[];HV=[];LHV=[];TK=[];ST=[];SH=null;Q=[];TX=[];E=[];PC=[];P.bug=dress(myBug());wzOff();wzDrop();G.omo=0;P.cape=null;Object.assign(P,{chg:0,st:'idle',inv:0,aim:null,hold:false,dash:null,open:0,ch:3,chMax:3,sh:0,lam:0,safe:0});
  $('#hud').hidden=$('#bossbar').hidden=$('#skip').hidden=true;$('#menu').hidden=false;$('#toast').classList.remove('on');show(null);boxBadge();artc=null;layout();buildTitle();A.muffle(false);A.play('title');setTimeout(()=>{if(G.phase!=='title'||G.scene!=='title'||shown||G.go||P.hold||P.st!=='idle')return;if(GOT.l.length)gotShow();else if(CNT()?.ask($('#ask')))return;
    else if(WEB&&cloud.ok&&!ACC.u&&META.plays>4&&toastT<=0)tip('acc','右上の「ログイン」から入ると、PC とスマホで、同じ記録の続きから遊べる')},600);      // ログインのことは、何回か遊んだ人に、1度だけ知らせる
}
const putStrip=(x,y,w,h,b,i,o={})=>E.push({...strip(x,y,w,h,b.t,{fs:22,...b.o}),btn:b.k,rot:(i%2?1:-1)*.012,onDie:()=>begin(b.k),...o});
const LETT=[-9,-9,-9,-9];                                   // 題字を切った時刻
function buildTitle(){
  E=[];const wide=W/H>1.02,save=store.get('save',null),sm=save?.v===1&&MODES[save.mode||'normal'],vs=VS.can||VS_SITE;
  const s=[{k:'new',t:'はじめる',o:{col:'#d2371c',ink:'#fff',sub:MODES[G.mode].n,dash:1}},sm&&{k:'save',t:'つづきから',o:{sub:`${save.mode&&save.mode!=='normal'?sm.n+' ':''}${save.mode==='rush'?rankOf(save.wave):save.wave+'枚目 '+fmt(save.score)+'点'}`,dash:1}},{k:'mode',t:'モード',o:{sub:'日替わり・ハードほか',col:'#ffc12e',dash:1}},vs&&(VS.can?{k:'vs',t:'対戦・協力',o:{sub:'友だちと・ライバルと',col:'#5cc4f2',dash:1}}:{k:'vs',t:'WEB版へ',o:{sub:'記録を持って引っこし',col:'#5cc4f2',dash:1}})].filter(Boolean),n=s.length;
  const pair0=n>3?2:n===3?1:9,rows=wide?1:n>3?3:2,B=(view.h-navH()-view.oy)/view.s,ng=META.plays>0&&nextGoals(1)[0],gh=ng&&!wide?60:0,L=wide?min(W*.2,H*.4):min(W*.42,(B-H*.2-56-(rows-1)*73-gh)/2.2);      // B=下のボタンにかからない高さ
  LETTERS.forEach((l,i)=>{const x=wide?W/2+(i-1.5)*L*1.06:W/2+(i%2-.5)*L*1.1,y=wide?H*.245:H*.035+L*.55+floor(i/2)*L*1.06,put=(o={})=>E.push({...strip(x,y,1,1,''),type:'letter',r:L,sx:1,sy:1,hw:L*.42,hh:L*.44,shape:l.shape,deco:null,info:null,pal:pal(l.col),rot:[-.05,.04,-.03,.05][i],...o,
    onDie:()=>{LETT[i]=G.clock;if(LETT.filter(t=>G.clock-t<1.3).length>3){LETT.fill(-9);ctAdd('tl');later(.5,trCheck)}if(!G.go)later(1.5,()=>{if(G.phase==='title'&&G.scene==='title'&&!G.go)put({st:'drop',dt:.6})})}});put()});      // 題字は切って遊べる。少しすると、また落ちてくる
  const h=wide?53:60,w=wide?min(216,(W-60)/n-14):min(300,W*.76),w2=min(172,W/2-26),y0=wide?H*.77:H*.035+L*2.2+H*.165+26;      // 26=虫のひげが、札の字にかからないように
  home(W/2,wide?H*(low()?.485:.555):H*.035+L*2.2+H*.052);
  s.forEach((b,i)=>{const pair=!wide&&i>=pair0,q=i-pair0,x=wide?W/2+(i-(n-1)/2)*(w+16):pair?W/2+(q-.5)*(w2+12):W/2,y=wide?y0:y0+min(i,pair0)*(h+13);putStrip(x,y,pair?w2:w,h,b,i)});      // 縦画面では、最後の2枚を横にならべる
  if(ng){const m=ng.b>1?`${fmt(ng.a)} / ${fmt(ng.b)}`:GRADE[ng.t.g]+'のトロフィー';putStrip(wide?W*.815:W/2,wide?H*.575:y0+(rows-1)*(h+13)+h/2+37,wide?min(250,W*.27):min(320,W*.8),wide?62:48,{k:'goal',t:ng.t.d,o:{fs:wide?15.5:15,sub:`つぎの目標　${m}`,col:'#ffe98a',body:1}},1,{rot:wide?.035:-.008})}
}
const home=(x,y,now=true)=>{G.home=[x,y];if(now){P.x=x;P.y=y;P.rot=P.look=PI/2;P.feel=null}};
/* モード選び。紙に書いてあるモードを切ると、そのまま始まる */
const modeCards=()=>{
  const rec=k=>{const r=META.rec[k]||{};return r.s?`${fmt(r.s)}点${k!=='endless'&&r.win?' クリア':` ${r.w}枚目`}`:'まだ記録なし'},d=rng(today()^0x5a5a),db=bugOf(dailyBug(d)),ru=META.rec.rush||{},rcr=META.rec.race||{};
  return[{k:'easy',c:'#b7dc3c',s:'はじめての人に',r:rec('easy')},{k:'normal',c:CREAM,s:'12枚目のボスを切ればクリア',r:rec('normal')},{k:'hard',c:'#d2371c',i:'#fff',s:'速い・多い・二枚重ね',r:rec('hard')},{k:'endless',c:'#2b4fa8',i:'#fff',s:'終わりなし',r:rec('endless')},
    {k:'rush',c:'#26242b',i:'#ffd23c',s:'七級から名人まで',r:ru.t9?`最速 ${clock(ru.t9)}`:ru.w?`${rankOf(ru.w)}まで`:'まだ記録なし'},{k:'race',c:'#ff7a3c',s:'ゴールまでのタイム勝負',r:rcr.n?RIDS.filter(i=>rcr['t'+i]).map(i=>medalOf(i,rcr['t'+i])[0]||'完走').join('・')||'日替わりを完走':'まだ記録なし'},{k:'daily',t:'日替わり',c:'#ff9fbd',s:`${dayTxt(today())} ${db.name}`,r:META.day.k===today()?`きょう ${fmt(META.day.s)}点`:'きょうはまだ'},{k:'week',t:'今週のお題',c:'#7a3fc0',i:'#fff',s:weekRule(weekAt()).t,r:`${weekBest()?.s?fmt(weekBest().s)+'点・':''}あと${weekLeft()}日`},...uraOn()?[{k:'ura',t:'裏',c:'#151217',i:'#ff5a3c',s:'マットの裏側',r:'大量の紙'}]:[]];
};
/* 札の下: 虫と「もどる」。すき間がせまい時は、横にならべる(虫のひげが、字にかからないように) */
function footer(y,k,t='もどる'){
  const wide=W/H>1.02,m=H-y,side=m<(wide?172:150),w=wide?170:190,b=side?H-m*.5+2:min(H-34,y+(wide?168:152));home(side?W/2-(wide?121:108):W/2,side?H-m*.5:max(y+40,b-102),false);putStrip(side?W/2+(wide?44:62):W/2,b,w,46,{k,t,o:{fs:19}},1,{st:'drop',dt:.6});
}
const low=()=>W/H>1.02&&H<430;                                // 横むきのスマホ。高さが足りないので、つめてならべる
/* 札をならべる(モード・レースのコース)。l=[{k:押した時の行き先, t:名前, s:ひとこと, r:記録, c:色, i:字の色}] */
function cardGrid(l,back){
  const wide=W/H>1.02,n=l.length,col=wide?(n>6?4:3):2,row=ceil(n/col),lo=low(),g=lo?10:wide?16:12,w=min(236,(W-36-(col-1)*g)/col),top=lo?46:wide?58:66,h=min(wide?122:128,(H-top-(lo?82:wide?128:190)-(row-1)*g)/row);
  l.forEach((m,i)=>{const c=i%col,r=floor(i/col),inRow=r===row-1?n-r*col:col;putStrip(W/2+(c-(inRow-1)/2)*(w+g),top+h/2+r*(h+g),w,h,{k:m.k,t:m.t,o:{fs:min(27,(w-26)/6,h*.31),sub:m.s,rec:m.r,col:m.c,ink:m.i,dash:1}},i,{st:'drop',dt:.45+.05*i})});
  footer(top+row*(h+g),back);
}
function buildModes(){E=[];G.scene='modes';cardGrid(modeCards().map(m=>({...m,k:m.k==='ura'?'ura':'m:'+m.k,t:m.t||MODES[m.k].n})),'back')}
function sweepOff(fn){let i=0;G.go=true;G.only=null;for(const e of E)if(!e.dead){e.onDie=null;e.off=-.025*i++}G.out={t:0,fn}}      // 台の紙を、上へはらいのける
const rebuild=()=>({modes:buildModes,courses:buildCourses,ura:buildUra,bosses:buildBosses}[G.scene]||buildTitle)();      // いまの台を、作り直す(向きを変えた時・記録が入れかわった時)
function begin(k){
  if(G.go)return;$('#menu').hidden=true;
  if(k==='mode'||k==='back'){G.go=true;later(.3,()=>sweepOff(()=>{G.go=false;if(k==='mode')buildModes();else{G.scene='title';$('#menu').hidden=false;buildTitle()}}));return}
  if(k==='vs'){G.go=true;later(.45,()=>openVs());return}
  if(k==='goal'){G.go=true;later(.4,()=>openGoal());return}
  if(k==='u:lock'){G.go=true;toast('ウルトラハードをクリアすると開く',3);later(.9,()=>{G.go=false;buildUra()});return}
  if(k==='m:rush'&&G.scene==='modes'){G.go=true;later(.3,()=>sweepOff(()=>{G.go=false;buildBosses()}));return}
  if(k==='b:?'){G.go=true;toast('ボスラッシュや、ほかのモードで会うと、選べるようになる',3);later(.9,()=>{G.go=false;buildBosses()});return}
  if(k.startsWith('b:')){G.go=true;let i=0;for(const e of E)if(!e.dead){e.onDie=null;later(.2+.04*i++,()=>kill(e,null,randCut(e)))}later(.5+.04*i,()=>fsWait(()=>pbStart(k.slice(2))));return}
  if(k==='ura'||k==='front'){G.go=true;later(.3,()=>sweepOff(()=>turnMat(k==='ura'?()=>buildUra():unUra)));return}
  if(k==='m:race'){G.go=true;later(.3,()=>sweepOff(()=>{G.go=false;buildCourses()}));return}
  G.go=true;G.only=null;let i=0;for(const e of E)if(!e.dead){e.onDie=null;later(.28+.05*i++,()=>kill(e,null,randCut(e)))}
  const m=k.startsWith('m:')?k.slice(2):'';if(m&&m!=='daily'){META.mode=G.mode=m;saveMeta()}
  if(k.startsWith('u:')){const u=k.slice(2);later(.62+.05*i,()=>fsWait(()=>newRun({mode:u})));return}
  if(k.startsWith('c:')){later(.62+.05*i,()=>fsWait(()=>startRace(+k.slice(2))));return}
  later(.62+.05*i,()=>fsWait(()=>newRun(k==='save'?{save:store.get('save',null)}:m==='daily'?{daily:true}:{mode:G.mode})));
}
