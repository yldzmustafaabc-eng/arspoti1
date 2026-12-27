// Küre — kamera görüntüsündeki bedeni ışık parçacıklarına çevirir; ortadaki küre iki elle sıkıştırılıp çekilir.
import * as THREE from 'three';
import { Etkilesim, AYAR } from './etkilesim.js?v=2612271943';
import { Hareket, Carpi, Kalp, Cerceve } from './hareket.js?v=2612271943';
import { Cizim, durum } from './cizim.js?v=2612271943';
import { Nesneler } from './nesneler.js?v=2612271943';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const $ = (id) => document.getElementById(id);
const kis = (v, a, b) => Math.max(a, Math.min(b, v));
const yumusat = (a, b, x) => { const u = kis((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// ---------------------------------------------------------------- sahne: z=0 düzleminde ekran yüksekliği 2 birim
const D = 5, GORUS = 2.5; // GORUS: beden düzleminde görünen yükseklik
const renderer = new THREE.WebGLRenderer({ canvas: $('sahne'), antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x030406, 1);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(2 * Math.atan(GORUS / 2 / D) * 180 / Math.PI, 1, 0.1, 30); camera.position.set(0, 0.32, D); camera.lookAt(0, -0.11, 0);
const uPx = { value: 1 };
let kalite = 1.75, yavasT = 0;
function boyutla() {
  const dpr = Math.min(kalite, devicePixelRatio || 1, Math.max(1, Math.sqrt(3.0e6 / (innerWidth * innerHeight)))); // en çok ~3 milyon piksel
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); uPx.value = innerHeight * dpr; camera.updateMatrixWorld(); uO.uOX.value = Math.max(1.7, Math.min(4.2, camera.aspect * 1.772)); uO.uIP.value.copy(camera.projectionMatrixInverse); uO.uCW.value.copy(camera.matrixWorld);
}
addEventListener('resize', boyutla); setTimeout(boyutla);
renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();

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

// ---------------------------------------------------------------- dur/başla: küreden bütün mekâna yayılan (ya da küreye çekilen) ışık dalgası
const uD = { uSok: { value: new THREE.Vector4(9, 0, 1, 1) }, uSokYon: { value: 1 }, uVur: { value: new THREE.Vector2(9, 0) } };
const SOK = `uniform vec4 uSok; uniform float uSokYon; uniform vec2 uVur;
float sokHalka(float d){ return uSok.y; }   // halka yok: komutun rengi her yere aynı anda düşer ve söner
float vurHalka(float d){ return 0.0; }
float canli(float d){ return uSok.z; }
`;

// ---------------------------------------------------------------- ortam: yumuşak ışıklı koyu stüdyo fonu
// Oda her karede ışın izleyerek çizilir (kutu): beyaz yüzeyler, siyah ızgara çizgileri, ışıklı tavan.
// Çizgiler 3B bir alanla bükülür; alanın genliği ses düzeyi, hızı ve vuruşu ritimdir. Müzik durunca çizgiler dümdüz olur.
const ODA = { x: 3.15, tavan: 2.05, arka: -3.3 };
const uO = { ...uD, uOX: { value: ODA.x }, uRenk: { value: new THREE.Vector3(1, .56, .26) }, uGuc: { value: 0 }, uYer: { value: new THREE.Vector2() }, uR: { value: .25 }, uT: { value: 0 }, uZemin: { value: -0.98 }, uGovde: { value: new THREE.Vector3(0, .8, 0) }, uAltin: { value: 0 }, uGen: { value: 0 }, uFaz: { value: 0 }, uVurus: { value: 0 }, uOrta: { value: 0 }, uCek: { value: 0 }, uAcik: { value: 1 }, uTek: { value: 1 }, uDolu: { value: 0 }, uIP: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() } };
// duran nesneler: arka duvarda şeritlerin altından kabarır (nesnenin kendisi çizilmez)
const KW = 160, KH = 90, kabHedef = new Float32Array(KW * KH), kabV = new Float32Array(KW * KH), kabB = new Uint8Array(KW * KH), kabDoku = new THREE.DataTexture(kabB, KW, KH, THREE.RedFormat, THREE.UnsignedByteType); kabDoku.minFilter = kabDoku.magFilter = THREE.LinearFilter; kabDoku.unpackAlignment = 1; kabDoku.needsUpdate = true;
Object.assign(uO, { uKab: { value: kabDoku }, uKabG: { value: 0 }, uEn: { value: 16 / 9 }, uBasis: { value: new THREE.Vector4() }, uYol: { value: 0 }, uEvde: { value: 1 }, uEkr: { value: new THREE.Vector2(1, 1) } });
let kabSurum = -1, kabSakin = true;
function kabartmaGuncelle(dt) {
  if (kabSurum !== nesneler.surum) {
    kabSurum = nesneler.surum; kabSakin = false; let a = new Float32Array(KW * KH); for (const n of nesneler.duran) if (n.m.length === a.length) for (let i = 0; i < a.length; i++) if (n.m[i]) a[i] = 1;
    const b = new Float32Array(KW * KH), Y = 3; for (let g = 0; g < 3; g++) { // yumuşat
      for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) { let s = 0; for (let k = -Y; k <= Y; k++) s += a[j * KW + Math.max(0, Math.min(KW - 1, i + k))]; b[j * KW + i] = s / (2 * Y + 1); }
      for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) { let s = 0; for (let k = -Y; k <= Y; k++) s += b[Math.max(0, Math.min(KH - 1, j + k)) * KW + i]; a[j * KW + i] = s / (2 * Y + 1); } }
    kabHedef.set(a);
  }
  if (!kabSakin) { let en1 = 0; const q = 1 - Math.exp(-dt * 2.2); for (let i = 0; i < kabV.length; i++) { const d = kabHedef[i] - kabV[i]; kabV[i] += d * q; if (Math.abs(d) > en1) en1 = Math.abs(d); kabB[i] = kabV[i] * 255; } kabDoku.needsUpdate = true; if (en1 < 0.004) kabSakin = true; }
  uO.uKabG.value = (0.75 + 0.45 * bas * (0.3 + sesG)) * (0.35 + 0.65 * can); uO.uEn.value = en;
}
const fon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: uO, depthTest: false, depthWrite: false,
  vertexShader: `uniform mat4 uIP, uCW; varying vec3 vYon;
    void main(){ vec4 q = uIP * vec4(position.xy, 1.0, 1.0); vYon = mat3(uCW) * (q.xyz / q.w); gl_Position = vec4(position.xy, 1.0, 1.0); }`,
  fragmentShader: SOK + `uniform float uGuc, uT, uR, uZemin, uAltin, uGen, uFaz, uVurus, uOrta, uCek, uAcik, uTek, uDolu; uniform vec3 uRenk, uGovde; uniform vec2 uYer; uniform mat4 uCW; varying vec3 vYon;
    uniform float uOX, uKabG, uEn, uYol, uEvde; uniform vec2 uEkr; uniform sampler2D uKab; uniform vec4 uBasis;
    float kab(vec2 p){ vec2 u = vec2(0.5 - p.x / (2.7 * uEn), 0.93 - (p.y - uZemin) / 2.7); vec2 k = smoothstep(vec2(0.0), vec2(0.03), u) * smoothstep(vec2(1.0), vec2(0.97), u); return texture2D(uKab, u).r * k.x * k.y; }
    #define OX 40.0   // yan duvar yok: köşesiz, tek beyaz yüzey
    const float OT = ${ODA.tavan}, OA = ${ODA.arka}, HUCRE = 0.44;
    float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    // çizgileri büken alan (köşelerde kesintisiz, çünkü yüzeyde değil mekânda tanımlı)
    vec3 alan(vec3 p, vec3 kure, float dr){
      float f = uFaz; vec3 pg = p; p.z -= uYol; vec3 F = uGen * 0.24 * vec3(
        sin(p.y * 1.7 + f * 1.1 + p.z * 0.7) + 0.5 * sin(p.z * 2.3 - f * 0.8),
        sin(p.z * 1.5 + f * 0.9 + p.x * 0.8) + 0.5 * sin(p.x * 2.1 + f * 1.3),
        sin(p.x * 1.4 - f + p.y * 0.9) + 0.5 * sin(p.y * 2.6 + f * 0.7));
      p = pg;
      for (int i = 0; i < 2; i++) {                                                   // gezinen kabartılar, vuruşta şişer
        float k = float(i); vec3 c = vec3(uOX * 0.85 * sin(f * 0.31 + k * 2.1), 0.15 + 0.9 * sin(f * 0.43 + k * 1.3), -1.7 + 1.7 * sin(f * 0.27 + k * 1.7)), d = p - c;
        float yon = mod(k, 2.0) < 0.5 ? 1.0 : -0.75; F -= d * exp(-dot(d, d) * 0.95) * yon * min(0.80, uGen * (0.45 + 0.75 * uVurus));
      }
      vec3 a = p - vec3(uGovde.x, uZemin, -0.1), b = p - vec3(uYer, OA);              // ayak altı ve kürenin arkasındaki duvar kişiyle birlikte bükülür
      F -= a * exp(-dot(a, a) * 1.5) * uGovde.z * min(0.6, 0.10 * uGen + 0.45 * uGen * uVurus);
      F -= b * exp(-dot(b, b) * 1.1) * clamp(0.25 * uGen + 0.35 * uVurus * uGen + uCek, -0.9, 0.72);
      F += uGen * uOrta * 0.016 * sin(p.yzx * 5.0 + f * 4.0);
      vec3 m = p - kure; F -= normalize(m) * sokHalka(dr) * 0.10 * uSokYon;
      for (int i = 0; i < 2; i++) { vec4 b = uBasis; vec2 k = i == 0 ? b.xy : b.zw; vec3 d = p - vec3(k.x, uZemin, 0.0); F -= d * exp(-dot(d, d) * 5.0) * k.y * 0.55; }   // yere basan ayak şeritleri iter
      return F;
    }
    void main(){
      vec3 ro = uCW[3].xyz, rd = normalize(vYon);
      vec3 t3 = vec3((rd.x > 0.0 ? OX - ro.x : -OX - ro.x) / rd.x, (rd.y > 0.0 ? OT - ro.y : uZemin - ro.y) / rd.y, (OA - ro.z) / min(rd.z, -1e-4));
      float t = min(t3.x, min(t3.y, t3.z)); vec3 p = ro + rd * t, n;
      int yuz = t == t3.x ? 0 : t == t3.z ? 2 : 1; n = yuz == 0 ? vec3(-sign(rd.x), 0, 0) : yuz == 2 ? vec3(0, 0, 1) : vec3(0, -sign(rd.y), 0);
      float zemin = yuz == 1 && rd.y < 0.0 ? 1.0 : 0.0, tavan = yuz == 1 ? 1.0 - zemin : 0.0;
      vec3 kure = vec3(uYer, 0.0), L = kure - p; float d3 = length(L), dr = d3 * 0.60, cl = canli(dr), vh = vurHalka(dr), sh = sokHalka(dr);
      vec3 F = alan(p, kure, dr); vec2 kg = vec2(0.0); float kh = 0.0; if (yuz == 2) { const float o = 0.10; kh = kab(p.xy); kg = vec2(kab(p.xy + vec2(o, 0.0)) - kab(p.xy - vec2(o, 0.0)), kab(p.xy + vec2(0.0, o)) - kab(p.xy - vec2(0.0, o))) / (2.0 * o); F.xy += kg * 0.075 * uKabG; }
      vec3 q = p + F - vec3(0.0, uZemin, OA);
      // ızgara
      vec2 g = (yuz == 0 ? q.zy : yuz == 2 ? q.xy : q.xz) / HUCRE, e = abs(fract(g + 0.5) - 0.5), w = min(fwidth(g), vec2(0.6));
      float kal = 0.0085 + 0.006 * uVurus * uGen + 0.020 * sh; vec2 ln = 1.0 - smoothstep(vec2(kal) - w * 0.4, vec2(kal) + w * 1.0, e);
      float cizgi = mix(max(ln.x, ln.y), ln.x, uTek);
      cizgi *= smoothstep(0.55, 0.25, w.x) * (uTek > 0.5 ? 1.0 : smoothstep(0.6, 0.3, w.y));   // köşelerde kesik çizgi oluşmasın
      // bedenin çevresi sakin kalsın: figürün arkasında çizgiler solar
      vec3 on = ro + rd * ((-0.1 - ro.z) / rd.z); vec2 bd = vec2(on.x - uGovde.x, max(0.0, abs(on.y - 0.5 * (uGovde.y + uZemin)) - 0.5 * (uGovde.y - uZemin))); cizgi *= 1.0 - 0.45 * uDolu * exp(-dot(bd, bd) * 5.0);
      { vec2 kd = (on.xy - vec2(uYer.x, mix(uYer.y, uZemin, 0.25))) * vec2(1.0, 0.85); float yakin = exp(-dot(kd, kd) * mix(1.7, 1.05, clamp(uGen + 0.25 * uVurus, 0.0, 1.0))); cizgi *= min(1.0, 1.25 * yakin + 1.6 * kh) * (1.0 - tavan); }   // şeritler yalnız kişinin (ve arkadaki nesnelerin) çevresinde belirir; ses açıldıkça alan genişler
      cizgi *= mix(0.55, 1.0, clamp(uGen * 0.8 + vh + sh, 0.0, 1.0));                  // sessizken çizgiler soluk, ses açıldıkça belirgin
      { vec2 e2 = gl_FragCoord.xy / uEkr; cizgi *= 1.0 - 0.88 * uEvde * max(smoothstep(0.38, 0.27, e2.x), smoothstep(0.62, 0.70, e2.x) * smoothstep(0.30, 0.20, e2.y)); }   // ana ekranda yazının arkası sakin
      // köşe ve temas gölgeleri
      float ao = 1.0; if (yuz != 0) ao *= 1.0 - 0.09 * exp(-(OX - abs(p.x)) * 3.2); if (yuz != 1) { ao *= 1.0 - 0.10 * exp(-(p.y - uZemin) * 3.0); ao *= 1.0 - 0.10 * exp(-(OT - p.y) * 3.0); } if (yuz != 2) ao *= 1.0 - 0.10 * exp(-(p.z - OA) * 2.4);
      vec2 ay = (p.xz - vec2(uGovde.x, -0.06)) * vec2(1.0, 1.5); float golge = zemin * uGovde.z * (0.42 * exp(-dot(ay, ay) * 9.0) + 0.20 * exp(-dot(ay, ay) * 1.7));
      ao = 1.0;
      // her yüzey aynı ışıkta: köşe ve ufuk çizgisi görünmez
      float yuk = (p.y - uZemin) / (OT - uZemin), isik = 0.94;
      isik *= 1.0 + clamp(dot(kg, vec2(0.095, -0.12)), -0.22, 0.10) * uKabG + 0.02 * kh; isik *= ao * (1.0 - golge) * (1.0 + 0.22 * clamp(dot(F, vec3(0.35, 0.6, 0.45)), -0.5, 0.5));
      vec3 kr = mix(uRenk, vec3(1.0, 0.70, 0.18), clamp(uAltin * 1.2, 0.0, 1.0));
      float nl = max(dot(n, L / d3), 0.0), boya = clamp(uGuc * nl * 0.30 / (0.50 + d3 * d3) + uAltin * 0.18, 0.0, 0.85);
      // açık kip: beyaz oda, siyah çizgi — koyu kip: siyah oda, beyaz çizgi
      vec3 duvar = mix(vec3(0.030, 0.030, 0.036), vec3(0.955, 0.945, 0.948), uAcik) * isik; duvar = mix(duvar, duvar * kr * 1.30 + kr * 0.04, boya) + (1.0 - uAcik) * kr * boya * 0.16;
      vec3 cz = mix(vec3(0.86, 0.87, 0.92) * (0.35 + 0.65 * isik), vec3(0.030, 0.028, 0.034), uAcik);
      float renkli = clamp(vh * 1.5 + sh * 1.6 + uAltin * 0.8, 0.0, 1.0); vec3 dal = mix(uAcik > 0.5 ? vec3(0.10, 0.11, 0.14) : vec3(0.75, 0.80, 0.88), kr * mix(1.2, 0.95, uAcik), step(0.0, uSokYon)); // vuruş halkası geçtiği çizgiyi boyar
      cz = mix(cz, dal, renkli);
      vec3 c = mix(duvar + dal * sh * (uAcik > 0.5 ? 0.0 : 0.10), cz, cizgi); c = mix(c, c * (kr * 0.55 + 0.45), clamp(sh * 1.1, 0.0, 0.8) * step(0.0, uSokYon) * uAcik);
      // durunca ışıklar söner
      c *= mix(mix(0.30, 0.17, uAcik), 1.0, cl);
      vec2 sc = vYon.xy / -vYon.z; c *= 1.0 - 0.16 * smoothstep(0.25, 0.62, length(sc * vec2(0.7, 1.0)));
      c += (h2(gl_FragCoord.xy + fract(uT) * 61.0) - 0.5) * 0.010;
      gl_FragColor = vec4(c, 1.0);
    }` }));
fon.frustumCulled = false; fon.renderOrder = -10; scene.add(fon);

