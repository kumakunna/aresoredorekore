// tests/dress.js — まだ前の作りの画面を、新しい見た目に着せ直す（指示81）の約束
//
// 中身（id・文・押した時の動き）は変えていない。変えたのは、印（.dr・.is-dress・.v2-w-◯◯）と CSS の1節だけ。
// 見るのは4つ：一覧と本物の画面が合う／入ると付き、出ると必ず外れる／色が1つの元から来ている／ほかの画面に漏れない
'use strict';
const fs = require('fs'), path = require('path');
const { createRunner, assert, assertEqual, launch } = require('./harness');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');

const 一覧 = (HTML.match(/var DRESS = \[([\s\S]*?)\], DRESS_TV = \[([^\]]*)\]/) || []);
const 名前 = (s) => (String(s || '').replace(/\/\/.*$/gm, '').match(/'([^']+)'/g) || []).map((x) => x.slice(1, -1));
const DRESS = 名前(一覧[1]), TV = 名前(一覧[2]);
const 頭 = HTML.indexOf('指示81：まだ前の作りの画面を'), 節 = HTML.slice(HTML.lastIndexOf('/*', 頭), HTML.indexOf('</style>', 頭));
const 規則 = [];   // [選択子, 中身]
節.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^{}]*)\}/g, (m, a, b) => { 規則.push([a.trim(), b]); return ''; });

// 着せ直していない、前の作りの画面。**ここに無い名前が出たら、着せ直すか、わけを書いて足す**
const まだ = {
  '指示79 の束3 で、新しい作りになる': ['scr-rt-rules'],
  'TV は画面でなく世界で決める（DRESS_TV）': ['scr-rt-big'],
  '前の入口・棚・部屋。どこからも開けない（home-screens の門7）': ['scr-door', 'scr-entry', 'scr-shelf', 'scr-cassette', 'scr-catalog', 'scr-play-way', 'scr-room-open', 'scr-rt-lobby', 'scr-rt-room'],
  '一覧に出していないゲーム・クイズ王の古い形': [/^scr-(rt-)?(auction|au|quiz|rc|sugo|sugoroku|ft|sh)(-|$)/, /^scr-set-(auction|quiz|rcard|falsetrue|shinka|sugoroku)$/, /^scr-tourney-/, 'scr-bomb-prep'],
};
const わけがある = (id) => Object.keys(まだ).some((k) => まだ[k].some((x) => (x.test ? x.test(id) : x === id)));

const 色 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
const 明るさ = (h) => { const c = 色(h); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const 比 = (a, b) => { const x = 明るさ(a), y = 明るさ(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const 値 = (body, k) => (new RegExp('(?:^|;)\\s*' + k + ':\\s*([^;]+)').exec(body) || [])[1];
/** 選択子の並びの中に sel がそのままある規則の、変数の値 */
const 変数 = (sel, k) => { let v; HTML.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^{}]*)\}/g, (m, a, b) => { if (a.split(',').some((x) => x.trim() === sel)) { const n = 値(b, k); if (n) v = n.trim(); } return ''; }); return v; };

