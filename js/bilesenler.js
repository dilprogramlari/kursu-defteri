// Kürsü Defteri — tekrar kullanılan bileşenler ve formlar
import { h, ikon, ekle, bosalt, pencere, onayla, secenekler, alan, secimDugmeleri, veriListesi, tost, dosyaSec, paylasVeyaIndir, indir,
  bugun, gunEkle, uzunTarih, kisaTarih, goreliGun, sade, kisalt, boyutYaz, sureYaz, dakika, dkSaat, yeniId, simdiSaat, mobilMi } from './ortak.js';
import { D, TURLER, etkKaydet, etkTopluKaydet, etkSil, seriUret, isKaydet, isSil, isTamamla, kurumlar, benzersiz, oncekiler, tekrarUyarisi,
  anlatilanlar, etkKayitlari, notBekleniyor, kayitKaydet, kayitSil, kayitSesiniSil, kayitParcalari, etkFotolari, fotoKaydet, fotoSil, gecmisMi, anlatimVar, dersHaftasi, bosAnlatim } from './veri.js';
import { kaydedici, kayitDestekli, sesDosyasiEkle, canliDestekli, canliBaslat, desifre, telefonMu, appleMi, paylasimDosyasi } from './ses.js';
import { hatirlatmaPenceresi } from './ics.js';

export const git = yol => { location.hash = yol; };

/* ---------- Küçük parçalar ---------- */
export function turRozeti(tur) { const t = TURLER[tur] || TURLER.diger; return h('span', { class: 'rozet tur-' + (tur || 'diger') }, t.ad); }
export function saatYazi(e) { if (e.tumGun || !e.bas) return 'Tüm gün'; return e.bit ? `${e.bas}–${e.bit}` : e.bas; }
export function bos(metin, ikonAd = 'bilgi', ek) { return h('div', { class: 'bos' }, ikon(ikonAd, 'buyuk'), h('p', null, metin), ek || null); }
export function kart(baslik, icerik, { sag, sinif = '', altBaslik } = {}) {
  return h('section', { class: 'kart ' + sinif },
    baslik ? h('div', { class: 'kart-ust' }, h('div', null, h('h2', null, baslik), altBaslik ? h('p', { class: 'kart-alt' }, altBaslik) : null), sag || null) : null,
    icerik);
}

export function etkKarti(e, { tarihGoster = false, ipucu = true, kompakt = false } = {}) {
  const a = e.anlatim || {};
  const notlu = anlatimVar(e);
  const gecmis = gecmisMi(e);
  const ders = e.dersId && D.ders.get(e.dersId);
  const ust = [e.kurum, e.grup].filter(Boolean).join(' · ');
  let ipucuEl = null;
  if (ipucu && !gecmis && !e.iptal && e.tur !== 'toplanti') {
    const o = oncekiler(e);
    if (o.buKurum.length) ipucuEl = h('div', { class: 'ipucu' }, ikon('yineleme'), `Bu kurumda daha önce ${o.buKurum.length} kez bulundunuz`);
    else if (o.gecmisYillar.length) { const g = o.gecmisYillar[0]; ipucuEl = h('div', { class: 'ipucu' }, ikon('yineleme'), `Önceki yıl bu hafta: ${g.anlatim?.konular?.length ? g.anlatim.konular.join(', ') : anlatimVar(g) ? kisalt(g.anlatim?.metin || 'not var', 50) : 'not yok'}`); }
    else if (o.ayniBaslik.length) ipucuEl = h('div', { class: 'ipucu' }, ikon('yineleme'), `Bu programı daha önce ${o.ayniBaslik.length} kez yaptınız`);
  }
  return h('a', { class: 'etk-kart' + (e.iptal ? ' iptal' : '') + (kompakt ? ' kompakt' : ''), href: '#/etkinlik/' + e.id, style: { '--renk': (TURLER[e.tur] || TURLER.diger).renk } },
    h('div', { class: 'etk-saat' }, tarihGoster ? h('b', null, goreliGun(e.tarih)) : null, h('span', null, saatYazi(e))),
    h('div', { class: 'etk-govde' },
      h('div', { class: 'etk-baslik' }, e.baslik || 'Adsız', e.iptal ? h('span', { class: 'rozet soluk-rozet' }, 'İptal') : null),
      ust ? h('div', { class: 'etk-alt' }, ust) : null,
      notlu && a.konular?.length ? h('div', { class: 'etk-konu' }, ikon('not'), kisalt(a.konular.join(', '), 80)) : null,
      ipucuEl),
    h('div', { class: 'etk-durum' },
      notlu && gecmis ? h('span', { class: 'nokta iyi', title: 'Not yazıldı' }) : notBekleniyor(e) && !kompakt ? h('span', { class: 'rozet uyari-rozet' }, 'Not bekliyor') : null,
      ders && dersHaftasi(ders, e.tarih) ? h('small', { class: 'soluk' }, dersHaftasi(ders, e.tarih) + '. hf') : null));
}

export function isSatiri(i, { tarihGoster = true } = {}) {
  const gecikti = i.tarih && i.tarih < bugun() && !i.bitti;
  const kutu = h('button', { class: 'onay-kutusu' + (i.bitti ? ' dolu' : ''), 'aria-label': i.bitti ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak işaretle', onclick: async ev => {
    ev.stopPropagation();
    const satir = ev.currentTarget.closest('.is-satir');
    satir.classList.add('bitiyor');
    const yeni = await isTamamla(i, !i.bitti);
    if (!i.bitti) return;
    tost(yeni ? 'Tamamlandı. Bir sonraki tekrar eklendi.' : 'Tamamlandı.', 'iyi', { ad: 'Geri al', fn: async () => {
      if (yeni?.id) { await isSil(yeni.id); i.sonrakiUretildi = false; }
      await isTamamla(i, false); tost('Geri alındı.');
    } });
  } }, i.bitti ? ikon('tamam') : null);
  const etk = i.etkinlikId && D.etk.get(i.etkinlikId);
  return h('div', { class: 'is-satir' + (i.bitti ? ' bitti' : ''), role: 'button', tabindex: '0', onclick: () => isFormu(i), onkeydown: ev => { if (ev.key === 'Enter') isFormu(i); } },
    kutu,
    h('div', { class: 'is-govde' },
      h('div', { class: 'is-baslik' }, i.onemli ? ikon('yildiz', 'yildiz-dolu') : null, i.baslik),
      h('div', { class: 'is-alt' },
        tarihGoster && i.tarih ? h('span', { class: gecikti ? 'gecikti' : '' }, ikon('takvim'), goreliGun(i.tarih) + (i.saat ? ' ' + i.saat : '')) : null,
        i.tekrar && i.tekrar !== 'yok' ? h('span', null, ikon('yineleme'), { gun: 'Her gün', hafta: 'Her hafta', ay: 'Her ay' }[i.tekrar]) : null,
        i.liste ? h('span', { class: 'liste-etiketi' }, i.liste) : null,
        etk ? h('span', null, ikon('bag'), kisalt(etk.baslik, 30)) : null,
        i.not ? h('span', null, ikon('not')) : null)));
}

/* ---------- Etiket (çip) girdisi ---------- */
export function cipGirdisi(degerler, { yerTutucu = 'Yazıp Enter’a basın', oneriler = [], kontrol } = {}) {
  degerler = [...(degerler || [])];
  const listeId = 'dl-' + yeniId();
  const kap = h('div', { class: 'cip-girdi' });
  const uyariKutu = h('div', { class: 'cip-uyari' });
  const girdi = h('input', { type: 'text', placeholder: yerTutucu, list: listeId, enterkeyhint: 'done', autocomplete: 'off' });
  const ciz = () => {
    bosalt(kap);
    degerler.forEach((v, n) => kap.appendChild(h('span', { class: 'cip' }, v, h('button', { type: 'button', 'aria-label': v + ' kaldır', onclick: () => { degerler.splice(n, 1); ciz(); } }, ikon('kapat')))));
    kap.appendChild(girdi);
  };
  const ekleDeger = () => {
    const v = girdi.value.replace(/[,;]+$/, '').trim();
    if (!v) return;
    if (!degerler.some(x => sade(x) === sade(v))) degerler.push(v);
    girdi.value = ''; ciz(); girdi.focus();
    if (kontrol) { const u = kontrol(v); bosalt(uyariKutu); if (u) uyariKutu.appendChild(u); }
  };
  girdi.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); ekleDeger(); } else if (ev.key === 'Backspace' && !girdi.value && degerler.length) { degerler.pop(); ciz(); } });
  girdi.addEventListener('change', () => { if (oneriler.some(o => o === girdi.value)) ekleDeger(); });
  girdi.addEventListener('blur', () => ekleDeger());
  ciz();
  const sarmal = h('div', { class: 'cip-sarmal' }, kap, uyariKutu, veriListesi(listeId, oneriler));
  sarmal.degerler = () => { ekleDeger(); return degerler; };
  sarmal.ekle = liste => { (liste || []).forEach(v => { if (v && !degerler.some(x => sade(x) === sade(v))) degerler.push(v); }); ciz(); };
  kap.addEventListener('click', () => girdi.focus());
  return sarmal;
}

