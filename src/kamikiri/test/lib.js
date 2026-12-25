// テスト用の共通部品
const fs=require('fs'),path=require('path');
const {chromium}=require('./env').pw;
const {CHROME,PAGE}=require('./env');
async function open(opts={}){
  const b=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required']});
  const c=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,locale:'ja-JP',timezoneId:'Asia/Tokyo',...opts});
  const p=await c.newPage();const errs=[];errs.push=function(m){const k=String(m).slice(0,400);if(this.length<12&&!this.includes(k))this[this.length]=k};
  p.on('pageerror',e=>errs.push('PAGEERROR '+e.message+'\n'+(e.stack||'').split('\n').slice(0,4).join('\n')));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+' '+m.text())});
  // NOFONT=1 … 書体が読めない時(止めている Wi-Fi・電波なし)の見た目で調べる
  if(process.env.NOFONT)await c.route('**/fonts/*.woff2',r=>r.abort());
  if(opts.init)await p.addInitScript(opts.init);
  await p.goto('file://'+path.resolve(opts.file||process.env.F||PAGE));
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  return{b,c,p,errs};
}
module.exports={open};
