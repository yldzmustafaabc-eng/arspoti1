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
  all &= run('açık el hareketsiz 0.5 sn: bir şey olmaz', [{ pose: 'open', ms: 500 }], [], o);
  all &= run('1 yumruk + 80° çevirme', [{ pose: 'fist', ms: 400 }, { pose: 'fist', rz: [0, 80 * D], ms: 700 }, { pose: 'fist', rz: 80 * D, ms: 200 }], ['KEY_TURN'], o);
  all &= run('1 açık elle çevirme sayılmaz', [{ pose: 'open', rz: [0, 80 * D], ms: 700 }], [], o);
  all &= run('2 sağa kaydırma + geri dönüş', [{ pose: 'open', cx: 0.3, ms: 250 }, { pose: 'open', cx: [0.3, 0.65], ms: 400 }, { pose: 'open', cx: [0.65, 0.3], ms: 400 }], ['SWIPE_RIGHT'], o);
  all &= run('2 sola kaydırma', [{ pose: 'open', cx: 0.7, ms: 250 }, { pose: 'open', cx: [0.7, 0.35], ms: 450 }], ['SWIPE_LEFT'], o);
  all &= run('3 👍 1 sn → çal (bir kez)', [{ pose: 'thumbup', ms: 1800 }], ['PLAY'], o);
  all &= run('4 ✋ 1.1 sn hareketsiz → durdur', [{ pose: 'open', ms: 1100 }], ['PAUSE'], o);
  all &= run('5 🤟 1 sn → favori', [{ pose: 'victory', kat: 'ILoveYou', ms: 1000 }], ['LIKE'], o);
  all &= run('5 ✌️ artık favori değil', [{ pose: 'victory', ms: 1200 }], [], o);
  all &= run('6 👎 1.2 sn → favoriden çıkar', [{ pose: 'thumbdown', ms: 1250 }], ['UNLIKE'], o);
  all &= run('6 kısa 👎 sayılmaz', [{ pose: 'thumbdown', ms: 600 }, { pose: 'open', ms: 300, kat: 'None' }], [], o);
  all &= run('7 ☝️ yukarı → ses +2', [{ pose: 'point', cy: 0.6, ms: 400 }, { pose: 'point', cy: [0.6, 0.44], ms: 800 }], ['VOL_UP', 'VOL_UP'], o);
  all &= run('7 ☝️ aşağı → ses -1', [{ pose: 'point', cy: 0.45, ms: 400 }, { pose: 'point', cy: [0.45, 0.52], ms: 600 }], ['VOL_DOWN'], o);
  all &= run('tek karelik model yanılması tutmayı bozmaz', [{ pose: 'victory', kat: 'ILoveYou', ms: 400 }, { pose: 'victory', kat: 'Open_Palm', ms: 90 }, { pose: 'victory', kat: 'ILoveYou', ms: 600 }], ['LIKE'], o);
  all &= run('👍 tut, bırak, tekrar tut → iki kez çal', [{ pose: 'thumbup', ms: 1000 }, { pose: 'fist', kat: 'None', ms: 400 }, { pose: 'thumbup', ms: 1400 }], ['PLAY', 'PLAY'], o);
}
console.log(all ? '\nTÜM TESTLER GEÇTİ' : '\nBAZI TESTLER BAŞARISIZ');
