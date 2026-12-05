// Kürsü Defteri — veri katmanı (cihazdaki IndexedDB). Hiçbir veri sunucuya gitmez.
import { yeniId, sade, bugun, gunEkle, tarihNesne, tarihStr, dakika, simdiSaat, haftaBasi, gunFarki, haftaGunu } from './ortak.js';

const VT_ADI = 'kursu-defteri', VT_SURUM = 1;
export const DEPOLAR = ['etkinlikler', 'dersler', 'isler', 'kayitlar', 'parcalar', 'fotolar', 'ayarlar'];
let vt;

export function ac() {
  return new Promise((coz, red) => {
    const r = indexedDB.open(VT_ADI, VT_SURUM);
    r.onupgradeneeded = () => {
      const d = r.result;
      const yap = (ad, opt, indeksler = []) => { if (!d.objectStoreNames.contains(ad)) { const s = d.createObjectStore(ad, opt); indeksler.forEach(i => s.createIndex(i, i)); } };
      yap('etkinlikler', { keyPath: 'id' }, ['tarih']);
      yap('dersler', { keyPath: 'id' });
      yap('isler', { keyPath: 'id' });
      yap('kayitlar', { keyPath: 'id' }, ['etkinlikId']);
      yap('parcalar', { keyPath: 'id' }, ['kayitId']);
      yap('fotolar', { keyPath: 'id' }, ['etkinlikId']);
      yap('ayarlar', { keyPath: 'anahtar' });
    };
    r.onsuccess = () => { vt = r.result; coz(vt); };
    r.onerror = () => red(r.error);
  });
}
function islem(depo, kip, is) {
  return new Promise((coz, red) => {
    const t = vt.transaction(depo, kip);
    let sonuc;
    t.oncomplete = () => coz(sonuc);
    t.onerror = () => red(t.error);
    t.onabort = () => red(t.error || new Error('İşlem iptal'));
    const r = is(t.objectStore(depo));
    if (r) r.onsuccess = () => { sonuc = r.result; };
  });
}
export const db = {
  hepsi: d => islem(d, 'readonly', s => s.getAll()),
  al: (d, id) => islem(d, 'readonly', s => s.get(id)),
  koy: (d, o) => islem(d, 'readwrite', s => s.put(o)),
  sil: (d, id) => islem(d, 'readwrite', s => s.delete(id)),
  temizle: d => islem(d, 'readwrite', s => s.clear()),
  indeks: (d, ad, deger) => islem(d, 'readonly', s => s.index(ad).getAll(deger)),
  indeksAnahtar: (d, ad, deger) => islem(d, 'readonly', s => s.index(ad).getAllKeys(deger)),
  topluKoy: (d, liste) => islem(d, 'readwrite', s => { liste.forEach(o => s.put(o)); }),
  topluSil: (d, idler) => islem(d, 'readwrite', s => { idler.forEach(i => s.delete(i)); }),
};

/* ---------- Bellekteki kopya ---------- */
export const D = { etk: new Map(), ders: new Map(), is: new Map(), kayit: new Map(), fotoSay: new Map(), ayar: {} };
export const VARSAYILAN_AYAR = {
  ad: '',
  donemler: [{ ad: 'Güz', bas: '09-01', bit: '01-31' }, { ad: 'Bahar', bas: '02-01', bit: '06-30' }, { ad: 'Yaz', bas: '07-01', bit: '08-31' }],
  yilBasi: '09-01',
  hatirlatma: 60,
  notHatirlat: true,
  sesKalite: 'konusma',
  sesSil: false,
  model: 'dengeli',
  tema: 'sistem',
  yazi: 'normal',
  sonYedek: null,
  kurulumIpucuKapali: false,
};
const dinleyiciler = new Set();
export function degisince(f) { dinleyiciler.add(f); return () => dinleyiciler.delete(f); }
export function veriDegisti(neden) { bildir(neden); }
function bildir(neden) { dinleyiciler.forEach(f => { try { f(neden); } catch (e) { console.error(e); } }); }

