// realtime.js — 複数のスマホが同じ部屋の状態を共有するための土台（第19弾）
//
// 設計の芯（ここを崩さないこと）:
//   状態はサーバーが持ち、ロジックもサーバーで計算する。
//   ホスト端末は「今の状態を表示し、操作をサーバーに伝える」だけで、勝敗判定などは一切しない。
//   だからホストが変わっても・落ちても、部屋の状態は失われない。
//
// 「部屋のオーナー」と「ホスト」は別物:
//   オーナー = 部屋を作ったアカウント(user_id)。対戦履歴の記録先。途中で変わらない。
//   ホスト   = いま進行を担当している端末。誰にでも譲れるし、切断されたら自動で移る。
//
// 部屋はメモリ上のみ。サーバーを再起動すると進行中の部屋は消える（今回は許容する仕様）。

const crypto = require('crypto');
const APP_VERSION = require('./public/js/version.js');
const WolfLogic = require('./public/js/wolf-logic.js');
const WolfRoom = require('./wolf-room.js');
const WordwolfRoom = require('./wordwolf-room.js');
const BombRoom = require('./bomb-room.js');
const QuizRoom = require('./quiz-room.js');
const AuctionRoom = require('./auction-room.js');
const SugorokuRoom = require('./sugoroku-room.js');
const FalseTrueRoom = require('./falsetrue-room.js');
const RcardRoom = require('./rcard-room.js');
// 指示66-2：文化祭の部屋（人がいなくても回るサーバーの進行役）と、名前の決まり
const FesRoom = require('./fes-room.js');
const NameFilter = require('./public/js/name-filter.js');
const { createHostGate } = require('./host-gate');
const { createFesStore } = require('./fes-store.js');
const ShinkaRoom = require('./shinka-room.js');
const OnajiRoom = require('./onaji-room.js');
const PittariRoom = require('./pittari-room.js');
const QHayaRoom = require('./qhaya-room.js');
const QNearRoom = require('./qnear-room.js');
const SoroeRoom = require('./soroe-room.js');

// 第24弾：部屋で遊べるゲームの一覧。
// どのゲームも同じ形（startGame / publicView / privateFor / submitAction /
// submitVote / isAllDone / advance / expectedMembers）を持つので、
// 通信の側はゲームごとに分岐せず、ここで引いた1つを呼ぶだけでよい。
// 新しいゲームをリアルタイム化する時は、ここに1行足す。
const GAME_DRIVERS = {
  wolfrole: { driver: WolfRoom, key: 'wolf' },
  wordwolf: { driver: WordwolfRoom, key: 'wordwolf' },
  // 第27弾：爆弾解除（クイズ解除）。約束の形が同じなので、足したのはこの1行だけ
  bomb: { driver: BombRoom, key: 'bomb' },
  // 第30弾：カセット「クイズ王」の4ゲーム。
  // 得点・順番・時間の扱いが同じなので、進行役は1つ（quiz-room.js）を共有し、
  // 部屋に置く状態も1つ（room.quiz）にまとめてある。
  // 4つ別々に書くと、片方だけ直してもう片方に反映し忘れる事故が必ず起きるため。
  quizrush: { driver: QuizRoom, key: 'quiz' },
  quizlist: { driver: QuizRoom, key: 'quiz' },
  quizreveal: { driver: QuizRoom, key: 'quiz' },
  buzzer: { driver: QuizRoom, key: 'quiz' },
  // 第31弾：オークションバトル（作り直し）。約束の形は変わらない
  auction: { driver: AuctionRoom, key: 'auction' },
  // 第36弾：カセット「すごろく」。5ゲームで進行役1つ・部屋に置く状態も1つ（room.sugoroku）。
  // クイズ王が4ゲームで quiz-room.js を共有しているのと同じ形。
  // 遊べるようになったゲームだけを、ここに1行ずつ足していく
  sugotoll: { driver: SugorokuRoom, key: 'sugoroku' },
  sugograb: { driver: SugorokuRoom, key: 'sugoroku' },
  sugopair: { driver: SugorokuRoom, key: 'sugoroku' },
  sugohide: { driver: SugorokuRoom, key: 'sugoroku' },
  sugohand: { driver: SugorokuRoom, key: 'sugoroku' },
  // 指示53：カセット「False or True」。部屋（1人1台）専用。
  // 中身は1ビットしかないので、秘密の扱いがこのゲームの芯（falsetrue-room.js の冒頭）
  falsetrue: { driver: FalseTrueRoom, key: 'falsetrue' },
  // 指示55-①：カセット「ロシアンカード」。相手の盤に秘密で爆弾を仕掛ける遊びなので、
  // 秘密の扱いがこのゲームの芯（rcard-room.js の冒頭）。
  // 同時に複数組を回す形は、すごろく「ふたりでひとつ」と同じ
  rcard: { driver: RcardRoom, key: 'rcard' },
  // 指示55-②：カセット「進化じゃんけん」。部屋（3人以上）専用。
  // 同じ段の人どうしで一斉に1v1し、勝てば1つ上の段へ。組を作るのは部品A（versus.js）。
  // 「出した手」と「AIの正体」の2つが秘密（shinka-room.js の冒頭）
  shinka: { driver: ShinkaRoom, key: 'shinka' },
  // 指示68-3：新作「みんなと同じ」（カセットの約束 v1 の最初の1本）。約束の形は同じなので、足したのはこの1行だけ
  onaji: { driver: OnajiRoom, key: 'onaji' },
  // 指示68-4：新作「ぴったり10秒」（競争）と「そろえて発射」（協力）。どちらもボタン1つ。約束の形は同じ
  pittari: { driver: PittariRoom, key: 'pittari' },
  soroe: { driver: SoroeRoom, key: 'soroe' },
  // 指示68-5：クイズ王2.0「みんなで早答え」「数字ちかい方」（文化祭のクイズ王はこの2つだけ）。約束の形は同じ
  qhaya: { driver: QHayaRoom, key: 'qhaya' },
  qnear: { driver: QNearRoom, key: 'qnear' },
};
// その部屋でいま動いているゲームの進行役。始まっていなければ null
function driverOf(room) {
  for (const id of Object.keys(GAME_DRIVERS)) {
    const g = GAME_DRIVERS[id];
    if (room[g.key]) return g.driver;
  }
  return null;
}
/**
 * **共通の時計を、1か所で配る**（指示55・正本 §11-1）。
 *
 * 大画面には共通の時計の置き場が無く、巨大カウントダウンは残り1〜5秒しか
 * 描かなかった。しかも `wolf` / `wordwolf` / `sugoroku` の3つは `remainingMs` を
 * 一度も送っていなかった——締め切りだらけのゲームなのに、時計が構造的に死んでいた。
 *
 * **進行役ごとに `remainingMs` を足して回らない**（落とし穴4）。
 * 締め切りの門はこのファイルに1つしかない（`w.deadline`・時間切れの見回り）ので、
 * そこから導けば、ゲームを足した日にも自動で付いてくる。
 *
 * ---- ただし、締め切りには3種類ある（指示55-① で2種類から増やした） ----
 * | 種類 | 誰が待っているか | 例 | 帯の時計 | 巨大カウントダウン |
 * |---|---|---|---|---|
 * | `'play'` | **卓のみんな** | 話し合いの残り・解除の持ち時間・入札の締切 | 出す | **出す** |
 * | `'turn'` | **手番の人だけ** | ロシアンカードの「めくるまでの15秒」 | 出す | **出さない** |
 * | `'tick'` | 誰も待っていない（画面が変わるだけ） | とくとくクイズの「次の1文字が出る時刻」 | 出さない | 出さない |
 *
 * **なぜ `'turn'` を足したか**（指示55-①・本人の裁定 2026-09-19）。
 * `.big-cd` は残り5秒から1秒まで**毎秒1枚ずつ** 420px の数字を全面に出す。
 * 手番ごとに回る15秒の締め切りだと、**1手番の3分の1の時間、卓の真ん中
 * （3×3の盤を置く場所）を数字が覆い続ける**——§11-4 が
 * 「状況でないものが主役を隠している」として名指しで直した形が、15秒周期で再発する。
 *
 * かといって時計そのものを消すと、手番の人が「あと何秒か」を知る手がないし、
 * `w.deadline` は**時間切れの自動進行と兼用**なので、置かない選択は
 * 「15秒で勝手に進む」を自前で書き直すことになる。
 * だから**帯の時計は出し、巨大カウントダウンだけ出さない**——
 * 正本 §11-4 の「どちらかは進行役が言う」を、そのまま3つ目へ延ばした形。
 *
 * 区別しないと、**420px の数字が伏せ字の問題文の上に1〜2秒ごとに出続ける**
 * （実測：6秒間に6回）。どれかは**進行役が言う**（`clockKind(room)`）——
 * 端末が締め切りの中身を当てにいくと、締め切りの意味を変えた日に遠くで壊れる。
 * 全進行役が名乗っていることは `tests/big-screen.js` が両方向で見張る
 * （**このコメントは長く「tests/room-paths.js が見張る」と書いていたが、
 *   room-paths に clockKind は1度も出てこない**。指示55-① で実態に直した・落とし穴33）。
 */
const CLOCK_KINDS = ['play', 'turn', 'tick'];
function 時計をそえる(room, view) {
  if (!view || typeof view !== 'object') return view;
  const dr = driverOf(room);
  const w = driverStateOf(room);
  const kind = (dr && typeof dr.clockKind === 'function') ? dr.clockKind(room) : null;
  // **不在で表さない**（落とし穴36）。知らない種類は「出さない」に倒す——
  // 名乗り間違いで巨大な数字が出続けるより、出ない方が安全側
  const 数える = (kind === 'play' || kind === 'turn');
  view.clock = (w && w.deadline && 数える)
    ? { ms: Math.max(0, w.deadline - Date.now()), kind: kind }
    : null;
  return view;
}
function driverStateOf(room) {
  for (const id of Object.keys(GAME_DRIVERS)) {
    const g = GAME_DRIVERS[id];
    if (room[g.key]) return room[g.key];
  }
  return null;
}
/**
 * 第26弾-3：部屋はカセットに紐づかない箱。
 * 遊ぶゲームが変わったら、前のゲームの進行状態は意味を持たないので必ず捨てる。
 * 端末に任せると「片方の端末にだけ前の役職が残る」形の事故になるので、
 * サーバー側で落とす。記録は決着した時点で済んでいるので、ここで消えるものはない。
 */
function clearGameState(room) {
  for (const id of Object.keys(GAME_DRIVERS)) delete room[GAME_DRIVERS[id].key];
  room.state.phase = 'lobby';
  /**
   * 第48弾 48-1：**「いま何のモードか」は進行状態ではない。捨てない。**
   *
   * ここが `data = {}` だったせいで、再戦（「もう一度」）と強制終了
   * （「みんなを待合にもどす」）を通ると `modeId` が消えていた。
   * 端末が「このゲームのルールを読んだか」を数える鍵は
   * `rtRulesKey()` ＝ `modeId ?? gameId` なので、**同じモードを遊んでいるのに
   * 鍵が `bomb-coop` と `bomb` の2つに割れ**、どちらが使われるかは
   * 「どの道でそのゲームに来たか」で決まっていた（遊ぶ人には見えない）。
   * その結果、ルール画面が出る回と出ない回ができた——これが指示48の
   * 「ランダムに出ない」の本命だった。
   *
   * `modeId` を残しても古びない：ゲームが変われば `rtPickedMode()` が
   * 「そのゲームのモードか」を確かめて弾くし、モードを選び直す道
   * （`backToRoomWithGame`）は必ず新しい `modeId` を上書きで載せてくる。
   *
   * **`rulesEpoch` も残す**（48-1「ルールをもう一度みんなに見せる」の札）。
   * これを捨てると、見せ直しを頼んだ直後に再戦した回だけ札が戻ってしまう。
   */
  const 持ち越す = {};
  if (room.state.data && room.state.data.modeId) 持ち越す.modeId = room.state.data.modeId;
  if (room.state.data && room.state.data.rulesEpoch) 持ち越す.rulesEpoch = room.state.data.rulesEpoch;
  room.state.data = 持ち越す;
  clearReady(room);   // 第37弾：前のゲームのルールに対する「準備OK」は、ここで無効になる
}

/**
 * 第48弾 48-5：**ポーズ。**
 *
 * 本人の裁定（2026-09-14）で、ポーズは**「席を外すための安全弁」**と決まった。
 * 「考える時間を買う道具」ではないので、止めた瞬間に**見えている秘密を全部隠す**
 * （隠すのは端末側。ここが持つのは「止まっている」という事実と、時間の帳尻）。
 *
 * ── 時間の帳尻をどう合わせるか ──────────────────
 * 止めている間、締め切りの見回りは止める。だが締め切りそのものは
 * **絶対時刻**（`Date.now() + 秒`）で持っているので、そのままだと
 * 止めていた時間ぶん、再開した瞬間に過ぎ去ってしまう。
 *
 * **ゲームごとに「ずらす値の一覧」を手で持たない**（落とし穴4）。
 * 7つの進行役に散らばっていて、新しいゲームを足した日に必ず漏れる。
 * 代わりに、進行役の状態を歩いて**「絶対時刻らしい数」だけ**をずらす：
 *   ・名前が deadline / 〜At / 〜Until で終わる
 *   ・値が 1e12 より大きい（＝ミリ秒のエポック。`atMs: 40` のような
 *     相対の長さは、この門で自然に外れる）
 */
const 時刻らしい名前 = /(deadline|at|until)$/i;
function shiftTimes(obj, delta, depth) {
  if (!obj || typeof obj !== 'object') return;
  if ((depth || 0) > 6) return;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'number') {
      // エポックの大きさを持つものだけ。相対の長さ（ミリ秒・秒）は触らない
      if (v > 1e12 && 時刻らしい名前.test(k)) obj[k] = v + delta;
    } else if (v && typeof v === 'object') {
      shiftTimes(v, delta, (depth || 0) + 1);
    }
  }
}
/** いま止まっているか */
function isPaused(room) { return !!(room && room.pausedAt); }

/**
 * 指示63 第4部：**3-2-1 が0になるまで、ゲームは始まっていない。**
 *
 * それまでは `room:countdown` を送るのと同時にゲームが始まっていて、
 * 3-2-1 の最中に持ち時間が減り、盤も押せた（爆弾解除・クイズ王・オークション・
 * False or True・ロシアンカード・進化じゃんけんの6つ。指示62）。
 * 進化じゃんけんでは、初めての人の最初の1手がいちばん短くなっていた。
 *
 * **ゲームごとに書き分けない**（落とし穴1）。始める所はここ1か所なので、
 *   ・進行役の状態の絶対時刻を、数える長さぶん後ろへずらす（ポーズと同じ shiftTimes）
 *   ・数えている間は、操作（act／vote／next）を `not_started` で断る
 * の2つをここで行えば、6つとも（これから足すゲームも）同じになる。
 * 「合図の3秒は誰も動けない」はどのゲームでも同じ意味なので、芯に置いても
 * 落とし穴22（段階の意味がゲームごとに違う）には当たらない
 */
const COUNTDOWN_SECONDS = 3;
function inCountdown(room) { return !!(room && room.countdownUntil && Date.now() < room.countdownUntil); }

/**
 * 指示63 2-1：**出ていった人を、同じ人として戻す。**
 *
 * 「← 部屋を出る」は名簿から消す（members.delete）。それはそのままにして、
 * 消す前に**部屋の控え（room.left）**に写しておく。同じ memberId で入り直したら、
 * 控えから同じ id で作り直す——そうすれば観戦の表示・自分の行・2試合目が、
 * ゲームごとの直しなしで全部そろう（どの画面も privateFor(memberId) で分かれるため）。
 *
 * **戻せるのは、待合と決着のあいだだけ**（くまくんの判断 2026-10-20）。
 * 試合の途中で戻すと、ロシアンカード・進化じゃんけん・False or True は抜けた人の扱いのまま
 * 秘密だけが届き、すごろくは手番に生き返る。途中は今までどおり、新しい人として見るだけで入る。
 * **進行役には戻さない**（同じ判断）。戻った時に進行役がいれば、そのまま。
 * kick（部屋から出された）は控えに写さない（出した人の判断を、入り直しで覆さない）
 */
