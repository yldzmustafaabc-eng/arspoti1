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
export const KALP = { tutMs: 900, kayipMs: 300, yukari: 0.3, yakin: 1.25, dirsek: 0.7 };
export class Kalp {
  constructor(a = {}) { this.a = { ...KALP, ...a }; this.sifirla(); }
  sifirla() { this.dolma = 0; this.aday = false; this.olay = false; this._bas = null; this._son = -1e9; this._bitti = false; } // kişi kadraja bu duruşla girse de sayılır
  guncelle(P, S, gor, t) {
    const a = this.a; this.olay = false; const X = (i) => P[i * 2], Y = (i) => P[i * 2 + 1], o = (f, l) => l.reduce((n, i) => n + f(i), 0) / l.length, L = [15, 17, 19], R = [16, 18, 20];
    const lx = o(X, L), ly = o(Y, L), rx = o(X, R), ry = o(Y, R), uc = Math.min(Math.hypot(X(19) - X(20), Y(19) - Y(20)), Math.hypot(lx - rx, ly - ry)), omuz = (Y(11) + Y(12)) / 2;
    // yakında duran kişinin elleri kadrajın üstünden çıkar: o zaman ellerin tahmini yeri ve dirsekler yeter (P'de kadrajın üst kenarı 1'dir)
    const cik = (ly > 0.93 || gor[15] < 0.35) && (ry > 0.93 || gor[16] < 0.35); this.cik = cik; const da = Math.abs(X(13) - X(14)), ea = Math.abs(lx - rx);
    const omuzlar = Math.min(gor[11], gor[12]) > 0.4 && Math.min(Y(13), Y(14)) > omuz - (cik ? 0 : 0.05) * S && Math.abs((lx + rx) / 2 - X(0)) < (cik ? 0.9 : 0.6) * S && da > a.dirsek * S;
    const kalp = omuzlar && (cik ? Math.min(ly, ry) > Y(0) && uc < 2.1 * S && da > ea - 0.15 * S : Math.min(gor[13], gor[14]) > 0.3 && Math.min(ly, ry) > Y(0) + a.yukari * S && uc < a.yakin * S && da > ea + 0.12 * S);
    // dolum bir karelik aksamada sıfırlanmaz, yavaşça geri iner
    const dt = Math.min(200, t - (this._t ?? t)); this._t = t; this.olcu = [(Math.min(ly, ry) - Y(0)) / S, uc / S, Math.abs(X(13) - X(14)) / S];
    if (kalp) { this._son = t; if (!this._bitti) this.dolma = Math.min(1, this.dolma + dt / a.tutMs); } else { this.dolma = Math.max(0, this.dolma - dt / 500); if (t - this._son > a.kayipMs) this._bitti = false; }
    this.aday = t - this._son <= a.kayipMs; if (this.dolma >= 1) { this.olay = true; this.dolma = 0; this._bitti = true; }
    return this;
  }
}
// Cerceve — tam ekran: havada büyük bir dikdörtgen çizilir. İki elle (üstte birleşik başla, yanlara, aşağı, altta birleş) ya da tek elle.
// Çizilen yolun kendi kutusunun kenarlarını izlemesine ve dört kenarı da kaplamasına bakılır.
export const CERCEVE = { sure: 5600, enAz: 900, gen: [1.5, 5], yuk: [1.0, 4], kenar: 0.2, bekle: 2500 };
export class Cerceve {
  constructor(a = {}) { this.a = { ...CERCEVE, ...a }; this.sifirla(); }
  sifirla() { this.aday = false; this.olay = false; this.iz = [[], []]; this._son = -1e9; this._bak = 0; }
  guncelle(P, S, gor, t) {
    const a = this.a, ox = (P[22] + P[24]) / 2, oy = (P[23] + P[25]) / 2; this.olay = false; // yollar omuz ortasına göre tutulur
    [[15, 17, 19], [16, 18, 20]].forEach((e, i) => { const L = this.iz[i]; if (gor[e[0]] > 0.3) { const x = (P[e[0] * 2] + P[e[1] * 2] + P[e[2] * 2] - 3 * ox) / 3 / S, y = (P[e[0] * 2 + 1] + P[e[1] * 2 + 1] + P[e[2] * 2 + 1] - 3 * oy) / 3 / S; L.push([t, x, y]); } while (L.length && t - L[0][0] > a.sure) L.shift(); });
    if (t - this._bak < 60) return this; this._bak = t; this.aday = false; if (t - this._son < a.bekle) return this;
    for (let sure = a.enAz; sure <= a.sure; sure += 200) {
      for (const k of [[0, 1], [0], [1]]) { const s = this._olc(k, t - sure, k.length); if (s === 4) { this.olay = true; this._son = t; this.aday = false; this.iz = [[], []]; return this; } if (s === 3 && k.length === 2) this.aday = true; }
    }
    return this;
  }
  _olc(k, t0, el) { // 4: dikdörtgen tamam, 3: üst ve iki yan çizildi, 0: değil
    const a = this.a, N = []; let yol = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const i of k) { const L = this.iz[i]; let o = null, var_ = 0; for (const q of L) { if (q[0] < t0) continue; var_++; if (o) { const d = Math.hypot(q[1] - o[1], q[2] - o[2]), n = Math.min(40, Math.ceil(d / 0.08)); if (d < 0.09) continue; yol += d; for (let j = 1; j <= n; j++) N.push([o[1] + (q[1] - o[1]) * j / n, o[2] + (q[2] - o[2]) * j / n]); } o = q; } if (var_ < 5) return 0; }
    for (const [x, y] of N) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const W = x1 - x0, H = y1 - y0; if (W < a.gen[0] || W > a.gen[1] || H < a.yuk[0] || H > a.yuk[1]) return 0;
    if (y1 < 0.3 || y0 > -0.3) return 0; // çerçeve omuzların üstünden başlar, altına iner
    const cev = 2 * (W + H); if (yol > cev * 1.45) return 0;
    const B = [0, 0, 0, 0].map(() => new Set()), e = a.kenar, bin = (u) => Math.max(0, Math.min(5, u * 6 | 0)); let icte = 0;
    for (const [x, y] of N) { const u = (x - x0) / W, v = (y - y0) / H; let ok = false; if (v > 1 - e) { B[0].add(bin(u)); ok = true; } if (v < e) { B[1].add(bin(u)); ok = true; } if (u < e) { B[2].add(bin(v)); ok = true; } if (u > 1 - e) { B[3].add(bin(v)); ok = true; } if (!ok) icte++; }
    if (icte / N.length > 0.1) return 0;
    const kose = (sx, sy) => { let m = 1; for (const [x, y] of N) { const u = (x - x0) / W, v = (y - y0) / H; m = Math.min(m, Math.max(sx ? 1 - u : u, sy ? 1 - v : v)); } return m < 0.115; }; const ustK = kose(0, 1) && kose(1, 1); if (!ustK) return 0;
    const ust = B[0].size >= 5, yan = B[2].size >= 5 && B[3].size >= 5, alt = B[1].size >= 5; if (ust && yan && alt && yol > cev * 0.8 && kose(0, 0) && kose(1, 0)) return 4; return el === 2 && ust && yan ? 3 : 0;
  }
}
