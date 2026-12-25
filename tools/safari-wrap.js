#!/usr/bin/env node
// tools/safari-wrap.js — iPhone（Safari）の部品で、見本データのスマホの画面を全部開いて、言葉の途中で折れている字をさがす（12/25）
//
//   node tools/safari-wrap.js [--w 390,375] [--only pick] [--browser chrome] [--out .cache/safari-wrap]
//
// **なぜ**：ふだんの検査と写真は全部 Chrome。Safari は改行の決まりがちがい、iPhone だけ「ぴった／りで止める」と折れていたのに、だれも気づかなかった。
// Safari の部品（WebKit）は、いつもは入れていない。使う時だけ：npm i --no-save playwright-core && npx playwright-core install webkit
// **iOS の版でも、折り方がちがう**：iOS 26 までは「（」のすぐ後ろと「3,000」の途中で折る。27 では折らない。両方で見る——iOS 26 の形は playwright-core@1.63.0（WebKit 26.6）、27 は 1.64.0 から
// 書いてある数は「途中で折れた所」。画面を足した時・文を変えた時に回す。元の折れ方の決まりは public/js/v2-kit.js の breaks
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
let pw; try { pw = require('playwright-core'); } catch (e) { console.log('playwright-core がありません。npm i --no-save playwright-core && npx playwright-core install webkit'); process.exit(2); }
const { 配り手 } = require('./v2-lab/open'), { SCENES } = require('./v2-lab/scenes');
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const WS = String(arg('w', '390,375')).split(',').map(Number), ONLY = arg('only', ''), CH = arg('browser', '') === 'chrome', OUT = arg('out', ''), PORT = +arg('port', 3971);
/** 画面の中で動く：見えている字を1字ずつ測って、行が変わった所が、文節の切れ目でも記号の所でもなければ拾う */
const さがす = `(function(){ var out=[], root=document.body, w=document.createTreeWalker(root,4), n, seen={}, P=window.BudouxJa.parse, SEP=/[、。，．・（）「」『』【】\\s！？…〜～：；／=＝×]/;
  while(n=w.nextNode()){ var t=n.nodeValue; if(!/[ぁ-んァ-ヶ一-龠]/.test(t)) continue; var e=n.parentElement; if(!e.getBoundingClientRect().width||getComputedStyle(e).visibility==='hidden') continue;
    var last=null, cut=[]; for(var i=0;i<t.length;i++){ var r=document.createRange(); r.setStart(n,i); r.setEnd(n,i+1); var b=r.getClientRects()[0]; if(!b||!b.width) continue; if(last!==null&&b.top-last>b.height*0.5) cut.push(i); last=b.top; }
    if(!cut.length) continue; var ok={}, k=0; P(t).forEach(function(x){ k+=x.length; ok[k]=1; });
    cut.forEach(function(i){ var 悪い=/[（「『【(]/.test(t[i-1])||(/[\\d,.]/.test(t[i-1])&&/[\\d,.]/.test(t[i])); if(!悪い&&(ok[i]||SEP.test(t[i-1])||/[（「『【]/.test(t[i]))) return; var s=t.slice(Math.max(0,i-9),i)+'／'+t.slice(i,i+7); if(!seen[s]){ seen[s]=1; out.push(s); } }); } return out; })()`;
(async () => {
  const srv = await 配り手(PORT), b = await (CH ? pw.chromium.launch({ channel: 'chrome' }) : pw.webkit.launch()), list = Object.values(SCENES).filter((s) => s.kind === 'phone' && s.id.indexOf(ONLY) === 0); let n = 0;
  if (OUT) fs.mkdirSync(path.resolve(ROOT, OUT), { recursive: true });
  for (const w of WS) {
    const c = await b.newContext({ locale: 'ja-JP', viewport: { width: w, height: w >= 390 ? 844 : 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage(); await c.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());   // 外の書体は使わない（つながりにくい時に待たされる）
    for (const s of list) {
      await p.goto('http://127.0.0.1:' + PORT + '/v2lab?' + new URLSearchParams({ scene: s.id, fx: 'skip' })); await p.waitForFunction('window.V2Lab && (window.V2Lab.ready || window.V2Lab.error)'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);   // 書体が入ったあと、組み直すまで待つ（短いと、組み直す前の折れ方を数える）
     
      const x = await p.evaluate(さがす); n += x.length; x.forEach((v) => console.log(w + ' ' + s.id + '：' + v)); if (OUT) await p.screenshot({ path: path.resolve(ROOT, OUT, s.id + '_' + w + '.png') });
    }
    await c.close();
  }
  console.log((CH ? 'Chrome' : 'Safari') + '：' + list.length + '場面 × ' + WS.join('・') + ' ／ 途中で折れた所 ' + n); await b.close(); srv.close(); process.exit(0);
})().catch((e) => { console.error('❌ ' + e.message); process.exit(1); });