// ---------------------------------------------------------------- şarkılar: her biri kendi renginde ve dokusunda bir küre
const v3 = (...a) => new THREE.Vector3(...a);
const SARKI = [
  { ses: 'this_is_coldplay.mp3', c1: v3(1, .44, .10), c2: v3(1, .80, .46), govde: v3(.62, .07, .16), golge: v3(.10, .015, .07), kenar: v3(1, .30, .42), sicak: v3(1, .56, .26), el: v3(.0, .66, .74), beden: [.80, .78, .76], doku: 1, dalga: 1 },
  { ses: 'the_scientist.mp3', c1: v3(.10, .50, 1), c2: v3(.55, .92, 1), govde: v3(.05, .13, .62), golge: v3(.01, .02, .14), kenar: v3(.35, .60, 1), sicak: v3(.30, .66, 1), el: v3(1, .40, .10), beden: [.80, .78, .76], doku: .62, dalga: .8 },
  { ses: 'a_sky_full_of_stars.mp3', c1: v3(.35, .95, .30), c2: v3(.88, 1, .52), govde: v3(.02, .40, .26), golge: v3(.0, .08, .07), kenar: v3(.45, 1, .62), sicak: v3(.55, 1, .42), el: v3(.93, .16, .50), beden: [.80, .78, .76], doku: 2.1, dalga: 1.35 },
];
const ALTIN = [1, .76, .26];
let aktif = 0; const favori = new Set();
const uYap = (p) => ({
  uElK: { value: [new THREE.Vector4(3, 0, 0, 0), new THREE.Vector4(-3, 0, 0, 0)] }, uJole: { value: new THREE.Vector2() }, uDol: { value: 0 }, uDolR: { value: new THREE.Vector3(1, .8, .3) },
  uCan: { value: 1 }, uParla: { value: 0 }, uC1: { value: p.c1 }, uC2: { value: p.c2 }, uGovde: { value: p.govde }, uGolge: { value: p.golge }, uKenar: { value: p.kenar }, uDoku: { value: p.doku }, uDalga: { value: p.dalga },
  uZaman: { value: 0 }, uEksen: { value: new THREE.Vector3(1, 0, 0) }, uKutup: { value: 1 },
  uSes: { value: 0.5 }, uBas: { value: 0 }, uTut: { value: 0 }, uYakin: { value: 0 },
});
// r(n): el ekseni boyunca kutuplar ele değer (uKutup), çevre hacmi korur gibi şişer ya da incelir
const BICIM = `
uniform float uZaman, uKutup, uSes, uBas, uTut, uDoku, uDalga, uCan; uniform vec3 uEksen, uYan; uniform vec4 uElK[2]; uniform vec2 uJole;
float bicim(vec3 n){
  float c = abs(dot(n, uEksen)), r = 1.0;
  if (uKutup < 1.0) { float k = 1.0 - uKutup; r += -k * exp(-(1.0 - c) * 4.8) + k * 0.20 * (1.0 - c * c); }
  else { float k = uKutup - 1.0; r += k * pow(c, 5.0) - min(k, 1.1) * 0.20 * (1.0 - c * c); }
  for (int i = 0; i < 2; i++) {                                   // tek el: yaklaşınca küre ele doğru esner, üstünden geçince iz kalır
    vec3 h = uElK[i].xyz; float L = length(h) + 1e-3, w = uElK[i].w, dis = smoothstep(0.95, 1.2, L);
    r += w * dis * 0.36 * smoothstep(2.15, 1.2, L) * exp(-(1.0 - dot(n, h / L)) * 7.0);
    vec2 q = n.xy - h.xy; r -= w * (1.0 - dis) * 0.46 * exp(-dot(q, q) / 0.085) * smoothstep(-0.15, 0.45, n.z);
  }
  r += uJole.x * (sin(uJole.y) * (1.5 * n.y * n.y - 0.5) + cos(uJole.y * 1.31) * 1.2 * n.x * n.y);   // jöle titremesi
  float ky = length(uYan); if (ky > 0.001) r += ky * exp(-(1.0 - dot(n, uYan / ky)) * 5.0);             // iki yarı arasındaki köprü
  float g = snoise(n * 0.85 * uDoku + vec3(0.0, uZaman * 0.35, uZaman * 0.2)) * 0.8 + snoise(n * 1.7 * uDoku - vec3(uZaman * 0.4)) * 0.22;
  return r + g * uDalga * uCan * (0.018 + uSes * 0.05 + uBas * 0.15 * (0.3 + uSes)) * (1.0 - 0.8 * uTut * pow(c, 10.0));
}`;
const kureGeo = new THREE.SphereGeometry(1, 160, 100);
const kureMat = (u) => new THREE.ShaderMaterial({
  uniforms: u,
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
    uniform float uSes, uBas, uTut, uYakin, uKutup, uZaman, uCan, uParla, uDol; uniform vec3 uDolR, uEksen, uC1, uC2, uGovde, uGolge, uKenar; varying vec3 vN, vV, vYon; varying float vR;
    void main(){
      vec3 N = normalize(vN), V = normalize(vV); float nv = max(dot(N, V), 0.0), f = pow(1.0 - nv, 2.6);
      float isik = 0.16 + uSes * 0.95 + uBas * 0.55 * (0.25 + uSes);
      float sik = clamp(1.0 - uKutup, 0.0, 1.0);
      // içten gelen ışık: ortada sıcak çekirdek, kenarda koyu gül
      vec3 cekirdek = mix(uC1, uC2, clamp(isik, 0.0, 1.0));
      vec3 c = mix(uGolge, uGovde, smoothstep(0.0, 0.75, nv));
      c = mix(c, cekirdek, pow(nv, 2.2 + sik * 2.5) * (0.30 + 0.62 * clamp(isik, 0.0, 1.0)));
      c *= 0.35 + 0.95 * isik;
      c *= mix(0.55, 1.08, smoothstep(0.72, 1.12, vR));               // çöken yer koyulaşır
      vec3 R = reflect(-V, N);                                         // iki yumuşak ışığın yansıması
      c += vec3(1.0, 0.93, 0.85) * (smoothstep(0.80, 0.98, dot(R, normalize(vec3(-0.55, 0.75, 0.55)))) * 0.38 + smoothstep(0.93, 0.995, dot(R, normalize(vec3(0.7, -0.2, 0.6)))) * 0.14);
      c += mix(uKenar, vec3(0.55, 0.75, 1.0), 0.5 + 0.5 * N.y) * f * (0.42 + 0.35 * uSes);
      float el = exp(-(1.0 - abs(dot(vYon, uEksen))) * 16.0);          // ellerin değdiği yer
      c += vec3(0.75, 0.90, 1.0) * el * (uTut * 0.75 + uYakin * 0.22);
      float gri = dot(c, vec3(0.3, 0.55, 0.15));                       // durunca sönmüş taşa döner
      c = mix(vec3(0.62, 0.66, 0.72) * (gri * 0.16 + 0.035) + vec3(0.55, 0.62, 0.72) * f * 0.30, c, uCan);
      c = mix(c, uDolR * (0.45 + 0.75 * nv), 0.85 * smoothstep(0.05, -0.05, vYon.y + 1.06 - 2.12 * uDol));   // dolma: alttan yukarı
      c += mix(uC2, vec3(1.0), 0.55) * uParla * (0.5 + nv * 1.6);
      gl_FragColor = vec4(1.0 - exp(-c * 1.35), 1.0);
    }`,
});

function noktaDokusu(us) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const r = Math.min(1, Math.hypot(i - 63.5, j - 63.5) / 63.5), k = (j * 128 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255 * Math.pow(1 - r, us); }
  x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
const parilti = (renk, us, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noktaDokusu(us), color: renk, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.renderOrder = z; scene.add(s); return s; };
const hale = parilti(0xffffff, 2.6, -2);
// favori: kürenin arkasında açılan altın taç yaprakları
const YN = 9, yapGeo = new THREE.BufferGeometry();
{ const v = [], ix = [], A = 7, B = 13; for (let i = 0; i < YN; i++) { const o = v.length / 3; for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) v.push(a / (A - 1) * 2 - 1, b / (B - 1), i); for (let b = 0; b < B - 1; b++) for (let a = 0; a < A - 1; a++) { const k = o + b * A + a; ix.push(k, k + 1, k + A, k + 1, k + A + 1, k + A); } } yapGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); yapGeo.setIndex(ix); }
const yapMat = () => new THREE.ShaderMaterial({
  uniforms: { uAc: { value: 0 }, uDus: { value: -1 }, uT: { value: 0 }, uCan: { value: 1 }, uVur: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
  vertexShader: `uniform float uAc, uDus, uT, uVur; varying float vV, vA, vI; varying vec3 vP;
    void main(){
      float i = position.z, h = fract(sin(i * 12.9 + 1.0) * 437.5), v = position.y, fi = i / ${YN}.0 * 6.2832 + 0.35, ac = smoothstep(h * 0.35, 0.65 + h * 0.35, uAc);
      vec3 er = vec3(cos(fi), sin(fi), 0.0), et = vec3(-sin(fi), cos(fi), 0.0);
      float eg = mix(2.4, 0.55 + 0.10 * sin(uT * 1.3 + i) - 0.25 * uVur, ac), boy = (0.92 + 0.16 * h) * mix(0.25, 1.0, ac);                       // kapalıyken küreye sarılı
      vec3 p = er * 0.74 + vec3(0.0, 0.0, -0.18); float adim = v * boy; p += er * sin(1.35 - eg * v * 0.75) * adim + vec3(0.0, 0.0, 1.0) * (cos(1.35 - eg * v * 0.75) * adim - 0.25 * v);
      float en = 0.36 * pow(sin(3.1416 * pow(v, 0.72)), 0.85) * mix(0.3, 1.0, ac); p += et * position.x * en; p.z += (position.x * position.x) * 0.10;
      vA = min(1.0, ac * 3.0);
      if (uDus >= 0.0) { float t = max(0.0, uDus - h * 0.7); float c = cos(t * 2.4 * (h - 0.5) * 4.0), s = sin(t * 2.4 * (h - 0.5) * 4.0); vec3 m = er * 1.15, q = p - m; q.xy = mat2(c, s, -s, c) * q.xy; p = m + q + vec3(sin(t * 3.0 + i) * 0.35 * t, -2.2 * t * t, 0.3 * t); vA = 1.0 - smoothstep(0.9, 1.5, t); }
      vV = v; vI = position.x; vec4 mv = modelViewMatrix * vec4(p, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform float uCan; varying float vV, vA, vI; varying vec3 vP;
    void main(){ if (vA < 0.02) discard; vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); float l = 0.55 + 0.45 * abs(dot(N, normalize(vec3(-0.4, 0.7, 0.6))));
      vec3 c = mix(vec3(0.70, 0.30, 0.02), vec3(1.0, 0.78, 0.28), smoothstep(0.0, 0.85, vV)) * l; c *= 1.0 - 0.18 * exp(-vI * vI * 60.0); c = mix(vec3(dot(c, vec3(0.33))) * 0.45, c, uCan); gl_FragColor = vec4(c, vA); }`,
});
const eleK = [new THREE.Vector3(3, 0, 0), new THREE.Vector3(-3, 0, 0)];
const kureler = SARKI.map((p, i) => {
  const u = uYap(p), g = new THREE.Group(), y1 = { value: new THREE.Vector3() }, y2 = { value: new THREE.Vector3() };
  const m = new THREE.Mesh(kureGeo, kureMat({ ...u, uYan: y1 })), m2 = new THREE.Mesh(kureGeo, kureMat({ ...u, uYan: y2 })); m2.visible = false; g.add(m, m2); scene.add(g); // m2: bölününce ikinci yarı
  const h = new THREE.Mesh(yapGeo, yapMat()); h.frustumCulled = false; h.renderOrder = 1; g.add(h);
  return { p, u, g, m, m2, y1, y2, h, yuva: 0, x: 0, y: 0.12, z: 0, olc: 0, fav: 0, dus: -1e9, b: 0, bV: 0, aci: 0, yas: 0, yasV: 0 };
});
let uK = kureler[0].u;

// ---------------------------------------------------------------- beden iskeleti
// el rengi: kameranın gördüğü el bedenden ayrı renktedir; komut ilerledikçe renk koldan yukarı tırmanır
const elD = [0, 0], elV = [0, 0];
function elRenkGuncelle(eller, t, dt) {
  const on = Math.max(0, 1 - (t - onayT) / 650), bekliyor = t - Math.max(sonTutma, basT) > 6000 ? 0.10 + 0.10 * Math.sin(t / 420) : 0;
  [eller && eller.sol, eller && eller.sag].forEach((e, i) => {
    const hz = tutus.hazirEl[i], tut = tutus.tutuyor, var_ = carpi.aday || kalp.aday || (e && e.g > AYAR.gorunur) ? 1 : 0;
    const h = Math.max(on, !document.body.classList.contains('oynuyor') && !evSen && AD[vitrin] === 'carpi' ? 0.62 * evAg(t) : 0, carpi.dolma > 0 ? 0.1 + 0.9 * carpi.dolma : 0, kalp.dolma > 0 ? 0.1 + 0.9 * kalp.dolma : 0, tut ? (!tutus.mod || tutus.mod === 'bitti' ? 0.25 : tutus.mod === 'ses' ? 0.15 + 0.85 * tutus.ses : 0.2 + 0.8 * tutus.dolma) : hz ? 0.25 + 0.75 * tutus.bas : bekliyor);
    elV[i] += (var_ - elV[i]) * Math.min(1, dt * 10); elD[i] += (h - elD[i]) * Math.min(1, dt * 14);
  });
  uL.uEl.value.set(elV[0], elD[0], elV[1], elD[1]); uL.uElRenk.value.lerp(SARKI[aktif].el, Math.min(1, dt * 7)); uL.uElYer.value[0].set(cizP[30], cizP[31], cizP[38], cizP[39]); uL.uElYer.value[1].set(cizP[32], cizP[33], cizP[40], cizP[41]);
}
// [a, b, z]: a ve b nokta karışımları; z: derinlik (ön kollar kürenin önünde)
const orta = (a, b) => [a, b];
const KEMIK = [
  [orta(7, 8), orta(11, 12), -0.12], [orta(11, 12), orta(23, 24), -0.16],                                  // baş, gövde
  [11, 13, 0.02], [13, 15, 0.24], [15, 19, 0.32], [12, 14, 0.02], [14, 16, 0.24], [16, 20, 0.32],          // kollar (önkollar kürenin önünde)
  [23, 25, -0.12], [25, 27, -0.12], [27, 31, -0.08], [24, 26, -0.12], [26, 28, -0.12], [28, 32, -0.08],    // bacaklar
];
const EN = [.33, .62, .22, .17, .19, .22, .17, .19, .34, .24, .22, .34, .24, .22]; // en geniş yarıçap (× S)
const KS = KEMIK.length;
function kemikHesapla(P, cik) {
  const al = (t, k) => Array.isArray(t) ? (P[t[0] * 2 + k] + P[t[1] * 2 + k]) / 2 : P[t * 2 + k];
  for (let i = 0; i < KS; i++) { const [a, b] = KEMIK[i]; cik[i * 4] = al(a, 0); cik[i * 4 + 1] = al(a, 1); cik[i * 4 + 2] = al(b, 0); cik[i * 4 + 3] = al(b, 1); }
}
const ham = new Float32Array(66), hedefP = new Float32Array(66), cizP = new Float32Array(66), gor = new Float32Array(33);
const kHam = new Float32Array(KS * 4), kCiz = new Float32Array(KS * 4);
let bedenVar = false, bedenT = -1e9, S = 0.34, SHam = 0.34;
let en = 16 / 9; // görüntü oranı

// ---------------------------------------------------------------- ışık parçacıkları
const N = 4500;
const pos = new Float32Array(N * 3), oz = new Float32Array(N * 3); // oz: boy, parlaklık, el
const hiz = new Float32Array(N * 2), tT = new Float32Array(N), tU = new Float32Array(N), sert = new Float32Array(N), omur = new Float32Array(N), kenar = new Float32Array(N), dz = new Float32Array(N), faz = new Float32Array(N);
const kem = new Int8Array(N).fill(-1);
const renk = new Float32Array(N * 3), serb = new Float32Array(N), serbT = new Float32Array(N), bekle = new Float32Array(N), gev = new Float32Array(N), onX = new Float32Array(N).fill(NaN), onY = new Float32Array(N), damga = new Int32Array(N);
const CEKIRDEK = 0;
for (let i = 0; i < N; i++) {
  const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.9; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r * 0.62; pos[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
  sert[i] = 6 + Math.pow(Math.random(), 1.6) * 24; dz[i] = (Math.random() - 0.5) * 0.16; gev[i] = i < CEKIRDEK ? 0.006 + Math.pow(Math.random(), 2.2) * 0.05 : 0.012 + Math.random() * 0.05; renk.set(SARKI[0].beden, i * 3); faz[i] = Math.random() * 6.283; oz[i * 3] = 0.35 + Math.pow(Math.random(), 5) * 0.9;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('renk', new THREE.BufferAttribute(renk, 3).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('oz', new THREE.BufferAttribute(oz, 3).setUsage(THREE.DynamicDrawUsage));
const uP = { uPx, uKure: { value: new THREE.Vector3() }, uIsik: { value: 0.5 }, uR: { value: 0.25 }, uTut: { value: 0 }, uPar: { value: 1 }, uAcik: uO.uAcik, uSicak: { value: SARKI[0].sicak.clone() } };
const parcacik = new THREE.Points(pGeo, new THREE.ShaderMaterial({
  uniforms: uP, transparent: true, depthWrite: false,
  vertexShader: `
    attribute vec3 oz, renk; uniform float uPx, uIsik, uR, uTut, uPar, uAcik; uniform vec3 uKure, uSicak; varying vec4 vC;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = max(1.2, oz.x * uPx * 0.0175 / -mv.z);
      float d = length(position.xy - uKure.xy) / uR;                    // küre bedeni aydınlatır
      float y = exp(-max(0.0, d - 0.9) * 1.15) * uIsik;
      vec3 c = mix(renk * renk, renk * 0.6 + 0.42, clamp(oz.y * 0.7, 0.0, 0.6));
      c = mix(c, uSicak, clamp(y * 0.7, 0.0, 0.7));
float g = oz.y * uPar * (1.25 + y * 0.9);
      float dy = max(renk.r, max(renk.g, renk.b)) - min(renk.r, min(renk.g, renk.b));                 // renksiz toz beyaz odada mürekkebe döner
      vC = vec4(mix(c * 1.4, mix(vec3(0.05), renk * 0.85, smoothstep(0.12, 0.35, dy)), uAcik), clamp(g * 1.5, 0.0, 1.0));
    }`,
  fragmentShader: `varying vec4 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.35, r)); }`,
}));
parcacik.frustumCulled = false; parcacik.renderOrder = 3; scene.add(parcacik);

let maske = null, mw = 0, mh = 0; const liste = { a: new Int32Array(0), n: 0 };
const dolu = (px, py) => px >= 0 && py >= 0 && px < mw && py < mh && maske[(py | 0) * mw + (px | 0)] > 0.5;
// Yerleşim: kişi kameraya yakın da dursa uzak da, odada hep aynı boyda ve zeminin üstünde görünür.
let YK = 1, YO = 0, ayakVar = false; const ZEMIN = -0.98, BOY_S = 0.39;
const nesneler = new Nesneler(); let sonLm = null, sonM = null;
// Beden maskesi oda koordinatlarında tutulur (1 piksel = 0,01 birim); kameranın görmediği uzuvlar iskeletten çizilip eklenir.
const OX0 = -2.3, OY0 = 1.5, OW = 460, OH = 262, odaMaske = new Float32Array(OW * OH);
const x2m = (x) => (x - OX0) * 100, y2m = (y) => (OY0 - y) * 100;
const ayak = { v: false }; let SR = 0.2, ayakAday = 0; const eksik = { bacak: 1, kol: [0, 0, 0, 0], diz: [0, 0], dx: [0, 0], dy: [0, 0] }; // 0: kamera görüyor, 1: tamamlanıyor
function yerlestir(lm, alt, ilk, dt) {
  const X = (i) => (0.5 - lm[i].x) * 2 * en, Y = (i) => (0.5 - lm[i].y) * 2;
  const sr = Math.max(0.06, Math.hypot(X(11) - X(12), Y(11) - Y(12)), Math.hypot((X(11) + X(12) - X(23) - X(24)) / 2, (Y(11) + Y(12) - Y(23) - Y(24)) / 2) * 0.68);
  SR = sr; const gorunur = (ayakVar ? Math.max(lm[27].visibility ?? 1, lm[28].visibility ?? 1) > 0.3 : Math.min(lm[27].visibility ?? 1, lm[28].visibility ?? 1) > 0.4); // bacak kaldırınca bir ayak kaybolabilir
  const bacak = Math.max(lm[27].y, lm[28].y) - (lm[23].y + lm[24].y) / 2; // bacaklar gerçekten görünüyorsa kalça-bilek arası en az bu kadardır
  const ay = bacak * 2 > (ayakVar ? 0.45 : 1.0) * sr && Math.abs(alt - Math.max(lm[27].y, lm[28].y)) < (ayakVar ? 0.2 : 0.12) && gorunur && Math.max(lm[27].y, lm[28].y) < (ayakVar ? 1 : 0.985);   // ayaklar gerçekten kadrajda mı
  ayakAday = ay === ayakVar ? 0 : ayakAday + dt; if (ilk || ayakAday > 0.4) { ayakVar = ay; ayakAday = 0; }
  const boy = Y(0) - (0.5 - alt) * 2; // burun-ayak yüksekliği: yan duran (omzu dar görünen) kişi odadan taşmasın
  const k = kis(ayakVar && boy > 0.1 ? Math.min(BOY_S / sr, 4.35 * BOY_S / boy) : BOY_S / sr, 0.3, 1.7), q = ilk ? 1 : 1 - Math.exp(-dt / 1.4), q2 = ilk ? 1 : 1 - Math.exp(-dt / 0.7);
  let ku = k; if (ayakVar) for (const n of nesneler.bagli) { const by = (alt - n.k[1]) * 2; if (by > 0.2) ku = Math.min(ku, Math.max(0.3, 2.25 / by)); } // başın üstüne çıkan nesne (şemsiye) de ekrana sığsın
  const onceY = Y(0) * YK + YO; YK += (ku - YK) * q; if (!ilk) YO = onceY - Y(0) * YK;                // ölçek değişirken baş yerinde kalır
  const hedef = ayakVar ? ZEMIN + 0.015 - (0.5 - alt) * 2 * YK : ZEMIN + 4.25 * BOY_S - Y(0) * YK; YO += (hedef - YO) * q2;
}
// kameranın görmediği bacak ve kolları, ayakta duran bir bedene göre tamamla
function tamamla(lm, dt, ilk) {
  const s = SR * YK, git = (e, h) => ilk ? h : e + (h - e) * Math.min(1, dt / 0.25), yaz = (i, x, y, e) => { ham[i * 2] += (x - ham[i * 2]) * e; ham[i * 2 + 1] += (y - ham[i * 2 + 1]) * e; };
  const sx = (ham[22] + ham[24]) / 2, sy = (ham[23] + ham[25]) / 2, kv = Math.min(gor[23], gor[24]) > 0.5 && Math.max(lm[23].y, lm[24].y) < 0.98, b = eksik.bacak = git(eksik.bacak, ayakVar ? 0 : 1);
  if (b > 0.01) {
    const kx = kv ? sx + kis((ham[46] + ham[48]) / 2 - sx, -0.4 * s, 0.4 * s) : sx, ky = Math.max(sy - 1.47 * s, ZEMIN + 1.2 * s), by = ZEMIN + 0.06, z = performance.now() / 1000;
    // ayaklar yere basar; gövde uzaklaşınca sırayla adım atar
    const A = ayak; if (ilk || !A.v) { A.x = [kx - 0.33 * s, kx + 0.33 * s]; A.k = [0, 0]; A.f = -1; A.v = true; }
    if (A.f < 0) { const e0 = Math.abs(kx - 0.33 * s - A.x[0]), e1 = Math.abs(kx + 0.33 * s - A.x[1]), f = e0 > e1 ? 0 : 1; if (Math.max(e0, e1) > 0.22 * s) { A.f = f; A.u = 0; A.b = A.x[f]; } }
    if (A.f >= 0) { A.u = Math.min(1, A.u + dt / 0.24); const f = A.f, h = kx + (f ? 0.33 : -0.33) * s, y = A.u * A.u * (3 - 2 * A.u); A.x[f] = A.b + (h + (h - A.b) * 0.15 - A.b) * y; A.k[f] = Math.sin(Math.PI * A.u) * 0.30 * s; if (A.u >= 1) { A.k[f] = 0; A.f = -1; } }
    for (const [a, g] of [[0, -1], [1, 1]]) { 
      // diz kadrajdaysa gerçek dizdir; ayak ona göre kalkar
      const dg = kv && gor[25 + a] > 0.55 && lm[25 + a].y < 0.97, q = eksik.diz[a] = git(eksik.diz[a], dg ? 1 : 0); if (dg) { eksik.dx[a] = kis(ham[50 + a * 2] - ham[46 + a * 2], -1.3 * s, 1.3 * s); eksik.dy[a] = kis(ham[51 + a * 2] - ham[47 + a * 2], -1.3 * s, 0.6 * s); }
      const rx = kx + g * 0.27 * s + eksik.dx[a], ry = ky + eksik.dy[a], kalk = Math.max(0, ry - 1.22 * s - by) * q, fx = A.x[a] + (rx - A.x[a]) * q * kis(kalk / (0.15 * s), 0, 1), fy = by + A.k[a] + kalk, sl = Math.sin(z * 0.9 + a) * 0.012 * s; yaz(23 + a, kx + g * 0.27 * s, ky, b); { const ox = (kx + g * 0.27 * s + fx) / 2 + g * 0.01 * s + sl, oy = (ky + fy) / 2 + 0.03 * s; yaz(25 + a, ox + (rx - ox) * q, oy + (ry - oy) * q, b); } yaz(27 + a, fx, fy, b); yaz(29 + a, fx - g * 0.01 * s, fy - 0.02, b); yaz(31 + a, fx + g * 0.13 * s, fy - 0.035, b); }
  }
  for (const [a, g] of [[0, -1], [1, 1]]) {
    const dy = lm[13 + a].y > 1 || gor[13 + a] < 0.3, by = dy || lm[15 + a].y > 1 || gor[15 + a] < 0.2, e1 = eksik.kol[a] = git(eksik.kol[a], dy ? 1 : 0), e2 = eksik.kol[2 + a] = git(eksik.kol[2 + a], by ? 1 : 0);
    yaz(13 + a, ham[22 + a * 2] + g * 0.20 * s, ham[23 + a * 2] - 0.80 * s, e1); const x = ham[26 + a * 2] + g * 0.03 * s, y = ham[27 + a * 2] - 0.68 * s;
    yaz(15 + a, x, y, e2); yaz(17 + a, x + g * 0.03 * s, y - 0.17 * s, e2); yaz(19 + a, x, y - 0.20 * s, e2); yaz(21 + a, x - g * 0.07 * s, y - 0.10 * s, e2); if (by) gor[15 + a] = 0.05; // görünmeyen el komut veremez
  }
}
function kapsul(a, b, r0, r1) {
  const ax = ham[a * 2], ay = ham[a * 2 + 1], ex = ham[b * 2] - ax, ey = ham[b * 2 + 1] - ay, L = ex * ex + ey * ey + 1e-6, m = Math.max(r0, r1);
  const x0 = Math.max(0, x2m(Math.min(ax, ax + ex) - m) | 0), x1 = Math.min(OW - 1, x2m(Math.max(ax, ax + ex) + m) + 1 | 0), y0 = Math.max(0, y2m(Math.max(ay, ay + ey) + m) | 0), y1 = Math.min(OH - 1, y2m(Math.min(ay, ay + ey) - m) + 1 | 0);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const x = OX0 + (i + 0.5) / 100 - ax, y = OY0 - (j + 0.5) / 100 - ay, t = kis((x * ex + y * ey) / L, 0, 1), dx = x - ex * t, dy = y - ey * t, r = r0 + (r1 - r0) * t; if (dx * dx + dy * dy < r * r) odaMaske[j * OW + i] = 1; }
}
function odaMaskesi(m, w, h) {
  const s = SR * YK, e = eksik.bacak > 0.5, kesim = (ham[47] + ham[49]) / 2 + 0.25 * s; // bacaklar tamamlanıyorsa kameradan yalnız kalça üstü alınır (oturan kişi de ayakta görünür)
  const yakinKol = (x, y) => { for (const [a, b] of [[13, 15], [15, 19], [14, 16], [16, 20]]) { const ax = ham[a * 2], ay = ham[a * 2 + 1], ex = ham[b * 2] - ax, ey = ham[b * 2 + 1] - ay, t = kis(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-6), 0, 1); if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < 0.24 * s) return true; } return false; };
  for (let j = 0; j < OH; j++) { const y = OY0 - (j + 0.5) / 100, v = (0.5 - (y - YO) / YK / 2) * h | 0, sat = (0.5 - (y - YO) / YK / 2) >= 0 && v < h; for (let i = 0; i < OW; i++) { let d = 0; if (sat) { const x = OX0 + (i + 0.5) / 100, u = Math.floor((0.5 - x / YK / (2 * en)) * w); if (u >= 0 && u < w && m[v * w + u] > 0.5 && (!e || y > kesim || yakinKol(x, y))) d = 1; } odaMaske[j * OW + i] = d; } }
  if (e) { kapsul(11, 23, 0.20 * s, 0.24 * s); kapsul(12, 24, 0.20 * s, 0.24 * s); kapsul(23, 24, 0.27 * s, 0.27 * s); kapsul(11, 24, 0.18 * s, 0.24 * s); kapsul(12, 23, 0.18 * s, 0.24 * s);
    for (const a of [0, 1]) { kapsul(23 + a, 25 + a, 0.27 * s, 0.18 * s); kapsul(25 + a, 27 + a, 0.18 * s, 0.11 * s); kapsul(29 + a, 31 + a, 0.10 * s, 0.08 * s); } }
  for (const a of [0, 1]) { if (eksik.kol[a] > 0.5) kapsul(11 + a, 13 + a, 0.17 * s, 0.13 * s); if (eksik.kol[2 + a] > 0.5) { kapsul(13 + a, 15 + a, 0.13 * s, 0.09 * s); kapsul(15 + a, 19 + a, 0.10 * s, 0.07 * s); } }
  for (const n of nesneler.bagli) { // ele alınan / üstüne oturulan nesne, bağlı olduğu eklemle birlikte gider
    const du = nesneler._x(n.bag.e, sonLm) - n.bag.x, dv = nesneler._y(n.bag.e, sonLm) - n.bag.y, nw = nesneler.w, nh = nesneler.h;
    const X = (u) => (0.5 - u) * 2 * en * YK, Yy = (v) => (0.5 - v) * 2 * YK + YO, i0 = Math.max(0, x2m(X(n.k[2] + du + 0.02)) | 0), i1 = Math.min(OW - 1, x2m(X(n.k[0] + du - 0.02)) | 0), j0 = Math.max(0, y2m(Yy(n.k[1] + dv - 0.03)) | 0), j1 = Math.min(y2m(ZEMIN) | 0, y2m(Yy(n.k[3] + dv + 0.03)) | 0);
    for (let j = j0; j <= j1; j++) { const v = ((0.5 - (OY0 - (j + 0.5) / 100 - YO) / YK / 2 - dv) * nh) | 0; if (v < 0 || v >= nh) continue; for (let i = i0; i <= i1; i++) { const u = ((0.5 - (OX0 + (i + 0.5) / 100) / YK / (2 * en) - du) * nw) | 0; if (u >= 0 && u < nw && n.m[v * nw + u]) odaMaske[j * OW + i] = 1; } }
  }
  maskeyiOku(odaMaske, OW, OH);
}
function yenidenBagla(i, uzak) {
  if (!liste.n) return false;
  const k = liste.a[(Math.random() * liste.n) | 0], px = k % mw + Math.random(), py = ((k / mw) | 0) + Math.random();
  const x = OX0 + px / 100, y = OY0 - py / 100;
  let ei = 0, ed = 1e9, et = 0, eu = 0;
  for (let b = 0; b < KS; b++) {
    const ax = kHam[b * 4], ay = kHam[b * 4 + 1], ex = kHam[b * 4 + 2] - ax, ey = kHam[b * 4 + 3] - ay, L2 = ex * ex + ey * ey + 1e-6;
    const t = ((x - ax) * ex + (y - ay) * ey) / L2, tc = t < 0 ? 0 : t > 1 ? 1 : t, qx = x - ax - ex * tc, qy = y - ay - ey * tc, d = qx * qx + qy * qy;
    if (d < ed) { ed = d; ei = b; et = t; eu = ((y - ay) * ex - (x - ax) * ey) / Math.sqrt(L2) / SHam; }
  }
  kem[i] = ei; tT[i] = et; tU[i] = eu;
  const e = mh * 0.011; kenar[i] = dolu(px + e, py) && dolu(px - e, py) && dolu(px, py + e) && dolu(px, py - e) ? 0 : 1;
  oz[i * 3 + 2] = 0;
  onX[i] = NaN; serb[i] = 0; bekle[i] = i < CEKIRDEK ? 1e9 : 1.5 + Math.random() * 7;
  if (uzak) { omur[i] = 0; pos[i * 3] = x + (Math.random() - 0.5) * 0.05; pos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.05; hiz[i * 2] = hiz[i * 2 + 1] = 0; }
  renk.set(favori.has(aktif) && (i & 3) === 1 ? ALTIN : SARKI[aktif].beden, i * 3);
  return true;
}
function maskeyiOku(m, w, h) {
  maske = m; mw = w; mh = h; if (liste.a.length < w * h) liste.a = new Int32Array(w * h);
  let n = 0; for (let k = 0; k < w * h; k++) if (m[k] > 0.5) liste.a[n++] = k; liste.n = n;
}
// ---------------------------------------------------------------- ışık lifleri
// Her lif bedenin bir noktasına bağlıdır; gövdesi o noktanın geçmişidir (kemiklerin son 1 saniyesi dokuda tutulur).
// Dururken uzvun çevresine sarılır, hareket edince geride uzar.
const LN = 9000, LK = 22, GH = 64;
const gecmis = new Float32Array(KS * GH * 4), gecDoku = new THREE.DataTexture(gecmis, KS, GH, THREE.RGBAFormat, THREE.FloatType); gecDoku.minFilter = gecDoku.magFilter = THREE.NearestFilter;
const lA = new Float32Array(LN * 4), lB = new Float32Array(LN * 4), lDurum = new Uint8Array(LN), lDis = new Uint8Array(LN); // lDurum: 0 boş, 1 canlı, 2 sönüyor
for (let i = 0; i < LN; i++) { lA[i * 4] = -1; lB[i * 4] = Math.random(); }
const lGeo = new THREE.InstancedBufferGeometry();
{ const v = [], ix = []; for (let k = 0; k < LK; k++) { v.push(k / (LK - 1), -1, 0, k / (LK - 1), 1, 0); if (k) { const a = k * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } lGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); lGeo.setIndex(ix); }
const laA = new THREE.InstancedBufferAttribute(lA, 4).setUsage(THREE.DynamicDrawUsage), laB = new THREE.InstancedBufferAttribute(lB, 4).setUsage(THREE.DynamicDrawUsage);
lGeo.setAttribute('aA', laA); lGeo.setAttribute('aB', laB); lGeo.instanceCount = LN;
const uL = { ...uD, uEl: { value: new THREE.Vector4() }, uElRenk: { value: SARKI[0].el.clone() }, uElYer: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uAcik: uO.uAcik, uZemin: uO.uZemin, uAyak: { value: 1 }, uAlt: { value: -1 }, uG: { value: gecDoku }, uKafa: { value: 0 }, uKes: { value: 0 }, uS: { value: .34 }, uT: { value: 0 }, uKivir: { value: 1 }, uRuzgar: { value: new THREE.Vector2() }, uKure: { value: new THREE.Vector3() }, uR: { value: .25 }, uIsik: { value: 0 }, uSicak: { value: SARKI[0].sicak.clone() }, uRenk: { value: 0 }, uAltin: { value: 0 }, uFav: { value: 0 }, uBas: { value: 0 }, uPik: { value: 1 / 720 }, uZ: { value: KEMIK.map(k => k[2]) } };
const lifRuzgar = new THREE.Vector2(); let lifRenk = 0;
const lifler = new THREE.Mesh(lGeo, new THREE.ShaderMaterial({
  uniforms: uL, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `
    precision highp float; precision highp sampler2D;
    ${SOK}    attribute vec4 aA, aB; uniform sampler2D uG; uniform int uKafa; uniform float uKes, uS, uT, uKivir, uR, uIsik, uRenk, uAltin, uFav, uBas, uPik, uAyak, uAlt, uZemin, uAcik, uZ[${KS}];
    uniform vec2 uRuzgar; uniform vec4 uEl; uniform vec3 uKure, uSicak, uElRenk; varying vec4 vC; varying float vK;
    float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
    vec4 kemik(int b, float yas){ float r = min(yas * 60.0 + uKes, ${GH - 2}.0), i = floor(r); int k = int(i);
      return mix(texelFetch(uG, ivec2(b, (uKafa - k + ${GH * 2}) % ${GH}), 0), texelFetch(uG, ivec2(b, (uKafa - k - 1 + ${GH * 2}) % ${GH}), 0), r - i); }
    float sd, aci0, sar, boy, rr, can; int kb;
    vec3 nokta(float s){
      vec4 B = kemik(kb, s * boy); vec2 e = B.zw - B.xy; float L = length(e) + 1e-5; vec2 d = e / L, n = vec2(-d.y, d.x);
      float th = aci0 + sar * s, bas = kb == 0 ? 1.0 : 0.0;
      vec2 p = B.xy + e * aA.y + n * sin(th) * rr * uS + d * uS * ((cos(th) - cos(aci0)) * rr * (0.10 + 0.14 * h(sd + 6.6)) * (1.0 - 0.6 * bas) + s * (h(sd + 3.1) - 0.5) * 0.30 + bas * sin(s * 5.0 + sd * 40.0) * 0.10 * s);
      float f = s * s;
      vec2 q = vec2(sin(p.y * 7.0 + uT * 0.9 + sd * 5.0) + 0.6 * sin(p.x * 15.0 - uT * 1.3 + sd * 9.0), cos(p.x * 8.0 - uT * 0.8 + sd * 4.0) + 0.6 * cos(p.y * 13.0 + uT + sd * 7.0));
      p += q * f * uS * uKivir * can * (0.014 + 0.06 * h(sd + 5.7) * h(sd + 1.9));
      p += uRuzgar * f * uS * (0.08 + 0.55 * h(sd + 8.3)) + q * f * length(uRuzgar) * uS * 0.06;
      p.y -= f * uS * (1.0 - can) * (0.35 + 0.75 * h(sd + 4.4));                        // durunca lifler cansız sarkar
      vec2 kd = p - uKure.xy; float kl = length(kd) + 1e-4; p += kd / kl * (sokHalka(kl) * uSokYon * 0.10 + vurHalka(kl) * 0.028) * (0.4 + s);
      float z = uZ[kb]; p *= (${D}.0 - z) / ${D}.0; if (uAyak > 0.5) p.y = max(p.y, uZemin + 0.012 * h(sd + 7.7)); return vec3(p, z + cos(th) * rr * uS * 0.8);
    }
    void main(){
      vK = position.y; float s = position.x; kb = int(aA.x + 0.5);
      if (aA.x < 0.0 || aB.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec4(0.0); return; }
      sd = aB.x; aci0 = aA.z; rr = aA.w; sar = aB.y; boy = aB.z; { vec4 B0 = kemik(kb, 0.0); can = canli(length(mix(B0.xy, B0.zw, aA.y) - uKure.xy)); }
      const float ds = 1.0 / ${LK - 1}.0; vec3 p = nokta(s), o = s < 0.99 ? nokta(s + ds) : 2.0 * p - nokta(s - ds);
      vec2 t = o.xy - p.xy; float tl = length(t); t = tl > 1e-6 ? t / tl : vec2(1.0, 0.0);
      float yumusak = step(0.70, h(sd + 12.0));                                    // bir kısmı netlik dışı, kalın ve soluk
      float kal = mix(0.0020 + 0.0020 * h(sd + 2.0), 0.0090 + 0.0060 * uAcik, yumusak) * (1.0 - 0.55 * s); kal = max(kal, uPik * 0.75);
      vec3 P = p + vec3(vec2(-t.y, t.x) * position.y * kal, 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
      float th = aci0 + sar * s, on = cos(th);
      float uz = clamp(tl / ds / uS, 0.0, 2.5);                                     // lif boyu: hareket
      float isik = (0.34 + 0.66 * clamp(0.55 * on + 0.45 * -sin(th) * 0.6 + 0.25, 0.0, 1.0)) * mix(0.30, 1.0, smoothstep(-0.5, 0.5, on));
      float ton = isik * (0.42 + 1.05 * pow(h(sd + 14.0), 1.5)) * (0.95 + 0.45 * uz) * (kb == 0 || kb == 4 || kb == 7 ? 1.35 : 1.0) * mix(0.85, 1.0, smoothstep(-0.95, 0.05, p.y)); // her lifin kendi ışığı: çoğu gri, azı parlak
      float a = aB.w * smoothstep(0.0, 0.05, s) * pow(1.0 - s, 0.7) * mix(0.72, 0.13, yumusak) * mix(0.35, 1.0, smoothstep(-0.6, 0.3, on));
      float dk = length(p.xy - uKure.xy), sh = sokHalka(dk), vh = vurHalka(dk);
      ton *= mix(0.33, 1.0, can); a *= mix(0.7, 1.0, can);
      float y = exp(-max(0.0, dk / uR - 1.0) * 1.5) * uIsik * can;    // küre yakınındaki lifleri kendi rengine boyar
      float altin = step(h(sd + 21.0) + 0.002, 0.22 * uFav + uAltin);
      vec3 c = mix(vec3(0.96, 0.94, 0.92), uSicak * 1.1, clamp(y * 0.65 + uRenk * 0.85, 0.0, 0.9)); c = mix(c, vec3(1.0, 0.72, 0.24), altin * 0.9);
      c = mix(c, uSokYon > 0.0 ? uSicak * 1.25 : vec3(0.85, 0.90, 1.0), clamp(sh * 0.9 + vh * 0.6, 0.0, 0.95)); a = min(1.0, a * (1.0 + sh * 1.2));
      a *= mix(smoothstep(uAlt + 0.02, uAlt + 0.55, p.y), 1.0, uAyak);                  // ayaklar kadrajda değilse beden aşağıya doğru dağılarak biter
      vec4 koyuR = vec4(min(c * (sh * 0.9 + vh * 0.35 + ton * (1.0 + uBas * 0.3) + y * 0.22 + altin * 0.22 + uRenk * 0.28), vec3(1.0)), a);
      float sat = clamp(max(max(sh, vh * 0.6), max(uRenk * 0.8, altin * 0.95)) + y * 0.14, 0.0, 1.0);
      vec3 murek = mix(mix(vec3(0.40, 0.39, 0.42), vec3(0.015, 0.015, 0.025), clamp(ton * 1.25, 0.0, 1.0)), vec3(0.085, 0.082, 0.095), yumusak * 0.85), rk = altin > 0.5 ? vec3(0.86, 0.52, 0.02) : uSicak * vec3(0.92, 0.80, 0.88);
      if (uSokYon < 0.0 && sh > 0.05) rk = vec3(0.05);
      vec4 acikR = vec4(mix(murek, rk * (0.55 + 0.45 * ton), sat), min(1.0, a * mix(1.35, 4.2, yumusak)));
      vC = mix(koyuR, acikR, uAcik);
      if (kb >= 2 && kb <= 7 && rr < 0.34 && aA.y < 1.35) {                                                         // el rengi: parmak ucu 0, bilek 0.35, dirsek 1.35, omuz 2.35
        bool sl = kb < 5; int kk = sl ? kb : kb - 3; float m = kk == 4 ? 0.35 * (1.0 - aA.y) : kk == 3 ? 0.35 + 1.0 - aA.y : 1.35 + 1.0 - aA.y; vec2 g = sl ? uEl.xy : uEl.zw;
        float e = smoothstep(0.10, -0.10, m - 0.45 - 1.9 * g.y) * g.x; vC.rgb = mix(vC.rgb, uElRenk * (0.62 + 0.55 * clamp(ton, 0.0, 1.0)) * mix(0.35, 1.0, can), e); vC.a = min(1.0, vC.a * (1.0 + 1.3 * e));
      }
    }`,
  fragmentShader: `varying vec4 vC; varying float vK; void main(){ gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - vK * vK)); }`,
}));
lifler.frustumCulled = false; lifler.renderOrder = 4; scene.add(lifler);


// liflerin altındaki yumuşak, dolu siluet: figür toplu ve okunaklı dursun
const silV = new Uint8Array(OW * OH), silDoku = new THREE.DataTexture(silV, OW, OH, THREE.RedFormat, THREE.UnsignedByteType); silDoku.minFilter = silDoku.magFilter = THREE.LinearFilter; silDoku.flipY = false; silDoku.unpackAlignment = 1;
const uSi = { uM: { value: silDoku }, uVar: { value: 0 }, uAcik: uO.uAcik, uSicak: uL.uSicak, uRenk: uL.uRenk, uAltin: uL.uAltin, uCanS: { value: 1 }, uEl: uL.uEl, uElRenk: uL.uElRenk, uElYer: uL.uElYer, uSB: uL.uS };
const siluet = new THREE.Mesh(new THREE.PlaneGeometry(OW / 100, OH / 100), new THREE.ShaderMaterial({ uniforms: uSi, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 v; void main(){ v = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uM; uniform float uVar, uAcik, uRenk, uAltin, uCanS, uSB; uniform vec3 uSicak, uElRenk; uniform vec4 uEl, uElYer[2]; varying vec2 v;
    float elde(vec4 q){ vec2 o = vec2(${OX0.toFixed(2)} + v.x * ${(OW / 100).toFixed(2)}, ${OY0.toFixed(2)} - v.y * ${(OH / 100).toFixed(2)}), a = q.xy, b = q.zw - a; float t = clamp(dot(o - a, b) / (dot(b, b) + 1e-5), 0.0, 1.0); return smoothstep(0.21, 0.13, length(o - a - b * t) / uSB); }
    void main(){ vec2 p = vec2(1.0 / ${OW}.0, 1.0 / ${OH}.0); float a = 0.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) a += texture2D(uM, v + vec2(float(i), float(j)) * p * 1.3).r; a = smoothstep(0.38, 0.72, a / 25.0) * uVar;
      vec3 c = mix(vec3(0.16, 0.16, 0.18), vec3(0.060, 0.058, 0.068), uAcik); c = mix(c, uSicak * mix(0.35, 0.62, uAcik), clamp(uRenk * 0.8, 0.0, 0.85)); c = mix(c, vec3(0.72, 0.42, 0.02), clamp(uAltin, 0.0, 0.9)); c = mix(vec3(0.115, 0.115, 0.13), c, uCanS);
      c = mix(c, uElRenk * 0.62 * mix(0.35, 1.0, uCanS), max(elde(uElYer[0]) * uEl.x, elde(uElYer[1]) * uEl.z)); gl_FragColor = vec4(c, a * mix(0.55, 0.86, uAcik)); }` }));
{ const z = -0.22, q = (D - z) / D; siluet.scale.set(q, q, 1); siluet.position.set((OX0 + OW / 200) * q, (OY0 - OH / 200) * q, z); siluet.renderOrder = 3; siluet.frustumCulled = false; scene.add(siluet); }
function siluetGuncelle(dt, canli) {
  const q = 1 - Math.exp(-dt * 24); if (canli) for (let i = 0; i < silV.length; i++) { const h = odaMaske[i] > 0.5 ? 255 : 0; if (silV[i] !== h) { const d = (h - silV[i]) * q; silV[i] += Math.abs(d) < 1 ? Math.sign(d) : d; } }
  silDoku.needsUpdate = true; uSi.uVar.value += ((canli ? 1 : 0) - uSi.uVar.value) * Math.min(1, dt * (canli ? 3 : 5)); uSi.uCanS.value = can;
}
function lifBagla(i) {
  if (!liste.n) return false;
  const k = liste.a[(Math.random() * liste.n) | 0], x = OX0 + (k % mw + Math.random()) / 100, y = OY0 - (((k / mw) | 0) + Math.random()) / 100;
  let ei = 0, ed = 1e9, et = 0, eu = 0, nx = 0, ny = 0, qx = 0, qy = 0;
  for (let b = 0; b < KS; b++) {
    const ax = kHam[b * 4], ay = kHam[b * 4 + 1], ex = kHam[b * 4 + 2] - ax, ey = kHam[b * 4 + 3] - ay, L = Math.sqrt(ex * ex + ey * ey) + 1e-6;
    const t = ((x - ax) * ex + (y - ay) * ey) / (L * L), tc = t < 0 ? 0 : t > 1 ? 1 : t, d = Math.hypot(x - ax - ex * tc, y - ay - ey * tc) / SHam - EN[b];
    if (d < ed) { ed = d; ei = b; et = t; eu = ((y - ay) * ex - (x - ax) * ey) / L; nx = -ey / L; ny = ex / L; qx = ax + ex * t; qy = ay + ey * t; }
  }
  // uzvun o yöndeki gerçek yarıçapı: maskenin kenarına kadar yürü
  const yn = eu < 0 ? -1 : 1, ust = EN[ei] * 1.10 * SHam; let w = Math.abs(eu); while (w < ust && dolu(x2m(qx + nx * yn * w), y2m(qy + ny * yn * w))) w += SHam * 0.025;
  w = Math.max(w, Math.abs(eu) + 1e-4, 0.03 * SHam); let th = Math.asin(kis(eu / w, -1, 1)); if (Math.random() < 0.36) th = Math.PI - th;
  const uzakta = ed > 0.12; if (uzakta) { w = Math.abs(eu) * (1.1 + Math.random() * 1.6) + 0.05 * SHam; th = Math.asin(kis(eu / w, -1, 1)); } // bedenden taşan lif: tutulan nesne
  const j = i * 4, sd = Math.random(), yon = Math.random() < 0.5 ? -1 : 1;
  lA[j] = ei; lA[j + 1] = et; lA[j + 2] = th; lA[j + 3] = w / SHam;
  lB[j] = sd; lB[j + 1] = yon * (ei === 0 ? 1.6 + Math.random() * 3 : (0.30 + Math.random() * 0.80) * Math.min(1, 0.45 * SHam / w)); lB[j + 2] = 0.07 + Math.pow(Math.random(), 1.6) * 0.30; lB[j + 3] = 0.001; lDurum[i] = 1; lDis[i] = 0; return true;
}
function lifDenetle() { // her tespitte: silüetin dışına taşan lif söner, yerine yenisi doğar
  for (let i = 0; i < LN; i++) {
    if (lDurum[i] !== 1) continue; const j = i * 4, b = lA[j], ax = kHam[b * 4], ay = kHam[b * 4 + 1], ex = kHam[b * 4 + 2] - ax, ey = kHam[b * 4 + 3] - ay, L = Math.sqrt(ex * ex + ey * ey) + 1e-6, u = Math.sin(lA[j + 2]) * lA[j + 3] * SHam * 0.94 / L;
    if (dolu(x2m(ax + ex * lA[j + 1] - ey * u), y2m(ay + ey * lA[j + 1] + ex * u))) lDis[i] = 0; else if (++lDis[i] > 2) lDurum[i] = 2;
    if (Math.random() < 0.004) lDurum[i] = 2;
  }
}
let kafa = 0, kesir = 0;
function gecmisDoldur() { for (let r = 0; r < GH; r++) gecmis.set(kCiz, r * KS * 4); gecDoku.needsUpdate = true; }
function lifGuncelle(t, dt) {
  const canli = bedenVar && t - bedenT < 1300;
  kesir += dt * 60; while (kesir >= 1) { kesir -= 1; kafa = (kafa + 1) % GH; gecmis.set(kCiz, kafa * KS * 4); } gecDoku.needsUpdate = true;
  siluetGuncelle(dt, canli);
  const art = dt * 3.2, az = dt * (canli ? 3.2 : 0.9); let dog = canli ? Math.ceil(LN * dt * 2.2) : 0;
  for (let i = 0; i < LN; i++) { const j = i * 4 + 3;
    if (lDurum[i] === 1) { if (!canli) lDurum[i] = 2; else if (lB[j] < 1) lB[j] = Math.min(1, lB[j] + art); }
    else if (lDurum[i] === 2) { lB[j] -= az; if (lB[j] <= 0) { lB[j] = 0; lDurum[i] = 0; } }
    else if (dog > 0 && Math.random() < 0.5) { lifBagla(i); dog--; } }
  laA.needsUpdate = laB.needsUpdate = true;
  if (!canli && t - bedenT < 3000) { lifRuzgar.x += Math.sin(t / 300) * dt; lifRuzgar.y += dt * 1.6; } else lifRuzgar.multiplyScalar(Math.exp(-dt * 1.7));
  lifRenk *= Math.exp(-dt * 1.0);
  uL.uKafa.value = kafa; uL.uKes.value = kesir; uL.uS.value = S; uL.uT.value += dt * can * hizG; uL.uKivir.value = 0.9 + bas * 1.6 * (0.3 + sesG); uL.uRuzgar.value.copy(lifRuzgar); uL.uRenk.value = lifRenk; uL.uPik.value = GORUS / uPx.value;
}

