// Hélicoptère qui traverse la carte : trajectoire, chute et volumes touchables, calculés à l'identique par le serveur
// (qui valide les tirs) et par tous les clients (qui le dessinent) à partir de la même graine et des mêmes instants.
const SPEED = 26, SPAN = 260, ALT = 34, DUR = 2 * SPAN / SPEED;
const GAP = 130;      // le champignon (rayon ~95 m, onde au sol 119 m) reste entièrement hors du terrain
const NUKE_TIME = 17; // durée du champignon (s)
const seeded = s => { s = (s >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/** Vol tiré d'une graine : cap a, point le plus proche du centre (mx, mz). */
function flight(seed, half) {
  const r = seeded(seed), a = r() * Math.PI * 2;
  return { a, dx: Math.cos(a), dz: Math.sin(a), mx: (r() - 0.5) * half * 0.5, mz: (r() - 0.5) * half * 0.5, half, dur: DUR };
}
/** Pose en vol à l'instant t (s) : position, lacet, tangage, roulis (ordre YZX, nez vers +x). */
function cruise(F, t, out = {}) {
  const s = -SPAN + SPEED * t;
  out.x = F.mx + F.dx * s; out.z = F.mz + F.dz * s; out.y = ALT + Math.sin(t * 0.8) * 0.8;
  out.yaw = -F.a; out.pitch = -0.12; out.roll = Math.sin(t * 0.5) * 0.06;
  return out;
}
/** Distance d'un point du sol au terrain (0 dedans). */
const outside = (x, z, half) => Math.hypot(Math.max(0, Math.abs(x) - half), Math.max(0, Math.abs(z) - half));
/** Chute déclenchée à l'instant t : point d'impact toujours hors de la carte, sur la trajectoire la moins tordue. */
function fallOf(F, t) {
  const p = cruise(F, t); let best = null;
  for (let i = -8; i <= 8; i++) for (let D = 50; D <= 280; D += 10) {
    const a = F.a + i * 0.19, x = p.x + Math.cos(a) * D, z = p.z + Math.sin(a) * D, out = outside(x, z, F.half);
    if (out < GAP) continue;
    const c = Math.abs(i) * 14 + Math.abs(D - 150) * 0.8 + (out - GAP) * 1.5;
    if (!best || c < best.c) best = { c, x, z, D };
  }
  if (!best) { const k = (F.half + GAP) / Math.max(Math.abs(p.x), Math.abs(p.z), 1), x = p.x * k, z = p.z * k; best = { x, z, D: Math.hypot(x - p.x, z - p.z) }; }
  return { t, x0: p.x, y0: p.y, z0: p.z, roll: p.roll, x: best.x, z: best.z, dur: Math.max(4.4, Math.min(6, best.D / 32)) };
}
/** Pose pendant la chute : il part en vrille de plus en plus vite, se couche et tombe. */
function falling(F, D, t, out = {}) {
  const T = D.dur, e = Math.max(0, Math.min(T, t - D.t)), k = e / T, k2 = k * k, k3 = k2 * k;
  const h1 = k3 - 2 * k2 + k, h2 = 3 * k2 - 2 * k3, h3 = k3 - k2; // Hermite : garde d'abord son élan
  const ex = (D.x - D.x0) * 1.05, ez = (D.z - D.z0) * 1.05;
  out.x = D.x0 + F.dx * SPEED * T * h1 + (D.x - D.x0) * h2 + ex * h3; out.z = D.z0 + F.dz * SPEED * T * h1 + (D.z - D.z0) * h2 + ez * h3;
  out.y = D.y0 * (1 - Math.pow(k, 3.1)) + Math.sin(k * Math.PI) * 2.5 * Math.sin(e * 3.1);
  out.yaw = -F.a + 0.9 * e + 0.62 * e * e; out.pitch = -0.12 - 0.5 * k + 0.22 * Math.sin(e * 2.7) * Math.min(1, e); out.roll = D.roll + 0.55 * Math.min(1, e / 1.4) + 0.2 * Math.sin(e * 4.3) * Math.min(1, e);
  return out;
}
const poseAt = (F, D, t, out) => (D && t >= D.t ? falling(F, D, t, out) : cruise(F, t, out));

// ---- volumes touchables, dans le repère de l'appareil : fuselage, poutre et rotor de queue (point faible) ----
const BOXES = [{ min: [-2.2, -1.6, -1.45], max: [3.1, 1.75, 1.45] }, { min: [-7, -0.35, -0.55], max: [-2.2, 2.05, 0.55], crit: true }];
/** Vecteur du monde → repère de l'appareil (rotation inverse seulement). */
function unrotate(p, v) {
  let c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = c * v[0] - s * v[2], z = s * v[0] + c * v[2], y = v[1];
  c = Math.cos(p.pitch); s = Math.sin(p.pitch); [x, y] = [c * x + s * y, c * y - s * x];
  c = Math.cos(p.roll); s = Math.sin(p.roll); return [x, c * y + s * z, c * z - s * y];
}
const toLocal = (p, w) => unrotate(p, [w[0] - p.x, w[1] - p.y, w[2] - p.z]);
/** Rayon contre l'appareil : { t, crit, at: point d'impact dans son repère } ou null. */
function ray(p, o, d, range) {
  const lo = toLocal(p, o), ld = unrotate(p, d); let best = null;
  for (const b of BOXES) {
    let t0 = 0, t1 = range;
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(ld[i]) < 1e-9) { if (lo[i] < b.min[i] || lo[i] > b.max[i]) t1 = -1; continue; }
      const u = (b.min[i] - lo[i]) / ld[i], v = (b.max[i] - lo[i]) / ld[i]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 <= t1 && (!best || t0 < best.t)) best = { t: t0, crit: !!b.crit, at: [lo[0] + ld[0] * t0, lo[1] + ld[1] * t0, lo[2] + ld[2] * t0] };
  }
  return best;
}
/** Distance d'un point à la carlingue, et point le plus proche dans son repère. */
function near(p, w) {
  const l = toLocal(p, w); let best = null;
  for (const b of BOXES) { const at = l.map((v, i) => Math.max(b.min[i], Math.min(b.max[i], v))), d = Math.hypot(l[0] - at[0], l[1] - at[1], l[2] - at[2]); if (!best || d < best.d) best = { d, at, crit: !!b.crit }; }
  return best;
}
module.exports = { outside, SPEED, SPAN, ALT, DUR, GAP, NUKE_TIME, seeded, flight, cruise, fallOf, falling, poseAt, unrotate, toLocal, ray, near };
