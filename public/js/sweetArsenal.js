// Saison 1 « Ciel de sucre » : modèles 3D des armes, des mêlées, des lancers et des soins sucrés, plus leurs projectiles,
// les objets posés et les icônes. Repère d'un objet tenu : poignée à l'origine, canon vers +Z, haut vers +Y.
// Les pièces opaques finissent dans une seule géométrie (couleurs dans les sommets) : 1 à 3 appels de dessin par objet.
import * as THREE from "three";
import { liquidMaterial, animateLiquid } from "./liquid.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { packSurface, surfaceMat, fuse } from "./surface.js";

const TAU = Math.PI * 2;
const mat = (color, roughness = 0.4, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
let C = null;
const colors = () => C ||= {
  pink: mat(0xff8fc4, 0.32), rose: mat(0xe94f8d, 0.34), turq: mat(0x35c0c8, 0.32), mint: mat(0xa9ecca, 0.4), cream: mat(0xfff1e2, 0.5), white: mat(0xffffff, 0.55),
  gold: mat(0xe3b04b, 0.26, 0.9), brass: mat(0xb98434, 0.34, 0.85), red: mat(0xe0304e, 0.26), leaf: mat(0x3fae62, 0.5), lemon: mat(0xffdd45, 0.28), orange: mat(0xff9f45, 0.32),
  violet: mat(0xa883f0, 0.34), sky: mat(0x7fd0ff, 0.34), syrup: mat(0xb9580f, 0.08, 0.05), honey: mat(0xf0a02c, 0.12), caramel: mat(0xc8752a, 0.16), choco: mat(0x4a2413, 0.24), milk: mat(0x8a4d2a, 0.26),
  biscuit: mat(0xe0a45a, 0.82), wafer: mat(0xc98540, 0.86), toast: mat(0xa8622c, 0.8), licorice: mat(0x1d1420, 0.24, 0.05), wood: mat(0xc98f55, 0.6), darkwood: mat(0x8a5630, 0.62), tea: mat(0xd9a273, 0.22), pearl: mat(0x2a1712, 0.16),
  steel: mat(0xb9c4cf, 0.24, 0.9), dark: mat(0x3a2b3c, 0.6, 0.1), wicker: mat(0xb77b3e, 0.9), rope: mat(0xf0dcb4, 0.9), fluff: mat(0xffb3da, 0.95), fluff2: mat(0xffd3ea, 0.95), ice: mat(0x76cfff, 0.16), ice2: mat(0xff8cc0, 0.18),
};

// ---------- Formes ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ball = (r, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz);
/** Cylindre couché : r1 à l'arrière, r2 à l'avant. */
const rod = (r1, r2, l, seg = 14) => new THREE.CylinderGeometry(r2, r1, l, seg).rotateX(Math.PI / 2);
const can = (r1, r2, h, seg = 16) => new THREE.CylinderGeometry(r2, r1, h, seg);
/** Forme tournée : points [rayon, hauteur] du bas vers le haut. */
const turn = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
const turnZ = (pts, seg = 18) => turn(pts, seg).rotateX(Math.PI / 2);
const hoop = (r, t, seg = 22, arc = TAU) => new THREE.TorusGeometry(r, t, 7, seg, arc);
const pipe = (pts, r, seg = 24, sides = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), seg, r, sides, false);
/** Ruban enroulé autour d'une tige couchée, de z0 à z1. */
const helix = (R, z0, z1, turns, r, phase = 0, sides = 5) => pipe(Array.from({ length: Math.ceil(turns * 9) + 1 }, (_, i, A = Math.ceil(turns * 9)) => { const k = i / A, a = phase + k * turns * TAU; return [Math.cos(a) * R, Math.sin(a) * R, z0 + (z1 - z0) * k]; }), r, Math.ceil(turns * 14), sides);
function outline(w, h, rad) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2, r = Math.min(rad, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
const extrude = (shape, d, bevel = 0.004, curve = 4) => new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curve }).translate(0, 0, -(d - bevel * 2) / 2);
/** Bloc aux arêtes rondes (largeur X, hauteur Y, longueur Z). */
const slab = (w, h, d, rad = 0.012, bevel = 0.004) => extrude(outline(w - bevel * 2, h - bevel * 2, rad), d, bevel);
/** Profil dessiné de côté (points [z, y]) puis épaissi sur X. */
const side = (pts, w, bevel = 0.004) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); return extrude(s, w, bevel).rotateY(-Math.PI / 2); };
const star = (n, r1, r2, d) => { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU, r = i % 2 ? r2 : r1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } return extrude(s, d, 0.004); };
/** Berlingot : bonbon à quatre pointes. */
const berlingot = r => new THREE.TetrahedronGeometry(r, 1).scale(1, 0.8, 1);
/** Volute de crème : étages tordus qui se referment en pointe. */
function swirl(r, h, lobes = 6, twist = 1.1, seg = 42, rows = 16) {
  const g = turn(Array.from({ length: rows + 1 }, (_, i) => { const k = i / rows; return [r * (1 - k) ** 0.52 * (1 - 0.16 * k) * (0.95 + 0.05 * Math.cos(k * 3 * TAU)), h * k]; }), seg), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), q = 1 + 0.075 * Math.cos(lobes * a + (y / h) * twist * TAU); P.setXYZ(i, x * q, y, z * q); }
  g.computeVertexNormals(); return g;
}
const macaronShell = (r, up = 1) => turn(up > 0 ? [[r * 0.98, 0], [r * 1.03, r * 0.08], [r * 0.97, r * 0.14], [r * 0.9, r * 0.36], [r * 0.6, r * 0.5], [0, r * 0.54]] : [[0, -r * 0.54], [r * 0.6, -r * 0.5], [r * 0.9, -r * 0.36], [r * 0.97, -r * 0.14], [r * 1.03, -r * 0.08], [r * 0.98, 0]], 18);

// ---------- Assemblage ----------
const geos = new Map(), keep = (k, f) => { let g = geos.get(k); if (!g) geos.set(k, g = f()); return g; };
/** Crayon : pose des pièces dans g ; chaque géométrie n'est fabriquée qu'une fois par modèle. */
function pen(g, id) {
  let n = 0;
  return (m, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, name = "") => {
    const o = new THREE.Mesh(keep(id + "." + n++, geo), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = !m.transparent; if (name) o.name = name; g.add(o); return o;
  };
}
/** Pièce mobile (chargeur, pompe, rouleau…) : plusieurs matières, un seul dessin. list : [matière, géométrie]. */
function clump(g, id, name, list, x = 0, y = 0, z = 0) {
  const geo = keep(id + ":" + name, () => mergeGeometries(list().map(([m, a]) => { const b = a.index ? a.toNonIndexed() : a; for (const k of Object.keys(b.attributes)) if (!["position", "normal", "uv"].includes(k)) b.deleteAttribute(k); packSurface(b, m); return b; }), false));
  const o = new THREE.Mesh(geo, surfaceMat); o.name = name; o.position.set(x, y, z); o.castShadow = true; g.add(o); return o;
}
const at = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);
/** Poignée galbée commune aux armes à feu. */
const grip = (p, m, h = 0.11) => p(m, () => side([[-0.02, 0.03], [0.026, 0.03], [0.018, -h * 0.55], [0.004, -h], [-0.036, -h + 0.006], [-0.028, -h * 0.45]], 0.034, 0.006));
const trigger = (p, m) => { p(m, () => pipe([[0, 0.012, 0.022], [0, -0.022, 0.03], [0, -0.028, 0.055], [0, 0.012, 0.075]], 0.0035, 12, 5)); p(m, () => pipe([[0, 0.014, 0.046], [0, -0.004, 0.05], [0, -0.016, 0.043]], 0.004, 6, 5)); };
const bow = (p, m, x, y, z, s = 1, ry = 0) => { for (const d of [-1, 1]) p(m, () => ball(0.024 * s, 1.15, 0.75, 0.42, 10, 7), x + Math.cos(ry) * d * 0.026 * s, y, z - Math.sin(ry) * d * 0.026 * s, 0, ry, d * 0.35); p(m, () => ball(0.011 * s, 1, 1, 0.9, 8, 6), x, y, z); };

function cup(p, m, liquid, extra) {
  const look = { color: liquid.color, base: liquid === C.ice ? C.ice2.color : liquid.color };
  animateLiquid(p(liquidMaterial(look), () => can(0.027, 0.038, 0.104, 18), 0, -0.003), 0.033);
  p(m.glassClear, () => turn([[0.029, -0.058], [0.041, 0.052]], 20));
  p(C.white, () => turn([[0, -0.061], [0.03, -0.061], [0.0305, -0.055], [0, -0.055]], 18));
  p(C.white, () => hoop(0.041, 0.0028, 22).rotateX(Math.PI / 2), 0, 0.052, 0);
  extra?.();
}

/** Drone : boule de barbe à papa, petit visage, cadre doré. Les hélices sont à part (elles tournent). */
function droneBody(p) {
  const puffs = [[0, 0, 0, 0.1], [0.07, 0.02, 0.02, 0.07], [-0.07, 0.02, 0.02, 0.07], [0.03, 0.065, -0.02, 0.07], [-0.04, 0.06, 0, 0.066], [0, 0.02, -0.075, 0.075], [0.045, -0.035, -0.03, 0.065], [-0.045, -0.035, -0.02, 0.065], [0, 0.03, 0.055, 0.07]];
  puffs.forEach(([x, y, z, r], i) => p(i % 3 ? C.fluff : C.fluff2, () => ball(r, 1, 0.92, 1, 12, 9), x, y, z));
  for (const s of [-1, 1]) { p(C.licorice, () => ball(0.014, 0.8, 1.25, 0.5, 9, 7), s * 0.034, 0.035, 0.12); p(C.white, () => ball(0.0045, 1, 1, 0.6, 6, 5), s * 0.034 + 0.004, 0.044, 0.126); p(C.rose, () => ball(0.011, 1.2, 0.7, 0.4, 8, 6), s * 0.056, 0.012, 0.112); }
  p(C.licorice, () => hoop(0.012, 0.0025, 10, Math.PI).rotateZ(Math.PI), 0, 0.022, 0.123);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); p(C.gold, () => pipe([[x * 0.06, 0.02, z * 0.06], [x * 0.14, 0.075, z * 0.14], [x * 0.21, 0.07, z * 0.21]], 0.007, 10, 6)); p(C.turq, () => can(0.018, 0.014, 0.034, 10), x * 0.21, 0.08, z * 0.21); p(C.cream, () => hoop(0.082, 0.005, 20).rotateX(Math.PI / 2), x * 0.21, 0.102, z * 0.21); }
  p(C.gold, () => rod(0.02, 0.014, 0.07, 10), 0, -0.075, 0.08); p(C.rose, () => hoop(0.016, 0.005, 12), 0, -0.075, 0.116);
}
const rotors = () => Array.from({ length: 4 }, (_, i) => { const a = Math.PI / 4 + i * Math.PI / 2; return [[C.pink, at(ball(0.075, 1, 0.06, 0.16, 10, 5).rotateY(0.6 + i), Math.cos(a) * 0.21, 0.102, Math.sin(a) * 0.21)], [C.gold, at(ball(0.011, 1, 0.8, 1, 8, 6), Math.cos(a) * 0.21, 0.106, Math.sin(a) * 0.21)]]; }).flat();

