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
