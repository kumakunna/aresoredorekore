// tests/design-tokens.js — デザインの正本（docs/デザインの正本.md）を機械照合する
//
// **色は単体では正しさが決まらない。**「背景×文字」の対でしか読めるかどうかは決まらない。
// 第39弾の着手前に、設定パネルの背景だけがテーマに追従して文字色が固定のままだったせいで、
// **検査の名前に「7つの」「6配色」と数を書かない**（指示53で8つ目の世界が増えた時に直した）。
// 数は assertEqual の側が実際の値を出すので、名前に書くと**実装より長生きする嘘**になる
//（落とし穴33）。docs から名前で引かれてもいるので、数が変わるたびに doc も腐る。
//
// 暗いテーマではコントラスト比 1.11:1（必要な最低線は4.5:1）という
// 「見えているのに読めない」状態が起きていた。
// 単体の色を見る検査では、この事故は絶対に捕まらない。
//
// そこでこのファイルは、**共通＋5カセットの6配色それぞれについて、
// 実際に画面で隣り合う「地と文字」の組を総当たりで**見る。

const fs = require('fs');
const path = require('path');
const { createRunner, assert, assertEqual, cssRules, spacings } = require('./harness');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
// **CSSだけを切り出す。**HTML全体を規則として読むと、JSの `{}` が
// 「選択子」に化けて混ざる（落とし穴10-e の親戚）。
// 混ざったまま querySelectorAll に渡すと投げるので、
// 握り潰す実装なら静かに素通りし、握り潰さない実装なら中身の分からない赤になる
const CSS_ONLY = (function () {
  const m = /<style>([\s\S]*?)<\/style>/.exec(HTML);
  if (!m) throw new Error('index.html の <style> が見つからない');
  // **コメントは先に落とす。**`cssRules` は `{` `}` で切るので、
  // 中括弧を含むコメントはコメントの途中で切られ、
  // 「`*/` で始まる選択子」という直しようのない破片になる。
  // 破片を選択子として扱うと querySelectorAll が投げ、
  // 握り潰す実装なら静かに素通りする（落とし穴10-e）
  return m[1].replace(/\/\*[\s\S]*?\*\//g, '');
})();

// ---------- 色の読み取り ----------
function parseBlock(selector) {
  // その選択子のブロックから --トークン:値 を拾う。
  // **同じ選択子のブロックは複数ある**（テーマは書体だけのブロックと
  // 色トークンのブロックに分かれている）。1つ目だけ読むと、
  // 書体だけのブロックを拾って色の上書きを丸ごと見落とし、
  // 「そのテーマを見ているつもりで共通色を見ている」検査になる（実際にそうなった）
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // **ブロックの終わりを「改行＋2スペース＋}」だけで見ない**（第47弾で踏んだ）。
  // 1行で書いたブロック（`.app.theme-wolf{transition:...;}`）はその形で終わらないので、
  // 正規表現が**次のブロックまで飲み込み**、別のブロックのトークンを混ぜて拾う。
  // 実際に、夜の地（#0A0D17）と朝の補足（#6B6355）が混ざって
  // 「4.46:1で読めない」という**存在しない不具合**が出た
  //（落とし穴28の型：測る道具が壊れていると、測定そのものが嘘をつく）。
  // `{` から**最初の `}`** までを読む。CSSの宣言に `}` は現れないので、これで足りる
  const re = new RegExp(esc + '\{([^{}]*)\}', 'gm');
  const out = {};
  let m;
  let found = 0;
  while ((m = re.exec(HTML))) {
    found++;
    const tok = /--([a-z-]+)\s*:\s*([^;]+);/g;
    let t;
    while ((t = tok.exec(m[1]))) out['--' + t[1]] = t[2].trim();
  }
  return found ? out : null;
}

// rgba(...) を、その下にある地の色と合成して不透明な色にする
function toRgb(v, under) {
  v = String(v).trim();
  // 3桁の #fff も受ける（受けそこねると、その組を数えずに黙って飛ばしてしまう）
  let m = v.match(/^#([0-9a-fA-F]{3})$/);
  if (m) v = '#' + m[1].split('').map((c) => c + c).join('');
  m = v.match(/^#([0-9a-fA-F]{6})$/);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = v.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x.trim()));
    const a = p.length > 3 ? p[3] : 1;
    if (a >= 1 || !under) return [p[0], p[1], p[2]];
    return [0, 1, 2].map((i) => Math.round(p[i] * a + under[i] * (1 - a)));
  }
  return null;
}

function lum(rgb) {
  const c = rgb.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(fg, bg) {
  const l1 = lum(fg), l2 = lum(bg);
  const r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return Math.round(r * 100) / 100;
}

// ---------- 6つの配色 ----------
const ROOT = parseBlock(':root');

/**
 * 棚の染まる場（`.shelf-stage`）の色。`.app.theme-◯◯` とは**別の表**。
 * 2つの検査（対の総当たりと、44-2 の「誰がその色を使っているか」）が
 * 同じものを見るので、**表は1つだけ持つ**（落とし穴1）。
 */
const 世界 = (function () {
  const out = {};
  cssRules(HTML).forEach((r) => {
    if (r.sel.indexOf('.shelf-stage') === -1) return;
    const m = /\[data-theme="([a-z]+)"\]/.exec(r.sel);
    const 名 = m ? m[1] : '共通';
    const 取る = (v) => {
      const g = new RegExp('--warp-' + v + '\s*:\s*(#[0-9A-Fa-f]{3,8})').exec(r.body);
      return g ? g[1] : null;
    };
    const 地 = 取る('color'), 字 = 取る('ink'), 補 = 取る('soft');
    if (地 && 字) out[名] = { 地, 字, 補 };
  });
  return out;
})();
/**
 * 配色の一覧は**CSSから導く**（指示49 49-4・落とし穴4）。
 * 手で並べていた頃は、テーマを1つ足すたびにここへ1行足す約束だった——
 * 足し忘れると、**その配色だけ誰も読めるかどうかを見ていない**状態になる。
 * `.app.theme-◯◯{` の形で地（--paper）を宣言しているブロックを正本にする。
 */
// **コメントを落とした CSS を見る。**生の HTML を `{` `}` で切ると、
// 規則の手前にあるコメントまで選択子の一部として付いてくる（実際、6つのうち3つしか拾えなかった）
const THEME_NAMES = Array.from(new Set(
  Array.from(CSS_ONLY.matchAll(/\.app\.theme-([a-z]+)\s*\{([^{}]*)\}/g))
    .filter((m) => /--paper\s*:/.test(m[2]))
    .map((m) => m[1])
));
const THEMES = { 共通: {} };
THEME_NAMES.forEach((n) => { THEMES[n] = parseBlock('.app.theme-' + n); });

function paletteOf(name) {
  return Object.assign({}, ROOT, THEMES[name] || {});
}

/**
 * 画面で実際に隣り合う「地と文字」の組。
 * **単体の色ではなく、この対で見る。**
 * min は必要な最低線：本文は 4.5、大きい文字とUIの部品は 3.0（WCAG AA）
 */
const PAIRS = [
  { bg: '--paper', fg: '--ink', min: 4.5, 何: '画面の地に、本文' },
  { bg: '--paper', fg: '--ink-soft', min: 4.5, 何: '画面の地に、補足' },
  { bg: '--card', fg: '--ink', min: 4.5, 何: 'カードの地に、本文' },
  { bg: '--card', fg: '--ink-soft', min: 4.5, 何: 'カードの地に、補足' },
  { bg: '--paper-deep', fg: '--ink', min: 4.5, 何: '一段深い地に、本文' },
  { bg: '--paper-deep', fg: '--ink-soft', min: 4.5, 何: '一段深い地に、補足' },
  // 朱は「大事な数字」に使う。本文サイズで出るので 4.5 を求める
  { bg: '--card', fg: '--stamp-deep', min: 4.5, 何: 'カードの地に、朱（濃）' },
  { bg: '--paper', fg: '--stamp', min: 3.0, 何: '画面の地に、朱（見出し・大きい字）' },
  // 青緑は「準備OK ✓」の印（大画面の名簿・手元の待合）。印なので 3.0。
  // 人狼の世界は既定の深い青緑のままで、紫の地に 2.1:1 だった（指示64の見直し）
  { bg: '--card', fg: '--teal', min: 3.0, 何: 'カードの地に、青緑（準備OK の ✓）' },
  // 主ボタンは地と文字が反転する
  { bg: '--ink', fg: '--paper', min: 4.5, 何: '主ボタン（地＝墨・文字＝紙）' },
  // 切り替えスイッチ。**見るべきは「つまみと、その下の帯」**——
  // 正本2の「色が見分けられなくても位置で分かる」は、
  // つまみの位置が読めることが前提なので、境目が要る（部品なので 3.0）。
  // つまみの白は明るい帯（クイズの金など）に溶けるので、
  // 境目を作っているのは**縁**。縁は帯の上に重ねて評価する
  { bg: '--switch-off', fg: '--switch-knob-edge', min: 3.0, 何: 'OFFの帯と、つまみの縁' },
  { bg: '--switch-on', fg: '--switch-knob-edge', min: 3.0, 何: 'ONの帯と、つまみの縁' },
  // つまみ本体と帯の差も見ておく（縁が消えた時に気づけるように、こちらは 1.5 で足りる）
  { bg: '--switch-off', fg: '--switch-knob', min: 1.5, 何: 'OFFの帯と、つまみ本体' },
  { bg: '--switch-on', fg: '--switch-knob', min: 1.5, 何: 'ONの帯と、つまみ本体' }
];

(async function main() {
  const r = createRunner('design-tokens：デザインの正本（色・書体・寸法）');

  await r.test('コントラスト比の計算が、答えの分かっている組で正しい値を返す', async () => {
    // **自作の計算式を、自分の実装だけで正しいと判断しない**（落とし穴19）。
    // 66組に当てる前に、答えが決まっている組で計算そのものを検算する。
    // これをやらないと、式が間違っていても「全部緑」か「全部赤」になるだけで、
    // どちらも「正しく測れている」ようにしか見えない。
    const hex = (h) => toRgb(h);

    // ① 定義から必ずこうなる組（式を追わなくても答えが決まる）
    assertEqual(contrast(hex('#000000'), hex('#FFFFFF')), 21,
      '黒と白は 21:1（(1.0+0.05)/(0+0.05) の定義そのもの）');
    assertEqual(contrast(hex('#FFFFFF'), hex('#FFFFFF')), 1,
      '同じ色どうしは 1:1');
    assertEqual(contrast(hex('#000000'), hex('#000000')), 1,
      '黒どうしも 1:1');

    // ② 向きを入れ替えても同じ（比なので対称）
    assertEqual(contrast(hex('#123456'), hex('#EEDDCC')),
      contrast(hex('#EEDDCC'), hex('#123456')),
      '地と文字を入れ替えても同じ値');

    // ③ **覚えている数字を書かない。**その場で導けるものだけを使う。
    //
    // 純色を目いっぱい出した時、その成分の線形値は 1.0 になる（ガンマ補正の定義）。
    // つまり輝度は**係数そのもの**になり、係数を直に検算できる。
    //   赤 #FF0000 → L = 0.2126
    //   緑 #00FF00 → L = 0.7152
    //   青 #0000FF → L = 0.0722
    // 係数を1つでも取り違えていたら、ここで必ず出る
    const 係数 = { '#FF0000': 0.2126, '#00FF00': 0.7152, '#0000FF': 0.0722 };
    Object.keys(係数).forEach((c) => {
      const L = lum(hex(c));
      assert(Math.abs(L - 係数[c]) < 0.0001,
        c + ' の輝度は係数そのもの（' + 係数[c] + '）。実際: ' + Math.round(L * 10000) / 10000);
      // 白地とのコントラストは 1.05 / (係数 + 0.05) で決まる
      const 期待 = Math.round((1.05 / (係数[c] + 0.05)) * 100) / 100;
      assertEqual(contrast(hex(c), hex('#FFFFFF')), 期待,
        c + ' と白は 1.05/(' + 係数[c] + '+0.05) = ' + 期待 + ':1');
    });

    // ④ 灰色は、逆ガンマ補正の式を手で追って確かめる。
    //   #808080 → v = 128/255 = 0.501961
    //   線形     = ((0.501961 + 0.055) / 1.055) ^ 2.4 = 0.527present…
    //   実際の計算は下の1行で書き下している（実装とは別に、ここで組み立て直している）
    const v = 128 / 255;
    const 手で求めた線形 = Math.pow((v + 0.055) / 1.055, 2.4);
    assert(Math.abs(lum(hex('#808080')) - 手で求めた線形) < 1e-12,
      '灰の輝度が、式を書き下したものと一致する');
    const 手で求めた比 = Math.round((1.05 / (手で求めた線形 + 0.05)) * 100) / 100;
    assertEqual(contrast(hex('#808080'), hex('#FFFFFF')), 手で求めた比,
      '#808080 と白のコントラストが、書き下した式と一致する（' + 手で求めた比 + ':1）');

    // ④ 暗いほど白地とのコントラストが上がる（単調性）
    const grays = ['#FFFFFF', '#CCCCCC', '#999999', '#666666', '#333333', '#000000'];
    let prev = 0;
    grays.forEach((g) => {
      const c = contrast(hex(g), hex('#FFFFFF'));
      assert(c >= prev, g + ' は、ひとつ明るい灰より白地とのコントラストが高い');
      prev = c;
    });

    // ⑤ 透けている色を下の地と混ぜる計算（--line などが rgba のため）
    // 黒を50%で白に重ねたら、ちょうど中間の灰になる
    const half = toRgb('rgba(0,0,0,0.5)', hex('#FFFFFF'));
    assertEqual(half.join(','), '128,128,128', '黒50%を白に重ねると中間の灰');
  });

  await r.test('どの配色も、同じトークンを持っている', async () => {
    // テーマが上書きし忘れたトークンは、共通の値のまま残る。
    // それ自体は正しい（継承）が、**地の色だけ上書きして文字色を上書きし忘れる**と
    // 第39弾の着手前に見つけた「読めない設定パネル」になる。
    // ここでは「6つとも palette が組み立てられる」ことだけ確かめ、
    // 読めるかどうかは次の検査で対にして見る
    assert(ROOT && Object.keys(ROOT).length > 10, ':root のトークンが読めている');
    Object.keys(THEMES).forEach((name) => {
      const p = paletteOf(name);
      ['--paper', '--card', '--ink', '--ink-soft', '--stamp', '--line'].forEach((t) => {
        assert(p[t], name + ' の ' + t + ' が決まっている');
      });
    });
  });

  await r.test('地と文字の組が、すべての配色で読める明るさの差を持っている', async () => {
    // **これが第39弾で足した検査。**
    // 色を1つずつ見るのではなく、画面で隣り合う組を総当たりで見る。
    // 地だけテーマに追従して文字が追従しない、という形はここでしか捕まらない
    const bad = [];
    const table = [];
    Object.keys(THEMES).forEach((name) => {
      const p = paletteOf(name);
      PAIRS.forEach((pair) => {
        const bg = toRgb(p[pair.bg] || pair.bg);
        const fg = toRgb(p[pair.fg] || pair.fg, bg);
        if (!bg || !fg) { bad.push(name + '：' + pair.何 + ' の色が読めない'); return; }
        const c = contrast(fg, bg);
        table.push(name + ' ' + pair.何 + ' = ' + c);
        if (c < pair.min) {
          bad.push(name + '：' + pair.何 + ' が ' + c + ':1（最低 ' + pair.min + ':1）');
        }
      });
    });
    assert(table.length === Object.keys(THEMES).length * PAIRS.length,
      Object.keys(THEMES).length + '配色 × ' + PAIRS.length + '組 を全部見た（実際:' + table.length + '）');
    assertEqual(bad.join('\n       '), '', '読めない組み合わせ');
  });

  await r.test('1位の札（金の面）の字と内訳が、すべての世界で読める（指示64の見直し）', async () => {
    // **金は世界によって「面の色」にも「字の色」にもなる。**進化じゃんけんは金を空の上の字として
    // 暗くした（#7A5A12）ので、その金を1位の札の面に塗ると、上の字が 2.5:1 で読めなかった。
    // PAIRS は「同じ名前の札どうし」を見るが、1位の字の色は規則の中に直に書いてある（既定の値）ので、
    // **規則から既定の値を読み**、世界ごとに 面＝--rk-top-bg（無ければ --gold）と突き合わせる。
    // 既定の値をここに写さない（写すと規則を変えた日に検査だけ古くなる・落とし穴10-a）
    const 規則 = /\.rk-row\.is-top\{([^}]*)\}/.exec(CSS_ONLY);
    const 内訳規則 = /\.rk-row\.is-top \.rk-note\{([^}]*)\}/.exec(CSS_ONLY);
    assert(規則 && 内訳規則, '.rk-row.is-top と .rk-row.is-top .rk-note の規則が読める');
    assert(/background:var\(--rk-top-bg,var\(--gold\)\)/.test(規則[1].replace(/\s+/g, '')),
      '1位の面は --rk-top-bg（無ければ --gold）から取る（いま：' + 規則[1].trim().slice(0, 120) + '）');
    const 既定字 = /var\(--rk-top-ink,\s*(#[0-9A-Fa-f]{3,8})\)/.exec(規則[1]);
    const 既定内訳 = /var\(--rk-top-note,\s*(#[0-9A-Fa-f]{3,8})\)/.exec(内訳規則[1]);
    assert(既定字 && 既定内訳, '字と内訳の既定の色が規則に書いてある');
    // **数を先に主張する**（型b）：世界を1つも読めていなければ「全部読める」は自明に成立する
    assert(Object.keys(THEMES).length >= 8, '世界を8つ以上読めた（実際:' + Object.keys(THEMES).join('・') + '）');
    const bad = [], 表 = [];
    Object.keys(THEMES).forEach((name) => {
      const p = paletteOf(name);
      const 面 = toRgb(p['--rk-top-bg'] || p['--gold']);
      const 字 = toRgb(p['--rk-top-ink'] || 既定字[1]);
      const 内訳 = toRgb(p['--rk-top-note'] || 既定内訳[1]);
      if (!面 || !字 || !内訳) { bad.push(name + '：色が読めない'); return; }
      // 内訳は端末では 11px なので、字と同じ 4.5 を求める
      [['字', 字], ['内訳', 内訳]].forEach(([何, 色]) => {
        const c = contrast(色, 面);
        表.push(name + ' ' + 何 + ' ' + c);
        if (c < 4.5) bad.push(name + '：1位の面の上の' + 何 + 'が ' + c + ':1（最低 4.5:1）');
      });
    });
    assertEqual(bad.join('\n       '), '', '1位の札で読めない世界');
  });

  await r.test('棚の染まる場も、すべての世界で読める（第41弾 2-2・第43弾）', async () => {
    // **この対は、上の検査の外にいた。**
    // 上は `.app.theme-◯◯` のブロックしか読まないが、
    // 棚の場は `--warp-color`（世界の地）と `--warp-ink`（その上の文字）という
    // **別の表**を使う。scr-shelf は THEME_FREE_SCREENS なので `.app` は染めない
    //（染めると設定も下部バーも全部その色になる）。
    // 表を分けた以上、コントラストの検査も届かせないと、
    // 「暗い帯に暗い字」を誰も見ていない状態になる。
    //
    // 表そのものは**幕（.cassette-warp）と共有している1つだけ**なので、
    // ここで通れば、タップした時に広がる幕の色も同時に確かめたことになる。
    // 表は module の頭で1つだけ作っている（この検査と、下の 44-2 の検査が
    // 同じものを見る。2つ持つと、色を変えた日に片方だけ古くなる・落とし穴1）。

    // **数を先に主張する。**0件なら「全部読める」は自明に成立する（型b）
    const 名前 = Object.keys(世界);
    assertEqual(名前.length, Object.keys(THEMES).length,
      '世界の数が、配色の数と合っている（実際:' + 名前.join('・') + '）');

    const bad = [], 表 = [];
    名前.forEach((名) => {
      const w = 世界[名];
      [['本文', w.字, 4.5], ['補足', w.補, 4.5]].forEach(([何, 色, 最低]) => {
        if (!色) { bad.push(名 + '：' + 何 + 'の色が無い'); return; }
        const 比 = contrast(toRgb(色), toRgb(w.地));
        表.push(名 + '/' + 何 + '=' + 比);
        if (比 < 最低) bad.push(名 + '：場の地に' + 何 + '（' + 比 + ' < ' + 最低 + '）');
      });
    });
    assertEqual(表.length, 名前.length * 2, '全部の世界で、本文と補足の両方を見た');
    assertEqual(bad.join('\n       '), '', '帯の上で読めない組み合わせ');
  });

  await r.test('正本 1-2 の表と、実装の配色が一致する（指示49・docs が腐らないように）', async () => {
    // **このファイルは「正本を機械照合する」と名乗っているのに、
    //   正本そのものは一度も読んでいなかった。**読んでいたのは index.html だけ。
    // だから色を変えると docs だけが静かに古くなる（落とし穴33「表示している約束は、
    // 実装より長生きする」の docs 版）。
    //
    // 正本 1-2 の表は `| 🐺 人狼 \`theme-wolf\` | #地 | #カード | #墨 | #薄墨 | #ON … |` の形。
    // **行から読むのは「クラス名と4色」だけ**——絵文字や説明は変わってよい
    const md = fs.readFileSync(path.join(__dirname, '..', 'docs', 'デザインの正本.md'), 'utf8');
    const 行 = Array.from(md.matchAll(
      /^\|[^|]*`theme-([a-z]+)`[^|]*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|/gm
    )).map((m) => ({ 名: m[1], 地: m[2], カード: m[3], 墨: m[4], 薄墨: m[5] }));

    // **0行でも「食い違いなし」は成立してしまう**（型b）。先に数を主張する
    assertEqual(行.length, THEME_NAMES.length,
      '正本 1-2 の行数が、実装の配色の数と合っている（正本:' +
      行.map((x) => x.名).join('・') + ' / 実装:' + THEME_NAMES.join('・') + '）');

    const 対 = { 地: '--paper', カード: '--card', 墨: '--ink', 薄墨: '--ink-soft' };
    const bad = [];
    行.forEach((x) => {
      const t = THEMES[x.名];
      if (!t) { bad.push(x.名 + '：正本にあるのに、実装に .app.theme-' + x.名 + ' が無い'); return; }
      Object.keys(対).forEach((k) => {
        const 実 = String(t[対[k]] || '').toUpperCase();
        if (x[k].toUpperCase() !== 実) bad.push(x.名 + '：' + k + ' が 正本=' + x[k] + ' / 実装=' + 実);
      });
    });
    // 逆向き（落とし穴20）：実装にあるのに正本に行が無い
    THEME_NAMES.forEach((n) => {
      if (!行.some((x) => x.名 === n)) bad.push(n + '：実装にあるのに、正本 1-2 に行が無い');
    });
    assertEqual(bad.join('\n       '), '', '正本と実装が食い違っている');
  });

  await r.test(':root で var() を使う時、テーマが上書きする色を入れない（指示55-①）', async () => {
    // **`var()` は、それを宣言した要素の文脈で解決される。**
    // `:root{--rc-back:var(--paper-deep)}` と書くと、`:root` の共通色が**焼き付く**——
    // テーマ（`.app.theme-◯◯`）が `--paper-deep` を上書きしても、もう効かない。
    //
    // **実機で実際にそうなっていた**（指示55-① の実測）：
    //   `#app` の `--paper-deep` は `#360900`（ロシアンカードの深地）なのに、
    //   `--rc-back` は共通の `#E4DBC0` のまま。**札だけクリーム色**で出ていた。
    // CSSは何も言わず、jsdom は `var()` を解決しないので、**検査も全部緑のまま**だった
    //（落とし穴27 の親戚：「両方の親に置く」を `:root` と読み違えた。
    //  テーマが当たるのは `.app` なので、テーマに追従させたい別名は `.app` に置く）。
    const 規則 = cssRules(CSS_ONLY);

    // ① テーマが上書きしているトークンを集める（正本ではなく**現物**から）
    const テーマが上書き = new Set();
    規則.forEach((x) => {
      if (!/\.app\.theme-[a-z]+\s*$/.test(x.sel)) return;
      (x.body.match(/--[a-z-]+\s*:/g) || []).forEach((m) => テーマが上書き.add(m.replace(/\s*:$/, '')));
    });
    // 型(b)：**そもそも拾えているか**（0件なら以下は自明に成立する）
    assert(テーマが上書き.size >= 5,
      'テーマが上書きするトークンを5つ以上拾えている（実際:' + テーマが上書き.size + '件）');

    // ② `:root` の宣言のうち、値に var() を使っているものを見る
    const rootたち = 規則.filter((x) => /(^|,)\s*:root\s*$/.test(x.sel));
    assert(rootたち.length >= 1, ':root の規則がある');
    const 悪い = [], 見た = [];
    rootたち.forEach((x) => {
      // 「--名前: 値;」を1つずつ
      (x.body.match(/--[a-z-]+\s*:[^;]+/g) || []).forEach((decl) => {
        const 名 = decl.slice(0, decl.indexOf(':')).trim();
        const 値 = decl.slice(decl.indexOf(':') + 1);
        (値.match(/var\(\s*(--[a-z-]+)/g) || []).forEach((v) => {
          const 参照 = v.replace(/var\(\s*/, '');
          見た.push(名 + '→' + 参照);
          if (テーマが上書き.has(参照)) 悪い.push(名 + ' が :root で ' + 参照 + ' を参照している');
        });
      });
    });
    assertEqual(悪い.join(' / '), '',
      ':root の別名が、テーマの上書きに追従できない（値が焼き付く）');
  });

  await r.test('警告の縁は、その世界の地と色相で離れている（正本 §6・指示55-①）', async () => {
    // **なぜ「ΔE2000」でも「コントラスト比」でもなく色相か**（着手前に3つとも測った）。
    // 赤い地（#5A0F00）に既定の赤い縁（#E2584A）を当てた時の値は
    //   ΔE2000 32.6 ／ コントラスト 3.81
    // ——どちらも、いま通っている世界（あれそれ 32.8 ／ 共通 2.99）と同じくらいで、
    // **「明るい地に赤」と「赤い地に赤」を区別できない**。
    // 区別できるのは色相だけだった：
    //   赤い地×赤い縁 = **5°** ／ 次に低いのは オク 32°・あれそれ 34°
    // だから線は **20°**。両側に十分な余裕がある（落とし穴10-a：勘で引かない）。
    //
    // **彩度の低い地では、色相に意味が無い**（爆弾 #17181B は C*=2.3）。
    // そこまで見張ると、意味のない数字で赤くなる検査になる
    const { hex2lab } = require('../tools/color-diff');
    const 彩度と色相 = (hex) => {
      const [L, a, b] = hex2lab(hex);
      let h = Math.atan2(b, a) * 180 / Math.PI;
      if (h < 0) h += 360;
      return { L, C: Math.sqrt(a * a + b * b), h };
    };
    const 色相差 = (x, y) => { const d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
    const rgbaを16進に = (v) => {
      const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v || '');
      if (m) return '#' + [1, 2, 3].map((i) => (+m[i]).toString(16).padStart(2, '0')).join('');
      const h = /(#[0-9A-Fa-f]{6})/.exec(v || '');
      return h ? h[1] : null;
    };
    const 縁を拾う = (body) => rgbaを16進に((/--edge-danger\s*:\s*([^;]+)/.exec(body || '') || [])[1]);

    const 規則 = cssRules(CSS_ONLY);
    const 既定 = 縁を拾う((規則.find((x) => /(^|,)\s*:root\s*$/.test(x.sel)) || {}).body);
    assert(既定, ':root に --edge-danger の既定がある');
    const 上書き = {};
    規則.forEach((x) => {
      const m = /body:has\(\.app\.theme-([a-z]+)\)/.exec(x.sel);
      const c = 縁を拾う(x.body);
      if (m && c) 上書き[m[1]] = c;
    });

    const 名前 = Object.keys(世界).filter((n) => n !== '共通');
    // 型(b)：**そもそも世界を拾えているか**（0件なら「全部離れている」は自明に成立する）
    assert(名前.length >= 8, '世界を8つ以上拾えている（実際:' + 名前.length + '件）');
    const 悪い = [], 表 = [];
    名前.forEach((名) => {
      const 地 = 世界[名].地;
      const 縁 = 上書き[名] || 既定;
      const g = 彩度と色相(地), e = 彩度と色相(縁);
      if (g.C < 10) { 表.push(名 + '=彩度' + g.C.toFixed(1) + '（色相に意味なし）'); return; }
      const d = 色相差(g.h, e.h);
      表.push(名 + '=' + d.toFixed(0) + '°');
      if (d < 20) 悪い.push(名 + '：地 ' + 地 + ' と 警告の縁 ' + 縁 + ' の色相差が ' + d.toFixed(0) + '°（20°未満）');
    });
    assert(表.length >= 8, '8つ以上を実際に測った（' + 表.join(' / ') + '）');
    assertEqual(悪い.join(' / '), '', '警告の縁が、その世界の地に溶けている');
  });

  await r.test('テーマ名は英小文字だけ（指示55-①・これを破ると、検査が黙って緑になる）', async () => {
    // **なぜ検査にするか**（本人の裁定 2026-09-19）。
    // 世界の表を読む正規表現は、いま4か所とも `[a-z]+` 固定：
    //   tests/design-tokens.js:110（.shelf-stage[data-theme="…"]）
    //   tests/design-tokens.js:130（.app.theme-…）
    //   tests/design-tokens.js:321（正本 1-2 の表）
    //   tools/color-diff.js:105（世界の色()）
    // ハイフンや数字の入った名前（`russian-card`・`rcard2`）を付けると、
    // **世界も配色も正本の行も全部そろって取りこぼす**ので、
    // 「8つある」も「世界の数＝配色の数」も一致したまま緑になり、
    // その世界は**誰にも測られないまま本番に出る**（落とし穴10-a の裏面）。
    //
    // **だからここでは、わざと緩く拾って、厳しく判定する。**
    // 拾う側を `[a-z0-9-]+` にしておかないと、検査自身が同じ罠を踏む。
    const 緩く = (re) => Array.from(new Set(
      Array.from(HTML.matchAll(re)).map((m) => m[1])
    ));
    const 集めた = {
      '幕・棚の場（data-theme）': 緩く(/\.shelf-stage\[data-theme="([a-z0-9_-]+)"\]/g),
      '配色（.app.theme-◯◯）': 緩く(/\.app\.theme-([a-z0-9_-]+)\s*\{/g),
      'カセットの宣言（theme:）': 緩く(/theme:\s*'([a-z0-9_-]+)'/g),
      'THEME_CLASSES の値': 緩く(/theme-([a-z0-9_-]+)'/g)
    };
    // 型(b)：**そもそも拾えているか**を先に主張する。0件なら「全部英小文字」は自明に成立する
    Object.entries(集めた).forEach(([どこ, 一覧]) => {
      assert(一覧.length >= 7, どこ + ' から7つ以上のテーマ名を拾えている（実際:' + 一覧.length + '件）');
    });
    const 悪い = [];
    Object.entries(集めた).forEach(([どこ, 一覧]) => {
      一覧.forEach((名) => { if (!/^[a-z]+$/.test(名)) 悪い.push(どこ + '：' + 名); });
    });
    assertEqual(悪い.join(' / '), '',
      'テーマ名に英小文字以外が混じっている（4か所の正規表現が [a-z]+ 固定なので、黙って取りこぼす）');
  });

  await r.test('世界の色が、どの2つも見分けられる（指示49 49-3・49-4）', async () => {
    // **「色が被る」を、印象ではなく数字で止める。**
    // 着手前に総当たりで測ったら、こうだった：
    //   共通 × あれそれ … ΔE2000 = 0.0（**まったく同じ値**）
    //   共通 × すごろく … 1.2（並べて気づかない）
    //   人狼 × クイズ   … 3.4
    //
    // 閾値を 10 にした理由（勘ではなく、測ったものから決めた）：
    // 世界の色は**並べて比べない**。棚を横に送ると 0.3秒で溶け替わるので、
    // 見る人は**記憶で比べる**。並置の弁別閾（ΔE≈1）では足りない。
    // 現物で唯一「明らかに別」と言えた組が クイズ×オク の 12.5 だったので、
    // **いま一番良い組に見劣りしない線**としてここに引いた。
    //
    // 計算は tools/color-diff.js（Sharma らの検証データ9件で、道具の側を先に確かめてある）
    const { hex2lab, deltaE2000 } = require('../tools/color-diff');
    const 名前 = Object.keys(世界);
    // **数を先に主張する**（型b）。1色しか読めていなければ「全部離れている」は自明に成立する
    assertEqual(名前.length, 13, '世界が13ある（実際:' + 名前.join('・') + '）');

    const 閾値 = 10;
    const 組 = [], bad = [];
    for (let i = 0; i < 名前.length; i++) {
      for (let j = i + 1; j < 名前.length; j++) {
        const a = 名前[i], b = 名前[j];
        const de = deltaE2000(hex2lab(世界[a].地), hex2lab(世界[b].地));
        組.push(a + '×' + b + '=' + de.toFixed(1));
        if (de < 閾値) bad.push(a + ' × ' + b + '：ΔE2000 ' + de.toFixed(1) + ' < ' + 閾値);
      }
    }
    assertEqual(組.length, 78, '78組すべてを見た（実際:' + 組.length + '組）');
    assertEqual(bad.join('\n       '), '', '見分けがつかないほど近い世界の色がある');
  });

  await r.test('世界の上に載る薄墨が、どの世界でも 7:1 以上（指示49 49-1）', async () => {
    // **この検査は、変異で「無い」ことが分かって足した。**
    // 49-1 の 7:1（AAA）は実ブラウザで測って直したが、
    // **機械の見張りを1つも置いていなかった**——
    // 薄墨を着手前の値（共通 5.67:1）に戻す変異が、緑のまま素通りした。
    // 上の対の検査は補足を 4.5 で見ているので、5.67 は通ってしまう。
    //
    // なぜ 7:1 か：この色を使っているのは
    //   人数・時間（11.5px）／下の案内（10.5px）／タイルの人数（9.5px）
    // ——**どれも小さい字**で、4.5 では実際に読みにくかった（本人の指摘）。
    // 大きい字なら 4.5 で足りるが、ここは足りない。
    const 名前 = Object.keys(世界);
    assertEqual(名前.length, 13, '世界が13ある（実際:' + 名前.join('・') + '）');  // 型(b)

    const bad = [], 表 = [];
    名前.forEach((名) => {
      const w = 世界[名];
      assert(w.補, 名 + '：薄墨が宣言してある');
      const 比 = contrast(toRgb(w.補), toRgb(w.地));
      表.push(名 + '=' + 比);
      if (比 < 7) bad.push(名 + '：薄墨が ' + 比 + ' : 1（7:1 に届いていない）');
    });
    assertEqual(表.length, 13, '13全部で測った（実際:' + 表.join(' / ') + '）');
    assertEqual(bad.join(String.fromCharCode(10) + "       "), '', '小さい字の薄墨が、AAA に届いていない');
  });

  await r.test('世界の色と、そのカセットの地の色が同じ（指示49 49-3・落とし穴1）', async () => {
    // **同じ色を2つの表に書いている。**
    //   ・世界の表   `.cassette-warp[data-theme=X], .shelf-stage[data-theme=X]` の --warp-*
    //   ・配色の表   `.app.theme-X` の --paper / --ink / --ink-soft
    // 幕（.cassette-warp）が広がる色は「そのカセットの地の色」という約束なので、
    // **この2つがずれると、幕が広がった先が別の色になる**——幕が嘘をつく。
    //
    // 実際、指示49の着手前に測ったら**オークションだけ薄墨がずれていた**
    // （世界 #C6B0A8 / 配色 #BFA9A2）。どちらが正しいか誰も知らないまま動いていた。
    // 片方だけ直す日が来るのを、ここで止める（落とし穴1）。
    //
    // 共通（data-theme 無しの既定行）は `:root` と比べる。
    // ただし**薄墨だけは別**——49-1 で世界の側を 7:1 に上げたが、
    // `--ink-soft` はアプリ全体の補足の色なので、そこは動かしていない
    const 対 = { 地: '--paper', 字: '--ink', 補: '--ink-soft' };
    const bad = [];
    let 見た = 0;
    Object.keys(世界).forEach((名) => {
      const w = 世界[名];
      const t = (名 === '共通') ? ROOT : THEMES[名];
      assert(t, '配色の表に「' + 名 + '」がある（世界の表にだけある＝幕の行き先が無い）');
      Object.keys(対).forEach((k) => {
        if (名 === '共通' && k === '補') return;   // 上のコメントのとおり、ここだけ意図して別
        見た++;
        const a = String(w[k] || '').toUpperCase();
        const b = String(t[対[k]] || '').toUpperCase();
        if (a !== b) bad.push(名 + '：' + k + ' が 世界=' + a + ' / 配色=' + b);
      });
    });
    // **0件が「一致した」なのか「1つも比べていない」なのかを分ける**（型b）
    assert(見た >= 18, '世界と配色を突き合わせられている（実際:' + 見た + '組）');
    assertEqual(bad.join('\n       '), '', '世界の色と配色の地が食い違っている');

    // 逆向き（落とし穴20）：配色はあるのに、世界の表に行が無い。
    // その場合、棚で横に送っても色が変わらない——指示49で あれそれ が実際にそうだった
    const 世界に無い = Object.keys(THEMES).filter((n) => n !== '共通' && !世界[n]);
    assertEqual(世界に無い.join('・'), '',
      '配色はあるのに世界の表に行が無い（棚で送っても色が変わらない）');
  });

  await r.test('世界を借りる領域に載るものは、すべての世界で読める（正本1-6・指示44 44-2）', async () => {
    // **上の検査は「トークンの対」を見る。ここは「その対を、誰が実際に使っているか」を見る。**
    //
    // 指示44の着手前、`.cart-meta`（選んだカセットの「3〜8人 / 13分〜」）は
    // `--ink-soft` を直に使っていた。トークンの対の表は全部緑のまま——
    // **表に載っていない色を使っている要素は、誰も見ていなかった**（落とし穴20：
    // A⊆B は書いてあったが B⊆A が無い）。人狼の地で 2.49:1、いちばん知りたい行が読めない。
    // 位置の点も、`currentColor` と書いてあったのに `<button>` は `color` を
    // 継承しないので**ブラウザ既定の黒**で、1.21:1 だった（落とし穴30）。
    //
    // ここでは、場の上に載る要素それぞれについて
    // **6つの世界ぶんの地と突き合わせて比を出す**。
    // 地は「自分か、場との間の先祖が塗っているもの」——半透明なら世界の色に重ねて解く。
    const { launch, activeScreen } = require('./harness');
    const { win, doc } = await launch();
    assertEqual(activeScreen(doc), 'scr-v2-pick', '棚に着いている');

    const stage = doc.getElementById('shelfStage');
    assert(stage, '染まる場がある');

    // **規則の側から回す。**要素ごとに3800本の規則を当てると jsdom では終わらない
    //（実測：2分で戻ってこなかった）。規則1本につき querySelectorAll 1回なら軽い。
    // 後ろの規則が勝つので、順に上書きすれば「最後に効く宣言」が残る
    const 色 = new Map(), 地 = new Map(), 透 = new Map();
    function 拾う(body, prop) {
      // 空白は文字集合で書く。\s と書くと、この行を機械で書き換えた日に
      // エスケープが1段落ちて「s が0個以上」になり、**改行をまたいだ宣言を
      // 静かに見落とす**（実際に踏んだ：background だけ拾えず、地が無いことにされた）
      const 空 = "[ \t\r\n]*";
      const m = new RegExp("(?:^|;)" + 空 + prop + 空 + ":" + 空 + "([^;]+)").exec(body);
      return m ? m[1].trim() : null;
    }
    let 当たった = 0, 読めない = [];
    cssRules(CSS_ONLY).forEach((r2) => {
      r2.sel.split(',').forEach((s) => {
        // **選択子には直前のコメントが入っている**（cssRules の作り）。
        // 外さずに querySelectorAll へ渡すと投げる——そこを catch で握り潰すと、
        // 地を決めている規則を丸ごと見落として「地が無い」と読む（落とし穴10-e）。
        s = s.trim();
        if (!s) return;
        if (/:/.test(s)) return;             // 擬似クラスは jsdom で当たらない（意図して外す）
        // @keyframes の区切り（0% / from / to）は選択子ではない。
        // **「読めなかった」に混ぜない**——混ぜると本物の読み落としが埋もれる
        if (/^(from|to|[\d.]+%)$/.test(s)) return;
        let 対象;
        try { 対象 = stage.querySelectorAll(s); }
        catch (e) { 読めない.push(s); return; }   // 握り潰さず、数えて赤くする
        if (!対象.length) return;
        当たった++;
        const c = 拾う(r2.body, 'color');
        const b = 拾う(r2.body, 'background') || 拾う(r2.body, 'background-color');
        const o = 拾う(r2.body, 'opacity');
        対象.forEach((el) => {
          if (c) 色.set(el, c);
          if (b) 地.set(el, b);
          if (o) 透.set(el, parseFloat(o));
        });
      });
    });
    assertEqual(読めない.join('・'), '', '読めなかった選択子（読めないまま先へ進まない）');
    assert(当たった > 20, '場の中の要素に当たる規則を実際に読めている（実際:' + 当たった + '本）');

    // var(--x) と #hex と rgba() を、その世界の値に解く
    function 解く(v, 世, 下) {
      if (!v) return null;
      v = v.trim();
      const m = /^var\(\s*(--[a-z-]+)\s*\)$/.exec(v);
      if (m) {
        const 名 = m[1];
        if (名 === '--warp-color') return toRgb(世.地);
        if (名 === '--warp-ink') return toRgb(世.字);
        if (名 === '--warp-soft') return toRgb(世.補);
        return ROOT[名] ? toRgb(ROOT[名], 下) : null;   // 共通トークン（棚は .app を染めない）
      }
      return toRgb(v, 下);
    }
    // その要素の地を、世界の色まで遡って解く（半透明は下に重ねる）。
    // **自分の地を含めるかは、前景が何かで変わる。**
    //   文字 … 自分の地の上に載るので含める
    //   印（点）… 自分の地そのものが前景なので、含めると必ず 1:1 になる
    function 地の色(el, 世, 自分も) {
      const 積 = [];
      let n = 自分も ? el : el.parentElement;
      while (n && n !== stage) { if (地.has(n)) 積.push(地.get(n)); n = n.parentElement; }
      let 下 = toRgb(世.地);
      for (let i = 積.length - 1; i >= 0; i--) {
        const c = 解く(積[i], 世, 下);
        if (c) 下 = c;                       // toRgb が rgba を 下 と合成して返す
      }
      return 下;
    }

    // **`inherit` は「世界の色」とは限らない。**
    // `.shelf-me`（下部バーの中の名前）は `color:inherit` で、
    // 場の --warp-ink を受け継ぐように見えるが、間にいる `.shelf-bar` が
    // 自分で `--ink` を宣言しているので、実際に降りてくるのは共通の墨。
    // ここを「inherit＝--warp-ink」と決め打つと、**直っているものを赤にする**
    //（44-4 でバーを場の中へ移した瞬間に、実際にそう出た）。
    // 宣言を持っているいちばん近い先祖まで遡って解く
    function 効く色(el) {
      let n = el;
      while (n && n !== stage) {
        const c = 色.get(n);
        if (c && !/inherit|currentColor/i.test(c)) return c;
        n = n.parentElement;
      }
      return 'var(--warp-ink)';   // どこにも宣言が無ければ、場が配っている色
    }

    // **見えていないものは測らない。**
    // `.cart-meta` は中央以外 `opacity:0`（畳んである）。それを混ぜると
    // 前景と地が完全に一致して 1:1 になり、**直しようのない赤**が6テーマぶん出る
    function 見えている(el) {
      let n = el;
      while (n && n !== stage) {
        if (透.has(n) && 透.get(n) === 0) return false;
        n = n.parentElement;
      }
      return true;
    }

    const 悪い = [], 表 = [];
    const 対象 = [];
    stage.querySelectorAll('*').forEach((el) => {
      if (!色.has(el) && !el.classList.contains('rail-dot')) return;
      if (!見えている(el)) return;
      対象.push(el);
    });
    // **0件なら自明に成立する**ので、先に数を主張する（落とし穴10-b）
    assert(対象.length >= 5, '場の上の要素を実際に拾えている（実際:' + 対象.length + '件）');

    Object.keys(世界).forEach((名) => {
      const 世 = 世界[名];
      対象.forEach((el) => {
        const 点 = el.classList.contains('rail-dot');
        // 点は「塗り」か「輪郭」が信号。塗っていない○は border の色を見る
        const 前景 = 点
          ? (el.classList.contains('on') ? 地.get(el) : 'var(--warp-soft)')
          : 効く色(el);
        if (!前景) return;
        const fg = 解く(前景, 世, toRgb(世.地));
        if (!fg) return;
        const bg = 地の色(el, 世, !点);
        // 自分の opacity で薄まっているなら、そのぶん地に沈む
        const a = 透.has(el) ? 透.get(el) : 1;
        const 実 = a >= 1 ? fg : fg.map((x, i) => Math.round(x * a + bg[i] * (1 - a)));
        const 必要 = 点 ? 3.0 : 4.5;
        const 比 = contrast(実, bg);
        表.push(名 + '/' + (el.className || el.tagName) + '=' + 比);
        if (比 < 必要) {
          悪い.push(名 + '：' + (el.className || el.tagName) +
            '（' + 比 + ' < ' + 必要 + '・色=' + 前景 + '）');
        }
      });
    });
    assert(表.length >= Object.keys(世界).length * 5,
      '6つの世界すべてで測っている（実際:' + 表.length + '組）');
    assertEqual(悪い.join('\n       '), '', '世界の上で読めない文字・印');
    win.close();
  });

  // ================= 指示66-1：新しい見た目（v2）の世界の色 =================
  // **古い世界の色（上の検査たち）はそのまま残す。**古い画面がまだあるあいだ、それを見張る。
  // 新しい世界の色は「上が明るく、下が暗いグラデーション」なので、1色ではなく**3か所**で測る：
  // 上（--wt）・下（--wb）・まん中（CSS の線形グラデーションの既定＝sRGB の各成分の平均）。
  // 線（しきい値）は**数字で書く**——実装の定数を読むと、緩めた日に検査も一緒に緩む（落とし穴10-a）
  const { hex2lab, deltaE2000: dE } = require('../tools/color-diff');
  /** `.v2-w-◯◯{--wt:…;--wb:…;--wi:…;--ws:…;--wa:…;--won:…}` を CSS から読む（コメントは落としてある） */
  function v2世界(css) {
    const out = {};
    for (const m of css.matchAll(/\.v2-w-([a-z0-9_-]+)\s*\{([^{}]*)\}/g)) {
      const o = {};
      for (const t of m[2].matchAll(/--(wt|wb|wi|ws|wa|won)\s*:\s*(#[0-9A-Fa-f]{6})/g)) o[t[1]] = t[2].toUpperCase();
      if (o.wt) out[m[1]] = o;   // 地を持つ行だけ（明暗の作り分けの行は --wt を持たない）
    }
    return out;
  }
  function まん中(a, b) {
    const x = toRgb(a), y = toRgb(b);
    return '#' + x.map((v, i) => Math.round((v + y[i]) / 2).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  /** 3か所の地（上・まん中・下） */
  function 三か所(w) { return { 上: w.wt, まん中: まん中(w.wt, w.wb), 下: w.wb }; }
  /** 色の決まりを1つの表に当てて、外れたものを返す（本物の表にも、わざと壊した表にも同じ物差しを当てる） */
  function v2の色の外れ(W) {
    const bad = [];
    const 名 = Object.keys(W);
    for (let i = 0; i < 名.length; i++) {
      for (let j = i + 1; j < 名.length; j++) {
        const A = 三か所(W[名[i]]), B = 三か所(W[名[j]]);
        ['上', 'まん中', '下'].forEach((k) => {
          const d = dE(hex2lab(A[k]), hex2lab(B[k]));
          if (d < 10.8) bad.push(名[i] + '×' + 名[j] + '（' + k + '）ΔE2000 ' + d.toFixed(2) + ' < 10.8');
        });
      }
    }
    名.forEach((n) => {
      const 地 = 三か所(W[n]);
      ['上', 'まん中', '下'].forEach((k) => {
        const 字 = contrast(toRgb(W[n].wi), toRgb(地[k]));
        const 薄 = contrast(toRgb(W[n].ws), toRgb(地[k]));
        if (字 < 7.8) bad.push(n + '（' + k + '）字が ' + 字 + ' < 7.8');
        if (薄 < 6.7) bad.push(n + '（' + k + '）薄い字が ' + 薄 + ' < 6.7');
      });
    });
    return bad;
  }
  const V2W = v2世界(CSS_ONLY);

  await r.test('新しい見た目の余白：決まりの数（4・8・12・16・24・32…）のほかの数を、ふやさない（正本 12-6・2026-12-25 本人の決め）', async () => {
    // **これから作る画面からの決まり。**いまある分は直さないので、数だけ覚えておいて、それより増えたら赤にする
    const いま = 543;
    const v2 = (css) => cssRules(css).filter((x) => x.sel.indexOf('.v2') !== -1);
    const a = spacings(v2(CSS_ONLY));
    assert(a.全部.length > 800, '余白を数えられている（' + a.全部.length + '）');   // 型(b)
    assert(a.外.length <= いま, '決まりの外の余白が ' + a.外.length + '（いままで ' + いま + '）。足した規則の padding・margin・gap を、4・8・12・16・24・32（大きい画面は 48・64・96 も）から選び直す');
    assert(a.外.length > いま - 30, '決まりの外の余白が ' + a.外.length + ' までへった。この検査の「いま」（' + いま + '）を下げておく');
    // わざと外の数を足したら、ふえる（calc・var の中と、1〜3px は数えない）
    assertEqual(spacings(v2(CSS_ONLY + '.v2 .x{padding:10px 8px 7px;margin:-18px 0 0 2px;gap:calc(10px + var(--a,5px)) 24px;width:77px}')).外.join(','), a.外.concat([10, 7, 18]).join(','), '足した3つ');
  });

  await r.test('ΔE2000 の計算が、Sharma らの検証データで正しい値を返す（指示66-1・落とし穴19）', async () => {
    // 新しい世界の色の門（どの2つも ΔE2000 ≥ 10.8）は、この計算を信じて引く。
    // CLAUDE.md は「Sharma らの検証データ9件で先に検算してある」と書いていたが、
    // **その検算はリポジトリのどこにも残っていなかった**（指示66-1 の着手前に見つけた）。
    // 公表された組（Sharma, Wu, Dalal 2005 の表）を、ここで毎回当てる
    const 組 = [
      [[50.0000, 2.6772, -79.7751], [50.0000, 0.0000, -82.7485], 2.0425],
      [[50.0000, 3.1571, -77.2803], [50.0000, 0.0000, -82.7485], 2.8615],
      [[50.0000, 2.8361, -74.0200], [50.0000, 0.0000, -82.7485], 3.4412],
      [[50.0000, -1.3802, -84.2814], [50.0000, 0.0000, -82.7485], 1.0000],
      [[50.0000, 0.0000, 0.0000], [50.0000, -1.0000, 2.0000], 2.3669],
      [[50.0000, 2.5000, 0.0000], [73.0000, 25.0000, -18.0000], 27.1492],
      [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644]
    ];
    組.forEach((x, i) => {
      const d = dE(x[0], x[1]);
      assert(Math.abs(d - x[2]) < 0.0001, '組' + (i + 1) + '：' + x[2] + ' のはず（実際 ' + d.toFixed(4) + '）');
      assert(Math.abs(dE(x[1], x[0]) - x[2]) < 0.0001, '組' + (i + 1) + '：向きを入れ替えても同じ');
    });
  });

  await r.test('新しい世界の色は13あり、名前は「今の世界＋待合」と両方向で合う（指示66-1）', async () => {
    const 名 = Object.keys(V2W).sort();
    // **数を先に主張する**（型b）。0件なら「全部離れている」は自明に成立する
    assertEqual(名.length, 13, '新しい世界の色が13ある（実際:' + 名.join('・') + '）');
    const 期待 = THEME_NAMES.concat(['wait']).sort();
    assertEqual(名.join('・'), 期待.join('・'),
      '新しい世界の名前が、今のカセットの世界（.app.theme-◯◯）と待合（wait）にちょうど一致する');
    名.forEach((n) => ['wt', 'wb', 'wi', 'ws', 'wa', 'won'].forEach((k) =>
      assert(V2W[n][k], n + '：--' + k + ' を持っている')));
  });

  await r.test('新しい世界の色：どの2つも ΔE2000 ≥ 10.8、字 7.8・薄い字 6.7 以上（上・まん中・下）（指示66-1）', async () => {
    const 名 = Object.keys(V2W);
    assertEqual(名.length, 13, '13の世界を読めている');   // 型(b)
    let 組 = 0;
    for (let i = 0; i < 名.length; i++) for (let j = i + 1; j < 名.length; j++) 組++;
    assertEqual(組 * 3, 234, '78組×3か所＝234を測る');
    assertEqual(v2の色の外れ(V2W).join('\n       '), '', '新しい世界の色の決まりから外れている');
  });

  await r.test('新しい世界の色：主ボタンの字と、5秒以下の札の白い数字が読める（指示66-1）', async () => {
    // 明るい世界の主ボタン＝地が字の色（wi）・字が反転色（won）。暗い世界＝地が強調（wa）・字が #141414
    // 明るい世界は V2.LIGHT が正本（指示68-3 でみんなと同じが足された）
    const 明るい = Object.keys(require('../public/js/v2-kit.js').LIGHT);
    const bad = [];
    Object.keys(V2W).forEach((n) => {
      const w = V2W[n];
      const 比 = 明るい.indexOf(n) >= 0 ? contrast(toRgb(w.won), toRgb(w.wi)) : contrast(toRgb('#141414'), toRgb(w.wa));
      if (比 < 4.5) bad.push(n + '：主ボタンの字が ' + 比 + ' < 4.5');
    });
    assertEqual(bad.join('\n       '), '', '主ボタンで読めない世界');
    const 赤 = /--v2-red\s*:\s*(#[0-9A-Fa-f]{6})/.exec(CSS_ONLY);
    assert(赤, '5秒以下の札の赤（--v2-red）が宣言されている');
    assert(contrast(toRgb('#FFFFFF'), toRgb(赤[1])) >= 4.5, '赤い札の白い数字が 4.5 以上（' + contrast(toRgb('#FFFFFF'), toRgb(赤[1])) + '）');
  });

  await r.test('新しい世界の色：この検査が、わざと近づけた色で本当に赤くなる（落とし穴10）', async () => {
    // 検体はその場で組み立てる（実データを名指しで壊さない・落とし穴10-d）
    const 名 = Object.keys(V2W);
    assert(名.length === 13, '本物の表が読めている');
    const 近い = JSON.parse(JSON.stringify(V2W));
    近い[名[1]].wt = 近い[名[0]].wt; 近い[名[1]].wb = 近い[名[0]].wb;   // 2つの世界を同じ地にする
    assert(v2の色の外れ(近い).some((s) => s.indexOf('ΔE2000') >= 0), '同じ地の2つの世界を、ΔE で捕まえる');
    const 薄い = JSON.parse(JSON.stringify(V2W));
    薄い[名[2]].ws = 薄い[名[2]].wt;                                     // 薄い字を地と同じにする
    assert(v2の色の外れ(薄い).some((s) => s.indexOf('薄い字') >= 0), '読めない薄い字を捕まえる');
  });

  await r.test('正本の「新しい世界の色」の表と、実装が一致する（両方向・指示66-1）', async () => {
    // 正本 1-2 の行は `| 🟡 待合 \`v2-w-wait\` | \`#上\` | \`#下\` | \`#字\` | \`#薄い字\` | … |` の形。
    // 古い表（`theme-◯◯`）とは名前の形で分かれるので、上の古い検査とは混ざらない
    const md = fs.readFileSync(path.join(__dirname, '..', 'docs', 'デザインの正本.md'), 'utf8');
    const 行 = Array.from(md.matchAll(
      /^\|[^|]*`v2-w-([a-z]+)`[^|]*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|/gm
    )).map((m) => ({ 名: m[1], wt: m[2], wb: m[3], wi: m[4], ws: m[5] }));
    assertEqual(行.length, 13, '正本に新しい世界の色が13行ある（実際:' + 行.map((x) => x.名).join('・') + '）');
    const bad = [];
    行.forEach((x) => {
      const w = V2W[x.名];
      if (!w) { bad.push(x.名 + '：正本にあるのに、実装に .v2-w-' + x.名 + ' が無い'); return; }
      ['wt', 'wb', 'wi', 'ws'].forEach((k) => { if (x[k].toUpperCase() !== w[k]) bad.push(x.名 + '：--' + k + ' が 正本=' + x[k] + ' / 実装=' + w[k]); });
    });
    Object.keys(V2W).forEach((n) => { if (!行.some((x) => x.名 === n)) bad.push(n + '：実装にあるのに、正本に行が無い'); });
    assertEqual(bad.join('\n       '), '', '正本と実装が食い違っている');
  });

  r.finish();
})();
