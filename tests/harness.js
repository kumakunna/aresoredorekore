// tests/harness.js — 回帰テストの共通土台
//
// public/index.html を jsdom に読み込み、ブラウザ専用の機能を差し替えて
// アプリを動かせるようにする。各テストはここの helper を使う。
//
// 注意：jsdom はレイアウトを行わないため getBoundingClientRect() は常に 0 を返す。
// 「中央のカセット判定」のような座標依存の処理は、座標を偽装しないと検証できない。

const fs = require('fs');
const path = require('path');
/**
 * **jsdom の CSS の値の覚え（4096件）を広げる**（11/05・指示71 で見つけた）。jsdom は「性質と値の組」が正しいかを
 * 覚えておく LRU（css-values.js・4096件）を持つ。アプリの CSS の組がそれを越えると、画面を開くたびに覚えが
 * 入れかわり続けて毎回読み直しになり、1枚の読みこみが約4割遅くなった（449→616ms）——rt-screens（約300枚）が
 * run-tests の20分を越えた。v2.18 はぎりぎり下だった（指示71 の CSS で越えた。1行ずつでは遅くならず、数で越える）。
 * jsdom を読む前に、jsdom が作る 4096 件の覚えだけを広げる（node_modules は直さない・本番の画面には関係ない）
 */
(function 覚えを広げる() {
  try {
    const helpers = path.join(path.dirname(require.resolve('jsdom/package.json')), 'lib', 'jsdom', 'living', 'css', 'helpers');
    const m = require(require.resolve('lru-cache', { paths: [helpers] }));
    const Base = m.LRUCache;
    m.LRUCache = class extends Base {
      constructor(o) { super(o && o.max === 4096 ? Object.assign({}, o, { max: 8192 }) : o); }
    };
  } catch (e) { /* 形が変わっていたら、何もしない（遅くなるだけ） */ }
})();
const { JSDOM, VirtualConsole } = require('jsdom');
const TitleLogic = require('../public/js/titles');

const ROOT = path.join(__dirname, '..');
const HTML = path.join(ROOT, 'public', 'index.html');
// テスト中の長押しの溜め時間（本番は1000ms）。詳しくは launch() の置換部分を参照
const HOLD_MS_TEST = 60;

// ---------- 疑似サーバー ----------
// 本物のサーバーを立てずに /api/* を返す。失敗させたい時は opts で切り替える。
function makeApi(opts, titlePuts) {
  opts = opts || {};
  // opts.seedMatches：あらかじめ入っている対戦記録。
  // 「昔のIDで残っている記録が、いまも正しく表示されるか」を確かめるために使う
  const matches = (opts.seedMatches || []).map((m, i) => Object.assign({
    id: i + 1, player_names: [], rounds: [], final_scores: null,
    started_at: new Date().toISOString(), ended_at: new Date().toISOString()
  }, m));
  let nextId = matches.length + 1;
  // 第26弾-4：称号の預かり先（アカウントごとの持ち物）
  /**
   * 称号の持ち物。**opts.seedTitles で足せる。**
   *
   * 何も足さないと、持っているのは最初から使える4つだけ。
   * 「持ち物が2つ以上ある時の振る舞い」（アイコンをえらび直す・
   * 二つ名のスロットを切り替える）が、そもそも試せない——
   * 選択肢が1つしかないと、選び直しは自明に成立してしまう（型b）。
   */
  const seededUnlocked = TitleLogic.unlockedIds(null)
    .concat(opts.seedTitles || []);
  let titleStore = {
    stats: TitleLogic.emptyStats(),
    unlocked: Array.from(new Set(seededUnlocked)),
    equipped: TitleLogic.normalizeEquipped(null, [])
  };

  /**
   * 第52弾 52-2：**ログインしたら、ログイン済みとして答える。**
   *
   * ここは `opts.loggedOut` を立ち上げ時の旗のまま使っていたので、
   * 画面からログインして `/api/auth/login` が 200 を返したあとも、
   * `/api/auth/me` と `/api/titles` は 401 を返し続けていた——
   * **ログインは成功するのにセッションが無い**という、本番には無いサーバーを真似ていた。
   *
   * 52-2 で「401を受けたら端末側もログイン済みを降ろす」を入れたら、
   * その嘘のサーバーのせいで `tests/shelf.js` が赤くなって気づいた。
   * 旗を可変にして、本物のサーバーと同じ振る舞いにする
   */
  // 指示80：1台で遊ぶのにログインはいらない。`AA_LOGGED_OUT=1` で、いまある検査をまるごと「ログインしていない人」で回せる
  let ログイン中 = !(opts.loggedOut === undefined ? process.env.AA_LOGGED_OUT === '1' : opts.loggedOut);

  return async function fakeFetch(url, init) {
    init = init || {};
    const p = String(url).split('?')[0];
    const body = init.body ? JSON.parse(init.body) : {};
    const json = (status, data) => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => data
    });

    if (p === '/api/auth/me') {
      // 第32弾-C：起動時のログイン確認が1回だけ失敗する状況を作る。
      // 本番のサーバーは2分ごとに git pull → pm2 restart で入れ替わるので、
      // ちょうどその瞬間にアプリを開いた人は、これを実際に踏む。
      // セッションのクッキーは生きているのに、確認だけが落ちる。
      if (opts.authFlaky && !fakeFetch.__authTried) {
        fakeFetch.__authTried = true;
        return json(503, { error: 'サーバーが再起動中です（テスト）' });
      }
      return !ログイン中 ? json(401, { error: '未ログイン' }) : json(200, { id: 1, username: 'test' });
    }
    if (p === '/api/auth/login' || p === '/api/auth/register') {
      ログイン中 = true;                       // 第52弾 52-2：ここから先はセッションがある
      return json(200, { id: 1, username: 'test' });
    }
    if (p === '/api/auth/logout') { ログイン中 = false; return json(200, { ok: true }); }
    if (p === '/api/ai-describe') {
      if (opts.failAI) return json(502, { error: 'AI呼び出しに失敗しました（テスト）' });
      if (body.hint) return json(200, { description: 'ヒント' + ((body.avoid || []).length + 1) });
      return json(200, { description: 'テスト用の説明文（' + (body.name || '') + '）' });
    }
    // 本物の server.js と同じ（requireAuth）。ここが 200 を返すと、記録を残せない時の道を1度も通らない
    if (!ログイン中 && /^\/api\/matches/.test(p)) return json(401, { error: 'ログインが必要です' });
    if (p === '/api/matches' && (init.method || 'GET') === 'GET') return json(200, matches.slice().reverse());
    if (p === '/api/matches') { const m = { id: nextId++, player_names: body.player_names || [], rounds: [], final_scores: null, started_at: new Date().toISOString(), ended_at: null }; matches.push(m); return json(201, { id: m.id }); }
    let mm;
    if ((mm = p.match(/^\/api\/matches\/(\d+)\/round$/))) {
      const m = matches.find(x => x.id == mm[1]);
      // 本番の server.js は opts と detail の両方を保存する。
      // 疑似APIが detail を捨てていると、記録画面の表示をテストできない
      if (m) {
        const rd = { mode: body.mode, score_deltas: body.score_deltas || {}, at: new Date().toISOString() };
        if (body.opts) rd.opts = body.opts;
        if (body.detail) rd.detail = body.detail;
        m.rounds.push(rd);
      }
      return json(200, { ok: true });
    }
    if ((mm = p.match(/^\/api\/matches\/(\d+)\/finish$/))) {
      const m = matches.find(x => x.id == mm[1]);
      if (m) { m.final_scores = body.final_scores || {}; m.ended_at = new Date().toISOString(); }
      return json(200, { ok: true });
    }
    if (p === '/api/matches/stats') return json(200, { name: 'test', play_count: 1, win_count: 1, win_rate: 100, total_score: 5, avg_score: 5 });
    // 第26弾-4：称号。本番のサーバーと同じく「持ち物は減らさない」ように預かる
    if (p === '/api/titles') {
      if (!ログイン中) return json(401, { error: '未ログイン' });
      // 第32弾-A 第4部：称号を「いつ・何回」預けにきたかを、テストから見られるようにする。
      // 二重に数えていないか／2回目がちゃんと数えられているかは、ここでしか分からない
      if ((init.method || 'GET') === 'PUT') titlePuts.push(body);
      if ((init.method || 'GET') === 'PUT') {
        const stats = TitleLogic.normalizeStats(body.stats);
        Object.keys(stats).forEach((cas) => {
          Object.keys(stats[cas]).forEach((k) => {
            stats[cas][k] = Math.max(titleStore.stats[cas][k], stats[cas][k]);
          });
        });
        const unlocked = TitleLogic.mergeUnlocked(titleStore.unlocked.concat(body.unlocked || []), stats);
        titleStore = {
          stats,
          unlocked,
          equipped: TitleLogic.normalizeEquipped(body.equipped || titleStore.equipped, unlocked)
        };
      }
      return json(200, JSON.parse(JSON.stringify(titleStore)));
    }
    return json(200, { ok: true });
  };
}

