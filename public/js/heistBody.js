// Corps des humains du mode Braquage : squelette de référence, volumes du buste, patrons (buste, bras, jambes, chaussures) et
// assemblage en une seule peau. Repère de travail : mètres, x vers la gauche du personnage, y en haut, z devant.
// Le corps est modelé bras baissés : les poses courantes (repos, marche) sont donc presque sans déformation.
import * as THREE from "three";

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const step = (a, b, x) => smooth((x - a) / (b - a));
export const bump = (x, c, w) => { const d = (x - c) / w; return Math.exp(-d * d); };
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Interpolation douce d'une liste [[x, valeur…], …] (x croissant). */
export function curve(pts, x, k = 1) {
  const n = pts.length; if (x <= pts[0][0]) return pts[0][k]; if (x >= pts[n - 1][0]) return pts[n - 1][k];
  let i = 0; while (pts[i + 1][0] < x) i++;
  const a = pts[i], b = pts[i + 1], h = b[0] - a[0], t = (x - a[0]) / h, p = pts[i - 1] || a, q = pts[i + 2] || b;
  const m0 = (b[k] - p[k]) / (b[0] - p[0] || 1) * h, m1 = (q[k] - a[k]) / (q[0] - a[0] || 1) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1;
}

// ---------- Squelette ----------
// Repos du modèle Soldier (pose en T, centimètres) : nom, parent, position, rotation. Les animations ne changent que les rotations.
const REST = [
  ["Hips", null, -0.16, 1.147, 106.131, 0, 0.70711, 0.70711, 0], ["Spine", "Hips", -0.038, 9.491, -1.392], ["Spine1", "Spine", -0.044, 11.072, -1.624], ["Spine2", "Spine1", -0.051, 12.654, -1.856],
  ["Neck", "Spine2", -0.057, 14.236, -2.088], ["Head", "Neck", 0, 3.28, 0.313],
  ["LeftShoulder", "Spine2", 6.729, 11.757, -2.058, 0.70711, 0.70711, 0, 0], ["LeftArm", "LeftShoulder", -3.179, 14.095, -0.059], ["LeftForeArm", "LeftArm", 0, 25.4, 0], ["LeftHand", "LeftForeArm", 0, 26.2, 0],
  ["RightShoulder", "Spine2", -6.824, 11.757, -2.118, 0, 0, 0.70711, 0.70711], ["RightArm", "RightShoulder", -3.184, 14.058, -0.059], ["RightForeArm", "RightArm", 0, 25.4, 0], ["RightHand", "RightForeArm", 0, 26.2, 0],
  ["LeftUpLeg", "Hips", 9.618, -5.272, -1.011, 1, 0, 0, 0], ["LeftLeg", "LeftUpLeg", 0.116, 43.345, -1.323], ["LeftFoot", "LeftLeg", -0.102, 44.292, 4.22, -0.70711, 0, 0, 0.70711], ["LeftToeBase", "LeftFoot", 2.599, 15.814, 11.814],
  ["RightUpLeg", "Hips", -9.941, -5.273, -1.212, 1, 0, 0, 0], ["RightLeg", "RightUpLeg", -0.104, 43.305, -2.032], ["RightFoot", "RightLeg", 0.117, 44.331, 4.727, -0.70711, 0, 0, 0.70711], ["RightToeBase", "RightFoot", -2.599, 16, 11.815],
];
const FINGERS = { // position des phalanges dans le repère de la phalange précédente
  Left: { Thumb: [[-1.925, 4.173, -1.511], [-1.731, 2.998, -1.731], [-2.107, 3.649, -2.107]], Index: [[-0.396, 14.669, -2.856], [0, 3.249, 0], [0, 2.66, 0]], Middle: [[0, 14.41, 0], [0, 3.259, 0], [0, 2.64, 0]], Ring: [[0.319, 13.191, 3.305], [0, 2.718, 0], [0, 2.134, 0]], Pinky: [[-0.522, 11.636, 5.614], [0, 1.559, 0], [0, 1.541, 0]] },
  Right: { Thumb: [[-2.027, 4.193, 1.472], [-1.747, 3.027, 1.747], [-2.123, 3.678, 2.123]], Index: [[-0.408, 14.637, 3.083], [0, 3.216, 0], [0, 2.638, 0]], Middle: [[0, 14.53, 0], [0, 3.127, 0], [0, 2.672, 0]], Ring: [[0.196, 12.771, -2.966], [0, 2.513, 0], [0, 2.197, 0]], Pinky: [[-0.462, 11.751, -5.651], [0, 1.68, 0], [0, 1.364, 0]] },
};
for (const side of ["Left", "Right"]) for (const f of ["Thumb", "Index", "Middle", "Ring", "Pinky"]) FINGERS[side][f].forEach((p, i) => REST.push([side + "Hand" + f + (i + 1), i ? side + "Hand" + f + i : side + "Hand", ...p]));
/** Os d'appoint (calculés, à mi-chemin entre deux os : les coudes, genoux, hanches et épaules gardent leur volume) et os du visage. */
const HALF = [["LeftHip", "Hips", "LeftUpLeg"], ["RightHip", "Hips", "RightUpLeg"], ["LeftKnee", "LeftUpLeg", "LeftLeg"], ["RightKnee", "RightUpLeg", "RightLeg"], ["LeftCap", "LeftShoulder", "LeftArm"], ["RightCap", "RightShoulder", "RightArm"], ["LeftElbow", "LeftArm", "LeftForeArm"], ["RightElbow", "RightArm", "RightForeArm"]];
export const FACE_BONES = ["LidL", "LidR", "LowL", "LowR", "EyeL", "EyeR", "Jaw", "LipL", "LipR", "BrowL", "BrowR"];
export const NAMES = [...REST.map(r => r[0]), ...HALF.map(h => h[0]), ...FACE_BONES];
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const POSED = []; // matrice de chaque os dans la pose de travail
export const JT = {}; // position des articulations dans cette pose
export const ARM = { a: new THREE.Vector3(0.5, -0.866, 0.02).normalize(), f: new THREE.Vector3(0.24, -0.955, 0.17).normalize() };
{
  const root = new THREE.Matrix4().makeRotationY(Math.PI).multiply(new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), new THREE.Vector3(0.01, 0.01, 0.01)));
  const at = {}, one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), T = new THREE.Matrix4();
  const world = [];
  REST.forEach((r, i) => { at[r[0]] = i; const m = new THREE.Matrix4().compose(new THREE.Vector3(r[2], r[3], r[4]), r.length > 5 ? new THREE.Quaternion(r[5], r[6], r[7], r[8]).normalize() : new THREE.Quaternion(), one); world[i] = m.premultiply(r[1] ? world[at[r[1]]] : root); });
  const kids = i => REST.flatMap((r, k) => r[1] === REST[i][0] ? [k, ...kids(k)] : []);
  const turn = (name, child, dir) => { // tourne l'os (et sa suite) pour qu'il pointe vers dir
    const i = at[name], a = new THREE.Vector3().setFromMatrixPosition(world[i]), b = new THREE.Vector3().setFromMatrixPosition(world[at[child]]).sub(a).normalize();
    T.makeTranslation(a.x, a.y, a.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(b, dir))).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
    for (const k of [i, ...kids(i)]) world[k].premultiply(T);
  };
  for (const [s, x] of [["Left", 1], ["Right", -1]]) { turn(s + "Arm", s + "ForeArm", new THREE.Vector3(ARM.a.x * x, ARM.a.y, ARM.a.z)); turn(s + "ForeArm", s + "Hand", new THREE.Vector3(ARM.f.x * x, ARM.f.y, ARM.f.z)); }
  REST.forEach((r, i) => { POSED[i] = world[i]; JT[r[0]] = p.setFromMatrixPosition(world[i]).clone(); });
  for (const [n, , c] of HALF) { JT[n] = JT[c].clone(); POSED[B[n]] = new THREE.Matrix4().makeTranslation(JT[n].x, JT[n].y, JT[n].z); }
}
const INV = POSED.map(m => m && m.clone().invert());
const QBIND = POSED.map(m => m && new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)).invert());
export const posed = name => POSED[B[name]];
const mp = new THREE.Vector3(), mq = new THREE.Quaternion(), mq2 = new THREE.Quaternion(), ms = new THREE.Vector3();

