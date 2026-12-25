// gestures.js — AR Müzik Odası jest motoru (sürüm 3: doğal jestler)
// Bütün jestler yalnızca iki el şekline dayanır: açık el ve yumruk.
// Anlamı hareketin kendisi taşır: itmek, süpürmek, yakalamak, kaldırmak, yaklaştırmak, sallamak.
// Girdi: MediaPipe Gesture Recognizer çıktısı (21 nokta + hazır jest kategorisi).
// Saf JS: tarayıcıya ve node testlerine bağımlılığı yok.

export const GESTURES = {
  PUSH:        { id: 'PUSH',        no: 1, ad: 'İt',           islev: 'Kapıyı aç / müziği uzaklaştırıp durdur' },
  SWIPE_RIGHT: { id: 'SWIPE_RIGHT', no: 2, ad: 'Sağa süpür',   islev: 'Formları kaydır' },
  SWIPE_LEFT:  { id: 'SWIPE_LEFT',  no: 2, ad: 'Sola süpür',   islev: 'Formları kaydır' },
  GRAB:        { id: 'GRAB',        no: 3, ad: 'Yakala',       islev: 'Formu yakala, çal' },
  VOL_UP:      { id: 'VOL_UP',      no: 4, ad: 'Kaldır',       islev: 'Sesi aç' },
  VOL_DOWN:    { id: 'VOL_DOWN',    no: 4, ad: 'İndir',        islev: 'Sesi kıs' },
  PULL:        { id: 'PULL',        no: 5, ad: 'Kendine çek',  islev: 'Sakla (favori)' },
  WAVE:        { id: 'WAVE',        no: 6, ad: 'Silkele',      islev: 'Bırak (favoriden çıkar)' },
};

export const POSE_TR = { NONE: '—', OPEN: 'Açık el', FIST: 'Yumruk', OTHER: 'Belirsiz' };

// MediaPipe kategorileri: yalnızca en güvenilir iki şekli kullanıyoruz
const KATEGORI = { Open_Palm: 'OPEN', Closed_Fist: 'FIST' };

export const DEFAULTS = {
  sens: 1.0,
  kategoriEsik: 0.5,
  extOpen: 1.5, extCurl: 1.35,
  poseGapMs: 220,               // modelin kısa yanılmalarını yut
  // 1 it: açık el kameraya doğru büyür
  pushRatio: 0.28, pushWindowMs: 750, pushDrift: 0.9,
  // 2 süpür: hızlı yatay açık el, geri dönüş olmadan
  swipeFracW: 0.17, swipePalm: 1.05, swipeWindowMs: 650, swipeConfirmMs: 180, swipeLockMs: 900,
  // 3 yakala: açık el → yumruk
  grabWindowMs: 800,
  // 4 kaldır/indir: yumruk + dikey hareket
  volStepFracH: 0.065,
  // 5 kendine çek: yumruk kameraya doğru büyür
  pullRatio: 0.3,
  // 6 silkele: açık el sağa sola en az 3 dönüş
  waveTurns: 3, waveAmpPalm: 0.3, waveWindowMs: 1600,
  globalLockMs: 650, lostMs: 300,
};