export async function yukle() {
  await ac();
  const [e, d, i, k, , a] = await Promise.all(['etkinlikler', 'dersler', 'isler', 'kayitlar', 'ayarlar', 'ayarlar'].map(x => db.hepsi(x)));
  D.etk = new Map(e.map(x => [x.id, x]));
  D.ders = new Map(d.map(x => [x.id, x]));
  D.is = new Map(i.map(x => [x.id, x]));
  D.kayit = new Map(k.map(x => [x.id, x]));
  D.ayar = { ...VARSAYILAN_AYAR };
  a.forEach(x => { D.ayar[x.anahtar] = x.deger; });
  // foto sayıları (etkinlik başına)
  await fotoSayilariniYenile();
  // yarım kalmış kayıtları kapat
  for (const kk of D.kayit.values()) if (kk.durum === 'kaydediliyor') { kk.durum = 'hazir'; kk.yarim = true; await db.koy('kayitlar', kk); }
}
export async function fotoSayilariniYenile() {
  D.fotoSay = new Map();
  await new Promise((coz, red) => {
    const t = vt.transaction('fotolar', 'readonly');
    const r = t.objectStore('fotolar').index('etkinlikId').openKeyCursor();
    r.onsuccess = () => { const c = r.result; if (c) { D.fotoSay.set(c.key, (D.fotoSay.get(c.key) || 0) + 1); c.continue(); } };
    t.oncomplete = coz; t.onerror = () => red(t.error);
  });
}

export async function ayarYaz(anahtar, deger) { D.ayar[anahtar] = deger; await db.koy('ayarlar', { anahtar, deger }); bildir('ayar'); }

