// hits.js — 「この長さの間に、何回まで」を数える小さい道具（指示80）
//
// 使う所：accounts.js（登録・ログイン）・ai-quota.js（AI の説明）。数の決まりは、それぞれの LIMITS に置く。
// 数はメモリの中だけ（サーバーが動き直すと0から）。

'use strict';

const KEEP = 5000;   // 覚えておく数。こえたら、期限が切れた物から捨てる

function createHits(now) {
  const t = now || (() => Date.now()), m = new Map();
  const live = (k) => { const h = m.get(k); return h && t() < h.until ? h : null; };
  return {
    /** もう n 回に達しているか（数えない） */
    full(k, rule) { const h = live(k); return !!h && h.n >= rule.n; },
    /** 1回数える */
    add(k, rule) {
      let h = live(k);
      if (!h) {
        if (m.size >= KEEP) m.forEach((v, key) => { if (t() >= v.until) m.delete(key); });
        m.set(k, h = { until: t() + rule.ms, n: 0 });
      }
      h.n++;
    }
  };
}

module.exports = { createHits };
