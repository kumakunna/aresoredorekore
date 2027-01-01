// server.js — 「あれそれどれこれ」バックエンド本体
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');
const { SqliteSessionStore } = require('./session-store');
const { createAccounts } = require('./accounts');
const aiQuota = require('./ai-quota').shared;

const app = express();
const PORT = process.env.PORT || 3001;
// セッション署名鍵。公開リポジトリに固定値を置くとcookieを偽造されるため、
// .env に無い場合は起動ごとにランダム生成する（=推測不能。ただし再起動でログアウトされる）。
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('[server] SESSION_SECRET が .env にありません。起動ごとに再生成するため、再起動でログイン状態が切れます。');
}

app.set('trust proxy', 1); // Nginxの後ろで動かす前提。X-Forwarded-Protoを見てsecure cookieを正しく判定する

app.use(cors({ origin: true, credentials: true }));
// 指示68-0b B19：JS・CSS・JSON・SVG も縮めて送る（本番の nginx は既定で HTML しか縮めない。遅い端末と遅い通信で、
// はじめての人が入口を押せるまで 13.8 秒かかっていた）。**部品が読めなくてもサーバーは起動する**——
// deploy.sh は npm install に失敗すると再起動しないが、別の理由で再起動した時に、縮めないだけで動き続けるように
let compression = null;
try { compression = require('compression'); } catch (e) { console.warn('[server] compression が読めません。縮めずに送ります：' + e.message); }
if (compression) app.use(compression());
// 指示70：文化祭の「配置づくり」（/haichi?key=…）。合い言葉は .env の HAICHI_KEY だけ。
// express.json（100KB まで）より前につなぐ——案は 300KB まで置けるので、後ろだと道に届く前に断られる
require('./haichi-routes').mountHaichi(app, { db });
app.use(express.json());
// 第19弾：socket.io にも同じセッションを通すため、ミドルウェアを変数に取り出しておく。
// これで socket.request.session.userId と req.session.userId が同じものになる。
/**
 * 第52弾 52-2：**ログインの記憶を、プロセスの外に置く。**
 *
 * `store` を渡さないと既定の MemoryStore になり、**再起動で全部消える**。
 * `tools/deploy.sh` は更新のたび `pm2 restart` するので、
 * push するたびに全員のセッションが消えていた——cookie の署名は
 * `SESSION_SECRET` で有効なままなので、**ブラウザは cookie を送り続け、
 * サーバーだけが「知らない」と答える**。
 * 遊ぶ人には「ログインしているのに『要ログイン』と出る」としか見えない
 *（本人の実機報告。名前変更の画面で出た）
 */
const sessionStore = new SqliteSessionStore({ db });
const sessionMiddleware = session({
  secret: SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // Nginx側でHTTPS終端している前提
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 30 // 30日
  }
});
app.use(sessionMiddleware);

// -------------------- 認証まわり --------------------

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: '要ログイン' });
  next();
}

// 指示80：アカウントの決まり（だれでも作れる・上限・止める）は accounts.js。ここは受け渡しだけ
const envNames = (k) => String(process.env[k] || '').split(',').map((x) => x.trim()).filter(Boolean);
const accounts = createAccounts({ db, forget: (id) => sessionStore.forget(id),
  reserved: () => envNames('FES_OWNER').concat(envNames('FES_STAFF')) });

app.post('/api/auth/register', async (req, res) => {
  const r = await accounts.register(req.body, req.ip);
  if (!r.ok) return res.status(r.status).json({ error: r.error, why: r.why });
  req.session.userId = r.user.id;
  // 第48弾 48-8：**登録の時は、見せる名前＝ログインID**から始める。
  // そのあと「名前を変える」で見せる名前だけを変えられる
  res.json(r.user);
});

/**
 * 指示68-1：テスト中の札を見られる人か（くまくん＝.env の FES_OWNER）。名前はコードにも docs にも書かない（公開のリポジトリ）。
 * 画面はこれを見て、ふだんの棚のいちばん後ろに「テスト中」の札を出す
 */
function isTester(username) {
  return String(process.env.FES_OWNER || '').split(',').map((x) => x.trim()).filter(Boolean).indexOf(username) !== -1;
}

