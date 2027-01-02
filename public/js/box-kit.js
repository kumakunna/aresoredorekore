/* box-kit.js — 箱（あつまれ、あれこれ）に入れたゲームが使う、小さな道具（指示80）
 *
 * ゲームの index.html の、ほかの script より前に1行だけ書く：
 *   <script src="/js/box-kit.js" data-game="gakon" data-keep="gakon.save.v1" data-drop="name riv.*.name"></script>
 *     data-game  フォルダの名前（public/<id>/ の id。public/js/box-games.js と同じ字）
 *     data-keep  控えを取る localStorage の名前（空白で区切って、いくつでも）。中身は JSON の字
 *     data-drop  サーバーへ送る前に消す所。**人の名前は送らない**（「.」で中へ、「*」は配列の全部）
 *
 * できること
 *   1. data-box-home を付けた物を押すと、あつまれの「箱の中」へもどる。data-box-share は共有（スマホ＝共有の画面・PC＝リンクを写す）。
 *      箱の外（Claude のアーティファクトなど）では、この2つは出ない。だから、同じファイルをどちらにも置ける
 *   2. 記録の控え：ブラウザの記録が消えていたら、サーバーから戻して開き直す（box-save.js）。ログインは要らない
 *   3. Claude のアーティファクトだけにある物の代わり：claude.use('downloads')（画像の保存）と <claude-share>
 *   4. あつまれの設定の「光とゆれ」を、ゲームにも伝える。光かゆれを切った人には、スマホの「動きを減らす」と同じ返事をするので、
 *      prefers-reduced-motion を matchMedia で見ているゲームは、何も書かなくてよい。BoxKit.calm でも分かる
 *   5. BoxKit.acc：ログインした人の記録を、アカウントに預ける道（box-save.js の表で acc の付いたゲーム。使うのは /js/box-acc.js）。
 *      ログインしている間は、2 の控えは休む（アカウントの方に入っている）
 */
