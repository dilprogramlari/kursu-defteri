/* Kürsü Defteri — internetsiz çalışma (yalnız uygulama dosyaları önbelleğe alınır; verileriniz cihazdaki veritabanındadır) */
var SURUM = 'kursu-defteri-v14';
var KUTUPHANE = 'kursu-defteri-kutuphane'; // yazıya çevirme kütüphanesi (internetsiz çalışsın diye)
var DOSYALAR = ['./', 'index.html', 'stil.css', 'manifest.json', 'ikon.svg', 'ikon-180.png', 'ikon-192.png', 'ikon-512.png', 'ikon-maskeli-512.png',
  'js/uygulama.js', 'js/ortak.js', 'js/veri.js', 'js/bilesenler.js', 'js/sayfalar-a.js', 'js/sayfalar-b.js', 'js/rapor.js', 'js/ayarlar.js', 'js/ics.js', 'js/ses.js', 'js/m4a.js', 'js/desifre-isci.js', 'js/google.js', 'js/google-ayar.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(SURUM).then(function (c) { return c.addAll(DOSYALAR.map(function (d) { return new Request(d, { cache: 'reload' }); })); })); });
// yeni sürüm, kullanıcı "Yenile" deyince devreye girer (eski ve yeni dosyalar karışmasın)
self.addEventListener('message', function (e) { if (e.data === 'guncelle') self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('kursu-defteri-') === 0 && x !== SURUM && x !== KUTUPHANE; }).map(function (x) { return caches.delete(x); })); })); self.clients.claim(); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.indexOf('/npm/@huggingface/transformers@') === 0) {
    // sürümü sabit kütüphane: önce önbellek, yoksa indir ve sakla (model dosyalarını kütüphane kendisi saklar)
    e.respondWith(caches.open(KUTUPHANE).then(function (c) { return c.match(e.request).then(function (r) { return r || fetch(e.request).then(function (y) { if (y.ok) c.put(e.request, y.clone()); return y; }); }); }));
    return;
  }
  if (u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || fetch(e.request); }));
});
self.addEventListener('notificationclick', function (e) { e.notification.close(); var adres = (e.notification.data && e.notification.data.adres) || ''; e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (l) { if (l.length) { if (adres && l[0].navigate) l[0].navigate('./' + adres).catch(function () {}); return l[0].focus(); } return self.clients.openWindow('./' + adres); })); });
