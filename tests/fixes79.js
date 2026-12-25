// tests/fixes79.js — ふだんの あつまれ の仕上げ（指示79）
//
// 束1：1-1 関係ない設定が5枚出る／1-3 人狼のあと、新しい画面のボタンの字だけ明朝体になる
// 1-2 の「重ならない」は実ブラウザの大きさが要るので tools/tv-gear-shot.js が測る。ここでは、よける印が ⚙ と一緒に付くことだけを見る

const fs = require('fs');
const path = require('path');
const H = require('./harness');
const { launch, activeScreen, sleep, waitFor, waitScreen, click, createRunner, assert, assertEqual, assertNoErrors, cssRules, openCassette } = H;
const RT = require('../realtime.js');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const 表 = (name) => { const a = HTML.indexOf('var ' + name + ' = ['), b = HTML.indexOf('\n  ];', a); return HTML.slice(a + ('var ' + name + ' = ').length, b + 4); };
/** モードとゲームの表は index.html の字から読む（画面の関数の答えを、同じ実装で確かめない・落とし穴10-a） */
const MODES = new Function('return ' + 表('MODES'))();
const GAMES = new Function('return ' + 表('GAMES'))();
const 既定 = 'aresoredorekore';
const ゲーム = (m) => m.game || 既定;
/**
 * 見るモード：選べる物ぜんぶ。hidden の物は除く——モードの画面に札が出ず、ここから設定へ進む道が無い
 *（手渡しの早押し buzzer は、あれそれどれこれの出題の画面を借りる作りのまま残してある。defuse は削除したゲームの名前だけの行）
 */
const 見る = MODES.filter((m) => !m.hidden);

/** 本物の部屋の箱から作った知らせ（落とし穴25）。m1 が進行役 */
function 部屋(n, tv) {
  const store = new RT.RoomStore();
  const room = store.create({ ownerUserId: 1, ownerUsername: 'kuma' });
  room.code = 'ABC234';
  for (let i = 0; i < n; i++) {
    room.members.set('m' + (i + 1), { id: 'm' + (i + 1), name: 'ひと' + (i + 1), role: RT.ROLE_PLAYER, socketId: null, connected: true,
      joinedAt: Date.now() - 60000 + i, lastSeen: Date.now(), readyGame: null, userId: null, look: { icon: '🙂', title: '' } });
  }
  if (tv) room.members.set('tv', { id: 'tv', name: 'TV', role: RT.ROLE_BIGSCREEN, socketId: null, connected: true,
    joinedAt: Date.now(), lastSeen: Date.now(), readyGame: null, userId: null, look: null });
  room.hostMemberId = 'm1';
  return JSON.parse(JSON.stringify(RT.publicSnapshot(room)));
}
async function 進行役で部屋へ(n) {
  const t = await launch({ fakeSocket: true, atEntry: true });
  const snap = 部屋(n || 4);
  t.win.__rtFake.replies = {
    'room:create': () => ({ ok: true, code: snap.code, memberId: 'm1', room: snap }),
    // つなぎ直した時の返事。無いと「部屋が無い」ことになり、えらんでいる途中で部屋を作り直しに行く
    'room:join': () => ({ ok: true, code: snap.code, memberId: 'm1', room: snap }),
    'room:peek': () => ({ ok: true, code: snap.code, game: null, phase: 'lobby', playerCount: snap.playerCount, fes: false }),
    'room:setState': () => ({ ok: true })
  };
  await H.makeRoomV2(t.win, t.doc);
  await waitFor(t.win, () => t.win.__rtFake.connected, 3000, '疑似socketがつながる');
  return t;
}
/** カセットを開いて、そのモードをえらんだ「どう遊ぶ？」まで */
async function どう遊ぶへ(t, cassette, game, mode) {
  // 待合の「ゲームをえらぶ」を押して一覧へ（人が押すのと同じ道）
  if (activeScreen(t.doc) !== 'scr-v2-pick') {
    await waitScreen(t.win, t.doc, 'scr-v2-room', 3000);
    click(t.doc, t.doc.querySelector('#scr-v2-room [data-home-act="room-pick"]'));
    await waitScreen(t.win, t.doc, 'scr-v2-pick', 3000);
  }
  await openCassette(t.win, t.doc, cassette);
  if (activeScreen(t.doc) === 'scr-game') {
    const g = t.doc.querySelector('#gameCards [data-home-opt="' + game + '"]');
    assert(g, cassette + ' の中に ' + game + ' の札がある');
    g.click(); await sleep(t.win, 30);
    click(t.doc, 'gameNextBtn');
  }
  await waitScreen(t.win, t.doc, 'scr-mode', 3000);
  const c = t.doc.querySelector('#modeCards [data-id="' + mode + '"]');
  assert(c, mode + ' の札がある');
  c.click(); await sleep(t.win, 30);
}
const 出ているボタン = (t) => ['modeNextBtn', 'modeAutoBtn'].map((id) => t.doc.getElementById(id))
  .filter((b) => t.win.getComputedStyle(b).display !== 'none').map((b) => b.textContent.trim());

