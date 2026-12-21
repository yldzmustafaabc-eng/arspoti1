// AR Müzik Odası — WebXR + MediaPipe + jest motoru
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GestureEngine, analyzeHand, GESTURES, POSE_TR } from '../jest-test/gestures.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL_EL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const A = '../assets/';
const ONIZLEME = new URLSearchParams(location.search).has('onizleme');
let MOD = ONIZLEME ? 'onizleme' : 'xr'; // 'xr' | 'kamera' | 'onizleme'
const $ = (id) => document.getElementById(id);

const store = {
  get(k, d) { try { const v = localStorage.getItem('arspoty.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('arspoty.' + k, JSON.stringify(v)); } catch {} },
};

// ------------------------------------------------------------------ sahne
const renderer = new THREE.WebGLRenderer({ canvas: $('sahne'), antialias: true, alpha: true, stencil: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 60);
scene.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight(0xfff3e2, 0x3b2b20, 0.9));
const gunes = new THREE.DirectionalLight(0xffffff, 1.4); gunes.position.set(1.5, 3, 2); scene.add(gunes);
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// ------------------------------------------------------------------ portal (kapı + oda)
const portal = new THREE.Group(); portal.visible = false; scene.add(portal);
const stencilMats = new Set();
function stencilEkle(obj) {
  obj.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => stencilMats.add(m)); });
}
let disarida = true;
function stencilModu(disari) {
  disarida = disari;
  for (const m of stencilMats) {
    m.stencilWrite = disari; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc;
    m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
  }
}
// kapı boşluğu maskesi: odanın dış yüzü z=+0.15 (Blender'da duvar kalınlığı 15 cm)
const KAPI_G = 0.9, KAPI_Y = 2.1, DIS_YUZ = 0.15;
const maske = new THREE.Mesh(new THREE.PlaneGeometry(KAPI_G, KAPI_Y), new THREE.MeshBasicMaterial({
  colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1,
  stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
}));
maske.position.set(0, KAPI_Y / 2, DIS_YUZ + 0.001); maske.renderOrder = -10; portal.add(maske);

// dış kasa (gerçek dünyada görünür) + yeşil ışık çizgisi
const kasaMat = new THREE.MeshStandardMaterial({ color: 0x0f3a22, roughness: 0.8 });
const isikMat = new THREE.MeshBasicMaterial({ color: 0x1ED760, toneMapped: false });
const kasa = new THREE.Group(); portal.add(kasa);
const kalin = 0.07, derin = 0.2;
[[-1, 0], [1, 0]].forEach(([s]) => {
  const j = new THREE.Mesh(new THREE.BoxGeometry(kalin, KAPI_Y + kalin, derin), kasaMat);
  j.position.set(s * (KAPI_G / 2 + kalin / 2), (KAPI_Y + kalin) / 2, DIS_YUZ - derin / 2 + 0.02); kasa.add(j);
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.012, KAPI_Y, 0.012), isikMat);
  c.position.set(s * (KAPI_G / 2 + 0.004), KAPI_Y / 2, DIS_YUZ + 0.026); kasa.add(c);
});
{
  const u = new THREE.Mesh(new THREE.BoxGeometry(KAPI_G + 2 * kalin, kalin, derin), kasaMat);
  u.position.set(0, KAPI_Y + kalin / 2, DIS_YUZ - derin / 2 + 0.02); kasa.add(u);
  const c = new THREE.Mesh(new THREE.BoxGeometry(KAPI_G, 0.012, 0.012), isikMat);
  c.position.set(0, KAPI_Y + 0.004, DIS_YUZ + 0.026); kasa.add(c);
}
// kapı kanadı (menteşe solda), kapı boşluğunun içinde: maske sayesinde yalnızca boşlukta görünür
const kanatPivot = new THREE.Group(); kanatPivot.position.set(-KAPI_G / 2, 0, 0.09); portal.add(kanatPivot);
{
  const kanat = new THREE.Mesh(new THREE.BoxGeometry(KAPI_G - 0.01, KAPI_Y - 0.01, 0.04), new THREE.MeshStandardMaterial({ color: 0x0b2416, roughness: 0.7, emissive: 0x0a3a1c, emissiveIntensity: 0.6 }));
  kanat.position.set(KAPI_G / 2, KAPI_Y / 2, 0); kanatPivot.add(kanat);
  const tokmak = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 1, roughness: 0.3 }));
  tokmak.position.set(KAPI_G - 0.09, 1.0, 0.04); kanatPivot.add(tokmak);
  stencilEkle(kanatPivot);
}
const odaIsigi = new THREE.PointLight(0x9dffc0, 3.5, 7, 1.5); odaIsigi.position.set(0, 2.2, -1.9); portal.add(odaIsigi);
const odaIsigi2 = new THREE.PointLight(0x1ED760, 3, 4, 1.6); odaIsigi2.position.set(0, 0.6, -2.8); portal.add(odaIsigi2);

// ------------------------------------------------------------------ ekranlar
const yukle = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Görsel yüklenemedi: ' + src)); i.src = src; });
const oynaticiCanvas = document.createElement('canvas'); oynaticiCanvas.width = 1600; oynaticiCanvas.height = 1000;
const oc = oynaticiCanvas.getContext('2d');
const oynaticiTex = new THREE.CanvasTexture(oynaticiCanvas); oynaticiTex.colorSpace = THREE.SRGBColorSpace;
const ekranMat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const oynaticiEkran = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.625), ekranMat(oynaticiTex));
oynaticiEkran.position.set(1.0, 1.5, -2.25); oynaticiEkran.rotation.y = Math.atan2(-1.0, 1.35); portal.add(oynaticiEkran);
let kutuphaneEkran = null;
const ekranlar = [oynaticiEkran];

// ------------------------------------------------------------------ demo oynatıcı (Spotify bağlanınca bu nesnenin yerine geçecek)
const PARCALAR = [
  { ad: 'The Scientist', img: 'kart_the_scientist.png', sure: 309, ses: 'the_scientist.mp3' },
  { ad: 'This Is Coldplay', img: 'kart_this_is_coldplay.png', sure: 245, ses: 'this_is_coldplay.mp3' },
  { ad: 'A Sky Full of Stars', img: 'kart_a_sky_full_of_stars.png', sure: 268, ses: 'a_sky_full_of_stars.mp3' },
];
// assets/muzik/ klasöründe aynı adlı ses dosyası varsa gerçekten çalınır; yoksa sessiz demo
const muzik = new Audio(); muzik.preload = 'auto';
let muzikIdx = -1, muzikVar = {};
function muzikAyarla() {
  const p = PARCALAR[durum.calan];
  if (muzikIdx !== durum.calan) {
    muzikIdx = durum.calan;
    if (muzikVar[muzikIdx] === false) { muzik.removeAttribute('src'); return; }
    muzik.src = A + 'muzik/' + p.ses; muzik.currentTime = 0;
    muzik.onloadedmetadata = () => { muzikVar[muzikIdx] = true; if (isFinite(muzik.duration)) p.sure = muzik.duration; };
    muzik.onerror = () => { muzikVar[muzikIdx] = false; };
  }
  muzik.volume = durum.ses / 100;
  if (durum.durdu || arDurum === 'KILITLI') muzik.pause();
  else if (muzikVar[muzikIdx] !== false) muzik.play().catch(() => {});
}
const durum = {
  secili: 1, calan: 1, durdu: false, ilerleme: 0.35, ses: 50, begeni: new Set(),
  kaydir: 0, sonKaydirma: 0, sesZaman: -1e9, sallan: { i: -1, t: -1e9 }, firlat: -1e9, durdurAnim: -1e9,
};
const gorseller = {};
const n = PARCALAR.length;
const mod = (i) => ((i % n) + n) % n;

