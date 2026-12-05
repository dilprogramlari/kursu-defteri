// Takvim dosyası (.ics) üretme / okuma ve Google Takvim bağlantısı — ücretsiz hatırlatma yolu
import { h, ikon, pencere, paylasVeyaIndir, tost, gunEkle, dakika, dkSaat, tarihStr, kisaTarih, uzunTarih } from './ortak.js';
import { TURLER, D } from './veri.js';

const kac = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function katla(satir) {
  const enc = new TextEncoder();
  if (enc.encode(satir).length <= 74) return satir;
  const out = []; let cur = '', n = 0;
  for (const ch of satir) {
    const b = enc.encode(ch).length;
    if (n + b > (out.length ? 73 : 74)) { out.push(cur); cur = ''; n = 0; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const tz = (t, s) => t.replace(/-/g, '') + 'T' + (s || '00:00').replace(':', '') + '00';
function damga() { return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); }

export function bitisi(e) {
  if (e.bit && dakika(e.bit) > dakika(e.bas)) return { t: e.tarih, s: e.bit };
  const dk = dakika(e.bas) + 60;
  return dk >= 1440 ? { t: gunEkle(e.tarih, 1), s: dkSaat(dk) } : { t: e.tarih, s: dkSaat(dk) };
}
export function aciklama(e) {
  const p = [];
  if (e.grup) p.push('Grup/Sınıf: ' + e.grup);
  if (e.yer) p.push('Yer: ' + e.yer);
  if (e.hazirlik) p.push('Hazırlık: ' + e.hazirlik);
  p.push('Kürsü Defteri');
  return p.join('\n');
}
function vevent(e) {
  const l = ['BEGIN:VEVENT', 'UID:' + (e.id || e.uid) + '@kursu-defteri', 'DTSTAMP:' + damga()];
  if (e.tumGun || !e.bas) { l.push('DTSTART;VALUE=DATE:' + e.tarih.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + gunEkle(e.tarih, 1).replace(/-/g, '')); }
  else { const b = bitisi(e); l.push('DTSTART:' + tz(e.tarih, e.bas), 'DTEND:' + tz(b.t, b.s)); }
  l.push('SUMMARY:' + kac(e.baslik || 'Etkinlik'));
  const yer = [e.yer, e.kurum].filter(Boolean).join(', ');
  if (yer) l.push('LOCATION:' + kac(yer));
  l.push('DESCRIPTION:' + kac(e.aciklamaMetni || aciklama(e)));
  if (e.hatirlatma != null && e.hatirlatma !== '' && e.hatirlatma >= 0) {
    l.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + kac(e.baslik || 'Hatırlatma'), 'TRIGGER:-PT' + Math.max(0, +e.hatirlatma) + 'M', 'END:VALARM');
  }
  if (D.ayar?.notHatirlat !== false && (e.tur === 'ders' || e.tur === 'program') && !e.tumGun && e.bas && !e.icsUid) {
    l.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + kac('Ne anlattınız? Kürsü Defteri’ne not yazın: ' + (e.baslik || '')), 'TRIGGER;RELATED=END:PT15M', 'END:VALARM');
  }
  l.push('END:VEVENT');
  return l;
}
export function icsUret(liste, ad = 'Kürsü Defteri') {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kursu Defteri//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + kac(ad)];
  liste.forEach(e => l.push(...vevent(e)));
  l.push('END:VCALENDAR');
  return new Blob([l.map(katla).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
}
export function googleBaglantisi(e) {
  const u = new URL('https://calendar.google.com/calendar/render');
  u.searchParams.set('action', 'TEMPLATE');
  u.searchParams.set('text', e.baslik || 'Etkinlik');
  if (e.tumGun || !e.bas) u.searchParams.set('dates', e.tarih.replace(/-/g, '') + '/' + gunEkle(e.tarih, 1).replace(/-/g, ''));
  else { const b = bitisi(e); u.searchParams.set('dates', tz(e.tarih, e.bas) + '/' + tz(b.t, b.s)); u.searchParams.set('ctz', Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul'); }
  const yer = [e.yer, e.kurum].filter(Boolean).join(', ');
  if (yer) u.searchParams.set('location', yer);
  u.searchParams.set('details', e.aciklamaMetni || aciklama(e));
  return u.toString();
}
export function dosyaAdi(s) { return String(s || 'takvim').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'takvim'; }

/** Telefona hatırlatma kurma penceresi (tek etkinlik ya da liste) */
export function hatirlatmaPenceresi(liste, baslik = 'Telefonuma hatırlatma kur') {
  liste = Array.isArray(liste) ? liste : [liste];
  const tek = liste.length === 1 ? liste[0] : null;
  const ios = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;
  const icerik = h('div', { class: 'hatirlatma-pencere' },
    h('p', { class: 'soluk' }, tek
      ? `${tek.baslik} — ${uzunTarih(tek.tarih, false)}${tek.bas && !tek.tumGun ? ', ' + tek.bas : ''}. Telefonunuzun kendi takvimine eklendiğinde uyarı, uygulama kapalıyken de gelir.`
      : `${liste.length} etkinlik telefonunuzun takvimine tek seferde eklenir. Uyarılar uygulama kapalıyken de gelir.`),
    h('div', { class: 'secenek-listesi' },
      h('button', { class: 'secenek', onclick: () => { paylasVeyaIndir(icsUret(liste), dosyaAdi(tek ? tek.baslik : baslik) + '.ics', 'Takvime ekle'); p.kapat(); } },
        ikon('telefon'), h('span', null, h('b', null, ios ? 'iPhone takvimine ekle' : 'Telefon takvimine ekle (.ics)'), h('small', null, ios ? 'Açılan ekranda “Tümünü ekle”ye dokunun.' : 'İnen dosyayı açın; takvim uygulamanız “ekle” diye sorar.'))),
      tek ? h('a', { class: 'secenek', href: googleBaglantisi(tek), target: '_blank', rel: 'noopener', onclick: () => setTimeout(() => p.kapat(), 300) },
        ikon('google'), h('span', null, h('b', null, 'Google Takvim’e ekle'), h('small', null, 'Google Takvim açılır, “Kaydet”e dokunun. Uyarılar Google’ın varsayılan ayarıyla gelir.'))) : null),
    !tek ? h('p', { class: 'kucuk soluk' }, 'Google Takvim’e toplu eklemek için: dosyayı bilgisayarda indirip Google Takvim › Ayarlar › İçe aktar bölümünden yükleyin.') : null);
  const p = pencere(baslik, icerik);
  return p;
}

/* ---------- İçe aktarma ---------- */
function acil(metin) { return metin.replace(/\r?\n[ \t]/g, ''); }
function coz(s) { return s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1'); }
function zamanCoz(deger, parametre) {
  // 20261205T100000Z | 20261205T100000 | 20261205
  const m = deger.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return null;
  if (!m[4] || /VALUE=DATE/.test(parametre || '') && !m[4]) return { tarih: `${m[1]}-${m[2]}-${m[3]}`, saat: null };
  const yerel = d => ({ tarih: tarihStr(d), saat: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` });
  if (m[7]) return yerel(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])));
  // TZID=Europe/Berlin gibi başka bir saat diliminde yazılmışsa bu cihazın saatine çevir
  const tzid = (String(parametre || '').match(/TZID=("?)([^;"]+)\1/) || [])[2];
  if (tzid) { const ms = dilimdenUtc(+m[1], +m[2], +m[3], +m[4], +m[5], tzid); if (ms != null) return yerel(new Date(ms)); }
  return { tarih: `${m[1]}-${m[2]}-${m[3]}`, saat: `${m[4]}:${m[5]}` };
}
function dilimdenUtc(y, ay, g, s, dk, tz) {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    const kayma = ms => { const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - ms; };
    const tahmin = Date.UTC(y, ay - 1, g, s, dk);
    let ms = tahmin - kayma(tahmin);
    ms = tahmin - kayma(ms); // yaz saati geçişleri için ikinci düzeltme
    return ms;
  } catch (e) { return null; } // tanınmayan dilim adı (ör. Windows adları): saati olduğu gibi al
}
export function icsOku(metin, { enCokYil = 2 } = {}) {
  const satirlar = acil(metin).split(/\r?\n/);
  const olaylar = []; let o = null, alarmda = false;
  for (const s of satirlar) {
    if (s === 'BEGIN:VEVENT') { o = {}; continue; }
    if (s === 'END:VEVENT') { if (o) olaylar.push(o); o = null; continue; }
    if (!o) continue;
    if (s === 'BEGIN:VALARM') { alarmda = true; continue; }
    if (s === 'END:VALARM') { alarmda = false; continue; }
    const i = s.indexOf(':'); if (i < 0) continue;
    const anahtar = s.slice(0, i), deger = s.slice(i + 1);
    const [ad, ...par] = anahtar.split(';');
    if (alarmda) { if (ad === 'TRIGGER') { const m = deger.match(/-P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); if (m) o.alarm = (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0); } continue; }
    if (ad === 'EXDATE') { (o.EXDATE = o.EXDATE || []).push(...deger.split(',').map(x => ({ deger: x, par: par.join(';') }))); continue; }
    o[ad] = { deger, par: par.join(';') };
  }
  // RECURRENCE-ID: tekrarlayan bir etkinliğin tek bir günü değiştirilmiş; ana seride o günü atla
  const degisen = new Map();
  for (const v of olaylar) if (v['RECURRENCE-ID'] && v.UID) {
    const t = (zamanCoz(v['RECURRENCE-ID'].deger, v['RECURRENCE-ID'].par) || {}).tarih;
    if (t) { if (!degisen.has(v.UID.deger)) degisen.set(v.UID.deger, new Set()); degisen.get(v.UID.deger).add(t); }
  }
  const sonuc = [];
  const sinir = tarihStr(new Date(new Date().getFullYear() + enCokYil, 11, 31));
  for (const v of olaylar) {
    if (!v.DTSTART) continue;
    if (v.STATUS && /CANCELLED/i.test(v.STATUS.deger)) continue;
    const b = zamanCoz(v.DTSTART.deger, v.DTSTART.par); if (!b) continue;
    const s = v.DTEND ? zamanCoz(v.DTEND.deger, v.DTEND.par) : null;
    const temel = {
      uid: v.UID ? v.UID.deger + (v['RECURRENCE-ID'] ? '-' + b.tarih : '') : null,
      baslik: v.SUMMARY ? coz(v.SUMMARY.deger) : 'Adsız etkinlik',
      yer: v.LOCATION ? coz(v.LOCATION.deger) : '',
      hazirlik: v.DESCRIPTION ? coz(v.DESCRIPTION.deger).slice(0, 2000) : '',
      tarih: b.tarih, bas: b.saat || '', bit: s && s.saat && s.tarih === b.tarih ? s.saat : '', tumGun: !b.saat,
      hatirlatma: v.alarm != null ? v.alarm : null,
    };
    const istisna = new Set((v.EXDATE || []).map(x => (zamanCoz(x.deger, x.par) || {}).tarih).filter(Boolean));
    if (!v['RECURRENCE-ID'] && v.UID) (degisen.get(v.UID.deger) || []).forEach(t => istisna.add(t));
    if (!istisna.has(temel.tarih)) sonuc.push(temel);
    // Basit tekrar kuralları: günlük / haftalık / aylık
    if (v.RRULE) {
      const r = Object.fromEntries(v.RRULE.deger.split(';').map(x => x.split('=')));
      const aralik = +(r.INTERVAL || 1);
      let son = r.UNTIL ? (zamanCoz(r.UNTIL, '') || {}).tarih : null;
      const sayi = r.COUNT ? +r.COUNT : null;
      if (!son || son > sinir) son = sinir;
      const gunlerBY = r.BYDAY ? r.BYDAY.split(',').map(x => ({ SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 })[x.slice(-2)]) : null;
      let n = 1, t = b.tarih, guvenlik = 0, mi = 0;
      while (guvenlik++ < 2000) {
        if (r.FREQ === 'DAILY') t = gunEkle(t, aralik);
        else if (r.FREQ === 'WEEKLY') {
          if (gunlerBY && gunlerBY.length > 1) { t = gunEkle(t, 1); const hf = Math.floor((new Date(t) - new Date(b.tarih)) / 864e5 / 7); if (hf % aralik) continue; if (!gunlerBY.includes(new Date(t + 'T12:00').getDay())) continue; }
          else t = gunEkle(t, 7 * aralik);
        } else if (r.FREQ === 'MONTHLY') {
          // ayın 31'i gibi günler kısa aylarda yoktur: o ay atlanır (taşmaz)
          const [y0, a0, g0] = b.tarih.split('-').map(Number);
          mi++;
          const top = a0 - 1 + mi * aralik, y = y0 + Math.floor(top / 12), a = top % 12;
          if (g0 > new Date(y, a + 1, 0).getDate()) continue;
          t = `${y}-${String(a + 1).padStart(2, '0')}-${String(g0).padStart(2, '0')}`;
        }
        else break;
        if (t > son) break;
        n++;
        if (sayi && n > sayi) break;
        if (istisna.has(t)) continue;
        sonuc.push({ ...temel, tarih: t, uid: temel.uid ? temel.uid + '-' + t : null });
      }
    }
  }
  return sonuc;
}
export { kisaTarih };
