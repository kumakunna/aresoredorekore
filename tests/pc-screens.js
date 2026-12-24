// tests/pc-screens.js — 箱の中のほかの画面の PC の形（指示80 束5）
//
// 見る物：①スマホの形にある物が、PC の形に1つも欠けていない（両方の形で描いて、押せる物・開く枠・名前を比べる）
//         ②ゲームをえらぶの、一覧・右の画面・さがす・絞り込み・キー ③TV と文化祭には当てない ④まわりの色

const H = require('./harness');
const { launch, sleep, waitScreen, click, createRunner, assert, assertEqual, assertNoErrors } = H;
const RT = require('../realtime.js');

/** 本物の部屋の箱に n 人（と TV 1台）を入れた知らせ。m1 が進行役 */
function 部屋(n, o) {
  o = o || {};
  const store = new RT.RoomStore();
  const room = store.create({ ownerUserId: 1, ownerUsername: 'kuma' });
  room.code = 'ABC234';
  const 名前 = ['ふう', 'ひろ', 'びび', 'ちか', 'でん', 'くまくん', 'えみ', 'あき', 'りん', 'けん', 'ゆい', 'そうた', 'まりこ', 'たかはし', 'こうへい', 'みさき'];
  const t0 = Date.now() - 60000;
  for (let i = 0; i < n; i++) {
    room.members.set('m' + (i + 1), { id: 'm' + (i + 1), name: 名前[i % 16], role: RT.ROLE_PLAYER, socketId: null, connected: true,
      joinedAt: t0 + i * 1000, lastSeen: Date.now(), readyGame: null, userId: null, look: { icon: '🙂', title: '' } });
  }
  if (o.tv !== false) room.members.set('tv', { id: 'tv', name: 'TV', role: RT.ROLE_BIGSCREEN, socketId: null, connected: true, joinedAt: t0, lastSeen: Date.now(), readyGame: null, userId: null, look: null });
  room.hostMemberId = 'm1';
  if (o.game) { room.state.game = o.game; room.state.data = { modeId: o.mode || o.game }; }
  return JSON.parse(JSON.stringify(RT.publicSnapshot(room)));
}
/** 部屋をつくった進行役（m1）か、入った人（memberId）として、待合まで進める */
async function 部屋に入る(t, snap, memberId) {
  const fake = t.win.__rtFake;
  fake.replies = {
    'room:create': () => ({ ok: true, code: snap.code, memberId: 'm1', room: snap }),
    'room:join': () => ({ ok: true, code: snap.code, memberId: memberId, room: snap }),
    'room:peek': () => ({ ok: true, code: snap.code, game: null, phase: 'lobby', playerCount: snap.playerCount, fes: false })
  };
  if (!memberId || memberId === 'm1') await H.makeRoomV2(t.win, t.doc);
  else await H.joinRoomV2(t.win, t.doc, snap.code, 'くまくん');
  return fake;
}
const 一覧の札 = (doc) => Array.from(doc.querySelectorAll('#scr-v2-pick [data-home-card]'));

const $ = (t, q) => t.doc.querySelector(q), $$ = (t, q) => Array.from(t.doc.querySelectorAll(q));
function 窓(t, w, h) { t.win.innerWidth = w; t.win.innerHeight = h; t.win.dispatchEvent(new t.win.Event('resize')); }
function 打つ(t, q) { const i = $(t, '#scr-v2-pick [data-box-q]'); i.focus(); i.value = q; i.dispatchEvent(new t.win.Event('input', { bubbles: true })); }
function キー(t, key, at) { const e = new t.win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); (at || t.doc.activeElement || t.doc.body).dispatchEvent(e); return e; }
const PCか = (t, id) => $(t, '#' + id).classList.contains('is-pc');
/** その画面にある、押せる物・開く枠・合図の全部（形のちがいで見え方が変わっても、あるか無いかは同じはず） */
function ある物(t, id) {
  const out = new Set();
  $$(t, '#' + id + ' *').forEach((n) => ['data-home-act', 'data-home-album', 'data-v2-act', 'data-v2-open', 'data-v2-id', 'data-v2-lp', 'data-home-heads', 'data-home-code', 'data-home-name', 'data-home-testing'].forEach((k) => {
    if (n.hasAttribute(k)) out.add(k + '=' + n.getAttribute(k));
  }));
  return out;
}
/** スマホの形 → PC の形で、欠けた物 */
function 欠けた物(t, id, よい) {
  窓(t, 390, 844); assert(!PCか(t, id), id + '：スマホの形'); const 前 = ある物(t, id), 名 = $$(t, '#' + id + ' .v2-mem-nm').map((n) => n.textContent);
  窓(t, 1440, 810); assert(PCか(t, id), id + '：PC の形'); const 後 = ある物(t, id), 名後 = $$(t, '#' + id + ' .v2-mem-nm').map((n) => n.textContent);
  assert(前.size > 0, id + '：比べる物がある'); assertEqual(名後.join(), 名.join(), id + '：入った人の名前');
  return [...前].filter((x) => !後.has(x) && !(よい || []).some((y) => x === y)).join('・');
}
const えらぶ = async (n, o) => { const t = await launch(Object.assign({ fakeSocket: true, atEntry: true }, o || {})); await 部屋に入る(t, 部屋(n)); click(t.doc, $(t, '#scr-v2-room [data-home-act="room-pick"]')); await waitScreen(t.win, t.doc, 'scr-v2-pick', 3000); return t; };
const 右 = (t) => $(t, '#scr-v2-pick [data-home-ov] .is-cur[data-home-page]'), 行 = (t) => $$(t, '#scr-v2-pick [data-home-card]').map((n) => n.getAttribute('data-home-id')), 選んだ = (t) => $(t, '#scr-v2-pick [data-home-card][aria-selected="true"]').getAttribute('data-home-id');

