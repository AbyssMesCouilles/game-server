// Vague 3, lot « tenues-e » : quatre tenues de la troisième collection créative. Marche à suivre : RECETTE.md, § 1.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as T from "three";
//   import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "../body.js";
//   import { shell, line } from "../oldBodies.js";
//   import { d, both, legs, arms, body, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
//   import { fade, trail, even, cells, bands, grid, cloth, ruffle, cover, pleats, drop, skull, cord, freckle } from "../sugarDefile.js";
// Contrôle du lot : LOT=tenues-e node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : une combinaison unie aux couleurs de la collection, pour que le jeu se lance et que la tenue s'équipe.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
import * as PROVISOIRE from "../sugarAtelierTenues.js";
const provisoireFiche = (coat, pants) => PROVISOIRE.fiche({ skin: "#f2c39f", coat, pants, shoe: "#3a2c34", trim: "#ffffff", face: { eyes: "#3f5f80", brow: "#5a3a2a", hair: "#5a3a2a", mouth: "#9a4a40" } });
const provisoireCoupe = morph => ({ morph, make(A, c) {
  PROVISOIRE.legs(A, [[-.1, .012, c.pants], [2.02, .014]]); PROVISOIRE.body(A, { pants: c.pants, top: c.coat, skin: c.skin });
  PROVISOIRE.arms(A, [[-.2, .02, c.coat], [1.62, .024], [1.62, 0, c.skin], [2, 0]]); A.shoes({ c: c.shoe, sole: "#ffffff" });
} });
// ===== fin du gabarit ================================================================================================

// ===== OUTILS : ballons, papier, carton ==============================================================================
import * as T from "three";
import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor, curve } from "../body.js";
import { shell, line } from "../oldBodies.js";
import { d, both, legs, arms, ball, ring, lat, H, hl, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { fade, trail, even, cells, grid, skull } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, WHITE = "#fffaf4", GOLD = "#f7b93c";
// Trois matières à nous : l'aluminium des ballons brillants, le vernis (ruban, bottes, adhésif). Le latex passe par « look ».
Object.assign(MATS, { alu: { roughness: .2, metalness: .46 }, verni: { roughness: .2, metalness: .04 } });
const ALU = { mat: "alu" }, VERNI = { mat: "verni" };

/** Profil d'un boudin gonflé : r0 aux pincements, R au milieu, bouts bien ronds. */
const gonfle = (t, r0, R, e = .42) => mix(r0, R, Math.pow(Math.max(0, sin(PI * t)), e));
/** Peau fermée d'un seul tenant : point(u, v) et teinte(u, v, clé), u fait le tour (0 → 1), v va d'un bout à l'autre. Faces tournées vers l'extérieur, sans couture visible.
 *  n : nombre de colonnes, ou colonnes [position, clé] (voir cells) : une position répétée donne un bord de couleur net. envers : faces retournées (contour de papier). */
function peau(n, m, point, teinte, envers = false) {
  const U = typeof n === "number" ? even(n) : n, W = U.length, P = [], C = [], I = [], c = new T.Color(), at = k => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]];
  for (let j = 0; j <= m; j++) for (const [u, cle] of U) { P.push(...point(u, j / m)); c.set(teinte(u, j / m, cle)); C.push(c.r, c.g, c.b); }
  const h = (m >> 1) * W, q = at(h), x = at(h + 1).map((k, i) => k - q[i]), y = at(h + W).map((k, i) => k - q[i]), z = at(h + (W >> 1)).map((k, i) => q[i] - k), vol = z[0] * (x[1] * y[2] - x[2] * y[1]) + z[1] * (x[2] * y[0] - x[0] * y[2]) + z[2] * (x[0] * y[1] - x[1] * y[0]);
  for (let j = 0; j < m; j++) for (let i = 0; i < W - 1; i++) { if (U[i + 1][0] - U[i][0] < 1e-6) continue; const a = j * W + i, b = a + W; if (vol > 0 !== envers) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(), unit = (a, b) => { v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); };
  for (let j = 0; j <= m; j++) { unit(j * W, j * W + W - 1); for (let i = 0; i < W - 1; i++) if (U[i + 1][0] - U[i][0] < 1e-6) unit(j * W + i, j * W + i + 1); }
  return g;
}
/** Reflet peint : une amande blanche posée à fleur de ballon, aux bords nets. pose(t, a, plus) : la surface ; r(t) : son rayon ; w : largeur en mètres. */
function eclat(A, pose, a, t0, t1, w, r, { mat, weight, v = t => t, c = "#ffffff", m = 12 } = {}) {
  const P = [], N = [], I = [], V = []; for (let j = 0; j <= m; j++) { const s = j / m, t = mix(t0, t1, s), k = w * Math.pow(Math.max(0, sin(PI * mix(.01, .99, s))), .45) / r(t); for (let i = 0; i < 3; i++) { const b = a + (i / 2 - .5) * k, p = pose(t, b, .0011), q = pose(t, b, .012), n = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...n) || 1; P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); V.push(v(t)); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < 2; i++) { const x = j * 3 + i, y = x + 3; I.push(x, x + 1, y, x + 1, y + 1, y, x, y, x + 1, x + 1, y, y + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setIndex(I); let k = 0; A.solid(O, g, c, 0, 0, 0, 0, 0, 0, { mat, weight: p => weight(p, V[k++]) });
}
/** Boudin autour de l'axe d'un membre (ou du buste), porté par UN os quand on le donne : il plie comme un vrai ballon, au nœud.
 *  u0 → u1 : repères de l'Atelier ; rayon(t, a) en mètres (o.dessus : épaisseur au-dessus du corps) ; teinte(t, a). o.couture : largeur de la soudure plate, de chaque côté. */
function boudin(A, S, u0, u1, rayon, teinte, { n = 28, m = 20, mat, bone, dessus, couture = 0, crans = 16, lueur = null } = {}) {
  const tore = S.name === "torso", va = A.v(S, u0), vb = A.v(S, u1), V = [];
  const cadre = v => { if (tore) { const a = S.base(v, 0), b = S.base(v, PI); return { p: [0, v, (a[2] + b[2]) / 2], x: [1, 0, 0], z: [0, 0, 1] }; } const q = S.axis(v); return { p: q.p.toArray(), x: q.out.toArray(), z: q.front.toArray() }; };
  const memo = new Map(), pose = (t, a, plus = 0) => { const v = mix(va, vb, t), r = rayon(t, a) + plus; if (dessus) return S.at(v, a, r); let f = memo.get(v); if (!f) memo.set(v, f = cadre(v)); const s = sin(a) * r, k = cos(a) * r; return [0, 1, 2].map(i => f.p[i] + f.x[i] * s + f.z[i] * k); };
  const pas = x => mix(x, .5 - .5 * cos(PI * x), dessus ? .3 : .8), poids = bone ? () => [[bone, 1]] : tore ? p => S.weight([0, p[1], p[2]], p[1]) : (p, v) => S.weight(p, v);
  let k = 0; const g = peau(n, m, (u, v) => { V.push(mix(va, vb, pas(v))); return pose(pas(v), u * TAU); }, (u, v, cle) => teinte(pas(v), u * TAU, cle)); A.solid(O, g, "#ffffff", 0, 0, 0, 0, 0, 0, { mat, weight: p => poids(p, V[k++]) });
  if (lueur) for (const [a, t0, t1, w] of lueur) eclat(A, (t, a, plus) => pose(t, a, plus), a, t0, t1, w, t => rayon(t, a) + (dessus ? .12 : 0), { mat, weight: poids, v: t => mix(va, vb, t) });
  if (couture) for (const a of [PI / 2, -PI / 2]) {
    const M = crans * 2, long = u => mix(.03, .97, u), vs = []; let q = 0; for (let s = 0; s < 4; s++) for (let x = 0; x <= M; x++) vs.push(mix(va, vb, long(x / M)));
    A.solid(O, sheet((u, w) => { const t = long(u), z = Math.round(u * M) % 2 ? .016 : -.016; return pose(t, a + z * w / Math.max(.4, rayon(t, a) * 14), couture * w - .002); }, M, 1, { th: .0016, tint: u => shade(teinte(long(u), a), Math.round(u * M) % 2 ? .8 : 1.12) }), "#ffffff", 0, 0, 0, 0, 0, 0, { mat, weight: p => poids(p, vs[q++]) });
  }
}
/** Coussin d'aluminium : contour(t) → [x, y], deux faces bombées, plis au bord et soudure plate en zigzag. Épaisseur th, teinte par face. */
function coussin(contour, { n = 48, m = 5, th = .02, bord = .005, plis = 16, c = "#ffffff", c2 = null } = {}) {
  const P = [], C = [], I = [], k = new T.Color(), pousse = (x, y, z, t) => { P.push(x, y, z); k.set(t); C.push(k.r, k.g, k.b); };
  for (const s of [1, -1]) { const b0 = P.length / 3; for (let j = 0; j <= m; j++) { const K = sin(j / m * PI / 2), z = th * Math.sqrt(Math.max(0, 1 - K * K)); for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = contour(t); pousse(x * K, y * K, s * (z + th * .09 * K ** 4 * (1 - K ** 8) * cos(t * plis * TAU) + .0008), s < 0 && c2 || c); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = b0 + j * (n + 1) + i, b = a + n + 1; if (s > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } }
  if (bord) { const E = [0, 1].map(e => { const b0 = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = contour(t), l = Math.hypot(x, y) || 1, z = (i % 2 ? .0016 : -.0016) * e; for (const s of [1, -1]) pousse(x * (1 + e * bord / l), y * (1 + e * bord / l), z + s * .0009, shade(c, i % 2 ? .78 : 1.1)); } return b0; });
    for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = E[0] + i * 2 + s, b = E[1] + i * 2 + s; if (!s) I.push(a, b, a + 2, a + 2, b, b + 2); else I.push(a, a + 2, b, a + 2, b + 2, b); } }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Contours : étoile ronde, cœur, pointe de couronne. t de 0 à 1, sens inverse des aiguilles d'une montre. */
const etoile = (r, n = 5, q = .56) => t => { const a = t * TAU + PI / 2, k = r * (q + (1 - q) * Math.pow(.5 + .5 * cos(a * n - n * PI / 2), 1.25)); return [cos(a) * k, sin(a) * k]; };
const coeur = r => t => { const a = t * TAU; return [r * 1.02 * sin(-a) ** 3, r * (.82 * cos(a) - .32 * cos(2 * a) - .13 * cos(3 * a) - .06 * cos(4 * a) + .1)]; };
/** Ruban frisé : une vrille entre deux points, rayon du tortillon rq. */
const frisure = (p, q, tours, rq, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * tours * TAU, k = rq * ss(0, .12, t); return [mix(p[0], q[0], t) + cos(a) * k, mix(p[1], q[1], t) + sin(a) * k * .4, mix(p[2], q[2], t) + sin(a) * k]; });
/** Plaque découpée : contour [[x, y], …] (sens inverse des aiguilles d'une montre), trous, épaisseur th, face à +Z. tranche : deux teintes en alternance, comme le carton ondulé. */
function plaque(pts, th, c, { trous = [], tranche = null, c2 = c, pas = .011 } = {}) {
  const S = new T.Shape(pts.map(p => new T.Vector2(...p))); for (const h of trous) S.holes.push(new T.Path(h.map(p => new T.Vector2(...p))));
  const E = new T.ExtrudeGeometry(S, { depth: th, bevelEnabled: false, curveSegments: 1 }), p = E.attributes.position, q = E.attributes.normal, P = [...p.array], N = [...q.array], C = [], I = Array.from({ length: p.count }, (_, i) => i), k = new T.Color(), teint = (x, r) => { k.set(x); for (let i = 0; i < r; i++) C.push(k.r, k.g, k.b); };
  for (let i = 0; i < p.count; i++) teint(q.getZ(i) > .5 ? c : q.getZ(i) < -.5 ? c2 : tranche ? tranche[0] : c, 1); E.dispose();
  if (tranche) for (const L of [pts, ...trous]) for (let i = 0; i < L.length; i++) { const [x0, y0] = L[i], [x1, y1] = L[(i + 1) % L.length], l = Math.hypot(x1 - x0, y1 - y0), n = Math.round(l / pas); if (n < 2) continue; const s = L === pts ? 1 : -1, nx = (y1 - y0) / l * s, ny = -(x1 - x0) / l * s;
    for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n, e = .0005, A = [mix(x0, x1, a) + nx * e, mix(y0, y1, a) + ny * e], B = [mix(x0, x1, b) + nx * e, mix(y0, y1, b) + ny * e], z = j % 2 ? [.0012, .5 * th] : [.5 * th, th - .0012], Q = [[...A, z[0]], [...B, z[0]], [...B, z[1]], [...A, z[1]]]; I.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => P.length / 3 + i)); for (const v of Q) { P.push(...v); N.push(nx, ny, 0); } teint(tranche[1], 4); } }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
