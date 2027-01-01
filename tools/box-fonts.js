#!/usr/bin/env node
// tools/box-fonts.js — 箱のゲームの書体を、使っている字だけにして、そのゲームのフォルダに置く（指示80）
//
//   node tools/box-fonts.js gakon     … public/gakon/fonts/ を作り直す（元の書体は google/fonts から .cache/fonts/ へ取る）
//   node tools/box-fonts.js --check   … 作り直さずに、字が足りているかだけ見る（tests/box-games.js も同じ物を使う）
//
// なぜ：Google Fonts を止めている Wi-Fi や、ホーム画面から電波なしで開いた時も、同じ字で出るように。
// **ゲームに新しい字を足したら、作り直す。** 人が打つ名前など、ここに無い字は、端末の書体で出る（字は欠けない）。
// 書体は SIL Open Font License。写しを OFL.txt に置く（OFL の決まり）。足す時は、下の表に1行。
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public'), SRC = path.join(ROOT, '.cache', 'fonts'), G = 'https://github.com/google/fonts/raw/main/ofl/';
const GAMES = {
  gakon: [
    { family: 'M PLUS Rounded 1c', weight: 500, out: 'rounded-500', url: G + 'mplusrounded1c/MPLUSRounded1c-Medium.ttf', by: 'Copyright 2016 The Rounded M+ Project Authors.' },
    { family: 'M PLUS Rounded 1c', weight: 800, out: 'rounded-800', url: G + 'mplusrounded1c/MPLUSRounded1c-ExtraBold.ttf' },
    { family: 'Dela Gothic One', weight: 400, out: 'dela', url: G + 'delagothicone/DelaGothicOne-Regular.ttf', by: 'Copyright 2020 The Dela Gothic Project Authors (https://github.com/syakuzen/DelaGothic)' },
    { family: 'DotGothic16', weight: 400, out: 'dot', url: G + 'dotgothic16/DotGothic16-Regular.ttf', by: 'Copyright 2020 The DotGothic16 Project Authors (https://github.com/fontworks-fonts/DotGothic16/)' }
  ],
  kamikiri: [
    { family: 'Dela Gothic One', weight: 400, out: 'dela', url: G + 'delagothicone/DelaGothicOne-Regular.ttf', by: 'Copyright 2020 The Dela Gothic Project Authors (https://github.com/syakuzen/DelaGothic)' },
    { family: 'Zen Kaku Gothic New', weight: 500, out: 'zen-500', url: G + 'zenkakugothicnew/ZenKakuGothicNew-Medium.ttf', by: 'Copyright 2022 The Zen Kaku Gothic Project Authors (https://github.com/googlefonts/zen-kakugothic)' },
    { family: 'Zen Kaku Gothic New', weight: 700, out: 'zen-700', url: G + 'zenkakugothicnew/ZenKakuGothicNew-Bold.ttf' },
    { family: 'Zen Kaku Gothic New', weight: 900, out: 'zen-900', url: G + 'zenkakugothicnew/ZenKakuGothicNew-Black.ttf' },
    { family: 'Yusei Magic', weight: 400, out: 'yusei', url: G + 'yuseimagic/YuseiMagic-Regular.ttf', by: 'Copyright 2020 The Yusei Magic Project Authors (https://github.com/tanukifont/YuseiMagic)' }
  ],
  tsundenai: [      // only：その書体に入れる字を、これだけにする（駒の字だけに使う筆の字）
    { family: 'Kaisei Tokumin', weight: 800, out: 'tokumin-800', url: G + 'kaiseitokumin/KaiseiTokumin-ExtraBold.ttf', by: 'Copyright 2020 The Kaisei Project Authors (https://github.com/Font-Kai/Kaisei)' },
    { family: 'Shippori Antique B1', weight: 400, out: 'antique', url: G + 'shipporiantiqueb1/ShipporiAntiqueB1-Regular.ttf', by: 'Copyright 2020 The Shippori Antique Project Authors (https://github.com/fontdasu/ShipporiAntique)' },
    { family: 'Yuji Boku', weight: 400, out: 'boku', only: 'いだでとなまん全反圭太奔定敵杏桂歩獅玉王竜角詰象豹跡金銀陣飛香馬駒鯨鳳麒', url: G + 'yujiboku/YujiBoku-Regular.ttf', by: 'Copyright 2021 The Yuji Project Authors (https://github.com/Kinutafontfactory/Yuji)' }
  ]
};
const read = (f) => fs.readFileSync(f, 'utf8');
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === 'fonts' ? [] : files(path.join(d, e.name))) : /\.(html|js|css)$/.test(e.name) ? [path.join(d, e.name)] : []);
/** そのゲームに書いてある字。かな・英数・よく使う記号は、いつも入れる */
function chars(id) {
  const s = new Set();
  for (let c = 0x21; c < 0x7f; c++) s.add(String.fromCharCode(c));
  for (let c = 0x3041; c <= 0x3096; c++) { s.add(String.fromCharCode(c)); s.add(String.fromCharCode(c + 0x60)); }
  for (const c of '、。・「」『』（）！？ー〜～…×＋−％：／０１２３４５６７８９★☆○●▲▼♪') s.add(c);
  for (const f of files(path.join(PUB, id)).concat(path.join(PUB, 'js/box-kit.js'))) for (const c of read(f)) if (c.codePointAt(0) > 0x20 && !/\s/.test(c)) s.add(c);
  return s;
}
/** 書体に入れていない字（空なら足りている）。fonts/ の無いゲームは、空 */
function missing(id) { const p = path.join(PUB, id, 'fonts/chars.txt'); if (!fs.existsSync(p)) return []; const have = new Set(read(p)); return Array.from(chars(id)).filter((c) => !have.has(c)); }
module.exports = { GAMES, missing };