function kalpYolu(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s * 0.3);
  c.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  c.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  c.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  c.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); c.closePath();
}
const KART_X = (p) => 800 + p * 470;
function oynaticiCiz(now) {
  const c = oc; c.clearRect(0, 0, 1600, 1000);
  if (!gorseller.filtreler) return;
  c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 28; c.shadowOffsetY = 6;
  c.drawImage(gorseller.filtreler, 70, 60, 420, 420 * gorseller.filtreler.height / gorseller.filtreler.width);
  // kartlar
  const sira = [-2, 2, -1, 1, 0];
  for (const i of sira) {
    const p = i + durum.kaydir; const ap = Math.min(Math.abs(p), 1.6);
    if (ap > 1.55) continue;
    const idx = mod(durum.secili + i); const im = gorseller[PARCALAR[idx].img]; if (!im) continue;
    const k = Math.min(ap, 1);
    const w = 440 - 140 * k, h = w * im.height / im.width;
    let x = KART_X(p) - w / 2, y = 190 + 60 * k;
    if (durum.sallan.i === idx && now - durum.sallan.t < 500) x += Math.sin((now - durum.sallan.t) / 30) * 14 * (1 - (now - durum.sallan.t) / 500);
    if (i === 0 && now - durum.firlat < 450) { const u = (now - durum.firlat) / 450; y -= Math.sin(u * Math.PI) * 70; }
    c.globalAlpha = (1 - 0.55 * k) * (ap > 1 ? Math.max(0, 1 - (ap - 1) * 2) : 1);
    c.drawImage(im, x, y, w, h);
    // kapak alanı (kart görselinde üstte, ortada kare) için yaklaşık konum
    const kx = x + w / 2, ky = y + h * 0.22;
    if (idx === durum.calan && durum.durdu) {
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x + w * 0.27, y + h * 0.15, w * 0.46, h * 0.46);
      c.fillStyle = '#fff'; c.fillRect(kx - w * 0.06, ky + h * 0.06, w * 0.035, h * 0.18); c.fillRect(kx + w * 0.025, ky + h * 0.06, w * 0.035, h * 0.18);
    }
    if (durum.begeni.has(idx)) { c.fillStyle = '#1ED760'; kalpYolu(c, x + w * 0.70, y + h * 0.14, w * 0.11); c.fill(); }
    c.globalAlpha = 1;
  }
  // durum etiketi
  c.font = '600 36px Figtree, system-ui, sans-serif'; c.textAlign = 'center';
  let etiket, renk = '#1ED760';
  if (durum.secili !== durum.calan) { etiket = '🚀  Çalmak için fırlat'; renk = '#fff'; }
  else if (durum.durdu) { etiket = '❚❚  Durduruldu'; renk = 'rgba(255,255,255,.75)'; }
  else etiket = '▶  Çalıyor';
  c.fillStyle = renk; c.fillText(etiket, 800, 650);
  // ilerleme çubuğu (Frame.svg tasarımı)
  const pr = durum.ilerleme;
  c.fillStyle = 'rgba(255,255,255,.3)'; yuvarlak(c, 200, 700, 1200, 8, 4); c.fill();
  c.fillStyle = '#fff'; yuvarlak(c, 200, 700, 1200 * pr, 8, 4); c.fill();
  c.beginPath(); c.arc(200 + 1200 * pr, 704, 13, 0, 7); c.fill();
  c.font = '600 27px Figtree, system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,.78)';
  const sure = PARCALAR[durum.calan].sure, gecen = pr * sure;
  c.textAlign = 'left'; c.fillText(dk(gecen), 200, 750); c.textAlign = 'right'; c.fillText('-' + dk(sure - gecen), 1400, 750);
  // kontrol çubuğu
  const kc = gorseller.kontrol; const kw = 900, kh = kw * kc.height / kc.width, kx0 = 800 - kw / 2, ky0 = 780;
  c.drawImage(kc, kx0, ky0, kw, kh);
  if (durum.durdu || durum.secili !== durum.calan) { // duraklat yerine oynat simgesi
    const r = kh * 0.45, cx = 800, cy = ky0 + kh / 2;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
    c.fillStyle = '#000'; c.beginPath(); c.moveTo(cx - r * 0.28, cy - r * 0.42); c.lineTo(cx + r * 0.45, cy); c.lineTo(cx - r * 0.28, cy + r * 0.42); c.closePath(); c.fill();
  }
  // ses göstergesi
  const sa = now - durum.sesZaman;
  if (sa < 1800) {
    c.globalAlpha = sa > 1400 ? 1 - (sa - 1400) / 400 : 1;
    c.fillStyle = 'rgba(255,255,255,.25)'; yuvarlak(c, 1500, 230, 26, 380, 13); c.fill();
    c.fillStyle = '#1ED760'; yuvarlak(c, 1500, 230 + 380 * (1 - durum.ses / 100), 26, 380 * durum.ses / 100, 13); c.fill();
    c.fillStyle = '#fff'; c.font = '700 34px Figtree, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('%' + durum.ses, 1513, 660);
    c.globalAlpha = 1;
  }
  oynaticiTex.needsUpdate = true;
}
function yuvarlak(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function dk(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

const oynatici = {
  sec(yon) { durum.secili = mod(durum.secili + yon); durum.kaydir = yon; durum.sonKaydirma = performance.now(); ipucuGuncelle(); },
  cal() {
    durum.firlat = performance.now();
    if (durum.secili !== durum.calan) { durum.calan = durum.secili; durum.ilerleme = 0; durum.durdu = false; }
    else durum.durdu = false;
    muzikAyarla(); ipucuGuncelle();
  },
  durdur() { durum.durdu = true; durum.durdurAnim = performance.now(); muzikAyarla(); },
  begen(idx) { durum.begeni.add(idx); },
  begenme(idx) { durum.begeni.delete(idx); },
  ses(fark) { durum.ses = Math.max(0, Math.min(100, durum.ses + fark)); durum.sesZaman = performance.now(); muzikAyarla(); },
};

// ------------------------------------------------------------------ 3D kalp efektleri
let kalpSablon = null, kalpSol = null, kalpSag = null;
const efektler = [];
function kalpKopya(geom) {
  const m = kalpSablon.material.clone(); m.transparent = true;
  return new THREE.Mesh(geom || kalpSablon.geometry, m);
}
const easeOutBack = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
function kalpCikar(noktaDunya) {
  if (!kalpSablon) return;
  const kam = aktifKamera(); const kamPos = new THREE.Vector3().setFromMatrixPosition(kam.matrixWorld);
  const yon = kamPos.clone().sub(noktaDunya).normalize();
  const merkez = noktaDunya.clone().addScaledVector(yon, 0.12);
  const k = kalpKopya(); k.position.copy(merkez); k.lookAt(kamPos); scene.add(k);
  const t0 = performance.now();
  efektler.push({ t0, sure: 1400, guncelle(u) {
    const s = u < 0.3 ? easeOutBack(u / 0.3) * 1.7 : 1.7;
    k.scale.setScalar(Math.max(0.001, s));
    k.rotation.z = 0; k.lookAt(kamPos); k.rotateY(Math.min(u / 0.45, 1) * Math.PI * 2);
    if (u > 0.45) { const v = (u - 0.45) / 0.55; k.position.copy(merkez).addScaledVector(THREE.Object3D.DEFAULT_UP, v * 0.3); k.material.opacity = 1 - v; }
  }, bitir() { scene.remove(k); k.material.dispose(); } });
  for (let i = 0; i < 9; i++) {
    const p = kalpKopya(); p.position.copy(merkez); p.lookAt(kamPos); scene.add(p);
    const hiz = new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.4 + Math.random() * 0.6, (Math.random() - 0.5) * 0.9).addScaledVector(yon, 0.3);
    efektler.push({ t0: t0 + 200, sure: 1000, guncelle(u, dt) {
      p.scale.setScalar(0.45 * (1 - u * 0.5)); p.position.addScaledVector(hiz, dt); hiz.y -= 1.2 * dt; p.material.opacity = 1 - u; p.visible = true;
    }, bas() { p.visible = false; }, bitir() { scene.remove(p); p.material.dispose(); } });
    p.visible = false;
  }
}
function kalpKir(noktaDunya) {
  if (!kalpSol) return;
  const kam = aktifKamera(); const kamPos = new THREE.Vector3().setFromMatrixPosition(kam.matrixWorld);
  const yon = kamPos.clone().sub(noktaDunya).normalize();
  const merkez = noktaDunya.clone().addScaledVector(yon, 0.12);
  const g = new THREE.Group(); g.position.copy(merkez); g.lookAt(kamPos); g.scale.setScalar(1.7); scene.add(g);
  const sol = kalpKopya(kalpSol), sag = kalpKopya(kalpSag); g.add(sol, sag);
  efektler.push({ t0: performance.now(), sure: 1500, guncelle(u) {
    if (u < 0.3) { const sh = Math.sin(u * 120) * 0.01 * (1 - u / 0.3); g.position.copy(merkez).add(new THREE.Vector3(sh, 0, 0)); return; }
    const v = (u - 0.3) / 0.7;
    sol.position.set(-0.05 * v, -0.25 * v * v, 0); sol.rotation.z = 0.7 * v;
    sag.position.set(0.05 * v, -0.25 * v * v, 0); sag.rotation.z = -0.7 * v;
    sol.material.opacity = sag.material.opacity = 1 - v;
  }, bitir() { scene.remove(g); sol.material.dispose(); sag.material.dispose(); } });
}
function kalpYariyaBol(geom) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  const pos = g.attributes.position, nor = g.attributes.normal;
  const parcala = (sol) => {
    const p = [], nn = [];
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      if ((cx < 0) === sol) for (let j = 0; j < 3; j++) { p.push(pos.getX(i + j), pos.getY(i + j), pos.getZ(i + j)); if (nor) nn.push(nor.getX(i + j), nor.getY(i + j), nor.getZ(i + j)); }
    }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    if (nn.length) out.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); else out.computeVertexNormals();
    return out;
  };
  return [parcala(true), parcala(false)];
}

