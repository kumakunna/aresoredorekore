// tests/box-screens.js — 箱の中（指示80 束3：さがす・絞り込み・種類・行き来・共有）。表とさがし方そのものは tests/box-games.js
//
// jsdom の窓は 1024×768 なので、何もしなければ PC の形。スマホの形は、窓を 390×844 にして見る。
// 大きさ・はみ出しは tools/box-shot.js が本物の Chrome で測る。ここで見るのは、出る物・押した時の動き・出てはいけない物
'use strict';
const fs = require('fs'), path = require('path');
const { launch, activeScreen, sleep, waitFor, waitScreen, click, createRunner, assert, assertEqual, assertNoErrors } = require('./harness');
const BoxGames = require('../public/js/box-games.js');
const PUB = path.join(__dirname, '..', 'public'), HTML = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');

const S = '#scr-v2-home ';
const $ = (t, s) => t.doc.querySelector(S + s), $$ = (t, s) => Array.from(t.doc.querySelectorAll(S + s));
const 見える = (n) => !!n && !n.closest('[hidden]');
const 名前 = (t) => $$(t, '[data-box-list] [data-box-id]').filter(見える).map((n) => n.querySelector('[data-box-name]').textContent);
const 選んだ = (t) => $(t, '[data-box-id][aria-selected="true"]').getAttribute('data-box-id');
function 窓(t, w, h) { t.win.innerWidth = w; t.win.innerHeight = h; t.win.dispatchEvent(new t.win.Event('resize')); }
function 打つ(t, q) { const i = $(t, '[data-box-q]'); i.value = q; i.dispatchEvent(new t.win.Event('input', { bubbles: true })); }
function キー(t, key, o, at) { const e = new t.win.KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, o || {})); (at || t.doc.body).dispatchEvent(e); return e; }
async function 開く(o, w, h) {
  const t = await launch(Object.assign({ fakeSocket: true, atEntry: true }, o || {}));
  t.行き先 = []; t.win.__boxGo = (u) => t.行き先.push(u);
  if (w) 窓(t, w, h);
  return t;
}

