// Vêtements des humains du mode Braquage : chaque tenue est décrite en quelques mots, ce moteur la taille sur le corps.
// Tout finit dans la même peau (« Sew ») : une personne habillée = un seul appel de dessin.
import * as H from "./heistBody.js";
import { HEAD, refSdf, sdf, warp } from "./heistHead.js";
const { hipU, Piece, shell, surf, onSurf, sampleR, rayAt, wTorso, wArm, wLeg, B, JT, clamp, lerp, step, bump, smooth, mix, shade, col, ARMLINE, V0 } = H;
const TAU = Math.PI * 2, N = 40, dark = c => shade(c, 0.62);
const base = i => Math.atan2(1.28 * Math.sin(i / N * TAU), Math.cos(i / N * TAU));
const UPPER = [1.2, 1.23, 1.26, 1.29, 1.32, 1.345, 1.375, 1.405, 1.435, 1.465, 1.49, 1.515, 1.545];
const wHead = [B.Head, 1], wNeck = [B.Neck, 0.55, B.Spine2, 0.45];

/** Tissu long (jupe, manteau, blouse) : suit les hanches, puis les deux cuisses ensemble. */
export function wSkirt(x, y, z) {
  if (y > 0.98) return wTorso(x, y, z, 0.6, 0.06);
  const s = step(-0.1, 0.1, x), u = lerp(step(1, 0.78, y) * 0.94, hipU(Math.abs(x), y) * 0.98, step(0.98, 0.9, y)), k = 0.75 * clamp(0.5 + (JT.LeftLeg.y - y) / 0.24);
  return [B.Hips, 1 - u, B.LeftUpLeg, u * s * (1 - k), B.RightUpLeg, u * (1 - s) * (1 - k), s > 0.5 ? B.LeftLeg : B.RightLeg, u * k];
}
const wBody = (x, y, z) => y > 0.9 ? wTorso(x, y, z, 0.55) : wSkirt(x, y, z);
const under = (R, t, v, off) => { const p = surf(R, t, v, off); return p; };
const wrinkle = (t, v, k) => k * (Math.sin(t * 5 + v * 41) * step(1.32, 1.12, v) + 0.8 * Math.sin(t * 3 - v * 63) * step(0.98, 0.8, v));

