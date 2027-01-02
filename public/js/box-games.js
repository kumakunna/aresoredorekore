/* box-games.js — 箱に入っているゲームの表と、さがし方（指示80）
 *
 * **ゲームを足す時は、GAMES に1行。** 画面（箱の中・検索・絞り込み・共有）は、全部この表から出る。
 * ゲームの中身は public/<id>/ にまとめて置く。置き方は docs/箱に入れるゲームの決まり.md。
 *
 *   id     フォルダの名前（英小文字と数字だけ）。行き先は /<id>/
 *   name   名前（箱の札で1行に入る長さ：8字まで）
 *   yomi   読み（ひらがな）。名前順と、検索に使う
 *   words  名前のほかに、さがす時に当たる言葉（空白で区切る）
 *   cat    種類（CATS の id）。ゲームが入っている種類だけが、画面に出る
 *   blurb  ひとこと（「◯◯して△△する」。24字まで）
 *   ppl    人数のことば　　who  solo（ひとり）・friend（友だちと）・both（どちらも）
 *   time   1回の長さ（決まっていなければ書かない）
 *   color  選んだ時に広がる色 [上, 下]　　light  明るい色の地（字を黒くする）
 *   first  true：はじめて来た人に「これ」とすすめる1本（1つだけ。1人で、すぐ始められる物）
 *   trial  true：まだ「おためし」（作った人のほかに、最後まで遊んだ人がいない）
 *   added  箱に入れた日（新しい順に使う。PARTY の日は、いちばん後ろにするためだけの物）
 *   shot   'ph'：写真（public/img/box/<id>.jpg）が縦長の時だけ書く
 *   faces・shots（PARTY だけ） 絵の中の4つ・右の画面の写真3枚（世界の名前。最後の1枚がいちばん手前）
 *
 * 画面も通信も知らない（node でも読める・tests/box-games.js）。版の数字はここに書かない（tests/version.js）
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BoxGames = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /** 種類。並びは、画面に出る順（「みんなで」がいつも先・大切なこと11） */
  var CATS = [
    { id: 'party', label: 'パーティーゲーム' }, { id: 'action', label: 'アクション' }, { id: 'idle', label: '放置・育成' }, { id: 'score', label: 'スコアアタック' },
    { id: 'puzzle', label: 'パズル' }, { id: 'shoot', label: 'シューティング' }, { id: 'race', label: 'レース' }, { id: 'rhythm', label: 'リズム' },
    { id: 'board', label: 'ボード・カード' }, { id: 'quiz', label: 'クイズ' }, { id: 'sim', label: 'シミュレーション' }, { id: 'adv', label: '冒険・RPG' }, { id: 'etc', label: 'そのほか' }
  ];
  /** みんなであれこれ：部屋で遊ぶパーティーゲーム集（中身は index.html の CASSETTES）。フォルダを持たない */
  var PARTY = { id: 'party', party: true, name: 'みんなであれこれ', yomi: 'みんなであれこれ', words: 'パーティー あつまれ', cat: 'party',
    blurb: 'みんなのスマホで遊ぶ、パーティーゲーム集', ppl: '2〜16人', who: 'friend', color: ['#ff8f5e', '#dc3f27'], added: '2026-01-01',
    faces: ['bomb', 'pittari', 'wolf', 'soroe'], shots: ['onaji', 'soroe', 'bomb'] };
  var GAMES = [
    { id: 'kamikiri', name: 'カミキリ', yomi: 'かみきり', words: '虫 むし 折り紙 おりがみ 対戦 協力', cat: 'action', blurb: '虫を飛ばして、折り紙の敵をまとめて切る',
      ppl: '1人・友だちと8人まで', who: 'both', color: ['#2c8c79', '#0f4d42'], first: true, trial: true, added: '2026-12-23' },
    { id: 'gakon', name: 'ガコン', yomi: 'がこん', words: '放置自販機 じはんき ジュース クリッカー', cat: 'idle', blurb: '自販機になって、放っておいてもかせぐ',
      ppl: '1人', who: 'solo', color: ['#ffdf5c', '#eeb012'], light: true, trial: true, added: '2026-12-24' },
    { id: 'ketachigai', name: 'ケタちがい', yomi: 'けたちがい', words: '数字 すうじ 新聞 しんぶん はさみ', cat: 'score', blurb: '新聞の数字を切り抜いて、長い数にする',
      ppl: '1人', who: 'solo', time: '45秒〜', color: ['#3a6cf5', '#0f2f9c'], trial: true, added: '2026-12-24' },
    { id: 'tsundenai', name: 'まだ詰んでない', yomi: 'まだつんでない', words: '将棋 しょうぎ 王手 サバイバー 無双', cat: 'action', blurb: '王さま1枚で、将棋の駒の大軍から生きのびる',
      ppl: '1人', who: 'solo', time: '3〜10分', color: ['#c98f42', '#6b4218'], trial: true, added: '2027-01-02' }
  ];
  function path(g) { return '/' + g.id + '/'; }
  function icon(g) { return path(g) + 'icon-192.png'; }
  function byId(id) { return GAMES.filter(function (g) { return g.id === id; })[0] || null; }
  function catLabel(id) { var c = CATS.filter(function (x) { return x.id === id; })[0]; return c ? c.label : ''; }

  /** ひらがな・カタカナ／大文字・小文字／全角・半角のちがいと、空白・記号・のばす棒を無くして、くらべやすい字にする */
  function norm(s) {
    return String(s || '').normalize('NFKC').toLowerCase()
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); })
      .replace(/[\s・ー〜~、。:：！？!?-]/g, '');
  }
  function keyOf(g) { return [g.name, g.yomi, g.words, g.label || catLabel(g.cat)].map(norm).join('|'); }

  /**
   * さがす・絞り込む。
   * list：札の元（{ name, yomi, words, cat, who, added, label? }。箱の中なら [PARTY].concat(GAMES)、ゲームをえらぶなら CASSETTES から作る）
   * f：{ q（打った字）, cat（'all' か種類）, who（'all'・'solo'・'friend'）, sort（'cat' 種類ごと・'new' 新しい順・'name' 名前順）, ok（あれば、この関数が真の物だけ） }
   * cats：種類の並び（省くと CATS）
   * 返す物：{ list:[札], groups:[{ label, list }] }（空の種類は入らない）
   */
  function find(list, f, cats) {
    f = f || {}; cats = cats || CATS;
    var q = norm(f.q), cat = f.cat || 'all', who = f.who || 'all', sort = f.sort || 'cat';
    var L = list.filter(function (g) {
      return (cat === 'all' || g.cat === cat) && (who === 'all' || g.who === 'both' || g.who === who) && (!f.ok || f.ok(g)) && (!q || keyOf(g).indexOf(q) !== -1);
    });
    if (sort === 'cat') {
      var groups = cats.map(function (c) { return { id: c.id, label: c.label, list: L.filter(function (g) { return g.cat === c.id; }) }; }).filter(function (x) { return x.list.length; });
      return { list: groups.reduce(function (a, x) { return a.concat(x.list); }, []), groups: groups };
    }
    L = L.slice().sort(sort === 'new'
      ? function (a, b) { return String(b.added || '') < String(a.added || '') ? -1 : String(b.added || '') > String(a.added || '') ? 1 : 0; }
      : function (a, b) { return norm(a.yomi || a.name).localeCompare(norm(b.yomi || b.name), 'ja'); });
    return { list: L, groups: L.length ? [{ label: sort === 'new' ? '新しい順' : '名前順', list: L }] : [] };
  }
  /**
   * タイトルに集まる絵（9つまで）。箱のゲーム（大きい絵）が先、そのあとに、みんなであれこれの中のゲーム。
   * 9つより多い時は、開くたびに変える。**いちばん新しい物は、かならず入れる**（rnd：0〜1。検査が置きかえる）
   */
  function nine(solo, inner, rnd) {
    var all = solo.concat(inner), rest = all.slice(), out = [];
    if (all.length <= 9) return all;
    var newest = solo.slice().sort(function (a, b) { return a.added < b.added ? 1 : a.added > b.added ? -1 : 0; })[0] || all[0];
    out.push(newest); rest.splice(rest.indexOf(newest), 1);
    while (out.length < 9) out.push(rest.splice(Math.floor((rnd || Math.random)() * rest.length) % rest.length, 1)[0]);
    return all.filter(function (g) { return out.indexOf(g) !== -1; });
  }
  return { nine: nine, CATS: CATS, PARTY: PARTY, GAMES: GAMES, path: path, icon: icon, byId: byId, catLabel: catLabel, norm: norm, find: find };
});
