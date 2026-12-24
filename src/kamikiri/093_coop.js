
/* ---------- 15b. 協力と、ボスラッシュの対戦 ----------
   協力: 紙の山とボスの体力を、みんなで分けあう。敵は1人ずつ手元で動く(ねらっている間、自分の時間だけがゆっくりになるため、同じ敵を同じ場所には出せない)。
   そのかわり、友だちの虫はこちらのマットの上も飛んで、いっしょに切ってくれる。
   場所は、マットの長い方と短い方を 0〜1000 にして送る(横長のPCと縦長のスマホで、そのまま重なる) */
Object.assign(MODES,{
  coop:{n:'協力エンドレス',d:'',hp:1,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,hide:1},
  cobo:{n:'協力ボスラッシュ',d:'',gust:34,hp:0,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,hide:1,pk0:3},
  bv:{n:'ボスラッシュ対戦',d:'',hp:1,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,hide:1,pk0:3},
});
const RULES=[['duel','生き残り','まとめて切ると、相手に紙が届く。最後まで残った人の勝ち'],['race','レース','同じコースを飛んで、いちばん速くゴールした人の勝ち'],['boss','ボスラッシュ','同じボス5体を、先に全部たおした人の勝ち。やられたら、そのボスからもう一度'],
  ['coop','エンドレス','同じ紙の山を、みんなで切る。たおれた友だちは、名札を切ると助けられる',1],['cobo','ボスラッシュ','ボス10体と続けて戦う。ボスの体力は、みんなで1つ。人数が多いほど、ボスは強くなる',1]];
const ruleOf=k=>RULES.find(r=>r[0]===k)||RULES[0], ruleName=(k,c)=>k==='race'?'レース '+(c&&COURSE[c]?COURSE[c].n:'おまかせ'):(ruleOf(k)[3]?'協力':k==='boss'?'対戦':'')+ruleOf(k)[1];
let CO=null;                                                // 協力で遊んでいる間だけ入る
const coK=()=>CO?1+.7*(CO.k-1):1;                           // 人数に合わせて、紙の数をふやす
/* 協力ボスラッシュの強さ。人数が多いほど: ボスの体力・攻撃の段・動きの速さ・軽い紙がふえ、回復がへり、終わりの方のボスは1回で体力が2減る。
   test/cosim.js で測って決めた(うまい虫が1回通す間に、1人がたおれる回数: 2人 0.9 / 3人 1.5 / 4人 2.4 / 8人 3.4。v2.38 は3人で 0.3) */
const coBig=()=>CO?.kind==='cobo'&&CO.k>1?min(8,CO.k):0;    // 協力ボスラッシュの人数(ほかの遊びと、1人だけ残った時は0)
const bossMul=()=>CO?CO.kind==='cobo'?1+.8*(CO.k-1):coK():1, coLv=()=>min(5,coBig()), coSpd=()=>coBig()?1+.08*(min(6,coBig())-1):1, coSting=()=>coBig()&&G.wave>=max(7,12-coBig())?2:1, coHeal=()=>!coBig()||G.wave%min(3,coBig())===0;
const TEAMB=10;                                             // 協力ボスラッシュの、ボスの数(名人のあとに、規格外のプリンター)
const toN=(x,y)=>(W>H?[x/W,y/H]:[y/H,x/W]).map(v=>clamp(round(v*1000),0,1000)), toP=(a,b)=>W>H?[a*W/1000,b*H/1000]:[b*W/1000,a*H/1000];
const credit=(id,n)=>{if(CO){CO.fk+=n;CO.fr[id]=(CO.fr[id]||0)+n}};      // こちらのマットで、友だちの虫が切った枚数(その人の手がらにする)
const mine=()=>E.reduce((a,e)=>a+(!e.dead&&!e.free&&!e.boss?1:0),0), pals_=()=>Object.values(CO.f);
const coRest=()=>(CO.pool??CO.all)+pals_().reduce((a,f)=>a+(f.have||0),0)+mine();
const tell=(ev,d)=>VS.s?.emit(ev,d||{});
async function sure(ev,d,ok=()=>true){for(let i=0;i<20&&VS.on&&ok();i++){const a=await ask(ev,d);if(a.ok||a.why&&a.why!=='late'&&a.why!=='fast'&&a.why!=='none')return a;await new Promise(r=>setTimeout(r,600))}return{ok:false}}      // 届くまで、くり返す