// ------------------------------------------------------------------ hedefleme (parmak ucundan ekrana ışın)
const isin = new THREE.Raycaster();
function aktifKamera() {
  if (renderer.xr.isPresenting) { const xc = renderer.xr.getCamera(); return xc.cameras && xc.cameras[0] ? xc.cameras[0] : xc; }
  return camera;
}
function hedefBul(nx, ny) {
  // nx, ny: 0..1 görüntü koordinatı (üst-sol). Kamera görüntüsü XR görünümüyle hizalı.
  const kam = aktifKamera();
  if (MOD === 'kamera') { const e = videoEkrana(nx, ny); nx = e.x / innerWidth; ny = e.y / innerHeight; }
  isin.setFromCamera(new THREE.Vector2(nx * 2 - 1, 1 - ny * 2), kam);
  const hits = isin.intersectObjects(ekranlar, false);
  if (hits.length) {
    const h = hits[0];
    if (h.object === oynaticiEkran) {
      const x = h.uv.x * 1600; const slot = x < 565 ? -1 : x > 1035 ? 1 : 0;
      return { nokta: h.point, idx: mod(durum.secili + slot), ekran: 'oynatici' };
    }
    return { nokta: h.point, idx: null, ekran: 'kutuphane' };
  }
  // ıskaladıysa: seçili kartın önü
  const p = new THREE.Vector3(KART_X(0) / 1600 - 0.5, 0.5 - 0.33, 0.0);
  p.set(p.x * 1.0, p.y * 0.625, 0); oynaticiEkran.localToWorld(p);
  return { nokta: p, idx: durum.secili, ekran: 'oynatici' };
}

// ------------------------------------------------------------------ AR durum makinesi
let arDurum = 'KILITLI'; // KILITLI → ACILIYOR → ACIK → KAPANIYOR → KILITLI
let animasyon = null; // {t0, sure, guncelle(u), bitti()}
let sonZemin = null;  // hit-test zemin noktası
function ipucu(m) { $('ipucu').textContent = m; }
function ipucuGuncelle() {
  if (arDurum === 'KILITLI') ipucu('Yumruk yap ve bileğini çevir');
  else if (arDurum === 'ACILIYOR') ipucu('Kapı açılıyor');
  else if (arDurum === 'KAPANIYOR') ipucu('Kapı kapanıyor');
  else if (disarida) ipucu('Kapıdan içeri yürü');
  else if (durum.secili !== durum.calan) ipucu('Çalmak için başparmak yukarı');
  else ipucu('Elini kaydırıp şarkı seç');
}
function portalYerlestir() {
  const kam = aktifKamera();
  const kamPos = new THREE.Vector3().setFromMatrixPosition(kam.matrixWorld);
  const q = new THREE.Quaternion().setFromRotationMatrix(kam.matrixWorld);
  const ileri = new THREE.Vector3(0, 0, -1).applyQuaternion(q); ileri.y = 0;
  if (ileri.lengthSq() < 1e-4) ileri.set(0, 0, -1); ileri.normalize();
  const uzak = ONIZLEME ? 2.2 : 1.5;
  const p = kamPos.clone().addScaledVector(ileri, uzak);
  p.y = sonZemin !== null ? sonZemin : kamPos.y - (ONIZLEME ? 1.55 : 1.45);
  portal.position.copy(p);
  portal.rotation.set(0, Math.atan2(-ileri.x, -ileri.z), 0);
}
function sistemiAc() {
  portalYerlestir(); portal.visible = true; stencilModu(true); kanatPivot.rotation.y = 0; portal.scale.setScalar(0.001);
  arDurum = 'ACILIYOR'; ipucuGuncelle();
  animasyon = { t0: performance.now(), sure: 2000, guncelle(u) {
    const a = Math.min(u / 0.35, 1); portal.scale.setScalar(Math.max(0.001, easeOutBack(a)));
    const b = Math.max(0, (u - 0.4) / 0.6); kanatPivot.rotation.y = (1 - Math.pow(1 - b, 3)) * 1.75;
  }, bitti() { arDurum = 'ACIK'; ipucuGuncelle(); muzikAyarla(); if (MOD === 'kamera') setTimeout(() => { if (arDurum === 'ACIK' && disarida) yuru(true); }, 900); } };
}
// kamera modu: konum takibi olmadığı için kapıdan geçişi kamerayı yürüterek yap
let yurume = null;
const KAMERA_BOY = 1.45;
function yuru(iceri, sonra) {
  const bas = camera.position.clone();
  const hedef = iceri ? portal.localToWorld(new THREE.Vector3(0, KAMERA_BOY, -1.0)) : kameraBaslangic.clone();
  ipucu(iceri ? 'İçeri giriliyor' : 'Dışarı çıkılıyor');
  yurume = { t0: performance.now(), sure: iceri ? 3200 : 2200, bas, hedef, sonra };
}
const kameraBaslangic = new THREE.Vector3(0, KAMERA_BOY, 0);
function sistemiKapat() {
  if (MOD === 'kamera' && !disarida) { arDurum = 'KAPANIYOR'; oynatici.durdur(); yuru(false, () => { stencilModu(true); disarida = true; kapatAnimasyonu(); }); return; }
  arDurum = 'KAPANIYOR'; oynatici.durdur(); kapatAnimasyonu();
}
function kapatAnimasyonu() {
  ipucuGuncelle();
  const ic = !disarida; const bas = kanatPivot.rotation.y;
  animasyon = { t0: performance.now(), sure: ic ? 1200 : 1800, guncelle(u) {
    if (ic) { portal.scale.setScalar(Math.max(0.001, 1 - u)); return; }
    const a = Math.min(u / 0.5, 1); kanatPivot.rotation.y = bas * (1 - a * a);
    if (u > 0.55) portal.scale.setScalar(Math.max(0.001, 1 - (u - 0.55) / 0.45));
  }, bitti() { portal.visible = false; portal.scale.setScalar(1); stencilModu(true); arDurum = 'KILITLI'; ipucuGuncelle(); } };
}

