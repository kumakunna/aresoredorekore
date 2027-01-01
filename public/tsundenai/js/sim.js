/* sim.js — まだ詰んでない：遊びの心臓
 *
 * 画面も音も知らない。node でも動く（自動で何百回も遊ばせて、むずかしさを測るため）。
 *   var s = new Sim({ stage, diff, style, seed, polish, body, view:[横, 縦] });
 *   s.step(ix, iy)      … 1/60 秒だけ進める。ix, iy は指の向き（長さ 0〜1）
 *   s.mode              … 'play'・'pick'（次の一手）・'nari'（成り）・'snack'・'mate'（王手）・'won'・'lost'
 *   s.ev                … 起こったことの列。絵と音が読んで、空にする
 * 数は全部 data.js。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'), require('./mate.js'));
  else root.Sim = factory(root.TD, root.Mate);
})(typeof self !== 'undefined' ? self : this, function (D, Mate) {
  'use strict';
  var DT = 1 / 60, MAXE = 1500, MAXS = 700, MAXP = 640, G = 128, GM = G - 1, PI = Math.PI, TAU = PI * 2, R2 = Math.SQRT1_2;
  var K = D.K, KD = D.KINDS, W = D.W;
  var BEAT = 0.5;                         // 太鼓の1拍（曲と同じ。相手の歩は、拍に合わせて1歩ずつ進む）
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function table(T, t) { if (t <= T[0][0]) return T[0][1]; for (var i = 1; i < T.length; i++) if (t < T[i][0]) { var a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; }
  function f32(n) { return new Float32Array(n); }

  function Sim(o) {
    o = o || {}; this.o = o; this.rnd = rng((o.seed >>> 0) || 1);
    this.stage = o.endless ? D.ENDLESS : D.STAGES[o.stage || 0]; this.endless = !!o.endless; this.stageNo = o.stage || 0;
    this.diff = D.DIFFS[o.diff == null ? 1 : o.diff]; this.style = D.STYLES[o.style || 0]; this.polish = o.polish || {}; this.body = o.body || {}; this.mod = o.mod || {};
    this.oldOk = o.oldOk || [];           // 使ってよい、むかしの駒の id
    this.vw = (o.view && o.view[0]) || 10; this.vh = (o.view && o.view[1]) || 20;
    this.t = 0; this.tick = 0; this.beat = 0; this.pulse = 1; this.mode = 'play'; this.ev = []; this.started = false;
    // --- 王さま
    this.x = this.ox = 0; this.y = this.oy = 0; this.vx = this.vy = 0; this.ax = 0; this.ay = -1; this.face = 1; this.moving = 0; this.inv = 0; this.wallT = 0; this.rushT = 0; this.shieldT = 0; this.life2 = 0; this.hurtT = 0;
    this.lv = 1; this.xp = 0; this.pending = 0; this.weapons = []; this.items = []; this.forms = []; this.snacks = []; this.stand = []; this.fuGot = 0; this.rolls = D.KING.roll + (o.roll || 0);
    // --- 相手の駒（番地は動かない。生きている番地の一覧が act）
    this.n = 0; this.act = new Int32Array(MAXE); this.at = new Int32Array(MAXE); this.free = []; for (var i = MAXE - 1; i >= 0; i--) this.free.push(i);
    var F = ['ex', 'ey', 'eox', 'eoy', 'ekx', 'eky', 'eh', 'em', 'et', 'ea', 'e1', 'e2', 'e3', 'e4', 'ef', 'eg', 'estn', 'eslw', 'cdG', 'cdZ', 'cdF', 'cdR', 'ecool'], self = this;
    F.forEach(function (k) { self[k] = f32(MAXE); });
    this.ek = new Uint8Array(MAXE); this.es = new Uint8Array(MAXE); this.ei = new Int32Array(MAXE); this.eh1 = new Int32Array(MAXE); this.eh2 = new Int32Array(MAXE); this.etop = new Int32Array(MAXE); this.uid = 1;
    this.head = new Int32Array(G * G).fill(-1); this.next = new Int32Array(MAXE); this.Q1 = new Int32Array(MAXE); this.Q2 = new Int32Array(MAXE);
    // --- 自分の弾
    this.sn = 0; ['sx', 'sy', 'sox', 'soy', 'svx', 'svy', 'sl', 'sd', 'sr', 'sa', 's1', 's2', 'sm'].forEach(function (k) { self[k] = f32(MAXS); }); this.sk = new Uint8Array(MAXS); this.sp = new Int16Array(MAXS); this.si = new Int32Array(MAXS); this.sw = new Uint8Array(MAXS);
    // --- 落ちている駒
    this.pn = 0; ['px', 'py', 'pox', 'poy', 'pv', 'pt', 'pvx', 'pvy'].forEach(function (k) { self[k] = f32(MAXP); }); this.pk = new Uint8Array(MAXP); this.ps = new Uint8Array(MAXP); this.pz = new Uint8Array(MAXP);
    this.goods = []; this.fires = []; this.haz = []; this.props = []; this.acts = []; this.topq = []; this.zone = null; this.arena = null; this.boss = null; this.bigs = 0; this.late = [];
    this.kills = 0; this.pts = 0; this.topId = 0; this.lastShiny = -9; this.aimN = 0; this.escapes = 0; this.evi = 0; this.oilGot = 0; this.byKind = KD.map(function () { return 0; }); this.dmgBy = {}; this.killBy = {}; this.hurtBy = {}; this.log = []; this.evals = []; this.ev01 = 0.01; this.minEval = 1; this.minAt = 0; this.zonesSeen = 0; this.zonesTaken = 0; this.used = {}; this.dropCount = 0; this.stillT = 0; this.bigWave = 0;
    this.zoP = { x: 0, y: 0, ox: 0, oy: 0, tx: 0, ty: 0, t: 0, st: 0, hop: 0 }; this.dragon = null; this.goldA = 0; this.beam = null;
    this.recalc(); this.hp = this.maxhp; this.addWeapon(this.style.start);
    (this.style.drops || []).forEach(function (k) { self.pushStand(k); });
    (this.mod.stand || []).forEach(function (k) { self.pushStand(k); }); if (o.load) this.load(o.load);
  }
  var P = Sim.prototype; Sim.DT = DT; Sim.BEAT = BEAT; Sim.D = D;

  // ================================================================ 強さの計算
  P.has = function (id) { for (var i = 0; i < this.weapons.length; i++) if (this.weapons[i].id === id) return this.weapons[i]; return null; };
  P.item = function (id) { for (var i = 0; i < this.items.length; i++) if (this.items[i].id === id) return D.I[id].v[this.items[i].lv - 1]; return 0; };
  P.itemLv = function (id) { for (var i = 0; i < this.items.length; i++) if (this.items[i].id === id) return this.items[i].lv; return 0; };
  P.formOn = function (id) { return this.forms.indexOf(id) !== -1; };
  P.recalc = function () {
    var k = D.KING, st = this.style, b = this.body, self = this, sum = function (f) { return self.snacks.reduce(function (a, id) { var s = D.SNACKS.filter(function (x) { return x.id === id; })[0]; return a + (s && s[f] || 0); }, 0); };
    var ids = this.weapons.map(function (w) { return w.id; }), before = this.forms || [];
    this.forms = D.FORMS.filter(function (f) { return f.need ? f.need.every(function (n) { return ids.indexOf(n) !== -1; }) : f.needAny.filter(function (n) { return ids.indexOf(n) !== -1; }).length >= f.any; }).map(function (f) { return f.id; });
    var fx = { guard: 0, atk: 0, slow: 0 }; D.FORMS.forEach(function (f) { if (self.forms.indexOf(f.id) === -1) return; fx.guard = 1 - (1 - fx.guard) * (1 - (f.guard || 0)); fx.atk += f.atk || 0; fx.slow += f.slow || 0; });
    var old = this.maxhp || 0;
    this.maxhp = Math.round((k.hp + this.item('zabuton') + sum('hp') + (b.hp || 0) * D.BODY[0].v) * (st.hp || 1) * (this.mod.life || 1));
    if (old && this.maxhp > old) this.hp = Math.min(this.maxhp, (this.hp || 0) + this.maxhp - old);
    this.spd = k.spd * (1 + this.item('setta') + sum('spd') + (st.spd || 0) + (b.spd || 0) * D.BODY[1].v - fx.slow);
    this.pick = k.pick * (1 + this.item('fukuro') + (b.pick || 0) * D.BODY[2].v);
    this.thinkMax = k.think + this.item('kyosoku') + sum('think') + (b.think || 0) * D.BODY[3].v; if (this.mod.think === 0) this.thinkMax = 0; if (this.think == null) this.think = this.thinkMax;
    this.area = 1 + this.item('sensu'); this.haste = Math.max(0.35, 1 - this.item('tokei') - sum('cd')); this.crit = k.crit + this.item('megane') + (st.crit || 0);
    this.guard = (1 - this.item('haori')) * (1 - fx.guard); this.atk = (1 + sum('atk') + fx.atk) * (this.mod.atk || 1); this.xpMul = 1 + this.item('josho'); this.bigMul = (1 + sum('big')) * (st.big || 1);
    var fresh = this.forms.filter(function (id) { return before.indexOf(id) === -1; });
    fresh.forEach(function (id) { self.ev.push({ k: 'form', id: id }); self.note('form', id); if (id === 'mino') self.shieldT = 0; });
  };
  /** 棋譜（感想戦で使う）に1行 */
  P.note = function (k, id) { if (this.log.length < 200) this.log.push([Math.round(this.t * 10) / 10, k, id]); };
  P.addWeapon = function (id) { var w = this.has(id); if (w) { if (w.lv < 5) w.lv++; } else if (this.weapons.length < D.SLOTS.weapon) { w = { id: id, lv: 1, pro: 0, cd: 0.2, c2: 0 }; this.weapons.push(w); } this.recalc(); return w; };
  P.addItem = function (id) { var f = null; this.items.forEach(function (x) { if (x.id === id) f = x; }); if (f) f.lv = Math.min(3, f.lv + 1); else if (this.items.length < D.SLOTS.item) this.items.push({ id: id, lv: 1 }); this.recalc(); };
  P.pushStand = function (id) { if (this.stand.length >= D.STAND) { this.gain(6); return false; } this.stand.push(id); this.ev.push({ k: 'stand', id: id }); return true; };

  // ================================================================ 次の一手（3つから1つ）
  P.choices = function () {
    var self = this, pool = [], owned = this.weapons.map(function (w) { return w.id; });
    this.weapons.forEach(function (w) { if (w.lv < 5) pool.push({ t: 'w', id: w.id, w: 1.25 }); });
    this.items.forEach(function (x) { if (x.lv < 3) pool.push({ t: 'i', id: x.id, w: 0.95 }); });
    if (this.weapons.length < D.SLOTS.weapon) D.WEAPONS.forEach(function (w) {
      if (owned.indexOf(w.id) !== -1 || (w.old && self.oldOk.indexOf(w.id) === -1)) return;
      var v = w.old ? 0.55 * (self.style.old || 1) : 1;
      D.FORMS.forEach(function (f) { if (f.need && f.need.indexOf(w.id) !== -1 && f.need.filter(function (n) { return owned.indexOf(n) === -1; }).length === 1) v *= 1.35; });
      if (self.weapons.length < 2) v *= 1.5; pool.push({ t: 'w', id: w.id, w: v, fresh: 1 });
    });
    if (this.items.length < D.SLOTS.item) D.ITEMS.forEach(function (x) { if (!self.itemLv(x.id)) pool.push({ t: 'i', id: x.id, w: self.lv < 4 ? 0.3 : 0.62, fresh: 1 }); });
    var out = [];
    while (out.length < 3 && pool.length) {
      var s = 0, i; for (i = 0; i < pool.length; i++) s += pool[i].w; var r = this.rnd() * s; for (i = 0; i < pool.length - 1; i++) { r -= pool[i].w; if (r <= 0) break; } out.push(pool.splice(i, 1)[0]);
    }
    if (out.length && this.lv <= 3 && !out.some(function (c) { return c.t === 'w'; })) out[0] = { t: 'w', id: this.weapons[0].id };
    if (out.length < 3) out.push({ t: 'heal', id: 'onigiri' }); if (out.length < 3) out.push({ t: 'oil', id: 'oil' }); if (out.length < 3) out.push({ t: 'fu', id: 'fu' });
    out.forEach(function (c) { if (c.t === 'w') { var w = self.has(c.id); c.lv = w ? w.lv + 1 : 1; c.forms = w ? [] : D.FORMS.filter(function (f) { return f.need && f.need.indexOf(c.id) !== -1 && f.need.every(function (n) { return n === c.id || owned.indexOf(n) !== -1; }); }).map(function (f) { return f.id; }); } if (c.t === 'i') c.lv = self.itemLv(c.id) + 1; });
    return out;
  };
  P.take = function (c) {
    if (c.t === 'w') { this.addWeapon(c.id); this.note(c.lv > 1 ? 'up' : 'get', c.id); } else if (c.t === 'i') this.addItem(c.id); else if (c.t === 'heal') this.heal(35); else if (c.t === 'oil') this.oilGot += 10; else if (c.t === 'fu') this.pushStand('fu');
    this.pending--; this.mode = 'play'; this.inv = Math.max(this.inv, 0.35); if (this.pending > 0) this.toPick();
  };
  P.reroll = function () { if (this.rolls <= 0) return false; this.rolls--; this.mattas = (this.mattas || 0) + 1; this.pick3 = this.choices(); this.ev.push({ k: 'matta' }); return true; };
  P.toPick = function () { this.pick3 = this.choices(); this.mode = 'pick'; this.ev.push({ k: 'level', lv: this.lv }); };
  P.promotable = function () { return this.weapons.filter(function (w) { return !w.pro; }); };
  P.promote = function (id) {
    var w = this.has(id); if (w && !w.pro) { w.pro = 1; w.cd = 0; if (id === 'zo') this.life2 = 1; this.note('nari', id); this.ev.push({ k: 'nari', id: id, x: this.x, y: this.y }); }
    this.zonesTaken++; this.endZone(); this.mode = 'play'; this.inv = 1.4; this.shock(4.2, 60 * this.scaleHp() * 0.6, 7, 'nari');
  };
  P.takeSnack = function (id) {
    var s = D.SNACKS.filter(function (x) { return x.id === id; })[0]; this.snacks.push(id); this.recalc(); this.heal(this.maxhp * (s.heal || 0)); if (s.roll) this.rolls += s.roll;
    for (var i = 0; i < (s.drops || 0); i++) this.pushStand(['kyo', 'kei', 'gin', 'kin'][Math.floor(this.rnd() * 4)]);
    if (s.think) this.think = this.thinkMax; this.note('snack', id); this.ev.push({ k: 'eat', id: id }); this.mode = 'play'; this.inv = 0.8;
  };
  P.heal = function (v) { v = Math.max(0, Math.min(v, this.maxhp - this.hp)); this.hp += v; if (v >= 1) this.ev.push({ k: 'heal', v: Math.round(v) }); };
  P.gain = function (v) { this.xp += v * this.xpMul; this.pts += v; var n; while (this.xp >= (n = D.need(this.lv))) { this.xp -= n; this.lv++; this.pending++; this.hp = Math.min(this.maxhp, this.hp + this.maxhp * D.KING.lvHeal); } };

  // ================================================================ 相手の駒を出す・消す
  /** 進み：取った数 ÷ 相手の駒の数（千日手は、千枚で1。終わらないので、1をこえていく） */
  P.prog = function () { return this.kills / this.stage.total; };
  P.left = function () { return Math.max(0, this.stage.total - this.kills); };
  P.scaleHp = function () { if (this.hpAt === this.tick) return this.hpNow; var k = this.kills; this.hpAt = this.tick; return this.hpNow = this.stage.hp * this.diff.hp * (this.mod.hp || 1) * (k <= 5000 ? table(D.HP_T, k) : 62 * Math.pow(k / 5000, 1.5)); };
  P.scaleDmg = function () { return this.stage.dmg * this.diff.dmg * (1 + 0.00022 * this.kills); };
  P.scaleSpd = function () { return this.stage.spd * (this.mod.spd || 1) * (1 + Math.min(0.35, 0.0001 * this.kills)); };
  P.spawn = function (k, x, y, mul) {
    if (!this.free.length) return -1;
    var i = this.free.pop(), d = KD[k], h = d.hp * (d.big ? Math.pow(this.scaleHp(), 0.75) : this.scaleHp()) * (mul || 1);
    this.act[this.n] = i; this.at[i] = this.n++; this.ex[i] = this.eox[i] = x; this.ey[i] = this.eoy[i] = y; this.ekx[i] = this.eky[i] = 0; this.eh[i] = this.em[i] = h; this.ek[i] = k; this.es[i] = 0; this.et[i] = 0.3 + this.rnd() * 0.9; this.ea[i] = this.rnd() * TAU; this.ef[i] = 0; this.eg[i] = 0; this.estn[i] = 0; this.eslw[i] = 0;
    this.cdG[i] = this.cdZ[i] = this.cdF[i] = this.cdR[i] = 0; this.ecool[i] = 1.2 + this.rnd() * 2; this.ei[i] = this.uid++; this.eh1[i] = this.eh2[i] = 0; this.etop[i] = 0; this.e1[i] = this.e2[i] = this.e3[i] = this.e4[i] = 0;
    return i;
  };
  P.remove = function (i) { var a = this.at[i], j = this.act[--this.n]; this.act[a] = j; this.at[j] = a; this.at[i] = -1; this.ei[i] = 0; this.free.push(i); };
  P.edge = function (m, a) {
    if (a == null) a = this.rnd() * TAU; var hx = this.vw / 2 + m, hy = this.vh / 2 + m, cx = this.x, cy = this.y, c = Math.cos(a), s = Math.sin(a), q;
    if (this.arena) { var A = this.arena; hx = A.w / 2 - 0.6; hy = A.h / 2 - 0.6; cx = A.x; cy = A.y; }
    q = Math.min(hx / Math.max(1e-6, Math.abs(c)), hy / Math.max(1e-6, Math.abs(s))); return [cx + c * q, cy + s * q];
  };
  P.pickKind = function () {
    if (this.mod.kind && this.kills > 40 && this.rnd() < this.mod.kw) return K[this.mod.kind];
    var M = this.stage.mix, m = null, i, pg = this.prog(); if (!M) return this.endlessKind(); for (i = 0; i < M.length; i++) if (pg >= M[i][0]) m = M[i][1];
    var s = 0, k; for (k in m) s += m[k]; var r = this.rnd() * s; for (k in m) { r -= m[k]; if (r <= 0) return K[k]; } return 0;
  };
  P.endlessKind = function () { var r = this.rnd(), m = this.kills / 700; if (r > 0.06 * m + 0.02 || m < 0.3) return r > 1 - Math.min(0.35, m * 0.035) ? K.to : K.fu; return [K.kyo, K.kei, K.gin, K.gin, K.kin, K.hyo, K.ho, K.sha, K.zo][Math.floor(this.rnd() * Math.min(9, 2 + m))]; };
  /** 陣形。名前は、解説が読む */
  P.formation = function (id) {
    var i, a, p, n, R = Math.max(this.vw, this.vh) / 2 + 1, c, s, j, x, y, self = this, say = true;
    var row = function (k, cnt, gap, sec, ang, mul) { c = Math.cos(ang); s = Math.sin(ang); for (i = 0; i < cnt; i++) { var u = (i - (cnt - 1) / 2) * gap; j = self.spawn(k, self.x + c * R - s * u, self.y + s * R + c * u, mul); if (j < 0) break; self.es[j] = 90; self.et[j] = sec; self.e1[j] = -c * 2.5; self.e2[j] = -s * 2.5; } };
    if (id === 'row') row(K.fu, 15, 1, 5, Math.abs(this.ay) >= Math.abs(this.ax) ? (this.ay <= 0 ? -PI / 2 : PI / 2) : (this.ax < 0 ? PI : 0));
    else if (id === 'row2') { row(K.fu, 17, 1, 5, -PI / 2); row(K.fu, 17, 1, 5, PI / 2); }
    else if (id === 'ring') { n = 40; for (i = 0; i < n; i++) { a = i / n * TAU; p = this.edge(0.8, a); this.spawn(K.fu, p[0], p[1], 1.2); } }
    else if (id === 'bogin') { a = this.rnd() * TAU; for (i = 0; i < 5; i++) { p = this.edge(0.6 + i * 0.7, a); j = this.spawn(K.gin, p[0] + (this.rnd() - 0.5), p[1] + (this.rnd() - 0.5)); } }
    else if (id === 'keima') for (i = 0; i < 7; i++) { p = this.edge(0.4); this.spawn(K.kei, p[0], p[1]); }
    else if (id === 'hyo') { a = this.rnd() * TAU; for (i = 0; i < 8; i++) { p = this.edge(0.6 + (i & 3) * 0.6, a + (i > 3 ? PI : 0) + (this.rnd() - 0.5) * 0.3); this.spawn(K.hyo, p[0], p[1]); } }
    else if (id === 'zo') { p = this.edge(0.8); this.spawn(K.zo, p[0], p[1]); if (this.prog() > 0.3) { p = this.edge(0.8); this.spawn(K.zo, p[0], p[1]); } }
    else if (id === 'suzume') this.suzume(6, 0.34);
    else if (id === 'yagura') {
      a = this.rnd() * TAU; p = this.edge(3, a); var F = [[-1, 0, 'kin'], [0, 0, 'kin'], [1, 0, 'gin'], [-2, -1, 'fu'], [-1, -1, 'fu'], [0, -1, 'fu'], [1, -1, 'fu'], [2, -1, 'fu'], [2, 0, 'kyo'], [-2, 0, 'kei'], [0, 1, 'gin']];
      c = -Math.cos(a); s = -Math.sin(a); F.forEach(function (f) { x = p[0] + (-s) * f[0] * 1.05 + c * -f[1] * 1.05; y = p[1] + c * f[0] * 1.05 + s * -f[1] * 1.05; j = self.spawn(K[f[2]], x, y); if (j >= 0 && f[2] !== 'gin') { self.es[j] = 90; self.et[j] = 4; self.e1[j] = c * 1.7; self.e2[j] = s * 1.7; } });
    }
    else if (id === 'ball') { a = this.rnd() * TAU; p = this.edge(0.3, a); this.props.push({ k: 'ball', x: p[0], y: p[1], ox: p[0], oy: p[1], vx: -Math.cos(a + 0.4) * 9, vy: -Math.sin(a + 0.4) * 9, r: 0.55, t: 0, life: 15 }); }
    else if (id === 'mikan') for (i = 0; i < 2; i++) { a = this.rnd() * TAU; x = this.x + Math.cos(a) * 3.2; y = this.y + Math.sin(a) * 3.2; this.props.push({ k: 'mikan', x: x, y: y, ox: x, oy: y, vx: 0, vy: 0, r: 0.72, t: 0, life: 60, roll: 0 }); }
    else if (id === 'paw') this.paw();
    else say = false;
    if (say) this.ev.push({ k: 'form2', id: id });
  };
  P.suzume = function (n, gap) { var i, A = this.arena, top = A ? A.y - A.h / 2 : this.y - this.vh / 2; for (i = 0; i < n; i++) this.haz.push({ k: 'lance', x: this.x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.95 * (this.rnd() < 0.5 ? 1 : 0.6), y: top, len: A ? A.h : this.vh + 2, t: -i * gap, tele: 0.8, dur: 0.22, w: 0.42, dmg: 16, follow: i === 0 ? 1 : 0 }); };
  P.paw = function (big) {
    var side = this.rnd() < 0.5 ? -1 : 1, A = this.arena, cx = A ? A.x : this.x, hw = A ? A.w / 2 : this.vw / 2;
    this.haz.push({ k: 'paw', side: side, x: cx + side * hw, y: this.y + this.vy * 0.25, len: Math.min(hw * 2 * 0.8, 8.5), t: 0, tele: 1.15, dur: 0.5, w: big ? 1.9 : 1.5, dmg: 15 });
  };

  // ---- 敵陣（入ると、駒が1枚成れる）
  P.openZone = function () {
    var a = this.rnd() * TAU, d = Math.min(8.5, Math.max(6.2, Math.min(this.vw, this.vh) * 0.62)), z = { x: this.x + Math.cos(a) * d, y: this.y + Math.sin(a) * d, w: 7, h: 3, t: 0, life: 26, open: 1 }, i, k = this, put = function (id, dx, dy) { var j = k.spawn(K[id], z.x + dx, z.y + dy); if (j >= 0) { k.es[j] = 91; k.e1[j] = z.x + dx; k.e2[j] = z.y + dy; } };
    this.zone = z; this.zonesSeen++;
    for (i = -3; i <= 3; i++) put('fu', i, 1); for (i = -2; i <= 2; i += 2) put(i ? 'gin' : 'kin', i, -0.2);
    if (this.prog() > 0.3) { put('kin', -1, -0.9); put('kin', 1, -0.9); } this.ev.push({ k: 'zone', x: z.x, y: z.y });
  };
  P.endZone = function () { if (!this.zone) return; this.zone = null; for (var a = 0; a < this.n; a++) if (this.es[this.act[a]] === 91) { this.es[this.act[a]] = 0; } };

  // ================================================================ 格子（近くの駒をさがす）
  // head の「だれもいない」は -1。0 のままだと、動き出す前に near を呼んだ時、終わらない（「つづきから」で、10回に1回 画面が止まっていた。2027-01-02）
  P.grid = function () { var h = this.head, a, i, c; h.fill(-1); for (a = 0; a < this.n; a++) { i = this.act[a]; c = ((Math.floor(this.ey[i]) & GM) << 7) | (Math.floor(this.ex[i]) & GM); this.next[i] = h[c]; h[c] = i; } };
  /** (x,y) から r の中にいる駒に、f(番地, 距離の2乗) */
  P.near = function (x, y, r, f) {
    var x0 = Math.floor(x - r - 0.9), x1 = Math.floor(x + r + 0.9), y0 = Math.floor(y - r - 0.9), y1 = Math.floor(y + r + 0.9), cx, cy, i, nx, dx, dy, d, q;
    for (cy = y0; cy <= y1; cy++) for (cx = x0; cx <= x1; cx++) for (i = this.head[((cy & GM) << 7) | (cx & GM)]; i !== -1; i = nx) {
      nx = this.next[i]; if (!this.ei[i]) continue; dx = this.ex[i] - x; dy = this.ey[i] - y; d = dx * dx + dy * dy; q = r + KD[this.ek[i]].r; if (d < q * q) f.call(this, i, d);
    }
  };
  /** near と同じ。見つけた番地を B に入れて、数を返す（毎回よばれる所は、こちら。ごみを出さない） */
  P.scan = function (x, y, r, B) {
    var x0 = Math.floor(x - r - 0.9), x1 = Math.floor(x + r + 0.9), y0 = Math.floor(y - r - 0.9), y1 = Math.floor(y + r + 0.9), cx, cy, i, dx, dy, q, n = 0, H = this.head, N = this.next, X = this.ex, Y = this.ey, E = this.ek;
    for (cy = y0; cy <= y1; cy++) for (cx = x0; cx <= x1; cx++) for (i = H[((cy & GM) << 7) | (cx & GM)]; i !== -1; i = N[i]) { dx = X[i] - x; dy = Y[i] - y; q = r + KD[E[i]].r; if (dx * dx + dy * dy < q * q && this.ei[i]) B[n++] = i; }
    return n;
  };
  P.air = function (i) { return KD[this.ek[i]].ai === 2 && this.es[i] === 1; };
  P.nearest = function (n, R) {
    var out = [], self = this; for (var r = 2.2; ; r = Math.min(R, r * 1.8)) { out.length = 0; this.near(this.x, this.y, r, function (i, d) { if (!self.air(i)) out.push([d, i]); }); if (out.length >= n || r >= R) break; }
    out.sort(function (a, b) { return a[0] - b[0]; }); return out.slice(0, n).map(function (o) { return o[1]; });
  };
  /** 敵がかたまっている所を1つ。R：届く広さ */
  P.crowd = function (R, tries) {
    if (!this.n) return null; var best = null, bs = 0, t, i, dx, dy, c, s, gx, gy, u, v, j;
    for (t = 0; t < (tries || 14); t++) { i = this.act[Math.floor(this.rnd() * this.n)]; dx = this.ex[i] - this.x; dy = this.ey[i] - this.y; if (dx * dx + dy * dy > R * R) continue; s = KD[this.ek[i]].big ? 6 : 0; gx = Math.floor(this.ex[i]); gy = Math.floor(this.ey[i]); for (v = -1; v <= 1; v++) for (u = -1; u <= 1; u++) for (j = this.head[((gy + v & GM) << 7) | (gx + u & GM)], c = 0; j !== -1 && c < 8; j = this.next[j], c++) s++; if (s > bs) { bs = s; best = i; } }
    return best;
  };

  // ================================================================ 当てる
  /** 持ち駒の当たりは、相手の体力の倍率に合わせて大きくしている。大駒と玉は体力の上がり方がゆるいので、その分だけもどす */
  var DROPSRC = { taoshi: 1, d_kei: 1, d_kyo: 1, d_kaku: 1, d_hi: 1, d_gin: 1, d_kin: 1, neko: 1, ball: 1, mikan: 1, nari: 1, escape: 1, zo_: 1 };
  P.hit = function (i, dmg, src, kx, ky) {
    if (!this.ei[i] || this.air(i)) return false; var k = KD[this.ek[i]], c = false;
    dmg *= this.atk * (1 + D.POLISH.dmg * (this.polish[src] || 0)); if (this.style.oldAtk && W[src] && W[src].old) dmg *= this.style.oldAtk; if (k.big) { dmg *= this.bigMul; if (DROPSRC[src]) dmg *= Math.pow(this.scaleHp(), -0.25); } if (this.rnd() < this.crit) { dmg *= 2; c = true; }
    if (k.boss && this.boss && this.boss.guard > 0) dmg *= 0.35; if (k.boss && this.arena) dmg *= 1 + clamp((this.arena.t - 45) / 40, 0, 4); if (k.big && this.es[i] === 3) dmg *= 1.4;
    dmg = Math.min(dmg, this.eh[i] + 1); this.eh[i] -= dmg; this.ef[i] = 0.09; this.dmgBy[src] = (this.dmgBy[src] || 0) + dmg;
    if (kx || ky) { var m = k.big ? 0.05 : k.wall ? 0.45 : 1; this.ekx[i] += kx * m; this.eky[i] += ky * m; }
    if (c || k.big) this.ev.push({ k: 'num', x: this.ex[i], y: this.ey[i], v: dmg, c: c });
    if (this.eh[i] <= 0) this.kill(i, src, kx, ky); return true;
  };
  P.kill = function (i, src, kx, ky) {
    var k = this.ek[i], d = KD[k], x = this.ex[i], y = this.ey[i]; if (d.boss) { this.winNow(i); return; }
    this.kills++; this.byKind[k]++; this.killBy[src] = (this.killBy[src] || 0) + 1; var shiny = 0; if (d.big) shiny = 1; else if (k >= K.kyo && this.t - this.lastShiny > D.SHINY) { shiny = 1; this.lastShiny = this.t; }
    this.ev.push({ k: 'kill', x: x, y: y, e: k, kx: kx || 0, ky: ky || 0, s: src }); this.drop(k, x, y, d.pt, shiny);
    if (d.big) { this.bigs = Math.max(0, this.bigs - 1); this.snackAt = this.t + 1.1; this.note('big', d.id); this.ev.push({ k: 'bigdown', id: d.id, x: x, y: y }); this.oilGot += 6; }
    this.remove(i);
  };
  P.drop = function (k, x, y, v, shiny) {
    if (this.pn >= MAXP) { for (var t = 0; t < 12; t++) { var q = Math.floor(this.rnd() * this.pn); if (!this.ps[q] && !this.pz[q]) { this.pv[q] += v; return; } } return; }
    var p = this.pn++; this.px[p] = this.pox[p] = x; this.py[p] = this.poy[p] = y; this.pk[p] = k; this.pv[p] = v; this.pt[p] = 0; this.ps[p] = 0; this.pz[p] = shiny ? 1 : 0; this.pvx[p] = this.pvy[p] = 0;
  };
  /** 王さまのまわりを、ぐいっと押しのける */
  P.shock = function (r, dmg, push, src) { var self = this, L = []; this.near(this.x, this.y, r, function (i, d) { L.push(i); }); L.forEach(function (i) { var dx = self.ex[i] - self.x, dy = self.ey[i] - self.y, d = Math.sqrt(dx * dx + dy * dy) || 1; self.hit(i, dmg, src, dx / d * push, dy / d * push); }); this.ev.push({ k: 'shock', x: this.x, y: this.y, r: r }); };
  /** 将棋倒し：となりへ、となりへ、倒れていく */
  P.topple = function (x, y, r, dmg, max) {
    var id = ++this.topId, self = this, L = []; this.near(x, y, r, function (i, d) { L.push([d, i]); }); L.sort(function (a, b) { return a[0] - b[0]; });
    this.topq.push({ id: id, x: x, y: y, dmg: dmg, left: max, q: L.map(function (o) { var i = o[1], a = Math.atan2(self.ey[i] - y, self.ex[i] - x); self.etop[i] = id; return { i: i, u: self.ei[i], t: Math.sqrt(o[0]) * 0.05, a: a, g: 0 }; }) }); this.ev.push({ k: 'topple', x: x, y: y });
  };
  P.runTopple = function () {
    for (var z = this.topq.length - 1; z >= 0; z--) {
      var T = this.topq[z], nq = [], self = this;
      for (var c = 0; c < T.q.length; c++) {
        var o = T.q[c]; o.t -= DT; if (o.t > 0) { nq.push(o); continue; } if (this.ei[o.i] !== o.u) continue;
        var i = o.i, x = this.ex[i], y = this.ey[i], ca = Math.cos(o.a), sa = Math.sin(o.a);
        if (T.left > 0) this.near(x + ca * 0.45, y + sa * 0.45, 0.72, function (j, d) { if (j === i || self.etop[j] === T.id || T.left <= 0) return; var b = Math.atan2(self.ey[j] - y, self.ex[j] - x), q = Math.atan2(Math.sin(b - o.a), Math.cos(b - o.a)); if (Math.abs(q) > 1.35) return; self.etop[j] = T.id; T.left--; nq.push({ i: j, u: self.ei[j], t: 0.028 + self.rnd() * 0.012, a: o.a + q * 0.5, g: o.g + 1 }); });
        this.ev.push({ k: 'fall', x: x, y: y, e: this.ek[i], a: o.a, g: o.g }); this.hit(i, T.dmg * Math.max(0.35, 1 - o.g * 0.02), 'taoshi', ca * 3, sa * 3); if (this.ei[o.i] !== o.u) T.n = (T.n || 0) + 1;
      }
      T.q = nq; if (!nq.length) { this.topq.splice(z, 1); this.maxTop = Math.max(this.maxTop || 0, T.n || 0); this.ev.push({ k: 'toppled', n: T.n || 0 }); }
    }
  };

  // ================================================================ 痛み・王手・勝ち負け
  P.hurt = function (dmg, src) {
    if (this.inv > 0 || this.mode !== 'play' || this.wallT > 0) return false;
    if (this.formOn('mino') && this.shieldT <= 0) { this.shieldT = D.FORMS[4].shield; this.inv = 0.7; this.ev.push({ k: 'guard', x: this.x, y: this.y }); return false; }
    dmg = Math.max(1, dmg * this.scaleDmg() * this.guard); this.hp -= dmg; this.inv = D.KING.inv; this.hurtT = this.t; this.hurtBy[src] = (this.hurtBy[src] || 0) + 1; this.lastHurt = src; this.ev.push({ k: 'hurt', v: Math.round(dmg), s: src, x: this.x, y: this.y });
    if (this.hp <= 0) { this.hp = 0; if (this.life2) { this.life2 = 0; this.hp = this.maxhp * 0.5; this.inv = 3; this.shock(6, 80 * this.scaleHp(), 10, 'zo'); this.note('taishi', 'zo'); this.ev.push({ k: 'taishi', x: this.x, y: this.y }); } else this.check(); } else this.shove(1.7, 7);
    return true;
  };
  /** 当たられたら、まわりの駒を少し押しかえす（つづけて何度も当たられないように） */
  P.shove = function (r, push) { var L = this.Q2, c = this.scan(this.x, this.y, r, L), z, e, dx, dy, d; for (z = 0; z < c; z++) { e = L[z]; if (KD[this.ek[e]].big) continue; dx = this.ex[e] - this.x; dy = this.ey[e] - this.y; d = Math.sqrt(dx * dx + dy * dy) || 1; this.ekx[e] += dx / d * push; this.eky[e] += dy / d * push; } };
  P.check = function () { this.mate = Mate.make(this.rnd, this.escapes + (this.diff.id === 'hadaka' ? 1 : 0)); this.mateT = this.mateMax = this.mate.sec; this.mode = 'mate'; this.note('mate', this.lastHurt); this.ev.push({ k: 'mate', n: this.escapes }); };
  P.mateTick = function (dt) { if (this.mode !== 'mate') return; this.mateT -= dt; if (this.mateT <= 0) this.lose('time'); };
  P.mateMove = function (dx, dy) {
    if (this.mode !== 'mate' || (!dx && !dy)) return null; var ok = this.mate.exits.some(function (e) { return e[0] === dx && e[1] === dy; }); this.mate.moved = [dx, dy, ok]; if (!ok) { this.lose('mate'); return false; }
    var back = this.diff.id === 'hadaka' ? [0.22, 0.15, 0.1] : [0.5, 0.36, 0.25, 0.16]; this.hp = this.maxhp * back[Math.min(this.escapes, back.length - 1)]; this.escapes++; this.inv = 3; this.mode = 'play'; this.think = this.thinkMax; this.x += dx * 0.8; this.y += dy * 0.8; this.ox = this.x; this.oy = this.y; this.bound();
    this.note('escape', this.escapes); this.grid(); this.shock(5.5, 40 * this.scaleHp(), 11, 'escape'); this.ev.push({ k: 'escape', n: this.escapes, x: this.x, y: this.y }); return true;
  };
  /** 王手から逃げたあとの「ため」。逃げた時にまわりをはじく力で、ボスがたおれていることがある。その時は、もどった先が「勝ち」（前は、いつも「遊んでいる」にもどしていて、ボスがいないまま終わらなくなった） */
  P.hold = function () { this.held = this.mode; this.mode = 'hold'; }; P.release = function () { this.mode = this.held || 'play'; return this.mode; };
  P.lose = function (why) { if (this.mode === 'lost') return; this.mode = 'lost'; this.why = why; this.endAt = this.t; this.note('lose', this.lastHurt); this.pushEval(); this.ev.push({ k: 'lose' }); };
  P.winNow = function (i) { this.bossX = this.ex[i]; this.bossY = this.ey[i]; this.mode = 'won'; this.wonT = 0; this.kills++; this.byKind[this.ek[i]]++; this.endAt = this.t; this.remove(i); this.haz.length = 0; this.props.length = 0; this.note('win', 'gyoku'); this.ev01 = 0.99; this.pushEval(); this.ev.push({ k: 'win', x: this.bossX, y: this.bossY }); this.oilGot += 25; };

  // ================================================================ 1/60 秒
  P.step = function (ix, iy) {
    if (this.mode === 'won') { if (!this.swept) { this.swept = 1; this.sn = 0; this.beam = null; this.fires.length = 0; this.acts.length = 0; this.topq.length = 0; }   // 技は、つぎのコマで片づける（玉がたおれた瞬間は、まだその一覧を読んでいる途中）
      this.wonT += DT; this.sweepWon(); this.stepPickups(); return; }
    if (this.mode !== 'play') return;
    this.tick++; this.t += DT; this.beat = (this.beat + DT / BEAT) % 1; var b = this.beat, sn = Math.sin(PI * Math.min(1, b / 0.72)); this.pulse = 0.35 + 0.65 * (b < 0.72 ? sn * sn * 2.778 : 0);
    this.ox = this.x; this.oy = this.y; var m = Math.sqrt(ix * ix + iy * iy); if (m > 1) { ix /= m; iy /= m; m = 1; }
    this.vx = ix * this.spd; this.vy = iy * this.spd; this.x += this.vx * DT; this.y += this.vy * DT; this.moving = m; if (m > 0.15) { this.ax = ix / m; this.ay = iy / m; if (Math.abs(ix) > 0.12) this.face = ix > 0 ? 1 : -1; this.stillT = 0; } else this.stillT += DT; this.bound();
    if (this.inv > 0) this.inv -= DT; if (this.wallT > 0) this.wallT -= DT; if (this.rushT > 0) this.rushT -= DT; if (this.shieldT > 0) this.shieldT -= DT;
    if (this.itemLv('ocha') && this.tick % 600 === 0) this.heal(this.item('ocha'));
    // 途中で王手や勝ちになったら、そこで止める（まだ読んでいない一覧が、空になっていることがある）
    this.grid(); this.enemies(); if (this.mode !== 'play') return; this.grid(); this.runWeapons(); if (this.mode !== 'play') return; this.shots(); this.runActs(); this.runTopple(); this.runFires(); if (this.mode !== 'play') return;
    this.hazards(); if (this.mode !== 'play') return; this.runProps(); if (this.mode !== 'play') return; this.stepPickups(); this.runGoods(); this.director();
    if (this.again && this.mode === 'play') { var g = this.again; this.again = ''; if (g === 'snack') this.toSnack(); else { this.mode = 'nari'; this.ev.push({ k: 'enter' }); } }
    if (this.snackAt && this.t >= this.snackAt && this.mode === 'play') { this.snackAt = 0; this.toSnack(); }
    if (this.mode === 'play' && this.pending > 0) this.toPick();
    if (this.tick % 15 === 0) this.evaluate(); if (this.tick % 60 === 0) this.pushEval();
  };
  P.bound = function () { var A = this.arena; if (!A) return; this.x = clamp(this.x, A.x - A.w / 2 + 0.45, A.x + A.w / 2 - 0.45); this.y = clamp(this.y, A.y - A.h / 2 + 0.45, A.y + A.h / 2 - 0.45); };
  P.toSnack = function () { var L = D.SNACKS.slice(), a = []; while (a.length < (this.o.snacks || 2)) a.push(L.splice(Math.floor(this.rnd() * L.length), 1)[0].id); this.snack2 = a; this.mode = 'snack'; this.ev.push({ k: 'snack' }); };

  // ---- 評価値：1 が必勝、0 が負け。はじめは、王さま1枚なので 1%
  P.evaluate = function () {
    var near = 0; this.near(this.x, this.y, 2.4, function (i) { near += KD[this.ek[i]].big ? 6 : 1; }); var h = this.hp / this.maxhp, power = 0; this.weapons.forEach(function (w) { power += w.lv * 0.045 + (w.pro ? 0.11 : 0); }); this.items.forEach(function (x) { power += x.lv * 0.018; });
    var prog = this.endless ? 0 : clamp(this.prog(), 0, 1), e = (0.02 + 0.98 * Math.pow(h, 0.75)) * (0.03 + 0.62 * Math.min(1, power) + 0.2 * prog) - clamp((near - 6) * 0.012, 0, 0.28) * (1.15 - h * 0.6);
    if (this.boss && this.ei[this.boss.i]) e += (1 - this.eh[this.boss.i] / this.em[this.boss.i]) * 0.3; e = clamp(e, 0.01, 0.97); this.ev01 += (e - this.ev01) * 0.22; if (this.t > 20 && this.ev01 < this.minEval) { this.minEval = this.ev01; this.minAt = this.t; }
  };
  P.pushEval = function () { this.evals.push(Math.round((this.mode === 'lost' ? 0 : this.ev01) * 100)); };

  // ================================================================ 相手の動き
  P.enemies = function () {
    var a, i, k, d, x, y, dx, dy, dd, s, sp = this.scaleSpd(), px = this.x, py = this.y, far = Math.max(this.vw, this.vh) / 2 + 7, far2 = far * far, pu = this.pulse, aims = 0, dt, slow, ux, uy, A = this.arena, tk = this.tick, fall = Math.pow(0.0025, DT), hw = this.vw / 2 + 1.4, hh = this.vh / 2 + 1.4;
    for (a = this.n - 1; a >= 0; a--) {
      i = this.act[a]; k = KD[this.ek[i]]; this.eox[i] = this.ex[i]; this.eoy[i] = this.ey[i]; this.eg[i] += DT; if (this.ef[i] > 0) this.ef[i] -= DT;
      x = this.ex[i]; y = this.ey[i]; dx = px - x; dy = py - y; dd = dx * dx + dy * dy;
      if (dd > far2 && !k.big && !A && this.es[i] !== 91) { var e = this.edge(0.8, Math.atan2(dy, dx) + (this.rnd() - 0.5) * 1.2); this.ex[i] = this.eox[i] = e[0]; this.ey[i] = this.eoy[i] = e[1]; this.es[i] = 0; continue; }
      if (this.ekx[i] || this.eky[i]) { x += this.ekx[i] * DT; y += this.eky[i] * DT; this.ekx[i] *= fall; this.eky[i] *= fall; if (Math.abs(this.ekx[i]) + Math.abs(this.eky[i]) < 0.05) this.ekx[i] = this.eky[i] = 0; }
      if (this.estn[i] > 0) { this.estn[i] -= DT; this.ex[i] = x; this.ey[i] = y; continue; }
      slow = 1; if (this.eslw[i] > 0) { this.eslw[i] -= DT; slow = 0.55; } d = Math.sqrt(dd) || 1e-3; ux = dx / d; uy = dy / d; s = k.spd * sp * slow; dt = DT; if (this.ecool[i] > 0) this.ecool[i] -= DT;
      if (this.es[i] === 90) { x += this.e1[i] * sp * slow * pu * dt; y += this.e2[i] * sp * slow * pu * dt; this.et[i] -= dt; if (this.et[i] <= 0) { this.es[i] = 0; this.et[i] = 0.5; } }
      else if (this.es[i] === 91) { if (dd < 5.5 && !(this.ek[i] === K.fu)) this.es[i] = 0; x += (this.e1[i] - x) * 0.04; y += (this.e2[i] - y) * 0.04; }
      else if (this.es[i] === 92) { if (this.boss && this.ei[this.boss.i] === this.boss.u) { x += (this.ex[this.boss.i] + this.e1[i] - x) * Math.min(1, 6 * dt); y += (this.ey[this.boss.i] + this.e2[i] - y) * Math.min(1, 6 * dt); } else this.es[i] = 0; }
      else if (this.es[i] === 95) { x -= ux * 4.5 * dt; y -= uy * 4.5 * dt; this.et[i] -= dt; if (this.et[i] <= 0) { this.remove(i); continue; } }
      else switch (k.ai) {
        case 0: x += ux * s * pu * dt; y += uy * s * pu * dt; if (this.ek[i] === K.fu && this.eg[i] > 34 && dd < 60 && (tk + i) % 90 === 0 && this.rnd() < 0.16) { var hr = this.eh[i] / this.em[i]; this.ek[i] = K.to; this.em[i] = KD[K.to].hp * this.scaleHp(); this.eh[i] = this.em[i] * hr; this.ev.push({ k: 'tokin', x: x, y: y }); } break;
        case 1: // 香：止まってねらい、まっすぐ突く
          if (this.es[i] === 0) { x += ux * s * pu * dt; y += uy * s * pu * dt; if (this.ecool[i] <= 0 && dd < 46 && Math.abs(dx) < hw - 1 && Math.abs(dy) < hh - 1 && this.aimN < (this.stage.aims || 4) && this.rnd() < 0.05) { this.es[i] = 1; this.et[i] = 0.95; this.ea[i] = Math.atan2(dy, dx); } }
          else if (this.es[i] === 1) { aims++; this.et[i] -= dt; if (this.et[i] > 0.38) this.ea[i] = Math.atan2(dy, dx); if (this.et[i] <= 0) { this.es[i] = 2; this.et[i] = 0.6; this.ev.push({ k: 'dash', x: x, y: y, a: this.ea[i] }); } }
          else if (this.es[i] === 2) { x += Math.cos(this.ea[i]) * 13.5 * dt; y += Math.sin(this.ea[i]) * 13.5 * dt; this.et[i] -= dt; if (this.et[i] <= 0) { this.es[i] = 0; this.ecool[i] = 3 + this.rnd() * 2; } }
          break;
        case 2: // 桂：2つ先のななめへ跳ぶ。跳んでいる間は当たらない
          if (this.es[i] === 0) { this.et[i] -= dt; if (this.et[i] <= 0) { this.e3[i] = x; this.e4[i] = y; if (dd < 7.5) { this.e1[i] = px + this.vx * 0.28; this.e2[i] = py + this.vy * 0.28; } else { var h = Math.abs(dx) > Math.abs(dy), q = this.rnd() < 0.5 ? 1 : -1, l = this.ek[i] === K.ho ? 1.7 : 1; if (h) { this.e1[i] = x + (dx > 0 ? 2 : -2) * l; this.e2[i] = y + (Math.abs(dy) > 1 ? (dy > 0 ? 1 : -1) : q) * l; } else { this.e2[i] = y + (dy > 0 ? 2 : -2) * l; this.e1[i] = x + (Math.abs(dx) > 1 ? (dx > 0 ? 1 : -1) : q) * l; } } this.es[i] = 1; this.et[i] = 0.55; } }
          else { this.et[i] -= dt; var z = clamp(1 - this.et[i] / 0.55, 0, 1); x = this.e3[i] + (this.e1[i] - this.e3[i]) * z; y = this.e4[i] + (this.e2[i] - this.e4[i]) * z; if (this.et[i] <= 0) { this.es[i] = 0; this.et[i] = 0.75 + this.rnd() * 0.7; dx = px - x; dy = py - y; if (Math.abs(dx) < hw && Math.abs(dy) < hh) this.ev.push({ k: 'land', x: x, y: y }); if (dx * dx + dy * dy < 0.72) this.hurt(k.dmg, k.id); } }
          break;
        case 3: // 銀・豹：ななめに切りこむ
          this.et[i] -= dt; if (this.es[i] === 0) { if (this.et[i] <= 0) { this.e1[i] = this.e1[i] > 0 ? -1 : 1; this.ea[i] = Math.atan2(dy, dx) + this.e1[i] * PI / 4 * (dd < 3 ? 0.35 : 1); this.es[i] = 1; this.et[i] = 0.3; } } else { x += Math.cos(this.ea[i]) * s * 2.05 * dt; y += Math.sin(this.ea[i]) * s * 2.05 * dt; if (this.et[i] <= 0) { this.es[i] = 0; this.et[i] = 0.26 + this.rnd() * 0.14; } }
          break;
        case 4: case 5: this.bigAi(i, k, dt, d, ux, uy, sp); x += this.ex[i] - this.eox[i]; y += this.ey[i] - this.eoy[i]; break;
        case 6: this.kingAi(i, dt, d, ux, uy); x += this.ex[i] - this.eox[i]; y += this.ey[i] - this.eoy[i]; break;
        case 7: // 象：のしのし来て、ふみつける
          this.et[i] -= dt; if (this.es[i] === 0) { x += ux * s * pu * dt; y += uy * s * pu * dt; if (dd < 4.2 && this.et[i] <= 0) { this.es[i] = 1; this.et[i] = 0.85; } } else if (this.et[i] <= 0) { this.es[i] = 0; this.et[i] = 1.6; this.ev.push({ k: 'stomp', x: x, y: y, r: 1.7 }); if (dd < 2.9) this.hurt(k.dmg, k.id); }
          break;
      }
      // となりの駒と重ならない（1回おきに半分ずつ）
      if (((i + tk) & 1) === 0 && this.es[i] !== 91 && !(k.ai === 2 && this.es[i] === 1)) {
        var gx = Math.floor(x), gy = Math.floor(y), u, v, j, mx = 0, my = 0, ddx, ddy, q2, rr, cnt = 0;
        for (v = -1; v <= 1 && cnt < 9; v++) for (u = -1; u <= 1 && cnt < 9; u++) for (j = this.head[((gy + v & GM) << 7) | (gx + u & GM)]; j !== -1; j = this.next[j]) { if (j === i) continue; ddx = x - this.ex[j]; ddy = y - this.ey[j]; rr = (k.r + KD[this.ek[j]].r) * 0.98; q2 = ddx * ddx + ddy * ddy; if (q2 < rr * rr && q2 > 1e-7) { q2 = Math.sqrt(q2); rr = (rr - q2) / q2 * (k.big ? 0.03 : KD[this.ek[j]].big ? 1 : 0.42); mx += ddx * rr; my += ddy * rr; if (++cnt >= 9) break; } }
        var ml = Math.sqrt(mx * mx + my * my); if (ml > 0.3) { mx *= 0.3 / ml; my *= 0.3 / ml; } x += mx; y += my;
      }
      if (A) { x = clamp(x, A.x - A.w / 2 + 0.4, A.x + A.w / 2 - 0.4); y = clamp(y, A.y - A.h / 2 + 0.4, A.y + A.h / 2 - 0.4); }
      // 王さまにぶつかる
      dx = px - x; dy = py - y; dd = dx * dx + dy * dy; s = k.r + 0.3; if (dd < s * s && !(k.ai === 2 && this.es[i] === 1)) {
        if (this.wallT <= 0) this.hurt(k.dmg * (this.es[i] === 2 && (k.ai === 1 || k.big) ? 1.25 : 1), k.id); d = Math.sqrt(dd) || 1e-3; if (!k.big) { x -= dx / d * (s - d) * 0.6; y -= dy / d * (s - d) * 0.6; }
      }
      if (this.wallT > 0 && !k.big) { s = 2.05; if (dd < s * s) { d = Math.sqrt(dd) || 1e-3; x -= dx / d * (s - d) * 0.7; y -= dy / d * (s - d) * 0.7; } }
      this.ex[i] = x; this.ey[i] = y; if (this.mode !== 'play') break;
    }
    this.aimN = aims;
  };
  /** 角・飛の大駒：近づく → 予告の線 → 走る（3回） → ひと休み（この間は、当たりが 1.4倍） */
  P.bigAi = function (i, k, dt, d, ux, uy, sp) {
    var diag = k.ai === 4, s = this.es[i], x = this.ex[i], y = this.ey[i], soft = this.diff.id === 'ochi' ? 1.35 : 1; this.et[i] -= dt;
    if (s === 0) { x += ux * k.spd * sp * dt; y += uy * k.spd * sp * dt; if (this.et[i] <= 0) { this.es[i] = 1; this.et[i] = 0.95 * soft; this.e3[i] = 3; this.ea[i] = this.lane(i, diag); this.ev.push({ k: 'ready', x: x, y: y }); } }
    else if (s === 1) { if (this.et[i] > 0.42) this.ea[i] = this.lane(i, diag); if (this.et[i] <= 0) { this.es[i] = 2; this.et[i] = diag ? 0.55 : 0.62; this.ev.push({ k: 'charge', x: x, y: y, a: this.ea[i] }); } }
    else if (s === 2) { var v = diag ? 15 : 17; x += Math.cos(this.ea[i]) * v * dt; y += Math.sin(this.ea[i]) * v * dt; if (this.et[i] <= 0) { this.e3[i]--; if (this.e3[i] > 0) { this.es[i] = 1; this.et[i] = 0.62 * soft; } else { this.es[i] = 3; this.et[i] = 2.1; this.ev.push({ k: 'tired', x: x, y: y }); if (this.t > 90 || this.stageNo > 1) { for (var q = 0; q < 6; q++) this.spawn(K.fu, x + Math.cos(q) * 1.4, y + Math.sin(q) * 1.4); } } } }
    else if (this.et[i] <= 0) { this.es[i] = 0; this.et[i] = 1.1; }
    if (d > 11 && s === 0) { x += ux * 5 * dt; y += uy * 5 * dt; } this.ex[i] = x; this.ey[i] = y;
  };
  /** 角はななめ、飛はたてよこのうち、王さまにいちばん近い向き */
  P.lane = function (i, diag) { var a = Math.atan2(this.y + this.vy * 0.18 - this.ey[i], this.x + this.vx * 0.18 - this.ex[i]), o = diag ? PI / 4 : 0; return Math.round((a - o) / (PI / 2)) * (PI / 2) + o; };

  // ================================================================ 玉との一騎打ち
  P.startBoss = function () {
    var tall = this.vh > this.vw, w = tall ? 11 : 17, h = tall ? 14 : 10.5, i, a; this.arena = { x: this.x, y: this.y, w: w, h: h, t: 0 }; this.endZone();
    for (a = 0; a < this.n; a++) { i = this.act[a]; this.es[i] = 95; this.et[i] = 0.6 + this.rnd() * 0.9; }
    var j = this.spawn(K.gyoku, this.x, this.y - h / 2 + 1.6, this.stage.bossHp); this.es[j] = 0; this.et[j] = 2.4; this.boss = { i: j, u: this.ei[j], q: 0, rest: 2.6, guard: 0, act: '', n: 0, tx: this.ex[j], ty: this.ey[j] }; this.note('boss', 'gyoku'); this.ev.push({ k: 'boss', x: this.ex[j], y: this.ey[j] });
    this.goods.push({ k: 'onigiri', x: this.x - w / 2 + 1.2, y: this.y + h / 2 - 1.2, t: 0 }, { k: 'onigiri', x: this.x + w / 2 - 1.2, y: this.y + h / 2 - 1.2, t: 0 });
  };
  P.kingAi = function (i, dt, d, ux, uy) {
    var B = this.boss, A = this.arena, x = this.ex[i], y = this.ey[i], hp = this.eh[i] / this.em[i], self = this; A.t += dt;
    // 玉は、1マスずつ動く。近よられると逃げる（「玉の早逃げ八手の得」）
    this.et[i] -= dt; if (this.et[i] <= 0) { var best = null, bs = -1e9, dx, dy; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { var nx = B.tx + dx * 1.3, ny = B.ty + dy * 1.3; if (nx < A.x - A.w / 2 + 1.3 || nx > A.x + A.w / 2 - 1.3 || ny < A.y - A.h / 2 + 1.3 || ny > A.y + A.h / 2 - 1.3) continue; var r = Math.hypot(nx - this.x, ny - this.y), s = -Math.abs(r - 4.6) + this.rnd() * 1.6; if (s > bs) { bs = s; best = [nx, ny]; } } if (best) { B.tx = best[0]; B.ty = best[1]; } this.et[i] = 0.95; }
    x += (B.tx - x) * Math.min(1, dt * 7); y += (B.ty - y) * Math.min(1, dt * 7); this.ex[i] = x; this.ey[i] = y;
    if (A.t > 45 && !B.late) { B.late = 1; this.ev.push({ k: 'byo2' }); }   // 長引いたら、相手は秒読み。玉への当たりが、だんだん大きくなる
    B.guard = 0; for (var a = 0; a < this.n; a++) { var j = this.act[a]; if (this.es[j] === 92) { B.guard++; } }
    B.rest -= dt; if (B.rest > 0) return; var L = this.stage.boss || ['slam', 'wall', 'cross', 'suzume', 'fire', 'castle'], id = L[B.n % L.length]; B.n++; var fast = hp < 0.33 ? 0.62 : hp < 0.66 ? 0.8 : 1; B.rest = this.pattern(id, hp) * fast + (hp < 0.33 ? 0.5 : 0.9); B.act = id; this.ev.push({ k: 'pattern', id: id }); if (this.n < 26) for (a = 0; a < 7; a++) { var p = self.edge(0); self.spawn(K.fu, p[0], p[1]); }
  };
  /** 相手の手。返すのは、かかる秒数 */
  P.pattern = function (id, hp) {
    var A = this.arena, i, self = this, top = A.y - A.h / 2, n, left = A.x - A.w / 2, rage = hp < 0.4 ? 1 : 0, later = function (t, f) { self.late.push({ t: self.t + t, f: f }); };
    var slam = function (t, k, r) { self.haz.push({ k: 'slam', x: 0, y: 0, lock: 0, t: -t, tele: 0.95, dur: 0.12, r: r || 1.25, dmg: 20, piece: k, lead: 0.3 }); };
    if (id === 'slam') { n = 3 + rage; for (i = 0; i < n; i++) slam(i * 0.62, i % 3 === 2 ? 'gin' : 'fu'); return n * 0.62 + 0.9; }
    if (id === 'slam3') { n = 6 + rage * 2; for (i = 0; i < n; i++) slam(i * 0.36, i % 3 === 2 ? 'kin' : 'to', 1.15); return n * 0.36 + 1; }
    if (id === 'wall') { n = 2 + rage; var last = 0; for (i = 0; i < n; i++) (function (q) { later(q * 1.7, function () { var gap = Math.floor(self.rnd() * (A.w - 3)) + 1; if (Math.abs(gap - last) < 2) gap = (gap + 3) % Math.floor(A.w - 3) + 1; last = gap; for (var c = 0; c < A.w - 0.2; c++) { if (c >= gap - 0.6 && c < gap + 1.6) continue; var j = self.spawn(K.fu, left + c + 0.5, top + 0.4, 2.2); if (j < 0) break; self.es[j] = 90; self.et[j] = A.h / 2.7; self.e1[j] = 0; self.e2[j] = 2.9; } self.ev.push({ k: 'wall', x: left + gap + 1, y: top }); }); })(i); return n * 1.7 + 1.6; }
    if (id === 'lance') { this.suzume(3 + rage, 0.45); return 2.6; }
    if (id === 'suzume') { this.suzume(6 + rage * 3, 0.3); return 3.4; }
    if (id === 'cross') { var c = function (t, d) { self.haz.push({ k: 'cross', diag: d, x: 0, y: 0, lock: 0, t: -t, tele: 1.0, dur: 0.25, w: 0.72, dmg: 20 }); }; c(0, 0); c(0.95, 1); if (rage) c(1.9, 0); return 2.6 + rage; }
    if (id === 'castle') { var B = this.boss, L = [['kin', -1.25, 0.9], ['kin', 1.25, 0.9], ['gin', 0, 1.4]]; if (rage) L.push(['kin', 0, -1.2]); L.forEach(function (q) { var j = self.spawn(K[q[0]], self.ex[B.i] + q[1], self.ey[B.i] + q[2], 0.9); if (j >= 0) { self.es[j] = 92; self.e1[j] = q[1]; self.e2[j] = q[2]; } }); return 3.2; }
    if (id === 'bogin') { for (i = 0; i < 3 + rage; i++) this.spawn(K.gin, A.x + (i - 1.5) * 1.6, top + 0.8); return 2.6; }
    if (id === 'ball') { for (i = 0; i < 1 + rage; i++) { var a = PI / 2 + (this.rnd() - 0.5) * 1.2; this.props.push({ k: 'ball', x: A.x, y: top + 0.6, ox: A.x, oy: top, vx: Math.cos(a) * 8.5, vy: Math.sin(a) * 8.5, r: 0.55, t: 0, life: 8 }); } return 2.6; }
    if (id === 'paw') { this.paw(); if (rage) later(0.7, function () { self.paw(); }); return 2.4 + rage * 0.6; }
    if (id === 'paw2') { for (i = 0; i < 3 + rage; i++) later(i * 0.75, function () { if (self.arena) self.paw(); }); return 3.6; }
    if (id === 'mikan') { this.formation('mikan'); return 1.4; }
    if (id === 'zo') { this.spawn(K.zo, A.x - 2, top + 1.4, 0.8); if (rage) this.spawn(K.zo, A.x + 2, top + 1.4, 0.8); return 2.6; }
    if (id === 'fire') { for (i = 0; i < 5 + rage * 2; i++) this.haz.push({ k: 'burn', x: i ? this.x + (this.rnd() - 0.5) * 6 : this.x, y: i ? this.y + (this.rnd() - 0.5) * 6 : this.y, t: -i * 0.14, tele: 0.95, dur: 2.4, r: 1.15, dmg: 11 }); return 2.8; }
    return 1;
  };

  // ---- 予告 → 当たり、の物
  P.hazards = function () {
    var i, h, A = this.arena, dx, dy, on; for (i = this.haz.length - 1; i >= 0; i--) {
      h = this.haz[i]; h.t += DT; if (h.t < 0) continue;
      if (!h.lock) { h.lock = 1; if (h.k === 'slam') { h.x = this.x + this.vx * h.lead; h.y = this.y + this.vy * h.lead; if (A) { h.x = clamp(h.x, A.x - A.w / 2 + 0.6, A.x + A.w / 2 - 0.6); h.y = clamp(h.y, A.y - A.h / 2 + 0.6, A.y + A.h / 2 - 0.6); } } if (h.k === 'cross') { h.x = this.x; h.y = this.y; } if (h.k === 'lance' && h.follow) h.x = this.x; if (h.k === 'lance' && A) h.x = clamp(h.x, A.x - A.w / 2 + 0.5, A.x + A.w / 2 - 0.5); this.ev.push({ k: 'tele', h: h.k, x: h.x, y: h.y }); }
      if (h.t < h.tele) continue; on = !h.on; if (on) { h.on = 1; this.ev.push({ k: 'hz', h: h.k, x: h.x, y: h.y, r: h.r, diag: h.diag, side: h.side, len: h.len }); }
      dx = this.x - h.x; dy = this.y - h.y;
      if (h.k === 'slam') { if (on) { if (dx * dx + dy * dy < (h.r + 0.1) * (h.r + 0.1)) this.hurt(h.dmg, 'te'); var j = this.spawn(K[h.piece] || 0, h.x, h.y); if (j >= 0) this.estn[j] = 0.7; } }
      else if (h.k === 'lance') { if (Math.abs(dx) < h.w + 0.2) this.hurt(h.dmg, 'kyo'); }
      else if (h.k === 'cross') { var u = h.diag ? Math.abs(dx + dy) * R2 : Math.abs(dx), v = h.diag ? Math.abs(dx - dy) * R2 : Math.abs(dy); if (Math.min(u, v) < h.w + 0.15) this.hurt(h.dmg, h.diag ? 'kaku' : 'hi'); }
      else if (h.k === 'burn') { if (dx * dx + dy * dy < h.r * h.r) this.hurt(h.dmg, 'ho'); }
      else if (h.k === 'paw') { var p = (h.t - h.tele) / h.dur, reach = h.len * Math.sin(Math.min(1, p * 1.15) * PI), w = h.w; if (Math.abs(dy) < w + 0.1 && h.side * (h.x - this.x) < reach && h.side * (h.x - this.x) > -1) this.hurt(h.dmg, 'neko'); if (this.tick % 4 === 0) { var L = [], q = h, x0 = h.x - h.side * reach / 2; for (var a = 0; a < this.n; a++) { var e = this.act[a]; if (Math.abs(this.ey[e] - q.y) < w + 0.3 && Math.abs(this.ex[e] - x0) < reach / 2 + 0.3) L.push(e); } for (a = 0; a < L.length; a++) this.hit(L[a], 70 * this.scaleHp(), 'neko', -h.side * 9, (this.rnd() - 0.5) * 6); } }
      if (this.mode !== 'play') return; if (h.t > h.tele + h.dur) this.haz.splice(i, 1);
    }
    for (i = this.late.length - 1; i >= 0; i--) if (this.t >= this.late[i].t) { var l = this.late.splice(i, 1)[0]; if (this.arena) l.f(); }
  };
  P.runProps = function () {
    var i, o, A = this.arena; for (i = this.props.length - 1; i >= 0; i--) {
      o = this.props[i]; o.t += DT; o.ox = o.x; o.oy = o.y; o.x += o.vx * DT; o.y += o.vy * DT; var dx = this.x - o.x, dy = this.y - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-3, sp = Math.hypot(o.vx, o.vy);
      if (o.k === 'ball') { var hx = A ? A.w / 2 : this.vw / 2, hy = A ? A.h / 2 : this.vh / 2, cx = A ? A.x : this.x, cy = A ? A.y : this.y, b = 0; if (o.x < cx - hx + 0.4 && o.vx < 0 || o.x > cx + hx - 0.4 && o.vx > 0) { o.vx *= -1; b = 1; } if (o.y < cy - hy + 0.4 && o.vy < 0 || o.y > cy + hy - 0.4 && o.vy > 0) { o.vy *= -1; b = 1; } if (b) this.ev.push({ k: 'boing', x: o.x, y: o.y }); if (d < o.r + 0.3) this.hurt(13, 'ball'); }
      else { o.roll = (o.roll || 0) + sp * DT; o.vx *= 0.988; o.vy *= 0.988; if (sp < 0.3) o.vx = o.vy = 0; if (d < o.r + 0.38 && this.moving > 0.2) { o.vx = this.ax * 11; o.vy = this.ay * 11; if (!o.kick || this.t - o.kick > 0.5) this.ev.push({ k: 'kick', x: o.x, y: o.y }); o.kick = this.t; } if (A) { if (o.x < A.x - A.w / 2 + 0.7 || o.x > A.x + A.w / 2 - 0.7) { o.vx *= -0.8; o.x = clamp(o.x, A.x - A.w / 2 + 0.7, A.x + A.w / 2 - 0.7); } if (o.y < A.y - A.h / 2 + 0.7 || o.y > A.y + A.h / 2 - 0.7) { o.vy *= -0.8; o.y = clamp(o.y, A.y - A.h / 2 + 0.7, A.y + A.h / 2 - 0.7); } } }
      if (sp > 2) { var L = this.Q1, c = this.scan(o.x, o.y, o.r, L), z, e; for (z = 0; z < c; z++) { e = L[z]; if (this.cdR[e] > this.t) continue; this.cdR[e] = this.t + 0.25; this.hit(e, (o.k === 'ball' ? 34 : 46) * this.scaleHp(), o.k, o.vx * 0.5, o.vy * 0.5); } }
      if (this.mode !== 'play') return; if (o.t > o.life || (o.k === 'mikan' && d > 16)) this.props.splice(i, 1);
    }
  };

  // ================================================================ 自分の駒の攻撃
  P.shoot = function (kind, w, x, y, vx, vy, life, dmg, r, pierce) { if (this.sn >= MAXS) return -1; var s = this.sn++; this.sk[s] = kind; this.sw[s] = w; this.sx[s] = this.sox[s] = x; this.sy[s] = this.soy[s] = y; this.svx[s] = vx; this.svy[s] = vy; this.sl[s] = life; this.sd[s] = dmg; this.sr[s] = r; this.sp[s] = pierce; this.sa[s] = Math.atan2(vy, vx); this.si[s] = this.uid++; this.s1[s] = this.s2[s] = 0; this.sm[s] = life; return s; };
  // 弾の種類：0 歩　1 香　2 桂（放物線）　3 銀の刃　4 飛車　5 反車　6 鳳凰　7 大やり　8 角のはね返り　9 十字飛車
  var SH = Sim.SH = { FU: 0, KYO: 1, KEI: 2, GIN: 3, HI: 4, SHA: 5, HO: 6, YARI: 7, BOUNCE: 8, JUJI: 9 };
  P.runWeapons = function () {
    var i, w, h = this.haste * (this.rushT > 0 ? 0.5 : 1); for (i = 0; i < this.weapons.length; i++) { w = this.weapons[i]; w.cd -= DT / h; this['w_' + w.id](w, W[w.id], w.lv - 1); if (this.mode !== 'play') return; }
  };
  P.w_fu = function (w, d, l) {
    if (w.cd > 0) return; var T = this.nearest(d.n[l], 7.2), i, a, self = this; if (!T.length) { w.cd = 0.12; return; } w.cd = d.cd[l];
    for (i = 0; i < d.n[l]; i++) { var e = T[i % T.length]; a = Math.atan2(this.ey[e] - this.y, this.ex[e] - this.x) + (i >= T.length ? (i - T.length + 1) * 0.16 * (i % 2 ? 1 : -1) : 0); this.shoot(SH.FU, 0, this.x, this.y, Math.cos(a) * 10.5, Math.sin(a) * 10.5, 0.85, d.dmg[l], 0.26 * Math.sqrt(this.area), w.pro ? 3 : d.pierce[l]); if (w.pro) this.s1[this.sn - 1] = 1; } this.ev.push({ k: 'w', id: 'fu' }); void self;
  };
  P.w_kyo = function (w, d, l) {
    if (w.cd > 0) return; w.cd = d.cd[l]; var n = d.n[l] + (this.formOn('suzume') ? 2 : 0), i, q, base = Math.atan2(this.ay, this.ax), dirs = w.pro ? [0, PI, PI / 2, -PI / 2] : [0];
    for (q = 0; q < dirs.length; q++) { var a = base + dirs[q], c = Math.cos(a), s = Math.sin(a); for (i = 0; i < n; i++) { var o = (i - (n - 1) / 2) * 0.62 * Math.sqrt(this.area); this.shoot(SH.KYO, 1, this.x - s * o, this.y + c * o, c * 17, s * 17, 0.8, d.dmg[l] * (w.pro ? 1.15 : 1), d.w[l] * this.area, 99); } } this.ev.push({ k: 'w', id: 'kyo' });
  };
  P.w_kei = function (w, d, l) {
    if (w.cd > 0) return; var n = d.n[l], i, e, ok = 0; for (i = 0; i < n; i++) { e = this.crowd(4.8); if (e == null) continue; ok = 1; this.hop(this.x, this.y, this.ex[e], this.ey[e], d.dmg[l] * (this.formOn('oni') ? 1.3 : 1), d.r[l] * this.area, w.pro ? 2 : 0, 'kei', i * 0.07); } w.cd = ok ? d.cd[l] : 0.2; if (ok) this.ev.push({ k: 'w', id: 'kei' });
  };
  P.hop = function (x, y, tx, ty, dmg, r, left, src, wait) { var T = 0.42, s = this.shoot(SH.KEI, src === 'kei' ? 2 : 100, x, y, (tx - x) / T, (ty - y) / T, T + (wait || 0), dmg, r, left); if (s >= 0) { this.s1[s] = wait || 0; this.sm[s] = T; } };
  P.w_gin = function (w, d, l) {
    if (w.c2 > 0) { w.c2 -= DT; if (w.c2 <= 0) this.slash(w, d, l); } if (w.cd > 0) return; w.cd = d.cd[l]; this.slash(w, d, l); if (d.n[l] > 1) w.c2 = 0.2;
  };
  P.slash = function (w, d, l) { var b = Math.atan2(this.ay, this.ax), A = [0, PI / 4, -PI / 4, PI * 0.75, -PI * 0.75], len = d.len[l] * this.area * (w.pro ? 1.25 : 1), v = 11, i, s, dm = d.dmg[l] * (this.formOn('bogin') ? 1.6 : 1); for (i = 0; i < 5; i++) { s = this.shoot(SH.GIN, 3, this.x, this.y, Math.cos(b + A[i]) * v, Math.sin(b + A[i]) * v, len / v * (w.pro ? 2 : 1), dm, 0.42 * Math.sqrt(this.area), 99); if (s >= 0 && w.pro) this.s1[s] = 1; } this.ev.push({ k: 'w', id: 'gin' }); };
  P.w_kin = function (w, d, l) {
    this.goldA += DT * 3.1; var n = d.n[l], q, i, rings = w.pro ? 2 : 1, dm = d.dmg[l], push = l >= 2 ? 3.6 : 2.4; if (this.tick & 1) return;
    for (q = 0; q < rings; q++) { var R = (d.rad[l] + q * 1.05) * Math.sqrt(this.area), a0 = q ? -this.goldA * 0.8 : this.goldA, m = q ? n + 2 : n; for (i = 0; i < m; i++) { var a = a0 + i / m * TAU, x = this.x + Math.cos(a) * R, y = this.y + Math.sin(a) * R, L = this.Q1, c = this.scan(x, y, 0.4, L); for (var z = 0; z < c; z++) { var e = L[z]; if (this.cdG[e] > this.t) continue; var dx = this.ex[e] - this.x, dy = this.ey[e] - this.y, dd = Math.hypot(dx, dy) || 1; this.cdG[e] = this.t + 0.36; this.hit(e, dm, 'kin', dx / dd * push, dy / dd * push); } } }
  };
  P.w_kaku = function (w, d, l) {
    var i, e, self = this; if (this.beam) { var B = this.beam; B.t += DT; if (B.spin) B.a = B.a0 + PI / 2 * Math.min(1, B.t / B.dur); if (B.spin || !B.hit) { B.hit = 1; var L = []; for (i = 0; i < this.n; i++) { e = this.act[i]; if (this.cdR[e] > this.t && B.spin) continue; var dx = this.ex[e] - this.x, dy = this.ey[e] - this.y, c = Math.cos(B.a), s = Math.sin(B.a), u = Math.abs(dx * c + dy * s), v = Math.abs(-dx * s + dy * c), rr = B.w + KD[this.ek[e]].r * 0.8; if ((v < rr && u < B.len) || (u < rr && v < B.len)) L.push(e); } L.forEach(function (e) { self.cdR[e] = self.t + 0.5; self.hit(e, d.dmg[l], 'kaku', 0, 0); }); } if (B.t >= B.dur) this.beam = null; }
    if (w.cd > 0 || this.beam) return; if (!this.n) { w.cd = 0.2; return; } w.cd = d.cd[l]; this.beam = { t: 0, a: PI / 4, a0: PI / 4, dur: w.pro ? 0.62 : 0.26, spin: w.pro, w: d.w[l] * this.area, len: w.pro ? 6.2 * Math.sqrt(this.area) : 11, hit: 0 }; this.ev.push({ k: 'w', id: 'kaku', x: this.x, y: this.y });
  };
  P.w_hi = function (w, d, l) {
    if (w.pro) { this.runDragon(w, d, l); return; } if (w.cd > 0) return; w.cd = d.cd[l]; var ang = Math.round(Math.atan2(this.ay, this.ax) / (PI / 2)) * (PI / 2), A = [0, PI, PI / 2, -PI / 2], i, s; for (i = 0; i < d.n[l]; i++) { s = this.shoot(SH.HI, 6, this.x, this.y, Math.cos(ang + A[i]) * 13, Math.sin(ang + A[i]) * 13, 1.15, d.dmg[l], d.w[l] * this.area, 99); } this.ev.push({ k: 'w', id: 'hi' });
  };
  P.runDragon = function (w, d, l) {
    var G2 = this.dragon, self = this, i; if (!G2) { G2 = this.dragon = { x: this.x, y: this.y, a: 0, t: 0, tail: [], e: -1, u: 0, vx: 0, vy: 0 }; for (i = 0; i < 9; i++) G2.tail.push([this.x, this.y]); }
    G2.t -= DT; if (G2.t <= 0 || !this.ei[G2.e] || this.ei[G2.e] !== G2.u) { var e = this.crowd(7.5, 20); if (e != null) { G2.e = e; G2.u = this.ei[e]; G2.t = 0.8; } else { G2.e = -1; } }
    var tx = G2.e >= 0 ? this.ex[G2.e] : this.x + Math.cos(this.t * 2) * 2, ty = G2.e >= 0 ? this.ey[G2.e] : this.y + Math.sin(this.t * 2) * 2, q = Math.atan2(ty - G2.y, tx - G2.x), df = Math.atan2(Math.sin(q - G2.a), Math.cos(q - G2.a)); G2.a += clamp(df, -7.5 * DT, 7.5 * DT); var v = 9.6; G2.x += Math.cos(G2.a) * v * DT; G2.y += Math.sin(G2.a) * v * DT; if (Math.hypot(G2.x - this.x, G2.y - this.y) > 9) { G2.e = -1; G2.a = Math.atan2(this.y - G2.y, this.x - G2.x); }
    var px = G2.x, py = G2.y; for (i = 0; i < G2.tail.length; i++) { var T = G2.tail[i], dx = px - T[0], dy = py - T[1], dd = Math.hypot(dx, dy) || 1e-3, g = 0.52 * Math.sqrt(this.area); if (dd > g) { T[0] = px - dx / dd * g; T[1] = py - dy / dd * g; } px = T[0]; py = T[1]; }
    if (this.tick % 3) return; var hitAt = function (x, y, r, m) { var L = self.Q1, c = self.scan(x, y, r, L), z, e; for (z = 0; z < c; z++) { e = L[z]; if (self.cdZ[e] > self.t) continue; self.cdZ[e] = self.t + 0.42; self.hit(e, d.dmg[l] * m, 'hi', Math.cos(G2.a) * 3, Math.sin(G2.a) * 3); } }; hitAt(G2.x, G2.y, 0.75 * this.area, 1.0); for (i = 1; i < G2.tail.length; i += 2) hitAt(G2.tail[i][0], G2.tail[i][1], 0.45 * this.area, 0.7);
  };
  P.w_zo = function (w, d, l) {
    var z = this.zoP, self = this; z.ox = z.x; z.oy = z.y; z.t -= DT; if (z.t <= 0) { var a = this.rnd() * TAU, e = this.rnd() < 0.55 ? this.nearest(1, 4)[0] : this.crowd(3.6, 8); z.t = 0.4 + this.rnd() * 0.4; if (e != null && this.rnd() < 0.9) { z.tx = this.ex[e] - this.x; z.ty = this.ey[e] - this.y; } else { z.tx = Math.cos(a) * 2.4; z.ty = Math.sin(a) * 2.4; } }
    var dx = this.x + z.tx - z.x, dy = this.y + z.ty - z.y, dd = Math.hypot(dx, dy) || 1e-3, v = Math.min(5.2, dd * 4); if (dd > 12) { z.x = this.x; z.y = this.y; } z.x += dx / dd * v * DT; z.y += dy / dd * v * DT; z.st += DT;
    if (w.cd > 0) return; w.cd = d.cd[l]; z.st = 0; var L = []; this.near(z.x, z.y, d.r[l] * this.area * (w.pro ? 1.2 : 1), function (e) { L.push(e); }); L.forEach(function (e) { var ex = self.ex[e] - z.x, ey = self.ey[e] - z.y, q = Math.hypot(ex, ey) || 1; self.hit(e, d.dmg[l] * (w.pro ? 1.35 : 1), 'zo', ex / q * 4, ey / q * 4); }); this.ev.push({ k: 'w', id: 'zo', x: z.x, y: z.y, r: d.r[l] * this.area });
  };
  P.w_ho = function (w, d, l) {
    if (w.cd > 0) return; if (!this.n) { w.cd = 0.3; return; } w.cd = d.cd[l] * (w.pro ? 1.15 : 1); var i, r = d.r[l] * this.area, dm = d.dmg[l]; if (w.pro) { for (i = 0; i < 8; i++) this.feather(this.x + Math.cos(i * PI / 4) * 3.1, this.y + Math.sin(i * PI / 4) * 3.1, dm, r); } else for (i = 0; i < d.n[l]; i++) { var e = this.crowd(4.6); if (e != null) this.feather(this.ex[e], this.ey[e], dm, r); } this.ev.push({ k: 'w', id: 'ho' });
  };
  P.feather = function (x, y, dmg, r) { var T = 0.34, s = this.shoot(SH.HO, 8, this.x, this.y, (x - this.x) / T, (y - this.y) / T, T, dmg, r, 0); void s; };
  P.runFires = function () { var i, f, L = this.Q1, c, z, e; for (i = this.fires.length - 1; i >= 0; i--) { f = this.fires[i]; f.t += DT; if (f.t > f.life) { this.fires.splice(i, 1); continue; } if ((this.tick + i) % 4) continue; c = this.scan(f.x, f.y, f.r, L); for (z = 0; z < c; z++) { e = L[z]; if (this.cdF[e] > this.t) continue; this.cdF[e] = this.t + 0.28; this.eslw[e] = 0.5; this.hit(e, f.dmg, f.src, 0, 0); } } };
  P.w_ki = function (w, d, l) {
    if (w.cd > 0) return; if (!this.n) { w.cd = 0.3; return; } var i, e, self = this;
    if (w.pro) { w.cd = d.cd[l] * 0.95; var r = 2.5 * this.area, bite = function () { var L = []; self.near(self.x, self.y, r, function (e) { L.push(e); }); L.forEach(function (e) { var dx = self.ex[e] - self.x, dy = self.ey[e] - self.y, q = Math.hypot(dx, dy) || 1; self.hit(e, d.dmg[l] * 0.85, 'ki', dx / q * 2.5, dy / q * 2.5); }); self.ev.push({ k: 'bite', x: self.x, y: self.y, r: r }); }; bite(); w.b2 = 0.18; return; }
    w.cd = d.cd[l]; for (i = 0; i < d.n[l]; i++) { for (var t = 0; t < 16; t++) { e = this.act[Math.floor(this.rnd() * this.n)]; if (e != null && !this.air(e)) { var qx = this.ex[e] - this.x, qy = this.ey[e] - this.y, far = t < 10 ? 5 : 9; if (Math.abs(qx) < this.vw / 2 && Math.abs(qy) < this.vh / 2 && qx * qx + qy * qy < far * far) break; } e = null; } if (e == null) continue; var x = this.ex[e], y = this.ey[e], L = []; this.near(x, y, d.r[l] * this.area, function (j) { L.push(j); }); L.forEach(function (j) { self.hit(j, d.dmg[l], 'ki', 0, 0); }); this.ev.push({ k: 'bolt', x: x, y: y, r: d.r[l] * this.area }); }
  };
  P.w_sha = function (w, d, l) {
    if (w.cd > 0) return; var i, self = this; if (w.pro) { var e = this.crowd(6.5, 20); if (e == null) { w.cd = 0.3; return; } w.cd = 2.3; var x = this.ex[e], y = this.ey[e], r = 2.35 * this.area; this.ev.push({ k: 'whale', x: x, y: y, r: r }); this.acts.push({ k: 'whale', x: x, y: y, t: 0, at: 0.45, r: r, dmg: d.dmg[l] * 2.6 }); return; }
    w.cd = d.cd[l]; var A = [-PI / 2, PI / 2, 0, PI]; for (i = 0; i < d.n[l]; i++) this.shoot(SH.SHA, 10, this.x, this.y, Math.cos(A[i]) * 10, Math.sin(A[i]) * 10, 1.25, d.dmg[l], d.w[l] * this.area, 99); this.ev.push({ k: 'w', id: 'sha' }); void self;
  };
  var SRC = { 0: 'fu', 1: 'kyo', 2: 'kei', 3: 'gin', 6: 'hi', 8: 'ho', 10: 'sha', 100: 'd_kei', 101: 'd_kyo', 102: 'd_kaku', 103: 'd_hi', 104: 'd_gin' };
  P.shots = function () {
    var s, k, i, cn, self = this, L = this.Q1; for (s = this.sn - 1; s >= 0; s--) {
      k = this.sk[s]; this.sox[s] = this.sx[s]; this.soy[s] = this.sy[s]; this.sl[s] -= DT;
      if (k === SH.KEI) { if (this.s1[s] > 0) { this.s1[s] -= DT; continue; } this.sx[s] += this.svx[s] * DT; this.sy[s] += this.svy[s] * DT; if (this.sl[s] <= 0) { this.stampAt(s); this.dropShot(s); } continue; }
      if (k === SH.HO) { this.sx[s] += this.svx[s] * DT; this.sy[s] += this.svy[s] * DT; if (this.sl[s] <= 0) { this.fires.push({ x: this.sx[s], y: this.sy[s], r: this.sr[s], dmg: this.sd[s], t: 0, life: 2.6, src: 'ho' }); this.ev.push({ k: 'fire', x: this.sx[s], y: this.sy[s], r: this.sr[s] }); this.dropShot(s); } continue; }
      if (this.sl[s] <= 0) { this.dropShot(s); continue; }
      if (k === SH.HI || (k === SH.GIN && this.s1[s])) { var half = this.sm[s] / 2; if (this.sl[s] < half) { if (!this.s2[s]) { this.s2[s] = 1; this.si[s] = this.uid++; } var bx = this.x - this.sx[s], by = this.y - this.sy[s], bd = Math.hypot(bx, by) || 1e-3, bv = k === SH.HI ? 15 : 12.5; this.svx[s] = bx / bd * bv; this.svy[s] = by / bd * bv; if (bd < 0.5) { this.dropShot(s); continue; } } }
      if (k === SH.BOUNCE) { var A = this.arena, hx = A ? A.w / 2 : this.vw / 2, hy = A ? A.h / 2 : this.vh / 2, cx = A ? A.x : this.x, cy = A ? A.y : this.y, b = 0; if (this.sx[s] < cx - hx && this.svx[s] < 0 || this.sx[s] > cx + hx && this.svx[s] > 0) { this.svx[s] *= -1; b = 1; } if (this.sy[s] < cy - hy && this.svy[s] < 0 || this.sy[s] > cy + hy && this.svy[s] > 0) { this.svy[s] *= -1; b = 1; } if (b) { this.si[s] = this.uid++; this.ev.push({ k: 'clack', x: this.sx[s], y: this.sy[s] }); } }
      this.sx[s] += this.svx[s] * DT; this.sy[s] += this.svy[s] * DT;
      cn = this.scan(this.sx[s], this.sy[s], this.sr[s], L); var id = this.si[s], src = SRC[this.sw[s]];
      for (i = 0; i < cn; i++) {
        var e = L[i]; if (!this.ei[e] || this.eh1[e] === id || this.eh2[e] === id || this.air(e)) continue; this.eh2[e] = this.eh1[e]; this.eh1[e] = id; var vv = Math.hypot(this.svx[s], this.svy[s]) || 1, kb = k === SH.HI || k === SH.JUJI || k === SH.YARI ? 5 : k === SH.FU ? 2.4 : k === SH.KYO ? 3 : 2.6; var wall = KD[this.ek[e]].wall;
        this.hit(e, this.sd[s], src, this.svx[s] / vv * kb, this.svy[s] / vv * kb); if (k === SH.SHA) this.eslw[e] = 1.2;
        if (k === SH.FU) { this.sp[s]--; if (this.sp[s] < 0 || wall && !this.s1[s]) { this.dropShot(s); break; } if (this.s1[s]) { var T = null, bd2 = 1e9; this.near(this.sx[s], this.sy[s], 3.4, function (j, d) { if (j !== e && self.eh1[j] !== id && self.eh2[j] !== id && d < bd2 && self.ei[j] && !self.air(j)) { bd2 = d; T = j; } }); if (T == null) { this.dropShot(s); break; } var a = Math.atan2(this.ey[T] - this.sy[s], this.ex[T] - this.sx[s]); this.svx[s] = Math.cos(a) * 12; this.svy[s] = Math.sin(a) * 12; this.sa[s] = a; this.sl[s] = 0.5; this.sm[s] = 0.5; break; } }
      }
    }
  };
  P.dropShot = function (s) { var l = --this.sn; if (s === l) return; var F = ['sx', 'sy', 'sox', 'soy', 'svx', 'svy', 'sl', 'sd', 'sr', 'sa', 's1', 's2', 'sm', 'sk', 'sp', 'si', 'sw']; for (var i = 0; i < F.length; i++) this[F[i]][s] = this[F[i]][l]; };
  /** 桂の着地 */
  P.stampAt = function (s) {
    var x = this.sx[s], y = this.sy[s], r = this.sr[s], dmg = this.sd[s], left = this.sp[s], src = SRC[this.sw[s]], self = this, L = [], stun = src === 'kei' && this.formOn('oni') ? 1 : 0; this.near(x, y, r, function (e) { L.push(e); });
    L.forEach(function (e) { var dx = self.ex[e] - x, dy = self.ey[e] - y, d = Math.hypot(dx, dy) || 1; if (stun && !KD[self.ek[e]].big) self.estn[e] = 1; self.hit(e, dmg, src, dx / d * 4, dy / d * 4); }); this.ev.push({ k: 'stamp', x: x, y: y, r: r, big: src !== 'kei' });
    if (left > 0) { var ne = null, bs = 0; for (var t = 0; t < 10 && this.n; t++) { var e = this.act[Math.floor(this.rnd() * this.n)], dx = this.ex[e] - x, dy = this.ey[e] - y, d = dx * dx + dy * dy; if (d > 26 || d < 1.5) continue; var c = 0; this.near(this.ex[e], this.ey[e], 1, function () { c++; }); if (c > bs) { bs = c; ne = e; } } if (ne != null) { var T = 0.42, q = this.shoot(SH.KEI, this.sw[s], x, y, (this.ex[ne] - x) / T, (this.ey[ne] - y) / T, T, dmg, r, left - 1); if (q >= 0) this.sm[q] = T; } }
  };

  // ================================================================ 持ち駒を打つ
  P.use = function (slot) {
    if (this.mode !== 'play' || !this.stand[slot]) return false; var id = this.stand.splice(slot, 1)[0], m = this.scaleHp() * (1 + this.lv * 0.02), self = this, i, a, e; this.used[id] = (this.used[id] || 0) + 1; this.dropCount++; this.note('utsu', id); this.ev.push({ k: 'use', id: id, x: this.x, y: this.y }); if (this.style.rush) this.rushT = this.style.rush;
    if (id === 'fu') this.topple(this.x, this.y, 2.1, 46 * m, 320);
    else if (id === 'kyo') { var bs = -1, ba = 0; for (i = 0; i < 16; i++) { a = i / 16 * TAU; var c = Math.cos(a), s = Math.sin(a), n = 0; for (var z = 0; z < this.n; z++) { e = this.act[z]; var dx = this.ex[e] - this.x, dy = this.ey[e] - this.y, u = dx * c + dy * s; if (u > 0 && u < 11 && Math.abs(-dx * s + dy * c) < 1.2) n += KD[this.ek[e]].big ? 12 : 1; } if (n > bs) { bs = n; ba = a; } } this.shoot(SH.YARI, 101, this.x, this.y, Math.cos(ba) * 21, Math.sin(ba) * 21, 0.9, 110 * m, 1.15, 999); this.shoot(SH.YARI, 101, this.x, this.y, -Math.cos(ba) * 21, -Math.sin(ba) * 21, 0.9, 110 * m, 1.15, 999); }
    else if (id === 'kei') { for (i = 0; i < 2; i++) { e = this.crowd(7, 24); if (e != null) this.hop(this.x, this.y, this.ex[e], this.ey[e], 52 * m, 1.7, 5, 'drop', i * 0.15); } }
    else if (id === 'gin') this.acts.push({ k: 'gin', t: 0, life: 10, dmg: 8 * m, u: [0, 1, 2].map(function (q) { return { x: self.x, y: self.y, ox: self.x, oy: self.y, e: -1, u: 0, t: q * 0.12 }; }) });
    else if (id === 'kin') { this.wallT = 7; this.shock(2.6, 20 * m, 8, 'd_kin'); }
    else if (id === 'kaku') { for (i = 0; i < 2; i++) { a = PI / 4 + i * PI + (this.rnd() < 0.5 ? PI / 2 : 0); this.shoot(SH.BOUNCE, 102, this.x, this.y, Math.cos(a) * 14, Math.sin(a) * 14, 6.5, 62 * m, 0.95, 9999); } }
    else if (id === 'hi') this.acts.push({ k: 'juji', t: 0, n: 0, dmg: 88 * m });
    return id;
  };
  P.runActs = function () {
    var i, q, self = this, w; w = this.has('ki'); if (w && w.pro && w.b2 > 0) { w.b2 -= DT; if (w.b2 <= 0) { var r = 2.5 * this.area, L0 = [], d0 = W.ki.dmg[w.lv - 1] * 0.85; this.near(this.x, this.y, r, function (e) { L0.push(e); }); L0.forEach(function (e) { self.hit(e, d0, 'ki', 0, 0); }); this.ev.push({ k: 'bite', x: this.x, y: this.y, r: r, two: 1 }); } }
    for (i = this.acts.length - 1; i >= 0; i--) {
      q = this.acts[i]; q.t += DT;
      if (q.k === 'whale') { if (q.t >= q.at) { var L = []; this.near(q.x, q.y, q.r, function (e) { L.push(e); }); L.forEach(function (e) { var dx = self.ex[e] - q.x, dy = self.ey[e] - q.y, d = Math.hypot(dx, dy) || 1; self.hit(e, q.dmg, 'sha', dx / d * 9, dy / d * 9); }); this.ev.push({ k: 'splash', x: q.x, y: q.y, r: q.r }); this.acts.splice(i, 1); } }
      else if (q.k === 'juji') { if (q.t >= q.n * 0.42) { var h = q.n % 2 === 0, off = q.n < 2 ? 0 : (q.n < 4 ? 1.7 : -1.7), hx = this.vw / 2 + 1.5, hy = this.vh / 2 + 1.5, v = 26; if (h) { this.shoot(SH.JUJI, 103, this.x - hx, this.y + off, v, 0, hx * 2 / v, q.dmg, 0.95, 9999); this.shoot(SH.JUJI, 103, this.x + hx, this.y - off, -v, 0, hx * 2 / v, q.dmg, 0.95, 9999); } else { this.shoot(SH.JUJI, 103, this.x + off, this.y - hy, 0, v, hy * 2 / v, q.dmg, 0.95, 9999); this.shoot(SH.JUJI, 103, this.x - off, this.y + hy, 0, -v, hy * 2 / v, q.dmg, 0.95, 9999); } this.ev.push({ k: 'charge2', x: this.x, y: this.y }); if (++q.n >= 6) this.acts.splice(i, 1); } }
      else if (q.k === 'gin') { q.u.forEach(function (o) { o.ox = o.x; o.oy = o.y; o.t -= DT; if (o.t <= 0) { var e = self.crowd(6.5, 8); if (e != null) { o.e = e; o.u = self.ei[e]; } o.t = 0.5; } var tx = o.e >= 0 && self.ei[o.e] === o.u ? self.ex[o.e] : self.x, ty = o.e >= 0 && self.ei[o.e] === o.u ? self.ey[o.e] : self.y, dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy) || 1e-3, v = 11; if (d > 0.2) { o.x += dx / d * Math.min(d, v * DT); o.y += dy / d * Math.min(d, v * DT); } if (self.tick % 3 === 0) { var L = self.Q1, c = self.scan(o.x, o.y, 0.75, L), z, g = 0, e2; for (z = 0; z < c; z++) { e2 = L[z]; if (self.cdR[e2] > self.t) continue; g++; self.cdR[e2] = self.t + 0.25; self.hit(e2, q.dmg, 'd_gin', dx / d * 3, dy / d * 3); } if (g) self.ev.push({ k: 'cut', x: o.x, y: o.y, a: Math.atan2(dy, dx) }); } }); if (q.t > q.life) this.acts.splice(i, 1); }
    }
  };

  // ================================================================ 拾う
  P.stepPickups = function () {
    var p, dx, dy, d, r = this.pick, r2 = r * r, v; for (p = this.pn - 1; p >= 0; p--) {
      this.pox[p] = this.px[p]; this.poy[p] = this.py[p]; this.pt[p] += DT; dx = this.x - this.px[p]; dy = this.y - this.py[p]; d = dx * dx + dy * dy;
      if (!this.ps[p]) { if (d < r2 && this.pt[p] > 0.28 || this.mode === 'won') { this.ps[p] = 1; d = Math.sqrt(d) || 1; this.pvx[p] = -dx / d * 3.2; this.pvy[p] = -dy / d * 3.2; } else if (d > 500 && !this.pz[p]) { var a = this.rnd() * TAU, q = this.edge(1.5, a); this.px[p] = this.pox[p] = q[0]; this.py[p] = this.poy[p] = q[1]; } continue; }
      d = Math.sqrt(d) || 1e-3; v = 46; this.pvx[p] += dx / d * v * DT; this.pvy[p] += dy / d * v * DT; this.pvx[p] *= 0.93; this.pvy[p] *= 0.93; var pull = Math.min(1, this.pt[p] * 0.02 + 0.09); this.px[p] += this.pvx[p] * DT + dx * pull; this.py[p] += this.pvy[p] * DT + dy * pull;
      if (d < 0.5) { this.gotPiece(p); }
    }
  };
  var TOSTAND = { kyo: 'kyo', kei: 'kei', gin: 'gin', kin: 'kin', kaku: 'kaku', hi: 'hi', zo: 'kin', ho: 'kei', hyo: 'gin', sha: 'kyo', to: 'fu', fu: 'fu' };
  P.gotPiece = function (p) {
    var k = this.pk[p], id = KD[k].id, z = this.pz[p]; if (this.mode !== 'won') { this.gain(this.pv[p]); if (k <= 1) { this.fuGot++; if (this.fuGot >= D.FU_PER) { this.fuGot -= D.FU_PER; if (this.stand.filter(function (x) { return x === 'fu'; }).length < 2) this.pushStand('fu'); } } if (z) this.pushStand(TOSTAND[id] || 'fu'); }
    this.ev.push({ k: 'pick', e: k, z: z }); var l = --this.pn, F = ['px', 'py', 'pox', 'poy', 'pv', 'pt', 'pvx', 'pvy', 'pk', 'ps', 'pz']; if (p !== l) for (var i = 0; i < F.length; i++) this[F[i]][p] = this[F[i]][l];
  };
  P.runGoods = function () {
    for (var i = this.goods.length - 1; i >= 0; i--) { var g = this.goods[i], dx = g.x - this.x, dy = g.y - this.y; g.t += DT; if (dx * dx + dy * dy < 0.9) { this.goods.splice(i, 1); this.ev.push({ k: 'good', id: g.k, x: g.x, y: g.y }); if (g.k === 'onigiri') this.heal(30); else if (g.k === 'hako') for (var p = 0; p < this.pn; p++) { if (!this.ps[p]) { this.ps[p] = 1; this.pt[p] = 0; } } } else if (dx * dx + dy * dy > 900) this.goods.splice(i, 1); }
  };

  // ================================================================ 進行（どの駒を、いつ、どれだけ出すか）
  P.director = function () {
    var S = this.stage, t = this.t, i, pg = this.prog(), left = this.left(); if (this.boss) return;
    if (!this.endless && left <= 0) { this.startBoss(); return; }
    if (this.zone) { var z = this.zone; z.t += DT; if (Math.abs(this.x - z.x) < z.w / 2 && Math.abs(this.y - z.y) < z.h / 2) { if (this.promotable().length) { this.mode = 'nari'; this.ev.push({ k: 'enter' }); } else { this.zonesTaken++; this.endZone(); this.heal(this.maxhp * 0.4); this.gain(D.need(this.lv) * 0.8); this.shock(4.2, 60 * this.scaleHp(), 7, 'nari'); this.ev.push({ k: 'zonefull' }); } return; } if (z.t > z.life) { this.endZone(); this.ev.push({ k: 'zoneout' }); } }
    if (this.endless) this.endlessPlan(); else { var E = S.ev || []; while (this.evi < E.length && pg >= E[this.evi][0]) { this.event(E[this.evi]); this.evi++; } if (!this.byo && left <= 100) { this.byo = 1; this.ev.push({ k: 'byoyomi' }); } if (left <= 10 && left !== this.lastCall) { this.lastCall = left; this.ev.push({ k: 'count', n: left }); } }
    // 出てくる数。盤にいる数が少ない時は、早めに出す
    if (this.tick % 6 === 0) {
      var rest = this.endless ? 1e9 : S.total - this.kills - this.n, den = this.diff.den * (this.mod.den || 1), low = table(D.MIN_A, this.kills) * den, rate = table(D.RATE, this.kills) * den / (S.slow || 1);
      this.sb = Math.min(16, (this.sb == null ? 10 : this.sb) + rate * 0.1 * (this.n < low * 0.5 ? 2 : this.n < low ? 1.35 : 1) * (this.bigs ? 0.6 : 1)); var c = Math.min(Math.floor(this.sb), rest, 1250 - this.n);
      if (c > 0) { this.sb -= c; for (i = 0; i < c; i++) { var p = this.edge(0.7 + this.rnd() * 1.2); if (this.spawn(this.pickKind(), p[0], p[1]) < 0) break; } }
    }
    if (this.mod.mikan && t > (this.mkAt || 4)) { this.mkAt = t + this.mod.mikan; this.formation('mikan'); }
    // 盤に置いてある物（おにぎり・駒箱）
    if (this.tick % 60 === 0) { if (!this.goodAt) this.goodAt = 18; if (t > this.goodAt) { this.goodAt = t + 24 + this.rnd() * 10; var a = this.rnd() * TAU, r = 4.5 + this.rnd() * 2, id = this.goods.some(function (g) { return g.k === 'hako'; }) || (this.gi = (this.gi || 0) + 1) % 2 ? 'onigiri' : 'hako'; if (this.goods.length < 4) { this.goods.push({ k: id, x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r, t: 0 }); this.ev.push({ k: 'goodset', id: id }); } } }
  };
  P.event = function (e) { if (e[1] === 'zone') { if (!this.zone) this.openZone(); } else if (e[1] === 'big') this.bigOne(e[2]); else if (e[1] === 'big2') { this.bigOne('kaku', 0.75); this.bigOne('hi', 0.75); } else this.formation(e[1]); };
  P.bigOne = function (id, mul) { var p = this.edge(1.4), i = this.spawn(K[id], p[0], p[1], mul || 1); if (i < 0) return; this.bigs++; this.et[i] = 1.6; this.ev.push({ k: 'big', id: id, x: p[0], y: p[1] }); };
  P.endlessPlan = function () {
    var t = this.t; if (!this.enx) this.enx = 20; if (t < this.enx) return; var c = this.enc = (this.enc || 0) + 1; this.enx = t + Math.max(9, 17 - t / 60); var L = ['row', 'zone', 'big', 'ring', 'keima', 'bogin', 'zone', 'big', 'suzume', 'yagura', 'hyo', 'row2', 'zone', 'zo', 'big']; var id = L[(c - 1) % L.length]; if (id === 'big') { var m = 0.8 + t / 400; this.bigOne(this.rnd() < 0.5 ? 'kaku' : 'hi', m); if (t > 420) this.bigOne(this.rnd() < 0.5 ? 'kaku' : 'hi', m); } else if (id === 'zone') { if (!this.zone) this.openZone(); } else this.formation(id);
  };
  /** 勝ったあと：玉を中心に、将棋倒し */
  P.sweepWon = function () {
    var r = (this.wonT - 0.75) * 11, i, a, self = this; if (r < 0) return; var L = []; for (a = 0; a < this.n; a++) { i = this.act[a]; if (Math.hypot(this.ex[i] - this.bossX, this.ey[i] - this.bossY) < r) L.push(i); }
    L.forEach(function (i) { var x = self.ex[i], y = self.ey[i]; self.ev.push({ k: 'fall', x: x, y: y, e: self.ek[i], a: Math.atan2(y - self.bossY, x - self.bossX), g: 1 }); self.kills++; self.byKind[self.ek[i]]++; self.drop(self.ek[i], x, y, 0, 0); self.remove(i); });
  };

  // ================================================================ 封じ手（途中でやめて、あとで続き）
  P.save = function () { var s = this; return { v: 1, stage: s.stageNo, endless: s.endless ? 1 : 0, diff: D.DIFFS.indexOf(s.diff), style: D.STYLES.indexOf(s.style), t: Math.round(s.t * 10) / 10, hp: s.mode === 'mate' ? 0 : Math.max(1, Math.round(s.hp)), lv: s.lv, xp: Math.round(s.xp * 10) / 10, w: s.weapons.map(function (w) { return [w.id, w.lv, w.pro]; }), i: s.items.map(function (w) { return [w.id, w.lv]; }), sn: s.snacks.slice(), st: s.stand.slice(), fg: s.fuGot, rolls: s.rolls, kills: s.kills, pts: Math.round(s.pts), esc: s.escapes, evi: s.evi, l2: s.life2, evals: s.evals.slice(-400), min: s.minEval, minAt: s.minAt, log: s.log.slice(-120), hurtBy: s.hurtBy, used: s.used, oil: s.oilGot, zs: s.zonesSeen, zt: s.zonesTaken, by: Array.from(s.byKind), mod: s.mod, enc: s.enc || 0, daily: s.o.daily || '', pd: s.pending, sa: s.snackAt ? 1 : 0, md: s.mode === 'nari' || s.mode === 'snack' ? s.mode : '' }; };
  P.load = function (q) {
    var s = this; var arr = function (v) { return Array.isArray(v) ? v : []; }; s.weapons = arr(q.w).filter(function (a) { return a && W[a[0]]; }).slice(0, D.SLOTS.weapon).map(function (a) { return { id: a[0], lv: clamp(a[1] | 0, 1, 5), pro: a[2] ? 1 : 0, cd: 0.4, c2: 0 }; }); s.items = arr(q.i).filter(function (a) { return a && D.I[a[0]]; }).slice(0, D.SLOTS.item).map(function (a) { return { id: a[0], lv: clamp(a[1] | 0, 1, 3) }; }); if (!s.weapons.length) s.weapons = [{ id: s.style.start, lv: 1, pro: 0, cd: 0.4, c2: 0 }]; s.snacks = arr(q.sn).filter(function (x) { return D.SNACKS.some(function (k) { return k.id === x; }); }).slice(0, 40); s.stand = arr(q.st).filter(function (x) { return D.DROPS[x]; }).slice(0, D.STAND);
    s.t = +q.t || 0; s.tick = Math.round(s.t * 60); s.lv = q.lv | 0 || 1; s.xp = +q.xp || 0; s.fuGot = q.fg | 0; s.rolls = q.rolls | 0; s.kills = q.kills | 0; s.pts = +q.pts || 0; s.escapes = q.esc | 0; s.evi = q.evi | 0; s.life2 = q.l2 ? 1 : 0; s.evals = arr(q.evals).map(function (v) { return clamp(+v || 0, 0, 100); }); s.minEval = +q.min || 1; s.minAt = +q.minAt || 0; s.log = arr(q.log).filter(Array.isArray); var cnt = function (o) { var r = {}; for (var k in o || {}) if (/^[a-z_]{1,12}$/.test(k)) r[k] = +o[k] || 0; return r; }; s.hurtBy = cnt(q.hurtBy); s.used = cnt(q.used); s.oilGot = q.oil | 0; s.zonesSeen = q.zs | 0; s.zonesTaken = q.zt | 0; arr(q.by).forEach(function (n, i) { if (i < s.byKind.length) s.byKind[i] = n | 0; }); s.enc = q.enc | 0; s.enx = s.t + 12; s.goodAt = s.t + 10;
    s.ev.length = 0; s.recalc(); s.ev.length = 0; s.hp = clamp(+q.hp > 0 ? +q.hp : s.maxhp * 0.3, 1, s.maxhp); s.inv = 2; if (s.evals.length) s.ev01 = s.evals[s.evals.length - 1] / 100; if (!s.endless && s.left() <= 100) s.byo = 1;
    s.pending = clamp(q.pd | 0, 0, 20); if (q.sa) s.snackAt = s.t + 0.4; s.again = q.md === 'snack' || (q.md === 'nari' && s.promotable().length) ? q.md : '';      // 選んでいる途中で閉じた人に、もう一度えらんでもらう（前は、そのパワーアップが消えていた）
  };
  return Sim;
});
