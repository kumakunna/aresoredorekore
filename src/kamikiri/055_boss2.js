/* ---------- 10b. あとから来たボス ---------- */
/* 予告つきの攻撃。先に場所を見せて、warn 秒たったら live 秒だけ当たる(live=0 なら予告だけ) */
let HZ=[],FL=[];                                            // あぶない場所・千羽鶴の群れ
const soft=()=>G.touch?1.2:1;                               // 指の時は、予告を長くする
const lane=(x,y,a,o={})=>{const h={k:'lane',t:0,x,y,dx:cos(a),dy:sin(a),len:rayOut(x,y,a),w:34,warn:.8,live:.3,col:'255,225,74',...o};h.warn*=soft();HZ.push(h);return h};
const zone=(x,y,r,o={})=>{const h={k:'disc',t:0,x,y,r,warn:.8,live:.25,col:'255,225,74',...o};h.warn*=soft();HZ.push(h);return h};
const inHz=(h,x,y,m=0)=>{if(h.k==='void')return!h.safe.some(([a,b,r])=>hypot(x-a,y-b)<r-m*.4);if(h.k==='disc')return hypot(x-h.x,y-h.y)<h.r+m;const u=(x-h.x)*h.dx+(y-h.y)*h.dy,v=(y-h.y)*h.dx-(x-h.x)*h.dy;return u>-m&&u<h.len+m&&abs(v)<h.w/2+m};
function updHz(dt){
  for(const h of HZ){const was=h.t;h.t+=dt;if(was<h.warn&&h.t>=h.warn)h.fire?.(h);if(h.live&&h.t>=h.warn&&h.t<h.warn+h.live&&P.st==='idle'&&!guarded()&&inHz(h,P.x,P.y,1))hurt(h.src||null)}
  HZ=HZ.filter(h=>!h.dead&&h.t<h.warn+h.live+(h.fade||0));
}
/* 予告の列のふち(流れる点線)と矢印。細い絵をならべる(点線を1本ずつ描いたり、列の大きさの絵を重ねたりすると、列が多い時に重い) */
function laneArt(c,h,col,u){
  const L=120,q=pic('le'+col,L/2,1.2,g=>{g.fillStyle=`rgb(${col})`;for(let x=-L/2;x<L/2;x+=15)g.fillRect(x,-1,8,2)}),k=q.c.width/q.w,o=(G.clock*80)%L;c.globalAlpha=.45+.5*u;c.setTransform(h.dx*BK,h.dy*BK,-h.dy*BK,h.dx*BK,BX+h.x*BK,BY+h.y*BK);
  for(const y of[-h.w/2,h.w/2])for(let t=o-L;t<h.len;t+=L){const a=max(0,t),b=min(h.len,t+L);if(b-a>1)c.drawImage(q.c,(a-t)*k,0,(b-a)*k,q.c.height,a,y-1.2,b-a,2.4)}
  if(h.arrow!==0){const p=pic('ar'+col,9,9,g=>{g.fillStyle=`rgb(${col})`;g.beginPath();g.moveTo(8,0);g.lineTo(-5,-7);g.lineTo(-1,0);g.lineTo(-5,7);g.fill()}),z=min(1.3,h.w/22);for(let t=o-L/2;t<h.len-6;t+=L)if(t>6)putAt(c,p,t,0,z)}
}
function drawHz(c){
  for(const h of HZ){if(h.k==='void'){drawVoid(c,h);continue}const u=min(1,h.t/h.warn),on=h.t>=h.warn,hot=!on&&u>.72&&floor(h.t*22)%2,a=on?(h.live?.9*(1-(h.t-h.warn)/(h.live+(h.fade||.001))):0):.1+.2*u+(hot?.16:0),col=on?h.hit||'255,255,255':u>.72?'255,90,60':h.col;if(a<=0)continue;
    if(h.k==='disc'){c.globalAlpha=a;putAt(c,pic('zd'+col,101,101,g=>dot(g,0,0,100,`rgb(${col})`),.5),h.x,h.y,h.r/100);c.globalAlpha=on?a:.75;putAt(c,hoop(`rgb(${col})`,5),h.x,h.y,h.r/100);if(!on){c.globalAlpha=.6;putAt(c,hoop(`rgb(${col})`,3),h.x,h.y,h.r*u/100)}}
    else{bar(c,h.x,h.y,h.dx,h.dy,0,h.len,h.w*(on?1.06:1),`rgba(${col},${a.toFixed(3)})`);
      if(!on)laneArt(c,h,col,u);flat(c)}
    c.globalAlpha=1}
}
/* ボスの台本: B.at(秒,すること) は、ねらってゆっくりにしている間はゆっくり進む */
const script=B=>{B.q=[];B.at=(t,fn)=>B.q.push({t,fn});B.run=dt=>{if(!B.q.length)return;for(const q of B.q)q.t-=dt;const d=B.q.filter(q=>q.t<=0);if(d.length){B.q=B.q.filter(q=>q.t>0);d.sort((a,b)=>a.t-b.t).forEach(q=>q.fn())}};return B};
const gain=()=>{G.score+=round(60*stat.mult()*P.bug.mult)};
const party=(e,cols)=>{for(let i=0;i<4;i++)later(i*.12,()=>confetti(e.x+R(-40,40),e.y+R(-40,40),22,cols,300,2.2));A.chime([0,2,4,5,7,9])};

