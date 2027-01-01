// tests/deploy-quiet.js — 箱のゲームの中身だけの更新では、サーバーを動かし直さない（指示80 束2）
//   1・2 決まりそのもの   3・4 作り物のリポジトリで、本物の tools/deploy.sh を回す（npm と pm2 は、呼ばれた事を書くだけの作り物）
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const { createRunner, assert, assertEqual } = require('./harness');
const { quiet, boxIds } = require('../tools/deploy-quiet');
const ROOT = path.join(__dirname, '..');

(async () => {
  const r = createRunner('deploy-quiet：サーバーを止めない更新の見分け');

  await r.test('1 決まり：ゲームの中身・箱の表・写真・docs・tests だけなら止めない。1つでもほかの物があれば止める', async () => {
    const ids = boxIds(); assert(ids.indexOf('gakon') !== -1 && ids.length >= 3, '箱の表から id を読む：' + ids);
    const ok = ['public/gakon/index.html', 'public/ketachigai/js/game.js', 'public/kamikiri/sw.js', 'src/kamikiri/1.js', 'public/img/box/gakon.jpg', 'public/js/box-games.js', 'public/js/box-kit.js', 'public/js/box-acc.js', 'public/js/box-count.js', 'public/js/box-news.js', 'docs/あ.md', 'tests/x.js', 'CLAUDE.md'];
    ok.forEach((f) => assert(quiet([f], ids), '止めない：' + f)); assert(quiet(ok, ids), '全部いっしょでも');
    const ng = ['server.js', 'realtime.js', 'kamikiri-room.js', 'box-save.js', 'package.json', 'public/index.html', 'public/js/version.js', 'public/js/name-filter.js', 'public/js/ui-text.js', 'public/gakonx/a.js', 'public/gakon', 'tools/deploy.sh', '.env.example', 'public/img/box.jpg', 'x/docs/a', 'public/sound/a.mp3'];
    ng.forEach((f) => { assert(!quiet([f], ids), '止める：' + f); assert(!quiet(ok.concat(f), ids), 'まざっていても止める：' + f); });
    assert(!quiet([], ids), '変わった物が読めない時は、止める');
  });

  await r.test('2 見張り：サーバーが読む物は、止めない物に入っていない', async () => {
    const ids = boxIds(), used = new Set();
    const seen = new Set(), walk = (f) => {
      if (seen.has(f) || !fs.existsSync(f)) return; seen.add(f); used.add(path.relative(ROOT, f).split(path.sep).join('/'));
      const s = fs.readFileSync(f, 'utf8'), re = /require\(\s*'(\.{1,2}\/[^']+)'\s*\)/g; let m;
      while ((m = re.exec(s))) { const t = path.resolve(path.dirname(f), m[1]); walk(fs.existsSync(t) && fs.statSync(t).isFile() ? t : t + '.js'); }
    };
    walk(path.join(ROOT, 'server.js')); assert(used.size > 10 && used.has('realtime.js') && used.has('public/js/version.js'), 'サーバーが読む物をたどれている：' + used.size);
    used.forEach((f) => assert(!quiet([f], ids), 'サーバーが読むのに、止めない物に入っている：' + f));
  });

  const linux = process.platform === 'linux';
  /** 作り物の「GitHub」と「本番」。push(変える物) → deploy() で、本物の tools/deploy.sh を1回回す */
  function world() {
    const T = fs.mkdtempSync(path.join(os.tmpdir(), 'deployq-')), up = path.join(T, 'up'), app = path.join(T, 'app'), bin = path.join(T, 'bin'), LOG = path.join(T, 'called');
    const git = (cwd, ...a) => cp.execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const put = (f, s) => { const p = path.join(up, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
    fs.mkdirSync(up); fs.mkdirSync(bin); git(up, 'init', '-q', '-b', 'main');
    ['tools/deploy.sh', 'tools/deploy-quiet.js', 'public/js/box-games.js'].forEach((f) => put(f, fs.readFileSync(path.join(ROOT, f), 'utf8')));
    put('tools/backup-db.js', ''); put('server.js', '1'); put('public/gakon/index.html', '1'); put('.gitignore', '.cache/\n'); git(up, 'add', '-A'); git(up, 'commit', '-qm', '1');
    cp.execFileSync('git', ['clone', '-q', up, app]);
    const cmd = (n, body) => { fs.writeFileSync(path.join(bin, n), '#!/bin/bash\n' + body + '\n', { mode: 0o755 }); }; cmd('npm', `echo npm >> "${LOG}"; [ ! -e "${T}/npm-ng" ]`); cmd('pm2', `echo pm2 >> "${LOG}"; [ ! -e "${T}/pm2-ng" ]`);
    return {
      push(o) { Object.keys(o).forEach((f) => put(f, o[f])); git(up, 'add', '-A'); git(up, 'commit', '-qm', 'x'); },
      deploy() {
        fs.rmSync(LOG, { force: true });
        const x = cp.spawnSync('bash', [path.join(app, 'tools/deploy.sh')], { encoding: 'utf8', env: Object.assign({}, process.env, { PATH: bin + ':' + process.env.PATH, APP_DIR: app, LOCK: path.join(T, 'lock') }) });
        return { out: x.stdout + x.stderr, code: x.status, called: fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n').join('+') : '', same: git(app, 'rev-parse', 'HEAD') === git(up, 'rev-parse', 'HEAD') };
      },
      fail(n, on) { const p = path.join(T, n + '-ng'); if (on) fs.writeFileSync(p, ''); else fs.rmSync(p, { force: true }); },
      read: (f) => fs.readFileSync(path.join(app, f), 'utf8'), end() { fs.rmSync(T, { recursive: true, force: true }); }
    };
  }

  await r.test('3 作り物の本番：ゲームの中身だけなら、入れ替わるがサーバーは動き続ける。本体も変わったら動かし直す', async () => {
    if (!linux) { console.log('  （deploy.sh は本番と同じ Linux でだけ回す）'); return; }
    const w = world();
    try {
      let d = w.deploy(); assertEqual(d.called + '/' + d.code, '/0', '変更が無ければ何もしない');
      w.push({ 'public/gakon/index.html': '2' }); d = w.deploy(); assertEqual(d.called, 'npm+pm2', '入れてから最初の1回は、いつもどおり動かし直す（何が動いているか、まだ分からない）：' + d.out);
      w.push({ 'public/gakon/index.html': '3', 'docs/a.md': 'x' }); d = w.deploy(); assertEqual(d.called, '', 'ゲームの中身だけ：止めない：' + d.out); assert(d.same && w.read('public/gakon/index.html') === '3', '中身は新しい'); assert(/サーバーは止めない/.test(d.out), 'ログに残る');
      assertEqual(w.deploy().called, '', '次の回も何もしない');
      w.push({ 'server.js': '2', 'public/gakon/index.html': '4' }); d = w.deploy(); assertEqual(d.called, 'npm+pm2', '本体も変わった：動かし直す');
      w.push({ 'public/gakon/index.html': '5' }); assertEqual(w.deploy().called, '', 'また、ゲームだけ');
    } finally { w.end(); }
  });

  await r.test('4 前の回が途中で失敗していたら、つぎがゲームだけの更新でも動かし直す', async () => {
    if (!linux) { console.log('  （deploy.sh は本番と同じ Linux でだけ回す）'); return; }
    const w = world();
    try {
      w.push({ 'server.js': '2' }); w.deploy();
      w.push({ 'server.js': '3' }); w.fail('npm', true); let d = w.deploy(); assertEqual(d.called + '/' + d.code, 'npm/1', 'npm install に失敗：動かし直さない（今までどおり）'); w.fail('npm', false);
      w.push({ 'public/gakon/index.html': '9' }); d = w.deploy(); assertEqual(d.called, 'npm+pm2', '本体の更新がまだ動いていないので、動かし直す');
      w.push({ 'public/js/box-games.js': 'こわれた{{' }); assertEqual(w.deploy().called, 'npm+pm2', '表が読めない時も、動かし直す');
    } finally { w.end(); }
  });

  r.finish();
})();