function coStart(seed,kind){
  const l=VS.room.players.filter(p=>p.playing),me=max(0,l.findIndex(p=>p.id===VS.me));Object.assign(VS,{q:[],pow:0,wait:0,sent:0,st:0,lv:0,left:0,tail:0,on:true,list:null,co:null});
  CO={kind,k:l.length,me,pool:null,all:0,h:1,got:0,pend:0,ask:0,acc:0,last:1,hs:0,fk:0,fr:{},cross:0,f:{},t0:performance.now(),wait:false};
  l.forEach((p,i)=>{if(p.id===VS.me)return;const a=i/l.length*TAU;CO.f[p.id]={id:p.id,name:p.name,bug:lookOf(p.bug,p.c),n:[500+90*cos(a),500+160*sin(a)],x:0,y:0,rot:0,hp:p.hp,have:0,down:false,d:null,ls:null,at:-9}});
  HOOK.cut=HOOK.dead=null;HOOK.pick=()=>{VS.left=15};HOOK.tick=coTick;
  Q=[];PC=[];LAND=[];CUTS=[];show(null);G.go=true;G.run=false;G.mat=MATS[0];G.mode=kind;layout();P.x=W/2;P.y=H/2;for(const f of pals_())[f.x,f.y]=toP(...f.n);newRun({mode:kind,seed});$('#foes').hidden=false;vsFoes();if(kind==='coop')later(2.4,()=>tip('coop','友だちの虫も、こちらの紙を切ってくれる。線が続けて交わると「クロス切り」'));
}
/* 枚数の始まり。紙は、手元に並べておいた順に「もらえた分だけ」出す */
function coWave(def){
  Object.assign(CO,{pool:null,h:1,got:0,pend:0,ask:0,acc:0,last:1,done:false,dry:false,wait:false,all:def.boss?0:max(4,round(def.n*MD().cnt*coK()))});for(const f of pals_()){f.have=0;f.down=false}
  if(P.st==='dead')coUp();return def.boss?[]:makeGroups({...def,n:def.n*coK()},rng(G.seed+G.wave*7919+CO.me*131));
}
function updCo(dt){
  const d=G.dir,w=G.wave;if(!d||G.phase!=='play'||d.end)return;
  if(d.def.boss){const b=d.boss;if(!b)return;b.upd(dt);coCount();if(d.sw&&!b.done)updSwarm(d.sw,dt);if(b.done&&!CO.done){CO.done=true;CO.acc=0;sure('hit',{w,end:true},()=>G.wave===w)}return}
  if(G.ban&&G.ban.t<.8||P.st==='dead')return;const n=mine(),cap=max(5,round(d.def.cap*MD().cap*roomy()));d.t-=dt;if(n<=2)d.t=min(d.t,.3);
  if(d.gold){d.gold-=dt;if(d.gold<=0){d.gold=0;spawn('gold',0,0,{now:true})}}
  if(CO.pend)return;
  if(!d.q.length&&!CO.dry)d.q=makeGroups({...d.def,n:d.def.n*coK()},G.r);
  if(!CO.dry&&d.t<=0&&(n+d.q[0].list.length<=cap+2||!n)){d.t=d.def.gap;coTake(d.q.shift())}
  else if(CO.dry&&n<3&&(CO.ask-=dt)<=0){CO.ask=.9;coTake({list:Array(6).fill('sq'),form:'line'},true)}      // 山が空になったら、多く残っている友だちから分けてもらう
}
function coTake(g,beg){
  const w=G.wave;CO.pend=1;ask('take',{w,n:g.list.length,all:CO.all}).then(a=>{
    if(!CO||G.wave!==w)return;CO.pend=0;if(P.st==='dead')return;if(!a.ok){if(a.why!=='phase')G.dir.q.unshift(g);return}
    if(!a.n){CO.dry=true;CO.pool=0;if(beg)tell('beg',{w});return}CO.got+=a.n;if(CO.pool!==null)CO.pool=max(0,CO.pool-a.n);g.list.length=min(g.list.length,a.n);spawnGroup(g)});
}
function coShare(n){                                        // 手元の紙を、半分ほど友だちへ
  if(!CO||P.st==='dead'||G.phase!=='play'||CO.pend)return;const l=E.filter(e=>!e.dead&&!e.mark&&!e.free&&!e.boss&&e.st==='live').sort((a,b)=>hypot(b.x-P.x,b.y-P.y)-hypot(a.x-P.x,a.y-P.y)).slice(0,n);if(!l.length)return;
  for(const e of l){e.dead=true;PT.push({k:'e',x:e.x,y:e.y,z:0,vx:0,vy:-240,vz:0,rot:0,vr:0,f:0,vf:0,s:9,col:e.pal[0],t:0,life:.45})}CO.got-=l.length;tell('give',{w:G.wave,n:l.length});A.whoosh();say(W/2,30,`${l.length}枚、友だちが引き受けた`,16,{life:1.2});
}

