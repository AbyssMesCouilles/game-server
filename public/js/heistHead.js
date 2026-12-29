// Têtes des humains du mode Braquage : visage sculpté (volumes fondus), yeux, paupières, lèvres, oreilles, sourcils.
// Le visage de référence est calculé une fois (homme, femme), puis déformé en douceur pour donner autant de gens différents.
// Mesures en millimètres autour du point entre les oreilles, à hauteur des yeux : x vers la gauche du personnage, y en haut, z devant.
import { Piece, B, clamp, lerp, smooth, step, bump, curve, rng, mix, shade, col } from "./heistBody.js";

export const HEAD = [0, 1.7, -0.026]; // place de ce point dans le repère du corps (m)
const E = (x, y, z, rx, ry, rz, k, { sub = 0, ax = 0, ay = 0, az = 0 } = {}) => { // ellipsoïde tourné (degrés)
  const c = Math.cos, s = Math.sin, a = ax * Math.PI / 180, b = ay * Math.PI / 180, g = az * Math.PI / 180;
  const m = [c(b) * c(g), c(b) * s(g), -s(b), s(a) * s(b) * c(g) - c(a) * s(g), s(a) * s(b) * s(g) + c(a) * c(g), s(a) * c(b), c(a) * s(b) * c(g) + s(a) * s(g), c(a) * s(b) * s(g) - s(a) * c(g), c(a) * c(b)];
  return { t: 0, sub, k, c: [x, y, z], r: [1 / rx, 1 / ry, 1 / rz], m };
};
const R = (a, b, ra, rb, k, sub = 0) => ({ t: 1, sub, k, a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb, q: 1 / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) });
export const EYE = [31.5, -0.5, 59], EYER = 12.1;

function volumes(f) { // f : 0 homme, 1 femme
  const L = [];
  L.push(E(0, 40, -14, 74 - 2 * f, 76, 88 - 2 * f, 1));
  L.push(E(0, 8, -62, 58, 52, 40, 26));
  L.push(E(0, 40, 26, 60, 50, 54, 26));
  L.push(E(0, -22, 24, 54 - 2 * f, 70, 52, 26));
  L.push(R([58 - f, -8, 0], [50 - 5 * f, -52, 6], 12, 12 - f, 20));
  L.push(R([49 - 5 * f, -52, 8], [17 - 4 * f, -97 + 3 * f, 64], 13 - 2 * f, 14 - 2 * f, 22));
  L.push(E(45, -15, 43, 21, 15, 26, 24, { ay: 18 }));
  L.push(E(0, -97 + 3 * f, 73, 19 - 4 * f, 13, 15, 16));
  L.push(E(0, -62, 69, 27, 22, 23, 18));
  L.push(E(33, -46, 52, 24, 30, 24, 26));
  L.push(R([9, 17, 80 - 2 * f], [39, 14, 64], 7.5 - 1.8 * f, 7 - f, 14));
  L.push(E(0, 16, 80 - f, 12, 11, 8.5, 12));
  L.push(E(32.5, -1, 91, 18.5, 11.5, 20, 11, { sub: 1, az: -4 }));                 // orbite
  L.push(E(17, -3, 84, 6, 8, 12, 9, { sub: 1 }));                                  // creux entre l'œil et le nez
  L.push(E(EYE[0], EYE[1], EYE[2], 13.5, 13.3, 13.7, 5));                          // globe et paupières
  L.push(E(32, 9.5, 66, 15, 5, 7.5, 6, { az: -5 }));                               // paupière du dessus, sous l'arcade
  L.push(E(30, -13, 63.5, 13, 5, 7, 7, { az: 6 }));                                // paupière du dessous
  L.push(R([0, 8, 66], [0, -38, 80], 9.5 - f, 13 - f, 9));                         // base du nez
  L.push(R([0, 5, 78 - f], [0, -32, 99 - 2 * f], 6 - 0.6 * f, 7.2 - f, 10));       // arête du nez
  L.push(E(0, -36.5, 102.5 - 2 * f, 9 - 1.2 * f, 8 - f, 8.5, 8));
  L.push(E(11 - f, -40.5, 93.5 - f, 6.3, 6.6 - 0.4 * f, 9, 5.5, { ay: 14 }));
  L.push(E(0, -44, 96, 4.5, 4, 9, 5));
  L.push(R([15.5, -43, 90], [27.5, -60, 82], 0.9, 0.3, 9, 1));                         // sillon du nez à la bouche
  L.push(R([0, -49, 100], [0, -57.5, 98.5], 1.6, 2, 4, 1));                        // gouttière sous le nez
  L.push(R([4, -62.6, 90.8], [21, -67, 81], 4.2 + 0.7 * f, 2.6, 4));               // lèvre du dessus
  L.push(R([0, -74.6, 89], [18.5, -71.3, 80.5], 5.2 + 0.7 * f, 3.2, 5));           // lèvre du dessous
  L.push(E(0, -86.5, 97, 17, 4.5, 9, 9, { sub: 1 }));                              // creux sous la lèvre
  L.push(R([0, -68.7, 98.5], [25.5, -69.4, 83.5], 1, 0.7, 2.4, 1));                // ligne de la bouche
  L.push(E(5.9 - 0.4 * f, -48.6, 99 - f, 3.1, 5, 5.6, 2.4, { sub: 1, ax: 24, ay: 10 })); // narine
  L.push(R([0, -222, -36], [0, -88, -18], 60 - 12 * f, 54 - 9 * f, 22));           // cou
  L.push(R([45 - 4 * f, -62, -14], [13, -208, 20 - 3 * f], 9 - 2 * f, 7.5 - 2 * f, 14));
  if (!f) L.push(E(0, -143, 34, 6.5, 11, 6.5, 12));
  L.push(R([30, -190, -52], [95, -232, -46], 32, 28, 26));                         // naissance des épaules
  return L;
}
function sdf(S, x, y, z) {
  x = Math.abs(x); let d = 400;
  for (const s of S) {
    let e; const k = s.k;
    if (s.t === 0) {
      const u = x - s.c[0], v = y - s.c[1], w = z - s.c[2], m = s.m, r = s.r;
      const a = (m[0] * u + m[1] * v + m[2] * w) * r[0], b = (m[3] * u + m[4] * v + m[5] * w) * r[1], c = (m[6] * u + m[7] * v + m[8] * w) * r[2];
      const k0 = Math.sqrt(a * a + b * b + c * c), a1 = a * r[0], b1 = b * r[1], c1 = c * r[2]; e = k0 < 1e-4 ? -1 / Math.max(r[0], r[1], r[2]) : k0 * (k0 - 1) / Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1);
    } else { const u = x - s.a[0], v = y - s.a[1], w = z - s.a[2], h = clamp((u * s.d[0] + v * s.d[1] + w * s.d[2]) * s.q), a = u - h * s.d[0], b = v - h * s.d[1], c = w - h * s.d[2]; e = Math.sqrt(a * a + b * b + c * c) - s.ra - (s.rb - s.ra) * h; }
    if (s.sub) { const h = Math.max(0, k - Math.abs(d + e)) / k; d = Math.max(d, -e) + h * h * k * 0.25; }
    else { const h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * 0.25; }
  }
  return d;
}
function grad(S, p, h = 0.35) {
  const [x, y, z] = p, a = sdf(S, x + h, y, z) - sdf(S, x - h, y, z), b = sdf(S, x, y + h, z) - sdf(S, x, y - h, z), c = sdf(S, x, y, z + h) - sdf(S, x, y, z - h), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l];
}

// ---------- Patron du visage : rayons depuis l'intérieur de la tête ----------
// az : angle autour de la tête (0 devant, π derrière) ; q : 1 au sommet, 0 sous la mâchoire et à la nuque, -1 au bas du cou.
const O1 = [0, -12, 4], O2 = [0, -232, -36], RAD = Math.PI / 180;
const eLow = az => -(36 + 36 * ((1 + Math.cos(az)) / 2) ** 1.2) * RAD;
function ray(az, q, o) {
  let e = eLow(az), t = 0; if (q >= 0) e = lerp(e, Math.PI / 2, q); else { t = -q; e *= 1 - smooth(Math.min(1, t * 1.15)); }
  o[0] = 0; o[1] = lerp(O1[1], O2[1], t); o[2] = lerp(O1[2], O2[2], t); const c = Math.cos(e); o[3] = Math.sin(az) * c; o[4] = Math.sin(e); o[5] = Math.cos(az) * c; return o;
}
const RY = [0, 0, 0, 0, 0, 0];
function cast(S, az, q) {
  const o = ray(az, q, RY); let t = 20;
  for (let n = 0; n < 60; n++) { const d = sdf(S, o[0] + o[3] * t, o[1] + o[4] * t, o[2] + o[5] * t); if (d > -0.02) break; t += Math.max(0.05, -d * 0.92); if (t > 190) break; }
  return [o[0] + o[3] * t, o[1] + o[4] * t, o[2] + o[5] * t];
}
/** Point du visage vu de face en (x, y) → (az, q). */
function fromFront(S, x, y) {
  let z = 135; for (let n = 0; n < 120; n++) { const d = sdf(S, x, y, z); if (d < 0.05) break; z -= Math.max(0.05, d * 0.9); if (z < 0) break; }
  const az = Math.atan2(x, z - O1[2]), e = Math.atan2(y - O1[1], Math.hypot(x, z - O1[2])), lo = eLow(az); return [az, (e - lo) / (Math.PI / 2 - lo)];
}
const plan = (az, q) => q >= 0 ? [az * 80 * Math.sqrt(Math.max(0, 1 - q * q)), 300 * q] : [az * 80, 115 * q];
const unplan = (X, Y) => { const q = Y >= 0 ? Y / 300 : Y / 115; return [X / (80 * (q > 0 ? Math.sqrt(Math.max(1e-6, 1 - q * q)) : 1)), q]; };

