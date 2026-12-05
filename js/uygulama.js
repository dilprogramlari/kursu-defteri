// Kürsü Defteri — ana iskelet: yönlendirme, düzen, tema, bildirim
import { h, ikon, bosalt, ekle, $, tost, sureYaz, bugun, zamanNesne, dakika, dkSaat } from './ortak.js';
import { D, yukle, degisince, kaliciIste, notBekleniyor } from './veri.js';
import { kaydedici, desifre } from './ses.js';
import { googleDonusu, googleBagli, anahtarGecerli, bekleyenVar, googleEsitle, ayriPencere } from './google.js';
import { hizliEkle, git } from './bilesenler.js';
import { bugunSayfasi, takvimSayfasi, etkinlikSayfasi, islerSayfasi } from './sayfalar-a.js';
import { derslerSayfasi, dersFormuSayfasi, dersSayfasi, yerlerSayfasi, yerSayfasi, anlattiklarimSayfasi, araSayfasi, menuSayfasi } from './sayfalar-b.js';
import { raporSayfasi } from './rapor.js';
import { ayarlarSayfasi, yedekSayfasi, takvimAktarSayfasi, yardimSayfasi } from './ayarlar.js';

export const IMZA = () => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'imza-logo'); s.setAttribute('viewBox', '4 25 102 32'); s.setAttribute('width', '64'); s.setAttribute('height', '20'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'imza');
  s.innerHTML = '<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M8 40 C24 30 40 30 52 42 L55 38 L58 42 C70 30 86 30 102 40"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".7" d="M52 42 L55 52 L58 42"/>';
  return h('div', { class: 'imza' }, s);
};

const YOLLAR = [
  [/^\/?$/, bugunSayfasi], [/^\/bugun$/, bugunSayfasi],
  [/^\/takvim$/, takvimSayfasi],
  [/^\/etkinlik\/(?<id>[\w-]+)$/, etkinlikSayfasi],
  [/^\/isler$/, islerSayfasi],
  [/^\/dersler$/, derslerSayfasi],
  [/^\/ders-yeni$/, dersFormuSayfasi],
  [/^\/ders-duzenle\/(?<id>[\w-]+)$/, dersFormuSayfasi],
  [/^\/ders-kopya\/(?<kopya>[\w-]+)$/, dersFormuSayfasi],
  [/^\/ders\/(?<id>[\w-]+)$/, dersSayfasi],
  [/^\/yerler$/, yerlerSayfasi],
  [/^\/yer\/(?<ad>.+)$/, yerSayfasi],
  [/^\/anlattiklarim$/, anlattiklarimSayfasi],
  [/^\/rapor$/, raporSayfasi],
  [/^\/ara$/, araSayfasi],
  [/^\/menu$/, menuSayfasi],
  [/^\/ayarlar$/, ayarlarSayfasi],
  [/^\/yedek$/, yedekSayfasi],
  [/^\/takvim-aktar$/, takvimAktarSayfasi],
  [/^\/yardim$/, yardimSayfasi],
];
const SEKMELER = [
  ['#/bugun', 'bugun', 'Bugün', y => y === '' || y === '/' || y === '/bugun'],
  ['#/takvim', 'takvim', 'Takvim', y => y.startsWith('/takvim') && !y.startsWith('/takvim-aktar')],
  ['+', 'arti', 'Ekle'],
  ['#/isler', 'is', 'İşler', y => y.startsWith('/isler')],
  ['#/menu', 'menu', 'Menü', y => /^\/(menu|dersler|ders|yer|anlattiklarim|rapor|ayarlar|yedek|takvim-aktar|yardim)/.test(y)],
];

