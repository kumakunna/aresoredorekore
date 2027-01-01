// tools/deploy-quiet.js — この更新で、サーバーを動かし直さなくてよいか（指示80 束2）
//
//   node tools/deploy-quiet.js <いま動いているコミット> <新しいコミット>   → 動かし直さなくてよい時だけ、終了コード 0
//
// 動かし直すと、遊んでいる部屋が全部消える。だから、サーバーが読まない物（そのままブラウザに渡すだけの物と、本番で使わない物）だけの更新なら、動かし直さない。
// **分からない時は、いつも 1（動かし直す）。** 版を上げるかどうか（tests/version.js）も、同じ決まりを使う。
'use strict';
const cp = require('child_process'), path = require('path');
const ROOT = path.join(__dirname, '..');

/** files（変わったファイルの道）が全部、動かし直さなくてよい物か。ids は箱のゲームの id */
function quiet(files, ids) {
  return files.length > 0 && files.every((f) => /^(docs|tests|src)\//.test(f) || /^[^/]+\.md$/.test(f) || f.startsWith('public/img/box/') ||
    f === 'public/js/box-games.js' || f === 'public/js/box-kit.js' || f === 'public/js/box-acc.js' || f === 'public/js/box-count.js' || f === 'public/js/box-news.js' || ids.some((id) => /^[a-z][a-z0-9]*$/.test(id) && f.startsWith('public/' + id + '/')));
}
/** 箱のゲームの id。表が読めなければ、投げる */
const boxIds = () => require(path.join(ROOT, 'public/js/box-games.js')).GAMES.map((g) => g.id);

module.exports = { quiet, boxIds };

if (require.main === module) {
  try {
    const [from, to] = process.argv.slice(2);
    if (!/^[0-9a-f]{7,40}$/.test(from || '') || !/^[0-9a-f]{7,40}$/.test(to || '')) process.exit(1);
    const files = cp.execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', from, to], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
    process.exit(quiet(files, boxIds()) ? 0 : 1);
  } catch (e) { process.exit(1); }
}
