// host-gate.js — 「部屋を作ってよい人」の決まり（指示80・くまくんの決め 2026-12-24）
//
//   ・部屋を作る（ホストする）のは、ログインしている人だけ。合言葉はいらない（アカウントは、だれでも作れる・accounts.js）
//   ・部屋に入る人と、ひとりで遊ぶ人は、ログインなし（ここを通らない）
//   ・1人が同時に開ける部屋は、1本のゲームで5つまで。ぜんぶで200まで
//
// **部屋のあるゲームは、全部ここを通る。** 決まりを変える時は、このファイルだけを直す（手本は realtime.js の hostDoor）。
//
// 部屋のあるゲームを足す時：
//   const door = gate.game('<id>', {
//     rooms: () => 部屋の並び,  owner: (room) => 作った人の番号,
//     empty: (room) => だれもつながっていないか,  close: (room) => 部屋をとじる（中の人にも知らせる） });
//   const h = door.check(socket.request.session);     // 部屋を作る直前に1回
//   if (!h.ok) return { ok: false, why: h.why };       // 'login' ログインしていない／'stopped' 止めた人／'many' 1人で開きすぎ／'busy' ぜんぶでいっぱい
//   …部屋に h.userId を書いておく（owner が返す物）

'use strict';

const LIMITS = { mine: 5, all: 200 };

/** db は、止めたアカウントかを見るためだけに使う（無ければ見ない） */
function createHostGate(opts) {
  const o = opts || {}, L = Object.assign({}, LIMITS, o.limits || {}), games = new Map();
  let look = null;
  try { look = o.db ? o.db.prepare('SELECT stopped_at FROM users WHERE id = ?') : null; } catch (e) { look = null; }   // 列の無い、検査用の表
  const stopped = (id) => { try { const r = look && look.get(id); return !!(r && r.stopped_at); } catch (e) { return false; } };

  function check(g, session) {
    const userId = session && session.userId;
    if (!userId) return { ok: false, why: 'login' };
    if (stopped(userId)) return { ok: false, why: 'stopped' };
    let mine = Array.from(g.rooms()).filter((r) => g.owner(r) === userId);
    // 自分の、だれもいない部屋から片付ける（出てすぐ作り直す人を、断らないため）
    for (const r of mine.filter((x) => g.empty(x))) { if (mine.length < L.mine) break; g.close(r); mine = mine.filter((x) => x !== r); }
    if (mine.length >= L.mine) return { ok: false, why: 'many' };
    if (Array.from(g.rooms()).length >= L.all) return { ok: false, why: 'busy' };
    return { ok: true, userId };
  }

  return {
    limits: L,
    game(id, g) { games.set(id, g); return { check: (session) => check(g, session) }; },
    /** その人が開いている部屋の数（ゲームごと） */
    count(userId) { let n = 0; games.forEach((g) => { for (const r of g.rooms()) if (userId == null || g.owner(r) === userId) n++; }); return n; },
    /** その人の部屋を、全部のゲームでとじる（アカウントを止めた時） */
    closeAll(userId) { games.forEach((g) => { Array.from(g.rooms()).filter((r) => g.owner(r) === userId).forEach((r) => g.close(r)); }); }
  };
}

module.exports = { createHostGate, LIMITS };
