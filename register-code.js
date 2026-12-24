// register-code.js — 登録の合言葉の照合
//
// 指示80（2026-12-24）から、登録に合言葉は**いらない**。荒らされた時に、くまくんが /kanri で「いる」にした間だけ使う（accounts.js）。
//
// 照合は「前後の空白を落とす」「大文字小文字を区別しない」。
// スマホのキーボードは先頭を勝手に大文字にしたり、貼り付けに空白を混ぜたりする。
// そこで弾かれても、遊ぶ人には「合っているのに違うと言われる」としか見えず、
// 自分では直しようがない（プレイヤーファースト）。

function normalizeCode(s) {
  return String(s == null ? '' : s).trim().toLowerCase();
}

function matchesRegisterCode(input, codes) {
  const typed = normalizeCode(input);
  if (!typed) return false;
  return (codes || []).some((c) => normalizeCode(c) === typed);
}

module.exports = { normalizeCode, matchesRegisterCode };
