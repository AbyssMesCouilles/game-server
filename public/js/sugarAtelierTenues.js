// Tenues de la Saison 1, deuxième vague : douze personnages cousus avec l'Atelier (body.js).
// Tout est décrit ici : fiche de vente, couleurs du modèle, coupe du corps et sculpture de la tête.
// Repères : ceux de sugarBodies.js. Tête : (0, 0, 0) = os Head, le centre du crâne est à la hauteur `oy` de la fiche.
import * as T from "three";
import { RAD, TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "./body.js";
import { shell, line, feet } from "./oldBodies.js";

const PI = Math.PI, CREAM = "#fff3dc", SNOW = "#fffaff", GOLD = "#f5b93f", INK = "#2b1f45";
// Matières lumineuses : un appel de dessin de plus, seulement pour les tenues qui s'en servent.
Object.assign(MATS, { braise: { roughness: .4, metalness: .1, emissive: "#ff9d2e", emissiveIntensity: .85 }, lagon: { roughness: .3, metalness: 0, emissive: "#37c8ff", emissiveIntensity: .45 } });

// ---------- Outils ----------
const d = x => x * RAD, both = f => { f("Left", 1); f("Right", -1); }, sin = Math.sin, cos = Math.cos;
const legs = (A, keys, o) => both(s => A.wrap(A.leg[s], keys, o)), arms = (A, keys, o) => both(s => A.wrap(A.arm[s], keys, o));
const body = (A, { pants, top, skin, waist = 1.075, hem = waist - .02, neck = 1.492, loose = .013, belly = loose, low = .007 }, o) => A.wrap(A.torso, [[.868, .004, pants], [.93, low], [hem, low], [hem, loose + .006, top], [hem + .035, loose + .004], [1.12, belly], [1.25, loose], [1.44, .01], [neck, .008], [neck, 0, skin], [1.62, 0]], { cap0: true, ...o });
const ball = (r, n = 14) => new T.SphereGeometry(r, n, Math.max(6, n * .7 | 0)), disc = (r, h, n = 24) => new T.CylinderGeometry(r, r, h, n).rotateX(PI / 2), ring = (R, r, n = 30) => new T.TorusGeometry(R, r, 8, n);
const lat = (pts, n = 40, a = 0, b = TAU) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n, a, b);
/** Pièce rigide sur la tête. */
const H = (A, geo, c, x, y, z, o = {}) => A.solid("Head", geo, c, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, o);
/** Mèche, corne ou ruban sur la tête. */
const hl = (A, pts, w, c, o) => A.lock(pts, w, c, { rel: "Head", n: 12, m: 22, ...o });
const star = (A, S, u, a, r, c, out = .008, o = {}) => A.place(S, u, a, out, starGeo(r, o.n || 5, o.q || .5, .3), c, { mat: "shiny", ...o });
const belt = (A, y, c, { w = .036, h = .006, out = .014, buckle = null, bw = .05, bh = .042 } = {}) => { A.band(A.torso, y, c, { w, h, out }); if (buckle) { pt(A, y, 0, bw, bh, buckle, { out: out + h, th: .007, e: .4, mat: "metal", n: 22 }); pt(A, y, 0, bw * .55, bh * .5, shade(c, .7), { out: out + h + .0065, th: .002, e: .4, n: 16 }); } };
/** Couleur par facette : rayures et quartiers aux bords nets, relief toujours lisse. */
const facets = (g, f) => { const G = g.index ? g.toNonIndexed() : g, p = G.attributes.position, a = new Float32Array(p.count * 3), c = new T.Color(); if (G !== g) g.dispose(); for (let i = 0; i < p.count; i += 3) { c.set(f((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); for (let j = 0; j < 3; j++) a.set([c.r, c.g, c.b], (i + j) * 3); } G.setAttribute("color", new T.BufferAttribute(a, 3)); return G; };
/** Voile à deux faces : f(u, v) → [x, y, z], épaisseur th, couleur tint(u, v). */
function sheet(f, nu, nv, { th = .006, tint = null } = {}) {
  const P = [], C = [], idx = [], W = nu + 1, N = W * (nv + 1), c = new T.Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); if (tint) { c.set(tint(i / nu, j / nv)); C.push(c.r, c.g, c.b); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal, Q = [...P], R = [...n.array], I = [...idx];
  for (let i = 0; i < N; i++) { Q.push(P[i * 3] - n.getX(i) * th, P[i * 3 + 1] - n.getY(i) * th, P[i * 3 + 2] - n.getZ(i) * th); R.push(-n.getX(i), -n.getY(i), -n.getZ(i)); }
  for (let i = 0; i < idx.length; i += 3) I.push(idx[i] + N, idx[i + 2] + N, idx[i + 1] + N);
  const rim = [...Array(nu).keys()].map(i => [i + 1, i]).concat([...Array(nu).keys()].map(i => [nv * W + i, nv * W + i + 1]), [...Array(nv).keys()].map(j => [j * W, (j + 1) * W]), [...Array(nv).keys()].map(j => [(j + 1) * W + nu, j * W + nu]));
  for (const [a, b] of rim) I.push(a, b, b + N, a, b + N, a + N);
  g.setAttribute("position", new T.Float32BufferAttribute(Q, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(R, 3)); g.setIndex(I); if (tint) g.setAttribute("color", new T.Float32BufferAttribute([...C, ...C], 3)); return g;
}
const O = new T.Vector3();
/** Poids d'un pan de tissu qui part de la taille : bassin, puis cuisses. */
const hang = A => { const hy = A.at("LeftUpLeg").y; return p => { const h = ss(-.055, .1, hy - p[1]) * .97, l = ss(-.06, .06, p[0]); return [["Hips", 1 - h], ["LeftUpLeg", h * l], ["RightUpLeg", h * (1 - l)]].filter(x => x[1] > .003); }; };
/** Pan de manteau autour des hanches, de l'angle a0 à a1 (180° = derrière). hem(s) : longueur relative du bas. */
const drape = (A, c, { top = 1.07, len = .5, a0 = d(70), a1 = d(290), flare = .1, out = .02, hem = () => 1, edge = null, edgeW = .05, folds = 7, nu = 48, nv = 18, th = .007, mat } = {}) => {
  const S = A.torso, f = (u, v) => { const a = mix(a0, a1, u), t = v * hem(u), y = top - len * t, p = S.at(Math.max(.955, y), a, out + .012 * ss(0, .3, t)), l = Math.hypot(p[0], p[2]) || 1, r = flare * t ** 1.2 + .012 * ss(.1, .6, t) * sin(a * folds); return [p[0] + p[0] / l * r, y, p[2] + p[2] / l * r]; };
  A.solid(O, sheet(f, nu, nv, { th, tint: (u, v) => edge && (1 - v) * len < edgeW ? edge : c }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: hang(A), mat });
};
/** Plaque sur le buste à la vraie largeur : devant et derrière, le buste est presque plat et A.patch la rétrécirait. */
const pt = (A, u, a, w, h, c, o) => {
  const S = A.torso, D = t => { const p = S.at(u, a + t), q = S.at(u, a - t); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }, P = S.point(u, a), Q = S.point(u, a + .05), R = Math.hypot(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]) / .05;
  let lo = 0, hi = 1.5; for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; if (D(m) < w * .96) lo = m; else hi = m; } return A.patch(S, u, a, Math.max(w * .7, 2 * lo * R), h, c, { stiff: !a || a === PI, ...o });
};
/** Queue souple derrière le bassin. */
const tail = (A, pts, w, c, o) => A.lock(pts.map(p => [p[0], .985 + p[1], -.115 + p[2]]), w, c, { bone: "Hips", n: 16, m: 34, face: [0, 1, 0], k0: .8, ...o });
/** Plaques d'épaule superposées, du haut vers le bas du bras. */
const pauldron = (A, s, rows, o = {}) => rows.forEach(([u, w, h, c, out, rim]) => A.patch(A.arm[s], u, d(82), w, h, c, { out, th: .014, e: o.e ?? .55, n: 34, rim, mat: o.mat }));
const bell3 = (A, x, y, z, r) => { H(A, ball(r, 14), GOLD, x, y, z, { mat: "metal" }); H(A, ring(r * .98, r * .13, 18), shade(GOLD, .7), x, y, z, { rx: PI / 2, mat: "metal" }); H(A, ball(r * .24, 8), INK, x, y - r * .72, z + r * .62); };
/** Visière : croissant qui se fond dans la coiffe aux deux bouts. */
const visor = (A, c, y, r, len, drop, half, o = {}) => H(A, sheet((u, v) => { const t = (u * 2 - 1) * half, k = Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)), q = r + len * k * v; return [sin(t) * q, -drop * k * v ** 1.4, cos(t) * q]; }, 40, 8, { th: .009, tint: o.edge ? (u, v) => v > .86 ? o.edge : c : null }), o.edge ? "#ffffff" : c, 0, y, .002, o);
/** Moustache en deux mèches symétriques, posée devant le visage. */
const whiskers = (A, pts, w, c, o) => both((s, i) => hl(A, pts.map(p => [p[0] * i, p[1], p[2]]), w, c, o));

// ---------- Fiches : couleurs et tête ----------
// a : rayon du crâne, oy : hauteur, sy : allongement, k : taille du visage, eyes seul (sans face) : regard lumineux
const fiche = ({ skin, coat, pants, glove = skin, shoe, trim, a = .148, oy = .118, sy = 1.045, face = {}, glow = null, rough = .62, metal = .03 }) => ({
  own: true, studio: true, mute: !!glow, trim, rough, metal, pelvis: { col: pants, a: .3 }, belly: { col: coat, a: .3 }, chest: { shape: "own", col: coat }, foot: { col: shoe }, hand: { col: glove, a: .05 },
  head: { shape: "sphere", a, col: skin, oy, sy }, face: glow ? null : { skin, ears: false, brow: "#734458", mouth: "#702a44", eyes: "#4a3052", ...face }, eyes: glow,
});
const M12 = {
  s1_zephyr: fiche({ skin: CREAM, coat: "#c98f4e", pants: "#27406b", glove: "#fffaf0", shoe: "#5b3426", trim: GOLD, a: .205, oy: .262, sy: 1.08, face: { k: 1.42, eyes: "#1f6f86", brow: "#a8552f", nose: false } }),
  s1_guimaudrak: fiche({ skin: "#7ddcd4", coat: "#7ddcd4", pants: "#7ddcd4", shoe: "#7ddcd4", trim: GOLD, a: .168, oy: .098, sy: .98, face: { k: 1.16, eyes: "#e2487f", brow: "#3a9d9d", nose: false }, rough: .5 }),
  s1_umbra: fiche({ skin: "#0d0a1a", coat: "#40338a", pants: "#241c49", glove: "#54439c", shoe: "#372c78", trim: "#f3b94a", a: .138, oy: .115, glow: "#ffd36b", rough: .42, metal: .25 }),
  s1_medusine: fiche({ skin: "#cdb9ff", coat: "#5a58c9", pants: "#cdb9ff", shoe: "#4a47b5", trim: "#7ff0ff", oy: .104, face: { eyes: "#1aa6c9", brow: "#7d63c9", mouth: "#6a2a78", hair: null } }),
  s1_globille: fiche({ skin: "#eef8ff", coat: "#e23a4b", pants: "#fff5ea", glove: "#ffd24a", shoe: "#e23a4b", trim: "#cfd8e6", a: .186, oy: .19, sy: 1, face: { k: 1.2, eyes: "#2f6fd8", brow: "#e23a4b", nose: false }, rough: .35 }),
  s1_nougat: fiche({ skin: "#d99a6c", coat: "#7a2f3f", pants: "#f3e3c8", glove: "#4b2a30", shoe: "#3b2328", trim: "#ffb13d", face: { eyes: "#5a2a1c", brow: "#2d1a1a", angry: .42, ears: false } }),
  s1_nuagine: fiche({ skin: "#8d5539", coat: "#4b3aa8", pants: "#ffd9ec", shoe: "#33286f", trim: GOLD, face: { eyes: "#7b3fd0", brow: "#cdbcf5", hair: "#e9e2ff", mouth: "#5a1e2e" } }),
  s1_fizz: fiche({ skin: "#eeb189", coat: "#ff7a3c", pants: "#3b2f7d", shoe: SNOW, trim: "#c8f135", oy: .106, face: { eyes: "#1b8f6a", brow: "#0f8f8a", hair: "#18c4bd", ears: true } }),
  s1_turbulence: fiche({ skin: "#eda981", coat: "#7b4a30", pants: "#2c3f63", glove: "#4a2c20", shoe: "#3a251d", trim: GOLD, face: { eyes: "#2f6d9c", brow: "#f4f1ea", hair: "#f4f1ea", ears: true } }),
  s1_rainette: fiche({ skin: "#8fd35c", coat: "#ffcf33", pants: "#4a86c9", shoe: "#ff6f8f", trim: "#ffffff", a: .17, oy: .092, sy: .84, face: { eyes: "#d9762b", brow: "#5fa53a", mouth: "#3d5a1e", nose: false, k: 1.12, ex: .076, ey: .088, ez: .122 } }),
  s1_arlequin: fiche({ skin: "#fff0ea", coat: "#ff5f94", pants: "#ff5f94", glove: "#ffffff", shoe: "#2f2550", trim: GOLD, face: { eyes: "#6a3fc2", brow: "#2f2550", mouth: "#c02a58" } }),
  s1_triboule: fiche({ skin: "#ff9fbf", coat: "#d9954c", pants: "#8a5230", glove: "#ffffff", shoe: "#fff3dc", trim: "#74e3cf", a: .172, oy: .118, sy: .94, face: { k: 1.16, eyes: "#7a3a24", brow: "#d5607f", mouth: "#8a2744", nose: false }, rough: .5 }),
};
export const ATELIER_MODELS = Object.fromEntries(Object.entries(M12).map(([id, M]) => [id, { ...M, sugar: id }]));