let ana, ustBaslik, ustSol, ustSag, altCubuk, durumCubugu, kaydirmaHafiza = new Map();
function iskelet() {
  const kok = $('#uygulama');
  bosalt(kok);
  ustSol = h('div', { class: 'ust-sol' });
  ustBaslik = h('h1', { class: 'ust-baslik' });
  ustSag = h('div', { class: 'ust-sag' });
  const ust = h('header', { class: 'ust-cubuk yazdirma' }, ustSol, ustBaslik, ustSag);
  durumCubugu = h('div', { class: 'durum-cubugu yazdirma', 'aria-live': 'polite' });
  ana = h('main', { id: 'ana', tabindex: '-1' });
  altCubuk = h('nav', { class: 'alt-cubuk yazdirma', 'aria-label': 'Ana menü' });
  const yan = h('nav', { class: 'yan-cubuk yazdirma', 'aria-label': 'Ana menü' },
    h('div', { class: 'marka' }, h('img', { src: 'ikon.svg', alt: '', width: 34, height: 34 }), h('span', null, 'Kürsü Defteri')),
    h('button', { class: 'dugme ana tam', onclick: hizliEkle }, ikon('arti'), 'Ekle'),
    h('div', { class: 'yan-linkler' }));
  ekle(kok, [yan, h('div', { class: 'govde-sarmal' }, ust, durumCubugu, ana), altCubuk]);
}
function navCiz(yol) {
  bosalt(altCubuk);
  for (const [href, ik, ad, aktif] of SEKMELER) {
    if (href === '+') altCubuk.appendChild(h('button', { class: 'alt-ekle', 'aria-label': 'Ekle', onclick: hizliEkle }, ikon('arti')));
    else altCubuk.appendChild(h('a', { href, class: aktif(yol) ? 'aktif' : '', 'aria-current': aktif(yol) ? 'page' : null }, ikon(ik), h('span', null, ad)));
  }
  const yl = $('.yan-linkler'); bosalt(yl);
  const yanlar = [['#/bugun', 'bugun', 'Bugün'], ['#/takvim', 'takvim', 'Takvim'], ['#/isler', 'is', 'İşler'], ['#/dersler', 'kitap', 'Derslerim'], ['#/yerler', 'kurum', 'Kurumlar ve yerler'], ['#/anlattiklarim', 'not', 'Anlattıklarım'], ['#/rapor', 'rapor', 'Raporlar'], ['#/ara', 'ara', 'Ara'], ['#/yedek', 'yedek', 'Yedekle'], ['#/ayarlar', 'ayar', 'Ayarlar'], ['#/yardim', 'bilgi', 'Yardım']];
  for (const [href, ik, ad] of yanlar) {
    const y2 = href.slice(1);
    const aktif = y2 === '/bugun' ? (yol === '' || yol === '/' || yol === '/bugun') : yol === y2 || yol.startsWith(y2 + '/') || (y2 === '/dersler' && /^\/ders/.test(yol)) || (y2 === '/yerler' && yol.startsWith('/yer/'));
    yl.appendChild(h('a', { href, class: aktif ? 'aktif' : '' }, ikon(ik), h('span', null, ad)));
  }
}
let sonYol = null, sonSonuc = null;
function ciz({ kaydirmaKoru = false } = {}) {
  const tam = location.hash.slice(1) || '/bugun';
  const [yol, sorgu = ''] = tam.split('?');
  const q = new URLSearchParams(sorgu);
  let sonuc = null;
  for (const [re, f] of YOLLAR) { const m = yol.match(re); if (m) { try { sonuc = f(m.groups || {}, q); } catch (e) { console.error(e); sonuc = { baslik: 'Hata', geri: true, govde: h('div', { class: 'sayfa-ic' }, h('p', null, 'Bu sayfa açılırken bir sorun oldu: ' + e.message)) }; } break; } }
  if (!sonuc) { git('#/bugun'); return; }
  sonSonuc = sonuc;
  const ayniSayfa = sonYol === tam;
  const kaydirma = ayniSayfa || kaydirmaKoru ? window.scrollY : (kaydirmaHafiza.get(tam) || 0);
  if (sonYol && !ayniSayfa) kaydirmaHafiza.set(sonYol, window.scrollY);
  sonYol = tam;
  document.title = (sonuc.baslik && sonuc.baslik !== 'Bugün' ? sonuc.baslik + ' · ' : '') + 'Kürsü Defteri';
  ustBaslik.textContent = sonuc.baslik || '';
  bosalt(ustSol); bosalt(ustSag);
  if (sonuc.geri) ustSol.appendChild(h('button', { class: 'ikon-dugme', 'aria-label': 'Geri', onclick: () => { if (history.length > 1 && document.referrer !== undefined) history.back(); else git('#/bugun'); } }, ikon('geri')));
  else ustSol.appendChild(h('img', { class: 'ust-logo', src: 'ikon.svg', alt: '', width: 28, height: 28 }));
  (sonuc.sag || []).forEach(x => ustSag.appendChild(x));
  if (!yol.startsWith('/ara')) ustSag.appendChild(h('a', { class: 'ikon-dugme', href: '#/ara', 'aria-label': 'Ara' }, ikon('ara')));
  bosalt(ana).appendChild(sonuc.govde);
  document.body.classList.toggle('ana-sayfa', !!sonuc.ana);
  navCiz(yol);
  requestAnimationFrame(() => window.scrollTo(0, kaydirma));
}

