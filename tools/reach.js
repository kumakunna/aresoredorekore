// tools/reach.js — 「指が届かない所にあるボタン」をさがす、画面の中で動かす式（落とし穴62・2027-01-02）
//
//   const { 届かない } = require('./reach.js');  const L = await 端末.ev(届かない);   // ['scr-v2-qnear：画面の外「決定」', …]
//
// 「画面の中に来るまで、いちばん少なく送る（nearest）」で調べる。まん中まで送る（center）と、もう見えているボタンまで「送れない親が動いた」に数えてしまう。
// たてだけを見る（横は、指で送る札の列が正しく画面の外にいる）。閉じている引き出し・開いたページの後ろの一覧は、数えない。
// 使っている道具：guest-one-walk.js（1台で遊ぶ全部のモード）・home-play3.js（部屋で、スマホ3台）。どちらも --size 360x560 のように、画面の大きさを渡した時だけ見る
'use strict';
// 見えている押せる物のうち、指で送っても画面の中に来ない物。送る＝overflow が auto か scroll の親か、ページそのもの。（ほかの物の下になっている物は数えない：窓が出ている間は、後ろのボタンが全部そうなる）
const 届かない = `(function(){
  var id = (document.querySelector('.screen.active')||{}).id, scr = document.getElementById(id); if (!scr) return [];
  var root = document.scrollingElement, can = function(p){ var s = getComputedStyle(p); return p === root || p === document.body ? !/hidden|clip/.test(getComputedStyle(root).overflowY + getComputedStyle(document.body).overflowY) : /auto|scroll/.test(s.overflowY); };
  return Array.prototype.filter.call(document.querySelectorAll('button,[role="button"],a[href],input,select'), function(e){
    if (e.disabled || e.offsetParent === null || e.closest('[inert],.v2-sheet:not(.is-open),[data-home-ov]:not(.is-open)') || (e.closest('[data-home-card]') && scr.querySelector('[data-home-ov].is-open')) || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity === 0) return false; var r0 = e.getBoundingClientRect(); return r0.width > 4 && r0.height > 4;
  }).map(function(e){
    var ch = [], p = e; while ((p = p.parentElement)) ch.push([p, p.scrollTop, p.scrollLeft]);
    e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    var stuck = ch.some(function(c){ return Math.abs(c[0].scrollTop - c[1]) > 1 && !can(c[0]); }), r = e.getBoundingClientRect(), y = r.top + r.height / 2;
    ch.forEach(function(c){ c[0].scrollTop = c[1]; c[0].scrollLeft = c[2]; });
    return stuck || y < 0 || y > innerHeight ? id + '：画面の外「' + (e.id ? '#' + e.id + ' ' : '') + (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.className || '').replace(/\\s+/g, ' ').trim().slice(0, 24) + '」' : '';
  }).filter(Boolean);
})()`;

module.exports = { 届かない };
