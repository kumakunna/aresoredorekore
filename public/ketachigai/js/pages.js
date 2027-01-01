/* ケタちがい ── 紙面のひな型
   それぞれの関数が Sheet に1面ぶんの作業(add)を積む。中身は毎回えらび直す。 */

const EAR = 62; /* 左下の「めくり」の大きさ */
const TIMER = {x:264,y:4.6,w:88,h:19.4, dx1:330, dx2:343, dy:14.6};
const ART_PHOTO = {tokyo:'tower',okuman:'portrait',mangaichi:'portrait',mannen:'pencils',roppo:'phone',janken:'apology',kouetsu:'apology',shichimi:'udon',isseki:'birds',tsuki:'moon',ichinen:'phone',kyoku:'penguins',
  kyushu:'train',eto:'cat',bikkuri:'culprit',zorome:'pencils',sumi:'pencils',manpo:'fuji',hikari:'fuji',shogatsu:'fuji',ryouri:'udon',nijugo:'phone',noruma:'portrait',mikka:'portrait'};
const PHOTO_CAP = {tower:'現在の東',apology:'頭を下げる校閲部',udon:'さびしくなった丼',birds:'右が三羽目',moon:'まだ遠い',phone:'31,536,000秒の一部',penguins:'見守る70羽の一部',
  train:'博多駅',cat:'まだ入っていない',culprit:'防犯カメラの映像',pencils:'きのうの分',fuji:'本文とは関係ない山',portrait:'本人'};

/* 記事ごとに変える説明文 */
const ART_CAP={janken:'頭を下げる大会本部',okuman:'130円は翌日返した',mangaichi:'備えていた本人',mannen:'インク切れの前に使った分',roppo:'判決の直後',noruma:'元日の本人',mikka:'四日目の本人',nijugo:'増えた1時間のようす',zorome:'折れた赤鉛筆。理由は同じく不明',sumi:'本文には出てこない鉛筆'};

/* 経度・緯度 → 天気図の上の位置 */
const geo=(lon,lat)=>[104+(lon-129)*13.6,297-(lat-30.6)*15.9];

/* ---------- 共通部品 ---------- */
function header(sh,pg){
  sh.htext(String(pg.no),pg.no>9?17:14,14.4,18.5,{font:'dela',align:'center'});
  sh.htext('面',pg.no>9?34:28,17,8.6,{font:'go'});
  sh.htext(`${DATE.y}年(令和${DATE.reiwa}年)${DATE.m}月${DATE.d}日 ${DATE.w}曜日`,44,11,7.7,{font:'go'});
  sh.htext('日刊ケタちがい',44,20,7.8,{font:'min'}); sh.htext(`第${pg.issue}号`,104,20,7,{font:'go'});
  sh.rect(TIMER.x,TIMER.y,TIMER.w,TIMER.h,C.ink);
  sh.htext('締切まで',TIMER.x+5,TIMER.y+TIMER.h/2+.2,9.6,{font:'go',color:C.white,bg:C.ink,food:false});
  sh.fancy(6,354,27.4,'double');
}
/* 2行に割れる見出しは、読点のところで割る */
function headLines(h){ const m=h.split(/[、 ]/).filter(Boolean); return m.length>=2?[m[0],m.slice(1).join('')]:[h]; }
function vHead(sh,lines,xr,y,hMax,cw,o={}){
  let x=xr; const st=o.style||'go';
  lines.forEach((t,i)=>{
    let w=i?cw*(o.second||.84):cw; const n=t.length; let cell=Math.min(w*(o.tall||1.1),hMax/n); if(cell<w*.74) w=cell/.74; const h=cell*n, yy=y+(i&&o.drop?Math.min(o.drop,hMax-h):0);
    if(st==='rev'&&i===0){ sh.rect(x-w-3,yy-1,w+3,h+4,o.bg||C.ink); sh.fitV(t,x-w-1.4,yy+1,w,h,{font:o.font||'go',color:C.white,bg:o.bg||C.ink}); x-=w+6.5; }
    else if(st==='tint'&&i===0){ sh.tint(x-w-3,yy-1,w+3,h+4,o.pat||'dots',o.tc||C.ink,.5); sh.fitV(t,x-w-1.4,yy+1,w,h,{font:o.font||'go',color:C.ink,stroke:[[C.paper,w*.17]]}); x-=w+6.5; }
    else { sh.fitV(t,x-w,yy,w,h,{font:o.font||(st==='min'?'min':st==='dela'?'dela':'go'),color:o.color||C.ink}); x-=w+3.2; }
  });
  return xr-x;
}
function tierRects(x,y,w,h,tiers,cuts,sh){
  const th=h/tiers,out=[];
  for(let t=0;t<tiers;t++){ let rx=x,rw=w; const ty=y+t*th;
    for(const c of cuts){ if(c.y<ty+th-3&&c.y+c.h>ty+3){ if(c.x<=rx+2){ const d=c.x+c.w-rx; rx+=d; rw-=d; } else if(c.x+c.w>=rx+rw-2) rw=c.x-rx; } }
    if(t&&sh) sh.line(rx,ty,rx+rw,ty,.4,C.faint);
    if(rw>9) out.push({x:rx,y:ty+2,w:rw,h:th-4}); }
  return out;
}
/* 文章の量に合わせて字の大きさを決める（9.4〜11.8） */
function bodyFit(sh,text,rects,o={}){
  let size=o.max||11.8; const min=o.min||9.2;
  for(;size>min;size-=.15){ const px=size*1.27,py=size*.975; let cap=0; for(const r of rects){ const rows=Math.floor((r.h+.5)/py),cols=Math.floor((r.w+px-size+.5)/px); cap+=Math.max(0,cols)*(rows-.35); } if(cap>=text.length+3) break; }
  return sh.body(text,rects,{...o,size});
}
function artBlock(sh,key,x,y,w,h,o={}){
  const a=typeof key==='string'?ARTICLES[key]:key, lines=o.one?[a.h.replace(/[ ]/g,'')]:headLines(a.h);
  const cuts=[]; let hy=y;
  if(o.flat){ /* 横見出し */
    const hh=o.hh||22; if(o.flat==='rev') sh.bandH(a.h,x,y,w,hh,{bg:o.bg}); else if(o.flat==='tint'){ sh.tint(x,y,w,hh,o.pat||'grad',o.tc||C.ink,.62); sh.fitH(a.h,x+w*.03,y+hh*.12,w*.94,hh*.76,{font:o.font||'go',stroke:[[C.paper,hh*.17]]}); } else sh.fitH(a.h,x,y+1,w,hh-2,{font:o.font||'min'});
    hy=y+hh+3; h-=hh+3;
    if(a.s&&o.sub!==false){ sh.htext(a.s,x+w/2,hy+4.4,8.6,{font:'go',align:'center'}); sh.line(x,hy+10.4,x+w,hy+10.4,.4); hy+=12.6; h-=12.6; }
  } else {
    const used=vHead(sh,lines,x+w,y+1,o.hh||h-2,o.cw||30,o); cuts.push({x:x+w-used,y,w:used,h:o.hh||h});
    if(a.s&&o.sub!==false){ const sw=o.sw||10.4,sx=x+w-used-sw-.6,n=a.s.length,sh2=Math.min((o.hh||h)-6,n*sw*1.04); sh.fitV(a.s,sx,y+4,sw,sh2,{font:'go'}); sh.line(sx-2.6,y+3,sx-2.6,y+5+sh2,.4); cuts[0].x-=sw+5.4; cuts[0].w+=sw+5.4; }
  }
  if(o.photo){ const pw=o.photo.w,ph=o.photo.h,k=o.photo.key||ART_PHOTO[key]||'fuji',px=o.photo.right?x+w-pw:x; sh.photo(k,px,hy,pw,ph,{cap:o.photo.cap===undefined?(ART_CAP[key]&&k===ART_PHOTO[key]?ART_CAP[key]:PHOTO_CAP[k]):o.photo.cap}); cuts.push({x:px-(o.photo.right?4:0),y:hy,w:pw+4,h:ph+11}); }
  const rects=tierRects(x,hy,w,h,o.tiers||1,cuts,sh);
  bodyFit(sh,a.b,rects,{max:o.max,min:o.min});
}
function brief(sh,b,x,y,w,h){ const hw=11; sh.rect(x+w-hw-2,y,hw+2,h*.62,C.ink); sh.fitV(b[0],x+w-hw-1,y+2,hw,h*.62-4,{font:'go',color:C.white,bg:C.ink}); bodyFit(sh,b[1],[{x,y,w:w-hw-5,h}],{max:10.8,min:8.4}); }