// ------------------------------------------------------------------ jestler
let bildirimZaman = -1e9;
function bildir(ikon, ad) {
  const b = $('bildirim'); b.querySelector('.ikon').textContent = ikon; b.querySelector('.ad').textContent = ad;
  b.classList.add('goster'); bildirimZaman = performance.now();
}
function titres(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} }
const tani = { model: 'yükleniyor', kare: 0, el: 0, poz: '-', jest: '-', hata: '', t0: performance.now() };
addEventListener('error', e => { tani.hata = String(e.message || e).slice(0, 120); });
addEventListener('unhandledrejection', e => { tani.hata = String(e.reason && e.reason.message || e.reason).slice(0, 120); });
function jestGeldi(ev) {
  tani.jest = (ev.ikon || '') + ' ' + ev.id;
  if (arDurum === 'KILITLI') {
    if (ev.id === 'KEY_TURN') { sistemiAc(); bildir('🔑', 'Kilit açıldı'); titres(120); }
    return;
  }
  if (arDurum !== 'ACIK') return;
  let ad = ev.ad, ikon = ev.ikon;
  switch (ev.id) {
    case 'SWIPE_RIGHT': oynatici.sec(+1); ad = 'Sonraki'; break;
    case 'SWIPE_LEFT': oynatici.sec(-1); ad = 'Önceki'; break;
    case 'PLAY': oynatici.cal(); ad = 'Çal'; ikon = '▶'; break;
    case 'PAUSE': oynatici.durdur(); ad = 'Durdur'; ikon = '❚❚'; break;
    case 'LIKE': {
      const h = hedefBul(ev.x ?? 0.5, ev.y ?? 0.5);
      if (h.idx !== null) oynatici.begen(h.idx);
      kalpCikar(h.nokta); ad = 'Favorilere eklendi'; ikon = '💚'; break;
    }
    case 'UNLIKE': {
      const h = hedefBul(ev.x ?? 0.5, ev.y ?? 0.5);
      const idx = h.idx ?? durum.secili;
      if (durum.begeni.has(idx)) { oynatici.begenme(idx); kalpKir(h.nokta); ad = 'Favorilerden çıkarıldı'; }
      else { durum.sallan = { i: idx, t: performance.now() }; ad = 'Zaten favoride değil'; }
      break;
    }
    case 'VOL_UP': oynatici.ses(+10); titres(15); return;
    case 'VOL_DOWN': oynatici.ses(-10); titres(15); return;
    case 'PULL_CLOSE': return; // kapıyı kapatma jesti kullanılmıyor
    case 'KEY_TURN': return;
  }
  bildir(ikon, ad); titres(40);
}
const motor = new GestureEngine({ onGesture: jestGeldi, mirrored: false, cfg: { sens: store.get('hassas', 1) } });

// ------------------------------------------------------------------ yükleme
async function varliklariYukle() {
  elModelleriniYukle().catch(e => console.warn('el modeli yüklenemedi', e));
  const loader = new GLTFLoader();
  const [oda, kalp] = await Promise.all([
    loader.loadAsync(A + 'modeller/muzik_odasi_magara.glb'),
    loader.loadAsync(A + 'modeller/kalp_3d.glb'),
  ]);
  oda.scene.traverse(o => {
    if (o.name && o.name.startsWith('ANCHOR')) o.visible = false;
    if (o.isMesh) { o.material.side = THREE.DoubleSide; o.material.envMapIntensity = 0.35; if (o.name.includes('Isik')) o.material.toneMapped = false; }
  });
  portal.add(oda.scene); stencilEkle(oda.scene);
  kalp.scene.updateMatrixWorld(true);
  kalp.scene.traverse(o => { if (o.isMesh && !kalpSablon) kalpSablon = o; });
  if (kalpSablon) {
    kalpSablon.geometry = kalpSablon.geometry.clone(); kalpSablon.geometry.applyMatrix4(kalpSablon.matrixWorld);
    [kalpSol, kalpSag] = kalpYariyaBol(kalpSablon.geometry);
  }
  const ad = ['filtreler', 'kontrol_cubugu', ...PARCALAR.map(p => p.img.replace('.png', ''))];
  const ims = await Promise.all(ad.map(a => yukle(A + 'arayuz/' + a + '.png')));
  ad.forEach((a, i) => { gorseller[a + '.png'] = ims[i]; });
  gorseller.filtreler = gorseller['filtreler.png']; gorseller.kontrol = gorseller['kontrol_cubugu.png'];
  const kt = new THREE.TextureLoader(); const kutTex = await kt.loadAsync(A + 'ekranlar/ekran_kutuphane.png'); kutTex.colorSpace = THREE.SRGBColorSpace;
  kutuphaneEkran = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0 * 1300 / 1680), ekranMat(kutTex));
  kutuphaneEkran.position.set(-1.0, 1.5, -2.25); kutuphaneEkran.rotation.y = Math.atan2(1.0, 1.35);
  portal.add(kutuphaneEkran); ekranlar.push(kutuphaneEkran);
  stencilEkle(oynaticiEkran); stencilEkle(kutuphaneEkran);
  stencilModu(true);
  oynaticiCiz(performance.now());
}

