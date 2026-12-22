// Zombies (affichage) : modèles propres aux zombies (pas le personnage des joueurs), un seul maillage « skinné » par zombie
// (1 appel de dessin + les yeux), animations procédurales (démarche traînante, course, reptation, coups, festin…),
// membres arrachés (l'os est réduit à zéro, le membre part en morceau physique, un moignon apparaît) et morts spectaculaires
// selon la façon dont le zombie a été tué (tête qui explose, salto arrière au fusil à pompe, corps soufflé par une roquette…).
// Pas de sang réaliste : de l'ichor sombre verdâtre et de la poussière.
import * as THREE from "three";
import D from "../../shared/decharge.js";

export const ST = { RISE: 0, WALK: 1, RUN: 2, ATTACK: 3, EAT: 4, BREAK: 5, DRAW: 6, WINDUP: 7, CHARGE: 8, STUN: 9, KNOCK: 10, ROAR: 11, STOMP: 12, IDLE: 13, DEAD: 14 };
export const LB = { ll: 1, lr: 2, al: 4, ar: 8 };
export const ZONES = ["hd", "tr", "al", "ar", "ll", "lr"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// =====================================================================
//  Construction : pièces rigides attachées à un os, fusionnées en un seul maillage
// =====================================================================
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
const GEO = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg),
  sph: (r, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs),
  cone: (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 3, 9),
  tor: (r, t) => new THREE.TorusGeometry(r, t, 5, 10),
};
class Builder {
  constructor(rig, seed) {
    this.parts = []; this.rig = rig; this.pos = {}; this.rnd = rng(seed);
    for (const [name, parent, x, y, z] of rig) { const p = parent ? this.pos[parent] : [0, 0, 0]; this.pos[name] = [p[0] + x, p[1] + y, p[2] + z]; }
    this.idx = Object.fromEntries(rig.map((b, i) => [b[0], i]));
  }
  /** Ajoute une forme : centre = position de l'os + décalage, rotation (rx, ry, rz), échelle. glow = yeux / lueurs. */
  add(kind, args, bone, color, off = [0, 0, 0], rot = [0, 0, 0], scl = null, o = {}) {
    const b = this.pos[bone]; if (!b) return;
    off ||= [0, 0, 0]; rot ||= [0, 0, 0];
    const g = GEO[kind](...args);
    E.set(rot[0], rot[1], rot[2]); Q.setFromEuler(E); V1.set(b[0] + off[0], b[1] + off[1], b[2] + off[2]);
    M4.compose(V1, Q, scl ? V2.set(scl[0], scl[1], scl[2]) : S1); g.applyMatrix4(M4);
    this.parts.push({ g, bone, color: new THREE.Color(color), glow: !!o.glow, jit: o.jit ?? 0.16 });
  }
  /** Assemble les pièces (filtre : quelles pièces ; origin : os dont on se sert comme origine pour un morceau détaché). */
  geometry({ glow = false, bones = null, origin = null, skinned = true } = {}) {
    const pos = [], nor = [], col = [], si = [], sw = [], indices = [], o = origin ? this.pos[origin] : [0, 0, 0], r = rng(hash(origin || "body") + 11);
    for (const p of this.parts) {
      if (p.glow !== glow || (bones && !bones.has(p.bone))) continue;
      const g = p.g, P = g.attributes.position, N = g.attributes.normal, bi = this.idx[p.bone], base = pos.length / 3;
      // Conserver les indices des pièces. Les sommets communs à plusieurs
      // triangles sont animés une seule fois et gardent leur couleur.
      if (g.index) for (const i of g.index.array) indices.push(base + i);
      else for (let i = 0; i < P.count; i++) indices.push(base + i);
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i) - o[0], P.getY(i) - o[1], P.getZ(i) - o[2]); nor.push(N.getX(i), N.getY(i), N.getZ(i));
        const k = glow ? 1 : 1 - r() * p.jit; col.push(p.color.r * k, p.color.g * k, p.color.b * k);
        if (skinned) { si.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    if (skinned) { geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); }
    geo.setIndex(indices); geo.computeBoundingSphere(); return geo;
  }
  subtree(root) { const set = new Set([root]); let grew = true; while (grew) { grew = false; for (const [n, p] of this.rig) if (p && set.has(p) && !set.has(n)) { set.add(n); grew = true; } } return set; }
}

// ---------- squelettes ----------
/** Humanoïde : P = proportions. Les moignons (st*) sont des os cachés qui apparaissent quand un membre est arraché. */
function humanRig(P) {
  const s = P.s;
  return [
    ["root", null, 0, 0, 0], ["hips", "root", 0, P.hip * s, 0], ["spine", "hips", 0, 0.13 * s, 0], ["chest", "spine", 0, 0.25 * s, 0],
    ["neck", "chest", 0, P.neckY * s, P.neckZ * s], ["head", "neck", 0, 0.07 * s, 0], ["jaw", "head", 0, 0.04 * s, 0.06 * s],
    ["armL", "chest", P.sh * s, 0.2 * s, 0], ["foreL", "armL", 0, -P.up * s, 0], ["handL", "foreL", 0, -P.fore * s, 0],
    ["armR", "chest", -P.sh * s, 0.2 * s, 0], ["foreR", "armR", 0, -P.up * s, 0], ["handR", "foreR", 0, -P.fore * s, 0],
    ["thighL", "hips", P.hx * s, -0.05 * s, 0], ["shinL", "thighL", 0, -P.th * s, 0], ["footL", "shinL", 0, -P.sn * s, 0],
    ["thighR", "hips", -P.hx * s, -0.05 * s, 0], ["shinR", "thighR", 0, -P.th * s, 0], ["footR", "shinR", 0, -P.sn * s, 0],
    ["stAL", "chest", P.sh * s, 0.2 * s, 0], ["stAR", "chest", -P.sh * s, 0.2 * s, 0], ["stLL", "hips", P.hx * s, -0.05 * s, 0], ["stLR", "hips", -P.hx * s, -0.05 * s, 0], ["stNeck", "chest", 0, P.neckY * s, P.neckZ * s],
  ];
}
const PIG_RIG = [
  ["root", null, 0, 0, 0], ["body", "root", 0, 0.58, 0], ["head", "body", 0, 0.06, 0.5], ["jaw", "head", 0, -0.08, 0.1],
  ["legFL", "body", 0.17, -0.1, 0.32], ["lowFL", "legFL", 0, -0.22, 0], ["legFR", "body", -0.17, -0.1, 0.32], ["lowFR", "legFR", 0, -0.22, 0],
  ["legBL", "body", 0.17, -0.1, -0.34], ["lowBL", "legBL", 0, -0.22, 0], ["legBR", "body", -0.17, -0.1, -0.34], ["lowBR", "legBR", 0, -0.22, 0],
  ["tail", "body", 0, 0.08, -0.5], ["earL", "head", 0.12, 0.14, 0.02], ["earR", "head", -0.12, 0.14, 0.02],
];

// ---------- couleurs ----------
const SKIN = { walker: ["#7d8f6a", "#8a9a80", "#6f7f66", "#93937e"], starved: ["#a6a68e", "#9c9a84"], sprinter: ["#7a8a76", "#86907c"], bullie: ["#6f8060", "#7c8466"], archer: ["#8a8270", "#7c7462"], boss: ["#5f6e58"] };
const SHIRT = ["#5a6a8a", "#8a3a2a", "#cfc6b4", "#3a5a3a", "#6a5a3a", "#2a2a30", "#7a6a8a", "#a8742a"], PANTS = ["#2a3248", "#3a3a3a", "#4a3a2a", "#2a3a2a", "#5a5a6a"];
const ICHOR = "#1e2410", FLESH = "#5a2e28", BONE = "#d8d0b8", DARK = "#16140f";
const EYES = { walker: "#d8ec5a", starved: "#ff7a2a", sprinter: "#ff2a2a", bullie: "#ffb82a", archer: "#7af0ff", boss: "#ff3a1a", pig: "#ff4a3a" };
const PROPS = {
  walker: { s: 1, hip: 0.95, neckY: 0.29, neckZ: 0.03, sh: 0.2, up: 0.29, fore: 0.27, hx: 0.1, th: 0.43, sn: 0.42 },
  starved: { s: 0.98, hip: 0.96, neckY: 0.28, neckZ: 0.05, sh: 0.18, up: 0.31, fore: 0.3, hx: 0.09, th: 0.44, sn: 0.43 },
  sprinter: { s: 0.98, hip: 0.98, neckY: 0.28, neckZ: 0.04, sh: 0.19, up: 0.3, fore: 0.28, hx: 0.095, th: 0.45, sn: 0.44 },
  archer: { s: 1, hip: 0.96, neckY: 0.29, neckZ: 0.03, sh: 0.19, up: 0.3, fore: 0.28, hx: 0.095, th: 0.44, sn: 0.43 },
  bullie: { s: 1.2, hip: 0.86, neckY: 0.27, neckZ: 0.07, sh: 0.3, up: 0.31, fore: 0.3, hx: 0.15, th: 0.37, sn: 0.39 },
  boss: { s: 2.0, hip: 0.86, neckY: 0.24, neckZ: 0.1, sh: 0.33, up: 0.3, fore: 0.32, hx: 0.15, th: 0.38, sn: 0.4 },
};

