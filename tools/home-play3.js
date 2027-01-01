#!/usr/bin/env node
// tools/home-play3.js — 文化祭の3本（みんなと同じ・ぴったり10秒・そろえて発射）を、ふだんの部屋で、テスト中ではないアカウントの
// 進行役と参加者2人（本物の Chrome・3台）で、「ゲームをえらぶ」から結果まで遊ぶ（指示71-3 の門）
//
//   node tools/home-play3.js [--port 3311] [--cdp 9711] [--only onaji,pittari,soroe] [--out DIR]
//   node tools/home-play3.js --size 360x560   … スマホ3台を、低い画面・横にしたスマホ（740x360）にする。通った画面の、押せる物が全部「指の届く所」にあるかも見る（tools/reach.js・落とし穴62）
//   node tools/home-play3.js --only bomb          … クイズ解除（協力版）。ルールと準備OK・解除中・結果・つぎは？まで（指示79 束3）
//   どの本も、通った画面の中に**前の見た目の画面が無い**ことを見る（扉と、クイズ解除の設定 scr-set-* はのぞく）
//   node tools/home-play3.js --only qhaya,qnear   … クイズ王の2本（まだテスト中なので、進行役の画面だけ検査の窓で一覧に並べる）
//
// 指示79 1-1：「どう遊ぶ？」では、見えている先頭のボタン（modeNextBtn）を押す。前は「おまかせで始める」を押していたので、
// 「つぎへ（設定）」の先に関係ない設定が5枚出ることに、だれも気づかなかった。通った画面に scr-set- があれば NG//
// 検証用サーバー（tools/dev-server.js）は **FES_OWNER を検証ユーザー以外にして**立てる。/dev-login の検証ユーザー（kensho34）は
// ふだんは係（テスト中の札が見える）なので、そのままだと「テスト中ではないアカウント」にならない。
// ゲームごとに新しい3台で部屋を作る（前の部屋の続きの道に迷わない）。ゲームの中は tools/fes-soak.js と同じ押し方で、適当に押す。
// 写真と記録.json は docs/監査_指示71/home-play3/（git に入れない）。検証の Chrome は音を消してある（tools/cdp.js）

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { launch, sleep } = require('./cdp');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const SIZE = arg('size', ''), [幅, 高さ] = (SIZE || '390x844').split('x').map(Number), { 届かない } = require('./reach.js');
const PORT = Number(arg('port', 3311)), CDP = Number(arg('cdp', 9711));
const ONLY = String(arg('only', 'onaji,pittari,soroe')).split(',');
const OUT = path.resolve(arg('out', path.join(__dirname, '..', 'docs', '監査_指示71', 'home-play3')));
const { 測る: 歯車を測る } = require('./tv-gear-shot');
const クイズ王 = ['qhaya', 'qnear'];
fs.mkdirSync(OUT, { recursive: true });
const 記録 = { ゲーム: {} };
const log = (...a) => console.log('・' + a.join(' '));