/** Vêtement du buste. o : { c, fin, hem, front(v) → demi-ouverture (rad) ou null, sleeve, folds, off } ; sleeve : { len, ease, cuff, c }. */
export function garment(X, R, o) {
  const { sew, M } = X, c = col(o.c), hem = o.hem ?? 0.94, low = o.low || (hem < 0.7 ? 15 : 9), vs = [], off = o.off || 0;
  for (let i = 0; i < low; i++) vs.push(lerp(hem, 1.2, i / low)); vs.push(...UPPER.filter(v => v <= (o.top ?? 2)));
  const P = new Piece(sew, { finish: o.fin || "cloth", weigh: o.weigh || wBody, tint: c }), open = o.front, n = open ? N + 3 : N;
  const angle = (i, v) => { if (!open) return base(i); const k = clamp(i - 1, 0, N), e = open(v); return k < 8 ? lerp(e, base(8), k / 8) : k > N - 8 ? -lerp(e, base(8), (N - k) / 8) : base(k); };
  const row = (v, d, tone) => Array.from({ length: n }, (_, i) => { const t = angle(i, v), edge = open && (i === 0 || i === n - 1); return P.pt(...under(R, t, v, off + d + (edge ? -0.012 : 0) + wrinkle(t, v, o.folds ?? 0.0014)), o.tone ? o.tone(t, v, c) : tone); });
  const rows = vs.map(v => row(v, 0)), closed = !open;
  const h0 = UPPER.indexOf(1.375) + low, h1 = UPPER.indexOf(1.515) + low, sh = open ? 1 : 0;
  const armhole = o.sleeve || o.bare, inHole = (r, i) => armhole && r >= h0 && r < h1 && ((i >= 8 + sh && i < 12 + sh) || (i >= 28 + sh && i < 32 + sh));
  P.bridge(row(hem + 0.006, -0.012, dark(c)), rows[0], closed);
  for (let r = 1; r < rows.length; r++) P.bridge(rows[r - 1], rows[r], closed, i => inHole(r - 1, i));
  if (o.sleeve) for (const side of [1, -1]) sleeve(X, P, rows, side, (side > 0 ? 8 : 28) + sh, h0, h1, o.sleeve, c);
  P.done(); return rows;
}
function sleeve(X, P, rows, side, c0, h0, h1, o, c) {
  const { sew, M } = X, L = [], F0 = H.armFrame(0), c00 = [...F0.c], u0 = [...F0.u], l0 = [...F0.l];
  for (let i = 0; i <= 4; i++) L.push([h0, c0 + i]); for (let r = h0 + 1; r <= h1; r++) L.push([r, c0 + 4]); for (let i = 3; i >= 0; i--) L.push([h1, c0 + i]); for (let r = h1 - 1; r > h0; r--) L.push([r, c0]);
  let ring = L.map(([r, i]) => rows[r][i]); const n = ring.length, p = sew.p, ang = [], rad = [];
  for (const k of ring) { const d = [p[3 * k] * side - c00[0], p[3 * k + 1] - c00[1], p[3 * k + 2] - c00[2]]; ang.push(Math.atan2(d[0] * l0[0] + d[1] * l0[1] + d[2] * l0[2], d[0] * u0[0] + d[1] * u0[1] + d[2] * u0[2])); rad.push(Math.hypot(...d)); }
  const dir = Math.sign(Math.sin(ang[1] - ang[0])) || 1, len = o.len ?? ARMLINE.wrist - 0.006, ease = o.ease ?? 0.009, S = [0.018, 0.038, 0.06, 0.085, 0.11];
  for (let s = 0.14; s < len - 0.012; s += Math.abs(s - ARMLINE.elbow) < 0.05 ? 0.018 : 0.03) S.push(s); S.push(len);
  const cc = o.cuff ? col(o.cuff) : null, link = (a, b) => (dir > 0) === (side > 0) ? P.bridge(a, b) : P.bridge(b, a), wide = o.wide || 0;
  const ringAt = (s, extra, tone) => { const q = smooth(s / 0.1); return ang.map((a, i) => {
    const u = ang[0] + dir * i / n * TAU, aa = a + Math.atan2(Math.sin(u - a), Math.cos(u - a)) * q;
    const E = ARMLINE.elbow, crease = 0.0022 * Math.sin(s * 150 + aa * 2) * (bump(s, E, 0.06) + 0.7 * bump(s, len - 0.03, 0.05)) - 0.004 * bump(s, E, 0.03) * Math.max(0, Math.sin(aa));
    let r = H.armR(M, s, aa) + ease + crease; r = Math.max(r, lerp(0.05, 0.033, clamp(s / ARMLINE.wrist)) + ease * 0.5) + wide * step(E, len, s);
    r = lerp(rad[i], r, q) + 0.003 * Math.sin(Math.PI * Math.min(1, s / 0.1)) * Math.max(0, Math.cos(aa)) + extra;
    const a3 = H.armPt(side, s, aa, r), d = (a3[0] * side - H.PLATE_C.c[0]) * H.PLATE_C.n[0] + (a3[1] - H.PLATE_C.c[1]) * H.PLATE_C.n[1]; return P.pt(...a3, tone ?? c, wArm(side, s, d));
  }); };
  for (const s of S) { const next = ringAt(s, 0); link(ring, next); ring = next; }
  const cw = 0.045; if (cc) { const a = ringAt(len - cw, 0.0015, cc), b = ringAt(len - cw, 0.004, cc), d = ringAt(len, 0.004, cc); link(a, b); link(b, d); ring = d; }
  { const a = ringAt(len - 0.002, cc ? -0.003 : -0.005, dark(cc || c)), b = ringAt(len - 0.014, -0.014 - wide, shade(cc || c, 0.12)); link(ring, a); link(a, b); }
}
/** Avant-bras nus, de la manche courte au poignet. */
export function bareArms(X, from) {
  for (const side of [1, -1]) { const P = new Piece(X.sew, { finish: "skin", tint: X.skin, weigh: () => [B.Hips, 1] }); let prev = null; const S = []; for (let s = from; s < ARMLINE.wrist + 0.012; s += 0.026) S.push(s); S.push(ARMLINE.wrist + 0.016);
    for (const s of S) { const r = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return P.pt(...H.armPt(side, s, a, H.armR(X.M, s, a)), null, wArm(side, s, 0.2)); }); if (prev) side > 0 ? P.bridge(prev, r) : P.bridge(r, prev); prev = r; } P.done(); }
}
/** Morceau de tissu posé sur une surface (plastron, tablier, épaulette). */
export function panel(X, R, { t0, t1, v0, v1, c, off = 0.003, fin = "cloth", nt = 10, nv = 10, shape = null, weigh = wBody }) {
  const P = new Piece(X.sew, { finish: fin, weigh, tint: c }), rows = [];
  for (let j = -1; j <= nv + 1; j++) { const v = lerp(v0, v1, clamp(j / nv)), k = shape ? shape(clamp(j / nv)) : 1, m = (t0 + t1) / 2, r = []; for (let i = -1; i <= nt + 1; i++) { const t = m + (lerp(t0, t1, clamp(i / nt)) - m) * k, edge = i < 0 || i > nt || j < 0 || j > nv; r.push(P.pt(...surf(R, t, v, edge ? -0.004 : off), edge ? dark(c) : null)); } rows.push(r); }
  for (let j = 1; j < rows.length; j++) P.bridge(rows[j - 1], rows[j], false); P.done();
}
/** Bande horizontale tout autour du buste (ceinture, bande réfléchissante). */
export function band(X, R, v, h, c, { off = 0.004, fin = "cloth", weigh = wBody, a0 = 0 } = {}) {
  const P = new Piece(X.sew, { finish: fin, weigh, tint: c }), rows = [[v - h / 2, -0.004], [v - h / 2, off], [v + h / 2, off], [v + h / 2, -0.004]].map(([y, d]) => Array.from({ length: a0 ? 37 : 36 }, (_, i) => P.pt(...surf(R, a0 ? lerp(a0, TAU - a0, i / 36) : i / 36 * TAU, y, d))));
  for (let j = 1; j < 4; j++) P.bridge(rows[j - 1], rows[j], !a0); P.done();
}
/** Pièce plate au contour libre : pts [[x, y]…] en mètres, sens inverse des aiguilles d'une montre vu de face. */
export function patch(X, R, pts, { c, off = 0.006, back = false, fin = "cloth", weigh = wBody, dome = 0 } = {}) {
  const P = new Piece(X.sew, { finish: fin, weigh, tint: c }), n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n;
  const at = (x, y, d) => { const [t, v] = onSurf(R, x, y, !back); return surf(R, t, v, d); }, L = back ? [...pts].reverse() : pts, a = L.map(p => P.pt(...at(p[0], p[1], -0.002), dark(c))), b = L.map(p => P.pt(...at(p[0], p[1], off))), m = P.pt(...at(cx, cy, off + dome));
  P.bridge(a, b); P.cap(b, m); P.done();
}
export const disc = (x, y, r, n = 10, ry = r) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * TAU), y + ry * Math.sin(i / n * TAU)]);
export const rect = (x, y, w, h) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
/** Ruban posé sur le buste : path [[x, y, demi-largeur]…] de haut en bas (cravate, bretelle, cordon, fermeture). */
export function ribbon(X, R, path, { c, off = 0.006, back = false, fin = "cloth", tone = null } = {}) {
  const P = new Piece(X.sew, { finish: fin, weigh: wBody, tint: c }), cols = path.map(([x, y, w], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
    return [[-1, -0.003], [-1, off], [0, off + 0.0025], [1, off], [1, -0.003]].map(([k, d]) => { const [t, v] = onSurf(R, x + nx * w * k, y + ny * w * k, !back); return P.pt(...surf(R, t, v, d), tone ? tone(i, k) : null); });
  });
  for (let i = 1; i < cols.length; i++) back ? P.bridge(cols[i - 1], cols[i], false) : P.bridge(cols[i], cols[i - 1], false); P.done();
  // le sens des faces dépend du sens du ruban : on vérifie la première et on retourne au besoin
  const s = X.sew, k = P.tri0, q = s.i[k + 6] * 3, z = s.n[q + 2]; if (back ? z > 0 : z < 0) { for (let i = k; i < s.i.length; i += 3) { const t = s.i[i + 1]; s.i[i + 1] = s.i[i + 2]; s.i[i + 2] = t; } for (let i = P.first * 3; i < s.n.length; i++) s.n[i] *= -1; }
}
/** Bloc à arêtes vives. o : { at, r, u, f } : centre et trois axes ; w, h, d : tailles ; top : rétrécit le haut. */
export function slab(X, o, w, h, d, c, fin, weight, top = 1) {
  const P = new Piece(X.sew, { finish: fin, tint: c, weigh: () => weight }), { at, r, u, f } = o;
  const q = (a, b, e) => { const k = b > 0 ? top : 1; return [0, 1, 2].map(i => at[i] + r[i] * a * w / 2 * k + u[i] * b * h / 2 + f[i] * e * d / 2 * k); };
  for (const [a, b, e, g] of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) P.quad(P.pt(...q(...a)), P.pt(...q(...b)), P.pt(...q(...e)), P.pt(...q(...g)));
  P.done();
}
/** Tube le long d'une ligne de points. */
export function tube(X, pts, r, c, fin, weight, n = 6) {
  const P = new Piece(X.sew, { finish: fin, tint: c, weigh: typeof weight === "function" ? weight : () => weight }); let prev = null, first = null;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
    const h = Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], u = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]], m = Math.hypot(...u); for (let k = 0; k < 3; k++) u[k] /= m; const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], q = typeof r === "number" ? r : r[i];
    const ring = Array.from({ length: n }, (_, k) => { const t = k / n * TAU; return P.pt(p[0] + q * (Math.cos(t) * u[0] + Math.sin(t) * v[0]), p[1] + q * (Math.cos(t) * u[1] + Math.sin(t) * v[1]), p[2] + q * (Math.cos(t) * u[2] + Math.sin(t) * v[2])); }); if (prev) P.bridge(prev, ring); else first = ring; prev = ring; });
  P.cap(first, P.pt(...pts[0]), false); P.cap(prev, P.pt(...pts[pts.length - 1])); P.done();
}

