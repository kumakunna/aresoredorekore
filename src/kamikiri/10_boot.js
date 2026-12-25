/* ---------- 16. 起動 ---------- */
const sharp=()=>{view.dpr=min(2,devicePixelRatio||1,sqrt(3.3e6/(view.w*view.h)))*[1,.8,.64][view.lite];cv.width=round(view.w*view.dpr);cv.height=round(view.h*view.dpr)};
/* コマ落ちが続いたら、絵の細かさと紙ふぶきを減らす。いちばん滑らかだった時と比べるので、もともと30コマの端末では下げない */
const pace={n:0,t:0,best:99,wait:1};
function watch(ms){
  if(ms>900||document.hidden){pace.n=pace.t=0;return}
  pace.n++;pace.t+=ms;if(pace.t<1200)return;const a=pace.t/pace.n;pace.n=pace.t=0;pace.best=min(pace.best,max(a,7));
  if(opt('q')||pace.wait-->0||!G.run||G.paused||G.phase!=='play'||view.lite>1||a<max(20.5,pace.best*1.25)&&a<60)return;
  view.lite++;pace.wait=1;flushLand();const o=mat;sharp();makeMat();matc.save();matc.setTransform(1,0,0,1,0,0);matc.drawImage(o,0,0,mat.width,mat.height);matc.restore();
}
const quality=()=>{const q=opt('q');view.lite=q===2?2:q===1?0:view.lite};
function layout(){                                          // 画面の大きさに合わせる
  view.w=max(200,innerWidth);view.h=max(200,innerHeight);quality();sharp();
  const t=touchy,top=G.mode==='vs'||G.mode==='bv'||CO?82:54,m=t?18:12,iw=view.w-m*2,ih=view.h-top-(t?22:12);                // 指の時は、敵や虫が小さくなりすぎない広さにする
  if(!G.run&&G.mode==='race'&&RC){const a=iw/ih;if(a<1){W=430;H=clamp(430/a,430,870)}else{H=430;W=clamp(430*a,430,870)}}
  else if(!G.run){const a=clamp(iw/ih,.5,1.9),S=t?clamp(iw*ih/.81,2e5,CFG.area):CFG.area;W=sqrt(S*a);H=S/W}
  view.s=min(iw/W,ih/H);view.ox=(view.w-W*view.s)/2;view.oy=top+(ih-H*view.s)/2;oldMat=null;makeMat();
  if(G.run&&art){matc.save();matc.globalAlpha=.5;matc.drawImage(art,0,0,W,H);matc.restore()}
}
let fz=0;document.fonts?.addEventListener?.('loadingdone',()=>{clearTimeout(fz);fz=setTimeout(noPics,80)});      // 書体が後から届いたら、作りおきの字を作りなおす
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);const f=()=>{if(G.phase==='title'&&P.st==='dash'){rz=setTimeout(f,60);return}cancelAim();layout();if(G.phase==='title'&&!G.go)rebuild()};rz=setTimeout(f,80)});      // 紙を切りに飛んでいる間は、着くのを待つ
if(VS.can&&!window.claude){$('#bSave').hidden=false;saver={async save({filename,data}){const a=document.createElement('a'),u=URL.createObjectURL(data);a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}}}      // ふつうのサイトに置いた時の、画像の保存
let last=0,manual=false;
function frame(t){requestAnimationFrame(frame);const dt=min(.05,(t-last)/1000||0);watch(t-last);last=t;if(manual)return;updInfo(max(dt,.001));tick(dt);render();A.tick()}
/* 前の版から来た人: もう持っていた9匹までは、見つけた印を付けておく(「新」を出すのは、この版でふえた虫だけ) */
const oldBugs=()=>{oldRec(META);if(META.bugs&&Object.keys(META.bugs).length)return;META.bugs={};for(const b of BUGS.slice(0,META.plays?9:1))if(found(b))bugRec(b.id)};
/* スマホの「もどる」(ボタン・画面の端からの払い)で、遊んでいる途中に画面を出てしまわないように、1つ前へもどるだけにする。タイトルでは、ふつうに前のページへ */
if(WEB){
  let arm=false;const on=()=>{if(!arm){arm=true;try{history.pushState({kami:1},'')}catch{}}};for(const t of['pointerup','keyup'])addEventListener(t,on,true);
  addEventListener('popstate',()=>{if(!arm)return;arm=false;if(!goBack(true))history.back()});
}
function start(d){
  if(d?.mem){Object.assign(mem,d.mem);Object.assign(META,d.mem.meta||{})}oldBugs();
  toTitle();requestAnimationFrame(frame);
  vault.load().then(b=>{if(b)oldBugs();if(trBoot()||b)freshen();if(WEB){fromLink();cloud.pull().then(rkFlush)}});
  const qs=new URLSearchParams(VS.can?location.search:''),rc=qs.get('r'),vs=qs.get('vs')==='1';if(/^\d{4}$/.test(rc||'')||vs){try{history.replaceState(null,'',location.pathname)}catch{}openVs(/^\d{4}$/.test(rc||'')?rc:'')}      // 招待のリンクから来た人・ログインしてもどってきた人
  // 題字やカードで使う書体を先に読みこむ(読めなくても端末の書体で動く)
  if(document.fonts?.load){const s='カミキリはじめるつづきから日替わりモードを選ぶ対戦もどる友だちWEB版へ引っこし枚目'+Object.values(MODES).map(m=>m.n).join('')+'枚目0123456789のこりつなぎ点長押しでねらいなぞって離すと切る体力ふせん×+千羽鶴くす玉紙さまを切った勝ちぶおみごに切られた、!'+TR.map(t=>t.d).join('')+'つぎの目標トロフィー'+BUGS.map(b=>b.name).join('')+COURSE.map(c=>c.n+c.s).join('')+'コースを選ぶ最速金銀銅スタートゴール着位秒';Promise.all([document.fonts.load(`20px "Dela Gothic One"`,s),document.fonts.load(`700 20px "Zen Kaku Gothic New"`,s),document.fonts.load(`20px "Yusei Magic"`,'作品名作者材料『』紙枚ほか'+BUGS.map(b=>b.name).join(''))]).then(()=>{if(G.phase==='title'&&!G.go)layout()}).catch(()=>{})}
}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({mem}));
if(hot?.ready)hot.ready(start);else start(hot?.data??{});
window.__kami={keyOn,keyAsk,found,owned,gotWear,useLv,uraOn,godOpen,RVS,RI,RVT,rvRoom,rvStart,rvFight,openRv,rvN,ACC,openAcc,accSee,accMode,accDraw,tip,toast,bestCheck,bestOf,rkNext,TR,GOT,trCheck,gotShow,gotPop,openGoal,nextGoals,wearOn,wearNow,wearIt,lookN,lookOf,HATS,CAPES,FACES,wearPic,hasWear,attire,ctAdd,trBoot,drawBug,WEEKS,weekAt,weekNo,weekRule,weekOk,setWeek,burst,buildBosses,pbStart,pbEnd,metBoss,PBS,FS,goFull,openStat,statFun,statNote,statGrades,staAdd,bank,tagHp,coLv,bossMul,TEAMB,RK,RV,openRank,rkRes,rkBegin,rkEnd,rkFlush,rkBest,rkDraw,GODMAT,openBox,boxTag,specimen,HAKO,spawn,fireDash,WZ,WAZA,SKINS,LVS,wzGo,wzDown,wzMove,wzUp,wzCan,wzAdd,closeCall,bugLv,bugRec,dress,owned,grow,get RC(){return RC},get CO(){return CO},coSee,coHp,coClear,coNext,coDown,coUp,RULES,bvAt,COURSE,startRace,makeCourse,buildCourses,medalOf,rx:(d,u)=>rx(d,u),A,get HZ(){return HZ},get FL(){return FL},get HV(){return HV},get LHV(){return LHV},sheet,sheets,openUra,buildUra,updSpin,URA,STORM,VOX,left,BOSS,RUSH,RANK,STAGE,SONGS,KIND,inHz,VS,vsEnter,openVs,vsStart,vsEnd,vsRace,vsFoes,HOOK,get I(){return I},get RG(){return RG},get ST(){return ST},get TK(){return TK},get SH(){return SH},waveDef,deal,cloud,takeIn,vault,bugPicture,paintMat,figure,MATS,BUGS,LETTERS,trace,paint,pal,cleanMeta,cleanSave,moveLink,buildModes,begin,openSet,opt,setOpt,endPractice,assist,G,P,META,CFG,WAVES,MODES,TOOLS,RARES,COMMON,tick,render,view,store,get E(){return E},get BL(){return BL},get PC(){return PC},get Q(){return Q},get W(){return W},get H(){return H},get hand(){return hand},set manual(v){manual=v},set noPaint(v){noPaint=v},buildPath,segHit,canCut,stat,fireDash,retryBoss,choose,openPick,whyHtml,damage,kill,updHud,startWave,newRun,toTitle,finish,pause,spawn,hurt,lv,aimTo,again,openBox,openHelp,layout,begin,makeCard,artName};
}
</script>
</body>
</html>