const 押す = (d, sel) => d.ev('(function(){var b=document.querySelector(' + JSON.stringify(sel) + ');if(b&&!b.disabled){b.click();return true;}return false;})()');
const 遊ぶ = "(function(){var s=(document.querySelector('.screen.active')||{}).id, q=function(x){return [].filter.call(document.querySelectorAll(x),function(b){return !b.disabled && b.offsetParent;});}, pick=function(x){var a=q(x);return a[Math.floor(Math.random()*a.length)];};" +
  // 「はじめてですね」と聞かれたら：参加者1だけ「見る」、ほかは「いらない」
  "if(s==='scr-rt-rules'){var ask=document.querySelector('.ui-layer [data-ui=\"'+(window.__見る?'ok':'cancel')+'\"]'); if(ask){ask.click();return 'tut-ask';} var ok=document.getElementById('rtRulesOkBtn'); if(ok&&!ok.disabled&&ok.offsetParent){ok.click();return 'ready';} return s;}" +
  "if(s==='scr-v2-onaji'){var a=pick('#scr-v2-onaji [data-onaji-pick]'); if(a&&Math.random()<0.6){a.click();return 'onaji';} return s;}" +
  "if(s==='scr-v2-pittari'){var b=pick('#scr-v2-pittari [data-pt-stop]'); if(b&&Math.random()<0.3){b.click();return 'stop';} return s;}" +
  "if(s==='scr-v2-soroe'){var f=pick('#scr-v2-soroe [data-so-fire]'); if(f&&Math.random()<0.35){f.click();return 'fire';} return s;}" +
  "if(s==='scr-v2-qhaya'){var h=pick('#scr-v2-qhaya [data-qh-pick]'); if(h&&Math.random()<0.6){h.click();return 'qhaya';} return s;}" +
  "if(s==='scr-v2-qnear'){var nk=pick('#scr-v2-qnear [data-qn-key]'), ok2=q('#scr-v2-qnear [data-qn-go]')[0]; if(ok2&&Math.random()<0.4){ok2.click();return 'qnear-send';} if(nk){nk.click();return 'qnear';} return s;}" +
  // クイズ解除（ふだんの部屋の協力版）：3択が出ていれば答え、なければ空いているコードを1本
  "if(s==='scr-v2-fes-lobby'){var c3=pick('#scr-v2-fes-lobby .v2-qsheet.is-open [data-fes-ans]'); if(c3){c3.click();return 'bomb-ans';} var ce=pick('#scr-v2-fes-lobby [data-fes-cell]'); if(ce){ce.click();return 'bomb-cell';} return s;}" +
  "return s;})()";
// 出た画面を、一瞬の物もぜんぶ覚える（200ms ごとの見回りでは、すぐ消える画面を見のがす）
const 画面を覚える = "(function(){ if(window.__見た) return 1; window.__見た={}; var f=function(){ [].forEach.call(document.querySelectorAll('.screen.active'),function(s){ window.__見た[s.id]=s.classList.contains('v2'); }); }; f(); new MutationObserver(f).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']}); return 1; })()";
const 前の見た目 = "Object.keys(window.__見た||{}).filter(function(k){ return !window.__見た[k] && k!=='scr-door' && k.indexOf('scr-set-')!==0; })";

async function サーバー() {
  const out = fs.openSync(path.join(OUT, 'server.log'), 'w');
  // テスト中ではない：係は検証ユーザーとちがう名前にする（だれもその名前でログインしない）
  const child = spawn(process.execPath, [path.join(__dirname, 'dev-server.js')], {
    env: Object.assign({}, process.env, { PORT: String(PORT), FES_OWNER: 'not-a-real-owner-71', FES_STAFF: '' }), stdio: ['ignore', out, out] });
  const base = 'http://localhost:' + PORT;
  let up = false;
  for (let i = 0; i < 80 && !up; i++) { await sleep(250); try { up = (await fetch(base + '/')).ok; } catch (e) {} }
  if (!up) throw new Error('検証用サーバーが立ちません');
  return child;
}
async function 開く(d, base, url) {
  await d.go(base + '/');
  await d.ev("(function(){ localStorage.setItem('acac-app-prefs', JSON.stringify({fxSpeed:'skip'})); localStorage.setItem('acac-safety-seen','1'); return 1; })()");
  await d.go(base + url);
  await d.until("(document.querySelector('.screen.active')||{}).id && (document.querySelector('.screen.active')||{}).id !== 'scr-door'", 10000, '扉が開く');
}

