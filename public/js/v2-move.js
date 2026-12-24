/**
 * v2-move.js — 画面がつながって見える動き（指示80 束4：タイトル・スタート・札を選ぶ・始まる・画面が丸く広がる）。
 *
 * 決めごと
 *   ・**動きは、上にかぶせるだけ。** 画面を進めるのは時計（at）で、動きの終わりは待たない。動きが出ない端末でも、同じ所へ進む
 *   ・**押したら飛ばせる。** 進む途中（block）に押されたら、残りの段を順に済ませて、すぐ終わる。その1回は、下の画面のボタンに当てない
 *     （スタートを2回たたいた人が、下にある札のゲームを始めてしまわないように）
 *   ・演出「なし」・動きを減らす設定・見えていない時は、何も動かさずに、すぐ進む
 *   ・動かすのは transform（translate）と opacity だけ。丸く広がる所は、円を拡大する（切り抜きは使わない・スマホで重くならないように）
 *   ・曲線は正本の3つだけ（docs/デザインの正本.md §4・tests/press-feedback.js）。長さは全部 cfg.ms（演出の速さ）を通す
 *   ・幕（data-box-veil）は、窓の大きさが変わった時・画面が隠れた時・ほかのページへ移った時に、必ず外れる
 *
 * 画面の中身・通信は知らない。何をどこへ動かすかは index.html の「箱の中」のつなぎが渡す
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.V2Move = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MOVE = 'cubic-bezier(.32,.72,0,1)', POP = 'cubic-bezier(.2,1.6,.4,1)', SOFT = 'cubic-bezier(.2,1.5,.4,1)';
  var cfg = { ms: function (x) { return x; }, off: function () { return false; } }, live = [], eat = 0;
  function D() { return typeof document !== 'undefined' ? document : null; }
  function W() { return typeof window !== 'undefined' ? window : null; }
  function reduced() { try { return !!W().matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function on() { return !!D() && !cfg.off() && cfg.ms(100) > 0 && !reduced() && !D().hidden && typeof D().body.animate === 'function'; }

  // ---------- 1つの場面 ----------
  /** o：{ block（進む途中：押したら飛ばして、その1回は下へ通さない）, key（同じ名前の場面は、前のを終わらせてから） }。動かさない時は null */
  function scene(o) {
    o = o || {};
    live.slice().forEach(function (s) { if (o.block || (o.key && s.key === o.key)) finish(s); });
    if (!on()) return null;
    var s = { block: !!o.block, key: o.key || '', list: [], steps: [], veils: [], over: false, held: false };
    /** 動かす。o2：{ delay, ease, keep（終わった形のまま） } */
    s.an = function (el, kf, ms, o2) {
      if (!el || s.over) return;
      o2 = o2 || {};
      var a;
      try { a = el.animate(kf, { duration: cfg.ms(ms), delay: cfg.ms(o2.delay || 0), easing: o2.ease || MOVE, fill: o2.keep ? 'both' : 'backwards' }); } catch (e) { return; }
      if (a && a.finished && a.finished.catch) a.finished.catch(function () {});
      s.list.push(a);
    };
    /** ms たったら fn。いちばん後ろの段で場面が終わる。hold：ここから先は、押しても飛ばさない（ほかのページへ行く途中） */
    s.at = function (ms, fn, hold) {
      var st = { fn: fn, hold: hold, done: false };
      st.t = setTimeout(function () { step(s, st); if (s.steps.every(function (x) { return x.done; })) end(s); }, cfg.ms(ms));
      s.steps.push(st);
      return s;
    };
    s.veil = function (cls) {
      var v = D().createElement('div');
      v.className = 'v2 v2-mv' + (cls ? ' ' + cls : ''); v.setAttribute('data-box-veil', ''); v.setAttribute('aria-hidden', 'true');
      D().body.appendChild(v); s.veils.push(v);
      return v;
    };
    live.push(s);
    return s;
  }
  function step(s, st) { if (st.done) return; st.done = true; clearTimeout(st.t); if (st.hold) s.held = true; if (st.fn) st.fn(); }
  function end(s, how) {
    if (s.over) return;
    s.over = true;
    s.steps.forEach(function (x) { clearTimeout(x.t); });
    s.list.forEach(function (a) { try { if (how === 'drop') a.cancel(); else a.finish(); } catch (e) { /* もう終わっている */ } });
    s.veils.forEach(function (v) { if (v.parentNode) v.parentNode.removeChild(v); });
    live = live.filter(function (x) { return x !== s; });
    if (s.after) s.after();
  }
  /** 残りの段を順に済ませて、終わらせる（hold の段まで進んだら、そこで止まる） */
  function finish(s) {
    if (s.over || s.held) return;
    for (var i = 0; i < s.steps.length; i++) { step(s, s.steps[i]); if (s.held) return; }
    end(s);
  }
  function finishAll() { live.slice().forEach(finish); }
  /** 進めずに、全部やめる（ほかのページへ移った・もどって来た） */
  function drop() { live.slice().forEach(function (s) { end(s, 'drop'); }); }
  function blocking() { return live.some(function (s) { return s.block; }); }

  function init(o) {
    Object.assign(cfg, o || {});
    var w = W(), d = D();
    function stop(e) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }
    w.addEventListener('pointerdown', function (e) { eat = 0; if (blocking()) { eat = Date.now(); stop(e); } finishAll(); }, true);
    w.addEventListener('click', function (e) { if (blocking()) { finishAll(); stop(e); } else if (eat && Date.now() - eat < 700) stop(e); eat = 0; }, true);
    w.addEventListener('keydown', function (e) { if (blocking()) { if (!e.repeat) finishAll(); stop(e); } }, true);
    w.addEventListener('resize', finishAll, true);
    w.addEventListener('pagehide', drop);
    w.addEventListener('pageshow', function (e) { if (e.persisted) drop(); }, true);
    d.addEventListener('visibilitychange', function () { if (d.hidden) finishAll(); });
  }

  // ---------- 部品 ----------
  function rect(el) { return el.getBoundingClientRect(); }
  function mid(el) { var r = rect(el); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  /** 台の倍率（PC の台は scale で縮めてある。中の物は、台の px で動かす） */
  function zoom(el) { var r = rect(el); return el.offsetWidth ? r.width / el.offsetWidth || 1 : 1; }
  /** 上の色と下の色の、まん中の色（円の中は1色。上下の色の地は、あとから重ねて出す） */
  function mix(text) {
    var c = [];
    String(text).replace(/#([0-9a-f]{6})\b/gi, function (m, h) { c.push([0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); })); return m; })
      .replace(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/g, function (m, r, g, b) { c.push([+r, +g, +b]); return m; });
    if (!c.length) return '#FFF0C4';
    var z = c[c.length - 1];
    return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round((c[0][i] + z[i]) / 2); }).join(',') + ')';
  }
  /** p を中心に、箱 b をすっかりおおう円 */
  function disc(host, p, b, color) {
    var R = Math.ceil(Math.sqrt(Math.pow(Math.max(p.x, b.w - p.x), 2) + Math.pow(Math.max(p.y, b.h - p.y), 2))) + 4, i = D().createElement('i');
    i.className = 'v2-mv-disc';
    i.style.cssText = 'left:' + (p.x - R) + 'px;top:' + (p.y - R) + 'px;width:' + 2 * R + 'px;height:' + 2 * R + 'px;background:' + color;
    host.insertBefore(i, host.firstChild);
    return i;
  }
  function win() { return { w: W().innerWidth, h: W().innerHeight }; }
  var OPEN = [{ transform: 'scale(0)' }, { transform: 'none' }];

  // ---------- 開いた時：ゲームの絵が四方から集まる（スタートは動かさない＝はじめのコマから押せる） ----------
  function gather(title, back) {
    var s = scene({ key: 'title' }), g = title.querySelector('[data-box-gather]');
    if (!s || !g) return;
    var W2 = g.offsetWidth / 2, H2 = g.offsetHeight / 2, far = Math.max(W2, H2) * 2.4, last = 0;
    Array.prototype.forEach.call(g.children, function (b, i) {
      var a = Math.atan2(b.offsetTop + b.offsetHeight / 2 - H2, b.offsetLeft + b.offsetWidth / 2 - W2), r = b.style.transform || 'none', d = back ? i * 12 : 60 + i * 45;
      s.an(b, [{ transform: 'translate(' + Math.round(Math.cos(a) * far) + 'px,' + Math.round(Math.sin(a) * far) + 'px) rotate(' + (i % 2 ? 80 : -80) + 'deg) scale(.5)', opacity: 0 }, { opacity: 1, offset: .35 }, { transform: r, opacity: 1 }],
        back ? 340 : 760, { delay: d, ease: SOFT });
      last = d;
    });
    s.at(last + 780);
  }
  // ---------- スタート：題は手前へ、絵は外へ、ボタンの所から中が丸く広がる ----------
  function enter(o) {
    var s = scene({ block: true }), t = o.title;
    if (!s) { o.done(); return; }
    var p = mid(o.from), k = zoom(t.querySelector('[data-box-stage]')), w = win(), tr = rect(t);
    disc(t, { x: p.x - tr.left, y: p.y - tr.top }, { w: tr.width, h: tr.height }, '#FFCF6B');   // 地より明るい色にしない（白っぽい円は、画面全体が一瞬光って見える：tools/box-film.js で 0.97）
    s.an(t.querySelector('.v2-mv-disc'), OPEN, 460, { delay: 60, keep: true });
    Array.prototype.forEach.call(t.querySelectorAll('[data-box-gather] > *'), function (b, i) {
      var q = mid(b), dx = q.x - p.x, dy = q.y - p.y, l = Math.sqrt(dx * dx + dy * dy) || 1, f = Math.max(w.w, w.h) * .45;
      s.an(b, [{ transform: b.style.transform || 'none' }, { transform: 'translate(' + Math.round((dx * .9 + dx / l * f) / k) + 'px,' + Math.round((dy * .9 + dy / l * f) / k) + 'px) scale(2.2) rotate(' + (i % 2 ? 26 : -26) + 'deg)' }], 560, { delay: i * 10, keep: true });
    });
    s.an(t.querySelector('[data-box-logo]'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-' + Math.round(w.h * .22 / k) + 'px) scale(1.7)', opacity: 0 }], 420, { keep: true });
    Array.prototype.forEach.call(t.querySelectorAll('[data-box-soft]'), function (e) { s.an(e, [{ opacity: 1 }, { opacity: 0 }], 160, { keep: true }); });
    s.an(o.from, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.93)', opacity: 1, offset: .25 }, { transform: 'scale(1.25)', opacity: 0 }], 360, { keep: true });
    s.an(t, [{ opacity: 1 }, { opacity: 0 }], 300, { delay: 440, keep: true });
    rows(s, o.list, o.pc, 260);
    if (o.view) s.an(o.view, [{ transform: 'scale(.86)' }, { transform: 'none' }], 520, { delay: 220 });
    s.after = o.done;
    s.at(750);
  }
  /** 札が順に出る（見える分だけ：はじめの14） */
  function rows(s, list, pc, d0) {
    if (!list) return;
    Array.prototype.slice.call(list.children, 0, 14).forEach(function (r, i) {
      s.an(r, [{ opacity: 0, translate: pc ? '-70px 0' : '0 40px' }, { opacity: 1, translate: '0 0' }], 340, { delay: d0 + i * 40 });
    });
  }
  function stagger(list, pc) { var s = scene({ key: 'rows' }); if (!s) return; rows(s, list, pc, 0); s.at(340 + 14 * 40); }

  // ---------- PC で札を選んだ時：札の所から、そのゲームの色が丸く広がる。絵・名前・写真が順に入る ----------
  /** paint：中身を入れかえる関数。from：押した札 */
  function select(view, from, paint) {
    var s = scene({ key: 'select' }), old = view.querySelector('.v2-bx-d:not([hidden])');
    if (!s || !old || !from) { paint(); return; }
    var bg = getComputedStyle(old).backgroundImage, k = zoom(view), v = rect(view), y = (mid(from).y - v.top) / k;
    paint();
    var d = view.querySelector('.v2-bx-d:not([hidden])'), mine = getComputedStyle(d).backgroundImage, base = D().createElement('i');
    base.className = 'v2-mv-base'; base.style.backgroundImage = mine;
    d.insertBefore(base, d.firstChild);
    var c = disc(d, { x: -20, y: y }, { w: view.offsetWidth, h: view.offsetHeight }, mix(mine)), one = function (q) { return d.querySelector(q); };
    d.style.backgroundImage = bg;
    s.an(c, OPEN, 420);
    s.an(base, [{ opacity: 0 }, { opacity: 1 }], 260, { delay: 270 });
    s.an(one('.v2-tile'), [{ opacity: 0, transform: 'scale(.4) rotate(-14deg)' }, { opacity: 1, transform: 'none' }], 400, { delay: 80, ease: POP });
    Array.prototype.forEach.call(one('.v2-bx-dt').children, function (e, i) { s.an(e, [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 130 + i * 45 }); });
    s.an(one('.v2-bx-acts'), [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 230 });
    var sh = d.querySelectorAll('.v2-bx-shot');
    Array.prototype.forEach.call(sh, function (e, i) { var last = i === sh.length - 1; s.an(e, [{ opacity: 0, translate: last ? '240px 0' : '0 90px' }, { opacity: 1, translate: '0 0' }], 420, { delay: last ? 100 : 130 + i * 50, ease: SOFT }); });
    s.after = function () { c.remove(); base.remove(); d.style.backgroundImage = ''; };
    s.at(550);
  }

  // ---------- ひとりのゲームを始める時 ----------
  /** o：{ shot（PC：写真の要素）| tile（スマホ：絵の要素）, name, color, ink, go } */
  function launch(o) {
    var s = scene({ block: true });
    if (!s) { o.go(); return; }
    var w = win(), v = s.veil(), go = 0;
    if (o.shot) {
      // 写真が、画面いっぱいになる
      var p = mid(o.shot), r = o.shot.offsetWidth * zoom(o.view), g = D().createElement('div');
      g.className = 'v2-mv-shot'; g.style.backgroundImage = o.shot.style.backgroundImage; g.style.backgroundColor = mix(o.color);
      v.appendChild(g);
      var from = 'translate(' + (p.x - w.w / 2) + 'px,' + (p.y - w.h / 2) + 'px) ', k = r / w.w;
      s.an(g, [{ transform: from + 'scale(' + k + ') rotate(3deg)' }, { transform: from + 'scale(' + k * 1.05 + ') rotate(0deg)', offset: .24 }, { transform: 'none' }], 680, { keep: true });
      go = 690;
    } else {
      // 絵がまん中へ飛んで、名前が出る
      var q = mid(o.tile), a = rect(o.tile).width, size = Math.min(172, w.w * .44), X = w.w / 2, Y = w.h * .3 + size / 2;
      disc(v, q, w, mix(o.color)); s.an(v.firstChild, OPEN, 440, { keep: true });
      var f = o.tile.cloneNode(true), n = D().createElement('div');
      f.classList.add('v2-mv-fly'); f.style.width = f.style.height = size + 'px'; f.style.left = (X - size / 2) + 'px'; f.style.top = (Y - size / 2) + 'px';
      n.className = 'v2-mv-name'; n.textContent = o.name; n.style.top = (Y + size / 2 + 34) + 'px'; n.style.color = o.ink; n.style.fontSize = (o.name.length > 7 ? 34 : 46) + 'px';
      v.appendChild(f); v.appendChild(n);
      s.an(f, [{ transform: 'translate(' + (q.x - X) + 'px,' + (q.y - Y) + 'px) scale(' + a / size + ')' }, { transform: 'none' }], 480, { ease: SOFT, keep: true });
      s.an(n, [{ opacity: 0, transform: 'scale(1.9)' }, { opacity: 1, transform: 'none' }], 260, { delay: 330, ease: POP, keep: true });
      go = 860;
    }
    // つぎのページが出るまで、幕はそのまま（外すと、箱が一瞬見える）。電波が無くて進めなかった時は、5秒で外す
    s.at(go, o.go, true).at(go + 5000);
  }
  /** ゲームからもどって来た時：そのゲームの絵が、大きい所から、もとの所へおさまる（全面の幕は出さない：明るさが跳ねるため） */
  function arrive(o) {
    var s = scene({ key: 'rows' });
    if (!s) return;
    if (o.shot) s.an(o.shot, [{ translate: '-90px -60px', scale: 1.4 }, { translate: '0 0', scale: 1 }], 450);
    else if (o.tile) s.an(o.tile, [{ transform: 'scale(1.6)' }, { transform: 'none' }], 450, { ease: SOFT });
    s.at(460);
  }

  // ---------- 押したボタンの所から、つぎの画面が丸く広がる ----------
  /** o：{ x, y, color, go（画面を変える）, next（変わったあとの画面を返す） } */
  function sweep(o) {
    var s = scene({ block: true });
    if (!s) { o.go(); return; }
    var v = s.veil();
    disc(v, o, win(), mix(o.color));
    s.an(v.firstChild, OPEN, 280, { keep: true });
    s.at(280, function () {
      o.go();
      s.an(v, [{ opacity: 1 }, { opacity: 0 }], 400, { keep: true });
      s.an(o.next && o.next(), [{ transform: 'scale(.92)' }, { transform: 'none' }], 420);
    }).at(700);
  }
  /** もどる時：いまの画面が、もとのボタンの所へ縮む。ブラウザが前の画面の絵を持てる時だけ（持てなければ、ふつうに変わる） */
  function shrink(o) {
    var d = D();
    if (!on() || typeof d.startViewTransition !== 'function') { o.go(); return; }
    finishAll();
    var t = d.startViewTransition(function () { o.go(true); }), w = win(), no = function () {};
    t.ready.then(function () {
      var h = d.documentElement, ms = cfg.ms(450), ab = { duration: ms, fill: 'both' };
      // 前の画面を上に置く（ふつうは、新しい画面が上）。色が足し算で明るくなる重ね方もやめる
      h.animate([{ zIndex: 1, mixBlendMode: 'normal', opacity: 1, transform: 'none' }, { opacity: 1, offset: .6 }, { zIndex: 1, mixBlendMode: 'normal', opacity: 0, transform: 'translate(' + (o.x - w.w / 2) + 'px,' + (o.y - w.h / 2) + 'px) scale(.06)' }],
        Object.assign({ pseudoElement: '::view-transition-old(root)', easing: MOVE }, ab));
      h.animate([{ opacity: 1, mixBlendMode: 'normal' }, { opacity: 1, mixBlendMode: 'normal' }], Object.assign({ pseudoElement: '::view-transition-new(root)' }, ab));
    }).catch(no);
    t.finished.catch(no); t.updateCallbackDone.catch(no);
  }

  // ---------- 進行役がゲームを決めた時：押した所の絵が、カードの絵の所へ飛ぶ（押した人の画面だけ） ----------
  function fly(card, from) {
    var s = scene({ key: 'fly' });
    if (!s || !card) return;
    var r = rect(card), p = mid(card), k = r.width ? Math.max(.2, (from.w || 60) / r.width) : .3;
    s.an(card, [{ transform: 'translate(' + (from.x - p.x) + 'px,' + (from.y - p.y) + 'px) scale(' + k + ')', opacity: 1 }, { transform: 'none', opacity: 1 }], 460, { ease: SOFT });
    s.at(480);
  }

  return { init: init, on: on, gather: gather, enter: enter, stagger: stagger, select: select, launch: launch, arrive: arrive, sweep: sweep, shrink: shrink, fly: fly,
    finish: finishAll, drop: drop, live: function () { return live.length; }, mix: mix };
});