/** Habille un humanoïde (vêtements déchirés, côtes, ventre, capuche, armure de ferraille…). */
function dressHuman(b, type, v) {
  const P = PROPS[type], s = P.s, r = b.rnd, pick = a => a[Math.floor(r() * a.length)];
  const skin = SKIN[type][v % SKIN[type].length], shirt = pick(SHIRT), pants = pick(PANTS), shoe = "#1a1816";
  const thin = type === "starved" || type === "archer" ? 0.78 : type === "sprinter" ? 0.86 : 1, big = type === "bullie" ? 1.5 : type === "boss" ? 1.55 : 1;
  const L = (bone, kind, args, col, off = [0, 0, 0], rot, scl, o) => b.add(kind, args, bone, col, off.map(x => x * s), rot, scl, o);
  // bassin, ventre, torse
  L("hips", "box", [0.32 * s * big, 0.2 * s, 0.2 * s * big], pants, [0, 0.03, 0]);
  if (type === "bullie" || type === "boss") L("spine", "sph", [0.25 * s * big, 10, 8], type === "boss" ? "#3a3a36" : skin, [0, 0.1, 0.05], null, [1.05, 0.95, 1.0]);
  else L("spine", "box", [0.28 * s * thin, 0.26 * s, 0.17 * s * thin], type === "starved" ? skin : shirt, [0, 0.12, 0]);
  L("chest", "box", [0.38 * s * thin * (type === "bullie" ? 1.35 : 1), 0.3 * s, 0.22 * s * thin * (big > 1 ? 1.25 : 1)], type === "starved" || type === "bullie" ? skin : shirt, [0, 0.13, 0]);
  if (type === "starved" || type === "archer") for (let i = 0; i < 4; i++) L("chest", "box", [0.3 * s * thin, 0.018 * s, 0.03 * s], BONE, [0, 0.04 + i * 0.055, 0.1 * thin + 0.005], null, null, { jit: 0.05 }); // côtes
  if (type === "bullie") { L("chest", "box", [0.4 * s, 0.18 * s, 0.25 * s], "#e0d8c8", [0, 0.06, 0.005]); for (let i = 0; i < 3; i++) L("chest", "box", [0.1 * s, 0.012 * s, 0.02 * s], FLESH, [-0.1 + i * 0.08, 0.2, 0.15], [0, 0, 0.4]); } // débardeur, cicatrices
  // lambeaux de chemise
  if (type === "walker" || type === "sprinter") for (let i = 0; i < 4; i++) L("spine", "box", [0.06 * s, (0.08 + r() * 0.1) * s, 0.02 * s], shirt, [-0.1 + i * 0.065, -0.04 - r() * 0.04, 0.085 * thin], [0.1, 0, (r() - 0.5) * 0.4]);
  L("spine", "box", [0.07 * s, 0.05 * s, 0.02 * s], FLESH, [r() < 0.5 ? 0.06 : -0.06, 0.16, 0.09 * thin], null, null, { jit: 0.3 }); // plaie
  // cou, tête, mâchoire
  L("neck", "cyl", [0.05 * s * big * 0.9, 0.06 * s * big * 0.9, 0.1 * s], skin, [0, 0.0, 0]);
  const hr = (type === "bullie" ? 0.12 : type === "boss" ? 0.11 : 0.115) * s;
  L("head", "sph", [hr, 14, 11], skin, [0, 0.1, 0.02], null, [0.92, 1.05, 1]);
  L("head", "box", [hr * 1.6, hr * 0.35, hr * 0.5], DARK, [0, 0.12, 0.1], null, null, { jit: 0.05 }); // arcades sombres
  if (type !== "boss") L("head", "sph", [hr * 0.35, 6, 4], FLESH, [r() < 0.5 ? 0.06 : -0.06, 0.16, 0.04], null, null, { jit: 0.25 });
  L("jaw", "box", [hr * 1.3, hr * (type === "starved" ? 0.55 : 0.4), hr * 1.05], skin, [0, -0.01, 0.0]);
  L("jaw", "box", [hr * 1.1, hr * 0.1, hr * 0.15], BONE, [0, 0.025, 0.06], null, null, { jit: 0.05 }); // dents
  if (type === "sprinter") for (let i = 0; i < 5; i++) L("head", "cone", [0.035 * s, 0.12 * s, 4], "#2a2218", [(r() - 0.5) * 0.14, 0.2, (r() - 0.5) * 0.1], [(r() - 0.5) * 0.9, 0, (r() - 0.5) * 0.9]); // cheveux hirsutes
  if (type === "walker" && r() < 0.6) L("head", "sph", [hr * 1.02, 8, 5], pick(["#2a2218", "#4a3a2a", "#6a6a60"]), [0, 0.14, -0.01], null, [1, 0.55, 1]); // cheveux
  if (type === "archer") { L("head", "sph", [hr * 1.35, 10, 7], "#3a3426", [0, 0.12, -0.02], null, [1, 1.1, 1.05]); L("chest", "box", [0.42 * s, 0.34 * s, 0.26 * s], "#4a4232", [0, 0.12, -0.01]); } // capuche + cape
  // yeux (lueur)
  const ey = EYES[type], ez = 0.1 * s + hr * 0.25;
  for (const sx of [1, -1]) b.add("sph", [0.022 * s * (type === "boss" ? 1.4 : 1), 6, 4], "head", ey, [sx * 0.042 * s, 0.12 * s, ez - 0.01], null, null, { glow: true });
  // bras
  const ar = (type === "bullie" ? 0.08 : type === "boss" ? 0.075 : 0.048) * thin * (type === "starved" ? 0.9 : 1);
  for (const [sd, arm, fore, hand] of [[1, "armL", "foreL", "handL"], [-1, "armR", "foreR", "handR"]]) {
    const sleeve = type === "walker" && r() < 0.7 ? shirt : skin;
    L(arm, "sph", [ar * s * 1.3, 9, 7], sleeve, [0, -0.01, 0]); // épaule arrondie
    L(arm, "cap", [ar * s, P.up * s * 0.78], sleeve, [0, -P.up / 2, 0]);
    L(fore, "cap", [ar * s * 0.84, P.fore * s * 0.8], skin, [0, -P.fore / 2, 0]);
    if (type === "bullie" || type === "boss") L(fore, "sph", [ar * s * 1.25, 8, 6], skin, [0, -P.fore * 0.35, 0], null, [1, 1.5, 1]);
    const hs = (type === "boss" ? 1.6 : type === "bullie" ? 1.35 : 1) * s;
    L(hand, "box", [0.075 * hs, 0.1 * hs, 0.05 * hs], skin, [0, -0.05, 0.01]);
    for (let f = 0; f < 3; f++) L(hand, "cone", [0.012 * hs, 0.06 * hs, 4], BONE, [(-0.02 + f * 0.02) * hs / s, -0.115, 0.02], [0.4, 0, 0], null, { jit: 0.05 }); // griffes
    if (r() < 0.35 && type !== "boss") L(fore, "box", [ar * 1.6 * s, 0.05 * s, ar * 1.6 * s], FLESH, [0, -0.1, 0], null, null, { jit: 0.3 });
    // moignon (caché tant que le membre est là)
    L(sd > 0 ? "stAL" : "stAR", "cyl", [ar * s * 1.15, ar * s * 1.25, 0.06 * s], ICHOR, [0, -0.03, 0]);
    L(sd > 0 ? "stAL" : "stAR", "sph", [ar * s * 0.55, 6, 4], BONE, [0, -0.06, 0]);
  }
  // jambes
  const lr = (type === "bullie" || type === "boss" ? 0.095 : 0.065) * thin;
  for (const [sd, th, sh, ft] of [[1, "thighL", "shinL", "footL"], [-1, "thighR", "shinR", "footR"]]) {
    L(th, "cap", [lr * s * 1.02, P.th * s * 0.78], pants, [0, -P.th / 2, 0]);
    L(sh, "cap", [lr * s * 0.8, P.sn * s * 0.82], r() < 0.5 && type !== "boss" ? skin : pants, [0, -P.sn / 2, 0]);
    L(ft, "box", [0.1 * s, 0.07 * s, 0.24 * s * (type === "boss" ? 1.1 : 1)], type === "starved" ? skin : shoe, [0, -0.03, 0.05]);
    L(sd > 0 ? "stLL" : "stLR", "cyl", [lr * s * 1.2, lr * s * 1.3, 0.06 * s], ICHOR, [0, -0.05, 0]);
    L(sd > 0 ? "stLL" : "stLR", "sph", [lr * s * 0.5, 6, 4], BONE, [0, -0.09, 0]);
  }
  L("stNeck", "cyl", [0.065 * s * big * 0.9, 0.07 * s * big * 0.9, 0.05 * s], ICHOR, [0, 0.03, 0]);
  // ---- extras ----
  if (type === "archer") { // carquois
    L("chest", "cyl", [0.06 * s, 0.05 * s, 0.42 * s], "#5a3a22", [0.08, 0.16, -0.16], [0.35, 0, 0.3]);
    for (let i = 0; i < 4; i++) L("chest", "cyl", [0.006 * s, 0.006 * s, 0.25 * s], "#c8b890", [0.06 + (i % 2) * 0.03, 0.42, -0.22 - (i > 1 ? 0.02 : 0)], [0.35, 0, 0.3]);
  }
  if (type === "boss") { // le Démonteur : plaques de ferraille, épaulières à pointes, portière en bouclier, barres d'armature dans le dos
    const rust = ["#6a3a22", "#7a5a3a", "#4a4a48", "#8a6a4a"];
    L("chest", "box", [0.46 * s, 0.24 * s, 0.05 * s], pick(rust), [0, 0.12, 0.15], [0.1, 0, 0.05], null, { jit: 0.3 });
    L("chest", "box", [0.2 * s, 0.14 * s, 0.05 * s], pick(rust), [0.1, -0.02, 0.16], [0, 0, -0.2], null, { jit: 0.3 });
    for (const sx of [1, -1]) { L(sx > 0 ? "armL" : "armR", "sph", [0.13 * s, 8, 6], "#4a4a48", [0, -0.02, 0], null, [1.2, 0.8, 1.2], { jit: 0.3 }); for (let i = 0; i < 3; i++) L(sx > 0 ? "armL" : "armR", "cone", [0.03 * s, 0.16 * s, 5], "#8a8a86", [sx * 0.04 * (i - 1), 0.08, (i - 1) * 0.05], [0, 0, -sx * 0.4]); }
    L("foreL", "box", [0.06 * s, 0.5 * s, 0.38 * s], "#7a2a22", [0.07, -0.16, 0.02], null, null, { jit: 0.25 }); // portière
    L("foreL", "box", [0.065 * s, 0.16 * s, 0.24 * s], "#2a3440", [0.07, -0.06, 0.02]); // vitre
    for (const [x, rz] of [[0.08, 0.3], [-0.06, -0.2], [0.0, 0.05]]) L("chest", "cyl", [0.012 * s, 0.012 * s, 0.5 * s], "#5a3a2a", [x, 0.32, -0.12], [-0.4, 0, rz]);
    L("chest", "sph", [0.06 * s, 8, 6], "#ff7a1a", [0, 0.1, 0.17], null, null, { glow: true }); // cœur incandescent
    for (const hnd of ["handL", "handR"]) L(hnd, "box", [0.14 * s, 0.05 * s, 0.1 * s], "#6a6a66", [0, -0.04, 0.03], null, null, { jit: 0.2 }); // poings ferrés
  }
  if (type === "bullie") L("hips", "box", [0.5 * s, 0.06 * s, 0.32 * s], "#3a2a1a", [0, 0.1, 0]); // ceinture
}
/** Cochon zombifié : corps rose-gris pourri, côtes apparentes, défenses, yeux rouges. */
function dressPig(b) {
  const skin = "#a07c78", dark = "#4a3432";
  b.add("sph", [0.36, 12, 9], "body", skin, [0, 0, 0], null, [1, 0.88, 1.5]);
  for (let i = 0; i < 4; i++) b.add("box", [0.012, 0.3, 0.05], "body", BONE, [0.33, -0.02, -0.12 + i * 0.1], [0, 0, 0.3], null, { jit: 0.05 });
  b.add("sph", [0.14, 8, 6], "body", dark, [-0.2, 0.18, 0.1], null, [1, 0.5, 1], { jit: 0.3 });
  b.add("sph", [0.12, 8, 6], "body", dark, [0.18, 0.1, -0.3], null, [1, 0.6, 1.3], { jit: 0.3 });
  for (let i = 0; i < 6; i++) b.add("cone", [0.025, 0.09, 4], "body", BONE, [0, 0.3, -0.32 + i * 0.12], [-0.3, 0, 0], null, { jit: 0.05 }); // colonne vertébrale qui dépasse
  b.add("sph", [0.21, 10, 8], "head", skin, [0, 0, 0.02], null, [1, 0.95, 1.05]);
  b.add("cyl", [0.1, 0.11, 0.1], "head", "#d8a8a8", [0, -0.03, 0.2], [Math.PI / 2, 0, 0]);
  for (const sx of [1, -1]) { b.add("cone", [0.018, 0.09, 4], "jaw", "#f0e8d0", [sx * 0.08, 0.06, 0.06], [-0.4, 0, 0], null, { jit: 0.05 }); b.add("cone", [0.07, 0.14, 4], sx > 0 ? "earL" : "earR", skin, [0, 0.05, 0], [-0.3, 0, sx * 0.4]); }
  b.add("box", [0.16, 0.06, 0.14], "jaw", skin, [0, -0.01, 0.03]);
  for (const sx of [1, -1]) b.add("sph", [0.03, 6, 4], "head", EYES.pig, [sx * 0.09, 0.07, 0.15], null, null, { glow: true });
  for (const [up, low] of [["legFL", "lowFL"], ["legFR", "lowFR"], ["legBL", "lowBL"], ["legBR", "lowBR"]]) {
    b.add("cyl", [0.07, 0.06, 0.24], up, skin, [0, -0.1, 0]); b.add("cyl", [0.05, 0.045, 0.22], low, skin, [0, -0.1, 0]); b.add("box", [0.07, 0.05, 0.08], low, "#3a2a2a", [0, -0.22, 0.01]);
  }
  b.add("cyl", [0.02, 0.008, 0.18], "tail", skin, [0, 0, -0.06], [-1.2, 0, 0]);
}