const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
const len = (v) => Math.hypot(v.x, v.y, v.z || 0);
const dist = (a, b) => len(sub(a, b));
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Tek kareden el özellikleri. kategori: {categoryName, score} (Gesture Recognizer) ya da null. */
export function analyzeHand(lm, wl, handLabel, W, H, cfg = DEFAULTS, kategori = null) {
  const w = wl && wl.length === 21 ? wl : lm.map(p => ({ x: p.x * W / H, y: p.y, z: p.z || 0 }));
  const px = lm.map(p => ({ x: p.x * W, y: p.y * H }));
  const ratio = FINGERS.map(([mcp, , , tip]) => dist(w[tip], w[0]) / (dist(w[mcp], w[0]) || 1e-6));
  const ext = ratio.map(r => r > cfg.extOpen), curl = ratio.map(r => r < cfg.extCurl);

  let pose = null, kaynak = 'kural';
  if (kategori && kategori.score >= cfg.kategoriEsik && KATEGORI[kategori.categoryName]) { pose = KATEGORI[kategori.categoryName]; kaynak = 'model'; }
  if (!pose) {
    if (ext.filter(Boolean).length >= 3 && !curl.some(Boolean)) pose = 'OPEN';
    else if (curl.filter(Boolean).length >= 3) pose = 'FIST';
    else pose = 'OTHER';
  }
  // avuç boyu: bilekten parmak köklerine (yumrukta da değişmez, kameraya yaklaşınca büyür)
  const avuc = (dist2(px[0], px[5]) + dist2(px[0], px[9]) + dist2(px[0], px[17]) + dist2(px[5], px[17])) / 4;
  const center = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + px[i].x / 5, y: a.y + px[i].y / 5 }), { x: 0, y: 0 });
  return {
    pose, kaynak, skor: kategori ? kategori.score : 0, ratio, center,
    palmPx: Math.max(avuc, 1e-6), merkezN: { x: center.x / W, y: center.y / H }, handLabel,
  };
}

export class GestureEngine {
  constructor(opts = {}) {
    this.cfg = { ...DEFAULTS, ...(opts.cfg || {}) };
    this.mirrored = !!opts.mirrored;
    this.onGesture = opts.onGesture || (() => {});
    this.reset();
  }
  set(k, v) { this.cfg[k] = v; }
  reset() {
    this.hist = [];
    this.lastSeen = -1e9; this.lastFire = -1e9; this.swipeLockUntil = -1e9; this.pushLockUntil = -1e9;
    this.stable = { pose: 'NONE', since: 0, lastSeen: -1e9 };
    this.openSonGoruldu = -1e9;
    this.swipeCand = null; this.wave = null; this.grab = null;
    this.last = null;
  }
  _fire(id, t, extra = {}) { this.lastFire = t; const ev = { ...GESTURES[id], t, ...extra }; this.onGesture(ev); return ev; }
  _palm() { // son 3 karenin ortalaması: tek kare sıçramalarını yumuşatır
    const h = this.hist.slice(-3); return h.reduce((a, x) => a + x.palm, 0) / (h.length || 1);
  }

