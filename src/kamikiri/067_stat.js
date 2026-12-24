
/* ---------- 13c. 統計 = 通知表 ----------
   これまでの記録と、おもしろデータ。学校の通知表の形で見せる。
   切った枚数・自己ベスト・虫・文房具は、ずっと前から数えている。それ以外(時間・飛んだ回数・からぶり…)は META.sta で、この版から数えはじめた */
const STK=['t','d','m','n','w','h','b','f'];                 // 時間(秒) 飛んだ からぶり 紙一重 わざ ダメージ ボス きょり。ほかに r=回数 c=つなぎの最高 k=数えはじめた日
/* 1回分を足す。n=切った枚数。「おかわり」で2回目に来た時は、ふえた分だけ */
function staAdd(n){
  const s=G.st,S=META.sta=META.sta||{},z=G.stc||{},v={t:s.time,d:s.dash,m:s.miss,n:s.near,w:s.waza,h:s.hurt,b:s.boss,f:s.fly},t=today(),h=new Date().getHours();
  S.k=S.k||t;for(const k in v){v[k]=round(v[k]||0);S[k]=(S[k]||0)+max(0,v[k]-(z[k]||0))}if(!G.stc)S.r=(S.r||0)+1;G.stc=v;S.c=max(S.c||0,s.maxChain||0);
  S.hr=S.hr||{};S.hr[h]=(S.hr[h]||0)+1;S.day=S.day||{};S.day[t]=(S.day[t]||0)+max(0,round(n));for(const k of Object.keys(S.day).sort().slice(0,-31))delete S.day[k];
}
const staDie=k=>{const S=META.sta=META.sta||{};S.die=S.die||{};S.die[k]=(S.die[k]||0)+1};
/* 対戦で切った分も、通算・虫の育ちに入れる */
function bank(n){n=max(0,n);META.plays++;META.total+=n;for(const[k,v]of Object.entries(G.st.by))META.seen[k]=(META.seen[k]||0)+v;staAdd(n);const g=grow(n);saveMeta();return g}