// ---------- kits partagés (géométries par type et variante) ----------
const kits = new Map();
let baseMat = null, eyeMat = null;
function materials() {
  baseMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.05 });
  eyeMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  return { baseMat, eyeMat };
}
const VARIANTS = { walker: 4, starved: 2, sprinter: 2, bullie: 2, archer: 2, boss: 1, pig: 1 };
export function getKit(type, v = 0) {
  v = v % (VARIANTS[type] || 1); const key = type + v;
  if (kits.has(key)) return kits.get(key);
  const human = type !== "pig", rig = human ? humanRig(PROPS[type]) : PIG_RIG, b = new Builder(rig, hash(key) + 3);
  if (human) dressHuman(b, type, v); else dressPig(b);
  const { baseMat: mat, eyeMat: em } = materials();
  const gibRoots = human ? { head: "head", armL: "armL", armR: "armR", legL: "thighL", legR: "thighR", upper: "spine", foreL: "foreL", foreR: "foreR" } : { head: "head", legFL: "legFL", legBR: "legBR", body: "body" };
  const gibs = {};
  for (const [k, bone] of Object.entries(gibRoots)) gibs[k] = { geo: b.geometry({ bones: b.subtree(bone), origin: bone, skinned: false }), bone };
  const kit = { type, rig, geo: b.geometry(), eyes: b.geometry({ glow: true }), gibs, mat, eyeMat: em, human, P: PROPS[type] };
  for (const p of b.parts) p.g.dispose();
  kits.set(key, kit); return kit;
}
/** Préparation (pendant le chargement) : toutes les géométries sont construites d'avance → pas de saccade à la 1re vague. */
export function prewarmKits() { for (const [t, n] of Object.entries(VARIANTS)) for (let v = 0; v < n; v++) getKit(t, v); }

// =====================================================================
//  Un zombie
// =====================================================================
// Les zombies hors champ ne nécessitent pas le parcours complet du squelette.
// bonePos met à jour explicitement les os utilisés par une réaction à un impact.
class ZombieRoot extends THREE.Group {
  updateMatrixWorld(force) {
    if (this.visible || force) super.updateMatrixWorld(force);
  }
}
// La racine se déplace à chaque image. Seule une nouvelle pose nécessite
// de recalculer les matrices locales et de renvoyer la texture des os.
class PoseSkeleton extends THREE.Skeleton {
  update() {
    if (!this.rig) return super.update();
    if (!this.dirty) return;
    this.rig.updateMatrixWorld(true);
    super.update();
    this.dirty = false;
  }
}

