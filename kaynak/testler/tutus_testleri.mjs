// Küre tutma motorunun testi: node tutus_testleri.mjs
import { Tutus } from '../../beden/tutus.js';
const S = 0.35, C = { x: 0, y: 0.2 }, R = 0.72 * S;
function kos(ad, adimlar, bekle, fps, gurultu = 0.004) {
  const m = new Tutus(0.5); let t = 0; const dt = 1000 / fps, olay = []; let tut = null, i = 0;
  const rnd = () => (((i = (i * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) - 0.5) * 2 * gurultu;
  for (const [ms, a, y, g = 1] of adimlar) {
    const n = Math.max(1, Math.round(ms / dt));
    for (let k = 1; k <= n; k++) { const u = k / n, al = (v) => Array.isArray(v) ? v[0] + (v[1] - v[0]) * u : v;
      const h = al(a) * S / 2, yy = C.y + al(y) * S;
      m.guncelle(g ? { sol: { x: -h + rnd(), y: yy + rnd(), g }, sag: { x: h + rnd(), y: yy + rnd(), g } } : null, C, S, t); if (m.olay) olay.push(m.olay); t += dt; }
    if (m.tutuyor) tut = m.ses;
  }
  const ok = bekle(m, olay, tut); console.log(ok ? 'OK  ' : 'FAIL', `[${fps}]`, ad, m.ses.toFixed(2), olay.join(',')); return ok;
}
let hepsi = true; const T = 2 * 0.72; // kürenin çapı (× S)
for (const fps of [10, 20, 30]) {
  const k = (ad, a, b) => { hepsi = kos(ad, a, b, fps) && hepsi; };
  k('kollar aşağıda: tutmaz', [[2000, 1.4, -1.3]], (m, o) => !o.length && m.ses === 0.5);
  k('tut, hareketsiz: ses sabit', [[1500, T, 0]], (m, o) => o[0] === 'tuttu' && Math.abs(m.ses - 0.5) < 0.03);
  k('sıkıştır: kısılır', [[600, T, 0], [1000, [T, 0.7], 0]], (m) => m.tutuyor && m.ses < 0.15);
  k('çek: açılır', [[600, T, 0], [1000, [T, 2.3], 0]], (m) => m.tutuyor && m.ses > 0.9);
  k('sıkıştır, sonra kolları indir: ses kalır', [[600, T, 0], [800, [T, 1.0], 0], [600, 1.0, 0], [450, [1.0, 1.5], [0, -1.6]], [800, 1.5, -1.6]], (m, o) => o.join() === 'tuttu,birakti' && Math.abs(m.ses - 0.27) < 0.08);
  k('uca dayanınca geri dönüş hemen etkiler', [[600, T, 0], [1200, [T, 3.4], 0], [500, [3.4, 2.8], 0]], (m) => m.ses < 0.8);
  k('el kısa süre kaybolursa bırakmaz', [[700, T, 0], [250, T, 0, 0], [300, T, 0]], (m, o) => o.join() === 'tuttu');
  k('kolları yanlara açıp geçmek tutmaz', [[500, 4, 0], [400, 4, [0, 1.8]]], (m, o) => !o.length);
}
console.log(hepsi ? 'TÜM TESTLER GEÇTİ' : 'BAZI TESTLER BAŞARISIZ'); process.exit(hepsi ? 0 : 1);