// contours vus de face (œil gauche du personnage)
export const LID_UP = [[16.2, -2.8], [19, 0.6], [22.8, 3.1], [27.1, 4.7], [31.6, 5.1], [36.2, 4.6], [40.6, 3.1], [44.2, 1.2], [47, -0.4]];
export const LID_LOW = [[44, -2.6], [40, -4.6], [35.2, -5.9], [30.2, -6.2], [25.2, -5.6], [20.6, -4.4]];
const LIP_UP = [[0, -60.8], [4.2, -59.6], [9.5, -61], [15.5, -63.8], [21, -66.8], [25.8, -69.4]], LIP_LOW = [[0, -80], [5.5, -79.6], [11.5, -77.8], [17, -75], [22, -71.8]];
const MOUTH = [[0, -68.7], [5, -69], [10, -68.9], [15, -68.8], [20.4, -69]];

let TPL = null;
/** Patron commun à toutes les têtes : points (az, q), triangles et repères. */
function template(S) {
  if (TPL) return TPL;
  const pts = [], tag = [], near = [], add = (az, q, t = "") => { const [X, Y] = plan(az, q); pts.push([X, Y]); tag.push(t); near.push([az, q]); return pts.length - 1; };
  const front = (x, y, t) => add(...(x === 0 ? [0, fromFront(S, 0, y)[1]] : fromFront(S, x, y)), t);
  // yeux : bord interne, bord, puis deux anneaux
  const ringEye = (k, dy, t) => { const c = [31.4, -0.8], out = []; for (const [i, p] of [...LID_UP, ...LID_LOW].entries()) { const up = i < LID_UP.length, x = c[0] + (p[0] - c[0]) * k, y = c[1] + (p[1] - c[1]) * k + (up ? dy[0] * Math.sin(Math.PI * clamp((p[0] - 16.6) / 29.6)) : -dy[1] * Math.sin(Math.PI * clamp((p[0] - 16.6) / 29.6))); out.push(front(x, y, t + (up ? "U" : "D") + i)); } return out; };
  const inner = ringEye(0.9, [-0.35, -0.35], "rim"); ringEye(1, [0, 0], "lid"); ringEye(1.09, [1.5, 1.3], "l2"); ringEye(1.18, [5.4, 4.2], "l3"); ringEye(1.38, [9, 8], "l4");
  // bouche
  for (const [x, y] of LIP_UP) front(x, y, x > 25 ? "corner" : "lipU"); for (const [x, y] of LIP_LOW) front(x, y, "lipL");
  for (const [x, y] of MOUTH) { front(x, y + 1.35, "moU"); front(x, y, "line"); front(x, y - 1.35, "moL"); }
  for (const x of [0, 6, 12, 17.5]) { front(x, -64.7 - x * 0.09, "lipU"); front(x, -74.6 + x * 0.12, "lipL"); }
  // nez : arête, ailes, narines, dessous
  for (const y of [12, 5, -2, -9, -16, -23, -29.5, -35, -40.5]) front(0, y, "nose");
  for (const [x, y] of [[4.5, 3], [5.5, -6], [6, -15], [6.6, -24], [6, -31], [5.6, -37], [10.5, -20], [11, -29], [11.6, -34.6], [16.2, -36.5], [17.6, -41], [16, -45.6], [12, -47], [4, -43.4], [0, -46], [0, -50.5], [8.7, -43.2], [21, -38], [22, -46]]) front(x, y, "nose");
  for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * Math.PI; front(6.4 + 3.1 * Math.cos(a), -46.6 + 1.7 * Math.sin(a) + 0.3 * Math.cos(a), "nostril"); } front(6.3, -46.6, "hole");
  for (const [x, y] of [[4.2, -51.5], [4.4, -56], [0, -56], [10, -52.5], [11, -57], [17, -55], [19, -60.5], [27, -62], [30, -70], [27, -76]]) front(x, y, "mou");
  for (const [x, y] of [[0, -85.5], [9, -85], [17, -82.5], [0, -91.5], [10, -91.5], [0, -98], [12, -98]]) front(x, y, "chin");
  // bords : milieu devant, derrière, bas du cou, sommet
  for (const y of [19, 27, 36, 46, 57]) front(0, y); for (const q of [0.68, 0.74, 0.8, 0.86, 0.92, 0.965]) add(0, q);
  for (const e of [0.11, 0.075, 0.04, 0]) add(0, e); for (const q of [-0.1, -0.22, -0.36, -0.5, -0.66, -0.82, -1]) add(0, q);
  for (const q of [-1, -0.82, -0.66, -0.5, -0.36, -0.22, -0.1, 0, 0.08, 0.17, 0.26, 0.36, 0.46, 0.56, 0.66, 0.76, 0.86, 0.94]) add(Math.PI, q);
  for (let i = 1; i < 12; i++) add(i / 12 * Math.PI, -1); add(Math.PI / 2, 1, "top");
  // remplissage : serré près des yeux, du nez et de la bouche, large ailleurs
  const eye = plan(...fromFront(S, 31, 0)), mou = plan(...fromFront(S, 8, -68)), nos = plan(...fromFront(S, 6, -36)), rnd = rng(7);
  const gap = (X, Y) => { const d = Math.min(Math.hypot((X - eye[0]) / 1.35, Y - eye[1]) - 17, Math.hypot((X - mou[0]) / 1.3, Y - mou[1]) - 13, Math.hypot(X - nos[0], (Y - nos[1]) / 1.4) - 13), face = 5.2 + clamp(d / 42, 0, 1) * 6.4; return face + 7 * step(105, 190, X) + 4 * step(215, 260, Y) + 4 * step(-10, -70, Y); };
  const free = (X, Y, k) => { const g = gap(X, Y) * k; for (const p of pts) { const dx = p[0] - X, dy = p[1] - Y; if (dx * dx + dy * dy < g * g) return false; } return true; };
  for (const k of [1, 0.9, 0.8]) for (let n = 0; n < 2600; n++) {
    const Y = -115 + rnd() * 412, w = Y > 0 ? Math.sqrt(1 - (Y / 300) ** 2) : 1, X = 5 + rnd() * (Math.PI * 80 * w - 10); if (X < 5 || X > Math.PI * 80 * w - 5) continue;
    if (free(X, Y, k)) { const [az, q] = unplan(X, Y); pts.push([X, Y]); tag.push(""); near.push([az, q]); }
  }
  // deux passes de détente (les points libres seulement)
  const fixed = tag.map((t, i) => t !== "" || pts[i][0] < 0.01 || near[i][0] > 3.14 || near[i][1] <= -0.999);
  let tri = delaunay(pts);
  for (let n = 0; n < 3; n++) { const sx = pts.map(() => [0, 0, 0]); for (let i = 0; i < tri.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) { const s = sx[tri[i + a]], p = pts[tri[i + b]]; s[0] += p[0]; s[1] += p[1]; s[2]++; } pts.forEach((p, i) => { if (!fixed[i] && sx[i][2]) { p[0] = lerp(p[0], sx[i][0] / sx[i][2], 0.6); p[1] = lerp(p[1], sx[i][1] / sx[i][2], 0.6); near[i] = unplan(p[0], p[1]); } }); tri = delaunay(pts); }
  const isIn = new Set(inner); tri = tri.filter((_, i, a) => { const k = i - i % 3; return !(isIn.has(a[k]) && isIn.has(a[k + 1]) && isIn.has(a[k + 2])); });
  return TPL = { pts, near, tag, tri };
}
/** Triangulation de Delaunay (quelques centaines de points). Triangles dans le sens direct. */
function delaunay(P) {
  const n = P.length, pts = [...P, [-4000, -4000], [4000, -4000], [0, 6000]]; let T = [mk(n, n + 1, n + 2)];
  function mk(a, b, c) { const [ax, ay] = pts[a], [bx, by] = pts[b], [cx, cy] = pts[c], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)), a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, x = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d, y = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d; return { a, b, c, x, y, r: (ax - x) ** 2 + (ay - y) ** 2 }; }
  const order = P.map((_, i) => i).sort((i, j) => P[i][0] - P[j][0]);
  const done = [];
  for (const i of order) {
    const [x, y] = pts[i], edge = new Map(), keep = [];
    for (const t of T) {
      const dx = x - t.x; if (dx > 0 && dx * dx > t.r) { done.push(t); continue; }
      if (dx * dx + (y - t.y) ** 2 < t.r - 1e-9) for (const [p, q] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const k = q * 9999 + p; if (edge.has(k)) edge.delete(k); else edge.set(p * 9999 + q, [p, q]); } else keep.push(t);
    }
    T = keep; for (const [p, q] of edge.values()) { const [ax, ay] = pts[p], [bx, by] = pts[q]; if (Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) > 1e-9) T.push(mk(p, q, i)); }
  }
  const out = []; for (const t of [...done, ...T]) { if (t.a >= n || t.b >= n || t.c >= n) continue; const [ax, ay] = P[t.a], [bx, by] = P[t.b], [cx, cy] = P[t.c]; if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0) out.push(t.a, t.b, t.c); else out.push(t.a, t.c, t.b); }
  return out;
}

