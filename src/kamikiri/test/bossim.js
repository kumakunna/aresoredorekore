// ボスごとの手ごたえ: node bossim.js 回数 pc|sp 名前,名前 強さ,強さ  (そのボスまでに選べる数の文房具を、でたらめに持たせる)
const {open}=require('./lib.js');const fs=require('fs');
(async()=>{const n=+process.argv[2]||8,phone=process.argv[3]==='sp',bots=(process.argv[5]||'novice,average,good').split(',');
  const {b,p,errs}=await open({viewport:phone?{width:390,height:780}:{width:1280,height:720},hasTouch:phone,isMobile:phone});await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});
  const names=(process.argv[4]&&process.argv[4]!=='all'?process.argv[4].split(','):await p.evaluate(()=>[...__kami.RUSH,'printer'])),md=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
  for(const m of names){let o=m.padEnd(8);for(const k of bots){const rs=[];for(let i=0;i<n;i++)rs.push(await p.evaluate(([k,m,phone])=>{const K=__kami,{G,P,META}=K;K.manual=true;K.noPaint=true;META.tips=new Proxy({},{get:()=>1});const w=[...K.RUSH,'printer'].indexOf(m)+1;META.bug='goma';K.newRun({mode:'rush'});G.touch=phone;G.picks=1;
      const c=K.COMMON.filter(t=>!['happa','tape'].includes(t));for(let i=0;i<w+2;i++){const t=c[Math.floor(Math.random()*c.length)];G.tools[t]=Math.min(K.TOOLS[t].max,(G.tools[t]||0)+1)}document.querySelectorAll('.scr').forEach(s=>s.hidden=true);K.startWave(w);P.hp=P.hpMax;
      const bt=makeBot(BOTS[k]);let t=0,mx=0,fl=0;const dt=1/60;while(t<240&&G.wave===w&&!['clear','over','winning','pick'].includes(G.phase)){bt(dt);K.tick(dt);t+=dt;fl=Math.max(fl,K.FL.length)}
      return{win:G.phase!=='over'&&P.st!=='dead'&&t<240,t:G.st.time,hurt:G.st.hurt,max:G.st.maxN,fl,left:G.dir?.boss?.ratio?.(),ph:G.phase,b:G.dir?.boss?.s}},[k,m,phone]));
      const w=rs.filter(r=>r.win);o+=` | ${k} 勝${String(w.length).padStart(2)}/${n} ${w.length?md(w.map(r=>r.t)).toFixed(0).padStart(3)+'秒':'  - 秒'} 被弾${md(rs.map(r=>r.hurt))}${w.length<n?' 負けた時の残り'+Math.round(100*md(rs.filter(r=>!r.win).map(r=>r.left??0)))+'%':''}`;if(rs.some(r=>r.t>=230))o+=' !長い'+JSON.stringify(rs.filter(r=>r.t>=230).map(r=>[r.b,r.left]))}console.log(o)}
  console.log('ERR',errs.filter(x=>typeof x==='string'));await b.close()})();
