// tests/app-install.js — あつまれを、スマホや PC のアプリにする（v3.1。public/js/app-install.js・public/manifest.webmanifest）
'use strict';
const fs = require('fs'), path = require('path');
const { createRunner, assert, assertEqual } = require('./harness');
const PUB = path.join(__dirname, '..', 'public'), make = require('../public/js/app-install.js'), UiText = require('../public/js/ui-text.js');
const HTML = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), M = JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.webmanifest'), 'utf8'));
/** PNG の幅と高さ */
const size = (f) => { const b = fs.readFileSync(path.join(PUB, f)); assertEqual(b.toString('latin1', 1, 4), 'PNG', f); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
/** 画面の代わり。ua・app（もうアプリで開いている）を変えられる */
function win(o) { const L = {}; return { navigator: { userAgent: o.ua || 'Mozilla/5.0 (Linux; Android 15) Chrome/140', maxTouchPoints: o.touch || 0, standalone: o.standalone }, matchMedia: (q) => ({ matches: !!o.app && /standalone/.test(q) }), addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, fire: (k, e) => (L[k] || []).forEach((f) => f(e || {})) }; }
/** ブラウザからの「アプリにできる」の知らせ */
function offer(outcome) { const e = { stop: 0, shown: 0, preventDefault() { e.stop++; }, prompt() { e.shown++; return Promise.resolve(); }, userChoice: Promise.resolve({ outcome }) }; return e; }

(async () => {
  const r = createRunner('アプリにする');

  await r.test('1 説明書：どの画面も中で開く・絵は192と512と切りぬき用・向きは決めない', async () => {
    assert(/<link rel="manifest" href="\/manifest\.webmanifest">/.test(HTML), '入口からのつなぎ'); assertEqual([M.id, M.start_url, M.scope, M.display].join(), '/,/,/,standalone', '受け持つ所'); assertEqual(M.short_name, 'あつまれ', 'ホーム画面の名前');
    assert(!('orientation' in M), '向きを書くと、画面の回転を切っている人のスマホでも回る（12/30 に箱のゲームで直した）'); const big = M.icons.map((i) => i.sizes + ' ' + i.purpose).join(); assertEqual(big, '192x192 any,512x512 any,512x512 maskable', '絵の大きさ');
    M.icons.forEach((i) => assertEqual(size(i.src), i.sizes, i.src)); assertEqual(size('/img/app/icon-180.png'), '180x180', 'iPhone の絵'); assert(/apple-touch-icon" href="\/img\/app\/icon-180\.png"/.test(HTML) && /rel="icon" type="image\/png" href="\/img\/app\/icon-48\.png"/.test(HTML), 'iPhone と札の絵');
    assert(!/serviceWorker/.test(HTML), 'service worker は置かない');
  });

  await r.test('2 箱のゲームのアプリとは、名前（id）が重ならない', async () => {
    const ids = fs.readdirSync(PUB).filter((d) => fs.existsSync(path.join(PUB, d, 'manifest.webmanifest'))).map((d) => JSON.parse(fs.readFileSync(path.join(PUB, d, 'manifest.webmanifest'), 'utf8')).id); assert(ids.length >= 3, 'ゲームの説明書'); assertEqual(new Set(ids.concat(M.id)).size, ids.length + 1, ids.join());
  });

  await r.test('3 行を出すのは、ブラウザが「できる」と言った時と、iPhone だけ。もうアプリの人には出さない', async () => {
    const w = win({}), a = make(w); assertEqual(a.way(), '', '知らせの前'); const e = offer('accepted'); w.fire('beforeinstallprompt', e); assertEqual(a.way() + e.stop, 'ask1', 'ブラウザの帯は止めて、⚙ から出す');
    assertEqual(await a.run(), true, '入れた'); assertEqual(a.way() + e.shown, '1', '案内は1回きり'); const n = offer('dismissed'); w.fire('beforeinstallprompt', n); assertEqual(await a.run(), false, 'やめた'); w.fire('beforeinstallprompt', offer('accepted')); w.fire('appinstalled'); assertEqual(a.way(), '', '入ったら消える');
    assertEqual(await a.run(), false, '知らせが無い時に押しても、止まらない'); const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/604.1';
    assertEqual(make(win({ ua: iphone })).way(), 'ios', 'iPhone'); assertEqual(make(win({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', touch: 5 })).way(), 'ios', 'iPad は Mac と名のる'); assertEqual(make(win({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605' })).way(), '', 'Mac の Safari');
    assertEqual(make(win({ ua: iphone, standalone: true })).way(), '', 'iPhone で、もうアプリ'); const p = win({ app: 1 }), q = make(p); p.fire('beforeinstallprompt', offer('accepted')); assertEqual(q.way(), '', 'Android で、もうアプリ');
  });

  await r.test('4 ⚙ の行：言葉は UiText から。あつまれの設定（箱の ⚙）だけ', async () => {
    assert(/label:UiText\.APP\.行, act:'install', sub:UiText\.APP\.補足, when:function\(\)\{ return !!AppInstall\.way\(\); \}/.test(HTML.slice(HTML.indexOf('var SET_BOX_ITEMS'), HTML.indexOf('var SET_APP_ITEMS'))) && (HTML.match(/act:'install'/g) || []).length === 1, '行'); assert(/ホーム画面に追加/.test(UiText.APP.iPhoneのやり方) && /記録は、アプリには移りません/.test(UiText.APP.iPhoneのやり方), 'iPhone のやり方（記録が別になる事も言う）');
  });
  r.finish();
})();