const LEFT_KEEP_MAX = 60;
function canReturnNow(room) {
  const w = driverStateOf(room);
  return !w || w.phase === 'ended' || (room.state && room.state.phase === 'ended');
}
function keepLeft(room, member) {
  if (!room.left) room.left = new Map();
  room.left.set(member.id, {
    id: member.id, name: member.name, role: member.role, look: member.look || null,
    joinedAt: member.joinedAt, userId: member.userId || null, at: Date.now()
  });
  // 増え続けない（いちばん古い控えから捨てる）
  while (room.left.size > LEFT_KEEP_MAX) room.left.delete(room.left.keys().next().value);
}
/**
 * 止める／もどす。**もどす時に、止めていた長さぶん締め切りを後ろへずらす。**
 * @returns {boolean} 実際に状態が変わったか
 */
function setPaused(room, on, memberId) {
  if (on) {
    if (room.pausedAt) return false;
    room.pausedAt = Date.now();
    room.pausedBy = memberId || null;
    return true;
  }
  if (!room.pausedAt) return false;
  const delta = Date.now() - room.pausedAt;
  room.pausedAt = null;
  room.pausedBy = null;
  const w = driverStateOf(room);
  if (w && delta > 0) shiftTimes(w, delta, 0);
  return true;
}

/**
 * 第37弾：全員の「準備OK」を落とす。
 * 落とす場所を1か所に集めてある（ゲーム変更・再戦・開始の3経路が同じ関数を通る）。
 * 経路ごとに書くと、必ずどれかで消し忘れて「押していないのに押したことになる」
 * ——いちばん危ない形の漏れになる（落とし穴17）。
 */
function clearReady(room) {
  for (const m of room.members.values()) m.readyGame = null;
}

/**
 * 第37弾：いま選ばれているゲームに対して「準備OK」を押した人の数と、押すべき人の数。
 * **数えるのは「つながっているプレイヤー」だけ。** 切れた人・大画面は待たない
 * （settleAfterMemberGone と同じ考え。待つと、寝落ちした1人で全員が止まる）。
 */
/**
 * 客観検査 G2（2026-11-05）：みんなに配る名前。文化祭で係が隠した人は ●●●（元の名前を届けない）。
 * 部屋の名簿・準備OK の「〇〇さんを待っています」・アルバムの名前は、ここを通す（1か所・落とし穴1）
 */
function shownName(room, m) {
  return (room && room.fes && room.fes.hidden.has(m.id)) ? '●●●' : m.name;
}

function readyTally(room) {
  const game = room.state.game;
  const waiting = playerMembers(room).filter((m) => m.connected);
  const done = game ? waiting.filter((m) => m.readyGame === game) : [];
  return {
    count: done.length,
    total: waiting.length,
    // まだの人の名前。ホストの画面に「〇〇さんを待っています」と出す（公開情報）
    waitingNames: game ? waiting.filter((m) => m.readyGame !== game).map((m) => shownName(room, m)) : [],
    all: !!game && waiting.length > 0 && done.length === waiting.length
  };
}

// 紛らわしい文字（0/O, 1/I/L など）を除いた部屋コード用の文字
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 6;

const ROLE_PLAYER = 'player';
const ROLE_BIGSCREEN = 'bigscreen';

// 第32弾-E 第4部：リアクションで使える絵文字。
// 数を絞る（多いと選ぶのに時間がかかり、ゲームの邪魔になる）。
// 端末側の一覧と食い違わないよう、サーバーはこの一覧しか通さない
const REACTION_EMOJI = ['👏', '😂', '😮', '❤️', '🔥'];

// 第32弾-E 第5部：感謝の項目。勝敗と関係のないものだけを並べる
const THANKS_KINDS = {
  help: '今日、いちばん助かった',
  laugh: '今日、いちばん笑わせてくれた',
  close: '今日、いちばんおしかった'
};

// 第32弾-E 第6部：アルバムの現在地（公開してよい範囲だけ）。写真そのものは入れない
function albumStatus(room) {
  const a = room.album;
  return {
    count: a ? a.photos.size : 0,
    names: a ? Array.from(a.photos.values()).map((p) => p.name) : []
  };
}

/**
 * 第32弾-E 第6部：アルバム本体。写真を埋め込んだ1枚のHTMLにまとめる。
 * ・外部への読み込みが無い「自己完結のファイル」なので、保存すればオフラインでも開ける
 * ・AIによる解析・加工・タグ付けは一切しない（ただ並べるだけ）
 */
function buildAlbumHtml(room) {
  const a = room.album;
  if (!a || !a.photos.size) return null;
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const d = new Date();
  const date = d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  const shots = Array.from(a.photos.values()).map((p) =>
    '<figure><img src="' + p.photo + '" alt="">' +
    '<figcaption>' + esc(p.name) + '</figcaption></figure>'
  ).join('\n');
  return '<!doctype html><html lang="ja"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>あつまれ、あれこれ アルバム ' + esc(date) + '</title>' +
    '<style>' +
    'body{font-family:sans-serif;background:#faf6ef;color:#333;margin:0;padding:24px;text-align:center;}' +
    'h1{font-size:20px;}p{color:#8a8378;font-size:13px;}' +
    'main{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;max-width:1100px;margin:20px auto;}' +
    'figure{margin:0;background:#fff;padding:10px 10px 6px;border-radius:10px;' +
    'box-shadow:0 2px 10px rgba(0,0,0,.12);}' +
    'img{max-width:320px;max-height:320px;border-radius:6px;display:block;}' +
    'figcaption{font-size:13px;padding:6px 0 2px;}' +
    '</style></head><body>' +
    '<h1>あつまれ、あれこれ</h1>' +
    '<p>' + esc(date) + '　みんなで集まった記念（' + a.photos.size + '枚）</p>' +
    '<main>' + shots + '</main>' +
    '</body></html>';
}

// ハートビート：この間隔で ping を送り、この時間返事が無ければ切断扱いにする
const HEARTBEAT_INTERVAL_MS = 10000;
const HEARTBEAT_TIMEOUT_MS = 25000;
const SWEEP_INTERVAL_MS = 5000;
// 指示80：部屋を作れない時の返事（わけは host-gate.js）
const HOST_NO = {
  login: ['auth_required', '部屋を作るにはログインが必要です'],
  stopped: ['host_stopped', 'このアカウントは、いま使えません'],
  many: ['host_many', '開いている部屋が多すぎます。使っていない部屋をとじてね'],
  busy: ['host_busy', 'いま部屋がいっぱいです。少し待ってから、もう一度ためしてください']
};
// 指示80：写真（アルバム）は、とじるまでメモリに置く。だれでもホストできるので、ぜんぶの部屋で合わせた大きさに上限を付ける
const ALBUM_TOTAL = 100 * 1024 * 1024;
// 空になった部屋を片付けるまでの猶予（全員が一時的に切れただけ、というケースを守る）
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;

// db.js はネイティブモジュール（better-sqlite3）を読む。
// 読めない環境でも realtime 自体は動かしたいので、失敗しても落とさない。
/**
 * 指示66-2：文化祭の係かどうか。'owner'（くまくん：名前の記録まで見られる）／'staff'（先生：係の画面と感想）／null。
 * だれが係かは .env の FES_OWNER・FES_STAFF（ユーザー名をカンマで）にだけ書く——公開のリポジトリなので、
 * コードにも docs にも名前を書かない
 */
function defaultFesRole(db) {
  const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  return function (userId) {
    if (!userId || !db || typeof db.prepare !== 'function') return null;
    let row = null;
    try { row = db.prepare('SELECT username FROM users WHERE id = ?').get(userId); } catch (e) { return null; }
    if (!row) return null;
    if (list(process.env.FES_OWNER).indexOf(row.username) !== -1) return 'owner';
    if (list(process.env.FES_STAFF).indexOf(row.username) !== -1) return 'staff';
    return null;
  };
}

function safeRequireDb() {
  try { return require('./db'); }
  catch (e) {
    console.warn('[realtime] db を読み込めませんでした。対戦履歴は保存されません:', e.message);
    return null;
  }
}

// 第27弾：爆弾解除は、試合が始まる前にサーバー側だけで説明文を作る。
// 端末に頼むと、作った端末（＝進行役も1人のプレイヤー）に中身が見えてしまうため。
// プロンプトは /api/ai-describe と共通（ai-describe.js）。
function safeRequireAi() {
  try {
    const Ai = require('./ai-describe');
    return (input) => Ai.describe(input);
  } catch (e) {
    console.warn('[realtime] ai-describe を読み込めませんでした:', e.message);
    return null;
  }
}