// ---------- アプリの起動 ----------
const 起動 = { 回: 0, ms: 0 };
async function launch(opts) {
  const 起動t0 = Date.now();
  起動.回++;
  opts = opts || {};
  let html = fs.readFileSync(HTML, 'utf8');
  // jsdom は <script src> を読み込まないので、public/js/*.js は中身を埋め込んでから起動する。
  // （本番のブラウザでは普通に外部ファイルとして読み込まれる）
  html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, function (m, src) {
    const p = path.join(ROOT, 'public', src);
    if (!fs.existsSync(p)) throw new Error('読み込めません: ' + src);
    return '<script>' + fs.readFileSync(p, 'utf8') + '</script>';
  });
  // 独立ゲーム（ワードウルフ・時限爆弾など）は hidden:true で棚から選べないようにしてある。
  // 復活させた時に壊れていないかを確かめたいので、テスト時だけ一時的に表示させる。
  // 変えるのは表示フラグだけで、ゲームのロジックには触れていない。
  if (opts.showHiddenModes) {
    const before = (html.match(/hidden:true/g) || []).length;
    html = html.replace(/hidden:true/g, 'hidden:false');
    if (before === 0) throw new Error('hidden:true が見つかりません（MODESの書式が変わった可能性があります）');
  }
  // 第21弾：1人1台モードの画面を jsdom で確かめるための疑似 socket.io。
  // 本番のブラウザはサーバーが配る /socket.io/socket.io.js を読むが、
  // jsdom は外部スクリプトを読まないので window.io が無い。
  // テストからサーバー→端末のイベントを流し込めるよう、最小の代役を差し込む。
  // 本番コードには一切手を入れていない（window.io があるかないかだけの違い）。
  if (opts.fakeSocket) {
    const fake = `<script>
      window.__rtFake = { emits: [], handlers: {}, connected: false };
      window.io = function(){
        var f = window.__rtFake;
        var s = {
          on: function(name, fn){ (f.handlers[name] = f.handlers[name] || []).push(fn); return s; },
          emit: function(name, payload, cb){
            f.emits.push({ name: name, payload: payload });
            var reply = f.replies && f.replies[name];
            if (!cb) return s;
            if (typeof reply === 'function') {
              // 第35弾A：reply(payload, cb) が undefined を返したら、その場では返事しない。
              // cb を受け取った側が、あとで呼ぶ（遅い返事）or 呼ばない（返事が来ない）を選べる。
              // 値を返す既存の書き方は今まで通りその場で返る
              var out = reply(payload, cb);
              if (out !== undefined) cb(out);
            } else {
              cb(reply || { ok: true });
            }
            return s;
          },
          close: function(){ s.disconnect(); },
          disconnect: function(){ f.connected = false; f.fire('disconnect'); }
        };
        // 指示74：本物の socket と同じく「いまつながっているか」を持つ（rt-client.js の here が見る）
        Object.defineProperty(s, 'connected', { get: function(){ return !!f.connected; } });
        f.socket = s;
        f.fire = function(name, payload){
          (f.handlers[name] || []).forEach(function(fn){ fn(payload); });
        };
        setTimeout(function(){ f.connected = true; f.fire('connect'); }, 0);
        return s;
      };
      // 10/31：起動してすぐ送るもの（TV の入る返事など）の返事を、読み込む前に置く（opts.rtSeed・JS の字）
      ${opts.rtSeed || ''}
    </script>`;
    // 指示68-0b B19：本番は縮めた版（socket.io.min.js）を読む。どちらの道でも差しかえる（差しかえ損ねると、疑似が入らず全部の画面が動かない）
    const tag = /<script src="\/socket\.io\/socket\.io(?:\.min)?\.js"><\/script>/;
    if (!tag.test(html)) throw new Error('index.html に socket.io を読む行が見つかりません（疑似を差しこめない）');
    html = html.replace(tag, () => fake);
  }
  // 長押しボタンは本番で1秒かけて溜める。テストでは1回ごとに1秒待つのが積み上がり、
  // 第20弾で長押しが増えた結果、全体の実行時間が10分近くまで伸びた。
  // 押し心地の検証はテストの目的ではないので、待ち時間だけ縮める。
  // （リング演出・完了処理・イベントの流れは本番とまったく同じものが走る）
  {
    const before = html;
    html = html.replace('var HOLD_MS = 1000;', 'var HOLD_MS = ' + HOLD_MS_TEST + ';');
    if (html === before) throw new Error('HOLD_MS が見つかりません（長押しの実装が変わった可能性があります）');
  }
  // 第32弾-C：演出は「入りきってから次へ」進むので、待ちが入る。
  // そのままだと「押した直後に画面が変わる」前提のテストが全部ずれるので、
  // 演出そのものを見るテスト（opts.fx）以外では0にする。HOLD_MS と同じ考え方。
  // 本番のコードは、0のときは待ちを挟まずその場で進む
  //（＝「演出の速さ＝スキップ」を選んだ人と同じ動き）。
  {
    const src = 'var FX_MS = { warp:240, celebrate:800, flip:300 };';
    if (html.indexOf(src) < 0) {
      throw new Error('FX_MS が見つかりません（演出の実装が変わった可能性があります）');
    }
    if (!opts.fx) html = html.replace(src, 'var FX_MS = { warp:0, celebrate:0, flip:0 };');
  }
  // **演出の速さを「スキップ」にして始める。**
  // これはテスト専用の細工ではなく、**遊ぶ人が設定で選べるのと同じ状態**——
  // 保存された設定を先に置いておくだけで、本番のコードは何も変えていない。
  // 遊びの数字（カウントダウンの長さ・持ち時間）は一切縮めない（落とし穴24）。
  //
  // これを使わない検査を必ず1つ残すこと。**全部を早送りにすると、
  // 「ふつうの速さで本当に待つのか」を誰も見なくなる。**
  //   → tests/wolf-vote.js「集計は、票が集まりきってから処刑を発表する」
  // opts.prefs：ほかの保存された設定も同じ形で先に置く（指示68-2：光を切った人・音量0の人）
  if (opts.fxSkip || opts.prefs) {
    const seed = '<script>try{localStorage.setItem("acac-app-prefs",' +
      JSON.stringify(JSON.stringify(Object.assign(opts.fxSkip ? { fxSpeed: 'skip' } : {}, opts.prefs || {}))) + ');}catch(e){}</script>';
    const marker = '<body>';
    if (html.indexOf(marker) < 0) throw new Error('<body> が見つかりません');
    html = html.replace(marker, marker + seed);
  }
  /**
   * **アプリを立ち上げ直した状態**を作る（opts.storage）。
   *
   * jsdom は毎回まっさらな localStorage で始まるので、
   * 「前に遊んだ端末で、もう一度開いた」を素直には作れない。
   * 保存された値を先に置いておくだけで、本番のコードは何も変えていない
   *（fxSkip と同じ形）。2-11・2-12 の「再起動で」を確かめるのに要る。
   */
  if (opts.storage) {
    const seed = '<script>try{' + Object.keys(opts.storage).map((k) =>
      'localStorage.setItem(' + JSON.stringify(k) + ',' + JSON.stringify(String(opts.storage[k])) + ');'
    ).join('') + '}catch(e){}</script>';
    const marker = '<body>';
    if (html.indexOf(marker) < 0) throw new Error('<body> が見つかりません');
    html = html.replace(marker, marker + seed);
  }
  /**
   * **扉の待ちを外す**（第44弾）。HOLD_MS・FX_MS と同じ考え方。
   *
   * 測ったら launch() 1回に約0.8秒かかっていて、**そのうち0.5秒が扉**だった
   *（安全の案内→扉 0.24秒 ＋ 扉→次の画面 0.26秒）。
   * 全スイートで600回以上 launch するので、ここだけで5分近く待っていた。
   *
   * **「演出の速さ」を丸ごとスキップにするのは広すぎた**——一度そうしたら、
   * 演出そのものを見ている検査が8件赤くなった（縁の光・爆発の閃光・処刑の発表…）。
   * それらは「スキップだと出ないのが正しい」ので、赤は実装の話ではない。
   * **必要だったのは扉の0.5秒だけ**なので、そこだけを外す。
   * 演出そのものを見る検査（opts.fx）では、扉も本物のまま動かす
   */
  if (!opts.fx) {
    // 指示71-4：扉をやめてロゴの動き（1日に1回・1.55秒）。jsdom は毎回まっさらな localStorage なので、
    // そのままだと全部の起動で「その日の1回目」を引く。ロゴはここで外す（opts.fx の検査では本物のまま動く）
    const 扉 = [['setTimeout(openDoorAndEnter, fxMs(240))', 'setTimeout(openDoorAndEnter, 0)', 2],
                ['var LOGO_OFF = false;', 'var LOGO_OFF = true;', 1]];
    扉.forEach(([from, to, 件]) => {
      const n = html.split(from).length - 1;
      if (n !== 件) throw new Error('扉の待ちが見つかりません（' + from + ' が ' + n + '件。実装が変わった可能性があります）');
      html = html.split(from).join(to);
    });
  }
  // 複数ゲームを持つカセットは本番にまだ無いので、テスト時だけ差し込む。
  // 本番のカセット構成は変えずに「ゲーム選択画面を通る経路」を確認するため。
  // 指示80 束4：タイトルと、画面がつながる動きは、それを見る検査（opts.move）だけで出す
  {
    const src = 'var MOVE_OFF = false;';
    if (html.split(src).length !== 2) throw new Error('MOVE_OFF が見つかりません（タイトルの実装が変わった可能性があります）');
    // opts.size：[幅, 高さ]。何も言わなければ jsdom の 1024×768＝PC の形（指示80 束5）。スマホの形を見る検査は [390, 844]
    html = html.replace(src, 'var MOVE_OFF = ' + !opts.move + ';' + (opts.size ? 'window.innerWidth = ' + opts.size[0] + ';window.innerHeight = ' + opts.size[1] + ';' : ''));
  }
  if (opts.testCassettes && opts.testCassettes.length) {
    const marker = '  var CASSETTES = [';
    if (html.indexOf(marker) < 0) throw new Error('CASSETTES が見つかりません（書式が変わった可能性があります）');
    const injected = opts.testCassettes.map(c => '    ' + JSON.stringify(c) + ',').join('\n');
    html = html.replace(marker, marker + '\n' + injected);
  }
  // setTimeout / rAF の中で投げられた例外は window の error イベントに乗らないことがあるので、
  // VirtualConsole の jsdomError も拾う（これを見ないとクラッシュを見逃す）
  const jsdomErrors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => jsdomErrors.push('jsdomError: ' + (e && e.message ? e.message : String(e))));
  virtualConsole.on('error', (...a) => jsdomErrors.push('console.error: ' + a.join(' ')));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    // 第26弾-1：QRから来た人は ?room=コード 付きで開く
    url: opts.url || 'http://localhost/',
    virtualConsole
  });
  const win = dom.window;
  const doc = win.document;

  /**
   * 指示57：**チュートリアルは「初めての人」に出る。**
   * 検査の jsdom は毎回まっさらな localStorage なので、**全スイートが必ず初回を引く**——
   * クイズ解除を通る検査は、そこで問いかけのダイアログに当たって進めなくなる。
   * 安全の案内（下で sgStartBtn を自動で押す）とまったく同じ形で、既定では通す。
   *
   * **markup に種を差し込む形は採らない。**
   * 最初その形で書いて `<script src="/socket.io/...">` を目印にしたら、
   * **上（199行）が room 用のにせ socket に置き換えたあとで**目印が消えていて、
   * 27件が「目印が見つからない」で落ちた。目印は、自分より前の処理に食われる。
   * ここ（窓ができた直後）なら、誰も書き換えない。
   * チュートリアルの印は読み込み時に読まれない（`tutSeenMap` は呼ばれた時に読む）ので、
   * この時点で置けば間に合う。
   *
   * **チュートリアルそのものを見たい検査は keepPlayGuide:true** で止められる
   */
  if (!opts.keepPlayGuide) {
    try { win.localStorage.setItem('acac-tut-seen', JSON.stringify({ bomb: true })); } catch (e) {}
  }

  // 未捕捉の例外を全部集める（read_console_messages では拾えないため必須）
  const errors = jsdomErrors;
  win.addEventListener('error', e => errors.push('error: ' + (e.message || e.error)));
  win.addEventListener('unhandledrejection', e => errors.push('unhandledrejection: ' + ((e.reason && e.reason.message) || e.reason)));
  const origConsoleError = win.console.error;
  win.console.error = function (...a) { errors.push('console.error: ' + a.join(' ')); origConsoleError.apply(this, a); };

  // --- jsdom に無いブラウザ機能を埋める ---
  const titlePuts = [];
  win.fetch = makeApi(opts, titlePuts);
  win.__titlePuts = titlePuts; // 第32弾-A 第4部：称号を預けにきた回数と中身
  win.HTMLElement.prototype.scrollIntoView = function () {};
  win.speechSynthesis = { speak() {}, cancel() {} };
  win.SpeechSynthesisUtterance = function () {};
  win.navigator.vibrate = () => true;
  // 効果音（AudioContext）は鳴らす必要がないので黙らせる
  const silentNode = () => ({ connect() {}, start() {}, stop() {}, frequency: { value: 0, setValueAtTime() {} }, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '' });
  win.AudioContext = win.webkitAudioContext = function () {
    return {
      createOscillator: silentNode, createGain: silentNode, destination: {},
      currentTime: 0, state: 'running', resume() {}, close() { return Promise.resolve(); }
    };
  };
  if (!win.PointerEvent) {
    win.PointerEvent = class PointerEvent extends win.MouseEvent {
      constructor(type, init) { super(type, init); this.pointerType = (init && init.pointerType) || 'mouse'; this.pointerId = 1; }
    };
  }
  if (!win.matchMedia) win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  // jsdom は Web Animations API（element.animate）を持たない。
  // 無いまま動かすと演出の途中で例外が飛び、その後の処理（スコア反映など）が実行されない。
  if (!win.Element.prototype.animate) {
    win.Element.prototype.animate = function () {
      const anim = {
        onfinish: null, oncancel: null,
        finished: Promise.resolve(),
        cancel() {}, finish() {}, play() {}, pause() {},
        addEventListener(type, fn) { if (type === 'finish') win.setTimeout(fn, 0); },
        removeEventListener() {}
      };
      win.setTimeout(() => { if (typeof anim.onfinish === 'function') anim.onfinish(); }, 0);
      return anim;
    };
  }

  await waitFor(win, () => doc.readyState === 'complete', 5000, '読み込み完了');
  // 第32弾-D 第4部：初回起動は、扉の前に安全の案内が出る。
  // テストのjsdomは毎回まっさらなlocalStorageなので、必ず初回になる。
  // この画面そのものを見たいテストは keepSafetyGate:true で止められる
  // （その場合は扉より先へ進まないので、ここで返す）
  if (opts.keepSafetyGate) return { dom, win, doc, errors };
  await waitFor(win, () => {
    const gate = doc.getElementById('safetyGate');
    if (gate && gate.style.display !== 'none') {
      const btn = doc.getElementById('sgStartBtn');
      if (btn) btn.click();
    }
    return !gate || gate.style.display === 'none';
  }, 5000, '安全の案内を通過');
  // 扉が自動で開くまで待つ（起動時は必ず扉を通る）
  // opts.noDoorWait：扉の先がサーバーの返事を待つ検査（TV の入る返事が来ない・10/31）は、ここで待たない
  if (!opts.noDoorWait) await waitFor(win, () => activeScreen(doc) !== 'scr-door', 5000, '扉が開く');

  // 第41弾：扉の次は入口（scr-entry）。
  // ほとんどの検査はその先を見たいので、ここで1回だけ通す。
  // 入口そのものを見たい検査は atEntry:true で止められる。
  //
  // **「あそびかたをえらぶ」（scr-howto）は 2-1 で廃止した。**
  // 入口で「1台か部屋か」を先に決めさせると、その値と部屋の実在がずれて
  // 行き止まりができる。決めるのはカセットを選んだ後（2-4）。
  // 以前ここにあった playFlow の受け渡しも、一緒に無くなっている。
  //
  // 指示66-3：入口は新しい見た目（scr-v2-home・見本 E1）。「1台で遊ぶ」でゲームをえらぶ一覧（scr-v2-pick）へ。
  // **一覧まではログインが要らない**（見本 S5：中身は全部見られて、はじめる所で「ログインすると はじめられます」）
  if (!opts.atEntry && activeScreen(doc) === 'scr-v2-home') {
    const b = doc.querySelector('#scr-v2-home [data-home-act="one"]');
    if (b) {
      b.click();
      await waitFor(win, () => activeScreen(doc) !== 'scr-v2-home', 4000, '入口を通る');
    }
  }
  // ログインしていなければ、入口の先はログイン画面。
  // **見るだけの棚**を見たい検査は browse:true で、そこから棚へ抜ける
  // （2-1：「ログインせずに棚を見る」。見るだけ＝未ログイン そのもの）
  if (!opts.atEntry && opts.browse && activeScreen(doc) === 'scr-login') {
    const b = doc.getElementById('loginBrowseBtn');
    if (b) {
      b.click();
      await waitFor(win, () => activeScreen(doc) !== 'scr-login', 4000, '見るだけの棚へ');
    }
  }

  起動.ms += Date.now() - 起動t0;
  return { dom, win, doc, errors };
}

