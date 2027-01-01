/* sound.js — まだ詰んでない：音（ぜんぶ、その場で作る。音のファイルは持たない）
 *
 * 駒の音＝木をたたいた時の、いくつかの高さの合わさり。箏＝弦をはじく計算（カープラス・ストロング）。太鼓・拍子木・ほら貝も計算。
 * 曲は1拍 0.5秒（sim.js の BEAT と同じ）。相手の歩は、この拍に合わせて歩く。盤の様子で、太鼓や笛がふえる。
 * 決まり：人が押すまで鳴らさない・同じ音は重ねすぎない・音量のつまみは、音割れ止めのうしろに置く（落とし穴56）。
 */
(function (root) {
  'use strict';
  var AC = root.AudioContext || root.webkitAudioContext, ctx = null, B = {}, seIn, bgIn, seVol, bgVol, last = {}, music = { on: false, level: 0, want: 0, step: 0, at: 0, timer: 0, tune: '' }, vol = { bgm: 0.7, se: 0.8 }, SR = 44100, BGK = 1.05, SEK = 1.1;   // BGK・SEK：つまみがいっぱいの時の大きさ
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ================================================================ 音のもと
  function buf(n) { try { return new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SR }); } catch (e) { return ctx.createBuffer(1, n, SR); } }
  function make(sec, f) { var n = Math.floor(sec * SR), b = buf(n), d = b.getChannelData(0); f(d, n); var m = 0, i; for (i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (i = 0; i < n; i++) d[i] *= 0.7 / m; var e = Math.min(n, 200); for (i = 0; i < e; i++) d[n - 1 - i] *= i / e; return b; }
  var KOTO = [147, 220, 330, 494], SHAM = [98, 147, 220], FUE = [294, 440, 659];
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; }
  /** 木や鐘：いくつかの高さ（Hz）が、それぞれの速さで消える */
  function modal(sec, F, noise, nd) { return make(sec, function (d, n) { for (var i = 0; i < n; i++) { var t = i / SR, v = 0; for (var k = 0; k < F.length; k++) v += Math.sin(6.28318 * F[k][0] * t) * F[k][2] * Math.exp(-t / F[k][1]); if (noise) v += rnd() * noise * Math.exp(-t / (nd || 0.004)); d[i] = v * Math.min(1, i / 12); } }); }
  function pluck(sec, hz, bright, damp) { return make(sec, function (d, n) { var N = Math.round(SR / hz), L = new Float32Array(N), i, p = 0, y = 0, z = 0; var av = 0; for (i = 0; i < N; i++) { z += (rnd() - z) * bright; L[i] = z; av += z / N; } for (i = 0; i < N; i++) L[i] -= av; for (i = 0; i < n; i++) { var a = L[p], b = L[(p + 1) % N], v = (a + b) * 0.5 * damp; L[p] = v; p = (p + 1) % N; y += (a - y) * 0.75; d[i] = y * Math.min(1, i / 20); } }); }
  function sweep(sec, f0, f1, k, noise, nd, tail) { return make(sec, function (d, n) { var ph = 0; for (var i = 0; i < n; i++) { var t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t * k); ph += f / SR; d[i] = Math.sin(ph * 6.28318) * Math.exp(-t / tail) + (noise ? rnd() * noise * Math.exp(-t / nd) : 0); } }); }
  function hiss(sec, a, up, dn, wob) { return make(sec, function (d, n) { var l = 0, h = 0; for (var i = 0; i < n; i++) { var t = i / n, c = a + (up - a) * (t < 0.5 ? t * 2 : 1) + (dn - up) * Math.max(0, t * 2 - 1); if (wob) c *= 1 + 0.4 * Math.sin(i / SR * wob); l += (rnd() - l) * c; h += (l - h) * c * 0.25; d[i] = (l - h) * Math.sin(Math.PI * Math.min(1, t * 1.02)); } }); }
  function flute(sec, hz) { return make(sec, function (d, n) { var ph = 0, br = 0; for (var i = 0; i < n; i++) { var t = i / SR, vib = 1 + 0.006 * Math.sin(t * 34) * Math.min(1, t * 3), sc = 1 - 0.05 * Math.exp(-t * 28); ph += hz * vib * sc / SR; br += (rnd() - br) * 0.3; var e = Math.min(1, t * 22) * (1 - 0.25 * t / sec); d[i] = (Math.sin(ph * 6.28318) + 0.28 * Math.sin(ph * 12.56636) + 0.09 * Math.sin(ph * 18.84954) + br * 0.28) * e; } }); }
  /** 音のもと。1つずつ、手が空いている時に作っておく（はじめて押した時に、まとめて作ると、画面が一瞬止まる） */
  var MAKE = [
    function () { B.pachi = [0, 1, 2].map(function (i) { var k = 1 + i * 0.05; return modal(0.22, [[980 * k, 0.03, 1], [1710 * k, 0.022, 0.8], [2890 * k, 0.012, 0.5], [420 * k, 0.045, 0.7]], 0.9, 0.003); }); },
    function () { B.tick = [0, 1, 2].map(function (i) { var k = 1 + i * 0.07; return modal(0.09, [[1500 * k, 0.014, 1], [2620 * k, 0.009, 0.5]], 0.4, 0.002); }); },
    function () { B.koto = KOTO.map(function (f) { return pluck(1.7, f, 0.55, 0.9965); }); },
    function () { B.sham = SHAM.map(function (f) { return pluck(0.7, f, 0.92, 0.985); }); },
    function () { [[B.koto, KOTO], [B.sham, SHAM]].forEach(function (x) { x[0].hz = x[1].map(function (f) { return SR / (Math.round(SR / f) + 0.5); }); }); },
    function () { B.taiko = sweep(0.6, 150, 62, 26, 0.5, 0.012, 0.16); },
    function () { B.taikoS = sweep(0.28, 240, 128, 34, 0.5, 0.009, 0.07); },
    function () { B.rim = modal(0.12, [[760, 0.02, 1], [1240, 0.014, 0.6]], 0.6, 0.002); },
    function () { B.boom = sweep(1.1, 110, 38, 9, 0.8, 0.05, 0.34); },
    function () { B.clap = modal(0.3, [[2050, 0.05, 1], [3260, 0.034, 0.6], [4100, 0.02, 0.3]], 0.5, 0.002); },
    function () { B.bell = modal(1.6, [[880, 0.5, 1], [1318, 0.4, 0.5], [2217, 0.22, 0.35], [3520, 0.1, 0.2]], 0); },
    function () { B.gong = modal(2.2, [[196, 0.9, 1], [293, 0.7, 0.6], [411, 0.6, 0.5], [587, 0.4, 0.35], [932, 0.25, 0.2]], 0.3, 0.05); },
    function () { B.fue = [294, 440, 659].map(function (f) { return flute(1.5, f); }); },
    function () { B.wind = hiss(0.32, 0.05, 0.5, 0.05); },
    function () { B.water = hiss(0.7, 0.5, 0.35, 0.03, 30); },
    function () { B.crack = hiss(0.35, 0.9, 0.5, 0.05); },
    function () { B.rub = hiss(0.16, 0.25, 0.7, 0.2); },
    function () { B.horn = make(1.5, function (d, n) { var ph = 0, l = 0, l2 = 0; for (var i = 0; i < n; i++) { var t = i / SR, f = 174 * (t < 0.5 ? 1 : 1.335) * (1 - 0.12 * Math.exp(-(t < 0.5 ? t : t - 0.5) * 22)) * (1 + 0.006 * Math.sin(t * 30)); ph = (ph + f / SR) % 1; l += ((ph * 2 - 1) - l) * 0.16; l2 += (l - l2) * 0.22; d[i] = (l2 + rnd() * 0.03) * Math.min(1, t * 14) * Math.min(1, (1.5 - t) * 3); } }); },
    function () { B.meow = make(0.62, function (d, n) { var ph = 0, a = 0, b = 0; for (var i = 0; i < n; i++) { var t = i / n, f = 480 + 330 * Math.sin(Math.min(1, t * 1.35) * 2.6), c = 900 + 1300 * Math.sin(t * 3.0); ph = (ph + f / SR) % 1; var x = (ph < 0.3 ? 1 : -0.43), w = 6.28318 * c / SR; a += w * (x - a * 0.35 - b); b += w * a; d[i] = a * Math.sin(Math.PI * Math.pow(t, 0.6)); } }); },
    function () { B.boing = make(0.3, function (d, n) { var ph = 0; for (var i = 0; i < n; i++) { var t = i / SR; ph += (240 + 260 * Math.exp(-t * 16) + 40 * Math.sin(t * 90)) / SR; d[i] = Math.sin(ph * 6.28318) * Math.exp(-t * 11); } }); },
    function () { B.pop = sweep(0.11, 300, 620, -9, 0, 1, 0.045); },
    function () { B.beep = make(0.12, function (d, n) { for (var i = 0; i < n; i++) { var t = i / SR; d[i] = Math.sin(t * 6.28318 * 1760) * Math.min(1, t * 300) * Math.min(1, (0.12 - t) * 60); } }); }
  ], made = 0;
  function build() { while (made < MAKE.length) MAKE[made++](); }
  function warm() { if (!AC || made >= MAKE.length) return; try { MAKE[made](); made++; } catch (e) { return; } setTimeout(warm, 24); }

  // ================================================================ 鳴らす
  function start() {
    if (!AC) return; if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(function () {}); return; }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { ctx = null; return; } } build();
    var bus = function () { var g = ctx.createGain(), c = ctx.createDynamicsCompressor(), v = ctx.createGain(); c.threshold.value = -9; c.knee.value = 6; c.ratio.value = 12; c.attack.value = 0.002; c.release.value = 0.12; g.connect(c); c.connect(v); v.connect(ctx.destination); return [g, v]; }; var s = bus(), b = bus(); seIn = s[0]; seVol = s[1]; bgIn = b[0]; bgVol = b[1]; volume(vol.bgm, vol.se);
    try { var o = ctx.createBufferSource(); o.buffer = ctx.createBuffer(1, 1, SR); o.connect(ctx.destination); o.start(0); } catch (e) {} if (ctx.state !== 'running') ctx.resume().catch(function () {});
  }
  function volume(b, s) { vol.bgm = b; vol.se = s; if (!ctx) return; var t = ctx.currentTime; bgVol.gain.setTargetAtTime(b * b * BGK, t, 0.02); seVol.gain.setTargetAtTime(s * s * SEK, t, 0.02); }
  /** 名前・大きさ・高さ（倍）・何秒あと・左右　gap：この秒数の間は、同じ音を重ねない */
  function play(n, g, rate, delay, pan, gap, bus) {
    if (!ctx || ctx.state !== 'running' || (!bus && vol.se <= 0)) return; var b = B[n], t = ctx.currentTime + (delay || 0); if (!b) return; if (gap) { if (t - (last[n] || -9) < gap) return; last[n] = t; } if (Array.isArray(b)) b = b[Math.floor(Math.random() * b.length)]; return raw(b, t, g, rate, pan, bus);
  }
  function raw(b, t, g, rate, pan, bus, len) { var s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; a.gain.value = g; s.connect(a); if (len) { a.gain.setValueAtTime(g, t); a.gain.setValueAtTime(g, t + len * 0.8); a.gain.linearRampToValueAtTime(0.0001, t + len); } var o = a; if (pan && ctx.createStereoPanner) { o = ctx.createStereoPanner(); o.pan.value = clamp(pan, -0.8, 0.8); a.connect(o); } o.connect(bus || seIn); s.start(t); if (len) s.stop(t + len + 0.02); return s; }
  /** その高さ（MIDI の番号）に、いちばん近い元の音を選んで、のばしちぢめする */
  function note(name, base, m, t, g, pan, bus, len) { var hz = 440 * Math.pow(2, (m - 69) / 12), bi = 0, bd = 9; base.forEach(function (f, i) { var d = Math.abs(Math.log(hz / f)); if (d < bd) { bd = d; bi = i; } }); raw(B[name][bi], t, g, hz / (B[name].hz || base)[bi], pan, bus, len); }
    function run(ns, gap, g, name) { if (!ctx || ctx.state !== 'running') return; var t = ctx.currentTime + 0.01; ns.forEach(function (m, i) { note(name || 'koto', name === 'fue' ? FUE : KOTO, m, t + i * gap, g, (i / ns.length - 0.5) * 0.6, seIn); }); }

  // できごと → 音。w：画面の半分の幅（左右にふる）
  var combo = 0, comboT = 0;
  function event(e, sim, w) {
    if (!ctx || ctx.state !== 'running') return; var p = e.x != null ? clamp((e.x - sim.x) / w * 0.6, -0.7, 0.7) : 0, now = ctx.currentTime; switch (e.k) {
      case 'kill': play('pachi', 0.2 + Math.random() * 0.08, 0.95 + Math.random() * 0.35, 0, p, 0.042); break;
      case 'pick': if (now - comboT > 0.5) combo = 0; comboT = now; combo = Math.min(combo + 1, 24); play('tick', e.z ? 0.5 : 0.17, 0.8 + combo * 0.035, 0, 0, 0.04); if (e.z) { play('bell', 0.22, 1.2); } break;
      case 'fall': play('tick', 0.24, 1.3 - Math.min(0.6, (e.g || 0) * 0.02) + Math.random() * 0.1, 0, p, 0.021); break; case 'topple': play('boom', 0.6); play('clap', 0.4, 0.8); break;
      case 'hurt': play('boom', 0.55, 1.7); play('crack', 0.24, 0.8); break; case 'guard': play('clap', 0.4, 1.5); play('bell', 0.2, 1.6); break; case 'heal': run([74, 77, 81], 0.06, 0.2); break;
      case 'level': play('clap', 0.34, 1); run([69, 74, 77, 81], 0.05, 0.3); break; case 'form': run([62, 67, 69, 74, 79, 81], 0.055, 0.34); play('gong', 0.24, 1, 0.1); break; case 'stand': play('pachi', 0.5, 0.85, 0.03); break; case 'matta': play('wind', 0.4, 0.7); play('pachi', 0.4, 0.7, 0.12); break;
      case 'use': play('pachi', 0.95, 0.72); play('taiko', 0.6, 1); break; case 'zone': play('horn', 0.34); break; case 'zoneout': play('horn', 0.2, 0.7); break; case 'enter': play('gong', 0.4); break;
      case 'nari': play('pachi', 0.9, 0.9, 0.62); play('gong', 0.5, 1.3, 0.62); run([62, 65, 67, 69, 72, 74, 77, 79, 81, 84], 0.045, 0.28); break; case 'big': play('boom', 0.6); play('horn', 0.26, 0.75, 0.05); break; case 'ready': play('taikoS', 0.34, 1.3); break; case 'charge': play('wind', 0.6, 0.7, 0, p); play('taiko', 0.4, 0.8); break; case 'dash': play('wind', 0.3, 1.2, 0, p, 0.06); break; case 'charge2': play('wind', 0.5, 0.8); play('taiko', 0.34, 1.2); break;
      case 'bigdown': play('boom', 0.8, 0.8); play('gong', 0.5, 0.9); run([74, 77, 81, 86], 0.07, 0.3); break; case 'snack': play('bell', 0.3, 0.9); break; case 'eat': [0, 0.16, 0.32].forEach(function (d) { play('pop', 0.4, 0.9 + d, d); }); break;
      case 'stamp': play('taikoS', e.big ? 0.42 : 0.24, 1.1 + Math.random() * 0.2, 0, p, 0.05); break; case 'bolt': play('crack', 0.34, 1.3, 0, p, 0.05); break; case 'bite': play('clap', 0.32, 0.7, 0, 0, 0.1); play('taikoS', 0.3, 0.8); break; case 'whale': play('horn', 0.14, 0.45, 0, p); break; case 'splash': play('water', 0.6, 0.9, 0, p); play('boom', 0.3, 1.2); break;
      case 'w': if (e.id === 'kyo') play('wind', 0.12, 1.6, 0, 0, 0.1); else if (e.id === 'gin') play('wind', 0.1, 2.1, 0, 0, 0.1); else if (e.id === 'kaku') { play('wind', 0.24, 1); play('clap', 0.12, 1.4); } else if (e.id === 'hi' || e.id === 'sha') play('wind', 0.2, 0.8); else if (e.id === 'zo') play('taikoS', 0.3, 0.7, 0, p); else if (e.id === 'ho') play('wind', 0.16, 1.3); break;
      case 'clack': play('pachi', 0.5, 0.9, 0, p); break; case 'boing': play('boing', 0.4, 1, 0, p); break; case 'kick': play('boing', 0.4, 0.6, 0, p); break; case 'stomp': play('boom', 0.36, 1.4, 0, p, 0.08); break; case 'land': play('tick', 0.14, 0.6, 0, p, 0.06); break;
      case 'tele': if (e.h === 'slam') play('wind', 0.14, 0.6, 0, p, 0.1); break; case 'hz': if (e.h === 'slam') { play('pachi', 1, 0.62, 0, p); play('taiko', 0.6, 0.9, 0, p); } else if (e.h === 'cross') { play('boom', 0.5, 1.3); play('wind', 0.5, 0.9); } else if (e.h === 'lance') play('wind', 0.4, 1.4, 0, p, 0.04); else if (e.h === 'paw') { play('meow', 0.3, 0.9 + Math.random() * 0.3); play('wind', 0.5, 0.6); } else if (e.h === 'burn') play('crack', 0.24, 0.7, 0, p, 0.06); break;
      case 'mate': play('boom', 1, 0.8); play('clap', 0.6, 0.7); play('gong', 0.4, 0.6); break; case 'escape': play('gong', 0.7, 1.5); play('boom', 0.7); run([62, 67, 69, 74, 79, 81, 86, 91], 0.05, 0.4); break; case 'taishi': run([69, 74, 81, 86], 0.08, 0.35); play('gong', 0.4, 1.2); break;
      case 'boss': play('horn', 0.4, 0.75); play('boom', 0.8, 0.7, 0.3); break; case 'pattern': play('taikoS', 0.3, 0.9); break; case 'win': play('boom', 1, 0.7); play('gong', 0.8, 0.8); run([62, 65, 69, 74, 77, 81, 86, 89, 93], 0.09, 0.4); break; case 'lose': run([74, 72, 69, 65, 62, 57, 50], 0.17, 0.4); play('gong', 0.4, 0.5, 0.9); break;
      case 'count': play('beep', 0.28, e.n <= 3 ? 1.33 : 1); break; case 'byoyomi': play('horn', 0.22, 1.1); break; case 'good': play('bell', 0.34, 1.4); play('pop', 0.3, 1.2); break; case 'tokin': play('clap', 0.14, 0.9, 0, p, 0.3); break; case 'enterb': break;
    }
  }
  function ui(n) { if (n === 'tap') play('tick', 0.45, 0.75); else if (n === 'set') { play('pachi', 0.9, 0.92); play('taikoS', 0.2, 1); } else if (n === 'no') play('tick', 0.4, 0.5); else if (n === 'open') play('wind', 0.2, 1.4); else if (n === 'rub') play('rub', 0.3, 0.9 + Math.random() * 0.4, 0, 0, 0.09); else if (n === 'shine') { play('bell', 0.4, 1.5); run([81, 86, 93], 0.05, 0.25); } else if (n === 'rank') { play('gong', 0.5, 1.1); run([62, 67, 69, 74, 79, 81, 86], 0.07, 0.35); } else if (n === 'tock') play('rim', 0.3, 0.9); }

  // ================================================================ 曲（自作。16小節。1小節＝4拍）
  // 笛の節：[16分の位置, 高さ, 長さ(16分)]
  var MEL = [[0, 69, 6], [6, 67, 2], [8, 65, 4], [12, 62, 4], [16, 65, 2], [18, 67, 2], [20, 69, 8], [32, 72, 4], [36, 69, 2], [38, 67, 2], [40, 65, 4], [44, 67, 4], [48, 67, 12], [64, 69, 6], [70, 72, 2], [72, 74, 4], [76, 69, 4], [80, 72, 2], [82, 69, 2], [84, 67, 4], [88, 65, 4], [92, 62, 4], [96, 65, 2], [98, 67, 2], [100, 65, 4], [104, 62, 4], [108, 60, 4], [112, 62, 14],
    [128, 74, 6], [134, 72, 2], [136, 70, 4], [140, 69, 4], [144, 70, 2], [146, 72, 2], [148, 74, 8], [160, 72, 6], [166, 74, 2], [168, 76, 4], [172, 72, 4], [176, 74, 14], [192, 67, 6], [198, 69, 2], [200, 70, 4], [204, 74, 4], [208, 72, 2], [210, 70, 2], [212, 69, 4], [216, 67, 8], [224, 69, 4], [228, 70, 2], [230, 69, 2], [232, 67, 4], [236, 64, 4], [240, 69, 8], [248, 73, 8]], MELAT = {}; MEL.forEach(function (m) { MELAT[m[0]] = m; });
  // 小節ごとの根の音と、箏の分散和音
  var ROOT = [50, 50, 53, 55, 50, 50, 48, 50, 46, 46, 48, 50, 43, 43, 45, 45], ARP = { 50: [62, 69, 74, 69, 65, 69, 74, 77], 53: [65, 69, 72, 77, 72, 69, 72, 69], 55: [62, 67, 70, 74, 70, 67, 70, 67], 48: [64, 67, 72, 67, 64, 67, 72, 76], 46: [62, 65, 70, 74, 70, 65, 70, 65], 43: [62, 67, 70, 74, 79, 74, 70, 67], 45: [61, 64, 69, 73, 69, 64, 69, 64] };
  function tick(s, t) {
    var L = music.level, st = s % 256, bar = Math.floor(st / 16), q = st % 16, r = ROOT[bar], m; if (music.tune === 'menu') { // 縁側のしずかな箏
      if (q % 4 === 0 && (st % 32 < 24)) note('koto', KOTO, ARP[r][(q / 2 + bar * 2) % 8], t, q === 0 ? 0.5 : 0.34, q % 8 ? 0.25 : -0.25, bgIn); if (q === 0 && bar % 2 === 0) note('koto', KOTO, r, t, 0.5, 0, bgIn); if (st === 0 || st === 136) { raw(B.rim, t, 0.5, 0.62, 0.3, bgIn); raw(B.water, t + 0.12, 0.06, 1.2, 0.3, bgIn); } if (st >= 128 && (m = MELAT[st])) note('fue', FUE, m[1], t, 0.1, 0.1, bgIn, m[2] * 0.125); return; }
    if (q % 2 === 0) note('koto', KOTO, ARP[r][q / 2], t, 0.2 + (q % 8 ? 0 : 0.07), q % 4 ? 0.3 : -0.3, bgIn);
    if (L >= 1) { if (q === 0) raw(B.taiko, t, 0.46, 1, 0, bgIn); if (q === 8) raw(B.taiko, t, 0.32, 1.12, 0, bgIn); if (q === 12 || (q === 14 && bar % 2)) raw(B.rim, t, 0.16, 1, 0.3, bgIn); }
    if (L >= 2) { if (q === 0 || q === 6 || q === 8 || q === 14) note('sham', SHAM, r - 0, t, q === 0 ? 0.36 : 0.24, -0.15, bgIn, 0.3); if (q === 4 || q === 10 || q === 12) raw(B.taikoS, t, 0.18, q === 10 ? 1.2 : 1, 0.2, bgIn); if ((m = MELAT[st])) note('fue', FUE, m[1], t, 0.16, 0.1, bgIn, m[2] * 0.125 * 0.96); }
    if (L >= 3) { if (q % 2 === 1 && (q + bar) % 3) raw(B.rim, t, 0.09, 1.3, 0.35, bgIn); if (q === 2 || q === 3 || q === 11) raw(B.taikoS, t, 0.15, 0.9, -0.3, bgIn); if ((m = MELAT[st]) && m[2] >= 4) note('koto', KOTO, m[1] + 12, t, 0.13, -0.2, bgIn); if (q === 4 || q === 12) raw(B.clap, t, 0.06, 1, 0, bgIn); }
  }
  function pump() { if (!ctx || !music.on) return; var now = ctx.currentTime; if (music.at < now - 0.3) music.at = now + 0.05; while (music.at < now + 0.16) { if (music.step % 16 === 0) music.level = music.want; if (vol.bgm > 0 && ctx.state === 'running') tick(music.step, music.at); music.step++; music.at += 0.125 / music.rate; } }
  var Snd = { start: start, volume: volume, play: play, ui: ui, event: event, run: run, ready: function () { return !!ctx && ctx.state === 'running'; },
    /** 曲をはじめる。tune：'menu'・'play' */
    music: function (tune) { if (!tune) { music.on = false; clearInterval(music.timer); return; } if (music.on && music.tune === tune) return; music.tune = tune; music.on = true; music.rate = tune === 'menu' ? 0.62 : 1; music.step = 0; music.level = music.want = tune === 'menu' ? 0 : 1; if (ctx) music.at = ctx.currentTime + 0.12; clearInterval(music.timer); music.timer = setInterval(pump, 40); }, level: function (v) { music.want = v; }, duck: function (v) { if (ctx) bgVol.gain.setTargetAtTime(vol.bgm * vol.bgm * BGK * v, ctx.currentTime, 0.08); },
    /** いまの拍の中の位置（0〜1）。止まっていれば -1 */
    beat: function () { if (!ctx || !music.on || music.tune === 'menu' || ctx.state !== 'running') return -1; var left = (music.at - ctx.currentTime) / 0.125, s = music.step - left; return ((s / 4) % 1 + 1) % 1; }, sleep: function () { if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {}); }, wake: function () { if (ctx && ctx.state !== 'running') ctx.resume().catch(function () {}); }, warm: warm, _: { build: function (c) { ctx = c; build(); return B; }, tick: tick, music: music, setBus: function (a, b) { bgIn = a; seIn = b; } } };
  root.Snd = Snd;
})(typeof self !== 'undefined' ? self : this);
