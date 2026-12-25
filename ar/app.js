// AR Müzik Odası — soyut sürüm: yazısız, ikonsuz; müzik ışık formlarıyla, kontrol doğal jestlerle
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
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
const easeOutBack = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const easeInOut = (u) => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

// ------------------------------------------------------------------ sahne
const renderer = new THREE.WebGLRenderer({ canvas: $('sahne'), antialias: true, alpha: true, stencil: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 80);
scene.add(camera);
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
function aktifKamera() {
  if (renderer.xr.isPresenting) { const xc = renderer.xr.getCamera(); return xc.cameras && xc.cameras[0] ? xc.cameras[0] : xc; }
  return camera;
}

// ------------------------------------------------------------------ eşik (portal) ve boşluk
const portal = new THREE.Group(); portal.visible = false; scene.add(portal);
const stencilMats = new Set();
function stencilEkle(obj) { obj.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => stencilMats.add(m)); }); }
let disarida = true;
function stencilModu(disari) {
  disarida = disari;
  for (const m of stencilMats) {
    m.stencilWrite = disari; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc;
    m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
  }
}
const KAPI_G = 0.9, KAPI_Y = 2.1;
// eşik boşluğu: yalnızca bu dikdörtgenin içinden boşluk görünür (dışarıdayken)
const maske = new THREE.Mesh(new THREE.PlaneGeometry(KAPI_G, KAPI_Y), new THREE.MeshBasicMaterial({
  colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1,
  stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
}));
maske.position.set(0, KAPI_Y / 2, 0.001); maske.renderOrder = -10; portal.add(maske);

// eşiğin çerçevesi: dört ince ışık çizgisi
const cerceveMat = new THREE.MeshBasicMaterial({ color: 0xdff8ff, toneMapped: false, transparent: true, opacity: 0.9 });
const cerceve = new THREE.Group(); portal.add(cerceve);
for (const [w, h, x, y] of [[0.012, KAPI_Y, -KAPI_G / 2, KAPI_Y / 2], [0.012, KAPI_Y, KAPI_G / 2, KAPI_Y / 2], [KAPI_G + 0.012, 0.012, 0, KAPI_Y], [KAPI_G + 0.012, 0.012, 0, 0.003]]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), cerceveMat); m.position.set(x, y, 0); cerceve.add(m);
}

// zar: eşiği kapatan, nefes alır gibi sana doğru kabaran ışık yüzeyi. İtince dalgalanıp çözülür.
const zarMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { uZaman: { value: 0 }, uNefes: { value: 0 }, uEl: { value: new THREE.Vector3(0.5, 0.5, 0) }, uDalga: { value: -1 }, uAcik: { value: 0 } },
  vertexShader: `
    uniform float uZaman, uNefes, uDalga, uAcik; uniform vec3 uEl; varying vec2 vUv; varying float vK;
    void main(){
      vUv = uv; vec3 p = position;
      vec2 q = (uv - 0.5) * vec2(0.9, 2.1);
      float kabar = uNefes * exp(-dot(q, q) * 2.2) * 0.07;
      vec2 e = (uv - uEl.xy) * vec2(0.9, 2.1);
      kabar += uEl.z * exp(-dot(e, e) * 9.0) * 0.06;
      float d = length(q);
      float dalga = uDalga >= 0.0 ? sin(d * 26.0 - uDalga * 18.0) * exp(-uDalga * 2.2) * 0.05 * smoothstep(uDalga * 1.4 + 0.2, 0.0, d) : 0.0;
      p.z += kabar + dalga; vK = kabar * 12.0 + abs(dalga) * 18.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `
    uniform float uZaman, uAcik; varying vec2 vUv; varying float vK;
    void main(){
      vec2 q = vUv * vec2(0.9, 2.1);
      float akis = sin(q.y * 34.0 + sin(q.x * 9.0 + uZaman * 0.7) * 2.5 - uZaman * 1.3) * 0.5 + 0.5;
      float cizgi = smoothstep(0.92, 1.0, akis);
      vec3 renk = mix(vec3(0.25, 0.55, 0.9), vec3(0.75, 0.95, 1.0), vUv.y) ;
      float kenar = smoothstep(0.0, 0.06, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y) * 0.43));
      float a = (0.10 + cizgi * 0.35 + vK * 0.5) * kenar * (1.0 - uAcik);
      gl_FragColor = vec4(renk * (0.6 + vK), a);
    }`,
});
const zar = new THREE.Mesh(new THREE.PlaneGeometry(KAPI_G, KAPI_Y, 36, 84), zarMat);
zar.position.set(0, KAPI_Y / 2, 0.004); zar.renderOrder = 5; portal.add(zar);

// boşluk: içeriyi saran karanlık küre (yalnızca eşikten ya da içeriden görünür)
const bosluk = new THREE.Mesh(new THREE.SphereGeometry(22, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP;
    void main(){
      float y = vP.y;
      vec3 alt = vec3(0.004, 0.006, 0.012), ufuk = vec3(0.02, 0.03, 0.06), ust = vec3(0.006, 0.008, 0.02);
      vec3 c = y < 0.0 ? mix(ufuk, alt, smoothstep(0.0, -0.5, y)) : mix(ufuk, ust, smoothstep(0.0, 0.6, y));
      c += vec3(0.05, 0.08, 0.14) * exp(-abs(y) * 14.0) * 0.6;
      gl_FragColor = vec4(c, 1.0);
    }`,
}));
bosluk.position.set(0, 1.4, -4); bosluk.renderOrder = -5; portal.add(bosluk);

// toz: derinlik hissi veren, yavaşça süzülen ışık zerreleri
const TOZ = 1400;
const tozGeo = new THREE.BufferGeometry();
{
  const p = new Float32Array(TOZ * 3);
  for (let i = 0; i < TOZ; i++) { p[i * 3] = (Math.random() - 0.5) * 16; p[i * 3 + 1] = Math.random() * 5 - 0.5; p[i * 3 + 2] = -1.4 - Math.random() * 14; }
  tozGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
}
function noktaDokusu() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
const NOKTA = noktaDokusu();
const toz = new THREE.Points(tozGeo, new THREE.PointsMaterial({ size: 0.028, map: NOKTA, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9fc6ff, toneMapped: false }));
portal.add(toz);
// zemin: formların altında yumuşak bir ışık havuzu (mekânın yeri belli olsun)
const havuz = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  uniforms: { uRenk: { value: new THREE.Color(0x3a6bff) }, uGuc: { value: 0.25 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 uRenk; uniform float uGuc; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = exp(-d * d * 3.5) * uGuc; float h = smoothstep(0.02, 0.0, abs(fract(d * 6.0) - 0.5) - 0.47) * exp(-d * 2.5) * 0.25; gl_FragColor = vec4(uRenk * (a + h * uGuc), 1.0); }',
}));
havuz.rotation.x = -Math.PI / 2; havuz.position.set(0, 0.01, -2.4); portal.add(havuz);

