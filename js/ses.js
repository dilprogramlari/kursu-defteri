// Ses kaydı (parça parça, kesilmeye dayanıklı), canlı yazıya dökme ve cihazda Whisper ile deşifre
import { D, db, kayitKaydet, kayitParcalari, kayitSesiniSil } from './veri.js';
import { yeniId, tost } from './ortak.js';
import { m4aBol, m4aBirlestir } from './m4a.js';

const PARCA_SN = (location.hostname === 'localhost' && +localStorage.getItem('kd-parca-sn')) || 180; // denemede kısaltılabilir
const ARA_SN = 10; // her 10 saniyede bir o ana kadarki ses diske yazılır: uygulama kapanırsa en çok 10 sn kaybolur
const UZUN_SN = 40 * 60; // telefonda tek seferde çözülebilecek en uzun dosya
export const telefonMu = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // her 3 dakikada bir ayrı parça: kesinti olursa en çok 3 dk kaybolur

export function kayitDestekli() { return !!(navigator.mediaDevices && window.MediaRecorder); }
// iPhone, iPad ve Mac'te Safari: WebM kaydını "destekliyorum" der ama bu kayıtlar orada sorunlu çalınır.
// Apple cihazlarda her zaman M4A (AAC) seçilir; öteki tarayıcılarda WebM (Opus).
export const appleMi = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|Android/.test(navigator.userAgent));
function mimeSec() {
  const adaylar = appleMi()
    ? ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
    : ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
  return adaylar.find(m => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
}

/* ---------- Kaydedici ---------- */
export const kaydedici = {
  etkin: null, // { kayit, stream, rec, parcaBas, sira, baslangic, toplamOnce, kilit, durakladi }
  dinleyiciler: new Set(),
  bildir() { this.dinleyiciler.forEach(f => f(this.etkin)); },
  async baslat(etkinlikId, ad) {
    if (this.etkin) throw new Error('Zaten bir kayıt sürüyor.');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const kalite = D.ayar.sesKalite === 'yuksek' ? 64000 : 24000;
    const mime = mimeSec();
    const kayit = await kayitKaydet({ etkinlikId, ad: ad || 'Ses kaydı', durum: 'kaydediliyor', sure: 0, boyut: 0, parcaSayisi: 0, mime, metinParcalari: [], cevrilen: 0, metin: '' });
    this.etkin = { kayit, stream, mime, kalite, sira: 0, baslangic: Date.now(), toplamOnce: 0, durakladi: false, bekleyen: Promise.resolve(), parcaBilgi: {} };
    await this._kilitAl();
    stream.getAudioTracks().forEach(t => {
      t.onended = () => this._kesildi();
      // iPhone'da ekran kilitlenince ya da arama gelince mikrofon susturulur; dönünce haber ver
      t.onmute = () => { if (this.etkin) this.etkin.susmaBas = Date.now(); };
      t.onunmute = () => {
        const e = this.etkin; if (!e || !e.susmaBas) return;
        const sn = Math.round((Date.now() - e.susmaBas) / 1000); e.susmaBas = null;
        if (sn >= 3) tost(`Mikrofon ${sn} saniye kapalı kaldı (ekran kilidi ya da arama). Kayıt sürüyor; o aradaki ses alınamadı.`, 'kotu', { ad: 'Tamam', fn: () => {} });
      };
    });
    try { this._yeniParca(); } catch (er) { stream.getTracks().forEach(t => t.stop()); this.etkin = null; kayit.durum = 'hazir'; await kayitKaydet(kayit); throw er; }
    this.etkin.zamanlayici = setInterval(() => this._dongu(), 1000);
    this.bildir();
    return kayit;
  },
  async _kilitAl() {
    const e = this.etkin; if (!e) return;
    try { e.kilit = await navigator.wakeLock?.request('screen'); } catch (er) { /* desteklenmiyor */ }
  },
  /** Telefon görüşmesi, ekran kilidi vb. ile kayıt beklenmedik biçimde durduğunda: kaydedilenleri sakla */
  async _kesildi() {
    const e = this.etkin; if (!e || e.kapaniyor) return;
    try { await this.bitir(); } catch (er) { console.error(er); }
    tost('Kayıt kesildi (telefon görüşmesi ya da ekran kilidi olabilir). Kaydedilen kısım saklandı.', 'kotu');
  },
  _yeniParca(deneme) {
    const e = this.etkin;
    const rec = new MediaRecorder(e.stream, { mimeType: e.mime || undefined, audioBitsPerSecond: e.kalite });
    const parcalar = [];
    const sira = e.sira++;
    const bas = Date.now();
    const sureNe = () => (Date.now() - bas - (rec._duraklamaMs || 0) - (rec.durakladiBas ? Date.now() - rec.durakladiBas : 0)) / 1000;
    const yaz = () => {
      // o ana kadarki parça baştan sona tek dosya olarak yazılır (aynı kaydın üzerine): kapanırsa çalınabilir kalır
      const blob = new Blob(parcalar, { type: rec.mimeType || e.mime || 'audio/webm' });
      const sure = sureNe();
      e.bekleyen = e.bekleyen.then(() => this._parcaYaz(e, sira, blob, sure)).catch(er => { console.error(er); e.yazmaHatasi = er; tost('Ses diske yazılamadı: ' + (er.message || er) + ' (depolama dolu olabilir).', 'kotu'); });
    };
    rec.ondataavailable = ev => {
      if (ev.data && ev.data.size) {
        parcalar.push(ev.data);
        if (deneme && !rec.onaylandi) { rec.onaylandi = true; deneme.ok(); } // yeni parça gerçekten ses alıyor
        if (rec.state !== 'inactive') yaz();
      }
    };
    rec.onstop = () => yaz();
    rec.onerror = () => { if (deneme && !rec.onaylandi) { rec.onaylandi = true; deneme.no(); } else if (e.rec === rec) this._kesildi(); };
    rec.start(ARA_SN * 1000);
    if (deneme) setTimeout(() => { try { if (rec.state === 'recording' && !rec.onaylandi) rec.requestData(); } catch (er) { /* */ } }, 400);
    else { e.rec = rec; e.parcaBas = bas; }
    return { rec, bas, sira };
  },
  /** 3 dakikada bir yeni parçaya geç. Eski kaydedici, yenisi ses almaya başlayana dek sürer;
   *  yenisi açılamazsa (bazı cihazlar ikinci kaydediciyi açamaz) eski kesintisiz devam eder: ses kaybolmaz. */
  _parcaDegistir() {
    const e = this.etkin; if (!e || e.degisiyor || e.tekParca) return;
    e.degisiyor = true;
    const eski = e.rec;
    let yeni = null;
    const bitti = basarili => {
      if (!e.degisiyor) return; e.degisiyor = false; e.denemeRec = null;
      clearTimeout(zaman);
      if (basarili && this.etkin === e && !e.kapaniyor) {
        e.rec = yeni.rec; e.parcaBas = yeni.bas;
        if (e.durakladi) { try { yeni.rec.pause(); yeni.rec.durakladiBas = Date.now(); } catch (er) { /* */ } }
        try { eski.stop(); } catch (er) { /* zaten durmuş */ }
      } else {
        // yenisi açılamadı: onu bırak, eskisiyle tek parça olarak sürdür
        if (yeni) { try { yeni.rec.ondataavailable = null; yeni.rec.onstop = null; if (yeni.rec.state !== 'inactive') yeni.rec.stop(); } catch (er) { /* */ } db.sil('parcalar', e.kayit.id + '-' + String(yeni.sira).padStart(4, '0')).catch(() => {}); e.sira = yeni.sira; }
        e.tekParca = true;
        console.warn('Yeni parça açılamadı; kayıt tek parça olarak sürüyor.');
      }
    };
    const zaman = setTimeout(() => bitti(false), 8000);
    try { yeni = this._yeniParca({ ok: () => bitti(true), no: () => bitti(false) }); e.denemeRec = yeni.rec; } catch (er) { bitti(false); }
  },
  async _parcaYaz(e, sira, blob, sure) {
    if (!blob.size) return;
    const kayit = e.kayit;
    await db.koy('parcalar', { id: kayit.id + '-' + String(sira).padStart(4, '0'), kayitId: kayit.id, sira, blob, sure, tip: blob.type });
    e.parcaBilgi[sira] = { boyut: blob.size, sure };
    const b = Object.values(e.parcaBilgi);
    kayit.parcaSayisi = Math.max(kayit.parcaSayisi || 0, sira + 1);
    kayit.boyut = b.reduce((t, x) => t + x.boyut, 0);
    kayit.sure = b.reduce((t, x) => t + x.sure, 0);
    await kayitKaydet(kayit, true);
  },
  _dongu() {
    const e = this.etkin; if (!e) return;
    if (!e.durakladi && !e.degisiyor && !e.tekParca && (Date.now() - e.parcaBas) / 1000 >= PARCA_SN) this._parcaDegistir();
    if (e.rec && e.rec.state === 'inactive' && !e.kapaniyor) { this._kesildi(); return; }
    this.bildir();
  },
  gecenSure() { const e = this.etkin; if (!e) return 0; return e.toplamOnce + (e.durakladi ? 0 : (Date.now() - (e.devamBas || e.baslangic)) / 1000); },
  duraklat() {
    const e = this.etkin; if (!e || e.durakladi) return;
    e.rec.pause(); e.rec.durakladiBas = Date.now(); e.durakladi = true; e.duraklamaBas = Date.now();
    e.toplamOnce += (Date.now() - (e.devamBas || e.baslangic)) / 1000; this.bildir();
  },
  devam() {
    const e = this.etkin; if (!e || !e.durakladi) return;
    const fark = Date.now() - e.duraklamaBas;
    e.rec._duraklamaMs = (e.rec._duraklamaMs || 0) + fark; e.rec.durakladiBas = null; e.parcaBas += fark;
    e.rec.resume(); e.durakladi = false; e.devamBas = Date.now(); this.bildir();
  },
  async bitir() {
    const e = this.etkin; if (!e || e.kapaniyor) return null;
    e.kapaniyor = true;
    clearInterval(e.zamanlayici);
    try {
      await new Promise(coz => {
        const rec = e.rec;
        if (!rec || rec.state === 'inactive') { setTimeout(coz, 300); return; }
        rec.addEventListener('stop', () => setTimeout(coz, 0), { once: true });
        setTimeout(coz, 5000); // stop olayı hiç gelmezse takılma
        try { if (e.durakladi) rec.resume(); rec.stop(); } catch (er) { coz(); }
        // parça değişimi tam o anda sürüyorsa yeni kaydediciyi de kapat (sesi kendi parçasına yazılır)
        const y = e.denemeRec; if (y && y !== rec && y.state !== 'inactive') { try { y.stop(); } catch (er) { /* */ } }
      });
      await e.bekleyen;
    } finally {
      e.stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
      try { await e.kilit?.release(); } catch (er) { /* */ }
      e.kayit.durum = 'hazir';
      try { await kayitKaydet(e.kayit); } catch (er) { console.error(er); }
      this.etkin = null; this.bildir();
    }
    return e.kayit;
  },
};
// Ekran kilidi izni sayfa gizlenince düşer; kayıt sürerken geri dönüldüğünde yeniden al
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && kaydedici.etkin && !kaydedici.etkin.kapaniyor) kaydedici._kilitAl(); });
window.addEventListener('beforeunload', ev => { if (kaydedici.etkin) { ev.preventDefault(); ev.returnValue = ''; } });

