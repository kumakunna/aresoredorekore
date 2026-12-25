/**
 * box-phrase.js — 箱のゲームの字を、文節で折る（iPhone・iPad・Mac の Safari だけ。ほかのブラウザでは何もしない）
 *
 * Chrome は、CSS に `word-break:auto-phrase` と書くだけで文節で折る。**Safari は知らない**ので、
 * 「4枚目／のボスをたおす」「続けて切／れる回数」のように、言葉の途中で折れる（カミキリで35か所・2026-12-25）。
 * その時だけ BudouX（/js/budoux-ja.js）で文節に切り、切れ目に <wbr> を置く。あとから出た字にも効く。
 *
 * 使い方（ゲームの index.html に2つ）：
 *   CSS    body{word-break:auto-phrase}      … Chrome の分
 *   script <script src="/js/box-phrase.js"></script>      … Safari の分。文だけに効かせたい時は data-in="p,li"
 *
 * さわらない物：6字より短い字・ひらがなの無い字（点数・お金・名前）・並べる箱（flex・grid）にじかに置いた字・絵（svg）の中。
 * **字の node を持っておいて、中身を書きかえるゲーム（React など）には使わない**：1つの node を、いくつかに分けるため
 */
(function () {
  'use strict';
  if (!window.CSS || !CSS.supports || CSS.supports('word-break', 'auto-phrase')) return;
  var me = document.currentScript, IN = (me && me.getAttribute('data-in')) || 'body';
  function one(t) {
    var p = t.parentNode, s = t.nodeValue;
    if (s.length < 6 || !/[\u3041-\u3096]/.test(s) || !p || p.nodeType !== 1 || p.hasAttribute('data-bp') || !p.closest(IN) || p.closest('script,style,textarea,option,title,svg')) return;
    if (/flex|grid/.test(getComputedStyle(p).display)) return;
    var a = window.BudouxJa.parse(s), at = s.length, i;
    if (a.length < 2) return;
    for (i = a.length - 1; i > 0; i--) { at -= a[i].length; p.insertBefore(document.createElement('wbr'), t.splitText(at)); }
    p.style.wordBreak = 'keep-all'; p.style.overflowWrap = 'anywhere';   // 切れ目を置いた箱だけ。ほかの箱の幅の決まり方は変えない
    // Safari の keep-all は、かっこのすぐ後ろと「3,000」の途中でも折る（行の終わりが「 だけになる）。その文節だけ、ひとかたまりにする
    // （カミキリのチャットが見つけて測った直し・12/25）
    Array.prototype.slice.call(p.childNodes).forEach(function (n) {
      if (n.nodeType !== 3 || !/[「『（(【]|\d[,.]\d/.test(n.nodeValue)) return;
      var q = document.createElement('span'); q.setAttribute('data-bp', '');
      q.style.cssText = 'display:inline-block;word-break:normal;text-indent:0'; p.replaceChild(q, n); q.appendChild(n);
    });
  }
  function cut(n) {
    if (n.nodeType === 3) return one(n);
    if (n.nodeType !== 1) return;
    var w = document.createTreeWalker(n, 4), l = [], t;
    while ((t = w.nextNode())) l.push(t);
    l.forEach(one);
  }
  function go() {
    cut(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeName !== 'WBR' && n.isConnected) cut(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  function start() { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); }
  if (window.BudouxJa) return start();   // もう読んである（あつまれ本体）
  var b = document.createElement('script');
  b.src = '/js/budoux-ja.js';
  b.onload = start;
  document.head.appendChild(b);
})();
