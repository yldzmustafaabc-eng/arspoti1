// Vücut takibi ayrı iş parçacığında: çizim takibi beklemez, lifler akıcı kalır.
let p = null;
self.onmessage = async (e) => {
  const d = e.data;
  if (d.tur === 'kur') {
    try {
      const { FilesetResolver, PoseLandmarker } = await import(d.mp + '/vision_bundle.mjs');
      const v = await FilesetResolver.forVisionTasks(d.mp + '/wasm');
      p = await PoseLandmarker.createFromOptions(v, d.op); self.postMessage({ tur: 'hazir' });
    } catch (x) { self.postMessage({ tur: 'hata', mesaj: String(x && x.message || x) }); }
    return;
  }
  try {
    let lm = null, m = null, w = 0, h = 0;
    p.detectForVideo(d.kare, d.t, (r) => { const k = r.segmentationMasks && r.segmentationMasks[0]; if (r.landmarks && r.landmarks[0] && k) { lm = r.landmarks[0].map(q => ({ x: q.x, y: q.y, visibility: q.visibility })); m = Float32Array.from(k.getAsFloat32Array()); w = k.width; h = k.height; } });
    d.kare.close(); self.postMessage({ tur: 'sonuc', lm, m, w, h }, m ? [m.buffer] : []);
  } catch (x) { self.postMessage({ tur: 'sonuc', lm: null, mesaj: String(x && x.message || x) }); }
};