// Tespit sonucu: lm = 33 nokta (0..1), m = beden maskesi
let sonTespitT = 0;
function isle(lm, m, w, h, t) {
  const yeni = lm && lm.length === 33;
  if (!yeni || !m) return;
  const ilk = t - bedenT > 1300, dt = Math.max(0.01, (t - sonTespitT) / 1000); sonTespitT = t; bedenT = t; bedenVar = true;
  let top = 0; const satir = new Int32Array(h); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) if (m[k] > 0.5) { satir[j]++; top++; }
  if (top < 40) { m = ornekMaske(lm); w = oc.width; h = oc.height; } // maske boşsa iskeletten doldur
  let alt = 1; if (top >= 40) { let k = 0; for (let j = h - 1; j >= 0; j--) { k += satir[j]; if (k > top * 0.003) { alt = j / h; break; } } }
  const dts = Math.min(0.2, dt); yerlestir(lm, alt, ilk, dts);
  for (let i = 0; i < 33; i++) { ham[i * 2] = (0.5 - lm[i].x) * 2 * en * YK; ham[i * 2 + 1] = (0.5 - lm[i].y) * 2 * YK + YO; gor[i] = lm[i].visibility ?? 1; }
  sonLm = lm; sonM = { m, w, h }; tamamla(lm, dts, ilk); odaMaskesi(m, w, h);
  for (let i = 0; i < 33; i++) {
    const x = ham[i * 2], y = ham[i * 2 + 1];
    // dururken yumuşak, hızlanınca hızlı (titreme olmadan gecikmesiz)
    const v = Math.hypot(x - hedefP[i * 2], y - hedefP[i * 2 + 1]) / dt, a = ilk ? 1 : kis(0.28 + v * 0.55, 0, 1);
    hedefP[i * 2] += (x - hedefP[i * 2]) * a; hedefP[i * 2 + 1] += (y - hedefP[i * 2 + 1]) * a;
  }
  if (ilk) cizP.set(hedefP);
  const om = Math.hypot(ham[22] - ham[24], ham[23] - ham[25]), gv = Math.hypot((ham[22] + ham[24] - ham[46] - ham[48]) / 2, (ham[23] + ham[25] - ham[47] - ham[49]) / 2);
  SHam = Math.max(0.06, om, gv * 0.68); S += (SHam - S) * (ilk ? 1 : 0.15);
  kemikHesapla(ham, kHam);
  if (ilk) { kemikHesapla(cizP, kCiz); gecmisDoldur(); }
  if (liste.n < 40) return;
  lifDenetle();
  for (let i = 0; i < N; i++) {
    if (serb[i] > 0) continue; const b = kem[i]; if (b < 0) { if (Math.random() < 0.12) yenidenBagla(i, Math.random() < 0.6); continue; }
    if (Math.random() < 0.012) { yenidenBagla(i, true); continue; }
    const ax = kHam[b * 4], ay = kHam[b * 4 + 1], ex = kHam[b * 4 + 2] - ax, ey = kHam[b * 4 + 3] - ay, L = Math.sqrt(ex * ex + ey * ey) + 1e-6, u = tU[i] * SHam / L;
    if (!dolu(x2m(ax + ex * tT[i] - ey * u), y2m(ay + ey * tT[i] + ex * u))) yenidenBagla(i, true);
  }
}

