/* ---------- 15a2. ライバル ----------
   友だちがいない時の、ひとりの対戦相手(CPU)。決まりは、友だちとの「生き残り」と同じ: 体力4・3枚以上まとめて切ると紙が届く・打ち消し・大詰め・時間切れ。
   相手の虫は、こちらのマットにはいない。切る間かく・まとめ方・当たりやすさの数だけで動く。サーバーは使わないので、電波が無くても遊べる。
   勝つと、つぎのライバルが出てくる。勝った回数は META.ct の rv0〜rv4
   iv=切る間かく(秒) cs=1回に切る枚数 pr=届いた紙1枚で当たる割合 hz=1分に、ほかの紙に当たる回数 big=[ためる秒数, 枚数] sd=大詰めの1段ごとに、当たりやすくなる割合 */
const RVS=[
  {n:'ゆっくりケシ',bug:'keshi',c:10,d:'のんびり屋。めったに送ってこない',iv:[1.7,3],cs:[1,1,2,2,3,3,4],pr:.07,hz:2.8,sd:.5,a:'ふわぁ…。はじまるの?',w:'あれ? 勝っちゃった',l:'まけたぁ。ひるねしよ'},
  {n:'せっかちルリ',bug:'ruri',c:140,d:'少しずつ、休まず送ってくる',iv:[.75,1.3],cs:[1,2,3,3,3,4],pr:.06,hz:1.9,sd:.45,a:'はやく、はやく!',w:'おそい、おそい!',l:'もう1回! いますぐ!'},
  {n:'ためこみテナガ',bug:'tenaga',c:3000,d:'しばらく静か。ためて、一気に送ってくる',iv:[1.3,2.2],cs:[1,2,2],big:[13,14],pr:.05,hz:1.15,sd:.4,a:'ためて、ためて…',w:'一気に、とどいたかい',l:'ためすぎたか'},
  {n:'ひらりホタル',bug:'hotaru',c:4130,d:'なかなか当たらない。長い勝負になる',iv:[1.1,1.9],cs:[2,3,3,4,5],pr:.03,hz:.4,sd:.33,a:'当てられるかしら',w:'かすりもしないわね',l:'…見えていたのに'},
  {n:'名人シロスジ',bug:'shiro',c:102000,d:'速くて、まとめて、当たらない',iv:[.8,1.35],cs:[3,4,4,5,6,8,10],pr:.022,hz:.17,sd:.2,a:'机の主が、お相手しよう',w:'まだまだ、紙一重じゃな',l:'見事。机は、まかせたぞ'},
];
const RI={i:0,res:null}, rvWin=i=>ct('rv'+i), rvOpen=i=>!i||rvWin(i-1)>0||keyOn(), rvN=()=>RVS.filter((_,i)=>rvWin(i)).length, RVT={sudden:100,step:10,close:190};
/* 部屋のサーバーのかわり。画面(15)から見ると、つながった相手と同じに動く */
function rvRoom(rv){
  const H={},fire=(e,d)=>{for(const f of H[e]||[])f(d)},one=(id,name,bug,c)=>({id,name,bug,c,on:true,ready:false,playing:true,alive:true,rank:0,win:0,hp:4,wave:1,left:0,q:0,sent:0}),
    me=one('me',META.name||'あなた',myBug().id,lookN()),u=one('cpu',rv.n,rv.bug,rv.c),room={code:'cpu',phase:'play',kind:'duel',course:1,co:null,players:[me,u]},Q=[],ri=a=>a[floor(Math.random()*a.length)];
  let t=0,lv=0,nx=R(2,3),big=rv.big?.[0]||0,safe=0,rest=0,live=0,over=0,why='';const papers=w=>14+w*3;u.left=papers(1);
  const hurt=()=>{if(safe>0||!u.alive)return;safe=1.9;u.hp--;if(u.hp<1)out(u)};
  const out=p=>{if(!p.alive||over)return;p.alive=false;p.hp=0;p.rank=2;(p===me?u:me).rank=1;why='last';over=p===me?1.3:.05;fire('down',{id:p.id,name:p.name,rank:2})};      // たおれた所が見えてから、終わりにする
  const send=n=>{while(n&&Q.length){const q=Q[0],k=min(n,q.n);q.n-=k;n-=k;if(!q.n)Q.shift()}if(n){u.sent+=n;fire('in',{n,name:u.name})}};
  const cut=n=>{u.left=max(0,u.left-n);if(n>2)send(min(12,n-2));if(!u.left){u.wave++;u.left=papers(u.wave);rest=R(2.5,4.5)}};
  const tick=dt=>{
    if(over){if((over-=dt)<=0){over=1e9;room.phase='lobby';const l=[me,u].sort((a,b)=>a.rank-b.rank);fire('end',{why,list:l.map(p=>({id:p.id,name:p.name,rank:p.rank,sent:p.sent}))})}return}
    t+=dt;safe-=dt;for(const q of Q)q.t-=dt;
    while(Q.length&&Q[0].t<=0){const q=Q.shift();for(let i=0;i<q.n;i++)if(Math.random()<rv.pr*(1+lv*.12))hurt();if(over)return}
    if(rest>0)rest-=dt;else{
      if(rv.big&&(big-=dt)<=0){big=rv.big[0]*R(.85,1.15);cut(rv.big[1])}
      if((nx-=dt)<=0){nx=R(...rv.iv);cut(ri(rv.cs))}
      if(Math.random()<rv.hz/60*dt*(1+(u.wave-1)*.1+lv*rv.sd))hurt()}
    if(over)return;
    if(t>=RVT.close){why='time';const a=me.sent>=u.sent;me.rank=a?1:2;u.rank=a?2:1;over=.01;return}
    const L=t<RVT.sudden?0:1+floor((t-RVT.sudden)/RVT.step);if(L>lv){lv=L;u.hp=min(u.hp,max(1,4-floor(lv/2)));Q.push({n:min(16,2+lv*2),t:2.4});fire('sudden',{lv,ms:(RVT.close-t)*1000})}
    if(lv)VS.end=performance.now()+(RVT.close-t)*1000;      // ひとやすみで止まっている間は、時計も止まる
    if((live-=dt)<=0){live=.4;fire('live',[me,u].map(p=>[p.id,p.hp,p.wave,p.left,p.q]))}
  };
  return{room,tick,on(e,f){(H[e]=H[e]||[]).push(f);return this},listeners:e=>H[e]||[],close(){over=1e9},
    emit(e,d,cb){
      if(e==='cut'){if(!u.alive||over)return cb?.({ok:false,why:'phase'});Q.push({n:d.n,t:2.8});me.sent+=d.n;u.q=Q.reduce((a,q)=>a+q.n,0);return cb?.({ok:true,to:u.name})}
      if(e==='stat')Object.assign(me,{hp:d.hp,wave:d.wave,left:d.left,q:d.q});else if(e==='out')out(me);cb?.({ok:true})}};
}
function rvStart(i){
  const rv=RVS[i];if(!rv||!rvOpen(i))return;if(VS.code)vsLeave();VS.s?.close();RI.i=i;RI.res=null;G.go=true;$('#menu').hidden=true;
  const s=VS.s=VS.cpu=rvRoom(rv);vsHook(s);Object.assign(VS,{me:'me',key:'',code:'cpu',room:s.room,list:null,co:null});
  bugPicture($('#rvFc'),lookOf(rv.bug,rv.c));RI.pic=$('#rvFc').toDataURL();$('#rvFn').textContent=rv.n;$('#rvFs').textContent=`「${rv.a}」`;$('#rvF').hidden=false;vsCount(3000);
  clearTimeout(RI.t);RI.t=setTimeout(rvFight,3000);
}
function rvFight(){if(!VS.cpu||shown!=='#vsGo')return;$('#rvF').hidden=true;show(null);vsStart(floor(Math.random()*1e9))}
/* 決着がついた、その時に、勝った回数を残す(「勝ち!」が出ている間に閉じても、消えないように) */
function rvEnd(win){RI.win=win;RI.first=win&&!rvWin(RI.i);if(win){ctAdd('rv'+RI.i);saveMeta()}}
/* 決着のあと: ライバルの紙へもどる */
function rvBack(){
  const i=RI.i,{win,first}=RI;RI.res={i,win,first,sent:VS.list?.find(p=>p.id==='me')?.sent||0,why:VS.why};
  cntOut();vsQuit();rvDrop();G.phase='over';$('#hud').hidden=$('#bossbar').hidden=true;openRv(win&&RVS[i+1]?i+1:i);A.play('title');A.muffle(false);if(first)A.chime([0,4,7,9,12]);trCheck();
}
function rvDrop(){if(!VS.cpu)return;VS.cpu.close();VS.s=VS.cpu=null;VS.code=VS.me=VS.key='';VS.room=null;clearTimeout(RI.t);$('#rvF').hidden=true}
function openRv(i){
  RI.at=min(i??RVS.findIndex((_,k)=>rvOpen(k)&&!rvWin(k)),RVS.length-1);if(RI.at<0)RI.at=RVS.length-1;const r=RI.res,rv=r&&RVS[r.i];$('#rvR').hidden=!r;
  if(r){$('#rvR').innerHTML=`<canvas width="150" height="150"></canvas><div><b>${r.win?'勝ち!':'負け'}</b><p>${rv.n}「${r.win?rv.l:rv.w}」</p><small>${r.why==='time'?'時間切れ。送った枚数で決着・':''}送った紙 ${r.sent}枚${r.first&&RVS[r.i+1]?'・つぎのライバルが出てきた':r.first?'・全員に勝った!':''}</small></div>`;$('#rvR').classList.toggle('win',r.win);bugPicture($('#rvR canvas'),lookOf(rv.bug,rv.c))}
  $('#rvLd').hidden=!!r;rvList();show('#rival');
  if(!r){const e=$('#rival'),b=$('#rvL [aria-pressed=true]').getBoundingClientRect().bottom,k=$('#rival .rNext').getBoundingClientRect().top;if(b>k-8)e.scrollTop+=b-k+16}      // 小さい画面で、選んでいる相手が下のボタンにかくれないように
}
function rvList(){
  $('#rvL').innerHTML=RVS.map((q,i)=>{const o=rvOpen(i),n=rvWin(i);return`<li><button type="button" data-i="${i}" aria-pressed="${i===RI.at}"${o?'':' disabled'}><canvas width="120" height="120"></canvas><span><b>${o?q.n:'？？？'}</b><small>${o?q.d:`${RVS[i-1].n}に勝つと、出てくる`}</small></span><i>${n?`${n}勝`:''}</i></button></li>`}).join('');
  $('#rvL').querySelectorAll('button').forEach((b,i)=>{const q=RVS[i],c=b.firstChild;rvOpen(i)?bugPicture(c,lookOf(q.bug,q.c)):bugPicture(c,bugOf(q.bug),false);b.onclick=()=>{RI.at=i;A.unlock();A.snip(1);rvList()}});
  $('#rvGo').textContent=RI.res?.i===RI.at?'もう一度':'対戦する';
}
const closeRv=()=>{RI.res=null;G.phase==='over'?(toTitle(),openVs()):openVs()};