(async () => {
  const r = createRunner('box-screens：箱の中（指示80 束3）');

  await r.test('1 PC の形：左に一覧・右に大きな画面。前の入口にあった物が全部ある', async () => {
    const t = await 開く();
    assert($(t, '[data-box-form="pc"]'), 'PC の形');
    assertEqual(名前(t).join(), 'みんなであれこれ,カミキリ,ガコン,ケタちがい', '一覧');
    assertEqual(選んだ(t), 'party', 'はじめに選んでいる物');
    ['make', 'join', 'one'].forEach((a) => assert(見える($(t, '[data-home-act="' + a + '"]')), a + ' が見える'));
    assert($(t, '[data-v2-act="gear"]') && $(t, '.v2-contact'), '⚙とお問い合わせ');
    assert(/ さんでログインしています/.test($(t, '[data-box-who]').textContent), '◯◯ さんでログインしています');
    assert(/みんなのスマホで遊ぶ（TVがあれば映せる）/.test($(t, '[data-home-act="make"]').textContent) && /コードかQR/.test($(t, '[data-home-act="join"]').textContent) && /スマホを回す/.test($(t, '[data-home-act="one"]').textContent), 'ボタンの説明の字も残っている');
    assertNoErrors(t.errors, 'PC の形'); t.win.close();
  });

  await r.test('2 スマホの形：みんなであれこれは大きい札。ほかは押したらすぐ始まり、右の印は共有', async () => {
    const t = await 開く({}, 390, 844);
    assert($(t, '[data-box-form="sp"]') && !$(t, '[data-box-form="pc"]'), 'スマホの形');
    assertEqual(名前(t).join(), 'みんなであれこれ,カミキリ,ガコン,ケタちがい', '一覧');
    const p = $(t, '[data-box-id="party"]');
    assertEqual(Array.from(p.querySelectorAll('[data-home-act]')).map((b) => b.dataset.homeAct).join(), 'make,join,one', '大きい札の中の3つ');
    assert($(t, '[data-v2-act="gear"]') && $(t, '.v2-contact') && /ログインしています/.test($(t, '[data-box-who]').textContent), '⚙・お問い合わせ・ログイン中');
    click(t.doc, $(t, '[data-box-id="gakon"] [data-box-play]'));
    assertEqual(t.行き先.join(), '/gakon/', '押したら、すぐ始まる'); assertEqual(t.win.location.search, '?box=gakon', 'もどった時に、そのゲームの所へ着く');
    assert($(t, '[data-box-id="gakon"] [data-box-share]') && !p.querySelector('[data-box-share]'), '共有の印');
    assertNoErrors(t.errors, 'スマホの形'); t.win.close();
  });

  await r.test('3 もどる道（いる部屋・さっきの部屋）は、いちばん上に出る', async () => {
    for (const [w, h] of [[1024, 768], [390, 844]]) {
      const t = await 開く({ rtSeed: "window.__rtFake.replies={'room:peek':function(){return {ok:true,code:'ABC234',playerCount:3}}};",
        storage: { 'acac-last-room': '' } }, w, h);
      t.win.homeProbe && t.win.boxProbe.back({ back: 'ABC234' });
      const b = $(t, '[data-home-act="back"]'); assert(見える(b) && /ABC234/.test(b.textContent), w + '：いる部屋にもどる');
      assert(b.compareDocumentPosition($(t, '[data-home-act="make"]')) & 4, w + '：部屋をつくる より上');
      if (w < 1000) assert(b.compareDocumentPosition($(t, '[data-box-q]')) & 4, 'スマホは検索より上');
      t.win.boxProbe.back({ ret: 'さっきの部屋にもどる' }); assert(見える($(t, '[data-home-act="return"]')) && !$(t, '[data-home-act="back"]'), w + '：さっきの部屋にもどる');
      t.win.close();
    }
  });

  await r.test('4 種類と絞り込み：入っている種類だけが出て、本数が合う。もとにもどせる', async () => {
    const t = await 開く({}, 390, 844);
    const 種類 = $$(t, '[data-box-strip] [data-box-cat]').map((b) => b.dataset.boxCat);
    assertEqual(種類.join(), 'all,party,action,idle,score', '入っている種類だけ');
    click(t.doc, $(t, '[data-box-cat="idle"]')); assertEqual(名前(t).join(), 'ガコン', '放置・育成');
    assertEqual($(t, '[data-box-cat="idle"]').getAttribute('aria-selected'), 'true', '選んだ種類が分かる');
    assert($(t, '[data-home-act="make"]'), '部屋をつくる は、一覧から外れていても画面の中にある');
    click(t.doc, $(t, '[data-v2-open="#v2BoxF"]')); const sh = $(t, '[data-v2-id="v2BoxF"]'); assert(sh.classList.contains('is-open'), '枠が開く');
    assertEqual(sh.querySelector('[data-box-n]').textContent, '1本を見る', '本数');
    click(t.doc, sh.querySelector('[data-box-set="cat"][data-v="all"]')); click(t.doc, sh.querySelector('[data-box-set="who"][data-v="friend"]'));
    assertEqual(sh.querySelector('[data-box-n]').textContent, '2本を見る', '友だちと'); assertEqual(名前(t).join(), 'みんなであれこれ,カミキリ', '友だちと');
    assertEqual(sh.querySelector('[data-box-set="who"][data-v="friend"]').getAttribute('aria-pressed'), 'true', '押した物が分かる'); assert($(t, '[data-v2-open="#v2BoxF"]').classList.contains('is-on'), '絞り込んでいる印');
    click(t.doc, sh.querySelector('[data-box-set="sort"][data-v="name"]')); assertEqual($$(t, '[data-box-list] .v2-bx-lab').map((x) => x.textContent).join(), '名前順', '名前順は見出しが1つ');
    click(t.doc, sh.querySelector('[data-box-act="reset"]')); assertEqual(名前(t).length, 4, 'もとにもどす'); assertEqual(sh.querySelector('[data-box-n]').textContent, '4本を見る', '本数ももどる');
    click(t.doc, sh.querySelector('[data-box-n]')); assert(!sh.classList.contains('is-open'), '「◯本を見る」で閉じる'); assert(!$(t, '[data-v2-open="#v2BoxF"]').classList.contains('is-on'), '印も消える');
    assertNoErrors(t.errors, '絞り込み'); t.win.close();
  });

  await r.test('5 名前でさがす：打っている箱は描き直さない。みんなであれこれの中のゲームも出る', async () => {
    const t = await 開く({}, 390, 844), i = $(t, '[data-box-q]'); i.focus();
    打つ(t, 'ば'); 打つ(t, 'ばくだん');
    assert($(t, '[data-box-q]') === i && t.doc.activeElement === i, '打つ箱は同じ物のまま'); assertEqual(名前(t).join(), '爆弾解除', 'ばくだん');
    assert(/みんなであれこれの中/.test($(t, '[data-box-id="in-bakudan"]').textContent), 'どこのゲームか'); assert(!$(t, '[data-box-id="in-bakudan"] [data-box-share]'), '中のゲームに共有は無い');
    [['ジンロウ', '人狼ゲーム'], ['ﾛｹｯﾄ', 'そろえて発射'], ['説明', 'あれそれどれこれ'], ['じはんき', 'ガコン'], ['多数決', 'みんなと同じ'], ['じかん', 'ぴったり10秒']].forEach(([q, w]) => { 打つ(t, q); assert(名前(t).indexOf(w) !== -1, '「' + q + '」で「' + w + '」'); });
    打つ(t, 'ぬぬぬ<b>'); const n = $(t, '[data-box-none]'); assert(n && n.textContent.indexOf('「ぬぬぬ<b>」は見つかりません') !== -1 && !n.querySelector('b'), '見つからない時（打った字はそのまま字で）');
    click(t.doc, n.querySelector('[data-box-act="all"]')); assertEqual(名前(t).length, 4, 'ぜんぶ出す'); assertEqual($(t, '[data-box-q]').value, '', '字も消える');
    打つ(t, 'がこん'); assert(見える($(t, '[data-box-act="clear"]')), '✕'); click(t.doc, $(t, '[data-box-act="clear"]')); assertEqual(名前(t).length, 4, '✕で消える'); assert(!見える($(t, '[data-box-act="clear"]')), '✕も消える');
    assertNoErrors(t.errors, 'さがす'); t.win.close();
  });

  await r.test('6 みんなであれこれの中のゲームを押すと、そのゲームのページが開く（ログインなし・スマホと PC）', async () => {
    const t = await 開く({ loggedOut: true }, 390, 844); 打つ(t, 'ばくだん'); click(t.doc, $(t, '[data-box-id="in-bakudan"] [data-box-play]'));
    await waitScreen(t.win, t.doc, 'scr-v2-pick', 3000); assert(t.doc.querySelector('#scr-v2-pick [data-home-ov]').classList.contains('is-open'), 'ページが開いている');
    assert(/爆弾解除/.test(t.doc.querySelector('#scr-v2-pick .v2-page.is-cur').textContent), '爆弾解除のページ');
    click(t.doc, t.doc.querySelector('#scr-v2-pick [data-home-act="pick-back"]')); click(t.doc, t.doc.querySelector('#scr-v2-pick [data-home-act="pick-exit"]')); await waitScreen(t.win, t.doc, 'scr-v2-home', 3000);
    assertEqual(名前(t).join(), '爆弾解除', 'もどっても、さがした所のまま'); t.win.close();
    const p = await 開く(); 打つ(p, 'ロケット'); assertEqual(選んだ(p), 'in-soroe', 'PC は、残った物を選ぶ'); click(p.doc, $(p, '[data-box-det] [data-box-play="in-soroe"]'));
    await waitScreen(p.win, p.doc, 'scr-v2-pick', 3000); assert(/そろえて発射/.test(p.doc.querySelector('#scr-v2-pick .v2-page.is-cur').textContent), 'そろえて発射のページ'); assertNoErrors(p.errors, 'PC'); p.win.close();
  });

  await r.test('7 PC：札を押すと選ぶ。選んだ物は右の大きな画面に出て、「あそぶ」で始まる', async () => {
    const t = await 開く(); click(t.doc, $(t, '[data-box-id="ketachigai"]')); assertEqual(選んだ(t), 'ketachigai', '選ぶ'); assertEqual(t.行き先.length, 0, '選んだだけでは始まらない');
    const d = $(t, '[data-box-det]').textContent; ['ケタちがい', '新聞の数字を切り抜いて、長い数にする', '1人', '45秒〜', 'おためし'].forEach((x) => assert(d.indexOf(x) !== -1, '右の画面に「' + x + '」'));
    click(t.doc, $(t, '[data-box-det] [data-box-play]')); assertEqual(t.行き先.join(), '/ketachigai/', 'あそぶ'); assertEqual(t.win.location.search, '?box=ketachigai', 'もどる所');
    click(t.doc, $(t, '[data-box-det] [data-box-play]')); assertEqual(t.行き先.length, 1, '続けて押しても1回'); assertNoErrors(t.errors, 'PC で選ぶ'); t.win.close();
  });

  await r.test('8 PC のキー：↑↓ えらぶ・←→ 種類・/ 検索・Enter 決める・Esc 消す', async () => {
    const t = await 開く(); キー(t, 'ArrowDown'); assertEqual(選んだ(t), 'kamikiri', '↓'); キー(t, 'ArrowUp'); キー(t, 'ArrowUp'); assertEqual(選んだ(t), 'ketachigai', '↑ は回る');
    キー(t, 'ArrowRight'); キー(t, 'ArrowRight'); assertEqual(名前(t).join(), 'カミキリ', '→ で種類'); assertEqual(選んだ(t), 'kamikiri', '残った物を選ぶ'); キー(t, 'ArrowLeft'); キー(t, 'ArrowLeft'); assertEqual(名前(t).length, 4, '← でもどる');
    const e = キー(t, '/'), i = $(t, '[data-box-q]'); assert(e.defaultPrevented && t.doc.activeElement === i, '/ で検索へ（/ の字は入らない）'); 打つ(t, 'がこん');
    キー(t, 'Enter', { isComposing: true }, i); assertEqual(t.行き先.length, 0, '日本語を打っている途中の Enter では、始まらない');
    キー(t, 'Escape', {}, i); assertEqual(i.value + 名前(t).length, '4', 'Esc で検索を消す'); 打つ(t, 'がこん'); キー(t, 'Enter', {}, i); assertEqual(t.行き先.join(), '/gakon/', 'Enter で決める'); assertNoErrors(t.errors, 'キー'); t.win.close();
  });

  await r.test('9 PC のキー：重なりが開いている間・ほかの画面・スマホの形では、うしろを動かさない', async () => {
    const t = await 開く(); click(t.doc, $(t, '[data-v2-open="#v2BoxF"]')); キー(t, 'ArrowDown'); assertEqual(選んだ(t), 'party', '枠が開いている間は動かない');
    打つ(t, 'がこん'); キー(t, 'Escape'); assert(!$(t, '[data-v2-id="v2BoxF"]').classList.contains('is-open'), 'Esc は、まず枠を閉じる'); assertEqual($(t, '[data-box-q]').value, 'がこん', '検索は残る');
    打つ(t, ''); click(t.doc, $(t, '[data-v2-act="gear"]')); await sleep(t.win, 60); キー(t, 'ArrowDown'); assert(選んだ(t) !== 'ketachigai' && t.行き先.length === 0, '⚙ の間も動かない'); const s0 = 選んだ(t); キー(t, 'ArrowDown'); assertEqual(選んだ(t), s0, '⚙ の間も動かない');
    キー(t, 'Escape'); click(t.doc, $(t, '[data-home-act="join"]') || t.doc.body); t.win.close();
    const p = await 開く({}, 390, 844); キー(p, 'Enter'); キー(p, 'ArrowDown'); assertEqual(p.行き先.length, 0, 'スマホの形では、キーで始まらない'); p.win.close();
  });

  await r.test('10 窓の大きさで形が入れかわっても、選んでいる物・打った字・絞り込みは残る', async () => {
    const t = await 開く(); 打つ(t, 'け'); click(t.doc, $(t, '[data-box-set="sort"][data-v="name"]')); $(t, '[data-box-q]').focus(); const a = 名前(t).join(), s = 選んだ(t);
    窓(t, 700, 800); assert($(t, '[data-box-form="sp"]'), 'スマホの形へ'); assertEqual($(t, '[data-box-q]').value, 'け', '打った字'); assertEqual(名前(t).join(), a, '一覧'); assert(t.doc.activeElement === $(t, '[data-box-q]'), '打っている途中のまま');
    窓(t, 1440, 810); assert($(t, '[data-box-form="pc"]'), 'PC の形へ'); assertEqual(選んだ(t) + 名前(t).join(), s + a, '選んでいる物'); assertEqual($(t, '[data-box-set="sort"][data-v="name"]').getAttribute('aria-pressed'), 'true', '絞り込み');
    // 横長のタブレットで打っている時：キーボードが出て低くなっただけでは、形を変えない
    窓(t, 1440, 420); assert($(t, '[data-box-form="pc"]'), 'キーボードで低くなっただけ'); $(t, '[data-box-q]').blur(); 窓(t, 1440, 421); assert($(t, '[data-box-form="sp"]'), '低い窓はスマホの形'); assertNoErrors(t.errors, '入れかわり'); t.win.close();
  });

  await r.test('11 /?box=<id> で開いた時：ロゴを出さず、そのゲームを選んだ形で出す', async () => {
    const t = await 開く({ url: 'http://localhost/?box=gakon', fx: true }); assertEqual(activeScreen(t.doc), 'scr-v2-home', '箱の中'); assertEqual(選んだ(t), 'gakon', '選んでいる'); assertEqual(t.win.localStorage.getItem('acac-logo-day'), null, 'ロゴは出していない'); t.win.close();
    const x = await 開く({ url: 'http://localhost/?box=zzz' }); assertEqual(選んだ(x), 'party', '知らない名前なら、ふつうの形'); x.win.close();
    const 決まり = HTML.match(/\/\[\?&\]\(fes\|room\|tv[a-z|]*\)=\//g) || []; assertEqual(決まり.length, 2, 'ロゴを出さない決まりは2か所'); 決まり.forEach((s) => assert(/\bbox\b/.test(s) && /\blogin\b/.test(s), '両方に box と login：' + s));
    assert(!/\['kamikiri'\]\.indexOf/.test(HTML), '/?login= の行き先は、箱の表から引く');
  });

  await r.test('12 ブラウザの「もどる」で前の画面が生き返った時：また押せて、画面いっぱいの幕が残っていない', async () => {
    const t = await 開く({}, 390, 844), go = () => click(t.doc, $(t, '[data-box-id="gakon"] [data-box-play]')); go(); go(); assertEqual(t.行き先.length, 1, '行く間は1回');
    const e = new t.win.Event('pageshow'); Object.defineProperty(e, 'persisted', { value: true }); t.win.dispatchEvent(e); await sleep(t.win, 60);
    assertEqual(activeScreen(t.doc), 'scr-v2-home', '箱の中のまま'); assertEqual(t.doc.querySelectorAll('[data-box-veil]').length, 0, '幕が残っていない'); go(); assertEqual(t.行き先.length, 2, 'また押せる'); assertNoErrors(t.errors, 'もどる'); t.win.close();
  });

  await r.test('13 共有：スマホは共有の画面、PC はリンクを写して知らせる。送るのは /<id>/', async () => {
    const t = await 開く({}, 390, 844), 出した = []; t.win.navigator.share = (o) => { 出した.push(o); return Promise.resolve(); }; click(t.doc, $(t, '[data-box-id="gakon"] [data-box-share]')); assertEqual(出した[0].url, 'http://localhost/gakon/', 'スマホ'); assertEqual(t.行き先.length, 0, '始まらない'); t.win.close();
    const p = await 開く(), 写した = [], PCの枠 = []; p.win.navigator.share = (o) => { PCの枠.push(o); return Promise.resolve(); };   // PC の Chrome・Edge にも共有の枠はある。それは出さない
    Object.defineProperty(p.win.navigator, 'clipboard', { value: { writeText: (s) => { 写した.push(s); return Promise.resolve(); } } }); click(p.doc, $(p, '[data-box-id="kamikiri"]')); click(p.doc, $(p, '[data-box-det] [data-box-share]')); await sleep(p.win, 60);
    assertEqual(PCの枠.length, 0, 'PC では共有の枠を出さない'); assertEqual(写した.join(), 'http://localhost/kamikiri/', 'PC'); assertEqual(p.doc.getElementById('foulToast').textContent, 'リンクを写しました', '知らせ'); p.win.close();
  });

  await r.test('14 部屋に入る：数字4けたの時だけ、カミキリの部屋へ。続けて打てば今までどおり', async () => {
    const t = await 開く(); click(t.doc, $(t, '[data-home-act="join"]')); await waitScreen(t.win, t.doc, 'scr-v2-join', 3000);
    const i = t.doc.querySelector('#scr-v2-join [data-home-code]'), b = () => t.doc.querySelector('#scr-v2-join [data-home-left]'), w = (v) => { i.value = v; i.dispatchEvent(new t.win.Event('input', { bubbles: true })); };
    w('12A4'); assert(b().disabled && b().textContent === 'あと2文字', '4文字でも、数字だけでなければ今までどおり（' + b().textContent + '）'); w('1234'); assert(!b().disabled && b().textContent === 'カミキリの部屋に入る', '数字4けた（' + b().textContent + '）');
    w('12345'); assert(b().disabled && b().textContent === 'あと1文字', '続けて打つ'); w('123456'); assert(!b().disabled && b().textContent === '入る', '6文字'); w('0427'); click(t.doc, b()); assertEqual(t.行き先.join(), '/kamikiri/?r=0427', '行き先'); assertNoErrors(t.errors, '部屋に入る'); t.win.close();
  });

  await r.test('15 表の約束：出しているゲームに読みと写真がある。画面の側に、箱のゲームの名前をじかに書かない', async () => {
    const t = await 開く(); const ins = t.win.boxProbe.inner(); assert(ins.length >= 6, '中のゲーム'); ins.forEach((g) => { assert(/^[ぁ-んー]+$/.test(g.yomi || ''), '「' + g.name + '」の読み'); assert(fs.existsSync(path.join(PUB, 'img', 'box', g.world + '.jpg')), '「' + g.name + '」の写真'); });
    BoxGames.GAMES.forEach((g) => assert(fs.existsSync(path.join(PUB, 'img', 'box', g.id + '.jpg')), '「' + g.name + '」の写真')); t.win.close();
    const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), js = code(fs.readFileSync(path.join(PUB, 'js', 'v2-box.js'), 'utf8')); BoxGames.GAMES.concat([BoxGames.PARTY]).forEach((g) => { assert(js.indexOf(g.name) === -1, 'v2-box.js に「' + g.name + '」'); assert(code(fs.readFileSync(path.join(PUB, 'js', 'ui-text.js'), 'utf8')).split('BOX = {')[1].split('\n  };')[0].indexOf(g.name) === -1, 'ui-text.js の BOX に「' + g.name + '」'); });
    assert(!/\b(alert|confirm|prompt)\(/.test(js), 'ブラウザの枠を使わない'); assert(!/rel="manifest"|serviceWorker/.test(HTML), '本体に manifest と service worker を置かない');
  });
  r.finish();
})();