// ---------- Cols ----------
/** Point du cou à l'angle a et à la hauteur y (mm), décollé de off (mm). */
function neck(X, a, y, off) {
  const S = refSdf(X.o.fem ? 1 : 0), dx = Math.sin(a), dz = Math.cos(a); let t = 20; for (let n = 0; n < 40; n++) { const d = sdf(S, dx * t, y, -24 + dz * t); if (d > -0.1) break; t += Math.max(0.3, -d * 0.9); if (t > 110) break; }
  const q = warp([dx * t, y, -24 + dz * t], X.traits); return [(q[0] + dx * off) / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], (q[2] + dz * off) / 1000 + HEAD[2]];
}
/** kind : « col » (chemise), « polo », « rond », « mao », « roule ». gap : ouverture devant (rad). */
export function collar(X, kind, c, { gap = 0.09, fin = "cloth", off = 0, tall = 0 } = {}) {
  if (kind === "col") collar(X, "bande", shade(c, 0.92), { gap: gap < 0.12 ? 0.015 : gap, fin, off }); // le pied de col, vu de dehors sous le rabat
  const P = new Piece(X.sew, { finish: fin, tint: c, weigh: () => wNeck }), band = kind === "mao" || kind === "bande", round = kind === "rond" || kind === "roule", n = 30, tilt = a => -15 * Math.cos(a);
  const rows = round ? kind === "rond" ? [[-250, 13], [-206, 10], [-196, 5], [-204, 1]] : [[-250, 12], [-178, 5], [-150, 6], [-141, 3.5], [-148, 1]]
    : kind === "bande" ? [[-255, 14], [-225, 10], [-205, 7], [-185, 4]] : kind === "mao" ? [[-250, 9], [-190, 5], [-164 + tall, 5], [-162 + tall, 1.5], [-190, 1]] : [[-250, 9], [-185, 3], [-160, 2.5], [-155, 5], [-164, 9], [-196, 16], [-194, 9]];
  let prev = null; rows.forEach(([y, d], j) => {
    const r = Array.from({ length: round ? n : n + 1 }, (_, i) => { const e = gap * (j > 3 && !round && !band ? 1.5 : 1), a = round ? i / n * TAU : lerp(e, TAU - e, i / n), fr = Math.min(i, n - i) / n, tip = !round && !band && j >= 5 ? 1 : 0; return P.pt(...neck(X, a, y + tilt(a) - tip * 17 * bump(fr, 0.02, 0.06), d + off + tip * 3 * bump(fr, 0, 0.08)), j === rows.length - 1 ? dark(c) : j < 2 ? shade(c, 0.9) : null); });
    if (prev) round || band ? P.bridge(prev, r, round) : P.bridge(r, prev, false); prev = r;
  }); P.done();
}