/** Tête agrandie d'un rien (autour de la nuque) : 7,7 têtes de haut. */
const BIG = 1.06;
/** Squelette d'un personnage : ses os habituels, les os d'appoint et ceux du visage. faceAt : position (repère de travail) des os du visage. */
export function makeSkeleton(bones, faceAt, nodes, over = {}) {
  const list = [], inv = [];
  REST.forEach((r, i) => { list.push(bones[r[0]] || bones.Hips); inv.push((bones[r[0]] ? over[r[0]] || INV[i] : INV[0]).clone()); });
  const helpers = HALF.map(([n, a, b], k) => { const h = new THREE.Bone(); h.name = n; h.matrixAutoUpdate = false; h.matrixWorldAutoUpdate = false; list.push(h); inv.push(INV[B[n]].clone()); return { h, a: bones[a], b: bones[b], qa: QBIND[B[a]], qb: QBIND[B[b]] }; });
  const face = {}, head = new THREE.Matrix4().makeScale(BIG, BIG, BIG).multiply(INV[B.Head]); inv[B.Head] = head.clone();
  for (const n of FACE_BONES) {
    const o = new THREE.Bone(), at = faceAt?.[n]; o.name = "visage"; list.push(o); face[n] = o;
    if (!at) { inv.push(head.clone()); list[list.length - 1] = bones.Head; continue; }
    // même orientation que le repère de travail : leurs rotations se lisent directement (x : hausser, y : tourner)
    const m = new THREE.Matrix4().makeTranslation(at[0], at[1], at[2]); inv.push(m.clone().invert());
    m.premultiply(head).decompose(o.position, o.quaternion, o.scale); o.userData.q0 = o.quaternion.clone(); o.userData.p0 = o.position.clone(); bones.Head.add(o); nodes.push(o);
  }
  const sk = new THREE.Skeleton(list, inv), update = sk.update;
  sk.update = function () {
    const s = helpers[0].a.matrixWorld.elements, k = 100 * Math.hypot(s[0], s[1], s[2]);
    for (const { h, a, b, qa, qb } of helpers) {
      a.matrixWorld.decompose(mp, mq, ms); mq.multiply(qa); b.matrixWorld.decompose(mp, mq2, ms); mq2.multiply(qb);
      h.matrixWorld.compose(mp, mq.slerp(mq2, 0.5), ms.setScalar(k));
    }
    update.call(this);
  };
  return { skeleton: sk, face };
}