/* ---------- Etkinlikler ---------- */
export const TURLER = {
  ders: { ad: 'Ders', renk: 'var(--ders)' },
  program: { ad: 'Program', renk: 'var(--program)' },
  toplanti: { ad: 'Toplantı', renk: 'var(--toplanti)' },
  diger: { ad: 'Diğer', renk: 'var(--diger)' },
};
export function bosAnlatim() { return { konular: [], metin: '', ornekler: [], katilimci: '', degerlendirme: '', etiketler: [] }; }
export async function etkKaydet(e, sessiz = false) {
  if (!e.id) { e.id = yeniId(); e.olusturma = Date.now(); }
  e.guncelleme = Date.now();
  if (!e.anlatim) e.anlatim = bosAnlatim();
  D.etk.set(e.id, e);
  await db.koy('etkinlikler', e);
  if (!sessiz) bildir('etk');
  return e;
}
export async function etkTopluKaydet(liste) {
  const z = Date.now();
  liste.forEach(e => { if (!e.id) { e.id = yeniId(); e.olusturma = z; } e.guncelleme = z; if (!e.anlatim) e.anlatim = bosAnlatim(); D.etk.set(e.id, e); });
  await db.topluKoy('etkinlikler', liste);
  bildir('etk');
}
/** Google Takvim'deki karşılığı da silinsin diye kuyruğa al */
export async function googleSilKuyrugu(liste) {
  const ids = liste.filter(e => e && e.googleId).map(e => e.googleId);
  if (ids.length) await ayarYaz('googleSilinecek', [...new Set([...(D.ayar.googleSilinecek || []), ...ids])]);
}
export async function etkSil(id) {
  const ev = D.etk.get(id);
  await googleSilKuyrugu([ev]);
  if (ev && ev.dersId && D.ders.has(ev.dersId) && ev.bas) { // ders oturumu silindi: takvim yeniden üretilince geri gelmesin
    const d = D.ders.get(ev.dersId);
    d.silinenler = [...new Set([...(d.silinenler || []), ev.tarih + '|' + ev.bas])];
    await db.koy('dersler', d);
  }
  // bağlı ses ve fotoğrafları da sil
  for (const k of [...D.kayit.values()].filter(k => k.etkinlikId === id)) await kayitSil(k.id);
  const fotolar = await db.indeksAnahtar('fotolar', 'etkinlikId', id);
  if (fotolar.length) await db.topluSil('fotolar', fotolar);
  D.fotoSay.delete(id);
  for (const is of D.is.values()) if (is.etkinlikId === id) { is.etkinlikId = null; await db.koy('isler', is); }
  D.etk.delete(id);
  await db.sil('etkinlikler', id);
  bildir('etk');
}
export function etkSirala(a, b) { return (a.tarih + (a.tumGun ? '00:00' : a.bas || '99:99')).localeCompare(b.tarih + (b.tumGun ? '00:00' : b.bas || '99:99')); }
export function gunEtkinlikleri(tarih) { return [...D.etk.values()].filter(e => e.tarih === tarih).sort(etkSirala); }
export function aralikEtkinlikleri(bas, bit) { return [...D.etk.values()].filter(e => e.tarih >= bas && e.tarih <= bit).sort(etkSirala); }
export function etkSuresiDk(e) {
  if (e.tumGun || !e.bas || !e.bit) return 0;
  const f = dakika(e.bit) - dakika(e.bas);
  return f > 0 ? f : 0;
}
export function gecmisMi(e) {
  const b = bugun();
  if (e.tarih < b) return true;
  if (e.tarih > b) return false;
  if (e.tumGun) return false;
  return (e.bit || e.bas || '23:59') <= simdiSaat();
}
export function etkKayitlari(id) { return [...D.kayit.values()].filter(k => k.etkinlikId === id).sort((a, b) => a.olusturma - b.olusturma); }
export function anlatimVar(e) {
  const a = e.anlatim || {};
  return !!((a.konular && a.konular.length) || (a.metin && a.metin.trim()) || (a.ornekler && a.ornekler.length) || etkKayitlari(e.id).some(k => k.metin && k.metin.trim()));
}
/** Not beklenen etkinlik: ders/program, geçmiş, iptal değil ve yapıldığı gün takvimde zaten vardı (sonradan toplu eklenen eski oturumlar sayılmaz) */
export function notBekleniyor(e) {
  if (!(e.tur === 'ders' || e.tur === 'program') || e.iptal || !gecmisMi(e) || anlatimVar(e)) return false;
  if (e.olusturma && tarihStr(new Date(e.olusturma)) > e.tarih) return false;
  return true;
}
export function notBekleyenler(gun = 45) {
  const sinir = gunEkle(bugun(), -gun);
  return [...D.etk.values()].filter(e => e.tarih >= sinir && notBekleniyor(e)).sort(etkSirala).reverse();
}
export function kurumlar() {
  const m = new Map();
  for (const e of D.etk.values()) if (e.kurum && e.kurum.trim()) {
    const k = sade(e.kurum);
    const v = m.get(k) || { ad: e.kurum.trim(), sayi: 0, son: '', ilk: '9999', anahtar: k };
    v.sayi++; if (e.tarih > v.son && e.tarih <= bugun()) v.son = e.tarih; if (e.tarih < v.ilk) v.ilk = e.tarih;
    m.set(k, v);
  }
  return [...m.values()].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}
export function benzersiz(alanFn) {
  const m = new Map();
  for (const e of D.etk.values()) { const v = alanFn(e); if (v && String(v).trim()) m.set(sade(v), String(v).trim()); }
  for (const d of D.ders.values()) { const v = alanFn(d); if (v && String(v).trim()) m.set(sade(v), String(v).trim()); }
  return [...m.values()].sort((a, b) => a.localeCompare(b, 'tr'));
}

