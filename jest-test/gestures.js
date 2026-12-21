// gestures.js — AR Spotify jest motoru (sürüm 2: belirgin, tutulan jestler)
// Girdi: MediaPipe Gesture Recognizer çıktısı (21 nokta + hazır jest kategorisi).
// Saf JS: tarayıcıya ve node testlerine bağımlılığı yok.

export const GESTURES = {
  KEY_TURN:   { id: 'KEY_TURN',   no: 1, ad: 'Anahtar çevirme',  islev: 'Sistemi aç',          ikon: '🔑' },
  SWIPE_RIGHT:{ id: 'SWIPE_RIGHT',no: 2, ad: 'Sağa kaydırma',    islev: 'Sonraki şarkıyı seç', ikon: '👉' },
  SWIPE_LEFT: { id: 'SWIPE_LEFT', no: 2, ad: 'Sola kaydırma',    islev: 'Önceki şarkıyı seç',  ikon: '👈' },
  PLAY:       { id: 'PLAY',       no: 3, ad: 'Başparmak yukarı', islev: 'Çal',                 ikon: '👍' },
  PAUSE:      { id: 'PAUSE',      no: 4, ad: 'Dur işareti',      islev: 'Durdur',              ikon: '✋' },
  LIKE:       { id: 'LIKE',       no: 5, ad: 'Seni seviyorum',   islev: 'Favorile',            ikon: '🤟' },
  UNLIKE:     { id: 'UNLIKE',     no: 6, ad: 'Başparmak aşağı',  islev: 'Favoriden çıkar',     ikon: '👎' },
  VOL_UP:     { id: 'VOL_UP',     no: 7, ad: 'Parmak yukarı',    islev: 'Sesi aç (+%10)',      ikon: '🔊' },
  VOL_DOWN:   { id: 'VOL_DOWN',   no: 7, ad: 'Parmak aşağı',     islev: 'Sesi kıs (-%10)',     ikon: '🔉' },
};

export const POSE_TR = {
  NONE: '—', OPEN: 'Açık el ✋', FIST: 'Yumruk ✊', POINT: 'İşaret ☝️', VICTORY: 'Zafer ✌️', LOVE: 'Seni seviyorum 🤟',
  THUMB_UP: 'Başparmak yukarı 👍', THUMB_DOWN: 'Başparmak aşağı 👎', OTHER: 'Belirsiz',
};

// MediaPipe Gesture Recognizer kategorileri → bizim pozlarımız
const KATEGORI = {
  Open_Palm: 'OPEN', Closed_Fist: 'FIST', Pointing_Up: 'POINT', Victory: 'VICTORY', ILoveYou: 'LOVE',
  Thumb_Up: 'THUMB_UP', Thumb_Down: 'THUMB_DOWN',
};

export const DEFAULTS = {
  sens: 1.0,
  kategoriEsik: 0.55,          // hazır modelin güven eşiği
  extOpen: 1.55, extCurl: 1.35, // yedek sınıflandırıcı için
  // tutma jestleri (ms)
  playHoldMs: 800, pauseHoldMs: 900, likeHoldMs: 800, unlikeHoldMs: 1000,
  holdStillPalm: 0.45,          // tutarken el bu kadardan fazla oynarsa sayaç baştan başlar
  poseGapMs: 250,               // modelin kısa süreli yanılmalarını yut
  // 1 anahtar: yumruk + bilek çevirme
  keyArmMs: 250, keyAngle: 70, keyWindowMs: 1800,
  // 2 kaydırma
  swipeFracW: 0.18, swipePalm: 1.1, swipeWindowMs: 650, swipeLockMs: 900,
  // 7 ses: işaret parmağı yukarı + el yukarı/aşağı
  volArmMs: 300, volStepFracH: 0.06,
  globalLockMs: 600, lostMs: 300,
};

