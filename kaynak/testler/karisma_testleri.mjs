// Bütün hareketler bir arada: her hareket yalnız kendi komutunu vermeli, günlük hareketler hiçbir şey yapmamalı.  Çalıştır: node kaynak/testler/karisma_testleri.mjs
import { Etkilesim } from '../../beden/etkilesim.js?v=1';
import { Hareket, Carpi, Kalp, Cerceve } from '../../beden/hareket.js?v=1';
const S = .4, r = (a) => (Math.random() - .5) * a; let kotu = {}, top = 0;
// eller × S, omuz ortasına göre; e: dirsekler elle verilirse
const A = [[-.65, -1.5], [.65, -1.5]], c = (x, y) => [[-x, y], [x, y]];
const dirsek = (g, h, v) => { if (v) return [g * v[0], v[1]]; const o = [g * .5, 0], d = [h[0] - o[0], h[1] - o[1]], L = Math.min(1.42, Math.hypot(...d) || .01), k = Math.sqrt(Math.max(0, .72 * .72 - L * L / 4)), u = [d[0] / Math.hypot(...d), d[1] / Math.hypot(...d)], n = [-u[1], u[0]], s = n[0] * g + (n[1] < 0 ? .4 : -.4) > 0 ? 1 : -1; return [o[0] + u[0] * L / 2 + n[0] * k * s, o[1] + u[1] * L / 2 + n[1] * k * s]; };
function kos(adimlar, fps, ev, bas = {}) {
  const E = new Etkilesim(.5), H = new Hareket(), X = new Carpi(), K = new Kalp(), C = new Cerceve(), g = new Float32Array(33).fill(1), dt = 1000 / fps, d = { durdu: false, hiz: 1, fav: false, ...bas }, o = [], hiz = .85 + Math.random() * .35, buy = .93 + Math.random() * .14; let t = 0, L = A[0], R = A[1], V = null, cx = 0;
  for (const [ms, l, sg, v, kx] of [[900, ...A], ...adimlar, [700, ...A], [500, ...A]]) { const l0 = L, r0 = R, v0 = V, c0 = cx, N = Math.max(1, Math.round(ms * hiz / dt)), l1 = [l[0] * buy, l[1] * buy], r1 = [sg[0] * buy, sg[1] * buy];
    for (let k = 1; k <= N; k++) { const u = k / N, w = u * u * (3 - 2 * u), z = (a, b) => a.map((q, i) => q + (b[i] - q) * w + r(.05)); L = z(l0, l1); R = z(r0, r1); cx = c0 + ((kx ?? 0) - c0) * w; t += dt;
      const P = new Float32Array(66), y = (i, p) => { P[i * 2] = p[0] * S + cx + r(.01); P[i * 2 + 1] = p[1] * S + r(.01); }; y(0, [0, .62]); y(11, [-.5, 0]); y(12, [.5, 0]); y(23, [-.33, -1.45]); y(24, [.33, -1.45]); const vv = w > .5 ? v : v0; y(13, dirsek(-1, L, vv)); y(14, dirsek(1, R, vv)); for (const i of [15, 17, 19]) y(i, L); for (const i of [16, 18, 20]) y(i, R);
      if (ev) { K.guncelle(P, S, g, t); if (K.olay) o.push('BAŞLA'); continue; }
      C.guncelle(P, S, g, t); if (C.olay) o.push('çerçeve'); X.guncelle(P, S, g, t); if (X.olay) { o.push('çıkış'); return o.join(); }
      const el = (h) => ({ x: h[0] * S + cx, y: h[1] * S, g: 1 }); E.guncelle(X.aday || (C.aday && !E.tutuyor) ? null : { sol: el(L), sag: el(R) }, { x: cx, y: -.55 * S }, S, t, d);
      if (E.olay && !/tuttu|birakti/.test(E.olay)) { o.push(E.olay); if (E.olay === 'dur') d.durdu = true; if (E.olay === 'basla') d.durdu = false; if (E.olay === 'kes') d.hiz = 2; if (E.olay === 'bastir') d.hiz = .5; if (E.olay === 'birles') d.hiz = 1; if (E.olay === 'favori') d.fav = true; if (E.olay === 'birak') d.fav = false; }
      const h = H.guncelle(cx, S, t, E.tutuyor || E.tekEl || E.yakinlik > .75 || X.aday); const ho = typeof h === 'string' ? h : h && h.olay; if (ho) o.push(ho); }
    L = l1; R = r1; V = v; }
  return o.join();
}
const kalp = [[-.18, 1.35], [.18, 1.35], [.85, .6]], tut = [[400, ...c(1.25, -.55)], [400, ...c(.72, -.55)], [400, ...c(.72, -.55)]];
const L = [ // ad, adımlar, beklenen (deneyim), beklenen (ana ekran), başlangıç
  ['balerin (yandan açarak)', [[500, ...c(1.5, .1)], [500, ...kalp], [1700, ...kalp], [500, ...c(1.5, .1)]], '', 'BAŞLA'],
  ['balerin (önden kaldırarak)', [[700, ...kalp], [1700, ...kalp]], null, 'BAŞLA'],
  ['balerin, üç kez dene', [0, 1, 2].flatMap(() => [[450, ...c(1.5, .1)], [450, ...kalp], [600, ...kalp], [450, ...c(1.5, .1)], [400, ...A]]), '', null],
  ['balerin, eller biraz ayrık', [[500, ...c(1.5, .1)], [500, [-.4, 1.25], [.4, 1.25], [1.0, .55]], [1800, [-.4, 1.25], [.4, 1.25], [1.0, .55]]], '', 'BAŞLA'],
  ['kısa el kaldırma', [[500, ...c(1.5, .1)], [400, ...kalp], [250, ...kalp], [400, ...c(1.5, .1)]], '', ''],
  ['çerçeve', [[600, ...c(.12, 1.1)], [150, ...c(.12, 1.1)], [550, ...c(1.4, 1.1)], [650, ...c(1.4, -1.05)], [550, ...c(.12, -1.05)], [200, ...c(.12, -1.05)]], 'çerçeve', null],
  ['çarpı', [[600, [.35, .05], [-.35, .05], [.6, -.75]], [1900, [.35, .05], [-.35, .05], [.6, -.75]]], 'çıkış', ''],
  ['ses aç', [...tut, [600, ...c(1.1, -.55)], [500, ...c(1.1, -.55)]], '', ''], ['ses kıs', [...tut, [500, ...c(.45, -.55)], [500, ...c(.45, -.55)]], '', ''],
  ['ez', [...tut, [500, ...c(.12, -.55)], [900, ...c(.12, -.55)]], 'dur', ''], ['taşı aç', [[400, ...c(.8, -.55)], [500, ...c(.2, -.55)], [500, ...c(.2, -.55)], [500, ...c(1, -.55)], [500, ...c(1, -.55)]], 'basla', '', { durdu: true }],
  ['favori', [...tut, [700, ...c(.72, 1.3)], [700, ...c(.72, 1.3)], [600, ...c(1.5, .2)]], 'favori', ''], ['favoriden çıkar', [...tut, [700, ...c(.72, 1.3)], [700, ...c(.72, 1.3)], [600, ...c(1.5, .2)]], 'birak', '', { fav: true }],
  ['kes', [[500, A[0], [.7, .7]], [300, A[0], [.05, .75]], [330, A[0], [.05, -1.6]]], 'kes', ''], ['kes, sol el', [[500, [-.7, .7], A[1]], [300, [-.05, .75], A[1]], [330, [-.05, -1.6], A[1]]], 'kes', ''],
  ['kes, yandan', [[500, A[0], [1.45, -.5]], [250, A[0], [1.45, -.5]], [380, A[0], [-1.0, -.55]], [400, A[0], [-1.0, -.55]], [250, A[0], [-.6, -1.6]]], 'kes', ''],
  ['bastır', [[500, A[0], [.7, .7]], [400, A[0], [.05, .6]], [900, A[0], [.05, -.6]], [500, A[0], [.05, -.62]], [400, A[0], [1.2, -.7]]], 'bastir', ''],
  ['birleştir', [...tut, [500, ...c(.35, -.55)], [500, ...c(.35, -.55)]], 'birles', '', { hiz: 2 }],
  ['adım', [[450, ...A, null, .62], [900, ...A, null, .62], [500, ...A, null, 0]], null, ''],
  ['dik durma', [[5000, ...A]], '', ''], ['kolları kavuşturma', [[600, [.35, -.72], [-.35, -.62], [.65, -.75]], [3000, [.35, -.72], [-.35, -.62], [.65, -.75]]], '', ''],
  ['başını kaşıma', [[500, A[0], [.25, .8]], [1500, A[0], [.3, .85]]], '', ''], ['el sallama', [[500, A[0], [1, .5]], ...[0, 1, 2, 3].flatMap(() => [[230, A[0], [1.4, .5]], [230, A[0], [.8, .5]]])], '', ''],
  ['alkış', [[400, ...c(.3, -.3)], ...[0, 1, 2, 3, 4].flatMap(() => [[130, ...c(.08, -.3)], [130, ...c(.35, -.3)]])], '', ''], ['eller cebe / bele', [[500, [-.5, -1.25], [.5, -1.25], [.95, -.75]], [2500, [-.5, -1.25], [.5, -1.25], [.95, -.75]]], '', ''],
  ['gerinme, kollar yukarı açık', [[600, ...c(1.5, .3)], [600, ...c(.8, 1.4)], [1500, ...c(.8, 1.4)], [600, ...c(1.5, .3)]], '', ''], ['kollar yana, iki kez', [0, 1].flatMap(() => [[600, ...c(1.85, 0)], [600, ...c(1.85, 0)], [600, ...A]]), '', ''],
  ['kolları çevirme', [0, 1, 2].flatMap(() => [[350, ...c(1.7, .4)], [300, ...c(.7, 1.5)], [350, ...c(1.7, .2)], [350, ...c(.75, -1.3)]]), '', ''],
];
for (const [ad, y, oy, ev, b] of L) for (const fps of [12, 20, 30]) for (let q = 0; q < 12; q++) for (const [m, bek] of [['deneyim', oy], ['ana ekran', ev]]) { if (bek === null || bek === undefined) continue; top++; const o = kos(y, fps, m !== 'deneyim', b); if (o !== bek) { const k = `${m} | ${ad} | beklenen "${bek}" çıkan "${o}"`; kotu[k] = (kotu[k] || 0) + 1; } }
const n = Object.values(kotu).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(kotu).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(4), k); console.log(`${top} denemede ${n} hata`);
