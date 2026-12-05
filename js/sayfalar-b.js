// Kürsü Defteri — Dersler, Yerler, Anlattıklarım, Ara, Menü
import { h, ikon, bosalt, tost, alan, onayla, secenekler, veriListesi, GUNLER, GUNLER_KISA, bugun, gunEkle, uzunTarih, kisaTarih, sade, kisalt, saatMetni, dakika, yeniId } from './ortak.js';
import { D, ALANLAR, dersKaydet, dersSil, dersOturumlari, dersTakvimeIsle, donemSecenekleri, donemBul, dersHaftasi, anlatimVar, etkSuresiDk, gecmisMi, kurumlar, benzersiz, anlatilanlar, ara, etkKayitlari } from './veri.js';
import { git, kart, bos, etkKarti, isSatiri, turRozeti, saatYazi } from './bilesenler.js';
import { hatirlatmaPenceresi } from './ics.js';

const GUN_SIRASI = [1, 2, 3, 4, 5, 6, 0];
export function saatOzeti(d) { return (d.saatler || []).filter(s => s.bas).sort((a, b) => GUN_SIRASI.indexOf(+a.gun) - GUN_SIRASI.indexOf(+b.gun) || a.bas.localeCompare(b.bas)).map(s => `${GUNLER_KISA[+s.gun]} ${s.bas}${s.bit ? '–' + s.bit : ''}`).join(', '); }

/* ================= DERSLER ================= */
export function derslerSayfasi() {
  const govde = h('div', { class: 'sayfa-ic' });
  const dersler = [...D.ders.values()];
  if (!dersler.length) {
    govde.appendChild(bos('Henüz ders eklemediniz. Dersin adını, sınıfını ve haftalık saatlerini bir kez girin; bütün dönem takvime işlensin.', 'kitap',
      h('a', { class: 'dugme ana', href: '#/ders-yeni' }, ikon('arti'), 'İlk dersi ekle')));
    return { baslik: 'Derslerim', govde, geri: true };
  }
  const simdiki = donemBul(bugun()).ad;
  const gruplar = new Map();
  dersler.forEach(d => { const k = d.donem || 'Dönemsiz'; if (!gruplar.has(k)) gruplar.set(k, []); gruplar.get(k).push(d); });
  const sirali = [...gruplar.keys()].sort((a, b) => (a === simdiki ? -1 : b === simdiki ? 1 : b.localeCompare(a, 'tr')));
  for (const k of sirali) {
    const l = gruplar.get(k).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    govde.appendChild(h('h3', { class: 'ay-ayrac' }, k, k === simdiki ? h('span', { class: 'rozet iyi-rozet' }, 'Bu dönem') : null));
    govde.appendChild(h('div', { class: 'ders-izgara' }, l.map(dersKarti)));
  }
  return { baslik: 'Derslerim', govde, geri: true, sag: [h('a', { class: 'ikon-dugme', href: '#/ders-yeni', 'aria-label': 'Yeni ders' }, ikon('arti'))] };
}
function dersKarti(d) {
  const ot = dersOturumlari(d.id).filter(e => !e.iptal);
  const yapilan = ot.filter(gecmisMi), notlu = yapilan.filter(anlatimVar);
  const oran = yapilan.length ? notlu.length / yapilan.length : 0;
  return h('a', { class: 'ders-kart', href: '#/ders/' + d.id },
    h('div', { class: 'ders-ad' }, d.ad, d.kod ? h('span', { class: 'soluk' }, ' · ' + d.kod) : null),
    h('div', { class: 'soluk kucuk' }, [d.grup, d.kurum].filter(Boolean).join(' · ')),
    saatOzeti(d) ? h('div', { class: 'kucuk' }, ikon('saat'), saatOzeti(d)) : null,
    h('div', { class: 'ders-ilerleme' }, h('div', { class: 'ilerleme ince' }, h('i', { style: { width: Math.round(oran * 100) + '%' } })),
      h('small', null, `${yapilan.length}/${ot.length} oturum yapıldı · ${notlu.length} notlu`)));
}

