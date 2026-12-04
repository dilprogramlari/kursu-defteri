// Kürsü Defteri — Raporlar (haftalık, aylık, dönemlik, yıllık, özel aralık)
import { h, ikon, bosalt, tost, AYLAR, bugun, gunEkle, ayEkle, haftaBasi, uzunTarih, kisaTarih, tarihNesne, tarihStr, sade, saatMetni, indir, paylasVeyaIndir, kisalt } from './ortak.js';
import { D, TURLER, aralikEtkinlikleri, gecmisMi, anlatimVar, etkSuresiDk, etkKayitlari, etkFotolari, donemBul, egitimYili, egitimYiliAraligi, dersHaftasi, kurumlar } from './veri.js';
import { git, bos, turRozeti, saatYazi } from './bilesenler.js';

const TIPLER = [['hafta', 'Hafta'], ['ay', 'Ay'], ['donem', 'Dönem'], ['yil', 'Eğitim yılı'], ['takvimyili', 'Takvim yılı'], ['ozel', 'Özel'], ['hepsi', 'Tümü']];

function aralikHesapla(tip, t, q, ders) {
  if (tip === 'hafta') { const b = haftaBasi(t); return { bas: b, bit: gunEkle(b, 6), ad: `${kisaTarih(b)} – ${kisaTarih(gunEkle(b, 6), true)} haftası`, onceki: gunEkle(b, -7), sonraki: gunEkle(b, 7) }; }
  if (tip === 'ay') { const b = t.slice(0, 7) + '-01'; const d = tarihNesne(b); const son = tarihStr(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); return { bas: b, bit: son, ad: `${AYLAR[d.getMonth()]} ${d.getFullYear()}`, onceki: ayEkle(b, -1), sonraki: ayEkle(b, 1) }; }
  if (tip === 'donem') {
    if (ders && ders.basTarih && ders.bitTarih) return { bas: ders.basTarih, bit: ders.bitTarih, ad: ders.donem || 'Ders dönemi' };
    const d = donemBul(t); return { bas: d.bas, bit: d.bit, ad: d.ad + ' dönemi', onceki: gunEkle(d.bas, -1), sonraki: gunEkle(d.bit, 1) };
  }
  if (tip === 'yil') { const y = egitimYili(t); const a = egitimYiliAraligi(y); return { ...a, onceki: gunEkle(a.bas, -1), sonraki: gunEkle(a.bit, 1) }; }
  if (tip === 'takvimyili') { const y = +t.slice(0, 4); return { bas: `${y}-01-01`, bit: `${y}-12-31`, ad: `${y} yılı`, onceki: `${y - 1}-06-01`, sonraki: `${y + 1}-06-01` }; }
  if (tip === 'ozel') { const bas = q.get('bas') || gunEkle(bugun(), -30), bit = q.get('bit') || bugun(); return { bas, bit, ad: `${uzunTarih(bas, false)} – ${uzunTarih(bit, false)}` }; }
  return { bas: '0000-01-01', bit: '9999-12-31', ad: 'Tüm zamanlar' };
}
function kapsamFiltre(kapsam) {
  if (kapsam === 'dersler') return { ad: 'Derslerim', f: e => e.tur === 'ders' };
  if (kapsam === 'programlar') return { ad: 'Programlarım', f: e => e.tur === 'program' };
  if (kapsam.startsWith('ders:')) { const d = D.ders.get(kapsam.slice(5)); return { ad: d ? d.ad + (d.grup ? ' — ' + d.grup : '') : 'Ders', ders: d, f: e => e.dersId === kapsam.slice(5) }; }
  if (kapsam.startsWith('kurum:')) { const ad = kapsam.slice(6), k = sade(ad); return { ad, f: e => sade(e.kurum) === k }; }
  return { ad: 'Tüm derslerim ve programlarım', f: () => true };
}

