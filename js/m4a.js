// M4A (AAC) dosyalarını sesi çözmeden okur ve yeniden paketler.
// - Sesli Notlar gibi uygulamaların uzun kayıtları 3 dakikalık M4A parçalara bölünür (telefonun belleği zorlanmaz).
// - Uygulamanın kendi kayıt parçaları tek bir M4A dosyasında birleştirilir (paylaşım için küçük ve her yerde açılan dosya).
// Hem düz MP4 (moov içinde örnek tablosu) hem de parçalı MP4 (Safari kaydı: moof/mdat) okunur.

const ad = (v, o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
function kutular(v, bas, son) {
  const l = [];
  let o = bas;
  while (o + 8 <= son) {
    let boy = v.getUint32(o), bas2 = o + 8;
    const tur = ad(v, o + 4);
    if (boy === 1) { if (o + 16 > son) break; boy = Number(v.getBigUint64(o + 8)); bas2 = o + 16; }
    else if (boy === 0) boy = son - o;
    if (boy < 8) break;
    const bit = Math.min(son, o + boy);
    l.push({ tur, bas: o, ic: bas2, son: bit, tam: o + boy <= son });
    o += boy;
  }
  return l;
}
const bul = (v, k, tur) => kutular(v, k.ic, k.son).find(x => x.tur === tur);
const yol = (v, k, ...turler) => { let x = k; for (const t of turler) { x = x && bul(v, x, t); } return x; };

// esds içindeki tanımlayıcılar: uzunluk 1–4 bayt (7 bit) yazılır
function tanim(v, o) { const etiket = v.getUint8(o++); let n = 0; for (let i = 0; i < 4; i++) { const b = v.getUint8(o++); n = (n << 7) | (b & 0x7f); if (!(b & 0x80)) break; } return { etiket, ic: o, son: o + n }; }
function ascBul(v, esds) {
  let d = tanim(v, esds.ic + 4); // sürüm+bayraklar atlanır
  if (d.etiket !== 3) return null;
  let o = d.ic + 2; const f = v.getUint8(o++);
  if (f & 0x80) o += 2; if (f & 0x40) o += 1 + v.getUint8(o); if (f & 0x20) o += 2;
  d = tanim(v, o); if (d.etiket !== 4) return null;
  if (v.getUint8(d.ic) !== 0x40) return null; // MPEG-4 ses (AAC) değil
  const son = d.son; o = d.ic + 13;
  while (o < son) { const t = tanim(v, o); if (t.etiket === 5) return new Uint8Array(v.buffer, v.byteOffset + t.ic, t.son - t.ic).slice(); o = t.son; }
  return null;
}
const ORANLAR = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
function ascOku(asc) {
  let bit = 0; const al = n => { let x = 0; for (let i = 0; i < n; i++) { x = (x << 1) | ((asc[bit >> 3] >> (7 - (bit & 7))) & 1); bit++; } return x; };
  let tur = al(5); if (tur === 31) tur = 32 + al(6);
  const i = al(4); const oran = i === 15 ? al(24) : ORANLAR[i];
  const kanal = al(4);
  return { tur, oran, kanal };
}

/** M4A/MP4 içindeki AAC sesini çıkarır: { asc, oran, kanal, ornekler: [Uint8Array] } ya da null */
export function aacAyikla(tampon) {
  const v = new DataView(tampon);
  const ust = kutular(v, 0, v.byteLength);
  const moov = ust.find(k => k.tur === 'moov'); if (!moov) return null;
  let iz = null;
  for (const trak of kutular(v, moov.ic, moov.son).filter(k => k.tur === 'trak')) {
    const hdlr = yol(v, trak, 'mdia', 'hdlr');
    if (hdlr && ad(v, hdlr.ic + 8) === 'soun') { iz = trak; break; }
  }
  if (!iz) return null;
  const tkhd = bul(v, iz, 'tkhd'); const izNo = tkhd ? v.getUint32(tkhd.ic + (v.getUint8(tkhd.ic) === 1 ? 20 : 12)) : 1;
  const stbl = yol(v, iz, 'mdia', 'minf', 'stbl'); if (!stbl) return null;
  const stsd = bul(v, stbl, 'stsd'); if (!stsd) return null;
  const giris = kutular(v, stsd.ic + 8, stsd.son)[0];
  if (!giris || giris.tur !== 'mp4a') return null;
  const sv = v.getUint16(giris.ic + 8); // QuickTime ses tanımı sürüm 1/2 ise ek alanlar vardır
  const ici = giris.ic + 28 + (sv === 1 ? 16 : sv === 2 ? 36 : 0);
  const esds = kutular(v, ici, giris.son).find(k => k.tur === 'esds') || (() => {
    // bazı dosyalarda mp4a içinde 'wave' kutusu vardır (QuickTime)
    const w = kutular(v, ici, giris.son).find(k => k.tur === 'wave'); return w && bul(v, w, 'esds');
  })();
  if (!esds) return null;
  const asc = ascBul(v, esds); if (!asc || asc.length < 2) return null;
  const bilgi = ascOku(asc);
  if (!bilgi.oran || !bilgi.kanal) return null;
  const ornekler = [];
  const parca = (o, n) => { if (n > 0 && o >= 0 && o + n <= v.byteLength) { ornekler.push(new Uint8Array(tampon, o, n)); return true; } return false; };

  // 1) düz MP4: örnek tablosu
  const stsz = bul(v, stbl, 'stsz'), stsc = bul(v, stbl, 'stsc'), stco = bul(v, stbl, 'stco') || bul(v, stbl, 'co64');
  const adet = stsz ? v.getUint32(stsz.ic + 8) : 0;
  if (adet && stsc && stco) {
    const sabit = v.getUint32(stsz.ic + 4);
    const boy = i => sabit || v.getUint32(stsz.ic + 12 + i * 4);
    const genis = stco.tur === 'co64';
    const yigin = v.getUint32(stco.ic + 4);
    const konum = i => genis ? Number(v.getBigUint64(stco.ic + 8 + i * 8)) : v.getUint32(stco.ic + 8 + i * 4);
    const sc = []; const scN = v.getUint32(stsc.ic + 4);
    for (let i = 0; i < scN; i++) sc.push([v.getUint32(stsc.ic + 8 + i * 12), v.getUint32(stsc.ic + 12 + i * 12)]);
    let s = 0;
    for (let y = 0; y < yigin && s < adet; y++) {
      let kac = 0; for (const [ilk, n] of sc) { if (ilk - 1 <= y) kac = n; else break; }
      let o = konum(y);
      for (let j = 0; j < kac && s < adet; j++, s++) { const n = boy(s); if (!parca(o, n)) { s = adet; break; } o += n; }
    }
  }
  // 2) parçalı MP4 (moof + mdat): Safari'nin kayıtları böyledir
  if (!ornekler.length) {
    let vars = {};
    const trex = (() => { const mvex = bul(v, moov, 'mvex'); return mvex && kutular(v, mvex.ic, mvex.son).find(k => k.tur === 'trex' && v.getUint32(k.ic + 4) === izNo); })();
    if (trex) vars = { boy: v.getUint32(trex.ic + 16) };
    for (const moof of ust.filter(k => k.tur === 'moof')) {
      for (const traf of kutular(v, moof.ic, moof.son).filter(k => k.tur === 'traf')) {
        const tfhd = bul(v, traf, 'tfhd'); if (!tfhd) continue;
        const bf = v.getUint32(tfhd.ic) & 0xffffff;
        if (v.getUint32(tfhd.ic + 4) !== izNo) continue;
        let o = tfhd.ic + 8, taban = moof.bas, varBoy = vars.boy || 0;
        if (bf & 0x1) { taban = Number(v.getBigUint64(o)); o += 8; }
        if (bf & 0x2) o += 4;
        if (bf & 0x8) o += 4;
        if (bf & 0x10) { varBoy = v.getUint32(o); o += 4; }
        let veriO = taban;
        for (const trun of kutular(v, traf.ic, traf.son).filter(k => k.tur === 'trun')) {
          const tf = v.getUint32(trun.ic) & 0xffffff, n = v.getUint32(trun.ic + 4);
          let p = trun.ic + 8;
          if (tf & 0x1) { veriO = taban + v.getInt32(p); p += 4; }
          if (tf & 0x4) p += 4;
          for (let i = 0; i < n; i++) {
            if (tf & 0x100) p += 4;
            let b = varBoy; if (tf & 0x200) { b = v.getUint32(p); p += 4; }
            if (tf & 0x400) p += 4;
            if (tf & 0x800) p += 4;
            if (!parca(veriO, b)) break; // yarım kalmış son dilim
            veriO += b;
          }
        }
      }
    }
  }
  if (!ornekler.length) return null;
  return { asc, oran: bilgi.oran, kanal: bilgi.kanal, ornekler };
}
/** bir AAC çerçevesi 1024 örnektir */
export const aacSure = (a, n) => n * 1024 / a.oran;

/** AAC çerçevelerinden standart (düz) bir M4A dosyası yapar */
export function m4aYap(a, ornekler) {
  const n = ornekler.length, sure = n * 1024;
  const verBoy = ornekler.reduce((t, x) => t + x.length, 0);
  const B = (tur, ...ic) => { const govde = ic.flat(); const boy = 8 + govde.reduce((t, x) => t + x.length, 0); const b = new Uint8Array(8); new DataView(b.buffer).setUint32(0, boy); for (let i = 0; i < 4; i++) b[4 + i] = tur.charCodeAt(i); return [b, ...govde]; };
  const S = (...say) => { const b = new Uint8Array(say.length * 4); const d = new DataView(b.buffer); say.forEach((x, i) => d.setUint32(i * 4, x >>> 0)); return b; };
  const H = (...b) => new Uint8Array(b);
  const yaziB = s => H(...[...s].map(c => c.charCodeAt(0)));
  const desc = (etiket, govde) => H(etiket, govde.length, ...govde);
  const dsi = desc(5, [...a.asc]);
  const dcd = desc(4, [0x40, 0x15, 0, 0, 0, ...S(0), ...S(0), ...dsi]);
  const esd = desc(3, [0, 0, 0, ...dcd, ...desc(6, [2])]);
  const matris = S(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
  const boyutlar = new Uint8Array(n * 4); const bd = new DataView(boyutlar.buffer); ornekler.forEach((x, i) => bd.setUint32(i * 4, x.length));
  const ftyp = B('ftyp', yaziB('M4A '), S(0), yaziB('M4A isommp42'));
  const moovYap = ofs => B('moov',
    B('mvhd', S(0, 0, 0, a.oran, sure, 0x10000), H(1, 0, 0, 0), S(0, 0), matris, S(0, 0, 0, 0, 0, 0, 2)),
    B('trak',
      B('tkhd', S(7, 0, 0, 1, 0, sure, 0, 0), H(0, 0, 0, 0, 1, 0, 0, 0), matris, S(0, 0)),
      B('mdia',
        B('mdhd', S(0, 0, 0, a.oran, sure), H(0x55, 0xc4, 0, 0)),
        B('hdlr', S(0, 0), yaziB('soun'), S(0, 0, 0), yaziB('SoundHandler'), H(0)),
        B('minf',
          B('smhd', S(0, 0)),
          B('dinf', B('dref', S(0, 1), B('url ', S(1)))),
          B('stbl',
            B('stsd', S(0, 1), B('mp4a', H(0, 0, 0, 0, 0, 0, 0, 1), S(0, 0), H(0, a.kanal, 0, 16, 0, 0, 0, 0), S(a.oran * 65536), B('esds', S(0), esd))),
            B('stts', S(0, 1, n, 1024)),
            B('stsc', S(0, 1, 1, n, 1)),
            B('stsz', S(0, 0, n), boyutlar),
            B('stco', S(0, 1, ofs)))))));
  const uz = l => l.reduce((t, x) => t + x.length, 0);
  const ofs = uz(ftyp) + uz(moovYap(0)) + 8;
  const mdatBas = new Uint8Array(8); new DataView(mdatBas.buffer).setUint32(0, 8 + verBoy); mdatBas.set([0x6d, 0x64, 0x61, 0x74], 4);
  return new Blob([...ftyp, ...moovYap(ofs), mdatBas, ...ornekler], { type: 'audio/mp4' });
}

/** Uzun bir M4A'yı yaklaşık `sn` saniyelik M4A parçalara böler: [{ blob, sure }] ya da null */
export function m4aBol(tampon, sn) {
  const a = aacAyikla(tampon); if (!a) return null;
  const her = Math.max(1, Math.round(sn * a.oran / 1024));
  const l = [];
  for (let i = 0; i < a.ornekler.length; i += her) {
    const p = a.ornekler.slice(i, i + her);
    l.push({ blob: m4aYap(a, p), sure: aacSure(a, p.length) });
  }
  return l;
}
/** Birkaç M4A parçasını sesi çözmeden tek M4A'da birleştirir; olmazsa null */
export function m4aBirlestir(tamponlar) {
  let ilk = null; const hepsi = [];
  for (const t of tamponlar) {
    const a = aacAyikla(t); if (!a) return null;
    if (!ilk) ilk = a;
    else if (a.oran !== ilk.oran || a.kanal !== ilk.kanal || a.asc.join() !== ilk.asc.join()) return null;
    for (const x of a.ornekler) hepsi.push(x);
  }
  if (!ilk) return null;
  return { blob: m4aYap(ilk, hepsi), sure: aacSure(ilk, hepsi.length) };
}
