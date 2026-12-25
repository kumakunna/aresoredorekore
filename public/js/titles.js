// titles.js — 称号（アイコンと二つ名）の目録と、獲得条件の判定。
//
// 二つ名は3つのパーツでできている：はじめの言葉 ＋ 接続詞 ＋ 終わりの言葉。
// 初期状態は全員「はじめ」＋「の」＋「一歩」＝「はじめの一歩」。
//
// 勝敗ではなく「何をやったか」を讃える仕組みなので、条件は勝ち負けだけでなく
// 役職の仕事ぶり・遊んだ回数・遊び方の広さも見る。
//
// カセットを足す時にここだけを触れば済むようにしてある：
//   1. STAT_SHAPE に、そのカセットのカウンタを足す
//   2. CATALOG に cassette: 'そのカセットのid' のパーツを足す
// 画面もサーバーも判定はここを呼ぶだけなので、条件が2か所に散らない。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TitleLogic = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 二つ名のパーツの種類。並べる順がそのまま名乗りの順になる
  var PARTS = ['first', 'joiner', 'last'];

  // カセットごとの、ためていく数字。
  // 「一度でもやったか」で足りるものも数で持つ（1以上かで見るだけ）。
  var STAT_SHAPE = {
    jinro: {
      plays: 0,             // 人狼カセットを遊んだ回数（ワードウルフも含む）
      wordwolfPlays: 0,     // うち、ワードウルフ
      wins: 0,              // 勝った回数
      villageWins: 0,       // 村人側で勝った
      wolfWins: 0,          // 人狼側で勝った
      foxWins: 0,           // 妖狐で勝った
      correctVotes: 0,      // 投票でウルフ・人狼を正しく当てた
      runoffComeback: 0,    // 決選投票で逆転勝利に貢献した
      wolfEscapes: 0,       // 人狼側で、当てられずに逃げ切った
      seerHits: 0,          // 占った相手が人狼だった
      knightSaves: 0,       // 騎士として護衛に成功した
      foxSolo: 0,           // 妖狐として単独勝利した
      loversSurvived: 0,    // 恋人として2人で生き残った
      madmanHidden: 0,      // 狂人として正体がバレずに終わった
      wordwolfEscapes: 0,   // ワードウルフで、当てられずに逃げ切った
      tricks: 0,            // のぞき見役・まきこみ役として相手を欺いた
      mediumHits: 0         // 霊媒師として的中させた
    },
    aresore: {
      plays: 0,             // 遊んだ回数
      wins: 0,              // 勝った回数
      oneHintGiven: 0,      // 出題者として、最初のヒントだけで当てさせた
      sealedSuccess: 0,     // 封印ワード縛りでも当てさせた
      survivalWins: 0,      // サバイバルで優勝した
      normalPlays: 0,       // 通常プレイを遊んだ
      sealedPlays: 0,       // 封印ワードを遊んだ
      survivalPlays: 0,     // サバイバルを遊んだ
      normalWins: 0,
      sealedWins: 0,
      oneHintAnswered: 0,   // 正解者として、ヒント1つで当てた
      ownVoiceQuestions: 0, // AI読み上げを使わず、自分の声で出題した
      asGiver: 0,           // 出題者として出題した回数
      asAnswerer: 0,        // 正解者として正解した回数
      aiReadPlays: 0,       // AI読み上げモードで遊んだ回数
      comebackWins: 0       // 最下位候補から優勝した
    },
    // ---- 第32弾-B-2：新しい3カセットぶん ----
    // 数えられないカウンタは作らない。作ると「絶対に手に入らない称号」が
    // コレクション画面に永久に並ぶことになる（同時解除がまだ無いので、その分は入れていない）。
    bakudan: {
      plays: 0,             // 爆弾解除カセットを遊んだ回数
      wins: 0,              // 解除に成功した回数
      noMissClears: 0,      // ミス0で解除しきった
      raceWins: 0,          // 競争版で1位になった
      raceWinStreak: 0,     // 競争版の通算勝ち数
      defusePlays: 0,       // 実物解除を遊んだ
      defuseWins: 0,        // 実物解除に成功した
      defuseNoMiss: 0,      // 実物解除をミス0で終えた
      manualHelps: 0,       // マニュアル役として解除を成功に導いた
      focusWins: 0,         // 集中解除に成功した
      comebacks: 0          // ライフ1まで減ってから解除しきった
    },
    quizou: {
      plays: 0,             // クイズ王カセットを遊んだ回数
      wins: 0,              // 1位になった回数
      rushPlays: 0, rushWins: 0,
      rushNoPass: 0,        // パスを1回も使わずにラウンドを終えた
      listPlays: 0, listBest: 0,   // つぎつぎで出せた最高数
      revealPlays: 0, revealHits: 0, revealEarly: 0, // 開き始めてすぐ当てた
      buzzerPlays: 0, buzzerWins: 0, buzzerPerfect: 0, // 無失点で勝ち抜き
      hardHits: 0,          // むずかしい以上を正解した数
      muriHits: 0           // 「むりなんだが」を正解した数
    },
    sugoroku: {
      plays: 0,             // すごろくを遊んだ回数（4つのゲーム合わせて）
      wins: 0,              // 1位になった回数
      goals: 0,             // あがりに着いた回数（1位でなくても）
      tollPlays: 0,         // つうこうりょうを遊んだ
      grabPlays: 0,         // こまはひとつを遊んだ
      pairPlays: 0,         // ふたりでひとつを遊んだ
      hidePlays: 0,         // どこにいる？を遊んだ
      tollWins: 0,          // つうこうりょうで1位になった
      grabWins: 0,          // こまはひとつで、駒をあがらせた
      pairWins: 0,          // ふたりでひとつで、組が1位になった
      hideWins: 0           // どこにいる？で1位になった
    },
    // ---- 指示53：False or True ----
    // **勝ち負けと関係ないものを中心に数える**（大切なこと5）。
    // 生きのこりは中身の運で決まる（生存 ⟺ 中身が true）ので、
    // それだけだと「運が良かった証」しか集まらない
    falsetrue: {
      plays: 0,             // False or True を遊んだ回数
      wins: 0,              // 生きのこった回数
      bluffs: 0,            // 自分の FALSE を、相手に奪わせた（はったりが通った）
      reads: 0,             // 相手の FALSE を、奪わずに見抜いた
      trusts: 0             // 相手の TRUE を信じて奪い、当てた
    },
    // 指示55-①：ロシアンカード。
    // **勝ち負けと関係ないものも数える**（大切なこと5）——
    // 爆弾の場所は運なので、勝ちだけを数えると「運が良かった証」しか集まらない。
    // 「一度も踏まずに勝ち抜いた」「体力1から勝った」は、その人のめくり方の話
    rcard: {
      plays: 0,             // ロシアンカードを遊んだ回数
      wins: 0,              // 最後の1人になった回数
      noHit: 0,             // 一度も爆弾を踏まずに最後まで残った
      comebacks: 0,         // 体力1から巻き返して最後の1人になった
      rounds: 0,            // 通算で勝ち抜いた回数
      streak3: 0            // 1回の遊びで3回いじょう勝ち抜いた回数
    },
    // 指示55-②：進化じゃんけん。**勝ち負けと関係ないものも数える**（大切なこと5）。
    // じゃんけんそのものは運なので、優勝だけを数えると「運が良かった証」しか集まらない。
    // 「挑戦に勝った」「一度も落ちなかった」は、その人の進み方の話
    shinka: {
      plays: 0,             // 進化じゃんけんを遊んだ回数
      wins: 0,              // 優勝した回数
      tops: 0,              // 最終形まで到達した回数（優勝しなくても到達はある）
      ups: 0,               // 通算で進化した回数
      challengeWins: 0,     // 1つ上への挑戦に勝った回数
      noFall: 0             // 一度も落ちずに終えた回数
    },
    // 指示68-3：みんなと同じ。結果の2つの称号（指示書）を、そのまま数える。
    // 「ひとりだけの答え」も褒める側に数える——多い方が正解の遊びでも、ちがう答えを出した人をほめる（大切なこと5）
    // 指示68-4：ぴったり10秒（競争）と、そろえて発射（協力。みんなの記録をそのまま全員に数える）
    pittari: {
      plays: 0,             // 遊んだ回数
      wins: 0,              // 点がいちばんだった回数
      perfects: 0,          // 「ぴったりの人」（0.00秒）になった回数
      masters: 0            // 「体内時計の名人」になった回数
    },
    soroe: {
      plays: 0,             // 遊んだ回数
      togethers: 0,         // 全員そろった回の数（通算）
      spaces: 0             // 宇宙までとどいた回の数（通算）
    },
    onaji: {
      plays: 0,             // みんなと同じを遊んだ回数
      sames: 0,             // 「いちばんみんなと同じだった人」になった回数
      solos: 0,             // 「ひとりだけの答えをいちばん多く出した人」になった回数
      togethers: 0          // 一致団結で、全員の答えがそろった問題の数（通算）
    },
    // ※**最高記録の形（bestOO）にしなかった理由。**
    //   `recordTitleStats`（public/index.html）は渡された値を**加算する**ので、
    //   最高記録をそのまま渡すと積み上がってしまう。
    //   オークションの `bestProfit` は宣言と条件だけあって**書き込む場所が1つも無く**、
    //   誰も取れない称号になっている（指示55-① で見つけた・別件として切り出した）。
    //   同じ形を2つ目に作らないため、ここは全部「加算で成り立つ数」にしてある
    auction: {
      plays: 0,             // オークションを遊んだ回数
      wins: 0,              // 1位になった回数
      jackpots: 0,          // 大当たりを落札した
      duds: 0,              // 大ハズレを落札した
      bestProfit: 0,        // 1ラウンドの最高収支
      appraises: 0,         // 鑑定眼を使った回数
      doubleHits: 0,        // ダブルアップで当たりを引いた
      allInWins: 0,         // 持ちチップを全部出して落札し、勝った
      quietWins: 0          // 一度も落札せずに勝った
    },
    // ---- 第32弾-F：季節イベント ----
    // 数えるのは「期間中に、実際に集まって遊んだこと」だけ。
    // ログイン・起動の回数は数えない（毎日開かせる仕組みは作らない）
    // カウンタの名前は「季節のid＋Plays／Crowd」。SEASONS に行を足したら、
    // ここにも同じ名前で2つ足す（数えるところは1か所で、名前から引いている）
    season: {
      summerPlays: 0,       // 夏まつりの期間中に、集まって遊んだ回数（第36弾で開催終了）
      summerCrowd: 0,       // うち、5人以上で遊んだ回数（同上）
      releasePlays: 0,      // 第36弾 36-7：リリース記念の期間中に、集まって遊んだ回数
      releaseCrowd: 0,      // うち、5人以上で遊んだ回数（指示63で開催終了）
      bunkasaiPlays: 0,     // 指示63：文化祭（2026/11/13・14）の間に、集まって遊んだ回数
      bunkasaiCrowd: 0      // うち、5人以上で遊んだ回数
    },
    // ---- 第34弾 2-2：みんなからのおくりもの ----
    // カセットを問わない、アプリ全体を通しての数字。
    // 「ありがとう」は勝敗と関係なくプレイヤー同士が贈り合うもの（第32弾-E 第5部）
    social: {
      thanksGot: 0          // 「ありがとう」を受け取った回数
    }
  };

  // ===== 第32弾-F：季節イベントの期間 =====
  // 「期間」を1件登録すれば季節が増える形。コードの書き換えでON/OFFしない。
  // 月・日で判定するので、毎年その期間になれば自動で始まり、過ぎれば自動で終わる。
  // 一度手に入れた称号は、期間が終わっても永久に残る（それが「あの日の記念」になる）。
  //
  // 第36弾 36-7：夏まつり（7/1〜8/31）をここから外し、リリース記念に入れ替えた。
  // 外し方は「この表から行を消す」だけ。seasonFor が summer を返さなくなるので、
  // 装飾も獲得条件も（コードを1行も書き換えずに）完全に止まる。
  // 夏の称号そのものは CATALOG に残してある——手に入れた人の持ち物を取り上げないため。
  // 指示63 第5部：リリース記念（9/24〜10/24）を止めて、**文化祭（2026/11/13・11/14 の2日だけ）**に替えた。
  // リリース記念の称号は CATALOG に残す（手に入れた人の持ち物を取り上げない・本人の指示）。
  //
  // 文化祭は**その年だけ**の催しなので、`year` を持てるようにした（毎年くり返す季節は year を書かない）。
  // 判定は**日本時間**で行う：端末の時計の地域に左右されると、海外設定の端末で1日ずれる
  var SEASONS = [
    { id: 'bunkasai', label: '文化祭', icon: '🏮', theme: 'season-bunkasai',
      year: 2026, from: { m: 11, d: 13 }, to: { m: 11, d: 14 } }
    // 正月・春・ハロウィン・クリスマスなどは、ここに1件足し、
    // season のカウンタと CATALOG のパーツを添えるだけでよい
  ];
  /** その時刻の日本時間の年・月・日（端末の地域設定に左右されない） */
  function jstParts(d) {
    var j = new Date(d.getTime() + 9 * 3600 * 1000);
    return { y: j.getUTCFullYear(), m: j.getUTCMonth() + 1, d: j.getUTCDate() };
  }
  // いまの季節。期間外は null（装飾も獲得条件も、完全に無効になる）
  function seasonFor(date) {
    var p = jstParts(date || new Date());
    var md = p.m * 100 + p.d;
    for (var i = 0; i < SEASONS.length; i++) {
      var s = SEASONS[i];
      if (s.year && s.year !== p.y) continue;   // その年だけの催し
      var a = s.from.m * 100 + s.from.d;
      var b = s.to.m * 100 + s.to.d;
      // 年またぎ（12月末〜1月の正月など）にも対応しておく
      var hit = (a <= b) ? (md >= a && md <= b) : (md >= a || md <= b);
      if (hit) return s;
    }
    return null;
  }

  function emptyStats() {
    var out = {};
    Object.keys(STAT_SHAPE).forEach(function (cas) {
      out[cas] = {};
      Object.keys(STAT_SHAPE[cas]).forEach(function (k) { out[cas][k] = 0; });
    });
    return out;
  }
  // 保存されていた数字を、いまの形に揃える（あとから増やしたカウンタを 0 で埋める）
  function normalizeStats(stats) {
    var out = emptyStats();
    if (!stats || typeof stats !== 'object') return out;
    Object.keys(out).forEach(function (cas) {
      var src = stats[cas];
      if (!src || typeof src !== 'object') return;
      Object.keys(out[cas]).forEach(function (k) {
        var v = src[k];
        if (typeof v === 'number' && isFinite(v) && v > 0) out[cas][k] = Math.floor(v);
      });
    });
    return out;
  }
  // s(カセット, カウンタ名) で安全に読む
  function reader(stats) {
    var st = normalizeStats(stats);
    return function (cas, key) { return (st[cas] && st[cas][key]) || 0; };
  }

  // ---- 目録 ----
  // free:true は最初から使えるもの。それ以外は need(s) が真になったら手に入る。
  // hint は「どうすれば手に入るか」。まだ持っていない人にも見せる。
  var 外したクイズ = 'クイズ王の前の4つ（外してある）';   // retired: の理由（指示82）
  var CATALOG = {
    icon: [
      { id: 'icon-default', cassette: null, emoji: '🙂', label: 'いつもの顔', free: true,
        hint: '最初から使えます' },

      { id: 'icon-wolf-1', cassette: 'jinro', emoji: '🌙', label: '見習いの証',
        hint: '人狼カセットを1回あそぶ',
        need: function (s) { return s('jinro', 'plays') >= 1; } },
      { id: 'icon-wolf-10', cassette: 'jinro', emoji: '🐺', label: 'ベテランの証',
        hint: '人狼カセットを通算10回あそぶ',
        need: function (s) { return s('jinro', 'plays') >= 10; } },
      { id: 'icon-wolf-teams', cassette: 'jinro', emoji: '🎭', label: '全陣営制覇の証',
        hint: '村人側・人狼側・妖狐で、それぞれ1回ずつ勝つ',
        need: function (s) {
          return s('jinro', 'villageWins') >= 1 && s('jinro', 'wolfWins') >= 1 && s('jinro', 'foxWins') >= 1;
        } },
      { id: 'icon-wolf-sheep', cassette: 'jinro', emoji: '🐑', label: 'シープの友',
        hint: 'ワードウルフを5回あそぶ',
        need: function (s) { return s('jinro', 'wordwolfPlays') >= 5; } },

      { id: 'icon-are-1', cassette: 'aresore', emoji: '🎈', label: 'はじめの参加証',
        hint: 'あれそれどれこれを1回あそぶ',
        need: function (s) { return s('aresore', 'plays') >= 1; } },
      { id: 'icon-are-10', cassette: 'aresore', emoji: '📖', label: '言葉の達人見習い',
        hint: 'あれそれどれこれを通算10回あそぶ',
        need: function (s) { return s('aresore', 'plays') >= 10; } },
      { id: 'icon-are-seal', cassette: 'aresore', emoji: '🚫', label: '封印破りの証',
        hint: '封印ワードモードで1回でも正解させる',
        need: function (s) { return s('aresore', 'sealedSuccess') >= 1; } },
      // ---- 第34弾 2-2：みんなからのおくりもの（カセットを問わない） ----
      { id: 'icon-thanks-1', cassette: 'social', emoji: '🎁', label: 'はじめてのありがとう',
        hint: 'だれかから「ありがとう」を1回もらう',
        need: function (s) { return s('social', 'thanksGot') >= 1; } },
      { id: 'icon-thanks-10', cassette: 'social', emoji: '💐', label: 'ありがとうの花束',
        hint: '「ありがとう」を通算10回もらう',
        need: function (s) { return s('social', 'thanksGot') >= 10; } },
      // ---- 第32弾-F：季節限定。期間中に集まって遊んだ人だけ。
      //      一度手に入れたら、その季節が終わっても永久に残る ----
      // 第36弾 36-7：夏まつりは開催を終えた（SEASONS から外した）。
      // 行そのものは残す——手に入れた人の持ち物を、あとから取り上げないため。
      // summerPlays はもう増えないので、これから新しく手に入ることはない
      { id: 'icon-season-summer', cassette: 'season', emoji: '🎐', label: 'あの夏の記念',
        hint: '夏まつり（7/1〜8/31）の間に、みんなで集まって1回あそぶ（開催は終了しました）',
        need: function (s) { return s('season', 'summerPlays') >= 1; } },
      { id: 'icon-season-hanabi', cassette: 'season', emoji: '🎆', label: '夏の夜空の証',
        hint: '夏まつりの間に、5人以上で集まってあそぶ（開催は終了しました）',
        need: function (s) { return s('season', 'summerCrowd') >= 1; } },
      // 第36弾 36-7：リリース記念（9/24〜10/24）。指示63 で開催を終えた（行は残す）
      { id: 'icon-season-release', cassette: 'season', emoji: '🎊', label: 'はじまりの日の記念',
        hint: 'リリース記念（9/24〜10/24）の間に、みんなで集まって1回あそぶ（開催は終了しました）',
        need: function (s) { return s('season', 'releasePlays') >= 1; } },
      { id: 'icon-season-release-crowd', cassette: 'season', emoji: '🎉', label: '開店の日の証',
        hint: 'リリース記念の間に、5人以上で集まってあそぶ（開催は終了しました）',
        need: function (s) { return s('season', 'releaseCrowd') >= 1; } },
      // 指示63 第5部：文化祭（2026/11/13・11/14）。形はリリース記念と同じ（名前はくまくんが最終決定）
      { id: 'icon-season-bunkasai', cassette: 'season', emoji: '🏮', label: '文化祭の記念',
        hint: '文化祭（2026年11/13・11/14）の2日間に、みんなで集まって1回あそぶ',
        need: function (s) { return s('season', 'bunkasaiPlays') >= 1; } },
      { id: 'icon-season-bunkasai-crowd', cassette: 'season', emoji: '🎪', label: '大にぎわいの証',
        hint: '文化祭の2日間に、5人以上で集まってあそぶ',
        need: function (s) { return s('season', 'bunkasaiCrowd') >= 1; } },
      // ---- 第32弾-B-2：爆弾解除 ----
      { id: 'icon-bomb-1', cassette: 'bakudan', emoji: '💣', label: '解除班の証',
        hint: '爆弾解除カセットを1回あそぶ',
        need: function (s) { return s('bakudan', 'plays') >= 1; } },
      { id: 'icon-bomb-10', cassette: 'bakudan', emoji: '🧨', label: 'ベテラン解除班の証',
        hint: '爆弾解除カセットを通算10回あそぶ',
        need: function (s) { return s('bakudan', 'plays') >= 10; } },
      { id: 'icon-bomb-defuse', cassette: 'bakudan', emoji: '🧰', label: '実物解除の証', retired: '実物解除（2026-10-24 に消した）',
        hint: '実物解除を1回成功させる',
        need: function (s) { return s('bakudan', 'defuseWins') >= 1; } },
      { id: 'icon-bomb-clean', cassette: 'bakudan', emoji: '🎯', label: '無傷の証',
        hint: 'ミス0で解除しきる',
        need: function (s) { return s('bakudan', 'noMissClears') >= 1; } },

      // ---- 第32弾-B-2：クイズ王 ----
      // 指示82：クイズ王をみんなの一覧に出した。中は「みんなで早答え」「数字ちかい方」の2つなので、外した4つ
      // （クイズラッシュ・つぎつぎクイズ・とくとくクイズ・早押しトーナメント）でしか取れない物には retired: を付けて、
      // まだ持っていない人の「取れる一覧」に出さない。4つを戻す時は、「外したクイズ」の印をぜんぶ外す
      { id: 'icon-quiz-1', cassette: 'quizou', emoji: '🎓', label: '挑戦者の証',
        hint: 'クイズ王カセットを1回あそぶ',
        need: function (s) { return s('quizou', 'plays') >= 1; } },
      { id: 'icon-quiz-10', cassette: 'quizou', emoji: '👑', label: 'クイズ王の証',
        hint: 'クイズ王カセットを通算10回あそぶ',
        need: function (s) { return s('quizou', 'plays') >= 10; } },
      { id: 'icon-quiz-buzzer', cassette: 'quizou', emoji: '🥊', label: '早押し王の証', retired: 外したクイズ,
        hint: '早押しトーナメントで優勝する',
        need: function (s) { return s('quizou', 'buzzerWins') >= 1; } },
      { id: 'icon-quiz-muri', cassette: 'quizou', emoji: '🧠', label: '難問撃破の証', retired: 外したクイズ,
        // 指示58 2-4：むりなんだが は既定で出ない。条件は変えずに、取り方を一言そえる
        // クイズ王カセットは部屋で遊ぶので、効くのは進行役の設定
        hint: '「むりなんだが」の問題を正解する（進行役が設定で「マニアックな問題」をまぜると、ねらえます）',
        need: function (s) { return s('quizou', 'muriHits') >= 1; } },

      // ---- 指示53：False or True ----
      { id: 'icon-ft-1', cassette: 'falsetrue', emoji: '💼', label: '立会人の証',
        hint: 'ハッタリケースを1回あそぶ',
        need: function (s) { return s('falsetrue', 'plays') >= 1; } },
      { id: 'icon-ft-10', cassette: 'falsetrue', emoji: '🔑', label: '常連の証',
        hint: 'ハッタリケースを通算10回あそぶ',
        need: function (s) { return s('falsetrue', 'plays') >= 10; } },
      { id: 'icon-ft-bluff', cassette: 'falsetrue', emoji: '🎭', label: 'はったりの証',
        hint: '自分の FALSE を、相手に奪わせる',
        need: function (s) { return s('falsetrue', 'bluffs') >= 1; } },
      { id: 'icon-ft-read', cassette: 'falsetrue', emoji: '🧠', label: '見抜きの証',
        hint: '相手の FALSE を、奪わずに見抜く',
        need: function (s) { return s('falsetrue', 'reads') >= 1; } },
      // ---- 指示55-①：ロシアンカード ----
      { id: 'icon-rc-1', cassette: 'rcard', emoji: '🃏', label: 'しかけ人の証',
        hint: 'ロシアンカードを1回あそぶ',
        need: function (s) { return s('rcard', 'plays') >= 1; } },
      { id: 'icon-rc-10', cassette: 'rcard', emoji: '🎴', label: '常連の証',
        hint: 'ロシアンカードを通算10回あそぶ',
        need: function (s) { return s('rcard', 'plays') >= 10; } },
      { id: 'icon-rc-nohit', cassette: 'rcard', emoji: '🪶', label: '無傷の証',
        hint: '一度も爆弾を踏まずに、最後まで残る',
        need: function (s) { return s('rcard', 'noHit') >= 1; } },
      { id: 'icon-rc-comeback', cassette: 'rcard', emoji: '🔥', label: '土壇場の証',
        hint: '体力1から巻き返して、最後の1人になる',
        need: function (s) { return s('rcard', 'comebacks') >= 1; } },
      { id: 'icon-rc-streak', cassette: 'rcard', emoji: '⚔️', label: '勝ち抜きの証',
        hint: '1回の遊びで、3回つづけて勝ち抜く',
        need: function (s) { return s('rcard', 'streak3') >= 1; } },
      { id: 'icon-rc-rounds', cassette: 'rcard', emoji: '🏅', label: '歴戦の証',
        hint: '通算で20回勝ち抜く',
        need: function (s) { return s('rcard', 'rounds') >= 20; } },
      // ---- 指示55-②：進化じゃんけん ----
      { id: 'icon-sh-1', cassette: 'shinka', emoji: '🥚', label: 'たまごの証',
        hint: '進化じゃんけんを1回あそぶ',
        need: function (s) { return s('shinka', 'plays') >= 1; } },
      { id: 'icon-sh-10', cassette: 'shinka', emoji: '🐤', label: '常連の証',
        hint: '進化じゃんけんを通算10回あそぶ',
        need: function (s) { return s('shinka', 'plays') >= 10; } },
      { id: 'icon-sh-top', cassette: 'shinka', emoji: '🐉', label: '進化の証',
        hint: 'いちばん上の段まで進化する',
        need: function (s) { return s('shinka', 'tops') >= 1; } },
      { id: 'icon-sh-challenge', cassette: 'shinka', emoji: '⚔️', label: '挑戦の証',
        hint: '1つ上の段の人に、挑戦して勝つ',
        need: function (s) { return s('shinka', 'challengeWins') >= 1; } },
      { id: 'icon-sh-nofall', cassette: 'shinka', emoji: '⭐', label: 'ぶれない証',
        hint: '一度も段を落とさずに、さいごまで遊ぶ',
        need: function (s) { return s('shinka', 'noFall') >= 1; } },
      { id: 'icon-sh-ups', cassette: 'shinka', emoji: '🦅', label: '歴戦の証',
        hint: '通算で20回 進化する',
        need: function (s) { return s('shinka', 'ups') >= 20; } },
      // ---- 指示68-4：ぴったり10秒・そろえて発射 ----
      { id: 'icon-pt-1', cassette: 'pittari', emoji: '🏁', label: 'スタートの証',
        hint: 'ぴったり10秒を1回あそぶ',
        need: function (s) { return s('pittari', 'plays') >= 1; } },
      { id: 'icon-pt-perfect', cassette: 'pittari', emoji: '✨', label: 'ぴったりの証',
        hint: '0.00秒（ぴったり）でストップする',
        need: function (s) { return s('pittari', 'perfects') >= 1; } },
      { id: 'icon-pt-master', cassette: 'pittari', emoji: '🧠', label: '体内時計の証',
        hint: '「体内時計の名人」になる（5回の差の合計がいちばん小さい）',
        need: function (s) { return s('pittari', 'masters') >= 1; } },
      { id: 'icon-so-1', cassette: 'soroe', emoji: '🎆', label: '発射の証',
        hint: 'そろえて発射を1回あそぶ',
        need: function (s) { return s('soroe', 'plays') >= 1; } },
      { id: 'icon-so-together', cassette: 'soroe', emoji: '⭐', label: '息ぴったりの証',
        hint: '全員の差が0.10秒以内でそろう',
        need: function (s) { return s('soroe', 'togethers') >= 1; } },
      { id: 'icon-so-space', cassette: 'soroe', emoji: '🌙', label: '宇宙の証',
        hint: 'ロケットを宇宙までとどかせる（差0.05秒以内）',
        need: function (s) { return s('soroe', 'spaces') >= 1; } },
      // ---- 指示68-3：みんなと同じ ----
      { id: 'icon-on-1', cassette: 'onaji', emoji: '👥', label: 'みんなの証',
        hint: 'みんなと同じを1回あそぶ',
        need: function (s) { return s('onaji', 'plays') >= 1; } },
      { id: 'icon-on-same', cassette: 'onaji', emoji: '🎯', label: '以心伝心の証',
        hint: '「いちばんみんなと同じだった人」になる',
        need: function (s) { return s('onaji', 'sames') >= 1; } },
      { id: 'icon-on-solo', cassette: 'onaji', emoji: '💎', label: 'わが道の証',
        hint: '「ひとりだけの答えをいちばん多く出した人」になる',
        need: function (s) { return s('onaji', 'solos') >= 1; } },
      { id: 'icon-on-team', cassette: 'onaji', emoji: '🎈', label: '一致団結の証',
        hint: '一致団結で、通算5問 全員の答えがそろう',
        need: function (s) { return s('onaji', 'togethers') >= 5; } },
      { id: 'icon-ft-trust', cassette: 'falsetrue', emoji: '🤝', label: '信じた証',
        hint: '相手の TRUE を信じて奪い、当てる',
        need: function (s) { return s('falsetrue', 'trusts') >= 1; } },

      // ---- 第32弾-B-2：オークション ----
      { id: 'icon-auc-1', cassette: 'auction', emoji: '💰', label: '競り人の証',
        hint: 'オークションを1回あそぶ',
        need: function (s) { return s('auction', 'plays') >= 1; } },
      { id: 'icon-auc-10', cassette: 'auction', emoji: '🏛', label: '常連の証',
        hint: 'オークションを通算10回あそぶ',
        need: function (s) { return s('auction', 'plays') >= 10; } },
      { id: 'icon-auc-jackpot', cassette: 'auction', emoji: '💎', label: '大当たりの証',
        hint: '大当たりの品物を落札する',
        need: function (s) { return s('auction', 'jackpots') >= 1; } },
      { id: 'icon-auc-quiet', cassette: 'auction', emoji: '🕊', label: '静観の証',
        hint: '一度も落札せずに1位になる',
        need: function (s) { return s('auction', 'quietWins') >= 1; } },
      { id: 'icon-are-survivor', cassette: 'aresore', emoji: '🏆', label: '生き残りの証',
        hint: 'サバイバルで優勝する',
        need: function (s) { return s('aresore', 'survivalWins') >= 1; } },

      // ---- 第36弾：すごろく ----
      { id: 'icon-sugo-1', cassette: 'sugoroku', emoji: '🎲', label: '道中の証',
        hint: 'すごろくを1回あそぶ',
        need: function (s) { return s('sugoroku', 'plays') >= 1; } },
      { id: 'icon-sugo-10', cassette: 'sugoroku', emoji: '🏮', label: '街道の証',
        hint: 'すごろくを通算10回あそぶ',
        need: function (s) { return s('sugoroku', 'plays') >= 10; } },
      { id: 'icon-sugo-all', cassette: 'sugoroku', emoji: '⛩️', label: '四つ辻の証',
        hint: 'すごろくの4つのゲームを、ぜんぶあそぶ',
        need: function (s) {
          return s('sugoroku', 'tollPlays') >= 1 && s('sugoroku', 'grabPlays') >= 1 &&
                 s('sugoroku', 'pairPlays') >= 1 && s('sugoroku', 'hidePlays') >= 1;
        } },
      { id: 'icon-sugo-goal', cassette: 'sugoroku', emoji: '🌸', label: 'あがりの証',
        hint: 'あがりに着く（1位でなくても）',
        need: function (s) { return s('sugoroku', 'goals') >= 1; } }
    ],

    first: [
      { id: 'first-hajime', cassette: null, label: 'はじめ', free: true, hint: '最初から使えます' },

      // 第34弾 2-2：みんなからのおくりもの
      { id: 'first-tayori', cassette: 'social', label: 'たよりになる',
        hint: 'だれかから「ありがとう」を3回もらう',
        need: function (s) { return s('social', 'thanksGot') >= 3; } },

      // 第32弾-F：季節限定（夏。第36弾で開催終了・手に入れた人のぶんは残る）
      { id: 'first-natsu', cassette: 'season', label: 'なつまつりの',
        hint: '夏まつり（7/1〜8/31）の間に、みんなで集まって3回あそぶ（開催は終了しました）',
        need: function (s) { return s('season', 'summerPlays') >= 3; } },
      // 第36弾 36-7：リリース記念
      { id: 'first-hajimari', cassette: 'season', label: 'はじまりの',
        hint: 'リリース記念（9/24〜10/24）の間に、みんなで集まって3回あそぶ（開催は終了しました）',
        need: function (s) { return s('season', 'releasePlays') >= 3; } },
      // 指示63：文化祭。「の」で終わるので、つなぎの「の」は重ねない（titleText）
      { id: 'first-bunkasai', cassette: 'season', label: 'ぶんかさいの',
        hint: '文化祭（2026年11/13・11/14）の2日間に、みんなで集まって3回あそぶ',
        need: function (s) { return s('season', 'bunkasaiPlays') >= 3; } },

      { id: 'first-utagai', cassette: 'jinro', label: '疑り深き',
        hint: '投票でウルフ・人狼を正しく当てた回数が5回以上',
        need: function (s) { return s('jinro', 'correctVotes') >= 5; } },
      { id: 'first-daitan', cassette: 'jinro', label: '大胆',
        hint: '決選投票で逆転勝利に貢献する',
        need: function (s) { return s('jinro', 'runoffComeback') >= 1; } },
      { id: 'first-minuke', cassette: 'jinro', label: '見抜け',
        hint: '人狼側で3回、当てられずに逃げ切る',
        need: function (s) { return s('jinro', 'wolfEscapes') >= 3; } },
      { id: 'first-senri', cassette: 'jinro', label: '千里眼',
        hint: '占い師として、占った相手が人狼だったことを2回当てる',
        need: function (s) { return s('jinro', 'seerHits') >= 2; } },
      { id: 'first-chujitsu', cassette: 'jinro', label: '忠実',
        hint: '騎士として護衛に成功する',
        need: function (s) { return s('jinro', 'knightSaves') >= 1; } },
      { id: 'first-kodoku', cassette: 'jinro', label: '孤独',
        hint: '妖狐として単独勝利する',
        need: function (s) { return s('jinro', 'foxSolo') >= 1; } },
      { id: 'first-kizuna', cassette: 'jinro', label: '絆',
        hint: '恋人として2人で生き残る',
        need: function (s) { return s('jinro', 'loversSurvived') >= 1; } },

      // 指示82：一言ヒントの遊び方は AI がヒントを出すので、説明する人がいない＝この数えは1度も増えない（はじめから取れなかった）
      { id: 'first-takumi', cassette: 'aresore', label: '巧み', retired: '一言ヒントには説明する人がいない',
        hint: '説明する人として、最初のヒントだけで当てさせた回数が5回以上',
        need: function (s) { return s('aresore', 'oneHintGiven') >= 5; } },
      { id: 'first-kiten', cassette: 'aresore', label: '機転',
        hint: '封印ワード縛りでも相手に当てさせる',
        need: function (s) { return s('aresore', 'sealedSuccess') >= 1; } },
      { id: 'first-nintai', cassette: 'aresore', label: '忍耐',
        hint: 'サバイバルで優勝する',
        need: function (s) { return s('aresore', 'survivalWins') >= 1; } },
      { id: 'first-hakushiki', cassette: 'aresore', label: '博識',
        hint: '通常プレイ・封印ワード・サバイバルを全部1回以上あそぶ',
        need: function (s) {
          return s('aresore', 'normalPlays') >= 1 && s('aresore', 'sealedPlays') >= 1 && s('aresore', 'survivalPlays') >= 1;
        } },
      { id: 'first-kikijozu', cassette: 'aresore', label: '聞き上手',
        hint: '正解者として、ヒント1つで当てる',
        need: function (s) { return s('aresore', 'oneHintAnswered') >= 1; } },
      { id: 'first-jozetsu', cassette: 'aresore', label: '饒舌',
        hint: 'AI読み上げを使わず、自分の声で10回以上出題する',
        need: function (s) { return s('aresore', 'ownVoiceQuestions') >= 10; } },

      // ---- 第32弾-B-2：爆弾解除（指示の設計どおり。同時解除はまだ無いので入れていない）----
      { id: 'first-reisei', cassette: 'bakudan', label: '冷静',
        hint: 'ミス0で解除しきる',
        need: function (s) { return s('bakudan', 'noMissClears') >= 1; } },
      { id: 'first-jinsoku', cassette: 'bakudan', label: '迅速',
        hint: 'クイズ解除（競争版）で1位になる',
        need: function (s) { return s('bakudan', 'raceWins') >= 1; } },
      { id: 'first-shincho', cassette: 'bakudan', label: '慎重', retired: '実物解除（2026-10-24 に消した）',
        hint: '実物解除をミス0で終える',
        need: function (s) { return s('bakudan', 'defuseNoMiss') >= 1; } },
      { id: 'first-koko', cassette: 'bakudan', label: '孤高',
        hint: '集中解除（マニュアル役1人）を成功させる',
        need: function (s) { return s('bakudan', 'focusWins') >= 1; } },
      { id: 'first-fukutsu-bomb', cassette: 'bakudan', label: '不屈',
        hint: 'ライフが残り1まで減ってから解除しきる',
        need: function (s) { return s('bakudan', 'comebacks') >= 1; } },

      // ---- 第32弾-B-2：クイズ王（瞬発力・記憶・リスク判断・反射神経）----
      { id: 'first-shunsoku', cassette: 'quizou', label: '瞬速', retired: 外したクイズ,
        hint: 'クイズラッシュでラウンドに勝つ',
        need: function (s) { return s('quizou', 'rushWins') >= 1; } },
      { id: 'first-hakushiki-quiz', cassette: 'quizou', label: '博識', retired: 外したクイズ,
        hint: 'むずかしい以上の問題を通算20問正解する',
        need: function (s) { return s('quizou', 'hardHits') >= 20; } },
      { id: 'first-shunen', cassette: 'quizou', label: '執念', retired: 外したクイズ,
        hint: 'つぎつぎクイズで10個以上出す',
        need: function (s) { return s('quizou', 'listBest') >= 10; } },
      { id: 'first-godan', cassette: 'quizou', label: '豪胆', retired: 外したクイズ,
        hint: 'とくとくクイズで、ほとんど見えないうちに当てる',
        need: function (s) { return s('quizou', 'revealEarly') >= 1; } },
      { id: 'first-denko', cassette: 'quizou', label: '電光', retired: 外したクイズ,
        hint: '早押しトーナメントを、1問も落とさずに勝ち抜く',
        need: function (s) { return s('quizou', 'buzzerPerfect') >= 1; } },

      // ---- 第32弾-B-2：オークション（読み合い）----
      { id: 'first-mekiki', cassette: 'auction', label: '目利き',
        hint: '鑑定眼を使って、大当たりを落札する',
        need: function (s) { return s('auction', 'appraises') >= 1 && s('auction', 'jackpots') >= 1; } },
      { id: 'first-gowan', cassette: 'auction', label: '豪腕',
        hint: '持ちチップを全部出して落札し、そのまま1位になる',
        need: function (s) { return s('auction', 'allInWins') >= 1; } },
      { id: 'first-goyoku', cassette: 'auction', label: '強欲',
        hint: 'ダブルアップで当たりの品物を2倍にする',
        need: function (s) { return s('auction', 'doubleHits') >= 1; } },
      { id: 'first-seikan', cassette: 'auction', label: '静観',
        hint: '一度も落札せずに1位になる',
        need: function (s) { return s('auction', 'quietWins') >= 1; } },

      // ---- 第36弾：すごろく ----
      { id: 'first-michiyuki', cassette: 'sugoroku', label: 'みちゆき',
        hint: 'すごろくで通算3回1位になる',
        need: function (s) { return s('sugoroku', 'wins') >= 3; } }
        ],

    // 接続詞は語彙こそ共通だが、条件はカセットごとに別（どちらで満たしても手に入る）
    joiner: [
      { id: 'joiner-no', cassette: null, label: 'の', free: true, hint: '最初から使えます' },

      { id: 'joiner-naru-wolf', cassette: 'jinro', label: 'なる',
        hint: '人狼カセットで通算5勝する',
        need: function (s) { return s('jinro', 'wins') >= 5; } },
      { id: 'joiner-taru-wolf', cassette: 'jinro', label: 'たる',
        hint: '人狼カセットで3つの陣営で勝つ',
        need: function (s) {
          var n = 0;
          if (s('jinro', 'villageWins') >= 1) n++;
          if (s('jinro', 'wolfWins') >= 1) n++;
          if (s('jinro', 'foxWins') >= 1) n++;
          return n >= 3;
        } },

      { id: 'joiner-naru-are', cassette: 'aresore', label: 'なる',
        hint: 'あれそれどれこれで通算5勝する',
        need: function (s) { return s('aresore', 'wins') >= 5; } },
      { id: 'joiner-taru-are', cassette: 'aresore', label: 'たる',
        hint: '通常プレイ・封印ワード・サバイバルで、それぞれ1勝以上する',
        need: function (s) {
          return s('aresore', 'normalWins') >= 1 && s('aresore', 'sealedWins') >= 1 && s('aresore', 'survivalWins') >= 1;
        } },

      { id: 'joiner-naru-bomb', cassette: 'bakudan', label: 'なる',
        hint: '爆弾解除カセットで通算5回、解除に成功する',
        need: function (s) { return s('bakudan', 'wins') >= 5; } },
      { id: 'joiner-koso-quiz', cassette: 'quizou', label: 'こそ',
        hint: 'クイズ王カセットで通算5回1位になる',
        need: function (s) { return s('quizou', 'wins') >= 5; } },
      { id: 'joiner-taru-auc', cassette: 'auction', label: 'たる',
        hint: 'オークションで通算5回1位になる',
        need: function (s) { return s('auction', 'wins') >= 5; } },
      { id: 'joiner-yuku-sugo', cassette: 'sugoroku', label: 'ゆく',
        hint: 'すごろくで通算5回1位になる',
        need: function (s) { return s('sugoroku', 'wins') >= 5; } }
        ],

    last: [
      { id: 'last-ippo', cassette: null, label: '一歩', free: true, hint: '最初から使えます' },

      { id: 'last-yogensha', cassette: 'jinro', label: '予言者',
        hint: '占い師として1回でも当てる',
        need: function (s) { return s('jinro', 'seerHits') >= 1; } },
      { id: 'last-shugosha', cassette: 'jinro', label: '守護者',
        hint: '騎士として護衛成功を1回経験する',
        need: function (s) { return s('jinro', 'knightSaves') >= 1; } },
      { id: 'last-doke', cassette: 'jinro', label: '道化',
        hint: '狂人として、正体がバレずに試合を終える',
        need: function (s) { return s('jinro', 'madmanHidden') >= 1; } },
      { id: 'last-ippikiokami', cassette: 'jinro', label: '一匹狼',
        hint: 'ワードウルフで1回、当てられずに逃げ切る',
        need: function (s) { return s('jinro', 'wordwolfEscapes') >= 1; } },
      { id: 'last-sakushi', cassette: 'jinro', label: '策士',
        hint: 'のぞき見役・まきこみ役として相手を欺く',
        need: function (s) { return s('jinro', 'tricks') >= 1; } },
      { id: 'last-borei', cassette: 'jinro', label: '亡霊',
        hint: '霊媒師として2回、情報を的中させる',
        need: function (s) { return s('jinro', 'mediumHits') >= 2; } },

      { id: 'last-meishu', cassette: 'aresore', label: '名手',
        hint: 'あれそれどれこれで通算5勝する',
        need: function (s) { return s('aresore', 'wins') >= 5; } },
      { id: 'last-annainin', cassette: 'aresore', label: '案内人',
        hint: '説明する人を、通算10回する',
        need: function (s) { return s('aresore', 'asGiver') >= 10; } },
      { id: 'last-hayamimi', cassette: 'aresore', label: '早耳',
        hint: '正解者として通算10回正解する',
        need: function (s) { return s('aresore', 'asAnswerer') >= 10; } },
      { id: 'last-kataribe', cassette: 'aresore', label: '語り部',
        hint: 'AI読み上げモードで5回以上あそぶ',
        need: function (s) { return s('aresore', 'aiReadPlays') >= 5; } },
      { id: 'last-fukutsu', cassette: 'aresore', label: '不屈',
        hint: 'サバイバルで、一度最下位候補になってから優勝する',
        need: function (s) { return s('aresore', 'comebackWins') >= 1; } },

      // ---- 第32弾-B-2：爆弾解除 ----
      { id: 'last-shokunin', cassette: 'bakudan', label: '職人', retired: '実物解除（2026-10-24 に消した）',
        hint: '実物解除を5回成功させる',
        need: function (s) { return s('bakudan', 'defuseWins') >= 5; } },
      { id: 'last-meishu-bomb', cassette: 'bakudan', label: '名手',
        hint: 'クイズ解除（競争版）で通算5勝する',
        need: function (s) { return s('bakudan', 'raceWinStreak') >= 5; } },
      { id: 'last-michibikite', cassette: 'bakudan', label: '導き手',
        hint: 'マニュアル役として5回、解除を成功に導く',
        need: function (s) { return s('bakudan', 'manualHelps') >= 5; } },
      { id: 'last-kaitaiya', cassette: 'bakudan', label: '解体屋',
        hint: 'ミス0での解除を3回やりとげる',
        need: function (s) { return s('bakudan', 'noMissClears') >= 3; } },
      { id: 'last-mamorite', cassette: 'bakudan', label: '守り手',
        hint: 'みんなで協力して、解除に成功する',
        need: function (s) { return s('bakudan', 'wins') >= 1; } },

      // ---- 第32弾-B-2：クイズ王 ----
      { id: 'last-hayauchi', cassette: 'quizou', label: '早撃ち', retired: 外したクイズ,
        hint: '早押しトーナメントで通算5回優勝する',
        need: function (s) { return s('quizou', 'buzzerWins') >= 5; } },
      { id: 'last-monoshiri', cassette: 'quizou', label: '物知り',
        hint: 'クイズ王カセットを通算20回あそぶ',
        need: function (s) { return s('quizou', 'plays') >= 20; } },
      { id: 'last-kiokujutsushi', cassette: 'quizou', label: '記憶術師', retired: 外したクイズ,
        hint: 'つぎつぎクイズで20個以上出す',
        need: function (s) { return s('quizou', 'listBest') >= 20; } },
      { id: 'last-yomite', cassette: 'quizou', label: '読み手', retired: 外したクイズ,
        hint: 'とくとくクイズで通算10問正解する',
        need: function (s) { return s('quizou', 'revealHits') >= 10; } },
      { id: 'last-muso', cassette: 'quizou', label: '無双', retired: 外したクイズ,
        hint: 'クイズラッシュで、パスを1回も使わずにラウンドを終える',
        need: function (s) { return s('quizou', 'rushNoPass') >= 1; } },

      // ---- 第32弾-B-2：オークション ----
      { id: 'last-serinin', cassette: 'auction', label: '競り人',
        hint: 'オークションで通算5回1位になる',
        need: function (s) { return s('auction', 'wins') >= 5; } },
      { id: 'last-kanteishi', cassette: 'auction', label: '鑑定士',
        hint: '鑑定眼を通算10回使う',
        need: function (s) { return s('auction', 'appraises') >= 10; } },
      { id: 'last-daishonin', cassette: 'auction', label: '大商人',
        hint: '1ラウンドで差し引き+15枚以上を出す',
        need: function (s) { return s('auction', 'bestProfit') >= 15; } },
      { id: 'last-godan-auc', cassette: 'auction', label: '剛胆',
        hint: '大ハズレを落札しても、そのゲームで1位になる',
        need: function (s) { return s('auction', 'duds') >= 1 && s('auction', 'wins') >= 1; } },

      // ---- 第36弾：すごろく。4つのゲームの見せ場を1つずつ ----
      { id: 'last-sekishoyaburi', cassette: 'sugoroku', label: '関所やぶり',
        hint: 'つうこうりょうで1位になる',
        need: function (s) { return s('sugoroku', 'tollWins') >= 1; } },
      { id: 'last-hitorijime', cassette: 'sugoroku', label: 'ひとりじめ',
        hint: 'こまはひとつで、駒をあがらせる',
        need: function (s) { return s('sugoroku', 'grabWins') >= 1; } },
      { id: 'last-aun', cassette: 'sugoroku', label: 'あうんの呼吸',
        hint: 'ふたりでひとつで、組が1位になる',
        need: function (s) { return s('sugoroku', 'pairWins') >= 1; } },
      { id: 'last-kakuremino', cassette: 'sugoroku', label: 'かくれみの',
        hint: 'どこにいる？で1位になる',
        need: function (s) { return s('sugoroku', 'hideWins') >= 1; } }
    ]
  };

  /**
   * サバイバルで「最下位候補」になった人を選ぶ（称号「不屈」の前半分）。
   *
   * 見るのは、そのラウンドが始まった時点の通算スコア。
   * ラウンドの伸びで脱落が決まるので、通算で最下位でも生き残ることがあり、
   * そこから勝ち上がったことを「一度最下位候補になってから優勝」と呼ぶ。
   *
   * 全員が並んでいる時（初回など）は誰も最下位候補にしない。
   * そうしないと1回目で全員に印が付いて、優勝者が必ず不屈になってしまう。
   *
   * @param {Array} active  まだ脱落していない人 [{id}]
   * @param {Object} startScores  ラウンド開始時の通算スコア（id -> 点）
   * @returns {Array} 最下位候補になった人のid
   */
  function lastPlaceIds(active, startScores) {
    var list = (active || []).filter(function (p) { return p && p.id != null; });
    if (list.length < 2) return [];
    var scoreOf = function (p) {
      var v = (startScores || {})[p.id];
      return (typeof v === 'number' && isFinite(v)) ? v : 0;
    };
    var min = Math.min.apply(null, list.map(scoreOf));
    var max = Math.max.apply(null, list.map(scoreOf));
    if (min === max) return []; // 全員並んでいるなら、誰も遅れていない
    return list.filter(function (p) { return scoreOf(p) === min; })
               .map(function (p) { return p.id; });
  }

  // 最初から全員が持っているもの
  var DEFAULTS = {};
  Object.keys(CATALOG).forEach(function (part) {
    var free = CATALOG[part].filter(function (p) { return p.free; })[0];
    DEFAULTS[part] = free ? free.id : CATALOG[part][0].id;
  });

  function partsOf(part) { return CATALOG[part] || []; }
  function partById(part, id) {
    return partsOf(part).filter(function (p) { return p.id === id; })[0] || null;
  }
  /**
   * 指示68-1：ゲームを消して、もう取れないパーツ（retired:）。
   * **取った人のものは残す**（人の記録）。まだ持っていない人の「取れる一覧」と「あと◯つ」には出さない——
   * 取れない目標が残るから。have は { id: true } の形
   */
  function shownTo(def, have) { return !def.retired || !!(have && have[def.id]); }
  function allParts() {
    return ['icon'].concat(PARTS).reduce(function (acc, part) {
      return acc.concat(partsOf(part).map(function (p) {
        return { part: part, def: p };
      }));
    }, []);
  }

  /**
   * いまの成績で条件を満たしている全パーツのID。
   * 一度手に入れたものは永久に残るので、呼び出し側はこれと
   * 保存済みの獲得済みIDを足し合わせて使う（減ることはない）。
   */
  function unlockedIds(stats) {
    var s = reader(stats);
    var out = [];
    allParts().forEach(function (x) {
      if (x.def.free || (x.def.need && x.def.need(s))) out.push(x.def.id);
    });
    return out;
  }

  // 保存済みの獲得済みIDに、いまの成績で新しく満たしたものを足す
  function mergeUnlocked(owned, stats) {
    var set = {};
    (owned || []).forEach(function (id) { set[id] = true; });
    unlockedIds(stats).forEach(function (id) { set[id] = true; });
    // 目録に無いID（作り直したパーツ）は捨てる
    return allParts().map(function (x) { return x.def.id; }).filter(function (id) { return set[id]; });
  }

  // 増えたぶんだけを返す（「手に入れました」を出すため）
  function newlyUnlocked(before, after) {
    var had = {};
    (before || []).forEach(function (id) { had[id] = true; });
    return (after || []).filter(function (id) { return !had[id]; });
  }

  // 装備。持っていないものが入っていたら初期に戻す（データが古くても壊れない）
  function normalizeEquipped(equipped, owned) {
    var have = {};
    (owned || []).forEach(function (id) { have[id] = true; });
    var out = {};
    ['icon'].concat(PARTS).forEach(function (part) {
      var id = equipped && equipped[part];
      out[part] = (id && have[id] && partById(part, id)) ? id : DEFAULTS[part];
    });
    return out;
  }

  // 「はじめ」＋「の」＋「一歩」→「はじめの一歩」
  //
  // 指示63 第5部：**前の部品が、つなぎと同じ言葉で終わっていたら、つなぎを重ねない。**
  // 季節の部品は「なつまつりの」「はじまりの」のように自分で「の」を持っているので、
  // 既定のつなぎ「の」と続くと「なつまつりのの一歩」になっていた（指示62：9カセットすべての名簿で見えた）。
  // 部品の文字を直すと、手に入れた人の称号の見た目が変わるので、つなぎ方の側で直す
  function titleText(equipped) {
    var eq = equipped || DEFAULTS;
    var out = '';
    PARTS.forEach(function (part) {
      var p = partById(part, eq[part]) || partById(part, DEFAULTS[part]);
      var label = p ? p.label : '';
      if (part === 'joiner' && label && out.slice(-label.length) === label) return;
      out += label;
    });
    return out;
  }
  /**
   * 指示58 2-4：**クイズで正解した問題の層**から、称号の数え（hardHits・muriHits）を作る。
   *
   * それまで hardHits・muriHits を足す所がリポジトリに1か所も無く、
   * 「難問撃破の証」「博識」は**誰にも取れなかった**。
   * 数えの意味（むずかしい以上＝hard・nanisore・muri）はこのファイルが持つので、ここで決める。
   * 渡すのは本人の分だけ（サーバーの privateFor が配る）
   *
   * @param hits { easy:n, normal:n, hard:n, nanisore:n, muri:n } の一部
   * @returns 足す値（0 のものは入れない）
   */
  function quizTierStats(hits) {
    var h = hits || {};
    var n = function (t) { return Math.max(0, parseInt(h[t], 10) || 0); };
    var out = {};
    var 難 = n('hard') + n('nanisore') + n('muri');
    if (難) out.hardHits = 難;
    if (n('muri')) out.muriHits = n('muri');
    return out;
  }
  function iconEmoji(equipped) {
    var p = partById('icon', (equipped || DEFAULTS).icon) || partById('icon', DEFAULTS.icon);
    return p ? p.emoji : '🙂';
  }

  return {
    CATALOG: CATALOG,
    PARTS: PARTS,
    PART_KEYS: ['icon'].concat(PARTS),
    DEFAULTS: DEFAULTS,
    STAT_SHAPE: STAT_SHAPE,
    SEASONS: SEASONS,       // 第32弾-F：季節イベントの期間と装飾のまとまり
    seasonFor: seasonFor,   // いまの季節（期間外は null）
    emptyStats: emptyStats,
    normalizeStats: normalizeStats,
    partsOf: partsOf,
    partById: partById,
    shownTo: shownTo,
    lastPlaceIds: lastPlaceIds,
    unlockedIds: unlockedIds,
    mergeUnlocked: mergeUnlocked,
    newlyUnlocked: newlyUnlocked,
    normalizeEquipped: normalizeEquipped,
    titleText: titleText,
    iconEmoji: iconEmoji,
    quizTierStats: quizTierStats
  };
}));