// ---------------------------------------------------------------- ses
const SES_YOLU = (i) => '../assets/muzik/' + SARKI[i].ses;
const muzik = new Audio(); muzik.src = SES_YOLU(0); muzik.loop = true; muzik.preload = 'auto';
let sb = null, kazanc, suzgec, analiz, fr, bas = 0;
function sesKur() {
  if (sb) { sb.resume(); return muzik.play().catch(() => {}); }
  sb = new (window.AudioContext || window.webkitAudioContext)();
  const k = sb.createMediaElementSource(muzik); analiz = sb.createAnalyser(); analiz.fftSize = 512; analiz.smoothingTimeConstant = 0.55; fr = new Uint8Array(analiz.frequencyBinCount);
  suzgec = sb.createBiquadFilter(); suzgec.type = 'lowpass'; suzgec.Q.value = 0.6; kazanc = sb.createGain(); kazanc.gain.value = 0;
  k.connect(analiz); k.connect(suzgec); suzgec.connect(kazanc); kazanc.connect(sb.destination);
  sb.resume(); return muzik.play().catch(() => {});
}
let gecisT = -1e9, yokluk = 0;
let frOnce = new Uint8Array(256), akOrt = 0, vurusT = -1e9, zarf = 0;
let ortaSes = 0, tempo = 0, genlik = 0, genV = 0, akisFaz = 0, vurus = 0, denemeRitim = null, acikHedef = 1;
let oynHiz = 1, hizG = 1; // ×0,5 / ×1 / ×2
let durdu = false, elleDurdu = false, can = 1, plak = 1, sokT = -1e9, sokTur = '', parla = 0, vurT = -1e9;
muzik.preservesPitch = muzik.mozPreservesPitch = muzik.webkitPreservesPitch = false; // yavaşlayınca ses de kalınlaşsın
// her komutun kısa bir ses imzası var: anlaşıldığını bakmadan da duyarsın
let onayT = -1e9;
const IMZA = { tuttu: [[330, 330, 0, .10, .35]], kes: [[523, 523, 0, .16, 1], [1047, 1047, .09, .26, 1]], bastir: [[392, 165, 0, .42, 1.2]], birles: [[659, 523, 0, .20, 1], [392, 523, 0, .30, 1]], dur: [[220, 70, 0, .45, 1.6]], cik: [[784, 392, 0, .30, 1], [392, 196, .16, .5, 1.1]], basla: [[262, 784, 0, .34, 1.1], [1047, 1047, .24, .30, .8]], favori: [[659, 659, 0, .22, 1], [831, 831, .09, .24, 1], [988, 988, .18, .28, 1], [1319, 1319, .27, .5, 1]], birak: [[988, 988, 0, .2, .9], [740, 740, .1, .22, .9], [494, 494, .2, .4, .9]], sonraki: [[440, 880, 0, .22, .9]], onceki: [[880, 440, 0, .22, .9]] };
function onaySesi(o) {
  if (!sb || !IMZA[o]) return; const t0 = sb.currentTime + 0.01;
  for (const [f0, f1, g, sure, guc] of IMZA[o]) { const q = sb.createOscillator(), k = sb.createGain(), a = t0 + g; q.type = 'triangle'; q.frequency.setValueAtTime(f0, a); q.frequency.exponentialRampToValueAtTime(f1, a + sure); k.gain.setValueAtTime(0.0001, a); k.gain.exponentialRampToValueAtTime(0.17 * guc, a + 0.012); k.gain.exponentialRampToValueAtTime(0.0001, a + sure + 0.12); q.connect(k); k.connect(sb.destination); q.start(a); q.stop(a + sure + 0.15); }
}
function sarkiCal(i, t) { gecisT = t; if (sb) kazanc.gain.setTargetAtTime(0, sb.currentTime, 0.04); setTimeout(() => { if (aktif !== i) return; muzik.src = SES_YOLU(i); if (sb && !durdu) muzik.play().catch(() => {}); }, 160); }
function durdur(t) { if (durdu) return; durdu = true; sokT = t; sokTur = 'dur'; dalgaBaslat('dur', 0, t); lifRuzgar.set(0, -0.6); }
function baslat(t) { if (!durdu) return; durdu = false; elleDurdu = false; sokT = t; sokTur = 'basla'; parla = 1; dalgaBaslat('basla', 0, t, SARKI[aktif].sicak.toArray()); lifRuzgar.set(0, 1.1); lifRenk = 1; kutupV = 5; if (sb) muzik.play().catch(() => {}); }
// dalganın o anki yeri: dur → dışarıdan küreye çekilir, başla → küreden dışarı yayılır
function dalgaKonumu(t, dt) {
  const u = kis((t - sokT) / (sokTur === 'onay' ? 750 : 1000), 0, 1), k = uD.uSok.value; // her yere aynı anda düşen renk
  uD.uSokYon.value = sokTur === 'dur' || sokTur === 'sil' ? -1 : 1; k.set(0, Math.min(1, u * 14) * (1 - u) * (1 - u) * (sokTur === 'basla' ? 0.95 : sokTur === 'dur' ? 0.5 : 0.72), can, can);
  can += ((durdu ? 0 : 1) - can) * (1 - Math.exp(-dt * (durdu ? 4 : 9))); parla *= Math.exp(-dt * 2.6);
  // çalarken her vuruşta küreden ince bir halka yayılır: "müzik akıyor"
  if (!durdu && t - vurusT < 60 && t - vurT > 380) vurT = t;
  vurus = bas;
  // genlik ses düzeyi ve müziğin o anki gücüyle artar; durunca yay gibi düzleşir
  const evde = !document.body.classList.contains('oynuyor'); if (evde) uO.uYol.value += dt * 0.55; uO.uEvde.value += ((evde ? 1 : 0) - uO.uEvde.value) * Math.min(1, dt * 4); renderer.getDrawingBufferSize(uO.uEkr.value);
  const hedefG = evde ? 0.42 : durdu ? 0 : (0.05 + Math.pow(sesG, 1.25) * (0.50 + 0.25 * ortaSes + 0.60 * vurus)) * (muzik.paused && !denemeRitim ? 0.35 : 1);
  genV += ((hedefG - genlik) * 60 - genV * 11) * dt; genlik += genV * dt;
  akisFaz += dt * (durdu ? 0 : 0.10 + sesG * (0.30 + 0.45 * tempo) + vurus * sesG * 3.6) * (hizG > 1 ? hizG * 1.15 : hizG);
  uO.uGen.value = Math.max(0, genlik) + parla * 0.5; uO.uFaz.value = akisFaz; uO.uVurus.value = vurus; uO.uOrta.value = ortaSes; uO.uCek.value = kis((kutup - 1) * 0.55, -0.8, 0.45) * can;
  uO.uAcik.value += (acikHedef - uO.uAcik.value) * Math.min(1, dt * 5); if (Math.abs(acikHedef - uO.uAcik.value) < 0.01) uO.uAcik.value = acikHedef;
}
function sesGuncelle(v, dt, t) {
  const oyun = document.body.classList.contains('oynuyor');
  yokluk = bedenVar || ornek ? 0 : yokluk + dt; if (oyun && yokluk > 2.5 && !durdu) durdur(t); // kadraj boşsa durur, dönünce sürer
  if (durdu && !elleDurdu && yokluk === 0) baslat(t);
  plak += ((durdu ? 0.2 : oynHiz) - plak) * Math.min(1, dt * (durdu ? 3.2 : 5)); if (!durdu && Math.abs(plak - oynHiz) < 0.01) plak = oynHiz; hizG += (oynHiz - hizG) * Math.min(1, dt * 5);
  if (muzik.playbackRate !== plak) muzik.playbackRate = plak;
  if (durdu) { v *= kis((plak - 0.2) / 0.5, 0, 1); if (plak < 0.26 && !muzik.paused) muzik.pause(); }
  if (t - gecisT < 260) v = 0;
  // vuruş: tayftaki ani yükseliş (akı), kendi ortalamasını belirgin aşınca. Düzeye değil değişime baktığı için sürekli basta da çalışır.
  let yeni = 0;
  if (analiz && !muzik.paused) {
    analiz.getByteFrequencyData(fr); let ak = 0, m = 0; for (let i = 1; i < 120; i++) { ak += Math.max(0, fr[i] - frOnce[i]); if (i >= 12 && i < 48) m += fr[i]; } frOnce.set(fr); ak /= 119;
    ortaSes += (kis(m / (36 * 255) * 1.8, 0, 1) - ortaSes) * Math.min(1, dt * 12);
    const g = ak / (akOrt + 1.2); if (g > 2 && ak > 2.2 && t - vurusT > 170) { vurusT = t; yeni = Math.min(1, 0.55 + 0.13 * (g - 2)); } akOrt += (ak - akOrt) * Math.min(1, dt * 1.2);
  } else ortaSes *= Math.exp(-dt * 4);
  if (denemeRitim) { const [b, o] = denemeRitim(t); ortaSes = o; if (b > 0.7 && t - vurusT > 400) { vurusT = t; yeni = 0.9; } }
  if (yeni) { zarf = Math.max(zarf, yeni); tempo = Math.min(4, tempo + 1); }
  zarf *= Math.exp(-dt * 4.6); tempo *= Math.exp(-dt * 1.2); bas += (zarf - bas) * Math.min(1, dt * (zarf > bas ? 34 : 14));
  if (sb) { kazanc.gain.setTargetAtTime(Math.pow(v, 1.7), sb.currentTime, 0.05); suzgec.frequency.setTargetAtTime(260 * Math.pow(70, Math.min(1, v * 1.35)), sb.currentTime, 0.06); } // sıkışınca boğuklaşır
}