// ---------- Veste ----------
/** Demi-ouverture d'une veste boutonnée à la hauteur vb ; x en mètres, converti en angle. */
export const opening = (vb, top = 0.074, below = 0.03) => v => Math.atan((v > vb ? lerp(0.003, top, clamp((v - vb) / (1.475 - vb)) ** 0.85) : 0.003 + below * clamp((vb - v) / 0.24) ** 2) / 0.13);
/** Veste complète. o : { c, hem, button, lapel (couleur), lapelW, fin, off, sleeve, collar, double } */
export function jacket(X, R, o) {
  const vb = o.button ?? 1.15, f = opening(vb, o.top ?? 0.074, o.below ?? 0.03), c = o.c, lc = col(o.lapel || shade(c, 1.12)), W = o.lapelW ?? 0.07;
  garment(X, R, { c, hem: o.hem ?? 0.87, front: f, fin: o.fin || "wool", sleeve: o.sleeve === false ? null : { ease: 0.015, ...(o.sleeve || {}) }, folds: 0.0018 });
  if (o.lapel !== false) for (const s of [1, -1]) {
    const P = new Piece(X.sew, { finish: o.lapelFin || o.fin || "wool", tint: lc, weigh: wBody }), rows = [], m = 9;
    for (let j = 0; j <= m; j++) { const k = j / m, v = lerp(vb + 0.012, 1.452, k), e = f(v), w = W * smooth(k * 1.5) * (1 + 0.15 * k), r = sampleR(R, e * s, v);
      rows.push([[e - 0.03, -0.004], [e - 0.012, 0.007], [e + w * 0.5 / r, 0.009], [e + w / r, 0.007], [e + w / r + 0.012, -0.002]].map(([t, d]) => P.pt(...surf(R, t * s, v, d), d < 0 ? dark(lc) : null))); }
    for (let j = 1; j <= m; j++) s > 0 ? P.bridge(rows[j - 1], rows[j], false) : P.bridge(rows[j], rows[j - 1], false); P.done();
  }
  if (o.collar !== false) { const P = new Piece(X.sew, { finish: o.fin || "wool", tint: lc, weigh: wBody }), rows = [[0, -0.002], [0.002, 0.009], [0.45, 0.013], [0.8, 0.016], [1, 0.014], [1, -0.003]].map(([q, d], j) => Array.from({ length: 27 }, (_, i) => { const e = f(1.47) * (j < 3 ? 0.95 : 0.9) + (j < 2 ? 0.1 : 0), t = lerp(e, TAU - e, i / 26), v0 = lerp(1.462, 1.512, step(0.35, 0.95, Math.abs(Math.sin(t)))); return P.pt(...surf(R, t, lerp(v0, 1.545, q), d), d < 0 ? dark(lc) : null); })); for (let j = 1; j < rows.length; j++) P.bridge(rows[j - 1], rows[j], false); P.done(); }
  const by = o.double ? [vb - 0.005, vb - 0.085] : [vb - 0.012, vb - 0.1], bc = o.buttons || shade(c, 0.45); for (const y of by) for (const x of o.double ? [0.045, -0.045] : [0.012]) if (o.button !== 0) patch(X, R, disc(x + (y < vb - 0.05 && !o.double ? 0.012 : 0), y, 0.0085, 8), { c: bc, off: 0.006, fin: o.buttons ? "gold" : "plastic" });
  if (o.pockets !== false) for (const s of [1, -1]) patch(X, R, rect(0.098 * s, (o.hem ?? 0.87) + 0.13, 0.095, 0.026), { c: shade(c, 0.9), off: 0.005, fin: o.fin || "wool" });
  if (o.pochette) patch(X, R, rect(0.098, 1.33, 0.042, 0.013), { c: o.pochette, off: 0.007 });
}