const B = {
  // ----- Armes -----
  s1_sirop(g, m) { // flacon de sirop d'érable posé sur un pistolet verseur
    const p = pen(g, "sirop"); grip(p, m.s1Turq); trigger(p, m.gold);
    p(m.s1Pink, () => side([[-0.05, 0.025], [0.13, 0.025], [0.15, 0.045], [0.13, 0.075], [-0.03, 0.075], [-0.055, 0.055]], 0.04, 0.007));
    p(m.s1Cream, () => slab(0.044, 0.012, 0.13, 0.005), 0, 0.05, 0.05);
    p(m.gold, () => turnZ([[0.021, 0], [0.024, 0.012], [0.015, 0.024], [0.013, 0.075], [0.019, 0.095], [0.0195, 0.106], [0.011, 0.107], [0.01, 0.09]], 16), 0, 0.053, 0.135);
    p(C.syrup, () => turn([[0, -0.03], [0.007, -0.024], [0.0085, -0.014], [0.004, 0.004], [0.0015, 0.014]], 10), 0, 0.034, 0.233);
    p(m.gold, () => turn([[0.024, 0], [0.028, 0.006], [0.02, 0.018]], 16), 0, 0.074, 0.035);
    for (const s of [-1, 1]) p(m.s1Cream, () => star(5, 0.013, 0.0055, 0.006), s * 0.021, 0.05, 0.1, 0, Math.PI / 2, 0.3);
    clump(g, "sirop", "mag", () => [[C.syrup, turn([[0, 0], [0.034, 0.003], [0.039, 0.016], [0.038, 0.05], [0.03, 0.068], [0.014, 0.08], [0.0125, 0.096]], 18)], [C.cream, turn([[0.0396, 0.02], [0.0402, 0.022], [0.0396, 0.046], [0.0386, 0.048]], 18)], [C.red, at(ball(0.009, 1, 1.1, 0.35, 8, 6), 0, 0.034, 0.04)], [C.gold, turn([[0.0155, 0.09], [0.017, 0.093], [0.017, 0.108], [0, 0.111]], 14)], [C.syrup, at(hoop(0.012, 0.0045, 12), 0.032, 0.073, 0)]], 0, 0.088, 0.035);
    return { muzzle: [0, 0.053, 0.245], top: [0, 0.2, 0.035], under: [0, 0.02, 0.11] };
  },
  s1_perle(g, m) { // thé aux perles : le gobelet nourrit une grosse paille
    const p = pen(g, "perle"); grip(p, m.s1Pink); trigger(p, m.gold);
    p(m.s1Mint, () => side([[-0.055, 0.028], [0.15, 0.028], [0.16, 0.05], [0.14, 0.078], [-0.045, 0.078], [-0.065, 0.056]], 0.042, 0.007));
    p(m.s1Cream, () => slab(0.018, 0.014, 0.15, 0.005), 0, 0.083, 0.045);
    p(m.s1Turq, () => rod(0.0165, 0.0165, 0.16, 14), 0, 0.056, 0.23); p(C.cream, () => helix(0.0165, 0.155, 0.305, 3, 0.0042), 0, 0.056, 0);
    p(m.gold, () => hoop(0.0185, 0.005, 18), 0, 0.056, 0.31); p(C.pearl, () => ball(0.0125, 1, 1, 1, 10, 8), 0, 0.056, 0.303);
    for (const s of [-1, 1]) p(C.pearl, () => ball(0.009, 0.6, 1, 1, 8, 6), s * 0.022, 0.052, -0.02);
    clump(g, "perle", "mag", () => { const L = [[C.tea, turn([[0, -0.1], [0.022, -0.1], [0.031, -0.03], [0, -0.028]], 16)], [C.cream, turn([[0.0312, -0.03], [0.034, -0.022], [0.033, -0.012], [0.02, 0.004], [0, 0.008]], 16)], [C.white, turn([[0, -0.106], [0.024, -0.106], [0.0245, -0.1], [0, -0.1]], 16)]]; for (let i = 0; i < 9; i++) { const a = i * 2.4; L.push([C.pearl, at(ball(0.0085, 1, 1, 1, 8, 6), Math.cos(a) * 0.0205, -0.088 + (i % 3) * 0.012, Math.sin(a) * 0.0205)]); } return L; }, 0, 0.022, 0.1);
    return { muzzle: [0, 0.056, 0.318] };
  },
  s1_perles(g, m) { // au sol et dans les fiches : la paire croisée
    for (const s of [-1, 1]) { const t = new THREE.Group(); B.s1_perle(t, m); const M = new THREE.Matrix4().makeRotationY(s * 0.42).setPosition(s * -0.055, s * 0.012, 0); for (const o of [...t.children]) { o.applyMatrix4(M); g.add(o); } }
    return { muzzle: [0, 0.056, 0.3] };
  },
  s1_berlingot(g, m) { // fusil d'assaut rayé, chargeur courbe garni de berlingots
    const p = pen(g, "berl"); grip(p, m.s1Turq, 0.12); trigger(p, m.gold);
    p(m.s1Pink, () => side([[-0.1, 0.03], [0.2, 0.03], [0.23, 0.05], [0.23, 0.095], [0.2, 0.108], [-0.08, 0.108], [-0.11, 0.08]], 0.05, 0.008));
    for (let i = 0; i < 4; i++) p(m.s1Cream, () => side([[0, 0], [0.018, 0], [0.04, 0.078], [0.022, 0.078]], 0.0515, 0), 0, 0.03, -0.075 + i * 0.036);
    p(m.s1Turq, () => rod(0.031, 0.027, 0.2, 12), 0, 0.07, 0.33); p(m.s1Cream, () => helix(0.0295, 0.235, 0.425, 3.5, 0.0052), 0, 0.07, 0);
    p(m.gold, () => rod(0.011, 0.011, 0.14, 12), 0, 0.072, 0.49);
    p(m.gold, () => turnZ([[0.012, 0], [0.02, 0.008], [0.017, 0.022], [0.021, 0.036], [0.013, 0.052], [0.008, 0.05]], 14), 0, 0.072, 0.545);
    p(m.gold, () => pipe([[0, 0.085, -0.1], [0, 0.088, -0.22], [0, 0.06, -0.29], [0, -0.01, -0.3], [0, 0.0, -0.24], [0, 0.04, -0.1]], 0.008, 26, 7)); p(m.s1Cream, () => slab(0.036, 0.11, 0.03, 0.012), 0, 0.035, -0.305);
    p(m.gold, () => slab(0.02, 0.012, 0.24, 0.004), 0, 0.114, 0.06); p(m.s1Pink, () => hoop(0.016, 0.0045, 16), 0, 0.136, -0.03); p(m.gold, () => rod(0.004, 0.002, 0.012, 6), 0, 0.12, 0.4, -Math.PI / 2);
    [C.lemon, C.rose, C.mint].forEach((c, i) => p(c, () => berlingot(0.014), 0.026, 0.072, 0.09 + i * 0.03, i, 0.5, 0));
    clump(g, "berl", "mag", () => { const L = [[C.cream, side([[-0.026, 0.02], [0.03, 0.02], [0.034, -0.05], [0.056, -0.115], [0.004, -0.13], [-0.022, -0.06]], 0.034, 0.006)], [C.gold, side([[0.0, -0.122], [0.06, -0.106], [0.063, -0.122], [0.002, -0.14]], 0.04, 0.004)]]; [C.rose, C.turq, C.lemon, C.violet].forEach((c, i) => { for (const s of [-1, 1]) L.push([c, at(berlingot(0.0135).rotateY(i), s * 0.018, -0.01 - i * 0.027, 0.004 + i * i * 0.0028)]); }); return L; }, 0, 0.03, 0.1);
    return { muzzle: [0, 0.072, 0.6], fore: 0.33, top: [0, 0.12, 0.04], under: [0, 0.035, 0.37], port: [0.03, 0.08, 0.08] };
  },
  s1_macaron(g, m) { // deux coques géantes, un tube de macarons empilés, la pompe est elle-même une pile
    const p = pen(g, "maca"); grip(p, m.s1Cream, 0.11); trigger(p, m.gold);
    p(m.s1Turq, () => side([[-0.12, 0.03], [0.17, 0.028], [0.19, 0.055], [0.17, 0.1], [-0.08, 0.1], [-0.13, 0.075]], 0.046, 0.008));
    for (const s of [-1, 1]) { p(C.pink, () => macaronShell(0.05).rotateZ(-Math.PI / 2 * s), s * 0.034, 0.066, 0.03); p(C.cream, () => can(0.047, 0.047, 0.014, 18).rotateZ(Math.PI / 2), s * 0.028, 0.066, 0.03); }
    p(m.gold, () => rod(0.017, 0.017, 0.46, 14), 0, 0.085, 0.4); p(m.gold, () => turnZ([[0.018, 0], [0.027, 0.014], [0.03, 0.03], [0.021, 0.031]], 16), 0, 0.085, 0.61);
    [C.rose, C.mint, C.lemon, C.violet, C.pink, C.turq].forEach((c, i) => { p(c, () => turnZ([[0, -0.024], [0.016, -0.022], [0.0205, -0.012], [0.021, -0.006]], 14), 0, 0.044, 0.235 + i * 0.05); p(C.cream, () => rod(0.0175, 0.0175, 0.012, 14), 0, 0.044, 0.235 + i * 0.05); p(c, () => turnZ([[0.021, 0.006], [0.0205, 0.012], [0.016, 0.022], [0, 0.024]], 14), 0, 0.044, 0.235 + i * 0.05); });
    p(m.gold, () => hoop(0.024, 0.005, 16), 0, 0.044, 0.52); p(m.gold, () => pipe([[0, 0.02, 0.53], [0, 0.06, 0.535], [0, 0.1, 0.53]], 0.006, 8, 6));
    p(m.s1Cream, () => side([[-0.1, 0.085], [-0.3, 0.06], [-0.32, 0.05], [-0.32, -0.05], [-0.28, -0.05], [-0.1, 0.03]], 0.038, 0.01)); p(m.s1Pink, () => slab(0.044, 0.12, 0.022, 0.014), 0, 0.005, -0.328);
    clump(g, "maca", "pump", () => [[C.rose, turnZ([[0.02, -0.055], [0.036, -0.05], [0.042, -0.035], [0.042, -0.012]], 18)], [C.cream, rod(0.037, 0.037, 0.026, 18)], [C.rose, turnZ([[0.042, 0.012], [0.042, 0.035], [0.036, 0.05], [0.02, 0.055]], 18)]], 0, 0.047, 0.33);
    return { muzzle: [0, 0.085, 0.645], fore: 0.33, top: [0, 0.11, 0.03], port: [0.03, 0.05, 0.12] };
  },
  s1_reglisse(g, m) { // six torsades de réglisse autour d'un axe doré, rouleau de ruban en réserve
    const p = pen(g, "regl"); grip(p, m.s1Pink, 0.12); trigger(p, m.gold);
    p(m.s1Turq, () => side([[-0.14, 0.02], [0.12, 0.02], [0.15, 0.05], [0.15, 0.13], [0.1, 0.15], [-0.1, 0.15], [-0.15, 0.11]], 0.085, 0.012));
    p(m.gold, () => turnZ([[0.05, 0], [0.074, 0.01], [0.076, 0.03], [0.066, 0.05]], 22), 0, 0.085, 0.145);
    p(m.gold, () => pipe([[0, 0.15, -0.08], [0, 0.215, -0.06], [0, 0.222, 0.06], [0, 0.15, 0.1]], 0.009, 18, 7)); p(m.s1Pink, () => rod(0.016, 0.016, 0.09, 12), 0, 0.222, 0.0);
    for (const s of [-1, 1]) p(m.s1Cream, () => star(6, 0.032, 0.02, 0.008), s * 0.046, 0.09, -0.02, 0, Math.PI / 2, 0);
    p(m.s1Cream, () => side([[-0.15, 0.1], [-0.27, 0.09], [-0.29, 0.02], [-0.25, 0.0], [-0.14, 0.04]], 0.05, 0.012));
    clump(g, "regl", "spin", () => { const L = [[C.gold, rod(0.013, 0.013, 0.5, 10)], [C.gold, turnZ([[0, 0.235], [0.056, 0.236], [0.06, 0.243], [0.06, 0.262], [0.05, 0.27], [0, 0.262]], 20)], [C.rose, turnZ([[0.057, -0.02], [0.062, -0.015], [0.062, 0.015], [0.057, 0.02]], 20)]]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 0.041, y = Math.sin(a) * 0.041; L.push([C.licorice, at(rod(0.0115, 0.0115, 0.53, 9), x, y, 0.01)], [i % 2 ? C.rose : C.licorice, at(helix(0.0105, -0.24, 0.23, 4.5, 0.0048, i, 4), x, y, 0)]); } return L; }, 0, 0.085, 0.4);
    clump(g, "regl", "mag", () => { const L = [[C.cream, at(can(0.078, 0.078, 0.012, 22).rotateZ(Math.PI / 2), -0.034)], [C.cream, at(can(0.078, 0.078, 0.012, 22).rotateZ(Math.PI / 2), 0.034)], [C.gold, can(0.016, 0.016, 0.094, 10).rotateZ(Math.PI / 2)]]; for (let i = 0; i < 4; i++) L.push([i % 2 ? C.rose : C.licorice, hoop(0.026 + i * 0.013, 0.0085, 22).scale(1, 1, 2.6).rotateY(Math.PI / 2)]); return L; }, -0.005, -0.055, 0.04);
    return { muzzle: [0, 0.126, 0.68], fore: 0.17, top: [0, 0.235, 0] };
  },
  s1_filsucre(g, m) { // fusil de précision : canon pris dans un cocon de sucre filé
    const p = pen(g, "fil"); grip(p, m.s1Mint, 0.115); trigger(p, m.gold);
    p(m.s1Cream, () => side([[-0.12, 0.028], [0.2, 0.028], [0.3, 0.05], [0.3, 0.078], [0.16, 0.098], [-0.1, 0.098], [-0.14, 0.07]], 0.042, 0.009));
    p(m.gold, () => rod(0.0135, 0.0105, 0.62, 12), 0, 0.074, 0.56);
    [C.pink, C.fluff2, C.sky].forEach((c, i) => p(c, () => helix(0.019 - i * 0.002, 0.3, 0.76, 7 + i * 2, 0.0026, i * 2.1, 4), 0, 0.074, 0));
    p(C.fluff, () => turnZ([[0.012, 0], [0.034, 0.03], [0.04, 0.075], [0.03, 0.13], [0.015, 0.18]], 16), 0, 0.074, 0.285);
    p(m.gold, () => star(8, 0.027, 0.014, 0.014), 0, 0.074, 0.875); p(C.rose, () => new THREE.OctahedronGeometry(0.014).scale(1, 1, 1.5), 0, 0.103, 0.8); p(m.gold, () => rod(0.014, 0.012, 0.03, 12), 0, 0.074, 0.89);
    p(m.s1Turq, () => rod(0.0175, 0.0175, 0.2, 16), 0, 0.142, 0.05); p(m.gold, () => turnZ([[0.0175, 0], [0.027, 0.02], [0.027, 0.05], [0.022, 0.051]], 18), 0, 0.142, 0.145); p(m.gold, () => turnZ([[0.019, -0.045], [0.023, -0.044], [0.023, -0.01], [0.0175, 0]], 18), 0, 0.142, -0.045);
    p(C.sky, () => ball(0.0215, 1, 1, 0.25, 14, 8), 0, 0.142, 0.19); p(C.rose, () => can(0.011, 0.011, 0.016, 12), 0, 0.164, 0.05); for (const z of [0.0, 0.1]) p(m.gold, () => slab(0.016, 0.04, 0.018, 0.004), 0, 0.112, z);
    p(m.s1Pink, () => side([[-0.12, 0.09], [-0.24, 0.085], [-0.35, 0.095], [-0.37, 0.07], [-0.37, -0.035], [-0.33, -0.04], [-0.22, 0.012], [-0.12, 0.03]], 0.036, 0.01)); p(m.gold, () => slab(0.042, 0.13, 0.016, 0.014), 0, 0.028, -0.378); p(m.s1Cream, () => side([[-0.33, 0.1], [-0.18, 0.098], [-0.19, 0.115], [-0.31, 0.118]], 0.03, 0.006));
    p(m.gold, () => pipe([[0.02, 0.08, -0.02], [0.05, 0.078, -0.03], [0.062, 0.062, -0.04]], 0.005, 8, 6)); p(C.rose, () => ball(0.011, 1, 1, 1, 10, 8), 0.064, 0.058, -0.042);
    clump(g, "fil", "mag", () => [[C.turq, slab(0.028, 0.075, 0.062, 0.008)], [C.gold, at(slab(0.033, 0.012, 0.068, 0.004), 0, -0.038, 0)], [C.white, at(slab(0.0295, 0.03, 0.04, 0.008), 0, 0.006, 0)]], 0, 0.0, 0.1);
    return { muzzle: [0, 0.074, 0.91], fore: 0.27, scope: true, top: [0, 0.165, 0.05], under: [0, 0.03, 0.3] };
  },
  s1_montgolfiere(g, m) { // nacelle d'osier en guise de canon, la prochaine montgolfière dépasse
    const p = pen(g, "mont"); grip(p, m.s1Turq, 0.12); trigger(p, m.gold);
    p(C.wicker, () => rod(0.066, 0.072, 0.42, 18), 0, 0.09, 0.12);
    for (let i = 0; i < 7; i++) p(i % 2 ? C.wood : C.darkwood, () => hoop(0.0705 + i * 0.0009, 0.0075, 20), 0, 0.09, -0.07 + i * 0.062);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p(C.wood, () => rod(0.005, 0.005, 0.42, 5), Math.cos(a) * 0.071, 0.09 + Math.sin(a) * 0.071, 0.12); }
    p(m.gold, () => turnZ([[0.072, 0], [0.086, 0.008], [0.09, 0.024], [0.079, 0.032], [0.07, 0.02]], 22), 0, 0.09, 0.32); p(m.gold, () => turnZ([[0, -0.07], [0.02, -0.066], [0.03, -0.03], [0.066, 0]], 18), 0, 0.09, -0.09);
    p(C.dark, () => rod(0.02, 0.026, 0.03, 12), 0, 0.09, -0.165); p(C.rose, () => pipe([[0.03, 0.06, -0.12], [0.07, 0.0, -0.1], [0.05, -0.04, 0.02], [0.03, 0.02, 0.06]], 0.008, 18, 6));
    p(m.s1Cream, () => side([[-0.14, 0.09], [-0.3, 0.07], [-0.31, -0.04], [-0.27, -0.04], [-0.12, 0.045]], 0.036, 0.01));
    p(m.s1Pink, () => rod(0.02, 0.02, 0.1, 12), 0, 0.005, 0.21, Math.PI / 2 - 0.2); for (const s of [-1, 1]) p(C.rope, () => ball(0.02, 0.9, 1.2, 0.9, 9, 7), s * 0.082, 0.05, 0.2);
    p(m.gold, () => hoop(0.024, 0.004, 18), 0, 0.186, 0.06); p(m.gold, () => rod(0.003, 0.003, 0.05, 5), 0, 0.17, 0.06, Math.PI / 2);
    clump(g, "mont", "payload", () => balloonParts(0.062, 12).map(([c, q]) => [c, q.rotateX(Math.PI / 2)]), 0, 0.09, 0.345);
    return { muzzle: [0, 0.09, 0.42], fore: 0.22, top: [0, 0.17, 0.05] };
  },
  s1_arcenciel(g, m) { // cinq brins d'arc-en-ciel ; la main droite tient la corde, la gauche la poignée
    const p = pen(g, "arc"), R = [C.red, C.orange, C.lemon, C.leaf, C.sky, C.violet];
    R.forEach((c, i) => { const x = (i - 2.5) * 0.0085; for (const s of [-1, 1]) p(c, () => pipe([[x, s * 0.035, 0.44], [x, s * 0.16, 0.47], [x, s * 0.34, 0.42], [x * 0.7, s * 0.5, 0.29], [x * 0.35, s * 0.58, 0.26]], 0.0062, 18, 6)); });
    p(m.s1Pink, () => slab(0.034, 0.13, 0.034, 0.012), 0, 0, 0.44); for (let i = 0; i < 4; i++) p(m.s1Cream, () => slab(0.036, 0.008, 0.036, 0.012), 0, -0.042 + i * 0.028, 0.44);
    for (const s of [-1, 1]) { p(m.gold, () => turn([[0.018, -0.012], [0.032, 0], [0.032, 0.01], [0.02, 0.022]], 16), 0, s * 0.074, 0.443, 0, 0, s < 0 ? Math.PI : 0); p(m.gold, () => ball(0.015, 1, 1, 1, 10, 8), 0, s * 0.585, 0.255); p(C.fluff2, () => ball(0.024, 1.25, 0.8, 1, 10, 8), 0, s * 0.62, 0.262); p(C.white, () => rod(0.0022, 0.0022, Math.hypot(0.58, 0.245), 5), 0, s * 0.29, 0.1325, -Math.atan2(s * 0.58, 0.245)); }
    clump(g, "arc", "payload", () => arrowParts(0.56), 0, 0.004, 0.3);
    return { muzzle: [0, 0.004, 0.6], fore: 0.44 };
  },
  s1_chocolat(g, m) { // fontaine à trois étages sur un pistolet de pâtissier
    const p = pen(g, "choc"); grip(p, m.s1Cream, 0.115); trigger(p, m.gold);
    p(C.milk, () => side([[-0.13, 0.025], [0.17, 0.025], [0.2, 0.05], [0.18, 0.085], [-0.1, 0.09], [-0.14, 0.065]], 0.058, 0.01)); for (let i = 0; i < 5; i++) p(C.choco, () => slab(0.0605, 0.034, 0.04, 0.005), 0, 0.056, -0.08 + i * 0.052);
    p(m.gold, () => rod(0.018, 0.014, 0.26, 14), 0, 0.058, 0.32); for (const z of [0.23, 0.3, 0.37]) p(m.gold, () => hoop(0.02, 0.0055, 16), 0, 0.058, z);
    p(m.gold, () => turnZ([[0.014, 0], [0.034, 0.025], [0.04, 0.05], [0.034, 0.053], [0.022, 0.035]], 18), 0, 0.058, 0.44); p(C.choco, () => ball(0.027, 1, 1, 0.45, 12, 8), 0, 0.058, 0.482); p(C.choco, () => turn([[0, -0.036], [0.008, -0.028], [0.009, -0.016], [0.004, 0.008]], 9), 0, 0.022, 0.482);
    p(C.choco, () => pipe([[-0.03, 0.1, 0.03], [-0.075, 0.08, 0.12], [-0.06, 0.05, 0.22], [-0.014, 0.056, 0.26]], 0.0095, 20, 7));
    p(m.s1Pink, () => side([[-0.12, 0.085], [-0.27, 0.07], [-0.28, -0.03], [-0.24, -0.03], [-0.11, 0.035]], 0.04, 0.011)); p(m.gold, () => turn([[0.03, 0], [0.036, 0.006], [0.026, 0.016]], 16), 0, 0.09, 0.02);
    clump(g, "choc", "mag", () => { const L = [[C.gold, can(0.007, 0.007, 0.19, 8).translate(0, 0.09, 0)], [C.gold, at(ball(0.012, 1, 1.4, 1, 10, 8), 0, 0.195, 0)]]; [[0.062, 0.014], [0.045, 0.078], [0.029, 0.132]].forEach(([r, y]) => { L.push([C.gold, at(turn([[0.008, -0.008], [r * 0.7, 0], [r, 0.014], [r * 0.93, 0.016], [0.008, 0.008]], 20), 0, y, 0)], [C.choco, at(turn([[0, 0.03], [r * 0.5, 0.024], [r * 0.98, 0.017], [r * 1.04, 0.002], [r * 0.99, 0.0]].reverse(), 20), 0, y, 0)]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r * 40; L.push([C.choco, at(ball(0.0072, 0.8, 1.5 + (i % 3) * 0.7, 0.8, 7, 6), Math.cos(a) * r, y - 0.004 - (i % 3) * 0.004, Math.sin(a) * r)]); } }); L.push([C.red, at(ball(0.012, 1, 1.1, 1, 9, 7), 0.04, 0.036, 0.022)]); return L; }, 0, 0.1, 0.02);
    return { muzzle: [0, 0.058, 0.5], fore: 0.3 };
  },
  s1_drone(g) { // tenu par le dessous, prêt à décoller
    const t = new THREE.Group(), p = pen(t, "dro"); droneBody(p); clump(t, "dro", "spin", rotors); const M = new THREE.Matrix4().makeScale(0.8, 0.8, 0.8).setPosition(0, 0.09, 0.06);
    for (const o of [...t.children]) { o.applyMatrix4(M); g.add(o); } return { muzzle: [0, 0.06, 0.2] };
  },

  // ----- Corps-à-corps -----
  s1_sucredorge(g) {
    const p = pen(g, "canne"), P = [[0, 0, -0.2], [0, 0, 0.1], [0, 0, 0.45], [0, 0, 0.72], [0, 0.03, 0.84], [0, 0.12, 0.9], [0, 0.21, 0.86], [0, 0.235, 0.77], [0, 0.215, 0.7]];
    p(C.cream, () => pipe(P, 0.026, 44, 12)); p(C.cream, () => ball(0.026, 1, 1, 1, 12, 8), 0, 0, -0.2); p(C.cream, () => ball(0.026, 1, 1, 1, 12, 8), 0, 0.215, 0.7);
    const wrap = (R, turns, r, phase) => { const c = new THREE.CatmullRomCurve3(P.map(q => V3(...q))), n = 150, F = c.computeFrenetFrames(n), pts = []; for (let i = 0; i <= n; i++) { const a = phase + i / n * turns * TAU, o = c.getPointAt(i / n); o.addScaledVector(F.normals[i], Math.cos(a) * R).addScaledVector(F.binormals[i], Math.sin(a) * R); pts.push([o.x, o.y, o.z]); } return pipe(pts, r, 210, 5); };
    p(C.red, () => wrap(0.0215, 9, 0.0108, 0)); p(C.turq, () => wrap(0.0238, 9, 0.0042, 2.4));
    p(C.gold, () => hoop(0.028, 0.006, 16), 0, 0, 0.14); bow(p, C.rose, 0, 0.034, 0.14, 1.6); p(C.gold, () => hoop(0.028, 0.005, 16), 0, 0, -0.17);
    return { muzzle: [0, 0.2, 0.9] };
  },
  s1_rouleau(g, m) {
    const p = pen(g, "roul");
    p(C.rose, () => turnZ([[0, -0.085], [0.015, -0.082], [0.02, -0.06], [0.014, -0.02], [0.018, 0.03], [0.012, 0.07]], 14)); p(m.gold, () => turnZ([[0.012, 0], [0.03, 0.004], [0.03, 0.014], [0.012, 0.018]], 18), 0, 0, 0.066);
    p(C.wood, () => turnZ([[0, 0], [0.036, 0.001], [0.043, 0.008], [0.044, 0.04], [0.044, 0.25], [0.043, 0.282], [0.036, 0.29], [0, 0.291]], 22), 0, 0, 0.084);
    for (const z of [0.12, 0.336]) p(C.darkwood, () => hoop(0.0436, 0.0028, 22), 0, 0, z);
    for (let i = 0; i < 5; i++) for (const s of [0, 1, 2]) { const a = s / 3 * TAU + i * 0.55; p(C.pink, () => at(star(5, 0.012, 0.006, 0.006).rotateY(Math.PI / 2), 0.0435).rotateZ(a), 0, 0, 0.15 + i * 0.042); }
    p(C.white, () => at(ball(0.05, 0.35, 0.95, 1.5, 10, 8), 0.026, 0.008, 0), 0, 0, 0.29); p(C.white, () => at(ball(0.04, 0.35, 0.8, 1.1, 10, 8), -0.034, 0.012, 0), 0, 0, 0.17);
    p(m.gold, () => turnZ([[0.012, 0], [0.03, 0.004], [0.03, 0.014], [0.012, 0.018]], 18), 0, 0, 0.372); p(C.rose, () => turnZ([[0.012, 0], [0.018, 0.02], [0.02, 0.05], [0.014, 0.068], [0, 0.072]], 14), 0, 0, 0.388);
    return { muzzle: [0, 0, 0.46] };
  },
  s1_sucette(g) {
    const p = pen(g, "suce"), disc = () => turn([[0, -0.034], [0.16, -0.034], [0.196, -0.02], [0.204, 0], [0.196, 0.02], [0.16, 0.034], [0, 0.034]], 34).rotateZ(Math.PI / 2);
    p(C.white, () => rod(0.0165, 0.0165, 0.86, 12), 0, 0, 0.2); p(C.pink, () => helix(0.0165, -0.21, 0.52, 9, 0.0045)); p(C.gold, () => turnZ([[0, -0.03], [0.02, -0.024], [0.024, 0], [0.018, 0.014]], 14), 0, 0, -0.225);
    p(C.pink, disc, 0, 0, 0.79);
    const spiral = (r0, phase, r) => pipe(Array.from({ length: 64 }, (_, i) => { const k = i / 63, a = phase + k * 2.35 * TAU, q = r0 + k * (0.185 - r0); return [0, Math.sin(a) * q, Math.cos(a) * q]; }), r, 96, 6).scale(1.35, 1, 1);
    for (const s of [-1, 1]) [[C.cream, 0, 0.0125], [C.turq, TAU / 3, 0.0105], [C.lemon, TAU * 2 / 3, 0.0085]].forEach(([c, a, r]) => p(c, () => spiral(0.012, a, r), s * 0.032, 0, 0.79));
    p(C.rose, () => hoop(0.2, 0.011, 40).rotateY(Math.PI / 2), 0, 0, 0.79); p(C.gold, () => hoop(0.021, 0.007, 16), 0, 0, 0.56); bow(p, C.rose, 0, 0.03, 0.555, 2.3); bow(p, C.rose, 0, -0.03, 0.555, 2.3);
    return { muzzle: [0, 0, 0.98] };
  },
  s1_helice(g) {
    const p = pen(g, "heli");
    p(C.darkwood, () => turnZ([[0, -0.24], [0.02, -0.235], [0.024, -0.2], [0.018, -0.1], [0.018, 0.1], [0.022, 0.3], [0.02, 0.5]], 14)); p(C.turq, () => helix(0.0185, -0.18, 0.1, 9, 0.0052)); p(C.gold, () => hoop(0.024, 0.006, 16), 0, 0, 0.13);
    p(C.gold, () => rod(0.034, 0.042, 0.07, 18), 0, 0, 0.53); for (let i = 0; i < 6; i++) p(C.brass, () => ball(0.006, 1, 1, 1, 6, 5), Math.cos(i / 6 * TAU) * 0.041, Math.sin(i / 6 * TAU) * 0.041, 0.535);
    clump(g, "heli", "spin", () => { const L = [[C.rose, turnZ([[0.05, -0.005], [0.052, 0.012], [0.042, 0.045], [0.02, 0.075], [0, 0.084]], 20)], [C.cream, turnZ([[0.0525, 0.004], [0.054, 0.01], [0.052, 0.017]], 20)]];
      const blade = (y0, y1, w0, w1, tip) => { const q = new THREE.CylinderGeometry(w1, w0, y1 - y0, 12, 4).scale(1, 1, 0.2).translate(0, (y0 + y1) / 2, 0), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = 0.75 - 1.1 * Math.min(1, y / 0.46), x = P.getX(i), z = P.getZ(i); P.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); } q.computeVertexNormals(); return q; };
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; L.push([C.wood, blade(0.03, 0.2, 0.028, 0.055).rotateZ(a)], [C.darkwood, blade(0.2, 0.215, 0.055, 0.056).rotateZ(a)], [C.wood, blade(0.215, 0.35, 0.056, 0.05).rotateZ(a)], [C.pink, blade(0.35, 0.385, 0.05, 0.046).rotateZ(a)], [C.cream, blade(0.385, 0.41, 0.046, 0.041).rotateZ(a)], [C.pink, blade(0.41, 0.455, 0.041, 0.016).rotateZ(a)]); } return L; }, 0, 0, 0.575);
    return { muzzle: [0, 0.3, 0.6] };
  },

  // ----- Lancers -----
  s1_meringue(g) { const p = pen(g, "meri"); p(C.pink, () => turn([[0, -0.052], [0.046, -0.052], [0.05, -0.046], [0.044, -0.04]], 16)); p(C.white, () => swirl(0.06, 0.1, 7, 1.3), 0, -0.045, 0); [C.rose, C.turq, C.lemon, C.mint, C.rose, C.turq].forEach((c, i) => p(c, () => ball(0.0062, 1, 1, 1, 7, 5), Math.cos(i * 2.1) * (0.0585 - i * 0.0035), -0.022 + i * 0.013, Math.sin(i * 2.1) * (0.055 - i * 0.004))); p(C.gold, () => hoop(0.049, 0.0035, 18).rotateX(Math.PI / 2), 0, -0.047, 0); return {}; },
  s1_caramel(g) { const p = pen(g, "cara"); p(C.caramel, () => slab(0.078, 0.062, 0.062, 0.016, 0.008)); p(C.gold, () => slab(0.05, 0.066, 0.066, 0.014, 0.006)); p(C.cream, () => ball(0.014, 1, 0.75, 0.3, 10, 7), 0, 0, 0.034); for (const s of [-1, 1]) { p(C.gold, () => can(0.012, 0.012, 0.014, 10).rotateZ(Math.PI / 2), s * 0.043, 0, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p(C.gold, () => new THREE.ConeGeometry(0.017, 0.042, 5).scale(1, 1, 0.3).rotateZ(s * Math.PI / 2), s * 0.066, Math.cos(a) * 0.012, Math.sin(a) * 0.012, a, 0, 0); } } p(C.caramel, () => ball(0.012, 1, 1.7, 0.8, 9, 7), 0.026, -0.036, 0.018); p(C.caramel, () => ball(0.009, 1, 1.5, 0.8, 9, 7), -0.02, -0.036, 0.02); return {}; },
  s1_soda(g, m) { const p = pen(g, "soda"); p(C.rose, () => turn([[0, -0.085], [0.034, -0.085], [0.038, -0.076], [0.037, -0.03], [0.031, -0.008], [0.037, 0.016], [0.032, 0.036], [0.017, 0.058]], 18)); p(m.glassClear, () => turn([[0.04, -0.086], [0.0405, -0.03], [0.034, -0.008], [0.0405, 0.018], [0.035, 0.04], [0.0165, 0.066], [0.0145, 0.092]], 18)); p(C.cream, () => turn([[0.0412, -0.066], [0.042, -0.064], [0.0418, -0.038], [0.041, -0.036]], 18)); p(C.turq, () => star(5, 0.013, 0.006, 0.004), 0, -0.051, 0.042); p(C.gold, () => turn([[0.0165, 0.086], [0.019, 0.09], [0.0175, 0.103], [0, 0.106]], 12)); for (let i = 0; i < 9; i++) p(C.white, () => ball(0.0032 + (i % 3) * 0.0012, 1, 1, 1, 6, 5), Math.cos(i * 2.4) * 0.037, -0.02 + i * 0.006, Math.sin(i * 2.4) * 0.036); p(C.white, () => pipe([[0, 0.055, 0], [0, 0.1, 0]], 0.012, 2, 10)); return {}; },
  s1_nuee(g, m) { const p = pen(g, "nuee"); p(m.s1Turq, () => turn([[0, -0.08], [0.034, -0.08], [0.038, -0.074], [0.038, 0.02], [0.034, 0.028], [0, 0.03]], 18)); for (const y of [-0.06, 0.005]) p(m.gold, () => hoop(0.0385, 0.004, 20).rotateX(Math.PI / 2), 0, y, 0); p(C.cream, () => turn([[0.0388, -0.048], [0.0394, -0.046], [0.0394, -0.012], [0.0388, -0.01]], 18)); p(C.pink, () => ball(0.013, 1.3, 0.9, 0.3, 9, 6), 0, -0.03, 0.039); [[0, 0.052, 0, 0.034], [0.02, 0.045, 0.012, 0.024], [-0.021, 0.046, 0.006, 0.025], [0, 0.044, -0.02, 0.026], [0.006, 0.076, 0.004, 0.022]].forEach(([x, y, z, r], i) => p(i % 2 ? C.fluff2 : C.fluff, () => ball(r, 1, 0.9, 1, 10, 8), x, y, z)); p(m.gold, () => hoop(0.014, 0.003, 14), 0.046, 0.03, 0, 0, Math.PI / 2, 0); return {}; },
  s1_petards(g) { const p = pen(g, "peta"), K = [C.rose, C.turq, C.lemon, C.violet, C.orange, C.mint, C.pink]; K.forEach((c, i) => { const a = i / 6 * TAU, r = i === 6 ? 0 : 0.028, x = Math.cos(a) * r, z = Math.sin(a) * r, h = i % 2 * 0.008; p(c, () => can(0.013, 0.013, 0.095, 10), x, h, z); for (const y of [-0.046, 0.046]) p(C.cream, () => can(0.0136, 0.0136, 0.007, 10), x, y + h, z); p(C.rope, () => pipe([[x, 0.05 + h, z], [x * 0.6, 0.075, z * 0.6 + 0.004], [x * 0.2, 0.092, z * 0.2]], 0.0022, 8, 4)); }); p(C.gold, () => hoop(0.0415, 0.0055, 22).rotateX(Math.PI / 2)); bow(p, C.rose, 0, 0, 0.045, 0.8); p(C.orange, () => ball(0.006, 1, 1.4, 1, 7, 5), 0, 0.098, 0); return {}; },
  s1_leurre(g) { const p = pen(g, "leur"); p(C.pink, () => ball(0.054, 1.05, 0.96, 0.92), 0, 0.012, 0); bearFace(p, 0.054, 0.012); p(C.pink, () => ball(0.03, 1, 0.8, 0.9, 12, 8), 0, -0.052, 0); p(C.rose, () => new THREE.ConeGeometry(0.012, 0.018, 8), 0, -0.08, 0); p(C.rope, () => pipe([[0, -0.085, 0], [0.012, -0.1, 0.004], [-0.006, -0.118, 0]], 0.0022, 10, 4)); bow(p, C.turq, 0, -0.034, 0.034, 1.1); return {}; },

  // ----- Soins -----
  s1_gaufre(g) { const p = pen(g, "gauf"); p(C.wafer, () => slab(0.13, 0.13, 0.014, 0.02)); for (let i = 0; i < 5; i++) { p(C.biscuit, () => slab(0.13, 0.0095, 0.026, 0.003, 0.002), 0, -0.054 + i * 0.027, 0); p(C.biscuit, () => slab(0.0095, 0.13, 0.026, 0.003, 0.002), -0.054 + i * 0.027, 0, 0); } p(C.cream, () => slab(0.13, 0.05, 0.03, 0.02).translate(0, -0.055, 0)); p(C.pink, () => slab(0.132, 0.012, 0.031, 0.004).translate(0, -0.036, 0)); p(C.white, () => swirl(0.036, 0.055, 6, 1).rotateX(Math.PI / 2), 0.004, 0.018, 0.01); p(C.red, () => turn([[0, -0.018], [0.009, -0.01], [0.0135, 0.004], [0.009, 0.013], [0, 0.015]], 12), 0.012, 0.05, 0.03, 0.5); p(C.leaf, () => star(5, 0.012, 0.004, 0.004), 0.012, 0.064, 0.036, 1.1); p(C.choco, () => pipe([[-0.05, 0.045, 0.015], [-0.03, 0.02, 0.018], [-0.045, 0.0, 0.016], [-0.02, -0.02, 0.018], [0.03, -0.012, 0.018], [0.05, 0.02, 0.016]], 0.0038, 30, 6)); return {}; },
  s1_sorbet(g, m) { const p = pen(g, "sorb"); p(m.s1Turq, () => turn([[0, -0.066], [0.026, -0.066], [0.027, -0.06], [0.01, -0.052], [0.008, -0.036], [0.03, -0.022], [0.043, 0.004], [0.045, 0.01], [0.04, 0.009], [0, -0.012]], 20)); p(m.gold, () => hoop(0.0445, 0.003, 22).rotateX(Math.PI / 2), 0, 0.009, 0); p(C.pink, () => ball(0.027, 1, 0.95, 1, 14, 10), 0.017, 0.022, 0.008); p(C.lemon, () => ball(0.027, 1, 0.95, 1, 14, 10), -0.018, 0.022, 0.006); p(C.mint, () => ball(0.027, 1, 0.95, 1, 14, 10), 0, 0.022, -0.018); p(C.violet, () => ball(0.026, 1, 0.95, 1, 14, 10), 0, 0.054, 0); p(C.red, () => ball(0.01, 1, 1, 1, 10, 8), 0, 0.085, 0); p(C.leaf, () => pipe([[0, 0.092, 0], [0.004, 0.104, 0], [0.012, 0.112, 0]], 0.0016, 6, 4)); p(C.biscuit, () => rod(0.008, 0.008, 0.075, 10), 0.024, 0.07, -0.018, Math.PI / 2 - 0.3, 0, 0); return {}; },
  s1_granite(g, m) { const p = pen(g, "gran"); cup(p, m, C.ice, () => { for (let i = 0; i < 12; i++) p(i % 3 ? C.ice : C.white, () => new THREE.IcosahedronGeometry(0.013 + (i % 3) * 0.003, 0), Math.cos(i * 2.4) * 0.022 * ((i % 4) / 4 + 0.3), 0.04 + (i % 4) * 0.009, Math.sin(i * 2.4) * 0.022, i, i * 2, 0); p(C.rose, () => pipe([[0.012, -0.03, 0], [0.018, 0.085, 0.004], [0.022, 0.115, 0.01], [0.012, 0.128, 0.034]], 0.0055, 18, 8)); p(C.lemon, () => can(0.02, 0.02, 0.006, 18).rotateX(Math.PI / 2), -0.036, 0.058, 0, 0, 0.3, 0); p(C.white, () => can(0.0165, 0.0165, 0.0066, 18).rotateX(Math.PI / 2), -0.036, 0.058, 0, 0, 0.3, 0); }); return {}; },
  s1_guimauve(g) { const p = pen(g, "guim"); p(C.darkwood, () => pipe([[0, -0.12, 0], [0.003, -0.02, 0.002], [-0.002, 0.13, 0]], 0.0042, 12, 6)); [[0.012, C.fluff2], [0.055, C.white], [0.098, C.fluff2]].forEach(([y, c], i) => { p(c, () => turn([[0, -0.02], [0.018, -0.0195], [0.0245, -0.013], [0.0255, 0], [0.0245, 0.013], [0.018, 0.0195], [0, 0.02]], 16), 0, y, 0, 0.08 * i, 0, 0.1 - 0.08 * i); p(C.toast, () => turn([[0.0246, -0.006], [0.0263, -0.001], [0.0263, 0.006], [0.0235, 0.0155], [0.012, 0.0205]], 16), 0, y, 0, 0.08 * i, 0, 0.1 - 0.08 * i); }); p(C.choco, () => ball(0.01, 1, 1.6, 0.7, 8, 6), 0.018, 0.045, 0.016); return {}; },
  s1_acidule(g) { const p = pen(g, "acid"); p(C.lemon, () => star(8, 0.04, 0.032, 0.026).rotateX(0)); p(C.leaf, () => star(8, 0.028, 0.02, 0.03)); p(C.white, () => star(8, 0.013, 0.008, 0.034)); for (const s of [-1, 1]) { p(C.lemon, () => new THREE.ConeGeometry(0.026, 0.044, 8).scale(1, 1, 0.45).rotateZ(s * Math.PI / 2), s * 0.058, 0, 0); p(C.leaf, () => hoop(0.01, 0.004, 12).rotateY(Math.PI / 2), s * 0.041, 0, 0); } for (let i = 0; i < 16; i++) { const a = i * 2.4; p(C.white, () => new THREE.OctahedronGeometry(0.0034), Math.cos(a) * 0.03 * ((i % 5) / 5 + 0.25), Math.sin(a) * 0.03 * ((i % 5) / 5 + 0.25), i % 2 ? 0.015 : -0.015, a, a, 0); } return {}; },
  s1_bubbletea(g, m) { const p = pen(g, "tea"); cup(p, m, C.tea, () => { for (let i = 0; i < 14; i++) p(C.pearl, () => ball(0.0078, 1, 1, 1, 8, 6), Math.cos(i * 2.4) * (0.0275 + (i % 3) * 0.0008), -0.047 + (i % 4) * 0.0085, Math.sin(i * 2.4) * 0.0278); p(C.cream, () => turn([[0.0355, 0.03], [0.038, 0.036], [0.037, 0.046], [0, 0.05]], 18)); p(C.pink, () => turn([[0.043, 0.052], [0.043, 0.058], [0.032, 0.076], [0.014, 0.084], [0, 0.085]], 18)); p(C.turq, () => pipe([[0.006, 0.05, 0], [0.03, 0.15, 0.004]], 0.0058, 3, 9)); p(C.rose, () => pipe([[-0.006, 0.05, 0], [-0.03, 0.15, 0.004]], 0.0058, 3, 9)); p(C.rose, () => ball(0.012, 1.15, 0.95, 0.3, 10, 7), 0, 0.005, 0.0385); }); return {}; },
  s1_chance(g) { const p = pen(g, "chan"); p(C.gold, () => ball(0.042, 0.82, 1.1, 0.82, 18, 14), 0, 0.006, 0); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; for (const s of [-1, 1]) p(C.leaf, () => ball(0.0115, 1, 1, 0.42, 9, 7), Math.cos(a) * 0.0145 - Math.sin(a) * s * 0.0065, 0.012 + Math.sin(a) * 0.0145 + Math.cos(a) * s * 0.0065, 0.034); } p(C.leaf, () => pipe([[0, 0.012, 0.037], [0.004, -0.008, 0.037], [0.012, -0.022, 0.034]], 0.0026, 8, 5)); p(C.rose, () => turn([[0.0345, -0.03], [0.0355, -0.027], [0.0365, -0.02], [0.0357, -0.018]], 18)); bow(p, C.rose, 0, -0.026, 0.036, 0.6); for (let i = 0; i < 5; i++) p(C.white, () => new THREE.OctahedronGeometry(0.005).scale(0.6, 1.5, 0.6), Math.cos(i * 1.9) * 0.05, 0.03 + Math.sin(i * 2.7) * 0.03, Math.sin(i * 1.9) * 0.05); return {}; },
};
export const SWEET_BUILDERS = Object.fromEntries(Object.entries(B).map(([k, f]) => [k, (g, m) => { colors(); return f(g, m); }]));