/* ---------- Kayıt / deşifre durum çubuğu ---------- */
function durumCiz() {
  bosalt(durumCubugu);
  const et = kaydedici.etkin;
  if (et) {
    const e = D.etk.get(et.kayit.etkinlikId);
    durumCubugu.appendChild(h('a', { class: 'durum kayit' + (et.durakladi ? ' duraklatildi' : ''), href: '#/etkinlik/' + et.kayit.etkinlikId },
      h('span', { class: 'kirmizi-nokta nabiz' }), h('b', null, et.durakladi ? 'Kayıt duraklatıldı' : 'Kayıt sürüyor'), h('span', null, sureYaz(kaydedici.gecenSure())), h('span', { class: 'soluk' }, e ? e.baslik : '')));
  }
  if (desifre.calisan) {
    const k = D.kayit.get(desifre.calisan);
    durumCubugu.appendChild(h('a', { class: 'durum desifre', href: k ? '#/etkinlik/' + k.etkinlikId : '#/bugun' },
      ikon('yazi'), h('span', null, desifre.durum.metin || 'Yazıya çevriliyor…'), h('span', { class: 'ilerleme ince' }, h('i', { style: { width: Math.round(desifre.durum.oran * 100) + '%' } }))));
  }
  document.body.classList.toggle('durumlu', !!(et || desifre.calisan));
}

/* ---------- Tema ---------- */
export function temaUygula() {
  const t = D.ayar.tema || 'sistem';
  const koyu = t === 'koyu' || (t === 'sistem' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.tema = koyu ? 'koyu' : 'acik';
  document.documentElement.dataset.yazi = D.ayar.yazi || 'normal';
  const m = $('meta[name="theme-color"]'); if (m) m.content = koyu ? '#14181f' : '#f6f3ec';
}

/* ---------- Uygulama açıkken hatırlatma ---------- */
const gosterildi = new Set();
function hatirlatmaKontrol() {
  const simdi = Date.now();
  for (const e of D.etk.values()) {
    if (e.iptal || e.tumGun || !e.bas || e.tarih < bugun()) continue;
    const bas = zamanNesne(e.tarih, e.bas).getTime();
    const an = bas - (e.hatirlatma ?? 0) * 60000;
    if (e.hatirlatma != null && simdi >= an && simdi < bas + 60000 && !gosterildi.has(e.id)) {
      gosterildi.add(e.id);
      const dk = Math.round((bas - simdi) / 60000);
      const metin = `${e.baslik} — ${dk > 0 ? dk + ' dakika sonra' : 'şimdi'}${e.yer || e.kurum ? ' · ' + (e.yer || e.kurum) : ''}`;
      tost(metin);
      bildir(metin, e.id);
    }
    // bitişten 15 dk sonra "Ne anlattınız?"
    if (D.ayar.notHatirlat !== false && (e.tur === 'ders' || e.tur === 'program') && e.tarih === bugun() && notBekleniyor(e) && !gosterildi.has('not-' + e.id)) {
      const bit = zamanNesne(e.tarih, e.bit && dakika(e.bit) > dakika(e.bas) ? e.bit : dkSaat(Math.min(1439, dakika(e.bas) + 60))).getTime() + 15 * 60000;
      if (simdi >= bit && simdi < bit + 3 * 3600000) {
        gosterildi.add('not-' + e.id);
        const metin = `Ne anlattınız? “${e.baslik}” için not yazın.`;
        tost(metin);
        bildir(metin, 'not-' + e.id, '#/etkinlik/' + e.id);
      }
    }
  }
}
function bildir(metin, tag, adres) {
  try { if (Notification.permission === 'granted') navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification('Kürsü Defteri', { body: metin, icon: 'ikon-192.png', tag, data: { adres } }) : new Notification('Kürsü Defteri', { body: metin })); } catch (er) { /* */ }
}

/* ---------- Güncelleme ---------- */
function guncellemeIzle() {
  // Yeni sürüm kendiliğinden kurulur: uygulama boştayken (kayıt, yazıya çevirme, açık form, yazılan metin,
  // çalan ses yokken) sayfa yeni sürümle yenilenir. Meşgulse boşalana kadar beklenir.
  let yenilendi = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (yenilendi) return; yenilendi = true;
    sessionStorage.setItem('kd-guncellendi', '1'); location.reload();
  });
  const mesgulMu = () => {
    if (kaydedici.etkin || desifre.calisan || desifre.sira.length) return true;
    if (document.querySelector('.pencere')) return true; // açık form ya da seçim penceresi
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && (a.value || '').trim() && a.type !== 'search') return true;
    return !!document.querySelector('.oynatici[data-caliyor]');
  };
  let bekleyen = null, zaman = null;
  const dene = () => {
    clearTimeout(zaman);
    if (!bekleyen) return;
    if (mesgulMu()) { zaman = setTimeout(dene, 5000); return; }
    bekleyen.postMessage('guncelle'); bekleyen = null;
  };
  const yeniSurum = w => { bekleyen = w; dene(); };
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) yeniSurum(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) yeniSurum(w); });
    });
    // iPhone uygulamayı arka plandan geri getirince sayfa yeniden açılmaz: dönüşte yeni sürüm var mı bak
    let sonBakis = Date.now();
    const bak = () => { if (Date.now() - sonBakis < 60000) return; sonBakis = Date.now(); reg.update().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { bak(); dene(); } });
    setInterval(() => { sonBakis = 0; bak(); }, 3 * 3600 * 1000);
  }).catch(() => {});
  if (sessionStorage.getItem('kd-guncellendi')) { sessionStorage.removeItem('kd-guncellendi'); setTimeout(() => tost('Uygulama güncellendi.', 'iyi'), 600); }
}