export class ZombieModel {
  constructor(type, variant = 0) {
    const kit = this.kit = getKit(type, variant);
    this.type = type; this.root = new ZombieRoot(); this.bones = {}; const list = [];
    // L'arc est directement attaché à la main de l'archer dans la scène.
    const rig = type === "archer" ? this.root : new THREE.Group();
    for (const [name, parent, x, y, z] of kit.rig) { const bn = new THREE.Bone(); bn.name = name; bn.position.set(x, y, z); (parent ? this.bones[parent] : rig).add(bn); this.bones[name] = bn; list.push(bn); }
    rig.updateMatrixWorld(true);
    this.skeleton = new PoseSkeleton(list);
    if (rig !== this.root) { this.skeleton.rig = rig; this.skeleton.dirty = true; }
    this.mat = kit.mat.clone(); this.mat.emissive = new THREE.Color(0); this.mat.userData.zombie = true;
    this.mesh = new THREE.SkinnedMesh(kit.geo, this.mat); this.mesh.bind(this.skeleton); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = false;
    this.eyes = new THREE.SkinnedMesh(kit.eyes, kit.eyeMat); this.eyes.bind(this.skeleton); this.eyes.frustumCulled = false;
    if (this.skeleton.rig) this.mesh.bindMode = this.eyes.bindMode = THREE.DetachedBindMode;
    // Le tri du rendu peut utiliser la sphère du kit partagé, sans calculer
    // la position de chaque sommet au premier affichage de chaque zombie.
    this.mesh.boundingSphere = kit.geo.boundingSphere.clone();
    this.eyes.boundingSphere = kit.eyes.boundingSphere.clone();
    this.root.add(this.mesh, this.eyes);
    this.rest = {}; for (const [n, bn] of Object.entries(this.bones)) this.rest[n] = bn.position.clone();
    for (const s of ["stAL", "stAR", "stLL", "stLR", "stNeck"]) this.bones[s]?.scale.setScalar(1e-4);
    this.lost = 0; this.headGone = false; this.upperGone = false;
    if (type === "archer") this.addBow();
  }
  addBow() {
    const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.9 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 4, 14, Math.PI * 0.9), wood); arc.rotation.z = Math.PI / 2 + Math.PI * 0.05; g.add(arc);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.82, 3), new THREE.MeshBasicMaterial({ color: 0xd8d0b0 })); str.position.x = -0.0; g.add(str);
    for (const sy of [1, -1]) { const bn = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 4), new THREE.MeshStandardMaterial({ color: BONE })); bn.position.set(0.03, sy * 0.4, 0); g.add(bn); }
    g.position.set(0, -0.07, 0.04); g.rotation.set(0, Math.PI / 2, 0); this.bones.handL.add(g); this.bow = g; this.bowStr = str;
  }
  /** Membre arraché : l'os est réduit à rien, le moignon apparaît. */
  setLost(mask) {
    this.skeleton.dirty = true;
    const was = this.lost; this.lost |= mask;
    for (const [bit, bone, st] of [[LB.al, "armL", "stAL"], [LB.ar, "armR", "stAR"], [LB.ll, "thighL", "stLL"], [LB.lr, "thighR", "stLR"]]) {
      if (!(this.lost & bit) || !this.bones[bone]) continue;
      this.bones[bone].scale.setScalar(1e-4); this.bones[st]?.scale.setScalar(1);
    }
    if (this.lost & LB.al && this.bow) this.bow.visible = false;
    return this.lost & ~was;
  }
  hideHead() { if (this.headGone || !this.bones.neck) return; this.headGone = true; this.skeleton.dirty = true; this.bones.neck.scale.setScalar(1e-4); this.bones.stNeck?.scale.setScalar(1); }
  hideUpper() { if (this.upperGone || !this.bones.spine) return; this.upperGone = true; this.skeleton.dirty = true; this.bones.spine.scale.setScalar(1e-4); this.bones.stLL?.scale.setScalar(1e-4); }
  /** Position monde d'un os (pour les effets et les morceaux détachés). */
  boneMatrix(b) {
    b.updateWorldMatrix(true, false);
    if (!this.skeleton.rig) return b.matrixWorld;
    this.root.updateWorldMatrix(true, false);
    return M4.multiplyMatrices(this.root.matrixWorld, b.matrixWorld);
  }
  bonePos(name, out = new THREE.Vector3()) {
    const b = this.bones[name];
    return b ? out.setFromMatrixPosition(this.boneMatrix(b)) : out.copy(this.root.position);
  }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.skeleton.dispose(); this.bow?.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
}

