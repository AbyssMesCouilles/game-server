// Zombies (affichage) : modèles propres aux zombies (pas le personnage des joueurs), un seul maillage « skinné » par zombie
// (1 appel de dessin + les yeux), animations procédurales (démarche traînante, course, reptation, coups, festin…),
// membres arrachés (l'os est réduit à zéro, le membre part en morceau physique, un moignon apparaît) et morts spectaculaires
// selon la façon dont le zombie a été tué (tête qui explose, salto arrière au fusil à pompe, corps soufflé par une roquette…).
// Pas de sang réaliste : de l'ichor sombre verdâtre et de la poussière.
import { graine as rng } from "../../shared/hasard.js";
import * as THREE from "three";

export const ST = { RISE: 0, WALK: 1, RUN: 2, ATTACK: 3, EAT: 4, BREAK: 5, DRAW: 6, WINDUP: 7, CHARGE: 8, STUN: 9, KNOCK: 10, ROAR: 11, STOMP: 12, IDLE: 13, DEAD: 14, THROW:15, BURROW:16, FLY:17, PERCH:18, POUNCE:19, LAND:20 };
export const LB = { ll: 1, lr: 2, al: 4, ar: 8 };
export const ZONES = ["hd", "tr", "al", "ar", "ll", "lr"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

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
        const k = glow ? 1 : (p.tones?.[i]??1) - r() * p.jit; col.push(p.color.r * k, p.color.g * k, p.color.b * k);
        if (skinned) { const mix=p.blend?p.weights[i]:0;si.push(bi,mix?this.idx[p.blend]:0,0,0);sw.push(1-mix,mix,0,0); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    if (skinned) {
      // 29 os dans un acteur de la ville. L'index reste entier, sans
      // quantification des poids ou des positions.
      const Index = this.idx.gaze != null && this.rig.length <= 256 ? THREE.Uint8BufferAttribute : THREE.Uint16BufferAttribute;
      geo.setAttribute("skinIndex",new Index(si,4));
      geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    }
    geo.setIndex(indices); geo.computeBoundingSphere(); return geo;
  }
  subtree(root) { const set = new Set([root]); let grew = true; while (grew) { grew = false; for (const [n, p] of this.rig) if (p && set.has(p) && !set.has(n)) { set.add(n); grew = true; } } return set; }
}

// ---------- squelettes ----------
/** Humanoïde : P = proportions. Les moignons (st*) sont des os cachés qui apparaissent quand un membre est arraché. */
import CITY from "../../shared/apocalypse.js";
import {anatomy} from "./infected.js";
import {dressCity} from "./cityCast.js";
import {lockToPole, playDrum, raiseHorn} from "./poleGrip.js";
function humanRig(P,urban) {
  const s = P.s;
  return [
    ["root", null, 0, 0, 0], ["hips", "root", 0, P.hip * s, 0], ["spine", "hips", 0, 0.13 * s, 0], ["chest", "spine", 0, 0.25 * s, 0],
    ["neck", "chest", 0, P.neckY * s, P.neckZ * s], ["head", "neck", 0, 0.07 * s, 0], ["jaw", "head", 0, 0.04 * s, 0.06 * s],
    ["armL", "chest", P.sh * s, 0.2 * s, 0], ["foreL", "armL", 0, -P.up * s, 0], ["handL", "foreL", 0, -P.fore * s, 0],
    ["armR", "chest", -P.sh * s, 0.2 * s, 0], ["foreR", "armR", 0, -P.up * s, 0], ["handR", "foreR", 0, -P.fore * s, 0],
    ["thighL", "hips", P.hx * s, -0.05 * s, 0], ["shinL", "thighL", 0, -P.th * s, 0], ["footL", "shinL", 0, -P.sn * s, 0],
    ["thighR", "hips", -P.hx * s, -0.05 * s, 0], ["shinR", "thighR", 0, -P.th * s, 0], ["footR", "shinR", 0, -P.sn * s, 0],
    ...(urban?[["gaze","head",0,.132*s,.126*s], ...["L","R"].flatMap((a,i)=>{
      const x=i?-s:s;
      return [["brow"+a,"head",.054*x,.161*s,.122*s],
        ["knuckles"+a,"hand"+a,0,-.066*s,.004*s]];
    })]:[]),
    ["stAL", "chest", P.sh * s, 0.2 * s, 0], ["stAR", "chest", -P.sh * s, 0.2 * s, 0], ["stLL", "hips", P.hx * s, -0.05 * s, 0], ["stLR", "hips", -P.hx * s, -0.05 * s, 0], ["stNeck", "chest", 0, P.neckY * s, P.neckZ * s],
  ];
}
const PIG_RIG = [
  ["root", null, 0, 0, 0], ["body", "root", 0, 0.58, 0], ["head", "body", 0, 0.06, 0.5], ["jaw", "head", 0, -0.08, 0.1],
  ["legFL", "body", 0.17, -0.1, 0.32], ["lowFL", "legFL", 0, -0.22, 0], ["legFR", "body", -0.17, -0.1, 0.32], ["lowFR", "legFR", 0, -0.22, 0],
  ["legBL", "body", 0.17, -0.1, -0.34], ["lowBL", "legBL", 0, -0.22, 0], ["legBR", "body", -0.17, -0.1, -0.34], ["lowBR", "legBR", 0, -0.22, 0],
  ["tail", "body", 0, 0.08, -0.5], ["earL", "head", 0.12, 0.14, 0.02], ["earR", "head", -0.12, 0.14, 0.02],
];
/** Chien zombie : long, haut sur pattes (mêmes noms d'os que le cochon, sa chute lui va). */
const DOG_RIG = [
  ["root", null, 0, 0, 0], ["body", "root", 0, 0.55, 0], ["head", "body", 0, 0.12, 0.42], ["jaw", "head", 0, -0.05, 0.1],
  ["legFL", "body", 0.11, -0.06, 0.28], ["lowFL", "legFL", 0, -0.24, 0], ["legFR", "body", -0.11, -0.06, 0.28], ["lowFR", "legFR", 0, -0.24, 0],
  ["legBL", "body", 0.11, -0.04, -0.3], ["lowBL", "legBL", 0, -0.25, 0], ["legBR", "body", -0.11, -0.04, -0.3], ["lowBR", "legBR", 0, -0.25, 0],
  ["tail", "body", 0, 0.08, -0.42], ["earL", "head", 0.07, 0.1, -0.02], ["earR", "head", -0.07, 0.1, -0.02],
];

// ---------- couleurs ----------
const SKIN = { walker: ["#7d8f6a", "#8a9a80", "#6f7f66", "#93937e"], starved: ["#a6a68e", "#9c9a84"], sprinter: ["#7a8a76", "#86907c"], bullie: ["#6f8060", "#7c8466"], archer: ["#8a8270", "#7c7462"], boss: ["#5f6e58"],
  giant: ["#6a7a58"], burner: ["#3a2a22", "#46301f"], spitter: ["#7f9a5a", "#88a062"], bloater: ["#9aa070", "#a4a87a"], armored: ["#7a8a70", "#86907a"], screamer: ["#b8b8a8"], burrower: ["#6a5a40", "#5e5038"], mother: ["#a08a90"], brood: ["#b0aa98", "#a8a290"] };
const SHIRT = ["#5a6a8a", "#8a3a2a", "#cfc6b4", "#3a5a3a", "#6a5a3a", "#2a2a30", "#7a6a8a", "#a8742a"], PANTS = ["#2a3248", "#3a3a3a", "#4a3a2a", "#2a3a2a", "#5a5a6a"];
const ICHOR = "#1e2410", FLESH = "#5a2e28", BONE = "#d8d0b8", DARK = "#16140f";
const EYES = { walker: "#d8ec5a", starved: "#ff7a2a", sprinter: "#ff2a2a", bullie: "#ffb82a", archer: "#7af0ff", boss: "#ff3a1a", pig: "#ff4a3a",
  dog: "#ff3a2a", giant: "#ffd23a", burner: "#ffe8a0", spitter: "#b8ff3a", bloater: "#d8ff4a", armored: "#9fe8ff", screamer: "#e8f4ff", burrower: "#ff8a3a", mother: "#d07aff", brood: "#fff04a" };
const PROPS = {
  walker: { s: 1, hip: 0.95, neckY: 0.29, neckZ: 0.03, sh: 0.2, up: 0.29, fore: 0.27, hx: 0.1, th: 0.43, sn: 0.42 },
  starved: { s: 0.98, hip: 0.96, neckY: 0.28, neckZ: 0.05, sh: 0.18, up: 0.31, fore: 0.3, hx: 0.09, th: 0.44, sn: 0.43 },
  sprinter: { s: 0.98, hip: 0.98, neckY: 0.28, neckZ: 0.04, sh: 0.19, up: 0.3, fore: 0.28, hx: 0.095, th: 0.45, sn: 0.44 },
  archer: { s: 1, hip: 0.96, neckY: 0.29, neckZ: 0.03, sh: 0.19, up: 0.3, fore: 0.28, hx: 0.095, th: 0.44, sn: 0.43 },
  bullie: { s: 1.2, hip: 0.86, neckY: 0.27, neckZ: 0.07, sh: 0.3, up: 0.31, fore: 0.3, hx: 0.15, th: 0.37, sn: 0.39 },
  boss: { s: 2.0, hip: 0.86, neckY: 0.24, neckZ: 0.1, sh: 0.33, up: 0.3, fore: 0.32, hx: 0.15, th: 0.38, sn: 0.4 },
  // zombies des niveaux Extra
  giant: { s: 1.72, hip: 0.86, neckY: 0.22, neckZ: 0.12, sh: 0.34, up: 0.31, fore: 0.33, hx: 0.16, th: 0.38, sn: 0.4 },
  burner: { s: 1, hip: 0.95, neckY: 0.29, neckZ: 0.03, sh: 0.2, up: 0.29, fore: 0.27, hx: 0.1, th: 0.43, sn: 0.42 },
  spitter: { s: 1, hip: 0.95, neckY: 0.3, neckZ: 0.06, sh: 0.21, up: 0.29, fore: 0.27, hx: 0.11, th: 0.42, sn: 0.41 },
  bloater: { s: 0.98, hip: 0.92, neckY: 0.27, neckZ: 0.05, sh: 0.23, up: 0.28, fore: 0.26, hx: 0.12, th: 0.41, sn: 0.41 },
  armored: { s: 1.06, hip: 0.95, neckY: 0.29, neckZ: 0.03, sh: 0.22, up: 0.3, fore: 0.28, hx: 0.11, th: 0.44, sn: 0.43 },
  screamer: { s: 1.04, hip: 1.0, neckY: 0.34, neckZ: 0.06, sh: 0.18, up: 0.33, fore: 0.32, hx: 0.09, th: 0.47, sn: 0.46 },
  burrower: { s: 0.95, hip: 0.9, neckY: 0.26, neckZ: 0.1, sh: 0.21, up: 0.31, fore: 0.31, hx: 0.11, th: 0.41, sn: 0.4 },
  mother: { s: 1.3, hip: 0.88, neckY: 0.27, neckZ: 0.06, sh: 0.25, up: 0.3, fore: 0.29, hx: 0.14, th: 0.4, sn: 0.4 },
  brood: { s: 0.52, hip: 0.92, neckY: 0.27, neckZ: 0.05, sh: 0.2, up: 0.27, fore: 0.25, hx: 0.1, th: 0.41, sn: 0.4 },
};
const EXTRA_HUMAN = new Set(["giant", "burner", "spitter", "bloater", "armored", "screamer", "burrower", "mother", "brood"]);