// ---------------------------------------------------------------- küre davranışı
const tutus = new Etkilesim(0.5), hareket = new Hareket(), carpi = new Carpi(), kalp = new Kalp(), cerceve = new Cerceve();
const basG = [0, 0], basH = [0, 0];
let vitrin = 0, vitrinT = performance.now(), vitrinElle = 0, vCan = 1; // ana ekranda küre hareketleri kendisi gösterir
let evFav = 0; let jole = 0, joleV = 0, joleF = 0; const elIc = [false, false], elW = [0, 0], elOn = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
let kalkT = -1e9;
function gec(yon, t) {
  const eski = SARKI[aktif].sicak.toArray(); lifRuzgar.set(-yon * 2.6, 0.35); lifRenk = 1.1;
  aktif = (aktif + yon + SARKI.length) % SARKI.length; uK = kureler[aktif].u; oynHiz = 1; kutup = 1; kutupV = 0; dalgaBaslat('gecis', yon, t, eski); sarkiCal(aktif, t);
}
function hareketOlay(o, t) {
  onayT = t; onaySesi(o); if (o !== 'dur' && o !== 'basla') { sokT = t; sokTur = o === 'birak' ? 'sil' : 'onay'; }
  if (o === 'dur') { elleDurdu = true; durdur(t); }
  else if (o === 'kes') { oynHiz = 2; jole = 0.30; parla = Math.max(parla, 0.30); vurT = t; lifRenk = 0.7; }
  else if (o === 'bastir') { oynHiz = 0.5; jole = 0.16; vurT = t; }
  else if (o === 'birles') { oynHiz = 1; jole = 0.34; parla = Math.max(parla, 0.25); vurT = t; }
  else if (o === 'basla') baslat(t);
  else if (o === 'sonraki' || o === 'onceki') { gec(o === 'sonraki' ? 1 : -1, t); baslat(t); }
  else if (o === 'favori') { favori.add(aktif); kalkT = t; dalgaBaslat('favori', 0, t); lifRuzgar.set(0, 2.4); }
  else if (o === 'birak') { if (favori.delete(aktif)) kureler[aktif].dus = t; dalgaBaslat('birak', 0, t); lifRuzgar.set(0, -2.0); }
}
const yuva = { x: 0, y: camera.aspect > 1 ? 0.12 : 0.4 }, km = { ...yuva };
let kutup = 1, kutupV = 0, sesG = 0.5, R = 0.25, sonTutma = 0;
const el = (a, b, c) => ({ x: (cizP[a * 2] + cizP[b * 2] + cizP[c * 2]) / 3, y: (cizP[a * 2 + 1] + cizP[b * 2 + 1] + cizP[c * 2 + 1]) / 3, g: gor[a] });
const eksen = new THREE.Vector3(1, 0, 0), eksenH = new THREE.Vector3();
function kureGuncelle(t, dt) {
  const varMi = bedenVar && t - bedenT < 500;
  if (varMi) { const gx = (cizP[22] + cizP[24]) / 2, gy = (cizP[23] + cizP[25]) / 2 - 0.55 * S; const h = 1 - Math.exp(-dt * (tutus.tutuyor ? 0.6 : tutus.tekEl ? 1.0 : 3.6)); yuva.x += (gx - yuva.x) * h; yuva.y += (gy - yuva.y) * h; }
  else if (t - bedenT > 2500) { const g = !document.body.classList.contains('oynuyor'), a = camera.aspect; yuva.x += (0 - yuva.x) * dt * 2; yuva.y += ((g && a <= 1 ? 0.4 : 0.12) - yuva.y) * dt * 2; }
  const oynu = document.body.classList.contains('oynuyor');
  if (varMi && oynu) cerceveBak(cizP, S, gor, t);
  if (varMi && oynu) { carpi.guncelle(cizP, S, gor, t); if (carpi.olay) { cik(t); return; } } else carpi.sifirla();
  if (!oynu && t - kisiT > 700) { kalp.sifirla(); if (evSen) { evSen = false; bedenT = -1e9; } }
  for (const a of [0, 1]) { const yk = (Math.min(cizP[55 + a * 2], cizP[63 + a * 2]) - ZEMIN) / S; if (varMi && basH[a] > 0.30 && yk < 0.22) { basG[a] = 1; basH[a] = 0; } else basH[a] = Math.max(basH[a] * Math.exp(-dt * 1.5), yk); basG[a] *= Math.exp(-dt * 4); }
  uO.uBasis.value.set(cizP[54], basG[0] * (0.4 + can * 0.6), cizP[56], basG[1] * (0.4 + can * 0.6)); kabartmaGuncelle(dt);
  const elG = varMi ? { sol: el(15, 17, 19), sag: el(16, 18, 20) } : null, eller = elG && oynu && !carpi.aday && (tutus.tutuyor || !cerceve.aday) ? elG : null; // çerçeve çizilirken küre tutulmuş sayılmaz
  if (eller) { if (nesneler.dolu(0)) eller.sol.g = 0; if (nesneler.dolu(1)) eller.sag.g = 0; } // nesne tutan el komut vermez
  tutus.guncelle(eller, yuva, S, t, { durdu, hiz: oynHiz, fav: favori.has(aktif) });
  if (tutus.olay) { sonTutma = t; if (tutus.olay === 'tuttu') { jole = Math.max(jole, 0.10); onaySesi('tuttu'); } else if (tutus.olay !== 'birakti') { hareketOlay(tutus.olay, t); sonTutma = t + 4000; } }
  if (varMi && oynu) { hareket.guncelle((cizP[46] + cizP[48]) / 2, S, t, tutus.tutuyor || tutus.tekEl || tutus.yakinlik > 0.75 || carpi.aday); if (hareket.olay) { hareketOlay(hareket.olay, t); sonTutma = t + 4000; } }
  R += ((t - bedenT < 2500 ? AYAR.yaricap * S : document.body.classList.contains('oynuyor') ? 0.27 : 0.4) - R) * Math.min(1, dt * 3);
  let hk = 1, hx = yuva.x, hy = yuva.y; eksenH.set(1, 0, 0);
  if (tutus.tutuyor && eller) {
    const [sol, sag] = eller.sol.x <= eller.sag.x ? [eller.sol, eller.sag] : [eller.sag, eller.sol]; hx = (sol.x + sag.x) / 2; hy = (sol.y + sag.y) / 2;
    hk = kis((tutus.aralik / 2 - 0.1 * S) / R, 0.16, 3.2); eksenH.set(sag.x - sol.x, sag.y - sol.y, 0).normalize();
  }
  const ev = !document.body.classList.contains('oynuyor'), vz = (t - vitrinT) / 1000; let vb = 0, vy = 0, vo = 1, vk = 1;
  if (carpi.aday) vo = 1 - 0.86 * yumusat(0, 0.45, carpi.dolma); // çarpıda küre geri çekilir, kollar görünür
  if (ev) {
    if (vz > evSure()) vitrinSec((vitrin + 1) % VITRIN, t, false);
    if (!evSen) { // küre, karakterin elindeki hareketi izler
      const w = evAg(t), k = durum(AD[vitrin], evGT(t)).k; hk = 1 + ((AD[vitrin] === 'bastir' ? 1 : k.a / 13) - 1) * w; vy = AD[vitrin] === 'bastir' ? (k.a - 13) / 7 * w : 0; vb = k.bol * w; vk = 1 - k.tas * w; vo = 1 - (1 - k.gor) * w; hy += (58 - k.y) * 0.0154 * YK * w; evFav = k.yap * w;
      const y = k.mavi * w > 0.5 ? 1 : 0; if (aktif !== y) { aktif = y; uK = kureler[aktif].u; kutupV = 0; }
    } else evFav = 0;
  } else evFav = 0;
  if (ev) evGuncelle(t);
  vCan += (vk - vCan) * Math.min(1, dt * 7);
  // yaylı kutup: bırakınca sallanarak yuvarlağa döner
  const sr = tutus.tutuyor ? 420 : 120, sn = tutus.tutuyor ? 34 : 7;
  for (let i = 0; i < 2; i++) { const q = dt / 2; kutupV += ((hk - kutup) * sr - kutupV * sn) * q; kutup += kutupV * q; }
  kutup = Math.max(0.12, kutup);
  const hq = 1 - Math.exp(-dt * (tutus.tutuyor ? 16 : 6)); km.x += (hx - km.x) * hq; km.y += (hy - km.y) * hq;
  eksen.lerp(eksenH, tutus.tutuyor ? hq : dt * 1.5).normalize();
  sesG += (tutus.ses - sesG) * Math.min(1, dt * 14);
  uK.uEksen.value.copy(eksen); uK.uKutup.value = kutup;
  const ka = (t - kalkT) / 1700, kalk = ka < 1 ? Math.sin(Math.min(1, ka * 1.6) * Math.PI / 2) * (1 - yumusat(0.55, 1, ka)) : 0; // favoride küre ellere doğru yükselir
  // eller küreye dokununca: çekim, iz ve jöle
  jole *= Math.exp(-dt * 2.6); joleF += dt * 26;
  [eller && eller.sol, eller && eller.sag].forEach((e, i) => {
    const v = uK.uElK.value[i], ok = e && e.g > AYAR.gorunur && !tutus.tutuyor && !durdu, w = ok ? 1 : 0; if (ok) { const x = (e.x - km.x) / R, y = (e.y - km.y) / R; const L = Math.hypot(x, y), ic = L < 1.05, hz = Math.hypot(x - elOn[i].x, y - elOn[i].y) / Math.max(dt, 0.008); if (ic !== elIc[i]) jole = Math.max(jole, kis(0.05 + hz * 0.012, 0, 0.20)); elIc[i] = ic; elOn[i] = { x, y }; const q = 1 - Math.exp(-dt * 16); v.x += (x - v.x) * q; v.y += (y - v.y) * q; v.z = L > 1 ? 0.15 : 0; }
    elW[i] += (w - elW[i]) * Math.min(1, dt * 7); v.w = elW[i];
  });
  uK.uJole.value.set(jole, joleF);
  const nefes = 1 + Math.sin(t / 900) * 0.012, oyun = document.body.classList.contains('oynuyor');
  kureler.forEach((k, i) => {
    const a = i === aktif, f = (i - aktif + SARKI.length) % SARKI.length, yv = a ? 0 : f === 1 ? 1 : -1; // sağda sonraki, solda önceki
    if (yv !== k.yuva) { if (yv * k.yuva < 0) { k.olc = 0; k.x = yuva.x + yv * 4.2 * S; } k.yuva = yv; }
    const tx = a ? km.x : yuva.x + yv * 3.1 * S, ty = a ? km.y : yuva.y + (0.1 + Math.sin(t / 1300 + i * 2) * 0.07) * S;
    const yer = Math.abs(k.x - tx) > 0.6 * S, h = 1 - Math.exp(-dt * (a ? (yer ? 7 : 30) : 5)); k.x += (tx - k.x) * h; k.y += (ty - k.y) * h; k.z += ((a ? 0.10 + 0.10 * kis(k.b, 0, 1) : -0.5) - k.z) * h;
    const o = a ? vo : oyun ? 0.17 : 0; k.olc += (o - k.olc) * (1 - Math.exp(-dt * 5)); if (ev && !a) k.olc = 0;
    const u = k.u, e = a ? sesG : 0.16, bb = a ? bas : 0;
    u.uZaman.value += dt * (0.5 + e * 0.9 + bb) * (a ? can * hizG : 1); u.uSes.value += (e + kalk * 0.4 * (a ? 1 : 0) - u.uSes.value) * Math.min(1, dt * 12); u.uBas.value = bb;
    if (!a) u.uKutup.value += (1 - u.uKutup.value) * Math.min(1, dt * 6);
    u.uTut.value += ((a && tutus.tutuyor ? 1 : 0) - u.uTut.value) * Math.min(1, dt * 9); u.uYakin.value += ((a ? tutus.yakinlik : 0) - u.uYakin.value) * Math.min(1, dt * 6);
    const dl = a ? tutus.dolma : 0, dT = tutus.dolTur;
    if (a) {
      u.uCan.value = kis(can * vCan - (dT === 'dur' ? dl * 0.4 : 0) + (dT === 'basla' ? dl * 0.7 : 0), 0, 1); u.uParla.value = parla * 1.5; k.dur = 1 - 0.42 * (1 - can) + (dT === 'basla' ? dl * 0.35 * (1 - can) : 0) + Math.min(parla, 1) * 0.45;
      u.uDol.value = dT === 'birles' ? 0 : dl; if (dT === 'favori') u.uDolR.value.set(1, .74, .20); else if (dT === 'basla') u.uDolR.value.copy(k.p.c2); else u.uDolR.value.set(.10, .11, .13);
      if (!durdu && uK.uKutup.value !== undefined) u.uKutup.value = 1 + (kutup - 1) * (1 - Math.min(1, Math.max(0, k.b)));
    } else { u.uCan.value += (0.15 + 0.85 * can - u.uCan.value) * Math.min(1, dt * 4); u.uParla.value = 0; k.dur = 1; u.uDol.value = 0; u.uElK.value[0].w *= 0.9; u.uElK.value[1].w *= 0.9; u.uJole.value.x *= 0.9; }
    // ×2: iki yarı birbirinin çevresinde döner; ×0,5: yassılır
    const bol = a && tutus.mod === 'birles' ? dl : 0, bH = a && ev ? vb : a && oynHiz === 2 && !(durdu && can < 0.3) ? 1 - bol * 0.8 : 0, yH = a && ev ? vy : a ? Math.max(oynHiz === 0.5 ? 1 - bol : 0, tutus.bas) : 0;
    for (let q = 0; q < 2; q++) { const d = dt / 2; k.bV += ((bH - k.b) * 90 - k.bV * 9) * d; k.b += k.bV * d; k.yasV += ((yH - k.yas) * 110 - k.yasV * 11) * d; k.yas += k.yasV * d; }
    if (a && tutus.tutuyor) k.aci += (Math.round(k.aci / Math.PI) * Math.PI - k.aci) * Math.min(1, dt * 8); else k.aci += dt * kis(k.b, 0, 1) * 3.4 * can * (1 + bb * 0.8);
    { const b = Math.max(0, k.b), cy = 1 - 0.50 * k.yas, cx = 1 + 0.24 * k.yas, sc = 1 - 0.24 * Math.min(1, b), ay = 0.74 * b * (a && tutus.tutuyor ? kis(0.25 + 0.75 * kutup, 0.6, 2.2) : 1), dx = Math.cos(k.aci), dy = 0.80 * Math.sin(k.aci), dz = 0.30 * Math.sin(k.aci), ko = 0.62 * kis(4 * b * (1 - b), 0, 1) + bol * 0.25;
      k.m2.visible = b > 0.02; k.m.position.set(dx * ay, dy * ay, dz * ay); k.m2.position.set(-dx * ay, -dy * ay, -dz * ay); k.m.scale.set(cx * sc, cy * sc, cx * sc); k.m2.scale.copy(k.m.scale); k.y1.value.set(-dx, -dy, -dz).multiplyScalar(ko); k.y2.value.set(dx, dy, dz).multiplyScalar(ko); }
    k.g.position.set(k.x, k.y, k.z); k.g.scale.setScalar(Math.max(1e-3, R * k.olc * k.dur * (a ? 1 + (nefes - 1) * can : nefes) * (1 + u.uYakin.value * (1 - u.uTut.value) * 0.05 + kalk * 0.18 * (a ? 1 : 0))));
    // favori yaprakları
    k.fav += ((favori.has(i) || (ev && a && evFav > 0.5) ? 1 : 0) - k.fav) * Math.min(1, dt * (ev ? 5 : 2.2)); const d = (t - k.dus) / 1000, H = k.h.material.uniforms;
    H.uT.value += dt * (a ? can * hizG : 0.6); H.uCan.value = u.uCan.value; H.uVur.value = bb; H.uDus.value = d < 2.4 ? d : -1; H.uAc.value = d < 2.4 ? 1 : k.fav; k.h.visible = d < 2.4 || k.fav > 0.01;
    k.h.scale.set((1 + 0.5 * Math.max(0, k.b)) * (a ? Math.max(1, 0.4 + 0.6 * kutup) : 1), 1 - 0.18 * k.yas, 1); k.h.rotation.z += dt * 0.10 * (a ? can * hizG : 1);
  });
  const kk = kureler[aktif];
  hale.position.set(kk.x, kk.y, -0.3); hale.scale.setScalar(R * (5 + sesG * 4 + bas * 2 + kalk * 4)); hale.material.opacity = (0.06 + sesG * 0.2 + bas * 0.18 * (0.3 + sesG) + kalk * 0.3) * kk.olc * (0.06 + 0.94 * can) + parla * 0.7; hale.material.opacity *= 1 - 0.8 * uO.uAcik.value; hale.material.color.setRGB(kk.p.sicak.x, kk.p.sicak.y * 0.65, kk.p.sicak.z * 0.8);
  elRenkGuncelle(elG, t, dt);
  uL.uKure.value.set(kk.x, kk.y, 0); uL.uR.value = R; uL.uIsik.value = (0.15 + sesG * 0.75 + parla) * kk.olc * can; uL.uSicak.value.lerp(kk.p.sicak, Math.min(1, dt * 6)); uL.uAltin.value = kalk * 1.1; uL.uFav.value = kk.fav; uL.uBas.value = bas;
  uO.uRenk.value.copy(uL.uSicak.value); uO.uGuc.value = (0.3 + sesG + bas + kalk) * can + parla * 5; uO.uYer.value.set(kk.x, kk.y); uO.uT.value = (t / 1000) % 10; uO.uR.value = R; uO.uAltin.value = kalk;
  // zemin, kişinin ayaklarının bastığı yere oturur
  { uO.uZemin.value = ZEMIN; uO.uDolu.value += ((varMi ? 1 : 0) - uO.uDolu.value) * Math.min(1, dt * 3); uL.uAyak.value += (1 - uL.uAyak.value) * Math.min(1, dt * 5); uL.uAlt.value = YO - YK;
    const g = uO.uGovde.value; g.x += ((varMi ? (cizP[46] + cizP[48]) / 2 : g.x) - g.x) * Math.min(1, dt * 14); g.y += ((varMi ? cizP[1] + 0.38 * S : g.y) - g.y) * Math.min(1, dt * 10); g.z += ((varMi ? 1 : 0) - g.z) * Math.min(1, dt * 3); }
  uP.uKure.value.set(kk.x, kk.y, 0); uP.uR.value = R; uP.uIsik.value = can * (0.12 + sesG * 0.75 + bas * 0.4 * (0.2 + sesG)) * kk.olc; uP.uTut.value = uK.uTut.value; uP.uPar.value = 1 + kalk * 0.9 + bas * 0.25; uP.uSicak.value.lerp(kk.p.sicak, Math.min(1, dt * 5));
}
let basT = performance.now();