// =====================================================================
//  Animations (procédurales). A = état d'animation du zombie (phases, poids), pose écrite dans les os.
// =====================================================================
const TMP = {};
function set(B, name, x = 0, y = 0, z = 0) { const b = B[name]; if (b) b.rotation.set(x, y, z); }
/** Pose d'un humanoïde. t = temps, A = { phase, speed, st, k (avancée d'une action), seed, lost, crawl, flinch… } */
export function poseHuman(m, A, dt) {
  m.skeleton.dirty = true;
  const B = m.bones, P = m.kit.P, s = P.s, type = m.type, st = A.st, w = A.seed, lost = m.lost;
  const crawl = (lost & (LB.ll | LB.lr)) === (LB.ll | LB.lr), limp = !crawl && (lost & (LB.ll | LB.lr)), armlessL = lost & LB.al, armlessR = lost & LB.ar;
  const t = A.t, sin = Math.sin, cos = Math.cos;
  let hipY = P.hip * s, hipX = 0, hipZ = 0, spineX = 0.18, spineZ = 0, chestY = 0, hipYaw = 0, headX = 0.1, headZ = 0, jaw = 0.12 + 0.1 * Math.max(0, sin(t * 1.7 + w * 5));
  let aL = [-0.2, 0, 0.1], aR = [-0.2, 0, -0.1], fL = [-0.2, 0, 0], fR = [-0.2, 0, 0], tL = [0, 0, 0], tR = [0, 0, 0], sL = [0, 0, 0], sR = [0, 0, 0], ftL = [0, 0, 0], ftR = [0, 0, 0], hips = [0, 0, 0];
  const spd = A.speed;
  if (st === ST.RISE) { // sort de terre : bras tendus vers le ciel qui griffent
    const k = A.k; spineX = 0.5 - k * 0.3; headX = -0.4 + k * 0.4; jaw = 0.4;
    aL = [-2.7 + sin(t * 7) * 0.4, 0, 0.2]; aR = [-2.5 + sin(t * 7 + 2) * 0.4, 0, -0.2]; fL = [-0.6 + sin(t * 9) * 0.3, 0, 0]; fR = [-0.5, 0, 0]; hips = [0.15, 0, sin(t * 3) * 0.1];
  } else if (crawl) { // rampe en tirant sur les bras
    const ph = A.phase; hipY = 0.22 * s; hips = [1.42, 0, sin(ph) * 0.12]; spineX = -0.05; headX = -1.0; headZ = sin(ph * 0.5) * 0.2; jaw = 0.25 + 0.15 * sin(t * 6);
    aL = [-Math.PI + 0.9 * (0.5 + 0.5 * sin(ph)), 0, 0.25]; aR = [-Math.PI + 0.9 * (0.5 + 0.5 * sin(ph + Math.PI)), 0, -0.25];
    fL = [-0.4 - 0.5 * Math.max(0, sin(ph)), 0, 0]; fR = [-0.4 - 0.5 * Math.max(0, sin(ph + Math.PI)), 0, 0];
  } else if (st === ST.EAT) { // à genoux, festin
    hipY = P.hip * s * 0.52; tL = [-1.35, 0, 0.12]; tR = [-1.2, 0, -0.12]; sL = [2.3, 0, 0]; sR = [2.2, 0, 0]; ftL = [-0.6, 0, 0]; ftR = [-0.6, 0, 0];
    spineX = 0.75; headX = 0.45 + sin(t * 11) * 0.14; jaw = 0.15 + 0.3 * Math.abs(sin(t * 9));
    aL = [-1.1 + sin(t * 6) * 0.25, 0, 0.35]; aR = [-1.25 + sin(t * 6 + 1.5) * 0.25, 0, -0.35]; fL = [-1.5, 0, 0]; fR = [-1.4, 0, 0];
  } else if (st === ST.BREAK) { // tape sur la rambarde
    spineX = 0.35; headX = 0.2; jaw = 0.35;
    aL = [-2.1 + sin(t * 9) * 0.9, 0, 0.15]; aR = [-2.1 + sin(t * 9 + Math.PI) * 0.9, 0, -0.15]; fL = [-0.5, 0, 0]; fR = [-0.5, 0, 0]; tL = [-0.2, 0, 0]; sL = [0.25, 0, 0];
  } else if (st === ST.STUN) { spineX = 0.1 + sin(t * 4) * 0.1; spineZ = sin(t * 3) * 0.2; headX = 0.5; headZ = sin(t * 5) * 0.4; aL = [0.1, 0, 0.3]; aR = [0.1, 0, -0.3]; fL = [-0.1, 0, 0]; fR = [-0.1, 0, 0]; jaw = 0.4; }
  else if (st === ST.KNOCK) { hipY = 0.25 * s; hips = [-1.45, 0, 0]; headX = 0.3; aL = [-2.6 + sin(t * 12) * 0.4, 0, 0.7]; aR = [-2.4 + sin(t * 12 + 1) * 0.4, 0, -0.7]; tL = [-0.5 + sin(t * 10) * 0.3, 0, 0]; tR = [-0.3 + sin(t * 10 + 2) * 0.3, 0, 0]; sL = [0.6, 0, 0]; sR = [0.4, 0, 0]; jaw = 0.5; }
  else if (st === ST.ROAR) { const k = clamp(A.k * 2, 0, 1); spineX = -0.35 * k; headX = -0.7 * k; jaw = 0.75 * k; aL = [-1.6 * k, 0, 0.9 * k]; aR = [-1.6 * k, 0, -0.9 * k]; fL = [-0.9 * k, 0, 0]; fR = [-0.9 * k, 0, 0]; chestY = sin(t * 18) * 0.05 * k; }
  else if (st === ST.DRAW && !armlessL && !armlessR) { // archer : bande son arc
    const k = clamp(A.k * 1.3, 0, 1); spineX = 0.05; chestY = -0.55 * k; headX = 0; headZ = 0.1;
    aL = [-1.55, 0.0, 0.05 + 0.1 * k]; fL = [-0.05, 0, 0]; aR = [-1.45 * k - 0.2, 0, -0.1]; fR = [-0.4 - 1.9 * k, 0, 0];
    if (m.bowStr) m.bowStr.position.x = -0.12 * k;
  } else {
    // ---- locomotion ----
    const ph = A.phase, run = st === ST.RUN || st === ST.CHARGE, mv = clamp(spd / (run ? 4 : 1.2), 0, 1);
    if (run && type === "sprinter") { // course effrénée, penché en avant, bras qui battent
      spineX = 0.6; headX = -0.45; jaw = 0.45 + 0.2 * sin(t * 13);
      tL = [-0.95 * sin(ph), 0, 0.03]; tR = [0.95 * sin(ph), 0, -0.03]; sL = [0.3 + 1.2 * Math.max(0, sin(ph + 0.9)), 0, 0]; sR = [0.3 + 1.2 * Math.max(0, -sin(ph + 0.9)), 0, 0];
      aL = [0.9 * sin(ph) - 0.6, 0, 0.4]; aR = [-0.9 * sin(ph) - 0.6, 0, -0.4]; fL = [-1.1, 0, 0]; fR = [-1.1, 0, 0]; hipY -= Math.abs(sin(ph)) * 0.05; spineZ = sin(ph) * 0.1;
    } else if (type === "bullie" || type === "boss") { // pas lourds, balancement
      const a = (run ? 0.5 : 0.38) * mv; spineX = 0.2 + (run ? 0.15 : 0); spineZ = sin(ph) * 0.13 * mv; headX = 0.15; chestY = sin(ph) * 0.12 * mv;
      tL = [-a * sin(ph), 0, 0.06]; tR = [a * sin(ph), 0, -0.06]; sL = [Math.max(0, sin(ph + 0.8)) * 0.7 * mv, 0, 0]; sR = [Math.max(0, -sin(ph + 0.8)) * 0.7 * mv, 0, 0];
      aL = [-0.25 + 0.45 * sin(ph) * mv, 0, 0.25]; aR = [-0.25 - 0.45 * sin(ph) * mv, 0, -0.25]; fL = [-0.45, 0, 0]; fR = [-0.45, 0, 0]; hipY -= Math.abs(sin(ph)) * 0.06 * s; hipX = sin(ph) * 0.05 * s;
      jaw = 0.25 + 0.15 * sin(t * 2);
      if (mv < 0.3) { chestY += sin(t * 0.8) * 0.08; spineX += 0.04 * sin(t * 1.6); headZ += sin(t * 0.5 + w) * 0.12; } // grosse respiration, il cherche sa proie
    } else { // démarche traînante : une jambe qui traîne, bras tendus vers l'avant, tête qui ballotte
      const drag = w > 0.5 ? 1 : -1, a = 0.42 * mv;
      spineX = 0.22 + 0.06 * sin(ph * 2); spineZ = sin(ph) * 0.1 * mv; headX = 0.2 + 0.08 * sin(ph * 2 + 1); headZ = 0.35 * (w - 0.5) + sin(ph) * 0.12;
      tL = [-a * sin(ph) * (drag > 0 ? 0.55 : 1), 0, 0.04]; tR = [a * sin(ph) * (drag < 0 ? 0.55 : 1), 0, -0.04];
      sL = [Math.max(0, sin(ph + 0.7)) * 0.65 * mv, 0, 0]; sR = [Math.max(0, -sin(ph + 0.7)) * 0.65 * mv, 0, 0];
      ftL = [drag > 0 ? 0.35 * mv : 0, drag > 0 ? 0.3 : 0, 0]; ftR = [drag < 0 ? 0.35 * mv : 0, drag < 0 ? -0.3 : 0, 0];
      const reach = w > 0.25; // la plupart tendent les bras
      aL = reach ? [-1.35 + 0.12 * sin(ph * 0.5 + w), 0, 0.08] : [-0.15 + 0.35 * sin(ph), 0, 0.12]; aR = reach ? [-1.15 + 0.12 * sin(ph * 0.5 + 2), 0, -0.1] : [-0.15 - 0.35 * sin(ph), 0, -0.12];
      fL = [reach ? -0.25 : -0.3, 0, 0]; fR = [reach ? -0.35 : -0.3, 0, 0];
      hipY -= Math.abs(sin(ph)) * 0.035 * s; hipX = sin(ph) * 0.03;
      chestY = -sin(ph) * 0.16 * mv; hipYaw = sin(ph) * 0.1 * mv; // les épaules tournent à l'inverse des hanches
      if (mv < 0.3) { // à l'arrêt : il tangue, la tête roule, les bras pendent en se balançant, il respire
        const id = 1 - mv / 0.3, sw = sin(t * 1.25 + w * 7);
        spineZ += sw * 0.1 * id; headZ += sin(t * 0.85 + w * 3) * 0.28 * id; hipX += sw * 0.035 * id; chestY += sin(t * 0.6 + w) * 0.14 * id; spineX += sin(t * 2.1 + w) * 0.03 * id;
        if (!reach) { aL = [-0.12 + sin(t * 1.25 + 1) * 0.12, 0, 0.14]; aR = [-0.12 + sin(t * 1.25 + 2.2) * 0.12, 0, -0.14]; }
      }
      if (type === "starved") { spineX += 0.2; headX += 0.12 + 0.13 * sin(t * 7.5) * Math.max(0.3, 1 - mv); headZ += sin(t * 4.2 + w) * 0.12; } // voûté, il renifle
      if (limp) { // une jambe en moins : sautille et se penche du côté manquant
        const side = lost & LB.ll ? 1 : -1; spineZ = side * 0.28 + sin(ph * 2) * 0.1; hipY -= 0.08 + Math.abs(sin(ph * 2)) * 0.06; hips = [0.15, 0, side * 0.2];
        tL = side > 0 ? tL : [-0.5 * sin(ph * 2) * mv, 0, 0]; tR = side < 0 ? tR : [-0.5 * sin(ph * 2) * mv, 0, 0];
        aL = [-0.6 + 0.5 * sin(ph * 2), 0, 0.6]; aR = [-0.6 - 0.5 * sin(ph * 2), 0, -0.6];
      }
    }
    if (type === "archer" && !armlessL) { aL = [-0.6, 0, 0.15]; fL = [-0.3, 0, 0]; }
  }
  // ---- coup (surimpression) : k va de 0 à 1 ----
  if (A.atkT >= 0 && A.atkT < A.atkDur && !crawl) {
    const k = A.atkT / A.atkDur, up = smooth(clamp(k / 0.55, 0, 1)), down = smooth(clamp((k - 0.55) / 0.2, 0, 1)), back = smooth(clamp((k - 0.8) / 0.2, 0, 1));
    hipZ += (A.atkKind === "smash" || A.atkKind === "stomp" ? -0.04 * up : 0.13 * down * (1 - back)) * s; // fente vers la cible
    if (A.atkKind === "punch") { chestY += (-0.6 * up + 1.0 * down) * (1 - back); aR = [lerp(aR[0], 0.7, up) * (1 - down) + -1.6 * down * (1 - back), 0, -0.2]; fR = [-1.6 * up * (1 - down), 0, 0]; spineX += 0.3 * down * (1 - back); }
    else if (A.atkKind === "bite") { headX += 0.7 * down * (1 - back); jaw = 0.2 + 0.6 * up - 0.5 * down; spineX += 0.35 * down * (1 - back); }
    else if (A.atkKind === "stomp" || A.atkKind === "smash") { const h = -2.9 * up * (1 - down) - 1.0 * down; aL = [h, 0, 0.25]; aR = [h, 0, -0.25]; fL = [-0.5 * up, 0, 0]; fR = [-0.5 * up, 0, 0]; spineX += -0.3 * up + 0.9 * down * (1 - back); hipY -= 0.25 * s * down * (1 - back); jaw = 0.6 * up; }
    else { const h = lerp(-2.5, -0.5, down); aL = [lerp(aL[0], h, up), 0, 0.2]; aR = [lerp(aR[0], h - 0.25, up), 0, -0.2]; fL = [-0.7 * up * (1 - down), 0, 0]; fR = [-0.9 * up * (1 - down), 0, 0]; spineX += 0.4 * down * (1 - back); jaw = 0.5 * up; }
  }
  // sursaut quand il est touché
  if (A.flinch > 0) { const f = A.flinch; spineX -= 0.35 * f * A.fx; spineZ += 0.3 * f * A.fz; headX -= (A.fHead ? 0.9 : 0.3) * f; hipZ += 0.08 * f * A.fx * s; hipX += 0.06 * f * A.fz * s; } // il recule sous l'impact
  // spasmes : de temps en temps la tête sursaute, la mâchoire claque, un bras tressaille
  if (type !== "boss" && st !== ST.RISE && st !== ST.KNOCK) { const sp = Math.max(0, sin(t * 0.83 + w * 40) - 0.965) * 28; if (sp > 0) { headZ += sp * (w > 0.5 ? 0.55 : -0.55); headX -= sp * 0.25; jaw += sp * 0.35; aR = [aR[0] - sp * 0.35, aR[1], aR[2]]; } }
  // ---- écriture (lissage : transitions douces entre états) ----
  // un seul recalcul du quaternion par os (avant : trois, un par angle, pour le même résultat)
  const k = Math.min(1, dt * (A.snap ? 30 : 12)), L = (name, a) => { const b = B[name]; if (!b) return; b.rotation.set(lerp(b.rotation.x, a[0], k), lerp(b.rotation.y, a[1], k), lerp(b.rotation.z, a[2], k)); };
  B.hips.position.y = lerp(B.hips.position.y, hipY, k); B.hips.position.x = lerp(B.hips.position.x, hipX, k); B.hips.position.z = lerp(B.hips.position.z, hipZ, k);
  L("hips", [hips[0], hips[1] + hipYaw, hips[2]]); L("spine", [spineX * 0.55, 0, spineZ * 0.5]); L("chest", [spineX * 0.45, chestY, spineZ * 0.5]); L("neck", [headX * 0.5, 0, headZ * 0.4]); L("head", [headX * 0.5, 0, headZ * 0.6]); L("jaw", [jaw, 0, 0]);
  L("armL", aL); L("armR", aR); L("foreL", fL); L("foreR", fR); L("thighL", tL); L("thighR", tR); L("shinL", sL); L("shinR", sR); L("footL", ftL); L("footR", ftR);
  L("handL", [0.2, 0, 0.1]); L("handR", [0.2, 0, -0.1]);
}
export function posePig(m, A, dt) {
  m.skeleton.dirty = true;
  const B = m.bones, t = A.t, st = A.st, sin = Math.sin;
  let body = [0, 0, 0], head = [0.1, 0, 0], jaw = 0.1, legs = [0, 0, 0, 0], lows = [0, 0, 0, 0], bodyY = 0.58, tail = sin(t * 8) * 0.5;
  if (st === ST.WINDUP) { body = [0.12, 0, 0]; head = [0.35, 0, 0]; legs = [-0.6 + sin(t * 16) * 0.5, 0.1, 0.25, 0.25]; jaw = 0.25; bodyY = 0.53; } // gratte le sol
  else if (st === ST.CHARGE || st === ST.RUN) { const ph = A.phase; legs = [sin(ph) * 0.9, sin(ph + 0.4) * 0.9, sin(ph + Math.PI) * 0.9, sin(ph + Math.PI + 0.4) * 0.9]; lows = legs.map(x => Math.max(0, -x) * 0.8); body = [sin(ph * 2) * 0.06, 0, 0]; head = [0.25, 0, 0]; jaw = 0.35; bodyY = 0.58 + Math.abs(sin(ph)) * 0.05; }
  else if (st === ST.ATTACK) { head = [0.5, 0, 0]; jaw = 0.5; }
  else if (st === ST.RISE) { body = [-0.5, 0, 0]; head = [-0.4, 0, 0]; legs = [-1, -1, 0.5, 0.5]; }
  else { const ph = A.phase, mv = clamp(A.speed / 2, 0, 1); legs = [sin(ph) * 0.45 * mv, sin(ph + Math.PI) * 0.45 * mv, sin(ph + Math.PI) * 0.45 * mv, sin(ph) * 0.45 * mv]; lows = legs.map(x => Math.max(0, -x) * 0.6); head = [0.15 + sin(t * 3) * 0.08 + sin(ph * 2) * 0.08 * mv, sin(t * 0.7) * 0.3, sin(ph) * 0.06 * mv]; jaw = 0.1 + 0.1 * Math.abs(sin(t * 4)); body = [0, 0, sin(ph) * 0.07 * mv]; bodyY = 0.58 + Math.abs(sin(ph)) * 0.025 * mv; if (mv < 0.3) head[0] += 0.25 + sin(t * 9) * 0.08; } // il fouille le sol du groin à l'arrêt
  if (A.flinch > 0) body[2] += 0.3 * A.flinch * A.fz;
  const k = Math.min(1, dt * 12), L = (n, a) => { const b = B[n]; if (!b) return; b.rotation.set(lerp(b.rotation.x, a[0], k), lerp(b.rotation.y, a[1], k), lerp(b.rotation.z, a[2], k)); };
  B.body.position.y = lerp(B.body.position.y, bodyY, k);
  L("body", body); L("head", head); L("jaw", [jaw, 0, 0]); L("tail", [-0.4, tail, 0]);
  const flap = sin(t * (st === ST.CHARGE ? 22 : 7)) * (st === ST.CHARGE ? 0.5 : 0.18); L("earL", [0.1, 0, 0.08 + flap]); L("earR", [0.1, 0, -0.08 - flap]);
  ["legFL", "legFR", "legBL", "legBR"].forEach((n, i) => L(n, [legs[i], 0, 0])); ["lowFL", "lowFR", "lowBL", "lowBR"].forEach((n, i) => L(n, [lows[i], 0, 0]));
}

