// 下の帯の見え方
const {SHOT}=require('./env');
const {open}=require('./lib.js');(async()=>{const out=[];for(const [w,h,touch] of [[360,640,1],[412,915,1],[800,370,1],[1280,720,0]]){const {b,p,errs}=await open({viewport:{width:w,height:h},hasTouch:!!touch,isMobile:!!touch,deviceScaleFactor:touch?1.5:1});
await p.evaluate(()=>{const s=document.querySelector('#bShare'),r=document.querySelector('#bRank');s.hidden=false;if(r)r.hidden=false});await p.waitForTimeout(700);const f=SHOT+`nav_${w}.png`;await p.screenshot({path:f});out.push(f);
console.log(w+'x'+h,await p.evaluate(()=>[...document.querySelectorAll('.tk')].map(e=>{const r=e.getBoundingClientRect(),s=e.querySelector('span');return e.id+':'+Math.round(r.width)+'x'+Math.round(r.height)+(s.scrollWidth>s.clientWidth+1||s.getBoundingClientRect().width>r.width-4?'!はみ出し':'')}).join(' ')),errs.filter(x=>typeof x==='string'));await b.close()}})();