// ---------- helper ----------
function activeScreen(doc) {
  const s = doc.querySelector('.screen.active');
  return s ? s.id : null;
}

function sleep(win, ms) {
  return new Promise(r => win.setTimeout(r, ms));
}

// 待っているあいだ、関門の画面は自動で通過させる。
//   keepNightfall=true …「夜になりました」を素通りさせない
//   keepMeeting=true   … 作戦会議を素通りさせない
// （その画面自体を調べたい時だけ立てる。関門ごとに分けているのは、
//   「夜になりました」を調べたい時でも作戦会議は通過させたいため）
async function waitFor(win, cond, timeout, label, keepNightfall, keepMeeting, keepPlayWay) {
  const limit = timeout || 4000;
  const start = Date.now();
  const doc = win.document;
  while (Date.now() - start < limit) {
    // **通り抜ける画面は、条件を見る前に片づける。**
    // 「棚以外になったら抜ける」のような条件だと、
    // 遊び方の確認に着いた瞬間に条件が満たされ、そこで待機が終わってしまう
    // ——確認画面に居座ったまま次へ進んだことになる（第41弾で踏んだ）
    if (!keepPlayWay) passPlayWay(doc);
    let ok = false;
    try { ok = cond(); } catch (e) { ok = false; }
    if (ok) return true;
    if (!keepNightfall) passNightfall(doc);
    if (!keepMeeting) passWrMeeting(win, doc);
    await sleep(win, 20);
  }
  throw new Error('待機がタイムアウトしました: ' + (label || cond.toString()));
}

