const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'data', 'aresoredorekore.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
  -- 第46弾：この表は使っていない。お題は public/index.html の QUIZ_BANK（50件）だけ。
  -- 全環境で0件のまま一度も使われなかったが、消すのは取り返しがつかないので空のまま置く。
  CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    name TEXT NOT NULL,
    yomi TEXT,
    ng_words TEXT,
    category TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    player_names TEXT NOT NULL,
    rounds TEXT DEFAULT '[]',
    final_scores TEXT,
    started_at TEXT DEFAULT (datetime('now')),
    ended_at TEXT
  );
  -- 第26弾-4：称号（アイコン・二つ名）。
  -- 一度手に入れたものは永久に残るので、対戦記録とは別に持つ
  -- （記録を消してもパーツは失われない）。
  -- stats は獲得条件の判定に使う積み上げ、unlocked は獲得済みID、
  -- equipped はいま名乗っている組み合わせ。中身の意味は titles.js が決める。
  CREATE TABLE IF NOT EXISTS user_titles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    stats TEXT NOT NULL DEFAULT '{}',
    unlocked TEXT NOT NULL DEFAULT '[]',
    equipped TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT DEFAULT (datetime('now'))
  );
  -- 第32弾-E 第1部：プレイヤー2人の組み合わせごとの「一緒に遊んだ回数」。
  -- グループ単位だと新しい人が1人加わるだけで記録が途切れるので、2人組で持つ。
  -- 名前は a < b に並べて1行にする（(あき,びび) と (びび,あき) を別に数えない）。
  -- 記録の持ち主は、対戦履歴と同じく「記録を残したアカウント」。
  CREATE TABLE IF NOT EXISTS pairs (
    user_id INTEGER NOT NULL REFERENCES users(id),
    a TEXT NOT NULL,
    b TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    first_at TEXT DEFAULT (datetime('now')),
    last_at TEXT,
    PRIMARY KEY (user_id, a, b)
  );
`);

/**
 * 第48弾 48-8：**ログインする名前と、みんなに見せる名前を分ける。**
 *
 * それまで `username` の1本だけで、名前を変えると**ログインIDごと変わって**いた
 * （`/api/auth/name` が `UPDATE users SET username`）。
 * 遊ぶ人からは「表示される名前を変えただけ」にしか見えないのに、
 * 次から前の名前ではログインできなくなる。
 *
 * `username` は**ログインID**（一意・変えない）、`display_name` は**見せる名前**
 * （重ねてよい・いつでも変えられる）。
 *
 * ── 移行 ──────────────────────────────────
 * このアプリで表を変えるのは初めてなので、作法をここに置く：
 *   1. `PRAGMA table_info` で、いまの列を見る
 *   2. 無い時だけ `ALTER TABLE ... ADD COLUMN`
 *   3. 既存の行を埋める（ここでは表示名＝ログインID）
 * `CREATE TABLE IF NOT EXISTS` は**すでにある表には何もしない**ので、
 * 上の定義に1行足すだけでは、動いているDBには永久に増えない。
 */
function 列がある(表, 列) {
  return db.prepare('PRAGMA table_info(' + 表 + ')').all().some((c) => c.name === 列);
}
if (!列がある('users', 'display_name')) {
  db.exec('ALTER TABLE users ADD COLUMN display_name TEXT');
  // 既存の人は「表示名＝いまの名前」から始める（見た目は1文字も変わらない）
  db.exec('UPDATE users SET display_name = username WHERE display_name IS NULL');
}
// 途中で足した行にも効くよう、起動のたびに空を埋める（入れ忘れの保険）
db.exec("UPDATE users SET display_name = username WHERE display_name IS NULL OR display_name = ''");
// 指示80：止めたアカウント（荒らした人）。止めた時刻が入っている間は、ログインできない・部屋を作れない（accounts.js・host-gate.js）
if (!列がある('users', 'stopped_at')) db.exec('ALTER TABLE users ADD COLUMN stopped_at TEXT');

// 指示80：2人組は「人数×人数」で増える。1000人の名前を1回送られると、サーバーが9秒止まった（手元で測った）。
// だれでもアカウントを作れるので、ここで止める（部屋は20人まで、1台で遊ぶ時は index.html の PLAYER_HARD_CAP の30人まで）
const 組の人数 = 30;
// 第32弾-E 第1部：1ゲーム遊ぶごとに、その場の全部の2人組へ+1する。
// 5人なら10組。新しい人が加わっても、既存の組の記録は減らない。
const pairUpsert = db.prepare(
  "INSERT INTO pairs (user_id, a, b, count, last_at) VALUES (?, ?, ?, 1, datetime('now')) " +
  "ON CONFLICT(user_id, a, b) DO UPDATE SET count = count + 1, last_at = datetime('now')"
);
const countPairsTx = db.transaction((userId, uniq) => {
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      const pair = [uniq[i], uniq[j]].sort();
      pairUpsert.run(userId, pair[0], pair[1]);
    }
  }
});
db.countPairs = function countPairs(userId, names) {
  if (!userId) return;
  const uniq = Array.from(new Set(
    (names || []).map((n) => String(n == null ? '' : n).trim()).filter(Boolean)
  ));
  if (uniq.length < 2) return;
  countPairsTx(userId, uniq.slice(0, 組の人数));
};

/**
 * いまのメンバーの中の組み合わせについて、控えめな一言のもとになる情報を返す。
 *   top   … 一番長い付き合いの2人（2回以上一緒に遊んでいる時だけ）
 *   fresh … 今日はじめて一緒に遊んだ2人組（第2部の「静かに祝う」用）
 * 一覧をそのまま返さないのは、回数の少ない人が疎外感を持つ表示を作らせないため。
 */
db.pairInfo = function pairInfo(userId, names) {
  if (!userId) return { top: null, fresh: [] };
  const uniq = Array.from(new Set(
    (names || []).map((n) => String(n == null ? '' : n).trim()).filter(Boolean)
  ));
  if (uniq.length < 2) return { top: null, fresh: [] };
  if (uniq.length > 組の人数) uniq.length = 組の人数;
  const rows = db.prepare('SELECT a, b, count, first_at FROM pairs WHERE user_id = ?').all(userId);
  const here = {};
  uniq.forEach((n) => { here[n] = true; });
  const mine = rows.filter((r) => here[r.a] && here[r.b]);
  const isFreshToday = (r) =>
    db.prepare("SELECT date(?, 'localtime') = date('now', 'localtime') AS today").get(r.first_at).today;
  const freshRows = mine.filter(isFreshToday);
  // 第35弾B：今日はじめての組は「一番長い付き合い」としては出さない。
  // 初めての日に何回も遊ぶと、同じ2人に「初めての組み合わせ✨」と
  // 「いちばん長い付き合い（n回）🤝」が同時に表示されて矛盾していた（実機で発生）。
  // 初めての日の相手は「初めて」として祝い、付き合いの長さは前の日から続く組にだけ言う
  let top = null;
  mine.forEach((r) => {
    if (r.count >= 2 && !isFreshToday(r) && (!top || r.count > top.count)) top = r;
  });
  const fresh = freshRows.map((r) => ({ a: r.a, b: r.b }));
  return {
    top: top ? { a: top.a, b: top.b, count: top.count } : null,
    fresh
  };
};

module.exports = db;
