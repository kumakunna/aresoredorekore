// ページの中で動く自動プレイヤー。aim=ねらう秒数 react=次までの間 noise=手ぶれ look=調べる向きの数 fear=危険をさける強さ
window.makeBot=function(o){
  const K=window.__kami,{G,P}=K;let mode='idle',t=.6,tp=.4;const rr=(a,b)=>a+Math.random()*(b-a);const g=()=>(Math.random()+Math.random()+Math.random()-1.5)*1.4;
  const like=o.like||['lami','kaza','laser','trace','shred','fuku','kaeba','carbon','compass','shitajiki','hasami','oogata','jougi','punch','bunchin','kezuri','hochi','megane','gomu','fusen','nori','marker','suna','tape','jishaku','sen','hanko','ito','knife','ryomen','gabyo','keshi','aka'];
  const pick=()=>{const c=[...document.querySelectorAll('#cards .card:not(.half)')];let ids=K.hand;let best=0,bs=-9;ids.forEach((id,i)=>{let s=o.rand?Math.random()*10:-like.indexOf(id);if(id==='happa')s=P.hp<P.hpMax?(P.hp===1?50:-3):-18;if(s>bs){bs=s;best=i}});K.choose(best)};
  const risk=(x,y)=>{let r=0;for(const h of K.HZ||[])if((h.live||h.fire)&&h.t<h.warn+h.live&&K.inHz(h,x,y,8))r+=h.warn-h.t<1?1.5:.6;let n=0;for(const f of K.FL||[]){const d=Math.hypot(f.x-x,f.y-y);if(d<46)n+=1-d/46}return r+Math.min(2,n)};
  const spare=()=>K.G.dir?.boss?.s==='one';
  function choose(){
    const FL=K.FL||[],E=K.E.filter(e=>K.canCut(e)&&(!e.free||e.type==='gold'&&e.boss)),all=K.E.filter(e=>!e.dead&&e.st!=='drop');
    if(!E.length){                                            // 切る相手がいない: 群れを切るか、あぶなければ動く
      const here=risk(P.x,P.y);if(!FL.length&&here<.5||o.simple&&Math.random()<.5)return null;let b=null,bs=-1e9;for(let i=0;i<24;i++)for(const l of[.5,1]){const a=i/24*Math.PI*2,s=K.buildPath(P.x,P.y,Math.cos(a),Math.sin(a),K.stat.range()*l),q=s[s.length-1];if(!q)continue;let n=0;for(const f of FL)if(s.some(z=>K.stat.lines().some(k=>K.segHit({x:f.x,y:f.y,r:f.cr||10},z.x1-z.dy*k,z.y1+z.dx*k,z.x2-z.dy*k,z.y2+z.dx*k,K.stat.blade()))))n++;const v=n*.3-risk(q.x2,q.y2)*o.fear*1.6+Math.random()*.2;if(v>bs){bs=v;b=[a,K.stat.range()*l,n]}}
      return bs>-here*o.fear*1.6+.2||here>.5?b:null}
    const rg=K.stat.range(),w=K.stat.blade(),ls=K.stat.lines();let best=null,bs=-1e9;const cand=[];
    if(o.simple){const e=E.reduce((a,b)=>Math.hypot(a.x-P.x,a.y-P.y)<Math.hypot(b.x-P.x,b.y-P.y)?a:b);const d=Math.hypot(e.x-P.x,e.y-P.y)||1;cand.push([Math.atan2(e.y-P.y,e.x-P.x),Math.min(rg,d+rr(30,90))]);
      for(let i=0;i<5;i++){const f=E[Math.floor(Math.random()*E.length)];cand.push([Math.atan2(f.y-P.y,f.x-P.x),Math.min(rg,Math.hypot(f.x-P.x,f.y-P.y)+rr(30,80))])}}
    else{for(let i=0;i<o.look;i++)for(const l of[.55,1])cand.push([i/o.look*Math.PI*2+Math.random()*.1,rg*l]);for(const e of E)if(Math.hypot(e.x-P.x,e.y-P.y)<rg*1.1)cand.push([Math.atan2(e.y-P.y,e.x-P.x),Math.min(rg,Math.hypot(e.x-P.x,e.y-P.y)+60)])}
    for(const [a,l] of cand){const s=K.buildPath(P.x,P.y,Math.cos(a),Math.sin(a),l);if(!s.length)continue;const q=s[s.length-1];let n=0,dg=0;
      for(const e of all){const h=K.canCut(e)&&s.some(z=>ls.some(k=>K.segHit(e,z.x1-z.dy*k,z.y1+z.dx*k,z.x2-z.dy*k,z.y2+z.dx*k,w)));if(h&&!e.free)n+=e.boss?1.5:1;if(!h||e.hp>1){const d=Math.hypot(e.x-q.x2,e.y-q.y2)-(e.rect?Math.max(e.hw,e.hh)*.8:e.r);if(d<70)dg+=(1-Math.max(0,d)/70)*(e.boss?2:1)}}
      for(const b of K.BL){const d=Math.hypot(b.x-q.x2,b.y-q.y2);if(d<44)dg+=.8*(1-d/44)}
      dg+=risk(q.x2,q.y2);if(FL.length&&!o.simple){let f=0,m=0;for(const c of FL)if(s.some(z=>ls.some(k=>K.segHit({x:c.x,y:c.y,r:c.cr||10},z.x1-z.dy*k,z.y1+z.dx*k,z.x2-z.dy*k,z.y2+z.dx*k,w))))c.p?m++:f++;n+=Math.min(3,f*.22)+m*.35}
      const v=n-dg*o.fear+(n?0:-.6)+Math.random()*.15;if(v>bs){bs=v;best=[a,l,n]}}
    if(!best)return null;
    if(!best[2]){                                             // 届かない: 近くへ寄るか待つ
      const dn=all.some(e=>Math.hypot(e.x-P.x,e.y-P.y)<(e.rect?Math.max(e.hw,e.hh):e.r)+46)||K.BL.some(b=>Math.hypot(b.x-P.x,b.y-P.y)<60);if(!dn){const e=E.reduce((a,b)=>Math.hypot(a.x-P.x,a.y-P.y)<Math.hypot(b.x-P.x,b.y-P.y)?a:b),d=Math.hypot(e.x-P.x,e.y-P.y);if(d>rg&&P.ch>=2)return[Math.atan2(e.y-P.y,e.x-P.x),rg*.7];return null}}
    return best}
  /* わざ: ゲージがたまったら、紙の多い所(いなければボス)を丸く囲む */
  const waza=()=>{
    if(o.nowz||!K.wzCan||!K.wzCan()||!(G.wz>=1)||G.phase!=='play'||P.st!=='idle')return false;const L=[...K.E.filter(e=>K.canCut(e)&&!(e.free&&!e.boss)),...(K.FL||[]).filter(f=>!f.dead)];if(!L.length)return false;
    let b=null,m=0;for(let i=0;i<Math.min(40,L.length);i++){const e=L[Math.floor(Math.random()*L.length)];let n=0;for(const q of L)if((q.x-e.x)**2+(q.y-e.y)**2<9000)n+=q.boss?3:1;if(n>m){m=n;b=e}}if(m<(o.simple?2:3))return false;
    K.wzGo();if(!K.WZ.on)return true;const R=o.simple?70:104;K.wzDown(b.x+R,b.y);for(let i=1;i<=26&&K.WZ.on;i++){const a=i/24*Math.PI*2;K.wzMove(b.x+Math.cos(a)*R,b.y+Math.sin(a)*R)}if(K.WZ.on)K.wzUp();return true};
  return function(dt){
    if(G.phase==='pick'){tp-=dt;if(tp<0){tp=.4;pick()}return}
    if(G.phase!=='play'||P.st!=='idle'){P.hold=false;P.aim=null;return}
    if(mode==='idle'&&waza())return;
    t-=dt;
    if(mode==='idle'){if(t<=0){const c=choose();if(!c){t=.12;return}mode='aim';P.hold=true;P.aim={dx:Math.cos(c[0]),dy:Math.sin(c[0]),len:c[1]};t=rr(...o.aim)}}
    else if(t<=0){const c=choose()||[0,0];P.hold=false;P.aim=null;mode='idle';t=rr(...o.react);if(c[1]&&P.ch>=1){const a=c[0]+g()*o.noise;K.fireDash(Math.cos(a),Math.sin(a),c[1]*(1+g()*.06))}}
  }};