/** Bir etkinlikten önce aynı yerde / aynı derste / aynı başlıkla yapılanlar */
export function oncekiler(e) {
  const once = x => x.id !== e.id && (x.tarih < e.tarih || (x.tarih === e.tarih && (x.bas || '') < (e.bas || '')));
  const sonuc = { buDers: [], gecmisYillar: [], buKurum: [], ayniBaslik: [] };
  const tum = [...D.etk.values()].filter(once).sort(etkSirala).reverse();
  const kurum = sade(e.kurum), baslik = sade(e.baslik);
  const ders = e.dersId && D.ders.get(e.dersId);
  const dersAd = ders && sade(ders.ad);
  const kullanildi = new Set();
  if (e.dersId) {
    sonuc.buDers = tum.filter(x => x.dersId === e.dersId).slice(0, 3);
    sonuc.buDers.forEach(x => kullanildi.add(x.id));
    // önceki yıllarda aynı adlı derslerde, dönemin aynı haftası civarı
    const hafta = ders ? dersHaftasi(ders, e.tarih) : null;
    for (const d2 of D.ders.values()) {
      if (d2.id === e.dersId || sade(d2.ad) !== dersAd) continue;
      const otur = tum.filter(x => x.dersId === d2.id);
      let sec = otur;
      if (hafta) sec = otur.filter(x => Math.abs((dersHaftasi(d2, x.tarih) || 0) - hafta) <= 0);
      sec.slice(0, 2).forEach(x => { sonuc.gecmisYillar.push(x); kullanildi.add(x.id); });
    }
  }
  // Kurum geçmişi: dersler kendi akışında izlendiği için yalnız ders dışı etkinlikler (program, toplantı…)
  if (kurum && e.tur !== 'ders') sonuc.buKurum = tum.filter(x => !kullanildi.has(x.id) && x.tur !== 'ders' && !x.iptal && sade(x.kurum) === kurum).slice(0, 12);
  sonuc.buKurum.forEach(x => kullanildi.add(x.id));
  if (baslik && !e.dersId) sonuc.ayniBaslik = tum.filter(x => !kullanildi.has(x.id) && !x.dersId && sade(x.baslik) === baslik).slice(0, 6);
  return sonuc;
}

/** Konu / örnek tekrar uyarısı: aynı kurumda daha önce kullanılmış mı? */
export function tekrarUyarisi(e, konu, alan = 'konular') {
  const k = sade(konu); if (!k) return [];
  return [...D.etk.values()].filter(x => x.id !== e.id && (x.anlatim?.[alan] || []).some(y => sade(y) === k))
    .map(x => ({ e: x, ayniYer: !!(e.kurum && sade(x.kurum) === sade(e.kurum)) })).sort((a, b) => b.e.tarih.localeCompare(a.e.tarih));
}

/** Konular ve örnekler bankası */
/* ---------- Dersler / Programlar ve toplantılar ayrımı ---------- */
export const ALANLAR = { tumu: 'Tümü', ders: 'Dersler', program: 'Programlar ve toplantılar' };
export const dersMi = e => e.tur === 'ders';
export const alandaMi = (e, alan) => !alan || alan === 'tumu' || (alan === 'ders' ? dersMi(e) : !dersMi(e));
export function anlatilanlar(alan = 'konular', bolum = 'tumu') {
  const m = new Map();
  for (const e of D.etk.values()) if (alandaMi(e, bolum)) for (const v of (e.anlatim?.[alan] || [])) {
    const k = sade(v); if (!k) continue;
    const o = m.get(k) || { ad: v, kullanim: [] };
    o.kullanim.push(e); m.set(k, o);
  }
  const l = [...m.values()];
  l.forEach(o => o.kullanim.sort((a, b) => b.tarih.localeCompare(a.tarih)));
  return l.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}