/* ---------- 広告 ---------- */
const AD = {
  soroban(sh,x,y,w,h){ const c=sh.c; sh.bg=C.white; sh.rect(x,y,w,h,C.white); sh.frame(x+1.5,y+1.5,w-3,h-3,1.4); sh.bandH('そろばん教室',x+4,y+4,w-8,h*.16,{bg:C.blue,font:'go'});
    drawSoroban(c,x+w*.09,y+h*.24,w*.82,h*.30); sh.htext('入会金0円',x+w/2,y+h*.63,h*.105,{font:'dela',align:'center',color:C.red}); sh.htext('月謝3,980円 週2回',x+w/2,y+h*.75,h*.072,{align:'center'}); sh.htext('4歳から88歳まで',x+w/2,y+h*.84,h*.066,{font:'min',align:'center'}); sh.htext('0は何回はじいても0',x+w/2,y+h*.925,h*.052,{font:'body',align:'center',color:C.body}); sh.bg=C.paper; },
  book(sh,x,y,w,h){ const c=sh.c; sh.bg='#ffe14d'; sh.rect(x,y,w,h,'#ffe14d'); sh.frame(x+.6,y+.6,w-1.2,h-1.2,1.2); sh.fitV('まだ数えてるの',x+w*.62,y+h*.045,w*.32,h*.80,{font:'dela'});
    sh.photo('portrait',x+w*.05,y+h*.05,w*.40,h*.36,{}); sh.htext('著者(47)',x+w*.25,y+h*.455,h*.052,{align:'center'}); sh.bg=C.red; sh.rect(x+w*.04,y+h*.50,w*.53,h*.25,C.red); sh.fitH('100万部',x+w*.06,y+h*.515,w*.49,h*.12,{font:'dela',color:C.white}); sh.fitH('突破!!',x+w*.09,y+h*.635,w*.43,h*.10,{font:'dela',color:'#ffe14d'}); sh.bg='#ffe14d';
    sh.htext('数えたら1冊残っていた',x+w*.30,y+h*.80,h*.044,{align:'center',font:'body'}); sh.htext('定価1,540円',x+w/2,y+h*.915,h*.078,{align:'center'}); sh.bg=C.paper; },
  room(sh,x,y,w,h){ const c=sh.c; sh.bg=C.white; sh.rect(x,y,w,h,C.white); sh.frame(x+.6,y+.6,w-1.2,h-1.2,1.2); sh.bandH('駅徒歩0分',x+3,y+3,w-6,h*.20,{bg:C.red,font:'dela'}); sh.htext('（駅です）',x+w/2,y+h*.285,h*.07,{align:'center'});
    const px=x+w*.12,py=y+h*.35,pw=w*.50,ph=h*.36; c.strokeStyle=C.ink; c.lineWidth=2; c.strokeRect(px,py,pw,ph); c.lineWidth=1; c.beginPath(); c.moveTo(px+pw*.36,py); c.lineTo(px+pw*.36,py+ph*.38); c.moveTo(px,py+ph*.55); c.lineTo(px+pw*.36,py+ph*.55); c.lineTo(px+pw*.36,py+ph); c.moveTo(px+pw*.36,py+ph*.38); c.arc(px+pw*.36,py+ph*.55,ph*.17,-Math.PI/2,0); c.stroke(); sh.htext('6畳',px+pw*.68,py+ph*.5,h*.085,{font:'min',align:'center'}); sh.htext('風呂',px+pw*.18,py+ph*.78,h*.045,{font:'body',align:'center'}); sh.htext('改札',px+pw*.18,py+ph*.28,h*.045,{font:'body',align:'center'});
    sh.fitV('築7年',x+w*.70,y+h*.35,w*.10,h*.36,{font:'min'}); sh.fitV('5時まで無人',x+w*.84,y+h*.35,w*.075,h*.36,{font:'body'}); sh.htext('家賃3.3万円',x+w/2,y+h*.82,h*.115,{font:'dela',align:'center'}); sh.htext('始発4時52分で起こされます',x+w/2,y+h*.925,h*.05,{font:'body',align:'center'}); sh.bg=C.paper; },
  job(sh,x,y,w,h){ sh.frame(x+.8,y+.8,w-1.6,h-1.6,1.6); sh.frame(x+3.4,y+3.4,w-6.8,h-6.8,.5); sh.bandV('急募',x+w*.80,y+h*.06,w*.145,h*.34,{bg:C.ink}); sh.fitV('四人目',x+w*.47,y+h*.06,w*.28,h*.62,{font:'dela'}); sh.fitV('三人組より',x+w*.335,y+h*.08,w*.095,h*.44,{font:'go'});
    bodyFit(sh,'歌えるか、おどれるか、2トン車を運転できる人。ほかの3人は、どれもできません。',[{x:x+w*.06,y:y+h*.07,w:w*.25,h:h*.62}],{max:9.4,min:6.4}); sh.htext('時給1,250円',x+w/2,y+h*.80,h*.115,{font:'dela',align:'center',color:C.red}); sh.htext('面接は4階 1人ずつ',x+w/2,y+h*.905,h*.058,{align:'center'}); },
  clock(sh,x,y,w,h){ const c=sh.c; sh.bg='#bfe6f2'; sh.rect(x,y,w,h,'#bfe6f2'); sh.frame(x+.6,y+.6,w-1.2,h-1.2,1.2); const r=Math.min(w*.30,h*.27),cx=x+w*.5,cy=y+h*.33; ell(c,cx+2,cy+2.4,r*1.12,r*1.12,'rgba(0,0,0,.28)'); ell(c,cx,cy,r*1.12,r*1.12,C.red); ell(c,cx,cy,r,r,C.white); sh.bg=C.white;
    for(let i=1;i<=12;i++){ const a=i/12*TAU-Math.PI/2; if(i===12) sh.htext('12',cx+Math.cos(a)*r*.80,cy+Math.sin(a)*r*.80,r*.27,{align:'center'}); else sh.htext(String(i),cx+Math.cos(a)*r*.80,cy+Math.sin(a)*r*.80,r*.27,{align:'center'}); }
    const hand=(t,l,ww)=>{ const a=t*TAU-Math.PI/2; c.strokeStyle=C.ink; c.lineWidth=ww; c.lineCap='round'; c.beginPath(); c.moveTo(cx,cy); c.lineTo(cx+Math.cos(a)*l,cy+Math.sin(a)*l); c.stroke(); }; hand((10+1/6)/12,r*.42,3); hand(1/6,r*.60,2); ell(c,cx,cy,2.2,2.2,C.red); sh.bg='#bfe6f2';
    sh.htext('10時10分だけ',x+w/2,y+h*.70,h*.075,{align:'center'}); sh.htext('半額 2,750円',x+w/2,y+h*.815,h*.11,{font:'dela',align:'center',color:C.red}); sh.htext('10時11分からは5,500円',x+w/2,y+h*.92,h*.054,{align:'center'}); sh.bg=C.paper; },
  cat(sh,x,y,w,h){ sh.bg=C.white; sh.rect(x,y,w,h,C.white); sh.frame(x+.6,y+.6,w-1.2,h-1.2,1.2); sh.fitH('さがしています',x+w*.05,y+h*.045,w*.90,h*.125,{font:'go',color:C.red}); sh.photo('cat',x+w*.06,y+h*.21,w*.48,h*.44,{cell:1.9});
    const L=['ミケ','3歳','足4本','耳2つ']; L.forEach((t,i)=>sh.htext(t,x+w*.59,y+h*(.27+i*.115),h*.082,{font:'go'})); sh.htext('お礼 にぼし30匹',x+w/2,y+h*.745,h*.088,{align:'center'}); sh.htext('10日前から帰りません',x+w/2,y+h*.845,h*.062,{font:'body',align:'center'}); sh.htext('（7回目）',x+w/2,y+h*.925,h*.062,{font:'body',align:'center'}); sh.bg=C.paper; },
  phone(sh,x,y,w,h){ sh.bg=C.yellow; sh.rect(x,y,w,h,C.yellow); sh.frame(x+.8,y+.8,w-1.6,h-1.6,1.6); sh.htext('日本一おぼえやすい番号',x+w/2,y+h*.17,h*.14,{align:'center'}); sh.fitH('000-0000-0000',x+w*.05,y+h*.30,w*.90,h*.38,{font:'dela',color:C.red,digitUp:1}); sh.htext('この番号は使われておりません',x+w/2,y+h*.84,h*.12,{align:'center',font:'body'}); sh.bg=C.paper; },
  notice(sh,x,y,w,h){ /* 注意書き。載は0が44個 */ sh.htext('本紙の無断転載を禁じます',x+w/2,y+h/2,Math.min(7.4,h*.7),{align:'center',font:'body',color:C.body}); }
};
const ADS = ['soroban','book','room','job','clock','cat'];

/* キリトリ線のクーポン。点線を全部なぞると切り取れる */
function couponBox(sh,x,y,w,h){
  sh.bg=C.white; sh.rect(x,y,w,h,C.white); sh.htext('キリトリ',x+w/2,y+7.2,7,{align:'center',food:false}); sh.fitH('10桁',x+w*.12,y+12,w*.76,h*.42,{font:'dela',color:C.red}); sh.htext('引換券',x+w/2,y+h*.76,h*.17,{align:'center',font:'go'});
  /* 券の中の字は切らせない（券ごと切り取る） */
  sh.food=sh.food.filter(f=>!(f.x>x&&f.x<x+w&&f.y>y&&f.y<y+h));
  const per=2*(w+h),n=Math.round(per/11),pts=[]; for(let i=0;i<n;i++){ let d=(i+.5)/n*per; let p; if(d<w) p=[x+d,y,0]; else if(d<w+h) p=[x+w,y+d-w,1]; else if(d<2*w+h) p=[x+w-(d-w-h),y+h,0]; else p=[x,y+h-(d-2*w-h),1]; pts.push({x:p[0],y:p[1],v:p[2],cut:false}); }
  sh.coupon={x,y,w,h,pts,left:pts.length,done:false}; sh.bg=C.paper;
}

/* ---------- 面 ---------- */
/* 練習の1枚：なぞる数字の列と、「済」のはんこの場所 */
const LESSON={x0:26,x1:336,y:219,seal:[306,139],one:[8,96,344,196],two:[8,304,344,132]};