// ---------- Bas ----------
/** Pantalon d'une seule peau. o : { c, fin, cut (largeur en bas, m), crease, hem, waist, tuck } */
export function trousers(X, R, o) {
  const { sew, M } = X, c = o.c, P = new Piece(sew, { finish: o.fin || "cloth", tint: c, weigh: (x, y, z) => wTorso(x, y, z, 1, 0.02) }), top = o.waist ?? 1.055, K = 5, y0 = 0.875;
  const rows = [top + 0.002, top, 1.02, 0.985, 0.95, 0.915, y0].map((v, j) => Array.from({ length: N }, (_, i) => P.pt(...surf(R, base(i), v, j ? 0 : -0.01)))); for (let j = 1; j < rows.length; j++) P.bridge(rows[j], rows[j - 1]);
  const last = rows[rows.length - 1], p = sew.p, zb = p[3 * last[20] + 2], zf = p[3 * last[0] + 2], mid = Array.from({ length: K }, (_, i) => { const k = (i + 1) / (K + 1); return P.pt(0, y0 - 0.05 * Math.sin(Math.PI * k), lerp(zb, zf, k), shade(c, 0.7)); });
  const hem = o.hem ?? 0.075, cut = o.cut ?? 0.068, ys = [0.82, 0.78, 0.73, 0.67, 0.62, 0.585, 0.55, 0.51, 0.46, 0.38, 0.29, 0.21, 0.15, 0.11, hem].filter((y, i, a) => y >= hem);
  for (const side of [1, -1]) {
    let ring = side > 0 ? [...last.slice(0, 21), ...mid] : [...last.slice(20), last[0], ...[...mid].reverse()]; const n = ring.length, C0 = H.legC(y0), a0 = [], r0 = [], h0 = [];
    for (const k of ring) { const dx = p[3 * k] - C0[0] * side, dz = p[3 * k + 2] - C0[1]; a0.push(Math.atan2(dx, dz)); r0.push(Math.hypot(dx, dz)); h0.push(p[3 * k + 1]); }
    const at = (y, extra, tone) => { const q = smooth((y0 - y) / 0.17), C = H.legC(y); return a0.map((a, i) => {
      const u = a0[0] + i / n * TAU, aa = a + Math.atan2(Math.sin(u - a), Math.cos(u - a)) * q; let r = H.legR(M, y, aa) + (o.ease ?? 0.007); r = Math.max(r, lerp(cut, 0.075, clamp((y - 0.1) / 0.5)) * (1 + 0.12 * Math.abs(Math.cos(aa))));
      r += (o.crease ? 0.006 * (bump(Math.abs(Math.atan2(Math.sin(aa), Math.cos(aa))), 0, 0.16) + bump(Math.abs(aa), Math.PI, 0.16)) : 0) + 0.0028 * Math.sin(y * 95 + aa * 2 * side) * (bump(y, 0.16, 0.1) + 0.6 * bump(y, 0.56, 0.05)) + (o.cargo ? 0.012 * bump(y, 0.66, 0.09) * Math.max(0, Math.sin(aa) * side) : 0);
      r = lerp(r0[i], r, q) + extra; let x = C[0] * side + Math.sin(aa) * r; x = side > 0 ? Math.max(0.004, x) : Math.min(-0.004, x); const yy = lerp(h0[i] - (y0 - y), y, q); return P.pt(x, yy, C[1] + Math.cos(aa) * r, tone, wLeg(x, yy, C[1], side));
    }); };
    for (const y of ys) { const next = at(y, 0); P.bridge(next, ring); ring = next; } P.bridge(at(hem + 0.004, -0.012, shade(c, 0.4)), ring);
  }
  P.done();
}
/** Retire les morceaux de pantalon cachés sous un habit long, pour qu'ils ne le traversent jamais. test(x, y, z) : point caché. */
export function under2(sew, from, to, test) {
  const p = sew.p, out = []; for (let k = from; k < to; k += 3) { let hid = true; for (let j = 0; j < 3 && hid; j++) { const a = sew.i[k + j] * 3; hid = test(p[a], p[a + 1], p[a + 2]); } if (!hid) out.push(sew.i[k], sew.i[k + 1], sew.i[k + 2]); }
  sew.i.splice(from, to - from, ...out);
}
/** Jambes nues ou collants, sous une jupe ou un short. */
export function bareLegs(X, c, from = 0.66, fin = "skin") {
  for (const side of [1, -1]) { const P = new Piece(X.sew, { finish: fin, tint: c, weigh: (x, y, z) => wLeg(x, y, z, side) }); let prev = null; for (const y of [0.085, 0.12, 0.16, 0.22, 0.29, 0.36, 0.43, 0.49, 0.53, 0.57, 0.61, from]) { const C = H.legC(y), r = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, q = H.legR(X.M, y, a); return P.pt(C[0] * side + Math.sin(a) * q, y, C[1] + Math.cos(a) * q); }); if (prev) P.bridge(prev, r); prev = r; } P.done(); }
}
/** Chaussures. kind : « ville », « basket », « botte », « talon ». */
export function shoes(X, kind, c, sole = "#16130f") {
  const boot = kind === "botte", bz = -0.034, fin = kind === "basket" ? "cloth" : "shoe", low = kind === "talon";
  const prof = [[-0.078, 0.012, 0.03, 0.05], [-0.07, 0.027, 0.02, 0.075], [-0.05, 0.034, 0.016, low ? 0.07 : 0.088], [-0.02, 0.036, 0.014, low ? 0.062 : 0.092], [0.015, 0.036, 0.014, low ? 0.056 : 0.094], [0.05, 0.037, 0.014, 0.082], [0.09, 0.041, 0.014, 0.062], [0.13, 0.045, 0.014, 0.05], [0.165, 0.042, 0.015, 0.044], [0.19, 0.032, 0.017, 0.037], [0.206, 0.014, 0.022, 0.03]];
  const w = kind === "basket" ? 1.05 : low ? 0.88 : 1, n = 12;
  for (const side of [1, -1]) {
    const L = side > 0, foot = B[L ? "LeftFoot" : "RightFoot"], toe = B[L ? "LeftToeBase" : "RightToeBase"], shin = B[L ? "LeftLeg" : "RightLeg"], tz = JT.LeftToeBase.z, cx = z => (0.098 + 0.012 * step(-0.04, 0.12, z) - 0.006 * step(0.14, 0.21, z)) * side;
    const wF = (x, y, z) => { const k = step(tz - 0.02, tz + 0.03, z); return [foot, 1 - k, toe, k]; };
    const P = new Piece(X.sew, { finish: fin, tint: c, weigh: wF }); let prev = null;
    prof.forEach(([z, rx, yb, yt], j) => { const Z = z + bz + 0.01, r = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, s = Math.sin(a), k = Math.cos(a), h = (yt - yb) / 2; return P.pt(cx(Z) + rx * w * s * (k > 0 ? 1 - 0.28 * k * k : 1), (yt + yb) / 2 + h * (k < -0.5 ? -1 : k * (1 + 0.05 * (1 - k))), Z); }); if (prev) P.bridge(r, prev); else P.cap(r, P.pt(cx(Z), (yb + yt) / 2, Z - 0.004), true); prev = r; if (j === prof.length - 1) P.cap(r, P.pt(cx(Z), (yb + yt) / 2 - 0.002, Z + 0.004), false); });
    if (prev) P.done();
    const S = new Piece(X.sew, { finish: "rubber", tint: sole, weigh: wF }), rim = (y, k) => { const l = []; for (const [z, rx] of prof) l.push(S.pt(cx(z + bz) + rx * w * 1.07 * k, y, z + bz + 0.01)); for (const [z, rx] of [...prof].reverse()) l.push(S.pt(cx(z + bz) - rx * w * 1.07 * k, y, z + bz + 0.01)); return l; };
    const th = kind === "basket" ? 0.026 : boot ? 0.026 : 0.017, a = rim(0.001, 1), b = rim(th, 1), d = rim(th + 0.004, 0.86); S.bridge(b, a); S.bridge(d, b); S.cap(a, S.pt(cx(0), 0, 0.03), true); S.done();
    // la semelle est parcourue dans l'autre sens : ses faces sont retournées si elles regardent vers l'intérieur
    { const s = X.sew, k = S.first * 3, m = (S.first + 5) * 3; if ((s.p[m] - cx(0.05)) * s.n[m] < 0) { for (let i = S.tri0; i < s.i.length; i += 3) { const t = s.i[i + 1]; s.i[i + 1] = s.i[i + 2]; s.i[i + 2] = t; } for (let i = k; i < s.n.length; i++) s.n[i] *= -1; } }
    if (boot) { const T = new Piece(X.sew, { finish: "leather", tint: c, weigh: (x, y) => { const k = step(0.08, 0.15, y); return [foot, 1 - k, shin, k]; } }); let q = null; for (const [y, r] of [[0.06, 0.044], [0.1, 0.047], [0.15, 0.049], [0.2, 0.053], [0.25, 0.057], [0.252, 0.05]]) { const C = H.legC(y), g = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return T.pt(C[0] * side + Math.sin(a) * r, y, C[1] + Math.cos(a) * r * 1.12); }); if (q) T.bridge(q, g); q = g; } T.done(); }
  }
}

