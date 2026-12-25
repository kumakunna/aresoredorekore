// tests/safari-breaks.js — iPhone（Safari）で、文が言葉の途中で折れない（12/25）
//
// Safari の `word-break:keep-all` は、空白と <wbr> でしか折らない（Chrome は「、」のあとや「（」の前でも折る）。
// 新しい見た目の改行は keep-all なので、iPhone では「ぴった／りで止める」のように折れていた。V2.breaks が、Chrome と同じ所に <wbr> を入れる。
// jsdom は字の幅を測れないので、ここでは「入れる所」だけを見る。本当の折れ方は tools/safari-wrap.js（Safari の部品）で測る
'use strict';
const { launch, createRunner, assert, assertEqual, waitScreen } = require('./harness');

(async () => {
  const r = createRunner('safari-breaks：iPhone の改行');
  const t = await launch({ fakeSocket: true, atEntry: true, loggedOut: true }), d = t.doc, V2 = t.win.V2;
  /** 字を1つ置いて、V2.breaks をかけ、切れ目を「｜」で見せる */
  const cut = (html, attr) => { const e = d.createElement('div'); e.className = 'v2'; e.innerHTML = '<p style="word-break:keep-all" ' + (attr || '') + '>' + html + '</p>'; d.body.appendChild(e); V2.breaks(e, true); V2.breaks(e, true); const p = e.firstChild, s = p.innerHTML.replace(/<wbr>/g, '｜').replace(/<span class="v2-nb">(.*?)<\/span>/g, '$1'), h = p.innerHTML.replace(/<wbr>/g, '｜').replace(/<span class="v2-nb">(.*?)<\/span>/g, '[$1]'), x = p.textContent; e.remove(); return { s, x, h }; };   // h：折らないまとまり（.v2-nb）を [ ] で見せる

  await r.test('1 Chrome が折る所と同じ所に、切れ目が入る。字は変わらない・2回かけても増えない', async () => {
    [['心の中で10秒数えて、ぴったりで止める', '心の中で10秒数えて、｜ぴったりで止める'], ['みんなのスマホで遊ぶ（TVがあれば映せる）', 'みんなのスマホで遊ぶ｜（TVがあれば映せる）'], ['もどせません。メモしておいてね', 'もどせません。｜メモしておいてね'],
      ['声を合わせて「せーの」で押す', '声を合わせて｜「せーの」｜で押す'], ['「終わり」。つぎへ', '「終わり」。｜つぎへ'], ['1台でも・みんなでも', '1台でも・｜みんなでも'], ['切れ目の無い文', '切れ目の無い文']]
      .forEach(([a, b]) => { const c = cut(a); assertEqual(c.s, b, a); assertEqual(c.x, a, '字はそのまま：' + a); });
  });
  await r.test('2 行の頭に「、」「）」「っ」「ー」が来る切れ目は、入れない', async () => {
    ['あ、。い', 'え！？っと', 'まって…ー'].forEach((s) => { const x = cut(s).s; assert(!/｜[、。，．！？」』）】・…っゃゅょー]/.test(x), s + ' → ' + x); });
  });
  await r.test('2b iOS 26 の Safari：「 や（ のすぐ後ろと、3,000 の途中で折らせない（2字か、数を1つのまとまりに）。2回かけても増えない・絵文字を割らない', async () => {
    [['声を合わせて「せーの」で押す', '声を合わせて｜[「せ]ーの」｜で押す'], ['1回の遊びで3,000枚を切る', '1回の遊びで[3,000]枚を切る'], ['だれか（「はい」の人）が押す', 'だれか｜[（「は]い」｜の人）｜が押す'],
      ['進行役（🎤の人）が読む', '進行役｜[（🎤]の人）｜が読む'], ['かっこの無い文は、そのまま', 'かっこの無い文は、｜そのまま']]
      .forEach(([a, b]) => { const c = cut(a); assertEqual(c.h, b, a); assertEqual(c.x, a, '字はそのまま：' + a); });
    assert(/\.v2 \.v2-nb\{white-space:nowrap;\}/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8')), 'まとまりの見た目（index.html の1行）');
  });
  await r.test('3 さわらない物：keep-all でない字・新しい見た目の外・flex の箱にじかに置いた字', async () => {
    const e = d.createElement('div'); e.innerHTML = '<p style="word-break:keep-all">あ、い</p><div class="v2"><p style="word-break:normal">あ、い</p><p style="word-break:keep-all;display:flex">あ、い</p></div>'; d.body.appendChild(e); V2.breaks(e, true); assertEqual(e.querySelectorAll('wbr').length, 0, '3つとも'); e.remove();
  });
  await r.test('4 Safari でないブラウザでは、何もしない', async () => { const e = d.createElement('div'); e.className = 'v2'; e.innerHTML = '<p style="word-break:keep-all">あ、い</p>'; d.body.appendChild(e); V2.breaks(e); assertEqual(e.querySelectorAll('wbr').length, 0, 'jsdom'); e.remove(); });
  await r.test('5 描く部品（V2.mount）を通らない画面でも、呼ばれている：⚙ の設定（開いた時・ページを移った時）・ログインの画面', async () => {
    const seen = [], real = V2.breaks; V2.breaks = (e) => { seen.push(e && e.id); return real(e); };
    d.getElementById('floatingGearBtn').click(); assert(d.getElementById('settingsOverlay').classList.contains('show'), '設定が開いた'); assert(seen.indexOf('settingsOverlay') !== -1, '開いた時：' + seen);
    seen.length = 0; d.querySelector('#settingsOverlay [data-setpage]').click(); assert(seen.indexOf('settingsOverlay') !== -1, 'ページを移った時：' + seen);
    d.getElementById('closeSettingsBtn').click();
    seen.length = 0; d.querySelector('#scr-v2-home [data-home-act="make"]').click(); await waitScreen(t.win, d, 'scr-login', 3000);
    assert(seen.indexOf('scr-login') !== -1, 'ログイン：' + seen);
    seen.length = 0; d.getElementById('loginToggleBtn').click(); assert(seen.indexOf('scr-login') !== -1, '登録に切りかえた時：' + seen);
    V2.breaks = real;
  });
  await r.test('6 ⚙ の札に、字の箱を詰める決まり（text-box）を当てない（Safari は、つまみの行ごと上へずらして見出しに重ねる）', async () => {
    assert(/\.v2\.v2-setov \.card\{text-box:normal;\}/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8')), 'index.html の1行');
  });
  t.win.close(); r.finish();
})();
