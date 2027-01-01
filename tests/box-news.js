// tests/box-news.js — 更新のお知らせ（public/js/box-news.js・v3.1 段階1）
//
//   表　：1 形と並び  2 書く時の決まり（番号を書かない・大事な事は care に）  3 ゲームの名前と、なりきった文の形
//   印　：4 「新」は、読んでいない物がある人にだけ。初めて来た人には出さない。読んだら消える
//   画面：5 4つの見た目で開く → 閉じる（勝手に開かない・Esc・うしろに指とキーを通さない・残らない）  6 どのゲームにも、script と押す所がある
//   入口：7 タイトルの「お知らせ」とシート（まじめな文だけ・表に無いゲームの分は出さない）
'use strict';
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const { launch, click, sleep, waitFor, createRunner, assert, assertEqual, assertNoErrors } = require('./harness');
const PUB = path.join(__dirname, '..', 'public'), CODE = fs.readFileSync(path.join(PUB, 'js', 'box-news.js'), 'utf8');
const N = require('../public/js/box-news.js'), BoxGames = require('../public/js/box-games.js');
const store = (o) => { const b = Object.assign({}, o); return { b, getItem: (k) => (k in b ? b[k] : null), setItem: (k, v) => { b[k] = String(v); }, removeItem: (k) => { delete b[k]; } }; };
/** ゲームの画面を1枚作って、box-news.js を読ませる */
function 画面(id, o) {
  const w = new JSDOM('<!doctype html><html><head></head><body><button id="b" data-box-news data-box-news-new>お知らせ<b>新</b></button></body></html>', { runScripts: 'outside-only', url: 'https://x.test/' + id + '/', pretendToBeVisual: true }).window, st = store(o); Object.defineProperty(w, 'localStorage', { value: st });
  Object.defineProperty(w.document, 'currentScript', { value: { getAttribute: (k) => ({ 'data-game': id, 'data-save': 'save' })[k] || null }, configurable: true }); w.eval(CODE); return { w, d: w.document, st, N: w.BoxNews, 印: () => w.document.documentElement.classList.contains('box-news-new') };
}

