// Atelier de la Saison 1 : sculpter des accessoires détaillés sans alourdir le jeu.
// Toutes les pièces opaques d'un objet (mates, brillantes, métal, lumineuses) partagent UNE matière : la couleur est dans
// les sommets, la rugosité, le métal et la lueur sont lus dans une petite palette. Un sac entier tient en un à trois dessins.
// Rien n'est construit au démarrage : chaque modèle naît au premier équipement, puis ses formes sont partagées.
import * as T from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { SoftBox } from "./outfitBatch.js";

export const { sin, cos, PI, abs, min, max, sqrt, hypot, atan2, floor } = Math, TAU = 2 * PI;
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rnd = i => { const v = sin(i * 127.1 + 311.7) * 43758.5453; return v - floor(v); };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// ---------- Matière commune ----------
const SLOTS = 256, GLOW = 3, pbr = new Uint8Array(SLOTS * 4), lum = new Uint8Array(SLOTS * 4), slots = new Map();
const palette = (data, srgb) => { const t = new T.DataTexture(data, SLOTS, 1); if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
const pbrTex = palette(pbr, false), lumTex = palette(lum, true);
const LOOK = { vertexColors: true, roughness: 1, metalness: 1, roughnessMap: pbrTex, metalnessMap: pbrTex, emissive: 0xffffff, emissiveMap: lumTex, emissiveIntensity: GLOW };
const clock = { value: 0 };
export const now = () => clock.value = performance.now() / 1000;
/** Même matière, dont les sommets ondulent (tissu, ailes, tentacules) : attribut « sway » = direction × amplitude, puis phase et vitesse. */
class Swaying extends T.MeshStandardMaterial {
  onBeforeCompile(sh) {
    sh.uniforms.uTime = clock;
    sh.vertexShader = "uniform float uTime;\nattribute vec4 sway;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n  float swayK = floor(sway.w / 8.0);\n  transformed += sway.xyz * sin(uTime * (0.5 + 0.5 * swayK) + sway.w - 8.0 * swayK);");
  }
  customProgramCacheKey() { return "atelier-ondule"; }
}
const matter = new T.MeshStandardMaterial(LOOK), wavy = new Swaying(LOOK);
matter.userData.shared = wavy.userData.shared = true;
/** Matières des sacs et objets de l'atelier, pour préparer leur shader (warmup.js) : la commune, l'ondulante, l'étoffe imprimée qui ondule. */
export const atelierMats = map => [matter, wavy, new Swaying({ map, side: T.DoubleSide })];
const tint = new T.Color(), tint2 = new T.Color();
function slotOf({ r = 0.5, m = 0, e = null, k = 1 }) {
  const a = Math.round(255 * r), b = Math.round(255 * m), h = e ? tint.set(e).multiplyScalar(k / GLOW).getHex() : 0, key = a + "," + b + "," + h;
  let s = slots.get(key);
  if (s === undefined) {
    if (slots.size >= SLOTS) return 0;
    slots.set(key, s = slots.size);
    pbr.set([255, a, b, 255], s * 4); lum.set([h >> 16, h >> 8 & 255, h & 255, 255], s * 4);
    pbrTex.needsUpdate = lumTex.needsUpdate = true;
  }
  return s;
}

// ---------- Couleurs ----------
const colors = new Map();
const col = c => { let q = colors.get(c); if (!q) colors.set(c, q = new T.Color(c)); return q; };
/** Dégradé le long d'un axe du modèle (x, y ou z), entre les cotes a et b. */
export const fade = (axis, a, b, ...list) => {
  const L = list.map(col), n = L.length - 1, i = "xyz".indexOf(axis);
  return (p, out) => { const u = clamp((p.getComponent(i) - a) / (b - a)) * n, j = min(n - 1, floor(u)), t = u - j; return out.copy(L[j]).lerp(L[j + 1], t * t * (3 - 2 * t)); };
};
/** Ondulation d'un sommet : direction × amplitude, phase, vitesse (0 lente … 15 très rapide). */
export const sway = (out, x, y, z, phase = 0, speed = 3) => out.set(x, y, z, ((phase % TAU) + TAU) % TAU + 8 * floor(speed));

