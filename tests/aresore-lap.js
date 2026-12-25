// tests/aresore-lap.js — 指示82：あれそれどれこれの「1周」（くまくんの答え 2026-12-25）
//
// 決まったこと（docs/指示82/82_v3の仕上げ.md）：
//   ・当ててもらえたら、説明した人にも1点（2人の時は、いつも同じ点になるので入れない）
//   ・全員が1回ずつ説明したら結果を出す（「もう1周」「おわる」）
//   ・3-2-1 は、スマホを受け取った人が押してから
//   ・設定の5枚はとばす。変えたい人だけ開く
// 勝ち抜き（サバイバル）は番ごとの脱落のまま、説明した人をのぞいて比べ、最後の2人は1回ずつ説明して比べる。
//
// 中の値（state・play）は外から見えないので、**画面に出ている物だけ**で確かめる。

const fs = require('fs');
const path = require('path');
const H = require('./harness');
const { launch, activeScreen, sleep, waitFor, waitScreen, el, click, setupPlayers,
  createRunner, assert, assertEqual, assertNoErrors } = H;

const 今 = (t) => activeScreen(t.doc);
const 字 = (t, id) => el(t.doc, id).textContent.replace(/\s+/g, ' ').trim();
const 見える = (t, id) => el(t.doc, id).style.display !== 'none';
/** 番の終わりの一覧： 'あき+2=2 びび+1=1' */
const 番の点 = (t) => Array.from(t.doc.querySelectorAll('#revealList .reveal-row')).map((x) =>
  x.querySelector('.rn').textContent.trim() + x.querySelector('.rd').textContent + '=' + x.querySelector('.rs').textContent).join(' ');
/** 点は1秒かけて数え上がる（始めはゆっくりなので、「動いていない」では見分けられない）。数え終わる時間を待って読む */
async function 数え終わる(t) { await sleep(t.win, 1300); return 番の点(t); }
/** 結果の一覧： '👑あき5 2びび3' */
const 結果 = (t) => Array.from(t.doc.querySelectorAll('#scoreList .player-row')).map((x) =>
  x.querySelector('.rank').textContent + x.querySelector('.p-name').textContent.trim() + x.querySelector('.p-score').textContent).join(' ');

