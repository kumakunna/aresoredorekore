/* draw.js — まだ詰んでない：盤の上を描く
 *
 * sim.js の今の形を読んで、1コマ分を並べる。遊びの決まりは、ここには書かない。
 * sim.ev（起こったこと）から、かけら・墨・ゆれを作る。
 */
(function (root) {
  'use strict';
  var A = root.Art, C = A.C, D = root.TD, K = D.K, KD = D.KINDS, PI = Math.PI, TAU = PI * 2, SH = root.Sim.SH;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  var SHU = rgb(C.shu), SUMI = rgb(C.sumi), WASHI = rgb(C.washi), KIN = rgb(C.kin);

  // ================================================================ 盤の絵（9×9マスが、どこまでも続く）
  var LOOK = {
    engawa: { base: '#dcaa5f', grain: ['#c98f42', '#e8bf7c'], line: 'rgba(78,48,18,.62)', decor: 'leaf', over: 'komorebi', hand: 'jii' },
    kyoshitsu: { base: '#a9c6a0', grain: ['#9dbb94', '#b6d0ae'], line: 'rgba(40,74,52,.55)', decor: 'kesikasu', over: '', hand: 'ko', mat: 1 },
    kotatsu: { base: '#d6a083', grain: ['#c98c6d', '#e0b096'], line: 'rgba(96,44,28,.5)', decor: 'kawa', over: '', hand: '', plaid: 1 },
    bushitsu: { base: '#9db4bd', grain: ['#90a8b2', '#abc0c8'], line: 'rgba(32,52,66,.55)', decor: 'memo', over: 'mado', hand: 'bu', desk: 1 },
    kura: { base: '#cdbd98', grain: ['#bfae87', '#d8caa8'], line: 'rgba(120,58,40,.42)', decor: 'sumi', over: 'akari', hand: 'sen', paper: 1 },
    meijin: { base: '#e6c98f', grain: ['#d8b777', '#efd7a6'], line: 'rgba(60,40,18,.7)', decor: '', over: 'yuki', hand: 'mei' },
    sennichi: { base: '#c2a7b0', grain: ['#b3969f', '#cfb7bf'], line: 'rgba(72,40,56,.55)', decor: 'hoshi', over: '', hand: 'mei' }
  };
  function board(id) {
    var L = LOOK[id] || LOOK.engawa, N = 1024, u = N / 9, cv = document.createElement('canvas'); cv.width = cv.height = N; var c = cv.getContext('2d'), r = A.seq(id.charCodeAt(0) * 91 + id.length * 7), i, j, y; c.fillStyle = L.base; c.fillRect(0, 0, N, N);
    if (L.plaid) { for (i = 0; i < 9; i++) { c.fillStyle = 'rgba(150,62,44,.13)'; c.fillRect(i * u + u * 0.18, 0, u * 0.64, N); c.fillRect(0, i * u + u * 0.18, N, u * 0.64); c.fillStyle = 'rgba(255,240,214,.16)'; c.fillRect(i * u + u * 0.46, 0, u * 0.08, N); c.fillRect(0, i * u + u * 0.46, N, u * 0.08); } }
    else for (i = 0; i < (L.mat ? 0 : L.paper ? 90 : 46); i++) {
      var x0 = r() * N, a1 = (L.desk ? 5 : 12) * r(), a2 = 5 * r(), f1 = 1 + Math.floor(r() * 2), f2 = 2 + Math.floor(r() * 3), p1 = r() * TAU, p2 = r() * TAU, w = L.paper ? 1 + r() : 1 + r() * (i % 5 ? 3 : 10), col = L.grain[i % 2]; if (L.paper) { c.globalAlpha = 0.35; var X = r() * N, Y = r() * N, an = r() * PI, ln = 20 + r() * 50; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(an) * ln * 0.5 + 8, Y + Math.sin(an) * ln * 0.5, X + Math.cos(an) * ln, Y + Math.sin(an) * ln); A.line(c, w, col); c.globalAlpha = 1; continue; }
      c.globalAlpha = 0.28 + r() * 0.3; for (j = -1; j <= 1; j++) { c.beginPath(); for (y = 0; y <= N; y += 32) { var xx = x0 + j * N + a1 * Math.sin(y / N * TAU * f1 + p1) + a2 * Math.sin(y / N * TAU * f2 + p2); if (y) c.lineTo(xx, y); else c.moveTo(xx, y); } A.line(c, w, col); } c.globalAlpha = 1;
    }
    // 線と星。9マスごとの線は太い（1枚の盤のはし）
    c.strokeStyle = L.line; for (i = 0; i <= 9; i++) { c.lineWidth = i % 9 ? 2.6 : 5.6; c.beginPath(); c.moveTo(i * u, 0); c.lineTo(i * u, N); c.moveTo(0, i * u); c.lineTo(N, i * u); c.stroke(); } c.fillStyle = L.line; [3, 6].forEach(function (a) { [3, 6].forEach(function (b) { c.beginPath(); c.arc(a * u, b * u, 7.5, 0, TAU); c.fill(); }); }); return cv;
  }

  // ================================================================ アトラス（使う絵の一覧）
  function atlasList(stageId, kinds) {
    var L = [], add = function (id, x, y, w, h, f, q) { L.push({ id: id, x: x, y: y, w: w, h: h, f: f, q: q || 1 }); }, brow = { kyo: 1, gin: 1, kaku: 1, hi: 1, hyo: 1, to: 1 }, f, look = LOOK[stageId] || LOOK.engawa;
    add('white', -0.5, -0.5, 1, 1, function (c) { c.fillStyle = '#fff'; c.fillRect(-1, -1, 2, 2); }, 0.2);
    kinds.forEach(function (id) { var k = KD[K[id]], q = k.big ? 1.9 : k.sz > 1.3 ? 1.5 : 1; for (f = 0; f < 3; f++) (function (f) { add('e' + k.i + f, k.id === 'zo' ? -0.86 : -0.56, -1.2, k.id === 'zo' ? 1.72 : 1.12, 1.32, function (c) { if (k.id === 'zo') A.ear(c, 0); A.piece(c, { ch: k.ch, red: k.red, leg: f, brow: brow[k.id] || 0 }); }, q); })(f); add('f' + k.i, -0.52, -0.56, 1.04, 1.12, function (c) { A.flat(c, { ch: k.ch === '玉' ? '王' : k.ch, my: 1, ink: k.red ? '#ff6a55' : null }); }, k.big ? 1.3 : 0.8); });
    D.WEAPONS.forEach(function (w) { var z = w.id === 'zo'; [0, 1].forEach(function (p) { add((p ? 'n' : 'm') + w.id, z ? -0.86 : -0.56, -1.2, z ? 1.72 : 1.12, 1.32, function (c) { if (z) A.ear(c, 1); A.piece(c, { ch: p ? w.pro.ch : w.ch, my: w.id !== 'kin', kin: w.id === 'kin', red: p, ink: p ? '#ff6a55' : null, leg: 0 }); }, z || w.id === 'hi' ? 1.35 : 0.9); }); });
    for (f = 0; f < 3; f++) for (var h = 0; h < 3; h++) for (var m = 0; m < 3; m++) (function (f, h, m) { add('k' + f + h + m, -0.66, -1.26, 1.3, 1.44, function (c) { A.king(c, f, h, m); }, 1.15); })(f, h, m);
    add('shadow', -0.5, -0.25, 1, 0.5, function (c) { A.dot(c, 0, 0, 0.44, 0.17); c.fillStyle = 'rgba(40,24,10,.3)'; c.fill(); }, 0.6);
    [0, 1, 2].forEach(function (k) { add('gem' + k, -0.42, -0.42, 0.84, 0.84, function (c) { A.gem(c, k); }, 1.1); });
    add('ring', -1.1, -1.1, 2.2, 2.2, function (c) { A.dot(c, 0, 0, 1); A.line(c, 0.07, '#fff'); }, 1); add('disc', -1.05, -1.05, 2.1, 2.1, function (c) { A.dot(c, 0, 0, 1); A.fill(c, '#fff'); }, 0.7);
    add('danger', -1.1, -1.1, 2.2, 2.2, function (c) { c.save(); A.dot(c, 0, 0, 1); c.clip(); c.fillStyle = 'rgba(216,56,43,.3)'; c.fillRect(-2, -2, 4, 4); for (var i = -8; i < 9; i++) { c.beginPath(); c.moveTo(i * 0.26 - 1, -1.1); c.lineTo(i * 0.26 + 1.2, 1.1); A.line(c, 0.055, 'rgba(216,56,43,.55)'); } c.restore(); A.dot(c, 0, 0, 1); A.line(c, 0.08, C.shu); }, 0.9);
    add('stripe', -0.5, -0.5, 1, 1, function (c) { c.fillStyle = 'rgba(216,56,43,.28)'; c.fillRect(-1, -1, 2, 2); for (var i = -2; i < 3; i++) { A.poly(c, [[i * 0.5 - 0.5, 0.6], [i * 0.5 - 0.22, 0.6], [i * 0.5 + 0.5, -0.6], [i * 0.5 + 0.22, -0.6]]); A.fill(c, 'rgba(216,56,43,.4)'); } }, 0.8);
    add('ink', -2.05, -0.32, 4.1, 0.64, function (c) { A.brush(c, 4, 0.56, C.sumi, 5, 1); }, 0.9); add('inkr', -2.05, -0.32, 4.1, 0.64, function (c) { A.brush(c, 4, 0.56, C.shu, 11, 1); }, 0.9);
    [3, 8, 14].forEach(function (s, i) { add('splat' + i, -1.05, -1.05, 2.1, 2.1, function (c) { A.splat(c, 1, C.sumi, s); }, 0.7); }); add('splatr', -1.05, -1.05, 2.1, 2.1, function (c) { A.splat(c, 1, C.shu, 6); }, 0.6);
    add('puff', -0.55, -0.55, 1.1, 1.1, function (c) { [[0, 0.02, 0.32], [-0.26, 0.1, 0.2], [0.27, 0.08, 0.21], [-0.1, -0.2, 0.22], [0.16, -0.17, 0.2]].forEach(function (p) { A.dot(c, p[0], p[1], p[2]); A.fill(c, '#fffaf0'); }); }, 0.6);
    add('chip0', -0.16, -0.12, 0.32, 0.24, function (c) { A.poly(c, [[-0.12, -0.05], [0.1, -0.08], [0.13, 0.04], [-0.09, 0.07]]); A.fill(c, C.ki); A.line(c, 0.03); }, 1); add('chip1', -0.16, -0.12, 0.32, 0.24, function (c) { A.poly(c, [[-0.12, 0.05], [0, -0.09], [0.12, 0.06]]); A.fill(c, C.kiD); A.line(c, 0.03); }, 1); add('drop', -0.16, -0.16, 0.32, 0.32, function (c) { A.dot(c, 0, 0, 0.11); A.fill(c, C.sumi); }, 0.8);
    add('hit', -0.75, -0.75, 1.5, 1.5, function (c) { var i, p = []; for (i = 0; i < 16; i++) { var a = i / 16 * TAU, q = i % 2 ? 0.26 : i % 4 ? 0.48 : 0.7; p.push([Math.cos(a) * q, Math.sin(a) * q]); } A.poly(c, p); A.fill(c, '#fffaf0'); A.line(c, 0.05); }, 0.9);
    add('burst', -2.1, -2.1, 4.2, 4.2, function (c) { var r = A.seq(77); for (var i = 0; i < 26; i++) { var a = i / 26 * TAU + (r() - 0.5) * 0.14, q0 = 1.0 + r() * 0.25, q1 = 1.6 + r() * 0.45, w = 0.035 + r() * 0.04; A.poly(c, [[Math.cos(a - w) * q1, Math.sin(a - w) * q1], [Math.cos(a) * q0, Math.sin(a) * q0], [Math.cos(a + w) * q1, Math.sin(a + w) * q1]]); A.fill(c, C.sumi); } }, 0.6);
    add('rays', -1.1, -1.1, 2.2, 2.2, function (c) { for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; A.poly(c, [[0, 0], [Math.cos(a - 0.2) * 1.05, Math.sin(a - 0.2) * 1.05], [Math.cos(a + 0.2) * 1.05, Math.sin(a + 0.2) * 1.05]]); A.fill(c, 'rgba(255,214,92,.7)'); } }, 0.6);
    [0, 1, 2].forEach(function (i) { add('flame' + i, -0.62, -0.72, 1.24, 1.24, function (c) { A.flame(c, i); }, 0.9); }); add('bird', -0.78, -0.68, 1.36, 1.36, A.bird, 0.9); add('bolt', -0.46, -3.1, 0.96, 3.2, A.bolt, 0.9); add('whale', -1.65, -1.42, 4.2, 2.46, A.whale, 1); add('jaw', -1.16, -1.12, 2.32, 1.2, A.jaw, 1.2); add('ryu', -0.8, -1.05, 1.95, 2.0, A.ryu, 1.1);
    add('scale', -0.5, -0.5, 1, 1, function (c) { A.dot(c, 0, 0, 0.4); A.fill(c, C.urushi); A.line(c, 0.08, C.kin); c.beginPath(); c.arc(-0.06, 0, 0.2, -1.2, 1.2); A.line(c, 0.05, C.kin); }, 1); add('wave', -1.1, -1.1, 2.2, 2.2, function (c) { for (var i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU); [0.3, 0.2, 0.1].forEach(function (q, j) { c.beginPath(); c.arc(0.76, 0, q, -PI / 2, PI / 2); if (!j) A.fill(c, '#f4f6ee'); A.line(c, 0.045, C.ai); }); c.restore(); } }, 0.9);
    add('foot', -0.6, -0.6, 1.2, 1.2, function (c) { A.dot(c, 0, 0.06, 0.4, 0.34); A.fill(c, 'rgba(36,27,21,.5)'); [-0.26, 0, 0.26].forEach(function (x) { A.dot(c, x, -0.34, 0.1, 0.09); A.fill(c, 'rgba(36,27,21,.5)'); }); }, 0.6); add('track', -0.5, -0.4, 1, 0.8, function (c) { [-0.24, 0.24].forEach(function (y) { c.beginPath(); c.moveTo(-0.6, y); c.lineTo(0.6, y); A.line(c, 0.1, 'rgba(36,27,21,.35)'); }); }, 0.5);
    add('onigiri', -0.58, -0.6, 1.16, 1.14, A.onigiri, 0.9); add('hako', -0.56, -0.5, 1.12, 1.06, A.hako, 0.9); add('mikan', -0.86, -0.78, 1.72, 1.6, A.mikan, 1); add('ball', -0.66, -0.66, 1.32, 1.32, A.ball, 1);
    add('stun', -0.45, -0.2, 0.9, 0.4, function (c) { [-0.28, 0, 0.28].forEach(function (x, i) { var p = [], j; for (j = 0; j < 10; j++) { var a = j / 10 * TAU - PI / 2, q = j % 2 ? 0.06 : 0.14; p.push([x + Math.cos(a) * q, (i === 1 ? -0.03 : 0.03) + Math.sin(a) * q]); } A.poly(c, p); A.fill(c, C.kin); A.line(c, 0.03); }); }, 0.9);
    [['arrow', C.shu], ['arrowg', C.kin]].forEach(function (q) { add(q[0], -0.55, -0.55, 1.1, 1.1, function (c) { A.poly(c, [[0.46, 0], [-0.3, -0.42], [-0.12, 0], [-0.3, 0.42]]); A.fill(c, q[1]); A.line(c, 0.085); }, 0.8); });      // 赤＝あぶない物の方　金＝パワーアップできる方
    add('flag', -0.72, -1.3, 1.44, 1.42, function (c) { c.beginPath(); c.moveTo(-0.6, 0.06); c.lineTo(-0.6, -1.22); A.line(c, 0.08, '#6d4a22'); A.poly(c, [[-0.58, -1.2], [0.64, -1.2], [0.52, -0.92], [0.64, -0.62], [-0.58, -0.62]]); A.fill(c, C.kin); A.line(c, 0.07); c.fillStyle = C.sumi; c.fillRect(-0.2, -0.97, 0.4, 0.12); c.fillRect(-0.06, -1.11, 0.12, 0.4); }, 1.1);      // 拾う金の駒と同じ「＋」
    Object.keys(root.Mate.CH).forEach(function (m) { add('b' + m, -0.52, -0.56, 1.04, 1.12, function (c) { c.rotate(PI); A.flat(c, { ch: root.Mate.CH[m], red: m === 'to' || m === 'uma' || m === 'ryu' }); }, 1.35); });      // 王手の盤の駒（相手の駒なので、さかさま）
    for (var d = 0; d < 10; d++) (function (d) { add('d' + d, -0.24, -0.34, 0.48, 0.68, function (c) { c.font = '100px ' + A.HEAD; A.kanji(c, String(d), 0, 0, 0.6, C.sumi, 0.15, A.HEAD); A.kanji(c, String(d), 0, 0, 0.6, '#fffaf0', 0, A.HEAD); }, 1); })(d);
    if (look.decor) decor(look.decor).forEach(function (f, i) { add('dc' + i, -0.75, -0.75, 1.5, 1.5, f, 0.6); });
    if (look.over === 'komorebi') add('leafs', -2.6, -2.6, 5.2, 5.2, function (c) { var r = A.seq(31); for (var i = 0; i < 26; i++) { c.save(); c.translate((r() - 0.5) * 4, (r() - 0.5) * 4); c.rotate(r() * TAU); c.beginPath(); c.moveTo(-0.55, 0); c.quadraticCurveTo(0, -0.34, 0.55, 0); c.quadraticCurveTo(0, 0.34, -0.55, 0); A.fill(c, C.sumi); c.restore(); } }, 0.35);
    if (look.over === 'mado') add('window', -2, -2, 4, 4, function (c) { c.fillStyle = '#fff'; c.transform(1, 0, -0.35, 1, 0, 0); [[-1.1, -1.7], [0.1, -1.7], [-1.1, 0.1], [0.1, 0.1]].forEach(function (p) { c.fillRect(p[0], p[1], 1.0, 1.6); }); }, 0.3);
    if (look.hand) add('hand', -0.55, -5.4, 3.45, 5.55, function (c) { A.hand(c, look.hand); }, 1.05); if (stageId === 'kotatsu' || stageId === 'sennichi') add('paw', -1.45, -1.36, 10.9, 2.72, A.paw, 0.85);
    return L;
  }
  function decor(k) {
    var leaf = function (col) { return function (c) { c.beginPath(); c.moveTo(-0.42, 0.18); c.quadraticCurveTo(-0.1, -0.42, 0.46, -0.24); c.quadraticCurveTo(0.24, 0.3, -0.42, 0.18); A.fill(c, col); A.line(c, 0.035, 'rgba(60,38,14,.7)'); c.beginPath(); c.moveTo(-0.56, 0.26); c.lineTo(0.3, -0.16); A.line(c, 0.03, 'rgba(60,38,14,.6)'); }; };
    return { leaf: [leaf('#b9742d'), leaf('#c9a13a'), leaf('#8b9a45')],
      kesikasu: [function (c) { A.rr(c, -0.4, -0.22, 0.8, 0.44, 0.06); A.fill(c, '#fbf8f0'); A.line(c, 0.04); A.rr(c, -0.4, -0.22, 0.46, 0.44, 0.04); A.fill(c, '#4a78a8'); A.line(c, 0.04); }, function (c) { [[-0.2, 0.1], [0.1, -0.1], [0.24, 0.16], [-0.06, 0.24]].forEach(function (p) { c.beginPath(); c.moveTo(p[0] - 0.08, p[1]); c.quadraticCurveTo(p[0], p[1] - 0.08, p[0] + 0.09, p[1] + 0.02); A.line(c, 0.05, 'rgba(70,84,78,.55)'); }); }, function (c) { var p = [], j; for (j = 0; j < 10; j++) { var a = j / 10 * TAU - PI / 2, q = j % 2 ? 0.18 : 0.4; p.push([Math.cos(a) * q, Math.sin(a) * q]); } A.poly(c, p); A.fill(c, C.kin); A.line(c, 0.04); }],
      kawa: [function (c) { c.beginPath(); c.moveTo(-0.4, 0); c.bezierCurveTo(-0.5, -0.4, -0.1, -0.46, 0, -0.2); c.bezierCurveTo(0.1, -0.5, 0.5, -0.36, 0.4, 0.02); c.bezierCurveTo(0.5, 0.36, 0.1, 0.46, 0, 0.2); c.bezierCurveTo(-0.14, 0.46, -0.46, 0.34, -0.4, 0); A.fill(c, C.mikan); A.line(c, 0.04, 'rgba(110,50,10,.75)'); }, function (c) { [0, 1, 2].forEach(function (i) { c.save(); c.rotate(i * 0.5 - 0.5); c.beginPath(); c.arc(0, 0.28, 0.42, -PI / 2 - 0.24, -PI / 2 + 0.24); c.lineTo(0, 0.28); c.closePath(); A.fill(c, '#ffb85e'); A.line(c, 0.03, 'rgba(110,50,10,.6)'); c.restore(); }); }],
      memo: [function (c) { c.save(); c.rotate(-0.5); A.rr(c, -0.55, -0.07, 0.95, 0.14, 0.02); A.fill(c, '#3f6b52'); A.line(c, 0.035); A.poly(c, [[0.4, -0.07], [0.6, 0], [0.4, 0.07]]); A.fill(c, C.ki); A.line(c, 0.035); c.restore(); }, function (c) { c.save(); c.rotate(0.15); A.rr(c, -0.36, -0.42, 0.72, 0.84, 0.02); A.fill(c, '#fbf6e6'); A.line(c, 0.03, 'rgba(60,44,30,.6)'); for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-0.24, -0.24 + i * 0.16); c.lineTo(i % 2 ? 0.12 : 0.24, -0.24 + i * 0.16); A.line(c, 0.03, 'rgba(70,60,60,.5)'); } c.restore(); }],
      sumi: [function (c) { c.globalAlpha = 0.16; A.splat(c, 0.62, C.sumi, 19); c.globalAlpha = 1; }, function (c) { c.globalAlpha = 0.2; c.save(); c.rotate(0.7); A.brush(c, 1.1, 0.16, C.sumi, 41, 1); c.restore(); c.globalAlpha = 1; }], hoshi: [function (c) { A.dot(c, 0, 0, 0.09); A.fill(c, 'rgba(255,255,255,.35)'); }] }[k] || [];
  }

  // ================================================================ 描く係
  function Draw(canvas) {
    this.g = root.Gfx(canvas); this.canvas = canvas; this.cam = { x: 0, y: 0, s: 40, w: 1, h: 1, tint: [0, 0, 0, 0] }; this.shake = 0; this.fx = []; this.nums = []; this.pp = 0; var self = this; ['ax', 'ay', 'avx', 'avy', 'arot', 'avr', 'at', 'al', 'asz', 'ag'].forEach(function (k) { self[k] = new Float32Array(420); }); this.aid = new Int16Array(420); this.key = new Int32Array(4096); this.typ = new Uint8Array(4096); this.ref = new Int32Array(4096); this.ord = new Int32Array(4096); this.cnt = new Int32Array(1026); this.opt = { shake: 1, flash: 1, nums: 1, gem: 2 }; this.gv = 0; this.gp = 0; this.time = 0; this.wk = 0; this.kick = 0; this.lead = [0, 0]; this.crowdSeed = [];
  }
  var P = Draw.prototype; Draw.board = board; Draw.LOOK = LOOK;
  /** 対局ごとに、盤と絵を用意する。px：1マスの点の数 */
  P.build = function (stageId, kinds, px) {
    this.stageId = stageId; this.look = LOOK[stageId] || LOOK.engawa; var S = clamp(Math.ceil(px / 8) * 8, 56, 112), g = this.g; g.atlas(atlasList(stageId, kinds), S); g.setBoard(board(stageId), 9); this.i = g.ids; var I = this.i, e = [], f = []; KD.forEach(function (k) { e.push([I['e' + k.i + 0], I['e' + k.i + 1], I['e' + k.i + 2]]); f.push(I['f' + k.i]); }); this.E = e; this.Fl = f; this.fx.length = 0; this.nums.length = 0; this.al.fill(0); this.shake = 0; this.dc = ['dc0', 'dc1', 'dc2'].map(function (n) { return I[n]; }).filter(function (v) { return v !== undefined; });
  };
  P.resize = function (w, h, dpr, cells) { var c = this.cam; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); c.w = this.canvas.width; c.h = this.canvas.height; c.s = cells(w, h) * dpr; this.vw = c.w / c.s; this.vh = c.h / c.s; };
  P.part = function (id, x, y, vx, vy, life, sz, gr) { var i = this.pp = (this.pp + 1) % 420; this.aid[i] = id; this.ax[i] = x; this.ay[i] = y; this.avx[i] = vx; this.avy[i] = vy; this.arot[i] = Math.random() * TAU; this.avr[i] = (Math.random() - 0.5) * 14; this.at[i] = 0; this.al[i] = life; this.asz[i] = sz; this.ag[i] = gr || 0; };
  P.add = function (o) { o.t = 0; this.fx.push(o); if (this.fx.length > 260) this.fx.shift(); };
  P.bump = function (v) { this.shake = Math.min(1.2, Math.max(this.shake, v * this.opt.shake)); };

  // ---------------------------------------------------------------- 起こったこと → 絵
  P.event = function (e, sim) {
    var I = this.i, i, a, n; switch (e.k) {
      case 'kill': { var big = KD[e.e].big, far = Math.abs(e.x - sim.x) > this.vw * 0.62 || Math.abs(e.y - sim.y) > this.vh * 0.62; if (far) break; n = big ? 16 : this.busy > 40 ? 1 : 3; this.busy++; for (i = 0; i < n; i++) { a = Math.random() * TAU; this.part(Math.random() < 0.5 ? I.chip0 : I.chip1, e.x, e.y - 0.4, Math.cos(a) * 3 + e.kx * 0.3, Math.sin(a) * 3 - 2 + e.ky * 0.3, 0.35 + Math.random() * 0.2, big ? 1.6 : 0.9, 12); } if (this.busy < 26) this.add({ k: 'hit', x: e.x, y: e.y - 0.4, life: 0.13, sz: big ? 2.6 : 0.8 }); break; }
      case 'bigdown': this.add({ k: 'burst', x: e.x, y: e.y - 0.8, life: 0.5, sz: 2 }); this.add({ k: 'splat', x: e.x, y: e.y, life: 5, sz: 1.6 }); this.bump(0.7); this.kick = 0.09; break;
      case 'stamp': this.add({ k: 'splat', x: e.x, y: e.y, life: 0.9, sz: e.r * 0.72 }); this.add({ k: 'ring', x: e.x, y: e.y, life: 0.26, sz: e.r, c: SUMI }); if (e.big) this.bump(0.22); for (i = 0; i < 3; i++) this.part(I.drop, e.x, e.y, (Math.random() - 0.5) * 7, -2 - Math.random() * 3, 0.35, 0.9, 14); break;
      case 'w': if (e.id === 'zo') { this.add({ k: 'spr', id: I.foot, x: e.x, y: e.y, life: 1.4, sz: e.r * 1.3, under: 1 }); this.add({ k: 'ring', x: e.x, y: e.y, life: 0.24, sz: e.r, c: SUMI }); } break;
      case 'bolt': this.add({ k: 'spr', id: I.mki, x: e.x, y: e.y, life: 0.4, sz: 0.9 }); this.add({ k: 'bolt', x: e.x, y: e.y, life: 0.24 }); this.add({ k: 'ring', x: e.x, y: e.y, life: 0.22, sz: e.r, c: KIN }); this.add({ k: 'splat', x: e.x, y: e.y, life: 0.7, sz: e.r * 0.6 }); break;
      case 'bite': this.add({ k: 'bite', life: 0.26, sz: e.r }); break;
      case 'fire': for (i = 0; i < 4; i++) this.part(I.drop, e.x, e.y, (Math.random() - 0.5) * 5, -3, 0.3, 0.8, 10); break;
      case 'whale': this.add({ k: 'ring', x: e.x, y: e.y, life: 0.45, sz: e.r, c: rgb(C.ai), under: 1, grow: -1 }); this.add({ k: 'whale', x: e.x, y: e.y, life: 0.95, sz: e.r * 0.62 }); break;
      case 'splash': this.add({ k: 'wave', x: e.x, y: e.y, life: 0.5, sz: e.r }); this.bump(0.35); for (i = 0; i < 10; i++) { a = Math.random() * TAU; this.part(I.puff, e.x + Math.cos(a) * e.r * 0.5, e.y + Math.sin(a) * e.r * 0.5, Math.cos(a) * 4, -4 - Math.random() * 3, 0.5, 0.5, 14); } break;
      case 'fall': if (this.busy2 < 60) { this.busy2++; this.add({ k: 'fall', x: e.x, y: e.y, e: e.e, a: e.a, life: 0.26 }); } break;
      case 'topple': this.add({ k: 'ring', x: e.x, y: e.y, life: 0.4, sz: 3.4, c: SUMI }); this.add({ k: 'burst', x: e.x, y: e.y, life: 0.32, sz: 1.2 }); this.bump(0.4); break;
      case 'shock': this.add({ k: 'ring', x: e.x, y: e.y, life: 0.42, sz: e.r, c: WASHI, w: 2 }); this.add({ k: 'ring', x: e.x, y: e.y, life: 0.5, sz: e.r * 0.8, c: SUMI }); this.bump(0.4); break;
      case 'cut': this.add({ k: 'cut', x: e.x, y: e.y, a: e.a, life: 0.14 }); break;
      case 'hurt': this.add({ k: 'splatr', x: e.x, y: e.y - 0.3, life: 0.3, sz: 0.9 }); this.bump(0.45); this.kick = Math.max(this.kick, 0.045); this.red = 0.35; break;
      case 'guard': this.add({ k: 'ring', x: e.x, y: e.y - 0.4, life: 0.4, sz: 1.3, c: KIN, w: 2 }); break;
      case 'pick': if (!e.z) this.gp = 1; break;
      case 'heal': for (i = 0; i < 6; i++) this.part(I.puff, sim.x + (Math.random() - 0.5) * 0.8, sim.y, (Math.random() - 0.5), -2, 0.5, 0.22, -2); break;
      case 'land': this.add({ k: 'ring', x: e.x, y: e.y, life: 0.2, sz: 0.72, c: SUMI }); break;
      case 'stomp': this.add({ k: 'ring', x: e.x, y: e.y, life: 0.3, sz: e.r, c: SHU, w: 2 }); this.add({ k: 'splat', x: e.x, y: e.y, life: 0.8, sz: e.r * 0.6 }); this.bump(0.25); break;
      case 'charge': case 'dash': this.add({ k: 'puffs', x: e.x, y: e.y, life: 0.3 }); for (i = 0; i < 3; i++) this.part(I.puff, e.x, e.y, -Math.cos(e.a) * 3 + (Math.random() - 0.5) * 2, -Math.sin(e.a) * 3 + (Math.random() - 0.5) * 2, 0.4, 0.45, 0); if (e.k === 'charge') this.bump(0.2); break;
      case 'hz': if (e.h === 'slam') { this.add({ k: 'burst', x: e.x, y: e.y - 0.2, life: 0.34, sz: 1 }); this.add({ k: 'ring', x: e.x, y: e.y, life: 0.3, sz: e.r, c: SUMI, w: 2 }); this.bump(0.55); this.kick = Math.max(this.kick, 0.03); for (i = 0; i < 6; i++) { a = Math.random() * TAU; this.part(I.puff, e.x + Math.cos(a) * 0.6, e.y + Math.sin(a) * 0.4, Math.cos(a) * 4, Math.sin(a) * 3, 0.35, 0.4, 0); } } else if (e.h === 'cross') this.bump(0.45); else if (e.h === 'lance') this.bump(0.2); else if (e.h === 'paw') this.bump(0.35); break;
      case 'nari': this.add({ k: 'nari', id: I['n' + e.id], x: e.x, y: e.y, life: 1.0 }); this.add({ k: 'burst', x: e.x, y: e.y - 0.4, life: 0.6, sz: 1.6 }); this.bump(0.6); break;
      case 'escape': this.add({ k: 'burst', x: e.x, y: e.y - 0.4, life: 0.7, sz: 2.2 }); this.bump(0.9); break;
      case 'taishi': this.add({ k: 'burst', x: e.x, y: e.y - 0.4, life: 0.7, sz: 2 }); break;
      case 'win': this.add({ k: 'burst', x: e.x, y: e.y - 0.6, life: 0.9, sz: 2.6 }); this.bump(1.1); this.kick = 0.22; break;
      case 'tokin': this.add({ k: 'splatr', x: e.x, y: e.y - 0.4, life: 0.35, sz: 0.7 }); break;
      case 'boing': case 'kick': case 'clack': this.add({ k: 'hit', x: e.x, y: e.y, life: 0.16, sz: 1 }); break;
      case 'num': if (this.opt.nums && (e.c || this.nums.length < 8) && this.nums.length < 18) this.nums.push({ x: e.x + (Math.random() - 0.5) * 0.5, y: e.y - 0.9, v: Math.max(1, Math.round(e.v)), t: 0, c: e.c }); break;
    }
  };

  // ================================================================ 1コマ
  /** a：前の 1/60 秒と今の間（0〜1）　dt：絵の時計の進み */
  P.frame = function (sim, a, dt, st) {
    var g = this.g, I = this.i, cam = this.cam, self = this, i, j, n, x, y, k, t, q; if (g.lost) return; this.time += dt; this.wk = (this.wk + dt) % 3600; this.busy = Math.max(0, (this.busy || 0) - dt * 160); this.busy2 = Math.max(0, (this.busy2 || 0) - dt * 260); st = st || {}; st.dt = dt;
    var L = function (o, c) { return o + (c - o) * a; }, kx = L(sim.ox, sim.x), ky = L(sim.oy, sim.y);
    this.lead[0] += (sim.vx * 0.12 - this.lead[0]) * Math.min(1, dt * 3); this.lead[1] += (sim.vy * 0.12 - this.lead[1]) * Math.min(1, dt * 3); var cx = kx + this.lead[0], cy = ky + this.lead[1] + (st.offY || 0);
    if (sim.arena) { var A0 = sim.arena, mx = Math.max(0, A0.w / 2 + 1.6 - this.vw / 2), my = Math.max(0, A0.h / 2 + 2.6 - this.vh / 2); cx = clamp(cx, A0.x - mx, A0.x + mx); cy = clamp(cy, A0.y - my, A0.y + my); } if (st.look) { cx += (st.look[0] - cx) * st.look[2]; cy += (st.look[1] - cy) * st.look[2]; }
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.6); var sk = this.shake * this.shake * 0.32; cx += Math.sin(this.time * 71) * sk; cy += Math.cos(this.time * 83) * sk; } cam.x = cx; cam.y = cy; var hw = this.vw / 2 + 0.9, hh = this.vh / 2 + 0.9, x0 = cx - hw, x1 = cx + hw, y0 = cy - hh, y1 = cy + hh + 0.6; this.cx = cx; this.cy = cy;
    if (this.red > 0) this.red -= dt; cam.tint[0] = SHU[0]; cam.tint[1] = SHU[1]; cam.tint[2] = SHU[2]; cam.tint[3] = this.opt.flash && this.red > 0 ? this.red * 0.24 : sim.hp < sim.maxhp * 0.3 && sim.mode !== 'won' ? 0.07 : 0; g.begin(cam);
    var vis = function (x, y, m) { return x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m; };

    // ---- 盤に落ちている飾り（場所はマスから決まる）
    if (this.dc.length) for (j = Math.floor(y0 / 4); j <= Math.floor(y1 / 4); j++) for (i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) { var h = Math.imul(i * 73856093 ^ j * 19349663, 2654435761) >>> 0; if (h % 5 > 1) continue; g.spr(this.dc[h % this.dc.length], i * 4 + 0.6 + (h >> 4 & 15) * 0.18, j * 4 + 0.6 + (h >> 9 & 15) * 0.18, 0.8, 0.8, (h >> 14 & 31) * 0.2, 0.8, 0, 0, 0, 0); }

    // ---- 金の旗の所（敵陣）。白っぽく光らせて、金のふち
    var z = sim.zone; if (z) { var zp = ease(z.t / 0.5), bl = z.life - z.t < 6 ? 0.55 + 0.45 * Math.sin(z.t * 6) : 1; g.rect(z.x, z.y, z.w * zp, z.h, 0, 1, 0.97, 0.76, 0.62 * bl); for (q = 0; q < 2; q++) { var zc = q ? [0.95, 0.68, 0.1] : SUMI, zw = q ? 0 : 0.1; for (i = q ? 0 : 0; i <= 3; i += q ? 1 : 3) g.rect(z.x, z.y - z.h / 2 + i, z.w * zp + zw, (i % 3 ? 0.06 : 0.15) + zw, 0, zc[0], zc[1], zc[2], bl); for (i = 0; i <= 7; i += q ? 1 : 7) g.rect(z.x - z.w / 2 * zp + i * zp, z.y, (i % 7 ? 0.06 : 0.15) + zw, z.h + zw, 0, zc[0], zc[1], zc[2], bl); } }
    // ---- 一騎打ちの盤
    var B = sim.arena; if (B) { var bp = ease((B.t || 0) / 0.6), bw = B.w * bp, bh = B.h * bp; [[0, -bh / 2, bw + 0.2, 0.2], [0, bh / 2, bw + 0.2, 0.2], [-bw / 2, 0, 0.2, bh], [bw / 2, 0, 0.2, bh]].forEach(function (q) { g.rect(B.x + q[0], B.y + q[1], q[2], q[3], 0, SUMI[0], SUMI[1], SUMI[2], 1); }); }
    // ---- 予告
    this.hazardsUnder(sim, a); for (i = 0; i < sim.n; i++) { n = sim.act[i]; k = KD[sim.ek[n]]; if (sim.es[n] === 1) { x = sim.ex[n]; y = sim.ey[n]; if (k.ai === 1) { t = 1 - sim.et[n] / 0.95; this.lane(x, y, sim.ea[n], 8.5, 0.62, t); } else if (k.big && k.ai < 6) { t = 1 - sim.et[n] / 0.95; this.lane(x, y, sim.ea[n], k.ai === 4 ? 8.6 : 10.6, 1.5, t); } else if (k.ai === 2) { t = 1 - sim.et[n] / 0.55; g.spr(I.danger, sim.e1[n], sim.e2[n], 0.62, 0.62, 0, 0.35 + t * 0.55, 0, 0, 0, 0); } else if (k.ai === 7) { t = 1 - sim.et[n] / 0.85; g.spr(I.danger, x, y, 1.7 * ease(t), 1.7 * ease(t), 0, 0.8, 0, 0, 0, 0); } } }
    // ---- 火・足あと（下にしく物）
    for (i = 0; i < sim.fires.length; i++) { var f = sim.fires[i], fa = Math.min(1, f.t * 6, (f.life - f.t) * 3); g.spr(I.disc, f.x, f.y, f.r, f.r * 0.92, 0, 0.3 * fa, SHU[0], SHU[1], SHU[2], 1); }
    this.effects(sim, dt, true, kx, ky);
    // ---- 拾う駒
    for (i = 0; i < sim.pn; i++) { x = L(sim.pox[i], sim.px[i]); y = L(sim.poy[i], sim.py[i]); if (!vis(x, y, 0)) continue; k = KD[sim.pk[i]]; t = sim.pt[i]; var sz = k.big ? 1.25 : 0.62, pop = !sim.ps[i] && t < 0.3 ? Math.sin(t / 0.3 * PI) : 0; if (sim.pz[i]) { g.spr(I.rays, x, y, 0.85, 0.85, this.time * 1.4, 0.95, 0, 0, 0, 0); sz = k.big ? 1.3 : 0.86; } else if (!k.big) { var gz = (sim.pv[i] > 3 ? 0.98 : 0.8) * (sim.ps[i] ? 1.15 : 1); g.spr(I.gem0 + this.opt.gem, x, y - pop * 0.7, gz, gz, this.opt.gem ? (i % 5 - 2) * 0.1 + (t < 0.3 ? (0.3 - t) * 16 : 0) : 0, 1, 0, 0, 0, 0); continue; } g.spr(this.Fl[sim.pk[i]], x, y - pop * 0.7, sz, sz, (i % 7 - 3) * 0.22 + (t < 0.3 ? (0.3 - t) * 16 : 0) + (sim.ps[i] ? t * 9 : 0), 1, 0, 0, 0, 0); }
    for (i = 0; i < sim.goods.length; i++) { f = sim.goods[i]; t = Math.sin(this.time * 3.2 + i) * 0.07; g.spr(I.rays, f.x, f.y, 0.95, 0.95, -this.time * 0.9, 0.8, 0, 0, 0, 0); g.spr(I[f.k], f.x, f.y + t, 0.95, 0.95, 0, 1, 0, 0, 0, 0); }

    // ---- 立っている物：影を先に、体は奥から
    n = 0; var key = this.key, typ = this.typ, ref = this.ref, put = function (y, t, r) { if (n < 4090) { key[n] = clamp(Math.floor((y - y0 + 2) * 24), 0, 1023); typ[n] = t; ref[n++] = r; } };
    for (i = 0; i < sim.n; i++) { j = sim.act[i]; x = L(sim.eox[j], sim.ex[j]); y = L(sim.eoy[j], sim.ey[j]); k = KD[sim.ek[j]]; if (!vis(x, y, k.sz)) continue; g.spr(I.shadow, x, y + 0.02, k.sz * 1.05, k.sz, 0, 1, 0, 0, 0, 0); put(y, 0, j); }
    for (i = 0; i < sim.props.length; i++) { f = sim.props[i]; g.spr(I.shadow, L(f.ox, f.x), L(f.oy, f.y) + f.r * 0.8, f.r * 2.4, f.r * 2, 0, 1, 0, 0, 0, 0); put(L(f.oy, f.y) + f.r * 0.8, 2, i); }
    if (!st.hideKing) g.spr(I.shadow, kx, ky + 0.02, 1.15, 1.1, 0, 1, 0, 0, 0, 0); if (sim.has('zo')) { f = sim.zoP; g.spr(I.shadow, L(f.ox, f.x), L(f.oy, f.y), 1.7, 1.5, 0, 1, 0, 0, 0, 0); put(L(f.oy, f.y), 3, 0); }
    if (B) this.audience(B, put); for (i = 0; i < sim.acts.length; i++) if (sim.acts[i].k === 'gin') sim.acts[i].u.forEach(function (o, q) { g.spr(I.shadow, o.x, o.y, 1, 1, 0, 1, 0, 0, 0, 0); put(o.y, 5, i * 4 + q); }); if (z) put(z.y - z.h / 2 + 0.05, 6, 0);
    var cnt = this.cnt, ord = this.ord; cnt.fill(0); for (i = 0; i < n; i++) cnt[key[i] + 1]++; for (i = 1; i < 1025; i++) cnt[i] += cnt[i - 1]; for (i = 0; i < n; i++) ord[cnt[key[i]]++] = i;
    for (var o = 0; o < n; o++) { i = ord[o]; switch (typ[i]) { case 0: this.enemy(sim, ref[i], a); break; case 2: this.prop(sim.props[ref[i]], a); break; case 3: this.elephant(sim, a); break; case 4: this.watcher(ref[i], sim); break; case 5: { var u = sim.acts[ref[i] >> 2]; if (u) { u = u.u[ref[i] & 3]; g.spr(I.mgin, L(u.ox, u.x), L(u.oy, u.y) - Math.abs(Math.sin(this.time * 14 + (ref[i] & 3))) * 0.16, 1, 1, Math.sin(this.time * 14) * 0.12, 1, 0, 0, 0, 0); } break; } case 6: g.spr(I.flag, z.x, z.y - z.h / 2 + 0.1 + (1 - ease(z.t / 0.4)) * -3, 1.25, 1.25, Math.sin(this.time * 2.4) * 0.03, 1, 0, 0, 0, 0); break; } }

    // ---- 王さまは、いつも駒の上（むれの中でも見失わないように）。予告のふちも、駒の上にもう一度
    this.hazardsRim(sim, kx, ky); if (!st.hideKing) this.king(sim, kx, ky, st);
    // ---- 技・弾
    this.shots(sim, a, kx, ky); this.effects(sim, dt, false, kx, ky); this.hazardsOver(sim, a);
    // かけら
    for (i = 0; i < 420; i++) { if (this.al[i] <= 0) continue; this.at[i] += dt; if (this.at[i] >= this.al[i]) { this.al[i] = 0; continue; } this.avy[i] += this.ag[i] * dt; this.ax[i] += this.avx[i] * dt; this.ay[i] += this.avy[i] * dt; this.arot[i] += this.avr[i] * dt; t = 1 - this.at[i] / this.al[i]; g.spr(this.aid[i], this.ax[i], this.ay[i], this.asz[i] * (0.4 + t * 0.6), this.asz[i] * (0.4 + t * 0.6), this.arot[i], Math.min(1, t * 2), 0, 0, 0, 0); }
    if (!st.noBar && !st.hideKing) this.bar(kx, ky + 0.86, 1.5, 0.2, sim.hp / sim.maxhp, sim.hp < sim.maxhp * 0.35 ? SHU : [0.44, 0.66, 0.3]);
    // 数字
    for (i = this.nums.length - 1; i >= 0; i--) { f = this.nums[i]; f.t += dt; if (f.t > 0.62) { this.nums.splice(i, 1); continue; } var s = String(f.v), sc = (f.c ? 0.86 : 0.6) * (f.t < 0.08 ? 0.6 + f.t * 7 : 1.12 - Math.min(0.12, (f.t - 0.08))), al = Math.min(1, (0.62 - f.t) * 5); for (j = 0; j < s.length; j++) g.spr(I['d' + s[j]], f.x + (j - (s.length - 1) / 2) * 0.34 * sc, f.y - ease(f.t * 2) * 0.55, sc, sc, 0, al, KIN[0], KIN[1], KIN[2], f.c ? 0.0 : 0); }
    if (st.guide) { t = Math.sin(this.time * 7) * 0.1; g.spr(I.arrowg, st.guide[0], st.guide[1] - 1.05 + t, 1.25, 1.25, PI / 2, 1, 0, 0, 0, 0); g.spr(I.ring, st.guide[0], st.guide[1], 0.58 + t * 0.6, 0.58 + t * 0.6, 0, 1, SUMI[0], SUMI[1], SUMI[2], 1); g.spr(I.ring, st.guide[0], st.guide[1], 0.53 + t * 0.6, 0.53 + t * 0.6, 0, 1, 1, 0.98, 0.9, 1); }
    this.overlay(sim, dt); this.pointers(sim, st); if (st.after) st.after(g); g.end();
  };

  // ---------------------------------------------------------------- 相手の駒1枚
  P.enemy = function (sim, j, a) {
    var g = this.g, I = this.i, kk = sim.ek[j], k = KD[kk], x = sim.eox[j] + (sim.ex[j] - sim.eox[j]) * a, y = sim.eoy[j] + (sim.ey[j] - sim.eoy[j]) * a, s = k.sz, b = sim.beat, es = sim.es[j], E = this.E[kk], hop = 0, rot = 0, fr = 0, sx = s, sy = s, r = 0, gg = 0, bb = 0, m = 0, al = 1, side = (sim.ei[j] & 1) ? 1 : -1;
    if (sim.estn[j] > 0) { rot = Math.sin(this.time * 20 + j) * 0.05; }
    else if (k.ai === 2) { if (es === 1) { var z = 1 - sim.et[j] / 0.55; hop = Math.sin(z * PI) * 1.5; rot = (z - 0.5) * 0.5 * side; fr = 1; } else if (sim.et[j] < 0.2) { sy = s * (0.82 + sim.et[j]); sx = s * (1.18 - sim.et[j]); } }
    else if (k.ai === 1 && es === 1) { x += Math.sin(this.time * 60) * 0.03; sy = s * 0.92; sx = s * 1.06; rot = Math.cos(sim.ea[j]) * 0.18; }
    else if (k.ai === 1 && es === 2) { rot = Math.cos(sim.ea[j]) * 0.5; sy = s * 1.1; }
    else if (k.ai === 3) { if (es === 1) { rot = Math.cos(sim.ea[j]) * 0.32; hop = 0.12; fr = 1 + (Math.floor(this.time * 14) & 1); } }
    else if (k.big && k.ai < 6) { if (es === 1) { x += Math.sin(this.time * 66) * 0.05; sy = s * (0.9 + Math.sin(this.time * 9) * 0.03); } else if (es === 2) { rot = Math.cos(sim.ea[j]) * 0.42; fr = 1 + (Math.floor(this.time * 18) & 1); } else if (es === 3) { rot = Math.sin(this.time * 3) * 0.14; sy = s * 0.94; g.spr(I.stun, x + Math.sin(this.time * 4) * 0.2, y - s * 1.12, 1.5, 1.5, 0, 1, 0, 0, 0, 0); } else { hop = Math.max(0, Math.sin(b * PI / 0.72)) * 0.16; fr = b < 0.72 ? 1 + ((sim.tick / 30 | 0) & 1) : 0; } }
    else if (k.ai === 7 && es === 1) { hop = Math.sin(clamp(1 - sim.et[j] / 0.85, 0, 1) * PI) * 0.7; }
    else { var w = b < 0.72 ? Math.sin(b / 0.72 * PI) : 0; hop = w * 0.13 * (es === 91 ? 0.4 : 1); rot = w * 0.07 * ((sim.tick / 30 | 0) & 1 ? 1 : -1) * side; fr = w > 0.2 ? 1 + (((sim.tick / 30 | 0) + j) & 1) : 0; if (sim.eslw[j] > 0) { r = 0.3; gg = 0.4; bb = 0.5; m = 0.3; } }
    if (sim.ef[j] > 0 && this.opt.flash) { r = gg = bb = 1; m = k.big ? 0.4 : 0.6; sx *= 1.08; sy *= 0.95; } else if (es === 1 && (k.ai === 1 || k.big)) { r = SHU[0]; gg = SHU[1]; bb = SHU[2]; m = 0.28 + 0.2 * Math.sin(this.time * 12); }
    if (sim.eg[j] < 0.25 && !k.big) al = sim.eg[j] * 4; g.spr(E[fr], x, y - hop, sx, sy, rot, al, r, gg, bb, m);
    if (sim.estn[j] > 0 && !k.big) g.spr(I.stun, x, y - s * 1.15, 0.8, 0.8, 0, 1, 0, 0, 0, 0);
    if (k.big && !k.boss) { var q = sim.eh[j] / sim.em[j]; this.bar(x, y - s * 1.24 - hop, 1.7, 0.17, q, SHU); }
  };
  P.bar = function (x, y, w, h, q, c) { var g = this.g; g.rect(x, y, w + 0.12, h + 0.12, 0, SUMI[0], SUMI[1], SUMI[2], 1); g.rect(x, y, w, h, 0, WASHI[0], WASHI[1], WASHI[2], 1); q = clamp(q, 0, 1); if (q > 0) g.rect(x - w / 2 + w * q / 2, y, w * q, h, 0, c[0], c[1], c[2], 1); };
  var KS = 1.35, RN = 80;        // 王さまの絵の大きさ（当たりの大きさは、変えていない）・輪の点の数
  /** 足もとの輪：金の駒を拾うと、金色の所がのびて、いっぱいでパワーアップ。まわりの駒の上に描くので、むれの中でも見失わない */
  P.gauge = function (sim, x, y, dt) {
    var g = this.g, I = this.i, v = clamp(sim.xp / D.need(sim.lv), 0, 1), i, a, p, rx, ry; this.gv = v < this.gv - 0.2 ? v : this.gv + (v - this.gv) * Math.min(1, dt * 14); this.gp = Math.max(0, this.gp - dt * 5); p = 1 + this.gp * 0.1; rx = 0.98 * p; ry = 0.58 * p;
    g.spr(I.disc, x, y + 0.02, rx, ry, 0, 0.5, 0.05, 0.36, 0.72, 1); // たまるのは、手前のまん中から左右へ（後ろは、王さまにかくれる）
    var at = function (i) { return PI / 2 + (i % 2 ? 1 : -1) * (i + 1 >> 1) / RN * TAU; }; for (i = 0; i < RN; i++) { a = at(i); g.spr(I.disc, x + Math.cos(a) * rx, y + 0.02 + Math.sin(a) * ry, 0.135, 0.135, 0, 1, SUMI[0], SUMI[1], SUMI[2], 1); }
    for (i = RN - 1; i >= 0; i--) { var on = (i + 0.5) / RN < this.gv, hot = on && this.gv > 0.8 ? 0.018 * Math.sin(this.time * 12) : 0; a = at(i); g.spr(I.disc, x + Math.cos(a) * rx, y + 0.02 + Math.sin(a) * ry, 0.092 + hot, 0.092 + hot, 0, 1, on ? 1 : 0.98, on ? 0.76 : 0.96, on ? 0.1 : 0.9, 1); }
  };
  P.king = function (sim, x, y, st) {
    var g = this.g, I = this.i, mv = sim.moving > 0.15, t = this.time * 13, w = mv ? Math.abs(Math.sin(t)) : 0, f = mv ? (Math.sin(t) > 0 ? 1 : 2) : 0, mood = sim.hp < sim.maxhp * 0.35 || sim.mode === 'mate' ? 1 : sim.escapes || sim.rushT > 0 || sim.boss ? 2 : 0, h = Math.min(2, sim.escapes), al = 1, br = mv ? 0 : Math.sin(this.time * 2.6) * 0.02; if (sim.mode === 'won' && sim.wonT > 1.2) { w = Math.abs(Math.sin(this.time * 6.5)) * 2.6; f = w > 1.3 ? 1 : 2; mood = 0; }
    if (sim.wallT > 0) { for (var i = 0; i < 8; i++) { var a = i / 8 * TAU + this.time * 1.4, wl = Math.min(1, sim.wallT * 2); g.spr(I.mkin, x + Math.cos(a) * 1.75, y + Math.sin(a) * 1.75 + 0.35, wl, wl, 0, 1, 0, 0, 0, 0); } }
    if (sim.inv > 0 && sim.mode === 'play') g.spr(I.ring, x, y - 0.6, 1.0, 1.0, 0, 0.55, 1, 1, 1, 1); if (sim.formOn('mino') && sim.shieldT <= 0) g.spr(I.ring, x, y - 0.6, 1.08 + Math.sin(this.time * 3) * 0.03, 1.08, 0, 0.8, KIN[0], KIN[1], KIN[2], 1);
    if (sim.rushT > 0) g.spr(I.rays, x, y - 0.4, 1, 1, this.time * 5, 0.7, 0, 0, 0, 0);
    if (!st.noBar && (sim.mode === 'play' || sim.mode === 'pick')) this.gauge(sim, x, y, st.dt || 0);
    g.spr(I['k' + f + h + mood], x, y - w * 0.12, (1.12 - br) * KS, (1.12 + br) * KS, mv ? sim.vx * 0.022 + Math.sin(t) * 0.05 : 0, al, 1, 1, 1, sim.inv > D.KING.inv - 0.1 && sim.hurtT && sim.t - sim.hurtT < 0.1 ? 0.6 : 0);
    if (sim.life2) g.spr(I.nzo, x - 0.95, y + 0.1, 0.55, 0.55, Math.sin(this.time * 3) * 0.06, 1, 0, 0, 0, 0);
  };
  P.prop = function (o, a) { var g = this.g, x = o.ox + (o.x - o.ox) * a, y = o.oy + (o.y - o.oy) * a; if (o.k === 'mikan') g.spr(this.i.mikan, x, y, 1, 1, (o.roll || 0) * (o.vx < 0 ? -1 : 1), 1, 0, 0, 0, 0); else g.spr(this.i.ball, x, y, 1, 1, this.time * 9, 1, 0, 0, 0, 0); };
  P.elephant = function (sim, a) { var z = sim.zoP, w = sim.has('zo'), x = z.ox + (z.x - z.ox) * a, y = z.oy + (z.y - z.oy) * a, t = z.st < 0.18 ? 0 : Math.max(0, Math.sin((z.st - 0.18) * 7)) * 0.22; this.g.spr(w.pro ? this.i.nzo : this.i.mzo, x, y - t, 1.35, 1.35 * (z.st < 0.12 ? 0.86 : 1), Math.sin(this.time * 4.1) * 0.13, 1, 0, 0, 0, 0); };
  /** 一騎打ちを見まもる駒（まわりに3列）。形は毎回おなじ */
  P.audience = function (B, put) { var i, k, q = this.crowdAt; if (!q || q.B !== B) { q = this.crowdAt = { B: B, L: [] }; for (k = 0; k < 3; k++) { var w = B.w / 2 + 0.75 + k * 0.95, h = B.h / 2 + 0.95 + k * 0.95, nx = Math.round(w * 2 / 0.98), ny = Math.round(h * 2 / 0.98); for (i = 0; i <= nx; i++) { q.L.push([-w + i * w * 2 / nx, -h, k], [-w + i * w * 2 / nx, h, k]); } for (i = 1; i < ny; i++) q.L.push([-w, -h + i * h * 2 / ny, k], [w, -h + i * h * 2 / ny, k]); } q.L.forEach(function (o, i) { o[0] += Math.sin(i * 12.9) * 0.12; o[1] += Math.cos(i * 7.7) * 0.1; }); } var t = (B.t || 0) * 160; for (i = 0; i < q.L.length && i < t; i++) { var y = B.y + q.L[i][1], x = B.x + q.L[i][0]; if (Math.abs(x - this.cx) < this.vw / 2 + 0.7 && Math.abs(y - this.cy) < this.vh / 2 + 1.2) put(y, 4, i); } };
  /** 勝った時は、見ていた駒も、玉のいた所から順に倒れていく */
  P.watcher = function (i, sim) { var o = this.crowdAt.L[i], B = this.crowdAt.B, x = B.x + o[0], y = B.y + o[1], fall = 0, an = 0; if (sim.mode === 'won') { an = Math.atan2(y - sim.bossY, x - sim.bossX); fall = clamp(((sim.wonT - 0.75) * 11 - Math.hypot(x - sim.bossX, y - sim.bossY)) / 3.2, 0, 1); } var b = fall ? 0 : Math.max(0, Math.sin(this.time * TAU / 1 + i * 0.7)) * 0.12, e = i % 11 === 0 ? K.gin : i % 7 === 0 ? K.kyo : K.fu, E = this.E[e] && this.E[e][0] !== undefined ? this.E[e] : this.E[K.fu]; var ef = ease(fall); this.g.spr(E[0], x + Math.cos(an) * ef * 0.35, y - b + Math.sin(an) * ef * 0.35, 0.94, 0.94 * (1 - ef * 0.3), (Math.cos(an) < 0 ? -1 : 1) * ef * 1.52, 1, SUMI[0], SUMI[1], SUMI[2], 0.1 + o[2] * 0.14); };

  // ---------------------------------------------------------------- 予告の絵
  P.lane = function (x, y, a, len, w, t) { var g = this.g, c = Math.cos(a), s = Math.sin(a), q = ease(t * 1.6), n = Math.ceil(len), i; for (i = 0; i < n; i++) { if (i / n > q) break; g.spr(this.i.stripe, x + c * (i + 0.5) * len / n, y + s * (i + 0.5) * len / n, len / n, w, a, 0.95, 0, 0, 0, 0); } g.line(x - s * w / 2, y + c * w / 2, x - s * w / 2 + c * len * q, y + c * w / 2 + s * len * q, 0.06, SHU[0], SHU[1], SHU[2], 0.95); g.line(x + s * w / 2, y - c * w / 2, x + s * w / 2 + c * len * q, y - c * w / 2 + s * len * q, 0.06, SHU[0], SHU[1], SHU[2], 0.95); };
  P.hazardsUnder = function (sim) {
    var g = this.g, I = this.i, i, h, t; for (i = 0; i < sim.haz.length; i++) {
      h = sim.haz[i]; if (h.t < 0 || !h.lock) continue; t = clamp(h.t / h.tele, 0, 1);
      if (h.k === 'slam') { if (h.t < h.tele) { g.spr(I.danger, h.x, h.y, h.r, h.r, 0, 0.45 + t * 0.55, 0, 0, 0, 0); g.spr(I.disc, h.x, h.y, h.r * t, h.r * t, 0, 0.32, SUMI[0], SUMI[1], SUMI[2], 1); } }
      else if (h.k === 'burn') { if (h.t < h.tele) { g.spr(I.danger, h.x, h.y, h.r, h.r, 0, 0.4 + t * 0.6, 0, 0, 0, 0); g.spr(I.disc, h.x, h.y, h.r * t, h.r * t, 0, 0.3, SHU[0], SHU[1], SHU[2], 1); } else g.spr(I.disc, h.x, h.y, h.r, h.r, 0, 0.36, SHU[0], SHU[1], SHU[2], 1); }
      else if (h.k === 'lance') { if (h.t < h.tele) this.lane(h.x, h.y, PI / 2, h.len, h.w * 2, t); }
      else if (h.k === 'cross') { if (h.t < h.tele) { var o = h.diag ? PI / 4 : 0; for (var q = 0; q < 4; q++) this.lane(h.x, h.y, o + q * PI / 2, 12, h.w * 2, t); } }
      else if (h.k === 'paw') { if (h.t < h.tele) this.lane(h.x, h.y, h.side > 0 ? PI : 0, h.len, h.w * 2, t); }
    }
  };
  /** 予告のふちだけを、駒の上に描く（むれにかくれると、よけられない） */
  P.rail = function (x, y, a, len, w, t) { var g = this.g, c = Math.cos(a), s = Math.sin(a), q = ease(t * 1.6) * len, k; for (k = -1; k <= 1; k += 2) g.line(x - s * w / 2 * k, y + c * w / 2 * k, x - s * w / 2 * k + c * q, y + c * w / 2 * k + s * q, 0.075, SHU[0], SHU[1], SHU[2], 0.7); };
  P.hazardsRim = function (sim, kx, ky) {
    var g = this.g, I = this.i, i, h, t, n, k, dx, dy; for (i = 0; i < sim.haz.length; i++) {
      h = sim.haz[i]; if (h.t < 0 || !h.lock || h.t >= h.tele) continue; t = clamp(h.t / h.tele, 0, 1);
      if (h.k === 'slam' || h.k === 'burn') { g.spr(I.ring, h.x, h.y, h.r, h.r, 0, 0.85, SHU[0], SHU[1], SHU[2], 1); if (h.k === 'slam') g.spr(I.ring, h.x, h.y, h.r * t, h.r * t, 0, 0.7, SUMI[0], SUMI[1], SUMI[2], 1); }
      else if (h.k === 'lance') this.rail(h.x, h.y, PI / 2, h.len, h.w * 2, t);
      else if (h.k === 'cross') { for (var q = 0; q < 4; q++) this.rail(h.x, h.y, (h.diag ? PI / 4 : 0) + q * PI / 2, 12, h.w * 2, t); }
      else if (h.k === 'paw') this.rail(h.x, h.y, h.side > 0 ? PI : 0, h.len, h.w * 2, t);
    }
    for (i = 0; i < sim.n; i++) { n = sim.act[i]; if (sim.es[n] !== 1) continue; k = KD[sim.ek[n]]; if (k.ai === 1) this.rail(sim.ex[n], sim.ey[n], sim.ea[n], 8.5, 0.62, 1 - sim.et[n] / 0.95); else if (k.big && k.ai < 6) this.rail(sim.ex[n], sim.ey[n], sim.ea[n], k.ai === 4 ? 8.6 : 10.6, 1.5, 1 - sim.et[n] / 0.95); else if (k.ai === 2) { dx = sim.e1[n] - kx; dy = sim.e2[n] - ky; if (dx * dx + dy * dy < 4) g.spr(I.ring, sim.e1[n], sim.e2[n], 0.6, 0.6, 0, 0.8, SHU[0], SHU[1], SHU[2], 1); } else if (k.ai === 7) g.spr(I.ring, sim.ex[n], sim.ey[n], 1.7, 1.7, 0, 0.7, SHU[0], SHU[1], SHU[2], 1); }
  };
  P.hazardsOver = function (sim) {
    var g = this.g, I = this.i, i, h, t, p, x, y; for (i = 0; i < sim.haz.length; i++) {
      h = sim.haz[i]; if (h.t < 0 || !h.lock) continue;
      if (h.k === 'slam') { t = h.t - (h.tele - 0.3); if (t > 0) { p = clamp(t / 0.3, 0, 1); var up = 1 - p * p, id = this.E[K[h.piece]] ? this.E[K[h.piece]][0] : this.E[0][0]; x = h.x + up * 3.2; y = h.y - up * 9; if (h.t < h.tele) g.spr(id, x, y + 0.2, 1.15, 1.15, up * 0.5, 1, 0, 0, 0, 0); if (I.hand !== undefined) g.spr(I.hand, x + 0.1, y - 0.62, 1.12, 1.12, up * 0.3, 1, 0, 0, 0, 0); } }
      else if (h.k === 'lance' && h.t >= h.tele) { p = (h.t - h.tele) / h.dur; g.spr(I.ink, h.x, h.y + h.len * p * 0.5, h.len * p / 4 + 0.2, 1.3, PI / 2, 1 - p * 0.3, 0, 0, 0, 0); g.spr((this.E[K.kyo] || this.E[0])[1] === undefined ? this.E[0][1] : this.E[K.kyo][1], h.x, h.y + h.len * p, 1.25, 1.4, PI, 1, 0, 0, 0, 0); }
      else if (h.k === 'cross' && h.t >= h.tele) { p = (h.t - h.tele) / h.dur; for (var q = 0; q < 4; q++) { var a = (h.diag ? PI / 4 : 0) + q * PI / 2; g.spr(I.ink, h.x + Math.cos(a) * 6 * p, h.y + Math.sin(a) * 6 * p, 3.2 * p + 0.2, 2.5, a, 1 - p * 0.35, 0, 0, 0, 0); } var e = this.E[h.diag ? K.kaku : K.hi]; g.spr((e && e[0] !== undefined ? e : this.E[0])[0], h.x, h.y + 0.9, 2, 2, 0, 1, 0, 0, 0, 0); }
      else if (h.k === 'burn' && h.t >= h.tele) { var fl = Math.floor(this.time * 9); for (var z = 0; z < 5; z++) { var b = z / 5 * TAU + h.x; g.spr(I['flame' + ((fl + z) % 3)], h.x + Math.cos(b) * h.r * 0.62, h.y + Math.sin(b) * h.r * 0.5 + 0.1, 0.95, 0.95, 0, 1, 0, 0, 0, 0); } }
      else if (h.k === 'paw') { t = h.t - h.tele + 0.16; if (t > 0) { p = clamp(t / (h.dur + 0.16), 0, 1); var re = h.len * Math.sin(Math.min(1, p * 1.12) * PI); x = h.x - h.side * re; if (I.paw !== undefined) g.spr(I.paw, x + h.side * 1.1, h.y + Math.sin(p * 9) * 0.12, h.side * 1.25, 1.25, 0, 1, 0, 0, 0, 0); } }
    }
  };

  // ---------------------------------------------------------------- 自分の攻撃の絵
  P.shots = function (sim, a, kx, ky) {
    var g = this.g, I = this.i, s, k, x, y, an, q, i, w; for (s = 0; s < sim.sn; s++) {
      k = sim.sk[s]; x = sim.sox[s] + (sim.sx[s] - sim.sox[s]) * a; y = sim.soy[s] + (sim.sy[s] - sim.soy[s]) * a; an = Math.atan2(sim.svy[s], sim.svx[s]);
      if (k === SH.FU) { w = sim.s1[s]; g.spr(I.ink, x - Math.cos(an) * 0.42, y - Math.sin(an) * 0.42 - 0.2, 0.2, 0.42, an, 0.5, 0, 0, 0, 0); g.spr(w ? I.nfu : I.mfu, x, y + 0.05, 0.56, 0.56, an + PI / 2, 1, 0, 0, 0, 0); }
      else if (k === SH.KYO) { q = sim.sr[s] / 0.36; w = 0.7 * q; g.spr(I.ink, x - Math.cos(an) * 1.15, y - Math.sin(an) * 1.15 - 0.3, 0.62, 0.85 * q, an + PI, 0.6 * Math.min(1, (sim.sm[s] - sim.sl[s]) * 8), 0, 0, 0, 0); g.spr(I.mkyo, x - Math.cos(an) * w * 0.5, y - Math.sin(an) * w * 0.5 - 0.3, w, w, an + PI / 2, 1, 0, 0, 0, 0); }
      else if (k === SH.KEI) { if (sim.s1[s] > 0) continue; var T = sim.sm[s], z = clamp(1 - sim.sl[s] / T, 0, 1), hop = Math.sin(z * PI) * 1.7, big = sim.sw[s] === 100; g.spr(I.shadow, x, y, 0.8, 0.8, 0, 1, 0, 0, 0, 0); g.spr(sim.sp[s] > 0 && !big ? I.nkei : I.mkei, x, y - hop, big ? 1.3 : 0.9, big ? 1.3 : 0.9, (z - 0.5) * 0.7, 1, 0, 0, 0, 0); }
      else if (k === SH.GIN) { q = sim.sr[s] / 0.42; w = Math.min(1, sim.sl[s] * 12, (sim.sm[s] - sim.sl[s]) * 16); g.spr(I.ink, x - Math.cos(an) * 0.66 * q, y - Math.sin(an) * 0.66 * q - 0.2, 0.3 * q, 0.7 * q, an, 0.5 * w, 0, 0, 0, 0); g.spr(sim.s1[s] ? I.ngin : I.mgin, x - Math.cos(an) * 0.34 * q, y - Math.sin(an) * 0.34 * q - 0.2, 0.76 * q, 0.76 * q, an + PI / 2, w, 0, 0, 0, 0); }
      else if (k === SH.HI || k === SH.JUJI) { q = sim.sr[s] / 0.62; g.spr(I.ink, x - Math.cos(an) * 1.1, y - Math.sin(an) * 1.1 - 0.35, 0.6 * q, 1.7 * q, an + PI, 0.75, 0, 0, 0, 0); g.spr(I.shadow, x, y, 1.1 * q, 1.1 * q, 0, 1, 0, 0, 0, 0); g.spr(I.mhi, x, y + 0.1 - Math.abs(Math.sin(this.time * 24)) * 0.1, 1.05 * q, 1.05 * q, Math.cos(an) * 0.26, 1, 0, 0, 0, 0); }
      else if (k === SH.SHA) { q = sim.sr[s] / 0.42; g.spr(I.track, x - Math.cos(an) * 0.8, y - Math.sin(an) * 0.8, 1.5, 0.9 * q, an, 0.8, 0, 0, 0, 0); g.spr(I.msha, x, y - Math.abs(Math.sin(this.time * 20)) * 0.06, 0.85 * q, 0.85 * q, 0, 1, 0, 0, 0, 0); }
      else if (k === SH.HO) { z = clamp(1 - sim.sl[s] / 0.34, 0, 1); g.spr(I.bird, x, y - Math.sin(z * PI) * 1.2 - 0.2, 0.9, 0.9, an, 1, 0, 0, 0, 0); }
      else if (k === SH.YARI) { g.spr(I.ink, x - Math.cos(an) * 2.6, y - Math.sin(an) * 2.6 - 0.2, 1.5, 4.2, an + PI, 0.7, 0, 0, 0, 0); g.spr(I.mkyo, x - Math.cos(an) * 1.0, y - Math.sin(an) * 1.0 - 0.2, 2, 2, an + PI / 2, 1, 0, 0, 0, 0); }
      else if (k === SH.BOUNCE) { g.spr(I.ink, x - Math.cos(an) * 1.3, y - Math.sin(an) * 1.3 - 0.2, 0.75, 2.4, an + PI, 0.8, 0, 0, 0, 0); g.spr(I.mkaku, x, y + 0.7, 1.7, 1.7, this.time * 10 % TAU, 1, 0, 0, 0, 0); }
    }
    if (sim.mode === 'won') return;   // 勝ったら、技は片づける
    // 守り金
    w = sim.has('kin'); if (w) { var l = w.lv - 1, d = D.W.kin, n = d.n[l]; for (q = 0; q < (w.pro ? 2 : 1); q++) { var R = (d.rad[l] + q * 1.05) * Math.sqrt(sim.area), a0 = q ? -sim.goldA * 0.8 : sim.goldA, m = q ? n + 2 : n; for (i = 0; i < m; i++) { var b = a0 + i / m * TAU; x = kx + Math.cos(b) * R; y = ky + Math.sin(b) * R; g.spr(I.shadow, x, y + 0.16, 0.8, 0.8, 0, 1, 0, 0, 0, 0); g.spr(w.pro ? I.nkin : I.mkin, x, y + 0.12, 0.76, 0.76, Math.cos(b) * 0.2, 1, 0, 0, 0, 0); } } }
    // すじ角
    var B = sim.beam; if (B) { var p = B.t / B.dur, ra = B.spin ? B.a : PI / 4, gr = B.spin ? Math.min(1, B.t * 14) : Math.min(1, p * 1.3), fa = B.spin ? Math.min(1, (B.dur - B.t) * 9) : 1 - Math.pow(p, 3); for (i = 0; i < 4; i++) { b = ra + i * PI / 2; var len = B.len * gr, mid = 0.35 + len / 2; g.spr(I.ink, kx + Math.cos(b) * mid, ky + Math.sin(b) * mid - 0.35, len / 4, (B.w + 0.22) / 0.36 * 0.62, b + PI, 0.4 * fa, 0, 0, 0, 0); w = 0.62 + B.w * 0.8; for (q = 0; q < (B.spin ? 3 : 5); q++) { s = B.spin ? len * (q + 1) / 3 : p * 1.3 * B.len - q * w * 1.35; if (s < 1) continue; g.spr(B.spin ? I.nkaku : I.mkaku, kx + Math.cos(b) * (s - w * 0.5), ky + Math.sin(b) * (s - w * 0.5) - 0.35, w, w, b + PI / 2, Math.min(1, (B.dur - B.t) * 14), 0, 0, 0, 0); } } }
    // 竜
    var G = sim.dragon; if (G && sim.has('hi') && sim.has('hi').pro) { var ar = Math.sqrt(sim.area); for (i = G.tail.length - 1; i >= 0; i--) { var t = G.tail[i], z2 = (1.15 - i * 0.075) * ar; g.spr(I.scale, t[0], t[1] - 0.2, z2, z2, i ? Math.atan2(G.tail[i - 1][1] - t[1], G.tail[i - 1][0] - t[0]) : G.a, 1, 0, 0, 0, 0); } var fl = Math.cos(G.a) < 0 ? -1 : 1; g.spr(I.ryu, G.x, G.y - 0.2, 1.05 * ar, 1.05 * ar * fl, G.a, 1, 0, 0, 0, 0); }
    // 火
    for (i = 0; i < sim.fires.length; i++) { var f = sim.fires[i], k2 = Math.min(1, f.t * 6, (f.life - f.t) * 3), n2 = f.r > 1.3 ? 6 : 5, ff = Math.floor(this.time * 9); for (q = 0; q < n2; q++) { b = q / n2 * TAU + i; g.spr(I['flame' + ((ff + q) % 3)], f.x + Math.cos(b) * f.r * 0.6, f.y + Math.sin(b) * f.r * 0.5 + 0.12, 0.8 * k2, 0.95 * k2, 0, 1, 0, 0, 0, 0); } }
  };

  // ---------------------------------------------------------------- 一瞬の絵
  P.effects = function (sim, dt, under, kx, ky) {
    var g = this.g, I = this.i, i, f, t, s; for (i = this.fx.length - 1; i >= 0; i--) {
      f = this.fx[i]; var u = f.k === 'splat' || f.k === 'splatr' || f.under; if (!!u !== under) continue; f.t += dt; t = f.t / f.life; if (t >= 1) { this.fx.splice(i, 1); continue; } s = f.sz || 1;
      switch (f.k) {
        case 'hit': g.spr(I.hit, f.x, f.y, s * (0.7 + t * 0.5), s * (0.7 + t * 0.5), f.x * 7, 1 - t * 0.4, 0, 0, 0, 0); break;
        case 'splat': g.spr(I['splat' + (Math.abs(Math.floor(f.x * 7)) % 3)], f.x, f.y, s * (0.8 + ease(t * 6) * 0.2), s * 0.9 * (0.8 + ease(t * 6) * 0.2), f.x * 3, 0.6 * (1 - t), 0, 0, 0, 0); break;
        case 'splatr': g.spr(I.splatr, f.x, f.y, s * ease(t * 3), s * ease(t * 3), f.x * 3, 0.8 * (1 - t), 0, 0, 0, 0); break;
        case 'ring': { var q = f.grow === -1 ? 1.2 - t * 0.4 : ease(t); g.spr(I.ring, f.x, f.y, s * q, s * q, 0, (1 - t) * (f.w ? 1 : 0.7), f.c[0], f.c[1], f.c[2], 1); if (f.w) g.spr(I.ring, f.x, f.y, s * q * 0.94, s * q * 0.94, 0, 1 - t, f.c[0], f.c[1], f.c[2], 1); break; }
        case 'burst': g.spr(I.burst, f.x, f.y, s * (0.55 + ease(t) * 0.6), s * (0.55 + ease(t) * 0.6), f.x, 1 - t * t, 0, 0, 0, 0); break;
        case 'spr': g.spr(f.id, f.x, f.y, s, s, 0, Math.min(1, (1 - t) * 1.6), 0, 0, 0, 0); break;
        case 'bolt': g.spr(I.bolt, f.x, f.y, 1.15 * (Math.floor(t * 4) % 2 ? -1 : 1), 1.7, 0, 1 - t * t, 0, 0, 0, 0); break;
        case 'bite': { var cl = t < 0.45 ? 1 - ease(t / 0.45) : 0; g.spr(I.jaw, kx, ky - 0.4 - cl * s * 0.6, s * 0.92, s * 0.9, 0, 1 - Math.pow(t, 4), 0, 0, 0, 0); g.spr(I.jaw, kx, ky - 0.4 + cl * s * 0.6, s * 0.92, -s * 0.9, 0, 1 - Math.pow(t, 4), 0, 0, 0, 0); g.spr(I.nki, kx, ky - 0.1 - s * 0.95 - cl * s * 0.6, 0.95, 0.95, 0, 1 - Math.pow(t, 4), 0, 0, 0, 0); break; }
        case 'whale': { var z = clamp((f.t - 0.3) / 0.65, 0, 1); if (f.t > 0.3) g.spr(I.whale, f.x - 0.4 * s, f.y - Math.sin(z * PI) * 1.9 * s + 0.2, s * 0.95, s * 0.95, -0.5 + z * 1.1, Math.min(1, (1 - z) * 4), 0, 0, 0, 0); break; }
        case 'wave': g.spr(I.wave, f.x, f.y, s * (0.5 + ease(t) * 0.6), s * (0.5 + ease(t) * 0.55), t * 0.5, 1 - t * t, 0, 0, 0, 0); break;
        case 'fall': { var e = this.E[f.e]; g.spr(e[0] === undefined ? this.E[0][0] : e[0], f.x + Math.cos(f.a) * t * 0.3, f.y + Math.sin(f.a) * t * 0.3, KD[f.e].sz, KD[f.e].sz * (1 - t * 0.35), (Math.cos(f.a) < 0 ? -1 : 1) * ease(t) * 1.5, 1 - Math.pow(t, 5), 0, 0, 0, 0); break; }
        case 'cut': g.spr(I.ink, f.x, f.y - 0.3, 0.5, 1.1, f.a, 0.8 * (1 - t), 0, 0, 0, 0); break;
        case 'nari': { var h = Math.sin(Math.min(1, t * 1.4) * PI) * 2.2, w = Math.cos(t * PI * 6); g.spr(f.id, kx, ky - 1 - h, 1.9 * (t > 0.8 ? 1 : Math.max(0.12, Math.abs(w))), 1.9, 0, t > 0.85 ? (1 - t) * 6.6 : 1, 0, 0, 0, 0); break; }
      }
    }
  };

  // ---------------------------------------------------------------- 場所の空気（木もれ日・雪・窓の光）
  P.overlay = function (sim, dt) {
    var g = this.g, I = this.i, o = this.look.over, i, t = this.time, cx = this.cx, cy = this.cy, w = this.vw, h = this.vh, wrap = function (v, m) { return ((v % m) + m) % m; };
    if (o === 'komorebi') for (i = 0; i < 5; i++) { var px = wrap(i * 5.3 - cx * 0.9 + Math.sin(t * 0.5 + i) * 0.35, w + 6) - w / 2 - 3, py = wrap(i * 6.1 - cy * 0.9 + Math.cos(t * 0.4 + i * 2) * 0.3, h + 6) - h / 2 - 3; g.spr(I.leafs, cx + px, cy + py, 1.15, 1.15, i * 1.3 + Math.sin(t * 0.3 + i) * 0.08, 0.13, 0, 0, 0, 0); }
    else if (o === 'mado') for (i = 0; i < 2; i++) g.spr(I.window, cx + wrap(i * 9 - cx * 0.95, w + 8) - w / 2 - 4, cy + wrap(i * 8 - cy * 0.95, h + 8) - h / 2 - 4, 1.7, 1.7, 0, 0.13, 1, 0.96, 0.8, 1);
    else if (o === 'yuki') for (i = 0; i < 26; i++) { var a = i * 2.4; g.spr(I.disc, cx + wrap(a * 1.7 + Math.sin(t * 0.7 + i) * 0.6 - cx * 0.9, w + 1) - w / 2, cy + wrap(a * 2.9 + t * (0.8 + (i % 5) * 0.16) - cy * 0.9, h + 1) - h / 2, 0.05 + (i % 3) * 0.03, 0.05 + (i % 3) * 0.03, 0, 0.85, 1, 1, 1, 1); }
    else if (o === 'akari') { g.spr(I.disc, cx, cy, Math.max(w, h) * 0.34, Math.max(w, h) * 0.34, 0, 0.09 + Math.sin(t * 5) * 0.008, 1, 0.86, 0.5, 1); }
  };
  /** 画面の外にある、行ってほしい所の矢じるし */
  P.pointers = function (sim, st) {
    var g = this.g, I = this.i, self = this, pad = st.pad || [0.6, 0.6, 0.6, 0.6]; if (sim.mode !== 'play') return; var P0 = function (x, y, id, s, ar) { var dx = x - self.cx, dy = y - self.cy, L = -self.vw / 2 + pad[3], R = self.vw / 2 - pad[1], T = -self.vh / 2 + pad[0], B = self.vh / 2 - pad[2]; if (dx > L && dx < R && dy > T && dy < B) return; var a = Math.atan2(dy, dx), c = Math.cos(a), q = Math.sin(a), k = Math.min(c > 0 ? R / c : c < 0 ? L / c : 1e9, q > 0 ? B / q : q < 0 ? T / q : 1e9), b = 1 + Math.sin(self.time * 6) * 0.08; g.spr(ar, self.cx + c * k, self.cy + q * k, s * b, s * b, a, 1, 0, 0, 0, 0); if (id !== undefined) g.spr(id, self.cx + c * (k - 0.95), self.cy + q * (k - 0.95) + 0.35, s * 0.8, s * 0.8, 0, 1, 0, 0, 0, 0); };
    if (sim.zone && sim.promotable().length) P0(sim.zone.x, sim.zone.y, I.flag, 1.1, I.arrowg); for (var i = 0; i < sim.n && sim.bigs; i++) { var j = sim.act[i]; if (KD[sim.ek[j]].big && !KD[sim.ek[j]].boss) P0(sim.ex[j], sim.ey[j], this.Fl[sim.ek[j]], 0.8, I.arrow); }
  };

  // ================================================================ 王手の盤（7×7）
  /** m：sim.mate　t：出てからの秒　left：のこりの割合　aim：いま指している向き [dx, dy]　done：答えたあとの秒（まだなら -1） */
  P.mate = function (sim, t, left, aim, done) {
    var g = this.g, I = this.i, m = sim.mate, N = m.n, cx = this.cx, cy = this.cy + this.vh * (this.vw > this.vh ? 0.02 : 0.06), side = Math.min(this.vw * 0.95, this.vh * (this.vw > this.vh ? 0.92 : 0.62)), u = side / N, p = ease(t / 0.28), x0 = cx - side / 2, y0 = cy - side / 2, self = this, i, q, at = function (x, y) { return [x0 + (x + 0.5) * u, y0 + (y + 0.5) * u]; }, hide = m.lv >= 3 && t > 1.0 && done < 0; this.mateBox = { x: x0, y: y0, u: u };
    g.rect(cx, this.cy, this.vw + 2, this.vh + 2, 0, SUMI[0], SUMI[1], SUMI[2], 0.72 * p); g.rect(cx, cy, side + 0.36, side + 0.36, 0, SUMI[0], SUMI[1], SUMI[2], p); g.rect(cx, cy, side, side, 0, 0.9, 0.73, 0.45, p); if (p < 0.5) return;
    // となりの8マス：利いている所は朱、逃げられる所は白くあける
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; q = at(m.c + dx, m.c + dy); var bad = !m.exits.some(function (e) { return e[0] === dx && e[1] === dy; }); if (bad) { if (!hide) g.spr(I.stripe, q[0], q[1], u, u, 0, 1, SHU[0], SHU[1], SHU[2], 0.35); } else if (m.lv < 2 || done >= 0) { g.rect(q[0], q[1], u * 0.96, u * 0.96, 0, 1, 0.98, 0.9, 0.7 + 0.25 * Math.sin(t * 7)); g.spr(I.ring, q[0], q[1], u * 0.32, u * 0.32, 0, 0.9, 0.18, 0.36, 0.49, 1); } if (aim && aim[0] === dx && aim[1] === dy) { [[0, -0.5, 1, 0.09], [0, 0.5, 1, 0.09], [-0.5, 0, 0.09, 1], [0.5, 0, 0.09, 1]].forEach(function (r) { g.rect(q[0] + r[0] * u, q[1] + r[1] * u, r[2] * u + 0.05, r[3] * u + 0.05, 0, SUMI[0], SUMI[1], SUMI[2], 1); }); } }
    for (i = 0; i <= N; i++) { var w = i % N ? 0.045 : 0.1; g.rect(x0 + i * u, cy, w, side, 0, SUMI[0], SUMI[1], SUMI[2], 0.85); g.rect(cx, y0 + i * u, side, w, 0, SUMI[0], SUMI[1], SUMI[2], 0.85); }
    // 筋（王さまに利いている駒からの線）
    if (!hide) m.pieces.forEach(function (pc, i) { if (!m.reach[i].some(function (c) { return c[0] === m.c && c[1] === m.c; })) return; var a = at(pc.x, pc.y), b = at(m.c, m.c); g.line(a[0], a[1], a[0] + (b[0] - a[0]) * ease((t - 0.3) * 3), a[1] + (b[1] - a[1]) * ease((t - 0.3) * 3), 0.13, SHU[0], SHU[1], SHU[2], 0.85); });
    m.pieces.forEach(function (pc, i) { var d = clamp((t - 0.1 - i * 0.07) / 0.14, 0, 1); if (d <= 0) return; var a = at(pc.x, pc.y); g.spr(I['b' + pc.k], a[0], a[1], u * 0.92 * (1.7 - d * 0.7), u * 0.92 * (1.7 - d * 0.7), 0, d, 0, 0, 0, 0); });
    var k = at(m.c, m.c), kx = k[0], ky = k[1]; if (done >= 0 && m.moved) { var z = at(m.c + m.moved[0], m.c + m.moved[1]), e = ease(done / 0.16); kx += (z[0] - kx) * e; ky += (z[1] - ky) * e - Math.sin(Math.min(1, done / 0.16) * PI) * u * 0.5; } else if (aim) { kx += aim[0] * u * 0.12; ky += aim[1] * u * 0.12; } g.spr(I['k0' + Math.min(2, sim.escapes) + '1'], kx, ky + u * 0.45, u * 0.84, u * 0.84, Math.sin(t * 30) * 0.03 * (done < 0 ? 1 : 0), 1, 0, 0, 0, 0); void left; void self;
  };
  root.Draw = Draw;
})(typeof self !== 'undefined' ? self : this);