// ---------- Couleurs ----------
const COL = new Map();
/** Couleur « #rrggbb » en valeurs linéaires [r, v, b] (gardée en mémoire). */
export function col(c) { if (Array.isArray(c)) return c; let v = COL.get(c); if (!v) { const k = new THREE.Color(c); COL.set(c, v = [k.r, k.g, k.b]); } return v; }
export const mix = (a, b, t) => { a = col(a); b = col(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
export const shade = (c, k) => { c = col(c); return [c[0] * k, c[1] * k, c[2] * k]; };

// ---------- Assemblage ----------
/** Matières de la palette : [rugosité, métal]. Chaque sommet pointe vers la sienne (une seule matière pour toute la personne). */
export const FINISH = { cloth: [0.86, 0], wool: [0.94, 0], satin: [0.42, 0], leather: [0.42, 0], shoe: [0.24, 0], skin: [0.52, 0], lips: [0.38, 0], hair: [0.64, 0], metal: [0.28, 0.9], gold: [0.3, 0.95], rubber: [0.75, 0], plastic: [0.42, 0], glass: [0.06, 0.2], eye: [0.12, 0], paper: [0.95, 0], nylon: [0.6, 0], wet: [0.2, 0] };
const FIN = Object.keys(FINISH); export const finishIndex = n => Math.max(0, FIN.indexOf(n));

export class Sew {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.t = []; this.b = []; this.w = []; this.i = []; this.ao = []; this.q = []; this.parts = 0; }
  get count() { return this.p.length / 3; }
}
/** Pièce : points et faces d'une même surface ; les normales sont lissées sur toute la pièce. */
export class Piece {
  constructor(sew, { finish = "cloth", weigh = null, tint = null, tag = 0 } = {}) { this.s = sew; this.id = ++sew.parts; this.first = sew.count; this.tri0 = sew.i.length; this.finish = finishIndex(finish); this.weigh = weigh; this.tint = tint; this.tag = tag; }
  pt(x, y, z, c, w) {
    const s = this.s, i = s.count; s.p.push(x, y, z); s.n.push(0, 0, 0); c = col(c ?? this.tint ?? [1, 1, 1]); s.c.push(c[0], c[1], c[2]); s.f.push(this.finish); s.t.push(this.tag); s.q.push(this.id);
    put(s, w || this.weigh(x, y, z)); return i;
  }
  tri(a, b, c) { if (a !== b && b !== c && a !== c) this.s.i.push(a, b, c); }
  quad(a, b, c, d) { // coupe la case par sa diagonale la plus courte
    const p = this.s.p, l = (i, j) => (p[3 * i] - p[3 * j]) ** 2 + (p[3 * i + 1] - p[3 * j + 1]) ** 2 + (p[3 * i + 2] - p[3 * j + 2]) ** 2;
    if (l(a, c) <= l(b, d)) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, b, d); this.tri(b, c, d); }
  }
  /** Relie deux rangées (la première en bas, angles croissants) ; skip(i) : case laissée ouverte. */
  bridge(low, high, closed = true, skip = null) { const n = low.length, m = closed ? n : n - 1; for (let i = 0; i < m; i++) { if (skip?.(i)) continue; const j = (i + 1) % n; this.quad(low[i], low[j], high[j], high[i]); } }
  /** Ferme une rangée par un point central. up : la face regarde du côté de la rangée suivante. */
  cap(ring, center, up = true) { for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; if (up) this.tri(ring[i], ring[j], center); else this.tri(ring[j], ring[i], center); } }
  /** Normales lisses (pondérées par l'aire) pour tous les points de la pièce. */
  done() {
    const { p, n, i } = this.s;
    for (let t = this.tri0; t < i.length; t += 3) {
      const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
    }
    for (let k = this.first * 3; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
    return this;
  }
}
/** Quatre os au plus par sommet, les plus lourds. w : [os, poids, os, poids…]. */
function put(s, w) {
  let m = 0, tot = 0; const b = [0, 0, 0, 0], v = [0, 0, 0, 0];
  for (let i = 0; i < w.length; i += 2) {
    if (!(w[i + 1] > 0.004)) continue; let k = -1; for (let j = 0; j < m; j++) if (b[j] === w[i]) k = j;
    if (k >= 0) { v[k] += w[i + 1]; continue; }
    if (m < 4) { b[m] = w[i]; v[m++] = w[i + 1]; } else { let lo = 0; for (let j = 1; j < 4; j++) if (v[j] < v[lo]) lo = j; if (w[i + 1] > v[lo]) { b[lo] = w[i]; v[lo] = w[i + 1]; } }
  }
  for (let j = 0; j < 4; j++) tot += v[j]; if (!tot) { b[0] = 0; v[0] = tot = 1; }
  s.b.push(b[0], b[1], b[2], b[3]); s.w.push(v[0] / tot, v[1] / tot, v[2] / tot, v[3] / tot);
}

