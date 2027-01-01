// kanri-routes.js — くまくんだけの画面 /kanri（指示80）
//
//   GET  /kanri              … 登録の形・いまの部屋の数・箱のゲームが遊ばれた数（?from=2027-01-20 で、その日から。play-count.js）・アカウントの一覧
//   POST /api/kanri/lock     … { on:true } 登録に合言葉がいる形にする（新しい合言葉を作る）／{ on:false } だれでもにもどす
//   POST /api/kanri/stop     … { id, on:true } アカウントを止める（ログインを切り、開いている部屋をとじる）／{ id, on:false } もどす
//   POST /api/kanri/password … { id } パスワードを忘れた人に、新しいパスワードを作る（この返事で1回だけ見せる）
//
// 荒らされた時に、**スマホだけで、サーバーを止めずに**閉められるようにする所。だれが見られるかは、文化祭の記録と同じ
//（realtime.js の fesRoleOf が 'owner' の人＝.env の FES_OWNER）。ログインしていなければ 401、ほかの人は 403。

'use strict';

const { namesPage } = require('./fes-routes');
const { playHtml } = require('./play-count');

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cut = (v) => { const a = Array.from(String(v)); return a.length > 40 ? a.slice(0, 40).join('') + '…' : a.join(''); };   // 前の決まりで作った、とても長い名前のため
const when = (v) => { const d = new Date(/Z$/.test(v) ? v : String(v).replace(' ', 'T') + 'Z'); return isNaN(d) ? '' : d.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };

const STYLE = '<style>.box{background:#fff;border-radius:14px;padding:14px;margin:12px 0}.box h2{font-size:17px;margin:0 0 6px}.box p{margin:6px 0;font-size:15px;line-height:1.6}' +
  'button{font:inherit;font-weight:700;font-size:15px;min-height:44px;padding:0 14px;border:2px solid #1A1A1A;border-radius:10px;background:#fff;color:#1A1A1A;margin:4px 6px 4px 0}' +
  'button.on{background:#1A1A1A;color:#fff}button:disabled{opacity:.5}.code{font-size:24px;font-weight:800;letter-spacing:.12em;user-select:all}' +
  '#say{font-weight:700;line-height:1.7}#say:empty{display:none}.ac{list-style:none;margin:8px 0 0;padding:0}.ac li{padding:10px 0;border-top:1px solid #E5E5E5}.ac li.off{background:#EEE;margin:0 -14px;padding:10px 14px}' +
  '.ac b{font-size:17px;overflow-wrap:anywhere}.ac small{display:block;font-size:14px;color:#555;margin:2px 0 4px}@media(min-width:700px){body{max-width:760px;margin:0 auto}}</style>';

// 「もう1回押す」：取り消せない物だけ（alert・confirm は使わない）
const SCRIPT = `<script>
(function(){
  var say = document.getElementById('say'), armed = null;
  function send(b){
    var d = b.dataset, body = { id: +d.id || 0, on: d.on === '1' };
    document.querySelectorAll('button').forEach(function(x){ x.disabled = true; });
    fetch('/api/kanri/' + d.act, { method:'POST', credentials:'same-origin', headers:{ 'content-type':'application/json' }, body: JSON.stringify(body) })
      .then(function(r){ return r.json().then(function(j){ if(!r.ok) throw new Error(j.error); return j; }); })
      .then(function(j){
        if(j.password){ armed = null; b.textContent = b.dataset.word; say.innerHTML = '新しいパスワード：<span class="code"></span><br>この画面を閉じると、もう見られません'; say.querySelector('.code').textContent = j.password;
          document.querySelectorAll('button').forEach(function(x){ x.disabled = false; }); say.scrollIntoView({ block:'center' }); return; }
        location.reload();
      })
      .catch(function(e){ say.textContent = e.message || 'うまくいきませんでした'; document.querySelectorAll('button').forEach(function(x){ x.disabled = false; }); });
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest('button[data-act]'); if(!b) return;
    if(b.dataset.twice && armed !== b){ if(armed) armed.textContent = armed.dataset.word; armed = b; b.dataset.word = b.textContent; b.textContent = 'もう1回押す'; return; }
    send(b);
  });
})();
</script>`;