/* ---------- Dönemler ---------- */
function mgTarih(yil, mg) { return `${yil}-${mg}`; }
export function egitimYili(tarih) {
  const y = +tarih.slice(0, 4), mg = tarih.slice(5);
  const bas = D.ayar.yilBasi || '09-01';
  return mg >= bas ? y : y - 1; // başlangıç yılı
}
export function egitimYiliAraligi(basYil) {
  const bas = D.ayar.yilBasi || '09-01';
  return { bas: mgTarih(basYil, bas), bit: gunEkle(mgTarih(basYil + 1, bas), -1), ad: `${basYil}-${basYil + 1} Eğitim-Öğretim Yılı` };
}
/** Bir eğitim yılındaki dönemlerin tarih aralıkları */
export function yilinDonemleri(basYil) {
  const yb = D.ayar.yilBasi || '09-01';
  return (D.ayar.donemler || VARSAYILAN_AYAR.donemler).map(d => {
    const by = d.bas >= yb ? basYil : basYil + 1;
    let bitY = d.bit >= yb ? basYil : basYil + 1;
    const bas = mgTarih(by, d.bas);
    let bit = mgTarih(bitY, d.bit);
    if (bit < bas) bit = mgTarih(bitY + 1, d.bit);
    return { ad: `${basYil}-${basYil + 1} ${d.ad}`, kisa: d.ad, bas, bit: gecerliTarih(bit) };
  });
}
function gecerliTarih(s) { // 02-29 gibi geçersizleri ayın son gününe çek
  const [y, a, g] = s.split('-').map(Number);
  const son = new Date(y, a, 0).getDate();
  return `${y}-${String(a).padStart(2, '0')}-${String(Math.min(g, son)).padStart(2, '0')}`;
}
export function donemBul(tarih) {
  const y = egitimYili(tarih);
  return yilinDonemleri(y).find(d => tarih >= d.bas && tarih <= d.bit) || yilinDonemleri(y)[0];
}
export function donemSecenekleri(cevre = 2) {
  const y = egitimYili(bugun());
  const l = [];
  for (let i = y - cevre; i <= y + 1; i++) l.push(...yilinDonemleri(i));
  return l;
}
export function dersHaftasi(ders, tarih) {
  if (!ders || !ders.basTarih || tarih < ders.basTarih) return null;
  return Math.floor(gunFarki(haftaBasi(ders.basTarih), tarih) / 7) + 1;
}

/* ---------- Dersler ---------- */
export async function dersKaydet(d) {
  if (!d.id) { d.id = yeniId(); d.olusturma = Date.now(); }
  d.guncelleme = Date.now();
  D.ders.set(d.id, d);
  await db.koy('dersler', d);
  bildir('ders');
  return d;
}
export async function dersSil(id, oturumlarlaBirlikte) {
  const ot = [...D.etk.values()].filter(e => e.dersId === id);
  for (const e of ot) {
    if (oturumlarlaBirlikte && !anlatimVar(e) && !(D.fotoSay.get(e.id))) await etkSil(e.id);
    else { e.dersId = null; await etkKaydet(e, true); }
  }
  D.ders.delete(id);
  await db.sil('dersler', id);
  bildir('ders');
}
export function dersOturumlari(id) { return [...D.etk.values()].filter(e => e.dersId === id).sort(etkSirala); }
/** Haftalık ders saatlerinden takvim oturumları üretir (notlu/fotoğraflı/elle değiştirilmiş oturumlara dokunmaz) */
export async function dersTakvimeIsle(ders, { bugundenItibaren = true } = {}) {
  const tatil = new Set((ders.tatiller || []).filter(Boolean));
  const baslangic = bugundenItibaren ? (ders.basTarih > bugun() ? ders.basTarih : bugun()) : ders.basTarih;
  const mevcut = dersOturumlari(ders.id);
  const bagliIs = new Set([...D.is.values()].map(i => i.etkinlikId).filter(Boolean));
  const korunan = mevcut.filter(e => e.tarih < baslangic || anlatimVar(e) || D.fotoSay.get(e.id) || e.elleDegisti || e.iptal || e.hazirlik || bagliIs.has(e.id) || etkKayitlari(e.id).length);
  const silinecek = mevcut.filter(e => !korunan.includes(e));
  for (const e of silinecek) { D.etk.delete(e.id); }
  await googleSilKuyrugu(silinecek);
  if (silinecek.length) await db.topluSil('etkinlikler', silinecek.map(e => e.id));
  const anahtar = e => e.tarih + '|' + e.bas;
  const var_ = new Set(korunan.map(anahtar));
  const silinmis = new Set(ders.silinenler || []); // kullanıcının bilerek sildiği oturumlar geri gelmesin
  const yeni = [];
  if (ders.basTarih && ders.bitTarih && ders.saatler?.length) {
    for (let t = baslangic; t <= ders.bitTarih; t = gunEkle(t, 1)) {
      if (tatil.has(t)) continue;
      const g = haftaGunu(t);
      const gunSaatleri = ders.saatler.filter(s => +s.gun === g && s.bas);
      if (!gunSaatleri.length) continue;
      // o gün korunan ama yeni saatlerle birebir eşleşmeyen oturumlar (ör. elle saati değiştirilmiş) bir saatin yerini tutar
      let artan = korunan.filter(k => k.tarih === t && !gunSaatleri.some(s => s.bas === k.bas)).length;
      for (const s of gunSaatleri) {
        if (silinmis.has(t + '|' + s.bas)) continue;
        if (var_.has(t + '|' + s.bas)) continue;
        if (artan > 0) { artan--; continue; }
        const e = { tur: 'ders', dersId: ders.id, seriId: ders.id, baslik: ders.ad, kurum: ders.kurum || '', yer: s.yer || ders.yer || '', grup: ders.grup || '', tarih: t, bas: s.bas, bit: s.bit || '', tumGun: false, hatirlatma: ders.hatirlatma ?? null, hazirlik: '' };
        yeni.push(e);
      }
    }
  }
  await etkTopluKaydet(yeni);
  return { eklenen: yeni.length, silinen: silinecek.length, korunan: korunan.length };
}