export function dersFormuSayfasi(p) {
  const mevcut = p.id ? D.ders.get(p.id) : null;
  if (p.id && !mevcut) return { baslik: 'Bulunamadı', geri: true, govde: bos('Ders bulunamadı.') };
  const kopyaKaynak = p.kopya ? D.ders.get(p.kopya) : null;
  const donemler = donemSecenekleri(3);
  const varsDonem = donemBul(bugun());
  // dönem sonuna 3 haftadan az kaldıysa bir sonrakini öner
  let onerilen = varsDonem;
  if (kopyaKaynak) { const i = donemler.findIndex(x => x.ad === kopyaKaynak.donem); onerilen = donemler[i + 1] || varsDonem; }
  else if (!mevcut) { const i = donemler.findIndex(x => x.ad === varsDonem.ad); if (gunEkle(bugun(), 21) > varsDonem.bit && donemler[i + 1]) onerilen = donemler[i + 1]; }
  const d = mevcut ? JSON.parse(JSON.stringify(mevcut)) : kopyaKaynak ? { ...JSON.parse(JSON.stringify(kopyaKaynak)), id: undefined, donem: onerilen.ad, basTarih: onerilen.bas, bitTarih: onerilen.bit, tatiller: [], silinenler: [] }
    : { ad: '', kod: '', kurum: ([...D.ders.values()].sort((a, b) => (b.olusturma || 0) - (a.olusturma || 0))[0] || {}).kurum || '', grup: '', donem: onerilen.ad, basTarih: onerilen.bas, bitTarih: onerilen.bit, saatler: [{ gun: 1, bas: '09:00', bit: '10:50', yer: '' }], tatiller: [], hatirlatma: null, not: '' };
  const g = {
    ad: h('input', { type: 'text', value: d.ad, placeholder: 'Ör. Eğitim Psikolojisi', required: true, list: 'dl-dersad', autocomplete: 'off' }),
    kod: h('input', { type: 'text', value: d.kod || '', placeholder: 'Ör. EĞT201', autocomplete: 'off' }),
    kurum: h('input', { type: 'text', value: d.kurum || '', list: 'dl-kurum2', placeholder: 'Ör. … Üniversitesi Eğitim Fakültesi', autocomplete: 'off' }),
    grup: h('input', { type: 'text', value: d.grup || '', list: 'dl-grup2', placeholder: 'Ör. Sınıf Öğretmenliği 2. sınıf A şubesi', autocomplete: 'off' }),
    donem: h('select', null, donemler.map(x => h('option', { value: x.ad, selected: x.ad === d.donem }, x.ad)), h('option', { value: '_ozel', selected: d.donem && !donemler.some(x => x.ad === d.donem) }, 'Başka (elle yazacağım)')),
    donemOzel: h('input', { type: 'text', value: d.donem && !donemler.some(x => x.ad === d.donem) ? d.donem : '', placeholder: 'Ör. 2026 Yaz Okulu' }),
    bas: h('input', { type: 'date', value: d.basTarih || '' }),
    bit: h('input', { type: 'date', value: d.bitTarih || '' }),
    hatirlatma: h('select', null, [['', 'Yok'], ['10', '10 dakika önce'], ['30', '30 dakika önce'], ['60', '1 saat önce'], ['1440', '1 gün önce']].map(([v, ad]) => h('option', { value: v, selected: String(d.hatirlatma ?? '') === v }, ad))),
    not: h('textarea', { rows: 4, placeholder: 'Dersin izlencesi, kaynak kitap, değerlendirme ölçütleri…' }, d.not || ''),
  };
  const ozelAlan = alan('Dönem adı', g.donemOzel); ozelAlan.style.display = g.donem.value === '_ozel' ? '' : 'none';
  g.donem.addEventListener('change', () => {
    ozelAlan.style.display = g.donem.value === '_ozel' ? '' : 'none';
    const x = donemler.find(y => y.ad === g.donem.value); if (x) { g.bas.value = x.bas; g.bit.value = x.bit; }
  });
  const saatKutu = h('div', { class: 'saat-satirlari' });
  const saatCiz = () => {
    bosalt(saatKutu);
    d.saatler.forEach((s, n) => saatKutu.appendChild(h('div', { class: 'saat-satir' },
      h('select', { 'aria-label': 'Gün', onchange: ev => { s.gun = +ev.target.value; } }, GUN_SIRASI.map(gn => h('option', { value: gn, selected: +s.gun === gn }, GUNLER[gn]))),
      h('input', { type: 'time', value: s.bas, 'aria-label': 'Başlangıç', onchange: ev => { s.bas = ev.target.value; } }),
      h('input', { type: 'time', value: s.bit, 'aria-label': 'Bitiş', onchange: ev => { s.bit = ev.target.value; } }),
      h('input', { type: 'text', value: s.yer || '', placeholder: 'Derslik', 'aria-label': 'Derslik', onchange: ev => { s.yer = ev.target.value; } }),
      h('button', { type: 'button', class: 'ikon-dugme', 'aria-label': 'Satırı sil', onclick: () => { d.saatler.splice(n, 1); saatCiz(); } }, ikon('kapat')))));
    saatKutu.appendChild(h('button', { type: 'button', class: 'dugme kucuk ikincil', onclick: () => { const son = d.saatler[d.saatler.length - 1]; d.saatler.push(son ? { ...son, gun: GUN_SIRASI[(GUN_SIRASI.indexOf(+son.gun) + 1) % 7] } : { gun: 1, bas: '09:00', bit: '10:50', yer: '' }); saatCiz(); } }, ikon('arti'), 'Ders saati ekle'));
  };
  saatCiz();
  const tatilKutu = h('div', { class: 'cipler' });
  const tatilGirdi = h('input', { type: 'date', 'aria-label': 'Ders yapılmayacak gün' });
  const tatilCiz = () => { bosalt(tatilKutu); d.tatiller.sort().forEach((t, n) => tatilKutu.appendChild(h('span', { class: 'cip' }, kisaTarih(t, true), h('button', { type: 'button', 'aria-label': 'Kaldır', onclick: () => { d.tatiller.splice(n, 1); tatilCiz(); } }, ikon('kapat'))))); };
  tatilGirdi.addEventListener('change', () => { if (tatilGirdi.value && !d.tatiller.includes(tatilGirdi.value)) { d.tatiller.push(tatilGirdi.value); tatilCiz(); } tatilGirdi.value = ''; });
  tatilCiz();
  const form = h('form', { class: 'form kart', onsubmit: async ev => {
    ev.preventDefault();
    if (!g.ad.value.trim()) { tost('Dersin adını yazın.', 'kotu'); g.ad.focus(); return; }
    if (g.bas.value && g.bit.value && g.bit.value < g.bas.value) { tost('Bitiş tarihi başlangıçtan önce olamaz.', 'kotu'); return; }
    Object.assign(d, { ad: g.ad.value.trim(), kod: g.kod.value.trim(), kurum: g.kurum.value.trim(), grup: g.grup.value.trim(),
      donem: g.donem.value === '_ozel' ? (g.donemOzel.value.trim() || 'Dönemsiz') : g.donem.value, basTarih: g.bas.value, bitTarih: g.bit.value,
      saatler: d.saatler.filter(s => s.bas), hatirlatma: g.hatirlatma.value === '' ? null : +g.hatirlatma.value, not: g.not.value.trim() });
    const kayit = await dersKaydet(d);
    if (kayit.saatler.length && kayit.basTarih && kayit.bitTarih) {
      const r = await dersTakvimeIsle(kayit, { bugundenItibaren: !!mevcut });
      tost(mevcut ? `Takvim güncellendi: ${r.eklenen} oturum.` : `${r.eklenen} ders oturumu takvime işlendi.`, 'iyi');
    } else tost('Ders kaydedildi.', 'iyi');
    git('#/ders/' + kayit.id);
  } },
    kopyaKaynak ? h('div', { class: 'bilgi-kutu' }, ikon('kopya'), h('div', null, `“${kopyaKaynak.ad}” dersinin bilgileri yeni dönem için kopyalandı. Tarihleri kontrol edin.`)) : null,
    alan('Dersin adı', g.ad),
    h('div', { class: 'ikili' }, alan('Ders kodu', g.kod), alan('Sınıf / şube', g.grup)),
    alan('Kurum / fakülte', g.kurum),
    alan('Dönem', g.donem), ozelAlan,
    h('div', { class: 'ikili' }, alan('Dönem başlangıcı', g.bas), alan('Dönem bitişi', g.bit)),
    h('div', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Haftalık ders saatleri'), saatKutu, h('small', { class: 'alan-ipucu' }, 'Her satır bir ders saatidir. Bu saatler dönem boyunca takvime işlenir.')),
    h('div', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Ders yapılmayacak günler (tatil, sınav haftası…)'), h('div', { class: 'satir-arasi sola' }, tatilGirdi), tatilKutu),
    alan('Hatırlatma', g.hatirlatma),
    alan('Ders hakkında not / izlence', g.not),
    veriListesi('dl-kurum2', kurumlar().map(k => k.ad)), veriListesi('dl-grup2', benzersiz(x => x.grup)), veriListesi('dl-dersad', [...new Set([...D.ders.values()].map(x => x.ad))]),
    h('div', { class: 'dugmeler yapiskan' },
      h('button', { type: 'button', class: 'dugme ikincil', onclick: () => history.back() }, 'Vazgeç'),
      h('button', { type: 'submit', class: 'dugme ana' }, mevcut ? 'Kaydet ve takvimi güncelle' : 'Dersi ekle')));
  return { baslik: mevcut ? 'Dersi düzenle' : 'Yeni ders', geri: true, korun: true, govde: h('div', { class: 'sayfa-ic dar' }, form) };
}

export function dersSayfasi(p) {
  const d = D.ders.get(p.id);
  if (!d) return { baslik: 'Bulunamadı', geri: true, govde: bos('Ders bulunamadı; silinmiş olabilir.') };
  const ot = dersOturumlari(d.id);
  const yapilan = ot.filter(e => gecmisMi(e) && !e.iptal), notlu = yapilan.filter(anlatimVar);
  const dk = yapilan.reduce((t, e) => t + etkSuresiDk(e), 0);
  const govde = h('div', { class: 'sayfa-ic' });
  govde.appendChild(h('section', { class: 'etk-baslik-kart', style: { '--renk': 'var(--ders)' } },
    h('div', { class: 'rozetler' }, h('span', { class: 'rozet tur-ders' }, 'Ders'), d.donem ? h('span', { class: 'rozet' }, d.donem) : null, d.kod ? h('span', { class: 'rozet' }, d.kod) : null),
    h('h1', null, d.ad),
    d.grup ? h('div', { class: 'bilgi-satir' }, ikon('grup'), d.grup) : null,
    d.kurum ? h('div', { class: 'bilgi-satir' }, ikon('kurum'), h('a', { href: '#/yer/' + encodeURIComponent(d.kurum) }, d.kurum)) : null,
    saatOzeti(d) ? h('div', { class: 'bilgi-satir' }, ikon('saat'), saatOzeti(d)) : null,
    d.basTarih ? h('div', { class: 'bilgi-satir' }, ikon('takvim'), `${uzunTarih(d.basTarih, false)} – ${uzunTarih(d.bitTarih, false)}`) : null,
    h('div', { class: 'istatistikler' },
      h('div', null, h('b', null, String(yapilan.length)), h('small', null, 'yapılan oturum')),
      h('div', null, h('b', null, String(ot.filter(e => !e.iptal).length - yapilan.length)), h('small', null, 'kalan oturum')),
      h('div', null, h('b', null, String(notlu.length)), h('small', null, 'notlu oturum')),
      h('div', null, h('b', null, saatMetni(dk)), h('small', null, 'toplam süre'))),
    h('div', { class: 'etk-eylemler' },
      h('a', { class: 'dugme kucuk ana', href: `#/rapor?kapsam=ders:${d.id}&tip=donem&t=${d.basTarih || bugun()}` }, ikon('rapor'), 'Rapor'),
      h('a', { class: 'dugme kucuk ikincil', href: '#/ders-duzenle/' + d.id }, ikon('duzenle'), 'Düzenle'),
      h('button', { class: 'dugme kucuk ikincil', onclick: () => dersMenusu(d) }, ikon('menu'), 'Diğer'))));
  if (d.not) govde.appendChild(kart('Ders notu / izlence', h('p', { class: 'on-yazi' }, d.not)));
  // önceki yıllardaki aynı ders
  const benzer = [...D.ders.values()].filter(x => x.id !== d.id && sade(x.ad) === sade(d.ad)).sort((a, b) => (b.basTarih || '').localeCompare(a.basTarih || ''));
  const karsilastir = benzer[0];
  const eskiHafta = new Map();
  if (karsilastir) dersOturumlari(karsilastir.id).forEach(e => { const hf = dersHaftasi(karsilastir, e.tarih); if (hf && anlatimVar(e)) { if (!eskiHafta.has(hf)) eskiHafta.set(hf, []); eskiHafta.get(hf).push(e); } });
  if (!ot.length) govde.appendChild(bos('Bu dersin takvimde oturumu yok. Haftalık ders saatlerini ve dönem tarihlerini girip kaydedin.', 'takvim', h('a', { class: 'dugme ana kucuk', href: '#/ders-duzenle/' + d.id }, 'Saatleri gir')));
  else {
    const haftalar = new Map();
    ot.forEach(e => { const hf = dersHaftasi(d, e.tarih) || 0; if (!haftalar.has(hf)) haftalar.set(hf, []); haftalar.get(hf).push(e); });
    const liste = h('div', { class: 'hafta-akis' });
    for (const [hf, l] of haftalar) {
      const eski = eskiHafta.get(hf);
      liste.appendChild(h('div', { class: 'akis-hafta' },
        h('div', { class: 'akis-no' }, hf ? hf + '.' : '–', h('small', null, 'hafta')),
        h('div', { class: 'akis-icerik' },
          l.map(e => {
            const a = e.anlatim || {};
            return h('a', { class: 'akis-oturum' + (gecmisMi(e) ? ' gecmis' : '') + (e.iptal ? ' iptal' : ''), href: '#/etkinlik/' + e.id },
              h('div', { class: 'akis-tarih' }, kisaTarih(e.tarih), ' · ', saatYazi(e), e.iptal ? h('span', { class: 'rozet soluk-rozet' }, 'İptal') : null),
              a.konular?.length ? h('div', { class: 'akis-konu' }, a.konular.join(' · ')) : a.metin ? h('div', { class: 'akis-konu' }, kisalt(a.metin, 100)) :
                gecmisMi(e) && !e.iptal ? h('div', { class: 'akis-bos' }, etkKayitlari(e.id).length ? 'Ses kaydı var, not yazılmadı' : 'Not yazılmadı — dokunun') : h('div', { class: 'akis-bos' }, 'Henüz yapılmadı'));
          }),
          eski ? h('div', { class: 'akis-eski' }, h('small', null, `${karsilastir.donem || 'Önceki dönem'}: `), eski.map(e => e.anlatim?.konular?.length ? e.anlatim.konular.join(' · ') : kisalt(e.anlatim?.metin || '', 80)).join(' / ')) : null)));
    }
    govde.appendChild(kart('Haftalık akış', liste, { altBaslik: karsilastir ? `Gri satırlar: ${karsilastir.donem || 'önceki dönem'} aynı haftada anlattıklarınız` : 'Her hafta ne anlattığınız' }));
  }
  if (benzer.length) govde.appendChild(kart('Bu dersin diğer dönemleri', h('div', { class: 'ders-izgara' }, benzer.map(dersKarti))));
  return { baslik: 'Ders', geri: true, govde };
}
async function dersMenusu(d) {
  const s = await secenekler(d.ad, [
    { deger: 'telefon', ad: 'Ders saatlerini telefon takvimine ekle', aciklama: 'Kalan oturumlar, hatırlatmalarıyla', ikon: 'zil' },
    { deger: 'guncelle', ad: 'Takvimi yeniden oluştur', aciklama: 'Bugünden sonraki notsuz oturumlar saatlere göre yeniden işlenir', ikon: 'yineleme' },
    { deger: 'kopya', ad: 'Yeni döneme kopyala', aciklama: 'Aynı dersi başka dönem / yıl için açar', ikon: 'kopya' },
    { deger: 'oturum', ad: 'Ek oturum ekle', aciklama: 'Telafi dersi gibi', ikon: 'arti' },
    { deger: 'sil', ad: 'Dersi sil', ikon: 'sil', tehlike: true }]);
  if (s === 'telefon') { const l = dersOturumlari(d.id).filter(e => !gecmisMi(e) && !e.iptal); if (!l.length) tost('Kalan oturum yok.'); else hatirlatmaPenceresi(l.map(e => ({ ...e, hatirlatma: e.hatirlatma ?? d.hatirlatma })), 'Ders saatlerini telefona ekle'); }
  if (s === 'guncelle') { const r = await dersTakvimeIsle(d, { bugundenItibaren: true }); tost(`${r.eklenen} oturum işlendi; ${r.korunan} oturum korundu.`, 'iyi'); }
  if (s === 'kopya') git('#/ders-kopya/' + d.id);
  if (s === 'oturum') { const { etkinlikFormu } = await import('./bilesenler.js'); etkinlikFormu(null, { dersId: d.id, tur: 'ders', tarih: bugun() }); }
  if (s === 'sil') {
    const s2 = await secenekler('Ders silinsin mi?', [
      { deger: 'hepsi', ad: 'Dersi ve notsuz oturumlarını sil', aciklama: 'Notu, sesi ya da fotoğrafı olan oturumlar takvimde kalır.', ikon: 'sil', tehlike: true },
      { deger: 'yalniz', ad: 'Yalnız dersi sil, oturumlar takvimde kalsın', ikon: 'sil', tehlike: true }]);
    if (!s2) return;
    await dersSil(d.id, s2 === 'hepsi'); tost('Ders silindi.'); git('#/dersler');
  }
}

/* ================= YERLER ================= */
export function yerlerSayfasi(p, q) {
  const govde = h('div', { class: 'sayfa-ic' });
  const l = kurumlar();
  if (!l.length) { govde.appendChild(bos('Etkinliklere kurum adı yazdığınızda, “Nerede ne konuştum?” arşivi burada oluşur.', 'kurum')); return { baslik: 'Kurumlar ve yerler', geri: true, govde }; }
  const girdi = h('input', { type: 'search', placeholder: 'Kurum ara…', class: 'arama-girdi', 'aria-label': 'Kurum ara' });
  const liste = h('div', { class: 'yer-liste' });
  const ciz = () => {
    bosalt(liste);
    const s = sade(girdi.value);
    l.filter(k => !s || k.anahtar.includes(s)).sort((a, b) => (b.son || '').localeCompare(a.son || '')).forEach(k => liste.appendChild(h('a', { class: 'yer-satir', href: '#/yer/' + encodeURIComponent(k.ad) },
      h('div', { class: 'yer-simge' }, ikon('kurum')),
      h('div', null, h('b', null, k.ad), h('div', { class: 'soluk kucuk' }, `${k.sayi} etkinlik${k.son ? ' · son: ' + kisaTarih(k.son, true) : ''}`)),
      ikon('ileri', 'soluk'))));
  };
  girdi.addEventListener('input', ciz); ciz();
  govde.appendChild(h('div', { class: 'kart' }, girdi, liste));
  return { baslik: 'Kurumlar ve yerler', geri: true, govde };
}
export function yerSayfasi(p) {
  const ad = decodeURIComponent(p.ad);
  const k = sade(ad);
  const l = [...D.etk.values()].filter(e => sade(e.kurum) === k).sort((a, b) => b.tarih.localeCompare(a.tarih) || (b.bas || '').localeCompare(a.bas || ''));
  const govde = h('div', { class: 'sayfa-ic' });
  const gecmis = l.filter(gecmisMi), gelecek = l.filter(e => !gecmisMi(e));
  const konuSay = new Map();
  gecmis.forEach(e => (e.anlatim?.konular || []).forEach(x => { const s = sade(x); const o = konuSay.get(s) || { ad: x, n: 0 }; o.n++; konuSay.set(s, o); }));
  govde.appendChild(h('section', { class: 'etk-baslik-kart', style: { '--renk': 'var(--ana)' } },
    h('h1', null, ad),
    h('div', { class: 'istatistikler' },
      h('div', null, h('b', null, String(gecmis.length)), h('small', null, 'yapılmış')),
      h('div', null, h('b', null, String(gelecek.length)), h('small', null, 'planlanan')),
      h('div', null, h('b', null, gecmis.length ? kisaTarih(gecmis[gecmis.length - 1].tarih, true) : '—'), h('small', null, 'ilk')),
      h('div', null, h('b', null, gecmis.length ? kisaTarih(gecmis[0].tarih, true) : '—'), h('small', null, 'son'))),
    h('div', { class: 'etk-eylemler' }, h('a', { class: 'dugme kucuk ana', href: `#/rapor?kapsam=kurum:${encodeURIComponent(ad)}&tip=hepsi` }, ikon('rapor'), 'Bu kurumun raporu'))));
  if (konuSay.size) govde.appendChild(kart('Burada anlattığım konular', h('div', { class: 'cipler' }, [...konuSay.values()].sort((a, b) => b.n - a.n).map(o => h('span', { class: 'cip' }, o.ad, o.n > 1 ? h('b', { class: 'cip-sayi' }, '×' + o.n) : null)))));
  if (gelecek.length) govde.appendChild(kart('Planlanan', h('div', { class: 'etk-liste' }, gelecek.reverse().map(e => etkKarti(e, { tarihGoster: true, ipucu: false })))));
  govde.appendChild(kart('Geçmiş', gecmis.length ? h('div', { class: 'zaman-cizgisi' }, gecmis.map(e => {
    const a = e.anlatim || {};
    return h('a', { class: 'zc-oge', href: '#/etkinlik/' + e.id },
      h('div', { class: 'zc-tarih' }, uzunTarih(e.tarih, false)),
      h('div', { class: 'zc-baslik' }, turRozeti(e.tur), ' ', e.baslik, e.grup ? h('span', { class: 'soluk' }, ' · ' + e.grup) : null),
      a.konular?.length ? h('div', { class: 'cipler' }, a.konular.map(x => h('span', { class: 'cip kucuk' }, x))) : null,
      a.metin ? h('p', { class: 'kucuk' }, kisalt(a.metin, 220)) : null,
      a.ornekler?.length ? h('p', { class: 'kucuk' }, h('b', null, 'Örnekler: '), a.ornekler.join(', ')) : null,
      !anlatimVar(e) ? h('p', { class: 'soluk kucuk' }, 'Not yazılmamış') : null);
  })) : h('p', { class: 'soluk' }, 'Henüz geçmiş etkinlik yok.')));
  return { baslik: 'Kurum', geri: true, govde };
}

/* ================= ANLATTIKLARIM ================= */
export function anlattiklarimSayfasi(p, q) {
  const sekme = q.get('s') || 'konular';
  const bolum = ALANLAR[q.get('a')] ? q.get('a') : 'tumu';
  const govde = h('div', { class: 'sayfa-ic' });
  govde.appendChild(h('p', { class: 'soluk giris-metni' }, 'Bugüne kadar anlattığınız konular, kullandığınız örnek ve hikâyeler; nerede, ne zaman. Aynı yere aynı şeyle gitmemek için.'));
  govde.appendChild(h('div', { class: 'filtre-satir' }, [['konular', 'Konular'], ['ornekler', 'Örnekler ve hikâyeler'], ['etiketler', 'Etiketler']].map(([k, ad]) => h('a', { class: 'filtre' + (sekme === k ? ' secili' : ''), href: `#/anlattiklarim?s=${k}&a=${bolum}` }, ad))));
  govde.appendChild(h('div', { class: 'filtre-satir alan-secici' }, Object.entries(ALANLAR).map(([k, ad]) => h('a', { class: 'filtre kucuk-filtre' + (bolum === k ? ' secili' : ''), href: `#/anlattiklarim?s=${sekme}&a=${k}` }, ad))));
  const l = anlatilanlar(sekme, bolum);
  if (!l.length) { govde.appendChild(bos(bolum === 'tumu' ? 'Henüz kayıt yok. Etkinliklerin “Ne anlattım?” bölümüne yazdıklarınız burada toplanır.' : (bolum === 'ders' ? 'Derslerinizde' : 'Programlarınızda ve toplantılarınızda') + ' henüz kayıt yok.', 'not')); return { baslik: 'Anlattıklarım', geri: true, govde }; }
  const girdi = h('input', { type: 'search', placeholder: 'Ara…', class: 'arama-girdi', 'aria-label': 'Ara' });
  const liste = h('div', { class: 'banka-liste' });
  const ciz = () => {
    bosalt(liste);
    const s = sade(girdi.value);
    l.filter(o => !s || sade(o.ad).includes(s)).forEach(o => {
      const det = h('details', { class: 'banka-oge' },
        h('summary', null, h('b', null, o.ad), h('span', { class: 'rozet' }, o.kullanim.length + ' kez'), h('small', { class: 'soluk' }, ' son: ' + kisaTarih(o.kullanim[0].tarih, true))),
        h('div', { class: 'banka-kullanim' }, o.kullanim.map(e => h('a', { href: '#/etkinlik/' + e.id }, h('span', null, kisaTarih(e.tarih, true)), h('span', null, e.baslik), h('span', { class: 'soluk' }, e.kurum || '')))));
      liste.appendChild(det);
    });
  };
  girdi.addEventListener('input', ciz); ciz();
  govde.appendChild(h('div', { class: 'kart' }, girdi, liste));
  return { baslik: 'Anlattıklarım', geri: true, govde };
}

/* ================= ARA ================= */
export function araSayfasi(p, q) {
  const govde = h('div', { class: 'sayfa-ic' });
  const girdi = h('input', { type: 'search', placeholder: 'Konu, kurum, kişi, kelime… (ses yazıları dahil)', class: 'arama-girdi buyuk', value: q.get('q') || '', 'aria-label': 'Ara', enterkeyhint: 'search' });
  const sonuc = h('div', { class: 'arama-sonuc' });
  let zaman;
  const ciz = () => {
    bosalt(sonuc);
    const s = girdi.value.trim();
    if (s.length < 2) { sonuc.appendChild(h('p', { class: 'soluk' }, 'En az iki harf yazın. Türkçe karakterleri yazmasanız da bulur (ör. “ogretmen”).')); return; }
    const l = ara(s);
    if (!l.length) { sonuc.appendChild(bos(`“${s}” için sonuç yok.`, 'ara')); return; }
    sonuc.appendChild(h('p', { class: 'soluk kucuk' }, `${l.length} sonuç`));
    l.slice(0, 150).forEach(r => {
      const parca = alinti(r.metin, s);
      if (r.tur === 'etk') sonuc.appendChild(h('a', { class: 'arama-oge', href: '#/etkinlik/' + r.nesne.id }, h('div', null, turRozeti(r.nesne.tur), h('b', null, ' ' + r.nesne.baslik), h('span', { class: 'soluk' }, ' · ' + kisaTarih(r.nesne.tarih, true) + (r.nesne.kurum ? ' · ' + r.nesne.kurum : ''))), parca));
      if (r.tur === 'is') sonuc.appendChild(h('div', { class: 'arama-oge' }, isSatiri(r.nesne)));
      if (r.tur === 'ders') sonuc.appendChild(h('a', { class: 'arama-oge', href: '#/ders/' + r.nesne.id }, h('div', null, h('span', { class: 'rozet tur-ders' }, 'Ders'), h('b', null, ' ' + r.nesne.ad), h('span', { class: 'soluk' }, ' · ' + (r.nesne.donem || ''))), parca));
    });
  };
  girdi.addEventListener('input', () => { clearTimeout(zaman); zaman = setTimeout(() => { history.replaceState(null, '', '#/ara?q=' + encodeURIComponent(girdi.value)); ciz(); }, 200); });
  govde.appendChild(girdi); govde.appendChild(sonuc);
  ciz();
  setTimeout(() => girdi.focus(), 100);
  return { baslik: 'Ara', geri: true, korun: true, govde };
}
function alinti(metin, sorgu) {
  const s = sade(metin), k = sade(sorgu).split(' ')[0];
  const i = s.indexOf(k);
  if (i < 0) return null;
  const bas = Math.max(0, i - 60), bit = Math.min(metin.length, i + k.length + 100);
  return h('p', { class: 'kucuk alinti' }, (bas ? '…' : '') + metin.slice(bas, i), h('mark', null, metin.slice(i, i + k.length)), metin.slice(i + k.length, bit) + (bit < metin.length ? '…' : ''));
}

/* ================= MENÜ ================= */
export function menuSayfasi() {
  const oge = (href, ik, ad, acik) => h('a', { class: 'menu-oge', href }, h('span', { class: 'menu-simge' }, ikon(ik)), h('span', null, h('b', null, ad), acik ? h('small', null, acik) : null), ikon('ileri', 'soluk'));
  const govde = h('div', { class: 'sayfa-ic dar' },
    h('h3', { class: 'menu-baslik' }, 'Arşivim'),
    h('div', { class: 'kart menu-grup' },
      oge('#/dersler', 'kitap', 'Derslerim', 'Dönemlik dersler, haftalık akış'),
      oge('#/yerler', 'kurum', 'Kurumlar ve yerler', 'Nerede ne konuştum?'),
      oge('#/anlattiklarim', 'not', 'Anlattıklarım', 'Konular, örnekler, hikâyeler'),
      oge('#/rapor', 'rapor', 'Raporlar', 'Haftalık, aylık, dönemlik, yıllık'),
      oge('#/ara', 'ara', 'Ara', 'Notlar ve ses yazıları dahil')),
    h('h3', { class: 'menu-baslik' }, 'Uygulama'),
    h('div', { class: 'kart menu-grup' },
      oge('#/yedek', 'yedek', 'Yedek, geri yükleme ve Excel', D.ayar.sonYedek ? 'Son yedek: ' + new Date(D.ayar.sonYedek).toLocaleDateString('tr-TR') : 'Henüz yedek alınmadı'),
      oge('#/takvim-aktar', 'takvim', 'Takvim aktarımı', 'Google / iPhone takviminden al, takvime gönder'),
      oge('#/ayarlar', 'ayar', 'Ayarlar', 'Dönemler, ses, görünüm'),
      oge('#/yardim', 'bilgi', 'Nasıl kullanılır?', 'Kısa kılavuz')));
  return { baslik: 'Menü', govde, ana: true };
}
export { yeniId };
