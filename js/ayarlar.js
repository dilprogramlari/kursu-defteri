// Kürsü Defteri — Ayarlar, Yedekleme, Takvim aktarımı, Yardım
import { h, ikon, bosalt, tost, alan, onayla, secenekler, secimDugmeleri, AYLAR, bugun, uzunTarih, kisaTarih, boyutYaz, paylasVeyaIndir, indir, dosyaSec, sade, mobilMi } from './ortak.js';
import { D, db, DEPOLAR, ayarYaz, depolama, kaliciIste, yukle, etkTopluKaydet, kayitSesiniSil, gecmisMi, VARSAYILAN_AYAR, TURLER, etkSirala } from './veri.js';
import { MODELLER, gpuVar, desifre, desifreBasamagi, desifreBasamagiSifirla } from './ses.js';
import { git, kart, bos } from './bilesenler.js';
import { icsOku, icsUret, hatirlatmaPenceresi } from './ics.js';
import { temaUygula, IMZA } from './uygulama.js';
import { googleHazir, googleBagli, anahtarGecerli, googleGiris, googleEsitle, googleBaglantiKes } from './google.js';

/* ================= BİZE YAZIN ================= */
const FORM_ADRESI = 'https://docs.google.com/forms/d/e/1FAIpQLSeKX5NBeBaiudzAsx7XNRmrNlDMBv82fJ-GYELKQKSLqEJMTQ/viewform?usp=pp_url&entry.929041082=' + encodeURIComponent('Kürsü Defteri');
function bizeYazinKarti() {
  return kart('✉️ Bize Yazın', h('div', { class: 'form' },
    h('p', { class: 'soluk' }, 'Bir hata gördünüz mü, bir öneriniz mi var? Bize yazın; cevap almak isterseniz e-posta adresinizi bırakabilirsiniz. (İnternet bağlantısı gerekir.)'),
    h('a', { class: 'dugme ana', href: FORM_ADRESI, target: '_blank', rel: 'noopener' }, '✉️ Bize Yazın')));
}