// ---------- Formes ----------
export const ball = (r = 1, w = 18, h = 12) => new T.SphereGeometry(r, w, h);
export const dome = (r = 1, w = 20, h = 8, k = 0.5) => new T.SphereGeometry(r, w, h, 0, TAU, 0, PI * k);
export const rbox = (w, h, d, r = 0.015) => new SoftBox(w, h, d, 2, r);
export const box = (w, h, d) => new T.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 20, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);
export const ring = (r, t, n = 32, k = 8, arc = TAU) => new T.TorusGeometry(r, t, k, n, arc);
export const gem = (r, d = 0) => new T.OctahedronGeometry(r, d);
/** Forme tournée : profil [rayon, hauteur] de bas en haut. fine > 0 : profil lissé en autant de points. Un point répété garde une arête. */
export function lathe(pts, seg = 28, fine = 0) {
  const P = pts.map(([a, b]) => new T.Vector2(max(1e-4, a), b));
  return new T.LatheGeometry(fine ? new T.SplineCurve(P).getPoints(fine) : P, seg);
}
/** Même forme tournée, découpée en n fuseaux de couleurs franches (ballons, chapiteaux, jupes de papier). */
export function panels(k, pts, n, cols, { seg = 3, fine = 0, ...look } = {}, ...where) {
  const P0 = pts.map(([a, b]) => new T.Vector2(max(1e-4, a), b)), P1 = fine ? new T.SplineCurve(P0).getPoints(fine) : P0;
  for (let i = 0; i < n; i++) k.add(new T.LatheGeometry(P1, seg, i / n * TAU, TAU / n), { ...look, c: cols[i % cols.length] }, ...where);
}
/** Peau tendue sur des anneaux de points [x, y, z] (même nombre partout), bouts fermés. */
export function loft(rings, caps = true) {
  const n = rings.length, m = rings[0].length, pos = new Float32Array(n * m * 3), idx = [];
  rings.forEach((r, i) => r.forEach((q, j) => pos.set(q, (i * m + j) * 3)));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); }
  if (caps) for (const [o, f] of [[0, 1], [(n - 1) * m, 0]]) for (let j = 1; j < m - 1; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Capsule entre deux points, rayons différents aux deux bouts. */
export const limb = (a, b, ra, rb = ra, seg = 6, rad = 12) => tube([a, b], t => mix(ra, rb, t), { seg, rad });
/** Tube le long d'une courbe lissée. r : rayon ou fonction(t) ; sec(angle, t) : forme de la section (1 = ronde) ; bouts arrondis.
 *  side : direction fixe de la largeur (sangles, rubans), sinon la section suit la courbe sans se tordre. */
export function tube(points, r = 0.01, { seg = 24, rad = 8, closed = false, sec = null, cap = true, side = null } = {}) {
  const P = points.map(p => p.isVector3 ? p : V(...p)), curve = new T.CatmullRomCurve3(P, closed, "centripetal"), F = curve.computeFrenetFrames(seg, closed), R = typeof r === "function" ? r : () => r;
  if (side) for (let i = 0; i <= seg; i++) { const D = F.tangents[i]; F.normals[i].set(...side).addScaledVector(D, -F.normals[i].dot(D)).normalize(); F.binormals[i].crossVectors(D, F.normals[i]); }
  const rows = [], put = (t, q, k, push) => rows.push([curve.getPointAt(t), F.normals[q], F.binormals[q], F.tangents[q], R(t) * k, push, t]);
  if (!closed && cap) for (const a of [0.15, 0.7, 1.15]) put(0, 0, sin(a), -cos(a) * R(0));
  for (let i = 0; i <= seg; i++) put(i / seg, i, 1, 0);
  if (!closed && cap) for (const a of [1.15, 0.7, 0.15]) put(1, seg, sin(a), cos(a) * R(1));
  const n = rows.length, pos = new Float32Array(n * rad * 3), idx = [];
  rows.forEach(([c, N, B, D, rr, push, t], i) => {
    for (let j = 0; j < rad; j++) {
      const a = j / rad * TAU, q = rr * (sec ? sec(a, t) : 1), x = cos(a) * q, y = sin(a) * q, o = (i * rad + j) * 3;
      pos[o] = c.x + N.x * x + B.x * y + D.x * push; pos[o + 1] = c.y + N.y * x + B.y * y + D.y * push; pos[o + 2] = c.z + N.z * x + B.z * y + D.z * push;
    }
    if (i < n - 1) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad; idx.push(a, b, a + rad, b, b + rad, a + rad); }
  });
  if (!closed) for (const [o, f] of [[0, 1], [(n - 1) * rad, 0]]) for (let j = 1; j < rad - 1; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Sangle ou ruban plat : largeur w, épaisseur e, posé le long des points ; side : direction de la largeur. */
export function band(points, w = 0.04, e = 0.008, { seg = 14, side = [1, 0, 0], closed = false } = {}) {
  const half = w / 2, k = e / (typeof w === "function" ? w(0.5) : w), sec = a => { const c = abs(cos(a)), s = abs(sin(a)) / k; return 1 / (c ** 5 + s ** 5) ** 0.2; };
  return tube(points, typeof w === "function" ? t => w(t) / 2 : half, { seg, rad: 12, side, closed, sec, cap: false });
}
/** Ligne brisée dont les coins sont à peine arrondis (moulures, câbles, cadres). */
export function rail(pts, c = 0.008, closed = true) {
  const out = [], n = pts.length, P = pts.map(p => V(...p));
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = P[i], b = P[(i + 1) % n], l = a.distanceTo(b), k = min(0.32, c / l), m = max(1, floor(l / 0.05));
    if (!closed && !i) out.push(a.clone());
    for (let j = 0; j <= m; j++) out.push(a.clone().lerp(b, mix(k, 1 - k, j / m)));
    if (!closed && i === n - 2) out.push(b.clone());
  }
  return out;
}
/** Déplace les sommets (fn modifie le point) puis relisse : plis, festons, bosses. */
export function sculpt(g, fn) {
  const A = g.attributes.position, p = V(); for (let i = 0; i < A.count; i++) { fn(p.fromBufferAttribute(A, i), i); A.setXYZ(i, p.x, p.y, p.z); }
  if (g.attributes.uv && g.index) { // les deux bords d'une forme tournée se touchent : même normale des deux côtés
    g.computeVertexNormals(); const N = g.attributes.normal, seen = new Map();
    for (let i = 0; i < A.count; i++) { const key = `${A.getX(i).toFixed(5)},${A.getY(i).toFixed(5)},${A.getZ(i).toFixed(5)}`, j = seen.get(key); if (j === undefined) { seen.set(key, i); continue; } const x = N.getX(i) + N.getX(j), y = N.getY(i) + N.getY(j), z = N.getZ(i) + N.getZ(j), l = hypot(x, y, z) || 1; for (const q of [i, j]) N.setXYZ(q, x / l, y / l, z / l); }
  } else g.computeVertexNormals();
  return g;
}
/** Surface f(u, v) → [x, y, z] avec une épaisseur (voile, pétale, aile). */
export function sheet(f, nu = 12, nv = 12, thick = 0.004) {
  const w = nu + 1, h = nv + 1, n = w * h, pos = new Float32Array(n * 6), idx = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) pos.set(f(i / nu, j / nv), (j * w + i) * 3);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const face = new T.BufferGeometry(); face.setAttribute("position", new T.BufferAttribute(pos.slice(0, n * 3), 3)); face.setIndex(idx); face.computeVertexNormals();
  const N = face.attributes.normal.array, nor = new Float32Array(n * 6), all = idx.slice();
  for (let i = 0; i < n * 3; i++) { pos[n * 3 + i] = pos[i] - N[i] * thick; nor[i] = N[i]; nor[n * 3 + i] = -N[i]; }
  for (let i = 0; i < idx.length; i += 3) all.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
  const edge = (a, b) => all.push(a, a + n, b, b, a + n, b + n);
  for (let i = 0; i < nu; i++) { edge(i, i + 1); edge(nv * w + i + 1, nv * w + i); }
  for (let j = 0; j < nv; j++) { edge((j + 1) * w, j * w); edge(j * w + nu, (j + 1) * w + nu); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setIndex(all); return g;
}
/** Plaque découpée, bords arrondis. shape : T.Shape ou liste de points [x, y]. */
export function plate(shape, depth = 0.02, bevel = 0.005, { curve = 8, steps = 2, crease = 0.75 } = {}) {
  const s = Array.isArray(shape) ? new T.Shape(shape.map(([x, y]) => new T.Vector2(x, y))) : shape, d = max(1e-4, depth - 2 * bevel);
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: curve });
  g.translate(0, 0, -d / 2); g.deleteAttribute("uv"); return toCreasedNormals(g, crease);
}
/** Contour lissé passant par des points [x, y]. */
export const outline = (pts, n = 40) => new T.Shape(new T.SplineCurve([...pts, pts[0]].map(([x, y]) => new T.Vector2(x, y))).getPoints(n).slice(0, -1));
export const starShape = (R, r = R * 0.45, n = 5, turn = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = i * PI / n + turn, q = i % 2 ? r : R; return [sin(a) * q, cos(a) * q]; });
export function heartShape(s) { const h = new T.Shape(); h.moveTo(0, -0.95 * s); h.bezierCurveTo(-0.35 * s, -0.62 * s, -1.02 * s, -0.2 * s, -1.0 * s, 0.32 * s); h.bezierCurveTo(-0.98 * s, 0.86 * s, -0.25 * s, 1.0 * s, 0, 0.46 * s); h.bezierCurveTo(0.25 * s, 1.0 * s, 0.98 * s, 0.86 * s, 1.0 * s, 0.32 * s); h.bezierCurveTo(1.02 * s, -0.2 * s, 0.35 * s, -0.62 * s, 0, -0.95 * s); return h; }
export function roundRect(w, h, r) { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5); return s; }