  update(f, t, W, H) {
    const c = this.cfg, s = c.sens, fired = [];
    if (!f) {
      if (t - this.lastSeen > c.lostMs) {
        this.stable = { pose: 'NONE', since: t, lastSeen: t };
        this.swipeCand = null; this.wave = null; this.grab = null; this.hist = [];
      }
      this.last = null; return fired;
    }
    this.lastSeen = t; this.last = f;
    const onceki = this.stable.pose;
    const st = this.stable;
    if (f.pose === st.pose) st.lastSeen = t;
    else if (t - st.lastSeen > c.poseGapMs || st.pose === 'NONE') this.stable = { pose: f.pose, since: t, lastSeen: t };
    const pose = this.stable.pose;
    if (pose === 'OPEN') this.openSonGoruldu = t;

    this.hist.push({ t, pose: f.pose, x: f.center.x, y: f.center.y, palm: f.palmPx });
    while (this.hist.length && t - this.hist[0].t > 2000) this.hist.shift();
    const unlocked = t - this.lastFire > c.globalLockMs;
    const acik = pose === 'OPEN' || f.pose === 'OPEN';

    // ---------- 6. SİLKELE (açık el sağa sola dönüşler) ----------
    if (acik) {
      const amp = c.waveAmpPalm * f.palmPx / s;
      const w = this.wave || (this.wave = { dir: 0, ext: f.center.x, turns: [], });
      const d = f.center.x - w.ext;
      if (w.dir === 0) { if (Math.abs(d) > amp) { w.dir = Math.sign(d); w.ext = f.center.x; } }
      else if (Math.sign(d) === w.dir) w.ext = f.center.x;           // aynı yönde ilerliyor
      else if (Math.abs(d) > amp) { w.turns.push(t); w.dir = -w.dir; w.ext = f.center.x; } // döndü
      w.turns = w.turns.filter(x => t - x < c.waveWindowMs);
      if (w.turns.length >= c.waveTurns && unlocked) {
        fired.push(this._fire('WAVE', t)); this.wave = null; this.swipeCand = null; this.swipeLockUntil = t + c.swipeLockMs;
      }
    } else this.wave = null;

    // ---------- 2. SÜPÜR (hızlı yatay açık el; geri dönmezse sayılır) ----------
    if (this.swipeCand) {
      const k = this.swipeCand, yon = k.right ? 1 : -1;
      if ((f.center.x - k.ext) * yon > 0) k.ext = f.center.x;
      if ((k.ext - f.center.x) * yon > 0.5 * f.palmPx) this.swipeCand = null; // geri döndü: silkeleme olabilir
      else if (t - k.t0 >= c.swipeConfirmMs) {
        let right = k.right; if (this.mirrored) right = !right;
        if (t - this.lastFire > c.globalLockMs) fired.push(this._fire(right ? 'SWIPE_RIGHT' : 'SWIPE_LEFT', t, { dx: k.dx }));
        this.swipeCand = null; this.swipeLockUntil = t + c.swipeLockMs;
      }
    } else if (unlocked && t > this.swipeLockUntil && acik) {
      const tw = Math.min(c.swipeFracW * W, c.swipePalm * f.palmPx) / s;
      for (const h of this.hist) {
        if (t - h.t > c.swipeWindowMs || h.pose !== 'OPEN') continue;
        const dx = f.center.x - h.x, dy = f.center.y - h.y;
        if (Math.abs(dx) >= tw && Math.abs(dy) < 0.6 * Math.abs(dx)) this.swipeCand = { right: dx > 0, t0: t, ext: f.center.x, dx };
        break;
      }
    }

    // ---------- 1. İT (açık el kameraya doğru büyür, yana kaymaz) ----------
    if (acik && unlocked && t > this.pushLockUntil && !this.swipeCand) {
      const p = this._palm(), need = 1 + c.pushRatio / s;
      for (const h of this.hist) {
        if (t - h.t > c.pushWindowMs || h.pose !== 'OPEN') continue;
        const kayma = Math.hypot(f.center.x - h.x, f.center.y - h.y);
        if (p / h.palm >= need && kayma < c.pushDrift * p) {
          fired.push(this._fire('PUSH', t, { x: f.merkezN.x, y: f.merkezN.y })); this.pushLockUntil = t + 1000; this.wave = null;
          break;
        }
      }
    }

    // ---------- 3. YAKALA (açık el → yumruk) ve 4–5 yumrukla kaldır / çek ----------
    if (pose === 'FIST') {
      if (onceki !== 'FIST') {
        const acikVardi = t - this.openSonGoruldu <= c.grabWindowMs + c.poseGapMs;
        this.grab = { refY: f.center.y, refPalm: this._palm(), pulled: false };
        if (acikVardi && t - this.lastFire > 250) fired.push(this._fire('GRAB', t, { x: f.merkezN.x, y: f.merkezN.y }));
      } else if (this.grab) {
        const g = this.grab, oran = this._palm() / g.refPalm;
        if (!g.pulled && oran >= 1 + c.pullRatio / s) { g.pulled = true; fired.push(this._fire('PULL', t)); }
        else if (oran < 1.15 && oran > 0.8) {
          const step = c.volStepFracH * H / s, dy = f.center.y - g.refY;
          if (-dy >= step) { fired.push(this._fire('VOL_UP', t)); g.refY -= step; this.lastFire = -1e9; }
          else if (dy >= step) { fired.push(this._fire('VOL_DOWN', t)); g.refY += step; this.lastFire = -1e9; }
        }
      }
    } else if (pose !== 'FIST') this.grab = null;
    return fired;
  }
}
