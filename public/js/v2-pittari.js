/**
 * public/js/v2-pittari.js — 「ぴったり10秒」の画面（指示68-4）。新しい見た目（V2 の部品）で組む。
 *
 * 字を組むだけ。時計を動かす・押した時に測るのは index.html（pittariRender・PittariLogic.Stopwatch）。
 * 時計の字は [data-pt-clock] に入れる（index.html が 30ミリ秒ごとに書きかえ、見えている時間が過ぎたら「？」にする）。
 *
 * ---- 秘密 ----
 *   はかっている間に描く物は、目標・時計（見えている間だけ）・自分が押したか、だけ。
 *   タイムも「だれが押したか」もサーバーが開くまで配らないので、ここには来ない。
 *
 * view：{ data（publicView）, you（privateFor）, meId, members, host, fesRoom, fes:{ inset }, local:{ stopped（この端末で押した） } }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.V2Pittari = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function T() { return (typeof UiText !== 'undefined' && UiText.PITTARI) || {}; }
  function K() { return (typeof V2 !== 'undefined') ? V2 : null; }
  function F() { return (typeof V2Fes !== 'undefined') ? V2Fes : null; }
  function L() { return (typeof PittariLogic !== 'undefined') ? PittariLogic : null; }
  function e(s) { return K().esc(s); }

  function isPlayer(view) {
    return ((view.data || {}).players || []).some(function (p) { return p.id === view.meId; });
  }
  /** 上の行：何回目・目標・2倍 */
  function topRow(view) {
    var d = view.data || {}, V = K(), t = T();
    return '<div class="v2-otop"><span class="v2-opill"><b class="v2-num">' + V.digits(d.round || 1) + '</b><small>/' + V.digits(d.total || 5) + '</small>' + e(t.回目) + '</span>' +
      '<span class="v2-omode">' + e(t.目標 + ' ' + d.target + t.秒) + '</span>' +
      (d.double ? '<span class="v2-ptx2">' + e(t.二倍) + '</span>' : '') + '</div>';
  }

  // ===================== スマホ =====================
  function phone(view) {
    var d = view.data || {}, V = K(), t = T();
    var head = V.bgHtml() + V.brandHtml() + V.cornerHtml({});
    if (!isPlayer(view) && d.phase !== 'ended') {
      return head + '<div class="v2-in">' + V.hdHtml('', t.見ていて見出し) + '<p class="v2-note">' + e(t.見ていてね) + '</p></div>';
    }
    if (d.phase === 'roundResult') return head + '<div class="v2-in is-noband v2-oph">' + topRow(view) + lineHtml(view, false) + mineHtml(view) + '</div>';
    if (d.phase === 'ended') return head + '<div class="v2-in is-scroll is-noband v2-oph">' + resultBody(view, false) + endButtons(view) + '</div>';
    if (d.phase === 'run') return head + '<div class="v2-in is-noband v2-oph v2-ptrun">' + topRow(view) + runHtml(view) + '</div>';
    return head + '<div class="v2-in is-noband v2-oph v2-ptrun">' + topRow(view) + setHtml(view, false) + '</div>';
  }
  /** よーい（スマホと TV） */
  function setHtml(view, tv) {
    var d = view.data || {}, V = K(), t = T();
    // 指示68-T 3：時計が最初から見えない回は「よーい……」を大きく（スタートの字も大きい・index.html の pittariFx）
    // 指示76 3-1（くまくんの答え 4.B）：遊んでいる最中の TV は1語。説明（時計は3秒で消えます…）はスマホに大きく。
    // 見えない回の TV は1語の札だけ（t.見えない回TV）
    return '<div class="v2-ptset' + (tv ? ' is-tv' : '') + (d.show === false ? ' is-blind' : '') + '"><div class="v2-ptready">' + e(t.よーい) + '</div>' +
      '<div class="v2-pttgt"><b class="v2-num">' + V.digits(d.target || 10) + '</b><span>' + e(t.秒) + '</span></div>' +
      (tv ? (d.show === false ? '<div class="v2-ptword">' + e(t.見えない回TV) + '</div>' : '')
          : '<p class="v2-ptguide">' + e(d.show === false ? t.見えない回 : t.三秒で消える) + '</p>') + '</div>';
  }
  /** はかる（スマホ）：時計と大きなボタンだけ。押したら「ストップ！」だけ（タイムは出さない） */
  function runHtml(view) {
    var t = T(), loc = view.local || {}, you = view.you || {};
    if (loc.stopped || you.stopped) {
      return '<div class="v2-ptdone"><div class="v2-ptstop">' + e(t.ストップ済) + '</div><div class="v2-hint v2-c" role="status">' + e(t.開くまで) + '</div></div>';
    }
    // 指示76 3-1・A17：説明は時計とボタンのあいだに大きく（それまでは画面のいちばん下に小さく・iPhone の下のバーに近かった）
    return '<div class="v2-ptclock" data-pt-clock aria-hidden="true">0.0</div>' +
      '<p class="v2-ptguide">' + e(t.心の中で) + '</p>' +
      '<button type="button" class="v2-ptbtn" data-pt-stop>' + e(t.ストップ) + '</button>';
  }
  function mineHtml(view) {
    var you = view.you || {}, t = T(), V = K(), Lg = L();
    if (you.myDiff == null) return '';
    var top = you.myRank === 1;
    // 指示68-T 二の束3：TV がいる部屋では、自分の差・順位・+点は TV の冠（timeline の end）と同じ時刻に
    var at = V.tvAt(view, timeline(((view.data || {}).reveal || {}).rows || []).end);
    return '<div class="v2-omine' + (top ? ' is-got' : '') + '"' + at + '><span class="v2-lbl">' + e(t.あなた) + '</span>' +
      '<b>' + e(Lg.diffText(you.myDiff)) + '</b><span class="v2-ptrk">' + e(you.myRank + t.位) + '</span>' +
      (you.myPoints ? '<span class="v2-oplus">' + e('+' + you.myPoints + t.点) + '</span>' : '') + '</div>';
  }

  /**
   * 開く：数直線（目標が真ん中）に、遠い人から順に名前が落ちてくる → いちばん近い人に冠。差は「+0.12秒」の形。
   * 名前の札は重ならないように段（lane）を分けて置く。**近い人から先に段を決める**（冠の人をいちばん下＝線の近くに）。
   * 近い人ほど目標のまわりに集まるので、線は「平方根の目盛り」（真ん中を広く、端をせまく）。端の目盛りは本当の秒。
   * 段は TV 8段・スマホ 6段まで。それより多い時は重なりのいちばん少ない段に置く（画面の外へ出さない）。
   * 落ちてくる順の遅れは「演出の速さ」をかける（--fx-scale）
   */
  function lineHtml(view, tv) {
    var d = view.data || {}, r = d.reveal || {}, t = T(), Lg = L();
    var rows = r.rows || [];
    var far = rows.reduce(function (m, x) { return Math.max(m, Math.abs(x.diff)); }, 0);
    var range = Math.max(1000, Math.ceil(far * 1.15 / 500) * 500);
    var 幅 = tv ? 1700 : 340, 段の上限 = tv ? 8 : 6;
    var posOf = function (diff) { return 50 + (diff < 0 ? -1 : 1) * Math.sqrt(Math.abs(diff) / range) * (tv ? 42 : 30); };
    var wOf = function (x) { return ((tv ? x.name.length * 46 + 7 * 27 + 60 : x.name.length * 14 + 22) / 幅) * 100; };
    var lanes = [], laneOf = {};
    rows.slice().reverse().forEach(function (x) {   // 近い人から
      var pos = posOf(x.diff), w = wOf(x);
      var 重なり = function (k) { return (lanes[k] || []).filter(function (s) { return Math.abs(s.pos - pos) < (s.w + w) / 2; }).length; };
      var lane = 0;
      while (lane < 段の上限 && 重なり(lane)) lane++;
      if (lane >= 段の上限) {
        lane = 0;
        for (var k = 1; k < 段の上限; k++) if (重なり(k) < 重なり(lane)) lane = k;
      }
      (lanes[lane] = lanes[lane] || []).push({ pos: pos, w: w });
      laneOf[x.id] = lane;
    });
    // 指示68-T 二の束3：TV がいる部屋のスマホは、札を TV で刺さるのと同じ時刻に1枚ずつ（自分の遅れは無し）
    var V = K(), 待つ = !tv && V.hasTv(view), tl = timeline(rows);
    var pins = rows.map(function (x, i) {
      var win = x.rank === 1;
      return '<div class="v2-ptpin' + (win ? ' is-win' : '') + (x.diff === 0 ? ' is-perfect' : '') + '" style="left:' + posOf(x.diff).toFixed(2) + '%;--lane:' + laneOf[x.id] +
        ';animation-delay:' + (待つ ? '0s' : 'calc(' + (0.4 + i * 0.28).toFixed(2) + 's * var(--fx-scale))') + '"' + (待つ ? V.tvAt(view, tl.pins[i].at + tl.pins[i].dur) : '') + '>' +
        (win ? '<span class="v2-ptcrown" aria-hidden="true">👑</span>' : '') +
        '<span class="v2-ptname v2-cut">' + e(x.name) + '</span><span class="v2-ptdiff">' + e(Lg.diffText(x.diff)) + '</span></div>';
    }).join('');
    var 段 = Math.max(1, lanes.length);
    var 秒 = (range / 1000).toFixed(range % 1000 ? 1 : 0);
    return '<div class="v2-ptwrap' + (tv ? ' is-tv' : '') + '">' +
      (r.perfect && r.perfect.length ? '<div class="v2-oban is-gold"' + (待つ ? V.tvAt(view, tl.end) + ' style="animation-delay:0s"' : '') + '>' + e(t.ぴったり) + '</div>' : '') +
      '<div class="v2-ptline" style="--lanes:' + 段 + '">' + pins +
        '<div class="v2-ptaxis"><i class="v2-pttick"></i></div>' +
        '<div class="v2-ptmarks"><span>' + e('-' + 秒 + t.秒) + '</span><span class="is-c">' + e(r.target + t.秒) + '</span><span>' + e('+' + 秒 + t.秒) + '</span></div>' +
      '</div>' +
      (!rows.length ? '<p class="v2-note v2-c">' + e(t.だれも) + '</p>' : '') +
    '</div>';
  }

  /**
   * 開く（TV）：見せ場の台本（docs/指示68/68-4 の「ぴったり10秒の開く」）のとおり。
   *   0.00〜0.75 ため   … 画面が少し暗くなり、大きな物差し（目標の秒が真ん中・左右に±3秒）が下からせり上がる
   *   0.75〜    落ちる  … 名前の札が上から1枚ずつ落ちて、自分の秒に刺さる。遠い人から1枚0.25秒（多い時は縮める）。±3秒より遠い人は端に寄せる
   *   残り2人   寄る    … 物差しがぐっと拡大（±0.5秒の目盛り）。最後の2人はゆっくり（0.5秒ずつ）
   *   最後の1人 ほめる  … 刺さった瞬間に冠。名前が大きく、差「+0.12秒」。0.00秒なら金の粒と「ぴったり！」の帯
   * 名前を大きく出すのは、いちばん近い人だけ（決まり5）。全部で5秒以内。時刻はどれも「演出の速さ」をかける。
   * 音は index.html（pittariFx）が、ここが返す時刻（timeline）で鳴らす
   */
  function timeline(rows) {
    var n = rows.length, m = Math.max(0, n - 2);
    var per = Math.min(0.25, m ? 2.1 / m : 0.25);
    var t = [], i;
    for (i = 0; i < m; i++) t.push({ at: 0.75 + i * per, dur: per });
    var zoom = 0.75 + m * per + 0.05;
    var last = n - m;
    for (i = 0; i < last; i++) t.push({ at: zoom + 0.35 + i * 0.5, dur: 0.45 });
    var end = n ? t[n - 1].at + t[n - 1].dur + 0.1 : 0.9;
    return { pins: t, zoom: zoom, end: end };
  }
  function zoomOf(rows) {
    var near = rows.slice(-2).reduce(function (m, x) { return Math.max(m, Math.abs(x.diff)); }, 0);
    return Math.max(1, Math.min(6, 3000 / Math.max(near * 1.4, 500)));
  }
  var ss = function (sec) { return 'calc(' + sec.toFixed(2) + 's * var(--fx-scale))'; };
  function tvRevealHtml(view) {
    var d = view.data || {}, r = d.reveal || {}, t = T(), Lg = L();
    var rows = r.rows || [];   // 遠い順
    var tl = timeline(rows), z = zoomOf(rows);
    var xOf = function (diff, zz) { return Math.max(-1.02, Math.min(1.02, diff / 3000 * zz)); };
    /**
     * 札は**いちばん近い3人だけ**（物差しの上・重ならない段に）。ほかの人は物差しの上の点と、線の下の小さい名前（3段まで）。
     * 16人でも読めるように（Claude チャット 2026-10-27）。冠の人の札には、ほかの札を重ねない
     */
    var 近い = rows.slice(-3), 遠い = rows.slice(0, Math.max(0, rows.length - 3));
    /**
     * 10/31：物差しの外（±3秒より遠い）の人の札が、右の端で切れて「+3秒」の字やロゴと重なっていた。
     *   ・札（端札）は、はみ出す時は点から内側へ寄せる（is-l／is-r。点の所に棒が立つのは同じ）
     *   ・いちばん下の段は、両端の「±3秒」の字の所をふさいでおく（重なる札は上の段へ）
     */
    var 寄せ = 30 / 1700 * 2, 目盛り = 160 / 1700 * 2, 端 = 50 / 46;
    function 並べる(list, zz, 字幅, 上限, 端札) {
      var lanes = 端札 ? [[{ pos: 端 - 目盛り / 2, w: 目盛り }, { pos: -端 + 目盛り / 2, w: 目盛り }]] : [], out = {};
      list.slice().reverse().forEach(function (x) {
        var pt = xOf(x.diff, zz), w = 字幅(x) / 1700 * 2;
        var side = 端札 ? (pt + w / 2 > 1 ? 'r' : pt - w / 2 < -1 ? 'l' : '') : '';
        var pos = side === 'r' ? pt - w / 2 + 寄せ : side === 'l' ? pt + w / 2 - 寄せ : pt;
        var 重なり = function (k) { return (lanes[k] || []).reduce(function (n, p) { return n + (Math.abs(p.pos - pos) < (p.w + w) / 2 ? (p.win ? 100 : 1) : 0); }, 0); };
        var lane = 0;
        while (lane < 上限 && 重なり(lane)) lane++;
        // 10/31：段が足りない時（端に遠い人が何人も集まった時）は、名前だけを内側へ1つずつずらして並べる（点は本当の所のまま）
        var nx = 0;
        if (lane >= 上限 && !端札) {
          var dir = pos > 0 ? -1 : 1, 元 = pos;
          for (var s2 = 1; s2 <= 8 && lane >= 上限; s2++) {
            pos = 元 + dir * s2 * w;
            lane = 0;
            while (lane < 上限 && 重なり(lane)) lane++;
          }
          nx = pos - 元;
        }
        if (lane >= 上限) { lane = 0; for (var k = 1; k < 上限; k++) if (重なり(k) < 重なり(lane)) lane = k; }
        (lanes[lane] = lanes[lane] || []).push({ pos: pos, w: w, win: x.rank === 1 });
        out[x.id] = { x: 端札 ? pt : pos - nx, lane: lane, side: side, nx: nx };
      });
      return out;
    }
    var 札幅 = function (x) { return x.name.length * 46 + 7 * 27 + 70; };
    var 名幅 = function (x) { return x.name.length * 44 + 40; };
    var 札 = 並べる(近い, z, 札幅, 3, true), 札0 = 並べる(近い, 1, 札幅, 3, true), 名前 = 並べる(遠い, z, 名幅, 3), 名前0 = 並べる(遠い, 1, 名幅, 3);
    var 早い = Math.max(0, rows.length - 2);
    var 左 = function (x) { return 'calc(50% + ' + (x * 46).toFixed(2) + '%)'; };
    var 位置 = {};
    rows.forEach(function (x, i) { 位置[x.id] = i; });
    // 外側：寄る時に動く（--l0 → left）。内側：上から落ちて刺さる（1枚ずつの時刻）
    var pins = 近い.map(function (x) {
      var i = 位置[x.id], p = tl.pins[i], 先 = i < 早い, a1 = 札[x.id];
      return '<div class="v2-ptp' + (x.rank === 1 ? ' is-win' : '') + (a1.side ? ' is-' + a1.side : '') + '" style="left:' + 左(a1.x) + ';--lane:' + a1.lane + ';--l0:' + 左(xOf(x.diff, 先 ? 1 : z)) + ';--n0:' + (先 ? 札0[x.id].lane : a1.lane) + '">' +
        '<div class="v2-ptp-in" style="animation-delay:' + ss(p.at) + ';animation-duration:' + ss(p.dur) + '">' +
        '<span class="v2-ptp-tag"><span class="v2-ptp-nm v2-cut">' + e(x.name) + '</span><span class="v2-ptp-df">' + e(Lg.diffText(x.diff)) + '</span></span><i class="v2-ptp-stick"></i></div></div>';
    }).join('');
    var dots = 遠い.map(function (x) {
      var i = 位置[x.id], p = tl.pins[i], a1 = 名前[x.id];
      return '<div class="v2-ptd' + (a1.x < -0.8 ? ' is-l' : a1.x > 0.8 ? ' is-r' : '') + '" style="left:' + 左(a1.x) + ';--row:' + a1.lane + ';--l0:' + 左(xOf(x.diff, 1)) + ';--r0:' + 名前0[x.id].lane + ';--nx:' + Math.round(a1.nx * 1700 / 2) + 'px">' +
        '<div class="v2-ptp-in" style="animation-delay:' + ss(p.at) + ';animation-duration:' + ss(p.dur) + '"><i class="v2-ptd-dot"></i><i class="v2-ptd-stick"></i>' +
        '<span class="v2-ptd-nm v2-cut">' + e(x.name) + '</span></div></div>';
    }).join('');
    var 上 = rows.filter(function (x) { return x.rank === 1; });
    var perfect = r.perfect && r.perfect.length;
    var 粒 = '';
    if (perfect) for (var i = 0; i < 36; i++) {
      粒 += '<i class="v2-ptgold-p" style="left:' + ((i * 37) % 100) + '%;top:' + (10 + (i * 53) % 80) + '%;animation-delay:' + ss(tl.end + 0.1 + (i % 9) * 0.05) + '"></i>';
    }
    var 端 = 3 / z;   // 寄ったあとの物差しの端（秒）
    var 字 = function (v) { return (v > 0 ? '+' : '-') + (Math.round(Math.abs(v) * 10) / 10) + t.秒; };
    return '<div class="v2-ptr' + (perfect ? ' is-perfect' : '') + '" style="--zt:' + ss(tl.zoom) + '">' +
      '<i class="v2-ptr-dim"></i>' +
      '<div class="v2-ptr-ruler">' +
        '<i class="v2-ptr-axis"></i><i class="v2-ptr-center"></i>' +
        '<div class="v2-ptr-marks' + (z > 1.01 ? ' is-wide' : '') + '"><span>' + e(字(-3)) + '</span><span>' + e(字(3)) + '</span></div>' +
        (z > 1.01 ? '<div class="v2-ptr-marks is-near"><span>' + e(字(-端)) + '</span><span>' + e(字(端)) + '</span></div>' : '') +
        dots + pins + '</div>' +
      (上.length ? '<div class="v2-ptwin" style="animation-delay:' + ss(tl.end) + '"><span class="v2-ptwin-c" aria-hidden="true">👑</span>' +
        '<span class="v2-ptwin-n v2-cut">' + e(上.map(function (x) { return x.name; }).join('・')) + '</span>' +
        '<span class="v2-ptwin-d">' + e(Lg.winDiffText(上.map(function (x) { return x.diff; }))) + '</span></div>' : '<div class="v2-ptwin is-none" style="animation-delay:' + ss(tl.end) + '">' + e(t.だれも) + '</div>') +
      (perfect ? '<div class="v2-ptgold" aria-hidden="true">' + 粒 + '</div><div class="v2-ptband" style="animation-delay:' + ss(tl.end + 0.15) + '">' + e(t.ぴったり) + '</div>' : '') +
    '</div>';
  }

  /** 結果（スマホ・TV・文化祭の結果の画面で同じ物） */
  function resultBody(view, tv, o) {
    var d = view.data || {}, res = d.result || {}, V = K(), t = T();
    var head = o && o.noHead ? '' : V.hdHtml('', t.結果, tv);
    var aw = res.awards || {};
    var awards = '<div class="v2-oaws"' + (tv || (view.fes && view.fes.phase) ? '' : V.tvAt(view, V.RANK_TL.top)) + '>' + [['perfect', t.ぴったりの人], ['master', t.名人]].filter(function (x) { return (aw[x[0]] || []).length; }).map(function (x) {
      var ns = aw[x[0]], 見せる = ns.slice(0, 6).join('・') + (ns.length > 6 ? t.ほか + (ns.length - 6) + t.人 : '');
      return '<div class="v2-oaw"><span class="v2-oaw-t">' + e(V.tvLabel(x[1], tv)) + '</span><span class="v2-oaw-n" data-v2-wrap>' + V.phrase(見せる) + '</span></div>';
    }).join('') + '</div>';
    var rk = res.ranking || [];
    var me = rk.filter(function (x) { return x.id === view.meId; })[0];
    return head +
      (me && !tv ? '<div class="v2-minebox"' + (view.fes && view.fes.phase ? '' : V.tvAt(view, V.RANK_TL.top)) + '><span>' + e(t.あなたの点) + '</span><b>' + V.digits(me.score) + '<small>' + e(t.点) + '</small></b></div>' : '') +
      awards +
      // 結果の見せ場（10/31・Claude チャットの台本）：TV は下の順位から出て最後に1位。スマホは TV で1位が出るまで待つ（V2.rankRevealHtml）
      V.rankRevealHtml(view, rk, tv, t.点);
  }

  function endButtons(view) {
    if (view.fesRoom) return '';
    var t = T();
    return '<div class="v2-spacer"></div>' + (view.host
      ? '<button type="button" class="v2-btn is-pri" data-v2game-act="again">' + e(t.つぎは) + '</button>' +
        '<button type="button" class="v2-btn is-sec" data-v2game-act="end">' + e(t.とじる) + '</button>'
      : '<div class="v2-hint v2-c" role="status">' + e(t.進行役が) + '</div>') +
      '<button type="button" class="v2-btn is-sec" data-v2game-act="leave">' + e(t.出る) + '</button>';
  }

  // ===================== TV =====================
  function tv(view) {
    var d = view.data || {}, inner;
    // 開く間は名前の壁をうすく（札の名前と見分けがつくように）
    // うしろの光の輪は出さない（壁が光の形に切れて、かたまりに見えた・指示68-S 4）
    var 壁 = 'is-ptwall' + (d.phase === 'roundResult' ? ' is-quietwall' : '');
    if (d.phase === 'roundResult') inner = '<div class="v2-otv">' + topRow(view) + tvRevealHtml(view) + '</div>';
    else if (d.phase === 'ended') inner = '<div class="v2-otv is-end">' + resultBody(view, true) + '</div>';
    else if (d.phase === 'run') inner = '<div class="v2-otv">' + topRow(view) + '<div class="v2-ptset is-tv">' +
      '<div class="v2-ptclock is-tv" data-pt-clock aria-hidden="true">0.0</div></div></div>';   // 指示76 3-1：説明は TV から消した（スマホに大きく）
    else inner = '<div class="v2-otv">' + topRow(view) + setHtml(view, true) + '</div>';
    return F().tvc(view, inner, { cls: 壁, names: (d.players || []).map(function (p) { return p.name; }) });
  }

  return { phone: phone, tv: tv, resultBody: resultBody, timeline: timeline };
});
