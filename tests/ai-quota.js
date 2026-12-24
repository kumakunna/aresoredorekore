// tests/ai-quota.js — AI の説明を頼める回数（ai-quota.js・指示80）
//
// Google の無料枠はみんなで1つ。使いきる前に、こちらで止める。数の期待値は、具体の数で書く（落とし穴10-a）。

const { createRunner, assert, assertEqual } = require('./harness');
const { createAiQuota } = require('../ai-quota');

const MIN = 60 * 1000;
const at = (iso) => { const t = { at: Date.parse(iso) }; return { t, Q: createAiQuota({ now: () => t.at }) }; };
/** n 回頼んで、通った数を返す。所（IP）は per 回ごとに変える */
const use = (Q, n, who, per) => { let ok = 0; for (let i = 0; i < n; i++) if (Q.take(Object.assign({ ip: (who.tag || 'g') + Math.floor(i / (per || 40)) }, who))) ok++; return ok; };

(async function main() {
  const r = createRunner('ai-quota：AI を頼める回数');

  await r.test('1つの所から10分に40回。10分たてば、また使える', () => {
    const { t, Q } = at('2026-12-24T10:00:00Z');
    assertEqual(use(Q, 60, { ip: '1.1.1.1' }), 40, '40回で止まる'); assert(Q.take({ ip: '2.2.2.2' }), 'ほかの所は使える');
    t.at += 10 * MIN; assert(Q.take({ ip: '1.1.1.1' }), '10分たてば使える');
  });

  await r.test('1日：ログインしていない人たちは合わせて150回・1つのアカウントは100回・ぜんぶで450回', () => {
    const { Q } = at('2026-12-24T10:00:00Z');
    assertEqual(use(Q, 300, {}), 150, 'ログインしていない人たち');
    assertEqual(use(Q, 200, { userId: 1, tag: 'a' }), 100, 'アカウント1');
    assertEqual(use(Q, 200, { userId: 2, tag: 'b' }), 100, 'アカウント2');
    assertEqual(use(Q, 200, { userId: 3, tag: 'c' }), 100, 'アカウント3');
    assertEqual(use(Q, 200, { userId: 4, tag: 'd' }), 0, 'ぜんぶで450回に届いたら、だれも使えない');
  });

  await r.test('1日の区切りは、アメリカ西海岸の0時（冬は日本の17時）', () => {
    const { t, Q } = at('2026-12-24T07:00:00Z');
    assertEqual(use(Q, 300, {}), 150, '使いきる');
    t.at = Date.parse('2026-12-24T07:59:00Z'); assert(!Q.take({ ip: 'z' }), '16時59分は、まだ使えない');
    t.at = Date.parse('2026-12-24T08:01:00Z'); assert(Q.take({ ip: 'z' }), '17時1分から使える');
  });

  await r.test('送れる形：いまのお題は通る。長い字・多すぎる言葉・字でない物は断る', () => {
    const { Q } = at('2026-12-24T10:00:00Z');
    const a = Q.shape({ name: '傘', ng_words: ['雨', 'さす', '開く'], hint: true, avoid: ['ぬれる'], extra: 'x' });
    assertEqual(JSON.stringify(a), JSON.stringify({ name: '傘', ng_words: ['雨', 'さす', '開く'], hint: true, avoid: ['ぬれる'] }), 'いる物だけになる');
    assert(Q.shape({ name: '傘' }), '名前だけでもよい');
    [undefined, {}, { name: '' }, { name: '  ' }, { name: 'あ'.repeat(31) }, { name: { a: 1 } }, { name: '傘', ng_words: 'x' }, { name: '傘', ng_words: Array(11).fill('x') }, { name: '傘', avoid: ['あ'.repeat(31)] }, { name: '傘', avoid: [1] }]
      .forEach((b) => assertEqual(Q.shape(b), null, JSON.stringify(b)));
  });

  r.finish();
})();
