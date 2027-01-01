#!/usr/bin/env node
/**
 * カミキリの部品（このフォルダの *.html と *.js）を順につないで、遊ぶ画面 public/kamikiri/index.html を作る。
 *
 *   node src/kamikiri/build.js                 … public/kamikiri/index.html を作り直す
 *   node src/kamikiri/build.js --check         … 作り直した物と同じかだけを見る（ちがえば終了コード1）
 *   node src/kamikiri/build.js --out <ファイル> … ほかの所に書く（手元で試す時）
 *
 * 直す時は、部品を直してから、これを走らせる。index.html を直に直さない（つぎに作り直した時に消える）。
 * 部品はつなぐだけで、縮めたり書きかえたりしない。順番に意味がある（後ろの部品が、前の部品の物を使う）。
 */
const fs = require('fs');
const path = require('path');

const PARTS = ['01_page.html', '02_core.js', '022_sound.js', '03_shapes.js', '035_shapes2.js', '04_cut.js', '05_enemy.js', '055_boss2.js', '056_ura.js', '057_waza.js',
  '06_flow.js', '058_kami.js', '059_week.js', '065_set.js', '0665_wear.js', '066_box.js', '067_stat.js', '0675_goal.js', '07_draw.js', '08_input.js', '085_race.js', '09_vs.js', '0925_cpu.js', '093_coop.js', '095_web.js', '0955_acc.js', '096_rank.js', '10_boot.js'];
const DESC = 'カミキリムシを飛ばして、折り紙の敵をまとめて切る。長押しでねらって、離すと一直線。ひまつぶしに遊べる、無料のブラウザゲーム。';
const OUT = path.join(__dirname, '..', '..', 'public', 'kamikiri', 'index.html');

/** よく使う書体2つの先読み・ホーム画面に入れるための説明書・リンクを送った時の絵 */
const head = (site) => `<meta name="description" content="${DESC}">
<meta name="theme-color" content="#17695a">
<link rel="preload" href="fonts/dela.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/zen-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-title" content="カミキリ">
<meta property="og:type" content="website">
<meta property="og:title" content="カミキリ">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${site}">
<meta property="og:image" content="${site}og.jpg">
<meta name="twitter:card" content="summary_large_image">
<script src="/js/box-phrase.js"></script>
<script src="/js/box-count.js" data-game="kamikiri" data-save="kamikiri.meta"></script>
<script src="/js/box-news.js" data-game="kamikiri" data-save="kamikiri.meta"></script>
`;

/** 1か所だけにある字を置きかえる。無い時・2つある時は、気づけるように止める */
function swap(s, from, to) {
  if (s.split(from).length !== 2) throw new Error('部品の形が変わっている: ' + from.slice(0, 60));
  return s.replace(from, () => to);
}

function build() {
  let s = PARTS.map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('');
  const site = (/const VS_SITE='([^']*)'/.exec(s) || [])[1];
  if (!site) throw new Error('VS_SITE（置き場所の住所）が無い');
  s = swap(s, (/<meta name="claude:search"[^>]*>\n/.exec(s) || ['(claude:search)'])[0], '');
  s = swap(s, '<title>カミキリ</title>\n', '<title>カミキリ</title>\n' + head(site));
  return swap(s, '  <claude-share></claude-share>\n', '');
}

module.exports = { PARTS, OUT, build };

if (require.main === module) {
  const a = process.argv.slice(2), t = build(), i = a.indexOf('--out'), f = i >= 0 ? path.resolve(a[i + 1]) : OUT;
  if (a.includes('--check')) {
    const same = fs.existsSync(f) && fs.readFileSync(f, 'utf8') === t;
    console.log(same ? '同じ' : 'ちがう。node src/kamikiri/build.js で作り直す');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(f, t);
  console.log(`${Buffer.byteLength(t).toLocaleString()} バイト  ${f}`);
}