/** Dışarıdan ses dosyası ekleme (ör. Sesli Notlar). Uzun M4A kayıtlar 3 dakikalık parçalara bölünür:
 *  böylece telefonda dinlemek ve yazıya çevirmek, kayıt ne kadar uzun olursa olsun aynı az bellekle yapılır. */
export async function sesDosyasiEkle(etkinlikId, dosya) {
  const sure = await new Promise(coz => {
    const a = new Audio(); a.preload = 'metadata';
    a.onloadedmetadata = () => coz(isFinite(a.duration) ? a.duration : 0); a.onerror = () => coz(0);
    a.src = URL.createObjectURL(dosya);
  });
  let bolunmus = null;
  if (/\.(m4a|mp4|m4v|mov)$/i.test(dosya.name) || /mp4|m4a|quicktime/i.test(dosya.type)) {
    try { const l = m4aBol(await dosya.arrayBuffer(), PARCA_SN); if (l && l.length > 1) bolunmus = l; } catch (e) { console.error(e); }
  }
  const adi = dosya.name.replace(/\.[^.]+$/, '');
  if (bolunmus) {
    const toplam = bolunmus.reduce((t, x) => t + x.sure, 0), boyut = bolunmus.reduce((t, x) => t + x.blob.size, 0);
    const kayit = await kayitKaydet({ etkinlikId, ad: adi, durum: 'hazir', sure: toplam, boyut, parcaSayisi: bolunmus.length, mime: 'audio/mp4', metinParcalari: [], cevrilen: 0, metin: '', disaridan: true });
    for (let i = 0; i < bolunmus.length; i++) await db.koy('parcalar', { id: kayit.id + '-' + String(i).padStart(4, '0'), kayitId: kayit.id, sira: i, blob: bolunmus[i].blob, sure: bolunmus[i].sure, tip: 'audio/mp4' });
    return kayit;
  }
  const kayit = await kayitKaydet({ etkinlikId, ad: adi, durum: 'hazir', sure, boyut: dosya.size, parcaSayisi: 1, mime: dosya.type, metinParcalari: [], cevrilen: 0, metin: '', disaridan: true });
  await db.koy('parcalar', { id: kayit.id + '-0000', kayitId: kayit.id, sira: 0, blob: dosya, sure, tip: dosya.type });
  if (sure > UZUN_SN && telefonMu()) tost('Bu kayıt uzun ve bu biçimde parçalara bölünemedi. Telefonda yazıya çevirmek zor olabilir; mümkünse bilgisayarda çevirin.');
  return kayit;
}

