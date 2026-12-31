// Moto de l'emote « Long Way Home » : grosse custom à bicylindre, entièrement modélisée ici (aucun fichier, aucune marque).
// Repère de la moto : sol à y = 0, avant vers +Z, droite du pilote vers -X. Toutes les pièces fixes tiennent en UN dessin
// (palette de surface.js) ; à part : la direction (fourche, guidon, phare), les deux roues et les feux → 5 dessins en tout.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { packSurface, surfaceMat } from "./surface.js";

const v = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const HEAD = v(0, 0.9, 0.42), AXLE_F = v(0, 0.325, 0.8), AXLE_R = v(0, 0.325, -0.76), RAKE = -Math.atan2(AXLE_F.z - HEAD.z, HEAD.y - AXLE_F.y), R = 0.325;
/** Points d'appui du pilote (repère moto, côté droit : x négatif). Le guidon tourne : poignées à passer par `steer`. */
export const RIDE = {
  seat: v(0, 0.695, -0.2),                                         // creux de la selle
  grip: v(-0.345, 1.02, 0.15), gripAxis: v(-0.8, -0.13, -0.58).normalize(), gripR: 0.019,
  peg: v(-0.255, 0.31, 0.34), pegR: 0.02,
};

const M = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const MAT = {
  paint: M(0x8c0d14, 0.35, 0.16), cream: M(0xe9dcc0, 0.1, 0.22), black: M(0x0b0c0e, 0.4, 0.2), engine: M(0x24262a, 0.75, 0.42), alu: M(0xa9afb6, 0.92, 0.34),
  chrome: M(0xe4e8ec, 1, 0.09), rubber: M(0x0b0b0c, 0, 0.86), wall: M(0x141415, 0, 0.6), leather: M(0x2a1710, 0.02, 0.55), seam: M(0x6a4226, 0, 0.7), steel: M(0x8d9399, 0.9, 0.3), amber: M(0xd86a10, 0.1, 0.2), dial: M(0xf0eee4, 0, 0.35),
};

// Finesse : les tailles demandées plus bas sont ramenées ici au strict nécessaire (normales lissées : même silhouette à 1 m, 5 fois moins de triangles).
const few = (n, k, min) => Math.max(min, Math.round(n * k));

