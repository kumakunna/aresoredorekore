// tests/tsundenai.js — まだ詰んでない（public/tsundenai/）：札の文と本当の数・使わない言葉・むずかしさ・記録
//
// 「説明を読んでも分からない」を直した（2027-01-01 くまくんの頼み）。また、ずれていかないように見張る。
// 遊びの動きは画面なしで進められる（sim.js は node でも動く）。絵と指は、本物の Chrome で見る
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { createRunner, assert, assertEqual } = require('./harness');
const G = path.join(__dirname, '..', 'public', 'tsundenai'), J = path.join(G, 'js'), D = require(path.join(J, 'data.js')), SIM = require(path.join(J, 'sim.js')), Sim = SIM.Sim || SIM, BOX = require('../box-save.js').GAMES.tsundenai;

/** 記録の部品（save.js）を、localStorage のある所で読む */
function 記録(text) {
  const m = {}; if (text != null) m['tsundenai.v1'] = text;
  const w = { TD: D }; new Function('self', 'localStorage', fs.readFileSync(path.join(J, 'save.js'), 'utf8'))(w, { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }); return { S: w.Save, m };
}
/** 画面なしで進める。近い敵からはなれながら回る、かんたんな動かし方 */
function 遊ぶ(o, sec) {
  const s = new Sim(Object.assign({ stage: 0, diff: 1, style: 0, seed: 11, view: [10, 21.6], polish: {}, body: {}, oldOk: [], roll: 0, snacks: 2 }, o)); s.started = true; s.step(0, 0);
  for (let i = 0; i < 60 * sec; i++) {
    s.ev.length = 0; if (s.mode === 'pick') { s.take(s.pick3[s.lv % s.pick3.length]); continue; } if (s.mode === 'nari') { s.promote(s.promotable()[0].id); continue; } if (s.mode === 'snack') { s.takeSnack(s.snack2[0]); continue; }
    if (s.mode === 'mate') { const e = s.mate.exits[0]; s.mateMove(e[0], e[1]); s.mode = 'play'; continue; } if (s.mode !== 'play') break;
    let x = Math.cos(i / 240) * 0.9, y = Math.sin(i / 240) * 0.9; s.near(s.x, s.y, 3.2, (j) => { const dx = s.x - s.ex[j], dy = s.y - s.ey[j], d = Math.max(0.2, Math.hypot(dx, dy)); x += dx / d / d; y += dy / d / d; }); const l = Math.hypot(x, y) || 1; s.step(x / l, y / l);
  }
  return s;
}
const 数 = (s) => +/(\d+(?:\.\d+)?)/.exec(s)[1];
/** 「1.4倍」と書いた物が、本当にそのくらいか（0.08 まで） */
function 倍(s, v, what) { const m = /(\d(?:\.\d+)?)倍/.exec(s); assert(m, what + '：倍の数が文に無い「' + s + '」'); assert(Math.abs(+m[1] - v) <= 0.08, what + '：文は ' + m[1] + '倍、本当は ' + v.toFixed(2) + '倍「' + s + '」'); }