// ---------- Ceinture et ce qu'elle porte ----------
export function belt(X, R, { c = "#17130f", buckle = "#b9b9b4", v = 1.03, h = 0.036, items = [] } = {}) {
  band(X, R, v, h, c, { off: 0.007, fin: "leather" }); if (buckle) patch(X, R, rect(0, v, 0.046, h + 0.008), { c: buckle, off: 0.011, fin: "metal" });
  const at = (t, y, d) => { const p = surf(R, t, Math.min(1.02, y), d); return { at: [p[0], y, p[2]], r: [Math.cos(t), 0, -Math.sin(t)], u: [0, 1, 0], f: [Math.sin(t), 0, Math.cos(t)] }; }, wH = [B.Hips, 0.75, B.Spine, 0.25];
  for (const k of items) {
    if (k === "holster") { const w = [B.Hips, 0.45, B.RightHip, 0.2, B.RightUpLeg, 0.35]; slab(X, at(-1.62, 0.945, 0.024), 0.05, 0.14, 0.036, "#141210", "leather", w, 1.1); slab(X, at(-1.75, 1.03, 0.026), 0.034, 0.055, 0.024, "#0c0d0f", "plastic", w); }
    if (k === "radio") { const o = at(1.9, 1.03, 0.026); slab(X, o, 0.058, 0.115, 0.034, "#15181c", "plastic", wH); tube(X, [[o.at[0] - 0.015, 1.085, o.at[2]], [o.at[0] - 0.015, 1.18, o.at[2]]], 0.005, "#0b0c0e", "rubber", wH); }
    if (k === "matraque") { const o = at(1.35, 0.95, 0.03); tube(X, [[o.at[0], 1.09, o.at[2]], [o.at[0], 0.95, o.at[2]], [o.at[0] + 0.012, 0.75, o.at[2]]], 0.0135, "#121212", "rubber", [B.Hips, 0.5, B.LeftHip, 0.2, B.LeftUpLeg, 0.3], 8); }
    if (k === "lampe") { const o = at(1.05, 0.985, 0.028); tube(X, [[o.at[0], 1.07, o.at[2]], [o.at[0], 1.04, o.at[2]], [o.at[0], 1.035, o.at[2]], [o.at[0], 0.92, o.at[2]]], [0.019, 0.019, 0.013, 0.013], "#22262b", "metal", wH, 8); }
    if (k === "cles") { const o = at(-1.05, 0.985, 0.012), L = Array.from({ length: 11 }, (_, i) => [o.at[0] + 0.018 * Math.sin(i / 10 * TAU) * o.r[0], 0.985 + 0.018 * Math.cos(i / 10 * TAU), o.at[2] + 0.018 * Math.sin(i / 10 * TAU) * o.r[2] + 0.004]); tube(X, L, 0.002, "#c9b26a", "metal", wH, 4); for (const d of [-0.012, 0, 0.011]) slab(X, { ...o, at: [o.at[0] + d * o.r[0], 0.94, o.at[2] + d * o.r[2] + 0.004] }, 0.008, 0.055, 0.003, d ? "#b9b9b4" : "#c9a24a", "metal", wH); }
    if (k === "menottes") slab(X, at(2.6, 1.01, 0.018), 0.06, 0.055, 0.026, "#17130f", "leather", wH);
    if (k === "sacoche") slab(X, at(-2.5, 1.0, 0.026), 0.08, 0.085, 0.042, shade(c, 1.4), "leather", wH, 0.94);
    if (k === "outils") { for (const t of [1.3, 1.6, -1.35]) slab(X, at(t, 0.98, 0.024), 0.07, 0.12, 0.04, "#7a5230", "leather", wH, 1.12); const o = at(1.45, 1.06, 0.03); tube(X, [[o.at[0], 1.14, o.at[2]], [o.at[0], 1.0, o.at[2]]], 0.011, "#d2542a", "plastic", wH); const q = at(-1.35, 1.06, 0.026); tube(X, [[q.at[0], 1.11, q.at[2]], [q.at[0], 0.99, q.at[2]]], 0.009, "#b9bcc0", "metal", wH); }
    if (k === "torchon") slab(X, at(-0.75, 0.93, 0.014), 0.1, 0.2, 0.008, "#eceae2", "cloth", [B.Hips, 0.5, B.RightHip, 0.2, B.RightUpLeg, 0.3], 0.7);
  }
}

