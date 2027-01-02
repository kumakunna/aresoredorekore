/* v2-box.js — 箱の中（「なにで遊ぶ？」・指示80 束3）の組み立て。見本は docs/指示80/見本/
 *
 * ここは **HTML の字を組むだけ**（v2-home.js と同じ分け方）。いまの事実を集める所・押した時の動きは index.html の「箱の中」。
 * ならべ方・検索・絞り込みは box-games.js の BoxGames.find だけ。ここに、もう1つ書かない。
 * 字は ui-text.js の BOX、ゲームの名前は box-games.js の表（みんなであれこれの中のゲームは CASSETTES）から来る。
 *
 * v：{ pc, f:{q,cat,who,sort}, groups, n（いま出ている本数）, all（ぜんぶの本数）, sel（選んでいる札）, party（みんなであれこれ）, partyN（中の本数）,
 *      cats:[{id,label,n}], back, ret, who, tip:{id,text}（はじめての人の案内の札。付けるのは1つだけ） }
 * 札 g：BoxGames の1行。みんなであれこれの中のゲームは { inner:カセットの id, world, label } を持つ
 *
 *   shell(v)   画面ぜんぶ（スマホの形・PC の形）。形が入れかわる時だけ描く
 *   list / strip / back / who / det / panel   その中の1か所ずつ（打つ箱は描き直さない：字が消える・キーボードが閉じる）
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.V2Box = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function T() { return (typeof UiText !== 'undefined' && UiText.BOX) || {}; }
  function H() { return (typeof UiText !== 'undefined' && UiText.HOME && UiText.HOME.入口) || {}; }
  function K() { return V2; }
  function e(s) { return V2.esc(s); }

  // ---------- 絵 ----------
  function tile(g, cls) {
    cls = 'v2-tile' + (cls ? ' ' + cls : '');
    if (g.party) return '<span class="' + cls + ' v2-bx-fold"><span class="v2-bx-fg">' + g.faces.map(function (w) { return K().tile(w); }).join('') + '</span></span>';
    if (g.inner) return K().tile(g.world, cls.slice(8));
    return '<span class="' + cls + '" style="background-image:url(' + e(BoxGames.icon(g)) + ')"></span>';
  }
  /** そのゲームの色（--wt 上・--wb 下・--wi 字）。中のゲームは、世界の色（.v2-w-◯◯）をそのまま借りる */
  function world(g) { return g.inner ? ' v2-w-' + g.world : ''; }
  function paint(g) { return g.inner ? '' : ' style="--wt:' + e(g.color[0]) + ';--wb:' + e(g.color[1]) + ';--wi:' + (g.light ? '#1A1A1A' : '#FFFFFF') + '"'; }
  function shot(g, cls) {
    return '<div class="v2-bx-shot' + (g.shot === 'ph' ? ' is-ph' : '') + (cls ? ' ' + cls : '') + '" style="background-image:url(img/box/' + e(g.world || g.id) + '.jpg)"></div>';
  }
  function tip(v, g) { return v.tip && v.tip.id === g.id ? '<span class="v2-bx-tip" data-box-tip>' + e(v.tip.text) + '</span>' : ''; }
  function trial(g) { return g.trial ? '<span class="v2-bx-trial">' + e(T().おためし) + '</span>' : ''; }
  function chips(g, first) {
    return '<div class="v2-bx-chips"><span>' + e(first || g.label || BoxGames.catLabel(g.cat)) + '</span><span>' + K().icon('people') + e(g.ppl) + '</span>' +
      (g.time ? '<span>' + K().icon('timer') + e(g.time) + '</span>' : '') + '</div>';
  }

  // ---------- 部屋の3つ（前の入口にあったボタン） ----------
  function btn(act, cls, icon, label, small, extra) {
    return '<button type="button" class="v2-btn v2-bx-btn ' + cls + '" data-home-act="' + act + '"' + (extra || '') + '>' + K().icon(icon) +
      '<span class="v2-bx-t"><span>' + e(label) + '</span>' + (small ? '<small>' + e(small) + '</small>' : '') + '</span></button>';
  }
  function three() {
    var t = T(), h = H();
    return btn('make', 'is-white is-big', 'tv', h.つくる, h.つくる説明) +
      '<div class="v2-bx-two">' + btn('join', 'is-glass', 'door', h.入る, h.入る説明) + btn('one', 'is-glass', 'phone', t['1台'], t['1台の説明']) + '</div>';
  }

  // ---------- いちばん上（もどる道）・ログイン中の名前 ----------
  /** いる部屋／さっきの部屋。あったら、ほかより先に目に入る所（スマホは検索の上・PC は部屋をつくるの上） */
  function back(v) {
    var h = H();
    return (v.back ? '<button type="button" class="v2-btn v2-bx-back" data-home-act="back">' + K().icon('door') + '<span>' + e(h.もどる前 + v.back + h.もどる後) + '</span></button>' : '') +
      (v.ret ? '<button type="button" class="v2-btn v2-bx-back" data-home-act="return">' + K().icon('refresh') + '<span>' + e(v.ret) + '</span></button>' : '');
  }
  function who(v) { return v.who ? e(v.who + H().ログイン中) : ''; }

  // ---------- さがす・種類 ----------
  function find(v) {
    var t = T();
    return '<div class="v2-bx-find"><label class="v2-bx-q">' + K().icon('find') +
        '<input type="search" data-box-q value="' + e(v.f.q) + '" placeholder="' + e(t.さがす + '（' + v.all + t.本 + '）') + '" aria-label="' + e(t.さがす説明) + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
        '<button type="button" class="v2-bx-x" data-box-act="clear" aria-label="' + e(t.消す) + '"' + (v.f.q ? '' : ' hidden') + '>' + K().icon('close') + '</button></label>' +
      '<button type="button" class="v2-bx-fb' + (narrowed(v) ? ' is-on' : '') + '" data-v2-open="#v2BoxF" aria-label="' + e(t.絞り込み) + '">' + K().icon('tune') + (v.pc ? '' : '<span>' + e(t.絞り込み) + '</span>') + '</button></div>';
  }
  function narrowed(v) { return v.f.who !== 'all' || v.f.sort !== 'cat'; }
  function strip(v) {
    return [{ id: 'all', label: T().ぜんぶ }].concat(v.cats).map(function (c) {
      return '<button type="button" class="v2-bx-c" role="tab" aria-selected="' + (v.f.cat === c.id) + '" data-box-cat="' + e(c.id) + '">' + e(c.label) + '</button>';
    }).join('');
  }

  // ---------- 一覧 ----------
  function nm(g) { return '<b class="v2-bx-n" data-box-name>' + e(g.name) + '</b>'; }
  /** PC の札：押すと選ぶ（もう一度押すと決める） */
  function row(v, g) {
    var t = T(), sub = g.party ? v.partyN + t.本 + '・' + g.ppl : g.inner ? v.party.name + t.の中 : v.f.sort === 'cat' ? g.ppl : BoxGames.catLabel(g.cat);
    return '<button type="button" class="v2-bx-row' + (g.party ? ' is-top' : '') + '" role="option" tabindex="-1" aria-selected="' + (g.id === v.sel.id) + '" data-box-id="' + e(g.id) + '">' + tip(v, g) + tile(g) +
      '<span class="v2-bx-t">' + nm(g) + '<small>' + e(sub) + '</small></span></button>';
  }
  /** スマホの札：押したらすぐ始まる。右の印は共有 */
  function card(v, g) {
    var t = T();
    return '<div class="v2-bx-card" data-box-id="' + e(g.id) + '">' + tip(v, g) + '<button type="button" class="v2-bx-go" data-box-play="' + e(g.id) + '">' + tile(g) +
        '<span class="v2-bx-t"><span class="v2-bx-nl">' + nm(g) + trial(g) + '</span><small>' + e(g.inner ? v.party.name + t.の中 : g.blurb) + '</small></span></button>' +
      (g.inner ? '' : '<button type="button" class="v2-bx-sh" data-box-share="' + e(g.id) + '" aria-label="' + e(g.name + t.を共有) + '">' + K().icon('share') + '</button>') + '</div>';
  }
  function partyCard(v, hide) {
    var g = v.party;
    return '<div class="v2-bx-party" data-box-id="' + e(g.id) + '"' + paint(g) + (hide ? ' hidden' : '') + '>' + (hide ? '' : tip(v, g)) + '<div class="v2-bx-ph">' + tile(g) +
      '<span class="v2-bx-t">' + nm(g) + '<small>' + e(v.partyN + T().本 + '・' + g.ppl) + '</small></span></div>' + three() + '</div>';
  }
  function none(v) {
    var t = T();
    return '<div class="v2-bx-none" data-box-none><p>' + e(v.f.q ? '「' + v.f.q + '」' + t.見つかりません : t.ありません) + '</p><button type="button" class="v2-btn is-sec" data-box-act="all">' + e(t.ぜんぶ出す) + '</button></div>';
  }
  function list(v) {
    var t = T(), seen = false;
    var h = v.groups.map(function (x) {
      return '<p class="v2-bx-lab">' + e(x.label) + '</p>' + x.list.map(function (g) { if (g.party) seen = true; return v.pc ? row(v, g) : g.party ? partyCard(v) : card(v, g); }).join('');
    }).join('');
    if (!v.n) h = none(v);
    // 部屋をつくる・入る・1台で遊ぶ は、一覧から外れている間も画面の中に置いておく（ほかの道と検査が、これを押す）
    return h + (v.pc || seen ? '' : partyCard(v, true));
  }

  // ---------- 右の大きな画面（PC） ----------
  function head(g, first) {
    return tile(g, 'is-big') + '<div class="v2-bx-dt"><div class="v2-bx-dn"><span data-v2-fit>' + e(g.name) + '</span>' + trial(g) + '</div><p class="v2-bx-db">' + e(g.blurb) + '</p>' + chips(g, first) + '</div>';
  }
  function partyDet(v, hide) {
    var g = v.party;
    return '<div class="v2-bx-d is-party"' + paint(g) + (hide ? ' hidden' : '') + '>' + g.shots.map(function (w, i) { return shot({ id: w }, i === 0 ? 'is-b1' : i === 1 ? 'is-b2' : ''); }).join('') +
      head(g, v.partyN + T().本) + '<div class="v2-bx-acts"><div class="v2-bx-backs" data-box-back>' + back(v) + '</div>' + three() + '</div></div>';
  }
  function gameDet(v, g) {
    var t = T(), h = H(), n = e(g.id);
    return '<div class="v2-bx-d' + (g.inner ? ' is-inner' : '') + world(g) + '"' + paint(g) + '>' + shot(g) + head(g) + '<div class="v2-bx-acts"><div class="v2-bx-backs" data-box-back>' + back(v) + '</div>' +
      '<button type="button" class="v2-bx-play" data-box-play="' + n + '">' + K().icon(g.inner ? 'info' : 'play') + '<span>' + e(g.inner ? t.このゲームへ : t.あそぶ) + '</span></button>' +
      (g.inner ? btn('make', 'is-glass', 'tv', h.つくる, '', ' data-box-for="' + n + '"') : '<button type="button" class="v2-bx-share" data-box-share="' + n + '">' + K().icon('share') + '<span>' + e(t.共有) + '</span></button>') + '</div></div>';
  }
  function det(v) { return v.sel.party ? partyDet(v) : gameDet(v, v.sel) + partyDet(v, true); }

  // ---------- 絞り込みの枠 ----------
  function opts(v, key, L) {
    return '<div class="v2-bx-pick">' + L.map(function (o) {
      return '<button type="button" class="v2-bx-c" data-box-set="' + key + '" data-v="' + e(o.id) + '" aria-pressed="' + (v.f[key] === o.id) + '">' + e(o.label) + (o.n ? '<small>' + o.n + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }
  /** v.who3・v.whoT・v.sorts：ゲームをえらぶ（v2-home.js の pick）で、「だれと」の所と、ならび順を入れかえる */
  function panel(v) {
    var t = T(), who3 = v.who3 || [{ id: 'all', label: t.ぜんぶ }, { id: 'solo', label: t.ひとりで }, { id: 'friend', label: t.友だちと }];
    return '<h3>' + e(t.種類) + '</h3>' + opts(v, 'cat', [{ id: 'all', label: t.ぜんぶ }].concat(v.cats)) +
      (who3.length > 1 ? '<h3>' + e(v.whoT || t.だれと) + '</h3>' + opts(v, 'who', who3) : '') +
      '<h3>' + e(t.ならび) + '</h3>' + opts(v, 'sort', [{ id: 'cat', label: t.種類ごと }, { id: 'new', label: t.新しい順 }, { id: 'name', label: t.名前順 }]);
  }
  function count(v) { return v.n + T().本を見る; }

  // ---------- タイトル（箱の中の上にかぶせる1枚・指示80 束4） ----------
  /** 絵の置き場 [左, 上, 大きさ, かたむき]。はじめの3つが大きい（箱のゲームが先に来る）。見本の SPOT */
  var SPOT = {
    pc: [[92, 58, 206, -6], [550, 84, 222, 6], [118, 502, 212, -5], [342, 30, 158, 5], [40, 304, 164, 5], [240, 238, 188, -4], [464, 338, 152, -8], [364, 488, 172, 5], [572, 512, 186, 7]],
    sp: [[6, 14, 104, -7], [226, 16, 116, 6], [28, 238, 106, -6], [128, 2, 78, 5], [18, 138, 82, 6], [118, 102, 96, -4], [234, 148, 80, -8], [146, 222, 88, 5], [246, 244, 94, 7]]
  };
  function title(v) {
    var t = T(), V = K(), L = H().ロゴ;
    var logo = '<h1 class="v2-bt-logo" data-box-logo>' + e(L[0]) + '<br>' + e(L[1]) + '</h1>';
    var ga = '<div class="v2-bt-room"><div class="v2-bt-gather" data-box-gather>' + v.nine.map(function (g, i) {
      var p = SPOT[v.pc ? 'pc' : 'sp'][i];
      return '<button type="button" class="v2-bt-pic' + world(g) + '" data-box-pick="' + e(g.id) + '" aria-label="' + e(g.name) + '" style="left:' + p[0] + 'px;top:' + p[1] + 'px;width:' + p[2] + 'px;height:' + p[2] + 'px;transform:rotate(' + p[3] + 'deg)">' +
        tile(g) + (v.pc ? '<span class="v2-bt-lb">' + e(g.name) + '</span>' : '') + '</button>';
    }).join('') + '</div></div>';
    var go = '<div class="v2-bt-go"><div class="v2-bx-backs" data-box-back data-box-soft>' + back(v) + '</div>' +
      '<button type="button" class="v2-bt-start" data-box-start>' + e(t.スタート) + '</button>' +
      '<button type="button" class="v2-bt-code" data-home-act="join" data-box-soft>' + V.icon('door') + '<span>' + e(t.コードで入る) + '</span></button></div>';
    var mail = '<div data-box-soft>' + V.contactHtml() + '</div>';
    var nb = typeof BoxNews === 'undefined' ? '' : '<div class="v2-corner is-l"><button type="button" class="v2-bt-news" data-v2-open="#v2BoxN">' + e(t.お知らせ) + (v.news ? '<b data-box-new>' + e(t.新) + '</b>' : '') + '</button></div>';
    return '<div class="v2-bt" data-box-title>' + (v.pc ? '' : V.brandHtml()) + '<div data-box-soft>' + nb + V.cornerHtml({}) + '</div>' + (v.pc
      ? '<div class="v2-in v2-bx-pc v2-bt-pc" data-box-stage><div class="v2-bt-l">' + logo + go + mail + '</div>' + ga + '</div>'
      : '<div class="v2-in is-noband v2-bt-sp" data-box-stage>' + logo + ga + go + mail + '</div>') + '</div>';
  }

  /** 絞り込みの枠（箱の中と、ゲームをえらぶで同じ物） */
  function sheet(v) {
    var t = T();
    return K().sheetHtml({ id: 'v2BoxF', cls: 'v2-bx-sheet', title: t.絞り込み, body: '<div data-box-panel>' + panel(v) + '</div>',
      foot: '<button type="button" class="v2-btn is-sec" data-box-act="reset">' + e(t.もとに) + '</button><button type="button" class="v2-btn is-pri" data-box-n data-v2-close>' + e(count(v)) + '</button>' });
  }
  /** 更新のお知らせ。文は box-news.js の、まじめな方（plain）と大事な事（care）。箱の表に無いゲームの分は出さない */
  function news() {
    if (typeof BoxNews === 'undefined') return '';
    var t = T(), L = BoxNews.list().filter(function (n) { return n.id === 'party' || BoxGames.byId(n.id); });
    return K().sheetHtml({ id: 'v2BoxN', cls: 'v2-bx-news', tall: true, title: t.お知らせ, body: BoxNews.days(L).map(function (g) {
      return '<section><h3>' + e(BoxNews.day(g.d)) + '</h3>' + g.list.map(function (n) {
        return '<h4>' + e(n.id === 'party' ? t.全体 : BoxGames.byId(n.id).name) + '</h4><ul>' + n.plain.map(function (s) { return '<li>' + e(s) + '</li>'; }).join('') + '</ul>' +
          (n.care || []).map(function (s) { return '<p class="v2-bx-care"><b>' + e(t.大事な) + '</b>' + e(s) + '</p>'; }).join('');
      }).join('') + '</section>';
    }).join('') });
  }
  /** PC の、左の下に出すキーの説明 */
  function keys() {
    var t = T();
    return '<p class="v2-bx-keys">' + [['↑', '↓', t.キー.えらぶ], ['←', '→', t.種類], ['/', '', t.キー.さがす], ['Enter', '', t.キー.決める]].map(function (k) {
      return '<span><kbd>' + k[0] + '</kbd>' + (k[1] ? '<kbd>' + k[1] + '</kbd>' : '') + e(k[2]) + '</span>';
    }).join('') + '</p>';
  }

  // ---------- 画面ぜんぶ ----------
  function shell(v) {
    var t = T(), V = K(), hd = '<div class="v2-hd is-back"><div class="v2-hd-ttl">' + e(t.見出し) + '</div><div class="v2-arrow"></div></div>';
    var toTitle = '<div class="v2-corner is-l"><button type="button" class="v2-cbtn" data-box-act="title" aria-label="' + e(t.タイトルへ) + '"><span class="v2-ring">' + V.icon('back') + '</span></button></div>';
    var ls = '<div class="v2-bx-list" data-box-list' + (v.pc ? ' role="listbox" aria-label="' + e(t.見出し) + '"' : '') + '>' + list(v) + '</div>';
    var st = '<div class="v2-bx-strip" data-box-strip role="tablist" aria-label="' + e(t.種類) + '">' + strip(v) + '</div>';
    var whoP = '<p class="v2-hint" data-box-who' + (v.who ? '' : ' hidden') + '>' + who(v) + '</p>';
    var body = v.pc
      ? '<div class="v2-in v2-bx-pc" data-box-form="pc"><div class="v2-bx-side"><div class="v2-bx-top">' + toTitle + hd + V.cornerHtml({}) + '</div>' + find(v) + st + ls +
          keys() +
          '</div><div class="v2-bx-view" data-box-det>' + det(v) + '</div><div class="v2-bx-foot">' + whoP + '</div></div>'
      : V.brandHtml() + '<div class="v2-in is-noband v2-bx-sp" data-box-form="sp">' + toTitle + V.cornerHtml({}) + hd + '<div class="v2-bx-backs" data-box-back>' + back(v) + '</div>' + find(v) + st +
          '<div class="v2-bx-scroll" data-box-scroll>' + ls + '<div class="v2-bx-foot">' + whoP + '</div></div></div>';
    return V.bgHtml() + body + V.scrimHtml() + sheet(v) + news() + V.scrimHtml(true);
  }
  return { shell: shell, title: title, list: list, strip: strip, back: back, who: who, det: det, panel: panel, count: count, narrowed: narrowed,
    find: find, none: none, sheet: sheet, news: news, keys: keys, shot: shot };
});