/** Trait de feutre ou ruban à plat, face à +Z : chemin [[x, y], …], largeur w (nombre ou t → largeur). */
function trait(pts, w, { m = pts.length * 4, droit = false, ferme = false } = {}) {
  const C = droit ? null : new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), ferme, "centripetal"), Q = droit ? pts.map(p => new T.Vector3(p[0], p[1], 0)) : C.getPoints(m), P = [], N = [], I = [], n = Q.length, L = typeof w === "function" ? w : () => w;
  Q.forEach((q, i) => { const a = Q[ferme ? (i + n - 2) % (n - 1) : Math.max(0, i - 1)], b = Q[ferme ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = L(i / (n - 1)) / 2, x = -(b.y - a.y) / l * k, y = (b.x - a.x) / l * k; P.push(q.x + x, q.y + y, 0, q.x - x, q.y - y, 0); N.push(0, 0, 1, 0, 0, 1); });
  for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** Rectangle aux coins arrondis, base au milieu du bas. */
const carte = (w, h, r = .008, n = 4) => [[w / 2 - r, r, -PI / 2], [w / 2 - r, h - r, 0], [r - w / 2, h - r, PI / 2], [r - w / 2, r, PI]].flatMap(([x, y, a]) => Array.from({ length: n + 1 }, (_, i) => [x + cos(a + i / n * PI / 2) * r, y + sin(a + i / n * PI / 2) * r]));
/** Pièce imprimée à fleur d'une surface : forme [[x, y], …] en mètres autour de (u, a) ; at(u, a, plus) → point ; Rk : rayon local ; sens : 1 si u monte vers le haut. */
function imprime(A, at, u, a, forme, c, Rk, { sens = 1, plus = .0022, mat, weight, v = u } = {}) {
  const P = [], I = [], n = forme.length, w = [[0, 0], ...forme]; for (const [x, y] of w) P.push(...at(u + y * sens, a + x / Rk, plus)); for (let i = 1; i <= n; i++) { const j = i % n + 1; I.push(0, i, j, 0, j, i); }
  const o = at(u, a, plus + .01), l = [0, 1, 2].map(i => o[i] - P[i]), k = Math.hypot(...l) || 1, g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(w.flatMap(() => l.map(x => x / k)), 3)); g.setIndex(I); A.solid(O, g, c, 0, 0, 0, 0, 0, 0, { mat, weight: p => weight(p, v) });
}
const rond = (r, n = 16) => Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * r, sin(i / n * TAU) * r]), tiret = (l, h) => [[-l / 2, -h / 2], [0, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [0, h / 2], [-l / 2, h / 2]];
/** Un seul os porte la pièce. */
const os = b => ({ weight: () => [[b, 1]] });
// ===== fin des outils ================================================================================================

/** Fiches : couleurs et tête. s1_x: fiche({ skin, coat, pants, shoe, trim, face: { eyes, brow, hair, mouth, calotte: false } }) (calotte: false si tu sculptes la chevelure).
 *  Garde la forme « s1_x: fiche( ». */
export const FICHES = {
  s1_altesse: fiche({ skin: "#ffb39f", coat: "#ffc874", pants: "#dfe6f6", glove: "#e9eefb", shoe: "#b79bff", trim: "#ff5d8f", a: .168, oy: .156, sy: 1, rough: .24, metal: .2, face: { k: 1.3, eyes: "#7a4fe0", brow: "#c2566f", mouth: "#a02a55", nose: false, ears: false } }),
  s1_toutou: fiche({ skin: "#ff6aa6", coat: "#ff569a", pants: "#ff569a", glove: "#ff6aa6", shoe: "#ff6fa8", trim: "#37d6c8", a: .142, oy: .13, sy: 1.02, rough: .16, metal: .02, face: { k: 1.16, eyes: "#2b2140", brow: "#2b2140", mouth: "#c93a78", nose: false, ears: false, ey: .034 } }),
  s1_carton: fiche({ skin: "#e9b98f", coat: "#c79a63", pants: "#9fd0f2", glove: "#e9b98f", shoe: "#ffd21f", trim: "#ff5f8f", face: { eyes: "#5a3a22", brow: "#5b3420", hair: "#7a4a2a", mouth: "#9a4038", ears: true, angry: .2, calotte: false } }),
  s1_languette: fiche({ skin: "#ffdcc6", coat: "#3fc8c8", pants: "#fff1d9", glove: "#ffffff", shoe: "#ff5f8f", trim: "#ff5f8f", a: .15, face: { eyes: "#1d1420", brow: "#a8431f", hair: "#e8683a", mouth: "#d8203f", ears: false, calotte: false } }),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Altesse Hélium = femme, Toutou Pouic = fin, Sire Carton = fort, Lise Languette = femme. */
export const COUPES = {
  // Reine en ballons d'aluminium : quartiers bombés, soudures en zigzag, couronne gonflée, lest en cœur à la cheville.
  s1_altesse: { morph: "femme", look: { roughness: .26, metalness: .18 }, glove: true, nails: false, spec: { bust: .012, glute: 0 }, make(A, c, m) {
    const { skin, trim } = c, a0 = m.head.a, oy = m.head.oy, ROSE = "#ffa695", OR = "#ffc968", LILAS = "#b79cff", ARGENT = "#dfe6f6", rib = { ...VERNI, n: 6 };
    // reflet peint : une longue lame claire, toujours du même côté
    const lame = (a, b, w) => bell(Math.atan2(sin(a - b), cos(a - b)), w), plis = (t, a, k = 1) => (cos(a * 9) * .05 * (bell(t, .1) + bell(t - 1, .1)) - .1 * (lame(a, PI / 2, .22) + lame(a, -PI / 2, .22)) * (.6 + .4 * cos(t * 62))) * k;
    const argent = (t, a) => blendColor(blendColor("#b9c3e6", ARGENT, .3), ARGENT, Math.pow(Math.max(0, sin(PI * t)), .5)), jambe = (t, a) => blendColor(argent(t, a), "#b79cff", .75 * ss(.35, 1.05, t));
    const LAME = [[.5, .2, .66, .0115], [.5, .73, .82, .009]];
    both(s => {
      const os = s + "Arm", ha = A.arm[s], ja = A.leg[s];
      boudin(A, ha, -.3, .44, (t, a) => gonfle(t, .02, .074) * (1 + plis(t, a)), (t, a) => blendColor("#f0806f", ROSE, Math.pow(Math.max(0, sin(PI * t)), .6)), { ...ALU, bone: os, n: 32, m: 16, couture: .008, lueur: [[.5, .22, .62, .016], [.5, .68, .76, .012]] });
      boudin(A, ha, .4, 1, (t, a) => gonfle(t, .016, .046) * (1 + plis(t, a)), argent, { ...ALU, bone: os, n: 28, m: 14, couture: .007, crans: 12, lueur: LAME });
      boudin(A, ha, 1, 1.84, (t, a) => gonfle(t, .02, .046) * (1 + plis(t, a)), argent, { ...ALU, bone: s + "ForeArm", n: 28, m: 14, couture: .007, crans: 12, lueur: LAME });
      A.band(ha, 1.84, trim, { w: .014, h: .012, out: .004, ...VERNI });
      boudin(A, ja, -.02, 1, (t, a) => gonfle(t, .025, .078) * (1 + plis(t, a)), argent, { ...ALU, bone: s + "UpLeg", n: 28, m: 14 });
      boudin(A, ja, 1, 1.97, (t, a) => gonfle(t, .022, .062, .5) * (1 + plis(t, a)), jambe, { ...ALU, bone: s + "Leg", n: 28, m: 18, couture: .008, lueur: [[.5, .18, .6, .015], [.5, .66, .73, .012]] });
    });
    A.wrap(A.torso, [[.868, .004, ARGENT], [1.08, .004]], { cap0: true, fold: 0, ...ALU });
    // buste : un seul coussin, pincé à la taille
    boudin(A, A.torso, 1.06, 1.478, (t, a) => mix(.002, .032, Math.pow(sin(PI * (.06 + .86 * t)), .7)) - .012 * (lame(a, PI / 2, .2) + lame(a, -PI / 2, .2)) + .003 * cos(t * 80) * (lame(a, PI / 2, .3) + lame(a, -PI / 2, .3)) + .0045 * cos(a * 16) * bell(t, .12), (t, a) => fade([OR, OR, ROSE], t), { ...ALU, dessus: true, n: 52, m: 20, couture: .009, crans: 20, lueur: [[.42, .2, .62, .024], [.42, .68, .75, .018]] });
    boudin(A, A.torso, 1.462, 1.6, (t, a) => gonfle(t, .03, .052) * (1 + plis(t, a, .6)), argent, { ...ALU, n: 26, m: 12 });
    A.collar("#ffd98c", { y: 1.486, rx: .076, rz: .068, r: .02, tilt: .1, bumps: 9, ...ALU });
    A.band(A.torso, 1.075, trim, { w: .022, h: .01, out: .012, ...VERNI });
    // robe cloche : huit quartiers, refermée en dessous comme un ballon
    const L = curve([[0, 1.082, .0], [.1, 1.05, .052], [.3, .95, .128], [.55, .81, .176], [.8, .67, .2], [.93, .595, .188], [1, .565, .15], [1.12, .575, .075], [1.25, .64, .02]]), B = A.torso, nu = 96, nv = 30;
    const cloche = (s, a, plus = 0) => { const [y, e] = L(s), p = B.at(Math.max(.955, y), a), l = Math.hypot(p[0], p[2]) || 1, q = Math.abs(sin(a * 4)), w = ss(0, .14, s) * (1 - ss(1, 1.15, s)), v = 1 - q, r = e + w * (.05 * Math.pow(q, .62) - .022 + .0045 * cos(s * 58) * v * v * v) + plus; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
    const robe = (s, a) => { return s > 1 ? shade("#7d5fe0", 1 - 1.6 * (s - 1)) : fade([OR, "#ffd2a0", "#ffb3cf", LILAS, "#a585ff"], Math.min(1, s)); };
    const tombe = trail(A, 0); for (let k = 0; k < 8; k++) { const a = (k + .62) * PI / 4; for (const [s0, s1, w] of [[.26, .7, .026], [.75, .82, .02]]) eclat(A, (s, b, plus) => cloche(s, b, plus), a, s0, s1, w, () => .25, { ...ALU, weight: tombe }); }
    A.solid(O, peau(nu, nv, (u, v) => cloche(v * 1.25, u * TAU), (u, v) => robe(v * 1.25, u * TAU)), "#ffffff", 0, 0, 0, 0, 0, 0, { ...ALU, weight: tombe });
    for (let k = 0; k < 8; k++) { const a = k * PI / 4, large = k % 4 === 2 ? .012 : .005; A.solid(O, sheet((u, w) => cloche(mix(.05, 1, u), a + (Math.round(u * 44) % 2 ? .012 : -.012) * w, large * w - .003), 44, 1, { th: .0016, tint: u => shade(robe(mix(.05, 1, u), a), Math.round(u * 44) % 2 ? .95 : 1.3) }), "#ffffff", 0, 0, 0, 0, 0, 0, { ...ALU, weight: tombe }); }
    // tête : ballon rond, soudure d'une oreille à l'autre, couronne gonflée
    const crane = (u, v) => { const a = u * TAU, h = .05 + v * (PI - .1), x = sin(a) * sin(h), z = cos(a) * sin(h), k = bell(z, .16), r = a0 * (1.012 - .035 * k + .007 * k * cos(h * 34)); return [x * r, cos(h) * r, z * r]; };
    H(A, peau(48, 26, crane, (u, v) => blendColor("#ffbda8", "#ff8f83", ss(.5, 1, v) * .85 + .3 * bell(v, .2))), "#ffffff", 0, oy, 0, ALU);
    H(A, sheet((u, w) => { const h = mix(.02, .98, u) * TAU + PI, r = a0 * .978 + .009 * w, z = (Math.round(u * 90) % 2 ? .0018 : -.0018) * w; return [sin(h) * r, cos(h) * r, z]; }, 90, 1, { th: .0016, tint: u => shade(ROSE, Math.round(u * 90) % 2 ? .82 : 1.1) }), "#ffffff", 0, oy, 0, ALU);
    both((s, i) => { H(A, ball(.026, 14), "#ff7fa2", .098 * i, oy - .042, a0 * .86, { scale: [1, .62, .22], ry: .62 * i }); for (let k = 0; k < 3; k++) hl(A, [[(.079 + k * .006) * i, oy + .046 - k * .012, a0 * .885 - k * .008], [(.094 + k * .007) * i, oy + .058 - k * .015, a0 * .87 - k * .012], [(.106 + k * .005) * i, oy + .073 - k * .017, a0 * .83 - k * .014]], [.0034, .0028, .0008], "#5b2a55", { n: 5, m: 6, wind: 0 }); });
    const Rc = .11, yc = oy + .122; H(A, new T.TorusGeometry(Rc, .02, 10, 48).rotateX(PI / 2), "#ffb94a", 0, yc, -.012, { ...ALU, rx: -.08 });
    const pointe = t => { const a = t * TAU + PI / 2, y = sin(a), w = y > 0 ? .05 * Math.pow(1 - y, .8) * Math.sign(cos(a)) : .05 * cos(a); return [w, y > 0 ? y * .112 : y * .036]; };
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5, g = coussin(pointe, { n: 40, m: 5, th: .021, bord: .006, plis: 8, c: k % 2 ? "#ffd98c" : OR }).translate(0, .034, 0).rotateX(.22).translate(0, .012, Rc).rotateY(a).rotateX(-.08); H(A, g, "#ffffff", 0, yc, -.012, ALU); H(A, ball(.0155, 14).translate(0, .163, Rc + .034).rotateY(a).rotateX(-.08), k % 2 ? LILAS : trim, 0, yc, -.012, ALU); }
    // cinq étoiles en éventail, nouées à la nuque
    [[-72, .27, ROSE], [-38, .36, LILAS], [0, .43, OR], [38, .36, "#7fdcf0"], [72, .27, trim]].forEach(([g, l, col], k) => { const x = sin(d(g)) * l, y = 1.47 + cos(d(g)) * l * .82, z = -.265 - .02 * cos(d(g) * 2), w = { weight: () => [["Spine2", 1]] };
      A.lock(frisure([sin(d(g)) * .05, 1.462, -.118], [x, y - .035, z], 2, .007), [.0022, .0024, .0022], trim, { ...rib, m: 26, ...w }); A.solid(O, coussin(etoile(.06), { n: 40, m: 4, th: .024, bord: .006, plis: 10, c: col }), "#ffffff", x, y, z, .1, d(g) * .25, -d(g) * .5, { ...ALU, ...w }); });
    A.solid(O, ball(.013, 12), trim, 0, 1.462, -.122, 0, 0, 0, { ...VERNI, weight: () => [["Spine2", 1]] });
    // bottines, puis le lest : ruban frisé à la cheville droite, cœur juste derrière le talon
    A.shoes({ c: c.shoe, sole: "#8f6cf5", trim: "#ffffff", size: .92, high: .024, wide: 1.08, heel: .012, ...ALU });
    const F = A.at("RightFoot"), P = { weight: () => [["RightFoot", 1]] }, r = { ...rib, ...P }, hx = F.x - .045, hz = F.z - .165; A.band(A.leg.Right, 1.9, trim, { w: .016, h: .009, out: .012, ...VERNI });
    A.lock(frisure([F.x - .03, F.y + .05, F.z - .045], [hx, .105, hz], 2.5, .012), [.0032, .0036, .003], trim, { ...r, m: 34, flat: .55 }); for (const i of [-1, 1]) A.lock(frisure([F.x - .035, F.y + .05, F.z - .04], [F.x - .05 + i * .03, F.y - .02, F.z - .07 - i * .02], 1.5, .008, 14), [.003, .0034, .001], trim, { ...r, m: 16, flat: .55 });
    A.solid(O, coussin(coeur(.052), { n: 44, m: 5, th: .034, bord: .005, plis: 11, c: trim }), "#ffffff", hx, .06, hz, -.12, .3, 0, { ...ALU, ...P });
  } },
  // Chien en ballon à sculpter : un boudin par segment, un nœud à chaque articulation, la queue qui remue.
  s1_toutou: { morph: "fin", look: { roughness: .17, metalness: .02 }, nails: false, spec: { hand: "paw" }, make(A, c, m) {
    const { trim } = c, oy = m.head.oy, a0 = m.head.a, ROSE = "#ff569a", FONCE = "#e22d78", CLAIR = "#ff7db3", LUMI = "#ffe3ee", ENCRE = "#2b2140";
    const L = (w, a = .55) => [[a, .2, .64, w], [a, .71, .8, w * .8]];
    // le latex s'éclaircit là où il est tendu, il fonce aux nœuds ; un long reflet peint
    const latex = t => { const k = Math.pow(Math.max(0, sin(PI * t)), .55); return (k < .5 ? blendColor(FONCE, ROSE, k * 2) : blendColor(ROSE, CLAIR, k * 2 - 1)); };
    const noeud = (p, r, bone, k = 1) => { A.solid(O, ball(r, 14), FONCE, p.x, p.y, p.z, 0, 0, 0, { weight: () => [[bone, 1]], scale: [1, .8 * k, 1] }); };
    both(s => {
      const ha = A.arm[s], ja = A.leg[s];
      boudin(A, ha, -.1, 1, t => gonfle(t, .016, .052), latex, { bone: s + "Arm", m: 18, lueur: L(.012) }); boudin(A, ha, 1, 1.86, t => gonfle(t, .016, .049), latex, { bone: s + "ForeArm", m: 18, lueur: L(.011) });
      boudin(A, ja, .02, 1, t => gonfle(t, .02, .075), latex, { bone: s + "UpLeg", m: 20, lueur: L(.017) }); boudin(A, ja, 1, 1.98, t => gonfle(t, .018, .062), latex, { bone: s + "Leg", m: 20, lueur: L(.014) });
      noeud(A.at(s + "ForeArm"), .022, s + "ForeArm"); noeud(A.at(s + "Leg"), .026, s + "Leg"); noeud(A.at(s + "Arm"), .036, s + "Arm");
      A.band(ha, 1.86, FONCE, { w: .022, h: .012, out: -.006 });
      // pattes : un boudin couché, le bout un peu relevé
      const F = A.at(s + "Foot"), B = A.at(s + "ToeBase"), f = new T.Vector3(B.x - F.x, 0, B.z - F.z).normalize(), z0 = Math.hypot(B.x - F.x, B.z - F.z), P = (z, y) => [F.x + f.x * z, y, F.z + f.z * z], w = p => { const z = (p[0] - F.x) * f.x + (p[2] - F.z) * f.z, k = ss(z0 - .035, z0 + .035, z); return [[s + "Foot", 1 - k], [s + "ToeBase", k]].filter(x => x[1] > .003); };
      A.lock([P(-.085, .062), P(-.05, .062), P(.04, .064), P(.13, .062), P(.2, .066)], [.012, .046, .054, .054, .046, .012], ROSE, { n: 26, m: 26, weight: w, k0: 1, face: [0, 1, 0] }); noeud({ x: P(.208, 0)[0], y: .067, z: P(.208, 0)[2] }, .015, s + "ToeBase"); noeud({ x: F.x, y: F.y + .012, z: F.z }, .026, s + "Foot");
    });
    boudin(A, A.torso, .885, 1.18, (t, a) => gonfle(t, .05, .142, .4) * (1 - .12 * Math.abs(cos(a))), latex, { n: 40, m: 22, lueur: L(.026) });
    boudin(A, A.torso, 1.18, 1.478, (t, a) => gonfle(t, .03, .156, .44) * (1 - .16 * Math.abs(cos(a))), latex, { n: 40, m: 22, lueur: L(.026) });
    boudin(A, A.torso, 1.478, 1.62, t => gonfle(t, .025, .056), latex, { m: 14, lueur: [[.6, .25, .6, .01]] });
    // collier : un ballon turquoise noué, et sa médaille en os
    const col = { weight: () => [["Spine2", .55], ["Neck", .45]] }, yk = 1.5, zk = -.042, tour = Array.from({ length: 29 }, (_, i) => { const a = (.06 + .88 * i / 28) * TAU; return [sin(a) * .076, yk + cos(a) * -.018, zk + cos(a) * .074]; });
    A.lock(tour, [.008, .0185, .02, .02, .02, .0185, .008], trim, { n: 14, m: 54, k0: 1, ...col }); A.solid(O, ball(.017, 12), "#1faea2", 0, yk - .02, zk + .08, 0, 0, 0, col); both((s, i) => A.lock([[.004 * i, yk - .02, zk + .086], [.026 * i, yk - .006, zk + .1], [.046 * i, yk + .002, zk + .098]], [.006, .014, .017], trim, { n: 10, m: 8, flat: .4, k0: 1, ...col }));
    { const o = { ...col, mat: "metal" }, y = yk - .068, z = zk + .112; A.solid(O, ring(.009, .0026, 16), GOLD, 0, yk - .043, zk + .1, 0, PI / 2, 0, o); A.solid(O, new T.CapsuleGeometry(.0105, .034, 6, 12).rotateZ(PI / 2), GOLD, 0, y, z, -.12, 0, 0, o); for (const x of [-1, 1]) for (const k of [-1, 1]) A.solid(O, ball(.0135, 12), GOLD, x * .023, y + k * .0095, z, 0, 0, 0, o); }
    // tête : museau pincé, truffe nouée, oreilles en boucles, langue qui dépasse
    const mus = [[0, oy - .052, a0 * .86], [0, oy - .055, a0 * .86 + .03], [0, oy - .058, a0 + .05], [0, oy - .056, a0 + .1], [0, oy - .052, a0 + .13]];
    H(A, ball(.05, 16), FONCE, 0, oy - .056, a0 * .9, { scale: [1.02, .8, .5] });
    hl(A, mus, [.018, .046, .05, .046, .012], CLAIR, { n: 28, m: 26, k0: 1 }); hl(A, [[-.02, oy - .02, a0 + .02], [-.022, oy - .0165, a0 + .055], [-.02, oy - .022, a0 + .09]], [.001, .0075, .001], LUMI, { n: 8, m: 14, flat: .3, face: [-.4, 1, 0], k0: 1 });
    H(A, ball(.021, 18), ENCRE, 0, oy - .047, a0 + .137, { scale: [1.15, .9, .8] }); H(A, ring(.009, .0055, 14), ENCRE, 0, oy - .049, a0 + .157, {}); H(A, ball(.0045, 8), "#ffffff", -.008, oy - .037, a0 + .151);
    both((s, i) => { hl(A, [[.002 * i, oy - .0975, a0 + .088], [.02 * i, oy - .101, a0 + .072], [.037 * i, oy - .088, a0 + .05], [.047 * i, oy - .068, a0 + .03]], [.0022, .003, .003, .001], ENCRE, { n: 6, m: 16, k0: 1 });
      const E = [[.07, .118], [.12, .165], [.185, .16], [.226, .1], [.234, .015], [.212, -.062], [.176, -.075], [.152, -.02], [.14, .05], [.112, .1], [.076, .112]].map(([x, y], k) => [x * i, oy + y, -.012 - .012 * sin(k)]); hl(A, E, [.012, .032, .035, .036, .036, .036, .036, .035, .034, .03, .012], ROSE, { n: 22, m: 60, k0: 1, wind: 0 }); hl(A, [.13, .3, .5].map((t, k) => { const p = E[2 + k]; return [p[0] + (.006 + .008 * k) * i, p[1] + .012 - .006 * k, p[2] + .029]; }), [.001, .0075, .001], LUMI, { n: 8, m: 14, flat: .35, k0: 1, wind: 0 }); H(A, ball(.02, 12), FONCE, .072 * i, oy + .112, -.012); H(A, ball(.03, 14), "#ff4f8f", .098 * i, oy - .032, a0 * .7, { scale: [1, .62, .2], ry: .85 * i }); });
    hl(A, [[.012, oy - .094, a0 + .07], [.014, oy - .115, a0 + .092], [.016, oy - .15, a0 + .098], [.017, oy - .168, a0 + .088]], [.012, .019, .021, .012], "#ff3f6f", { n: 14, m: 16, flat: .3, k0: .9 }); hl(A, [[.014, oy - .108, a0 + .097], [.017, oy - .15, a0 + .1045]], [.0018, .0012], "#c2224f", { n: 5, m: 6 });
    // houppe : le bec du ballon, noué au sommet du crâne
    H(A, ball(.017, 12), FONCE, 0, oy + a0 * 1.03, 0); H(A, lat([[.004, 0], [.009, .012], [.02, .026], [.017, .028], [.004, .018]], 18), ROSE, 0, oy + a0 * 1.05, 0, { rz: .2 });
    // queue : 22 cm et une bulle
    const q = { weight: () => [["Hips", 1]], k0: 1 }; A.lock([[0, 1.0, -.108], [0, 1.025, -.15], [0, 1.085, -.2], [0, 1.16, -.235]], [.012, .03, .032, .031, .011], ROSE, { n: 20, m: 24, face: [1, 0, 0], ...q }); A.solid(O, ball(.017, 12), FONCE, 0, 1.166, -.2375, 0, 0, 0, q); A.solid(O, ball(.044, 22), CLAIR, 0, 1.205, -.252, 0, 0, 0, q); A.solid(O, ball(.012, 10), LUMI, -.02, 1.225, -.285, 0, 0, 0, { ...q, scale: [1, .7, .5] }); A.solid(O, ball(.02, 12), FONCE, 0, 1.0, -.112, 0, 0, 0, q);
  } },
  // Chevalier de cartons : boîte ondulée sur un pyjama rayé, boîtes à œufs aux épaules, heaume relevé, bottes de pluie.
  s1_carton: { morph: "fort", look: { roughness: .82, metalness: 0 }, nails: false, spec: { pec: .006 }, make(A, c, m) {
    const { skin, trim } = c, oy = m.head.oy, a0 = m.head.a, KRAFT = "#cf9f63", CLAIR = "#e2bb84", OMBRE = "#a06f3f", ADHESIF = "#8a4f1e", BLEU = "#3f7fd8", FEUTRE = "#e3263a", NOIR = "#2a2024", OEUF = "#a9b8a2", CIEL = "#8ccbf5", FICELLE = "#ead6a6", TR = { tranche: [OMBRE, CLAIR] };
    // pyjama : rayures verticales aux bords nets, un peu de plis
    const raye = (t, a, cle) => cle % 2 ? "#ffffff" : CIEL, pli = (t, a, k) => k + .0028 * sin(t * 30 + sin(a) * 2) * (.4 + bell(t - .5, .12)) ;
    both(s => { boudin(A, A.arm[s], -.25, 1.72, (t, a) => pli(t, a, mix(.018, .014, t)), raye, { dessus: true, n: cells(16, 1), m: 26 }); boudin(A, A.leg[s], -.1, 1.62, (t, a) => pli(t, a, mix(.012, .02, t)), raye, { dessus: true, n: cells(18, 1), m: 26 }); });
    boudin(A, A.torso, .868, 1.482, (t, a) => .014 + .003 * sin(t * 60 + a * 2) * bell(t - .3, .1), raye, { dessus: true, n: cells(34, 1), m: 18 }); A.wrap(A.torso, [[1.47, .002, skin], [1.62, 0]], { fold: 0 });
    A.collar("#ffffff", { y: 1.474, rx: .112, rz: .092, z: -.042, r: .02, tilt: .36, open: .5, flat: .8 });
    // plastron : quatre panneaux d'une même boîte, rabats ouverts en bas, tenus par du ruban adhésif aux épaules
    const S2 = { weight: () => [["Spine1", .55], ["Spine2", .45]] }, y0 = 1.155, zf = .166, zb = -.182, L = .22, box = (g, k, x, y, z, rx = 0, ry = 0, rz = 0, o = {}) => A.solid(O, g, k, x, y, z, rx, ry, rz, { ...S2, ...o });
    const buste = cou => [[-L, 0], [L, 0], [L, .16], [.196, .19], [.186, .3], [.176, .322], [.1, .322], [.078, cou], [-.078, cou], [-.1, .322], [-.176, .322], [-.186, .3], [-.196, .19], [-L, .16]];
    box(plaque(buste(.276), .008, KRAFT, { ...TR, c2: OMBRE }), "#ffffff", 0, y0, zf); box(plaque(buste(.3), .008, KRAFT, { ...TR, c2: OMBRE }), "#ffffff", 0, y0, zb, 0, PI, 0);
    both((s, i) => { const P = zf - zb; box(plaque([[-P / 2, 0], [P / 2, 0], [P / 2, .15], [P / 2 - .06, .125], [-P / 2 + .06, .125], [-P / 2, .15]], .008, blendColor(KRAFT, OMBRE, .14), { ...TR, c2: OMBRE }), "#ffffff", (L - .006) * i, y0, (zf + zb) / 2, 0, PI / 2 * i, 0);
      box(plaque([[-.15, 0], [.15, 0], [.128, -.062], [-.128, -.062]].reverse(), .007, CLAIR, { ...TR, c2: KRAFT }), "#ffffff", (L + .002) * i, y0, (zf + zb) / 2, -.34, PI / 2 * i, 0, { rot: 0 });
      // bretelle d'adhésif brun qui passe sur l'épaule
      const arc = sheet((u, v) => { const a = mix(-.1, PI + .1, u); return [(.138 + (v - .5) * .05) * i, 1.462 + sin(a) * .03, mix(zf + .0095, zb - .0095, .5 - .5 * cos(a))]; }, 14, 1, { th: .002 }); box(arc, ADHESIF, 0, 0, 0, 0, 0, 0, VERNI); for (const z of [1, -1]) box(plaque([[-.025, -.05], [-.017, -.056], [-.008, -.049], [0, -.057], [.009, -.05], [.017, -.057], [.025, -.05], [.025, 0], [-.025, 0]], .0012, ADHESIF), "#ffffff", .138 * i, 1.464, z > 0 ? zf + .0085 : zb - .0085, 0, z > 0 ? 0 : PI, 0, VERNI); });
    for (const z of [1, -1]) box(plaque([[-.2, 0], [.2, 0], [.172, -.072], [-.172, -.072]].reverse(), .007, CLAIR, { ...TR, c2: KRAFT }), "#ffffff", 0, y0, z > 0 ? zf : zb, -.36, z > 0 ? 0 : PI, 0);
    // adhésifs : une ceinture brune autour de la boîte, une réparation bleue en travers
    const bande = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - .006, -h / 4], [w / 2, 0], [w / 2 - .006, h / 4], [w / 2, h / 2], [-w / 2, h / 2], [.006 - w / 2, h / 4], [-w / 2, 0], [.006 - w / 2, -h / 4]];
    box(plaque(bande(L * 2 + .004, .034), .0012, ADHESIF), "#ffffff", 0, y0 + .028, zf + .008, 0, 0, 0, VERNI); box(plaque(bande(L * 2 + .004, .034), .0012, ADHESIF), "#ffffff", 0, y0 + .028, zb - .008, 0, PI, 0, VERNI); both((s, i) => box(plaque(bande(zf - zb + .02, .034), .0012, ADHESIF), "#ffffff", (L + .002) * i, y0 + .028, (zf + zb) / 2, 0, PI / 2 * i, 0, VERNI));
    box(plaque(bande(.17, .034), .0012, BLEU), "#ffffff", -.146, y0 + .1, zf + .0093, 0, 0, .62, VERNI); box(plaque(bande(.15, .03), .0012, BLEU), "#ffffff", .1, y0 + .235, zb - .0088, 0, PI, .5, VERNI);
    // blason au gros feutre : un cœur de travers, gribouillé
    const f = (g, k, x, y, rz = 0, s = 1, z = zf + .0088) => box(g, k, x, y, z, 0, z > 0 ? 0 : PI, rz, { scale: s });
    f(trait([[0, -.062], [-.04, -.026], [-.064, .012], [-.054, .046], [-.024, .05], [-.002, .022], [.024, .052], [.056, .044], [.062, .008], [.036, -.03], [.002, -.064]], t => .0125 + .003 * sin(t * 23), { m: 40 }), FEUTRE, 0, y0 + .152, .2, 1.18); f(trait([[-.05, .03], [-.03, .04], [-.052, .006], [-.012, .026], [-.036, -.014], [.012, .02], [-.018, -.034], [.034, .036], [0, -.044], [.05, .024], [.022, -.026]], .0072, { m: 44 }), FEUTRE, 0, y0 + .152, .2, 1.18, zf + .0084);
    // pictogrammes d'emballage : deux flèches, un verre à pied, un parapluie
    const fleche = [[-.0045, 0], [.0045, 0], [.0045, .03], [.014, .03], [0, .05], [-.014, .03], [-.0045, .03]], ligne = [[-.036, -.01], [.036, -.01], [.036, -.004], [-.036, -.004]], coupe = [[-.013, 0], [.013, 0], [.013, .004], [.003, .006], [.003, .022], [.016, .034], [.017, .054], [-.017, .054], [-.016, .034], [-.003, .022], [-.003, .006], [-.013, .004]], pluie = Array.from({ length: 11 }, (_, i) => [cos(i / 10 * PI) * .026, .028 + sin(i / 10 * PI) * .024]).concat([[-.017, .034], [-.009, .028], [0, .034], [.009, .028], [.017, .034]]);
    const picto = (x, y, s, z) => { const e = z > 0 ? 1 : -1; for (const k of [-1, 1]) f(plaque(fleche, .0008, NOIR), "#ffffff", x + k * .017 * s, y, 0, s, z); f(plaque(ligne, .0008, NOIR), "#ffffff", x, y, 0, s, z); f(plaque(coupe, .0008, NOIR), "#ffffff", x + e * .064 * s, y - .006 * s, 0, s, z); f(plaque(pluie, .0008, NOIR), "#ffffff", x + e * .118 * s, y - .002 * s, 0, s, z); f(trait([[0, .03], [0, .002], [e * .004, -.004], [e * .01, .001]], .0038), NOIR, x + e * .118 * s, y - .002 * s, 0, s, z + e * .0003); };
    picto(.085, y0 + .12, 1.45, zb - .0088); picto(.055, y0 + .062, .85, zf + .0084);
    // trois médailles : des capsules de bouteille sur un bout de ruban
    const caps = r => lat([[0, .005], [r * .8, .005], [r * .92, .003], [r, -.003], [r * .9, -.004]], 28).rotateX(PI / 2); [[.062, "#f7b93c", FEUTRE], [.109, "#e3263a", "#ffffff"], [.156, "#3f7fd8", "#ffd84a"]].forEach(([x, k, r], i) => { const y = y0 + .262 - i * .005; f(plaque([[-.013, 0], [-.013, -.04], [0, -.03], [.013, -.04], [.013, 0]].reverse(), .0014, r), "#ffffff", x, y + .034, .06 * (i - 1)); box(caps(.022), k, x, y - .008, zf + .0145, 0, 0, i, VERNI); f(starGeo(.0125, 5, .48, .2), "#fff7e0", x, y - .008, i * .3, 1, zf + .0205); });
    // épaulières : boîtes à œufs, six alvéoles chacune
    both((s, i) => { const S = A.arm[s], P = A.pin(S, .16, d(80), .002), M = new T.Matrix4().makeBasis(P.x, P.up, P.n), e = new T.Euler().setFromRotationMatrix(M), oeuf = (g, k, x, y, z) => { g.translate(x, y, z); A.solid(P.p, g, k, 0, 0, 0, e.x, e.y, e.z, os(s + "Arm")); };
      oeuf(plaque(carte(.186, .21, .02).map(([x, y]) => [x, y - .105]), .01, OEUF, { c2: "#6f7d6c" }), "#ffffff", 0, 0, -.004); for (const [w, h, z] of [[.168, .19, -.03]]) oeuf(plaque(carte(w, h, .018).map(([x, y]) => [x, y - h / 2]), .024, blendColor(OEUF, "#5d6b5c", .3)), "#ffffff", 0, 0, z);
      for (let k = 0; k < 6; k++) { const x = (k % 2 - .5) * .086, y = ((k >> 1) - 1) * .065; oeuf(lat([[.037, 0], [.034, .008], [.0295, .026], [.02, .037], [.009, .041], [0, .0415]], 16).rotateX(PI / 2), k % 2 ? OEUF : blendColor(OEUF, "#ffffff", .12), x, y, .005); } });
    // gantelets : tubes de carton, spirale collée ; genouillères : gobelets de fête
    both((s, i) => { const S = A.arm[s], a = S.axis(A.v(S, 1.3)), b = S.axis(A.v(S, 1.78)), l = a.p.distanceTo(b.p), M = new T.Matrix4().makeBasis(b.front, a.p.clone().sub(b.p).normalize(), b.front.clone().cross(a.p.clone().sub(b.p).normalize())), e = new T.Euler().setFromRotationMatrix(M);
      const tube = peau(32, 12, (u, v) => { const t = u * TAU, q = v < .09 ? -1 : v > .91 ? 1 : 0, r = mix(.055, .068, ss(0, 1, v)); const k = q ? r - .006 * (v < .04 || v > .96 ? 1 : 0) : r; return [sin(t) * k, Math.min(1, Math.max(0, (v - .08) / .84)) * l, cos(t) * k]; }, (u, v) => { const x = ((u + v * 1.35) * 1 % 1 + 1) % 1; return v < .09 || v > .91 ? CLAIR : Math.abs(x - .5) < .035 ? OMBRE : KRAFT; }); A.solid(b.p, tube, "#ffffff", 0, 0, 0, e.x, e.y, e.z, os(s + "ForeArm"));
      const K = A.at(s + "Leg"), w = os(s + "Leg"), go = (g, k, o) => A.solid(K, g.translate(0, 0, -.004), k, 0, .004, .05, .06, 0, 0, { ...w, ...o });
      go(lat([[.066, -.004], [.049, .062], [.046, .066]], 28).rotateX(PI / 2), trim); go(new T.CircleGeometry(.046, 24).translate(0, 0, .066), "#ff89ab"); go(ring(.0665, .0042, 28), "#ffffff"); go(ring(.046, .0028, 24).translate(0, 0, .065), "#ffffff"); go(starGeo(.024, 5, .5, .2).translate(0, 0, .067), "#fff1a8"); for (let j = 0; j < 9; j++) go(new T.CircleGeometry(.0085, 10).rotateX(-1.32).translate(0, .0592, .028).rotateZ(j / 9 * TAU), "#ffffff");
      A.band(A.leg[s], 1.0, FICELLE, { w: .011, h: .005, out: .024 }); });
    // ceinture de ficelle et épée en tube de carton, à gauche
    A.band(A.torso, 1.045, FICELLE, { w: .012, h: .008, out: .016 }); A.band(A.torso, 1.031, shade(FICELLE, .88), { w: .012, h: .008, out: .016 });
    { const hp = os("Hips"), z = A.torso.at(1.038, d(-24), .03); for (const [x, y, k] of [[-.045, .02, 0], [.04, .026, 1], [-.022, -.085, 0], [.02, -.11, 1]]) A.lock([z, [z[0] + x * .6, z[1] + y * .55 + (y > 0 ? .012 : 0), z[2] + .014], [z[0] + x, z[1] + y * (y > 0 ? .1 : 1), z[2] + (y > 0 ? .006 : .004)]], [.0045, .005, .0045], FICELLE, { n: 7, m: 9, k0: 1, ...hp });
      const E = new T.Euler(.52, 0, -.1), q = new T.Vector3(.228, 1.035, .03), ep = (g, k, o = {}) => A.solid(q, g, k, 0, 0, 0, E.x, E.y, E.z, { ...hp, ...o }); ep(lat([[.021, -.02], [.021, -.55], [.0185, -.552], [.017, -.5]].reverse(), 20), KRAFT); ep(new T.CircleGeometry(.018, 16).rotateX(PI / 2).translate(0, -.53, 0), OMBRE); for (const y of [-.12, -.36]) ep(new T.CylinderGeometry(.0222, .0222, .03, 20, 1, true).translate(0, y, 0), y < -.2 ? BLEU : ADHESIF, VERNI);
      ep(plaque([[-.07, -.012], [.07, -.012], [.078, 0], [.07, .012], [-.07, .012], [-.078, 0]], .014, CLAIR, TR).translate(0, 0, -.007).rotateY(PI / 2), "#ffffff"); ep(new T.CylinderGeometry(.027, .027, .024, 18).translate(0, -.001, 0), ADHESIF, VERNI); ep(new T.CylinderGeometry(.0165, .0165, .1, 16).translate(0, .06, 0), ADHESIF, VERNI); ep(ball(.024, 14).translate(0, .118, 0), trim); }
    // bottes de pluie : les seules choses qui brillent
    both(s => { A.wrap(A.leg[s], [[1.2, .001, c.shoe], [1.34, .004], [1.34, .036], [1.55, .03], [1.78, .034], [1.91, .038], [1.91, .02], [1.92, .012]], { fold: .002, ...VERNI }); A.band(A.leg[s], 1.36, "#ffb300", { w: .026, h: .007, out: .031, ...VERNI }); }); A.shoes({ c: c.shoe, sole: "#fff0c0", trim: "#ffb300", size: 1.06, high: .032, wide: 1.16, top: .27, ...VERNI });
    // cheveux en bataille, pansement sur le nez
    const hair = m.face.hair; skull(A, m, hair, { lim1: line([[0, .3], [.2, .33], [.36, .45], [.45, .61], [.52, .62], [.58, .52], [.72, .66], [1, .74]]), lift: .045, taper: .14, ripple: .016, waves: 15, nu: 56, nv: 14 });
    [[-.1, .062, .098, -.122, .012, .098, .02], [-.07, .088, .118, -.092, .046, .13, .021], [-.02, .1, .132, -.066, .068, .146, .023], [.015, .1, .134, -.012, .046, .157, .022], [.04, .098, .13, .052, .064, .15, .024], [.08, .084, .112, .098, .036, .124, .021]].forEach(([x, y, z, u, v, w, r]) => hl(A, [[x, oy + y + .02, z - .014], [mix(x, u, .4), oy + mix(y, v, .45) + .012, mix(z, w, .7) + .006], [u, oy + v, w]], [r * .7, r, .002], shade(hair, 1 + 6 * (r - .021) * 8), { flat: .42, m: 12, n: 9 })); both((s, i) => { for (const [a, l] of [[.0, .05], [.045, .04]]) hl(A, [[.14 * i, oy + .02 - a, -.045 - a], [.165 * i, oy - .02 - a, -.06 - a], [.176 * i, oy - .03 - a - l * .3, -.05 - a]], [.02, .016, .002], hair, { flat: .5, m: 10, n: 9, wind: 0 }); });
    H(A, sheet((u, v) => { const x = (u - .5) * .054, y = (v - .5) * .0165; return [x, y - .001, a0 + .0175 - 9 * x * x - (Math.abs(x) > .016 ? .006 * ss(.016, .03, Math.abs(x)) : 0)]; }, 14, 2, { th: .002, tint: u => Math.abs(u - .5) < .17 ? "#ffe9cf" : "#7fd3ff" }), "#ffffff", 0, oy - .011, 0, { rz: -.14 });
    // heaume : carton cubique relevé, visière en T découpée, joues rabattues, plumet de papier crépon
    const HB = .172, hy = oy + .088, tilt = -.13, h = (g, k, x, y, z, ry = 0, o = {}) => A.solid("Head", g.rotateY(ry).translate(x, y, z).rotateX(tilt), k, 0, hy, -.006, 0, 0, 0, o), haut = .225;
    h(plaque([[-HB, 0], [HB, 0], [HB, haut], [-HB, haut]], .008, KRAFT, { ...TR, c2: OMBRE, trous: [[[-.115, .12], [-.115, .158], [.115, .158], [.115, .12], [.017, .12], [.017, .045], [-.017, .045], [-.017, .12]]] }), "#ffffff", 0, 0, HB - .008); h(plaque([[-.13, .03], [.13, .03], [.13, .175], [-.13, .175]], .002, "#2e1d14"), "#ffffff", 0, 0, HB - .02);
    h(plaque([[-HB, -.12], [HB, -.12], [HB, haut], [-HB, haut]], .008, KRAFT, { ...TR, c2: OMBRE }), "#ffffff", 0, 0, 8e-3 - HB, PI); both((s, i) => { const p = i > 0 ? [[-HB, 0], [.02, -.02], [.05, -.12], [HB, -.12], [HB, haut], [-HB, haut]] : [[-HB, -.12], [-.05, -.12], [-.02, -.02], [HB, 0], [HB, haut], [-HB, haut]]; h(plaque(p, .008, blendColor(KRAFT, OMBRE, .14), { ...TR, c2: OMBRE }), "#ffffff", (HB - .008) * i, 0, 0, PI / 2 * i); });
    h(plaque([[-HB, -HB], [HB, -HB], [HB, HB], [-HB, HB]], .008, CLAIR, { ...TR, c2: OMBRE }).rotateX(-PI / 2), "#ffffff", 0, haut - .008, 0); h(plaque(bande(.35, .042), .0014, ADHESIF).rotateX(-PI / 2).rotateY(PI / 2), "#ffffff", 0, haut, 0, 0, VERNI); for (const z of [1, -1]) h(plaque(bande(.042, .07), .0014, ADHESIF), "#ffffff", 0, haut - .03, (HB + .0002) * z, z > 0 ? 0 : PI, VERNI); h(plaque(bande(.12, .03), .0014, BLEU).rotateZ(-.5), "#ffffff", .125, .03, HB + .0004, 0, VERNI);
    { const w = plaque(pluie, .0008, NOIR); w.scale(1.5, 1.5, 1); h(w, "#ffffff", -HB - .0012, .09, .03, -PI / 2); const v = plaque(coupe, .0008, NOIR); v.scale(1.5, 1.5, 1); h(v, "#ffffff", HB + .0012, .08, .02, PI / 2); }
    A.solid("Head", new T.CylinderGeometry(.02, .026, .03, 16), ADHESIF, 0, hy + haut + .012, -.03, tilt, 0, 0, VERNI); for (let k = 0; k < 11; k++) { const a = (k / 10 - .5) * 2, x = a * .085, e = .05 * cos(k * 2.1), y = hy + haut; hl(A, [[a * .008, y + .01, -.034], [x * .5, y + .135 - .05 * Math.abs(a), -.06 + e * .3], [x, y + .18 - .07 * Math.abs(a) + e * .3, -.14], [x * 1.25, y + .11 - .04 * Math.abs(a), -.225 + e * .3], [x * 1.35, y - .02 + e * .5, -.262]], [.005, .013, .017, .016, .012], k % 3 === 1 ? "#ff9cba" : k % 3 ? trim : "#e23a72", { flat: .16, n: 8, m: 20, face: [0, .3, 1], k0: .9 }); }
  } },
  // Poupée de papier : robe trapèze raide, liseré blanc sur chaque pièce, languettes à rabattre, pointillés et ciseaux.
  s1_languette: { morph: "femme", look: { roughness: .92, metalness: 0 }, glove: true, nails: false, spec: { bust: .014, glute: 0, hips: .95 }, make(A, c, m) {
    const { skin, coat, pants, trim } = c, oy = m.head.oy, a0 = m.head.a, hair = m.face.hair, BLANC = "#ffffff", CREME = "#fff3d6", NOIR = "#241a2a", PLI = "#c3c8d2", TO = A.torso;
    legs(A, [[-.1, .002, coat], [.2, .002], [.2, .004, pants], [1.62, .004], [1.62, .009, BLANC], [2.02, .008]], { fold: 0 }); both(s => A.band(A.leg[s], 1.62, BLANC, { w: .022, h: .006, out: .006 }));
    arms(A, [[-.2, 0, skin], [1.68, 0], [1.68, .007, BLANC], [2, .006]], { fold: 0 }); both(s => A.band(A.arm[s], 1.69, trim, { w: .01, h: .003, out: .006 }));
    A.wrap(TO, [[.868, .002, coat], [1.05, .004], [1.05, .013], [1.2, .014], [1.4, .014], [1.452, .012], [1.452, 0, skin], [1.62, 0]], { cap0: true, fold: 0 });
    // manches courtes : deux cornets raides
    both((s, i) => { const S = A.arm[s], cornet = (t, w) => mix(.052, .082, t) + w, bord = t => t > .93 ? BLANC : coat; boudin(A, S, -.14, .46, t => cornet(t, 0), bord, { bone: s + "Arm", n: 30, m: 14 }); boudin(A, S, .0, .46, t => cornet(.23 + .77 * t, -.004), () => "#2b9d9f", { bone: s + "Arm", n: 30, m: 3 }); const SU = (v, a, k) => { const q = S.axis(v), r = cornet((v / S.L1 + .14) / .6, k); return [0, 1, 2].map(j => q.p.getComponent(j) + q.front.getComponent(j) * cos(a) * r + q.out.getComponent(j) * sin(a) * r); }; for (const [u, a] of [[.08, 40], [.08, 105], [.08, -25], [.29, 72], [.29, 8], [.29, 136], [.29, -56]]) imprime(A, SU, A.v(S, u), d(a), rond(.0145), CREME, .064, { ...os(s + "Arm"), sens: -1 }); });
    // jupe : un cône raide, sans un pli, liseré blanc de papier découpé
    const Y0 = 1.075, Y1 = .545, W = trail(A, 0), jupe = (v, a, k = 0) => { const p = TO.at(Math.max(1.0, mix(Y0, Y1, v)), a, .014), l = Math.hypot(p[0], p[2]) || 1, x = sin(a) * mix(.158, .335, v), z = cos(a) * mix(.145, .255, v) - .012, q = ss(0, .16, v); return [mix(p[0], x, q) + sin(a) * k, mix(Y0, Y1, v), mix(p[2], z, q) + cos(a) * k]; }, J = { weight: W };
    const HB = .962; A.solid(O, peau(64, 16, (u, v) => jupe(v * HB, u * TAU), () => coat), BLANC, 0, 0, 0, 0, 0, 0, J); A.solid(O, peau(64, 2, (u, v) => jupe(mix(HB, 1, v), u * TAU, .001), () => BLANC), BLANC, 0, 0, 0, 0, 0, 0, J); A.solid(O, peau(64, 4, (u, v) => jupe(mix(.35, 1, v), u * TAU, -.004), (u, v) => v > .97 ? BLANC : "#34aeb0", true), BLANC, 0, 0, 0, 0, 0, 0, J);
    // contour de papier : une coque blanche retournée déborde de 6 mm tout autour de la silhouette, sous tous les angles (elle ne porte pas d'ombre)
    const CT = { mat: "contour" }, coque = (n, k, f, w) => A.solid(O, peau(n, k, f, () => BLANC, true), BLANC, 0, 0, 0, 0, 0, 0, { ...CT, weight: w });
    coque(56, 7, (u, v) => jupe(mix(.02, 1.012, v), u * TAU, .0075), W); coque(40, 12, (u, v) => TO.at(mix(1.07, 1.455, v), u * TAU, .0205), p => TO.weight(p, p[1]));
    both(s => { const S = A.arm[s]; coque(24, 5, (u, v) => { const t = mix(.12, 1.03, v), q = S.axis(A.v(S, mix(-.14, .46, t))), r = mix(.052, .082, t) + .0065; return [0, 1, 2].map(j => q.p.getComponent(j) + q.front.getComponent(j) * cos(u * TAU) * r + q.out.getComponent(j) * sin(u * TAU) * r); }, os(s + "Arm").weight); });
    const pose = (g, k, v, a, out = .0015, rot = 0, o = {}) => { const p = jupe(v, a, out), q = jupe(v + .02, a), b = jupe(v, a + .02), up = new T.Vector3(p[0] - q[0], p[1] - q[1], p[2] - q[2]).normalize(), x = new T.Vector3(b[0] - p[0], 0, b[2] - p[2]).normalize(), n = x.clone().cross(up).normalize(); up.copy(n).cross(x).normalize(); const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(x, up, n)); A.solid(O, g.rotateZ(rot), k, p[0], p[1], p[2], e.x, e.y, e.z, { ...J, ...o }); };
    for (const [v, n, r, k] of [[.14, 7, .02, 0], [.33, 9, .023, .5], [.52, 11, .025, 0], [.71, 13, .027, .5]]) for (let j = 0; j < n; j++) imprime(A, jupe, v, (j + k) / n * TAU, rond(r).map(([x, y]) => [x, y / (Y0 - Y1)]), CREME, mix(.15, .3, v), { weight: W, sens: -1 });
    for (let j = 0; j < 44; j++) if (j !== 3 && j !== 4) imprime(A, jupe, .905, (j + .5) / 44 * TAU, tiret(.027, .009), NOIR, .29, { weight: W });
    // petits ciseaux imprimés sur la ligne à découper
    { const cx = 4 / 44 * TAU, g = [trait([[.03, .009], [-.004, -.004], [-.013, -.008]], .0038, { droit: true }), trait([[.03, -.009], [-.004, .004], [-.013, .008]], .0038, { droit: true }), ...[1, -1].map(i => trait(Array.from({ length: 9 }, (_, k) => [-.02 + cos(k / 8 * TAU) * .0078, .0112 * i + sin(k / 8 * TAU) * .0066]), .0036, { ferme: true, m: 18 }))]; for (const x of g) pose(x, NOIR, .905, cx, .0024); }
    // corsage : pois, col rond, nœud, ceinture
    for (const [y, a] of [[1.17, 28], [1.17, -28], [1.17, 88], [1.17, -88], [1.17, 150], [1.17, -150], [1.265, 0], [1.265, 58], [1.265, -58], [1.265, 118], [1.265, -118], [1.265, 180], [1.355, 30], [1.355, -30], [1.355, 150], [1.355, -150], [1.355, 90], [1.355, -90]]) if (y < 1.34 || Math.abs(a) !== 90) imprime(A, (u, b, k) => TO.at(u, b, k), y, d(a), rond(.0165), CREME, .115, { plus: .0165, weight: p => TO.weight(p, p[1]) });
    const PT = { weight: p => TO.weight(p, p[1]) }, col = (r, a, k = 0) => { const s = sin(a), z = cos(a); return [s * (mix(.062, .112, r) + k * .5), 1.492 - r * (.012 + .046 * z * z) + k * .8, -.043 + z * (mix(.056, z > 0 ? .112 : .096, r) + k * .5)]; };
    A.solid(O, sheet((u, v) => { const a = mix(.07, TAU - .07, u), e = Math.min(u, 1 - u); return col(v * (1 - .28 * bell(e, .018)), a); }, 64, 4, { th: .0035 }), BLANC, 0, 0, 0, 0, 0, 0, PT); for (let k = 0; k < 22; k++) imprime(A, col, .8, mix(.36, TAU - .36, k / 21), tiret(.016, .075), NOIR, .105, { plus: .0022, ...PT });
    A.band(TO, 1.072, BLANC, { w: .046, h: .006, out: .014 }); A.band(TO, 1.072, trim, { w: .036, h: .008, out: .015 });
    // languettes : du papier blanc, à plat dans le plan de la planche, un pli gris à la base
    const patte = (p, rz, w, { lar = .092, h = .07, rx = 0, ry = 0 } = {}) => { A.solid(O, plaque(carte(lar, h, .009), .003, BLANC, { c2: "#f1f2f6" }).translate(0, 0, -.0015), BLANC, p[0], p[1], p[2], rx, ry, rz, { weight: w }); for (const z of [1, -1]) A.solid(O, new T.PlaneGeometry(lar * .96, .0026).rotateY(z > 0 ? 0 : PI).translate(0, .012, .0021 * z), PLI, p[0], p[1], p[2], rx, ry, rz, { weight: w }); };
    both((s, i) => {
      patte([.137 * i, 1.462, -.036], -.5 * i, () => [[s + "Shoulder", .75], ["Spine2", .25]], { rx: -.3, h: .076, lar: .088 });
      patte([.15 * i, 1.074, -.004], -PI / 2 * i, () => [["Hips", .7], ["Spine", .3]], { lar: .076, h: .066 });
      const h = jupe(.9, PI / 2 * i); patte([h[0] - .004 * i, h[1], h[2]], -PI / 2 * i - .28 * i, W, { lar: .1, h: .072 });
      const F = A.arm[s], q = F.axis(A.v(F, 1.74)), n = q.front.clone().multiplyScalar(-.55).addScaledVector(q.out, .85).normalize(), M = new T.Matrix4().makeBasis(q.d.clone().negate(), n, q.d.clone().negate().cross(n).normalize()), e = new T.Euler().setFromRotationMatrix(M), p = q.p.clone().addScaledVector(n, .024); A.solid(O, plaque(carte(.058, .056, .01), .003, BLANC).translate(0, 0, -.0015), BLANC, p.x, p.y, p.z, e.x, e.y, e.z, os(s + "ForeArm")); for (const z of [1, -1]) A.solid(O, new T.PlaneGeometry(.055, .0024).rotateY(z > 0 ? 0 : PI).translate(0, .011, .0021 * z), PLI, p.x, p.y, p.z, e.x, e.y, e.z, os(s + "ForeArm")); });
    // gros nœud de papier au col : deux boucles plates, liseré blanc
    { const n0 = TO.at(1.425, 0, .034), w = { weight: p => TO.weight([0, 1.425, 0], 1.425) }, bcl = (s, k) => [[0, .008], [.03, .034], [.062, .04], [.07, .02], [.068, -.012], [.058, -.032], [.028, -.026], [0, -.008]].map(([x, y]) => [x * s + (x > 0 ? k : 0), y * s + Math.sign(y) * k * (x > 0 ? 1 : .6)]), pan = k => [[-.004 - k, 0], [.02 + k, 0], [.046 + k, -.066 - k], [.03, -.056 - k], [.014 - k, -.074 - k]].reverse();
      for (const i of [1, -1]) for (const [k, z, col] of [[.0055, 0, BLANC], [0, .0032, trim]]) { const g = (pts, ry) => { const q = plaque(pts, .003, col); if (i < 0) q.rotateY(PI).translate(0, 0, .003); return q.translate(0, 0, z).rotateY(ry); }; A.solid(O, g(bcl(1, k), -.22 * i), BLANC, n0[0], n0[1], n0[2] - .002, -.12, 0, 0, w); A.solid(O, g(pan(k), -.08 * i), BLANC, n0[0], n0[1], n0[2] - .007, .1, 0, 0, w); }
      A.solid(O, plaque(carte(.031, .037, .009).map(([x, y]) => [x, y - .0185]), .006, BLANC), BLANC, n0[0], n0[1], n0[2] + .002, -.12, 0, 0, w); A.solid(O, plaque(carte(.022, .028, .007).map(([x, y]) => [x, y - .014]), .0035, "#ff86aa"), BLANC, n0[0], n0[1], n0[2] + .008, -.12, 0, 0, w); }
    // ciseaux d'écolier au bout d'un ruban, sur la hanche droite
    { const a = d(-52), v = .46, R0 = jupe(.02, a, .02), R1 = jupe(.3, a, .014); A.lock([R0, jupe(.14, a - .03, .02), R1], [.0045, .005, .0045], trim, { n: 8, m: 14, flat: .4, face: [sin(a), 0, cos(a)], weight: p => W(p), k0: 1 });
      const ech = 1.35, lame = i => plaque([[-.0045 * i, .02], [.0085 * i, .012], [.0125 * i, -.05], [.004 * i, -.074], [.0005 * i, -.05]][i > 0 ? "slice" : "reverse"](), .0026, "#e9eef6"); const po = (g, k, o) => pose(g.scale(ech, ech, ech), k, v, a, .004, 0, o); for (const i of [1, -1]) { const inc = .13 * i, k = i > 0 ? trim : "#ff86aa"; po(lame(i).rotateZ(-inc).translate(0, 0, i > 0 ? .003 : .0062), BLANC, { mat: "metal" }); po(new T.TorusGeometry(.0165, .0052, 8, 22).scale(.86, 1.12, 1).rotateZ(inc).translate(.0165 * i, .042, .0055), k); po(trait([[0, 0], [.0085 * i, .022]], .0095, { droit: true }).translate(0, 0, .0075), k); } po(ball(.0048, 10).translate(0, .002, .009), "#dfe5ee", { mat: "metal" }); }
    // souliers à bride
    { const L = A.lot("main"), i0 = L.pos.length / 3; A.shoes({ c: c.shoe, sole: BLANC, trim: BLANC, size: .9, high: .018, heel: .012 }); for (let i = i0; i < L.pos.length / 3; i++) if (L.pos[i * 3 + 1] > .07) L.col[i * 3] = L.col[i * 3 + 1] = L.col[i * 3 + 2] = .96; } both(s => A.band(A.leg[s], 1.965, trim, { w: .014, h: .006, out: .012 }));
    // cheveux de papier : un carré net, liseré blanc, volutes découpées à plat
    const bord0 = line([[0, .35], [.16, .355], [.27, .41], [.36, .58], [.42, .72], [.55, .75], [1, .77]]), bord = a => bord0(a) + .055 * Math.abs(sin(a * 4.2 + .5)) * bell(a, .55) - .03; skull(A, m, BLANC, { lim0: a => bord(a) - .06, lim1: a => bord(a) + .062, lift: .032, taper: .12, nu: 80, nv: 7 }); skull(A, m, hair, { lim1: bord, lift: a => .07 + .045 * ss(1, 2, Math.abs(a)), taper: .035, nu: 80, nv: 20 });
    { const h = A.at("Head"); coque(48, 9, (u, v) => { const a = u * TAU - PI, th = mix(.8, bord(a) + .045, v), r = a0 * (1.075 + .045 * ss(1, 2, Math.abs(a))) + .0055; return [h.x + sin(a) * sin(th) * r, h.y + oy + cos(th) * r * (m.head.sy || 1), h.z + cos(a) * sin(th) * r]; }, os("Head").weight); }
    const ruban = (V, L, th, k, x, y, z, ry, i) => { const C = new T.CatmullRomCurve3(V.map(p => new T.Vector3(p[0], p[1], 0)), false, "centripetal").getPoints(54), n = C.length - 1; H(A, sheet((u, v) => { const j = Math.round(u * n), p = C[j], a = C[Math.max(0, j - 1)], b = C[Math.min(n, j + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = L(u) * (v - .5); return [(p.x - (b.y - a.y) / l * w) * i, p.y + (b.x - a.x) / l * w, i > 0 ? th / 2 : -th / 2]; }, n, 1, { th }), k, x, y, z, { ry }); };
    both((s, i) => { for (const [x, y, z, ry, R] of [[.124, oy - .062, .04, .14, .047], [.112, oy - .076, -.06, 1, .043]]) { const V = [[-.022, .115], [-.026, .07], [-.026, .025], ...Array.from({ length: 17 }, (_, k) => { const t = k / 16, a = -2.75 + t * 7.4, r = mix(R, R * .3, t); return [.026 + cos(a) * r, -.006 + sin(a) * r]; })], L = t => mix(.036, .0125, ss(.05, .85, t)); ruban(V, t => L(t) + .0105, .004, BLANC, x * i, y, z, ry * i, i); ruban(V, L, .014, hair, x * i, y, z, ry * i, i); } });
    // joues rondes, imprimées
    both((s, i) => { const x = .082 * i, y = -.036, z = Math.sqrt(a0 * a0 - x * x - y * y); H(A, new T.CircleGeometry(.0205, 22), "#ff7d9c", x, oy + y, z + .0012, { rx: .24, ry: Math.atan2(x, z) }); });
    // canotier bien à plat, languette au sommet
    const h = (g, k, y, o = {}) => H(A, g.rotateX(-.05), k, 0, oy + .108 + y, -.004, o); h(lat([[.1, .001], [.196, .001], [.2, .004], [.196, .008], [.1, .008]], 56), BLANC, 0); h(lat([[.1, -.0012], [.19, -.0012], [.19, .0092], [.1, .0092]], 56), trim, 0); h(new T.CylinderGeometry(.118, .121, .066, 48), trim, .037); h(lat([[.119, 0], [.1215, 0], [.1215, .004], [.1185, .0045], [.1, .0035]], 48), BLANC, .068); h(lat([[.121, 0], [.1245, .001], [.1235, .027], [.12, .028]], 48), BLANC, .012); h(new T.CircleGeometry(.116, 40).rotateX(-PI / 2), "#ff7ba3", .0715);
    { const y = .072, g = plaque(carte(.092, .066, .011), .003, BLANC).translate(0, 0, -.0015); h(g.translate(0, 0, 0), BLANC, y); for (const z of [1, -1]) h(new T.PlaneGeometry(.088, .0028).rotateY(z > 0 ? 0 : PI).translate(0, .009, .0021 * z), PLI, y); }
  } },
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_altesse", "Altesse Hélium", "epic", true],
  ["s1_toutou", "Toutou Pouic", "hard", false],
  ["s1_carton", "Sire Carton", "hard", false],
  ["s1_languette", "Lise Languette", "medium", true],
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches). Lignes d'attente : choisis la tienne.
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_altesse: ["flotte", { ex: "kawaii", yaw: .12, h: [.02, .06], up: .06, sw: .13 }],
  s1_toutou: ["coucou", { ex: "happy", yaw: .24, h: [.06, .1], sw: .12 }],
  s1_carton: ["muscles", { ex: "proud", yaw: .16, sw: .05, s: [-.17, 0], h: [.04, -.06] }],
  s1_languette: ["naturel", { ex: "kawaii", l: [.55, -1, 0, .34, -1, .08], r: [-.55, -1, 0, -.34, -1, .08], ft: [.075, .127, .03, -.075, .127, .03], hip: .1, s: [-.1, 0], h: [.06, 0], yaw: .06, sw: .05, F: { L: "flat", R: "flat" } }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_altesse: "courte",
  s1_languette: "courte",
};
