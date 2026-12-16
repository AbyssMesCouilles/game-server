// Modèles 3D des armes et objets (formes simples, très légères).
// Convention : l'origine = le centre de la poignée (là où se referme la main droite),
// +Z = vers l'avant (canon), +Y = vers le haut, +X = côté gauche de l'arme.
// userData : muzzle (bout du canon), fore (z de la main gauche, armes à deux mains), mag / pump / bolt / payload (pièces animées).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

let M = null;
function mats() {
  if (M) return M;
  const std = (color, rough = 0.6, metal = 0.2, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  M = {
    metal: std(0x2a2d31, 0.38, 0.75), steel: std(0x6b7078, 0.3, 0.85), poly: std(0x17191c, 0.85, 0.05), wood: std(0x6b4426, 0.7, 0.05),
    olive: std(0x4a5236, 0.8, 0.1), tan: std(0xa08a64, 0.8, 0.05), white: std(0xeeeae0, 0.9, 0), red: std(0xc62828, 0.6, 0.1),
    orange: std(0xff7a1a, 0.5, 0.1, { emissive: 0xff5a00, emissiveIntensity: 0.9 }), cyan: std(0x7ff0ff, 0.4, 0.1, { emissive: 0x00c8ff, emissiveIntensity: 1.2 }),
    gold: std(0xd9a93a, 0.3, 0.9), rubber: std(0x111111, 0.95, 0), chicken: std(0xf4f0e6, 0.9, 0), comb: std(0xd8282c, 0.7, 0), beak: std(0xf2b33d, 0.6, 0),
    sausage: std(0xb35a3c, 0.55, 0.05), pillow: std(0xf6f2ff, 0.95, 0), lens: std(0x101a2a, 0.1, 0.9), glowRed: std(0xff2020, 0.4, 0, { emissive: 0xff0000, emissiveIntensity: 2 }),
    green: std(0x3c5a3a, 0.8, 0.1),
    blueGlow: std(0x3aa0ff, 0.2, 0.1, { emissive: 0x1a70ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }), glass: std(0xcfe6ff, 0.1, 0.2, { transparent: true, opacity: 0.45 }),
    amber: std(0xb8742a, 0.2, 0.1, { transparent: true, opacity: 0.85 }), cork: std(0x9a7a52, 0.9, 0), apple: std(0xc8282c, 0.45, 0.05), leaf: std(0x3a8a3a, 0.7, 0),
    cup: std(0xf0ece4, 0.6, 0), coffee: std(0x3a2214, 0.3, 0), vest: std(0x3a4630, 0.85, 0.05), smokeCan: std(0x8a9096, 0.5, 0.5), shockBlue: std(0x2a6cff, 0.4, 0.2, { emissive: 0x2a6cff, emissiveIntensity: 0.7 }),
    darkGold: std(0x8a6a1a, 0.3, 0.9),
  };
  return M;
}
const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const CY = (r, l, seg = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, l, seg).rotateX(Math.PI / 2); // axe Z
const geoCache = new Map();
const G = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };

function part(g, key, geoFn, mat, x, y, z, rx = 0, name) {
  const m = new THREE.Mesh(G(key, geoFn), mat);
  m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true;
  if (name) m.name = name;
  g.add(m); return m;
}