/* ---------- Konuşarak yaz düğmesi (telefonun ses tanıması) ---------- */
export function konusarakYaz(textarea) {
  if (!canliDestekli()) return h('small', { class: 'soluk' }, 'İpucu: klavyedeki mikrofon tuşuyla konuşarak da yazabilirsiniz.');
  let dur = null, onEk = '';
  const d = h('button', { type: 'button', class: 'dugme kucuk ikincil', onclick: () => {
    if (dur) { dur(); return; }
    if (kaydedici.etkin) { tost('Ses kaydı sürerken konuşarak yazma kullanılamaz (kayıt bozulabilir). Kaydı bitirince deneyin.', 'kotu'); return; }
    onEk = textarea.value && !/\s$/.test(textarea.value) ? ' ' : '';
    d.classList.add('kayitta'); d.lastChild.textContent = 'Dinliyorum… bitirmek için dokunun';
    const sabit = () => textarea.value;
    let temel = sabit();
    dur = canliBaslat({
      kesin: m => { temel = temel + onEk + m; onEk = ' '; textarea.value = temel; textarea.dispatchEvent(new Event('input')); },
      gecici: g => { textarea.value = temel + (g ? onEk + g : ''); },
      hata: m => { tost(m, 'kotu'); },
      bitti: () => { textarea.value = temel; dur = null; d.classList.remove('kayitta'); d.lastChild.textContent = 'Konuşarak yaz'; },
    });
  } }, ikon('mikrofon'), h('span', null, 'Konuşarak yaz'));
  return d;
}

/* ---------- Etkinlik formu ---------- */
const HATIRLATMALAR = [['', 'Yok'], ['0', 'Tam vaktinde'], ['10', '10 dakika önce'], ['30', '30 dakika önce'], ['60', '1 saat önce'], ['120', '2 saat önce'], ['1440', '1 gün önce'], ['2880', '2 gün önce'], ['10080', '1 hafta önce']];
export function etkinlikFormu(mevcut, { tarih, tur, dersId, saat, kopya } = {}) {
  const yeni = !mevcut;
  const e = mevcut ? { ...mevcut } : { tur: tur || (dersId ? 'ders' : 'program'), tarih: tarih || bugun(), bas: saat || '', bit: '', tumGun: false, dersId: dersId || null, hatirlatma: D.ayar.hatirlatma ?? 60, anlatim: bosAnlatim() };
  if (kopya) { // çoğalt: bilgiler gelir, not / ses / fotoğraf gelmez
    ['tur', 'baslik', 'kurum', 'yer', 'grup', 'bas', 'bit', 'tumGun', 'dersId', 'hatirlatma', 'hazirlik'].forEach(k => { if (kopya[k] != null) e[k] = kopya[k]; });
    e.tarih = tarih || (kopya.tarih > bugun() ? kopya.tarih : bugun());
  }
  if (yeni && !e.bas) { const s = Math.min(23, new Date().getHours() + 1); e.bas = String(s).padStart(2, '0') + ':00'; e.bit = String(Math.min(23, s + 1)).padStart(2, '0') + ':00'; }
  if (yeni && dersId) { const d = D.ders.get(dersId); if (d) Object.assign(e, { baslik: d.ad, kurum: d.kurum || '', grup: d.grup || '' }); }
  const g = {};
  const turSecim = secimDugmeleri(Object.entries(TURLER).map(([k, v]) => [k, v.ad]), e.tur, v => { e.tur = v; dersAlani.style.display = v === 'ders' ? '' : 'none'; });
  const dersler = [...D.ders.values()].sort((a, b) => (b.basTarih || '').localeCompare(a.basTarih || ''));
  g.ders = h('select', null, h('option', { value: '' }, dersler.length ? '— Ders seçin (isteğe bağlı) —' : 'Henüz ders eklenmedi'), dersler.map(d => h('option', { value: d.id, selected: d.id === e.dersId }, d.ad + (d.grup ? ' · ' + d.grup : '') + (d.donem ? ' · ' + d.donem : ''))));
  g.ders.addEventListener('change', () => { const d = D.ders.get(g.ders.value); if (d) { g.baslik.value = d.ad; g.kurum.value = d.kurum || ''; g.grup.value = d.grup || ''; if (!g.yer.value) g.yer.value = d.yer || ''; kurumIpucu(); } });
  const dersAlani = alan('Ders', g.ders, 'Seçerseniz bu oturum dersin arşivine ve raporlarına girer.');
  dersAlani.style.display = e.tur === 'ders' ? '' : 'none';
  g.baslik = h('input', { type: 'text', value: e.baslik || '', placeholder: 'Ör. Ergenlikte iletişim semineri', required: true, autocomplete: 'off' });
  g.tarih = h('input', { type: 'date', value: e.tarih, required: true });
  g.bas = h('input', { type: 'time', value: e.bas || '' });
  g.bit = h('input', { type: 'time', value: e.bit || '' });
  g.tumGun = h('input', { type: 'checkbox', checked: e.tumGun });
  const saatler = h('div', { class: 'ikili' }, alan('Başlangıç', g.bas), alan('Bitiş', g.bit));
  const tumGunGuncelle = () => { saatler.style.display = g.tumGun.checked ? 'none' : ''; };
  g.tumGun.addEventListener('change', tumGunGuncelle); tumGunGuncelle();
  g.bas.addEventListener('change', () => { if (g.bas.value && (!g.bit.value || dakika(g.bit.value) <= dakika(g.bas.value))) g.bit.value = dkSaat(Math.min(dakika(g.bas.value) + 60, 1439)); });
  g.kurum = h('input', { type: 'text', value: e.kurum || '', list: 'dl-kurum', placeholder: 'Ör. Yıldız Teknik Üniversitesi, X Ortaokulu', autocomplete: 'off' });
  g.yer = h('input', { type: 'text', value: e.yer || '', placeholder: 'Salon, derslik, adres', autocomplete: 'off' });
  g.grup = h('input', { type: 'text', value: e.grup || '', list: 'dl-grup', placeholder: 'Ör. 3. sınıf A şubesi, öğretmenler, veliler', autocomplete: 'off' });
  g.hatirlatma = h('select', null, HATIRLATMALAR.map(([v, ad]) => h('option', { value: v, selected: String(e.hatirlatma ?? '') === v }, ad)));
  g.hazirlik = h('textarea', { rows: 3, placeholder: 'Götürülecekler, iletişim kişisi, hazırlanacaklar…' }, e.hazirlik || '');
  g.tekrar = h('select', null, [['yok', 'Tekrarlanmıyor'], ['hafta', 'Her hafta'], ['iki', 'İki haftada bir'], ['ay', 'Her ay'], ['gun', 'Her gün']].map(([v, ad]) => h('option', { value: v }, ad)));
  g.tekrarBitis = h('input', { type: 'date', value: gunEkle(e.tarih, 7 * 14) });
  const tekrarBitAlan = alan('Son tarih', g.tekrarBitis);
  tekrarBitAlan.style.display = 'none';
  g.tekrar.addEventListener('change', () => { tekrarBitAlan.style.display = g.tekrar.value === 'yok' ? 'none' : ''; });
  const ipucuKutu = h('div');
  const kurumIpucu = () => {
    bosalt(ipucuKutu);
    const k = sade(g.kurum.value); if (!k) return;
    const onceki = [...D.etk.values()].filter(x => x.id !== e.id && sade(x.kurum) === k && x.tarih < g.tarih.value).sort((a, b) => b.tarih.localeCompare(a.tarih));
    if (!onceki.length) return;
    const son = onceki[0];
    ipucuKutu.appendChild(h('div', { class: 'bilgi-kutu' }, ikon('yineleme'),
      h('div', null, h('b', null, `Bu kurumda daha önce ${onceki.length} kez bulundunuz.`),
        h('div', null, `Son: ${uzunTarih(son.tarih, false)} — ${son.baslik}${son.anlatim?.konular?.length ? ' (' + son.anlatim.konular.join(', ') + ')' : ''}`),
        h('small', null, 'Kaydettikten sonra etkinlik sayfasında hepsini görürsünüz.'))));
  };
  g.kurum.addEventListener('change', kurumIpucu); g.kurum.addEventListener('blur', kurumIpucu);
  kurumIpucu();
  const form = h('form', { class: 'form', onsubmit: async ev => { ev.preventDefault(); await kaydet(); } },
    alan('Türü', turSecim),
    dersAlani,
    alan('Başlık', g.baslik),
    h('div', { class: 'ikili' }, alan('Tarih', g.tarih), h('label', { class: 'alan onay-alan' }, g.tumGun, h('span', null, 'Tüm gün'))),
    saatler,
    alan('Kurum / kuruluş', g.kurum, '“Nerede ne konuştum?” arşivi bu alana göre tutulur.'),
    ipucuKutu,
    h('div', { class: 'ikili' }, alan('Yer / salon', g.yer), alan('Grup / sınıf', g.grup)),
    alan('Hatırlatma', g.hatirlatma),
    yeni ? h('div', { class: 'ikili' }, alan('Tekrar', g.tekrar), tekrarBitAlan) : null,
    alan('Hazırlık notu', g.hazirlik),
    veriListesi('dl-kurum', kurumlar().map(k => k.ad)),
    veriListesi('dl-grup', benzersiz(x => x.grup)),
    h('div', { class: 'dugmeler yapiskan' },
      h('button', { type: 'button', class: 'dugme ikincil', onclick: () => p.kapat() }, 'Vazgeç'),
      h('button', { type: 'submit', class: 'dugme ana' }, yeni ? 'Takvime ekle' : 'Kaydet')));
  const p = pencere(kopya ? 'Etkinliği çoğalt' : yeni ? 'Yeni etkinlik' : 'Etkinliği düzenle', form, { genis: true });
  setTimeout(() => { if (yeni && !g.baslik.value) g.baslik.focus(); }, 250);

  async function kaydet() {
    const baslik = g.baslik.value.trim();
    if (!baslik) { tost('Lütfen bir başlık yazın.', 'kotu'); g.baslik.focus(); return; }
    Object.assign(e, {
      tur: turSecim.deger(), dersId: turSecim.deger() === 'ders' ? (g.ders.value || null) : null, baslik, tarih: g.tarih.value || bugun(),
      bas: g.tumGun.checked ? '' : g.bas.value, bit: g.tumGun.checked ? '' : g.bit.value, tumGun: g.tumGun.checked || !g.bas.value,
      kurum: g.kurum.value.trim(), yer: g.yer.value.trim(), grup: g.grup.value.trim(),
      hatirlatma: g.hatirlatma.value === '' ? null : +g.hatirlatma.value, hazirlik: g.hazirlik.value.trim(),
    });
    if (yeni) {
      const tekrar = g.tekrar.value;
      if (tekrar !== 'yok') {
        const liste = seriUret(e, tekrar, g.tekrarBitis.value);
        await etkTopluKaydet(liste);
        p.kapat(); tost(`${liste.length} etkinlik takvime eklendi.`, 'iyi');
        if (e.hatirlatma != null) setTimeout(() => hatirlatmaPenceresi(liste, 'Hatırlatmaları telefona kur'), 300);
        git('#/etkinlik/' + liste[0].id);
        return;
      }
      const k = await etkKaydet(e);
      p.kapat(); tost('Takvime eklendi.', 'iyi');
      if (e.hatirlatma != null && e.tarih >= bugun()) setTimeout(() => hatirlatmaPenceresi(k), 300);
      git('#/etkinlik/' + k.id);
      return;
    }
    if (e.dersId) e.elleDegisti = true;
    await etkKaydet(e);
    p.kapat();
    if (e.seriId) {
      const sonrakiler = [...D.etk.values()].filter(x => x.seriId === e.seriId && x.id !== e.id && x.tarih > e.tarih);
      if (sonrakiler.length) {
        const s = await secenekler('Tekrarlayan etkinlik', [
          { deger: 'tek', ad: 'Yalnız bu etkinlik', ikon: 'takvim' },
          { deger: 'hepsi', ad: `Bu ve sonraki ${sonrakiler.length} tekrar`, aciklama: 'Saat, başlık, yer ve hatırlatma hepsine uygulanır.', ikon: 'yineleme' }]);
        if (s === 'hepsi') {
          sonrakiler.forEach(x => Object.assign(x, { tur: e.tur, dersId: e.dersId, baslik: e.baslik, bas: e.bas, bit: e.bit, tumGun: e.tumGun, kurum: e.kurum, yer: e.yer, grup: e.grup, hatirlatma: e.hatirlatma, elleDegisti: e.dersId ? true : x.elleDegisti }));
          await etkTopluKaydet(sonrakiler);
        }
      }
    }
    tost('Kaydedildi.', 'iyi');
  }
}

