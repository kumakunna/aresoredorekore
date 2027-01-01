// tools/tsun-run.js — まだ詰んでない を、画面なしで最後まで通す（こわれた数・止まる所・終わらない所をさがす）
//
//   node tools/tsun-run.js [--god] [--stage 0,1] [--diff 1] [--style 0] [--seed 1,2] [--daily] [--endless] [--sec 1800]
//     --god      たおれない王さま。全部の相手を、ボスに勝つ所まで見る（強さは測れない）
//     --daily    今日の一局の7つ　　--endless 終わりなし
//
// 見る物：数がこわれない（NaN）・選ぶ札がかならずある・同じ所で止まらない・持てる数をこえない・途中の保存から続けられる。
// --god の「終わらない（play・のこり◯）」は、こわれているとはかぎらない：でたらめに選んだ弱い組み合わせだと、時間がたつほど敵が固くなって、盤が埋まる（ふつうの王さまなら、そこで負ける）。
// 本当に止まったのは、「1分、何も変わらない」と「ボスをたおしたのに、終わらない」。
// 動かし方は、近い敵からはなれながら回る（のこりが少なくなったら、自分から行く）だけ。人より下手なので、「勝てるか」は見ない。
'use strict';
const path = require('path'), J = path.join(__dirname, '..', 'public', 'tsundenai', 'js'), D = require(path.join(J, 'data.js')), X = require(path.join(J, 'sim.js')), Sim = X.Sim || X;
const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k), list = (k, d) => { const i = argv.indexOf('--' + k); return i === -1 ? d : String(argv[i + 1]).split(',').map(Number); };
const GOD = has('god'), SEC = list('sec', [1800])[0], seeds = list('seed', [1]), styles = list('style', [0]), stages = list('stage', D.STAGES.map((s, i) => i)), diffs = list('diff', [1]);
const BASE = { view: [10, 21.6], polish: {}, body: {}, oldOk: D.WEAPONS.filter((w) => w.old).map((w) => w.id), roll: 1, snacks: 3 };
let bad = 0;

