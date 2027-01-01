// カミキリの「電波が切れても開ける」ための係。/kamikiri/ の中だけを受け持つ(あつまれ本体には、さわらない)
//
// ・画面(index.html)は、いつもサーバーへ取りに行く。つながらない時だけ、前に受け取った物を出す
//   → 新しい版を置いたら、次に開いた時にはもう新しい
// ・記録の受け渡し(/kamikiri/api/)と対戦(/socket.io/)には、いっさいさわらない
// ・書体も、このフォルダの物（fonts/）を控えておく
const NAME = 'kamikiri-2', HOME = './';
const FILES = [HOME, 'manifest.webmanifest', 'icon-192.png', 'fonts/fonts.css', 'fonts/dela.woff2', 'fonts/yusei.woff2', 'fonts/zen-500.woff2', 'fonts/zen-700.woff2', 'fonts/zen-900.woff2'];
// あつまれと同じ部品：iPhone で文を文節で折る物（Chrome では何もしない）と、更新のお知らせ。無くても遊べるので、受け取れなくても止まらない
const SIDE = ['/js/box-phrase.js', '/js/budoux-ja.js', '/js/box-news.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES).then(() => Promise.all(SIDE.map((f) => c.add(f).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('kamikiri-') && k !== NAME).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    const base = new URL('./', location.href).pathname;
    if ((!u.pathname.startsWith(base) && !SIDE.includes(u.pathname)) || u.pathname.startsWith(base + 'api/')) return;
    const page = r.mode === 'navigate', key = page ? HOME : r;
    e.respondWith(fetch(r).then((q) => {
      if (q.ok && q.type === 'basic') { const c = q.clone(); e.waitUntil(caches.open(NAME).then((x) => x.put(key, c)).catch(() => {})); }
      // サーバーが作り直しの途中（5xx）の時も、画面は前に受け取った物で開く
      return page && q.status >= 500 ? caches.match(HOME).then((x) => x || q) : q;
    }).catch(() => caches.match(key).then((q) => q || Response.error())));
    return;
  }
});
