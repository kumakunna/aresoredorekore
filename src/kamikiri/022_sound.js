
/* ---------- 3b. 効果音 ----------
   音の波の形を、最初に1回だけ計算して作りおきし、鳴らす時は再生するだけにする(何枚切っても重くならない)。
   切る音は4種類あって、設定の「切る音」で選べる */
const SY={sr:44100,r:Math.random};                          // 計算に使う細かさと乱数
const wav=(s,fn)=>{const n=ceil(s*SY.sr),d=new Float32Array(n);if(fn)for(let i=0;i<n;i++)d[i]=fn(i/SY.sr);return d};
const hiss=s=>wav(s,()=>SY.r()*2-1);                         // 白い雑音
function sift(x,f,q,m){                                     // 高さを動かせるふるい。f=高さ(Hz、または時間から決める式) m: 0=低い所 1=まん中 2=高い所
  const sr=SY.sr,k=1/q,o=new Float32Array(x.length),mv=typeof f==='function';let a=0,b=0,a1=0,a2=0,a3=0;
  for(let i=0;i<x.length;i++){if(!i||mv&&!(i&15)){const g=Math.tan(PI*min(.45,(mv?f(i/sr):f)/sr));a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2}
    const v=x[i]-b,u=a1*a+a2*v,w=b+a2*a+a3*v;a=2*u-a;b=2*w-b;o[i]=m?m>1?x[i]-k*u-w:u*k:w}
  return o;
}
const mould=(x,e)=>{for(let i=0;i<x.length;i++)x[i]*=e(i/SY.sr);return x};      // 大きさの形をつける
const env=(a,h,d)=>t=>t<a?t/a:t<a+h?1:exp(-(t-a-h)/d);       // a秒で立ち上がり、h秒そのまま、dの速さで消える
const lay=(o,x,at=0,g=1)=>{const s=floor(at*SY.sr),n=min(x.length,o.length-s),f=.004*SY.sr;for(let i=0;i<n;i++)o[s+i]+=x[i]*g*min(1,(n-i)/f);return o};      // 重ねる。終わりは、プツッと言わないように閉じる
const ringing=(s,l)=>wav(s,t=>{let v=0;for(const[f,g,d]of l)v+=sin(TAU*f*t)*g*exp(-t/d);return v});      // 金属の、のびる音
const glide=(s,f,e,drive=0)=>{let p=0;return wav(s,t=>{p+=TAU*f(t)/SY.sr;const v=sin(p)*e(t);return drive?Math.tanh(v*drive)/Math.tanh(drive):v})};      // 高さがすべる音。drive で倍音を足すと、スマホの小さなスピーカーでも聞こえる
const fibre=(s,rate,f,q)=>{const x=sift(wav(s,()=>SY.r()<rate/SY.sr?(SY.r()<.5?-1:1)*(.35+.65*SY.r()):0),f,q,1);let m=0;for(const v of x)m=max(m,abs(v));for(let i=0;i<x.length;i++)x[i]/=m||1;return x};      // 紙の繊維が、ぷつぷつ切れる音
function room(x,tail,g,lp=3800){                            // 短いひびきを足す
  const sr=SY.sr,n=x.length+ceil(tail*sr),o=new Float32Array(n),w=new Float32Array(n);o.set(x);
  for(let k=0;k<44;k++){const t=.006+(k/44)**1.5*tail,a=exp(-t/(tail*.34))*(SY.r()<.5?-1:1)*(.6+.4*SY.r())/5,s=floor(t*sr);for(let i=0;i<x.length&&s+i<n;i++)w[s+i]+=x[i]*a}
  return lay(o,sift(w,lp,.7,0),0,g);
}
const level=(x,pk=.9)=>{let m=0;for(const v of x)m=max(m,abs(v));const k=pk/(m||1),n=x.length,f=min(n,ceil(.005*SY.sr));for(let i=0;i<n;i++)x[i]*=k*(i>n-f?(n-i)/f:1);return x};      // いちばん大きい所をそろえ、終わりをなめらかに
/* 音の作り方。返すのは波の形。v=同じ音の別の一回分(同じ音が続くと機械っぽいので、少しずつ変える) */
const VOX={
  ct:[4,.86,v=>{                                            // カッター: シャッ、トッ
    const s=.15,o=wav(s),lo=1700+v*150,k=(4700+v*260)/lo;
    lay(o,mould(sift(hiss(s),t=>lo*k**min(1,t/.055),1.15,1),t=>env(.0025,.042,.016)(t)*(.72+.28*sin(TAU*(130+v*17)*t))),0,1);lay(o,mould(fibre(s,1300,2900,1.6),env(.001,.045,.014)),0,.8);
    lay(o,mould(sift(hiss(.07),760,.9,1),env(.001,.006,.013)),0,1.5);lay(o,glide(.05,t=>430-3800*t,env(.0008,.003,.01),1.8),0,.42);return lay(o,mould(sift(hiss(.05),7200,.8,2),env(.001,.012,.01)),.046,.22)}],
  hs:[4,.86,v=>{                                            // はさみ: チョキッ
    const s=.17,o=wav(s);lay(o,mould(sift(hiss(.06),t=>3600+42000*t,1.6,1),t=>min(1,t/.02)*(t<.036?1:exp(-(t-.036)/.006))),0,.7);
    lay(o,ringing(.12,[[2310+v*45,.9,.03],[3720+v*20,.7,.024],[5180,.5,.019],[7460,.35,.013],[9870,.2,.009]]),.04,.34);lay(o,mould(hiss(.01),env(.0003,.0004,.0012)),.04,.6);
    lay(o,mould(sift(hiss(.07),1700+v*110,.9,1),env(.001,.014,.013)),.041,1.9);return lay(o,glide(.06,t=>520-3600*t,env(.001,.003,.012),1.8),.041,.42)}],
  kt:[4,.86,v=>{                                            // 刀: シュパッ
    const s=.44,o=wav(s);lay(o,mould(sift(hiss(.13),t=>720*5.4**min(1.1,t/.07),1,1),t=>t<.045?(t/.045)**2:exp(-(t-.045)/.02)),0,1.7);
    lay(o,mould(sift(hiss(.13),3600+v*160,.8,1),env(.001,.012,.022)),.044,1.1);lay(o,ringing(.38,[[2630+v*31,.5,.13],[2640+v*31,.4,.12],[4170+v*17,.35,.1],[5590,.24,.07],[8210,.12,.045]]),.045,.14);
    return lay(o,glide(.1,t=>max(90,330-2400*t),env(.002,.004,.022),2.2),.044,.42)}],
  pp:[3,.7,v=>{                                             // ポップ: ポンッ
    const s=.16,o=wav(s);lay(o,glide(s,t=>520+(t<.03?7600*t:228)+v*6,env(.002,.012,.034),1.2),0,1);lay(o,glide(.09,t=>1040+(t<.03?15200*t:456),env(.001,.004,.014)),0,.25);return lay(o,mould(sift(hiss(.02),3200,.9,1),env(.0004,.001,.004)),0,.35)}],
  f1:[2,.95,v=>big(0,v)],f2:[2,.98,v=>big(1,v)],f3:[1,1,v=>big(2,v)],      // まとめて切った時の、とどめ
  go:[3,.8,v=>{                                             // 飛ぶ: 羽の「ブンッ」と、風
    const s=.2,o=wav(s),f=112+v*7;lay(o,wav(s,t=>{let q=0;for(let k=2;k<14;k++)q+=sin(TAU*f*k*(1+t*1.1)*t)/k**.8*(k%2?1:.7);return q*env(.006,.03,.035)(t)}),0,.3);
    return lay(o,mould(sift(hiss(s),t=>t<.07?650+27000*t:max(700,2540-15000*(t-.07)),1.1,1),t=>t<.05?(t/.05)**1.4:exp(-(t-.05)/.04)),0,1)}],
  ld:[3,.8,v=>{const o=wav(.09);lay(o,glide(.07,t=>max(170,460+v*22-4200*t),env(.001,.003,.014),1.8),0,.6);return lay(o,mould(sift(hiss(.04),1500,.9,1),env(.0006,.002,.008)),0,1)}],      // 着地: トン
  dy:[2,.7,v=>{const o=wav(.09);for(const[a,g]of[[0,1],[.045,.6]])lay(o,mould(sift(hiss(.02),2600-v*200,2,1),env(.0004,.001,.004)),a,g);return o}],      // 飛べない: カチッ
  ht:[2,1,v=>{                                              // やられた: ビリッ
    const s=.44,o=wav(s),rip=t=>.2+.8*((t*(74-60*t))%1);lay(o,mould(sift(hiss(.3),t=>2300-3400*t,.8,1),t=>env(.002,.09,.06)(t)*rip(t)),0,2.2);lay(o,mould(fibre(.3,900,2400,1.3),env(.002,.1,.05)),0,.8);
    lay(o,glide(.3,t=>max(60,190-460*t),env(.002,.02,.06),2.6),0,.5);return lay(o,glide(.34,t=>max(150,760-2300*t),env(.003,.03,.07),2),.01,.5)}],
  sl:[2,1,v=>{                                              // 重い物が落ちる: ドンッ
    const o=wav(.34);lay(o,glide(.34,t=>max(46,150+v*8-560*t),env(.0015,.02,.075),3),0,.7);lay(o,glide(.2,t=>max(110,390-2100*t),env(.001,.008,.035),2.6),0,.55);lay(o,mould(sift(hiss(.16),t=>max(420,1500-7000*t),.8,1),env(.001,.012,.04)),0,2);return room(lay(o,mould(sift(hiss(.05),2400,.9,1),env(.0006,.002,.01)),0,.7),.26,.8,2600)}],
  cl:[3,.8,v=>{                                             // かたい物に当たる: カンッ
    const o=wav(.3);lay(o,ringing(.3,[[1180+v*37,.8,.07],[1930+v*23,.7,.085],[2710,.5,.06],[3660,.45,.045],[5120,.35,.03],[7300,.2,.016]]),0,.5);lay(o,mould(hiss(.012),env(.0003,.0006,.0018)),0,.8);return lay(o,mould(sift(hiss(.05),900,1,1),env(.0008,.003,.01)),0,.8)}],
  bl:[2,1,v=>{                                              // 紙風船: パァン
    const o=wav(.24);lay(o,mould(hiss(.012),env(.0002,.0012,.0024)),0,1);lay(o,mould(sift(hiss(.2),t=>max(500,2600-26000*t),.8,1),env(.0006,.008,.03)),0,1.7);lay(o,glide(.14,t=>max(70,520+v*30-4600*t),env(.0008,.005,.026),2),0,.9);return room(o,.2,.8)}],
  rs:[4,.7,v=>{const s=.2+v*.03,o=wav(s);lay(o,mould(fibre(s,520,2600+v*260,1.1),t=>sin(PI*min(1,t/s))**.7*(.6+.4*sin(TAU*(17+v*3)*t))),0,1);return lay(o,mould(sift(hiss(s),3600,.7,1),t=>sin(PI*min(1,t/s))**2),0,.16)}],      // 紙がこすれる: カサッ
  be:[1,.5,()=>room(ringing(.7,[[880,.6,.2],[882.5,.3,.22],[1764,.28,.13],[2640,.18,.08],[4752,.08,.03]]),.3,.6,5000)],      // 鈴
  cy:[2,.55,v=>{const s=.42,o=wav(s);lay(o,mould(sift(hiss(s),4300+v*250,7,1),t=>sin(PI*t/s)**.6*(.35+.65*abs(sin(TAU*(46+v*4)*t)))),0,1);return lay(o,wav(s,t=>sin(TAU*(4300+v*250)*t)*(.3+.7*abs(sin(TAU*(46+v*4)*t)))*sin(PI*t/s)**.8),0,.16)}],      // せみ
  wn:[2,.9,v=>{const s=1.1,o=wav(s);return lay(o,mould(sift(hiss(s),t=>400+2600*(t/s)**2,1.4,1),t=>(t/s)**1.5*(1-max(0,(t-.95)/.15))),0,1)}],      // 吸いこむ風
};
function big(k,v){                                          // ザクッ + ドン。低い音だけだとスマホで聞こえないので、まん中の高さを厚くしてある
  const s=[.24,.32,.5][k],o=wav(s);lay(o,glide(s,t=>max(52,[185,170,150][k]+v*7-[900,700,430][k]*t),env(.0015,[.005,.01,.024][k],[.036,.055,.1][k]),2.8),0,.6);lay(o,glide(s*.6,t=>max(130,[470,430,380][k]+v*15-[3600,2700,1500][k]*t),env(.001,.006,[.02,.028,.05][k]),2.2),0,.46);
  lay(o,mould(sift(hiss(s),t=>1500-[4200,2800,1300][k]*t,.8,1),env(.001,[.014,.02,.04][k],[.026,.04,.075][k])),0,2.1);lay(o,mould(sift(hiss(s),t=>max(1500,5200-12000*t),.8,1),env(.002,[.012,.02,.05][k],[.028,.045,.09][k])),0,[.7,.85,1][k]);
  lay(o,mould(fibre(s,[500,800,1300][k],2300,1.1),env(.002,[.03,.05,.12][k],[.03,.05,.1][k])),0,.9);return room(o,[.1,.2,.42][k],[.5,.7,.9][k]);
}
const CUTSE=['カッター','はさみ','刀','ポップ','前の音'];
Object.assign(A,{
  sm:{},ls:0,sk:0,
  bank(k){                                                  // 作りおき。まだ無ければ作る
    if(this.sm[k])return this.sm[k];const c=this.c,[n,g,f]=VOX[k];SY.sr=c.sampleRate;
    return this.sm[k]=Array.from({length:n},(_,v)=>{const x=level(f(v),g),b=c.createBuffer(1,x.length,SY.sr);b.getChannelData(0).set(x);return b});
  },
  warm(){                                                   // 使いそうな順に、少しずつ作っておく(いっぺんに作ると、最初の一瞬だけ止まるので)
    const l=[['ct','hs','kt','pp'][opt('cutse')]||'ct','go','ld','f1','rs','ht','f2','sl','cl','dy','bl','be','f3','cy','wn'];
    const go=()=>{const k=l.shift();if(!k||!this.c)return;this.bank(k);setTimeout(go,24)};setTimeout(go,60);
  },
  hit(k,{v=1,rate=1,x=null,at=0,cut=0}={}){                 // 鳴らす。x=マットの上の横の位置(左右に振り分ける)
    const c=this.c;if(!c||c.state==='closed')return;const l=this.bank(k),s=c.createBufferSource(),g=c.createGain(),t=c.currentTime+at;
    s.buffer=l[floor(Math.random()*l.length)];s.playbackRate.value=rate;g.gain.value=v;s.connect(g);let o=g;
    if(x!==null&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=clamp((x/W-.5)*1.1,-.55,.55);g.connect(p);o=p}
    o.connect(this.se);s.start(t);if(cut)s.stop(t+cut);
  },
  duck(q=.55,s=.16){const m=this.mus?.gain;if(!m)return;const t=this.c.currentTime,v=(opt('mus')/100)**1.6*.48;m.cancelScheduledValues(t);m.setTargetAtTime(v*q,t,.012);m.setTargetAtTime(v,t+s,.12)},      // 大きな音の時だけ、音楽を少し下げる
  snip(n=1,x=null,g=1){                                     // n=何枚目か x=場所 g=大きさ(友だちが切った分は小さく)
    const c=this.c;if(!c)return;const k=opt('cutse'),d=min(n-1,14);if(k===4){this.old(n);return}
    const t=c.currentTime;if(t-this.ls<.02){this.sk++;return}      // 一度に大量に切れた時は、音がつぶれるので間引く
    const v=(k===3?.42:.6)*g*(1+min(.4,this.sk*.1));this.ls=t;this.sk=0;
    this.hit(['ct','hs','kt','pp'][k],{v,x,rate:k===3?2**(deg(d,YO)/12):(1+d*.022)*R(.96,1.04)});if(n>1&&k!==3)this.pluck(deg(d,YO),.26*g);
  },
  old(n){this.noise(5200,.04,.42);this.noise(8200,.06,.32,{type:'highpass',at:.028});this.tone(2700,2200,.05,.05,{type:'triangle',at:.028});this.pluck(deg(min(n-1,14),YO),.55)},
  fin(n,x=null){if(n<4||!this.c||opt('cutse')===4)return;const k=n<8?0:n<15?1:2;this.hit(['f1','f2','f3'][k],{v:[.5,.72,.95][k],x,rate:R(.96,1.04)});if(k)this.duck(k>1?.35:.55,k>1?.3:.16)},
  whoosh(x=null){this.hit('go',{v:.2,x,rate:R(.94,1.08)})},
  land(x=null){this.hit('ld',{v:.17,x,rate:R(.94,1.06)})},
  dry(){this.hit('dy',{v:.4})},
  clang(){this.hit('cl',{v:.5,rate:R(.96,1.05)})},
  pop(){this.hit('bl',{v:.7,rate:R(.94,1.06)})},
  hurt(){this.hit('ht',{v:.95});this.duck(.4,.3)},
  slam(){this.hit('sl',{v:.95,rate:R(.95,1.04)});this.duck(.55,.18)},
  cry(){this.hit('cy',{v:.34})},
  rustle(v=.2){this.hit('rs',{v:min(1,v*2.4),rate:R(.9,1.12)})},
  chime(a=[0,2,4,7]){const t=this.c?.currentTime;if(t===undefined)return;a.forEach((d,i)=>{this.pluck(deg(d,YO),.42,t+i*.075);this.hit('be',{v:.16,rate:2**((deg(d,YO)-7)/12),at:i*.075})})},
  demo(){const c=this.c;if(!c)return;const k=opt('cutse');for(let i=0;i<6;i++){if(k===4){if(!i)this.old(3);continue}this.hit(['ct','hs','kt','pp'][k],{v:k===3?.42:.6,at:.02+i*.06,rate:k===3?2**(deg(i,YO)/12):(1+i*.022)*R(.96,1.04)});if(i&&k!==3)this.pluck(deg(i,YO),.26,c.currentTime+.02+i*.06)}if(k<4)this.hit('f1',{v:.5,at:.36})},
});