let googleZaman = null;
function googleSonra() {
  if (!googleBagli() || !anahtarGecerli()) return;
  clearTimeout(googleZaman);
  googleZaman = setTimeout(() => { if (bekleyenVar()) googleEsitle({ sessiz: true }); }, 15000);
}

/* ---------- Başlat ---------- */
async function baslat() {
  try { await yukle(); }
  catch (e) { $('#uygulama').textContent = 'Veriler açılamadı. Tarayıcınız özel (gizli) moddaysa normal modda açın. Hata: ' + e.message; return; }
  temaUygula();
  const googleDondu = await googleDonusu().catch(() => false);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaUygula);
  iskelet();
  let bekleyen = null;
  degisince(neden => {
    if (neden === 'ayar') return;
    if (neden !== 'google') googleSonra();
    clearTimeout(bekleyen);
    bekleyen = setTimeout(tazele, 60);
  });
  // Kullanıcı yazarken ya da ses dinlerken sayfayı altından yenileme; işi bitince yenile
  let ertelendi = false;
  const mesgul = () => {
    const a = document.activeElement;
    if (a && a.closest && a.closest('main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && (a.value || '').trim()) return true;
    return !!document.querySelector('main .oynatici[data-caliyor]');
  };
  function tazele() {
    if (sonSonuc && sonSonuc.korun) return;
    if (mesgul()) { ertelendi = true; return; }
    ertelendi = false; ciz({ kaydirmaKoru: true });
  }
  const sonraTazele = () => setTimeout(() => { if (ertelendi) tazele(); }, 400);
  document.addEventListener('focusout', sonraTazele);
  document.addEventListener('ses-durdu', sonraTazele);
  kaydedici.dinleyiciler.add(durumCiz);
  desifre.dinleyiciler.add(durumCiz);
  window.addEventListener('hashchange', () => ciz());
  ciz();
  durumCiz();
  setInterval(hatirlatmaKontrol, 30000); hatirlatmaKontrol();
  // Google Takvim: açılışta, uygulamaya dönünce ve buradaki değişikliklerden sonra eşitle
  desifre.kurtar(); // yarıda kalan yazıya çevirme varsa sürdür
  if (googleDondu) googleEsitle().then(() => { if (ayriPencere) tost('Google Takvim bağlandı. Bu pencereyi “Bitti” ile kapatıp ana ekrandaki uygulamaya dönebilirsiniz.', 'iyi', { ad: 'Tamam', fn: () => {} }); });
  else if (googleBagli() && anahtarGecerli()) googleEsitle({ sessiz: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && googleBagli() && anahtarGecerli() && Date.now() - (D.ayar.googleSonEsitleme || 0) > 10 * 60e3) googleEsitle({ sessiz: true });
  });
  // iPhone ana ekran uygulaması: Google girişi ayrı bir Safari penceresinde biter. O pencere yeni anahtarı
  // yazınca bu sayfa onu görür ve kendini yeniler (bağlantı bilgisi veritabanından yeniden okunur).
  let sonAnahtar = localStorage.getItem('kursu-defteri-google');
  const anahtarDegistiMi = () => {
    const a = localStorage.getItem('kursu-defteri-google');
    if (a && a !== sonAnahtar && !mesgul() && !kaydedici.etkin) { sonAnahtar = a; location.reload(); }
  };
  window.addEventListener('storage', e => { if (e.key === 'kursu-defteri-google') anahtarDegistiMi(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') anahtarDegistiMi(); });
  window.addEventListener('focus', anahtarDegistiMi);
  // gün değişince ana sayfayı tazele
  let gun = bugun();
  setInterval(() => { if (bugun() !== gun) { gun = bugun(); ciz({ kaydirmaKoru: true }); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && bugun() !== gun) { gun = bugun(); ciz(); } });
  if ('serviceWorker' in navigator && location.protocol === 'https:') guncellemeIzle();
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) kaliciIste();
}
baslat();
