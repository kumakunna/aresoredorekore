// tests/box-first.js — 箱（あつまれ）の設定と、はじめての人の案内（v3.05・2027-01-02 くまくんの頼み）
//
// くまくんの言葉：「あつまれあれこれは、あつまれあれこれの設定がメインで」「みんなであれこれの設定は、みんなであれこれからしかひらけないようにする」
//               「初めての人へはヒントをだして…一回だけでもいい」「パッチノートは強制でださない」
// 大きさ・はみ出し・重なりは、本物の Chrome で見る（tools/box-shot.js）。ここで見るのは、出る物・出てはいけない物・つぎへ進むこと
'use strict';
const fs = require('fs'), path = require('path');
const { launch, sleep, click, el, waitScreen, waitFor, makeRoomV2, createRunner, assert, assertEqual, assertNoErrors } = require('./harness'), RT = require('../realtime.js');
const BoxGames = require('../public/js/box-games.js'), UiText = require('../public/js/ui-text.js');
const PUB = path.join(__dirname, '..', 'public'), HTML = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), KIT = fs.readFileSync(path.join(PUB, 'js/box-kit.js'), 'utf8');

const S = '#scr-v2-home ', $ = (t, s) => t.doc.querySelector(S + s);
function 窓(t, w, h) { t.win.innerWidth = w; t.win.innerHeight = h; t.win.dispatchEvent(new t.win.Event('resize')); }
async function 開く(o, w, h) { const t = await launch(Object.assign({ fakeSocket: true, atEntry: true }, o || {})); t.行き先 = []; t.win.__boxGo = (u) => t.行き先.push(u); if (w) 窓(t, w, h); return t; }
/** いま開いている設定：[題, ページ, 行の名前…] */
function 設定(t) {
  const o = el(t.doc, 'settingsOverlay'); if (!o.classList.contains('show')) return null;
  const p = Array.from(o.querySelectorAll('.set-page')).find((x) => x.style.display === 'block');
  return { 題: el(t.doc, 'setTitle').textContent, 頁: p.dataset.page, 行: Array.from(p.querySelectorAll('.set-row')).map((b) => b.querySelector('.sr-text').childNodes[0].textContent) };
}
/** 本物の部屋の箱に n 人を入れた知らせ（m1 が進行役。作り方は tests/home-screens.js の 部屋() と同じ） */
function 部屋(n) {
  const store = new RT.RoomStore(), room = store.create({ ownerUserId: 1, ownerUsername: 'kuma' }); room.code = 'ABC234'; room.hostMemberId = 'm1';
  for (let i = 1; i <= n; i++) room.members.set('m' + i, { id: 'm' + i, name: 'ひと' + i, role: RT.ROLE_PLAYER, socketId: null, connected: true, joinedAt: Date.now() - 60000 + i, lastSeen: Date.now(), readyGame: null, userId: null, look: { icon: '🙂', title: '' } });
  return JSON.parse(JSON.stringify(RT.publicSnapshot(room)));
}
const 札 = (t) => Array.from(t.doc.querySelectorAll(S + '[data-box-tip]')).map((e) => e.closest('[data-box-id]').getAttribute('data-box-id') + ':' + e.textContent).join();