const REF = [];
/** Visage de référence (0 homme, 1 femme) : positions et normales de la moitié gauche. */
function reference(f) {
  if (REF[f]) return REF[f];
  const S = volumes(f), T = template(volumes(0)), P = [], N = [];
  for (let i = 0; i < T.near.length; i++) {
    const [az, q] = T.near[i], t = T.tag[i], p = t === "top" ? cast(S, 0, 0.9999) : cast(S, az, q); if (az < 1e-6 || az > 3.1415 || t === "top") p[0] = 0; let n = grad(S, p); if (p[0] === 0) n[0] = 0;
    if (t.startsWith("rim")) { // tranche de la paupière : posée sur l'œil
      const d = [p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]], l = Math.hypot(...d), r = EYER + 0.25; for (let k = 0; k < 3; k++) p[k] = EYE[k] + d[k] / l * r; n = t[3] === "U" ? [0, -0.8, 0.6] : [0, 0.75, 0.66];
    }
    if (t === "line") { p[2] -= 3.2; } else if (t === "hole") p[1] += 3, p[2] -= 3;
    P.push(p); N.push(n);
  }
  return REF[f] = { S, T, P, N };
}
export const refSdf = f => reference(f).S;
export { sdf, cast, grad, reference, ray };

// ---------- Variations : déformations douces du visage ----------
const G = (p, c, r) => { const a = (p[0] - c[0]) / r[0], b = (p[1] - c[1]) / r[1], d = (p[2] - c[2]) / r[2]; return Math.exp(-(a * a + b * b + d * d)); };
/** Traits : chaque valeur va de -1 à 1 (0 : visage moyen). */
export const TRAITS = ["jaw", "chin", "cheek", "fat", "noseL", "noseW", "noseH", "eyes", "eyeS", "brow", "lips", "mouth", "long", "wide", "age", "neck", "ear"];
function warp(p, k) {
  const s = p[0] < 0 ? -1 : 1, a = Math.abs(p[0]), q = [a, p[1], p[2]]; let x = 0, y = 0, z = 0, g;
  if (k.wide) x += a * 0.055 * k.wide * step(-170, -90, p[1]);
  if (k.long) y += (p[1] < 0 ? p[1] * 0.06 : p[1] * 0.02) * k.long * step(-190, -110, p[1]);
  if (k.jaw) { g = G(q, [50, -62, 14], [24, 26, 34]); x += 6 * k.jaw * g; y -= 2 * k.jaw * g; g = G(q, [28, -88, 50], [20, 18, 24]); x += 4 * k.jaw * g; }
  if (k.chin) { g = G(q, [0, -98, 78], [22, 16, 22]); z += 4.5 * k.chin * g; y -= 4 * k.chin * g; }
  if (k.cheek) { g = G(q, [50, -14, 48], [18, 14, 24]); x += 3.5 * k.cheek * g; z += 2 * k.cheek * g; g = G(q, [36, -48, 58], [15, 20, 20]); x -= 3 * k.cheek * g; z -= 2 * k.cheek * g; }
  if (k.fat) { const f = k.fat; g = G(q, [40, -50, 44], [24, 26, 34]); x += 7 * f * g; z += 2.5 * f * g; g = G(q, [0, -114, 46], [42, 20, 40]); y -= (f > 0 ? 9 : 2) * f * g; g = G(q, [40, -120, 8], [40, 34, 50]); x += 7 * f * g; if (p[1] < -110) { const n = step(-105, -150, p[1]); x += a * 0.14 * f * n; z += (p[2] + 24) * 0.12 * f * n; } }
  if (k.noseL) { g = G(q, [0, -38, 104], [15, 16, 18]); y -= 3.2 * k.noseL * g; z += 3.4 * k.noseL * g; }
  if (k.noseW) { g = G(q, [12, -40, 95], [9, 11, 15]); x += 2.8 * k.noseW * g; g = G(q, [6, -14, 90], [8, 20, 12]); x += 1.2 * k.noseW * g; }
  if (k.noseH) { g = G(q, [0, -12, 94], [9, 13, 14]); z += 3.6 * k.noseH * g; }
  if (k.eyes) { g = G(q, [32, 0, 66], [22, 20, 22]); x += 2 * k.eyes * g; }
  if (k.brow) { g = G(q, [24, 16, 80], [26, 9, 16]); z += 2.8 * k.brow * g; y -= 1.4 * k.brow * g; }
  if (k.open) { g = G(q, [31.5, 0, 66], [19, 7, 14]); y += 1.5 * k.open * g * clamp((p[1] + 0.6) / 2.5, -0.6, 1); }
  if (k.lips) { g = G(q, [6, -63, 92], [16, 4.6, 12]); z += 1.5 * k.lips * g; y += 1.1 * k.lips * g; g = G(q, [4, -76, 90], [15, 5, 12]); z += 1.8 * k.lips * g; y -= 1.2 * k.lips * g; }
  if (k.mouth) { g = G(q, [22, -69, 82], [12, 9, 14]); x += 2.8 * k.mouth * g; }
  if (k.age > 0) { const o = k.age; g = G(q, [30, -72, 66], [13, 14, 20]); y -= 3 * o * g; z += 1.4 * o * g; g = G(q, [30, -13, 72], [12, 4.5, 12]); z += 1.8 * o * g; y -= 0.8 * o * g; g = G(q, [22, -54, 84], [5, 13, 12]); z -= 1.6 * o * g; g = G(q, [0, -112, 44], [30, 14, 30]); y -= 3.5 * o * g; g = G(q, [34, 9, 72], [14, 5, 12]); y -= 1.2 * o * g; }
  if (k.neck && p[1] < -100) { const n = step(-95, -150, p[1]); x += a * 0.1 * k.neck * n; z += (p[2] + 24) * 0.08 * k.neck * n; }
  if (k.skull) { const n = step(20, 90, p[1]); y += 5 * k.skull * n; }
  return [p[0] + s * x, p[1] + y, p[2] + z];
}
export { warp };

/** Teintes de peau (du plus clair au plus foncé). */
export const SKIN = ["#e4b799", "#dfad8b", "#d8a07c", "#d39a72", "#c4865c", "#ac7049", "#8f5a3a", "#74472e", "#5a3623", "#442a1c"];
/** Tête complète (visage et cou d'un seul tenant, yeux, oreilles, sourcils) ajoutée à la pièce en cours.
 *  o : { fem, traits, skin, beard (ombre de barbe 0…1), brow (couleur), browK (épaisseur), eye (couleur), lips, bare (peau visible sous les cheveux) } */