// 第20弾-4-1で「夜になりました（全員伏せてください）」が挟まるようになった。
// 押すまで進まない関門なので、他の画面を待っている間は自動で通過させる。
// この画面そのものの中身は、専用のテストで確認している。
// 第41弾：カセットをえらぶと「遊び方の確認」が挟まるようになった。
// 6通りのうち3通りでだけ出る（両方対応×部屋なし／部屋専用×部屋なし／1台専用×部屋あり）。
//
// ほとんどのテストはその先を見たいので、待機のたびに1回だけ通す。
// **既定は「1台のスマホで」**——ほとんどの検査が見たいのは、その先の画面だから。
// 確認の画面そのものを見たいテストは、waitFor を使わずに activeScreen で見る
// （tests/play-way.js がそうしている）
function passPlayWay(doc) {
  if (activeScreen(doc) !== 'scr-play-way') return false;
  const choices = doc.querySelectorAll('#wayChoices [data-way]');
  if (!choices.length) return false;
  // 1台があればそれを選ぶ。無ければ出ている道（部屋をつくる／部屋を閉じて進む）
  let btn = null;
  choices.forEach((b) => { if (!btn && b.dataset.way === 'handoff') btn = b; });
  (btn || choices[0]).click();
  return true;
}

function passNightfall(doc) {
  if (activeScreen(doc) !== 'scr-nightfall') return false;
  const btn = doc.getElementById('nfNextBtn');
  if (!btn) return false;
  btn.click();
  return true;
}

