// Google Takvim ile iki yönlü eşitleme — sunucusuz, ücretsiz.
// Giriş: OAuth "token" akışı (sayfa Google'a gider, izinle geri döner). Erişim anahtarı ~1 saat geçerlidir ve
// yalnız bu cihazda tutulur. Notlar, ses kayıtları ve fotoğraflar Google'a gönderilmez; yalnız takvim bilgisi (başlık, saat, yer).
import { GOOGLE_ISTEMCI_KIMLIGI } from './google-ayar.js';
import { D, db, ayarYaz, veriDegisti, anlatimVar, etkKayitlari, bosAnlatim } from './veri.js';
import { yeniId, bugun, gunEkle, tarihStr, tost, sade } from './ortak.js';
import { aciklama, bitisi } from './ics.js';
import { kaydedici } from './ses.js';

const ANAHTAR = 'kursu-defteri-google';
const KAPSAM = 'https://www.googleapis.com/auth/calendar.events email';
const GERI_GUN = 30, ILERI_GUN = 400;
// Yalnız yerel denemede sahte sunucu adresi kullanılabilir
const yerelMi = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = (yerelMi && localStorage.getItem('kd-google-api')) || 'https://www.googleapis.com/calendar/v3';
const GIRIS = (yerelMi && localStorage.getItem('kd-google-giris')) || 'https://accounts.google.com/o/oauth2/v2/auth';
const DURUM = 'kd-google-durum';

export let ayriPencere = false;
const anaEkrandaMi = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const googleHazir = () => !!GOOGLE_ISTEMCI_KIMLIGI;
function oturum() { try { return JSON.parse(localStorage.getItem(ANAHTAR) || 'null'); } catch (e) { return null; } }
export function anahtarGecerli() { const o = oturum(); return !!(o && o.token && o.bitis - 60000 > Date.now()); }
export const googleBagli = () => !!D.ayar.googleBagli;
// Kayıtlı dönüş adresi her zaman klasör adresidir (…/kursu-defteri/); index.html ile açılsa da aynı kalır
const donusAdresi = () => location.origin + location.pathname.replace(/index\.html$/, '');
// iPhone'da ana ekrandan açılan uygulama Google sayfasını ayrı bir pencerede açar; dönüşte oturum belleği
// (sessionStorage) boş gelebilir. Bu yüzden giriş bilgisi kısa süreliğine kalıcı belleğe de yazılır.
function durumYaz(v) { const m = JSON.stringify({ ...v, zaman: Date.now() }); sessionStorage.setItem(DURUM, m); localStorage.setItem(DURUM, m); }
function durumAl() {
  let v = null;
  for (const depo of [sessionStorage, localStorage]) { try { v = v || JSON.parse(depo.getItem(DURUM) || 'null'); } catch (e) { /* */ } depo.removeItem(DURUM); }
  return v && Date.now() - (v.zaman || 0) < 30 * 60000 ? v : null;
}

/** Google'ın izin sayfasına gider. sessiz: daha önce izin verildiyse soru sormadan yeni anahtar alır */
export function googleGiris({ sessiz = false } = {}) {
  if (!googleHazir()) { tost('Google bağlantısı henüz kurulmadı.', 'kotu'); return; }
  // Google sayfasına gitmek uygulamadan çıkmak demektir: ses kaydı sürerken yapılmaz
  if (kaydedici.etkin) { tost('Ses kaydı sürüyor. Google ile eşitlemeyi kayıt bitince yapın.', 'kotu'); return; }
  const durum = yeniId();
  durumYaz({ durum, geri: location.hash || '#/bugun', sessiz, anaEkran: anaEkrandaMi() });
  const u = new URL(GIRIS);
  const p = { client_id: GOOGLE_ISTEMCI_KIMLIGI, redirect_uri: donusAdresi(), response_type: 'token', scope: KAPSAM, include_granted_scopes: 'true', state: durum };
  if (sessiz) { p.prompt = 'none'; if (D.ayar.googleEposta) p.login_hint = D.ayar.googleEposta; }
  Object.entries(p).forEach(([k, v]) => u.searchParams.set(k, v));
  location.href = u.toString();
}