/* ---- ボスの体力は、みんなで1つ ---- */
function coCount(){const b=G.dir?.boss;if(!b||b.done)return;const r=b.ratio();if(r<CO.last-1e-5)CO.acc+=CO.last-r;CO.last=r}      // 自分がへらした分をためておく
function coHp(h){
  const b=G.dir?.boss;CO.h=h;if(!b||b.done||G.phase!=='play')return;coCount();const x=b.ratio()-h;if(x<.004)return;
  if(b.aid)b.aid(x);else{const e=b.e;if(!e||e.dead||e.mark||e.st!=='live'||e.hp<=.6)return;e.hp=max(.6,e.hp-x*e.hpM);e.jolt=.16;e.hurt?.(randCut(e),1)}CO.last=b.ratio();
}

/* ---- 友だちの虫 ---- */
function coFly(segs){const s=[];for(const q of segs.slice(0,10))s.push(...toN(q.x1,q.y1),...toN(q.x2,q.y2));tell('fly',{s,w:round(stat.blade()),l:lv('carbon')})}
function coSee({id,s,w,l}){
  const f=CO?.f[id];if(!f||!G.run)return;const segs=[];for(let i=0;i<s.length;i+=4){const[x1,y1]=toP(s[i],s[i+1]),[x2,y2]=toP(s[i+2],s[i+3]),n=hypot(x2-x1,y2-y1);if(n>1)segs.push({x1,y1,x2,y2,dx:(x2-x1)/n,dy:(y2-y1)/n,len:n})}
  if(!segs.length)return;if(f.d)coLand(f);f.x=segs[0].x1;f.y=segs[0].y1;f.d={segs,k:0,u:0,D:Object.assign(newCut(),{hit:true,fr:id,w,ls:[[0],[0,30],[0,30,-30],[0,30,-30,60,-60]][l]||[0]})};
}
function coMove(f,dt){
  const d=f.d;if(!d)return;let go=2500*dt;while(go>0&&f.d){const s=d.segs[d.k],st=min(go,s.len-d.u,46),x=f.x,y=f.y;d.u+=st;go-=st;f.x=s.x1+s.dx*d.u;f.y=s.y1+s.dy*d.u;f.rot=atan2(s.dy,s.dx);if(G.phase==='play'&&P.st!=='dead')sweep(x,y,f.x,f.y,s.dx,s.dy,d.D);if(d.u>=s.len-.01){d.k++;d.u=0;if(d.k>=d.segs.length)coLand(f)}}
}
function coLand(f){
  const{segs,D}=f.d,e=segs[segs.length-1],n=D.list.length;f.d=null;f.x=e.x2;f.y=e.y2;f.ls=segs;f.at=G.clock;FX.push({k:'slash',segs,off:D.ls,t:0,life:.26,w:D.w*.8,c:vsCol(f.id)});
  if(G.phase!=='play')return;popAll(D.list.slice(),D,.03);if(n+(D.fl||0)>1)later(.1,()=>say(f.x,f.y-34,`${n+(D.fl||0)}枚`,17,{c:vsCol(f.id),life:.8}));if(P.ls&&G.clock-P.lat<.9)coCross(segs,P.ls);
}
/* クロス切り: 友だちと自分の線が、続けて交わった所で、まわりの紙も切れる */
function coCross(a,b){
  if(CO.cross>0||P.st==='dead'||G.phase!=='play')return;for(const p of a)for(const q of b){const z=p.dx*q.dy-p.dy*q.dx;if(abs(z)<.25)continue;const t=((q.x1-p.x1)*q.dy-(q.y1-p.y1)*q.dx)/z,u=((q.x1-p.x1)*p.dy-(q.y1-p.y1)*p.dx)/z;if(t<8||u<8||t>p.len-8||u>q.len-8)continue;
    const x=p.x1+p.dx*t,y=p.y1+p.dy*t,D=newCut();CO.cross=1.1;P.ch=P.chMax;D.hit=true;FX.push({k:'burst',x,y,r:96,t:0,life:.3});say(x,y-20,'クロス切り!',25,{c:'#ffe14a',life:1,big:true});A.chime([5,7,9]);bump(6);popAll(areaMark(x,y,96,D),D,.03);return}
}