// ---------- Coupes ----------
const weave = (u, a) => { const i = Math.floor(u / .021), j = Math.floor(a / TAU * 24); return (i + j) % 2 ? 1.08 : .74; };
export const TENUES = {
  // Montgolfière vivante : enveloppe à quartiers, gilet d'osier, sacs de lest.
  s1_zephyr: { morph: "rond", spec: { belly: .03, waist: 1.1 }, glove: true, make(A, c, M) {
    const { pants, shoe, trim } = c, wine = "#d8475a", teal = "#2fb3ad", rope = "#ecd3a0", a = M.head.a, oy = M.head.oy;
    legs(A, [[-.1, .01, pants], [.3, .018], [.9, .016], [1.12, .012], [1.12, .02, shoe], [1.2, .018], [1.5, .012], [2.02, .014]]);
    A.wrap(A.torso, [[.868, .005, pants], [1.03, .01], [1.03, .024, "#d6a05c"], [1.12, .022], [1.3, .024], [1.41, .03], [1.41, .01, SNOW], [1.5, .008], [1.62, .004]], { cap0: true, n: 72, step: .0105, fold: 0, shade: (u, t) => u > 1.032 && u < 1.41 ? weave(u, t) : 1 });
    arms(A, [[-.2, .012, SNOW], [.1, .034], [.5, .036], [.92, .022], [1.4, .034], [1.72, .03], [1.8, .012], [1.8, .017, wine], [1.95, .02], [1.95, .003], [2, .002]], { fold: .004 });
    both((s, i) => { A.band(A.arm[s], 1.8, trim, { w: .014, h: .006, out: .018 }); A.band(A.leg[s], 1.13, trim, { w: .014, h: .005, out: .02 }); for (let j = 0; j < 3; j++) A.place(A.leg[s], 1.3 + j * .17, d(88), .014, disc(.008, .005), trim, { mat: "metal" }); A.strap(A.leg[s], [[.05, d(90)], [.5, d(90)], [1.05, d(90)]], .014, trim, { out: .017, th: .003 }); });
    A.band(A.torso, 1.415, "#8a4d2c", { w: .044, h: .014, out: .026 }); A.band(A.torso, 1.035, "#8a4d2c", { w: .044, h: .01, out: .024 }); belt(A, 1.035, "#8a4d2c", { w: .03, out: .03, buckle: trim, bw: .06, bh: .05 });
    // sacs de lest pendus à la ceinture
    for (const [ang, col] of [[56, wine], [98, teal], [-56, teal], [-98, wine]]) { const P = A.pin(A.torso, 1.02, d(ang), .062); A.solid(P.p, lat([[0, -.082], [.03, -.079], [.041, -.055], [.038, -.024], [.019, -.004], [.013, .002], [.022, .012], [0, .013]], 18), col, 0, 0, 0, 0, 0, 0, { weight: [["Hips", 1]] }); A.solid(P.p, ring(.015, .0045, 16), rope, 0, 0, 0, PI / 2, 0, 0, { weight: [["Hips", 1]] }); }
    A.strap(A.torso, [[1.4, d(28)], [1.32, d(23)], [1.24, d(20)], [1.06, d(20)]], .012, rope, { out: .026 }); A.strap(A.torso, [[1.4, d(-28)], [1.32, d(-23)], [1.24, d(-20)], [1.06, d(-20)]], .012, rope, { out: .026 });
    A.bow(A.torso, 1.44, 0, .046, wine, { out: .03, tails: 0, open: .3 }); star(A, A.torso, 1.25, 0, .038, trim, .034, { n: 8, q: .45 });
    // brûleur et cordages entre la nacelle et l'enveloppe
    H(A, lat([[0, -.06], [.062, -.058], [.07, -.035], [.05, -.02], [.05, .012], [.078, .03], [.082, .046], [0, .047]], 30), "#c98a2c", 0, 0, 0, { mat: "metal" });
    for (let j = 0; j < 8; j++) { const t = (j + .5) / 8 * TAU, R = [.155, .125, .1]; A.lock([[sin(t) * R[0], 1.43, -.03 + cos(t) * .125], [sin(t) * .12, 1.5, -.02 + cos(t) * .105], [sin(t) * .095, 1.6, cos(t) * .095]], [.0045, .0045, .0045], rope, { n: 6, m: 8, k0: 1, weight: (p, q) => q < .3 ? [["Spine2", 1]] : [["Spine2", 1 - ss(.3, 1, q)], ["Head", ss(.3, 1, q)]] }); }
    // enveloppe : douze quartiers bombés, ouverte en ovale sur le visage
    const Y = [[-.262, .062], [-.235, .098], [-.19, .143], [-.13, .176], [-.07, .197]], prof = y => { if (y > -.07) return Math.sqrt(Math.max(0, a * a - (y / 1.08) ** 2)); let i = 0; while (i < 3 && Y[i + 1][0] < y) i++; return mix(Y[i][1], Y[i + 1][1], (y - Y[i][0]) / (Y[i + 1][0] - Y[i][0])); };
    const nu = 96, nv = 40, pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = i / nu * TAU, th = j / nv, y = j < 31 ? cos(j / 31 * PI * .612) * a * 1.08 : mix(cos(PI * .612) * a * 1.08, -.262, (j - 31) / 9), q = Math.atan2(sin(t), cos(t)), e = Math.hypot(q / .86, (y + .012) / .125), open = ss(1, 1.22, e), r = prof(y); const lobe = r * (.02 + .055 * Math.abs(sin(t * 6))) * ss(0, .12, th); const R = r + (lobe + .006) * open - .006 * (1 - open); pos.push(sin(t) * R, y + (y > 0 ? .008 * open : 0), cos(t) * R); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i; idx.push(p, p + nu + 1, p + 1, p + 1, p + nu + 1, p + nu + 2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const cols = [wine, CREAM, teal, GOLD];
    H(A, facets(g, (x, y, z) => { const t = (Math.atan2(x, z) + TAU) % TAU; return y < -.225 ? "#8a4d2c" : cols[Math.floor(t / TAU * 12) % 4]; }), "#ffffff", 0, oy, 0);
    H(A, ring(a * .985 + .012, .0085, 60), GOLD, 0, oy + .118, 0, { rx: PI / 2, scale: [.862, .862, 1], mat: "metal" });
    for (let j = 0; j < 12; j++) { const t = (j + .5) / 12 * TAU, r = .19; H(A, ball(.013, 10), j % 2 ? wine : GOLD, sin(t) * r, oy + .108, cos(t) * r, { mat: "shiny" }); }
    H(A, lat([[0, 0], [.055, .002], [.05, .016], [.02, .024], [.012, .045], [0, .047]], 24), GOLD, 0, oy + a * 1.08 - .004, 0, { mat: "metal" });
    hl(A, [[0, oy + .25, 0], [0, oy + .3, 0], [0, oy + .345, 0]], [.004, .004, .004], "#8a4d2c", { n: 6 }); H(A, sheet((u, v) => [u * .1, (v - .5) * .056 * (1 - .8 * u), .012 * sin(u * 7)], 14, 4, { th: .004 }), wine, .002, oy + .318, 0);
    whiskers(A, [[.004, oy - .052, .206], [.04, oy - .066, .212], [.085, oy - .06, .203], [.112, oy - .03, .19], [.1, oy - .008, .196], [.086, oy - .016, .2]], [.012, .019, .015, .01, .007, .003], "#a8552f", { n: 10 });
    A.shoes({ c: shoe, sole: "#2d1a14", trim, toe: "#7a4a34", size: 1.04, high: .03 });
  } },

  // Dragon en guimauve : ailes de barbe à papa, cornes en sucre d'orge, queue à cœur.
  s1_guimaudrak: { morph: "rond", spec: { belly: .04, waist: 1.14, arm: 1.08, handSize: 1.06 }, nails: "#fff0c9", make(A, c, M) {
    const { coat, trim } = c, dark = "#43b3b2", belly = "#fff0d6", pink = "#ff8fbd", oy = M.head.oy;
    A.wrap(A.torso, [[.868, .012, coat], [1, .016], [1.2, .014], [1.45, .012], [1.62, .008]], { cap0: true, fold: 0 }); arms(A, [[-.2, .01, coat], [.4, .012], [1.2, .012], [1.8, .009], [2, .002]], { fold: 0 }); legs(A, [[-.1, .012, coat], [.5, .02], [1.1, .016], [2.02, .01]], { fold: 0 });
    // ventre en coussins
    for (let j = 0; j < 7; j++) { const y = 1.41 - j * .066; pt(A, y, 0, [.13, .19, .22, .235, .235, .21, .15][j], .078, j % 2 ? "#ffe3c4" : belly, { out: .012, th: .016, e: .62, n: 36 }); }
    both((s, i) => { A.band(A.arm[s], 1.8, trim, { w: .034, h: .008, out: .008, mat: "metal" }); A.place(A.arm[s], 1.8, d(60), .018, ball(.013, 12), pink, { mat: "shiny", scale: [1, 1, .6] }); for (let j = 0; j < 3; j++) A.patch(A.arm[s], .34 + j * .3, d(82), .05 - j * .006, .042, dark, { out: .011, th: .006, e: .9, n: 20 }); for (let j = 0; j < 3; j++) A.patch(A.leg[s], .42 + j * .27, d(92), .07 - j * .008, .056, dark, { out: .016, th: .007, e: .9, n: 20 });
      // ailes : trois nervures et leurs voiles
      const S0 = [.075 * i, 1.4, -.105], K = [[.13 * i, 1.55, -.2], [.3 * i, 1.72, -.25]], Tp = [[.52 * i, 1.72, -.23], [.55 * i, 1.45, -.27], [.42 * i, 1.24, -.25], [.13 * i, 1.17, -.15]], rib = (P, t) => { const k = K[0], q = 1 - t; return [q * q * S0[0] + 2 * q * t * k[0] + t * t * P[0], q * q * S0[1] + 2 * q * t * (k[1] - (Tp[0][1] - P[1]) * .32) + t * t * P[1], q * q * S0[2] + 2 * q * t * k[2] + t * t * P[2]]; };
      for (let j = 0; j < 3; j++) A.solid(O, sheet((u, v) => { const t = v * (1 - .2 * sin(u * PI) * v), p = rib(Tp[j], t), q = rib(Tp[j + 1], t), b = .024 * sin(u * PI) * v; return [mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u) - b]; }, 14, 16, { th: .007, tint: (u, v) => blendColor("#ff7fb4", "#ffd4e6", ss(.25, 1, v)) }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: [["Spine2", 1]] });
      for (let j = 0; j < 4; j++) A.lock([0, .25, .5, .75, 1].map(t => rib(Tp[j], t)), [.018 - j * .002, .016 - j * .002, .012, .009, .004], coat, { bone: "Spine2", n: 10, m: 20, tip: j < 3 ? dark : coat });
      A.lock([rib(Tp[0], .96), [.54 * i, 1.76, -.225], [.575 * i, 1.775, -.2]], [.009, .009, .001], GOLD, { bone: "Spine2", n: 8, m: 8 });
      // cornes torsadées, oreilles nageoires
      hl(A, [[.072 * i, oy + .13, -.01], [.105 * i, oy + .2, -.03], [.15 * i, oy + .262, -.075], [.158 * i, oy + .325, -.07]], [.032, .029, .02, .003], GOLD, { m: 26, tip: "#fff0c9" }); for (let j = 0; j < 4; j++) { const t = j / 4, P = [mix(.08, .15, t), oy + mix(.158, .262, t), mix(-.013, -.07, t)]; H(A, ring(.031 - j * .0032, .0055, 18), pink, P[0] * i, P[1], P[2], { rx: PI / 2 - .3, ry: -.42 * i }); }
      hl(A, [[.14 * i, oy + .02, -.03], [.21 * i, oy + .055, -.055], [.268 * i, oy + .1, -.1]], [.03, .046, .004], coat, { flat: .3, tip: pink }); hl(A, [[.14 * i, oy - .03, -.035], [.195 * i, oy - .025, -.06], [.24 * i, oy - .01, -.1]], [.022, .032, .003], dark, { flat: .3, tip: pink });
      H(A, ball(.026, 12), "#ff9fc4", .108 * i, oy - .045, .117, { scale: [1, .6, .5], ry: .7 * i });
      H(A, ball(.0075, 8), "#2f7f84", .021 * i, oy - .003, .215, { scale: [1, .7, .6] }); });
    // museau, crête et piquants moelleux
    H(A, ball(1, 20), blendColor(coat, "#ffffff", .3), 0, oy - .016, .165, { scale: [.063, .034, .052] });
    for (let j = 0; j < 4; j++) { const t = -.35 + j * .52; H(A, new T.ConeGeometry(.026, .062, 14), pink, 0, oy + cos(t) * .178, -sin(t) * .178, { rx: -t }); }
    for (let j = 0; j < 7; j++) { const P = A.pin(A.torso, 1.5 - j * .078, PI, .012), k = [.7, .95, 1.05, 1.05, 1, .95, .85][j]; if (j > 0) A.lock([[P.p.x, P.p.y + .012, P.p.z + .02], [P.p.x, P.p.y + .006, P.p.z - .022 * k], [P.p.x, P.p.y - .012, P.p.z - .055 * k]], [.029 * k, .021 * k, .002], pink, { n: 12, m: 10, weight: () => P.w }); }
    tail(A, [[0, .01, .05], [0, -.05, -.07], [.04, -.2, -.2], [.1, -.33, -.32], [.18, -.36, -.45], [.26, -.28, -.55], [.29, -.16, -.6]], [.085, .078, .062, .05, .038, .026, .016], coat); for (const [x, y, z, r] of [[.02, -.03, -.17, .024], [.07, -.18, -.29, .021], [.15, -.265, -.41, .018]]) A.solid("Hips", new T.ConeGeometry(r, r * 2.4, 12), pink, x, y + .985 - A.at("Hips").y, z - .13 - A.at("Hips").z, -.75, 0, 0);
    { const h = new T.Shape(), s = .062; h.moveTo(0, -.95 * s); h.bezierCurveTo(-.35 * s, -.6 * s, -1.05 * s, -.2 * s, -s, .35 * s); h.bezierCurveTo(-.95 * s, .9 * s, -.2 * s, .95 * s, 0, .4 * s); h.bezierCurveTo(.2 * s, .95 * s, .95 * s, .9 * s, s, .35 * s); h.bezierCurveTo(1.05 * s, -.2 * s, .35 * s, -.6 * s, 0, -.95 * s); const g = new T.ExtrudeGeometry(h, { depth: .018, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, -.009); A.solid("Hips", g, pink, .295, .885 - A.at("Hips").y, -.735 - A.at("Hips").z, 0, .55, 0, { mat: "shiny" }); }
    for (const [x, y, z, r, t] of [[0, .158, .075, .05, 0], [-.045, .15, .045, .042, 1], [.045, .152, .04, .044, 1], [0, .178, .02, .05, 2], [-.03, .165, -.03, .045, 0], [.032, .17, -.035, .043, 1], [0, .15, -.085, .046, 2], [0, .1, -.132, .042, 0], [0, .045, -.158, .034, 1]]) H(A, ball(r, 16), ["#ffb3d4", "#ffd0e4", "#ff9ac6"][t], x, oy + y, z, { scale: [1, .86, 1] }); hl(A, [[.004, oy + .17, .1], [-.02, oy + .15, .152], [-.052, oy + .112, .166], [-.066, oy + .098, .158]], [.03, .026, .014, .003], "#ffd0e4", { n: 12 });
    A.collar("#ffd9e9", { y: 1.478, rx: .122, rz: .108, r: .034, tilt: .24, bumps: 13 }); A.collar(trim, { y: 1.512, rx: .1, rz: .092, r: .011, tilt: .22, mat: "metal" }); A.place(A.torso, 1.425, 0, .05, ball(.026, 16), GOLD, { mat: "metal" }); A.place(A.torso, 1.418, 0, .073, ball(.006, 8), INK);
    feet(A, coat, { toes: 3, w: .062, len: .165, h: .062, r: .029, tip: belly, spread: .3 });
  } },

  // Chevalier de l'éclipse : armure nocturne, couronne solaire derrière le heaume.
  s1_umbra: { morph: "fort", spec: { shoulder: 21.4 }, glove: true, make(A, c, M) {
    const { coat, pants, trim } = c, night = "#120e26", violet = "#7a5ad0", oy = M.head.oy, a = M.head.a;
    legs(A, [[-.1, .01, pants], [.9, .012], [1.12, .012], [1.12, .022, coat], [1.4, .018], [1.8, .014], [2.02, .014]], { fold: .001 }); body(A, { pants, top: night, skin: night, waist: 1.05, loose: .012 }); arms(A, [[-.2, .01, night], [.9, .012], [1.18, .012], [1.18, .02, coat], [1.5, .016], [1.88, .02], [1.88, .004, night], [2, .002]], { fold: .001 });
    // plastron en trois lames, soleil noir au centre
    pt(A, 1.345, 0, .3, .19, coat, { out: .013, th: .02, e: .5, n: 44, rim: trim }); pt(A, 1.215, 0, .27, .078, violet, { out: .013, th: .013, e: .42, n: 36, rim: trim }); pt(A, 1.14, 0, .25, .076, coat, { out: .013, th: .012, e: .42, n: 36, rim: trim }); pt(A, 1.34, PI, .3, .2, coat, { out: .013, th: .016, e: .5, n: 44, rim: trim }); pt(A, 1.18, PI, .25, .1, violet, { out: .013, th: .012, e: .42, n: 32, rim: trim });
    A.place(A.torso, 1.345, 0, .036, starGeo(.066, 12, .72, .16), "#ffb743", { mat: "braise" }); A.place(A.torso, 1.345, 0, .046, disc(.041, .012, 30), night, { mat: "shiny" });
    both((s, i) => {
      pauldron(A, s, [[.62, .12, .1, coat, .016, trim], [.4, .145, .12, violet, .026, trim], [.13, .175, .16, coat, .036, trim]]); A.lock([0, 1, 2].map(k => { const P = A.pin(A.arm[s], .1, d(82), [.045, .1, .15][k]); return [P.p.x, P.p.y + [0, .02, .065][k], P.p.z]; }), [.021, .013, .001], trim, { mat: "metal", weight: () => A.pin(A.arm[s], .1, d(82)).w, n: 10, m: 12 });
      A.patch(A.arm[s], 1.42, d(70), .078, .15, violet, { out: .018, th: .011, e: .5, n: 28, rim: trim }); A.band(A.arm[s], 1.86, trim, { w: .016, h: .006, out: .019, mat: "metal" }); A.band(A.arm[s], 1.19, trim, { w: .012, h: .005, out: .019, mat: "metal" }); A.place(A.arm[s], 1, d(150), .012, ball(.036, 14), coat, { scale: [1, 1, .55] });
      A.place(A.leg[s], 1.0, 0, .01, ball(.056, 18), violet, { scale: [1, 1.15, .55] }); A.place(A.leg[s], 1.0, 0, .037, starGeo(.021, 4, .4, .3), trim, { mat: "metal" }); A.strap(A.leg[s], [[1.16, 0], [1.4, 0], [1.75, 0]], .02, trim, { out: .017, th: .007, mat: "metal" }); A.band(A.leg[s], 1.13, trim, { w: .014, h: .006, out: .021, mat: "metal" });
      A.patch(A.leg[s], .24, d(40), .13, .16, coat, { out: .016, th: .014, e: .5, n: 30, rim: trim }); A.patch(A.leg[s], .46, d(42), .11, .13, violet, { out: .012, th: .012, e: .5, n: 28, rim: trim });
      // croissants du heaume
      hl(A, [[.05 * i, oy + .115, .085], [.125 * i, oy + .165, .062], [.175 * i, oy + .265, .03], [.125 * i, oy + .37, .012], [.06 * i, oy + .408, .01]], [.02, .024, .024, .015, .001], trim, { flat: .6, mat: "metal", m: 30 }); });
    belt(A, 1.057, night, { w: .052, out: .027, buckle: trim, bw: .07, bh: .058 }); A.collar(coat, { y: 1.485, rx: .112, rz: .098, r: .024, tilt: .22, flat: 1.5 }); A.collar(trim, { y: 1.52, rx: .118, rz: .104, r: .007, tilt: .22, mat: "metal" });
    drape(A, "#33276b", { top: 1.065, len: .66, a0: d(62), a1: d(298), flare: .15, out: .02, hem: u => .8 + .2 * Math.abs(cos(u * PI * 4.5)) ** .7, edge: "#ffb743", edgeW: .034, folds: 9 });
    // heaume : coque ouverte sur le regard, arête, ventail
    shell(A, M, coat, { r: a, lim1: line([[0, .33], [.2, .35], [.32, .5], [.4, .74], [1, .8]]), lift: .11, taper: .12, nu: 72, nv: 26, side: .02 }); shell(A, M, violet, { r: a, a0: -PI * .42, a1: PI * .42, lim0: line([[0, .575], [.14, .555], [.42, .53]]), lim1: line([[0, .86], [.42, .8]]), lift: t => .1 + .06 * bell(t, .35), taper: .1, side: .05, nu: 40, nv: 14 });
    hl(A, [[0, oy + .1, .125], [0, oy + .168, .06], [0, oy + .17, -.05], [0, oy + .09, -.14], [0, oy - .02, -.158]], [.007, .013, .015, .013, .004], trim, { mat: "metal", m: 26 }); for (let j = -2; j <= 2; j++) if (j) H(A, new T.CapsuleGeometry(.0042, .03, 3, 8), night, j * .021, oy - .066, .153 - Math.abs(j) * .006, { rx: .3 });
    // couronne solaire
    const cz = -.175, cy = oy + .075; H(A, ring(.232, .0125, 64), "#ffd98a", 0, cy, cz, { mat: "braise" }); H(A, new T.CylinderGeometry(.222, .222, .006, 56).rotateX(PI / 2), "#0b0817", 0, cy, cz);
    for (let j = 0; j < 24; j++) { const t = j / 24 * TAU, L = j % 2 ? .05 : j % 4 ? .078 : .115, p = (r, q = 0) => [sin(t + q) * r, cy + cos(t + q) * r, cz]; hl(A, [p(.236), p(.24 + L * .5, .025), p(.24 + L, .07)], [.0125, .0085, .001], "#ffb743", { flat: .5, n: 8, m: 10, mat: "braise", k0: 1 }); } H(A, new T.CylinderGeometry(.018, .018, .05, 12).rotateX(PI / 2), trim, 0, oy + .03, -.146, { mat: "metal" });
    { const g = new T.Shape(); g.absarc(0, 0, .15, .6, TAU - .6, false); g.absarc(.062, 0, .115, TAU - .92, .92, true); H(A, new T.ExtrudeGeometry(g, { depth: .006, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 40 }).rotateY(PI), trim, -.012, cy, cz - .003, { mat: "metal" }); for (const [x, y, r] of [[.07, .03, .034], [.125, -.05, .018], [.1, .105, .015]]) H(A, starGeo(r, 4, .32, .3), "#ffd98a", -x, cy + y, cz - .006, { mat: "braise" }); }
    A.place(A.torso, 1.34, PI, .034, starGeo(.05, 12, .72, .16), trim, { mat: "metal" });
    A.shoes({ c: coat, sole: night, trim, toe: violet, size: 1.05, high: .03 });
  } },

  // Méduse du lagon : ombrelle nacrée, tentacules qui suivent la tête et le dos.
  s1_medusine: { morph: "femme", nails: "#7ff0ff", spec: { bust: .024 }, make(A, c, M) {
    const { coat, trim, skin } = c, lilac = "#9a7bf0", pink = "#ff9fd8", oy = M.head.oy;
    legs(A, [[-.1, .008, coat], [.26, .008], [.26, .002, skin], [.38, .002], [.38, .008, coat], [1.2, .006], [1.75, .007], [2.02, .009]], { fold: 0 }); body(A, { pants: coat, top: coat, skin, waist: 1.06, neck: 1.405, loose: .008 }, { fold: 0 }); arms(A, [[-.2, 0, skin], [.86, 0], [.86, .007, coat], [1.5, .006], [1.83, .008], [1.83, 0, skin], [2, 0]], { fold: 0 });
    A.band(A.torso, 1.405, pink, { w: .034, h: .012, out: .006, waves: 24 }); A.pearls(A.torso, 1.385, 26, .0062, SNOW, { out: .014 });
    both((s, i) => { A.band(A.arm[s], .87, pink, { w: .03, h: .012, out: .005, waves: 12 }); A.band(A.arm[s], 1.82, trim, { w: .014, h: .006, out: .007, mat: "lagon" }); A.band(A.leg[s], .39, pink, { w: .03, h: .01, out: .006, waves: 16 }); for (let j = 0; j < 5; j++) A.patch(A.leg[s], .62 + j * .24, d(80 + (j % 2) * 28), .034 - j * .003, .034 - j * .003, trim, { out: .006, th: .005, e: 1, n: 18, mat: "lagon" }); for (let j = 0; j < 3; j++) A.patch(A.arm[s], 1.1 + j * .2, d(80), .022 - j * .003, .022 - j * .003, trim, { out: .006, th: .005, e: 1, n: 16, mat: "lagon" });
      H(A, ball(.02, 10), "#ff9fd8", .086 * i, oy - .035, .112, { scale: [1, .55, .4], ry: .65 * i }); });
    pt(A, 1.31, 0, .07, .07, trim, { out: .009, th: .01, e: 1, n: 24, mat: "lagon", rim: SNOW }); A.strap(A.torso, [[1.4, d(24)], [1.31, d(17)], [1.2, d(20)], [1.09, d(30)]], .01, trim, { out: .009, mat: "lagon" }); A.strap(A.torso, [[1.4, d(-24)], [1.31, d(-17)], [1.2, d(-20)], [1.09, d(-30)]], .01, trim, { out: .009, mat: "lagon" });
    A.skirt({ top: 1.09, len: .3, flare: .16, pleats: 10, depth: .024, c: lilac, edge: pink, edgeW: .03, alt: "#b79cff", out: .012, wave: .02 }); A.skirt({ top: 1.095, len: .17, flare: .13, pleats: 10, depth: .02, c: pink, edge: SNOW, edgeW: .014, out: .02, wave: .016 }); A.band(A.torso, 1.092, trim, { w: .026, h: .008, out: .018, mat: "lagon" });
    // ombrelle : cloche à lobes, dessous rose, points de lumière
    const n = 96, R = [[.0, .305], [.07, .3], [.135, .275], [.19, .228], [.226, .165], [.242, .1], [.25, .06], [.236, .05], [.2, .072], [.15, .088], [.1, .1]], pos = [], idx = [], col = [], q = new T.Color(), A1 = new T.Color("#ffb4e2"), B1 = new T.Color("#7a62e6"), C1 = new T.Color("#ff86c8");
    R.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const t = i / n * TAU, k = ss(.12, .25, r), f = Math.abs(cos(t * 6)), rr = r * (1 + .035 * f * k), low = j > 4 && j < 8 ? -.022 * f : 0; pos.push(sin(t) * rr, y + low, cos(t) * rr); if (j < 7) q.copy(A1).lerp(B1, ss(0, 5, j) * (.82 + .18 * f)); else q.copy(C1); col.push(q.r, q.g, q.b); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); H(A, g, "#ffffff", 0, oy - .034, -.004, { mat: "shiny", rx: -.1 });
    for (let j = 0; j < 12; j++) { const t = (j + .5) / 12 * TAU, y = j % 2 ? .195 : .245, r = (j % 2 ? .213 : .178); H(A, ball(j % 2 ? .015 : .011, 10), trim, sin(t) * r, oy - .034 + y + cos(t) * r * .1, cos(t) * r, { mat: "lagon", scale: [1, 1, 1] }); }
    A.mane("#a98bff", { r: .154, len: .08, strands: 9, open: 1.12, tip: pink, top: .15 }); for (const x of [-1, 0, 1]) hl(A, [[x * .05, oy + .13, .1], [x * .066 + .018, oy + .1, .142], [x * .084 + .012, oy + .062, .148]], [.03, .03, .004], "#a98bff", { flat: .5, tip: pink });
    // tentacules : la tête en haut, le dos en bas
    const H0 = A.at("Head"), T9 = [[-118, .4], [-96, .27], [118, .4], [96, .27], [145, .5], [-145, .5], [168, .44], [-168, .44]];
    T9.forEach(([ang, L], j) => { const t = d(ang), pts = [0, .2, .4, .6, .8, 1].map((k, m) => { const r = .185 + .035 * sin(k * 2.6), w = .024 * sin(k * 9 + j * 1.7) * k; return [H0.x + sin(t) * r + cos(t) * w, H0.y + oy + .02 - L * k, H0.z + cos(t) * r - .025 * k]; }); A.lock(pts, [.013, .017, .015, .012, .009, .003], j % 2 ? pink : lilac, { n: 10, m: 30, tip: trim, weight: (p, k) => [["Head", 1 - ss(.1, .95, k) * .8], ["Spine2", ss(.1, .95, k) * .8 + .0001]] }); });
    A.shoes({ c: coat, sole: "#7ff0ff", trim: SNOW, toe: lilac, size: .92, high: .03 });
  } },

  // Distributeur de billes de gomme : globe plein, monnayeur, trappe.
  s1_globille: { morph: "rond", spec: { belly: .026, waist: 1.08, arm: .98 }, glove: true, make(A, c, M) {
    const { coat, pants, shoe, trim } = c, balls = ["#ff5d8f", "#ffcf3d", "#4fc3f7", "#7ddc6b", "#b388ff", "#ff914d", "#fffaf2"], oy = M.head.oy, a = M.head.a, dark = "#a3202f";
    legs(A, [[-.1, .01, pants], [.3, .022], [.95, .022], [1.05, .012], [1.05, .006, "#fffaf2"], [1.34, .007], ...[0, 1, 2].flatMap(j => [[1.34 + j * .16, .007, coat], [1.42 + j * .16, .007], [1.42 + j * .16, .007, "#fffaf2"], [1.5 + j * .16, .007]]), [2.02, .008]]);
    body(A, { pants, top: coat, skin: dark, waist: 1.04, loose: .02, neck: 1.478 }, { fold: 0, mat: "shiny" }); arms(A, [[-.2, .014, coat], [.1, .026], [.52, .026], [.56, .012], [.56, .01, "#fffaf2"], [1.72, .013], [1.72, .02, coat], [1.94, .022], [1.94, .003], [2, .002]], { fold: .002 });
    both((s, i) => { A.band(A.arm[s], .55, trim, { w: .02, h: .007, out: .022, mat: "metal" }); A.band(A.arm[s], 1.72, trim, { w: .014, h: .006, out: .02, mat: "metal" }); A.band(A.leg[s], 1.03, coat, { w: .034, h: .008, out: .018 }); for (let j = 0; j < 11; j++) A.patch(A.leg[s], .1 + (j * .083) % .86, d(j * 137.5), .034, .034, balls[j % 6], { out: .025, th: .008, e: 1, n: 16, mat: "shiny" }); });
    // façade chromée
    pt(A, 1.28, 0, .205, .19, trim, { out: .021, th: .014, e: .3, n: 40, mat: "metal" }); pt(A, 1.28, 0, .182, .166, "#f7fbff", { out: .036, th: .004, e: .3, n: 40 }); A.place(A.torso, 1.31, d(-13), .046, disc(.037, .016, 28), trim, { mat: "metal" }); A.place(A.torso, 1.31, d(-13), .06, new T.CapsuleGeometry(.0095, .052, 4, 10).rotateZ(.7), shade(trim, .8), { mat: "metal" }); pt(A, 1.32, d(16), .03, .062, "#e9b63d", { out: .04, th: .008, e: .4, mat: "metal", n: 20 }); pt(A, 1.323, d(16), .007, .036, INK, { out: .049, th: .002, e: .3, n: 12 });
    pt(A, 1.13, 0, .125, .078, trim, { out: .021, th: .018, e: .45, n: 32, mat: "metal" }); pt(A, 1.127, 0, .096, .054, "#5a121e", { out: .038, th: .004, e: .45, n: 28 }); A.place(A.torso, 1.118, d(-5), .048, ball(.019, 14), balls[0], { mat: "shiny" }); A.place(A.torso, 1.116, d(8), .047, ball(.018, 14), balls[1], { mat: "shiny" });
    A.band(A.torso, 1.035, trim, { w: .032, h: .01, out: .022, mat: "metal" }); pt(A, 1.29, PI, .2, .22, dark, { out: .021, th: .01, e: .3, rim: trim, n: 36 });
    // socle, globe rempli, couvercle
    H(A, lat([[0, -.05], [.115, -.048], [.142, -.03], [.148, -.012], [.128, .004], [.15, .024], [.162, .046], [.152, .058], [0, .058]], 44), coat, 0, 0, 0, { mat: "shiny" }); H(A, ring(.146, .008, 44), trim, 0, -.004, 0, { rx: PI / 2, mat: "metal" });
    for (let j = 0, k = 0; j < 190; j++) { const y = 1 - 2 * (j + .5) / 190, r = Math.sqrt(1 - y * y), t = j * 2.39996, x = sin(t) * r, z = cos(t) * r; if (y > .74 || y < -.78 || z > 0 && Math.hypot(x / .72, (y + .06) / .6) < 1) continue; H(A, ball(.0215 + .003 * sin(j * 3), 9), balls[k++ * 5 % 7], x * (a - .009), oy + y * (a - .009), z * (a - .009), { mat: "shiny" }); }
    H(A, lat([[0, .125], [.128, .126], [.147, .134], [.147, .15], [.12, .17], [.07, .19], [.03, .198], [.022, .21], [.03, .222], [.026, .24], [0, .247]], 44), coat, 0, oy, 0, { mat: "shiny" }); H(A, ring(.146, .007, 44), trim, 0, oy + .14, 0, { rx: PI / 2, mat: "metal" });
    for (const [x, y, r] of [[-.088, .085, .016], [-.104, .055, .009]]) H(A, ball(r, 10), "#ffffff", x, oy + y, Math.sqrt(a * a - x * x - y * y) - .002, { mat: "shiny", scale: [1, 1.5, .35], rz: -.5, ry: -.55 });
    A.shoes({ c: shoe, sole: "#fffaf2", trim, toe: "#fffaf2", laces: "#fffaf2", size: 1.04, high: .032, wide: 1.05 });
  } },

  // Rônin de nougat : armure de gaufrettes lacées, deux sabres en sucre d'orge.
  s1_nougat: { morph: "fort", nails: false, glove: true, make(A, c, M) {
    const { coat, pants, trim, skin } = c, lace = "#ff6f91", wafer = "#d9a05b", dark = "#3b2328", oy = M.head.oy, a = M.head.a;
    legs(A, [[-.1, .014, pants], [.3, .03], [.8, .042], [1.2, .05], [1.5, .058], [1.5, .012, dark], [2.02, .012]], { fold: .007, n: 30 }); body(A, { pants, top: dark, skin, waist: 1.05, neck: 1.482, loose: .012 }); arms(A, [[-.2, .01, dark], [.3, .02], [1, .02], [1.18, .012], [1.18, .016, coat], [1.84, .016], [1.84, .003, dark], [2, .002]], { fold: .003 });
    // cuirasse à lames lacées
    for (const [y, h, col] of [[1.12, .07, coat], [1.185, .07, "#8f3b4a"], [1.25, .07, coat], [1.315, .07, "#8f3b4a"]]) { A.band(A.torso, y, col, { w: h, h: .015, out: .012, n: 56 }); A.band(A.torso, y - .03, wafer, { w: .009, h: .005, out: .022, n: 56 }); }
    pt(A, 1.375, 0, .25, .1, coat, { out: .014, th: .016, e: .35, n: 40, rim: wafer }); pt(A, 1.38, PI, .27, .11, coat, { out: .014, th: .016, e: .35, n: 40, rim: wafer }); A.place(A.torso, 1.378, 0, .034, disc(.03, .01, 28), trim, { mat: "metal" }); A.place(A.torso, 1.378, 0, .04, starGeo(.021, 6, .5, .4), "#fff3dc", { mat: "shiny" });
    for (let j = 0; j < 12; j++) { const t = d(15 + j * 30); A.strap(A.torso, [[1.335, t], [1.23, t], [1.1, t]], .011, lace, { out: .0285, th: .004 }); }
    both((s, i) => { A.strap(A.torso, [[1.4, d(33 * i)], [1.462, d(56 * i)], [1.47, d(98 * i)], [1.44, d(140 * i)], [1.41, d(148 * i)]], .036, coat, { out: .013, th: .01 });
      // épaulières : cinq lames de gaufrette
      for (let j = 4; j >= 0; j--) { const u = .1 + j * .155, o = .046 - j * .006; A.patch(A.arm[s], u, d(82), .172 - j * .004, .066, j % 2 ? wafer : coat, { out: o, th: .012, e: .22, n: 36, rim: j % 2 ? "#a8703a" : wafer }); for (const x of [-32, 0, 32]) A.patch(A.arm[s], u, d(82 + x), .009, .044, lace, { out: o + .0125, th: .003, e: .4, n: 12 }); }
      A.patch(A.arm[s], 1.5, d(72), .07, .18, wafer, { out: .016, th: .01, e: .35, n: 28, rim: "#a8703a" }); for (const u of [1.28, 1.72]) A.band(A.arm[s], u, lace, { w: .013, h: .005, out: .017 }); A.band(A.leg[s], 1.52, lace, { w: .022, h: .007, out: .056 }); for (const g of [-62, -20, 135, 180, 222]) A.strap(A.leg[s], [[.55, d(g)], [.85, d(g)], [1.2, d(g)], [1.46, d(g)]], .008, "#d8c19c", { out: .001, th: .004, hug: 1 }); A.patch(A.leg[s], 1.76, 0, .066, .1, coat, { out: .013, th: .012, e: .4, rim: wafer });
      // tassettes : trois rangs sur chaque cuisse
      for (const g of [28, 92]) for (let j = 2; j >= 0; j--) A.patch(A.leg[s], .12 + j * .15, d(g), .115, .075, j % 2 ? wafer : coat, { out: .05 - j * .004, th: .011, e: .24, n: 30, rim: j % 2 ? "#a8703a" : wafer }); });
    A.band(A.torso, 1.062, trim, { w: .058, h: .012, out: .02, n: 48 }); A.bow(A.torso, 1.062, d(-24), .04, lace, { out: .036, tails: 2.4, open: .3 });
    // sabres rayés à la hanche gauche
    for (const [dy, L, col] of [[0, .62, "#fff3dc"], [.032, .42, "#ffd9e4"]]) { const p0 = [.17, 1.085 + dy, .17], p1 = [.262, 1.04 + dy, -.02], p2 = [.285, .92 + dy, -L * .72], Bz = new T.QuadraticBezierCurve3(new T.Vector3(...p0), new T.Vector3(...p1), new T.Vector3(...p2)); const g = new T.TubeGeometry(Bz, 52, .0145, 9); A.solid(O, facets(g, (x, y, z) => { const k = z * 24 + Math.atan2(y - 1.02, x - .24) / TAU * 1.4; return z > .035 ? (Math.floor(z * 55) % 2 ? dark : lace) : ((k % 1) + 1) % 1 < .42 ? "#f0506f" : col; }), "#ffffff", 0, 0, 0, 0, 0, 0, { mat: "shiny", weight: [["Hips", 1]] }); const G = Bz.getPoint(.42), q = Bz.getTangent(.42); A.solid(O, disc(.034, .008, 24), GOLD, G.x, G.y, G.z, -Math.asin(q.y), Math.atan2(q.x, q.z), 0, { mat: "metal", weight: [["Hips", 1]] }); for (const k of [0, 1]) { const P = Bz.getPoint(k); A.solid(O, ball(.0165, 12), k ? GOLD : dark, P.x, P.y, P.z, 0, 0, 0, { mat: "shiny", weight: [["Hips", 1]] }); } }
    // casque : bombe à côtes, couvre-nuque à trois étages, cimier
    shell(A, M, coat, { r: a, lim1: line([[0, .36], [.25, .38], [.45, .52], [1, .6]]), lift: .13, taper: .1, nu: 96, nv: 22, ripple: .012, waves: 16, twist: 0 }); for (let j = 0; j < 3; j++) H(A, lat([[.166 + j * .021, -.004 - j * .036], [.196 + j * .024, -.046 - j * .036], [.19 + j * .024, -.05 - j * .036], [.158 + j * .021, -.006 - j * .036], [.166 + j * .021, -.004 - j * .036]], 44, PI * .36, PI * 1.28), j % 2 ? wafer : "#8f3b4a", 0, oy + .035, -.006, { scale: [1, 1, .96] });
    visor(A, wafer, oy + .075, .138, .062, .02, 1.15, { edge: "#a8703a" }); A.solid("Head", ball(.022, 14), trim, 0, oy + .175, -.008, 0, 0, 0, { mat: "metal", scale: [1, .8, 1] });
    both((s, i) => { hl(A, [[.018 * i, oy + .085, .158], [.075 * i, oy + .12, .165], [.135 * i, oy + .2, .14], [.14 * i, oy + .3, .1]], [.016, .02, .017, .002], trim, { mat: "metal", flat: .45, m: 26 }); H(A, ball(.024, 12), lace, .152 * i, oy - .03, .02, { scale: [.6, 1, 1] }); hl(A, [[.15 * i, oy - .035, .025], [.118 * i, oy - .125, .062], [.03 * i, oy - .163, .098]], [.006, .006, .006], lace, { n: 8 }); });
    H(A, disc(.036, .012, 30), "#fff3dc", 0, oy + .1, .16, { rx: -.35, mat: "shiny" }); H(A, new T.TorusGeometry(.021, .0065, 8, 26, TAU * .85), lace, 0, oy + .1025, .167, { rx: -.35, mat: "shiny" }); whiskers(A, [[.008, oy - .034, .15], [.036, oy - .046, .152], [.058, oy - .078, .138]], [.006, .0085, .001], "#2d1a1a", { n: 8 }); hl(A, [[0, oy - .1, .118], [0, oy - .14, .126], [0, oy - .185, .118]], [.02, .016, .002], "#2d1a1a", { n: 10 });
    A.shoes({ c: dark, sole: wafer, trim: lace, toe: coat, size: 1.02, high: .034 });
  } },
};

