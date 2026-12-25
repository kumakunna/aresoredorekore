/* ---------- 14. 操作 ----------
   マウス: 長押しでねらい、離すと切る。
   指(さわった所へ): さわった所へ向かう線が出て、離すと切る。タップだけでも飛ぶ。
   指(なぞった向きへ): なぞった向きへ線が出る。どこをなぞってもよい。 */
let I=null,touchy=matchMedia('(hover:none)').matches;
const toWorld=(x,y)=>[(x-view.ox)/view.s,(y-view.oy)/view.s];
const aimTo=(x,y,more=24)=>{const dx=x-P.x,dy=y-P.y,d=hypot(dx,dy);return d<15?null:{dx:dx/d,dy:dy/d,len:min(d+more,stat.range()),fd:d,abs:true,tx:x,ty:y}};
function aimNow(){
  if(!I||P.st==='dead')return;
  const dx=I.x-I.sx,dy=I.y-I.sy,d=hypot(dx,dy);if(!I.mv&&d>9)I.mv=true;
  if(!I.touch||!G.run){P.aim=aimTo(...toWorld(I.x,I.y));return}
  if(META.ctl==='abs'||!I.mv&&I.up){const[x,y]=toWorld(I.x,I.y),a=hypot(x-P.x,y-P.y)<27?null:aimTo(x,y,44);P.aim=a&&{...assist(a),as:true,abs:true,tx:x,ty:y};return}
  if(!I.mv){P.aim=null;return}
  const far=66,g=stat.range()/62;if(d>far){I.sx=I.x-dx/d*far;I.sy=I.y-dy/d*far}      // 66pxなぞれば、いちばん遠くまで届く
  P.aim=d<10?null:assist({dx:dx/d,dy:dy/d,len:max(70,min(d*g,stat.range())),abs:false});
}
function cancelAim(){I=null;P.hold=false;P.aim=null;P.buf=null;if(!G.paused&&G.phase!=='pick')A.muffle(false)}
function letGo(){
  if(!I)return;const t=performance.now();
  if(I.touch){                                              // 離す瞬間に指がずれた分は、なかったことにする
    const q=I.tr.find(a=>t-a[0]<62);if(q&&hypot(q[1]-I.x,q[2]-I.y)<18){I.x=q[1];I.y=q[2]}I.up=t-I.t<300}
  aimNow();const a=P.aim;I=null;P.hold=false;P.aim=null;A.muffle(false);if(!a||P.st==='dead')return;
  if(P.st!=='idle'||G.run&&P.ch<1){P.buf={...a,t:G.touch?.5:.34};return}
  fireDash(a.dx,a.dy,a.len);
}
cv.addEventListener('pointerdown',e=>{
  A.unlock();const t=e.pointerType==='touch';
  if(WZ.on){if(e.button>0){wzOff();return}touchy=t;WZ.pid=e.pointerId;try{cv.setPointerCapture(e.pointerId)}catch{}wzDown(...toWorld(e.clientX,e.clientY));return}      // 切り抜きの線
  if(e.button===2&&!I&&G.run){wzGo();return}
  if(I){if(t&&I.touch)I=null;else{cancelAim();return}}      // 指が2本になったら、後からさわった方でねらう
  if(e.button>0||G.paused||G.go||P.st==='dead'||!['play','clear','title'].includes(G.phase))return;
  touchy=t;I={id:e.pointerId,touch:t,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,t:performance.now(),mv:false,up:false,tr:[]};
  try{cv.setPointerCapture(e.pointerId)}catch{}P.hold=true;P.was=0;A.muffle(true);if(P.st==='idle')aimNow();
});
cv.addEventListener('pointermove',e=>{
  if(WZ.on){if(WZ.pts&&e.pointerId===WZ.pid)for(const q of e.getCoalescedEvents?.()?.length?e.getCoalescedEvents():[e])if(WZ.on)wzMove(...toWorld(q.clientX,q.clientY));return}
  if(e.pointerType!=='touch'){P.hover=toWorld(e.clientX,e.clientY);touchy=false}
  if(!I||e.pointerId!==I.id)return;if(!I.touch&&e.buttons&2){cancelAim();return}       // 押したまま右ボタンで取り消し
  if(I.touch){I.tr.push([performance.now(),I.x,I.y]);if(I.tr.length>14)I.tr.shift()}I.x=e.clientX;I.y=e.clientY;
});
cv.addEventListener('pointerup',e=>{A.unlock();if(WZ.on){if(e.pointerId===WZ.pid)wzUp();return}if(I&&e.pointerId===I.id)letGo()});
cv.addEventListener('pointercancel',e=>{if(WZ.on&&e.pointerId===WZ.pid){wzUp();return}if(I&&e.pointerId===I.id)cancelAim()});
for(const k of['touchend','click'])document.addEventListener(k,()=>A.unlock(),{capture:true,passive:true});      // iPhone は、指をはなした時と押した時にしか、音を出させてくれない
cv.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('touchmove',e=>{if(!e.target.closest?.('.scr'))e.preventDefault()},{passive:false});
/* 1つ前へもどる(Esc と、スマホの「もどる」)。する事が無い時(タイトル)は false。hard=スマホの「もどる」 */
function goBack(hard){
  if(!$('#gotS').hidden)gotClose();
  else if(shown==='#pause'){if(hard&&(!VS.on||VS.cpu))toTitle();else pause(false)}else if(shown==='#set')closeSet();else if(shown==='#acc')closeAcc();else if(shown==='#rank')closeRank();else if(shown==='#pbEnd')pbBack();else if(shown==='#rival')closeRv();
  else if(['#help','#box','#vs','#vsSite','#stat','#goal'].includes(shown)||hard&&shown==='#result')toTitle();
  else if(!shown&&G.phase==='title'){if(G.go)return true;if(P.hold)cancelAim();else if(G.scene==='title')return false;else begin(G.scene==='modes'?'back':G.scene==='ura'?'front':'mode')}
  else if(shown&&shown.startsWith('#vs')){if(VS.cpu){if(!VS.on){rvDrop();openRv(RI.i)}}else if(hard)toast('部屋をぬける時は「ぬける」を押してね',3)}
  else if(P.hold)cancelAim();else pause(true);
  return true;
}
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&e.key!=='Escape')return;const k=e.key.toLowerCase();A.unlock();
  if(!$('#gotS').hidden){if(k==='escape'||k==='enter'&&document.activeElement?.id!=='gotA'&&document.activeElement?.tagName!=='BUTTON')gotClose();return}
  if(k==='escape'||k==='p')goBack();
  else if(k==='m'){const v=loud();if(v)META.was=[opt('mus'),opt('se')];const w=META.was||[70,80];setOpt('mus',v?0:w[0]||70);setOpt('se',v?0:w[1]||80);A.levels();toast(v?'音を消した':'音を出した',1.5)}
  else if(shown==='#pick'&&'123'.includes(k))choose(+k-1);
  else if(shown==='#pick'&&k==='r')reroll();
  else if(shown==='#result'&&k==='r')again();else if(shown==='#pbEnd'&&k==='r')pbAgain();
  else if(k===' '&&G.run&&!shown){e.preventDefault();wzGo()}
  else if(!shown&&G.phase==='title'&&!G.go&&(k==='enter'||k===' ')&&document.activeElement===document.body){const b=E.find(q=>q.btn==='new');if(b){const a=aimTo(b.x,b.y);a&&fireDash(a.dx,a.dy,a.len)}}
});
const click=(id,fn)=>$(id).addEventListener('click',()=>{A.unlock();fn()});
const again=()=>{if(VS.cpu){const i=RI.i;G.paused=false;show(null);rvStart(i);return}if(G.mode==='race'){startRace(G.course);return}RC=null;Q=[];PC=[];LAND=[];CUTS=[];if(G.mode==='pb')return pbAgain();const d=!!G.daily,mode=G.mode;G.mat=MODES[mode].ura?URA[0]:MATS[0];document.documentElement.style.setProperty('--mat',G.mat.bg);G.run=false;layout();P.x=W/2;P.y=H/2;newRun({daily:d,mode})};
click('#bPause',()=>pause(true));$('#wz').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();A.unlock();wzGo()});$('#wz').addEventListener('click',e=>{if(!e.detail){A.unlock();wzGo()}});click('#bGo',()=>pause(false));click('#bRetry',again);click('#bQuit',toTitle);
click('#bAgain',again);click('#pbAgain',pbAgain);click('#pbBack',pbBack);click('#pbTitle',toTitle);click('#bCont',retryBoss);click('#bTitle',toTitle);click('#bCopy',copyShare);click('#bSave',savePng);click('#bRe',reroll);
click('#bMore',()=>{G.endless=true;$('#hud').hidden=false;openPick()});
/* 下の帯: 押した札を切りはなしてから、その画面を開く */
const ticket=(id,fn)=>click(id,()=>{const b=$(id);if(b.classList.contains('cut'))return;A.snip(2);buzz(8);if(calm){fn();return}b.classList.add('cut');setTimeout(()=>{b.classList.remove('cut');if(G.phase==='title'&&!G.go)fn()},150)});
ticket('#bBox',()=>openBox());click('#bBoxX',toTitle);ticket('#bGoal',openGoal);click('#bGoalX',toTitle);ticket('#bStat',openStat);click('#bStatX',toTitle);ticket('#bRank',()=>openRank());ticket('#bHelp',openHelp);click('#bHelpX',toTitle);click('#skip',()=>G.prac&&endPractice());
ticket('#bAcc',()=>openAcc());click('#bAccX',()=>closeAcc());click('#bAccOut',accOut);click('#setAcc',()=>openAcc('#set'));click('#vsLogin',()=>{META.name=$('#vsName').value.trim();saveMeta();openAcc('#vs')});ticket('#bSet',openSet);click('#bSet2',openSet);click('#bSetX',closeSet);click('#setOut',outCode);ticket('#bShare',()=>shareGame());click('#bInst',async()=>{if(!inst)return;const q=inst;inst=null;q.prompt();const r=await q.userChoice.catch(()=>null);if(r?.outcome==='accepted')$('#appBox').hidden=true;else inst=q});click('#setLoad',inCode);click('#setWipe',wipeAll);click('#setDef',()=>{META.set={};META.ctl='abs';saveMeta();A.levels();applySet('q');applySet('mat');noPics();const f=setFrom;openSet();setFrom=f;setMsg('最初の設定にもどした')});
click('#vsMake',()=>vsEnter('create'));click('#vsGoIn',()=>vsEnter('join'));click('#vsX',toTitle);click('#vsCpu',()=>{RI.res=null;openRv()});click('#rvGo',()=>rvStart(RI.at));click('#rvX',()=>closeRv());click('#vsSiteX',toTitle);click('#vsLeave',toTitle);click('#vsQuitB',toTitle);
$('#vsRule').addEventListener('click',e=>{const b=e.target.closest('button'),r=VS.room;if(!b||b.disabled||!r)return;A.unlock();A.snip(1);ask('rule',{kind:b.dataset.kind||r.kind,course:b.dataset.course===undefined?r.course:+b.dataset.course})});
click('#vsReady',()=>ask('ready',{on:!vsMe()?.ready}));click('#vsLink',()=>copyTo($('#vsLink'),`${location.origin}/kamikiri/?r=${VS.code}`,'リンクをコピー'));click('#vsCopy',()=>copyTo($('#vsCopy'),VS.code,'番号をコピー'));click('#vsNo',()=>copyTo($('#vsCopy'),VS.code,'番号をコピー'));
for(const q of['#vsName','#vsCode'])$(q).addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&!e.isComposing)vsEnter($('#vsCode').value?'join':'create')});
$('#cards').addEventListener('click',e=>{const b=e.target.closest('.card');if(b&&!b.classList.contains('half')){A.unlock();choose(+b.dataset.i)}});
/* 全画面。ブラウザは、触られた時にしか全画面にできないので、タイトルで最初に触った時にする。自分で戻した人には、くり返さない */
const FS={no:false,own:false,t:-9e9,ch:-9e9,hid:-9e9}, fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement||null, fsCan=()=>!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
function goFull(){const e=document.documentElement,f=e.requestFullscreen||e.webkitRequestFullscreen;if(!f||fsEl())return;const no=()=>{FS.t=-9e9};FS.t=performance.now();try{f.call(e,{navigationUI:'hide'})?.catch?.(no)}catch{no()}}
const offFull=()=>{if(!fsEl())return;FS.own=true;(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)};
const fsBusy=()=>{const n=performance.now();return n-FS.t<1300&&FS.ch<FS.t||n-FS.ch<300}, fsWait=fn=>fsBusy()?later(.1,()=>fsWait(fn)):fn();      // 切りかわる途中に始めると、広さがずれるので待つ
for(const k of['pointerup','click','keydown'])document.addEventListener(k,e=>{if(G.phase!=='title'||FS.no||!opt('fs')||!fsCan()||fsEl()||performance.now()-FS.t<1300||e.key==='Escape'||e.target.closest?.('#bHome,[data-k=fs]'))return;goFull()},true);
for(const k of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(k,()=>{const n=performance.now();FS.ch=n;if(fsEl())return;if(!FS.own&&!document.hidden&&n-FS.hid>1500)FS.no=true;FS.own=false;if(G.run)pause(true)});
document.addEventListener('visibilitychange',()=>{FS.hid=performance.now()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause(true,true);A.c?.suspend?.()}else{A.c?.resume?.();if(CO)coWake()}});
addEventListener('blur',()=>opt('blur')&&pause(true,true));

