// etkilesim.js — küreyle etkileşim: iki elle tutma (ses, dur/başla, favori, birleştirme), tek elle kesme ve bastırma.
// Saf JS (node ile test edilir). Uzunluklar S (omuz genişliği) ile ölçeklenir.
// Üç kural: 1) tutunca ilk belirgin hareket türüne kilitlenir, 2) yeni komut için önce küre bırakılır, 3) geri dönüşsüz komutlar dolarak gerçekleşir.
export const AYAR = {
  yaricap: 0.6, dikeyPay: 1.15, yakinMin: 0.45, yakinMax: 2.0, tutmaMs: 220, gorunur: 0.45, kayipMs: 400, bosMs: 250,
  sesEsik: 0.2, kaldirEsik: 0.42,   // kilitlenme eşikleri (× S)
  ez: 0.5, cekBoy: 1.1, dolMs: 420,                  // eller bu kadar yaklaşınca küre ezilir
  kaldirBoy: 0.95, acBoy: 0.55, birlesBoy: 0.45,
  gecMs: 1300, basMs: 330,                            // bu sürede geçip çıkan el keser; bu kadar duran el bastırır
};
const sinir = (v, a, b) => Math.max(a, Math.min(b, v));

export class Etkilesim {
  constructor(ses = 0.5, a = {}) {
    this.a = { ...AYAR, ...a }; this.ses = ses; this.tutuyor = false; this.mod = null; this.olay = null; this.dolma = 0; this.dolTur = ''; this.aralik = 0; this.yakinlik = 0; this.bas = 0; this.tekEl = false; this.hazirEl = [false, false];
    this._aday = null; this._bos = -1e9; this._bosBas = null; this._hazir = true; this._gor = -1e9; this._g = []; this._t = 0; this._ref = null; this._dv = 0; this._yo = null; this._tek = [{}, {}];
  }
  /** eller: {sol,sag:{x,y,g}} | null; C: kürenin yuvası; d: {durdu, hiz, fav} */
  guncelle(eller, C, S, t, d) {
    const a = this.a, R = a.yaricap * S, dt = Math.min(0.1, Math.max(0.001, (t - this._t) / 1000)); this._t = t; this.olay = null; this.tekEl = false; this.hazirEl[0] = this.hazirEl[1] = false; // hazirEl: el kürenin üstünde, kesmeye/bastırmaya hazır
    const gorunen = eller && eller.sol.g > a.gorunur && eller.sag.g > a.gorunur;
    let sol, sag; if (eller) { sol = eller.sol; sag = eller.sag; if (gorunen && sol.x > sag.x) [sol, sag] = [sag, sol]; }
    if (this.tutuyor) { if (gorunen) { this._gor = t; this._tutarken(sol, sag, S, R, t, dt, d); } else if (this.mod === 'kaldir' && this._B > 0.5 && t - this._gor < 1300) { this.dolma = Math.min(1, this.dolma + dt * 1000 / a.dolMs); if (this.dolma >= 1) { this.olay = d.fav ? 'birak' : 'favori'; this.mod = 'bitti'; this.dolma = 0; this._tepe = this._B; this._favT = t; this._yeniden = true; } } // eller kadrajın üstüne çıktı: kaldırma sürüyor
      else if (t - this._gor > a.kayipMs) this._birak(t); return this; }
    this.dolma = Math.max(0, this.dolma - dt * 5); this.mod = null; this.yakinlik = 0;
    if (gorunen) this._tutmayaCalis(sol, sag, C, S, R, t, d); else { this._aday = null; this._bosla(t, true); }
    if (!this.tutuyor && eller) this._tekEller([eller.sol, eller.sag], C, S, R, t, dt, d); else if (!eller) { this._tek = [{}, {}]; this.bas = Math.max(0, this.bas - dt * 4); }
    return this;
  }
  _bosla(t, uzakta) { if (this._hazir) return; if (uzakta) { this._bosBas ??= t; if (t - this._bosBas > this.a.bosMs) this._hazir = true; } else this._bosBas = null; }
  _tutmayaCalis(sol, sag, C, S, R, t, d) {
    const a = this.a, aralik = Math.hypot(sag.x - sol.x, sag.y - sol.y), oy = (sol.y + sag.y) / 2; this.aralik = aralik;
    const dv = this._yo && t > this._yo.t ? Math.abs(oy - this._yo.y) / S / ((t - this._yo.t) / 1000) : 0; this._yo = { y: oy, t }; this._dv = this._dv * 0.6 + dv * 0.4;
    const el = (e, y) => { const dx = (e.x - C.x) * y / R, dy = Math.abs(e.y - C.y) / R; return { dx, dy, tamam: dx > (d.durdu ? 0.2 : a.yakinMin) && dx < a.yakinMax && dy < a.dikeyPay }; }, l = el(sol, -1), r = el(sag, 1);
    const uz = (e) => sinir(1 - Math.hypot(Math.max(0, Math.abs(e.dx) - 1), Math.max(0, e.dy - 0.5)) / 1.4, 0, 1); this.yakinlik = this._hazir ? Math.min(uz(l), uz(r)) : 0;
    const kutuda = l.tamam && r.tamam;
    if (kutuda) { this._kutu ??= t; this._kutuSon = t; if (Math.abs(oy - C.y) < 0.6 * R) this._kutuDar = Math.min(this._kutuDar ?? 9, aralik / S); }
    else if (this._kutu != null) { // durmadan, tek harekette alıp kaldırma da sayılır
      if (this._hazir && !d.durdu && this._kutuSon - this._kutu >= 80 && t - this._kutuSon < 450 && oy > C.y + 0.72 * S && aralik < 2.6 * S && aralik > 0.85 * S && this._kutuDar < 1.75) { this._kutuDar = 9; this._kutu = null; this.tutuyor = true; this.mod = 'kaldir'; this._aday = null; this._gor = t; this.dolma = 0; this._ref = { d: aralik, y: C.y, ses: this.ses }; this._g = []; this._tepe = 0; this._B = 0; this.bas = 0; this._tek = [{}, {}]; this.olay = 'tuttu'; return; }
      if (t - this._kutuSon > 450) { this._kutu = null; this._kutuDar = 9; }
    }
    this._bosla(t, !kutuda);
    // tutma süresi titremede sıfırlanmaz, yavaşça azalır
    const gec = Math.min(120, this._tt ? t - this._tt : 0); this._tt = t; if (!kutuda || !this._hazir) this._tutMs = 0; else this._tutMs = Math.max(0, (this._tutMs || 0) + (this._dv > 1.4 ? -gec : gec));
    if (this._tutMs >= a.tutmaMs) { this._tutMs = 0; this.tutuyor = true; this.mod = null; this._aday = null; this._gor = t; this.dolma = 0; this._ref = { d: aralik, y: oy, ses: this.ses }; this._g = []; this._tepe = 0; this.bas = 0; this._tek = [{}, {}]; this.olay = 'tuttu'; }
  }
  _tutarken(sol, sag, S, R, t, dt, d) {
    const a = this.a, ref = this._ref, aralik = Math.hypot(sag.x - sol.x, sag.y - sol.y), oy = (sol.y + sag.y) / 2, A = (aralik - ref.d) / S, B = (oy - ref.y) / S; this._B = B; this.aralik = aralik; this.yakinlik = 1;
    const g = this._g; g.push({ t, y: oy, ses: this.ses }); while (g.length > 2 && t - g[0].t > 600) g.shift(); let es = g[0]; for (const k of g) if (t - k.t >= 120) es = k;
    const inis = (es.y - oy) / S / Math.max(0.05, (t - es.t) / 1000);
    const dol = (kosul, tur, ms = a.dolMs) => { this.dolTur = tur; this.dolma = sinir(this.dolma + (kosul ? dt * 1000 / ms : -dt * 4), 0, 1); return this.dolma >= 1; };
    const bitir = (olay) => { this.olay = olay; this.mod = 'bitti'; this._tepe = B; this.dolma = 0; };

    if (this.mod === null) {
      const p = Math.abs(A) / a.sesEsik, q = d.durdu ? 0 : B > 0 ? B / a.kaldirEsik : 0;
      if (d.durdu) { if (A > 0.12) this.mod = 'ac'; }
      else if (Math.max(p, q) >= 1) { this.mod = p >= q ? (A < 0 && d.hiz !== 1 ? 'birles' : 'ses') : 'kaldir'; if (this.mod === 'ses') this._ses = { d: aralik, ses: this.ses }; }
    }
    // yukarı kaldırma her zaman kazanır: eller kalkarken açılıp kapanabilir, ses eski yerine döner
    if ((this.mod === 'ses' || this.mod === 'birles') && !d.durdu && B > 0.5) { this.mod = 'kaldir'; this.dolma = 0; this.ses = ref.ses; }
    // favoriden sonra küre elden çıkmadan indirilip yeniden kaldırılabilir
    if (this._yeniden && this.mod === 'bitti') { if (B < 0.45 && B > -0.55) { this._yeniden = false; this.mod = null; ref.d = aralik; ref.ses = this.ses; } else if (B >= 0.45) return; }
    // bırakma: kollar aşağı bırakıldı
    if (B < -0.55 || (this.mod === 'bitti' && B < this._tepe - 0.5)) return this._birak(t);

    if (this.mod === 'ses') {
      if (inis < 0.9 && B > -0.35) { const s = this._ses; this.ses = aralik < s.d ? s.ses * sinir((aralik - a.ez * S) / Math.max(0.1 * S, s.d - a.ez * S), 0, 1) : s.ses + (1 - s.ses) * sinir((aralik - s.d) / (a.cekBoy * S), 0, 1); }
      if (dol(aralik < a.ez * S, 'dur')) { this.ses = Math.max(0.4, ref.ses); bitir('dur'); }
    } else if (this.mod === 'birles') { this.dolTur = 'birles'; this.dolma = sinir(-A / a.birlesBoy, 0, 1); if (this.dolma >= 1) bitir('birles'); }
    else if (this.mod === 'ac') { this.dolTur = 'basla'; this.dolma = sinir(A / a.acBoy, 0, 1); if (this.dolma >= 1) bitir('basla'); }
    else if (this.mod === 'kaldir') { if (dol(B > a.kaldirBoy && t - (this._favT ?? -1e9) > 900, d.fav ? 'birak' : 'favori', 360)) { bitir(d.fav ? 'birak' : 'favori'); this._favT = t; this._yeniden = true; } else if (B < 0.12) { this.mod = null; this.dolma = 0; } }
  }
  _birak(t) {
    this._yeniden = false;
    if (this.mod === 'ses') { const s = this._g[this._g.length - 1].t; let k = this._g[0]; for (const x of this._g) if (s - x.t >= 350) k = x; this.ses = k.ses; } // eller inerken oluşan kaymayı geri al
    this.tutuyor = false; this.mod = null; this.dolma = 0; this._ref = null; this._hazir = false; this._bosBas = null; this._bos = t; this.yakinlik = 0; this.olay ??= 'birakti'; }
  // Tek el: kürenin içinden geçip karşıdan çıkan el keser (yukarıdan, yandan ya da çapraz); üstünden girip içinde duran el bastırır.
  _tekEller(e, C, S, R, t, dt, d) {
    const a = this.a; let bas = 0; const serbest = t - this._bos > 500 && !d.durdu;
    for (let i = 0; i < 2; i++) {
      const h = e[i], o = e[1 - i], k = this._tek[i];
      if (h.g < a.gorunur) { if (t - (k.gor ?? -1e9) > 350) this._tek[i] = {}; continue; } // hızlı el bulanıklaşıp bir an kaybolabilir
      const u = (h.x - C.x) / R, v = (h.y - C.y) / R, uzak = o.g < a.gorunur || Math.hypot(o.x - C.x, o.y - C.y) > 1.12 * R;
      if (!serbest || !uzak) { this._tek[i] = {}; continue; }
      const r = Math.hypot(u, v), G = (k.g ??= []); G.push([t, u, v]); while (G.length > 2 && t - G[1][0] >= 200) G.shift(); k.hz = Math.hypot(u - G[0][1], v - G[0][2]) * R / S / Math.max(0.05, (t - G[0][0]) / 1000); k.gor = t; // hız son 0,2 saniyeden ölçülür
      if (r > 1.1) {
        const g = k.dis; // son dışarıdaki nokta; içeriden geçildiyse giriş noktasıdır
        if (g && !k.bitti && (k.ic || t - g.t < 260)) { const du = u - g.u, dv = v - g.v, L = Math.hypot(du, dv), sap = Math.abs(g.u * dv - g.v * du) / (L + 1e-6); if (L > 1.7 && sap < 0.72 && dv / L < 0.55 && t - g.t < a.gecMs) { this.olay = 'kes'; this._tek[i] = { bek: t }; continue; } }
        if (!(k.bek && t - k.bek < 450)) { if (!g || k.ic || t - g.t > 80 || g.u * u + g.v * v < 0) k.dis = { u, v, t }; } k.ic = k.bitti = false; k.dur = 0;
        if (v > 0.9 && Math.abs(u) < 1.1 && r < 3) this.hazirEl[i] = true;
        continue;
      }
      if (!k.dis || k.bek && t - k.bek < 450) continue;
      if (!k.ic) { k.ic = true; k.dur = 0; k.ust = k.dis.v > 0.55 && k.dis.v > Math.abs(k.dis.u) * 0.7; }
      this.tekEl = this.hazirEl[i] = true; if (k.bitti) continue;
      if (k.ust && v < 0.85) { k.dur = k.hz < 0.8 ? k.dur + dt * 1000 : Math.max(0, k.dur - dt * 1500); bas = sinir(k.dur / a.basMs, 0, 1); if (k.dur >= a.basMs) { k.bitti = true; this.olay = 'bastir'; } }
    }
    this.bas += (bas - this.bas) * Math.min(1, dt * 12);
  }
}