/** Recolore ce que `make` vient de coudre quand test(x, y, z) est vrai (costume mi-parti). */
const halve = (A, make, from, to, test) => { const L = A.lot("main"), i0 = L.pos.length / 3, a = new T.Color(from), b = new T.Color(to); make(); for (let i = i0; i < L.pos.length / 3; i++) if (test(L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2])) { L.col[i * 3] *= b.r / a.r; L.col[i * 3 + 1] *= b.g / a.g; L.col[i * 3 + 2] *= b.b / a.b; } };
/** Vermicelles posés sur un membre. */
const sprinkles = (A, S, u0, u1, n, out, list, k = 1) => { for (let j = 0; j < n; j++) A.place(S, mix(u0, u1, (j + .5) / n), d(j * 137.5 + 20), out, new T.CapsuleGeometry(.0052 * k, .017 * k, 3, 7), list[j % list.length], { rot: j * 1.9, mat: "shiny" }); };
const onSkull = (M, x, y, out = 0) => Math.sqrt(Math.max(1e-6, M.head.a ** 2 - x * x - (y / M.head.sy) ** 2)) + out;

Object.assign(TENUES, {
  // Sorcière des nuages : chapeau mou immense, manches cloches, collants rayés.
  s1_nuagine: { morph: "femme", nails: "#ffd76a", spec: { bust: .025 }, make(A, c, M) {
    const { coat, trim, skin, shoe } = c, pink = "#ff9ccb", hair = M.face.hair, oy = M.head.oy, deep = "#33286f", stripe = Array.from({ length: 12 }, (_, j) => [.42 + j * .078, .005, j % 2 ? pink : "#ffeef7"]).flatMap((k, j, L) => j < L.length - 1 ? [k, [L[j + 1][0], .005]] : [k]);
    legs(A, [[-.1, .003, "#ffeef7"], [.42, .005], ...stripe, [1.42, .005], [1.42, .02, shoe], [1.5, .016], [2.02, .013]], { fold: 0 }); body(A, { pants: "#ffeef7", top: coat, skin, waist: 1.06, neck: 1.44, loose: .01 }); arms(A, [[-.2, .01, coat], [.06, .03], [.3, .03], [.52, .01], [1.0, .012], [1.4, .034], [1.72, .068], [1.75, .07], [1.75, .056, pink], [1.62, .044]], { fold: .005, n: 28, hang: true }); arms(A, [[1.3, 0, skin], [2, 0]]);
    both((s, i) => { A.band(A.arm[s], .53, trim, { w: .016, h: .006, out: .011, mat: "metal" }); A.band(A.arm[s], 1.72, trim, { w: .012, h: .005, out: .07, mat: "metal" }); A.band(A.leg[s], 1.43, pink, { w: .03, h: .01, out: .018, waves: 12 }); A.patch(A.leg[s], 1.62, 0, .03, .036, trim, { out: .015, th: .007, e: .4, mat: "metal", n: 18 }); A.strap(A.leg[s], [[1.62, d(-170)], [1.62, d(-90)], [1.62, 0], [1.62, d(90)], [1.62, d(170)]], .017, deep, { out: .015, th: .004 });
      A.strap(A.torso, [[1.42, d(26 * i)], [1.33, d(15 * i)], [1.22, d(9 * i)], [1.1, d(7 * i)]], .009, trim, { out: .012, mat: "metal" });
      A.lock([[A.at(s + "ToeBase").x + .008 * i, .045, A.at(s + "ToeBase").z + .035], [A.at(s + "ToeBase").x + .012 * i, .058, A.at(s + "ToeBase").z + .1], [A.at(s + "ToeBase").x + .012 * i, .094, A.at(s + "ToeBase").z + .128], [A.at(s + "ToeBase").x + .01 * i, .108, A.at(s + "ToeBase").z + .108]], [.034, .023, .012, .006], shoe, { bone: s + "ToeBase", n: 12, m: 18, k0: 1 }); A.solid(s + "ToeBase", ball(.011, 10), GOLD, .01 * i, .11 - A.at(s + "ToeBase").y, .104, 0, 0, 0, { mat: "metal" }); });
    for (let j = 0; j < 4; j++) A.strap(A.torso, [[1.3 - j * .055, d(-11 + j)], [1.272 - j * .055, d(11 - j)]], .007, "#ffeef7", { out: .012, th: .004 }); A.collar(pink, { y: 1.452, rx: .118, rz: .095, r: .02, tilt: .24, flat: .8 }); A.collar("#ffeef7", { y: 1.47, rx: .1, rz: .083, r: .015, tilt: .24, flat: .8 }); A.place(A.torso, 1.415, 0, .03, starGeo(.032, 5, .5, .4), GOLD, { mat: "shiny" }); A.place(A.torso, 1.415, 0, .042, ball(.011, 10), pink, { mat: "shiny" });
    A.skirt({ top: 1.075, len: .36, flare: .15, pleats: 9, depth: .02, c: "#ffd3e8", edge: "#ffffff", edgeW: .02, out: .01, wave: .012 }); A.skirt({ top: 1.08, len: .3, flare: .16, pleats: 9, depth: .02, c: coat, edge: trim, edgeW: .014, alt: "#5b49bd", out: .017, wave: .012 }); belt(A, 1.08, deep, { w: .046, out: .018, buckle: trim, bw: .056, bh: .056 });
    // chevelure nuage
    A.mane(hair, { r: .16, len: .19, strands: 9, open: 1.22, depth: .018, flare: .04, tip: "#c9b3ff" }); both((s, i) => { for (const [x, y, z, r] of [[.145, .02, .055, .042], [.162, -.045, .03, .05], [.158, -.115, .01, .052], [.15, -.185, -.005, .046], [.125, -.235, -.01, .034]]) H(A, ball(r, 14), y < -.1 ? "#d6c5ff" : hair, x * i, oy + y, z); H(A, ball(.0095, 9), GOLD, .149 * i, oy - .035, .083, { mat: "metal" }); }); for (const [x, y, z, r] of [[-.075, .083, .112, .04], [-.02, .1, .126, .042], [.04, .095, .12, .04], [.092, .074, .1, .036]]) H(A, ball(r, 14), hair, x, oy + y, z, { scale: [1, .8, .7] });
    // chapeau
    H(A, sheet((u, v) => { const t = u * TAU, r = mix(.12, .315, v), w = v * v; return [sin(t) * r, -.012 * v + w * (.03 * sin(t * 2 + .6) + .02 * sin(t * 3)), cos(t) * r]; }, 72, 10, { th: .012, tint: (u, v) => v > .93 ? GOLD : coat }), "#ffffff", 0, oy + .098, -.012, { rx: -.13 });
    hl(A, [[0, oy + .07, -.012], [0, oy + .16, -.02], [.004, oy + .26, -.045], [.05, oy + .35, -.09], [.13, oy + .37, -.125], [.19, oy + .325, -.135]], [.155, .13, .092, .058, .032, .008], coat, { n: 30, m: 40, k0: 1, tip: "#6a56cf" }); H(A, lat([[.143, 0], [.151, .008], [.147, .034], [.138, .04]], 44), pink, 0, oy + .104, -.016, { rx: -.1 }); H(A, starGeo(.046, 5, .5, .35), GOLD, .03, oy + .13, .136, { rx: -.24, rz: .15, mat: "shiny" }); H(A, starGeo(.036, 5, .5, .4), GOLD, .195, oy + .292, -.135, { rz: .3, mat: "shiny" }); for (const [x, y, z, r] of [[-.105, .135, .075, .03], [-.13, .13, .04, .036], [-.08, .145, .1, .024]]) H(A, ball(r, 12), "#ffffff", x, oy + y, z);
    A.shoes({ c: shoe, sole: "#1f1747", trim: GOLD, size: .92, high: .034 });
  } },

  // Patineuse d'arcade : crête turquoise, veste trop grande, patins à roulettes.
  s1_fizz: { morph: "ado", nails: "#c8f135", make(A, c, M) {
    const { coat, pants, trim, skin, shoe } = c, oy = M.head.oy, teal = "#18c4bd", violet = "#5a3fc0", SP = ["#ff4f8b", "#c8f135", "#18c4bd", "#ffffff"];
    legs(A, [[-.1, .01, pants], [.3, .018], [.42, .02], [.42, .004, "#2c2360"], [1.14, .004], [1.14, .009, "#ffffff"], [1.2, .008], [1.2, .008, trim], [1.25, .007], [1.25, .007, "#ffffff"], [1.3, .007], [1.3, .007, "#ff4f8b"], [1.35, .007], [1.35, .007, "#ffffff"], [1.5, .008], [1.5, .018, shoe], [2.02, .015]], { fold: .002 });
    A.wrap(A.torso, [[.868, .008, pants], [1.05, .012], [1.05, .008, "#ffffff"], [1.13, .008], [1.13, .034, coat], [1.17, .04], [1.3, .036], [1.42, .022], [1.47, .013], [1.47, 0, skin], [1.62, 0]], { cap0: true, fold: .004 }); arms(A, [[-.2, .018, coat], [.1, .034], [.55, .034], [.55, .034, violet], [.72, .034], [.72, .034, coat], [1.4, .032], [1.68, .03], [1.72, .014, violet], [1.86, .014], [1.86, 0, skin], [2, 0]], { fold: .005 });
    A.band(A.torso, 1.143, violet, { w: .042, h: .01, out: .034 }); pt(A, 1.32, 0, .085, .26, "#ffffff", { out: .024, th: .012, e: .3, n: 32 }); A.place(A.torso, 1.34, 0, .052, starGeo(.03, 4, .38, .3), "#ff4f8b", { mat: "shiny" });
    both((s, i) => { A.strap(A.torso, [[1.45, d(15 * i)], [1.36, d(17 * i)], [1.25, d(17 * i)], [1.16, d(18 * i)]], .016, trim, { out: .038, th: .006 }); A.band(A.arm[s], .55, "#ffffff", { w: .012, h: .005, out: .034 }); A.band(A.arm[s], .72, "#ffffff", { w: .012, h: .005, out: .034 }); pt(A, 1.21, d(52 * i), .075, .065, violet, { out: .04, th: .009, e: .3 }); A.band(A.leg[s], .43, "#ffffff", { w: .014, h: .005, out: .02 });
      A.patch(A.leg[s], .985, 0, .098, .125, violet, { out: .004, th: .022, e: .55, n: 32, rim: trim }); A.patch(A.leg[s], .985, 0, .06, .074, trim, { out: .026, th: .01, e: .55, n: 26 }); for (const u of [.91, 1.06]) A.band(A.leg[s], u, INK, { w: .013, h: .004, out: .002 }); A.band(A.arm[s], 1.8, SP[i > 0 ? 0 : 1], { w: .012, h: .006, out: .015 });
      // patins : quatre roues sous une platine
      const F = A.at(s + "Foot"), B = A.at(s + "ToeBase"), f = new T.Vector3(B.x - F.x, 0, B.z - F.z).normalize(), yaw = Math.atan2(f.x, f.z), zt = Math.hypot(B.x - F.x, B.z - F.z); for (const z of [-.042, .138]) for (const x of [-.043, .043]) { const b = z > zt ? "ToeBase" : "Foot", o = A.at(s + b), px = F.x + f.x * z + f.z * x, pz = F.z + f.z * z - f.x * x; A.solid(s + b, new T.CylinderGeometry(.03, .03, .032, 22).rotateZ(PI / 2), trim, px - o.x, .037 - o.y, pz - o.z, 0, yaw, 0); A.solid(s + b, new T.CylinderGeometry(.013, .013, .036, 14).rotateZ(PI / 2), "#ff4f8b", px - o.x, .037 - o.y, pz - o.z, 0, yaw, 0, { mat: "shiny" }); }
      const o = A.at(s + "ToeBase"), z = .208; A.solid(s + "ToeBase", ball(.021, 12), "#ff4f8b", F.x + f.x * z - o.x, .037 - o.y, F.z + f.z * z - o.z); });
    belt(A, 1.045, trim, { w: .026, out: .013, buckle: "#dfe6f2", bw: .04, bh: .034 }); A.place(A.torso, 1.32, PI, .042, disc(.066, .008, 32), violet); A.place(A.torso, 1.32, PI, .049, starGeo(.054, 4, .38, .22), trim, { mat: "shiny" });
    A.collar(coat, { y: 1.475, rx: .104, rz: .09, r: .026, tilt: .3, open: .5 });
    // crête, casque audio, anneaux
    for (let j = 0; j < 9; j++) { const t = mix(-.72, 2.05, j / 8), L = .135 + .05 * sin(j / 8 * PI), r = M.head.a * .97; for (const x of [-1, 1]) hl(A, [[x * .016, oy + cos(t) * r, -sin(t) * r], [x * .03, oy + cos(t - .06) * (r + L * .5), -sin(t - .06) * (r + L * .5)], [x * .012, oy + cos(t + .1) * (r + L), -sin(t + .1) * (r + L)]], [.032, .036, .002], x > 0 ? teal : "#13aeb0", { tip: "#c8f135", flat: 1, n: 10, m: 16 }); }
    hl(A, [[-.028, oy + .13, .085], [-.05, oy + .125, .142], [-.085, oy + .08, .142]], [.024, .026, .003], teal, { tip: "#c8f135", flat: .6 });
    H(A, new T.TorusGeometry(.172, .0125, 10, 44, PI), violet, 0, oy, -.008); both((s, i) => { H(A, new T.CylinderGeometry(.052, .058, .036, 28).rotateZ(PI / 2 * i), violet, .163 * i, oy - .004, -.004); H(A, new T.CylinderGeometry(.036, .036, .012, 24).rotateZ(PI / 2), trim, .186 * i, oy - .004, -.004, { mat: "shiny" }); H(A, starGeo(.022, 4, .4, .3).rotateY(PI / 2), "#ff4f8b", .192 * i, oy - .004, -.004, { mat: "shiny" }); H(A, ring(.02, .0035, 20), GOLD, .15 * i, oy - .078, .01, { ry: PI / 2, mat: "metal" }); });
    H(A, ball(.006, 6), "#c9744f", .062, oy - .022, .137); H(A, ball(.006, 6), "#c9744f", .078, oy - .028, .128); H(A, ball(.006, 6), "#c9744f", -.062, oy - .022, .137); H(A, ball(.006, 6), "#c9744f", -.078, oy - .028, .128); H(A, new T.CapsuleGeometry(.0085, .034, 4, 8), "#ffffff", .012, oy - .003, .158, { rz: PI / 2, mat: "shiny" });
    A.shoes({ c: shoe, sole: INK, trim: "#ff4f8b", toe: violet, laces: trim, size: .95, high: .066, wide: .94 });
  } },

  // Vieux commandant de ligne : moustache de morse, blouson fourré, casquette.
  s1_turbulence: { morph: "rond", spec: { belly: .07 }, glove: true, make(A, c, M) {
    const { coat, pants, trim, shoe } = c, fur = "#fff0d8", wool = "#5a3322", white = "#f7f4ee", oy = M.head.oy;
    legs(A, [[-.1, .012, pants], [.25, .04], [.6, .036], [.95, .012], [1.12, .01], [1.12, .022, shoe], [1.5, .015], [2.02, .014]], { fold: .005 }); body(A, { pants, top: coat, skin: white, waist: 1.045, neck: 1.475, loose: .024 }, { fold: .004 }); arms(A, [[-.2, .014, coat], [.1, .032], [.8, .03], [1.0, .034], [1.2, .026], [1.7, .024], [1.74, .014, wool], [1.88, .015], [1.88, .003], [2, .002]], { fold: .005 });
    A.band(A.torso, 1.048, wool, { w: .062, h: .012, out: .024, waves: 40 }); A.collar(fur, { y: 1.47, rx: .125, rz: .108, r: .037, tilt: .26, bumps: 15, open: .28 });
    pt(A, 1.415, 0, .11, .12, white, { out: .014, th: .012, e: .5, n: 28 }); pt(A, 1.38, 0, .034, .1, "#a5283c", { out: .028, th: .008, e: .4, n: 20 }); A.strap(A.torso, [[1.34, 0], [1.2, 0], [1.07, 0]], .017, trim, { out: .027, th: .006, mat: "metal" });
    both((s, i) => { pt(A, 1.17, d(42 * i), .1, .1, shade(coat, .84), { out: .026, th: .01, e: .28, n: 30 }); pt(A, 1.205, d(42 * i), .106, .036, shade(coat, 1.18), { out: .035, th: .009, e: .3, n: 26 }); A.place(A.torso, 1.2, d(42 * i), .047, disc(.008, .005), trim, { mat: "metal" }); for (let j = 0; j < 3; j++) A.band(A.arm[s], 1.5 + j * .07, trim, { w: .012, h: .005, out: .025, mat: "metal" }); A.patch(A.arm[s], .24, d(86), .062, .1, shade(coat, .8), { out: .033, th: .009, e: .3, n: 26, rim: trim }); A.band(A.leg[s], 1.13, wool, { w: .02, h: .007, out: .022 }); A.patch(A.leg[s], 1.17, 0, .03, .03, trim, { out: .023, th: .007, e: .4, mat: "metal", n: 16 });
      pt(A, 1.36, d(33 * i), .04, .013, i > 0 ? trim : "#4fb7e6", { out: .026, th: .007, e: .5, mat: i > 0 ? "metal" : "shiny", n: 18 }); });
    A.lock([0, 1, 2, 3, 4].map(k => { const P = A.pin(A.torso, 1.335 + [.013, 0, -.006, 0, .013][k], d(33 + (k - 2) * 9), .031); return P.p.toArray(); }), [.002, .01, .013, .01, .002], trim, { mat: "metal", bone: "Spine2", n: 8, m: 18, flat: .5, k0: 1 }); A.place(A.torso, 1.297, d(-34), .03, disc(.022, .008, 20), "#ff8fb4", { mat: "shiny" }); A.place(A.torso, 1.297, d(-34), .036, starGeo(.014, 5, .5, .3), "#ffffff");
    A.place(A.torso, 1.27, PI, .027, disc(.082, .009, 36), "#4fb7e6"); A.place(A.torso, 1.27, PI, .034, ring(.079, .006, 36), trim, { mat: "metal" }); for (const [x, y, r] of [[-.032, -.012, .024], [0, .006, .032], [.034, -.01, .025]]) { const P = A.pin(A.torso, 1.27 + y, PI + x * 4.6, .034); A.solid(P.p, ball(r, 14), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: P.w, scale: [1, .8, .35] }); }
    // moustache, sourcils touffus, casquette
    whiskers(A, [[0, oy - .024, .152], [.042, oy - .036, .166], [.092, oy - .05, .146], [.132, oy - .036, .12], [.152, oy - .002, .112]], [.017, .027, .024, .014, .002], white, { n: 14, m: 26, k0: 1 }); whiskers(A, [[.004, oy - .03, .163], [.036, oy - .056, .164], [.074, oy - .078, .14]], [.012, .017, .002], "#e6e0d4", { n: 10 }); H(A, ball(.026, 14), "#e8906c", 0, oy - .008, .16, { scale: [1.05, .92, 1] }); both((s, i) => { H(A, ball(.03, 12), "#f0906f", .088 * i, oy - .02, .113, { scale: [1, .7, .5], ry: .7 * i }); hl(A, [[.022 * i, oy + .062, .147], [.055 * i, oy + .079, .142], [.092 * i, oy + .062, .118]], [.009, .0125, .003], white, { n: 8, m: 14 }); hl(A, [[.143 * i, oy + .07, .02], [.152 * i, oy + .01, .034], [.143 * i, oy - .06, .046]], [.02, .025, .006], white, { flat: .7 }); });
    H(A, lat([[.146, .062], [.157, .066], [.157, .112], [.17, .124], [.212, .156], [.218, .172], [.2, .186], [.12, .196], [0, .194]], 52), pants, 0, oy, -.004, { rx: -.1 }); H(A, lat([[.1575, .07], [.1615, .072], [.1615, .1], [.1575, .102]], 52), trim, 0, oy, -.004, { rx: -.1, mat: "metal" }); visor(A, "#171d2c", oy + .083, .143, .078, .03, 1.2, { mat: "shiny", edge: "#c9a24a" });
    H(A, disc(.026, .01, 24), trim, 0, oy + .125, .182, { rx: -.6, mat: "metal" }); H(A, starGeo(.018, 5, .5, .4), "#ffffff", 0, oy + .129, .189, { rx: -.6, mat: "shiny" }); both((s, i) => hl(A, [[.02 * i, oy + .127, .181], [.052 * i, oy + .137, .177], [.092 * i, oy + .152, .163]], [.0085, .0105, .002], trim, { mat: "metal", n: 8, m: 14, flat: .5 }));
    A.shoes({ c: shoe, sole: "#1e1410", trim: "#8a5a3c", size: 1.04, high: .032 });
  } },

  // Grenouille des flaques : ciré jaune, bottes de pluie, nénuphar sur la tête.
  s1_rainette: { morph: "ado", nails: "#c9f08a", spec: { waist: 1.14, handSize: 1.08 }, make(A, c, M) {
    const { coat, pants, shoe, skin } = c, oy = M.head.oy, navy = "#2f4a86", light = "#c6ec8c", dark = "#5fa53a";
    legs(A, [[-.1, .008, pants], [.5, .012], [1.1, .01], [1.22, .01], [1.22, .026, shoe], [1.3, .024], [1.7, .018], [2.02, .016]], { fold: .003 }); body(A, { pants, top: coat, skin, waist: 1.06, neck: 1.474, loose: .02 }, { fold: .002 }); arms(A, [[-.2, .012, coat], [.1, .024], [1, .026], [1.6, .036], [1.6, .036, "#ffffff"], [1.7, .037], [1.7, .02], [1.6, .012]], { fold: .003, hang: true }); arms(A, [[1.25, .001, skin], [2, 0]]);
    A.skirt({ top: 1.1, len: .3, flare: .1, pleats: 6, depth: .006, c: coat, edge: "#ffffff", edgeW: .026, out: .024 }); A.strap(A.torso, [[1.45, 0], [1.3, 0], [1.1, 0]], .034, "#f5bd1f", { out: .021, th: .005 }); for (let j = 0; j < 4; j++) { A.place(A.torso, 1.41 - j * .085, 0, .03, disc(.014, .008, 20), navy, { mat: "shiny" }); }
    both((s, i) => { A.band(A.leg[s], 1.225, "#ffffff", { w: .024, h: .008, out: .025 }); for (let j = 0; j < 5; j++) A.patch(A.leg[s], 1.4 + (j % 3) * .13, d(j * 80 + 30), .032, .032, "#ffffff", { out: .0245, th: .004, e: 1, n: 16 }); pt(A, 1.32, d(38 * i), .075, .014, "#f5bd1f", { out: .021, th: .006 }); });
    { const w = hang(A); for (const i of [-1, 1]) { const p = A.torso.at(.96, d(38 * i), .074); A.solid(new T.Vector3(p[0], .965, p[2]), new T.SphereGeometry(1, 18, 12), "#f5bd1f", 0, 0, 0, -.3, d(38 * i), 0, { scale: [.052, .046, .016], weight: w }); } }
    A.lock([[-.12, 1.47, -.085], [-.095, 1.42, -.145], [0, 1.385, -.17], [.095, 1.42, -.145], [.12, 1.47, -.085]], [.026, .058, .078, .058, .026], coat, { bone: "Spine2", flat: .42, n: 16, k0: 1 }); A.collar("#ffffff", { y: 1.472, rx: .108, rz: .092, r: .02, tilt: .28 });
    { const P = (k, out) => { const g = new T.Shape(), r = .05 * k; g.moveTo(0, r * 1.75); g.bezierCurveTo(r * .25, r * 1.05, r, r * .55, r, -.02 * k); g.absarc(0, -.02 * k, r, 0, -PI, true); g.bezierCurveTo(-r, r * .55, -r * .25, r * 1.05, 0, r * 1.75); return [new T.ExtrudeGeometry(g, { depth: .004, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 16 }), out]; }; for (const [k, out, col] of [[1.1, .024, "#ffffff"], [.82, .03, "#4a9be0"]]) { const [g, o] = P(k, out); A.place(A.torso, 1.25, PI, o, g, col, { mat: "shiny" }); } A.place(A.torso, 1.232, PI + .13, .039, ball(.012, 10), "#ffffff", { scale: [1, 1.3, .3] }); A.place(A.torso, 1.335, d(36), .026, starGeo(.019, 5, .75, .3), "#ff8fbd", { mat: "shiny" }); }
    // yeux perchés, menton clair, grand sourire, joues
    shell(A, M, light, { lim0: line([[0, .7], [.4, .62], [1, .66]]), lim1: () => PI * .985, lift: .03, taper: .035, nu: 72, nv: 30 }); both((s, i) => { H(A, ball(.068, 24), skin, .085 * i, oy + .094, .07); hl(A, [[.034 * i, oy + .148, .115], [.085 * i, oy + .168, .112], [.136 * i, oy + .143, .098]], [.004, .011, .003], dark, { n: 8, m: 14 }); H(A, ball(.027, 14), "#ff9fb0", .118 * i, oy - .022, onSkull(M, .118, -.022) - .004, { scale: [1, .62, .4], ry: .75 * i }); hl(A, [.028, .06, .095, .126].map((x, k) => { const y = [-.0605, -.054, -.038, -.012][k]; return [x * i, oy + y, onSkull(M, x, y, .0015)]; }), [.0042, .0046, .0044, .002], c.skin === skin ? "#3d5a1e" : dark, { n: 6, m: 16, k0: 1 }); H(A, ball(.0055, 7), "#4c8430", .017 * i, oy + .012, onSkull(M, .017, .012, .001), { scale: [.7, 1, .5] }); H(A, ball(.016, 10), dark, .1 * i, oy + .02, -.128, { scale: [1, 1, .4], ry: PI - .7 * i }); });
    H(A, new T.CylinderGeometry(.105, .1, .012, 40, 1, false, .22, TAU - .44), "#3f9e58", 0, oy + .178, -.018, { rx: -.12 }); H(A, new T.CylinderGeometry(.09, .09, .013, 36, 1, false, .3, TAU - .6), "#57b86a", 0, oy + .1795, -.018, { rx: -.12 }); for (let r = 0; r < 2; r++) for (let j = 0; j < 7 - r * 2; j++) { const n = 7 - r * 2, t = j / n * TAU + r * .4, L = .044 - r * .012; hl(A, [[0, oy + .186, -.026], [sin(t) * L * .7, oy + .194 + r * .012, -.026 + cos(t) * L * .7], [sin(t) * L, oy + .214 + r * .012, -.026 + cos(t) * L]], [.006, .015, .002], r ? "#ffd3e6" : "#ff8fbd", { n: 8, m: 10, flat: .5, face: [0, 1, 0] }); } H(A, ball(.013, 10), GOLD, 0, oy + .208, -.026);
    A.shoes({ c: shoe, sole: "#ffffff", trim: "#ffffff", toe: "#ff93ab", size: 1.02, high: .034, wide: 1.1 });
  } },

  // Arlequin : costume mi-parti, trois cornes à grelots, fraise plissée.
  s1_arlequin: { morph: "fin", glove: true, make(A, c, M) {
    const { coat, trim, skin, shoe } = c, teal = "#2bc4c0", violet = "#6b46c9", oy = M.head.oy, L2 = { Left: [coat, teal], Right: [teal, coat] };
    halve(A, () => A.wrap(A.torso, [[.868, .012, coat], [1.0, .018], [1.075, .012], [1.2, .011], [1.4, .011], [1.485, .008], [1.485, 0], [1.62, 0]], { cap0: true, fold: .001, n: 48 }), coat, teal, x => x < -.0005); A.wrap(A.torso, [[1.483, .009, skin], [1.62, .001]]);
    both((s, i) => { const [p, q] = L2[s]; A.wrap(A.leg[s], [[-.1, .012, p], [.15, .036], [.45, .05], [.66, .04], [.72, .012], [.72, .006, q], [1.4, .006], [2.02, .009]], { fold: .008, n: 30 }); A.wrap(A.arm[s], [[-.2, .012, p], [.06, .04], [.3, .046], [.48, .02], [.48, .007, q], [1.1, .007], [1.5, .01], [1.82, .02], [1.82, .003, "#ffffff"], [2, .002]], { fold: .007, n: 28 });
      A.band(A.leg[s], .72, trim, { w: .022, h: .008, out: .01, mat: "metal" }); A.band(A.arm[s], .49, trim, { w: .016, h: .007, out: .012, mat: "metal" }); A.band(A.arm[s], 1.82, "#ffffff", { w: .03, h: .014, out: .014, waves: 12 });
      for (let j = 0; j < 4; j++) for (const k of [-1, 1]) A.patch(A.leg[s], .92 + j * .24, d(45 + k * 45), .05, .092, j % 2 === (k > 0 ? 1 : 0) ? "#ffffff" : violet, { out: .007, th: .003, e: 2, n: 24 }); for (let j = 0; j < 4; j++) A.patch(A.arm[s], .66 + j * .28, d(78), .036, .064, j % 2 ? "#ffffff" : violet, { out: .009, th: .003, e: 2, n: 24 });
      for (let r = 0; r < 4; r++) for (let j = 0; j < 2; j++) { const u = 1.39 - r * .078, t = d((21 + j * 42) * i); pt(A, u, t, .062, .092, (r + j) % 2 ? "#ffffff" : violet, { out: .012, th: .004, e: 2, n: 24 }); pt(A, u, PI - t, .062, .092, (r + j) % 2 ? violet : "#ffffff", { out: .012, th: .004, e: 2, n: 24 }); }
      const o = A.at(s + "ToeBase"); A.lock([[o.x, .042, o.z + .03], [o.x + .01 * i, .05, o.z + .1], [o.x + .012 * i, .085, o.z + .148], [o.x + .012 * i, .13, o.z + .14], [o.x + .01 * i, .138, o.z + .112]], [.036, .026, .017, .011, .007], q, { bone: s + "ToeBase", n: 12, m: 22, k0: 1 }); A.solid(s + "ToeBase", ball(.017, 12), GOLD, .01 * i, .13 - o.y, .1, 0, 0, 0, { mat: "metal" }); });
    for (const a of [0, PI]) A.strap(A.torso, [[1.47, a], [1.35, a], [1.2, a], [1.08, a]], .011, trim, { out: .0125, th: .004, mat: "metal" }); for (let j = 0; j < 3; j++) A.place(A.torso, 1.39 - j * .09, 0, .026, ball(.016, 14), "#ffffff", { mat: "shiny" });
    // basque en pointes
    A.solid(O, sheet((u, v) => { const a = PI + u * TAU, z = Math.abs(((u * 10) % 1) * 2 - 1), len = .19 * (.45 + .55 * (1 - z)), y = 1.075 - len * v, p = A.torso.at(Math.max(.955, y), a, .034 + .055 * v ** 1.2), P = p; return [P[0], y, P[2]]; }, 120, 12, { th: .006, tint: (u, v) => v > .86 ? GOLD : Math.floor(u * 10) % 2 ? violet : "#ffffff" }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: hang(A) }); A.band(A.torso, 1.078, trim, { w: .034, h: .012, out: .028, mat: "metal" }); A.place(A.torso, 1.078, 0, .044, starGeo(.03, 5, .5, .4), "#ffffff", { mat: "shiny" });
    // fraise : trois volants plissés
    for (let j = 0; j < 3; j++) { const R = .235 - j * .035, y0 = 1.448 + j * .017; A.solid(O, sheet((u, v) => { const a = u * TAU, r = mix(.07, R, v), k = sin(a * 20 + j) * v; return [sin(a) * r * 1.02, y0 + .012 * k - .034 * v * v + .02 * cos(a + PI) * v, cos(a) * r * .9 - .04]; }, 120, 6, { th: .004, tint: (u, v) => v > .9 ? [GOLD, coat, teal][j] : j === 1 ? "#f0e6ff" : "#ffffff" }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: [["Spine2", .78], ["Neck", .22]] }); }
    // loup, bonnet à trois cornes
    shell(A, M, violet, { a0: -PI * .47, a1: PI * .47, lim0: line([[0, .4], [.12, .335], [.3, .32], [.47, .37]]), lim1: line([[0, .485], [.05, .52], [.14, .575], [.28, .56], [.47, .43]]), lift: .035, taper: .12, side: .1, nu: 48, nv: 12 }); both((s, i) => H(A, starGeo(.02, 4, .45, .3), GOLD, .118 * i, oy + .05, .093, { ry: .85 * i, mat: "shiny" })); H(A, starGeo(.013, 4, .5, .3), "#ff5f94", .066, oy - .046, .128, { ry: .4, mat: "shiny" });
    halve(A, () => shell(A, M, coat, { lim1: line([[0, .3], [.2, .32], [.42, .5], [.55, .7], [1, .74]]), lift: .1, taper: .08, nu: 80, nv: 24 }), coat, teal, x => x < -.0005);
    const horn = (pts, w, a, b) => { const C = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, "centripetal"), g = new T.TubeGeometry(C, 42, 1, 14), p = g.attributes.position, q = new T.Vector3(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 15) / 42, c0 = C.getPointAt(k), r = mix(w[0], w[1], k ** .8); q.fromBufferAttribute(p, i).sub(c0).multiplyScalar(r).add(c0); p.setXYZ(i, q.x, q.y, q.z); } const ix = g.index.array, col = new Float32Array(ix.length * 3), G = g.toNonIndexed(), A0 = new T.Color(a), B0 = new T.Color(b); for (let i = 0; i < ix.length; i += 3) { const k = Math.floor(ix[i] / 15) / 42, c0 = Math.floor(k * 7) % 2 ? B0 : A0; for (let j = 0; j < 3; j++) col.set([c0.r, c0.g, c0.b], (i + j) * 3); } G.setAttribute("color", new T.BufferAttribute(col, 3)); H(A, G, "#ffffff", 0, oy, 0); bell3(A, ...pts[pts.length - 1].map((x, j) => j === 1 ? x + oy - .012 : x), .024); };
    horn([[.05, .08, -.01], [.12, .19, -.02], [.21, .235, -.02], [.285, .17, -.01], [.3, .085, 0]], [.088, .017], coat, "#ffffff"); horn([[-.05, .08, -.01], [-.12, .19, -.02], [-.21, .235, -.02], [-.285, .17, -.01], [-.3, .085, 0]], [.088, .017], teal, "#ffffff"); horn([[0, .09, -.03], [0, .22, -.07], [0, .29, -.15], [0, .25, -.235], [0, .165, -.255]], [.088, .017], violet, GOLD);
    H(A, lat([[.139, 0], [.153, .004], [.153, .022], [.139, .026]], 48), GOLD, 0, oy + .066, -.004, { rx: -.32, mat: "metal", scale: [1, 1, 1.02] });
    A.shoes({ c: shoe, sole: GOLD, trim: GOLD, size: .98, high: .024 });
  } },

  // Trois boules et leur cornet : gaufrette sur le torse, nappage, cerise.
  s1_triboule: { morph: "rond", spec: { belly: .01, waist: .98, chest: 1.14, hips: 1 }, glove: true, make(A, c, M) {
    const { coat, pants, shoe, skin } = c, SP = ["#ff4f7f", "#4fc3f7", "#ffd23f", "#7ddc6b", "#b388ff"], mint = "#8fe6cd", van = "#fff0bd", choco = "#5a2f20", oy = M.head.oy, grid = (u, t) => { const k = t / TAU * 22, m = u / .043, f = x => Math.abs(((x % 1) + 1) % 1 - .5) * 2; return Math.max(f(k + m), f(k - m)) > .8 ? .66 : 1.06; };
    legs(A, [[-.1, .01, pants], [.3, .03], [.62, .034], [.62, .003, skin], [1.3, .003], [1.3, .012, "#ffffff"], [1.36, .011], [1.36, .011, mint], [1.44, .01], [1.44, .01, "#ffffff"], [2.02, .009]], { fold: .003 });
    A.wrap(A.torso, [[.868, .006, pants], [1.02, .012], [1.02, .014, coat], [1.2, .018], [1.36, .034], [1.425, .04], [1.425, .014, skin], [1.5, .01], [1.62, .004]], { cap0: true, n: 110, step: .0072, fold: 0, shade: (u, t) => u > 1.021 && u < 1.424 ? grid(u, t) : 1 }); arms(A, [[-.2, .012, "#ffffff"], [.1, .034], [.5, .038], [.62, .03], [.62, .003, skin], [1.76, .003], [1.76, .018, "#ffffff"], [1.95, .02], [1.95, .003], [2, .002]], { fold: .003 });
    both((s, i) => { A.band(A.arm[s], .62, mint, { w: .026, h: .008, out: .03 }); A.band(A.arm[s], 1.76, mint, { w: .016, h: .006, out: .018 }); A.band(A.leg[s], .62, choco, { w: .026, h: .008, out: .032 }); sprinkles(A, A.arm[s], .02, .54, 14, .037, SP); sprinkles(A, A.leg[s], .06, .56, 16, .034, SP); });
    A.band(A.torso, 1.03, choco, { w: .03, h: .01, out: .015 }); A.band(A.torso, 1.425, "#b87436", { w: .03, h: .012, out: .036, n: 56 });
    // nappage qui déborde du cornet
    for (let j = 0; j < 15; j++) { const t = (j + .5) / 15 * TAU, L = [.05, .1, .035, .075, .045][j % 5], P = [1.44, 1.42, 1.42 - L].map((u, k) => A.pin(A.torso, u, t, [.026, .056, .052][k])); A.lock(P.map(p => p.p.toArray()), [.03, .026, .021], "#ff86b0", { n: 12, m: 12, k0: 1, mat: "shiny", weight: () => P[1].w }); }
    pt(A, 1.2, 0, .13, .13, "#ffffff", { out: .024, th: .008, e: 1, n: 34, rim: mint }); A.place(A.torso, 1.2, 0, .034, starGeo(.042, 5, .5, .3), "#ff4f7f", { mat: "shiny" });
    // boules
    const lumps = (y, r, R, n, col, z = 0) => { for (let j = 0; j < n; j++) { const t = (j + .3 * sin(j * 5)) / n * TAU; H(A, ball(R * (.85 + .3 * Math.abs(sin(j * 2.7))), 12), col, sin(t) * r, oy + y + .008 * sin(j * 3.3), cos(t) * r + z, { scale: [1, .82, 1] }); } }, fake = (a, y) => ({ head: { a, oy: oy + y, sy: 1, col: "#ffffff" } });
    lumps(-.118, .122, .036, 13, "#ff8fb4"); both((s, i) => { H(A, ball(.028, 12), "#ff6f97", .115 * i, oy - .035, onSkull(M, .115, -.035) - .003, { scale: [1, .62, .4], ry: .75 * i }); }); for (let j = 0; j < 26; j++) { const y = .75 - j * .05, t = j * 2.4 + 1, r = Math.sqrt(1 - y * y); if (cos(t) > .2 && y < .62) continue; H(A, ball(.0085, 7), j % 3 ? "#e94f7d" : "#ffd6e4", sin(t) * r * .172, oy + y * .162, cos(t) * r * .172, { scale: [1, 1.2, 1] }); }
    H(A, ball(.13, 30), mint, .012, oy + .205, -.012); lumps(.128, .108, .03, 12, mint, -.008); for (let j = 0; j < 30; j++) { const y = .95 - j * .055, t = j * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)); H(A, new T.BoxGeometry(.017, .008, .013), choco, .012 + sin(t) * r * .13, oy + .205 + y * .13, -.012 + cos(t) * r * .13, { rx: j, ry: t, rz: j * 2 }); }
    H(A, ball(.098, 28), van, -.01, oy + .37, -.006); lumps(.312, .08, .024, 11, van, -.006); shell(A, fake(.098, .37), choco, { x: -.01, z: -.006, lim1: a => PI * (.44 + .1 * sin(a * 5) + .05 * sin(a * 3 + 1)), lift: .09, taper: .12, nu: 80, nv: 18, mat: "shiny" }); for (let j = 0; j < 16; j++) { const y = .92 - j * .042, t = j * 2.4, r = Math.sqrt(1 - y * y); H(A, new T.CapsuleGeometry(.0045, .014, 3, 7), SP[j % 5], -.01 + sin(t) * r * .107, oy + .37 + y * .107, -.006 + cos(t) * r * .107, { rx: j, rz: j * 2.1, mat: "shiny" }); }
    H(A, ball(.034, 18), "#e0213f", -.01, oy + .492, -.006, { mat: "shiny" }); hl(A, [[-.01, oy + .515, -.006], [.004, oy + .55, -.012], [.035, oy + .572, -.02]], [.0035, .0032, .005], "#4d7a2c", { n: 7, m: 12, k0: 1 });
    { const g = facets(new T.CylinderGeometry(.021, .021, .24, 20, 14), (x, y, z) => ((y * 26 + Math.atan2(x, z) / TAU) % 1 + 1) % 1 < .45 ? choco : "#e0a45f"); H(A, g, "#ffffff", .115, oy + .315, -.045, { rz: -.42, rx: -.12 }); }
    A.shoes({ c: shoe, sole: choco, trim: "#ff86b0", toe: "#ff86b0", laces: mint, size: 1.04, high: .034, wide: 1.06 });
  } },
});

// Outils partagés avec la collection couture (sugarCouture.js).
export { d, both, legs, arms, body, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O };

// ---------- Fiches du casier ----------
const C = { medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
export const ATELIER_SKINS = [
  ["s1_zephyr", "Baron Zéphyr", "super", true], ["s1_guimaudrak", "Guimaudrak", "super", true], ["s1_umbra", "Umbra", "super", false],
  ["s1_medusine", "Médusine", "epic", true], ["s1_globille", "Globille", "epic", true], ["s1_nougat", "Rônin Nougat", "epic", false],
  ["s1_nuagine", "Nuagine", "hard", true], ["s1_fizz", "Fizz", "hard", true], ["s1_rainette", "Rainette", "hard", false], ["s1_arlequin", "Arlequin Berlingot", "hard", false],
  ["s1_turbulence", "Capitaine Turbulence", "medium", true], ["s1_triboule", "Triple Boule", "medium", true],
].map(([id, name, rar, sold]) => ({ id, name, rar: C[rar], ...(sold ? { shop: true } : { quest: true }), model: id, season: 1, wave: 1, cols: [M12[id].chest.col, M12[id].trim, M12[id].pelvis.col] }));
