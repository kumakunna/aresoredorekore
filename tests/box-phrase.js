// tests/box-phrase.js — 箱のゲームの字を文節で折る部品（iPhone の Safari だけ・12/25）
//
// Chrome は CSS の `word-break:auto-phrase` だけで文節で折る。Safari は知らないので、public/js/box-phrase.js が切れ目（<wbr>）を置く。
// jsdom は字の幅を測れないので、置く所・置かない所だけを見る
'use strict';
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const { createRunner, assert, assertEqual } = require('./harness');
const PUB = path.join(__dirname, '..', 'public'), CODE = fs.readFileSync(path.join(PUB, 'js', 'box-phrase.js'), 'utf8'), BUDOUX = fs.readFileSync(path.join(PUB, 'js', 'budoux-ja.js'), 'utf8');
const { GAMES } = require('../public/js/box-games.js');

/** ページを1つ作って、部品を動かす。chrome：auto-phrase を知っているブラウザの形 */
async function page(html, o) {
  o = o || {};
  const w = new JSDOM('<!doctype html><html><head></head><body>' + html + '</body></html>', { runScripts: 'outside-only', pretendToBeVisual: true }).window;
  w.CSS = { supports: () => !!o.chrome };
  Object.defineProperty(w.document, 'currentScript', { value: { getAttribute: () => o.in || null }, configurable: true });
  w.eval(CODE);
  const s = w.document.querySelector('script[src="/js/budoux-ja.js"]');
  if (s) { w.eval(BUDOUX); s.onload(); await new Promise((ok) => setTimeout(ok, 20)); }
  return { w, d: w.document, read: !!s, cut: (q) => w.document.querySelector(q).innerHTML.replace(/<wbr>/g, '｜') };
}

(async () => {
  const r = createRunner('box-phrase：箱のゲームの字を文節で折る');
  await r.test('1 文に切れ目が入る。字は変わらない。切れ目を置いた箱だけ、折り方が変わる', async () => {
    const t = await page('<p id="a">敵に当たる直前に飛び立つと「紙一重」。</p><p id="b">とじる</p>'), a = t.d.getElementById('a');
    assert(/に｜/.test(t.cut('#a')), t.cut('#a')); assertEqual(a.textContent, '敵に当たる直前に飛び立つと「紙一重」。', '字'); assertEqual(a.style.wordBreak + ' ' + a.style.overflowWrap, 'keep-all anywhere', '折り方');
    assertEqual(t.cut('#b') + t.d.getElementById('b').style.wordBreak, 'とじる', '短い字は、そのまま');
  });
  await r.test('2 さわらない物：お金や点数（ひらがなの無い字）・flex の箱にじかに置いた字・絵の中・書きこむ所', async () => {
    const t = await page('<b id="a">1,234兆5678億9012万</b><div id="b" style="display:flex">この文は並べる箱にある文です</div><svg id="c"><text>この文は絵の中にある文です</text></svg><textarea id="e">この文は書きこむ所にある文です</textarea>');
    assertEqual(t.d.querySelectorAll('wbr').length, 0, '切れ目'); assertEqual(t.d.getElementById('a').childNodes.length, 1, 'お金の字の node は1つのまま（ゲームが firstChild を書きかえる）');
  });
  await r.test('3 あとから出た字にも効く。data-in を書いたら、その中だけ', async () => {
    const t = await page('<div id="o"></div><div id="n"></div>', { in: 'p' });
    t.d.getElementById('o').innerHTML = '<p>まとめて切ると、点がぐんとふえる。</p>'; t.d.getElementById('n').textContent = 'まとめて切ると、点がぐんとふえる。';
    await new Promise((ok) => setTimeout(ok, 30));
    assert(/｜/.test(t.cut('#o p')), 'あとから出た文：' + t.cut('#o p')); assertEqual(t.cut('#n'), 'まとめて切ると、点がぐんとふえる。', 'p の外');
  });
  await r.test('3b かっこか「3,000」のある文節は、ひとかたまりに包む（iOS 26 の Safari は、かっこのすぐ後ろと数の途中で折る）。包んだ中は、もう切らない', async () => {
    const t = await page('<p id="a">敵に当たる直前に飛び立つと「紙一重」。1回の遊びで3,000枚を切る。</p>'), a = t.d.getElementById('a');
    await new Promise((ok) => setTimeout(ok, 30));   // 包んだ物を、あとから出た字として見つけた時も
    const 包 = Array.from(a.querySelectorAll('[data-bp]')).map((e) => e.textContent);
    assertEqual(包.length, 2, '包んだ数：' + 包.join('／')); assert(/「/.test(包[0]) && /3,000/.test(包[1]), 包.join('／'));
    assertEqual(a.textContent, '敵に当たる直前に飛び立つと「紙一重」。1回の遊びで3,000枚を切る。', '字');
    // 「（1人だけ違う」は、文節だけで切り直すと2つに分かれる言葉
    t.d.body.insertAdjacentHTML('beforeend', '<p id="b">ウルフ（1人だけ違うお題の人）の人数を決めよう。</p>'); await new Promise((ok) => setTimeout(ok, 30));
    assert(t.d.querySelector('#b [data-bp]'), 'あとから出た文も包む'); assertEqual(t.d.querySelectorAll('[data-bp] wbr, [data-bp] [data-bp]').length, 0, '包んだ中は切らない：' + t.cut('#b'));
  });
  await r.test('4 Chrome では、何もしない（文節の辞書も読まない）', async () => {
    const t = await page('<p id="a">敵に当たる直前に飛び立つと「紙一重」。</p>', { chrome: true }); assertEqual(t.read, false, '辞書'); assertEqual(t.d.querySelectorAll('wbr').length, 0, '切れ目');
  });
  await r.test('5 表のゲーム：auto-phrase を使うなら、iPhone の分（box-phrase.js）も読んでいる', async () => {
    GAMES.forEach((g) => {
      const h = fs.readFileSync(path.join(PUB, g.id, 'index.html'), 'utf8'); if (!/box-kit\.js/.test(h)) return;   // カミキリは、カミキリのチャットの受け持ち
      if (/word-break:\s*auto-phrase/.test(h)) assert(/<script src="\/js\/box-phrase\.js"/.test(h), '「' + g.name + '」に box-phrase.js が無い（iPhone だけ、言葉の途中で折れる）');
    });
  });
  r.finish();
})();