/** 名簿を入れて、遊び方をえらぶ所まで */
async function えらぶ所まで(names, mode, opts) {
  const t = await launch(opts);
  t.stop = H.autoDialog(t.win, t.doc, true);
  t.通った = [];
  const goTo元 = 今(t);
  const mo = new t.win.MutationObserver(() => { const s = 今(t); if (s !== t.通った[t.通った.length - 1]) t.通った.push(s); });
  mo.observe(t.doc.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  t.終わる = () => { mo.disconnect(); t.stop(); t.win.close(); };
  void goTo元;
  await setupPlayers(t.win, t.doc, names);
  await waitScreen(t.win, t.doc, 'scr-mode', 4000);
  if (mode) click(t.doc, t.doc.querySelector('#modeCards [data-id="' + mode + '"]'));
  await sleep(t.win, 30);
  return t;
}
/** 「準備はいい？」まで（設定は開かない） */
async function 準備まで(t) {
  click(t.doc, 'modeAutoBtn');
  await sleep(t.win, 60);
  if (今(t) === 'scr-mode-rules') { click(t.doc, 'rulesStartBtn'); await sleep(t.win, 40); }
  await waitScreen(t.win, t.doc, 'scr-ready', 3000);
}
const 長押し = (t) => el(t.doc, 'holdBtn').dispatchEvent(new t.win.PointerEvent('pointerdown', { bubbles: true }));
async function 始める(names, mode) {
  const t = await えらぶ所まで(names, mode || 'normal');
  await 準備まで(t);
  長押し(t);
  return t;
}
/** スマホを渡す画面 → 押す → 遊ぶ画面 → 当てた人を順に入れる → 番を終える。渡された人の名前を返す */
async function 番(t, 当てた人) {
  await waitFor(t.win, () => 今(t) === 'scr-topic-pass', 6000, 'スマホを渡す画面（いま ' + 今(t) + '）');
  const 名 = 字(t, 'topicPassName');
  click(t.doc, 'topicPassBtn');
  await waitFor(t.win, () => 今(t) === 'scr-play', 8000, '遊ぶ画面');
  for (const w of 当てた人 || []) await 当てる(t, w);
  click(t.doc, 'endRoundBtn');
  await waitFor(t.win, () => 今(t) === 'scr-reveal', 6000, '番の終わり');
  await sleep(t.win, 40);
  return 名;
}
/** 「正解」を押して、当てた人をえらぶ（当てる側が1人の時は、聞かれない） */
async function 当てる(t, who) {
  const 前 = 字(t, 'topicName');
  click(t.doc, 'btnCorrect');
  await sleep(t.win, 30);
  if (el(t.doc, 'correctPickerOverlay').classList.contains('show')) {
    const b = who === null ? el(t.doc, 'pickerSkipBtn')
      : Array.from(t.doc.querySelectorAll('#pickerGrid button[data-id]')).find((x) => x.textContent.trim() === who);
    if (!b) throw new Error('「' + who + '」がえらべない（' + 字(t, 'pickerGrid') + '）');
    b.click();
  }
  await waitFor(t.win, () => 字(t, 'topicName') !== 前, 4000, 'つぎのお題');
}
async function つぎの人へ(t) {
  await waitFor(t.win, () => 見える(t, 'revealNextBtn'), 2000, 'つぎの人へのボタン');
  const s = 字(t, 'revealNextBtn');
  click(t.doc, 'revealNextBtn');
  await sleep(t.win, 40);
  return s;
}

(async function main() {
  const r = createRunner('aresore-lap：あれそれどれこれの1周（指示82）');

  await r.test('1 点：当てた人と、説明した人に1点ずつ。だれが当てたか記録しない時も、説明した人には入る', async () => {
    const t = await 始める(['あき', 'びび', 'ちか']);
    assertEqual(await 番(t, ['びび', 'ちか', null]), 'あき', '名簿の1人目から');
    assertEqual(await 数え終わる(t), 'あき+3=3 びび+1=1 ちか+1=1', '説明した人は、当ててもらえた数だけ');
    assertNoErrors(t.errors, '点'); t.終わる();
  });

  await r.test('2 点：2人の時は、当てた人だけ（両方に入れると、いつも同じ点になる）。だれが当てたかも聞かない', async () => {
    const t = await 始める(['あき', 'びび']);
    await waitFor(t.win, () => 今(t) === 'scr-topic-pass', 6000, '渡す');
    click(t.doc, 'topicPassBtn');
    await waitFor(t.win, () => 今(t) === 'scr-play', 8000, '遊ぶ');
    const 前 = 字(t, 'topicName');
    click(t.doc, 'btnCorrect');
    assert(!el(t.doc, 'correctPickerOverlay').classList.contains('show'), '当てる側が1人なら、「だれが正解した？」を出さない');
    await waitFor(t.win, () => 字(t, 'topicName') !== 前, 4000, 'つぎのお題');
    click(t.doc, 'endRoundBtn');
    await waitFor(t.win, () => 今(t) === 'scr-reveal', 6000, '番の終わり');
    await sleep(t.win, 40);
    assertEqual(await 数え終わる(t), 'あき=0 びび+1=1', '当てた びび だけ');
    assertNoErrors(t.errors, '2人'); t.終わる();
  });

  await r.test('3 1周：名簿の順に全員が1回ずつ。途中で結果は出ない。まわり終わったら、自分で結果へ（おわる・もう1周）', async () => {
    const t = await 始める(['あき', 'びび', 'ちか']);
    const 順 = [await 番(t, ['びび'])];
    assertEqual(字(t, 'revealTitle'), 'あきさんの番おわり！', 'だれの番が終わったか');
    // 型(b)：結果へ勝手に進まないことは、進む時間（2.2秒）を待ってから言う
    await sleep(t.win, 2600);
    assertEqual(今(t), 'scr-reveal', 'まだ2人いるので、結果へは進まない');
    assertEqual(await つぎの人へ(t), 'つぎは、びびさん', 'つぎの人の名前');
    assertEqual(字(t, 'topicPassSub'), 'この人が説明します（3人中 2人目）', '何人目か');
    順.push(await 番(t, ['あき', 'ちか']));
    await つぎの人へ(t);
    順.push(await 番(t, ['あき']));
    assertEqual(順.join('→'), 'あき→びび→ちか', '名簿の順');
    assert(!見える(t, 'revealNextBtn'), '最後の人のあとは、つぎの人へのボタンを出さない');
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '結果へ');
    assertEqual(結果(t), '👑あき3 👑びび3 3ちか2', '1周の合計');
    const b = Array.from(t.doc.querySelectorAll('#scr-score .score-actions button')).filter((x) => x.style.display !== 'none');
    assertEqual(b.map((x) => x.textContent).join('・'), 'おわる・もう1周', '結果のボタン');
    assert(b[1].classList.contains('btn-main') && !b[0].classList.contains('btn-main'), '大きいのは「もう1周」');
    assertEqual(t.通った.filter((x) => x === 'scr-score').length, 1, '結果が出たのは1回だけ');
    assertNoErrors(t.errors, '1周'); t.終わる();
  });

  await r.test('4 3-2-1：長押しのあとは、まず渡す画面。受け取った人が押すまで数えない。1人の番に1回だけ数える', async () => {
    const t = await 始める(['あき', 'びび', 'ちか']);
    await waitFor(t.win, () => 今(t) === 'scr-topic-pass', 4000, '渡す画面');
    assertEqual(t.通った.indexOf('scr-countdown'), -1, '渡す前に数えていない');
    await sleep(t.win, 1500);
    assertEqual(今(t), 'scr-topic-pass', '押すまで待っている');
    await 番(t, []);
    assertEqual(t.通った.slice(-4).join(' '), 'scr-topic-pass scr-countdown scr-play scr-reveal', '押したら、数えて、始まる');
    await つぎの人へ(t); await 番(t, []);
    assertEqual(t.通った.filter((x) => x === 'scr-countdown').length, 2, '2人ぶんで2回');
    assertNoErrors(t.errors, '3-2-1'); t.終わる();
  });

  await r.test('5 設定：大きいボタンは「これで遊ぶ」で、設定の画面を1枚も通らない。「設定を変える」からは5枚ぜんぶ開ける', async () => {
    const t = await えらぶ所まで(['あき', 'びび', 'ちか'], 'normal');
    const b = Array.from(t.doc.querySelectorAll('#scr-mode .v2-in > button')).filter((x) => x.style.display !== 'none');
    assertEqual(b.map((x) => x.textContent + (x.classList.contains('is-pri') ? '（大）' : '')).join('・'), 'これで遊ぶ（大）・設定を変える', '並びと大きさ');
    click(t.doc, 'modeNextBtn');
    const 見た = [];
    for (let i = 0; i < 9 && /^scr-set-/.test(今(t)); i++) {
      見た.push(今(t).slice(8));
      if (今(t) === 'scr-set-timer') { t.doc.querySelector('#timerPresets [data-sec="60"]').click(); await sleep(t.win, 40); }
      t.doc.querySelector('#' + 今(t) + ' [data-wiz-next]').click();
      await sleep(t.win, 40);
    }
    assertEqual(見た.join(' '), 'playstyle difficulty timer handicap describer', '今までの5枚が、ぜんぶ開ける');
    if (今(t) === 'scr-mode-rules') { click(t.doc, 'rulesStartBtn'); await sleep(t.win, 40); }
    await waitScreen(t.win, t.doc, 'scr-ready', 3000);
    assertEqual(字(t, 'readyEst'), '⏳ 全員が1回ずつ説明して だいたい 4分（1人 1分）', '1分にした（1:20×3人）');
    // 自分で決めた時間は、「これで遊ぶ」で黙ってもどさない
    click(t.doc, 'readyBackBtn'); await waitScreen(t.win, t.doc, 'scr-mode', 3000);
    t.通った.length = 0;
    await 準備まで(t);
    assertEqual(t.通った.filter((x) => /^scr-set-/.test(x)).length, 0, '「これで遊ぶ」は、設定を1枚も通らない');
    assertEqual(字(t, 'readyEst'), '⏳ 全員が1回ずつ説明して だいたい 4分（1人 1分）', '決めた時間のまま');
    // 遊び方を変えたら、その遊び方の時間から
    click(t.doc, 'readyBackBtn'); await waitScreen(t.win, t.doc, 'scr-mode', 3000);
    click(t.doc, t.doc.querySelector('#modeCards [data-id="seal"]')); await 準備まで(t);
    assertEqual(字(t, 'readyEst'), '⏳ 全員が1回ずつ説明して だいたい 10分（1人 3分）', '封印ワードは3分から');
    assertNoErrors(t.errors, '設定'); t.終わる();
  });

  await r.test('6 設定：ほかのゲームのボタンは、今までどおり（つぎへ（設定）・おまかせで始める）', async () => {
    const t = await launch();
    await H.openCassette(t.win, t.doc, 'jinro');
    await waitFor(t.win, () => 今(t) !== 'scr-v2-pick', 4000, '中へ');
    await H.passGameSelect(t.win, t.doc, 'wordwolf');
    if (今(t) === 'scr-setup') await H.fillPlayerForm(t.win, t.doc, ['あき', 'びび', 'ちか', 'でん']);
    await waitScreen(t.win, t.doc, 'scr-mode', 4000);
    const b = Array.from(t.doc.querySelectorAll('#scr-mode .v2-in > button')).filter((x) => x.style.display !== 'none');
    assertEqual(b.map((x) => x.textContent + (x.classList.contains('is-pri') ? '（大）' : '')).join('・'), 'つぎへ（設定）（大）・おまかせで始める', 'ワードウルフ');
    t.win.close();
  });

  await r.test('7 もう1周：点は続きから・また1人目から・長押しをはさまない。おわる →「もう一回」：0点から。記録は、終えた点で閉じて、次を新しく作る', async () => {
    const t = await えらぶ所まで(['あき', 'びび', 'ちか'], 'normal');
    const 送った = [], 元 = t.win.fetch;
    t.win.fetch = function (u, o) { if (/\/api\/matches/.test(String(u)) && o && o.method && o.method !== 'GET') 送った.push(o.method + ' ' + String(u).replace(/^.*\/api\/matches/, '') + ' ' + (o.body || '')); return 元.apply(this, arguments); };
    await 準備まで(t); 長押し(t);
    await 番(t, ['びび']); await つぎの人へ(t); await 番(t, []); await つぎの人へ(t); await 番(t, []);
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '結果');
    assertEqual(結果(t), '👑あき1 👑びび1 3ちか0', '1周目');
    t.通った.length = 0;
    click(t.doc, 'lapMoreBtn');
    assertEqual(await 番(t, ['ちか']), 'あき', 'また1人目から');
    assertEqual(t.通った.indexOf('scr-ready'), -1, '「準備はいい？」をはさまない');
    assertEqual(await 数え終わる(t), 'あき+1=2 びび=1 ちか+1=1', '点は続きから');
    await つぎの人へ(t); await 番(t, []); await つぎの人へ(t); await 番(t, []);
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '2周目の結果');
    assertEqual(結果(t), '👑あき2 2びび1 2ちか1', '2周の合計');
    // 「おわる」を押しまちがえても、← で結果にもどれる（点は消えていない）
    click(t.doc, 'toNextBtn'); await waitScreen(t.win, t.doc, 'scr-next', 3000);
    const もどる = t.doc.querySelector('#scr-next [data-home-act="next-back"]');
    assert(もどる, '← がある'); もどる.click();
    await waitScreen(t.win, t.doc, 'scr-score', 3000);
    assertEqual(結果(t), '👑あき2 2びび1 2ちか1', 'もどった結果も同じ');
    const 番の記録 = 送った.filter((x) => /\/round/.test(x)).length;
    assertEqual(番の記録, 6, '番ごとに1回ずつ記録（3人×2周）');
    await H.chooseNext(t.win, t.doc, 'again');
    await waitScreen(t.win, t.doc, 'scr-ready', 4000);
    await waitFor(t.win, () => 送った.some((x) => /^POST  /.test(x)), 3000, '次の勝負の記録を作る（' + 送った.slice(-3).join(' ／ ') + '）');
    const 終 = 送った.filter((x) => /\/finish/.test(x));
    assertEqual(終.length, 1, '終わりの記録は1回');
    assert(/"あき":2/.test(終[0]) && /"びび":1/.test(終[0]) && /"ちか":1/.test(終[0]), '終えた時の点で閉じる（' + 終[0] + '）');
    長押し(t);
    assertEqual(await 番(t, ['びび']), 'あき', '1人目から');
    assertEqual(await 数え終わる(t), 'あき+1=1 びび+1=1 ちか=0', '0点から');
    assertNoErrors(t.errors, 'もう1周'); t.終わる();
  });

  await r.test('8 勝ち抜き：説明した人は、その番は脱落しない。脱落した人には回らない。最後の2人は1回ずつ説明して、当てた数で決まる', async () => {
    const t = await 始める(['あき', 'びび', 'ちか', 'でん'], 'survival');
    assertEqual(await 番(t, ['びび', 'びび', 'ちか']), 'あき', '1人目');
    // 当てた数：びび2・ちか1・でん0 → でん。説明した あき は比べない
    assertEqual(字(t, 'survivalBanner'), '💀 脱落：でん', '当てた数がいちばん少ない人');
    await sleep(t.win, 2600);
    assertEqual(今(t), 'scr-reveal', '優勝が決まるまで、結果へは進まない');
    await つぎの人へ(t);
    assertEqual(字(t, 'topicPassSub'), 'この人が説明します', '勝ち抜きでは、何人目かを書かない');
    assertEqual(await 番(t, ['あき', 'あき', 'ちか']), 'びび', '2人目');
    assertEqual(字(t, 'survivalBanner'), '💀 脱落：ちかのこり2人！ 1回ずつ説明して決着', '残り2人');
    // いま説明した びび が、続けてもう1回にならない
    assertEqual(await つぎの人へ(t), 'つぎは、あきさん', '最後の2人は、いま説明した人のあいて から');
    assertEqual(await 番(t, ['びび']), 'あき', '決勝の1回目');
    assertEqual(字(t, 'survivalBanner'), 'つぎの番で決着！', 'まだ比べない（当てる側が1人しかいない）');
    assertEqual((await 数え終わる(t)).split(' ')[0], 'あき=5', '最後の2人では、説明した人に点は入らない');
    await つぎの人へ(t);
    assertEqual(await 番(t, ['あき', 'あき']), 'びび', '決勝の2回目');
    assertEqual(字(t, 'survivalBanner'), '💀 脱落：びび🏆 優勝：あき！', '多く当てた人の勝ち（あき2・びび1）');
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '結果');
    const 並び = 結果(t);
    assertEqual((並び.match(/👑/g) || []).length, 1, '👑 は優勝した人だけ（' + 並び + '）');
    assert(/^👑あき/.test(並び), '優勝した人がいちばん上（' + 並び + '）');
    assert(!見える(t, 'lapMoreBtn') && 字(t, 'toNextBtn') === 'つぎは？', '決着したら「つぎは？」だけ');
    assertNoErrors(t.errors, '勝ち抜き'); t.終わる();
  });

  await r.test('9 勝ち抜き：当てる側が全員同点なら脱落なし。最後の2人が同点なら、もう1回ずつ。優勝した人より点の多い人がいても、👑 は優勝した人', async () => {
    const t = await 始める(['あき', 'びび', 'ちか'], 'survival');
    await 番(t, ['びび', 'ちか', 'びび', 'ちか', 'びび', 'ちか']);
    assertEqual(字(t, 'survivalBanner'), '🤝 全員同点のため、今回は脱落なし', '同点（説明した あき は6点だが、比べない）');
    await つぎの人へ(t); await 番(t, ['あき', 'あき', 'ちか']);   // ちか が落ちて、残りは あき（8点）と びび（6点）
    assertEqual(字(t, 'survivalBanner'), '💀 脱落：ちかのこり2人！ 1回ずつ説明して決着', '2人に');
    await つぎの人へ(t); await 番(t, ['びび']); await つぎの人へ(t); await 番(t, ['あき']);
    assertEqual(字(t, 'survivalBanner'), '🤝 同点！ もう1回ずつ', '1対1');
    await つぎの人へ(t); await 番(t, ['びび']); await つぎの人へ(t); await 番(t, []);
    assertEqual(字(t, 'survivalBanner'), '💀 脱落：あき🏆 優勝：びび！', '数えるのは、この2回だけ');
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '結果');
    // 型(b)：負けた あき のほうが、合計の点は多い（多くないと、並び順の検査にならない）
    assertEqual(結果(t).replace(/💀/g, '').replace(/\s+/g, ' '), '👑びび8 2あき 9 3ちか 4', '優勝した びび がいちばん上で、👑 はその人だけ');
    assertNoErrors(t.errors, '同点'); t.終わる();
  });

  await r.test('10 AI が説明する遊び方：渡す画面は出ない・1回ごとに結果（おわる・もう1回）・「もう1回」は「準備はいい？」から', async () => {
    const t = await 始める(['あき', 'びび', 'ちか'], 'ai');
    await waitFor(t.win, () => 今(t) === 'scr-play', 8000, '遊ぶ画面');
    assertEqual(t.通った.indexOf('scr-topic-pass'), -1, '渡す相手がいない');
    await waitFor(t.win, () => !/考え中/.test(字(t, 'topicName')), 4000, 'AI の説明');
    click(t.doc, 'btnCorrect'); await sleep(t.win, 40);
    const 人 = Array.from(t.doc.querySelectorAll('#pickerGrid button[data-id]'));
    assertEqual(人.length, 3, '全員が当てる側');
    人[1].click(); await sleep(t.win, 60);
    click(t.doc, 'endRoundBtn');
    await waitFor(t.win, () => 今(t) === 'scr-score', 8000, '結果');
    assertEqual(結果(t), '👑びび1 2あき0 2ちか0', '当てた人だけ');
    assertEqual(字(t, 'toNextBtn') + '・' + 字(t, 'lapMoreBtn'), 'おわる・もう1回', 'ボタン');
    click(t.doc, 'lapMoreBtn');
    await waitScreen(t.win, t.doc, 'scr-ready', 3000);
    assertNoErrors(t.errors, 'AI'); t.終わる();
  });

  await r.test('11 ずっと同じ人が説明する設定：1回ごとに結果。説明した人の1点は、始めは切ってある（スイッチで入れられる）', async () => {
    const t = await えらぶ所まで(['あき', 'びび', 'ちか'], 'normal');
    click(t.doc, 'modeNextBtn');
    for (let i = 0; i < 9 && 今(t) !== 'scr-set-describer'; i++) { t.doc.querySelector('#' + 今(t) + ' [data-wiz-next]').click(); await sleep(t.win, 40); }
    const 入 = () => el(t.doc, 'describerScoreToggle').classList.contains('on');
    assert(入(), 'えらばない時は、入っている');
    Array.from(t.doc.querySelectorAll('#describerChips .hp-chip')).find((x) => x.textContent === 'びび').click();
    assert(!入(), '1人をえらんだら、切れる');
    t.doc.querySelector('#scr-set-describer [data-wiz-next]').click(); await sleep(t.win, 60);
    if (今(t) === 'scr-mode-rules') { click(t.doc, 'rulesStartBtn'); await sleep(t.win, 40); }
    await waitScreen(t.win, t.doc, 'scr-ready', 3000);
    assertEqual(字(t, 'readyEst'), '⏳ 1回 だいたい 3分', '全員には回らない');
    長押し(t);
    assertEqual(await 番(t, ['あき']), 'びび', 'えらんだ人');
    assertEqual(await 数え終わる(t), 'あき+1=1 びび=0 ちか=0', '説明した人には入らない');
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '1回で結果');
    assertEqual(字(t, 'lapMoreBtn'), 'もう1回', 'ボタン');
    click(t.doc, 'lapMoreBtn');
    assertEqual(await 番(t, []), 'びび', 'また同じ人');
    // メンバーを入れなおしたら、はじめの形にもどる（順番に回って、説明した人にも1点）
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '2回目の結果');
    t.stop(); t.stop = H.autoDialog(t.win, t.doc, true);
    await H.chooseNext(t.win, t.doc, 'shelf');
    await waitScreen(t.win, t.doc, 'scr-v2-pick', 5000);
    await H.openCassette(t.win, t.doc, 'aresoredorekore');
    await waitScreen(t.win, t.doc, 'scr-setup', 5000);   // 「入力しなおす」
    await H.fillPlayerForm(t.win, t.doc, ['ひろ', 'ゆい', 'そら']);
    await 準備まで(t); 長押し(t);
    assertEqual(await 番(t, ['ゆい']), 'ひろ', '順番に回る');
    assertEqual(await 数え終わる(t), 'ひろ+1=1 ゆい+1=1 そら=0', '説明した人にも1点');
    assertNoErrors(t.errors, '同じ人'); t.終わる();
  });

  await r.test('12 名簿を途中で直しても、残りの人に正しく回る（抜けた人の番は飛ばす・ふえた人にも回る・行き止まりにならない）', async () => {
    const t = await 始める(['あき', 'びび', 'ちか']);
    await 番(t, ['ちか']); await つぎの人へ(t);
    await waitFor(t.win, () => 今(t) === 'scr-topic-pass', 4000, 'びび に渡す');
    // ⚙ → プレイヤー で びび を抜いて、でん を足す
    const 直す = async (names) => {
      click(t.doc, 'floatingGearBtn'); await sleep(t.win, 60);
      t.doc.querySelector('#setRootMenu [data-setpage="game"]').click(); await sleep(t.win, 60);
      t.doc.querySelector('#settingsOverlay [data-setpage="players"]').click(); await sleep(t.win, 60);
      const 行 = () => t.doc.querySelectorAll('#setNameRows .set-name');
      while (行().length < names.length) { click(t.doc, 'setPlayerPlusBtn'); await sleep(t.win, 10); }
      while (行().length > names.length) { click(t.doc, 'setPlayerMinusBtn'); await sleep(t.win, 10); }
      names.forEach((n, i) => { if (n === null) return; 行()[i].value = n; 行()[i].dispatchEvent(new t.win.Event('input', { bubbles: true })); });
      click(t.doc, 'applyPlayersBtn'); await sleep(t.win, 200);
      click(t.doc, 'closeSettingsBtn'); await sleep(t.win, 60);
    };
    // 後ろの ちか（まだ説明していない）を抜いて、でん・えみ を足す：びび・でん・えみ に回る
    await 直す([null, null]); await 直す([null, null, 'でん', 'えみ']);
    assertEqual(字(t, 'topicPassName'), 'びび', '待っていた人のまま');
    assertEqual(字(t, 'topicPassSub'), 'この人が説明します（4人中 2人目）', '人数もかわる');
    const 順 = [await 番(t, [])];
    await つぎの人へ(t); 順.push(await 番(t, [])); await つぎの人へ(t); 順.push(await 番(t, []));
    assertEqual(順.join('→'), 'びび→でん→えみ', '残りの人に1回ずつ');
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '結果');
    // 渡す画面で待っている本人が抜けたら、つぎの人へ
    click(t.doc, 'lapMoreBtn'); await 番(t, []); await つぎの人へ(t); await 番(t, []); await つぎの人へ(t); await 番(t, []); await つぎの人へ(t);
    assertEqual(字(t, 'topicPassName'), 'えみ', '最後の えみ を待っている');
    await 直す([null, null, null]);
    assertEqual(今(t), 'scr-topic-pass', '画面はそのまま');
    // 説明する人が、もういない：名前の代わりに「説明する人」。押せば始められて、終われば結果へ（行き止まりにしない）
    click(t.doc, 'topicPassBtn'); await waitFor(t.win, () => 今(t) === 'scr-play', 8000, '遊べる');
    click(t.doc, 'endRoundBtn'); await waitFor(t.win, () => 今(t) === 'scr-score', 8000, '結果へ');
    assertNoErrors(t.errors, '名簿'); t.終わる();
  });

  await r.test('14 1人の時間は人数で決まる（2〜3人は3分・4〜5人は2分・6人からは1分半）。人が変わったら次の1周から変わる。自分で決めた時間・AI・ずっと同じ人は、そのまま', async () => {
    const 名 = ['あき', 'びび', 'ちか', 'でん', 'えみ', 'ふみ', 'ごう', 'はな'], 時計 = (t) => 字(t, 'playTimer');
    const 渡って始める = async (t) => { await waitFor(t.win, () => 今(t) === 'scr-topic-pass', 6000, '渡す画面'); click(t.doc, 'topicPassBtn'); await waitFor(t.win, () => 今(t) === 'scr-play', 8000, '遊ぶ画面'); };
    for (const [n, 目安, 分] of [[2, '7分（1人 3分）', '03:00'], [3, '10分（1人 3分）', '03:00'], [4, '9分（1人 2分）', '02:00'], [5, '12分（1人 2分）', '02:00'], [6, '11分（1人 1分半）', '01:30'], [8, '15分（1人 1分半）', '01:30']]) {
      const t = await えらぶ所まで(名.slice(0, n), n === 5 ? 'survival' : 'normal'); await 準備まで(t);
      assertEqual(字(t, 'readyEst'), (n === 5 ? '⏳ だいたい ' : '⏳ 全員が1回ずつ説明して だいたい ') + (n === 5 ? '12分' : 目安), n + '人の目安');
      長押し(t); await 渡って始める(t);
      assertEqual(時計(t), 分, n + '人の時計');
      assertNoErrors(t.errors, n + '人'); t.終わる();
    }
    { const t = await えらぶ所まで(名.slice(0, 6), 'ai'); await 準備まで(t); assertEqual(字(t, 'readyEst'), '⏳ 1回 だいたい 3分', 'AI が説明する時は、何人いても3分'); t.終わる(); }
    // ずっと同じ人が説明する時は、6人でも3分（全員に回らないので、短くするわけが無い）
    { const t = await えらぶ所まで(名.slice(0, 6), 'normal'); click(t.doc, 'modeNextBtn');
      for (let i = 0; i < 9 && 今(t) !== 'scr-set-describer'; i++) { t.doc.querySelector('#' + 今(t) + ' [data-wiz-next]').click(); await sleep(t.win, 40); }
      Array.from(t.doc.querySelectorAll('#describerChips .hp-chip')).find((x) => x.textContent === 'びび').click();
      t.doc.querySelector('#scr-set-describer [data-wiz-next]').click(); await sleep(t.win, 60); if (今(t) === 'scr-mode-rules') { click(t.doc, 'rulesStartBtn'); await sleep(t.win, 40); }
      await waitScreen(t.win, t.doc, 'scr-ready', 3000); assertEqual(字(t, 'readyEst'), '⏳ 1回 だいたい 3分', 'ずっと同じ人（6人）');
      長押し(t); await 渡って始める(t); assertEqual(時計(t), '03:00', 'ずっと同じ人の時計'); t.終わる(); }
    // 「（1人 2分）」は、まん中で折らない（390 で「（1人／2分）」になっていた）
    { const t = await えらぶ所まで(名.slice(0, 4)); await 準備まで(t); assertEqual((t.doc.querySelector('#readyEst .ready-one') || {}).textContent, '（1人 2分）', '1つのまとまり'); assert(/\.ready-est \.ready-one\{white-space:nowrap;\}/.test(fs.readFileSync(path.join(__dirname, '..', 'public/index.html'), 'utf8')), '折らない'); t.終わる(); }
    const 足す = async (t, names) => {
      click(t.doc, 'floatingGearBtn'); await sleep(t.win, 60); t.doc.querySelector('#setRootMenu [data-setpage="game"]').click(); await sleep(t.win, 60); t.doc.querySelector('#settingsOverlay [data-setpage="players"]').click(); await sleep(t.win, 80);
      const 行 = () => t.doc.querySelectorAll('#setNameRows .set-name'); while (行().length < names.length) { click(t.doc, 'setPlayerPlusBtn'); await sleep(t.win, 10); }
      names.forEach((n, i) => { if (n === null) return; 行()[i].value = n; 行()[i].dispatchEvent(new t.win.Event('input', { bubbles: true })); });
      click(t.doc, 'applyPlayersBtn'); await sleep(t.win, 200); click(t.doc, 'closeSettingsBtn'); await sleep(t.win, 60);
    };
    // 「準備はいい？」で人を足すと、札の名前とめやすも、その場で変わる
    { const t = await えらぶ所まで(名.slice(0, 4)); await 準備まで(t); await 足す(t, [null, null, null, null, 'えみ', 'ふみ']);
      assertEqual(字(t, 'readyEst'), '⏳ 全員が1回ずつ説明して だいたい 11分（1人 1分半）', '足したあとのめやす'); assert(/えみ、ふみ/.test(字(t, 'readySummary')), '足した人の名前'); t.終わる(); }
    // 設定の画面：いまの人数の時間が、始めから選ばれている。さわらずに通っても、自分で決めたことにはしない
    const t = await えらぶ所まで(名.slice(0, 4), 'normal');
    click(t.doc, 'modeNextBtn');
    for (let i = 0; i < 9 && 今(t) !== 'scr-set-timer'; i++) { t.doc.querySelector('#' + 今(t) + ' [data-wiz-next]').click(); await sleep(t.win, 40); }
    assertEqual(字(t, 'timerPresets'), '0:30' + '1:00' + '1:30' + '2:00' + '3:00' + '5:00', 'えらべる長さ'); assertEqual(t.doc.querySelector('#timerPresets .on').dataset.sec, '120', '4人なら2分');
    assert(/4人なら 2分くらい/.test(字(t, 'timerStepLead')), '説明の文（' + 字(t, 'timerStepLead') + '）');
    await sleep(t.win, 200);   // 並べた時の scroll が落ち着くまで
    for (let i = 0; i < 9 && /^scr-set-/.test(今(t)); i++) { t.doc.querySelector('#' + 今(t) + ' [data-wiz-next]').click(); await sleep(t.win, 40); }
    if (今(t) === 'scr-mode-rules') { click(t.doc, 'rulesStartBtn'); await sleep(t.win, 40); }
    await waitScreen(t.win, t.doc, 'scr-ready', 3000);
    assertEqual(字(t, 'readyEst'), '⏳ 全員が1回ずつ説明して だいたい 9分（1人 2分）', '設定を通っただけ');
    長押し(t); await 渡って始める(t); click(t.doc, 'endRoundBtn');
    await waitFor(t.win, () => 今(t) === 'scr-reveal', 6000, '番の終わり'); await つぎの人へ(t);
    // 1周のとちゅうで 6人になっても、この1周は同じ長さ。「もう1周」から 1分半
    await 足す(t, [null, null, null, null, 'えみ', 'ふみ']);
    await 渡って始める(t); assertEqual(時計(t), '02:00', 'この1周は、同じ長さのまま'); click(t.doc, 'endRoundBtn');
    for (let i = 0; i < 4; i++) { await waitFor(t.win, () => 今(t) === 'scr-reveal', 6000, '番の終わり'); await つぎの人へ(t); await 番(t, []); }
    await waitFor(t.win, () => 今(t) === 'scr-score', 6000, '結果');
    click(t.doc, 'lapMoreBtn'); await 渡って始める(t); assertEqual(時計(t), '01:30', 'つぎの1周は、6人の長さ');
    assertNoErrors(t.errors, '時間'); t.終わる();
  });
  await r.test('13 時計なしの 🏁 を続けて押しても、番は1回しか終わらない（次の人の画面から引きもどされない）', async () => {
    const t = await えらぶ所まで(['あき', 'びび', 'ちか'], 'normal');
    const 送った = [], 元 = t.win.fetch;
    t.win.fetch = function (u, o) { if (/\/round/.test(String(u))) 送った.push(1); return 元.apply(this, arguments); };
    click(t.doc, 'modeNextBtn');
    for (let i = 0; i < 9 && /^scr-set-/.test(今(t)); i++) { if (今(t) === 'scr-set-timer') click(t.doc, 'timerEnableToggle'); t.doc.querySelector('#' + 今(t) + ' [data-wiz-next]').click(); await sleep(t.win, 40); }
    if (今(t) === 'scr-mode-rules') { click(t.doc, 'rulesStartBtn'); await sleep(t.win, 40); }
    await waitScreen(t.win, t.doc, 'scr-ready', 3000); 長押し(t);
    await waitFor(t.win, () => 今(t) === 'scr-topic-pass', 6000, '渡す'); click(t.doc, 'topicPassBtn');
    await waitFor(t.win, () => 今(t) === 'scr-play', 8000, '遊ぶ');
    click(t.doc, 'endRoundBtn'); await sleep(t.win, 500); click(t.doc, 'endRoundBtn');
    await waitFor(t.win, () => 今(t) === 'scr-reveal', 6000, '番の終わり');
    await つぎの人へ(t);
    await sleep(t.win, 900);
    assertEqual(今(t), 'scr-topic-pass', '次の人の画面のまま');
    assertEqual(送った.length, 1, '記録も1回');
    assertNoErrors(t.errors, '🏁'); t.終わる();
  });

  r.finish();
})();