app.post('/api/auth/login', async (req, res) => {
  const r = await accounts.login(req.body, req.ip);
  if (!r.ok) return res.status(r.status).json({ error: r.error, why: r.why });
  req.session.userId = r.user.id;
  res.json(Object.assign({}, r.user, { tester: isTester(r.user.username) }));
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// 第32弾-B-2：名前を変える。
// 名前は棚のバーにも、部屋の名簿にも、記録にも出るので、あとから直せないと困る。
// 記録は user_id で紐づいているので、名前を変えても過去の記録は残る。
app.put('/api/auth/name', requireAuth, (req, res) => {
  const b = req.body || {};
  // 第48弾 48-8：新しい端末は displayName を送る。username は古い呼び方
  const name = String(b.displayName || b.username || '').trim();
  if (!name || name.length > 20) {
    return res.status(400).json({ error: '名前は1〜20文字で入れてください' });
  }
  /**
   * **ログインIDは書き換えない。**
   *
   * ここは以前 `UPDATE users SET username` だった。
   * 遊ぶ人からは「見せる名前を変えただけ」にしか見えないのに、
   * **次から前の名前ではログインできなくなっていた**（指示48 48-8）。
   *
   * **重なりは許す。** 見せる名前が同じ人がいても困らない
   * （部屋のメンバーも記録も id で結んである）。
   * 一意でなければならないのはログインIDの方で、そちらは触らない
   */
  db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(name, req.session.userId);
  const me = db.prepare('SELECT id, username, display_name FROM users WHERE id = ?')
    .get(req.session.userId);
  res.json({ id: me.id, username: me.username, displayName: me.display_name });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: '未ログイン' });
  const user = db.prepare('SELECT id, username, display_name FROM users WHERE id = ?')
    .get(req.session.userId);
  if (!user) return res.status(401).json({ error: '未ログイン' });
  res.json({ id: user.id, username: user.username,
             displayName: user.display_name || user.username, tester: isTester(user.username) });
});

// -------------------- お題API：第46弾で撤去した --------------------
// お題は public/index.html の QUIZ_BANK（100件）だけになった。
// topics テーブルは開発・本番のどちらも0件のまま一度も使われていないので、
// GET/POST/PUT/DELETE /api/topics と rowToTopic をまとめて消した。
// 表そのものは db.js に残してある（消すのは取り返しがつかないので、空のまま置く）。

// -------------------- AI読み上げ機能 --------------------
// GEMINI_API_KEY が .env に設定されている場合のみ動作する
// キーは https://aistudio.google.com で発行（Googleアカウントのみでクレジットカード不要）

// 第27弾：プロンプトと呼び出しは ai-describe.js に移した。
// 爆弾解除の競争版が、試合前にサーバー側だけで説明文を作る必要があり、
// 同じプロンプトを2箇所に書くと片方だけ直る事故になるため。
const AiDescribe = require('./ai-describe');
// エラーの種類ごとのHTTPステータス。返す本文は今までとまったく同じ
const AI_STATUS = { bad_request: 400, no_key: 503 };

// 指示80：ログインなしでも使える（1台で遊ぶのに、ログインがいらなくなった）。無料枠はみんなで1つなので、回数はこちらで止める（ai-quota.js）
app.post('/api/ai-describe', async (req, res) => {
  const body = aiQuota.shape(req.body);
  if (!body) return res.status(400).json({ error: AiDescribe.playerMessage({ kind: 'bad_request' }) });
  if (!aiQuota.take({ userId: req.session.userId, ip: req.ip })) return res.status(429).json({ error: AiDescribe.playerMessage({ kind: 'busy' }) });
  try {
    const out = await AiDescribe.describe(body);
    res.json(out);
  } catch (e) {
    // 第35弾B：運用者向けの詳細（.env・APIキー等）はサーバーログにだけ残す。
    // 画面に返すのはプレイヤー向けの言葉のみ（詳細をそのまま返すと、
    // 遊んでいる全員の画面に「pm2 restartしてください」が出ていた）
    if (e.kind === 'api_error') console.error('[ai-describe] Gemini API error:', e.status, e.body);
    else if (e.kind === 'no_key') console.warn('[ai-describe]', e.message);
    else if (e.kind !== 'bad_request') console.error('[ai-describe] error:', e);
    res.status(AI_STATUS[e.kind] || 502).json({ error: AiDescribe.playerMessage(e) });
  }
});