async function make(id) {
  const subset = require('subset-font'), out = path.join(PUB, id, 'fonts'), s = Array.from(chars(id)).sort().join('');
  fs.mkdirSync(SRC, { recursive: true }); fs.mkdirSync(out, { recursive: true });
  let css = '/* tools/box-fonts.js が作る（手で直さない）。使っている字だけの書体。ここに無い字は、端末の書体で出る。SIL Open Font License：OFL.txt */\n', kb = 0;
  for (const f of GAMES[id]) {
    const src = path.join(SRC, path.basename(f.url));
    if (!fs.existsSync(src)) { const r = await fetch(f.url); if (!r.ok) throw new Error(r.status + ' ' + f.url); fs.writeFileSync(src, Buffer.from(await r.arrayBuffer())); }
    const b = await subset(fs.readFileSync(src), f.only || s, { targetFormat: 'woff2' }); fs.writeFileSync(path.join(out, f.out + '.woff2'), b); kb += b.length / 1024;
    css += `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-display:swap;src:url(${f.out}.woff2) format("woff2")}\n`;
  }
  fs.writeFileSync(path.join(out, 'fonts.css'), css); fs.writeFileSync(path.join(out, 'chars.txt'), s);
  const r = await fetch(G + 'dotgothic16/OFL.txt'), ofl = (await r.text()).replace(/\r\n/g, '\n'), at = ofl.indexOf('This Font Software is licensed'); if (!r.ok || at < 0) throw new Error('OFL.txt');
  fs.writeFileSync(path.join(out, 'OFL.txt'), GAMES[id].filter((f) => f.by).map((f) => f.family + '\n' + f.by).join('\n\n') + '\n\n' + ofl.slice(at));
  console.log(id + '：' + s.length + '字・' + GAMES[id].length + 'つ・ぜんぶで ' + Math.round(kb) + 'KB');
}
if (require.main === module) (async () => {
  const a = process.argv.slice(2);
  if (a[0] === '--check') { let ng = 0; for (const id of Object.keys(GAMES)) { const m = missing(id); console.log(id + '：' + (m.length ? '足りない ' + m.join('') : '足りている')); ng += m.length; } process.exit(ng ? 1 : 0); }
  for (const id of a.length ? a : Object.keys(GAMES)) { if (!GAMES[id]) throw new Error('表に無い：' + id); await make(id); }
})().catch((e) => { console.error('❌ ' + e.message); process.exit(1); });