/* トイレットペーパー: 転がると紙がのびて、細くなっていく。のびた紙を切っても減る */
function bossRoll(L){
  const Z=bossK(),[bx,by]=farSpot([[W/2,H*.28],[W/2,H*.72],[W*.26,H/2],[W*.74,H/2]]),e=spawn('roll',bx,by,{boss:true,keep:1,rect:true,pal:PAL_ROLL,dt:1.4,r:47*Z,hw:47*Z,hh:37*Z,sy:.78});e.hp=e.hpM=(24+L*12)*bossMul();
  const B=script({name:'トイレットペーパー',e,s:'stand',w:1,i:0,n:0,t:0,bd:[],cur:null,done:false,help:6,ratio:()=>max(0,e.hp)/e.hpM,label:()=>`トイレットペーパー のこり${max(1,ceil(e.hp/e.hpM*60))}m`});
  const go=(s,w)=>{B.s=s;B.w=w},k=1+L*.14,fit=()=>{e.sx=.4+.6*sqrt(max(0,e.hp)/e.hpM);e.hw=e.r*e.sx},runs=()=>e.hp>e.hpM*.66?1:e.hp>e.hpM*.33?2:3;fit();
  e.landed=()=>{A.slam();bump(6)};
  e.hurt=()=>{A.snip(3);A.noise(900,.1,.4,{type:'lowpass'});bump(3);confetti(e.x,e.y,8,['#fffdf7','#eee7d8'],190);fit();gain()};
  e.onDie=()=>{B.done=true;say(clamp(e.x,90,W-90),clamp(e.y,50,H-40),'芯だけになった',26,{life:1.6,big:true});party(e,['#fffdf7','#eee7d8','#8fd0dd','#ffd23c'])};
  B.slash=(x1,y1,x2,y2,dx,dy,D)=>{                          // のびた紙も切れる
    for(const b of B.bd){if(b.cut||D.set.has(b))continue;const vx=x2-x1,vy=y2-y1,dt=vx*b.dy-vy*b.dx;if(abs(dt)<1e-6)continue;const t=((b.x-x1)*b.dy-(b.y-y1)*b.dx)/dt,u=((b.x-x1)*vy-(b.y-y1)*vx)/dt;if(t<-.02||t>1.02||u<4||u>b.len-4)continue;
      D.set.add(b);b.cut=true;if(!D.hit){D.hit=true;P.ch=min(P.chMax,P.ch+1);G.chain++;G.chainT=1}A.snip(2);const cx=b.x+b.dx*u,cy=b.y+b.dy*u;
      for(const[a,z]of[[max(0,u-70),u],[u,min(b.len,u+70)]]){const q=[0],c=b.dx,s=b.dy,h=b.w/2;for(const[m,n]of[[a,-h],[z,-h],[z,h],[a,h]])q.push(b.x+c*m-s*n-cx,b.y+s*m+c*n-cy);addPiece([q],{x:cx,y:cy,z:3,vx:R(-50,50)+dx*40,vy:R(-50,50)+dy*40,vz:R(90,160),vr:R(-2,2),pal:PAL_ROLL,by:D})}
      say(cx,cy-16,'-5m',16,{c:'#c9eef4',life:.7});if(!e.dead&&!e.mark){e.hp-=2;e.jolt=.16;fit();if(e.hp<=0)kill(e,D,randCut(e))}}
  };
  B.upd=dt=>{
    if(e.dead||e.mark||e.st==='drop')return;B.t+=dt;B.w-=dt*k;const a=atan2(P.y-e.y,P.x-e.x);
    for(const b of B.bd){b.t+=dt;if(b.t>3.2||b.cut){const g=min(b.len,(b.cut?1500:900)*dt);b.x+=b.dx*g;b.y+=b.dy*g;b.len-=g}else if(b.t>.25&&P.st==='idle'&&!guarded()){const u=(P.x-b.x)*b.dx+(P.y-b.y)*b.dy,v=(P.y-b.y)*b.dx-(P.x-b.x)*b.dy;if(u>0&&u<b.len&&abs(v)<b.w/2+3)hurt(e)}}
    B.bd=B.bd.filter(b=>b.len>2||b===B.cur&&B.s==='roll');
    if(B.s==='stand'){e.rot+=sin(B.t*9)*.006;if(B.w<0){B.n=0;if(B.i++%3===2){for(let q=-2;q<=2;q++)shoot(e.x,e.y,a+q*.26,150,'#fffdf7');A.rustle(.3);go('stand',.8)}else go('aim',.85*soft())}}
    else if(B.s==='aim'){if(B.w>.24)B.a=a;let d=angDiff(e.rot,B.a??a);if(abs(d)>PI/2)d-=Math.sign(d)*PI;e.rot+=d*damp(12,dt);if(B.w<0){e.rot=B.a;go('roll',9);B.cur={x:e.x,y:e.y,dx:cos(B.a),dy:sin(B.a),len:0,w:e.hh*2,t:0};B.bd.push(B.cur);A.noise(300,.5,.4,{to:760,type:'lowpass'})}}
    else if(B.s==='roll'){const v=(410+L*40)*dt,m=e.r*.7,x=e.x+cos(B.a)*v,y=e.y+sin(B.a)*v;e.x=clamp(x,m,W-m);e.y=clamp(y,m,H-m);B.cur.len=hypot(e.x-B.cur.x,e.y-B.cur.y);B.cur.t=0;
      if(e.x!==x||e.y!==y){bump(5);A.slam();B.n++;if(B.n<runs())go('aim',.62*soft());else go('stand',1.35)}}
    helpers(B,dt,3);
  };
  B.draw=(c,l)=>{if(l)return;for(const b of B.bd){const f=b.t>2.6&&b.t<3.2&&floor(b.t*16)%2;bar(c,b.x+2,b.y+4,b.dx,b.dy,0,b.len,b.w,'rgba(0,0,0,.2)');bar(c,b.x,b.y,b.dx,b.dy,0,b.len,b.w,f?'#fff':'#f7f1e4');c.fillStyle='rgba(120,100,70,.3)';for(let t=26;t<b.len;t+=26)c.fillRect(t,-b.w/2,1.2,b.w);c.fillStyle='rgba(120,100,70,.16)';c.fillRect(0,-b.w/2,b.len,3);c.fillRect(0,b.w/2-3,b.len,3);flat(c)}
    if(B.s==='aim'&&!e.dead&&!e.mark)aimedLine(c,e.x,e.y,B.a??0,.9)};
  return B;
}

/* ぱくぱく: 数えながら開いて、うらないの結果で攻めてくる。開いている間は、中まで切れる */
function bossPaku(L){
  const Z=bossK(),[bx,by]=farSpot([[W/2,H*.3],[W/2,H*.7],[W*.27,H/2],[W*.73,H/2]]),e=spawn('paku',bx,by,{boss:true,keep:1,pal:PAL_PAKU,dt:1.4,r:51*Z,shape:PAKU[0]});e.hp=e.hpM=(26+L*13)*bossMul();
  const B=script({name:'ぱくぱく',e,s:'stand',w:.9,i:0,n:0,t:0,done:false,help:7,ratio:()=>max(0,e.hp)/e.hpM,label:()=>'ぱくぱく'}),k=1+L*.14;
  const go=(s,w)=>{B.s=s;B.w=w},open=i=>{e.shape=PAKU[i];e.weak=i?1:0},rage=()=>e.hp<e.hpM*.5;
  const FATE=[['大吉','#ffd23c'],['吉','#c9ef5a'],['凶','#ff9a6a'],['大凶','#ff5a3c']];
  e.landed=()=>{A.slam();bump(6)};
  e.hurt=()=>{A.snip(3);bump(3);confetti(e.x,e.y,7,PAL_PAKU.slice(0,5),180);if(e.weak)say(e.x+R(-20,20),e.y-e.r-6,'中まで切れた',13,{c:'#ffe14a',life:.5});gain()};
  e.onDie=()=>{B.done=true;party(e,PAL_PAKU.slice(0,5))};
  B.upd=dt=>{
    if(e.dead||e.mark||e.st==='drop')return;B.t+=dt;B.w-=dt*k;B.run(dt);const a=atan2(P.y-e.y,P.x-e.x),d=hypot(P.x-e.x,P.y-e.y);
    if(B.s==='stand'){e.rot+=(0-e.rot)*damp(8,dt);if(B.w<0){B.n=0;go(B.i++%2?'count':'low',B.i%2?.3:0);B.k=3+floor(G.r()*3)}}
    else if(B.s==='low'){e.sy=.86;e.sx=1.1;if(B.w<-.3*soft()){const q=min(d+10,rage()?205:180);B.x0=e.x;B.y0=e.y;B.x1=clamp(e.x+cos(a)*q,e.r,W-e.r);B.y1=clamp(e.y+sin(a)*q,e.r,H-e.r);zone(B.x1,B.y1,e.r*.9,{warn:.44/soft()/k,live:0});open(1+B.n%2);go('hop',0);B.u=0;A.whoosh()}}
    else if(B.s==='hop'){B.u=min(1,B.u+dt*k/.46);e.sx=e.sy=1;e.x=lerp(B.x0,B.x1,B.u);e.y=lerp(B.y0,B.y1,B.u);e.z=sin(PI*B.u)*24;if(B.u>=1){e.z=0;open(0);A.clang();bump(5);FX.push({k:'wave',x:e.x,y:e.y,r:e.r*1.7,t:0,life:.25});if(++B.n<(rage()?4:3))go('low',0);else go('stand',1.1)}}
    else if(B.s==='count'){if(B.w<0){if(B.n<B.k){B.n++;open(1+B.n%2);A.pluck(deg(B.n+2,YO),.6);say(e.x,e.y-e.r-16,String(B.n),30,{life:.34,big:true});go('count',.34)}
        else{const r=G.r(),f=B.last===3?floor(r*3):r<.12?0:r<.34?1:r<.7?2:3;B.last=f;open(1);say(clamp(e.x,70,W-70),max(44,e.y-e.r-20),FATE[f][0],38,{c:FATE[f][1],life:1.3,big:true});B.fate=f;
          if(f===0){A.chime([4,5,7,9]);spawn('gold',0,0,{now:true});spawnGroup({list:['sq','sq','sq'],form:'line'});go('gape',1.8)}
          else if(f===1){A.chime([2,4]);spawnGroup({list:['sq','sq','sq','sq'],form:'line'});go('gape',1.4)}
          else if(f===2){A.chime([2,1,0]);const o=G.r()*TAU,ring=(n,q)=>{A.pop();for(let i=0;i<n;i++)shoot(e.x+cos(i/n*TAU+q)*28,e.y+sin(i/n*TAU+q)*28,i/n*TAU+q,135,pickR(['#ee4b2b','#4fb6ec','#ffc62b','#7cc75a']))};B.at(.55,()=>ring(12,o));B.at(1.05,()=>ring(12,o+PI/12));if(rage())B.at(1.5,()=>ring(14,o));go('gape',rage()?2:1.6)}
          else{A.cry();B.z=zone(e.x,e.y,108*Z,{warn:1.35,live:.16,src:e,hit:'255,90,60',fire:()=>{open(0);A.slam();bump(12);go('stand',1.6)}});go('suck',9)}}}}
    else if(B.s==='gape'){if(B.w<0){open(0);go('stand',.9)}}
    else if(B.s==='suck'){if(B.z){B.z.x=e.x;B.z.y=e.y}const q=clamp((330-d)/330,0,1);if(P.st==='idle'&&!P.hold&&q){P.x=clamp(P.x-cos(a)*92*q*dt,21,W-21);P.y=clamp(P.y-sin(a)*92*q*dt,21,H-21)}
      for(const o of E)if(o!==e&&!o.boss&&!o.free&&o.st==='live'){const m=atan2(e.y-o.y,e.x-o.x);o.x+=cos(m)*60*dt;o.y+=sin(m)*60*dt}if(Math.random()<dt*40){const m=R(0,TAU),r=R(120,240);PT.push({k:'e',x:e.x+cos(m)*r,y:e.y+sin(m)*r,z:0,vx:-cos(m)*r*2.6,vy:-sin(m)*r*2.6,vz:0,rot:0,vr:0,f:0,vf:0,s:R(2,4),col:'#ffe6b8',t:0,life:.5})}e.rot=sin(B.t*40)*.05}
    helpers(B,dt,3);
  };
  return B;
}