function bearFace(p, r, y) { for (const s of [-1, 1]) { p(C.pink, () => ball(r * 0.36, 1, 1, 0.7, 12, 8), s * r * 0.72, y + r * 0.74, 0); p(C.cream, () => ball(r * 0.22, 1, 1, 0.5, 10, 7), s * r * 0.72, y + r * 0.76, r * 0.2); p(C.licorice, () => ball(r * 0.1, 0.85, 1.25, 0.6, 9, 7), s * r * 0.34, y + r * 0.2, r * 0.86); p(C.rose, () => ball(r * 0.13, 1.2, 0.75, 0.4, 9, 7), s * r * 0.6, y - r * 0.08, r * 0.76); } p(C.cream, () => ball(r * 0.34, 1.1, 0.8, 0.6, 12, 8), 0, y - r * 0.14, r * 0.78); p(C.licorice, () => ball(r * 0.1, 1.3, 0.85, 0.7, 9, 7), 0, y - r * 0.02, r * 0.99); }
/** Ballon de montgolfière debout : fuseaux de couleurs, cordages, nacelle. Centre du ballon en (0, r, 0). */
function balloonParts(r, gores = 12) {
  const K = [C.pink, C.cream, C.turq, C.cream], L = [], prof = Array.from({ length: 12 }, (_, i) => { const a = i / 11 * Math.PI * 0.86; return new THREE.Vector2(Math.max(1e-4, Math.sin(a) * r), Math.cos(a) * r * 1.08); }).reverse();
  for (let i = 0; i < gores; i++) L.push([K[i % 4], new THREE.LatheGeometry(prof, 2, i / gores * TAU, TAU / gores)]);
  L.push([C.gold, at(hoop(r * 0.44, r * 0.05, 18).rotateX(Math.PI / 2), 0, -r * 0.98, 0)], [C.gold, at(ball(r * 0.1, 1, 0.7, 1, 8, 6), 0, r * 1.09, 0)], [C.wicker, at(can(r * 0.24, r * 0.3, r * 0.4, 8), 0, -r * 1.72, 0)], [C.wood, at(hoop(r * 0.3, r * 0.05, 12).rotateX(Math.PI / 2), 0, -r * 1.52, 0)]);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; L.push([C.rope, pipe([[Math.cos(a) * r * 0.42, -r * 0.98, Math.sin(a) * r * 0.42], [Math.cos(a) * r * 0.29, -r * 1.53, Math.sin(a) * r * 0.29]], r * 0.022, 2, 4)]); }
  return L;
}
function arrowParts(len) {
  const L = [[C.cream, rod(0.0062, 0.0062, len, 8)], [C.gold, at(turnZ([[0.007, 0], [0.019, 0.004], [0.012, 0.03], [0, 0.066]], 8), 0, 0, len / 2)]];
  [C.red, C.lemon, C.sky].forEach((c, i) => L.push([c, side([[-0.055, 0], [0.055, 0], [0.02, 0.034], [-0.06, 0.038]], 0.004, 0.001).translate(0, 0.004, -len / 2 + 0.07).rotateZ(i / 3 * TAU)]));
  return L;
}

