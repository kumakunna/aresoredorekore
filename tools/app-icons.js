#!/usr/bin/env node
// tools/app-icons.js — あつまれをアプリにした時の絵を作る（v3.1）
//
//   CHROME=/usr/bin/google-chrome node tools/app-icons.js
//
// 元は docs/ロゴ/アイコン.svg（くまくんのロゴ）。public/img/app/ に置く。**ロゴを変えたら、これで作り直す。**
//   icon-192.png・icon-512.png … ふつうの絵　icon-mask-512.png … Android が丸や四角に切りぬく絵（まん中の8割に収める）
//   icon-180.png … iPhone　icon-48.png … ブラウザの札（タブ）
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = (() => { try { return require('playwright-core'); } catch (e) { return require('playwright'); } })();
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'public', 'img', 'app'), svg = fs.readFileSync(path.join(ROOT, 'docs', 'ロゴ', 'アイコン.svg'), 'utf8').replace(/<metadata>[\s\S]*?<\/metadata>/, '');
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  for (const [name, size, part] of [['icon-512', 512, 1.08], ['icon-192', 192, 1.08], ['icon-180', 180, 1.02], ['icon-48', 48, 1.14], ['icon-mask-512', 512, 0.76]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    // ロゴは、絵の枠のまん中から少しずれている（左5%・右11%・上11%・下9%）ので、まん中に寄せる
    await p.setContent('<style>*{margin:0}body{background:#fff;display:grid;place-items:center;height:100vh;overflow:hidden}svg{display:block;width:' + part * 100 + 'vw;height:' + part * 100 + 'vw;transform:translate(2.6%,-.9%)}</style>' + svg);
    await p.screenshot({ path: path.join(OUT, name + '.png') }); await p.close();
  }
  await b.close(); console.log(fs.readdirSync(OUT).map((f) => f + ' ' + Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + 'KB').join('・'));
})().catch((e) => { console.error('❌ ' + e.message); process.exit(1); });
