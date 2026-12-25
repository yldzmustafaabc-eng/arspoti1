// Küre — kamera görüntüsündeki bedeni ışık parçacıklarına çevirir; ortadaki küre iki elle sıkıştırılıp çekilir.
import * as THREE from 'three';
import { Tutus, AYAR } from './tutus.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const $ = (id) => document.getElementById(id);
const kis = (v, a, b) => Math.max(a, Math.min(b, v));
const yumusat = (a, b, x) => { const u = kis((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// ---------------------------------------------------------------- sahne: z=0 düzleminde ekran yüksekliği 2 birim
const D = 4;
const renderer = new THREE.WebGLRenderer({ canvas: $('sahne'), antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x030406, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(2 * Math.atan(1 / D) * 180 / Math.PI, 1, 0.1, 30); camera.position.z = D;
const uPx = { value: 1 };
function boyutla() {
  const dpr = Math.min(1.75, devicePixelRatio || 1);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); uPx.value = innerHeight * dpr;
}
addEventListener('resize', boyutla); boyutla();

const GURULTU = `
vec3 m289(vec3 x){return x-floor(x/289.)*289.;} vec4 m289(vec4 x){return x-floor(x/289.)*289.;}
vec4 per(vec4 x){return m289((x*34.+1.)*x);}
float snoise(vec3 v){ const vec2 C=vec2(1./6.,1./3.); vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
 vec3 g=step(x0.yzx,x0.xyz), l=1.-g, i1=min(g,l.zxy), i2=max(g,l.zxy); vec3 x1=x0-i1+C.x, x2=x0-i2+C.y, x3=x0-.5; i=m289(i);
 vec4 p=per(per(per(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
 vec3 ns=.142857142857*vec3(2.,.5,1.)-vec3(0.,1.,0.); ns=vec3(.285714285714,-.928571428571,.142857142857);
 vec4 j=p-49.*floor(p*ns.z*ns.z), x_=floor(j*ns.z), y_=floor(j-7.*x_), x=x_*ns.x+ns.yyyy, y=y_*ns.x+ns.yyyy, h=1.-abs(x)-abs(y);
 vec4 b0=vec4(x.xy,y.xy), b1=vec4(x.zw,y.zw), s0=floor(b0)*2.+1., s1=floor(b1)*2.+1., sh=-step(h,vec4(0.));
 vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy, a1=b1.xzyw+s1.xzyw*sh.zzww; vec3 p0=vec3(a0.xy,h.x),p1=vec3(a0.zw,h.y),p2=vec3(a1.xy,h.z),p3=vec3(a1.zw,h.w);
 vec4 n=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)); p0*=n.x;p1*=n.y;p2*=n.z;p3*=n.w;
 vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m*=m; return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3))); }`;

// ---------------------------------------------------------------- küre
const uK = {
  uZaman: { value: 0 }, uEksen: { value: new THREE.Vector3(1, 0, 0) }, uKutup: { value: 1 },
  uSes: { value: 0.5 }, uBas: { value: 0 }, uTut: { value: 0 }, uYakin: { value: 0 },
};
// r(n): el ekseni boyunca kutuplar ele değer (uKutup), çevre hacmi korur gibi şişer ya da incelir
const BICIM = `
uniform float uZaman, uKutup, uSes, uBas, uTut; uniform vec3 uEksen;
float bicim(vec3 n){
  float c = abs(dot(n, uEksen)), r = 1.0;
  if (uKutup < 1.0) { float k = 1.0 - uKutup; r += -k * exp(-(1.0 - c) * 4.8) + k * 0.20 * (1.0 - c * c); }
  else { float k = uKutup - 1.0; r += k * pow(c, 5.0) - min(k, 1.1) * 0.20 * (1.0 - c * c); }
  float g = snoise(n * 0.85 + vec3(0.0, uZaman * 0.35, uZaman * 0.2)) * 0.8 + snoise(n * 1.7 - vec3(uZaman * 0.4)) * 0.22;
  return r + g * (0.018 + uSes * 0.05 + uBas * 0.15 * (0.3 + uSes)) * (1.0 - 0.8 * uTut * pow(c, 10.0));
}`;
const kure = new THREE.Mesh(new THREE.SphereGeometry(1, 176, 112), new THREE.ShaderMaterial({
  uniforms: uK,
  vertexShader: GURULTU + BICIM + `
    varying vec3 vN, vV, vYon; varying float vR;
    void main(){
      vec3 n = normalize(position); float r = bicim(n);
      vec3 t1 = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.,0.,0.) : vec3(0.,1.,0.))), t2 = cross(n, t1); const float e = 0.025;
      vec3 a = normalize(n + t1 * e), b = normalize(n + t2 * e); vec3 P = n * r;
      vec3 N = normalize(cross(a * bicim(a) - P, b * bicim(b) - P)); if (dot(N, n) < 0.0) N = -N;
      vec4 mv = modelViewMatrix * vec4(P, 1.0); vN = normalize(normalMatrix * N); vV = normalize(-mv.xyz); vYon = n; vR = r;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float uSes, uBas, uTut, uYakin, uKutup, uZaman; uniform vec3 uEksen; varying vec3 vN, vV, vYon; varying float vR;
    void main(){
      vec3 N = normalize(vN), V = normalize(vV); float nv = max(dot(N, V), 0.0), f = pow(1.0 - nv, 2.6);
      float isik = 0.16 + uSes * 0.95 + uBas * 0.55 * (0.25 + uSes);
      float sik = clamp(1.0 - uKutup, 0.0, 1.0);
      // içten gelen ışık: ortada sıcak çekirdek, kenarda koyu gül
      vec3 cekirdek = mix(vec3(1.0, 0.44, 0.10), vec3(1.0, 0.80, 0.46), clamp(isik, 0.0, 1.0));
      vec3 govde = vec3(0.62, 0.07, 0.16), golge = vec3(0.10, 0.015, 0.07);
      vec3 c = mix(golge, govde, smoothstep(0.0, 0.75, nv));
      c = mix(c, cekirdek, pow(nv, 2.2 + sik * 2.5) * (0.30 + 0.62 * clamp(isik, 0.0, 1.0)));
      c *= 0.35 + 0.95 * isik;
      c *= mix(0.55, 1.08, smoothstep(0.72, 1.12, vR));               // çöken yer koyulaşır
      vec3 R = reflect(-V, N);                                         // iki yumuşak ışığın yansıması
      c += vec3(1.0, 0.93, 0.85) * (smoothstep(0.80, 0.98, dot(R, normalize(vec3(-0.55, 0.75, 0.55)))) * 0.38 + smoothstep(0.93, 0.995, dot(R, normalize(vec3(0.7, -0.2, 0.6)))) * 0.14);
      c += mix(vec3(1.0, 0.30, 0.42), vec3(0.55, 0.75, 1.0), 0.5 + 0.5 * N.y) * f * (0.42 + 0.35 * uSes);
      float el = exp(-(1.0 - abs(dot(vYon, uEksen))) * 16.0);          // ellerin değdiği yer
      c += vec3(0.75, 0.90, 1.0) * el * (uTut * 0.75 + uYakin * 0.22);
      gl_FragColor = vec4(1.0 - exp(-c * 1.35), 1.0);
    }`,
}));
scene.add(kure);

function noktaDokusu(us) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const r = Math.min(1, Math.hypot(i - 63.5, j - 63.5) / 63.5), k = (j * 128 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255 * Math.pow(1 - r, us); }
  x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
const parilti = (renk, us, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noktaDokusu(us), color: renk, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.renderOrder = z; scene.add(s); return s; };
const hale = parilti(0xff5a2a, 2.6, -2);
const ipucuSol = parilti(0xcfe6ff, 3.2, 6), ipucuSag = parilti(0xcfe6ff, 3.2, 6); // kürenin iki yanında "buradan tut" ışıkları

// ---------------------------------------------------------------- beden iskeleti
// [a, b, z]: a ve b nokta karışımları; z: derinlik (ön kollar kürenin önünde)
const orta = (a, b) => [a, b];
const KEMIK = [
  [orta(7, 8), orta(11, 12), -0.12],                                   // baş-boyun
  [orta(11, 12), orta(23, 24), -0.16], [11, 23, -0.16], [12, 24, -0.16], [11, 12, -0.14], [23, 24, -0.16], // gövde
  [11, 13, 0.02], [13, 15, 0.26], [15, 19, 0.36], [12, 14, 0.02], [14, 16, 0.26], [16, 20, 0.36],          // kollar
  [23, 25, -0.12], [25, 27, -0.12], [27, 31, -0.08], [24, 26, -0.12], [26, 28, -0.12], [28, 32, -0.08],    // bacaklar
];
const KS = KEMIK.length;
function kemikHesapla(P, cik) {
  const al = (t, k) => Array.isArray(t) ? (P[t[0] * 2 + k] + P[t[1] * 2 + k]) / 2 : P[t * 2 + k];
  for (let i = 0; i < KS; i++) { const [a, b] = KEMIK[i]; cik[i * 4] = al(a, 0); cik[i * 4 + 1] = al(a, 1); cik[i * 4 + 2] = al(b, 0); cik[i * 4 + 3] = al(b, 1); }
}
const ham = new Float32Array(66), hedefP = new Float32Array(66), cizP = new Float32Array(66), gor = new Float32Array(33);
const kHam = new Float32Array(KS * 4), kCiz = new Float32Array(KS * 4);
let bedenVar = false, bedenT = -1e9, S = 0.34, SHam = 0.34, bedenGuc = 0;
let en = 16 / 9; // görüntü oranı

// ---------------------------------------------------------------- ışık parçacıkları
const N = 26000;
const pos = new Float32Array(N * 3), oz = new Float32Array(N * 3); // oz: boy, parlaklık, el
const hiz = new Float32Array(N * 2), tT = new Float32Array(N), tU = new Float32Array(N), sert = new Float32Array(N), omur = new Float32Array(N), kenar = new Float32Array(N), dz = new Float32Array(N), faz = new Float32Array(N);
const kem = new Int8Array(N).fill(-1);
for (let i = 0; i < N; i++) {
  const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.9; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r * 0.62; pos[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
  sert[i] = 8 + Math.pow(Math.random(), 1.6) * 26; dz[i] = (Math.random() - 0.5) * 0.1; faz[i] = Math.random() * 6.283; oz[i * 3] = 0.6 + Math.pow(Math.random(), 4) * 1.7;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('oz', new THREE.BufferAttribute(oz, 3).setUsage(THREE.DynamicDrawUsage));
const uP = { uPx, uKure: { value: new THREE.Vector3() }, uIsik: { value: 0.5 }, uR: { value: 0.25 }, uTut: uK.uTut };
const parcacik = new THREE.Points(pGeo, new THREE.ShaderMaterial({
  uniforms: uP, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute vec3 oz; uniform float uPx, uIsik, uR, uTut; uniform vec3 uKure; varying vec3 vC;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = max(1.2, oz.x * uPx * 0.0175 / -mv.z);
      float d = length(position.xy - uKure.xy) / uR;                    // küre bedeni aydınlatır
      float y = exp(-max(0.0, d - 0.9) * 1.15) * uIsik;
      vec3 c = mix(vec3(0.36, 0.60, 1.0), vec3(0.80, 0.92, 1.0), clamp(oz.y, 0.0, 1.0));
      c = mix(c, vec3(1.0, 0.56, 0.26), clamp(y * 0.85, 0.0, 0.85));
      vC = c * oz.y * (0.75 + y * 0.9 + oz.z * (0.35 + uTut * 0.9));
    }`,
  fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - r); gl_FragColor = vec4(vC * a * a * 1.9, 1.0); }`,
}));
parcacik.frustumCulled = false; parcacik.renderOrder = 3; scene.add(parcacik);

let maske = null, mw = 0, mh = 0; const liste = { a: new Int32Array(0), n: 0 };
const dolu = (px, py) => px >= 0 && py >= 0 && px < mw && py < mh && maske[(py | 0) * mw + (px | 0)] > 0.5;
const x2m = (x) => (0.5 - x / (2 * en)) * mw, y2m = (y) => (0.5 - y / 2) * mh; // aynalı
function yenidenBagla(i, uzak) {
  if (!liste.n) return false;
  const k = liste.a[(Math.random() * liste.n) | 0], px = k % mw + Math.random(), py = ((k / mw) | 0) + Math.random();
  const x = (0.5 - px / mw) * 2 * en, y = (0.5 - py / mh) * 2;
  let ei = 0, ed = 1e9, et = 0, eu = 0;
  for (let b = 0; b < KS; b++) {
    const ax = kHam[b * 4], ay = kHam[b * 4 + 1], ex = kHam[b * 4 + 2] - ax, ey = kHam[b * 4 + 3] - ay, L2 = ex * ex + ey * ey + 1e-6;
    const t = ((x - ax) * ex + (y - ay) * ey) / L2, tc = t < 0 ? 0 : t > 1 ? 1 : t, qx = x - ax - ex * tc, qy = y - ay - ey * tc, d = qx * qx + qy * qy;
    if (d < ed) { ed = d; ei = b; et = t; eu = ((y - ay) * ex - (x - ax) * ey) / Math.sqrt(L2) / SHam; }
  }
  kem[i] = ei; tT[i] = et; tU[i] = eu;
  const e = mh * 0.011; kenar[i] = dolu(px + e, py) && dolu(px - e, py) && dolu(px, py + e) && dolu(px, py - e) ? 0 : 1;
  oz[i * 3 + 2] = ei === 8 || ei === 11 ? 1 : (ei === 7 || ei === 10) && et > 0.75 ? 0.6 : 0;
  if (uzak) { omur[i] = 0; pos[i * 3] = x + (Math.random() - 0.5) * 0.12; pos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.12; hiz[i * 2] = hiz[i * 2 + 1] = 0; }
  return true;
}
function maskeyiOku(m, w, h) {
  maske = m; mw = w; mh = h; if (liste.a.length < w * h) liste.a = new Int32Array(w * h);
  let n = 0; for (let k = 0; k < w * h; k++) if (m[k] > 0.5) liste.a[n++] = k; liste.n = n;
}
// Tespit sonucu: lm = 33 nokta (0..1), m = beden maskesi
let sonTespitT = 0;
function isle(lm, m, w, h, t) {
  const yeni = lm && lm.length === 33;
  if (!yeni || !m) return;
  const ilk = t - bedenT > 600, dt = Math.max(0.01, (t - sonTespitT) / 1000); sonTespitT = t; bedenT = t; bedenVar = true;
  for (let i = 0; i < 33; i++) {
    const x = (0.5 - lm[i].x) * 2 * en, y = (0.5 - lm[i].y) * 2; ham[i * 2] = x; ham[i * 2 + 1] = y; gor[i] = lm[i].visibility ?? 1;
    // dururken yumuşak, hızlanınca hızlı (titreme olmadan gecikmesiz)
    const v = Math.hypot(x - hedefP[i * 2], y - hedefP[i * 2 + 1]) / dt, a = ilk ? 1 : kis(0.28 + v * 0.55, 0, 1);
    hedefP[i * 2] += (x - hedefP[i * 2]) * a; hedefP[i * 2 + 1] += (y - hedefP[i * 2 + 1]) * a;
  }
  if (ilk) cizP.set(hedefP);
  const om = Math.hypot(ham[22] - ham[24], ham[23] - ham[25]), gv = Math.hypot((ham[22] + ham[24] - ham[46] - ham[48]) / 2, (ham[23] + ham[25] - ham[47] - ham[49]) / 2);
  SHam = Math.max(0.06, om, gv * 0.68); S += (SHam - S) * (ilk ? 1 : 0.15);
  maskeyiOku(m, w, h); if (liste.n < 40) maskeyiOku(ornekMaske(lm), oc.width, oc.height); // maske boşsa iskeletten doldur
  kemikHesapla(ham, kHam);
  if (liste.n < 40) return;
  for (let i = 0; i < N; i++) {
    const b = kem[i]; if (b < 0) { if (Math.random() < 0.12) yenidenBagla(i, Math.random() < 0.6); continue; }
    if (Math.random() < 0.012) { yenidenBagla(i, true); continue; }
    const ax = kHam[b * 4], ay = kHam[b * 4 + 1], ex = kHam[b * 4 + 2] - ax, ey = kHam[b * 4 + 3] - ay, L = Math.sqrt(ex * ex + ey * ey) + 1e-6, u = tU[i] * SHam / L;
    if (!dolu(x2m(ax + ex * tT[i] - ey * u), y2m(ay + ey * tT[i] + ex * u))) yenidenBagla(i, true);
  }
}

// ---------------------------------------------------------------- ses
const PARCA = '../assets/muzik/this_is_coldplay.mp3';
const muzik = new Audio(); muzik.src = PARCA; muzik.loop = true; muzik.preload = 'auto';
let sb = null, kazanc, suzgec, analiz, fr, bas = 0;
function sesKur() {
  if (sb) { sb.resume(); return muzik.play().catch(() => {}); }
  sb = new (window.AudioContext || window.webkitAudioContext)();
  const k = sb.createMediaElementSource(muzik); analiz = sb.createAnalyser(); analiz.fftSize = 512; analiz.smoothingTimeConstant = 0.55; fr = new Uint8Array(analiz.frequencyBinCount);
  suzgec = sb.createBiquadFilter(); suzgec.type = 'lowpass'; suzgec.Q.value = 0.6; kazanc = sb.createGain(); kazanc.gain.value = 0;
  k.connect(analiz); k.connect(suzgec); suzgec.connect(kazanc); kazanc.connect(sb.destination);
  sb.resume(); return muzik.play().catch(() => {});
}
function sesGuncelle(v, dt) {
  let b = 0;
  if (analiz && !muzik.paused) { analiz.getByteFrequencyData(fr); for (let i = 1; i < 6; i++) b += fr[i] / (5 * 255); b = kis((b - 0.45) * 1.9, 0, 1); }
  bas += (b - bas) * Math.min(1, dt * (b > bas ? 22 : 7));
  if (sb) { kazanc.gain.setTargetAtTime(Math.pow(v, 1.7), sb.currentTime, 0.05); suzgec.frequency.setTargetAtTime(260 * Math.pow(70, Math.min(1, v * 1.35)), sb.currentTime, 0.06); } // sıkışınca boğuklaşır
}

// ---------------------------------------------------------------- küre davranışı
const tutus = new Tutus(0.5);
const yuva = { x: camera.aspect > 1 ? camera.aspect * 0.42 : 0, y: camera.aspect > 1 ? 0.12 : 0.4 }, km = { ...yuva };
let kutup = 1, kutupV = 0, sesG = 0.5, R = 0.25, sonTutma = 0;
const el = (a, b, c) => ({ x: (cizP[a * 2] + cizP[b * 2] + cizP[c * 2]) / 3, y: (cizP[a * 2 + 1] + cizP[b * 2 + 1] + cizP[c * 2 + 1]) / 3, g: gor[a] });
const eksen = new THREE.Vector3(1, 0, 0), eksenH = new THREE.Vector3();
function kureGuncelle(t, dt) {
  const varMi = bedenVar && t - bedenT < 350;
  if (varMi) { const gx = (cizP[22] + cizP[24]) / 2, gy = (cizP[23] + cizP[25]) / 2 - 0.55 * S; const h = 1 - Math.exp(-dt * (tutus.tutuyor ? 0.6 : 2.6)); yuva.x += (gx - yuva.x) * h; yuva.y += (gy - yuva.y) * h; }
  else if (t - bedenT > 2500) { const g = !document.body.classList.contains('oynuyor'), a = camera.aspect; yuva.x += ((g && a > 1 ? a * 0.42 : 0) - yuva.x) * dt * 2; yuva.y += ((g && a <= 1 ? 0.4 : 0.12) - yuva.y) * dt * 2; }
  const eller = varMi ? { sol: el(15, 17, 19), sag: el(16, 18, 20) } : null;
  if (eller && eller.sol.x > eller.sag.x) { const q = eller.sol; eller.sol = eller.sag; eller.sag = q; }
  tutus.guncelle(eller, yuva, S, t);
  if (tutus.olay) sonTutma = t;
  R += ((t - bedenT < 2500 ? AYAR.yaricap * S : document.body.classList.contains('oynuyor') ? 0.27 : 0.4) - R) * Math.min(1, dt * 3);
  let hk = 1, hx = yuva.x, hy = yuva.y; eksenH.set(1, 0, 0);
  if (tutus.tutuyor && eller) {
    const { sol, sag } = eller; hx = (sol.x + sag.x) / 2; hy = (sol.y + sag.y) / 2;
    hk = kis((tutus.aralik / 2 - 0.1 * S) / R, 0.16, 3.2); eksenH.set(sag.x - sol.x, sag.y - sol.y, 0).normalize();
  }
  // yaylı kutup: bırakınca sallanarak yuvarlağa döner
  const sr = tutus.tutuyor ? 420 : 120, sn = tutus.tutuyor ? 34 : 7;
  for (let i = 0; i < 2; i++) { const q = dt / 2; kutupV += ((hk - kutup) * sr - kutupV * sn) * q; kutup += kutupV * q; }
  kutup = Math.max(0.12, kutup);
  const hq = 1 - Math.exp(-dt * (tutus.tutuyor ? 16 : 6)); km.x += (hx - km.x) * hq; km.y += (hy - km.y) * hq;
  eksen.lerp(eksenH, tutus.tutuyor ? hq : dt * 1.5).normalize();
  sesG += (tutus.ses - sesG) * Math.min(1, dt * 14);
  uK.uZaman.value += dt * (0.5 + sesG * 0.9 + bas); uK.uEksen.value.copy(eksen); uK.uKutup.value = kutup; uK.uSes.value = sesG; uK.uBas.value = bas;
  uK.uTut.value += ((tutus.tutuyor ? 1 : 0) - uK.uTut.value) * Math.min(1, dt * 9); uK.uYakin.value += (tutus.yakinlik - uK.uYakin.value) * Math.min(1, dt * 6);
  const nefes = 1 + Math.sin(t / 900) * 0.012;
  kure.position.set(km.x, km.y, 0); kure.scale.setScalar(R * nefes * (1 + uK.uYakin.value * (1 - uK.uTut.value) * 0.05));
  hale.position.set(km.x, km.y, -0.3); hale.scale.setScalar(R * (5 + sesG * 4 + bas * 2)); hale.material.opacity = 0.1 + sesG * 0.3 + bas * 0.18 * (0.3 + sesG);
  // ipucu: bir süre tutan olmazsa iki yandan küreye doğru süzülen ışıklar
  const bek = varMi && !tutus.tutuyor && t - Math.max(sonTutma, basT) > 6000 ? 1 : 0, u = (t % 2600) / 2600, ko = R * (2.5 - 1.35 * yumusat(0, 0.6, u)), op = bek * yumusat(0, 0.15, u) * (1 - yumusat(0.65, 1, u));
  ipucuSol.position.set(km.x - ko, km.y, 0.4); ipucuSag.position.set(km.x + ko, km.y, 0.4);
  for (const s of [ipucuSol, ipucuSag]) { s.scale.setScalar(R * 0.75); s.material.opacity += (op - s.material.opacity) * Math.min(1, dt * 10); }
  uP.uKure.value.copy(kure.position); uP.uR.value = R; uP.uIsik.value = 0.12 + sesG * 0.75 + bas * 0.4 * (0.2 + sesG);
}
let basT = performance.now();

function parcacikGuncelle(t, dt) {
  const canli = bedenVar && t - bedenT < 450; bedenGuc += ((canli ? 1 : 0) - bedenGuc) * Math.min(1, dt * (canli ? 4 : 1.6));
  if (bedenVar && !canli) { bedenVar = false; kem.fill(-1); for (let i = 0; i < N; i++) { hiz[i * 2] += (Math.random() - 0.5) * 0.5; hiz[i * 2 + 1] += (Math.random() - 0.35) * 0.4; } } // beden gidince ışık dağılır
  const y = 1 - Math.exp(-dt * 26); for (let i = 0; i < 66; i++) cizP[i] += (hedefP[i] - cizP[i]) * y;
  kemikHesapla(cizP, kCiz);
  const z = t / 1000;
  for (let i = 0; i < N; i++) {
    const b = kem[i], i3 = i * 3, i2 = i * 2;
    if (b >= 0) {
      const ax = kCiz[b * 4], ay = kCiz[b * 4 + 1], ex = kCiz[b * 4 + 2] - ax, ey = kCiz[b * 4 + 3] - ay, L = Math.sqrt(ex * ex + ey * ey) + 1e-6, u = tU[i] * S / L;
      const zz = KEMIK[b][2] + dz[i], pr = (D - zz) / D; // derinlikteki kaymayı düzelt
      const tx = (ax + ex * tT[i] - ey * u) * pr + Math.sin(z * 1.3 + faz[i]) * 0.0035, ty = (ay + ey * tT[i] + ex * u) * pr + Math.cos(z * 1.1 + faz[i] * 1.7) * 0.0035;
      const q = 1 - Math.exp(-dt * sert[i]), dx = tx - pos[i3], dy = ty - pos[i3 + 1];
      pos[i3] += dx * q; pos[i3 + 1] += dy * q; pos[i3 + 2] += (zz - pos[i3 + 2]) * q;
      omur[i] = Math.min(1, omur[i] + dt * 3.2);
      const iz = Math.min(1, Math.abs(dx) + Math.abs(dy)) * 1.6; // geride kalan ışık, hareketin izini çizer
      oz[i3 + 1] = omur[i] * (0.34 + kenar[i] * 0.62 + iz * 0.5) * (0.85 + 0.15 * Math.sin(z * 2.2 + faz[i]));
    } else {
      hiz[i2] *= 1 - dt * 0.9; hiz[i2 + 1] *= 1 - dt * 0.9;
      pos[i3] += (hiz[i2] + Math.sin(z * 0.23 + faz[i]) * 0.02) * dt; pos[i3 + 1] += (hiz[i2 + 1] + Math.cos(z * 0.19 + faz[i] * 1.3) * 0.02) * dt;
      omur[i] = 0; const h = 0.05 + 0.05 * Math.sin(z * 0.6 + faz[i]); oz[i3 + 1] += (h - oz[i3 + 1]) * Math.min(1, dt * 1.2); oz[i3 + 2] = 0;
    }
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.oz.needsUpdate = true;
}

// ---------------------------------------------------------------- kamera ve vücut takibi
const video = document.createElement('video'); video.playsInline = true; video.muted = true;
const kucuk = document.createElement('canvas'), kx = kucuk.getContext('2d', { willReadFrequently: false });
let takipci = null, sonVideoT = -1, kare = 0, elKare = 0, kareT0 = performance.now(), hz = 0, hata = '', delege = '';
async function takipciYukle() {
  const { FilesetResolver, PoseLandmarker } = await import(MP + '/vision_bundle.mjs');
  const v = await FilesetResolver.forVisionTasks(MP + '/wasm');
  const op = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  // CPU: GPU kipinde beden maskesi bazı bilgisayarlarda (macOS) tamamen boş dönüyor, hız ise aynı
  takipci = await PoseLandmarker.createFromOptions(v, op('CPU')); delege = 'CPU';
}
function tespit(t) {
  if (!takipci || video.readyState < 2 || video.currentTime === sonVideoT) return;
  sonVideoT = video.currentTime; const vw = video.videoWidth, vh = video.videoHeight; en = vw / vh;
  const h = 360, w = Math.round(h * en); if (kucuk.width !== w) { kucuk.width = w; kucuk.height = h; }
  kx.drawImage(video, 0, 0, w, h);
  takipci.detectForVideo(kucuk, t, (r) => {
    kare++; const m = r.segmentationMasks && r.segmentationMasks[0];
    if (r.landmarks && r.landmarks[0] && m) { elKare++; isle(r.landmarks[0], Float32Array.from(m.getAsFloat32Array()), m.width, m.height, t); }
  });
}
let akis = null;
async function kameraAc(id) {
  if (akis) akis.getTracks().forEach(t => t.stop());
  const v = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }; if (id) v.deviceId = { exact: id };
  akis = await navigator.mediaDevices.getUserMedia({ audio: false, video: v }); video.srcObject = akis; await video.play();
}
const simdikiKamera = () => akis && akis.getVideoTracks()[0].getSettings().deviceId;
async function kameralariListele() {
  const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'), s = $('kameralar'); s.textContent = '';
  l.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Kamera ' + (i + 1); s.append(o); }); s.value = simdikiKamera() || ''; return l;
}
const kayit = { al() { try { return localStorage.getItem('kure.kamera'); } catch { return null; } }, yaz(v) { try { localStorage.setItem('kure.kamera', v); } catch {} } };
async function basla() {
  $('basla').disabled = true; $('hata').textContent = ''; ornek = false; sesKur();
  try {
    await kameraAc(); let l = await kameralariListele();
    const istenen = l.find(d => d.deviceId === kayit.al()) || l.find(d => /fuji|x-s20/i.test(d.label)); // Fujifilm bağlıysa kendiliğinden seç
    if (istenen && istenen.deviceId !== simdikiKamera()) { await kameraAc(istenen.deviceId).catch(() => kameraAc()); $('kameralar').value = simdikiKamera(); }
    girisiKapat();
  } catch (e) {
    console.error(e);
    $('hata').textContent = e.name === 'NotAllowedError' ? 'Kamera izni verilmedi. Adres çubuğundaki kamera simgesinden izin verip tekrar dene.' : e.name === 'NotFoundError' ? 'Kamera bulunamadı. Kabloyu ve kameranın USB webcam modunda olduğunu kontrol et.' : e.name === 'NotReadableError' ? 'Kamerayı başka bir program kullanıyor. O programı kapatıp tekrar dene.' : 'Kamera açılamadı: ' + e.message;
  }
  $('basla').disabled = false;
}
function girisiKapat() { document.body.classList.add('oynuyor'); basT = performance.now(); }
$('basla').onclick = basla;
$('ornek').onclick = () => { ornek = true; ornekT0 = performance.now(); sesKur(); girisiKapat(); };
$('kameralar').onchange = async (e) => { try { ornek = false; await kameraAc(e.target.value); kayit.yaz(e.target.value); } catch (x) { hata = 'kamera: ' + x.message; $('tani').classList.add('acik'); } };
const tam = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
$('tamEkran').onclick = tam;
addEventListener('keydown', (e) => { if (e.target.tagName === 'SELECT') return; if (e.key === 'f') tam(); if (e.key === 'd') $('tani').classList.toggle('acik'); });
let fareZ = 0; addEventListener('pointermove', () => { document.body.classList.add('fare'); clearTimeout(fareZ); fareZ = setTimeout(() => document.body.classList.remove('fare'), 2200); });
addEventListener('error', (e) => { hata = String(e.message).slice(0, 140); }); addEventListener('unhandledrejection', (e) => { hata = String(e.reason && e.reason.message || e.reason).slice(0, 140); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && sb) sb.resume(); });

// ---------------------------------------------------------------- kamerasız örnek beden (deneme ve sunum yedeği)
let ornek = false, ornekT0 = 0, ornekSon = 0; const oc = document.createElement('canvas'); oc.width = 480; oc.height = 270; const ox = oc.getContext('2d', { willReadFrequently: true });
function ornekPoz(s) { // s: saniye. Eller: aşağıda → küreye → sıkıştır → çek → indir
  const d = s % 15, g = (a, b) => yumusat(a, b, d);
  const kalk = g(1.5, 2.6) - g(12.6, 13.6); let ac = 0.76; ac -= 0.46 * g(4, 5.6); ac += 1.0 * g(7, 9.4); ac -= 0.35 * g(10.6, 11.8);
  const sal = Math.sin(s * 0.9) * 0.012, W = 0.1, o = 0.5 + sal, P = Array.from({ length: 33 }, () => ({ x: o, y: 0.2, visibility: 1 }));
  const ko = (i, x, y) => { P[i].x = o + x * 270 / 480; P[i].y = y; };
  ko(0, 0, 0.17); for (let i = 1; i < 11; i++) ko(i, (i % 2 ? 1 : -1) * 0.035, 0.165);
  for (const [sg, a] of [[1, 0], [-1, 1]]) {
    ko(11 + a, sg * W, 0.285); ko(23 + a, sg * W * 0.62, 0.54); ko(25 + a, sg * W * 0.72, 0.72); ko(27 + a, sg * W * 0.8, 0.9); ko(29 + a, sg * W * 0.8, 0.92); ko(31 + a, sg * W * 1.15, 0.935);
    const ex = sg * (W * 1.5 + (W * 2 * ac - W * 1.5) * kalk), ey = 0.57 + (0.4 - 0.57) * kalk; // bilek
    const dx = sg * (W * 1.45 + W * 0.55 * kalk * Math.max(0.35, ac)), dy = 0.43 + 0.02 * kalk; // dirsek
    ko(13 + a, dx, dy); ko(15 + a, ex, ey); const ux = -sg * 0.0 * kalk, uy = 0.035 - 0.075 * kalk; ko(17 + a, ex + ux + sg * 0.008, ey + uy); ko(19 + a, ex + ux, ey + uy); ko(21 + a, ex - sg * 0.02, ey + uy * 0.5);
  }
  return P;
}
function ornekMaske(P) {
  const w = oc.width, h = oc.height, x = ox; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const c = (k, ...n) => { x.lineWidth = k * h; x.beginPath(); n.forEach((i, j) => x[j ? 'lineTo' : 'moveTo'](P[i].x * w, P[i].y * h)); x.stroke(); };
  x.beginPath(); x.ellipse(P[0].x * w, P[0].y * h, 0.05 * h, 0.067 * h, 0, 0, 7); x.fill(); x.lineWidth = 0.05 * h; x.beginPath(); x.moveTo(P[0].x * w, P[0].y * h); x.lineTo((P[11].x + P[12].x) / 2 * w, (P[11].y + P[12].y) / 2 * h); x.stroke();
  x.lineWidth = 0.075 * h; x.beginPath(); [11, 12, 24, 23].forEach((i, j) => x[j ? 'lineTo' : 'moveTo'](P[i].x * w, P[i].y * h)); x.closePath(); x.fill(); x.stroke();
  c(0.066, 11, 13); c(0.066, 12, 14); c(0.05, 13, 15); c(0.05, 14, 16); c(0.045, 15, 19); c(0.045, 16, 20); c(0.092, 23, 25); c(0.092, 24, 26); c(0.068, 25, 27); c(0.068, 26, 28); c(0.05, 27, 31); c(0.05, 28, 32);
  const im = x.getImageData(0, 0, w, h).data, m = new Float32Array(w * h); for (let i = 0; i < m.length; i++) m[i] = im[i * 4] / 255; return m;
}

// ---------------------------------------------------------------- döngü
let onceki = performance.now(), fps = 0;
function adim(t, dt) {
  if (ornek) { if (t - ornekSon > 32) { ornekSon = t; en = 480 / 270; const P = ornekPoz((t - ornekT0) / 1000); isle(P, ornekMaske(P), 480, 270, t); } }
  else { try { tespit(t); } catch (e) { hata = 'takip: ' + e.message; } }
  parcacikGuncelle(t, dt); kureGuncelle(t, dt); sesGuncelle(document.body.classList.contains('oynuyor') ? sesG : 0, dt); renderer.render(scene, camera);
}
function dongu() {
  const t = performance.now(), dt = Math.min(0.05, (t - onceki) / 1000); fps += (1000 / Math.max(1, t - onceki) - fps) * 0.05; onceki = t; adim(t, dt);
  if (t - kareT0 > 1000) {
    hz = kare * 1000 / (t - kareT0);
    if ($('tani').classList.contains('acik')) $('tani').textContent = `çizim    ${fps.toFixed(0)} kare/sn\ntakip    ${hz.toFixed(0)} kare/sn (${delege || 'yükleniyor'})\nkamera   ${akis ? akis.getVideoTracks()[0].label + ' ' + video.videoWidth + '×' + video.videoHeight : ornek ? 'örnek beden' : 'kapalı'}\nbeden    ${bedenVar ? 'var' : 'yok'}  (${elKare}/${kare})\nküre     ${tutus.tutuyor ? 'tutuluyor' : 'boşta'}\nses      %${Math.round(tutus.ses * 100)}${hata ? '\nHATA ' + hata : ''}`;
    kareT0 = t; kare = elKare = 0;
  }
}
renderer.setAnimationLoop(dongu);
takipciYukle().then(() => { $('basla').disabled = false; $('basla').textContent = 'Kamerayı aç'; }).catch((e) => { console.error(e); $('basla').textContent = 'Takip yüklenemedi'; $('hata').textContent = 'Vücut takibi yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yenile.'; hata = e.message; });
if (new URLSearchParams(location.search).has('ornek')) { ornek = true; ornekT0 = performance.now(); girisiKapat(); }

window.__kure = { tutus, isle, adim, renderer, get kutup() { return kutup; }, get S() { return S; }, get hata() { return hata; }, get bedenVar() { return bedenVar; }, set ornekT0(v) { ornekT0 = v; }, basla, muzik, get hz() { return hz; }, get delege() { return delege; } };
