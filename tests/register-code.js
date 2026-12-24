// tests/register-code.js — 登録の合言葉（指示80 から、ふだんはいらない）
//
// 見るのは3つ：
//   ・空白・大文字小文字のゆれで弾かれない（スマホのキーボードが勝手に直してしまうため）
//   ・登録の画面は、合言葉の欄をはじめは出さない。文字の欄は、全部が自動大文字化を切ってある
//   ・公開のファイルに、合言葉の例が残っていない（使い回されると、だれでも通れる）
// 「いる／いらない」の切りかえは tests/accounts.js と tests/kanri.js が見る。
//
// 注意：期待値は実装側の定数を持ってこず、**具体の文字列**で書く（落とし穴10-a）。

const fs = require('fs');
const path = require('path');
const { matchesRegisterCode } = require('../register-code');
const { createRunner, assert, assertEqual } = require('./harness');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');

// ログイン画面（scr-login）の中身だけを切り出す
function loginScreenHtml() {
  // 指示71-7：ログインの画面は新しい見た目の箱の印（v2 v2-w-wait v2-oldscr）も持つ。印の数によらず見つける
  const start = HTML.search(/<div class="screen[^"]*" id="scr-login">/);
  assert(start >= 0, 'ログイン画面（scr-login）が見つからない');
  const next = HTML.indexOf('<div class="screen', start + 10);
  return HTML.slice(start, next < 0 ? HTML.length : next);
}

(async function main() {
  const r = createRunner('register-code：登録の合言葉');

  await r.test('空白・大文字小文字のゆれは受け入れる。ちがう言葉・空は通らない', () => {
    const codes = ['7KQ2MNPX'];
    ['7KQ2MNPX', '7kq2mnpx', ' 7KQ2MNPX ', '7Kq2mNpX'].forEach((c) => assert(matchesRegisterCode(c, codes), JSON.stringify(c) + ' は通る'));
    ['7KQ2MNP', '7KQ2MNPXX', '', '   ', null, undefined].forEach((c) => assert(!matchesRegisterCode(c, codes), JSON.stringify(c) + ' は通らない'));
    assert(!matchesRegisterCode('7KQ2MNPX', []), '合言葉が1つも無ければ、だれも通らない');
  });

  await r.test('登録の画面は、合言葉の欄をはじめは出さない（ユーザー名とパスワードだけ）', () => {
    const box = loginScreenHtml().match(/<div id="registerFields"[\s\S]*?<\/div>/)[0];
    assert(/id="regUsername"/.test(box) && /id="regPassword"/.test(box), 'ユーザー名とパスワードの欄がある');
    const code = box.match(/<input[^>]*id="regCode"[^>]*>/)[0];
    assert(/display:none/.test(code), '合言葉の欄は、隠れて始まる');
    assertEqual((box.match(/<input/g) || []).length, 3, '欄は3つだけ');
  });

  await r.test('ログイン画面の文字入力欄は、全部が自動大文字化を切っている', () => {
    const inputs = loginScreenHtml().match(/<input[^>]*type="text"[^>]*>/g) || [];
    assert(inputs.length >= 3, '文字入力欄が3つ以上ある（実際: ' + inputs.length + '）');
    inputs.forEach((tag) => {
      const id = (tag.match(/id="([^"]+)"/) || [])[1] || tag;
      assert(/autocapitalize="off"/.test(tag), id + ' に autocapitalize="off" が無い');
    });
  });

  await r.test('公開のファイルに、合言葉の置き場も例も残っていない', () => {
    ['.env.example', 'register-code.js', 'accounts.js', 'server.js'].forEach((f) => {
      assert(!/REGISTER_CODE\s*=/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f + ' に REGISTER_CODE= が残っている');
    });
  });

  r.finish();
})();