// -------------------- 対戦履歴・スコアAPI（②） --------------------

// 指示80：だれでもアカウントを作れるので、記録の大きさに上限を付ける（こえたら、記録だけが残らない。遊びは続く）
const RECORD = { day: 200, names: 4000, match: 300 * 1024 };   // 1人が1日に残せる試合の数・名前の並びの長さ・1試合の大きさ（字の数）

app.post('/api/matches', requireAuth, (req, res) => {
  const { player_names } = req.body || {};
  if (!Array.isArray(player_names) || player_names.length === 0) {
    return res.status(400).json({ error: 'player_names が必要です' });
  }
  if (JSON.stringify(player_names).length > RECORD.names) return res.status(413).json({ error: '記録が大きすぎます' });
  if (db.prepare("SELECT COUNT(*) AS n FROM matches WHERE user_id = ? AND started_at >= datetime('now', '-1 day')").get(req.session.userId).n >= RECORD.day) {
    return res.status(429).json({ error: '今日は、もう記録を残せません' });
  }
  const info = db.prepare(
    'INSERT INTO matches (user_id, player_names) VALUES (?, ?)'
  ).run(req.session.userId, JSON.stringify(player_names));
  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch('/api/matches/:id/round', requireAuth, (req, res) => {
  const match = getOwnedMatch(req);
  if (!match) return res.status(404).json({ error: '見つかりません' });
  const { mode, score_deltas, opts, detail, players } = req.body || {};
  const rounds = JSON.parse(match.rounds || '[]');
  // opts＝そのラウンドのあそびかた（出題方法・封印ワード・脱落）。記録のタグ絞り込みに使う。
  // detail＝そのゲーム固有の記録（人狼なら役職構成・勝った陣営など）。
  // どちらも無い場合（古いクライアント）は従来どおり mode だけを保存する。
  const round = { mode: mode || null, score_deltas: score_deltas || {}, at: new Date().toISOString() };
  if (opts && typeof opts === 'object') round.opts = opts;
  if (detail && typeof detail === 'object') round.detail = detail;
  rounds.push(round);
  const kept = JSON.stringify(rounds);
  if (kept.length > RECORD.match) return res.status(413).json({ error: '記録が大きすぎます' });
  db.prepare('UPDATE matches SET rounds = ? WHERE id = ?').run(kept, match.id);
  // 第32弾-E 第1部：1ゲーム遊ぶごとに、その場の全部の2人組へ+1。
  // players はそのラウンドに居た全員（点が入らなかった人も含む）。
  // 送ってこない古いクライアントは、試合の登録メンバーで数える
  let pairNote = null;
  try {
    const who = (Array.isArray(players) && players.length)
      ? players : JSON.parse(match.player_names || '[]');
    if (db.countPairs) db.countPairs(req.session.userId, who);
    if (db.pairInfo) pairNote = db.pairInfo(req.session.userId, who);
  } catch (e) { /* 2人組の記録に失敗しても、ラウンドの記録は済んでいる */ }
  res.json({ ok: true, rounds_count: rounds.length, pairNote });
});

app.patch('/api/matches/:id/finish', requireAuth, (req, res) => {
  const match = getOwnedMatch(req);
  if (!match) return res.status(404).json({ error: '見つかりません' });
  const { final_scores } = req.body || {};
  db.prepare('UPDATE matches SET final_scores = ?, ended_at = datetime(\'now\') WHERE id = ?')
    .run(JSON.stringify(final_scores || {}), match.id);
  res.json({ ok: true });
});

app.get('/api/matches', requireAuth, (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM matches WHERE user_id = ? ORDER BY started_at DESC LIMIT 100'
  ).all(req.session.userId);
  res.json(rows.map(rowToMatch));
});

// -------------------- 称号API（第26弾-4） --------------------
// 一度手に入れたパーツは永久に残る。だから「持ち物」はサーバーに置き、
// 端末を変えても、記録を消しても失われないようにする。
//
// 条件の判定は titles.js（画面と共通）が持つ。ここは中身を見ずに預かるだけ。
// ただし端末が送ってきた「持ち物」を鵜呑みにすると減ってしまうので、
// 保存時は必ず前の持ち物との和をとる（増えることはあっても減らない）。
const TitleLogic = require('./public/js/titles');

function readTitles(userId) {
  const row = db.prepare('SELECT * FROM user_titles WHERE user_id = ?').get(userId);
  const parse = (s, fallback) => { try { return JSON.parse(s); } catch (e) { return fallback; } };
  const stats = TitleLogic.normalizeStats(row ? parse(row.stats, {}) : {});
  const unlocked = TitleLogic.mergeUnlocked(row ? parse(row.unlocked, []) : [], stats);
  const equipped = TitleLogic.normalizeEquipped(row ? parse(row.equipped, {}) : {}, unlocked);
  return { stats, unlocked, equipped };
}

app.get('/api/titles', requireAuth, (req, res) => {
  res.json(readTitles(req.session.userId));
});

app.put('/api/titles', requireAuth, (req, res) => {
  const body = req.body || {};
  const prev = readTitles(req.session.userId);
  // 成績は端末が積み上げたものを受け取るが、減る方向には動かさない
  const incoming = TitleLogic.normalizeStats(body.stats);
  const stats = TitleLogic.emptyStats();
  Object.keys(stats).forEach((cas) => {
    Object.keys(stats[cas]).forEach((k) => {
      stats[cas][k] = Math.max(prev.stats[cas][k], incoming[cas][k]);
    });
  });
  const unlocked = TitleLogic.mergeUnlocked(prev.unlocked.concat(body.unlocked || []), stats);
  const equipped = TitleLogic.normalizeEquipped(body.equipped || prev.equipped, unlocked);
  db.prepare(`
    INSERT INTO user_titles (user_id, stats, unlocked, equipped, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      stats = excluded.stats, unlocked = excluded.unlocked,
      equipped = excluded.equipped, updated_at = excluded.updated_at
  `).run(req.session.userId, JSON.stringify(stats), JSON.stringify(unlocked), JSON.stringify(equipped));
  res.json({ stats, unlocked, equipped });
});

app.get('/api/matches/stats', requireAuth, (req, res) => {
  const name = (req.query.name || '').trim();
  if (!name) return res.status(400).json({ error: 'name クエリが必要です' });
  const rows = db.prepare(
    'SELECT * FROM matches WHERE user_id = ? AND ended_at IS NOT NULL ORDER BY started_at DESC'
  ).all(req.session.userId);

  let playCount = 0, winCount = 0, totalScore = 0;
  for (const row of rows) {
    const scores = JSON.parse(row.final_scores || '{}');
    if (!(name in scores)) continue;
    playCount++;
    totalScore += scores[name];
    const maxScore = Math.max(...Object.values(scores));
    if (scores[name] === maxScore) winCount++;
  }
  res.json({
    name,
    play_count: playCount,
    win_count: winCount,
    win_rate: playCount ? Math.round((winCount / playCount) * 1000) / 10 : 0,
    total_score: totalScore,
    avg_score: playCount ? Math.round((totalScore / playCount) * 10) / 10 : 0
  });
});

function getOwnedMatch(req) {
  const row = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!row || row.user_id !== req.session.userId) return null;
  return row;
}
function rowToMatch(row) {
  return {
    id: row.id,
    player_names: JSON.parse(row.player_names || '[]'),
    rounds: JSON.parse(row.rounds || '[]'),
    final_scores: row.final_scores ? JSON.parse(row.final_scores) : null,
    started_at: row.started_at,
    ended_at: row.ended_at
  };
}