// ---------- Poids (quel os entraîne quel point) ----------
const SPINE = [["Hips", 0], ["Spine", 1.115], ["Spine1", 1.225], ["Spine2", 1.345], ["Neck", 1.532]].map(([n, y]) => [B[n], y]);
const PLATE = { c: [0.172, 1.447, -0.056], n: [0.95, -0.312, 0] }; // couture d'emmanchure
const half3 = (out, a, h, b, u, k = 1) => { out.push(a, k * Math.max(0, 1 - 2 * u), h, k * (1 - Math.abs(2 * u - 1)), b, k * Math.max(0, 2 * u - 1)); };
/** Buste (jusqu'au cou), avec la part des bras près des emmanchures et des cuisses sous les hanches (leg : 0 = rien, 1 = pantalon). */
export function wTorso(x, y, z, leg = 0, soft = 0.035) {
  const out = []; let left = 1; const L = x > 0, ax = Math.abs(x);
  // épaule
  const dx = ax - PLATE.c[0], dy = y - PLATE.c[1], dz = z - PLATE.c[2], d = dx * PLATE.n[0] + dy * PLATE.n[1], near = step(0.17, 0.085, Math.hypot(dx, dy, dz));
  if (near > 0 && y > 1.27) { const u = clamp(0.5 + d / 0.12) * near; if (u > 0) { const cap = B[L ? "LeftCap" : "RightCap"], arm = B[L ? "LeftArm" : "RightArm"]; const h = u < 0.5 ? 2 * u : 2 - 2 * u, a = Math.max(0, 2 * u - 1); out.push(cap, h, arm, a); left = 1 - h - a; } }
  const cl = left * 0.75 * step(0.06, 0.16, ax) * step(1.4, 1.49, y); if (cl > 0) { out.push(B[L ? "LeftShoulder" : "RightShoulder"], cl); left -= cl; }
  if (leg > 0) { const u = leg * hipU(ax, y); if (u > 0) { const s = step(-soft, soft, x), h = (u < 0.5 ? 2 * u : 2 - 2 * u) * left, t = Math.max(0, 2 * u - 1) * left; out.push(B.LeftHip, h * s, B.RightHip, h * (1 - s), B.LeftUpLeg, t * s, B.RightUpLeg, t * (1 - s)); left -= h + t; } }
  let i = 0; while (i < 4 && y > SPINE[i + 1][1]) i++;
  // fondu de 9 cm de part et d'autre de chaque vertèbre
  let acc = 0; for (let k = 0; k <= 4; k++) { const lo = k ? step(SPINE[k][1] - 0.05, SPINE[k][1] + 0.05, y) : 1, hi = k < 4 ? step(SPINE[k + 1][1] - 0.05, SPINE[k + 1][1] + 0.05, y) : 0, w = Math.max(0, lo - hi); if (w > 0) out.push(SPINE[k][0], w * left); acc += w; }
  return out;
}
export const hipU = (ax, y) => clamp(0.5 + ((ax - 0.083) * 0.42 - (y - 0.952) * 0.907) / 0.17);
/** Jambe (pantalon) : hanche, cuisse, genou, tibia. */
export function wLeg(x, y, z, side) {
  const L = side > 0, out = [], ax = x * side, u = hipU(ax, y), s = step(-0.03, 0.03, ax);
  if (y < 0.72) { half3(out, B[L ? "LeftUpLeg" : "RightUpLeg"], B[L ? "LeftKnee" : "RightKnee"], B[L ? "LeftLeg" : "RightLeg"], clamp(0.5 + (JT.LeftLeg.y - y) / 0.15)); return out; }
  const h = u < 0.5 ? 2 * u : 2 - 2 * u, t = Math.max(0, 2 * u - 1), a = Math.max(0, 1 - 2 * u);
  out.push(B.Hips, a, B[L ? "LeftHip" : "RightHip"], h * s, B[L ? "RightHip" : "LeftHip"], h * (1 - s), B[L ? "LeftUpLeg" : "RightUpLeg"], t * s, B[L ? "RightUpLeg" : "LeftUpLeg"], t * (1 - s)); return out;
}
/** Bras : s = distance le long du bras depuis l'emmanchure, d = distance au plan d'emmanchure. */
export function wArm(side, s, d) {
  const L = side > 0, out = [];
  if (s < 0.1) { const u = clamp(0.5 + d / 0.12); if (u < 1) { const h = u < 0.5 ? 2 * u : 2 - 2 * u; out.push(B[L ? "LeftCap" : "RightCap"], h, B[L ? "LeftArm" : "RightArm"], Math.max(0, 2 * u - 1), B[L ? "LeftShoulder" : "RightShoulder"], Math.max(0, 1 - 2 * u) * 0.75, B.Spine2, Math.max(0, 1 - 2 * u) * 0.25); return out; } }
  half3(out, B[L ? "LeftArm" : "RightArm"], B[L ? "LeftElbow" : "RightElbow"], B[L ? "LeftForeArm" : "RightForeArm"], clamp(0.5 + (s - ARMLINE.elbow) / 0.12)); return out;
}
export const wBone = (...names) => { const l = names.flatMap((n, i) => typeof n === "number" ? [] : [B[n], typeof names[i + 1] === "number" ? names[i + 1] : 1]); return () => l; };

