// cizim.js — hareketlerin nasıl yapıldığını gösteren çizimler. Odadaki figürle aynı dil: siyah beden, turkuaz eller, turuncu küre.
const NS = 'http://www.w3.org/2000/svg', BEDEN = 'var(--beden, #17141c)', EL = '#00a5b8', KURE = [214, 84, 52], MAVI = [44, 110, 214], TAS = [120, 116, 126], YAPRAK = '#e0a21b';
const yu = (u) => u * u * (3 - 2 * u), ara = (a, b, u) => a + (b - a) * u;
// kol: [dirsek x, y, el x, y] (0..100; beden ortası 50). k: küre {x, y, a: yarı en, b: yarı boy, bol: bölünme, yap: yaprak, tas, mavi, gor}
const A = [30, 60, 30, 78], T = [27, 55, 37, 58], K = { x: 50, y: 58, a: 13, b: 13, bol: 0, yap: 0, tas: 0, mavi: 0, gor: 1 };
const s = (t, l, r, k = {}, o = {}) => ({ t, l, r: r || l.map((v, i) => (i % 2 ? v : 100 - v)), k: { ...K, ...k }, dx: 0, ac: 0, ...o });
const DIK = [34, 60, 34, 78];
export const HAREKETLER = {
  ses: { poz: 1.9, k: [s(0, T), s(.6, [27, 54, 42, 58], 0, { a: 8.5, b: 16 }), s(1.0, [27, 54, 42, 58], 0, { a: 8.5, b: 16 }), s(1.8, [20, 50, 27, 58], 0, { a: 23, b: 10 }), s(2.5, [20, 50, 27, 58], 0, { a: 23, b: 10 }), s(3.2, T)] },
  ez: { poz: 1.1, k: [s(0, T), s(.7, [25, 56, 45, 58], 0, { a: 5.5, b: 9, tas: 1 }), s(1.6, [25, 56, 45, 58], 0, { a: 5.5, b: 9, tas: 1 }), s(2.2, [22, 53, 32, 58], 0, { a: 17, b: 13 }), s(3.2, T)] },
  kaldir: { poz: 1.4, k: [s(0, T), s(.9, [22, 30, 37, 0], 0, { y: 0, yap: 1 }), s(2.4, [22, 30, 37, 0], 0, { y: 0, yap: 1 }), s(3.3, T, 0, { yap: 1 }), s(4.2, T, 0, { yap: 0 })] },
  kes: { poz: 1.55, k: [s(0, DIK, [76, 34, 52, 24]), s(.7, DIK, [76, 34, 52, 24]), s(1.0, DIK, [74, 58, 52, 80], { bol: 1 }), s(2.4, DIK, [74, 58, 54, 80], { bol: 1 }), s(3.2, DIK, [76, 34, 52, 24])] },
  bastir: { poz: 2.2, k: [s(0, DIK, [76, 38, 53, 36]), s(.4, DIK, [76, 38, 53, 36]), s(1.8, DIK, [76, 50, 53, 53], { a: 20, b: 6.5, y: 63 }), s(2.6, DIK, [76, 50, 53, 53], { a: 20, b: 6.5, y: 63 }), s(3.3, DIK, [76, 38, 53, 36])] },
  adim: { poz: 1.0, hayalet: 1, kutu: '-4 6 108 112', k: [s(0, DIK, 0, {}, { dx: -16 }), s(.5, DIK, 0, {}, { dx: -16 }), s(1.0, DIK, 0, { mavi: .6 }, { dx: 8, ac: 1 }), s(1.4, DIK, 0, { mavi: 1 }, { dx: 17 }), s(2.8, DIK, 0, { mavi: 1 }, { dx: 17 }), s(3.3, DIK, 0, {}, { dx: -16 })] },
  carpi: { poz: 1.4, el: .42, k: [s(0, DIK), s(.8, [32, 64, 63, 42], 0, { gor: 0 }), s(2.8, [32, 64, 63, 42], 0, { gor: 0 }), s(3.4, DIK)] },
  cerceve: { poz: 2.3, iz: .5, k: [s(0, DIK), s(.5, [24, 27, 47, 10], 0, { gor: 0 }), s(1.05, [23, 30, 13, 10], 0, { gor: 0 }), s(1.75, [21, 56, 13, 72], 0, { gor: 0 }), s(2.3, [26, 64, 47, 72], 0, { gor: 0 }), s(3.2, [26, 64, 47, 72], 0, { gor: 0 }), s(3.8, DIK)] },
  kalp: { poz: 1.6, egri: 1, kutu: '0 -20 100 138', k: [s(0, DIK, 0, { gor: 0 }), s(.35, DIK, 0, { gor: 0 }), s(1.3, [21, 22, 46, -4], 0, { gor: 0 }), s(3.1, [21, 22, 46, -4], 0, { gor: 0 }), s(3.9, DIK, 0, { gor: 0 })] },
};
/** bir hareketin t anındaki duruşu: kollar, küre, gövde kayması (çizim de, ana ekrandaki karakter de bunu kullanır) */
export function durum(ad, t) {
  const L = HAREKETLER[ad].k; t = Math.max(0, Math.min(L[L.length - 1].t, t)); let i = 0; while (i < L.length - 2 && L[i + 1].t <= t) i++; const p = L[i], q = L[i + 1], u = yu(Math.max(0, Math.min(1, (t - p.t) / (q.t - p.t)))), n = (a, b) => ara(a, b, u), k = {}; for (const z in p.k) k[z] = n(p.k[z], q.k[z]);
  return { k, dx: n(p.dx, q.dx), ac: n(p.ac, q.ac), l: p.l.map((v, z) => n(v, q.l[z])), r: p.r.map((v, z) => n(v, q.r[z])) };
}
const yeni = (ad, o, ic) => { const e = document.createElementNS(NS, ad); for (const k in o) if (String(o[k]).startsWith('var(')) e.style[k] = o[k]; else e.setAttribute(k, o[k]); ic && ic.append(e); return e; };
export class Cizim {
  constructor(yer, ad) {
    this.ad = ad; this.h = HAREKETLER[ad]; this.sure = this.h.k[this.h.k.length - 1].t; const v = this.svg = yeni('svg', { viewBox: this.h.kutu || '-4 -18 108 101', 'aria-hidden': 'true' }); yer.prepend(v);
    if (this.h.hayalet) { const g = yeni('g', { opacity: .16, transform: 'translate(-16 0)' }, v); this._beden(g); yeni('path', { d: 'M37 42 L34 60 L34 78 M63 42 L66 60 L66 78 M45 76 L43 113 M55 76 L57 113', fill: 'none', stroke: BEDEN, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); }
    this.g = yeni('g', {}, v); const cz = (g, r, w = 8) => yeni('path', { fill: 'none', stroke: r, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    this.bacak = cz(this.g, this.h.kutu ? BEDEN : 'none', 9); this._beden(this.g);
    this.yap = yeni('g', {}, this.g); for (let i = 0; i < 9; i++) yeni('ellipse', { rx: 3.6, ry: 6.2, fill: YAPRAK }, this.yap);
    if (this.h.iz) this.izC = [cz(this.g, EL, 2.6), cz(this.g, EL, 2.6)]; this.k1 = yeni('ellipse', {}, this.g); this.k2 = yeni('ellipse', {}, this.g); this.kol = []; this.el = []; this.ara = []; for (const z of [0, 1]) { this.ara[z] = cz(this.g, 'var(--kontur, #f4f1f4)', 12.5); this.kol[z] = cz(this.g, BEDEN); this.el[z] = cz(this.g, EL); } /* açık kontur: kol gövdenin önünde seçilsin */ this.ciz(this.h.poz, 0);
  }
  _beden(g) { yeni('circle', { cx: 50, cy: 21, r: 10.5, fill: BEDEN }, g); yeni('path', { d: 'M40 42 H60 L57 76 H43 Z', fill: BEDEN, stroke: BEDEN, 'stroke-width': 9, 'stroke-linejoin': 'round' }, g); }
  /** t: saniye, dolu: 0..1 renk koldan yukarı tırmanır */
  ciz(t, dolu = 0) {
    const d0 = durum(this.ad, t), k = d0.k;
    this.g.setAttribute('transform', `translate(${d0.dx.toFixed(2)} 0)`); const ac = d0.ac * 9; this.bacak.setAttribute('d', `M45 76 L${43 - ac} 113 M55 76 L${57 + ac} 113`);
    [[37, d0.l], [63, d0.r]].forEach(([ox, a], z) => {
      const e = [a[0], a[1]], h = [a[2], a[3]], N = 24, P = [];
      for (let j = 0; j <= N; j++) { const w = j / N; if (this.h.egri) { const cx = 2 * e[0] - (ox + h[0]) / 2, cy = 2 * e[1] - (42 + h[1]) / 2, m = 1 - w; P.push([m * m * ox + 2 * m * w * cx + w * w * h[0], m * m * 42 + 2 * m * w * cy + w * w * h[1]]); } else P.push(w < .5 ? [ara(ox, e[0], w * 2), ara(42, e[1], w * 2)] : [ara(e[0], h[0], w * 2 - 1), ara(e[1], h[1], w * 2 - 1)]); }
      const d = (l) => 'M' + l.map((c) => c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join('L'), bas = Math.round(N * (1 - Math.max(this.h.el || .24, dolu))); this.kol[z].setAttribute('d', d(P)); this.ara[z].setAttribute('d', d(P.slice(5))); this.el[z].setAttribute('d', d(P.slice(Math.min(N - 1, bas))));
    });
    if (this.izC) { const son = Math.min(t, 3.2), A2 = [[], []]; for (let q = this.h.iz; q <= son + 1e-6; q += 0.05) { const w = durum(this.ad, q); A2[0].push(w.l); A2[1].push(w.r); } this.izC.forEach((c, z) => { c.setAttribute('d', A2[z].length ? 'M' + A2[z].map((w) => w[2].toFixed(1) + ' ' + w[3].toFixed(1)).join('L') : ''); c.setAttribute('opacity', t > 3.2 ? Math.max(0, 1 - (t - 3.2) / 0.5) : 1); }); }
    const rk = KURE.map((c, z) => Math.round(ara(ara(c, MAVI[z], k.mavi), TAS[z], k.tas))), kr = `rgb(${rk})`, r = 1 - .28 * k.bol;
    [this.k1, this.k2].forEach((m, z) => { const y = z ? 1 : -1; m.setAttribute('cx', k.x + y * 13 * k.bol); m.setAttribute('cy', k.y); m.setAttribute('rx', Math.max(0, k.a * r * k.gor)); m.setAttribute('ry', Math.max(0, k.b * (1 - .12 * k.bol) * k.gor)); m.setAttribute('fill', kr); });
    [...this.yap.children].forEach((m, z) => { const a = z / 9 * Math.PI * 2, R = 9 + 7 * k.yap; m.setAttribute('transform', `translate(${k.x + Math.sin(a) * R} ${k.y - Math.cos(a) * R}) rotate(${a * 57.3})`); }); this.yap.setAttribute('opacity', k.yap > .02 ? 1 : 0);
  }
}
