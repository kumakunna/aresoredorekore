/* ケタちがい ── 操作・ボタン・起動 */

const $=id=>document.getElementById(id);
const UI={
  show(s){ document.body.dataset.state=s; if(s==='title'||s==='result') this.refresh(); if(s==='result') this.unlockNews(); if(s!=='result') $('news').hidden=true; },
  refresh(){ const n=Save.found; $('bookcount').textContent=$('bookcount2').textContent=`${n}/${WORDS.length}`; $('mute').textContent=Sound.muted?'音 なし':'音 あり'; $('mute').setAttribute('aria-pressed',String(!Sound.muted)); $('mute2').textContent=$('mute').textContent; $('mute2').setAttribute('aria-pressed',String(!Sound.muted)); $('buzz').textContent=Save.d.buzz?'ふるえ あり':'ふるえ なし'; $('buzz').setAttribute('aria-pressed',String(!!Save.d.buzz)); $('buzz').hidden=!navigator.vibrate; ladder(); sideWords(); },
  unlockNews(){ const now=Object.keys(SKINS).filter(k=>Save.found>=SKINS[k].need), had=G.skinsHad||[]; const fresh=now.filter(k=>!had.includes(k)); G.skinsHad=now; const el=$('news'); if(fresh.length){ this.say(`新しいはさみ「${SKINS[fresh[fresh.length-1]].name}」が使えます`); } else el.hidden=true; },
  /* 結果画面の下に、ひとこと出す */
  say(text){ const el=$('news'); el.textContent=text; el.hidden=false; clearTimeout(this.nt); this.nt=setTimeout(()=>{ el.hidden=true; },5200); document.documentElement.style.setProperty('--bar',$('end').offsetHeight+'px'); }
};

/* ---------- 指・マウス ---------- */
const toPage=e=>({x:(e.clientX-view.ox)/view.s-PX,y:(e.clientY-view.oy)/view.s-PY});
let pid=null, arm=false, touchAt=-1e9; /* 指で遊んでいるときに混ざる、にせのマウス移動は無視する */
const onStart=p=>{ const f=G.sheet&&G.sheet.food.find(q=>q.kind==='start'&&!q.cut); return f&&Math.abs(p.x-f.x)<82&&Math.abs(p.y-f.y)<86; };
cvs.addEventListener('pointerdown',e=>{
  if(e.button>0) return; e.preventDefault(); Sound.unlock(); if(e.pointerType!=='mouse') touchAt=performance.now(); if(G.paused){ resume(); return; } if(G.state!=='play'&&G.state!=='title') return;
  G.touched=true; G.mouse=e.pointerType==='mouse'; pid=e.pointerId; try{ cvs.setPointerCapture(pid); }catch(_){} G.down=true; const p=toPage(e); arm=G.state==='title'&&onStart(p); if(!arm) G.path.push({...p,tap:true}); else { G.px=p.x; G.py=p.y; G.lx=p.x; G.ly=p.y; }
});
cvs.addEventListener('pointermove',e=>{
  if(G.state!=='play'&&G.state!=='title') return; const mouse=e.pointerType==='mouse'; if(mouse?performance.now()-touchAt<4000:(touchAt=performance.now(),false)) return; if(G.down?e.pointerId!==pid:!mouse) return; G.touched=true; const L=e.getCoalescedEvents?e.getCoalescedEvents():[]; for(const q of (L.length?L:[e])){ const p=toPage(q); G.path.push({...p,cut:G.down}); if(G.down&&G.state==='title'&&onStart(p)) arm=true; } if(G.path.length>400) G.path.splice(0,G.path.length-400);
});
function up(e){ if(e.pointerId!==pid) return; G.down=false; pid=null; Sound.unlock(); if(arm&&G.state==='title') beginCut(); arm=false; }
cvs.addEventListener('pointerup',up); cvs.addEventListener('pointercancel',e=>{ if(e.pointerId===pid){ G.down=false; pid=null; arm=false; } });
cvs.addEventListener('contextmenu',e=>e.preventDefault()); document.addEventListener('touchmove',e=>{ if(e.target===cvs) e.preventDefault(); },{passive:false});
document.addEventListener('pointerup',()=>Sound.unlock(),true);

/* 「1」を切る → 1面が飛んできて開始 */
function beginCut(){
  if(G.state!=='title') return; const f=G.sheet.food.find(q=>q.kind==='start'); if(!f||f.cut) return; f.cut=true; G.state='title'; G.sheet.punch(f); G.snap=1; Sound.cut(0,true); Sound.rank(0,true); kick(0,190,.7); confetti(f.x,f.y,34); const cell=Atlas.make('1',{font:'dela',color:C.red,bg:C.white}); G.starting=setTimeout(()=>{ G.starting=0; startRun(cell); },REDUCED?120:330);
}
function again(){ if(G.state!=='result'||!G.landed) return; Sound.unlock(); Sound.ui(); closeBook(); G.sheet=null; startRun(); }

