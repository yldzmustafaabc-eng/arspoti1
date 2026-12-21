const W = 1280, H = 720;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const v = (x, y, z) => ({ x, y, z });

// Temel el (metre, y aşağı, z kameradan uzağa). Parmaklar yukarı (-y).
const MCP = [v(-0.03, -0.085, 0), v(-0.01, -0.09, 0), v(0.01, -0.085, 0), v(0.03, -0.075, 0)];
function finger(mcp, state) {
  if (state === 'ext') {
    const p = add(mcp, v(0, -0.04, 0)), d = add(p, v(0, -0.025, 0)), t = add(d, v(0, -0.022, 0));
    return [mcp, p, d, t];
  }
  if (state === 'semi') { // anahtar tutuşu: işaret yarı bükük
    const p = add(mcp, v(0, -0.04, -0.005)), d = add(p, v(0, -0.005, -0.022)), t = add(d, v(0, 0.012, -0.015));
    return [mcp, p, d, t];
  }
  // curl
  const p = add(mcp, v(0, -0.03, -0.015)), d = add(p, v(0, 0.01, -0.02)), t = add(d, v(0, 0.02, 0));
  return [mcp, p, d, t];
}
function hand(pose, { tapBend = 0 } = {}) {
  const wr = v(0, 0, 0);
  let st;
  if (pose === 'open') st = ['ext', 'ext', 'ext', 'ext'];
  else if (pose === 'point') st = ['ext', 'curl', 'curl', 'curl'];
  else if (pose === 'key') st = ['semi', 'curl', 'curl', 'curl'];
  else st = ['curl', 'curl', 'curl', 'curl'];
  const f = st.map((s, i) => finger(MCP[i], s));
  if (pose === 'point' && tapBend) { // işaret parmağı kökten aşağı/öne bükülür
    const m = f[0][0];
    const ang = tapBend; // radyan
    f[0] = f[0].map(p => { const r = add(p, v(-m.x, -m.y, -m.z)); const y = r.y * Math.cos(ang) - r.z * Math.sin(ang); const z = r.y * Math.sin(ang) + r.z * Math.cos(ang); return add(m, v(r.x, y, z)); });
  }
  let th;
  if (pose === 'open' || pose === 'point') th = [v(-0.025, -0.02, -0.01), v(-0.045, -0.04, -0.015), v(-0.06, -0.06, -0.02), v(-0.07, -0.078, -0.02)];
  else if (pose === 'key') { const t7 = f[0][2]; th = [v(-0.025, -0.02, -0.01), v(-0.04, -0.04, -0.02), v(-0.04, -0.06, -0.03), add(t7, v(-0.006, 0.004, -0.004))]; }
  else if (pose === 'thumbdown') th = [v(-0.025, -0.02, -0.01), v(-0.04, -0.005, -0.02), v(-0.045, 0.025, -0.02), v(-0.048, 0.05, -0.02)];
  else /* fist */ th = [v(-0.025, -0.02, -0.01), v(-0.035, -0.04, -0.03), v(-0.02, -0.055, -0.04), v(-0.0, -0.06, -0.042)];
  const pts = [wr, ...th];
  for (const fi of f) pts.push(...fi);
  return pts; // 21
}
function rot(pts, { rz = 0, rx = 0 }) {
  const cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx);
  return pts.map(p => {
    let x = p.x * cz - p.y * sz, y = p.x * sz + p.y * cz, z = p.z;
    const y2 = y * cx - z * sx, z2 = y * sx + z * cx;
    return v(x, y2, z2);
  });
}
export function frame(pose, { cx = 0.5, cy = 0.5, k = 2.4, rz = 0, rx = 0, tapBend = 0 } = {}) {
  const wl = rot(hand(pose, { tapBend }), { rz, rx });
  const lm = wl.map(p => ({ x: cx + p.x * k * H / W, y: cy + p.y * k, z: p.z * k }));
  return { lm, wl };
}


export { W, H };