let landmarker = null;
async function elModeliYukle() {
  const { FilesetResolver, GestureRecognizer } = await import(MP + '/vision_bundle.mjs');
  const vision = await FilesetResolver.forVisionTasks(MP + '/wasm');
  const ops = (delegate) => ({ baseOptions: { modelAssetPath: MODEL_EL, delegate }, runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { landmarker = await GestureRecognizer.createFromOptions(vision, ops('GPU')); tani.model = 'hazır (GPU)'; }
  catch (e) { console.warn('GPU yok, CPU', e); landmarker = await GestureRecognizer.createFromOptions(vision, ops('CPU')); tani.model = 'hazır (CPU)'; }
}

// ------------------------------------------------------------------ 3D el modeli (WebXR generic-hand, MediaPipe noktalarıyla sürülür)
const EL_EKLEMLER = ['wrist',
  'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
  'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
  'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
  'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'];
// her XR eklemi için MediaPipe noktası; metakarpal = bilekten parmak köküne %30
const EL_ESLE = [[0], [1], [2], [3], [4], [0, 5], [5], [6], [7], [8], [0, 9], [9], [10], [11], [12], [0, 13], [13], [14], [15], [16], [0, 17], [17], [18], [19], [20]];
const EL_COCUK = [10, 2, 3, 4, -3, 6, 7, 8, 9, -8, 11, 12, 13, 14, -13, 16, 17, 18, 19, -18, 21, 22, 23, 24, -23]; // negatif: uç, ters yön
const elGrup = new THREE.Group(); camera.add(elGrup); elGrup.visible = false;
const elModel = { left: null, right: null }, elKemik = { left: [], right: [] };
const elMat = new THREE.MeshStandardMaterial({ color: 0xd8a586, roughness: 0.62, metalness: 0, transparent: true, opacity: 1 });
async function elModelleriniYukle() {
  const loader = new GLTFLoader();
  for (const taraf of ['left', 'right']) {
    const g = await loader.loadAsync(A + 'el/' + taraf + '.glb');
    const kok = g.scene.children[0];
    kok.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { o.frustumCulled = false; o.material = elMat; o.renderOrder = 900; } });
    elKemik[taraf] = EL_EKLEMLER.map(n => kok.getObjectByName(n));
    elDinlenme[taraf] = dinlenmeHesapla(elKemik[taraf]);
    kok.visible = false; elGrup.add(kok); elModel[taraf] = kok;
  }
}
const elDinlenme = {};
// kemik yönü (çocuğa doğru) ve avuç normali
function kemikYonu(P, j, hedef) { const c = EL_COCUK[j]; return c >= 0 ? hedef.subVectors(P[c], P[j]) : hedef.subVectors(P[j], P[-c]); }
function avucNormali(P, hedef) { const a = new THREE.Vector3().subVectors(P[6], P[21]), b = new THREE.Vector3().subVectors(P[11], P[0]); return hedef.crossVectors(a, b).normalize(); }
function cerceve(d, n, q) {
  const z = d.clone().normalize(); const y = n.clone().addScaledVector(z, -n.dot(z));
  if (y.lengthSq() < 1e-8) y.set(0, 1, 0); y.normalize(); const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
function dinlenmeHesapla(kemik) {
  const pos = kemik.map(b => b.position.clone()), quat = kemik.map(b => b.quaternion.clone());
  const n = avucNormali(pos, new THREE.Vector3());
  const len = [], cer = [];
  for (let j = 0; j < 25; j++) {
    const d = kemikYonu(pos, j, new THREE.Vector3()); len[j] = EL_COCUK[j] >= 0 ? d.length() : 0;
    cer[j] = cerceve(d, n, new THREE.Quaternion()).invert();
  }
  return { pos, quat, len, cer };
}
const EL_KOK_ALTI = [1, 5, 10, 15, 20]; // bileğe sabit bağlı kemikler
let elDerinlik = 0.4;
let sonEl = null, elGorunurluk = 0;
const elP = Array.from({ length: 21 }, () => new THREE.Vector3());
const elJ = Array.from({ length: 25 }, () => new THREE.Vector3()), elJh = Array.from({ length: 25 }, () => new THREE.Vector3());
let elIlk = true;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _x = new THREE.Vector3(), _yv = new THREE.Vector3(), _zv = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
function elModeliGuncelle(dt) {
  const kam = aktifKamera();
  const var_ = sonEl && performance.now() - sonEl.t < 350 && elModel.right;
  elGorunurluk += ((var_ ? 1 : 0) - elGorunurluk) * Math.min(1, dt * 10);
  elGrup.visible = elGorunurluk > 0.02; elMat.opacity = Math.min(1, elGorunurluk * 1.2);
  if (!elGrup.visible) { elIlk = true; return; }
  if (!var_) return;
  const { lm, wl } = sonEl;
  const ekran = (q) => MOD === 'kamera' ? videoEkrana(q.x, q.y) : { x: q.x * innerWidth, y: q.y * innerHeight };
  // 3D şekil: dünya noktaları (metre, x sağ, y aşağı, z ileri) → kamera uzayı
  const kaynak = (wl && wl.length === 21) ? wl : lm.map(q => ({ x: q.x * 0.6, y: q.y * 0.6, z: (q.z || 0) * 0.6 }));
  for (let i = 0; i < 21; i++) elP[i].set(kaynak[i].x, -kaynak[i].y, -kaynak[i].z);
  // derinlik: ekrandaki avuç boyu ile gerçek avuç boyundan
  const e0 = ekran(lm[0]), e9 = ekran(lm[9]);
  const pikselBoy = Math.hypot(e9.x - e0.x, e9.y - e0.y) || 1, gercekBoy = elP[0].distanceTo(elP[9]) || 0.085;
  const fov = (kam.fov !== undefined ? kam.fov : 2 * Math.atan(1 / kam.projectionMatrix.elements[5]) * 180 / Math.PI) * Math.PI / 180;
  const fPx = (innerHeight / 2) / Math.tan(fov / 2);
  elDerinlik += (THREE.MathUtils.clamp(fPx * gercekBoy / pikselBoy, 0.18, 1.2) - elDerinlik) * (elIlk ? 1 : Math.min(1, dt * 6));
  const derinlik = elDerinlik;
  const mi = [0, 5, 9, 13, 17];
  let mx = 0, my = 0; for (const i of mi) { const e = ekran(lm[i]); mx += e.x / 5; my += e.y / 5; }
  _t.set((mx / innerWidth) * 2 - 1, 1 - (my / innerHeight) * 2, 0.5).applyMatrix4(kam.projectionMatrixInverse);
  _t.multiplyScalar(derinlik / -_t.z);
  _c.set(0, 0, 0); for (const i of mi) _c.add(elP[i]); _c.multiplyScalar(1 / 5);
  for (let i = 0; i < 21; i++) elP[i].sub(_c).add(_t);
  // XR eklem konumları (yumuşatılmış)
  EL_ESLE.forEach((m, j) => { if (m.length === 1) elJh[j].copy(elP[m[0]]); else elJh[j].lerpVectors(elP[m[0]], elP[m[1]], 0.3); });
  const k = elIlk ? 1 : Math.min(1, dt * 14); elIlk = false;
  for (let j = 0; j < 25; j++) elJ[j].lerp(elJh[j], k);
  // el tarafı: MediaPipe etiketi arka kamerada ters gelir
  const taraf = sonEl.etiket === 'Left' ? 'right' : 'left'; // arka kamera ayna değil
  elModel.left.visible = taraf === 'left'; elModel.right.visible = taraf === 'right';
  // dinlenme pozuna göre döndür, kemik boylarını koru (el esnemez)
  const kemik = elKemik[taraf], R = elDinlenme[taraf]; if (!R) return;
  const n = avucNormali(elJ, _yv.clone()), q = new THREE.Quaternion(), d = new THREE.Vector3();
  const delta = [];
  for (let j = 0; j < 25; j++) { kemikYonu(elJ, j, d); if (d.lengthSq() < 1e-10) d.copy(_zv.set(0, 0, 1)); delta[j] = cerceve(d, n, new THREE.Quaternion()).multiply(R.cer[j]); }
  const konum = [];
  konum[0] = elJ[0].clone();
  for (let j = 1; j < 25; j++) {
    if (EL_KOK_ALTI.includes(j)) konum[j] = R.pos[j].clone().sub(R.pos[0]).applyQuaternion(delta[0]).add(konum[0]);
    else { d.set(0, 0, 0); kemikYonu(elJ, j - 1, d).normalize(); konum[j] = konum[j - 1].clone().addScaledVector(d, R.len[j - 1]); }
  }
  // avucu el takibindeki merkeze oturt
  _c.set(0, 0, 0); for (const j of [0, 6, 11, 16, 21]) _c.add(konum[j]); _c.multiplyScalar(0.2);
  _a.set(0, 0, 0); for (const j of [0, 6, 11, 16, 21]) _a.add(elJ[j]); _a.multiplyScalar(0.2).sub(_c);
  for (let j = 0; j < 25; j++) { const bn = kemik[j]; if (!bn) continue; bn.position.copy(konum[j]).add(_a); bn.quaternion.copy(delta[j]).multiply(R.quat[j]); }
}

// ------------------------------------------------------------------ kamera modunda el iskeleti
const BAG = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function iskeletCiz(lm, model) {
  const c = $('elKatman'); const dpr = Math.min(2, devicePixelRatio || 1);
  if (c.width !== Math.round(innerWidth * dpr)) { c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr); }
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
  if (!lm) return;
  const p = lm.map(q => videoEkrana(q.x, q.y));
  x.lineWidth = 3; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.75)'; x.beginPath();
  for (const [a, b] of BAG) { x.moveTo(p[a].x, p[a].y); x.lineTo(p[b].x, p[b].y); }
  x.stroke(); x.fillStyle = model ? '#1ED760' : '#ffb36b';
  for (const q of p) { x.beginPath(); x.arc(q.x, q.y, 4, 0, 7); x.fill(); }
}

