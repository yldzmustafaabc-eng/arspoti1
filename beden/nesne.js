// Nesneler ayrı iş parçacığında: önce nesne bulunur (kutu), sonra dokunulan noktadan biçimi çıkarılır (maske).
let bul = null, ayir = null;
const DEPO = 'https://storage.googleapis.com/mediapipe-models/', MW = 160, MH = 90;
const DISARDA = new Set(['person', 'cat', 'dog', 'bird']);
self.onmessage = async (e) => {
  const d = e.data;
  if (d.tur === 'kur') {
    try {
      const { FilesetResolver, ObjectDetector, InteractiveSegmenter } = await import(d.mp + '/vision_bundle.mjs'), v = await FilesetResolver.forVisionTasks(d.mp + '/wasm');
      bul = await ObjectDetector.createFromOptions(v, { baseOptions: { modelAssetPath: DEPO + 'object_detector/efficientdet_lite2/float16/1/efficientdet_lite2.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: 0.3, maxResults: 12 });
      ayir = await InteractiveSegmenter.createFromOptions(v, { baseOptions: { modelAssetPath: DEPO + 'interactive_segmenter/magic_touch/float32/1/magic_touch.tflite', delegate: 'CPU' }, outputConfidenceMasks: true, outputCategoryMask: false });
      self.postMessage({ tur: 'hazir' });
    } catch (x) { self.postMessage({ tur: 'hata', mesaj: String(x && x.message || x) }); }
    return;
  }
  const t0 = performance.now(), W = d.kare.width, H = d.kare.height, liste = [], aktar = [];
  try {
    const bulunan = bul.detect(d.kare).detections.map((q) => ({ ad: q.categories[0].categoryName, skor: q.categories[0].score, k: [q.boundingBox.originX / W, q.boundingBox.originY / H, (q.boundingBox.originX + q.boundingBox.width) / W, (q.boundingBox.originY + q.boundingBox.height) / H] }));
    for (const n of bulunan) {
      const [x0, y0, x1, y1] = n.k, alan = (x1 - x0) * (y1 - y0);
      if (DISARDA.has(n.ad) || alan < 0.0015 || alan > 0.7 || liste.length >= 5) continue;
      if (liste.some((q) => ortak(q.k, n.k) > 0.6)) continue;
      // bilinen, yerinden oynamamış nesnenin biçimi yeniden çıkarılmaz
      if ((d.bilinen || []).some((q) => q.ad === n.ad && ortak(q.k, n.k) > 0.72)) { liste.push({ ...n, m: null }); continue; }
      let en = null, enPuan = 0;
      for (const [u, w] of [[0.5, 0.5], [0.5, 0.78], [0.5, 0.25], [0.25, 0.5], [0.75, 0.5]]) {
        const px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * w; if (d.kisi && d.kisi.m[(py * d.kisi.h | 0) * d.kisi.w + (px * d.kisi.w | 0)] > 0.5) continue; // nokta kişinin üstüne düşerse kişi ayrılır, nesne değil
        const r = ayir.segment(d.kare, { keypoint: { x: px, y: py } }), c = r.confidenceMasks[0], a = c.getAsFloat32Array(), m = new Uint8Array(MW * MH); let ic = 0, dis = 0, kutu = 0;
        for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
          const x = (i + 0.5) / MW, y = (j + 0.5) / MH, iceride = x > x0 - 0.02 && x < x1 + 0.02 && y > y0 - 0.03 && y < y1 + 0.03; if (iceride) kutu++;
          if (a[(y * c.height | 0) * c.width + (x * c.width | 0)] < 0.5) continue; if (d.kisi && d.kisi.m[(y * d.kisi.h | 0) * d.kisi.w + (x * d.kisi.w | 0)] > 0.5) continue;
          if (iceride) { m[j * MW + i] = 255; ic++; } else dis++;
        }
        r.close && r.close(); const dolu = ic / Math.max(1, kutu), puan = dolu < 0.06 || ic / (ic + dis) < 0.6 ? 0 : dolu * (ic / (ic + dis)); if (puan > enPuan) { enPuan = puan; en = m; } if (puan > 0.35) break;
      }
      if (en) { liste.push({ ...n, m: en }); aktar.push(en.buffer); }
    }
    d.kare.close(); self.postMessage({ tur: 'sonuc', liste, w: MW, h: MH, ms: performance.now() - t0 }, aktar);
  } catch (x) { self.postMessage({ tur: 'sonuc', liste: null, mesaj: String(x && x.message || x) }); }
};
function ortak(a, b) { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return 0; const o = w * h; return o / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - o); }