// 第24弾-2：役職確認のあとに「作戦会議」が入った。
// 朝と同じ scr-wr-day を使うので、長押しボタンの文言で見分ける。
// 押すのは1回だけでよい（長押しは HOLD_MS で勝手に完了する）。
// この画面そのものは専用のテストで確認している。
let wrMeetingPressed = false;
function passWrMeeting(win, doc) {
  const label = doc.getElementById('wrDayHoldLabel');
  const onMeeting = activeScreen(doc) === 'scr-wr-day' && label && /夜へ/.test(label.textContent);
  if (!onMeeting) { wrMeetingPressed = false; return false; }
  if (wrMeetingPressed) return false;
  const btn = doc.getElementById('wrToVoteBtn');
  if (!btn) return false;
  wrMeetingPressed = true;
  btn.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
  return true;
}

async function waitScreen(win, doc, id, timeout) {
  // 第32弾-C-2：人が説明するモードは、遊びはじめる前に手渡しを1回はさむ。
  // 25か所のテストに同じタップを書き足すと必ずどこかを漏らすので、
  // 「遊ぶ画面を待っている時に手渡しに来たら通す」をここ1か所に置く。
  // 手渡しそのものは tests/aresore.js が正面から確かめている。
  // 指示82：手渡しは 3-2-1 の**前**になったので、押したあとに数え終わるのを待つ
  if (id === 'scr-play') {
    await waitFor(win, () => activeScreen(doc) === id || activeScreen(doc) === 'scr-topic-pass',
      timeout, '画面 ' + id + ' へ遷移（現在: ' + activeScreen(doc) + '）');
    if (activeScreen(doc) === 'scr-topic-pass') {
      el(doc, 'topicPassBtn').click();
      await sleep(win, 30);
      timeout = Math.max(timeout || 0, 8000);
    }
  }
  // 指示82：あれそれどれこれは、全員が1回ずつ説明し終わってから結果が出る。結果を待っている時は、
  // 残りの人の番を（何もせずに）終わらせて進める。1周の進み方そのものは tests/aresore-lap.js が正面から確かめている
  if (id === 'scr-score') await passTurns(win, doc, timeout);
  await waitFor(win, () => activeScreen(doc) === id, timeout,
    '画面 ' + id + ' へ遷移（現在: ' + activeScreen(doc) + '）', id === 'scr-nightfall');
}

/** 番の終わりで止まっている間、つぎの人へ回して、その人の番をすぐ終わらせる（1周の終わりまで） */
async function passTurns(win, doc, timeout) {
  const 待っている = () => activeScreen(doc) === 'scr-reveal' && el(doc, 'revealNextBtn').style.display !== 'none';
  for (let 番 = 0; 番 < 20; 番++) {
    await waitFor(win, () => activeScreen(doc) === 'scr-score' || 待っている(), timeout,
      '結果か、番の終わりまで進む（現在: ' + activeScreen(doc) + '）');
    if (activeScreen(doc) === 'scr-score') return;
    // 勝ち抜きの最後の2人は、点が分かれるまで続く。1人目の番で1つ当てて、決着させる
    const 決着させる = /のこり2人|もう1回ずつ/.test(el(doc, 'survivalBanner').textContent) && el(doc, 'survivalBanner').style.display !== 'none';
    click(doc, 'revealNextBtn');
    await waitScreen(win, doc, 'scr-play', 8000);
    if (決着させる) { click(doc, 'btnCorrect'); await sleep(win, 60); }
    click(doc, 'endRoundBtn');
    await sleep(win, 30);
    const はい = doc.querySelector('.ui-layer .ui-panel [data-ui="ok"]');   // 時計が動いている時は、たずねる
    if (はい) はい.click();
    timeout = Math.max(timeout || 0, 8000);
  }
}

function el(doc, id) {
  const e = doc.getElementById(id);
  if (!e) throw new Error('要素が見つかりません: #' + id);
  return e;
}

function click(doc, idOrEl) {
  const e = typeof idOrEl === 'string' ? el(doc, idOrEl) : idOrEl;
  e.click();
  return e;
}

// jsdom はレイアウトしないので、座標が要る処理のために矩形を偽装する。
// あわせて scrollIntoView でスクロール位置も動かす。これをしないと、
// アプリが後から中央を再計算した時に「スクロールしていない」と判定して元に戻ってしまう。
/**
 * 設定 →「いま遊んでいるゲーム」→「ゲームを終了する」（第43弾）。
 *
 * それまで検体は `click(doc, 'endGameBtn')` と直に押していたが、
 * これは**設定を開いていない状態でも押せてしまう**——実機では起きない道だった。
 * 第43弾で行がデータから描かれるようになり、開くまで行そのものが存在しない。
 * 人が通る順に押す（落とし穴12：画面の不在は、状態を見る検査では捕まらない）
 */
async function endGameFromSettings(win, doc) {
  const ov = el(doc, 'settingsOverlay');
  if (!ov.classList.contains('show')) {
    click(doc, 'floatingGearBtn');
    await sleep(win, 80);
  }
  const toGame = doc.querySelector('#setRootMenu [data-setpage="game"]');
  if (toGame) { toGame.click(); await sleep(win, 80); }
  const row = el(doc, 'endGameBtn');
  if (!row) throw new Error('「ゲームを終了する」の行が、設定のゲームのページに出ていない');
  row.click();
  return row;
}

/**
 * 設定を開いて「みんなであれこれの設定」まで行く（第43弾 2-2。v3.05 までの名前は「アプリの設定」）。
 * **棚では入口（root）を飛ばして、このページが直接開く。**
 * どちらの道でも同じ所に着くよう、入口が出ている時だけそこを押す
 */
async function openAppSettings(win, doc, gearId) {
  click(doc, gearId || 'shelfGearBtn');
  await sleep(win, 100);
  const page = doc.querySelector('.set-page[data-page="app"]');
  if (page.style.display !== 'block') {
    doc.querySelector('#setRootMenu [data-setpage="app"]').click();
    await sleep(win, 80);
  }
  return page;
}

function fakeRects(win, doc, rail) {
  const carts = Array.from(rail.querySelectorAll('.cart'));
  const W = 124, GAP = 8, PAD = 167, RAIL_W = 458;
  rail.getBoundingClientRect = () => ({ left: 0, right: RAIL_W, width: RAIL_W, top: 0, bottom: 140, height: 140 });
  carts.forEach((c, i) => {
    c.getBoundingClientRect = () => {
      const left = i * (W + GAP) - (rail.scrollLeft || 0) + PAD;
      return { left, right: left + W, width: W, top: 0, bottom: 136, height: 136 };
    };
    // 中央に寄せる＝そのカセットが真ん中に来るスクロール位置にする
    c.scrollIntoView = () => { rail.scrollLeft = i * (W + GAP); };
  });
  return carts;
}

