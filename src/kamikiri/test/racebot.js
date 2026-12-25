// レースを走る自動プレイヤー。tas=着いたコマで、つぎを飛ぶ(人が出せる、いちばん速い所のめやす。くまくんの 5.60秒は、これと同じくらい)
(()=>{const K=window.__kami,{G,P}=K;
let best=0,stuck=0;const LV={novice:{aim:[.45,.9],react:[.25,.55],noise:.1,look:9,skill:.35},average:{aim:[.3,.55],react:[.12,.3],noise:.05,look:19,skill:.75},good:{aim:[.18,.34],react:[.05,.13],noise:.02,look:41,skill:1},expert:{aim:[.03,.05],react:[.08,.12],noise:.01,look:41,skill:1},fast:{aim:[.08,.18],react:[.1,.18],noise:.03,look:33,skill:1},tas:{aim:[0,0],react:[0,0],noise:0,look:41,skill:1,now:1}},rr=(a,b)=>a+Math.random()*(b-a);
    window.raceBot=k=>{const o=LV[k];let t=.3,md=0;const wide=()=>K.W>K.H;return dt=>{const RC=K.RC;if(!RC||RC.st!=='go'||P.st!=='idle'){return}if(RC.pd>best+30||RC.pd<best-500){best=RC.pd;stuck=0}t-=dt;if(t>0)return;if(P.stun>0||P.ch<1){t=.04;return}
      if(!md&&!o.now){md=1;P.hold=true;t=rr(...o.aim);return}md=0;P.hold=false;t=rr(...o.react);const f=wide()?0:-Math.PI/2,rg=K.stat.range();let bs=-1e9,b=null;
      for(let i=0;i<o.look;i++)for(const l of[.7,1]){const a=f+(i/(o.look-1)-.5)*(stuck>5?6.2:2.4),s=K.buildPath(P.x,P.y,Math.cos(a),Math.sin(a),rg*l);if(!s.length)continue;const q=s[s.length-1];let h=0,g=0,bad=0;for(const e of K.E)if(K.canCut(e)&&s.some(z=>K.segHit(e,z.x1,z.y1,z.x2,z.y2,K.stat.blade()))){h++}else if(e.harm&&Math.hypot(e.x-q.x2,e.y-q.y2)<60)bad+=1;
        for(const w of RC.lv){const[x,y]=K.rx(w.d,w.u);if(w.k==='nori'&&Math.hypot(q.x2-x,q.y2-y)<w.r+8)bad+=1.6;if(w.k==='cut'&&!w.used){const A=f+w.a,d=Math.abs((y-P.y)*Math.cos(a)-(x-P.x)*Math.sin(a));if(Math.abs(a-A)<.35&&d<26)g+=1.5}}
        const go=wide()?q.x2-P.x:P.y-q.y2,ch=P.ch;const v=(stuck>5?Math.random()*1.5+go/rg*.6:go/rg*2.2)+Math.min(3,h)*.35*o.skill+(h?.8*o.skill*(ch<2.2?2:1):0)+g*o.skill-bad*o.skill*1.3+Math.random()*(1.3-o.skill);if(v>bs){bs=v;b=[a,rg*l]}}
      stuck++;if(b){const a=b[0]+(Math.random()+Math.random()-1)*o.noise*2;K.fireDash(Math.cos(a),Math.sin(a),b[1])}}};
})();