/** Remet faces et normales vers l'extérieur (les fonctions ci-dessous ne se soucient pas du sens de parcours). */
function outward(g) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index, a = v(), b = v(), c = v(), e = v(), m = v();
  g.computeBoundingBox(); g.boundingBox.getCenter(m);
  let vol = 0, dot = 0;
  for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(p, ix.getX(i)).sub(m); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(m); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(m);
    vol += e.crossVectors(b, c).dot(a); e.crossVectors(b.sub(a), c.sub(a)); a.fromBufferAttribute(n, ix.getX(i)); dot += e.dot(a);
  }
  if (vol < 0) { for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } dot = -dot; }
  if (dot < 0) for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
  return g;
}
/** Peau tendue sur des anneaux de points (même nombre partout), bouts fermés. */
function skin(rings, caps = true) {
  const N = rings[0].length, pos = [], ix = [];
  for (const r of rings) for (const q of r) pos.push(q.x, q.y, q.z);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; ix.push(a, b, a + N, b, b + N, a + N); }
  if (caps) for (const i of [0, rings.length - 1]) {
    const o = pos.length / 3, c = rings[i].reduce((s, q) => s.add(q), v()).multiplyScalar(1 / N); pos.push(c.x, c.y, c.z);
    for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; i ? ix.push(a, b, o) : ix.push(b, a, o); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
/** Carrosserie le long de Z : clés [z, y du centre, demi-largeur, hauteur dessus, hauteur dessous, carrure], lissées en `n` anneaux. */
function body(keys, n = 26, seg = 28) {
  n = few(n, 0.32, keys.length - 1); seg = few(seg, 0.42, 10); const rings = [], K = keys.length - 1;
  for (let i = 0; i <= n; i++) {
    const u = i / n * K, k = Math.min(K - 1, Math.floor(u)), t = u - k, at = j => keys[Math.max(0, Math.min(K, j))];
    const [z, y, w, hu, hd, e] = keys[0].map((_, q) => cr(at(k - 1)[q], at(k)[q], at(k + 1)[q], at(k + 2)[q], t));
    rings.push(Array.from({ length: seg }, (_, j) => { const a = j / seg * 2 * PI, c = Math.cos(a), s = Math.sin(a), f = q => Math.sign(q) * Math.abs(q) ** (2 / e);
      return v(Math.max(0.002, w) * f(c), y + (s > 0 ? Math.max(0.002, hu) : Math.max(0.002, hd)) * f(s), z); }));
  }
  return skin(rings);
}
/** Garde-boue : coque épaisse et bombée qui suit la roue (angles depuis l'avant, vers le haut). */
function fender(c, r, w, a0, a1, lip = 0.055) {
  const rings = [], S = 4, n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + (a1 - a0) * t, end = Math.min(1, Math.sin(t * PI) * 5 + 0.35), ring = [];
    const at = (x, q) => ring.push(v(x, c.y + Math.sin(a) * q, c.z + Math.cos(a) * q));
    for (let j = 0; j <= S; j++) { const b = -1 + 2 * j / S; at(w * end * b, r + 0.03 - lip * Math.abs(b) ** 2.6); }
    for (let j = S; j >= 0; j--) { const b = -1 + 2 * j / S; at((w * end - 0.006) * b, r + 0.024 - lip * Math.abs(b) ** 2.6); }
    rings.push(ring);
  }
  return skin(rings);
}
const tube = (pts, r, seg = 20, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), few(seg, 0.29, 4), r, few(rad, 0.4, 4));
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(1e-4, x), y)), few(seg, seg > 40 ? 0.5 : 0.4, 8));
/** Cylindre entre deux points (r1 au départ, r2 à l'arrivée). */
function rod(a, b, r1, r2 = r1, seg = 12, open = false) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), few(seg, 0.4, 3), 1, open || (r1 < 0.014 && d.length() > 0.05));
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** Plaque arrondie (contour en stade entre deux cercles, vu de côté), arêtes biseautées ; de x vers l'extérieur sur `depth` (centrée si x = -depth / 2). */
function plate(z1, y1, r1, z2, y2, r2, x, depth, bevel = 0.008) {
  const s = new THREE.Shape(), a = Math.atan2(y2 - y1, z2 - z1), k = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / Math.hypot(z2 - z1, y2 - y1))));
  s.absarc(z1, y1, r1, a + k, a - k + 2 * PI, false); s.absarc(z2, y2, r2, a - k, a + k, false);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  return g.rotateY(-PI / 2).translate(x > 0 ? x + depth : Math.abs(2 * x + depth) < 1e-6 ? -x : x, 0, 0);
}
/** Disque de frein percé. */
function disc(x, r) {
  const s = new THREE.Shape(); s.absarc(0, 0, r, 0, 2 * PI); const h = new THREE.Path(); h.absarc(0, 0, r * 0.62, 0, 2 * PI); s.holes.push(h);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI, q = r * (i % 2 ? 0.74 : 0.88), o = new THREE.Path(); for (let k = 0; k <= 4; k++) o[k ? "lineTo" : "moveTo"](Math.cos(a) * q + Math.cos(k * 1.5708) * r * 0.05, Math.sin(a) * q + Math.sin(k * 1.5708) * r * 0.05); s.holes.push(o); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false, curveSegments: 8 }).rotateY(PI / 2).translate(x - 0.0025, 0, 0);
}

function wheel(w, front) { // centrée sur l'axe, tourne autour de X
  const P = [], add = (g, m) => P.push([g, m]), side = g => g.rotateZ(PI / 2);
  add(side(lathe([[R - 0.094, -w * 0.68], [R - 0.055, -w], [R - 0.02, -w * 0.84], [R - 0.001, -w * 0.3], [R - 0.009, -w * 0.06], [R - 0.009, w * 0.06], [R - 0.001, w * 0.3], [R - 0.02, w * 0.84], [R - 0.055, w], [R - 0.094, w * 0.68]], 56)), MAT.rubber);
  for (const s of [-1, 1]) add(side(lathe([[R - 0.081, s * w * 0.75], [R - 0.077, s * (w * 0.88 + 0.003)], [R - 0.053, s * (w + 0.003)], [R - 0.047, s * w * 0.8], [R - 0.081, s * w * 0.75]], 56)), MAT.cream); // flanc blanc
  const L = w * 0.68;
  add(side(lathe([[0.222, -L], [0.238, -L * 1.03], [0.238, L * 1.03], [0.222, L], [0.21, L * 0.35], [0.21, -L * 0.35], [0.222, -L]], 48)), MAT.chrome);
  add(side(lathe([[0.001, -0.066], [0.025, -0.064], [0.026, -0.046], [0.05, -0.041], [0.03, -0.028], [0.03, 0.028], [0.05, 0.041], [0.026, 0.046], [0.025, 0.064], [0.001, 0.066]], 24)), MAT.chrome);
  for (let i = 0; i < 24; i++) { // rayons croisés
    const a = i / 24 * 2 * PI, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.55 : -0.55);
    add(rod(v(s * 0.039, Math.sin(b) * 0.046, Math.cos(b) * 0.046), v(s * 0.008, Math.sin(a) * 0.213, Math.cos(a) * 0.213), 0.0026, 0.0026, 5, true), MAT.chrome);
  }
  for (const s of front ? [-1, 1] : [-1]) { add(disc(s * 0.066, 0.135), MAT.steel); add(rod(v(s * 0.05, 0, 0), v(s * 0.068, 0, 0), 0.06, 0.086, 24), MAT.black); }
  if (!front) add(rod(v(0.05, 0, 0), v(0.07, 0, 0), 0.105, 0.105, 36), MAT.steel); // couronne
  add(rod(v(R - R + 0.012, R - 0.108, 0), v(0.012, R - 0.14, 0), 0.004, 0.003, 6), MAT.black); // valve
  return P;
}

