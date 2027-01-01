// tests/box-games.js — 箱の表と、さがし方（指示80）。画面は見ない（画面は tests/box-screens.js）
'use strict';
const fs = require('fs'), path = require('path');
const { createRunner, assert, assertEqual, cssRules, spacings } = require('./harness');
const B = require('../public/js/box-games.js'), { GAMES: SAVE } = require('../box-save');
const { missing } = require('../tools/box-fonts');
const PUB = path.join(__dirname, '..', 'public');
const names = (r) => r.list.map((g) => g.name);

(async () => {
  const r = createRunner('箱の表と、さがし方');

  await r.test('1 表の1行ずつ：形がそろっていて、中身のフォルダと絵がある', async () => {
    assert(B.GAMES.length >= 3, 'ゲームがある');
    const seen = new Set();
    B.GAMES.forEach((g) => {
      const at = '「' + g.name + '」';
      assert(/^[a-z][a-z0-9]*$/.test(g.id) && !seen.has(g.id), at + 'の id（英小文字と数字・重ならない）：' + g.id); seen.add(g.id);
      assert(['js', 'img', 'fonts', 'sound', 'box', 'api', 'tv', 'fes', 'party'].indexOf(g.id) === -1, at + 'の id が、ほかの道とぶつかる');
      assert(Array.from(g.name).length <= 8, at + 'の名前は8字まで'); assert(/^[ぁ-んー]+$/.test(g.yomi), at + 'の読みはひらがな');
      assert(Array.from(g.blurb).length <= 24, at + 'のひとことは24字まで'); assert(g.cat !== 'party' && B.catLabel(g.cat), at + 'の種類が表にある');
      assert(['solo', 'friend', 'both'].indexOf(g.who) !== -1 && g.ppl, at + 'の人数'); assert(/^\d{4}-\d\d-\d\d$/.test(g.added), at + 'の入れた日');
      assert(g.color.length === 2 && g.color.every((c) => /^#[0-9a-f]{6}$/.test(c)), at + 'の色');
      ['index.html', 'icon-192.png', 'icon-512.png', 'og.jpg', 'manifest.webmanifest'].forEach((f) => assert(fs.existsSync(path.join(PUB, g.id, f)), at + 'に ' + f + ' が無い'));
    });
  });

  await r.test('2 ゲームの中：もどり道と共有があり、記録の控えの約束がサーバーの表と同じ', async () => {
    B.GAMES.forEach((g) => {
      const h = fs.readFileSync(path.join(PUB, g.id, 'index.html'), 'utf8'), at = '「' + g.name + '」';
      assert(/あつまれへ/.test(h) && /data-box-home|href="\/(\?box=[a-z0-9]+)?"/.test(h), at + 'に「あつまれへ」が無い'); assert(new RegExp('property="og:image" content="[^"]+/' + g.id + '/og\\.jpg"').test(h), at + 'の共有の絵');
      const m = /<script src="\/js\/box-kit\.js"([^>]*)>/.exec(h); if (!m) return;   // カミキリは自分の預け先（kamikiri-save.js）を持つ
      const at2 = (k) => (new RegExp('data-' + k + '="([^"]*)"').exec(m[1]) || ['', ''])[1];
      assertEqual(at2('game'), g.id, at + 'の data-game'); assert(h.indexOf(m[0]) < h.search(/<script(?![^>]*box-kit)/), at + '：box-kit.js は、ほかの script より前');
      assert(SAVE[g.id], at + 'の預け先が box-save.js に無い'); assertEqual(at2('keep'), SAVE[g.id].keys.join(' '), at + 'の data-keep'); assertEqual(at2('drop'), SAVE[g.id].drop.join(' '), at + 'の data-drop（送らない名前）');
      const ai = h.indexOf('<script src="/js/box-acc.js"></script>'); assertEqual(ai > h.indexOf(m[0]), !!SAVE[g.id].acc, at + '：box-save.js の acc（アカウントで続きから）と、box-acc.js を読むかが、そろっていない');
    });
  });

  const ALL = [B.PARTY].concat(B.GAMES);
  await r.test('3 種類ごと：「みんなで」がいつも先で、空の種類は出ない', async () => {
    const f = B.find(ALL, {}); assertEqual(f.groups[0].label, 'パーティーゲーム', 'いちばん上'); assertEqual(f.groups[0].list[0].name, 'みんなであれこれ', 'いちばん上の1本');
    assert(f.groups.every((x) => x.list.length), '空の見出し'); assertEqual(f.list.length, ALL.length, '1本も落ちない'); assert(f.groups.length < B.CATS.length, '入っていない種類は出さない');
  });

  await r.test('4 名前でさがす：ひらがな・カタカナ・半角・大文字・のばす棒のちがいは、同じに見る', async () => {
    [['がこん', 'ガコン'], ['ガコン', 'ガコン'], ['ｶﾞｺﾝ', 'ガコン'], ['じはんき', 'ガコン'], ['ジハンキ', 'ガコン'], ['ハサミ', 'ケタちがい'], ['ケタ', 'ケタちがい'], ['けたちがい', 'ケタちがい'], ['　かみ きり ', 'カミキリ'], ['パーティ', 'みんなであれこれ'], ['スコア', 'ケタちがい']]
      .forEach(([q, w]) => assert(names(B.find(ALL, { q })).indexOf(w) !== -1, '「' + q + '」で「' + w + '」が出ない：' + names(B.find(ALL, { q }))));
    assertEqual(B.find(ALL, { q: 'ぬぬぬ' }).groups.length, 0, '無い物は空'); assertEqual(B.find(ALL, { q: ' ・ー' }).list.length, ALL.length, '記号だけなら、全部');
  });

  await r.test('5 絞り込みと並び順', async () => {
    assertEqual(names(B.find(ALL, { cat: 'idle' })).join(), 'ガコン', '種類'); assert(names(B.find(ALL, { who: 'friend' })).indexOf('ガコン') === -1, '友だちと');
    assert(names(B.find(ALL, { who: 'solo' })).indexOf('みんなであれこれ') === -1 && names(B.find(ALL, { who: 'solo' })).indexOf('カミキリ') !== -1, 'ひとりで（どちらもの物は残る）');
    const T = [{ name: 'い', yomi: 'い', cat: 'etc', who: 'solo', added: '2026-01-02' }, { name: 'あ', yomi: 'あ', cat: 'puzzle', who: 'solo', added: '2026-01-01' }, { name: 'う', yomi: 'う', cat: 'etc', who: 'solo', added: '2026-01-03' }];
    assertEqual(names(B.find(T, { sort: 'new' })).join(''), 'ういあ', '新しい順'); assertEqual(names(B.find(T, { sort: 'name' })).join(''), 'あいう', '名前順'); assertEqual(names(B.find(T, {})).join(''), 'あいう', '種類の並び順');
    assertEqual(names(B.find(T, { ok: (g) => g.name !== 'い' })).join(''), 'あう', '足した決まり（いまの人数で遊べる物だけ、など）');
  });
  await r.test('6 書体・部品・絵を、外のサイトから読まない。自分の書体に、ゲームの字が全部入っている', async () => {
    B.GAMES.forEach((g) => {
      const h = fs.readFileSync(path.join(PUB, g.id, 'index.html'), 'utf8'), at = '「' + g.name + '」'; if (!/box-kit\.js/.test(h)) return;   // カミキリは、カミキリのチャットの受け持ち
      const out = h.match(/<(?:script|link|img|iframe|audio|video|source)\b[^>]*\b(?:src|href)=["']?(?:https?:)?\/\/[^>]*>|@import[^;]*\/\/[^;]*|url\(\s*['"]?(?:https?:)?\/\/[^)]*/g) || [];
      assertEqual(out.join('\n'), '', at + 'が、外のサイトから読んでいる（止めている Wi-Fi がある）');
      assertEqual(missing(g.id).join(''), '', at + 'の書体に無い字がある。node tools/box-fonts.js ' + g.id + ' で作り直す');
    });
  });

  await r.test('8 余白は、4・8・12・16・24・32（大きい画面は 48・64・96 も）から選ぶ（2026-12-25 の決め。そのあとに入れたゲームから。決まりの外は1割まで）', async () => {
    const 見る = (css) => { const x = spacings(cssRules(css.replace(/\/\*[\s\S]*?\*\//g, ''))); return x.外.length <= x.全部.length * 0.1 ? '' : x.外.length + '／' + x.全部.length + '（' + Array.from(new Set(x.外)).join('・') + '）'; };
    B.GAMES.filter((g) => g.added > '2026-12-25').forEach((g) => {
      const D = path.join(PUB, g.id), css = fs.readdirSync(D, { recursive: true }).map(String).filter((f) => /\.(css|html)$/.test(f))
        .map((f) => { const s = fs.readFileSync(path.join(D, f), 'utf8'); return /css$/.test(f) ? s : Array.from(s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)).map((m) => m[1]).join('\n'); }).join('\n');
      assertEqual(見る(css), '', '「' + g.name + '」の、決まりの外の余白');
    });
    // まだ対象のゲームが無い間も、見方がこわれていないことを確かめる
    assertEqual(見る('.a{padding:8px 16px;gap:12px}'), '', '決まりどおり'); assertEqual(見る('.a{padding:10px 8px}/* margin:7px */.b{gap:14px}'), '2／3（10・14）', '決まりの外');
  });
  await r.test('7 タイトルの絵：9つまで。多い時は開くたびに変えて、いちばん新しい物はかならず入る', async () => {
    const G = (n, a) => ({ id: n, added: a }), solo = ['a', 'b', 'c', 'd', 'e', 'f'].map((x, i) => G(x, '2026-01-0' + (i === 3 ? 9 : i + 1))), inner = ['u', 'v', 'w', 'x', 'y', 'z'].map((x) => G(x)), ids = (L) => L.map((g) => g.id).join('');
    assertEqual(ids(B.nine(solo.slice(0, 3), inner)), 'abcuvwxyz', '9つなら全部、箱のゲームが先'); const 出た = new Set();
    for (let i = 0; i < 60; i++) { const L = B.nine(solo, inner); assertEqual(new Set(L).size, 9, '同じ物が2回出ない'); assert(ids(L).indexOf('d') !== -1, 'いちばん新しい物'); 出た.add(ids(L)); }
    assert(出た.size > 5, '開くたびに変わる');
  });

  await r.test('9 遊ばれた数：どのゲームも box-count.js を読んで、始まりを知らせ、「どうだった？」を1回だけ出す所がある', async () => {
    B.GAMES.forEach((g) => {
      const D = path.join(PUB, g.id), h = fs.readFileSync(path.join(D, 'index.html'), 'utf8'), at = '「' + g.name + '」', J = path.join(D, 'js');
      const all = h + (fs.existsSync(J) ? fs.readdirSync(J).map((f) => fs.readFileSync(path.join(J, f), 'utf8')).join('\n') : ''), L = h.match(/<script src="\/js\/box-count\.js"[^>]*>/g) || [];
      assertEqual(L.length, 1, at + '：box-count.js を読む行は1つ'); const at2 = (k) => (new RegExp('data-' + k + '="([^"]*)"').exec(L[0]) || ['', ''])[1];
      assertEqual(at2('game'), g.id, at + 'の data-game'); const sv = at2('save'), k = sv.lastIndexOf('.') + 1;      // カミキリは 'kamikiri.'+'meta' と分けて書いている
      assert(all.split(sv).length > 2 || (all.indexOf("'" + sv.slice(0, k) + "'") > 0 && all.indexOf("'" + sv.slice(k) + "'") > 0), at + 'の data-save（ゲームの記録の名前）が、ゲームの中に無い：' + sv);
      assert(/BoxCount\.start\(|CNT\(\)\?\.start\(/.test(all), at + 'が、始まりを知らせていない'); const ask = /(?:BoxCount|CNT\(\)\?)\.ask\(\$\('#?ask'\)(\s*,\s*\d+)?\)/.exec(all); assert(ask, at + 'に「どうだった？」を出す所が無い');
      const endless = !!ask[1]; assertEqual(/BoxCount\.end\(|CNT\(\)\?\.end\(/.test(all), !endless, at + '：終わりのあるゲームは end を呼ぶ。無いゲームは、ask に何回からかを渡す');
    });
  });
  r.finish();
})();