export function head(sew, o) {
  const f = o.fem ? 1 : 0, { T, P, N } = reference(f), k = o.traits || {}, tone = col(o.skin || SKIN[1]), dark = 0.2126 * tone[0] + 0.7152 * tone[1] + 0.0722 * tone[2] < 0.16;
  const at = p => [p[0] / 1000 + HEAD[0], p[1] / 1000 + HEAD[1], p[2] / 1000 + HEAD[2]];
  const red = mix(tone, dark ? "#7a2f22" : "#d4584a", 0.24), warm = mix(tone, dark ? "#6a3420" : "#e08a6a", 0.2), lipc = o.lips ? col(o.lips) : mix(tone, dark ? "#7a3a3a" : "#b4504a", f ? 0.62 : 0.42), shadow = mix(shade(tone, 0.62), "#4a5560", 0.3);
  const W = headWeights(k), warpN = (p, n) => { const h = 0.8, c = warp(p, k), u = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const a = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], l = Math.hypot(...a); for (let i = 0; i < 3; i++) a[i] /= l; const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
    const A = warp([p[0] + a[0] * h, p[1] + a[1] * h, p[2] + a[2] * h], k), Q = warp([p[0] + b[0] * h, p[1] + b[1] * h, p[2] + b[2] * h], k), x = A[0] - c[0], y = A[1] - c[1], z = A[2] - c[2], v = Q[0] - c[0], w = Q[1] - c[1], r = Q[2] - c[2], m = [y * r - z * w, z * v - x * r, x * w - y * v], L = Math.hypot(...m) || 1; return [m[0] / L, m[1] / L, m[2] / L]; };
  const pc = new Piece(sew, { finish: "skin", tag: 1 }), idx = [[], []], beard = o.beard || 0;
  for (const s of [0, 1]) for (let i = 0; i < P.length; i++) {
    if (s && P[i][0] === 0) { idx[1][i] = idx[0][i]; continue; }
    const g = s ? -1 : 1, p = P[i], t = T.tag[i], x = p[0], y = p[1], z = p[2];
    // couleur : joues et nez plus rouges, contour des yeux plus sombre, ombre de barbe, lèvres
    let c = tone; const ck = bump(x, 40, 16) * bump(y, -28, 17) * step(20, 50, z), ns = bump(x, 0, 14) * bump(y, -38, 11) * step(85, 98, z);
    c = mix(c, red, 0.55 * ck + 0.6 * ns + 0.25 * bump(y, -98, 14) * bump(x, 0, 18)); c = mix(c, warm, 0.35 * step(-110, -170, y));
    c = mix(c, shade(red, 0.62), 0.42 * bump(x, 29, 17) * bump(y, -9, 6) * step(50, 62, z) + 0.3 * bump(x, 18, 5) * bump(y, 1, 9));
    c = mix(c, shade(tone, 0.72), 0.35 * bump(x, 31, 15) * bump(y, 10, 4.5));
    if (o.age) c = mix(c, shade(red, 0.75), 0.3 * o.age * (bump(x, 24, 6) * bump(y, -56, 14) + bump(x, 30, 14) * bump(y, -14, 4)));
    if (beard) { const m = beardMask(x, y, z); if (m > 0) c = mix(c, shadow, beard * m * 0.62); }
    if (t[0] === "l" && t.startsWith("lip") || t === "corner") c = mix(c, lipc, t === "corner" ? 0.25 : 0.62);
    if (t === "moU" || t === "moL") c = mix(shade(lipc, 0.62), "#3a1210", 0.25); if (t === "line") c = col("#1d0807");
    if (t === "nostril") c = shade(c, 0.6); if (t === "hole") c = shade(red, 0.12);
    if (t.startsWith("rimU")) c = shade(tone, 0.1); if (t.startsWith("rimD")) c = mix(tone, "#c4675c", 0.35);
    if (t.startsWith("lidU")) c = mix(shade(tone, 0.4), "#1a0d08", f ? 0.75 : 0.5); if (t.startsWith("lidD")) c = mix(tone, shade(red, 0.6), 0.45);
    const n = warpN(p, N[i]), v = at(warp(p, k)); idx[s][i] = pc.pt(v[0] * g, v[1], v[2], c, W(p, t, g));
    const j = idx[s][i] * 3; sew.n[j] = n[0] * g; sew.n[j + 1] = n[1]; sew.n[j + 2] = n[2];
  }
  for (let i = 0; i < T.tri.length; i += 3) { const [a, b, c] = [T.tri[i], T.tri[i + 1], T.tri[i + 2]]; pc.tri(idx[0][a], idx[0][b], idx[0][c]); pc.tri(idx[1][a], idx[1][c], idx[1][b]); }
  eyes(sew, o, at, k); ears(sew, o, at, k, tone, red); if (o.brow !== false) brows(sew, o, at, k);
  return { at, traits: k };
}
export const beardMask = (x, y, z) => { const top = lerp(-52, -30, step(22, 62, x)); let m = step(top + 6, top - 12, y) * step(-158, -118, y); m *= 1 - 0.85 * bump(x, 0, 24) * step(-60, -66, y) * step(-84, -78, y) * step(70, 78, z); m *= 1 - 0.75 * bump(x, 34, 12) * bump(y, -52, 12); m *= step(-34, -6, z); return Math.max(m, 0.95 * step(28, 18, x) * bump(y, -55.5, 5) * step(78, 88, z)); };

/** Poids de la tête : cou souple entre le buste et le crâne, paupières, mâchoire, coins de la bouche. */
function headWeights() {
  return (p, t, g) => {
    const x = p[0], y = p[1], z = p[2], L = g > 0, out = [];
    let hd = step(-190, -105, y), left = hd; const nk = (1 - hd) * step(-235, -165, y); out.push(B.Neck, nk, B.Spine2, Math.max(0, 1 - hd - nk));
    if (z > 30 && y > -30 && y < 22) { // paupières
      const dx = bump(x, EYE[0], 17); let u = 0, d = 0; if (t.startsWith("rimU") || t.startsWith("lidU")) u = 1; else if (t.startsWith("l2U")) u = 0.82; else if (t.startsWith("l3U")) u = 0.35; else if (t.startsWith("rimD") || t.startsWith("lidD")) d = 1; else if (t.startsWith("l2D")) d = 0.8; else if (t.startsWith("l3D")) d = 0.35;
      if (u && (x < 19 || x > 44)) u *= 0.55; if (u) { out.push(L ? B.LidL : B.LidR, u); left -= u; } if (d) { out.push(L ? B.LowL : B.LowR, d); left -= d; }
      if (!u && !d && y > 4) { const b = 0.8 * dx * step(6, 14, y) * step(34, 20, y); out.push(L ? B.BrowL : B.BrowR, b); left -= b; }
    } else if (y >= 14 && y < 44 && z > 30) { const b = 0.8 * bump(x, 28, 20) * step(46, 24, y); out.push(L ? B.BrowL : B.BrowR, b); left -= b; }
    if (y < -20 && y > -150 && z > -10) { // mâchoire : du menton jusque sous les pommettes
      let j = t === "moU" || t === "lipU" ? 0 : t === "line" ? 0.5 : t === "moL" || t === "lipL" ? 1 : step(-66, -80, y) * step(-10, 34, z) * step(-150, -112, y); if (t === "corner") j = 0.45; if (t === "" || t === "mou") j = Math.max(j, 0.35 * step(-40, -70, y) * step(10, 40, z));
      const c = 0.85 * bump(x, 26, 9) * bump(y, -69, 11) * step(55, 72, z); j *= 1 - 0.5 * c; out.push(B.Jaw, j * left, L ? B.LipL : B.LipR, c * left * (1 - j * 0.6)); left -= j * left + c * left * (1 - j * 0.6);
    }
    out.push(B.Head, Math.max(0, left)); return out;
  };
}
/** Os du visage : positions dans le repère du corps. */
export function faceBones(traits = {}) {
  const at = p => { const q = warp(p, traits); return [q[0] / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2]]; }, e = at(EYE), m = p => [-p[0], p[1], p[2]], l = at([25, -69, 82]), b = at([28, 16, 70]), j = at([0, -22, 4]); j[0] = 0;
  return { LidL: e, LidR: m(e), LowL: e, LowR: m(e), EyeL: e, EyeR: m(e), Jaw: j, LipL: l, LipR: m(l), BrowL: b, BrowR: m(b) };
}

