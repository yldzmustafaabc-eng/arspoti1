// hareket.js — tüm vücut hareketleri: yana adım, kolları kaldırma, çömelme. Saf JS (node ile test edilir).
export const HAREKET = {
  adim: 0.85, adimMs: 100, durgun: 0.55,       // yana adım (× S), yerleşme hızı (S/sn)
  kolMs: 450, comelMs: 350, comelOran: 0.74, kalkOran: 0.88, enAzBoy: 3.0,
  caprazPay: 0.2, caprazMs: 450, acikBoy: 2.9, acikMs: 350, // kolları çaprazla = dur, yana aç = başla
  beklemeMs: 700, gorunur: 0.4,
};
export class Hareket {
  constructor(a = {}) { this.a = { ...HAREKET, ...a }; this.sifirla(); }
  sifirla() { this.cap = null; this.yerles = false; this._x = 0; this._t = 0; this._v = 0; this._ad = null; this._kol = null; this._com = null; this._cap = null; this._acik = null; this.kapan = 0; this.acil = 0; this.kolKilit = false; this.comKilit = false; this.taban = 0; this._ilk = null; this._son = -1e9; this.sarj = 0; this.comel = 0; this.olay = null; }
  /** P: 33 noktanın dünya konumu [x,y,...] (y yukarı), g: görünürlük, S: omuz genişliği, tutuyor: küre elde mi */
  guncelle(P, g, S, t, tutuyor, durdu = false) {
    const a = this.a, y = (i) => P[i * 2 + 1], x = (i) => P[i * 2]; this.olay = null; this.sarj = 0; this.comel = 0; this.kapan = 0; this.acil = 0;
    const cx = (x(23) + x(24)) / 2;
    if (this.cap === null || t - this._t > 700) { this.sifirla(); this.cap = cx; this._x = cx; this._t = t; this._ilk = t; return this; }
    const dt = Math.max(0.005, (t - this._t) / 1000); this._t = t;
    this._v += ((cx - this._x) / dt / S - this._v) * Math.min(1, dt * 9); this._x = cx; const v = Math.abs(this._v);
    const serbest = t - this._son > a.beklemeMs && t - this._ilk > 800;

    // çömelme: baş-ayak bileği boyu, ayaktaki boya göre
    const ayakVar = g[27] > a.gorunur && g[28] > a.gorunur, boy = (y(0) - (y(27) + y(28)) / 2) / S;
    let oran = 1;
    if (ayakVar) { if (boy > this.taban) this.taban += (boy - this.taban) * Math.min(1, dt * 5); else if (!this.comKilit && boy > this.taban * 0.9) this.taban += (boy - this.taban) * dt * 0.1; oran = boy / Math.max(a.enAzBoy, this.taban); }
    this.comel = Math.max(0, Math.min(1, (0.95 - oran) / 0.25));
    if (oran > a.kalkOran) this.comKilit = false;
    // kollar yukarıda: iki bilek de başın üstünde
    const omuz = (y(11) + y(12)) / 2, bas = y(0) + 0.15 * S, el = g[15] > a.gorunur && g[16] > a.gorunur, yukari = el && y(15) > bas && y(16) > bas;
    if (!el || (y(15) < omuz && y(16) < omuz)) this.kolKilit = false;

    // kollar göğüste çapraz: bilekler yer değiştirmiş (kişi kameraya dönükken)
    const by = (y(15) + y(16)) / 2, onde = x(12) - x(11) > 0.3 * S, gogus = by < omuz + 0.35 * S && by > omuz - 1.35 * S;
    this.capraz = el && onde && gogus && x(15) - x(16) > a.caprazPay * S;
    if (this.capraz && !durdu) { this._cap ??= t; this.kapan = Math.min(1, (t - this._cap) / a.caprazMs); if (this.kapan >= 1 && serbest) { this._cap = null; return this._ol('dur', t); } } else this._cap = null;
    // kollar yana açık (yalnız durmuşken anlamlı)
    const acik = el && onde && durdu && x(16) - x(15) > a.acikBoy * S && Math.abs(y(15) - omuz) < 0.8 * S && Math.abs(y(16) - omuz) < 0.8 * S;
    if (acik) { this._acik ??= t; this.acil = Math.min(1, (t - this._acik) / a.acikMs); if (this.acil >= 1 && serbest) { this._acik = null; return this._ol('basla', t); } } else this._acik = null;

    if (tutuyor) { this.cap = cx; this.yerles = false; this._ad = this._kol = this._com = null; return this; }
    if (yukari && !this.kolKilit) { this._kol ??= t; this.sarj = Math.min(1, (t - this._kol) / a.kolMs); if (this.sarj >= 1 && serbest) { this.kolKilit = true; this._kol = null; return this._ol('favori', t); } } else this._kol = null;
    if (ayakVar && oran < a.comelOran && !this.comKilit && !yukari) { this._com ??= t; if (t - this._com >= a.comelMs && serbest) { this.comKilit = true; this._com = null; return this._ol('birak', t); } } else this._com = null;

    // yana adım: tek kesintisiz yürüyüş tek geçiş sayılır; durunca yeni yer başlangıç olur
    if (this.yerles) { this.cap = cx; if (v < a.durgun) this.yerles = false; return this; }
    const dx = (cx - this.cap) / S;
    if (Math.abs(dx) > a.adim && oran > 0.8) { this._ad ??= t; if (t - this._ad >= a.adimMs && serbest) { this._ad = null; this.yerles = true; this.cap = cx; return this._ol(dx > 0 ? 'sonraki' : 'onceki', t); } } else this._ad = null;
    if (v < 0.3) this.cap += (cx - this.cap) * Math.min(1, dt / 4); // yavaş kaymayı unut
    return this;
  }
  _ol(o, t) { this.olay = o; this._son = t; return this; }
}
