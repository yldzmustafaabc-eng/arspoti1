// Küre etkileşimi ve adım testleri: node kure_testleri.mjs
import { Etkilesim } from '../../beden/etkilesim.js';
import { Hareket } from '../../beden/hareket.js';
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
  k('indir: favoriden çıkar', [...tut, iki(1300, .6, -1.25), iki(800, .6, -1.25), ...birak], es('birak'), { fav: true });
  k('favoriyken normal bırakma çıkarmaz', [...tut, ...birak], es(''), { fav: true });
  k('kes: sağ el', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.4]], [200, ASAGI, [.05, 1.4]], [260, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: sol el', [[600, [.9, 1.2], ASAGI], [400, [0, 1.4], ASAGI], [200, [0, 1.4], ASAGI], [260, [0, -1], ASAGI], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: el bir an kaybolur', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.4]], [200, ASAGI, [.05, 1.4]], [150, ASAGI, [.05, .3], .1], [150, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: yay çizerek', [[600, ASAGI, [.75, 1.0]], [300, ASAGI, [.75, 1.0]], [170, ASAGI, [.3, 0]], [170, ASAGI, [-.3, -.9]], [500, ASAGI, ASAGI]], es('kes'));
  k('kes: öbür el kucakta', [[600, [.3, -.75], [.9, 1.2]], [400, [.3, -.75], [.05, 1.4]], [260, [.3, -.75], [.05, -1]], [500, ASAGI, ASAGI]], es('kes'));
  k('art arda üç kesme', [1, 2, 3].flatMap(() => [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.4]], [260, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]]), es('kes,kes,kes'));
  k('bastır', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.1]], [1500, ASAGI, [.05, -.25]], [400, ASAGI, [1, -.2]], [400, ASAGI, ASAGI]], es('bastir'));
  k('bastırıp devam etmek kesmez', [[600, ASAGI, [.9, 1.2]], [400, ASAGI, [.05, 1.1]], [1900, ASAGI, [.05, -1]], [500, ASAGI, ASAGI]], es('bastir'));
  k('yandan kol indirmek bir şey yapmaz', [[600, ASAGI, [1.1, 1.3]], [400, ASAGI, [1.1, 1.3]], [400, ASAGI, ASAGI], [500, ASAGI, ASAGI]], es(''));
  k('elini aşağıdan yukarı kaldırmak kesmez', [[500, ASAGI, [.1, -1.1]], [300, ASAGI, [.1, 1.3]], [400, ASAGI, [1.2, 1.2]], [500, ASAGI, ASAGI]], es(''));
  k('iki kolu birden indirmek kesmez', [[600, [.3, 1.6], [.3, 1.6]], [500, [.3, 1.6], [.3, 1.6]], [350, ASAGI, ASAGI], [500, ASAGI, ASAGI]], es(''));
  k('bölünmüşken birleştir', [...tut, iki(700, .42, 0), iki(300, .42, 0), ...birak], (o, m) => o === 'birles' && Math.abs(m.ses - .5) < .04, { hiz: 2 });
  k('bölünmüşken ses açılır', [...tut, iki(800, 1.25, 0), ...birak], (o, m) => o === '' && m.ses > .7, { hiz: 2 });
  k('bırakmadan ikinci komut yok', [...tut, iki(900, .7, 1.5), iki(700, .7, 1.5), iki(300, 1.3, 1.5), iki(300, .15, 1.5), iki(700, .15, 1.5), ...birak], es('favori'));
}
function adim(ad, a, bekle, fps, mesgul = false) { const m = new Hareket(), dt = 1000 / fps, o = []; let t = 0; for (const [ms, x] of a) { const n = Math.round(ms / dt); for (let k = 1; k <= n; k++) { const X = Array.isArray(x) ? x[0] + (x[1] - x[0]) * k / n : x; m.guncelle(X * S + (Math.random() - .5) * .006, S, t += dt, mesgul); if (m.olay) o.push(m.olay); } } const ok = o.join() === bekle; hepsi &&= ok; if (!ok) console.log('FAIL', fps, ad, o.join()); }
for (const fps of [12, 30]) { adim('dur', [[3000, 0]], '', fps); adim('sağa', [[1500, 0], [600, [0, 1.6]], [1000, 1.6]], 'sonraki', fps); adim('git gel', [[1500, 0], [600, [0, 1.6]], [1200, 1.6], [600, [1.6, 0]], [800, 0]], 'sonraki,onceki', fps); adim('uzun', [[1500, 0], [1500, [0, 4]], [900, 4]], 'sonraki', fps); adim('küre eldeyken', [[1500, 0], [600, [0, 1.6]], [900, 1.6]], '', fps, true); }
console.log(hepsi ? 'TÜM TESTLER GEÇTİ' : 'BAZI TESTLER BAŞARISIZ'); process.exit(hepsi ? 0 : 1);