const kopar = (i, vx, vy, sure) => { serb[i] = serbT[i] = sure; hiz[i * 2] = vx; hiz[i * 2 + 1] = vy; onX[i] = NaN; };
let hareketlilik = 0, dalga = null, olayNo = 0;
// bütün bedenden geçen olay dalgası: gecis (yana süpürür), favori (yukarı fışkırır), birak (yere döker)
function dalgaBaslat(tur, yon, t, renk) { dalga = { tur, yon, renk, t0: t, no: ++olayNo, x: yuva.x, y: yuva.y, S }; }
function dalgaUygula(i, px, py, u) {
  const w = dalga, R1 = Math.random(), R2 = Math.random() - 0.5;
  if (w.tur === 'gecis') {
    if ((px - (w.x + w.yon * w.S * (-2.2 + 4.4 * u))) * w.yon > 0) return;
    damga[i] = w.no; renk.set(w.renk, i * 3); if (R1 < 0.8) kopar(i, -w.yon * (0.35 + Math.random() * 1.5), R2 * 0.7 + 0.1, 0.6 + Math.random() * 1.7);
  } else if (w.tur === 'favori') {
    if (py > w.y + w.S * (-4.6 + 7.5 * u)) return; // ayaklardan başa yükselir
    damga[i] = w.no; renk.set(ALTIN, i * 3); if (R1 < 0.62) kopar(i, (px - w.x) * 1.1 + R2 * 0.5, 0.45 + Math.random() * 1.5, 0.9 + Math.random() * 1.9);
  } else if (w.tur === 'basla') { // küreden dışa patlar
    const dx = px - w.x, dy = py - w.y, d = Math.hypot(dx, dy) + 1e-3; if (d > 2.6 * u) return;
    damga[i] = w.no; renk.set(w.renk, i * 3); if (R1 < 0.85) { const v = 0.7 + Math.random() * 1.9; kopar(i, dx / d * v, dy / d * v, 0.8 + Math.random() * 1.6); }
  } else if (w.tur === 'dur') { // küreye doğru çekilip söner
    const dx = w.x - px, dy = w.y - py, d = Math.hypot(dx, dy) + 1e-3; if (d < 2.2 * (1 - u)) return;
    damga[i] = w.no; renk.set([.75, .80, .88], i * 3); if (R1 < 0.8) { const v = d * (1.4 + Math.random() * 0.8); kopar(i, dx / d * v, dy / d * v, 0.55 + Math.random() * 0.4); }
  } else {
    if (py < w.y + w.S * (2.2 - 7 * u)) return; // baştan ayaklara iner
    damga[i] = w.no; if (R1 < 0.7) { kopar(i, R2 * 0.35, -0.25 - Math.random() * 0.9, 0.7 + Math.random() * 1.3); renk[i * 3] *= 0.5; renk[i * 3 + 1] *= 0.5; renk[i * 3 + 2] *= 0.6; }
  }
}
function parcacikGuncelle(t, dt) {
  const canli = bedenVar && t - bedenT < 1300;
  if (bedenVar && !canli) { // beden kadrajdan çıkınca ışık havaya dağılır
    bedenVar = false; for (let i = 0; i < N; i++) { if (kem[i] >= 0 && !(serb[i] > 0)) { hiz[i * 2] = (Math.random() - 0.5) * 0.9; hiz[i * 2 + 1] = (Math.random() - 0.3) * 0.7; } kem[i] = -1; serb[i] = 0; }
  }
  const y = 1 - Math.exp(-dt * 26); let top = 0;
  for (let i = 0; i < 66; i++) { const d = (hedefP[i] - cizP[i]) * y; cizP[i] += d; if (i > 21) top += Math.abs(d); }
  hareketlilik += (kis(top / 44 / S / Math.max(dt, 0.004), 0, 2.5) - hareketlilik) * Math.min(1, dt * 5); // 0 durgun, 1+ hızlı
  kemikHesapla(cizP, kCiz);
  const z = t / 1000, wu = dalga ? (t - dalga.t0) / 650 : 0; if (dalga && wu > 1.15) dalga = null;
  const yay = 0.85 + hareketlilik * 1.5, sonum = Math.exp(-dt * 1.25), it = 0.75 + hareketlilik * 0.5;
  for (let i = 0; i < N; i++) {
    const b = kem[i], i3 = i * 3, i2 = i * 2; let px = pos[i3], py = pos[i3 + 1];
    if (serb[i] > 0) { // kopan ışık: hava akımında süzülür, söner, bedende yeniden doğar
      serb[i] -= dt;
      hiz[i2] = hiz[i2] * sonum + (Math.sin(py * 3.3 + z * 0.7) + 0.6 * Math.sin(py * 8.1 - z * 1.1 + px * 2.3)) * it * dt;
      hiz[i2 + 1] = hiz[i2 + 1] * sonum + (Math.cos(px * 3.7 - z * 0.6) + 0.6 * Math.cos(px * 7.3 + z + py * 1.9) + 0.35) * it * dt;
      pos[i3] = px + hiz[i2] * dt; pos[i3 + 1] = py + hiz[i2 + 1] * dt;
      const k = Math.max(0, serb[i] / serbT[i]); oz[i3 + 1] = Math.min(1, k * 1.5) * (0.12 + 0.55 * k); oz[i3 + 2] = 0;
      if (serb[i] <= 0) { if (!canli || !yenidenBagla(i, true)) kem[i] = -1; }
      continue;
    }
    if (b >= 0) {
      const ax = kCiz[b * 4], ay = kCiz[b * 4 + 1], ex = kCiz[b * 4 + 2] - ax, ey = kCiz[b * 4 + 3] - ay, L = Math.sqrt(ex * ex + ey * ey) + 1e-6, u = tU[i] * S / L;
      const zz = KEMIK[b][2] + dz[i], pr = (D - zz) / D;
      const hx = (ax + ex * tT[i] - ey * u) * pr, hy = (ay + ey * tT[i] + ex * u) * pr, g = gev[i] * yay;
      const tx = hx + (Math.sin(hy * 5.1 + z * 0.9 + faz[i] * 0.35) + 0.5 * Math.sin(z * 1.7 + faz[i])) * g, ty = hy + (Math.cos(hx * 5.7 - z * 0.8 + faz[i] * 0.35) + 0.5 * Math.cos(z * 1.4 + faz[i] * 1.7)) * g;
      const q = 1 - Math.exp(-dt * sert[i]), dx = tx - px, dy = ty - py;
      pos[i3] = px += dx * q; pos[i3 + 1] = py += dy * q; pos[i3 + 2] += (zz - pos[i3 + 2]) * q;
      omur[i] = Math.min(1, omur[i] + dt * 3.4);
      const iz = Math.min(1, Math.abs(dx) + Math.abs(dy)) * 1.6;
      oz[i3 + 1] = omur[i] * (0.06 + iz * 0.3) * (0.82 + 0.18 * Math.sin(z * 2.2 + faz[i]));
      // uzvun hızı ışığı koparır
      const vx = onX[i] === onX[i] ? (hx - onX[i]) / dt : 0, vy = onX[i] === onX[i] ? (hy - onY[i]) / dt : 0, vs = (Math.abs(vx) + Math.abs(vy)) / S; onX[i] = hx; onY[i] = hy;
      bekle[i] -= dt * (1 + vs * 1.1) * (durdu ? 0.15 : 1);
      if (bekle[i] <= 0 || (i < CEKIRDEK && vs > 1.6 && Math.random() < dt * vs * 0.35)) kopar(i, kis(vx, -2.5, 2.5) * 0.5 + (Math.random() - 0.5) * 0.22, kis(vy, -2.5, 2.5) * 0.5 + (Math.random() - 0.4) * 0.22, 0.6 + Math.random() * (1.5 + Math.min(1, vs * 0.4)));
      if (dalga && damga[i] !== dalga.no) dalgaUygula(i, px, py, wu);
    } else {
      hiz[i2] *= 1 - dt * 0.9; hiz[i2 + 1] *= 1 - dt * 0.9;
      pos[i3] += (hiz[i2] + Math.sin(z * 0.23 + faz[i]) * 0.02) * dt; pos[i3 + 1] += (hiz[i2 + 1] + Math.cos(z * 0.19 + faz[i] * 1.3) * 0.02) * dt;
      omur[i] = 0; const h = 0.03 + 0.03 * Math.sin(z * 0.6 + faz[i]); oz[i3 + 1] += (h - oz[i3 + 1]) * Math.min(1, dt * 1.2); oz[i3 + 2] = 0;
    }
  }
  pGeo.attributes.position.needsUpdate = pGeo.attributes.oz.needsUpdate = pGeo.attributes.renk.needsUpdate = true;
}