// ---------- Pâte à modeler : volumes fondus les uns dans les autres (nuages, créatures, crème) ----------
// Chaque pièce : { p, r, s } boule (s : étirement), { a, b, r, r2 } boudin, { p, h, r } bloc arrondi (h : demi-tailles), { p, R, r, ax } anneau.
// c : couleur, k : douceur de la jonction, cut : creuse au lieu d'ajouter.
function distance(q, x, y, z) {
  if (q.a) {
    const ax = x - q.a[0], ay = y - q.a[1], az = z - q.a[2], bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2], h = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz));
    return hypot(ax - bx * h, ay - by * h, az - bz * h) - mix(q.r, q.r2 ?? q.r, h);
  }
  let u = x - q.p[0], v = y - q.p[1], w = z - q.p[2];
  if (q.m) { const m = q.m, a = u, b = v, c = w; u = m[0] * a + m[1] * b + m[2] * c; v = m[3] * a + m[4] * b + m[5] * c; w = m[6] * a + m[7] * b + m[8] * c; }
  if (q.h) { const dx = abs(u) - q.h[0] + q.r, dy = abs(v) - q.h[1] + q.r, dz = abs(w) - q.h[2] + q.r; return hypot(max(dx, 0), max(dy, 0), max(dz, 0)) + min(0, max(dx, dy, dz)) - q.r; }
  if (q.R) { const [i, j, l] = q.ax === "x" ? [v, w, u] : q.ax === "z" ? [u, v, w] : [u, w, v]; return hypot(hypot(i, j) - q.R, l) - q.r; }
  if (!q.s) return hypot(u, v, w) - q.r;
  const a = q.r * q.s[0], b = q.r * q.s[1], c = q.r * q.s[2], k0 = hypot(u / a, v / b, w / c), k1 = hypot(u / (a * a), v / (b * b), w / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
}
export function clay(L, { cell = 0.013, k = 0.02, soft = 0.008, ao = 0.55 } = {}) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const q of L) {
    if (q.rot) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...q.rot)).elements; q.m = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]; }
    if (q.cut) continue;
    const pts = q.a ? [[q.a, q.r], [q.b, q.r2 ?? q.r]] : [[q.p, q.h ? hypot(...q.h) : q.R ? q.R + q.r : q.r * (q.s ? (q.m ? max(...q.s) : 1) : 1)]];
    for (const [c, r] of pts) for (let i = 0; i < 3; i++) { const e = q.s && !q.m && !q.a ? r * q.s[i] : r; lo[i] = min(lo[i], c[i] - e); hi[i] = max(hi[i], c[i] + e); }
  }
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 5, ny = Math.ceil((hi[1] - lo[1]) / cell) + 5, nz = Math.ceil((hi[2] - lo[2]) / cell) + 5;
  const field = (x, y, z) => {
    let d = 9;
    for (const q of L) { const e = distance(q, x, y, z), kk = q.k ?? k; if (q.cut) { const h = clamp(0.5 - 0.5 * (d + e) / kk); d = mix(d, -e, h) + kk * h * (1 - h); } else { const h = clamp(0.5 + 0.5 * (e - d) / kk); d = mix(e, d, h) - kk * h * (1 - h); } }
    return d;
  };
  const F = new Float32Array(nx * ny * nz), at = (i, j, l) => i + nx * (j + ny * l), X = i => lo[0] + (i - 2) * cell, Y = j => lo[1] + (j - 2) * cell, Z = l => lo[2] + (l - 2) * cell;
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, l)] = field(X(i), Y(j), Z(l));
  const ids = new Int32Array(F.length).fill(-1), pos = [], idx = [];
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, u = e & 1, w = e >> 1 & 1, a = ax === 0 ? [0, u, w] : ax === 1 ? [u, 0, w] : [u, w, 0], b = a.slice(); b[ax] = 1;
      const fa = F[at(i + a[0], j + a[1], l + a[2])], fb = F[at(i + b[0], j + b[1], l + b[2])];
      if (fa < 0 === fb < 0) continue;
      const t = fa / (fa - fb); sx += mix(a[0], b[0], t); sy += mix(a[1], b[1], t); sz += mix(a[2], b[2], t); n++;
    }
    if (n) { ids[at(i, j, l)] = pos.length / 3; pos.push(X(i + sx / n), Y(j + sy / n), Z(l + sz / n)); }
  }
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f0 = F[at(i, j, l)] < 0;
    for (let ax = 0; ax < 3; ax++) {
      const f1 = F[at(i + (ax === 0), j + (ax === 1), l + (ax === 2))] < 0; if (f0 === f1) continue;
      const q = ax === 0 ? [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] : ax === 1 ? [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]] : [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], v = q.map(([a, b, c]) => ids[at(i - a, j - b, l - c)]);
      if (f0) idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); else idx.push(v[0], v[2], v[1], v[0], v[3], v[2]);
    }
  }
  const n = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(n * 3), C = new Float32Array(n * 3), h = cell * 0.4, body = L.filter(q => !q.cut || q.c);
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz;
    for (let s = 0; s < 2; s++) {
      gx = field(x + h, y, z) - field(x - h, y, z); gy = field(x, y + h, z) - field(x, y - h, z); gz = field(x, y, z + h) - field(x, y, z - h);
      const g = hypot(gx, gy, gz) || 1; gx /= g; gy /= g; gz /= g;
      if (!s) { const d = clamp(field(x, y, z), -cell * 0.7, cell * 0.7); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = gx; N[i * 3 + 1] = gy; N[i * 3 + 2] = gz;
    let dm = 9; for (const q of body) dm = min(dm, abs(distance(q, x, y, z)));
    let w = 0, r = 0, g = 0, b = 0; for (const q of body) { const e = Math.exp(-(abs(distance(q, x, y, z)) - dm) / soft), c = col(q.c || "#ffffff"); w += e; r += c.r * e; g += c.g * e; b += c.b * e; }
    let o = 0; for (const s of [0.012, 0.03, 0.055]) o += clamp(1 - field(x + gx * s, y + gy * s, z + gz * s) / s) / 3;
    const u = 1 - ao * o; C[i * 3] = r / w * mix(1, u, 0.85); C[i * 3 + 1] = g / w * u; C[i * 3 + 2] = b / w * mix(1, u, 0.8);
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); g.setIndex(idx); g.userData.ao = true; return g;
}

