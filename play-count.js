// play-count.js — 箱のゲームが、どれだけ遊ばれたかを数える（v3.1 段階1）
//
// くまくんの決め（2027-01-01）：「人が触って面白いと確信があるゲーム」を3月までに1本。友だちと、友だちの友だちに触ってもらうが、
// 感想が返ってくるとは限らない。だから、ゲームが自分で数える。**だれかは、分からない形で。**
//
//   POST /box/api/count/<id> { l: [[何を, 前からの人か, 何日前の分か, 値], …] } … 数を足すだけ。返事は中身なし（204）
//
// 置く物は、日ごと・ゲームごとの合計だけ。**名前・番号・IP・打った文字は、送らない・置かない**（端末の見分けもしない。cookie も出さない）。
// 「初めての人が、その日に2回目も遊んだか」「別の日にも遊んだか」は、端末が自分で覚えていて、1台につき1回だけ知らせてくる（public/js/box-count.js）。
//
//   何を（KINDS）
//     open  開いた　　new  初めて開いた　　share  共有した・結果を写した
//     start 1回始めた（値＝その日の何回目か 1・2・3〜）　　end  1回終わった（値＝どこまで進んだか 0〜9。10＝ほか）
//     first 初めて遊び始めた　again その日のうちに、2回目も始めた　back 別の日に、また始めた　ask 「どうだった？」を見せた　feel 押した（3 おもしろい・2 ふつう・1 つまらない）
//       … この5つは、**その人が初めて遊んだ日**の所に足す（「1/20 に初めて遊んだ10人のうち、何人がまた来たか」を見るため）
//   前からの人（old）… 数え始める前から、記録を持っていた端末。初めての人とまぜない
//
// 見る所は /kanri（kanri-routes.js）。くまくん本人の分は数えない（server.js の skip と、/kanri の「この端末は数えない」）。
'use strict';

const fs = require('fs');
const path = require('path');

const DAY = 24 * 3600 * 1000, JST = 9 * 3600 * 1000;
/** 何を → 値の上限（下限は0） */
const KINDS = { open: 0, new: 0, share: 0, start: 3, end: 10, first: 0, again: 0, back: 0, ask: 0, feel: 3 };
const LIMITS = { list: 40, ago: 31, windowMs: 10 * 60 * 1000, hits: 3000 };   // 1回に送れる数・さかのぼれる日・1つの IP から10分に何件まで（学校は全員が同じ IP なので、ゆるめ）
/** 「面白いと確信がある」の線（くまくんの決め 2027-01-01 23:25・claude/39 の4） */
const LINE = { people: 10, again: 0.5, back: 0.3 };
/** どこまで進んだか（end の値 0〜10）の読み方 */
const ENDS = {
  kamikiri: (v) => (v === 10 ? 'ほかのモード' : v === 9 ? '10枚目から先' : (v + 1) + '枚目'),
  ketachigai: (v) => (v >= 9 ? '69桁から先' : v === 0 ? '0〜7桁' : v * 8 + '〜' + Math.min(68, v * 8 + 7) + '桁'),
  tsundenai: (v) => (v === 10 ? 'ほかのモード' : v === 9 ? '勝った' : Math.round(v * 100 / 9) + '〜' + Math.round((v + 1) * 100 / 9) + '%')
};

const dayOf = (ms, ago) => new Date(ms + JST - (ago || 0) * DAY).toISOString().slice(0, 10);
/** 画面の <title>。頭の方だけ読む */
function title(f) {
  let d; try { d = fs.openSync(f, 'r'); const b = Buffer.alloc(2048), n = fs.readSync(d, b, 0, 2048, 0); return (/<title>([^<]{1,40})<\/title>/.exec(b.toString('utf8', 0, n)) || [])[1] || ''; } catch (e) { return ''; } finally { if (d !== undefined) fs.closeSync(d); }
}
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