const FINGERS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
const len = (v) => Math.hypot(v.x, v.y, v.z || 0);
const dist = (a, b) => len(sub(a, b));
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Tek kareden el özellikleri. kategori: {categoryName, score} (Gesture Recognizer) ya da null. */
export function analyzeHand(lm, wl, handLabel, W, H, cfg = DEFAULTS, kategori = null) {
  const w = wl && wl.length === 21 ? wl : lm.map(p => ({ x: p.x * W / H, y: p.y, z: p.z || 0 }));
  const px = lm.map(p => ({ x: p.x * W, y: p.y * H }));
  const palmPx = dist2(px[0], px[9]) || 1e-6;
  const ratio = FINGERS.map(([mcp, , , tip]) => dist(w[tip], w[0]) / (dist(w[mcp], w[0]) || 1e-6));
  const ext = ratio.map(r => r > cfg.extOpen), curl = ratio.map(r => r < cfg.extCurl);
  const palm3 = dist(w[0], w[9]) || 1e-6;
  const thumbExt = dist(w[4], w[5]) / palm3 > 0.55;
  const tv = sub(px[4], px[2]); const tl = Math.hypot(tv.x, tv.y) || 1; const thumbDy = tv.y / tl;

  // 1) hazır modelin kararı (güvenilirse)
  let pose = null, kaynak = 'kural';
  if (kategori && kategori.score >= cfg.kategoriEsik && KATEGORI[kategori.categoryName]) { pose = KATEGORI[kategori.categoryName]; kaynak = 'model'; }
  // 2) yedek: kendi kurallarımız
  if (!pose) {
    const c3 = curl[1] && curl[2] && curl[3];
    if (curl[0] && c3 && thumbExt && thumbDy > 0.55) pose = 'THUMB_DOWN';
    else if (curl[0] && c3 && thumbExt && thumbDy < -0.55) pose = 'THUMB_UP';
    else if (ext[0] && ext[1] && ext[2] && ext[3]) pose = 'OPEN';
    else if (ext[0] && ext[3] && curl[1] && curl[2] && thumbExt) pose = 'LOVE';
    else if (ext[0] && ext[1] && curl[2] && curl[3]) pose = 'VICTORY';
    else if (ext[0] && c3) pose = 'POINT';
    else if (ratio[0] < cfg.extCurl && c3) pose = 'FIST';
    else pose = 'OTHER';
  }
  const center = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + px[i].x / 5, y: a.y + px[i].y / 5 }), { x: 0, y: 0 });
  const roll = Math.atan2(px[17].y - px[5].y, px[17].x - px[5].x) * 180 / Math.PI;
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (const p of px) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
  const size = Math.hypot(maxx - minx, maxy - miny);
  return {
    pose, kaynak, skor: kategori ? kategori.score : 0, ratio, center, roll, size,
    palmPx: Math.max(palmPx, 0.4 * size), tip: { x: lm[8].x, y: lm[8].y },
    merkezN: { x: center.x / W, y: center.y / H }, handLabel,
  };
}

