// カミキリの「電波が切れても開ける」ための係。/kamikiri/ の中だけを受け持つ(あつまれ本体には、さわらない)
//
// ・画面(index.html)は、いつもサーバーへ取りに行く。つながらない時だけ、前に受け取った物を出す
//   → 新しい版を置いたら、次に開いた時にはもう新しい
// ・記録の受け渡し(/kamikiri/api/)と対戦(/socket.io/)には、いっさいさわらない
// ・書体は、いちど受け取った物を使いまわす
const NAME = 'kamikiri-1', FONTS = 'kamikiri-fonts-1', HOME = './';
const FILES = [HOME, 'manifest.webmanifest', 'icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('kamikiri-') && k !== NAME && k !== FONTS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    const base = new URL('./', location.href).pathname;
    if (!u.pathname.startsWith(base) || u.pathname.startsWith(base + 'api/')) return;
    const page = r.mode === 'navigate', key = page ? HOME : r;
    e.respondWith(fetch(r).then((q) => {
      if (q.ok && q.type === 'basic') { const c = q.clone(); e.waitUntil(caches.open(NAME).then((x) => x.put(key, c)).catch(() => {})); }
      // サーバーが作り直しの途中（5xx）の時も、画面は前に受け取った物で開く
      return page && q.status >= 500 ? caches.match(HOME).then((x) => x || q) : q;
    }).catch(() => caches.match(key).then((q) => q || Response.error())));
    return;
  }
  if (u.hostname === 'fonts.gstatic.com' || u.hostname === 'fonts.googleapis.com') {
    e.respondWith(caches.open(FONTS).then((x) => x.match(r).then((hit) => {
      const get = fetch(r).then((q) => { if (q.ok) e.waitUntil(x.put(r, q.clone()).catch(() => {})); return q; });
      if (hit) { if (u.hostname === 'fonts.googleapis.com') e.waitUntil(get.catch(() => {})); else get.catch(() => {}); return hit; }
      return get;
    })));
  }
});
