#!/usr/bin/env node
// tools/guest-one-walk.js — ログインしていない人が、1台で遊べるゲームを全部、結果の画面まで通す（指示80 1-4）
//
//   node tools/guest-one-walk.js [--jobs 6] [--only wordwolf,normal] [--port 3041] [--cdp 9341] [--out .cache/guest-one]
//   node tools/guest-one-walk.js --only normal --laps 2 --clock   … 「つぎは？」まで2周（「もう一回」で続ける）。--clock は時計をつけたまま（🏁 の確かめの窓も通る）
//   node tools/guest-one-walk.js --size 360x560   … 低い画面・横にしたスマホ（740x360）で通す。**通った画面の、押せる物が全部「指の届く所」にあるか**も見る（落とし穴62）。写真は、届かない物がある画面だけ
//
// 通すモードは、画面から読む（「1台で遊ぶ」の一覧で主ボタンが押せるゲーム × 「どう遊ぶ？」に出る札）。名前の一覧は持たない。
// 見る所：①ログインの画面が1度も出ない ②結果の画面（得点・爆弾の終わり）まで着く ③画面の例外0 ④サーバーに記録が増えていない。
// 記録を頼んで 401 が返るのは、わかっている動き（startMatch・logRound が黙って続ける）なので、例外には数えない。
// 検証用サーバー（tools/dev-server.js）を自分で立てて、終わったら止める。/dev-login は通らない＝本物のゲストのまま。
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { launch, sleep } = require('./cdp.js');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const PORT = +arg('port', 3041), CDP = +arg('cdp', 9341), JOBS = +arg('jobs', 6), ONLY = arg('only', ''), OUT = path.resolve(ROOT, arg('out', '.cache/guest-one')), LAPS = +arg('laps', 0), CLOCK = argv.includes('--clock'), SIZE = arg('size', ''), [幅, 高さ] = (SIZE || '390x844').split('x').map(Number);
const H = 'http://127.0.0.1:' + PORT, 名前 = ['あき', 'びび', 'ちか', 'でん', 'えみ', 'ふう', 'げん', 'はな'], 終わり = ['scr-score', 'scr-bomb-end'];
const 今 = "(document.querySelector('.screen.active')||{}).id", 限り = 110000;

// 画面ごとに、先へ進むボタンを1つ押す（本物の画面のボタンだけ）。長押しは pointerdown を入れて、本物の長さだけ待つ
const 進める = `(function(){
  var id = ${今}, d = document, vis = function(e){ return !!e && !e.disabled && e.offsetParent !== null; }, q = function(s){ return Array.prototype.filter.call(d.querySelectorAll('#' + id + ' ' + s), vis)[0]; }, any = function(s){ return Array.prototype.filter.call(d.querySelectorAll(s), vis)[0]; };   // any は、画面の外に置いてある重なり（3択・だれが正解）
  var tap = function(e){ if (e) e.click(); return !!e; }, hold = function(e){ if (e && Date.now() - (window.__held || 0) > 2500) { window.__held = Date.now(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } };
  var ui = Array.prototype.filter.call(d.querySelectorAll('.ui-layer .ui-panel [data-ui="ok"]'), vis)[0]; if (ui) { tap(ui); return id; }
  var clock = d.getElementById('timerEnableToggle'); if (!window.__clock && id === 'scr-set-timer' && clock && clock.classList.contains('on')) { tap(clock); return id; }   // 時計なし（3分待たないため。終わりは 🏁）
  if (id === 'scr-mode-rules') tap(q('#rulesStartBtn'));
  else if (id === 'scr-ready') hold(q('#holdBtn'));
  else if (id === 'scr-nightfall') tap(q('#nfNextBtn'));
  else if (id === 'scr-wolf-pass') tap(q('#wolfRevealBtn')) || tap(q('#wolfRolePickGrid button[data-wwpick]')) || tap(q('#wolfVoteGrid button')) || tap(q('#wolfNextRevealBtn'));
  else if (id === 'scr-wolf-gather') tap(q('#wolfTallyBtn'));
  else if (id === 'scr-wolf-result') tap(q('#wolfResultNextBtn'));
  else if (id === 'scr-wr-pass') tap(q('#wrRevealBtn')) || tap(q('#wrVoteOkBtn')) || tap(q('#wrChoiceGrid button[data-choice]')) || tap(q('#wrNextBtn'));
  else if (id === 'scr-wr-day') hold(q('#wrToVoteBtn'));
  else if (id === 'scr-wr-gather') tap(q('#wrTallyBtn'));
  else if (id === 'scr-wr-result') tap(q('#wrResultNextBtn'));
  else if (id === 'scr-bomb-play') tap(any('#bombWireChoices .pk-btn')) || tap(q('#bombWireList .bomb-wire-btn:not(.solved)'));
  else if (id === 'scr-topic-pass') tap(q('.btn-main')) || tap(q('button'));
  else if (id === 'scr-play') {
    if (q('#wolfDiscussBtn')) hold(q('#wolfDiscussBtn'));
    else if (any('#pickerGrid button[data-id]')) { tap(any('#pickerGrid button[data-id]')); window.__ok = (window.__ok || 0) + 1; }
    else if ((window.__ok || 0) >= 1 + (window.__turn || 0) % 2 && q('#endRoundBtn')) tap(q('#endRoundBtn'));      // 当てる数は1つと2つを行き来する（いつも同じだと、勝ち抜きの最後の2人が、ずっと同点になる）
    else if (q('#btnCorrect') && (d.getElementById('topicName') || {}).textContent !== '-') { tap(q('#btnCorrect')); if (!any('#pickerGrid button[data-id]')) window.__ok = (window.__ok || 0) + 1; }   // 当てる側が1人の時は、だれが当てたかを聞かれない（指示82）
  }
  else if (id === 'scr-reveal') { if (window.__ok) { window.__ok = 0; window.__turn = (window.__turn || 0) + 1; } tap(q('.btn-main')) || tap(q('button')); }
  else tap(q('[data-wiz-next]')) || (/^scr-(set|setup)/.test(id) && tap(q('.btn-main')));
  return id;
})()`;

