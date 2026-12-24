// 敵がマットの外に居続けないか。種類ごとに、手の届かない場所に続けて居た最長の秒数を調べる
const {open}=require('./lib.js');
(async()=>{
  const {b,p,errs}=await open({viewport:{width:+process.argv[3]||1280,height:+process.argv[4]||720},file:process.argv[2]});
  console.log(await p.evaluate(()=>{const K=__kami,{G,P}=K;K.manual=true;K.noPaint=true;K.META.tips=new Proxy({},{get:()=>1});const out={};
    const kinds=['sq','plane','frog','balloon','shuriken','yakko','kabuto','boat','tsuru','dan'].concat(K.MODES?['semi','kitsune']:[]);
    for(const wave of[6,20])for(const tool of[{},{bunchin:2,hochi:2,nori:1}])for(const k of kinds){K.newRun({});G.endless=true;Object.assign(G.tools,tool);K.startWave(wave);for(let i=0;i<100;i++)K.tick(1/60);K.E.length=0;const dir=G.dir;G.dir=null;
      for(let i=0;i<12;i++)K.spawn(k,60+Math.random()*(K.W-120),60+Math.random()*(K.H-120),{hp:999});
      const t=new Map();let mx=0,nan=0,stuck=0,worst='';for(let i=0;i<60*70;i++){P.hp=9;P.safe=9;P.ch=5;if(i%50===0)K.fireDash(Math.random()*2-1,Math.random()*2-1,60+Math.random()*200);K.tick(1/60);G.phase='play';
        for(const e of K.E){if(e.dead)continue;e.hp=999;if(!(Number.isFinite(e.x)&&Number.isFinite(e.y))){nan++;continue}const out=e.x<-8||e.y<-8||e.x>K.W+8||e.y>K.H+8,v=out?(t.get(e)||0)+1/60:0;t.set(e,v);if(v>mx){mx=v;worst=e.s+' '+Math.round(e.x)+','+Math.round(e.y)}if(e.mark){e.__m=(e.__m||0)+1/60;stuck=Math.max(stuck,e.__m)}else e.__m=0}}
      const key=k+(tool.bunchin?'+道具':'')+'@'+wave;if(mx>.5||nan||stuck>1.2)out[key]=mx.toFixed(1)+'s '+worst+(nan?' NaN':'')+(stuck>1.2?' mark'+stuck.toFixed(1):'')}
    return out}));
  console.log('ERR',errs.filter(x=>typeof x==='string'));await b.close();
})();