function createPlayCount(db, opts) {
  const o = opts || {}, now = o.now || (() => Date.now()), root = o.root || path.join(__dirname, 'public');
  db.exec(`CREATE TABLE IF NOT EXISTS play_counts (
    day TEXT NOT NULL, game TEXT NOT NULL, kind TEXT NOT NULL, old INTEGER NOT NULL, v INTEGER NOT NULL, n INTEGER NOT NULL,
    PRIMARY KEY (day, game, kind, old, v)
  )`);
  const up = db.prepare('INSERT INTO play_counts (day, game, kind, old, v, n) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT(day, game, kind, old, v) DO UPDATE SET n = n + 1');
  const sum = db.prepare('SELECT game, kind, old, v, SUM(n) AS n FROM play_counts WHERE day >= ? AND day <= ? GROUP BY game, kind, old, v');
  const since = db.prepare('SELECT MIN(day) AS d FROM play_counts'), ids = db.prepare('SELECT DISTINCT game FROM play_counts ORDER BY game');
  const seen = new Set();
  /** 箱にあるゲームか。表ではなくフォルダを見る（ゲームを足しただけの更新では、サーバーが動き直さないため） */
  function has(id) {
    if (seen.has(id)) return true;
    if (!/^[a-z][a-z0-9]{1,15}$/.test(id) || !fs.existsSync(path.join(root, id, 'index.html'))) return false;
    seen.add(id); return true;
  }
  const put = db.transaction((game, L, t) => { L.forEach((e) => up.run(dayOf(t, e[2]), game, e[0], e[1], e[3])); });
  return {
    has,
    /** 足せた数を返す。形のちがう物は、だまって捨てる */
    add(game, list) {
      if (!Array.isArray(list)) return 0;
      const L = list.slice(0, LIMITS.list).filter((e) => Array.isArray(e) && Object.prototype.hasOwnProperty.call(KINDS, e[0]) && isInt(e[1], 0, 1) && isInt(e[2], 0, LIMITS.ago) && isInt(e[3], 0, KINDS[e[0]]));
      if (L.length) put(game, L, now());
      return L.length;
    },
    /** from〜to（日本の日付）の合計。{ kamikiri: { first: [初めての人, 前からの人], …, end: [0〜10], feel: [0,つまらない,ふつう,おもしろい] } } */
    read(from, to) {
      const out = {};
      sum.all(from, to).forEach((r) => {
        const g = out[r.game] || (out[r.game] = { end: Array(11).fill(0), feel: [0, 0, 0, 0] });
        if (r.kind === 'end') { if (!r.old) g.end[r.v] += r.n; } else if (r.kind === 'feel') g.feel[r.v] += r.n;
        const k = g[r.kind + 'N'] || (g[r.kind + 'N'] = [0, 0]); k[r.old] += r.n;
      });
      return out;
    },
    /** 数えたことのあるゲーム。名前は、そのゲームの画面の <title>（public/js/box-games.js は読まない：あの表だけの更新では、サーバーが動き直さないため） */
    games: () => ids.all().map((r) => ({ id: r.game, name: title(path.join(root, r.game, 'index.html')) || r.game })),
    since: () => since.get().d, today: () => dayOf(now(), 0), ago: (n) => dayOf(now(), n)
  };
}

