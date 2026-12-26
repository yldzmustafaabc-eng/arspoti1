// Nesneler ayrı iş parçacığında: önce nesne bulunur (kutu), sonra içindeki bir noktadan biçimi çıkarılır (maske).
// İki tarama vardır: ellerin çevresi yakından (küçük eşyalar için), bütün oda seyrek.
let bul = null, ayir = null;
const DEPO = 'https://storage.googleapis.com/mediapipe-models/', MW = 160, MH = 90;
const DISARDA = new Set(['person', 'cat', 'dog', 'bird', 'tie']);
const IRI = new Set(['chair', 'couch', 'bench', 'bed', 'dining table', 'toilet', 'tv', 'refrigerator', 'oven', 'sink', 'car', 'bus', 'train', 'truck', 'boat', 'airplane', 'potted plant', 'bicycle', 'motorcycle', 'horse']);
self.onmessage = async (e) => {
  const d = e.data;
  if (d.tur === 'kur') {
    try {
      const { FilesetResolver, ObjectDetector, InteractiveSegmenter } = await import(d.mp + '/vision_bundle.mjs'), v = await FilesetResolver.forVisionTasks(d.mp + '/wasm');
      bul = await ObjectDetector.createFromOptions(v, { baseOptions: { modelAssetPath: DEPO + 'object_detector/efficientdet_lite2/float16/1/efficientdet_lite2.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: 0.2, maxResults: 12 });
      ayir = await InteractiveSegmenter.createFromOptions(v, { baseOptions: { modelAssetPath: DEPO + 'interactive_segmenter/magic_touch/float32/1/magic_touch.tflite', delegate: 'CPU' }, outputConfidenceMasks: true, outputCategoryMask: false });
      self.postMessage({ tur: 'hazir' });
    } catch (x) { self.postMessage({ tur: 'hata', mesaj: String(x && x.message || x) }); }
    return;
  }
  const t0 = performance.now(), liste = [], bilinen = d.bilinen || [];
  try {
    for (const el of d.eller || []) {
      const en = d.kare.width / d.kare.height, h = Math.min(1, el.r * 2), w = Math.min(1, h / en), x0 = Math.max(0, Math.min(1 - w, el.x - w / 2)), y0 = Math.max(0, Math.min(1 - h, el.y - h / 2));
      const b = await createImageBitmap(d.kare, x0 * d.kare.width, y0 * d.kare.height, w * d.kare.width, h * d.kare.height, { resizeWidth: 448, resizeHeight: 448 });
      tara(b, [x0, y0, w, h], 0.22, d.kisi, bilinen, liste, 2, (n, a) => !IRI.has(n.ad) && a < 0.75 && el.x > n.k[0] - el.r * 0.5 / en && el.x < n.k[2] + el.r * 0.5 / en && el.y > n.k[1] - el.r * 0.5 && el.y < n.k[3] + el.r * 0.5); b.close();
    }
    if (d.tam) tara(d.kare, [0, 0, 1, 1], 0.33, d.kisi, bilinen, liste, 5, (n, a) => a > 0.0015 && a < 0.7);
    d.kare.close(); self.postMessage({ tur: 'sonuc', liste, w: MW, h: MH, ms: performance.now() - t0 }, liste.filter((n) => n.m).map((n) => n.m.buffer));
  } catch (x) { self.postMessage({ tur: 'sonuc', liste: null, mesaj: String(x && x.message || x) }); }
};
function tara(kare, [ox, oy, ow, oh], esik, kisi, bilinen, liste, enCok, uygun) {
  const W = kare.width, H = kare.height; let sayi = 0;
  const kiside = (x, y) => kisi && kisi.m[Math.min(kisi.h - 1, y * kisi.h | 0) * kisi.w + Math.min(kisi.w - 1, x * kisi.w | 0)] > 0.5;
  for (const q of bul.detect(kare).detections) {
    const c = q.categories[0], b = q.boundingBox, i = [b.originX / W, b.originY / H, (b.originX + b.width) / W, (b.originY + b.height) / H], n = { ad: c.categoryName, skor: c.score, k: [ox + i[0] * ow, oy + i[1] * oh, ox + i[2] * ow, oy + i[3] * oh] };
    if (sayi >= enCok || c.score < esik || DISARDA.has(n.ad) || !uygun(n, (i[2] - i[0]) * (i[3] - i[1])) || liste.some((z) => ortak(z.k, n.k) > 0.5)) continue;
    if (oh < 1 && ((i[0] < 0.02 && ox > 0.01) || (i[1] < 0.02 && oy > 0.01) || (i[2] > 0.98 && ox + ow < 0.99) || (i[3] > 0.98 && oy + oh < 0.99))) continue; // yakın karede kesilen büyük nesneyi bütün oda taraması görür
    if (bilinen.some((z) => z.ad === n.ad && ortak(z.k, n.k) > 0.72)) { liste.push({ ...n, m: null }); continue; } // yerinden oynamamış nesnenin biçimi yeniden çıkarılmaz
    const [x0, y0, x1, y1] = n.k; let en = null, enPuan = 0;
    for (const [u, w] of [[0.5, 0.5], [0.5, 0.78], [0.5, 0.25], [0.25, 0.5], [0.75, 0.5]]) {
      const r = ayir.segment(kare, { keypoint: { x: i[0] + (i[2] - i[0]) * u, y: i[1] + (i[3] - i[1]) * w } }), f = r.confidenceMasks[0], a = f.getAsFloat32Array(), m = new Uint8Array(MW * MH); let ic = 0, dis = 0, kutu = 0, kesik = 0;
      for (let j = Math.max(0, oy * MH | 0); j < Math.min(MH, (oy + oh) * MH); j++) for (let s = Math.max(0, ox * MW | 0); s < Math.min(MW, (ox + ow) * MW); s++) {
        const x = (s + 0.5) / MW, y = (j + 0.5) / MH, px = (x - ox) / ow, py = (y - oy) / oh; if (px < 0 || px >= 1 || py < 0 || py >= 1) continue;
        const iceride = x > x0 - 0.012 && x < x1 + 0.012 && y > y0 - 0.02 && y < y1 + 0.02; if (iceride) kutu++;
        if (a[(py * f.height | 0) * f.width + (px * f.width | 0)] < 0.5) continue;
        if (iceride) { m[j * MW + s] = 255; ic++; if (kiside(x, y)) kesik++; } else dis++;
      }
      r.close && r.close();
      const dolu = ic / Math.max(1, kutu), puan = ic < 3 || dolu < 0.06 || ic / (ic + dis) < 0.6 || (oh === 1 && kesik / ic > 0.6) ? 0 : dolu * (ic / (ic + dis)); if (puan > enPuan) { enPuan = puan; en = m; } if (puan > 0.35) break;
    }
    if (en) { sayi++; liste.push({ ...n, m: en }); }
  }
}
function ortak(a, b) { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return 0; const o = w * h; return o / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - o); }
