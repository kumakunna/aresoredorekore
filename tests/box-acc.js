// tests/box-acc.js — 箱のゲームの記録を、ログインした人のアカウントで1つにする（public/js/box-acc.js ＋ 本物の box-save.js）
//
// 端末2〜3台と、作り物のゲーム（遊ぶたびに1つずつ増える「できごと」を持つ）で、くらべる。
//   いちばん大事な見張り：**人が遊んだ分を、だまって消さない。** 消えるのは、人が「こちら」と選んだ時だけ
//   もう1つ：1人が順番に端末を使っているだけなら、一度も聞かない（閉じる時に預けた分の返事が届かなくても）
'use strict';
const Database = require('better-sqlite3');
const { createRunner, assert, assertEqual } = require('./harness');
const { mountBoxSave } = require('../box-save');
const BoxAcc = require('../public/js/box-acc.js');
const KEY = 'gakon.save.v1', tick = () => new Promise((r) => setImmediate(r)), settle = async () => { for (let i = 0; i < 12; i++) await tick(); };

/** 本物の box-save.js を、通信なしで呼ぶ。login[端末] ＝ だれで入っているか */
function world() {
  const db = new Database(':memory:'), clock = { t: 1800000000000 }, on = {}, app = { get: (p, f) => { on.GET = f; }, put: (p, f) => { on.PUT = f; } };
  const store = mountBoxSave(app, { db, now: () => clock.t, secure: false, user: (req) => req.who, limits: { puts: 1e9, fresh: 1e9 } });
  const NAMES = { 1: 'はなこ', 2: 'じろう' };
  function call(d, method, body, at) {
    let out = null; const req = { params: { game: 'gakon' }, query: at ? { at: String(at) } : {}, body, who: d.login ? { id: d.login, name: NAMES[d.login] } : null, headers: { cookie: d.cookie }, ip: '1' };
    const res = { code: 200, headersSent: false, set() {}, cookie(k, v) { d.cookie = k + '=' + v; }, status(c) { res.code = c; return res; }, json(o) { out = JSON.parse(JSON.stringify(o)); res.headersSent = true; } };
    on[method](req, res); return { code: res.code, o: out };
  }
  return { db, clock, store, call };
}
let ev = 0;
/** 1台の端末。中のゲームは { 遊んだ分, 放っておいて進んだ分 } だけを持つ */
function device(w, name) {
  const d = { name, disk: {}, cookie: '', login: 0, net: 'ok', asks: 0, took: [], blanks: [], answer: 'mine', live: false, silent: null, during: null, gets: [] };
  const disk = { get: (k) => (k in d.disk ? d.disk[k] : null), set: (k, v) => { d.disk[k] = v; return true; }, del: (k) => { delete d.disk[k]; } };
  const fresh = () => ({ v: 1, did: {}, idle: 0, name: d.name });
  const strip = (s) => { const o = JSON.parse(s); o.name = ''; return JSON.stringify(o); };       // 名前は box-kit.js が外す
  const talk = async (method, body, at) => {
    await tick(); if (d.during) { const f = d.during; d.during = null; f(); } if (d.net === 'down' || (d.net === 'noput' && method === 'PUT')) throw { st: 0 };
    const r = w.call(d, method, body, at); if (method === 'GET') d.gets.push(r.o.same ? 'same' : 'full'); await tick(); if (d.net === 'noreply') throw { st: 0 };
    if (r.code !== 200 && r.code !== 409) throw { st: r.code }; return r.o;
  };
  d.open = async () => {
    d.game = disk.get(KEY) ? JSON.parse(disk.get(KEY)) : fresh(); d.live = true; let timers = []; d.timers = timers;
    const me = d.game, page = {};
    d.page = page; const alive = () => d.page === page;
    d.acc = BoxAcc.create({
      id: 'gakon', store: { get: disk.get, set: (k, v) => alive() && disk.set(k, v), del: (k) => { if (alive()) disk.del(k); } }, now: () => w.clock.t, later: (f) => { timers.push(f); return 0; },
      api: { get: (at) => talk('GET', undefined, at), put: (o, src) => talk('PUT', Object.assign({ data: { [KEY]: strip(src[KEY]) } }, o)), auth: async (k, x) => { await tick(); if (d.net === 'down') throw { st: 0 }; if (k !== 'logout' && !x.id) throw { st: 401, say: 'ちがう' }; d.login = k === 'logout' ? 0 : x.id; } },
      pack: () => { const s = JSON.stringify(d.game); if (alive()) disk.set(KEY, s); return Object.keys(d.game.did).length || d.game.idle ? { [KEY]: s } : null; },
      read: (x) => { try { const o = JSON.parse(x[KEY]); return o.v === 1 ? o : null; } catch (e) { return null; } },
      fresh: () => Object.keys(d.game.did).length < 1, ahead: (n) => n.idle > d.game.idle,
      take: (n, why) => { if (!alive()) return; d.took.push(why); if (d.silent) d.silent(d, d.game, n, why); d.game = n; if (alive()) disk.set(KEY, JSON.stringify(n)); },
      blank: (why) => { d.blanks.push(why); d.game = fresh(); if (alive()) disk.set(KEY, JSON.stringify(d.game)); },
      ask: (n, was) => { d.asks++; d.asked = n; d.was = was; }, change: () => {}
    });
    const j = await d.acc.open(); if (j === 'mine') await d.acc.push(); return j;
  };
  d.play = () => { d.game.did['e' + (++ev)] = 1; d.acc.touch(); return 'e' + ev; };
  d.idle = (n) => { d.game.idle += n || 1; };
  d.keep = () => disk.set(KEY, JSON.stringify(d.game));
  d.push = () => d.acc.push();
  d.close = async () => { d.keep(); d.acc.end(); d.page = null; const a = d.acc; d.live = false; await settle(); return a; };      // 閉じる：最後の1回は出すが、返事はもう見ない
  d.has = (e) => !!d.game.did[e];
  return d;
}
const phone = async (w, who) => { const d = device(w, 'スマホ'); d.login = who; await d.open(); return d; };

