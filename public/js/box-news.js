/* box-news.js — 更新のお知らせ（v3.1 段階1・くまくん「全体とゲームごとのパッチノートがほしい」）
 *
 * **文は、全部この1枚に書く。** 1つの更新に、まじめな文（plain）と、そのゲームになりきった文（play）の2つを用意する。
 *   あつまれの入口（⚙ の反対がわの「お知らせ」）… 全部の plain を、日付ごとに
 *   ゲームの中 … そのゲームの play を、そのゲームの見た目で。カミキリ＝切りくず通信／ガコン＝レシート／ケタちがい＝号外／まだ詰んでない＝感想戦
 *
 * 書く時の決まり（くまくんの計画書）
 *   ・書くのは、本番に出た変更だけ。予定は書かない　・番号ではなく、日付で書く
 *   ・**「消える」「選び直す」「お金」などの大事な事は care に、ふつうの文で書く。** ふざけた文にまぎれると、読み落とす。care は、入口にもゲームの中にも、同じ字で出る
 *   ・勝手に開かない。新しい物がある時だけ、小さな「新」の印を出す。初めて来た人には出さない
 *
 * ゲームに付ける時：index.html の box-kit.js のあとに
 *   script の src="/js/box-news.js" data-game="gakon" data-save="gakon.save.v1" を1行
 * と、押す所 <button data-box-news>。新しい物がある時だけ見せたい所には data-box-news-new も付ける（<html> に box-news-new が付いている間だけ見える）
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else if (!root.BoxNews) root.BoxNews = factory(root);
})(typeof self !== 'undefined' ? self : this, function (win) {
  'use strict';
  /** 新しい順。id：party＝あつまれ全体・みんなであれこれ。ほかは box-games.js の id */
  var NEWS = [
    { d: '2027-01-02', id: 'party',
      plain: ['設定を2つに分けました。箱の右上の ⚙ は、あつまれ全体の設定（光と揺れ・字の大きさ・お知らせ）だけになりました。みんなであれこれの設定は、「1台で遊ぶ」と部屋の中の ⚙ から開けます。', '設定で「光と揺れ」を切ると、箱のどのゲームでも、動きがひかえめになるようにしました。', 'はじめて来た人に、おすすめのゲームが分かる札を付けました。', '画面の低いスマホや、横にしたスマホで、ボタンが画面の外に出て押せないことがあった不具合を直しました（はじめて開いた時の「はじめる」・数字ちかい方の「決定」・みんなと同じの4つ目の答え・爆弾解除の下のほうのコード）。', 'パソコンで Tab キーを押していくと、画面が上へずれて、もどせなくなることがあった不具合を直しました。', 'あつまれを、スマホやパソコンにアプリとして置けるようになりました。右上の ⚙ の「アプリにする」から置けます。', 'どのゲームが何回遊ばれたかを、数えるようにしました。名前や打った文字など、だれかが分かる物は集めていません。'] },
    { d: '2027-01-02', id: 'tsundenai',
      plain: ['新しいゲーム「まだ詰んでない」が入りました。王さま1枚で、将棋の駒の大軍から生きのびるゲームです。将棋を知らなくても遊べます。'],
      play: { talk: [['f', 'と金さん、うちの対局、箱に入ったそうです'], ['t', '箱。駒箱ですか'], ['f', '「あつまれ、あれこれ」の箱です。となりは自動販売機です'], ['t', '……対局中に、おしるこが買えますね'], ['f', '王さまは、お金を持ってません'], ['t', '足はあるのに']] } },
    { d: '2027-01-02', id: 'kamikiri',
      plain: ['結果を写した文の最後に、ゲームのリンクが付くようになりました。もらった人が、そのまま遊べます。', 'どこから開いても、題の画面の左上に「あつまれへ」が出るようになりました。'],
      play: { h: '切った紙に、住所が書いてあった。', p: ['結果を友だちに送っても、どこで遊べるのかは書いていなかった。虫が飛んで説明に行っては、帰り道で迷っていた。', '紙のはしに、住所を書いておくことにした。'], li: ['結果の文のいちばん下に、遊べるリンクが付く', '左上の「あつまれへ」が、どこから来ても出る'], end: '迷子の虫、0匹' } },
    { d: '2027-01-02', id: 'gakon',
      plain: ['はじめての人に、何を押せばいいかを1つずつ見せるようにしました。', '「あつまれへ」が、いつも左上に出るようになりました。', 'スマホを横にすると、左に自販機、右に商品がならぶようになりました。', '思い出の棚に「おやじの工具箱」が増えました。持っていると、アルミで買える改造を、安い物から自動で付けます。「機種変更」のページで、止めることもできます。'],
      play: { shop: '田んぼ前店', li: [['押す所の矢印', '1本'], ['「あつまれへ」の看板（左上）', '1枚'], ['横向きのスマホに合う、広い棚', '1台'], ['おやじの工具箱（思い出の棚にあります）', '1箱']], note: 'ご来店はじめての方は、光っている所を押してください。' } },
    { d: '2027-01-02', id: 'ketachigai',
      plain: ['はじめての人に「はさみの練習」を1枚入れました。', 'いつでも読める「遊び方」のボタンと、結果の画面の「あつまれへ」を付けました。', '紙の角に「次の面へ」と書いて、めくり方が分かるようにしました。'],
      play: { a: [{ h: '次の面、見つかる', p: '本紙には2面がある。ところが、どこをめくるのかは、どこにも書いていなかった。本紙は2日、紙の角に「次の面へ」と印刷した。「書いたつもりだった」と、編集部は話している。' }, { h: 'はさみに練習用紙', p: 'はじめての読者には、数えない練習の1枚を配る。本紙のはさみは「切ってから覚えればいい」と話している。' }], w: '晴れ。ところにより、あつまれへ。' } },
    { d: '2026-12-26', id: 'gakon',
      plain: ['ログインすると、スマホとパソコンで続きから遊べるようになりました。ログインしなくても、今までどおり遊べます。', '「すべて消して、設置の日にもどる」を押すとゲームが止まり、前の記録がもどってしまう不具合を直しました。'],
      care: ['スマホとパソコンで別々に進めていた人は、最初に1回、どちらで続けるかをえらびます。えらばなかったほうの記録は消えます。'],
      play: { shop: '田んぼ前店', li: [['スマホの続きをパソコンで', '1本'], ['パソコンの続きをスマホで', '1本'], ['ログインしない自由（いつもの棚にあります）', '1本'], ['故障の修理', '1件']], note: '「すべて消して、設置の日にもどる」を押すと、機械が固まって、前の売上がよみがえっていました。成仏させました。' } },
    { d: '2026-12-25', id: 'party',
      plain: ['くまくんの作ったゲームを、1つの箱にまとめました。カミキリ・ガコン・ケタちがいが、ひとりでも遊べます。', 'あれそれどれこれ：1人が説明する時間を、人数に合わせて変えました。2〜3人は3分、4〜5人は2分、6人からは1分半です。', 'あれそれどれこれ：お題を50個から100個にふやしました。', 'あれそれどれこれ：声で判定する時に、正解を言っても反則になることがある不具合を直しました。'] },
    { d: '2026-12-25', id: 'kamikiri',
      plain: ['レースのランキングに、とても速い記録がのらない不具合を直しました。スマホに残っている前の最速も、名前を付けた虫なら、開くだけでのります。'],
      play: { h: 'レースの門番、速すぎる虫を追い返していた。', p: ['「こんなに速いわけがない」。門番はそう言って、速すぎる記録をランキングに入れていませんでした。ところが、本物まで追い返していました。', '門番は切りました。'], li: ['速い記録が、ちゃんとのる', 'スマホに残っていた最速も、名前を付けた虫なら、カミキリを開くだけでのる', '同じスマホで前に遊んだ人の記録は、もうまざらない'], end: '門番1枚' } },
    { d: '2026-12-25', id: 'ketachigai',
      plain: ['「あつまれ、あれこれ」の箱に入りました。', 'ブラウザの記録が消えても、控えがあれば、開き直した時にもどるようになりました。'],
      play: { a: [{ h: '本紙、箱に入る', p: '45秒で読み終わる新聞として知られる本紙が25日、「あつまれ、あれこれ」のゲームの箱に並んだ。カミキリ、ガコンのとなり。並んだとたん、読者にはさみで切り抜かれている。' }, { h: '消えた記録、もどる', p: 'ブラウザが記録を忘れても、控えがあれば、開き直した時にもどるようになった。本紙のはさみは「0を数え直さなくてすむ」と話している。' }], w: '晴れ、ところにより無量大数。' } }
  ];

  var KEY = 'box.news';
  /** そのゲームの分（id が無ければ全部）。play の無い物は、ゲームの中には出さない */
  function list(id) { return NEWS.filter(function (n) { return !id || (n.id === id && !!n.play); }); }
  function newest(id) { var L = list(id); return L.length ? L[0].d : ''; }
  /** 2027-01-02 → 2027年1月2日（曜日なし） */
  function day(d) { var m = /^(\d+)-0?(\d+)-0?(\d+)$/.exec(d); return m ? m[1] + '年' + m[2] + '月' + m[3] + '日' : d; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /** 日付ごとにまとめる：[{ d, list:[…] }] */
  function days(L) { var out = []; L.forEach(function (n) { var g = out[out.length - 1]; if (!g || g.d !== n.d) out.push(g = { d: n.d, list: [] }); g.list.push(n); }); return out; }
  var API = { NEWS: NEWS, list: list, newest: newest, day: day, days: days };

  // ---------- どこまで読んだか（この端末だけ） ----------
  function readAll(st) { try { return JSON.parse(st.getItem(KEY)) || {}; } catch (e) { return {}; } }
  /** isNew：初めて来た人（そのゲームの記録が、まだ無い）。「新」を見せずに、読んだことにする */
  API.fresh = function (st, id, isNew) {
    var k = id || 'all', o, n = newest(id); if (!n) return false;
    try { st.setItem(KEY, st.getItem(KEY) || '{}'); } catch (e) { return false; }      // 覚えておけない端末では、印が毎回出てしまうので、出さない
    o = readAll(st); if (o[k] == null && isNew) { o[k] = n; try { st.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
    return !(o[k] >= n);
  };
  API.read = function (st, id) { try { var o = readAll(st); o[id || 'all'] = newest(id); st.setItem(KEY, JSON.stringify(o)); } catch (e) {} };

  // ---------- ゲームの中の見た目 ----------
  function careHtml(n) { return (n.care || []).map(function (s) { return '<p class="bxn-care"><b>大事なお知らせ</b>' + esc(s) + '</p>'; }).join(''); }
  function head(n, cls) { return '<time class="' + cls + '">' + esc(day(n.d)) + '</time>'; }
  var LOOK = {
    /** カッターマットの上の、紙1枚。閉じると、まっぷたつに切れる */
    kamikiri: { name: '切りくず通信', close: '切ってとじる',
      item: function (n) { var p = n.play; return head(n, 'bxn-d') + '<h3>' + esc(p.h) + '</h3>' + p.p.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '<ul>' + p.li.map(function (s) { return '<li><b>ザクッ。</b>' + esc(s) + '</li>'; }).join('') + '</ul>' + careHtml(n) + '<p class="bxn-end">本日の切りくず：' + esc(p.end) + '</p>'; },
      css: '.bxn{background:#1d6b58;background-image:linear-gradient(#ffffff14 1px,transparent 1px),linear-gradient(90deg,#ffffff14 1px,transparent 1px);background-size:30px 30px}' +
        '.bxn-card{background:#fffdf3;color:#211d18;transform:rotate(-.8deg);box-shadow:0 8px 0 #0e4437}.bxn-card::before{content:"";position:absolute;left:50%;top:-12px;width:112px;height:26px;margin-left:-56px;background:#ffd54ab8;transform:rotate(2deg)}' +
        '.bxn h2{font-family:"Dela Gothic One",sans-serif;font-weight:400;font-size:30px;color:#d5361f}.bxn h3{font-size:21px}.bxn li b{color:#d5361f;margin-right:4px}.bxn-end{border-top:3px dashed #211d18;padding-top:12px;font-weight:700}.bxn-go{background:#d5361f;color:#fff}' },
    /** 「ガコン」と落ちてきて、レシートが出てくる */
    gakon: { name: 'レシート', close: 'レシートをしまう',
      item: function (n) { var p = n.play; return '<p class="bxn-gk">ガコンッ。</p>' + head(n, 'bxn-d') + '<span class="bxn-shop">' + esc(p.shop) + '</span><dl>' + p.li.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '　0円</dd></div>'; }).join('') + '<div class="bxn-sum"><dt>合計</dt><dd>0円</dd></div></dl>' + (p.note ? '<p>' + esc(p.note) + '</p>' : '') + careHtml(n) + '<p class="bxn-end">まいど！</p>'; },
      css: '.bxn{background:#0b1238e8}.bxn-card{background:#fffef9;color:#1a2238;max-width:340px;border-radius:0;box-shadow:none;filter:drop-shadow(0 6px 0 #00000066);animation-name:bxn-feed;animation-duration:.7s;animation-timing-function:steps(12)}' +
        '.bxn-wrap{max-width:372px;padding-top:calc(14px + env(safe-area-inset-top))}.bxn-wrap::before{content:"";display:block;flex:none;height:20px;margin:0 -2px;border-radius:10px;background:#05070f;box-shadow:0 0 0 5px var(--body,#ffc928),0 9px 0 5px #00000059;position:relative;z-index:1}@keyframes bxn-feed{from{transform:translateY(-100%)}to{transform:none}}' +
        '.bxn-clip{margin-top:-8px}.bxn .bxn-gk{font-family:GkDela,"Dela Gothic One",sans-serif;font-size:30px;line-height:1.2;text-align:center}.bxn h2{font-size:15px;text-align:center;letter-spacing:.2em}.bxn-d,.bxn-shop{display:inline-block;margin-right:12px;font-size:14px}.bxn dl{margin:12px 0;border:dashed #1a2238;border-width:2px 0;padding:8px 0}.bxn dl div{display:flex;justify-content:space-between;gap:12px;font-size:15px;line-height:1.5;padding:4px 0}.bxn dt{min-width:0}.bxn dd{flex:none;margin:0;white-space:nowrap;font-variant-numeric:tabular-nums}.bxn-sum{font-weight:800;font-size:18px!important;border-top:2px dashed #1a2238;margin-top:4px;padding-top:8px!important}.bxn .bxn-end{text-align:center;font-weight:800;font-size:18px}.bxn-go{background:var(--body,#ffc928);color:var(--on,#1a2238)}' },
    /** 号外の新聞。閉じる時は、角を切る */
    ketachigai: { name: '号外', close: '角を切ってとじる',
      item: function (n) { var p = n.play; return head(n, 'bxn-d') + p.a.map(function (x) { return '<h3>' + esc(x.h) + '</h3><p>' + esc(x.p) + '</p>'; }).join('') + careHtml(n) + '<p class="bxn-w"><b>本日の天気</b>' + esc(p.w) + '</p>'; },
      css: '.bxn{background:#1c6a55f2}.bxn-card{background:#e6e7e1;color:#1b1a18;box-shadow:4px 6px 0 #041c1480;font-family:KBody,"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif}' +
        '.bxn h2{display:flex;align-items:center;gap:12px;font:400 30px/1.1 KDela,"Dela Gothic One",sans-serif;background:#e2331b;color:#fff;padding:12px 16px;margin:-20px -20px 12px}.bxn h2::after{content:"ケタちがい新聞";font-size:16px;margin-left:auto}.bxn-d{display:block;border-bottom:3px double #1b1a18;padding-bottom:8px;font-size:14px}.bxn h3{font:400 25px/1.3 KDela,"Dela Gothic One",sans-serif}.bxn p{font-size:16px;line-height:1.85}.bxn-w{border:2px solid #1b1a18;padding:12px}.bxn-w b{background:#1b1a18;color:#e6e7e1;padding:2px 8px;margin-right:8px;font-weight:400}.bxn-go{background:#ffd60a;color:#1b1a18}' },
    /** 解説の2人が話す「感想戦」 */
    tsundenai: { name: '感想戦', close: 'とじる',
      item: function (n) { return head(n, 'bxn-d') + '<div class="bxn-talk">' + n.play.talk.map(function (x) { return '<div class="is-' + x[0] + '"><i aria-hidden="true">' + (x[0] === 't' ? 'と' : '歩') + '</i><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>' + (n.plain || []).map(function (s) { return '<p class="bxn-plain">' + esc(s) + '</p>'; }).join('') + careHtml(n); },
      css: '.bxn{background:#3a2716eb}.bxn-card{background:#fbf3df;color:#241a12;border:2px solid #241a12;border-radius:4px;box-shadow:0 6px 0 #241a12}.bxn h2{font-family:"Kaisei Tokumin",serif;font-weight:800;font-size:30px}' +
        '.bxn-talk{display:grid;gap:12px;margin:12px 0}.bxn-talk div{display:flex;align-items:center;gap:8px}.bxn-talk .is-t{flex-direction:row-reverse}.bxn-talk i{flex:none;width:44px;height:50px;display:grid;place-items:center;padding-top:8px;box-sizing:border-box;font:26px/1 "Yuji Boku",serif;background:#f0cf8a;color:#241a12;clip-path:polygon(50% 0,86% 16%,100% 100%,0 100%,14% 16%)}.bxn-talk .is-t i{color:#c8281a}.bxn-talk p{margin:0;background:#fff;border:2px solid #241a12;border-radius:12px;padding:8px 12px;font-size:16px;line-height:1.5}.bxn-plain{border-top:2px solid #241a12;padding-top:12px}.bxn-go{background:#241a12;color:#fbf3df;border:2px solid #fbf3df}' }
  };
  API.LOOK = LOOK;
  if (!win || !win.document) return API;

  // ---------- ここから、ゲームの画面の中だけ ----------
  var doc = win.document, me = doc.currentScript, id = me && me.getAttribute('data-game'), look = id && LOOK[id];
  if (!look || !list(id).length) return API;
  var st = null; try { st = win.localStorage; } catch (e) {}
  var isNew = true; try { isNew = st.getItem(me.getAttribute('data-save') || '-') == null; } catch (e) {}
  var html = doc.documentElement, box = null, was = null, css = doc.createElement('style');
  function mark() { html.classList.toggle('box-news-new', !!st && API.fresh(st, id, isNew)); isNew = false; }
  css.textContent = 'html:not(.box-news-new) [data-box-news-new]{display:none!important}';
  doc.head.appendChild(css); if (st) mark();

  var BASE = '.bxn{position:fixed;inset:0;z-index:2147482000;display:flex;justify-content:center;animation:bxn-in .18s ease-out;color:#1a1a1a;font-size:16px;line-height:1.7;text-align:left;touch-action:pan-y;user-select:text;-webkit-user-select:text}@keyframes bxn-in{from{opacity:0}}' +
    '.bxn *{box-sizing:border-box}.bxn-wrap{display:flex;flex-direction:column;width:100%;max-width:460px;height:100%;padding:max(20px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom))}.bxn-clip{flex:0 1 auto;min-height:0;display:flex;flex-direction:column;margin:0 -16px;padding:12px 16px;overflow:hidden}' +
    '.bxn-card{position:relative;min-height:0;display:flex;flex-direction:column;font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif;animation:bxn-up .26s cubic-bezier(.2,.9,.3,1)}@keyframes bxn-up{from{transform:translateY(24px)}}' +
    '.bxn-body{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:20px}.bxn h2,.bxn h3,.bxn p,.bxn ul{margin:0 0 12px;word-break:auto-phrase}.bxn h3{line-height:1.4;font-weight:800}.bxn p{font-size:15px}.bxn ul{padding:0;list-style:none;display:grid;gap:8px;font-size:15px}' +
    '.bxn-d{font-size:14px;font-weight:700}.bxn-care{background:#fff;color:#1a1a1a;border:3px solid #d5361f;border-radius:8px;padding:12px;font-family:"Hiragino Sans","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif}.bxn-care b{display:block;color:#c02a14}.bxn-item + .bxn-item{margin-top:24px;padding-top:20px;border-top:3px solid currentColor}' +
    '.bxn-go{flex:none;margin-top:12px;min-height:56px;border:0;border-radius:12px;font:800 17px/1.2 "Hiragino Sans","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif;cursor:pointer;touch-action:manipulation}.bxn-go:focus-visible{outline:3px solid #fff;outline-offset:3px}' +
    '@media (prefers-reduced-motion:reduce){.bxn,.bxn-card{animation:none!important}}';

  function still() { return !win.matchMedia || win.matchMedia('(prefers-reduced-motion:reduce)').matches || !doc.body.animate; }
  function open() {
    if (box) return; was = doc.activeElement;
    if (!doc.getElementById('bxnCss')) { var s = doc.createElement('style'); s.id = 'bxnCss'; s.textContent = BASE + look.css; doc.head.appendChild(s); }
    box = doc.createElement('div'); box.className = 'bxn bxn-' + id; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', look.name);
    box.innerHTML = '<div class="bxn-wrap"><div class="bxn-clip"><div class="bxn-card"><div class="bxn-body" tabindex="0"><h2>' + esc(look.name) + '</h2>' + list(id).map(function (n) { return '<article class="bxn-item">' + look.item(n) + '</article>'; }).join('') + '</div></div></div><button type="button" class="bxn-go">' + esc(look.close) + '</button></div>';
    // うしろのゲームに、指とキーを通さない
    ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click', 'wheel'].forEach(function (k) { box.addEventListener(k, function (e) { e.stopPropagation(); if (k === 'click' && e.target.closest('.bxn-go')) close(); }, { passive: true }); });
    doc.body.appendChild(box); win.addEventListener('keydown', key, true); win.addEventListener('keyup', hush, true);
    box.querySelector('.bxn-go').focus({ preventScroll: true }); if (st) { API.read(st, id); mark(); }
  }
  function hush(e) { e.stopPropagation(); }
  function key(e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); var b = box.querySelector('.bxn-go'), c = box.querySelector('.bxn-body'); (doc.activeElement === b ? c : b).focus({ preventScroll: true }); } }
  function gone() { if (!box) return; box.remove(); box = null; win.removeEventListener('keydown', key, true); win.removeEventListener('keyup', hush, true); if (was && was.focus) try { was.focus({ preventScroll: true }); } catch (e) {} }
  /** 閉じる動き：どれも 0.5秒まで。終わったら、かならず消す */
  function close() {
    if (!box || box.dataset.off) return; box.dataset.off = '1';
    if (still()) { gone(); return; }
    var card = box.querySelector('.bxn-card'), E = { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' };
    if (id === 'kamikiri') {        // 2枚に切れて、はなれる
      var two = card.cloneNode(true); two.querySelector('.bxn-body').scrollTop = 0; two.style.cssText = 'position:absolute;left:0;right:0;top:0;height:' + card.offsetHeight + 'px'; card.style.clipPath = 'polygon(0 -9%,100% -9%,100% 42%,0 58%)'; two.style.clipPath = 'polygon(0 58%,100% 42%,100% 109%,0 109%)'; var host = doc.createElement('div'); host.style.cssText = 'position:relative;min-height:0;display:flex;flex-direction:column'; card.parentNode.style.overflow = 'visible'; card.parentNode.insertBefore(host, card); host.appendChild(card); host.appendChild(two); two.querySelector('.bxn-body').scrollTop = card.querySelector('.bxn-body').scrollTop;
      card.animate([{ transform: 'rotate(-.8deg)' }, { transform: 'translate(-34px,-60px) rotate(-8deg)' }], E); two.animate([{ transform: 'rotate(-.8deg)' }, { transform: 'translate(34px,120px) rotate(7deg)' }], E);
    } else if (id === 'ketachigai') {        // 右下の角を切り落として、めくれていく
      card.style.clipPath = 'polygon(0 0,100% 0,100% calc(100% - 90px),calc(100% - 90px) 100%,0 100%)'; card.animate([{ transform: 'none' }, { transform: 'none', offset: .25 }, { transform: 'translateX(-112%) rotate(-7deg)' }], E);
    } else card.animate([{ transform: 'none' }, { transform: id === 'gakon' ? 'translateY(112%) rotate(3deg)' : 'translateY(40px)', opacity: id === 'gakon' ? 1 : 0 }], E);
    box.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: 460, fill: 'forwards' }); setTimeout(gone, 470);
  }
  doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-box-news]'); if (!b) return; e.preventDefault(); e.stopPropagation(); open(); }, true);
  API.open = open; API.close = close; API.isOpen = function () { return !!box; };
  return API;
});
