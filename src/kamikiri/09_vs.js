/* ---------- 15. 対戦 ----------
   友だちどうしの部屋対戦。遊びは1人ずつ手元で動き、サーバーは部屋・合図・送った紙だけを受け持つ。
   「あつまれ」のサーバーに置いた版(/kamikiri/)でだけ使える。 */
const VS_SITE='https://aresoredorekore.duckdns.org/kamikiri/';     // 対戦できる版の置き場所(空にすると、ほかに置いた版では入口を出さない)
const VS={can:/^https?:$/.test(location.protocol)&&/\/kamikiri(\/|$)/.test(location.pathname),s:null,me:'',key:'',code:'',room:null,q:[],pow:0,wait:0,sent:0,st:0,lv:0,left:0,on:false,end:0,why:''};
const PAL_NEWS=['#cfc9bb','#e9e4d8','#aaa493','#f7f3ea'];     // 相手から届く紙(新聞紙)
MODES.vs={n:'対戦',d:'',hp:0,spd:1,cnt:1,cap:1,mul:1,ply:0,L:0,hide:1};
const vsDef=n=>{const d=n>8?deep(n-8):WAVES[[2,3,5,6,7,9,10,11][n-1]];return{...d,n:round(d.n*.6),gap:d.gap*.9}};
/* 同じ名前の人には、サーバーが ②③④⑤⑥⑦⑧ を付ける(ここに書いておくと、書体にも入る) */
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`), vsMe=()=>VS.room?.players.find(p=>p.id===VS.me);
const vsNote=t=>{const e=$('#vsNote');e.textContent=t||'';e.hidden=!t};
const ask=(ev,d)=>new Promise(r=>{if(!VS.s)return r({ok:false});const t=setTimeout(()=>r({ok:false,why:'late'}),6000);VS.s.emit(ev,d||{},a=>{clearTimeout(t);r(a||{ok:false})})});
const WHY={none:'その番号の部屋は見つからない',full:'満員(8人)で入れない',empty:'名前を入れてね',long:'名前は8字まで',blocked:'この名前は使えない。ほかの名前にしてね',busy:'いま部屋がいっぱい。少し待ってからもう一度',late:'返事が来ない。電波のよい所でもう一度',login:'部屋を作るには、ログインがいる',many:'開いている部屋が多すぎる。使っていない部屋から出てね',stopped:'このアカウントは、いま使えない'};

function vsLoad(){                                          // つなぐための部品は、対戦する時だけ読みこむ
  if(window.io)return Promise.resolve();return new Promise((ok,ng)=>{const s=document.createElement('script');s.src='/socket.io/socket.io.js';s.onload=ok;s.onerror=()=>ng(new Error('load'));document.head.append(s)});
}
async function vsConnect(){
  if(VS.s)return;await vsLoad();vsHook(VS.s=window.io('/kamikiri',{reconnectionDelay:500,reconnectionDelayMax:2500}))      // はじめはふつうの通信でつなぎ、使えれば WebSocket に乗りかえる(WebSocket を止めている回線でも遊べる)
}
/* 相手(部屋のサーバーか、ライバル)からの知らせを聞く */
function vsHook(s){
  s.on('connect',async()=>{                                  // つなぎ直したら、同じ席へもどる。席がもう無ければ、入り直す
    if(!VS.code||!VS.me)return;const code=VS.code;let a=await ask('join',{code,id:VS.me,key:VS.key});if(a.ok&&CO&&VS.on)coSync(a.state);if(a.ok||VS.code!==code)return;
    if(a.why==='late')return vsGone(WHY.late);a=await ask('join',{code,name:META.name,bug:myBug().id,c:lookN()});if(VS.code!==code)return;if(!a.ok)return vsGone(a.why==='none'?'部屋がなくなった':WHY[a.why]||WHY.late);
    if(VS.on){vsQuit();G.phase='over';$('#hud').hidden=$('#bossbar').hidden=true}VS.me=a.id;VS.key=a.key;VS.room=a.state;show('#vsRoom');vsLobby(true);toast('切れている間に席が空いたので、入り直した',4)});
  s.on('disconnect',()=>{if(VS.code)toast('つながりが切れた。つなぎ直している…',6)});
  s.on('state',r=>{const o=VS.room;VS.room=r;if(o&&o.code===r.code&&(o.kind!==r.kind||o.course!==r.course)&&shown==='#vsRoom'&&r.players[0]?.id!==VS.me){toast(`遊び方が「${ruleName(r.kind,r.course)}」に変わった。よければ、準備OKをもう一度`,4);A.snip(1)}
    if(r.phase==='lobby'){
      if(shown==='#vsGo'||RC?.vs&&RC.st==='ready'){vsBack();toast('だれかが抜けたので、もう一度そろえよう',3)}
      else if(VS.on){clearTimeout(VS.tm);VS.tm=setTimeout(()=>{if(VS.on&&VS.room?.phase==='lobby'){vsBack();toast('切れている間に、対戦が終わった',4)}},1600)}}      // 決着の知らせを聞きのがした時
    if(CO&&VS.on)for(const id in CO.f)if(!r.players.some(p=>p.id===id&&p.playing)){if(CO.f[id].tag)CO.f[id].tag.dead=true;delete CO.f[id]}
    vsLobby();vsFoes()});
  s.on('count',({ms,seed,kind,course})=>kind==='race'?vsRace(course,seed,ms):vsCount(ms));s.on('go',({seed,kind,course})=>{if(!vsMe()?.playing)return;if(kind==='boss')return bvStart(seed);if(kind==='coop'||kind==='cobo')return coStart(seed,kind);if(kind!=='race')return vsStart(seed);if(!RC?.vs||RC.st!=='ready')vsRace(course,seed,0);RC.w=0});
  s.on('run',({id,d,u,ms})=>{const p=VS.room?.players.find(p=>p.id===id);if(p)p.d=max(p.d||0,d);if(RC?.vs&&p){const f=RC.foe[id],t=performance.now(),k=f?clamp((t-f.at)/max(1,f.ms),0,1):1;RC.foe[id]={bug:p.bug,c:p.c,name:p.name,d0:f?lerp(f.d0,f.d,k):0,u0:f?lerp(f.u0,f.u,k):.5,d,u,ms:max(60,ms),at:t}}vsFoes()});
  s.on('fin',({id,name,ms,rank,left})=>{if(left&&!VS.tail)VS.tail=performance.now()+left;const p=VS.room?.players.find(p=>p.id===id);if(p){p.ms=ms;p.rank=rank}if(id!==VS.me){toast(`${name} がゴール(${rank}位 ${clock2(ms/1000)})`,3);A.chime([4,5,7])}vsFoes()});
  s.on('in',({n,name})=>{VS.q.push({n,t:2.8,name});A.tone(520,390,.14,.18,{type:'triangle'})});
  s.on('live',l=>{for(const[id,hp,wave,left,q]of l){const p=VS.room?.players.find(p=>p.id===id);if(p)Object.assign(p,{hp,wave,left,q})}vsFoes()});
  s.on('down',({id,name,rank})=>{if(id!==VS.me){toast(RC?.vs||CO||G.mode==='bv'?`${name} がぬけた`:`${name} が力つきた(${rank}位)`,3);A.chime([4,2,0])}});
  s.on('sudden',({lv,ms})=>vsSudden(lv,ms));
  s.on('end',({list,why,n})=>CO&&VS.on?coEnd(list,why,n):vsEnd(list,why));
  s.on('wave',coNext);s.on('clear',({n})=>coClear(n));s.on('team',coTeam);s.on('aid',({h})=>{if(CO)coHp(h)});s.on('fly',coSee);s.on('share',({n})=>coShare(n));s.on('rank',rkTeam);
  s.on('fell',({id,name,a,b})=>{const f=CO?.f[id];if(!f)return;f.down=true;f.fell=(f.fell||0)+1;f.fellAt=G.clock;f.d=null;[f.x,f.y]=toP(a,b);toast(`${name} がたおれた。名札を${tagHp(f.fell)}回切ると助けられる`,4);A.chime([4,2,0]);vsFoes()});
  s.on('up',({id,by,name})=>{if(!CO)return;if(id===VS.me){if(P.st==='dead')coUp(name);return}const f=CO.f[id];if(!f)return;f.down=false;f.hp=2;if(f.tag){f.tag.dead=true;f.tag=null}if(by!==VS.me)toast(`${name} が ${f.name} を助けた`,2.6);vsFoes()});
}
const copyTo=async(b,t,back)=>{let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch{const i=document.createElement('textarea');i.value=t;i.style.cssText='position:fixed;opacity:0';document.body.append(i);i.select();try{ok=document.execCommand('copy')}catch{}i.remove()}b.textContent=ok?'コピーした':'コピーできなかった';clearTimeout(b.ct);b.ct=setTimeout(()=>b.textContent=back,1600)};
/* 部屋を作るのは、ログインしている人だけ(決まりはサーバーの host-gate.js)。押してから断られるより、先に分かるように */
const vsDoor=()=>{$('#vsMake').hidden=!ACC.u;$('#vsLog').hidden=!!ACC.u};
/* だれとしてつなぐかは、つないだ時に決まる。ログインが変わったら、つなぎ直す */
const vsAgain=()=>{vsDoor();if(VS.s&&!VS.code&&!VS.ent){VS.s.close();VS.s=null;if(shown==='#vs')vsConnect().catch(()=>{VS.s=null})}};
async function openVs(code){
  if(!VS.can){$('#vsOpen').href=moveLink();show('#vsSite');return}
  G.go=true;$('#vsName').value=META.name||'';$('#vsCode').value=code||'';vsNote('');vsDoor();show('#vs');
  try{await vsConnect()}catch{VS.s=null;vsNote('対戦のサーバーにつながらない。少し待ってからもう一度')}
}
async function vsEnter(ev){
  const name=$('#vsName').value.trim(),code=$('#vsCode').value.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)).replace(/\D/g,'');META.name=name;saveMeta();
  if(ev==='join'&&code.length!==4){vsNote('4けたの部屋番号を入れてね');return}
  vsNote('つないでいる…');VS.ent=1;try{await vsConnect()}catch{}const a=await ask(ev,{name,code,bug:myBug().id,c:lookN()});VS.ent=0;
  if(!a.ok){if(a.why==='login'){accSee(null);cloud.pull()}vsNote(WHY[a.why]||'つながらない。もう一度ためしてね');return}
  VS.me=a.id;VS.key=a.key;VS.code=a.code;VS.room=a.state;VS.list=VS.co=null;vsNote('');show('#vsRoom');vsLobby(true);
}
function vsLobby(first){
  const r=VS.room;if(!r||shown!=='#vsRoom'&&!first)return;const me=vsMe(),on=r.players.filter(p=>p.on),url=`${location.origin}/kamikiri/?r=${r.code}`;
  if($('#vsNo').textContent!==r.code){$('#vsNo').textContent=r.code;const put=()=>{$('#vsQr').innerHTML=window.QR?window.QR.toSvg(url,{}):''};if(window.QR)put();else{const s=document.createElement('script');s.src='/js/qr.js';s.onload=put;document.head.append(s)}}
  $('#vsList').innerHTML=r.players.map(p=>`<li class="${p.on?'':'off'}"><canvas width="120" height="120" data-b="${esc(p.bug)}" data-c="${+p.c||0}"></canvas><b>${esc(p.name)}${p.id===VS.me?'<small>(あなた)</small>':''}</b><span>${p.win?`${p.win}勝`:''}</span><i class="${p.ready?'ok':''}">${!p.on?'切れた':r.phase!=='lobby'&&p.playing?ruleOf(r.kind)[3]?'協力中':'対戦中':p.ready?'準備OK':'準備中'}</i></li>`).join('');
  for(const c of document.querySelectorAll('#vsList canvas'))bugPicture(c,lookOf(c.dataset.b,c.dataset.c));
  {const h=r.players[0]?.id===VS.me&&r.phase==='lobby',b=(t,on,d)=>`<button type="button" ${d} aria-pressed="${on}"${h?'':' disabled'}>${t}</button>`,row=co=>`<div class="ruleR"><span>${co?'協力':'対戦'}</span><div class="seg">${RULES.filter(q=>!!q[3]===co).map(q=>b(q[1],r.kind===q[0],`data-kind="${q[0]}"`)).join('')}</div></div>`,q=META.rec[r.kind];$('#vsRule').innerHTML=row(false)+row(true)+`<p class="ruleD">${ruleOf(r.kind)[2]}${r.kind==='coop'&&q?.w?`(最高 ${q.w}枚目)`:r.kind==='cobo'&&q?.w?`(最高 ${q.t10?`全勝 ${clock(q.t10)}`:rankOf(q.w)})`:''}</p>`+(r.kind==='race'?`<div class="seg">${[...RIDS,0].map(i=>b(i?COURSE[i].n:'おまかせ',r.course===i,`data-course="${i}"`)).join('')}</div>`:'')+(h||r.phase!=='lobby'?'':`<small>${esc(r.players[0]?.name||'')} が選べる</small>`)}
  $('#vsRank').hidden=!VS.list&&!VS.co;if(VS.co){if(!$('#vsRank .rkF')||first)$('#vsRank').innerHTML=coHtml()+rkCo()}else if(VS.list)$('#vsRank').innerHTML=`<b>${VS.list[0]?.id===VS.me?'あなたの勝ち!':esc(VS.list[0]?.name||'')+' の勝ち'}${VS.why==='time'&&VS.list[0]?.ms===0&&!VS.list[0]?.d?'<small>時間切れ。送った枚数で決着</small>':''}</b>`+VS.list.map(p=>`<span class="${p.id===VS.me?'me':''}">${p.rank}位 ${esc(p.name)}<small>${p.ms?clock2(p.ms/1000):p.d?VS.bl&&r.kind==='boss'?bvTxt(p.d):(p.d/2400).toFixed(1)+'mまで':p.sent+'枚送った'}</small></span>`).join('');
  const b=$('#vsReady'),busy=r.phase!=='lobby';b.disabled=busy;b.textContent=busy?ruleOf(r.kind)[3]?'協力が終わるまで待ってね':'対戦が終わるまで待ってね':me?.ready?'準備中にもどす':VS.list||VS.co?'もう一度':'準備OK';b.classList.toggle('main',!me?.ready&&!busy);
  $('#vsHint').textContent=busy?'':on.length<2?'友だちを待っている。番号かQRコードで入れる':on.every(p=>p.ready)?'':`全員が準備OKになると始まる(${on.filter(p=>p.ready).length} / ${on.length})`;
  $('#vsBugs').innerHTML=BUGS.filter(owned).map(q=>`<button type="button" data-b="${q.id}" aria-pressed="${me?.bug===q.id}" aria-label="${q.name}"><canvas width="110" height="110"></canvas></button>`).join('');
  for(const q of document.querySelectorAll('#vsBugs button')){bugPicture(q.firstChild,dress(bugOf(q.dataset.b)));q.onclick=()=>{META.bug=q.dataset.b;saveMeta();P.bug=dress(bugOf(META.bug));P.feel=P.cape=null;A.snip(1);ask('bug',{bug:META.bug,c:lookN()})}}
}
function vsCount(ms){                                        // 3・2・1
  show('#vsGo');const t0=performance.now(),f=()=>{if(shown!=='#vsGo')return;const n=ceil((ms-(performance.now()-t0))/1000);if(n<1)return;const e=$('#vsNum');if(e.textContent!==String(n)){e.textContent=n;e.style.animation='none';void e.offsetWidth;e.style.animation='';A.pluck(deg(5-n,YO),.6)}setTimeout(f,60)};$('#vsNum').textContent='';f();
}
function vsStart(seed){
  $('#vsWs').textContent='決着がつくまで、少し待ってね。';Object.assign(VS,{q:[],pow:0,wait:0,sent:0,st:0,lv:0,left:0,on:true,list:null,co:null});HOOK.cut=()=>{VS.pow++;VS.wait=.5};HOOK.dead=vsOut;HOOK.pick=()=>{VS.left=9};HOOK.tick=vsTick;
  Q=[];PC=[];LAND=[];CUTS=[];G.go=true;G.run=false;G.mat=MATS[0];G.mode='vs';layout();P.x=W/2;P.y=H/2;newRun({mode:'vs',seed});$('#foes').hidden=false;vsFoes();
}
function vsSudden(lv,ms){                                      // 大詰め: 降る紙がふえ、速くなり、体力の上限も下がっていく。最後は時間切れで、送った枚数の勝負になる
  if(!VS.on||P.st==='dead')return;VS.lv=lv;VS.q.push({n:min(16,2+lv*2),t:2.4,name:''});G.spd*=1.07;VS.end=performance.now()+ms;
  if(lv===1){G.ban=null;banner('大詰め',`あと${round(ms/1000)}秒で、送った枚数の勝負`,true)}
  const cap=max(1,4-floor(lv/2));if(cap<P.hpMax&&lv%2===0){P.hpMax=cap;P.hp=min(P.hp,cap);toast(cap>1?`体力の上限が${cap}になった`:'ここからは、一度当たったら終わり',3.5);A.slam();bump(8)}
}
const vsSum=()=>VS.q.reduce((a,q)=>a+q.n,0);
function vsTick(dt){
  if(!VS.on)return;if(VS.cpu){VS.cpu.tick(dt);if(!VS.on)return}
  if(VS.pow&&(VS.wait-=dt)<=0){                             // 切り終わったら、まとめて送る。届く途中の紙があれば、先に打ち消す
    let n=min(12,VS.pow),c=0;VS.pow=0;while(n&&VS.q.length){const q=VS.q[0],k=min(n,q.n);q.n-=k;n-=k;c+=k;if(!q.n)VS.q.shift()}
    if(c)say(P.x,P.y-46,`打ち消し ${c}枚`,18,{c:'#bfe9ff',life:1});
    if(n)ask('cut',{n}).then(a=>{if(a.ok&&VS.on){VS.sent+=n;say(clamp(P.x,80,W-80),P.y-70,`→ ${a.to}へ ${n}枚`,20,{c:'#ffd23c',life:1.3});A.whoosh()}})}
  if(G.phase==='play'){let room=46-E.reduce((a,e)=>a+(!e.dead&&!e.free?1:0),0);for(const q of VS.q)q.t-=dt;
    while(VS.q.length&&VS.q[0].t<=0&&room>0){const q=VS.q[0],k=min(q.n,room,10);q.n-=k;room-=k;vsDrop(k);if(!q.n)VS.q.shift();else break}}
  pickTick(dt,9);
  if((VS.st-=dt)<=0){VS.st=.8;VS.s?.emit('stat',{hp:max(0,P.hp),wave:G.wave,left:left(),q:vsSum()})}
}
function vsDrop(n){                                         // 相手から届いた紙
  A.rustle(.35);for(let i=0;i<n;i++){let x,y;for(let k=0;k<12;k++){x=R(34,W-34);y=R(34,H-34);if(hypot(x-P.x,y-P.y)>105)break}spawn('sq',x,y,{dt:.95+R(0,.3),plain:true,pal:PAL_NEWS,pts:5,deco:newsDeco,shape:NEWS})}
}
const newsDeco=c=>{c.fillStyle='rgba(40,38,34,.55)';c.fillRect(-.62,-.6,1.24,.2);for(let i=0;i<5;i++)c.fillRect(-.62,-.24+i*.18,i===4?.7:1.24,.07)};
const NEWS=shape([[1,-.8,-.8,.8,-.8,.8,.8,-.8,.8]]);
/* ---- レースの対戦 ---- */
/* 3・2・1の間に、もうコースが見えている。始まるのは、サーバーの合図が来た時 */
function vsRace(course,seed,ms){Object.assign(VS,{q:[],pow:0,wait:0,sent:0,st:0,lv:0,left:0,tail:0,on:true,list:null,co:null});HOOK.cut=HOOK.dead=HOOK.pick=HOOK.tick=null;delete hudWas.vsW;G.go=true;startRace(course,{vs:true,w:ms/1000,seed:course?undefined:seed});$('#foes').hidden=false;vsFoes()}
function vsBack(){cntOut();vsQuit();G.phase='over';$('#hud').hidden=$('#bossbar').hidden=true;show('#vsRoom');vsLobby(true);A.play('title');A.muffle(false)}
const vsRun=(d,u,ms)=>VS.s?.emit('run',{d,u,ms}), vsPlace=()=>{const l=VS.room?.players.filter(p=>p.playing)||[],me=RC?.st==='goal'?1e9:RC?.pd||0;return 1+l.filter(p=>p.id!==VS.me&&(p.ms||(p.d||0)>me+20)).length};
async function vsGoal(t,rec){
  let a={};for(let i=0;i<25&&VS.on;i++){a=await ask('goal',{ms:round(t*1000)});if(a.ok||a.why==='phase')break;await new Promise(r=>setTimeout(r,900))}      // 切れていたら、つながるまでくり返す
  if(!VS.on)return;const me=vsMe();if(me){me.ms=round(t*1000);me.rank=a.rank}
  G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,430),104,a.rank===1?'1着!':`${a.rank||'?'}着`,{fs:54,sub:clock2(t)+(rec?' 自己ベスト':''),e:{ghost:true}})};later(2.6,()=>{if(VS.on){show('#vsWatch');vsFoes()}});
}
const RIVAL=['#5cc4f2','#ffb81c','#ff8fb1','#b7dc3c','#b89cf0','#ff7a5c','#7fe0d0'], vsCol=id=>RIVAL[max(0,(VS.room?.players||[]).filter(p=>p.playing&&p.id!==VS.me).findIndex(p=>p.id===id))%7];      // 相手の色分け
function vsOut(){VS.s?.emit('out',{});later(1.7,()=>{if(VS.on){show('#vsWatch');vsFoes()}})}
function vsFoes(){
  const r=VS.room;if(!r)return;if(CO){coFoes();return}const me=vsMe();if(r.kind==='race'||r.kind==='boss'){vsFoesR(r,me);return}const h=p=>{const hit=p.hp<(p.h0??p.hp);p.h0=p.hp;if(hit&&VS.cpu&&p.alive)A.tone(330,190,.13,.2,{type:'triangle'});return`<span class="${p.alive?'':'out'}${p.hp<2&&p.alive?' low':''}${hit?' hit':''}">${VS.cpu?`<img src="${RI.pic}" alt="">`:''}${esc(p.name)}<b>${p.alive?'♥'+(p.hp??4):(p.rank||'-')+'位'}</b></span>`},l=r.players.filter(p=>p.playing);
  if(!$('#foes').hidden)$('#foes').innerHTML=l.filter(p=>p.id!==VS.me).map(h).join('');
  if(shown==='#vsWatch')$('#vsWl').innerHTML=l.slice().sort((a,b)=>(a.rank||0)-(b.rank||0)).map(p=>`<li class="${p.alive?'':'off'}"><b>${esc(p.name)}</b><span>${p.alive?`体力 ${p.hp} ・ ${p.wave}枚目 ・ のこり${p.left??'-'}`:`${p.rank}位`}</span></li>`).join('');
  if(shown==='#vsWatch')$('#vsWh').textContent=me?.rank?`${me.rank}位でした`:'';
}
const bvTxt=d=>`${min(5,floor(d/1000)+1)}体目 ${max(0,100-round(d%1000/10))}%`;      // ボスラッシュの対戦: 何体目の、残りの体力
function vsFoesR(r,me){                                     // レースの時: あと何mか、ゴールしていればタイム
  const l=r.players.filter(p=>p.playing).sort((a,b)=>(a.ms||9e9)-(b.ms||9e9)||(b.d||0)-(a.d||0)),len=COURSE[r.course]?.len||1,t=p=>p.ms?clock2(p.ms/1000):p.alive===false?'ぬけた':r.kind==='boss'?bvTxt(p.d||0):`あと${(max(0,len-(p.d||0))/2400).toFixed(1)}m`;
  if(!$('#foes').hidden)$('#foes').innerHTML=l.filter(p=>p.id!==VS.me).map(p=>`<span class="${p.alive===false?'out':''}"><u style="--c:${vsCol(p.id)}"></u>${esc(p.name)}${l.length<5||p.ms||p.alive===false?`<b>${t(p)}</b>`:''}</span>`).join('');      // 人数が多い時は名前だけ(先が見えるように。場所は上の線の印で分かる)
  if(shown==='#vsWatch'){$('#vsWl').innerHTML=l.map((p,i)=>`<li><b>${p.ms?i+1+'位 ':''}${esc(p.name)}</b><span>${t(p)}</span></li>`).join('');$('#vsWh').textContent=me?.rank?`${me.rank}着でゴール`:''}
}
function vsEnd(list,why){
  if(!VS.on)return;VS.on=false;VS.list=list;VS.why=why;if(!VS.cpu)ctAdd('vs');wearCt();if(!VS.cpu)setTimeout(trCheck,5200);const win=list[0]?.id===VS.me,go=VS.cpu?rvBack:vsBack;if(VS.cpu)rvEnd(win);if(!RC){const up=bank(G.st.kills);if(up.b>up.a)later(6,()=>toast(grew(up),5))}
  if(RC?.vs||G.mode==='bv'){const m=list.find(p=>p.id===VS.me),ga=RC?RC.st==='goal'&&(RC.ga||G.clock):VS.ga;if(win){META.vw=(META.vw||0)+1;saveMeta()}if(!ga){cancelAim();show(null);G.phase='winning';G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,400),96,why==='last'?'勝ち!':'時間切れ',{fs:46,sub:why==='last'?'ほかの人がぬけた':`${m?.rank||'?'}位`,e:{ghost:true}})};later(2.8,go)}else later(max(.2,3.2-(G.clock-ga)),go);return}
  if(win&&P.st!=='dead'){show(null);cancelAim();G.phase='winning';A.chime([0,2,4,5,7,9,10]);BL=[];RG=[];VS.q=[];if(!VS.cpu)META.vw=(META.vw||0)+1;saveMeta();
    for(let i=0;i<8;i++)later(.1+i*.2,()=>confetti(R(.1,.9)*W,R(.1,.8)*H,24,[...G.mat.hue,'#fff'],300,2.4));later(.5,()=>{G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,430),104,'勝ち!',{fs:54,sub:VS.cpu?`${list[1].name}に勝った`:`${list.length}人中1位`,e:{ghost:true}})}});later(3.4,go)}
  else if(P.st!=='dead'&&!shown){cancelAim();G.phase='winning';BL=[];RG=[];const r=list.find(p=>p.id===VS.me)?.rank;G.ban={t:-1.1,e:strip(W/2,H*.42,min(W*.88,400),96,'時間切れ',{fs:46,sub:`${r}位(送った枚数で決着)`,e:{ghost:true}})};later(3,go)}
  else later(.2,go);
}
function vsQuit(){VS.on=false;CO=null;if(RC)RC.vs=false;HOOK.cut=HOOK.dead=HOOK.pick=HOOK.tick=null;$('#foes').hidden=$('#pickBar').hidden=true;G.run=false}
function vsLeave(){if(VS.cpu)rvDrop();if(VS.code)VS.s?.emit('leave',{});vsQuit();VS.code=VS.me=VS.key='';VS.room=null;VS.list=VS.co=null}
function vsGone(t){vsLeave();toTitle();toast(t,4)}
function drawVs(c){                                          // 届く途中の紙を、マットの上のふちに並べる
  if(VS.lv){const s=ceil((VS.end-performance.now())/1000);if(s>=0&&s<100)outline(c,`あと${s}`,W-34,18,s<11?24:17,s<11?'#ff6a4a':'#ffd23c')}
  const n=vsSum();if(!n)return;const t=VS.q[0].t,hot=t<1&&floor(G.clock*8)%2,m=min(n,16),w=17,x0=W/2-(m-1)*w/2;
  for(let i=0;i<m;i++){const x=x0+i*w,y=15+(i%2)*3;c.fillStyle='rgba(0,0,0,.35)';c.fillRect(x-6,y-6,15,15);c.fillStyle=hot?'#ff6a4a':'#e9e4d8';c.fillRect(x-8,y-8,15,15);c.fillStyle=hot?'#8f2413':'#8d8778';c.fillRect(x-6,y-5,11,3);c.fillRect(x-6,y,11,1.6);c.fillRect(x-6,y+3,8,1.6)}
  outline(c,`${n}枚 とどく`,W/2,42,15,hot?'#ff6a4a':'#fff');
}
