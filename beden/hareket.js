// hareket.js — yana adım: elleri küreyle meşgul değilken şarkıyı değiştirir. Saf JS (node ile test edilir).
export const HAREKET = { adim: 0.85, adimMs: 100, durgun: 0.55, beklemeMs: 700 };
export class Hareket {
  constructor(a = {}) { this.a = { ...HAREKET, ...a }; this.sifirla(); }
  sifirla() { this.cap = null; this.yerles = false; this._x = 0; this._t = 0; this._v = 0; this._ad = null; this._ilk = null; this._son = -1e9; this.olay = null; }
  /** cx: kalça ortası, S: omuz genişliği, mesgul: eller kürede */
  guncelle(cx, S, t, mesgul) {
    const a = this.a; this.olay = null;
    if (this.cap === null || t - this._t > 700) { this.sifirla(); this.cap = cx; this._x = cx; this._t = t; this._ilk = t; return this; }
    const dt = Math.max(0.005, (t - this._t) / 1000); this._t = t;
    this._v += ((cx - this._x) / dt / S - this._v) * Math.min(1, dt * 9); this._x = cx; const v = Math.abs(this._v);
    if (mesgul) { this.cap = cx; this.yerles = false; this._ad = null; return this; }
    // tek kesintisiz yürüyüş tek geçiş sayılır; durunca yeni yer başlangıç olur
    if (this.yerles) { this.cap = cx; if (v < a.durgun) this.yerles = false; return this; }
    const dx = (cx - this.cap) / S;
    if (Math.abs(dx) > a.adim) { this._ad ??= t; if (t - this._ad >= a.adimMs && t - this._son > a.beklemeMs && t - this._ilk > 800) { this._ad = null; this.yerles = true; this.cap = cx; this._son = t; this.olay = dx > 0 ? 'sonraki' : 'onceki'; return this; } } else this._ad = null;
    if (v < 0.3) this.cap += (cx - this.cap) * Math.min(1, dt / 4); // yavaş kaymayı unut
    return this;
  }
}
// Carpi — çıkış: kollar göğsün önünde çarpı yapılıp tutulur. Kavuşturulmuş (yatay) kollar sayılmaz.
export const CARPI = { tutMs: 1300, kayipMs: 250, gorunur: 0.3, ters: 0.15, dik: 0.22 };
export class Carpi {
  constructor(a = {}) { this.a = { ...CARPI, ...a }; this.sifirla(); }
  sifirla() { this.dolma = 0; this.aday = false; this.olay = false; this._bas = null; this._son = -1e9; this._bitti = true; }
  /** P: 33 nokta [x,y,…] (yukarı +), aynalı: sol el normalde solda; S: omuz genişliği; gor: görünürlük */
  guncelle(P, S, gor, t) {
    const a = this.a; this.olay = false; const X = (i) => P[i * 2], Y = (i) => P[i * 2 + 1];
    const yon = X(11) <= X(12) ? 1 : -1, omuz = (Y(11) + Y(12)) / 2, var_ = Math.min(gor[15], gor[16]) > a.gorunur && Math.min(gor[13], gor[14]) > a.gorunur;
    const kol = (d, b) => [X(b) - X(d), Y(b) - Y(d)], k1 = kol(13, 15), k2 = kol(14, 16), L = Math.hypot(...k1) * Math.hypot(...k2) + 1e-6, aci = Math.acos(Math.max(-1, Math.min(1, (k1[0] * k2[0] + k1[1] * k2[1]) / L))) * 57.3;
    const carpi = var_ && (X(15) - X(16)) * yon > a.ters * S && k1[1] > a.dik * S && k2[1] > a.dik * S && aci > 45 && aci < 150 && Math.min(Y(15), Y(16)) > omuz - 1.1 * S && Math.max(Y(15), Y(16)) < omuz + 1.3 * S && kesisir(P);
    if (carpi) { this._son = t; if (!this._bitti) this._bas ??= t; } else if (t - this._son > a.kayipMs) { this._bas = null; this._bitti = false; }
    this.aday = t - this._son <= a.kayipMs; this.dolma = this._bas === null ? 0 : Math.min(1, (t - this._bas) / a.tutMs);
    if (this.dolma >= 1) { this.olay = true; this._bas = null; this._bitti = true; }
    return this;
  }
}
function kesisir(P) { // iki önkol (dirsek → parmak) birbirini kesiyor mu
  const n = (i) => [P[i * 2], P[i * 2 + 1]], a = n(13), c = n(14), u = (d, w) => [w[0] + (w[0] - d[0]) * 0.35, w[1] + (w[1] - d[1]) * 0.35], b = u(a, n(15)), d = u(c, n(16)), y = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return y(a, b, c) * y(a, b, d) < 0 && y(c, d, a) * y(c, d, b) < 0;
}
// Kalp — başlatma: iki el başın üstünde birleşir, dirsekler dışa açık kalır (balerin duruşu). Yalnız ana ekranda dinlenir.
export const KALP = { tutMs: 1100, kayipMs: 300, yukari: 0.45, yakin: 1.0, dirsek: 0.75 };
export class Kalp {
  constructor(a = {}) { this.a = { ...KALP, ...a }; this.sifirla(); }
  sifirla() { this.dolma = 0; this.aday = false; this.olay = false; this._bas = null; this._son = -1e9; this._bitti = false; } // kişi kadraja bu duruşla girse de sayılır
  guncelle(P, S, gor, t) {
    const a = this.a; this.olay = false; const X = (i) => P[i * 2], Y = (i) => P[i * 2 + 1], o = (f, l) => l.reduce((n, i) => n + f(i), 0) / l.length, L = [15, 17, 19], R = [16, 18, 20];
    const lx = o(X, L), ly = o(Y, L), rx = o(X, R), ry = o(Y, R), uc = Math.min(Math.hypot(X(19) - X(20), Y(19) - Y(20)), Math.hypot(lx - rx, ly - ry)), omuz = (Y(11) + Y(12)) / 2;
    const kalp = Math.min(gor[13], gor[14]) > 0.4 && Math.min(gor[11], gor[12]) > 0.4 && Math.min(ly, ry) > Y(0) + a.yukari * S && uc < a.yakin * S && Math.abs(X(13) - X(14)) > a.dirsek * S && Math.abs(X(13) - X(14)) > Math.abs(lx - rx) + 0.35 * S && Math.min(Y(13), Y(14)) > omuz - 0.05 * S && Math.abs((lx + rx) / 2 - X(0)) < 0.6 * S;
    if (kalp) { this._son = t; if (!this._bitti) this._bas ??= t; } else if (t - this._son > a.kayipMs) { this._bas = null; this._bitti = false; }
    this.aday = t - this._son <= a.kayipMs; this.dolma = this._bas === null ? 0 : Math.min(1, (t - this._bas) / a.tutMs);
    if (this.dolma >= 1) { this.olay = true; this._bas = null; this._bitti = true; }
    return this;
  }
}