function steering() { // en repère moto (ramené ensuite dans l'axe de colonne)
  const P = [], add = (g, m) => P.push([g, m]), ax = AXLE_F.clone().sub(HEAD).normalize(), on = (x, d, z = 0) => HEAD.clone().addScaledVector(ax, d).add(v(x, 0, z)), D = AXLE_F.distanceTo(HEAD);
  for (const s of [-1, 1]) {
    const x = s * 0.098;
    add(rod(on(x, -0.07), on(x, D * 0.62), 0.021, 0.021, 18, true), MAT.chrome);                       // plongeur
    add(rod(on(x, D * 0.42), on(x, D * 0.5), 0.034, 0.03, 18), MAT.chrome); add(rod(on(x, D * 0.5), on(x, D + 0.02), 0.03, 0.026, 18), MAT.alu); // fourreau
    add(rod(on(x, 0.17), on(x, D * 0.42), 0.034, 0.034, 18, true), MAT.black);                          // cache noir
    add(rod(on(x, -0.074), on(x, -0.062), 0.016, 0.022, 14), MAT.chrome);
    // étrier de frein
    add(plate(AXLE_F.z - 0.1, AXLE_F.y + 0.055, 0.03, AXLE_F.z - 0.115, AXLE_F.y + 0.005, 0.026, s > 0 ? 0.052 : -0.052, 0.03, 0.006), MAT.engine);
    // support de garde-boue
    add(rod(v(s * 0.092, AXLE_F.y + 0.02, AXLE_F.z - 0.01), v(s * 0.075, AXLE_F.y + 0.3, AXLE_F.z - 0.13), 0.006, 0.006, 8), MAT.chrome);
    // guidon : remonte de la platine, s'évase puis revient vers le pilote
    const g = RIDE.grip, A = RIDE.gripAxis, m = q => v(s * -q.x, q.y, q.z), G = k => m(g.clone().addScaledVector(A, k));
    add(tube([v(s * 0.045, 0.955, 0.395), v(s * 0.075, 1.035, 0.39), v(s * 0.17, 1.075, 0.365), v(s * 0.25, 1.068, 0.295), G(-0.1), G(0), G(0.055)], 0.0135, 40, 12), MAT.chrome);
    add(rod(G(-0.062), G(0.062), 0.019, 0.019, 16), MAT.rubber); for (let i = -1; i <= 2; i++) add(rod(G(i * 0.028 - 0.017), G(i * 0.028 - 0.011), 0.0205, 0.0205, 14, true), MAT.wall);
    add(rod(G(0.06), G(0.075), 0.023, 0.017, 16), MAT.chrome); add(rod(G(-0.075), G(-0.06), 0.024, 0.024, 16), MAT.chrome);
    // levier, commodo, rétroviseur
    const fwd = v(s * -0.35, -0.12, 0.93).normalize(), lev = k => G(k).addScaledVector(fwd, 0.055);
    add(tube([G(-0.09), G(-0.075).addScaledVector(fwd, 0.04), lev(-0.02), lev(0.06)], 0.0058, 14, 7), MAT.chrome);
    add(rod(G(-0.105), G(-0.075), 0.024, 0.024, 14), MAT.black);
    add(tube([G(-0.1), G(-0.1).add(v(0, 0.07, 0.03)), G(-0.02).add(v(0, 0.15, 0.05))], 0.0055, 12, 7), MAT.chrome);
    const mi = new THREE.SphereGeometry(1, 12, 7).scale(0.062, 0.04, 0.016), mp = G(-0.005).add(v(0, 0.165, 0.055)); add(mi.translate(mp.x, mp.y, mp.z), MAT.chrome);
    // clignotant
    const cl = on(s * 0.16, 0.155, 0.02); add(new THREE.SphereGeometry(0.026, 8, 5).scale(1, 1, 1.25).translate(cl.x, cl.y, cl.z), MAT.chrome); add(new THREE.SphereGeometry(0.0225, 8, 4).scale(1, 1, 0.8).translate(cl.x, cl.y, cl.z + 0.02), MAT.amber); add(rod(on(s * 0.09, 0.155), cl, 0.006), MAT.chrome);
  }
  // tés de fourche, pontets, compteur
  for (const d of [-0.05, 0.12]) add(body([[-0.03, 0, 0.1, 0.012, 0.012, 3], [-0.012, 0, 0.128, 0.017, 0.017, 4], [0.014, 0, 0.128, 0.017, 0.017, 4], [0.034, 0, 0.08, 0.012, 0.012, 3]], 3, 24).rotateX(RAKE).translate(0, HEAD.y + ax.y * d, HEAD.z + ax.z * d), MAT.chrome);
  for (const s of [-1, 1]) add(rod(v(s * 0.045, 0.94, 0.39), v(s * 0.045, 0.975, 0.394), 0.02, 0.018, 14), MAT.chrome);
  // phare : bol chromé, cerclage, casquette
  const H = v(0, 0.815, 0.6), bowl = lathe([[0.001, -0.13], [0.045, -0.117], [0.083, -0.065], [0.096, 0.008], [0.103, 0.018], [0.097, 0.031], [0.086, 0.02]], 46);
  add(bowl.rotateX(PI / 2).translate(H.x, H.y, H.z), MAT.chrome); add(rod(on(0, 0.12, 0.02), v(0, 0.8, 0.53), 0.024, 0.018, 12), MAT.chrome);
  const D0 = v(0, 0.99, 0.43), dial = lathe([[0.001, -0.045], [0.032, -0.038], [0.047, 0.004], [0.041, 0.008]], 28); add(dial.rotateX(-0.45).translate(D0.x, D0.y, D0.z), MAT.chrome);
  add(new THREE.CylinderGeometry(0.041, 0.041, 0.003, 15).rotateX(-0.45).translate(0, D0.y + 0.004, D0.z - 0.002), MAT.dial); add(new THREE.CylinderGeometry(0.0022, 0.0008, 0.032, 6).rotateZ(0.9).rotateX(-PI / 2 - 0.45 + PI / 2).translate(0.008, D0.y + 0.009, D0.z), MAT.paint);
  // garde-boue et son filet crème
  add(fender(AXLE_F, R + 0.002, 0.082, 0.42, 2.62), MAT.paint);
  add(rod(v(-0.12, AXLE_F.y, AXLE_F.z), v(0.12, AXLE_F.y, AXLE_F.z), 0.013, 0.013, 14), MAT.chrome); for (const s of [-1, 1]) add(rod(v(s * 0.118, AXLE_F.y, AXLE_F.z), v(s * 0.132, AXLE_F.y, AXLE_F.z), 0.02, 0.014, 6), MAT.chrome);
  return P;
}