// ------------------------------------------------------------------ AR kamera görüntüsünü MediaPipe'a aktarma
let gl = null, glBinding = null, hitKaynak = null;
let prog = null, vbo = null, fbo = null, fboTex = null, bw = 0, bh = 0, piksel = null, resim = null;
let tersCevir = store.get('kameraTers', false);
function blitHazirla() {
  const vs = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
  const fs = 'precision mediump float; uniform sampler2D t; varying vec2 uv; void main(){ gl_FragColor = texture2D(t, uv); }';
  const sh = (tip, kaynak) => { const s = gl.createShader(tip); gl.shaderSource(s, kaynak); gl.compileShader(s); return s; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
  vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
}
function kameraGoruntusu(tex, cw, ch) {
  const olcek = 360 / Math.max(cw, ch); const w = Math.round(cw * olcek), h = Math.round(ch * olcek);
  if (!prog) blitHazirla();
  if (w !== bw || h !== bh) {
    bw = w; bh = h;
    if (fboTex) gl.deleteTexture(fboTex); if (fbo) gl.deleteFramebuffer(fbo);
    fboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    piksel = new Uint8Array(bw * bh * 4); resim = new ImageData(bw, bh);
  }
  if (gl.bindVertexArray) gl.bindVertexArray(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, bw, bh);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(gl.getUniformLocation(prog, 't'), 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, piksel);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  renderer.resetState();
  // GL satırları alttan üste; ImageData üstten alta ister
  const satir = bw * 4, d = resim.data;
  for (let y = 0; y < bh; y++) {
    const kaynakY = tersCevir ? y : (bh - 1 - y);
    d.set(piksel.subarray(kaynakY * satir, kaynakY * satir + satir), y * satir);
  }
  return resim;
}

let sonTespit = -1e9, kameraErisimiYok = false, debugAcik = false;
function elIsle(img, now, W = img.width, H = img.height) {
  const r = landmarker.recognizeForVideo(img, now);
  let f = null, hd = null, kat = null;
  if (r.landmarks && r.landmarks.length) {
    hd = (r.handedness || r.handednesses || [[]])[0][0];
    kat = r.gestures && r.gestures[0] && r.gestures[0][0];
    f = analyzeHand(r.landmarks[0], r.worldLandmarks && r.worldLandmarks[0], hd ? hd.categoryName : 'Right', W, H, motor.cfg, kat);
  }
  tani.kare++; if (f) { tani.el++; tani.poz = (POSE_TR[f.pose] || f.pose) + (kat ? ' / ' + kat.categoryName : ''); } else tani.poz = 'el yok';
  motor.update(f, now, W, H);
  $('elDurumYazi').textContent = f ? (POSE_TR[f.pose] || 'El') : 'El aranıyor';
  $('elDurum').dataset.durum = f ? (f.kaynak === 'model' ? 'model' : 'kural') : 'yok';
  const p = motor.progress, h = $('halkaKutu');
  const val = p.key > 0.02 ? p.key : p.hold;
  if (f && val > 0.02) {
    h.style.display = 'flex'; $('halkaDolu').setAttribute('stroke-dashoffset', (226.2 * (1 - val)).toFixed(1));
    const g = p.key > 0.02 ? GESTURES.KEY_TURN : GESTURES[p.holdId];
    $('halkaYazi').textContent = g ? g.ikon : ''; $('halkaAd').textContent = g ? g.islev : '';
  } else h.style.display = 'none';
  if (f) sonEl = { lm: r.landmarks[0], wl: r.worldLandmarks && r.worldLandmarks[0], etiket: hd ? hd.categoryName : 'Right', t: performance.now() };
  if (debugAcik && img instanceof ImageData) {
    const dc = $('debugKamera'); dc.width = img.width; dc.height = img.height; const dx = dc.getContext('2d'); dx.putImageData(img, 0, 0);
    if (f) { dx.fillStyle = '#1ED760'; for (const q of r.landmarks[0]) { dx.beginPath(); dx.arc(q.x * img.width, q.y * img.height, 3, 0, 7); dx.fill(); } }
    if (false) $('debugYazi').textContent = `görüntü ${img.width}×${img.height}${tersCevir ? ' (ters)' : ''}\nkapı ${arDurum}${disarida ? ' dışarıda' : ' içeride'}\nresme dokun: görüntüyü çevir`;
  }
}

function xrKare(frame, now) {
  const ref = renderer.xr.getReferenceSpace();
  if (hitKaynak) {
    const sonuc = frame.getHitTestResults(hitKaynak);
    if (sonuc.length) { const pz = sonuc[0].getPose(ref); if (pz) sonZemin = pz.transform.position.y; }
  }
  if (!landmarker || now - sonTespit < 40) return;
  const pose = frame.getViewerPose(ref); if (!pose) return;
  const view = pose.views[0];
  if (!view.camera) { if (!kameraErisimiYok) { kameraErisimiYok = true; ipucu('Bu telefon AR kamera görüntüsünü paylaşmıyor'); } return; }
  const tex = glBinding.getCameraImage(view.camera);
  if (!tex) return;
  sonTespit = now;
  const img = kameraGoruntusu(tex, view.camera.width, view.camera.height);
  sonKameraKaresi = true;
  elIsle(img, now);
}

// ------------------------------------------------------------------ ana döngü
let onceki = performance.now(), sonCizim = 0;
const yerel = new THREE.Vector3();
function dongu(t, frame) {
  const now = performance.now(); const dt = Math.min(0.1, (now - onceki) / 1000); onceki = now;
  if (frame) xrKare(frame, now);
  if (MOD === 'kamera') kameraModuKare(now);
  if (yurume) {
    const u = Math.min(1, (now - yurume.t0) / yurume.sure); const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    camera.position.lerpVectors(yurume.bas, yurume.hedef, e); camera.updateMatrixWorld();
    if (u >= 1) { const y = yurume; yurume = null; ipucuGuncelle(); y.sonra && y.sonra(); }
  }
  if (animasyon) {
    const u = Math.min(1, (now - animasyon.t0) / animasyon.sure); animasyon.guncelle(u);
    if (u >= 1) { const a = animasyon; animasyon = null; a.bitti(); }
  }
  // içeride mi?
  if (portal.visible) {
    aktifKamera().getWorldPosition(yerel); portal.worldToLocal(yerel);
    const ic = yerel.z < 0.02 && yerel.z > -3.6 && Math.abs(yerel.x) < 2.1;
    const dis = yerel.z > 0.12 || yerel.z < -3.7 || Math.abs(yerel.x) > 2.2;
    if (disarida && ic) { stencilModu(false); ipucuGuncelle(); }
    else if (!disarida && dis) { stencilModu(true); ipucuGuncelle(); }
  }
  // oynatıcı: ilerleme, kaydırma animasyonu, 5 sn sonra seçimi geri al
  if (muzikVar[muzikIdx] && muzikIdx === durum.calan && !durum.durdu && muzik.duration) {
    durum.ilerleme = muzik.currentTime / muzik.duration;
    if (muzik.ended) { durum.ilerleme = 1; }
  }
  if (!durum.durdu && arDurum !== 'KILITLI') {
    if (!(muzikVar[muzikIdx] && muzikIdx === durum.calan)) durum.ilerleme += dt / PARCALAR[durum.calan].sure;
    if (durum.ilerleme >= 1) { durum.ilerleme = 0; durum.calan = mod(durum.calan + 1); if (durum.secili === mod(durum.calan - 1)) durum.secili = durum.calan; muzikAyarla(); }
  }
  if (durum.kaydir !== 0) { durum.kaydir *= Math.pow(0.0005, dt); if (Math.abs(durum.kaydir) < 0.002) durum.kaydir = 0; }
  if (durum.secili !== durum.calan && now - durum.sonKaydirma > 5000) { const d = mod(durum.calan - durum.secili); durum.secili = durum.calan; durum.kaydir = d <= n / 2 ? 1 : -1; durum.sonKaydirma = now; if (arDurum === 'ACIK') ipucuGuncelle(); }
  if (portal.visible && now - sonCizim > 40) { oynaticiCiz(now); sonCizim = now; }
  // efektler
  for (let i = efektler.length - 1; i >= 0; i--) {
    const e = efektler[i]; const u = (now - e.t0) / e.sure;
    if (u < 0) { e.bas && e.bas(); continue; }
    if (u >= 1) { e.bitir(); efektler.splice(i, 1); continue; }
    e.guncelle(u, dt);
  }
  if (now - bildirimZaman > 1100) $('bildirim').classList.remove('goster');
  if (ONIZLEME) onizlemeHareket(dt);
  try { elModeliGuncelle(dt); } catch (e) { tani.hata = 'el modeli: ' + e.message; elGrup.visible = false; }
  if (debugAcik && now - (tani.sonYaz || 0) > 250) taniYaz(now);
  renderer.render(scene, camera);
}

// ------------------------------------------------------------------ AR oturumu
async function arBaslat() {
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: [],
    optionalFeatures: ['camera-access', 'hit-test', 'dom-overlay', 'local-floor'],
    domOverlay: { root: $('hud') },
  });
  await renderer.xr.setSession(session);
  gl = renderer.getContext();
  glBinding = ('XRWebGLBinding' in window) ? new XRWebGLBinding(session, gl) : null;
  const ozellik = session.enabledFeatures ? Array.from(session.enabledFeatures) : null;
  console.log('AR özellikleri:', ozellik);
  try {
    const viewer = await session.requestReferenceSpace('viewer');
    try { hitKaynak = await session.requestHitTestSource({ space: viewer, offsetRay: new XRRay({ x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: -0.55, z: -1, w: 0 }) }); }
    catch { hitKaynak = await session.requestHitTestSource({ space: viewer }); }
  } catch (e) { console.warn('hit-test yok', e); hitKaynak = null; }
  session.addEventListener('end', () => {
    hitKaynak = null; motor.reset();
    if (kameraModunaGec) { kameraModunaGec = false; kameraModuBaslat('Bu telefon AR sırasında kamerayı paylaşmıyor, kamera moduna geçildi.'); return; }
    portal.visible = false; arDurum = 'KILITLI';
    $('giris').style.display = 'flex'; $('hud').style.display = 'none';
  });
  $('giris').style.display = 'none'; $('hud').style.display = 'block';
  arDurum = 'KILITLI'; ipucuGuncelle();
  // kamera görüntüsü gelmiyorsa (camera-access yok) kamera moduna geç
  const kameraVar = !ozellik || ozellik.includes('camera-access');
  if (!kameraVar || !glBinding) { kameraModunaGec = true; session.end(); return; }
  setTimeout(() => { if (renderer.xr.isPresenting && !sonKameraKaresi) { kameraModunaGec = true; session.end(); } }, 4000);
}
let kameraModunaGec = false, sonKameraKaresi = false;