export function raporSayfasi(p, q) {
  const kapsam = q.get('kapsam') || 'hepsi';
  const tip = q.get('tip') || 'ay';
  const t = q.get('t') || bugun();
  const sesDahil = q.get('ses') === '1', fotoDahil = q.get('foto') !== '0', hazirlikDahil = q.get('hz') === '1';
  const kf = kapsamFiltre(kapsam);
  const ar = aralikHesapla(tip, t, q, kf.ders);
  const yolla = degis => {
    const y = new URLSearchParams(q); Object.entries(degis).forEach(([k, v]) => v === null ? y.delete(k) : y.set(k, v));
    git('#/rapor?' + y.toString());
  };
  const govde = h('div', { class: 'sayfa-ic rapor-sayfa' });
  // Denetimler
  const dersler = [...D.ders.values()].sort((a, b) => (b.basTarih || '').localeCompare(a.basTarih || ''));
  const kapsamSec = h('select', { 'aria-label': 'Kapsam', onchange: ev => yolla({ kapsam: ev.target.value }) },
    h('option', { value: 'hepsi', selected: kapsam === 'hepsi' }, 'Tüm derslerim ve programlarım'),
    h('option', { value: 'dersler', selected: kapsam === 'dersler' }, 'Yalnız dersler'),
    h('option', { value: 'programlar', selected: kapsam === 'programlar' }, 'Yalnız programlar'),
    dersler.length ? h('optgroup', { label: 'Bir ders' }, dersler.map(d => h('option', { value: 'ders:' + d.id, selected: kapsam === 'ders:' + d.id }, d.ad + (d.grup ? ' · ' + d.grup : '') + (d.donem ? ' · ' + d.donem : '')))) : null,
    kurumlar().length ? h('optgroup', { label: 'Bir kurum' }, kurumlar().map(k => h('option', { value: 'kurum:' + encodeURIComponent(k.ad), selected: kapsam === 'kurum:' + encodeURIComponent(k.ad) }, k.ad))) : null);
  const tipSec = h('div', { class: 'parcali kaydir' }, TIPLER.map(([k, ad]) => h('button', { class: tip === k ? 'secili' : '', onclick: () => yolla({ tip: k }) }, ad)));
  const gezinti = h('div', { class: 'rapor-gezinti' },
    ar.onceki ? h('button', { class: 'ikon-dugme', 'aria-label': 'Önceki', onclick: () => yolla({ t: ar.onceki }) }, ikon('geri')) : h('span'),
    h('b', null, ar.ad),
    ar.sonraki ? h('button', { class: 'ikon-dugme', 'aria-label': 'Sonraki', onclick: () => yolla({ t: ar.sonraki }) }, ikon('ileri')) : h('span'));
  const ozelSec = tip === 'ozel' ? h('div', { class: 'ikili' },
    h('label', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Başlangıç'), h('input', { type: 'date', value: ar.bas, onchange: ev => yolla({ bas: ev.target.value }) })),
    h('label', { class: 'alan' }, h('span', { class: 'alan-etiket' }, 'Bitiş'), h('input', { type: 'date', value: ar.bit, onchange: ev => yolla({ bit: ev.target.value }) }))) : null;
  const secenek = (ad, acik, k) => h('label', { class: 'onay-alan kucuk' }, h('input', { type: 'checkbox', checked: acik, onchange: ev => yolla({ [k]: ev.target.checked ? '1' : '0' }) }), h('span', null, ad));
  govde.appendChild(h('section', { class: 'kart rapor-denetim yazdirma' }, kapsamSec, tipSec, gezinti, ozelSec,
    h('div', { class: 'rapor-secenekler' }, secenek('Fotoğraflar', fotoDahil, 'foto'), secenek('Ses yazıları', sesDahil, 'ses'), secenek('Hazırlık notları', hazirlikDahil, 'hz')),
    h('div', { class: 'dugmeler sola' },
      h('button', { class: 'dugme kucuk ana', onclick: () => window.print() }, ikon('yazdir'), 'Yazdır / PDF'),
      h('button', { class: 'dugme kucuk ikincil', onclick: () => wordIndir(belge, kf.ad, ar.ad) }, ikon('yedek'), 'Word'),
      h('button', { class: 'dugme kucuk ikincil', onclick: () => metinPaylas(belge, kf.ad, ar.ad) }, ikon('paylas'), 'Metin olarak'))));

  // Veri
  const tum = aralikEtkinlikleri(ar.bas, ar.bit).filter(e => kf.f(e) && !e.iptal);
  const yapilan = tum.filter(gecmisMi), planlanan = tum.filter(e => !gecmisMi(e));
  const notlu = yapilan.filter(anlatimVar);
  const dk = yapilan.reduce((s, e) => s + etkSuresiDk(e), 0);
  const kurumSay = new Set(yapilan.map(e => sade(e.kurum)).filter(Boolean)).size;
  const kayitSay = yapilan.reduce((s, e) => s + etkKayitlari(e.id).length, 0);
  const fotoSay = yapilan.reduce((s, e) => s + (D.fotoSay.get(e.id) || 0), 0);
  const katilimci = yapilan.reduce((s, e) => s + (parseInt(e.anlatim?.katilimci, 10) || 0), 0);

  const belge = h('article', { class: 'rapor-belge' });
  belge.appendChild(h('header', { class: 'rapor-ust' },
    h('div', { class: 'rapor-ust-sol' }, h('p', { class: 'rapor-etiket' }, 'Faaliyet raporu'), h('h1', null, kf.ad), h('p', null, ar.ad + (tip !== 'hepsi' ? ` (${uzunTarih(ar.bas, false)} – ${uzunTarih(ar.bit, false)})` : ''))),
    h('div', { class: 'rapor-ust-sag' }, D.ayar.ad ? h('b', null, D.ayar.ad) : null, h('small', null, 'Hazırlanma: ' + uzunTarih(bugun(), false)))));
  if (!tum.length) { belge.appendChild(bos('Bu aralıkta kayıt yok.', 'rapor')); govde.appendChild(belge); return { baslik: 'Raporlar', geri: true, govde }; }
  const kutu = (sayi, ad) => h('div', { class: 'ozet-kutu' }, h('b', null, String(sayi)), h('small', null, ad));
  belge.appendChild(h('section', { class: 'ozet-kutular' },
    kutu(yapilan.length, 'yapılan etkinlik'),
    dk ? kutu(saatMetni(dk), 'toplam süre') : null,
    kutu(yapilan.filter(e => e.tur === 'ders').length, 'ders oturumu'),
    kutu(yapilan.filter(e => e.tur === 'program').length, 'program'),
    kurumSay ? kutu(kurumSay, 'farklı kurum') : null,
    katilimci ? kutu(katilimci, 'katılımcı (toplam)') : null,
    kutu(yapilan.length ? Math.round(notlu.length / yapilan.length * 100) + '%' : '—', 'notu yazılmış'),
    kayitSay ? kutu(kayitSay, 'ses kaydı') : null,
    fotoSay ? kutu(fotoSay, 'fotoğraf') : null,
    planlanan.length ? kutu(planlanan.length, 'planlanan (henüz yapılmadı)') : null));

  // Derslere göre / kurumlara göre tablolar (geniş kapsamlarda)
  if (!kf.ders && yapilan.some(e => e.dersId)) {
    const m = new Map();
    yapilan.filter(e => e.dersId).forEach(e => { const o = m.get(e.dersId) || { n: 0, notlu: 0, dk: 0 }; o.n++; if (anlatimVar(e)) o.notlu++; o.dk += etkSuresiDk(e); m.set(e.dersId, o); });
    belge.appendChild(h('section', { class: 'rapor-bolum' }, h('h2', null, 'Derslere göre'),
      h('div', { class: 'tablo-sarmal' }, h('table', { class: 'rapor-tablo' }, h('thead', null, h('tr', null, ['Ders', 'Sınıf / şube', 'Oturum', 'Notlu', 'Süre'].map(x => h('th', null, x)))),
        h('tbody', null, [...m].map(([id, o]) => { const d = D.ders.get(id) || {}; return h('tr', null, h('td', null, d.ad || '—'), h('td', null, d.grup || ''), h('td', null, String(o.n)), h('td', null, String(o.notlu)), h('td', null, o.dk ? saatMetni(o.dk) : '')); }))))));
  }
  if (!kapsam.startsWith('kurum:') && yapilan.some(e => e.tur === 'program' && e.kurum)) {
    const m = new Map();
    yapilan.filter(e => e.tur === 'program' && e.kurum).forEach(e => { const k = sade(e.kurum); const o = m.get(k) || { ad: e.kurum, n: 0, kat: 0, konular: new Set() }; o.n++; o.kat += parseInt(e.anlatim?.katilimci, 10) || 0; (e.anlatim?.konular || []).forEach(x => o.konular.add(x)); m.set(k, o); });
    belge.appendChild(h('section', { class: 'rapor-bolum' }, h('h2', null, 'Kurumlara göre programlar'),
      h('div', { class: 'tablo-sarmal' }, h('table', { class: 'rapor-tablo' }, h('thead', null, h('tr', null, ['Kurum', 'Program', 'Katılımcı', 'Konular'].map(x => h('th', null, x)))),
        h('tbody', null, [...m.values()].sort((a, b) => b.n - a.n).map(o => h('tr', null, h('td', null, o.ad), h('td', null, String(o.n)), h('td', null, o.kat ? String(o.kat) : ''), h('td', null, [...o.konular].join(', ')))))))));
  }
  // Konu özeti
  const konular = new Map();
  yapilan.forEach(e => (e.anlatim?.konular || []).forEach(x => { const k = sade(x); const o = konular.get(k) || { ad: x, n: 0 }; o.n++; konular.set(k, o); }));
  if (konular.size) belge.appendChild(h('section', { class: 'rapor-bolum' }, h('h2', null, 'Anlatılan konular'),
    h('p', { class: 'konu-ozeti' }, [...konular.values()].sort((a, b) => b.n - a.n).map((o, i) => [i ? ' · ' : '', o.ad, o.n > 1 ? h('small', null, ` (${o.n})`) : null]))));

  // Ayrıntılı döküm
  const dokum = h('section', { class: 'rapor-bolum' }, h('h2', null, 'Ayrıntılı döküm'));
  let sonGrup = '';
  for (const e of yapilan) {
    let grup;
    if (kf.ders) { const hf = dersHaftasi(kf.ders, e.tarih); grup = hf ? hf + '. hafta' : ''; }
    else grup = AYLAR[+e.tarih.slice(5, 7) - 1] + ' ' + e.tarih.slice(0, 4);
    if (grup && grup !== sonGrup && (kf.ders || tip !== 'hafta')) { dokum.appendChild(h('h3', { class: 'rapor-grup' }, grup)); sonGrup = grup; }
    const a = e.anlatim || {};
    const oge = h('div', { class: 'rapor-oge' },
      h('div', { class: 'rapor-oge-ust' },
        h('span', { class: 'rapor-tarih' }, uzunTarih(e.tarih) + ' · ' + saatYazi(e)),
        h('b', null, e.baslik), kf.ders ? null : h('span', { class: 'rapor-tur' }, ' (' + (TURLER[e.tur]?.ad || '') + ')')),
      [e.kurum, e.yer, e.grup].filter(Boolean).length ? h('div', { class: 'rapor-yer' }, [e.kurum, e.yer, e.grup].filter(Boolean).join(' · ')) : null,
      hazirlikDahil && e.hazirlik ? h('p', null, h('b', null, 'Hazırlık: '), e.hazirlik) : null,
      a.konular?.length ? h('p', null, h('b', null, 'Konular: '), a.konular.join(', ')) : null,
      a.metin ? h('div', { class: 'rapor-metin' }, a.metin) : null,
      a.ornekler?.length ? h('p', null, h('b', null, 'Örnekler: '), a.ornekler.join(', ')) : null,
      a.katilimci ? h('p', null, h('b', null, 'Katılımcı: '), a.katilimci) : null,
      a.degerlendirme ? h('p', null, h('b', null, 'Değerlendirme: '), a.degerlendirme) : null,
      !anlatimVar(e) ? h('p', { class: 'soluk' }, 'Not yazılmamış.') : null);
    if (sesDahil) etkKayitlari(e.id).filter(k => k.metin).forEach(k => oge.appendChild(h('div', { class: 'rapor-ses' }, h('b', null, (k.ad || 'Ses kaydı') + ' (yazıya döküm): '), h('div', { class: 'rapor-metin' }, k.metin))));
    if (fotoDahil && D.fotoSay.get(e.id)) {
      const fk = h('div', { class: 'rapor-fotolar' });
      oge.appendChild(fk);
      etkFotolari(e.id).then(l => l.forEach(f => fk.appendChild(h('figure', null, h('img', { src: URL.createObjectURL(f.kucuk || f.blob), alt: f.aciklama || '' }), f.aciklama ? h('figcaption', null, f.aciklama) : null))));
    }
    dokum.appendChild(oge);
  }
  belge.appendChild(dokum);
  if (planlanan.length) belge.appendChild(h('section', { class: 'rapor-bolum' }, h('h2', null, 'Planlanan (henüz yapılmadı)'),
    h('ul', { class: 'rapor-plan' }, planlanan.map(e => h('li', null, `${kisaTarih(e.tarih, true)} · ${saatYazi(e)} — ${e.baslik}${e.kurum ? ' (' + e.kurum + ')' : ''}`)))));
  belge.appendChild(h('footer', { class: 'rapor-alt' }, 'Kürsü Defteri ile hazırlanmıştır.'));
  govde.appendChild(belge);
  return { baslik: 'Raporlar', geri: true, govde };
}

function wordIndir(belge, ad, donem) {
  const kopya = belge.cloneNode(true);
  kopya.querySelectorAll('.rapor-fotolar').forEach(x => x.remove());
  const stil = `body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#222}h1{font-size:18pt;margin:0}h2{font-size:13pt;border-bottom:1px solid #999;margin-top:18pt}h3{font-size:11.5pt;color:#2f6f62}
  .ozet-kutular{margin:8pt 0}.ozet-kutu{display:inline-block;border:1px solid #ccc;padding:4pt 8pt;margin:2pt}.ozet-kutu b{font-size:13pt;display:block}
  table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:3pt 5pt;text-align:left;vertical-align:top}.rapor-oge{margin:6pt 0 10pt;padding-left:6pt;border-left:3px solid #2f6f62}.rapor-tarih{color:#555}.rapor-metin{white-space:pre-wrap}.soluk{color:#777}.rapor-etiket{color:#777;text-transform:uppercase;font-size:9pt;margin:0}`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${String(ad).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}</title><style>${stil}</style></head><body>${kopya.innerHTML}</body></html>`;
  indir(new Blob(['﻿', html], { type: 'application/msword' }), `Rapor - ${ad} - ${donem}.doc`.replace(/[\\/:*?"<>|]+/g, ' '));
  tost('Word dosyası indirildi.', 'iyi');
}
async function metinPaylas(belge, ad, donem) {
  const metin = belge.innerText.replace(/\n{3,}/g, '\n\n');
  try {
    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ title: `${ad} — ${donem}`, text: metin }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(metin); tost('Rapor metni panoya kopyalandı.', 'iyi'); }
  catch (e) { indir(new Blob([metin], { type: 'text/plain;charset=utf-8' }), `Rapor - ${ad}.txt`); }
}