(async function main() {
  const r = createRunner('pc-screens：箱の中のほかの画面の PC の形（指示80 束5）');

  await r.test('1 部屋（進行役）：スマホの形にある物が、PC の形に全部ある（ゲーム無し・決まった後・1人・16人）', async () => {
    for (const [名, n, o] of [['ゲーム無し', 6, {}], ['決まった後', 6, { game: true }], ['1人', 1, {}], ['16人', 16, {}]]) {
      const t = await launch({ fakeSocket: true, atEntry: true }); await 部屋に入る(t, 部屋(n)); await waitScreen(t.win, t.doc, 'scr-v2-room', 3000);
      if (o.game) { t.win.V2Screens.home(require('../tools/v2-lab/home-scenes').view('home-e3-picked')); await sleep(t.win, 40); assert($(t, '#scr-v2-room [data-home-act="room-rules"]') && $(t, '#scr-v2-room [data-home-act="room-start"], #scr-v2-room .v2-btn[disabled]'), 名 + '：ルールを見る・はじめる'); }
      assertEqual(欠けた物(t, 'scr-v2-room'), '', 名 + '：欠けた物'); assert($(t, '#scr-v2-room [data-home-url]'), 名 + '：招待のリンクを写す'); assert($(t, '#scr-v2-room .v2-eqr svg'), 名 + '：QR が画面に出ている');
      assertNoErrors(t.errors, 名); t.win.close();
    }
  });

  await r.test('2 部屋（参加者）：同じ。着替える・自分の札・ほかの人', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true }); await 部屋に入る(t, 部屋(6), 'm6'); await waitScreen(t.win, t.doc, 'scr-v2-room', 3000);
    assertEqual(欠けた物(t, 'scr-v2-room'), '', '欠けた物'); assert(!$(t, '#scr-v2-room [data-home-act="room-pick"]'), 'ゲームをえらぶは無い'); assert(!$(t, '#scr-v2-room .v2-mem[data-v2-open]'), '参加者は、人の札を押しても何も開かない'); t.win.close();
  });

  await r.test('3 部屋（進行役・PC）：人の札は、押すだけでも開く。スマホは長押しだけ', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true }); await 部屋に入る(t, 部屋(4)); await waitScreen(t.win, t.doc, 'scr-v2-room', 3000);
    窓(t, 390, 844); assert(!$(t, '#scr-v2-room .v2-mem[data-v2-open]'), 'スマホは、押しただけでは開かない'); 窓(t, 1440, 810);
    const m = $(t, '#scr-v2-room .v2-mem[data-v2-open="#v2Mem-m2"]'); assert(m, '札'); assert(!$(t, '#scr-v2-room .v2-mem[data-v2-open="#v2Mem-m1"]'), '自分の札は開かない'); click(t.doc, m); await sleep(t.win, 30);
    assertEqual($(t, '[data-v2-id="v2Mem-m2"]').getAttribute('aria-hidden'), 'false', 'その人の枠が開く'); assertNoErrors(t.errors, '札'); t.win.close();
  });

  await r.test('4 ゲームをえらぶ：スマホの1本ずつのページにある物が、右の画面に全部ある（全部のゲーム・9人と1台）', async () => {
    for (const 部屋で of [true, false]) {
      const t = 部屋で ? await えらぶ(9) : await launch({ fakeSocket: true, atEntry: true });
      if (!部屋で) { t.win.goToScreen('scr-v2-pick'); await waitScreen(t.win, t.doc, 'scr-v2-pick', 3000); }
      t.win.shelfShowProbe.showAll(true);
      assertEqual(欠けた物(t, 'scr-v2-pick', ['data-home-act=pick-prev', 'data-home-act=pick-next', 'data-home-act=pick-back']), '', '欠けた物（送る・一覧へもどるは、PC では一覧がいつも出ているので要らない）');
      窓(t, 390, 844); const 字 = {};
      const ページ = $$(t, '#scr-v2-pick .v2-page'); const ids = 行(t); assertEqual(ページ.length, ids.length, 'ページの数');
      for (const [i, id] of ids.entries()) { click(t.doc, $(t, `#scr-v2-pick [data-home-id="${id}"]`)); await sleep(t.win, 5); const p = 右(t); 字[id] = { 名: p.querySelector('.v2-pname, h2, b, [data-v2-fit]').textContent, 決め: $(t, '#scr-v2-pick [data-home-cta]').textContent, ルール: Array.from(p.querySelectorAll('.v2-rule')).map((x) => x.textContent).join('／'), 人数: p.querySelector('.v2-smeta').textContent }; click(t.doc, $(t, '#scr-v2-pick [data-home-act="pick-back"]')); }
      窓(t, 1440, 810);
      for (const id of ids) { click(t.doc, $(t, `#scr-v2-pick [data-home-id="${id}"]`)); await sleep(t.win, 5); const p = 右(t), k = 字[id];
        assert(p.textContent.indexOf(k.名) !== -1, id + '：名前'); assertEqual($(t, '#scr-v2-pick [data-home-cta]').textContent, k.決め, id + '：決めるボタンと、遊べない理由'); assertEqual(Array.from(p.querySelectorAll('.v2-rule')).map((x) => x.textContent).join('／'), k.ルール, id + '：ルール3つ'); assertEqual(p.querySelectorAll('.v2-rule').length, 3, id + '：ルールは3つ'); assertEqual(p.querySelector('.v2-smeta').textContent, k.人数, id + '：人数・時間・台数');
        assert(p.querySelector('[data-home-act="pick-more"]') && p.querySelector('[data-home-act="pick-titles"]'), id + '：くわしく見る・達成状況'); assertEqual(選んだ(t), id, id + '：一覧の印'); }
      assertNoErrors(t.errors, 'えらぶ'); t.win.close();
    }
  });

  await r.test('5 さがす・種類・「いまの◯人で遊べる物」。打っている箱は描き直さない。人が入っても、しぼりと選んだゲームはそのまま', async () => {
    const t = await えらぶ(2), fake = t.win.__rtFake; const 全部 = 行(t).length;
    打つ(t, 'ロケット'); const q = $(t, '#scr-v2-pick [data-box-q]'); assertEqual(行(t).join(), 'soroe', 'さがす'); assertEqual(選んだ(t), 'soroe', '残った物を選ぶ'); assert(t.doc.activeElement === q, '打っている箱のまま');
    fake.fire('room:update', 部屋(9)); await sleep(t.win, 60); assert($(t, '#scr-v2-pick [data-box-q]') === q && q.value === 'ロケット', '人が入っても、箱と字はそのまま'); assertEqual(行(t).join(), 'soroe', 'しぼりもそのまま'); assert(/いま9人/.test($(t, '#scr-v2-pick .v2-pills').textContent), '人数は新しくなる');
    打つ(t, 'ぬぬぬ'); assert(/見つかりません/.test($(t, '#scr-v2-pick [data-home-list]').textContent), '見つからない時'); assert(右(t), '右の画面は残る'); キー(t, 'Enter', q); await sleep(t.win, 20); assertEqual(fake.emits.filter((x) => /pick|game|start/i.test(x.name)).length, 0, '見つからない時の Enter で決めない');
    click(t.doc, $(t, '#scr-v2-pick [data-box-act="all"]')); assertEqual(行(t).length, 全部, 'ぜんぶ出す'); fake.fire('room:update', 部屋(2)); await sleep(t.win, 60);
    const now = $(t, '#scr-v2-pick [data-box-set="who"][data-v="now"]'); assert(now && /2人/.test(now.textContent), 'いまの2人で遊べる物'); click(t.doc, now); await sleep(t.win, 20);
    assert(行(t).length > 0 && 行(t).length < 全部 && !$(t, '#scr-v2-pick .v2-bx-row.is-no'), '遊べない物が消える'); assert($(t, '#scr-v2-pick [data-v2-open="#v2BoxF"]').classList.contains('is-on'), 'しぼっている印'); assertNoErrors(t.errors, 'さがす'); t.win.close();
  });

  await r.test('6 キー：↑↓・←→・/・Esc。押し間ちがいで決まらない（札の二度押しでは決めない・遊べないゲームの Enter は何もしない）', async () => {
    const t = await えらぶ(9), fake = t.win.__rtFake, L = 行(t); assertEqual(選んだ(t), L[0], 'はじめ');
    キー(t, 'ArrowDown'); assertEqual(選んだ(t), L[1], '↓'); キー(t, 'ArrowUp'); キー(t, 'ArrowUp'); assertEqual(選んだ(t), L[L.length - 1], '↑で最後へ'); キー(t, 'ArrowRight'); assert(行(t).length < L.length, '→で種類'); キー(t, 'ArrowLeft'); assertEqual(行(t).length, L.length, '←でもどる');
    キー(t, '/'); assert(t.doc.activeElement === $(t, '#scr-v2-pick [data-box-q]'), '/'); キー(t, 'Escape'); assert(t.doc.activeElement !== $(t, '#scr-v2-pick [data-box-q]'), 'Esc で箱から出る');
    const n = fake.emits.length, b = $(t, `#scr-v2-pick [data-home-id="${L[1]}"]`); click(t.doc, b); click(t.doc, $(t, `#scr-v2-pick [data-home-id="${L[1]}"]`)); await sleep(t.win, 30); assertEqual(fake.emits.length, n, '二度押しでは、部屋に何も送らない');
    click(t.doc, $(t, '#scr-v2-pick [data-home-id="aresoredorekore"]')); キー(t, 'Enter', t.doc.body); await sleep(t.win, 30); assertEqual(fake.emits.length, n, '部屋で遊べないゲームの Enter');
    キー(t, 'Escape', t.doc.body); await waitScreen(t.win, t.doc, 'scr-v2-room', 3000); assertNoErrors(t.errors, 'キー'); t.win.close();
  });

  await r.test('7 途中で窓の大きさが変わっても、選んだゲーム・打った字・開いているページがつながる', async () => {
    const t = await えらぶ(9); 打つ(t, 'ばくだん'); t.doc.activeElement.blur(); 窓(t, 390, 844); assertEqual(行(t).join(), 'bakudan', 'しぼりのまま'); assertEqual($(t, '#scr-v2-pick [data-box-q]').value, 'ばくだん', '字のまま');
    click(t.doc, $(t, '#scr-v2-pick [data-home-id="bakudan"]')); await sleep(t.win, 20); assert($(t, '#scr-v2-pick [data-home-ov]').classList.contains('is-open'), 'スマホはページが開く'); 窓(t, 1440, 810); assertEqual(選んだ(t), 'bakudan', 'PC でも同じゲーム'); 窓(t, 390, 844); assert($(t, '#scr-v2-pick [data-home-ov]').classList.contains('is-open'), 'もどしても開いたまま'); assertNoErrors(t.errors, '大きさ'); t.win.close();
  });

  await r.test('8 入る・ログイン・つぎは？も PC の形。低い窓・細い窓・縦長はスマホの形。TV として入る画面と文化祭には当てない', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true, loggedOut: true });
    click(t.doc, $(t, '#scr-v2-home [data-home-act="join"]')); await waitScreen(t.win, t.doc, 'scr-v2-join', 3000); 窓(t, 1440, 810); assert(PCか(t, 'scr-v2-join'), '入る'); [[999, 700], [1440, 599], [1024, 1366]].forEach(([w, h]) => { 窓(t, w, h); assert(!PCか(t, 'scr-v2-join'), w + '×' + h); });
    窓(t, 1440, 810); t.win.goToScreen('scr-login'); await sleep(t.win, 30); assert(PCか(t, 'scr-login'), 'ログイン');
    t.win.homeOpenJoin({ tv: true }); await sleep(t.win, 30); assert($(t, '#scr-v2-join').classList.contains('is-tvjoin') && !PCか(t, 'scr-v2-join'), 'TV として入る画面は、PC の形にしない'); 窓(t, 1920, 1080); assert(!PCか(t, 'scr-v2-join'), '大きさが変わっても');
    assertEqual($$(t, '.screen.v2.v2-around[id*="fes"], .screen.v2.v2-around[id*="Tv"], .screen.v2.v2-around[id*="-tv"]').length, 0, 'まわりの色は、文化祭・TV の画面には付けない'); t.win.close();
  });

  r.finish();
})();
