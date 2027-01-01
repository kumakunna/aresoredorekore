/* mate.js — 王手：逃げ道さがし
 *
 * 体力が無くなった時に出る、7×7 の小さな盤。まん中が王さま、相手の駒はみんな下を向いている。
 * どのマスが危ないかは、**本物の将棋の利き**で決める（王さまが動いたあとの筋も通す・駒のうしろへは利かない）。
 * 画面も時計も知らない（tests からも呼べる）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Mate = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var N = 7, C = 3;
  var O4 = [[0, 1], [0, -1], [1, 0], [-1, 0]], X4 = [[1, 1], [-1, 1], [1, -1], [-1, -1]], GOLD = [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1]];
  /** 1マスだけ動ける向き（y が増える方＝下＝相手の前） */
  var STEP = { fu: [[0, 1]], kei: [[-1, 2], [1, 2]], gin: [[0, 1], [-1, 1], [1, 1], [-1, -1], [1, -1]], kin: GOLD, to: GOLD, uma: O4, ryu: X4 };
  /** どこまでも行ける向き */
  var RAY = { kyo: [[0, 1]], kaku: X4, uma: X4, hi: O4, ryu: O4 };
  var CH = { fu: '歩', kyo: '香', kei: '桂', gin: '銀', kin: '金', to: 'と', kaku: '角', uma: '馬', hi: '飛', ryu: '竜' };

  function at(ps, x, y) { for (var i = 0; i < ps.length; i++) if (ps[i].x === x && ps[i].y === y) return i; return -1; }
  /** 駒 p が利いているマスを全部。王さまは、通りぬける物として数える（逃げた先まで筋がのびるため） */
  function reach(ps, p) {
    var out = [];
    (STEP[p.k] || []).forEach(function (d) { var x = p.x + d[0], y = p.y + d[1]; if (x >= 0 && y >= 0 && x < N && y < N) out.push([x, y]); });
    (RAY[p.k] || []).forEach(function (d) {
      for (var x = p.x + d[0], y = p.y + d[1]; x >= 0 && y >= 0 && x < N && y < N; x += d[0], y += d[1]) { out.push([x, y]); if (at(ps, x, y) !== -1) break; }
    });
    return out;
  }
  function danger(ps) {
    var g = []; for (var i = 0; i < N * N; i++) g.push(0);
    ps.forEach(function (p) { reach(ps, p).forEach(function (c) { g[c[1] * N + c[0]]++; }); });
    return g;
  }
  /** 逃げられるマス（となりの8つのうち、空いていて、だれも利いていない所） */
  function exits(ps, g) {
    var out = [];
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (at(ps, C + dx, C + dy) === -1 && !g[(C + dy) * N + C + dx]) out.push([dx, dy]);
    }
    return out;
  }

  // 回数がふえるほど、駒がふえて、逃げ道がへって、時間が短くなる
  var LEVELS = [
    { n: [2, 3], safe: [3, 5], sec: 4.5, near: 0, pool: ['hi', 'kaku', 'kyo', 'kin', 'gin', 'hi', 'kaku'] },
    { n: [3, 4], safe: [2, 3], sec: 3.4, near: 0.3, pool: ['hi', 'kaku', 'kyo', 'kei', 'kin', 'gin', 'to'] },
    { n: [4, 5], safe: [1, 2], sec: 2.7, near: 0.5, pool: ['hi', 'kaku', 'uma', 'ryu', 'kyo', 'kei', 'kin', 'gin', 'to'] },
    { n: [4, 6], safe: [1, 1], sec: 2.1, near: 0.6, pool: ['hi', 'kaku', 'uma', 'ryu', 'kyo', 'kei', 'kin', 'gin', 'to'] }
  ];
  /** rnd：0〜1 を返す関数　lv：この対局で何回目の王手か（0から） */
  function make(rnd, lv) {
    var L = LEVELS[Math.min(lv, LEVELS.length - 1)];
    for (var t = 0; t < 4000; t++) {
      var ps = [], n = L.n[0] + Math.floor(rnd() * (L.n[1] - L.n[0] + 1)), big = 0;
      for (var i = 0; i < n * 8 && ps.length < n; i++) {
        var k = L.pool[Math.floor(rnd() * L.pool.length)], isBig = !!RAY[k] && k !== 'kyo';
        if (isBig && big >= 3) continue;
        var x = Math.floor(rnd() * N), y = Math.floor(rnd() * N), far = Math.max(Math.abs(x - C), Math.abs(y - C));
        if (!far || at(ps, x, y) !== -1 || (far === 1 && rnd() > L.near)) continue;
        if ((k === 'fu' || k === 'kyo') && y === N - 1 || k === 'kei' && y >= N - 2) continue;   // 行きどころの無い駒は、置けない（将棋の決まり）
        ps.push({ k: k, ch: CH[k], x: x, y: y }); if (isBig) big++;
      }
      if (ps.length < n) continue;
      var g = danger(ps); if (!g[C * N + C]) continue;                                            // 王手になっている
      // となりの駒は、うしろから守られている物だけ（取って逃げる手を作らない。逃げ道は、いつも空いたマス）
      if (ps.some(function (p) { return Math.max(Math.abs(p.x - C), Math.abs(p.y - C)) === 1 && !g[p.y * N + p.x]; })) continue;
      // 何もしていない駒があると、見た目だけ多くなる。どの駒も、まわりの9マスのどこかに利いている
      if (!ps.every(function (p) { return reach(ps, p).some(function (c) { return Math.abs(c[0] - C) <= 1 && Math.abs(c[1] - C) <= 1; }); })) continue;
      var ex = exits(ps, g); if (ex.length < L.safe[0] || ex.length > L.safe[1]) continue;
      return { n: N, c: C, pieces: ps, danger: g, exits: ex, sec: L.sec, lv: lv, reach: ps.map(function (p) { return reach(ps, p); }) };
    }
    var f = [{ k: 'hi', ch: '飛', x: C, y: 0 }, { k: 'kaku', ch: '角', x: 0, y: 0 }], fg = danger(f);
    return { n: N, c: C, pieces: f, danger: fg, exits: exits(f, fg), sec: L.sec, lv: lv, reach: f.map(function (p) { return reach(f, p); }) };
  }
  return { make: make, reach: reach, danger: danger, exits: exits, LEVELS: LEVELS, N: N, C: C, CH: CH };
});
