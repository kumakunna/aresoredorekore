/* box-count.js — 箱のゲームが、どれだけ遊ばれたかを数える（v3.1 段階1・サーバーは play-count.js）
 *
 * ゲームの index.html に1行：
 *   <script src="/js/box-count.js" data-game="gakon" data-save="gakon.save.v1"></script>
 *     data-game  フォルダの名前
 *     data-save  ゲームの記録の localStorage の名前。数え始める前から遊んでいた人を、「初めての人」とまぜないために見る
 *
 * ゲームから呼ぶ物（無くても遊べる。呼ぶ時は window.BoxCount && BoxCount.start() のように）
 *   BoxCount.start(続き)    1回始まった。「つづきから」の時は true（同じ日なら、2回目とは数えない）
 *   BoxCount.end(段)        1回終わった。段＝どこまで進んだか 0〜9（数えにくい遊び方なら、何も渡さない）
 *   BoxCount.quit()         途中でやめて、題の画面へもどった（数えない）
 *   BoxCount.share()        共有した・結果を写した
 *   BoxCount.ask(入れ物)     「どうだった？」。**1つのゲームにつき、1台で1回だけ。** 題の画面で呼ぶ。出してよい時だけ出て、true を返す
 *   BoxCount.ask(入れ物, 3)  終わりの無いゲーム（放置など）は、何回来た人から聞くかを渡す。遊んでいる間も出たままになる
 *
 * 送る物は「始まった」「2回目」などの合図だけ。**名前・番号・打った文字は送らない。** 初めて遊んだ日などは、この端末の中（box.count.<id>）にだけ置く。
 * 電波が無い時は、だまって何もしない（「初めて」「別の日」だけは、次に開いた時に知らせる）。
 */