// ---------------------------------------------------------------- kamera ve vücut takibi
const video = document.createElement('video'); video.playsInline = true; video.muted = true;
const kucuk = document.createElement('canvas'), kx = kucuk.getContext('2d', { willReadFrequently: false });
// ana ekranda gerçek kişi ayrıca izlenir; kollarını kaldırınca karakter ona dönüşür
const kP = new Float32Array(66), kG = new Float32Array(33); // tam ekran: görüntü çerçeveden taşıp ekranı kaplar. Tarayıcı izin verdiği anda gerçek tam ekrana da geçilir.
function genislet(v, t) { document.body.classList.toggle('genis', v); if (v && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); if (t) onaySesi(v ? 'basla' : 'cik'); }
function cerceveBak(P, s, g, t) { cerceve.guncelle(P, s, g, t); if (cerceve.olay) genislet(!document.body.classList.contains('genis'), t); }
let kisiT = -1e9, kisiUst = -1e9, evSen = false;
function kisiBak(lm, t) {
  const e = kareEn(), q = t - kisiT > 600 ? 1 : 0.6; kisiT = t;
  for (let i = 0; i < 33; i++) { kP[i * 2] += ((0.5 - lm[i].x) * 2 * e - kP[i * 2]) * q; kP[i * 2 + 1] += ((0.5 - lm[i].y) * 2 - kP[i * 2 + 1]) * q; kG[i] = lm[i].visibility ?? 1; }
  const s = Math.max(0.06, Math.hypot(kP[22] - kP[24], kP[23] - kP[25]), Math.hypot((kP[22] + kP[24] - kP[46] - kP[48]) / 2, (kP[23] + kP[25] - kP[47] - kP[49]) / 2) * 0.68);
  if (!basliyor) { kalp.guncelle(kP, s, kG, t); if (kalp.olay) { basla(); return false; } }
  const yukari = Math.min(kP[31], kP[33]) > (kP[23] + kP[25]) / 2 && Math.min(kG[11], kG[12]) > 0.4; if (yukari) kisiUst = t;
  const once = evSen; evSen = t - kisiUst < 900; if (evSen !== once) { bedenT = -1e9; lifRuzgar.set(0, 1.0); } return evSen;
}
let takipci = null, sonVideoT = -1, kare = 0, elKare = 0, kareT0 = performance.now(), hz = 0, hata = '', delege = '';
let isci = null, mesgul = false;
const secenek = { baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 }; // CPU: GPU kipinde beden maskesi bazı bilgisayarlarda boş dönüyor
let kadrajA = false, kadrajSay = 0, hamLm = null;
function sonucGeldi(lm, m, w, h) {
  if (ornek || !akis) return; elKare++; hamLm = lm; const t = performance.now();
  const a = Math.min(lm[27].visibility ?? 1, lm[28].visibility ?? 1) > 0.4 && Math.max(lm[27].y, lm[28].y) < 1; kadrajSay = a === kadrajA ? 0 : kadrajSay + 1; if (kadrajSay > 8) { kadrajA = a; kadrajSay = 0; }
  if (document.body.classList.contains('oynuyor') || kisiBak(lm, t)) { en = kareEn(); isle(lm, m, w, h, t); }
}
// takip işçisi: görüntü boyutu değişirse (kamera değişti, çevrildi) ya da çökerse kendini yeniden kurar
let isciBoy = '', kurT = -1e9;
async function isciKur() {
  const w = new Worker('./takip.js?v=2612271943');
  await new Promise((ok, no) => { w.onmessage = (e) => e.data.tur === 'hazir' ? ok() : no(new Error(e.data.mesaj)); w.onerror = (e) => no(new Error(e.message || 'işçi')); w.postMessage({ tur: 'kur', mp: MP, op: secenek }); setTimeout(() => no(new Error('zaman aşımı')), 25000); });
  w.onmessage = (e) => { if (w !== isci) return; const d = e.data; mesgul = false; kare++; if (d.mesaj) { hata = 'takip: ' + d.mesaj; isciYenile(); return; } hata = hata.startsWith('takip') ? '' : hata; if (d.lm) sonucGeldi(d.lm, d.m, d.w, d.h); };
  return w;
}
async function isciYenile() {
  if (performance.now() - kurT < 1500) { mesgul = true; setTimeout(() => { mesgul = false; isciYenile(); }, 1600); return; }
  kurT = performance.now(); mesgul = true; const eski = isci; try { const w = await isciKur(); isci = w; eski && eski.terminate(); isciBoy = ''; } catch (e) { hata = 'takip: ' + e.message; } mesgul = false;
}
async function takipciYukle() {
  try {
    isci = await isciKur(); takipci = true; delege = 'ayrı'; return;
  } catch (e) { console.warn('ayrı takip açılamadı, ana akışta sürüyor:', e.message); }
  const { FilesetResolver, PoseLandmarker } = await import(MP + '/vision_bundle.mjs');
  takipci = await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(MP + '/wasm'), secenek); delege = 'ana';
}
// nesneler: ayrı bir işçi, seyrek çalışır; duran nesneler hatırlanır
const MPN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'; let nIsci = null, nHazir = false, nMesgul = false, nT = -1e9, nesneAcik = true, nMs = 0, nLm = null, nTam = -1e9;
function nesneIsciKur() {
  if (nIsci) return; nIsci = new Worker('./nesne.js?v=2612271943'); nIsci.onerror = () => { nHazir = false; };
  nIsci.onmessage = (e) => { const d = e.data; if (d.tur === 'hazir') { nHazir = true; return; } if (d.tur === 'hata') { console.warn('nesne tanıma açılamadı:', d.mesaj); return; } nMesgul = false; nT = performance.now(); nMs = d.ms || 0; if (d.liste && nesneAcik && akis) nesneler.isle(d.liste, d.w, d.h, nLm, en, ayakVar, nT); };
  nIsci.postMessage({ tur: 'kur', mp: MPN });
}
function nesneBak(t) {
  if (!document.body.classList.contains('oynuyor') || !nHazir || nMesgul || !nesneAcik || t - nT < (nesneler.liste.some((n) => n.puan > 0) ? 100 : 450)) return;
  nMesgul = true; nLm = bedenVar ? sonLm : null; const kisi = bedenVar ? sonM : null, tam = t - nTam > 1500; if (tam) nTam = t;
  const eller = nLm ? [[15, 17, 19], [16, 18, 20]].filter((e) => (nLm[e[0]].visibility ?? 1) > 0.5 && nesneler._y(e, nLm) < 1).map((e) => ({ x: nesneler._x(e, nLm), y: nesneler._y(e, nLm), r: Math.max(0.10, SR / 2 * 1.15) })) : [];
  if (!tam && !eller.length) { nMesgul = false; nT = t; return; }
  kareAl(...(en > 1 ? [1120, Math.round(1120 / en)] : [Math.round(960 * en), 960])).then((b) => nIsci.postMessage({ tur: 'kare', kare: b, kisi, eller, tam, bilinen: nesneler.liste.filter((n) => !n.puan && n.say % 30 !== 29).map((n) => ({ ad: n.ad, k: n.k })) }, [b])).catch(() => { nMesgul = false; });
}
function tespit(t) {
  if (akis && video.readyState >= 2) nesneBak(t);
  if (!takipci || mesgul || video.readyState < 2 || video.currentTime === sonVideoT) return;
  sonVideoT = video.currentTime; const kOran = kareEn();
  const h = kOran < 1 ? 576 : 432, w = Math.max(16, Math.round(h * kOran / 16) * 16); // 16'nın katı: kütüphane başka genişlikte çökebiliyor
  if (kucuk.width !== w) { kucuk.width = w; kucuk.height = h; }
  if (isci && isciBoy && isciBoy !== w + 'x' + h) { isciYenile(); return; }
  isciBoy = w + 'x' + h; if (isci) { mesgul = true; kareAl(w, h).then((b) => isci.postMessage({ tur: 'kare', kare: b, t }, [b])).catch(() => { mesgul = false; }); return; }
  kareAl(w, h).then((b) => { kx.drawImage(b, 0, 0); b.close(); anaTespit(performance.now()); }).catch(() => {});
}
function anaTespit(t) {
  takipci.detectForVideo(kucuk, t, (r) => {
    kare++; const m = r.segmentationMasks && r.segmentationMasks[0];
    if (r.landmarks && r.landmarks[0] && m) sonucGeldi(r.landmarks[0].map((q) => ({ x: q.x, y: q.y, visibility: q.visibility })), Float32Array.from(m.getAsFloat32Array()), m.width, m.height);
  });
}
let akis = null;
// Kameranın gördüğü alanın tamamı istenir: kırpma yok (resizeMode none), dikeyde en geniş biçim, varsa yakınlaştırma en geride.
async function kameraAc(id) {
  if (akis) akis.getTracks().forEach(t => { t.onended = null; t.stop(); });
  const v = { width: { ideal: 1920 }, height: { ideal: 1440 }, frameRate: { ideal: 30 }, resizeMode: 'none' }; if (id) v.deviceId = { exact: id };
  akis = await navigator.mediaDevices.getUserMedia({ audio: false, video: v }); video.srcObject = akis; await video.play();
  const iz = akis.getVideoTracks()[0], c = iz.getCapabilities ? iz.getCapabilities() : {}; if (c.zoom) iz.applyConstraints({ advanced: [{ zoom: c.zoom.min }] }).catch(() => {});
  iz.onended = kameraKoptu; // kablo çıktı ya da kamera uykuya geçti
}
let kopuk = 0;
function kameraKoptu() { akis = null; document.body.classList.remove('izliyor'); clearTimeout(kopuk); kopuk = setTimeout(() => kameraHazirla().then(() => { $('hata').textContent = ''; }).catch(kameraKoptu), 2500); }
// Dik takılan kamera: R tuşu görüntüyü çevirir (0, 90, 270), seçim hatırlanır.
let cevir = 0; try { cevir = +localStorage.getItem('kure.cevir') || 0; } catch {}
const dik = () => cevir === 90 || cevir === 270, kareEn = () => { const a = video.videoWidth / video.videoHeight || 16 / 9; return dik() ? 1 / a : a; };
const donK = document.createElement('canvas'), donX = donK.getContext('2d', { willReadFrequently: false });
function kareAl(w, h) {
  if (!cevir) return createImageBitmap(video, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' });
  if (donK.width !== w || donK.height !== h) { donK.width = w; donK.height = h; } donX.save(); donX.translate(w / 2, h / 2); donX.rotate(cevir * Math.PI / 180); if (dik()) donX.drawImage(video, -h / 2, -w / 2, h, w); else donX.drawImage(video, -w / 2, -h / 2, w, h); donX.restore(); return createImageBitmap(donK);
}
const simdikiKamera = () => akis && akis.getVideoTracks()[0].getSettings().deviceId;
async function kameralariListele() {
  const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'), s = $('kameralar'); s.textContent = '';
  l.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Kamera ' + (i + 1); s.append(o); }); s.value = simdikiKamera() || ''; return l;
}
const kayit = { al() { try { return localStorage.getItem('kure.kamera'); } catch { return null; } }, yaz(v) { try { localStorage.setItem('kure.kamera', v); } catch {} } };
let basliyor = false;
async function kameraHazirla() {
  if (akis && akis.getVideoTracks()[0].readyState === 'live') return;
  await kameraAc(); const l = await kameralariListele(), istenen = l.find(d => d.deviceId === kayit.al()) || l.find(d => /fuji|x-s20/i.test(d.label)); // Fujifilm bağlıysa kendiliğinden seç
  if (istenen && istenen.deviceId !== simdikiKamera()) { await kameraAc(istenen.deviceId).catch(() => kameraAc()); $('kameralar').value = simdikiKamera(); }
  document.body.classList.add('izliyor');
}
function kameraHatasi(e) { console.error(e); $('hata').textContent = e.name === 'NotAllowedError' ? 'Kamera izni verilmedi. Adres çubuğundaki kamera simgesinden izin verip sayfayı yenile.' : e.name === 'NotFoundError' ? 'Kamera bulunamadı. Kabloyu ve kameranın USB webcam modunda olduğunu kontrol et.' : e.name === 'NotReadableError' ? 'Kamerayı başka bir program kullanıyor. O programı kapatıp sayfayı yenile.' : 'Kamera açılamadı: ' + e.message; }
async function basla() {
  if (basliyor) return; basliyor = true; $('hata').textContent = ''; ornek = false; sesKur();
  try {
    await kameraHazirla(); onaySesi('basla');
    girisiKapat(); nesneIsciKur();
  } catch (e) { kameraHatasi(e); }
  basliyor = false;
}
const AD = ['ses', 'ez', 'kaldir', 'kes', 'bastir', 'adim', 'cerceve', 'carpi'], VITRIN = AD.length, satirlar = [...document.querySelectorAll('#serit [data-cizim]')], cizimler = satirlar.map((b) => new Cizim(b, b.dataset.cizim)), yonCizim = new Cizim($('yon'), 'kalp');
const ANLAT = [
  ['Sıkıştır ya da çek', 'Ses kısılır ya da açılır.', 'Ses'],
  ['Ez, sonra aç', 'Müzik durur, sonra sürer.', 'Dur, devam et'],
  ['Başının üstüne kaldır', 'Favoriye eklenir. Yeniden kaldırınca çıkar.', 'Favori'],
  ['Ortadan kes', 'Elin içinden geçsin, müzik iki kat hızlanır.', 'İki kat hız'],
  ['Yavaşça bastır', 'Elin kürede dursun, müzik yarı hıza düşer.', 'Yarı hız'],
  ['Yana adım at', 'Yandaki şarkı gelir.', 'Başka şarkı'],
  ['Havada çerçeve çiz', 'Deneyim başladıktan sonra görüntü ekranı kaplar.', 'Tam ekran'],
  ['Kollarını çarpı yap', 'Bekle, ana ekrana dönersin.', 'Çıkış'],
];
const kartlar = ANLAT.map((a, i) => { const e = document.createElement('div'); e.className = 'kart cam'; const c = new Cizim(e, AD[i]); $('kartlar').append(e); return { e, c }; });
const SAKIN = matchMedia('(prefers-reduced-motion: reduce)').matches; let yonBas = 0;
const ON = 0.9, evSure = () => ON + cizimler[vitrin].sure + 0.9, evGT = (t) => (t - vitrinT) / 1000 - ON, evAg = (t) => { const v = (t - vitrinT) / 1000, s = evSure(); return yumusat(0.35, 0.95, v) * (1 - yumusat(s - 0.55, s, v)); };
// ana ekran: seçili hareketin kartı ve küçük çizimi karakterle aynı anda oynar, yönlendirme kişinin durumuna göre değişir
function evGuncelle(t) {
  if (!SAKIN) { const g = Math.max(0, evGT(t)); kartlar[vitrin].c.ciz(g); cizimler[vitrin].ciz(g); }
  const gordu = t - kisiT < 700, d = kalp.dolma, yz = $('hata').textContent ? '' : !takipci ? 'Hazırlanıyor' : !akis ? 'Kameraya izin ver' : !gordu ? 'Kameranın karşısına geç' : d > 0.05 ? 'Böyle kal' : t - kisiUst < 500 ? 'Ellerini başının üstünde birleştir' : 'Başlamak için ellerini böyle birleştir';
  if ($('yonYazi').textContent !== yz) $('yonYazi').textContent = yz;
  const ky = akis && gordu && !kadrajA ? 'Ayakların görünmüyor, biraz geri git.' : ''; if ($('kadraj').textContent !== ky) $('kadraj').textContent = ky;
  if (d > 0) { yonCizim.ciz(1.6, 0.2 + 0.8 * d); yonBas = t; } else if (!SAKIN) yonCizim.ciz(((t - yonBas) / 1000) % (yonCizim.sure + 0.4));
}
function vitrinSec(i, t, elle) {
  if (vitrin !== i) cizimler[vitrin].ciz(cizimler[vitrin].h.poz);
  if (elle) vitrinElle = t; vitrin = i; vitrinT = t; satirlar.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  kartlar.forEach(({ e }, k) => { const f = (k - i + VITRIN) % VITRIN; e.dataset.yer = f === 0 ? 'on' : f === 1 ? 'sonra' : f === 2 ? 'uzak' : f === VITRIN - 1 ? 'gitti' : ''; }); kartlar[i].c.ciz(0);
  $('ad').textContent = ANLAT[i][0]; $('ne').textContent = ANLAT[i][1]; if (!SAKIN) for (const x of ['ad', 'ne']) $(x).animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: x === 'ne' ? 90 : 0, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
}
satirlar.forEach((b, i) => { b.onclick = b.onfocus = () => vitrinSec(i, performance.now(), true); b.onpointerenter = () => vitrin !== i && vitrinSec(i, performance.now(), true); });
// çıkış: her şey başa döner, kamera kapanır, ana ekran gelir
function cik(t) {
  onaySesi('cik'); document.body.classList.remove('oynuyor', 'fare'); ornek = false; // kamera açık kalır: başlatma hareketini bekler
 
  carpi.sifirla(); hareket.sifirla(); nesneler.sifirla(); tutus.tutuyor = false; tutus.mod = null; tutus.dolma = tutus.bas = tutus.yakinlik = 0; tutus.ses = 0.5; favori.clear(); durdu = elleDurdu = false; oynHiz = 1; yokluk = 0; bedenT = -1e9; kisiUst = -1e9; evSen = false; kalp.sifirla();
  vitrinSec(0, t, false); setTimeout(() => { if (document.body.classList.contains('oynuyor')) return; muzik.pause(); muzik.src = SES_YOLU(0); }, 500);
}
vitrinSec(0, performance.now(), false);
function girisiKapat() { evSen = false; bedenT = -1e9; if (aktif !== 0) { aktif = 0; uK = kureler[0].u; } vCan = 1; carpi.sifirla(); document.body.classList.add('oynuyor'); basT = performance.now(); }
$('ornek').onclick = () => { ornek = true; ornekT0 = performance.now(); sesKur(); girisiKapat(); };
$('kameralar').onchange = async (e) => { try { ornek = false; await kameraAc(e.target.value); kayit.yaz(e.target.value); } catch (x) { hata = 'kamera: ' + x.message; $('tani').classList.add('acik'); } };
const tam = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); // çerçeve kalır; onu elle çizilen çerçeve açar
$('tamEkran').onclick = tam;
addEventListener('keydown', (e) => { if (e.target.tagName === 'SELECT') return; if (e.key === 'f') tam(); if (e.key === 'j') document.body.classList.toggle('serit'); if (e.key === 'Enter' && e.target === document.body && !document.body.classList.contains('oynuyor') && takipci) basla(); if (e.key === 'q' && document.body.classList.contains('oynuyor')) cik(performance.now()); if (e.key === 'n') { nesneAcik = !nesneAcik; nesneler.sifirla(); } if (e.key === 'r') { cevir = { 0: 90, 90: 270, 270: 0 }[cevir] ?? 0; bedenT = -1e9; nesneler.sifirla(); try { localStorage.setItem('kure.cevir', cevir); } catch {} } if (e.key === 'l') uO.uTek.value = 1 - uO.uTek.value; if (e.key === 'k') { acikHedef = 1 - acikHedef; document.body.classList.toggle('acik', acikHedef > 0.5); } if (e.key === 'd') $('tani').classList.toggle('acik'); });
let fareZ = 0; addEventListener('pointermove', () => { document.body.classList.add('fare'); clearTimeout(fareZ); fareZ = setTimeout(() => document.body.classList.remove('fare'), 2200); });
addEventListener('error', (e) => { hata = String(e.message).slice(0, 140); }); addEventListener('unhandledrejection', (e) => { hata = String(e.reason && e.reason.message || e.reason).slice(0, 140); });
for (const o of ['pointerdown', 'keydown']) addEventListener(o, () => { document.body.classList.add('etkin'); if (sb && sb.state === 'suspended') sb.resume(); if (sb && document.body.classList.contains('oynuyor') && !durdu && muzik.paused) muzik.play().catch(() => {}); });
navigator.mediaDevices?.addEventListener?.('devicechange', async () => { // Fujifilm sonradan takılırsa ona geçilir
  if (!akis || kayit.al()) return; const l = await kameralariListele(), f = l.find((d) => /fuji|x-s20/i.test(d.label)); if (f && f.deviceId !== simdikiKamera()) kameraAc(f.deviceId).catch(() => {});
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && sb) sb.resume(); });

