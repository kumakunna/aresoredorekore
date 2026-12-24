// テスト用の共通部品
const fs=require('fs'),path=require('path');
const {chromium}=require('./env').pw;
const {FD,css,CHROME,PAGE}=require('./env');
async function open(opts={}){
  const b=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required']});
  const c=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,locale:'ja-JP',timezoneId:'Asia/Tokyo',...opts});
  const p=await c.newPage();const errs=[];errs.push=function(m){const k=String(m).slice(0,400);if(this.length<12&&!this.includes(k))this[this.length]=k};
  p.on('pageerror',e=>errs.push('PAGEERROR '+e.message+'\n'+(e.stack||'').split('\n').slice(0,4).join('\n')));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+' '+m.text())});
  await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:css}));
  await p.route('https://fonts.gstatic.com/**',r=>{const f=path.join(FD,new URL(r.request().url()).pathname);fs.existsSync(f)?r.fulfill({status:200,body:fs.readFileSync(f),headers:{'access-control-allow-origin':'*','content-type':'font/woff2'}}):r.abort()});
  if(opts.init)await p.addInitScript(opts.init);
  await p.goto('file://'+path.resolve(opts.file||process.env.F||PAGE));
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
  return{b,c,p,errs};
}
module.exports={open};
