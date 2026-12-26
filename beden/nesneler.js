// nesneler.js — görülen nesnelerin hafızası. Duran nesne duvar şeritlerini büker; ele alınan ya da üstüne oturulan nesne bedene katılır.
// Saf JS (node ile test edilir). Koordinatlar kamera görüntüsünde 0..1.
export const OTUR = new Set(['chair', 'couch', 'bench', 'bed', 'bicycle', 'motorcycle', 'horse', 'suitcase', 'toilet']);
export const DURAN = new Set([...OTUR, 'dining table', 'potted plant', 'tv', 'refrigerator', 'oven', 'microwave', 'sink', 'car', 'bus', 'train', 'truck', 'boat', 'traffic light', 'stop sign', 'fire hydrant', 'parking meter']);
const ortak = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return 0; const o = w * h; return o / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - o); };
const uz = (a, b) => Math.hypot((a[0] + a[2] - b[0] - b[2]) / 2, (a[1] + a[3] - b[1] - b[3]) / 2);
export class Nesneler {
  constructor() { this.liste = []; this.surum = 0; }
  /** el dolu mu: 0 sol, 1 sağ */
  dolu(el) { return this.liste.some((n) => n.bag && n.bag.e[0] === 15 + el); }
  sifirla() { this.liste = []; this.surum++; }
  get duran() { return this.liste.filter((n) => !n.bag && !n.puan && n.say >= (DURAN.has(n.ad) ? 2 : 5)); }
  get bagli() { return this.liste.filter((n) => n.bag); }
  /** gelen: [{ad, k:[x0,y0,x1,y1], m:Uint8|null}], w,h: maske boyu, lm: o karedeki 33 nokta | null, en: görüntü oranı, ayak: bacaklar kadrajda mı */
  isle(gelen, w, h, lm, en, ayak, t) {
    this.w = w; this.h = h; const kul = new Set();
    for (const g of gelen) {
      let n = null, p = 0; for (const q of this.liste) { if (kul.has(q)) continue; const o = ortak(q.k, g.k), s = o > 0.3 ? o + (q.ad === g.ad ? 0.3 : 0) : q.ad === g.ad && q.bag && uz(q.k, g.k) < 0.5 ? 0.1 : 0; if (s > p) { p = s; n = q; } }
      if (!n) { if (!g.m) continue; n = { ad: g.ad, say: 0, puan: 0, bag: null, k: g.k, m: g.m }; this.liste.push(n); }
      kul.add(n); n.say++; n.son = t; n.k = g.k; if (g.m) n.m = g.m;
      const e = lm && n.m ? this._temas(n, lm, en, ayak) : null; n.puan = Math.max(0, Math.min(3, n.puan + (e ? 1 : -1)));
      if (e && n.puan >= 2) n.bag = { e, x: this._x(e, lm), y: this._y(e, lm) }; else if (n.puan === 0) n.bag = null;
    }
    const kisi = lm && [Math.min(lm[11].x, lm[12].x, lm[23].x, lm[24].x) - 0.03, lm[0].y - 0.08, Math.max(lm[11].x, lm[12].x, lm[23].x, lm[24].x) + 0.03, Math.min(1, Math.max(lm[27].y, lm[28].y))];
    this.liste = this.liste.filter((n) => { if (kul.has(n)) return true; if (n.bag) return t - n.son < 3500; const kap = kisi ? ustuste(n.k, kisi) : 0; if (kap > 0.25) { n.son = Math.max(n.son, t - 3000); return true; } return t - n.son < 5000; });
    this.surum++;
  }
  _x(e, lm) { return e.reduce((s, i) => s + lm[i].x, 0) / e.length; }
  _y(e, lm) { return e.reduce((s, i) => s + lm[i].y, 0) / e.length; }
  _temas(n, lm, en, ayak) { // bağlandığı eklemler ya da null
    const sr = Math.max(0.05, Math.hypot((lm[11].x - lm[12].x) * en, lm[11].y - lm[12].y), Math.hypot((lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2 * en, (lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2) * 0.68), [x0, y0, x1, y1] = n.k;
    if (OTUR.has(n.ad)) {
      const kx = (lm[23].x + lm[24].x) / 2, ky = (lm[23].y + lm[24].y) / 2, govde = ky - (lm[11].y + lm[12].y) / 2, uyluk = Math.min(lm[25].y - lm[23].y, lm[26].y - lm[24].y);
      if (ayak && kx > x0 - 0.02 && kx < x1 + 0.02 && ky > y0 && ky < y1 && uyluk < 0.62 * govde) return [23, 24];
    }
    if (DURAN.has(n.ad)) return null;
    let en1 = 1e9, el = null; for (const e of [[15, 17, 19], [16, 18, 20]]) { if ((lm[e[0]].visibility ?? 1) < 0.4) continue; const x = this._x(e, lm), y = this._y(e, lm); for (let j = 0; j < this.h; j += 2) for (let i = 0; i < this.w; i += 2) if (n.m[j * this.w + i]) { const d = Math.hypot(((i + 0.5) / this.w - x) * en, (j + 0.5) / this.h - y); if (d < en1) { en1 = d; el = e; } } }
    if (el) { const x = this._x(el, lm), y = this._y(el, lm), p = 0.2 * sr; if (en1 < 1.4 * sr && x > x0 - p / en && x < x1 + p / en && y > y0 - p && y < y1 + p) return el; } // ince sap maskede görünmeyebilir: el nesnenin kutusundaysa temas sayılır
    return en1 < (n.bag ? 0.8 : 0.4) * sr ? el : null; // tutulan nesne kolay kolay bırakılmış sayılmaz
  }
}
function ustuste(a, b) { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w <= 0 || h <= 0 ? 0 : w * h / ((a[2] - a[0]) * (a[3] - a[1])); }