window.BOTS={novice:{aim:[.35,.8],react:[.35,.7],noise:.11,fear:.3,simple:true,rand:true},average:{aim:[.28,.6],react:[.2,.42],noise:.06,look:16,fear:.6,rand:true},good:{aim:[.18,.38],react:[.1,.26],noise:.03,look:40,fear:1.1},pro:{aim:[.06,.12],react:[.03,.09],noise:.01,look:56,fear:2.2}};
window.simRun=function(name,{max=1500,bug='goma',seed,endless,mode='normal',give,touch}={}){
  const K=window.__kami,{G,P,META}=K;K.manual=true;K.noPaint=true;META.bug=bug;META.tips=new Proxy({},{get:()=>1});K.newRun({mode});if(touch!=null)G.touch=touch;if(give)Object.assign(G.tools,give);if(seed)G.seed=seed;const b=window.makeBot(window.BOTS[name]);let t=0,wt=0,wv=0;const waves=[],dt=1/60;
  for(;;){if(G.phase==='over'){if(endless&&P.st!=='dead'&&G.wave===12&&!G.endless){G.endless=true;K.openPick()}else break}if(t>max)break;if(G.wave!==wv){if(wv)waves.push([wv,+(t-wt).toFixed(1),G.st.hurt]);wv=G.wave;wt=t}b(dt);K.tick(dt);t+=dt}
  waves.push([wv,+(t-wt).toFixed(1),G.st.hurt]);
  return{w:G.wave,win:G.phase==='over'&&P.st!=='dead',score:G.score,t:Math.round(t),kills:G.st.kills,maxN:G.st.maxN,dash:G.st.dash,miss:G.st.miss,chain:G.st.maxChain,killer:G.killer,kami:G.kamiAt,tools:Object.entries(G.tools).map(a=>a.join('')).join(' '),waves,over:G.phase}
};