/* 式神: 5体のうち、朱印のある1体が本物。目で追って、本物を切る */
function bossShiki(L){
  const Z=bossK(),HPM=(34+L*12)*bossMul(),B=script({name:'式神',aid:x=>{if(B.hp>.5){B.hp=max(.5,B.hp-x*HPM);A.pluck(deg(5,YO),.3);for(const e of B.ds)if(!e.dead)e.jolt=.12}},s:'in',w:.2,t:0,n:0,hp:HPM,done:false,help:9,ds:[],ratio:()=>max(0,B.hp)/HPM,label:()=>'式神'}),rr=()=>min(W,H)*.404,C=()=>[W/2,H/2];
  const go=(s,w)=>{B.s=s;B.w=w},face=(e,on)=>{e.shape=SHIKI[on?1:0]},spot=i=>{const a=-PI/2+B.ro+i*TAU/5,[x,y]=C(),r=rr();return[x+cos(a)*r,y+sin(a)*r]};B.ro=0;
  const round_=()=>{                                         // 5体を呼び直して、本物を見せる
    B.ds=[];const real=floor(G.r()*5);for(let i=0;i<5;i++){const[x,y]=spot(i),e=spawn('shiki',x,y,{boss:true,pal:PAL_SHIKI,dt:.55,calm:1,r:27*Z,shape:SHIKI[0]});Object.assign(e,{real:i===real,slot:i,hp:1,quiet:true});
      e.last=(cut,D)=>{if(e.real)hit(e,D,e.pw||1);else miss(e,D);return true};B.ds.push(e)}
    go('show',1.6*soft());B.at(.75,()=>{for(const e of B.ds)if(!e.dead&&e.real){face(e,true);e.warn=true}A.chime([5,8])})};
  const hit=(e,D,p)=>{const d=4.4+p*1.3;B.hp-=d;G.slowT=max(G.slowT,.25);bump(9);say(e.x,e.y-34,'当たり!',26,{c:'#ffd23c',life:1,big:true});A.chime([2,4,7]);gain();B.q=[];HZ=[];for(const q of B.ds)if(q!==e&&!q.dead){q.last=null;later(R(.05,.25),()=>kill(q,null,randCut(q)))}
    if(B.hp<=0){B.done=true;G.st.by.shiki=1;party(e,['#fffdf7','#d2371c','#c9b3f5','#ffd23c']);return}go('gone',1.15)};
  const miss=(e,D)=>{say(e.x,e.y-30,'はずれ',17,{c:'#c9b3f5',life:.8});const x=e.x,y=e.y;B.at(.45,()=>{if(B.s==='gone')return;const a=atan2(P.y-y,P.x-x);for(let q=-1;q<=1;q++)shoot(x,y,a+q*.3,165,'#fffdf7');A.noise(3000,.06,.14)})};
  B.upd=dt=>{
    B.t+=dt;B.w-=dt;B.run(dt);const al=B.ds.filter(e=>!e.dead&&!e.mark),ang=1-max(0,B.hp)/HPM;
    if(B.s==='in'||B.s==='gone'){if(B.w<0)round_()}
    else if(B.s==='show'){if(B.w<0){for(const e of B.ds){face(e,false);e.warn=false}B.n=3+round(ang*4)+L;B.sw=null;go('mix',.15)}}
    else if(B.s==='mix'){                                   // 2体ずつ、円をえがいて入れかわる
      if(!B.sw){if(B.w<0){if(!B.n--){B.fired=false;go('stay',B.hp<HPM*.5?3.6:2.6);break_()}else if(al.length>1){const i=floor(G.r()*al.length),j=(i+1+floor(G.r()*(al.length-1)))%al.length,p=al[i],q=al[j];B.sw={p,q,u:0,x:p.x,y:p.y,X:q.x,Y:q.y,T:(.5-.24*ang)*soft()};A.whoosh()}else go('stay',1)}}
      else{const s=B.sw;s.u=min(1,s.u+dt/s.T);const v=s.u*s.u*(3-2*s.u),mx=(s.x+s.X)/2,my=(s.y+s.Y)/2,rx=(s.x-s.X)/2,ry=(s.y-s.Y)/2,c=cos(PI*v),n=sin(PI*v)*.55;
        if(!s.p.dead&&!s.p.mark){s.p.x=mx+rx*c-ry*n;s.p.y=my+ry*c+rx*n}if(!s.q.dead&&!s.q.mark){s.q.x=mx-rx*c+ry*n;s.q.y=my-ry*c-rx*n}if(s.u>=1){B.sw=null;B.w=.05}}}
    else if(B.s==='stay'){if(B.w<0){if(al.some(e=>e.real)){for(const e of al)if(e.real)face(e,true);B.at(.5*soft(),()=>{for(const e of B.ds)if(!e.dead)face(e,false)});B.n=2+round(ang*3);B.sw=null;go('mix',.6)}else go('gone',.4)}}
    for(const e of al){e.rot=sin(B.t*2.2+e.slot)*.1;e.sy=1+sin(B.t*3+e.slot)*.03}
    helpers(B,dt,3);
  };
  const break_=()=>{                                         // 結界: 5体を結ぶ星の線が光って、当たる
    const al=B.ds.filter(e=>!e.dead&&!e.mark).sort((a,b)=>atan2(a.y-H/2,a.x-W/2)-atan2(b.y-H/2,b.x-W/2)),n=al.length;if(n<3)return;A.tone(320,900,.7,.12,{type:'triangle'});
    for(let i=0;i<n;i++){const a=al[i],b=al[(i+(n===5?2:1))%n],l=hypot(b.x-a.x,b.y-a.y);lane(a.x,a.y,atan2(b.y-a.y,b.x-a.x),{len:l,w:13,warn:1.05,live:.5,col:'201,179,245',arrow:0,src:a,fire:i?null:()=>{A.beam();bump(5)}})}
    if(B.hp<HPM*.5&&!B.fired){B.fired=true;B.at(1.75,break_)}
    if(B.hp<HPM*.85)B.at(1.5,()=>{const q=B.ds.filter(e=>!e.dead&&!e.mark);q.forEach((e,i)=>B.at(.13*i,()=>{if(!e.dead)shoot(e.x,e.y,atan2(P.y-e.y,P.x-e.x),170,'#fffdf7')}))})};
  B.draw=(c,l)=>{if(l||B.s!=='mix'&&B.s!=='stay')return};
  return B;
}

