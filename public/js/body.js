import { markFabric } from "./breeze.js";
// Atelier des corps : des silhouettes continues, pesées en douceur sur plusieurs os (plus de boules aux articulations),
// et des vêtements posés sur la surface elle-même. Un tissu et la peau qu'il recouvre ont exactement les mêmes poids :
// rien ne perce, quelle que soit la pose.
//
// Repère de coupe : mètres, +X à gauche du personnage, +Y en haut, +Z devant, semelles à y = 0,008, bras ouverts à 50°.
//
//   const A = new Atelier(bones, { morph: "femme", ... });      gabarit et proportions (voir MORPHS)
//   A.torso, A.arm.Left, A.leg.Right, A.head : surfaces ; surface.at(v, angle, dehors) → [x, y, z]
//     buste : v = hauteur ; bras et jambes : v = distance depuis l'épaule ou la hanche ; angle 0 = devant, 90° = côté extérieur
//   A.wrap(surface, bandes, options)      habille une surface de bas en haut par bandes de couleur (ourlets compris)
//   A.patch(surface, options)             plaque épousant la surface (poche, plastron, veste ouverte, bracelet…)
//   A.strap(surface, chemin, options)     sangle, bretelle, couture, liseré
//   A.lock(points, largeurs, couleur)     mèche, ruban, queue, corne : tube effilé le long d'une courbe
//   A.band, A.pearls, A.bow, A.place, A.collar : ourlets, perles, nœuds, pièces posées sur la surface, cols
//   A.sew(pièces rigides, os du visage) : assemble le tout pour makeOutfit (outfitBatch.js)
//   A.loft(rangs, options), A.solid(os, géométrie, couleur, x, y, z, rx, ry, rz)   formes libres
//   A.hands(options), A.shoes(options), A.skirt(options)
import * as T from "three";
import { resetFit, fingerNodes, restPose, boneName, plan } from "./rig.js";
import { fitHands, handShape } from "./hands.js";

export const TAU = Math.PI * 2, RAD = Math.PI / 180, SIDES = ["Left", "Right"];
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const bell = (x, s) => Math.exp(-x * x / (2 * s * s));
const pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
/** Courbe douce passant par des points [x, …valeurs] (tangentes limitées : aucun rebond). */
export function curve(rows) {
  const n = rows.length, w = rows[0].length - 1, m = rows.map(() => new Float64Array(w));
  for (let k = 0; k < w; k++) for (let i = 1; i < n - 1; i++) {
    const a = (rows[i][k + 1] - rows[i - 1][k + 1]) / (rows[i][0] - rows[i - 1][0] || 1), b = (rows[i + 1][k + 1] - rows[i][k + 1]) / (rows[i + 1][0] - rows[i][0] || 1);
    m[i][k] = a * b <= 0 ? 0 : 2 * a * b / (a + b);
  }
  return x => {
    let i = 0; while (i < n - 2 && rows[i + 1][0] <= x) i++;
    const A = rows[i], B = rows[i + 1], h = B[0] - A[0], t = clamp((x - A[0]) / h), t2 = t * t, t3 = t2 * t, out = new Array(w);
    for (let k = 0; k < w; k++) out[k] = (2 * t3 - 3 * t2 + 1) * A[k + 1] + (t3 - 2 * t2 + t) * h * m[i][k] + (3 * t2 - 2 * t3) * B[k + 1] + (t3 - t2) * h * m[i + 1][k];
    return out;
  };
}

// ---------- Gabarits ----------
// Buste : [hauteur, demi-largeur, devant, derrière, recul de l'axe, arrondi (1 = ellipse, moins = carré)]
const TORSO = {
  homme: [[.868, .07, .05, .06, 0, 1], [.9, .13, .092, .112, 0, .95], [.95, .162, .108, .13, -.002, .9], [1, .168, .109, .126, -.003, .88], [1.05, .163, .105, .112, -.004, .88], [1.1, .153, .101, .099, -.005, .88], [1.16, .146, .098, .093, -.007, .87], [1.22, .152, .104, .098, -.011, .85], [1.28, .166, .115, .108, -.016, .83], [1.34, .179, .122, .115, -.022, .82], [1.39, .184, .118, .115, -.028, .82], [1.43, .176, .104, .108, -.034, .84], [1.465, .148, .082, .09, -.041, .88], [1.495, .1, .062, .069, -.047, .94], [1.52, .066, .055, .058, -.049, 1], [1.56, .056, .053, .054, -.047, 1], [1.62, .055, .052, .053, -.042, 1]],
  femme: [[.868, .068, .05, .06, 0, 1], [.9, .13, .088, .112, 0, .97], [.95, .16, .101, .13, -.001, .94], [1, .163, .1, .126, -.003, .92], [1.05, .152, .094, .108, -.004, .92], [1.1, .131, .086, .089, -.006, .93], [1.155, .114, .079, .079, -.009, .94], [1.21, .116, .082, .081, -.013, .93], [1.27, .128, .091, .088, -.018, .91], [1.33, .139, .097, .093, -.023, .9], [1.38, .142, .094, .092, -.029, .9], [1.42, .136, .083, .086, -.035, .9], [1.455, .113, .066, .073, -.041, .93], [1.485, .074, .051, .057, -.046, .97], [1.51, .05, .044, .047, -.047, 1], [1.56, .043, .042, .043, -.044, 1], [1.62, .043, .041, .043, -.04, 1]],
};
// Membres : [distance, devant, derrière, extérieur, intérieur]
const ARM = [[-.07, .03, .034, .026, .03], [-.035, .05, .055, .043, .046], [0, .06, .062, .053, .055], [.045, .061, .06, .056, .056], [.09, .056, .054, .052, .051], [.14, .05, .048, .045, .045], [.19, .044, .044, .04, .041], [.232, .04, .043, .039, .039], [.275, .043, .042, .042, .04], [.32, .042, .039, .04, .038], [.38, .036, .034, .033, .031], [.44, .029, .028, .025, .024], [.5, .025, .025, .02, .02]];
const LEG = [[-.1, .05, .055, .04, .045], [-.05, .08, .09, .062, .07], [.0, .092, .106, .075, .083], [.06, .092, .104, .079, .087], [.12, .088, .092, .078, .083], [.2, .081, .08, .073, .072], [.3, .07, .067, .064, .061], [.39, .061, .057, .057, .055], [.434, .058, .054, .055, .053], [.485, .053, .06, .054, .051], [.55, .049, .069, .055, .052], [.62, .045, .066, .051, .049], [.71, .04, .051, .044, .042], [.8, .037, .043, .037, .036], [.87, .037, .044, .036, .036], [.92, .037, .044, .036, .036]];
/** shoulder : demi-largeur des épaules (cm), slope : épaules tombantes (cm), wrist : avant-bras (cm), head : [haut, avant] (cm).
 *  chest, waist, hips, depth : largeurs relatives ; arm, fore, thigh, calf : grosseurs relatives ; bust, belly, glute, pec : reliefs (m). */
export const MORPHS = {
  homme: { base: "homme", shoulder: 19.4, slope: 1.5, wrist: 26.2, head: [2, 1.6], hand: "normal", bust: 0, belly: 0, glute: .006, pec: .007 },
  fin: { base: "homme", shoulder: 18, slope: 1.6, wrist: 25.6, head: [2, 1.6], hand: "normal", chest: .9, waist: .88, hips: .92, depth: .88, arm: .82, fore: .86, thigh: .85, calf: .88, pec: .002 },
  fort: { base: "homme", shoulder: 21, slope: 1.2, wrist: 26.6, head: [1.6, 1.4], hand: "strong", chest: 1.12, waist: 1.08, hips: 1.04, depth: 1.1, arm: 1.22, fore: 1.2, thigh: 1.12, calf: 1.1, pec: .014 },
  rond: { base: "homme", shoulder: 20, slope: 1.4, wrist: 26, head: [1.6, 1.6], hand: "strong", chest: 1.08, waist: 1.24, hips: 1.12, depth: 1.14, arm: 1.12, fore: 1.1, thigh: 1.12, calf: 1.05, belly: .055 },
  femme: { base: "femme", shoulder: 16.6, slope: 2.2, wrist: 24.4, head: [2.2, 1.8], hand: "fine", arm: .78, fore: .8, thigh: .92, calf: .86, bust: .03, glute: .01 },
  ado: { base: "femme", shoulder: 16.4, slope: 1.9, wrist: 24.4, head: [2.2, 1.8], hand: "fine", waist: 1.06, hips: .94, arm: .76, fore: .82, thigh: .86, calf: .85, bust: .012, glute: .006 },
};