(async () => {
  const r = createRunner('box-first：箱の設定と、はじめての人の案内（v3.05）');

  await r.test('1 箱の ⚙ は「あつまれの設定」：どのゲームにも関わる物だけ。みんなであれこれの物は出さない', async () => {
    for (const [w, h] of [[1024, 768], [390, 844]]) {
      const t = await 開く({}, w, h); click(t.doc, $(t, '[data-v2-act="gear"]')); await sleep(t.win, 60); const s = 設定(t);
      assertEqual(s.題 + '/' + s.頁, 'あつまれの設定/box', w + '：題'); assertEqual(s.行.join(), '光と揺れ,字の大きさ,お知らせ', w + '：行（アプリにする は、ブラウザができると言った時だけ）'); assertEqual(el(t.doc, 'setBackBtn').style.display, 'none', 'ここが先頭');
      assertEqual(el(t.doc, 'setBoxNote').textContent, UiText.SET.箱のほか, 'ほかの設定のありか'); assert(el(t.doc, 'setVersion').textContent && el(t.doc, 'setContact').textContent, '版と、お問い合わせ'); assertNoErrors(t.errors, '箱の設定'); t.win.close();
    }
  });

  await r.test('2 みんなであれこれの設定は、みんなであれこれの中から：ゲームをえらぶの ⚙ で開く（スマホ・PC）', async () => {
    for (const [w, h] of [[1024, 768], [390, 844]]) {
      const t = await 開く({}, w, h); click(t.doc, $(t, '[data-home-act="one"]')); await waitScreen(t.win, t.doc, 'scr-v2-pick', 8000); await sleep(t.win, 60); const g = t.doc.querySelector('#scr-v2-pick [data-v2-act="gear"]'); assert(g, w + '：⚙ がある'); click(t.doc, g); await sleep(t.win, 60); const s = 設定(t);
      assertEqual(s.題 + '/' + s.頁, 'みんなであれこれの設定/app', w + '：題'); ['音量', '見た目と演出', '安全に関する設定', 'アイコン・二つ名', '危険な操作'].forEach((x) => assert(s.行.includes(x), x + ' がある')); assert(!s.行.includes('アプリにする') && !s.行.includes('お知らせ'), '箱の物は出さない'); assertNoErrors(t.errors, 'みんなであれこれの設定'); t.win.close();
    }
    assertEqual((HTML.match(/openSettings\('box'\)|\? 'box' : ''\)/g) || []).length, 1, '箱の設定を開く所は1か所だけ（箱の画面の ⚙）');
  });

  await r.test('3 部屋が残っていても、箱の ⚙ は箱の設定だけ（部屋の物は、部屋の中の ⚙ に）', async () => {
    const t = await 開く({}, 390, 844); t.win.boxProbe.back({ back: 'ABC234' }); click(t.doc, $(t, '[data-v2-act="gear"]')); await sleep(t.win, 60); assertEqual(設定(t).頁, 'box', 'ページ'); assert(!/部屋/.test(設定(t).行.join()), '部屋の行は無い'); t.win.close();
    assert(/if\(setOpenedFrom === 'box'\) return 'box';\s*\n[^\n]*\n[^\n]*\n\s*if\(inRoomNow\(\)/.test(HTML), '部屋にいるかより先に見る');
  });

  await r.test('4 光と揺れ：振動は出さない（ほかのゲームは自分のボタンを持っている）。字の大きさは文字サイズだけ。注意の1文', async () => {
    const t = await 開く({}, 390, 844); click(t.doc, $(t, '[data-v2-act="gear"]')); await sleep(t.win, 60); click(t.doc, t.doc.querySelector('#setBoxMenu [data-setpage="safety"]')); await sleep(t.win, 30);
    assertEqual(el(t.doc, 'setTitle').textContent, '光と揺れ', '題は、行と同じ言葉'); assertEqual(el(t.doc, 'setSafetyBox').textContent, UiText.SET.箱の光の注意, 'どのゲームにも効くことを書く'); assert(el(t.doc, 'settingsOverlay').classList.contains('is-box'), '印');
    assert(/\.is-box \.set-page\[data-page="safety"\] > \.js-set-vibe\{display:none;\}/.test(HTML) && /\.is-box \.set-page\[data-page="display"\] > \.card:not\(\.js-set-font\)\{display:none;\}/.test(HTML), '隠す決まり');
    click(t.doc, 'setFlashToggle'); assertEqual(JSON.parse(t.win.localStorage.getItem('acac-app-prefs')).fxFlash, false, '切ったことが残る'); click(t.doc, 'setBackBtn'); await sleep(t.win, 30); assertEqual(設定(t).頁, 'box', 'もどる'); click(t.doc, el(t.doc, 'settingsOverlay').querySelector('.close-x')); await sleep(t.win, 30);
    // みんなであれこれの方では、今までどおり（振動も、ほかの見た目も）
    click(t.doc, $(t, '[data-home-act="one"]')); await waitScreen(t.win, t.doc, 'scr-v2-pick', 8000); await sleep(t.win, 60); click(t.doc, t.doc.querySelector('#scr-v2-pick [data-v2-act="gear"]')); await sleep(t.win, 60); assert(!el(t.doc, 'settingsOverlay').classList.contains('is-box'), '印が残らない'); click(t.doc, t.doc.querySelector('#setAppMenu [data-setpage="safety"]')); await sleep(t.win, 30); assertEqual(el(t.doc, 'setTitle').textContent + el(t.doc, 'setSafetyBox').textContent, '安全に関する設定', '題と注意'); t.win.close();
  });

  await r.test('5 お知らせは、勝手に開かない。見たい人が、はじめの画面か、あつまれの設定から開く', async () => {
    const t = await 開く({ move: true }, 390, 844), sheet = () => $(t, '[data-v2-id="v2BoxN"]').classList.contains('is-open'); assert($(t, '[data-box-title]') && !sheet(), 'はじめの画面：開いていない');
    click(t.doc, $(t, '[data-box-title] [data-v2-act="gear"]')); await sleep(t.win, 60); click(t.doc, t.doc.querySelector('#setBoxMenu [data-setact="news"]')); await sleep(t.win, 60); assert(sheet() && !el(t.doc, 'settingsOverlay').classList.contains('show'), '設定を閉じて、お知らせが開く'); t.win.close();
    const q = await 開く({}, 390, 844); assert(!$(q, '[data-v2-id="v2BoxN"]').classList.contains('is-open'), '箱の中：開いていない'); click(q.doc, $(q, '[data-v2-act="gear"]')); await sleep(q.win, 60); click(q.doc, q.doc.querySelector('#setBoxMenu [data-setact="news"]')); await sleep(q.win, 60); assert($(q, '[data-v2-id="v2BoxN"]').classList.contains('is-open'), '箱の中からも開く'); assertNoErrors(q.errors, 'お知らせ'); q.win.close();
  });

  await r.test('6 はじめての人の案内：いつも1つだけ。1本遊ぶと、つぎの1つ。もう1本で、もう出ない', async () => {
    const 一本 = BoxGames.GAMES.filter((g) => g.first); assertEqual(一本.length, 1, 'おすすめは1本だけ（box-games.js の first）'); assert(一本[0].who !== 'friend', '1人でも始められる物');
    for (const [w, h] of [[1024, 768], [390, 844]]) {
      const 遊ぶ = async (t, id) => { if (w > 1000) { click(t.doc, $(t, '[data-box-list] [data-box-id="' + id + '"]')); await sleep(t.win, 20); click(t.doc, $(t, '[data-box-det] [data-box-play="' + id + '"]')); } else click(t.doc, $(t, '[data-box-play="' + id + '"]')); await sleep(t.win, 20); return t.win.localStorage.getItem('acac-box-first'); };
      let t = await 開く({ storage: { 'acac-box-first': '0' } }, w, h); assertEqual(札(t), 一本[0].id + ':はじめての人は、これ', w + '：はじめて'); assertEqual(await 遊ぶ(t, 一本[0].id), '1', '1本遊んだ'); t.win.close();
      t = await 開く({ storage: { 'acac-box-first': '1' } }, w, h); assertEqual(札(t), 'party:友だちと遊ぶなら、これ', w + '：もどって来た'); assertEqual(await 遊ぶ(t, 'gakon'), '2', 'もう1本'); t.win.close();
      t = await 開く({ storage: { 'acac-box-first': '2' } }, w, h); assertEqual(札(t), '', w + '：もう出ない'); t.win.close();
    }
  });

  await r.test('7 前から来ている人には、案内を出さない。みんなであれこれに入った人にも、もう出さない', async () => {
    const t = await 開く({ storage: { 'acac-safety-seen': '1' } }, 390, 844); assertEqual(札(t) + t.win.localStorage.getItem('acac-box-first'), 'null', '印が無い（光と揺れの確認が、もう済んでいる端末）'); click(t.doc, $(t, '[data-home-act="one"]')); await sleep(t.win, 60); assertEqual(t.win.localStorage.getItem('acac-box-first'), null, '印を作らない'); t.win.close();
    const q = await 開く({ storage: { 'acac-box-first': '0' } }, 390, 844); click(q.doc, $(q, '[data-home-act="one"]')); await sleep(q.win, 60); assertEqual(q.win.localStorage.getItem('acac-box-first'), '2', 'みんなであれこれに入った'); q.win.close();
    assert(/if\(newsNew && boxFirst\(\) === null\) boxFirst\('0'\);/.test(HTML), 'はじめての端末だけに付ける'); assert(/\.v2-bx-tip\{[^}]*pointer-events:none/.test(HTML), '札は、指を通す（遊びを止めない）');
  });

  await r.test('8 ゲームをえらぶ：はじめての人には、すすめる1本がいちばん上（1台・部屋で1本ずつ）。1本遊んだら、いつもの並び', async () => {
    const C = HTML.slice(HTML.indexOf('var CASSETTES = ['), HTML.indexOf('deal-soon-3')); ['one', 'room'].forEach((k) => assertEqual((C.match(new RegExp("ready:true, first:'" + k + "'", 'g')) || []).length, 1, k + '：すすめるのは1本'));
    const 一覧 = (t) => { const P = t.doc.getElementById('scr-v2-pick'); return { 札: Array.from(P.querySelectorAll('[data-box-tip]')).map((e) => e.closest('[data-home-id]').getAttribute('data-home-id') + ':' + e.textContent).join(), 並び: Array.from(P.querySelectorAll('[data-home-card]')).map((e) => e.getAttribute('data-home-id')) }; };
    for (const [w, h] of [[1024, 768], [390, 844]]) {
      const 一台 = async (storage) => { const t = await 開く({ storage }, w, h); click(t.doc, $(t, '[data-home-act="one"]')); await waitScreen(t.win, t.doc, 'scr-v2-pick', 8000); await sleep(t.win, 60); const v = 一覧(t); if (w > 900) v.右 = t.doc.querySelector('#scr-v2-pick [data-home-ov]').textContent; assertNoErrors(t.errors, w); t.win.close(); return v; };
      const いつも = await 一台({ 'acac-safety-seen': '1' }), 初 = await 一台({ 'acac-box-first': '0' }), 後 = await 一台({ 'acac-box-first': '2', 'acac-last-cassette': 'bakudan' });
      assertEqual(いつも.札 + 後.札, '', w + '：前から来ている人・1本遊んだ人には出ない'); assertEqual(後.並び.join(), いつも.並び.join(), w + '：並びも、いつもどおり');
      assertEqual(初.札, 'aresoredorekore:はじめての人は、これ', w + '：1台'); assertEqual(初.並び[0], 'aresoredorekore', w + '：いちばん上'); assertEqual(初.並び.slice().sort().join(), いつも.並び.slice().sort().join(), w + '：消える物・増える物は無い');
      if (w > 900) assert(/^.{0,6}あれそれどれこれ/.test(初.右.trim()), 'PC：右の画面も、最初からその1本（' + 初.右.trim().slice(0, 20) + '）');
      // 部屋：1人の間は並びだけ。2人になって遊べるようになったら、札が出る（並びは動かない）
      const t = await 開く({ storage: { 'acac-box-first': '0' } }, w, h); const 返事 = () => ({ ok: true, code: 'ABC234', memberId: 'm1', room: 部屋(1) }); t.win.__rtFake.replies = { 'room:create': 返事, 'room:join': 返事 }; await makeRoomV2(t.win, t.doc);   // room:join：つなぎ直しの時に、同じ人として入り直す
      click(t.doc, t.doc.querySelector('#scr-v2-room [data-home-act="room-pick"]')); await waitScreen(t.win, t.doc, 'scr-v2-pick', 8000);
      const 一人 = 一覧(t); assertEqual(一人.札 + '/' + 一人.並び[0], '/pittari', w + '：部屋に1人'); t.win.__rtFake.fire('room:update', 部屋(2)); await waitFor(t.win, () => 一覧(t).札, 8000, '2人目が来て、札が出る');
      const 二人 = 一覧(t); assertEqual(二人.札, 'pittari:はじめての人は、これ', w + '：部屋に2人'); assertEqual(二人.並び.join(), 一人.並び.join(), w + '：並びは動かない'); t.win.close();
    }
  });

  await r.test('9 箱の「光と揺れ」が、箱のゲームにも効く：切った人には「動きを減らす」と同じ返事', async () => {
    const 開いた = (prefs, real) => {      // box-kit.js を、小さい窓の代わりの中で読む
      const root = { classList: { add() {} } }, w = { matchMedia: (q) => ({ matches: /min-width/.test(q) ? true : /no-preference/.test(q) ? !real : !!real, media: q }), addEventListener() {} };
      const doc = { currentScript: { getAttribute: (k) => (k === 'data-game' ? 'gakon' : '') }, documentElement: root, createElement: () => ({}), head: { appendChild() {} }, addEventListener() {} };
      new Function('window', 'document', 'localStorage', 'matchMedia', KIT)(w, doc, { getItem: (k) => (k === 'acac-app-prefs' ? prefs : null) }, w.matchMedia); return [w.matchMedia('(prefers-reduced-motion: reduce)').matches, w.matchMedia('(prefers-reduced-motion:no-preference)').matches, w.matchMedia('(min-width:1px)').matches].join();
    };
    assertEqual(開いた(null), 'false,true,true', '何も決めていない'); assertEqual(開いた('{"fxFlash":true,"fxShake":true,"fxSpeed":"normal"}'), 'false,true,true', '全部あり'); ['{"fxFlash":false}', '{"fxShake":false}', '{"fxSpeed":"skip"}'].forEach((p) => assertEqual(開いた(p), 'true,false,true', p)); assertEqual(開いた('{'), 'false,true,true', 'こわれた記録でも止まらない'); assertEqual(開いた(null, true), 'true,false,true', 'スマホの「動きを減らす」は、そのまま');
    // どのゲームも、この返事を見ている。box-kit.js を読んでいないゲーム（カミキリ）は、自分で見る
    BoxGames.GAMES.forEach((g) => { const d = path.join(PUB, g.id), js = fs.existsSync(path.join(d, 'js')) ? fs.readdirSync(path.join(d, 'js')).map((f) => fs.readFileSync(path.join(d, 'js', f), 'utf8')).join('\n') : '', h = fs.readFileSync(path.join(d, 'index.html'), 'utf8') + js; assert(/matchMedia\(['"]\(prefers-reduced-motion: ?reduce\)['"]\)/.test(h), g.name + '：動きを減らす を見ていない'); assert(/box-kit\.js/.test(h) || /acac-app-prefs/.test(h), g.name + '：箱の光と揺れを見ていない'); });
  });

  r.finish();
})();