/** Açılışta çağrılır: Google'dan dönüldüyse anahtarı alır, adresi temizler. true → eşitleme başlatılmalı */
export async function googleDonusu() {
  const h = location.hash.slice(1);
  if (!/(^|&)(access_token|error)=/.test(h)) return false;
  const q = new URLSearchParams(h);
  const bek = durumAl();
  history.replaceState(null, '', location.pathname + location.search + ((bek && bek.geri) || '#/bugun'));
  if (!bek || q.get('state') !== bek.durum) {
    tost(anaEkrandaMi() ? 'Google girişi doğrulanamadı. Lütfen tekrar deneyin.' : 'Google girişi doğrulanamadı. Uygulamayı ana ekrandan açtıysanız bu pencereyi kapatıp uygulamadan yeniden deneyin.', 'kotu');
    return false;
  }
  if (q.get('error')) {
    if (bek.sessiz) { googleGiris({ sessiz: false }); return false; } // sessiz yenileme olmadı: izin sayfasını göster
    tost(q.get('error') === 'access_denied' ? 'Google bağlantısına izin verilmedi.' : 'Google girişi tamamlanamadı.', 'kotu');
    return false;
  }
  const kapsamlar = (q.get('scope') || '').split(' ');
  if (!kapsamlar.some(k => k.endsWith('/calendar.events') || k.endsWith('/calendar'))) {
    tost('Takvim izni verilmedi. Bağlanırken “Takvim etkinliklerini görüntüleme ve düzenleme” kutusunu işaretleyin.', 'kotu');
    return false;
  }
  localStorage.setItem(ANAHTAR, JSON.stringify({ token: q.get('access_token'), bitis: Date.now() + (+q.get('expires_in') || 3600) * 1000 }));
  if (!D.ayar.googleBagli) {
    await ayarYaz('googleBagli', true);
    if (D.ayar.googleYaz == null) await ayarYaz('googleYaz', true);
  }
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + q.get('access_token') } });
    if (r.ok) { const b = await r.json(); if (b.email) await ayarYaz('googleEposta', b.email); }
  } catch (e) { /* e-posta yalnız gösterim için */ }
  // Giriş ana ekran uygulamasından başladı ama dönüş ayrı Safari penceresine geldi
  if (bek.anaEkran && !anaEkrandaMi()) ayriPencere = true;
  return true;
}

export async function googleBaglantiKes() {
  const o = oturum();
  if (o && o.token) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(o.token), { method: 'POST' }).catch(() => {});
  localStorage.removeItem(ANAHTAR);
  await ayarYaz('googleBagli', false);
  veriDegisti('google'); // Ayarlar kartı hemen “Bağlan” durumuna dönsün
}

class AnahtarGecti extends Error {}
async function istek(yol, { method = 'GET', govde, params } = {}) {
  const o = oturum();
  if (!o || !anahtarGecerli()) throw new AnahtarGecti('Google oturumu yenilenmeli.');
  const u = new URL(API + yol);
  if (params) Object.entries(params).forEach(([k, v]) => v != null && u.searchParams.set(k, v));
  const r = await fetch(u, { method, headers: { Authorization: 'Bearer ' + o.token, ...(govde ? { 'Content-Type': 'application/json' } : {}) }, body: govde ? JSON.stringify(govde) : undefined });
  if (r.status === 401) { localStorage.removeItem(ANAHTAR); throw new AnahtarGecti('Google oturumu yenilenmeli.'); }
  if (r.status === 204) return null;
  if (!r.ok) { const e = new Error('Google Takvim hatası (' + r.status + ')'); e.kod = r.status; throw e; }
  return r.json();
}

/* ---------- Dönüşümler ---------- */
const iki = n => String(n).padStart(2, '0');
function yerelZaman(z) {
  if (!z) return null;
  if (z.date) return { tarih: z.date, saat: null };
  const d = new Date(z.dateTime);
  return { tarih: tarihStr(d), saat: iki(d.getHours()) + ':' + iki(d.getMinutes()) };
}
function googledenAlanlar(g) {
  const b = yerelZaman(g.start), s = yerelZaman(g.end);
  if (!b) return null;
  const tumGun = !b.saat;
  return {
    baslik: g.summary || '(Başlıksız)', tarih: b.tarih, bas: b.saat || '', tumGun,
    bit: !tumGun && s && s.saat && s.tarih === b.tarih ? s.saat : '',
    konum: g.location || '',
  };
}
const yerMetni = e => [e.yer, e.kurum].filter(Boolean).join(', ');
const DILIM = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';
function googleGovdesi(e) {
  const g = {
    summary: e.baslik || 'Etkinlik', location: yerMetni(e), description: aciklama(e),
    extendedProperties: { private: { kursuId: e.id } },
    reminders: { useDefault: false, overrides: e.hatirlatma != null && e.hatirlatma !== '' && +e.hatirlatma >= 0 ? [{ method: 'popup', minutes: Math.min(40320, +e.hatirlatma) }] : [] },
  };
  if (e.tumGun || !e.bas) { g.start = { date: e.tarih }; g.end = { date: gunEkle(e.tarih, 1) }; }
  else { const b = bitisi(e); g.start = { dateTime: `${e.tarih}T${e.bas}:00`, timeZone: DILIM() }; g.end = { dateTime: `${b.t}T${b.s}:00`, timeZone: DILIM() }; }
  return g;
}
function hatirlatmasi(g) {
  const o = g.reminders && g.reminders.overrides;
  if (o && o.length) return Math.min(...o.map(x => x.minutes));
  return g.reminders && g.reminders.useDefault ? (D.ayar.hatirlatma ?? null) : null;
}
const degerliMi = e => anlatimVar(e) || D.fotoSay.get(e.id) || etkKayitlari(e.id).length;