// =====================================================================
//  Morceaux (membres arrachés, têtes) et morts
// =====================================================================
const GIB_MAX = 70;
const ICHOR_DROP = new THREE.Color(0x2c3a14);
const chunkMat = () => TMP.chunk ||= new THREE.MeshStandardMaterial({ color: 0x3a4a24, roughness: 0.9 });
const chunkMat2 = () => TMP.chunk2 ||= new THREE.MeshStandardMaterial({ color: 0x5a3a2a, roughness: 0.85 });
const boneMat = () => TMP.bone ||= new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.7 });
const chunkGeo = () => TMP.cg ||= new THREE.IcosahedronGeometry(0.06, 0);
let mistTex = null;
function mist() { return mistTex ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(); }

export class Gore {
  constructor(scene, fx) { this.scene = scene; this.fx = fx; this.gibs = []; this.lite = false; }
  /** Morceau physique : maillage (géométrie partagée), vitesse, rotation, rebonds au sol, puis il s'enfonce. */
  gib(mesh, v, w, life = 7, r = 0.12) {
    mesh.castShadow = !this.lite; this.scene.add(mesh);
    this.gibs.push({ m: mesh, v, w, life, t: 0, r, rest: false });
    while (this.gibs.length > GIB_MAX) { const g = this.gibs.shift(); g.m.removeFromParent(); }
  }
  /** Détache un membre d'un zombie (même apparence) et le projette. */
  limb(model, key, dir, force = 4) {
    const G = model.kit.gibs[key]; if (!G) return;
    const mesh = new THREE.Mesh(G.geo, model.kit.mat); const b = model.bones[G.bone]; if (!b) return;
    model.boneMatrix(b).decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.scale.set(1, 1, 1); // même si l'os est déjà réduit à zéro
    const v = new THREE.Vector3(dir.x * force * (0.6 + Math.random() * 0.6) + (Math.random() - 0.5) * 2, 2.5 + Math.random() * force * 0.6, dir.z * force * (0.6 + Math.random() * 0.6) + (Math.random() - 0.5) * 2);
    const w = new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
    this.gib(mesh, v, w, 7, key === "upper" ? 0.25 : 0.1);
    this.ichor(mesh.position, dir, 10);
    return mesh;
  }
  /** Gerbe d'ichor (gouttelettes sombres verdâtres, pas de sang réaliste). */
  ichor(pos, dir, n = 12, spread = 3) {
    // gouttes du tampon commun des effets : un seul appel de dessin pour toutes les gerbes (avant : un objet par impact)
    if (this.lite) n = Math.ceil(n / 2);
    const dx = dir?.x || 0, dz = dir?.z || 0;
    for (let i = 0, m = Math.min(30, n); i < m; i++) this.fx.drops.emit(pos.x, pos.y, pos.z, dx * spread * Math.random() + (Math.random() - 0.5) * spread, Math.random() * spread * 0.9, dz * spread * Math.random() + (Math.random() - 0.5) * spread, ICHOR_DROP, 1, 0.6, 14, 0.02, 0);
  }
  /** Explosion d'une tête / d'un torse : morceaux, éclats d'os, brume sombre. */
  burst(pos, dir, n = 10, power = 5, color = 0x2a3418) {
    if (this.lite) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(chunkGeo(), i % 4 === 0 ? boneMat() : i % 3 === 0 ? chunkMat2() : chunkMat()); m.position.copy(pos); const sc = 0.6 + Math.random() * 1.4; m.scale.setScalar(sc);
      const v = new THREE.Vector3((dir?.x || 0) * power * Math.random() + (Math.random() - 0.5) * power, 1 + Math.random() * power, (dir?.z || 0) * power * Math.random() + (Math.random() - 0.5) * power);
      this.gib(m, v, new THREE.Vector3(Math.random() * 20, Math.random() * 20, Math.random() * 20), 4 + Math.random() * 2, 0.05 * sc);
    }
    this.ichor(pos, dir, 22, power * 0.8);
    for (let i = 0; i < (this.lite ? 2 : 5); i++) { // brume (sprites groupés des effets)
      const s = this.fx.sprite(mist(), color, THREE.NormalBlending, 0.7); s.position.copy(pos);
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.5 + (dir?.x || 0) * 1.5, Math.random() * 0.8, (Math.random() - 0.5) * 1.5 + (dir?.z || 0) * 1.5);
      this.fx.add({ t: 0, life: 0.9 + Math.random() * 0.5, obj: s, upd: (it, k, dt) => { s.position.addScaledVector(v, dt); s.scale.setScalar(0.3 + k * 1.4); s.material.opacity = 0.7 * (1 - k); } });
    }
  }
  update(dt) {
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i], m = g.m; g.t += dt;
      if (g.t > g.life) { m.position.y -= dt * 0.35; if (g.t > g.life + 1.2) { m.removeFromParent(); this.gibs.splice(i, 1); } continue; }
      if (g.rest) continue;
      g.v.y -= 20 * dt; m.position.addScaledVector(g.v, dt);
      m.rotation.x += g.w.x * dt; m.rotation.y += g.w.y * dt; m.rotation.z += g.w.z * dt;
      if (m.position.y < g.r) { m.position.y = g.r; g.v.y *= -0.32; g.v.x *= 0.55; g.v.z *= 0.55; g.w.multiplyScalar(0.5); if (Math.abs(g.v.y) < 0.6 && g.v.lengthSq() < 0.4) g.rest = true; }
    }
  }
  clear() {
    this.disposed = true;
    for (const g of this.gibs) g.m.removeFromParent();
    this.gibs.length = 0;
  }
}