(async function main() {
  const r = createRunner('fixes79：ふだんの画面の仕上げ（指示79）');

  // ===================== 1-1 関係ない設定 =====================
  await r.test('1-1：出題方法・難易度・出題者の設定は、あれそれどれこれの時だけ（選べるモードを全部回す）', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true });
    assert(見る.length >= 30, 'モードの表が読めている（' + 見る.length + '）');
    const 違う = [], 通る = [];
    見る.forEach((m) => {
      const s = t.win.modeStepsProbe(m.id);
      const 出題 = s.filter((x) => x === 'playstyle' || x === 'difficulty' || x === 'describer');
      if (出題.length && ゲーム(m) !== 既定) 違う.push(m.id);
      if (出題.length && ゲーム(m) === 既定) 通る.push(m.id);
    });
    assertEqual(違う.join(','), '', '関係ない設定が出るモード');
    assert(通る.length >= 5, 'あれそれどれこれの方には、今までどおり出る（' + 通る.join(',') + '）');
    t.win.close();
  });

  await r.test('1-1：設定の画面が0枚なのは、GAMES に「設定が無い」の印（noSettings）があるゲームだけ（両方向）', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true });
    const 印 = GAMES.filter((g) => g.noSettings).map((g) => g.id);
    assert(印.length > 0, '印のあるゲームがある');
    const 印なしで0枚 = [], 印ありで出る = [];
    見る.forEach((m) => {
      const n = t.win.modeStepsProbe(m.id).length, on = 印.indexOf(ゲーム(m)) !== -1;
      if (!n && !on) 印なしで0枚.push(m.id);   // 新しいゲームが、枝も印も無いまま入った時はここで赤くなる
      if (n && on) 印ありで出る.push(m.id);
    });
    assertEqual(印なしで0枚.join(','), '', '設定の枝も印も無いモード');
    assertEqual(印ありで出る.join(','), '', '印があるのに設定が出るモード');
    t.win.close();
  });

  const CASSETTES = new Function('return ' + 表('CASSETTES'))();
  for (const g of GAMES.filter((x) => x.noSettings)) {
    const c = CASSETTES.find((x) => (x.games || []).indexOf(g.id) !== -1);
    for (const m of 見る.filter((x) => ゲーム(x) === g.id)) {
      await r.test('1-1：' + m.id + ' は、ボタンが「これで遊ぶ」1つだけで、押すと設定を1枚も通らずに部屋へもどる', async () => {
        const t = await 進行役で部屋へ(4);
        await どう遊ぶへ(t, c.id, g.id, m.id);
        assertEqual(出ているボタン(t).join('／'), t.win.UiText.HOME.えらぶ.これで, '出ているボタン');
        const 通った = [];
        const mo = new t.win.MutationObserver(() => { const a = activeScreen(t.doc); if (a && 通った[通った.length - 1] !== a) 通った.push(a); });
        mo.observe(t.doc.getElementById('app'), { subtree: true, attributes: true, attributeFilter: ['class'] });
        click(t.doc, 'modeNextBtn');
        await waitScreen(t.win, t.doc, 'scr-v2-room', 3000);
        await sleep(t.win, 30); mo.disconnect();
        assertEqual(通った.filter((x) => /^scr-set-/.test(x)).join(','), '', '通った設定の画面');
        assert(t.win.__rtFake.emits.some((x) => JSON.stringify(x.payload || null).indexOf('"modeId":"' + m.id + '"') !== -1), '部屋へ、えらんだモードが届いている');
        assertNoErrors(t.errors, m.id);
        t.win.close();
      });
    }
  }

  await r.test('1-1：設定のあるゲームは今までどおり2つ。設定の無いゲームから移っても、ボタンの字と数がもどる', async () => {
    const t = await 進行役で部屋へ(4);
    await どう遊ぶへ(t, 'onaji', 'onaji', 'onaji-few');
    const W = t.win.UiText.HOME.えらぶ;
    assertEqual(出ているボタン(t).join('／'), W.これで, 'みんなと同じ');
    click(t.doc, 'backToShelfBtn');
    await waitScreen(t.win, t.doc, 'scr-v2-pick', 3000);
    await どう遊ぶへ(t, 'bakudan', 'bomb', 'bomb-coop');
    assertEqual(出ているボタン(t).join('／'), W.設定へ + '／' + W.おまかせ, 'クイズ解除');
    click(t.doc, 'modeNextBtn');
    await sleep(t.win, 60);
    assert(/^scr-set-/.test(activeScreen(t.doc)), '設定へ進む（いま ' + activeScreen(t.doc) + '）');
    t.win.close();
  });

  // ===================== 1-2 TV の ⚙ と時計 =====================
  await r.test('1-2：ふだんの部屋の TV では、⚙ が出て、右上の時計がよける印も一緒に付く。スマホには付かない', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true });
    const snap = 部屋(3, true), app = t.doc.getElementById('app'), gear = t.doc.getElementById('floatingGearBtn');
    assert(!app.classList.contains('has-tv-gear'), '入口（TV ではない）では付かない');
    t.win.__rtFake.replies = { 'room:join': () => ({ ok: true, code: snap.code, memberId: 'tv', room: snap }) };
    await H.joinRoomV2(t.win, t.doc, snap.code, '', { tv: true });
    await waitScreen(t.win, t.doc, 'scr-v2-room-tv', 4000);
    ['scr-v2-room-tv', 'scr-v2-onaji-tv', 'scr-v2-fes-tv'].forEach((id) => {   // 3つ目は、ふだんの部屋のクイズ解除（協力版）の解除中も使う画面
      t.win.goToProbe(id);
      assert(gear.style.display !== 'none', id + '：⚙ は消さない（指示47-2）');
      assert(app.classList.contains('has-tv-gear'), id + '：よける印が付く');
    });
    // 時計が右上のすみに来る2つの頭（クイズ解除の .v2-ttop・みんなと同じ の .v2-otop）が、印でよける
    const rule = cssRules(HTML.slice(HTML.indexOf('<style>') + 7, HTML.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '')).filter((x) => /\.has-tv-gear/.test(x.sel));
    ['.v2-ttop', '.v2-otop'].forEach((c) => assert(rule.some((x) => x.sel.indexOf(c) !== -1 && /padding-right:\s*(?!0)\d+px/.test(x.body)), c + ' がよける'));
    t.win.close();
  });

  // ===================== 1-3 書体 =====================
  await r.test('1-3：どのテーマの書体の決まりも、新しい見た目（.v2）の中の、押す物・打つ物には当たらない（古い画面には今までどおり当たる）', async () => {
    const t = await launch({ fakeSocket: true, atEntry: true });
    const css = HTML.slice(HTML.indexOf('<style>') + 7, HTML.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
    // テーマは .app に付く印。.app そのものへの指定（受け継ぐだけ）は、.v2 が自分の書体で止めるので数えない
    const 決まり = cssRules(css).filter((x) => /font-family|(^|[;\s])font\s*:/.test(x.body) && /\.theme-[a-z]+[^,]*\s/.test(x.sel));
    assert(決まり.length >= 3, 'テーマの書体の決まりを読めている（' + 決まり.length + '）');
    const themes = Array.from(new Set(css.match(/\.theme-[a-z]+/g))).map((x) => x.slice(1));
    assert(themes.length >= 8, 'テーマを数えられている（' + themes.join(',') + '）');
    // 新しい見た目の画面に、押す物・打つ物を1つずつ置く（描く前の空の画面でも数えられるように。もとからある物も一緒に見る）
    const 画面 = Array.from(t.doc.querySelectorAll('.screen.v2'));
    assert(画面.length >= 20, '新しい見た目の画面がある（' + 画面.length + '）');
    画面.forEach((s) => { ['button', 'input', 'select', 'textarea'].forEach((n) => { const e = t.doc.createElement(n); e.setAttribute('data-79', '1'); s.appendChild(e); }); });
    const app = t.doc.getElementById('app'), 当たった = [];
    let 古い = 0, 読めない = 0;
    themes.forEach((th) => {
      app.classList.add(th);
      決まり.forEach((x) => x.sel.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => s.indexOf('.' + th) !== -1 && /\.theme-[a-z]+\S*\s/.test(s + '|')).forEach((s) => {
        let hit; try { hit = Array.from(t.doc.querySelectorAll(s)); } catch (e) { 読めない++; return; }
        hit.filter((e) => /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)).forEach((e) => { if (e.closest('.v2')) 当たった.push(th + ' ' + (e.closest('.screen') || e).id + ' ' + s); else 古い++; });
      }));
      app.classList.remove(th);
    });
    assertEqual(読めない, 0, '読めなかった決まり（落とし穴10-e）');
    assertEqual(Array.from(new Set(当たった)).slice(0, 5).join(' ／ '), '', '新しい見た目の中に当たった書体の決まり（全部で ' + 当たった.length + '）');
    assert(古い > 0, '人狼の古い画面のボタンには、今までどおり当たる（' + 古い + '）');
    t.win.close();
  });

  // ===================== 束2：あれそれどれこれ（1台・時計はつけたまま＝何も変えない人の道） =====================
  async function あれそれを遊ぶ(opts, names) {
    const t = await launch(opts);
    await H.setupPlayers(t.win, t.doc, names);
    await waitScreen(t.win, t.doc, 'scr-mode', 3000);
    click(t.doc, t.doc.querySelector('#modeCards [data-id="normal"]'));
    await H.runWizardToPlay(t.win, t.doc);
    await waitScreen(t.win, t.doc, 'scr-play', 8000);
    return t;
  }
  async function 当てた(t, i) {
    const 前 = t.doc.getElementById('topicName').textContent;
    click(t.doc, 'btnCorrect');
    await waitFor(t.win, () => t.doc.querySelectorAll('#pickerGrid button[data-id]').length, 2000, '当てた人の一覧');
    t.doc.querySelectorAll('#pickerGrid button[data-id]')[i].click();
    await waitFor(t.win, () => t.doc.getElementById('topicName').textContent !== 前, 3000, 'つぎのお題');
  }
  const 番を終える = async (t) => {
    const stop = H.autoDialog(t.win, t.doc, true);
    click(t.doc, 'endRoundBtn');
    await waitScreen(t.win, t.doc, 'scr-score', 10000);
    stop();
  };

  await r.test('束2-9：時計が動いていても 🏁 が出る。押すとたずねて、「続ける」なら時計がまた動き、「終える」ならスコアへ', async () => {
    const t = await あれそれを遊ぶ({}, ['あき', 'びび']);
    const 時計 = () => t.doc.getElementById('playTimer').textContent;
    assert(t.doc.getElementById('endRoundBtn').style.display !== 'none' && t.doc.getElementById('pauseBtn').style.display !== 'none', '🏁 と ⏸ の両方が出る');
    click(t.doc, 'endRoundBtn');
    await waitFor(t.win, () => H.openDialog(t.doc), 1000, 'たずねる');
    const 止 = 時計();
    await sleep(t.win, 1300);
    assertEqual(時計(), 止, 'たずねている間は、時計が止まる');
    H.openDialog(t.doc).node.querySelector('[data-ui="cancel"]').click();
    await waitFor(t.win, () => 時計() !== 止, 2500, '「続ける」で時計がまた動く');
    assertEqual(activeScreen(t.doc), 'scr-play', 'まだ遊んでいる');
    // ⏸ で止めてあった時は、「続ける」でも止まったまま
    click(t.doc, 'pauseBtn'); const 止2 = 時計();
    click(t.doc, 'endRoundBtn');
    await waitFor(t.win, () => H.openDialog(t.doc), 1000, 'もう一度たずねる');
    H.openDialog(t.doc).node.querySelector('[data-ui="cancel"]').click();
    await sleep(t.win, 1300);
    assertEqual(時計(), 止2, '⏸ で止めていたなら、止まったまま');
    await 番を終える(t);
    assertNoErrors(t.errors, '🏁'); t.win.close();
  });

  await r.test('束2-7：同じ点の人は同じ順位（👑・2・2。👑・👑・3 は aresore-lap）。点が無い時は 👑 を付けない', async () => {
    const t = await あれそれを遊ぶ({}, ['あき', 'びび', 'ちか']);
    await 当てた(t, 0); await 当てた(t, 1);   // 説明する あき のほかの、びび と ちか。あき にも1点ずつ入る（指示82）
    await 番を終える(t);
    const 並び = () => Array.from(t.doc.querySelectorAll('#scoreList .player-row')).map((x) => x.querySelector('.rank').textContent + ':' + x.querySelector('.p-score').textContent).join(' ');
    assertEqual(並び(), '👑:2 2:1 2:1', '同じ点は同じ順位');
    assertNoErrors(t.errors, '順位'); t.win.close();
    const u = await あれそれを遊ぶ({}, ['あき', 'びび']);
    await 番を終える(u);
    assertEqual(Array.from(u.doc.querySelectorAll('#scoreList .rank')).map((x) => x.textContent).join(' '), '1 1', '0点どうしは、1位が2人（👑 は無し）');
    u.win.close();
  });

  await r.test('束2-19：2人組の一言は1行。同じ顔ぶれなら、2回目の番では出さない', async () => {
    const t = await あれそれを遊ぶ({}, ['あき', 'びび']);
    const 元 = t.win.fetch;
    t.win.fetch = function (u, o) {
      if (/\/api\/matches\/[^/]+\/round/.test(String(u))) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, rounds_count: 1,
        pairNote: { fresh: [{ a: 'あき', b: 'びび' }, { a: 'びび', b: 'ちか' }], top: { a: 'あき', b: 'ちか', count: 7 } } }) });
      return 元.apply(this, arguments);
    };
    await 番を終える(t);
    const 箱 = t.doc.getElementById('scorePairNote');
    assertEqual(箱.textContent, '✨ あき さんと びび さんは、はじめまして', '1行だけ');
    assertEqual(箱.querySelectorAll('br').length, 0, '行を重ねない');
    click(t.doc, 'toNextBtn'); await waitScreen(t.win, t.doc, 'scr-next', 3000);
    // つぎは？：下の帯に、1台で遊んでいることを書く（もとは「待合」だけで中身が空）。名前は … で切らず、字を小さくして入れる
    const 帯 = t.doc.querySelector('#scr-next .v2-band').textContent;
    assert(/1台のスマホを回して遊びます/.test(帯) && !/待合/.test(帯), '下の帯（' + 帯 + '）');
    assert(!/約\d+分/.test(t.doc.querySelector('#scr-next .v2-epick').textContent), '終わりの無い遊びに「約◯分」を付けない（1回3分なのに、全員ぶんの長さが出ていた）');
    assert(!t.doc.querySelector('#scr-next .v2-epick-nm.v2-cut') && t.doc.querySelector('#scr-next .v2-epick-nm [data-v2-fit]'), 'さっきのゲームの名前を … で切らない');
    await H.chooseNext(t.win, t.doc, 'again');
    await waitScreen(t.win, t.doc, 'scr-ready', 4000);
    t.doc.getElementById('holdBtn').dispatchEvent(new t.win.PointerEvent('pointerdown', { bubbles: true }));
    await waitScreen(t.win, t.doc, 'scr-play', 8000);
    await 番を終える(t);
    assertEqual(箱.textContent, '', '2回目の番では出さない');
    assertNoErrors(t.errors, '一言'); t.win.close();
  });

  await r.test('束2-4・5・13・15：無いボタンを案内しない・「1ラウンド」と書かない・言い落としを直した・見出しを左右に離さない', async () => {
    const t = await launch();
    await H.openCassette(t.win, t.doc, 'aresoredorekore');
    await waitScreen(t.win, t.doc, 'scr-setup', 4000);
    const 案内 = t.doc.querySelector('#scr-setup .mic-status').textContent;
    const 入口 = (/「([^」]+)」から/.exec(案内) || [])[1];
    assert(入口 && t.doc.getElementById('scr-v2-home').textContent.indexOf(入口) !== -1 || new RegExp("'" + 入口 + "'").test(fs.readFileSync(path.join(__dirname, '..', 'public/js/ui-text.js'), 'utf8')), '案内の「' + 入口 + '」は本当にあるボタン');
    await H.fillPlayerForm(t.win, t.doc, ['あき', 'びび', 'ちか', 'でん']);
    click(t.doc, t.doc.querySelector('#modeCards [data-id="normal"]'));
    const 押す = t.doc.getElementById('holdBtn').dispatchEvent; t.doc.getElementById('holdBtn').dispatchEvent = () => true;   // 「準備はいい？」で止める
    await H.runWizardToPlay(t.win, t.doc);
    t.doc.getElementById('holdBtn').dispatchEvent = 押す;
    assertEqual(t.doc.getElementById('readyEst').textContent.replace(/\s+/g, ' ').trim(), '⏳ 全員が1回ずつ説明して だいたい 9分（1人 2分）', '9分が何の長さか（4人は1人2分から。指示83）');
    assertEqual(t.doc.getElementById('pickerSkipBtn').textContent, 'だれが当てたかは記録しない', '意味が取れる');
    assert(!/justify-content:\s*space-between/.test(/\.tp-label\{([^}]*)\}/.exec(HTML)[1]), '見出しの絵文字と字を、左右に離さない');
    t.win.close();
  });

  await r.test('束2-5・9：説明する人がいない遊び方（AI）は「全員が1回ずつ説明して」と書かない。AI を待っている間に 🏁 を押しても、裏で時計が動き出さない', async () => {
    for (const [mode, 分] of [['oneword', '⏳ 1回 だいたい 3分'], ['ai', '⏳ 1回 だいたい 3分']]) {
      const t = await launch();
      await H.openCassette(t.win, t.doc, 'aresoredorekore');
      await waitScreen(t.win, t.doc, 'scr-setup', 4000);
      await H.fillPlayerForm(t.win, t.doc, ['あき', 'びび', 'ちか', 'でん']);
      click(t.doc, t.doc.querySelector('#modeCards [data-id="' + mode + '"]'));
      const 押す = t.doc.getElementById('holdBtn').dispatchEvent; t.doc.getElementById('holdBtn').dispatchEvent = () => true;
      await H.runWizardToPlay(t.win, t.doc);
      t.doc.getElementById('holdBtn').dispatchEvent = 押す;
      assertEqual(t.doc.getElementById('readyEst').textContent.replace(/\s+/g, ' ').trim(), 分, mode);
      t.win.close();
    }
    // AI 待ちで止まっている時計（aiPausedPlayTimer）も預かり、返事が先に来ても動かさない
    const 処理 = HTML.slice(HTML.indexOf("el('endRoundBtn').addEventListener('click'"), HTML.indexOf('function getStat(name)'));
    assert(/ran = play\.running \|\| !!play\.aiPausedPlayTimer/.test(処理) && /play\.aiPausedPlayTimer = false; \}/.test(処理), 'AI 待ちの時計を預かる');
    assert(/if\(play\.aiLoading\) play\.aiPausedPlayTimer = true; else startPlayTimer\(\)/.test(処理), '続ける時は、AI 待ちなら待ちの形にもどす');
  });

  await r.test('束2-12・15：並んだ名前は「・」のあとだけで折る。設定の本文は横に巻かない', async () => {
    const t = await launch();
    t.win.FxKit.celebrate({ text: 'くま・ゆい・そうた', sub: 'x', ms: 200 });
    const 字 = t.doc.querySelector('.fx-cel-text');
    assertEqual(字.innerHTML, 'くま・<wbr>ゆい・<wbr>そうた', '折ってよい所');
    assertEqual(t.win.getComputedStyle(字).wordBreak, 'keep-all', '名前の途中では折らない');
    assertEqual(t.win.getComputedStyle(t.doc.querySelector('#scr-set-playstyle .wiz-body')).overflowX, 'hidden', '下に横のつまみを出さない');
    t.win.close();
  });

  r.finish();
})();
