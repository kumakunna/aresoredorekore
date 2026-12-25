/* ---------- 13c. 標本箱 ----------
   木の箱に、虫・切った紙・文房具の3つの引き出し。押すと、くわしい札が出る */
/* 学名・大きさ・ひとこと(本物の虫の話) */
const ZUKAN={
  goma:['Anoplophora malasiaca','約3cm','黒い羽に白い点。町の木やミカンの木でも見つかる'],
  ruri:['Rosalia batesi','約2.5cm','青い羽に黒い点。昼に動いて、枯れ木に集まる'],
  shiro:['Batocera lineolata','約5cm','日本でいちばん大きいカミキリムシ。おどろくと、キイキイと音を出す'],
  tora:['Xylotrechus chinensis','約2cm','スズメバチにそっくりな色で、身を守っている。クワの木に集まる'],
  beni:['Purpuricenus temminckii','約1.5cm','幼虫は、枯れた竹を食べて育つ'],
  ooao:['Chloridolum thaliodes','約2.5cm','金属のように光る、緑色の体'],
  higenaga:['Monochamus grandis','約3.5cm','オスの触角は、体の2倍より長い'],
  nokogiri:['Prionus insularis','約3.5cm','触角が、のこぎりのようにギザギザ'],
  miyama:['Neocerambyx raddei','約4.5cm','夜に動く、大きなカミキリムシ'],
  hotaru:['Dere thoracica','約1cm','首が赤くてホタルに似ているが、本物は光らない'],
  kikusui:['Phytoecia rufiventris','約1cm','キクの茎に卵を産む。産まれた茎は、しおれてしまう'],
  keshi:['Sciades tonsus','約3mm','大きくても4mmほどの、とても小さなカミキリムシ'],
  tenaga:['Acrocinus longimanus','約7cm','中南米の虫。オスの前あしは、体より長い'],
  modoki:['Xanthochroa waterhousei','約1.3cm','じつはカミキリムシではない、そっくりさん。本物は、体の汁にさわると水ぶくれになる'],
  titan:['Titanus giganteus','約15cm','南アメリカにいる、世界最大のカミキリムシ。鉛筆を折ると言われるほど、あごが強い'],
};
const PAPERS={
  sq:'ふらふら寄ってくる、いちばん多い紙。一直線にならんだ所をまとめて切る',plane:'はしで止まってねらい、まっすぐ飛んでくる。矢印の線が出たら、線の外へ',frog:'身をかがめたら、こちらへ跳んでくる合図',
  balloon:'切ると破裂して、まわりの紙もいっしょに切る。となりの風船にもつながる',shuriken:'まっすぐ飛んで、マットの端ではね返る',yakko:'少し離れた所から、紙きれを飛ばしてくる。「!」が出たら投げる合図',
  kabuto:'かたい紙。2回切るとたおせる',semi:'とまって鳴くと、音の輪が広がる。輪は切り抜ければ当たらない',boat:'切ると、小舟2つに分かれる',kitsune:'じっとねらわれると、ひらりとよける。すばやく切ろう',
  tsuru:'向きを変えながら、飛んで追いかけてくる',dan:'とてもかたい。4回切るとたおせる',gold:'ときどき横切る、さわっても平気な鶴。切ると体力が1もどる',bead:'ボス「鶴」の列の1羽。列の途中を切ると、後ろが新しい列になる',
  roll:'ボス。転がるほど紙がのびて、細くなる。のびた紙を切ってもへらせる',sumo:'ボス。切ると押し返せる。マットの外へ押し出しても勝ち',paku:'ボス。数えながら開く。開いている間は、中まで切れる',kusu:'ボス。転がる、紙ふぶきをまく、なかまを出す、をくり返す',
  shiki:'ボス。5体のうち、朱印のある1体が本物。目で追って、本物を切る',kirie:'ボス。こちらと同じように、線を引いて飛んでくる。飛んでいる所を切り返すと深く入る',kami:'ボス。切られるたびに半分になって、小さく速くなる',
  senba:'ボス。1000羽の群れ。空いている所を見つけて切り抜ける',page:'プリンターから出てくる紙',god:'一枚の白い紙から折られた神。五つの折りを切りぬけると、もとの紙にもどる',printer:'裏のボス。紙がつまって落ちてきたら、それを切るとダメージになる',
};
const HAKO={d:'bugs',id:''};
const boxWide=()=>innerWidth>=821||innerHeight<=460&&innerWidth>=641;
const tilt=(s,k=2.2)=>{let h=7;for(const c of s)h=h*31+c.charCodeAt(0)|0;return((h>>>3)%100/50-1)*k};
/* ピンで留めた標本 */
function specimen(cv,b,known,now=true){
  const z=cv.width,c=cv.getContext('2d'),q=z/92/(b.big>1?b.big**.55:1)*(b.big<1?.86:1);c.clearRect(0,0,z,z);const at=(x,y,f)=>{c.save();c.translate(z*.5+x*z/92,z*.6+y*z/92);c.rotate(-PI/2+tilt(b.id,.05));c.scale(q,q);f();c.restore()};
  if(!known){at(0,0,()=>{const g={...b,wing:'#e2d5b8',head:'#e2d5b8',neck:'#e2d5b8',leg:'#e2d5b8',ant:['#e2d5b8','#e2d5b8'],id:'?',deco(){},neckDeco:null};for(const s of[-1,1])drawFeeler(c,g,feelerRest(b,s),null);drawBug(c,g,{edge:null})});c.fillStyle='#a08c66';c.font=`${z*.3}px ${DISP}`;c.textAlign='center';c.textBaseline='middle';c.fillText('?',z*.5,z*.6);return}
  const sh=document.createElement('canvas');sh.width=sh.height=z;const s0=c;{const c2=sh.getContext('2d');c2.save();c2.translate(z*.5,z*.6);c2.rotate(-PI/2+tilt(b.id,.05));c2.scale(q,q);const g={...b,wing:'#3a2408',head:'#3a2408',neck:'#3a2408',leg:'#3a2408',ant:['#3a2408','#3a2408'],id:'?',deco(){},neckDeco:null};for(const s of[-1,1])drawFeeler(c2,g,feelerRest(b,s),null);drawBug(c2,g,{edge:null});c2.restore()}
  s0.globalAlpha=.26;s0.drawImage(sh,z*.035,z*.05);s0.globalAlpha=1;at(0,0,()=>{for(const s of[-1,1])drawFeeler(c,b,feelerRest(b,s),null);drawBug(c,b,{edge:null})});
  const px=z*.5+z*.075*min(1.2,b.big||1),py=z*.62,hx=px+z*.05,hy=py-z*.2;c.lineCap='round';c.strokeStyle='rgba(40,25,5,.3)';c.lineWidth=z*.014;c.beginPath();c.moveTo(px+z*.02,py+z*.012);c.lineTo(px+z*.14,py-z*.06);c.stroke();      // ピンの影
  c.strokeStyle='#8d949e';c.lineWidth=z*.014;c.beginPath();c.moveTo(px,py);c.lineTo(hx,hy);c.stroke();dot(c,hx,hy,z*.032,now?'#d2371c':'#2b3340');dot(c,hx-z*.009,hy-z*.011,z*.01,'rgba(255,255,255,.85)');
}
/* 切った紙は、半分ずつ少しずらして貼る */
function halfPicture(cv,k,known){
  const z=cv.width,c=cv.getContext('2d'),o=document.createElement('canvas');o.width=o.height=z;figure(o,k);c.clearRect(0,0,z,z);
  if(!known){const g=o.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-in';g.fillStyle='#000';g.fillRect(0,0,z,z);c.save();c.globalAlpha=.34;c.drawImage(o,0,0);c.restore();c.fillStyle='rgba(255,250,235,.85)';c.font=`${z*.26}px ${DISP}`;c.textAlign='center';c.textBaseline='middle';c.fillText('?',z/2,z*.53);return}
  const a=tilt(k,1)*.5-.5,x=cos(a),y=sin(a);for(const s of[-1,1]){c.save();c.translate(z/2-y*s*z*.035,z/2+x*s*z*.035);c.rotate(s*.06);c.beginPath();c.moveTo(x*-z,y*-z);c.lineTo(x*z,y*z);c.lineTo(x*z-y*s*z*2,y*z+x*s*z*2);c.lineTo(-x*z-y*s*z*2,-y*z+x*s*z*2);c.closePath();c.clip();c.drawImage(o,-z/2,-z/2);c.restore()}
}
const PLIST=['sq','plane','frog','balloon','shuriken','yakko','kabuto','semi','boat','kitsune','tsuru','dan','gold','bead','kusu','sumo','roll','paku','shiki','kirie','kami','senba','printer','page','god'];
const boxDay=d=>d?`${floor(d/10000)}年${floor(d/100)%100}月${d%100}日`:'前の版で見つけた';
const inBox=(o,k)=>!!o[k]||keyOn();                          // 紙と文房具: 見つけた物か、鍵で見られる物か
const freshBugs=()=>BUGS.filter(b=>found(b)&&!META.bugs?.[b.id]);      // 見つけたけれど、まだ標本箱で見ていない虫
const freshWear=()=>WKIND.some(([k,,l])=>l.some((o,i)=>o&&gotWear(k,i)&&!META.ws?.[k+i]));
const boxBadge=()=>{const n=freshBugs().length||freshWear(),b=$('#bBox');b.querySelector('em')?.remove();if(n){const e=document.createElement('em');e.textContent='新';b.append(e)}};
function openBox(d){
  if(typeof d==='string')HAKO.d=d;const nw=freshBugs();HAKO.nw=nw.map(b=>b.id);for(const b of nw)bugRec(b.id).d=today();if(nw.length){saveMeta();if(typeof d!=='string')HAKO.d='bugs'}else if(typeof d!=='string'&&freshWear())HAKO.d='wear';
  if(!BUGS.some(b=>b.id===HAKO.id))HAKO.id='';show('#box');boxDraw();if(boxWide())boxTag(HAKO.d==='bugs'?HAKO.id||META.bug:'');else boxTag('');if(nw.length)A.chime([2,4,7]);
}
function boxDraw(){
  const bed=$('#bxBed'),own=BUGS.filter(owned).length,wl=WKIND.flatMap(([k,,l])=>l.map((o,i)=>o&&k+i).filter(Boolean)),seen=PLIST.filter(k=>inBox(META.seen,k)).length,ks=[...COMMON,...RARES],tl=ks.filter(k=>inBox(META.tl,k)).length,cnts={wear:`${wl.filter(w=>hasWear(w[0],+w.slice(1))).length} / ${wl.length}`,bugs:`${own} / ${BUGS.length}`,papers:`${seen} / ${PLIST.length}`,tls:`${tl} / ${ks.length}`};
  for(const b of document.querySelectorAll('#box [data-d]')){const on=b.dataset.d===HAKO.d;b.setAttribute('aria-selected',on);b.lastChild.textContent=cnts[b.dataset.d]}
  $('.case').style.setProperty('--k',{bugs:'#d2371c',wear:'#ff9fbd',papers:'#ffb81c',tls:'#5cc4f2'}[HAKO.d]);bed.className='bed '+HAKO.d;bed.innerHTML='';bed.scrollTop=0;
  const cell=(id,no,html,lab)=>{const e=document.createElement('button');e.type='button';e.className='sp'+(no?' no':'');e.dataset.id=id;e.style.cssText=`--r:${tilt(id).toFixed(1)}deg;--t:${tilt(id+'t',7).toFixed(1)}deg`;e.innerHTML=html+`<span>${lab}</span>`;bed.append(e);return e};
  if(HAKO.d==='bugs')for(const b of BUGS){const ok=owned(b),e=cell(b.id,!ok,'<canvas width="220" height="220"></canvas>',ok?b.sn||b.name.replace(/カミキリ$/,''):'？？？');specimen(e.firstChild,dress(b,undefined,META.bug===b.id?undefined:null),ok,META.bug===b.id);if(META.bug===b.id&&ok)e.insertAdjacentHTML('beforeend','<i>使用中</i>');else if(ok&&!found(b))e.insertAdjacentHTML('beforeend','<i class="ky">カギ</i>');if(HAKO.nw?.includes(b.id))e.insertAdjacentHTML('beforeend','<em>新</em>');e.setAttribute('aria-label',ok?b.name:'まだ見つかっていない虫')}
  else if(HAKO.d==='wear')for(const[k,kn,l]of WKIND){bed.insertAdjacentHTML('beforeend',`<h4>${kn}</h4>`);l.forEach((o,i)=>{if(!o)return;const ok=hasWear(k,i),e=cell(k+i,!ok,'<canvas width="180" height="180"></canvas>',o.n);wearPic(e.firstChild,k+i,ok);if(ok&&META.wear?.[k]===i)e.insertAdjacentHTML('beforeend','<i>着ている</i>');else if(ok&&!gotWear(k,i))e.insertAdjacentHTML('beforeend','<i class="ky">カギ</i>');else if(ok&&!META.ws?.[k+i])e.insertAdjacentHTML('beforeend','<em>新</em>')});if(k==='f'){META.ws=META.ws||{};for(const w of wl)if(gotWear(w[0],+w.slice(1)))META.ws[w]=1;saveMeta()}}
  else if(HAKO.d==='papers')for(const k of PLIST){const n=META.seen[k]||0,y=inBox(META.seen,k),e=cell(k,!y,'<canvas width="180" height="180"></canvas><u></u>',y?`${KIND[k].n}<small>${fmt(n)}枚</small>`:'？？？');halfPicture(e.firstChild,k,y)}
  else for(const k of ks){const t=TOOLS[k],n=inBox(META.tl,k),e=cell(k,!n,t.ic,n?t.n:'？？？');e.style.setProperty('--c',t.c);if(t.rare)e.classList.add('rare')}
}
/* くわしい札 */
function boxTag(id){
  const g=$('#bxTag');for(const e of document.querySelectorAll('#bxBed .sp'))e.setAttribute('aria-current',!!id&&e.dataset.id===id);
  if(!id){g.hidden=!boxWide();if(boxWide()){const w=HAKO.d==='wear';g.innerHTML=w?`<div class="look"><canvas width="520" height="520"></canvas><h3>いまの姿</h3><p class="mm">帽子・マント・めがねを、1つずつ着られる。見た目だけで、強さは変わらない</p></div>`:'<p class="mm">選ぶと、ここにくわしい説明が出る</p>';if(w)bugPicture(g.querySelector('canvas'),dress(myBug()))}return}
  HAKO.sel=id;const back=(x='')=>`<div class="row">${x}<button class="btn bk" type="button" data-a="back">もどる</button></div>`;
  if(HAKO.d==='bugs'){
    const b=bugOf(id),ok=owned(b),z=ZUKAN[id],r=META.bugs?.[id]||{d:0,n:0,k:0};HAKO.id=id;
    if(!ok)g.innerHTML=`<div class="hd"><canvas width="260" height="260"></canvas><h3>まだ見つかっていない</h3><p class="big">${b.hint&&!META.ura?b.hint:b.un+'と見つかる'}</p></div>`+back();
    else{
      const l=lvOf(r.k),nx=LVS[l],w0=LVS[l-1],bar_=(n,v,m)=>`<span>${n}<i style="--w:${clamp(v/m*100,4,100).toFixed(0)}%"></i></span>`,use=META.bug===id,lu=useLv(id),wz=WAZA[r.w]&&lu>=WAZA[r.w].lv?r.w:'nuki',sk=skinI(id);
      g.innerHTML=`<div class="hd"><canvas width="260" height="260"></canvas><h3>${b.name}</h3><p class="sci"><i>${z[0]}</i> ${z[1]}</p><p class="big">${b.note}</p></div>
        <div class="prm">${bar_('体力',b.hp,5)}${bar_('回数',b.ch,5)}${bar_('距離',b.range-.72,.42)}${bar_('刃の幅',b.width,2.3)}</div>
        <div class="lv"><span><b>レベル${l}</b>${nx?`あと${fmt(nx-r.k)}枚で レベル${l+1}`:'これ以上は上がらない'}</span><i style="--w:${nx?((r.k-w0)/(nx-w0)*100).toFixed(0):100}%"></i></div>
        <div class="cho" data-g="w"><span>わざ</span>${Object.entries(WAZA).map(([k,w])=>`<button type="button" data-w="${k}" aria-pressed="${wz===k}" ${lu<w.lv?'disabled':''}>${lu<w.lv?`レベル${w.lv}<br>で使える`:w.ic+w.n}</button>`).join('')}</div><p class="mm" id="bxW">${WAZA[wz].d}</p>
        <div class="cho" data-g="c"><span>色</span>${SKINS.map((s,i)=>`<button type="button" class="col" data-c="${i}" aria-pressed="${sk===i}" aria-label="${s.n}" ${lu<s.lv?'disabled':''} style="--c:${s.c||b.wing}">${lu<s.lv?'Lv'+s.lv:''}</button>`).join('')}</div>
        <p class="mm">${z[2]}。<br>${found(b)?boxDay(r.d):`カギで開けた虫。本当は、${b.un}と見つかる`}${r.n?`・いっしょに${fmt(r.n)}回、${fmt(r.k)}枚`:''}</p>`+back(use?'<button class="btn" type="button" disabled>使用中</button>':'<button class="btn main" type="button" data-a="use">この虫にする</button>');
    }
    specimen(g.querySelector('canvas'),dress(b,undefined,META.bug===id?undefined:null),ok,META.bug===id);
  }else if(HAKO.d==='wear'){
    const r=wearIt(id),ok=hasWear(r.k,r.i),t=trBy[id],[a,b]=t.p(),on=ok&&META.wear?.[r.k]===r.i,now=wearNow()||{h:0,m:0,f:0};
    g.innerHTML=`<div class="hd"><canvas width="260" height="260"></canvas><h3>${r.o.n}</h3><p class="sci">${r.kn}</p><p class="big">${ok?gotWear(r.k,r.i)?`トロフィー「${t.n}」でもらった`:`カギで開けた物。本当は、${t.d}と、もらえる`:t.d+'と、もらえる'}</p>${ok||b<2?'':`<p class="mm">いま ${goalN(min(a,b),b)}</p>`}</div>${ok?'<p class="mm">見た目だけで、強さは変わらない。友だちの画面やランキングでも、この姿で出る</p>':''}`+back(ok?`<button class="btn main" type="button" data-a="wear">${on?'ぬぐ':'着る'}</button>`:'');
    bugPicture(g.querySelector('canvas'),dress(myBug(),undefined,{...now,[r.k]:r.i}));
  }else if(HAKO.d==='papers'){const n=META.seen[id]||0,y=inBox(META.seen,id);g.innerHTML=`<div class="hd"><canvas width="220" height="220"></canvas><h3>${y?KIND[id].n:'まだ切っていない'}</h3>${y?`<p class="sci">切った数 ${fmt(n)}枚</p>`:''}<p class="big">${y?PAPERS[id]:'遊んでいるうちに出てくる'}</p></div>`+back();halfPicture(g.querySelector('canvas'),id,y)}
  else{const t=TOOLS[id],n=inBox(META.tl,id);g.innerHTML=n?`<div class="hd" style="--c:${t.c}">${whyHtml(id,0).replace('<p class="nx">','<p class="mm">')}</div>`+back():`<div class="hd" style="--c:#cfc3a8">${t.ic}<h3>まだ見つけていない</h3><p class="big">${t.rare?'レアの文房具。ボスをたおした後に、必ず1枚まざる':'文房具を選ぶ時に出てくる'}</p></div>`+back()}
  g.hidden=false;g.scrollTop=0;g.style.animation='none';void g.offsetWidth;g.style.animation='';
}
$('#box').addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t){if(!boxWide()&&!e.target.closest('.tag')&&!$('#bxTag').hidden)boxTag('');return}A.unlock();const q=t.dataset,id=HAKO.sel;
  if(q.d){if(HAKO.d!==q.d){HAKO.d=q.d;A.rustle(.2);boxDraw();boxTag(boxWide()&&q.d==='bugs'?HAKO.id||META.bug:'')}}
  else if(q.id){A.snip(1);boxTag(q.id)}
  else if(q.a==='back'){A.rustle(.12);boxTag('')}
  else if(q.a==='wear'){wearOn(id);A.snip(2);const s=$('#bxBed').scrollTop;boxDraw();$('#bxBed').scrollTop=s;boxTag(id)}
  else if(q.a==='use'){META.bug=id;saveMeta();P.bug=dress(bugOf(id));P.feel=P.cape=null;A.snip(3);A.chime([4,7]);const s=$('#bxBed').scrollTop;boxDraw();$('#bxBed').scrollTop=s;boxTag(id)}
  else if(q.w||q.c){const r=bugRec(id);if(q.w)r.w=q.w;else r.c=+q.c;saveMeta();A.snip(1);if(META.bug===id){P.bug=dress(bugOf(id));P.feel=null}const s=$('#bxBed').scrollTop,y=$('#bxTag').scrollTop;boxDraw();$('#bxBed').scrollTop=s;boxTag(id);$('#bxTag').scrollTop=y}
});