function play(o, name) {
  const t0 = Date.now(), R = (n) => { o.r = (o.r * 48271 + 11) % 2147483647; return o.r % n; }; o.r = o.seed * 7919 + 13; let s = new Sim(Object.assign({}, BASE, o)), i = 0, top = 0, modes = {}, last = [0, 0], why = ''; s.started = true; s.step(0, 0);
  const ng = (m) => { why = m; }, 印 = () => [s.kills, s.lv, Math.max(1, Math.round(s.hp)), s.weapons.length, s.items.length, s.pending].join(); let boss = 0;
  /** 途中で閉じて、「つづきから」で開く。数と、えらんでいる途中だったことが、もどるか */
  const 開き直す = () => { if (o.daily) return; const a = 印(), m = s.mode, run = JSON.parse(JSON.stringify(s.save())); s = new Sim(Object.assign({}, BASE, o, { load: run })); s.started = true; s.near(s.x, s.y, 3, () => {}); const b = 印(); if (a !== b) ng('保存の前 ' + a + ' と後 ' + b); for (let k = 0; k < 90 && s.mode === 'play' && k < (m === 'play' ? 1 : 90); k++) s.step(0, 0); if (m !== 'play' && s.mode !== m) ng('「' + m + '」の途中で閉じたら「' + s.mode + '」になった'); modes.reopen = (modes.reopen || 0) + 1; };
  for (; i < 60 * SEC && !why; i++) {
    s.ev.forEach((e) => { modes[e.k] = (modes[e.k] || 0) + 1; }); s.ev.length = 0; if (/pick|nari|snack/.test(s.mode) && R(7) === 0) { 開き直す(); if (why) break; }
    if (s.mode === 'pick') { if (!s.pick3 || !s.pick3.length) { ng('選ぶ札が無い'); break; } if (s.rolls > 0 && R(5) === 0 && s.reroll) s.reroll(); s.take(s.pick3[R(s.pick3.length)]); continue; }
    if (s.mode === 'nari') { const L = s.promotable(); if (!L.length) { ng('成れる駒が無い'); break; } s.promote(L[R(L.length)].id); continue; }
    if (s.mode === 'snack') { if (!s.snack2 || !s.snack2.length) { ng('おやつが無い'); break; } s.takeSnack(s.snack2[R(s.snack2.length)]); continue; }
    if (s.mode === 'mate') { const L = s.mate.exits; if (!L.length) { ng('王手：逃げ道が無い'); break; } const e = L[R(L.length)]; s.mateMove(e[0], e[1]); if (s.hold) { s.hold(); s.release(); } continue; }      // 本物の画面（main.js）と同じ：「ため」のあと、もとにもどす。ここで s.mode を自分で書くと、逃げた時の衝撃で勝った回を見のがす（2027-01-02）
    if (s.mode === 'lost' || (s.mode === 'won' && s.wonT > 4)) break;
    let x = Math.cos(i / 240) * 0.9, y = Math.sin(i / 240) * 0.9; s.near(s.x, s.y, 3.2, (j) => { const dx = s.x - s.ex[j], dy = s.y - s.ey[j], d = Math.max(0.2, Math.hypot(dx, dy)); x += dx / d / d; y += dy / d / d; }); 
    if (s.n && s.n < 90) { let b = -1, bd = 1e9; for (let k = 0; k < s.n; k++) { const j = s.act[k], d = Math.hypot(s.ex[j] - s.x, s.ey[j] - s.y); if (d < bd) { bd = d; b = j; } } if (bd > 2.6) { x = s.ex[b] - s.x; y = s.ey[b] - s.y; } }      // のこりが少ない時は、自分から行く
    const l = Math.hypot(x, y) || 1;
    if (i % 420 === 419 && s.stand.length) s.use(R(s.stand.length)); if (GOD && s.mode === 'play') s.hp = s.maxhp; s.step(x / l, y / l); top = Math.max(top, s.n);
    if (!isFinite(s.x + s.y + s.hp + s.xp + s.pts + s.kills)) ng('数がこわれた ' + [s.x, s.y, s.hp, s.xp, s.pts, s.kills].join()); if (s.stand.length > D.STAND) ng('駒台が ' + s.stand.length + '枚'); if (s.weapons.length > D.SLOTS.weapon || s.items.length > D.SLOTS.item) ng('持てる数をこえた'); if (!s.endless && s.kills > s.stage.total + 3000) ng('たおした数が多すぎる ' + s.kills);
    if (s.boss && s.mode === 'play' && !(s.eh[s.boss.i] > 0)) ng('ボスをたおしたのに、終わらない');
    if (i % 3600 === 0) { if (i && s.mode === 'play' && !s.boss && s.kills === last[0] && s.n === last[1]) ng('1分、何も変わらない'); last = [s.kills, s.n]; }
    // ときどき、保存して開き直す
    if (i % 7200 === 7199 && s.mode === 'play' && !s.boss) 開き直す();      // ボス戦は、つぎの行で1回だけ（開き直すたびに、ボスがはじめからになる）
    if (s.boss && !boss && s.arena && s.arena.t > 20) { boss = 1; 開き直す(); if (!why && !s.boss) { for (let k = 0; k < 120 && !s.boss; k++) s.step(0, 0); if (!s.boss) ng('ボス戦の途中で閉じたら、ボスがいない'); } }
  }
  if (!why && GOD && !s.endless && s.mode !== 'won') why = SEC + '秒たっても、終わらない（' + s.mode + '・のこり' + s.left() + '）'; if (why) bad++;
  console.log((why ? '❌ ' + why + ' … ' : '✅ ') + name + '：' + s.mode + '・' + Math.round(s.t) + '秒・' + s.kills + '枚・Lv' + s.lv + '・同時に' + top + '枚・王手' + s.escapes + (modes.reopen ? '・開き直し' + modes.reopen : '') + '（' + ((Date.now() - t0) / 1000).toFixed(0) + '秒で）');
}

if (has('daily')) D.DAILY.forEach((m, k) => seeds.forEach((seed) => play({ stage: k % 4, diff: 1, style: k % 6, seed, mod: m.mod, daily: '2027-01-0' + (k + 1) }, '今日の一局「' + m.name + '」')));
else if (has('endless')) seeds.forEach((seed) => play({ endless: true, diff: 1, style: 0, seed }, '終わりなし 種' + seed));
else stages.forEach((stage) => diffs.forEach((diff) => styles.forEach((style) => seeds.forEach((seed) => play({ stage, diff, style, seed }, D.STAGES[stage].name + '・' + D.DIFFS[diff].name + '・' + D.STYLES[style].name + '・種' + seed)))));
console.log(bad ? '❌ ' + bad + '件' : '✅ 全部通った'); process.exit(bad ? 1 : 0);