/** Mort jouée par le modèle (le zombie n'existe plus côté serveur). how = façon de mourir (voir src/horde.js). */
export class Corpse {
  constructor(model, how, d, gore, view) {
    this.m = model; this.how = how; this.t = 0; this.gore = gore; this.view = view;
    const dir = this.dir = new THREE.Vector3(d.dx || 0, 0, d.dz || 0); if (dir.lengthSq() < 0.01) dir.set(Math.sin(model.root.rotation.y + Math.PI), 0, Math.cos(model.root.rotation.y + Math.PI)); dir.normalize();
    this.vel = new THREE.Vector3(); this.spin = new THREE.Vector3(); this.air = false; this.settle = 0; this.sink = 0; this.f = d.f || 3;
    const root = model.root, ry = root.rotation.y;
    this.side = Math.sign(dir.x * Math.cos(ry) - dir.z * Math.sin(ry)) || 1; // vers où il tombe (côté)
    this.back = (dir.x * Math.sin(ry) + dir.z * Math.cos(ry)) < 0 ? 1 : -1;     // 1 = projeté vers l'arrière de son corps
    this.lie = 0; this.lieAxis = 0; // 0 → couché (rotation autour de l'axe latéral)
    this.start(d);
  }
  launch(up, f, spinK) {
    const m = this.m; this.air = true; this.vel.set(this.dir.x * f, up, this.dir.z * f);
    const lat = new THREE.Vector3(-this.dir.z, 0, this.dir.x); this.spin.copy(lat).multiplyScalar(-spinK);
    m.root.position.y += 0.05;
  }
  start(d) {
    const m = this.m, g = this.gore, how = this.how, dir = this.dir, human = m.kit.human;
    const headPos = m.bonePos(human ? "head" : "head"), chest = m.bonePos(human ? "chest" : "body");
    this.limp = true;
    if (d.lb) { const newly = m.setLost(d.lb & ~m.lost); this.detachNew(newly); }
    switch (how) {
      case "headpop": case "headsmash": m.hideHead(); g.burst(headPos, dir, 9, how === "headsmash" ? 4 : 6); this.fall = "knees"; break;
      case "headshot": this.fall = "back"; this.view.flinchHead = 1; break;
      case "headflip": m.hideHead(); g.burst(headPos, dir, 12, 8); this.launch(6.5, 6.5, 13); this.flip = true; break;
      case "behead": { const hm = human ? g.limb(m, "head", dir, 4.5) : null; m.hideHead(); g.ichor(headPos, dir, 14, 3); this.fall = "knees"; this.delay = 0.45; break; }
      case "halve": if (human) { const up = g.limb(m, "upper", dir, 3.5); if (up) up.userData.big = 1; m.hideUpper(); g.ichor(chest, dir, 18, 3); this.fall = "legs"; } else this.fall = "side"; break;
      case "burst": if (human) { g.limb(m, "head", dir, 7); g.limb(m, "armL", dir, 7); g.limb(m, "armR", dir, 7); m.hideUpper(); g.burst(chest, dir, 14, 7); this.fall = "legs"; this.delay = 0.5; } else { g.burst(chest, dir, 14, 7); this.launch(4, 6, 6); } break;
      case "blast": case "bossblast": {
        const keys = human ? ["head", "armL", "armR", "legL", "legR"] : ["head", "legFL", "legBR"], f = how === "bossblast" ? 9 : 11;
        const bx = d.bx ?? m.root.position.x - dir.x, bz = d.bz ?? m.root.position.z - dir.z;
        for (const k of keys) { if (k === "armL" && m.lost & LB.al || k === "armR" && m.lost & LB.ar || k === "legL" && m.lost & LB.ll || k === "legR" && m.lost & LB.lr) continue; const p = m.bonePos(m.kit.gibs[k].bone), dd = new THREE.Vector3(p.x - bx, 0, p.z - bz).normalize(); g.limb(m, k, dd.lengthSq() ? dd : dir, f); }
        if (human) { const t = g.limb(m, "upper", dir, f * 0.6); if (t) t.userData.big = 1; }
        g.burst(chest, dir, 18, 9); m.root.visible = false; this.gone = true; break;
      }
      case "launch": this.launch(4.5, this.f, 4); break;
      case "punch": this.launch(6.5, this.f, 9 + Math.random() * 6); this.spin.y = (Math.random() - 0.5) * 10; break;
      case "knock": this.launch(3.5, 6, 5); break;
      case "cut": this.fall = this.back > 0 ? "back" : "front"; break;
      case "legoff": { const k = d.zn === 4 ? "legL" : "legR", bit = d.zn === 4 ? LB.ll : LB.lr; if (!(m.lost & bit)) { g.limb(m, k, dir, 3); m.setLost(bit); } this.fall = "side"; this.side = d.zn === 4 ? 1 : -1; break; }
      case "armoff": { const k = d.zn === 2 ? "armL" : "armR", bit = d.zn === 2 ? LB.al : LB.ar; if (!(m.lost & bit)) { g.limb(m, k, dir, 3.5); m.setLost(bit); } this.fall = this.back > 0 ? "back" : "front"; break; }
      case "burn": this.burnT = 0; this.fall = "knees"; this.delay = 1.3; break;
      case "zap": this.delay = 0.8; this.fall = "back"; break;
      case "shred": this.delay = 0.65; this.fall = "back"; this.shred = 0; break;
      case "crush": this.crush = true; g.burst(chest, new THREE.Vector3(), 8, 3); break;
      case "bossfall": this.delay = 1.4; this.fall = "front"; this.boss = true; break;
      case "flat": this.fall = "flat"; break;
      default: this.fall = this.back > 0 ? "back" : "front";
    }
  }
  /** Orientation finale couchée : l'axe du corps devient horizontal (on garde le côté vers lequel il penche). */
  startSettle() {
    const root = this.m.root; root.updateMatrixWorld(true);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(root.quaternion), h = new THREE.Vector3(up.x, 0, up.z);
    if (h.lengthSq() < 0.01) h.copy(this.dir); h.normalize();
    this.q0 = root.quaternion.clone(); this.q1 = new THREE.Quaternion().setFromUnitVectors(up, h).multiply(root.quaternion); this.st = 0;
  }
  detachNew(mask) {
    const m = this.m, g = this.gore;
    if (mask & LB.al) g.limb(m, "armL", this.dir, 3); if (mask & LB.ar) g.limb(m, "armR", this.dir, 3);
    if (mask & LB.ll) g.limb(m, "legL", this.dir, 3); if (mask & LB.lr) g.limb(m, "legR", this.dir, 3);
  }
  /** Renvoie false quand le corps a disparu (à supprimer). */
  update(dt) {
    this.t += dt; const m = this.m, root = m.root, B = m.bones;
    if (this.gone) return this.t < 0.1;
    m.skeleton.dirty = true;
    if (this.crush) { const k = Math.min(1, this.t / 0.12); root.scale.set(1 + 0.4 * k, 1 - 0.85 * k, 1 + 0.4 * k); if (this.t > 5) { root.position.y -= dt * 0.25; return this.t < 7; } return true; }
    if (this.air) { // en vol : vrille / salto autour du bassin, puis il retombe à plat
      this.vel.y -= 18 * dt; root.position.addScaledVector(this.vel, dt);
      const core = m.kit.human ? "hips" : "body", before = m.bonePos(core, TMP.c1 ||= new THREE.Vector3());
      if (this.spin.lengthSq() > 1e-4) root.rotateOnWorldAxis((TMP.ax ||= new THREE.Vector3()).copy(this.spin).normalize(), this.spin.length() * dt);
      const after = m.bonePos(core, TMP.c2 ||= new THREE.Vector3()); root.position.x += before.x - after.x; root.position.y += before.y - after.y; root.position.z += before.z - after.z;
      this.limbsLoose(dt, 1);
      if (after.y < 0.4 && this.vel.y < 0 && this.t > 0.15) { this.air = false; this.landed = this.t; this.view.thud?.(after, this.how); this.fall = "settle"; this.gore.ichor(after.clone().setY(0.3), this.dir, 6, 2); this.startSettle(); }
      return true;
    }
    if (this.fall === "settle") { // se pose à plat sur le sol (dos ou ventre), le bassin à ras du sol
      this.st += dt / 0.28; const k = smooth(Math.min(1, this.st));
      root.quaternion.slerpQuaternions(this.q0, this.q1, k);
      const hp = m.bonePos(m.kit.human ? "hips" : "body", TMP.c1 ||= new THREE.Vector3()); root.position.y += (0.16 - hp.y) * Math.min(1, dt * 14);
      this.limbsLoose(dt, 0.5);
      if (this.st >= 1) { this.fall = "flat"; this.lie = 1; }
      if (this.t > 6) { root.position.y -= dt * 0.35; return this.t < 8.6; }
      return true;
    }
    if (this.delay > 0) { // agonie : brûle, tressaute, titube
      this.delay -= dt;
      if (this.how === "burn") { this.burnT += dt; m.mat.color.lerp(TMP.char ||= new THREE.Color(0x1a1410), dt * 0.9); m.mat.emissive.setRGB(0.5 * Math.random(), 0.15, 0); this.view.fireOn?.(root.position, 1); this.limbsFlail(dt); }
      else if (this.how === "zap") { root.rotation.z = (Math.random() - 0.5) * 0.25; this.limbsFlail(dt, 2); if (Math.random() < 0.3) this.view.sparks?.(root.position); }
      else if (this.how === "shred") { this.shred += dt; root.rotation.y += (Math.random() - 0.5) * 0.3; if (Math.random() < 0.35) this.gore.ichor(m.bonePos("chest"), this.dir, 6, 3); this.limbsFlail(dt, 1.5); }
      else if (this.how === "bossfall") { root.rotation.z = Math.sin(this.t * 6) * 0.08; B.hips.position.y = lerp(B.hips.position.y, m.kit.P.hip * m.kit.P.s * 0.55, dt * 2); B.thighL.rotation.x = lerp(B.thighL.rotation.x, -1.3, dt * 2); B.shinL.rotation.x = lerp(B.shinL.rotation.x, 2.0, dt * 2); B.thighR.rotation.x = lerp(B.thighR.rotation.x, -1.2, dt * 2); B.shinR.rotation.x = lerp(B.shinR.rotation.x, 1.9, dt * 2); }
      else this.limbsLoose(dt, 0.5);
      if (this.delay <= 0 && this.how === "burn") this.crumble = 0;
      return true;
    }
    if (this.crumble != null) { // réduit en cendres
      this.crumble += dt; const k = Math.min(1, this.crumble / 0.9); root.scale.setScalar(Math.max(0.01, 1 - k)); root.position.y = -0.2 * k;
      if (Math.random() < 0.5) this.view.ash?.(root.position);
      return k < 1;
    }
    // chute puis immobile
    this.lie = Math.min(1, this.lie + dt * (this.fall === "legs" ? 1.6 : this.fall === "knees" ? 1.4 : 2.2));
    const k = smooth(this.lie), human = m.kit.human;
    if (human) {
      if (this.fall === "knees") { // tombe à genoux puis s'écroule vers l'avant
        const k1 = smooth(Math.min(1, this.lie * 1.8)), k2 = smooth(clamp((this.lie - 0.45) / 0.55, 0, 1));
        B.hips.position.y = lerp(m.kit.P.hip * m.kit.P.s, 0.42 * m.kit.P.s, k1) * (1 - k2) + 0.2 * k2;
        B.thighL.rotation.x = -1.4 * k1 * (1 - k2); B.thighR.rotation.x = -1.3 * k1 * (1 - k2); B.shinL.rotation.x = 2.2 * k1 * (1 - k2); B.shinR.rotation.x = 2.1 * k1 * (1 - k2);
        B.hips.rotation.x = 1.45 * k2; this.limbsLoose(dt, 0.4);
      } else if (this.fall === "legs") { // il ne reste que les jambes : elles flanchent
        B.hips.position.y = lerp(m.kit.P.hip * m.kit.P.s, 0.15, k); B.thighL.rotation.x = -1.2 * k; B.thighR.rotation.x = -0.9 * k; B.shinL.rotation.x = 1.6 * k; B.shinR.rotation.x = 1.3 * k; B.hips.rotation.x = -0.6 * k;
      } else if (this.fall === "flat") { this.limbsLoose(dt, 0.3); }
      else { // en arrière, en avant ou sur le côté (pivot aux pieds)
        const ax = this.fall === "side" ? 0 : this.fall === "back" ? -1 : 1, az = this.fall === "side" ? this.side : 0, a = k * Math.PI / 2 * 0.96;
        B.hips.rotation.set(ax * a, 0, az * a * -1); B.hips.position.y = lerp(m.kit.P.hip * m.kit.P.s, 0.18 * m.kit.P.s, k);
        B.thighL.rotation.x = lerp(B.thighL.rotation.x, ax < 0 ? -0.5 * k : 0.1, dt * 6); B.shinL.rotation.x = lerp(B.shinL.rotation.x, 0.4 * k, dt * 6);
        this.limbsLoose(dt, 0.4);
      }
    } else { // cochon : couché sur le flanc, pattes qui gigotent
      B.body.rotation.z = lerp(0, Math.PI / 2 * 0.95, k) * (this.side || 1); B.body.position.y = lerp(0.58, 0.32, k);
      for (const n of ["legFL", "legFR", "legBL", "legBR"]) B[n].rotation.x = Math.sin(this.t * 14 + n.length) * 0.4 * Math.max(0, 1 - this.t / 2.5);
    }
    if (this.lie >= 1 && !this.thudded) { this.thudded = true; if (this.boss) this.view.bossThud?.(root.position); else this.view.thud?.(root.position, this.how); }
    // reste un moment au sol, puis s'enfonce et disparaît
    const stay = this.boss ? 9 : 5;
    if (this.t > stay) { root.position.y -= dt * (this.boss ? 0.5 : 0.35); if (this.t > stay + (this.boss ? 4 : 2.6)) return false; }
    return true;
  }
  limbsLoose(dt, k) { const B = this.m.bones; for (const [n, v] of [["armL", [-0.3, 0, 0.9]], ["armR", [-0.3, 0, -0.9]], ["foreL", [-0.3, 0, 0]], ["foreR", [-0.2, 0, 0]], ["head", [0.4, 0, 0.5]], ["jaw", [0.5, 0, 0]]]) { const b = B[n]; if (!b) continue; b.rotation.x = lerp(b.rotation.x, v[0], dt * 6 * k); b.rotation.z = lerp(b.rotation.z, v[2], dt * 6 * k); } }
  limbsFlail(dt, sp = 1) { const B = this.m.bones, t = this.t * 14 * sp; if (B.armL) { B.armL.rotation.x = -2.2 + Math.sin(t) * 0.8; B.armR.rotation.x = -2.0 + Math.sin(t + 2) * 0.8; B.head.rotation.x = Math.sin(t * 0.7) * 0.5; B.jaw.rotation.x = 0.6; } }
}

export { hash };
