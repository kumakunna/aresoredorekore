# カミキリの検査（ブラウザで動かして確かめる物）

あつまれの `npm test` には入っていない。直した所に関係する物だけを、手元で回す。

- 要る物：Playwright と Chrome。`npm i --no-save playwright`（リポジトリの package.json は変えない）。Chrome の場所がちがう時は `CHROME=…`
- 1つだけ回す：`node src/kamikiri/test/title.js`（`public/kamikiri/index.html` を開いて調べる。先に `node src/kamikiri/build.js`）
- 部屋やランキングが要る物（`vs*`・`rank*`・`co*`・`web`・`back`・`homeshot`・`codecopy`・`cpu`・`accfuzz`）は、先に小さなサーバーを立てる：
  `WEB_DIR=public/kamikiri FAST=1 T='{"countMs":1500}' node src/kamikiri/test/vsdev.js`
- まとめて回す：`bash src/kamikiri/test/all.sh 結果を置く新しい場所 title goal week vs …`。最後に「おわり」と出る。`NG0` と `終了0` がそろえば通っている
- `acc`（ログイン）と `host`（部屋を作る人だけログイン）は、本物の `server.js` につなぐ：`PORT=4400 SESSION_SECRET=なんでも node server.js` を立ててから。ためしのアカウントが DB に残るので、本番ではやらない
- `WK=1` を付けると、Chrome のかわりに WebKit（iPhone の Safari と同じ種類）で調べる。入れ方：`npx playwright install webkit`。指の動きを CDP で送る検査（`title`・`input`・`racetouch`・`ura`・`waza`・`why`・`monkey`）は、WebKit では回せない
- `NOFONT=1` を付けると、書体が読めない時の見た目で調べる
- 写真は、`SHOTS`（決めていなければ、一時の置き場の `kamikiri/`）に入る

| 名前 | 見る物 |
|---|---|
| `smoke`・`smoke2`（pc / sp） | 全部のモード・全部のお題・全部のボス練習を、自動で少し遊ぶ。エラーが出ない |
| `title` | タイトルとモード選びの札が、6つの大きさ・タップ・なぞり・マウスで、ねらった通りに切れる |
| `audit` | 全部の画面の、はみ出し・小さい字・うすい字・小さいボタン |
| `acc` | ログイン：PC とスマホで同じ記録になる・同時に遊んだ時・ログアウト・別の人・切れた時・記録を消す・つながらない時 |
| `key` | 管理をする人のアカウントだけ、虫・着がえ・モードが全部ひらく。点数・統計・トロフィーは変わらない（`ACC_DIR=リポジトリの写し node key.js`。中で server.js を立てる） |
| `accfuzz` | 2〜3台で、でたらめな順に遊ぶ・切れる・開き直す をくり返しても、最後に同じ記録になる（`node accfuzz.js 種 手の数 台数`） |
| `host` | 部屋を作る人だけ、ログインがいる・入る人は要らない・開きすぎ・知らせが紙にかくれない |
| `cpu` | ライバル（ひとりの対戦）：はじまる・止まる・勝つと次が出る・負ける・時間切れ・電波なし・そのあと友だちの部屋にもどれる |
| `tips`・`overlap` | ヒントと知らせの出し方・遊んでいる間に出る物が重なっていないか（`overlap.js vs` で友だちと遊ぶ物） |
| `fonthang` | 書体が届かない・こわれている時も、すぐ遊べる |
| `phrase` | 文が、言葉の途中で折れていないか（`WK=1` で iPhone と同じ種類。先に `vsdev.js` を立てる） |
| `goal`・`week`・`back` | トロフィーと着がえとお知らせ・今週のお題とボス練習・スマホの「もどる」 |
| `waza`・`bugs6`・`sixshot`・`rush`・`ura`・`uraend`・`uhover`・`godfair` | わざ・虫・ボスラッシュ・裏のモード・神切り |
| `raceflow`・`racetouch`・`racebug`・`rankghost` | レース。`rankghost` は、本物の走りの記録をサーバーがこばまないか（着いたコマで次を飛ぶ、いちばん速い腕 `tas` まで） |
| `vs`・`vs8`・`vsre`・`vsrace`・`vscoop`・`cowake`・`co8` | 対戦と協力（2〜8台） |
| `web`・`vault`・`rankui`・`rankbest`・`rankco`・`rknext` | 記録を預ける・消えにくくする・ランキング。`rank*` と `rknext` は、立てたばかりのサーバーで回す（前の記録がまざると、順位がずれる）。`rankbest` は、速いレースの記録が、どの道からでものるか（ことわられた分・整理券が間に合わない時・ランキングより前の分） |
| `newbie`・`memlive`・`cvcount` | はじめての人が見る順の写真・本当の速さで遊んだ時のメモリ・新しく作る絵の数（合否は無い） |
| `weeksim`・`coursesim`・`kamisim`・`bossim`・`cpusim` | 自動の虫に何回も遊ばせて、強さや点を測る（合否は無い） |

`bot.js`・`racebot.js` が自動で遊ぶ虫、`lib.js`・`env.js` が共通の部品。