function mountKanri(app, io, opts) {
  const A = opts.accounts;
  const roleOf = (id) => (id && io.fesRoleOf ? io.fesRoleOf(id) : null);
  const owner = (req) => { const id = req.session && req.session.userId; return !id ? 401 : roleOf(id) === 'owner' ? 0 : 403; };

  app.get('/kanri', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const page = (status, title, body) => res.status(status).type('html').send(namesPage(title, STYLE + body));
    const bad = owner(req);
    if (bad === 401) return page(401, 'ログインしてください', '<p>くまくんのアカウントでログインしてから、もう一度開いてください。</p><p><a href="/">ログインへ</a></p>');
    if (bad) return page(403, '見られません', '<p>この画面は、くまくんのアカウントだけが見られます。</p>');
    const code = A.code(), n = A.counts(), word = String(req.query.q || '').slice(0, 40), rows = A.list(word, 30);
    page(200, '管理', '<p id="say" role="status"></p>' +
      '<div class="box"><h2>登録</h2>' + (code
        ? '<p>いま：<b>合言葉がいる</b></p><p class="code">' + esc(code) + '</p><button data-act="lock" data-on="0">だれでもにもどす</button><button data-act="lock" data-on="1">合言葉を新しくする</button>'
        : '<p>いま：<b>だれでも登録できる</b></p><button class="on" data-act="lock" data-on="1">合言葉がいる形にする</button><p>荒らされた時に押す。いまあるアカウントと部屋は、そのまま使える。</p>') + '</div>' +
      '<div class="box"><h2>いまの数</h2><p>部屋 ' + io.hostGate.count() + '・アカウント ' + n.all + '（この24時間に ' + n.day + '）</p></div>' +
      (opts.plays ? playHtml(opts.plays, String(req.query.from || '')) : '') +
      '<div class="box"><h2>アカウント</h2><form class="flt" method="get" action="/kanri"><input type="search" name="q" value="' + esc(word) + '" placeholder="名前で検索"><button>さがす</button></form>' +
      '<ul class="ac">' + rows.map((u) => '<li' + (u.stopped_at ? ' class="off"' : '') + '><b>' + esc(cut(u.username)) + '</b>' +
        '<small>' + (u.display_name && u.display_name !== u.username ? '見せる名前：' + esc(cut(u.display_name)) + '・' : '') + when(u.created_at) + ' に作った・部屋 ' + io.hostGate.count(u.id) + (roleOf(u.id) ? '・係' : '') + (u.stopped_at ? '・<b>止めている</b>' : '') + '</small>' +
        (roleOf(u.id) ? '' : '<button data-act="stop" data-id="' + u.id + '" data-on="' + (u.stopped_at ? 0 : 1) + '">' + (u.stopped_at ? 'もどす' : '止める') + '</button>') +
        (u.id === req.session.userId ? '（あなた）' : '<button data-act="password" data-id="' + u.id + '" data-twice="1">パスワードを作り直す</button>') + '</li>').join('') +
      '</ul><p>新しい順に30人まで。「止める」は、ログインと部屋づくりができなくなるだけで、記録は消えない。パスワードは、本人だと分かる人にだけ作り直す。</p></div>' + SCRIPT);
  });

  const act = (fn) => async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const bad = owner(req);
    if (bad) return res.status(bad).json({ error: '見られません' });
    try { res.json(Object.assign({ ok: true }, await fn(req.body || {}, req.session.userId))); }
    catch (e) { if (!e.say) console.error('[kanri]', e); res.status(e.say ? 400 : 500).json({ error: e.say || 'うまくいきませんでした' }); }
  };
  const user = (b) => { const u = Number.isInteger(b.id) ? A.get(b.id) : null; if (!u) throw Object.assign(new Error('none'), { say: 'そのアカウントはありません' }); return u; };

  app.post('/api/kanri/lock', act((b) => { if (b.on) A.lock(); else A.unlock(); }));
  app.post('/api/kanri/stop', act((b) => {
    const u = user(b);
    if (roleOf(u.id)) throw Object.assign(new Error('staff'), { say: '係のアカウントは止められません' });
    if (b.on) { A.stop(u.id); io.hostGate.closeAll(u.id); } else A.resume(u.id);
  }));
  app.post('/api/kanri/password', act(async (b, me) => {
    const u = user(b);
    if (u.id === me) throw Object.assign(new Error('me'), { say: '自分のパスワードは、ここでは作り直せません' });   // 見のがすと、この画面にも入れなくなる
    return { password: await A.newPassword(u.id) };
  }));
}

module.exports = { mountKanri };
