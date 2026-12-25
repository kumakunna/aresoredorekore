// tests/fixes82.js — 指示82 の細かい直し（あれそれどれこれの1周は tests/aresore-lap.js）
//   1 ⚙ の設定の見出しは、どの世界（爆弾解除・クイズ王・オークション・すごろく…）で開いても、新しい見た目の書体
//   2 クイズ王をみんなの一覧に出した：写真・さがす言葉・ページの言葉が、いまの2本と合っている
//   3 クイズ王の称号：外した4つでしか取れない物は、まだ持っていない人に「取れる」と言わない（持っている人には残る）
//   4 同じ顔ぶれで続けた2つ目のゲームからも、記録が残る（前は、入れ物を作らずに始めていた）

const fs = require('fs'), path = require('path');
const H = require('./harness');
const { launch, sleep, waitFor, cssRules, activeScreen, createRunner, assert, assertEqual, assertNoErrors } = H;
const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');

/** 決まりの強さ（# の数・. [ ] : の数・要素の数）。:not() などの中身は、ここで見る決まりには出てこない */
function 強さ(sel) {
  const s = sel.replace(/::[a-z-]+/g, ' x ');
  return [(s.match(/#[\w-]+/g) || []).length, (s.match(/\.[\w-]+|\[[^\]]*\]|:[a-z-]+/g) || []).length, (s.match(/(^|[\s>+~])[a-z][\w-]*/g) || []).length];
}
const 勝つ = (a, b) => a.重 !== b.重 ? a.重 : (a.強[0] - b.強[0] || a.強[1] - b.強[1] || a.強[2] - b.強[2] || a.番 - b.番) > 0;

(async function main() {
  const r = createRunner('fixes82：指示82 の細かい直し');

  await r.test('1 ⚙ の見出し：どの世界で開いても、見出しと札の名前は新しい見た目の書体（ドット文字・明朝にならない）', async () => {
    const t = await launch({ atEntry: true });
    const css = HTML.slice(HTML.indexOf('<style>') + 7, HTML.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
    const 決まり = [];
    cssRules(css).forEach((x, i) => {
      const m = /(?:^|[;\s{])font-family\s*:\s*([^;}]+)/.exec(x.body); if (!m) return;
      x.sel.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => s && s[0] !== '@').forEach((s) => 決まり.push({ s, 値: m[1].replace(/!important/, '').trim(), 重: /!important/.test(m[1]), 強: 強さ(s), 番: i }));
    });
    assert(決まり.length > 200, '書体の決まりを読めている（' + 決まり.length + '）');
    const themes = Array.from(new Set(css.match(/\.theme-[a-z]+/g))).map((x) => x.slice(1));
    assert(themes.length >= 8, '世界を数えられている（' + themes.join(',') + '）');
    const app = t.doc.getElementById('app'), 箱 = t.doc.getElementById('settingsOverlay');
    const 的 = Array.from(箱.querySelectorAll('.sec-title,.tp-label'));
    assert(的.length >= 8, '⚙ の見出しがある（' + 的.length + '）');
    const 書体 = (e) => {
      let w = null;
      決まり.forEach((k) => { let hit = false; try { hit = e.matches(k.s); } catch (x) { return; } if (hit && (!w || 勝つ(k, w))) w = k; });
      return w;
    };
    const 悪い = [];
    let 競った = 0;
    [''].concat(themes).forEach((th) => {
      if (th) app.classList.add(th);
      的.forEach((e) => {
        const w = 書体(e);
        if (th && 決まり.some((k) => k.s.indexOf('.' + th) !== -1 && (() => { try { return e.matches(k.s); } catch (x) { return false; } })())) 競った++;
        if (!w || w.値 !== 'var(--v2-jp)') 悪い.push((th || '（世界なし）') + '：' + e.textContent.trim().slice(0, 8) + ' → ' + (w ? w.値 + ' ← ' + w.s : '決まり無し'));
      });
      if (th) app.classList.remove(th);
    });
    assert(競った > 0, '型(b)：世界の決まりが、本当に ⚙ の見出しにも当たろうとしている（' + 競った + '）');
    assertEqual(悪い.slice(0, 4).join(' ／ '), '', '⚙ の見出しの書体（全部で ' + 悪い.length + '）');
    t.win.close();
  });

  await r.test('2 クイズ王：みんなの一覧に出る（テスト中の印は無い）。言葉でさがせて、写真があり、ページの言葉が2本に合っている', async () => {
    const t = await launch({ fakeSocket: true });
    t.win.shelfShowProbe.showAll(false); t.win.authProbe(null); await sleep(t.win, 40);
    assert(t.win.homeProbe().ready.indexOf('quizou') !== -1, 'ログインしていない人の一覧にも出る');
    const 札 = t.doc.querySelector('#scr-v2-pick [data-home-id="quizou"]');
    assert(札, '一覧に札がある');
    assert(!札.querySelector('[data-home-testing]') && !/テスト中/.test(札.textContent), '「テスト中」の印が無い');
    札.click(); await sleep(t.win, 120);
    const ページ = t.doc.querySelector('#scr-v2-pick').textContent;
    assert(/みんなで早答え/.test(ページ) && /数字ちかい方/.test(ページ), '中の2本の名前が出る');
    assert(!/4つの遊び方/.test(ページ), '前の4つのことを書かない');
    const c = /\{ id:'quizou'[\s\S]*?\},\n/.exec(HTML)[0];
    ['yomi', 'added', 'words'].forEach((k) => assert(new RegExp(k + ":'[^']+'").test(c), k + ' がある（箱の中の検索と、新しい順）'));
    assert(fs.existsSync(path.join(ROOT, 'public/img/box/quiz.jpg')), '写真がある（theme の名前の jpg）');
    assertNoErrors(t.errors, 'クイズ王の札'); t.win.close();
  });

  await r.test('3 クイズ王の称号：取れるのは、いまの2本で取れる物だけ。前に取った人の物は残る。前の4つを戻す日のために、条件はそのまま', async () => {
    const L = require('../public/js/titles');
    const 全部 = [];
    L.PART_KEYS.forEach((k) => L.partsOf(k).forEach((p) => { if (p.cassette === 'quizou') 全部.push(p); }));
    const 取れる = 全部.filter((p) => L.shownTo(p, {}));
    assertEqual(取れる.map((p) => p.label).sort().join('・'), ['挑戦者の証', 'クイズ王の証', 'こそ', '物知り'].sort().join('・'), 'いま取れる物');
    // 取れる物は、いまの2本が数える物（遊んだ回数・1位）だけで本当に取れる
    const s = { quizou: { plays: 50, wins: 50 } }, 値 = (c, k) => (s[c] && s[c][k]) || 0;
    取れる.forEach((p) => assert(p.need(値), p.label + ' は、遊んだ回数か1位の回数で取れる'));
    全部.filter((p) => !L.shownTo(p, {})).forEach((p) => {
      assert(!p.need(値), p.label + ' は、いまの2本では取れない（印の付けまちがいではない）');
      assert(L.shownTo(p, { [p.id]: true }), p.label + ' は、持っている人には出る');
    });
  });

  await r.test('5 あれそれどれこれの称号：説明する人がいない遊び方（一言ヒント）でしか数えない「巧み」は、取れると言わない', async () => {
    const L = require('../public/js/titles');
    const 巧み = L.partsOf('first').find((p) => p.id === 'first-takumi');
    assert(巧み && !L.shownTo(巧み, {}) && L.shownTo(巧み, { 'first-takumi': true }), '持っている人にだけ出る');
    // 型(b)：本当に取れない道か——数えるのは一言ヒントの時だけで、その時は説明する人を決めない
    assert(/function noteOneHint\(answererId\)\{\s*if\(!isHintDescribe\(\)\) return;/.test(HTML), '数えるのは一言ヒントの時だけ');
    assert(/return isOptionGame\(\) && !isAIDescribe\(\);/.test(HTML), '一言ヒントの時は、説明する人を決めない');
  });

  await r.test('4 同じ顔ぶれで、つぎのゲームへ進んでも、記録が残る（入れ物を新しく作る）', async () => {
    const t = await launch();
    const 送った = [], 元 = t.win.fetch;
    t.win.fetch = function (u, o) { if (o && o.method && /\/api\/matches/.test(String(u))) 送った.push(o.method + ' ' + String(u).replace(/^.*\/api/, '')); return 元.apply(this, arguments); };
    const stop = H.autoDialog(t.win, t.doc, (d) => !/入力しなおしますか/.test(d.node.textContent));   // メンバーは「このまま続ける」
    await H.openCassette(t.win, t.doc, 'bakudan');
    await H.waitScreen(t.win, t.doc, 'scr-setup', 4000);
    await H.fillPlayerForm(t.win, t.doc, ['あき', 'びび', 'ちか']);
    assertEqual(送った.join(' '), 'POST /matches', '1つ目のゲームの入れ物');
    t.win.goToProbe('scr-next');
    await H.chooseNext(t.win, t.doc, 'shelf');
    await H.waitScreen(t.win, t.doc, 'scr-v2-pick', 5000);
    assert(/PATCH \/matches\/\d+\/finish$/.test(送った[1] || ''), '一覧へもどる時に、前の試合を閉じる（' + 送った.join(' ／ ') + '）');
    await H.openCassette(t.win, t.doc, 'aresoredorekore');
    await H.waitScreen(t.win, t.doc, 'scr-mode', 6000);
    await sleep(t.win, 60);
    assertEqual(送った.slice(2).join(' ／ '), 'POST /matches', '2つ目のゲームの入れ物を、1つだけ作る');
    stop(); assertNoErrors(t.errors, '同じ顔ぶれ'); t.win.close();
  });

  r.finish();
})();