// -------------------- フロントエンド（静的ファイル）配信 --------------------
// 絵文字SVGは中身が変わらない（Twemojiのコードポイント＝ファイル名）。
// キャッシュ指定なしだと実機は再描画のたびに 304 の往復をして、
// その待ちが絵文字の点滅（第33弾 A-1）の一因になっていた。長く覚えてもらう
app.use('/img/emoji', express.static(path.join(__dirname, 'public', 'img', 'emoji'), {
  maxAge: '30d',
  immutable: true
}));
app.use(express.static(path.join(__dirname, 'public')));

// -------------------- リアルタイム同期の土台（第19弾） --------------------
// 別ポートは立てず、既存のHTTPサーバーに socket.io を相乗りさせる。
// 一人一台前提の既存ゲームは、この機能を一切使わないので影響を受けない。
const http = require('http');
const { attachRealtime } = require('./realtime');

const httpServer = http.createServer(app);
// 11/7 の検査の準備 7・6：スマホのエラーと遅れの記録。.env の PROBE（err・lag）で、はっきり入れた時だけ動く（probe.js）
const probe = require('./probe').createProbe();
probe.mount(app);
const io = attachRealtime(httpServer, sessionMiddleware, { probe });
// 指示66-2：文化祭の部屋の道（/fes・名前の記録・感想）。部屋の仕組み（io）から、いまの部屋と係の判定を借りる
require('./fes-routes').mountFesRoutes(app, io);
// 指示69：TV の切りかえ（リモコン /tvs と、TV の PC の拡張機能のつなぎ）。係の判定は文化祭の部屋のものを借りる
require('./tvs-routes').mountTvs(app, io, { db });
// カミキリのランキング（kamikiri-rank.js）。行を消せるのは、くまくんのアカウント（.env の FES_OWNER）であつまれにログインして開いた時だけ
const kkUser = db.prepare('SELECT username FROM users WHERE id = ?');
const kamikiriRank = require('./kamikiri-rank').mountKamikiriRank(app, { db,
  owner: (req) => { const u = req.session && req.session.userId ? kkUser.get(req.session.userId) : null; return !!u && isTester(u.username); } });