async function yerelKaydet(e) { // eşitlemeden gelen değişiklik: "Google'a gönderilecek" sayılmasın
  if (!e.id) { e.id = yeniId(); e.olusturma = Date.now(); }
  if (!e.anlatim) e.anlatim = bosAnlatim();
  e.guncelleme = Date.now(); e.googleSenk = e.guncelleme;
  D.etk.set(e.id, e);
  await db.koy('etkinlikler', e);
}
async function googledeSilindi(e) {
  if (degerliMi(e)) { e.iptal = true; e.googleId = null; e.googleUpdated = null; await yerelKaydet(e); return 'iptal'; }
  D.etk.delete(e.id); await db.sil('etkinlikler', e.id); return 'sil';
}

/** Gönderilmeyi bekleyen yerel değişiklik var mı? */
export function bekleyenVar() {
  if ((D.ayar.googleSilinecek || []).length) return true;
  if (D.ayar.googleYaz === false) return false;
  const sinir = gunEkle(bugun(), -7);
  for (const e of D.etk.values()) if (gonderilecekMi(e, sinir)) return true;
  return false;
}
function gonderilecekMi(e, sinir) {
  if (e.googleId) return (e.guncelleme || 0) > (e.googleSenk || 0);
  return !e.iptal && e.tarih >= sinir && !e.googleDisi;
}

/** Google'daki bir etkinliğin burada (bağlantısız) karşılığı: .ics ile alınmış ya da iki yere de elle yazılmış */
function eslesen(g, a) {
  const uid = g.iCalUID, bsl = sade(a.baslik);
  for (const e of D.etk.values()) {
    if (e.googleId || e.tarih !== a.tarih) continue;
    if (uid && e.icsUid && (e.icsUid === uid || e.icsUid === uid + '-' + a.tarih)) return e;
    if (sade(e.baslik) === bsl && (e.bas || '') === a.bas && !!e.tumGun === a.tumGun) return e;
  }
  return null;
}

let calisiyor = null;
export function googleEsitle(secenek) { if (!calisiyor) calisiyor = esitle(secenek).finally(() => { calisiyor = null; }); return calisiyor; }