(async () => {
  const r = createRunner('dress：前の作りの画面を新しい見た目に着せ直す（指示81）');

  await r.test('1 一覧の画面と板は全部あって、印が付いている。新しい作りの画面は入っていない。前の作りの画面は、着せ直したか、わけがある', async () => {
    const { win, doc } = await launch({});
    assert(DRESS.length >= 30, '一覧を読めている（実際:' + DRESS.length + '）');   // 型(b)
    DRESS.forEach((id) => { const e = doc.getElementById(id); assert(e, id + ' がある'); assert(e.classList.contains('dr'), id + ' に .dr'); assert(!e.classList.contains('v2'), id + ' は新しい作り（.v2）なので、一覧に要らない'); });
    assertEqual([...doc.querySelectorAll('.dr')].map((e) => e.id).filter((id) => DRESS.indexOf(id) === -1).join('・'), '', '一覧に無いのに .dr が付いている');
    const 残り = [...doc.querySelectorAll('#app > .screen, .screen')].filter((e) => !e.classList.contains('v2') && !e.classList.contains('dr')).map((e) => e.id);
    assert(残り.length > 10, '前の作りの画面を数えられている（実際:' + 残り.length + '）');
    assertEqual(残り.filter((id) => !わけがある(id)).join('・'), '', '前の見た目のままで、わけも書いていない画面');
    win.close();
  });

  await r.test('2 着せ直す画面に入ると #app に .is-dress と世界の色が1つ付く。新しい画面へ出ると、1つも残らない', async () => {
    const { win, doc } = await launch({}), app = doc.getElementById('app'), 世界 = () => [...app.classList].filter((c) => /^v2-w-/.test(c));
    DRESS.filter((id) => /^scr-/.test(id)).forEach((id) => {
      try { win.goToScreen(id); } catch (e) { /* 試合の中身が無いと描けない画面（人狼の手渡しなど）。印は、描く前に付く */ }
      assertEqual(doc.querySelector('.screen.active').id, id, id + ' に移った（型(b)）');
      assert(app.classList.contains('is-dress'), id + '：.is-dress'); assertEqual(世界().length, 1, id + '：世界の色は1つだけ（' + 世界().join('・') + '）'); assert(!app.classList.contains('is-dress-tv'), id + '：TV の印は付かない');
      win.goToScreen('scr-v2-home'); assert(!app.classList.contains('is-dress'), id + ' から出たのに .is-dress が残っている'); assertEqual(世界().join('・'), '', id + ' から出たのに、世界の色が残っている');
    });
    assertEqual(TV.join('・'), 'wolf・bomb', 'TV で着せ直す世界');
    win.goToScreen('scr-rt-big'); doc.getElementById('scr-rt-big').dataset.big = 'wait'; assert(!app.classList.contains('is-dress'), 'TV は、遊んでいる間（data-big="play"）だけ');
    win.close();
  });

  await r.test('3 色の元は1つ：body の地（柱のまわり）は .v2-w-◯◯ と同じ値。夜と朝も、#app と body で同じ値', async () => {
    ['aresore', 'wolf', 'bomb'].forEach((w) => ['--wt', '--wb'].forEach((k) => { const a = 変数('.v2-w-' + w, k); assert(a, w + ' の ' + k + ' を読めた（型(b)）'); assertEqual(変数('body:has(#app.is-dress.v2-w-' + w + ')', k), a, w + ' の ' + k); }));
    const 地 = 規則.filter((x) => x[0] === 'body:has(#app.is-dress)').map((x) => x[1]).join(''); ['--wt', '--wb'].forEach((k) => assert(地.indexOf('var(' + k + ',' + 変数('.v2-w-wait', k) + ')') !== -1, 'ほかの世界の時は、待合の色（' + k + '）'));
    ['night', 'day'].forEach((p) => ['--wt', '--wb'].forEach((k) => { const a = 変数('#app.is-dress.phase-' + p, k); assert(a, p + ' の ' + k); assertEqual(変数('body:has(#app.is-dress.phase-' + p + ')', k), a, p + ' の ' + k); }));
  });

  await r.test('4 読める：夜と朝の地の上で、字は 7:1、薄い字は 4.5:1 より上（ほかの世界は design-tokens が見る）', async () => {
    const 夜 = ['--wi', '--ws'].map((k) => 変数('.v2-w-wolf', k)), 朝 = ['--wi', '--ws'].map((k) => 変数('#app.is-dress.phase-day', k));
    [['night', 夜], ['day', 朝]].forEach(([p, 字]) => ['--wt', '--wb'].forEach((k) => { const 地 = 変数('#app.is-dress.phase-' + p, k); 字.forEach((c, i) => assert(比(c, 地) >= (i ? 4.5 : 7), p + '：' + c + ' on ' + 地 + ' = ' + 比(c, 地).toFixed(2))); }));
  });

  await r.test('5 漏れない：この節の規則は、着せ直す画面・重なる板・画面いっぱいの知らせだけを指す', async () => {
    assert(規則.length > 300, '規則を読めている（実際:' + 規則.length + '）');   // 型(b)
    const よい = /^(#app\.is-dress|#app \.dr(\.dr)?|#app \.(screen|overlay)\.dr\.dr|#uiLayerRoot \.(ui-layer|ui-dim)|body:has\(#app\.is-dress|:root\.fs-large (#app \.dr\.dr|#uiLayerRoot)|#app \.night-fx \.fx-word|\.fx-(banner|cel|fin|countdown)|\.pause-(card|title|who|body))/;
    const 外 = (list) => { const o = []; list.forEach(([s]) => { s.replace(/\([^()]*\)/g, (m) => m.replace(/,/g, '，')).split(',').forEach((x) => { x = x.trim(); if (x && !/^@/.test(x) && !/^(from|to|[\d.]+%)$/.test(x) && !よい.test(x)) o.push(x); }); }); return o; };
    assertEqual(外(規則.map(([s, b]) => [s.replace(/^@media[^{]*/, ''), b])).join('\n       '), '', '箱の外を指している');
    assertEqual(外([['.btn,#app .dr.dr .btn', '']]).join('・'), '.btn', '外を指す規則を混ぜると、それだけを言う（落とし穴10）');
  });

  await r.test('6 ボタンの字に、矢印の印（← ▶ ⏭）を残していない（新しい画面のボタンと同じ。もどるは左上の丸の絵が持つ）', async () => {
    const { win, doc } = await launch({}); const b = [...doc.querySelectorAll('.dr button')].filter((e) => !e.classList.contains('pause-btn'));
    assert(b.length > 40, 'ボタンを数えられている（実際:' + b.length + '）');
    assertEqual(b.filter((e) => /[←▶⏭]/.test(e.textContent)).map((e) => (e.id || e.className) + '「' + e.textContent.trim() + '」').join('・'), '', '矢印の字が残っている');
    assert(/function pauseMark\(b, running\)\{[^}]*dataset\.now/.test(HTML), '一時停止の印は pauseMark が付ける（CSS が data-now で絵を出し分ける）'); assertEqual((HTML.match(/(?:this|\))\.textContent = '(⏸|▶)'/g) || []).length, 0, 'pauseMark を通らずに ⏸／▶ を書いている所');
    win.close();
  });
  r.finish();
})();