/** Habille un humanoïde (vêtements déchirés, côtes, ventre, capuche, armure de ferraille…). */
function dressHuman(b, type, v) {
  if (EXTRA_HUMAN.has(type)) return dressExtra(b, type, v);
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

/** Zombies des niveaux Extra (humanoïdes) : même squelette que les autres (membres arrachables, moignons), silhouettes à part. */
function dressExtra(b, type, v) {
  const P = PROPS[type], s = P.s, r = b.rnd, pick = a => a[Math.floor(r() * a.length)];
  const L = (bone, kind, args, col, off = [0, 0, 0], rot, scl, o) => b.add(kind, args, bone, col, off.map(x => x * s), rot, scl, o);
  const G = (bone, kind, args, col, off, rot, scl) => L(bone, kind, args, col, off, rot, scl, { glow: true });
  const skin = SKIN[type][v % SKIN[type].length], ey = EYES[type], pants = pick(PANTS), shirt = pick(SHIRT), shoe = "#1a1816";
  const fat = { giant: 1.5, mother: 1.3, armored: 1.12, bloater: 0.95 }[type] || 1, thin = { screamer: 0.72, burrower: 0.9, brood: 0.95, spitter: 0.95 }[type] || 1, w = fat * thin;
  const cloth = { burner: "#2a1e16", screamer: "#94a4ae", mother: "#4e2c3c", armored: "#283040", burrower: "#4a3e2c" }[type] || (type === "giant" || type === "brood" ? skin : shirt);
  const legCloth = type === "mother" ? "#4e2c3c" : type === "brood" ? skin : type === "armored" ? "#20262e" : type === "burner" ? "#241a12" : pants;
  // ---- bassin, ventre, torse ----
  L("hips", "box", [0.32 * s * w, 0.2 * s, 0.2 * s * w], legCloth, [0, 0.03, 0]);
  if (type === "giant" || type === "mother") L("spine", "sph", [0.25 * s * fat, 10, 8], skin, [0, 0.1, 0.06], null, [1.05, 0.95, 1.08]);
  else if (type === "bloater") L("spine", "sph", [0.34 * s, 14, 11], "#a3aa74", [0, 0.1, 0.12], null, [1.05, 1, 1.15]); // ventre énorme
  else if (type === "spitter") L("spine", "sph", [0.19 * s, 10, 8], "#88a05a", [0, 0.1, 0.07], null, [1, 0.95, 1.12]);
  else L("spine", "box", [0.28 * s * w, 0.26 * s, 0.17 * s * w], cloth, [0, 0.12, 0]);
  L("chest", "box", [0.38 * s * w * (type === "giant" ? 1.2 : 1), 0.3 * s, 0.22 * s * w * (fat > 1.2 ? 1.2 : 1)], type === "bloater" || type === "brood" ? skin : cloth, [0, 0.13, 0]);
  if (type === "screamer") for (let i = 0; i < 4; i++) L("chest", "box", [0.27 * s * thin, 0.016 * s, 0.028 * s], BONE, [0, 0.03 + i * 0.055, 0.085], null, null, { jit: 0.05 }); // côtes sous la blouse
  L("spine", "box", [0.07 * s, 0.05 * s, 0.02 * s], FLESH, [r() < 0.5 ? 0.06 : -0.06, 0.16, 0.09 * w], null, null, { jit: 0.3 }); // plaie
  // ---- cou, tête, mâchoire, yeux ----
  const hr = (type === "brood" ? 0.15 : type === "giant" ? 0.1 : type === "mother" ? 0.105 : 0.115) * s, fatNeck = fat > 1.2 ? 1.3 : 1;
  L("neck", "cyl", [0.05 * s * fatNeck * thin, 0.06 * s * fatNeck, (type === "screamer" ? 0.16 : 0.1) * s], skin, [0, type === "screamer" ? 0.03 : 0, 0]);
  L("head", "sph", [hr, 14, 11], skin, [0, 0.1, 0.02], null, type === "screamer" ? [0.85, 1.2, 0.95] : [0.92, 1.05, 1]);
  L("head", "box", [hr * 1.6, hr * 0.35, hr * 0.5], DARK, [0, 0.12, 0.1], null, null, { jit: 0.05 }); // arcades sombres
  L("jaw", "box", [hr * 1.3, hr * (type === "screamer" ? 0.85 : 0.42), hr * 1.05], skin, [0, type === "screamer" ? -0.03 : -0.01, 0]);
  L("jaw", "box", [hr * 1.1, hr * 0.1, hr * 0.15], BONE, [0, 0.025, 0.06], null, null, { jit: 0.05 }); // dents
  const ez = 0.1 * s + hr * 0.25, es = (type === "brood" ? 1.6 : type === "giant" ? 0.9 : 1) * 0.022 * s;
  for (const sx of [1, -1]) b.add("sph", [es, 6, 4], "head", ey, [sx * 0.042 * s * (type === "brood" ? 1.25 : 1), 0.12 * s, ez - 0.01], null, null, { glow: true });
  // ---- bras ----
  const ar = 0.048 * w * (type === "giant" ? 1.25 : 1);
  for (const [sd, arm, fore, hand] of [[1, "armL", "foreL", "handL"], [-1, "armR", "foreR", "handR"]]) {
    const sleeve = type === "armored" ? "#283040" : type === "screamer" ? "#94a4ae" : skin, big = type === "giant" && sd < 0 ? 1.35 : 1; // le Géant a un bras énorme
    L(arm, "sph", [ar * s * 1.3 * big, 9, 7], sleeve, [0, -0.01, 0]);
    L(arm, "cap", [ar * s * big, P.up * s * 0.78], sleeve, [0, -P.up / 2, 0]);
    L(fore, "cap", [ar * s * 0.84 * big, P.fore * s * 0.8], skin, [0, -P.fore / 2, 0]);
    if (fat > 1.2) L(fore, "sph", [ar * s * 1.2 * big, 8, 6], skin, [0, -P.fore * 0.35, 0], null, [1, 1.5, 1]);
    const hs = (type === "giant" ? 1.5 * big : type === "mother" ? 1.2 : 1) * s, claw = type === "burrower" ? 2.4 : 1;
    L(hand, "box", [0.075 * hs, 0.1 * hs, 0.05 * hs], skin, [0, -0.05, 0.01]);
    for (let f = 0; f < 3; f++) L(hand, "cone", [0.012 * hs * (claw > 1 ? 1.4 : 1), 0.06 * hs * claw, 4], claw > 1 ? "#2a2218" : BONE, [(-0.02 + f * 0.02) * hs / s, -0.115 - (claw - 1) * 0.04, 0.02], [0.4, 0, 0], null, { jit: 0.05 }); // griffes
    L(sd > 0 ? "stAL" : "stAR", "cyl", [ar * s * 1.15, ar * s * 1.25, 0.06 * s], ICHOR, [0, -0.03, 0]);
    L(sd > 0 ? "stAL" : "stAR", "sph", [ar * s * 0.55, 6, 4], BONE, [0, -0.06, 0]);
  }
  // ---- jambes ----
  const lr = 0.065 * w * (fat > 1.2 ? 1.25 : 1);
  for (const [sd, th, sh, ft] of [[1, "thighL", "shinL", "footL"], [-1, "thighR", "shinR", "footR"]]) {
    L(th, "cap", [lr * s * 1.02, P.th * s * 0.78], legCloth, [0, -P.th / 2, 0]);
    L(sh, "cap", [lr * s * 0.8, P.sn * s * 0.82], type === "armored" ? "#20262e" : type === "screamer" || type === "brood" ? skin : r() < 0.5 ? skin : legCloth, [0, -P.sn / 2, 0]);
    L(ft, "box", [0.1 * s * (fat > 1.2 ? 1.2 : 1), 0.07 * s, 0.24 * s], type === "brood" || type === "screamer" ? skin : shoe, [0, -0.03, 0.05]);
    L(sd > 0 ? "stLL" : "stLR", "cyl", [lr * s * 1.2, lr * s * 1.3, 0.06 * s], ICHOR, [0, -0.05, 0]);
    L(sd > 0 ? "stLL" : "stLR", "sph", [lr * s * 0.5, 6, 4], BONE, [0, -0.09, 0]);
  }
  L("stNeck", "cyl", [0.065 * s * fatNeck, 0.07 * s * fatNeck, 0.05 * s], ICHOR, [0, 0.03, 0]);
  // ---- signes distinctifs ----
  switch (type) {
    case "giant": {
      for (let i = 0; i < 5; i++) L("chest", "cone", [0.035 * s, 0.14 * s, 5], BONE, [(r() - 0.5) * 0.2, 0.18 + r() * 0.1, -0.14], [-0.9, 0, (r() - 0.5) * 0.6], null, { jit: 0.1 }); // os qui percent le dos
      for (let i = 0; i < 4; i++) L("chest", "box", [0.11 * s, 0.012 * s, 0.02 * s], FLESH, [-0.12 + i * 0.08, 0.06 + i * 0.03, 0.13], [0, 0, 0.5], null, { jit: 0.2 }); // coutures
      L("hips", "tor", [0.2 * s, 0.025 * s], "#5a5a58", [0, 0.1, 0], [Math.PI / 2, 0, 0], [1.25, 1, 0.85]); // chaîne à la taille
      L("armR", "box", [0.16 * s, 0.1 * s, 0.18 * s], "#6a4a32", [-0.02, 0.02, 0], [0, 0, 0.3], null, { jit: 0.3 }); // plaque de tôle à l'épaule
      L("hips", "box", [0.44 * s, 0.16 * s, 0.3 * s], "#3a3226", [0, -0.06, 0], null, null, { jit: 0.3 }); // pagne en toile de jute
      break;
    }
    case "burner": { // peau calcinée, fissures de braise
      for (const [bone, n, y0, y1] of [["chest", 5, 0.03, 0.25], ["spine", 3, 0.04, 0.2], ["armL", 2, -0.22, -0.05], ["armR", 2, -0.22, -0.05], ["foreL", 2, -0.22, -0.05], ["foreR", 2, -0.22, -0.05], ["thighL", 2, -0.35, -0.08], ["thighR", 2, -0.35, -0.08]])
        for (let i = 0; i < n; i++) G(bone, "box", [(0.025 + r() * 0.05) * s, 0.012 * s, 0.014 * s], r() < 0.5 ? "#ff7a1a" : "#ffb63a", [(r() - 0.5) * 0.1, y0 + r() * (y1 - y0), bone === "chest" || bone === "spine" ? 0.105 : 0.045], [0, 0, (r() - 0.5) * 2.4]);
      G("head", "box", [0.05 * s, 0.01 * s, 0.01 * s], "#ffb63a", [0.03, 0.17, 0.1], [0, 0, 0.6]);
      G("jaw", "box", [0.07 * s, 0.014 * s, 0.03 * s], "#ff8a2a", [0, 0, 0.07]); // braises dans la gueule
      break;
    }
    case "spitter": { // goitre d'acide, pustules, bave
      L("neck", "sph", [0.085 * s, 10, 8], "#9ab060", [0, 0, 0.05], null, [1.1, 0.85, 1.05]);
      for (let i = 0; i < 6; i++) G(i < 3 ? "neck" : "spine", "sph", [(0.016 + r() * 0.014) * s, 6, 4], "#b8ff3a", [(r() - 0.5) * 0.12, i < 3 ? r() * 0.05 : 0.04 + r() * 0.15, i < 3 ? 0.11 : 0.18]);
      for (let i = 0; i < 3; i++) G("jaw", "cone", [0.008 * s, 0.07 * s, 4], "#a8f03a", [-0.02 + i * 0.02, -0.04, 0.08], [Math.PI, 0, 0]); // bave
      break;
    }
    case "bloater": { // pustules lumineuses sur le ventre, veines, chemise qui ne ferme plus
      for (let i = 0; i < 12; i++) { const a = r() * Math.PI * 1.6 - 0.8, h = (r() - 0.5) * 0.5; G("spine", "sph", [(0.022 + r() * 0.03) * s, 6, 5], r() < 0.6 ? "#d8ff4a" : "#9aff6a", [Math.sin(a) * 0.33, 0.1 + h * 0.5, 0.12 + Math.cos(a) * 0.36]); }
      for (let i = 0; i < 6; i++) L("spine", "box", [0.16 * s, 0.01 * s, 0.01 * s], "#4a3a52", [(r() - 0.5) * 0.3, 0.05 + r() * 0.3, 0.47], [0, 0, (r() - 0.5) * 2], null, { jit: 0.2 });
      L("chest", "box", [0.3 * s, 0.12 * s, 0.05 * s], shirt, [0, 0.2, 0.11], [-0.2, 0, 0]);
      break;
    }
    case "armored": { // casque anti-émeute, gilet, épaulières, genouillères, bouclier au bras
      L("head", "sph", [hr * 1.28, 12, 9], "#1e2632", [0, 0.13, 0], null, [1, 0.92, 1.08]);
      L("head", "box", [hr * 1.7, hr * 0.62, 0.02 * s], "#2a3a48", [0, 0.11, 0.12]); // visière
      G("head", "box", [hr * 1.5, hr * 0.05, 0.01 * s], "#8ad8ff", [0, 0.13, 0.135]); // reflet
      L("chest", "box", [0.42 * s, 0.32 * s, 0.27 * s], "#1e2632", [0, 0.13, 0], null, null, { jit: 0.08 }); // gilet
      L("chest", "box", [0.43 * s, 0.035 * s, 0.275 * s], "#c8b040", [0, 0.05, 0]); // bande réfléchissante
      for (const arm of ["armL", "armR"]) L(arm, "sph", [0.085 * s, 9, 7], "#1e2632", [0, 0, 0], null, [1.1, 0.8, 1.1]);
      for (const sh of ["shinL", "shinR"]) L(sh, "box", [0.1 * s, 0.12 * s, 0.06 * s], "#1e2632", [0, -0.05, 0.05]);
      L("foreL", "box", [0.04 * s, 0.6 * s, 0.4 * s], "#3a4c5e", [0.07, -0.18, 0.04], null, null, { jit: 0.05 }); // bouclier
      L("foreL", "box", [0.045 * s, 0.08 * s, 0.36 * s], "#c8b040", [0.07, 0.02, 0.04]);
      break;
    }
    case "screamer": { // cheveux filasses, gueule immense
      for (let i = 0; i < 9; i++) L("head", "cone", [0.018 * s, (0.2 + r() * 0.12) * s, 4], "#34342e", [(r() - 0.5) * 0.17, 0.0 - r() * 0.04, -0.1 - r() * 0.02], [Math.PI - 0.18 - r() * 0.22, 0, (r() - 0.5) * 0.35]);
      L("jaw", "box", [hr * 0.9, hr * 0.5, 0.012 * s], "#1a0808", [0, -0.02, 0.07]);
      break;
    }
    case "burrower": { // un mineur : casque à lampe, mottes de terre sur le dos, griffes de terrassier
      L("head", "sph", [hr * 1.18, 10, 7], "#b08a28", [0, 0.15, -0.01], null, [1, 0.6, 1.05]);
      G("head", "cyl", [0.028 * s, 0.03 * s, 0.03 * s], "#fff2b0", [0, 0.19, 0.12], [Math.PI / 2, 0, 0]); // lampe
      for (let i = 0; i < 6; i++) L(i < 4 ? "chest" : "spine", "box", [(0.06 + r() * 0.06) * s, (0.04 + r() * 0.05) * s, (0.05 + r() * 0.04) * s], r() < 0.5 ? "#5a4830" : "#3e3222", [(r() - 0.5) * 0.25, 0.05 + r() * 0.2, -0.12], [r(), r(), r()], null, { jit: 0.3 });
      break;
    }
    case "mother": { // robe en lambeaux, poches qui palpitent, longs cheveux
      L("hips", "cyl", [0.2 * s, 0.32 * s, 0.42 * s], "#4e2c3c", [0, -0.16, 0], null, null, { jit: 0.25 });
      for (let i = 0; i < 5; i++) G("spine", "sph", [(0.04 + r() * 0.035) * s, 8, 6], r() < 0.5 ? "#e07ad8" : "#b85ae8", [(r() - 0.5) * 0.36, 0.02 + r() * 0.22, 0.26 + r() * 0.04]);
      L("head", "sph", [hr * 1.06, 10, 7], "#1e1418", [0, 0.13, -0.015], null, [1, 0.7, 1.05]); // calotte
      for (let i = 0; i < 10; i++) L("head", "cone", [0.024 * s, (0.28 + r() * 0.14) * s, 4], "#1e1418", [(r() - 0.5) * 0.2, -0.02 - r() * 0.05, -0.1 - r() * 0.03], [Math.PI - 0.15 - r() * 0.2, 0, (r() - 0.5) * 0.35]);
      break;
    }
    case "brood": // crocs
      for (let i = 0; i < 4; i++) L("jaw", "cone", [0.012 * s, 0.05 * s, 4], BONE, [-0.04 + i * 0.027, 0, 0.08], [Math.PI, 0, 0], null, { jit: 0.05 });
      break;
  }
}
/** Chien zombie : pelage pelé, côtes et vertèbres apparentes, une patte écorchée, collier, yeux rouges. */
function dressDog(b, v) {
  const r = b.rnd, fur = v % 2 ? "#4a4038" : "#5a4a3a", mange = "#7a6a58", dark = "#2a221c";
  b.add("sph", [0.2, 12, 9], "body", fur, [0, 0, 0], null, [0.85, 0.82, 1.9]);
  b.add("sph", [0.17, 10, 8], "body", fur, [0, 0.02, 0.22], null, [1, 1.05, 1.1]); // poitrail
  for (let i = 0; i < 3; i++) b.add("sph", [0.07 + r() * 0.03, 8, 6], "body", mange, [(r() - 0.5) * 0.3, 0.08 + r() * 0.06, (r() - 0.5) * 0.5], null, [1, 0.4, 1.2], { jit: 0.25 }); // pelade
  for (let i = 0; i < 4; i++) b.add("box", [0.01, 0.16, 0.035], "body", BONE, [0.165, -0.01, -0.05 + i * 0.07], [0, 0, 0.25], null, { jit: 0.05 }); // côtes
  b.add("box", [0.1, 0.06, 0.05], "body", FLESH, [-0.16, 0.05, -0.1], null, null, { jit: 0.3 }); // plaie
  for (let i = 0; i < 5; i++) b.add("cone", [0.02, 0.06, 4], "body", BONE, [0, 0.16, -0.25 + i * 0.12], [-0.4, 0, 0], null, { jit: 0.05 }); // vertèbres
  b.add("sph", [0.12, 10, 8], "head", fur, [0, 0, 0], null, [1, 0.95, 1.1]);
  b.add("box", [0.1, 0.08, 0.16], "head", fur, [0, -0.025, 0.12]); // museau
  b.add("sph", [0.03, 6, 4], "head", dark, [0, 0, 0.2]); // truffe
  b.add("box", [0.09, 0.03, 0.13], "jaw", fur, [0, -0.02, 0.06]);
  for (const sx of [1, -1]) {
    b.add("cone", [0.012, 0.045, 4], "jaw", BONE, [sx * 0.03, 0.01, 0.1], [0, 0, Math.PI], null, { jit: 0.05 });
    b.add("cone", [0.012, 0.04, 4], "head", BONE, [sx * 0.03, -0.06, 0.17], [Math.PI, 0, 0], null, { jit: 0.05 }); // crocs
    b.add("sph", [0.02, 6, 4], "head", EYES.dog, [sx * 0.055, 0.03, 0.09], null, null, { glow: true });
  }
  for (const [ear, sx] of [["earL", 1], ["earR", -1]]) b.add("cone", [0.045, sx > 0 ? 0.11 : 0.07, 4], ear, fur, [0, 0.04, 0], [-0.2, 0, sx * 0.25], [1, 1, 0.5]); // une oreille déchirée
  b.add("tor", [0.105, 0.018], "body", "#8a2a22", [0, 0.06, 0.34], [Math.PI / 2 - 0.5, 0, 0]); b.add("box", [0.03, 0.04, 0.008], "body", "#d8b040", [0, -0.05, 0.42]); // collier
  for (const [up, low] of [["legFL", "lowFL"], ["legFR", "lowFR"], ["legBL", "lowBL"], ["legBR", "lowBR"]]) {
    const back = up.includes("B");
    b.add("cyl", [back ? 0.055 : 0.045, 0.035, 0.26], up, fur, [0, -0.12, 0]);
    b.add("cyl", [0.03, 0.025, 0.25], low, up === "legFL" ? "#8a6a5a" : fur, [0, -0.12, 0]);
    if (up === "legFL") b.add("cyl", [0.012, 0.012, 0.2], low, BONE, [0.022, -0.12, 0.01]); // l'os à nu
    b.add("box", [0.05, 0.03, 0.07], low, dark, [0, -0.25, 0.015]);
  }
  b.add("cyl", [0.018, 0.008, 0.2], "tail", fur, [0, 0, -0.08], [-1.1, 0, 0]);
}

// ---------- kits partagés (géométries par type et variante) ----------
const kits = new Map();
let baseMat = null, eyeMat = null;
function materials() {
  baseMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.05 });
  eyeMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  return { baseMat, eyeMat };
}
const VARIANTS = { walker: 4, starved: 2, sprinter: 2, bullie: 2, archer: 2, boss: 1, pig: 1, rider: 1, dog: 2, giant: 1, burner: 2, spitter: 2, bloater: 2, armored: 2, screamer: 1, burrower: 2, mother: 1, brood: 2 };
function getKit(type, v = 0) {
  v = v % (VARIANTS[type] || 1); const key = type + v;
  if (kits.has(key)) return kits.get(key);
  const urban=CITY.byId[type], base=urban?.model||type;
  const human = type !== "pig" && type !== "rider" && type !== "dog", rig = human ? humanRig(PROPS[base],urban) : type === "dog" ? DOG_RIG : PIG_RIG, b = new Builder(rig, hash(key) + 3);
  if (human) {
    if(urban){anatomy(b,type,PROPS[base]);dressCity(b,type,PROPS[base].s)}
    else dressHuman(b,base,v);
  } else if (type === "dog") dressDog(b, v); else dressPig(b);
  if(type==="rider"){
    b.add("box",[.44,.14,.42],"body","#492837",[0,.29,-.08]);
    b.add("box",[.36,.43,.23],"body","#793037",[0,.58,-.08],[.18,0,0]);
    b.add("sph",[.18,10,8],"body","#83945a",[0,.93,.01]);
    b.add("box",[.17,.055,.03],"body","#2a1814",[0,.87,.175]);
    for(const side of [-1,1]){
      b.add("box",[.065,.04,.04],"body","#ffb03b",[side*.075,.96,.17],null,null,{glow:true});
      b.add("box",[.12,.11,.54],"body","#83945a",[side*.22,.64,.16],[.25,0,0]);
      b.add("box",[.13,.46,.19],"body","#28384a",[side*.32,.2,-.03],[0,0,side*.35]);
    }
  }
  const { baseMat: mat, eyeMat: em } = materials();
  const gibRoots = human ? { head: "head", armL: "armL", armR: "armR", legL: "thighL", legR: "thighR", upper: "spine", foreL: "foreL", foreR: "foreR" } : { head: "head", legFL: "legFL", legBR: "legBR", body: "body" };
  const gibs = {};
  for (const [k, bone] of Object.entries(gibRoots)) gibs[k] = { geo: b.geometry({ bones: b.subtree(bone), origin: bone, skinned: false }), bone };
  const kit = { type, rig, geo: b.geometry(), eyes: b.geometry({ glow: true }), gibs, mat, eyeMat: em, human, P: PROPS[base] || { s: 1, hip: 0.6 }, pose: human ? poseHuman : type === "dog" ? poseDog : posePig };
  for (const p of b.parts) p.g.dispose();
  kits.set(key, kit); return kit;
}
/** Préparation (pendant le chargement) : toutes les géométries sont construites d'avance → pas de saccade à la 1re vague. */
export function prewarmKits(extra, city = false) {
  for (const [type, count] of Object.entries(VARIANTS)) {
    if (!extra && (EXTRA_HUMAN.has(type) || type === "dog")) continue;
    for (let v = 0; v < count; v++) getKit(type, v);
  }
  if (city) return CITY.types.map(({id}) => getKit(id));
  return [...kits].filter(([key]) => !CITY.byId[key.replace(/\d+$/, "")]).map(([, kit]) => kit);
}
// Zombies de la Décharge qui sortent aussi en Apocalypse (shared/apocalypse.js, wave). Deux d'entre eux restent dessinés seuls :
// l'archer, dont l'arc tient à son squelette (voir ZombieModel), et le costaud.
// Costaud, géant et chef de la horde : deux faces de couleurs différentes y sont exactement au même endroit (bassin, poitrine). C'est
// l'arrondi du calcul qui choisit la couleur de chaque point ; les dessiner autrement referait ce tirage, et cela se verrait.
const APART = new Set(["archer", "bullie", "giant", "boss"]), CITY_GUESTS = new Set(["walker", "sprinter", "starved", "rider"]);
/** Les modèles de ces invités, déjà construits par prewarmKits. all : partie personnalisée, où tous les types peuvent sortir. */
export function guestKits(all) { return [...kits.values()].filter(k => !APART.has(k.type) && !CITY.byId[k.type] && (all || CITY_GUESTS.has(k.type))); }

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