(async () => {
  const r = createRunner('box-news：更新のお知らせ');

  await r.test('1 表：新しい順・日付の形・まじめな文がかならずある。同じ日に同じゲームは1つ', async () => {
    assert(N.NEWS.length >= 5, '数'); N.NEWS.forEach((n, i) => { assert(/^20\d\d-\d\d-\d\d$/.test(n.d) && !isNaN(Date.parse(n.d)), '日付 ' + n.d); if (i) assert(N.NEWS[i - 1].d >= n.d, '並び ' + n.d); assert(Array.isArray(n.plain) && n.plain.length && n.plain.every((s) => /。$/.test(s)), n.d + n.id + ' のまじめな文'); });
    assertEqual(new Set(N.NEWS.map((n) => n.d + n.id)).size, N.NEWS.length, '同じ日・同じゲーム'); assertEqual(N.day('2027-01-02'), '2027年1月2日', '日付の字'); assertEqual(N.days(N.list()).reduce((a, g) => a + g.list.length, 0), N.NEWS.length, '日付でまとめても、数は同じ');
  });

  await r.test('2 書く時の決まり：版の番号と予定を書かない。「消える・選ぶ」は、まじめな文か大事なお知らせに入っている', async () => {
    const all = (n) => JSON.stringify(n); N.NEWS.forEach((n) => { assert(!/v\d|バージョン|ver\./i.test(all(n)), n.d + n.id + '：版の番号'); assert(!/予定|近日|そのうち|もうすぐ/.test(all(n)), n.d + n.id + '：予定'); assert(!/@|https?:/.test(all(n)), n.d + n.id + '：アドレス');
      // ふざけた文の方だけに、消える・選び直す話を書かない
      if (/消え|えらば|お金がかか|課金/.test(JSON.stringify(n.play || ''))) assert(/消え|えらば|もどる/.test(JSON.stringify([n.plain, n.care || []])), n.d + n.id + '：大事な事が、ゲームの文にしか無い'); });
    const g = N.NEWS.filter((n) => n.d === '2026-12-26' && n.id === 'gakon')[0]; assert(g.care && /消えます/.test(g.care[0]), '記録が消える話は care に');
  });

  await r.test('3 なりきった文は、そのゲームの見た目の形に合っている。知らないゲームの行が無い', async () => {
    const names = Object.keys(N.LOOK), ids = BoxGames.GAMES.map((g) => g.id); N.NEWS.forEach((n) => { assert(n.id === 'party' || names.includes(n.id), '知らないゲーム ' + n.id); if (n.id !== 'party') assert(n.play, n.d + n.id + '：ゲームの文'); });
    ids.forEach((id) => { assert(names.includes(id), id + ' の見た目'); assert(N.list(id).length, id + ' のお知らせ'); }); names.forEach((id) => N.list(id).forEach((n) => { const h = N.LOOK[id].item(n); assert(h.length > 80 && !/undefined|\[object/.test(h), id + ' ' + n.d); (n.care || []).forEach((s) => assert(h.indexOf(s) !== -1, '大事な事が、ゲームの中にも同じ字で出る')); }));
  });

  await r.test('4 「新」：読んでいない物がある人だけ。初めて来た人には出さない。読んだら消える。覚えておけない端末では出さない', async () => {
    assertEqual(画面('gakon', {}).印(), false, '初めての人'); const s = 画面('gakon', { save: '{}' }); assertEqual(s.印(), true, '前からの人'); assertEqual(画面('gakon', { save: '{}', 'box.news': JSON.stringify({ gakon: '2026-12-26' }) }).印(), N.newest('gakon') > '2026-12-26', '前のお知らせまで読んだ人'); assertEqual(画面('gakon', { save: '{}', 'box.news': JSON.stringify({ gakon: N.newest('gakon') }) }).印(), false, '全部読んだ人');
    assertEqual(画面('gakon', { save: '{}', 'box.news': 'こわれた字' }).印(), true, 'こわれた記録でも止まらない');
    const a = 画面('gakon', {}); assertEqual(JSON.parse(a.st.b['box.news']).gakon, N.newest('gakon'), '初めての人は、いまの分までを読んだことにする（次のお知らせから出る）'); a.w.close();
    s.w.document.getElementById('b').click(); assertEqual(s.印(), false, '開いたら消える'); assertEqual(JSON.parse(s.st.b['box.news']).gakon, N.newest('gakon'), '覚える');
    assertEqual(N.fresh({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }, 'gakon', false), false, '覚えておけない端末');
  });

  await r.test('5 4つの見た目：押した時だけ開く・Esc と「とじる」で閉じる・うしろに指とキーを通さない・何も残らない', async () => {
    for (const id of Object.keys(N.LOOK)) {
      const s = 画面(id, { save: '{}' }), d = s.d, うしろ = []; ['pointerdown', 'click', 'touchstart'].forEach((k) => d.addEventListener(k, () => うしろ.push(k))); d.addEventListener('keydown', () => うしろ.push('key'));
      assert(!d.querySelector('.bxn'), id + '：勝手に開いた'); d.getElementById('b').click(); const box = d.querySelector('.bxn'); assert(box && box.getAttribute('aria-modal') === 'true' && box.getAttribute('aria-label') === N.LOOK[id].name, id + '：開く'); assertEqual(d.querySelectorAll('.bxn-item').length, N.list(id).length, id + '：全部の分'); assert(d.activeElement === d.querySelector('.bxn-go'), id + '：とじるに合わせる');
      d.getElementById('b').click(); assertEqual(d.querySelectorAll('.bxn').length, 1, id + '：2枚出ない'); うしろ.length = 0; box.querySelector('.bxn-body').dispatchEvent(new s.w.Event('pointerdown', { bubbles: true })); box.querySelector('.bxn-body').dispatchEvent(new s.w.MouseEvent('click', { bubbles: true })); d.activeElement.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: ' ', bubbles: true })); assertEqual(うしろ.join(), '', id + '：うしろのゲームに通った');
      d.activeElement.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await new Promise((q) => setTimeout(q, 520)); assert(!d.querySelector('.bxn') && !s.N.isOpen(), id + '：Esc で閉じる'); d.body.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'a', bubbles: true })); assert(うしろ.includes('key'), id + '：閉じたあとは、キーがゲームに届く');
      d.getElementById('b').click(); d.querySelector('.bxn-go').click(); await new Promise((q) => setTimeout(q, 520)); assert(!d.querySelector('.bxn'), id + '：とじる'); s.w.close();
    }
  });

  await r.test('6 箱のゲームは、どれもお知らせを読んで、押す所が2つある（読んでいない時だけの印と、いつでも読める所）', async () => {
    BoxGames.GAMES.forEach((g) => { const dir = path.join(PUB, g.id), all = [fs.readFileSync(path.join(dir, 'index.html'), 'utf8')].concat(fs.existsSync(path.join(dir, 'js')) ? fs.readdirSync(path.join(dir, 'js')).map((f) => fs.readFileSync(path.join(dir, 'js', f), 'utf8')) : []).join('\n');
      assert(new RegExp('<script src="/js/box-news\\.js" data-game="' + g.id + '" data-save="[^"]+"></script>').test(all), g.name + '：script'); assert(/data-box-news-new/.test(all), g.name + '：「新」の印'); assert((all.match(/data-box-news(?!-new)/g) || []).length >= 2, g.name + '：いつでも読める所'); });
    const sw = fs.readFileSync(path.join(PUB, 'kamikiri', 'sw.js'), 'utf8'); assert(/SIDE = \[[^\]]*box-news\.js/.test(sw), 'カミキリ：電波が無い時も読める');
  });

  await r.test('7 入口：タイトルの「お知らせ」。「新」は前からの人だけ・開くとまじめな文だけが日付ごとに出る・タイトルの上で閉じられる', async () => {
    const 開く = (o) => launch(Object.assign({ fakeSocket: true, atEntry: true, move: true }, o)), $ = (t, s) => t.doc.querySelector('#scr-v2-home ' + s);
    const t = await 開く({ storage: { 'acac-safety-seen': '1' } }); await waitFor(t.win, () => !!$(t, '[data-box-title]'), 3000, 'タイトル'); const b = $(t, '[data-v2-open="#v2BoxN"]'); assert(b && /お知らせ/.test(b.textContent), 'ボタン'); assert(b.querySelector('[data-box-new]'), '「新」'); const sh = $(t, '[data-v2-id="v2BoxN"]'); assert(!sh.classList.contains('is-open'), '勝手に開かない'); assert(!sh.inert && !$(t, '.v2-scrim').inert, 'タイトルの上でも押せる');
    click(t.doc, b); assert(sh.classList.contains('is-open'), '開く'); assert(!b.querySelector('[data-box-new]'), '読んだら「新」が消える'); const x = sh.textContent; N.NEWS.forEach((n) => { const いる = n.id === 'party' || BoxGames.byId(n.id); n.plain.forEach((s) => assertEqual(x.indexOf(s) !== -1, !!いる, n.id + '「' + s.slice(0, 14) + '…」')); }); assert(!/ザクッ|ガコンッ|天気/.test(x), 'ふざけた文は出さない'); assertEqual(sh.querySelectorAll('section').length, N.days(N.list()).length, '日付の数');
    click(t.doc, sh.querySelector('[data-v2-close]')); assert(!sh.classList.contains('is-open') && $(t, '[data-box-title]'), '閉じると、タイトルのまま'); await sleep(t.win, 60); assertNoErrors(t.errors, 'お知らせ'); t.win.close();
  });
  r.finish();
})();
