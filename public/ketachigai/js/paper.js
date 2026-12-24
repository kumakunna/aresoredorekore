/* ケタちがい ── 紙と活字
   キャンバスに新聞を「組む」ための道具。縦書き・見出し・網点写真・罫線。
   文字を置くたびに、数字と数の単位を「切れる字(food)」として登録する。 */

const PAGE_W = 360, PAGE_H = 600;

const C = {
  paper:'#d7d8d1', paperHi:'#e6e7e1', paperLo:'#bfc0b8',
  ink:'#1b1a18', body:'#45433e', faint:'#8b8a82',
  red:'#e2331b', redDk:'#a81d0b', yellow:'#ffd60a', cyan:'#0099cf', magenta:'#d80b6c',
  mat:'#1c6a55', matDk:'#14503f', matLine:'#cfdc8c',
  blue:'#1748dc', blueDk:'#0e2f9c', blueHi:'#6f93ff',
  steel:'#d5dbdf', steelDk:'#98a4ab', steelHi:'#f6f9fa', white:'#ffffff'
};

const FACE = {
  body:'KBody,"Shippori Mincho B1","Hiragino Mincho ProN","Yu Mincho",serif',
  min :'KMin,"Shippori Mincho B1","Hiragino Mincho ProN",serif',
  go  :'KGo,"Zen Kaku Gothic New","Hiragino Sans","Noto Sans JP",sans-serif',
  dela:'KDela,"Dela Gothic One","Hiragino Sans",sans-serif',
  pop :'KPop,"Potta One","Hiragino Maru Gothic ProN",sans-serif',
  hand:'KHand,"Klee One","Hiragino Maru Gothic ProN",cursive'
};

