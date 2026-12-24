/* ケタちがい ── 音
   音声ファイルは使わず、すべて計算で波形を作る。
   いちばんの仕掛け: 数字を1つ切るたびに曲が1歩すすむ。速く切るほど曲も速くなる。
   曲はどれも著作権の切れた古典（天国と地獄 / トルコ行進曲 / 山の魔王の宮殿にて / エリーゼのために / 歓喜の歌 / 熊蜂の飛行）。 */

const Sound = (()=>{
  const SR=44100; let ac=null, master=null, out, sfx, mus, musLP, rev, ready=false, muted=false; const B={};
  const rnd=makeRng(2026), noise=()=>rnd()*2-1;
  const MUS=.54; /* 曲の大きさ。大当たりやハンコが埋もれないよう、控えめにしておく */

  /* ---------- 波形づくり ---------- */
  function buf(dur,fn){ const n=Math.floor(dur*SR), b=new AudioBuffer({length:n,sampleRate:SR,numberOfChannels:1}), d=b.getChannelData(0); fn(d,n); /* 終わりのプチ音を防ぐ */ const f=Math.min(n,220); for(let i=0;i<f;i++) d[n-1-i]*=i/f; return b; }
  function norm(d,p){ let m=0; for(let i=0;i<d.length;i++) m=Math.max(m,Math.abs(d[i])); if(m) for(let i=0;i<d.length;i++) d[i]*=p/m; }
  const S=Math.sin, E=Math.exp, PI2=Math.PI*2;
  /* 1極フィルタ */
  const LP=()=>{ let y=0; return (x,f)=>{ const a=1-E(-PI2*f/SR); y+=a*(x-y); return y; }; };
  const HP=()=>{ const l=LP(); return (x,f)=>x-l(x,f); };
  /* 2次の共鳴フィルタ */
  const BP=()=>{ let l=0,b=0; return (x,f,q)=>{ const k=2*S(Math.PI*Math.min(f,SR*.22)/SR); l+=k*b; const h=x-l-b/q; b+=k*h; return b; }; };

  /* 音は1つずつ作る。待ち時間に少しずつ進め、急に鳴らすことになったら残りを一気に作る */
  const metal=(d,at,fs,dec,amp)=>{ const s=Math.floor(at*SR); for(let i=s;i<d.length;i++){ const t=(i-s)/SR; let v=0; for(let k=0;k<fs.length;k++) v+=S(PI2*fs[k]*t+k)*E(-t*dec*(1+k*.35)); d[i]+=v*amp/fs.length; } };
  const tri=(iv,dur,dec)=>buf(dur,(d,n)=>{ const fl=LP(); for(let i=0;i<n;i++){ const t=i/SR; let v=0; for(const k of iv) for(const det of [.997,1.003]){ const f=261.63*Math.pow(2,k/12)*det, ph=(f*t)%1; v+=ph*2-1; } d[i]=fl(v,1300+3600*E(-t*30))*Math.min(1,t*240)*E(-t*dec); } norm(d,.7); });
  const JOBS=[
    /* チョキ */
    ()=>{ B.snip=[0,1,2,3,4,5].map(v=>buf(.085,(d,n)=>{ const h=HP(),h2=HP(),b=BP(),g=.022+v*.0014,m=1+(v-2.5)*.035; for(let i=0;i<n;i++){ const t=i/SR; let x=h(noise(),5200)*E(-t*620)*.8; if(t<g) x+=b(noise(),4200+t*90000,2)*.32*(t/g); if(t>=g){ const u=t-g; x+=h2(noise(),3800)*E(-u*300)*1.0; } d[i]+=x; } metal(d,g,[3150*m,4910*m,6720*m,8800*m],150,1.1); metal(d,0,[2500*m,5600*m],320,.35); norm(d,.8); })); },
    /* デカバサミ: ジョキン */
    ()=>{ B.bigsnip=buf(.42,(d,n)=>{ const h=HP(),b=BP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]+=t<.07?b(noise(),1500+t*42000,1.6)*.7*(t/.07):h(noise(),1700)*E(-(t-.07)*42)*.8; if(t>=.07){ const u=t-.07; d[i]+=S(PI2*(120*u-150*u*u))*E(-u*22)*.7; } } metal(d,.07,[1420,2210,3370,4630,6180],24,1.7); norm(d,.9); }); },
    ()=>{ B.shing=buf(1.25,(d,n)=>{ const h=HP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]+=h(noise(),4200)*(t<.05?t/.05:E(-(t-.05)*9))*.22; } metal(d,.02,[1568,2352,3136,4704,6272,7040],3.4,1.6); norm(d,.75); }); },
    /* 木琴＋笛（主旋律）。基準の高さを3つ用意して、速さを変えて使う */
    ()=>{ B.lead=[60,72,84].map(m=>buf(.42,(d,n)=>{ const f=440*Math.pow(2,(m-69)/12); for(let i=0;i<n;i++){ const t=i/SR,p=PI2*f*t; const xyl=S(p)*E(-t*9)+.42*S(p*3.93)*E(-t*24)+.16*S(p*9.2)*E(-t*60); const e=Math.min(1,t*260)*E(-t*11); const pipe=(S(p)+.34*S(3*p)+.17*S(5*p)+.08*S(7*p))*e; d[i]=xyl*.62+pipe*.42+noise()*E(-t*900)*.12; } norm(d,.8); })); },
    ()=>{ B.glock=[72,84,96].map(m=>buf(.6,(d,n)=>{ const f=440*Math.pow(2,(m-69)/12); for(let i=0;i<n;i++){ const t=i/SR,p=PI2*f*t; d[i]=S(p)*E(-t*7)+.5*S(p*2.76)*E(-t*13)+.24*S(p*5.4)*E(-t*28); } norm(d,.7); })); },
    ()=>{ B.bass=[36,48].map(m=>buf(.34,(d,n)=>{ const f=440*Math.pow(2,(m-69)/12); let ph=0; for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*f*(1+.5*E(-t*70))/SR; d[i]=(S(ph)+.55*S(2*ph)+.32*S(3*ph)+.14*S(4*ph))*Math.min(1,t*300)*E(-t*8.5); } norm(d,.8); })); },
    /* アコーディオン風の合いの手（長・短・七） */
    ()=>{ B.chord={M:tri([0,4,7],.16,16),m:tri([0,3,7],.16,16),7:tri([-2,2,5,7],.16,16)}; },
    /* 金管のファンファーレ和音 */
    ()=>{ B.brass=buf(.75,(d,n)=>{ const fl=LP(),fl2=LP(); for(let i=0;i<n;i++){ const t=i/SR; let v=0; for(const k of [-12,0,4,7,12]) for(const det of [.996,1,1.004]){ const f=261.63*Math.pow(2,k/12)*det*(1-.02*E(-t*60)), ph=(f*t+k*.13)%1; v+=(ph*2-1)*(k===-12?1.3:1); } const e=Math.min(1,t*90)*E(-t*4.4); d[i]=fl2(fl(v,500+5200*E(-t*7)),7000)*e; } norm(d,.8); }); },
    ()=>{ B.kick=buf(.2,(d,n)=>{ let ph=0; for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*(46+120*E(-t*42))/SR; d[i]=S(ph)*E(-t*20)+noise()*E(-t*700)*.25; } norm(d,.9); }); },
    /* ホチキス（スネアのかわり） */
    ()=>{ B.staple=buf(.12,(d,n)=>{ const h=HP(),b=BP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]=h(noise(),2300)*E(-t*62)*.7+b(noise(),1150,5)*E(-t*90)*.9; if(t>.018) d[i]+=h(noise(),3500)*E(-(t-.018)*240)*.7; } metal(d,.018,[1830,2790,4100],80,.8); norm(d,.8); }); },
    ()=>{ B.tick=buf(.03,(d,n)=>{ const h=HP(); for(let i=0;i<n;i++) d[i]=h(noise(),7200)*E(-i/SR*210); norm(d,.5); }); },
    ()=>{ B.crash=buf(1.1,(d,n)=>{ const h=HP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]=h(noise(),4600)*E(-t*5)*.8; } metal(d,0,[3410,4730,5890,7310,8930],7,.8); norm(d,.6); }); },
    /* はんこ: ドン */
    ()=>{ B.stamp=buf(.5,(d,n)=>{ let ph=0; const l=LP(),b=BP(),b2=BP(); for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*(43+110*E(-t*30))/SR; d[i]=S(ph)*E(-t*9)*1.1+l(noise(),900)*E(-t*38)*1.2+b(noise(),430,8)*E(-t*42)*.8+b2(noise(),1700,3)*E(-t*120)*.7; } for(let i=0;i<n;i++) d[i]=Math.tanh(d[i]*1.7); norm(d,.95); }); },
    ()=>{ B.ton=buf(.16,(d,n)=>{ let ph=0; const b=BP(); for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*(95+130*E(-t*70))/SR; d[i]=S(ph)*E(-t*28)+b(noise(),900,4)*E(-t*90)*.7; } norm(d,.8); }); },
    /* 大当たり */
    ()=>{ B.suck=buf(.42,(d,n)=>{ const b=BP(); let ph=0; for(let i=0;i<n;i++){ const t=i/SR,u=t/.42; ph+=PI2*(280+2300*u*u*u)/SR; d[i]=(b(noise(),500+6500*u*u,2.4)*.8+S(ph)*.32+S(ph*1.5)*.18)*u*u; } norm(d,.7); }); },
    ()=>{ B.boom=buf(1.5,(d,n)=>{ let ph=0; const l=LP(),h=HP(); for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*(34+130*E(-t*18))/SR; d[i]=S(ph)*E(-t*3.4)*1.2+l(noise(),1500*E(-t*5)+120)*E(-t*5)*1.1+h(noise(),5200)*E(-t*6)*.26; } for(let i=0;i<n;i++) d[i]=Math.tanh(d[i]*1.9); norm(d,.95); }); },
    /* 赤鉛筆 */
    ()=>{ B.scribble=buf(.9,(d,n)=>{ const b=BP(); for(let i=0;i<n;i++){ const t=i/SR,k=.5+.5*S(PI2*13*t+S(PI2*3*t)); d[i]=b(noise(),2300+1500*k,1.4)*(.18+.82*k*k)*Math.min(1,t*8)*(.45+.55*t/.9); } norm(d,.55); }); },
    ()=>{ B.dash=buf(.36,(d,n)=>{ const b=BP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]=b(noise(),1500+9000*t,1.1)*Math.min(1,t*50)*E(-t*8); } norm(d,.8); }); },
    ()=>{ B.rip=buf(.46,(d,n)=>{ const b=BP(),h=HP(); let g=1; for(let i=0;i<n;i++){ const t=i/SR; if(i%150===0) g=rnd()<.62?.25+rnd():.05; d[i]=(b(noise(),2700-3200*t,1)+h(noise(),5000)*.4)*g*E(-t*7); } let ph=0; for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*(170-240*t)/SR; d[i]+=S(ph)*E(-t*10)*.5; } norm(d,.9); }); },
    ()=>{ B.snap=buf(.8,(d,n)=>{ const h=HP(),b=BP(),b2=BP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]=h(noise(),1500)*E(-t*170)*1.4+b(noise(),1240,9)*E(-t*52)*1.5+b2(noise(),2760,9)*E(-t*66)*1.2; } metal(d,.004,[2093,3136,4186,5274],5.2,1.1); norm(d,.95); }); },
    /* 紙 */
    ()=>{ B.flip=buf(.42,(d,n)=>{ const b=BP(),b2=BP(); let g=1; for(let i=0;i<n;i++){ const t=i/SR; if(i%210===0) g=.5+rnd()*.8; const e=t<.16?t/.16:E(-(t-.16)*15); d[i]=(b(noise(),900+7000*Math.min(t,.2),1)+b2(noise(),3800,1.4)*.6)*g*e; if(t>.2){ const u=t-.2; d[i]+=noise()*E(-u*130)*.55; } } norm(d,.85); }); },
    ()=>{ B.squeak=buf(.15,(d,n)=>{ let ph=0; const h=HP(); for(let i=0;i<n;i++){ const t=i/SR; ph+=PI2*(1500+2600*t+90*S(PI2*38*t))/SR; d[i]=(S(ph)*.5+S(2*ph)*.2+h(noise(),4000)*.35)*Math.min(1,t*80)*E(-t*14); } norm(d,.5); }); },
    ()=>{ B.clock=buf(.05,(d,n)=>{ const b=BP(); for(let i=0;i<n;i++){ const t=i/SR; d[i]=b(noise(),2500,9)*E(-t*130); } metal(d,0,[2480,3790],150,.8); norm(d,.8); }); },
    ()=>{ B.pluck=buf(.12,(d,n)=>{ for(let i=0;i<n;i++){ const t=i/SR; d[i]=S(PI2*(880+900*t)*t)*E(-t*34); } norm(d,.6); }); },
    /* 輪転機のうなり（ループ） */
    ()=>{ B.press=buf(1.6,(d,n)=>{ const l=LP(),b=BP(); for(let i=0;i<n;i++){ const t=i/SR,p=(t%.4); d[i]=l(noise(),160)*2.1+b(noise(),620,2)*(E(-p*24)*.9+.05)+S(PI2*50*t)*.16; } const m=Math.floor(.05*SR); for(let i=0;i<m;i++){ const k=i/m; d[i]=d[i]*k+d[n-m+i]*(1-k)*0+d[i]*(1-k)*k; } norm(d,.6); }); },
    /* 残響 */
    ()=>{ B.ir=new AudioBuffer({length:Math.floor(SR*1.1),sampleRate:SR,numberOfChannels:2}); for(let ch=0;ch<2;ch++){ const d=B.ir.getChannelData(ch),l=LP(); for(let i=0;i<d.length;i++){ const t=i/SR; d[i]=l(noise(),6500-4200*t)*E(-t*5.6)*(t<.012?t/.012:1); } } },
  ];
  function build(){ while(JOBS.length) JOBS.shift()(); ready=true; }
  function buildSlowly(){ if(!JOBS.length){ ready=true; return; } JOBS.shift()(); setTimeout(buildSlowly,24); }

  /* ---------- 出口 ---------- */
  function wire(ctx){
    ac=ctx; out=ac.createGain(); out.gain.value=muted?0:.92;
    const lim=ac.createDynamicsCompressor(); lim.threshold.value=-9; lim.knee.value=8; lim.ratio.value=14; lim.attack.value=.002; lim.release.value=.12; out.connect(lim);
    const post=ac.createGain(); post.gain.value=.80; master=post; lim.connect(post); post.connect(ac.destination);
    sfx=ac.createGain(); sfx.gain.value=.86; sfx.connect(out);
    mus=ac.createGain(); mus.gain.value=MUS; musLP=ac.createBiquadFilter(); musLP.type='lowpass'; musLP.frequency.value=18000; mus.connect(musLP); musLP.connect(out);
    rev=ac.createConvolver(); rev.buffer=B.ir; const rg=ac.createGain(); rg.gain.value=.30; rev.connect(rg); rg.connect(out);
  }
  function unlock(){
    if(!ready) build();
    if(!ac){ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; try{ wire(new AC({latencyHint:'interactive'})); }catch(e){ return; } }
    if(ac.state!=='running') ac.resume().catch(()=>{});
  }
  function play(b,{g=1,rate=1,at=0,pan=0,wet=0,bus}={}){
    if(!ac||!b) return null; const s=ac.createBufferSource(); s.buffer=b; s.playbackRate.value=rate; const v=ac.createGain(); v.gain.value=g; s.connect(v); let tail=v;
    if(pan&&ac.createStereoPanner){ const p=ac.createStereoPanner(); p.pan.value=clamp(pan,-1,1); v.connect(p); tail=p; }
    tail.connect(bus||sfx); if(wet){ const w=ac.createGain(); w.gain.value=wet; tail.connect(w); w.connect(rev); }
    s.start(Math.max(ac.currentTime,at||0)); return s;
  }
  const pitch=(arr,base,step,m)=>{ let i=Math.round((m-base)/step); i=clamp(i,0,arr.length-1); return [arr[i],Math.pow(2,(m-(base+i*step))/12)]; };
  function note(kind,m,o){ const [b,r]=kind==='lead'?pitch(B.lead,60,12,m):kind==='glock'?pitch(B.glock,72,12,m):pitch(B.bass,36,12,m); return play(b,{...o,rate:r}); }

  /* ---------- 曲 ---------- *が付いた音は飾り（弱く鳴らす） */
  const N={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
  const midi=s=>{ const m=/^([A-G]#?)(\d)(\*?)$/.exec(s); return {m:N[m[1]]+12*(+m[2]+1),soft:!!m[3]}; };
  const T=(bar,notes,chords)=>({bar,steps:notes.trim().split(/[\s|]+/).map(midi),chords:chords.trim().split(/[\s|]+/).map(s=>{ const m=/^([A-G]#?)(m|7)?$/.exec(s); return {r:N[m[1]],q:m[2]||'M'}; })});
  const TUNES={
    /* オッフェンバック「天国と地獄」 */
    cancan:T(8,`C5 E5* G5* E5* D5 F5 E5 D5 | G5 E5* G5 E5* G5 A5 E5 F5 | D5 B4* D5 B4* D5 F5 E5 D5 | C5 C6 B5 A5 G5 F5 E5 D5
      C5 E5* G5* E5* D5 F5 E5 D5 | G5 E5* G5 E5* G5 A5 E5 F5 | D5 B4* D5 B4* D5 F5 E5 D5 | C5 G5 D5 E5 C5 E5* G5* C6*`,`C G7 | C C | G7 G7 | C G | C G7 | C C | G7 G7 | G7 C`),
    /* モーツァルト「トルコ行進曲」 */
    turkish:T(8,`B4 A4 G#4 A4 C5 C5* E5* C5* | D5 C5 B4 C5 E5 E5* C5* E5* | F5 E5 D#5 E5 B5 A5 G#5 A5 | B5 A5 G#5 A5 C6 C6* A5 C6 | B5 A5 G5 A5 B5 A5 G5 A5 | B5 A5 G5 F#5 E5 E5* G5* B5*
      E5 F5 G5 G5 A5 G5 F5 E5 | D5 D5* G4* B4* E5 F5 G5 G5 | A5 G5 F5 E5 D5 D5* B4* G4* | C5 D5 E5 E5 F5 E5 D5 C5 | B4 B4* E4* G#4* C5 D5 E5 E5 | F5 E5 D5 C5 B4 B4* E5* G#5*`,`Am Am | Am Am | Am Am | Am Am | Em Em | B7 Em | C C | G C | F G | Am Am | E7 Am | Dm E7`),
    /* グリーグ「山の魔王の宮殿にて」 */
    mountain:T(8,`A4 B4 C5 D5 E5 C5 E5 E5* | D#5 B4 D#5 D#5* D5 A#4 D5 D5* | A4 B4 C5 D5 E5 C5 E5 A5 | G5 E5 C5 E5 G5 G5* E5* G5* | E5 F#5 G#5 A5 B5 G#5 B5 B5* | C6 G#5 C6 C6* B5 G#5 B5 B5* | E5 F#5 G#5 A5 B5 G#5 B5 B5* | C6 G#5 C6 C6* B5 B5* G#5* E5*`,`Am Am | B A# | Am Am | C C | E E | Am E | E E | Am E`),
    /* ベートーヴェン「エリーゼのために」 */
    elise:T(6,`E5 D#5 E5 B4 D5 C5 | A4 A4* E4* C4 E4 A4 | B4 B4* G#4* E4 G#4 B4 | C5 C5* A4* E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4 A4* E4* C4 E4 A4 | B4 B4* G#4* E4 C5 B4 | A4 A4* C5* E5* A5 E5*`,`E7 | Am | E7 | Am | E7 | Am | E7 | Am`),
    /* ベートーヴェン「歓喜の歌」（無量大数に届いたとき） */
    joy:T(8,`E5 G4* E5 C5* F5 D5* G5 E5* | G5 E5* F5 D5* E5 C5* D5 B4* | C5 G4* C5 E4* D5 G4* E5 C5* | E5 C5* C5* D5 D5 B4* D5* G5* | E5 G4* E5 C5* F5 D5* G5 E5* | G5 E5* F5 D5* E5 C5* D5 B4* | C5 G4* C5 E4* D5 G4* E5 C5* | D5 B4* G4* C5 C5 E5* G5* C6*
      D5 B4* D5 B4* E5 C5* C5 G4* | D5 B4* E5 F5 E5 C5* C5 G4* | D5 B4* E5 F5 E5 C5* D5 B4* | C5 A4* D5 F#4* G4 B4* D5* G5* | E5 G4* E5 C5* F5 D5* G5 E5* | G5 E5* F5 D5* E5 C5* D5 B4* | C5 G4* C5 E4* D5 G4* E5 C5* | D5 B4* G4* C5 C5 E5* G5* C6*`,`C C | C G | C C | G G | C C | C G | C C | G C | G C | G C | G G7 | D7 G | C C | C G | C C | G C`),
    /* リムスキー＝コルサコフ「熊蜂の飛行」（デカバサミのとき） */
    bee:T(8,`E6 D#6 D6 C#6 D6 C#6 C6 B5 | C6 B5 A#5 A5 G#5 G5 F#5 F5 | E5 D#5 D5 C#5 C5 F5 E5 D#5 | E5 D#5 D5 C#5 C5 C#5 D5 D#5 | E5 D#5 D5 C#5 C5 F5 E5 D#5 | E5 D#5 D5 C#5 C5 C#5 D5 D#5 | A5 G#5 G5 F#5 F5 A#5 A5 G#5 | A5 G#5 G5 F#5 F5 F#5 G5 G#5 | A5 G#5 G5 F#5 F5 A#5 A5 G#5 | A5 G#5 G5 F#5 F5 F#5 G5 G#5`,`Am Am | E7 E7 | Am Am | Am Am | Am Am | Am Am | Dm Dm | Dm Dm | Dm Dm | E7 E7`)
  };
  const ORDER=['cancan','cancan','turkish','cancan','mountain','elise'];
  const M={tune:'cancan',i:0,ord:0,pend:0,key:0,next:0,energy:0,fever:false,joy:false,rate:1,save:null,octave:0};

  function resetMusic(){ Object.assign(M,{tune:'cancan',i:0,ord:0,pend:0,key:0,next:0,energy:0,fever:false,joy:false,save:null,octave:0}); }
  function advance(){ M.i++; const t=TUNES[M.tune]; if(M.i>=t.steps.length){ M.i=0; if(M.fever) return; if(M.joy){ M.joy=false; M.tune='joy'; } else { M.ord=(M.ord+1)%ORDER.length; M.tune=ORDER[M.ord]; M.octave=M.ord===1?1:0; } } }
  function step(at){
    const t=TUNES[M.tune], s=t.steps[M.i], half=t.bar===6?6:4, ch=t.chords[Math.floor(M.i/half)%t.chords.length], k=M.i%half, bar=M.i%t.bar, e=M.energy;
    const g0=gap(M.pend), v=Math.sqrt(Math.min(1,g0*M.rate/.092)), fast=g0*M.rate<.05; /* 音が密になるほど1音を小さくして、全体の大きさをそろえる */
    const busy=M.pend>10, pan=busy?0:((M.i%4)-1.5)*.16; /* いそがしいときは残響と左右の振り分けを省いて軽くする */
    note('lead',s.m+M.key,{g:(s.soft?.26:.52)*v,at,pan,wet:busy?0:.16,bus:mus});
    if((M.octave||M.fever)&&!s.soft&&!busy) note('glock',s.m+M.key+12,{g:.16*v,at,pan:-pan,wet:.3,bus:mus});
    if(fast?bar===0:k===0){ const r=36+((ch.r+M.key+12)%12)+(ch.r+M.key%12<5?12:0); note('bass',r,{g:.62,at,bus:mus}); play(B.kick,{g:.42,at,bus:mus}); }
    if(half===4?(fast?bar===4:k===2):(k===2||k===4)){ const r=((ch.r+M.key)%12+12)%12, tr=r>6?r-12:r; play(B.chord[ch.q]||B.chord.M,{g:.25,rate:Math.pow(2,tr/12),at,bus:mus}); play(B.tick,{g:.5,at,bus:mus}); }
    if(half===4&&(fast?M.i%16===8:bar===4)&&e>.25) play(B.staple,{g:.30,at,bus:mus});
    if(e>.55&&!fast&&M.i%2===1) play(B.tick,{g:.35,at,pan:.3,bus:mus});
    if(e>.7&&M.i%(t.bar*2)===0) play(B.crash,{g:.20,at,wet:.2,bus:mus});
    advance();
  }
  const gap=p=>(p>28?.034:p>16?.042:p>8?.054:p>3?.072:.092)/M.rate;
  /* 毎フレーム呼ぶ。たまった歩数を、流れるような間隔で鳴らす */
  function tick(dt){
    if(!ac) return; const now=ac.currentTime; M.energy=Math.max(0,M.energy-dt*.42);
    if(M.next<now) M.next=now+.004;
    while(M.pend>=1&&M.next<now+.075){ step(M.next); M.next+=gap(M.pend); M.pend-=1; M.energy=Math.min(1,M.energy+.045); }
    if(M.pend>54) M.pend=54;
  }
  function duck(depth,back,hold=0){ if(!ac) return; const g=mus.gain,n=ac.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(g.value,n); g.linearRampToValueAtTime(MUS*depth,n+.015); g.setValueAtTime(MUS*depth,n+.015+hold); g.linearRampToValueAtTime(MUS,n+.015+hold+back); }
  function muffle(sec){ if(!ac) return; const f=musLP.frequency,n=ac.currentTime; f.cancelScheduledValues(n); f.setValueAtTime(420,n); f.setValueAtTime(420,n+sec*.4); f.exponentialRampToValueAtTime(18000,n+sec); }

  /* ---------- 効果音 ---------- */
  let snipN=0,lastSnip=0,pressSrc=null,pressG=null,scr=null;
  const api={
    unlock, tick, wire, build, buildSlowly, resetMusic, state:()=>ac&&ac.state, ctx:()=>ac, master:()=>master, M, TUNES, B,
    get muted(){ return muted; },
    mute(v){ muted=v; if(ac) out.gain.setTargetAtTime(v?0:.92,ac.currentTime,.02); },
    cut(x,big){ if(!ac) return; const n=ac.currentTime, near=n-lastSnip<.045; lastSnip=n; if(big) play(B.bigsnip,{g:near?.12:.42,rate:.94+rnd()*.14,pan:x,wet:.08}); else play(B.snip[snipN++%6],{g:near?.17:.40,rate:.95+rnd()*.12,pan:x}); },
    step(n=1){ M.pend+=n; },
    zero(i,x){ play(B.pluck,{g:.13,rate:.9+Math.min(1.5,i*.028),pan:x}); },
    rank(r,last){ if(!ac) return; M.key=(r%8)+Math.floor(r/8); if(last){ play(B.stamp,{g:.95}); play(B.brass,{g:.42,rate:Math.pow(2,(M.key>6?M.key-12:M.key)/12),wet:.25}); duck(.42,.3,.06); } else { play(B.ton,{g:.62,rate:1+Math.min(1,r*.035)}); note('glock',72+M.key+[0,4,7,12][r%4],{g:.26,wet:.2}); } },
    goal(){ if(!ac) return; M.joy=true; if(!M.fever){ M.tune='joy'; M.i=0; M.joy=false; } duck(.22,.9,.35); play(B.boom,{g:1}); play(B.crash,{g:.55,wet:.4}); [0,4,7,12,16,19,24].forEach((k,i)=>note('glock',72+M.key+k,{g:.34,at:ac.currentTime+i*.055,wet:.4})); [0,.17,.34].forEach((t,i)=>play(B.brass,{g:[.45,.45,.72][i],rate:Math.pow(2,((M.key>6?M.key-12:M.key)+[0,5,0][i])/12),at:ac.currentTime+t,wet:.4})); },
    suck(){ duck(.10,.35,.36); play(B.suck,{g:.62}); },
    jackpot(z){ if(!ac) return; duck(.30,.55,.16); play(B.boom,{g:1}); play(B.crash,{g:.5,wet:.35}); play(B.brass,{g:.62,rate:Math.pow(2,(M.key>6?M.key-12:M.key)/12),wet:.3}); const n=z>=40?9:z>=16?6:4; for(let i=0;i<n;i++) note('glock',72+M.key+[0,4,7,12,16,19,24,28,31][i],{g:.28,at:ac.currentTime+.05+i*.045,wet:.35}); },
    reach(d){ play(B.squeak,{g:.30,rate:.9+rnd()*.2}); if(ac){ note('glock',79+M.key,{g:.2,wet:.2}); note('glock',84+M.key,{g:.22,at:ac.currentTime+.09,wet:.3}); } },
    zoro(n){ if(!ac) return; duck(.34,.35,.16); play(B.staple,{g:.8}); play(B.ton,{g:.7,rate:1+Math.min(.8,n*.06)}); const base=72+M.key+Math.min(12,(n-3)*2); [0,4,7,12].forEach((k,i)=>{ note('lead',base+k,{g:.68,at:ac.currentTime+i*.05,wet:.25}); note('glock',base+12+k,{g:.42,at:ac.currentTime+i*.05,wet:.35}); }); play(B.crash,{g:.30,wet:.2}); },
    fever(on){ if(!ac) return; if(on){ if(!M.fever){ M.save=[M.tune,M.i]; } M.fever=true; M.tune='bee'; M.i=0; play(B.shing,{g:.75,wet:.4}); play(B.boom,{g:.6}); } else if(M.fever){ M.fever=false; if(M.save){ [M.tune,M.i]=M.save; } if(M.joy){ M.tune='joy'; M.i=0; M.joy=false; } } },
    warn(){ if(scr){ try{ scr.stop(); }catch(e){} } scr=play(B.scribble,{g:.34,wet:.1}); },
    dash(x){ play(B.dash,{g:.62,pan:x}); },
    lost(){ play(B.rip,{g:.95}); muffle(.95); if(ac){ const n=ac.currentTime; [0,-2,-4,-7].forEach((k,i)=>note('lead',67+M.key+k,{g:.26,at:n+.04+i*.07})); } },
    snap(){ play(B.snap,{g:.95,wet:.35}); duck(.25,.3,.12); if(ac) note('glock',84+M.key,{g:.4,at:ac.currentTime+.02,wet:.5}); },
    safe(){ if(ac) note('glock',91,{g:.13,wet:.2}); },
    pick(i){ play(B.pluck,{g:.2,rate:1+i*.05}); },
    flip(){ play(B.flip,{g:.85,rate:.94+rnd()*.12}); },
    dashcut(i){ play(B.snip[i%6],{g:.34,rate:.8+i*.012}); },
    coupon(){ if(!ac) return; play(B.stamp,{g:.7}); [0,4,7,12,16].forEach((k,i)=>note('glock',72+M.key+k,{g:.34,at:ac.currentTime+i*.05,wet:.3})); },
    clean(){ if(!ac) return; play(B.crash,{g:.4,wet:.3}); [0,7,12,16,19,24].forEach((k,i)=>note('lead',72+M.key+k,{g:.42,at:ac.currentTime+i*.06,wet:.3})); },
    clock(left){ if(left<=10) play(B.clock,{g:.36+(10-left)*.05,rate:left<=3?1.5:left%2?1:1.18}); else play(B.clock,{g:.07,rate:left%2?1:1.14}); if(left<=3&&ac) note('lead',84,{g:.3}); },
    deadline(){ if(!ac) return; M.pend=0; play(B.boom,{g:1}); play(B.stamp,{g:1}); play(B.staple,{g:.6}); duck(0,1,.4); },
    rush(){ if(!ac) return; const n=ac.currentTime; play(B.stamp,{g:.9}); [0,.13,.26,.39].forEach((t,i)=>{ note('lead',76+M.key+(i===3?7:0),{g:.5,at:n+t,wet:.3}); note('glock',88+M.key+(i===3?7:0),{g:.3,at:n+t,wet:.3}); }); play(B.brass,{g:.45,rate:Math.pow(2,(M.key>6?M.key-12:M.key)/12),at:n+.39,wet:.3}); },
    paper(){ play(B.flip,{g:.5,rate:1.5+rnd()*.3}); },
    spin(i){ play(B.dash,{g:.42,rate:.6+i*.12,pan:i%2?-.4:.4}); },
    land(){ play(B.stamp,{g:1}); play(B.flip,{g:.6}); },
    fanfare(lv){ if(!ac) return; const n=ac.currentTime+.05, k=[0,2,4,5][lv]||0, seq=lv>=2?[[0,0],[0,.11],[0,.22],[4,.33],[7,.5],[4,.66],[7,.78],[12,.98]]:lv===1?[[0,0],[4,.12],[7,.24],[12,.42]]:[[0,0],[-3,.16],[-5,.32]]; seq.forEach(([m,t])=>{ note('lead',72+k+m,{g:.55,at:n+t,wet:.3}); note('glock',84+k+m,{g:.2,at:n+t,wet:.3}); }); if(lv>=1){ const e=seq[seq.length-1][1]; play(B.brass,{g:.5,rate:Math.pow(2,k/12),at:n+e,wet:.4}); play(B.crash,{g:.4,at:n+e,wet:.4}); } },
    ui(){ play(B.staple,{g:.35}); },
    /* 輪転機の低いうなり */
    press(v){ if(!ac) return; if(!pressSrc&&v>0){ pressG=ac.createGain(); pressG.gain.value=0; pressG.connect(out); pressSrc=ac.createBufferSource(); pressSrc.buffer=B.press; pressSrc.loop=true; pressSrc.connect(pressG); pressSrc.start(); } if(pressG) pressG.gain.setTargetAtTime(v*.11,ac.currentTime,.2); if(pressSrc) pressSrc.playbackRate.setTargetAtTime(.9+v*.35,ac.currentTime,.4); },
    tempo(r){ M.rate=r; }
  };
  return api;
})();