(async () => {
  const r = createRunner('tsundenai：まだ詰んでない');

  await r.test('1 道具の札：3段とも、書いてある数が本当の数と合う', async () => {
    const f = { sensu: (s, v, w) => 倍(s, 1 + v, w), tokei: (s, v, w) => 倍(s, 1 / (1 - v), w), zabuton: (s, v, w) => assertEqual(数(s), v, w), haori: (s, v, w) => assertEqual(+/、(\d+) ですむ/.exec(s)[1], Math.round(10 * (1 - v)), w), setta: (s, v, w) => 倍(s, 1 + v, w),
      fukuro: (s, v, w) => 倍(s, 1 + v, w), josho: (s, v, w) => assertEqual(+/(\d)割/.exec(s)[1], Math.round(v * 10), w), megane: (s, v, w) => assertEqual(数(s), Math.round(1 / (v + D.KING.crit)), w), kyosoku: (s, v, w) => assertEqual(数(s), v, w), ocha: (s, v, w) => assertEqual(+/体力が (\d+)/.exec(s)[1], v, w) };
    assertEqual(D.ITEMS.map((i) => i.id).sort().join(), Object.keys(f).sort().join(), '道具を足したら、ここにも1行'); D.ITEMS.forEach((i) => { assertEqual(i.up.length, i.v.length, i.name); i.up.forEach((s, n) => f[i.id](s, i.v[n], i.name + ' Lv' + (n + 1))); });
  });

  await r.test('2 駒の札：「◯倍」「◯枚・◯本・◯つ」が、表の数と合う', async () => {
    let n = 0; D.WEAPONS.forEach((w) => { assertEqual(w.up.length, 5, w.name); w.up.forEach((s, i) => {
      const what = w.name + ' Lv' + (i + 1); if (i && /強さが/.test(s)) { 倍(s, w.dmg[i] / w.dmg[i - 1], what); n++; } if (i && /広さが/.test(s)) { 倍(s, Math.pow(w.r[i] / w.r[i - 1], 2), what); n++; }
      const m = /(\d)(?:枚に|枚で|本に|つ落とす|か所)/.exec(s); if (m && w.n) { assertEqual(+m[1], w.n[i], what + '「' + s + '」'); n++; } }); });
    assert(n >= 24, '見くらべた数が少なすぎる：' + n);
  });

  await r.test('3 組み合わせ・作戦・おやつ・体の札も、数が合う', async () => {
    const by = (L, id) => L.filter((x) => x.id === id)[0], F = (id) => by(D.FORMS, id), S = (id) => by(D.STYLES, id), O = (id) => by(D.SNACKS, id), B = (id) => by(D.BODY, id);
    ['kinzoko', 'anaguma'].forEach((id) => assertEqual(+/、(\d+) ですむ/.exec(F(id).say)[1], Math.round(20 * (1 - F(id).guard)), F(id).name)); assertEqual(数(F('suzume').say), F('suzume').kyo, '雀刺し'); 倍(F('bogin').say, F('bogin').gin, '棒銀'); assertEqual(数(F('oni').say), F('oni').stun, '鬼殺し'); assertEqual(数(F('mino').say), F('mino').shield, '美濃囲い'); ['hikaku', 'kodai'].forEach((id) => 倍(F(id).say, 1 + F(id).atk, F(id).name));
    倍(S('bogin').say, 1 + S('bogin').spd, '作戦 棒銀'); 倍(S('anaguma').say, S('anaguma').hp, '作戦 穴熊'); 倍(S('ibisha').say, S('ibisha').big, '作戦 居飛車'); assertEqual(数(S('onigoroshi').say), Math.round(1 / (S('onigoroshi').crit + D.KING.crit)), '作戦 鬼殺し'); assertEqual(+/使うと、(\d)秒/.exec(S('kakukawari').say)[1], S('kakukawari').rush, '作戦 角交換'); 倍(S('chu').say, S('chu').oldAtk, '作戦 中将棋'); assertEqual(+/が(\d)枚/.exec(S('fusanbyo').say)[1], S('fusanbyo').drops.length, '作戦 歩三兵');
    assertEqual(数(O('daifuku').say), O('daifuku').hp, '豆大福'); 倍(O('dango').say, 1 + O('dango').atk, 'みたらし団子'); assertEqual(数(O('purin').say), O('purin').think, 'プリン'); 倍(O('soda').say, 1 / (1 - O('soda').cd), 'メロンソーダ'); 倍(O('unaju').say, 1 + O('unaju').big, 'うな重'); assertEqual(+/が、(\d)つ/.exec(O('taiyaki').say)[1], O('taiyaki').drops, 'たい焼き');
    assertEqual(数(B('hp').say), B('hp').v, '体力'); assertEqual(+/(\d)割/.exec(B('pick').say)[1], Math.round(B('pick').v * 10), '手のひら'); assertEqual(数(B('think').say), B('think').v, '集中');
  });

  await r.test('4 札とボタンに、分かりにくい言葉を使わない（将棋の言葉は、名前と実況と「詰み」「王手」だけ）', async () => {
    const だめ = /長考|会心|駒得|待った|当たり\s*[+＋\d]|評価値|経験値|駒台|持ち駒|封じ手|投了|対局(?!室)|勝率|クリティカル|ダメージ|クールダウン|バフ|[+＋]\s*\d+\s*%/, 文 = [];
    D.WEAPONS.forEach((w) => { w.up.forEach((s) => 文.push(s)); 文.push(w.pro.say); }); D.ITEMS.forEach((i) => i.up.forEach((s) => 文.push(s))); D.FORMS.forEach((f) => 文.push(f.say, f.short)); D.STYLES.forEach((s) => 文.push(s.say)); Object.keys(D.DROPS).forEach((k) => 文.push(D.DROPS[k].say)); D.SNACKS.forEach((s) => 文.push(s.say)); D.BODY.forEach((b) => 文.push(b.say)); D.DAILY.forEach((d) => 文.push(d.say)); D.DIFFS.forEach((d) => 文.push(d.name, d.sub));
    assert(文.length > 110, '文の数 ' + 文.length); 文.forEach((s) => assert(!だめ.test(s), '分かりにくい言葉：「' + s + '」'));
    const H = fs.readFileSync(path.join(G, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, ''); (H.match(/>[^<>]*[ぁ-んァ-ヶ一-龠][^<>]*</g) || []).forEach((s) => assert(!だめ.test(s), '画面の字：' + s));
    assertEqual(D.DIFFS.map((d) => d.name).join(), 'やさしい,ふつう,むずかしい', 'むずかしさの名前'); assert(/<h2>王手<\/h2>/.test(H), '「王手」は残す');
  });

  await r.test('5 札の字は短い：1枚 26字まで（組み合わせは 32字まで）。全部の札に文がある', async () => {
    D.WEAPONS.forEach((w) => w.up.concat(w.pro.say).forEach((s) => assert(s && s.length <= 26, w.name + '「' + s + '」' + s.length))); D.ITEMS.forEach((i) => i.up.forEach((s) => assert(s && s.length <= 26, i.name + '「' + s + '」' + s.length))); D.FORMS.forEach((f) => assert(f.say.length <= 32 && f.short.length <= 16, f.name + '「' + f.say + '」' + f.say.length + '「' + f.short + '」' + f.short.length));
  });

  await r.test('6 むずかしさの数は、くまくんが「普通におもろい」と言った形のまま（2027-01-01）。変える時は、わざと変えて、下の字も直す', async () => {
    const o = { KINDS: D.KINDS.map((k) => [k.id, k.hp, k.spd, k.dmg, k.pt]), W: D.WEAPONS.map((w) => [w.id, w.n, w.dmg, w.cd, w.r, w.w, w.len, w.rad, w.pierce]), I: D.ITEMS.map((i) => [i.id, i.v]), DIFFS: D.DIFFS.map((d) => [d.hp, d.dmg, d.den, d.oil]), RATE: D.RATE, MIN_A: D.MIN_A, HP_T: D.HP_T, ST: D.STAGES.concat([D.ENDLESS]).map((s) => [s.id, s.total, s.slow, s.aims, s.hp, s.dmg, s.spd, s.bossHp, s.mix, s.ev, s.boss]), KING: D.KING };
    assertEqual(crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 10), '22b6965377', '数の表'); assertEqual([1, 2, 5, 10, 20].map(D.need).join(), '6,13,42,113,337', 'つぎのレベルまで');
  });

  await r.test('7 遊びが進む：2分で、たおして・拾って・レベルが上がる。金の駒を集めると輪がたまる', async () => {
    const s = 遊ぶ({ diff: 0 }, 120); assert(s.kills > 60, 'たおした数 ' + s.kills); assert(s.lv >= 5, 'レベル ' + s.lv); assert(s.kills <= s.stage.total && s.hp <= s.maxhp && isFinite(s.x + s.y + s.hp), '数がこわれていない'); assert(s.weapons.length >= 2, '駒がふえている');
  });

  await r.test('8 途中で保存した勝負は、同じ所から続く。預ける大きさに入る', async () => {
    const s = 遊ぶ({ diff: 0, seed: 7 }, 240), run = JSON.parse(JSON.stringify(s.save())), t = new Sim({ load: run, stage: run.stage | 0, diff: run.diff | 0, style: run.style | 0, seed: 7, view: [10, 21.6], polish: {}, body: {}, oldOk: [], roll: 0, snacks: 2 });
    assertEqual([t.kills, t.lv, Math.round(t.hp), t.weapons.map((w) => w.id + w.lv).join('/')].join(), [s.kills, s.lv, Math.round(s.hp), s.weapons.map((w) => w.id + w.lv).join('/')].join(), '続き');
    // いちばん大きい記録：全部見た・全部勝った・途中の勝負つき
    const a = 記録().S, d = a.d; d.pts = 340000; d.oil = 99999; d.n = 999; d.wins = 500; D.STAGES.forEach((x) => { d.st[x.id] = { w: [99, 99, 99], t: [812.4, 812.4, 812.4], k: x.total, low: 1 }; }); D.BODY.forEach((b) => { d.body[b.id] = 5; }); D.WEAPONS.forEach((w) => { d.pol[w.id] = 5; d.seen.w[w.id] = d.seen.p[w.id] = 1; }); D.ITEMS.forEach((i) => { d.seen.i[i.id] = 1; }); D.FORMS.forEach((f) => { d.seen.f[f.id] = 1; }); D.SNACKS.forEach((x) => { d.seen.s[x.id] = 1; }); for (let i = 0; i < 60; i++) d.ach['m' + i] = 1; d.run = run;
    const n = JSON.stringify(d).length; assert(n * 2 <= BOX.bytes, '記録は ' + n + '字。預ける上限 ' + BOX.bytes + ' の半分まで'); const e = a.clean(JSON.parse(JSON.stringify(d))); Object.keys(d).forEach((k) => assert(JSON.stringify(e[k]) === JSON.stringify(d[k]), '読み直したら「' + k + '」が変わった'));
  });

  await r.test('9 動き出す前に「近くの敵」をさがしても、終わらなくならない（「つづきから」で画面が固まっていた・2027-01-02）', async () => {
    const run = JSON.parse(JSON.stringify(遊ぶ({ diff: 0, seed: 3 }, 20).save())); for (const o of [{}, { load: run }, { endless: true }]) {
      const s = new Sim(Object.assign({ stage: 0, diff: 1, style: 0, seed: 1, view: [10, 21.6], polish: {}, body: {}, oldOk: [], roll: 0, snacks: 2 }, o)); assert(s.head.every((v) => v === -1), 'さがす表が、はじめから「だれもいない」になっていない'); let n = 0; s.near(s.x, s.y, 3, () => { n++; }); assertEqual(n, 0, 'まだ、だれもいない'); }
  });

  await r.test('10 こわれた記録・知らない項目・ほかの版でも止まらない。消しても設定は残る', async () => {
    const まっさら = JSON.stringify(記録().S.d); ['', '{', 'null', '[]', '5', '{"v":2,"pts":9}', '{"v":1,"pts":"x","st":5,"opt":null,"seen":{"w":{"<b>":1}},"run":{"w":5},"last":{"stage":99,"diff":-4}}'].forEach((s) => { const S = 記録(s).S; assert(S.d.v === 1 && S.d.pts === 0 && !S.d.run && S.d.last.diff >= 0 && S.d.last.stage < D.STAGES.length, s); if (!/"v":1/.test(s)) assertEqual(JSON.stringify(S.d), まっさら, s); assert(!/</.test(JSON.stringify(S.d)), '知らない名前は捨てる'); });
    const x = 記録(JSON.stringify({ v: 1, pts: 500, n: 3, opt: { bgm: 2 } })); assertEqual([x.S.d.pts, x.S.d.n, x.S.d.opt.bgm, x.S.d.opt.se].join(), '500,3,2,8', '前の記録'); x.S.wipe(); assertEqual([x.S.d.pts, x.S.d.opt.bgm].join(), '0,2', '消しても、音の大きさは残る'); assertEqual(JSON.parse(x.m['tsundenai.v1']).pts, 0, '書いてある');
  });

  await r.test('11 王手から逃げた時の衝撃でボスがたおれたら、そのまま勝ちになる（ボスがいないまま、終わらなくなっていた・2027-01-02）', async () => {
    const 王手まで = (boss) => { const s = new Sim({ stage: 0, diff: 1, style: 0, seed: 7, view: [10, 21.6], polish: {}, body: {}, oldOk: [], roll: 0, snacks: 2 }); s.started = true; if (boss) s.kills = s.stage.total; for (let i = 0; i < 1200 && (boss ? !s.boss : i < 300); i++) { if (s.mode === 'pick') s.take(s.pick3[0]); s.step(0, 0); } if (boss) { const b = s.boss.i; s.ex[b] = s.x + 1.5; s.ey[b] = s.y; s.eh[b] = 5; } s.mode = 'play'; s.hp = 1; s.inv = s.wallT = 0; s.hurt(50, 'gyoku'); assertEqual(s.mode, 'mate', '王手'); const e = s.mate.exits[0]; s.mateMove(e[0], e[1]); return s; };
    const s = 王手まで(true); assertEqual(s.mode, 'won', '衝撃で、ボスがたおれた'); s.hold(); assertEqual(s.mode, 'hold', 'ため'); assertEqual(s.release(), 'won', 'もどった先'); for (let i = 0; i < 180; i++) s.step(0, 0); assert(s.mode === 'won' && s.wonT > 2, '勝ったあとの時間が進む ' + s.mode + s.wonT);
    const t = 王手まで(false); t.hold(); assertEqual(t.release(), 'play', 'ふつうに逃げた時は、つづく');
    const M = fs.readFileSync(path.join(J, 'main.js'), 'utf8'); assert(!/sim\.mode\s*=[^=]/.test(M), '画面の側（main.js）は、進みぐあいを自分で書きかえない'); assert(/if \(ok\) \{ sim\.hold\(\)/.test(M) && /sim\.release\(\) === 'won'/.test(M), '逃げたあとの「ため」');
  });

  await r.test('12 えらんでいる途中・おやつ・王手・ボス戦で閉じても、つづきからで損をしない', async () => {
    const もとは = 遊ぶ({ diff: 0, seed: 7 }, 60), 開く = (q) => { const run = JSON.parse(JSON.stringify(q.save())), t = new Sim({ load: run, stage: 0, diff: 0, style: 0, seed: 9, view: [10, 21.6], polish: {}, body: {}, oldOk: [], roll: 0, snacks: 2 }); t.started = true; for (let i = 0; i < 60 && t.mode === 'play' && !t.boss; i++) t.step(0, 0); return t; };
    assertEqual(もとは.mode, 'play', '遊んでいる途中'); もとは.pending = 1; もとは.toPick(); let t = 開く(もとは); assertEqual(t.mode + t.pending, 'pick1', 'パワーアップをえらぶ所から'); t.take(t.pick3[0]); assertEqual(t.mode + t.pending, 'play0', 'えらんだら、つづく');
    もとは.pending = 0; もとは.mode = 'nari'; t = 開く(もとは); assertEqual(t.mode, 'nari', '金の旗にとうちゃくした所から'); t.promote(t.promotable()[0].id); assertEqual(t.mode, 'play', '大きくパワーアップ'); もとは.mode = 'snack'; t = 開く(もとは); assertEqual(t.mode + (t.snack2 || []).length, 'snack2', 'おやつをえらぶ所から');
    もとは.mode = 'play'; もとは.snackAt = もとは.t + 1; assertEqual(開く(もとは).mode, 'snack', 'おやつが出る直前'); もとは.snackAt = 0; assertEqual(開く(もとは).mode, 'play', 'ふつうの時は、そのまま'); もとは.mode = 'mate'; もとは.hp = 0; t = new Sim({ load: JSON.parse(JSON.stringify(もとは.save())), stage: 0, diff: 0, style: 0, seed: 9, view: [10, 21.6], polish: {}, body: {}, oldOk: [], roll: 0, snacks: 2 }); assertEqual(Math.round(t.hp), Math.round(t.maxhp * 0.3), '王手の時に閉じたら、体力は3割（まんたんにはしない）');
    もとは.mode = 'play'; もとは.hp = 50; もとは.kills = もとは.stage.total; t = 開く(もとは); assert(t.boss && t.eh[t.boss.i] === t.em[t.boss.i], 'ボス戦の途中で閉じたら、ボス戦のはじめから'); assert(/sim\.mode !== 'won' && sim\.mode !== 'lost' && !sim\.o\.daily/.test(fs.readFileSync(path.join(J, 'main.js'), 'utf8')), '閉じる時に、ボス戦でも保存する'); assert(/function away\(\) \{ if \(state === 'play' && sim && \(sim\.mode === 'won' \|\| sim\.mode === 'lost'\)\) \{ finish\(\); return; \}/.test(fs.readFileSync(path.join(J, 'main.js'), 'utf8')), '勝った直後に閉じても、勝ちが残る');
  });

  await r.test('13 題：段位の札は、ボタンの列のいちばん上に置く（画面のまん中に浮かせると、低い画面で「あそぶ」にかぶさる・2027-01-02）', async () => {
    const H = fs.readFileSync(path.join(G, 'index.html'), 'utf8'), C = fs.readFileSync(path.join(G, 'css/style.css'), 'utf8'); assert(/<div id="tmenu">\s*<div id="trank"><\/div>\s*<div id="tip" hidden><\/div>\s*<button class="wood main" id="bplay"/.test(H), 'ならび'); const base = C.slice(0, C.indexOf('@media(min-aspect') > 0 ? C.indexOf('@media(min-aspect') : C.length).match(/#trank\{[^}]*\}/)[0];
    assert(!/position:absolute|top:/.test(base), base); assert(/@media\(max-height:700px\) and \(orientation:portrait\)\{#tmenu:has\(#bresume:not\(\[hidden\]\)\) #trank\{display:none\}\}/.test(C), '低い画面で「つづきから」もある時は、しまう');
    assert(/setTimeout\(function \(\) \{ if \(state === 'play' && !flags\.started2\)/.test(fs.readFileSync(path.join(J, 'main.js'), 'utf8')), 'はじめの一言は、題の画面へもどっていたら言わない');
  });

  await r.test('14 攻撃で飛ぶ物は、ぜんぶ駒。刃や、金色の長い形は使わない（2027-01-02 くまくん「なんで刃が出るのか分からない。駒を飛ばしてたのが良かった」）', async () => {
    const dr = fs.readFileSync(path.join(J, 'draw.js'), 'utf8'), ar = fs.readFileSync(path.join(J, 'art.js'), 'utf8'); ['slash', 'blade', 'inkg'].forEach((k) => { assert(!new RegExp('I\\.' + k + '\\b').test(dr), 'draw.js が ' + k + ' の絵を使っている'); assert(!new RegExp("add\\('" + k + "'").test(dr), k + ' の絵を作っている'); }); assert(!/function slash/.test(ar), 'art.js の刃の絵');
    // 技ごとに、その駒の絵（m＝ふつう、n＝パワーアップ後）が出る
    const 行 = (k) => (dr.split('\n').filter((l) => l.includes('k === SH.' + k)).join('\n')); [['FU', 'mfu'], ['KYO', 'mkyo'], ['KEI', 'kei'], ['GIN', 'mgin'], ['HI', 'mhi'], ['SHA', 'msha'], ['YARI', 'mkyo'], ['BOUNCE', 'mkaku']].forEach((x) => assert(行(x[0]).includes(x[1]), x[0] + ' の駒の絵 ' + x[1])); assert(/var B = sim\.beam;[^\n]*I\.mkaku/.test(dr), '角は、駒の列'); assert(/case 'bolt': this\.add\(\{ k: 'spr', id: I\.mki/.test(dr), 'かみなりの所に、麒麟の駒');
    D.WEAPONS.forEach((w) => w.up.concat(w.pro.say).forEach((t) => assert(!/刃|斬|切りつけ|ビーム|ブレード/.test(t), w.name + '「' + t + '」')));
  });

  await r.test('15 はじめて遊び終わった人は、負けても、かならず駒を1つ強くできる（題にもどった時の、はじめの案内が「強くする」なので）', async () => {
    const w = { TD: D }; new Function('self', fs.readFileSync(path.join(J, 'talk.js'), 'utf8'))(w); const m = w.Talk.MENJO.filter((x) => x.id === 'hajime')[0]; assert(m && m.oil >= D.polishCost(0), 'はじめの一局 ' + (m && m.oil) + ' / 強くする ' + D.polishCost(0)); assert(m.ok({ why: 'hp', mode: 'lost' }) && m.ok({ why: '', mode: 'won' }), '負けても、勝っても'); assert(!m.ok({ why: 'resign', mode: 'lost' }), 'すぐ「あきらめる」を押した時は、ちがう');
  });

  await r.test('16 はじめての人の案内：「あそぶ」→ えらぶ画面（おすすめは1つ・ふつう）→ はじめる。ふきだしは、遊びを止めない・いつも1つだけ・1回だけ', async () => {
    const U = fs.readFileSync(path.join(J, 'ui.js'), 'utf8'), M = fs.readFileSync(path.join(J, 'main.js'), 'utf8'), C = fs.readFileSync(path.join(G, 'css/style.css'), 'utf8'), H = fs.readFileSync(path.join(G, 'index.html'), 'utf8');
    assertEqual((H.match(/id="tip"/g) || []).length, 1, 'ふきだしは1つ'); assert(/#tip\{pointer-events:none/.test(C), 'ふきだしは、指を通す（遊びを止めない）'); assert(/UI\.guide\.done = function \(\) \{ if \(!tipNow\) return; Save\.d\.tut\[tipNow\] = 1;/.test(U), '見たら、もう出ない');
    assert(/if \(Save\.d\.n\) \{ UI\.sel\(\); return; \} Save\.d\.last = \{ stage: 0, diff: 1, style: 0 \};/.test(M), 'はじめては、いつも「ふつう・はじめの相手」から'); assert(/style: 0 \}; UI\.sel1\(\); \}\);/.test(M) && !/opt\.entry/.test(U + M), 'はじめての「あそぶ」は、えらぶ画面へ（2027-01-02 くまくんが決めた A）'); assertEqual((U.match(/'はじめての人は、ここから'/g) || []).length, 1, 'おすすめは1つだけ'); assert(/\[\[1, 'ふつう',[^\]]*'はじめての人は、ここから'\], \[0, 'やさしい',/.test(U), 'おすすめは「ふつう」'); assert(/if \(q\.diff === x\[0\]\) \{ \$\('#bgo'\)\.click\(\); return; \}/.test(U), 'えらんである札を押したら、そのまま始まる'); ['t1', 't2', 't3'].forEach((k) => assert(new RegExp(k + ": \\['[^']{5,16}'").test(U), 'ふきだしの言葉は短く：' + k));
    const g = 記録(JSON.stringify({ v: 1, n: 1, tut: { t1: 1 } })); assertEqual(g.S.d.tut.t1, 1, '見たことは、記録に残る');
  });

  r.finish();
})();
