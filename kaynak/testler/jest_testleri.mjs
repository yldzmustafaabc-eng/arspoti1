import { analyzeHand, GestureEngine } from '../../jest-test/gestures.js';
import { frame, W, H } from './sentetik_el.mjs';

const KAT = { open: 'Open_Palm', fist: 'Closed_Fist', point: 'Pointing_Up', thumbdown: 'Thumb_Down', thumbup: 'Thumb_Up', victory: 'Victory', key: 'None' };
const D = Math.PI / 180;
function run(name, seq, expect, { fps = 12, opts = {} } = {}) {
  const ev = []; const eng = new GestureEngine({ onGesture: e => ev.push(e.id), ...opts });
  let t = 0; const dt = 1000 / fps;
  for (const st of seq) {
    const n = Math.max(1, Math.round(st.ms / dt));
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 1 : i / (n - 1); const p = {};
      for (const k of Object.keys(st)) p[k] = Array.isArray(st[k]) ? st[k][0] + (st[k][1] - st[k][0]) * u : st[k];
      if (st.pose === null) { eng.update(null, t, W, H); t += dt; continue; }
      const poz = st.pose === 'thumbup' ? 'thumbdown' : st.pose === 'victory' ? 'point' : st.pose;
      const { lm, wl } = frame(poz, { ...p, rz: (p.rz || 0) + (st.pose === 'thumbup' ? Math.PI : 0) });
      const kat = st.kat === null ? null : { categoryName: st.kat || KAT[st.pose], score: 0.9 };
      eng.update(analyzeHand(lm, wl, 'Right', W, H, eng.cfg, kat), t, W, H); t += dt;
    }
  }
  const ok = JSON.stringify(ev) === JSON.stringify(expect);
  console.log(`${ok ? 'OK  ' : 'FAIL'} [${fps}fps] ${name}: ${JSON.stringify(ev)}${ok ? '' : ' beklenen ' + JSON.stringify(expect)}`);
  return ok;
}
let all = true;
for (const fps of [8, 12, 25]) {
  const o = { fps };
  all &= run('açık el hareketsiz 1.5 sn: bir şey olmaz', [{ pose: 'open', ms: 1500 }], [], o);
  all &= run('yumruk hareketsiz 1.5 sn: bir şey olmaz', [{ pose: 'fist', ms: 1500 }], [], o);
  all &= run('1 it: açık el kameraya yaklaşır', [{ pose: 'open', k: 2.0, ms: 300 }, { pose: 'open', k: [2.0, 2.9], ms: 450 }, { pose: 'open', k: 2.9, ms: 300 }], ['PUSH'], o);
  all &= run('1 yavaş yaklaşma itme sayılmaz', [{ pose: 'open', k: [2.0, 2.4], ms: 2500 }], [], o);
  all &= run('2 sağa süpür', [{ pose: 'open', cx: 0.3, ms: 250 }, { pose: 'open', cx: [0.3, 0.65], ms: 400 }, { pose: 'open', cx: 0.65, ms: 400 }], ['SWIPE_RIGHT'], o);
  all &= run('2 sola süpür', [{ pose: 'open', cx: 0.7, ms: 250 }, { pose: 'open', cx: [0.7, 0.35], ms: 450 }, { pose: 'open', cx: 0.35, ms: 300 }], ['SWIPE_LEFT'], o);
  all &= run('3 yakala: açık → yumruk', [{ pose: 'open', ms: 500 }, { pose: 'fist', ms: 700 }], ['GRAB'], o);
  all &= run('3 açık el görmeden yumruk yakalama değil', [{ pose: 'fist', ms: 900 }], [], o);
  all &= run('4 yakala + kaldır → ses +2', [{ pose: 'open', ms: 400 }, { pose: 'fist', cy: 0.6, ms: 500 }, { pose: 'fist', cy: [0.6, 0.45], ms: 800 }], ['GRAB', 'VOL_UP', 'VOL_UP'], o);
  all &= run('4 yakala + indir → ses -1', [{ pose: 'open', cy: 0.45, ms: 400 }, { pose: 'fist', cy: 0.45, ms: 500 }, { pose: 'fist', cy: [0.45, 0.53], ms: 600 }], ['GRAB', 'VOL_DOWN'], o);
  all &= run('5 yakala + kendine çek', [{ pose: 'open', k: 2.0, ms: 400 }, { pose: 'fist', k: 2.0, ms: 500 }, { pose: 'fist', k: [2.0, 2.9], ms: 500 }, { pose: 'fist', k: 2.9, ms: 300 }], ['GRAB', 'PULL'], o);
  all &= run('6 silkele', [{ pose: 'open', cx: 0.5, ms: 300 }, { pose: 'open', cx: [0.5, 0.58], ms: 200 }, { pose: 'open', cx: [0.58, 0.42], ms: 250 }, { pose: 'open', cx: [0.42, 0.58], ms: 250 }, { pose: 'open', cx: [0.58, 0.42], ms: 250 }, { pose: 'open', cx: 0.42, ms: 300 }], ['WAVE'], o);
}
console.log(all ? 'TÜM TESTLER GEÇTİ' : 'BAZI TESTLER BAŞARISIZ');