/* ---------- キーボード ---------- */
addEventListener('keydown',e=>{ if(e.metaKey||e.ctrlKey||e.altKey) return; const k=e.key.toLowerCase(); if(k==='escape'){ closeBook(); closeHow(); return; } if($('book').open||$('how').open) return; if(k==='m'){ toggleMute(); } else if(k==='r'&&G.state==='result'){ again(); } });
$('go').addEventListener('click',()=>{ Sound.unlock(); beginCut(); });
$('again').addEventListener('click',again);
function toggleMute(){ Sound.unlock(); Sound.mute(!Sound.muted); Save.d.mute=Sound.muted; Save.put(); UI.refresh(); }
$('mute').addEventListener('click',toggleMute);
$('buzz').addEventListener('click',()=>{ Save.d.buzz=!Save.d.buzz; Save.put(); buzz(40); UI.refresh(); }); $('mute2').addEventListener('click',toggleMute);

/* ---------- 一時停止（別の画面に移ったとき） ---------- */
document.addEventListener('visibilitychange',()=>{ const a=Sound.ctx(); if(document.hidden){ G.down=false; pid=null; if(G.state==='play'){ G.paused=true; $('pause').hidden=false; } if(a) a.suspend().catch(()=>{}); } else if(a&&!G.paused) a.resume().catch(()=>{}); });
function resume(){ G.paused=false; $('pause').hidden=true; Sound.unlock(); }
$('pause').addEventListener('click',resume);

/* ---------- スクラップ帳 ---------- */
function wordZeros(w){ for(const [g,z] of ZEROS_OF_WORD) if(w.includes(g)) return z; let z=0,d=0; for(const ch of w){ if(ZEROS_OF[ch]) z=Math.max(z,ZEROS_OF[ch]); else if(DIGIT_OF[ch]) d=1; } return z||d; }
function openBook(){
  const L=$('words'); L.textContent=''; const ws=WORDS.map(w=>[w,wordZeros(w)]).sort((a,b)=>b[1]-a[1]||a[0].length-b[0].length); for(const [w,z] of ws){ const li=document.createElement('li'), got=Save.d.words[w]; if(got){ for(const ch of w){ const hit=ZEROS_OF[ch]||DIGIT_OF[ch]||ZEROS_OF_WORD.some(q=>w.includes(q[0])); const s=document.createElement(hit?'b':'span'); s.textContent=ch; li.append(s); } const i=document.createElement('i'); i.textContent=`${z}桁`; li.append(i); } else { li.className='no'; li.textContent='＿'.repeat(w.length); const i=document.createElement('i'); i.textContent=z>=8?`${z}桁`:'？'; li.append(i); } L.append(li); }
  $('booklead').textContent=Save.found?`${WORDS.length}個のうち${Save.found}個。数の字がかくれていることばを切ると、ここに貼られます。`:'数の字は、ふつうのことばの中にもかくれています。見つけて切ると、ここに貼られます。';
  const S=$('skins'); S.textContent=''; for(const k in SKINS){ const q=SKINS[k], ok=Save.found>=q.need, b=document.createElement('button'); b.type='button'; b.disabled=!ok; b.setAttribute('aria-pressed',String(Save.d.skin===k)); const cv=makeCanvas(132,150), c=cv.getContext('2d'); c.scale(1.35,1.35); c.translate(48,60); if(ok) drawScissors(c,.44,k); else { c.font='46px '+FACE.dela; c.textAlign='center'; c.fillStyle=C.faint; c.fillText('?',0,18); } const t=document.createElement('span'); t.textContent=ok?q.name:`あと${q.need-Save.found}個で使える`; b.append(cv,t); b.addEventListener('click',()=>{ Save.d.skin=k; Save.put(); Sound.unlock(); Sound.cut(0,true); for(const o of S.children) o.setAttribute('aria-pressed',String(o===b)); }); S.append(b); }
  const d=$('book'); if(!d.open){ if(d.showModal) d.showModal(); else d.setAttribute('open',''); } d.scrollTop=0; Sound.paper();
}
function closeBook(){ const d=$('book'); if(d.open){ if(d.close) d.close(); else d.removeAttribute('open'); } }
$('openbook').addEventListener('click',()=>{ Sound.unlock(); openBook(); }); $('openbook2').addEventListener('click',()=>{ Sound.unlock(); openBook(); }); $('closebook').addEventListener('click',()=>{ Sound.ui(); closeBook(); }); $('book').addEventListener('click',e=>{ if(e.target===$('book')) closeBook(); });

/* ---------- 遊び方 ---------- 横に広い画面の「手口のまとめ」と同じ中身を出す。スマホには、あの紙が無い */
function openHow(){ const d=$('how'); if(!d.querySelector('dl')) d.insertBefore(document.querySelector('#left dl').cloneNode(true),$('lesson')); if(!d.open){ if(d.showModal) d.showModal(); else d.setAttribute('open',''); } d.scrollTop=0; Sound.unlock(); Sound.paper(); }
function closeHow(){ const d=$('how'); if(d.open){ if(d.close) d.close(); else d.removeAttribute('open'); } }
for(const k of ['openhow','openhow2']) $(k).addEventListener('click',openHow);
$('closehow').addEventListener('click',()=>{ Sound.ui(); closeHow(); }); $('how').addEventListener('click',e=>{ if(e.target===$('how')) closeHow(); });
$('lesson').addEventListener('click',()=>{ if(G.state==='title'?G.starting:G.state!=='result'||!G.landed) return; closeHow(); Sound.unlock(); Sound.ui(); G.sheet=null; startRun(undefined,true); });