const topOf=o=>Object.entries(o||{}).sort((a,b)=>b[1]-a[1])[0]||null, FOE={bullet:'飛んでくる弾',boatS:'二そう舟',sheet:'降ってくる紙'}, foeN=k=>FOE[k]||KIND[k]?.n||'なにか';
const long=m=>m<1000?`${m<10?m.toFixed(1):round(m)}m`:`${(m/1000).toFixed(m<1e4?2:1)}km`, spent=s=>s<3600?`${floor(s/60)}分`:`${floor(s/3600)}時間${floor(s%3600/60)}分`;
/* 成績: [モード, 記録, 評価(0=よくできた 1=できた 2=もうすこし)] */
function statGrades(){
  const r=k=>META.rec[k]||{},o=[],add=(n,v,s,a,b)=>o.push([n,v,s,a?0:b?1:2]),rc=r('race');
  for(const k of['easy','normal','hard',...META.ura?['ultra']:[]]){const q=r(k);if(q.s)add(MODES[k].n,fmt(q.s)+'点',q.win?`クリア${q.win}回`:`${q.w}枚目まで`,q.win,q.w>=8)}
  for(const k of['endless',...META.ura?['hless']:[]]){const q=r(k);if(q.s)add(MODES[k].n,fmt(q.s)+'点',`${q.w}枚目まで`,q.w>=20,q.w>=12)}
  const wq=weekBest();if(wq?.s)add('今週のお題',fmt(wq.s)+'点',wq.win?`クリア${wq.win}回`:`${wq.w}枚目まで`,wq.win,wq.w>=8);
  const ru=r('rush');if(ru.w)add('ボスラッシュ',ru.t9?clock(ru.t9):rankOf(ru.w),ru.t9?`全勝${ru.n9||1}回`:'まで行った',ru.t9,ru.w>=5);
  for(const i of RIDS)if(rc['t'+i]){const m=medalOf(i,rc['t'+i])[0];add('レース '+COURSE[i].n,clock2(rc['t'+i]),m||'完走',m==='金',m)}
  if(META.ura){const s=r('storm'),g=r('kami');if(s.k||s.t9)add('千枚嵐',s.t9?clock(s.t9):s.k+'枚',s.t9?'切りきった':'まで切った',s.t9,s.k>=500);if(g.k||g.t9)add('神切り',g.t9?clock(g.t9):(g.k/10).toFixed(1)+'%',g.t9?'神を切った':'まで切った',g.t9,g.k>=400)}
  const c=r('coop'),b=r('cobo');if(c.w)add('協力エンドレス',c.w+'枚目',`紙${fmt(c.s)}枚`,c.w>=12,c.w>=8);if(b.w)add('協力ボスラッシュ',b.t10?clock(b.t10):rankOf(b.w),b.t10?'全勝':'まで行った',b.t10,b.w>=5);return o;
}
/* おもしろデータ */
function statFun(){
  const S=META.sta||{},T=META.total,L=T*.15,o=[],hi=[[8849,'エベレスト'],[3776,'富士山'],[634,'東京スカイツリー'],[333,'東京タワー']].find(q=>L>=q[0]),bug=topOf(Object.fromEntries(Object.entries(META.bugs||{}).map(([k,v])=>[k,v.k]))),tl=topOf(META.tl),pp=topOf(META.seen),fo=topOf(S.die),hr=topOf(S.hr);
  if(T)o.push(['sq',`切った紙(1枚15cm)を横にならべると <b>${long(L)}</b>。${hi?`${hi[1]}(${hi[0]}m)の <b>${(L/hi[0]).toFixed(1)}倍</b>`:`あと${fmt(ceil((333-L)/.15))}枚で、東京タワー(333m)にとどく`}`],['tsuru',`切らずに折っていたら、千羽鶴が <b>${(T/1000).toFixed(1)}束</b> できた`]);
  if(S.f)o.push(['plane',`飛んだきょりは <b>${long(S.f/2400)}</b>。人が歩くと${max(1,round(S.f/2400/80))}分のきょり`]);
  if(S.t>180)o.push(['balloon',`遊んだ時間で、カップ麺(3分)が <b>${floor(S.t/180)}個</b> できる`]);
  if(pp)o.push([pp[0]in SHAPE||pp[0]==='kusu'||pp[0]==='kami'?pp[0]:'sq',`いちばん切ったのは <b>${KIND[pp[0]]?.n||''}</b>(${fmt(pp[1])}枚)`]);
  if(fo&&fo[1]>1)o.push([KIND[fo[0]]&&SHAPE[fo[0]]?fo[0]:'bead',`いちばんやられた相手は <b>${foeN(fo[0])}</b>(${fo[1]}回)`]);
  if(bug&&bug[1])o.push(['bug:'+bug[0],`いちばんの相棒は <b>${bugOf(bug[0]).name}</b>(${fmt(bug[1])}枚切った)`]);
  if(tl)o.push(['tool:'+tl[0],`いちばん選んだ文房具は <b>${TOOLS[tl[0]]?.n||''}</b>(${fmt(tl[1])}回)`]);
  if(hr&&S.r>4)o.push(['semi',`よく遊ぶのは <b>${+hr[0]<5?'真夜中':+hr[0]<11?'朝':+hr[0]<17?'昼':'夜'}の${+hr[0]%12||(+hr[0]?12:0)}時台</b>`]);return o;
}
/* 先生から: 記録を見て、2つまで */
function statNote(){
  const S=META.sta||{},miss=S.d>40?S.m/S.d:.2,fo=topOf(S.die),hr=topOf(S.hr),n=+hr?.[0],l=[
    [META.rec.kami?.t9,'神を切ってしまいました。先生から教えることは、もう何もありません。'],[META.rec.ultra?.win,'裏の紙まで切りきりました。机の上のかたづけも、わすれずに。'],
    [S.d>40&&miss>.33,'元気よく飛んでいますが、空を切ることが多いようです。長押しでねらいを決めてから、飛びましょう。'],[S.d>40&&miss<.12,'ねらいがたいへん正確です。はさみの係をおねがいします。'],
    [S.n>=30,'あぶない所で、ひらりとよけています。見ている先生は、毎回ひやひやしています。'],[n>=0&&n<5&&S.r>4,'夜おそくまで切っているようです。早くねましょう。'],
    [META.maxN>=40,`一度に${META.maxN}枚は、クラスでいちばんです。`],[fo&&fo[1]>4,`「${foeN(fo?.[0])}」が苦手なようです。出てきたら、先に切りましょう。`],[S.c>=60,`つなぎが${S.c}まで続きました。集中力があります。`],
    [META.rec.hard?.win,'ハードを最後まで切りました。りっぱです。'],[META.rec.normal?.win||META.wins,'12枚目まで切りきりました。よくがんばりました。'],[META.maxN>=12,'まとめて切るのが上手です。'],[META.plays>=10,'毎日よく切っています。この調子で続けましょう。'],[1,'まだ始まったばかりです。まとめて切ると、点がぐんとふえますよ。']];
  return l.filter(q=>q[0]).slice(0,2).map(q=>q[1]);
}
function openStat(){
  const S=META.sta||{},star=S.k?`<sup>*</sup>`:'',gr=statGrades(),fun=statFun(),days=Array.from({length:14},(_,i)=>{const k=dayAt(i-13);return[k,S.day?.[k]||0]}),mx=max(1,...days.map(q=>q[1])),im=days.map(q=>q[1]).lastIndexOf(mx),pc=(a,b)=>b?round(a/b*100)+'%':'-',old=S.k&&META.plays>(S.r||0);
  const nums=[['飛んだ',fmt(S.d||0)+'回'],['からぶり',pc(S.m||0,S.d||0)],['紙一重',fmt(S.n||0)+'回'],['わざ',fmt(S.w||0)+'回'],['たおしたボス',fmt(S.b||0)+'体'],['ダメージ',fmt(S.h||0)+'回'],['最高のつなぎ',fmt(S.c||0)],['見つけた虫',`${BUGS.filter(owned).length}匹`]];
  $('#stBody').innerHTML=`<header><div><h2>通知表</h2><p>切り方科 ・ 遊んだ回数 ${fmt(META.plays)}回</p></div><canvas id="stSeal" width="240" height="240" role="img" aria-label="はんこ"></canvas></header>
  <dl class="st3"><div><dt>切った紙</dt><dd>${fmt(META.total)}<small>枚</small></dd></div><div><dt>一度に切った数</dt><dd>${META.maxN}<small>枚</small></dd></div><div><dt>遊んだ時間${star}</dt><dd>${S.t?spent(S.t).replace(/(時間|分)/g,'<small>$1</small>'):'-'}</dd></div></dl>
  <h3>成績</h3>${gr.length?`<table><thead><tr><th>モード</th><th>いちばんよい記録</th><th>評価</th></tr></thead><tbody>${gr.map(([n,v,s,g])=>`<tr><th>${n}</th><td><b>${v}</b><small>${s}</small></td><td class="g${g}" aria-label="${['よくできた','できた','もうすこし'][g]}">${['◎','○','△'][g]}</td></tr>`).join('')}</tbody></table><p class="cap">◎ よくできた　○ できた　△ もうすこし</p>`:'<p class="cap">まだ記録がない。1回遊ぶと、ここにならぶ</p>'}
  <h3>この14日に切った紙${star}</h3><div class="stC" role="group" aria-label="この14日に切った紙">${days.map(([k,v],i)=>`<button type="button" data-t="${dayTxt(k)} は ${fmt(v)}枚" aria-label="${dayTxt(k)} ${fmt(v)}枚"><span>${v&&(i===im||i===13)?fmt(v):''}</span><i style="--k:${v?max(.02,v/mx).toFixed(3):0}"></i><u>${i===0||k%100===1?dayTxt(k):k%100}</u></button>`).join('')}</div><p class="cap" id="stTip">棒をさわると、その日の枚数が出る</p>
  <h3>生活のようす${star}</h3><dl class="st2">${nums.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
  ${fun.length?`<h3>おもしろデータ</h3><ul class="stF">${fun.map(([k,t])=>`<li>${k.startsWith('tool:')?TOOLS[k.slice(5)]?.ic||'<i></i>':`<canvas width="96" height="96" data-k="${k}"></canvas>`}<span>${t}</span></li>`).join('')}</ul>`:''}
  <h3>先生から</h3><div class="stN">${statNote().map(t=>`<p>${t}</p>`).join('')}</div>${old?`<p class="cap"><sup>*</sup> の付いた物は、${dayTxt(S.k)} から数えはじめた。それより前の分は入っていない</p>`:''}`;
  const g=$('#stSeal').getContext('2d'),lv=META.total>=3000||META.wins?2:META.total>=400?1:0;sakura(g,120,120,96,[['がんばり','ましょう'],['よく','できました'],['たいへん','よく','できました']][lv]);
  for(const c of document.querySelectorAll('#stBody canvas[data-k]')){const k=c.dataset.k;k.startsWith('bug:')?bugPicture(c,dress(bugOf(k.slice(4)),undefined,k.slice(4)===META.bug?undefined:null)):figure(c,k)}show('#stat');
}
for(const k of['click','pointerover'])$('#stat').addEventListener(k,e=>{const b=e.target.closest?.('.stC button');if(b){for(const q of document.querySelectorAll('.stC button'))q.classList.toggle('on',q===b);$('#stTip').textContent=b.dataset.t}});