(function () {
  'use strict';
  var me = document.currentScript, id = me && me.getAttribute('data-game');
  if (!id) return;
  var root = document.documentElement, words = function (k) { return (me.getAttribute(k) || '').split(/\s+/).filter(Boolean); };
  root.classList.add('in-box');
  // 光とゆれ：あつまれの設定（index.html の appPrefs）で切った人には、「動きを減らす」の返事をする。ゲームの script より前に読まれるので、どのゲームにも効く
  var calm = false;
  try { var P = JSON.parse(localStorage.getItem('acac-app-prefs') || '{}') || {}; calm = P.fxFlash === false || P.fxShake === false || P.fxSpeed === 'skip'; } catch (e) {}
  if (calm && window.matchMedia) {
    var mm = window.matchMedia.bind(window);
    window.matchMedia = function (q) {
      var r = mm(q); if (!/prefers-reduced-motion/.test(q)) return r;
      var no = function () {}; return { matches: !/no-preference/.test(q), media: r.media, onchange: null, addListener: no, removeListener: no, addEventListener: no, removeEventListener: no, dispatchEvent: function () { return false; } };
    };
  }
  var st = document.createElement('style');
  // 箱と行き来する時、前の画面から新しい画面へ溶けて変わる（使えないブラウザでは、ふつうに変わる）
  st.textContent = '@view-transition{navigation:auto}' +
    '#boxToast{position:fixed;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;max-width:88vw;padding:12px 20px;border-radius:99px;background:#17161a;color:#fff;font:700 15px/1.4 system-ui,sans-serif;text-align:center;pointer-events:none}';
  document.head.appendChild(st);

  var toastT = 0, restored = false;
  function toast(s) {
    var e = document.getElementById('boxToast');
    if (!e) { e = document.createElement('div'); e.id = 'boxToast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.textContent = s; clearTimeout(toastT); toastT = setTimeout(function () { e.remove(); }, 2600);
  }
  function home() { location.href = '/?box=' + id; }
  function share() {
    var url = location.origin + '/' + id + '/', touch = matchMedia('(pointer:coarse)').matches;
    if (window.BoxCount) window.BoxCount.share();      // 何回共有されたかだけを数える（box-count.js）
    if (navigator.share && touch) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
    var ok = function () { toast('リンクを写しました'); }, ng = function () { toast(url.replace(/^https?:\/\//, '')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, ng); else ng();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-box-home],[data-box-share],claude-share');
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.hasAttribute('data-box-home')) home(); else share();
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('claude-share[hidden]'), function (e) { e.hidden = false; });
    if (restored) toast('前の記録をもどしました');
  });

  // ---- 画像の保存（claude.use('downloads') と同じ形。スマホは共有の画面から「画像を保存」） ----
  function savePic(o) {
    var f = null;
    try { f = new File([o.data], o.filename, { type: o.data.type || 'image/png' }); } catch (e) {}
    if (f && matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) {
      return navigator.share({ files: [f] }).catch(function (e) { throw { code: e && e.name === 'AbortError' ? 'declined' : 'host_unavailable' }; });
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(o.data); a.download = o.filename; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000);
    return Promise.resolve();
  }
  if (!window.claude) window.claude = { use: function (n) { return n === 'downloads' ? Promise.resolve({ save: savePic }) : Promise.reject({ code: 'not_granted' }); } };

  // ---- 記録の控え ----
  var KEEP = words('data-keep'), DROP = words('data-drop').map(function (p) { return p.split('.'); }), API = '/box/api/save/' + id;
  function note(k, v) { try { k = 'box.' + id + '.' + k; if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); return true; } catch (e) { return null; } }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function drop(o, p, i) {
    if (!o || typeof o !== 'object') return;
    if (i === p.length - 1) { if (p[i] in o) o[p[i]] = ''; return; }
    if (p[i] === '*') Object.keys(o).forEach(function (k) { drop(o[k], p, i + 1); }); else drop(o[p[i]], p, i + 1);
  }
  /** 預ける形。src（記録の名前と、中身の字）が無ければ、ブラウザの記録から。人の名前は、ここで外す */
  function strip(src) {
    var out = {}, n = 0;
    KEEP.forEach(function (k) {
      var s = src ? src[k] : read(k); if (s == null) return;
      try { var o = JSON.parse(s); DROP.forEach(function (p) { drop(o, p, 0); }); out[k] = JSON.stringify(o); n++; } catch (e) {}
    });
    return n ? out : null;
  }
  if (!KEEP.length || !window.fetch) return;
  // もどす記録は、開き直したあとの、ここで書く（ゲームの script が読むより前）。開き直す前に書くと、
  // ゲームが「閉じる時の保存」で、生まれたての記録を上から書いてしまう（ガコンで実際に消えた）
  var put = note('put');
  if (put) {
    note('put', null);
    try { put = JSON.parse(put); KEEP.forEach(function (k) { if (typeof put[k] === 'string') { localStorage.setItem(k, put[k]); restored = true; } }); } catch (e) {}
  }
  // 記録が無い端末は、サーバーを見終わるまで「まだ見ていない」と印を残す（見る前に閉じた人の控えを、次に開いた時の生まれたての記録で消さない）
  var YET = 'box.' + id + '.yet';
  var had = read(YET) == null && KEEP.some(function (k) { return read(k) != null; }), ready = false, last = null;
  function yet(on) { try { if (on) localStorage.setItem(YET, '1'); else localStorage.removeItem(YET); } catch (e) {} }
  if (!had) yet(true);
  var who = null, first = null;       // who：いまログインしている人（acc の付いたゲームだけ）　first：開いた時に聞いた1回目の返事
  function ask(at) {
    return fetch(API + (at ? '?at=' + at : ''), { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { if (!r.ok) throw { st: r.status }; return r.json(); }).then(function (r) { who = r.user || null; return r; });
  }
  // サーバーに何があるかを確かめてからでないと、送らない（通信が切れている時に、生まれたての記録で上書きしない）
  function look(n) {
    (first = ask()).then(function (r) {
      // 1回だけ（もどせない端末で、開き直しをくり返さない）。ログインしている人の記録は、ゲームの側（box-acc.js）が合わせる
      if (!who && !had && r.data && !note('once') && note('once', '1') && note('put', JSON.stringify(r.data))) { location.reload(); return; }
      yet(false); ready = true;
    }).catch(function () { if (n < 5) setTimeout(look, 20000 * (n + 1), n + 1); });
  }
  function push() {
    if (!ready || who) return;
    var d = strip(), s = d && JSON.stringify({ data: d }); if (!s || s === last) return;
    fetch(API, { method: 'PUT', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', keepalive: s.length < 60000, body: s })
      .then(function (r) { if (r.ok) last = s; }).catch(function () {});
  }
  function json(r) { return r.json().catch(function () { return {}; }); }
  var acc = {
    /** { data, at, vv, user, dev }。at（最後に見た時の at）を渡して、そのままなら { same:1, at, user } だけ。つながらない時は投げる */
    get: function (at) { var p = first; first = null; return !at && p || ask(at); },
    /** o：{ base, u, vv }　src：{ 記録の名前: 中身の字 }　end：ページを閉じる時。返事は { ok, at, user } か、{ why:'old'・'who', data, at, vv, user } */
    put: function (o, src, end) {
      var d = strip(src), s = d && JSON.stringify({ data: d, base: o.base, u: o.u, vv: o.vv }); if (!s) return Promise.reject({ st: 0 });
      return fetch(API, { method: 'PUT', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', keepalive: !!end && s.length < 60000, body: s })
        .then(function (r) { return json(r).then(function (x) { if (!r.ok && r.status !== 409) throw { st: r.status, why: x.why }; who = x.user || null; return x; }); });
    },
    /** kind：login・register・logout。断られた時は { st, say（そのまま画面に出せる文）, why } を投げる */
    auth: function (kind, d) {
      return fetch('/api/auth/' + kind, { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(d || {}) })
        .then(function (r) { return json(r).then(function (x) { if (!r.ok) throw { st: r.status, say: x.error, why: x.why }; if (kind === 'logout') who = null; return x; }); });
    }
  };
  look(0);
  // ゲーム自身の「閉じる時の保存」より後に動くように、読み終わってから付ける
  addEventListener('load', function () {
    setInterval(push, 120000);
    addEventListener('pagehide', push);
    document.addEventListener('visibilitychange', function () { if (document.hidden) setTimeout(push, 0); });
  });
  window.BoxKit = { id: id, home: home, share: share, push: push, acc: acc, calm: calm, state: function () { return { had: had, ready: ready, sent: !!last }; } };
})();