// ---------- Projectiles en vol ----------
const templates = new Map();
function template(k, build) { let t = templates.get(k); if (!t) { colors(); t = new THREE.Group(); build(t); templates.set(k, t); } return t.clone(); }
/** Objet tenu correspondant à un projectile lancé. */
export const THROW_ITEM = { meringue: "s1_meringue", caramel: "s1_caramel", geyser: "s1_soda", nuee: "s1_nuee", petards: "s1_petards", leurre: "s1_leurre" };
const SWEETBOMB = [0xff6fb0, 0x43cfd4, 0xffd84f, 0xa98af2, 0x8ce8b4];
/** Modèle d'un projectile de la saison, ou null. Géométries partagées : rien à libérer. */
export function sweetProj(kind, id = "") {
  if (kind === "sirop") { const g = template(kind, t => clump(t, "psir", "drop", () => [[C.syrup, turnZ([[0, 0.075], [0.03, 0.06], [0.05, 0.02], [0.044, -0.025], [0.02, -0.08], [0, -0.15]].reverse(), 14)], [C.honey, at(ball(0.014, 1, 0.6, 1.5, 8, 6), 0.02, 0.036, 0.025)]])); g.userData.tint = 0xe07a1c; return g; }
  if (kind === "irisarrow") return template(kind, t => { clump(t, "piris", "arrow", () => arrowParts(0.62)); const glow = new THREE.Mesh(turnZ([[0, -0.3], [0.03, -0.1], [0.05, 0.2], [0, 0.34]], 12), new THREE.MeshBasicMaterial({ color: 0xffd9f4, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })); t.add(glow); });
  if (kind === "montgolfiere") return template(kind, t => clump(t, "pmont", "ball", () => balloonParts(0.3, 16)));
  if (kind === "bonbombe") { const n = (parseInt(String(id).replace(/\D/g, ""), 10) || 0) % 5, g = template(kind + n, t => clump(t, "pbomb" + n, "candy", () => [[mat(SWEETBOMB[n], 0.18), ball(0.085)], [C.cream, hoop(0.086, 0.012, 20).rotateX(0.5)], ...[-1, 1].map(s => [C.gold, at(new THREE.ConeGeometry(0.055, 0.08, 7).scale(1, 1, 0.4).rotateZ(s * Math.PI / 2), s * 0.12, 0, 0)])])); g.userData.tint = SWEETBOMB[n]; return g; }
  return null;
}