// ---------- Volumes du buste (sans les bras) ----------
const EL = (x, y, z, rx, ry, rz, k = 0.05) => [0, k, x, y, z, 1 / rx, 1 / ry, 1 / rz, 0];
const RC = (a, b, ra, rb, k = 0.04) => [1, k, ...a, b[0] - a[0], b[1] - a[1], b[2] - a[2], ra, rb];
function dist(S, x, y, z) {
  x = Math.abs(x); let d = 1;
  for (const s of S) {
    let e;
    if (s[0] === 0) { const a = (x - s[2]) * s[5], b = (y - s[3]) * s[6], c = (z - s[4]) * s[7], k0 = Math.sqrt(a * a + b * b + c * c); if (k0 < 1e-6) e = -0.05; else { const a1 = a * s[5], b1 = b * s[6], c1 = c * s[7]; e = k0 * (k0 - 1) / Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1); } }
    else { const px = x - s[2], py = y - s[3], pz = z - s[4], h = clamp((px * s[5] + py * s[6] + pz * s[7]) / (s[5] * s[5] + s[6] * s[6] + s[7] * s[7])), a = px - h * s[5], b = py - h * s[6], c = pz - h * s[7]; e = Math.sqrt(a * a + b * b + c * c) - s[8] - (s[9] - s[8]) * h; }
    const k = s[1], h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
}
/** Carrures : fem (0 homme, 1 femme), fat (0 sec … 1 rond), mus (0 … 1). */
function torsoVolumes({ fem = 0, fat = 0.3, mus = 0.4 }) {
  const f = fem, g = Math.max(0, fat - 0.3) / 0.7, th = Math.max(0, 0.3 - fat) / 0.3, m = mus - 0.4;
  const w = v => v * (1 - 0.05 * th + 0.1 * g);
  return [
    EL(0, 0.985, -0.012 + 0.012 * g, w(0.166 + 0.004 * f), 0.125, 0.11 + 0.02 * g, 0.05),
    EL(0.075, 0.935 + 0.004 * f, -0.06 - 0.006 * f, 0.085 + 0.004 * f, 0.085, 0.074 + 0.007 * f + 0.008 * g, 0.05),
    EL(0.092, 0.86, 0, 0.084 + 0.008 * g, 0.13, 0.088 + 0.008 * g, 0.05),
    EL(0, 1.105 - 0.01 * g, 0.002 + 0.042 * g, 0.143 - 0.018 * f - 0.008 * th + 0.04 * g, 0.15, 0.098 - 0.006 * f - 0.007 * th + 0.052 * g, 0.06),
    EL(0, 1.3, -0.032 + 0.008 * g, w(0.158 - 0.016 * f + 0.01 * m), 0.19, 0.117 - 0.008 * f + 0.012 * g + 0.01 * m, 0.06),
    EL(0, 1.42, -0.056, 0.16 - 0.012 * f + 0.008 * m, 0.082, 0.084, 0.05),
    f > 0.5 ? EL(0.066, 1.338, 0.044 + 0.008 * g, 0.064, 0.064, 0.056 + 0.01 * g, 0.03) : EL(0.072, 1.362, 0.02 + 0.02 * m, 0.084 + 0.012 * m, 0.062, 0.056 + 0.02 * m + 0.012 * g, 0.045),
    EL(0.084, 1.355, -0.098, 0.08 + 0.016 * m, 0.12, 0.046 + 0.012 * m + 0.006 * g, 0.06),
    EL(0.176 - 0.014 * f + 0.004 * m, 1.45, -0.057, 0.044 + 0.006 * m, 0.06, 0.06 + 0.004 * m, 0.05),
    RC([0.04, 1.51 + 0.01 * m, -0.07], [0.165 - 0.012 * f, 1.472, -0.062], 0.042 + 0.012 * m, 0.032, 0.045),
  ];
}
export const VS = 1.345, V0 = 0.8, V1 = 1.545; // hauteur où les rangées commencent à passer sur les épaules
const zc = y => curve([[0.8, -0.005], [0.95, -0.012], [1.1, -0.008], [1.25, -0.03], [1.345, -0.045]], y);
/** Rayon (origine et direction) des rangées du buste. t : angle (0 devant, π/2 gauche), v : hauteur jusqu'à VS, puis montée vers le cou. */
export function rayAt(t, v, o) {
  if (v <= VS) { o[0] = 0; o[1] = v; o[2] = zc(v); o[3] = Math.sin(t); o[4] = 0; o[5] = Math.cos(t); return o; }
  const e = (v - VS) / (V1 - VS), c = Math.cos(t), s2 = Math.sin(t) ** 2, top = lerp(c > 0 ? 1.01 : 1.2, 1.13, s2), el = e * top;
  o[0] = 0; o[1] = VS + 0.022 * e; o[2] = -0.045; o[3] = Math.sin(t) * Math.cos(el); o[4] = Math.sin(el); o[5] = c * Math.cos(el); return o;
}
const NT = 72, NV = 60, ry = [0, 0, 0, 0, 0, 0];
const FORMS = new Map();
/** Buste nu : table des rayons par angle et hauteur, calculée une fois par carrure. */
export function form(build = {}) {
  const key = [build.fem || 0, build.fat ?? 0.3, build.mus ?? 0.4].join(); let M = FORMS.get(key); if (M) return M;
  const S = torsoVolumes(build), R = new Float32Array((NT + 1) * (NV + 1));
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NT / 2; i++) {
    rayAt(i / NT * 2 * Math.PI, V0 + (V1 - V0) * j / NV, ry); let t = 0.03;
    for (let n = 0; n < 48; n++) { const d = dist(S, ry[0] + ry[3] * t, ry[1] + ry[4] * t, ry[2] + ry[5] * t); if (d > -0.0003) break; t += Math.max(0.0008, -d * 0.9); if (t > 0.5) break; }
    R[j * (NT + 1) + i] = R[j * (NT + 1) + NT - i] = t;
  }
  FORMS.set(key, M = { build, S, R, key }); return M;
}
const wrapT = t => { t = t / (2 * Math.PI) % 1; return (t < 0 ? t + 1 : t) * NT; };
export function sampleR(R, t, v) {
  const a = wrapT(t), b = clamp((v - V0) / (V1 - V0)) * NV, i = Math.min(NT - 1, Math.floor(a)), j = Math.min(NV - 1, Math.floor(b)), x = a - i, y = b - j, W = NT + 1;
  // lissage cubique selon l'angle, linéaire en hauteur
  const row = q => { const k = q * W, p0 = R[k + (i ? i - 1 : NT - 1)], p1 = R[k + i], p2 = R[k + i + 1], p3 = R[k + (i + 2 > NT ? i + 2 - NT : i + 2)]; return p1 + 0.5 * x * (p2 - p0 + x * (2 * p0 - 5 * p1 + 4 * p2 - p3 + x * (3 * (p1 - p2) + p3 - p0))); };
  return lerp(row(j), row(j + 1), y);
}
/** Vêtement du buste : le tissu tombe des épaules, de la poitrine et du ventre, et ne suit pas les creux.
 *  ease : aisance, hull : 0 colle au corps … 1 tendu, hang : pente maximale vers l'intérieur en descendant (petit = tombe droit), waist : cintrage. */