/* ================= AYARLAR ================= */
export function ayarlarSayfasi() {
  const govde = h('div', { class: 'sayfa-ic dar' });
  const yaz = (k, v, mesaj = 'Kaydedildi.') => ayarYaz(k, v).then(() => tost(mesaj, 'iyi'));
  // Kişisel
  const adG = h('input', { type: 'text', value: D.ayar.ad || '', placeholder: 'Ör. Dr. Ahmet Yılmaz', autocomplete: 'name', onchange: ev => yaz('ad', ev.target.value.trim()) });
  govde.appendChild(kart('Kişisel', h('div', { class: 'form' }, alan('Adınız', adG, 'Karşılamada ve rapor başlığında görünür. İsteğe bağlı.'))));
  // Dönemler
  const donemler = JSON.parse(JSON.stringify(D.ayar.donemler || VARSAYILAN_AYAR.donemler));
  const ayGun = (deger, degis) => {
    const [a, g] = (deger || '09-01').split('-');
    const ay = h('select', { 'aria-label': 'Ay' }, AYLAR.map((x, i) => h('option', { value: String(i + 1).padStart(2, '0'), selected: +a === i + 1 }, x)));
    const gun = h('select', { 'aria-label': 'Gün' }, Array.from({ length: 31 }, (_, i) => h('option', { value: String(i + 1).padStart(2, '0'), selected: +g === i + 1 }, String(i + 1))));
    const f = () => degis(`${ay.value}-${gun.value}`);
    ay.addEventListener('change', f); gun.addEventListener('change', f);
    return h('span', { class: 'ay-gun-sec' }, gun, ay);
  };
  const donemKutu = h('div', { class: 'donem-satirlari' });
  const donemCiz = () => {
    bosalt(donemKutu);
    donemler.forEach((d, n) => donemKutu.appendChild(h('div', { class: 'donem-satir' },
      h('div', { class: 'donem-ust' },
        h('input', { type: 'text', value: d.ad, 'aria-label': 'Dönem adı', onchange: ev => { d.ad = ev.target.value.trim() || d.ad; } }),
        h('button', { class: 'ikon-dugme', 'aria-label': 'Dönemi sil', onclick: () => { donemler.splice(n, 1); donemCiz(); } }, ikon('sil'))),
      h('div', { class: 'donem-tarih' }, h('small', null, 'Başlangıç'), ayGun(d.bas, v => { d.bas = v; })),
      h('div', { class: 'donem-tarih' }, h('small', null, 'Bitiş'), ayGun(d.bit, v => { d.bit = v; })))));
  };
  donemCiz();
  let yilBasi = D.ayar.yilBasi || '09-01';
  govde.appendChild(googleKarti());
  govde.appendChild(kart('Dönemler', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Dönemlik ve yıllık raporlar ile ders eklerken önerilen tarihler bunlara göre hesaplanır. Üniversitenizin akademik takvimine göre düzenleyin.'),
    alan('Eğitim-öğretim yılı başlangıcı', ayGun(yilBasi, v => { yilBasi = v; })),
    donemKutu,
    h('div', { class: 'dugmeler sola' },
      h('button', { class: 'dugme kucuk ikincil', onclick: () => { donemler.push({ ad: 'Yeni dönem', bas: '07-01', bit: '08-31' }); donemCiz(); } }, ikon('arti'), 'Dönem ekle'),
      h('button', { class: 'dugme kucuk ana', onclick: async () => { await ayarYaz('donemler', donemler); await yaz('yilBasi', yilBasi, 'Dönemler kaydedildi.'); } }, 'Kaydet')))));
  // Hatırlatma
  const hat = h('select', { onchange: ev => yaz('hatirlatma', ev.target.value === '' ? null : +ev.target.value) },
    [['', 'Yok'], ['10', '10 dakika önce'], ['30', '30 dakika önce'], ['60', '1 saat önce'], ['120', '2 saat önce'], ['1440', '1 gün önce']].map(([v, ad]) => h('option', { value: v, selected: String(D.ayar.hatirlatma ?? '') === v }, ad)));
  const bildirimD = h('button', { class: 'dugme kucuk ikincil', onclick: async () => {
    if (!('Notification' in window)) { tost('Bu tarayıcı bildirim desteklemiyor.', 'kotu'); return; }
    const r = await Notification.requestPermission(); tost(r === 'granted' ? 'Bildirim izni verildi.' : 'Bildirim izni verilmedi.'); git('#/ayarlar');
  } }, ikon('zil'), 'Uygulama bildirimlerine izin ver');
  govde.appendChild(kart('Hatırlatmalar', h('div', { class: 'form' },
    alan('Yeni etkinliklerde varsayılan hatırlatma', hat),
    h('label', { class: 'alan onay-alan' }, h('input', { type: 'checkbox', checked: D.ayar.notHatirlat !== false, onchange: ev => yaz('notHatirlat', ev.target.checked) }), h('span', null, 'Ders ve programdan 15 dakika sonra “Ne anlattınız?” diye hatırlat')),
    h('p', { class: 'soluk kucuk' }, 'Uygulama ücretsiz olduğu ve sunucu kullanmadığı için, uygulama kapalıyken uyarıyı telefonunuzun kendi takvimi verir. Etkinlik sayfasındaki “Telefona hatırlatma” düğmesi bunu bir dokunuşla kurar. Uygulama açıkken ayrıca ekranda bildirim gösterilir.'),
    'Notification' in window && Notification.permission !== 'granted' ? bildirimD : h('p', { class: 'kucuk' }, 'Notification' in window ? 'Uygulama bildirimleri açık.' : ''))));
  // Ses
  const kalite = secimDugmeleri([['konusma', 'Konuşma (≈11 MB/saat)'], ['yuksek', 'Yüksek (≈29 MB/saat)']], D.ayar.sesKalite || 'konusma', v => yaz('sesKalite', v));
  const sesSil = h('input', { type: 'checkbox', checked: D.ayar.sesSil, onchange: ev => yaz('sesSil', ev.target.checked) });
  const modelKutu = h('div', { class: 'secenek-listesi' });
  const modelCiz = async () => {
    const gpu = await gpuVar();
    bosalt(modelKutu);
    Object.entries(MODELLER).forEach(([k, m]) => {
      const kapali = m.yalnizGpu && !gpu;
      modelKutu.appendChild(h('label', { class: 'secenek radyo' + (kapali ? ' kapali' : '') },
        h('input', { type: 'radio', name: 'model', value: k, checked: (D.ayar.model || 'dengeli') === k, disabled: kapali, onchange: () => yaz('model', k, 'Yazıya çevirme modeli seçildi.') }),
        h('span', null, h('b', null, m.ad), h('small', null, m.aciklama + (kapali ? ' (Bu cihazda kullanılamaz.)' : '')))));
    });
    const bs = desifreBasamagi();
    if (bs) modelKutu.appendChild(h('div', { class: 'bilgi-kutu' }, h('div', null,
      h('b', null, 'Bu cihazda hafif ayar kullanılıyor. '),
      bs >= 2 ? 'Telefonun belleği zorlandığı için “Hızlı” model, işlemciyle çalışıyor (yazı biraz daha hatalı olabilir).' : 'Telefonun belleği zorlandığı için ekran kartı yerine işlemci kullanılıyor (daha yavaş ama sağlam).',
      ' ', h('button', { class: 'baglanti-dugme', onclick: () => { desifreBasamagiSifirla(); tost('Yazıya çevirme ayarı ilk hâline döndü.'); modelCiz(); } }, 'İlk hâline döndür'))));
    modelKutu.appendChild(h('small', { class: 'soluk' }, gpu ? 'Bu cihazda ekran kartı hızlandırması var; çevirme daha hızlı olur.' : 'Bu cihazda ekran kartı hızlandırması yok; çevirme işlemciyle yapılır, uzun kayıtlarda yavaş olabilir.'));
  };
  modelCiz();
  govde.appendChild(kart('Ses kaydı ve yazıya çevirme', h('div', { class: 'form' },
    alan('Kayıt kalitesi', kalite, 'Konuşma kalitesi ders ve konferans için yeterlidir, az yer kaplar.'),
    h('label', { class: 'alan onay-alan' }, sesSil, h('span', null, 'Yazıya çevrildikten sonra sesi otomatik sil (yalnız yazı kalsın)')),
    h('div', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Yazıya çevirme modeli'), modelKutu),
    h('p', { class: 'soluk kucuk' }, 'Yazıya çevirme tamamen cihazınızda yapılır; ses internete gönderilmez. Model yalnız ilk kullanımda bir kez indirilir (Wi-Fi önerilir).'))));
  // Görünüm
  const tema = secimDugmeleri([['sistem', 'Telefona göre'], ['acik', 'Açık'], ['koyu', 'Koyu']], D.ayar.tema || 'sistem', async v => { await ayarYaz('tema', v); temaUygula(); });
  const yazi = secimDugmeleri([['normal', 'Normal'], ['buyuk', 'Büyük'], ['enbuyuk', 'Çok büyük']], D.ayar.yazi || 'normal', async v => { await ayarYaz('yazi', v); temaUygula(); });
  govde.appendChild(kart('Görünüm', h('div', { class: 'form' }, alan('Tema', tema), alan('Yazı boyutu', yazi))));
  // Depolama
  const depoKutu = h('div', { class: 'form' }, h('p', { class: 'soluk' }, 'Hesaplanıyor…'));
  (async () => {
    const d = await depolama();
    const kayitlar = [...D.kayit.values()];
    const sesBoyut = kayitlar.filter(k => !k.sesSilindi).reduce((t, k) => t + (k.boyut || 0), 0);
    const cevrilmis = kayitlar.filter(k => !k.sesSilindi && k.cevrildi);
    bosalt(depoKutu);
    depoKutu.appendChild(h('div', { class: 'depo-cubuk' }, h('div', { class: 'ilerleme' }, h('i', { style: { width: d.kota ? Math.max(1, Math.round(d.kullanim / d.kota * 100)) + '%' : '1%' } })),
      h('small', null, `${boyutYaz(d.kullanim)} kullanılıyor${d.kota ? ' · kullanılabilir alan: ' + boyutYaz(d.kota) : ''} · ses kayıtları: ${boyutYaz(sesBoyut)}`)));
    depoKutu.appendChild(h('p', { class: 'kucuk' }, d.kalici ? 'Kalıcı depolama açık: tarayıcı verilerinizi kendiliğinden silmez.' : 'Kalıcı depolama kapalı. Uygulamayı ana ekrana ekleyin ve aşağıdaki düğmeye dokunun.'));
    if (!d.kalici) depoKutu.appendChild(h('button', { class: 'dugme kucuk ikincil', onclick: async () => { const r = await kaliciIste(); tost(r ? 'Kalıcı depolama açıldı.' : 'Tarayıcı izin vermedi. Önce uygulamayı ana ekrana ekleyin.'); git('#/ayarlar'); } }, 'Kalıcı depolamayı iste'));
    if (cevrilmis.length) depoKutu.appendChild(h('button', { class: 'dugme kucuk ikincil', onclick: async () => {
      const b = cevrilmis.reduce((t, k) => t + (k.boyut || 0), 0);
      if (!await onayla(`Yazıya çevrilmiş ${cevrilmis.length} kaydın sesi silinsin mi? ${boyutYaz(b)} yer açılır, yazılar kalır.`, { evet: 'Sesleri sil', tehlikeli: true })) return;
      for (const k of cevrilmis) await kayitSesiniSil(k);
      tost('Sesler silindi, yazılar duruyor.'); git('#/ayarlar');
    } }, ikon('sil'), `Çevrilmiş kayıtların sesini sil (${cevrilmis.length})`));
  })();
  govde.appendChild(kart('Depolama', depoKutu));
  govde.appendChild(bizeYazinKarti());
  // Tehlikeli bölge
  govde.appendChild(kart('Tüm verileri sil', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Bu cihazdaki bütün etkinlikler, dersler, işler, ses kayıtları ve fotoğraflar silinir. Önce yedek alın.'),
    h('button', { class: 'dugme kucuk tehlike-cerceve', onclick: async () => {
      if (!await onayla('Bu cihazdaki tüm veriler kalıcı olarak silinsin mi?', { evet: 'Devam', tehlikeli: true, aciklama: 'Bu işlem geri alınamaz.' })) return;
      const yazi = prompt('Onaylamak için büyük harflerle SİL yazın');
      if (yazi !== 'SİL') { tost('Vazgeçildi.'); return; }
      for (const d of DEPOLAR) await db.temizle(d);
      await yukle(); tost('Tüm veriler silindi.'); git('#/bugun');
    } }, ikon('sil'), 'Tüm verileri sil')), { sinif: 'tehlike-kart' }));
  govde.appendChild(h('div', { class: 'hakkinda' }, h('p', null, 'Kürsü Defteri · ücretsiz · verileriniz yalnız bu cihazda'), IMZA()));
  return { baslik: 'Ayarlar', geri: true, govde };
}