/* ---- たおれる・助ける ---- */
function coDown(){
  const w=G.wave;cancelAim();P.st='dead';G.slowT=.7;A.tone(300,60,.7,.3);for(const e of E)if(!e.dead&&!e.boss&&!e.free){confetti(e.x,e.y,2,[e.pal[0],CREAM],150);e.dead=true;e.mark=null}BL=[];RG=[];
  CO.falls=(CO.falls||0)+1;Object.assign(CO,{got:0,pend:0,fell:true});const[a,b]=toN(P.x,P.y);sure('down',{w,a,b},()=>CO&&G.wave===w&&P.st==='dead');toast(`友だちが、あなたの名札を${tagHp(CO.falls)}回切ると、もどれる`,5);vsFoes();
}
function coUp(name){                                        // name=助けてくれた人。なければ、次の枚数で起きた
  P.st='idle';P.hp=min(P.hpMax,name?2:1);P.inv=2.4;P.safe=2.4;P.feel=null;CO.got=0;CO.pend=0;CO.dry=false;A.chime([0,2,4,7,9]);FX.push({k:'wave',x:P.x,y:P.y,r:130,t:0,life:.4});confetti(P.x,P.y,22,['#ffe14a','#fff','#c9ef5a'],220);say(P.x,P.y-36,'復活!',26,{big:true,life:1.1,c:'#c9ef5a'});if(name)toast(`${name} が助けてくれた`,3);vsFoes();
}
const tagHp=n=>CO?.kind==='cobo'?min(8,2+n):3;               // 名札を切る回数。協力ボスラッシュでは、同じ人が何度もたおれるほど、かたくなる
function tagOf(f){                                          // たおれた友だちの名札。切ると助かる
  const w=max(104,min(190,f.name.length*21+34)),e={...strip(clamp(f.x,w/2+8,W-w/2-8),clamp(f.y,44,H-92),w,52,f.name,{fs:21,sub:`あと${tagHp(f.fell||1)}回`,col:'#fffdf7',dash:1}),hp:tagHp(f.fell||1),st:'drop',dt:.6,fr:f.id};
  e.hurt=()=>{A.chime([max(2,6-e.hp)]);e.info.sub=`あと${e.hp}回`;e.sp=null};e.onDie=()=>{f.tag=null;f.saved=G.clock;say(e.x,e.y-20,'助けた!',26,{c:'#c9ef5a',big:true,life:1.1});sure('help',{id:f.id},()=>CO&&f.down)};E.push(e);return e;
}
function coTick(dt){
  if(!VS.on||!CO)return;if(CO.cross>0)CO.cross-=dt;for(const f of pals_())coMove(f,dt);
  if((CO.hs-=dt)<=0&&CO.acc>1e-5){CO.hs=.14;const d=CO.acc,w=G.wave;CO.acc=0;ask('hit',{w,d}).then(a=>{if(a.ok&&CO&&G.wave===w)coHp(a.h);else if(!a.ok&&a.why!=='phase'&&CO&&G.wave===w)CO.acc+=d})}
  if(G.phase==='play'&&P.st!=='dead')for(const f of pals_()){if(f.down&&!f.tag&&!(G.clock-f.saved<2.5)){f.tag=tagOf(f)}else if(!f.down&&f.tag){f.tag.dead=true;f.tag=null}}
  pickTick(dt,15);if((VS.st-=dt)<=0){VS.st=.34;tell('stat',{wave:G.wave,hp:P.st==='dead'?0:max(0,P.hp),left:mine(),q:CO.got,k:max(0,G.st.kills-CO.fk),f:CO.fr,m:G.st.maxN})}
}
const pickTick=(dt,s)=>{if(G.phase!=='pick')return;VS.left-=dt;$('#pickBar').hidden=false;$('#pickBar i').style.transform=`scaleX(${clamp(VS.left/s,0,1)})`;if(VS.left<=0)choose(0)};
function coPicked(){G.phase='wait';CO.wait=true;$('#pickBar').hidden=true;const w=G.wave;sure('picked',{},()=>CO?.wait&&G.wave===w)}      // 選び終わった。みんなを待つ
function coClear(n){
  if(!CO||G.wave!==n||!G.dir||G.dir.end)return;const d=G.dir,b=d.boss;d.end=true;CO.acc=0;for(const f of pals_()){f.down=false;f.have=0;if(f.tag){f.tag.dead=true;f.tag=null}}if(P.st==='dead')coUp();
  if(CO.kind==='cobo'&&n===TEAMB-1)later(2,()=>{bump(10);A.jam();toast('どこかで、紙のつまる音がする…',4)});
  if(d.def.boss)G.st.boss++;if(d.def.boss){if(b&&!b.done){b.done=true;for(let i=0;i<4;i++)later(i*.12,()=>confetti(R(.2,.8)*W,R(.2,.7)*H,22,[...G.mat.hue,'#fff'],300,2.2));A.chime([0,2,4,5,7,9])}}wipe();waveClear(d.def.boss?1.7:.95);
}
function coNext({n,k}){
  if(!CO)return;CO.k=k;CO.wait=false;if(G.phase==='pick'&&hand[0]&&hand[0]!=='happa'&&hand[0]!=='fuku')G.tools[hand[0]]=lv(hand[0])+1;Q=[];$('#pickBar').hidden=true;document.querySelectorAll('.half').forEach(h=>h.remove());show(null);A.muffle(false);startWave(n);vsFoes();
}
function coTeam({n,pool,h,l}){
  if(!CO)return;for(const[id,hp,have,down,kills,picked]of l){const f=CO.f[id];if(f){Object.assign(f,{hp,have,kills,picked});if(!down&&f.down&&!(G.clock-f.fellAt<1.5))f.down=false}}
  if(n===G.wave){CO.pool=pool;coHp(h)}CO.np=l.filter(q=>q[5]).length;CO.nn=l.length;vsFoes();
}
/* つなぎ直した後: 手元の紙は、切れた時に山へもどっている */
function coSync(r){
  if(!CO||!r.co)return;CO.got=0;CO.pend=0;CO.dry=false;for(const e of E)if(!e.boss&&!e.free)e.dead=true;const me=r.players.find(p=>p.id===VS.me);
  if(r.co.n!==G.wave){if(r.co.sub==='fight')coNext({n:r.co.n,k:r.co.k});else if(r.co.n>0){G.wave=r.co.n;G.phase='clear';G.picks=1;openPick()}}
  else if(r.co.sub==='pick'&&G.phase==='play'){if(G.dir)G.dir.end=false;coClear(G.wave)}else if(CO.wait)coPicked();
  else if(P.st==='dead'&&me&&!me.down){const[a,b]=toN(P.x,P.y),w=G.wave;sure('down',{w,a,b},()=>CO&&G.wave===w&&P.st==='dead')}
}
async function coWake(){                                     // 画面を閉じて、もどってきた時。閉じている間に進んだ分に、追いつく
  if(!CO||!VS.on||!VS.s?.connected)return;const a=await ask('join',{code:VS.code,id:VS.me,key:VS.key});if(a.ok&&CO&&VS.on&&a.state.co)coSync(a.state);
}
const coTime=()=>CO.end??(performance.now()-CO.t0)/1000;     // 協力の時計。道具を選ぶ間も進む(結果に出るタイムと同じ)
function coEnd(list,why,n){
  const kind=CO.kind,win=why==='win',s=G.st,t=CO.end=coTime(),all=list.reduce((a,p)=>a+p.kills,0),q=META.rec[kind]=META.rec[kind]||{s:0,w:0},old=q.w;VS.on=false;q.w=max(q.w,n);q.s=max(q.s,all);q.n=(q.n||0)+1;if(win){q.win=(q.win||0)+1;q.t10=min(q.t10||1e9,t)}
  ctAdd('vs');wearCt();{const h=list.find(p=>p.id===VS.me)?.helps||0;if(h)ctAdd('hp',h)}setTimeout(trCheck,6200);
  if(win&&G.dir?.def.boss)s.boss++;const up=bank(s.kills-CO.fk);if(up.b>up.a)later(6,()=>toast(grew(up),5));
  VS.co={kind,win,n,all,t,old,list,k:CO.k};cancelAim();show(null);$('#toast').classList.remove('on');BL=[];RG=[];HZ=[];G.phase='winning';if(win){if(G.dir){G.dir.end=true;if(G.dir.boss)G.dir.boss.done=true}wipe();A.play(null);A.chime([0,2,4,5,7,9,10]);for(let i=0;i<9;i++)later(.2+i*.2,()=>confetti(R(.1,.9)*W,R(.1,.8)*H,26,[...G.mat.hue,'#fff'],300,2.4))}
  later(win?.8:.4,()=>{G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,430),104,win?'全勝!':'ここまで!',{fs:52,sub:win?`${clock(t)} で${TEAMB}体`:kind==='coop'?`${n}枚目まで`:`${rankOf(n)}まで`,e:{ghost:true}})}});later(win?4.6:3.4,vsBack);
}
/* みんなに1つずつ。勝ち負けとは関係なく、よかった所をほめる */
function coTitles(l){
  const out={},used=new Set(),top=(k,f,t)=>{const m=max(...l.map(f));if(m>0){const p=l.find(p=>f(p)===m&&!used.has(p.id));if(p&&f(p)===m){used.add(p.id);out[p.id]=t(m)}}};
  top('h',p=>p.helps,m=>`命の恩人(${m}回助けた)`);top('b',p=>p.best>3?p.best:0,m=>`まとめ切り名人(${m}枚切り)`);top('k',p=>p.kills,()=>'切りまくり');for(const p of l)if(!out[p.id])out[p.id]=p.falls?'あきらめない心':'一度もたおれず';return out;
}
const coHtml=()=>{const r=VS.co,t=coTitles(r.list),c=r.kind==='coop';return`<b>${r.win?`ボス${TEAMB}体に全勝 ${clock(r.t)}`:c?`${r.n}枚目まで`:`${rankOf(r.n)}まで`}<small>${r.k}人で、紙を${fmt(r.all)}枚${r.win?'':r.n>r.old&&r.old?`。最高記録(前は${c?r.old+'枚目':rankOf(r.old)})`:''}</small></b>`+r.list.map(p=>`<span class="${p.id===VS.me?'me':''}">${esc(p.name)}<small>${t[p.id]}・${p.kills}枚</small></span>`).join('')};
function coFoes(){                                           // 上に出す、友だちのようす。人数が多い時は色と体力だけ(名前は、虫のそばに出ている)
  if($('#foes').hidden)return;const many=pals_().length>3;$('#foes').innerHTML=pals_().map(f=>`<span class="${f.down?'low':''}"><u style="--c:${vsCol(f.id)}"></u>${many&&!f.down?'':esc(f.name)}<b>${f.down?'たおれた':G.phase==='wait'||G.phase==='pick'?f.picked?'選んだ':'選んでいる':'♥'+(f.hp??4)}</b></span>`).join('');
}
function drawCo(c){
  for(const f of pals_()){const b=f.bug,z=.9*(b.big||1),op=f.d?1:0,T=f.down&&f.tag;if(T){f.x=T.x;f.y=T.y-46}c.globalAlpha=.5;putAt(c,hoop(vsCol(f.id),13),f.x,f.y,.25);c.globalAlpha=f.down?.55:.85;if(f.d){const d=f.d;for(let i=0;i<=d.k&&i<d.segs.length;i++){const s=d.segs[i];bar(c,s.x1,s.y1,s.dx,s.dy,0,i<d.k?s.len:d.u,d.D.w*.8,vsCol(f.id))}flat(c)}
    spinPic(c,pic(`gb${lookId(b)}${op}`,bugW(b),op?34:21,g=>drawBug(g,b,{open:op,jaw:.5})),f.x,f.y,f.rot,z,f.down?-z*.92:z);c.globalAlpha=1;if(!f.down)outline(c,f.name,clamp(f.x,34,W-34),f.y-34<12?f.y+36:f.y-34,16,vsCol(f.id))}
  if(P.st==='dead'&&VS.on&&G.phase==='play')outline(c,floor(G.clock*2)%2?'助けて!':'まっているよ',clamp(P.x,60,W-60),max(24,P.y-38),20,'#ffd23c');
  if(G.phase==='wait')outline(c,`ほかの人が選んでいる… ${CO.np||1} / ${CO.nn||CO.k}`,W/2,H*.42,22,'#fff');
}

