/* ---------- 15b2. アカウント ----------
   「あつまれ」のアカウント(ユーザー名とパスワード)で、PC とスマホの記録を同じにする。ログインしなくても、今まで通り遊べる。
   登録・ログイン・ログアウトは、あつまれのサーバーの物をそのまま使う(あつまれでログインしていれば、ここでもログインしている)。
   記録を合わせるのは 15b の cloud */
const ACC={u:null,mk:false,busy:false,from:''};
const accFace='<svg viewBox="0 0 64 64" width="18" height="18" aria-hidden="true"><path d="M8 60c0-14 10-22 24-22s24 8 24 22z" fill="#d2371c"/><path d="M32 38c14 0 24 8 24 22H32z" fill="#a82713"/><circle cx="32" cy="21" r="15" fill="#ffd9a8"/><path d="M32 6a15 15 0 0 1 0 30z" fill="#f2bd84"/></svg>';
function accSee(u){
  const k=q=>q?q.id+'/'+q.name:'';if(k(u)===k(ACC.u)&&$('#bAcc').dataset.on)return;const who=ACC.u?.id;ACC.u=u||null;if(who!==u?.id)vsAgain();const b=$('#bAcc');b.dataset.on='1';b.innerHTML=accFace+`<span>${u?esc(u.name):'ログイン'}</span>`;b.setAttribute('aria-label',u?`アカウント(${u.name})`:'ログイン');if(shown==='#acc')accDraw();
}
/* 鍵: このサイトの管理をする人か、あつまれのサーバーに聞く。だれがその人かは、サーバーだけが知っている(名前は、ここにも書かない)。
   聞けた時だけ書きかえるので、電波が無い時は、前に聞いた答えのまま */
