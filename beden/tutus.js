// tutus.js — küreyi iki elle tutma, sıkıştırma ve çekme. Saf JS (node ile test edilir).
// Birimler: dünya birimi; S = omuz genişliği. Bütün eşikler S ile ölçeklenir, uzaklıktan etkilenmez.
export const AYAR = {
  yaricap: 0.6,         // kürenin dinlenme yarıçapı (× S)
  dikeyPay: 1.15,       // tutmak için el, küre merkezine dikeyde bu kadar yakın olmalı (× yarıçap)
  yakinMin: 0.45, yakinMax: 2.0, // elin merkeze yatay uzaklığı (× yarıçap)
  tutmaMs: 220,         // eller bu kadar durunca küre tutulur
  sesKazanc: 0.6,       // eller 1 S açılınca/kapanınca sesin değişimi
  oluBolge: 0.05,       // titremeyi yutan küçük boşluk (× S)
  birakDikey: 1.55,      // el merkezden bu kadar uzaklaşınca bırakılır (× yarıçap)
  dusmeHizi: 0.9,       // eller bu hızla inerken ses donar (S / sn)
  dusmeBoyu: 0.4,       // eller bu kadar alçalınca ses donar (× S)
  geriAlMs: 450,        // bırakırken oluşan kaymayı geri al
  kayipMs: 400, beklemeMs: 450, gorunur: 0.45,
};
const sinir = (v, a, b) => Math.max(a, Math.min(b, v));

export class Tutus {
  constructor(ses = 0.5, ayar = {}) { this.a = { ...AYAR, ...ayar }; this.ses = ses; this.tutuyor = false; this.yakinlik = 0; this._aday = null; this._gecmis = []; this._sonBirak = -1e9; this._sonGorulme = -1e9; this._ref = null; this.olay = null; this.aralik = 0; }
  /** eller: {sol:{x,y,g}, sag:{x,y,g}} ya da null; merkez: kürenin yuvası {x,y}; S: omuz genişliği */
  guncelle(eller, merkez, S, t) {
    const a = this.a, R = a.yaricap * S; this.olay = null;
    const var_ = eller && eller.sol.g > a.gorunur && eller.sag.g > a.gorunur;
    if (!var_) {
      this._aday = null; this.yakinlik = 0;
      if (this.tutuyor && t - this._sonGorulme > a.kayipMs) this._birak(t);
      return this;
    }
    this._sonGorulme = t;
    let { sol, sag } = eller; if (sol.x > sag.x) [sol, sag] = [sag, sol];
    const d = Math.hypot(sag.x - sol.x, sag.y - sol.y); this.aralik = d;
    const ortaY = (sol.y + sag.y) / 2;
    const el = (e, yon) => { const dx = (e.x - merkez.x) * yon / R, dy = Math.abs(e.y - merkez.y) / R; return { dx, dy, tamam: dx > a.yakinMin && dx < a.yakinMax && dy < a.dikeyPay }; };
    const l = el(sol, -1), r = el(sag, 1);

    const dv = this._yOnce ? Math.abs(ortaY - this._yOnce.y) / S / Math.max(0.01, (t - this._yOnce.t) / 1000) : 0; this._yOnce = { y: ortaY, t };
    this._dv = (this._dv || 0) * 0.6 + dv * 0.4; // eller geçip gidiyorsa (kol kaldırma) tutma sayma
    if (!this.tutuyor) {
      const uzak = (e) => sinir(1 - Math.max(0, Math.hypot(Math.max(0, Math.abs(e.dx) - 1), Math.max(0, e.dy - 0.5)) / 1.4), 0, 1);
      this.yakinlik = Math.min(uzak(l), uzak(r));
      if (l.tamam && r.tamam && this._dv < 1.4 && t - this._sonBirak > a.beklemeMs) {
        if (this._aday === null) this._aday = t;
        else if (t - this._aday >= a.tutmaMs) {
          this.tutuyor = true; this._ilkSes = this.ses; this._aday = null; this._ref = { d, ses: this.ses, y: ortaY, t }; this._gecmis = [{ t, ses: this.ses, y: ortaY }]; this.olay = 'tuttu';
        }
      } else this._aday = null;
      return this;
    }

    this.yakinlik = 1;
    if (Math.abs(sol.y - merkez.y) > a.birakDikey * R || Math.abs(sag.y - merkez.y) > a.birakDikey * R) { this._birak(t); return this; }
    // eller hızla iniyorsa (bırakma hareketi) sesi oynatma
    const g = this._gecmis; let eski = g[0]; for (const k of g) if (t - k.t >= 120) eski = k;
    const hiz = (eski.y - ortaY) / S / Math.max(0.05, (t - eski.t) / 1000);
    if (hiz > a.dusmeHizi || merkez.y - ortaY > a.dusmeBoyu * S) { this._ref = { d, ses: this.ses, y: ortaY, t }; }
    else {
      let f = (d - this._ref.d) / S; f = Math.abs(f) < a.oluBolge ? 0 : f - Math.sign(f) * a.oluBolge;
      const h = this._ref.ses + f * a.sesKazanc; this.ses = sinir(h, 0, 1);
      // uca dayandıysa referansı kaydır: yön değişince ses hemen tepki versin
      if (h > 1 || h < 0) this._ref = { ...this._ref, d: d - Math.sign(f) * a.oluBolge * S, ses: this.ses };
    }
    g.push({ t, ses: this.ses, y: ortaY }); while (g.length > 2 && t - g[0].t > 800) g.shift();
    return this;
  }
  /** tutmayı sayma: ses tutmadan önceki hâline döner */
  iptal(t) { if (!this.tutuyor) { this._aday = null; return; } this.ses = this._ilkSes; this.tutuyor = false; this._ref = null; this._gecmis = []; this._sonBirak = t; this.yakinlik = 0; }
  _birak(t) {
    let k = this._gecmis[0]; for (const x of this._gecmis) if (this._gecmis[this._gecmis.length - 1].t - x.t >= this.a.geriAlMs) k = x;
    if (k) this.ses = k.ses;
    this.tutuyor = false; this._ref = null; this._gecmis = []; this._sonBirak = t; this.yakinlik = 0; this.olay = 'birakti';
  }
}