// ---------- Objets posés ----------
/** Meringue murale (2,7 × 1,9 × 0,6 m), ourson-ballon (1,65 m), drone. ud.sweet : géométries partagées, à ne pas libérer. */
export function sweetDeploy(kind) {
  const g = new THREE.Group(); colors(); g.userData.sweet = true;
  if (kind === "meringue") {
    clump(g, "mur", "wall", () => {
      const L = [[C.pink, at(slab(2.66, 0.12, 0.62, 0.05, 0.03), 0, 0.06, 0)]], rows = [[5, 0.05, 0.37, 0.72], [4, 0.52, 0.38, 0.74], [3, 1.02, 0.39, 0.86]];
      rows.forEach(([n, y, r, h], j) => { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.56, q = r * (0.94 + ((i * 7 + j * 3) % 5) * 0.025); L.push([(i + j) % 3 === 1 ? C.fluff2 : C.white, at(swirl(q, h * (0.95 + (i % 2) * 0.07), 8, 1, 40, 14).scale(1, 1, 0.84), x, y, 0)]); } });
      L.push([C.cream, at(slab(2.2, 0.9, 0.3, 0.2, 0.05), 0, 0.55, 0)], [C.cream, at(slab(1.5, 0.6, 0.26, 0.2, 0.05), 0, 1.1, 0)]);
      const K = [C.rose, C.turq, C.lemon, C.mint, C.violet]; for (let i = 0; i < 46; i++) { const y = 0.16 + ((i * 0.618) % 1) * 1.35, half = 1.2 - y * 0.5, x = (((i * 0.377) % 1) * 2 - 1) * half; L.push([K[i % 5], at(ball(0.026, 1, 1, 0.8, 7, 5), x, y, (i % 2 ? 1 : -1) * (0.265 - 0.05 * y))]); }
      return L;
    });
  } else if (kind === "decoy") {
    const t = new THREE.Group(), p = pen(t, "ours"); t.name = "body"; g.add(t); g.userData.body = t;
    p(C.pink, () => ball(0.31, 1, 1.12, 0.92, 22, 16), 0, 0.5, 0); p(C.cream, () => ball(0.2, 1, 1.15, 0.5, 18, 12), 0, 0.5, 0.2); p(C.pink, () => ball(0.25, 1.05, 0.96, 0.92, 22, 16), 0, 1.01, 0.02); bearFace(p, 0.25, 1.01);
    for (const s of [-1, 1]) { p(C.pink, () => ball(0.12, 0.85, 1.55, 0.85, 14, 10), s * 0.33, 0.68, 0.05, 0, 0, s * 0.95); p(C.pink, () => ball(0.14, 0.95, 0.85, 1.35, 14, 10), s * 0.18, 0.13, 0.11); p(C.cream, () => ball(0.075, 1, 1, 0.35, 12, 8), s * 0.18, 0.14, 0.285); }
    bow(p, C.turq, 0, 0.8, 0.27, 4); p(C.gold, () => ball(0.04, 1, 1, 0.5, 10, 8), 0, 0.68, 0.3); p(C.rose, () => new THREE.ConeGeometry(0.035, 0.05, 8), 0, 0.02, -0.2, 0.8); p(C.white, () => ball(0.05, 1.6, 0.6, 0.3, 10, 7), -0.09, 1.16, 0.2, -0.5, -0.3, 0.4); fuse(t); g.scale.setScalar(1.25);
  } else if (kind === "drone") {
    const p = pen(g, "dro"); droneBody(p); fuse(g); g.userData.rotors = clump(g, "dro", "spin", () => rotors()); g.scale.setScalar(1.15);
  }
  return g;
}
/** Une flaque ronde aux bords irréguliers, bombée, de rayon 1. */
export const blobGeo = seed => keep("blob" + seed, () => { const g = turn([[1, 0], [0.985, 0.012], [0.9, 0.022], [0.55, 0.018], [0, 0.02]], 44), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), q = 1 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 7 + seed * 2) + 0.03 * Math.sin(a * 11); P.setX(i, x * q); P.setZ(i, z * q); } g.computeVertexNormals(); return g; });
export const sweetMat = k => colors()[k];

