/* gfx.js — まだ詰んでない：絵を速く並べる係
 *
 * 1枚の大きな絵（アトラス）から切り出した絵を、何千枚でも並べる。WebGL が使えない端末では、ふつうの canvas で同じ物を出す。
 *   var g = Gfx(canvas);  g.atlas(一覧, 1マスの点の数);  g.begin(カメラ);  g.spr(番号, x, y, …);  g.end();
 * 長さの単位はマス。原点の決まりは Art と同じ（絵ごとに、描いた時の原点）。
 */
(function (root) {
  'use strict';
  function pow2(n) { var p = 1; while (p < n) p *= 2; return p; }

  /** 絵の一覧 [{ id, x, y, w, h, f }]（x,y,w,h＝描く範囲。マス）を、1枚に詰める */
  function pack(list, S, max) {
    var pad = 4, items = list.map(function (o, i) { return { o: o, i: i, w: Math.ceil(o.w * S * (o.q || 1)) + pad * 2, h: Math.ceil(o.h * S * (o.q || 1)) + pad * 2 }; }).sort(function (a, b) { return b.h - a.h || b.w - a.w; });
    var size = 512, ok = false, x, y, row; while (!ok && size <= max) { ok = true; x = 0; y = 0; row = 0; for (var i = 0; i < items.length; i++) { var t = items[i]; if (x + t.w > size) { x = 0; y += row; row = 0; } if (y + t.h > size || t.w > size) { ok = false; break; } t.x = x; t.y = y; x += t.w; row = Math.max(row, t.h); } if (!ok) size *= 2; }
    if (!ok) return null; var cv = document.createElement('canvas'); cv.width = size; cv.height = size; var c = cv.getContext('2d'), R = [];
    items.forEach(function (t) { var o = t.o, q = S * (o.q || 1); c.save(); c.beginPath(); c.rect(t.x + 1, t.y + 1, t.w - 2, t.h - 2); c.clip(); c.translate(t.x + pad - o.x * q, t.y + pad - o.y * q); c.scale(q, q); o.f(c); c.restore(); R[t.i] = { u0: (t.x + pad) / size, v0: (t.y + pad) / size, u1: (t.x + pad + o.w * q) / size, v1: (t.y + pad + o.h * q) / size, x: o.x, y: o.y, w: o.w, h: o.h, px: t.x + pad, py: t.y + pad, pw: o.w * q, ph: o.h * q }; });
    return { cv: cv, R: R, size: size };
  }

  function Gfx(canvas) {
    var gl = null; try { if (!/[?&]c2d/.test(location.search)) { var opt = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance' }; gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt); } } catch (e) { gl = null; }
    var g = gl ? glSide(canvas, gl) : flatSide(canvas); g.canvas = canvas; g.ids = {}; g.R = [];
    /** 絵の一覧をつくる。name → 番号 は g.ids */
    g.atlas = function (list, S) { var max = g.max || 4096, p = null; while (!(p = pack(list, S, Math.min(4096, max)))) S *= 0.85; g.R = p.R; g.ids = {}; list.forEach(function (o, i) { g.ids[o.id] = i; }); g.size = p.size; g.S = S; g.cv = p.cv; g.setAtlas(p.cv); return g.ids; };
    g.id = function (n) { var i = g.ids[n]; return i === undefined ? -1 : i; };
    /** まっすぐな線（白い点をのばす） */
    g.line = function (x0, y0, x1, y1, w, r, gg, b, a) { var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy); g.spr(g.white, (x0 + x1) / 2, (y0 + y1) / 2, l, w, Math.atan2(dy, dx), a, r, gg, b, 1); };
    g.rect = function (x, y, w, h, rot, r, gg, b, a) { g.spr(g.white, x, y, w, h, rot, a, r, gg, b, 1); };
    return g;
  }

  // ================================================================ WebGL
  function glSide(canvas, gl) {
    var MAXQ = 9000, buf = new ArrayBuffer(MAXQ * 4 * 20), F = new Float32Array(buf), U = new Uint32Array(buf), n = 0, prog, bprog, vb, ib, bb, loc = {}, bl = {}, tex = null, board = null, cam = null, g = { gl: true, lost: false, draws: 0 }, lastCv = null, lastBoard = null;
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; }
    function mk(v, f) { var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); return p; }
    function setup() {
      prog = mk('attribute vec2 p;attribute vec2 t;attribute vec4 c;attribute vec4 m;uniform vec4 v;varying vec2 vt;varying vec4 vc;varying vec4 vm;void main(){vt=t;vc=c;vm=m;gl_Position=vec4(p.x*v.x+v.z,p.y*v.y+v.w,0.,1.);}',
        'precision mediump float;uniform sampler2D s;varying vec2 vt;varying vec4 vc;varying vec4 vm;void main(){vec4 q=texture2D(s,vt);q.rgb=mix(q.rgb,vm.rgb*q.a,vm.a);gl_FragColor=q*vc.a;}');
      bprog = mk('attribute vec2 p;uniform vec4 w;varying vec2 vt;void main(){vt=w.xy+p*w.zw;gl_Position=vec4(p.x,-p.y,0.,1.);}', 'precision highp float;uniform sampler2D s;uniform vec4 k;varying vec2 vt;void main(){vec4 q=texture2D(s,vt);gl_FragColor=vec4(mix(q.rgb,k.rgb,k.a),1.);}');
      ['p', 't', 'c', 'm'].forEach(function (k) { loc[k] = gl.getAttribLocation(prog, k); }); loc.v = gl.getUniformLocation(prog, 'v'); bl.p = gl.getAttribLocation(bprog, 'p'); bl.w = gl.getUniformLocation(bprog, 'w'); bl.k = gl.getUniformLocation(bprog, 'k');
      vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); var I = new Uint16Array(MAXQ * 6), i; for (i = 0; i < MAXQ; i++) { I[i * 6] = i * 4; I[i * 6 + 1] = i * 4 + 1; I[i * 6 + 2] = i * 4 + 2; I[i * 6 + 3] = i * 4; I[i * 6 + 4] = i * 4 + 2; I[i * 6 + 5] = i * 4 + 3; } ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
      bb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    function upload(cv, rep) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); var W = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); return t; }
    setup(); g.max = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
    g.setAtlas = function (cv) { lastCv = cv; if (tex) gl.deleteTexture(tex); tex = upload(cv, false); g.white = g.id('white'); };
    g.setBoard = function (cv, period) { lastBoard = [cv, period]; if (board) gl.deleteTexture(board); board = upload(cv, true); g.period = period; };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); g.lost = true; });
    canvas.addEventListener('webglcontextrestored', function () { try { tex = board = null; setup(); if (lastCv) g.setAtlas(lastCv); if (lastBoard) g.setBoard(lastBoard[0], lastBoard[1]); g.lost = false; } catch (e) {} });
    /** cam：{ x, y（画面のまん中）, s（1マスの点の数）, w, h（点）, tint:[r,g,b,a] } */
    g.begin = function (c) {
      cam = c; n = 0; g.draws = 0; gl.viewport(0, 0, c.w, c.h); var hw = c.w / 2 / c.s, hh = c.h / 2 / c.s, P = g.period, k = c.tint || [0, 0, 0, 0]; gl.disable(gl.BLEND); gl.useProgram(bprog); gl.bindTexture(gl.TEXTURE_2D, board); gl.bindBuffer(gl.ARRAY_BUFFER, bb); for (var i = 0; i < 4; i++) if (i !== bl.p) gl.disableVertexAttribArray(i); gl.enableVertexAttribArray(bl.p); gl.vertexAttribPointer(bl.p, 2, gl.FLOAT, false, 0, 0); var bx = c.x / P, by = c.y / P; gl.uniform4f(bl.w, bx - Math.floor(bx), by - Math.floor(by), hw / P, hh / P); gl.uniform4f(bl.k, k[0], k[1], k[2], k[3]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND); gl.useProgram(prog); gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); ['p', 't', 'c', 'm'].forEach(function (q) { gl.enableVertexAttribArray(loc[q]); }); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(loc.t, 2, gl.UNSIGNED_SHORT, true, 20, 8); gl.vertexAttribPointer(loc.c, 4, gl.UNSIGNED_BYTE, true, 20, 12); gl.vertexAttribPointer(loc.m, 4, gl.UNSIGNED_BYTE, true, 20, 16); gl.uniform4f(loc.v, 1 / hw, -1 / hh, -c.x / hw, c.y / hh);
    };
    function flush() { if (!n) return; gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(buf, 0, n * 80)); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); g.draws++; n = 0; }
    g.end = flush;
    /** 番号・場所・大きさ（横, たて）・回す・うすさ・まぜる色（0〜1）と、まぜる強さ */
    g.spr = function (id, x, y, sx, sy, rot, al, r, gg, b, k) {
      var q = g.R[id]; if (!q || al <= 0) return; if (n >= MAXQ) flush(); var o = n * 20, x0 = q.x * sx, y0 = q.y * sy, x1 = (q.x + q.w) * sx, y1 = (q.y + q.h) * sy, u0 = q.u0 * 65535, v0 = q.v0 * 65535, u1 = q.u1 * 65535, v1 = q.v1 * 65535, C = ((al > 1 ? 255 : al * 255) << 24) >>> 0, M = k ? (((k * 255) << 24) | ((b * 255) << 16) | ((gg * 255) << 8) | (r * 255)) >>> 0 : 0, tl = (v0 << 16 | u0) >>> 0, tr = (v0 << 16 | u1) >>> 0, br = (v1 << 16 | u1) >>> 0, blc = (v1 << 16 | u0) >>> 0;
      if (rot) { var c = Math.cos(rot), s = Math.sin(rot); F[o] = x + x0 * c - y0 * s; F[o + 1] = y + x0 * s + y0 * c; F[o + 5] = x + x1 * c - y0 * s; F[o + 6] = y + x1 * s + y0 * c; F[o + 10] = x + x1 * c - y1 * s; F[o + 11] = y + x1 * s + y1 * c; F[o + 15] = x + x0 * c - y1 * s; F[o + 16] = y + x0 * s + y1 * c; }
      else { F[o] = x + x0; F[o + 1] = y + y0; F[o + 5] = x + x1; F[o + 6] = y + y0; F[o + 10] = x + x1; F[o + 11] = y + y1; F[o + 15] = x + x0; F[o + 16] = y + y1; }
      U[o + 2] = tl; U[o + 3] = C; U[o + 4] = M; U[o + 7] = tr; U[o + 8] = C; U[o + 9] = M; U[o + 12] = br; U[o + 13] = C; U[o + 14] = M; U[o + 17] = blc; U[o + 18] = C; U[o + 19] = M; n++;
    };
    return g;
  }

  // ================================================================ ふつうの canvas（WebGL が無い端末）
  function flatSide(canvas) {
    var c = canvas.getContext('2d'), g = { gl: false, draws: 0, max: 4096 }, pat = null, bcv = null, cam = null, at = null; g.setAtlas = function (cv) { at = cv; g.white = g.id('white'); }; g.setBoard = function (cv, period) { bcv = cv; pat = c.createPattern(cv, 'repeat'); g.period = period; };
    g.begin = function (k) { cam = k; g.draws = 0; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; var z = k.s * g.period / bcv.width; c.setTransform(z, 0, 0, z, k.w / 2 - k.x * k.s, k.h / 2 - k.y * k.s); c.fillStyle = pat; c.fillRect((k.x - k.w / 2 / k.s) * k.s / z, (k.y - k.h / 2 / k.s) * k.s / z, k.w / z + 2, k.h / z + 2); if (k.tint && k.tint[3]) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(' + k.tint.slice(0, 3).map(function (v) { return Math.round(v * 255); }).join() + ',' + k.tint[3] + ')'; c.fillRect(0, 0, k.w, k.h); } };
    g.end = function () { c.globalAlpha = 1; };
    g.spr = function (id, x, y, sx, sy, rot, al, r, gg, b, k) { var q = g.R[id]; if (!q || al <= 0) return; g.draws++; var s = cam.s, co = rot ? Math.cos(rot) : 1, si = rot ? Math.sin(rot) : 0; c.setTransform(co * sx * s, si * sx * s, -si * sy * s, co * sy * s, (x - cam.x) * s + cam.w / 2, (y - cam.y) * s + cam.h / 2); c.globalAlpha = al > 1 ? 1 : al; if (id === g.white) { c.fillStyle = 'rgb(' + (r * 255 | 0) + ',' + (gg * 255 | 0) + ',' + (b * 255 | 0) + ')'; c.fillRect(q.x, q.y, q.w, q.h); return; } c.drawImage(at, q.px, q.py, q.pw, q.ph, q.x, q.y, q.w, q.h); };
    return g;
  }
  root.Gfx = Gfx; root.Gfx.pow2 = pow2;
})(typeof self !== 'undefined' ? self : this);