/* ---------- Canlı yazıya dökme (telefonun ses tanıma hizmeti) ---------- */
export function canliDestekli() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
/** metne ekle(geçici, kesin) çağırır; durdur() döner */
export function canliBaslat({ kesin, gecici, hata, bitti }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const r = new SR();
  r.lang = 'tr-TR'; r.continuous = true; r.interimResults = true;
  let calisiyor = true, hataSay = 0;
  r.onresult = ev => {
    hataSay = 0;
    let g = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const s = ev.results[i];
      if (s.isFinal) kesin(s[0].transcript.trim()); else g += s[0].transcript;
    }
    gecici && gecici(g);
  };
  r.onerror = ev => {
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { calisiyor = false; hata && hata('Mikrofon ya da ses tanıma izni verilmedi.'); }
    else if (ev.error === 'network') { calisiyor = false; hata && hata('Canlı yazıya dökme için internet gerekir. Bağlantı yok; isterseniz ses kaydı alın.'); }
    else if (ev.error === 'audio-capture') { calisiyor = false; hata && hata('Mikrofon kullanılamıyor (başka bir uygulama kullanıyor olabilir).'); }
    else if (ev.error !== 'no-speech') hataSay++;
  };
  r.onend = () => {
    if (!calisiyor) { bitti && bitti(); return; }
    if (hataSay >= 5) { calisiyor = false; hata && hata('Ses tanıma durdu. Tekrar başlatabilirsiniz.'); bitti && bitti(); return; }
    setTimeout(() => { if (!calisiyor) return; try { r.start(); } catch (e) { calisiyor = false; bitti && bitti(); } }, Math.min(3000, 250 * (hataSay + 1)));
  };
  try { r.start(); } catch (e) { hata && hata('Ses tanıma başlatılamadı.'); }
  return () => { calisiyor = false; try { r.stop(); } catch (e) { /* */ } };
}