/**
 * CSSを（選択子, 中身）の一覧に切り出す。**検査が3つとも同じ形で読んでいたので1本にした。**
 *
 * もとは press-feedback / shelf-scroll / ui-kit が同じ正規表現を各自に持っていて、
 * その3つとも中身の群が `[^}]*` だった。これは「{」を許してしまうので
 *
 *     @media (hover:hover){ .a{…} .b{…} }
 *
 * を「選択子＝@media (hover:hover)／中身＝ .a{… 」として1件に飲み込み、
 * そのあと「@で始まる選択子は捨てる」で丸ごと消えていた。
 * **どの @media でも1件目の規則が、検査から見えていなかった。**
 *
 * 実際に .rail の違反を @media の1件目へ移す変異で確かめた：
 * 直す前＝緑（見落とし）／直したあと＝赤。2件目に置くと直す前でも赤なので、
 * 「1件目だけが消える」という形だった（第41弾で発見）。
 *
 * 3か所を同じように直すと、次に誰かが片方だけ直す日が来る（落とし穴1）ので、
 * 写さずにここへ集めた（落とし穴27の教訓）。
 */
function cssRules(css) {
  return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    .map((m) => ({ sel: m[1].trim(), body: m[2] }))
    .filter((r) => r.sel && !r.sel.startsWith('@'));
}

/**
 * CSS の余白（padding・margin・gap）の数を、全部ならべる（px。`calc()` や `var()` の中と、マイナスの印は見ない）。
 * 決まり（正本 12-6）：4・8・12・16・24・32（大きい画面は 48・64・96 も）。1〜3px は「ずれの直し」なので、外に数えない
 * @returns {{ 全部:number[], 外:number[] }}
 */
