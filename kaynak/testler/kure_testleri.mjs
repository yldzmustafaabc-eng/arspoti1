// Küre etkileşimi ve adım testleri: node kure_testleri.mjs
import { Etkilesim } from '../../beden/etkilesim.js';
import { Hareket, Carpi, Kalp, Cerceve } from '../../beden/hareket.js';
import { Nesneler } from '../../beden/nesneler.js';
const S = 0.36, ASAGI = [0.85, -1.05], TUT = [0.7, 0];
let hepsi = true;
// her adım: [ms, solHedef, sagHedef]; hedef [dışa, yukarı] (× S, küre merkezine göre)
function kos(ad, adimlar, bekle, fps, bas = {}) {
  const m = new Etkilesim(0.5), d = { durdu: false, hiz: 1, fav: false, ...bas }, dt = 1000 / fps, o = []; let t = 0, L = [...ASAGI], Q = [...ASAGI];
  const r = () => (Math.random() - .5) * .012;
  for (const [ms, l, q, g = 1] of adimlar) { const n = Math.max(1, Math.round(ms / dt)), l0 = L, q0 = Q;
    for (let k = 1; k <= n; k++) { const u = k / n, y = u * u * (3 - 2 * u), ar = (a, b) => [a[0] + (b[0] - a[0]) * y, a[1] + (b[1] - a[1]) * y]; L = ar(l0, l); Q = ar(q0, q); t += dt;
      m.guncelle({ sol: { x: -L[0] * S + r(), y: L[1] * S + r(), g }, sag: { x: Q[0] * S + r(), y: Q[1] * S + r(), g } }, { x: 0, y: 0 }, S, t, d);
      const e = m.olay; if (e && e !== 'tuttu' && e !== 'birakti') { o.push(e); if (e === 'dur') d.durdu = true; if (e === 'basla') d.durdu = false; if (e === 'favori') d.fav = true; if (e === 'birak') d.fav = false; if (e === 'birles') d.hiz = 1; if (e === 'kes') d.hiz = 2; if (e === 'bastir') d.hiz = .5; } } }
  const ok = bekle(o.join(), m, d); hepsi &&= ok; if (!ok) console.log('FAIL', `[${fps}]`, ad, o.join() || '-', 'ses', m.ses.toFixed(2), 'mod', m.mod, m.tutuyor); return ok;
}
const es = (s) => (o) => o === s, tut = [[700, TUT, TUT], [500, TUT, TUT]], birak = [[450, ASAGI, ASAGI], [700, ASAGI, ASAGI]], b2 = (x, y) => [[x, y], [x, y]];
const iki = (ms, x, y) => [ms, [x, y], [x, y]];
for (const fps of [12, 20, 30]) for (let tekrar = 0; tekrar < 6; tekrar++) {
  const k = (a, b, c, d) => kos(a, b, c, fps, d);
  k('duruş', [[3000, ASAGI, ASAGI]], es(''));
  k('tut ve bırak', [...tut, ...birak], (o, m) => o === '' && Math.abs(m.ses - .5) < .04 && !m.tutuyor);
  k('sıkıştır, bırak: ses kalır', [...tut, iki(700, .42, 0), iki(500, .42, 0), ...birak], (o, m) => o === '' && m.ses > .1 && m.ses < .36);
  k('çek, bırak', [...tut, iki(800, 1.25, 0), iki(400, 1.25, 0), ...birak], (o, m) => o === '' && m.ses > .75);
  k('ez: dur', [...tut, iki(900, .15, 0), iki(700, .15, 0), ...birak], (o, m) => o === 'dur' && m.ses >= .4);
  k('kısa ezme durdurmaz', [...tut, iki(700, .2, 0), iki(80, .2, 0), iki(400, .6, 0), ...birak], es(''));
  k('dur, sonra aç: başla', [...tut, iki(900, .15, 0), iki(700, .15, 0), ...birak, [700, [.4, 0], [.4, 0]], [500, [.4, 0], [.4, 0]], iki(800, .95, 0), ...birak], es('dur,basla'));
  k('kaldır: favori, ses değişmez', [...tut, iki(900, .7, 1.5), iki(700, .7, 1.5), iki(700, .7, .1), ...birak], (o, m) => o === 'favori' && Math.abs(m.ses - .5) < .04);
  k('kaldırıp yarıda vazgeç', [...tut, iki(500, .7, .8), iki(500, .7, 0), ...birak], es(''));
  k('favoriyken kaldır: çıkarır', [...tut, iki(900, .7, 1.5), iki(700, .7, 1.5), ...birak], es('birak'), { fav: true });
  k('kaldır, indir, bırakmadan yine kaldır', [...tut, iki(700, .7, 1.5), iki(600, .7, 1.5), iki(600, .7, .1), iki(300, .7, .1), iki(700, .7, 1.5), iki(600, .7, 1.5), iki(600, .7, .1), ...birak], (o, m) => o === 'favori,birak' && Math.abs(m.ses - .5) < .06);
  k('kaldır, bırak, yine tutup kaldır', [...tut, iki(700, .7, 1.5), iki(600, .7, 1.5), iki(600, .7, .1), ...birak, ...tut, iki(700, .7, 1.5), iki(600, .7, 1.5), iki(600, .7, .1), ...birak], es('favori,birak'));
  k('yukarıda uzun beklemek bir kez sayılır', [...tut, iki(700, .7, 1.5), iki(4000, .75, 1.4), ...birak], es('favori'));
  k('kaldırırken eller kapanır', [...tut, iki(500, .4, .3), iki(500, .25, 1.4), iki(700, .25, 1.4), ...birak], (o, m) => o === 'favori' && Math.abs(m.ses - .5) < .04);
  k('kaldırırken eller açılır', [...tut, iki(500, 1.05, .3), iki(500, 1.2, 1.4), iki(700, 1.2, 1.4), ...birak], (o, m) => o === 'favori' && Math.abs(m.ses - .5) < .04);
  k('durmadan alıp kaldır', [iki(500, .7, 0), iki(500, .7, 1.5), iki(700, .7, 1.5), iki(600, 1.7, 0), ...birak], es('favori'));
  k('kaldırınca eller kadrajdan çıkar', [...tut, iki(500, .7, .8), [700, [.7, 1.5], [.7, 1.5], .1], ...birak], es('favori'));
  k('favoriyken normal bırakma çıkarmaz', [...tut, ...birak], es(''), { fav: true });
  k('kes: sağ el', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.4]], [200, ASAGI, [.05, 1.4]], [260, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: sol el', [[600, [.9, 1.2], ASAGI], [400, [0, 1.4], ASAGI], [200, [0, 1.4], ASAGI], [260, [0, -1], ASAGI], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: el bir an kaybolur', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.4]], [200, ASAGI, [.05, 1.4]], [150, ASAGI, [.05, .3], .1], [150, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: yay çizerek', [[600, ASAGI, [.75, 1.0]], [300, ASAGI, [.75, 1.0]], [170, ASAGI, [.3, 0]], [170, ASAGI, [-.3, -.9]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: öbür el kucakta', [[600, [.3, -.75], [.9, 1.2]], [400, [.3, -.75], [.05, 1.4]], [260, [.3, -.75], [.05, -1]], [500, ASAGI, ASAGI]], es('kes'));
  k('art arda üç kesme', [1, 2, 3].flatMap(() => [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.4]], [260, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]]), es('kes,kes,kes'));
  k('bastır', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.1]], [1100, ASAGI, [.05, -.1]], [300, ASAGI, [.05, -.12]], [400, ASAGI, [1, -.2]], [400, ASAGI, ASAGI]], es('bastir'));
  k('bastırıp devam etmek kesmez', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.1]], [900, ASAGI, [.05, .1]], [600, ASAGI, [.05, 0]], [700, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]], es('bastir'));
  k('kes: yavaşça', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.1]], [1300, ASAGI, [.05, -1.1]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: omuzdan', [[600, ASAGI, [.35, .75]], [300, ASAGI, [.35, .75]], [350, ASAGI, [-.1, -.95]], [600, ASAGI, ASAGI]], es('kes'));
  k('kes: yandan', [[600, ASAGI, [1.3, .05]], [300, ASAGI, [1.3, .05]], [350, ASAGI, [-1.0, 0]], [500, ASAGI, [-1.0, 0]], [150, ASAGI, [-.9, -1.1]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: çapraz', [[600, ASAGI, [1.0, .9]], [300, ASAGI, [1.0, .9]], [320, ASAGI, [-.8, -.8]], [500, ASAGI, ASAGI]], es('kes'));
  k('kürenin kenarından geçmek kesmez', [[600, ASAGI, [.95, 1.1]], [300, ASAGI, [.95, 1.1]], [350, ASAGI, [.95, -1.0]], [500, ASAGI, ASAGI]], es(''));
  k('eli küreye uzatıp çekmek bir şey yapmaz', [[600, ASAGI, [1.1, 0]], [400, ASAGI, [.2, 0]], [500, ASAGI, [.2, 0]], [400, ASAGI, [1.1, 0]], [400, ASAGI, ASAGI]], es(''));
  k('yandan kol indirmek bir şey yapmaz', [[600, ASAGI, [1.1, 1.3]], [400, ASAGI, [1.1, 1.3]], [400, ASAGI, ASAGI], [500, ASAGI, ASAGI]], es(''));
  k('elini aşağıdan yukarı kaldırmak kesmez', [[500, ASAGI, [.1, -1.1]], [300, ASAGI, [.1, 1.3]], [400, ASAGI, [1.2, 1.2]], [500, ASAGI, ASAGI]], es(''));
  k('iki kolu birden indirmek kesmez', [[400, [1.8, 0], [1.8, 0]], [400, [.3, 1.6], [.3, 1.6]], [500, [.3, 1.6], [.3, 1.6]], [350, ASAGI, ASAGI], [500, ASAGI, ASAGI]], es(''));
  k('bölünmüşken birleştir', [...tut, iki(700, .42, 0), iki(300, .42, 0), ...birak], (o, m) => o === 'birles' && Math.abs(m.ses - .5) < .04, { hiz: 2 });
  k('bölünmüşken ses açılır', [...tut, iki(800, 1.25, 0), ...birak], (o, m) => o === '' && m.ses > .7, { hiz: 2 });
  k('bırakmadan ikinci komut yok', [...tut, iki(900, .7, 1.5), iki(700, .7, 1.5), iki(300, 1.3, 1.5), iki(300, .15, 1.5), iki(700, .15, 1.5), ...birak], es('favori'));
}
function adim(ad, a, bekle, fps, mesgul = false) { const m = new Hareket(), dt = 1000 / fps, o = []; let t = 0; for (const [ms, x] of a) { const n = Math.round(ms / dt); for (let k = 1; k <= n; k++) { const X = Array.isArray(x) ? x[0] + (x[1] - x[0]) * k / n : x; m.guncelle(X * S + (Math.random() - .5) * .006, S, t += dt, mesgul); if (m.olay) o.push(m.olay); } } const ok = o.join() === bekle; hepsi &&= ok; if (!ok) console.log('FAIL', fps, ad, o.join()); }
for (const fps of [12, 30]) { adim('dur', [[3000, 0]], '', fps); adim('sağa', [[1500, 0], [600, [0, 1.6]], [1000, 1.6]], 'sonraki', fps); adim('git gel', [[1500, 0], [600, [0, 1.6]], [1200, 1.6], [600, [1.6, 0]], [800, 0]], 'sonraki,onceki', fps); adim('uzun', [[1500, 0], [1500, [0, 4]], [900, 4]], 'sonraki', fps); adim('küre eldeyken', [[1500, 0], [600, [0, 1.6]], [900, 1.6]], '', fps, true); }
// çıkış: çarpı. poz: [solDirsek, solEl, sagDirsek, sagEl] (× S, omuz ortasına göre)
const POZ = { asagi: [[-.6, -.8], [-.65, -1.5], [.6, -.8], [.65, -1.5]], carpi: [[-.6, -.75], [.35, .05], [.6, -.75], [-.35, .05]], kavus: [[-.65, -.75], [.35, -.72], [.65, -.75], [-.35, -.62]], ez: [[-.9, -.4], [-.1, -.55], [.9, -.4], [.1, -.55]], kasik: [[-.6, -.75], [-.3, .05], [.6, -.75], [.3, .05]] };
function cikis(ad, a, bekle, fps) { const m = new Carpi(), dt = 1000 / fps, gor = new Float32Array(33).fill(1); let t = 0, n = 0; for (const [ms, poz, g = 1] of a) for (let k = 0; k < ms / dt; k++) { const P = new Float32Array(66), y = (i, q) => { P[i * 2] = q[0] * S + (Math.random() - .5) * .012; P[i * 2 + 1] = q[1] * S + (Math.random() - .5) * .012; }, q = POZ[poz]; y(11, [-.5, 0]); y(12, [.5, 0]); y(13, q[0]); y(15, q[1]); y(14, q[2]); y(16, q[3]); gor[15] = gor[16] = g; m.guncelle(P, S, gor, t += dt); if (m.olay) n++; } const ok = n === bekle; hepsi &&= ok; if (!ok) console.log('FAIL', fps, ad, n); }
for (const fps of [12, 30, 60]) { cikis('çarpı tut', [[800, 'asagi'], [1700, 'carpi'], [500, 'asagi']], 1, fps); cikis('uzun tutmak bir kez', [[800, 'asagi'], [5000, 'carpi'], [500, 'asagi']], 1, fps); cikis('kısa çarpı', [[800, 'asagi'], [800, 'carpi'], [900, 'asagi']], 0, fps); cikis('kavuşturma', [[800, 'asagi'], [4000, 'kavus']], 0, fps); cikis('küreyi ezme', [[800, 'asagi'], [4000, 'ez']], 0, fps); cikis('eller önde', [[800, 'asagi'], [4000, 'kasik']], 0, fps); cikis('el bir an kaybolur', [[800, 'asagi'], [600, 'carpi'], [150, 'carpi', .1], [900, 'carpi']], 1, fps); }
{ const D = { asagi: POZ.asagi, kalp: [[-.75, .55], [-.2, 1.45], [.75, .55], [.2, 1.45]], yukari: [[-.5, .75], [-.55, 1.6], [.5, .75], [.55, 1.6]], sac: [[-.8, .3], [-.25, .85], [.8, .3], [.25, .85]], dua: [[-.35, -.7], [-.05, -.2], [.35, -.7], [.05, -.2]] };
  const bak = (ad, a, bekle, fps) => { const m = new Kalp(), dt = 1000 / fps, gor = new Float32Array(33).fill(1); let t = 0, n = 0; for (const [ms, z] of a) for (let k = 0; k < ms / dt; k++) { const P = new Float32Array(66), y = (i, q) => { P[i * 2] = q[0] * S + (Math.random() - .5) * .012; P[i * 2 + 1] = q[1] * S + (Math.random() - .5) * .012; }, q = D[z]; y(0, [0, .62]); y(11, [-.5, 0]); y(12, [.5, 0]); y(13, q[0]); y(14, q[2]); for (const i of [15, 17, 19]) y(i, q[1]); for (const i of [16, 18, 20]) y(i, q[3]); m.guncelle(P, S, gor, t += dt); if (m.olay) n++; } const ok = n === bekle; hepsi &&= ok; if (!ok) console.log('FAIL kalp', fps, ad, n); };
  for (const fps of [12, 30, 60]) { bak('kalp', [[800, 'asagi'], [1600, 'kalp'], [500, 'asagi']], 1, fps); bak('uzun', [[800, 'asagi'], [5000, 'kalp']], 1, fps); bak('kısa', [[800, 'asagi'], [600, 'kalp'], [900, 'asagi']], 0, fps); for (const z of ['yukari', 'sac', 'dua']) bak(z, [[800, 'asagi'], [4000, z]], 0, fps); } }
{ // dikdörtgen: noktalar × S; [ms, sol el, sağ el] ara noktaları düz çizgiyle birleşir
  const D = [.65, -1.5], ciz = (ad, yol, bekle, fps, son) => { const m = new Cerceve(), dt = 1000 / fps, g = new Float32Array(33).fill(1); let t = 0, n = 0, L = [-D[0], D[1]], R = [...D]; for (const [ms, l, r] of yol) { const l0 = L, r0 = R, N = Math.max(1, Math.round(ms / dt)); for (let k = 1; k <= N; k++) { const u = k / N, w = u * u * (3 - 2 * u), z = (a, b) => [a[0] + (b[0] - a[0]) * w + (Math.random() - .5) * .06, a[1] + (b[1] - a[1]) * w + (Math.random() - .5) * .06], P = new Float32Array(66); L = z(l0, l); R = z(r0, r); for (const i of [15, 17, 19]) { P[i * 2] = L[0] * S; P[i * 2 + 1] = L[1] * S; } for (const i of [16, 18, 20]) { P[i * 2] = R[0] * S; P[i * 2 + 1] = R[1] * S; } m.guncelle(P, S, g, t += dt); if (m.olay) n++; } L = l; R = r; } const ok = n === bekle; hepsi &&= ok; if (!ok) console.log('FAIL çerçeve', fps, ad, n); }, a = [[-D[0], D[1]], D], c2 = (x, y) => [[-x, y], [x, y]];
  for (const fps of [12, 30, 60]) for (let q = 0; q < 3; q++) {
    ciz('iki el', [[600, ...a], [600, ...c2(.1, 1.1)], [150, ...c2(.1, 1.1)], [550, ...c2(1.4, 1.1)], [650, ...c2(1.4, -1.1)], [550, ...c2(.1, -1.1)], [700, ...a]], 1, fps);
    ciz('iki el, yavaş', [[600, ...a], [700, ...c2(.1, .9)], [1200, ...c2(1.2, .9)], [1300, ...c2(1.2, -.9)], [1200, ...c2(.1, -.9)], [700, ...a]], 1, fps);
    ciz('tek el', [[600, a[0], [-1, 1]], [700, a[0], [1.3, 1]], [600, a[0], [1.3, -.6]], [700, a[0], [-1, -.6]], [600, a[0], [-1, 1]], [600, ...a]], 1, fps);
    ciz('duruş', [[4000, ...a]], 0, fps); ciz('kolları yandan kaldır, indir', [[600, ...a], [500, ...c2(1.6, 0)], [500, ...c2(.2, 1.7)], [900, ...c2(.2, 1.7)], [500, ...c2(1.6, 0)], [500, ...a]], 0, fps);
    ciz('sesi aç kapa', [[500, ...c2(.7, -.55)], [600, ...c2(1.4, -.55)], [600, ...c2(.4, -.55)], [600, ...c2(1.4, -.55)], [600, ...a]], 0, fps); ciz('kes', [[600, a[0], [.9, .7]], [400, a[0], [.05, .8]], [260, a[0], [.05, -1.5]], [500, ...a]], 0, fps); ciz('kaldır', [[500, ...c2(.7, -.55)], [700, ...c2(.7, .9)], [500, ...c2(.7, .9)], [700, ...c2(.7, -.55)], [500, ...a]], 0, fps); ciz('el sallama', [[500, a[0], [1, 1]], ...[0, 1, 2, 3, 4].flatMap(() => [[250, a[0], [1.8, 1]], [250, a[0], [.8, 1]]])], 0, fps); } }
{ // çerçeve çizmek küreye komut vermez
  const c2 = (x, y) => [[-x, y], [x, y]], a = c2(.65, -1.5);
  for (const fps of [12, 30, 60]) for (const hiz of [.8, 1, 1.5]) for (let q = 0; q < 4; q++) { const m = new Etkilesim(.5), c = new Cerceve(), g = new Float32Array(33).fill(1), dt = 1000 / fps, o = []; let t = 0, n = 0, L = a[0], R = a[1];
    for (const [ms, l, r] of [[600, ...a], [600, ...c2(.12, 1.1)], [150, ...c2(.12, 1.1)], [550, ...c2(1.4, 1.1)], [650, ...c2(1.4, -1.0)], [550, ...c2(.12, -1.0)], [200, ...c2(.12, -1.0)], [600, ...a], [600, ...a]]) { const l0 = L, r0 = R, N = Math.max(1, Math.round(ms * hiz / dt)); for (let k = 1; k <= N; k++) { const u = k / N, w = u * u * (3 - 2 * u), z = (p, q) => [p[0] + (q[0] - p[0]) * w + (Math.random() - .5) * .05, p[1] + (q[1] - p[1]) * w + (Math.random() - .5) * .05], P = new Float32Array(66); L = z(l0, l); R = z(r0, r); for (const i of [15, 17, 19]) { P[i * 2] = L[0] * S; P[i * 2 + 1] = L[1] * S; } for (const i of [16, 18, 20]) { P[i * 2] = R[0] * S; P[i * 2 + 1] = R[1] * S; } t += dt; c.guncelle(P, S, g, t); if (c.olay) n++;
      m.guncelle(c.aday ? null : { sol: { x: L[0] * S, y: L[1] * S, g: 1 }, sag: { x: R[0] * S, y: R[1] * S, g: 1 } }, { x: 0, y: -.55 * S }, S, t, { durdu: false, hiz: 1, fav: false }); if (m.olay && m.olay !== 'tuttu' && m.olay !== 'birakti') o.push(m.olay); } L = l; R = r; }
    const ok = n === 1 && !o.length && Math.abs(m.ses - .5) < .05; hepsi &&= ok; if (!ok) console.log('FAIL çerçeve+küre', fps, hiz, n, o.join(), m.ses.toFixed(2)); } }
// nesneler
{ const lm = (o = {}) => { const L = Array.from({ length: 33 }, () => ({ x: .5, y: .2, visibility: 1 })), q = (i, x, y) => { L[i].x = x; L[i].y = y; }; q(11, .55, .3); q(12, .45, .3); for (const i of [15, 17, 19]) q(i, .6, .55); for (const i of [16, 18, 20]) q(i, .4, .55); q(23, .53, .55); q(24, .47, .55); q(25, .53, o.otur ? .6 : .74); q(26, .47, o.otur ? .6 : .74); q(27, .53, .93); q(28, .47, .93); return L; };
  const kut = (ad, k) => { const m = new Uint8Array(160 * 90); for (let j = k[1] * 90 | 0; j < k[3] * 90; j++) for (let i = k[0] * 160 | 0; i < k[2] * 160; i++) m[j * 160 + i] = 255; return { ad, k, m }; }, sina = (ad, k) => { hepsi &&= k; if (!k) console.log('FAIL nesne', ad); };
  const kos2 = (g, L, n = 4) => { const N = new Nesneler(); for (let i = 0; i < n; i++) N.isle(g(), 160, 90, L, 16 / 9, true, i * 500); return N; };
  sina('uzaktaki sandalye duvarda', (() => { const N = kos2(() => [kut('chair', [.75, .5, .9, .95])], lm()); return N.duran.length === 1 && !N.bagli.length; })());
  sina('eldeki şişe bedende', kos2(() => [kut('bottle', [.6, .45, .64, .6])], lm()).bagli.length === 1); sina('uzaktaki şişe duvarda', kos2(() => [kut('bottle', [.85, .45, .89, .6])], lm(), 6).duran.length === 1);
  sina('oturulan sandalye bedende', kos2(() => [kut('chair', [.4, .4, .6, .95])], lm({ otur: 1 })).bagli.length === 1); sina('arkasındaki sandalye bedende değil', !kos2(() => [kut('chair', [.4, .4, .6, .95])], lm()).bagli.length);
  sina('ele değen masa bedende değil', !kos2(() => [kut('dining table', [.55, .5, .9, .9])], lm()).bagli.length);
  const N = kos2(() => [kut('bottle', [.6, .45, .64, .6])], lm()); for (let i = 4; i < 9; i++) N.isle([kut('bottle', [.85, .7, .89, .85])], 160, 90, lm(), 16 / 9, true, i * 500); sina('bırakılınca ayrılır', !N.bagli.length); for (let i = 9; i < 24; i++) N.isle([], 160, 90, lm(), 16 / 9, true, i * 500); sina('kaldırılınca unutulur', !N.liste.length); }
console.log(hepsi ? 'TÜM TESTLER GEÇTİ' : 'BAZI TESTLER BAŞARISIZ'); process.exit(hepsi ? 0 : 1);