(async () => {
  const r = createRunner('箱のゲームの記録を、アカウントで1つにする');

  await r.test('1 決まり：片方に全部入っていれば、そちら。どちらにも相手に無い分があれば、聞く', () => {
    const J = (o) => BoxAcc.judge(Object.assign({ theirs: true, linked: true, fresh: false, dev: 'x', a: {}, b: {}, ok: 0, ahead: false }, o));
    assertEqual(J({ theirs: false }), 'mine', 'アカウントに無い'); assertEqual(J({ linked: false, fresh: true }), 'theirs', 'はじめての端末'); assertEqual(J({ linked: false }), 'ask', 'はじめてログインした端末に、もう記録がある');
    assertEqual(J({ a: { x: 2 }, b: { x: 1 } }), 'mine', 'こちらだけ進んだ'); assertEqual(J({ a: { x: 1 }, b: { x: 1, y: 3 } }), 'theirs', '向こうだけ進んだ'); assertEqual(J({ a: { x: 2 }, b: { x: 1, y: 1 } }), 'ask', '両方');
    const full = {}; for (let i = 0; i < BoxAcc.KEEP; i++) full['k' + i] = 1; assertEqual(J({ a: { x: 3 }, b: full, ok: 3 }), 'theirs', '印が間引かれても、届いたと分かっていれば聞かない'); assertEqual(J({ a: { x: 4 }, b: full, ok: 3 }), 'ask', '届いたか分からない分があれば、聞く');
    assertEqual(J({ a: { x: 3, y: 2 }, b: { x: 1, y: 1 }, ok: 3 }), 'mine', 'サーバーの方が前にもどっていた（控えから直した時など）'); assertEqual(J({ a: { x: 1 }, b: { x: 1 } }), 'mine', '同じ'); assertEqual(J({ a: { x: 1 }, b: { x: 1 }, ahead: true }), 'theirs', '同じで、向こうの方が放置で進んでいる');
  });

  await r.test('2 スマホ → PC → スマホ：閉じる時の返事が届かなくても、一度も聞かずに続きになる', async () => {
    const w = world(), a = device(w, 'スマホ'), b = device(w, 'PC'); await a.open(); const e0 = a.play(); assertEqual((await a.acc.login(false, { id: 1 })), 'mine', '入る前の記録は、アカウントへ'); await settle();
    const got = [e0];
    for (let i = 0; i < 4; i++) {
      got.push(a.play()); a.net = i % 2 ? 'noreply' : 'ok'; await a.close(); a.net = 'ok'; w.clock.t += 3600000;
      b.login = 1; await b.open(); got.forEach((e) => assert(b.has(e), i + '周目：PC に ' + e + ' が無い')); got.push(b.play()); b.net = i % 2 ? 'ok' : 'noreply'; await b.close(); b.net = 'ok'; w.clock.t += 3600000;
      await a.open(); got.forEach((e) => assert(a.has(e), i + '周目：スマホに ' + e + ' が無い'));
    }
    assertEqual(a.asks + b.asks, 0, '聞いた回数'); assertEqual(b.took[0], 'first', 'はじめての端末');
  });

  await r.test('3 PC は開きっぱなしで放置・スマホで遊ぶ：放置の分とは、ぶつからない。PC はスマホの続きになる', async () => {
    const w = world(), a = await phone(w, 1), b = device(w, 'PC'); a.play(); await a.push(); b.login = 1; await b.open(); const got = [];
    for (let i = 0; i < 6; i++) { b.idle(50); await b.push(); got.push(a.play()); a.idle(1); await a.push(); }
    b.idle(500); await b.push(); got.forEach((e) => assert(b.has(e), 'PC が、スマホで遊んだ分を持っている：' + e)); assertEqual(a.asks + b.asks, 0, '聞いた回数');
    await b.push(); const c = await phone(w, 1); got.forEach((e) => assert(c.has(e), '3台目にも：' + e));
  });

  await r.test('4 電波の無い所で遊んだ端末と、ほかの端末：両方で遊んだ時だけ聞く。選ぶまで、アカウントは変わらない', async () => {
    const w = world(), a = await phone(w, 1), b = device(w, 'PC'); a.play(); await a.push(); b.login = 1; await b.open();
    a.net = 'down'; const x = a.play(); await a.push(); assertEqual(a.acc.state().st, 'far', 'つながらない印'); const y = b.play(); await b.push();
    a.net = 'ok'; const before = JSON.stringify(w.store.mine('gakon', 1)); await Promise.all([a.acc.open(), a.acc.push(), a.acc.push()]); assertEqual(a.asks, 1, '聞く'); assert(a.asked.did[y] && !a.asked.did[x], '見せるのは、アカウントの方'); a.play(); await a.push(); a.acc.end(); await settle();
    assertEqual(JSON.stringify(w.store.mine('gakon', 1)), before, '選ぶ前に書いた'); assertEqual(await a.acc.open(), 'ask', '選ぶ前にもう一度開いても、2つ目は出さない'); assertEqual(a.asks, 1, '聞くのは1回');
    a.acc.pick('mine'); await settle(); await b.acc.open(); assert(b.has(x) && !b.has(y), 'えらんだ方が、ほかの端末にも出る'); assertEqual(b.asks, 0, '相手の端末では聞かない');
  });
  await r.test('4 「アカウントの続き」をえらぶと、その続き。あとは聞かない', async () => {
    const w = world(), a = await phone(w, 1), b = device(w, 'PC'); a.play(); await a.push(); await b.open(); const own = b.play(); b.login = 1; assertEqual(await b.acc.open(), 'ask', 'もう記録がある端末で、はじめて入った');
    b.acc.pick('theirs'); await settle(); assert(!b.has(own), 'えらばなかった方'); assertEqual(b.took.join(), 'pick', 'わけ'); const e = b.play(); await b.push(); await a.acc.open(); assert(a.has(e), 'スマホへ'); assertEqual(a.asks + b.asks, 1, '聞いた回数');
  });

  await r.test('4 開いたままの画面：変わっていない時の問い合わせは軽い。さわった時に聞いて、その間に押した1回だけなら、選ばせない', async () => {
    const w = world(), a = await phone(w, 1), b = device(w, 'PC'); a.play(); await a.push(); b.login = 1; await b.open(); b.gets.length = 0; for (let i = 0; i < 3; i++) assertEqual(await b.acc.open(), 'mine', 'そのまま'); assertEqual(b.gets.join(), 'same,same,same', '中身を送ってこない');
    const x = b.play(); await b.push(); await b.acc.open(); assertEqual(b.gets.pop(), 'same', '自分が預けた後も'); await a.acc.open(); assertEqual(a.gets.pop() + a.has(x), 'fulltrue', '変わっていれば、中身が来る');
    const y = a.play(); await a.push(); let z = ''; b.during = () => { z = b.play(); }; assertEqual(await b.acc.open(), 'theirs', '聞いている間に1回押した'); assert(b.has(y) && !b.has(z) && !b.asks, 'スマホの続きになる。聞かない'); assert(!b.acc.acted(), '印も、もどっている');
    b.during = () => { z = b.play(); }; assertEqual(await b.acc.open(), 'mine', 'ほかの端末で進んでいなければ'); assert(b.has(z) && b.acc.acted(), '押した分は、そのまま残る'); await b.push(); await a.acc.open(); assert(a.has(z), '預けられる');
    a.play(); await a.push(); b.during = () => { b.play(); w.clock.t += 1600; }; assertEqual(await b.acc.open(), 'ask', '返事に時間がかかって、しばらく遊んでいたら、聞く'); b.acc.pick('mine'); await settle(); await a.acc.open();
    a.play(); await a.push(); b.net = 'down'; const p = b.play(); await b.push(); b.net = 'ok'; b.during = () => { b.play(); }; assertEqual(await b.acc.open(), 'ask', '前から預けられていない分があれば、聞く'); assert(b.has(p), '残っている');
    const c = await phone(w, 1); c.login = 2; c.gets.length = 0; await c.acc.open(); assertEqual(c.acc.state().name, 'じろう', '人が変わったら、中身から聞き直す');
  });
  await r.test('4 読めない記録（新しい版の画面が書いた物）を、古い画面が上書きしない', async () => {
    const w = world(), a = await phone(w, 1); a.play(); await a.push(); const m = w.store.mine('gakon', 1), nw = { [KEY]: JSON.stringify({ v: 2, did: { 新: 1 }, name: '' }) }; w.store.putMine('gakon', 1, nw, m.vv, m.at); const keep = JSON.stringify(w.store.mine('gakon', 1));
    for (let i = 0; i < 3; i++) { a.play(); await a.push(); await a.acc.open(); await a.push(); for (const f of a.timers.splice(0)) await f(); } a.acc.end(); await settle(); assertEqual(JSON.stringify(w.store.mine('gakon', 1)), keep, '上書きした'); assertEqual(a.acc.state().st + a.asks, 'far0', 'ようす'); assert(Object.keys(a.game.did).length === 4, '画面では、そのまま遊べる');
    const b = await phone(w, 1); b.play(); await b.push(); assertEqual(JSON.stringify(w.store.mine('gakon', 1)), keep, 'はじめての端末でも');
  });

  await r.test('5 人の記録と、まぜない：別の人が入ったら入れかわる。ログアウトは、預け終わってから片づける', async () => {
    const w = world(), a = await phone(w, 1), mine = a.play(); await a.push(); const last = a.play(); await a.acc.logout(); assertEqual(a.blanks.join(), 'out', '片づけた'); assertEqual(a.acc.state().st, 'off', 'ようす'); assert(!Object.keys(a.game.did).length, '端末に残っていない');
    assert(w.store.mine('gakon', 1).data[KEY].includes(last), 'アカウントには、最後の分まで'); await a.close(); await a.open(); assert(!Object.keys(a.game.did).length, '開き直しても出てこない（端末の控えも消えている）');
    const his = a.play(); assertEqual(await a.acc.login(false, { id: 2 }), 'mine', '2人目'); a.login = 1; assertEqual(await a.acc.open(), 'theirs', '1人目にもどる'); assert(a.has(mine) && !a.has(his), '2人目の分がまざっていない'); assertEqual(a.asks, 0, '聞いた回数');
    a.login = 2; const e = a.play(); await a.push(); assert(!w.store.mine('gakon', 2).data[KEY].includes(e), '開いている間に人が変わっても、前の人の分を書かない'); assertEqual(a.asks + '/' + a.acc.asking(), '1/true', 'その分は、まだどこにも入っていないので、聞く'); a.acc.pick('theirs'); await settle(); assert(a.has(his) && !a.has(e), '2人目の記録になる');
    const c = device(w, 'PC'); c.login = 1; await c.open(); for (const net of ['down', 'noput']) { c.play(); c.net = net; let ng = 0; await c.acc.logout().catch(() => { ng = 1; }); assert(ng && c.login === 1 && Object.keys(c.game.did).length && !c.blanks.length, '預け終わらない時は、ログアウトしない：' + net); }
  });

  await r.test('5 この端末に、前の人の記録がある：入り終わっていれば入れかえるだけ。そうでなければ、だまって消さずに聞く', async () => {
    const w = world(), a = await phone(w, 1), e = a.play(); await a.push(); const b = await phone(w, 2), his = b.play(); await b.push();
    a.login = 2; assertEqual(await a.acc.open(), 'theirs', '入り終わっていて、2人目の記録もある'); assert(a.has(his) && !a.has(e) && !a.asks, '聞かずに、2人目の続き');
    a.login = 1; await a.acc.open(); const f = a.play(); a.net = 'noreply'; await a.close(); a.net = 'ok'; a.login = 2; await a.open(); assertEqual(a.asks, 0, '閉じる時に出した分は、返事を見ていなくても聞かない'); assert(a.has(his), '2人目の続き');
    a.login = 1; await a.acc.open(); assert(a.has(f), '1人目の分は、アカウントに入っていた'); a.net = 'down'; a.play(); await a.push(); const g = a.play(); await a.close(); a.net = 'ok'; a.login = 2; await a.open();
    assertEqual(a.asks + '/' + a.was, '1/はなこ', '入り終わっていない分があれば、聞く'); assert(a.has(g) && a.asked.did[his], '選ぶまで、どちらも残っている'); a.acc.pick('theirs'); await settle(); assert(a.has(his) && !a.has(g), '選んだ方');
  });
  await r.test('5 パスワードを忘れて、新しいアカウントを作った：この端末の記録を、引きつげる', async () => {
    for (const v of ['mine', 'theirs']) {
      const w = world(), a = await phone(w, 1), e = a.play(); await a.push(); await a.close(); a.login = 0; await a.open(); assertEqual(a.acc.state().st, 'lost', '切れた');
      assertEqual(await a.acc.login(true, { id: 2 }), 'ask', '新しいアカウント'); assertEqual(a.asked + '/' + a.was, 'null/はなこ', '前の人の名前と、いまの人の記録が無いこと'); assert(a.has(e) && !w.store.mine('gakon', 2), '選ぶまで、何も変わらない');
      await a.close(); await a.open(); assertEqual(a.asks, 2, '選ばずに閉じたら、もう一度聞く'); a.acc.pick(v); await settle(); await a.push();
      assertEqual(a.has(e), v === 'mine', '引きつぐ・最初から：' + v); assertEqual(!!w.store.mine('gakon', 2), v === 'mine', '新しいアカウントの記録'); assert(w.store.mine('gakon', 1).data[KEY].includes(e), '前のアカウントの記録は、そのまま');
      const h = a.play(); await a.push(); const c = await phone(w, 2); assert(c.has(h) && c.has(e) === (v === 'mine'), 'ほかの端末でも'); assertEqual(a.asks + c.asks, 2, 'あとは聞かない');
    }
    const w = world(), a = device(w, 'スマホ'); a.login = 1; await a.open(); a.login = 2; await a.acc.open(); assertEqual(a.asks + '/' + a.acc.state().name, '0/じろう', 'まだ始めていない時は、聞かずに次の人の物に');
  });
  await r.test('5 ログインが切れている時に最初からやり直した：あとで入っても、アカウントの記録を消さない', async () => {
    const w = world(), a = await phone(w, 1), e = a.play(); await a.push(); a.login = 0; await a.acc.open(); a.acc.forget(); a.game = { v: 1, did: {}, idle: 0, name: '' }; assertEqual(a.acc.state().st + a.acc.linked(), 'offfalse', 'だれの物でもない'); const f = a.play(); a.keep();
    assertEqual(await a.acc.login(false, { id: 1 }), 'ask', 'もう遊んでいれば、聞く'); assert(a.asked.did[e] && a.has(f), 'どちらも残っている'); const b = await phone(w, 1); b.acc.forget(); assert(b.acc.linked(), '入っている間は、はなさない');
  });
  await r.test('5 選んでもらっている間に、ほかのタブで進んだ：もどってきたら、はじめから聞き直す', async () => {
    const w = world(), a = await phone(w, 1), b = await phone(w, 1); a.play(); await a.push(); b.play(); await b.push(); assert(b.acc.asking(), '聞いている'); b.acc.load(); assert(!b.acc.asking() && b.acc.linked(), 'わすれる'); assertEqual(b.acc.state().st, 'wait', 'ようす'); assertEqual(await b.acc.push(), false, '聞き直すまで、預けない'); assertEqual(await b.acc.open(), 'ask', '聞き直す');
  });

  await r.test('6 ログインが切れた：遊べて、入り直すと続きがつながる。まちがった時は、断る文が返る', async () => {
    const w = world(), a = await phone(w, 1); a.play(); await a.push(); a.login = 0; const e = a.play(); await a.push(); assertEqual(a.acc.state().st, 'lost', '切れた印'); await a.close(); await a.open(); assertEqual(a.acc.state().st, 'lost', '開き直しても');
    const f = a.play(); let say = ''; await a.acc.login(false, {}).catch((x) => { say = x.say; }); assertEqual(say, 'ちがう', '断る文'); assertEqual(await a.acc.login(false, { id: 1 }), 'mine', '入り直し'); const c = await phone(w, 1); assert(c.has(e) && c.has(f), '切れていた間の分も'); assertEqual(a.asks, 0, '聞いた回数');
  });

  await r.test('7 はじめて入った時、ブラウザの記録が消えていたら、端末の控えから。印の数は増えつづけない', async () => {
    const w = world(), a = device(w, 'スマホ'); w.call(a, 'PUT', { data: { [KEY]: JSON.stringify({ v: 1, did: { old: 1 }, idle: 3 }) } }); a.login = 1; await a.open(); assert(a.has('old'), '控えから'); assertEqual(a.took.join(), 'dev', 'わけ'); await settle(); assert(w.store.mine('gakon', 1).data[KEY].includes('old'), 'アカウントへ');
    for (let i = 0; i < 90; i++) { const x = device(w, 'x' + i); x.login = 1; await x.open(); assert(x.has('old') && !x.asks, i + '台目'); x.play(); await x.push(); }
    const n = Object.keys(w.store.mine('gakon', 1).vv).length; assert(n > 50 && n <= 60, '印の数：' + n);
    const y = await phone(w, 1); y.play(); await y.push(); for (let i = 0; i < 50; i++) { const x = await phone(w, 1); x.play(); await x.push(); } await y.acc.open(); assertEqual(y.asks + '/' + y.took.slice(-1), '0/moved', '間に50台はさんでも、聞かない');
  });

  await r.test('8 でたらめに500回ずつ：遊んだ分が、だまって消えることは一度も無い', async () => {
    let steps = 0, asks = 0, took = 0;
    for (let seed = 1; seed <= 24; seed++) {
      let s = seed * 7919; const R = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; };
      const w = world(), D = [device(w, 'あ'), device(w, 'い'), device(w, 'う')], lost = [], gone = new Set();      // gone：人が「こちらではない方」として捨てた分
      // 選ばずに記録が入れかわる時：いまの記録の「遊んだ分」が、新しい方に全部入っていること
      const watch = (d, old, n, why) => { took++; Object.keys(old.did).forEach((e) => { if (!n.did[e] && !gone.has(e)) lost.push(d.name + ' ' + why + ' ' + e); }); };
      // アカウントの記録が上書きされる時も、同じ
      const pick = (d, v) => { const x = d.asked.did, y = d.game.did, a = v === 'mine' ? x : y, b = v === 'mine' ? y : x; Object.keys(a).forEach((e) => { if (!b[e]) gone.add(e); }); d.acc.pick(v); };
      const put = w.store.putMine; w.store.putMine = (g, u, data, vv, base) => { const b = w.store.mine(g, u), x = put(g, u, data, vv, base); if (x.at && b) { const now = JSON.parse(w.store.mine(g, u).data[KEY]).did; Object.keys(JSON.parse(b.data[KEY]).did).forEach((e) => { if (!now[e] && !gone.has(e)) lost.push('サーバー ' + e); }); } return x; };
      for (const d of D) { d.silent = watch; d.login = 1; await d.open(); }
      for (let i = 0; i < 500; i++) {
        steps++; const d = D[R(3)], k = R(12); w.clock.t += R(400000);
        if (!d.live) { if (k < 7) { await d.open(); } continue; }
        if (d.acc.asking()) { asks++; if (R(3)) pick(d, R(2) ? 'mine' : 'theirs'); else if (R(2)) await d.close(); await settle(); continue; }
        if (k < 4) d.play(); else if (k === 4) d.idle(R(9)); else if (k === 5) d.keep(); else if (k < 8) await d.push(); else if (k === 8) await d.acc.open(); else if (k === 9) d.net = ['ok', 'ok', 'down', 'noreply'][R(4)]; else if (k === 10) await d.close(); else { const t = d.timers.splice(0); for (const f of t) await f(); }
        await settle(); if (lost.length) break;
      }
      assertEqual(lost.slice(0, 3).join('／'), '', 'seed ' + seed + '：だまって消えた');
      for (const d of D) { d.net = 'ok'; if (!d.live) await d.open(); await settle(); for (let i = 0; i < 6; i++) { await d.acc.open(); if (d.acc.asking()) pick(d, 'mine'); await settle(); await d.push(); await settle(); } }
      for (const d of D) { await d.acc.open(); await settle(); } const K = (d) => Object.keys(d.game.did).sort().join(); assertEqual(K(D[1]), K(D[0]), 'seed ' + seed + '：最後は、同じ記録にそろう'); assertEqual(K(D[2]), K(D[0]), 'seed ' + seed + '：3台目も');
    }
    assert(asks > 20 && took > 200, '場面が足りない：' + [steps, asks, took]);
  });
  r.finish();
})();