// ------------------------------------------------------------------ ses formları (her şarkı bir ışık formu)
const PARCALAR = [
  { ses: 'the_scientist.mp3', renk: [0x2a64ff, 0x9fe8ff], frek: 1.3, sivri: 0.09, hiz: 0.30 },
  { ses: 'this_is_coldplay.mp3', renk: [0xff7a1a, 0xff3f9a], frek: 2.1, sivri: 0.14, hiz: 0.55 },
  { ses: 'a_sky_full_of_stars.mp3', renk: [0x6a3dff, 0xff79e6], frek: 3.3, sivri: 0.2, hiz: 0.85 },
];
const n = PARCALAR.length;
const mod = (i) => ((i % n) + n) % n;
const GURULTU = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;} vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;
function formMalzemesi(p) {
  return new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: {
      uZaman: { value: Math.random() * 10 }, uEnerji: { value: 0 }, uSivri: { value: p.sivri }, uFrek: { value: p.frek },
      uRenk1: { value: new THREE.Color(p.renk[0]) }, uRenk2: { value: new THREE.Color(p.renk[1]) },
      uParlak: { value: 0.3 }, uSoluk: { value: 0 }, uTitre: { value: 0 },
    },
    vertexShader: GURULTU + `
      uniform float uZaman, uEnerji, uSivri, uFrek, uTitre; varying vec3 vN, vV; varying float vD;
      void main(){
        float nn = snoise(normal * uFrek + vec3(0.0, uZaman, uZaman * 0.4));
        float d = nn * (uSivri + uEnerji * 0.16) + sin(position.y * 40.0 + uZaman * 30.0) * uTitre * 0.02;
        vec3 p = position + normal * d; vD = nn;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uRenk1, uRenk2; uniform float uParlak, uSoluk; varying vec3 vN, vV; varying float vD;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        vec3 c = mix(uRenk1, uRenk2, smoothstep(-0.6, 0.8, vD));
        c = c * (0.25 + 0.75 * uParlak) + f * (0.7 + 1.2 * uParlak) * mix(uRenk2, vec3(1.0), 0.45);
        float g = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(c, vec3(g) * 0.35, uSoluk);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
// kameraya bakan yardımcı: hale, taç yapraklar, ilerleme yörüngesi
const ilerlemeGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, i) => { const a = Math.PI / 2 - i / 128 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0); }));
function yaprakDokusu() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(32, 256); x.bezierCurveTo(-10, 160, 10, 30, 32, 0); x.bezierCurveTo(54, 30, 74, 160, 32, 256); x.fill();
  return new THREE.CanvasTexture(c);
}
const YAPRAK = yaprakDokusu();
const formlar = PARCALAR.map((p, i) => {
  const g = new THREE.Group(); portal.add(g);
  const govde = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 18), formMalzemesi(p)); g.add(govde);
  const hale = new THREE.Sprite(new THREE.SpriteMaterial({ map: NOKTA, color: p.renk[0], transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  hale.scale.setScalar(1.3); g.add(hale);
  const yuz = new THREE.Group(); g.add(yuz); // her karede kameraya döner
  const ilerleme = new THREE.Line(ilerlemeGeo, new THREE.LineBasicMaterial({ color: p.renk[1], transparent: true, opacity: 0.6, toneMapped: false }));
  ilerleme.geometry = ilerlemeGeo.clone(); ilerleme.geometry.setDrawRange(0, 0); yuz.add(ilerleme);
  const nokta = new THREE.Sprite(new THREE.SpriteMaterial({ map: NOKTA, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  nokta.scale.setScalar(0.06); nokta.visible = false; yuz.add(nokta);
  const tac = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.005, 8, 120), new THREE.MeshBasicMaterial({ color: p.renk[1], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  yuz.add(tac);
  const yapraklar = Array.from({ length: 10 }, (_, k) => {
    const piv = new THREE.Group(); piv.rotation.z = k / 10 * Math.PI * 2; yuz.add(piv);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.3).translate(0, 0.15, 0), new THREE.MeshBasicMaterial({ map: YAPRAK, color: k % 2 ? p.renk[0] : p.renk[1], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.position.y = 0.12; piv.add(m); return m;
  });
  return { i, p, g, govde, hale, yuz, ilerleme, nokta, tac, yapraklar, mat: govde.material,
    hedef: new THREE.Vector3(), olcek: 1, yakin: 0, enerji: 0, tacGuc: 0, acilma: -1, salla: -1e9, gecis: 0 };
});
formlar.forEach(f => stencilEkle(f.g));
stencilEkle(bosluk); stencilEkle(toz); stencilEkle(havuz);
const SLOT = [new THREE.Vector3(0, 1.4, -2.4), new THREE.Vector3(0.62, 1.58, -3.0), new THREE.Vector3(-0.62, 1.58, -3.0)];

// dalga halkaları ve dağılan parçacıklar
const efektler = [];
function halkaYay(f, guc = 1) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.3, 96), new THREE.MeshBasicMaterial({ color: f.p.renk[1], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
  f.yuz.add(m); stencilEkle(m); stencilModu(disarida);
  efektler.push({ t0: performance.now(), sure: 1300, guncelle(u) { m.scale.setScalar(1 + u * 2.4 * guc); m.material.opacity = (1 - u) * 0.55 * guc; }, bitir() { f.yuz.remove(m); m.geometry.dispose(); m.material.dispose(); } });
}
function dagil(f) {
  const N = 90, p = new Float32Array(N * 3), v = [];
  for (let k = 0; k < N; k++) { const a = Math.random() * Math.PI * 2; p[k * 3] = Math.cos(a) * 0.31; p[k * 3 + 1] = Math.sin(a) * 0.31; v.push(new THREE.Vector3(Math.cos(a) * (0.2 + Math.random() * 0.4), Math.sin(a) * 0.3 + 0.1, (Math.random() - 0.5) * 0.3)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.03, map: NOKTA, color: f.p.renk[1], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  f.yuz.add(pts); stencilEkle(pts); stencilModu(disarida);
  efektler.push({ t0: performance.now(), sure: 1600, guncelle(u, dt) {
    for (let k = 0; k < N; k++) { v[k].y -= 0.9 * dt; p[k * 3] += v[k].x * dt; p[k * 3 + 1] += v[k].y * dt; p[k * 3 + 2] += v[k].z * dt; }
    geo.attributes.position.needsUpdate = true; pts.material.opacity = 1 - u;
  }, bitir() { f.yuz.remove(pts); geo.dispose(); pts.material.dispose(); } });
}

// ------------------------------------------------------------------ müzik ve ses analizi
const muzik = new Audio(); muzik.preload = 'auto'; muzik.crossOrigin = 'anonymous';
let muzikIdx = -1; const muzikVar = {};
const durum = { secili: 0, calan: -1, durdu: true, ses: 60, begeni: new Set(), hover: -1, ilerleme: 0 };
let sesBaglam = null, analiz = null, frekans = null, seviye = 0, ortSeviye = 0, sonVurus = 0;
function sesAnaliziHazirla() {
  if (sesBaglam) { sesBaglam.resume?.(); return; }
  try {
    sesBaglam = new (window.AudioContext || window.webkitAudioContext)();
    const kaynak = sesBaglam.createMediaElementSource(muzik);
    analiz = sesBaglam.createAnalyser(); analiz.fftSize = 256; analiz.smoothingTimeConstant = 0.6;
    kaynak.connect(analiz); analiz.connect(sesBaglam.destination);
    frekans = new Uint8Array(analiz.frequencyBinCount);
  } catch (e) { console.warn('ses analizi yok', e); }
}
function muzikAyarla() {
  if (durum.calan < 0) { muzik.pause(); return; }
  const p = PARCALAR[durum.calan];
  if (muzikIdx !== durum.calan) {
    muzikIdx = durum.calan;
    muzik.src = A + 'muzik/' + p.ses; muzik.currentTime = 0;
    muzik.onloadedmetadata = () => { muzikVar[muzikIdx] = true; };
    muzik.onerror = () => { muzikVar[muzikIdx] = false; };
  }
  muzik.volume = durum.ses / 100;
  if (durum.durdu) muzik.pause(); else muzik.play().catch(() => {});
}
function seviyeOlc(now, dt) {
  let s = 0;
  if (analiz && !muzik.paused) {
    analiz.getByteFrequencyData(frekans);
    let t = 0; for (let k = 1; k < 14; k++) t += frekans[k]; s = t / (13 * 255);
  } else if (!durum.durdu && durum.calan >= 0) s = 0.35 + 0.25 * Math.max(0, Math.sin(now / 1000 * Math.PI * 2 * 1.9)) ** 6; // analiz yoksa sahte nabız
  seviye += (s - seviye) * Math.min(1, dt * 18); ortSeviye += (seviye - ortSeviye) * Math.min(1, dt * 1.5);
  if (seviye - ortSeviye > 0.09 && now - sonVurus > 320 && durum.calan >= 0 && !durum.durdu) { sonVurus = now; halkaYay(formlar[durum.calan], 0.6 + Math.min(1, (seviye - ortSeviye) * 5) * 0.6); }
}

// ------------------------------------------------------------------ çizgisel el (gerçek el ve öğretici hayalet el)
const EL_CIZGILER = [
  { n: [0, 1, 5, 9, 13, 17], kapali: true },
  { n: [1, 2, 3, 4] },
  { n: [5, 6, 7, 8] }, { n: [9, 10, 11, 12] }, { n: [13, 14, 15, 16] }, { n: [17, 18, 19, 20] },
];
const EL_ADIM = 8;
const _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
class CizgiEl {
  constructor({ renk, hale, kalin, haleKalin, haleOpak }) {
    this.grup = new THREE.Group(); camera.add(this.grup); this.grup.visible = false;
    this.haleMat = new LineMaterial({ color: hale, linewidth: haleKalin, transparent: true, opacity: haleOpak, depthTest: false, depthWrite: false });
    this.cekMat = new LineMaterial({ color: renk, linewidth: kalin, transparent: true, opacity: 1, depthTest: false, depthWrite: false });
    this.uMat = new THREE.MeshBasicMaterial({ color: hale, transparent: true, depthTest: false, depthWrite: false });
    this.haleOpak = haleOpak;
    this.cizgiler = EL_CIZGILER.map(c => {
      const parca = (c.n.length - (c.kapali ? 0 : 1)) * EL_ADIM + 1;
      const geo = new LineGeometry(); geo.setPositions(new Float32Array(parca * 3));
      const a = new Line2(geo, this.haleMat), b = new Line2(geo, this.cekMat);
      for (const l of [a, b]) { l.frustumCulled = false; this.grup.add(l); }
      a.renderOrder = 900; b.renderOrder = 901;
      return { ...c, geo, parca, dizi: new Float32Array(parca * 3) };
    });
    this.uclar = [4, 8, 12, 16, 20].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 12, 8), this.uMat); m.renderOrder = 902; m.frustumCulled = false; this.grup.add(m); return m; });
    this.P = Array.from({ length: 21 }, () => new THREE.Vector3()); this.J = Array.from({ length: 21 }, () => new THREE.Vector3());
    this.derinlik = 0.4; this.ilk = true; this.gor = 0;
  }
  egri(c) {
    const P = this.J, nn = c.n, k = nn.length, d = c.dizi; let i = 0;
    const al = (j) => P[nn[c.kapali ? (j + k) % k : Math.max(0, Math.min(k - 1, j))]];
    const seg = c.kapali ? k : k - 1;
    for (let s = 0; s < seg; s++) {
      const p0 = al(s - 1), p1 = al(s), p2 = al(s + 1), p3 = al(s + 2);
      for (let t = 0; t < EL_ADIM; t++) {
        const u = t / EL_ADIM, u2 = u * u, u3 = u2 * u;
        for (const e of ['x', 'y', 'z']) d[i++] = 0.5 * (2 * p1[e] + (-p0[e] + p2[e]) * u + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * u2 + (-p0[e] + 3 * p1[e] - 3 * p2[e] + p3[e]) * u3);
      }
    }
    const son = c.kapali ? al(0) : al(k - 1); d[i++] = son.x; d[i++] = son.y; d[i++] = son.z;
    const tampon = c.geo.attributes.instanceStart.data.array;
    for (let s = 0; s < c.parca - 1; s++) { tampon.set(d.subarray(s * 3, s * 3 + 3), s * 6); tampon.set(d.subarray(s * 3 + 3, s * 3 + 6), s * 6 + 3); }
    c.geo.attributes.instanceStart.data.needsUpdate = true; c.geo.computeBoundingSphere();
  }
  // veri: {lm, wl} ya da null; ekran(q) → ekran pikseli; parlak: 0..1 ek vurgu
  guncelle(veri, dt, ekran, opak = 1) {
    this.gor += ((veri ? 1 : 0) - this.gor) * Math.min(1, dt * 10);
    this.grup.visible = this.gor > 0.02;
    const op = Math.min(1, this.gor * 1.2) * opak; this.cekMat.opacity = op; this.haleMat.opacity = this.haleOpak * op; this.uMat.opacity = op;
    if (!this.grup.visible) { this.ilk = true; return; }
    if (!veri) return;
    const kam = aktifKamera(), { lm, wl } = veri, P = this.P;
    const kaynak = (wl && wl.length === 21) ? wl : lm.map(q => ({ x: q.x * 0.6, y: q.y * 0.6, z: (q.z || 0) * 0.6 }));
    for (let i = 0; i < 21; i++) P[i].set(kaynak[i].x, -kaynak[i].y, -kaynak[i].z);
    const e0 = ekran(lm[0]), e9 = ekran(lm[9]);
    const pikselBoy = Math.hypot(e9.x - e0.x, e9.y - e0.y) || 1, gercekBoy = P[0].distanceTo(P[9]) || 0.085;
    const fov = (kam.fov !== undefined ? kam.fov : 2 * Math.atan(1 / kam.projectionMatrix.elements[5]) * 180 / Math.PI) * Math.PI / 180;
    const fPx = (innerHeight / 2) / Math.tan(fov / 2);
    this.derinlik += (THREE.MathUtils.clamp(fPx * gercekBoy / pikselBoy, 0.18, 1.2) - this.derinlik) * (this.ilk ? 1 : Math.min(1, dt * 6));
    _c.set(0, 0, 0); for (const i of [0, 5, 9, 13, 17]) _c.add(P[i]); _c.multiplyScalar(0.2);
    for (let i = 0; i < 21; i++) {
      const e = ekran(lm[i]), z = Math.min(-0.05, P[i].z - _c.z - this.derinlik);
      _b.set((e.x / innerWidth) * 2 - 1, 1 - (e.y / innerHeight) * 2, 0.5).applyMatrix4(kam.projectionMatrixInverse);
      P[i].copy(_b.multiplyScalar(z / _b.z));
    }
    const k = this.ilk ? 1 : Math.min(1, dt * 14); this.ilk = false;
    for (let j = 0; j < 21; j++) this.J[j].lerp(P[j], k);
    this.haleMat.resolution.set(innerWidth, innerHeight); this.cekMat.resolution.set(innerWidth, innerHeight);
    for (const c of this.cizgiler) this.egri(c);
    [4, 8, 12, 16, 20].forEach((j, i) => this.uclar[i].position.copy(this.J[j]));
  }
}
const gercekEl = new CizgiEl({ renk: 0xf2fbff, hale: 0x7fd4ff, kalin: 3.5, haleKalin: 13, haleOpak: 0.28 });
const hayaletEl = new CizgiEl({ renk: 0xffffff, hale: 0xffffff, kalin: 2.5, haleKalin: 10, haleOpak: 0.12 });
let sonEl = null;
const ekranVideo = (q) => MOD === 'kamera' ? videoEkrana(q.x, q.y) : { x: q.x * innerWidth, y: q.y * innerHeight };
const ekranDuz = (q) => ({ x: q.x * innerWidth, y: q.y * innerHeight });

// hayalet el şekilleri (metre; y aşağı, z kameradan uzağa)
const v3 = (x, y, z) => ({ x, y, z });
const KOK = [v3(-0.03, -0.085, 0), v3(-0.01, -0.09, 0), v3(0.01, -0.085, 0), v3(0.03, -0.075, 0)];
function elSekli(yumruk) {
  const pts = [v3(0, 0, 0)];
  const bas = yumruk ? [v3(-0.025, -0.02, -0.01), v3(-0.035, -0.04, -0.03), v3(-0.02, -0.055, -0.04), v3(0, -0.06, -0.042)]
    : [v3(-0.025, -0.02, -0.01), v3(-0.045, -0.04, -0.015), v3(-0.06, -0.06, -0.02), v3(-0.07, -0.078, -0.02)];
  pts.push(...bas);
  for (const m of KOK) {
    if (!yumruk) pts.push(m, v3(m.x, m.y - 0.04, 0), v3(m.x, m.y - 0.065, 0), v3(m.x, m.y - 0.087, 0));
    else { const p = v3(m.x, m.y - 0.03, -0.015), d = v3(m.x, p.y + 0.01, -0.035), t = v3(m.x, d.y + 0.02, -0.035); pts.push(m, p, d, t); }
  }
  return pts;
}
const ACIK_EL = elSekli(false), YUMRUK_EL = elSekli(true);
function hayaletKare(kapanma, cx, cy, k) {
  const wl = ACIK_EL.map((a, i) => { const b = YUMRUK_EL[i]; return v3(a.x + (b.x - a.x) * kapanma, a.y + (b.y - a.y) * kapanma, a.z + (b.z - a.z) * kapanma); });
  const r = innerHeight / innerWidth;
  return { lm: wl.map(p => ({ x: cx + p.x * k * r, y: cy + p.y * k, z: p.z * k })), wl };
}
// her ipucu: u (0..1) → el karesi. Formun ekran yeri gerekiyorsa hedef alınır.
const IPUCLARI = {
  it: (u) => { const a = easeInOut(Math.min(1, u / 0.7)); return hayaletKare(0, 0.5, 0.7 - a * 0.04, 1.0 + a * 0.75); },
  yakala: (u, h) => { const a = easeInOut(Math.min(1, u / 0.5)); const kap = THREE.MathUtils.clamp((u - 0.55) / 0.2, 0, 1); return hayaletKare(kap, 0.7 + (h.x - 0.7) * a, 0.9 + (h.y + 0.08 - 0.9) * a, 1.3); },
  supur: (u) => { const a = easeInOut(Math.min(1, u / 0.6)); return hayaletKare(0, 0.28 + a * 0.44, 0.74, 1.25); },
  kaldir: (u) => { const kap = Math.min(1, u / 0.15); const a = easeInOut(THREE.MathUtils.clamp((u - 0.2) / 0.6, 0, 1)); return hayaletKare(kap, 0.5, 0.86 - a * 0.22, 1.25); },
  cek: (u) => { const kap = Math.min(1, u / 0.15); const a = easeInOut(THREE.MathUtils.clamp((u - 0.2) / 0.6, 0, 1)); return hayaletKare(kap, 0.5, 0.76, 1.0 + a * 0.8); },
  silkele: (u) => hayaletKare(0, 0.5 + Math.sin(u * Math.PI * 6) * 0.07 * Math.sin(Math.min(1, u) * Math.PI), 0.74, 1.25),
  dur: (u) => { const a = easeInOut(Math.min(1, u / 0.7)); return hayaletKare(0, 0.5, 0.68, 1.6 + a * 1.0); },
};

// ------------------------------------------------------------------ deneyim durumu
// BEKLE → KAPALI (eşik görünür, zar nefes alır) → ACILIYOR → ACIK
let arDurum = 'BEKLE';
let animasyon = null, sonZemin = null, yurume = null;
const KAMERA_BOY = 1.45;
const kameraBaslangic = new THREE.Vector3(0, KAMERA_BOY, 0);
let sonEtkilesim = performance.now(), calindiMi = false;
const gosterilenIpucu = new Set();
function portalYerlestir() {
  const kam = aktifKamera();
  const kamPos = new THREE.Vector3().setFromMatrixPosition(kam.matrixWorld);
  const q = new THREE.Quaternion().setFromRotationMatrix(kam.matrixWorld);
  const ileri = new THREE.Vector3(0, 0, -1).applyQuaternion(q); ileri.y = 0;
  if (ileri.lengthSq() < 1e-4) ileri.set(0, 0, -1); ileri.normalize();
  const p = kamPos.clone().addScaledVector(ileri, ONIZLEME ? 2.2 : 1.5);
  p.y = sonZemin !== null ? sonZemin : kamPos.y - (ONIZLEME ? 1.55 : KAMERA_BOY);
  portal.position.copy(p); portal.rotation.set(0, Math.atan2(-ileri.x, -ileri.z), 0);
}
function esigiGoster() {
  if (arDurum !== 'BEKLE') return;
  portalYerlestir(); portal.visible = true; stencilModu(true); zarMat.uniforms.uAcik.value = 0; portal.scale.setScalar(0.001);
  arDurum = 'KAPALI'; sonEtkilesim = performance.now();
  animasyon = { t0: performance.now(), sure: 1100, guncelle(u) { portal.scale.setScalar(Math.max(0.001, easeOutBack(u))); }, bitti() {} };
}
function deneyimBasla() { arDurum = 'BEKLE'; setTimeout(esigiGoster, MOD === 'xr' ? 1500 : 700); }
function kapiyiAc() {
  arDurum = 'ACILIYOR';
  const t0 = performance.now();
  animasyon = { t0, sure: 1600, guncelle(u) {
    zarMat.uniforms.uDalga.value = u * 1.6; zarMat.uniforms.uAcik.value = THREE.MathUtils.clamp((u - 0.25) / 0.6, 0, 1);
  }, bitti() {
    zar.visible = false; arDurum = 'ACIK'; sonEtkilesim = performance.now();
    if (MOD === 'kamera') setTimeout(() => { if (disarida) yuru(true); }, 500);
  } };
}
function yuru(iceri, sonra) {
  const bas = camera.position.clone();
  const hedef = iceri ? portal.localToWorld(new THREE.Vector3(0, KAMERA_BOY, -0.55)) : kameraBaslangic.clone();
  yurume = { t0: performance.now(), sure: iceri ? 3000 : 2200, bas, hedef, sonra };
}

// ------------------------------------------------------------------ oynatma
const oynatici = {
  sec(yon) { durum.secili = mod(durum.secili + yon); formlar.forEach(f => { f.gecis = 1; }); },
  cal(idx) {
    if (durum.calan !== idx) { durum.calan = idx; durum.ilerleme = 0; }
    durum.durdu = false; calindiMi = true; muzikAyarla(); halkaYay(formlar[idx], 1.4);
  },
  durdur() { if (durum.calan < 0 || durum.durdu) return false; durum.durdu = true; muzikAyarla(); return true; },
  ses(fark) { durum.ses = Math.max(0, Math.min(100, durum.ses + fark)); muzikAyarla(); },
  begen(idx) { durum.begeni.add(idx); formlar[idx].acilma = performance.now(); },
  birak(idx) { durum.begeni.delete(idx); dagil(formlar[idx]); },
};

// ------------------------------------------------------------------ jestler
function titres(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} }
const tani = { model: 'yükleniyor', kare: 0, el: 0, poz: '-', jest: '-', hata: '', t0: performance.now() };
addEventListener('error', e => { tani.hata = String(e.message || e).slice(0, 120); });
addEventListener('unhandledrejection', e => { tani.hata = String(e.reason && e.reason.message || e.reason).slice(0, 120); });
function hedefForm() { return durum.hover >= 0 ? durum.hover : (durum.calan >= 0 ? durum.calan : durum.secili); }
function jestGeldi(ev) {
  tani.jest = ev.id; sonEtkilesim = performance.now(); hayalet = null;
  if (arDurum === 'KAPALI') { if (ev.id === 'PUSH') { kapiyiAc(); titres(120); } return; }
  if (arDurum !== 'ACIK') return;
  switch (ev.id) {
    case 'PUSH': if (oynatici.durdur()) titres(60); return;
    case 'SWIPE_RIGHT': oynatici.sec(-1); titres(25); return; // sağa süpürünce formlar sağa kayar, soldaki öne gelir
    case 'SWIPE_LEFT': oynatici.sec(+1); titres(25); return;
    case 'GRAB': { const i = durum.hover >= 0 ? durum.hover : durum.secili; durum.secili = i; oynatici.cal(i); titres(70); return; }
    case 'VOL_UP': oynatici.ses(+10); titres(12); return;
    case 'VOL_DOWN': oynatici.ses(-10); titres(12); return;
    case 'PULL': { const i = hedefForm(); if (!durum.begeni.has(i)) { oynatici.begen(i); titres(90); } return; }
    case 'WAVE': { const i = hedefForm(); if (durum.begeni.has(i)) { oynatici.birak(i); titres(90); } else formlar[i].salla = performance.now(); return; }
  }
}
const motor = new GestureEngine({ onGesture: jestGeldi, mirrored: false, cfg: { sens: store.get('hassas', 1) } });

// ------------------------------------------------------------------ hayalet el: bir süre bir şey olmazsa sıradaki hareketi gösterir
let hayalet = null; // {tur, t0, sure, tekrar}
function siradakiIpucu() {
  if (arDurum === 'KAPALI') return 'it';
  if (arDurum !== 'ACIK' || disarida) return null;
  if (!calindiMi) return 'yakala';
  for (const t of ['supur', 'kaldir', 'cek', 'it', 'silkele']) if (!gosterilenIpucu.has(t)) return t;
  return null;
}
function hayaletGuncelle(now, dt) {
  if (!hayalet) {
    const tur = siradakiIpucu();
    const bekle = arDurum === 'KAPALI' ? 2500 : !calindiMi ? 3500 : 9000;
    if (tur && now - sonEtkilesim > bekle && !(sonEl && now - sonEl.t < 400 && tur !== 'it' && tur !== 'yakala')) hayalet = { tur, t0: now, sure: tur === 'silkele' ? 2200 : 2000, tekrar: 2 };
  }
  let veri = null;
  if (hayalet) {
    let u = (now - hayalet.t0) / hayalet.sure;
    if (u >= 1.25) { hayalet.tekrar--; hayalet.t0 = now; u = 0; if (hayalet.tekrar <= 0) { gosterilenIpucu.add(hayalet.tur); hayalet = null; sonEtkilesim = now; } }
    if (hayalet && u <= 1) {
      const f = formlar[durum.secili]; const h = f.g.getWorldPosition(new THREE.Vector3()).project(aktifKamera());
      veri = IPUCLARI[hayalet.tur](u, { x: h.x * 0.5 + 0.5, y: 0.5 - h.y * 0.5 });
    }
  }
  hayaletEl.guncelle(veri, dt, ekranDuz, 0.8);
}

// ------------------------------------------------------------------ formları canlandır
const _w = new THREE.Vector3(), _kp = new THREE.Vector3();
function formlariGuncelle(now, dt) {
  const kam = aktifKamera(); kam.getWorldPosition(_kp);
  // elin ekran konumu: avuç ortası
  let elEkran = null;
  if (sonEl && now - sonEl.t < 350) { let x = 0, y = 0; for (const i of [0, 5, 9, 13, 17]) { const e = ekranVideo(sonEl.lm[i]); x += e.x / 5; y += e.y / 5; } elEkran = { x, y }; }
  let enYakin = -1, enYakinD = 1e9;
  for (const f of formlar) {
    const o = mod(f.i - durum.secili), slot = SLOT[o];
    f.hedef.copy(slot);
    const calan = durum.calan === f.i, oynuyor = calan && !durum.durdu;
    // ekrandaki yeri ve elin yakınlığı
    f.g.getWorldPosition(_w); const s = _w.clone().project(kam);
    if (elEkran && s.z < 1 && !disarida) {
      const sx = (s.x * 0.5 + 0.5) * innerWidth, sy = (0.5 - s.y * 0.5) * innerHeight;
      const r = Math.max(70, 0.22 * f.olcek / Math.max(0.3, _w.distanceTo(_kp)) * innerHeight * 0.9);
      const d = Math.hypot(sx - elEkran.x, sy - elEkran.y) / r;
      if (d < 1.25 && d < enYakinD) { enYakinD = d; enYakin = f.i; }
    }
    const yakinHedef = durum.hover === f.i ? 1 : 0; f.yakin += (yakinHedef - f.yakin) * Math.min(1, dt * 6);
    // forma doğru elini uzatınca sana yaklaşır
    if (f.yakin > 0.01) { const yon = _kp.clone(); f.g.parent.worldToLocal(yon); yon.sub(slot).normalize(); f.hedef.addScaledVector(yon, 0.22 * f.yakin); }
    if (calan && durum.durdu) f.hedef.z -= 0.35; // itilen form geri çekilir
    f.g.position.lerp(f.hedef, Math.min(1, dt * 4));
    // boyut: ön yuva büyük; çalan ses düzeyiyle büyür
    const temel = o === 0 ? 0.62 : 0.42;
    const sesOlc = calan ? 0.75 + 0.55 * durum.ses / 100 : 1;
    f.enerji += ((oynuyor ? seviye : 0) - f.enerji) * Math.min(1, dt * 12);
    const hedefOlcek = temel * sesOlc * (1 + f.enerji * 0.35 + f.yakin * 0.12);
    f.olcek += (hedefOlcek - f.olcek) * Math.min(1, dt * 8); f.g.scale.setScalar(f.olcek);
    // malzeme
    const u = f.mat.uniforms;
    if (!(calan && durum.durdu)) u.uZaman.value += dt * f.p.hiz * (oynuyor ? 1.6 + f.enerji * 2 : 1);
    u.uEnerji.value = f.enerji;
    const parlakHedef = (oynuyor ? 0.75 + f.enerji * 0.6 : calan ? 0.15 : 0.3) + f.yakin * 0.5;
    u.uParlak.value += (parlakHedef - u.uParlak.value) * Math.min(1, dt * 6);
    u.uSoluk.value += ((calan && durum.durdu ? 0.75 : 0) - u.uSoluk.value) * Math.min(1, dt * 4);
    const sa = (now - f.salla) / 600; u.uTitre.value = sa < 1 ? (1 - sa) : 0;
    if (sa < 1) f.g.position.x += Math.sin(sa * 40) * 0.01 * (1 - sa);
    f.hale.material.opacity = 0.25 + u.uParlak.value * 0.45; f.hale.scale.setScalar(1.1 + f.enerji * 0.8 + f.yakin * 0.3);
    // kameraya dönük süsler
    kam.getWorldQuaternion(f.yuz.quaternion); f.g.getWorldQuaternion(_q).invert(); f.yuz.quaternion.premultiply(_q);
    // ilerleme yörüngesi
    const ilerle = calan ? durum.ilerleme : 0;
    f.ilerleme.geometry.setDrawRange(0, Math.floor(ilerle * 128) + (calan ? 1 : 0));
    f.nokta.visible = calan; if (calan) { const a = Math.PI / 2 - ilerle * Math.PI * 2; f.nokta.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0); }
    // favori: taç yapraklar açılır, hale kalır
    const begen = durum.begeni.has(f.i);
    f.tacGuc += ((begen ? 1 : 0) - f.tacGuc) * Math.min(1, dt * (begen ? 3 : 10));
    f.tac.material.opacity = f.tacGuc * (0.55 + 0.2 * Math.sin(now / 500)); f.tac.rotation.z += dt * 0.4;
    f.tac.scale.setScalar(0.9 + f.tacGuc * 0.1 + f.enerji * 0.1);
    const ac = f.acilma > 0 ? (now - f.acilma) / 2600 : 2;
    f.yapraklar.forEach((y, k) => {
      if (ac < 1) { const a = easeOutBack(Math.min(1, ac / 0.4)); y.scale.set(1, Math.max(0.001, a), 1); y.parent.rotation.z = k / 10 * Math.PI * 2 + ac * 0.6; y.material.opacity = (ac < 0.6 ? 0.85 : 0.85 * (1 - (ac - 0.6) / 0.4)); }
      else y.material.opacity = 0;
    });
  }
  // önizlemede el yoksa hover'ı koru (fareyle verilebilir)
  durum.hover = enYakin;
  havuz.material.uniforms.uRenk.value.lerp(new THREE.Color(durum.calan >= 0 ? PARCALAR[durum.calan].renk[0] : 0x3a6bff), Math.min(1, dt * 2));
  havuz.material.uniforms.uGuc.value = 0.18 + (durum.calan >= 0 && !durum.durdu ? seviye * 0.5 : 0);
  // toz yavaşça yükselir
  const tp = tozGeo.attributes.position.array;
  for (let i = 1; i < tp.length; i += 3) { tp[i] += dt * (0.02 + seviye * 0.08); if (tp[i] > 4.5) tp[i] = -0.5; }
  tozGeo.attributes.position.needsUpdate = true;
}
const _q = new THREE.Quaternion();

// eşik: el zara yaklaşınca orası kabarır
function zarGuncelle(now) {
  const u = zarMat.uniforms; u.uZaman.value = now / 1000;
  u.uNefes.value = arDurum === 'KAPALI' ? 0.5 + 0.5 * Math.sin(now / 1000 * 2.2) : 0;
  let hedef = 0;
  if (arDurum === 'KAPALI' && sonEl && now - sonEl.t < 350) {
    let x = 0, y = 0; for (const i of [0, 5, 9, 13, 17]) { const e = ekranVideo(sonEl.lm[i]); x += e.x / 5; y += e.y / 5; }
    // ekran noktasından zar yüzeyine ışın
    const kam = aktifKamera(); const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), kam);
    const h = r.intersectObject(zar, false)[0];
    if (h) { u.uEl.value.x = h.uv.x; u.uEl.value.y = h.uv.y; hedef = 1; }
  }
  u.uEl.value.z += (hedef - u.uEl.value.z) * 0.15;
  cerceveMat.opacity = 0.6 + 0.3 * Math.sin(now / 1000 * 2.2) * (arDurum === 'KAPALI' ? 1 : 0) + (arDurum === 'KAPALI' ? 0 : 0.3);
}

// ------------------------------------------------------------------ yükleme
async function varliklariYukle() { stencilModu(true); }
let landmarker = null;
async function elModeliYukle() {
  const { FilesetResolver, GestureRecognizer } = await import(MP + '/vision_bundle.mjs');
  const vision = await FilesetResolver.forVisionTasks(MP + '/wasm');
  const ops = (delegate) => ({ baseOptions: { modelAssetPath: MODEL_EL, delegate }, runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { landmarker = await GestureRecognizer.createFromOptions(vision, ops('GPU')); tani.model = 'hazır (GPU)'; }
  catch (e) { console.warn('GPU yok, CPU', e); landmarker = await GestureRecognizer.createFromOptions(vision, ops('CPU')); tani.model = 'hazır (CPU)'; }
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
  if (f) sonEl = { lm: r.landmarks[0], wl: r.worldLandmarks && r.worldLandmarks[0], t: performance.now() };
  if (debugAcik && img instanceof ImageData) {
    const dc = $('debugKamera'); dc.width = img.width; dc.height = img.height; const dx = dc.getContext('2d'); dx.putImageData(img, 0, 0);
    if (f) { dx.fillStyle = '#7fd4ff'; for (const q of r.landmarks[0]) { dx.beginPath(); dx.arc(q.x * img.width, q.y * img.height, 3, 0, 7); dx.fill(); } }
  }
}
function ipucu() {} // deneyimde yazı yok
function bildir() {}

// ------------------------------------------------------------------ ana döngü
let onceki = performance.now();
const yerel = new THREE.Vector3();
function dongu(t, frame) {
  const now = performance.now(); const dt = Math.min(0.1, (now - onceki) / 1000); onceki = now;
  if (frame) xrKare(frame, now);
  if (MOD === 'kamera') kameraModuKare(now);
  if (yurume) {
    const u = Math.min(1, (now - yurume.t0) / yurume.sure); const e = easeInOut(u);
    camera.position.lerpVectors(yurume.bas, yurume.hedef, e); camera.updateMatrixWorld();
    if (u >= 1) { const y = yurume; yurume = null; sonEtkilesim = now; y.sonra && y.sonra(); }
  }
  if (animasyon) {
    const u = Math.min(1, (now - animasyon.t0) / animasyon.sure); animasyon.guncelle(u);
    if (u >= 1) { const a = animasyon; animasyon = null; a.bitti(); }
  }
  if (portal.visible) {
    aktifKamera().getWorldPosition(yerel); portal.worldToLocal(yerel);
    const ic = yerel.z < -0.02 && yerel.z > -20 && Math.abs(yerel.x) < 15;
    const dis = yerel.z > 0.08 || yerel.z < -21 || Math.abs(yerel.x) > 16;
    if (disarida && ic && arDurum === 'ACIK') { stencilModu(false); sonEtkilesim = now; }
    else if (!disarida && dis) stencilModu(true);
  }
  // ilerleme
  if (durum.calan >= 0) {
    if (muzikVar[muzikIdx] && muzik.duration) durum.ilerleme = muzik.currentTime / muzik.duration;
    else if (!durum.durdu) durum.ilerleme = (durum.ilerleme + dt / 240) % 1;
    if (muzik.ended) { durum.calan = mod(durum.calan + 1); durum.secili = durum.calan; durum.ilerleme = 0; muzikAyarla(); }
  }
  seviyeOlc(now, dt);
  if (portal.visible) { formlariGuncelle(now, dt); zarGuncelle(now); }
  for (let i = efektler.length - 1; i >= 0; i--) {
    const e = efektler[i]; const u = (now - e.t0) / e.sure;
    if (u >= 1) { e.bitir(); efektler.splice(i, 1); continue; }
    e.guncelle(u, dt);
  }
  if (ONIZLEME) onizlemeHareket(dt);
  try { gercekEl.guncelle(sonEl && now - sonEl.t < 350 ? sonEl : null, dt, ekranVideo); hayaletGuncelle(now, dt); }
  catch (e) { tani.hata = 'el çizimi: ' + e.message; }
  if (debugAcik && now - (tani.sonYaz || 0) > 250) taniYaz(now);
  renderer.render(scene, camera);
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
    portal.visible = false; arDurum = 'BEKLE';
    $('giris').style.display = 'flex'; $('hud').style.display = 'none';
  });
  $('giris').style.display = 'none'; $('hud').style.display = 'block';
  deneyimBasla();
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
  try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {}
  const akis = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  video.srcObject = akis; video.style.display = 'block'; await video.play();
  document.body.style.background = 'transparent'; renderer.setClearColor(0x000000, 0);
  camera.fov = 62; camera.aspect = innerWidth / innerHeight; camera.position.copy(kameraBaslangic); camera.updateProjectionMatrix();
  addEventListener('deviceorientation', (e) => { if (e.alpha !== null) jiro = e; });
  try { await navigator.wakeLock?.request('screen'); } catch {}
  deneyimBasla();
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
  $('debugYazi').textContent = `mod ${MOD}\nmodel ${tani.model}\ntespit ${(tani.kare / sn).toFixed(1)} kare/sn\nel bulunan kare ${tani.el}/${tani.kare}\npoz ${tani.poz}\nson jest ${tani.jest}\ndurum ${arDurum}${disarida ? ' dışarıda' : ' içeride'}${tani.hata ? '\nHATA ' + tani.hata : ''}`;
}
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
    kbtn.textContent = 'Hazırlanıyor…';
    await Promise.all([varliklariYukle(), elModeliYukle()]);
    kbtn.disabled = false; kbtn.textContent = 'Başla';
    kbtn.onclick = async () => {
      kbtn.disabled = true; $('hata').textContent = ''; sesAnaliziHazirla();
      try { await kameraModuBaslat(); } catch (e) { console.error(e); kbtn.disabled = false; $('hata').textContent = 'Kamera açılamadı: ' + (e.name === 'NotAllowedError' ? 'kamera izni verilmedi.' : (e.message || e)); }
    };
    if (!xrVar) { btn.style.display = 'none'; return; }
    btn.disabled = false; btn.textContent = 'Gerçek AR ile başla (ARCore)';
    btn.onclick = async () => {
      btn.disabled = true; $('hata').textContent = ''; sesAnaliziHazirla();
      try { await arBaslat(); }
      catch (e) { console.error(e); btn.disabled = false; $('hata').textContent = 'AR oturumu açılamadı (' + e.name + '). "Başla" ile devam edebilirsin.'; }
    };
  } catch (e) {
    console.error(e); kbtn.textContent = 'Kullanılamıyor'; $('hata').textContent = e.message || String(e);
  }
}
$('hud').style.display = 'none';
renderer.setAnimationLoop(dongu);
hazirla();

// ------------------------------------------------------------------ bilgisayar önizlemesi (AR olmadan; fare = el, tuşlar = jest)
let yaw = 0, pitch = -0.05; const tuslar = new Set();
function onizlemeBaslat() {
  $('giris').style.display = 'none'; $('hud').style.display = 'block'; $('debugBtn').style.display = 'none';
  camera.position.set(0, 1.55, 0.9); camera.rotation.order = 'YXZ';
  const bar = document.createElement('div'); bar.id = 'onizlemeBar';
  bar.style.cssText = 'position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 66px);display:flex;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:auto;padding:0 12px';
  const btn = (etiket, f) => { const b = document.createElement('button'); b.textContent = etiket; b.className = 'yuzer'; b.style.cssText = 'border:0;border-radius:999px;padding:10px 14px;font:600 14px/1 var(--govde);cursor:pointer'; b.onclick = (e) => { e.stopPropagation(); sesAnaliziHazirla(); f(); }; bar.appendChild(b); };
  const j = (id) => jestGeldi({ ...GESTURES[id], id, t: performance.now() });
  btn('İt', () => j('PUSH')); btn('Sola süpür', () => j('SWIPE_LEFT')); btn('Sağa süpür', () => j('SWIPE_RIGHT'));
  btn('Yakala', () => j('GRAB')); btn('Kaldır', () => j('VOL_UP')); btn('İndir', () => j('VOL_DOWN'));
  btn('Kendine çek', () => j('PULL')); btn('Silkele', () => j('WAVE'));
  btn('İçeri yürü', () => { if (portal.visible) hedefPos = portal.localToWorld(new THREE.Vector3(0, 1.55, -0.6)); });
  btn('Dışarı çık', () => { if (portal.visible) hedefPos = portal.localToWorld(new THREE.Vector3(0, 1.55, 1.6)); });
  $('hud').appendChild(bar);
  addEventListener('keydown', (e) => {
    tuslar.add(e.key.toLowerCase());
    const map = { 'p': 'PUSH', 'arrowright': 'SWIPE_RIGHT', 'arrowleft': 'SWIPE_LEFT', 'g': 'GRAB', 'arrowup': 'VOL_UP', 'arrowdown': 'VOL_DOWN', 'c': 'PULL', 'x': 'WAVE' };
    const id = map[e.key.toLowerCase()]; if (id) { sesAnaliziHazirla(); j(id); }
  });
  addEventListener('keyup', (e) => tuslar.delete(e.key.toLowerCase()));
  let surukle = null;
  $('sahne').addEventListener('pointerdown', (e) => { sesAnaliziHazirla(); surukle = { x: e.clientX, y: e.clientY, yaw, pitch }; });
  addEventListener('pointerup', () => { surukle = null; });
  addEventListener('pointermove', (e) => { if (!surukle) return; yaw = surukle.yaw - (e.clientX - surukle.x) * 0.004; pitch = Math.max(-1.2, Math.min(1.2, surukle.pitch - (e.clientY - surukle.y) * 0.004)); });
  deneyimBasla();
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
window.__ar = { muzik, muzikVar, durum, formlar, camera, portal, motor,
  elVer: (lm, wl) => { sonEl = { lm, wl, t: performance.now() }; },
  jest: (id) => jestGeldi({ ...GESTURES[id], id, t: performance.now() }),
  get arDurum() { return arDurum; }, get disarida() { return disarida; }, get animasyon() { return animasyon; }, get hayalet() { return hayalet; },
  set sonEtkilesim(v) { sonEtkilesim = v; } };