async function 一本(b, id) {
  const r = { 進み: [] };
  const hb = 'http://localhost:' + PORT, gb = 'http://127.0.0.1:' + PORT;
  const host = await b.newDevice('進行役-' + id, { width: 幅, height: 高さ, mobile: true, deviceScaleFactor: 2 });
  const g1 = await b.newDevice('参加者1-' + id, { width: 幅, height: 高さ, mobile: true, deviceScaleFactor: 2 });
  const g2 = await b.newDevice('参加者2-' + id, { width: SIZE ? 幅 : 375, height: SIZE ? 高さ : 667, mobile: true, deviceScaleFactor: 2 });
  const tv = await b.newDevice('TV-' + id, { width: 1280, height: 720, mobile: false, deviceScaleFactor: 1 });
  const 端末 = [host, g1, g2, tv];
  const 見る = async () => { if (SIZE) for (const d of [host, g1, g2]) for (const x of await d.ev(届かない).catch(() => [])) if (!(r.届かない || (r.届かない = [])).includes(x)) { r.届かない.push(x); await d.shot(path.join(OUT, id + '-' + SIZE + '-届かない' + r.届かない.length + '.png')); } };
  try {
    await host.go(hb + '/dev-login');
    await 開く(host, hb, '/');
    await host.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-home'", 8000, '入口');
    r.テスト中ではない = await host.ev("(function(){ var p = window.homeProbe(); return !p.testing || p.testing.length === 0; })()").catch(() => null);
    await 押す(host, '#scr-v2-home [data-home-act="make"]');
    await host.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 8000, '部屋ができて待合');
    const code = await host.ev("document.querySelector('#scr-v2-room .v2-ecode b').textContent");
    let k = 0;
    for (const g of [g1, g2]) {
      await 開く(g, gb, '/?room=' + code);
      await g.until("!!document.querySelector('#scr-v2-join [data-home-name]')", 8000, 'QR から名前の画面');
      await g.ev("(function(){var i=document.querySelector('#scr-v2-join [data-home-name]'); i.value=" + JSON.stringify(['ひろ', 'みさ'][k++]) + "; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()");
      await 押す(g, '#scr-v2-join [data-home-act="join-go"]');
      await g.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 8000, '参加者が待合に入る');
    }
    // TV も入る（指示79 1-2：本物の部屋の TV で、⚙ が字・時計にかからないかを、遊んでいる間ずっと測る）
    await 開く(tv, gb, '/tv');
    await tv.until("!!document.querySelector('#scr-v2-join [data-home-code]')", 10000, 'TV のコードの画面');
    await tv.ev("(function(){var i=document.querySelector('#scr-v2-join [data-home-code]'); i.value=" + JSON.stringify(code) + "; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()");
    await sleep(200); await 押す(tv, '#scr-v2-join [data-home-act="code-go"]');
    await tv.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room-tv'", 10000, 'TV が待合に入る');
    for (const d of 端末) await d.ev(画面を覚える);
    await g1.ev('(window.__見る=true,1)');
    const 札 = クイズ王.includes(id) ? 'quizou' : id === 'bomb' ? 'bakudan' : id;
    // ゲームをえらぶ → その札 → このゲームにする
    await 押す(host, '#scr-v2-room [data-home-act="room-pick"]');
    await host.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-pick'", 8000, '一覧');
    if (札 === 'quizou') await host.ev("(window.shelfShowProbe.showAll(true),1)");   // まだテスト中（1-4 はくまくんの返事待ち）
    r.一覧にある = await host.ev("!!document.querySelector('#scr-v2-pick [data-home-id=\"" + 札 + "\"]')");
    r.テスト中の印 = await host.ev("!!document.querySelector('#scr-v2-pick [data-home-id=\"" + 札 + "\"] [data-home-testing]')");
    await host.shot(path.join(OUT, id + '-01-一覧.png'));
    await 見る();
    await host.tap('#scr-v2-pick [data-home-id="' + 札 + '"] .v2-tile');
    await host.until("document.querySelector('#scr-v2-pick [data-home-ov]').classList.contains('is-open')", 4000, 'ページが開く');
    await host.shot(path.join(OUT, id + '-02-ページ.png'));
    await 見る();
    await 押す(host, '#scr-v2-pick [data-home-act="pick-go"]');
    r.設定 = [];
    for (let i = 0; i < 30; i++) {
      const s = await host.screen();
      await 見る();
      if (/^scr-set-/.test(s) && !r.設定.includes(s)) r.設定.push(s);
      if (s === 'scr-game') { await 押す(host, '#gameCards [data-home-opt="' + id + '"]'); await sleep(80); await 押す(host, '#gameNextBtn'); }
      else if (s === 'scr-mode') {
        r.ボタン = await host.ev("['modeNextBtn','modeAutoBtn'].map(function(i){return document.getElementById(i);}).filter(function(e){return e.offsetParent;}).map(function(e){return e.textContent.trim();}).join('／')");
        if (id === 'bomb') { await 押す(host, '#modeCards [data-id="bomb-coop"]'); await sleep(80); }
        await host.shot(path.join(OUT, id + '-03-どう遊ぶ.png'));
        await 押す(host, '#modeNextBtn');
      }
      else if (/^scr-set-/.test(s)) await 押す(host, '#' + s + ' [data-wiz-next]');
      else if (s === 'scr-mode-rules') await 押す(host, '#rulesStartBtn');
      else if (s === 'scr-rt-rules' || /^scr-v2-(onaji|pittari|soroe|qhaya|qnear|fes-lobby)$/.test(s)) break;
      await sleep(200);
    }
    // 遊ぶ：3台とも、結果（進行役に「つぎは？」）が出るまで
    // ルールと準備OK（指示79 束3）：進行役と参加者と TV
    await g1.until("(document.querySelector('.screen.active')||{}).id==='scr-rt-rules'", 8000, '参加者にルール');
    await tv.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-fes-tv'", 8000, 'TV にルール');
    r.準備 = await g1.ev("[].map.call(document.querySelectorAll('#scr-rt-rules .v2-btn'),function(b){return b.offsetParent && !b.closest('.v2-sheet') ? b.textContent.trim() : '';}).filter(Boolean).join('／')");
    r.TVの帯 = await tv.ev("(document.querySelector('#scr-v2-fes-tv .v2-tband')||{}).textContent");
    await sleep(5000);   // 「進行役がえらびました」の幕が消えるまで
    await host.shot(path.join(OUT, id + '-04-ルール-進行役.png')); await g2.shot(path.join(OUT, id + '-04-ルール-参加者.png')); await tv.shot(path.join(OUT, id + '-04-ルール-TV.png'));
    const t0 = Date.now();
    let 結果 = false, 見た = new Set();
    r.TV = { 測った: 0, 重なり: [], 画面: [] };
    while (Date.now() - t0 < 300000) {
      const m = await tv.ev(歯車を測る).catch(() => null);
      if (m && /-tv$/.test(m.画面 || '') && m.gear.w) {
        r.TV.測った++; if (!r.TV.画面.includes(m.画面)) r.TV.画面.push(m.画面);
        const 字 = m.重なり.filter((x) => x.kind === '字' || x.kind === '時計' || x.kind === 'QR');
        if (字.length && r.TV.重なり.length < 5) { r.TV.重なり.push(字[0].kind + '「' + 字[0].what + '」'); await tv.shot(path.join(OUT, id + '-TV-重なり' + r.TV.重なり.length + '.png')); }
        if (r.TV.測った === 8) await tv.shot(path.join(OUT, id + '-05-TV.png'));
      }
      await 見る();
      for (const d of [host, g1, g2]) { const x = await d.ev(遊ぶ).catch(() => 'err'); 見た.add(d.name.split('-')[0] + ':' + x); }
      if (id === 'bomb' && !r.教え方) { r.教え方 = await g1.ev("(function(){var t=document.querySelector('.tut-root'); return t && !t.hidden ? (t.querySelector('.tut-word')||{}).textContent : null; })()"); if (r.教え方) await g1.shot(path.join(OUT, id + '-06-教え方.png')); }
      if (await host.ev("!!document.querySelector('.screen.active [data-v2game-act=\"again\"]')")) { 結果 = true; break; }
      await sleep(250);
    }
    r.結果まで = 結果;
    r.秒 = Math.round((Date.now() - t0) / 1000);
    r.通った画面 = [...見た].filter((x) => !/err/.test(x)).sort();
    if (id === 'bomb') { await sleep(7000); r.残った教え方 = await g1.ev("(function(){var t=document.querySelector('.tut-root'); return !!(t && !t.hidden); })()"); }   // 終わりの演出の幕が上がるまで
    r.参加者も結果 = await Promise.all([g1, g2].map((g) => g.ev("(function(){var a=document.querySelector('.screen.active'); return a ? a.id + (a.querySelector('.v2-oph') ? ':結果' : '') : null; })()")));
    for (const [n, d] of [['進行役', host], ['参加者1', g1], ['参加者2', g2]]) await d.shot(path.join(OUT, id + '-09-結果-' + n + '.png'));
    await tv.shot(path.join(OUT, id + '-09-結果-TV.png'));
    r.結果のボタン = await host.ev("[].map.call(document.querySelectorAll('.screen.active .v2-in .v2-btn'),function(b){return b.offsetParent ? b.textContent.trim() : '';}).filter(Boolean).join('／')");
    // つぎは？ まで
    await sleep(2500); await 押す(host, '.screen.active [data-v2game-act="again"]');
    await host.until("(document.querySelector('.screen.active')||{}).id==='scr-next'", 6000, 'つぎは？');
    await host.shot(path.join(OUT, id + '-10-つぎは.png'));
    await 見る();
    r.つぎは = true;
    r.前の見た目 = {};
    for (const d of 端末) { const 前 = await d.ev(前の見た目); if (前.length) r.前の見た目[d.name.split('-')[0]] = 前; }
    r.例外 = [].concat(...端末.map((d) => d.logs.map((l) => d.name + '：' + l)));
  } catch (e) {
    r.失敗 = String(e && e.message || e);
    for (const d of 端末) { try { await d.shot(path.join(OUT, id + '-99-失敗-' + d.name + '.png')); } catch (x) {} }
  } finally {
    for (const d of 端末) { try { await d.close(); } catch (e) {} }
  }
  return r;
}