/* ---------- Seriler (tekrarlayan etkinlik) ---------- */
export function seriUret(temel, tekrar, bitis) {
  const l = [];
  if (!tekrar || tekrar === 'yok' || !bitis) return [temel];
  const seriId = temel.seriId || yeniId();
  let t = temel.tarih, i = 0;
  while (t <= bitis && i < 400) {
    l.push({ ...temel, id: undefined, seriId, tarih: t, tekrar, tekrarBitis: bitis, anlatim: bosAnlatim() });
    i++;
    t = tekrar === 'hafta' ? gunEkle(temel.tarih, 7 * i) : tekrar === 'iki' ? gunEkle(temel.tarih, 14 * i) : tekrar === 'gun' ? gunEkle(temel.tarih, i) : ayEkleKoru(temel.tarih, i);
  }
  return l;
}
function ayEkleKoru(s, n) { const d = tarihNesne(s); const g = d.getDate(); const y = new Date(d.getFullYear(), d.getMonth() + n, 1, 12); const son = new Date(y.getFullYear(), y.getMonth() + 1, 0).getDate(); y.setDate(Math.min(g, son)); return tarihStr(y); }

/* ---------- İşler ---------- */
export async function isKaydet(i) {
  if (!i.id) { i.id = yeniId(); i.olusturma = Date.now(); }
  i.guncelleme = Date.now();
  D.is.set(i.id, i);
  await db.koy('isler', i);
  bildir('is');
  return i;
}
export async function isSil(id) { D.is.delete(id); await db.sil('isler', id); bildir('is'); }
export async function isTamamla(i, bitti = true) {
  i.bitti = bitti; i.bittiZaman = bitti ? Date.now() : null;
  await isKaydet(i);
  if (bitti && i.tekrar && i.tekrar !== 'yok' && i.tarih && !i.sonrakiUretildi) {
    const n = i.tekrar === 'gun' ? gunEkle(i.tarih, 1) : i.tekrar === 'hafta' ? gunEkle(i.tarih, 7) : ayEkleKoru(i.tarih, 1);
    i.sonrakiUretildi = true; await isKaydet(i);
    return isKaydet({ ...i, id: undefined, tarih: n, bitti: false, bittiZaman: null, sonrakiUretildi: false });
  }
}
export function aktifIsler() { return [...D.is.values()].filter(i => !i.bitti); }

