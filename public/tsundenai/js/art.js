/* art.js — まだ詰んでない：絵を描く筆
 *
 * 絵のファイルは持たない。駒・手・ねこ・おやつを、全部ここで描いて、1枚の大きな絵（アトラス）に並べる。
 * 決まり：輪郭は墨の線（太さは同じ）・ベタ塗り・光は左上・影は右下へ1色だけ。色は下の C から選ぶ。
 */
(function (root) {
  'use strict';
  var C = {
    sumi: '#241b15', washi: '#fbf3df', shu: '#d8382b', kin: '#f0b93a', ki: '#f6e0ad', kiD: '#c4934c', urushi: '#2d2723', urushiD: '#0f0c0a', ai: '#2f5d7c', hai: '#8d8478', skin: '#f2c9a1', skinD: '#d59d72', mikan: '#f08a24', wakaba: '#7fa24b'
  };
  var FACE = '"Yuji Boku"', HEAD = '"Kaisei Tokumin"', PI = Math.PI, TAU = PI * 2;

  // ---------------------------------------------------------------- 小道具
  function line(c, w, col) { c.lineWidth = w; c.strokeStyle = col || C.sumi; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  function fill(c, col) { c.fillStyle = col; c.fill(); }
  function poly(c, p) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.closePath(); }
  function dot(c, x, y, r, ry) { c.beginPath(); c.ellipse(x, y, r, ry || r, 0, 0, TAU); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /** 同じ種から、いつも同じ乱数（木目やかすれを、毎回同じ形にする） */
  function seq(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
/** 字を1つ、(x,y) がまん中になるように。小さい字のまま測ると高さがずれるので、100px で測ってから縮める */
  function kanji(c, ch, x, y, size, col, bold, font) {
    c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.font = (font ? '800 ' : '') + '100px ' + (font || FACE); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; var m = c.measureText(ch), px = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, py = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    c.fillStyle = col; if (bold) { c.lineWidth = bold / size * 100; c.strokeStyle = col; c.lineJoin = 'round'; c.strokeText(ch, px, py); } c.fillText(ch, px, py); c.restore();
  }

  // ---------------------------------------------------------------- 駒
  // 大きさ：高さ 1 の五角形。原点は足もと（影の上）。o.ch 字・o.my 自分の駒・o.red 成り・o.leg 足のコマ(0〜2)・o.kin 金の駒
  var W0 = 0.86;
  function shape(k) { k = k || 0; return [[0, -1.08 - k], [0.31 * W0 + k * 0.6, -0.92 - k * 0.6], [0.47 * W0 + k, -0.17 + k * 0.6], [-0.47 * W0 - k, -0.17 + k * 0.6], [-0.31 * W0 - k * 0.6, -0.92 - k * 0.6]]; }
  function legs(c, f, my) {
    var L = [[-0.17, 0], [0.17, 0]], up = f === 1 ? [0.07, 0] : f === 2 ? [0, 0.07] : [0, 0]; for (var i = 0; i < 2; i++) { var x = L[i][0] * W0 / 0.86, y = -up[i]; c.beginPath(); c.moveTo(x, -0.2); c.lineTo(x, y - 0.03); line(c, 0.1, C.sumi); c.beginPath(); c.moveTo(x, -0.2); c.lineTo(x, y - 0.03); line(c, 0.05, my ? '#8a7664' : '#e8bd84'); dot(c, x + 0.025, y - 0.015, 0.1, 0.048); fill(c, my ? C.shu : C.sumi); }
  }
  function piece(c, o) {
    var my = o.my, body = o.body || (my ? C.urushi : o.kin ? '#f3c04a' : C.ki), side = o.side || (my ? C.urushiD : o.kin ? '#b57e14' : C.kiD), out = o.out || (my ? C.kin : C.sumi), ink = o.ink || (o.red ? C.shu : my ? C.kin : C.sumi), P = shape(), i, r = seq((o.ch || 'x').charCodeAt(0) * 7 + 3), lw = o.lw || 0.045;
    if (o.leg != null) legs(c, o.leg, my);
    // 厚み → 面
    c.save(); c.translate(0.03, 0.055); poly(c, P); fill(c, side); line(c, lw, C.sumi); c.restore();
    poly(c, P); fill(c, body); c.save(); c.clip();
    c.globalAlpha = my ? 0.35 : 0.4; for (i = 0; i < 4; i++) { var x = -0.42 + i * 0.24 + r() * 0.1; c.beginPath(); c.moveTo(x, -1.1); c.quadraticCurveTo(x + (r() - 0.5) * 0.16, -0.6, x + (r() - 0.5) * 0.1, 0); line(c, 0.018, my ? '#4a3f37' : o.kin ? '#d99e28' : '#dfb976'); }
    c.globalAlpha = 1; c.beginPath(); c.moveTo(-0.31 * W0 + 0.03, -0.9); c.lineTo(-0.47 * W0 + 0.05, -0.2); line(c, 0.035, my ? '#6b5d50' : '#fff6da'); c.restore();
    poly(c, P); line(c, my ? lw * 1.15 : lw, out); if (my) { poly(c, shape(0.028)); line(c, 0.022, C.sumi); }
    // 顔
    if (!o.noface) {
      var ey = -0.75, ex = 0.105, ew = my ? '#fff' : C.sumi; if (my) { dot(c, -ex, ey, 0.062, 0.075); fill(c, ew); dot(c, ex, ey, 0.062, 0.075); fill(c, ew); dot(c, -ex + 0.012, ey + 0.008, 0.03, 0.042); fill(c, C.sumi); dot(c, ex + 0.012, ey + 0.008, 0.03, 0.042); fill(c, C.sumi); }
      else { dot(c, -ex, ey, 0.036, 0.05); fill(c, ew); dot(c, ex, ey, 0.036, 0.05); fill(c, ew); }
      if (o.brow) { c.beginPath(); c.moveTo(-ex - 0.075, ey - 0.13 + (o.brow < 0 ? 0.05 : -0.012)); c.lineTo(-ex + 0.06, ey - 0.13 + (o.brow < 0 ? -0.012 : 0.05)); c.moveTo(ex + 0.075, ey - 0.13 + (o.brow < 0 ? 0.05 : -0.012)); c.lineTo(ex - 0.06, ey - 0.13 + (o.brow < 0 ? -0.012 : 0.05)); line(c, 0.038, my ? '#fff' : C.sumi); }
    }
    kanji(c, o.ch, 0, o.noface && !o.k0 ? -0.5 : -0.42, o.size || (o.noface && !o.k0 ? 0.56 : 0.47), ink, o.bold == null ? 0.022 : o.bold);
  }
  /** たおれて、盤に寝ている駒（拾う物）。真上から見た形 */
  function flat(c, o) { c.save(); c.translate(0, 0.42); c.scale(0.92, 0.86); piece(c, Object.assign({ noface: 1 }, o)); c.restore(); }

  /** 王さま。hachi：はちまきの数　mood：0 ふつう・1 あせり・2 やる気 */
  function king(c, f, hachi, mood) {
    poly(c, shape(0.02)); line(c, 0.24, C.washi); c.beginPath(); c.moveTo(-0.2, -0.05); c.lineTo(0.22, -0.05); line(c, 0.2, C.washi);   // 白いふち（駒の中にいても、見失わない）
    piece(c, { ch: '王', my: 1, leg: f, noface: 1, k0: 1, size: 0.42, bold: 0.03 }); var ey = -0.75, ex = 0.115;
    dot(c, -ex, ey, 0.078, 0.09); fill(c, '#fff'); dot(c, ex, ey, 0.078, 0.09); fill(c, '#fff'); var px = 0.014, py = mood === 1 ? -0.012 : 0.01; dot(c, -ex + px, ey + py, mood === 1 ? 0.028 : 0.04, mood === 1 ? 0.034 : 0.052); fill(c, C.sumi); dot(c, ex + px, ey + py, mood === 1 ? 0.028 : 0.04, mood === 1 ? 0.034 : 0.052); fill(c, C.sumi);
    if (mood !== 0) { c.beginPath(); var b = mood === 1 ? -1 : 1; c.moveTo(-ex - 0.08, ey - 0.125 - 0.02 * b); c.lineTo(-ex + 0.06, ey - 0.125 + 0.035 * b); c.moveTo(ex + 0.08, ey - 0.125 - 0.02 * b); c.lineTo(ex - 0.06, ey - 0.125 + 0.035 * b); line(c, 0.036, '#fff'); }
    if (mood === 1) { c.beginPath(); c.moveTo(0.38, -0.92); c.quadraticCurveTo(0.49, -0.76, 0.39, -0.72); c.quadraticCurveTo(0.29, -0.75, 0.38, -0.92); fill(c, '#bfe4f2'); line(c, 0.02); }
    if (hachi) { poly(c, [[-0.29, -0.98], [0.29, -0.98], [0.315, -0.885], [-0.315, -0.885]]); fill(c, hachi > 1 ? C.shu : C.washi); line(c, 0.028); dot(c, 0, -0.932, 0.042); fill(c, hachi > 1 ? C.washi : C.shu); poly(c, [[-0.3, -0.95], [-0.54, -1.04], [-0.48, -0.92]]); fill(c, hachi > 1 ? C.shu : C.washi); line(c, 0.024); poly(c, [[-0.3, -0.92], [-0.56, -0.86], [-0.44, -0.81]]); fill(c, hachi > 1 ? C.shu : C.washi); line(c, 0.024); }
  }

  // ---------------------------------------------------------------- 墨の筆あと
  /** 横に長い一筆。左が入り、右がはらい。長さ L・太さ w の中に描く */
  function brush(c, L, w, col, seed, dry) {
    var r = seq(seed), n = 9, i, top = [], bot = [], curve = function (p, first) { for (var j = 0; j < p.length; j++) { if (!j) { if (first) c.moveTo(p[0][0], p[0][1]); else c.lineTo(p[0][0], p[0][1]); } else { var a = p[j - 1], b = p[j]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } } c.lineTo(p[p.length - 1][0], p[p.length - 1][1]); };
    for (i = 0; i <= n; i++) { var t = i / n, k = Math.min(1, Math.sqrt(t * 5) * 0.9 + 0.12) * (1 - Math.pow(t, 6) * 0.9); top.push([(-0.5 + t) * L, -w / 2 * k * (0.9 + r() * 0.2)]); bot.push([(-0.5 + t) * L, w / 2 * k * (0.9 + r() * 0.2)]); }
    c.beginPath(); curve(top, 1); curve(bot.reverse(), 0); c.closePath(); fill(c, col);
    if (dry) { c.save(); c.globalCompositeOperation = 'destination-out'; for (i = 0; i < 11; i++) { var y = (r() - 0.5) * w * 0.84, x = L * (r() * 0.3), l = L * (0.12 + r() * 0.34); c.beginPath(); c.moveTo(x, y); c.lineTo(Math.min(L * 0.5, x + l), y + (r() - 0.5) * w * 0.05); line(c, w * (0.012 + r() * 0.03), '#000'); } c.restore(); }
  }
  function splat(c, R, col, seed) { var r = seq(seed), i, n = 17, p = []; for (i = 0; i < n; i++) { var a = i / n * TAU, q = R * (i % 2 ? 0.42 + r() * 0.16 : 0.66 + r() * 0.34); p.push([Math.cos(a) * q, Math.sin(a) * q]); } c.beginPath(); for (i = 0; i <= n; i++) { var A = p[i % n], B = p[(i + 1) % n], mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2; if (!i) c.moveTo(mx, my); else c.quadraticCurveTo(A[0], A[1], mx, my); } fill(c, col); for (i = 0; i < 7; i++) { var a2 = r() * TAU, q2 = R * (0.75 + r() * 0.22); dot(c, Math.cos(a2) * q2, Math.sin(a2) * q2, R * (0.025 + r() * 0.05)); fill(c, col); } }

  // ---------------------------------------------------------------- 手（指先が原点。駒を人さし指と中指ではさむ）
  // kind：jii じいちゃん・ko こども・bu 部長・sen 仙人・mei 名人
  function hand(c, kind, holding) {
    var sk = { jii: ['#e6b98f', '#c08a60'], ko: ['#f7d2ab', '#d9a077'], bu: ['#f2c9a1', '#cf9a70'], sen: ['#d8c9a8', '#a8946c'], mei: ['#f0c8a2', '#c9966c'] }[kind] || [C.skin, C.skinD], w = 0.05, i;
    var sl = { jii: ['#6d7f8f', '#556472'], ko: ['#e8583f', '#fbf3df'], bu: ['#29313d', '#f4f0e6'], sen: ['#efe6cf', '#c9b98f'], mei: ['#4b3f5c', '#d9cfb4'] }[kind];
    c.save(); c.translate(0.1, 0);
    // 袖
    poly(c, [[0.35, -2.5], [1.95, -2.75], [2.65, -5.4], [0.55, -5.4]]); fill(c, sl[0]); line(c, w);
    if (kind === 'ko') for (i = 0; i < 4; i++) { poly(c, [[0.37 + i * 0.05, -2.86 - i * 0.62], [2.02 + i * 0.16, -3.08 - i * 0.62], [2.1 + i * 0.16, -3.36 - i * 0.62], [0.4 + i * 0.05, -3.14 - i * 0.62]]); fill(c, sl[1]); }
    if (kind === 'bu') { poly(c, [[0.33, -2.42], [1.98, -2.68], [2.06, -3.02], [0.37, -2.8]]); fill(c, sl[1]); line(c, w); dot(c, 1.72, -2.86, 0.07); fill(c, C.kin); line(c, 0.03); }
    if (kind === 'jii') for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0.52 + i * 0.27, -2.62 - i * 0.04); c.lineTo(0.72 + i * 0.36, -5.4); line(c, 0.035, sl[1]); }
    if (kind === 'mei') { poly(c, [[0.2, -2.3], [2.15, -2.62], [2.35, -3.3], [0.28, -2.95]]); fill(c, sl[1]); line(c, w); }
    if (kind === 'sen') { poly(c, [[0.1, -2.1], [2.35, -2.5], [2.8, -4.2], [0.15, -3.6]]); fill(c, sl[0]); line(c, w); c.beginPath(); c.moveTo(0.6, -2.3); c.quadraticCurveTo(0.8, -3, 0.7, -3.6); c.moveTo(1.5, -2.42); c.quadraticCurveTo(1.7, -3.1, 1.6, -3.8); line(c, 0.04, sl[1]); }
    // 手のひらと、おりまげた指
    c.beginPath(); c.moveTo(0.42, -2.5); c.bezierCurveTo(0.28, -2.05, 0.2, -1.75, 0.18, -1.35); c.bezierCurveTo(0.5, -1.02, 1.15, -0.95, 1.55, -1.15); c.bezierCurveTo(1.95, -1.4, 2.0, -2.1, 1.85, -2.72); c.closePath(); fill(c, sk[0]); line(c, w);
    for (i = 0; i < 2; i++) { c.save(); c.translate(1.12 + i * 0.36, -1.12 - i * 0.16); c.rotate(-0.25 - i * 0.1); rr(c, -0.2, -0.5, 0.4, 0.78, 0.19); fill(c, sk[0]); line(c, w); c.beginPath(); c.moveTo(-0.1, -0.06); c.quadraticCurveTo(0, -0.02, 0.1, -0.06); line(c, 0.03, sk[1]); c.restore(); }
    // 中指（上）・人さし指（下）：先で駒をはさむ
    c.save(); c.translate(0.62, -1.2); c.rotate(0.42); rr(c, -0.2, -0.5, 0.4, 1.62, 0.2); fill(c, sk[0]); line(c, w); rr(c, -0.115, 0.84, 0.23, 0.22, 0.1); fill(c, '#fde6d2'); line(c, 0.026, sk[1]); c.beginPath(); c.moveTo(-0.1, 0.28); c.quadraticCurveTo(0, 0.34, 0.1, 0.28); line(c, 0.03, sk[1]); c.restore();
    c.save(); c.translate(0.24, -1.32); c.rotate(0.12); rr(c, -0.19, -0.42, 0.38, 1.6, 0.19); fill(c, sk[0]); line(c, w); rr(c, -0.11, 0.9, 0.22, 0.21, 0.1); fill(c, '#fde6d2'); line(c, 0.026, sk[1]); c.beginPath(); c.moveTo(-0.1, 0.3); c.quadraticCurveTo(0, 0.36, 0.1, 0.3); line(c, 0.03, sk[1]); c.restore();
    // 親指
    c.beginPath(); c.moveTo(0.3, -2.05); c.bezierCurveTo(-0.15, -1.85, -0.34, -1.4, -0.3, -0.98); c.bezierCurveTo(-0.28, -0.8, -0.06, -0.8, -0.03, -0.98); c.bezierCurveTo(0, -1.25, 0.15, -1.4, 0.36, -1.55); fill(c, sk[0]); line(c, w);
    if (kind === 'jii' || kind === 'sen') { c.beginPath(); c.moveTo(0.75, -1.9); c.quadraticCurveTo(1, -1.8, 1.3, -1.95); c.moveTo(0.85, -2.15); c.quadraticCurveTo(1.05, -2.08, 1.3, -2.2); line(c, 0.028, sk[1]); }
    if (kind === 'ko') { c.save(); c.translate(1.35, -1.75); c.rotate(-0.5); rr(c, -0.26, -0.09, 0.52, 0.18, 0.08); fill(c, '#f6dfae'); line(c, 0.028); rr(c, -0.09, -0.09, 0.18, 0.18, 0.02); fill(c, '#e6bf83'); c.restore(); }
    if (kind === 'bu') { c.save(); c.translate(1.12, -2.42); c.rotate(-0.16); rr(c, -0.72, -0.12, 1.44, 0.2, 0.04); fill(c, '#3a2d25'); line(c, 0.03); dot(c, -0.05, -0.02, 0.22); fill(c, C.washi); line(c, 0.045); c.beginPath(); c.moveTo(-0.05, -0.02); c.lineTo(-0.05, -0.16); c.moveTo(-0.05, -0.02); c.lineTo(0.05, 0.02); line(c, 0.025); c.restore(); }
    c.restore(); void holding;
  }
  /** ねこの手。右から左へのばした形（つま先が原点の左） */
  function paw(c) {
    var g = '#f4eee2', o = '#e79a4b', w = 0.055; c.beginPath(); c.moveTo(9.5, -0.95); c.lineTo(1.2, -0.82); c.bezierCurveTo(0.5, -1.25, -0.9, -1.35, -1.25, -0.55); c.bezierCurveTo(-1.45, -0.1, -1.4, 0.35, -1.15, 0.7); c.bezierCurveTo(-0.7, 1.35, 0.5, 1.2, 1.2, 0.82); c.lineTo(9.5, 0.95); c.closePath(); fill(c, g); c.save(); c.clip(); [[3, 1.3], [5.2, 1.1], [7.4, 1.4]].forEach(function (b) { c.beginPath(); c.moveTo(b[0], -1.2); c.quadraticCurveTo(b[0] + 0.45, 0, b[0], 1.2); c.lineTo(b[0] + b[1], 1.2); c.quadraticCurveTo(b[0] + b[1] + 0.45, 0, b[0] + b[1], -1.2); c.closePath(); fill(c, o); }); c.restore();
    c.beginPath(); c.moveTo(9.5, -0.95); c.lineTo(1.2, -0.82); c.bezierCurveTo(0.5, -1.25, -0.9, -1.35, -1.25, -0.55); c.bezierCurveTo(-1.45, -0.1, -1.4, 0.35, -1.15, 0.7); c.bezierCurveTo(-0.7, 1.35, 0.5, 1.2, 1.2, 0.82); c.lineTo(9.5, 0.95); line(c, w);
    dot(c, 0.12, 0.02, 0.44, 0.5); fill(c, '#f3a5a0'); line(c, 0.035, '#c9716c'); [[-0.62, -0.68], [-0.88, -0.22], [-0.86, 0.3], [-0.56, 0.72]].forEach(function (p) { dot(c, p[0], p[1], 0.19, 0.21); fill(c, '#f3a5a0'); line(c, 0.03, '#c9716c'); });
  }

  // ---------------------------------------------------------------- 盤に置いてある物
  function onigiri(c) { c.beginPath(); c.moveTo(0, -0.5); c.bezierCurveTo(0.22, -0.5, 0.52, 0.12, 0.46, 0.32); c.quadraticCurveTo(0.42, 0.44, 0, 0.44); c.quadraticCurveTo(-0.42, 0.44, -0.46, 0.32); c.bezierCurveTo(-0.52, 0.12, -0.22, -0.5, 0, -0.5); c.closePath(); fill(c, '#fffaf0'); line(c, 0.05); poly(c, [[-0.2, 0.05], [0.2, 0.05], [0.2, 0.44], [-0.2, 0.44]]); fill(c, '#2c3a2e'); line(c, 0.04); }
  function hako(c) { poly(c, [[-0.46, -0.16], [0, -0.38], [0.46, -0.16], [0, 0.06]]); fill(c, '#e9c98c'); line(c, 0.045); poly(c, [[-0.46, -0.16], [0, 0.06], [0, 0.46], [-0.46, 0.24]]); fill(c, '#d3a861'); line(c, 0.045); poly(c, [[0.46, -0.16], [0, 0.06], [0, 0.46], [0.46, 0.24]]); fill(c, '#b98944'); line(c, 0.045); c.beginPath(); c.moveTo(-0.23, -0.27); c.lineTo(0.23, -0.05); c.lineTo(0.23, 0.35); line(c, 0.075, C.shu); }
  function mikan(c) { dot(c, 0, 0.02, 0.74, 0.7); fill(c, C.mikan); line(c, 0.055); c.save(); c.clip(); dot(c, 0.2, 0.22, 0.74, 0.7); c.globalAlpha = 0.25; line(c, 0.2, '#b9560e'); c.globalAlpha = 1; c.restore(); dot(c, -0.28, -0.26, 0.15, 0.1); fill(c, '#ffc37d'); dot(c, 0.02, -0.12, 0.07); fill(c, '#5d7a31'); line(c, 0.03); [[0.3, 0.1], [-0.1, 0.35], [0.42, -0.2], [-0.42, 0.12], [0.12, 0.5]].forEach(function (p) { dot(c, p[0], p[1], 0.025); fill(c, '#c96a14'); }); }
  function ball(c) { dot(c, 0, 0, 0.56); fill(c, '#79c7bd'); line(c, 0.05); c.save(); dot(c, 0, 0, 0.54); c.clip(); c.beginPath(); c.moveTo(-0.6, 0.1); c.bezierCurveTo(-0.2, -0.35, 0.15, 0.45, 0.6, -0.1); line(c, 0.17, C.shu); c.beginPath(); c.moveTo(-0.6, 0.38); c.bezierCurveTo(-0.1, 0.1, 0.2, 0.7, 0.6, 0.3); line(c, 0.08, C.kin); c.restore(); dot(c, -0.2, -0.24, 0.12, 0.08); fill(c, '#fff'); }

  // ---------------------------------------------------------------- 技の絵
  function flame(c, k) { var s = [[0, 0.04, -0.05], [0.05, -0.05, 0.04], [-0.05, 0.03, 0.05]][k]; c.beginPath(); c.moveTo(-0.34, 0.3); c.bezierCurveTo(-0.56, -0.1, -0.2 + s[0], -0.22, -0.2 + s[1], -0.62); c.bezierCurveTo(0.02, -0.46, 0.04, -0.3, 0.05, -0.2); c.bezierCurveTo(0.16, -0.3, 0.2 + s[2], -0.42, 0.2 + s[0], -0.5); c.bezierCurveTo(0.42, -0.2, 0.52, 0.06, 0.34, 0.3); c.quadraticCurveTo(0, 0.48, -0.34, 0.3); fill(c, C.shu); line(c, 0.045); c.beginPath(); c.moveTo(-0.17, 0.3); c.bezierCurveTo(-0.28, 0.06, -0.06 + s[0], 0, -0.02 + s[1], -0.2); c.bezierCurveTo(0.12, -0.04, 0.26, 0.12, 0.17, 0.3); c.quadraticCurveTo(0, 0.4, -0.17, 0.3); fill(c, '#ffc44d'); }
  function bird(c) { c.beginPath(); c.moveTo(0.5, 0); c.bezierCurveTo(0.2, -0.16, 0, -0.14, -0.1, -0.1); c.bezierCurveTo(-0.1, -0.5, -0.4, -0.62, -0.62, -0.6); c.bezierCurveTo(-0.44, -0.4, -0.5, -0.2, -0.36, -0.04); c.lineTo(-0.72, 0); c.lineTo(-0.36, 0.05); c.bezierCurveTo(-0.5, 0.2, -0.44, 0.42, -0.62, 0.6); c.bezierCurveTo(-0.4, 0.62, -0.1, 0.5, -0.1, 0.1); c.bezierCurveTo(0, 0.14, 0.2, 0.16, 0.5, 0); fill(c, C.shu); line(c, 0.045); dot(c, 0.26, -0.03, 0.035); fill(c, C.kin); }
  function slash(c) { c.beginPath(); c.moveTo(-0.1, -0.62); c.quadraticCurveTo(0.66, 0, -0.1, 0.62); c.quadraticCurveTo(0.3, 0, -0.1, -0.62); fill(c, '#f4f6f4'); line(c, 0.05); c.beginPath(); c.moveTo(-0.34, -0.4); c.quadraticCurveTo(0.08, 0, -0.34, 0.4); line(c, 0.03, 'rgba(36,27,21,.55)'); }
  function bolt(c) { poly(c, [[0.1, -3], [-0.34, -1.35], [0.02, -1.42], [-0.3, 0], [0.42, -1.86], [0.06, -1.76], [0.44, -3]]); fill(c, C.kin); line(c, 0.06); poly(c, [[0.17, -2.8], [-0.12, -1.55], [0.1, -1.6], [-0.08, -0.7], [0.24, -1.68], [0, -1.62], [0.28, -2.8]]); fill(c, '#fff6d5'); }
  function whale(c) { c.beginPath(); c.moveTo(-1.5, 0.35); c.bezierCurveTo(-1.55, -0.65, -0.4, -1.05, 0.35, -0.75); c.bezierCurveTo(0.95, -0.5, 1.2, -0.25, 1.45, -0.6); c.bezierCurveTo(1.5, -0.95, 1.35, -1.15, 1.3, -1.3); c.bezierCurveTo(1.65, -1.2, 1.8, -1.05, 1.85, -0.85); c.bezierCurveTo(2.0, -1.0, 2.25, -1.02, 2.45, -0.95); c.bezierCurveTo(2.3, -0.6, 2.05, -0.4, 1.8, -0.3); c.bezierCurveTo(1.5, 0.35, 0.8, 0.75, -0.3, 0.78); c.bezierCurveTo(-1.0, 0.8, -1.45, 0.75, -1.5, 0.35); fill(c, C.ai); c.save(); c.clip(); c.beginPath(); c.moveTo(-1.6, 0.42); c.bezierCurveTo(-0.6, 0.35, 0.2, 0.5, 1.2, 0.35); c.lineTo(1.2, 1.2); c.lineTo(-1.6, 1.2); fill(c, '#e9ecdf'); for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-1.4 + i * 0.12, 0.5 + i * 0.07); c.quadraticCurveTo(-0.6, 0.45 + i * 0.09, 0.5, 0.55 + i * 0.05); line(c, 0.025, '#a9b5ad'); } c.restore(); c.beginPath(); c.moveTo(-1.5, 0.35); c.bezierCurveTo(-1.55, -0.65, -0.4, -1.05, 0.35, -0.75); c.bezierCurveTo(0.95, -0.5, 1.2, -0.25, 1.45, -0.6); c.bezierCurveTo(1.5, -0.95, 1.35, -1.15, 1.3, -1.3); c.bezierCurveTo(1.65, -1.2, 1.8, -1.05, 1.85, -0.85); c.bezierCurveTo(2.0, -1.0, 2.25, -1.02, 2.45, -0.95); c.bezierCurveTo(2.3, -0.6, 2.05, -0.4, 1.8, -0.3); c.bezierCurveTo(1.5, 0.35, 0.8, 0.75, -0.3, 0.78); c.bezierCurveTo(-1.0, 0.8, -1.45, 0.75, -1.5, 0.35); line(c, 0.07); dot(c, -1.02, 0.12, 0.07); fill(c, '#fff'); dot(c, -1.0, 0.13, 0.036); fill(c, C.sumi); c.beginPath(); c.moveTo(-0.45, 0.35); c.bezierCurveTo(-0.3, 0.8, 0, 0.95, 0.2, 0.95); c.bezierCurveTo(0.12, 0.7, 0.05, 0.45, 0, 0.35); fill(c, '#244a63'); line(c, 0.05); kanji(c, '鯨', 0.15, -0.2, 0.62, '#f6ecd2', 0.03); }
  function jaw(c) { c.beginPath(); c.moveTo(-1.05, -0.05); c.bezierCurveTo(-1.1, -0.85, -0.4, -1.02, 0, -1.02); c.bezierCurveTo(0.4, -1.02, 1.1, -0.85, 1.05, -0.05); c.lineTo(0.84, -0.2); c.bezierCurveTo(0.8, -0.62, 0.4, -0.74, 0, -0.74); c.bezierCurveTo(-0.4, -0.74, -0.8, -0.62, -0.84, -0.2); c.closePath(); fill(c, C.kin); line(c, 0.05); for (var i = -3; i <= 3; i++) { var a = i * 0.36, x = Math.sin(a) * 0.86, y = -0.42 - Math.cos(a) * 0.34; c.save(); c.translate(x, y); c.rotate(a * 0.8); poly(c, [[-0.13, 0], [0.13, 0], [0, i === 2 || i === -2 ? 0.46 : 0.28]]); fill(c, '#fffaf0'); line(c, 0.035); c.restore(); } }
  function ryu(c) { // 竜の頭（右むき）
    c.beginPath(); c.moveTo(-0.62, -0.5); c.bezierCurveTo(-0.1, -0.72, 0.4, -0.55, 0.62, -0.28); c.bezierCurveTo(0.95, -0.24, 1.02, 0, 0.86, 0.16); c.bezierCurveTo(0.5, 0.2, 0.4, 0.42, 0.05, 0.5); c.bezierCurveTo(-0.3, 0.58, -0.55, 0.5, -0.62, 0.5); c.closePath(); fill(c, C.urushi); line(c, 0.07, C.kin); poly(c, [[-0.2, -0.56], [-0.62, -1.0], [0.06, -0.62]]); fill(c, C.kin); line(c, 0.035); poly(c, [[-0.3, 0.52], [-0.72, 0.86], [-0.06, 0.52]]); fill(c, C.kin); line(c, 0.035); dot(c, 0.4, -0.2, 0.09); fill(c, '#fff'); dot(c, 0.43, -0.19, 0.045); fill(c, C.shu); c.beginPath(); c.moveTo(0.82, -0.12); c.bezierCurveTo(1.05, -0.5, 0.75, -0.75, 0.55, -0.85); c.moveTo(0.8, 0.14); c.bezierCurveTo(1.0, 0.5, 0.7, 0.72, 0.5, 0.8); line(c, 0.045, C.shu); kanji(c, '竜', -0.17, 0.0, 0.56, C.shu, 0.03);
  }
  function ear(c, k) { // 象の耳と鼻（駒のうしろに置く）
    c.save(); c.translate(0, -0.62); c.beginPath(); c.moveTo(-0.3, -0.24); c.bezierCurveTo(-0.95, -0.55, -1.0, 0.2, -0.4, 0.26); c.closePath(); fill(c, k ? '#4a4038' : '#dcb878'); line(c, 0.045, k ? C.kin : C.sumi); c.beginPath(); c.moveTo(0.3, -0.24); c.bezierCurveTo(0.95, -0.55, 1.0, 0.2, 0.4, 0.26); c.closePath(); fill(c, k ? '#4a4038' : '#dcb878'); line(c, 0.045, k ? C.kin : C.sumi); c.restore();
  }

  // ---------------------------------------------------------------- 道具・おやつの絵（-0.5〜0.5 の中に描く）
  var ICON = {
    sensu: function (c) { c.save(); c.translate(0, 0.36); for (var i = 0; i < 7; i++) { var a = -1.15 + i * 0.33, b = a + 0.33; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a) * 0.8, -Math.cos(a) * 0.8); c.lineTo(Math.sin(b) * 0.8, -Math.cos(b) * 0.8); c.closePath(); fill(c, i % 2 ? C.washi : '#efe2c0'); line(c, 0.025); } c.beginPath(); c.arc(0, 0, 0.8, -PI / 2 - 1.15, -PI / 2 + 1.16); line(c, 0.05); dot(c, 0.02, -0.55, 0.15); fill(c, C.shu); dot(c, 0, 0, 0.05); fill(c, C.sumi); c.restore(); },
    tokei: function (c) { c.beginPath(); c.moveTo(0, -0.38); c.bezierCurveTo(0.3, -0.6, 0.5, -0.3, 0.42, -0.1); line(c, 0.045, '#b98b2a'); dot(c, 0, 0.06, 0.38); fill(c, C.kin); line(c, 0.05); dot(c, 0, 0.06, 0.28); fill(c, C.washi); line(c, 0.03); rr(c, -0.07, -0.43, 0.14, 0.12, 0.04); fill(c, C.kin); line(c, 0.035); c.beginPath(); c.moveTo(0, 0.06); c.lineTo(0, -0.12); c.moveTo(0, 0.06); c.lineTo(0.13, 0.12); line(c, 0.045); },
    zabuton: function (c) { c.beginPath(); c.moveTo(-0.44, -0.14); c.quadraticCurveTo(0, -0.24, 0.44, -0.14); c.quadraticCurveTo(0.38, 0.08, 0.46, 0.28); c.quadraticCurveTo(0, 0.38, -0.46, 0.28); c.quadraticCurveTo(-0.38, 0.08, -0.44, -0.14); fill(c, '#7b5a9a'); line(c, 0.05); dot(c, 0, 0.06, 0.05); fill(c, C.kin); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (p) { c.beginPath(); c.moveTo(p[0] * 0.44, 0.07 + p[1] * 0.2); c.lineTo(p[0] * 0.52, 0.07 + p[1] * 0.3); line(c, 0.05, C.kin); }); },
    haori: function (c) { poly(c, [[-0.16, -0.4], [0.16, -0.4], [0.48, -0.22], [0.48, 0.14], [0.24, 0.14], [0.24, 0.42], [-0.24, 0.42], [-0.24, 0.14], [-0.48, 0.14], [-0.48, -0.22]]); fill(c, '#33475c'); line(c, 0.05); poly(c, [[-0.09, -0.4], [0.09, -0.4], [0.06, 0.42], [-0.06, 0.42]]); fill(c, C.washi); line(c, 0.03); c.beginPath(); c.moveTo(-0.08, 0.04); c.lineTo(0.08, 0.04); line(c, 0.05, '#fff'); dot(c, 0, 0.09, 0.05); fill(c, '#fff'); line(c, 0.02); dot(c, -0.3, -0.08, 0.05); fill(c, C.washi); dot(c, 0.3, -0.08, 0.05); fill(c, C.washi); },
    setta: function (c) { [-0.2, 0.2].forEach(function (x) { c.save(); c.translate(x, 0); c.beginPath(); c.ellipse(0, 0, 0.17, 0.42, 0, 0, TAU); fill(c, '#dcc48d'); line(c, 0.045); c.beginPath(); c.moveTo(-0.14, 0.06); c.quadraticCurveTo(-0.02, -0.08, 0, -0.24); c.quadraticCurveTo(0.02, -0.08, 0.14, 0.06); line(c, 0.055, C.shu); c.restore(); }); },
    fukuro: function (c) { c.beginPath(); c.moveTo(-0.16, -0.2); c.bezierCurveTo(-0.55, 0.05, -0.46, 0.44, 0, 0.44); c.bezierCurveTo(0.46, 0.44, 0.55, 0.05, 0.16, -0.2); c.closePath(); fill(c, '#a8433a'); line(c, 0.05); c.beginPath(); c.moveTo(-0.26, -0.42); c.quadraticCurveTo(-0.1, -0.3, 0, -0.4); c.quadraticCurveTo(0.1, -0.3, 0.26, -0.42); c.quadraticCurveTo(0.2, -0.28, 0.16, -0.2); c.lineTo(-0.16, -0.2); c.quadraticCurveTo(-0.2, -0.28, -0.26, -0.42); fill(c, '#c55b4f'); line(c, 0.045); c.beginPath(); c.moveTo(-0.18, -0.19); c.lineTo(0.18, -0.19); line(c, 0.065, C.kin); kanji(c, '駒', 0, 0.14, 0.34, C.washi, 0.01); },
    josho: function (c) { poly(c, [[-0.32, -0.42], [0.3, -0.42], [0.36, -0.36], [0.36, 0.42], [-0.32, 0.42]]); fill(c, '#44624a'); line(c, 0.05); rr(c, -0.2, -0.32, 0.17, 0.5, 0.01); fill(c, C.washi); line(c, 0.022); kanji(c, '定', -0.115, -0.2, 0.14, C.sumi); kanji(c, '跡', -0.115, -0.04, 0.14, C.sumi); for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0.24, -0.32 + i * 0.2); c.lineTo(0.36, -0.32 + i * 0.2); line(c, 0.028, C.washi); } },
    megane: function (c) { c.beginPath(); c.moveTo(-0.46, -0.06); c.lineTo(-0.5, -0.2); c.moveTo(0.46, -0.06); c.lineTo(0.5, -0.2); line(c, 0.05); dot(c, -0.24, 0.02, 0.2); fill(c, 'rgba(210,235,240,.85)'); line(c, 0.06); dot(c, 0.24, 0.02, 0.2); fill(c, 'rgba(210,235,240,.85)'); line(c, 0.06); c.beginPath(); c.moveTo(-0.05, -0.02); c.quadraticCurveTo(0, -0.08, 0.05, -0.02); line(c, 0.05); c.beginPath(); c.moveTo(-0.32, 0.08); c.lineTo(-0.18, -0.08); c.moveTo(0.16, 0.08); c.lineTo(0.3, -0.08); line(c, 0.035, '#fff'); },
    kyosoku: function (c) { c.beginPath(); c.moveTo(-0.46, -0.14); c.quadraticCurveTo(0, -0.38, 0.46, -0.14); c.quadraticCurveTo(0.48, 0, 0.4, 0.02); c.quadraticCurveTo(0, -0.14, -0.4, 0.02); c.quadraticCurveTo(-0.48, 0, -0.46, -0.14); fill(c, '#8b3f3a'); line(c, 0.05); [[-0.34], [0.34]].forEach(function (p) { poly(c, [[p[0] - 0.05, 0.0], [p[0] + 0.05, 0.0], [p[0] + 0.09, 0.34], [p[0] - 0.09, 0.34]]); fill(c, '#5a3a26'); line(c, 0.04); }); },
    ocha: function (c) { c.beginPath(); c.moveTo(-0.3, -0.18); c.lineTo(-0.24, 0.38); c.quadraticCurveTo(0, 0.46, 0.24, 0.38); c.lineTo(0.3, -0.18); c.closePath(); fill(c, '#7d9a8c'); line(c, 0.05); dot(c, 0, -0.18, 0.3, 0.1); fill(c, '#a9bf6a'); line(c, 0.045); c.beginPath(); c.moveTo(-0.1, -0.32); c.quadraticCurveTo(-0.18, -0.4, -0.08, -0.5); c.moveTo(0.1, -0.32); c.quadraticCurveTo(0.02, -0.4, 0.12, -0.5); line(c, 0.035, C.hai); },
    // おやつ
    shortcake: function (c) { poly(c, [[-0.44, 0.02], [0.3, -0.2], [0.46, 0.02], [0.46, 0.34], [-0.44, 0.34]]); fill(c, '#fffaf0'); line(c, 0.045); poly(c, [[-0.44, 0.1], [0.46, 0.1], [0.46, 0.18], [-0.44, 0.18]]); fill(c, '#f6cf7e'); poly(c, [[-0.44, 0.24], [0.46, 0.24], [0.46, 0.34], [-0.44, 0.34]]); fill(c, '#f6cf7e'); c.beginPath(); c.moveTo(-0.44, 0.21); c.lineTo(0.46, 0.21); line(c, 0.04, C.shu); poly(c, [[-0.44, 0.02], [0.3, -0.2], [0.46, 0.02], [0.46, 0.34], [-0.44, 0.34]]); line(c, 0.045); c.beginPath(); c.moveTo(0.06, -0.46); c.bezierCurveTo(0.32, -0.44, 0.24, -0.12, 0.08, -0.1); c.bezierCurveTo(-0.1, -0.12, -0.18, -0.44, 0.06, -0.46); fill(c, C.shu); line(c, 0.04); dot(c, 0.02, -0.3, 0.015); fill(c, C.kin); dot(c, 0.13, -0.26, 0.015); fill(c, C.kin); },
    daifuku: function (c) { c.beginPath(); c.moveTo(-0.44, 0.22); c.bezierCurveTo(-0.5, -0.3, 0.5, -0.3, 0.44, 0.22); c.quadraticCurveTo(0, 0.36, -0.44, 0.22); fill(c, '#f7f1e6'); line(c, 0.05); [[-0.2, -0.02], [0.08, -0.1], [0.26, 0.08], [-0.02, 0.12]].forEach(function (p) { dot(c, p[0], p[1], 0.055, 0.045); fill(c, '#5b3140'); }); },
    fruit: function (c) { dot(c, 0, 0.26, 0.47, 0.13); fill(c, '#e7edf0'); line(c, 0.045); dot(c, -0.2, 0.06, 0.2); fill(c, C.mikan); line(c, 0.04); dot(c, 0.2, 0.02, 0.22, 0.2); fill(c, '#b7cf6a'); line(c, 0.04); for (var i = 0; i < 5; i++) { dot(c, -0.08 + (i % 3) * 0.12, -0.24 + (i > 2 ? 0.12 : 0), 0.075); fill(c, '#6a4a86'); line(c, 0.028); } dot(c, 0.34, -0.1, 0.09); fill(c, C.shu); line(c, 0.03); },
    dango: function (c) { c.beginPath(); c.moveTo(-0.46, 0.4); c.lineTo(0.42, -0.42); line(c, 0.05, '#b98944'); [[-0.2, 0.17], [0.02, -0.04], [0.24, -0.25]].forEach(function (p) { dot(c, p[0], p[1], 0.17); fill(c, '#fbeecb'); line(c, 0.045); c.beginPath(); c.arc(p[0], p[1], 0.13, -2.7, 0.2); line(c, 0.09, '#b5651d'); }); },
    purin: function (c) { dot(c, 0, 0.32, 0.46, 0.1); fill(c, '#e7edf0'); line(c, 0.04); poly(c, [[-0.24, -0.2], [0.24, -0.2], [0.35, 0.28], [-0.35, 0.28]]); fill(c, '#f7cf62'); line(c, 0.05); c.beginPath(); c.moveTo(-0.24, -0.2); c.lineTo(-0.27, -0.02); c.quadraticCurveTo(-0.2, 0.1, -0.12, -0.02); c.quadraticCurveTo(0, 0.12, 0.1, -0.03); c.quadraticCurveTo(0.2, 0.06, 0.275, -0.04); c.lineTo(0.24, -0.2); fill(c, '#7a3f1a'); line(c, 0.03); dot(c, 0, -0.21, 0.24, 0.06); fill(c, '#7a3f1a'); line(c, 0.035); },
    soda: function (c) { poly(c, [[-0.27, -0.22], [0.27, -0.22], [0.2, 0.44], [-0.2, 0.44]]); fill(c, '#5dbb7e'); line(c, 0.05); dot(c, -0.05, 0.14, 0.03); fill(c, '#d8f2dc'); dot(c, 0.08, 0.0, 0.025); fill(c, '#d8f2dc'); dot(c, 0.04, 0.28, 0.025); fill(c, '#d8f2dc'); dot(c, 0, -0.26, 0.23, 0.17); fill(c, '#fffaf0'); line(c, 0.045); dot(c, 0.12, -0.4, 0.075); fill(c, C.shu); line(c, 0.03); c.beginPath(); c.moveTo(-0.1, -0.3); c.lineTo(-0.2, -0.5); line(c, 0.05, C.shu); },
    unaju: function (c) { rr(c, -0.44, -0.28, 0.88, 0.6, 0.05); fill(c, '#2b1712'); line(c, 0.05); rr(c, -0.37, -0.21, 0.74, 0.46, 0.03); fill(c, '#fffaf0'); [-0.2, 0.05].forEach(function (y) { rr(c, -0.35, y, 0.7, 0.2, 0.06); fill(c, '#a55420'); line(c, 0.03); c.beginPath(); c.moveTo(-0.3, y + 0.1); c.lineTo(0.3, y + 0.1); line(c, 0.025, '#e0a15c'); }); },
    taiyaki: function (c) { c.beginPath(); c.moveTo(-0.46, 0.02); c.bezierCurveTo(-0.3, -0.3, 0.05, -0.32, 0.2, -0.08); c.lineTo(0.46, -0.28); c.quadraticCurveTo(0.36, 0, 0.46, 0.28); c.lineTo(0.2, 0.1); c.bezierCurveTo(0.05, 0.32, -0.3, 0.32, -0.46, 0.02); fill(c, '#d8934a'); line(c, 0.05); dot(c, -0.28, -0.05, 0.035); fill(c, C.sumi); c.beginPath(); c.arc(-0.24, 0.02, 0.16, -1.1, 1.1); c.moveTo(0.0, -0.1); c.arc(-0.04, 0.02, 0.12, -1.1, 1.1); c.moveTo(0.12, -0.05); c.arc(0.08, 0.02, 0.09, -1, 1); line(c, 0.028, '#8f5420'); },
    onigiri: function (c) { c.save(); c.scale(0.92, 0.92); onigiri(c); c.restore(); },
    oil: function (c) { c.beginPath(); c.moveTo(0, -0.46); c.bezierCurveTo(0.1, -0.2, 0.32, 0, 0.32, 0.17); c.bezierCurveTo(0.32, 0.5, -0.32, 0.5, -0.32, 0.17); c.bezierCurveTo(-0.32, 0, -0.1, -0.2, 0, -0.46); fill(c, '#f0c04a'); line(c, 0.05); c.beginPath(); c.moveTo(-0.17, 0.12); c.quadraticCurveTo(-0.18, 0.28, -0.04, 0.33); line(c, 0.05, '#fff3c9'); }
  };

  /** 拾うとパワーアップがたまる物。k：0 金のつぶ・1 金の小さな駒・2 金の小さな駒に「＋」 */
  function gem(c, k) {
    if (!k) { dot(c, 0, 0, 0.2); fill(c, C.kin); line(c, 0.075); dot(c, -0.06, -0.07, 0.05); fill(c, '#fff6d2'); return; }
    poly(c, [[0, -0.34], [0.21, -0.24], [0.29, 0.3], [-0.29, 0.3], [-0.21, -0.24]]); fill(c, C.kin); line(c, 0.085); c.beginPath(); c.moveTo(-0.15, -0.18); c.lineTo(0, -0.25); line(c, 0.04, '#fff6d2');
    if (k === 2) { c.fillStyle = C.sumi; c.fillRect(-0.15, 0.005, 0.3, 0.09); c.fillRect(-0.045, -0.1, 0.09, 0.3); }
  }
  root.Art = { gem: gem, C: C, FACE: FACE, HEAD: HEAD, piece: piece, flat: flat, king: king, brush: brush, splat: splat, hand: hand, paw: paw, onigiri: onigiri, hako: hako, mikan: mikan, ball: ball, flame: flame, bird: bird, slash: slash, bolt: bolt, whale: whale, jaw: jaw, ryu: ryu, ear: ear, ICON: ICON, kanji: kanji, line: line, fill: fill, poly: poly, dot: dot, rr: rr, seq: seq };
})(typeof self !== 'undefined' ? self : this);