/** Yeux : calotte visible seulement, iris et pupille en anneaux nets, petit reflet. */
export const EYES = { brun: ["#3a2114", "#5c3820"], noir: ["#1c110c", "#2e1c12"], noisette: ["#5a4322", "#7d6231"], vert: ["#44573a", "#6f8456"], bleu: ["#34516e", "#6b8dab"], gris: ["#4c5963", "#84929c"] };
function eyes(sew, o, at, k) {
  const [c0, c1] = EYES[o.eye] || EYES.brun, e = warp(EYE, k), sc = 0.001;
  for (const g of [1, -1]) {
    const pc = new Piece(sew, { finish: "eye", tag: 1 }), w = [g > 0 ? B.EyeL : B.EyeR, 1], rings = [];
    // [angle depuis l'axe du regard (°), couleur]
    for (const [a, c, z] of [[9.5, "#050404", 0.5], [10.8, c1, 0.5], [19, c1, 0.45], [25.5, c0, 0.25], [27.2, "#1c1512", 0.2], [30.5, "#cfc6bd", 0], [44, "#d9d0c8", 0], [66, "#c2aaa0", 0], [86, "#a08078", 0]]) {
      const ring = []; for (let i = 0; i < 16; i++) { const t = i / 16 * 2 * Math.PI, r = EYER + z, s = Math.sin(a * Math.PI / 180), h = Math.cos(a * Math.PI / 180), x = Math.sin(t) * s, y = Math.cos(t) * s; ring.push(pc.pt((e[0] + x * r) * sc * g + HEAD[0], (e[1] + y * r) * sc + HEAD[1], (e[2] + h * r) * sc + HEAD[2], c, w)); const j = ring[i] * 3; sew.n[j] = x * g; sew.n[j + 1] = y; sew.n[j + 2] = h; }
      rings.push(ring);
    }
    const mid = pc.pt(e[0] * sc * g + HEAD[0], e[1] * sc + HEAD[1], (e[2] + EYER + 0.55) * sc + HEAD[2], "#050404", w); sew.n[mid * 3 + 2] = 1;
    for (let r = 0; r < rings.length; r++) { const A = r ? rings[r - 1] : null, Q = rings[r]; for (let i = 0; i < 16; i++) { const j = (i + 1) % 16; if (!A) g > 0 ? pc.tri(mid, Q[j], Q[i]) : pc.tri(mid, Q[i], Q[j]); else if (g > 0) { pc.tri(A[i], A[j], Q[j]); pc.tri(A[i], Q[j], Q[i]); } else { pc.tri(A[i], Q[j], A[j]); pc.tri(A[i], Q[i], Q[j]); } } }
  }
}
/** Oreille : pavillon creusé (hélix, anthélix, conque, tragus, lobe). Le bord avant rentre dans la joue, l'arrière s'écarte du crâne. */
function ears(sew, o, at, k, tone, red) {
  const NA = 18, big = 0.96 + 0.1 * (k.ear || 0), flare = 0.3 + 0.1 * (k.ear || 0), T = [0, 0.26, 0.45, 0.6, 0.74, 0.87, 0.97];
  // contour vu de côté, tous les 20° depuis le haut, vers l'arrière : [arrière, haut]
  const OUT = [[7, 30], [14, 28.5], [19.5, 24], [22.5, 17.5], [23.4, 10], [22, 2.5], [18.8, -5], [15, -12], [12, -19], [8.5, -26], [3, -29.5], [-2.5, -27], [-5.5, -19], [-6.5, -10], [-7, -1], [-6.5, 8], [-4, 18], [0.5, 26]];
  const C = [6.5, 0.5], H = [ // relief (mm) par anneau, du centre au bord, tous les 20°
    [-9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9, -9],
    [-6, -5.5, -5.5, -6, -6.5, -7, -7, -6, -5, -4, -4, -5, -7, -8, -8, -7.5, -7, -6.5],
    [-0.5, 1.5, 2, 1.5, 0.5, -0.5, -1.5, -1.5, 0, 1, 0, -2, -3.5, -3, -1, -3, -4, -2.5],
    [1.2, 2.6, 4, 4.4, 4, 3.4, 2.8, 2.6, 2.4, 2, 1, -0.5, -1, 0.5, 2, 0, -2.5, -0.5],
    [0.5, 1, 2, 3, 3.6, 3.6, 3.2, 2.8, 2.6, 2.4, 1.5, 0.4, 0, 1, 2.2, 0.8, -0.6, 0.2],
    [4.5, 5, 5, 5, 5, 4.8, 4.2, 3.4, 2.8, 2.6, 1.8, 0.6, -0.5, -0.6, 0, 0.8, 2.2, 3.6],
    [5, 5.6, 5.8, 5.8, 5.8, 5.4, 4.6, 3.6, 2.8, 2.4, 1.6, 0.2, -1.5, -2.4, -2.2, -1, 1.2, 3.6]];
  for (const g of [1, -1]) {
    const pc = new Piece(sew, { finish: "skin", tag: 1 }), w = [B.Head, 1], rings = [];
    const place = (u, v, h) => { u = C[0] + (u - C[0]) * big; v = C[1] + (v - C[1]) * big; const back = u + 7, x = 70 + h * 0.92 + back * flare + Math.max(0, v - 10) * 0.05, z = 1 - u * 0.95 + h * 0.3 - v * 0.12, q = warp([x, v - 9 + u * 0.06, z], k); return [q[0] * g / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2]]; };
    T.forEach((t, r) => { const ring = []; for (let i = 0; i < NA; i++) { const [u, v] = OUT[i], h = H[r][i], c = mix(mix(tone, red, 0.35 + 0.3 * t), shade(red, 0.3), clamp((-h - 0.5) / 7) * 0.85); ring.push(pc.pt(...place(lerp(C[0], u, t), lerp(C[1], v, t), h), c, w)); } rings.push(ring); });
    for (const [t, h] of [[1.02, 2.6], [0.96, -1.8], [0.74, -6], [0.45, -13]]) { const ring = []; for (let i = 0; i < NA; i++) { const [u, v] = OUT[i], e = H[6][i] * (h > 0 ? 0.55 : 0); ring.push(pc.pt(...place(lerp(C[0], u, t), lerp(C[1], v, t), h > 0 ? e : h), mix(tone, red, 0.35), w)); } rings.push(ring); }
    for (let r = 1; r < rings.length; r++) g > 0 ? pc.bridge(rings[r - 1], rings[r]) : pc.bridge(rings[r], rings[r - 1]);
    pc.done();
  }
}
/** Sourcils : touffe fine, plus haute au milieu, posée sur l'arcade. */
function brows(sew, o, at, k) {
  const S = refSdf(o.fem ? 1 : 0), c = col(o.brow || "#3a2a1c"), h = (o.browK ?? 1) * (o.fem ? 0.72 : 1), arch = o.fem ? 3 : 1.2, n = 9;
  for (const g of [1, -1]) {
    const pc = new Piece(sew, { finish: "hair", tag: 1 }), w = [g > 0 ? B.BrowL : B.BrowR, 0.85, B.Head, 0.15], rows = [[], [], []];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = lerp(10.5, 51, t), y = 14.6 + (o.fem ? 2.2 : 0) + arch * Math.sin(Math.PI * clamp(t * 0.82)) + 3.4 * t - 12.5 * Math.max(0, t - 0.6) ** 1.25 * 1.5, th = h * curve([[0, 2.6], [0.12, 4], [0.45, 4.3], [0.75, 3], [1, 0.7]], t);
      [[-0.5, 0.15], [0.05, 1.5], [0.5, 0.15]].forEach(([d, up], r) => {
        const Y = y + d * th * 2, X = x + (r === 2 ? 1.2 : 0); let z = 130; for (let m = 0; m < 90; m++) { const e = sdf(S, X, Y, z); if (e < 0.05) break; z -= Math.max(0.05, e * 0.9); }
        const N = grad(S, [X, Y, z]), q = warp([X + N[0] * up, Y + N[1] * up, z + N[2] * up], k); rows[r].push(pc.pt(q[0] * g / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2], mix(c, o.skin || SKIN[1], (r === 1 ? 0 : 0.28) + (t < 0.05 ? 0.35 : 0)), w));
      });
    }
    for (let r = 1; r < 3; r++) g > 0 ? pc.bridge(rows[r - 1], rows[r], false) : pc.bridge(rows[r], rows[r - 1], false); pc.done();
  }
}