/* 切り絵のカミキリ: こちらと同じように、線を引いてから飛んで切ってくる。飛んでいる所を切り返すと深く入る */
function bossKirie(L){
  const Z=bossK(),[bx,by]=farSpot([[W/2,H*.24],[W/2,H*.76],[W*.2,H/2],[W*.8,H/2]]),e=spawn('kirie',bx,by,{boss:true,keep:1,pal:PAL_KIRIE,dt:1.2,r:35*Z,calm:1.4});e.hp=e.hpM=(38+L*13)*bossMul();
  const B=script({name:'切り絵のカミキリ',e,s:'rest',w:1,n:0,t:0,ln:[],done:false,help:7,ratio:()=>max(0,e.hp)/e.hpM,label:()=>'切り絵のカミキリ'}),k=1+L*.13;
  const go=(s,w)=>{B.s=s;B.w=w},ang=()=>1-max(0,e.hp)/e.hpM,off=()=>lv('carbon')?[0,30,-30]:[0];      // カーボン紙を持っていると、まねをされる
  e.landed=()=>{A.whoosh();toast(lv('carbon')?'こちらのカーボン紙を、まねしている':'同じ動きをする相手。線が出たら、そこから離れる',3.4)};
  e.hurt=()=>{A.snip(3);bump(4);confetti(e.x,e.y,8,['#17161a','#fffdf7','#d2371c'],190);if(e.weak){say(e.x,e.y-34,'切り返し!',24,{c:'#ffd23c',life:1,big:true});G.slowT=max(G.slowT,.2);FX.push({k:'wave',x:e.x,y:e.y,r:80,t:0,life:.25})}gain()};
  e.onDie=()=>{B.done=true;party(e,['#17161a','#fffdf7','#d2371c','#f0b429'])};
  const plan=(x,y,a,len)=>{const g=lv('gomu');let q=null;const m=26,tx=cos(a)>1e-6?(W-m-x)/cos(a):cos(a)<-1e-6?(m-x)/cos(a):1e9,ty=sin(a)>1e-6?(H-m-y)/sin(a):sin(a)<-1e-6?(m-y)/sin(a):1e9,t=max(40,min(len,tx,ty));q=[{x,y,a,len:t}];if(g&&t<len-60){const s=tx<ty?PI-a:-a;q.push({x:x+cos(a)*t,y:y+sin(a)*t,a:s,len:min(170,rayOut(x+cos(a)*t,y+sin(a)*t,s)-20)})}return q};
  const draw=(segs,warn)=>{for(const s of segs)for(const o of off())lane(s.x-sin(s.a)*o,s.y+cos(s.a)*o,s.a,{len:s.len,w:o?12:17,warn:warn/soft(),live:0,col:'210,55,28',arrow:o?0:1})};
  B.upd=dt=>{
    if(e.dead||e.mark||e.st==='drop')return;B.t+=dt;B.w-=dt*k;B.run(dt);const a=atan2(P.y-e.y,P.x-e.x),d=hypot(P.x-e.x,P.y-e.y);
    if(B.s==='rest'){e.rot=turn(e.rot,a,3*dt);e.weak=0;if(B.w<0){const g=ang(),r=B.n++;B.left=g<.25?1+r%2:g<.6?2+r%2:3+r%2;if(g>.35&&r%3===2){                                                          // 五月雨: 先に線を全部見せて、その順に飛ぶ
            let x=e.x,y=e.y;B.ln=[];for(let i=0;i<4+(g>.75);i++){const t=i%2?atan2(H*(.2+G.r()*.6)-y,W*(.15+G.r()*.7)-x):atan2(P.y-y,P.x-x)+(G.r()-.5)*.5,q=plan(x,y,t,330)[0];B.ln.push([q]);x=q.x+cos(q.a)*q.len;y=q.y+sin(q.a)*q.len;const w=(.85+i*.2)*soft();B.at(i*.12,()=>draw([q],w))}B.left=1;go('flurry',1.15*soft())}
        else go('look',.12)}}
    else if(B.s==='look'){e.rot=turn(e.rot,a,14*dt);if(B.w<0){B.seg=plan(e.x,e.y,a,max(210,min(360,d+90)));const w=(.74-.2*ang())*soft();draw(B.seg,w);A.noise(5200,.05,.2);go('aim',w)}}
    else if(B.s==='aim'){e.rot=turn(e.rot,B.seg[0].a,20*dt);e.sx=1-.1*(1-max(0,B.w));if(B.w<0){e.sx=1;fly([B.seg])}}
    else if(B.s==='flurry'){e.sx=.94;if(B.w<0){e.sx=1;fly(B.ln)}}
    else if(B.s==='dash'){let go_=2300*dt;while(go_>0&&B.go.length){const s=B.go[0],st=min(go_,s.len-B.u,40),x0=e.x,y0=e.y;B.u+=st;go_-=st;e.x=s.x+cos(s.a)*B.u;e.y=s.y+sin(s.a)*B.u;e.rot=s.a;
          if(P.st==='idle'&&!guarded())for(const o of off()){const nx=-sin(s.a)*o,ny=cos(s.a)*o;if(segHit({x:P.x,y:P.y,r:P.r},x0+nx,y0+ny,e.x+nx,e.y+ny,9)){hurt(e);break}}
          if(B.u>=s.len-.01){B.go.shift();B.u=0;if(!s.keep&&B.go.length&&s.stop){B.wait=.13*soft();break}}}
        if(!B.go.length){e.weak=0;const cr=[0,54,74,94][lv('compass')];if(cr)zone(e.x,e.y,cr,{warn:.42,live:.14,src:e,col:'210,55,28',fire:()=>A.snip(1)});if(--B.left>0)go('look',.1);else go('rest',1.1-.4*ang())}
        else if(B.wait>0){B.s='gap';B.w=B.wait;B.wait=0}}
    else if(B.s==='gap'){if(B.w<0)B.s='dash'}
    if(B.s!=='dash'){e.x=clamp(e.x,24,W-24);e.y=clamp(e.y,24,H-24)}
    helpers(B,dt,3);
  };
  const fly=ls=>{B.go=[];for(const q of ls){q.forEach((s,i)=>B.go.push({...s,stop:ls.length>1&&i===q.length-1}));for(const s of q)FX.push({k:'slash',segs:[{x1:s.x,y1:s.y,x2:s.x+cos(s.a)*s.len,y2:s.y+sin(s.a)*s.len,dx:cos(s.a),dy:sin(s.a),len:s.len}],off:off(),t:ls.length>1?-.06*B.go.length:0,life:.3,w:15,c:'#17161a'})}B.u=0;B.wait=0;e.weak=2;B.s='dash';B.w=9;A.whoosh();A.noise(5200,.05,.3)};
  return B;
}