/* ---------- Ses kayıtları ---------- */
export async function kayitKaydet(k, sessiz = false) {
  if (!k.id) { k.id = yeniId(); k.olusturma = Date.now(); }
  D.kayit.set(k.id, k);
  await db.koy('kayitlar', k);
  if (!sessiz) bildir('kayit');
  return k;
}
export async function kayitSil(id) {
  const p = await db.indeksAnahtar('parcalar', 'kayitId', id);
  if (p.length) await db.topluSil('parcalar', p);
  D.kayit.delete(id);
  await db.sil('kayitlar', id);
  bildir('kayit');
}
export async function kayitSesiniSil(k) {
  const p = await db.indeksAnahtar('parcalar', 'kayitId', k.id);
  if (p.length) await db.topluSil('parcalar', p);
  k.sesSilindi = true; k.boyut = 0;
  await kayitKaydet(k);
}
export async function kayitParcalari(id) { return (await db.indeks('parcalar', 'kayitId', id)).sort((a, b) => a.sira - b.sira); }

/* ---------- Fotoğraflar ---------- */
export async function etkFotolari(id) { return (await db.indeks('fotolar', 'etkinlikId', id)).sort((a, b) => a.olusturma - b.olusturma); }
export async function fotoKaydet(f) {
  if (!f.id) { f.id = yeniId(); f.olusturma = Date.now(); D.fotoSay.set(f.etkinlikId, (D.fotoSay.get(f.etkinlikId) || 0) + 1); }
  await db.koy('fotolar', f); bildir('foto'); return f;
}
export async function fotoSil(f) { await db.sil('fotolar', f.id); D.fotoSay.set(f.etkinlikId, Math.max(0, (D.fotoSay.get(f.etkinlikId) || 1) - 1)); bildir('foto'); }

/* ---------- Arama ---------- */
export function ara(sorgu) {
  const q = sade(sorgu); if (q.length < 2) return [];
  const kelimeler = q.split(' ');
  const uyar = metin => { const s = sade(metin); return kelimeler.every(k => s.includes(k)); };
  const sonuc = [];
  for (const e of D.etk.values()) {
    const a = e.anlatim || {};
    const kayitMetin = etkKayitlari(e.id).map(k => (k.ad || '') + ' ' + (k.metin || '')).join(' ');
    const butun = [e.baslik, e.kurum, e.yer, e.grup, e.hazirlik, (a.konular || []).join(' '), a.metin, (a.ornekler || []).join(' '), a.degerlendirme, (a.etiketler || []).join(' '), kayitMetin].join(' • ');
    if (uyar(butun)) sonuc.push({ tur: 'etk', nesne: e, metin: butun, tarih: e.tarih });
  }
  for (const i of D.is.values()) { const m = [i.baslik, i.not, i.liste].join(' • '); if (uyar(m)) sonuc.push({ tur: 'is', nesne: i, metin: m, tarih: i.tarih || '' }); }
  for (const d of D.ders.values()) { const m = [d.ad, d.kod, d.kurum, d.grup, d.donem, d.not].join(' • '); if (uyar(m)) sonuc.push({ tur: 'ders', nesne: d, metin: m, tarih: d.basTarih || '' }); }
  return sonuc.sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
}

/* ---------- Depolama ---------- */
export async function depolama() {
  let kullanim = 0, kota = 0, kalici = false;
  try { const e = await navigator.storage.estimate(); kullanim = e.usage || 0; kota = e.quota || 0; } catch (e) { /* yok */ }
  try { kalici = await navigator.storage.persisted(); } catch (e) { /* yok */ }
  return { kullanim, kota, kalici };
}
export async function kaliciIste() { try { return await navigator.storage.persist(); } catch (e) { return false; } }