/* ================= YEDEK ================= */
const BUYU = 'KURSU-DEFTERI-YEDEK-1\n';
export async function yedekOlustur(medyali) {
  const veri = {};
  for (const d of ['etkinlikler', 'dersler', 'isler', 'kayitlar', 'ayarlar']) veri[d] = await db.hepsi(d);
  const bloblar = [], medya = [];
  let ofs = 0;
  const blobEkle = b => { const o = { ofs, uzun: b.size, tip: b.type }; bloblar.push(b); ofs += b.size; return o; };
  if (medyali) {
    for (const p of await db.hepsi('parcalar')) { const { blob, ...g } = p; medya.push({ depo: 'parcalar', kayit: g, alanlar: { blob: blobEkle(blob) } }); }
    for (const f of await db.hepsi('fotolar')) { const { blob, kucuk, ...g } = f; medya.push({ depo: 'fotolar', kayit: g, alanlar: { blob: blobEkle(blob), ...(kucuk ? { kucuk: blobEkle(kucuk) } : {}) } }); }
  } else {
    // yalnız yazı: ses parçası yoksa kayıtlar "ses yedekte yok" olarak işaretlenir
    veri.kayitlar = veri.kayitlar.map(k => ({ ...k, sesYedekteYok: !k.sesSilindi }));
  }
  const baslik = new TextEncoder().encode(JSON.stringify({ surum: 1, tarih: Date.now(), medyali, veri, medya }));
  return new Blob([BUYU, String(baslik.length) + '\n', baslik, ...bloblar], { type: 'application/octet-stream' });
}
export async function yedekOku(dosya) {
  const bas = new Uint8Array(await dosya.slice(0, 64).arrayBuffer());
  const metin = new TextDecoder().decode(bas);
  if (!metin.startsWith(BUYU)) throw new Error('Bu dosya bir Kürsü Defteri yedeği değil.');
  const satir2 = metin.slice(BUYU.length).split('\n')[0];
  const uzun = parseInt(satir2, 10);
  const basOfs = new TextEncoder().encode(BUYU + satir2 + '\n').length;
  const baslik = JSON.parse(new TextDecoder().decode(await dosya.slice(basOfs, basOfs + uzun).arrayBuffer()));
  return { baslik, veriOfs: basOfs + uzun };
}
export async function yedekYukle(f, baslik, veriOfs, kip) {
  const v = baslik.veri;
  // 1) Önce her şeyi oku ve hazırla: dosya bozuksa bu cihazdaki verilere dokunmadan dur
  const medya = [];
  for (const m of baslik.medya || []) {
    const k = { ...m.kayit };
    // Blob'u belleğe al: seçilen dosyanın referansı sonradan geçersiz olabilir
    for (const [alanAd, o] of Object.entries(m.alanlar)) k[alanAd] = new Blob([await f.slice(veriOfs + o.ofs, veriOfs + o.ofs + o.uzun).arrayBuffer()], { type: o.tip });
    medya.push({ depo: m.depo, k });
  }
  const kayitlar = (v.kayitlar || []).map(k => k.sesYedekteYok && !k.sesSilindi ? { ...k, sesSilindi: true, sesYedekteYok: undefined } : k);
  const haritalar = { etkinlikler: D.etk, dersler: D.ders, isler: D.is, kayitlar: D.kayit };
  const yaz = { etkinlikler: v.etkinlikler || [], dersler: v.dersler || [], isler: v.isler || [], kayitlar };
  const korunanKayit = new Set();
  if (kip !== 'degistir') {
    // Birleştir: bu cihazda daha yeni hâli olan kayıtların üzerine yazma
    for (const d of Object.keys(yaz)) yaz[d] = yaz[d].filter(x => {
      const yerel = haritalar[d].get(x.id);
      const kal = !yerel || (x.guncelleme || 0) > (yerel.guncelleme || 0);
      if (!kal && d === 'kayitlar') korunanKayit.add(x.id);
      return kal;
    });
  }
  // 2) Yaz
  if (kip === 'degistir') for (const d of DEPOLAR) await db.temizle(d);
  for (const d of Object.keys(yaz)) if (yaz[d].length) await db.topluKoy(d, yaz[d]);
  for (const a of v.ayarlar || []) if (kip === 'degistir' || ['donemler', 'ad', 'yilBasi'].includes(a.anahtar)) await db.koy('ayarlar', a);
  for (const { depo, k } of medya) {
    if (depo === 'parcalar' && korunanKayit.has(k.kayitId) && !D.kayit.get(k.kayitId)?.sesSilindi) continue;
    await db.koy(depo, k);
  }
  await yukle();
}
/* ---------- Excel (CSV) ---------- */
function csv(satirlar) {
  const hucre = v => { let t = v == null ? '' : String(v); if (t.length > 32000) t = t.slice(0, 32000) + '…'; if (/^[=+\-@]/.test(t)) t = "'" + t; return /[";\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return new Blob(['\ufeff' + satirlar.map(r => r.map(hucre).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
function etkinlikTablosu() {
  const yazilar = new Map();
  for (const k of D.kayit.values()) if (k.metin) yazilar.set(k.etkinlikId, (yazilar.get(k.etkinlikId) ? yazilar.get(k.etkinlikId) + '\n\n' : '') + k.metin);
  const r = [['Tarih', 'Başlangıç', 'Bitiş', 'Tür', 'Ders', 'Başlık', 'Kurum', 'Yer', 'Grup/Sınıf', 'Konular', 'Ne anlattım', 'Örnekler', 'Katılımcı', 'Değerlendirme', 'Etiketler', 'Ses yazısı', 'Fotoğraf', 'Hazırlık', 'Durum']];
  [...D.etk.values()].sort(etkSirala).forEach(e => {
    const a = e.anlatim || {}, d = e.dersId && D.ders.get(e.dersId);
    r.push([e.tarih, e.tumGun ? '' : e.bas || '', e.tumGun ? '' : e.bit || '', (TURLER[e.tur] || TURLER.diger).ad, d ? d.ad : '', e.baslik, e.kurum, e.yer, e.grup,
      (a.konular || []).join(', '), a.metin, (a.ornekler || []).join(', '), a.katilimci, a.degerlendirme, (a.etiketler || []).join(', '), yazilar.get(e.id) || '', D.fotoSay.get(e.id) || '', e.hazirlik, e.iptal ? 'İptal' : '']);
  });
  return csv(r);
}
function isTablosu() {
  const r = [['İş', 'Tarih', 'Saat', 'Liste', 'Önemli', 'Tekrar', 'Not', 'Durum', 'Tamamlanma']];
  const TK = { yok: '', gun: 'Her gün', hafta: 'Her hafta', ay: 'Her ay' };
  [...D.is.values()].sort((a, b) => (a.tarih || '9').localeCompare(b.tarih || '9')).forEach(i => r.push([i.baslik, i.tarih, i.saat, i.liste, i.onemli ? 'Evet' : '', TK[i.tekrar] || '', i.not, i.bitti ? 'Tamamlandı' : 'Bekliyor', i.bittiZaman ? new Date(i.bittiZaman).toLocaleString('tr-TR') : '']));
  return csv(r);
}

function googleKarti() {
  const yaz = (k, v, mesaj = 'Kaydedildi.') => ayarYaz(k, v).then(() => tost(mesaj, 'iyi'));
  const ic = h('div', { class: 'form' });
  if (!googleHazir()) ic.append(h('p', { class: 'soluk' }, 'Google Takvim bağlantısı bu kurulumda henüz açılmadı.'));
  else if (!googleBagli()) {
    ic.append(
      h('p', null, 'Google Takvim’inizdeki etkinlikler buraya gelir; burada eklediğiniz ders ve programlar Google Takvim’e yazılır. Uyarıları Google Takvim verir.'),
      h('p', { class: 'soluk kucuk' }, 'Yalnız takvim bilgisi (başlık, tarih, saat, yer) eşitlenir. Notlarınız, ses kayıtlarınız ve fotoğraflarınız Google’a gönderilmez. Bağlanırken Google “uygulama doğrulanmadı” uyarısı gösterebilir: “Gelişmiş › Devam et” seçin.'),
      h('button', { class: 'dugme ana', onclick: () => googleGiris() }, ikon('takvim'), 'Google Takvim’e bağlan'));
  } else {
    const son = D.ayar.googleSonEsitleme;
    const tur = h('select', { onchange: ev => yaz('googleTur', ev.target.value, 'Kaydedildi.') }, Object.entries(TURLER).map(([k, v]) => h('option', { value: k, selected: (D.ayar.googleTur || 'program') === k }, v.ad)));
    ic.append(
      h('div', { class: 'bilgi-kutu iyi' }, ikon('tamam'), h('div', null, h('b', null, 'Bağlı' + (D.ayar.googleEposta ? ': ' + D.ayar.googleEposta : '')),
        h('div', { class: 'kucuk' }, son ? 'Son eşitleme: ' + new Date(son).toLocaleString('tr-TR') : 'Henüz eşitlenmedi.'))),
      h('label', { class: 'alan onay-alan' }, h('input', { type: 'checkbox', checked: D.ayar.googleYaz !== false, onchange: ev => yaz('googleYaz', ev.target.checked) }), h('span', null, 'Burada eklediğim etkinlikleri Google Takvim’e de yaz')),
      alan('Google’dan gelen yeni etkinliklerin türü', tur, 'Sonradan her etkinliğin türünü ayrıca değiştirebilirsiniz. “Program” ve “Ders” türündekiler için “Ne anlattınız?” sorulur.'),
      h('div', { class: 'dugmeler sola' },
        h('button', { class: 'dugme ana', onclick: async () => { if (!anahtarGecerli()) { googleGiris({ sessiz: true }); return; } const r = await googleEsitle(); if (r.giris) googleGiris({ sessiz: true }); else git('#/ayarlar'); } }, ikon('yineleme'), 'Şimdi eşitle'),
        h('button', { class: 'dugme ikincil', onclick: async () => { if (await onayla('Google Takvim bağlantısı kesilsin mi? Buradaki ve Google’daki etkinlikler silinmez; yalnız eşitleme durur.', { evet: 'Bağlantıyı kes' })) { await googleBaglantiKes(); tost('Bağlantı kesildi.'); git('#/ayarlar'); } } }, 'Bağlantıyı kes')));
  }
  return kart('Google Takvim', ic);
}

export function yedekSayfasi() {
  const govde = h('div', { class: 'sayfa-ic dar' });
  const son = D.ayar.sonYedek;
  govde.appendChild(h('div', { class: 'serit ' + (son && Date.now() - son < 14 * 864e5 ? 'iyi' : 'uyari') }, ikon('bilgi'),
    h('div', null, h('b', null, 'Verileriniz yalnız bu cihazda saklanır.'), h('span', null, ' Telefon kaybolur ya da değişirse kaybolmasın diye ara sıra yedek alıp Google Drive, iCloud ya da e-postanıza kaydedin. ' + (son ? `Son yedek: ${new Date(son).toLocaleString('tr-TR')}.` : 'Henüz yedek alınmadı.')))));
  const durum = h('div', { class: 'soluk kucuk' });
  const yedekAl = async medyali => {
    durum.textContent = 'Yedek hazırlanıyor…';
    try {
      const b = await yedekOlustur(medyali);
      const ad = `Kürsü Defteri Yedek ${bugun()}${medyali ? '' : ' (yalnız yazılar)'}.kursu`;
      const gonder = async () => {
        if (!await paylasVeyaIndir(b, ad, 'Kürsü Defteri yedeği')) { durum.textContent = 'Yedek kaydedilmedi. Tekrar denemek için düğmeye dokunun.'; return; }
        await ayarYaz('sonYedek', Date.now());
        bosalt(durum).append(`Yedek gönderildi (${boyutYaz(b.size)}). Dosyayı Drive, iCloud ya da e-postanızda sakladığınızdan emin olun.`);
      };
      if (mobilMi()) {
        // telefonda paylaşım menüsü yeni bir dokunuşla açılmalı
        bosalt(durum).append(h('div', { class: 'bilgi-kutu iyi' }, ikon('tamam'), h('div', null, `Yedek hazır (${boyutYaz(b.size)}).`,
          h('div', null, h('button', { class: 'dugme ana', style: 'margin-top:8px', onclick: () => gonder().catch(er => { durum.textContent = 'Gönderilemedi: ' + er.message; }) }, ikon('yedek'), 'Kaydet / gönder')))));
      } else await gonder();
    } catch (e) { durum.textContent = 'Yedek alınamadı: ' + e.message; }
  };
  govde.appendChild(kart('Yedek al', h('div', { class: 'form' },
    h('div', { class: 'secenek-listesi' },
      h('button', { class: 'secenek', onclick: () => yedekAl(true) }, ikon('yedek'), h('span', null, h('b', null, 'Tam yedek'), h('small', null, 'Notlar, işler, dersler, ses kayıtları ve fotoğraflar. Dosya büyük olabilir.'))),
      h('button', { class: 'secenek', onclick: () => yedekAl(false) }, ikon('yazi'), h('span', null, h('b', null, 'Yalnız yazılar'), h('small', null, 'Ses ve fotoğraf hariç; çok küçük dosya. Sık almak için ideal.')))),
    durum)));
  govde.appendChild(kart('Excel’e aktar', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Arşivinizi Excel ya da Google E-Tablolar’da açılabilen bir tablo olarak indirin. Bu bir yedek değildir; geri yüklenemez.'),
    h('div', { class: 'secenek-listesi' },
      h('button', { class: 'secenek', onclick: () => paylasVeyaIndir(etkinlikTablosu(), `Kürsü Defteri Etkinlikler ${bugun()}.csv`, 'Kürsü Defteri etkinlikleri') }, ikon('takvim'), h('span', null, h('b', null, 'Etkinlikler ve notlar'), h('small', null, 'Tarih, kurum, konular, anlatılanlar, örnekler, ses yazıları…'))),
      h('button', { class: 'secenek', onclick: () => paylasVeyaIndir(isTablosu(), `Kürsü Defteri İşler ${bugun()}.csv`, 'Kürsü Defteri işleri') }, ikon('is'), h('span', null, h('b', null, 'İşler'), h('small', null, 'Yapılacaklar ve tamamlananlar')))))));
  const geriDurum = h('div');
  govde.appendChild(kart('Yedekten geri yükle', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Yeni telefona geçerken ya da bilgisayarda da kullanmak için: yedek dosyasını seçin.'),
    h('button', { class: 'dugme ikincil', onclick: async () => {
      const [f] = await dosyaSec('.kursu,application/octet-stream,*/*'); if (!f) return;
      bosalt(geriDurum);
      try {
        const { baslik, veriOfs } = await yedekOku(f);
        const v = baslik.veri;
        const s = await secenekler('Yedek nasıl yüklensin?', [
          { deger: 'birlestir', ad: 'Birleştir (önerilen)', aciklama: `${new Date(baslik.tarih).toLocaleString('tr-TR')} tarihli yedek: ${v.etkinlikler.length} etkinlik, ${v.dersler.length} ders, ${v.isler.length} iş${baslik.medyali ? ', ' + baslik.medya.length + ' ses/foto parçası' : ''}. Bu cihazdakiler korunur; aynı kaydın daha yeni hâli bu cihazdaysa o kalır.`, ikon: 'yukle' },
          { deger: 'degistir', ad: 'Bu cihazdakileri sil, yedeği yükle', aciklama: 'Bu cihazdaki tüm veriler yedektekilerle değiştirilir.', ikon: 'sil', tehlike: true }]);
        if (!s) return;
        if (s === 'degistir' && !await onayla('Bu cihazdaki tüm veriler silinip yedek yüklenecek. Emin misiniz?', { evet: 'Evet, değiştir', tehlikeli: true })) return;
        geriDurum.appendChild(h('p', { class: 'soluk' }, 'Yükleniyor…'));
        await yedekYukle(f, baslik, veriOfs, s);
        bosalt(geriDurum).appendChild(h('div', { class: 'bilgi-kutu iyi' }, ikon('tamam'), h('div', null, 'Yedek yüklendi.')));
        tost('Yedek yüklendi.', 'iyi');
      } catch (e) { bosalt(geriDurum).appendChild(h('div', { class: 'bilgi-kutu uyari' }, ikon('uyari'), h('div', null, 'Yüklenemedi: ' + e.message))); }
    } }, ikon('yukle'), 'Yedek dosyası seç'),
    geriDurum)));
  return { baslik: 'Yedekleme', geri: true, govde };
}

/* ================= TAKVİM AKTARIMI ================= */
export function takvimAktarSayfasi() {
  const govde = h('div', { class: 'sayfa-ic dar' });
  const sonuc = h('div');
  govde.appendChild(kart('Başka takvimden al', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Google Takvim, iPhone ya da Outlook takviminizdeki etkinlikleri .ics dosyasıyla alabilirsiniz.'),
    h('details', { class: 'nasil' }, h('summary', null, 'Google Takvim’den .ics dosyası nasıl alınır?'),
      h('ol', null, h('li', null, 'Bilgisayardan calendar.google.com adresini açın.'), h('li', null, 'Sağ üstteki dişli › Ayarlar › “İçe ve dışa aktar”a girin.'), h('li', null, '“Dışa aktar”a basın; inen .zip dosyasını açın.'), h('li', null, 'İçindeki .ics dosyasını aşağıdan seçin.'))),
    h('button', { class: 'dugme ikincil', onclick: async () => {
      const [f] = await dosyaSec('.ics,text/calendar'); if (!f) return;
      const l = icsOku(await f.text());
      if (!l.length) { tost('Dosyada etkinlik bulunamadı.', 'kotu'); return; }
      const varolan = new Set([...D.etk.values()].map(e => e.icsUid).filter(Boolean));
      const yeniler = l.filter(e => !e.uid || !varolan.has(e.uid));
      const gelecek = yeniler.filter(e => e.tarih >= bugun());
      const s = await secenekler(`${l.length} etkinlik bulundu`, [
        { deger: 'gelecek', ad: `Yalnız bugünden sonrakiler (${gelecek.length})`, ikon: 'takvim' },
        { deger: 'son1', ad: `Son 1 yıl ve sonrası (${yeniler.filter(e => e.tarih >= String(+bugun().slice(0, 4) - 1) + bugun().slice(4)).length})`, ikon: 'takvim' },
        { deger: 'hepsi', ad: `Hepsi (${yeniler.length})`, aciklama: l.length - yeniler.length ? `${l.length - yeniler.length} tanesi zaten alınmış, atlanacak.` : '', ikon: 'takvim' }]);
      if (!s) return;
      const sinir = s === 'gelecek' ? bugun() : s === 'son1' ? String(+bugun().slice(0, 4) - 1) + bugun().slice(4) : '0000';
      const al = yeniler.filter(e => e.tarih >= sinir).map(e => ({ tur: 'program', baslik: e.baslik, tarih: e.tarih, bas: e.bas, bit: e.bit, tumGun: e.tumGun, kurum: '', yer: e.yer, grup: '', hatirlatma: e.hatirlatma, hazirlik: e.hazirlik, icsUid: e.uid }));
      await etkTopluKaydet(al);
      bosalt(sonuc).appendChild(h('div', { class: 'bilgi-kutu iyi' }, ikon('tamam'), h('div', null, `${al.length} etkinlik takvime eklendi. Türlerini (ders/program) ve kurum adlarını etkinlik sayfasından düzenleyebilirsiniz.`)));
    } }, ikon('yukle'), '.ics dosyası seç'), sonuc)));
  const gelecek = [...D.etk.values()].filter(e => !gecmisMi(e) && !e.iptal).sort((a, b) => a.tarih.localeCompare(b.tarih));
  govde.appendChild(kart('Telefon takvimine gönder', h('div', { class: 'form' },
    h('p', { class: 'soluk kucuk' }, 'Önümüzdeki etkinliklerinizi hatırlatmalarıyla birlikte telefonunuzun takvimine bir kerede ekler. Uygulama kapalıyken uyarıları telefonunuz verir.'),
    h('button', { class: 'dugme ana', disabled: !gelecek.length, onclick: () => hatirlatmaPenceresi(gelecek, 'Tüm etkinlikleri telefona ekle') }, ikon('zil'), `Önümüzdeki ${gelecek.length} etkinliği ekle`),
    h('button', { class: 'dugme ikincil', onclick: () => { const l = [...D.etk.values()]; if (!l.length) return; indir(icsUret(l), `Kürsü Defteri - tüm takvim ${bugun()}.ics`); } }, ikon('yedek'), 'Tüm takvimi .ics olarak indir'),
    h('p', { class: 'soluk kucuk' }, 'Not: Aynı dosyayı iki kez eklerseniz telefonda etkinlikler iki kez görünebilir.'))));
  return { baslik: 'Takvim aktarımı', geri: true, govde };
}