/** Matière d'un lot : même nom = même appel de dessin. */
export const MATS = {
  main: { roughness: .66, metalness: .03 }, metal: { roughness: .32, metalness: .78 }, shiny: { roughness: .28, metalness: .12 }, rough: { roughness: .96, metalness: 0 },
};
/** Styles exclusifs (bonus/styles.js) : pendant la fabrication d'une tenue, chaque couleur écrite dans sa coupe peut en devenir une autre. */
let table = null; export const poseTeinte = t => { table = t || null; }, teinte = c => table && typeof c === "string" ? (table.vu?.add(c), table[c] || c) : c;
const col = new Map(), tone = c => { if (c?.isColor) return c; c = teinte(c); let x = col.get(c); if (!x) col.set(c, x = new T.Color(c)); return x; };
export const shade = (c, k) => new T.Color(teinte(c)).multiplyScalar(k), blendColor = (a, b, k) => new T.Color(teinte(a)).lerp(new T.Color(teinte(b)), k);

export class Atelier {
  /** Mesures complètes d'une fiche : gabarit + réglages. */
  static measure(spec) { return { chest: 1, waist: 1, hips: 1, depth: 1, arm: 1, fore: 1, thigh: 1, calf: 1, bust: 0, belly: 0, glute: 0, pec: 0, handSize: 1, ...(MORPHS[spec.morph] || MORPHS.homme), ...spec }; }
  constructor(bones, spec = {}) {
    const m = this.m = Atelier.measure(spec);
    this.lots = new Map(); this.bones = bones; this.X = fingerNodes(bones);
    fitBody(bones, m); this.rest = restPose(this.X);
    const at = n => new T.Vector3().setFromMatrixPosition(this.rest.get(n)); this.at = at; this.joint = {};
    for (const n of ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"]) this.joint[n] = at(n);
    this.buildTorso(); this.arm = {}; this.leg = {}; for (const s of SIDES) { this.arm[s] = this.limb(s, "arm"); this.leg[s] = this.limb(s, "leg"); }
  }

  // ---------- Surfaces ----------
  buildTorso() {
    const m = this.m, rows = TORSO[m.base].map(([y, a, f, b, z, e]) => {
      const h = 1 - ss(1, 1.12, y), c = ss(1.18, 1.34, y) * (1 - .6 * ss(1.44, 1.5, y)), w = Math.max(0, 1 - h - ss(1.18, 1.34, y)), k = h * m.hips + ss(1.18, 1.34, y) * mix(1, m.chest, c / Math.max(.001, ss(1.18, 1.34, y))) + w * m.waist, d = mix(m.depth, 1, ss(1.46, 1.5, y));
      return [y, a * k, f * k * d / mix(1, k, .5), b * k * d / mix(1, k, .5), z, e];
    });
    const S = curve(rows), P = this.arms = {}, L = this.legs = {}; for (const s of SIDES) { P[s] = { p: this.at(s + "Arm"), e: this.at(s + "ForeArm") }; L[s] = { p: this.at(s + "UpLeg"), k: this.at(s + "Leg") }; }
    const relief = (y, a) => { // buste, ventre, fessiers, creux du dos ; angles en radians depuis l'avant
      const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); let r = 0;
      if (m.bust) r += m.bust * bell(x - .5, .34) * (bell(y - 1.315, y > 1.315 ? .05 : .034)) - m.bust * .22 * bell(x, .16) * bell(y - 1.315, .04);
      if (m.pec) r += m.pec * bell(x - .5, .42) * bell(y - 1.345, y > 1.345 ? .05 : .035) - m.pec * .5 * bell(x, .12) * bell(y - 1.33, .06);
      if (m.belly) r += m.belly * bell(x, .85) * bell(y - 1.12, y > 1.12 ? .11 : .085);
      if (m.glute) r += m.glute * bell(Math.PI - x - .52, .36) * bell(y - .965, .05);
      r -= .007 * bell(Math.PI - x, .16) * ss(1.02, 1.12, y) * (1 - ss(1.38, 1.46, y)); // sillon du dos
      return r;
    };
    const base = (y, a) => { const [A, F, B, Z, E] = S(y), s = Math.sin(a), c = Math.cos(a), r = relief(y, a); return [A * pw(s, E) + r * s, y, Z + (c > 0 ? F : B) * pw(c, E) + r * c]; };
    const dist = p => { const y = clamp(p[1], .868, 1.6), [A, F, B, Z, E] = S(y), z = p[2] - Z, f = z > 0 ? F : B, q = Math.hypot(p[0], z), k = ((Math.abs(p[0]) / A) ** (2 / E) + (Math.abs(z) / f) ** (2 / E)) ** (E / 2); return q < 1e-5 ? -Math.min(A, f) : (q - q / k) * .92 + Math.abs(p[1] - y); };
    this.torso = this.surface({ name: "torso", base, dist, near: () => [...SIDES.flatMap(s => [[this.arm[s], this.kArm ?? .042], [this.leg[s], .045]])], weight: p => this.torsoWeight(p), full: S });
  }
  limb(side, kind) {
    const m = this.m, o = side === "Left" ? 1 : -1, arm = kind === "arm", A = this.at(side + (arm ? "Arm" : "UpLeg")), B = this.at(side + (arm ? "ForeArm" : "Leg")), C = this.at(side + (arm ? "Hand" : "Foot")), L1 = A.distanceTo(B), L2 = B.distanceTo(C);
    const d1 = B.clone().sub(A).normalize(), d2 = C.clone().sub(B).normalize(), F = new T.Vector3(0, 0, 1), k1 = arm ? m.arm : m.thigh, k2 = arm ? m.fore : m.calf, J = arm ? .232 : .434, J2 = arm ? .5 : .88;
    const rows = (arm ? ARM : LEG).map(([v, ...r]) => { const t = v <= J ? v / J * L1 : L1 + (v - J) / (J2 - J) * L2, k = mix(k1, k2, ss(J * .7, J * 1.3, v)); return [v < 0 ? v : t, ...r.map(x => x * k)]; });
    const d0 = new T.Vector3(o * .95, .3, 0).normalize(), S = curve(rows), tmp = new T.Vector3(), dv = new T.Vector3(), fr = new T.Vector3(), out = new T.Vector3();
    const axis = v => { const u = ss(L1 - .05, L1 + .05, v); dv.copy(d1).lerp(d2, u).normalize(); if (arm && v < .07) dv.lerp(d0, 1 - ss(-.05, .07, v)).normalize(); fr.copy(F).addScaledVector(dv, -F.dot(dv)).normalize(); out.crossVectors(fr, dv).multiplyScalar(arm ? -o : o); if (arm ? out.y < 0 : out.x * o < 0) out.negate(); return arm && v < 0 ? tmp.copy(A).addScaledVector(d0, v) : v <= L1 ? tmp.copy(A).addScaledVector(d1, v) : tmp.copy(B).addScaledVector(d2, v - L1); };
    const base = (v, a) => { const [f, b, e, i] = S(v), s = Math.sin(a), c = Math.cos(a), C0 = axis(v), x = (s > 0 ? e : i) * s, z = (c > 0 ? f : b) * c; return [C0.x + out.x * x + fr.x * z, C0.y + out.y * x + fr.y * z, C0.z + out.z * x + fr.z * z]; };
    const dist = p => { tmp.set(...p).sub(A); let v = tmp.dot(d1); if (v > L1) { tmp.set(...p).sub(B); v = L1 + tmp.dot(d2); } const w = clamp(v, rows[0][0], L1 + L2), [f, b, e, i] = S(w), C0 = axis(w), x = (p[0] - C0.x) * out.x + (p[1] - C0.y) * out.y + (p[2] - C0.z) * out.z, z = (p[0] - C0.x) * fr.x + (p[1] - C0.y) * fr.y + (p[2] - C0.z) * fr.z, q = Math.hypot(x, z), k = Math.hypot(x / (x > 0 ? e : i), z / (z > 0 ? f : b)); return q < 1e-5 ? -Math.min(f, b, e, i) : q - q / k + Math.abs(v - w); };
    return this.surface({ name: kind, side, base, dist, L1, L2, end: L1 + L2, axis: v => { const p = axis(v).clone(); return { p, d: dv.clone(), front: fr.clone(), out: out.clone() }; }, near: v => v < .16 ? [[this.torso, arm ? this.kArm ?? .042 : .045]] : [], weight: (p, v) => arm ? this.armWeight(side, p, v) : this.legWeight(side, p, v), full: S, flip: o < 0 });
  }
  /** Surface complète : raccords fondus avec ses voisines, décalage le long de la vraie normale. */
  surface(o) {
    const T1 = o.name === "torso", self = o, e = 1e-3;
    o.point = (v, a) => { // point de la peau, avec le congé de raccord
      const p = o.base(v, a); if (o.out0) { const n = o.radial(v, a), k = o.out0(v, a); p[0] += n[0] * k; p[1] += n[1] * k; p[2] += n[2] * k; }
      for (const [other, k] of o.near(v)) {
        if (!other) continue; const b = other.dist(p) - (other.cloth || 0); if (Math.abs(b) >= k) continue;
        const h = 1 - Math.abs(b) / k, g = [other.dist([p[0] + e, p[1], p[2]]), other.dist([p[0], p[1] + e, p[2]]), other.dist([p[0], p[1], p[2] + e])].map(x => (x - b - (other.cloth || 0)) / e), n = o.radial(v, a);
        const x = n[0] + g[0], y = n[1] + g[1], z = n[2] + g[2], l = Math.hypot(x, y, z) || 1, q = h * h * k * .3; p[0] += x / l * q; p[1] += y / l * q; p[2] += z / l * q;
      }
      return p;
    };
    o.radial = (v, a) => { const p = o.base(v, a), q = o.base(v, a + Math.PI), x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    o.normal = (v, a) => { const p = o.point(v, a), u = o.point(v + 2e-3, a), w = o.point(v, a + .02), ax = u[0] - p[0], ay = u[1] - p[1], az = u[2] - p[2], bx = w[0] - p[0], by = w[1] - p[1], bz = w[2] - p[2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1, r = o.radial(v, a), s = x * r[0] + y * r[1] + z * r[2] < 0 ? -1 / l : 1 / l; return [x * s, y * s, z * s]; };
    o.at = (v, a, out = 0) => { const p = o.point(v, a); if (!out) return p; const n = o.normal(v, a); return [p[0] + n[0] * out, p[1] + n[1] * out, p[2] + n[2] * out]; };
    void T1; void self; return o;
  }

  // ---------- Poids ----------
  /** Colonne vertébrale, clavicules et naissance des membres : la même règle pour le buste et pour les membres, sinon les raccords s'ouvriraient. */
  torsoWeight(p) {
    const y = p[1], W = new Map(), put = (b, k) => k > .004 && W.set(b, (W.get(b) || 0) + k), chain = [["Hips", 1.05], ["Spine", 1.19], ["Spine1", 1.31], ["Spine2", 1.44], ["Neck", 1.565 + (this.m.head[0] - 2) * .004], ["Head", 1.612 + (this.m.head[0] - 2) * .01]];
    let i = 0; while (i < chain.length - 1 && y > chain[i + 1][1]) i++;
    if (i === chain.length - 1) put(chain[i][0], 1); else { const k = ss(chain[i][1], chain[i + 1][1], y); put(chain[i][0], 1 - k); put(chain[i + 1][0], k); }
    const side = p[0] > 0 ? "Left" : "Right", x = Math.abs(p[0]);
    // épaule : distance le long du bras, à partir du creux de l'aisselle
    const sh = this.arms[side], d = sh.e.clone().sub(sh.p).normalize(), t = (p[0] - sh.p.x) * d.x + (p[1] - sh.p.y) * d.y + (p[2] - sh.p.z) * d.z, up = ss(1.33, 1.43, y) * ss(.035, .13, x) * (1 - ss(1.5, 1.54, y));
    const bend = ss(-.085, .06, t) * ss(1.28, 1.4, y) * ss(.07, .13, x), clav = up * (1 - bend) * .85;
    if (bend > .004 || clav > .004) { const keep = Math.max(0, 1 - bend - clav); for (const [b, k] of W) W.set(b, k * keep); put(side + "Shoulder", clav + bend * 0); for (const [b, k] of soft(bend, null, side + "Arm")) if (b) put(b, k * 1); else put(side + "Shoulder", k * 0); const s = [...W.values()].reduce((a, b) => a + b, 0); if (s < .999) put(side + "Shoulder", 1 - s); }
    // hanche : la fesse et le haut de la cuisse suivent la jambe
    const hp = this.legs[side].p, h = hp.y - y, leg = ss(-.03, .13, h) * ss(0, .05, x);
    if (leg > .004) { for (const [b, k] of W) W.set(b, k * (1 - leg)); for (const [b, k] of soft(leg, null, side + "UpLeg")) if (b) put(b, k); const s = [...W.values()].reduce((a, b) => a + b, 0); if (s < .999) put("Hips", 1 - s); }
    return [...W];
  }
  armWeight(side, p, v) {
    const { L1, end } = this.arm[side]; if (v < .1) return this.torsoWeight(p);
    if (v < L1 + .075) return soft(ss(L1 - .062, L1 + .068, v), side + "Arm", side + "ForeArm");
    const k = ss(L1 + .075, end - .02, v), f = side + "ForeArm"; return k < .5 ? [[f, 1 - 2 * k], [f + "^0.5", 2 * k]] : [[f + "^0.5", 2 - 2 * k], [f + "^1", 2 * k - 1]];
  }
  legWeight(side, p, v) {
    const { L1, end } = this.leg[side]; if (v < .2) return this.torsoWeight(p);
    if (v < end - .09) return soft(ss(L1 - .085, L1 + .085, v), side + "UpLeg", side + "Leg");
    return soft(ss(end - .055, end + .05, v) * .999, side + "Leg", side + "Foot");
  }

  // ---------- Fabrication ----------
  lot(mat = "main") { let L = this.lots.get(mat); if (!L) this.lots.set(mat, L = { pos: [], nrm: [], col: [], w: [], idx: [], uv: [] }); return L; }
  /** Rangs de points → surface lisse. rangs : [{ p: [[x,y,z]…], c: couleur, k: ombre ou (j) => ombre, cut: true → arête de couleur nette }]. */
  loft(rows, { closed = true, weight, mat, cap0 = false, cap1 = false, flip = false, hard = false } = {}) {
    const L = this.lot(mat), n = rows[0].p.length, start = L.pos.length / 3, tri = [], P = [], rings = [];
    // dépliage : chaque bande de couleur occupe toute la texture en hauteur (styles Néon et Glitch : liserés aux ourlets)
    const cuts = [0]; rows.forEach((r, i) => { if (i && r.cut) cuts.push(i); }); cuts.push(rows.length - 1); let seg = 0, end = 0;
    const push = (p, c, k, i, j) => { while (seg < cuts.length - 2 && i > cuts[seg + 1]) seg++; const g = !end && i === cuts[seg + 1] && seg < cuts.length - 2 && rows[i].cut && i ? seg + 1 : seg, a = cuts[g], b = cuts[g + 1]; L.uv.push(closed ? Math.abs(1 - 2 * j / n) : j / (n - 1), end ? 1 : (i - a) / (b - a || 1)); const w = typeof weight === "function" ? weight(p, i, j) : weight; P.push(p[0], p[1], p[2]); const t = tone(c); L.col.push(t.r * k, t.g * k, t.b * k); L.w.push(w); return P.length / 3 - 1; };
    const shadeOf = (r, j) => typeof r.k === "function" ? r.k(j) : r.k ?? 1, pairs = [];
    rows.forEach((r, i) => {
      if (i && r.cut) { end = 1; const prev = rows[i - 1], dup = r.p.map((p, j) => push(p, r.from || prev.c, (r.k0 != null ? r.k0 : shadeOf(r, j)), i, j)); rings.push([dup, true]); end = 0; const now = r.p.map((p, j) => push(p, r.c, shadeOf(r, j), i, j)); rings.push([now, false]); if (!r.hard) dup.forEach((a, j) => pairs.push([a, now[j]])); }
      else rings.push([r.p.map((p, j) => push(p, r.c, shadeOf(r, j), i, j)), i > 0]);
    });
    const face = (a, b, c) => flip === true ? tri.push(a, c, b) : tri.push(a, b, c);
    for (let i = 1; i < rings.length; i++) { if (!rings[i][1]) continue; const A = rings[i - 1][0], B = rings[i][0]; for (let j = 0; j < (closed ? n : n - 1); j++) { const k = (j + 1) % n; face(A[j], A[k], B[j]); face(A[k], B[k], B[j]); } }
    if (flip === "auto") { // forme fermée : on retourne si le volume est négatif
      let V = 0; for (let i = 0; i < tri.length; i += 3) { const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3, X = P[0], Y = P[1], Z = P[2]; V += (P[a] - X) * ((P[b + 1] - Y) * (P[c + 2] - Z) - (P[b + 2] - Z) * (P[c + 1] - Y)) - (P[a + 1] - Y) * ((P[b] - X) * (P[c + 2] - Z) - (P[b + 2] - Z) * (P[c] - X)) + (P[a + 2] - Z) * ((P[b] - X) * (P[c + 1] - Y) - (P[b + 1] - Y) * (P[c] - X)); }
      flip = V < 0; if (flip) for (let i = 0; i < tri.length; i += 3) { const t = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = t; }
    }
    const cap = (ring, r, up) => { let x = 0, y = 0, z = 0; for (const p of r.p) { x += p[0]; y += p[1]; z += p[2]; } const c = [x / n, y / n, z / n], bulge = typeof up === "number" ? up : 0; if (bulge) { const q = rows[up > 0 && r === rows[0] ? 1 : rows.length - 2].p; let a = 0, b = 0, d = 0; for (const p of q) { a += p[0]; b += p[1]; d += p[2]; } const v = [c[0] - a / n, c[1] - b / n, c[2] - d / n], l = Math.hypot(...v) || 1; for (let i = 0; i < 3; i++) c[i] += v[i] / l * bulge; } return push(c, r.c, shadeOf(r, 0), r === rows[0] ? 0 : rows.length - 1, 0); };
    if (cap0) { const R0 = rings[0][0], m = cap(R0, rows[0], cap0); for (let j = 0; j < n; j++) face(R0[(j + 1) % n], R0[j], m); }
    if (cap1) { const R1 = rings[rings.length - 1][0], m = cap(R1, rows[rows.length - 1], cap1); for (let j = 0; j < n; j++) face(R1[j], R1[(j + 1) % n], m); }
    normals(P, tri, pairs, L.nrm, hard); for (const x of P) L.pos.push(x); for (const t of tri) L.idx.push(t + start);
    return rings;
  }
  /** Géométrie three.js accrochée à un os (mètres, repère de l'os au repos aligné sur le repère de coupe si aligned). */
  solid(bone, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, { mat, scale, weight, k = 1 } = {}) {
    const L = this.lot(mat), o = typeof bone === "string" ? this.at(bone) : bone, start = L.pos.length / 3, m = new T.Matrix4().compose(new T.Vector3(o.x + x, o.y + y, o.z + z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(...(Array.isArray(scale) ? scale : [scale || 1, scale || 1, scale || 1]))), nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), t = tone(color), { position: p, normal: q, color: gc } = geo.attributes, w = weight || [[bone, 1]];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); L.pos.push(v.x, v.y, v.z); L.w.push(typeof w === "function" ? w([v.x, v.y, v.z]) : w); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); L.nrm.push(v.x, v.y, v.z); L.uv.push(.25, .5); L.col.push(t.r * k * (gc ? gc.getX(i) : 1), t.g * k * (gc ? gc.getY(i) : 1), t.b * k * (gc ? gc.getZ(i) : 1)); }
    if (geo.index) for (const i of geo.index.array) L.idx.push(start + i); else for (let i = 0; i < p.count; i++) L.idx.push(start + i);
    geo.dispose(); return this;
  }

  // ---------- Repères sur une surface ----------
  /** Membres : u de 0 à 1 le long du bras (ou de la cuisse), de 1 à 2 le long de l'avant-bras (ou du mollet). Buste : hauteur en mètres. */
  v(S, u) { return S.name === "torso" ? u : u <= 1 ? u * S.L1 : S.L1 + (u - 1) * S.L2; }
  /** Point de la surface, décollé de out, avec son repère : n (dehors), up (vers le haut du membre), x (angle croissant), w (poids). */
  pin(S, u, a, out = 0) {
    const v = this.v(S, u), p = new T.Vector3(...S.at(v, a, out)), n = new T.Vector3(...S.normal(v, a)), q = new T.Vector3(...S.at(v + (S.name === "torso" ? .006 : -.006), a, out)), up = q.sub(p); up.addScaledVector(n, -up.dot(n)).normalize();
    return { p, n, up, x: new T.Vector3().crossVectors(up, n), w: S.weight([...S.point(v, a)], v) };
  }
  /** Anneau de points autour d'une surface : out nombre ou (angle) => nombre. */
  ring(S, v, out, n) {
    const a = this.memo ||= new Map(), key = S.name + (S.side || "") + n + "|" + v.toFixed(4); let R = a.get(key);
    if (!R) {
      const A = [], B = []; for (let j = 0; j < n; j++) { const t = j / n * TAU; A.push(S.point(v, t)); B.push(S.point(v + .003, t)); }
      const N = A.map((p, j) => { const l = A[(j + n - 1) % n], r = A[(j + 1) % n], q = B[j]; a1.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); a2.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); a3.crossVectors(a1, a2).normalize(); const d = S.radial(v, j / n * TAU); if (a3.x * d[0] + a3.y * d[1] + a3.z * d[2] < 0) a3.negate(); return [a3.x, a3.y, a3.z]; });
      a.set(key, R = { A, N });
    }
    return R.A.map((p, j) => { const k = typeof out === "function" ? out(j / n * TAU) : out, q = R.N[j]; return [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k]; });
  }

  // ---------- Vêtements ----------
  /** Habille une surface d'un seul tenant. keys : [u, épaisseur, couleur?] dans l'ordre des u ; deux clés au même u = ourlet net.
   *  opts : n (points par tour), step (pas), fold (plis, m), mat, shade(u, angle), cap0, cap1, from, to. */
  wrap(S, keys, { n = S.name === "torso" ? 40 : S.name === "leg" ? 24 : 20, step = .021, fold = .0022, mat, shade: sh, cap0 = false, cap1 = false, hang = false } = {}) {
    const V = keys.map(K => [this.v(S, K[0]), K[1]]); S.thick = v => { let i = 0; while (i < V.length - 2 && V[i + 1][0] < v) i++; const t = clamp((v - V[i][0]) / (V[i + 1][0] - V[i][0] || 1)); return mix(V[i][1], V[i + 1][1], t * t * (3 - 2 * t)); };
    const rows = [], torso = S.name === "torso", J = S.L1, us = []; let c = keys[0][2];
    const pli = (v, out) => a => { // plis du tissu, seulement là où il est épais
      if (!fold || out < .005) return out; const k = torso ? bell(v - 1.12, .03) * .7 + bell(v - .99, .03) * .5 : bell(v - J, .05) + bell(v - S.end + .05, .05) * .5 + .15;
      return out + fold * k * (Math.sin(v * 190 + Math.sin(a) * 2.2) * (torso ? .7 : .55 + .45 * Math.cos(a + (S.name === "arm" ? 0 : Math.PI))) + .5 * Math.sin(v * 83 + a * 2));
    };
    const ao = (u, v) => j => { const a = j / n * TAU; let k = 1; if (!torso) k -= .16 * (1 - ss(0, .12, v)) * (Math.sin(a) < 0 ? -Math.sin(a) : 0) + (S.name === "leg" ? .1 * Math.max(0, -Math.sin(a)) * (1 - ss(.1, .5, v)) : 0); else k -= .12 * (1 - ss(.87, .94, v)) + .1 * bell(Math.PI - Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), .1) * ss(1.05, 1.15, v) * (1 - ss(1.35, 1.42, v)); return sh ? k * sh(u, a) : k; };
    const add = (u, out, extra = {}) => { const v = this.v(S, u); rows.push({ p: this.ring(S, v, pli(v, out), n), c, k: ao(u, v), ...extra }); us.push(v); };
    keys.forEach((K, i) => {
      if (i) {
        const L = keys[i - 1], va = this.v(S, L[0]), vb = this.v(S, K[0]);
        if (Math.abs(vb - va) < 1e-5) { const from = c; if (K[2]) c = K[2]; if (L[1] > K[1] + .002 || K[1] > L[1] + .002) { // ourlet : petit bourrelet puis retour vers l'intérieur
          rows.push({ p: this.ring(S, va + (torso ? 1 : 1) * (K[1] > L[1] ? -.003 : .003), Math.max(K[1], L[1]) - .0025, n), c: K[1] > L[1] ? c : from, k: .9, ...(K[1] > L[1] ? { cut: true, from } : {}) }); us.push(va);
          rows.push({ p: this.ring(S, va, K[1], n), c, k: K[1] > L[1] ? ao(K[0], vb) : .82, ...(K[1] > L[1] ? {} : { cut: true, from, k0: .72 }) }); us.push(vb); } else add(K[0], K[1], { cut: true, from }); return; }
        const m = Math.max(1, Math.round(Math.abs(vb - va) / step)); for (let q = 1; q <= m; q++) { const t = q / m, s = t * t * (3 - 2 * t); add(mix(L[0], K[0], t), mix(L[1], K[1], K[3] === "droit" ? t : s)); }
      } else add(K[0], K[1]);
    });
    const p = rows[1].p, q = rows[0].p, d = S.radial(us[0] || .9, 0); a1.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]); a2.set(p[0][0] - q[0][0], p[0][1] - q[0][1], p[0][2] - q[0][2]); a3.crossVectors(a1, a2);
    const L = this.lot(mat), i0 = L.nrm.length / 3, out = this.loft(rows, { mat, cap0, cap1, flip: a3.x * d[0] + a3.y * d[1] + a3.z * d[2] < 0, weight: (x, i) => S.weight(x, Math.min(us[Math.min(i, us.length - 1)], hang ? S.end - .1 : 9)) });
    this.melt(S, L, i0); return out;
  }
  /** Aux raccords (aine, épaules), les deux surfaces reçoivent la même lumière : la couture disparaît. */
  melt(S, L, i0) {
    const torso = S.name === "torso", e = 2e-3, g = new T.Vector3(), q = new T.Vector3();
    for (let i = i0; i < L.nrm.length / 3; i++) {
      const p = [L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]], s = p[0] > 0 ? "Left" : "Right"; if (Math.abs(p[1] - 1.14) < .13) continue;
      const O = torso ? (p[1] > 1.2 ? Math.abs(p[0]) > .06 && this.arm[s] : this.leg[s]) : this.torso; if (!O) continue;
      const d0 = O.dist(p), k = d0 > .055 ? 0 : Math.exp(-((Math.max(0, d0 - .01) / .02) ** 2)); if (k < .02) continue;
      g.set(O.dist([p[0] + e, p[1], p[2]]) - d0, O.dist([p[0], p[1] + e, p[2]]) - d0, O.dist([p[0], p[1], p[2] + e]) - d0); if (g.lengthSq() < 1e-12) continue;
      q.set(L.nrm[i * 3], L.nrm[i * 3 + 1], L.nrm[i * 3 + 2]).addScaledVector(g.normalize(), k).normalize(); L.nrm[i * 3] = q.x; L.nrm[i * 3 + 1] = q.y; L.nrm[i * 3 + 2] = q.z;
    }
  }
  /** Bourrelet autour d'un membre ou du buste : bracelet, élastique, ceinture. */
  band(S, u, c, { w = .02, h = .006, out = 0, n, mat, puff = 0, waves = 0 } = {}) {
    const v = this.v(S, u), N = n || (waves ? waves * 4 : S.name === "torso" ? 40 : 24), prof = [[-.5, -.004], [-.47, .55], [-.3, .95], [0, 1 + puff], [.3, .95], [.47, .55], [.5, -.004]], us = [];
    const rows = prof.map(([t, k]) => { us.push(v + t * w); return { p: this.ring(S, v + t * w, a => out + (k < 0 ? -.004 : k * h) * (waves ? 1 + .35 * Math.cos(a * waves) : 1), N), c, k: waves ? j => .93 + .07 * Math.cos(j / N * TAU * waves) : 1 }; });
    const p = rows[1].p, q = rows[0].p, l = rows[6].p; a1.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]); a2.set(l[0][0] - q[0][0], l[0][1] - q[0][1], l[0][2] - q[0][2]); a3.crossVectors(a1, a2); const d = S.radial(v, 0); void p;
    this.loft(rows, { mat, flip: a3.x * d[0] + a3.y * d[1] + a3.z * d[2] < 0, weight: (x, i) => S.weight(x, us[i]) }); return this;
  }
  /** Plaque qui épouse la surface. w, h en mètres, a : angle du centre, e : 1 = ovale, .3 = rectangle arrondi, th : épaisseur, rot : inclinaison,
   *  stiff : plaque rigide du buste, que les épaules ne tordent pas. Membres droits : faces retournées (surface en miroir). */
  patch(S, u, a, w, h, c, { out = 0, th = .006, e = .35, rot = 0, mat, n = 28, form = null, rim = null, k = 1, stiff = false } = {}) {
    if (S.thick) out = Math.max(out, S.thick(this.v(S, u)) + .001); // jamais noyée dans le tissu
    const v0 = this.v(S, u), A = S.point(v0, a), B = S.point(v0, a + .05), R = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / .05, up = S.name === "torso" ? 1 : -1, co = Math.cos(rot), si = Math.sin(rot);
    const at = (x, y, o) => { const X = x * co - y * si, Y = x * si + y * co; return S.at(v0 + Y * up, a + X / R, o); };
    const edge = j => { const t = j / n * TAU, s = Math.sin(t), q = Math.cos(t); if (form) return form(t); return [pw(s, e) * w / 2, pw(q, e) * h / 2]; };
    const rows = [[1, -.003], [1, th * .55], [.965, th * .9], [.9, th], [.6, th], [.25, th]].map(([z, o], i) => ({ p: Array.from({ length: n }, (_, j) => { const [x, y] = edge(j); return at(x * z, y * z, out + o); }), c: rim && i < 3 ? rim : c, k: i ? k : k * .8, ...(rim && i === 3 ? { cut: true, from: rim } : {}) }));
    this.loft(rows, { mat, cap1: true, flip: !S.flip, weight: x => S.weight(stiff ? [0, x[1], x[2]] : x, v0) }); return this;
  }
  /** Sangle ou liseré posé sur la surface, le long d'un chemin [[u, angle], …]. */
  strap(S, path, w, c, { th = .005, out = 0, mat, m = 0, closed = false, hug = 0 } = {}) {
    const P = path.map(([u, a]) => new T.Vector3(this.v(S, u), a, 0)), C = new T.CatmullRomCurve3(P, closed, "catmullrom", .5), N = m || Math.max(4, path.length * 5), pts = [], t = new T.Vector3(), d = new T.Vector3(), up = S.name === "torso" ? 1 : -1, wv = [];
    for (let i = 0; i <= N; i++) {
      C.getPoint(i / N, t); C.getTangent(i / N, d); const p = S.point(t.x, t.y), q = S.point(t.x, t.y + .05), R = Math.max(.01, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / .05), dx = d.y * R, dy = d.x * up, l = Math.hypot(dx, dy) || 1, bx = -dy / l, by = dx / l, W = typeof w === "function" ? w(i / N) : w, O = hug || !S.thick ? out + (S.thick ? S.thick(t.x) : 0) : Math.max(out, S.thick(t.x) + .0035);
      wv.push(t.x); pts.push({ p: [[-.5, -.003], [-.5, th * .6], [-.4, th], [0, th * 1.05], [.4, th], [.5, th * .6], [.5, -.003]].map(([x, o]) => S.at(t.x + by * x * W * up, t.y + bx * x * W / R, O + o)), c });
    }
    const A0 = pts[1].p[2], A1 = pts[1].p[4], A2 = pts[2].p[2], nn = S.normal(wv[1], P[0].y + (P[1].y - P[0].y) / N); a1.set(A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]); a2.set(A2[0] - A0[0], A2[1] - A0[1], A2[2] - A0[2]); a3.crossVectors(a1, a2);
    this.loft(pts, { closed: false, mat, flip: a3.x * nn[0] + a3.y * nn[1] + a3.z * nn[2] < 0, weight: (x, i) => S.weight(x, wv[i]) }); return this;
  }

  // ---------- Formes libres ----------
  /** Tube effilé : mèche, ruban, queue. pts [[x,y,z]…] (repère de coupe, ou relatif à bone si rel), widths : rayons le long, flat : aplatissement. */
  lock(pts, widths, c, { bone = "Head", rel = null, n = 10, m, flat = 1, face = [0, 0, 1], mat, weight, k0 = .82, tip = null, twist = 0, wind } = {}) {
    const o = rel ? this.at(rel) : new T.Vector3(), C = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0] + o.x, p[1] + o.y, p[2] + o.z)), false, "centripetal"), N = m || Math.max(6, pts.length * 5), rows = [], d = new T.Vector3(), b = new T.Vector3(), f = new T.Vector3(...face), wd = curve(widths.map((x, i) => [i / (widths.length - 1), x]));
    const A = tone(c), B = tip ? tone(tip) : A;
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = C.getPoint(t); C.getTangent(t, d); b.crossVectors(d, f); if (b.lengthSq() < .01) b.set(1, 0, 0); b.normalize(); f.crossVectors(b, d).normalize(); const r = Math.max(.0005, wd(t)[0]);
      rows.push({ p: Array.from({ length: n }, (_, j) => { const q = j / n * TAU + twist * t, x = Math.sin(q) * r, z = Math.cos(q) * r * flat; return [p.x + b.x * x + f.x * z, p.y + b.y * x + f.y * z, p.z + b.z * x + f.z * z]; }), c: tip ? A.clone().lerp(B, ss(.35, .95, t)) : A, k: mix(k0, 1, ss(0, .3, t)) });
    }
    const strand=this.lot(mat), from=strand.pos.length/3;
    this.loft(rows, { mat, cap0: true, cap1: true, flip: "auto", weight: weight ? (x, i) => weight(x, Math.min(1, i / N)) : [[bone, 1]] });
    // Seules les mèches pendantes flottent, pas les cornes ni les montures.
    const root=pts[0], end=pts[pts.length-1], drop=root[1]-end[1];
    const strength=wind??(bone==="Head" && !weight && drop>.125 && (end[2]<-.04 || Math.abs(end[0])>.12) ? Math.min(.92,drop*2.1) : 0);
    if(strength) (strand.fabric ||= []).push({from,to:strand.pos.length/3,pin:o.y+root[1],length:Math.max(.05,drop),strength});
    return this;
  }
  /** Pose une géométrie sur une surface : son axe Z sort du corps, Y monte. */
  place(S, u, a, out, geo, c, { mat, rot = 0, tilt = 0, scale, k } = {}) {
    const P = this.pin(S, u, a, out), M = new T.Matrix4().makeBasis(P.x, P.up, P.n); if (rot || tilt) M.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt, 0, rot)));
    const e = new T.Euler().setFromRotationMatrix(M); return this.solid(P.p, geo, c, 0, 0, 0, e.x, e.y, e.z, { mat, scale, weight: P.w, k });
  }
  /** Nœud de ruban posé sur une surface (r : demi-largeur d'une boucle). */
  bow(S, u, a, r, c, { out = .012, knot = c, tails = 1.5, open = .25, mat } = {}) {
    const P = this.pin(S, u, a, out), g = (x, y, z) => [P.p.x + P.x.x * x + P.up.x * y + P.n.x * z, P.p.y + P.x.y * x + P.up.y * y + P.n.y * z, P.p.z + P.x.z * x + P.up.z * y + P.n.z * z], face = P.n.toArray(), W = () => P.w;
    for (const i of [-1, 1]) {
      this.lock([g(0, 0, r * .1), g(i * r * .5, r * open * .6, r * .26), g(i * r * 1.15, r * open * 1.1, r * .16), g(i * r * 1.45, r * open, -.002)], [r * .2, r * .46, r * .6, r * .3], c, { flat: .42, face, weight: W, mat, n: 12 });
      if (tails) this.lock([g(0, 0, 0), g(i * r * .42, -r * .7, r * .12), g(i * r * .62, -r * tails, .002)], [r * .16, r * .27, r * .34], c, { flat: .22, face, weight: W, mat, k0: .75 });
    }
    return this.solid(new T.Vector3(...g(0, 0, r * .16)), new T.SphereGeometry(1, 12, 9), knot, 0, 0, 0, 0, 0, 0, { scale: [r * .3, r * .34, r * .27], weight: P.w, mat });
  }
  /** Rang de perles autour d'une surface. */
  pearls(S, u, count, r, c, { out = .004, from = 0, to = TAU, mat = "shiny", drop = null } = {}) {
    for (let j = 0; j < count; j++) { const t = to - from >= TAU - .001 ? j / count : j / (count - 1), a = from + (to - from) * t; this.place(S, drop ? drop(t) : u, a, out + r * .55, new T.SphereGeometry(r, 8, 5), Array.isArray(c) ? c[j % c.length] : c, { mat }); } return this;
  }

  // ---------- Mains, chaussures, jupes ----------
  /** Mains sculptées, cousues aux avant-bras. opts : celles de handShape ; right / left : réglages d'un seul côté. */
  hands(opts = {}) {
    for (const s of SIDES) {
      const g = handShape(this.X, s, { size: this.m.handSize, build: this.m.hand, soft: true, ...opts, ...(opts[s] || {}) }), L = this.lot("main"), start = L.pos.length / 3, names = g.userData.bones, { position: p, normal: q, color: c, skinIndex: si, skinWeight: sw } = g.attributes;
      g.applyMatrix4(this.rest.get(s + "Hand")); g.computeVertexNormals();
      for (let i = 0; i < p.count; i++) { L.pos.push(p.getX(i), p.getY(i), p.getZ(i)); L.nrm.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); L.col.push(c.getX(i), c.getY(i), c.getZ(i)); L.uv.push(.25, .5); const w = []; for (let j = 0; j < 4; j++) { const k = sw.array[i * 4 + j]; if (k > 0) w.push([names[si.array[i * 4 + j]], k]); } L.w.push(w); }
      for (const i of g.userData.fore) (L.fore ||= []).push(start + i);
      for (const i of g.index.array) L.idx.push(start + i); void q; g.dispose();
    }
    return this;
  }
  /** Chaussures. c couleur, sole semelle, trim liseré, toe bout, tongue languette, laces lacets ; size, high (hauteur de la semelle), round (bout rond), mat. */
  shoes({ c = "#ffffff", sole = "#ffffff", trim = sole, toe = null, laces = null, size = 1, high = .026, top = .125, wide = 1, mat, heel = 0 } = {}) {
    for (const s of SIDES) {
      const A = this.at(s + "Foot"), B = this.at(s + "ToeBase"), f = new T.Vector3(B.x - A.x, 0, B.z - A.z).normalize(), r = new T.Vector3(f.z, 0, -f.x), y0 = .008, o = s === "Left" ? 1 : -1, zt = Math.hypot(B.x - A.x, B.z - A.z), n = 30, H = high;
      // [hauteur, demi-largeur, avant, arrière, arrondi, resserrement de la cambrure]
      const R = [[y0, .044, .176, .07, .84, .16], [y0 + .004, .049, .186, .076, .84, .14], [y0 + H * .55, .05, .189, .078, .84, .12], [y0 + H, .049, .186, .077, .84, .12], [y0 + H, .0455, .18, .072, .86, .14], [y0 + H + .014, .0465, .18, .074, .86, .14], [y0 + H + .027, .0455, .17, .074, .87, .13], [y0 + H + .04, .043, .148, .072, .88, .1], [y0 + H + .052, .041, .118, .069, .9, .06], [y0 + H + .064, .0395, .09, .066, .93, .03], [y0 + H + .078, .0385, .069, .063, .96, 0], [Math.max(top, y0 + H + .09), .039, .056, .06, 1, 0], [Math.max(top, y0 + H + .09) + .004, .036, .052, .056, 1, 0], [Math.max(top, y0 + H + .09) - .018, .031, .045, .048, 1, 0]];
      const pt = ([y, w, F, K, e, q], t) => { const si = Math.sin(t), co = Math.cos(t), z = (co > 0 ? F : K) * size * pw(co, e), arch = 1 - q * bell(z - .035, .035) * (si * o < 0 ? 1 : .35), toeIn = z > .08 ? (z - .08) * .1 * -o : 0, x = w * size * wide * pw(si, e) * arch * (z < 0 ? 1 - .12 * ss(0, -.07, z) : 1) * (1 + .1 * bell(z - .1, .04)) + toeIn, lift = y < y0 + H + .001 ? .012 * ss(.12, .19, z) + heel * ss(.03, -.02, z) : .006 * ss(.12, .19, z); return [A.x + r.x * x + f.x * z, y + lift, A.z + r.z * x + f.z * z]; };
      const w = p => { const z = (p[0] - A.x) * f.x + (p[2] - A.z) * f.z, k = ss(zt - .03, zt + .035, z), h = soft(1 - ss(A.y - .02, A.y + .06, p[1]) * .999, s + "Leg", s + "Foot"); return k > .01 && p[1] < A.y ? [[s + "Foot", 1 - k], [s + "ToeBase", k]] : h; };
      const C = i => i < 4 ? sole : c, rows = R.map((x, i) => ({ p: Array.from({ length: n }, (_, j) => pt(x, j / n * TAU)), c: C(i), k: i === 0 ? .7 : i === 4 ? .8 : i > 12 ? .55 : 1, ...(i === 4 ? { cut: true, from: sole } : {}) }));
      if (trim !== sole) { rows[3].c = trim; rows[3].cut = true; rows[3].from = sole; rows[4].from = trim; }
      this.loft(rows, { mat, cap0: true, flip: "auto", weight: w });
      const front = y => { let i = 4; while (i < R.length - 3 && R[i + 1][0] < y) i++; const k = clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0])); return R[i].map((x, j) => mix(x, R[i + 1][j], k)); };
      if (toe) { const rs = [0, .25, .5, .75, 1].map((k, i) => { const Y = y0 + H + .004 + k * .026, row = front(Y); return { p: Array.from({ length: 15 }, (_, j) => { const t = (j / 14 - .5) * 1.9 * (1 - k * .25), p = pt(row, t); const m = i === 0 || i === 4 || j === 0 || j === 14 ? -.001 : .0035; return [p[0] + f.x * m, p[1] + m * .6, p[2] + f.z * m]; }), c: toe }; }); this.loft(rs, { closed: false, mat, weight: w }); }
      if (laces) for (let i = 0; i < 3; i++) { const Y = y0 + H + .045 + i * .0125, row = front(Y), p = [-.42, -.2, 0, .2, .42].map(t => { const q = pt(row, t); return [q[0] + f.x * .003, q[1] + .003, q[2] + f.z * .003]; }); this.lock(p, [.0035, .0042, .0042, .0042, .0035], laces, { n: 6, m: 8, weight: w, k0: 1 }); }
    }
    return this;
  }
  /** Jupe pesée entre le bassin et les deux cuisses. top : hauteur de la taille, len, flare : évasement, pleats : nombre de plis, c, edge ourlet, alt un pli sur deux. */
  skirt({ top = 1.07, len = .27, flare = .1, pleats = 16, depth = .014, c, edge = null, alt = null, edgeW = .022, out = .012, lift = 0, mat, wave = 0 } = {}) {
    const n = pleats * 6, S = this.torso, hy = this.at("LeftUpLeg").y, M = 11, low = this.torso.full(.95), rings = [], T0 = [];
    const at = (t, j, inner) => { const a = j / n * TAU, y = top - len * t, yy = Math.max(.95, y), p = S.point(yy, a), r0 = Math.hypot(p[0], p[2]) + out, sx = Math.sin(a), cz = Math.cos(a), hip = Math.hypot(low[0] * sx, (cz > 0 ? low[1] : low[2]) * cz) + out, q = p[0] / (Math.hypot(p[0], p[2]) || 1), z = p[2] / (Math.hypot(p[0], p[2]) || 1);
      const f = (j % 6) / 6, fold = (f < .5 ? f * 2 : 1.18 - (f - .5) * 2.36) - .5, R = mix(r0, Math.max(r0, hip), ss(0, .4, t)) + flare * (t ** 1.15) + depth * ss(0, .55, t) * fold + wave * Math.sin(a * 5) * t - (inner ? .007 : 0); return [q * R, y + lift * t * Math.abs(sx) - .004 * Math.cos(a * pleats) * t, z * R]; };
    const w = p => { const h = ss(-.055, .1, hy - p[1]) * .97, l = ss(-.06, .06, p[0]); return [["Hips", 1 - h], ["LeftUpLeg", h * l], ["RightUpLeg", h * (1 - l)]].filter(x => x[1] > .003); };
    const kf = (t, inner) => j => (inner ? .55 : 1) * (.8 + .2 * ((j % 6) / 6 < .5 ? (j % 6) / 3 : 1.1 - ((j % 6) - 3) / 3)) * (1 - .1 * (1 - ss(0, .2, t)));
    const te = 1 - edgeW / len; T0.push(...Array.from({ length: M }, (_, i) => i / (M - 1) * te));
    for (const t of T0) rings.push({ p: Array.from({ length: n }, (_, j) => at(t, j)), c, k: kf(t) });
    if (edge) rings.push({ p: Array.from({ length: n }, (_, j) => at(te, j)), c: edge, k: kf(1), cut: true, from: c });
    rings.push({ p: Array.from({ length: n }, (_, j) => at(1, j)), c: edge || c, k: kf(1) }); rings.push({ p: Array.from({ length: n }, (_, j) => at(1, j, true)), c: edge || c, k: kf(1, true) });
    for (const t of [.7, .35, .08]) rings.push({ p: Array.from({ length: n }, (_, j) => at(t, j, true)), c, k: kf(t, true) });
    const L = this.lot(mat), i0 = L.col.length / 3; this.loft(rings, { mat, flip: true, weight: w });
    (L.fabric ||= []).push({from:i0,to:L.pos.length/3,pin:top-.025,length:Math.max(.05,len-.025),strength:.73});
    if (alt) { const A = tone(alt), C = tone(c), q = new T.Color(); for (let i = i0; i < L.col.length / 3; i++) { const row = Math.floor((i - i0) / n), j = (i - i0) % n; if (row < M && Math.floor(j / 6) % 2) { q.setRGB(L.col[i * 3] / C.r, L.col[i * 3 + 1] / C.g, L.col[i * 3 + 2] / C.b); L.col[i * 3] = A.r * q.r; L.col[i * 3 + 1] = A.g * q.g; L.col[i * 3 + 2] = A.b * q.b; } } }
    return this;
  }
  /** Col rabattu, capuche posée ou fourrure : anneau épais autour du cou. rx, rz rayons, y hauteur, h épaisseur, bumps : boules de fourrure. */
  collar(c, { y = 1.475, rx = .1, rz = .085, z = -.046, r = .026, tilt = .16, bumps = 0, open = 0, mat, flat = 1, bone = [["Spine2", .75], ["Neck", .25]] } = {}) {
    const n = bumps ? bumps * 6 : 40, m = 12, rows = [];
    for (let i = 0; i <= m; i++) { const q = i / m * TAU; rows.push({ p: Array.from({ length: n }, (_, j) => { const a = j / n * TAU, b = bumps ? 1 + .3 * Math.abs(Math.cos(a * bumps / 2)) - .16 : 1, k = open ? ss(0, open, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))) : 1, R = r * b * (.35 + .65 * k), u = Math.cos(q) * R, h = Math.sin(q) * R * flat, s = Math.sin(a), co = Math.cos(a); return [s * (rx + u), y + h - co * tilt * rz, z + co * (rz + u)]; }), c, k: .86 + .14 * Math.sin(q) }); }
    this.loft(rows, { mat, flip: "auto", weight: bone }); return this;
  }

  /** Chevelure sculptée derrière la tête, en grandes mèches. r : rayon, len : longueur sous le centre de la tête, strands : mèches, open : ouverture vers l'avant (rad). */
  mane(c, { r = .158, len = .13, strands = 9, open = 1.25, depth = .009, flare = .012, tip = null, z = -.012, y = .122, top = .165 } = {}) {
    const o = this.at("Head"), n = strands * 6 + 1, m = 14, A = tone(c), B = tone(tip || c), rows = [];
    for (let i = 0; i <= m + 1; i++) rows.push({ p: Array.from({ length: n }, (_, j) => {
      const t = Math.min(1, i / m), a = open + (TAU - open * 2) * j / (n - 1), s = strands * (j / (n - 1)), f = Math.abs(Math.sin(s * Math.PI)), e = 1 - Math.sin((j / (n - 1)) * Math.PI) ** .35, L = len * (1 + .12 * Math.sin(Math.floor(s) * 2.4)) * (.8 + .2 * f) * (1 - .25 * e), up = t < .5 ? Math.cos(t * Math.PI) * top : 0, lat = t < .5 ? Math.sin(t * Math.PI) : 1, k = t < .5 ? 0 : (t - .5) * 2;
      const R = (r + depth * (f - .45) * lat + flare * Math.sin(k * 2.6) - .03 * k * k) * lat * (i > m ? .9 : 1); return [o.x + Math.sin(a) * R, o.y + y + up - k * L, o.z + z + Math.cos(a) * R];
    }), c: A.clone().lerp(B, ss(.6, 1, i / m)), k: j => (i > m ? .5 : .78 + .22 * Math.abs(Math.sin(strands * (j / (n - 1)) * Math.PI))) });
    const L=this.lot(), from=L.pos.length/3;
    this.loft(rows, { closed: false, flip: true, weight: [["Head", 1]] });
    (L.fabric ||= []).push({from,to:L.pos.length/3,pin:o.y+y+.05,length:len+.035,strength:.94});
    return this;
  }

  // ---------- Assemblage ----------
  /** Coud le tout : les pièces rigides (tête, visage, coiffure) rejoignent le même squelette. Renvoie ce que makeOutfit attend. */
  sew(meshes, nodes) {
    const restOf = new Map(), local = new T.Matrix4(), M = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), base = o => { let m = restOf.get(o); if (m) return m; const i = nodes.indexOf(o); if (i < 0) m = this.rest.get(boneName(o)); else { local.compose(o.position, o.quaternion, new T.Vector3(1, 1, 1)); m = base(o.parent).clone().multiply(local); } restOf.set(o, m); return m; };
    const old = new Set(), special = new Map();
    for (const m of meshes) {
      const X = m.material, plain = !X.map && !X.emissiveMap && !X.transparent && !(X.emissive && X.emissive.getHex() && X.emissiveIntensity > 0) && X.side === T.FrontSide, metal = X.metalness > .4;
      const key = plain ? (metal ? "metal" : "main") : "x" + [X.type, X.side, X.transparent, X.opacity, X.emissive?.getHex(), X.emissiveIntensity, X.map?.uuid, X.emissiveMap?.uuid, X.depthWrite].join("|"), L = this.lot(key); if (!plain && !special.has(key)) { const c = X.clone(); c.color.set("#ffffff"); c.vertexColors = true; special.set(key, c); }
      m.updateMatrix(); M.multiplyMatrices(base(m.parent), m.matrix); nm.getNormalMatrix(M); const { position: p, normal: q, color: gc, uv } = m.geometry.attributes, start = L.pos.length / 3, c = X.color, w = [[nodes.includes(m.parent) ? "#" + nodes.indexOf(m.parent) : boneName(m.parent), 1]], turned = M.determinant() < 0; if (m.castShadow) L.shadow = true;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); L.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); L.nrm.push(v.x, v.y, v.z); L.col.push(c.r * (gc ? gc.getX(i) : 1), c.g * (gc ? gc.getY(i) : 1), c.b * (gc ? gc.getZ(i) : 1)); L.w.push(w); L.uv.push(uv ? uv.getX(i) : .25, uv ? uv.getY(i) : .5); }
      const I = m.geometry.index, N = I ? I.count : p.count; for (let i = 0; i < N; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; if (turned) L.idx.push(start + a, start + d, start + b); else L.idx.push(start + a, start + b, start + d); }
      old.add(X);
    }
    for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); } for (const m of old) if (!m.userData.shared) m.dispose();
    const used = new Set(); for (const L of this.lots.values()) for (const w of L.w) for (const [b] of w) if (b[0] !== "#") used.add(b);
    const P = plan([...used], this.X, this.rest), k = P.plain.length, index = new Map(P.names.map((n, i) => [n, i < k ? i : i + nodes.length])); nodes.forEach((_, i) => index.set("#" + i, k + i));
    const groups = [];
    for (const [name, L] of this.lots) {
      if (!L.idx.length) continue; const n = L.pos.length / 3, g = new T.BufferGeometry(), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), nr = new Int8Array(n * 3), co = new Uint16Array(n * 3), uv = new Float32Array(L.uv);
      for (let i = 0; i < n; i++) {
        const w = L.w[i].length > 1 ? merge(L.w[i]) : L.w[i]; let sum = 0, left = 255; for (const x of w) sum += x[1];
        w.forEach(([b, q], j) => { const id = index.get(b); if (id === undefined) throw new Error("os inconnu : " + b); si[i * 4 + j] = id; const z = j === w.length - 1 ? left : Math.min(left, Math.round(q / sum * 255)); sw[i * 4 + j] = z; left -= z; });
        for (let j = 0; j < 3; j++) { nr[i * 3 + j] = Math.round(clamp(L.nrm[i * 3 + j], -1, 1) * 127); co[i * 3 + j] = Math.min(65535, Math.max(0, Math.round(L.col[i * 3 + j] * 65535))); }
      }
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(L.pos), 3)); g.setAttribute("normal", new T.BufferAttribute(nr, 3, true)); g.setAttribute("color", new T.BufferAttribute(co, 3, true)); g.setAttribute("uv", new T.BufferAttribute(uv, 2));
      g.setAttribute("skinIndex", new T.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(sw, 4, true)); g.setIndex(new T.BufferAttribute(n < 65535 ? new Uint16Array(L.idx) : new Uint32Array(L.idx), 1)); g.userData.shared = true; if (L.fore) g.userData.fore = L.fore;
      markFabric(g,L);
      groups.push({ geometry: g, material: special.get(name) || new T.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, ...(MATS[name] || MATS.main), ...(name === "main" ? this.look || {} : {}) }), shadows: name in MATS ? true : !!L.shadow });
    }
    const inverses = [...P.plain.map(n => this.rest.get(n).clone().invert()), ...nodes.map(o => base(o).clone().invert())];
    this.lots.clear(); this.memo = null;
    return { groups, soft: { plain: P.plain, inverses, joints: P.joints } };
  }
}
const merge = w => { const m = new Map(); for (const [b, k] of w) if (k > 0) m.set(b, (m.get(b) || 0) + k); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 4); };
/** Étoile à branches, légèrement bombée des deux côtés (rayon r, creux q, épaisseur d). */
export function starGeo(r, branches = 5, q = .46, d = .3) {
  const P = [], n = branches * 2, at = i => { const a = i / n * TAU, l = i % 2 ? r * q : r; return [Math.sin(a) * l, Math.cos(a) * l, 0]; };
  for (let i = 0; i < n; i++) { const a = at(i), b = at((i + 1) % n), z = r * d; P.push(...a, 0, 0, z, ...b, ...b, 0, 0, -z, ...a); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

/** Demi-pli : de A vers B en passant par l'articulation souple « B~ ». A nul : la part de A est rendue à l'appelant. */
export function soft(k, A, B) { return k <= 0 ? [[A, 1]] : k >= 1 ? [[B, 1]] : k < .5 ? [[A, 1 - 2 * k], [B + "~", 2 * k]] : [[B + "~", 2 - 2 * k], [B, 2 * k - 1]]; }
const a1 = new T.Vector3(), a2 = new T.Vector3(), a3 = new T.Vector3();
function normals(P, tri, pairs, out, hard) {
  const N = new Float64Array(P.length);
  for (let i = 0; i < tri.length; i += 3) { const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3; a1.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); a2.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]); a3.crossVectors(a1, a2); for (const j of [a, b, c]) { N[j] += a3.x; N[j + 1] += a3.y; N[j + 2] += a3.z; } }
  if (!hard) for (const [a, b] of pairs) for (let k = 0; k < 3; k++) { const s = N[a * 3 + k] + N[b * 3 + k]; N[a * 3 + k] = N[b * 3 + k] = s; }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; out.push(N[i] / l, N[i + 1] / l, N[i + 2] / l); }
}

/** Proportions du gabarit, posées sur les os d'un personnage (à refaire pour chacun : les os lui appartiennent). */
export function fitBody(bones, m) {
  resetFit(bones);
  for (const s of SIDES) { const a = bones[s + "Arm"]; a.position.y = m.shoulder - 6.75; a.position.x = -3.18 - m.slope; }
  bones.Head.position.y += m.head[0]; bones.Head.position.z += m.head[1];
  fitHands(bones, { build: m.hand, size: m.handSize || 1, wrist: m.wrist });
}
export { fingerNodes, restPose, resetFit, boneName, handShape };