const SHELLS = new Map();
export function shell(M, { ease = 0.008, hull = 0.6, hang = 0.5, waist = 0, flare = 0, tuck = 0, belly = 0, id = "" } = {}) {
  const key = [M.key, ease, hull, hang, waist, flare, tuck, belly, id].join("|"); let R = SHELLS.get(key); if (R) return R;
  const W = NT + 1; R = Float32Array.from(M.R);
  const X = new Float64Array(NT), Y = new Float64Array(NT);
  for (let j = 0; j <= NV; j++) { // creux tendus : enveloppe convexe de chaque tranche
    const v = V0 + (V1 - V0) * j / NV, k = hull * (v > VS ? step(VS + 0.09, VS, v) : 1); if (k > 0) {
      for (let i = 0; i < NT; i++) { const a = i / NT * 2 * Math.PI, r = R[j * W + i]; X[i] = Math.sin(a) * r; Y[i] = Math.cos(a) * r; }
      for (let i = 0; i < NT; i++) { const a = i / NT * 2 * Math.PI, sx = Math.sin(a), sy = Math.cos(a); let best = R[j * W + i];
        for (let p = 1; p < NT / 3; p++) { const A = (i - p + NT) % NT; for (let q = 1; q < NT / 3; q += 2) { const Bq = (i + q) % NT, dx = X[Bq] - X[A], dy = Y[Bq] - Y[A], den = sx * dy - sy * dx; if (Math.abs(den) < 1e-9) continue; const r = (X[A] * dy - Y[A] * dx) / den; if (r > best) best = r; } }
        R[j * W + i] = lerp(M.R[j * W + i], best, k); }
    }
    for (let i = 0; i < NT; i++) R[j * W + i] += ease;
  }
  const dv = (V1 - V0) / NV, js = Math.round((VS - V0) / dv);
  for (let i = 0; i < NT; i++) for (let j = js; j >= 0; j--) { const v = V0 + dv * j, up = R[(j + 1) * W + i], h = hang * (1 + 1.5 * waist * bump(v, 1.2, 0.06)); R[j * W + i] = Math.max(R[j * W + i], up - h * dv); }
  if (waist || flare || belly) for (let j = 0; j <= js; j++) { const v = V0 + dv * j; for (let i = 0; i < NT; i++) { const s = Math.abs(Math.sin(i / NT * 2 * Math.PI)), c = Math.cos(i / NT * 2 * Math.PI); R[j * W + i] += -waist * 0.02 * bump(v, 1.17, 0.07) * s + flare * step(1.08, 0.86, v) + belly * Math.max(0, c) * bump(v, 1.1, 0.09); R[j * W + i] = Math.max(R[j * W + i], M.R[j * W + i] + ease * 0.6); } }
  for (let j = 0; j <= NV; j++) R[j * W + NT] = R[j * W];
  SHELLS.set(key, R); return R;
}
const RP = [0, 0, 0, 0, 0, 0];
/** Point de la surface R à l'angle t et à la hauteur v, décollé de off. */
export function surf(R, t, v, off = 0, out = [0, 0, 0]) { rayAt(t, v, RP); const r = sampleR(R, t, v) + off; out[0] = RP[0] + RP[3] * r; out[1] = RP[1] + RP[4] * r; out[2] = RP[2] + RP[5] * r; return out; }
/** (angle, hauteur) du point de la surface qui se trouve à (x, y), devant (front) ou derrière. */
export function onSurf(R, x, y, front = true) {
  let t = front ? Math.atan2(x, 0.1) : Math.PI - Math.atan2(x, 0.1), v = y; const P = [0, 0, 0];
  for (let n = 0; n < 14; n++) { surf(R, t, v, 0, P); const r = Math.max(0.05, Math.abs(P[2] + 0.04)); t += (front ? 1 : -1) * (x - P[0]) / r * 0.8; v = clamp(v + (y - P[1]) * (v > VS ? 1.25 : 1), V0, V1); }
  return [t, v];
}