// ---------- Tête : coiffes, lunettes, oreillette ----------
const hp = (x, y, z) => [x / 1000 + HEAD[0], y / 1000 + HEAD[1], z / 1000 + HEAD[2]];
/** Coiffe tournée : rows [[y, rx, rz, cz, couleur?]…] en mm, de bas en haut. tilt : avant relevé ; lean : penche d'un côté. */
function hatRows(X, rows, { c, fin = "cloth", tilt = 0, lean = 0, cap = true, n = 28, w = wHead, ribs = 0, a0 = 0 }) {
  const P = new Piece(X.sew, { finish: fin, tint: c, weigh: () => w }), W = 1 + 0.05 * (X.traits.wide || 0); let prev = null;
  rows.forEach(([y, rx, rz, cz = -12, cc]) => { const r = Array.from({ length: a0 ? n + 1 : n }, (_, i) => { const a = a0 ? lerp(a0, TAU - a0, i / n) : i / n * TAU, k = 1 + ribs * Math.sin(a * 14); return P.pt(...hp(Math.sin(a) * rx * W * k, y + tilt * Math.cos(a) + lean * Math.sin(a), cz + Math.cos(a) * rz * k), cc ?? null); }); if (prev) P.bridge(prev, r, !a0); prev = r; });
  if (cap) { const [y, , , cz = -12, cc] = rows[rows.length - 1]; P.cap(prev, P.pt(...hp(0, y + 1, cz), cc ?? null)); } P.done();
}
function visor(X, { y, rx = 83, rz = 103, cz = -12, out = 50, down = 24, span = 1.1, c, fin = "satin", tilt = 0 }) {
  const P = new Piece(X.sew, { finish: fin, tint: c, weigh: () => wHead }), n = 14, at = (a, k, d) => { const u = Math.cos(a / span * Math.PI / 2), g = out * u ** 0.7 * k; return P.pt(...hp(Math.sin(a) * (rx + g * 0.35), y + tilt * Math.cos(a) - down * k * (0.5 + 0.5 * k) * (0.55 + 0.45 * u) - 7 * (1 - u) * k + d, cz + Math.cos(a) * rz + g), d < 0 ? dark(c) : null); };
  const T = [0, 0.4, 0.75, 1].map(k => Array.from({ length: n + 1 }, (_, i) => at(lerp(-span, span, i / n), k, 2))), D = [1, 0.5, 0].map(k => Array.from({ length: n + 1 }, (_, i) => at(lerp(-span, span, i / n), k, -1.5)));
  const L = [...T, ...D]; for (let j = 1; j < L.length; j++) P.bridge(L[j], L[j - 1], false); P.done();
}
/** Hauteur (avant, arrière) au-dessus de laquelle les cheveux sont cachés par la coiffe. */
export const HAT_CUT = { casquette: [44, 36], ball: [38, 34], chantier: [40, 34], casque: [30, 4], toque: [44, 34], charlotte: [44, 0], beret: [46, 36], bonnet: [36, 10], feutre: [44, 40], capuche: [48, -200], pilote: [44, 34], opera: [48, 40], marin: [48, 44], brousse: [40, 28] };
const DOME = (y0, h, rx, rz, cz = -12, n = 7) => Array.from({ length: n }, (_, i) => { const a = i / (n - 0.6) * Math.PI / 2; return [y0 + h * Math.sin(a), rx * Math.cos(a) ** 0.72, rz * Math.cos(a) ** 0.72, cz]; });
export function hat(X, { k, c = "#1c2436", c2 = "#0d0f14", badge = "#d8b04a", fin }) {
  const gold = (y, z, r = 9, cc = badge) => { const P = new Piece(X.sew, { finish: "gold", tint: cc, weigh: () => wHead }), a = Array.from({ length: 10 }, (_, i) => P.pt(...hp(Math.cos(i / 10 * TAU) * r, y + Math.sin(i / 10 * TAU) * r * 1.2, z))); P.cap(a, P.pt(...hp(0, y, z + 4))); P.done(); };
  if (k === "casquette" || k === "pilote") { const w = k === "pilote" ? 6 : 0; hatRows(X, [[44, 84, 103, -12, c2], [72, 86, 105, -12, c2], [74, 87, 106, -12], [98, 105 + w, 125 + w, -8], [107, 107 + w, 128 + w, -6], [115, 99, 119, -8], [120, 60, 74, -10], [121, 20, 26, -10]], { c, fin: fin || "wool", tilt: 7 }); visor(X, { y: 46, out: 46, down: 22, c: c2, tilt: 7, fin: "shoe" }); if (badge) gold(92, 110, 11); if (k === "pilote") hatRows(X, [[50, 86.5, 105.5, -12], [60, 87.5, 106.5, -12]], { c: badge, fin: "gold", tilt: 7, cap: false }); }
  if (k === "ball") { hatRows(X, [[34, 84, 103, -12], ...DOME(40, 82, 86, 105)], { c, tilt: 5 }); visor(X, { y: 37, out: 62, down: 20, span: 0.95, c: c2 || c, tilt: 5, fin: "cloth" }); if (badge) gold(74, 88, 10); }
  if (k === "chantier") { hatRows(X, [[34, 98, 118, -8], [38, 100, 120, -8], [40, 92, 112, -10], ...DOME(44, 88, 91, 111)], { c, fin: "plastic", tilt: 4 }); visor(X, { y: 38, rx: 90, rz: 110, out: 34, down: 8, span: 1.2, c, fin: "plastic", tilt: 4 }); for (const x of [-22, 0, 22]) tube(X, Array.from({ length: 9 }, (_, i) => { const a = lerp(-0.9, 1.1, i / 8); return hp(x, 44 + 90 * Math.cos(a) * (1 - Math.abs(x) * 0.002), -10 - 112 * Math.sin(a)); }), 0.0035, c, "plastic", wHead); }
  if (k === "casque") { hatRows(X, [[2, 97, 112, -14], [6, 100, 116, -14], [30, 100, 118, -12], ...DOME(40, 92, 98, 117)], { c, tilt: 24 }); tube(X, [hp(88, 10, 0), hp(74, -60, 26), hp(40, -112, 60), hp(0, -122, 70), hp(-40, -112, 60), hp(-74, -60, 26), hp(-88, 10, 0)], 0.004, c2, "nylon", wHead); }
  if (k === "toque") hatRows(X, [[42, 85, 104, -12], [92, 87, 106, -12], [96, 84, 103, -12], [150, 100, 116, -14], [184, 108, 122, -16], [204, 92, 104, -18], [210, 50, 60, -18]], { c: c === "#1c2436" ? "#f4f2ec" : c, ribs: 0.018, n: 42 });
  if (k === "charlotte") hatRows(X, [[28, 84, 104, -12], [34, 88, 107, -12], [40, 96, 116, -16], [70, 103, 122, -18], [104, 88, 108, -18], [124, 58, 72, -16], [130, 26, 34, -16]], { c, tilt: 14, ribs: 0.02, n: 42, fin: "nylon" });
  if (k === "beret") hatRows(X, [[44, 83, 102, -12, c2], [56, 84, 103, -12, c2], [66, 104, 120, -12], [90, 116, 128, -12], [110, 102, 112, -14], [120, 60, 70, -14], [121, 20, 24, -14]], { c, fin: "wool", tilt: 8, lean: -12 });
  if (k === "bonnet") hatRows(X, [[26, 87, 106, -12], [32, 90, 109, -12], [54, 90, 109, -12], [56, 85, 104, -12], ...DOME(60, 72, 85, 104)], { c, fin: "wool", tilt: 8, ribs: 0.008, n: 56 });
  if (k === "feutre" || k === "brousse") { const b = k === "brousse" ? 62 : 48; hatRows(X, [[42, 84, 103, -12], [36, 84 + b, 103 + b, -12, c], [40, 85 + b, 104 + b, -12], [46, 86, 105, -12, c2], [68, 85, 104, -12, c2], [69, 84, 103, -12], [104, 76, 97, -13], [118, 62, 84, -14], [112, 30, 52, -14]], { c, fin: "wool", tilt: 5 }); }
  if (k === "opera") { hatRows(X, [[42, 84, 103, -12], [122, 86, 105, -12], [126, 80, 98, -12], [127, 40, 50, -12]], { c, fin: "satin", tilt: 6 }); hatRows(X, [[44, 85.5, 104.5, -12], [54, 86.5, 105.5, -12]], { c: badge, fin: "gold", tilt: 6, cap: false }); hatRows(X, [[110, 87, 106, -12], [117, 87.5, 106.5, -12]], { c: badge, fin: "gold", tilt: 6, cap: false }); }
  if (k === "marin") hatRows(X, [[46, 84, 103, -12], [72, 98, 117, -12], [76, 98, 117, -12], [76, 90, 109, -12], [66, 84, 103, -12, shade(c, 0.8)], [100, 74, 92, -14], [118, 50, 64, -14], [122, 20, 26, -14]], { c, tilt: 6 });
  if (k === "capuche") { const w = [B.Head, 0.8, B.Neck, 0.2]; for (const d of [0, 1]) { const P = new Piece(X.sew, { finish: "wool", tint: d ? shade(c, 0.45) : c, weigh: (x, y) => { const q = step(1.5, 1.6, y); return [B.Head, q, B.Neck, (1 - q) * 0.5, B.Spine2, (1 - q) * 0.5]; } }); let prev = null; for (const [y, rx, rz, cz, a0] of [[-222, 128, 118, -44, 0.5], [-190, 100, 100, -40, 0.62], [-140, 92, 98, -34, 0.72], [-80, 95, 108, -26, 0.74], [-10, 100, 118, -22, 0.7], [50, 100, 121, -18, 0.62], [92, 84, 108, -18, 0.5], [124, 56, 84, -18, 0.3], [136, 24, 50, -18, 0.12], [139, 2, 8, -18, 0.02]]) { const r = Array.from({ length: 27 }, (_, i) => { const a = lerp(a0, TAU - a0, i / 26); return P.pt(...hp(Math.sin(a) * (rx - d * 5), y, cz + Math.cos(a) * (rz - d * 5) + (i < 2 || i > 24 ? 8 : 0))); }); if (prev) d ? P.bridge(r, prev, false) : P.bridge(prev, r, false); prev = r; } P.done(); } }
}
export function glasses(X, { c = "#14110f", lens = null, round = false } = {}) {
  const W = 1 + 0.05 * (X.traits.wide || 0), n = 16, E = (s, k, z) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU, p = round ? 1 : 0.62, sg = Math.sign; return hp((32.5 * s + 22 * k * sg(Math.cos(a)) * Math.abs(Math.cos(a)) ** p) * W, -2 + 17.5 * k * sg(Math.sin(a)) * Math.abs(Math.sin(a)) ** p, z - 5 * (Math.abs(Math.cos(a) * s) * (Math.cos(a) * s > 0 ? 1 : 0))); });
  for (const s of [1, -1]) { tube(X, E(s, 1, 87), 0.0014, c, "plastic", wHead, 5); if (lens) { const P = new Piece(X.sew, { finish: "glass", tint: lens, weigh: () => wHead }), r = E(s, 1, 87).slice(0, n).map(p => P.pt(...p)); P.cap(r, P.pt(...hp(32.5 * s * W, -2, 88.5))); P.done(); } tube(X, [hp(54 * s * W, 3, 81), hp(72 * s * W, 3, 66), hp(80 * s * W, 2, 0), hp(79 * s * W, -8, -16)], 0.0017, c, "plastic", wHead, 5); }
  tube(X, [hp(-11 * W, 1, 88), hp(0, 3.5, 91), hp(11 * W, 1, 88)], 0.0014, c, "plastic", wHead, 5);
}
export function earpiece(X, s = -1) {
  const n = 46, L = []; for (let i = 0; i <= n; i++) { const k = i / n, a = k * 58; L.push([(80 - 24 * smooth(k * 1.3)) * s + 2.4 * Math.cos(a) * step(0.1, 0.25, k), -10 - 170 * k, lerp(-14, -40, smooth(k * 1.4)) + 2.4 * Math.sin(a)]); }
  tube(X, L.map(p => hp(...p)), 0.0011, "#e6d3c2", "plastic", (x, y) => { const k = step(1.52, 1.64, y); return [B.Head, k, B.Neck, (1 - k) * 0.6, B.Spine2, (1 - k) * 0.4]; }, 4); tube(X, [hp(76 * s, -6, -4), hp(84 * s, -6, -2)], 0.0045, "#e6d3c2", "plastic", wHead);
}
export function headset(X, c = "#1c1f24") {
  tube(X, Array.from({ length: 13 }, (_, i) => { const a = lerp(-1.5, 1.5, i / 12); return hp(92 * Math.sin(a), 20 + 108 * Math.cos(a), -8); }), 0.0055, c, "plastic", wHead);
  for (const s of [1, -1]) tube(X, [hp(74 * s, -2, -6), hp(80 * s, -2, -6), hp(98 * s, -2, -6), hp(101 * s, -2, -6)], [0.034, 0.036, 0.034, 0.024], c, "plastic", wHead, 14);
  tube(X, [hp(92, -10, 2), hp(84, -44, 50), hp(52, -68, 84), hp(24, -70, 100)], 0.0022, "#0c0d0f", "plastic", wHead); tube(X, [hp(26, -70, 99), hp(12, -70, 104)], 0.006, "#0c0d0f", "rubber", wHead);
}
export { shell, B, wHead };