/* ---------- Cihazda Whisper ile deşifre ---------- */
export const MODELLER = {
  hizli: { ad: 'Hızlı', aciklama: 'Bir kez ~80–150 MB indirilir. Türkçe doğruluğu orta; kısa notlar için.', kimlik: 'onnx-community/whisper-base' },
  dengeli: { ad: 'Dengeli', aciklama: 'Önerilen. Bir kez ~250–400 MB indirilir. Türkçe doğruluğu iyi.', kimlik: 'onnx-community/whisper-small' },
  dogru: { ad: 'En doğru (bilgisayar)', aciklama: 'Güçlü bilgisayarlar için, bir kez ~750 MB indirilir. En iyi Türkçe.', kimlik: 'onnx-community/whisper-large-v3-turbo', yalnizGpu: true },
};
export async function gpuVar() { try { return !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; } }

// Yazıya çevirme bu cihazda zorlanırsa adım adım hafifler (cihaza özgü, yedeğe girmez):
// 0: seçili model, ekran kartı varsa onunla · 1: seçili model, işlemciyle · 2: “Hızlı” model, işlemciyle
const BASAMAK = 'kd-desifre-basamak', SURUYOR = 'kd-desifre-suruyor';
const basamak = () => Math.min(2, +localStorage.getItem(BASAMAK) || 0);
function hafiflet(en) { const b = Math.min(2, Math.max(basamak() + 1, en || 0)); localStorage.setItem(BASAMAK, String(b)); return b; }
// Uygulama normal kapanırsa (çıkış, sayfa değişimi) bunu not et: açılışta “çöktü” sanılmasın
window.addEventListener('pagehide', () => { const v = localStorage.getItem(SURUYOR); if (v) { try { const o = JSON.parse(v); o.normal = true; localStorage.setItem(SURUYOR, JSON.stringify(o)); } catch (e) { /* */ } } });