// ---------- Bras ----------
/** Ligne du bras : de l'emmanchure au poignet. */
export const ARMLINE = (() => {
  const a = [PLATE.c[0], PLATE.c[1], PLATE.c[2]], e = JT.LeftForeArm, w = JT.LeftHand, m = [0.2145, 1.424, -0.057];
  const pts = [a, m, [lerp(m[0], e.x, 0.5), lerp(m[1], e.y, 0.5), lerp(m[2], e.z, 0.5)], [e.x, e.y, e.z], [lerp(e.x, w.x, 0.5), lerp(e.y, w.y, 0.5), lerp(e.z, w.z, 0.5)], [w.x, w.y, w.z], [w.x + ARM.f.x * 0.05, w.y + ARM.f.y * 0.05, w.z + ARM.f.z * 0.05]];
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const tab = pts.map((p, i) => [L[i], ...p]); return { tab, elbow: L[3], wrist: L[5], len: L[6] };
})();
const AF = { c: [0, 0, 0], d: [0, 0, 0], u: [0, 0, 0], l: [0, 0, 0] };
/** Repère du bras à la distance s : centre, direction, côté extérieur (u) et avant (l). */
export function armFrame(s, F = AF) {
  const T = ARMLINE.tab, h = 0.012; for (let k = 0; k < 3; k++) { F.c[k] = curve(T, s, k + 1); F.d[k] = curve(T, Math.min(ARMLINE.len, s + h), k + 1) - curve(T, Math.max(0, s - h), k + 1); }
  let l = Math.hypot(...F.d); for (let k = 0; k < 3; k++) F.d[k] /= l;
  const q = smooth(s / 0.075); // la première rangée est dans le plan de l'emmanchure
  for (let k = 0; k < 3; k++) F.d[k] = lerp(PLATE.n[k], F.d[k], q); l = Math.hypot(...F.d); for (let k = 0; k < 3; k++) F.d[k] /= l;
  // u : vers le haut / l'extérieur ; l : vers l'avant
  const d = F.d; F.l[0] = 0; F.l[1] = 0; F.l[2] = 1; const dz = d[2]; for (let k = 0; k < 3; k++) F.l[k] -= dz * d[k]; l = Math.hypot(...F.l); for (let k = 0; k < 3; k++) F.l[k] /= l;
  F.u[0] = F.l[1] * d[2] - F.l[2] * d[1]; F.u[1] = F.l[2] * d[0] - F.l[0] * d[2]; F.u[2] = F.l[0] * d[1] - F.l[1] * d[0]; return F;
}
/** Bras nu : rayon à la distance s, angle a (0 : dehors / dessus, π/2 : devant). */
export function armR(M, s, a) {
  const { fem = 0, fat = 0.3, mus = 0.4 } = M.build, E = ARMLINE.elbow, W = ARMLINE.wrist, c = Math.cos(a), n = Math.sin(a), k = 1 + 0.35 * (fat - 0.3) - 0.13 * fem;
  let r = curve([[0, 0.055], [0.06, 0.054], [0.12, 0.049], [E - 0.06, 0.044], [E, 0.041], [E + 0.05, 0.044], [E + 0.11, 0.039], [W - 0.05, 0.03], [W, 0.0285], [W + 0.06, 0.03]], s) * k;
  r += (0.004 + 0.012 * mus) * (bump(s, E * 0.56, 0.05) * Math.max(0, n) + 0.8 * bump(s, E * 0.5, 0.05) * Math.max(0, -n)) * (1 - 0.6 * fem) + 0.008 * mus * bump(s, 0.07, 0.04) * Math.max(0, c);
  r += 0.004 * bump(s, E + 0.045, 0.035) * Math.abs(c) + 0.003 * bump(s, E, 0.018) * Math.max(0, -n); // avant-bras plus large, pointe du coude
  const flat = step(W - 0.09, W, s); r *= 1 + flat * (0.16 * n * n - 0.12 * c * c); return r;
}
/** Point du bras. side : 1 gauche, -1 droite. */
export function armPt(side, s, a, r, out = [0, 0, 0]) { const F = armFrame(s), c = Math.cos(a), n = Math.sin(a); for (let k = 0; k < 3; k++) out[k] = F.c[k] + r * (c * F.u[k] + n * F.l[k]); out[0] *= side; return out; }

// ---------- Jambes ----------
export const LEGLINE = [[0.02, 0.1, -0.03], [0.13, 0.0985, -0.026], [0.32, 0.1, -0.008], [0.575, 0.1, 0.012], [0.75, 0.1, 0.004], [0.88, 0.095, 0], [0.96, 0.09, 0]];
/** Jambe nue : demi-largeurs [x, z avant, z arrière] à la hauteur y. */
export function legR(M, y, a) {
  const { fem = 0, fat = 0.3, mus = 0.4 } = M.build, k = 1 + 0.28 * (fat - 0.3) + 0.03 * fem, s = Math.sin(a), c = Math.cos(a);
  let r = curve([[0.08, 0.036], [0.13, 0.036], [0.22, 0.041], [0.34, 0.054], [0.43, 0.055], [0.52, 0.053], [0.58, 0.056], [0.68, 0.066], [0.8, 0.079], [0.9, 0.086]], y) * k;
  r += (0.01 + 0.008 * mus) * bump(y, 0.39, 0.07) * Math.max(0, -c) + 0.006 * bump(y, 0.72, 0.1) * Math.max(0, c) + 0.005 * bump(y, 0.565, 0.035) * Math.max(0, c); // mollet, cuisse, rotule
  return r * (1 + 0.04 * s * s * step(0.6, 0.85, y));
}
export const legC = y => [curve(LEGLINE, y, 1), curve(LEGLINE, y, 2)];

// ---------- Ombres de contact : densité du personnage dans une grille, lue juste au-dessus de chaque point ----------
export function occlude(sew, strength = 1) {
  const H = 0.022, X0 = -0.62, Y0 = -0.04, Z0 = -0.36, NX = 58, NY = 90, NZ = 34, G = new Float32Array(NX * NY * NZ), { p, n, i } = sew, idx = (x, y, z) => x + NX * (y + NY * z);
  // chaque triangle dépose sa surface à son centre (et à ses sommets) : les creux entourés de matière se remplissent
  for (let t = 0; t < i.length; t += 3) {
    const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const area = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / (H * H), m = Math.max(1, Math.ceil(area)), w = Math.min(1, area) ;
    for (let q = 0; q < m && q < 12; q++) { let r1 = (q * 0.618 + 0.33) % 1, r2 = (q * 0.382 + 0.33) % 1; if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; } const x = Math.floor((p[a] + ux * r1 + vx * r2 - X0) / H), y = Math.floor((p[a + 1] + uy * r1 + vy * r2 - Y0) / H), z = Math.floor((p[a + 2] + uz * r1 + vz * r2 - Z0) / H); if (x > 0 && y > 0 && z > 0 && x < NX - 1 && y < NY - 1 && z < NZ - 1) { const k = idx(x, y, z); G[k] = Math.min(1, G[k] + w); } }
  }
  const blur = src => { const o = new Float32Array(src.length); for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) { let k = idx(1, y, z); for (let x = 1; x < NX - 1; x++, k++) o[k] = (2 * src[k] + src[k - 1] + src[k + 1] + src[k - NX] + src[k + NX] + src[k - NX * NY] + src[k + NX * NY]) / 8; } return o; };
  const A = blur(G), C = blur(blur(A)), read = (g, x, y, z) => { x = clamp((x - X0) / H - 0.5, 0, NX - 2); y = clamp((y - Y0) / H - 0.5, 0, NY - 2); z = clamp((z - Z0) / H - 0.5, 0, NZ - 2); const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), k = idx(a, b, c), u = x - a, v = y - b, w = z - c, l = (q, r) => q + (r - q) * u; return lerp(lerp(l(g[k], g[k + 1]), l(g[k + NX], g[k + NX + 1]), v), lerp(l(g[k + NX * NY], g[k + NX * NY + 1]), l(g[k + NX * NY + NX], g[k + NX * NY + NX + 1]), v), w); };
  const out = sew.ao = new Float32Array(p.length / 3);
  for (let k = 0, j = 0; k < p.length; k += 3, j++) { const x = p[k], y = p[k + 1], z = p[k + 2], a = n[k], b = n[k + 1], c = n[k + 2], near = read(A, x + a * 0.034, y + b * 0.034, z + c * 0.034), far = read(C, x + a * 0.075, y + b * 0.075, z + c * 0.075); out[j] = 1 - strength * clamp(0.62 * step(0.1, 0.62, near) + 0.45 * step(0.05, 0.4, far), 0, 0.72); }
}