/* ================= YARDIM ================= */
export function yardimSayfasi() {
  const soru = (s, ...c) => h('details', { class: 'sss' }, h('summary', null, s), h('div', null, c));
  const govde = h('div', { class: 'sayfa-ic dar' },
    kart('Resimli kullanım kılavuzu', h('div', null,
      h('p', { class: 'soluk' }, 'Bütün ekranların ekran görüntüleriyle anlatıldığı 7 sayfalık kılavuz (PDF, 1 MB).'),
      h('a', { class: 'dugme ana', href: 'kilavuz.pdf', target: '_blank', rel: 'noopener' }, ikon('kitap'), 'Kılavuzu aç'))),
    kart('Uygulamayı telefona kurun', h('div', null,
      h('p', null, h('b', null, 'iPhone: '), 'Safari’de bu sayfayı açın › alttaki Paylaş düğmesi › “Ana Ekrana Ekle”.'),
      h('p', null, h('b', null, 'Android: '), 'Chrome’da bu sayfayı açın › sağ üstteki üç nokta › “Ana ekrana ekle” ya da “Uygulamayı yükle”.'),
      h('p', { class: 'soluk kucuk' }, 'Ana ekrandan açınca tam ekran çalışır, internetsiz de açılır ve verileriniz daha güvende olur.'))),
    kart('Sık sorulanlar', h('div', null,
      soru('Verilerim nerede duruyor? Ücret var mı?', h('p', null, 'Hiçbir ücret yok. Verileriniz yalnız kendi telefonunuzda (ya da bilgisayarınızda) saklanır; hiçbir sunucuya gönderilmez. Bu yüzden ara sıra “Menü › Yedekle” ile yedek alın.')),
      soru('Üniversitedeki derslerimi nasıl eklerim?', h('p', null, 'Menü › Derslerim › “+”. Dersin adını, sınıfını, dönemini ve haftalık saatlerini girin. Bütün dönem takvime işlenir. Her ders saatinden sonra “Ne anlattım?” bölümüne konu ve notunuzu yazın. Gelecek yıl aynı dersi “Yeni döneme kopyala” ile açtığınızda, geçen yıl aynı hafta ne anlattığınız yanında gri olarak görünür.')),
      soru('Bir programdan sonra ne yapmalıyım?', h('p', null, 'Etkinliği açın › “Ne anlattım?” › konu başlıklarını, anlattıklarınızı ve kullandığınız örnekleri yazın. Konuşarak da yazabilirsiniz. Aynı kuruma tekrar gittiğinizde uygulama size daha önce ne anlattığınızı gösterir; aynı konuyu yazarsanız uyarır.')),
      soru('Ses kaydı nasıl yazıya çevrilir?', h('p', null, 'Etkinlik sayfasında “Kayda başla”ya dokunun. Bitince “Yazıya çevir” deyin. Çevirme cihazınızda yapılır, internete ses gitmez. İlk seferde çevirme modeli bir kez indirilir (Wi-Fi önerilir). Uzun kayıtlar telefonda uzun sürebilir; bilgisayarda çok daha hızlıdır.'), h('p', null, '“Canlı yazıya dök” ise konuşurken anında yazar; telefonun kendi ses tanıma hizmetini kullanır ve ses saklanmaz.')),
      soru('Kayıt sırasında telefon kilitlenirse?', h('p', null, 'Kayıt sırasında uygulama ekranı açık tutar. Telefon kilitlenirse ya da başka uygulamaya geçerseniz kayıt durabilir; ama her 3 dakikada bir saklandığı için önceki kısımlar kaybolmaz. Çok uzun programlarda telefonun kendi “Ses Kayıtları” uygulamasıyla kaydedip sonra “Dosya ekle” ile yüklemek de iyi bir yoldur.')),
      soru('Ses kayıtları çok yer kaplar mı?', h('p', null, 'Konuşma kalitesinde 1 saatlik kayıt yaklaşık 11 MB’dir. İsterseniz Ayarlar’dan “yazıya çevrildikten sonra sesi sil” seçeneğini açın; yalnız yazı kalır.')),
      soru('Hatırlatmalar nasıl çalışır?', h('p', null, 'Etkinlik sayfasındaki “Telefona hatırlatma” düğmesi, etkinliği telefonunuzun kendi takvimine (iPhone Takvim ya da Google Takvim) ekler; uyarıyı o verir. Böylece hiçbir ücretli sunucu gerekmez. Dersler için “Diğer › Ders saatlerini telefon takvimine ekle” ile bütün dönemi bir kerede ekleyebilirsiniz.')),
      soru('İş takibi nasıl kullanılır?', h('p', null, 'Alttaki “İşler” sekmesine yazıp Enter’a basmanız yeterli. Tarih vermezseniz “Tarihsiz” listede durur. Önemli olanlara yıldız koyun. Saat verirseniz telefonunuza hatırlatma kurabilirsiniz. Tekrarlayan işler (her hafta, her ay) tamamlandığında bir sonrakini kendiliğinden ekler.')),
      soru('Raporu nasıl alırım?', h('p', null, 'Menü › Raporlar. Bir ders, bir kurum ya da hepsini seçin; hafta, ay, dönem, eğitim yılı ya da özel aralık seçin. “Yazdır / PDF” ile PDF kaydedebilir, “Word” ile düzenlenebilir dosya alabilirsiniz.')),
      soru('Bilgisayarda da kullanabilir miyim?', h('p', null, 'Evet, aynı adresi bilgisayarda açın. Veriler cihazlar arasında kendiliğinden eşitlenmez; telefonda “Yedekle” ile dosya alıp bilgisayarda “Geri yükle” ile açabilirsiniz. Uzun ses kayıtlarını yazıya çevirmek için bu yol çok daha hızlıdır.')))),
    bizeYazinKarti(),
    h('div', { class: 'hakkinda' }, IMZA()));
  return { baslik: 'Nasıl kullanılır?', geri: true, govde };
}
