// Cihazda çalışan Whisper (yazıya çevirme) işçisi. Model bir kez indirilir, tarayıcı önbelleğinde kalır.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
env.allowLocalModels = false;
let pipe = null;
const DTYPE = {
  hizli: { webgpu: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, wasm: 'q8' },
  dengeli: { webgpu: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, wasm: 'q8' },
  dogru: { webgpu: { encoder_model: 'q4', decoder_model_merged: 'q4' }, wasm: 'q8' },
};
self.onmessage = async ev => {
  const m = ev.data;
  try {
    if (m.tip === 'yukle') {
      const dosyalar = new Map();
      pipe = await pipeline('automatic-speech-recognition', m.model, {
        device: m.cihaz,
        dtype: m.cihaz === 'webgpu' && m.f16 && m.anahtar !== 'dogru' ? { encoder_model: 'fp16', decoder_model_merged: 'q4' } : DTYPE[m.anahtar][m.cihaz],
        progress_callback: p => {
          if (p.status === 'progress' && p.total) {
            dosyalar.set(p.file, [p.loaded, p.total]);
            let a = 0, b = 0; dosyalar.forEach(([x, y]) => { a += x; b += y; });
            self.postMessage({ no: m.no, tip: 'indirme', oran: b ? a / b * 100 : 0 });
          }
        },
      });
      self.postMessage({ no: m.no, tip: 'tamam' });
    } else if (m.tip === 'cevir') {
      const ayar = { language: 'turkish', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true, no_repeat_ngram_size: 4, ...(m.secenek || {}) }; // aynı öbeği döngüye girip tekrarlamasın // zaman damgası açık olmazsa uzun seste son kısım atlanıyor
      let sonuc;
      try { sonuc = await pipe(m.ses, ayar); }
      catch (e) {
        // bazı sessiz/bozuk kesitlerde kütüphane zaman damgasıyla hata verir: zaman damgasız bir kez daha dene
        try { sonuc = await pipe(m.ses, { ...ayar, return_timestamps: false }); }
        catch (e2) { self.postMessage({ no: m.no, tip: 'tamam', metin: '', atlandi: String(e && e.message || e) }); return; }
      }
      self.postMessage({ no: m.no, tip: 'tamam', metin: Array.isArray(sonuc) ? sonuc.map(x => x.text).join(' ') : sonuc.text });
    }
  } catch (e) {
    self.postMessage({ no: m.no, tip: 'hata', mesaj: String(e && e.message || e) });
  }
};