/* ---------- 横に広い画面の両わき ---------- */
function ladder(){ const L=$('ladder'); if(!L.children.length){ for(let i=RANKS.length-1;i>=0;i--){ const li=document.createElement('li'), b=document.createElement('b'), s=document.createElement('span'); b.textContent=RANKS[i].k; s.textContent=`${RANKS[i].n}桁`; li.append(b,s); if(i===RANK_GOAL) li.className='goal'; li.dataset.i=i; L.append(li); } } const r=G.state==='title'?RANKS.reduce((a,q,i)=>Save.d.best>=q.n?i:a,-1):G.rank; if(ladder.last===r) return; ladder.last=r; for(const li of L.children){ li.classList.toggle('on',+li.dataset.i===r); li.classList.toggle('done',+li.dataset.i<r); } }
function sideWords(){ const n=G.stat?G.stat.found:0; $('sidefound').textContent=G.state==='result'?`今回見つけた、かくれた数の字 ${n}個`:''; }

/* ---------- 号外を画像で保存 ---------- */
const SAVE_NG={declined:'保存をやめました',rate_limited:'少し待ってから、もう一度押してください',host_unavailable:'このアプリでは保存できません。ブラウザで開くと保存できます'};
let saver=null; if(window.claude&&claude.use) claude.use('downloads').then(d=>{ if(d){ saver=d; $('save').hidden=false; } }).catch(()=>{});
$('save').addEventListener('click',async()=>{ if(!saver||!G.result) return; const src=G.result.sh.cv, cv=makeCanvas(src.width+48,src.height+48), c=cv.getContext('2d'); c.fillStyle=C.mat; c.fillRect(0,0,cv.width,cv.height); c.drawImage(src,24,24); const blob=await new Promise(r=>cv.toBlob(r,'image/png')); try{ await saver.save({filename:`ketachigai-${G.result.n}keta.png`,data:blob}); }catch(e){ const code=e&&e.code; UI.say(SAVE_NG[code]||'この画面では保存できません'); if(code!=='declined'&&code!=='rate_limited') $('save').hidden=true; } });

/* ---------- 起動 ---------- */
let last=0; const pace={n:0,s:0};
/* 重い端末では、絵の細かさを自動で落として動きを優先する */
function keepPace(raw){ if(G.state!=='play'||raw>.25) return; pace.n++; pace.s+=raw; if(pace.n<50) return; const avg=pace.s/pace.n; pace.n=pace.s=0; if(avg>.024&&view.dpr>1.3){ view.cap=Math.max(1.25,view.dpr*.76); layout(); } }
function frame(t){ const raw=Math.max(0,(t-last)/1000)||0, real=Math.min(.05,raw); last=t; if(!G.paused) keepPace(raw); if(!G.paused){ update(real); render(); if(document.body.classList.contains('wide')&&G.state==='play') ladder(); } requestAnimationFrame(frame); }
let rz=0; addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(()=>{ layout(); if(G.state!=='boot') render(); },60); });
/* 新しい版に差しかわって読み直されても、記録を引きつぐ（localStorage が使えない環境のための保険） */
function carryOver(){ try{ const hot=window.claude&&claude.hot; if(!hot) return; if(hot.snapshot) hot.snapshot(()=>({save:Save.d}));
  const take=d=>{ const v=d&&d.save; if(!v||typeof v!=='object'||!(v.runs>Save.d.runs)) return; Object.assign(Save.d,v); if(!SKINS[Save.d.skin]) Save.d.skin='classic'; Save.put(); Sound.mute(!!Save.d.mute); if(G.state==='title'||G.state==='result') UI.refresh(); if(G.state==='title') G.shown=Save.d.best; };
  if(hot.ready) hot.ready(take); else take(hot.data); }catch(e){} }
async function boot(){
  Save.load(); carryOver();
  Sound.mute(!!Save.d.mute); G.skinsHad=Object.keys(SKINS).filter(k=>Save.found>=SKINS[k].need);
  try{ await Promise.race([Promise.all(['KBody','KMin','KGo','KDela','KPop','KHand'].map(f=>document.fonts.load('20px '+f,'あ0一'))),new Promise(r=>setTimeout(r,6000))]); }catch(e){}
  resetMetrics(); layout(); Atlas.init(); toTitle(); document.body.classList.add('ready'); if(window.BoxCount) BoxCount.ask($('ask')); setTimeout(Sound.buildSlowly,60); requestAnimationFrame(t=>{ last=t; frame(t); });
}
boot();