const TUTMA = [ // poz → jest, süre anahtarı
  { pose: 'THUMB_UP', id: 'PLAY', ms: 'playHoldMs' },
  { pose: 'OPEN', id: 'PAUSE', ms: 'pauseHoldMs' },
  { pose: 'LOVE', id: 'LIKE', ms: 'likeHoldMs' },
  { pose: 'THUMB_DOWN', id: 'UNLIKE', ms: 'unlikeHoldMs' },
];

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
    this.lastSeen = -1e9; this.lastFire = -1e9; this.swipeLockUntil = -1e9;
    this.stable = { pose: 'NONE', since: 0, lastSeen: -1e9 }; // titreşimleri yutan kararlı poz
    this.hold = null;        // {pose, id, t0, x, y}
    this.latch = null;       // tetiklenen tutma jesti: el bırakılana kadar tekrar etmez
    this.key = null;
    this.vol = { armed: false, refY: 0 };
    this.progress = { key: 0, hold: 0, holdId: null };
    this.last = null;
  }
  _fire(id, t, extra = {}) { this.lastFire = t; const ev = { ...GESTURES[id], t, ...extra }; this.onGesture(ev); return ev; }

  update(f, t, W, H) {
    const c = this.cfg, s = c.sens, fired = [];
    if (!f) {
      if (t - this.lastSeen > c.lostMs) {
        this.hold = null; this.key = null; this.latch = null; this.vol.armed = false;
        this.stable = { pose: 'NONE', since: t, lastSeen: t };
        this.progress = { key: 0, hold: 0, holdId: null }; this.hist = [];
      }
      this.last = null; return fired;
    }
    this.lastSeen = t; this.last = f;
    // kararlı poz: yeni poz ancak poseGapMs boyunca sürerse ya da eski poz o kadar süredir görülmüyorsa geçerli olur
    const st = this.stable;
    if (f.pose === st.pose) st.lastSeen = t;
    else if (t - st.lastSeen > c.poseGapMs || st.pose === 'NONE') { this.stable = { pose: f.pose, since: t, lastSeen: t }; }
    const pose = this.stable.pose;
    if (this.latch && pose !== this.latch) this.latch = null;

    this.hist.push({ t, pose: f.pose, x: f.center.x, y: f.center.y, palm: f.palmPx, roll: f.roll });
    while (this.hist.length && t - this.hist[0].t > 2000) this.hist.shift();
    const unlocked = t - this.lastFire > c.globalLockMs;

    // ---------- 2. KAYDIRMA (hızlı yatay açık el) ----------
    if (unlocked && t > this.swipeLockUntil && (f.pose === 'OPEN' || pose === 'OPEN')) {
      const tw = Math.min(c.swipeFracW * W, c.swipePalm * f.palmPx) / s;
      for (const h of this.hist) {
        if (t - h.t > c.swipeWindowMs) continue;
        if (h.pose !== 'OPEN') continue;
        const dx = f.center.x - h.x, dy = f.center.y - h.y;
        if (Math.abs(dx) >= tw && Math.abs(dy) < 0.6 * Math.abs(dx)) {
          let right = dx > 0; if (this.mirrored) right = !right;
          fired.push(this._fire(right ? 'SWIPE_RIGHT' : 'SWIPE_LEFT', t, { dx }));
          this.swipeLockUntil = t + c.swipeLockMs; this.hold = null; this.progress.hold = 0;
        }
        break;
      }
    }

    // ---------- 1. ANAHTAR (yumruk + bilek çevirme) ----------
    if (pose === 'FIST') {
      if (!this.key && t - this.stable.since >= c.keyArmMs) this.key = { t0: t, prev: f.roll, acc: 0 };
      else if (this.key) {
        let d = f.roll - this.key.prev; if (d > 180) d -= 360; if (d < -180) d += 360;
        if (f.pose === 'FIST' || Math.abs(d) < 40) { this.key.acc += d; this.key.prev = f.roll; }
        const need = c.keyAngle / s;
        this.progress.key = clamp01(Math.abs(this.key.acc) / need);
        if (Math.abs(this.key.acc) >= need && unlocked) {
          fired.push(this._fire('KEY_TURN', t, { angle: this.key.acc })); this.key = null; this.progress.key = 0;
        } else if (t - this.key.t0 > c.keyWindowMs) { this.key = { t0: t, prev: f.roll, acc: 0 }; this.progress.key = 0; }
      }
    } else { this.key = null; this.progress.key = 0; }

    // ---------- 3–6. TUTMA JESTLERİ ----------
    const tm = TUTMA.find(x => x.pose === pose);
    if (tm && this.latch !== pose && !fired.length) {
      if (!this.hold || this.hold.pose !== pose) this.hold = { pose, id: tm.id, t0: t, x: f.center.x, y: f.center.y };
      // el çok oynarsa (ör. kaydırma) sayacı baştan başlat
      if (Math.hypot(f.center.x - this.hold.x, f.center.y - this.hold.y) > c.holdStillPalm * f.palmPx * s) {
        this.hold = { pose, id: tm.id, t0: t, x: f.center.x, y: f.center.y };
      }
      const need = c[tm.ms] / s;
      this.progress.hold = clamp01((t - this.hold.t0) / need); this.progress.holdId = tm.id;
      if (t - this.hold.t0 >= need && unlocked) {
        fired.push(this._fire(tm.id, t, { x: f.merkezN.x, y: f.merkezN.y }));
        this.latch = pose; this.hold = null; this.progress.hold = 0;
      }
    } else if (!tm) { this.hold = null; this.progress.hold = 0; this.progress.holdId = null; }

    // ---------- 7. SES (işaret parmağı yukarı + el yukarı/aşağı) ----------
    const v = this.vol;
    if (pose === 'POINT') {
      if (!v.armed && t - this.stable.since >= c.volArmMs) { v.armed = true; v.refY = f.center.y; }
      if (v.armed) {
        const step = c.volStepFracH * H / s, dy = f.center.y - v.refY;
        if (-dy >= step) { fired.push(this._fire('VOL_UP', t)); v.refY = f.center.y; this.lastFire = -1e9; }
        else if (dy >= step) { fired.push(this._fire('VOL_DOWN', t)); v.refY = f.center.y; this.lastFire = -1e9; }
      }
    } else v.armed = false;
    return fired;
  }
}
