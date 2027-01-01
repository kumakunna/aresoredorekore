// tools/room-walk.js — 部屋で遊ぶ全部のモードを、スマホ4台（進行役＋3人）で、でたらめに押しながら通す（落とし穴62・2027-01-02）
//
//   node tools/room-walk.js --size 360x560          … 低い画面で全部。1モード 20〜90秒
//   node tools/room-walk.js --size 740x360 --only wolf-rt,auction   … 横にしたスマホで、名前のものだけ
//   node tools/room-walk.js --list                  … モードの名前だけ
//   --sec 70（1モードの長さ）・--out .cache/room-walk・--port・--cdp・--seed
//
// 見る物：**4台の、通った画面の押せる物が全部「指の届く所」にあるか**（tools/reach.js）と、例外が出ないか。
// 勝ち負けまで行かなくてもよい（「つぎは？」が出たらそこで終わり、出なければ --sec で切る）。結果まで通すのは home-play3.js と guest-one-walk.js。
// 押すのは、出ているボタンをでたらめに1つ。出る・とじる・⚙・もどる・ログイン・TV にする は押さない。
'use strict';
const path = require('path'), { spawn } = require('child_process'), { launch, sleep } = require('./cdp.js'), { 届かない } = require('./reach.js');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const PORT = +arg('port', 3049), CDP = +arg('cdp', 9349), SIZE = arg('size', '390x844'), [幅, 高さ] = SIZE.split('x').map(Number), ONLY = arg('only', ''), SEC = +arg('sec', 70), OUT = path.resolve(ROOT, arg('out', '.cache/room-walk'));
const hb = 'http://localhost:' + PORT, gb = 'http://127.0.0.1:' + PORT, 名 = ['ひろ', 'みさ', 'けん'];
let seed = +arg('seed', 1); const 乱 = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const 画面 = "(document.querySelector('.screen.active')||{}).id";
const 用意 = "(function(){ localStorage.setItem('acac-app-prefs', JSON.stringify({fxSpeed:'skip'})); localStorage.setItem('acac-safety-seen','1'); return 1; })()";
// 上に出ている物（たずねる枠・シート・3択）があればその中から、無ければ画面の中から1つ。長押しの物は pointerdown も入れる
const 押す = (x) => `(function(){ var vis=function(e){ return !e.disabled && e.offsetParent!==null && getComputedStyle(e).visibility!=='hidden' && !e.closest('[inert]'); }, no=/とじる|閉じる|やめる|出る|もどる|戻る|設定|ログイン|TV|くわしく|共有|コピー|えらび直す|あとで|着替|アイコン|二つ名|アルバム|感想|ガチャ|ひとこと|終わりにする|中止|一覧/;
  var ask=document.querySelector('.ui-layer [data-ui="cancel"], .ui-layer [data-ui="ok"]'); if(ask && vis(ask)){ ask.click(); return 'ask'; }
  var pools=['.v2-sheet.is-open button','.screen.active button:not(.v2-cbtn),.screen.active [role=button]','body > div:not(.app) button'], L=[]; for(var i=0;i<pools.length && !L.length;i++) L=[].filter.call(document.querySelectorAll(pools[i]),function(b){ return vis(b) && !no.test((b.getAttribute('aria-label')||'')+b.textContent); });
  if(!L.length) return ''; var b=L[Math.floor(${x}*L.length)]; b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); b.click(); setTimeout(function(){ b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); }, 900); return (b.id||b.textContent||'').replace(/\\s+/g,' ').trim().slice(0,14); })()`;

async function 部屋(b, tag) {
  const mk = (n) => b.newDevice(n + tag, { width: 幅, height: 高さ, mobile: true, deviceScaleFactor: 1 }), host = await mk('進行役'), gs = []; for (const n of 名) gs.push(await mk(n));
  await host.go(hb + '/dev-login'); await host.ev(用意); await host.go(hb + '/'); await host.until(画面 + "==='scr-v2-home'", 9000, '入口');
  await host.click('#scr-v2-home [data-home-act="make"]'); await host.until(画面 + "==='scr-v2-room'", 9000, '部屋');
  const code = await host.ev("document.querySelector('#scr-v2-room .v2-ecode b').textContent");
  for (let i = 0; i < gs.length; i++) { const g = gs[i]; await g.go(gb + '/robots.txt'); await g.ev(用意); await g.go(gb + '/?room=' + code); await g.until("!!document.querySelector('#scr-v2-join [data-home-name]')", 9000, '名前'); await g.ev("(function(){var i=document.querySelector('#scr-v2-join [data-home-name]'); i.value=" + JSON.stringify(名[i]) + "; i.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()"); await g.click('#scr-v2-join [data-home-act="join-go"]'); await g.until(画面 + "==='scr-v2-room'", 9000, '待合'); }
  return [host].concat(gs);
}
/** 進行役が、その札 → 遊び → モード まで進む。{opts, modes} は、えらべる物の一覧（一覧を作る時） */
async function えらぶ(host, home, opt, mode, 見る) {
  await host.click('#scr-v2-room [data-home-act="room-pick"]'); await host.until(画面 + "==='scr-v2-pick'", 8000, '一覧'); await host.ev('(window.shelfShowProbe && window.shelfShowProbe.showAll(true), 1)').catch(() => 0); await sleep(700);
  await host.click('#scr-v2-pick [data-home-id="' + home + '"]'); await sleep(800); await 見る(); const r = { opts: [], modes: [] }; if (!(await host.ev("!!document.querySelector('#scr-v2-pick [data-home-act=\"pick-go\"]')"))) { r.無い = true; return r; }   // 部屋ではえらべない札（1台で遊ぶだけのゲーム）
  await host.click('#scr-v2-pick [data-home-act="pick-go"]');
  for (let i = 0; i < 40; i++) {
    const s = await host.screen(); await 見る();
    if (s === 'scr-game') { r.opts = await host.ev("[].map.call(document.querySelectorAll('#gameCards [data-home-opt]'),function(e){return e.getAttribute('data-home-opt');})"); if (!opt && !mode) return r; if (opt) await host.click('#gameCards [data-home-opt="' + opt + '"]'); await sleep(120); await host.click('#gameNextBtn'); }
    else if (s === 'scr-mode') { r.modes = await host.ev("[].filter.call(document.querySelectorAll('#modeCards [data-id]'),function(e){return e.offsetParent;}).map(function(e){return e.getAttribute('data-id');})"); if (!mode) return r; if (r.modes.includes(mode)) await host.click('#modeCards [data-id="' + mode + '"]'); await sleep(120); await host.click('#modeNextBtn'); }
    else if (/^scr-set/.test(s)) { const ok = await host.ev("(function(){ var b=document.querySelector('#" + s + " [data-wiz-next]')||document.querySelector('#" + s + " .btn-main'); if(b&&b.offsetParent&&!b.disabled){ b.click(); return 1; } return 0; })()"); if (!ok) await sleep(200); }
    else if (s === 'scr-mode-rules') await host.click('#rulesStartBtn'); else if (s === 'scr-rt-rules' || /^scr-(v2-(onaji|pittari|soroe|qhaya|qnear|fes)|rt-)/.test(s)) return r;
    await sleep(260);
  }
  return r;
}

