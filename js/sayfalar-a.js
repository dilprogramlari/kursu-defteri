// Kürsü Defteri — Bugün, Takvim, Etkinlik, İşler sayfaları
import { h, ikon, bosalt, tost, AYLAR, GUNLER_KISA, bugun, gunEkle, ayEkle, uzunTarih, kisaTarih, goreliGun, tarihNesne, tarihStr, haftaBasi, simdiSaat, kisalt, sade, onayla, gunFarki } from './ortak.js';
import { D, TURLER, ALANLAR, dersMi, alandaMi, ayarYaz, gunEtkinlikleri, aralikEtkinlikleri, notBekleyenler, aktifIsler, isKaydet, etkKaydet, anlatimVar, gecmisMi, etkKayitlari, dersHaftasi, etkSuresiDk, oncekiler } from './veri.js';
import { git, kart, bos, etkKarti, isSatiri, turRozeti, saatYazi, etkinlikFormu, etkinlikSilSor, anlatimFormu, isFormu, oncekilerPaneli, sesBolumu, fotoBolumu } from './bilesenler.js';
import { hatirlatmaPenceresi } from './ics.js';
import { googleBagli, anahtarGecerli, bekleyenVar, googleGiris, googleEsitle } from './google.js';

/* ================= BUGÜN ================= */
export function bugunSayfasi() {
  const b = bugun();
  const saat = new Date().getHours();
  const selam = saat < 11 ? 'Günaydın' : saat < 18 ? 'İyi günler' : 'İyi akşamlar';
  const ad = D.ayar.ad ? ', ' + D.ayar.ad : '';
  const bosUygulama = !D.etk.size && !D.ders.size && !D.is.size;
  const govde = h('div', { class: 'sayfa-ic' });
  govde.appendChild(h('div', { class: 'karsilama' }, h('p', { class: 'karsilama-tarih' }, uzunTarih(b)), h('h1', null, selam + ad)));

  if (bosUygulama) govde.appendChild(baslangicKarti());
  googleSerit(govde); yedekHatirlatici(govde);

  // Bugünkü program
  // Dersler ile programlar/toplantılar ayrı kartlarda
  const bugunkuler = gunEtkinlikleri(b).filter(e => !e.iptal);
  const bDers = bugunkuler.filter(dersMi), bDiger = bugunkuler.filter(e => !dersMi(e));
  const takvimBag = h('a', { class: 'baglanti', href: '#/takvim?gun=' + b }, 'Takvim');
  if (!bugunkuler.length) govde.appendChild(kart('Bugün', bos('Bugün için takvimde bir şey yok.', 'takvim', h('button', { class: 'dugme kucuk ikincil', onclick: () => etkinlikFormu(null, { tarih: b }) }, ikon('arti'), 'Ekle')), { sag: takvimBag }));
  if (bDers.length) govde.appendChild(kart('Bugünkü derslerim', h('div', { class: 'etk-liste' }, bDers.map(e => etkKarti(e))), { sag: takvimBag, sinif: 'ders-kart' }));
  if (bDiger.length) govde.appendChild(kart('Bugünkü programlar ve toplantılar', h('div', { class: 'etk-liste' }, bDiger.map(e => etkKarti(e))), { sag: bDers.length ? null : takvimBag }));

  // Not bekleyenler
  const bekleyen = notBekleyenler(30).slice(0, 4);
  if (bekleyen.length) {
    const tumu = notBekleyenler(30);
    const bekleyenSatir = e => h('div', { class: 'bekleyen-satir', style: { '--renk': (TURLER[e.tur] || TURLER.diger).renk } },
      h('a', { class: 'bekleyen-bilgi', href: '#/etkinlik/' + e.id },
        h('small', null, goreliGun(e.tarih) + (e.bas ? ' · ' + e.bas : '')),
        h('b', null, e.baslik),
        e.kurum || e.grup ? h('span', null, [e.kurum, e.grup].filter(Boolean).join(' · ')) : null),
      h('button', { class: 'dugme kucuk ana', onclick: () => anlatimFormu(e) }, ikon('kalem'), 'Yaz'));
    const bekDers = bekleyen.filter(dersMi), bekDiger = bekleyen.filter(e => !dersMi(e));
    const ikisi = bekDers.length && bekDiger.length;
    govde.appendChild(kart('Ne anlattınız?', h('div', { class: 'bekleyen-liste' },
      ikisi ? h('h4', { class: 'alan-baslik' }, 'Dersler') : null, bekDers.map(bekleyenSatir),
      ikisi ? h('h4', { class: 'alan-baslik' }, 'Programlar ve toplantılar') : null, bekDiger.map(bekleyenSatir),
      tumu.length > bekleyen.length ? h('p', { class: 'soluk kucuk' }, `ve ${tumu.length - bekleyen.length} etkinlik daha`) : null),
    { altBaslik: 'Not yazılmadı. Unutmadan iki üç cümle yeter.', sinif: 'vurgu-kart' }));
  }

  // İşler
  const isler = aktifIsler();
  const gunluk = isler.filter(i => (i.tarih && i.tarih <= b) || (!i.tarih && i.onemli)).sort(isSirala);
  const hizliGirdi = h('input', { type: 'text', placeholder: 'Yeni iş ekle… (ör. Sınav kâğıtlarını oku)', enterkeyhint: 'done', 'aria-label': 'Yeni iş' });
  hizliGirdi.addEventListener('keydown', async ev => {
    if (ev.key !== 'Enter' || !hizliGirdi.value.trim()) return;
    await isKaydet({ baslik: hizliGirdi.value.trim(), tarih: b, saat: '', liste: '', onemli: false, tekrar: 'yok', not: '' });
    tost('Bugünün işlerine eklendi.', 'iyi');
  });
  govde.appendChild(kart('İşlerim', h('div', null,
    h('div', { class: 'hizli-is' }, ikon('arti'), hizliGirdi),
    gunluk.length ? h('div', { class: 'is-liste' }, gunluk.slice(0, 8).map(i => isSatiri(i))) : h('p', { class: 'soluk kucuk bosluk-ust' }, 'Bugün için iş yok.'),
    gunluk.length > 8 ? h('a', { class: 'baglanti', href: '#/isler' }, `Tümünü gör (${gunluk.length})`) : null),
  { sag: h('a', { class: 'baglanti', href: '#/isler' }, 'Tüm işler') }));

  // Yaklaşan 7 gün
  const yakin = aralikEtkinlikleri(gunEkle(b, 1), gunEkle(b, 7)).filter(e => !e.iptal);
  const yakinKarti = (baslik, liste, sinif) => {
    if (!liste.length) return;
    const gruplar = new Map();
    liste.forEach(e => { if (!gruplar.has(e.tarih)) gruplar.set(e.tarih, []); gruplar.get(e.tarih).push(e); });
    govde.appendChild(kart(baslik, h('div', null, [...gruplar].map(([t, l]) => h('div', { class: 'gun-grubu' },
      h('h4', null, goreliGun(t), h('span', { class: 'soluk' }, ' · ' + kisaTarih(t))),
      h('div', { class: 'etk-liste' }, l.map(e => etkKarti(e)))))), { altBaslik: 'Önümüzdeki 7 gün', sinif }));
  };
  yakinKarti('Yaklaşan derslerim', yakin.filter(dersMi), 'ders-kart');
  yakinKarti('Yaklaşan programlar ve toplantılar', yakin.filter(e => !dersMi(e)));

  // Yakında aynı yere gidiyorsunuz
  const gorulen = new Set();
  const tekrarlar = aralikEtkinlikleri(b, gunEkle(b, 14)).filter(e => !e.iptal && e.kurum && e.tur === 'program' && !gecmisMi(e))
    .filter(e => { const k = sade(e.kurum); if (gorulen.has(k)) return false; gorulen.add(k); return true; })
    .map(e => ({ e, o: oncekiler(e) })).filter(x => x.o.buKurum.length).slice(0, 3);
  if (tekrarlar.length) {
    govde.appendChild(kart('Daha önce gittiğiniz yerler', h('div', { class: 'tekrar-liste' }, tekrarlar.map(({ e, o }) => {
      const son = o.buKurum[0];
      return h('a', { class: 'tekrar-satir', href: '#/etkinlik/' + e.id },
        h('div', null, h('b', null, e.kurum), h('span', { class: 'soluk' }, ` · ${goreliGun(e.tarih)}`)),
        h('div', { class: 'kucuk' }, `${o.buKurum.length} kez bulundunuz. Son: ${kisaTarih(son.tarih, true)} — ${son.anlatim?.konular?.length ? son.anlatim.konular.join(', ') : son.baslik}`),
        son.anlatim?.ornekler?.length ? h('div', { class: 'kucuk soluk' }, 'Kullandığınız örnekler: ' + son.anlatim.ornekler.join(', ')) : null);
    })), { altBaslik: 'Aynı konuşmayı tekrar etmemek için göz atın', sinif: 'bilgi-kart' }));
  }
  return { baslik: 'Bugün', govde, ana: true };
}
function isSirala(a, b) { return (b.onemli - a.onemli) || (a.tarih || '9999').localeCompare(b.tarih || '9999') || (a.saat || '99').localeCompare(b.saat || '99') || a.olusturma - b.olusturma; }
function baslangicKarti() {
  const adim = (n, baslik, metin, dugme) => h('div', { class: 'adim' }, h('span', { class: 'adim-no' }, n), h('div', null, h('b', null, baslik), h('p', null, metin), dugme || null));
  return kart('Hoş geldiniz', h('div', { class: 'adimlar' },
    h('p', null, 'Kürsü Defteri; derslerinizi, programlarınızı ve işlerinizi tutar. Asıl işi şu: bir yerde ne anlattığınızı saklar, oraya tekrar gittiğinizde size hatırlatır.'),
    adim(1, 'Derslerinizi ekleyin', 'Dersin adını, sınıfını ve haftalık saatlerini girin; bütün dönem takvime işlensin.', h('a', { class: 'dugme kucuk ana', href: '#/ders-yeni' }, 'Ders ekle')),
    adim(2, 'Programlarınızı takvime yazın', 'Seminer, konferans, söyleşi… Kurum adını yazmayı unutmayın.', h('button', { class: 'dugme kucuk ikincil', onclick: () => etkinlikFormu(null, { tur: 'program' }) }, 'Program ekle')),
    adim(3, 'Sonra ne anlattığınızı kaydedin', 'Kısa not, ses kaydı ya da fotoğraf. Ses kaydı cihazınızda yazıya çevrilir.'),
    adim(4, 'Uygulamayı ana ekrana ekleyin', 'Böylece telefon uygulaması gibi açılır ve verileriniz güvende kalır.', h('a', { class: 'dugme kucuk ikincil', href: '#/yardim' }, 'Nasıl?'))), { sinif: 'hosgeldin-kart' });
}
/** Google'a bağlı ama oturum süresi dolmuşsa: tek dokunuşla yenile ve eşitle */
function googleSerit(govde) {
  if (!googleBagli() || anahtarGecerli()) return;
  const son = D.ayar.googleSonEsitleme || 0;
  if (Date.now() - son < 6 * 3600e3 && !bekleyenVar()) return;
  govde.appendChild(h('div', { class: 'serit' }, ikon('yineleme'),
    h('div', null, h('b', null, 'Google Takvim ile eşitle.'), h('span', null, son ? ' Son eşitleme: ' + new Date(son).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.' : '')),
    h('button', { class: 'dugme kucuk ana', onclick: () => googleGiris({ sessiz: true }) }, 'Eşitle')));
}
function yedekHatirlatici(govde) {
  if (!D.etk.size && !D.is.size) return;
  const son = D.ayar.sonYedek;
  const gun = son ? Math.floor((Date.now() - son) / 864e5) : null;
  if (gun !== null && gun < 14) return;
  if (D.ayar.yedekErtele && Date.now() < D.ayar.yedekErtele) return;
  govde.appendChild(h('div', { class: 'serit uyari' }, ikon('yedek'),
    h('div', null, h('b', null, son ? `${gun} gündür yedek alınmadı.` : 'Henüz yedek almadınız.'), h('span', null, ' Verileriniz yalnız bu cihazda duruyor.')),
    h('a', { class: 'dugme kucuk ana', href: '#/yedek' }, 'Yedekle'),
    h('button', { class: 'ikon-dugme', 'aria-label': 'Daha sonra', onclick: async ev => { const m = await import('./veri.js'); await m.ayarYaz('yedekErtele', Date.now() + 3 * 864e5); ev.target.closest('.serit').remove(); } }, ikon('kapat'))));
}

/* ================= TAKVİM ================= */
export function takvimSayfasi(p, q) {
  const secili = q.get('gun') || bugun();
  const gorunum = q.get('g') || D.ayar.takvimGorunum || 'ay';
  const ay = secili.slice(0, 7) + '-01';
  const govde = h('div', { class: 'sayfa-ic takvim-sayfa' });
  const gorunumSec = h('div', { class: 'parcali kucuk' }, [['ay', 'Ay'], ['hafta', 'Hafta'], ['liste', 'Ajanda']].map(([k, ad]) =>
    h('button', { class: gorunum === k ? 'secili' : '', onclick: async () => { const m = await import('./veri.js'); m.ayarYaz('takvimGorunum', k); git(`#/takvim?gun=${secili}&g=${k}`); } }, ad)));
  const git2 = t => git(`#/takvim?gun=${t}&g=${gorunum}`);
  // Dersler / programlar ve toplantılar süzgeci (seçim hatırlanır)
  const alan = ALANLAR[D.ayar.takvimAlan] ? D.ayar.takvimAlan : 'tumu';
  const suz = l => l.filter(e => alandaMi(e, alan));
  govde.appendChild(h('div', { class: 'filtre-satir alan-secici' }, Object.entries(ALANLAR).map(([k, ad]) =>
    h('button', { class: 'filtre' + (alan === k ? ' secili' : ''), 'aria-pressed': String(alan === k), onclick: async () => { await ayarYaz('takvimAlan', k); git2(secili); setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 0); } }, ad))));
  if (gorunum === 'ay') {
    const d0 = tarihNesne(ay);
    const ilk = haftaBasi(ay);
    const sonGun = tarihStr(new Date(d0.getFullYear(), d0.getMonth() + 1, 0, 12));
    const etk = suz(aralikEtkinlikleri(ilk, gunEkle(ilk, 41)));
    const isGun = new Map(); aktifIsler().forEach(i => { if (i.tarih) isGun.set(i.tarih, (isGun.get(i.tarih) || 0) + 1); });
    const gunMap = new Map(); etk.forEach(e => { if (!gunMap.has(e.tarih)) gunMap.set(e.tarih, []); gunMap.get(e.tarih).push(e); });
    const satirSayisi = Math.ceil((gunFarki(ilk, sonGun) + 1) / 7);
    const izgara = h('div', { class: 'ay-izgara', role: 'grid' },
      ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(g => h('div', { class: 'ay-gun-adi' }, g)));
    for (let n = 0; n < satirSayisi * 7; n++) {
      const t = gunEkle(ilk, n);
      const l = (gunMap.get(t) || []).filter(e => !e.iptal);
      const disarda = t.slice(0, 7) !== ay.slice(0, 7);
      izgara.appendChild(h('button', { class: ['ay-gun', disarda ? 'disarda' : '', t === bugun() ? 'bugun' : '', t === secili ? 'secili' : ''].join(' '), onclick: () => git2(t), 'aria-label': uzunTarih(t) + (l.length ? `, ${l.length} etkinlik` : '') },
        h('span', { class: 'ay-no' }, String(+t.slice(8))),
        h('span', { class: 'ay-noktalar' }, l.slice(0, 4).map(e => h('i', { style: { background: (TURLER[e.tur] || TURLER.diger).renk } })), isGun.get(t) ? h('i', { class: 'is-nokta' }) : null),
        h('span', { class: 'ay-basliklar' }, l.slice(0, 3).map(e => h('em', { style: { '--renk': (TURLER[e.tur] || TURLER.diger).renk } }, (e.bas ? e.bas + ' ' : '') + e.baslik)))));
    }
    govde.appendChild(h('div', { class: 'takvim-ust' },
      h('button', { class: 'ikon-dugme', 'aria-label': 'Önceki ay', onclick: () => git2(ayEkle(ay, -1)) }, ikon('geri')),
      h('h2', null, `${AYLAR[d0.getMonth()]} ${d0.getFullYear()}`),
      h('button', { class: 'ikon-dugme', 'aria-label': 'Sonraki ay', onclick: () => git2(ayEkle(ay, 1)) }, ikon('ileri')),
      h('button', { class: 'dugme kucuk ikincil', onclick: () => git2(bugun()) }, 'Bugün'), gorunumSec));
    govde.appendChild(izgara);
    govde.appendChild(gunPaneli(secili, alan));
  } else if (gorunum === 'hafta') {
    const hb = haftaBasi(secili);
    const etk = suz(aralikEtkinlikleri(hb, gunEkle(hb, 6)));
    govde.appendChild(h('div', { class: 'takvim-ust' },
      h('button', { class: 'ikon-dugme', 'aria-label': 'Önceki hafta', onclick: () => git2(gunEkle(hb, -7)) }, ikon('geri')),
      h('h2', null, `${kisaTarih(hb)} – ${kisaTarih(gunEkle(hb, 6), true)}`),
      h('button', { class: 'ikon-dugme', 'aria-label': 'Sonraki hafta', onclick: () => git2(gunEkle(hb, 7)) }, ikon('ileri')),
      h('button', { class: 'dugme kucuk ikincil', onclick: () => git2(bugun()) }, 'Bugün'), gorunumSec));
    const liste = h('div', { class: 'hafta-liste' });
    for (let n = 0; n < 7; n++) {
      const t = gunEkle(hb, n);
      const l = etk.filter(e => e.tarih === t);
      liste.appendChild(h('div', { class: 'hafta-gun' + (t === bugun() ? ' bugun' : '') },
        h('div', { class: 'hafta-gun-ust' }, h('b', null, GUNLER_KISA[tarihNesne(t).getDay()] + ' ' + (+t.slice(8))), h('button', { class: 'ikon-dugme kucuk', 'aria-label': 'Bu güne ekle', onclick: () => etkinlikFormu(null, { tarih: t }) }, ikon('arti'))),
        l.length ? h('div', { class: 'etk-liste' }, l.map(e => etkKarti(e, { ipucu: false }))) : h('p', { class: 'soluk kucuk' }, '—')));
    }
    govde.appendChild(liste);
  } else {
    const bas = secili < bugun() ? secili : bugun();
    const etk = suz(aralikEtkinlikleri(bas, gunEkle(bas, 90)));
    govde.appendChild(h('div', { class: 'takvim-ust' }, h('h2', null, 'Ajanda · 90 gün'), h('span', { class: 'esnek' }), gorunumSec));
    if (!etk.length) govde.appendChild(bos('Önümüzdeki 90 günde takvimde bir şey yok.', 'takvim'));
    const gruplar = new Map(); etk.forEach(e => { if (!gruplar.has(e.tarih)) gruplar.set(e.tarih, []); gruplar.get(e.tarih).push(e); });
    let sonAy = '';
    for (const [t, l] of gruplar) {
      if (t.slice(0, 7) !== sonAy) { sonAy = t.slice(0, 7); govde.appendChild(h('h3', { class: 'ay-ayrac' }, `${AYLAR[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}`)); }
      govde.appendChild(h('div', { class: 'gun-grubu' }, h('h4', null, goreliGun(t), h('span', { class: 'soluk' }, ' · ' + uzunTarih(t))), h('div', { class: 'etk-liste' }, l.map(e => etkKarti(e)))));
    }
  }
  return { baslik: 'Takvim', govde, ana: true, sag: [h('button', { class: 'ikon-dugme', 'aria-label': 'Yeni etkinlik', onclick: () => etkinlikFormu(null, { tarih: secili >= bugun() ? secili : bugun() }) }, ikon('arti'))] };
}
function gunPaneli(t, alan = 'tumu') {
  const l = gunEtkinlikleri(t).filter(e => alandaMi(e, alan));
  const isler = aktifIsler().filter(i => i.tarih === t);
  return h('section', { class: 'kart gun-panel' },
    h('div', { class: 'kart-ust' }, h('h2', null, uzunTarih(t)), h('button', { class: 'dugme kucuk ana', onclick: () => etkinlikFormu(null, { tarih: t }) }, ikon('arti'), 'Ekle')),
    l.length ? h('div', { class: 'etk-liste' }, l.map(e => etkKarti(e))) : h('p', { class: 'soluk' }, 'Bu gün için etkinlik yok.'),
    isler.length ? h('div', { class: 'is-liste bosluk-ust' }, h('h4', null, 'Bu günün işleri'), isler.map(i => isSatiri(i, { tarihGoster: false }))) : null);
}

/* ================= ETKİNLİK ================= */
export function etkinlikSayfasi(p) {
  const e = D.etk.get(p.id);
  if (!e) return { baslik: 'Bulunamadı', geri: true, govde: bos('Bu etkinlik bulunamadı; silinmiş olabilir.', 'uyari') };
  const ders = e.dersId && D.ders.get(e.dersId);
  const a = e.anlatim || {};
  const gecmis = gecmisMi(e);
  const govde = h('div', { class: 'sayfa-ic etkinlik-sayfa' });
  const bilgi = (ik, metin, link) => metin ? h('div', { class: 'bilgi-satir' }, ikon(ik), link ? h('a', { href: link }, metin) : h('span', null, metin)) : null;
  govde.appendChild(h('section', { class: 'etk-baslik-kart', style: { '--renk': (TURLER[e.tur] || TURLER.diger).renk } },
    h('div', { class: 'rozetler' }, turRozeti(e.tur), e.googleId ? h('span', { class: 'rozet soluk-rozet', title: 'Google Takvim ile eşitleniyor' }, 'Google Takvim') : null, e.iptal ? h('span', { class: 'rozet soluk-rozet' }, 'İptal edildi') : null, ders && dersHaftasi(ders, e.tarih) ? h('span', { class: 'rozet' }, dersHaftasi(ders, e.tarih) + '. hafta') : null),
    h('h1', null, e.baslik),
    bilgi('takvim', uzunTarih(e.tarih) + ' · ' + saatYazi(e)),
    bilgi('kurum', e.kurum, e.kurum ? '#/yer/' + encodeURIComponent(e.kurum) : null),
    bilgi('konum', e.yer),
    bilgi('grup', e.grup),
    ders ? bilgi('kitap', ders.ad + (ders.donem ? ' · ' + ders.donem : ''), '#/ders/' + ders.id) : null,
    e.hatirlatma != null && !gecmis ? bilgi('zil', hatirlatmaYazi(e.hatirlatma)) : null,
    h('div', { class: 'etk-eylemler' },
      h('button', { class: 'dugme kucuk ikincil', onclick: () => etkinlikFormu(e) }, ikon('duzenle'), 'Düzenle'),
      h('button', { class: 'dugme kucuk ikincil', title: 'Aynı bilgilerle başka bir tarihe ya da yere yeni etkinlik', onclick: () => etkinlikFormu(null, { kopya: e }) }, ikon('kopya'), 'Çoğalt'),
      !gecmis ? h('button', { class: 'dugme kucuk ikincil', onclick: () => hatirlatmaPenceresi(e) }, ikon('zil'), 'Telefona hatırlatma') : null,
      h('button', { class: 'dugme kucuk ikincil', onclick: () => isFormu(null, { etkinlikId: e.id, tarih: e.tarih <= bugun() ? bugun() : e.tarih }) }, ikon('is'), 'İş ekle'),
      h('button', { class: 'dugme kucuk tehlike-cerceve', onclick: async () => { if (await etkinlikSilSor(e)) history.length > 1 ? history.back() : git('#/bugun'); } }, ikon('sil')))));

  if (e.hazirlik) govde.appendChild(kart('Hazırlık notu', h('p', { class: 'on-yazi' }, e.hazirlik)));

  const onceki = oncekilerPaneli(e);
  if (!gecmis && onceki) govde.appendChild(onceki);

  // Ne anlattım?
  const notVar = (a.konular?.length || a.metin || a.ornekler?.length || a.degerlendirme);
  const anl = h('div', { class: 'anlatim' });
  if (notVar) {
    if (a.konular?.length) anl.appendChild(h('div', { class: 'cipler' }, a.konular.map(k => h('span', { class: 'cip' }, k))));
    if (a.metin) anl.appendChild(h('p', { class: 'on-yazi' }, a.metin));
    if (a.ornekler?.length) anl.appendChild(h('div', { class: 'anlatim-alt' }, h('h4', null, 'Kullandığım örnekler'), h('ul', null, a.ornekler.map(o => h('li', null, o)))));
    if (a.katilimci) anl.appendChild(h('p', { class: 'kucuk' }, h('b', null, 'Katılımcı: '), a.katilimci));
    if (a.degerlendirme) anl.appendChild(h('div', { class: 'anlatim-alt' }, h('h4', null, 'Kendime not'), h('p', { class: 'on-yazi' }, a.degerlendirme)));
    if (a.etiketler?.length) anl.appendChild(h('div', { class: 'cipler' }, a.etiketler.map(k => h('span', { class: 'cip kucuk etiket-cip' }, '#' + k))));
  } else {
    const yer = e.tur === 'ders' ? 'Bu derste' : 'Burada';
    anl.appendChild(h('p', { class: 'soluk' }, gecmis ? `${yer} neler anlattığınızı yazın: konu başlıkları, örnekler, kendinize notlar. Bir dahaki sefere karşınıza çıkar.` : 'Bittikten sonra buraya ne anlattığınızı yazın. Konuşarak da yazabilirsiniz.'));
  }
  govde.appendChild(kart('Ne anlattım?', anl, { sag: h('button', { class: 'dugme kucuk ' + (notVar ? 'ikincil' : 'ana'), onclick: () => anlatimFormu(e) }, ikon('kalem'), notVar ? 'Düzenle' : 'Yaz'), sinif: 'anlatim-kart' }));

  govde.appendChild(sesBolumu(e));
  govde.appendChild(fotoBolumu(e));

  const bagliIsler = [...D.is.values()].filter(i => i.etkinlikId === e.id);
  if (bagliIsler.length) govde.appendChild(kart('Bu etkinlikle ilgili işler', h('div', { class: 'is-liste' }, bagliIsler.map(i => isSatiri(i)))));
  if (gecmis && onceki) govde.appendChild(onceki);
  return { baslik: TURLER[e.tur]?.ad || 'Etkinlik', geri: true, govde };
}
function hatirlatmaYazi(dk) {
  if (dk === 0) return 'Hatırlatma: tam vaktinde';
  if (dk < 60) return `Hatırlatma: ${dk} dakika önce`;
  if (dk < 1440) return `Hatırlatma: ${dk / 60} saat önce`;
  if (dk < 10080) return `Hatırlatma: ${dk / 1440} gün önce`;
  return 'Hatırlatma: 1 hafta önce';
}

/* ================= İŞLER ================= */
export function islerSayfasi(p, q) {
  const filtre = q.get('f') || 'aktif';
  const listeF = q.get('liste') || '';
  const b = bugun();
  const govde = h('div', { class: 'sayfa-ic' });
  const hizliGirdi = h('input', { type: 'text', placeholder: 'Yeni iş yazın ve Enter’a basın', enterkeyhint: 'done', 'aria-label': 'Yeni iş' });
  hizliGirdi.addEventListener('keydown', async ev => {
    if (ev.key !== 'Enter' || !hizliGirdi.value.trim()) return;
    await isKaydet({ baslik: hizliGirdi.value.trim(), tarih: '', saat: '', liste: listeF, onemli: false, tekrar: 'yok', not: '' });
    tost('Eklendi. Tarih vermek için üstüne dokunun.', 'iyi');
  });
  govde.appendChild(h('div', { class: 'hizli-is buyuk-girdi' }, ikon('arti'), hizliGirdi, h('button', { class: 'ikon-dugme', 'aria-label': 'Ayrıntılı ekle', onclick: () => isFormu(null, {}) }, ikon('duzenle'))));
  const listeler = [...new Set([...D.is.values()].map(x => x.liste).filter(Boolean))].sort((a, c) => a.localeCompare(c, 'tr'));
  govde.appendChild(h('div', { class: 'filtre-satir' },
    [['aktif', 'Yapılacaklar'], ['onemli', 'Önemli'], ['bitti', 'Tamamlananlar']].map(([k, ad]) => h('a', { class: 'filtre' + (filtre === k ? ' secili' : ''), href: `#/isler?f=${k}${listeF ? '&liste=' + encodeURIComponent(listeF) : ''}` }, ad)),
    listeler.length ? h('select', { class: 'kucuk-secim', 'aria-label': 'Liste', onchange: ev => git(`#/isler?f=${filtre}${ev.target.value ? '&liste=' + encodeURIComponent(ev.target.value) : ''}`) },
      h('option', { value: '' }, 'Tüm listeler'), listeler.map(l => h('option', { value: l, selected: l === listeF }, l))) : null));
  let tum = [...D.is.values()].filter(i => !listeF || i.liste === listeF);
  if (filtre === 'bitti') {
    const l = tum.filter(i => i.bitti).sort((a, c) => (c.bittiZaman || 0) - (a.bittiZaman || 0));
    govde.appendChild(l.length ? kart(null, h('div', { class: 'is-liste' }, l.slice(0, 200).map(i => isSatiri(i)))) : bos('Tamamlanmış iş yok.', 'is'));
    if (l.length) govde.appendChild(h('button', { class: 'dugme kucuk ikincil ortala', onclick: async () => {
      const eski = l.filter(i => (Date.now() - (i.bittiZaman || 0)) > 30 * 864e5);
      if (!eski.length) { tost('30 günden eski tamamlanmış iş yok.'); return; }
      if (await onayla(`30 günden önce tamamlanan ${eski.length} iş silinsin mi?`, { evet: 'Sil', tehlikeli: true })) { const m = await import('./veri.js'); for (const i of eski) await m.isSil(i.id); tost('Temizlendi.'); }
    } }, '30 günden eskileri temizle'));
    return { baslik: 'İşler', govde, ana: true };
  }
  tum = tum.filter(i => !i.bitti && (filtre !== 'onemli' || i.onemli));
  const gruplar = [
    ['Gecikmiş', tum.filter(i => i.tarih && i.tarih < b), 'gecikti-baslik'],
    ['Bugün', tum.filter(i => i.tarih === b)],
    ['Yarın', tum.filter(i => i.tarih === gunEkle(b, 1))],
    ['Bu hafta', tum.filter(i => i.tarih > gunEkle(b, 1) && i.tarih <= gunEkle(b, 7))],
    ['Daha sonra', tum.filter(i => i.tarih > gunEkle(b, 7))],
    ['Tarihsiz', tum.filter(i => !i.tarih)],
  ];
  let hic = true;
  for (const [ad, l, sinif] of gruplar) {
    if (!l.length) continue; hic = false;
    govde.appendChild(kart(ad + ` (${l.length})`, h('div', { class: 'is-liste' }, l.sort(isSirala).map(i => isSatiri(i, { tarihGoster: ad !== 'Bugün' && ad !== 'Yarın' }))), { sinif: sinif || '' }));
  }
  if (hic) govde.appendChild(bos(filtre === 'onemli' ? 'Yıldızlı iş yok.' : 'Yapılacak iş yok. Yukarıya yazarak ekleyebilirsiniz.', 'is'));
  return { baslik: 'İşler', govde, ana: true };
}
export { isSirala };