// ---------- Icônes ----------
const I = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}">${body}</svg>`, cc = 'fill="currentColor"', ln = (c, w = 1.6) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const gun = body => I(60, 30, body), obj = body => I(32, 32, body);
export const SWEET_SVG = {
  s1_sirop: I(44, 30, `<path d="M3 14h31v7H18l-2 8H8l2-8H3z" ${cc}/><path d="M34 15.500h6v3h-6z" fill="#ffc85d"/><path d="M12 13V8c0-3 3-3 3-6h5c0 3 3 3 3 6v5z" fill="#d9771f"/><path d="M15 0h5v2h-5z" fill="#ffc85d"/><path d="M39 20c2 3 2 5 0 5s-2-2 0-5z" fill="#d9771f"/>`),
  s1_perle: I(44, 34, `<path d="M4 6h26v8H17l-2 10H7l2-10H4z" ${cc}/><path d="M30 8h12v4H30z" fill="#55d6d9"/><path d="M20 14h11l-2 15h-7z" fill="#e8b98a"/><circle cx="24" cy="26" r="1.700" fill="#2a1712"/><circle cx="27.500" cy="25" r="1.700" fill="#2a1712"/>`),
  s1_perles: I(54, 36, `<g opacity=".55"><path d="M12 2h24v7H24l-2 9h-7l2-9h-5z" ${cc}/><path d="M36 3.500h12v3.500H36z" fill="#ff9ccd"/></g><path d="M3 14h26v8H16l-2 10H6l2-10H3z" ${cc}/><path d="M29 16h13v4H29z" fill="#55d6d9"/><path d="M19 22h11l-2 13h-7z" fill="#e8b98a"/><circle cx="23" cy="32" r="1.600" fill="#2a1712"/><circle cx="26.500" cy="31" r="1.600" fill="#2a1712"/>`),
  s1_berlingot: gun(`<path d="M2 10h12l2-3h26v3h15v3H42v3H30l-1 2h-8l-2 9h-6l2-9h-4l-5 5H2z" ${cc}/><path d="M29 17h8l3 11h-7z" fill="#ff9ccd"/><path d="M20 7h3l-3 9h-3zM27 7h3l-3 9h-3zM34 7h3l-3 9h-3z" fill="#ff6fb0"/>`),
  s1_macaron: gun(`<path d="M2 9h15l3-2h38v4H42v2H22l-3 13h-6l2-11-13 7z" ${cc}/><path d="M29 13h15a3 3 0 0 1 0 2H29a3 3 0 0 1 0-2zM29 18h15a3 3 0 0 1 0 2H29a3 3 0 0 1 0-2z" fill="#ff8cc0"/><path d="M29 15.500h15v2H29z" fill="#fff1e2"/>`),
  s1_reglisse: gun(`<path d="M3 7h23v14H16l-2 8H7l2-8H3z" ${cc}/><path d="M26 9h30M26 14h30M26 19h30" ${ln("currentColor", 3)}/><path d="m29 9 3 0m5 0h3m5 0h3M31 14h3m5 0h3m5 0h3M29 19h3m5 0h3m5 0h3" ${ln("#ff6fb0", 3)}/><circle cx="21" cy="23" r="6" fill="#ff6fb0"/><circle cx="21" cy="23" r="3" fill="none" stroke="#fff1e2" stroke-width="1.500"/>`),
  s1_filsucre: gun(`<path d="M1 13h13l2-2h42v3H34v3H22l-2 9h-5l2-9h-4L6 22H1zM18 4h15v4H18zM21 8h2v3h-2zM28 8h2v3h-2z" ${cc}/><path d="M34 16c3-7 5 3 8-3s5 3 8-3 4 2 6-1" ${ln("#ff8cc0", 1.8)}/>`),
  s1_montgolfiere: gun(`<path d="M2 12h26v10H16l-1 7H8l1-7H2z" ${cc}/><path d="M28 10h4v14h-4z" fill="#ffc85d"/><path d="M45 3a11 11 0 0 1 11 11c0 5-5 7-7 11h-8c-2-4-7-6-7-11A11 11 0 0 1 45 3z" fill="#ff8cc0"/><path d="M45 3c4 5 4 16 1.500 22h-3C41 19 41 8 45 3z" fill="#fff1e2"/><path d="M42 26h6v3h-6z" fill="#b77b3e"/>`),
  s1_arcenciel: I(36, 36, `<path d="M10 3c14 3 20 12 20 15s-6 12-20 15" ${ln("#ff5a7a", 2.4)}/><path d="M10 6c11 3 16 9 16 12s-5 9-16 12" ${ln("#ffd84f", 2.4)}/><path d="M10 9c8 3 12 6 12 9s-4 6-12 9" ${ln("#55c9ff", 2.4)}/><path d="M10 3v30" ${ln("currentColor", 1.3)}/><path d="M3 18h28m-4-4 5 4-5 4M3 15l3 3-3 3" ${ln("currentColor", 2)}/>`),
  s1_chocolat: gun(`<path d="M3 13h33v8H18l-2 8H9l2-8H3z" ${cc}/><path d="M36 14h12l6-2v9l-6-2H36z" fill="#ffc85d"/><path d="M12 12h18l-3-3h-3V6h-1V3l-2-2-2 2v3h-1v3h-3z" fill="#8a4d2a"/><path d="M55 14c3 1 4 4 3 8-2 0-3-3-3-8z" fill="#8a4d2a"/>`),
  s1_drone: obj(`<path d="M8 22a5.500 5.500 0 0 1 0-10 8 8 0 0 1 15-2 6 6 0 0 1 2 12z" fill="#ffa3d1"/><path d="M2 5h10M20 5h10M7 5v5M25 5v6" ${ln("currentColor", 2)}/><circle cx="13" cy="16" r="1.500" fill="#3a2b3c"/><circle cx="20" cy="16" r="1.500" fill="#3a2b3c"/><path d="M14 23h5v5h-5z" ${cc}/>`),
  s1_sucredorge: obj(`<path d="M7 29 20 11c3-4-1-8-5-5" ${ln("#fff1e2", 5)}/><path d="m9 24 3 2m1-7 3 2m1-7 3 2m1-7-3-2" ${ln("#e0304e", 2.6)}/>`),
  s1_rouleau: obj(`<path d="m5 27 4-4M23 9l4-4" ${ln("#ff6fb0", 4)}/><path d="M9.500 22.500 22.500 9.500" ${ln("#d9a060", 9)}/><path d="m12 17 3 3m2-8 3 3" ${ln("#fff1e2", 1.8)}/>`),
  s1_sucette: obj(`<path d="M16 19v12" ${ln("currentColor", 3)}/><circle cx="16" cy="11" r="10" fill="#ff8cc0"/><path d="M16 11c0-3 5-2 5 1s-6 5-8 1 2-9 7-7" ${ln("#fff1e2", 2.2)}/>`),
  s1_helice: obj(`<path d="M16 16C13 9 14 3 17 2c3 2 2 9-1 14zM16 16c-7 1-12 5-12 8 3 2 9-2 12-8zM16 16c4 6 9 9 12 7 0-4-6-7-12-7z" fill="#d9a060"/><path d="M15.500 2.500c2-1 3 1 3 4h-4zM4 24c0-2 1-3 3-4l2 4c-2 1-4 1-5 0zM28 23c1-2-1-4-3-5l-3 4c2 2 5 2 6 1z" fill="#ff6fb0"/><circle cx="16" cy="16" r="3.500" fill="#ffc85d"/>`),
  s1_meringue: obj(`<path d="M16 2c1 4 5 5 4 9 5 1 5 5 3 7 5 1 6 9 1 10H8c-5-1-4-9 1-10-2-3-1-6 3-7-2-4 3-5 4-9z" fill="#fff6ee"/><path d="M12 11c3 2 6 1 8 0M9 18c5 3 10 2 14 0" ${ln("#ff9ccd", 1.6)}/><path d="M7 28h18" ${ln("#ffc85d", 2)}/>`),
  s1_caramel: obj(`<path d="M9 11h14v11H9z" fill="#d9822f"/><path d="M12 11h8v11h-8z" fill="#ffc85d"/><path d="m9 16-7-5v11zM23 16l7-5v11z" fill="#ffc85d"/><path d="M11 22c0 5 3 5 3 0m4 0c0 7 4 7 4 0" fill="#d9822f"/>`),
  s1_soda: obj(`<path d="M13 5h6v5c4 3 5 5 4 9l1 11H8l1-11c-1-4 0-6 4-9z" fill="#ff5f96"/><path d="M12.500 2h7v4h-7z" fill="#ffc85d"/><path d="M9 20h14v5H9z" fill="#fff1e2"/><circle cx="14" cy="15" r="1.400" fill="#fff"/><circle cx="18" cy="12" r="1.100" fill="#fff"/><path d="M8 4 5 2M7 8H3M24 4l3-2M25 8h4" ${ln("currentColor", 1.6)}/>`),
  s1_nuee: obj(`<path d="M9 14a5 5 0 0 1 0-9 7 7 0 0 1 13-1 5 5 0 0 1 1 10z" fill="#ffa3d1"/><path d="M10 14h12v16H10z" fill="#35c0c8"/><path d="M10 18h12v6H10z" fill="#fff1e2"/><path d="M10 15h12M10 28h12" ${ln("#ffc85d", 1.8)}/>`),
  s1_petards: obj(`<path d="M7 11h5v18H7z" fill="#e94f8d"/><path d="M13.500 9h5v20h-5z" fill="#ffd84f"/><path d="M20 11h5v18h-5z" fill="#35c0c8"/><path d="M6 18h20v4H6z" fill="#ffc85d"/><path d="M9.500 11 15 5M16 9V5m6.500 6L17 5" ${ln("currentColor", 1.5)}/><path d="m16 0 1 3 3-1-2 3-2 1-2-1-2-3 3 1z" fill="#ff9f45"/>`),
  s1_leurre: obj(`<circle cx="8" cy="7" r="4" fill="#ff8cc0"/><circle cx="24" cy="7" r="4" fill="#ff8cc0"/><circle cx="16" cy="13" r="10" fill="#ff8cc0"/><circle cx="12" cy="12" r="1.500" fill="#3a2b3c"/><circle cx="20" cy="12" r="1.500" fill="#3a2b3c"/><ellipse cx="16" cy="16.500" rx="4" ry="3" fill="#fff1e2"/><path d="M16 23v2c3 2-3 3 0 6" ${ln("currentColor", 1.5)}/>`),
  s1_gaufre: obj(`<rect x="4" y="8" width="24" height="21" rx="4" fill="#e0a45a"/><path d="M10 8v21M16 8v21M22 8v21M4 14h24M4 20h24M4 25h24" ${ln("#a8622c", 1.5)}/><path d="M9 13c-1-4 4-4 4-7 2-2 5 0 5 2 5 0 6 4 4 6-4 2-10 2-13-1z" fill="#fff"/><circle cx="17" cy="4" r="3" fill="#e0304e"/>`),
  s1_sorbet: obj(`<circle cx="11" cy="13" r="5.500" fill="#ff8cc0"/><circle cx="21" cy="13" r="5.500" fill="#ffd84f"/><circle cx="16" cy="8" r="5.500" fill="#a9ecca"/><path d="M4 16h24c0 6-4 9-10 9v3h5v2H9v-2h5v-3C8 25 4 22 4 16z" fill="#35c0c8"/>`),
  s1_granite: obj(`<path d="M8 12h16l-3 18H11z" fill="#76cfff"/><path d="M9.500 21h13L21 30H11z" fill="#ff8cc0"/><path d="M7 12c0-9 18-9 18 0z" fill="#dff4ff"/><path d="m16 10 3-9h5" ${ln("#e94f8d", 2.2)}/>`),
  s1_guimauve: obj(`<path d="M5 30 26 4" ${ln("#8a5630", 2)}/><g transform="rotate(39 16 16)"><rect x="10" y="2" width="12" height="8" rx="3" fill="#ffd3ea"/><rect x="10" y="11" width="12" height="8" rx="3" fill="#fff"/><rect x="10" y="20" width="12" height="8" rx="3" fill="#ffd3ea"/><path d="M11 5h10M11 14h10M11 23h10" ${ln("#c8752a", 2)}/></g>`),
  s1_acidule: obj(`<path d="m9 16-7-6v12zM23 16l7-6v12z" fill="#8fd94f"/><circle cx="16" cy="16" r="8.500" fill="#ffdd45"/><path d="M16 9v14M9 16h14M11 11l10 10M21 11 11 21" ${ln("#fff8c9", 1.500)}/>`),
  s1_bubbletea: obj(`<path d="M7 11h18l-3 20H10z" fill="#e0b088"/><path d="M6 8h20v3H6z" fill="#ff8cc0"/><path d="M12 8 9 1M20 8l3-7" ${ln("#35c0c8", 2.4)}/><g fill="#2a1712"><circle cx="13" cy="28" r="1.800"/><circle cx="17" cy="28.500" r="1.800"/><circle cx="19.500" cy="25" r="1.800"/><circle cx="15" cy="24.500" r="1.800"/><circle cx="11.500" cy="24" r="1.600"/></g>`),
  s1_chance: obj(`<ellipse cx="16" cy="16" rx="11" ry="14" fill="#ffc85d"/><g fill="#2f9e55"><circle cx="12.500" cy="11.500" r="3.500"/><circle cx="19.500" cy="11.500" r="3.500"/><circle cx="12.500" cy="18.500" r="3.500"/><circle cx="19.500" cy="18.500" r="3.500"/></g><path d="M16 15c0 5 1 8 3 10" ${ln("#2f9e55", 1.8)}/>`),
};