/* ---------- 小道具 ---------- */
function makeCanvas(w,h){ const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; }
function makeRng(seed){ let a=seed>>>0; return function(){ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
function shuffle(a,R){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

const _m = makeCanvas(8,8).getContext('2d');
const _dy = {}, _aw = {};
/* 字の見た目の中心がセルの中心に来るよう、ベースラインのずれを測る */
function glyphDy(font,ch){ const k=font+ch; if(k in _dy) return _dy[k];
  _m.font='100px '+FACE[font]; const m=_m.measureText(ch); return _dy[k]=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/200; }
function glyphAdv(font,ch){ const k=font+ch; if(k in _aw) return _aw[k];
  _m.font='100px '+FACE[font]; return _aw[k]=_m.measureText(ch).width/100; }
function resetMetrics(){ for(const k in _dy) delete _dy[k]; for(const k in _aw) delete _aw[k]; }

const isHalf = ch => ch>=' ' && ch<='~';
const isArabic = ch => ch>='0' && ch<='9';
const V_ROT = 'ー〜～―…‥—（）()「」『』【】〈〉［］[]＝=−→';
const V_SHIFT = '、。，．';
const V_SMALL = 'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ';
const NO_HEAD = '、。」』）】,.';
const NO_TAIL = '「『（【〈(';

/* 文字がどの「ことば」の中にあるか */
function wordAt(text,i){
  let best=null;
  for(const w of WORDS){
    if(best && w.length<=best.length) continue;
    for(let k=0;k<w.length;k++){ if(w[k]===text[i] && i-k>=0 && text.startsWith(w,i-k)){ best=w; break; } }
  }
  return best;
}

/* ---------- 紙面 ---------- */
let _foodId = 1;
class Sheet {
  constructor(scale,seed){
    this.scale=scale; this.R=makeRng(seed);
    /* 紙のキャンバスは使い回す（スマホのメモリを食わないように） */
    const W=Math.round(PAGE_W*scale),H=Math.round(PAGE_H*scale),i=Sheet.pool.findIndex(c=>c.width===W&&c.height===H);
    this.cv=i>=0?Sheet.pool.splice(i,1)[0]:makeCanvas(W,H);
    this.c=this.cv.getContext('2d'); this.c.setTransform(1,0,0,1,0,0); this.c.globalAlpha=1; this.c.globalCompositeOperation='source-over'; this.c.clearRect(0,0,W,H);
    this.c.setTransform(scale,0,0,scale,0,0);
    this.food=[]; this.tasks=[]; this.bg=C.paper; this.name=''; this.coupon=null; this.ready=false;
    this.c.fillStyle=C.paper; this.c.fillRect(0,0,PAGE_W,PAGE_H);
  }
  /* 重い組版を少しずつ進める。1フレームに使ってよい時間(ms)を渡す */
  work(ms){ const t0=performance.now();
    while(this.tasks.length && performance.now()-t0<ms) this.tasks.shift()();
    if(!this.tasks.length && !this.ready){ this.ready=true; }
    return this.ready; }
  add(...fs){ this.tasks.push(...fs); return this; }

  /* --- 図形 --- */
  rect(x,y,w,h,col){ this.c.fillStyle=col; this.c.fillRect(x,y,w,h); }
  frame(x,y,w,h,lw=.8,col=C.ink){ this.c.strokeStyle=col; this.c.lineWidth=lw; this.c.strokeRect(x,y,w,h); }
  line(x1,y1,x2,y2,lw=.6,col=C.ink){ const c=this.c; c.strokeStyle=col; c.lineWidth=lw; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); }
  /* 飾り罫 */
  fancy(x1,x2,y,kind){ const c=this.c; c.fillStyle=C.ink;
    if(kind==='wave'){ c.strokeStyle=C.ink; c.lineWidth=.8; c.beginPath(); for(let x=x1;x<=x2;x+=1){ const yy=y+Math.sin((x-x1)*.9)*1.4; x===x1?c.moveTo(x,yy):c.lineTo(x,yy);} c.stroke(); }
    else if(kind==='dia'){ for(let x=x1+3;x<x2;x+=6){ c.beginPath(); c.moveTo(x,y-1.8); c.lineTo(x+1.8,y); c.lineTo(x,y+1.8); c.lineTo(x-1.8,y); c.fill(); } }
    else if(kind==='double'){ this.line(x1,y-1,x2,y-1,1.4); this.line(x1,y+1.4,x2,y+1.4,.4); }
    else { for(let x=x1+1;x<x2;x+=3.2){ c.beginPath(); c.arc(x,y,.75,0,TAU); c.fill(); } }
  }
  /* 地紋（見出しの下に敷く模様） */
  tint(x,y,w,h,kind,col=C.ink,a=1){
    const c=this.c; c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip(); c.fillStyle=col; c.strokeStyle=col; c.globalAlpha=a;
    if(kind==='dots'){ c.beginPath(); for(let j=0,yy=y;yy<y+h+2;yy+=2.6,j++) for(let xx=x+(j%2)*1.3;xx<x+w+2;xx+=2.6){ c.moveTo(xx+.72,yy); c.arc(xx,yy,.72,0,TAU);} c.fill(); }
    else if(kind==='grad'||kind==='gradV'){ c.beginPath(); for(let j=0,yy=y;yy<y+h+3;yy+=2.2,j++) for(let xx=x+(j%2)*1.1;xx<x+w+3;xx+=2.2){ const t=kind==='grad'?(xx-x)/w:(yy-y)/h, r=1.45*Math.sqrt(clamp(t,0,1)); if(r>.15){ c.moveTo(xx+r,yy); c.arc(xx,yy,r,0,TAU);} } c.fill(); }
    else if(kind==='slash'){ c.lineWidth=1; c.beginPath(); for(let xx=x-h;xx<x+w;xx+=3){ c.moveTo(xx,y+h); c.lineTo(xx+h,y);} c.stroke(); }
    else if(kind==='check'){ for(let j=0,yy=y;yy<y+h;yy+=4,j++) for(let xx=x+(j%2)*4;xx<x+w;xx+=8) c.fillRect(xx,yy,4,4); }
    else if(kind==='wave'){ c.lineWidth=.55; for(let j=0,yy=y;yy<y+h+8;yy+=4,j++) for(let xx=x+(j%2)*4;xx<x+w+8;xx+=8) for(let r=4;r>0;r-=1.35){ c.beginPath(); c.arc(xx,yy,r,Math.PI,TAU); c.stroke(); } }
    else if(kind==='rays'){ const cx=x+w/2, cy=y+h/2, L=w+h; for(let i=0;i<24;i+=2){ c.beginPath(); c.moveTo(cx,cy); c.lineTo(cx+Math.cos(i/24*TAU)*L,cy+Math.sin(i/24*TAU)*L); c.lineTo(cx+Math.cos((i+1)/24*TAU)*L,cy+Math.sin((i+1)/24*TAU)*L); c.fill(); } }
    c.restore();
  }

  /* --- 1文字を置く。(cx,cy)は字の中心 --- */
  glyph(ch,cx,cy,size,o={}){
    const c=this.c, f=o.font||'body', s=this.scale;
    const sx=(o.sx||1), sy=(o.sy||1), rot=o.rot||0;
    const dy=(isArabic(ch)||ch==='!'?glyphDy(f,ch):glyphDy(f,'国'))*size;
    const cos=Math.cos(rot), sin=Math.sin(rot);
    c.setTransform(s*cos*sx,s*sin*sx,-s*sin*sy,s*cos*sy,s*cx,s*cy);
    c.font=size+'px '+FACE[f]; c.textAlign='center'; c.textBaseline='alphabetic';
    if(o.stroke) for(const [col,w] of o.stroke){ c.strokeStyle=col; c.lineWidth=w; c.lineJoin='round'; c.strokeText(ch,0,dy); }
    c.fillStyle=o.color||C.ink; c.fillText(ch,0,dy);
    c.setTransform(s,0,0,s,0,0);
  }
  /* 縦組みの1文字。約物の向きと位置を直す */
  vglyph(ch,cx,cy,size,o={}){
    if(ch===',') ch='、'; else if(ch==='.') ch='・';
    if(V_ROT.includes(ch)) this.glyph(ch,cx,cy,size,{...o,rot:Math.PI/2,sx:o.sy||1,sy:o.sx||1});
    else if(V_SHIFT.includes(ch)) this.glyph(ch,cx+size*.6*(o.sx||1),cy-size*.58*(o.sy||1),size,o);
    else if(V_SMALL.includes(ch)) this.glyph(ch,cx+size*.1*(o.sx||1),cy-size*.08*(o.sy||1),size,o);
    else this.glyph(ch,cx,cy,size,o);
  }

  /* --- 切れる字の登録 --- */
  addFood(f){ f.id=_foodId++; f.cut=false; f.bg=f.bg||this.bg; this.food.push(f); return f; }
  scan(text,pos,st){
    const n=text.length, used=new Uint8Array(n);
    for(const [w,z] of ZEROS_OF_WORD){
      let i=-1;
      while((i=text.indexOf(w,i+1))>=0){
        const ps=[]; for(let k=0;k<w.length;k++){ used[i+k]=1; if(pos[i+k]) ps.push(pos[i+k]); }
        if(!ps.length) continue;
        const x0=Math.min(...ps.map(p=>p.x-p.w/2)),x1=Math.max(...ps.map(p=>p.x+p.w/2)),y0=Math.min(...ps.map(p=>p.y-p.h/2)),y1=Math.max(...ps.map(p=>p.y+p.h/2));
        const split=(x1-x0)>ps[0].w*1.6 && (y1-y0)>ps[0].h*1.6;
        this.addFood({ch:w,kind:'u',val:'0'.repeat(z),x:split?ps[0].x:(x0+x1)/2,y:split?ps[0].y:(y0+y1)/2,w:split?ps[0].w:x1-x0,h:split?ps[0].h:y1-y0,parts:ps,word:w,...st});
      }
    }
    for(let i=0;i<n;i++){
      if(used[i]||!pos[i]) continue;
      const ch=text[i], p=pos[i];
      let kind,val;
      if(DIGIT_OF[ch]!==undefined){ kind=isArabic(ch)?'d':'k'; val=DIGIT_OF[ch]; }
      else if(ZEROS_OF[ch]){ kind=ZEROS_OF[ch]>=8?'u':'z'; val='0'.repeat(ZEROS_OF[ch]); }
      else if(ch==='!'||ch==='！'){ kind='x'; val=''; }
      else continue;
      this.addFood({ch,kind,val,x:p.x,y:p.y,w:p.w,h:p.h,word:kind==='d'||kind==='x'?null:wordAt(text,i),...st,...(p.st||{})});
    }
  }

  /* --- 縦書き本文。rects に順に流しこむ。戻り値は入りきらなかった文 --- */
  body(text,rects,o={}){
    const size=o.size||10.4, px=o.px||size*1.27, py=o.py||size*.975, sy=o.sy||.93;
    const font=o.font||'body', color=o.color||C.body, dfont=o.dfont||'go', dcol=o.dcol||C.ink;
    const pos=[]; let i=0; const N=text.length;
    for(const r of rects){
      const rows=Math.floor((r.h+.5)/py), cols=Math.floor((r.w+px-size+.5)/px);
      const y0=r.y+(r.h-rows*py)/2+py/2; /* 段の上下をそろえる */
      for(let col=0;col<cols&&i<N;col++){
        const cx=r.x+r.w-size/2-col*px;
        let row=0;
        for(;row<rows&&i<N;row++){
          const ch=text[i];
          if(ch==='\n'){ i++; break; }
          if(row===rows-1&&NO_TAIL.includes(ch)) break;
          const cy=y0+row*py;
          if(ch!=='　'){
            if(isArabic(ch)){ this.glyph(ch,cx,cy,size*1.16,{font:dfont,color:dcol,sx:1.12,sy:.92}); pos[i]={x:cx,y:cy,w:size*1.02,h:py,st:{font:dfont,color:dcol}}; }
            else { this.vglyph(ch,cx,cy,size,{font,color,sy}); pos[i]={x:cx,y:cy,w:size,h:py,st:{font,color:ch==='!'||ch==='！'?C.red:color}}; }
          }
          i++;
        }
        /* 行頭禁則: 句読点などは段の下へぶら下げる（2つ続くときは半分ずつ詰める） */
        for(let k=0;k<2&&i<N&&row===rows&&NO_HEAD.includes(text[i]);k++){ const ch=text[i], cy=y0+(rows+k*.5)*py; this.vglyph(ch,cx,cy,size,{font,color,sy}); pos[i]={x:cx,y:cy,w:size,h:py,st:{font,color}}; i++; }
        if(text[i]==='\n') i++;
      }
      if(i>=N) break;
    }
    this.scan(text.slice(0,i),pos,{size,font,color});
    return text.slice(i);
  }

  /* --- 横書き1行。戻り値は幅 --- */
  htext(text,x,y,size,o={}){
    const font=o.font||'go', color=o.color||C.ink, track=o.track||0, sx=o.sx||1, sy=o.sy||1;
    let w=0; const adv=[]; for(const ch of text){ const a=(glyphAdv(font,ch)*size+track)*sx; adv.push(a); w+=a; }
    let px=o.align==='center'?x-w/2:o.align==='right'?x-w:x; const pos=[];
    let i=0; for(const ch of text){ const cx=px+adv[i]/2-track*sx/2;
      if(ch!==' '&&ch!=='　'){ this.glyph(ch,cx,y,size,{font,color,sx,sy,stroke:o.stroke}); pos[i]={x:cx,y,w:Math.max(adv[i],size*.42),h:size*(isArabic(ch)?.86:.98)*sy}; }
      px+=adv[i]; i++; }
    if(o.food!==false) this.scan(text,pos,{size:size*sy,font,color,stroke:o.stroke,bg:o.bg||this.bg});
    return w;
  }

  /* --- 見出し: 箱にぴったり合わせて字を伸び縮みさせる（新聞の長体・平体） --- */
  fitV(text,x,y,w,h,o={}){
    const n=text.length, cell=h/n, size=o.size||Math.max(w,cell)*1.02, font=o.font||'go';
    const sx=w/size, sy=cell/size, pos=[];
    for(let i=0;i<n;i++){ const ch=text[i], cx=x+w/2, cy=y+cell*(i+.5); if(ch==='　'||ch===' ') continue;
      const ar=isArabic(ch), ex=ar?Math.min(1.5,1/glyphAdv(font,ch)*.92):1, ey=ar?1.22:1;
      this.vglyph(ch,cx,cy,size,{...o,font,sx:sx*ex,sy:sy*(ar?ey:1)}); pos[i]={x:cx,y:cy,w:w*.98,h:cell*.98}; }
    this.scan(text,pos,{size:Math.min(w,cell),font,color:o.color||C.ink,stroke:o.stroke,bg:o.bg||this.bg});
  }
  fitH(text,x,y,w,h,o={}){
    const font=o.font||'go'; const size=h; let tot=0; const adv=[];
    for(const ch of text){ const a=(isArabic(ch)||ch==='!')?glyphAdv(font,ch)*1.0:glyphAdv(font,ch); adv.push(a); tot+=a; }
    const sx=w/(tot*size), pos=[]; let px=x, i=0;
    for(const ch of text){ const aw=adv[i]*size*sx, cx=px+aw/2, cy=y+h/2;
      if(ch!=='　'&&ch!==' '){ const ey=isArabic(ch)||ch==='!'?(o.digitUp||1.18):1; this.glyph(ch,cx,cy,size,{...o,font,sx,sy:(o.sy||1)*ey}); pos[i]={x:cx,y:cy,w:Math.max(6,aw*.98),h:h*.98}; }
      px+=aw; i++; }
    this.scan(text,pos,{size:Math.min(h,w/text.length*1.2),font,color:o.color||C.ink,stroke:o.stroke,bg:o.bg||this.bg});
  }

  /* 黒ベタ白ぬき等の見出し帯 */
  bandH(text,x,y,w,h,o={}){ const bg=o.bg||C.ink; this.rect(x,y,w,h,bg); const p=o.pad===undefined?h*.16:o.pad; const tw=o.tw||w-p*2.2; this.fitH(text,x+(w-tw)/2,y+p,tw,h-p*2,{font:'go',color:C.white,...o,bg}); }
  bandV(text,x,y,w,h,o={}){ const bg=o.bg||C.ink; this.rect(x,y,w,h,bg); const p=o.pad===undefined?w*.13:o.pad; this.fitV(text,x+p,y+p,w-p*2,h-p*2,{font:'go',color:C.white,...o,bg}); }

  /* --- 網点写真 --- */
  photo(key,x,y,w,h,o={}){
    const img=halftoned(key,w,h,this.scale,o);
    this.c.drawImage(img,x,y,w,h); this.frame(x,y,w,h,.5);
    if(o.cap) this.htext(o.cap,x,y+h+5.6,o.capSize||6.6,{font:'body',color:C.body});
  }

  /* --- 仕上げ: 裏写り・ざらつき・折り目・ギザギザの裁ち口 --- */
  finish(back){
    const c=this.c;
    if(back){ c.save(); c.globalAlpha=.05; c.globalCompositeOperation='multiply'; c.translate(PAGE_W,0); c.scale(-1,1); c.drawImage(back,0,0,PAGE_W,PAGE_H); c.restore(); }
    c.save(); c.globalCompositeOperation='multiply'; c.setTransform(1,0,0,1,0,0); c.fillStyle=c.createPattern(grainTile(),'repeat'); c.fillRect(0,0,this.cv.width,this.cv.height); c.restore();
    /* 四つ折りの跡 */
    const crease=(x,y,w,h,vert)=>{ const g=vert?c.createLinearGradient(x,0,x+w,0):c.createLinearGradient(0,y,0,y+h); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.47,'rgba(0,0,0,.10)'); g.addColorStop(.5,'rgba(0,0,0,.16)'); g.addColorStop(.53,'rgba(255,255,255,.22)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(x,y,w,h); };
    crease(0,PAGE_H/2-9,PAGE_W,18,false);
    crease(PAGE_W/2-7,0,14,PAGE_H,true);
    /* 輪転機の裁ち口（上下がギザギザ） */
    c.save(); c.globalCompositeOperation='destination-in'; c.beginPath(); c.moveTo(0,1.6);
    for(let x=0;x<PAGE_W;x+=3){ c.lineTo(x+1.5,0); c.lineTo(x+3,1.6); }
    c.lineTo(PAGE_W,PAGE_H-1.6); for(let x=PAGE_W;x>0;x-=3){ c.lineTo(x-1.5,PAGE_H); c.lineTo(x-3,PAGE_H-1.6); }
    c.closePath(); c.fillStyle='#000'; c.fill(); c.restore();
  }

  /* --- 切り抜く: 紙に穴を開ける --- */
  punch(f){
    const c=this.c, R=Math.random, one=(x,y,w,h)=>{
      const j=Math.min(1.6,w*.08), hw=w/2+1.1, hh=h/2+1.1;
      const p=[[x-hw+R()*j,y-hh+R()*j],[x+hw-R()*j,y-hh+R()*j],[x+hw-R()*j,y+hh-R()*j],[x-hw+R()*j,y+hh-R()*j]];
      c.save(); c.globalCompositeOperation='destination-out'; c.beginPath(); p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])); c.closePath(); c.fillStyle='#000'; c.fill(); c.restore();
      /* 紙の厚みの影（左上から光） */
      c.strokeStyle='rgba(6,30,24,.55)'; c.lineWidth=1.5; c.beginPath(); c.moveTo(p[3][0]+.6,p[3][1]); c.lineTo(p[0][0]+.6,p[0][1]+.6); c.lineTo(p[1][0],p[1][1]+.6); c.stroke();
      c.strokeStyle='rgba(255,255,255,.65)'; c.lineWidth=.6; c.beginPath(); c.moveTo(p[1][0]+.3,p[1][1]); c.lineTo(p[2][0]+.3,p[2][1]+.3); c.lineTo(p[3][0],p[3][1]+.3); c.stroke();
    };
    if(f.parts) for(const p of f.parts) one(p.x,p.y,p.w,p.h); else one(f.x,f.y,f.w,f.h);
  }
}

