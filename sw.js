/* Kürsü Defteri — internetsiz çalışma (yalnız uygulama dosyaları önbelleğe alınır; verileriniz cihazdaki veritabanındadır) */
var SURUM = 'kursu-defteri-v1';
var DOSYALAR = ['./', 'index.html', 'stil.css', 'manifest.json', 'ikon.svg', 'ikon-180.png', 'ikon-192.png', 'ikon-512.png', 'ikon-maskeli-512.png',
  'js/uygulama.js', 'js/ortak.js', 'js/veri.js', 'js/bilesenler.js', 'js/sayfalar-a.js', 'js/sayfalar-b.js', 'js/rapor.js', 'js/ayarlar.js', 'js/ics.js', 'js/ses.js', 'js/desifre-isci.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(SURUM).then(function (c) { return c.addAll(DOSYALAR.map(function (d) { return new Request(d, { cache: 'reload' }); })); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('kursu-defteri-') === 0 && x !== SURUM; }).map(function (x) { return caches.delete(x); })); })); self.clients.claim(); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // model ve kütüphane dosyalarını tarayıcı kendisi önbelleğe alır
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || fetch(e.request); }));
});
self.addEventListener('notificationclick', function (e) { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (l) { if (l.length) return l[0].focus(); return self.clients.openWindow('./'); })); });