export async function etkinlikSilSor(e) {
  const seri = e.seriId ? [...D.etk.values()].filter(x => x.seriId === e.seriId && x.tarih > e.tarih) : [];
  let secim;
  if (seri.length) {
    secim = await secenekler('Silinsin mi?', [
      { deger: 'tek', ad: 'Yalnız bu etkinliği sil', ikon: 'sil', tehlike: true },
      { deger: 'sonra', ad: `Bunu ve sonraki ${seri.length} tekrarı sil`, aciklama: 'Notu, sesi ya da fotoğrafı olan tekrarlar korunur.', ikon: 'sil', tehlike: true },
      { deger: 'iptal', ad: 'Silme, “İptal edildi” olarak işaretle', aciklama: 'Arşivde kalır, raporlara girmez.', ikon: 'kapat' }]);
  } else {
    secim = await secenekler('Silinsin mi?', [
      { deger: 'tek', ad: 'Etkinliği sil', aciklama: anlatimVar(e) || etkKayitlari(e.id).length || D.fotoSay.get(e.id) ? 'Notları, ses kayıtları ve fotoğrafları da silinir.' : '', ikon: 'sil', tehlike: true },
      { deger: 'iptal', ad: e.iptal ? 'İptal işaretini kaldır' : 'Silme, “İptal edildi” olarak işaretle', aciklama: 'Arşivde kalır, raporlara girmez.', ikon: 'kapat' }]);
  }
  if (!secim) return false;
  if (secim === 'iptal') { e.iptal = !e.iptal; await etkKaydet(e); tost(e.iptal ? 'İptal edildi olarak işaretlendi.' : 'İptal işareti kaldırıldı.'); return false; }
  if (secim === 'tek' && (anlatimVar(e) || etkKayitlari(e.id).length || D.fotoSay.get(e.id))) {
    if (!await onayla('Bu etkinliğin notları, ses kayıtları ve fotoğrafları kalıcı olarak silinecek. Emin misiniz?', { evet: 'Kalıcı olarak sil', tehlikeli: true })) return false;
  }
  await etkSil(e.id);
  if (secim === 'sonra') for (const x of seri) if (!anlatimVar(x) && !etkKayitlari(x.id).length && !D.fotoSay.get(x.id)) await etkSil(x.id);
  tost('Silindi.');
  return true;
}

/* ---------- Anlatım (Ne anlattım?) formu ---------- */
export function anlatimFormu(e) {
  const a = { ...bosAnlatim(), ...(e.anlatim || {}) };
  const tekrarKontrol = alanAdi => v => {
    const u = tekrarUyarisi(e, v, alanAdi);
    if (!u.length) return null;
    const ayni = u.filter(x => x.ayniYer);
    const s = (ayni.length ? ayni : u)[0];
    return h('div', { class: 'bilgi-kutu ' + (ayni.length ? 'uyari' : '') }, ikon(ayni.length ? 'uyari' : 'yineleme'),
      h('div', null, h('b', null, ayni.length ? `“${v}” bu kurumda daha önce anlatıldı.` : `“${v}” daha önce ${u.length} kez kullanıldı.`),
        h('div', null, `${uzunTarih(s.e.tarih, false)} — ${s.e.baslik}${s.e.kurum ? ', ' + s.e.kurum : ''}`)));
  };
  const konular = cipGirdisi(a.konular, { yerTutucu: 'Konu başlığı yazıp Enter’a basın', oneriler: anlatilanlar('konular').map(x => x.ad), kontrol: tekrarKontrol('konular') });
  const metin = h('textarea', { rows: 8, placeholder: 'Neler anlattınız? Ana fikirler, sıra, vurgular, sorulan sorular…' }, a.metin || '');
  const ornekler = cipGirdisi(a.ornekler, { yerTutucu: 'Örnek, hikâye, etkinlik… Enter', oneriler: anlatilanlar('ornekler').map(x => x.ad), kontrol: tekrarKontrol('ornekler') });
  const katilimci = h('input', { type: 'text', inputmode: 'numeric', value: a.katilimci || '', placeholder: 'Ör. 45' });
  const deger = h('textarea', { rows: 3, placeholder: 'Neler iyi gitti, bir dahakine neyi değiştirirsiniz?' }, a.degerlendirme || '');
  const etiketler = cipGirdisi(a.etiketler, { yerTutucu: 'Etiket (ör. veli, motivasyon)', oneriler: anlatilanlar('etiketler').map(x => x.ad) });
  // Ders oturumu: geçen yıl aynı haftanın notunu aktar (taslak olarak, düzenlenebilir)
  const gecen = e.dersId && !anlatimVar(e) ? oncekiler(e).gecmisYillar.filter(x => anlatimVar(x)).sort((x, y) => (new Date(x.tarih).getDay() === new Date(e.tarih).getDay() ? 0 : 1) - (new Date(y.tarih).getDay() === new Date(e.tarih).getDay() ? 0 : 1))[0] : null;
  const aktarKutu = gecen ? h('div', { class: 'bilgi-kutu' }, ikon('yineleme'),
    h('div', null, h('b', null, 'Geçen yıl aynı hafta: '), (gecen.anlatim.konular || []).join(', ') || kisalt(gecen.anlatim.metin || '', 80),
      h('div', { class: 'soluk kucuk' }, uzunTarih(gecen.tarih, false) + (gecen.grup ? ' · ' + gecen.grup : '')),
      h('button', { type: 'button', class: 'dugme kucuk ikincil', style: 'margin-top:8px', onclick: ev => {
        konular.ekle(gecen.anlatim.konular); ornekler.ekle(gecen.anlatim.ornekler);
        if (gecen.anlatim.metin) metin.value = (metin.value.trim() ? metin.value.trim() + '\n\n' : '') + gecen.anlatim.metin;
        ev.target.closest('.bilgi-kutu').remove(); tost('Geçen yılın notu aktarıldı; bu yıla göre düzenleyebilirsiniz.');
      } }, ikon('kopya'), 'Bu notu aktar ve düzenle'))) : null;
  const form = h('form', { class: 'form', onsubmit: async ev => {
    ev.preventDefault();
    e.anlatim = { konular: konular.degerler(), metin: metin.value.trim(), ornekler: ornekler.degerler(), katilimci: katilimci.value.trim(), degerlendirme: deger.value.trim(), etiketler: etiketler.degerler(), guncelleme: Date.now() };
    await etkKaydet(e); p.kapat(); tost('Anlatım notu kaydedildi.', 'iyi');
  } },
    h('p', { class: 'soluk' }, `${e.baslik} · ${uzunTarih(e.tarih, false)}${e.kurum ? ' · ' + e.kurum : ''}`),
    aktarKutu,
    alan('Konu başlıkları', konular, 'Aynı yerde aynı konuyu anlatırsanız uygulama sizi uyarır.'),
    h('div', { class: 'alan' }, h('div', { class: 'alan-ust' }, h('span', { class: 'alan-etiket' }, 'Ne anlattım?'), konusarakYaz(metin)), metin),
    alan('Kullandığım örnekler, hikâyeler, etkinlikler', ornekler, 'Bir dahaki sefere aynı örneği tekrar etmemek için.'),
    h('div', { class: 'ikili' }, alan('Katılımcı sayısı', katilimci), h('div')),
    h('div', { class: 'alan' }, h('div', { class: 'alan-ust' }, h('span', { class: 'alan-etiket' }, 'Kendime not / değerlendirme'), konusarakYaz(deger)), deger),
    alan('Etiketler', etiketler),
    h('div', { class: 'dugmeler yapiskan' },
      h('button', { type: 'button', class: 'dugme ikincil', onclick: () => p.kapat() }, 'Vazgeç'),
      h('button', { type: 'submit', class: 'dugme ana' }, 'Kaydet')));
  const p = pencere('Ne anlattım?', form, { genis: true });
}