async function keyAsk(u){
  try{const r=await fetch('/api/auth/me',{credentials:'same-origin'});if(!r.ok)return;const o=await r.json();if(o.id!==u.id||META.acc?.u!==u.id)return;ACC.asked=u.id;const was=!!META.acc.all;if(was===!!o.tester)return;
    if(o.tester)META.acc.all=1;else delete META.acc.all;saveMeta();freshen();if(keyOn())setTimeout(()=>{if(keyOn()&&!G.run)toast('このアカウントは、虫・着がえ・モードが全部ひらいている(設定で切れる)',5)},max(0,toastT)*1000+300)}catch{}      // 先に出ている知らせ(記録を合わせた、など)が消えてから
}
const accAgo=()=>{const s=(Date.now()-cloud.done)/1000;return!cloud.done?'':s<60?'たったいま':s<3600?`${floor(s/60)}分前`:`${floor(s/3600)}時間前`};
function accDraw(msg){
  const u=ACC.u,lost=!u&&META.acc;$('#accIn').hidden=$('#bAccOut').hidden=!u;$('#accF').hidden=$('#accGo').hidden=!!u;accOutAsk(false);$('#accSm').textContent=msg||'';$('#accSm').hidden=!msg;
  if(u){$('#accN').textContent=u.name;accSt();return}
  $('#accLd').textContent=lost?'ログインが切れている。もう一度ログインすると、また同じ記録になる。':'ログインすると、PC とスマホで同じ記録になる。友だちと遊ぶ時の部屋も作れる。しなくても、遊べるし、部屋にも入れる。';accMode(ACC.mk);
}
/* いまのようすの1行 */
const accSt=()=>{$('#accSt').textContent=!cloud.ok?'いまは、つながっていない。つながった時に、アカウントに入れる':cloud.dirty||cloud.busy?'この端末の記録を、アカウントに入れている…':`この端末の記録は、アカウントに入っている${cloud.done?`(${accAgo()})`:''}`};
function accMode(mk){
  ACC.mk=mk;const f=$('#accF');for(const b of $('#accSeg').children)b.setAttribute('aria-pressed',(b.dataset.m==='1')===mk);f.elements.p.autocomplete=mk?'new-password':'current-password';$('#accGo').textContent=mk?'アカウントを作る':'ログイン';
  $('#accNt').textContent=mk?'パスワードは6文字から。忘れると入れなくなるので、メモしておこう。':'「あつまれ、あれこれ」と同じアカウント。もう持っていれば、それで入れる。';$('#accC').hidden=!mk||!ACC.code;$('#accEr').textContent='';
}
function openAcc(from){ACC.from=from||'';ACC.busy=false;$('#accF').reset();accEye(false);accDraw();show('#acc');$('#acc').scrollTop=0;if(!touchy&&!ACC.u)$('#accF').elements.u.focus();if(ACC.u&&!G.run)cloud.pull().then(ok=>{if(!ok)cloud.ok=false;if(shown==='#acc')accDraw();return ok&&cloud.push()}).then(()=>{if(shown==='#acc'&&ACC.u)accSt()})}
const closeAcc=()=>{const f=ACC.from;ACC.from='';if(f==='#set')openSet();else if(f==='#vs')openVs($('#vsCode').value);else toTitle()};
const accEye=on=>{const p=$('#accF').elements.p;p.type=on?'text':'password';$('#accEye').textContent=on?'かくす':'見せる';$('#accEye').setAttribute('aria-pressed',on)};
/* あつまれのサーバーに、ログイン・登録・ログアウトを頼む。断られた時の文は、サーバーの物をそのまま出す */
async function auth(k,d){const r=await fetch('/api/auth/'+k,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d||{}),credentials:'same-origin'});const o=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error('auth'),{st:r.status,say:o.error});return o}
async function accGo(){
  if(ACC.busy)return;const f=$('#accF').elements,er=$('#accEr'),u=f.u.value.trim(),p=f.p.value,mk=ACC.mk;er.textContent='';
  if(!u||!p){er.textContent=!u?'ユーザー名を入れてね':'パスワードを入れてね';(u?f.p:f.u).focus();return}if(mk&&p.length<6){er.textContent='パスワードは、6文字以上にしてね';f.p.focus();return}
  ACC.busy=true;$('#accGo').disabled=true;$('#accGo').textContent='つないでいる…';
  try{
    await auth(mk?'register':'login',{username:u,password:p,...(mk&&f.c.value.trim()?{code:f.c.value.trim()}:{})});f.p.value='';document.activeElement?.blur?.();
    for(let i=0;i<40&&cloud.busy;i++)await new Promise(r=>setTimeout(r,100));      // 預けている途中なら、終わるのを待つ
    const ok=await cloud.pull();A.chime([2,4,7,9]);const say=ok?cloud.msg||'ログインした':'ログインした。記録は、つながった時に合わせる',vs=ACC.from==='#vs'&&shown==='#acc';if(vs){closeAcc();toast(say,4)}else if(shown==='#acc')accDraw(say);if(ok){await cloud.push();if(shown==='#acc')accDraw(say);rkFlush()}      // 部屋を作りに来た人は、そのまま「友だちと遊ぶ」へもどす
  }catch(e){
    er.textContent=e.say||(e.st===429?'何度もまちがえたので、少し待ってからもう一度':e.st?'いまは入れない。少し待ってからもう一度':'つながらない。電波のよい所でもう一度');if(mk&&e.st===403){ACC.code=true;$('#accC').hidden=false}
    const s=$('#accF');s.classList.remove('no');void s.offsetWidth;s.classList.add('no');
  }finally{ACC.busy=false;$('#accGo').disabled=false;$('#accGo').textContent=ACC.mk?'アカウントを作る':'ログイン'}
}
/* ログアウト: 記録をアカウントに入れ終わってから、この端末の分を片づける(次の人の記録と、まざらないように) */
const accOutAsk=on=>{ACC.ask=on;const b=$('#bAccOut');b.textContent=on?'本当にログアウトする':'ログアウト';b.classList.toggle('hot',on)};
async function accOut(){
  if(ACC.busy||!ACC.u)return;if(!ACC.ask){accOutAsk(true);accDrawAsk();return}ACC.busy=true;$('#bAccOut').disabled=true;
  try{
    cloud.dirty=true;cloud.last='';for(let i=0;i<40&&cloud.busy;i++)await new Promise(r=>setTimeout(r,100));await cloud.push();if(cloud.dirty)throw new Error('late');
    await auth('logout');cloud.mute++;blank(false);cloud.mute--;clearTimeout(cloud.t);Object.assign(cloud,{at:0,last:'',dirty:false,done:0});accSee(null);accDraw('ログアウトした。記録は、アカウントに残っている');
  }catch{accOutAsk(false);$('#accSm').textContent='つながらないので、いまはログアウトできない。電波のよい所でもう一度';$('#accSm').hidden=false}
  ACC.busy=false;$('#bAccOut').disabled=false;
}
const accDrawAsk=()=>{$('#accSm').textContent='この端末からは、記録が消える(アカウントには残る。また入れば、もどる)。「あつまれ、あれこれ」からも、ログアウトする。';$('#accSm').hidden=false};
if(WEB){
  $('#bAcc').hidden=false;accSee(META.acc?.n?{id:META.acc.u,name:META.acc.n}:null);$('#accF').addEventListener('submit',e=>{e.preventDefault();A.unlock();accGo()});$('#accEye').addEventListener('click',()=>accEye($('#accF').elements.p.type==='password'));
  $('#accSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b){A.unlock();A.snip(1);accMode(b.dataset.m==='1')}});
}
