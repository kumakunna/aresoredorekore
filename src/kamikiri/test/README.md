# カミキリの検査（ブラウザで動かして確かめる物）

あつまれの `npm test` には入っていない。直した所に関係する物だけを、手元で回す。

- 要る物：Playwright と Chrome。`npm i --no-save playwright`（リポジトリの package.json は変えない）。Chrome の場所がちがう時は `CHROME=…`
- 1つだけ回す：`node src/kamikiri/test/title.js`（`public/kamikiri/index.html` を開いて調べる。先に `node src/kamikiri/build.js`）
- 部屋やランキングが要る物（`vs*`・`rank*`・`co*`・`web`・`back`・`homeshot`・`codecopy`）は、先に小さなサーバーを立てる：
  `WEB_DIR=public/kamikiri FAST=1 T='{"countMs":1500}' node src/kamikiri/test/vsdev.js`
- まとめて回す：`bash src/kamikiri/test/all.sh 結果を置く新しい場所 title goal week vs …`。最後に「おわり」と出る。`NG0` と `終了0` がそろえば通っている
- 写真は、`SHOTS`（決めていなければ、一時の置き場の `kamikiri/`）に入る

| 名前 | 見る物 |
|---|---|
| `smoke`・`smoke2`（pc / sp） | 全部のモード・全部のお題・全部のボス練習を、自動で少し遊ぶ。エラーが出ない |
| `title` | タイトルとモード選びの札が、6つの大きさ・タップ・なぞり・マウスで、ねらった通りに切れる |
| `audit` | 全部の画面の、はみ出し・小さい字・うすい字・小さいボタン |
| `goal`・`week`・`back` | トロフィーと着がえとお知らせ・今週のお題とボス練習・スマホの「もどる」 |
| `waza`・`bugs6`・`sixshot`・`rush`・`ura`・`uraend`・`uhover`・`godfair` | わざ・虫・ボスラッシュ・裏のモード・神切り |
| `raceflow`・`racetouch`・`racebug`・`rankghost` | レース。`rankghost` は、本物の走りの記録をサーバーがこばまないか |
| `vs`・`vs8`・`vsre`・`vsrace`・`vscoop`・`cowake`・`co8` | 対戦と協力（2〜8台） |
| `web`・`vault`・`rankui`・`rankco`・`rknext` | 記録を預ける・消えにくくする・ランキング。`rank*` と `rknext` は、立てたばかりのサーバーで回す（前の記録がまざると、順位がずれる） |
| `weeksim`・`coursesim`・`kamisim`・`bossim` | 自動の虫に何回も遊ばせて、強さや点を測る（合否は無い） |

`bot.js`・`racebot.js` が自動で遊ぶ虫、`lib.js`・`env.js` が共通の部品。
