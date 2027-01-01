// tools/tab-walk.js — Tab キーだけで、画面の中のボタンを順に回る（落とし穴63・2027-01-02）
//
//   node tools/tab-walk.js            … 入口・ゲームのページ・「ゲームをえらぶ」・部屋・QR から来た人の画面・4本のゲームの中を、スマホの大きさと PC の大きさで
//   --only 入口,pick --n 60 --out .cache/tab-walk
//
// 見る物は2つ。
//   ① 画面ごとずれない：はみ出しを隠している箱（指では送れない）が、焦点のある物を見せようとして送られると、上が切れて下が空き、もどせない
//   ② 見えない物に止まらない：閉じている引き出し・たずねる枠のボタンに止まると、押したつもりのない「はい」が Enter で押せてしまう
// すき通った入力欄（部屋のコードの6つのます の上にのせてある物）は、わざとなので数えない。
// 読み上げ（TalkBack・VoiceOver）の「つぎへ」も、同じ順に同じ所へ行く。検証用サーバーを自分で立てて、終わったら止める。
'use strict';
const path = require('path'), { spawn } = require('child_process'), { launch, sleep } = require('./cdp.js');
const ROOT = path.join(__dirname, '..'), argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : argv[i + 1]; };
const PORT = +arg('port', 3047), CDP = +arg('cdp', 9347), N = +arg('n', 60), ONLY = arg('only', ''), OUT = path.resolve(ROOT, arg('out', '.cache/tab-walk')), B = 'http://localhost:' + PORT;

const 止まった所 = `(function(){
  var p = document.activeElement, shift = [], vis = true, why = '';
  [].slice.call(document.querySelectorAll('*')).forEach(function(e){ if (e.scrollTop > 1 && /hidden/.test(getComputedStyle(e).overflowY)) shift.push((e.id ? '#' + e.id : String(e.className || e.tagName)) + ' が ' + Math.round(e.scrollTop) + 'px'); });
  if (!p || p === document.body || p === document.documentElement) return { f: '', shift: shift };
  var r = p.getBoundingClientRect(), x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = r.top + r.height / 2, t = p; while (t && t !== document.body) { var s = getComputedStyle(t); if (s.visibility === 'hidden' || (+s.opacity === 0 && t.tagName !== 'INPUT')) { why = '見えない（' + (s.visibility === 'hidden' ? 'hidden' : 'すき通っている') + '）'; break; } t = t.parentElement; }
  if (!why && (y < 0 || y > innerHeight)) why = '画面の外'; if (!why && r.width < 2) why = '大きさが無い';
  if (!why) { var h = document.elementFromPoint(x, y); if (h && h !== p && !p.contains(h) && !h.contains(p)) { var c = h.closest('.v2-scrim,.v2-sheet,.v2-dlg,.v2-ov'); if (c) why = '引き出しの下'; } }
  return { f: (p.id ? '#' + p.id : p.getAttribute('data-home-act') || p.getAttribute('data-act') || String(p.className).split(' ')[0] || p.tagName) + '「' + (p.getAttribute('aria-label') || p.textContent || p.placeholder || '').replace(/\\s+/g, ' ').trim().slice(0, 18) + '」', shift: shift, why: why };
})()`;

async function 回る(d, what) {
  const seen = new Set(), bad = [];
  for (let i = 0; i < N; i++) {
    for (const type of ['keyDown', 'keyUp']) await d.cdp('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await sleep(45); const s = await d.ev(止まった所).catch(() => null); if (!s) continue;
    if (s.f) seen.add(s.f);
    const x = s.shift.length ? '画面がずれた：' + s.shift.join('・') + '（' + s.f + '）' : s.why ? s.why + '：' + s.f : ''; if (x && !bad.includes(x)) { bad.push(x); if (bad.length <= 2) await d.shot(path.join(OUT, what.replace(/[^\w぀-ヿ一-龠]/g, '_') + '-' + bad.length + '.jpg')); }
  }
  if (!seen.size) { console.log('－ ' + what + '：まだ無い（止まる所が1つも無い）'); return 0; }
  console.log((bad.length ? '❌ ' : '✅ ') + what + '：' + seen.size + 'か所に止まった' + bad.slice(0, 6).map((x) => '\n     ' + x).join('')); return bad.length;
}

(async () => {
  const sv = spawn('node', ['tools/dev-server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' }); await sleep(3500);
  const b = await launch({ port: CDP }); let bad = 0;
  const 場面 = {
    入口: async (d) => { await d.go(B + '/'); },
    ゲームのページ: async (d) => { await d.go(B + '/?game=kamikiri'); },
    ゲームをえらぶ: async (d) => { await d.go(B + '/dev-login'); await d.go(B + '/'); await d.click('#scr-v2-home [data-home-act="make"]'); await d.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 9000, '部屋'); await sleep(900); await d.click('#scr-v2-room [data-home-act="room-pick"]'); },
    部屋: async (d) => { await d.go(B + '/dev-login'); await d.go(B + '/'); await d.click('#scr-v2-home [data-home-act="make"]'); await d.until("(document.querySelector('.screen.active')||{}).id==='scr-v2-room'", 9000, '部屋'); },
    QRから来た人: async (d) => { await d.go(B + '/?room=ABCDEF'); },
    カミキリ: async (d) => { await d.go(B + '/kamikiri/'); }, ガコン: async (d) => { await d.go(B + '/gakon/'); }, ケタちがい: async (d) => { await d.go(B + '/ketachigai/'); }, まだ詰んでない: async (d) => { await d.go(B + '/tsundenai/'); }
  };
  try {
    for (const [w, h, m] of [[390, 844, true], [1366, 768, false]]) for (const k of Object.keys(場面)) {
      if (ONLY && !ONLY.split(',').includes(k)) continue;
      const d = await b.newDevice(k + w, { width: w, height: h, mobile: m, deviceScaleFactor: 1 });
      try {
        await d.go(B + '/robots.txt'); await d.ev("(function(){ localStorage.setItem('acac-safety-seen','1'); localStorage.setItem('acac-app-prefs', JSON.stringify({fxSpeed:'skip'})); return 1; })()");
        await 場面[k](d);
        await sleep(2200); bad += await 回る(d, k + ' ' + w + 'x' + h);
      } catch (e) { bad++; console.log('❌ ' + k + '：' + String(e.message).slice(0, 160)); }
      await d.close();
    }
  } finally { await b.close(); sv.kill(); }
  console.log(bad ? '直す所：' + bad : '全部よし（画面はずれない・見えない物に止まらない）'); process.exit(bad ? 1 : 0);
})();