/* ---------- İş formu ---------- */
export function isFormu(mevcut, { etkinlikId, tarih } = {}) {
  const yeni = !mevcut;
  const i = mevcut ? { ...mevcut } : { baslik: '', tarih: tarih || '', saat: '', liste: '', onemli: false, tekrar: 'yok', etkinlikId: etkinlikId || null, not: '' };
  const g = {
    baslik: h('input', { type: 'text', value: i.baslik, placeholder: 'Ne yapılacak?', required: true, autocomplete: 'off', enterkeyhint: 'done' }),
    tarih: h('input', { type: 'date', value: i.tarih || '' }),
    saat: h('input', { type: 'time', value: i.saat || '' }),
    liste: h('input', { type: 'text', value: i.liste || '', list: 'dl-liste', placeholder: 'Ör. Üniversite, Kişisel', autocomplete: 'off' }),
    onemli: h('input', { type: 'checkbox', checked: i.onemli }),
    tekrar: h('select', null, [['yok', 'Tekrarlanmıyor'], ['gun', 'Her gün'], ['hafta', 'Her hafta'], ['ay', 'Her ay']].map(([v, ad]) => h('option', { value: v, selected: i.tekrar === v }, ad))),
    not: h('textarea', { rows: 3, placeholder: 'Ayrıntı, bağlantı, kişi…' }, i.not || ''),
  };
  const hizli = h('div', { class: 'hizli-tarih' }, [['Bugün', bugun()], ['Yarın', gunEkle(bugun(), 1)], ['Haftaya', gunEkle(bugun(), 7)], ['Tarihsiz', '']].map(([ad, t]) =>
    h('button', { type: 'button', class: 'cip-dugme', onclick: () => { g.tarih.value = t; if (!t) g.saat.value = ''; } }, ad)));
  const listeler = [...new Set([...D.is.values()].map(x => x.liste).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  const form = h('form', { class: 'form', onsubmit: async ev => {
    ev.preventDefault();
    const b = g.baslik.value.trim(); if (!b) { g.baslik.focus(); return; }
    Object.assign(i, { baslik: b, tarih: g.tarih.value, saat: g.tarih.value ? g.saat.value : '', liste: g.liste.value.trim(), onemli: g.onemli.checked, tekrar: g.tarih.value ? g.tekrar.value : 'yok', not: g.not.value.trim() });
    const k = await isKaydet(i); p.kapat(); tost(yeni ? 'İş eklendi.' : 'Kaydedildi.', 'iyi');
    if (k.saat && k.tarih >= bugun() && (yeni || k.saat !== mevcut.saat || k.tarih !== mevcut.tarih)) setTimeout(() => isHatirlatma(k), 300);
  } },
    alan('İş', g.baslik),
    h('div', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Ne zaman?'), hizli, h('div', { class: 'ikili' }, g.tarih, g.saat)),
    h('small', { class: 'alan-ipucu' }, 'Saat yazarsanız telefonunuza hatırlatma kurabilirsiniz.'),
    h('div', { class: 'ikili' }, alan('Liste', g.liste), alan('Tekrar', g.tekrar)),
    h('label', { class: 'alan onay-alan' }, g.onemli, h('span', null, 'Önemli (yıldızlı)')),
    alan('Not', g.not),
    veriListesi('dl-liste', listeler),
    h('div', { class: 'dugmeler yapiskan' },
      !yeni ? h('button', { type: 'button', class: 'dugme tehlike-cerceve', onclick: async () => { if (await onayla('Bu iş silinsin mi?', { evet: 'Sil', tehlikeli: true })) { await isSil(i.id); p.kapat(); tost('Silindi.'); } } }, ikon('sil')) : null,
      !yeni && i.saat && i.tarih ? h('button', { type: 'button', class: 'dugme ikincil', onclick: () => isHatirlatma(i) }, ikon('zil')) : null,
      h('button', { type: 'button', class: 'dugme ikincil', onclick: () => p.kapat() }, 'Vazgeç'),
      h('button', { type: 'submit', class: 'dugme ana' }, yeni ? 'Ekle' : 'Kaydet')));
  const p = pencere(yeni ? 'Yeni iş' : 'İşi düzenle', form);
  setTimeout(() => { if (yeni) g.baslik.focus(); }, 250);
}
export function isHatirlatma(i) {
  return hatirlatmaPenceresi({ id: 'is-' + i.id, baslik: i.baslik, tarih: i.tarih, bas: i.saat, bit: i.saat ? dkSaat(Math.min(dakika(i.saat) + 15, 1439)) : '', tumGun: !i.saat, hatirlatma: 0, aciklamaMetni: (i.not ? i.not + '\n' : '') + 'Kürsü Defteri — iş' }, 'İş hatırlatması');
}

/* ---------- Önceki kayıtlar paneli ---------- */
export function oncekilerPaneli(e) {
  const o = oncekiler(e);
  const satir = x => h('a', { class: 'once-satir', href: '#/etkinlik/' + x.id },
    h('div', { class: 'once-tarih' }, kisaTarih(x.tarih, true)),
    h('div', null,
      h('b', null, x.baslik), x.kurum && sade(x.kurum) !== sade(e.kurum) ? h('span', { class: 'soluk' }, ' · ' + x.kurum) : null, x.grup ? h('span', { class: 'soluk' }, ' · ' + x.grup) : null,
      x.anlatim?.konular?.length ? h('div', { class: 'cipler' }, x.anlatim.konular.map(k => h('span', { class: 'cip kucuk' }, k))) : null,
      x.anlatim?.metin ? h('p', { class: 'once-metin' }, kisalt(x.anlatim.metin, 160)) : (!anlatimVar(x) ? h('p', { class: 'soluk kucuk' }, 'Not yazılmamış') : null),
      x.anlatim?.ornekler?.length ? h('p', { class: 'kucuk' }, h('b', null, 'Örnekler: '), x.anlatim.ornekler.join(', ')) : null));
  const bolum = (baslik, l) => l.length ? h('div', { class: 'once-bolum' }, h('h4', null, baslik), l.map(satir)) : null;
  const icerik = [
    bolum(`Bu kurumda (${e.kurum || ''})`, o.buKurum),
    bolum('Önceki yıllarda bu derste (aynı hafta)', o.gecmisYillar),
    bolum('Bu dersin son oturumları', o.buDers),
    bolum('Aynı başlıklı programlar', o.ayniBaslik),
  ].filter(Boolean);
  const oneri = yeniKonuOnerileri(e);
  if (oneri.length) icerik.push(h('div', { class: 'once-bolum' },
    h('h4', null, 'Burada henüz anlatmadığınız konular'),
    h('p', { class: 'soluk kucuk' }, 'Başka yerlerde anlattığınız, bu kurumda hiç anlatmadığınız konular:'),
    h('div', { class: 'cipler' }, oneri.map(o => h('span', { class: 'cip kucuk', title: o.kullanim.length + ' kez anlatıldı' }, o.ad, h('span', { class: 'soluk' }, ' ·' + o.kullanim.length))))));
  if (!icerik.length) return null;
  return kart('Daha önce', h('div', null, icerik), { altBaslik: 'Aynı yerde aynı şeyi tekrar etmemek için', sinif: 'once-kart' });
}
/** Programlar için: konu bankasında olup bu kurumda hiç anlatılmamış konular (en çok kullanılanlar önce) */
function yeniKonuOnerileri(e) {
  const kurum = sade(e.kurum);
  if (!kurum || e.tur !== 'program' || anlatimVar(e)) return [];
  return anlatilanlar('konular')
    .filter(o => o.kullanim.some(x => x.tur !== 'ders') && !o.kullanim.some(x => sade(x.kurum) === kurum))
    .sort((a, b) => b.kullanim.length - a.kullanim.length || b.kullanim[0].tarih.localeCompare(a.kullanim[0].tarih))
    .slice(0, 12);
}

/* ---------- Ses kayıtları bölümü ---------- */
export function sesBolumu(e) {
  const govde = h('div', { class: 'ses-bolum' });
  const kayitlar = etkKayitlari(e.id);
  const aktif = kaydedici.etkin;
  if (aktif && aktif.kayit.etkinlikId === e.id) govde.appendChild(kayitPaneli());
  else if (aktif) govde.appendChild(h('div', { class: 'bilgi-kutu' }, ikon('mikrofon'), h('div', null, 'Başka bir etkinlikte kayıt sürüyor. ', h('a', { href: '#/etkinlik/' + aktif.kayit.etkinlikId }, 'Oraya git'))));
  else {
    govde.appendChild(h('div', { class: 'ses-dugmeler' },
      kayitDestekli() ? h('button', { class: 'dugme ana kayit-dugme', onclick: () => kayitBaslat(e) }, h('span', { class: 'kirmizi-nokta' }), 'Kayda başla') : null,
      canliDestekli() ? h('button', { class: 'dugme ikincil', onclick: () => canliPenceresi(e) }, ikon('yazi'), 'Canlı yazıya dök') : null,
      h('button', { class: 'dugme ikincil', onclick: async () => {
        const s = await secenekler('Dosya ekle', [
          { deger: 'ses', ad: 'Ses dosyası', aciklama: 'Telefonun ses kaydı uygulamasıyla aldığınız kayıt (m4a, mp3, wav…)', ikon: 'dalga' },
          { deger: 'yazi', ad: 'Yazı dosyası (.txt, .srt)', aciklama: 'Başka bir yerde yazıya çevrilmiş metin', ikon: 'yazi' }]);
        if (s === 'ses') await sesDosyasiSec(e);
        if (s === 'yazi') { const [f] = await dosyaSec('.txt,.srt,.vtt,text/plain'); if (f) { let t = await f.text(); if (/\.(srt|vtt)$/i.test(f.name)) t = t.replace(/^WEBVTT.*$/m, '').replace(/^\d+\s*$/gm, '').replace(/^[\d:.,]+ --> [\d:.,]+.*$/gm, '').replace(/\n{2,}/g, '\n').trim(); await kayitKaydet({ etkinlikId: e.id, ad: f.name.replace(/\.[^.]+$/, ''), durum: 'hazir', sure: 0, boyut: 0, parcaSayisi: 0, metin: t, cevrildi: true, sesSilindi: true, disaridan: true }); tost('Yazı eklendi.', 'iyi'); } }
      } }, ikon('yukle'), 'Dosya ekle')));
    if (telefonMu()) govde.appendChild(h('p', { class: 'kucuk' }, h('button', { class: 'baglanti-dugme', onclick: () => kilitliKayitYolu(e) }, 'Ekran kilitliyken kayıt almak için…')));
    if (!kayitDestekli() && !canliDestekli()) govde.appendChild(h('p', { class: 'soluk kucuk' }, 'Bu tarayıcı kayıt almayı desteklemiyor; telefonunuzun ses kaydı uygulamasıyla kaydedip “Dosya ekle” ile yükleyebilirsiniz.'));
  }
  kayitlar.filter(k => k.durum !== 'kaydediliyor').forEach(k => govde.appendChild(kayitKarti(e, k)));
  if (!kayitlar.length && !aktif) govde.appendChild(h('p', { class: 'soluk kucuk' }, 'Programı kaydedebilir, sonra cihazınızda yazıya çevirebilirsiniz. Ses hiçbir sunucuya gönderilmez.'));
  return kart('Ses kaydı ve yazıya dökme', govde, { sinif: 'ses-kart' });
}
async function sesDosyasiSec(e) {
  const [f] = await dosyaSec('audio/*,video/mp4,.m4a,.mp3,.wav,.aac,.ogg,.webm,.opus');
  if (!f) return;
  tost('Ses dosyası ekleniyor…');
  try {
    const k = await sesDosyasiEkle(e.id, f);
    tost(k.parcaSayisi > 1 ? `Ses dosyası eklendi (${sureYaz(k.sure)}). Yazıya çevirmek için kaydın menüsünü kullanın.` : 'Ses dosyası eklendi.', 'iyi');
  } catch (er) { tost('Ses dosyası eklenemedi: ' + (er.message || er), 'kotu'); }
}
/** Web uygulamaları ekran kilitliyken mikrofonu kullanamaz (iPhone kuralı). Yol: telefonun Sesli Notlar uygulaması. */
async function kilitliKayitYolu(e) {
  const adim = (...k) => h('li', null, ...k);
  const tamam = await onayla('Ekran kilitliyken kayıt', { evet: 'Kaydı şimdi ekle', hayir: 'Kapat', aciklama: h('span', null,
    'iPhone, ekran kilitlenince internetten açılan uygulamaların mikrofonunu kapatır. Bu yüzden uzun ve ekranı kilitli kayıtlar için telefonun kendi ',
    h('b', null, 'Sesli Notlar'), ' uygulamasını kullanın; sonra kaydı buraya ekleyin:',
    h('ol', { class: 'kilit-adimlar' },
      adim('Sesli Notlar’da kırmızı düğmeyle kaydı başlatın. Ekranı kilitleyebilirsiniz; kayıt sürer.'),
      adim('Bitince kaydın üzerindeki ', h('b', null, '•••'), ' düğmesine dokunun, ', h('b', null, 'Paylaş'), ' › ', h('b', null, 'Dosyalar’a Kaydet'), ' deyin.'),
      adim('Burada ', h('b', null, 'Kaydı şimdi ekle'), ' düğmesine dokunup dosyayı seçin.'),
      adim('Kayıt 3 dakikalık parçalara bölünür; ne kadar uzun olursa olsun dinlenir ve yazıya çevrilir.')),
    h('span', { class: 'soluk' }, 'Not: Yazıya çevirme sırasında uygulama açık ve ekran açık kalmalıdır (uygulama ekranı kendisi açık tutar). Telefonu şarja takıp bırakabilirsiniz.')) });
  if (tamam) await sesDosyasiSec(e);
}
async function kayitBaslat(e) {
  if (!D.ayar.kayitIpucuGoruldu) {
    const tamam = await onayla('Kayıt başlasın mı?', { evet: 'Kayda başla', aciklama: 'Kayıt sırasında ekran açık kalır; uygulamadan çıkmayın ve telefonu kilitlemeyin. Kayıt her 10 saniyede bir cihaza yazılır; bir kesinti olursa o ana kadarki ses kaybolmaz. Uzun programlarda telefonu şarja takmanız iyi olur.' + (telefonMu() ? ' Ekranı kilitlemeniz gerekecekse telefonun Sesli Notlar uygulamasıyla kaydedip kaydı sonra buraya ekleyin (“Ekran kilitliyken kayıt almak için…” bağlantısında adımlar var).' : '') });
    if (!tamam) return;
    D.ayar.kayitIpucuGoruldu = true; import('./veri.js').then(m => m.ayarYaz('kayitIpucuGoruldu', true));
  }
  try {
    const sayi = etkKayitlari(e.id).length;
    await kaydedici.baslat(e.id, sayi ? `Ses kaydı ${sayi + 1}` : 'Ses kaydı');
    tost('Kayıt başladı.', 'iyi');
  } catch (er) {
    tost(er.name === 'NotAllowedError' ? 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verin.' : 'Kayıt başlatılamadı: ' + er.message, 'kotu');
  }
}
function kayitPaneli() {
  const zaman = h('div', { class: 'kayit-sure' }, '0:00');
  const durumYazi = h('div', { class: 'kayit-durum' }, 'Kaydediliyor');
  const duraklatD = h('button', { class: 'dugme ikincil', onclick: () => { kaydedici.etkin?.durakladi ? kaydedici.devam() : kaydedici.duraklat(); } }, ikon('duraklat'), h('span', null, 'Duraklat'));
  const panel = h('div', { class: 'kayit-panel' },
    h('div', { class: 'kayit-gosterge' }, h('span', { class: 'kirmizi-nokta buyuk nabiz' }), h('div', null, durumYazi, zaman)),
    h('div', { class: 'dugmeler' }, duraklatD,
      h('button', { class: 'dugme tehlike', onclick: async () => { const k = await kaydedici.bitir(); if (k) { tost('Kayıt saklandı.', 'iyi'); if (k.sure > 2) desifreSor(k); } } }, ikon('dur'), 'Bitir ve sakla')),
    h('small', { class: 'soluk' }, telefonMu() ? 'Telefonu kilitlemeyin, uygulamadan çıkmayın: iPhone kilitlenince mikrofonu kapatır. Ses her 10 saniyede bir saklanır.' : 'Ekranı açık tutun. Ses her 10 saniyede bir saklanır.'));
  const guncelle = () => {
    // panel sayfaya eklenmeden önce de çağrılır: yalnız bir kez eklenip sonra kaldırıldıysa dinlemeyi bırak
    if (!panel.isConnected) { if (panel.dataset.baglandi) kaydedici.dinleyiciler.delete(guncelle); return; }
    panel.dataset.baglandi = '1';
    const et = kaydedici.etkin; if (!et) return;
    zaman.textContent = sureYaz(kaydedici.gecenSure());
    durumYazi.textContent = et.durakladi ? 'Duraklatıldı' : 'Kaydediliyor';
    panel.classList.toggle('duraklatildi', et.durakladi);
    duraklatD.lastChild.textContent = et.durakladi ? 'Devam et' : 'Duraklat';
  };
  kaydedici.dinleyiciler.add(guncelle); guncelle();
  return panel;
}
async function desifreSor(k) {
  const s = await secenekler('Yazıya çevrilsin mi?', [
    { deger: 'evet', ad: 'Şimdi yazıya çevir', aciklama: 'Cihazınızda çalışır, internete ses gönderilmez. Uzun kayıtlarda zaman alabilir; uygulama açık kalmalı.', ikon: 'yazi' },
    { deger: 'hayir', ad: 'Sonra', aciklama: 'Kayıt kartındaki “Yazıya çevir” ile istediğiniz zaman.', ikon: 'saat' }]);
  if (s === 'evet') desifre.ekle(k.id);
}
function kayitKarti(e, k) {
  const ust = h('div', { class: 'kayit-ust' },
    h('div', null, h('b', null, k.ad || 'Ses kaydı'), h('div', { class: 'soluk kucuk' },
      [new Date(k.olusturma).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), k.sure ? sureYaz(k.sure) : null, k.boyut ? boyutYaz(k.boyut) : null, k.canli ? 'canlı yazı' : null, k.sesSilindi && !k.canli && !k.disaridan ? 'ses silindi, yazı duruyor' : null, k.yarim ? 'yarıda kesildi' : null].filter(Boolean).join(' · '))),
    h('button', { class: 'ikon-dugme', 'aria-label': 'Seçenekler', onclick: () => kayitMenusu(e, k) }, ikon('menu')));
  const kartEl = h('div', { class: 'kayit-kart' }, ust);
  if (!k.sesSilindi) kartEl.appendChild(oynatici(k));
  // deşifre durumu
  const ds = h('div', { class: 'desifre-durum' });
  const ciz = () => {
    bosalt(ds);
    if (desifre.sirada(k.id)) {
      const calisiyor = desifre.calisan === k.id;
      ds.appendChild(h('div', { class: 'ilerleme-sarmal' },
        h('div', { class: 'ilerleme' }, h('i', { style: { width: Math.round((calisiyor ? desifre.durum.oran : 0) * 100) + '%' } })),
        h('div', { class: 'satir-arasi' }, h('small', null, calisiyor ? (desifre.durum.metin || 'Hazırlanıyor…') : 'Sırada bekliyor…'),
          h('button', { class: 'baglanti-dugme', onclick: () => desifre.iptal(k.id) }, 'Durdur'))));
    } else if (k.metin && k.metin.trim()) {
      ds.appendChild(h('div', { class: 'yazi-onizleme' }, h('p', null, kisalt(k.metin, 280))));
      ds.appendChild(h('div', { class: 'dugmeler sola' },
        h('button', { class: 'dugme kucuk ikincil', onclick: () => yaziPenceresi(e, k) }, ikon('goz'), 'Tamamı / düzenle'),
        h('button', { class: 'dugme kucuk ikincil', onclick: async () => {
          const a = e.anlatim || bosAnlatim();
          a.metin = (a.metin ? a.metin.trim() + '\n\n' : '') + k.metin.trim();
          e.anlatim = a; await etkKaydet(e); tost('Yazı “Ne anlattım?” bölümüne eklendi.', 'iyi');
        } }, ikon('not'), 'Notuma ekle'),
        !k.cevrildi && !k.sesSilindi && k.parcaSayisi > (k.cevrilen || 0) ? h('button', { class: 'dugme kucuk ana', onclick: () => desifre.ekle(k.id) }, 'Kalanını çevir') : null));
    } else if (!k.sesSilindi) {
      ds.appendChild(h('div', { class: 'dugmeler sola' }, h('button', { class: 'dugme kucuk ana', onclick: () => desifre.ekle(k.id) }, ikon('yazi'), 'Yazıya çevir'),
        k.hata ? h('small', { class: 'kotu-yazi' }, 'Son deneme: ' + kisalt(k.hata, 80)) : null));
    }
  };
  const dinle = () => { if (!kartEl.isConnected) { if (kartEl.dataset.baglandi) desifre.dinleyiciler.delete(dinle); return; } kartEl.dataset.baglandi = '1'; ciz(); };
  desifre.dinleyiciler.add(dinle);
  ciz();
  kartEl.appendChild(ds);
  return kartEl;
}
async function kayitMenusu(e, k) {
  const s = await secenekler(k.ad || 'Ses kaydı', [
    { deger: 'ad', ad: 'Adını değiştir', ikon: 'duzenle' },
    !k.sesSilindi ? { deger: 'indir', ad: 'Sesi paylaş / indir', ikon: 'paylas', aciklama: 'WhatsApp, e-posta, Dosyalar… Tek dosya olarak' } : null,
    k.metin ? { deger: 'yaziindir', ad: 'Yazıyı paylaş / indir (.txt)', ikon: 'yazi' } : null,
    k.metin && !k.sesSilindi ? { deger: 'yeniden', ad: 'Yeniden yazıya çevir', ikon: 'yineleme' } : null,
    !k.sesSilindi && k.metin ? { deger: 'sesSil', ad: 'Sesi sil, yazı kalsın', aciklama: `${boyutYaz(k.boyut)} yer açılır`, ikon: 'sil', tehlike: true } : null,
    { deger: 'sil', ad: 'Kaydı tamamen sil', ikon: 'sil', tehlike: true }].filter(Boolean));
  if (s === 'ad') { const yeni = prompt('Kaydın adı', k.ad || ''); if (yeni && yeni.trim()) { k.ad = yeni.trim(); await kayitKaydet(k); } }
  if (s === 'indir') sesPaylas(e, k);
  if (s === 'yaziindir') paylasVeyaIndir(new Blob([k.metin], { type: 'text/plain;charset=utf-8' }), `${e.baslik} - ${k.ad}.txt`, k.ad);
  if (s === 'yeniden') {
    if (k.elleDuzeltildi && !await onayla('Bu yazıyı elle düzelttiniz. Yeniden çevirirseniz düzeltmeleriniz silinir. Devam edilsin mi?', { evet: 'Evet, yeniden çevir', tehlikeli: true })) return;
    k.elleDuzeltildi = false; k.cevrilen = 0; k.metinParcalari = []; k.cevrildi = false; k.hata = null; await kayitKaydet(k); desifre.ekle(k.id); }
  if (s === 'sesSil' && await onayla('Ses dosyası silinsin mi? Yazıya dökülmüş metin kalır.', { evet: 'Sesi sil', tehlikeli: true })) { await kayitSesiniSil(k); tost('Ses silindi, yazı duruyor.'); }
  if (s === 'sil' && await onayla('Bu kayıt (ses ve yazı) kalıcı olarak silinsin mi?', { evet: 'Sil', tehlikeli: true })) { desifre.iptal(k.id); await kayitSil(k.id); tost('Silindi.'); }
}
// Sesi tek dosya olarak hazırlar; hazır olunca “Paylaş” düğmesi çıkar (iPhone paylaşımı ancak bir dokunuşla açar)
function sesPaylas(e, k) {
  const durum = h('p', { class: 'soluk' }, 'Dosya hazırlanıyor…');
  const cubuk = h('div', { class: 'ilerleme' }, h('i', { style: { width: '0%' } }));
  const dugmeler = h('div', { class: 'dugmeler' });
  const p = pencere('Sesi paylaş', h('div', { class: 'form' }, durum, cubuk, dugmeler));
  const dosyaAdi = uz => `${e.baslik} - ${k.ad || 'Ses kaydı'}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.' + uz;
  paylasimDosyasi(k.id, o => { cubuk.firstChild.style.width = Math.round(o * 100) + '%'; })
    .then(({ blob, uzanti }) => {
      cubuk.remove();
      const ad = dosyaAdi(uzanti);
      durum.textContent = `Dosya hazır: ${ad} (${boyutYaz(blob.size)}). WhatsApp’ta “Belge” ya da ses olarak gider.`;
      dugmeler.appendChild(h('button', { class: 'dugme ana', onclick: async () => {
        try { if (await paylasVeyaIndir(blob, ad, k.ad || 'Ses kaydı')) p.kapat(); }
        catch (er) { tost('Paylaşım açılamadı. Bir kez daha dokunun.', 'kotu'); }
      } }, ikon('paylas'), mobilMi() ? 'Paylaş' : 'İndir'));
    })
    .catch(er => { cubuk.remove(); durum.textContent = 'Dosya hazırlanamadı: ' + (er.message || er); });
}
function yaziPenceresi(e, k) {
  const t = h('textarea', { rows: 16, class: 'yazi-alani' }, k.metin || '');
  const p = pencere(k.ad || 'Yazı', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Otomatik çeviride hatalar olabilir; burada düzeltebilirsiniz.'), t,
    h('div', { class: 'dugmeler yapiskan' },
      h('button', { class: 'dugme ikincil', onclick: () => p.kapat() }, 'Kapat'),
      h('button', { class: 'dugme ana', onclick: async () => { k.metin = t.value; k.elleDuzeltildi = true; await kayitKaydet(k); p.kapat(); tost('Kaydedildi.', 'iyi'); } }, 'Kaydet'))), { genis: true });
}
// Ses çalar: önce tarayıcının kendi çaları (<audio>); dosyayı açamazsa (ör. iPhone'da eski WebM kayıtlar)
// ses Web Audio ile çözülüp çalınır. iPhone'da ses her zaman hoparlörden verilir.
let ortakBaglam = null;
const baglam = () => { const C = window.AudioContext || window.webkitAudioContext; if (!ortakBaglam || ortakBaglam.state === 'closed') ortakBaglam = new C(); return ortakBaglam; };
function hoparlorden() {
  // mikrofon kullanıldıktan sonra iPhone sesi kulaklık hoparlörüne verir; çalarken “oynatma” kipine al
  try { if (navigator.audioSession && !kaydedici.etkin) navigator.audioSession.type = 'playback'; } catch (e) { /* */ }
}
function oynatici(k) {
  let parcalar = null, sira = 0, urller = [], kip = 'ortam'; // 'ortam' = <audio>, 'web' = Web Audio
  let ses = null; // <audio>
  const w = { tamponlar: [], kaynak: null, bas: 0, konum: 0, caliyor: false, saat: null }; // Web Audio durumu
  const toplam = k.sure || 0;
  const cubuk = h('input', { type: 'range', min: 0, max: Math.max(1, Math.round(toplam)), value: 0, step: 1, 'aria-label': 'Konum' });
  const zaman = h('small', { class: 'oynat-zaman' }, `0:00 / ${sureYaz(toplam)}`);
  const d = h('button', { class: 'ikon-dugme oynat-dugme', 'aria-label': 'Oynat' }, ikon('oynat'));
  const onceki = n => parcalar.slice(0, n).reduce((t, p) => t + (p.sure || 0), 0);
  const dugme = calar => bosalt(d).appendChild(ikon(calar ? 'duraklat' : 'oynat'));
  const goster = t => { cubuk.value = Math.round(t); zaman.textContent = `${sureYaz(t)} / ${sureYaz(toplam)}`; };
  const isaretle = calar => { if (calar) el.dataset.caliyor = '1'; else { delete el.dataset.caliyor; document.dispatchEvent(new Event('ses-durdu')); } };

  /* ---- Web Audio yedek çalar ---- */
  async function tampon(n) {
    if (!w.tamponlar[n]) {
      const ab = await parcalar[n].blob.arrayBuffer();
      w.tamponlar[n] = await new Promise((coz, red) => { const p = baglam().decodeAudioData(ab, coz, red); if (p && p.then) p.then(coz, red); });
    }
    return w.tamponlar[n];
  }
  function webDur() {
    if (w.kaynak) { w.kaynak.onended = null; try { w.kaynak.stop(); } catch (e) { /* */ } w.kaynak = null; }
    if (w.caliyor) w.konum += baglam().currentTime - w.bas;
    w.caliyor = false; clearInterval(w.saat); isaretle(false);
  }
  async function webCal(n, konum) {
    webDur();
    sira = n; w.konum = konum || 0;
    let b;
    try { b = await tampon(n); }
    catch (e) { dugme(false); tost('Bu ses dosyası bu cihazda açılamadı. Menüden “Sesi paylaş / indir” ile dosyayı alabilirsiniz.', 'kotu'); return; }
    const c = baglam(); const src = c.createBufferSource(); src.buffer = b; src.connect(c.destination);
    src.onended = () => {
      if (!w.caliyor) return;
      w.caliyor = false; clearInterval(w.saat); w.kaynak = null;
      if (sira < parcalar.length - 1) webCal(sira + 1, 0); else { sira = 0; w.konum = 0; dugme(false); goster(0); isaretle(false); }
    };
    src.start(0, Math.min(w.konum, Math.max(0, b.duration - 0.05)));
    w.kaynak = src; w.bas = c.currentTime; w.caliyor = true; dugme(true); isaretle(true);
    w.saat = setInterval(() => goster(onceki(sira) + w.konum + (c.currentTime - w.bas)), 250);
  }
  let istendi = false; // kullanıcı oynat'a dokundu mu (hazırlıktaki hata kendiliğinden çalmasın)
  function webKipineGec() {
    if (kip === 'web') return;
    const t = ses ? ses.currentTime || 0 : 0;
    kip = 'web'; if (ses) { ses.pause(); ses.removeAttribute('src'); ses.load(); }
    if (istendi) { hoparlorden(); baglam().resume?.(); webCal(sira, t); } else w.konum = t;
  }

  // iPhone sesi yalnız dokunulduğu anda başlatır: dosyalar önceden hazırlanır, dokununca hemen çalınır
  let hazirlik = null;
  const hazirla = () => hazirlik || (hazirlik = (async () => {
    const liste = (await kayitParcalari(k.id)).filter(p => p.blob && p.blob.size);
    urller = liste.map(p => URL.createObjectURL(p.blob));
    // iPhone/Mac Safari'de WebM kayıtlar <audio> ile sorunlu: doğrudan Web Audio ile çal
    if (liste.length && appleMi() && /webm/i.test(liste[0].tip || liste[0].blob.type)) kip = 'web';
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && localStorage.getItem('kd-oynat-web')) kip = 'web'; // yalnız yerel deneme
    ses = new Audio(); ses.preload = 'auto'; ses.setAttribute('playsinline', '');
    ses.addEventListener('timeupdate', () => { if (kip === 'ortam') goster(onceki(sira) + ses.currentTime); });
    ses.addEventListener('ended', () => { if (kip !== 'ortam') return; if (sira < parcalar.length - 1) { sira++; ses.src = urller[sira]; ses.play(); } else { sira = 0; ses.src = urller[0]; dugme(false); } });
    ses.addEventListener('error', () => { if (kip === 'ortam' && ses.getAttribute('src')) webKipineGec(); });
    ses.addEventListener('play', () => isaretle(true));
    ses.addEventListener('pause', () => isaretle(false));
    if (urller.length && kip === 'ortam') ses.src = urller[0];
    parcalar = liste; // en son: hazır sayılması için her şey kurulmuş olmalı
  })());
  const cal = () => {
    if (!parcalar.length) { tost('Bu kayıtta ses yok (kayıt başlar başlamaz kesilmiş olabilir).', 'kotu'); return; }
    hoparlorden();
    if (kip === 'web') {
      baglam().resume?.(); // dokunuşun içinde: iPhone sesi açar
      if (w.caliyor) { webDur(); dugme(false); } else webCal(sira, w.konum);
      return;
    }
    if (ses.paused) {
      dugme(true); istendi = true;
      const p = ses.play();
      if (p && p.catch) p.catch(er => {
        if (er && er.name === 'NotAllowedError') { dugme(false); tost('Ses çalınamadı. Bir kez daha dokunun.', 'kotu'); return; }
        webKipineGec(); // biçim açılamadı: yedek çalarla dene
      });
    } else { ses.pause(); dugme(false); istendi = false; }
  };
  d.addEventListener('click', () => {
    if (parcalar) { cal(); return; } // hazır: dokunuşun içinde hemen çal
    try { baglam().resume?.(); } catch (e) { /* */ }
    hazirla().then(cal);
  });
  cubuk.addEventListener('change', async () => {
    await hazirla();
    let t = +cubuk.value, n = 0;
    while (n < parcalar.length - 1 && t >= (parcalar[n].sure || 0)) { t -= parcalar[n].sure || 0; n++; }
    if (kip === 'web') { const calsin = w.caliyor; if (calsin) webCal(n, t); else { webDur(); sira = n; w.konum = t; goster(onceki(n) + t); } return; }
    const calsin = !ses.paused;
    if (n !== sira) { sira = n; ses.src = urller[n]; }
    ses.addEventListener('loadedmetadata', () => { ses.currentTime = t; }, { once: true });
    if (ses.readyState >= 1) ses.currentTime = t;
    if (calsin) ses.play();
  });
  const el = h('div', { class: 'oynatici' }, d, cubuk, zaman);
  hazirla().catch(er => console.error(er));
  let tur = 0;
  const gozle = setInterval(() => { tur++; if (el.isConnected) el.dataset.baglandi = '1'; else if (el.dataset.baglandi || tur > 5) { clearInterval(gozle); if (ses) ses.pause(); webDur(); w.tamponlar = []; urller.forEach(u => URL.revokeObjectURL(u)); } }, 2000);
  return el;
}
function canliPenceresi(e) {
  const alanT = h('textarea', { rows: 12, class: 'yazi-alani', placeholder: 'Konuşmaya başlayın; söyledikleriniz burada yazıya dönüşür…' });
  const durum = h('div', { class: 'kayit-durum' }, 'Hazır');
  let dur = null, temel = '', bas = 0;
  const basD = h('button', { class: 'dugme ana', onclick: () => {
    if (dur) { dur(); return; }
    if (kaydedici.etkin) { tost('Ses kaydı sürerken konuşarak yazma kullanılamaz (kayıt bozulabilir). Kaydı bitirince deneyin.', 'kotu'); return; }
    temel = alanT.value; bas = bas || Date.now();
    durum.textContent = 'Dinliyorum…'; durum.classList.add('canli'); basD.textContent = 'Duraklat';
    dur = canliBaslat({
      kesin: m => { temel = (temel ? temel.trimEnd() + ' ' : '') + m; alanT.value = temel; alanT.scrollTop = alanT.scrollHeight; },
      gecici: g => { alanT.value = temel + (g ? ' ' + g : ''); alanT.scrollTop = alanT.scrollHeight; },
      hata: m => tost(m, 'kotu'),
      bitti: () => { dur = null; alanT.value = temel; durum.textContent = 'Duraklatıldı'; durum.classList.remove('canli'); basD.textContent = 'Devam et'; },
    });
  } }, 'Başlat');
  const p = pencere('Canlı yazıya dök', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Telefonunuzun kendi ses tanıma hizmeti kullanılır (Apple / Google). Ses saklanmaz, yalnız yazı kaydedilir. Ekran açık kalmalı.'),
    durum, alanT,
    h('div', { class: 'dugmeler yapiskan' }, basD,
      h('button', { class: 'dugme ikincil', onclick: async () => {
        if (dur) dur();
        const m = alanT.value.trim();
        if (m) { await kayitKaydet({ etkinlikId: e.id, ad: 'Canlı yazı', durum: 'hazir', sure: bas ? (Date.now() - bas) / 1000 : 0, boyut: 0, parcaSayisi: 0, metin: m, cevrildi: true, sesSilindi: true, canli: true }); tost('Yazı kaydedildi.', 'iyi'); }
        p.kapat();
      } }, 'Bitir ve kaydet'))), { genis: true, kapaninca: () => { if (dur) dur(); } });
}

/* ---------- Fotoğraflar ---------- */
async function fotoKucult(dosya, enUzun) {
  let bmp;
  try { bmp = await createImageBitmap(dosya, { imageOrientation: 'from-image' }); }
  catch (e) { bmp = await new Promise((coz, red) => { const i = new Image(); i.onload = () => coz(i); i.onerror = red; i.src = URL.createObjectURL(dosya); }); }
  const w = bmp.width, hh = bmp.height, o = Math.min(1, enUzun / Math.max(w, hh));
  const c = document.createElement('canvas'); c.width = Math.round(w * o); c.height = Math.round(hh * o);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(coz => c.toBlob(coz, 'image/jpeg', enUzun > 600 ? 0.82 : 0.7));
}
export function fotoBolumu(e) {
  const izgara = h('div', { class: 'foto-izgara' });
  const ekleD = h('button', { class: 'foto-ekle', 'aria-label': 'Fotoğraf ekle', onclick: async () => {
    const dosyalar = await dosyaSec('image/*', true);
    if (!dosyalar.length) return;
    tost('Fotoğraflar ekleniyor…');
    for (const f of dosyalar) {
      try { const blob = await fotoKucult(f, 1600); const kucuk = await fotoKucult(f, 360); await fotoKaydet({ etkinlikId: e.id, blob, kucuk, aciklama: '', boyut: blob.size }); }
      catch (er) { tost('Bir fotoğraf eklenemedi.', 'kotu'); }
    }
    tost(`${dosyalar.length} fotoğraf eklendi.`, 'iyi');
  } }, ikon('kamera'), h('span', null, 'Ekle'));
  etkFotolari(e.id).then(l => {
    bosalt(izgara);
    l.forEach((f, n) => {
      const url = URL.createObjectURL(f.kucuk || f.blob);
      izgara.appendChild(h('button', { class: 'foto-kucuk', onclick: () => fotoGoster(l, n) }, h('img', { src: url, alt: f.aciklama || 'Fotoğraf', loading: 'lazy' })));
    });
    izgara.appendChild(ekleD);
  });
  return kart('Fotoğraflar', izgara, { sinif: 'foto-kart' });
}
function fotoGoster(liste, n) {
  let i = n, url;
  const img = h('img', { class: 'buyuk-foto', alt: '' });
  const acik = h('input', { type: 'text', placeholder: 'Açıklama ekleyin', class: 'foto-aciklama' });
  const say = h('small', { class: 'soluk' });
  const ciz = () => {
    const f = liste[i]; if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(f.blob); img.src = url; acik.value = f.aciklama || ''; say.textContent = `${i + 1} / ${liste.length}`;
  };
  acik.addEventListener('change', async () => { liste[i].aciklama = acik.value.trim(); await fotoKaydet(liste[i]); });
  const p = pencere('Fotoğraf', h('div', { class: 'foto-gosterici' },
    h('div', { class: 'foto-sahne' },
      liste.length > 1 ? h('button', { class: 'ikon-dugme sol', 'aria-label': 'Önceki', onclick: () => { i = (i - 1 + liste.length) % liste.length; ciz(); } }, ikon('geri')) : null,
      img,
      liste.length > 1 ? h('button', { class: 'ikon-dugme sag', 'aria-label': 'Sonraki', onclick: () => { i = (i + 1) % liste.length; ciz(); } }, ikon('ileri')) : null),
    acik,
    h('div', { class: 'dugmeler' }, say,
      h('button', { class: 'dugme kucuk ikincil', onclick: () => paylasVeyaIndir(liste[i].blob, `foto-${i + 1}.jpg`, 'Fotoğraf') }, ikon('paylas'), 'Paylaş'),
      h('button', { class: 'dugme kucuk tehlike-cerceve', onclick: async () => { if (await onayla('Fotoğraf silinsin mi?', { evet: 'Sil', tehlikeli: true })) { await fotoSil(liste[i]); p.kapat(); } } }, ikon('sil'), 'Sil'))), { genis: true, kapaninca: () => url && URL.revokeObjectURL(url) });
  ciz();
}

/* ---------- Hızlı ekle (+) ---------- */
export async function hizliEkle() {
  const s = await secenekler('Ne eklemek istersiniz?', [
    { deger: 'etk', ad: 'Ders / program / toplantı', aciklama: 'Takvime ekle', ikon: 'takvim' },
    { deger: 'is', ad: 'İş / yapılacak', aciklama: 'Takvimsiz hatırlatma listesi', ikon: 'is' },
    { deger: 'kayit', ad: 'Hemen ses kaydı başlat', aciklama: 'Şu anki programa ekler (yoksa yeni program açar)', ikon: 'mikrofon' },
    { deger: 'ders', ad: 'Yeni ders (dönemlik)', aciklama: 'Haftalık ders saatleri takvime işlenir', ikon: 'kitap' }]);
  if (s === 'etk') etkinlikFormu(null, { tarih: bugun() });
  if (s === 'is') isFormu(null);
  if (s === 'ders') git('#/ders-yeni');
  if (s === 'kayit') {
    const simdi = simdiSaat(), b = bugun();
    let e = [...D.etk.values()].filter(x => x.tarih === b && !x.tumGun && x.bas && (x.bas <= dkSaat(dakika(simdi) + 15)) && ((x.bit || dkSaat(dakika(x.bas) + 90)) >= simdi)).sort((a, c) => (c.bas || '').localeCompare(a.bas || ''))[0];
    if (!e) e = await etkKaydet({ tur: 'program', baslik: 'Hızlı kayıt ' + new Date().toLocaleDateString('tr-TR'), tarih: b, bas: simdi, bit: '', tumGun: false, kurum: '', yer: '', grup: '', hatirlatma: null, hazirlik: '' });
    git('#/etkinlik/' + e.id);
    setTimeout(() => kayitBaslat(e), 300);
  }
}
export { indir };