Sheet.pool=[];
Sheet.recycle=cv=>{ if(cv&&Sheet.pool.length<4&&!Sheet.pool.includes(cv)) Sheet.pool.push(cv); };

/* ---------- 紙のざらつき ---------- */
let _grain=null;
function grainTile(){
  if(_grain) return _grain; const n=192, cv=makeCanvas(n,n), c=cv.getContext('2d'), im=c.createImageData(n,n), R=makeRng(7);
  for(let i=0;i<n*n;i++){ const v=255-Math.floor(R()*R()*26)-(R()<.004?38:0); im.data[i*4]=v; im.data[i*4+1]=v; im.data[i*4+2]=v-1; im.data[i*4+3]=255; }
  c.putImageData(im,0,0);
  c.globalAlpha=.10; c.strokeStyle='#6d6c60'; c.lineWidth=.7; for(let i=0;i<46;i++){ const x=R()*n,y=R()*n,a=R()*TAU,l=4+R()*9; c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+Math.cos(a)*l*.5+R()*3,y+Math.sin(a)*l*.5,x+Math.cos(a)*l,y+Math.sin(a)*l); c.stroke(); }
  return _grain=cv;
}

/* ---------- 網点 ----------
   濃淡で描いた絵を、45度に並べた点の大きさに置きかえる（印刷と同じ理屈） */
