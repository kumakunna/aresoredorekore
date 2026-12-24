// 曲の大きさと割れを比べる(耳では聞けないので、波の形で見る)。 node songs.js
const {open}=require('./lib.js');(async()=>{const {b,p,errs}=await open();
const L=await p.evaluate(()=>Object.keys(__kami.A.songs||__kami.SONGS||{}));console.log('曲',L.join(' '));
for(const[name,hot]of(L.length?L:['title','play','play2','play3','boss','race']).flatMap(n=>/^play/.test(n)?[[n,0],[n,40]]:[[n,0]])){const r=await p.evaluate(async([name,hot])=>{const K=__kami,A=K.A,sr=44100,sec=18,off=new OfflineAudioContext(1,sr*sec,sr);let now=0;const px=new Proxy(off,{get(t,k){if(k==='currentTime')return now;if(k==='state')return'running';const v=t[k];return typeof v==='function'?v.bind(t):v}});
  K.manual=true;K.META.set={mus:70,se:80};A.c=px;A.song=null;A.build();K.G.run=true;K.G.phase='play';K.G.chain=hot;A.play(name);for(now=0;now<sec;now+=1/60)A.tick();
  const d=(await off.startRendering()).getChannelData(0);let pk=0,s=0,n=0,hi=0,x1=0;for(let i=sr*2;i<d.length;i++){const v=d[i];pk=Math.max(pk,Math.abs(v));s+=v*v;n++;const h=v-x1;x1=v;hi+=h*h}return{pk:+pk.toFixed(2),rms:+(10*Math.log10(s/n+1e-9)).toFixed(1),br:+(10*Math.log10(hi/s)).toFixed(1)}},[name,hot]);console.log(name.padEnd(8),hot?'つなぎ40':'        ','いちばん大きい所',r.pk,' 平均',r.rms,'dB  明るさ',r.br)}
const e=errs.filter(x=>typeof x==='string');if(e.length)console.log(e);await b.close()})();