function randomCode() {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

function newId(prefix) {
  return prefix + '_' + crypto.randomBytes(8).toString('hex');
}

function normalizeRole(role) {
  return role === ROLE_BIGSCREEN ? ROLE_BIGSCREEN : ROLE_PLAYER;
}

/**
 * **名簿に出す「その人の姿」**（第42弾 2-6・門E6）。
 *
 * 運ぶのは**選んでいるアイコンと二つ名の文字だけ**。
 * 持ち物の一覧（unlocked）も達成数（stats）も**絶対に載せない**——
 * 指示42の6節「他プレイヤーの達成状況を出す（序列を見せる）」の禁止そのもので、
 * ここに1つ足した日から、全員の画面に序列が出る。
 *
 * サーバーは titles.js の CATALOG を知らない（知る必要も無い）ので、
 * 中身の正しさは見ない。**長さだけ切る**——
 * 名簿は全員に配られるので、細工した長い文字列で名簿を壊せないようにする。
 */
const LOOK_ICON_MAX = 8;   // 絵文字は合成すると長い（肌の色・ZWJ）ので少し余裕を持つ
const LOOK_TITLE_MAX = 40;
function normalizeLook(v) {
  if (!v || typeof v !== 'object') return null;
  const icon = String(v.icon || '').slice(0, LOOK_ICON_MAX);
  const title = String(v.title || '').slice(0, LOOK_TITLE_MAX);
  return (icon || title) ? { icon, title } : null;
}
/**
 * 姿を入れる。**入り直しでも作り直しでも、通る道はここ1本**（落とし穴17）。
 * 姿を添えずに来た頼み（古い版のクライアント）では、前の姿を消さない
 */
function applyLook(member, v) {
  if (v === undefined) return;
  member.look = normalizeLook(v);
}

/**
 * 部屋の置き場。テストから直接触れるように、Mapごと外に出しておく。
 */
class RoomStore {
  constructor() {
    this.rooms = new Map(); // code -> room
  }

  create({ ownerUserId, ownerUsername }) {
    let code;
    let guard = 0;
    do { code = randomCode(); } while (this.rooms.has(code) && guard++ < 50);
    const room = {
      code,
      ownerUserId: ownerUserId || null,     // アカウント。履歴の記録先。ホストが変わっても不変
      ownerUsername: ownerUsername || null,
      hostMemberId: null,                   // いま進行している端末。譲渡・自動引き継ぎで動く
      members: new Map(),                   // memberId -> member
      // ゲームの種類を問わない汎用の状態。
      // 今後ゲームをリアルタイム化する時は、ここの game / data に固有の状態を載せる。
      state: { phase: 'lobby', game: null, data: {} },
      createdAt: Date.now(),
      emptySince: null
    };
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(String(code || '').toUpperCase()) || null;
  }

  delete(code) {
    this.rooms.delete(code);
  }
}

// ---- 部屋の中身を読むためのヘルパー（ロジックはここに集約し、ハンドラ側では判断しない） ----

function memberList(room) {
  return Array.from(room.members.values());
}

// 大画面ホストは人数に数えない。ゲームの参加人数はかならずこれを使う
// 第35弾D（レビュー決定 8/18）：部屋はプレイヤー20人まで。
// 技術上は30人でも余裕（実測：配布20ms・同時操作66ms）だが、話し合い・投票が
// 成立する体験の実用域として20人に区切る。1クラス（30〜40人）は「2部屋＋大画面2台」の
// 分割運用が濃い（docs/運用メモ.md）。上限を広げる場合は配役バランスの大人数調整が前提。
// 大画面表示は playerCount に数えないため、この門はプレイヤー枠だけを見る
const ROOM_MAX_PLAYERS = 20;

function playerMembers(room) {
  return memberList(room).filter((m) => m.role === ROLE_PLAYER);
}

function connectedMembers(room) {
  return memberList(room).filter((m) => m.connected);
}

/**
 * 次のホストを選ぶ。いちばん早く入った接続中のメンバー。
 * 役割で優先順位を付けないのは、大画面ホストしか残っていない場面でも
 * 部屋が止まらないようにするため。
 */
/**
 * 次の進行役を選ぶ。
 *
 * **大画面は候補に入れない**（指示47-2）。大画面から操作できる経路を作らない、が禁止事項で、
 * 端末の側で止めるだけでは足りない——状態の権威はサーバー（落とし穴14）。
 *
 * プレイヤーが1人も接続していなければ `null`＝**進行役は不在**にする。
 * 「その時だけ大画面を選ぶ」という例外は作らない——例外を1つ置くと、
 * そこから漏れる（落とし穴4）。遊ぶ人が0人の状態なので実害は無く、
 * 次に誰かが入れば `ensureHost(room, 'join')` が選び直す（本人の裁定 2026-09-13）。
 * ※大画面だけの部屋を時間で畳む安全弁は `docs/切り出した宿題.md` の8番。
 */
function pickNextHost(room, excludeMemberId) {
  const candidates = connectedMembers(room)
    .filter((m) => m.id !== excludeMemberId)
    .filter((m) => m.role !== ROLE_BIGSCREEN)
    .sort((a, b) => a.joinedAt - b.joinedAt);
  return candidates.length ? candidates[0].id : null;
}

/**
 * 全員に配ってよい、部屋の公開スナップショット。
 * 役職などの秘密は絶対にここへ入れないこと（入れた瞬間に全員へ配られる）。
 */
function publicSnapshot(room) {
  return {
    code: room.code,
    ownerUserId: room.ownerUserId,
    ownerUsername: room.ownerUsername,
    hostMemberId: room.hostMemberId,
    playerCount: playerMembers(room).length, // 大画面ホストを除いた人数
    memberCount: room.members.size,
    // 第32弾-E 第1部：待機画面に出す控えめな一言のもと。
    // 「一番長い付き合いの2人」と「今日が初めての組み合わせ」だけ
    //（回数の一覧は出さない。少ない人が疎外感を持つ表示を作らない）
    pairNote: room.pairNote || null,
    members: memberList(room)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((m) => ({
        id: m.id,
        // 指示66-2：係が隠した人は、名前を ●●● にして配る（スマホにもTVにも、元の名前を届けない）
        name: shownName(room, m),
        role: m.role,
        connected: m.connected,
        isHost: m.id === room.hostMemberId,
        // 第42弾 2-6・門E6：**選んでいる姿だけ**を全員に配る。
        // 持ち物と達成数はここに入れない（6節の禁止・序列を見せない）
        icon: (m.look && m.look.icon) || '',
        title: (m.look && m.look.title) || '',
        // 第37弾：この人が、いま選ばれているゲームのルールを読んで「準備OK」を押したか。
        // 秘密ではない（指示37 2-2）。名前の横に✓を出すために全員へ配る
        ready: !!(room.state.game && m.readyGame === room.state.game)
      })),
    // 第37弾：準備OKの集まり。数えるのは「つながっているプレイヤー」だけ
    ready: readyTally(room),
    /**
     * 第48弾 48-5：止まっているか。**members の中には入れない**——
     * `tests/realtime.js`「部屋が配るメンバーの項目は、決めた8つだけ」が
     * 完全一致で見ているので、1つ足すと赤くなる（そして、そこは
     * 「集めたものを並べない」を守るための門なので、緩めてはいけない）
     */
    // 指示66-2：文化祭の部屋の流れ（ふつうの部屋は null）。票の数は決まった後だけ
    fes: room.fes ? FesRoom.publicView(room, Date.now()) : null,
    paused: room.pausedAt
      ? { at: room.pausedAt, by: (room.members.get(room.pausedBy) || {}).name || null }
      : null,
    // 指示68-T 二の束5：3・2・1 が0になるサーバーの時刻（数えている間だけ）。つなぎ直した端末も、残りから数える
    countdownEndsAt: inCountdown(room) ? room.countdownUntil : null,
    state: {
      phase: room.state.phase,
      game: room.state.game,
      // ゲームが始まっていれば、公開してよい範囲だけを載せる。
      // 役職・お題・投票先などの秘密は publicView が一切通さない
      data: driverOf(room) ? 時計をそえる(room, driverOf(room).publicView(room)) : room.state.data
    }
  };
}

/**
 * socket.io をExpressのhttpサーバーに相乗りさせ、部屋の仕組みを載せる。
 * @param {http.Server} httpServer 既存のHTTPサーバー（別ポートは立てない）
 * @param {Function} sessionMiddleware 既存の express-session。socket.io と共有してログイン判定に使う
 */
function attachRealtime(httpServer, sessionMiddleware, options) {
  const { Server } = require('socket.io');
  const opts = options || {};
  const store = opts.store || new RoomStore();
  // 第21弾-8：対戦履歴は、HTTP API ではなくサーバーから直接書く。
  // /api/matches は requireAuth ＋ req.session.userId で本人性を見るため、
  // 部屋のオーナーがゲーム終了時にその場に居ないと記録できない（指示19の申し送り）。
  // テストからは差し替えられるようにしておく。
  const db = (opts.db !== undefined) ? opts.db : safeRequireDb();
  // AIの説明文づくり。テストからは network を使わないものに差し替えられる
  const describe = (opts.describe !== undefined) ? opts.describe : safeRequireAi();
  // 掃除の間隔と猶予はテストから短くできるようにする（本番は既定値のまま）
  const sweepIntervalMs = opts.sweepIntervalMs || SWEEP_INTERVAL_MS;
  // 指示74：hb:ping を送る間隔。**検査だけが縮める**（落とし穴24。本番は10秒のまま・25秒の判定は変えない）
  const heartbeatIntervalMs = opts.heartbeatIntervalMs || HEARTBEAT_INTERVAL_MS;
  // 11/7 の検査の準備 7・6：検査のための記録（probe.js）。**はっきり入れた時だけ**（PROBE=err,lag）。無ければ何もしない
  const probeFlags = opts.probe && opts.probe.flags ? opts.probe.flags() : null;
  const lagOn = !!(probeFlags && probeFlags.lag);
  // 指示63 第4部：開始の 3-2-1 の長さ。**検査だけが 0 にできる**（実時間を待つ検査が
  // 1本ごとに3秒延びるため。落とし穴24：遊びの数字は変えず、検査の側に早送りを持つ）。
  // 実時間で数える検査は tests/realtime-countdown.js に1本残す
  const countdownMs = opts.countdownMs != null ? opts.countdownMs : COUNTDOWN_SECONDS * 1000;
  const emptyRoomTtlMs = opts.emptyRoomTtlMs != null ? opts.emptyRoomTtlMs : EMPTY_ROOM_TTL_MS;
  // 第32弾-E 第6部：アルバムを自動で消すまでの時間（1時間）
  const albumTtlMs = opts.albumTtlMs != null ? opts.albumTtlMs : 60 * 60 * 1000;
  // 指示66-2：文化祭の部屋。名前の記録と感想を残す所（本物の SQLite の時だけ。検査は opts.fesStore で渡す）、
  // 長さ（検査だけが縮める・落とし穴24）、係かどうか（くまくん＝owner・先生＝staff。だれかは .env にだけ置く）
  const fesStore = opts.fesStore !== undefined ? opts.fesStore
    : ((db && typeof db.exec === 'function') ? createFesStore(db) : null);
  const fesTimes = opts.fesTimes || null;
  const fesRoleOf = opts.fesRole || defaultFesRole(db);
  if (fesStore) { try { fesStore.purge(); } catch (e) { console.error('[realtime] 文化祭の記録の掃除で例外:', e); } }

  const io = new Server(httpServer, {
    cors: { origin: true, credentials: true },
    // engine.io 自身の死活監視。アプリ側のハートビートとは別に、これも効かせておく
    pingInterval: HEARTBEAT_INTERVAL_MS,
    pingTimeout: HEARTBEAT_TIMEOUT_MS,
    // 第32弾-E 第6部：アルバムの写真（縮小済みJPEGのdataURL）を受け取るため、
    // 既定の1MBから広げる。写真は端末側で縮小してから送る約束
    maxHttpBufferSize: 3 * 1024 * 1024
  });

  // express-session をそのまま socket.io にも通す。
  // これで socket.request.session.userId が、HTTP側の req.session.userId と同じものになる。
  io.engine.use(sessionMiddleware);

  function sessionOf(socket) {
    return (socket.request && socket.request.session) || {};
  }

  /**
   * 11/7 の検査の準備 6：遅れを測る印。知らせを出す直前に、同じ相手へ「いま出す」とサーバーの時刻を送る（lag:t）。
   * 同じ socket への送りは順番が変わらないので、端末は次に来た同じ名前の知らせと組にする（rt-client.js）。
   * 入っていない時（PROBE に lag が無い）は何も送らない
   */
  function lagMark(target, event) { if (lagOn) target.emit('lag:t', { e: event, t: Date.now() }); }
  function broadcast(room) {
    lagMark(io.to('room:' + room.code), 'room:update');
    io.to('room:' + room.code).emit('room:update', publicSnapshot(room));
    // 指示66-2：文化祭の部屋は、係の画面にも元の名前つきで配る（入る・出る・切れる、のどれでも）
    if (room.fes) pushStaff(room);
  }

  function socketOf(memberId, room) {
    const m = room.members.get(memberId);
    if (!m || !m.socketId) return null;
    return io.sockets.sockets.get(m.socketId) || null;
  }

  // 秘密の情報は「その人のsocketにだけ」送る。部屋全体には流さない
  function emitPrivate(room, memberId, event, payload) {
    const s = socketOf(memberId, room);
    if (s) { lagMark(s, event); s.emit(event, payload); }
  }

  /**
   * 指示74：その人として部屋につながっている socket を全部。
   * 名簿の socketId だけでは足りない——25秒 hb:pong が無いと socketId は null になるが、
   * 通信（WebSocket）そのものは生きていて、部屋の流れ（room:コード）にも入ったままのことがある
   *（スマホで別のアプリに切りかえた時。11/6 に iPhone と Android で起きた）
   */
  function socketsOf(room, memberId) {
    const out = [];
    for (const s of io.sockets.sockets.values()) {
      if (s.data && s.data.roomCode === room.code && s.data.memberId === memberId) out.push(s);
    }
    const s0 = socketOf(memberId, room);
    if (s0 && out.indexOf(s0) === -1) out.push(s0);
    return out;
  }
  /**
   * 指示74：外した人の socket を、部屋から切りはなす（kick・文化祭の「席を空ける」「外す」「帰った人」の全部がここを通る）。
   * 「つながっていない」にされたあとも生きている socket にも届ける。届かないと、スマホは止まった部屋の画面のままになる。
   * **名簿から消す前に呼ぶ**（socketOf は名簿を見る）
   */
  function detachMember(room, memberId, kicked) {
    socketsOf(room, memberId).forEach((s) => {
      s.emit('room:kicked', kicked);
      s.leave('room:' + room.code);
      s.data.roomCode = null;
      s.data.memberId = null;
    });
  }
  /**
   * 指示74：その人の「いま」を全部送り直す（部屋の知らせ＋本人だけの知らせ）。
   * 入る・入り直す・もどる（socket が生きていた）の全部がここを通る（道ごとに書かない・落とし穴17）。
   * onlyMe：部屋の知らせを本人の socket にだけ送る（みんなから見て何も変わっていない時）
   */
  function resendAll(room, member, onlyMe) {
    if (onlyMe) { const s = socketOf(member.id, room); if (s) s.emit('room:update', publicSnapshot(room)); }
    else broadcast(room);
    const dr = driverOf(room);
    if (dr) {
      const mine = dr.privateFor(room, member.id);
      if (mine) emitPrivate(room, member.id, 'wolf:you', mine);
    }
    if (room.fes) emitPrivate(room, member.id, 'fes:you', FesRoom.privateFor(room, member.id));
  }

  // 第21弾-7：状態が動いたら、公開情報は全員へ、秘密は本人にだけ配る。
  // 秘密を配る先は「その人のsocket」だけなので、大画面ホストには何も届かない
  // （大画面はプレイヤーではないので privateFor が null を返す）。
  function pushWolfState(room) {
    broadcast(room); // 公開情報（publicSnapshot → その部屋のゲームの publicView）
    const driver = driverOf(room);
    const w = driverStateOf(room);
    if (!driver || !w) return;
    for (const m of room.members.values()) {
      const mine = driver.privateFor(room, m.id);
      if (mine) emitPrivate(room, m.id, 'wolf:you', mine);
    }
    if (w.phase === driver.PHASE.ENDED && !w.recorded) {
      w.recorded = true;
      recordMatch(room);
      if (room.bomb) recordBombStats(room);   // 指示68-2：あそびテストの正答率と終わり方
      io.to('room:' + room.code).emit('wolf:ended', driver.publicView(room));
    }
  }
  /**
   * 指示68-2（くまくんの決め 2026-10-26）：クイズ解除の1試合ごとに、終わり方と問題ごとの正答率を残す（文化祭の保存・1か月で消える）。
   * ふだんの部屋も文化祭も残す（あそびテストはどちらでも遊ぶ）。名前は残さない。始まらなかった試合は残さない
   */
  function recordBombStats(room) {
    if (!fesStore || !fesStore.recordBombPlay || !room.bomb) return;
    try {
      const w = room.bomb;
      if (w.result && w.result.aborted) return;
      const v = BombRoom.resultView(room);
      // 客観検査 E1：差しかえた問題への答えは、見せた問題の行へ（BombRoom.statsQuestions）
      const questions = BombRoom.statsQuestions(w);
      fesStore.recordBombPlay({ room: room.code, fes: !!room.fes, mode: w.mode, players: w.playerIds.length, codes: w.wires.length,
        lives: w.lives, timerSec: w.timerSec, cause: v.cause, success: w.mode === 'coop' ? !!v.success : null,
        solved: v.solved, misses: v.misses, elapsedSec: v.elapsedSec, ver: APP_VERSION.VERSION, questions });
    } catch (e) { console.error('[realtime] クイズ解除の記録で例外:', e); }
  }
  // 決着したら記録に残す。ゲームごとに残す中身が違うので、ここで振り分ける
  function recordMatch(room) {
    if (room.wolf) return recordWolfMatch(room);
    if (room.wordwolf) return recordWordwolfMatch(room);
    if (room.bomb) return recordBombMatch(room);
    if (room.quiz) return recordQuizMatch(room);
    if (room.auction) return recordAuctionMatch(room);
    if (room.sugoroku) return recordSugorokuMatch(room);
    if (room.falsetrue) return recordFalseTrueMatch(room);
    if (room.shinka) return recordShinkaMatch(room);
    if (room.onaji) return recordOnajiMatch(room);
    if (room.pittari) return recordPittariMatch(room);
    if (room.soroe) return recordSoroeMatch(room);
    if (room.qhaya) return recordQuiz2Match(room, 'qhaya', QHayaRoom);
    if (room.qnear) return recordQuiz2Match(room, 'qnear', QNearRoom);
    // **`room.rcard` の行がここに無い。**指示55-② の着手前の掃引で見つけた——
    // ロシアンカードの対戦は `saveMatchRecord` に一度も届いておらず、DBに1件も残っていない。
    // 例外も警告も出ないので、誰も気づかなかった（落とし穴4：手書きの振り分けは腐る）。
    // **②の範囲外なので、ここでは直さずに印だけ置く**——何を成績として残すかは
    // ①の設計の話で、決めてから書くべきものだから
  }

  /**
   * 指示55-②：進化じゃんけん。**到達した段がそのまま成績**。
   * 段の番号（1始まり）を点として残す——段の配列は運営が増減できるので、
   * 段数も一緒に残しておかないと、あとで見た時に「5段中の3」か「10段中の3」か分からない。
   * 途中で抜けた人は記録に入れない（False or True と同じ扱い）。
   * **CSポイントの換算はここでやらない**（56の仕事・指示書2-1）
   */
  function recordShinkaMatch(room) {
    if (!db || !room.ownerUserId || !room.shinka) return;
    try {
      const view = ShinkaRoom.resultView(room);
      const 居た = view.ranking.filter((p) => room.shinka.gone.indexOf(p.id) === -1);
      const names = 居た.map((p) => p.name);
      const finalScores = {};
      居た.forEach((p) => { finalScores[p.name] = p.no; });
      const rounds = [{
        mode: 'shinka',
        game: 'shinka',
        style: 'realtime',
        ladder: room.shinka.はしご.id,
        段数: view.段数,
        優勝: view.優勝,
        rounds: view.rounds,
        ranking: 居た.map((p) => ({ name: p.name, rank: p.rank, 段: p.no, 段名: p.段名 })),
        deltas: finalScores
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }

  /** 指示68-4：ぴったり10秒。点（近い順に5〜1点・最後は2倍）がそのまま成績 */
  function recordPittariMatch(room) {
    if (!db || !room.ownerUserId || !room.pittari) return;
    try {
      const v = PittariRoom.resultView(room);
      const names = v.ranking.map((x) => x.name);
      const finalScores = {};
      v.ranking.forEach((x) => { finalScores[x.name] = x.score; });
      saveMatchRecord(room, names, [{ mode: 'pittari', game: 'pittari', style: 'realtime', rounds: v.rounds,
        ranking: v.ranking.map((x) => ({ name: x.name, rank: x.rank, score: x.score })), deltas: finalScores }], finalScores);
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }
  /** 指示68-5：クイズ王2.0（早答え・数字ちかい方）。点がそのまま成績（2つとも同じ形） */
  function recordQuiz2Match(room, game, Room) {
    if (!db || !room.ownerUserId || !room[game]) return;
    try {
      const v = Room.resultView(room);
      const names = v.ranking.map((x) => x.name);
      const finalScores = {};
      v.ranking.forEach((x) => { finalScores[x.name] = x.score; });
      saveMatchRecord(room, names, [{ mode: game, game: game, style: 'realtime', questions: v.questions,
        ranking: v.ranking.map((x) => ({ name: x.name, rank: x.rank, score: x.score })), deltas: finalScores }], finalScores);
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }
  /** 指示68-4：そろえて発射。協力なので、だれの点も付けず、みんなの合計と高さだけを残す */
  function recordSoroeMatch(room) {
    if (!db || !room.ownerUserId || !room.soroe) return;
    try {
      const v = SoroeRoom.resultView(room);
      const w = room.soroe;
      const names = w.playerIds.filter((id) => room.members.has(id)).map((id) => w.names[id]);
      saveMatchRecord(room, names, [{ mode: 'soroe', game: 'soroe', style: 'realtime', total: v.total,
        heights: v.heights.map((h) => h.height), deltas: {} }], {});
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }

  /**
   * 指示68-3：みんなと同じ。多い方・少ない方は点（いちばん多い／少ない答えの人に1点）がそのまま成績。
   * 一致団結は順位を出さない遊びなので、だれの点も付けず「何問そろったか」だけを残す
   */
  function recordOnajiMatch(room) {
    if (!db || !room.ownerUserId || !room.onaji) return;
    try {
      const v = OnajiRoom.resultView(room);
      const w = room.onaji;
      const ids = w.playerIds.filter((id) => room.members.has(id));
      const names = ids.map((id) => w.names[id]);
      const finalScores = {};
      if (v.ranking) v.ranking.forEach((x) => { finalScores[x.name] = x.score; });
      const rounds = [{
        mode: 'onaji-' + v.mode,
        game: 'onaji',
        style: 'realtime',
        questions: v.questions,
        together: v.together,
        sync: v.sync,
        ranking: v.ranking ? v.ranking.map((x) => ({ name: x.name, rank: x.rank, score: x.score })) : null,
        deltas: finalScores
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }

  /**
   * 指示53：False or True。**1人だけの勝者にしない**（設計メモ）ので、
   * 順位ではなく「生存したか」だけを残す。生存＝1点・脱落＝0点。
   * 途中で抜けた人は、生存でも脱落でもないので記録に入れない
   */
  function recordFalseTrueMatch(room) {
    if (!db || !room.ownerUserId || !room.falsetrue) return;
    try {
      const view = FalseTrueRoom.resultView(room);
      const 居た = view.players.filter((p) => !p.gone);
      const names = 居た.map((p) => p.name);
      const finalScores = {};
      居た.forEach((p) => { finalScores[p.name] = p.fate === 'alive' ? 1 : 0; });
      const rounds = [{
        mode: 'falsetrue',
        game: 'falsetrue',
        style: 'realtime',
        endReason: view.endReason,
        survivors: view.survivors,
        ranking: 居た.map((p) => ({ name: p.name, fate: p.fate })),
        deltas: finalScores
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }

  // 第36弾：すごろく。あがった順と、進んだ距離・残りコインがそのまま成績
  function recordSugorokuMatch(room) {
    if (!db || !room.ownerUserId || !room.sugoroku) return;
    try {
      const w = room.sugoroku;
      const view = SugorokuRoom.resultView(room);
      const names = view.players.map((p) => p.name);
      const finalScores = {};
      // 「何マス進んだか」を得点として残す。あがった人は満点（盤の長さ）
      view.players.forEach((p) => { finalScores[p.name] = p.goaled ? view.cells : p.pos; });
      const rounds = [{
        mode: w.preset || w.game,
        game: w.game,
        style: 'realtime',
        cells: view.cells,
        laps: view.lap,
        ranking: view.players.map((p) => ({
          name: p.name, rank: p.rank, tied: p.tied, pos: p.pos, coins: p.coins, goaled: p.goaled
        })),
        deltas: finalScores
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) { /* 記録に失敗しても、遊びは終わっている */ }
  }

  /**
   * 第32弾-E 第1部：対戦履歴の保存は、全ゲームここを通す。
   * あわせて「その場にいた全部の2人組」に+1し、待機画面の一言（pairNote）を作り直す。
   * ゲームごとにINSERTを書いていた時の形だと、新しいゲームで数え忘れる（落とし穴4）。
   */
  function saveMatchRecord(room, names, rounds, finalScores) {
    db.prepare(
      'INSERT INTO matches (user_id, player_names, rounds, final_scores, ended_at) ' +
      "VALUES (?, ?, ?, ?, datetime('now'))"
    ).run(
      room.ownerUserId,
      JSON.stringify(names),
      JSON.stringify(rounds),
      JSON.stringify(finalScores)
    );
    try {
      if (db.countPairs) db.countPairs(room.ownerUserId, names);
      refreshPairNote(room);
      // 決着時の配信は saveMatchRecord より先に済んでいるので、
      // 作り直した一言はもう一度配らないと誰にも届かない
      if (room.pairNote) broadcast(room);
    } catch (e) { /* 2人組の記録に失敗しても、対戦履歴は残っている */ }
  }
  // 待機画面に出す控えめな一言のもと。部屋に人が入った時と、遊び終わった時に作り直す
  function refreshPairNote(room) {
    if (!db || !db.pairInfo || !room.ownerUserId) return;
    try {
      room.pairNote = db.pairInfo(room.ownerUserId, playerMembers(room).map((m) => m.name));
    } catch (e) { /* 一言が出ないだけ。進行は止めない */ }
  }

  // 第38弾：相場オークション。成績は得点（品質値×最終相場の合計＋残チップぶん）
  function recordAuctionMatch(room) {
    if (!db || !room.ownerUserId || !room.auction) return;
    try {
      const w = room.auction;
      const view = AuctionRoom.resultView(room);
      const names = w.playerIds.map((id) => w.names[id]);
      const deltas = {}, finalScores = {};
      // 第38弾：成績は「最後のチップ」ではなく得点
      //（品質値×最終相場の合計＋残チップぶん）。ルール層が計算したものをそのまま使う
      view.ranking.forEach((row) => {
        deltas[row.name] = row.score;
        finalScores[row.name] = row.score;
      });
      const detail = Object.assign({}, view, {
        game: 'auction',
        style: 'realtime',
        variant: w.mode,            // 'open'（せり上げ式）| 'sealed'（秘密入札）
        preset: w.preset || null,
        startChips: AuctionRoom.START_CHIPS
      });
      const rounds = [{
        mode: w.preset || 'auction',
        score_deltas: deltas,
        at: new Date().toISOString(),
        detail
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) {
      console.warn('[realtime] 対戦履歴の保存に失敗しました:', e.message);
    }
  }

  // 第30弾：クイズ王。4ゲームとも「順位と得点」という同じ形で終わるので、
  // 記録の作り方も1つで足りる。どのゲームだったかは detail.game に残す
  function recordQuizMatch(room) {
    if (!db || !room.ownerUserId || !room.quiz) return;
    try {
      const w = room.quiz;
      const view = QuizRoom.resultView(room);
      const names = w.playerIds.map((id) => w.names[id]);
      const deltas = {}, finalScores = {};
      view.ranking.forEach((row) => {
        deltas[row.name] = row.score;
        finalScores[row.name] = row.score;
      });
      const detail = Object.assign({}, view, {
        game: w.variant,
        style: 'realtime',
        preset: w.preset || null,
        timerSec: w.cfg.timerSec
      });
      const rounds = [{
        mode: w.preset || w.variant,
        score_deltas: deltas,
        at: new Date().toISOString(),
        detail
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) {
      console.warn('[realtime] 対戦履歴の保存に失敗しました:', e.message);
    }
  }

  /**
   * 第27弾：ゲームを始める時にドライバーへ渡す入り口。
   * ここに載せるのは「サーバーにしかできないこと」だけ:
   *   describe … AIに説明文を作らせる（端末に見せずに作るため）
   *   notify   … 途中の進み具合を部屋の全員へ流す
   * 人狼・ワードウルフは受け取っても使わない（引数を無視するだけ）。
   */
  function driverContext() {
    return {
      describe: describe,
      notify: (room) => pushWolfState(room)
    };
  }

  // 決着したら、部屋のオーナー（アカウント）の記録として残す。
  // オーナーがその場に居なくても書けるよう、db を直接叩く。
  function recordWolfMatch(room) {
    if (!db || !room.ownerUserId || !room.wolf) return;
    try {
      const g = room.wolf.game;
      const summary = WolfLogic.summary(g);
      summary.game = 'wolfrole';
      summary.style = 'realtime';           // 手渡しと1人1台を後から見分けられるように
      summary.preset = room.wolf.preset || null;
      const scores = WolfLogic.scoreGame(g);
      const deltas = {}, finalScores = {};
      g.players.forEach((p) => {
        const s = scores[p.id] || { points: 0 };
        deltas[p.name] = s.points;
        finalScores[p.name] = s.points;
      });
      const rounds = [{
        mode: room.wolf.preset || 'wolfrole',
        score_deltas: deltas,
        at: new Date().toISOString(),
        detail: summary
      }];
      saveMatchRecord(room, g.players.map((p) => p.name), rounds, finalScores);
    } catch (e) {
      // 記録に失敗しても、遊んでいる人の進行は止めない
      console.warn('[realtime] 対戦履歴の保存に失敗しました:', e.message);
    }
  }

  // 第24弾：1人1台のワードウルフも同じ形で記録に残す。
  // 手渡し方式の logRound('wordwolf' / 'wordwolf-multi') と揃えて、
  // あとから記録画面でどちらの遊び方だったか見分けられるようにする。
  function recordWordwolfMatch(room) {
    if (!db || !room.ownerUserId || !room.wordwolf) return;
    try {
      const w = room.wordwolf;
      const names = w.playerIds.map((id) => w.names[id]);
      const deltas = {}, finalScores = {};
      w.playerIds.forEach((id) => {
        const pts = w.scores[id] || 0;
        deltas[w.names[id]] = pts;
        finalScores[w.names[id]] = pts;
      });
      const detail = {
        game: 'wordwolf',
        style: 'realtime',
        variant: w.multiTurn ? (w.changeTopic ? 'newTopic' : 'sameTopic') : 'single',
        preset: w.preset || null,
        turnLimit: w.turnLimit,
        turnsPlayed: w.turn,
        wolfCount: w.wolfIds.length,
        winner: w.winner,
        topics: { majority: w.majorityTopic, minority: w.minorityTopic },
        players: w.playerIds.map((id) => ({
          name: w.names[id],
          wolf: w.wolfIds.indexOf(id) !== -1,
          role: w.roles[id] || null
        }))
      };
      const rounds = [{
        mode: w.preset || (w.multiTurn ? 'wordwolf-multi' : 'wordwolf'),
        score_deltas: deltas,
        at: new Date().toISOString(),
        detail
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) {
      console.warn('[realtime] 対戦履歴の保存に失敗しました:', e.message);
    }
  }

  // 第27弾：1人1台の爆弾解除（クイズ解除）も同じ形で記録に残す。
  // 手渡し方式の logRound('bomb') と揃えて、あとから遊び方を見分けられるようにする。
  //   通常版は協力プレイなので、成功したら全員に同じ点を入れる（手渡しと同じ +1点）。
  //   競争版は順位が出るので、解けた本数をそのまま点にする。
  function recordBombMatch(room) {
    if (!db || !room.ownerUserId || !room.bomb) return;
    try {
      const w = room.bomb;
      if (w.result && w.result.aborted) return; // 始まらなかった試合は記録しない
      const view = BombRoom.resultView(room);
      const names = w.playerIds.map((id) => w.names[id]);
      const deltas = {}, finalScores = {};
      if (w.mode === 'coop') {
        w.playerIds.forEach((id) => {
          const pts = view.success ? 1 : 0;
          deltas[w.names[id]] = pts;
          finalScores[w.names[id]] = pts;
        });
      } else {
        (view.ranking || []).forEach((row) => {
          // ライフを0にした人は「記録なし・最下位扱い」なので0点にする
          const pts = row.failed ? 0 : row.solved;
          deltas[row.name] = pts;
          finalScores[row.name] = pts;
        });
      }
      const detail = {
        game: 'bomb',
        style: 'realtime',
        variant: w.mode,                    // 'coop'（通常版・全員スマホ）| 'race'（競争版）
        preset: w.preset || null,
        endWhen: w.mode === 'race' ? w.endWhen : null,
        codes: w.wires.length,
        livesMax: w.lives,
        timerSec: w.timerSec,
        elapsedSec: view.elapsedSec,
        success: (w.mode === 'coop') ? !!view.success : null,
        cause: view.cause || null,
        ranking: (view.ranking || []).map((r) => ({
          name: r.name, rank: r.rank, solved: r.solved,
          misses: r.misses, failed: !!r.failed, timedOut: !!r.timedOut
        }))
      };
      const rounds = [{
        mode: w.preset || 'bomb',
        score_deltas: deltas,
        at: new Date().toISOString(),
        detail
      }];
      saveMatchRecord(room, names, rounds, finalScores);
    } catch (e) {
      console.warn('[realtime] 対戦履歴の保存に失敗しました:', e.message);
    }
  }


  /**
   * ホストが居なくなった／切断されたときに、別の接続中メンバーへ即座に移す。
   * 切断は明確なsignalなので、タイムアウトを待たない。
   * @returns {boolean} ホストが変わったか
   */
  function ensureHost(room, reason) {
    // 指示66-2：文化祭の部屋には人の進行役を置かない（入った人が進行役になると、無人の流れと二重になる）
    if (room.fes) return false;
    const cur = room.hostMemberId ? room.members.get(room.hostMemberId) : null;
    if (cur && cur.connected) return false;
    const next = pickNextHost(room, cur ? cur.id : null);
    if (next === room.hostMemberId) return false;
    room.hostMemberId = next;
    if (next) {
      io.to('room:' + room.code).emit('room:hostChanged', {
        hostMemberId: next,
        reason: reason || 'auto',
        previousHostMemberId: cur ? cur.id : null
      });
    }
    return true;
  }

  /**
   * 誰かが居なくなった（切断・退室・kick）あとの共通処理。
   * 残っている人だけで全員済みになっていれば、ここで先へ進める。
   * 第21弾で切断にだけ入れていた数え直しを、第35弾Bで退室・kickにも通す
   * （退室では数え直しておらず、最後の待ち相手が抜けると全員が待ちっぱなしだった。
   *  時間制限の無い段階では無期限に止まる。実機報告のバグ）。
   */
  function settleAfterMemberGone(room) {
    /**
     * 第48弾 48-5：**止めた人が居なくなったら、止まったままにしない。**
     * ここは「誰かが居なくなる」4経路（切断・退室・kick・ホスト不在）が
     * 必ず通る1か所（落とし穴17の恒久対策）。経路ごとに書かない
     */
    if (isPaused(room)) setPaused(room, false);
    const dr = driverOf(room);
    if (dr && dr.isAllDone(room)) {
      dr.advance(room);
      pushWolfState(room);
      return true;
    }
    broadcast(room);
    return false;
  }

  function markDisconnected(member, room) {
    if (!member.connected) return;
    logPresence(room, member, 'away');   // 指示75 2-9
    member.connected = false;
    member.socketId = null;
    // 2026-11-01 F2：文化祭は、切れてから30秒は席を取っておく（fes-room.js の holdMs）
    member.goneAt = Date.now();
    const changed = ensureHost(room, 'disconnect');
    if (!connectedMembers(room).length) room.emptySince = Date.now();
    // 第21弾：切れた人は待たない。数え直さないと、最後の1人が切れた時に止まったままになる
    settleAfterMemberGone(room);
    return changed;
  }

  /**
   * 第27弾-1：部屋ごとの見回り。1つの部屋で例外が飛んでも、
   * 他の部屋とサーバー本体は巻き添えにしない。
   *
   * setInterval の中で投げた例外は誰も受け取らないので、Node はプロセスごと終了する。
   * そうなるとメモリ上の部屋が「全部」消え、遊んでいる全員が同時に切断される
   * （実機で起きた症状と一致する）。あるゲームの取りこぼしが、
   * 別のゲームを遊んでいる部屋まで巻き込むのは、どう考えても割に合わない。
   */
  function eachRoom(label, fn) {
    for (const [code, room] of store.rooms) {
      try { fn(room, code); }
      catch (e) { console.error('[realtime] ' + label + '（部屋 ' + code + '）で例外:', e); }
    }
  }

  // ---- ハートビート ----
  // socket.io 自身の ping/pong とは別に、アプリ側でも疎通を確認する。
  // 「接続は張られているが応答が返らない」端末を切断扱いにするため。
  const timers = [];
  timers.push(setInterval(() => {
    const now = Date.now();
    eachRoom('ハートビート送信', (room) => {
      // 指示74：名簿の socketId ではなく、部屋の流れに入っている socket 全部へ送る。
      // それまでは「つながっている人の socketId」だけに送っていたので、25秒答えなかった人
      //（socketId が null になった人）には二度と届かず、通信が生きていても、もどれなかった。
      // 答えが届けば、socket.use の見張り（reviveIfAway）がその人をもどす
      io.to('room:' + room.code).emit('hb:ping', { at: now });
    });
  }, heartbeatIntervalMs));

  timers.push(setInterval(() => {
    const now = Date.now();
    eachRoom('切断の見回り', (room, code) => {
      for (const m of room.members.values()) {
        if (!m.connected) continue;
        if (now - m.lastSeen > HEARTBEAT_TIMEOUT_MS) markDisconnected(m, room);
      }
      // 誰も繋がっていない状態が続いた部屋は片付ける（メモリを永久に食わないように）。
      // サーバーはpushするまで動き続けるので、ここが無いと遊び終わった部屋が溜まり続ける。
      // 保険として、emptySince の付け忘れがあってもここで拾い直す。
      if (!connectedMembers(room).length && !room.emptySince) room.emptySince = now;
      // 指示66-2：文化祭の部屋は、だれもいなくても片付けない（呼び込みの画面で次の人を待つ。消すのは係の作り直しだけ）
      if (!room.fes && room.emptySince && now - room.emptySince > emptyRoomTtlMs) store.delete(code);
      // 第32弾-E 第6部：アルバムは一定時間さわられなければ自動で消す。
      // ホストが操作せずに部屋を閉じた場合に、写真がサーバーに残り続けない保険
      if (room.album && now - room.album.updatedAt > albumTtlMs) {
        delete room.album;
        io.to('room:' + room.code).emit('album:update', albumStatus(room));
      }
    });
  }, sweepIntervalMs));

  // 第21弾-7：制限時間で締める。全員そろわなくても先へ進めるようにする
  // （夜の持ち時間・作戦会議・話し合い。どのゲームでも deadline の扱いは同じ）
  timers.push(setInterval(() => {
    const now = Date.now();
    eachRoom('時間切れの見回り', (room) => {
      // 第48弾 48-5：止まっている間は、締め切りを見ない。
      // **ここが唯一の締め切りの門**なので、1行で全ゲームが止まる。
      // ハートビートと切断の見回りは止めない——止めると、
      // 止めている間に寝落ちした人を誰も切断扱いにできなくなる
      if (isPaused(room)) return;
      const dr = driverOf(room);
      const w = driverStateOf(room);
      if (!dr || !w || !w.deadline || now < w.deadline) return;
      dr.advance(room);
      pushWolfState(room);
    });
    // 指示66-2：文化祭の部屋は、ここから流れを進める（ゲームの締め切りを見たあと＝終わったゲームをすぐ結果へ）
    eachRoom('文化祭の進行', (room) => {
      if (room.fes && FesRoom.tick(room, now, fesApi)) pushFes(room);
      // 2026-11-01 F2：満員で「つぎの回」を待っていた人は、席が空いたら遊ぶ人へ（予約の「どうぞ」より先）
      if (room.fes) {
        const up = FesRoom.promoteHeld(room, now);
        if (up.length) {
          broadcast(room);
          up.forEach((m) => emitPrivate(room, m.id, 'fes:you', FesRoom.privateFor(room, m.id)));
        }
      }
      // 指示66-3：満員の時の予約。席が空いたら先頭の人に「どうぞ」（その人のスマホが自分で入る）。何番目かも知らせる
      if (room.fes && room.fes.queue && room.fes.queue.length) {
        // 2026-11-01 F2：切れてから30秒の席は空いていない（Wi-Fi が一瞬切れた人の席に「どうぞ」を出さない）
        // 切れている予約（socketId が無い）には送らない。もどった時に fes:reserve の返事と「どうぞ」の送り直しで合わせる
        FesRoom.queueTick(room, FesRoom.seats(room, now), now).forEach((e) => { if (e.socketId) io.to(e.socketId).emit('fes:turn', { code: room.code, token: e.token }); });
        // 「あと約◯分」も一緒に（段が変わった時にも送る＝見込みが変わるので）
        const eta = FesRoom.etaMs(room, now), ph = room.fes.phase;
        room.fes.queue.forEach((e, i) => { if (e.pos !== i + 1 || e.ph !== ph) { e.pos = i + 1; e.ph = ph; if (e.socketId) io.to(e.socketId).emit('fes:queue', { code: room.code, pos: i + 1, etaMs: eta }); } });
      }
    });
  }, 500));
  // 指示66-2：名前の記録と感想は1か月で消す（起動時にも1回）
  if (fesStore) timers.push(setInterval(() => {
    try { fesStore.purge(); } catch (e) { console.error('[realtime] 文化祭の記録の掃除で例外:', e); }
  }, 60 * 60 * 1000));

  timers.forEach((t) => { if (t.unref) t.unref(); });

  // ---- 指示66-2：文化祭の部屋 ----
  /**
   * 人を部屋から外す（文化祭の「席を空ける」と、係の「外す」）。
   * 外された本人にだけ room:kicked を届ける。**だれを外したかは、残った人に知らせない**（見本 F14）。
   * 外したあとは、ほかの経路と同じ settleAfterMemberGone を通す（落とし穴17）
   */
  /**
   * 指示75 2-9：入退室の記録（文化祭の部屋の遊ぶ人だけ・TV はのぞく）。記録に失敗しても進行は止めない
   */
  const PRESENCE_OF_REASON = { fes_staff: 'kick', fes_wait: 'kick_wait', fes_idle: 'idle', fes_gone: 'gone' };
  function logPresence(room, m, kind) {
    if (!fesStore || !fesStore.logPresence || !room || !room.fes || !m || m.role === ROLE_BIGSCREEN) return;
    try { fesStore.logPresence(room.code, m.name, kind); } catch (e) { console.error('[realtime] 入退室の記録で例外:', e); }
  }
  function removeMember(room, memberId, reason, extra) {
    const target = room.members.get(memberId);
    if (!target) return false;
    logPresence(room, target, PRESENCE_OF_REASON[reason] || 'kick');
    // 指示74：「つながっていない」にされたあとも生きている socket にも知らせる（2分たって外された人が、止まった画面のままにならない）
    detachMember(room, target.id, Object.assign({ by: null, reason: reason || 'fes' }, extra || {}));
    room.members.delete(target.id);
    if (room.fes) { room.fes.votes.delete(target.id); room.fes.cont.delete(target.id); room.fes.hidden.delete(target.id); }
    if (!connectedMembers(room).length) room.emptySince = Date.now();
    settleAfterMemberGone(room);
    return true;
  }
  const fesApi = {
    startGameNow: (room, payload) => startGameNow(room, payload),
    clearGameState: (room) => clearGameState(room),
    driverStateOf: (room) => driverStateOf(room),
    removeMember: (room, id, reason) => removeMember(room, id, reason)
  };
  /** 文化祭の部屋の今を配る：部屋の知らせ（全員）と、本人だけのもの（自分の投票・むずかしさ） */
  /**
   * 客観検査 G2（2026-11-05）：係が隠した人の名前を、動いているゲームの名前の表（w.names）にも効かせる。
   * 部屋の名簿（publicSnapshot）は ●●● にしていたが、ゲームの進行役は始める時に元の名前を写して
   * ゲーム中・結果の TV とスマホへ配っていた。始めた直後と、隠す／もどすたびに呼ぶ。
   * もどす時は部屋の名前（m.name）から戻す。部屋にいない人（抜けた人）の名前は書きかえない
   */
  function syncHiddenNames(room) {
    if (!room || !room.fes) return false;
    const w = driverStateOf(room);
    if (!w || !w.names) return false;
    let changed = false;
    Object.keys(w.names).forEach((id) => {
      const m = room.members.get(id);
      const want = room.fes.hidden.has(id) ? '●●●' : (m ? m.name : w.names[id]);
      if (w.names[id] !== want) { w.names[id] = want; changed = true; }
    });
    return changed;
  }
  function pushFes(room) {
    broadcast(room);
    for (const m of room.members.values()) {
      if (m.connected) emitPrivate(room, m.id, 'fes:you', FesRoom.privateFor(room, m.id));
    }
  }
  /**
   * 指示68-T 二の束6：回ごとの記録。結果になった時に1つ残し（名前・memberId は入れない）、次の待合になった時に時刻を足す。
   * 記録に失敗しても、流れは止めない
   */
  function fesOnPhase(room, prev, phase, now) {
    if (!fesStore || !fesStore.recordRound) return;
    const f = room.fes;
    try {
      if (phase === FesRoom.PHASE.RESULT && f.played) {
        f.roundRecId = fesStore.recordRound({ room: room.code, round: f.played.round, mode: f.played.mode, players: f.played.ids.length,
          lobbyAt: f.lobbyAt, startAt: f.startAt, resultAt: now, detail: FesRoom.roundDetail(room, f.played.mode), ver: APP_VERSION.VERSION }, now);
      } else if (phase === FesRoom.PHASE.LOBBY && f.roundRecId != null) {
        fesStore.nextRound(f.roundRecId, now);
        f.roundRecId = null;
      }
    } catch (e) { console.error('[realtime] 回ごとの記録で例外:', e); }
  }
  /** 係の入／切を入れ物から読む（無ければ空＝はじめの値） */
  function fesSwitches() {
    if (!fesStore || !fesStore.gameSwitches) return {};
    try { return fesStore.gameSwitches(); } catch (e) { console.error('[realtime] 入／切を読めません:', e); return {}; }
  }
  /** 係の画面に出すもの：元の名前（隠した人も）・つながっているか・押し忘れの数 */
  function staffView(room) {
    return {
      code: room.code,
      games: FesRoom.switchesFor(room.fes),   // 指示68-T 二の束1：係の入／切
      members: Array.from(room.members.values()).filter((m) => m.role !== ROLE_BIGSCREEN)
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((m) => ({ id: m.id, name: m.name, connected: m.connected, hidden: room.fes.hidden.has(m.id),
          miss: m.fesMiss || 0, playing: m.role === 'player' })),
      tv: Array.from(room.members.values()).filter((m) => m.role === ROLE_BIGSCREEN && m.connected).length,
      fes: FesRoom.publicView(room, Date.now())
    };
  }
  function pushStaff(room) { lagMark(io.to('fesstaff:' + room.code), 'fes:staff'); io.to('fesstaff:' + room.code).emit('fes:staff', staffView(room)); }
  /** いまの文化祭の部屋（/fes が飛ばす先。作り直したら新しい方） */
  function currentFesRoom() {
    let best = null;
    for (const room of store.rooms.values()) {
      if (room.fes && (!best || room.fes.createdAt > best.fes.createdAt)) best = room;
    }
    return best;
  }
  // 指示80：部屋を作ってよい人の決まり（host-gate.js）。部屋のあるほかのゲームも、同じ物を使う（io.hostGate）
  io.hostGate = opts.hostGate || createHostGate({ db });
  const hostDoor = io.hostGate.game('atsumare', {
    rooms: () => Array.from(store.rooms.values()).filter((r) => !r.fes),   // 文化祭の部屋は係が作る。数に入れない
    owner: (r) => r.ownerUserId,
    empty: (r) => !connectedMembers(r).length,
    close: (r) => { io.to('room:' + r.code).emit('room:closed', { by: null }); store.delete(r.code); }
  });
  io.fesCurrentCode = () => { const r = currentFesRoom(); return r ? r.code : null; };
  io.fesStore = fesStore;
  io.fesRoleOf = fesRoleOf;
  // 指示69：TV の切りかえ（tvs-routes.js）が「いまゲーム中か」を読むだけの口。進行には何もしない
  io.fesPhase = () => { const r = currentFesRoom(); return r ? r.fes.phase : null; };

  /**
   * ゲームを始める（指示66-2 で wolf:start から切り出した）。
   * 進行役の端末（wolf:start）と、文化祭の部屋のサーバーの進行役（fes-room.js）の両方がここを通る——
   * 3-2-1 のずらし・準備OK の片付け・合図の順番を、2か所に書かない（落とし穴1）。
   * onStarted は、始まった直後・合図と盤を配る前に呼ぶ（wolf:start はここで返事を返す）
   */
  function startGameNow(room, payload, onStarted) {
    if (driverOf(room)) return { ok: false, error: 'already_started', message: 'もう始まっています' };
    const gameId = (payload && payload.game) || 'wolfrole';
    const entry = GAME_DRIVERS[gameId];
    if (!entry) return { ok: false, error: 'unknown_game', message: 'そのゲームには対応していません' };
    /**
     * 指示63 第4部：**始める処理の中から、先に盤を配らせない。**
     * 爆弾解除は問題バンクの説明文がその場でそろうので、startGame の中で
     * notify（＝盤を全員へ）まで済ませていた。すると**3-2-1 の合図より先に盤が届き**、
     * 手元はまだ数字が無いまま盤を描いて吹き出しを出していた（指示62・1-3 が残っていた。
     * flow-walk の再通しで、最後に準備OKを押した参加者に出た）。
     * 締め切りも 3-2-1 のぶんずらす前の値で一度配られていた。
     * ここで同期に呼ばれた notify は捨てる——直後に、ずらした状態を合図のあとで必ず配る（pushWolfState）。
     * あとから非同期に来る notify（AIの説明文が遅れてそろった時など）は、そのまま通す
     */
    let 始めている最中 = true;
    const ctx = Object.assign({}, driverContext(), { notify: (r) => { if (!始めている最中) pushWolfState(r); } });
    let res;
    try { res = entry.driver.startGame(room, payload || {}, ctx); } finally { 始めている最中 = false; }
    if (!res.ok) return res;
    // 客観検査 G2：文化祭で係が隠した人は、ゲームの名前の表でも ●●●（始める前に隠した時）
    syncHiddenNames(room);
    // 指示63 第4部：数えている間は始まっていない。持ち時間は0になった瞬間から減る
    if (countdownMs > 0) {
      room.countdownUntil = Date.now() + countdownMs;
      const ws = driverStateOf(room);
      if (ws) shiftTimes(ws, countdownMs, 0);
    } else {
      room.countdownUntil = null;
    }
    // 第37弾：始まったら「準備OK」は役目を終える。
    // 残すと、再戦（待合に戻ってもう一度）の時に押していない人が押したことになる
    clearReady(room);
    if (onStarted) onStarted();
    // 第34弾 2-1：始まる合図。全員の端末に同じ放送が届いた瞬間から
    // 3-2-1を数えるので、そろって見える（ゲームの状態はその下に描かれて待つ）
    // 指示68-T 二の束5：0になるサーバーの時刻も添える。受けた端末は残りから数える（遅れて受けた TV も、ほかと同じ時刻に0になる）
    lagMark(io.to('room:' + room.code), 'room:countdown');
    io.to('room:' + room.code).emit('room:countdown', { seconds: COUNTDOWN_SECONDS, endsAt: room.countdownUntil || null, now: Date.now() });
    pushWolfState(room);
    return { ok: true };
  }

  io.on('connection', (socket) => {
    // 指示68-1：いまの版を知らせる。古い画面のままの端末は、待合にいる時だけ読み込み直す（public/js/version.js が1か所）
    // 11/7 の検査の準備 7・6：検査のための記録が入っている時だけ、端末に知らせる（入っていなければ今までと同じ形）
    socket.emit('app:version', probeFlags ? { v: APP_VERSION.VERSION, probe: probeFlags } : { v: APP_VERSION.VERSION });
    // このsocketがどの部屋の誰なのか。join/create が成功した時に埋まる
    socket.data.roomCode = null;
    socket.data.memberId = null;

    function currentRoom() {
      return socket.data.roomCode ? store.get(socket.data.roomCode) : null;
    }
    function currentMember() {
      const room = currentRoom();
      return room && socket.data.memberId ? room.members.get(socket.data.memberId) : null;
    }
    function fail(cb, code, message) {
      if (typeof cb === 'function') cb({ ok: false, error: code, message });
    }

    function attachMember(room, member) {
      socket.data.roomCode = room.code;
      socket.data.memberId = member.id;
      member.socketId = socket.id;
      member.connected = true;
      member.lastSeen = Date.now();
      room.emptySince = null;
      socket.join('room:' + room.code);
    }

    /**
     * 指示74：**通信が生きている socket から何か届いたら、その人を「つながっている」にもどす**（ここ1か所）。
     *
     * スマホで別のアプリに切りかえると JS が止まり、25秒 hb:pong が無いので markDisconnected
     *（connected=false・socketId=null）になる。でも通信そのものは socket.io の ping の時間までは残る。
     * もどってきた端末の socket は、socket.data に部屋と memberId を持ったままなので、
     * ここで socketId をこの socket に戻して、いまの全部を送り直す（入り直しと同じ形・resendAll）。
     * 同じ人が別の socket（タブ・つなぎ直し）で生きている時は、そちらを正とする（古い socket で取り返さない）。
     * 返すのは 'none'（部屋の人ではない）／'gone'（名簿から外されていた）／'other'／'here'／'back'
     */
    function reviveIfAway() {
      const room = currentRoom();
      if (!room) return 'none';
      const me = currentMember();
      if (!me) {
        // 名簿から外されたあと（文化祭で2分たった）。部屋の流れから外して、入る画面へ（案A・くまくん 11/6）
        if (!room.fes) return 'none';
        socket.leave('room:' + room.code);
        socket.data.roomCode = null;
        socket.data.memberId = null;
        socket.emit('room:kicked', { by: null, reason: 'fes_gone' });
        return 'gone';
      }
      if (me.socketId && me.socketId !== socket.id && io.sockets.sockets.get(me.socketId)) return 'other';
      me.lastSeen = Date.now();
      if (me.connected && me.socketId === socket.id) return 'here';
      comeBack(room, me);
      return 'back';
    }
    /** 指示74：もどる（socket が生きていた・room:here）。room:join の入り直しと同じ判断（満員なら「つぎの回」を待つ）を通す */
    function comeBack(room, me) {
      if (!me.connected) logPresence(room, me, 'back');   // 指示75 2-9
      if (room.fes) FesRoom.onReturn(room, me, Date.now());
      attachMember(room, me);
      ensureHost(room, 'join');
      refreshPairNote(room);
      resendAll(room, me);
    }
    // 入る・出る・作る は、それぞれの受け口が自分で決める（ここで先にもどすと、出る人をいったん戻してしまう）
    const NO_REVIVE = new Set(['room:join', 'room:create', 'room:leave', 'room:here', 'fes:create', 'fes:watch']);
    socket.use((packet, next) => {
      try { if (!NO_REVIVE.has(packet && packet[0])) reviveIfAway(); }
      catch (e) { console.error('[realtime] もどす処理で例外:', e); }
      next();
    });

    // ---- 第2部-1：部屋を作る（ログイン済みのアカウントだけ） ----
    socket.on('room:create', (payload, cb) => {
      // 指示80：先に名前を見る（だれでもホストできるので、TV に大きく出る名前をサーバーでも見る。長さは今までどおり端末が切る）
      const h = hostDoor.check(sessionOf(socket));
      if (!h.ok) return fail(cb, HOST_NO[h.why][0], HOST_NO[h.why][1]);
      const name = String((payload && payload.name) || '').trim().slice(0, 40);
      if (!name) return fail(cb, 'name_required', '名前を入力してください');
      if (NameFilter.check(name).reason === 'blocked') return fail(cb, 'name_blocked', 'いまの名前では部屋を作れません。設定で名前を変えてね');

      const room = store.create({ ownerUserId: h.userId, ownerUsername: payload && String(payload.username || '').slice(0, 40) });
      const member = {
        id: newId('m'),
        name,
        role: normalizeRole(payload && payload.role),
        socketId: null,
        connected: false,
        joinedAt: Date.now(),
        lastSeen: Date.now(),
        readyGame: null,  // 第37弾：ルールを読んで「準備OK」を押したゲームid
        userId: h.userId  // 作った本人だけはアカウントが紐づく
      };
      applyLook(member, payload && payload.look);
      room.members.set(member.id, member);
      attachMember(room, member);
      room.hostMemberId = member.id; // 作った端末が最初のホスト（オーナーとは別概念）

      if (typeof cb === 'function') {
        cb({ ok: true, code: room.code, memberId: member.id, room: publicSnapshot(room) });
      }
      broadcast(room);
    });

    // ---- 第32弾-A-3-2：入る前に、その部屋を軽く覗く ----
    // 「部屋に入る」画面で、何のゲームの部屋なのかを先に出すため。
    // コードを当てずっぽうで入れた人に名簿まで見せる必要は無いので、
    // 返すのは「あるかどうか・何のゲームか・何人いるか・始まっているか」だけにする。
    socket.on('room:peek', (payload, cb) => {
      if (typeof cb !== 'function') return;
      const room = store.get(payload && payload.code);
      if (!room) return cb({ ok: false, error: 'room_not_found' });
      const res = {
        ok: true,
        code: room.code,
        game: (room.state && room.state.game) || null,
        phase: (room.state && room.state.phase) || 'lobby',
        playerCount: playerMembers(room).length,
        // 指示66-2：文化祭の部屋なら、入る画面を「名前とむずかしさ」にする（F2）
        fes: !!room.fes
      };
      // 第35弾A：「部屋」ボタンの在室判定用。memberId を添えて覗くと、
      // 部屋があるかどうかに加えて「自分がまだ名簿にいるか」も返す。
      // 在室判定は端末の記憶ではなく、必ずこの返事で決める（サーバーが権威）
      if (payload && payload.memberId) {
        res.you = room.members.has(payload.memberId);
        // 指示63 2-1：出ていった人として、いま同じ人で戻れるか（棚の「さっきの部屋にもどる」の判断）
        res.canReturn = !res.you && !!(room.left && room.left.has(payload.memberId)) && canReturnNow(room);
        // 第41弾 2-1-2：**進行役かどうかもサーバーが答える。**
        // 開き直した直後の端末は名簿（room）を持っていないので、
        // 手元では判断できない。判断できないことを聞かせない
        res.host = room.hostMemberId === payload.memberId;
      }
      cb(res);
    });

    // ---- 第2部-2：部屋に入る（ログイン不要。コード＋名前だけ） ----
    socket.on('room:join', (payload, cb) => {
      const room = store.get(payload && payload.code);
      if (!room) return fail(cb, 'room_not_found', 'その部屋コードは見つかりません');
      let name = String((payload && payload.name) || '').trim();
      if (!name) return fail(cb, 'name_required', '名前を入力してください');

      // 同じ端末が入り直した時は、前のメンバーとして復帰する（再接続で別人が増えないように）
      const rejoinId = payload && payload.memberId;
      let member = rejoinId ? room.members.get(rejoinId) : null;
      let isNew = false;   // 指示75 2-9：新しく入った人（入退室の記録の「入った」）

      // 指示66-2：文化祭の部屋は、新しく入る人に門が3つある——名前の決まり（8字・使えない言葉）・むずかしさ・16人まで。
      // 入り直し（同じ memberId）は前の名前とむずかしさのまま通す。TV（大画面）は名前を出さないので見ない
      let fesDiff = null;
      // 指示74（案A・くまくん 11/6）：通信が切れて socket.io がつなぎ直した時の、自動の入り直し（rt-client.js の auto）。
      // その間に2分たって名簿から外されていたら、新しい人として黙って入れ直さない。入る画面へ（socket が生きていた時の room:here と同じ形）
      if (room.fes && !member && rejoinId && payload.auto && normalizeRole(payload.role) !== ROLE_BIGSCREEN) {
        return fail(cb, 'fes_gone', 'しばらく はなれていたので、もう一度 入ってね');
      }
      // 指示75 1-4（A15）：端末の札（dev・その端末のブラウザに1つ・rt-client.js）。**名簿の外に出さない**（publicSnapshot に入れない）。
      // 「入る」の返事が届く前に読み込み直すと、端末はまだ memberId を覚えていない。同じ端末なら、前の席にもどる
      //（それまでは新しい人「ふう②」になり、前の席が帰った人を外すまでの2分残って、同じ人が2人に見えた）
      const dev = payload && typeof payload.dev === 'string' && payload.dev ? payload.dev.slice(0, 64) : null;
      let sameDevice = false;
      if (room.fes && !member && dev && !payload.auto && normalizeRole(payload.role) !== ROLE_BIGSCREEN) {
        member = Array.from(room.members.values()).find((m) => m.dev === dev && m.role !== ROLE_BIGSCREEN) || null;
        sameDevice = !!member;
      }
      // 同じ端末で名前を変えて入り直した：新しい名前にも名前の決まり（使えない言葉・8字）を通す
      if (sameDevice && name !== member.name) {
        const c = NameFilter.check(name);
        if (!c.ok) return fail(cb, 'name_' + c.reason, c.reason === 'long' ? '名前は8字までです' : 'この名前は使えません。ほかの名前にしてね');
        name = NameFilter.dedupe(c.name, Array.from(room.members.values()).filter((m) => m !== member).map((m) => m.name));
        if (FesRoom.diffOf(payload.diff)) member.fesDiff = FesRoom.diffOf(payload.diff);
      }
      if (room.fes && !member && normalizeRole(payload && payload.role) !== ROLE_BIGSCREEN) {
        const c = NameFilter.check(name);
        // 指示75 1-6：係が長押しの「外す」でしばらく入れなくした人（同じ端末か同じ名前）。責めない言い方で、のこりを返す
        const waitMs = FesRoom.waitLeft(room, dev, c.ok ? c.name : name, Date.now());
        if (waitMs > 0) {
          if (typeof cb === 'function') cb({ ok: false, error: 'fes_wait', message: 'しばらくしてから入れます', waitMs });
          return;
        }
        // 入力された名前は、はじいたものも残す（1か月で消える・見られるのはくまくんだけ）
        if (fesStore) { try { fesStore.logName(room.code, name, !c.ok, c.reason); } catch (e) { console.error('[realtime] 名前の記録で例外:', e); } }
        if (!c.ok) {
          return fail(cb, 'name_' + c.reason, c.reason === 'long' ? '名前は8字までです' : 'この名前は使えません。ほかの名前にしてね');
        }
        if (!FesRoom.diffOf(payload && payload.diff)) return fail(cb, 'diff_required', 'むずかしさを えらんでね');
        // 2026-11-01 F2：切れてから30秒の人の席も、空いていない席として数える（fes-room.js の seats）
        const live = FesRoom.seats(room, Date.now());
        // 指示66-3：予約の人のために取っておいている席も、空いていない席として数える（予約した本人は、自分の token で入れる）
        const reserveToken = payload && payload.reserve ? String(payload.reserve) : null;
        if (live + FesRoom.held(room, reserveToken, Date.now()) >= FesRoom.ROOM_MAX) {
          logPresence(room, { name: c.name, role: 'player' }, 'full');   // 指示75 2-9：満員で断られた
          return fail(cb, 'room_full', '満員です（16人まで）。つぎの回をまってね');
        }
        if (reserveToken) FesRoom.unreserve(room, reserveToken);
        // 同じ名前が2人いたら、2人目は自動で「ふう②」（見本 F2）
        name = NameFilter.dedupe(c.name, Array.from(room.members.values()).map((m) => m.name));
        fesDiff = FesRoom.diffOf(payload.diff);
      }
      // 指示63 2-1：出ていった人が、同じ memberId で戻ってきた（待合と決着のあいだだけ）
      const 戻り = (!member && rejoinId && room.left && room.left.has(rejoinId) && canReturnNow(room))
        ? room.left.get(rejoinId) : null;
      // 第24弾-3：memberId を持っていない入り直し（ページを読み込み直した、
      // 一度出てからコードを入れ直した、など）でも、同じ名前の人が2人に増えないようにする。
      // 切れている同名の枠があれば、それをそのまま引き継ぐ。
      // つながったままの同名は「別人が同じ名前で入ってきた」なので、増やす方が正しい。
      if (!member && !戻り) {
        member = Array.from(room.members.values()).find(
          (m) => !m.connected && m.name === name
        ) || null;
      }
      // 2026-10-31：入る返事が届かなかった TV が、同じつなぎのまま memberId なしで入り直した（index.html fesTvWatch）。
      // サーバーは1回目で席を作っているので、そのままだと TV の席が2つになる（tools/fes-tv-first.js --drop-join で見た）。
      // 同じつなぎ（socket）の TV の古い席を消す。別のつなぎの TV（2台目）は消さない
      if (!member && !戻り && normalizeRole(payload && payload.role) === ROLE_BIGSCREEN) {
        Array.from(room.members.values())
          .filter((m) => m.role === ROLE_BIGSCREEN && m.socketId === socket.id)
          .forEach((m) => room.members.delete(m.id));
      }
      if (member) {
        if (!member.connected) logPresence(room, member, 'back');   // 指示75 2-9：もどった
        // 2026-11-01 F2（くまくんの答え）：30秒をすぎて戻った時に満員なら「つぎの回」として待合で待つ（締め出さない）。
        // 30秒の間と、いま遊んでいるゲームの中にいる人は、そのまま戻る（fes-room.js の onReturn）
        FesRoom.onReturn(room, member, Date.now());
        member.name = name;
        if (dev && room.fes) member.dev = dev;   // 指示75 1-4・1-6：端末の札（名簿の外に出さない）
        // 指示66-2：文化祭で「今回は入らなかった人」（waiting）は、入り直しても今回のゲームに入れない
        if (payload && payload.role && member.role !== 'waiting') member.role = normalizeRole(payload.role);
      } else {
        // 新しい枠が要る時だけ満員を見る（既存メンバーの復帰は満員でも締め出さない）。
        // 数えるのは「接続中のプレイヤー」＝いま同時に遊ぶ人数。名簿の枠数（切断中含む）で
        // 数えると、入れ替わりの切断枠が溜まった部屋で実人数が少なくても新規が弾かれる
        // （実機報告「QRが使えない」の真因・8/18修正）。
        // なお切断→新規→復帰の順で一時的に21人接続になり得るが、稀で自己制限的
        // （22人目の新規はここで止まる）なので許容する
        const liveCount = playerMembers(room).filter((m) => m.connected).length;
        if (liveCount >= ROOM_MAX_PLAYERS) {
          return fail(cb, 'room_full', '満員です（20人まで）');
        }
        member = {
          id: 戻り ? 戻り.id : newId('m'),
          name,
          role: normalizeRole((payload && payload.role) || (戻り && 戻り.role)),
          socketId: null,
          connected: false,
          joinedAt: 戻り ? 戻り.joinedAt : Date.now(),
          lastSeen: Date.now(),
          readyGame: null,  // 第37弾：あとから入った人は、必ず「まだ押していない」から始まる
          userId: sessionOf(socket).userId || null,
          dev: room.fes ? dev : null   // 指示75 1-4・1-6：端末の札（名簿の外に出さない）
        };
        room.members.set(member.id, member);
        isNew = true;
        if (戻り) room.left.delete(戻り.id);
        if (fesDiff) {
          member.fesDiff = fesDiff;
          member.fesMiss = 0;
          // ゲームの最中に入った人は、つぎの回から（いまのゲームの人数に数えない）
          const ph = room.fes.phase;
          if (ph === FesRoom.PHASE.PLAY || ph === FesRoom.PHASE.RESULT) { member.role = 'waiting'; member.fesBench = 'late'; }
        }
      }
      // 第42弾 門E6：**入り直しでも作り直しでも、姿はここ1か所で入れる**（落とし穴17）
      applyLook(member, (payload && payload.look) || (戻り && 戻り.look));
      if (isNew) logPresence(room, member, 'join');   // 指示75 2-9：入った
      attachMember(room, member);
      ensureHost(room, 'join'); // ホスト不在の部屋に入ったら、その人がホストになる
      refreshPairNote(room);    // 第32弾-E 第1部：顔ぶれが変わったら一言を作り直す

      if (typeof cb === 'function') {
        cb({ ok: true, code: room.code, memberId: member.id, room: publicSnapshot(room) });
      }
      // 第21弾：画面ロックなどで一度切れた人が戻ってきた時、
      // 自分の役職と今の局面をすぐ受け取れるようにする。
      // これが無いと、戻ってきても画面が止まったままになる。
      // 指示74：送り直しは resendAll の1か所（socket が生きていた時の「もどる」と同じ）
      resendAll(room, member);
    });

    // ---- 第37弾：ルールを読んで「準備OK」 ----
    // ホストがゲームを選ぶと、全員の画面にそのゲームのルールが出る。
    // 全員が押すまで始まらない（誰が押したかは、名前の横の✓で全員に見える）。
    // ここは「押した／取り消した」を預かるだけで、始めるかどうかは判断しない
    //（開始は今までどおり wolf:start の1本。経路を増やさない）。
    socket.on('room:ready', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (!room.state.game) return fail(cb, 'no_game', 'まだゲームが決まっていません');
      if (driverOf(room)) return fail(cb, 'already_started', 'もう始まっています');
      // 押したのが「いまのゲーム」に対してであることを、サーバー側で確かめる。
      // 端末が古いゲームのつもりで押していたら、それは準備できていない
      const want = (payload && payload.game) || room.state.game;
      if (want !== room.state.game) return fail(cb, 'stale_game', 'ゲームが変わりました');
      // 指示66-2：文化祭の部屋は、ルールと準備OK の段階のあいだだけ押せる
      if (room.fes && room.fes.phase !== FesRoom.PHASE.READY) return fail(cb, 'not_ready_time', 'いまは準備OK の時間ではありません');
      const ready = !(payload && payload.ready === false);
      me.readyGame = ready ? room.state.game : null;
      // 上限より多く押された時は、押した順に入る（fes-room.js の closeReady）
      me.readyAt = ready ? Date.now() : null;
      // 文化祭：全員そろったら のこり3秒（fes-room.js allReady）
      if (room.fes) FesRoom.allReady(room, Date.now());
      if (typeof cb === 'function') cb({ ok: true, ready, room: publicSnapshot(room) });
      broadcast(room);
    });

    /**
     * 第48弾 48-5：**ポーズ。** 席を外すための安全弁（本人の裁定 2026-09-14）。
     *
     * 押せるのは**進行役だけ**（部屋では）。参加者にも押せると、
     * 自分の番で止める抜け道がそのまま開く。
     * 大画面は `rtIsBigScreen` の端末なので、そもそも⚙にこの行が出ない。
     *
     * **もどせるのは、止めた本人か進行役。**（止めた人が寝落ちしても、
     * 進行役が戻せる。誰も戻せない部屋を作らない）
     */
    socket.on('room:pause', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (!driverOf(room)) return fail(cb, 'not_playing', 'まだ始まっていません');
      const on = !(payload && payload.on === false);
      if (on) {
        if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが止められます');
      } else if (room.hostMemberId !== me.id && room.pausedBy !== me.id) {
        return fail(cb, 'not_yours', '止めた人か、進行役だけがもどせます');
      }
      const 変わった = setPaused(room, on, me.id);
      if (typeof cb === 'function') cb({ ok: true, paused: isPaused(room) });
      if (変わった) broadcast(room);
    });

    // ---- 第2部-3：役割の変更（自動判定はあくまで初期値。最後は本人が選ぶ） ----
    socket.on('room:setRole', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      // 第32弾-E 第3部：ホストは、待機画面から他の人の表示モードも切り替えられる。
      // memberId を付けなければ今まで通り自分（既存の呼び出しに影響しない）
      let target = me;
      const targetId = payload && payload.memberId;
      if (targetId && targetId !== me.id) {
        if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが操作できます');
        target = room.members.get(targetId);
        if (!target) return fail(cb, 'member_not_found', 'その人は部屋にいません');
      }
      const 次の役割 = normalizeRole(payload && payload.role);
      // 指示47-2：**進行役のまま大画面にはなれない。** 先に誰かへ譲る。
      // 端末は譲ってから頼んでくるが、ここでも止める（状態の権威はサーバー・落とし穴14）
      if (次の役割 === ROLE_BIGSCREEN && room.hostMemberId === target.id) {
        return fail(cb, 'host_cannot_be_bigscreen',
          '大画面にする前に、進行役をだれかにゆずってください');
      }
      target.role = 次の役割;
      if (typeof cb === 'function') cb({ ok: true, role: target.role, room: publicSnapshot(room) });
      broadcast(room);
    });

    /**
     * 部屋にいる間に姿を変える（第42弾 門E6）。
     *
     * **これが無いと「変更が反映される」が成り立たない。**
     * 進行役はゲームを選びに棚へ戻るし、待合で待っている間に
     * アイコンを変える人はふつうにいる。入る時に一度送るだけでは、
     * 変えたのに名簿だけ古い、という形になる（落とし穴1の型）。
     *
     * 変えられるのは**自分の姿だけ**。他人の姿を書き換える口は作らない
     *（room:setRole は進行役が他人にも効くが、あれは部屋の運営。
     *   姿は本人のものなので、進行役でも触らせない）
     */
    socket.on('room:setLook', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      applyLook(me, (payload && payload.look) || null);
      if (typeof cb === 'function') cb({ ok: true, room: publicSnapshot(room) });
      broadcast(room);
    });

    // ---- 第3部-1：ホストを手で譲る ----
    socket.on('room:transferHost', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけがゆずれます');
      const targetId = payload && payload.memberId;
      const target = targetId ? room.members.get(targetId) : null;
      if (!target) return fail(cb, 'member_not_found', 'その人は部屋にいません');
      if (!target.connected) return fail(cb, 'member_offline', 'その人はいま接続していません');
      // 指示47-2：大画面は進行役にならない。手で譲る道からも入れない
      if (target.role === ROLE_BIGSCREEN) {
        return fail(cb, 'is_bigscreen', '大画面には進行役をゆずれません');
      }

      const prev = room.hostMemberId;
      room.hostMemberId = target.id;
      io.to('room:' + room.code).emit('room:hostChanged', {
        hostMemberId: target.id, reason: 'manual', previousHostMemberId: prev
      });
      if (typeof cb === 'function') cb({ ok: true, room: publicSnapshot(room) });
      broadcast(room);
    });

    // ---- 第3部-3：ハートビートの応答 ----
    // 指示68-4：時計合わせ。端末が「いまのサーバーの時刻」をたずねる（そろえて発射が、押した時刻をサーバーの時刻に直すため）。
    // どのゲームにも属さない1行の返事。部屋に入っていなくても答える（入る前に合わせておける）
    socket.on('clock:sync', (payload, cb) => { if (typeof cb === 'function') cb({ now: Date.now() }); });

    socket.on('hb:pong', () => {
      // lastSeen を直すのと「つながっている」にもどすのは、socket.use の reviveIfAway（指示74）。
      // ここで lastSeen だけ直すと、別の socket が正の時に古い socket が判定を延ばしてしまう
    });

    /**
     * 指示74：スマホが「いるよ」と知らせる（画面がまた見えた時・押して失敗した時。rt-client.js の here）。
     * 端末が覚えている code＋memberId で本人を確かめる（room:leave・room:join の入り直しと同じ信頼のしかた）。
     * いれば、いまの全部を送り直す。名簿にいなければ、文化祭は fes_gone（入る画面へ・案A）
     */
    socket.on('room:here', (payload, cb) => {
      const p = payload || {};
      const code = p.code || socket.data.roomCode;
      const room = code ? store.get(code) : null;
      if (!room) return fail(cb, 'room_not_found', '部屋がありません');
      const id = p.memberId || socket.data.memberId;
      const me = id ? room.members.get(id) : null;
      if (!me) {
        if (socket.data.roomCode === room.code) {
          socket.leave('room:' + room.code);
          socket.data.roomCode = null;
          socket.data.memberId = null;
        }
        return room.fes ? fail(cb, 'fes_gone', 'しばらく はなれていたので、もう一度 入ってね') : fail(cb, 'not_in_room', '部屋に入っていません');
      }
      // 同じ人が別の socket で生きている（タブを2つ開いた）：そちらを正とする
      if (me.connected && me.socketId && me.socketId !== socket.id && io.sockets.sockets.get(me.socketId)) {
        if (typeof cb === 'function') cb({ ok: true, other: true });
        return;
      }
      socket.data.roomCode = room.code;
      socket.data.memberId = me.id;
      const back = !(me.connected && me.socketId === socket.id);
      if (back) comeBack(room, me);
      else { me.lastSeen = Date.now(); resendAll(room, me, true); }
      if (typeof cb === 'function') cb({ ok: true, back });
    });

    // ---- 第4部：汎用の状態更新（ゲーム固有の中身はここに載せる） ----
    socket.on('room:setState', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが操作できます');
      const p = payload || {};
      // 第26弾-3：ゲームが変わった時と、明示的にやり直す時は前の進行を捨てる。
      // 同じゲームをもう一度遊ぶ時は game が変わらないので reset を見る
      const gameChanged = (p.game !== undefined && p.game !== room.state.game);
      if (gameChanged || p.reset) clearGameState(room);
      if (typeof p.phase === 'string') room.state.phase = p.phase;
      if (p.game !== undefined) room.state.game = p.game;
      if (p.data && typeof p.data === 'object') {
        room.state.data = Object.assign({}, room.state.data, p.data);
      }
      if (typeof cb === 'function') cb({ ok: true, room: publicSnapshot(room) });
      broadcast(room);
    });

    // ---- 第21弾 第7部：1人1台の進行（第24弾でワードウルフにも対応） ----
    // 進行・役職判定・勝敗判定はすべてサーバー側の進行役が持つ。
    //   人狼         … wolf-room.js     → wolf-logic.js
    //   ワードウルフ … wordwolf-room.js → wordwolf-logic.js（集計は wolf-logic）
    // 端末は「自分の情報を受け取って表示し、操作を送る」だけ。
    // イベント名は wolf: のままだが、中身は「その部屋のゲーム」に届く。
    socket.on('wolf:start', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが始められます');
      // 指示66-2：文化祭の部屋は、サーバーの進行役（fes-room.js）だけが始める
      if (room.fes) return fail(cb, 'fes_room', 'この部屋は自動で始まります');
      const res = startGameNow(room, payload);
      if (!res.ok) return fail(cb, res.error, res.message);
      if (typeof cb === 'function') cb({ ok: true, room: publicSnapshot(room) });
    });

    // 役職・お題の確認、夜の行動、投票の直前の行動。
    // targetId が無ければ「確認しただけ」。行動が無い人も必ずここを通るので、
    // 外からは誰が能力持ちか分からない。
    socket.on('wolf:act', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      const dr = room && driverOf(room);
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      // 指示76 2-15：部屋にはいるが、ゲームがもう終わった（3択に答えたのと同時に決着した）は「すれちがい」。
      // それまで not_in_room で返し、端末が「つなぎ直しています」を出して入り直しまでしていた
      if (!dr) return fail(cb, 'not_playing', 'いまは遊んでいません');
      // 第48弾 48-5：止まっている間は受け付けない。
      // **できていないのに ok を返さない**（落とし穴14）
      if (isPaused(room)) return fail(cb, 'paused', 'いまポーズ中です');
      // 指示63 第4部：3-2-1 の最中は、まだ始まっていない
      if (inCountdown(room)) return fail(cb, 'not_started', '3-2-1 のあとに始まります');
      // 第27弾-3：4つめの引数は payload まるごと。
      // targetId 1つでは足りない操作のあるゲームのため（もとは実物解除。指示68-1 で削除したが、渡し方は残す）。
      // 人狼・ワードウルフ・爆弾解除は受け取っても使わない（無視するだけ）。
      const res = dr.submitAction(room, me.id, (payload && payload.targetId) || null, payload);
      if (!res.ok) return fail(cb, res.error, 'いまはその操作ができません');
      /**
       * 第48弾 48-4：**「挑戦した」のか「見ただけ」なのかを、返事に残す。**
       *
       * クイズ解除で先に脱落した人が端子を押すと、進行役は
       * `{ ok:true, peek:true }` を返す（挑戦ではなく、その1本の答えを見るだけ）。
       * ここで `{ ok:true }` に潰すと、端末には
       * 「押せた」としか伝わらず、**できていないのに ok を返す**のに近い形になる
       * （落とし穴14の親戚）。中身そのものは privateFor で届く
       */
      if (typeof cb === 'function') cb({ ok: true, peek: !!res.peek });
      if (res.allDone) dr.advance(room);
      pushWolfState(room);
    });

    socket.on('wolf:vote', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      const dr = room && driverOf(room);
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      // 指示76 2-15：部屋にはいるが、ゲームがもう終わった（3択に答えたのと同時に決着した）は「すれちがい」。
      // それまで not_in_room で返し、端末が「つなぎ直しています」を出して入り直しまでしていた
      if (!dr) return fail(cb, 'not_playing', 'いまは遊んでいません');
      // 第48弾 48-5：止まっている間は受け付けない。
      // **できていないのに ok を返さない**（落とし穴14）
      if (isPaused(room)) return fail(cb, 'paused', 'いまポーズ中です');
      // 指示63 第4部：3-2-1 の最中は、まだ始まっていない
      if (inCountdown(room)) return fail(cb, 'not_started', '3-2-1 のあとに始まります');
      const res = dr.submitVote(room, me.id, (payload && payload.targetId) || null, payload);
      if (!res.ok) return fail(cb, res.error, 'いまは投票できません');
      // 第27弾-3：実物解除は「いま当たったか外れたか」をその場で返す
      // （画面が音と演出をすぐ出せるように）。他のゲームは ok だけ見ている
      if (typeof cb === 'function') cb({ ok: true, solved: !!res.solved, miss: !!res.miss, note: res.note || null });
      if (res.allDone) dr.advance(room);
      pushWolfState(room);
    });

    /**
     * 指示58 2-3：**試合の途中で、進行役がゲームの設定を変える。**
     *
     * それまで設定は `wolf:start` の payload でしか届かず（始まっていれば already_started）、
     * 試合中に変えても「次のゲームから」にしかならなかった。
     * 中身は進行役（updateOptions を持つものだけ）に素通しする——
     * **ここに層の意味を入れない**（落とし穴22：共通の芯に入れる前に、全ゲームで同じ意味か）。
     * 持っていない進行役には `not_supported` を返す（黙って ok にしない・落とし穴14）。
     * 進行役だけが送れる：部屋では進行役の設定が全員に効く
     */
    socket.on('game:options', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      const dr = room && driverOf(room);
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが変えられます');
      if (!dr) return fail(cb, 'not_started', 'まだ始まっていません');
      if (typeof dr.updateOptions !== 'function') {
        return fail(cb, 'not_supported', '次のゲームから効きます');
      }
      const res = dr.updateOptions(room, payload || {});
      if (!res || !res.ok) return fail(cb, (res && res.error) || 'bad_options', '変えられませんでした');
      if (typeof cb === 'function') cb(Object.assign({}, res, { ok: true }));
      pushWolfState(room);
    });

    // 作戦会議・話し合いを終える、結果を見終わる、はホストが進める
    socket.on('wolf:next', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      const dr = room && driverOf(room);
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      // 指示76 2-15：部屋にはいるが、ゲームがもう終わった（3択に答えたのと同時に決着した）は「すれちがい」。
      // それまで not_in_room で返し、端末が「つなぎ直しています」を出して入り直しまでしていた
      if (!dr) return fail(cb, 'not_playing', 'いまは遊んでいません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが進められます');
      // 第48弾 48-5：止まっている間は進めない（落とし穴14）
      if (isPaused(room)) return fail(cb, 'paused', 'いまポーズ中です');
      if (inCountdown(room)) return fail(cb, 'not_started', '3-2-1 のあとに始まります');
      dr.advance(room);
      if (typeof cb === 'function') cb({ ok: true });
      pushWolfState(room);
    });

    // ---- 第24弾-3-5：ホストが終了したら、部屋ごと終わらせる ----
    // ホストの端末だけ終了して、他の人が置き去りになっていた。
    // 部屋にいる全員に伝えてから部屋を畳む。
    socket.on('room:close', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが終了できます');
      io.to('room:' + room.code).emit('room:closed', { by: me.name });
      store.delete(room.code);
      if (typeof cb === 'function') cb({ ok: true });
    });

    // ---- 第32弾-B-1：メンバー管理。進行役が、その人を部屋から出す ----
    // 出された人には理由を伝えて、黙って画面が固まらないようにする。
    // 自分は出せない（進行役がいなくなると、誰も進められなくなる）。
    socket.on('room:kick', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが操作できます');
      const targetId = payload && payload.memberId;
      const target = targetId ? room.members.get(targetId) : null;
      if (!target) return fail(cb, 'member_not_found', 'その人は部屋にいません');
      if (target.id === me.id) return fail(cb, 'cannot_kick_self', '自分は出せません');

      // 指示74：生きている socket 全部に（文化祭の removeMember と同じ1か所）
      detachMember(room, target.id, { by: me.name });
      room.members.delete(target.id);
      // 第35弾B：出されたことを残った人に言葉で伝える（出された本人には room:kicked が届く）
      io.to('room:' + room.code).emit('room:memberGone', { name: target.name, reason: 'kick' });
      ensureHost(room, 'kick');
      if (!connectedMembers(room).length) room.emptySince = Date.now();
      if (typeof cb === 'function') cb({ ok: true, room: publicSnapshot(room) });
      // 出した人が最後の待ち相手だったら、残った人の待ちをここで解く（第35弾B）
      settleAfterMemberGone(room);
    });

    socket.on('room:leave', (payload, cb) => {
      let room = currentRoom();
      let me = currentMember();
      // 第35弾A：スリープ復帰などでsocketがつなぎ直ると、socket.data の部屋の印は空になる。
      // その状態で「部屋を出る」と、今までは ok と返すのに名簿から消えない嘘の応答だった。
      // 端末が覚えている code+memberId で本人の枠を確かめて出す。
      // memberId は推測できない乱数で、room:join の入り直しと同じ信頼モデル。
      if ((!room || !me) && payload && payload.code && payload.memberId) {
        const r2 = store.get(payload.code);
        const m2 = r2 ? r2.members.get(payload.memberId) : null;
        if (r2 && m2) { room = r2; me = m2; }
      }
      if (room && me) {
        logPresence(room, me, 'leave');   // 指示75 2-9：出た
        keepLeft(room, me);   // 指示63 2-1：同じ人として戻れるように、消す前に控えへ写す
        room.members.delete(me.id);
        socket.leave('room:' + room.code);
        // 第35弾B：抜けたことを残った人に言葉で伝える（理由つき。kickと文言を分けるため）。
        // socket.leave の後に放送するので、抜けた本人には届かない
        io.to('room:' + room.code).emit('room:memberGone', { name: me.name, reason: 'leave' });
        ensureHost(room, 'leave');
        if (!connectedMembers(room).length) room.emptySince = Date.now();
        // 抜けた人が最後の待ち相手だったら、残った人の待ちをここで解く（第35弾B）
        settleAfterMemberGone(room);
      }
      socket.data.roomCode = null;
      socket.data.memberId = null;
      if (typeof cb === 'function') cb({ ok: true });
    });

    // ---- 指示66-2：文化祭の部屋 ----
    /** 係かどうか（'owner' くまくん／'staff' 先生／null）。部屋の進行役とは別のもの（ログインしたアカウントで決まる） */
    function staffRole() { return fesRoleOf(sessionOf(socket).userId); }
    function staffRoom(payload) {
      const room = store.get(payload && payload.code);
      return room && room.fes ? room : null;
    }

    // 係：文化祭の部屋を作る。作り直す時は、前の部屋を閉じてから（机のQRは /fes なので、作り直しても使える）
    socket.on('fes:create', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const old = currentFesRoom();
      if (old && !(payload && payload.recreate)) return fail(cb, 'exists', 'もう文化祭の部屋があります（' + old.code + '）');
      if (old) {
        io.to('room:' + old.code).emit('room:closed', { by: null, reason: 'fes_recreate' });
        store.delete(old.code);
      }
      const room = store.create({ ownerUserId: sessionOf(socket).userId, ownerUsername: null });
      room.hostMemberId = null;
      FesRoom.init(room, { times: fesTimes, enabled: fesSwitches(), onPhase: fesOnPhase });
      if (typeof cb === 'function') cb({ ok: true, code: room.code });
    });
    // 係：係の画面を開く（部屋の名簿には入らない＝TVにも名簿にも出ない）
    socket.on('fes:watch', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload) || currentFesRoom();
      if (!room) return fail(cb, 'no_room', '文化祭の部屋がありません');
      socket.join('room:' + room.code);
      socket.join('fesstaff:' + room.code);
      if (typeof cb === 'function') cb({ ok: true, role: staffRole(), room: publicSnapshot(room), staff: staffView(room) });
    });
    // 係：名前を隠す（●●● にして、TVの壁からも消す）／もどす
    socket.on('fes:hide', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload);
      const id = payload && payload.memberId;
      if (!room || !room.members.has(id)) return fail(cb, 'member_not_found', 'その人は部屋にいません');
      if (payload.hidden === false) room.fes.hidden.delete(id); else room.fes.hidden.add(id);
      if (typeof cb === 'function') cb({ ok: true });
      // 客観検査 G2：遊んでいる途中に隠す／もどすと、ゲームの知らせも配り直す
      if (syncHiddenNames(room)) pushWolfState(room);
      pushFes(room);
    });
    // 係：部屋から外す。**だれを外したかは、残った人に知らせない**
    socket.on('fes:kick', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload);
      // 指示75 1-6（くまくんの決め 7.A）：waitMs があれば、長押しの「外す」＝その間は同じ端末と同じ名前で入れない（30秒・1分・5分だけ）
      const waitMs = payload && payload.waitMs != null ? +payload.waitMs : 0;
      if (waitMs && FesRoom.WAIT_CHOICES.indexOf(waitMs) === -1) return fail(cb, 'bad_wait', '30秒・1分・5分 のどれかをえらんでね');
      const target = room && room.members.get(payload && payload.memberId);
      if (target && waitMs) FesRoom.addWait(room, target, waitMs, Date.now());
      if (!room || !removeMember(room, payload && payload.memberId, waitMs ? 'fes_wait' : 'fes_staff', waitMs ? { waitMs } : null)) return fail(cb, 'member_not_found', 'その人は部屋にいません');
      if (typeof cb === 'function') cb({ ok: true });
      pushFes(room);
    });
    // 指示68-T 二の束1：係（くまくんだけ）：ゲームごとの入／切（「テスト中を入れる」を置きかえた）。
    // 入れ物に覚えるので、部屋やサーバーを作り直しても戻らない。いつも2本以上は入
    // 指示68-T 三の束2：係（くまくんと先生）：待合の BGM の入／切（TV だけで鳴る・はじめは切）
    socket.on('fes:bgm', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload);
      if (!room) return fail(cb, 'no_room', '文化祭の部屋がありません');
      room.fes.bgm = !!(payload && payload.on);
      if (typeof cb === 'function') cb({ ok: true, on: room.fes.bgm });
      pushFes(room);
    });
    socket.on('fes:game', (payload, cb) => {
      if (staffRole() !== 'owner') return fail(cb, 'not_owner', 'くまくんのアカウントだけが変えられます');
      const room = staffRoom(payload);
      if (!room) return fail(cb, 'no_room', '文化祭の部屋がありません');
      const r = FesRoom.setGame(room.fes, payload && payload.mode, !(payload && payload.on === false));
      if (!r.ok) return fail(cb, r.error, r.message);
      if (fesStore) { try { fesStore.setGameSwitch(r.mode, r.on); } catch (e) { console.error('[realtime] 入／切の記録で例外:', e); } }
      if (typeof cb === 'function') cb({ ok: true, mode: r.mode, on: r.on });
      pushFes(room);
    });
    // 係：TVの端あわせ（ふちから内側へ何%縮めるか。0〜10）
    socket.on('fes:inset', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload);
      if (!room) return fail(cb, 'no_room', '文化祭の部屋がありません');
      const v = Number(payload && payload.inset);
      room.fes.inset = Math.max(0, Math.min(10, isFinite(v) ? Math.round(v * 2) / 2 : 0));
      if (typeof cb === 'function') cb({ ok: true, inset: room.fes.inset });
      pushFes(room);
    });
    // 係：一時停止／つづける。流れの締め切りを止め、ゲームの最中ならゲームのポーズ（48-5）も同じに止める
    socket.on('fes:pause', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload);
      if (!room) return fail(cb, 'no_room', '文化祭の部屋がありません');
      const on = !(payload && payload.on === false);
      FesRoom.pause(room, on, Date.now());
      if (driverOf(room)) setPaused(room, on, null);
      if (typeof cb === 'function') cb({ ok: true, paused: on });
      pushFes(room);
      if (driverOf(room)) pushWolfState(room);
    });
    // 係：この回をとばす（待合へもどす）
    socket.on('fes:skip', (payload, cb) => {
      if (!staffRole()) return fail(cb, 'not_staff', '係のアカウントでログインしてください');
      const room = staffRoom(payload);
      if (!room) return fail(cb, 'no_room', '文化祭の部屋がありません');
      if (isPaused(room)) setPaused(room, false);
      FesRoom.skip(room, Date.now(), fesApi);
      if (typeof cb === 'function') cb({ ok: true });
      pushFes(room);
    });
    // 投票。**一度入れたら変わらない。票の数はだれにも配らない**（自分の投票だけ本人へ）
    // 指示66-3：満員の時の予約（つぎの回に入る）。名前とむずかしさは、入る時にいつもの門を通る（ここでは見ない）
    // 指示71 追記1：予約には合い札（token）を付けて返す（端末が覚える）。つなぎ直した端末は resume に合い札を添えて、同じ予約にもどる。
    // 消えていたら reserve_gone（スマホは「順番が消えました。もう一度予約してね」）。取っておく間に「どうぞ」が出ていたら、もどった端末に送り直す
    socket.on('fes:reserve', (payload, cb) => {
      const room = store.get(payload && payload.code);
      if (!room || !room.fes) return fail(cb, 'room_not_found', 'その部屋コードは見つかりません');
      const now = Date.now();
      let e;
      if (payload && payload.resume) {
        e = FesRoom.resumeReserve(room, String(payload.resume), socket.id);
        if (!e) return fail(cb, 'reserve_gone', '順番が消えました。もう一度予約してね');
      } else {
        FesRoom.reserve(room, socket.id, now);
        e = room.fes.queue.filter((x) => x.socketId === socket.id)[0];
      }
      e.pos = room.fes.queue.indexOf(e) + 1;
      if (typeof cb === 'function') cb({ ok: true, pos: e.pos, token: e.token, etaMs: FesRoom.etaMs(room, now) });
      if (e.offerUntil > now) socket.emit('fes:turn', { code: room.code, token: e.token });
    });
    socket.on('fes:unreserve', (payload, cb) => {
      const room = store.get(payload && payload.code);
      if (room && room.fes) FesRoom.unreserve(room, socket.id);
      if (typeof cb === 'function') cb({ ok: true });
    });
    socket.on('fes:vote', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me || !room.fes) return fail(cb, 'not_in_room', '部屋に入っていません');
      const r = FesRoom.vote(room, me.id, payload && payload.mode);
      if (typeof cb === 'function') cb(r);
      if (r.ok) emitPrivate(room, me.id, 'fes:you', FesRoom.privateFor(room, me.id));
    });
    // 結果で「つづける」
    socket.on('fes:continue', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me || !room.fes) return fail(cb, 'not_in_room', '部屋に入っていません');
      const r = FesRoom.keepGoing(room, me.id);
      if (typeof cb === 'function') cb(r);
      if (r.ok) emitPrivate(room, me.id, 'fes:you', FesRoom.privateFor(room, me.id));
    });
    /**
     * 感想（★と「ひとこと」）。★は押した時点で送り、カードが開いている間に押し直したら上書きする。
     * 「やめた人」（F13）は部屋を出たあとに送るので、room:leave と同じく code＋memberId で本人を確かめる
     */
    socket.on('fes:feedback', (payload, cb) => {
      const p = payload || {};
      const room = store.get(p.code) || currentRoom();
      if (!room || !room.fes) return fail(cb, 'no_room', '部屋がありません');
      const memberId = p.memberId || socket.data.memberId;
      const m = room.members.get(memberId) || (room.left && room.left.get(memberId));
      if (!m) return fail(cb, 'not_in_room', '部屋にいた人だけが送れます');
      const round = p.round | 0;
      if (round < 1 || round > room.fes.round || !FesRoom.gameOf(p.mode)) return fail(cb, 'bad_round', 'その回はありません');
      const stars = p.stars == null ? null : (p.stars | 0);
      if (stars != null && (stars < 1 || stars > 5)) return fail(cb, 'bad_stars', '★は1〜5です');
      const text = p.text == null ? null : String(p.text).slice(0, 200);
      if (stars == null && text == null) return fail(cb, 'empty', '送るものがありません');
      if (!fesStore) return fail(cb, 'no_store', 'いまは送れません');
      try { fesStore.saveFeedback({ room: room.code, round, mode: p.mode, member: memberId, name: m.name, stars, text, ver: APP_VERSION.VERSION }); }
      catch (e) { console.error('[realtime] 感想の保存で例外:', e); return fail(cb, 'store_failed', 'いまは送れません'); }
      if (typeof cb === 'function') cb({ ok: true, stars, text: text != null });
    });

    // ---- 第32弾-E 第4部：リアクション ----
    // ゲームの進行に一切関係しない、一瞬の絵文字。サーバーは状態を持たず撒くだけ。
    // 連打で全員の画面が埋まらないよう、1人あたり0.5秒に1回まで
    socket.on('room:react', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      const emoji = String((payload && payload.emoji) || '');
      if (REACTION_EMOJI.indexOf(emoji) === -1) {
        return fail(cb, 'unknown_emoji', 'その絵文字は使えません');
      }
      const now = Date.now();
      if (me.lastReactAt && now - me.lastReactAt < 500) {
        if (typeof cb === 'function') cb({ ok: true, throttled: true });
        return;
      }
      me.lastReactAt = now;
      io.to('room:' + room.code).emit('room:reacted', { name: me.name, emoji });
      if (typeof cb === 'function') cb({ ok: true });
    });

    // ---- 第32弾-E 第5部：感謝を贈る ----
    // 勝敗と関係のない項目で、誰か1人に一言。届くのは本人にだけ（見せびらかさない）
    socket.on('room:thanks', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      const kind = THANKS_KINDS[payload && payload.kind] ? payload.kind : null;
      if (!kind) return fail(cb, 'unknown_kind', 'その項目はありません');
      const target = room.members.get(payload && payload.memberId);
      if (!target) return fail(cb, 'member_not_found', 'その人は部屋にいません');
      if (target.id === me.id) return fail(cb, 'cannot_thank_self', '自分には贈れません');
      emitPrivate(room, target.id, 'room:thanked', {
        from: me.name, kind, label: THANKS_KINDS[kind]
      });
      if (typeof cb === 'function') cb({ ok: true, toName: target.name });
    });

    // ---- 第32弾-E 第6部：アルバム ----
    // 写真は一番デリケートなデータ。約束：
    //   ・入れるのは本人の操作だけ（同意の確認は端末側で必ず挟む）
    //   ・サーバーはまとめて渡すまでの一時置き場。AIには一切渡さない
    //   ・ホストが「保存しました」と言うか、1時間さわられなければ消す
    socket.on('album:add', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      const photo = String((payload && payload.photo) || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(photo)) {
        return fail(cb, 'bad_photo', '写真の形式が読めません');
      }
      if (photo.length > 1.6 * 1024 * 1024) {
        return fail(cb, 'too_large', '写真が大きすぎて、送れませんでした');
      }
      let held = photo.length;
      for (const r of store.rooms.values()) if (r.album) r.album.photos.forEach((p) => { held += p.photo.length; });
      if (held > (opts.albumTotal || ALBUM_TOTAL)) return fail(cb, 'album_full', 'いまは写真をあずかれません。少し待ってから、もう一度ためしてください');
      room.album = room.album || { photos: new Map(), updatedAt: Date.now() };
      room.album.photos.set(me.id, { name: me.name, photo, at: Date.now() });
      room.album.updatedAt = Date.now();
      io.to('room:' + room.code).emit('album:update', albumStatus(room));
      if (typeof cb === 'function') cb({ ok: true, count: room.album.photos.size });
    });
    // 参加をやめる（自分の写真を箱から出す）
    socket.on('album:remove', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.album) {
        room.album.photos.delete(me.id);
        room.album.updatedAt = Date.now();
        if (!room.album.photos.size) delete room.album;
      }
      io.to('room:' + room.code).emit('album:update', albumStatus(room));
      if (typeof cb === 'function') cb({ ok: true });
    });
    // ホストがアルバムを受け取る。写真が全部入った自己完結の1枚（HTML）を渡す。
    // ここでは消さない。「受け取り始めた＝保存できた」ではないため。
    // 消すのは、ホストが「保存しました」を押した時（album:done）か、1時間の自動削除
    socket.on('album:get', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが受け取れます');
      const html = buildAlbumHtml(room);
      if (!html) return fail(cb, 'no_album', 'アルバムに写真がありません');
      if (typeof cb === 'function') cb({ ok: true, html, count: room.album.photos.size });
    });
    // ホストが保存を終えた（またはやめた）。ここで初めてサーバーから消す
    socket.on('album:done', (payload, cb) => {
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return fail(cb, 'not_in_room', '部屋に入っていません');
      if (room.hostMemberId !== me.id) return fail(cb, 'not_host', '進行役だけが操作できます');
      delete room.album;
      // 消したことは、はっきり全員に伝える
      io.to('room:' + room.code).emit('album:update', Object.assign(albumStatus(room), { cleared: true }));
      if (typeof cb === 'function') cb({ ok: true });
    });

    // ---- 第3部-2：切断されたら即座に別の端末へ引き継ぐ ----
    socket.on('disconnect', () => {
      // 指示71 追記1：予約したまま切れた端末の予約は、すぐには消さない（60秒は順番を取っておく・fes-room.js goneReserve）。
      // それまでは消していたので、つなぎ直したスマホは「予約しました」のまま、順番だけが消えていた
      eachRoom('予約の片づけ', (r) => { if (r.fes && r.fes.queue && r.fes.queue.length) FesRoom.goneReserve(r, socket.id, Date.now()); });
      const room = currentRoom();
      const me = currentMember();
      if (!room || !me) return;
      // 同じメンバーが別のsocketで入り直している場合は、古い切断で状態を壊さない
      if (me.socketId && me.socketId !== socket.id) return;
      markDisconnected(me, room);
    });
  });

  io.stopTimers = () => timers.forEach((t) => clearInterval(t));
  io.store = store;
  return io;
}

module.exports = {
  CLOCK_KINDS,
  attachRealtime,
  RoomStore,
  publicSnapshot,
  playerMembers,
  pickNextHost,
  ROOM_MAX_PLAYERS,
  // 第35弾：監査の正本（tests/inventory.js）がゲーム一覧を自動導出するために公開。
  // 手書きの一覧は登録漏れの温床になる（落とし穴4）ので、必ずここから引く
  GAME_DRIVERS,
  // 第32弾-E：アルバムのHTML生成（server.js の受け渡しルートが使う）と、
  // リアクション絵文字の一覧（端末側と食い違っていないかテストが見張る）
  buildAlbumHtml,
  albumStatus,
  REACTION_EMOJI,
  THANKS_KINDS,
  randomCode,
  CODE_ALPHABET,
  CODE_LENGTH,
  ROLE_PLAYER,
  ROLE_BIGSCREEN,
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_TIMEOUT_MS
};