// 見えている押せる物のうち、指で送っても画面の中に来ない物。送る＝overflow が auto か scroll の親か、ページそのもの。（ほかの物の下になっている物は数えない：窓が出ている間は、後ろのボタンが全部そうなる）
const 届かない = `(function(){
  var id = ${今}, scr = document.getElementById(id); if (!scr) return [];
  var root = document.scrollingElement, can = function(p){ var s = getComputedStyle(p); return p === root || p === document.body ? !/hidden|clip/.test(getComputedStyle(root).overflowY + getComputedStyle(document.body).overflowY) : /auto|scroll/.test(s.overflowY); };
  return Array.prototype.filter.call(document.querySelectorAll('button,[role="button"],a[href],input,select'), function(e){
    if (e.disabled || e.offsetParent === null || e.closest('[inert]') || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity === 0) return false; var r0 = e.getBoundingClientRect(); return r0.width > 4 && r0.height > 4;
  }).map(function(e){
    var ch = [], p = e; while ((p = p.parentElement)) ch.push([p, p.scrollTop, p.scrollLeft]);
    e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    var stuck = ch.some(function(c){ return Math.abs(c[0].scrollTop - c[1]) > 1 && !can(c[0]); }), r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    ch.forEach(function(c){ c[0].scrollTop = c[1]; c[0].scrollLeft = c[2]; });
    return stuck || x < 0 || x > innerWidth || y < 0 || y > innerHeight ? id + '：画面の外「' + (e.id ? '#' + e.id + ' ' : '') + (e.getAttribute('aria-label') || e.textContent || e.placeholder || e.className || '').replace(/\\s+/g, ' ').trim().slice(0, 24) + '」' : '';
  }).filter(Boolean);
})()`;