export const desifreBasamagi = () => basamak();
export function desifreBasamagiSifirla() { localStorage.removeItem(BASAMAK); }
export const desifre = {
  isci: null, hazirModel: null, sira: [], calisan: null, durum: { metin: '', oran: 0 },
  dinleyiciler: new Set(),
  bildir() { this.dinleyiciler.forEach(f => f(this.durum, this.calisan)); },
  sirada(id) { return this.calisan === id || this.sira.includes(id); },
  ekle(kayitId) { if (this.sirada(kayitId)) return; this.sira.push(kayitId); this.bildir(); this._isle(); },
  iptal(kayitId) { this.sira = this.sira.filter(x => x !== kayitId); if (this.calisan === kayitId) this._iptal = true; this.bildir(); },
  /** Açılışta çağrılır: yazıya çevirme yarıda kaldıysa kaldığı yerden sürdür; cihaz çöktüyse daha hafif ayarla */
  kurtar() {
    let o = null; try { o = JSON.parse(localStorage.getItem(SURUYOR) || 'null'); } catch (e) { /* */ }
    localStorage.removeItem(SURUYOR);
    if (!o || !D.kayit.has(o.id) || D.kayit.get(o.id).cevrildi) return;
    // en hafif ayarda da çöktüyse yeniden deneme: sonsuz döngüye girmesin, kullanıcıya yolu göster
    if (!o.normal && o.basamak >= 2) {
      const k = D.kayit.get(o.id);
      k.hata = 'Bu telefonun belleği bu kaydı yazıya çevirmeye yetmedi (en hafif ayarda da). Kaydı bilgisayarda çevirebilirsiniz: menüden “Sesi paylaş / indir” ile dosyayı bilgisayara gönderin.';
      kayitKaydet(k);
      setTimeout(() => tost(k.hata, 'kotu', { ad: 'Tamam', fn: () => {} }), 1500);
      return;
    }
    if (!o.normal) hafiflet(o.basamak + 1);
    setTimeout(() => {
      tost(o.normal ? 'Yarıda kalan yazıya çevirme kaldığı yerden sürüyor.' : 'Yazıya çevirme bu cihazı zorladı ve yarıda kaldı. Daha hafif ayarla kaldığı yerden sürüyor.', o.normal ? '' : 'kotu', { ad: 'Tamam', fn: () => {} });
      this.ekle(o.id);
    }, 1500);
  },
  async _kilit() { try { this._ekranKilidi = await navigator.wakeLock?.request('screen'); } catch (e) { /* desteklenmiyor */ } },
  async _isciHazirla() {
    const b = basamak();
    let anahtar = b >= 2 ? 'hizli' : (D.ayar.model || 'dengeli');
    const gpu = b >= 1 ? false : await gpuVar();
    if (MODELLER[anahtar].yalnizGpu && !gpu) anahtar = 'dengeli';
    const cihaz = gpu ? 'webgpu' : 'wasm';
    let f16 = false;
    try { f16 = gpu && (await navigator.gpu.requestAdapter()).features.has('shader-f16'); } catch (e) { /* */ }
    const kimlik = MODELLER[anahtar].kimlik + '|' + cihaz;
    if (this.isci && this.hazirModel === kimlik) return;
    if (this.isci) this.isci.terminate();
    this.isci = new Worker(new URL('./desifre-isci.js', import.meta.url), { type: 'module' });
    this.hazirModel = null;
    this.durum = { metin: 'Yazıya çevirme modeli hazırlanıyor…', oran: 0 }; this.bildir();
    try {
      await this._iste({ tip: 'yukle', model: MODELLER[anahtar].kimlik, anahtar, cihaz, f16 }, m => {
        if (m.tip === 'indirme') { this.durum = { metin: `Yazıya çevirme modeli indiriliyor (yalnız ilk sefer)… %${Math.round(m.oran)}`, oran: m.oran / 100 }; this.bildir(); }
      });
    } catch (e) {
      // ekran kartıyla açılamadıysa işlemciyle dene
      if (cihaz === 'webgpu') { hafiflet(1); this.hazirModel = null; return this._isciHazirla(); }
      throw e;
    }
    this.hazirModel = kimlik;
  },
  _iste(mesaj, ilerleme, aktar) {
    return new Promise((coz, red) => {
      const no = yeniId();
      let f = ev => {
        const m = ev.data; if (m.no !== no) return;
        if (m.tip === 'hata') { this.isci.removeEventListener('message', f); red(new Error(m.mesaj)); }
        else if (m.tip === 'tamam') { this.isci.removeEventListener('message', f); coz(m); }
        else ilerleme && ilerleme(m);
      };
      const isci = this.isci;
      const cokme = ev => { isci.removeEventListener('message', f); isci.removeEventListener('error', cokme); isci.removeEventListener('messageerror', cokme); if (this.isci === isci) { isci.terminate(); this.isci = null; this.hazirModel = null; } const h = new Error('Yazıya çevirme bu cihazın belleğini aştı ya da durdu. Ayarlar’dan “Hızlı” modeli seçmeyi ya da bilgisayarda çevirmeyi deneyin.'); h.bellek = true; red(h); ev?.preventDefault?.(); };
      const f0 = f;
      f = ev => { const m = ev.data; if (m && m.no === no && (m.tip === 'hata' || m.tip === 'tamam')) { isci.removeEventListener('error', cokme); isci.removeEventListener('messageerror', cokme); } f0(ev); };
      isci.addEventListener('message', f);
      isci.addEventListener('error', cokme);
      isci.addEventListener('messageerror', cokme);
      isci.postMessage({ ...mesaj, no }, aktar || []);
    });
  },
  async _isle() {
    if (this.calisan || !this.sira.length) return;
    const id = this.sira.shift();
    const kayit = D.kayit.get(id);
    if (!kayit) return this._isle();
    this.calisan = id; this._iptal = false; this.bildir();
    localStorage.setItem(SURUYOR, JSON.stringify({ id, basamak: basamak(), zaman: Date.now() }));
    await this._kilit();
    try {
      await this._isciHazirla();
      const parcalar = await kayitParcalari(id);
      const toplam = parcalar.length;
      kayit.metinParcalari = kayit.metinParcalari || [];
      for (const p of parcalar) {
        if (this._iptal) break;
        if (p.sira < (kayit.cevrilen || 0) && kayit.metinParcalari[p.sira] != null) continue;
        this.durum = { metin: `Yazıya çevriliyor: parça ${p.sira + 1}/${toplam}` + (telefonMu() ? ' · uygulamada kalın, ekranı kilitlemeyin' : ''), oran: p.sira / toplam }; this.bildir();
        // uzun bir M4A parça (Sesli Notlar ya da tek parça kalmış kayıt) sesi çözülmeden 3 dakikalık dilimlere bölünür:
        // telefonun belleğinde aynı anda en çok 3 dakikalık ses bulunur
        let altlar = [p.blob];
        if ((p.sure || 0) > PARCA_SN * 1.5 && /mp4|m4a|aac/i.test(p.tip || p.blob.type)) {
          try { const l = m4aBol(await p.blob.arrayBuffer(), PARCA_SN); if (l && l.length > 1) altlar = l.map(x => x.blob); } catch (er) { console.error(er); }
        }
        if (altlar.length === 1 && telefonMu() && (p.sure || 0) > UZUN_SN) throw new Error('Bu ses dosyası telefonda çevrilemeyecek kadar uzun (40 dakikadan fazla) ve bu biçimde bölünemedi. Dosyayı bilgisayara taşıyıp orada çevirin.');
        let parcaMetin = '';
        for (let ai = 0; ai < altlar.length && !this._iptal; ai++) {
          const ses = await sesiCoz(altlar[ai]);
          altlar[ai] = null;
          const parcaUzun = ses.length;
          // uzun dosyalarda belleği korumak için 5 dakikalık dilimler
          const DILIM = 16000 * 300;
          for (let bas = 0; bas < parcaUzun; bas += DILIM) {
            if (this._iptal) break;
            const dilim = ses.slice(bas, Math.min(parcaUzun, bas + DILIM));
            const sonuc = await this._iste({ tip: 'cevir', ses: dilim }, m => {
              if (m.tip === 'ilerleme') { this.durum = { metin: `Yazıya çevriliyor: parça ${p.sira + 1}/${toplam}` + (altlar.length > 1 ? ` (${ai + 1}/${altlar.length})` : '') + (telefonMu() ? ' · uygulamada kalın, ekranı kilitlemeyin' : ''), oran: (p.sira + (ai + (bas + m.oran * dilim.length) / parcaUzun) / altlar.length) / toplam }; this.bildir(); }
            }, [dilim.buffer]);
            if (sonuc.atlandi) { kayit.atlanan = (kayit.atlanan || 0) + 1; console.warn('Kesit atlandı:', sonuc.atlandi); }
            parcaMetin += (parcaMetin ? ' ' : '') + temizle(sonuc.metin);
          }
        }
        if (this._iptal || !D.kayit.has(id)) break;
        kayit.metinParcalari[p.sira] = parcaMetin;
        kayit.cevrilen = p.sira + 1;
        // elle düzeltilmiş yazının üzerine yazma; yeni kısmı sonuna ekle
        kayit.metin = kayit.elleDuzeltildi ? [kayit.metin, parcaMetin].filter(Boolean).join('\n\n') : kayit.metinParcalari.filter(Boolean).join('\n\n');
        await kayitKaydet(kayit);
      }
      if (!this._iptal && D.kayit.has(id) && kayit.cevrilen >= toplam) {
        kayit.cevrildi = true; kayit.cevirmeZaman = Date.now();
        await kayitKaydet(kayit);
        if (D.ayar.sesSil) await kayitSesiniSil(kayit);
        tost('Ses kaydı yazıya çevrildi.' + (kayit.atlanan ? ` (${kayit.atlanan} kısa kesit anlaşılamadı ve atlandı.)` : ''), 'iyi');
        bildirimGonder('Yazıya çevirme bitti', kayit.ad || 'Ses kaydı');
      }
    } catch (e) {
      console.error(e);
      // telefonda büyük model belleğe sığmadıysa bir kez “Hızlı” modelle yeniden dene
      if (e.bellek && basamak() < 2) {
        hafiflet();
        tost('Bu cihazın belleği yetmedi; daha hafif ayarla yeniden deneniyor.', 'kotu');
        localStorage.removeItem(SURUYOR);
        this.calisan = null; this.sira.unshift(id); this.bildir(); return this._isle();
      }
      kayit.hata = String(e.message || e); if (D.kayit.has(id)) await kayitKaydet(kayit);
      tost('Yazıya çevrilemedi: ' + kayit.hata, 'kotu');
    }
    localStorage.removeItem(SURUYOR);
    this.calisan = null; this.durum = { metin: '', oran: 0 }; this.bildir();
    if (!this.sira.length) { try { await this._ekranKilidi?.release(); } catch (e) { /* */ } this._ekranKilidi = null; }
    this._isle();
  },
};
// yazıya çevirme sürerken uygulamaya dönülünce ekranı yine açık tut
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && desifre.calisan) desifre._kilit(); });
// Whisper sessiz yerlerde eğitim verisindeki altyazı cümlelerini uydurabilir: bunlar atılır
const UYDURMA = [/[^.!?]*betimlemesi[^.!?]*yaptırılmıştır[.!?]?/gi, /[^.!?]*altyaz[ıi][^.!?]*(hazırla|yapıl|M\.K)[^.!?]*[.!?]?/gi, /\s*[İi]zlediğiniz için teşekkür(ler|ederim| ederim)[.!?]?\s*$/i, /\s*Abone olmayı unutmayın[.!?]?\s*$/i, /\[[^\]]*\]|\([^)]*(müzik|alkış|music|applause)[^)]*\)/gi];
function temizle(s) {
  let t = String(s || ''); UYDURMA.forEach(d => { t = t.replace(d, ' '); });
  t = t.replace(/\s+/g, ' ').trim();
  // bir–üç kelimelik öbek art arda 4 kez ya da daha çok yinelenmişse (motorun takılması) bir kez bırak
  return (t + ' ').replace(/((?:\S+\s+){1,3}?)\1{3,}/g, '$1').trim();
}
async function sesiCoz(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ses = null, sonHata = null;
  // önce 16 kHz (Whisper'ın istediği), olmazsa cihazın kendi hızıyla çöz
  for (const oran of [16000, 0]) {
    let ctx = null;
    try {
      ctx = oran ? new Ctx({ sampleRate: oran }) : new Ctx();
      const tampon = await blob.arrayBuffer(); // her denemede taze kopya (çözücü tamponu tüketir)
      ses = await new Promise((coz, red) => { const p = ctx.decodeAudioData(tampon, coz, red); if (p && p.then) p.then(coz, red); });
    } catch (e) { sonHata = e; }
    try { ctx && ctx.close && ctx.close(); } catch (e) { /* */ }
    if (ses) break;
  }
  if (!ses) throw new Error('Ses dosyası bu cihazda açılamadı (' + (blob.type || 'bilinmeyen biçim') + (sonHata && sonHata.name ? ', ' + sonHata.name : '') + '). “Sesi paylaş / indir” ile dosyayı alıp bilgisayarda deneyin.');
  let veri;
  if (ses.numberOfChannels > 1) { const a = ses.getChannelData(0), b = ses.getChannelData(1); veri = new Float32Array(a.length); for (let i = 0; i < a.length; i++) veri[i] = (a[i] + b[i]) / 2; }
  else veri = ses.getChannelData(0).slice();
  if (ses.sampleRate !== 16000) veri = yenidenOrnekle(veri, ses.sampleRate, 16000);
  return veri;
}
function yenidenOrnekle(v, kaynak, hedef) {
  const oran = kaynak / hedef, n = Math.floor(v.length / oran), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i * oran, a = Math.floor(x), f = x - a; o[i] = v[a] * (1 - f) + (v[a + 1] || 0) * f; }
  return o;
}
export async function bildirimGonder(baslik, govde) {
  try {
    if (document.visibilityState === 'visible') return;
    if (Notification.permission !== 'granted') return;
    const r = await navigator.serviceWorker?.getRegistration();
    if (r) r.showNotification(baslik, { body: govde, icon: 'ikon-192.png', badge: 'ikon-192.png' });
    else new Notification(baslik, { body: govde });
  } catch (e) { /* */ }
}