function frame() {
  const P = [], add = (g, m) => P.push([g, m]);
  // cadre double berceau, poutre, bras oscillant, amortisseurs à ressort
  add(rod(v(0, 0.95, 0.385), v(0, 0.78, 0.49), 0.03, 0.03, 18), MAT.black);
  add(tube([v(0, 0.86, 0.42), v(0, 0.77, 0.2), v(0, 0.665, -0.1), v(0, 0.6, -0.42)], 0.026, 18, 12), MAT.black);
  for (const s of [-1, 1]) {
    add(tube([v(s * 0.02, 0.82, 0.44), v(s * 0.075, 0.62, 0.39), v(s * 0.105, 0.3, 0.29), v(s * 0.11, 0.185, 0.18), v(s * 0.11, 0.18, -0.2), v(s * 0.115, 0.29, -0.36), v(s * 0.115, 0.5, -0.4), v(s * 0.11, 0.6, -0.5), v(s * 0.115, 0.64, -0.74)], 0.0175, 54, 10), MAT.black);
    add(tube([v(s * 0.115, 0.3, -0.34), v(s * 0.122, 0.3, -0.52), v(s * 0.115, 0.325, -0.79)], 0.021, 14, 12), MAT.black);
    const a = v(s * 0.145, 0.615, -0.55), b = v(s * 0.14, 0.345, -0.73), d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()), coil = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, an = t * 7 * 2 * PI; coil.push(v(Math.cos(an) * 0.026, (0.16 + 0.68 * t) * L, Math.sin(an) * 0.026).applyQuaternion(q).add(a)); }
    add(rod(a, b, 0.013, 0.013, 12), MAT.black); add(tube(coil, 0.0052, 134, 6), MAT.chrome);
    add(rod(a.clone().lerp(b, 0.02), a.clone().lerp(b, 0.17), 0.026, 0.03, 16), MAT.chrome); add(rod(a.clone().lerp(b, 0.83), a.clone().lerp(b, 0.96), 0.03, 0.022, 16), MAT.chrome);
    // repose-pied avancé, sa platine, sa commande
    const p = RIDE.peg, X = s * -p.x; add(rod(v(s * 0.1, 0.29, 0.29), v(X - s * 0.055, p.y, p.z), 0.012, 0.012, 10), MAT.chrome); add(rod(v(X - s * 0.055, p.y, p.z), v(X + s * 0.05, p.y, p.z), 0.02, 0.02, 14), MAT.rubber);
    for (let i = 0; i < 4; i++) add(rod(v(X - s * 0.042 + s * i * 0.026, p.y, p.z), v(X - s * 0.036 + s * i * 0.026, p.y, p.z), 0.0205, 0.0205, 14, true), MAT.wall); add(rod(v(X + s * 0.05, p.y, p.z), v(X + s * 0.06, p.y, p.z), 0.0225, 0.016, 14), MAT.chrome);
    add(tube([v(s * 0.125, 0.27, 0.3), v(s * 0.16, 0.27, 0.4), v(s * 0.175, 0.33, 0.475), v(s * 0.255, 0.335, 0.485)], 0.0075, 18, 8), MAT.chrome); add(rod(v(s * 0.205, 0.334, 0.482), v(s * 0.262, 0.335, 0.486), 0.013, 0.013, 12), MAT.rubber);
    // clignotant arrière et support de garde-boue
    add(rod(v(s * 0.1, 0.63, -0.86), v(s * 0.17, 0.635, -0.88), 0.006), MAT.chrome); add(new THREE.SphereGeometry(0.026, 8, 5).scale(1, 1, 1.25).translate(s * 0.178, 0.635, -0.885), MAT.chrome); add(new THREE.SphereGeometry(0.0225, 8, 4).scale(1, 1, 0.8).translate(s * 0.178, 0.635, -0.906), MAT.amber);
    add(tube([v(s * 0.118, 0.63, -0.5), v(s * 0.122, 0.66, -0.68), v(s * 0.12, 0.6, -0.9)], 0.009, 14, 8), MAT.chrome);
  }
  // réservoir en goutte, console, bouchon, filets crème
  const T = [[0.4, 0.835, 0.03, 0.02, 0.03, 2.2], [0.37, 0.838, 0.078, 0.056, 0.05, 2.3], [0.3, 0.838, 0.118, 0.083, 0.072, 2.5], [0.2, 0.822, 0.132, 0.088, 0.078, 2.6], [0.1, 0.795, 0.118, 0.078, 0.07, 2.5], [0.02, 0.766, 0.088, 0.058, 0.05, 2.3], [-0.05, 0.742, 0.05, 0.034, 0.03, 2.2], [-0.075, 0.733, 0.02, 0.012, 0.014, 2]];
  add(body(T, 40, 48), MAT.paint);
  add(body(T.slice(1, 7).map(([z, y, w, hu, hd, e]) => [z, y + 0.006, w + 0.006, 0.011, 0.009, 4]), 34, 24), MAT.cream);
  add(body([[0.34, 0.905, 0.012, 0.004, 0.02, 2.4], [0.28, 0.922, 0.032, 0.007, 0.03, 3], [0.15, 0.902, 0.036, 0.007, 0.03, 3], [0.02, 0.83, 0.022, 0.006, 0.03, 3], [-0.03, 0.783, 0.008, 0.003, 0.02, 2.4]], 20, 20), MAT.chrome);
  add(lathe([[0.001, 0.02], [0.02, 0.019], [0.029, 0.013], [0.031, 0.004], [0.031, -0.012]], 28).rotateX(-0.12).translate(0, 0.932, 0.21), MAT.chrome);
  // selle creusée, dosseret, passepoil, pouf arrière
  add(body([[0.03, 0.735, 0.03, 0.012, 0.03, 2.6], [-0.02, 0.715, 0.075, 0.012, 0.045, 2.8], [-0.12, 0.69, 0.118, 0.008, 0.05, 3], [-0.2, 0.682, 0.142, 0.014, 0.05, 3], [-0.3, 0.688, 0.15, 0.03, 0.05, 3], [-0.38, 0.705, 0.142, 0.075, 0.055, 2.8], [-0.425, 0.72, 0.122, 0.082, 0.055, 2.6], [-0.455, 0.71, 0.06, 0.04, 0.03, 2.2]], 32, 34), MAT.leather);
  add(body([[-0.46, 0.725, 0.05, 0.012, 0.03, 2.4], [-0.51, 0.725, 0.095, 0.022, 0.05, 2.8], [-0.62, 0.722, 0.1, 0.022, 0.05, 3], [-0.7, 0.7, 0.085, 0.016, 0.05, 2.8], [-0.735, 0.685, 0.04, 0.006, 0.03, 2.3]], 18, 26), MAT.leather);
  add(body([[0.025, 0.712, 0.03, 0.006, 0.006, 2.4], [-0.02, 0.692, 0.079, 0.006, 0.006, 3], [-0.12, 0.663, 0.122, 0.006, 0.006, 3], [-0.2, 0.654, 0.146, 0.006, 0.006, 3], [-0.3, 0.66, 0.154, 0.006, 0.006, 3], [-0.39, 0.672, 0.144, 0.006, 0.006, 3], [-0.45, 0.684, 0.07, 0.006, 0.006, 2.4]], 28, 16), MAT.seam);
  // garde-boue arrière, plaque nue, support du feu
  add(fender(AXLE_R, R + 0.012, 0.112, 0.75, 3.02, 0.075), MAT.paint);
  add(plate(-0.95, 0.52, 0.02, -0.97, 0.46, 0.02, -0.06, 0.12, 0.004), MAT.engine); add(body([[-0.975, 0.625, 0.03, 0.02, 0.02, 2.5], [-0.995, 0.62, 0.045, 0.028, 0.028, 2.6], [-1.012, 0.616, 0.046, 0.029, 0.029, 2.6]], 6, 24), MAT.chrome);
  // moteur : carter, boîte, carter primaire à gauche, distribution à droite
  add(rod(v(-0.095, 0.335, 0.05), v(0.095, 0.335, 0.05), 0.125, 0.125, 36), MAT.engine); add(plate(0.02, 0.33, 0.085, -0.24, 0.35, 0.09, -0.08, 0.16, 0.014), MAT.engine);
  add(plate(0.05, 0.335, 0.088, -0.22, 0.345, 0.1, 0.092, 0.05, 0.016), MAT.chrome); for (const [z, y, r] of [[0.05, 0.335, 0.05], [-0.22, 0.345, 0.062]]) add(rod(v(0.15, y, z), v(0.164, y, z), r, r * 0.86, 28), MAT.alu);
  add(plate(0.06, 0.34, 0.095, 0.02, 0.36, 0.09, -0.092, 0.035, 0.014), MAT.chrome); add(rod(v(-0.138, 0.335, 0.055), v(-0.152, 0.335, 0.055), 0.052, 0.042, 28), MAT.engine); add(rod(v(-0.09, 0.35, -0.23), v(-0.13, 0.35, -0.23), 0.07, 0.06, 28), MAT.alu);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; add(rod(v(-0.15, 0.335 + Math.sin(a) * 0.036, 0.055 + Math.cos(a) * 0.036), v(-0.156, 0.335 + Math.sin(a) * 0.036, 0.055 + Math.cos(a) * 0.036), 0.0045, 0.0045, 6), MAT.chrome); }
  // deux cylindres en V à ailettes, culasses, cache-culbuteurs, tiges
  for (const s of [-1, 1]) {
    const tilt = s * 0.39, put = g => g.rotateX(tilt).translate(0, 0.335, 0.05), prof = [[0.05, 0.1]];
    for (let i = 0; i < 6; i++) { const y = 0.13 + i * 0.022, r = 0.076 + 0.008 * Math.sin(i / 5 * PI); prof.push([0.058, y], [r, y + 0.003], [r, y + 0.01], [0.058, y + 0.013]); } prof.push([0.05, 0.262]);
    add(put(lathe(prof, 25).scale(1.06, 1, 1)), MAT.alu);
    const top = body([[-0.074, 0, 0.05, 0.02, 0.018, 3], [-0.06, 0, 0.076, 0.03, 0.022, 3.6], [0, 0, 0.083, 0.036, 0.024, 3.8], [0.06, 0, 0.076, 0.03, 0.022, 3.6], [0.074, 0, 0.05, 0.02, 0.018, 3]], 5, 26);
    add(put(top.clone().translate(0, 0.283, 0)), MAT.engine); add(put(top.scale(0.94, 0.86, 0.94).translate(0, 0.315, 0)), MAT.chrome);
    for (const k of [-0.018, 0.018]) add(put(rod(v(-0.092, 0.09, k), v(-0.072, 0.29, k * 1.3), 0.0068, 0.0068, 10)), MAT.chrome);
    for (const x of [-0.05, 0.05]) for (const z of [-0.045, 0.045]) add(put(rod(v(x, 0.335, z), v(x, 0.351, z), 0.0065, 0.0065, 6)), MAT.steel);
    add(put(rod(v(0.075, 0.29, 0), v(0.118, 0.305, 0), 0.009, 0.0055, 10)), MAT.black); // bougie
  }
  // filtre à air rond, batterie, transmission par courroie
  add(rod(v(-0.05, 0.53, 0.05), v(-0.105, 0.53, 0.05), 0.03, 0.03, 16), MAT.alu); add(lathe([[0.001, 0.046], [0.045, 0.045], [0.066, 0.038], [0.074, 0.026], [0.074, 0.004], [0.06, 0]], 36).rotateZ(PI / 2).translate(-0.1, 0.53, 0.05), MAT.chrome);
  add(rod(v(-0.144, 0.53, 0.05), v(-0.149, 0.53, 0.05), 0.03, 0.026, 28), MAT.paint);
  add(plate(-0.29, 0.5, 0.055, -0.33, 0.5, 0.055, -0.088, 0.176, 0.012), MAT.black); for (const s of [-1, 1]) add(plate(-0.29, 0.5, 0.034, -0.33, 0.5, 0.034, s > 0 ? 0.1 : -0.106, 0.004, 0.003), MAT.chrome);
  { const y0 = 0.345, y1 = AXLE_R.y, pts = []; for (let i = 0; i <= 8; i++) { const a = PI / 2 - i / 8 * PI; pts.push(v(0.094, y0 + Math.sin(a) * 0.055, -0.22 + Math.cos(a) * 0.055)); } for (let i = 0; i <= 10; i++) { const a = -PI / 2 - i / 10 * PI; pts.push(v(0.094, y1 + Math.sin(a) * 0.108, AXLE_R.z + Math.cos(a) * 0.108)); }
    const w = 0.012, t = 0.005, N = pts.length; add(skin([...Array(N + 1).keys()].map(i => { const q = pts[i % N], a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], n = v(0, b.z - a.z, a.y - b.y).normalize().multiplyScalar(t / 2); return [v(q.x - w, q.y - n.y, q.z - n.z), v(q.x + w, q.y - n.y, q.z - n.z), v(q.x + w, q.y + n.y, q.z + n.z), v(q.x - w, q.y + n.y, q.z + n.z)]; }), false), MAT.rubber); }
  // deux échappements superposés à droite : coudes puis silencieux évasés, bouts sombres
  for (const [i, pts] of [[0, [v(-0.055, 0.565, 0.19), v(-0.12, 0.55, 0.265), v(-0.165, 0.42, 0.29), v(-0.178, 0.27, 0.19), v(-0.178, 0.225, 0.02), v(-0.176, 0.222, -0.34)]], [1, [v(-0.06, 0.565, -0.09), v(-0.125, 0.55, -0.1), v(-0.168, 0.44, -0.1), v(-0.18, 0.345, -0.18), v(-0.178, 0.325, -0.34)]]]) {
    add(tube(pts, 0.0225, 40, 16), MAT.chrome); add(rod(pts[0].clone().lerp(pts[1], 0.05), pts[0].clone().lerp(pts[1], 0.25), 0.033, 0.03, 18), MAT.alu);
    const e = pts.at(-1), L = i ? 0.6 : 0.7, muf = lathe([[0.0225, 0], [0.034, 0.06], [0.039, 0.12], [0.039, L - 0.12], [0.05, L], [0.046, L + 0.001], [0.035, L - 0.08]], 30);
    add(muf.rotateX(-PI / 2 + 0.035).translate(e.x, e.y, e.z + 0.02), MAT.chrome); add(new THREE.CylinderGeometry(0.036, 0.036, 0.003, 15).rotateX(-PI / 2 + 0.035).translate(e.x, e.y + 0.035 * (L - 0.07), e.z + 0.02 - (L - 0.07)), MAT.black);
    add(rod(v(-0.112, 0.31, -0.42), v(e.x + 0.03, e.y + 0.012, -0.5), 0.008), MAT.black);
  }
  add(rod(v(-0.135, AXLE_R.y, AXLE_R.z), v(0.135, AXLE_R.y, AXLE_R.z), 0.013, 0.013, 14), MAT.chrome); add(plate(AXLE_R.z + 0.1, AXLE_R.y + 0.05, 0.028, AXLE_R.z + 0.115, AXLE_R.y, 0.024, -0.052, 0.03, 0.006), MAT.engine);
  // béquille repliée, câbles
  add(rod(v(0.12, 0.17, 0.06), v(0.15, 0.15, -0.2), 0.009, 0.007, 8), MAT.steel);
  add(tube([v(0.03, 0.93, 0.4), v(0.07, 0.86, 0.46), v(0.06, 0.72, 0.42), v(0.075, 0.5, 0.36)], 0.0045, 18, 6), MAT.wall);
  return P;
}
/** Pots : bouts des deux silencieux (la fumée part d'ici). */
export const TAILPIPES = [v(-0.176, 0.245, -1.03), v(-0.178, 0.345, -0.93)];