// カミキリ（/kamikiri/）の対戦の部屋。遊びは端末の中で動き、ここは部屋・合図・送った紙だけ（kamikiri-room.js）。協力の結果だけ、ランキングへ渡す
require('./kamikiri-room').mountKamikiri(app, io, { onTeam: (r) => kamikiriRank.team(r.kind, r) });
// カミキリの記録を預かる。ログインしている人はアカウントごと、していない人は端末ごと（専用の cookie）に1つ。あつまれの記録とは別（kamikiri-save.js）
require('./kamikiri-save').mountKamikiriSave(app, { db });
// 指示80 束2：箱に入れたゲーム（ガコン・ケタちがい…）の記録の控えを預かる（box-save.js）。ログインは要らない。人の名前は置かない
require('./box-save').mountBoxSave(app, { db });
// v3.1 段階1：箱のゲームが、どれだけ遊ばれたかを数える（play-count.js）。日ごとの合計だけで、だれの分かは分からない。くまくん本人の分は数えない
const plays = require('./play-count').mountPlayCount(app, { db, skip: (req) => { const u = req.session && req.session.userId; return !!u && !!io.fesRoleOf && io.fesRoleOf(u) === 'owner'; } });
// 指示80：くまくんだけの画面（/kanri）。登録を閉める・荒らした人を止める・パスワードを作り直す
require('./kanri-routes').mountKanri(app, io, { accounts, plays });

// 指示68-1：落ちた時の記録に、その時の版を残す（落ちる振る舞いは今のまま：記録してから終わる）
const APP_VERSION = require('./public/js/version.js');
process.on('uncaughtException', (e) => { console.error('[server] ' + APP_VERSION.label + ' で落ちました:', e); process.exit(1); });
process.on('unhandledRejection', (e) => { console.error('[server] ' + APP_VERSION.label + ' で落ちました（受け取られなかった失敗）:', e); process.exit(1); });

httpServer.listen(PORT, () => {
  console.log(`[server] あれそれどれこれ backend running on port ${PORT}（${APP_VERSION.label}）`);
  // 起動時に「.env が効いているか」を1行で出す（第37弾）。
  // 予備値のまま静かに動いてしまう値が2つある（署名鍵・NODE_ENV）。
  // 立ち上げ直後にここを見れば、入れ忘れがその場で分かる。
  // **合言葉そのものは絶対に出さない**（ログは残るし、人にも見せる）。数だけ
  console.log('[server] .env: NODE_ENV=' + (process.env.NODE_ENV || '(未設定→secure cookieが無効)')
    + ' / 登録 ' + (accounts.code() ? '合言葉がいる' : 'だれでも')
    + ' / SESSION_SECRET=' + (process.env.SESSION_SECRET ? '.envの値' : '起動ごとに生成')
    + ' / GEMINI_API_KEY=' + (process.env.GEMINI_API_KEY ? 'あり' : 'なし（AI機能は使えない）'));
});

module.exports = { app, httpServer, sessionMiddleware };