// Le squelette propre aux infectés de la ville est détaché et rangé du
// parent vers les enfants. Ses poses de repos sont de simples translations.
// Produire la palette dans le même parcours que les matrices du squelette,
// sans les multiplications par les zéros de la matrice inverse de repos.
class CitySkeleton extends PoseSkeleton {
  update() {
    if (!this.dirty) return;
    const bones=this.bones, inverses=this.boneInverses, out=this.boneMatrices;
    for(let i=0, j=0;i<bones.length;i++,j+=16){
      const b=bones[i];
      b.matrix.compose(b.position,b.quaternion,b.scale);
      const v=b.matrixWorld.multiplyMatrices(b.parent.matrixWorld,b.matrix).elements;
      const bind=inverses[i].elements, x=bind[12],y=bind[13],z=bind[14];
      out[j]=v[0];out[j+1]=v[1];out[j+2]=v[2];out[j+3]=0;
      out[j+4]=v[4];out[j+5]=v[5];out[j+6]=v[6];out[j+7]=0;
      out[j+8]=v[8];out[j+9]=v[9];out[j+10]=v[10];out[j+11]=0;
      out[j+12]=v[0]*x+v[4]*y+v[8]*z+v[12];
      out[j+13]=v[1]*x+v[5]*y+v[9]*z+v[13];
      out[j+14]=v[2]*x+v[6]*y+v[10]*z+v[14];
      out[j+15]=1;
    }
    if(this.boneTexture)this.boneTexture.needsUpdate=true;
    this.dirty=false;
  }
}

