// public/js/v2-quiz2.js — クイズ王2.0「みんなで早答え」「数字ちかい方」の画面（指示68-5・新しい見た目）
//
// 描き方は index.html の v2GameRender（V2GAMES）が受け持つ。ここは「知らせ（view）→ HTML」だけ。
// 上の行・答えの札・玉・名前の札は みんなと同じ（v2-onaji.js）の物を、数直線・札・冠は ぴったり10秒（v2-pittari.js）の物を使う。
// 見せ場の秒は、画面と音（index.html の qhayaFx・qnearFx）で同じ timeline を使う。
//
// **秘密**：正解は開いたあとの reveal にしか無い（届いていない物からは描けない）。まちがえた人の名前は出さない（責めない）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.V2Quiz2 = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function T() { return (typeof UiText !== 'undefined' && UiText.QUIZ2) || {}; }
  function K() { return (typeof V2 !== 'undefined') ? V2 : null; }
  function F() { return (typeof V2Fes !== 'undefined') ? V2Fes : null; }
  function e(s) { return K().esc(s); }
  var KEYS = 'ABCD';
  var ss = function (sec) { return 'calc(' + sec.toFixed(2) + 's * var(--fx-scale))'; };

  /**
   * 指示76 3-1（くまくんの答え 4.B）：数字ちかい方の TV の問題文から「いちばん近い人の勝ち」を外す。
   * 問題の文そのものに入っている（quiz-tables.js の147問）ので、TV に出す時に「（いちばん近い人の勝ち）」「・いちばん近い人の勝ち」の所だけ。ほかの説明（平年値など）は残す。スマホはそのまま
   */
  function tvQ(q) { return String(q == null ? '' : q).replace(/（いちばん近い人の勝ち）/g, '').replace(/・いちばん近い人の勝ち/g, ''); }
  // 指示76 3-3（くまくんの答え 7.A）：答えるたびに問題の箱にともる光の粒（v2-q2spark）はやめた。止まった画面では迷子の点に見えた
  function isPlayer(view) {
    var d = view.data || {};
    return (d.players || []).some(function (p) { return p.id === view.meId; });
  }
  /** 上の行：何問目・遊び方・のこり時間（みんなと同じの上の行の札を使う） */
  function topRow(view, tv, mode) {
    var d = view.data || {}, V = K(), t = T();
    var answering = d.phase === 'choose' || d.phase === 'guess';
    // TV は時計の数字を出さない（答えている間は、ちぢむ帯が のこり時間。数字の時計は文化祭の「のこり分」と見分けがつかなかった）
    var clock = answering && view.end && !tv ? V.cd({ end: view.end, label: '', unit: t.秒 }) : '';
    return '<div class="v2-otop"><span class="v2-opill"><b class="v2-num">' + V.digits(d.round || 1) + '</b><small>/' + V.digits(d.total || 10) + '</small>' + e(t.問目) + '</span>' +
      // 遊び方の名前と層は TV だけ（スマホの細い幅では行が折れる）
      (tv ? '<span class="v2-omode">' + e(mode === 'near' ? t.ちかい : t.早答え帯) + (d.tier && mode !== 'near' ? '・' + e((t.層 || {})[d.tier] || '') : '') + '</span>' : '') +
      '<span class="v2-oclock">' + clock + '</span></div>';
  }
  /** 答えている間の帯（のこり時間でちぢむ・のこり3秒で赤い縁）。描き直しても、いまの長さから続ける */
  function barHtml(view, sec) {
    var d = view.data || {};
    var rem = Math.max(0, d.remainingMs == null ? sec * 1000 : (view.end ? view.end - Date.now() : d.remainingMs));
    var from = Math.min(1, rem / (sec * 1000));
    return '<div class="v2-q2bar"><i style="--from:' + from.toFixed(3) + ';animation-duration:' + Math.round(rem) + 'ms"></i>' +
      '<b style="animation-delay:' + Math.max(0, Math.round(rem - 3000)) + 'ms"></b></div>';
  }
  function endButtons(view) {
    if (view.fesRoom) return '';
    var t = T();
    return '<div class="v2-spacer"></div>' + (view.host
      ? '<button type="button" class="v2-btn is-pri" data-v2game-act="again">' + e(t.つぎは) + '</button>' +
        '<button type="button" class="v2-btn is-sec" data-v2game-act="end">' + e(t.とじる) + '</button>'
      : '<p class="v2-note v2-c">' + e(t.進行役が) + '</p>') +
      '<button type="button" class="v2-btn is-sec" data-v2game-act="leave">' + e(t.出る) + '</button>';
  }
  /** 結果（スマホ・TV・文化祭の結果で同じ物）：順位と、ほめる札 */
  function resultBody(view, tv, o, mode) {
    var d = view.data || {}, res = d.result || {}, V = K(), t = T();
    var head = o && o.noHead ? '' : V.hdHtml('', t.結果, tv);
    var 札 = mode === 'near' ? [t.ぴったりの人, res.perfect || []] : [t.早い人, res.fastestMost || []];
    var aws = 札[1].length ? '<div class="v2-oaws"' + (tv || (view.fes && view.fes.phase) ? '' : V.tvAt(view, V.RANK_TL.top)) + '><div class="v2-oaw"><span class="v2-oaw-t">' + e(V.tvLabel(札[0], tv)) + '</span><span class="v2-oaw-n" data-v2-wrap>' +
      V.phrase(札[1].slice(0, 6).join('・') + (札[1].length > 6 ? t.ほか + (札[1].length - 6) + t.人 : '')) + '</span></div></div>' : '';
    var rk = res.ranking || [];
    var me = rk.filter(function (x) { return x.id === view.meId; })[0];
    return head +
      (me && !tv ? '<div class="v2-minebox"' + (view.fes && view.fes.phase ? '' : V.tvAt(view, V.RANK_TL.top)) + '><span>' + e(t.あなたの点) + '</span><b>' + V.digits(me.score) + '<small>' + e(t.点) + '</small></b></div>' : '') + aws +
      // 結果の見せ場（10/31・Claude チャットの台本）：TV は下の順位から出て最後に1位。スマホは TV で1位が出るまで待つ（V2.rankRevealHtml）
      V.rankRevealHtml(view, rk, tv, t.点);
  }
  /** 大きく出す名前（いちばん早かった人・1位）の字の大きさ：箱は画面の幅の半分より広く、長い名前は字を小さくして1行に入れる */
  function bigFs(name, max) { return Math.max(96, Math.min(max, Math.floor(1560 / Math.max(1, String(name || '').length)))); }
  /**
   * 1位の発表（TV・最後）：照明が落ちる → ドラムロール1.5秒 → スポットライトが1人に → 名前が大きく・紙ふぶき（点滅しない）→ 順位
   */
  function champHtml(view, mode) {
    var d = view.data || {}, res = d.result || {}, t = T(), V = K();
    var who = (res.champion || []).join('・');
    var 粒 = '';
    for (var i = 0; i < 30; i++) 粒 += '<i class="v2-q2conf" style="left:' + ((i * 37) % 100) + '%;--c:' + ['#FFD84A', '#7FE7F2', '#F28AA8', '#FFFFFF'][i % 4] +
      ';animation-delay:' + ss(1.6 + (i % 10) * 0.05) + '"></i>';
    // 照明（暗さ・スポットライト）は TV 全体に当てる（箱の中に閉じると、ドラムロールの間「空の暗い四角」に見えた）
    return '<i class="v2-q2c-dim" aria-hidden="true"></i><i class="v2-q2c-spot" aria-hidden="true"></i>' +
      '<div class="v2-q2champ">' +
      '<div class="v2-q2c-hd">' + e(t.一位) + '</div>' +
      '<div class="v2-q2c-nm v2-cut" style="font-size:' + bigFs(who, 150) + 'px">' + e(who) + '</div>' + 粒 + '</div>' +
      '<div class="v2-q2c-rk">' + resultBody(view, true, { noHead: true }, mode) + '</div>';
  }

  // ===================== みんなで早答え =====================
  var HAYA = (function () {
    /**
     * 開く（TV）の秒（台本：docs/指示68/68-5「みんなで早答え：1問の開く」）
     *   0〜0.75 ため（照明が落ち、答えの札だけが並ぶ）→ 0.75〜1.75 人数ぶんの玉が札の上に落ちて積み上がる（玉はだれのか分からない）
     *   → 1.75〜2.5 スポットライトが札の上をゆれ動き、正解の札にカッと止まる（正解は金色・まちがいは暗く）
     *   → 2.5〜3.7 正解の札の玉が名前の札に変わる・いちばん早かった人の名前が大きく＋「1.2秒」→ 3問ごとに順位（4.2〜）
     */
    function timeline(view) {
      var d = view.data || {}, r = d.reveal || {}, counts = r.counts || [], C = Math.max(1, counts.length);
      var order = [], most = Math.max.apply(null, counts.concat([0]));
      for (var j = 0; j < most; j++) counts.forEach(function (n, k) { if (j < n) order.push({ k: k, j: j }); });
      var gap = order.length ? 0.7 / order.length : 0;
      order.forEach(function (o, i) { o.at = 0.75 + i * gap; o.land = o.at + 0.3; });
      // スポットライトのゆれ：札から札へ移り、正解の札で止まる（同じ札が光り直すまで 1/3 秒より長い・安全の決まり）
      var hops = [], H = C === 2 ? 3 : 4, dur = 0.75 / H, c = typeof r.correct === 'number' ? r.correct : 0;
      for (var i = 0; i < H; i++) hops.push({ k: ((c - (H - 1 - i)) % C + C) % C, at: 1.75 + i * dur, dur: dur });
      // say：「正解は……」の字（声 v16 の代わり・指示68-T 二の束2。声を止めたので、ためは字で見せる）
      return { drops: order, say: 1.75, hops: hops, stop: 2.5, tags: 2.6, fast: 3.0, rank: 4.2, end: r.ranking ? 4.7 : 3.7 };
    }
    function phone(view) {
      var d = view.data || {}, V = K(), you = view.you || {}, t = T();
      var head = V.bgHtml() + V.brandHtml() + V.cornerHtml({});
      if (!isPlayer(view) && d.phase !== 'ended') return head + '<div class="v2-in">' + V.hdHtml('', t.見ていて見出し) + '<p class="v2-note">' + e(t.見ていてね) + '</p></div>';
      if (d.phase === 'ended') return head + '<div class="v2-in is-scroll is-noband v2-oph">' + resultBody(view, false, null, 'haya') + endButtons(view) + '</div>';
      if (d.phase === 'unveil') return head + '<div class="v2-in is-noband v2-oph">' + topRow(view, false, 'haya') + mineOpen(view) + '</div>';
      var topic = d.topic || { q: '', choices: [] }, mine = typeof you.myPick === 'number' ? you.myPick : null;
      return head + '<div class="v2-in is-noband v2-oph">' + topRow(view, false, 'haya') +
        (d.double ? '<div class="v2-q2dbl">' + e(t.二倍) + '</div>' : '') +
        '<div class="v2-oq" data-v2-wrap>' + V.phrase(topic.q) + '</div>' +
        '<div class="v2-vlist v2-ochoices' + (mine != null ? ' is-chosen' : '') + '">' + topic.choices.map(function (c, k) {
          var on = mine === k;
          return '<div class="v2-vcard v2-ochoice' + (on ? ' is-on' : '') + '"' + (mine != null && !on ? ' data-dimok' : '') +
            ' role="button" tabindex="0"' + (mine != null ? ' aria-disabled="true"' : '') + ' data-qh-pick="' + k + '">' +
            '<span class="v2-okey">' + KEYS.charAt(k) + '</span><span class="v2-vt"><span class="v2-vn" data-v2-wrap data-v2-fit>' + V.phrase(c) + '</span></span>' +
            (on ? '<span class="v2-vok">' + V.icon('check') + e(t.答えた) + '</span>' : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="v2-hint v2-c" role="status">' + e(mine != null ? t.テレビ : t.押したら) + '</div></div>';
    }
    /** 開いたあと、自分のこと：当たったらほめる（点と秒）。まちがえた時は正解だけ静かに出す（責めない） */
    function mineOpen(view) {
      var d = view.data || {}, r = d.reveal || {}, you = view.you || {}, V = K(), t = T();
      var right = you.myRight === true;
      // 指示68-T 二の束3：TV がいる部屋では、正解・自分の結果・点は TV の正解の札が光る時刻（tl.stop）に
      var at = V.tvAt(view, timeline(view).stop);
      return '<div class="v2-oq" data-v2-wrap>' + V.phrase(r.q || '') + '</div>' +
        '<div class="v2-q2mine' + (right ? ' is-right' : '') + '"' + at + '>' +
          // 指示76 5-11（D3）：まちがえた時は「正解は C だんご」と「つぎはきっと！」を別の行に（「つぎはきっと C だんご」と読めた）
          (right ? '<b>' + e(t.正解) + '</b><span class="v2-num">+' + V.digits(you.myPoints || 0) + e(t.点) + '</span>' : '') +
          '<span class="v2-q2mine-a">' + e((right ? '' : t.正解の札 + ' ') + KEYS.charAt(r.correct) + '　' + ((r.choices || [])[r.correct] || '')) + '</span>' +
          (right ? '' : '<small>' + e(t.ざんねん) + '</small>') + '</div>' +
        '<div class="v2-minebox"' + at + '><span>' + e(t.あなたの点) + '</span><b>' + V.digits(you.myScore || 0) + '<small>' + e(t.点) + '</small></b></div>';
    }
    function tvChoose(view) {
      var d = view.data || {}, V = K(), t = T(), topic = d.topic || { q: '', choices: [] };
      return '<div class="v2-q2qa"><div class="v2-otq" data-v2-wrap data-v2-words>' + V.phrase(topic.q) + '</div>' + '</div>' +
        barHtml(view, 10) +
        '<div class="v2-ochs is-n' + topic.choices.length + '">' + topic.choices.map(function (c, k) {
          return '<div class="v2-och"><span class="v2-okey">' + KEYS.charAt(k) + '</span><span class="v2-och-t" data-v2-wrap data-v2-words="ch">' + V.phrase(c) + '</span></div>';
        }).join('') + '</div>' +
        (d.double ? '<div class="v2-q2dbl is-tv">' + e(t.二倍) + '</div>' : '');
    }
    function tvOpen(view) {
      var d = view.data || {}, r = d.reveal || {}, V = K(), t = T(), tl = timeline(view);
      var choices = r.choices || [], C = Math.max(1, choices.length), counts = r.counts || [];
      var 落ちる = {};
      tl.drops.forEach(function (o) { (落ちる[o.k] = 落ちる[o.k] || [])[o.j] = o; });
      var cols = choices.map(function (c, k) {
        var win = k === r.correct, ds = 落ちる[k] || [], balls = '';
        for (var j = 0; j < (counts[k] || 0); j++) {
          balls += '<i class="v2-oball v2-q2ball" style="animation-delay:' + ss((ds[j] || { at: 0 }).at) + (win ? ',' + ss(tl.tags) : '') + '"></i>';
        }
        // まちがいの札はわざと暗くする（data-dimok：物差しの色の差に数えない）
        return '<div class="v2-ocol' + (win ? ' is-win is-right' : ' is-wrong') + '"' + (win ? '' : ' data-dimok') + ' style="--wd:' + ss(tl.stop) + '">' +
          '<div class="v2-opile">' + balls + '</div>' +
          '<div class="v2-ocard"><span class="v2-okey">' + KEYS.charAt(k) + '</span><span class="v2-ocard-t" data-v2-wrap data-v2-words="ch">' + V.phrase(c) + '</span>' +
            '<span class="v2-ocnt"><b class="v2-num"><span class="v2-ocn is-last">' + V.digits(counts[k] || 0) + '</span></b><small>' + e(t.人) + '</small></span></div></div>';
      }).join('');
      var hops = tl.hops.map(function (h, i) {
        var last = i === tl.hops.length - 1;
        return '<i class="v2-q2hop' + (last ? ' is-last' : '') + '" style="left:' + ((h.k + 0.5) / C * 100).toFixed(2) + '%;' +
          (last ? 'animation-duration:' + ss(h.at) : 'animation-delay:' + ss(h.at) + ';animation-duration:' + ss(h.dur)) + '"></i>';
      }).join('');
      var right = r.right || [];
      // 名前の札は1行に6枚まで（16人でも3段＝いちばん早かった人の下に入る）。6文字より長い名前がある時は、切らずに1行に4枚（4段）
      var long = right.some(function (x) { return String(x.name).length > 5; });
      var TC = Math.min(long ? 4 : 6, right.length);
      // 指示76 5-12（D4）：名前の札の前に1語の見出し（何の人たちか・案・くまくんがえらぶ）
      var tags = right.length ? '<div class="v2-otags' + (long ? ' is-long' : '') + '" style="--tc:' + TC + '"><span class="v2-otags-h">' + e(t.正解した人) + '</span>' + right.map(function (x, i) {
        var col = i % TC, sx = ((r.correct + 0.5) / C - (col + 0.5) / TC) * 92;
        return '<span class="v2-otag" style="--sx:' + sx.toFixed(1) + 'vw;--sy:30vmin;animation-delay:' + ss(tl.tags + i * 0.05) + '"><span class="v2-cut">' + e(x.name) + '</span></span>';
      }).join('') + '</div>' : '';
      var fast = (r.fastest || []).length ? '<div class="v2-q2fast" style="animation-delay:' + ss(tl.fast) + '"><small>' + e(t.いちばん早い) + '</small>' +
        '<div class="v2-q2fast-r"><b class="v2-cut" style="font-size:' + bigFs(r.fastest.join('・'), 150) + 'px">' + e(r.fastest.join('・')) + '</b>' +
        '<span class="v2-num">' + e(((r.fastestMs || 0) / 1000).toFixed(1) + t.秒) + '</span></div></div>'
        : '<div class="v2-q2fast is-none" style="animation-delay:' + ss(tl.fast) + '"><small>' + e(t.だれも) + '</small></div>';
      return '<div class="v2-ounv is-tv is-stage">' + '<i class="v2-odim"></i>' +
        '<div class="v2-osay" aria-hidden="true">' + e(t.せーの) + '</div>' +
        '<div class="v2-osay is-ans" aria-hidden="true" style="animation-delay:' + ss(tl.say) + '">' + e(t.正解は) + '</div>' +
        '<div class="v2-oqs" data-v2-wrap data-v2-words>' + V.phrase(r.q || '') + '</div>' +
        '<div class="v2-ostg' + (r.ranking ? ' has-rank' : '') + '" style="--oc:' + C + ';--rk:' + ss(tl.rank) + ';--tg:' + ss(tl.tags) + '">' + cols + '<div class="v2-q2hops">' + hops + '</div>' + tags + fast +
          (r.ranking ? rankHtml(r.ranking, tl.rank) : '') + '</div></div>';
    }
    /** 3問ごとの順位：入れかわりながら動く（0.4秒）。上がった人の行は、一瞬光る */
    function rankHtml(rows, at) {
      var t = T(), V = K(), top = rows.slice(0, 8);
      // 白い箱にしない：舞台の上に大きな行を1列で並べる（入れかわりの上下の動きが見えるように）
      return '<div class="v2-q2rank" style="animation-delay:' + ss(at) + '"><div class="v2-q2rank-h">' + e(t.順位) + '</div>' + top.map(function (x) {
        var move = (x.prevRank || x.rank) - x.rank;
        return '<div class="v2-q2rk' + (move > 0 ? ' is-up' : '') + '" style="--mv:' + move + ';animation-delay:' + ss(at + 0.3) + '">' +
          '<span class="v2-num">' + V.digits(x.rank) + '</span><span class="v2-cut">' + e(x.name) + '</span><b class="v2-num">' + V.digits(x.score) + e(t.点) + '</b></div>';
      }).join('') + '</div>';
    }
    function tv(view) {
      var d = view.data || {}, Fz = F(), inner;
      if (d.phase === 'unveil') inner = '<div class="v2-otv v2-q2tv">' + topRow(view, true, 'haya') + tvOpen(view) + '</div>';
      else if (d.phase === 'ended') inner = '<div class="v2-otv is-end v2-q2tv">' + champHtml(view, 'haya') + '</div>';
      else inner = '<div class="v2-otv v2-q2tv">' + topRow(view, true, 'haya') + tvChoose(view) + '</div>';
      return Fz.tvc(view, inner, { cls: 'is-stage2', names: (d.players || []).map(function (p) { return p.name; }) });
    }
    return { phone: phone, tv: tv, timeline: timeline, resultBody: function (v, tv, o) { return resultBody(v, tv, o, 'haya'); } };
  })();

  // ===================== 数字ちかい方 =====================
  var NEAR = (function () {
    /**
     * 開く（TV）の秒（台本：docs/指示68/68-5「数字ちかい方：1問の開く」）
     *   0〜0.75 ため（照明が落ち、横長の数直線が下からせり上がる）→ 0.75〜 答えの札が遠い人から1枚ずつ「トン」と刺さる（1枚0.2秒・多い時は縮める）
     *   → 札がそろったら、正解の旗が上から落ちて刺さる（はねて止まる）→ 旗のまわりに拡大・いちばん近い札に冠・名前が大きく＋「あと 12m」
     */
    function timeline(rows) {
      var n = rows.length, per = Math.min(0.2, n ? 2.0 / n : 0.2);
      var pins = rows.map(function (x, i) { return { at: 0.75 + i * per, dur: per }; });
      var flag = 0.75 + n * per + 0.15;
      // say：「正解は……」の字（声 v16 の代わり・指示68-T 二の束2）。旗が落ちる0.5秒前から（字が出きったところで旗が刺さる）
      return { pins: pins, say: Math.max(0.75, flag - 0.5), flag: flag, zoom: flag + 0.55, end: flag + 1.1 };
    }
    function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
    function phone(view) {
      var d = view.data || {}, V = K(), you = view.you || {}, t = T(), loc = view.local || {};
      var head = V.bgHtml() + V.brandHtml() + V.cornerHtml({});
      if (!isPlayer(view) && d.phase !== 'ended') return head + '<div class="v2-in">' + V.hdHtml('', t.見ていて見出し) + '<p class="v2-note">' + e(t.見ていてね) + '</p></div>';
      if (d.phase === 'ended') return head + '<div class="v2-in is-scroll is-noband v2-oph">' + resultBody(view, false, null, 'near') + endButtons(view) + '</div>';
      var topic = d.topic || {};
      if (d.phase === 'unveil') {
        var r = d.reveal || {};
        // 指示68-T 二の束3：TV がいる部屋では、正解・自分の結果・点は TV の冠（timeline の end）と同じ時刻に
        var at = V.tvAt(view, timeline(r.rows || []).end);
        return head + '<div class="v2-in is-noband v2-oph">' + topRow(view, false, 'near') +
          '<div class="v2-oq" data-v2-wrap>' + V.phrase(r.q || '') + '</div>' +
          '<div class="v2-q2mine' + (you.myRank === 1 ? ' is-right' : '') + '"' + at + '>' +
            (you.myDiff === 0 ? '<b>' + e(t.ぴったり) + '</b>' : '') +
            '<span class="v2-q2mine-a">' + e(fmt(r.answer) + ' ' + (r.unit || '')) + '</span>' +
            (you.myValue != null ? '<small>' + e(t.あなたの答え + '　' + fmt(you.myValue) + ' ' + (r.unit || '')) + '</small>' : '') +
            (you.myPoints ? '<span class="v2-num">+' + V.digits(you.myPoints) + e(t.点) + '</span>' : '') + '</div>' +
          '<div class="v2-minebox"' + at + '><span>' + e(t.あなたの点) + '</span><b>' + V.digits(you.myScore || 0) + '<small>' + e(t.点) + '</small></b></div></div>';
      }
      var done = typeof you.myValue === 'number';
      var shown = done ? fmt(you.myValue) : (loc.digits ? fmt(Number(loc.digits)) : t.未入力);   // 指示76 5-5（A16）：入れる前は「―」（「km²」だけが浮いていた）
      var keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'del', '0', 'go'].map(function (k) {
        if (k === 'del') return '<button type="button" class="v2-q2key is-sub" data-qn-key="del"' + (done ? ' disabled' : '') + '>' + e(t.けす) + '</button>';
        if (k === 'go') return '<button type="button" class="v2-q2key is-go" data-qn-go' + (done || !loc.digits ? ' disabled' : '') + '>' + e(t.決定) + '</button>';
        return '<button type="button" class="v2-q2key" data-qn-key="' + k + '"' + (done ? ' disabled' : '') + '>' + k + '</button>';
      }).join('');
      return head + '<div class="v2-in is-noband v2-oph">' + topRow(view, false, 'near') +
        '<div class="v2-oq" data-v2-wrap>' + V.phrase(topic.q || '') + '</div>' +
        '<div class="v2-q2disp' + (done ? ' is-done' : '') + '"><b class="v2-num" data-qn-disp>' + e(shown) + '</b><small>' + e(topic.unit || '') + '</small></div>' +
        '<div class="v2-q2pad">' + keys + '</div>' +
        '<div class="v2-hint v2-c" role="status">' + e(done ? t.テレビ : t.入れて) + '</div></div>';
    }
    function tvGuess(view) {
      var d = view.data || {}, V = K(), t = T(), topic = d.topic || {};
      return '<div class="v2-q2qa is-near"><div class="v2-otq" data-v2-wrap data-v2-words>' + V.phrase(tvQ(topic.q)) + '</div>' + '</div>' +
        '<div class="v2-q2unit">？ <small>' + e(topic.unit || '') + '</small></div>' + barHtml(view, 15);
    }
    function tvOpen(view) {
      var d = view.data || {}, r = d.reveal || {}, t = T(), V = K();
      var rows = r.rows || [], tl = timeline(rows), ax = r.axis || { min: 0, max: 1 }, half = Math.max(1e-9, (ax.max - ax.min) / 2), mid = r.answer;
      var inLine = rows.filter(function (x) { return !x.far; });
      // 寄る：いちばん近い2人が見えるくらいまで（最大6倍）
      var near2 = inLine.slice(-2).reduce(function (m, x) { return Math.max(m, x.diff); }, 0);
      var z = Math.max(1, Math.min(6, half / Math.max(near2 * 1.4, half / 6)));
      var xOf = function (v, zz) { return Math.max(-1.02, Math.min(1.02, (v - mid) / half * zz)); };
      // 線は 13%〜87%（両端の外は、とても遠い答えの束の場所）
      var 左 = function (x) { return 'calc(50% + ' + (x * 35).toFixed(2) + '%)'; };
      var 近い = inLine.slice(-3), 位置 = {};
      rows.forEach(function (x, i) { 位置[i] = x; });
      // 点の下の名前は、重ならない段（2段まで）に置く。入らない人は点だけ（名前は開いたあとスマホと結果で分かる）
      // 寄ると線の外に出る点（out）は、寄る前の場所で段を決める（寄ったら消える）。残る点は寄ったあとの場所で決める
      var isOut = function (x) { return Math.abs((x.value - mid) / half * z) > 1; };
      var 段 = [[], [], []], 段外 = [[], [], []], 段of = {};
      inLine.filter(function (x) { return 近い.indexOf(x) === -1; }).forEach(function (x) {
        var out = isOut(x), 置き場 = out ? 段外 : 段;
        var px = xOf(x.value, out ? 1 : z) * 0.35 * 1728, w = x.name.length * 50 + 40;
        for (var k = 0; k < 2; k++) if (置き場[k].every(function (q) { return Math.abs(q.px - px) > (q.w + w) / 2; })) { 置き場[k].push({ px: px, w: w }); 段of[rows.indexOf(x)] = k; return; }
        段of[rows.indexOf(x)] = -1;
      });
      var pins = rows.map(function (x, i) {
        var p = tl.pins[i];
        if (x.far) return '';
        var 札 = 近い.indexOf(x) !== -1, lane = 札 ? (近い.length - 1 - 近い.indexOf(x)) : Math.max(0, 段of[i]);
        var xz = xOf(x.value, z), out = !札 && Math.abs((x.value - mid) / half * z) > 1;
        var inner = 札
          ? '<span class="v2-ptp-tag"><span class="v2-ptp-nm v2-cut">' + e(x.name) + '</span><span class="v2-ptp-df">' + e(fmt(x.value)) + '</span></span><i class="v2-ptp-stick"></i>'
          : '<i class="v2-ptd-dot"></i><i class="v2-ptd-stick"></i>' + (段of[i] >= 0 ? '<span class="v2-ptd-nm v2-cut">' + e(x.name) + '</span>' : '');
        return '<div class="' + (札 ? 'v2-ptp' : 'v2-ptd') + (x.rank === 1 ? ' is-win' : '') + (out ? ' is-out' : '') + (xz < -0.8 ? ' is-l' : xz > 0.8 ? ' is-r' : '') + '" style="left:' + 左(xz) + ';--lane:' + lane + ';--row:' + lane + ';--n0:' + lane + ';--r0:' + lane +
          ';--l0:' + 左(xOf(x.value, 1)) + '"><div class="v2-ptp-in" style="animation-delay:' + ss(p.at) + ';animation-duration:' + ss(p.dur) + '">' + inner + '</div></div>';
      }).join('');
      var farOf = function (side) {
        var list = rows.filter(function (x) { return x.far === side; });
        if (!list.length) return '';
        var at = tl.pins[rows.indexOf(list[0])].at;
        // 指示76 5-13（D5）：「→ 1人」だけでは分からない。上に「線の外」（案・くまくんがえらぶ）
        return '<div class="v2-q2far is-' + side + '" style="animation-delay:' + ss(at) + '"><small>' + e(t.線の外) + '</small><b>' + (side === 'left' ? '←' : '→') + ' ' + V.digits(list.length) + e(t.人) + '</b>' +
          // 名前は出さない（線の外の せまい所。名前は切らない決まりなので、長い名前が入らない）。だれが遠かったかは、スマホと結果で分かる
          '</div>';
      };
      var 上 = rows.filter(function (x) { return x.rank === 1; });
      var perfect = (r.perfect || []).length;
      var 粒 = '';
      if (perfect) for (var i = 0; i < 36; i++) 粒 += '<i class="v2-ptgold-p" style="left:' + ((i * 37) % 100) + '%;top:' + (10 + (i * 53) % 80) + '%;animation-delay:' + ss(tl.end + 0.1 + (i % 9) * 0.05) + '"></i>';
      var win = 上.length
        ? '<div class="v2-ptwin" style="animation-delay:' + ss(tl.end) + '"><span class="v2-ptwin-c" aria-hidden="true">👑</span><span class="v2-ptwin-n v2-cut" style="font-size:' + bigFs(上.map(function (x) { return x.name; }).join('・'), 140) + 'px">' + e(上.map(function (x) { return x.name; }).join('・')) + '</span>' +
          '<span class="v2-ptwin-d">' + e(上[0].diff === 0 ? t.ぴったり : t.差 + ' ' + fmt(上[0].diff) + (r.unit || '')) + '</span></div>'
        : '<div class="v2-ptwin is-none" style="animation-delay:' + ss(tl.end) + '">' + e(t.だれも入れず) + '</div>';
      return '<div class="v2-oqs v2-q2q" data-v2-wrap data-v2-words>' + V.phrase(tvQ(r.q)) + '</div>' +
        '<div class="v2-ptr' + (perfect ? ' is-perfect' : '') + ' v2-q2line" style="--zt:' + ss(tl.zoom) + '">' +
        '<i class="v2-ptr-dim"></i>' +
        '<div class="v2-osay is-ans" aria-hidden="true" style="animation-delay:' + ss(tl.say) + '">' + e(t.正解は) + '</div>' +
        '<div class="v2-ptr-ruler">' +
          '<i class="v2-ptr-axis"></i>' +
          '<div class="v2-q2flag" style="animation-delay:' + ss(tl.flag) + '"><span class="v2-q2flag-t">' + e(fmt(r.answer) + ' ' + (r.unit || '')) + '</span><i></i></div>' +
          pins + farOf('left') + farOf('right') + '</div>' +
        // ぴったりは、いちばん近い人の札そのものが金の帯「ぴったり！」になる（帯を別に重ねると、旗の字と冠の札にかぶった）
        win + (perfect ? '<div class="v2-ptgold" aria-hidden="true">' + 粒 + '</div>' : '') +
      '</div>';
    }
    function tv(view) {
      var d = view.data || {}, Fz = F(), inner;
      if (d.phase === 'unveil') inner = '<div class="v2-otv v2-q2tv">' + topRow(view, true, 'near') + tvOpen(view) + '</div>';
      else if (d.phase === 'ended') inner = '<div class="v2-otv is-end v2-q2tv">' + champHtml(view, 'near') + '</div>';
      else inner = '<div class="v2-otv v2-q2tv">' + topRow(view, true, 'near') + tvGuess(view) + '</div>';
      return Fz.tvc(view, inner, { cls: 'is-stage2' + (d.phase === 'unveil' ? ' is-quietwall' : ''), names: (d.players || []).map(function (p) { return p.name; }) });
    }
    return { phone: phone, tv: tv, timeline: timeline, fmt: fmt, resultBody: function (v, tv, o) { return resultBody(v, tv, o, 'near'); } };
  })();

  return { haya: HAYA, near: NEAR, KEYS: KEYS };
});