// ---------- Assemblage ----------
const P = V(), Q = new T.Quaternion(), E = new T.Euler(), S = V(), M3 = new T.Matrix3(), p0 = V(), n0 = V(), l0 = V(), w4 = new T.Vector4();
const place = (x, y, z, rx, ry, rz, s) => new T.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), typeof s === "number" ? S.set(s, s, s) : S.set(...s));
export class Kit {
  constructor() { this.list = []; this.moving = []; this.extras = []; this.frame = null; }
  /** Pose une forme. look : couleur, dégradé, ou { c, r rugosité, m métal, e lueur, k force, w(p, out) ondulation }.
   *  c peut être une fonction (p, out, normale, position dans la forme). */
  add(geo, look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const m = place(x, y, z, rx, ry, rz, s); if (this.frame) m.premultiply(this.frame);
    this.list.push({ geo, look: typeof look === "object" && look ? look : { c: look }, m }); return this;
  }
  /** Suite de pièces dans un repère local. */
  at(x, y, z, rx, ry, rz, s, fn) { const old = this.frame, m = place(x, y, z, rx, ry, rz, s); this.frame = old ? m.premultiply(old) : m; fn(this); this.frame = old; return this; }
  /** Pièce mobile : fn(kit) la construit autour de son pivot, move(t, matrice) la fait bouger. */
  part(x, y, z, move, fn) { const k = new Kit(); fn(k); const m = place(x, y, z, 0, 0, 0, 1); if (this.frame) m.premultiply(this.frame); this.moving.push({ kit: k, m, move }); return this; }
  /** Pièce transparente (verre, bulle, gelée). */
  glass(geo, { c = "#ffffff", o = 0.25, r = 0.06, m = 0, e = null, k = 0.3, side = T.FrontSide, order = 1 } = {}, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const mt = place(x, y, z, rx, ry, rz, s); if (this.frame) mt.premultiply(this.frame);
    this.extras.push({ geo, m: mt, order, mat: new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, transparent: true, opacity: o, depthWrite: false, side, ...(e ? { emissive: e, emissiveIntensity: k } : {}) }) }); return this;
  }
  /** Pièce imprimée : draw(g, largeur, hauteur) peint l'image une fois ; glow : l'image éclaire ; tick(t, texture) l'anime. */
  print(geo, { w = 128, h = w, draw, r = 0.5, m = 0, glow = 0, tick = null, alpha = false, wave = null, side = T.FrontSide }, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const mt = place(x, y, z, rx, ry, rz, s); if (this.frame) mt.premultiply(this.frame);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h);
    const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4;
    if (wave) { const A = geo.attributes.position, W = new Float32Array(A.count * 4); for (let i = 0; i < A.count; i++) { wave(p0.fromBufferAttribute(A, i).applyMatrix4(mt), w4.set(0, 0, 0, 0)); w4.toArray(W, i * 4); } geo.setAttribute("sway", new T.BufferAttribute(W, 4)); }
    this.extras.push({ geo, m: mt, order: 0, map, tick, wave: !!wave, cast: !alpha, mat: new (wave ? Swaying : T.MeshStandardMaterial)({ map, side, roughness: r, metalness: m, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, color: 0x777777 } : {}), ...(alpha ? { transparent: true, depthWrite: false } : {}) }) }); return this;
  }
  /** Fusionne les pièces fixes : { geo, wave }. ao : ombre de contact calculée entre les pièces (0 : aucune). */
  bake(ao = 0.5) {
    let nv = 0, ni = 0, wave = false;
    for (const q of this.list) { const n = q.geo.attributes.position.count; nv += n; ni += q.geo.index ? q.geo.index.count : n; wave ||= !!q.look.w; }
    const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), rgb = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv < 65535 ? new Uint16Array(ni) : new Uint32Array(ni), sw = wave ? new Float32Array(nv * 4) : null, own = new Uint8Array(nv);
    let v = 0, t = 0;
    for (const { geo, look, m } of this.list) {
      const A = geo.attributes, n = A.position.count, u = (slotOf(look) + 0.5) / SLOTS, c = look.c ?? "#ffffff", fn = typeof c === "function" ? c : null, flat = fn || Array.isArray(c) ? null : col(c), mirror = m.determinant() < 0;
      M3.getNormalMatrix(m);
      for (let i = 0; i < n; i++) {
        const j = v + i, o = j * 3; p0.fromBufferAttribute(A.position, i).applyMatrix4(m); n0.fromBufferAttribute(A.normal, i).applyMatrix3(M3).normalize();
        pos[o] = p0.x; pos[o + 1] = p0.y; pos[o + 2] = p0.z; nor[j * 4] = n0.x * 32767; nor[j * 4 + 1] = n0.y * 32767; nor[j * 4 + 2] = n0.z * 32767; uv[j * 2] = u; uv[j * 2 + 1] = 0.5;
        const q = fn ? fn(p0, tint2, n0, l0.fromBufferAttribute(A.position, i)) || tint2 : flat; let r = q.r, g = q.g, b = q.b; if (A.color) { r *= A.color.getX(i); g *= A.color.getY(i); b *= A.color.getZ(i); }
        rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b; own[j] = geo.userData.ao || look.e || look.flat ? 1 : 0;
        if (look.w) { look.w(p0, w4.set(0, 0, 0, 0)); sw[j * 4] = w4.x; sw[j * 4 + 1] = w4.y; sw[j * 4 + 2] = w4.z; sw[j * 4 + 3] = w4.w; }
      }
      const ix = geo.index, k = ix ? ix.count : n;
      for (let i = 0; i < k; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2; idx[t++] = v + a; idx[t++] = v + (mirror ? d : b); idx[t++] = v + (mirror ? b : d); }
      v += n;
    }
    if (ao) shadeContacts(pos, nor, rgb, idx, own, ao);
    const C = new Uint16Array(nv * 4); for (let i = 0; i < nv; i++) { for (let j = 0; j < 3; j++) C[i * 4 + j] = clamp(rgb[i * 3 + j]) * 65535; C[i * 4 + 3] = 65535; }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 4, true)); g.setAttribute("color", new T.BufferAttribute(C, 4, true)); g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    if (sw) g.setAttribute("sway", new T.BufferAttribute(sw, 4));
    g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); if (sw) g.boundingSphere.radius *= 1.12; g.userData.shared = true; return { geo: g, wave };
  }
}
/** Ombre de contact : on range la surface dans une grille grossière, puis chaque sommet regarde s'il y a de la matière devant lui. */
function shadeContacts(pos, nor, rgb, idx, own, k) {
  const c = 0.021, seen = new Set(), key = (x, y, z) => (floor(x / c) + 512) + (floor(y / c) + 512) * 1024 + (floor(z / c) + 512) * 1048576, a = V(), b = V(), d = V();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromArray(pos, idx[i] * 3); b.fromArray(pos, idx[i + 1] * 3); d.fromArray(pos, idx[i + 2] * 3); const n = min(14, Math.ceil(max(a.distanceTo(b), b.distanceTo(d), d.distanceTo(a)) / (c * 0.8)));
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const s = u / n, t = v / n; seen.add(key(a.x + (b.x - a.x) * s + (d.x - a.x) * t, a.y + (b.y - a.y) * s + (d.y - a.y) * t, a.z + (b.z - a.z) * s + (d.z - a.z) * t)); }
  }
  for (let i = 0; i < pos.length / 3; i++) {
    if (own[i]) continue;
    const o = i * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2], nx = nor[i * 4] / 32767, ny = nor[i * 4 + 1] / 32767, nz = nor[i * 4 + 2] / 32767, ux = abs(ny) < 0.8 ? -nz : 1, uy = 0, uz = abs(ny) < 0.8 ? nx : 0, l = hypot(ux, uz) || 1, tx = ux / l, tz = uz / l, bx = ny * tz - nz * uy, by = nz * tx - nx * tz, bz = nx * uy - ny * tx;
    let q = 0, w = 0;
    for (const [s, t, f] of [[0, 0, 1.4], [0.7, 0, 1], [-0.7, 0, 1], [0, 0.7, 1], [0, -0.7, 1]]) for (const r of [2.1, 3.4, 5]) {
      const e = f / r, h = r * c; w += e; if (seen.has(key(x + (nx + tx * s + bx * t) * h, y + (ny + by * t) * h, z + (nz + tz * s + bz * t) * h))) q += e;
    }
    const u = 1 - k * q / w; rgb[o] *= mix(1, u, 0.86); rgb[o + 1] *= u; rgb[o + 2] *= mix(1, u, 0.82);
  }
}