const PAGES = {
  /* 0. 練習の1枚（はじめての人だけ）。文の中の数は切れないので、さいごに6つだけ切れる字を置く */
  lesson(sh){
    const c=sh.c, L=LESSON, step=(b,n,t,s)=>{ const [x,y,w,h]=b; sh.rect(x+3,y+4,w,h,'rgba(20,20,16,.30)'); sh.rect(x,y,w,h,C.white); sh.frame(x,y,w,h,1.8); sh.rect(x,y,44,44,C.ink); sh.htext(n,x+22,y+22,30,{font:'dela',align:'center',color:C.yellow}); sh.htext(t,x+56,y+23,25,{font:'dela'}); sh.htext(s,x+14,y+62,13.6,{font:'go'}); };
    sh.add(()=>{ sh.htext('練習用',8,16,11,{font:'go'}); sh.rect(TIMER.x-32,TIMER.y,TIMER.w+32,TIMER.h,C.ink); sh.htext('時間は止まっています',TIMER.x-26,TIMER.y+TIMER.h/2,10.8,{color:C.yellow}); sh.fancy(6,354,27.4,'double'); sh.fitH('はさみの練習',12,37,336,48,{font:'dela',color:C.red}); });
    sh.add(()=>{ step(L.one,'1','なぞって切る','押したまま、右へ動かす'); step(L.two,'2','左下の角を切る','次の面へ進む');
      /* 小さな絵：角のめくれた新聞と、はさみ */ c.save(); c.translate(262,318); c.fillStyle='rgba(20,20,16,.30)'; c.fillRect(3,4,76,104); c.fillStyle=C.yellow; c.fillRect(0,0,76,104); c.beginPath(); c.moveTo(0,0); c.lineTo(76,0); c.lineTo(76,104); c.lineTo(34,104); c.lineTo(0,70); c.closePath(); c.fillStyle=C.paperHi; c.fill(); c.strokeStyle=C.ink; c.lineWidth=1.6; c.stroke(); c.fillStyle=C.ink; c.fillRect(8,9,60,9); c.fillStyle=C.faint; for(let i=0;i<5;i++) c.fillRect(i>3?40:8,26+i*9,i>3?28:60,3.4); c.beginPath(); c.moveTo(0,70); c.lineTo(34,70); c.lineTo(34,104); c.closePath(); c.fillStyle=C.white; c.fill(); c.stroke(); c.translate(6,100); c.rotate(.62); c.scale(.5,.5); drawScissors(c,.5,'classic'); c.restore(); });
    sh.add(()=>{ sh.fancy(84,352,452,'double'); sh.fitH('角を切ったら本番',92,462,256,30,{font:'go'}); sh.htext('切った数字は、後ろにつながる。',92,514,13.4,{font:'min'}); sh.htext('45秒で、いちばん長い数をつくる。',92,536,13.4,{font:'min'}); });
    sh.add(()=>{ sh.food=[]; sh.bg=C.white; '314159'.split('').forEach((d,i)=>{ const x=L.x0+28+i*52; sh.glyph(d,x,L.y,62,{font:'dela',color:C.red}); sh.addFood({ch:d,kind:'d',val:d,x,y:L.y,w:46,h:58,size:62,font:'dela',color:C.red,bg:C.white}); }); sh.bg=C.paper; });
  },

  /* 1. チラシ */
  flyer(sh,pg){
    const R=sh.R,c=sh.c,Y='#ffe01a';
    sh.add(()=>{ sh.bg=Y; sh.rect(6,31,348,563,Y); c.save(); c.beginPath(); c.rect(6,31,348,104); c.clip(); c.fillStyle='#ffc400'; for(let i=0;i<36;i+=2){ c.beginPath(); c.moveTo(180,150); const a=i/36*TAU,b=(i+1)/36*TAU; c.lineTo(180+Math.cos(a)*400,150+Math.sin(a)*400); c.lineTo(180+Math.cos(b)*400,150+Math.sin(b)*400); c.fill(); } c.restore();
      sh.fitH('数字の大安売り',20,38,252,44,{font:'dela',color:C.red,stroke:[[C.white,9]]}); sh.fitH('ぜんぶ持ってって',24,88,226,26,{font:'pop',color:C.ink});
      sh.bg=C.red; c.fillStyle=C.red; c.beginPath(); for(let i=0;i<28;i++){ const a=i/28*TAU,r=i%2?39:33; c.lineTo(311+Math.cos(a)*r,79+Math.sin(a)*r); } c.fill(); sh.htext('本日',311,62,11.5,{align:'center',color:C.white}); sh.htext('9時',311,79,20,{font:'dela',align:'center',color:Y}); sh.htext('開店',311,96,11.5,{align:'center',color:C.white}); sh.bg=Y; });
    const goods=[['tomato','トマト 1個','98','円'],['milk','牛乳 1本','178','円'],['eggs','たまご 10個','238','円'],['fish','アジ 3匹','399','円'],['daikon','大根 1本','128','円'],['bread','食パン 6枚','158','円'],['onion','玉ねぎ 4個','165','円'],['meat','極上牛肉 200g','980','円']];
    const pick=shuffle(goods,R).slice(0,5); const cell=[[8,139,170,96],[182,139,170,96],[8,239,170,96],[182,239,170,96],[8,339,170,96]];
    pick.forEach((g,i)=>sh.add(()=>{ const [x,y,w,h]=cell[i]; sh.bg=C.white; sh.rect(x,y,w,h,C.white); sh.frame(x,y,w,h,1.4); c.save(); c.translate(x+6,y+20); c.scale(1.02,1.02); ITEM[g[0]](c); c.restore(); sh.htext(g[1],x+7,y+11,10.6,{font:'go'}); const big=g[2]; sh.fitH(big,x+70,y+27,big.length*24.6,50,{font:'dela',color:C.red,digitUp:1.0}); sh.htext(g[3],x+72+big.length*24.6,y+68,14,{font:'go',color:C.red}); if(i%2===0) sh.htext('お一人様2点まで',x+w-6,y+88,7.4,{align:'right',font:'go'}); sh.bg=Y; }));
    sh.add(()=>{ couponBox(sh,196,349,142,78); });
    sh.add(()=>{ sh.bg=C.blue; sh.rect(8,440,344,58,C.blue); sh.htext('ポイント5倍デー',18,456,14,{color:C.white}); sh.htext('ただし5倍しても0の方は0',18,475,9.4,{color:C.white}); sh.htext('会員番号 0000001 の方は返事をしてください',18,488.6,8,{color:C.white}); c.save(); c.translate(306,469); c.rotate(-.12); ell(c,0,0,38,22,Y); c.restore(); sh.bg=Y; sh.htext('5倍',306,469,24,{font:'dela',align:'center',color:C.red});
      sh.bg=C.white; sh.rect(66,503,286,44,C.white); sh.frame(66,503,286,44,1.4); sh.htext('レジ袋 3円',74,517,12); sh.htext('大きいレジ袋 5円',74,535,12); sh.htext('もっと大きいレジ袋',216,517,10.4); sh.htext('7円 (人が入れます)',216,535,10.4); sh.bg=Y;
      sh.htext('スーパー まるかず 営業時間 9:00〜21:00 年中無休(1月1日は休み)',348,559,7.6,{align:'right'}); sh.htext('駐車場 15台(うち3台は店長)',348,571,7.6,{align:'right'}); sh.htext('チラシの無断転載を禁じます',348,583.4,6.6,{align:'right',font:'body',color:C.body}); sh.bg=C.paper; });
  },

  /* 2. 社会面 */
  news(sh,pg){
    const R=sh.R, used=pg.used, take=()=>pg.take(R);
    const main=pg.main||take(), b=take(), d=take();
    sh.add(()=>{ const ph=ART_PHOTO[main]; artBlock(sh,main,8,31,344,178,{cw:46,second:.80,style:pg.main?'rev':['rev','tint','go'][Math.floor(R()*3)],pat:'dots',font:R()<.5&&!pg.main?'min':'go',tiers:2,photo:{key:ph||'fuji',w:142,h:100},sw:12.5,drop:16,max:15.6}); });
    sh.add(()=>{ sh.fancy(8,352,213,'double'); sh.line(180,218,180,330,.5); artBlock(sh,b,186,218,166,112,{cw:27,font:'min',style:'min'}); });
    sh.add(()=>{ artBlock(sh,d,8,218,166,112,{cw:25,style:R()<.5?'tint':'go',pat:'slash'}); });
    const bs=shuffle(BRIEFS,R).slice(0,4);
    sh.add(()=>{ sh.fancy(8,352,335,'dia'); bs.forEach((t,i)=>{ const x=8+i*86.6; brief(sh,t,x+2,342,81,60); if(i) sh.line(x-1.2,342,x-1.2,402,.4,C.faint); }); });
    const ads=shuffle(ADS,R).slice(0,3);
    sh.add(()=>{ sh.line(6,407.5,354,407.5,2.2); AD[ads[0]](sh,240,412,112,146); }); sh.add(()=>AD[ads[1]](sh,124,412,112,146)); sh.add(()=>AD[ads[2]](sh,8,412,112,146));
    sh.add(()=>{ sh.rect(66,562,286,26,C.ink); sh.bg=C.ink; sh.htext('広告のお申し込みは 1面から24面まで どこでも可',209,570.6,8.2,{align:'center',color:C.white,bg:C.ink}); sh.htext(R()<.5?'本紙の無断転載を禁じます':'本紙をお読みになるときは明るい所で',209,581.4,6.4,{align:'center',font:'body',color:'#c9c9c2',bg:C.ink}); sh.bg=C.paper; });
  },

  /* 3. 株価らん */
  stock(sh,pg){
    const R=sh.R; const names=shuffle(STOCKS,R).slice(0,29); names.splice(3+Math.floor(R()*20),0,STOCKS_RARE[Math.floor(R()*STOCKS_RARE.length)]);
    sh.add(()=>{ sh.bandH('株式',8,31,70,30,{bg:C.ink,font:'min'}); sh.htext(`${DATE.m}月${DATE.d-1||30}日終値 (円) ▲は上げ ▼は下げ`,84,38,8); sh.htext('ケタ平均',84,53,11,{font:'min'}); sh.htext('38,915円',134,52,17,{font:'dela'}); sh.htext('▲126',228,53,13,{font:'go',color:C.red}); sh.htext('なぜ上がったかは',352,40,7.4,{font:'body',align:'right',color:C.body}); sh.htext('9面まで見てもありません',352,50,7.4,{font:'body',align:'right',color:C.body}); sh.line(6,65,354,65,1.6); });
    const cw=114.6,rh=17.2; for(let k=0;k<3;k++) sh.add(()=>{ const x=8+k*(cw+.4); if(k) sh.line(x-1,68,x-1,68+10*rh,.4);
      for(let i=0;i<10;i++){ const y=68+i*rh+rh/2; if(i%2) sh.rect(x,y-rh/2,cw-2,rh,'rgba(27,26,24,.07)'); const nm=names[k*10+i], up=R()<.55, p=Math.floor(Math.pow(R(),2)*8800+110), d=Math.floor(R()*89+1); sh.htext(nm,x+2,y,nm.length>5?8:9,{font:'body'}); sh.htext(String(p),x+81,y,11.6,{font:'go',align:'right'}); sh.htext(up?'▲':'▼',x+90,y,6.4,{align:'center',color:up?C.red:C.ink}); sh.htext(String(d),x+cw-3,y,11.6,{font:'go',align:'right',color:up?C.red:C.ink}); } });
    sh.add(()=>{ sh.line(6,243,354,243,1.6); /* 折れ線 */ const c=sh.c,x=8,y=250,w=164,h=98; sh.frame(x,y,w,h,.6); for(let i=1;i<5;i++) sh.line(x,y+h*i/5,x+w,y+h*i/5,.3,C.faint); const pts=[]; let v=.62; for(let i=0;i<=40;i++){ v=clamp(v+(R()-.52)*.13,.12,.9); pts.push([x+w*i/40,y+h*(i===40?.16:v)]); } c.beginPath(); c.moveTo(x,y+h); pts.forEach(p=>c.lineTo(p[0],p[1])); c.lineTo(x+w,y+h); c.closePath(); c.save(); c.clip(); sh.tint(x,y,w,h,'dots',C.ink,.35); c.restore(); c.strokeStyle=C.ink; c.lineWidth=1.8; c.lineJoin='round'; c.beginPath(); pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.stroke();
      ['40000','30000','20000'].forEach((t,i)=>sh.htext(t,x+3,y+10+i*h*.32,7.6,{font:'go',stroke:[[C.paper,2.4]]})); sh.bg=C.red; sh.rect(x+84,y+h-20,78,16,C.red); sh.htext('だいたいこんな感じ',x+123,y+h-12,7.6,{align:'center',color:C.white}); sh.bg=C.paper; });
    const a=pg.takeOf(R,['ichien','zeroen','shisha','hyakuten','ichinen','nijugo']), b=pg.take(R);
    sh.add(()=>artBlock(sh,a,178,250,174,100,{cw:27,style:'min',font:'min'}));
    sh.add(()=>{ sh.fancy(8,352,356,'wave'); artBlock(sh,b,8,362,214,112,{cw:32,style:'rev',photo:null,tiers:1}); sh.line(227,362,227,474,.5); AD[shuffle(['soroban','clock','job'],R)[0]](sh,232,362,120,146); });
    sh.add(()=>{ sh.bg=C.ink; sh.rect(8,480,218,28,C.ink); sh.htext('為替 1円=1円',117,494,14,{align:'center',color:C.white,font:'go'}); sh.bg=C.paper; AD.phone(sh,68,514,284,56); if(R()<.45) AD.notice(sh,68,573,284,14); else sh.htext('株価は1株あたり。10株買うと10倍です。',210,580,7.4,{align:'center',font:'body',color:C.body}); });
  },

  /* 4. スポーツ面 */
  sports(sh,pg){
    const R=sh.R,c=sh.c;
    sh.add(()=>{ sh.bg=C.red; sh.rect(6,31,348,92,C.red); sh.tint(6,31,348,92,'rays','#c01f0b',1); sh.fitH('10点差を9回に',14,35,222,33,{font:'dela',color:C.white,stroke:[[C.ink,7]]}); sh.fitH('大逆転!!',14,70,300,50,{font:'dela',color:C.yellow,stroke:[[C.ink,13],[C.red,5]]}); sh.bg=C.ink; sh.rect(244,36,104,28,C.ink); sh.htext('おでんリーグ',296,44,10,{align:'center',color:C.white,bg:C.ink}); sh.htext('最終143試合目',296,56.6,10,{align:'center',color:C.yellow,bg:C.ink}); sh.bg=C.paper; });
    sh.add(()=>{ sh.photo('batter',8,128,176,124,{cap:'12球目を打つ背番号88。打つまでに11球見た'});
      const x=190,y=128,cw=12.1; sh.frame(x,y,162,50,.8); sh.rect(x,y,162,13,C.ink); const inn=['1','2','3','4','5','6','7','8','9','計']; const A=[0,3,0,2,0,4,0,1,0,10],B=[0,0,0,0,0,0,0,0,11,11]; inn.forEach((t,i)=>{ const cx=x+35+i*cw+(i===8?1.5:i===9?8:0); sh.htext(t,cx,y+6.6,8.4,{align:'center',color:C.white,bg:C.ink}); sh.htext(String(A[i]),cx,y+22.4,i===9?11.6:10.4,{align:'center',font:'go'}); sh.htext(String(B[i]),cx,y+40.4,i>7?11.6:10.4,{align:'center',font:'go',color:i>7?C.red:C.ink}); }); sh.htext('ハンペン',x+2,y+22.4,6.4); sh.htext('チクワ',x+2,y+40.4,6.4); sh.line(x,y+31.6,x+162,y+31.6,.4);
      bodyFit(sh,'　九回裏、二死満塁。10点を追うチクワは、ここから11人が続けて打った。最後は背番号88が左中間へ運び、三人がかえった。監督(54)は「八回までは記憶にない」と話す。',[{x:190,y:182,w:162,h:78}],{max:11}); });
    sh.add(()=>{ sh.line(6,266,354,266,1.6); sh.bandV('順位表',334,272,18,96,{bg:C.ink}); const T=[['ダイコン',84,56,3,'600','—'],['タマゴ',80,60,3,'571','4'],['ハンペン',75,65,3,'536','9'],['チクワ',70,70,3,'500','14'],['ガンモ',58,82,3,'414','26'],['コンブ',53,87,3,'379','31']]; ['勝','敗','分','率','差'].forEach((t,i)=>sh.htext(t,[128,166,200,244,296][i],277.6,7.6,{align:'center'}));
      T.forEach((r,i)=>{ const y=291+i*14.4; if(i%2===0) sh.rect(8,y-7.2,322,14.4,'rgba(27,26,24,.08)'); sh.htext(String(i+1),18,y,11.6,{font:'dela',align:'center'}); sh.htext(r[0],30,y,10,{font:'go'}); sh.htext(String(r[1]),128,y,12,{font:'go',align:'center'}); sh.htext(String(r[2]),166,y,12,{font:'go',align:'center'}); sh.htext(String(r[3]),200,y,12,{font:'go',align:'center'}); sh.htext('.'+r[4],244,y,12,{font:'go',align:'center'}); sh.htext(r[5],296,y,12,{font:'go',align:'center'}); }); });
    const a=pg.takeOf(R,['nanakorobi','manpo','hikari','daiku','mikka']);
    sh.add(()=>{ sh.line(6,376,354,376,1.6); artBlock(sh,a,8,382,208,104,{cw:31,style:'tint',pat:'slash'}); sh.line(221,382,221,486,.5); sh.bg=C.yellow; sh.rect(226,382,126,104,C.yellow); sh.fitH('42195歩',232,388,114,28,{font:'dela'}); sh.bg=C.yellow; bodyFit(sh,'　42.195キロのマラソンを、42195歩で走った選手が2位になった。1歩1メートル。1位は歩幅を数えていなかった。',[{x:231,y:420,w:117,h:62}],{max:10.4}); sh.bg=C.paper; });
    const ads=shuffle(['room','clock','cat','soroban'],R);
    sh.add(()=>{ sh.line(6,491,354,491,2.2); sh.bg=C.blue; sh.rect(68,496,284,92,C.blue); sh.fitH('打率1割でも1番',78,502,264,34,{font:'dela',color:C.white}); sh.htext('1番バッター専用サプリ「イチ」 30粒入り 1,111円',210,547,9.4,{align:'center',color:C.white}); sh.htext('一億人に1人が効いたと答え、残りは飲んでいません',210,561,8,{align:'center',color:'#cfe0ff'}); sh.htext(R()<.5?'写真の無断転載を禁じます':'試合の結果は逆から読まないでください',210,576,6.6,{align:'center',font:'body',color:'#cfe0ff'}); sh.bg=C.paper; });
  },

  /* 5. テレビらん */
  tv(sh,pg){
    const R=sh.R,c=sh.c,P=shuffle(TV,R); const ch=[['ケタテレビ','1',C.red],['一万石放送','4',C.blue],['TVゼロ','0',C.ink]]; let n=0;
    sh.add(()=>{ sh.bandH('テレビ',8,31,84,26,{bg:C.ink,font:'dela'}); sh.htext(`${DATE.d}日(${DATE.w})`,98,45,18,{font:'dela'}); sh.htext('番組は変わることがあります。',352,38,7.4,{align:'right',font:'body',color:C.body}); sh.htext('見る人も変わることがあります。',352,49,7.4,{align:'right',font:'body',color:C.body}); });
    ch.forEach((h,k)=>sh.add(()=>{ const x=8+k*115,w=113; sh.bg=h[2]; sh.rect(x,61,w,20,h[2]); sh.htext(h[1],x+14,71,17,{font:'dela',align:'center',color:C.yellow}); sh.htext(h[0],x+66,71.4,11,{align:'center',color:C.white}); sh.bg=C.paper; let y=81; const times=k===0?[['5','00'],['6','30'],['7','00'],['8','57'],['10','00'],['11','45']]:k===1?[['4','55'],['6','00'],['7','30'],['9','00'],['10','54'],['0','25']]:[['5','30'],['6','45'],['8','00'],['9','15'],['11','00'],['1','30']]; const hs=[44,52,62,58,50,46].map((v,i)=>v+((i+k)%2?6:-4)); const tot=hs.reduce((a,b)=>a+b); times.forEach((t,i)=>{ const hh=hs[i]/tot*322; const col=(i+k)%3===0?'#f3d9d3':(i+k)%3===1?'#d6e6ec':C.paperHi; sh.bg=col; sh.rect(x,y,w,hh,col); sh.frame(x,y,w,hh,.5); sh.htext(t[0],x+13,y+10,13.6,{font:'dela',align:'center'}); sh.htext(t[1],x+30,y+9,9,{font:'go',align:'center'}); const p=P[n++%P.length]; if(p[0]){ sh.bg=C.ink; sh.rect(x+w-13,y+4,10,10,C.ink); sh.htext(p[0],x+w-8,y+9.2,7.4,{align:'center',color:C.white}); sh.bg=col; } sh.htext(p[1],x+5,y+24.6,Math.min(12,(w-10)/p[1].length),{font:'go'}); const s=TV_SUB[(n*7+k)%TV_SUB.length]; if(hh>43) sh.htext(s,x+5,y+37.6,Math.min(8.6,(w-10)/s.length*1.02),{font:'body',color:C.body}); y+=hh; }); sh.bg=C.paper; }));
    const a=pg.takeOf(R,['nijugo','ichinen','kaidan','eto','okkuu','zenchou']);
    sh.add(()=>{ sh.line(6,408,354,408,1.6); artBlock(sh,a,130,414,222,106,{cw:33,style:'rev',bg:C.ink,photo:{w:0,h:0,key:'cat'}&&null}); sh.line(125,414,125,520,.5); sh.bandH('4コマ',8,414,112,17,{bg:C.ink}); /* 休載中の4コマ */ for(let i=0;i<3;i++){ const y=434+i*29.6; sh.bg=C.white; sh.rect(8,y,112,27,C.white); sh.frame(8,y,112,27,1); } const f=(x,y,m)=>{ ell(c,x,y,7.4,7,C.white); c.strokeStyle=C.ink; c.lineWidth=1.2; c.stroke(); ell(c,x-2.4,y-1,.9,1.2,C.ink); ell(c,x+2.4,y-1,.9,1.2,C.ink); c.beginPath(); if(m) c.arc(x,y+1.4,2.2,0,Math.PI); else { c.moveTo(x-1.8,y+3); c.lineTo(x+1.8,y+3);} c.stroke(); }; f(24,449,1); sh.htext('1コマ目です',38,443,8.4,{font:'hand'}); f(102,479,0); sh.htext('2コマ目です',14,473,8.4,{font:'hand'}); f(24,508,0); f(44,508,1); sh.htext('3コマ目、終',56,503,8.4,{font:'hand'}); sh.bg=C.paper; });
    sh.add(()=>{ AD.phone(sh,68,526,284,46); if(R()<.45) AD.notice(sh,68,575,284,12); else sh.htext('4コマ目は休みます',210,581,7.4,{align:'center',font:'body',color:C.body}); });
  },

  /* 6. 天気とこよみ */
  weather(sh,pg){
    const R=sh.R,c=sh.c;
    sh.add(()=>{ sh.bandH('数のつく町の天気',8,31,200,24,{bg:C.blue,font:'go'}); sh.htext('数のつかない町は、空を見てください。',352,49,7.4,{align:'right',font:'body',color:C.body});
      c.fillStyle='#c4dfe6'; c.fillRect(8,58,344,242); sh.tint(8,58,344,242,'dots','#8cbccb',.55);
      const land=(p)=>{ c.beginPath(); for(let i=0;i<p.length;i+=2){ const q=geo(p[i],p[i+1]); i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]); } c.closePath(); };
      c.save(); c.beginPath(); c.rect(8,58,344,242); c.clip(); for(const k in JAPAN){ c.save(); c.translate(2.2,2.8); land(JAPAN[k]); c.fillStyle='rgba(20,60,74,.42)'; c.fill(); c.restore(); land(JAPAN[k]); c.fillStyle=C.paperHi; c.fill(); c.strokeStyle=C.ink; c.lineWidth=1; c.lineJoin='round'; c.stroke(); } c.restore(); });
    sh.add(()=>{ TOWNS.forEach(t=>{ const [x,y]=geo(t[1],t[2]),hi=Math.floor(R()*9+4),lo=Math.floor(R()*4+1),bw=t[0].length*8.6+(hi>9?37:31),bx=t[3]-bw/2,by=t[4]; sh.line(x,y,clamp(x,bx+2,bx+bw-2),by,.7); ell(c,x,y,2.1,2.1,C.red); sh.bg=C.white; sh.rect(bx,by-7.4,bw,14.8,C.white); sh.frame(bx,by-7.4,bw,14.8,.7); sh.htext(t[0],bx+3,by+.3,8.4,{font:'min'}); const nx=bx+t[0].length*8.6+(hi>9?11:8); sh.htext(String(hi),nx,by+.3,11,{font:'go',color:C.red,align:'center'}); sh.htext('/',nx+(hi>9?9:6.5),by,8,{align:'center'}); sh.htext(String(lo),nx+(hi>9?16:14),by+.3,11,{font:'go',color:C.blue,align:'center'}); sh.bg=C.paper; }); });
    sh.add(()=>{ sh.line(6,305,354,305,1.6); /* こよみ */ const x=8,y=311,w=204,h=170,cw=w/7; sh.bandH(`${DATE.m}月`,x,y,58,22,{bg:C.red,font:'dela'}); sh.htext(`${DATE.y}`,x+66,y+12,15,{font:'dela'}); sh.htext('今月は1日からです',x+w,y+12,8,{align:'right',font:'body',color:C.body}); const f=new Date(DATE.y,DATE.m-1,1).getDay(),n=new Date(DATE.y,DATE.m,0).getDate(); for(let i=0;i<7;i++) sh.htext(DOW[i],x+cw*(i+.5),y+31,8,{align:'center',color:i===0?C.red:i===6?C.blue:C.ink}); const rows=Math.ceil((f+n)/7),rh=(h-40)/rows; for(let d=1;d<=n;d++){ const k=f+d-1,cx=x+cw*(k%7+.5),cy=y+40+rh*(Math.floor(k/7)+.5); if(d===DATE.d){ sh.bg=C.yellow; ell(sh.c,cx,cy,11.4,10.6,C.yellow); } sh.htext(String(d),cx,cy,14.6,{font:'go',align:'center',color:k%7===0?C.red:k%7===6?C.blue:C.ink}); sh.bg=C.paper; } });
    const a=pg.takeOf(R,['shogatsu','tsuki','kyushu','shikoku','nijugo']);
    sh.add(()=>{ sh.line(217,311,217,480,.5); artBlock(sh,a,222,311,130,170,{cw:27,style:'min',font:'min',hh:118,tiers:2,sw:9.6}); });
    sh.add(()=>{ sh.line(6,487,354,487,2.2); const b=shuffle(BRIEFS,R).slice(0,2); brief(sh,b[0],242,494,108,52); sh.line(238,494,238,546,.4,C.faint); brief(sh,b[1],128,494,106,52); AD.job; sh.bg=C.blue; sh.rect(8,494,114,52,C.blue); sh.htext('降水確率',65,507,10,{align:'center',color:C.white}); sh.htext('100%か0%',65,526,17,{font:'dela',align:'center',color:C.white}); sh.bg=C.paper; sh.rect(68,553,284,34,C.ink); sh.bg=C.ink; sh.htext('日の出 6時49分 日の入り 16時32分',210,564,10.4,{align:'center',color:C.white}); sh.htext(R()<.5?'天気図の無断転載を禁じます':'日の入りが先の日は、作っていません',210,578,6.8,{align:'center',font:'body',color:'#c9c9c2'}); sh.bg=C.paper; });
  },

  /* 7. 娯楽面（数独・詰将棋・占い） */
  puzzle(sh,pg){
    const R=sh.R,c=sh.c; const S=['53..7....','6..195...','.98....6.','8...6...3','4..8.3..1','7...2...6','.6....28.','...419..5','....8..79'];
    /* 行と数字を入れかえて毎回ちがう盤にする */
    const map=shuffle(['1','2','3','4','5','6','7','8','9'],R), rows=shuffle([0,1,2],R).flatMap(b=>shuffle([0,1,2],R).map(r=>b*3+r));
    sh.add(()=>{ sh.bandH('数字パズル',8,31,104,20,{bg:C.ink}); sh.htext('1から9を入れる',118,42,9,{font:'body',color:C.body}); sh.bg=C.white; const x=8,y=56,q=22.6; sh.rect(x,y,q*9,q*9,C.white); for(let i=0;i<=9;i++){ const lw=i%3?.5:2; sh.line(x,y+i*q,x+q*9,y+i*q,lw); sh.line(x+i*q,y,x+i*q,y+q*9,lw); } rows.forEach((r,j)=>[...S[r]].forEach((ch,i)=>{ if(ch!=='.') sh.htext(map[+ch-1],x+q*(i+.5),y+q*(j+.5),16,{font:'go',align:'center'}); })); sh.bg=C.paper; });
    sh.add(()=>{ /* 詰将棋 */ const x=222,y=70,q=13; sh.bandH('詰将棋',222,31,64,18,{bg:C.red,font:'min'}); sh.htext('1手詰',292,41,11,{font:'min'}); sh.rect(x,y,q*9,q*9,'#ecd9a6'); for(let i=0;i<=9;i++){ sh.line(x,y+i*q,x+q*9,y+i*q,i%9?.4:1.2); sh.line(x+i*q,y,x+i*q,y+q*9,i%9?.4:1.2); } for(let i=0;i<9;i++){ sh.htext(String(9-i),x+q*(i+.5),y-6.4,8.6,{align:'center'}); sh.htext('一二三四五六七八九'[i],x+q*9+6.2,y+q*(i+.5),8.6,{align:'center',font:'min'}); }
      const pc=(col,row,t,up)=>{ const cx=x+q*(9-col+.5),cy=y+q*(row-.5); c.save(); c.translate(cx,cy); if(!up) c.rotate(Math.PI); poly(c,[[0,-5.6],[4,-3.8],[4.9,5.6],[-4.9,5.6],[-4,-3.8]],'#f8ecc8'); c.strokeStyle=C.ink; c.lineWidth=.6; c.stroke(); c.restore(); sh.glyph(t,cx,cy+(up?.8:-.8),8.4,{font:'min',rot:up?0:Math.PI}); }; pc(1,1,'玉',false); pc(2,1,'桂',false); pc(2,3,'歩',true); pc(9,1,'香',false); pc(9,9,'香',true); pc(8,9,'桂',true); sh.htext('持駒 金　1分で初段',x,y+q*9+9,8.4,{font:'body'}); sh.htext('▲2二金まで',x,y+q*9+21,9.4,{font:'min'}); sh.htext('（答えを書いてしまいました）',x,y+q*9+32,7.2,{font:'body',color:C.body}); });
    sh.add(()=>{ sh.fancy(8,352,266,'wave'); sh.bandH('きょうの運勢',8,272,122,20,{bg:C.magenta,font:'pop'}); const L=shuffle(URANAI,R); L.forEach((u,i)=>{ const k=i%2,x=8+k*174,y=302+Math.floor(i/2)*22; if(Math.floor(i/2)%2===0&&k===0) sh.rect(8,y-10.5,344,21.6,'rgba(216,11,108,.10)'); sh.htext(String(i+1),x+11,y,i<3?17:13,{font:'dela',align:'center',color:i<3?C.magenta:C.ink}); sh.htext('位',x+26,y+2,7.4); sh.htext(u[0],x+36,y,9.8,{font:'go'}); sh.htext(u[1],x+90,y,Math.min(8,82/u[1].length*1.02),{font:'body',color:C.body}); }); });
    const b=pg.takeOf(R,['sosuu','shisha','kaidan','isseki','senzai']);
    sh.add(()=>{ sh.fancy(8,352,436,'dia'); artBlock(sh,b,150,443,202,104,{cw:31,style:'go'}); sh.line(145,443,145,547,.5); /* 点つなぎ */ sh.htext('点つなぎ',8,449,9.6); sh.htext('(1から12へ)',52,449,8); const D=[[76,466],[92,474],[106,468],[104,486],[118,498],[100,506],[96,522],[80,514],[62,524],[60,506],[42,500],[56,484]]; D.forEach((p,i)=>{ ell(c,p[0],p[1],1.5,1.5,C.ink); sh.htext(String(i+1),p[0]+(p[0]>78?7:-7),p[1]-3,9,{align:'center'}); }); });
    sh.add(()=>{ sh.rect(68,553,284,34,C.ink); sh.bg=C.ink; sh.htext('クイズ 1+1は? 答えは 田 か 2',210,564,10.6,{align:'center',color:C.white}); sh.htext('数字パズルの正解は、あすの紙面に掲載',210,578.4,6.8,{align:'center',font:'body',color:'#c9c9c2'}); sh.bg=C.paper; });
  },

  /* 8. 科学面（円周率のうずまき） */
  pi(sh,pg){
    const R=sh.R,c=sh.c,PI='314159265358979323846264338327950288419716939937510';
    sh.add(()=>{ sh.bandH('円周率、今年も終わらず',8,31,344,34,{bg:C.ink,font:'go'}); sh.htext('小数点以下50桁を、1本道でどうぞ',180,73,9.6,{align:'center',font:'go'}); });
    sh.add(()=>{ const cx=180,cy=226; ell(c,cx,cy,141,141,C.white); c.strokeStyle=C.ink; c.lineWidth=1.4; c.stroke(); sh.bg=C.white; let a=-Math.PI*.5,r=126; const pos=[]; for(let i=0;i<PI.length;i++){ const s=lerp(27,19,i/PI.length); pos.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r,s]); const da=(s*.95)/Math.max(r,18); a+=da; r-=da/TAU*lerp(34,29,i/PI.length); }
      sh.htext('π',cx-2,cy+4,66,{font:'dela',align:'center',color:'#dcddd6',food:false});
      c.strokeStyle='#cfd0c8'; c.lineWidth=23; c.lineCap='round'; c.lineJoin='round'; c.beginPath(); pos.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.stroke(); sh.bg='#cfd0c8'; pos.forEach((p,i)=>{ sh.htext(PI[i],p[0],p[1],p[2],{font:'dela',align:'center',color:i%10===0?C.red:C.ink}); if(i===0) ell(c,p[0]+13,p[1]+8,1.7,1.7,C.ink); }); sh.bg=C.paper; });
    const b=pg.takeOf(R,['sosuu','hikari','tsuki','megusuri','ichinen']);
    sh.add(()=>{ sh.fancy(8,352,376,'double'); bodyFit(sh,'　3.14から始まる円周率が、今年も終わらなかった。年内の完結をめざしていたが、来年以降に持ちこす。担当者(63)は「割り切れない思いです」と話した。',[{x:228,y:382,w:124,h:92}],{max:11}); sh.line(223,382,223,474,.5); artBlock(sh,b,8,382,210,94,{cw:29,style:'min',font:'min'}); });
    sh.add(()=>{ sh.line(6,481,354,481,2.2); AD.phone(sh,68,486,284,54); sh.rect(68,545,284,42,'#bfe6f2'); sh.bg='#bfe6f2'; sh.htext('分度器 180円 / 全円分度器 360円',210,558,11.6,{align:'center'}); sh.htext('直角だけの分度器 90円',210,574,9.6,{align:'center'}); sh.bg=C.paper; });
  },

  /* 9. 時刻表 */
  timetable(sh,pg){
    const R=sh.R; const col=[C.blue,C.red]; const T=k=>{ const o=[]; for(let i=0;i<11;i++){ const hr=6+i; const n=[3,5,5,4,3,3,3,3,3,4,5][i]; const m=new Set(); while(m.size<n) m.add(Math.floor(R()*60)); o.push([hr,[...m].sort((a,b)=>a-b)]); } return o; };
    sh.add(()=>{ sh.bandH('ケタ電鉄 時刻表',8,31,214,26,{bg:C.ink}); sh.htext('平日',250,45,15,{font:'dela',align:'center'}); sh.htext('土曜は6番目の日なので',352,39,7.2,{align:'right',font:'body',color:C.body}); sh.htext('6割で走ります',352,49.6,7.2,{align:'right',font:'body',color:C.body}); });
    [['一番線 億ノ宮方面',0],['二番線 十三里方面',1]].forEach(([nm,k])=>sh.add(()=>{ const x=8+k*174,w=170,y=62; sh.bg=col[k]; sh.rect(x,y,w,17,col[k]); sh.htext(nm,x+w/2,y+9,10.6,{align:'center',color:C.white}); sh.bg=C.paper; T(k).forEach((r,i)=>{ const yy=y+17+i*22.4; sh.bg=i%2?C.paperHi:'#cfd5d6'; sh.rect(x,yy,w,22.4,sh.bg); sh.bg=C.ink; sh.rect(x,yy,26,22.4,C.ink); sh.htext(String(r[0]),x+13,yy+11.6,14,{font:'dela',align:'center',color:C.white}); sh.bg=i%2?C.paperHi:'#cfd5d6'; r[1].forEach((m,j)=>sh.htext(String(m).padStart(2,'0'),x+42+j*27,yy+11.6,12.6,{font:'go',align:'center',color:j===2?C.red:C.ink})); }); sh.frame(x,y,w,17+11*22.4,1.2); sh.bg=C.paper; }));
    const a=pg.takeOf(R,['kyushu','itsutsugo','nijugo','wasuremono']);
    sh.add(()=>{ sh.htext('赤い数字は急行。3両目だけ先に着きます。17時以降は、来た電車に乗ってください。',180,335,7.8,{align:'center',font:'body',color:C.body}); sh.line(6,343,354,343,1.6); artBlock(sh,a,8,349,344,122,{cw:36,style:'rev',photo:{key:'train',w:132,h:106},tiers:1,drop:10,max:13.4}); });
    sh.add(()=>{ sh.line(6,477,354,477,2.2); AD.room; const c=sh.c; sh.bg=C.yellow; sh.rect(68,482,284,60,C.yellow); sh.fitH('1日乗車券',78,487,150,29,{font:'dela'}); sh.htext('24時間有効 (1日は25時間)',78,529,9.6); sh.htext('900円',344,508,24,{font:'dela',align:'right',color:C.red}); sh.bg=C.ink; sh.rect(68,547,284,40,C.ink); sh.htext('ダイヤ改正で、終電が始発を7分追いこします',210,559,9.6,{align:'center',color:C.white}); sh.htext(R()<.5?'時刻表の無断転載を禁じます':'かけこみ乗車は5歩手前からおやめください',210,575,6.8,{align:'center',font:'body',color:'#c9c9c2'}); sh.bg=C.paper; });
  },

  /* 10. 訂正とお詫び（めったに出ない大当たり） */
  correct(sh,pg){
    const R=sh.R; const L=shuffle(CORRECTIONS,R).slice(0,5);
    sh.add(()=>{ sh.fitH('お詫びと訂正',40,36,280,44,{font:'min'}); sh.fancy(8,352,88,'double'); sh.photo('apology',90,96,180,104,{cap:'5人のうち前列の3人'}); });
    L.forEach((t,i)=>sh.add(()=>{ const x=286-i*69.4; if(i<4) sh.line(x-3,216,x-3,384,.4,C.faint); sh.rect(x+43,218,21,46,C.red); sh.bg=C.red; sh.fitV('訂正',x+44.6,221,18,40,{font:'go',color:C.white}); sh.bg=C.paper; bodyFit(sh,t,[{x:x+1,y:218,w:39,h:166}],{max:12.4}); }));
    sh.add(()=>{ sh.fancy(8,352,392,'dia'); sh.fitH('正しくは「正しくは」でした',22,400,316,24,{font:'min'}); bodyFit(sh,'　本紙の訂正に誤りがあり、訂正の訂正にも誤りがありました。3回目の訂正は、誤りがないことが誤りでした。読者の皆さまに、7回お詫びします。',[{x:12,y:430,w:336,h:46}],{max:11.6}); });
    sh.add(()=>{ AD.phone(sh,68,484,284,54); sh.rect(68,543,284,44,C.ink); sh.bg=C.ink; sh.htext('校閲部員 1名募集',210,557,13,{align:'center',color:C.white}); sh.htext('校正の経験10年以上か、目が6つある方',210,574,8.4,{align:'center',color:'#c9c9c2'}); sh.bg=C.paper; });
  },

  /* 11. 三行広告・求人 */
  classified(sh,pg){
    const R=sh.R,c=sh.c; const L=shuffle([['売ります','0 たくさん。1と交換も可'],['買います','4つ葉のクローバー 1本80円'],['譲ります','百科事典 24巻のうち8巻'],['求む','1人で3人分働く人 1人分'],['貸します','手 2本(猫の手も1本)'],['習い事','三味線 弦1本からでも可'],['お見合い','身長170 体重も170 30歳'],['急募','かかし 1名 立つだけ 日給9円'],['売ります','三輪車 一輪なし'],['探しています','20年前の自分 当時18歳'],['同窓会','三年二組 38人中1人が幹事'],['引越','6畳から4畳半へ 1.5畳分お譲り'],['占い','当たる確率50% 二択のみ'],['修理','十年動かない時計 1日2回合う'],['求む','二人三脚の3人目'],['売ります','七輪 6個 1個は練習用'],['売ります','万能ばさみ 紙だけ切れません'],['習い事','千代紙で鶴 1羽目は無料 999羽は有料'],['拾得物','手袋の片方 もう1つも落としてください'],['売ります','漆器 5客 来客は4人まで'],['売ります','無量大数 1個 置き場に困るため']],R).slice(0,12);
    sh.add(()=>{ sh.bandH('三行広告',8,31,130,26,{bg:C.ink,font:'min'}); sh.htext('1行500円 3行まで',146,38,8.6); sh.htext('4行目からは4行広告になります',146,50,7.6,{font:'body',color:C.body}); sh.fancy(8,352,62,'double'); });
    for(let k=0;k<4;k++) sh.add(()=>{ for(let i=0;i<3;i++){ const it=L[k*3+i],x=267-k*86.4,y=68+i*70,w=84,h=66; sh.frame(x,y,w,h,.6); const col=(k+i)%4===0?C.red:C.ink; sh.bg=col; sh.rect(x+w-19,y,19,h,col); sh.fitV(it[0],x+w-17,y+3,15,h-6,{font:'go',color:C.white}); sh.bg=C.paper; bodyFit(sh,it[1],[{x:x+2,y:y+1,w:w-24,h:h-2}],{max:14,min:9}); } });
    const ads=shuffle(ADS,R); sh.add(()=>{ sh.line(6,281,354,281,2.2); AD[ads[0]](sh,240,287,112,146); }); sh.add(()=>AD[ads[1]](sh,124,287,112,146)); sh.add(()=>AD[ads[2]](sh,8,287,112,146));
    const a=pg.take(R); sh.add(()=>{ sh.line(6,439,354,439,2.2); artBlock(sh,a,8,445,344,98,{cw:32,style:'tint',pat:'slash',photo:{w:118,h:82},max:12.6}); });
    sh.add(()=>{ sh.bg=C.red; sh.rect(68,549,284,38,C.red); sh.htext('この欄に広告を出すと 1人から電話が来ます',210,561,9.6,{align:'center',color:C.white}); sh.htext(R()<.5?'広告の無断転載を禁じます':'その1人は、だいたい間違い電話です',210,576,7,{align:'center',font:'body',color:C.white}); sh.bg=C.paper; });
  },

  /* 12. 全面広告 */
  poster(sh,pg){
    const R=sh.R,c=sh.c, V=Math.floor(R()*3);
    if(V===0){ sh.add(()=>{ sh.bg=C.red; sh.rect(6,31,348,556,C.red); sh.tint(6,31,348,556,'rays','#cc2510',1); sh.fitH('数え切れない',18,42,324,56,{font:'dela',color:C.white,stroke:[[C.ink,9]]}); sh.fitH('100',14,112,332,150,{font:'dela',color:C.yellow,stroke:[[C.ink,24],[C.white,9]],digitUp:1}); });
      sh.add(()=>{ sh.fitH('万部突破!!',18,274,324,66,{font:'dela',color:C.white,stroke:[[C.ink,11]]}); sh.bg=C.white; sh.rect(18,356,150,196,C.white); sh.frame(18,356,150,196,2); sh.bandV('まだ数えてるの',122,362,40,184,{bg:C.ink,font:'dela'}); sh.photo('portrait',26,364,88,112,{cell:2.4}); sh.htext('著者(47)',70,490,9,{align:'center'}); sh.htext('7年かけて1冊',70,506,9.4,{align:'center'}); sh.htext('328ページ',70,520,9.4,{align:'center'}); sh.htext('1,540円',70,537,15,{font:'dela',align:'center',color:C.red}); sh.bg=C.red;
        ['「3回泣いた」(24歳)','「1ページ目で寝た」(9歳)','「5冊買って5冊なくした」(61歳)','「2巻はまだですか」(33歳)','「私が著者です」(47歳)'].forEach((t,i)=>{ sh.bg=C.white; sh.rect(178,358+i*39,170,33,C.white); sh.htext(t,263,375+i*39,Math.min(11,158/t.length*1.24),{align:'center'}); }); sh.bg=C.red; sh.htext('書店になければ、その書店には100万部ありません。',210,571,8.8,{align:'center',color:C.white}); sh.bg=C.paper; }); }
    else if(V===1){ sh.add(()=>{ sh.bg=C.blue; sh.rect(6,31,348,556,C.blue); sh.tint(6,31,348,556,'check','#1239b8',1); sh.fitH('一生に一度の',20,42,320,46,{font:'min',color:C.white}); sh.fitH('3日間',14,98,332,150,{font:'dela',color:C.yellow,stroke:[[C.ink,20]],digitUp:1.1}); });
      sh.add(()=>{ sh.fitH('毎月開催!!',22,262,316,58,{font:'dela',color:C.white,stroke:[[C.ink,10]]}); const g=[['腕時計','55,000','5,500'],['掃除機','39,800','3,980'],['毛布2枚','12,000','1,200']]; g.forEach((q,i)=>{ const y=334+i*62; sh.bg=C.white; sh.rect(18,y,324,56,C.white); sh.frame(18,y,324,56,1.6); sh.htext(q[0],26,y+17,15); sh.htext(q[1]+'円のところ',26,y+41,11.4,{color:C.body}); sh.fitH(q[2]+'円',148,y+7,186,42,{font:'dela',color:C.red,digitUp:1}); }); sh.bg=C.blue; sh.htext('値札の0を1つ取っただけです。取った0は店内にあります。',210,533,9,{align:'center',color:C.white}); sh.htext('0000000000',210,553,17,{font:'dela',align:'center',color:C.white}); sh.htext('この広告の無断転載を禁じます',210,574,7,{align:'center',font:'body',color:'#cfe0ff'}); sh.bg=C.paper; }); }
    else { sh.add(()=>{ sh.bg=C.yellow; sh.rect(6,31,348,556,C.yellow); sh.fitH('ふえるゼロ',16,40,328,60,{font:'dela'}); sh.htext('1粒で0が1つ増える',180,114,17,{font:'pop',align:'center'}); sh.bg=C.yellow; ell(c,180,232,132,100,C.white); c.strokeStyle=C.ink; c.lineWidth=3; c.stroke(); sh.bg=C.white; const P=[[96,196,58],[164,180,78],[244,196,66],[120,262,72],[196,268,60],[262,258,50]]; P.forEach((p,i)=>sh.htext('0',p[0],p[1],p[2],{font:'dela',align:'center',color:[C.red,C.blue,C.ink,C.magenta,C.cyan,C.ink][i]})); sh.bg=C.yellow; });
      sh.add(()=>{ sh.fitH('いまだけ10倍!!',18,344,324,62,{font:'dela',color:C.red,stroke:[[C.white,11]]}); sh.bg=C.white; sh.rect(18,418,324,72,C.white); sh.frame(18,418,324,72,1.6); bodyFit(sh,'　1の右にならべると10、100、1000。左にならべても001で、何も起きません。0だけを食べても0のままです。使う前に、必ず1を用意してください。',[{x:24,y:422,w:312,h:64}],{max:12}); sh.bg=C.yellow; sh.htext('30粒入り 3,000円',210,512,20,{font:'dela',align:'center'}); sh.htext('0だけのお買い上げは0円',210,534,10.4,{align:'center'}); sh.bg=C.ink; sh.rect(68,548,284,39,C.ink); sh.htext('000-0000-0000',210,562,17,{font:'dela',align:'center',color:C.yellow}); sh.htext('電話は0を押しっぱなしで',210,578,7.6,{align:'center',color:C.white}); sh.bg=C.paper; }); }
  },

  /* 13. 文化面 */
  culture(sh,pg){
    const R=sh.R,H=shuffle(HAIKU,R),no=100+Math.floor(R()*200);
    sh.add(()=>{ sh.tint(8,31,344,216,'gradV','#9a998f',.35); sh.bg=C.paper; sh.rect(296,36,52,206,C.paperHi); sh.frame(296,36,52,206,1.4); sh.bg=C.paperHi; sh.fitV('桁を落とした男',318,42,26,150,{font:'min'}); sh.fitV(`連載第${no}回`,301,46,13,120,{font:'go'}); sh.bg=C.paper; sh.photo('portrait',302,196,40,42,{cell:1.7}); sh.rect(12,36,280,206,C.paperHi); sh.bg=C.paperHi; bodyFit(sh,NOVEL,[{x:18,y:40,w:270,h:97},{x:18,y:141,w:270,h:97}],{max:14.4}); sh.line(18,139,288,139,.4,C.faint); sh.bg=C.paper; });
    sh.add(()=>{ sh.fancy(8,352,253,'wave'); sh.bandV('ケタ俳壇',330,260,22,104,{bg:C.redDk,font:'min'}); H.slice(0,4).forEach((h,i)=>{ const x=322-i*81; for(let k=0;k<3;k++){ const t=h[k]; sh.fitV(t,x-15-k*17,262+k*7,13.6,t.length*12.4,{font:'min'}); } sh.fitV(h[3],x-64,300,8,Math.min(66,h[3].length*8.2),{font:'body',color:C.body}); }); sh.htext('投句は五七五で。五七六はお返しします',214,373.6,6.8,{align:'center',font:'body',color:C.body}); });
    const a=pg.takeOf(R,['daiku','kaidan','sankaku','noruma','shichimi']), b=pg.take(R);
    sh.add(()=>{ sh.line(6,379,354,379,1.6); artBlock(sh,a,182,385,170,110,{cw:27,style:'min',font:'min'}); sh.line(177,385,177,495,.5); }); sh.add(()=>artBlock(sh,b,8,385,164,110,{cw:25,style:'go'}));
    sh.add(()=>{ sh.line(6,501,354,501,2.2); AD.phone(sh,68,507,284,52); sh.htext('小説の無断転載を禁じます',210,573,7.4,{align:'center',font:'body',color:C.body}); });
  },

  /* ---- 題字のある1面（タイトル画面） ---- */
  front(sh,pg){
    const c=sh.c;
    sh.add(()=>{ sh.htext(`${DATE.y}年(令和${DATE.reiwa}年)${DATE.m}月${DATE.d}日 ${DATE.w}曜日`,8,11,7.7,{font:'go'}); sh.htext(`第${pg.issue}号`,8,20.4,7.7,{font:'go'}); sh.htext('定価 数字1個',60,20.4,7.7,{font:'min'}); sh.htext('読み終わったら、窓ふきに使えます',352,16,8,{align:'right',font:'body',color:C.body}); sh.fancy(6,354,27.4,'double');
      /* 題字 */
      sh.bg=C.blue; sh.rect(282,33,70,262,C.blue); sh.tint(282,33,70,262,'wave','#0c2f9e',.9); sh.frame(282,33,70,262,2.2); sh.frame(285.4,36.4,63.2,255.2,.8,C.white); sh.fitV('ケタちがい',289,43,56,208,{font:'dela',color:C.white,stroke:[[C.ink,9]]}); sh.rect(290,258,54,27,C.white); sh.bg=C.white; sh.htext('数字切り抜き',317,266,7.6,{align:'center'}); sh.htext('新聞',317,277,9.6,{align:'center',font:'min'}); sh.bg=C.paper; });
    sh.add(()=>{ sh.photo('culprit',8,33,196,132,{cap:'防犯カメラに写った容疑者。両目の大きさは同じ'}); sh.bg=C.ink; sh.rect(150,37,50,11,C.ink); sh.htext('03:14:15',175,42.8,8.6,{align:'center',color:C.white}); sh.bg=C.paper; });
    sh.add(()=>{ sh.fitV('数字切り抜き魔',238,34,38,260,{font:'go'}); sh.fitV('紙面に四角い穴',213,40,19,150,{font:'min'}); sh.line(209.4,34,209.4,292,.5);
      bodyFit(sh,'　本紙の数字が、はさみで次々と切り抜かれている。犯人は切った数字を後ろへ後ろへとつなぎ、どこまでも長い数にしているという。めざすのは0が68個ならぶ数とみられる。締切まで45秒。校閲部は赤鉛筆で応戦する。',[{x:8,y:178,w:198,h:114}],{max:12.6}); sh.rect(213,196,20,97,C.red); sh.bg=C.red; sh.fitV('締切45秒',214.4,199,17,91,{font:'go',color:C.white}); sh.bg=C.paper; });
    sh.add(()=>{ sh.fancy(8,352,300.5,'double'); sh.bandV('手口',334,306,18,96,{bg:C.ink}); const bx=[[222,'1 なぞって切る'],[115,'2 後ろにつながる'],[8,'3 赤鉛筆に注意']]; bx.forEach(([x,t],i)=>{ sh.bg=C.paperHi; sh.rect(x,306,107,96,C.paperHi); sh.frame(x,306,107,96,.8); sh.rect(x,306,107,14,C.ink); sh.htext(t,x+53.5,313.2,9,{align:'center',color:C.white,bg:C.ink}); });
      /* 図解1: はさみと数字 */ sh.bg=C.paperHi; sh.htext('5',240,350,25,{font:'dela',align:'center'}); sh.htext('3',314,350,25,{font:'dela',align:'center'}); sh.rect(258,338,19,24,C.mat); c.strokeStyle='rgba(0,0,0,.5)'; c.lineWidth=1.4; c.beginPath(); c.moveTo(258.6,362); c.lineTo(258.6,338.6); c.lineTo(277,338.6); c.stroke(); c.save(); c.beginPath(); c.rect(222,320,107,67); c.clip(); c.translate(287,358); c.rotate(-.42); c.scale(.56,.56); drawScissors(c,.5,'classic'); c.restore(); sh.htext('指でも、マウスでも',275.5,394.4,7.6,{align:'center',font:'body',color:C.body,food:false});
      /* 図解2 */ '1730'.split('').forEach((d,i)=>{ const x=134+i*22,y=348+Math.sin(i*1.3)*5; c.save(); c.translate(x,y); c.rotate((i%2?-1:1)*.1); c.fillStyle='rgba(0,0,0,.35)'; c.fillRect(-8,-10,20,24); c.fillStyle=[C.white,'#ffe01a','#d9dad3',C.red][i]; c.fillRect(-10,-12,20,24); c.restore(); sh.glyph(d,x,y,19,{font:'dela',color:i===3?C.white:C.ink,rot:(i%2?-1:1)*.1}); }); sh.htext('4つ切ったら4桁の数',168.5,381,8.6,{align:'center',food:false}); sh.htext('漢数字も切れます',168.5,394,7.6,{align:'center',font:'body',color:C.body,food:false});
      /* 図解3 */ [[22,356],[40,346],[80,350],[98,358]].forEach((p,i)=>{ c.save(); c.translate(p[0],p[1]); c.rotate((i-1.5)*.14); c.fillStyle='rgba(0,0,0,.35)'; c.fillRect(-6,-7,15,18); c.fillStyle=C.white; c.fillRect(-7.5,-9,15,18); c.restore(); sh.glyph('8052'[i],p[0],p[1],14,{font:'dela',rot:(i-1.5)*.14,color:i>1?C.faint:C.ink}); }); c.save(); c.beginPath(); c.rect(8,320,107,67); c.clip(); c.strokeStyle=C.red; c.lineWidth=2.6; c.beginPath(); c.moveTo(66,322); c.lineTo(58,366); c.stroke(); c.translate(58,366); c.rotate(Math.PI*.86); c.scale(.40,.40); drawPencil(c,0); c.restore(); sh.htext('切られた桁は拾える',61.5,394.4,7.6,{align:'center',font:'body',color:C.body,food:false}); sh.bg=C.paper; });
    sh.add(()=>{ sh.line(6,408,354,408,2.2); /* 右下の小広告 */ sh.bandV('急告',334,414,18,66,{bg:C.red}); bodyFit(sh,'　数の字は、ふつうの言葉の中にもかくれている。東の都の、うしろの字がその一つ。',[{x:272,y:414,w:58,h:112}],{max:10.6}); AD.notice(sh,268,574,84,12); sh.photo('pencils',272,530,80,42,{});
      sh.photo('fuji',8,414,80,52,{cap:'本文とは関係ない山'}); bodyFit(sh,'　赤鉛筆は、はさみで正面から受けると折れる。折れると、いいことがある。',[{x:8,y:480,w:80,h:106}],{max:10.8});
      /* 開始の券 */ sh.bg=C.white; sh.rect(100,418,160,168,C.white); c.strokeStyle=C.ink; c.lineWidth=2; c.setLineDash([7,5]); c.strokeRect(100,418,160,168); c.setLineDash([]); sh.htext('キリトリ',180,418.4,9,{align:'center',stroke:[[C.paper,7]],food:false}); sh.bg=C.white; sh.fitH('この1を切ると始まる',112,558,136,15,{font:'go',digitUp:1}); sh.food=sh.food.filter(f=>!(f.x>112&&f.x<248&&f.y>550&&f.y<576)); /* 「1」は動かすので render.js が描く */ sh.addFood({ch:'1',kind:'start',val:'1',x:180,y:490,w:78,h:104,font:'dela',color:C.red,size:100,bg:C.white}); sh.bg=C.paper; });
  },

  /* ---- 号外（結果画面） ---- */
  extra(sh,r){
    const c=sh.c, R=sh.R, hd=[...EXTRA_HEADS].reverse().find(h=>r.n>=h[0]), rk=r.rank>=0?RANKS[r.rank]:null, nx=RANKS[r.rank+1];
    sh.add(()=>{ sh.bg=C.red; sh.rect(296,8,56,112,C.red); sh.fitV('号外',301,13,46,102,{font:'min',color:C.white}); sh.bg=C.ink; sh.rect(8,8,284,112,C.ink); sh.tint(8,8,284,112,'rays','#2c2a27',1);
      const t=String(r.n), tw=Math.min(204,t.length*66); sh.fitH(t,16,14,tw,100,{font:'dela',color:C.yellow,stroke:[[C.ink,14],[C.red,5]],digitUp:.98}); sh.fitH('桁',tw+20,42,60,68,{font:'dela',color:C.white}); sh.bg=C.paper; });
    sh.add(()=>{ sh.fitH(hd[1],8,128,268,40,{font:'dela'}); sh.htext(hd[2],8,180,11.6,{font:'go'}); sh.bg=C.red; ell(c,318,156,33,33,C.red); ell(c,318,156,30,30,C.paper); ell(c,318,156,28,28,C.red); const k=rk?rk.k:'一'; if(k.length===1) sh.fitH(k,298,136,40,40,{font:'min',color:C.white}); else if(k.length===2) sh.fitV(k,304,133,28,46,{font:'min',color:C.white}); else if(k.length===3) sh.fitV(k,308,132,20,48,{font:'min',color:C.white}); else { sh.fitV(k.slice(0,2),319,135,20,42,{font:'min',color:C.white}); sh.fitV(k.slice(2),297,135,20,42,{font:'min',color:C.white}); } sh.bg=C.paper; sh.fancy(8,352,192,'double'); });
    sh.add(()=>{ if(r.photo){ const img=screenPrint(r.photo,196,146,sh.scale,{cell:1.9}); c.drawImage(img,8,198,196,146); sh.frame(8,198,196,146,.6); } sh.htext('締切の瞬間の紙面',8,350.4,7,{font:'body',color:C.body}); if(r.stats.holes) sh.htext(`穴${r.stats.holes}個`,204,350.4,7,{align:'right',font:'body',color:C.body}); });
    const st=r.stats; let txt=`　容疑者は締切までの${st.sec}秒間に${st.pages}つの面を切り抜き、${r.n}桁の数をつくった。`;
    txt+= st.pens?`赤鉛筆は${st.pens}本折られ、校閲部長(58)は${PEN_QUOTES[r.n%PEN_QUOTES.length]}と話した。`:'赤鉛筆は1本も折れず、校閲部は「まだやれる」と話している。';
    if(st.word) txt+=`「${st.word[0]}」からは、0が${st.word[1]}個も持ち去られていた。`; else if(st.zoro) txt+=`同じ数字を${st.zoro}つ続けて切る手口も見られた。`;
    if(st.lost>20) txt+=`一度に${st.lost}桁を落とす場面もあった。`;
    sh.add(()=>{ bodyFit(sh,txt,[{x:210,y:197,w:142,h:80},{x:210,y:281,w:142,h:73}],{max:12.4,min:7.6}); });
    sh.add(()=>{ sh.fancy(8,352,358,'dia'); sh.bandH('押収された数',8,364,86,15,{bg:C.ink}); if(rk) sh.htext(rk.k.length>3?`${rk.k}の位まで`:`${rk.k}（${rk.y}）の位まで`,100,372,9.6,{font:'min'}); if(nx) sh.htext(`あと${nx.n-r.n}桁で「${nx.k}」`,352,372,10.4,{align:'right',font:'go',color:C.red}); });
    /* 切り抜きを貼りならべる（game.js から切れ端の絵をもらう） */
    sh.add(()=>{ const cols=16, rows=5, max=cols*rows, n=Math.min(r.scraps.length,max-(r.n>max?1:0)); /* 欄に収まる、いちばん大きい字をさがす */ let s=1.9; while(s>.5&&Math.ceil((n+(r.n>n?1:0))/Math.floor(342/(21*s)))*23.4*s>119) s-=.02; const cw=21*s, chh=23.4*s, pc=Math.floor(342/cw); for(let i=0;i<n;i++){ const x=9+cw*(i%pc)+cw/2+(R()-.5)*1.6,y=386+chh*Math.floor(i/pc)+chh/2+(R()-.5)*2; r.drawScrap(c,r.scraps[i],x,y,(R()-.5)*.22,s*.98); } if(r.n>n){ const i=n; sh.htext('…',9+cw*(i%pc)+4,386+chh*Math.floor(i/pc)+chh/2,13,{font:'go'}); } });
    sh.add(()=>{ sh.line(6,509,354,509,2.2); const cells=[['切り抜いた面',st.pages,'面'],['折った赤鉛筆',st.pens,'本'],['かくれた数の字',st.found,'個'],['同じ数字の連続',st.zoro,'つ']]; cells.forEach((q,i)=>{ const x=8+i*86.6; if(i) sh.line(x-1.6,515,x-1.6,551,.5); sh.htext(q[0],x+42,520,8.4,{align:'center',font:'go'}); const w=sh.htext(String(q[1]),x+40,539,21,{font:'dela',align:'center'}); sh.htext(q[2],x+42+w/2,542,9,{font:'go'}); });
      sh.line(6,556,354,556,.8); if(r.isBest){ sh.bg=C.red; sh.rect(8,562,344,27,C.red); sh.fitH(r.best0?`自己最高 ${r.best0}桁を更新`:'これが最初の自己最高',40,565.5,280,20,{font:'go',color:C.white,digitUp:1}); sh.bg=C.paper; } else { sh.htext(`自己最高は${r.best}桁`,10,570,12,{font:'go'}); sh.htext(`今回との差 ${r.best-r.n}桁`,352,570,11,{align:'right',font:'go'}); sh.htext(`${DATE.y}年${DATE.m}月${DATE.d}日発行 日刊ケタちがい 第${r.issue}号`,180,584,7.4,{align:'center',font:'body',color:C.body}); } });
  }
};
const TV_SUB=['きょうは3人で行く','前回の2分後から','ゲスト 1人とその兄','最後の5分だけ見ても分かる','途中で7分休みます','字幕だけの1時間','9割は録画です','第2夜(第1夜は寝坊)','制作費 8円','視聴者プレゼント 0名様','解説は隣の人','2時間のうち40分が道','歌は1番だけ'];
const PAGE_ORDER = ['timetable','sports','puzzle','poster','tv','weather','classified','pi','culture','news'];