/* ---------- Paylaşım için tek dosya ---------- */
// WhatsApp ve benzerleri WebM'i, parça parça dosyaları ve "codecs=" ekli türleri kabul etmez.
// Tek parça M4A/MP3/WAV olduğu gibi verilir; değilse ses cihazda birleştirilip WAV yapılır (16 kHz, tek kanal: konuşma için yeterli).
const sadeTur = t => String(t || '').split(';')[0].trim().toLowerCase();
const UZANTI = { 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav' };
export async function paylasimDosyasi(kayitId, ilerleme) {
  const parcalar = (await kayitParcalari(kayitId)).filter(p => p.blob && p.blob.size);
  if (!parcalar.length) throw new Error('Bu kayıtta ses yok.');
  if (parcalar.length === 1) {
    const tur = sadeTur(parcalar[0].tip || parcalar[0].blob.type);
    if (UZANTI[tur]) return { blob: new Blob([parcalar[0].blob], { type: tur === 'audio/x-m4a' || tur === 'audio/m4a' ? 'audio/mp4' : tur }), uzanti: UZANTI[tur] };
  }
  // M4A parçalar (iPhone kayıtları, bölünmüş Sesli Notlar) sesi çözmeden tek M4A'da birleşir: küçük ve hızlı
  if (parcalar.every(p => /mp4|m4a|aac/i.test(p.tip || p.blob.type))) {
    try {
      const tamponlar = []; for (const p of parcalar) tamponlar.push(await p.blob.arrayBuffer());
      const m = m4aBirlestir(tamponlar); if (m) { ilerleme && ilerleme(1); return { blob: m.blob, uzanti: 'm4a' }; }
    } catch (e) { console.error(e); }
  }
  const ORAN = 16000;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const diziler = []; let toplam = 0;
  for (let i = 0; i < parcalar.length; i++) {
    ilerleme && ilerleme(i / parcalar.length);
    let ctx; try { ctx = new Ctx({ sampleRate: ORAN }); } catch (e) { ctx = new Ctx(); }
    const ab = await parcalar[i].blob.arrayBuffer();
    const b = await new Promise((coz, red) => { const pr = ctx.decodeAudioData(ab, coz, red); if (pr && pr.then) pr.then(coz, red); });
    try { ctx.close && ctx.close(); } catch (e) { /* */ }
    let v = b.getChannelData(0);
    if (b.numberOfChannels > 1) { const a2 = b.getChannelData(1), m = new Float32Array(v.length); for (let j = 0; j < v.length; j++) m[j] = (v[j] + a2[j]) / 2; v = m; }
    if (b.sampleRate !== ORAN) v = yenidenOrnekle(v, b.sampleRate, ORAN);
    // hemen 16 bit tamsayıya çevir: bellek yarıya iner
    const t = new Int16Array(v.length);
    for (let j = 0; j < v.length; j++) { const x = Math.max(-1, Math.min(1, v[j])); t[j] = x < 0 ? x * 0x8000 : x * 0x7fff; }
    diziler.push(t); toplam += t.length;
  }
  ilerleme && ilerleme(1);
  const baslik = new DataView(new ArrayBuffer(44));
  const yaz = (o, s2) => { for (let i = 0; i < s2.length; i++) baslik.setUint8(o + i, s2.charCodeAt(i)); };
  yaz(0, 'RIFF'); baslik.setUint32(4, 36 + toplam * 2, true); yaz(8, 'WAVE'); yaz(12, 'fmt ');
  baslik.setUint32(16, 16, true); baslik.setUint16(20, 1, true); baslik.setUint16(22, 1, true);
  baslik.setUint32(24, ORAN, true); baslik.setUint32(28, ORAN * 2, true); baslik.setUint16(32, 2, true); baslik.setUint16(34, 16, true);
  yaz(36, 'data'); baslik.setUint32(40, toplam * 2, true);
  return { blob: new Blob([baslik.buffer, ...diziler], { type: 'audio/wav' }), uzanti: 'wav' };
}