(async () => {
  const 見た = new Map();      // 届かない物 → はじめて見つけたモード
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if ((await fetch(H + '/')).ok) break; } catch (e) { /* まだ */ } }
  const db = require('../db.js'), 数 = () => db.prepare('SELECT COUNT(*) AS n FROM matches').get().n, 前 = 数();
  const br = await launch({ port: CDP }); let bad = 0;
  async function 端末(name) {
    const d = await br.newDevice(name, { width: 幅, height: 高さ, mobile: true, deviceScaleFactor: 1 });
    await d.go(H + '/js/version.js'); await d.ev("(localStorage.setItem('acac-safety-seen','1'),localStorage.setItem('acac-app-prefs',JSON.stringify({fxSpeed:'skip'})),1)");
    await d.go(H + '/'); await d.until(今 + "==='scr-v2-home'", 20000, '入口');
    await d.click('#scr-v2-home [data-home-act="one"]'); await d.until(今 + "==='scr-v2-pick'", 8000, 'ゲームをえらぶ'); return d;
  }
  /** 一覧の札 → 「このゲームにする」→（ゲームをえらぶ）→ 名前 → 「どう遊ぶ？」。着いた画面の札の並びを返す */
  async function どう遊ぶ(d, home, game) {
    await d.click('#scr-v2-pick [data-home-id="' + home + '"]'); await sleep(400);
    if (!(await d.ev("!!document.querySelector('#scr-v2-pick [data-home-act=\"pick-go\"]')"))) return null;
    await d.click('#scr-v2-pick [data-home-act="pick-go"]');
    for (let i = 0; i < 40; i++) {
      await sleep(250); const at = await d.ev(今);
      if (at === 'scr-login') throw new Error('ログインを頼まれた');
      if (at === 'scr-mode') return { modes: await d.ev("Array.from(document.querySelectorAll('#modeCards [data-id]')).filter(function(c){return !c.classList.contains('is-off')&&c.offsetParent}).map(function(c){return c.dataset.id})") };
      if (at === 'scr-game') { const g = await d.ev("Array.from(document.querySelectorAll('#gameCards [data-home-opt]')).filter(function(c){return c.offsetParent}).map(function(c){return c.dataset.homeOpt})"); if (!game) return { games: g }; await d.ev('(document.querySelector(\'#gameCards [data-home-opt="' + game + '"]\').click(),document.getElementById("gameNextBtn").click(),1)'); }
      if (at === 'scr-setup') await d.ev(`(function(){ var N=${JSON.stringify(名前)}, L=function(){return document.querySelectorAll('#scr-setup input.draft-name')}; for(var i=0;i<12&&L().length<N.length;i++) document.getElementById('playerPlusBtn').click(); N.forEach(function(n,i){ var e=L()[i]; if(e){ e.value=n; e.dispatchEvent(new Event('input',{bubbles:true})); } }); document.getElementById('setupNextBtn').click(); return 1; })()`);
      if (at === 'scr-play-way') await d.ev("(function(){ var b=document.querySelector('#scr-play-way [data-way=\"handoff\"],#scr-play-way [data-way]'); if(b) b.click(); return 1; })()");
    }
    throw new Error('「どう遊ぶ？」に着かない（' + await d.ev(今) + '）');
  }
  async function 通す(t) {
    const t0 = Date.now(), d = await 端末(t.mode); let 道 = [];
    try {
      await どう遊ぶ(d, t.home, t.game);
      await d.ev('(document.querySelector(\'#modeCards [data-id="' + t.mode + '"]\').click(),1)'); await sleep(200); await d.click('#modeNextBtn');
      let at = '', 周 = 0;
      await d.ev('(window.__clock=' + CLOCK + ',1)');
      while (Date.now() - t0 < 限り * Math.max(1, LAPS)) {
        if (SIZE) { const L = (await d.ev(届かない)).filter((x) => !見た.has(x)); if (L.length) { L.forEach((x) => 見た.set(x, t.mode)); await d.shot(path.join(OUT, SIZE + '-' + t.mode + '-' + 見た.size + '.jpg')); } }
        at = await d.ev(進める); if (道[道.length - 1] !== at) 道.push(at);
        if (LAPS && at === 'scr-score') {
          周++; await sleep(1500); await d.shot(path.join(OUT, t.mode + '-' + 周 + '-score.jpg'));
          await d.click('#toNextBtn'); await d.until(今 + "==='scr-next'", 5000, 'つぎは？'); await sleep(700); await d.shot(path.join(OUT, t.mode + '-' + 周 + '-next.jpg'));
          道.push('scr-next');
          if (周 >= LAPS) break;
          await d.ev('(window.__ok=0,window.__held=0,1)'); await d.click('#scr-next [data-next="again"]'); await sleep(600); continue;
        }
        if (at === 'scr-login' || 終わり.indexOf(at) !== -1) break;
        await sleep(300);
      }
      await sleep(900); await d.shot(path.join(OUT, t.mode + '.jpg'));
      const 例外 = d.logs.filter((x) => !/401/.test(JSON.stringify(x))), ok = 終わり.indexOf(at) !== -1 && !例外.length; if (!ok) bad++;
      console.log((ok ? '  ✅ ' : '  ❌ ') + t.home + '／' + t.mode + ' → ' + at + '（' + Math.round((Date.now() - t0) / 1000) + '秒）' + (ok ? '' : ' 道：' + 道.slice(-8).join('→') + ' ' + JSON.stringify(例外).slice(0, 400)));
    } catch (e) { bad++; console.log('  ❌ ' + t.home + '／' + t.mode + '：' + e.message); await d.shot(path.join(OUT, t.mode + '.jpg')).catch(() => {}); }
    await d.go('about:blank').catch(() => {});
  }
  try {
    const d = await 端末('list'), homes = await d.ev("Array.from(document.querySelectorAll('#scr-v2-pick [data-home-id]')).map(function(c){return c.dataset.homeId})"), 仕事 = [], 部屋だけ = [];
    for (const home of homes) {
      const r = await どう遊ぶ(await 端末('l-' + home), home);
      if (!r) { 部屋だけ.push(home); continue; }
      const games = r.games || [null];
      for (const g of games) { const m = g ? await どう遊ぶ(await 端末('l-' + home + g), home, g) : r; m.modes.forEach((mode) => 仕事.push({ home, game: g, mode })); }
    }
    const やる = 仕事.filter((t) => !ONLY || ONLY.split(',').indexOf(t.mode) !== -1);
    console.log('■ 1台で遊べるモード ' + 仕事.length + '（みんなのスマホだけ：' + 部屋だけ.join('・') + '）。' + 名前.length + '人・ログインなし');
    const 列 = やる.slice(); await Promise.all(Array.from({ length: JOBS }, async () => { while (列.length) await 通す(列.shift()); }));
    見た.forEach((m, x) => { bad++; console.log('  ❌ 指が届かない（' + SIZE + '・' + m + '）' + x); });
    const 増えた = 数() - 前; if (増えた) bad++;
    console.log((増えた ? '  ❌ ' : '  ✅ ') + 'サーバーに記録が増えていない（' + 増えた + '件）'); if (!やる.length) bad++;
  } finally { await br.close(); srv.kill(); }
  console.log(bad ? '\n❌ ' + bad + '件' : '\n✅ 全部、結果まで通った　写真：' + OUT); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('❌ 止まった：', e.message); process.exit(1); });