// ---------- Cheveux et barbes : une nappe qui suit le crâne, son bord est la ligne des cheveux ----------
const OH = [0, 6, -10], HR = [0, 0, 0];
function scalp(S, az, e, off) { const c = Math.cos(e), dx = Math.sin(az) * c, dy = Math.sin(e), dz = Math.cos(az) * c; let t = 40; for (let n = 0; n < 50; n++) { const d = sdf(S, OH[0] + dx * t, OH[1] + dy * t, OH[2] + dz * t); if (d > -0.05) break; t += Math.max(0.08, -d * 0.92); } t += off; HR[0] = OH[0] + dx * t; HR[1] = OH[1] + dy * t; HR[2] = OH[2] + dz * t; return HR; }
/** Ligne des cheveux : hauteur (mm) selon l'angle (degrés) autour de la tête. */
const LINES = {
  homme: [[0, 63], [18, 62.5], [34, 59], [48, 46], [58, 34], [66, 14], [72, -6], [79, -8], [84, 14], [92, 27], [104, 25], [111, 4], [118, -22], [128, -44], [142, -55], [160, -59], [180, -59]],
  golfes: [[0, 66], [12, 66], [24, 74], [36, 76], [47, 58], [58, 36], [66, 14], [72, -4], [79, -6], [84, 14], [92, 27], [104, 25], [111, 4], [118, -22], [128, -44], [142, -55], [160, -59], [180, -59]],
  femme: [[0, 64], [18, 63], [34, 57], [48, 44], [58, 28], [68, 6], [76, -4], [84, 14], [92, 26], [104, 24], [111, 2], [118, -24], [128, -46], [142, -58], [160, -63], [180, -64]],
};
const noise = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = smooth(x - a), v = smooth(y - b); return lerp(lerp(noise(a, b), noise(a + 1, b), u), lerp(noise(a, b + 1), noise(a + 1, b + 1), u), v); };
/** Coupes : épaisseur (mm) selon l'angle a (0 devant, π derrière, signe : côté), la hauteur h (0 au bord … 1 au sommet) et y. */
export const HAIR = {
  ras: { line: "homme", t: () => 1.6, rough: 0.35, soft: 0.5, n: 11 },
  court: { line: "homme", t: (a, h, y) => lerp(4, 13, step(22, 74, y)) + 4 * Math.max(0, Math.cos(a)) * step(50, 80, y), rough: 2.6, freq: 15, n: 13, locks: { len: 36, w: 13, h: 2.6, lift: 4, sweep: 0.5 } },
  raie: { line: "homme", t: (a, h, y) => lerp(4.5, 13, step(24, 76, y)) + 6 * Math.max(0, Math.cos(a - 0.5)) * step(55, 85, y) - 6 * bump(Math.sin(a) * Math.cos(1 - h), 0.42, 0.07) * step(58, 80, y) * step(-0.4, 0.5, Math.cos(a)), rough: 1.6, freq: 13, part: 1, n: 14, locks: { len: 44, w: 13, h: 2.2, lift: 2.5, side: 1 } },
  plaque: { line: "golfes", t: (a, h, y) => lerp(4, 8, step(20, 80, y)) + 3 * Math.max(0, -Math.cos(a)), rough: 1.2, freq: 22, n: 13, finish: "satin", locks: { pull: [-2, -118], w: 9, h: 1, lift: 0.4, len: 150 } },
  degarni: { line: "golfes", top: 62, t: (a, h, y) => 5.5 - 2.5 * step(40, 62, y), rough: 1.4, freq: 16, n: 8, locks: { len: 20, w: 9, h: 1.4, lift: 0.8, sweep: 0 } },
  boucle: { line: "homme", t: (a, h, y) => lerp(9, 21, step(20, 80, y)), rough: 5, curl: 1, n: 15, locks: { curls: 118 } },
  chignon: { line: "femme", t: (a, h, y) => 6 + 4 * step(50, 100, y), rough: 1.1, freq: 20, n: 13, bun: 1, locks: { pull: [30, -104], w: 9.5, h: 1.6, lift: 0.6, len: 170 } },
  queue: { line: "femme", t: (a, h, y) => 6.5 + 4 * step(50, 100, y), rough: 1.2, freq: 20, n: 13, tail: 1, locks: { pull: [44, -100], w: 9.5, h: 1.7, lift: 0.6, len: 170 } },
  carre: { line: "femme", t: (a, h, y) => 9 + 8 * step(20, 90, y), rough: 1.6, freq: 16, n: 13, fall: -78, part: 0.6, locks: { fall: 1, w: 13, h: 2.6 } },
  long: { line: "femme", t: (a, h, y) => 9 + 8 * step(20, 90, y), rough: 1.8, freq: 16, n: 13, fall: -165, part: 0.6, locks: { fall: 1, w: 12, h: 2.6 } },
};
/** Rayon du crâne dans toutes les directions, calculé une fois par type de tête. */
const SKULL = [null, null], SA = 72, SE = 40;
function skull(f, S) { if (SKULL[f]) return SKULL[f]; const T = new Float32Array((SA + 1) * (SE + 1)); for (let i = 0; i <= SA; i++) for (let j = 0; j <= SE; j++) { scalp(S, i / SA * 2 * Math.PI, -1.2 + j / SE * (1.2 + Math.PI / 2), 0); T[i * (SE + 1) + j] = Math.hypot(HR[0] - OH[0], HR[1] - OH[1], HR[2] - OH[2]); } return SKULL[f] = T; }
function onSkull(T, d) { // direction unitaire → rayon
  const a = Math.atan2(d[0], d[2]), u = (a < 0 ? a + 2 * Math.PI : a) / (2 * Math.PI) * SA, v = clamp((Math.asin(clamp(d[1], -1, 1)) + 1.2) / (1.2 + Math.PI / 2)) * SE, i = Math.min(SA - 1, Math.floor(u)), j = Math.min(SE - 1, Math.floor(v)), x = u - i, y = v - j, n = SE + 1;
  return lerp(lerp(T[i * n + j], T[i * n + j + 1], y), lerp(T[i * n + n + j], T[i * n + n + j + 1], y), x);
}
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
/** Mèches posées sur la calotte : chacune suit le sens des cheveux, s'affine et se soulève à la pointe. */
function locks(put, pc, { st, S, f, cut, line, seed, c0, skin }) {
  const L = st.locks, T = skull(f, S), rnd = (i, j) => noise(i * 1.7 + seed * 0.37, j * 3.1 + 0.5), hairline = d => curve(line, Math.abs(Math.atan2(d[0], d[2])) / RAD), roof = d => cut ? lerp(cut[0], cut[1], (1 - Math.cos(Math.atan2(d[0], d[2]))) / 2) : 999;
  const thick = (d, y) => { const t = st.t(Math.atan2(d[0], d[2]), 0.6, y); return (cut ? Math.min(t, 5) : t) * step(-4, 12, y - hairline(d)); };
  const at = (d, off) => { const r = onSkull(T, d) + off; return [OH[0] + d[0] * r, OH[1] + d[1] * r, OH[2] + d[2] * r]; };
  if (L.curls) { // cheveux bouclés : petites boules serrées
    for (let i = 0; i < L.curls; i++) {
      const y = 1 - (i + 0.5) / L.curls * 1.55, q = i * 2.39996 + 0.5 * rnd(i, 1), h = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.sin(q) * h, y, Math.cos(q) * h], p = at(d, 0); if (p[1] < hairline(d) + 5 || p[1] > roof(d) - 6) continue;
      const base = thick(d, p[1]) - 3, R0 = 11 + 4.5 * rnd(i, 2), u = unit([d[2], 0.001, -d[0]]), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], C = at(d, base), tone = 0.8 + 0.4 * rnd(i, 3);
      const ring = (r, z, k) => Array.from({ length: 6 }, (_, j) => { const a = -(j + k * 0.5) / 6 * 2 * Math.PI; return put([0, 1, 2].map(n => C[n] + r * (Math.cos(a) * u[n] - Math.sin(a) * v[n]) + z * d[n]), shade(c0, tone * (0.72 + 0.03 * z))); }), a = ring(R0, -2, 0), b = ring(R0 * 0.72, R0 * 0.62, 0), top = put([0, 1, 2].map(n => C[n] + R0 * 0.86 * d[n]), shade(c0, tone * 1.15));
      pc.bridge(a, b); pc.cap(b, top);
    } return;
  }
  /** Une mèche : départ d (direction), sens dir(d, p), longueur. */
  const lay = (d, dir, len, seg, w, i, lift, over, away = null) => {
    const path = [], fine = 12; d = unit([...d]); let p = at(d, 0);
    for (let s = 0; s <= fine; s++) { path.push([...d]); const g = dir(d, p, s / fine); if (!g) break; const k = g[0] * d[0] + g[1] * d[1] + g[2] * d[2]; for (let n = 0; n < 3; n++) g[n] -= k * d[n]; unit(g); const q = [0, 1, 2].map(n => p[n] + g[n] * len / fine - OH[n]); d = unit(q); p = at(d, 0); if (p[1] < hairline(d) - over && !away) break; }
    if (path.length < 5) return; const rows = [], tone = 0.86 + 0.3 * rnd(i, 5);
    for (let s = 0; s <= seg; s++) {
      const u = s / seg, x = u * (path.length - 1), j = Math.min(path.length - 2, Math.floor(x)), q = unit([0, 1, 2].map(n => lerp(path[j][n], path[j + 1][n], x - j))), t = [0, 1, 2].map(n => path[j + 1][n] - path[j][n]), side = unit([t[1] * q[2] - t[2] * q[1], t[2] * q[0] - t[0] * q[2], t[0] * q[1] - t[1] * q[0]]);
      const y = OH[1] + q[1] * onSkull(T, q), up = thick(q, y) + lift * u, W = w * [0.7, 1, 0.86, 0.5, 0.25][Math.min(4, Math.round(u * 4))] * (st.top ? 0.9 : 1), k = 0.74 + 0.4 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12)), lum = tone * k;
      if (s === seg) { rows.push([put(at(q, up - 0.6), shade(c0, lum))]); break; }
      const P = at(q, up), pt = (m, z, c) => put([0, 1, 2].map(n => P[n] + side[n] * m + q[n] * z), c); let cr = shade(c0, lum * 1.12), ce = shade(c0, lum * 0.78); if (s === 0) { cr = shade(c0, lum * 0.88); ce = shade(c0, lum * 0.72); }
      rows.push([pt(-W, -3.4, ce), pt(-W * 0.2, L.h * Math.sin(Math.PI * (0.25 + 0.6 * u)), cr), pt(W, -3, ce)]);
    }
    for (let s = 1; s < rows.length; s++) { const a = rows[s - 1], b = rows[s]; if (b.length === 1) { pc.tri(a[0], a[1], b[0]); pc.tri(a[1], a[2], b[0]); } else for (let n = 0; n < 2; n++) pc.quad(a[n], a[n + 1], b[n + 1], b[n]); }
  };
  if (L.pull) { // cheveux tirés vers l'arrière
    const G = unit([0, L.pull[0] - OH[1], L.pull[1] - OH[2]]), n = cut ? 0 : 34;
    for (let i = 0; i < n; i++) { const q = lerp(-1, 1, (i + 0.5) / n), dg = q * 128, a = dg * RAD, y0 = curve(line, Math.abs(dg)) + 5 + 5 * rnd(i, 7), r = 84, e = Math.asin(clamp((y0 - OH[1]) / r, -0.9, 0.9)), d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; lay(d, (v, p) => { const dot = v[0] * G[0] + v[1] * G[1] + v[2] * G[2]; return dot > 0.955 ? null : [G[0] - v[0] * 0.2, G[1] + 0.25 * step(0, -0.6, v[2] * -1), G[2]]; }, L.len, 6, L.w, i, L.lift, 30, 1); }
    return;
  }
  if (L.fall) { // raie, puis mèches qui descendent de chaque côté
    if (cut) return; const x0 = (seed % 2 ? 1 : -1) * 0.22;
    for (const s of [1, -1]) for (let i = 0; i < 13; i++) { const z = lerp(0.72, -0.8, i / 12), d = unit([x0 + s * 0.05, Math.sqrt(Math.max(0.05, 1 - z * z)), z]); lay(d, (v, p) => p[1] < 4 ? null : [s * 1.1 * Math.max(0, 1 - Math.abs(v[0])), -0.5 - (v[0] * s > 0.5 ? 1 : 0), i < 3 ? -0.55 : 0], 128, 5, L.w, i + (s > 0 ? 40 : 0), 1.5, 4, i < 3 ? null : 1); }
    return;
  }
  // cheveux courts : du tourbillon vers le bord, les rangs du haut recouvrent ceux du bas
  const side = seed % 2 ? 1 : -1, C = unit([side * 0.12, 0.86, -0.5]), U = unit([C[1], -C[0], 0]), V = [C[1] * U[2] - C[2] * U[1], C[2] * U[0] - C[0] * U[2], C[0] * U[1] - C[1] * U[0]]; let id = 0;
  for (const deg of [116, 98, 80, 62, 44, 26, 9]) {
    const th = deg * RAD, n = Math.round(24 * Math.sin(th)) + 2;
    for (let i = 0; i < n; i++) {
      id++; const q = (i + 0.7 * (rnd(id, 1) - 0.5) + (deg % 4) * 0.25) / n * 2 * Math.PI, t2 = th + 0.12 * (rnd(id, 2) - 0.5), d = unit([0, 1, 2].map(k => C[k] * Math.cos(t2) + Math.sin(t2) * (Math.cos(q) * U[k] + Math.sin(q) * V[k]))), p = at(d, 0), y0 = hairline(d);
      if (p[1] < y0 + 5 || p[1] > roof(d) - 4 || st.top && (p[1] > 50 || d[2] > 0.55)) continue;
      const front = step(0.1, 0.7, d[2]) * step(20, 60, p[1]), tw = 0.5 * (rnd(id, 4) - 0.5);
      lay(d, v => { const g = [v[0] - C[0], v[1] - C[1], v[2] - C[2]], top = step(0.35, 0.8, v[1]); if (L.side) { const m = v[0] > side * 0.36 ? 1 : -1; g[0] = lerp(g[0], m * 1.2, top); g[2] = lerp(g[2], m * side > 0 ? -0.1 : 0.12, top); } else { g[0] += (L.sweep * -side * 1.3 * front + tw * 0.6); g[2] += 0.4 * front; } if (v[1] < 0.35) { g[1] -= 0.6; g[2] -= 0.35 * step(-0.2, 0.4, v[2]); } g[0] += tw * v[2]; g[2] -= tw * v[0]; return g; }, L.len * (0.8 + 0.45 * rnd(id, 3)), 4, L.w * (0.8 + 0.4 * rnd(id, 6)), id, L.lift * (cut ? 0.3 : 0.5 + rnd(id, 8)) * (0.5 + 0.7 * step(20, 80, p[1])), d[2] > 0.5 && p[1] > 30 ? 5 : 3);
    }
  }
}
/** Cheveux. cut : ligne de chapeau (hauteur devant, derrière) au-dessus de laquelle rien n'est dessiné. */
export function hair(sew, o) {
  const st = HAIR[o.hair]; if (!st) return; const f = o.fem ? 1 : 0, S = refSdf(f), k = o.traits || {}, c0 = col(o.hairCol || "#2a1c12"), skin = col(o.skin || SKIN[1]), line = LINES[o.line || (f && st.line === "homme" ? "femme" : st.line)], seed = (o.seed || 0) % 97, cut = o.cut; const T = skull(f, S), D = [0, 0, 0], near = (a, e, off) => { const c = Math.cos(e); D[0] = Math.sin(a) * c; D[1] = Math.sin(e); D[2] = Math.cos(a) * c; const r = onSkull(T, D) + off; HR[0] = OH[0] + D[0] * r; HR[1] = OH[1] + D[1] * r; HR[2] = OH[2] + D[2] * r; return HR; };
  const nA = 36, nR = cut ? Math.min(6, st.n) : Math.min(10, st.n), pc = new Piece(sew, { finish: st.finish || "hair", tag: 1 }), wH = [B.Head, 1];
  const put = (p, c) => { const q = warp(p, k); return pc.pt(q[0] / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2], c, wH); };
  const edge = (a, y) => { let lo = -1.35, hi = 1.5; for (let n = 0; n < 14; n++) { const m = (lo + hi) / 2; near(a, m, 0); if (HR[1] < y) lo = m; else hi = m; } return (lo + hi) / 2; };
  const cols = [], tint = (a, r, h, d) => { const u = 0.5 + 0.5 * Math.sin(a * 23 + seed) * Math.sin(a * 57 + r * 0.35), v = vnoise(a * 9 + seed, r * 0.4); return shade(c0, 0.5 + 0.42 * v + 0.42 * u * u + 0.1 * d); };
  for (let i = 0; i < nA; i++) {
    const a = i / nA * 2 * Math.PI, sa = a > Math.PI ? a - 2 * Math.PI : a, deg = Math.abs(sa) * 180 / Math.PI, y0 = curve(line, deg) + (st.fall ? 0 : 3.2 * (vnoise(a * 8 + seed, 3) - 0.35) * step(66, 50, deg)), e0 = edge(a, y0);
    let e1 = Math.PI / 2; if (st.top) e1 = edge(a, Math.max(y0 + 1, lerp(y0 + 1, st.top, step(44, 72, deg)) + 14 * step(150, 180, deg))); if (cut) e1 = Math.min(e1, edge(a, Math.max(y0 + 1, lerp(cut[0], cut[1], (1 - Math.cos(a)) / 2))));
    const colm = [];
    for (let r = 0; r <= nR; r++) {
      const h = r / nR, e = lerp(e0, e1, st.top || cut ? h : h ** 0.86), base = near(a, e, 0), y = base[1], d = (y - y0) / 14, rise = smooth(Math.min(1, r / 2.2)), closing = st.top || cut ? smooth((nR - r) / 1.6) : 1;
      let t = st.t(sa, h, y); if (cut) t = Math.min(t, 6) * (0.4 + 0.6 * closing);
      const swirl = a * (st.freq || 12) + (st.part ? 5 * Math.sin(e) * Math.cos(a) : 0) + seed; let w = st.curl ? vnoise(a * 7 + seed, e * 6) * 0.6 + vnoise(a * 13, e * 11 + seed) * 0.5 - 0.5 : (Math.abs(Math.sin(swirl * 0.5 + 1.7 * vnoise(e * 4, a * 3 + seed))) - 0.5) * 0.9 + 0.5 * (vnoise(a * 11 + seed, e * 3) - 0.5);
      w *= st.rough * step(1, 0.75, h) + st.rough * 0.25; if (!st.fall && deg < 70) t *= lerp(0.38, 1, step(0, 26, y - y0)); t = Math.max(0.5, t * rise * closing + w * rise);
      const p = near(a, e, r === 0 ? 0.1 : t); let c = tint(a, r, h, w / (st.rough || 1)); if (r === 0) c = mix(c, skin, st.soft ? 0.6 : 0.42); else if (st.soft) c = mix(c, skin, st.soft * (r === 1 ? 0.75 : 0.45)); else if (r === 1) c = mix(c, skin, 0.12);
      if (st.top && r === nR) c = mix(c, skin, 0.6); if (st.top && deg < 50) c = mix(c, skin, 0.6); colm.push(put(p, c));
    }
    cols.push(colm);
  }
  const rows = Array.from({ length: nR + 1 }, (_, r) => cols.map(x => x[r])); const bare = st.top ? i => { const d = (i + 0.5) / nA * 360; return Math.min(d, 360 - d) < 50; } : null; for (let r = 1; r <= nR; r++) pc.bridge(rows[r - 1], rows[r], true, bare);
  if (!st.top && !cut) { const p = near(0, Math.PI / 2, st.t(0, 1, 116)); pc.cap(rows[nR], put(p, tint(0, nR, 1, 0))); }
  if (st.bun || st.tail) { // élastique, puis chignon ou queue de cheval
    const by = st.bun ? 30 : 44, bz = -108, ring = (x, y, z, r, ry2, c, wt, up) => { const l = []; for (let i = 0; i < 14; i++) { const t = i / 14 * 2 * Math.PI, g = 1 + 0.07 * Math.sin(t * 5 + y * 0.12) + 0.04 * Math.sin(t * 9); const v = [x + Math.sin(t) * r * g, y + Math.cos(t) * ry2 * g * up[0], z + Math.cos(t) * ry2 * g * up[1]], q = warp(v, k); l.push(pc.pt(q[0] / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2], shade(c, 0.8 + 0.35 * (i % 2)), wt)); } return l; };
    let prev = null; const path = st.bun ? [[by, -88, 12, 0], [by + 1, -99, 22, 0], [by + 2, -110, 27, 0], [by + 2, -122, 25, 0], [by + 1, -132, 15, 0], [by, -135.5, 3, 0]].map(([y, z, r]) => [y, z, r, [1, 0], 0]) : [[44, -92, 9, [1, 0], 0], [45, -102, 11, [1, 0.1], 0], [40, -114, 15, [0.8, -0.6], 0], [22, -122, 18, [0.3, -0.95], 0], [-6, -123, 18, [0, -1], 0.1], [-40, -121, 17, [0, -1], 0.35], [-78, -120, 14, [0, -1], 0.6], [-112, -121, 9, [0, -1], 0.75], [-132, -122, 2, [0, -1], 0.8]];
    for (const [y, z, r, up, low] of path) { const l = ring(0, y, z, r * (st.bun ? 1.12 : 1), r * 0.92, c0, [B.Head, 1 - low * 0.7, B.Neck, low * 0.35, B.Spine2, low * 0.35], up); if (prev) pc.bridge(prev, l); prev = l; }
  }
  if (st.locks) locks(put, pc, { st, S, f, cut, line, seed, c0, skin });
  if (st.fall) { // cheveux qui tombent : nappe extérieure et doublure, ouverte sur le visage
    const nC = 25, nF = 9, A0 = 60 * RAD, out = [], inn = [], yTop = 44;
    for (let i = 0; i < nC; i++) { const a = lerp(A0, 2 * Math.PI - A0, i / (nC - 1)), side = Math.min(1, Math.min(i, nC - 1 - i) / 3), co = [], ci = []; for (let j = 0; j <= nF; j++) { const u = j / nF, y = lerp(yTop, st.fall + 10 * (1 - side), u), head2 = near(a, edge(a, Math.max(y, -8)), 0), R0 = Math.hypot(head2[0], head2[2] - OH[2]), belly = 11 + 7 * Math.sin(Math.PI * Math.min(1, u * 1.1)) - 5 * u - 6 * (1 - side), g = 1.6 * Math.sin(a * 17 + seed + u * 2) * (0.3 + u), rr = Math.max(R0, 62) + belly + g + 9 * bump(Math.abs(Math.abs(a - Math.PI) - 1.45), 0, 0.42) * step(-52, -20, y); const low = step(-70, -170, y); const p = [Math.sin(a) * rr * (1 + 0.1 * low), y, OH[2] + Math.cos(a) * rr * (a > 1.6 && a < 4.7 ? 0.96 : 1)]; const wt = [B.Head, 1 - 0.75 * low, B.Neck, 0.3 * low, B.Spine2, 0.45 * low], c = tint(a, j, u, g / 2); const mk = (s, cc) => { const q = warp([p[0] * s, p[1], OH[2] + (p[2] - OH[2]) * s], k); return pc.pt(q[0] / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2], cc, wt); }; co.push(mk(1, c)); ci.push(mk(j === 0 ? 0.96 : 0.9, shade(c, 0.5))); } out.push(co); inn.push(ci); }
    for (let j = 1; j <= nF; j++) { pc.bridge(out.map(x => x[j]), out.map(x => x[j - 1]), false); pc.bridge(inn.map(x => x[j - 1]), inn.map(x => x[j]), false); }
    pc.bridge(inn.map(x => x[nF]), out.map(x => x[nF]), false); for (const [i, d] of [[0, 1], [nC - 1, -1]]) { const a = d > 0 ? inn[i] : out[i], b = d > 0 ? out[i] : inn[i]; for (let j = 1; j <= nF; j++) pc.quad(a[j], b[j], b[j - 1], a[j - 1]); }
  }
  pc.done();
}
/** Barbes : bouc, moustache, courte, pleine. */
export function facial(sew, o) {
  const kind = o.facial; if (!kind) return; const S = refSdf(0), k = o.traits || {}, c0 = col(o.hairCol || "#2a1c12"), skin = col(o.skin || SKIN[1]), seed = (o.seed || 0) % 53;
  const onFace = (x, y, off) => { let z = 130; for (let n = 0; n < 90; n++) { const d = sdf(S, x, y, z); if (d < 0.05) break; z -= Math.max(0.05, d * 0.9); if (z < -40) break; } const N = grad(S, [x, y, z]); return [x + N[0] * off, y + N[1] * off, z + N[2] * off]; };
  const sheet = (rows, wt) => { const pc = new Piece(sew, { finish: "hair", tag: 1 }), id = rows.map(r => r.map(([p, c, w]) => { const q = warp(p, k); return pc.pt(q[0] / 1000 + HEAD[0], q[1] / 1000 + HEAD[1], q[2] / 1000 + HEAD[2], c, w || wt); })); for (let r = 1; r < id.length; r++) pc.bridge(id[r], id[r - 1], false); pc.done(); };
  const tint = (i, j) => shade(c0, 0.75 + 0.45 * noise(i * 3 + seed, j * 7));
  if (kind !== "collier") { // moustache
    const big = kind === "moustache" ? 1 : kind === "bouc" ? 0.8 : 0.7, n = 13, rows = [[], [], [], []];
    for (let i = 0; i < n; i++) { const x = lerp(-28, 28, i / (n - 1)), a = Math.abs(x), yT = -51.5 - 0.004 * a * a - 0.12 * a, yB = -60.4 - 0.0125 * a * a + (a < 5 ? 0.8 : 0), th = big * (a < 3 ? 2.4 : 4.4) * (1 - step(20, 29, a) * 0.85); [[0, 0.2], [0.35, 0.9], [0.75, 1], [1.05, 0.25]].forEach(([t, q], r) => rows[r].push([onFace(x, lerp(yT, yB, t), th * q + 0.2), mix(tint(i, r), skin, r === 0 ? 0.35 : 0), a > 18 ? [B.Head, 0.4, x > 0 ? B.LipL : B.LipR, 0.6] : [B.Head, 1]])); }
    sheet(rows);
  }
  if (kind !== "moustache") { // menton et mâchoire
    const full = kind === "pleine" || kind === "courte" || kind === "collier", thick = kind === "pleine" ? 13 : kind === "courte" ? 4.5 : kind === "collier" ? 6 : 8, amax = full ? 80 * RAD : 17 * RAD, n = full ? 25 : 9, rows = Array.from({ length: 8 }, () => []);
    for (let i = 0; i < n; i++) { const a = lerp(-amax, amax, i / (n - 1)), d = Math.abs(a) / RAD, top = full ? curve([[0, -84], [10, -82], [17, -76], [22, -66], [34, -52], [50, -40], [64, -22], [80, 4]], d) : curve([[0, -84], [8, -83], [13, -78], [17, -73]], d), fade = 1 - 0.8 * step(52, 80, d) - (full ? 0 : 0.6 * step(10, 17, d));
      const eT = (() => { let lo = -1.45, hi = 0.6; for (let m = 0; m < 14; m++) { const q = (lo + hi) / 2, p = castFrom(S, a, q); if (p[1] < top) lo = q; else hi = q; } return (lo + hi) / 2; })(), eB = full ? lerp(-1.2, -0.95, step(0, 60, d)) : -1.12;
      for (let j = 0; j < 8; j++) { const u = j / 7, e = lerp(eT, eB, u), p = castFrom(S, a, e), N = grad(S, p), chin = bump(d, 0, 26), th = 0.2 + thick * fade * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.8)) * (0.45 + 0.55 * chin) + (j && j < 7 ? 1.2 * (noise(i * 5 + seed, j) - 0.5) : 0), drop = thick > 9 ? 9 * chin * step(0.3, 0.8, u) * step(1.2, 0.8, u) : 0; const jw = clamp(step(-20, -60, p[1]) * 0.95); rows[j].push([[p[0] + N[0] * th, p[1] + N[1] * th - drop, p[2] + N[2] * th], mix(tint(i, j), skin, j === 0 ? 0.4 : j === 7 ? 0.5 : 0), [B.Jaw, jw, B.Head, 1 - jw]]); } }
    sheet(rows);
  }
}
function castFrom(S, a, e) { const c = Math.cos(e), dx = Math.sin(a) * c, dy = Math.sin(e), dz = Math.cos(a) * c; let t = 25; for (let n = 0; n < 60; n++) { const d = sdf(S, dx * t, O1[1] + dy * t, O1[2] + dz * t); if (d > -0.03) break; t += Math.max(0.06, -d * 0.92); if (t > 170) break; } return [dx * t, O1[1] + dy * t, O1[2] + dz * t]; }