(async () => {
  const sv = spawn('node', ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' }); await sleep(3500);
  const b = await launch({ port: CDP }); let bad = 0; const 見つけた = new Map();
  try {
    // 一覧を作る：札 → 遊び（scr-game）→ モード（scr-mode）
    const 道 = [], ds0 = await 部屋(b, '-一覧'), h = ds0[0]; await h.click('#scr-v2-room [data-home-act="room-pick"]'); await h.until(画面 + "==='scr-v2-pick'", 8000, '一覧'); await h.ev('(window.shelfShowProbe && window.shelfShowProbe.showAll(true), 1)').catch(() => 0); await sleep(600);
    const homes = await h.ev("[].map.call(document.querySelectorAll('#scr-v2-pick [data-home-card][data-home-id]'),function(e){return e.getAttribute('data-home-id');}).filter(function(x,i,a){return a.indexOf(x)===i;})");
    for (const home of homes) {
      const one = async (opt) => { await h.ev("(window.goToScreen('scr-v2-room'),1)"); await sleep(300); return えらぶ(h, home, opt, '', async () => {}).catch((e) => ({ opts: [], modes: [], e: String(e.message).slice(0, 80) })); };
      let r = await one(''); if (r.無い) continue; const opts = r.opts.length ? r.opts : ['']; for (const o of opts) { if (o) r = await one(o); (r.modes.length ? r.modes : ['']).forEach((m) => 道.push([home, o, m])); }
    }
    for (const d of ds0) await d.close();
    if (argv.includes('--list')) { 道.forEach((x) => console.log(x.join(' / '))); }
    else for (const [home, opt, mode] of 道) {
      const id = mode || opt || home; if (ONLY && !ONLY.split(',').some((x) => x === id || x === home)) continue;
      let ds = []; const t0 = Date.now(), 通った = new Set(), L = [];
      try {
        ds = await 部屋(b, '-' + id + SIZE); let n = 0;
        const 見る = async () => { for (const d of ds) for (const x of await d.ev(届かない).catch(() => [])) if (!見つけた.has(x)) { 見つけた.set(x, id); L.push(x); if (++n <= 4) await d.shot(path.join(OUT, SIZE + '-' + id + '-' + n + '.jpg')); } };
        await えらぶ(ds[0], home, opt, mode, 見る); let 終わり = false;
        while (Date.now() - t0 < SEC * 1000 && !終わり) {
          await 見る(); for (const d of ds) { 通った.add(await d.screen()); if (乱() < 0.75) await d.ev(押す(乱())).catch(() => ''); }
          終わり = await ds[0].ev("!!document.querySelector('.screen.active [data-v2game-act=\"again\"]')").catch(() => false); await sleep(160);
        }
        await 見る(); const ex = [].concat(...ds.map((d) => d.logs.filter((x) => /例外/.test(x)))); if (ex.length || L.length) bad++;
        console.log((ex.length || L.length ? '❌ ' : '✅ ') + id + '：' + Math.round((Date.now() - t0) / 1000) + '秒・' + (終わり ? '結果まで' : '途中まで') + '・' + [...通った].filter(Boolean).map((x) => x.replace('scr-', '')).join(',') + [...new Set(ex)].slice(0, 2).map((x) => '\n     ' + x.slice(0, 200)).join('') + L.slice(0, 8).map((x) => '\n     ' + x).join(''));
      } catch (e) { bad++; console.log('❌ ' + id + '：' + String(e.message).slice(0, 200)); for (const d of ds) await d.shot(path.join(OUT, SIZE + '-' + id + '-x' + ds.indexOf(d) + '.jpg')).catch(() => 0); }
      for (const d of ds) await d.close();
    }
  } finally { await b.close(); sv.kill(); }
  console.log(bad ? '直す所のあるモード：' + bad : '全部よし（' + SIZE + '）'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