function spacings(rules) {
  const 決まり = [0, 1, 2, 3, 4, 8, 12, 16, 24, 32, 48, 64, 96], 全部 = [];
  rules.forEach((x) => Array.from(x.body.matchAll(/(?:^|;)\s*(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:\s*([^;]+)/g)).forEach((m) => {
    let v = m[1], p;
    do { p = v; v = v.replace(/[a-z-]+\([^()]*\)/g, ' '); } while (v !== p);   // 入れ子は、中から順に
    Array.from(v.matchAll(/(\d+(?:\.\d+)?)px/g)).forEach((n) => 全部.push(+n[1]));
  }));
  return { 全部, 外: 全部.filter((n) => 決まり.indexOf(n) === -1) };
}

/**
 * 棚のカセットを開く。
 *
 * **1回目のタップは中央へ寄せるだけ**（中央でないと開かない仕様）。
 * 2回目で、そのカセットの世界に入る。
 *
 * この4行は、書いた時点で tests/ の53箇所に複製されていた
 * （docs/切り出した宿題.md の2番）。棚とカセットの間に画面が1つ挟まるたびに、
 * その53箇所のうち「どこが落ちるか」が後続の書き方次第で変わる——
 * 実際、第41弾で「遊び方の確認」を挟んだ時に何度もそれを踏んだ。
 * **寄せ先をここに1つ置く。** 新しく書くものは、まずこれを呼ぶ。
 */
/**
 * 指示66-3：カセットを開く＝ゲームをえらぶ一覧で札を押してページを開き、ページの下のボタンを押す。
 * ボタンは「このゲームにする」か、遊べない時の次の一手（ログイン・部屋をつくって遊ぶ・部屋をとじて1台で遊ぶ）。
 * どれも押した先は今までと同じ判断（遊び方の確認 playWayPlan）が決める
 */
async function openCassette(win, doc, id) {
  if (activeScreen(doc) !== 'scr-v2-pick') throw new Error('ゲームをえらぶ一覧にいません（いま ' + activeScreen(doc) + '）');
  let card = doc.querySelector('#scr-v2-pick [data-home-id="' + id + '"]');
  // 指示68-1：棚は門を通った3本だけになった。下ろしたゲーム（コードは残す）そのものを確かめる検査は、
  // 検査の窓で下ろした物も並べてから開く（本物の棚の中身は tests/shelf.js の「指示68-1」が見張る）
  if (!card && win.shelfShowProbe) { win.shelfShowProbe.showAll(true); await sleep(win, 20); card = doc.querySelector('#scr-v2-pick [data-home-id="' + id + '"]'); }
  if (!card) throw new Error('一覧に無い: ' + id);
  card.click();
  await sleep(win, 40);
  const go = doc.querySelector('#scr-v2-pick [data-home-cta] [data-home-act]');
  if (go) go.click();
  await sleep(win, 300);
}

/**
 * 指示66-3：部屋をつくる＝入口の「部屋をつくる」を押す（名前は聞かない。押したらすぐ部屋ができて待合へ）。
 * 疑似socketの返事（room:create）は呼ぶ側が先に置く
 */
async function makeRoomV2(win, doc) {
  if (activeScreen(doc) !== 'scr-v2-home') { win.goToScreen('scr-v2-home'); await sleep(win, 30); }
  click(doc, doc.querySelector('#scr-v2-home [data-home-act="make"]'));
  // 着く先は部屋の知らせしだい（待合・ルール・もう始まっているゲームの画面）。入口を離れたら着いた
  await waitFor(win, () => activeScreen(doc) !== 'scr-v2-home' && activeScreen(doc) !== 'scr-login', 4000,
    '部屋ができて待合へ（いま ' + activeScreen(doc) + '）');
}
/**
 * 指示66-3：部屋に入る＝入口の「部屋に入る」→ コード6文字 →「入る」→ 名前 →「◯◯ に入る」（見本 E2）。
 * TV として入る時（tv:true）は名前を聞かない。覗く返事（room:peek）が無ければ「待合にいる3人の部屋」を置く
 */
async function joinRoomV2(win, doc, code, name, opts) {
  opts = opts || {};
  const fake = win.__rtFake;
  fake.replies = fake.replies || {};
  if (!fake.replies['room:peek']) fake.replies['room:peek'] = () => ({ ok: true, code, game: null, phase: 'lobby', playerCount: 3, fes: false });
  if (opts.tv) {
    // TV は /tv（= ?tv=1）から来る。入口から押す道は無いので、同じ関数を直に開く
    win.homeOpenJoin({ tv: true });
    await waitScreen(win, doc, 'scr-v2-join', 3000);
  } else if (activeScreen(doc) !== 'scr-v2-join') {
    win.goToScreen('scr-v2-home'); await sleep(win, 30);
    click(doc, doc.querySelector('#scr-v2-home [data-home-act="join"]'));
    await waitScreen(win, doc, 'scr-v2-join', 3000);
  }
  const inp = doc.querySelector('#scr-v2-join [data-home-code]');
  if (inp) {
    inp.value = code; inp.dispatchEvent(new win.Event('input', { bubbles: true }));
    click(doc, doc.querySelector('#scr-v2-join [data-home-act="code-go"]'));
  }
  if (opts.tv) { await waitFor(win, () => activeScreen(doc) !== 'scr-v2-join', 4000, 'TV として入る'); return; }
  await waitFor(win, () => doc.querySelector('#scr-v2-join [data-home-name]') || activeScreen(doc) !== 'scr-v2-join', 3000, '名前の画面');
  const nm = doc.querySelector('#scr-v2-join [data-home-name]');
  if (nm) {
    nm.value = name; nm.dispatchEvent(new win.Event('input', { bubbles: true }));
    click(doc, doc.querySelector('#scr-v2-join [data-home-act="join-go"]'));
    await waitFor(win, () => activeScreen(doc) !== 'scr-v2-join' || doc.querySelector('#scr-v2-join .v2-why'), 4000, '部屋に入る');
  }
}

// プレイヤーを登録してモード選択まで進む（多くのテストの前準備）
async function setupPlayers(win, doc, names) {
  names = names || ['あき', 'びび'];
  if (activeScreen(doc) === 'scr-v2-pick') {
    await openCassette(win, doc, 'aresoredorekore');
    await waitFor(win, () => activeScreen(doc) !== 'scr-v2-pick', 4000, 'カセットの中に入る');
  }
  await fillPlayerForm(win, doc, names);
}

// プレイヤー設定画面が出ていれば、名前を入れて次へ進む
async function fillPlayerForm(win, doc, names) {
  if (activeScreen(doc) !== 'scr-setup') return false;
  // 入力欄は初期2行なので、必要な人数まで「＋」を押して増やす。
  // 人狼カセットは人数無制限なので、押す回数の上限は人数ぶん確保する
  let guard = 0;
  while (doc.querySelectorAll('#scr-setup input.draft-name').length < names.length && guard++ < names.length + 4) {
    el(doc, 'playerPlusBtn').click();
    await sleep(win, 10);
  }
  const inputs = doc.querySelectorAll('#scr-setup input.draft-name');
  if (inputs.length < names.length) throw new Error('プレイヤー入力欄が足りません（' + inputs.length + '/' + names.length + '）');
  names.forEach((n, i) => {
    inputs[i].value = n;
    inputs[i].dispatchEvent(new win.Event('input', { bubbles: true }));
  });
  click(doc, 'setupNextBtn');
  await waitScreen(win, doc, 'scr-mode', 4000);
  return true;
}

// ウィザードを最後まで進めて play 画面まで到達させる
async function runWizardToPlay(win, doc, opts) {
  opts = opts || {};
  click(doc, opts.auto === false ? 'modeNextBtn' : 'modeAutoBtn');
  for (let i = 0; i < 10; i++) {
    const cur = activeScreen(doc);
    if (cur === 'scr-ready' || cur === 'scr-mode-rules') break;
    const next = doc.querySelector('#' + cur + ' [data-wiz-next]');
    if (!next) break;
    next.click();
    await sleep(win, 30);
  }
  if (activeScreen(doc) === 'scr-mode-rules') {
    click(doc, 'rulesStartBtn');
    await sleep(win, 60);
  }
  await waitScreen(win, doc, 'scr-ready', 4000);
  // 長押しスタート
  el(doc, 'holdBtn').dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
}

/**
 * 第32弾-C-3：人狼の手渡し画面で選択肢を押す。
 * 投票は「選ぶ → 確認 → 決定」の2手になったので、確認が出ていれば通す。
 * 各テストがこの手順を書き写すと、確認をもう1つ足した時に全部直すことになる。
 *   target … 番号 / 表示名 / 要素そのもの
 */
async function wolfPick(win, doc, target) {
  const btns = Array.from(doc.querySelectorAll('#wrChoiceGrid button[data-choice]'));
  let b = target;
  if (typeof target === 'number') b = btns[target];
  else if (typeof target === 'string') {
    b = btns.find(x => x.dataset.choice === target || x.textContent.trim() === target);
  }
  if (!b) throw new Error('選択肢が見つかりません: ' + target);
  b.click();
  await sleep(win, 20);
  const ok = doc.getElementById('wrVoteOkBtn');
  if (ok) { ok.click(); await sleep(win, 20); }
  return b;
}

/**
 * 第32弾-C-7：結果のあとは、共通の「つぎは？」画面で行き先を選ぶ。
 * カセットごとに出口のボタンが別々だったのをやめたので、
 * テスト側も「どのボタンか」ではなく「どこへ行きたいか」で書く。
 *   again … もう一度（同じ設定でそのまま）
 *   mode  … モードを変える
 *   game  … 別のゲームへ
 *   shelf … 別のカセットへ（棚にもどる／ここで記録が残る）
 */
async function chooseNext(win, doc, id) {
  if (activeScreen(doc) === 'scr-score') {
    click(doc, 'toNextBtn');
    await sleep(win, 40);
  }
  await waitScreen(win, doc, 'scr-next', 3000);
  const b = doc.querySelector('#nextChoices [data-next="' + id + '"]');
  if (!b) {
    const have = Array.from(doc.querySelectorAll('#nextChoices [data-next]')).map(x => x.dataset.next);
    throw new Error('「つぎは？」に選択肢がありません: ' + id + '（あるのは: ' + have.join(',') + '）');
  }
  b.click();
  await sleep(win, 60);
}

// ゲーム選択画面でゲームを選んで確定する。
// 第20弾-3-1でタップ即決定をやめ、「選ぶ→つぎへ」の2手になった。
/**
 * ゲーム選択画面を**通ったら選ぶ／無ければ素通りする**（指示49 49-7）。
 *
 * カセットの `games` が1つだと、この画面は挟まれない（CASSETTES の約束）。
 * それを知らずに `waitScreen(win, doc, 'scr-game')` と決め打ちしていたので、
 * **爆弾解除の中身が1つになった日に11件が同時にタイムアウトした**
 * （落とし穴32：触った所から届きうるスイートを選び損ねる）。
 *
 * 「何ゲーム入っているか」は歩く側の関心ではない。ここで吸収する——
 * 次にどれかのカセットが1つになっても、テストは1件も落ちない。
 */
async function passGameSelect(win, doc, gameId, timeout) {
  // 棚から離れるのを待つ（カセットを開いた直後はまだ scr-shelf のことがある）
  await waitFor(win, () => activeScreen(doc) !== 'scr-v2-pick',
    timeout || 3000, 'カセットを開く（現在: ' + activeScreen(doc) + '）');
  if (activeScreen(doc) !== 'scr-game') return false;   // 1つなら挟まれない
  pickGame(doc, gameId);
  await sleep(win, 60);
  return true;
}

function pickGame(doc, gameId) {
  const card = doc.querySelector('#gameCards [data-home-opt="' + gameId + '"]');
  if (!card) throw new Error('ゲームカードが見つかりません: ' + gameId);
  card.click();
  el(doc, 'gameNextBtn').click();
  return card;
}

// 長押しボタンを押す（第20弾で準備OK以外にも増えた）。
// 途中でもう一度押すと計測が振り出しに戻るので、溜まりきる時間をここで確保してから返す。
// テストでは HOLD_MS_TEST まで縮めてあるので、本番の1秒を待つ必要はない。
async function holdPress(win, doc, id) {
  el(doc, id).dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true }));
  await sleep(win, HOLD_MS_TEST + 60);
}