// ------------------------------------------------------------------ kamera modu (WebXR olmadan: arka kamera + jiroskop)
const video = document.createElement('video'); video.playsInline = true; video.muted = true;
video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;display:none';
document.body.prepend(video);
let jiro = null, alfaSifir = null;
function videoEkrana(nx, ny) {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const o = Math.max(innerWidth / vw, innerHeight / vh);
  return { x: (innerWidth - vw * o) / 2 + nx * vw * o, y: (innerHeight - vh * o) / 2 + ny * vh * o };
}
async function kameraModuBaslat(mesaj) {
  MOD = 'kamera';
  $('giris').style.display = 'none'; $('hud').style.display = 'block';
  if (mesaj) { bildir('📷', 'Kamera modu'); }
  try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {}
  const akis = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  video.srcObject = akis; video.style.display = 'block'; await video.play();
  document.body.style.background = 'transparent'; renderer.setClearColor(0x000000, 0);
  camera.fov = 62; camera.aspect = innerWidth / innerHeight; camera.position.copy(kameraBaslangic); camera.updateProjectionMatrix();
  addEventListener('deviceorientation', (e) => { if (e.alpha !== null) jiro = e; });
  try { await navigator.wakeLock?.request('screen'); } catch {}
  arDurum = 'KILITLI'; ipucuGuncelle();
}
const _z = new THREE.Vector3(0, 0, 1), _eu = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
let sonVideoZamani = -1;
function kameraModuKare(now) {
  if (jiro) {
    const D = Math.PI / 180;
    if (alfaSifir === null) alfaSifir = jiro.alpha;
    const yon = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * D;
    _eu.set(jiro.beta * D, (jiro.alpha - alfaSifir) * D, -jiro.gamma * D, 'YXZ');
    camera.quaternion.setFromEuler(_eu); camera.quaternion.multiply(_q1); camera.quaternion.multiply(_q0.setFromAxisAngle(_z, -yon));
  }
  if (camera.aspect !== innerWidth / innerHeight) { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
  camera.updateMatrixWorld();
  if (!landmarker || video.readyState < 2 || video.currentTime === sonVideoZamani || now - sonTespit < 33) return;
  sonVideoZamani = video.currentTime; sonTespit = now;
  try { elIsle(video, now, video.videoWidth, video.videoHeight); } catch (e) { tani.hata = 'el takibi: ' + e.message; }
}

function taniYaz(now) {
  tani.sonYaz = now; const sn = (now - tani.t0) / 1000;
  $('debugYazi').textContent = `mod ${MOD}\nmodel ${tani.model}\ntespit ${(tani.kare / sn).toFixed(1)} kare/sn\nel bulunan kare ${tani.el}/${tani.kare}\npoz ${tani.poz}\nson jest ${tani.jest}\nkapı ${arDurum}${disarida ? ' dışarıda' : ' içeride'}${tani.hata ? '\nHATA ' + tani.hata : ''}`;
}
function rehber(ac) { $('rehber').classList.toggle('acik', ac); }
$('rehberBtn').onclick = () => rehber(!$('rehber').classList.contains('acik'));
$('rehberKapat').onclick = () => { rehber(false); store.set('rehberGoruldu', true); };
$('cik').onclick = () => { const s = renderer.xr.getSession(); if (s) s.end(); else location.href = './'; };
$('debugBtn').onclick = () => { debugAcik = !debugAcik; tani.t0 = performance.now(); tani.kare = 0; tani.el = 0; $('debugPanel').style.display = debugAcik ? 'block' : 'none'; };
$('debugKamera').onclick = () => { tersCevir = !tersCevir; store.set('kameraTers', tersCevir); };
$('hud').addEventListener('beforexrselect', (e) => e.preventDefault());

async function hazirla() {
  const btn = $('baslat'), kbtn = $('kameraBaslat');
  try {
    if (ONIZLEME) { await varliklariYukle(); onizlemeBaslat(); return; }
    if (!window.isSecureContext) throw new Error('Sayfa HTTPS üzerinden açılmalı.');
    let xrVar = false;
    try { xrVar = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'); } catch {}
    kbtn.textContent = 'Oda yükleniyor…';
    await Promise.all([varliklariYukle(), elModeliYukle()]);
    kbtn.disabled = false; kbtn.textContent = 'Kamerayı başlat';
    kbtn.onclick = async () => {
      kbtn.disabled = true; $('hata').textContent = '';
      try { await kameraModuBaslat(); } catch (e) { console.error(e); kbtn.disabled = false; $('hata').textContent = 'Kamera açılamadı: ' + (e.name === 'NotAllowedError' ? 'kamera izni verilmedi.' : (e.message || e)); }
    };
    if (!xrVar) { btn.textContent = 'Bu telefonda gerçek AR yok'; return; }
    btn.disabled = false; btn.textContent = 'Gerçek AR ile başlat (ARCore)';
    btn.onclick = async () => {
      btn.disabled = true; $('hata').textContent = '';
      try { await arBaslat(); }
      catch (e) {
        console.error(e); btn.disabled = false;
        $('hata').textContent = 'AR oturumu açılamadı (' + e.name + ': ' + (e.message || '') + '). "Kamera modunda başlat" ile devam edebilirsin.';
      }
    };
  } catch (e) {
    console.error(e); btn.textContent = 'Kullanılamıyor'; $('hata').textContent = e.message || String(e);
  }
}
$('hud').style.display = 'none';
renderer.setAnimationLoop(dongu);
hazirla();

// ------------------------------------------------------------------ bilgisayar önizlemesi (AR olmadan, klavye/butonla jest)
let yaw = 0, pitch = -0.05; const tuslar = new Set();
function onizlemeBaslat() {
  $('giris').style.display = 'none'; $('hud').style.display = 'block'; $('elDurum').style.display = 'none'; $('debugBtn').style.display = 'none'; $('rehberBtn').style.display = 'none';
  camera.position.set(0, 1.55, 0.9); camera.rotation.order = 'YXZ';
  const bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 66px);display:flex;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:auto;padding:0 12px';
  const btn = (etiket, f) => { const b = document.createElement('button'); b.textContent = etiket; b.className = 'yuzer'; b.style.cssText = 'border:0;border-radius:999px;padding:10px 14px;font:600 14px/1 var(--govde);cursor:pointer'; b.onclick = f; bar.appendChild(b); };
  const j = (id, x, y) => jestGeldi({ ...GESTURES[id], id, t: performance.now(), x, y });
  btn('🔑 Anahtar', () => j('KEY_TURN')); btn('👈', () => j('SWIPE_LEFT')); btn('👉', () => j('SWIPE_RIGHT'));
  btn('👍 Çal', () => j('PLAY')); btn('✋ Durdur', () => j('PAUSE')); btn('🤟 Favori', () => j('LIKE', 0.5, 0.5));
  btn('👎', () => j('UNLIKE', 0.5, 0.5)); btn('🔊', () => j('VOL_UP')); btn('🔉', () => j('VOL_DOWN'));
  btn('⬆ İçeri yürü', () => { if (portal.visible) hedefPos = portal.localToWorld(new THREE.Vector3(0, 1.55, -0.9)); });
  btn('⬇ Dışarı çık', () => { if (portal.visible) hedefPos = portal.localToWorld(new THREE.Vector3(0, 1.55, 1.6)); });
  $('hud').appendChild(bar);
  addEventListener('keydown', (e) => {
    tuslar.add(e.key.toLowerCase());
    const map = { '1': 'KEY_TURN', 'arrowright': 'SWIPE_RIGHT', 'arrowleft': 'SWIPE_LEFT', 'arrowup': 'PLAY', 'arrowdown': 'PAUSE', 'l': 'LIKE', 'k': 'UNLIKE', '+': 'VOL_UP', '=': 'VOL_UP', '-': 'VOL_DOWN' };
    const id = map[e.key.toLowerCase()]; if (id) j(id, 0.5, 0.5);
  });
  addEventListener('keyup', (e) => tuslar.delete(e.key.toLowerCase()));
  let surukle = null;
  $('sahne').addEventListener('pointerdown', (e) => { surukle = { x: e.clientX, y: e.clientY, yaw, pitch, t: performance.now() }; });
  addEventListener('pointerup', (e) => {
    if (surukle && Math.hypot(e.clientX - surukle.x, e.clientY - surukle.y) < 6 && performance.now() - surukle.t < 300 && arDurum === 'ACIK') {
      j('LIKE', e.clientX / innerWidth, e.clientY / innerHeight); // tıklama = favori
    }
    surukle = null;
  });
  addEventListener('pointermove', (e) => { if (!surukle) return; yaw = surukle.yaw - (e.clientX - surukle.x) * 0.004; pitch = Math.max(-1.2, Math.min(1.2, surukle.pitch - (e.clientY - surukle.y) * 0.004)); });
  ipucuGuncelle();
}
let hedefPos = null;
function onizlemeHareket(dt) {
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  const ileri = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), sag = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const v = 1.4 * dt;
  if (tuslar.has('w')) camera.position.addScaledVector(ileri, v);
  if (tuslar.has('s')) camera.position.addScaledVector(ileri, -v);
  if (tuslar.has('a')) camera.position.addScaledVector(sag, -v);
  if (tuslar.has('d')) camera.position.addScaledVector(sag, v);
  if (hedefPos) { camera.position.lerp(hedefPos, 1 - Math.pow(0.02, dt)); if (camera.position.distanceTo(hedefPos) < 0.01) hedefPos = null; }
  camera.updateMatrixWorld();
}
// test kancası
window.__ar = { muzik, get muzikVar() { return muzikVar; }, elVer: (lm, wl, etiket = 'Left') => { sonEl = { lm, wl, etiket, t: performance.now() }; }, get animasyon() { return animasyon; }, kanatPivot, durum, jest: (id, x, y) => jestGeldi({ ...GESTURES[id], id, t: performance.now(), x, y }), camera, portal, get arDurum() { return arDurum; }, get disarida() { return disarida; } };