/* 群れの攻め方。mk(x,y,動き,おまけ) で1羽(1枚)ずつ出す。at=あとでする予約 V=速さ。どれも、返事は次までの秒数 */
function dance(mk,at,V){
  const wide=W>H,T=t=>t*soft();
  const fall=o=>(q,dt)=>{q.x+=o.vx*dt;q.y+=o.vy*dt;if(q.x<-60||q.x>W+60||q.y<-60||q.y>H+60)if(q.t>.6)q.gone=true};
  const stream=(x,y,a,n,v,gap=27)=>{const vx=cos(a)*v,vy=sin(a)*v,u=fall({vx,vy});for(let i=0;i<n;i++)mk(x-cos(a)*(14+i*gap),y-sin(a)*(14+i*gap),u,{rot:a})};
  const lanes=(vert,{warn=.95,n=7,v=430,flip=false,pick=0}={})=>{      // 滝・横なぐり: 列ごとに降ってくる。空いている列が安全
    const S=vert?W:H,O=vert?H:W,k=max(5,round(S/62)),w=S/k,me=clamp(floor((vert?P.x:P.y)/w),0,k-1),ok=new Set(),near=[1,-1,2,-2].map(d=>me+d).filter(i=>i>=0&&i<k);ok.add(near[floor(G.r()*min(2,near.length))]);for(let i=0;i<floor(k/5)+pick;i++)ok.add(floor(G.r()*k));
    for(let i=0;i<k;i++){if(ok.has(i))continue;const c=(i+.5)*w,rev=flip&&i%2,a=vert?rev?-PI/2:PI/2:rev?PI:0,x=vert?c:rev?W:0,y=vert?rev?H:0:c;lane(x,y,a,{len:O,w:w-5,warn,live:0,fire:()=>stream(x,y,a,n,v*V*(1+.12*sin(i*2.3)))})}
    A.tone(260,520,.5,.1,{type:'triangle'});at(T(warn),()=>A.noise(2200,.5,.24,{to:700}));return T(warn)+(O+n*27)/(v*V)*.72};
  const ring=(k=2)=>{for(let j=0;j<k;j++)at(j*T(1.7),()=>{const x=clamp(P.x,60,W-60),y=clamp(P.y,60,H-60),n=wide?18:15,o=G.r()*TAU,r0=min(172,min(W,H)*.42);A.rustle(.2);
      for(let i=0;i<n;i++){const a=o+i/n*TAU;mk(x+cos(a)*r0,y+sin(a)*r0,(q,dt)=>{if(q.t<T(.85))return;q.r=(q.r??r0)-128*V*dt;q.x=x+cos(a)*q.r;q.y=y+sin(a)*q.r;if(q.r<-r0*1.7)q.gone=true},{rot:a+PI,calm:T(.85)})}});return T(1.7)*k+T(1.3)};
  const aim=(k=3,gap=.52)=>{for(let j=0;j<k;j++)at(j*T(gap),()=>{const a=G.r()*TAU,l=rayOut(P.x,P.y,a+PI),x=P.x-cos(a)*l,y=P.y-sin(a)*l;A.tone(700,900,.12,.1);lane(x,y,a,{w:36,warn:.8,live:0,fire:()=>{A.whoosh();stream(x,y,a,11,640*V,24)}})});return T(gap)*k+T(1.1)};
  const spiral=()=>{const cx=W/2,cy=H/2,m=wide?3:2,R0=hypot(W,H)*.46,n=floor((R0-44)/28),o=G.r()*TAU,s=G.r()<.5?-1:1,w=T(1);for(let j=0;j<m;j++){const a=o+j/m*TAU;lane(cx,cy,a,{len:rayOut(cx,cy,a),w:26,warn:1,live:0});for(let i=0;i<n;i++){const r=46+i*28;mk(cx+cos(a)*r,cy+sin(a)*r,(q,dt)=>{if(q.t<w)return;const b=a+s*(q.t-w)*.74*V;q.r=(q.r??r)+(q.t>w+4.4?260*dt:0);q.x=cx+cos(b)*q.r;q.y=cy+sin(b)*q.r;q.rot=b+s*PI/2;if(q.r>R0+120)q.gone=true},{rot:a+s*PI/2,calm:w})}}A.rustle(.3);return w+4.9};
  const walls=(k=3)=>{const dir=G.r()<.5?1:-1,S=wide?H:W,O=wide?W:H,n=ceil(S/27);let g=.3+G.r()*.4;for(let j=0;j<k;j++){g=clamp(g+(G.r()-.5)*.62,.14,.86);const c=g*S;for(let i=0;i<n;i++){const s=(i+.5)*S/n;if(abs(s-c)<46)continue;const p=dir>0?-20-j*185:O+20+j*185;mk(wide?p:s,wide?s:p,(q,dt)=>{const v=dir*152*V*dt;if(wide)q.x+=v;else q.y+=v;const z=wide?q.x:q.y;if(dir>0?z>O+30:z<-30)q.gone=true},{rot:wide?dir>0?0:PI:dir*PI/2})}}
    lane(wide?dir>0?0:W:W/2,wide?H/2:dir>0?0:H,wide?dir>0?0:PI:dir*PI/2,{len:90,w:S,warn:.9,live:0});return(O+k*185)/(152*V)*.8};
  const GIANT=(()=>{const p=[];for(let y=-1.1;y<=1.1;y+=.19)for(let x=-1.1;x<=1.2;x+=.19)if(SHAPE.tsuru.f.some(f=>{let i=true;for(let k=1;k<f.length;k+=2){const j=k+2<f.length?k+2:1;if((f[j]-f[k])*(y-f[k+1])-(f[j+1]-f[k+1])*(x-f[k])<-.02){i=false;break}}return i}))p.push([x,y]);return p})();
  const giant=(k=2)=>{const S=min(118,min(W,H)*.27);for(let j=0;j<k;j++)at(j*T(1.75),()=>{const a=wide?(j%2?PI:0)+(G.r()-.5)*.5:(j%2?-PI/2:PI/2)+(G.r()-.5)*.4,l=rayOut(P.x,P.y,a+PI),x=P.x-cos(a)*l,y=P.y-sin(a)*l,c=cos(a),s=sin(a),far=l+rayOut(P.x,P.y,a)+S*4;A.tone(180,320,.8,.16,{type:'triangle'});
      lane(x,y,a,{w:S*1.7,warn:1.1,live:0,fire:()=>{A.noise(900,.7,.5,{to:2600});bump(5);for(const[u,v]of GIANT)mk(x-c*S*1.4,y-s*S*1.4,(q,dt)=>{q.d=(q.d||0)+470*V*dt;const f=v*(.62+.38*cos(q.t*8)),X=u*S-S*1.4+q.d,Y=f*S;q.x=x+c*X-s*Y;q.y=y+s*X+c*Y;if(q.d>far)q.gone=true},{rot:a})}})});return T(1.75)*k+T(1.5)};
  return{lanes,ring,aim,spiral,walls,giant};
}
/* ---- 千羽鶴 ----
   千羽の群れそのものが体力。群れは弾にもなり、切った数だけ減る。攻める場所は、かならず先に見せる */