(async () => {
  const child = await サーバー();
  const b = await launch({ port: CDP });
  let ok = true;
  try {
    for (const id of ONLY) {
      const r = await 一本(b, id);
      記録.ゲーム[id] = r;
      const good = !r.失敗 && !(r.届かない || []).length && !r.残った教え方 && r.一覧にある && r.つぎは && !Object.keys(r.前の見た目 || {}).length && (id === 'bomb' || (!(r.設定 || []).length && r.ボタン === 'これで遊ぶ')) && r.TV && r.TV.測った > 0 && !r.TV.重なり.length && (!r.テスト中の印 || クイズ王.includes(id)) && r.テスト中ではない && r.結果まで && !(r.例外 || []).length;
      if (!good) ok = false;
      log(id, good ? 'OK' : 'NG', JSON.stringify({ 届かない: r.届かない, 失敗: r.失敗, 前の見た目: r.前の見た目, 準備: r.準備, 教え方: r.教え方, TVの帯: r.TVの帯, 結果のボタン: r.結果のボタン, つぎは: r.つぎは, ボタン: r.ボタン, 設定: r.設定, TV: r.TV, テスト中ではない: r.テスト中ではない, 一覧にある: r.一覧にある, テスト中の印: r.テスト中の印, 結果まで: r.結果まで, 秒: r.秒, 参加者: r.参加者も結果, 例外: (r.例外 || []).length, 失敗: r.失敗 }));
    }
  } finally {
    fs.writeFileSync(path.join(OUT, '記録.json'), JSON.stringify(記録, null, 2));
    await b.close(); child.kill();
    console.log(ok ? '通しおわり（' + ONLY.length + '本とも結果まで）' : '通しに NG あり（記録.json）');
    process.exit(ok ? 0 : 1);
  }
})();