(function () {
  'use strict';
  var me = document.currentScript, id = me && me.getAttribute('data-game');
  if (!id || window.BoxCount) return;
  var KEY = 'box.count.' + id, API = '/box/api/count/' + id, DAY = 86400000, MINUTE = 60000, Q = [], timer = 0, run = false, card = null;
  var ONCE = { 'new': 1, first: 1, again: 1, back: 1, ask: 1, feel: 1 };      // 1台につき1回だけの物
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function today() { return Math.floor((Date.now() + 9 * 3600000) / DAY); }   // 日本の日付で数える
  var off = get('box.count.off') === '1', S = null, can = true, fresh = false;
  // o 前からの人か　c 初めて遊んだ日　d 最後に始めた日　n その日の何回目か　s 始めた回数　e 終わった回数　t 最後に終わった時刻　a・b・q もう知らせた（2回目・別の日・どうだった？）　p まだ送れていない物
  try { S = JSON.parse(get(KEY)); } catch (e) {}
  if (!S || typeof S !== 'object') { fresh = true; S = { o: get(me.getAttribute('data-save') || '-') != null ? 1 : 0, c: 0, d: 0, n: 0, s: 0, e: 0, t: 0 }; }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { can = false; } return can; }
  keep();

  /** day … どの日の所に足すか（省くと、きょう） */
  function add(kind, v, day) {
    if (off || (ONCE[kind] && !can)) return;            // 覚えておけない端末では、「初めて」が毎回出てしまうので、数えない
    Q.push([kind, S.o ? 1 : 0, day || today(), v || 0]);
    clearTimeout(timer); timer = setTimeout(send, 1500);
  }
  function later(L) { L = L.filter(function (q) { return ONCE[q[0]]; }); if (L.length) { S.p = (S.p || []).concat(L).slice(-40); keep(); } }
  function send(end) {
    clearTimeout(timer); if (!Q.length) return;
    var L = Q.splice(0, 40), t = today(), s = JSON.stringify({ l: L.map(function (q) { return [q[0], q[1], Math.max(0, Math.min(31, t - q[2])), q[3]]; }) });
    if (navigator.onLine === false) { later(L); return; }
    try {
      // 閉じる時は、あとで届く送り方（返事は見られない）
      if (end === true && navigator.sendBeacon && navigator.sendBeacon(API, new Blob([s], { type: 'application/json' }))) return;
      fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', keepalive: true, body: s })
        .then(function (r) { if (r.status >= 500) later(L); }, function () { later(L); });
    } catch (e) { later(L); }
    if (Q.length) timer = setTimeout(send, 1500);
  }
  addEventListener('pagehide', function () { send(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) send(true); });

  if (S.p && S.p.length) { Q = S.p.filter(function (q) { return Array.isArray(q) && ONCE[q[0]]; }); delete S.p; keep(); }
  if (fresh) add('new');
  add('open');

  function start(cont) {
    var t = today(); run = true; if (card && !card.bxStay) { card.remove(); card = null; }
    if (cont && S.d === t) return;
    if (S.d === t) S.n++; else { S.d = t; S.n = 1; }
    S.s++; add('start', Math.min(3, S.n));
    if (!S.c) { S.c = t; add('first'); }
    else if (t > S.c) { if (!S.b) { S.b = 1; add('back', 0, S.c); } }
    else if (!S.a) { S.a = 1; add('again', 0, S.c); }
    keep();
  }
  function end(step) {
    if (!run) return; run = false; S.e++; S.t = Date.now(); keep();
    add('end', typeof step === 'number' && step >= 0 ? Math.min(9, Math.floor(step)) : 10);
  }

  // ---- 「どうだった？」 ----
  // 負けた直後に聞くと、悪い方へかたよる（くまくん・2027-01-01）。だから、終わってから1分たっているか、次に開いた時の、題の画面でだけ出す。
  // 出したら、押さなくても、もう二度と出さない
  function ask(host, from) {
    if (off || !can || !host || S.q || !S.c || (from ? S.s < from : S.e < 3 || run || Date.now() - S.t < MINUTE)) return false;
    S.q = 1; keep(); add('ask', 0, S.c);
    if (!document.getElementById('bxAskCss')) {
      var st = document.createElement('style'); st.id = 'bxAskCss';
      st.textContent = '.bxask{box-sizing:border-box;position:relative;width:min(100%,360px);margin:0 auto;padding:12px 14px 14px;background:var(--bxask-bg,#fff);color:var(--bxask-ink,#17161a);text-align:center;pointer-events:auto}' +
        '.bxask p{margin:0 34px 12px;font-size:15px;line-height:1.4;font-weight:700}.bxask div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}' +
        '.bxask button{font:inherit;font-size:14px;font-weight:700;min-height:44px;padding:0 2px;border:0;background:var(--bxask-btn,#ebe7dc);color:inherit;cursor:pointer;touch-action:manipulation;white-space:nowrap}' +
        '.bxask button:focus-visible{outline:3px solid currentColor;outline-offset:2px}.bxask .x{position:absolute;right:0;top:0;width:44px;height:44px;min-height:0;background:none;font-size:20px;font-weight:400}';
      document.head.appendChild(st);
    }
    var born = Date.now(), box = card = document.createElement('div'); box.bxStay = !!from; box.className = 'bxask'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'どうだった？');
    box.innerHTML = '<p>ここまで遊んで、どうだった？</p><div><button type="button" data-v="3">おもしろい</button><button type="button" data-v="2">ふつう</button><button type="button" data-v="1">つまらない</button></div><button type="button" class="x" aria-label="とじる">×</button>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (Date.now() - born < 700) return;      // 出たのと同時に押した指は、答えではない
      if (b.dataset.v) { add('feel', +b.dataset.v, S.c); box.innerHTML = '<p>ありがとう</p>'; setTimeout(function () { box.remove(); }, 1400); } else box.remove();
    });
    host.appendChild(box); return true;
  }

  window.BoxCount = { start: start, end: end, quit: function () { run = false; }, share: function () { add('share'); }, ask: ask, state: function () { return JSON.parse(JSON.stringify(S)); } };
})();