const cranePic=(i,f)=>pic(`cr${i}/${f}`,17,17,g=>{g.save();g.translate(1.5,3);g.scale(13,13*[1,.74,.46,.74][f]);trace(g,SHAPE.tsuru.f);g.fillStyle='rgba(0,0,0,.34)';g.fill();g.restore();g.save();g.scale(13,13*[1,.74,.46,.74][f]);trace(g,SHAPE.tsuru.f);g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=.16;g.lineJoin='round';g.stroke();paint(g,SHAPE.tsuru.f,PAL_SENBA[i],.05);g.restore()});
const dotHit=(o,x1,y1,x2,y2,w)=>{const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy,t=l?clamp(((o.x-x1)*dx+(o.y-y1)*dy)/l,0,1):0,q=(o.cr||10)*.92+w;return(x1+dx*t-o.x)**2+(y1+dy*t-o.y)**2<=q*q};      // 線が、群れの1羽にふれるか(何百もあるので、segHit より軽くしてある)
const crane=(x,y,u,o={})=>{const q={x,y,u,rot:0,c:floor(G.r()*6),ph:Math.random()*4,t:0,calm:0,...o};FL.push(q);return q};
function updFlock(dt){
  if(!FL.length)return;const safe=P.st!=='idle'||guarded(),hk=(P.r+24)/32;      // hk=体の大きさ(ふつうは1)
  for(const o of FL){o.t+=dt;if(o.calm>0)o.calm-=dt;o.u(o,dt);if(!safe&&!o.dead&&!o.gone&&!(o.calm>0)&&P.inv<=0&&(o.x-P.x)**2+(o.y-P.y)**2<(o.hr||190)*hk)hurt({type:o.p?'sq':'senba'})}
  FL=FL.filter(o=>!o.dead&&!o.gone);if(MD().ura)updSheets(dt);
}
function drawFlock(c){for(const o of FL){const f=floor(G.clock*10+o.ph)%4;if(o.calm>0)c.globalAlpha=o.p?.6:.42;spinPic(c,o.p?sheetPic(o.c):cranePic(o.c,f),o.x,o.y,o.rot,o.s||1);c.globalAlpha=1}}
function reap(D,hit,cut){                                   // 群れや軽い紙を切る。返事は切った数
  if(!FL.length)return 0;let n=0,np=0;const B=G.dir?.boss;
  for(const o of FL){if(o.dead||o.gone||!hit(o))continue;o.dead=true;n++;
    if(o.p){np++;halves(o,cut)}else if(n<=5&&PC.length<90)slice({type:'bead',x:o.x,y:o.y,z:2,r:12,sc:1,sx:1,sy:1,rot:o.rot,shape:SHAPE.tsuru,pal:PAL_SENBA[o.c]},cut||randCut(o),null,.8);else if(n<26)PT.push({k:'c',x:o.x,y:o.y,z:4,vx:R(-90,90),vy:R(-90,90),vz:R(90,200),rot:R(0,TAU),vr:R(-8,8),f:R(0,TAU),vf:R(6,16),s:R(3,5),col:PAL_SENBA[o.c][0],t:0,life:R(.9,1.4)});
    if(D){D.sx+=o.x;D.sy+=o.y}}
  if(!n)return 0;
  if(D){const was=D.n;if(!D.hit){D.hit=true;P.ch=min(P.chMax,P.ch+1);G.chain++;G.chainT=1;G.st.maxChain=max(G.st.maxChain,G.chain)}D.n+=n;D.fl=(D.fl||0)+n;if(np)G.st.maxN=max(G.st.maxN,D.n);if(D.n>=3)P.ch=P.chMax;if(np)paySheets(np,D);countUp(D,D.n,{x:D.sx/D.n,y:D.sy/D.n});if(D.n>=4&&was<4)shredGo()}else if(np)paySheets(np,null);
  A.snip(min(9,1+n),D?D.sx/D.n:null);if(n>4)bump(min(7,n*.6));G.st.kills+=n;G.st.sh=(G.st.sh||0)+np;if(!D?.fr){if(!D?.wz)wzAdd(n/340);if(P.bug.sip)sip(n*.15)}if(D?.fr)credit(D.fr,n);if(np)G.st.by.sq=(G.st.by.sq||0)+np;if(n>np)G.st.by.senba=(G.st.by.senba||0)+n-np;if(!D?.fr)B?.lose?.(n);return n;
}
function bossSenba(L){
  const Z=bossK(),ALL=1000,BM=bossMul(),wide=W>H,e=spawn('senba',W/2,-150,{now:true,boss:true,rect:true,pal:PAL_BUNDLE,r:124*Z,shape:SHAPE.senba,calm:2.5});e.hp=1e9;
  const GATE=[700,350,100,1],B=script({name:'千羽鶴',e,left:ALL,s:'in',w:2.6,i:0,ph:0,t:0,done:false,spared:false,ratio:()=>max(0,B.left)/ALL,label:()=>`千羽鶴 のこり${max(0,round(B.left))}羽`}),V=1/soft();
  const go=(s,w)=>{B.s=s;B.w=w},{lanes,ring,aim,spiral,walls,giant}=dance(crane,B.at,V),T=t=>t*soft();let row=12;
  const fit=()=>{const n=clamp(ceil((B.left-100)/900*12),0,12);if(n!==row){row=n;e.shape=senbaShape(n)}e.hw=e.r*.98;e.hh=e.r*(.05+n*.0375)};fit();const top=()=>e.hh+(W>H?6:12);      // 上からぶら下がっている
  B.lose=(n,raw)=>{if(B.s==='turn'||B.s==='in'||B.done||B.s==='one')return;B.left=max(GATE[B.ph],B.left-(raw?n:n/BM));fit();if(B.left<=GATE[B.ph])next()};B.aid=x=>B.lose(x*ALL,true);
  e.hurt=(cut,pow)=>{A.snip(3);bump(3);for(let i=0;i<3;i++){const p=PAL_SENBA[floor(R(0,6))];slice({type:'bead',x:e.x+R(-.7,.7)*e.hw,y:e.y+R(-.6,.8)*e.hh,z:6,r:12,sc:1,sx:1,sy:1,rot:R(0,TAU),shape:SHAPE.tsuru,pal:p},randCut(e),null,.9)}say(clamp(cut.px,60,W-60),e.y+e.hh+16,`-${8+4*min(5,pow)}羽`,15,{c:'#ffe58a',life:.6});B.lose(8+4*min(5,pow));gain()};
  const SET=[[()=>lanes(true),()=>ring(2),()=>aim(3)],
    [()=>lanes(false,{flip:true}),()=>spiral(),()=>aim(4,.44),()=>walls(3),()=>ring(3)],
    [()=>giant(2),()=>{const a=lanes(true,{warn:.95,n:6,pick:1});B.at(T(.62),()=>lanes(false,{warn:.95,n:6,pick:1}));return a+T(.75)},()=>{const a=spiral();B.at(T(1.4),()=>aim(3,.8));return a},()=>{const a=walls(4);B.at(T(1.6),()=>aim(2,1));return a},()=>giant(3)]];
  const SAY=['糸がほどけて、鶴が動きだした','羽音が、ひとつにそろった','さいごの百羽が、輪になった'];
  const next=()=>{                                           // 段が変わる: 群れはいったん空へもどる
    for(const o of FL){o.calm=9;const a=R(0,TAU);o.u=(q,dt)=>{q.y-=520*dt;q.x+=cos(a)*80*dt;if(q.y<-40)q.gone=true}}HZ=[];BL=[];B.q=[];G.slowT=max(G.slowT,.5);bump(8);P.safe=max(P.safe,1.2);A.chime([7,5,4,2]);
    if(B.ph===3){last();return}B.ph++;B.i=0;toast(SAY[B.ph-1],3);if(B.ph<3)spawn('gold',0,0,{now:true});if(B.ph===2)A.play('senba2');
    if(B.ph===3){e.dead=true;confetti(e.x,e.y,40,PAL_SENBA.map(p=>p[0]),300,2.4);later(.2,()=>{if(!B.done)finale()});go('ring',99)}else go('turn',1.7)};
  const finale=()=>{const cx=W/2,cy=H/2,m=min(W,H),rs=[m*.2,m*.32,m*.44],ns=[20,33,47];rs.forEach((r,j)=>{for(let i=0;i<ns[j];i++){const a=i/ns[j]*TAU,s=j%2?-1:1;crane(cx+cos(a)*r*2.6,cy+sin(a)*r*2.6,q=>{const u=min(1,q.t/1.6),b=a+s*q.t*(.42+.05*j)*V,z=r*(1+.24*sin(q.t*.95+j*1.1))*(1+1.6*(1-u)**2);q.x=cx+cos(b)*z;q.y=cy+sin(b)*z;q.rot=b+s*PI/2},{calm:1.5})}})};
  const last=()=>{                                           // さいごの一羽。切ってもいいし、見送ってもいい
    FL=[];go('one',12);A.play(null);B.left=1;const o=spawn('gold',W/2,-40,{now:true,free:true,quiet:true,harm:false});o.boss=true;B.one=o;
    o.onDie=()=>{B.left=0;B.spared=false;finish_(o)};later(.8,()=>toast('さいごの一羽が、おりてきた',4))};
  const finish_=o=>{B.done=true;for(let i=0;i<6;i++)later(i*.14,()=>confetti(o.x+R(-60,60),clamp(o.y,30,H-30)+R(-40,40),26,PAL_SENBA.map(p=>p[0]),330,2.6));A.chime([0,2,4,5,7,9,10])};
  B.upd=dt=>{
    B.t+=dt;B.w-=dt;B.run(dt);if(e.st!=='drop'&&!e.dead){const y=B.s==='in'?lerp(-e.hh*2-40,top(),clamp(1-B.w/2.2,0,1)):top();e.y+=(y-e.y)*damp(6,dt);e.x=W/2+sin(B.t*.7)*(wide?W*.16:W*.07);e.rot=sin(B.t*.7+.6)*.03}
    if(B.s==='in'){if(B.w<0){toast('千の鶴が、ひとつの生きもののように動く',3.4);go('rest',.5)}}
    else if(B.s==='turn'){if(B.w<0)go('rest',.3)}
    else if(B.s==='rest'){if(B.w<0){const s=SET[B.ph],f=s[B.i++%s.length];go('act',f())}}
    else if(B.s==='act'){if(B.w<0&&FL.length<(wide?70:46))go('rest',B.ph===2?.35:.6)}
    else if(B.s==='ring'){if(B.t>0&&B.left<=1&&!B.one)last();else if(!FL.length&&B.left>1&&B.w<98)finale()}
    else if(B.s==='one'){const o=B.one;if(o&&!o.dead){const u=clamp((12-B.w)/3,0,1);o.x=W/2+sin(B.t*.8)*70;o.y=lerp(-40,H*.42,1-(1-u)**3)+sin(B.t*1.6)*12-(B.w<1.6?(1.6-B.w)**2*260:0);o.rot=-PI/2+sin(B.t*.8)*.5;o.sy=.74+.26*cos(B.t*8);if(B.w<4&&B.w>3.9)toast('見送ってもいい',2);if(B.w<0||o.y<-60){o.dead=true;B.left=0;B.spared=true;say(W/2,H*.4,'見送った',34,{c:'#ffd23c',life:2,big:true});finish_({x:W/2,y:H*.4})}}}
  };
  return B;
}

