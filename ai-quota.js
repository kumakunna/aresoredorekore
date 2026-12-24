// ai-quota.js — AI の説明を、何回まで頼めるか（指示80）
//
// Google の無料枠は、1つのプロジェクト（＝みんな）で分けあう。flash-lite は、1日500回・1分15回くらい（2026年12月に調べた数。
// 本当の数は AI Studio の画面で見る）。使いきると、次の日まで、だれも使えなくなる。だから、こちらで先に止める。
// 「1日」は Google と同じ区切り（アメリカ西海岸の0時＝日本の16時か17時）。
// 数はメモリの中だけ（サーバーが動き直すと0から）。
//
// **AI を使う所を足す時は、ここを通す**（みんなで1つの数え方にするため、同じ shared を使う）：
//   const quota = require('./ai-quota').shared;
//   if (!quota.take({ userId, ip })) …使えない時の道へ…

'use strict';

const { createHits } = require('./hits');

const LIMITS = {
  day: 450,                                  // ぜんぶで、1日に
  guestDay: 150,                             // そのうち、ログインしていない人たちで
  accountDay: 100,                           // 1つのアカウントで
  ip: { ms: 10 * 60 * 1000, n: 40 },         // 同じ所（IP）から10分に
  name: 30, words: 10, word: 30              // 送れる字の長さと、言葉の数（いまのお題は、名前6字・禁止ワード3つがいちばん多い）
};
const dayOf = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

function createAiQuota(opts) {
  const o = opts || {}, now = o.now || (() => Date.now()), L = Object.assign({}, LIMITS, o.limits || {}), hits = createHits(now);
  let day = '', n = {};
  const count = (k) => n[k] || 0;
  return {
    limits: L,
    /** 1回使う。使ってよければ true（数える）、だめなら false */
    take(who) {
      const w = who || {}, d = dayOf(now());
      if (d !== day) { day = d; n = {}; }
      const mine = w.userId ? 'u' + w.userId : 'guest', max = w.userId ? L.accountDay : L.guestDay;
      if (count('all') >= L.day || count(mine) >= max || hits.full(String(w.ip), L.ip)) return false;
      n.all = count('all') + 1; n[mine] = count(mine) + 1; hits.add(String(w.ip), L.ip);
      return true;
    },
    /** 送ってよい形か。よければ、いる物だけにして返す。だめなら null */
    shape(body) {
      const b = body || {}, ok = (v, max) => typeof v === 'string' && Array.from(v).length <= max;
      const list = (v) => v === undefined || v === null || (Array.isArray(v) && v.length <= L.words && v.every((x) => ok(x, L.word)));
      if (!ok(b.name, L.name) || !b.name.trim() || !list(b.ng_words) || !list(b.avoid)) return null;
      return { name: b.name, ng_words: b.ng_words || undefined, hint: !!b.hint, avoid: b.avoid || undefined };
    }
  };
}

module.exports = { createAiQuota, LIMITS, shared: createAiQuota() };