// ---------------------------------------------------------------- kamerasız örnek beden (deneme ve sunum yedeği)
let ornekYakin = 1; let ornek = false, ornekT0 = 0, ornekSon = 0; const oc = document.createElement('canvas'); oc.width = 480; oc.height = 270; const ox = oc.getContext('2d', { willReadFrequently: true });
// anahtar kareler: [saniye, sol el, sağ el]; el = [dışa, yukarı] (× S, küre merkezine göre)
const A0 = [.85, -1.05], T0 = [.72, 0];
const KARE = [[0, A0, A0], [1.5, A0, A0], [2.5, T0, T0], [3.6, T0, T0], [4.8, [.36, 0], [.36, 0]], [5.6, [.36, 0], [.36, 0]], [7, [1.3, 0], [1.3, 0]], [8.2, [1.3, 0], [1.3, 0]], [8.9, A0, A0],   // tut, sıkıştır, çek, bırak
  [10.5, A0, A0], [11.3, A0, [.9, 1.25]], [11.8, A0, [.05, 1.5]], [12.3, A0, [.05, 1.5]], [12.56, A0, [.05, -1.05]], [13.2, A0, A0],                                                          // kes: ×2
  [16.4, A0, A0], [17.2, [.95, 0], [.95, 0]], [18.1, [.95, 0], [.95, 0]], [19.1, [.42, 0], [.42, 0]], [19.6, [.5, 0], [.5, 0]], [20.2, A0, A0],                                                // birleştir
  [21.4, A0, A0], [22.2, A0, [.9, 1.2]], [22.7, A0, [.05, 1.15]], [24.4, A0, [.05, -.3]], [24.9, A0, [1.1, -.25]], [25.4, A0, A0],                                                            // bastır: ×0,5
  [28, A0, A0], [28.8, A0, [.9, 1.25]], [29.2, A0, [.05, 1.5]], [29.6, A0, [.05, 1.5]], [29.86, A0, [.05, -1.05]], [30.4, A0, A0],                                                            // kes: normale dön
  [31.6, A0, A0], [32.4, T0, T0], [33.2, T0, T0], [34.2, [.7, 1.45], [.7, 1.45]], [35.8, [.7, 1.45], [.7, 1.45]], [36.7, T0, T0], [37.3, A0, A0],                                               // kaldır: favori
  [45, A0, A0], [45.8, T0, T0], [46.5, T0, T0], [47.6, [.13, 0], [.13, 0]], [48.4, [.13, 0], [.13, 0]], [49.1, A0, A0],                                                                        // ez: dur
  [51.5, A0, A0], [52.3, [.42, 0], [.42, 0]], [53, [.42, 0], [.42, 0]], [54, [1, 0], [1, 0]], [54.6, [1, 0], [1, 0]], [55.3, A0, A0],                                                          // aç: başla
  [57, A0, A0], [57.8, T0, T0], [58.3, T0, T0], [59.2, [.8, 1.45], [.8, 1.45]], [60.4, [.8, 1.45], [.8, 1.45]], [61.2, T0, T0], [61.8, A0, A0], [63, A0, A0], [64, [-.42, .30], [-.42, .30]], [66.5, [-.42, .30], [-.42, .30]], [67.2, A0, A0], [69, A0, A0]];                                                // indir: favoriden çıkar
function ornekPoz(s) { // s: saniye
  const d = s % 69, g = (a, b) => yumusat(a, b, d), W = 0.1, B = 0.2, o = 0.5 + Math.sin(s * 0.9) * 0.008 - (g(38.8, 39.6) - g(42, 42.8)) * 0.16;
  let k = 0; while (k < KARE.length - 2 && KARE[k + 1][0] <= d) k++; const u = yumusat(KARE[k][0], KARE[k + 1][0], d), P = Array.from({ length: 33 }, () => ({ x: o, y: 0.2, visibility: 1 }));
  const ko = (i, x, y) => { P[i].x = o + x * 270 / 480; P[i].y = y; };
  ko(0, 0, 0.17); for (let i = 1; i < 11; i++) ko(i, (i % 2 ? 1 : -1) * 0.035, 0.165);
  const dk = g(43, 43.5) - g(44, 44.5);
  for (const [sg, a] of [[1, 0], [-1, 1]]) {
    ko(11 + a, sg * W, 0.285); ko(23 + a, sg * W * 0.62, 0.54); ko(25 + a, sg * W * 0.72, 0.72); ko(27 + a, sg * W * 0.8, 0.9); ko(29 + a, sg * W * 0.8, 0.92); ko(31 + a, sg * W * 1.15, 0.935); if (a && dk > 0) { const z = 0.19 * dk; ko(25 + a, sg * W * (0.72 + 0.5 * dk), 0.72 - z); ko(27 + a, sg * W * (0.8 + 0.3 * dk), 0.9 - z); ko(29 + a, sg * W * (0.8 + 0.3 * dk), 0.92 - z); ko(31 + a, sg * W * (1.15 + 0.3 * dk), 0.935 - z); }
    const p = KARE[k][1 + a], q = KARE[k + 1][1 + a], ex = sg * (p[0] + (q[0] - p[0]) * u) * B, ey = 0.395 - (p[1] + (q[1] - p[1]) * u) * B; // avuç
    let vx = ex - sg * W, vy = ey - 0.285, L = Math.hypot(vx, vy) + 1e-6; const l1 = 0.155, l2 = 0.165, m = Math.min(L, l1 + l2 - 0.002), c = (l1 * l1 - l2 * l2 + m * m) / (2 * m), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); vx /= L; vy /= L;
    const nx = -vy * sg, ny = vx * sg, yon = nx * sg + ny * 0.6 > 0 ? 1 : -1, dx = sg * W + vx * c + nx * h * yon, dy = 0.285 + vy * c + ny * h * yon; ko(13 + a, dx, dy);
    const ux = (ex - dx) / l2, uy = (ey - dy) / l2, wx = ex - ux * 0.025, wy = ey - uy * 0.025; ko(15 + a, wx, wy); ko(17 + a, ex + ux * 0.0125 + sg * 0.006, ey + uy * 0.0125); ko(19 + a, ex + ux * 0.0125 - sg * 0.006, ey + uy * 0.0125); ko(21 + a, ex - sg * 0.02, ey);
  }
  return P;
}
function ornekMaske(P) {
  const w = oc.width, h = oc.height, x = ox; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const c = (k, ...n) => { x.lineWidth = k * h * ornekYakin; x.beginPath(); n.forEach((i, j) => x[j ? 'lineTo' : 'moveTo'](P[i].x * w, P[i].y * h)); x.stroke(); };
  x.beginPath(); x.ellipse(P[0].x * w, P[0].y * h, 0.05 * h * ornekYakin, 0.067 * h * ornekYakin, 0, 0, 7); x.fill(); x.lineWidth = 0.05 * h; x.beginPath(); x.moveTo(P[0].x * w, P[0].y * h); x.lineTo((P[11].x + P[12].x) / 2 * w, (P[11].y + P[12].y) / 2 * h); x.stroke();
  x.lineWidth = 0.075 * h * ornekYakin; x.beginPath(); [11, 12, 24, 23].forEach((i, j) => x[j ? 'lineTo' : 'moveTo'](P[i].x * w, P[i].y * h)); x.closePath(); x.fill(); x.stroke();
  c(0.066, 11, 13); c(0.066, 12, 14); c(0.05, 13, 15); c(0.05, 14, 16); c(0.045, 15, 19); c(0.045, 16, 20); c(0.092, 23, 25); c(0.092, 24, 26); c(0.068, 25, 27); c(0.068, 26, 28); c(0.05, 27, 31); c(0.05, 28, 32);
  const im = x.getImageData(0, 0, w, h).data, m = new Float32Array(w * h); for (let i = 0; i < m.length; i++) m[i] = im[i * 4] / 255; return m;
}

// ---------------------------------------------------------------- döngü
let onceki = performance.now(), fps = 0;
// ana ekranda kamera, anlatılan harekete göre karakterin ilgili yerine yaklaşır: [yakınlık, bakış x, bakış y, yana kayma]
const BAKIS = { ses: [1.5, 0, 0.10, -0.5], ez: [1.75, 0, 0.12, 0.35], kaldir: [0.92, 0, 0.08, 0.3], kes: [1.45, 0, 0.12, -0.6], bastir: [1.7, 0, 0.12, 0.55], adim: [1.18, 0, -0.16, 0], carpi: [1.8, 0, 0.18, -0.25], cerceve: [1.25, 0, 0.02, 0.4], kalp: [1, 0, -0.11, 0] };
const bk = [1, 0, -0.11, 0], bkV = [0, 0, 0, 0]; let bkSon = '';
function kameraEv(dt) {
  const h = document.body.classList.contains('oynuyor') || evSen ? BAKIS.kalp : BAKIS[AD[vitrin]], q = Math.min(dt, 0.033);
  for (let i = 0; i < 4; i++) { bkV[i] += ((h[i] - bk[i]) * 9 - bkV[i] * 6) * q; bk[i] += bkV[i] * q; if (Math.abs(h[i] - bk[i]) < 1e-4 && Math.abs(bkV[i]) < 1e-3) { bk[i] = h[i]; bkV[i] = 0; } }
  const a = bk.map((v) => v.toFixed(4)).join() + innerWidth + 'x' + innerHeight; if (a === bkSon) return; bkSon = a;
  camera.zoom = bk[0]; camera.position.set(bk[3], 0.32, D); camera.lookAt(bk[1], bk[2], 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); uO.uIP.value.copy(camera.projectionMatrixInverse); uO.uCW.value.copy(camera.matrixWorld);
}
// ana ekranın karakteri: olduğu yerde yürür, sırası gelen hareketi yapar
const kisa = (x) => x * 0.0077;
function evPoz(s, ad, gt, g) {
  const f = s * 5.6, P = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.2, visibility: 1 })), W = 0.1, d = durum(ad, gt), ox = kisa(d.dx) * g + Math.sin(f) * 0.007, by = -Math.abs(Math.cos(f)) * 0.010 + 0.005;
  const ko = (i, x, y) => { P[i].x = 0.5 + x * 270 / 480; P[i].y = y; };
  ko(0, ox * 0.9, 0.17 + by); for (let i = 1; i < 11; i++) ko(i, ox * 0.9 + (i % 2 ? 1 : -1) * 0.035, 0.165 + by);
  for (const [sg, a] of [[1, 0], [-1, 1]]) {
    const fz = f + a * Math.PI, kalk = Math.max(0, Math.sin(fz)), ileri = Math.cos(fz), om = 0.285 + by, ox2 = ox + sg * W;
    ko(11 + a, ox2 + sg * 0.002 * ileri, om); ko(23 + a, ox + sg * W * 0.60, 0.54 + by);
    const ay = 0.905 - 0.085 * kalk + 0.014 * ileri, ax = ox * 0.6 + sg * W * (0.52 + 0.25 * d.ac * g); ko(25 + a, ox * 0.8 + sg * W * (0.60 + 0.10 * kalk), 0.722 - 0.050 * kalk + by); ko(27 + a, ax, ay); ko(29 + a, ax, ay + 0.014); ko(31 + a, ax + sg * W * 0.22, ay + 0.030 + 0.008 * kalk);
    // kol: yürürken sallanır, hareket gelince ona geçer (karakter aynalıdır: ekranın solu r)
    const c = a ? d.l : d.r, hx = ox + kisa(c[2] - 50), hy = om + kisa(c[3] - 42), yx = ox2 + sg * (0.030 - 0.022 * Math.max(0, -ileri)), yy = om + 0.262 - 0.030 * Math.max(0, -ileri), ex = yx + (hx - yx) * g, ey = yy + (hy - yy) * g;
    let vx = ex - ox2, vy = ey - om, L = Math.hypot(vx, vy) + 1e-6; const l1 = 0.150, l2 = 0.155, m = Math.min(L, l1 + l2 - 0.002), cc = (l1 * l1 - l2 * l2 + m * m) / (2 * m), h = Math.sqrt(Math.max(0, l1 * l1 - cc * cc)); vx /= L; vy /= L; const nx = -vy * sg, ny = vx * sg, yon = nx * sg + ny * 0.6 > 0 ? 1 : -1, dx = ox2 + vx * cc + nx * h * yon, dy = om + vy * cc + ny * h * yon, ux = (ex - dx) / l2, uy = (ey - dy) / l2;
    ko(13 + a, dx, dy); ko(15 + a, ex - ux * 0.022, ey - uy * 0.022); ko(17 + a, ex + ux * 0.012, ey + uy * 0.012); ko(19 + a, ex + ux * 0.020, ey + uy * 0.020); ko(21 + a, ex, ey);
  }
  return P;
}
let evT = -1e9;
function karakter(t) {
  if (evSen || t - evT < 32) return; evT = t; en = 480 / 270; const P = evPoz(t / 1000, AD[vitrin], evGT(t), evAg(t)); isle(P, ornekMaske(P), 480, 270, t);
}
// D: kameranın gördüğü kare, üstünde bulunan noktalarla
const gorK = $('onizleme'), gorX = gorK.getContext('2d'); let onT = 0;
function onizle(t) {
  if (!$('tani').classList.contains('acik') || !akis || t - onT < 90) return; onT = t; const e = kareEn(), h = 260, w = Math.round(h * e); if (gorK.width !== w) { gorK.width = w; gorK.height = h; }
  kareAl(w, h).then((b) => { gorX.save(); gorX.translate(w, 0); gorX.scale(-1, 1); gorX.drawImage(b, 0, 0); b.close(); if (hamLm) for (let i = 0; i < 33; i++) { if (i > 0 && i < 11) continue; const q = hamLm[i]; gorX.fillStyle = (q.visibility ?? 1) > 0.4 && q.y < 1 ? '#00d5ec' : '#ff5a36'; gorX.beginPath(); gorX.arc(q.x * w, Math.min(h - 4, q.y * h), 4, 0, 7); gorX.fill(); } gorX.restore(); }).catch(() => {});
}
function adim(t, dt) {
  onizle(t);
  kameraEv(dt); if (!ornek && !document.body.classList.contains('oynuyor')) karakter(t);
  if (ornek) { if (t - ornekSon > 32) { ornekSon = t; en = 480 / 270; const P = ornekPoz((t - ornekT0) / 1000); if (ornekYakin !== 1) for (const q of P) { q.x = 0.5 + (q.x - 0.5) * ornekYakin; q.y = 0.17 + (q.y - 0.17) * ornekYakin + 0.05 * (ornekYakin - 1); } isle(P, ornekMaske(P), 480, 270, t); } }
  else { try { tespit(t); } catch (e) { hata = 'takip: ' + e.message; } }
  parcacikGuncelle(t, dt); lifGuncelle(t, dt); kureGuncelle(t, dt); dalgaKonumu(t, dt); sesGuncelle(document.body.classList.contains('oynuyor') ? sesG : 0, dt, t); renderer.render(scene, camera);
}
function dongu() {
  const t = performance.now(), dt = Math.min(0.05, (t - onceki) / 1000); fps += (1000 / Math.max(1, t - onceki) - fps) * 0.05; onceki = t; adim(t, dt);
  if (t - kareT0 > 1000) {
    yavasT = fps < 40 && !document.hidden ? yavasT + 1 : 0; if (yavasT > 4 && kalite > 1) { kalite = Math.max(1, renderer.getPixelRatio() - 0.25); yavasT = 0; boyutla(); } // zorlanırsa çözünürlüğü kıs
    hz = kare * 1000 / (t - kareT0);
    if ($('tani').classList.contains('acik')) $('tani').textContent = `çizim    ${fps.toFixed(0)} kare/sn\ntakip    ${hz.toFixed(0)} kare/sn (${delege || 'yükleniyor'})\nkamera   ${akis ? akis.getVideoTracks()[0].label + ' ' + video.videoWidth + '×' + video.videoHeight + (cevir ? ' çevrik ' + cevir + '°' : '') : ornek ? 'örnek beden' : 'kapalı'}\nbeden    ${bedenVar ? 'var' : 'yok'}  (${elKare}/${kare})\nküre     ${tutus.tutuyor ? 'tutuluyor' : 'boşta'}\nses      %${Math.round(tutus.ses * 100)}\nmüzik    ${durdu ? 'durdu' : 'çalıyor'}\nşarkı    ${aktif + 1}${favori.has(aktif) ? ' (favori)' : ''}\nhız      ×${oynHiz}  elde: ${tutus.mod || '-'}  dolma ${tutus.dolma.toFixed(2)}\nnesne    ${nHazir ? nesneler.liste.map((n) => n.ad + (n.bag ? '*' : '')).join(', ') || '-' : 'yükleniyor'} (${Math.round(nMs)} ms)\nbaşlatma ${kalp.cik ? '[eller kadraj dışı] ' : ''}${kalp.olcu ? 'el yüksekliği ' + kalp.olcu[0].toFixed(2) + ' (0.30+)  eller arası ' + kalp.olcu[1].toFixed(2) + ' (1.25-)  dirsekler ' + kalp.olcu[2].toFixed(2) + ' (0.70+)' : '-'}\nayak     ${kadrajA ? 'kadrajda' : 'KADRAJDA DEĞİL, tamamlanıyor'}`;
    kareT0 = t; kare = elKare = 0;
  }
}
const sorgu = new URLSearchParams(location.search);
renderer.setAnimationLoop(dongu);
// sayfa açılınca kamera kendiliğinden hazırlanır; başlatan şey harekettir (yedek: Enter)
takipciYukle().then(() => { if (!sorgu.has('deneme') && !sorgu.has('ornek')) return kameraHazirla().catch(kameraHatasi); }).catch((e) => { console.error(e); $('hata').textContent = 'Vücut takibi yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yenile.'; hata = e.message; });
if (new URLSearchParams(location.search).has('ornek')) { ornek = true; ornekT0 = performance.now(); girisiKapat(); }

window.__kure = { get kadraj() { return kadrajA; }, get ayakVar() { return ayakVar; }, cerceve, genislet, basla, kisiBak, vitrinSec, evPoz, kalp, ornekPoz, ornekMaske, nesneler, carpi, cik, get sonLm() { return sonLm; },  get hiz() { return oynHiz; }, gec, olayDene: hareketOlay, get can2() { return can; }, set tek(v) { uO.uTek.value = v; }, get yer() { return { YK, YO, ayakVar }; }, set yakin(v) { ornekYakin = v; }, get olcum() { return { genlik, vurus, orta: ortaSes, tempo, faz: akisFaz, bas }; }, set ritim(f) { denemeRitim = f; }, set acik(v) { acikHedef = v; uO.uAcik.value = v; }, get durdu() { return durdu; }, get can() { return can; }, tutus, hareket, favori, get aktif() { return aktif; }, get hareketlilik() { return hareketlilik; }, isle, adim, renderer, get kutup() { return kutup; }, get S() { return S; }, get hata() { return hata; }, get bedenVar() { return bedenVar; }, set ornekT0(v) { ornekT0 = v; }, basla, muzik, get hz() { return hz; }, get delege() { return delege; } };
