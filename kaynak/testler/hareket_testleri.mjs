// Tüm vücut hareketlerinin testi: node hareket_testleri.mjs
import { Hareket } from '../../beden/hareket.js';
const S = 0.35;
function kos(ad, adimlar, bekle, fps, tutuyor = false) {
  const m = new Hareket(), dt = 1000 / fps, o = []; let t = 0, durdu = false;
  for (const [ms, x, kol = 0, com = 0, cap = 0, ac = 0] of adimlar) { const n = Math.round(ms / dt);
    for (let k = 1; k <= n; k++) { const al = (v) => Array.isArray(v) ? v[0] + (v[1] - v[0]) * k / n : v, X = al(x) * S + (Math.random() - .5) * .006, K = al(kol), C = al(com), Q = al(cap), A = al(ac);
      const P = new Float32Array(66), g = new Float32Array(33).fill(1), ko = (i, dx, y) => { P[i * 2] = X + dx * S; P[i * 2 + 1] = y * S + (Math.random() - .5) * .006; }, d = C * 1.35;
      ko(0, 0, 2.1 - d); ko(11, -.5, 1.5 - d); ko(12, .5, 1.5 - d); ko(23, -.3, 0 - d); ko(24, .3, 0 - d); ko(27, -.3, -2.1); ko(28, .3, -2.1); const bx = .8 - 1.05 * Q + 1.1 * A, byy = -.4 - d + K * 3.4 + (Q + A * 1.4) * 1.3; ko(15, -bx, byy); ko(16, bx, byy);
      m.guncelle(P, g, S, t, tutuyor, durdu); if (m.olay) { o.push(m.olay); if (m.olay === 'dur') durdu = true; if (m.olay === 'basla') durdu = false; } t += dt; } }
  const ok = o.join() === bekle; console.log(ok ? 'OK  ' : 'FAIL', `[${fps}]`, ad, o.join() || '-'); return ok;
}
let h = true;
for (const fps of [10, 20, 30]) { const k = (a, b, c, d) => { h = kos(a, b, c, fps, d) && h; };
  k('hareketsiz duruş', [[3000, 0]], '');
  k('hafif sallanma', [[1000, 0], [500, [0, .4]], [500, [.4, -.3]], [500, [-.3, .2]]], '');
  k('sağa bir adım', [[1500, 0], [600, [0, 1.6]], [1000, 1.6]], 'sonraki');
  k('uzun yürüyüş tek geçiş', [[1500, 0], [1500, [0, 4]], [1000, 4]], 'sonraki');
  k('sağa adım, sonra sola', [[1500, 0], [600, [0, 1.6]], [1200, 1.6], [600, [1.6, 0]], [800, 0]], 'sonraki,onceki');
  k('iki ayrı adım', [[1500, 0], [600, [0, 1.6]], [1200, 1.6], [600, [1.6, 3.2]], [800, 3.2]], 'sonraki,sonraki');
  k('kollar yukarı: bir kez favori', [[1500, 0], [500, 0, [0, 1]], [2000, 0, 1], [500, 0, [1, 0]]], 'favori');
  k('kısa kol kaldırma sayılmaz', [[1500, 0], [300, 0, [0, 1]], [100, 0, 1], [300, 0, [1, 0]]], '');
  k('çömel, kalk: bir kez bırak', [[2000, 0], [600, 0, 0, [0, 1]], [1200, 0, 0, 1], [600, 0, 0, [1, 0]], [800, 0]], 'birak');
  k('çapraz: durur', [[1500, 0], [500, 0, 0, 0, [0, 1]], [1500, 0, 0, 0, 1], [500, 0, 0, 0, [1, 0]], [800, 0]], 'dur');
  k('çapraz, sonra yana aç: durur ve başlar', [[1500, 0], [500, 0, 0, 0, [0, 1]], [900, 0, 0, 0, 1], [500, 0, 0, 0, [1, 0]], [900, 0], [500, 0, 0, 0, 0, [0, 1]], [900, 0, 0, 0, 0, 1], [500, 0, 0, 0, 0, [1, 0]]], 'dur,basla');
  k('çalarken kolları açmak bir şey yapmaz', [[1500, 0], [500, 0, 0, 0, 0, [0, 1]], [900, 0, 0, 0, 0, 1], [500, 0, 0, 0, 0, [1, 0]]], '');
  k('küre eldeyken çapraz yine durdurur', [[1500, 0], [500, 0, 0, 0, [0, 1]], [900, 0, 0, 0, 1]], 'dur', true);
  k('küre eldeyken adım sayılmaz', [[1500, 0], [600, [0, 1.6]], [800, 1.6]], '', true);
}
console.log(h ? 'TÜM TESTLER GEÇTİ' : 'BAZI TESTLER BAŞARISIZ'); process.exit(h ? 0 : 1);