async function esitle({ sessiz = false } = {}) {
  const sayac = { gelen: 0, guncellenen: 0, silinen: 0, gonderilen: 0 };
  try {
    // 1) Burada silinenleri Google'dan da sil
    const silinecek = [...(D.ayar.googleSilinecek || [])];
    for (const id of silinecek) {
      try { await istek('/calendars/primary/events/' + encodeURIComponent(id), { method: 'DELETE' }); }
      catch (e) { if (e instanceof AnahtarGecti) throw e; if (e.kod !== 404 && e.kod !== 410) throw e; }
      await ayarYaz('googleSilinecek', (D.ayar.googleSilinecek || []).filter(x => x !== id));
    }
    // 2) Google'dan al
    const bas = gunEkle(bugun(), -GERI_GUN), bit = gunEkle(bugun(), ILERI_GUN);
    const ogeler = []; let sayfa = null;
    do {
      const r = await istek('/calendars/primary/events', { params: { singleEvents: 'true', showDeleted: 'true', maxResults: 2500, timeMin: new Date(bas + 'T00:00').toISOString(), timeMax: new Date(bit + 'T23:59').toISOString(), pageToken: sayfa } });
      ogeler.push(...(r.items || [])); sayfa = r.nextPageToken;
    } while (sayfa);
    const googleIle = new Map([...D.etk.values()].filter(e => e.googleId).map(e => [e.googleId, e]));
    const gorulen = new Set();
    for (const g of ogeler) {
      gorulen.add(g.id);
      const kid = g.extendedProperties?.private?.kursuId;
      let e = googleIle.get(g.id) || (kid && D.etk.get(kid)) || null;
      if (g.status === 'cancelled') { if (e) { await googledeSilindi(e); sayac.silinen++; } continue; }
      const a = googledenAlanlar(g); if (!a) continue;
      if (!e) e = eslesen(g, a); // aynı etkinlik iki yerde de varsa çift olmasın: bağla
      if (!e) {
        if (kid && !D.etk.get(kid) && (D.ayar.googleSilinecek || []).includes(g.id)) continue;
        e = { tur: D.ayar.googleTur || 'program', baslik: a.baslik, tarih: a.tarih, bas: a.bas, bit: a.bit, tumGun: a.tumGun, yer: a.konum, kurum: '', grup: '',
          hatirlatma: hatirlatmasi(g), hazirlik: (g.description || '').slice(0, 2000), googleId: g.id, googleUpdated: g.updated, kaynak: 'google' };
        await yerelKaydet(e); sayac.gelen++; continue;
      }
      if (e.googleId !== g.id || e.googleUpdated !== g.updated) {
        const zamanDegisti = e.tarih !== a.tarih || (e.bas || '') !== a.bas || (e.bit || '') !== a.bit || !!e.tumGun !== a.tumGun;
        const ilk = e.googleId !== g.id;
        if (!ilk || !e.googleUpdated) {
          Object.assign(e, { baslik: a.baslik, tarih: a.tarih, bas: a.bas, bit: a.bit, tumGun: a.tumGun });
          if (a.konum !== yerMetni(e)) e.yer = a.konum;
          const ht = hatirlatmasi(g); if (ht != null || e.kaynak === 'google') e.hatirlatma = ht;
          if (zamanDegisti && e.dersId) e.elleDegisti = true;
        }
        e.googleId = g.id; e.googleUpdated = g.updated;
        await yerelKaydet(e); if (!ilk) sayac.guncellenen++;
      }
    }
    // Pencerede olup Google'da artık bulunmayanlar
    for (const e of [...D.etk.values()]) {
      if (!e.googleId || gorulen.has(e.googleId) || e.tarih < bas || e.tarih > bit) continue;
      if ((e.guncelleme || 0) > (e.googleSenk || 0)) { e.googleId = null; e.googleUpdated = null; await db.koy('etkinlikler', e); continue; } // burada değişmiş: yeniden gönderilir
      await googledeSilindi(e); sayac.silinen++;
    }
    // 3) Buradakileri Google'a yaz
    if (D.ayar.googleYaz !== false) {
      const sinir = gunEkle(bugun(), -7);
      const liste = [...D.etk.values()].filter(e => gonderilecekMi(e, sinir));
      for (const e of liste) {
        if (e.iptal && e.googleId) {
          try { await istek('/calendars/primary/events/' + encodeURIComponent(e.googleId), { method: 'DELETE' }); } catch (er) { if (er instanceof AnahtarGecti) throw er; }
          e.googleId = null; e.googleUpdated = null; await yerelKaydet(e); continue;
        }
        let r;
        try {
          r = e.googleId
            ? await istek('/calendars/primary/events/' + encodeURIComponent(e.googleId), { method: 'PATCH', govde: googleGovdesi(e) })
            : await istek('/calendars/primary/events', { method: 'POST', govde: googleGovdesi(e) });
        } catch (er) {
          if (er instanceof AnahtarGecti) throw er;
          if (e.googleId && (er.kod === 404 || er.kod === 410)) { r = await istek('/calendars/primary/events', { method: 'POST', govde: googleGovdesi(e) }); }
          else throw er;
        }
        e.googleId = r.id; e.googleUpdated = r.updated; await yerelKaydet(e); sayac.gonderilen++;
      }
    }
    await ayarYaz('googleSonEsitleme', Date.now());
    veriDegisti('google');
    if (!sessiz) {
      const p = [];
      if (sayac.gelen) p.push(sayac.gelen + ' yeni etkinlik geldi');
      if (sayac.guncellenen) p.push(sayac.guncellenen + ' güncellendi');
      if (sayac.silinen) p.push(sayac.silinen + ' silindi');
      if (sayac.gonderilen) p.push(sayac.gonderilen + ' Google’a yazıldı');
      tost('Google Takvim eşitlendi' + (p.length ? ': ' + p.join(', ') + '.' : '. Değişiklik yok.'), 'iyi');
    }
    return { tamam: true, ...sayac };
  } catch (e) {
    veriDegisti('google');
    if (e instanceof AnahtarGecti) return { tamam: false, giris: true };
    console.error(e);
    if (!sessiz) tost('Google Takvim ile eşitlenemedi: ' + e.message, 'kotu');
    return { tamam: false, hata: e.message };
  }
}
