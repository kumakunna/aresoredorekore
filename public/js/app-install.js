/* app-install.js — あつまれを、スマホや PC の「アプリ」にする（v3.1）
 *
 * できること：ホーム画面に絵が出て、ブラウザの枠なしで開く。中から、箱のゲームも全部開ける。
 * できないこと：電波が無い時に遊ぶ（service worker は置いていない。カミキリだけは、自分のを持っている）。
 *
 * ブラウザが「アプリにできる」と知らせてきた時だけ、⚙ に「アプリにする」の行が出る（Android と PC の Chrome・Edge）。
 * iPhone は、知らせも、代わりに入れる道も無いので、やり方を言葉で出す。もうアプリで開いている人には出さない。
 * **iPhone のアプリは、Safari と記録が別になる**（Apple の決まり。https://bugs.webkit.org/show_bug.cgi?id=181849）。Android と PC は同じ。だから、iPhone のやり方の文に、記録の事も書いてある。
 * 説明書は public/manifest.webmanifest、絵は tools/app-icons.js で作る。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.AppInstall = factory(root);
})(typeof self !== 'undefined' ? self : this, function (w) {
  'use strict';
  var ask = null, nav = w.navigator || {};
  function inApp() { try { return !!nav.standalone || w.matchMedia('(display-mode: standalone)').matches; } catch (e) { return !!nav.standalone; } }
  // iPad は、Mac と名のる（さわれる Mac は無いので、指の数で見分ける）
  function ios() { return /iPhone|iPad|iPod/.test(nav.userAgent || '') || (/Macintosh/.test(nav.userAgent || '') && nav.maxTouchPoints > 1); }
  w.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; });
  w.addEventListener('appinstalled', function () { ask = null; });
  return {
    /** '' 出さない（もうアプリ・できないブラウザ）／'ask' 押すとブラウザの案内が出る／'ios' やり方を言葉で出す */
    way: function () { return inApp() ? '' : ask ? 'ask' : ios() ? 'ios' : ''; },
    /** ブラウザの案内を出す。入れたら true。案内は1回しか使えないので、終わったら捨てる */
    run: function () { var e = ask; ask = null; if (!e) return Promise.resolve(false); return Promise.resolve(e.prompt()).then(function () { return e.userChoice; }).then(function (c) { return !!c && c.outcome === 'accepted'; }, function () { return false; }); }
  };
});
