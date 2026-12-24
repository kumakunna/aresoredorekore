// マウスを乗せて回すだけ(押さない)でも、裏へ行けるか。普通に動かしただけでは行かないか
const {open}=require('./lib.js');(async()=>{const {b,p,errs}=await open({});await p.waitForTimeout(800);const g=()=>p.evaluate(()=>{const K=__kami,v=K.view;return[K.P.x*v.s+v.ox,K.P.y*v.s+v.oy,K.G.scene,!!K.G.vort,Object.keys(K.A.sm).length]});let[x,y]=await g();
for(let i=0;i<240;i++){await p.mouse.move(200+Math.random()*880,120+Math.random()*480);await p.waitForTimeout(12)}let s=await g();console.log('でたらめに動かす:',s[2],s[3]);
let n=0;for(let i=0;i<2200;i++){const a=i/16*Math.PI*2;await p.mouse.move(x+Math.cos(a)*120,y+Math.sin(a)*120);await p.waitForTimeout(16);if(i%16===0){s=await g();if(s[3]||s[2]==='ura'){n=i/16;break}}}console.log('乗せて回す:',s[2],s[3],n,'周');
await p.mouse.down();await p.mouse.up();await p.waitForTimeout(1500);console.log('作りおきの音',(await g())[4],'ERR',errs.filter(x=>typeof x==='string'));await b.close()})();
