/* save.js — まだ詰んでない：記録（localStorage の tsundenai.v1 に、JSON 1つ）
 *
 * 人が打つ名前は無い。途中でやめた対局（封じ手）も、この中の run に入る（1KB くらい）。
 * localStorage が使えない所では、開いている間だけ覚える。
 */
(function (root) {
  'use strict';
  var KEY = 'tsundenai.v1', D = root.TD, mem = null;
  function fresh() { return { v: 1, pts: 0, oil: 0, n: 0, wins: 0, st: {}, pol: {}, body: {}, seen: { w: {}, p: {}, i: {}, f: {}, s: {} }, ach: {}, opt: { bgm: 7, se: 8, fx: 0, num: 1, vib: 1, say: 1, gem: 2, entry: 0 }, last: { stage: 0, diff: 1, style: 0 }, run: null, day: { d: '', best: 0, win: 0 }, sen: { best: 0, t: 0 }, top: { kills: 0, lv: 0, low: 100 }, tut: {}, ls: [0, 0] }; }   // ls：同じ相手に続けて負けた数 [相手, 回]
  function num(v, a, b, d) { v = +v; return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }
  /** 読んだ物を、決まった形だけにする（こわれた記録や、知らない項目で止まらないように） */
  function clean(o) {
    var S = fresh(), k; if (!o || typeof o !== 'object' || o.v !== 1) return S; S.pts = num(o.pts, 0, 1e9, 0); S.oil = num(o.oil, 0, 1e7, 0); S.n = num(o.n, 0, 1e6, 0); S.wins = num(o.wins, 0, 1e6, 0);
    D.STAGES.forEach(function (x) { var q = o.st && o.st[x.id]; if (q) S.st[x.id] = { w: [0, 1, 2].map(function (i) { return num(q.w && q.w[i], 0, 1e5, 0); }), t: [0, 1, 2].map(function (i) { return num(q.t && q.t[i], 0, 1e5, 0); }), k: num(q.k, 0, 1e6, 0), low: num(q.low, 0, 100, 100) }; });
    D.WEAPONS.forEach(function (w) { if (o.pol) S.pol[w.id] = num(o.pol[w.id], 0, D.POLISH_MAX, 0) | 0; }); D.BODY.forEach(function (b) { if (o.body) S.body[b.id] = num(o.body[b.id], 0, D.POLISH_MAX, 0) | 0; });
    ['w', 'p', 'i', 'f', 's'].forEach(function (g) { var a = o.seen && o.seen[g]; if (a) for (k in a) if (/^[a-z0-9]{1,16}$/.test(k) && a[k]) S.seen[g][k] = 1; }); if (o.ach) for (k in o.ach) if (/^[a-z0-9]{1,16}$/.test(k) && o.ach[k]) S.ach[k] = 1; if (o.tut) for (k in o.tut) if (/^[a-z0-9]{1,16}$/.test(k)) S.tut[k] = 1;
    if (o.opt) for (k in S.opt) S.opt[k] = num(o.opt[k], 0, 10, S.opt[k]); if (o.last) { S.last.stage = num(o.last.stage, -2, D.STAGES.length - 1, 0) | 0; S.last.diff = num(o.last.diff, 0, 2, 1) | 0; S.last.style = num(o.last.style, 0, D.STYLES.length - 1, 0) | 0; }
    if (o.run && typeof o.run === 'object' && Array.isArray(o.run.w)) S.run = o.run; if (o.day) S.day = { d: String(o.day.d || '').slice(0, 10), best: num(o.day.best, 0, 1e6, 0), win: o.day.win ? 1 : 0 }; if (o.sen) S.sen = { best: num(o.sen.best, 0, 1e7, 0), t: num(o.sen.t, 0, 1e6, 0) }; if (o.top) S.top = { kills: num(o.top.kills, 0, 1e7, 0), lv: num(o.top.lv, 0, 999, 0), low: num(o.top.low, 0, 100, 100) }; if (Array.isArray(o.ls)) S.ls = [num(o.ls[0], 0, 99, 0) | 0, num(o.ls[1], 0, 999, 0) | 0]; return S;
  }
  function load() { var s = null; try { s = localStorage.getItem(KEY); } catch (e) {} if (s == null) s = mem; try { return clean(JSON.parse(s)); } catch (e) { return fresh(); } }
  var S = load();
  var Save = { KEY: KEY, d: S, put: function () { var s = JSON.stringify(Save.d); mem = s; try { localStorage.setItem(KEY, s); } catch (e) {} }, wipe: function () { var o = Save.d.opt; Save.d = fresh(); Save.d.opt = o; Save.put(); }, clean: clean,
    rank: function (p) { p = p == null ? Save.d.pts : p; var r = 0; D.RANKS.forEach(function (x, i) { if (p >= x[1]) r = i; }); return r; },
    /** 使ってよい、むかしの駒 */
    old: function () { var r = Save.rank(); return D.WEAPONS.filter(function (w) { return w.old && r >= w.lv0; }).map(function (w) { return w.id; }); },
    styleOk: function (i) { return Save.rank() >= D.STYLES[i].lv; }, beat: function (id) { var q = Save.d.st[id]; return q ? q.w[0] + q.w[1] + q.w[2] : 0; }, open: function (i) { return i === 0 || !!Save.beat(D.STAGES[i - 1].id); } };
  root.Save = Save;
})(typeof self !== 'undefined' ? self : this);