const _ht={};
function halftoned(key,w,h,scale,o={}){
  const id=[key,w,h,scale.toFixed(2),o.cell||'',o.color||''].join('|'); if(_ht[id]) return _ht[id];
  const src=makeCanvas(w*2,h*2), sc=src.getContext('2d',{willReadFrequently:true}); sc.scale(2,2); ART[key](sc,w,h);
  const out=screenPrint(src,w,h,scale,o); return _ht[id]=out;
}
function screenPrint(src,w,h,scale,o={}){
  const sw=src.width, sh=src.height, d=src.getContext('2d').getImageData(0,0,sw,sh).data;
  const cv=makeCanvas(w*scale,h*scale), c=cv.getContext('2d'); c.scale(scale,scale); c.fillStyle=o.paper||C.paperHi; c.fillRect(0,0,w,h);
  const cell=o.cell||2.05, ca=Math.SQRT1_2, L=Math.ceil((w+h)/cell)+2; c.fillStyle=o.color||C.ink; c.beginPath();
  for(let i=-L;i<L;i++) for(let j=-L;j<L;j++){
    const x=(i-j)*cell*ca, y=(i+j)*cell*ca; if(x<-1||y<-1||x>w+1||y>h+1) continue;
    const ix=clamp(Math.round(x/w*sw),0,sw-1), iy=clamp(Math.round(y/h*sh),0,sh-1), k=(iy*sw+ix)*4;
    const v=1-(d[k]*.3+d[k+1]*.59+d[k+2]*.11)/255; const r=cell*.735*Math.sqrt(clamp(v*1.04-.01,0,1)); if(r<.12) continue;
    c.moveTo(x+r,y); c.arc(x,y,r,0,TAU);
  }
  c.fill(); return cv;
}
