/**
 * public/js/v2-onaji.js — 「みんなと同じ」の画面（指示68-3）。新しい見た目（V2 の部品）で組む。
 *
 * 部品は作らない：選ぶ札は文化祭の投票の札（.v2-vlist／.v2-vcard）、TV の名札は待合の札（V2.tmemHtml）、
 * TV の外枠は文化祭の TV（V2Fes.tvc）を使い回す（写さない・指示書「投票の部品を使い回す」）。
 *
 * ---- 秘密 ----
 *   開くまで（choose）に描く物は、お題・選択肢・のこり時間・**選び終わった人の名前**だけ。
 *   答えごとの人数・だれが何を選んだかは、サーバーが開くまで配らない（onaji-room.js の publicView）。
 *   ここは届いた物を描くだけで、数えない。
 *
 * view：{ data（部屋の知らせのゲームの中身＝publicView）, you（本人だけ＝privateFor）, meId, members,
 *         host（進行役か）, fesRoom（文化祭の部屋か）, fes:{ inset }, end（のこり時間の締め切り・端末の時計） }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.V2Onaji = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function T() { return (typeof UiText !== 'undefined' && UiText.ONAJI) || {}; }
  function K() { return (typeof V2 !== 'undefined') ? V2 : null; }
  function F() { return (typeof V2Fes !== 'undefined') ? V2Fes : null; }
  function e(s) { return K().esc(s); }
  var KEYS = 'ABCD';

  function isPlayer(view) {
    var d = view.data || {};
    return (d.players || []).some(function (p) { return p.id === view.meId; });
  }
  function modeName(d) { return (T().モード || {})[d.mode] || ''; }
  function iconsById(view) {
    var o = {};
    (view.members || []).forEach(function (m) { o[m.id] = m.icon; });
    return o;
  }
  /** 上の行：何問目・遊び方・のこり時間（スマホと TV で同じ並び） */
  function topRow(view, tv) {
    var d = view.data || {}, V = K(), t = T();
    // TV は解除中の TV と同じ「00:10」の形（見出しも単位も付けない）
    var clock = d.phase === 'choose' && view.end ? (tv ? V.cd({ end: view.end, mmss: true, label: '', unit: '' }) : V.cd({ end: view.end, label: '', unit: t.秒 })) : '';
    return '<div class="v2-otop"><span class="v2-opill"><b class="v2-num">' + V.digits(d.round || 1) + '</b><small>/' + V.digits(d.total || 5) + '</small>' + e(t.問目) + '</span>' +
      '<span class="v2-omode">' + e(modeName(d)) + '</span><span class="v2-oclock">' + clock + '</span></div>';
  }

  // ===================== スマホ =====================
  function phone(view) {
    var d = view.data || {}, V = K();
    var head = V.bgHtml() + V.brandHtml() + V.cornerHtml({});
    if (!isPlayer(view) && d.phase !== 'ended') {
      return head + '<div class="v2-in">' + V.hdHtml('', T().見ていて見出し) + '<p class="v2-note">' + e(T().見ていてね) + '</p></div>';
    }
    if (d.phase === 'unveil') return head + '<div class="v2-in is-noband v2-oph">' + topRow(view) + unveilHtml(view, false) + mineHtml(view) + '</div>';
    if (d.phase === 'ended') return head + '<div class="v2-in is-scroll is-noband v2-oph">' + resultBody(view, false) + endButtons(view) + '</div>';
    return head + '<div class="v2-in is-noband v2-oph">' + chooseHtml(view) + '</div>';
  }

  /** 選ぶ：お題と大きな選択肢のボタンだけ。選んだら変えられない（ほかの札は薄く・押せない） */
  function chooseHtml(view) {
    var d = view.data || {}, you = view.you || {}, V = K(), t = T();
    var topic = d.topic || { q: '', choices: [] };
    var mine = typeof you.myChoice === 'number' ? you.myChoice : null;
    return topRow(view) +
      '<div class="v2-oq" data-v2-wrap>' + V.phrase(topic.q) + '</div>' +
      '<div class="v2-vlist v2-ochoices' + (mine != null ? ' is-chosen' : '') + '">' + topic.choices.map(function (c, k) {
        var on = mine === k;
        // data-dimok：選んだあとの、選ばなかった札はわざと薄くする（もう変えられない・物差しの K2 に数えない）
        return '<div class="v2-vcard v2-ochoice' + (on ? ' is-on' : '') + '"' + (mine != null && !on ? ' data-dimok' : '') +
          ' role="button" tabindex="0"' + (mine != null ? ' aria-disabled="true"' : '') + ' data-onaji-pick="' + k + '">' +
          '<span class="v2-okey">' + KEYS.charAt(k) + '</span><span class="v2-vt"><span class="v2-vn" data-v2-wrap data-v2-fit>' + V.phrase(c) + '</span></span>' +
          (on ? '<span class="v2-vok">' + V.icon('check') + e(t.えらんだ) + '</span>' : '') + '</div>';
      }).join('') + '</div>' +
      '<div class="v2-hint v2-c" role="status">' + e(mine != null ? t.まっています : t.えらんで) + '</div>';
  }

  /** 開いたあと、自分のこと（点になった時は大きくほめる。点にならなかった時は何も言わない＝責めない） */
  function mineHtml(view) {
    var d = view.data || {}, r = d.reveal || {}, you = view.you || {}, t = T(), V = K();
    var mine = typeof you.myChoice === 'number' ? you.myChoice : null;
    if (mine == null || !d.topic) return '';
    var got = d.mode !== 'team' && !r.scatter && (r.winners || []).indexOf(mine) !== -1;
    // 指示68-T 二の束3：TV がいる部屋では、自分の答えと +1 は TV の名前の札（timeline の tags）と同じ時刻に
    return '<div class="v2-omine' + (got ? ' is-got' : '') + '"' + V.tvAt(view, timeline(view).tags) + '><span class="v2-lbl">' + e(t.あなたの答え) + '</span>' +
      '<b class="v2-cut">' + e(KEYS.charAt(mine) + '　' + (d.topic.choices[mine] || '')) + '</b>' +
      (got ? '<span class="v2-oplus">' + e(t.プラス1) + '</span>' : '') + '</div>';
  }

  /**
   * 開く（スマホと TV で同じ組み立て・大きさは CSS）。
   * 「せーの！」→ 割合の棒が0からのびる → いちばん多い（少ない）答えに冠 → その答えの人の名前。
   * 動くのは、その問題を初めて描いた時だけ（画面の箱の .is-play・描き直しで頭から動き直さない）
   */
  function unveilHtml(view, tv) {
    var d = view.data || {}, r = d.reveal || {}, V = K(), t = T();
    var choices = r.choices || (d.topic && d.topic.choices) || [];
    var counts = r.counts || [];
    var answered = counts.reduce(function (a, n) { return a + n; }, 0);
    var crown = (r.scatter ? [] : (r.winners || []));
    var rows = choices.map(function (c, k) {
      var n = counts[k] || 0, pct = answered ? Math.round(n / answered * 100) : 0, win = crown.indexOf(k) !== -1;
      return '<div class="v2-obar' + (win ? ' is-win' : '') + (n ? '' : ' is-zero') + '" style="--p:' + pct + '%">' +
        '<span class="v2-okey">' + KEYS.charAt(k) + '</span>' +
        '<span class="v2-obar-t"><span class="v2-obar-c v2-cut">' + e(c) + '</span><span class="v2-obar-tr"><i></i></span></span>' +
        '<span class="v2-obar-n"><b class="v2-num">' + V.digits(n) + '</b><small>' + e(t.人) + '</small></span>' +
        '<span class="v2-ocrown" aria-hidden="true">' + (win ? '👑' : '') + '</span></div>';
    }).join('');
    var names = (r.crowned || []);
    var ban = '';
    // 指示68-T 二の束3：TV がいる部屋のスマホは、人数・冠・帯を TV の冠（tl.crown）、名前を TV の名前の札（tl.tags）と同じ時刻に
    var 待つ = !tv && V.hasTv(view), tl = 待つ ? timeline(view) : null;
    var at = function (sec) { return 待つ ? V.tvAt(view, sec) : ''; };
    if (r.scatter) ban = '<div class="v2-oban is-scatter">' + e(t.ばらばら) + (tv ? '' : '<small>' + e(t.ばらばら説明) + '</small>') + '</div>';   // 指示76 3-1：TV は1語
    else if (d.mode === 'team') ban = r.together ? '<div class="v2-oban is-gold">' + e(t.そろった) + '</div>'
      : '<div class="v2-oban">' + e(t.そろい度) + '<b class="v2-num">' + V.digits(r.ratio || 0) + '</b>%</div>';
    return '<div class="v2-ounv' + (tv ? ' is-tv' : '') + '">' +
      '<div class="v2-osay" aria-hidden="true">' + e(t.せーの) + '</div>' +
      '<div class="v2-oqs" data-v2-wrap>' + V.phrase(r.q || (d.topic && d.topic.q) || '') + '</div>' +
      '<div class="v2-obars"' + (待つ ? at(tl.crown) : '') + '>' + rows + '</div>' + (待つ && ban ? '<div' + at(tl.crown) + '>' + ban + '</div>' : ban) +
      (names.length && !r.scatter && d.mode !== 'team'
        // 指示76 5-12（D4）：名前の札の前に1語の見出し（何の人たちか・案）
        ? '<div class="v2-onames"' + (待つ ? at(tl.tags) : '') + '><span class="v2-onames-h">' + e(t.点の人) + '</span>' + names.map(function (nm) { return '<span class="v2-oname v2-cut">' + e(nm) + '</span>'; }).join('') + '</div>' : '') +
    '</div>';
  }

  // ===================== TV の開く（指示68-S の台本） =====================
  /**
   * 0〜0.75 ため：選択肢の札が横に大きく並び、まわりが暗くなる。**人数はまだ出さない**
   * 0.75〜2.25 1人1つの玉（その人の印と色）が、選んだ札の上へぽとぽと落ちて積み上がる。人数は玉が落ちるたびに1ずつ
   * 2.25 いちばん高い山にスポットライトと冠　3.0 冠の山の玉が名前の札に変わってぽんぽん開く（「+1点！」の粒）
   * ひとりだけの時は、その1つの玉にスポットライト、名前が大きく。秒は画面と音で同じ物（timeline）を使う
   * 玉と名前は、開いたあとに届く「答えごとの名前」（reveal.names）だけから組む（開く前には何も無い）
   */
  var TL = { tame: 0.75, drops: 1.2, fall: 0.3, crown: 2.25, tags: 3.0 };
  var ss = function (sec) { return 'calc(' + sec.toFixed(2) + 's * var(--fx-scale))'; };
  var 玉の色 = ['#FF8A5B', '#5BB8FF', '#FFC94A', '#7ED957', '#C792FF', '#FF7EB6', '#4FD1C5', '#F4F6F8'];
  function 色(name) {
    var h = 0;
    String(name || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    return 玉の色[h % 玉の色.length];
  }
  function timeline(view) {
    var d = view.data || {}, r = d.reveal || {}, names = r.names || [];
    var order = [], most = names.reduce(function (a, l) { return Math.max(a, (l || []).length); }, 0);
    for (var j = 0; j < most; j++) names.forEach(function (l, k) { if (l && l[j] != null) order.push({ k: k, j: j }); });
    var gap = order.length ? TL.drops / order.length : 0;
    order.forEach(function (o, i) { o.at = TL.tame + i * gap; o.land = o.at + TL.fall; });
    var crowned = !r.scatter && d.mode !== 'team' ? (r.crowned || []) : [];
    return { drops: order, tame: TL.tame, crown: TL.crown, tags: TL.tags, crowned: crowned,
      solo: crowned.length === 1 && (d.players || []).length > 2, end: crowned.length ? TL.tags + 0.6 + crowned.length * 0.06 : TL.crown + 0.6 };
  }
  function facesByName(view) {
    var o = {};
    (view.members || []).forEach(function (m) { if (m && m.name) o[m.name] = m.icon; });
    return o;
  }
  /**
   * 指示76 2-6：名前の札の場所は、ほかの答えの玉の山（と冠）より上だけ（16人で、名前の札がほかの答えの人の玉を隠していた）。
   * 返すのは、勝っていない答えのうち一番高い山の段の数（1より小さくしない＝冠の高さぶんは必ずあける）。
   * 1段の玉の数は TV の札の幅から（1728px を答えの数で分け、間 28px。玉 84px＋間 10px・山の左右 8px）
   */
  function 山の段(names, crown, C) {
    var per = Math.max(1, Math.floor(((1728 - 28 * (C - 1)) / C - 6) / 94)), lp = 1;
    (names || []).forEach(function (list, k) { if (crown.indexOf(k) === -1) lp = Math.max(lp, Math.ceil(((list || []).length) / per)); });
    return lp;
  }
  function tvUnveilHtml(view) {
    var d = view.data || {}, r = d.reveal || {}, V = K(), t = T(), tl = timeline(view);
    var choices = r.choices || (d.topic && d.topic.choices) || [], C = Math.max(1, choices.length);
    var names = r.names || [], 顔 = facesByName(view);
    var team = d.mode === 'team', crown = (r.scatter || team) ? [] : (r.winners || []);
    var 落ちる = {};
    tl.drops.forEach(function (o) { (落ちる[o.k] = 落ちる[o.k] || [])[o.j] = o; });
    var cols = choices.map(function (c, k) {
      var list = names[k] || [], win = crown.indexOf(k) !== -1, ds = 落ちる[k] || [];
      var balls = list.map(function (nm, j) {
        var o = ds[j] || { at: 0 };
        return '<i class="v2-oball" style="--bc:' + 色(nm) + ';animation-delay:' + ss(o.at) + (win ? ',' + ss(tl.tags) : '') + '">' + e(顔[nm] || '🙂') + '</i>';
      }).join('');
      // 人数：玉が落ちるたびに1ずつ（字を重ねて、落ちた時から次の玉までだけ見せる）。0人の札は、冠の時に「0」
      var cnt = list.length ? list.map(function (nm, j) {
        var on = (ds[j] || { land: 0 }).land, last = j === list.length - 1;
        return last ? '<span class="v2-ocn is-last" style="animation-duration:' + ss(on) + '">' + V.digits(j + 1) + '</span>'
          : '<span class="v2-ocn" style="animation-delay:' + ss(on) + ';animation-duration:' + ss(Math.max(0.01, (ds[j + 1] || { land: on }).land - on)) + '">' + V.digits(j + 1) + '</span>';
      }).join('') : '<span class="v2-ocn is-last" style="animation-duration:' + ss(tl.crown) + '">' + V.digits(0) + '</span>';
      return '<div class="v2-ocol' + (win ? ' is-win' : (crown.length ? ' is-lose' : '')) + '">' +
        // 指示76 2-6（A9）：冠は勝った答えの札の上（玉の山のいちばん上に置くと、玉が名前の札に変わったあと、人の札の横に浮いて「その人が1位」に見えた）
        '<div class="v2-opile">' + (win ? '<i class="v2-ospot"></i>' : '') + balls + '</div>' +
        '<div class="v2-ocard' + (win ? ' has-crown' : '') + '">' + (win ? '<span class="v2-ocrown2" aria-hidden="true">👑</span>' : '') + '<span class="v2-okey">' + KEYS.charAt(k) + '</span><span class="v2-ocard-t" data-v2-wrap>' + V.phrase(c) + '</span>' +
          '<span class="v2-ocnt"><b class="v2-num">' + cnt + '</b><small>' + e(t.人) + '</small></span></div></div>';
    }).join('');
    // 冠の山の玉が、名前の札に変わる（全員同じ大きさ。ひとりだけの時は大きく1枚）
    var tags = '';
    if (tl.crowned.length) {
      var n = tl.crowned.length, tc = tl.solo ? 1 : Math.min(4, n), rows = Math.ceil(n / tc), 山 = {};
      crown.forEach(function (k) { (names[k] || []).forEach(function (nm) { 山[nm] = k; }); });
      // 指示76 2-6：4段（13人から）は札を小さく・段の間をつめる（玉の山と冠より上の場所に入れるため・index.html の .is-many）
      tags = '<div class="v2-otags' + (tl.solo ? ' is-solo' : '') + (rows >= 4 ? ' is-many' : '') + '" style="--tc:' + tc + '">' + tl.crowned.map(function (nm, i) {
        var col = i % tc, row = Math.floor(i / tc);
        var sx = (((山[nm] || 0) + 0.5) / C - (col + 0.5) / tc) * 92, sy = 34 - (row - (rows - 1) / 2) * 9;
        return '<span class="v2-otag" style="--sx:' + sx.toFixed(1) + 'vw;--sy:' + sy.toFixed(1) + 'vmin;animation-delay:' + ss(tl.tags + i * 0.06) + '">' +
          '<i class="v2-otag-f">' + e(顔[nm] || '🙂') + '</i><span class="v2-cut">' + e(nm) + '</span>' +
          '<i class="v2-oplus" style="animation-delay:' + ss(tl.tags + 0.3 + i * 0.06) + '">' + e(t.プラス1) + '</i></span>';
      }).join('') + '</div>';
    }
    var ban = '';
    if (r.scatter) ban = '<div class="v2-oban is-scatter">' + e(t.ばらばら) + '</div>';   // 指示76 3-1：TV は「ばらばら！」だけ（説明はスマホにある）
    else if (team) ban = r.together ? '<div class="v2-oban is-gold">' + e(t.そろった) + '</div>'
      : '<div class="v2-oban">' + e(t.そろい度) + '<b class="v2-num">' + V.digits(r.ratio || 0) + '</b>%</div>';
    return '<div class="v2-ounv is-tv is-stage">' + '<i class="v2-odim"></i>' +
      '<div class="v2-osay" aria-hidden="true">' + e(t.せーの) + '</div>' +
      '<div class="v2-oqs" data-v2-wrap>' + V.phrase(r.q || (d.topic && d.topic.q) || '') + '</div>' +
      '<div class="v2-ostg' + (tags ? ' has-otags' : '') + '" style="--oc:' + C + (tags ? ';--lp:' + 山の段(names, crown, C) : '') + '">' + cols + tags + (ban ? '<div class="v2-oban-at" style="animation-delay:' + ss(tl.crown) + '">' + ban + '</div>' : '') + '</div>' +
    '</div>';
  }

  /** 結果の中身（スマホ・TV・文化祭の結果の画面で同じ物）。多い方・少ない方は順位、一致団結はそろい度だけ */
  function resultBody(view, tv, o) {
    var d = view.data || {}, res = d.result || {}, V = K(), t = T();
    // 文化祭の結果の TV は、外側がゲームの名前の見出しを持つ（o.noHead）
    var head = o && o.noHead ? '' : V.hdHtml('', t.結果, tv);
    var aw = res.awards || {};
    var awards = '<div class="v2-oaws"' + (tv || (view.fes && view.fes.phase) ? '' : V.tvAt(view, V.RANK_TL.top)) + '>' +
      [['same', t.同じ賞], ['solo', t.ひとり賞]].filter(function (x) { return (aw[x[0]] || []).length; }).map(function (x) {
        // 並んだ人が多い時は、はじめの6人と「ほか◯人」（16人で全員が並んでも、札が1行で切れない）
        var ns = aw[x[0]], 見せる = ns.slice(0, 6).join('・') + (ns.length > 6 ? t.ほか + (ns.length - 6) + t.人 : '');
        return '<div class="v2-oaw"><span class="v2-oaw-t">' + e(V.tvLabel(x[1], tv)) + '</span><span class="v2-oaw-n" data-v2-wrap>' + V.phrase(見せる) + '</span></div>';
      }).join('') + '</div>';
    if (res.mode === 'team') {
      var all = res.questions && res.together === res.questions;
      return head + '<div class="v2-osync' + (all ? ' is-gold' : '') + '"><span class="v2-lbl">' + e(t.そろい度) + '</span>' +
        '<b class="v2-num">' + V.digits(res.sync || 0) + '<small>%</small></b>' +
        // 指示76 5-10（D2）：0問の時は出さない（「0問で全員そろった」は、ほめているのか分からない）
        (res.together ? '<span class="v2-osync-s">' + e(res.together + t.そろった数) + '</span>' : '') +
        (all ? '<span class="v2-osync-w">' + e(t.ぴったり) + '</span>' : '') + '</div>' + awards;
    }
    var rk = res.ranking || [];
    var me = rk.filter(function (x) { return x.id === view.meId; })[0];
    return head +
      (me && !tv ? '<div class="v2-minebox"' + (view.fes && view.fes.phase ? '' : V.tvAt(view, V.RANK_TL.top)) + '><span>' + e(t.あなたは) + '</span><b>' + V.digits(me.score) + '<small>' + e(t.点) + '</small></b></div>' : '') +
      awards +
      // 結果の見せ場（10/31・Claude チャットの台本）：TV は下の順位から出て最後に1位。スマホは TV で1位が出るまで待つ（V2.rankRevealHtml）
      V.rankRevealHtml(view, rk, tv, t.点);
  }

  /** ふだんの部屋の決着：つぎは？（進行役）・部屋をとじる（進行役）・部屋を出る（全員）。文化祭は部屋の流れ（つづける？）が受け持つ */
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
    var d = view.data || {}, V = K(), Fz = F();
    var inner;
    if (d.phase === 'unveil') inner = '<div class="v2-otv">' + topRow(view, true) + tvUnveilHtml(view) + '</div>';
    else if (d.phase === 'ended') inner = '<div class="v2-otv is-end">' + resultBody(view, true) + '</div>';
    else inner = '<div class="v2-otv">' + topRow(view, true) + tvChoose(view) + '</div>';
    return Fz.tvc(view, inner, { names: (d.players || []).map(function (p) { return p.name; }) });
  }
  /** 選ぶ（TV）：お題・選択肢・選び終わった人の名前が光る。**答えも人数も出さない**（届いていない） */
  function tvChoose(view) {
    var d = view.data || {}, V = K();
    var topic = d.topic || { q: '', choices: [] };
    var chosen = d.chosen || [], 顔 = iconsById(view);
    var ps = d.players || [], n = ps.length;
    var cols = n <= 6 ? 3 : n <= 12 ? 4 : 4;
    return '<div class="v2-otq" data-v2-wrap>' + V.phrase(topic.q) + '</div>' +
      '<div class="v2-ochs is-n' + topic.choices.length + '">' + topic.choices.map(function (c, k) {
        return '<div class="v2-och"><span class="v2-okey">' + KEYS.charAt(k) + '</span><span class="v2-och-t" data-v2-wrap>' + V.phrase(c) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="v2-tgrid v2-ogrid is-c' + cols + (n > 12 ? ' is-many' : '') + '">' + ps.map(function (p) {
        var ok = chosen.indexOf(p.name) !== -1;
        return '<div class="v2-tmem is-sm ' + (ok ? 'is-ok' : 'is-wait') + '">' + V.avHtml(顔[p.id]) +
          '<div class="v2-tmem-who"><div class="v2-tmem-nm v2-cut" data-v2-fit="42">' + e(p.name) + '</div></div>' +
          '<span class="v2-tmem-st">' + (ok ? V.icon('check') : '…') + '</span></div>';
      }).join('') + '</div>';
  }

  return { phone: phone, tv: tv, resultBody: resultBody, endButtons: endButtons, timeline: timeline, KEYS: KEYS };
});
