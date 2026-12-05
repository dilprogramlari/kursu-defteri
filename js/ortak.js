// Kürsü Defteri — ortak araçlar: DOM, simgeler, tarih, pencereler
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const AYLAR_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const GUNLER_KISA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

/* ---------- DOM ---------- */
export function ekle(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false || k === '') continue;
    if (Array.isArray(k)) ekle(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
  return el;
}
export function h(tag, props, ...kids) {
  const el = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'selected') el.selected = !!v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'html') el.innerHTML = v; // yalnız kendi sabit metinlerimiz için
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  return ekle(el, kids);
}
export const $ = (s, kok = document) => kok.querySelector(s);
export function bosalt(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

/* ---------- Simgeler (ince çizgi) ---------- */
const S = {
  bugun: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  takvim: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10h16M8 3v4M16 3v4',
  is: 'M4.5 4.5h15v15h-15zM8.5 12l2.5 2.5 4.5-5',
  arti: 'M12 5v14M5 12h14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  ara: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20',
  mikrofon: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  kamera: 'M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.5-2h5L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM12 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  foto: 'M4 5h16v14H4zM4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 17.5M15.5 8.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2z',
  sil: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v6M13.5 11v6',
  duzenle: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  geri: 'M15 5l-7 7 7 7',
  ileri: 'M9 5l7 7-7 7',
  asagi: 'M6 9l6 6 6-6',
  saat: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8v4.5l3 2',
  konum: 'M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21zM12 7.5a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z',
  grup: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3.5 19.5c.5-3.4 2.8-5.5 5.5-5.5s5 2.1 5.5 5.5M16 10.5a2.6 2.6 0 1 0 0-5.2M17.5 14.2c1.8.6 2.8 2.4 3 5.3',
  kitap: 'M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5zM12 6v13.5',
  kurum: 'M3 20h18M5 20V9.5M19 20V9.5M9 20v-6h6v6M3.5 9.5 12 4l8.5 5.5z',
  rapor: 'M6 3.5h8.5L19 8v12.5H6zM14 3.5V8h5M9 12.5h7M9 16h7M9 9h3',
  ayar: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2.8v2.4M12 18.8v2.4M4.2 7.5l2 1.2M17.8 15.3l2 1.2M4.2 16.5l2-1.2M17.8 8.7l2-1.2',
  yedek: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  yukle: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14',
  bilgi: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 11v5M12 8v.01',
  zil: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  tamam: 'M5 12.5l4.5 4.5L19 7.5',
  kapat: 'M6 6l12 12M18 6 6 18',
  oynat: 'M8 5.5v13l10.5-6.5z',
  duraklat: 'M8 5.5v13M16 5.5v13',
  dur: 'M6.5 6.5h11v11h-11z',
  paylas: 'M12 15V4M8 8l4-4 4 4M6 12v7.5h12V12',
  yildiz: 'M12 3.8l2.5 5.2 5.6.8-4.1 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z',
  not: 'M5 4h14v16H5zM8.5 8.5h7M8.5 12h7M8.5 15.5h4',
  etiket: 'M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8 7.5a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1z',
  yazdir: 'M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5.5A1.5 1.5 0 0 1 5.5 9h13a1.5 1.5 0 0 1 1.5 1.5V16a1 1 0 0 1-1 1h-2M7 14h10v6H7z',
  dalga: 'M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2M21 12h0',
  yazi: 'M5 6h14M5 10h14M5 14h9M5 18h6',
  kalem: 'M14.5 5.5l4 4M4 20l1-5L16 4l4 4L9 19z',
  liste: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  yineleme: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
  bag: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  kopya: 'M8 8h11v12H8zM5 16V4h11',
  uyari: 'M12 4 21 19.5H3zM12 10v4.5M12 17v.01',
  goz: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  telefon: 'M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM11 18h2',
  google: 'M20 12.2c0-.6-.1-1.2-.2-1.7H12v3.3h4.5a3.9 3.9 0 0 1-1.7 2.5v2h2.7C19 16.8 20 14.7 20 12.2zM12 20.5c2.3 0 4.2-.8 5.5-2.1l-2.7-2a5 5 0 0 1-7.5-2.7H4.5v2.1A8.5 8.5 0 0 0 12 20.5zM7.3 13.7a5 5 0 0 1 0-3.4V8.2H4.5a8.5 8.5 0 0 0 0 7.6zM12 6.9c1.3 0 2.5.4 3.4 1.3l2.5-2.5A8.5 8.5 0 0 0 4.5 8.2l2.8 2.1A5 5 0 0 1 12 6.9z',
};
export function ikon(ad, cls = '') {
  const svg = h('svg', { viewBox: '0 0 24 24', class: 'ik ' + cls, 'aria-hidden': 'true' });
  svg.appendChild(h('path', { d: S[ad] || S.bilgi }));
  return svg;
}

/* ---------- Kimlik, metin ---------- */
export function yeniId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
const TR_SADE = { 'ı': 'i', 'İ': 'i', 'ş': 's', 'ğ': 'g', 'ç': 'c', 'ö': 'o', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
export function sade(s) {
  return String(s || '').toLocaleLowerCase('tr').replace(/[ıişğçöüâîû]/g, c => TR_SADE[c] || c).replace(/\s+/g, ' ').trim();
}
export function boyutYaz(b) {
  if (!b) return '0 KB';
  if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB';
  if (b < 1024 ** 3) return (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
  return (b / 1024 ** 3).toFixed(2).replace('.', ',') + ' GB';
}
export function sureYaz(sn) {
  sn = Math.round(sn || 0);
  const s = Math.floor(sn / 3600), d = Math.floor(sn % 3600 / 60), n = sn % 60;
  const iki = x => String(x).padStart(2, '0');
  return s ? `${s}:${iki(d)}:${iki(n)}` : `${d}:${iki(n)}`;
}
export function saatMetni(dk) {
  dk = Math.round(dk || 0);
  const s = Math.floor(dk / 60), d = dk % 60;
  if (!s) return d + ' dk';
  return d ? `${s} sa ${d} dk` : `${s} saat`;
}

/* ---------- Tarih (yerel, 'YYYY-AA-GG') ---------- */
const iki = n => String(n).padStart(2, '0');
export function tarihStr(d) { return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`; }
export function tarihNesne(s) { const [y, a, g] = s.split('-').map(Number); return new Date(y, a - 1, g, 12); }
export function bugun() { return tarihStr(new Date()); }
export function simdiSaat() { const d = new Date(); return `${iki(d.getHours())}:${iki(d.getMinutes())}`; }
export function gunEkle(s, n) { const d = tarihNesne(s); d.setDate(d.getDate() + n); return tarihStr(d); }
export function ayEkle(s, n) { const d = tarihNesne(s); const g = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const son = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(g, son)); return tarihStr(d); }
export function haftaBasi(s) { const d = tarihNesne(s); const g = (d.getDay() + 6) % 7; d.setDate(d.getDate() - g); return tarihStr(d); }
export function gunFarki(a, b) { return Math.round((tarihNesne(b) - tarihNesne(a)) / 864e5); }
export function haftaGunu(s) { return tarihNesne(s).getDay(); }
export function uzunTarih(s, gunlu = true) { const d = tarihNesne(s); return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}` + (gunlu ? `, ${GUNLER[d.getDay()]}` : ''); }
export function kisaTarih(s, yilli = false) { const d = tarihNesne(s); return `${d.getDate()} ${AYLAR_KISA[d.getMonth()]}` + (yilli || d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); }
export function goreliGun(s) {
  const f = gunFarki(bugun(), s);
  if (f === 0) return 'Bugün'; if (f === 1) return 'Yarın'; if (f === -1) return 'Dün';
  if (f > 1 && f < 7) return GUNLER[tarihNesne(s).getDay()];
  return kisaTarih(s);
}
export function dakika(hm) { if (!hm) return null; const [s, d] = hm.split(':').map(Number); return s * 60 + d; }
export function dkSaat(dk) { dk = ((dk % 1440) + 1440) % 1440; return `${iki(Math.floor(dk / 60))}:${iki(dk % 60)}`; }
export function zamanNesne(tarih, saat) { const d = tarihNesne(tarih); const dk = dakika(saat || '00:00'); d.setHours(Math.floor(dk / 60), dk % 60, 0, 0); return d; }

/* ---------- Bildirim balonu ---------- */
let tostZaman;
export function tost(metin, tur = '', eylem) {
  let t = $('#tost');
  if (!t) { t = h('div', { id: 'tost', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(t); }
  t.textContent = metin; t.className = 'gorunur ' + tur + (eylem ? ' eylemli' : '');
  if (eylem) t.appendChild(h('button', { type: 'button', class: 'tost-eylem', onclick: () => { t.className = ''; clearTimeout(tostZaman); eylem.fn(); } }, eylem.ad));
  clearTimeout(tostZaman); tostZaman = setTimeout(() => { t.className = ''; }, eylem ? 6000 : 2600);
}

/* ---------- Alt pencere (sheet) ---------- */
export function pencere(baslik, icerik, { genis = false, kapaninca } = {}) {
  const arka = h('div', { class: 'perde' });
  const kutu = h('div', { class: 'pencere' + (genis ? ' genis' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik || '' });
  let kapandi = false;
  const kapat = () => { if (kapandi) return; kapandi = true; arka.classList.add('kapaniyor'); setTimeout(() => arka.remove(), 180); document.removeEventListener('keydown', tus); window.removeEventListener('hashchange', kapat); kapaninca && kapaninca(); };
  window.addEventListener('hashchange', kapat); // başka sayfaya geçilince (geri tuşu dâhil) pencere kapansın
  const tus = e => { if (e.key === 'Escape') kapat(); };
  ekle(kutu, [
    h('div', { class: 'pencere-tutamak' }),
    baslik ? h('div', { class: 'pencere-ust' }, h('h3', null, baslik), h('button', { class: 'ikon-dugme', 'aria-label': 'Kapat', onclick: kapat }, ikon('kapat'))) : null,
    h('div', { class: 'pencere-govde' }, icerik),
  ]);
  arka.addEventListener('click', e => { if (e.target === arka) kapat(); });
  document.addEventListener('keydown', tus);
  arka.appendChild(kutu); document.body.appendChild(arka);
  requestAnimationFrame(() => arka.classList.add('acik'));
  return { kapat, kutu };
}
export function onayla(soru, { evet = 'Evet', hayir = 'Vazgeç', tehlikeli = false, aciklama = '' } = {}) {
  return new Promise(coz => {
    let sonuc = false;
    const p = pencere(null, h('div', { class: 'onay' },
      h('p', { class: 'onay-soru' }, soru),
      aciklama ? h('p', { class: 'soluk' }, aciklama) : null,
      h('div', { class: 'dugmeler' },
        h('button', { class: 'dugme ikincil', onclick: () => p.kapat() }, hayir),
        h('button', { class: 'dugme ' + (tehlikeli ? 'tehlike' : 'ana'), onclick: () => { sonuc = true; p.kapat(); } }, evet))), { kapaninca: () => coz(sonuc) });
  });
}
export function secenekler(baslik, liste) {
  return new Promise(coz => {
    let s = null;
    const p = pencere(baslik, h('div', { class: 'secenek-listesi' }, liste.map(o =>
      h('button', { class: 'secenek' + (o.tehlike ? ' tehlike-yazi' : ''), onclick: () => { s = o.deger; p.kapat(); } },
        o.ikon ? ikon(o.ikon) : null, h('span', null, h('b', null, o.ad), o.aciklama ? h('small', null, o.aciklama) : null)))), { kapaninca: () => coz(s) });
  });
}

/* ---------- Form yardımcıları ---------- */
export function alan(etiket, girdi, ipucu) {
  return h('label', { class: 'alan' }, h('span', { class: 'alan-etiket' }, etiket), girdi, ipucu ? h('small', { class: 'alan-ipucu' }, ipucu) : null);
}
export function secimDugmeleri(secenekler, deger, degisince) {
  const kap = h('div', { class: 'parcali', role: 'radiogroup' });
  const ciz = () => {
    bosalt(kap);
    for (const [d, ad] of secenekler) kap.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(d === deger), class: d === deger ? 'secili' : '', onclick: () => { deger = d; ciz(); degisince(d); } }, ad));
  };
  ciz();
  kap.deger = () => deger;
  return kap;
}
export function veriListesi(id, degerler) {
  return h('datalist', { id }, degerler.map(v => h('option', { value: v })));
}
export function indir(blob, ad) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: ad });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export const mobilMi = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Telefonda paylaşım menüsünü açar, bilgisayarda indirir. Kullanıcı vazgeçerse false döner. */
export async function paylasVeyaIndir(blob, ad, baslik) {
  try {
    // “audio/webm;codecs=opus” gibi ekler bazı uygulamalarda (WhatsApp) paylaşımı engeller
    const dosya = new File([blob], ad, { type: (blob.type || 'application/octet-stream').split(';')[0].trim() });
    if (navigator.canShare && navigator.canShare({ files: [dosya] }) && mobilMi()) {
      await navigator.share({ files: [dosya], title: baslik || ad });
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false;
    if (e && e.name === 'NotAllowedError') throw e; // dokunuş süresi geçti: çağıran yeni bir düğme göstersin
  }
  indir(blob, ad);
  return true;
}
export function dosyaSec(accept, coklu = false, capture) {
  return new Promise(coz => {
    const i = h('input', { type: 'file', accept, multiple: coklu, capture, style: 'display:none' });
    i.addEventListener('change', () => { coz([...i.files]); i.remove(); });
    i.addEventListener('cancel', () => { coz([]); i.remove(); });
    document.body.appendChild(i); i.click();
  });
}
export function kisalt(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; }