function pack(parts, inv = null) {
  const out = parts.map(([g, m]) => {
    outward(g); if (inv) g.applyMatrix4(inv);
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    if (packSurface(g, m) !== surfaceMat) throw Error("moto : matière hors palette"); return g;
  });
  const g = mergeGeometries(out, false); for (const o of out) o.dispose(); g.computeBoundingSphere(); return g;
}
function lamps() { // phare et feu arrière : une seule matière non éclairée, couleur par sommet
  const paint = (g, r, gr, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return outward(g); };
  const lens = lathe([[0.088, 0.012], [0.07, 0.03], [0.04, 0.041], [0.001, 0.045]], 40).rotateX(PI / 2).translate(0, 0.815, 0.606), tail = body([[-1.012, 0.616, 0.04, 0.023, 0.023, 2.6], [-1.024, 0.616, 0.035, 0.02, 0.02, 2.6], [-1.03, 0.616, 0.018, 0.01, 0.01, 2.4]], 6, 22);
  const o = [paint(lens, 1.6, 1.5, 1.25), paint(tail, 1.5, 0.05, 0.03)], g = mergeGeometries(o, false); for (const x of o) x.dispose(); return g;
}

/** Reflets de studio (petite image dessinée ici) pour les scènes sans environnement : sans eux, un métal lisse reste noir. */
function studioMat() {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128; const x = cv.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128);
  for (const [t, c] of [[0, "#dfe9f5"], [0.28, "#8fa6bf"], [0.46, "#e8eef4"], [0.5, "#f6efe4"], [0.53, "#4a4640"], [0.75, "#1d1c1e"], [1, "#0e0e10"]]) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  x.fillStyle = "#fff"; for (const [a, b, w, h] of [[28, 14, 34, 20], [120, 8, 50, 14], [198, 20, 22, 26]]) x.fillRect(a, b, w, h); x.fillStyle = "rgba(20,24,30,0.65)"; for (const [a, w, h] of [[8, 18, 14], [70, 30, 9], [150, 14, 18], [215, 28, 11]]) x.fillRect(a, 64 - h, w, h);
  const env = new THREE.CanvasTexture(cv); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace;
  const m = surfaceMat.clone(); m.userData = { shared: true }; m.envMap = env; m.envMapIntensity = 1.1; return m;
}
// Modèle partagé par tous les pilotes. Quand le dernier descend, la carte graphique est libérée ; les formes restent en mémoire
// (les reconstruire à chaque emote figeait l'image 8 à 19 ms).
let shared = null, users = 0;
export function bikeForms() {
  if (!shared) {
    const inv = new THREE.Matrix4().makeRotationX(RAKE).setPosition(HEAD).invert();
    shared = { frame: pack(frame()), steer: pack(steering(), inv), front: pack(wheel(0.058, true)), rear: pack(wheel(0.078, false)), lamps: lamps(), lampMat: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  }
  return shared;
}
export function acquireBike() {
  const S = bikeForms(); users++;
  const bike = new THREE.Group(), steer = new THREE.Group(), mk = (g, p, m = surfaceMat, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; p.add(o); return o; };
  mk(S.frame, bike); steer.position.copy(HEAD); steer.rotation.set(RAKE, 0, 0); mk(S.steer, steer); bike.add(steer);
  const front = mk(S.front, steer), rear = mk(S.rear, bike); front.position.set(0, -AXLE_F.distanceTo(HEAD), 0); rear.position.copy(AXLE_R); mk(S.lamps, bike, S.lampMat, false);
  let live = true;
  return { bike, studio() { S.studio ||= studioMat(); bike.traverse(o => { if (o.material === surfaceMat) o.material = S.studio; }); }, steer, front, rear, /** guidon : angle autour de la colonne */ turn(a) { steer.rotation.y = a; },
    /** poignée (droite si sx < 0) en repère moto, guidon tourné compris */
    grip(sx, out, axis) { const m = steer.matrix; steer.updateMatrix(); for (const [o, src, w] of [[out, RIDE.grip, 1], [axis, RIDE.gripAxis, 0]]) { o.copy(src); if (sx > 0) o.x = -o.x; gripV.copy(o); if (w) gripV.sub(HEAD); gripV.applyAxisAngle(X, -RAKE); if (w) gripV.applyMatrix4(m); else gripV.transformDirection(m); o.copy(gripV); } },
    release() { if (!live) return; live = false; bike.removeFromParent(); if (--users) return; for (const k of ["frame", "steer", "front", "rear", "lamps", "lampMat"]) S[k].dispose(); S.studio?.envMap.dispose(); S.studio?.dispose(); S.studio = null; } };
}
const gripV = v(), X = v(1, 0, 0);
/** Triangles envoyés à la carte graphique : 0 quand personne ne roule. */
export const bikeTriangles = () => shared && users ? ["frame", "steer", "front", "rear", "lamps"].reduce((n, k) => n + shared[k].index.count / 3, 0) : 0;