/** Géométrie finale : tout est rangé au plus serré (≈ 40 octets par sommet). */
/** Enlève les points qui ne servent plus à aucune face. */
export function compact(sew) {
  const n = sew.count, map = new Int32Array(n).fill(-1); for (const k of sew.i) map[k] = 0; let m = 0;
  for (let k = 0; k < n; k++) if (map[k] === 0) { map[k] = m; if (m !== k) { for (let j = 0; j < 3; j++) { sew.p[3 * m + j] = sew.p[3 * k + j]; sew.n[3 * m + j] = sew.n[3 * k + j]; sew.c[3 * m + j] = sew.c[3 * k + j]; } for (let j = 0; j < 4; j++) { sew.b[4 * m + j] = sew.b[4 * k + j]; sew.w[4 * m + j] = sew.w[4 * k + j]; } sew.f[m] = sew.f[k]; sew.t[m] = sew.t[k]; sew.q[m] = sew.q[k]; } m++; }
  for (let k = 0; k < sew.i.length; k++) sew.i[k] = map[sew.i[k]]; sew.p.length = sew.n.length = sew.c.length = 3 * m; sew.b.length = sew.w.length = 4 * m; sew.f.length = sew.t.length = sew.q.length = m;
}
export function finish(sew, palette) {
  const n = sew.count, g = new THREE.BufferGeometry(), N = new Int16Array(n * 4), C = new Uint16Array(n * 4), S = new Uint8Array(n * 4), W = new Uint8Array(n * 4), U = new Float32Array(n * 2), ao = sew.ao;
  for (let i = 0; i < n; i++) {
    const o = ao?.length ? ao[i] : 1; N[4 * i] = sew.n[3 * i] * 32767; N[4 * i + 1] = sew.n[3 * i + 1] * 32767; N[4 * i + 2] = sew.n[3 * i + 2] * 32767;
    for (let k = 0; k < 3; k++) C[4 * i + k] = Math.min(65535, Math.max(0, sew.c[3 * i + k] * o) * 65535); C[4 * i + 3] = 65535;
    let sum = 0, big = 0; for (let k = 0; k < 4; k++) { S[4 * i + k] = sew.b[4 * i + k]; const w = Math.round(sew.w[4 * i + k] * 255); W[4 * i + k] = w; sum += w; if (sew.w[4 * i + k] > sew.w[4 * i + big]) big = k; } W[4 * i + big] += 255 - sum;
    U[2 * i] = (sew.f[i] + 0.5) / palette; U[2 * i + 1] = 0.5;
  }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sew.p), 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 4, true)); g.setAttribute("color", new THREE.BufferAttribute(C, 4, true)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(S, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(W, 4, true)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(sew.i) : new Uint32Array(sew.i), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.25); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.8, -0.1, -0.8), new THREE.Vector3(0.8, 2, 0.8)); return g;
}
/** Version allégée pour le lointain : mêmes points, mais les plus proches sont confondus. size : maille (m). */
export function lighten(g, sew, size = 0.028) {
  const n = sew.count, seen = new Map(), to = new Int32Array(n), out = []; for (let k = 0; k < n; k++) { const c = (a, o) => Math.floor((sew.p[3 * k + a] + o) / size), key = `${c(0, 9)},${c(1, 9)},${c(2, 9)},${sew.q[k]},${sew.n[3 * k + 2] > 0 ? 1 : 0}`, v = seen.get(key); if (v === undefined) seen.set(key, to[k] = k); else to[k] = v; }
  for (let k = 0; k < sew.i.length; k += 3) { const a = to[sew.i[k]], b = to[sew.i[k + 1]], c = to[sew.i[k + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  const f = new THREE.BufferGeometry(); for (const a in g.attributes) f.setAttribute(a, g.attributes[a]); f.setIndex(new THREE.BufferAttribute(new Uint16Array(out), 1)); f.boundingSphere = g.boundingSphere; f.boundingBox = g.boundingBox; f.userData = g.userData; return f;
}
export const PLATE_C = PLATE;
/** Rugosité et métal de chaque matière, lus par uv : une seule texture pour les gens et les objets. */
let PALTEX = null;
export function paletteMap() {
  if (PALTEX) return PALTEX; const n = FIN.length, d = new Uint8Array(n * 4);
  FIN.forEach((k, i) => { d[4 * i + 1] = FINISH[k][0] * 255; d[4 * i + 2] = Math.min(0.6, FINISH[k][1]) * 255; d[4 * i + 3] = 255; });
  PALTEX = new THREE.DataTexture(d, n, 1); PALTEX.needsUpdate = true; return PALTEX;
}
export const PALETTE = FIN.length;