// ---------- テストランナー ----------
function createRunner(title) {
  const results = [];
  // 遅い検査を探すための計測。**ふだんの出力は変えない**（環境変数を付けた時だけ）。
  //   ACAC_TIME=1 node tests/〇〇.js
  // 速さを直す時、まず「どこが遅いか」を測る。勘で縮めると、
  // 遊びの数字の方を歪めたくなる（落とし穴24）
  const 計測 = !!process.env.ACAC_TIME;
  // 直している途中に、名前に含む検査だけを回す（指示64）。**npm test は付けない**——
  // 付けると走った件数が減り、tools/run-tests.js の「件数がそろう」で赤くなる（落とし穴32：走らせていないは不明）
  //   ACAC_ONLY='⑥' node tests/clear-fx.js
  const だけ = process.env.ACAC_ONLY || '';
  return {
    async test(name, fn) {
      if (だけ && String(name).indexOf(だけ) === -1) return;
      const t0 = Date.now();
      // 止まっている検査を探す時だけ（ACAC_TRACE=1）：始めた検査の名前を、その場で出す（ふだんは終わってからまとめて出す）
      if (process.env.ACAC_TRACE) console.error('▶ ' + name);
      try {
        await fn();
        results.push({ name, ok: true, ms: Date.now() - t0 });
      } catch (e) {
        // ACAC_STACK=1 の時は、どの行で落ちたかも出す（直す時だけ使う）
        const err = (e && e.message ? e.message : String(e)) + (process.env.ACAC_STACK && e && e.stack ? '\n' + e.stack.split('\n').slice(1, 6).join('\n') : '');
        results.push({ name, ok: false, err, ms: Date.now() - t0 });
      }
    },
    finish() {
      const failed = results.filter(r => !r.ok);
      console.log('\n■ ' + title);
      results.forEach(r => console.log('  ' + (r.ok ? '✅' : '❌') + ' ' + r.name +
        (計測 ? '  [' + r.ms + 'ms]' : '') + (r.ok ? '' : '\n       → ' + r.err)));
      const 合計 = results.reduce((s, r) => s + r.ms, 0);
      // **ピークのメモリも一緒に測る。**並走の本数を決めるのに要る——
      // 「何本まで同時に回せるか」は勘ではなく、実測したピークと空きメモリで決める
      const ピークKB = (typeof process.resourceUsage === 'function')
        ? process.resourceUsage().maxRSS : null;
      if (計測) {
        console.log('  ── 合計 ' + (合計 / 1000).toFixed(1) + '秒' +
          (ピークKB ? ' ／ ピーク ' + (ピークKB / 1024).toFixed(0) + 'MB' : '') + '。遅い順:');
        results.slice().sort((a, b) => b.ms - a.ms).slice(0, 5)
          .forEach((r) => console.log('     ' + (r.ms + 'ms').padStart(8) + '  ' + r.name));
      }
      console.log('  ' + (results.length - failed.length) + '/' + results.length + ' 件成功');
      // **機械が読む1行**（ACAC_JSON=1 の時だけ）。
      // 人の目で読む出力は変えない。
      // ランナーはこの行だけを見て合否を決める——日本語の本文を正規表現で
      // 拾う形にすると、文言を直した日に判定が壊れる（落とし穴5の型）
      if (process.env.ACAC_JSON) {
        console.log('##ACAC## ' + JSON.stringify({
          title: title,
          pass: results.length - failed.length,
          total: results.length,
          ms: 合計,
          peakKb: ピークKB,
          launches: 起動.回, launchMs: 起動.ms,
          slow: results.slice().sort((a, b) => b.ms - a.ms).slice(0, 5)
            .map((r) => ({ name: r.name, ms: r.ms })),
          failed: failed.map((r) => ({ name: r.name, err: r.err }))
        }));
      }
      if (failed.length) {
        console.log('\n' + title + ' は ' + failed.length + ' 件失敗しました。');
        process.exit(1);
      }
    }
  };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'アサーションに失敗しました');
}
function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error((msg || '値が一致しません') + '（期待: ' + JSON.stringify(expected) + ' / 実際: ' + JSON.stringify(actual) + '）');
  }
}
// 未捕捉例外が出ていないことを確認する。過去にこれを見ずにクラッシュを見逃した
function assertNoErrors(errors, label) {
  if (errors.length) {
    throw new Error((label || '未捕捉のエラーが発生しました') + ': ' + errors.join(' / '));
  }
}

/**
 * 共通ダイアログ（UiKit）に、出るたび自動で答える（第39弾）。
 *
 * それまでは `win.confirm = () => true` でブラウザ標準を握りつぶしていた。
 * 標準ダイアログを全廃したので、**本物の部品が出て、それを押す**形にする。
 * 流れを確かめる検査は、ダイアログの中身までは見ない——
 * 部品そのものの約束は tests/ui-kit.js が、
 * どの場面がどの種類で出るかは tests/ui-text.js が見ている。
 *
 * @param answer  true＝主ボタン（既定）／false＝逃げ道
 * @returns 止める関数
 */
function autoDialog(win, doc, answer) {
  // 閉じる動きのあいだ、パネルはまだDOMに残っている。
  // 見張りはその間も動くので、**同じパネルに二度答えない**ようにする
  // （答えを数えていると、1回の問いが3回に見えた）
  const 答えた = new WeakSet();
  const press = () => {
    const dlg = openDialog(doc);
    if (!dlg || 答えた.has(dlg.node)) return;
    答えた.add(dlg.node);
    // 答えは、真偽値でも「見出しを見て決める関数」でもよい。
    // 一律 OK にすると「終了しますか？」まで通してしまう場面がある
    const yes = (typeof answer === 'function') ? answer(dlg) : (answer !== false);
    const which = yes ? 'ok' : 'cancel';
    const b = dlg.node.querySelector('[data-ui="' + which + '"]')
           || dlg.node.querySelector('[data-ui="ok"]');
    if (b) b.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  };
  // **見張りは間隔ではなく、増えた時だけ動かす。**
  // 10msごとに回す形にしたら、窓を閉じても止まらない見張りが
  // 検査のぶんだけ積み上がって、smoke が落ちた（segmentation fault）
  //
  // **見る先は body。** 重なりは #app の外（#uiLayerRoot）に移したので、
  // #app を見張っていると、ダイアログが増えても一度も動かない（第39弾）
  const mo = new win.MutationObserver(press);
  mo.observe(doc.body, { childList: true, subtree: true });
  press();   // すでに出ているものにも答える
  return () => mo.disconnect();
}

/** いま出ているダイアログ（無ければ null） */
function openDialog(doc) {
  const p = doc.querySelector('.ui-layer .ui-panel');
  if (!p) return null;
  return {
    種類: p.querySelector('.ui-dialog-in.is-danger') ? 'danger'
        : p.querySelector('[data-ui="cancel"]') ? 'confirm' : 'info',
    見出し: (p.querySelector('.ui-head') || {}).textContent || '',
    本文: (p.querySelector('.ui-body') || {}).textContent || '',
    node: p
  };
}

module.exports = {
  makeRoomV2, joinRoomV2,
  launch, activeScreen, sleep, waitFor, waitScreen, el, click, fakeRects,
  cssRules, spacings, openCassette, passGameSelect,
  autoDialog, openDialog,
  setupPlayers, fillPlayerForm, runWizardToPlay, pickGame, holdPress, passNightfall, passWrMeeting,
  endGameFromSettings, openAppSettings,
  passPlayWay,
  chooseNext, wolfPick,
  createRunner, assert, assertEqual, assertNoErrors
};