/* ---- プリンター ----
   本体はかたくて切れない。刷りすぎると紙がつまって垂れてくる。それを切ると、中に切れはしが残ってこわれていく */
function bossPrinter(L){
  const Z=min(1,W/420),INK_=(15+L*4)*bossMul(),e=spawn('printer',W/2,-70,{now:true,boss:true,harm:false,rect:true,free:true,pal:PAL_PRINT,r:112*Z,hw:112*Z,hh:54*Z,inv:1e9,calm:1e9});
  const B=script({name:'プリンター',e,ink:[INK_,INK_,INK_,INK_],c:0,s:'in',w:2.2,t:0,n:0,lamp:0,done:false,ratio:()=>CO&&B.s==='end'&&!B.done?.004:B.ink.reduce((a,v)=>a+max(0,v),0)/(INK_*4),label:()=>B.s==='jam'?'プリンター 紙づまり':`プリンター ${INKS[B.c][1]}`}),V=1/soft();
  const go=(s,w)=>{B.s=s;B.w=w},Y=()=>38*Z+(W<H?22:5),slot=()=>e.y+20*Z,T=t=>t*soft(),rage=()=>1-B.ratio();
  const page=(x,y,vx,vy,o={})=>{const q=spawn('page',x,y,{now:true,calm:.05,fly:true,rect:true,pal:PAL_PAGE,r:33*Z,hw:23*Z,hh:33*Z,shape:PAGES[B.c],...o});q.hp=1;q.vx=vx;q.vy=vy;return q};
  AI.page=(q,dt)=>{q.x+=q.vx*dt;q.y+=q.vy*dt;q.rot+=(q.spin||0)*dt;if(q.back&&q.y>H-q.hh){q.vy=-abs(q.vy)*1.15;q.back=false;A.whoosh()}if(q.y>H+60||q.y<-80||q.x<-60||q.x>W+60)q.dead=true};
  const feed=()=>{A.noise(1700,.14,.26,{to:700});A.tone(210,190,.12,.05,{type:'square'})};
  /* 色ごとの刷り方 */
  const run=[
    ()=>{const n=3+round(rage()*3);for(let i=0;i<n;i++)B.at(i*T(1.05-.25*rage()),()=>{const x=clamp(P.x+(i%2?(G.r()-.5)*160:0),40,W-40);B.tx=x;lane(x,slot(),PI/2,{w:52*Z,warn:.72,live:0,col:'140,220,255',fire:()=>{for(let j=0;j<3+(rage()>.4)+(rage()>.7);j++)B.at(j*.13,()=>{feed();page(x,slot(),0,(400+120*rage())*V)})}})});return n*T(1.05-.25*rage())+.9},
    ()=>{const k=max(3,round(W/150)),o=G.r()<.5?0:1;for(let r=0;r<2+(rage()>.4)+(rage()>.7);r++)B.at(r*T(1.55),()=>{for(let i=0;i<k;i++)if((i+r+o)%2===0){const x=(i+.5)*W/k;lane(x,slot(),PI/2,{w:52*Z,warn:.85,live:0,col:'255,150,205',fire:()=>{feed();page(x,slot(),0,330*V,{back:true})}})}});return T(1.55)*2+2.3},
    ()=>{for(let r=0;r<3+(rage()>.4)*2;r++)B.at(r*T(.85)+.3,()=>{A.pop();const n=(rage()>.5?11:9)+r%2,a0=atan2(P.y-slot(),P.x-e.x);for(let i=0;i<n;i++)shoot(e.x,slot(),a0+(i-(n-1)/2)*.21,190*V,'#f5c400')});B.at(.6,()=>{for(const s of[-1,1]){feed();page(e.x+s*60*Z,slot(),s*120,250*V,{spin:s*2})}});return T(.85)*(3+(rage()>.4)*2)+.9},
    ()=>{const v=W>H,k=v?4:4;let last=-1;for(let r=0;r<3+round(rage()*3);r++)B.at(r*T(1.2-.25*rage()),()=>{const S=v?W:H-Y()*2,o=v?0:Y()*2,me=clamp(floor(((v?P.x:P.y)-o)/S*k),0,k-1);let a=me,b=(me+1+floor(G.r()*(k-1)))%k;for(const i of[a,b]){const c=o+(i+.5)*S/k;lane(v?c:0,v?Y()*2:c,v?PI/2:0,{len:v?H:W,w:S/k-6,warn:1.05-.2*rage(),live:.32,fade:.4,arrow:0,col:'150,160,175',hit:'20,20,24',src:{type:'printer'},fire:()=>{if(i===a){A.slam();bump(7);feed()}}})}last=me});return T(1.2-.25*rage())*(3+round(rage()*3))+.9},
  ];
  const jam=()=>{                                            // 紙づまり
    B.lamp=1;go('jam',5.2);bump(9);A.jam();HZ=[];B.q=[];say(clamp(e.x,90,W-90),slot()+30,'紙づまり!',30,{c:'#ff8a6a',life:1.4,big:true});tip('jam','垂れた紙を切ると、切れはしが中に残って、インクが減る');
    const x=e.x,h=spawn('hang',x,slot()+10,{now:true,rect:true,boss:true,keep:1,harm:false,fly:true,pal:PAL_PAGE,shape:SHAPE.sheetL,r:36*Z,hw:36*Z,hh:8,calm:9});h.hp=1e9;h.len=16;h.full=min(H*.5,250);h.sx=1;h.K={...KIND.hang};B.h=h;
    h.hurt=(cut,pow)=>{const top=slot(),y=clamp(abs(cut.dy)>.94?top+h.len*.45:cut.py+(h.x-cut.px)*cut.dy/(abs(cut.dx)<.05?.05*Math.sign(cut.dx||1):cut.dx),top+12,top+h.len),off=h.len-(y-top);
      if(off>6){const q=[0,-h.hw,-off/2,h.hw,-off/2,h.hw,off/2,-h.hw,off/2];addPiece([q],{x:h.x,y:y+off/2,z:4,vx:cut.dx*60,vy:60,vz:R(80,140),vr:R(-3,3),pal:PAL_PAGE,by:null})}h.len=max(12,y-top);
      const d=2+min(4,pow);B.ink[B.c]=max(0,B.ink[B.c]-d);A.snip(3);A.noise(600,.12,.5,{type:'lowpass'});bump(5);say(h.x+40,y,`インク -${min(d,99)}`,15,{c:INKS[B.c][0]==='#17161a'?'#fff':INKS[B.c][0],life:.8});gain();if(B.ink[B.c]<=0)empty()};
  };
  const clear=()=>{if(B.h&&!B.h.dead){const h=B.h;h.quiet=true;h.last=h.hurt=null;kill(h,null,randCut(h))}B.h=null;B.lamp=0};
  const empty=()=>{clear();confetti(e.x,slot(),26,[INKS[B.c][0],'#fff'],240,2);A.pop();const nx=B.ink.findIndex(v=>v>0);if(nx<0){over();return}say(W/2,H*.4,`${INKS[B.c][1]}が切れた`,28,{c:'#fff',life:1.4,big:true});if(nx===2)spawn('gold',0,0,{now:true});B.c=nx;go('rest',1.5)};
  const over=()=>{go('end',4.4);HZ=[];BL=[];B.q=[];for(const q of E)if(q.type==='page'){q.quiet=true;kill(q,null,randCut(q))}toast('インクがありません',3);A.play(null);A.tone(880,880,.18,.2);A.tone(660,660,.3,.2,{at:.24});B.at(1.4,()=>{feed();B.photo={y:slot(),t:0}})};
  B.aid=x=>{                                                // 協力: 友だちがへらした分のインク
    if(B.s==='end')return;let d=x*INK_*4;for(let i=0;i<5&&d>0&&B.s!=='end';i++){const q=min(d,B.ink[B.c]);B.ink[B.c]-=q;d-=q;if(B.ink[B.c]<=.01){B.ink[B.c]=0;empty()}}
    if(B.s!=='end'&&B.ratio()<=.006){B.ink.fill(0);empty()}};
  B.upd=dt=>{
    B.t+=dt;B.w-=dt;B.run(dt);const y=B.s==='in'?lerp(-80,Y(),clamp(1-B.w/1.8,0,1)):B.s==='end'&&B.w<1.1?-110:Y(),want=B.s==='jam'||B.s==='end'?e.x:clamp(B.c===0&&B.tx?B.tx:W/2+sin(B.t*.6)*W*.2,e.hw*.7,W-e.hw*.7);
    e.y+=(y-e.y)*damp(9,dt);e.x+=(want-e.x)*damp(B.c===0?7:2.4,dt);e.rot=B.s==='act'?sin(B.t*60)*.004:B.s==='jam'?sin(B.t*70)*.012:0;if(B.h&&!B.h.dead)e.x=B.h.x;
    if(P.st==='idle'&&abs(P.x-e.x)<e.hw+6&&P.y<e.y+e.hh*.6){P.y+=(e.y+e.hh*.6-P.y)*damp(12,dt)}      // 本体の下からは押し出される
    if(B.s==='in'){if(B.w<0){A.tone(990,990,.1,.2);A.tone(1320,1320,.16,.2,{at:.12});go('rest',.6)}}
    else if(B.s==='rest'){if(B.w<0){B.n++;go('act',run[B.c]())}}
    else if(B.s==='act'){if(B.w<0){if(B.n>=(rage()>.22?2:1)){B.n=0;jam()}else go('rest',.3)}}
    else if(B.s==='jam'){const h=B.h;if(h&&!h.dead&&!h.mark){h.len=min(h.full,h.len+(h.len<60?210:120)*dt);h.x=e.x;h.rot=sin(B.t*2.4)*.035;h.hh=h.len/2;h.sy=h.hh/h.r;h.y=slot()+h.hh}
      if(B.w<3.2&&B.w>3.15&&E.filter(q=>q.type==='sq').length<3)spawnGroup({list:['sq','sq','sq'],form:'line'});if(B.w<0){clear();A.tone(990,990,.1,.2);const l=B.ink.map((v,i)=>v>0?i:-1).filter(i=>i>=0);B.c=l[(l.indexOf(B.c)+1)%l.length];go('rest',.7)}}
    else if(B.s==='end'){if(B.photo){B.photo.t+=dt;B.photo.y=min(H*.52,B.photo.y+90*dt)}if(B.w<0&&!B.done){B.done=true;e.dead=true;G.st.by.printer=1;party({x:W/2,y:H/2},INKS.map(i=>i[0]).concat('#fff'))}}
  };
  B.draw=(c,l)=>{if(!l)return;const z=112*Z,x=e.x,y=e.y;c.save();c.translate(x,y);c.rotate(e.rot);
    for(let i=0;i<4;i++){const v=max(0,B.ink[i])/INK_;c.fillStyle='#4a525b';c.fillRect(z*(.58+i*.08),-z*.24,z*.055,z*.22);c.fillStyle=i===3?'#e9edf0':INKS[i][0];c.fillRect(z*(.58+i*.08),-z*.02-z*.22*v,z*.055,z*.22*v);if(i===B.c&&B.s!=='end'){c.fillStyle='#fff';c.fillRect(z*(.58+i*.08),z*.005,z*.055,z*.018)}}
    c.fillStyle=B.s==='end'?'#33404a':B.lamp?floor(B.t*7)%2?'#ff4a33':'#6a1d14':'#58d68a';c.fillRect(-z*.86,-z*.23,z*.22,z*.05);c.fillStyle=B.lamp?'#ff8a6a':'#7fe0ff';if(B.s!=='end')for(let i=0;i<3;i++)c.fillRect(-z*.86,-z*(.15-i*.035),z*(.2-.05*((i*7+floor(B.t*2))%3)),z*.016);c.restore();
    if(B.photo){const p=B.photo,w=62,h=84;c.save();c.translate(W/2,p.y);c.rotate(sin(B.t*1.4)*.05);c.fillStyle='rgba(0,0,0,.3)';c.fillRect(-w+4,-h+7,w*2,h*2);c.fillStyle='#fffdf7';c.fillRect(-w,-h,w*2,h*2);const q=pic('photo'+P.bug.id,50,50,g=>{const t=document.createElement('canvas');t.width=t.height=300;bugPicture(t,P.bug,true);g.fillStyle='#e6dfcf';g.fillRect(-50,-50,100,100);g.drawImage(t,-48,-48,96,96)});c.drawImage(q.c,-50,-72,100,100);c.fillStyle='#17161a';c.font=`13px ${DISP}`;c.textAlign='center';c.fillText('試し刷り',0,48);c.fillStyle='#a9a08c';for(let i=0;i<2;i++)c.fillRect(-46,58+i*9,92-i*26,3);c.restore()}
  };
  return B;
}
Object.assign(BOSS,{roll:{n:'トイレットペーパー',f:bossRoll},paku:{n:'ぱくぱく',f:bossPaku},shiki:{n:'式神',f:bossShiki},kirie:{n:'切り絵のカミキリ',f:bossKirie},senba:{n:'千羽鶴',f:bossSenba},printer:{n:'プリンター',f:bossPrinter}});
BOSS.tsuru.n='鶴';