// ---------------------------------------------------------------- /kanri に出す所
const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '−');
function gameHtml(g, d) {
  const N = (k) => (d && d[k + 'N']) || [0, 0], first = N('first'), again = N('again')[0], back = N('back'), n = first[0], all = (k) => N(k)[0] + N(k)[1], idle = all('start') > 0 && !all('end');      // idle … 終わりの無いゲーム（放置・育成）。「その日の2回目」は見ない
  const enough = n >= LINE.people, mark = (v, line) => (!enough ? '' : v / n >= line ? '<em class="ok">とどいた</em>' : '<em>まだ</em>');
  const ends = ENDS[g.id], top = d ? Math.max(1, ...d.end) : 1, feel = d ? d.feel : [0, 0, 0, 0];
  const rows = ends && d ? d.end.map((v, i) => (v ? '<li><span>' + ends(i) + '</span><i style="width:' + Math.round(v / top * 46) + '%"></i>' + v + '</li>' : '')).join('') : '';
  return '<section class="pc"><h3>' + g.name.replace(/[&<>"]/g, '') + '</h3>' +
    '<p>初めて遊んだ人 <b>' + n + '人</b>' + (enough ? '' : '<small>（' + LINE.people + '人から、下の線で見る）</small>') + '</p><ul>' +
    (idle ? '' : '<li>その日に2回目も遊んだ <b>' + again + '人（' + pct(again, n) + '）</b><small>線は' + LINE.again * 100 + '%</small>' + mark(again, LINE.again) + '</li>') +
    '<li>別の日にも遊んだ <b>' + back[0] + '人（' + pct(back[0], n) + '）</b><small>線は' + LINE.back * 100 + '%</small>' + mark(back[0], LINE.back) + '</li>' +
    '<li>「どうだった？」　おもしろい <b>' + feel[3] + '</b>・ふつう <b>' + feel[2] + '</b>・つまらない <b>' + feel[1] + '</b><small>（聞いた人 ' + all('ask') + '）</small></li>' +
    '<li>開いた ' + all('open') + '回・始めた ' + all('start') + '回' + (idle ? '' : '・終わりまで行った ' + all('end') + '回') + '・共有した ' + all('share') + '回</li>' +
    '<li>前からの人　遊んだ ' + first[1] + '人・別の日にも遊んだ ' + back[1] + '人</li></ul>' +
    (rows ? '<h4>初めての人が、どこで終わったか</h4><ol>' + rows + '</ol>' : '') + '</section>';
}
const CSS = '<style>.pc{padding:12px 0;border-top:1px solid #E5E5E5}.pc h3{font-size:17px;margin:0 0 4px}.pc ul,.pc ol{list-style:none;margin:6px 0 0;padding:0}.pc li{font-size:15px;line-height:1.7}' +
  '.pc small{font-size:13px;color:#555;margin:0 6px}.pc em{font-style:normal;font-weight:700;font-size:13px;padding:2px 8px;border-radius:6px;background:#E5E5E5}.pc em.ok{background:#1A1A1A;color:#fff}' +
  '.pc h4{font-size:15px;margin:12px 0 0}.pc ol li{display:flex;align-items:center;gap:8px}.pc ol span{width:7em;flex:none}.pc ol i{height:12px;background:#1A1A1A;border-radius:3px}</style>';
/** from：この日から（日本の日付。形がちがえば、30日前から） */
function playHtml(store, from) {
  const to = store.today(), ok = /^\d{4}-\d{2}-\d{2}$/.test(from || '') && from <= to, a = ok ? from : store.ago(29), d = store.read(a, to), s = store.since();
  return CSS + '<div class="box" id="plays"><h2>遊ばれた数</h2><form class="flt" method="get" action="/kanri#plays"><input type="date" name="from" value="' + a + '" max="' + to + '" aria-label="この日から"><button>この日から見る</button></form>' +
    '<p>' + (s ? s.replace(/^\d+-0?(\d+)-0?(\d+)$/, '$1月$2日') + 'から数えている。' : 'まだ、1回も数えていない。') + '名前は取っていない。「2回目」と「別の日」は、その人が初めて遊んだ日の所に入る。</p>' +
    store.games().map((g) => gameHtml(g, d[g.id])).join('') +
    '<button id="cntOff" type="button">この端末は数えない</button><p>くまくんのアカウントで入っている時は、もともと数えない。</p></div>' +
    '<script>(function(){var b=document.getElementById("cntOff"),K="box.count.off";function on(){try{return localStorage.getItem(K)==="1"}catch(e){return false}}function w(){b.textContent=on()?"この端末も数える（いまは数えていない）":"この端末は数えない"}b.addEventListener("click",function(){try{if(on())localStorage.removeItem(K);else localStorage.setItem(K,"1")}catch(e){}w()});w()})();</script>';
}

function mountPlayCount(app, opts) {
  const o = opts || {}, store = o.store || createPlayCount(o.db, o), now = o.now || (() => Date.now()), hits = new Map();
  const timer = setInterval(() => hits.clear(), 6 * 3600 * 1000); if (timer.unref) timer.unref();
  app.post('/box/api/count/:game', (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!store.has(req.params.game)) return res.status(404).end();
    // 遊びを止めないように、ここで何が起きても、画面には「終わった」とだけ返す
    try {
      const k = req.ip || '', t = now(), L = req.body && req.body.l; let h = hits.get(k);
      if (!h || t - h.t > LIMITS.windowMs) hits.set(k, h = { t, n: 0 });
      h.n += Array.isArray(L) ? Math.max(1, L.length) : 1;
      if (h.n > LIMITS.hits) return res.status(429).end();
      if (!(o.skip && o.skip(req))) store.add(req.params.game, L);
    } catch (e) { console.error('[count] 数える所で例外:', e.message); }
    return res.status(204).end();
  });
  return store;
}

module.exports = { mountPlayCount, createPlayCount, playHtml, KINDS, LIMITS, LINE, ENDS };
