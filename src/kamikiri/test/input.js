// 実際のマウス・タッチ操作と、画面の行き来を確かめる
const {SHOT}=require('./env');
const {open}=require('./lib.js');const fs=require('fs');
const init=()=>{try{if(!localStorage.getItem('kamikiri.meta'))localStorage.setItem('kamikiri.meta','{"tips":{"practice":1}}')}catch{}};
const ok=(n,v)=>console.log((v?'OK  ':'NG  ')+n);
(async()=>{
  { // --- マウス
    const {b,p,errs}=await open({viewport:{width:1280,height:720},init});
    const st=()=>p.evaluate(()=>{const K=__kami,{G,P,view}=K;return{phase:G.phase,wave:G.wave,go:G.go,x:P.x*view.s+view.ox,y:P.y*view.s+view.oy,hold:P.hold,aim:!!P.aim,ts:G.ts,ch:P.ch,st:P.st,dash:G.st?.dash,paused:G.paused}});
    const strip=await p.evaluate(()=>{const K=__kami,e=K.E.find(e=>e.btn==='new');return[e.x*K.view.s+K.view.ox,e.y*K.view.s+K.view.oy]});
    await p.mouse.move(...strip);await p.mouse.down();await p.waitForTimeout(250);let s=await st();ok('タイトル: 長押しでねらいが出る',s.hold&&s.aim);await p.screenshot({path:SHOT+'in_title_aim.png'});
    await p.mouse.up();await p.waitForTimeout(250);s=await st();ok('タイトル: 離すと切れて始まる',s.go);await p.screenshot({path:SHOT+'in_title_cut.png'});
    await p.waitForTimeout(1500);s=await st();ok('1枚目が始まる',s.phase==='play'&&s.wave===1);
    await p.waitForTimeout(1500);await p.mouse.move(s.x+200,s.y-60);await p.mouse.down();await p.waitForTimeout(300);s=await st();ok('遊んでいる間: ねらうと時間が遅くなる ts='+s.ts.toFixed(2),s.ts<.3&&s.aim);await p.screenshot({path:SHOT+'in_play_aim.png'});
    const bx=s.x;await p.mouse.up();await p.waitForTimeout(350);s=await st();ok('離すと移動する',s.x-bx>150&&s.dash===1);
    await p.mouse.click(s.x-220,s.y+40);await p.waitForTimeout(300);const s2=await st();ok('クリックだけでも移動する',s2.dash===2);
    await p.mouse.down();await p.waitForTimeout(80);await p.mouse.down({button:'right'});await p.waitForTimeout(50);s=await st();ok('右クリックで取り消し',!s.hold);await p.mouse.up({button:'right'});await p.mouse.up();
    await p.keyboard.press('p');await p.waitForTimeout(100);s=await st();ok('Pで一時停止',s.paused);await p.keyboard.press('p');await p.waitForTimeout(100);s=await st();ok('Pで再開',!s.paused);
    await p.click('#bPause');await p.click('#bSet2');await p.waitForTimeout(80);
    const slide=(k,v)=>p.evaluate(([k,v])=>{const e=document.querySelector(`#setList input[data-k=${k}]`);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[k,v]);
    const vol=()=>p.evaluate(()=>[__kami.A.se?.gain.value,__kami.A.mus?.gain.value].map(v=>+v.toFixed(3)));
    const v0=await vol();await slide('se',30);await slide('mus',0);const v1=await vol();ok('設定: 効果音と音楽の音量が変わる '+JSON.stringify([v0,v1]),v1[0]>0&&v1[0]<v0[0]*.5&&v1[1]===0&&v0[1]>0);
    await p.click('#setList button[data-k=line][data-v="1"]');await p.click('#setList button[data-k=blur][data-v="0"]');ok('設定: 選んだものが残る',await p.evaluate(()=>__kami.opt('line')===1&&__kami.opt('blur')===0&&JSON.parse(localStorage.getItem('kamikiri.meta')).set.se===30));await p.screenshot({path:SHOT+'in_set.png'});
    await p.click('#bSetX');await p.waitForTimeout(60);ok('設定: とじると、ひとやすみへもどる',await p.isVisible('#pause')&&(await st()).paused);
    await p.keyboard.press('Escape');await p.waitForTimeout(80);await p.keyboard.press('m');await p.waitForTimeout(60);const v2=await vol();await p.keyboard.press('m');await p.waitForTimeout(60);const v3=await vol();ok('Mで音が消えて、もう一度で元の音量 '+JSON.stringify([v2,v3]),v2[0]===0&&v3[0]===v1[0]);await p.click('#bPause');
    await p.click('#bQuit');await p.waitForTimeout(200);s=await st();ok('タイトルへ戻る',s.phase==='title');
    ok('1枚目でやめたときは「つづきから」を出さない',!await p.evaluate(()=>__kami.E.some(e=>e.btn==='save')));
    // 3枚目まで進めて保存→読みこみ
    await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});
    const a=await p.evaluate(()=>{const K=__kami;K.manual=true;K.newRun({});const bt=makeBot(BOTS.good);for(let i=0;i<60*300&&K.G.wave<3;i++){bt(1/60);K.tick(1/60);K.P.hp=3}return{score:K.G.score,tools:JSON.stringify(K.G.tools),kills:K.G.st.kills,wave:K.G.wave}});
    await p.reload();await p.waitForTimeout(600);ok('つづきからが出る',await p.evaluate(()=>__kami.E.some(e=>e.btn==='save')));await p.screenshot({path:SHOT+'in_title_save.png'});await p.addScriptTag({content:fs.readFileSync(__dirname+'/bot.js','utf8')});
    const c=await p.evaluate(()=>{const K=__kami;K.manual=true;const sv=K.store.get('save');K.newRun({save:sv});return{score:K.G.score,tools:JSON.stringify(K.G.tools),kills:K.G.st.kills,wave:K.G.wave}});ok('読みこみ直しても続きから '+JSON.stringify(c),JSON.stringify(a)===JSON.stringify(c));
    // 日替わりは同じ並び
    const d=await p.evaluate(()=>{const K=__kami;const f=()=>{K.newRun({daily:true});const t=Object.keys(K.G.tools).join(),q=JSON.stringify(K.G.dir.q);K.G.phase='clear';K.openPick();return[K.P.bug.id,t,q,K.hand.join()].join('|')};return[f(),f()]});ok('日替わりは毎回同じ内容',d[0]===d[1]);console.log('    ',d[0].slice(0,60));
    // クリア→おかわり→結果
    const e=await p.evaluate(async()=>{const K=__kami;K.newRun({});K.G.tools={carbon:3,kaeba:3,oogata:3,jougi:3,compass:3,shitajiki:3};K.startWave(12);const bt=makeBot(BOTS.good);for(let i=0;i<60*400&&K.G.phase!=='over';i++){bt(1/60);K.tick(1/60);K.P.hp=Math.max(K.P.hp,2)}const t1=K.META.total,w=K.G.phase;await new Promise(r=>setTimeout(r,1200));const more=!document.querySelector('#bMore').hidden;document.querySelector('#bMore').click();const ph=K.G.phase;K.choose(0);for(let i=0;i<60*8;i++){bt(1/60);K.tick(1/60);K.P.hp=2}const wv=K.G.wave;for(const[k,v]of Object.entries(K.G.tools))if(k==='tape')K.G.tools.tape=0;K.P.inv=0;K.P.grace=0;K.P.safe=0;K.P.sh=0;K.P.lam=0;K.P.hp=1;K.P.st='idle';K.hurt({type:'sq'});for(let i=0;i<60*4;i++)K.tick(1/60);return{w,more,ph,wv,over:K.G.phase,k:K.G.st.kills,dt:K.META.total-t1}});
    ok('クリア→おかわり→13枚目→結果 '+JSON.stringify(e),e.w==='over'&&e.more&&e.ph==='pick'&&e.wv===13&&e.over==='over');
    await p.waitForTimeout(1200);await p.click('#bCopy');await p.waitForTimeout(100);console.log('     コピー:',await p.textContent('#bCopy'));
    await p.evaluate(()=>{__kami.manual=false});await p.waitForTimeout(450);await p.click('#bAgain');await p.waitForTimeout(300);s=await st();ok('もういちど',s.phase==='play'&&s.wave===1);
    console.log('ERR',errs.filter(x=>typeof x==='string'));await b.close();
  }
  { // --- タッチ(さわった所へ・なぞった向きへ)
    const {b,c,p,errs}=await open({viewport:{width:390,height:780},deviceScaleFactor:2,hasTouch:true,isMobile:true,init});const cdp=await c.newCDPSession(p);
    const T=(t,pts)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts.map(([x,y,id=0])=>({x,y,id}))});
    const st=()=>p.evaluate(()=>{const K=__kami,{G,P,view}=K;return{phase:G.phase,go:G.go,wave:G.wave,x:P.x*view.s+view.ox,y:P.y*view.s+view.oy,hold:P.hold,aim:P.aim&&{...P.aim},dash:G.st?.dash,ts:G.ts,touch:G.touch,I:K.I&&K.I.id}});
    const tap=async(x,y)=>{await T('touchStart',[[x,y]]);await p.waitForTimeout(40);await T('touchEnd',[])};
    const strip=await p.evaluate(()=>{const K=__kami,e=K.E.find(e=>e.btn==='new');return[e.x*K.view.s+K.view.ox,e.y*K.view.s+K.view.oy]});
    await tap(...strip);await p.waitForTimeout(250);let s=await st();ok('タイトル: 札をタップすると始まる',s.go);await p.waitForTimeout(1700);
    await p.evaluate(()=>{const K=__kami;K.E.length=0;K.G.dir=null;K.P.safe=99});s=await st();ok('指の操作として始まる',s.touch&&s.wave===1);
    await tap(s.x+90,s.y-130);await p.waitForTimeout(260);let r=await st();ok(`タップした所へ飛ぶ (${Math.round(r.x-s.x)},${Math.round(r.y-s.y)})`,r.x>s.x+60&&r.y<s.y-90);
    await T('touchStart',[[r.x-60,r.y+140]]);await p.waitForTimeout(220);let q=await st();ok('押さえるだけで、すぐ線が出て時間が遅くなる ts='+q.ts.toFixed(2),q.aim&&q.aim.dy>.6&&q.ts<.25);
    for(let i=1;i<=8;i++){await T('touchMove',[[r.x-60-i*6,r.y+140-i*10]]);await p.waitForTimeout(16)}await p.waitForTimeout(80);q=await st();ok('指を動かすと線がついてくる',q.aim&&q.aim.dx<-.6);await p.screenshot({path:SHOT+'in_touch_play.png'});
    await T('touchStart',[[r.x-108,r.y+60,0],[r.x+60,r.y+90,1]]);await p.waitForTimeout(120);q=await st();ok('2本目の指でさわると、そちらへねらい直す',q.hold&&q.aim&&q.aim.dx>.3);
    await T('touchMove',[[r.x+60,r.y+90,1]]);await p.waitForTimeout(60);q=await st();ok('先の指を離しても、ねらいは続く',q.hold);
    await T('touchMove',[[r.x+3,r.y+3,1]]);await p.waitForTimeout(80);q=await st();const d0=q.dash;ok('虫の上へもどすと、ねらいが消える',!q.aim);await T('touchEnd',[]);await p.waitForTimeout(150);q=await st();ok('そこで離すと、とりやめ',q.dash===d0&&!q.hold);
    // 離す瞬間のずれ
    s=await st();await T('touchStart',[[s.x,s.y+150]]);await p.waitForTimeout(260);await T('touchMove',[[s.x+15,s.y+146]]);await p.waitForTimeout(10);await T('touchEnd',[]);await p.waitForTimeout(260);r=await st();ok('離す瞬間に指がずれても、ねらいは変わらない dx='+Math.round(r.x-s.x),Math.abs(r.x-s.x)<6);
    // なぞった向きへ
    await p.click('#bPause');await p.waitForTimeout(80);await p.click('#bSet2');await p.waitForTimeout(60);const t0=await p.evaluate(()=>__kami.META.ctl);await p.click('#setList button[data-k=ctl][data-v="1"]');const t1=await p.evaluate(()=>__kami.META.ctl);ok('操作を切りかえられる: '+t0+' → '+t1,t0==='abs'&&t1==='rel');await p.screenshot({path:SHOT+'in_set_sp.png'});await p.click('#bSetX');await p.click('#bGo');await p.waitForTimeout(80);
    s=await st();await T('touchStart',[[330,640]]);for(let i=1;i<=6;i++){await T('touchMove',[[330-i*6,640-i*7]]);await p.waitForTimeout(16)}await p.waitForTimeout(120);q=await st();ok('なぞった向きへ: 離れた所をなぞってもねらえる len='+Math.round(q.aim?.len),q.aim&&q.aim.dx<-.4&&q.aim.dy<-.4&&q.aim.len>180);await T('touchEnd',[]);await p.waitForTimeout(280);r=await st();ok('その向きへ動く',r.x<s.x-40||r.y<s.y-40);
    console.log('ERR',errs.filter(x=>typeof x==='string'));await b.close();
  }
  { // --- はじめての人の練習
    const {b,c,p,errs}=await open({viewport:{width:390,height:780},deviceScaleFactor:2,hasTouch:true,isMobile:true});const cdp=await c.newCDPSession(p);
    const T=(t,pts)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts.map(([x,y,id=0])=>({x,y,id}))});const tap=async(x,y)=>{await T('touchStart',[[x,y]]);await p.waitForTimeout(40);await T('touchEnd',[])};
    const at=(sel)=>p.evaluate(sel=>{const K=__kami,l=K.E.filter(e=>sel==='new'?e.btn==='new':!e.dead&&e.type==='sq');const e=l[l.length-1];return e&&[e.x*K.view.s+K.view.ox,e.y*K.view.s+K.view.oy,l.length]},sel);
    await tap(...await at('new'));await p.waitForTimeout(3300);let e=await at('sq');ok('練習が始まり、紙が1枚出る',e&&e[2]===1);await p.screenshot({path:SHOT+'in_prac1.png'});
    await tap(e[0],e[1]);await p.waitForTimeout(2400);e=await at('sq');ok('切ると、次に4枚ならぶ',e&&e[2]===4);
    await T('touchStart',[[e[0]-30,e[1]]]);await p.waitForTimeout(150);await T('touchMove',[[e[0],e[1]]]);await p.waitForTimeout(250);await p.screenshot({path:SHOT+'in_prac2.png'});const n=await p.evaluate(()=>__kami.P.seen);ok('4枚とも線に入る seen='+n,n===4);await T('touchEnd',[]);
    await p.waitForTimeout(4200);const s=await p.evaluate(()=>({w:__kami.G.wave,t:__kami.META.tips.practice,skip:document.querySelector('#skip').hidden,score:__kami.G.score}));ok('終わると1枚目が始まる '+JSON.stringify(s),s.w===1&&s.t===1&&s.skip);
    // 飛ばす
    await p.evaluate(()=>{const K=__kami;K.META.tips.practice=0;K.newRun({})});await p.waitForTimeout(300);await p.click('#skip');await p.waitForTimeout(200);ok('練習を飛ばせる',await p.evaluate(()=>__kami.G.wave===1));
    console.log('ERR',errs.filter(x=>typeof x==='string'));await b.close();
  }
})();