/* ---- ボスラッシュの対戦 ---- 同じ種から選んだ5体を、だれがいちばん早く倒しきるか */
const BVS=[['tsuru','roll'],['sumo','paku'],['kusu','shiki'],['kirie'],['kami','senba']];
function bvStart(seed){
  const r=rng(seed^0x77);VS.bl=BVS.map(l=>l[floor(r()*l.length)]);Object.assign(VS,{q:[],pow:0,wait:0,sent:0,st:0,lv:0,left:0,tail:0,on:true,list:null,co:null,ga:0,t0:performance.now()});delete hudWas.vsW;HOOK.cut=null;HOOK.dead=bvOut;HOOK.pick=()=>{VS.left=12};HOOK.tick=bvTick;
  Q=[];PC=[];LAND=[];CUTS=[];show(null);G.go=true;G.run=false;G.mat=MATS[0];G.mode='bv';layout();P.x=W/2;P.y=H/2;newRun({mode:'bv',seed});$('#foes').hidden=false;vsFoes();
}
const bvAt=()=>VS.ga?5000:max(0,G.wave-1)*1000+(G.dir?.boss&&G.wave?round((1-(G.dir.boss.done?0:G.dir.boss.ratio()))*1000):0);
function bvTick(dt){
  if(!VS.on)return;pickTick(dt,12);if((VS.st-=dt)<=0){VS.st=.45;const d=bvAt(),me=vsMe();if(!VS.ga){tell('run',{d,u:0,ms:0});if(me)me.d=max(me.d||0,d)}vsFoes()}
  if(VS.tail){const s=max(0,ceil((VS.tail-performance.now())/1000));if(shown==='#vsWatch')put('vsW',s,v=>$('#vsWs').textContent=`あと${v}秒で、まだの人も終わりになる。`)}
}
function bvOut(){                                           // やられたら、同じボスともう一度
  later(1.5,()=>{if(!VS.on||G.mode!=='bv')return;Q=[];E=[];G.ban=null;P.st='idle';P.hp=P.hpMax;P.inv=0;P.feel=null;G.slowT=0;startWave(G.wave);toast('もう一度、同じボスと',2.6)});
}
function bvGoal(){
  const t=(performance.now()-VS.t0)/1000,q=META.rec.bv=META.rec.bv||{s:0,w:0},rec=!q.t||t<q.t;q.n=(q.n||0)+1;if(rec)q.t=t;saveMeta();VS.ga=G.clock;G.phase='winning';cancelAim();BL=[];RG=[];HZ=[];A.chime([0,2,4,5,7,9,10]);for(let i=0;i<7;i++)later(.1+i*.18,()=>confetti(R(.1,.9)*W,R(.1,.8)*H,24,[...G.mat.hue,'#fff'],300,2.4));vsGoal(t,rec);
}