const BUILDERS = {
  pistol(g, m) {
    part(g, "p.grip", () => B(0.03, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.25);
    part(g, "p.slide", () => B(0.032, 0.04, 0.19), m.metal, 0, 0.06, 0.055);
    part(g, "p.frame", () => B(0.03, 0.022, 0.12), m.poly, 0, 0.032, 0.04);
    part(g, "p.mag", () => B(0.026, 0.02, 0.04), m.metal, 0, -0.065, 0.006, -0.25, "mag");
    return { muzzle: [0, 0.065, 0.15], top: [0, 0.085, 0.06] };
  },
  pistol_sil(g, m) {
    const d = BUILDERS.pistol(g, m);
    part(g, "ps.sil", () => CY(0.016, 0.15, 12), m.metal, 0, 0.065, 0.225);
    return { ...d, muzzle: [0, 0.065, 0.3] };
  },
  revolver(g, m) {
    part(g, "r.grip", () => B(0.03, 0.1, 0.04), m.wood, 0, -0.01, -0.005, -0.35);
    part(g, "r.frame", () => B(0.034, 0.05, 0.09), m.steel, 0, 0.05, 0.04);
    part(g, "r.cyl", () => CY(0.022, 0.045, 12), m.steel, 0, 0.052, 0.055, 0, "mag");
    part(g, "r.barrel", () => CY(0.009, 0.17, 10), m.steel, 0, 0.068, 0.17);
    return { muzzle: [0, 0.068, 0.255], top: [0, 0.08, 0.1] };
  },
  charge(g, m) {
    part(g, "c.grip", () => B(0.032, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.22);
    part(g, "c.body", () => B(0.04, 0.05, 0.2), m.white, 0, 0.06, 0.06);
    part(g, "c.coil1", () => CY(0.026, 0.02, 14), m.cyan, 0, 0.06, 0.12);
    part(g, "c.coil2", () => CY(0.026, 0.02, 14), m.cyan, 0, 0.06, 0.155);
    part(g, "c.mag", () => B(0.026, 0.02, 0.04), m.cyan, 0, -0.065, 0.006, -0.22, "mag");
    return { muzzle: [0, 0.062, 0.17], top: [0, 0.09, 0.05] };
  },
  smg(g, m) {
    part(g, "s.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "s.recv", () => B(0.045, 0.07, 0.3), m.metal, 0, 0.05, 0.08);
    part(g, "s.barrel", () => CY(0.01, 0.1, 10), m.metal, 0, 0.055, 0.28);
    part(g, "s.mag", () => B(0.03, 0.14, 0.035), m.poly, 0, -0.04, 0.13, 0.05, "mag");
    part(g, "s.stock", () => B(0.02, 0.03, 0.18), m.metal, 0, 0.04, -0.15);
    return { muzzle: [0, 0.055, 0.33], fore: 0.17, top: [0, 0.09, 0.06], under: [0, 0.01, 0.22], stock: [0, 0.04, -0.15] };
  },
  smg_sil(g, m) {
    const d = BUILDERS.smg(g, m);
    part(g, "ss.sil", () => CY(0.02, 0.18, 12), m.metal, 0, 0.055, 0.42);
    return { ...d, muzzle: [0, 0.055, 0.51] };
  },
  ar(g, m) {
    part(g, "a.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "a.recv", () => B(0.05, 0.08, 0.42), m.metal, 0, 0.05, 0.13);
    part(g, "a.guard", () => B(0.046, 0.06, 0.22), m.olive, 0, 0.05, 0.38);
    part(g, "a.barrel", () => CY(0.011, 0.18, 10), m.metal, 0, 0.055, 0.56);
    part(g, "a.mag", () => B(0.035, 0.16, 0.06), m.poly, 0, -0.06, 0.15, 0.15, "mag");
    part(g, "a.stock", () => B(0.045, 0.1, 0.26), m.olive, 0, 0.03, -0.22, 0, "stock");
    part(g, "a.sight", () => B(0.012, 0.03, 0.03), m.metal, 0, 0.105, 0.5);
    return { muzzle: [0, 0.055, 0.65], fore: 0.24, top: [0, 0.095, 0.1], under: [0, 0.01, 0.4], stock: [0, 0.03, -0.22] };
  },
  ak(g, m) {
    part(g, "k.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.25);
    part(g, "k.recv", () => B(0.05, 0.075, 0.4), m.metal, 0, 0.05, 0.12);
    part(g, "k.guard", () => B(0.05, 0.06, 0.2), m.wood, 0, 0.045, 0.36);
    part(g, "k.barrel", () => CY(0.011, 0.24, 10), m.metal, 0, 0.06, 0.56);
    part(g, "k.mag", () => B(0.035, 0.17, 0.06), m.metal, 0, -0.07, 0.18, 0.35, "mag");
    part(g, "k.stock", () => B(0.045, 0.1, 0.28), m.wood, 0, 0.02, -0.23, 0.08, "stock");
    return { muzzle: [0, 0.06, 0.68], fore: 0.24, top: [0, 0.09, 0.1], under: [0, 0.01, 0.38], stock: [0, 0.02, -0.23] };
  },
  lmg(g, m) {
    part(g, "l.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "l.recv", () => B(0.07, 0.1, 0.45), m.metal, 0, 0.055, 0.12);
    part(g, "l.mag", () => B(0.09, 0.1, 0.12), m.olive, 0, -0.065, 0.13, 0, "mag");
    part(g, "l.barrel", () => CY(0.014, 0.42, 10), m.metal, 0, 0.06, 0.56);
    part(g, "l.handle", () => B(0.015, 0.04, 0.1), m.poly, 0, 0.13, 0.25);
    part(g, "l.stock", () => B(0.05, 0.1, 0.25), m.poly, 0, 0.03, -0.2, 0, "stock");
    return { muzzle: [0, 0.06, 0.78], fore: 0.25, top: [0, 0.11, 0.05], under: [0, 0.0, 0.45], stock: [0, 0.03, -0.2] };
  },
  shotgun(g, m) {
    part(g, "sg.grip", () => B(0.03, 0.09, 0.045), m.wood, 0, -0.01, 0, -0.35);
    part(g, "sg.recv", () => B(0.05, 0.07, 0.22), m.metal, 0, 0.05, 0.06);
    part(g, "sg.barrel", () => CY(0.018, 0.5, 12), m.metal, 0, 0.075, 0.42);
    part(g, "sg.tube", () => CY(0.014, 0.4, 10), m.metal, 0, 0.035, 0.38);
    part(g, "sg.pump", () => B(0.05, 0.05, 0.16), m.wood, 0, 0.035, 0.27, 0, "pump");
    part(g, "sg.stock", () => B(0.045, 0.11, 0.3), m.wood, 0, 0.0, -0.24, 0.12, "stock");
    return { muzzle: [0, 0.075, 0.67], fore: 0.25, top: [0, 0.1, 0.06], under: [0, 0.0, 0.42], stock: [0, 0.0, -0.24], port: [0, 0.03, 0.08] };
  },
  tacshotgun(g, m) {
    part(g, "ts.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "ts.recv", () => B(0.055, 0.075, 0.24), m.poly, 0, 0.05, 0.07);
    part(g, "ts.barrel", () => CY(0.017, 0.38, 12), m.metal, 0, 0.075, 0.37);
    part(g, "ts.tube", () => CY(0.015, 0.32, 10), m.metal, 0, 0.035, 0.34);
    part(g, "ts.pump", () => B(0.055, 0.05, 0.14), m.poly, 0, 0.035, 0.26, 0, "pump");
    part(g, "ts.stock", () => B(0.03, 0.08, 0.24), m.poly, 0, 0.03, -0.2, 0, "stock");
    return { muzzle: [0, 0.075, 0.56], fore: 0.25, top: [0, 0.1, 0.08], under: [0, 0.0, 0.36], stock: [0, 0.03, -0.2], port: [0, 0.03, 0.08] };
  },
  sniper_tac(g, m) {
    part(g, "st.grip", () => B(0.03, 0.09, 0.04), m.tan, 0, -0.005, 0, -0.25);
    part(g, "st.recv", () => B(0.05, 0.07, 0.3), m.metal, 0, 0.05, 0.07);
    part(g, "st.barrel", () => CY(0.012, 0.55, 10), m.metal, 0, 0.06, 0.5);
    part(g, "st.scope", () => CY(0.022, 0.28, 14), m.metal, 0, 0.12, 0.07, 0, "scope");
    part(g, "st.lens", () => CY(0.019, 0.01, 14), m.lens, 0, 0.12, 0.215);
    part(g, "st.bolt", () => B(0.04, 0.012, 0.012), m.steel, -0.04, 0.06, -0.03, 0, "bolt");
    part(g, "st.stock", () => B(0.05, 0.12, 0.32), m.tan, 0, 0.02, -0.25, 0, "stock");
    return { muzzle: [0, 0.06, 0.78], fore: 0.26, top: [0, 0.145, 0.07], under: [0, 0.01, 0.38], stock: [0, 0.02, -0.25], port: [0, 0.08, 0.05], scope: true };
  },
  sniper_heavy(g, m) {
    part(g, "sh.grip", () => B(0.034, 0.1, 0.045), m.poly, 0, -0.005, 0, -0.25);
    part(g, "sh.recv", () => B(0.065, 0.09, 0.42), m.green, 0, 0.055, 0.1);
    part(g, "sh.barrel", () => CY(0.02, 0.72, 12), m.metal, 0, 0.065, 0.66);
    part(g, "sh.brake", () => B(0.05, 0.04, 0.07), m.metal, 0, 0.065, 1.03);
    part(g, "sh.scope", () => CY(0.03, 0.34, 16), m.metal, 0, 0.14, 0.08, 0, "scope");
    part(g, "sh.lens", () => CY(0.026, 0.01, 16), m.lens, 0, 0.14, 0.255);
    part(g, "sh.bolt", () => B(0.05, 0.014, 0.014), m.steel, -0.05, 0.06, -0.06, 0, "bolt");
    part(g, "sh.stock", () => B(0.055, 0.13, 0.34), m.green, 0, 0.02, -0.3, 0, "stock");
    part(g, "sh.legL", () => B(0.012, 0.012, 0.2), m.metal, 0.03, 0.02, 0.55);
    part(g, "sh.legR", () => B(0.012, 0.012, 0.2), m.metal, -0.03, 0.02, 0.55);
    return { muzzle: [0, 0.065, 1.07], fore: 0.26, top: [0, 0.18, 0.08], under: [0, 0.0, 0.5], stock: [0, 0.02, -0.3], port: [0, 0.09, 0.05], scope: true };
  },
  rpg(g, m) {
    part(g, "rp.grip", () => B(0.032, 0.1, 0.045), m.poly, 0, -0.01, 0, -0.2);
    part(g, "rp.tube", () => CY(0.05, 1.0, 14), m.olive, 0, 0.07, 0.15);
    part(g, "rp.front", () => B(0.03, 0.09, 0.04), m.poly, 0, 0.0, 0.26);
    part(g, "rp.sight", () => B(0.03, 0.05, 0.06), m.metal, 0.05, 0.12, 0.2);
    part(g, "rp.rocket", () => new THREE.ConeGeometry(0.045, 0.2, 12).rotateX(Math.PI / 2), m.olive, 0, 0.07, 0.75, 0, "payload");
    return { muzzle: [0, 0.07, 0.68], fore: 0.26, mag: null, port: [0, 0.07, 0.66] };
  },
  flamethrower(g, m) {
    part(g, "f.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "f.body", () => B(0.05, 0.07, 0.3), m.steel, 0, 0.05, 0.1);
    part(g, "f.nozzle", () => CY(0.02, 0.36, 12), m.metal, 0, 0.055, 0.42);
    part(g, "f.tank", () => new THREE.CylinderGeometry(0.06, 0.06, 0.26, 14), m.red, 0, -0.08, 0.12, 0, "mag");
    part(g, "f.pilot", () => new THREE.SphereGeometry(0.014, 8, 6), m.orange, 0, 0.03, 0.6);
    return { muzzle: [0, 0.055, 0.62], fore: 0.25 };
  },
  ricochet(g, m) {
    part(g, "rc.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "rc.body", () => B(0.05, 0.075, 0.44), m.white, 0, 0.05, 0.14);
    part(g, "rc.ring1", () => CY(0.03, 0.02, 14), m.cyan, 0, 0.055, 0.42);
    part(g, "rc.ring2", () => CY(0.03, 0.02, 14), m.cyan, 0, 0.055, 0.5);
    part(g, "rc.mag", () => B(0.035, 0.12, 0.05), m.cyan, 0, -0.05, 0.15, 0, "mag");
    part(g, "rc.stock", () => B(0.04, 0.09, 0.22), m.white, 0, 0.03, -0.2);
    return { muzzle: [0, 0.055, 0.58], fore: 0.26 };
  },
  chicken(g, m) {
    part(g, "ch.grip", () => B(0.032, 0.09, 0.04), m.wood, 0, -0.005, 0, -0.2);
    part(g, "ch.tube", () => CY(0.08, 0.55, 16), m.olive, 0, 0.09, 0.22);
    const p = new THREE.Group(); p.name = "payload"; p.position.set(0, 0.09, 0.5); g.add(p);
    part(p, "ch.head", () => new THREE.SphereGeometry(0.05, 10, 8), m.chicken, 0, 0, 0);
    part(p, "ch.comb", () => B(0.012, 0.04, 0.04), m.comb, 0, 0.05, 0);
    part(p, "ch.beak", () => new THREE.ConeGeometry(0.015, 0.04, 6).rotateX(Math.PI / 2), m.beak, 0, -0.005, 0.05);
    return { muzzle: [0, 0.09, 0.52], fore: 0.25 };
  },
  sausage(g, m) {
    part(g, "sa.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "sa.tube", () => CY(0.05, 0.55, 14), m.red, 0, 0.08, 0.22);
    part(g, "sa.sau", () => new THREE.CapsuleGeometry(0.035, 0.1, 4, 8).rotateX(Math.PI / 2), m.sausage, 0, 0.08, 0.5, 0, "payload");
    return { muzzle: [0, 0.08, 0.52], fore: 0.25 };
  },
  pillow(g, m) {
    part(g, "pi.grip", () => B(0.032, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "pi.tube", () => CY(0.11, 0.55, 16, 0.08), m.tan, 0, 0.11, 0.22);
    part(g, "pi.pil", () => B(0.18, 0.1, 0.1), m.pillow, 0, 0.11, 0.52, 0, "payload");
    return { muzzle: [0, 0.11, 0.55], fore: 0.25 };
  },
  dmr(g, m) {
    part(g, "dm.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "dm.recv", () => B(0.05, 0.08, 0.5), m.tan, 0, 0.05, 0.16);
    part(g, "dm.barrel", () => CY(0.012, 0.34, 10), m.metal, 0, 0.055, 0.58);
    part(g, "dm.mag", () => B(0.035, 0.1, 0.06), m.poly, 0, -0.04, 0.15, 0.1, "mag");
    part(g, "dm.stock", () => B(0.045, 0.11, 0.28), m.tan, 0, 0.03, -0.24, 0, "stock");
    part(g, "dm.scope", () => CY(0.022, 0.22, 12), m.poly, 0, 0.115, 0.12);
    return { muzzle: [0, 0.055, 0.75], fore: 0.26, top: [0, 0.1, 0.12], under: [0, 0.01, 0.42], stock: [0, 0.03, -0.24], scope: true };
  },
  burst(g, m) {
    part(g, "bu.grip", () => B(0.03, 0.09, 0.04), m.poly, 0, -0.005, 0, -0.2);
    part(g, "bu.recv", () => B(0.052, 0.085, 0.4), m.poly, 0, 0.05, 0.12);
    part(g, "bu.guard", () => B(0.05, 0.065, 0.2), m.metal, 0, 0.05, 0.37);
    part(g, "bu.barrel", () => CY(0.011, 0.16, 10), m.metal, 0, 0.055, 0.54);
    part(g, "bu.mag", () => B(0.035, 0.13, 0.06), m.metal, 0, -0.05, 0.14, 0.2, "mag");
    part(g, "bu.stock", () => B(0.045, 0.1, 0.24), m.poly, 0, 0.03, -0.2, 0, "stock");
    part(g, "bu.rail", () => B(0.02, 0.012, 0.3), m.metal, 0, 0.1, 0.15);
    return { muzzle: [0, 0.055, 0.62], fore: 0.24, top: [0, 0.1, 0.1], under: [0, 0.01, 0.4], stock: [0, 0.03, -0.2] };
  },
  doublebarrel(g, m) {
    part(g, "db.grip", () => B(0.03, 0.09, 0.045), m.wood, 0, -0.01, 0, -0.35);
    part(g, "db.recv", () => B(0.06, 0.06, 0.12), m.steel, 0, 0.05, 0.05);
    part(g, "db.b1", () => CY(0.016, 0.5, 10), m.metal, 0.017, 0.06, 0.36);
    part(g, "db.b2", () => CY(0.016, 0.5, 10), m.metal, -0.017, 0.06, 0.36);
    part(g, "db.fore", () => B(0.05, 0.035, 0.18), m.wood, 0, 0.03, 0.25);
    part(g, "db.stock", () => B(0.045, 0.11, 0.3), m.wood, 0, 0.0, -0.22, 0.12, "stock");
    return { muzzle: [0, 0.06, 0.61], fore: 0.25, top: [0, 0.09, 0.05], under: [0, 0.0, 0.3], stock: [0, 0.0, -0.22], port: [0, 0.06, 0.12] };
  },
  crossbow(g, m) {
    part(g, "cb.grip", () => B(0.03, 0.09, 0.045), m.poly, 0, -0.01, 0, -0.2);
    part(g, "cb.body", () => B(0.05, 0.05, 0.6), m.wood, 0, 0.04, 0.2);
    part(g, "cb.bow", () => B(0.6, 0.03, 0.03), m.metal, 0, 0.05, 0.46);
    part(g, "cb.stock", () => B(0.045, 0.1, 0.22), m.wood, 0, 0.02, -0.2, 0, "stock");
    part(g, "cb.bolt", () => CY(0.008, 0.4, 6), m.steel, 0, 0.075, 0.25, 0, "payload");
    return { muzzle: [0, 0.075, 0.5], fore: 0.25, port: [0, 0.075, 0.3] };
  },
  axe(g, m) {
    part(g, "ax.handle", () => B(0.03, 0.03, 0.5), m.wood, 0, 0, 0.14);
    part(g, "ax.head", () => B(0.012, 0.16, 0.1), m.steel, 0, 0.05, 0.36);
    return { muzzle: [0, 0.05, 0.42] };
  },
  machete(g, m) {
    part(g, "mc.handle", () => B(0.028, 0.032, 0.13), m.poly, 0, 0, 0.0);
    part(g, "mc.blade", () => B(0.004, 0.05, 0.4), m.steel, 0, 0.008, 0.26);
    return { muzzle: [0, 0, 0.46] };
  },
  grenadelauncher(g, m) {
    part(g, "gl.grip", () => B(0.03, 0.09, 0.045), m.poly, 0, -0.01, 0, -0.2);
    part(g, "gl.drum", () => CY(0.07, 0.16, 12), m.olive, 0, 0.04, 0.12);
    part(g, "gl.tube", () => CY(0.035, 0.42, 12), m.metal, 0, 0.06, 0.38);
    part(g, "gl.fore", () => B(0.04, 0.06, 0.12), m.poly, 0, 0.0, 0.3);
    part(g, "gl.stock", () => B(0.045, 0.1, 0.22), m.olive, 0, 0.03, -0.2, 0, "stock");
    return { muzzle: [0, 0.06, 0.6], fore: 0.3, port: [0, 0.06, 0.2] };
  },
  knife(g, m) {
    part(g, "kn.handle", () => B(0.026, 0.03, 0.11), m.poly, 0, 0, 0.0);
    part(g, "kn.guard", () => B(0.05, 0.012, 0.012), m.steel, 0, 0, 0.06);
    part(g, "kn.blade", () => B(0.004, 0.032, 0.17), m.steel, 0, 0.004, 0.15);
    return { muzzle: [0, 0, 0.23] };
  },
  bat(g, m) {
    part(g, "bt.handle", () => CY(0.016, 0.3, 10), m.rubber, 0, 0, 0.05);
    part(g, "bt.body", () => CY(0.022, 0.55, 12, 0.038), m.steel, 0, 0, 0.47);
    part(g, "bt.band", () => CY(0.04, 0.03, 12), m.metal, 0, 0, 0.62);
    return { muzzle: [0, 0, 0.75] };
  },
  baton(g, m) {
    part(g, "bn.body", () => CY(0.018, 0.5, 10), m.poly, 0, 0, 0.17);
    part(g, "bn.tip", () => CY(0.021, 0.05, 10), m.cyan, 0, 0, 0.42);
    return { muzzle: [0, 0, 0.45] };
  },
  pan(g, m) {
    part(g, "pn.handle", () => B(0.022, 0.016, 0.22), m.poly, 0, 0, 0.08);
    part(g, "pn.body", () => new THREE.CylinderGeometry(0.13, 0.11, 0.035, 18), m.metal, 0, 0.0, 0.32);
    return { muzzle: [0, 0, 0.45] };
  },
  grenade(g, m) {
    part(g, "gr.body", () => new THREE.SphereGeometry(0.035, 10, 8), m.olive, 0, 0, 0.0);
    part(g, "gr.lever", () => B(0.01, 0.05, 0.012), m.steel, 0, 0.03, -0.02);
    return { muzzle: [0, 0, 0.04] };
  },
  nanmidas(g, m) { // pistolet doré à canon long, gravures sombres
    part(g, "nm.grip", () => B(0.032, 0.11, 0.045), m.darkGold, 0, -0.012, -0.004, -0.3);
    part(g, "nm.frame", () => B(0.036, 0.055, 0.12), m.gold, 0, 0.05, 0.05);
    part(g, "nm.cyl", () => CY(0.026, 0.05, 8), m.darkGold, 0, 0.052, 0.07, 0, "mag");
    part(g, "nm.barrel", () => CY(0.012, 0.3, 10), m.gold, 0, 0.07, 0.25);
    part(g, "nm.rib", () => B(0.012, 0.012, 0.3), m.darkGold, 0, 0.085, 0.25);
    part(g, "nm.gem", () => new THREE.OctahedronGeometry(0.012), m.glowRed, 0, 0.05, 0.11);
    return { muzzle: [0, 0.07, 0.41], top: [0, 0.09, 0.12] };
  },
  uzi(g, m) {
    part(g, "uz.grip", () => B(0.032, 0.12, 0.045), m.poly, 0, -0.02, 0.0, -0.1);
    part(g, "uz.body", () => B(0.045, 0.06, 0.22), m.metal, 0, 0.055, 0.06);
    part(g, "uz.mag", () => B(0.022, 0.14, 0.03), m.metal, 0, -0.1, 0.0, -0.1, "mag");
    part(g, "uz.barrel", () => CY(0.01, 0.05, 8), m.steel, 0, 0.055, 0.195);
    return { muzzle: [0, 0.055, 0.22], top: [0, 0.09, 0.05] };
  },
  minigun(g, m) {
    part(g, "mg.grip", () => B(0.035, 0.1, 0.05), m.poly, 0, -0.03, 0, -0.2);
    part(g, "mg.body", () => B(0.13, 0.13, 0.3), m.metal, 0, 0.05, 0.08);
    part(g, "mg.box", () => B(0.12, 0.14, 0.16), m.olive, 0.11, -0.04, 0.06, 0, "mag");
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(g, "mg.b" + i, () => CY(0.011, 0.5, 6), m.steel, Math.cos(a) * 0.035, 0.05 + Math.sin(a) * 0.035, 0.47); }
    part(g, "mg.ring", () => CY(0.055, 0.03, 12), m.metal, 0, 0.05, 0.62);
    part(g, "mg.handle", () => B(0.03, 0.03, 0.2), m.poly, 0, 0.14, 0.08);
    return { muzzle: [0, 0.05, 0.73], fore: 0.3, top: [0, 0.12, 0.1], under: [0, -0.02, 0.3] };
  },
  smoke(g, m) { part(g, "sm.can", () => CY(0.035, 0.12, 10).rotateX(Math.PI / 2), m.smokeCan, 0, 0, 0); part(g, "sm.top", () => CY(0.037, 0.02, 10).rotateX(Math.PI / 2), m.green, 0, 0.06, 0); return { muzzle: [0, 0, 0.04] }; },
  shock(g, m) { part(g, "sk.ball", () => new THREE.SphereGeometry(0.04, 12, 10), m.shockBlue, 0, 0, 0); part(g, "sk.lever", () => B(0.01, 0.05, 0.012), m.steel, 0, 0.035, -0.02); return { muzzle: [0, 0, 0.04] }; },
  shield_small(g, m) {
    part(g, "ss.flask", () => new THREE.SphereGeometry(0.045, 12, 10), m.blueGlow, 0, 0, 0);
    part(g, "ss.neck", () => CY(0.014, 0.05, 8).rotateX(Math.PI / 2), m.glass, 0, 0.055, 0);
    part(g, "ss.cork", () => CY(0.016, 0.02, 8).rotateX(Math.PI / 2), m.cork, 0, 0.088, 0);
    return {};
  },
  shield_big(g, m) {
    part(g, "sb.jug", () => CY(0.055, 0.16, 12).rotateX(Math.PI / 2), m.blueGlow, 0, 0, 0);
    part(g, "sb.cap", () => CY(0.03, 0.03, 10).rotateX(Math.PI / 2), m.white, 0, 0.095, 0);
    part(g, "sb.label", () => CY(0.057, 0.05, 12).rotateX(Math.PI / 2), m.white, 0, -0.01, 0);
    return {};
  },
  alcohol(g, m) {
    part(g, "al.body", () => CY(0.04, 0.17, 12).rotateX(Math.PI / 2), m.amber, 0, 0, 0);
    part(g, "al.neck", () => CY(0.014, 0.08, 8, 0.03).rotateX(Math.PI / 2), m.amber, 0, 0.12, 0);
    part(g, "al.label", () => CY(0.041, 0.06, 12).rotateX(Math.PI / 2), m.tan, 0, -0.01, 0);
    part(g, "al.cork", () => CY(0.012, 0.02, 8).rotateX(Math.PI / 2), m.cork, 0, 0.165, 0);
    return {};
  },
  apple(g, m) { part(g, "ap.fruit", () => new THREE.SphereGeometry(0.045, 12, 10).scale(1, 0.9, 1), m.apple, 0, 0, 0); part(g, "ap.leaf", () => B(0.025, 0.004, 0.012), m.leaf, 0.01, 0.045, 0); return {}; },
  coffee(g, m) { part(g, "cf.cup", () => CY(0.035, 0.08, 12, 0.03).rotateX(Math.PI / 2), m.cup, 0, 0, 0); part(g, "cf.lid", () => CY(0.037, 0.012, 12).rotateX(Math.PI / 2), m.coffee, 0, 0.045, 0); return {}; },
  vest(g, m) {
    part(g, "vs.front", () => B(0.3, 0.32, 0.05), m.vest, 0, 0, 0.06); part(g, "vs.back", () => B(0.3, 0.32, 0.05), m.vest, 0, 0, -0.06);
    part(g, "vs.plate", () => B(0.2, 0.18, 0.02), m.poly, 0, 0.03, 0.09);
    return {};
  },
  bandage(g, m) { part(g, "bd.roll", () => CY(0.045, 0.1, 14), m.white, 0, 0, 0); return {}; },
  kit(g, m) {
    part(g, "kt.box", () => B(0.2, 0.12, 0.14), m.red, 0, 0, 0);
    part(g, "kt.c1", () => B(0.06, 0.125, 0.02), m.white, 0, 0, 0.071);
    part(g, "kt.c2", () => B(0.02, 0.125, 0.06), m.white, 0, 0, 0.071);
    return {};
  },
};

/** Accessoires visibles des mods (silencieux, lunettes, poignée…). */
function addMods(g, data, mods, m) {
  const mz = data.muzzle ? new THREE.Vector3(...data.muzzle) : null;
  const top = data.top ? new THREE.Vector3(...data.top) : null, under = data.under ? new THREE.Vector3(...data.under) : null;
  for (const id of mods || []) {
    if (id === "silencer" && mz) { part(g, "mod.sil", () => CY(0.019, 0.16, 12), m.metal, mz.x, mz.y, mz.z + 0.08); mz.z += 0.16; }
    if (id === "compensator" && mz) { part(g, "mod.comp", () => CY(0.017, 0.05, 8), m.steel, mz.x, mz.y, mz.z + 0.025); mz.z += 0.05; }
    if (id === "brake" && mz) { part(g, "mod.brake", () => B(0.045, 0.03, 0.06), m.steel, mz.x, mz.y, mz.z + 0.03); mz.z += 0.06; }
    if (id === "flashhider" && mz) { part(g, "mod.fh", () => CY(0.016, 0.06, 6, 0.022), m.metal, mz.x, mz.y, mz.z + 0.03); mz.z += 0.06; }
    if (id === "heavybarrel" && mz) part(g, "mod.hb", () => CY(0.02, 0.2, 10), m.metal, mz.x, mz.y, mz.z - 0.12);
    if (id === "floating" && mz) part(g, "mod.fl", () => CY(0.017, 0.14, 6), m.steel, mz.x, mz.y, mz.z - 0.1);
    if (id === "shortbarrel" && mz) part(g, "mod.sb", () => CY(0.02, 0.03, 10), m.gold, mz.x, mz.y, mz.z - 0.02);
    if (id === "reddot" && top) { part(g, "mod.rd", () => B(0.03, 0.03, 0.045), m.poly, top.x, top.y + 0.015, top.z); part(g, "mod.rdd", () => B(0.006, 0.006, 0.002), m.glowRed, top.x, top.y + 0.02, top.z - 0.023); }
    if (id === "holo" && top) part(g, "mod.holo", () => B(0.035, 0.035, 0.06), m.poly, top.x, top.y + 0.01, top.z);
    if (id === "scope4" && top) part(g, "mod.s4", () => CY(0.026, 0.3, 14), m.poly, top.x, top.y + 0.01, top.z);
    if (id === "scope8" && top) part(g, "mod.s8", () => CY(0.032, 0.38, 14), m.poly, top.x, top.y + 0.015, top.z);
    if (id === "zoom15" && top) part(g, "mod.z15", () => CY(0.016, 0.07, 10), m.steel, top.x, top.y + 0.01, top.z - 0.2);
    if (id === "vgrip" && under) part(g, "mod.vg", () => B(0.025, 0.08, 0.03), m.poly, under.x, under.y - 0.045, under.z);
    if (id === "bipod" && under) { part(g, "mod.bpL", () => B(0.01, 0.01, 0.2), m.steel, 0.025, under.y - 0.01, under.z + 0.08); part(g, "mod.bpR", () => B(0.01, 0.01, 0.2), m.steel, -0.025, under.y - 0.01, under.z + 0.08); }
    if (id === "extmag") { const mg = g.getObjectByName("mag"); if (mg) { mg.scale.y = 1.5; mg.position.y -= 0.025; } }
    if (id === "fastmag") { const mg = g.getObjectByName("mag"); if (mg) { const c = mg.clone(); c.name = ""; c.position.x += 0.04; g.add(c); } }
    if (id === "lighttrigger") part(g, "mod.lt", () => B(0.006, 0.02, 0.012), m.gold, 0, 0.02, 0.035);
    if (id.startsWith("stock_")) {
      const st = g.getObjectByName("stock"); if (st) st.scale.set(id === "stock_heavy" ? 1.3 : 1, id === "stock_heavy" ? 1.25 : id === "stock_light" ? 0.7 : 1.05, id === "stock_light" ? 0.85 : 1);
    }
  }
  if (mz) data.muzzle = mz.toArray();
}

const ANIMATED = new Set(["mag", "pump", "bolt", "payload"]);
const bakeCache = new Map();
/** Fusionne les pièces fixes d'une arme par matière : ~10 meshes → 2 à 4 (beaucoup moins d'appels de dessin). */
function bake(g, key) {
  let baked = bakeCache.get(key);
  const fixed = g.children.filter(o => o.isMesh && !ANIMATED.has(o.name));
  if (!baked) {
    const byMat = new Map();
    for (const o of fixed) {
      o.updateMatrix();
      let geo = o.geometry.clone().applyMatrix4(o.matrix); if (geo.index) geo = geo.toNonIndexed();
      for (const n of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(n)) geo.deleteAttribute(n);
      if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(geo);
    }
    baked = [...byMat].map(([mat, geos]) => ({ mat, geo: geos.length > 1 ? mergeGeometries(geos, false) : geos[0] })).filter(b => b.geo);
    bakeCache.set(key, baked);
  }
  for (const o of fixed) g.remove(o);
  for (const b of baked) { const mesh = new THREE.Mesh(b.geo, b.mat); mesh.castShadow = true; g.add(mesh); }
}

/** Crée le modèle d'un objet, avec les accessoires des mods actifs. */
export function makeItem(kind, mods = []) {
  const m = mats(), g = new THREE.Group(), build = BUILDERS[kind];
  const data = build ? build(g, m) || {} : {};
  addMods(g, data, mods, m);
  bake(g, kind + "|" + mods.join(","));
  g.userData = {
    kind, muzzle: new THREE.Vector3(...(data.muzzle || [0, 0, 0.2])), fore: data.fore ?? null,
    port: data.port ? new THREE.Vector3(...data.port) : null, scope: !!data.scope,
    mag: g.getObjectByName("mag") || null, pump: g.getObjectByName("pump") || null, bolt: g.getObjectByName("bolt") || null, payload: g.getObjectByName("payload") || null,
  };
  for (const k of ["mag", "pump", "bolt", "payload"]) { const o = g.userData[k]; if (o) o.userData.home = o.position.clone(); }
  return g;
}

/** Petites icônes (SVG ou emoji) pour l'inventaire. */
const SVG = {
  pistol: '<svg viewBox="0 0 40 24"><path d="M4 6h30v6H16l-2 9H8l2-9H4z" fill="currentColor"/></svg>',
  rifle: '<svg viewBox="0 0 60 24"><path d="M2 8h10l2-2h30v3h12v3H44v2h-6l-1 8h-5l1-8H22l-3 7h-5l2-7H2z" fill="currentColor"/></svg>',
  shotgun: '<svg viewBox="0 0 60 24"><path d="M2 9h14l3-2h39v3H40v3h-8v-2H20l-4 10h-6l3-9H2z" fill="currentColor"/></svg>',
  sniper: '<svg viewBox="0 0 64 24"><path d="M2 10h12l2-2h46v3H34v2h-6l-2 8h-5l2-8H16l-3 6H8l2-6H2zM22 3h12v4H22z" fill="currentColor"/></svg>',
  smg: '<svg viewBox="0 0 48 24"><path d="M2 7h34v3h8v3H30v8h-5v-8H16l-2 6H9l2-6H2z" fill="currentColor"/></svg>',
  rpg: '<svg viewBox="0 0 64 24"><path d="M2 8h48l10-3v14l-10-3H30v6h-5v-6H16v6h-5v-6H2z" fill="currentColor"/></svg>',
};
export function itemIcon(kind) {
  const map = { pistol: SVG.pistol, pistol_sil: SVG.pistol, revolver: SVG.pistol, charge: SVG.pistol, smg: SVG.smg, smg_sil: SVG.smg, ar: SVG.rifle, ak: SVG.rifle,
    lmg: SVG.rifle, ricochet: SVG.rifle, shotgun: SVG.shotgun, tacshotgun: SVG.shotgun, sniper_tac: SVG.sniper, sniper_heavy: SVG.sniper, rpg: SVG.rpg,
    flamethrower: "🔥", dmr: SVG.sniper, burst: SVG.rifle, doublebarrel: SVG.shotgun, crossbow: "🏹", axe: "🪓", machete: "🗡️", grenadelauncher: SVG.rpg, chicken: "🐔", sausage: "🌭", pillow: "🛏️", knife: "🔪", bat: "🏏", baton: "⚡", pan: "🍳", grenade: "💣", bandage: "🩹", kit: "➕", fists: "✊",
    nanmidas: '<svg viewBox="0 0 40 24"><path d="M2 6h36v5H16l-2 10H8l2-10H2z" fill="#e0b040"/></svg>', uzi: SVG.smg, minigun: SVG.rifle,
    smoke: "💨", shock: "🌀", shield_small: "🧪", shield_big: "🫙", vest: "🦺", alcohol: "🍾", apple: "🍎", coffee: "☕" };
  return map[kind] || "·";
}
