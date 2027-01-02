// tests/gakon.js — ガコンの中身（計算・進行・セーブ）。画面は本物の Chrome で見る（tools/box-walk.js gakon）
//
// public/gakon/index.html の「画面には触らない」script までを、そのまま動かす（写しを作らない）。
// いまあるのは、思い出の棚「おやじの工具箱」（2027-01-02 くまくん「思い出のアップグレードに、自動でアルミを使って強化するのを追加してほしい」）
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { createRunner, assert, assertEqual } = require('./harness');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'public/gakon/index.html'), 'utf8');

/** 中身だけのガコン。音・知らせは、呼ばれた数を数える */
function ガコン() {
  const body = (HTML.match(/<script>([\s\S]*?)<\/script>/g) || []).map((s) => s.replace(/^<script>|<\/script>$/g, '')), i = body.findIndex((s) => s.includes('画面には触らない'));
  assert(i > 0, '中身の script がある');
  const c = vm.createContext({ console, Math, Date, JSON, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary') });
  vm.runInContext(body.slice(0, i + 1).join('\n') + `
    ;S = newState(); newRT(); recalc(); var 数 = { snd: 0, dirty: 0 }; HOOK.snd = () => { 数.snd++; }; HOOK.dirty = () => { 数.dirty++; };
    globalThis.G = { get S() { return S; }, set S(v) { S = v; recalc(); }, get D() { return D; }, 数, TREE, MEMS, treeLv, treeOpen, nodeCost, nodeText: typeof effText === 'function' ? effText : null, buyTree, buyMem, autoTree, autoRun, doP2, doP3, pack, unpack, recalc, offline };`, c);
  return c.G;
}
const 品 = (G) => G.MEMS.find((n) => /a_tree/.test(n.eff));
const 木 = (G) => JSON.stringify(Object.keys(G.S.tree).sort().map((k) => [k, G.S.tree[k]]));
/** その端末に、品を持たせる */
function 持つ(G) { G.S.mem = 10; assert(G.buyMem(品(G).id), '思い出で買える'); G.数.snd = G.数.dirty = 0; }

(async () => {
  const r = createRunner('gakon：思い出の棚「おやじの工具箱」（アルミで、改造を自動で）');

  await r.test('1 思い出の棚に1つだけ。買うまでは、アルミは自分で使う', async () => {
    const G = ガコン(), n = 品(G); assertEqual(G.MEMS.filter((x) => /a_tree/.test(x.eff)).length, 1, '1つだけ'); assertEqual(n.max + '/' + n.cost, '1/10', '1回だけ・思い出10');
    assertEqual(new Set(G.MEMS.map((x) => x.id)).size, G.MEMS.length, 'id が重ならない'); assert(/アルミ.*改造.*自動/.test(G.nodeText(n.eff)), '何が起きるかを書く：' + G.nodeText(n.eff));
    G.S.alu = 1e6; G.autoRun(); assertEqual(木(G) + G.S.alu, '[]' + 1e6, '持っていなければ、何もしない');
    G.S.mem = 9; assert(!G.buyMem(n.id), '思い出が足りなければ、買えない');
  });

  await r.test('2 安い物から、買えるだけ買う（手で安い順に買ったのと、まったく同じ）', async () => {
    for (const alu of [0, 1, 7, 60, 1234, 5e5, 3e9, 1e20]) {
      const G = ガコン(); 持つ(G); G.S.alu = alu; G.autoTree();
      const H = ガコン(); H.S.alu = alu; for (;;) { const L = H.TREE.filter((n) => H.treeOpen(n) && H.treeLv(n.id) < n.max).map((n) => [H.nodeCost(n, H.treeLv(n.id)), n.id]).sort((a, b) => a[0] - b[0]); if (!L.length || L[0][0] > H.S.alu || !H.buyTree(L[0][1])) break; }
      assertEqual(木(G), 木(H), alu + '：同じ物が付く'); assertEqual(G.S.alu, H.S.alu, alu + '：のこりも同じ'); assert(G.S.alu >= 0, '借金しない');
      const 安い = Math.min(...G.TREE.filter((n) => G.treeOpen(n) && G.treeLv(n.id) < n.max).map((n) => G.nodeCost(n, G.treeLv(n.id))), Infinity); assert(G.S.alu < 安い, alu + '：まだ買える物を、のこさない');
      for (const n of G.TREE) assert(G.treeLv(n.id) <= n.max, n.id + '：最大をこえない');
      assertEqual(G.数.snd, 0, '音は鳴らさない（いっぺんに何十も付くことがある）'); assert(G.数.dirty <= 1, '描き直しは1回');
      const a = JSON.stringify(G.D), b = (G.recalc(), JSON.stringify(G.D)); assertEqual(a, b, '効き目は、付いた時に計算ずみ');
    }
  });

  await r.test('3 OFF にできる。ほかの自動は、そのまま', async () => {
    const G = ガコン(); 持つ(G); G.S.auto.tree = 0; G.S.alu = 500; G.autoRun(); assertEqual(木(G) + G.S.alu, '[]500', 'OFF なら、使わない'); G.S.auto.tree = 1; G.autoRun(); assert(G.S.alu < 500, 'ON にもどすと、使う');
    assert(/autoSw\('tree', '自動改造'\)/.test(HTML), '機種変更のページに、切りかえるボタン'); assert(/!\(D\.fl\.a_tree && S\.auto\.tree\) && TREE\.some\(/.test(HTML), '自動の間は「買える」の印を出さない');
  });

  await r.test('4 スリープしても残る。「はじまり」では、ほかの思い出といっしょに最初にもどる', async () => {
    const G = ガコン(); 持つ(G); G.S.alu = 900; G.autoRun(); G.S.era = 1e40; assert(G.doP2() > 0, 'スリープ'); assertEqual(木(G), '[]', '改造は、最初にもどる'); G.S.alu = 900; G.autoRun(); assert(木(G) !== '[]', '起きたあとも、自動で付く');
    G.S.era = 1e80; assert(G.doP3() > 0, 'はじまり'); assert(!G.S.mems[品(G).id], '品も、最初にもどる'); G.S.alu = 900; G.autoRun(); assertEqual(木(G), '[]', 'もう付かない'); assert(!/m_kogu/.test(G.pack()), '控えも消える');
  });

  await r.test('5 前の記録がそのまま使える。書いて読んでも、変わらない', async () => {
    const G = ガコン(); G.S.tree = { w1: 3, b1: 2 }; G.S.mems = { m1: 4, m2: 1, m14: 1 }; G.S.mem = 77; G.S.alu = 41; const old = JSON.parse(G.pack()); delete old.auto.tree;
    const n = G.unpack(JSON.stringify(old)); assertEqual(JSON.stringify([n.tree, n.mems, n.mem, n.alu]), JSON.stringify([old.tree, old.mems, 77, 41]), '前の記録'); assertEqual(n.auto.tree, 1, '買ったら、すぐ動く'); G.S = n; G.autoRun(); assertEqual(G.S.alu, 41, '持っていない人の分は、使わない');
    持つ(G); G.S.auto.tree = 0; const m = G.unpack(G.pack()); assertEqual(m.mems[品(G).id] + '/' + m.auto.tree, '1/0', '書いて、読む');
  });

  await r.test('6 古いまま開いている画面が書きもどしても、なくならない（古い画面は、知らない品を落とす）', async () => {
    for (const on of [1, 0]) {
      const G = ガコン(); 持つ(G); G.S.auto.tree = on; const o = JSON.parse(G.pack()); delete o.mems[品(G).id]; delete o.auto.tree;       // 古い画面の tidy がすること
      const n = G.unpack(JSON.stringify(o)); assertEqual(n.mems[品(G).id] + '/' + n.auto.tree, '1/' + on, '品も、切りかえも、もどる');
    }
    assert(/^[a-z_]+$/.test('m_kogu') && /map\('seen', re\(\/\^\[a-z_\]\+\$\/\)\)/.test(HTML), '控えの名前は、古い画面も落とさない形');
  });

  await r.test('7 閉じていた間も、自動で付く', async () => {
    const G = ガコン(); 持つ(G); G.S.n[0] = 50; G.S.alu = 300; G.recalc(); G.offline(3600); assert(G.S.alu < 300 && 木(G) !== '[]', '留守の間');
  });

  r.finish();
})();
