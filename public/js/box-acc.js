/* box-acc.js — 箱のゲームの記録を、ログインした人のアカウントで1つにする（PC とスマホで、続きから遊べる）
 *
 * アカウントは「あつまれ」の物。あつまれでログインしていれば、ゲームを開いただけで入っている。ゲームだけで遊ぶ人は、ゲームの中から入れる。
 * ログインしなくても、今まで通り遊べる（記録はブラウザと、box-kit.js の控え）。ホストの決まり（host-gate.js）とは別の話。
 *
 * 使い方：index.html で box-kit.js の後に読み、box-save.js の表のそのゲームに acc: true。ゲームは BoxAcc.create({ … }) に、下の8つを渡す（手本は gakon）
 *   id・api（BoxKit.acc）・store（localStorage の get・set・del）
 *   pack()        いまの記録を書いて、{ 名前: 中身の字 } で返す。まだ始めていなければ null
 *   read(data)    受け取った { 名前: 中身の字 } を、使える形に直す。使えなければ null
 *   fresh()       この端末の記録は、始めたばかりで、消えても惜しくないか
 *   ahead(n)      受け取った n の方が、いまの記録より進んでいるか
 *   take(n, why)  n の続きから始める（ブラウザにも書く）。why … 'first' はじめて入った端末・'moved' ほかの端末で進んでいた・'other' 別の人が入った・'pick' 選んだ・'dev' ログインする前の控え
 *   blank(why)    まっさらから始める（ブラウザにも書く）。why … 'out' ログアウトした・'pick' 選んだ
 *   ask(n, was)   どちらで続けるか、人に選んでもらう。答えは pick('theirs') か pick('mine')。選ぶまで、アカウントには書かない。
 *                 n が null の時は、この端末に前の人（was）の記録があって、いまの人のアカウントにはまだ無い（mine＝引きつぐ・theirs＝最初から）
 *   change()      見せるようす（state()）が変わった
 * 記録（ゲームが書く）と印（ここで書く）は、2つで1組。片方だけが書かれる場面を作らない（同じブラウザで2枚ひらいた時は、store の set を止める。gakon の AWAY を見る）
 *
 * どちらの続きにするか（だまって消さないための決まり）
 *   記録に「どの端末で、何回分 遊んだ物まで入っているか」の印（vv：端末 → 数）を付けて、2つをくらべる。放っておいて進んだだけの分は、数えない。
 *     この端末だけに、まだ入っていない分がある         → この端末の続きを預ける
 *     アカウントだけに、この端末がまだ見ていない分がある  → アカウントの続きから
 *     どちらにもある（両方で別々に遊んだ）           → 人に選んでもらう。はじめてログインした端末に、もう記録があった時も同じ
 *   しばらくさわっていなかった画面で、聞いている間（長くて1.5秒）に押した分だけは、数えない（スマホで進めてから、開いたままの PC を1回押しただけで、選ばせないように）
 *   別の人が入った時は、まぜない。前の人の分がその人のアカウントに入り終わっていて、いまの人の記録もあれば、入れかえるだけ。
 *   それ以外は聞く（パスワードを忘れて新しいアカウントを作った人の記録を、だまって消さない）
 *   アカウントの記録は、いつも1本の線でつながっている（サーバーは、いちばん新しい版を見た端末からしか受け取らない）。だから、くらべるのはこの2つだけでよい。
 *   閉じる時に預けた分は、届いたかどうかを見られない。印があれば、次に開いた時に、自分の分だと分かる
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BoxAcc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEEP = 60, BRIEF = 1500;        // 印に残す端末の数（iPhone は、ブラウザの記録が消えるたびに、別の端末になる）・聞いている間に押した分を数えない長さ
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const join = (a, b) => { const r = Object.assign({}, b); Object.keys(a).forEach((k) => { r[k] = Math.max(a[k], r[k] || 0); }); return r; };

  /**
   * 'mine'＝この端末の記録を預ける　'theirs'＝アカウントの続きから　'ask'＝人に選んでもらう
   * theirs：アカウントに記録があるか　linked：この端末の記録は、前からこの人の物か　fresh：始めたばかりか
   * dev：この端末　a・b：この端末と、アカウントの印　ok：この端末の分で、届いたと分かっている数
   * ahead：アカウントの方が進んでいるか（どちらも遊んでいない＝放っておいて進んだだけの時に使う）
   */
  function judge(o) {
    if (!o.theirs) return 'mine';
    if (!o.linked) return o.fresh ? 'theirs' : 'ask';
    // 印がいっぱいで、この端末の分が消えている時は、届いたと分かっている数でくらべる
    const mine = (o.a[o.dev] || 0) > (has(o.b, o.dev) ? o.b[o.dev] : Object.keys(o.b).length >= KEEP - 1 ? o.ok : 0);
    const their = Object.keys(o.b).some((k) => k !== o.dev && o.b[k] > (o.a[k] || 0));
    return mine && their ? 'ask' : their ? 'theirs' : mine ? 'mine' : o.ahead ? 'theirs' : 'mine';
  }

  function create(o) {
    const KEY = o.id + '.acc', store = o.store, now = o.now || (() => Date.now()), later = o.later || ((f, ms) => setTimeout(f, ms));
    // 端末の名前（人の名前ではない。くらべるためだけの、でたらめな字）
    const DEV = 'd' + (store.get(o.id + '.dev') || (() => { const d = Math.random().toString(36).slice(2, 9) || '0'; store.set(o.id + '.dev', d); return d; })());
    let me = null;                       // この端末の記録の持ち主 { u:番号, n:見せる名前, vv:印, act:印を付けたあとに遊んだか, ok:この端末の分で届いた数, out:閉じる時に出した数（返事は見ていない） }。まだだれの物でもなければ null
    let user = null, base = 0, other = null, st = 'off', done = 0, sent = 0, fails = 0, timer = 0, line = Promise.resolve();
    /** 印を読み直す。同じブラウザの、ほかのタブで進んだあとにもどってきた時にも使う（前に聞いた事は、わすれる） */
    function load() {
      me = user = other = null; base = 0; clearTimeout(timer);
      try { const m = JSON.parse(store.get(KEY)); if (m && Number.isSafeInteger(m.u) && m.u > 0) me = { u: m.u, n: String(m.n || ''), vv: m.vv && typeof m.vv === 'object' ? m.vv : {}, act: m.act ? 1 : 0, ok: m.ok > 0 ? +m.ok : 0, out: m.out > 0 ? +m.out : 0 }; } catch (e) { /* 無い・読めない */ }
      st = me ? 'wait' : 'off';
    }
    const save = () => { if (me) store.set(KEY, JSON.stringify(me)); };
    const to = (s) => { st = s; o.change(); };
    const bind = (vv, act, ok) => { me = { u: user.id, n: user.name, vv: vv || {}, act: act ? 1 : 0, ok: ok !== undefined ? ok : (vv || {})[DEV] || 0, out: 0 }; save(); };
    /** いまの記録の印。まだ数えていない分も入れる（この端末を、いちばん後ろに。多すぎる時は前から消す） */
    function marks() {
      const v = Object.assign({}, me.vv); if (!me.act) return v;
      const n = (v[DEV] || 0) + 1; delete v[DEV]; v[DEV] = n;
      const k = Object.keys(v); k.slice(0, Math.max(0, k.length - KEEP)).forEach((x) => delete v[x]); return v;
    }
    /** 頼みは1つずつ（前の返事を見てから、次を出す） */
    const run = (f) => { const p = line.then(f); line = p.catch(() => {}); return p; };

    /** サーバーの返事を見て、どちらの続きにするかを決める。brief … 遊んだのは、聞いている間だけ */
    function settle(r, brief) {
      user = r.user || null; base = r.at || 0;
      if (!user) { to(me ? 'lost' : 'off'); return 'off'; }
      const theirs = r.data ? o.read(r.data) : null, linked = !!me && me.u === user.id;
      if (r.data && !theirs) { user = null; base = 0; fail(); return 'far'; }      // 読めない記録（新しい版の画面が書いた物など）を、古い画面が上書きしない。開き直せば読める
      const choose = () => { other = { save: theirs, vv: r.vv || {} }; to('ask'); o.ask(theirs, me ? me.n : ''); return 'ask'; };
      if (me && !linked && !o.fresh()) {                      // この端末の記録は、別の人の物
        if (!theirs || (me.act && !brief) || (me.vv[DEV] || 0) > Math.max(me.ok, me.out)) return choose();
        o.take(theirs, 'other'); bind(r.vv); to('on'); return 'theirs';
      }
      if (!theirs && !linked && r.dev && o.fresh()) { const d = o.read(r.dev); if (d) o.take(d, 'dev'); }
      const j = judge({ theirs: !!theirs, linked, fresh: !linked && o.fresh(), dev: DEV, a: linked ? brief ? me.vv : marks() : {}, b: r.vv || {}, ok: linked ? me.ok : 0, ahead: !!theirs && o.ahead(theirs) });
      if (j === 'ask') return choose();
      if (j === 'theirs') { o.take(theirs, linked ? 'moved' : 'first'); bind(r.vv); }      // 先に記録、あとに印。間で閉じられても、もう一度くらべるだけで済む
      else if (!linked) bind({}, !o.fresh()); else if (me.n !== user.name) { me.n = user.name; save(); }
      to('on'); return j;
    }
    /** つながらない時：少しずつ間をあけて、また聞く。入ったことの無い端末は、しつこく聞かない */
    function fail() {
      if (st !== 'ask' && me) to('far');
      clearTimeout(timer); if (me || fails < 4) timer = later(again, Math.min(600000, 30000 * Math.pow(2, fails)));
      fails++; return false;
    }
    async function pull() {
      const t = now(), still = !!me && !me.act, seen = user && me && me.u === user.id ? base : 0; let r;      // seen：前に見た版。そのままなら、中身は送られてこない
      try { r = await o.api.get(seen); if (r.same && !(r.user && me && me.u === r.user.id && base === seen)) r = await o.api.get(0); } catch (e) { fail(); return 'far'; }
      fails = 0; if (r.same) { user = r.user; to('on'); return 'mine'; }
      return settle(r, still && now() - t < BRIEF);
    }
    /** 預ける。end … ページを閉じる時（返事を待てない） */
    async function send(end, n) {
      if (!user || other || !me || me.u !== user.id) return false;
      const t = o.pack(); if (!t) return true;                // まだ始めていない
      me.vv = marks(); me.act = 0; const mark = me.vv[DEV] || 0, whose = me; if (end && st === 'on') me.out = mark; save(); sent = now();
      let r; try { r = await o.api.put({ base, u: me.u, vv: me.vv }, t, end); } catch (e) { return fail(); }
      fails = 0;
      if (r.ok) { if (!r.user) { user = null; to('lost'); return false; } base = r.at; done = now(); if (me === whose && mark > me.ok) { me.ok = mark; save(); } to('on'); return true; }
      if (r.why !== 'old' && r.why !== 'who') return fail();
      return settle(r) === 'mine' && (n || 0) < 3 ? send(end, (n || 0) + 1) : st === 'on';
    }
    /** 聞いて、合わせるだけ。預けるのは、呼んだ方がする */
    const meet = () => run(() => (other ? 'ask' : pull()));
    const again = async () => { const j = await meet(); if (j === 'mine') await run(() => send()); return j; };

    load();
    return {
      judge, load,
      /** st：off 入っていない・wait 聞いている・on 入っている・far いまつながらない・lost ログインが切れた・ask 選んでもらっている。done：最後に預けた時刻 */
      state: () => ({ st, name: (user && user.name) || (me && me.n) || '', done }),
      linked: () => !!me, acted: () => !!(me && me.act), asking: () => !!other,
      /** 人が遊んだ（押した・買った・えらんだ）。放っておいて進んだ分では、呼ばない */
      touch() { if (me && !me.act) { me.act = 1; save(); } },
      /**
       * 開いた時・もどってきた時。返事は 'theirs'・'mine'・'ask'・'off'・'far'。
       * ここでは預けない（留守の間の分を進める前に書くと、その分が消える）。'mine' なら、ゲームが進めてから push() を呼ぶ。
       * 変わっていなければ軽いので、開いたままの画面から、ときどき聞いてよい（その時は push しない。2台が、交互に預けつづけてしまう）
       */
      open: meet,
      push: () => (user && !other ? run(() => send()) : Promise.resolve(false)),
      /** 閉じる時・裏に回る時。前の返事を待たずに、すぐ出す */
      end() { if (user && !other && (me.act || now() - sent > 1500)) send(true).catch(() => {}); },
      pick(w) {
        if (!other) return; const x = other; other = null;
        if (w === 'theirs') { if (x.save) o.take(x.save, 'pick'); else o.blank('pick'); bind(x.vv); to('on'); return; }
        const m = me && me.u === user.id; bind(join(m ? me.vv : {}, x.vv), 1, m ? me.ok : 0); to('on'); run(() => send());
      },
      /** make … アカウントを作る。断られたら { st, say, why } を投げる（say は、そのまま画面に出せる文） */
      async login(make, d) { await o.api.auth(make ? 'register' : 'login', d); return again(); },
      /** ログインが切れている時に、この端末の記録を、だれの物でもなくする（最初からやり直した時など。その人のアカウントの記録は、そのまま） */
      forget() { if (st === 'lost') { me = null; store.del(KEY); to('off'); } },
      /** 記録をアカウントに入れ終わってから出て、この端末の分を片づける（次の人の記録と、まざらないように） */
      logout: () => run(async () => {
        if (!(await send())) throw { st: 0 };
        await o.api.auth('logout'); user = null; me = null; base = 0; done = 0; st = 'off'; o.blank('out'); store.del(KEY); o.change();      // 記録、印の順に消す（間で閉じられても、前の人の記録が、持ち主なしで残らない）
      })
    };
  }
  return { create, judge, KEEP };
});