// Les deux surfaces des zombies à squelette détaché restent à l'origine
// de leur racine. bind() a déjà calculé l'inverse, qui ne change jamais.
function followZombieRoot(force) {
  if (!this.visible && !force) return;
  this.matrixWorld.copy(this.parent.matrixWorld);
  this.matrixWorldNeedsUpdate = false;
  for (const child of this.children) child.updateMatrixWorld(true);
}

export class ZombieModel {
  constructor(type, variant = 0) {
    const kit = this.kit = getKit(type, variant);
    this.type = type; this.root = new ZombieRoot(); this.bones = {}; const list = [];
    // L'arc est directement attaché à la main de l'archer dans la scène.
    const rig = type === "archer" ? this.root : new THREE.Group();
    for (const [name, parent, x, y, z] of kit.rig) { const bn = new THREE.Bone(); bn.name = name; bn.position.set(x, y, z); (parent ? this.bones[parent] : rig).add(bn); this.bones[name] = bn; list.push(bn); }
    rig.updateMatrixWorld(true);
    this.skeleton = this.bones.gaze ? new CitySkeleton(list) : new PoseSkeleton(list);
    if (rig !== this.root) { this.skeleton.rig = rig; this.skeleton.dirty = true; }
    this.mat = kit.mat.clone(); this.mat.emissive = new THREE.Color(0); this.mat.userData.zombie = true;
    this.mat.defines.PROTO_TWO_BONES = 1; // Builder.geometry() ne renseigne que les poids X et Y
    this.mesh = new THREE.SkinnedMesh(kit.geo, this.mat); this.mesh.bind(this.skeleton); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = false;
    this.eyes = new THREE.SkinnedMesh(kit.eyes, kit.eyeMat); this.eyes.bind(this.skeleton); this.eyes.frustumCulled = false;
    if (this.skeleton.rig) {
      for (const part of [this.mesh,this.eyes]) {
        part.bindMode = THREE.DetachedBindMode;
        part.matrixAutoUpdate = false;
        part.updateMatrixWorld = followZombieRoot;
      }
    }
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
// La marche en ville recalcule les douze cibles à chaque pose. Les os
// reçoivent les angles avant de passer à l'acteur suivant. Aucun tableau
// temporaire n'est conservé par un acteur ou partagé entre ses deux bras.
const gait = {aL:[], aR:[], fL:[], fR:[], tL:[], tR:[], sL:[], sR:[], ftL:[], ftR:[], handL:[], handR:[]};
function angles(a,x,y,z) { a[0]=x; a[1]=y; a[2]=z; return a; }
/** Pose d'un humanoïde. t = temps, A = { phase, speed, st, k (avancée d'une action), seed, lost, crawl, flinch… } */
export function poseHuman(m, A, dt) {
  m.skeleton.dirty = true;
  const B = m.bones, P = m.kit.P, s = P.s, type = CITY.byId[m.type]?.model||m.type, st = A.st, w = A.seed, lost = m.lost;
  const crawl = (lost & (LB.ll | LB.lr)) === (LB.ll | LB.lr), limp = !crawl && (lost & (LB.ll | LB.lr)), armlessL = lost & LB.al, armlessR = lost & LB.ar;
  const t = A.t, sin = Math.sin, cos = Math.cos;
  let hipY = P.hip * s, hipX = 0, hipZ = 0, spineX = 0.18, spineZ = 0, chestY = 0, hipYaw = 0, headX = 0.1, headZ = 0, jaw = 0.12 + 0.1 * Math.max(0, sin(t * 1.7 + w * 5));
  let aL, aR, fL, fR, tL, tR, sL, sR, ftL, ftR, hips = [0, 0, 0];
  const spd = A.speed;
  const hit = A.atkT >= 0 && A.atkT < A.atkDur;
  const normal = B.browL && !hit && !crawl && !limp &&
    (st === ST.IDLE || st === ST.WALK || st === ST.RUN || st === ST.CHARGE);
  if (!normal) {
    aL = [-.2,0,.1]; aR = [-.2,0,-.1]; fL = [-.2,0,0]; fR = [-.2,0,0];
    tL = [0,0,0]; tR = [0,0,0]; sL = [0,0,0]; sR = [0,0,0]; ftL = [0,0,0]; ftR = [0,0,0];
  }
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
  else if (st === ST.THROW) { // Géant : se penche, attrape, puis lance par-dessus sa tête
    const k = A.k, grab = smooth(clamp(k / 0.45, 0, 1)), sw = smooth(clamp((k - 0.5) / 0.35, 0, 1));
    spineX = 0.55 * grab - 0.45 * sw; headX = 0.3 * grab - 0.4 * sw; jaw = 0.3 + 0.4 * sw; hipY -= 0.12 * s * grab * (1 - sw);
    aL = [lerp(-1.3 * grab, -3.0, sw), 0, 0.3]; aR = [lerp(-1.4 * grab, -3.1, sw), 0, -0.3]; fL = [-0.6 * grab * (1 - sw), 0, 0]; fR = [-0.6 * grab * (1 - sw), 0, 0];
    tL = [-0.3 * grab, 0, 0.1]; sL = [0.5 * grab, 0, 0];
  } else if (st === ST.WINDUP) { // Kamikaze : la mèche est allumée, il gonfle et tremble
    const k = A.k, q = 0.05 + 0.12 * k;
    spineX = -0.25 * k + Math.sin(t * 50) * q; spineZ = Math.sin(t * 43) * q; headX = -0.6 * k; headZ = Math.sin(t * 37) * q * 2; jaw = 0.6 * k;
    aL = [-0.6 - 1.2 * k, 0, 0.9 * k]; aR = [-0.6 - 1.2 * k, 0, -0.9 * k]; fL = [-0.4, 0, 0]; fR = [-0.4, 0, 0]; hipX = Math.sin(t * 47) * 0.02 * s;
  } else if (st === ST.DRAW && type === "spitter" && !armlessL && !armlessR) { // Cracheur : la tête part en arrière, le goitre se gonfle, puis il crache
    const k = clamp(A.k * 1.05, 0, 1), back = smooth(clamp(k / 0.8, 0, 1)), out = smooth(clamp((k - 0.8) / 0.2, 0, 1));
    spineX = -0.3 * back + 0.6 * out; headX = -0.9 * back + 1.1 * out; jaw = 0.2 + 0.6 * out; chestY = Math.sin(t * 9) * 0.04 * back;
    aL = [-0.3, 0, 0.5 * back]; aR = [-0.3, 0, -0.5 * back]; fL = [-0.5, 0, 0]; fR = [-0.5, 0, 0];
  } else if (st === ST.DRAW && !armlessL && !armlessR) { // archer : bande son arc
    const k = clamp(A.k * 1.3, 0, 1); spineX = 0.05; chestY = -0.55 * k; headX = 0; headZ = 0.1;
    aL = [-1.55, 0.0, 0.05 + 0.1 * k]; fL = [-0.05, 0, 0]; aR = [-1.45 * k - 0.2, 0, -0.1]; fR = [-0.4 - 1.9 * k, 0, 0];
    if (m.bowStr) m.bowStr.position.x = -0.12 * k;
  } else if (!normal && st !== ST.PERCH && st !== ST.POUNCE && st !== ST.LAND) {
    // ---- locomotion ----
    const ph = A.phase, run = st === ST.RUN || st === ST.CHARGE, mv = clamp(spd / (run ? 4 : 1.2), 0, 1);
    if (run && (type === "sprinter" || type === "brood")) { // course effrénée, penché en avant, bras qui battent
      spineX = 0.6; headX = -0.45; jaw = 0.45 + 0.2 * sin(t * 13);
      tL = [-0.95 * sin(ph), 0, 0.03]; tR = [0.95 * sin(ph), 0, -0.03]; sL = [0.3 + 1.2 * Math.max(0, sin(ph + 0.9)), 0, 0]; sR = [0.3 + 1.2 * Math.max(0, -sin(ph + 0.9)), 0, 0];
      aL = [0.9 * sin(ph) - 0.6, 0, 0.4]; aR = [-0.9 * sin(ph) - 0.6, 0, -0.4]; fL = [-1.1, 0, 0]; fR = [-1.1, 0, 0]; hipY -= Math.abs(sin(ph)) * 0.05; spineZ = sin(ph) * 0.1;
    } else if (type === "bullie" || type === "boss" || type === "giant" || type === "mother") { // pas lourds, balancement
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
    if (type === "armored" && !armlessL) { aL = [-1.15, 0.35, 0.3]; fL = [-1.2, 0, 0]; } // le bouclier tenu devant lui
    if (type === "burrower") { spineX += 0.35; headX -= 0.3; if (!armlessL) aL = [-1.0 + 0.3 * Math.sin(A.phase), 0, 0.3]; if (!armlessR) aR = [-1.0 - 0.3 * Math.sin(A.phase), 0, -0.3]; } // voûté, griffes en avant
    if (type === "bloater") { spineX -= 0.12; aL = [aL[0] * 0.6, 0, 0.45]; aR = [aR[0] * 0.6, 0, -0.45]; } // le ventre l'oblige à se cambrer
    if (type === "mother") { aL = [aL[0] * 0.7, 0, 0.35]; aR = [aR[0] * 0.7, 0, -0.35]; }
    if (type === "screamer") { headX -= 0.15; headZ += Math.sin(t * 3 + w * 9) * 0.1; }
  }
  // ---- coup (surimpression) : k va de 0 à 1 ----
  if (hit && !crawl) {
    const k = A.atkT / A.atkDur, up = smooth(clamp(k / 0.55, 0, 1)), down = smooth(clamp((k - 0.55) / 0.2, 0, 1)), back = smooth(clamp((k - 0.8) / 0.2, 0, 1));
    hipZ += (A.atkKind === "smash" || A.atkKind === "stomp" ? -0.04 * up : 0.13 * down * (1 - back)) * s; // fente vers la cible
    if (A.atkKind === "punch") { chestY += (-0.6 * up + 1.0 * down) * (1 - back); aR = [lerp(aR[0], 0.7, up) * (1 - down) + -1.6 * down * (1 - back), 0, -0.2]; fR = [-1.6 * up * (1 - down), 0, 0]; spineX += 0.3 * down * (1 - back); }
    else if (A.atkKind === "bite") { headX += 0.7 * down * (1 - back); jaw = 0.2 + 0.6 * up - 0.5 * down; spineX += 0.35 * down * (1 - back); }
    else if (A.atkKind === "stomp" || A.atkKind === "smash") { const h = -2.9 * up * (1 - down) - 1.0 * down; aL = [h, 0, 0.25]; aR = [h, 0, -0.25]; fL = [-0.5 * up, 0, 0]; fR = [-0.5 * up, 0, 0]; spineX += -0.3 * up + 0.9 * down * (1 - back); hipY -= 0.25 * s * down * (1 - back); jaw = 0.6 * up; }
    else { const h = lerp(-2.5, -0.5, down); aL = [lerp(aL[0], h, up), 0, 0.2]; aR = [lerp(aR[0], h - 0.25, up), 0, -0.2]; fL = [-0.7 * up * (1 - down), 0, 0]; fR = [-0.9 * up * (1 - down), 0, 0]; spineX += 0.4 * down * (1 - back); jaw = 0.5 * up; }
  }
  // spasmes : de temps en temps la tête sursaute, la mâchoire claque, un bras tressaille
  if (!normal && type !== "boss" && type !== "giant" && type !== "mother" && st !== ST.RISE && st !== ST.KNOCK && st !== ST.WINDUP) { const sp = Math.max(0, sin(t * 0.83 + w * 40) - 0.965) * 28; if (sp > 0) { headZ += sp * (w > 0.5 ? 0.55 : -0.55); headX -= sp * 0.25; jaw += sp * 0.35; aR = [aR[0] - sp * 0.35, aR[1], aR[2]]; } }
  // Mouvements propres à la ville. Les gestes de combat et les blessures
  // restent prioritaires sur les attitudes de déplacement.
  let look = 0, peek = 0, coil = 0, handL, handR, drumming = false;
  const age = A.stateTime || 0;
  if (B.browL) {
    const id = m.type, time = t + w*11, ph = A.phase;
    const idle = st === ST.IDLE;
    const asleep = m.feign && m.feign > performance.now();
    m.roofLeap = st===ST.KNOCK && !asleep && (m.roofLeap || m.root.position.y>1.9);
    const breath = sin(time * (2.3 + w*.63)), twitch = sin(time*1.55), scan = Math.tanh(4*twitch);
    const shrug = Math.max(0,cos(time*1.02))**10, blink = Math.max(0,cos(time*1.9))**48;
    const rage = hit || st===ST.ROAR || st===ST.WINDUP || st===ST.POUNCE;
    let anger = rage ? 1 : .24 + .17*breath, curl = .36 + .17*sin(time*4.1);
    let glance = scan, down = 0;
    handL = angles(gait.handL,.18 + .2*sin(time*4.72+1),0,.21+.12*sin(time*3.8+1));
    handR = angles(gait.handR,.18 + .2*sin(time*4.72-1),0,-.21-.12*sin(time*3.8-1));
    if (normal) {
      const mv = idle ? 0 : smooth(clamp(spd/1.55,0,1));
      const sprint = clamp((spd-1.8)/2.5,0,1)*mv, heavy = P.sh >= .25;
      const cycle = ph*(heavy ? .81 : id==="parasite" ? 1.68 : 1) + w*1.9;
      const drag = sin(time*1.34), step = sin(cycle), shift = step*mv, heel = cos(cycle)*mv;
      const stomp = Math.max(0,cos(cycle*2-.7))**2*mv;
      const load = .97*sin(time*1.16)*(.9-.6*mv), lift = sin(cycle+.92);
      const stride = (heavy ? .44 : .57) + .27*sprint, creep = (1-mv)*drag;
      const sway = creep*.095 + shift*(heavy ? .16 : .087);
      const side = w>.5 ? 1 : -1;
      // Transfert d'appui, contre-rotation des épaules, retard des talons.
      hipX = s*(.037*creep + (heavy ? .059 : .031)*shift);
      hipY = s*(P.hip - .024 - .016*breath - (heavy ? .059 : .035)*stomp + .027*sprint);
      hipYaw = .14*shift + .11*creep;
      spineX = .24 + .047*breath + .19*shrug + .27*sprint;
      spineZ = -sway + .047*heel;
      chestY = -.31*shift + .16*scan*(1-mv) - .11*creep;
      headX = -.18 + .09*breath - .21*shrug - .2*sprint + .084*stomp;
      headZ = .11*load + .22*shrug*side + .11*shift + (w-.5)*.22;
      jaw = .2 + .12*breath + .24*shrug + .16*sprint;
      look = scan*(.46-.34*mv) - hipYaw*.5 - chestY*.61;
      tL = angles(gait.tL,-.145-.085*creep - stride*shift,.09,.06);
      tR = angles(gait.tR,-.155+.095*creep + stride*shift,-.1,-.082);
      sL = angles(gait.sL,.22+.14*creep+(.57+.47*sprint)*Math.max(0,lift)*mv,0,0);
      sR = angles(gait.sR,.25-.12*creep+(.57+.47*sprint)*Math.max(0,-lift)*mv,0,0);
      ftL = angles(gait.ftL,.19*heel-.14,.095,.02); ftR = angles(gait.ftR,-.19*heel-.17,-.07,.01);
      aL = angles(gait.aL,-.37+.16*breath+.72*shift,.2*drag,.25+.076*drag);
      aR = angles(gait.aR,-.31-.21*drag-.69*shift,-.12,-.26-.07*breath);
      fL = angles(gait.fL,-.5-.67*shrug-.47*sprint,.09,.13); fR = angles(gait.fR,-.39-.15*breath-.62*sprint,0,-.15);
      switch(id) {
        case "mime": { // palpe une vitre, se fige avant de changer de côté
          const press = Math.tanh(sin(time*2.4)*3);
          spineX -= .19; headX += .14; headZ += .26*press; jaw *= .28;
          aL = angles(gait.aL,-1.12+.26*press,.06,.29); aR = angles(gait.aR,-1.12-.26*press,-.08,-.29);
          fL = angles(gait.fL,-.87-.43*press,0,-.18); fR = angles(gait.fR,-.87+.43*press,0,.18);
          handL = angles(gait.handL,-1.07,-.09,.06); handR = angles(gait.handR,-1.07,.09,-.06); curl = .03;
          break;
        }
        case "thief":
          // Protège sa besace, jette régulièrement un œil par-dessus l'épaule.
          spineX += .18; headX -= .14; chestY += .31*shrug; look += .59*shrug;
          aL = angles(gait.aL,-.53+.11*shift,.33,.29); fL = angles(gait.fL,-1.84,0,-.73); aR[0] -= .37; break;
        case "butcher":
          aR = angles(gait.aR,-.32-.29*shift,-.31,-.55); fR = angles(gait.fR,-.71-.73*shrug-.16*breath,0,.16);
          handR = angles(gait.handR,.22+.12*shift,0,-.09); headZ -= .17; spineZ -= .083; curl = 1; break;
        case "shield":
          // Le panneau suit l'avant-bras vertical et l'épaule avancée.
          chestY = -.19-.12*shift; spineX = .16+.05*stomp; look += .18; curl = .89;
          aL = angles(gait.aL,-1.08-.09*heel,-.11,-.13); fL = angles(gait.fL,.9+.08*heel,.26,.06); break;
        case "suicide":
          aL = angles(gait.aL,-1.45+.52*load+.42*shift,0,.85+.35*sprint);
          aR = angles(gait.aR,-1.62-.29*load-.52*shift,0,-.76-.33*sprint);
          fL[0] = -.88+.38*breath; fR[0] = -.78-.31*breath;
          headZ += .09*sin(time*13); jaw += .34+.13*sin(time*9); anger += .45; break;
        case "pitcher":
          chestY -= .32; look += .36; aR = angles(gait.aR,.23-.24*shift,-.38,-.78);
          fR = angles(gait.fR,-1.55-.33*breath,0,-.21); aL[0] -= .59; curl = .84; break;
        case "saboteur":
          aR = angles(gait.aR,-.36-.19*shift,-.15,-.38); fR = angles(gait.fR,-.8-.71*shrug,0,-.14);
          handR = angles(gait.handR,.06+.31*load,-.1,-.17); spineZ += .13; headZ -= .21; curl = .89; break;
        case "parasite":
          hipY *= .54; spineX = .92+.17*heel; headX = -.86+.12*sin(time*7);
          tL[0] = -1.21-.41*shift; tR[0] = -1.24+.41*shift;
          sL[0] += 1.31; sR[0] += 1.34; aL = angles(gait.aL,-1.31+.62*shift,0,.59); aR = angles(gait.aR,-1.31-.62*shift,0,-.59);
          fL[0] = -.38-.33*heel; fR[0] = -.38+.33*heel; jaw += .24; break;
        case "twin":
          spineZ += .19; headZ -= .34; tR[0] *= .42; sR[0] *= .38;
          aL = angles(gait.aL,-1.23+.22*shift,.13,.21); fL = angles(gait.fL,-.56,0,-.29); break;
        case "gourmet":
          spineX *= .43; headX += .28+.13*sin(time*5.7); jaw += .22*Math.abs(sin(time*3.7));
          aL = angles(gait.aL,-.92,.38,.46); fL = angles(gait.fL,-1.39,0,-.9); aR[2] = -.62; curl = .78; break;
        case "drummer": {
          drumming = true;
          const beat = sin(time*9.3), accent = Math.max(0,sin(time*4.65))**4;
          chestY *= .36; headX += .17*accent; jaw += .21*accent;
          aL = angles(gait.aL,-.6+.11*beat,0,.55); aR = angles(gait.aR,-.6-.11*beat,0,-.55);
          fL = angles(gait.fL,-.76+.47*beat,0,-.55); fR = angles(gait.fR,-.76-.47*beat,0,.55);
          handL = angles(gait.handL,.74+.36*beat,-.13,-.23); handR = angles(gait.handR,.74-.36*beat,.13,.23); curl = .92;
          break;
        }
        case "faker":
          headZ += .51; headX += .29; spineZ -= .15; aR = angles(gait.aR,-.04-.18*shift,0,-.1);
          fR = angles(gait.fR,-.09+.07*breath,0,0); handR[0] = .79; jaw = .51+.058*breath; break;
        case "clever":
          spineX += .2; headX -= .18; look += .23*scan; jaw *= .47;
          aR = angles(gait.aR,-.81-.38*shift,-.21,-.41); fR = angles(gait.fR,-1.41-.61*shrug,0,.21); break;
        case "crusher":
          spineX += .12; hipY -= .039*s*stomp; spineZ -= .11*shift;
          aL = angles(gait.aL,-.43+.24*shift,.2,.44); aR = angles(gait.aR,-.58-.24*shift,-.2,-.48);
          fL[0] = -.97-.41*load; fR[0] = -1+.34*load; curl = 1; break;
        case "director":
          spineX = .042+.04*breath; chestY -= .18; headX += .11; headZ += .13;
          aR = angles(gait.aR,-.94-.16*shift,.17,-.36); fR = angles(gait.fR,-1.32-.23*breath,0,.57);
          handR = angles(gait.handR,1.93,-.19,-.24); aL = angles(gait.aL,-1.25-.34*scan,.19,.46); fL = angles(gait.fL,-.42,0,.31); break;
        case "colossus":
          spineX = .12+.09*stomp; hipY -= .074*s*stomp; headX += .17;
          aL = angles(gait.aL,-.36+.49*shift,0,.53); aR = angles(gait.aR,-.45-.43*shift,0,-.52); jaw += .19*stomp; break;
      }
    }

    if (hit && !crawl) {
      const phase = A.atkT/A.atkDur, wind = smooth(clamp(phase/.52,0,1));
      const swing = smooth(clamp((phase-.52)/.19,0,1)), recoil = smooth(clamp((phase-.76)/.24,0,1));
      const ready = wind*(1-swing), strike = swing*(1-recoil);
      curl = .33 + ready*.73; jaw += .34*ready; headX -= .39*ready; headZ += .24*ready;
      if (id==="butcher" || id==="saboteur" || id==="gourmet") {
        chestY -= .52*ready-.65*strike;
        aR = [-.56-2.15*ready-.46*strike,-.28,-.31-.35*ready];
        fR = [-.12-1.02*ready,0,0];
      } else if (id==="shield") {
        aL = [-.88+.26*ready-.64*strike,-.11,-.13]; fL = [.64-.27*ready+.63*strike,.12,.06];
      }
    }
    if (id==="drummer" && st===ST.ROAR) {
      drumming = true; jaw = .68; spineX = .09; headX = -.36; curl = 1;
    }
    if (id==="director" && st===ST.ROAR) {
      spineX *= .18; headX *= .28; aL = [-2.2,0,.4];
    }
    if (st===ST.PERCH) {
      // D'abord de dos, puis il pivote, libère une griffe et fixe le joueur.
      peek = smooth(clamp((age-1.42)/.48,0,1));
      coil = smooth(clamp((age-2.51)/.45,0,1));
      const pull = sin(age*12.4)*(1-peek), sight = smooth(clamp((age-1.32)/.38,0,1));
      const snarl = smooth(clamp((age-1.76)/.21,0,1))*(1-coil);
      hipY = s*(P.hip*.84-.19*coil); hipZ = s*(.025+.055*coil);
      hipX = s*(.049*pull+.13*peek); hipYaw = 2.91-1.12*peek;
      spineX = .11+.079*pull+.13*coil; spineZ = .09*pull-.18*peek;
      chestY = -.12-.55*peek; headX = -.32+1.38*sight+.12*coil;
      headZ = .14*peek-.13*coil; look = -.24-.49*sight+.13*coil;
      aL = [-2.5,.2,.51]; fL = [-.4,-.22,.31];
      aR = [-1.79+.95*peek-.81*snarl,-.19,-.5-.71*peek]; fR = [-.66-.65*coil,0,-.41];
      tL = [-1.43,.19,.39]; sL = [1.86,0,0]; tR = [-1.32,-.18,-.42]; sR = [1.67,0,0];
      ftL = ftR = [-.91,0,0]; jaw = .2+.15*sight+.53*snarl-.13*coil;
      glance = -1+sight; down = .004*sight; anger = .48+.46*sight; curl = .25+.59*coil;
    } else if (st===ST.POUNCE || m.roofLeap) {
      // Le toit utilise KNOCK sur le réseau. Distinguer l'élan de la chute.
      const tuck = Math.sin(Math.PI*clamp(age/1.21,0,1));
      const reach = smooth(clamp((age-.24)/.45,0,1));
      const brace = 1-smooth(clamp((m.root.position.y-.34)/2.9,0,1));
      hips = [.06,0,0]; hipY = P.hip*s*(1-.22*brace); hipYaw = .16*tuck; hipX=0;
      spineX = .42+.41*tuck; spineZ = .13*tuck; chestY = -.26*tuck;
      headX = -.21-.31*tuck-.24*brace; headZ = .14*tuck;
      aL = [-1.67-.85*reach,0,1.31-.93*reach]; aR = [-1.82-.64*reach,0,-1.12+.78*reach];
      fL = [-.25-.45*brace,0,.04]; fR = [-.53+.24*reach,0,-.16];
      tL = [-.21-1.33*tuck-.54*brace,.11,.21]; sL = [.36+1.15*tuck,0,0];
      tR = [.36-.94*brace,0,-.23]; sR = [.8+.63*tuck,0,0];
      jaw = .88; glance=0; curl = .12+.56*brace;
    } else if (st===ST.LAND) {
      const recover = smooth(clamp((age-.09)/.24,0,1)), squash = Math.sin(Math.PI*clamp(age/.2,0,1));
      hipY = P.hip*s*(.55-.14*squash+.32*recover); hipYaw = -.22;
      tL = [-1.47+.93*recover,0,.24]; sL = [1.68-.94*recover,0,0];
      tR = [-.47,0,-.24]; sR = [2.08-1.41*recover,0,0];
      spineX = 1.04+.14*squash-.64*recover; headX = -.7+.34*squash+.31*recover;
      aL = [-1.29+.53*recover,0,.46]; aR = [.14-.75*recover,0,-1.16+.78*recover];
      fL = [-.14,0,0]; jaw=.47-.24*squash; look=.22; glance=0;
    }
    if (asleep) {
      hipY=.17*s; spineX=0; hips[0]=-1.53; aL=[-.35,.3,.87]; aR=[-.55,.1,-.26]; jaw=.05;
    }
    // Le décalage des pupilles précède la tête. Le souffle n'entraîne
    // aucun changement d'échelle des bras (nécessaire aux prises).
    // Les deux yeux pivotent ensemble. Un seul os permet de grouper leurs
    // lueurs avec HordeBatch à distance, sans modifier le rendu de près.
    B.gaze.scale.y = asleep ? .025 : .84+.09*breath+.14*anger-.69*blink;
    B.gaze.position.set(.007*glance*s,(.132-down)*s,.126*s);
    for (let i=-1;i<=1;i+=2) {
      const left = i>0, brow = left?B.browL:B.browR;
      (left?B.knucklesL:B.knucklesR).rotation.x = -curl-.12*sin(time*4+i);
      (left?B.armL:B.armR).position.y = (.2+.012*breath+.009*i*cos(time*2.86))*s;
      brow.rotation.z = i*(.08+anger*.42)+.08*sin(time*2);
      brow.position.y = (.166+.008*shrug-.009*anger+.006*sin(time*3+i))*s;
    }
    B.chest.position.y = (.25+.01*breath)*s;
    jaw = clamp(jaw,0,1.03);
  }
  // sursaut quand il est touché
  if (A.flinch > 0) { const f = A.flinch; spineX -= 0.35 * f * A.fx; spineZ += 0.3 * f * A.fz; headX -= (A.fHead ? 0.9 : 0.3) * f; hipZ += 0.08 * f * A.fx * s; hipX += 0.06 * f * A.fz * s; } // il recule sous l'impact
  // ---- écriture (lissage : transitions douces entre états) ----
  // un seul recalcul du quaternion par os (avant : trois, un par angle, pour le même résultat)
  const k = B.browL ? (A.snap ? 1 : 1-Math.exp(-dt*(st===ST.LAND ? 31 : 17))) : Math.min(1, dt * (A.snap ? 30 : 12)), L = (name, a) => { const b = B[name]; if (!b) return; b.rotation.set(lerp(b.rotation.x, a[0], k), lerp(b.rotation.y, a[1], k), lerp(b.rotation.z, a[2], k)); };
  B.hips.position.y = lerp(B.hips.position.y, hipY, k); B.hips.position.x = lerp(B.hips.position.x, hipX, k); B.hips.position.z = lerp(B.hips.position.z, hipZ, k);
  L("hips", [hips[0], hips[1] + hipYaw, hips[2]]); L("spine", [spineX * 0.55, 0, spineZ * 0.5]); L("chest", [spineX * 0.45, chestY, spineZ * 0.5]); L("neck", [headX * 0.5, look*.42, headZ * 0.4]); L("head", [headX * 0.5, look*.58, headZ * 0.6]); L("jaw", [jaw, 0, 0]);
  L("armL", aL); L("armR", aR); L("foreL", fL); L("foreR", fR); L("thighL", tL); L("thighR", tR); L("shinL", sL); L("shinR", sR); L("footL", ftL); L("footR", ftR);
  L("handL", handL || [0.2, 0, 0.1]); L("handR", handR || [0.2, 0, -0.1]);
  if (B.browL && !m.upperGone) {
    if (st===ST.PERCH) lockToPole(m,age,peek,coil);
    else if (drumming) playDrum(m,t+w*11+(st===ST.ROAR?age:0));
    else if (st===ST.ROAR && m.type==="director") raiseHorn(m, smooth(clamp(age/.17,0,1)));
  }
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

/** Chien zombie : trot, galop (le dos ondule), morsure en bondissant, reniflements à l'arrêt. */
function poseDog(m, A, dt) {
  m.skeleton.dirty = true;
  const B = m.bones, t = A.t, st = A.st, sin = Math.sin, ph = A.phase;
  let body = [0, 0, 0], head = [0.05, 0, 0], jaw = 0.12, legs = [0, 0, 0, 0], lows = [0, 0, 0, 0], bodyY = 0.55, tail = sin(t * 6) * 0.4, ears = 0;
  if (st === ST.RUN || st === ST.CHARGE) {
    legs = [sin(ph) * 1.0, sin(ph + 0.3) * 1.0, sin(ph + Math.PI) * 0.9, sin(ph + Math.PI + 0.3) * 0.9];
    lows = legs.map((x, i) => (i < 2 ? -Math.max(0, x) * 0.9 : Math.max(0, -x) * 1.1));
    body = [sin(ph) * 0.12, 0, 0]; head = [-0.15 + sin(ph) * 0.1, 0, 0]; jaw = 0.35 + 0.15 * sin(t * 14); bodyY = 0.55 + Math.abs(sin(ph)) * 0.06; tail = -0.6; ears = -0.5;
  } else if (st === ST.ATTACK) {
    const k = A.atkT >= 0 ? clamp(A.atkT / A.atkDur, 0, 1) : 0, lunge = Math.sin(k * Math.PI);
    body = [0.25 * lunge, 0, 0]; head = [0.2 + 0.3 * lunge, 0, 0]; jaw = 0.1 + 0.7 * Math.max(0, Math.sin(k * Math.PI * 2)); bodyY = 0.5 + 0.08 * lunge; legs = [-0.6 * lunge, -0.6 * lunge, 0.4, 0.4]; ears = -0.6;
  } else if (st === ST.RISE) { body = [-0.5, 0, 0]; head = [-0.4, 0, 0]; legs = [-1, -1, 0.5, 0.5]; jaw = 0.4; }
  else if (st === ST.STUN) { body = [0, 0, sin(t * 6) * 0.2]; head = [0.4, 0, sin(t * 4) * 0.4]; }
  else if (st === ST.KNOCK) { body = [0, 0, 1.3]; bodyY = 0.25; legs = legs.map((_, i) => sin(t * 14 + i) * 0.6); }
  else if (st === ST.BREAK) { legs = [-1.2 + sin(t * 16) * 0.5, -1.2 + sin(t * 16 + 2) * 0.5, 0.3, 0.3]; body = [-0.35, 0, 0]; head = [-0.2, 0, 0]; jaw = 0.3 + 0.3 * Math.abs(sin(t * 10)); bodyY = 0.62; } // il gratte la rambarde
  else {
    const mv = clamp(A.speed / 2, 0, 1);
    legs = [sin(ph) * 0.5 * mv, sin(ph + Math.PI) * 0.5 * mv, sin(ph + Math.PI) * 0.5 * mv, sin(ph) * 0.5 * mv]; lows = legs.map(x => Math.max(0, -x) * 0.7);
    head = [0.2 + sin(t * 2.5) * 0.08 + (mv < 0.3 ? 0.25 + sin(t * 9) * 0.06 : 0), sin(t * 0.8) * 0.35, 0]; jaw = 0.15 + 0.12 * Math.abs(sin(t * 3)); bodyY = 0.55 + Math.abs(sin(ph)) * 0.02 * mv; tail = sin(t * 9) * 0.3 - 0.2; // il renifle
  }
  if (A.flinch > 0) body[2] += 0.3 * A.flinch * A.fz;
  const k = Math.min(1, dt * 14), L = (n, a) => { const b = B[n]; if (!b) return; b.rotation.set(lerp(b.rotation.x, a[0], k), lerp(b.rotation.y, a[1], k), lerp(b.rotation.z, a[2], k)); };
  B.body.position.y = lerp(B.body.position.y, bodyY, k);
  L("body", body); L("head", head); L("jaw", [jaw, 0, 0]); L("tail", [-0.3, tail, 0]); L("earL", [ears, 0, 0.2]); L("earR", [ears, 0, -0.2]);
  ["legFL", "legFR", "legBL", "legBR"].forEach((n, i) => L(n, [legs[i], 0, 0])); ["lowFL", "lowFR", "lowBL", "lowBR"].forEach((n, i) => L(n, [lows[i], 0, 0]));
}

// ---------- Nuée de corbeaux : pas de squelette, deux maillages instanciés (corps, ailes) ----------
let crowGeo = null;
function crowGeos() {
  if (crowGeo) return crowGeo;
  const b = new Builder([["root", null, 0, 0, 0]], 77);
  b.add("sph", [0.08, 8, 6], "root", "#18181c", [0, 0, 0], null, [0.82, 0.72, 1.75], { jit: 0.1 });
  b.add("sph", [0.045, 6, 4], "root", "#1e1e22", [0, 0.03, 0.12]);
  b.add("cone", [0.016, 0.06, 4], "root", "#3a3428", [0, 0.025, 0.18], [Math.PI / 2, 0, 0]);
  b.add("box", [0.07, 0.008, 0.1], "root", "#141418", [0, 0.005, -0.15]);
  b.add("sph", [0.012, 4, 3], "root", "#ff2a1a", [0.025, 0.045, 0.15], null, null, { jit: 0 }); b.add("sph", [0.012, 4, 3], "root", "#ff2a1a", [-0.025, 0.045, 0.15], null, null, { jit: 0 });
  const w = new Builder([["root", null, 0, 0, 0]], 78);
  w.add("box", [0.17, 0.01, 0.15], "root", "#121216", [0.085, 0, -0.01], null, null, { jit: 0.12 }); // bras de l'aile
  w.add("box", [0.13, 0.008, 0.11], "root", "#16161b", [0.22, 0, -0.04], [0, 0.35, 0], null, { jit: 0.12 }); // rémiges
  for (let i = 0; i < 3; i++) w.add("box", [0.07, 0.006, 0.025], "root", "#0e0e12", [0.27 + i * 0.012, 0, -0.08 - i * 0.025], [0, 0.6 + i * 0.15, 0]); // plumes du bout
  crowGeo = { body: b.geometry({ skinned: false }), wing: w.geometry({ skinned: false }), dead: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }) };
  for (const p of [...b.parts, ...w.parts]) p.g.dispose();
  return crowGeo;
}
export class CrowModel {
  constructor(seed = 0) {
    const G = crowGeos(), rnd = rng(seed + 5);
    this.type = "crows"; this.root = new ZombieRoot(); this.bones = {}; this.lost = 0; this.t = 0;
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }); this.mat.emissive = new THREE.Color(0); this.mat.userData.zombie = true;
    this.kit = { type: "crows", human: false, gibs: {}, mat: this.mat, P: { s: 1, hip: 0.9 }, pose: (m, A, dt) => m.animate(A, dt) };
    this.n = 8 + Math.floor(rnd() * 3);
    this.bodies = new THREE.InstancedMesh(G.body, this.mat, this.n); this.wings = new THREE.InstancedMesh(G.wing, this.mat, this.n * 2);
    for (const im of [this.bodies, this.wings]) { im.frustumCulled = false; im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    this.root.add(this.bodies, this.wings);
    this.birds = Array.from({ length: this.n }, () => ({ a: rnd() * 6.28, r: 0.35 + rnd() * 0.6, h: 1.45 + rnd() * 0.75, w: 1.6 + rnd() * 1.6, ph: rnd() * 6.28, dir: rnd() < 0.5 ? 1 : -1 }));
    this.skeleton = { dirty: false, dispose() {} };
    this.animate({ t: 0, atkT: -1, atkDur: 0.5 }, 0.016);
  }
  setLost() { return 0; } hideHead() {} hideUpper() {}
  bonePos(_name, out = new THREE.Vector3()) { return out.set(this.root.position.x, this.root.position.y + 1.75, this.root.position.z); }
  animate(A, dt) {
    this.t += dt; const t = this.t, att = A.atkT >= 0 && A.atkT < A.atkDur ? Math.sin(A.atkT / A.atkDur * Math.PI) : 0;
    const O = TMP.o3 ||= new THREE.Object3D(), W = TMP.o3w ||= new THREE.Object3D();
    for (let i = 0; i < this.n; i++) {
      const b = this.birds[i]; b.a += dt * b.w * b.dir * (1 + att);
      const r = b.r * (1 - 0.5 * att);
      O.position.set(Math.cos(b.a) * r, b.h + Math.sin(t * 2.3 + b.ph) * 0.18 - att * 0.55, Math.sin(b.a) * r + att * 0.6);
      O.rotation.set(-att * 0.6, Math.atan2(-Math.sin(b.a) * b.dir, Math.cos(b.a) * b.dir), b.dir * 0.35); O.updateMatrix();
      this.bodies.setMatrixAt(i, O.matrix);
      const flap = Math.sin(t * 19 + b.ph) * 0.95;
      for (const sd of [1, -1]) { W.position.set(sd * 0.045, 0.02, 0); W.rotation.set(0, sd > 0 ? 0 : Math.PI, flap); W.updateMatrix(); W.matrix.premultiply(O.matrix); this.wings.setMatrixAt(i * 2 + (sd > 0 ? 0 : 1), W.matrix); }
    }
    this.bodies.instanceMatrix.needsUpdate = true; this.wings.instanceMatrix.needsUpdate = true;
  }
  /** Mort : les corbeaux tombent comme des pierres. */
  scatter(gore, dir) {
    const G = crowGeos(), M = TMP.m4c ||= new THREE.Matrix4(); this.root.updateMatrixWorld(true);
    for (let i = 0; i < this.n; i++) {
      this.bodies.getMatrixAt(i, M); M.premultiply(this.root.matrixWorld);
      const mesh = new THREE.Mesh(G.body, G.dead); M.decompose(mesh.position, mesh.quaternion, mesh.scale);
      gore.gib(mesh, new THREE.Vector3((Math.random() - 0.5) * 3 + (dir?.x || 0) * 2, Math.random() * 2, (Math.random() - 0.5) * 3 + (dir?.z || 0) * 2), new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), 4 + Math.random() * 2, 0.05);
    }
  }
  dispose() { this.root.removeFromParent(); this.bodies.dispose(); this.wings.dispose(); this.mat.dispose(); }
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
  constructor(scene, fx) {
    this.scene = scene; this.fx = fx; this.gibs = []; this.lite = !!fx.lite;
    // Les fragments ont la même géométrie et trois matériaux fixes.
    // Préparer leurs programmes avec la scène, avant la première gerbe.
    this.free = [];
    this.fragments = [];
    if (!fx.bare) this.prepareFragments();
  }
  prepareFragments() {
    this.fragments = [chunkMat(), chunkMat2(), boneMat()].map(mat => {
      const mesh = new THREE.InstancedMesh(chunkGeo(), mat, GIB_MAX);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = !this.lite;
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      return mesh;
    });
  }
  release(g) {
    if (g.batch) this.free.push(g);
    else g.m.removeFromParent();
  }
  /** Morceau physique : maillage (géométrie partagée), vitesse, rotation, rebonds au sol, puis il s'enfonce. */
  gib(mesh, v, w, life = 7, r = 0.12) {
    mesh.castShadow = !this.lite; this.scene.add(mesh);
    this.gibs.push({ m: mesh, v, w, life, t: 0, r, rest: false });
    if (this.gibs.length > GIB_MAX) this.release(this.gibs.shift());
  }
  /** Détache un membre d'un zombie (même apparence) et le projette. */
  limb(model, key, dir, force = 4) {
    if (this.fx.bare) return; // le membre disparaît du zombie, sans morceau qui vole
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
    if (this.fx.tiny) n = Math.min(3, n);
    const dx = dir?.x || 0, dz = dir?.z || 0;
    for (let i = 0, m = Math.min(30, n); i < m; i++) this.fx.drops.emit(pos.x, pos.y, pos.z, dx * spread * Math.random() + (Math.random() - 0.5) * spread, Math.random() * spread * 0.9, dz * spread * Math.random() + (Math.random() - 0.5) * spread, ICHOR_DROP, 1, 0.6, 14, 0.02, 0);
  }
  /** Explosion d'une tête / d'un torse : morceaux, éclats d'os, brume sombre. */
  burst(pos, dir, n = 10, power = 5, color = 0x2a3418) {
    if (this.fx.bare) return this.ichor(pos, dir, 4, power * 0.8);
    if (!this.fragments.length) this.prepareFragments(); // effets réactivés en partie
    if (this.lite) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      if (this.gibs.length === GIB_MAX) this.release(this.gibs.shift());
      const g = this.free.pop() || { m: new THREE.Object3D(), v: new THREE.Vector3(), w: new THREE.Vector3() };
      g.batch = this.fragments[i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
      const sc = .6 + Math.random() * 1.4;
      g.m.position.copy(pos); g.m.rotation.set(0,0,0); g.m.scale.setScalar(sc);
      g.v.set((dir?.x || 0) * power * Math.random() + (Math.random() - .5) * power, 1 + Math.random() * power, (dir?.z || 0) * power * Math.random() + (Math.random() - .5) * power);
      g.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
      g.life = 4 + Math.random() * 2; g.t = 0; g.r = .05 * sc; g.rest = false; g.uploaded = false;
      this.gibs.push(g);
    }
    this.ichor(pos, dir, 22, power * 0.8);
    for (let i = 0; i < (this.lite ? 2 : 5); i++) { // brume (sprites groupés des effets)
      const s = this.fx.sprite(mist(), color, THREE.NormalBlending, 0.7); s.position.copy(pos);
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.5 + (dir?.x || 0) * 1.5, Math.random() * 0.8, (Math.random() - 0.5) * 1.5 + (dir?.z || 0) * 1.5);
      this.fx.add({ t: 0, life: 0.9 + Math.random() * 0.5, obj: s, upd: (it, k, dt) => { s.position.addScaledVector(v, dt); s.scale.setScalar(0.3 + k * 1.4); s.material.opacity = 0.7 * (1 - k); } });
    }
  }
  update(dt) {
    for (const batch of this.fragments) batch.count = 0;
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i], m = g.m; g.t += dt;
      if (g.t > g.life) { m.position.y -= dt * 0.35; if (g.t > g.life + 1.2) { this.release(g); this.gibs.splice(i, 1); } continue; }
      if (g.rest) continue;
      g.v.y -= 20 * dt; m.position.addScaledVector(g.v, dt);
      m.rotation.x += g.w.x * dt; m.rotation.y += g.w.y * dt; m.rotation.z += g.w.z * dt;
      if (m.position.y < g.r) { m.position.y = g.r; g.v.y *= -0.32; g.v.x *= 0.55; g.v.z *= 0.55; g.w.multiplyScalar(0.5); if (Math.abs(g.v.y) < 0.6 && g.v.lengthSq() < 0.4) g.rest = true; }
    }
    for (const g of this.gibs) {
      if (!g.batch) continue;
      const mesh = g.batch, i = mesh.count++;
      if (g.rest && g.uploaded && g.slot === i && g.t <= g.life) continue;
      g.m.updateMatrix(); mesh.setMatrixAt(i,g.m.matrix);
      mesh.userData.changed = true;
      g.slot = i; g.uploaded = g.rest;
    }
    for (const batch of this.fragments) {
      batch.visible = batch.count > 0;
      if (batch.userData.changed) {
        batch.userData.changed = false;
        batch.instanceMatrix.clearUpdateRanges();
        batch.instanceMatrix.addUpdateRange(0, batch.count * 16);
        batch.instanceMatrix.needsUpdate = true;
      }
    }
  }
  clear() {
    this.disposed = true;
    for (const g of this.gibs) if (!g.batch) g.m.removeFromParent();
    for (const batch of this.fragments) { batch.removeFromParent(); batch.dispose(); }
    this.gibs.length = this.free.length = this.fragments.length = 0;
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
      case "behead": { human ? g.limb(m, "head", dir, 4.5) : null; m.hideHead(); g.ichor(headPos, dir, 14, 3); this.fall = "knees"; this.delay = 0.45; break; }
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