// ---------- Modèles gardés en mémoire ----------
const library = new Map(), step = new T.Matrix4();
const isIdentity = new T.Matrix4();
/** Exemplaire d'un modèle : formes et matières partagées par tous les joueurs. build(kit) n'est appelé que la première fois. */
export function model(key, build, ao) {
  let L = library.get(key);
  if (!L) {
    const kit = new Kit(), one = (k, m = null, move = null) => {
      const out = []; if (k.list.length) { const { geo, wave } = k.bake(ao); out.push({ geo, mat: wave ? wavy : matter, m, move, cast: true, wave }); }
      for (const x of k.extras) { x.geo.applyMatrix4(x.m); x.geo.computeBoundingSphere(); x.geo.userData.shared = x.mat.userData.shared = true; out.push({ geo: x.geo, mat: x.mat, m, move, cast: x.cast ?? false, order: x.order, tick: x.tick, map: x.map, wave: x.wave }); }
      return out;
    };
    build(kit); L = one(kit); for (const q of kit.moving) L.push(...one(q.kit, q.m, q.move)); library.set(key, L);
  }
  const g = new T.Group();
  for (const q of L) {
    const o = new T.Mesh(q.geo, q.mat); o.castShadow = q.cast; o.matrixAutoUpdate = false; if (q.order) o.renderOrder = q.order;
    if (q.m) o.matrix.copy(q.m);
    if (q.move) o.onBeforeRender = () => { q.move(now(), step.copy(isIdentity)); o.matrixWorld.multiplyMatrices(g.matrixWorld, q.m).multiply(step); };
    else if (q.tick) o.onBeforeRender = () => q.tick(now(), q.map);
    else if (q.wave) o.onBeforeRender = now;
    g.add(o);
  }
  return g;
}
