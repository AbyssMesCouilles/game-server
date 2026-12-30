// « Maison Nimbus » : la collection haute couture de la Saison 1. Huit silhouettes de défilé cousues avec l'Atelier (body.js).
// Mêmes repères et mêmes outils que sugarAtelierTenues.js : fiche de couleurs, coupe, sculpture de la tête, fiche du casier.
import * as T from "three";
import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "./body.js";
import { shell, line } from "./oldBodies.js";
import { d, both, legs, arms, body, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O } from "./sugarAtelierTenues.js";
import { even, bands, grid } from "./sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, GOLD = "#f5b93f", PEARL = "#fff6ee", BLACK = "#1d1722";
// Étoffes : le satin accroche la lumière, le vinyle la renvoie.
Object.assign(MATS, { satin: { roughness: .36, metalness: .08 }, vinyle: { roughness: .14, metalness: .06 } });

// ---------- Outils de couture ----------
/** Couleur d'un dégradé à plusieurs étapes. */
const fade = (L, t) => { const x = Math.max(0, Math.min(.9999, t)) * (L.length - 1), i = Math.floor(x); return blendColor(L[i], L[i + 1], x - i); };
/** Poids d'une étoffe longue : bassin, cuisses, puis mollets. Elle suit la jambe entière, donc rien ne la traverse en courant. */
const trail = (A, calf = .8) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; return p => {
  if (p[1] > 1.03) return A.torso.weight(p, p[1]);
  const h = ss(-.055, .1, hy - p[1]) * .97, w = .06 + .08 * ss(hy, ky, p[1]), l = ss(-w, w, p[0]), q = ss(ky + .1, ky - .14, p[1]) * calf;
  const L = [["Hips", 1 - h], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]].filter(x => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, x) => a + x[1], 0);
  return L.map(([b, x]) => [b, x / s]); }; };
/** Étoffe coupée autour du buste : jupe, traîne, basque, cape de dos. a0 → a1 : angles (0 devant, 180° derrière).
 *  len(a) longueur, flare(v, a) évasement, tint(v, a) couleur, folds plis ronds de hauteur depth.
 *  hue : bandes [[v, couleur], …] à la place de tint (même v deux fois = bord net), wave(v, a) : bandes ondulées. calf : part des mollets. */
const gown = (A, { top = 1.07, a0 = 0, a1 = TAU, len, flare = v => .1 * v, out = .016, folds = 9, depth = .012, nu = 72, nv = 18, th = .006, tint, hue = null, wave = null, calf, narrow = 0, mat = "satin" }) => {
  const S = A.torso, ang = (u, v) => { const m = (a0 + a1) / 2; return m + (mix(a0, a1, u) - m) * (1 - narrow * (1 - ss(0, .5, v))); };
  const at = (v, a) => { const y = Math.max(.022, top - len(a) * v), p = S.at(Math.max(.955, y), a, out), l = Math.hypot(p[0], p[2]) || 1, r = flare(v, a) + depth * ss(.04, .6, v) * sin(a * folds); return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; }, w = trail(A, calf);
  const plis = (c, a) => depth ? new T.Color(c).multiplyScalar(.9 + .1 * sin(a * folds)) : c;
  A.solid(O, hue ? grid((u, v) => { const a = ang(u, v); return at(wave ? v + wave(v, a) * Math.min(1, v / .2) * Math.min(1, (1 - v) / .06) : v, a); }, even(nu), bands(hue, nv), (i, c, u, v) => plis(c, ang(u, v)), th) : sheet((u, v) => at(v, ang(u, v)), nu, nv, { th, tint: (u, v) => { const a = ang(u, v), c = tint(v, a); return plis(c, a); } }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w, mat });
  // broderies : une pièce posée sur l'étoffe, une tige le long d'un chemin [[v, angle], …]
  return { sew(v, a, geo, c, k = .006, o = {}) { k += th; const p = at(v, a), q = at(v + .03, a), s = sin(a), z = cos(a), e = Math.atan2((q[0] - p[0]) * s + (q[2] - p[2]) * z, p[1] - q[1]); A.solid(O, geo.rotateZ(o.rot || 0).rotateX(-e).rotateY(a), c, p[0] + s * k, p[1], p[2] + z * k, 0, 0, 0, { weight: w, mat: o.mat || mat }); },
    stem(path, r, c, k = .003 + th) { A.lock(path.map(([v, a]) => { const p = at(v, a); return [p[0] + sin(a) * k, p[1], p[2] + cos(a) * k]; }), [r * .6, r, r, r * .3], c, { n: 6, m: path.length * 5, k0: 1, mat, weight: w }); } };
};
/** Grand col plissé en éventail, dressé derrière la tête. */
const fan = (A, { y = 1.43, r0 = .1, r1 = .3, rise = .2, half = 1.9, pleats = 13, depth = .012, tint, lobes = .05, nu = pleats * 6, nv = 9, mat = "satin" }) => A.solid(O, sheet((u, v) => {
  const a = PI + (u * 2 - 1) * half, e = 1 - Math.abs(u * 2 - 1) ** 3, w = v * (.62 + .38 * e), f = cos(u * pleats * TAU), R = mix(r0, r1, w) * (1 + lobes * f * v * v), q = depth * f * v;
  return [sin(a) * (R + q), y + rise * w * (1 + .1 * w) * (.55 + .45 * e) - .03 * cos(a) * (1 - w) + lobes * .4 * f * v * v, -.045 + cos(a) * (R * .72 + q)]; }, nu, nv, { th: .005, tint: (u, v) => new T.Color(tint(v, u)).multiplyScalar(.9 + .1 * cos(u * pleats * TAU)) }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: [["Spine2", 1]], mat });
/** Fleur peinte : pétales ronds, à poser à plat. */
const fleur = (r, n = 5) => { const N = n * 8, P = [], at = i => { const a = i / N * TAU, l = r * (.5 + .5 * Math.abs(cos(a * n / 2)) ** .45); return [sin(a) * l, cos(a) * l, 0]; }; for (let i = 0; i < N; i++) P.push(...at(i), 0, 0, r * .13, ...at(i + 1)); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
/** Rose d'étoffe : un ruban enroulé, axe Z vers l'extérieur. */
const rose = (r, a, b) => sheet((u, v) => { const t = u * TAU * 3, R = r * (.015 + .7 * u) * (1 + .5 * v * (.3 + u)) * (1 + .07 * sin(t * 2.5) * v); return [sin(t) * R, cos(t) * R, r * (.12 + .62 * v * (1.15 - .75 * u) - .1 * u)]; }, 42, 3, { th: .0022, tint: (u, v) => blendColor(b, a, Math.min(1, .15 + .6 * u + .4 * v)) });
const leaf = r => sheet((u, v) => { const w = sin(v * PI) ** .8 * r * .36, x = (u * 2 - 1); return [x * w, v * r, r * .16 * sin(v * PI) - Math.abs(x) * r * .07]; }, 6, 8, { th: .002 });
/** Fine chaîne posée en arc devant le buste, de l'épaule à l'épaule. */
const chain = (A, y, low, c, w = .006, out = .016, a = 26) => A.strap(A.torso, [[y, d(-a)], [mix(y, low, .62), d(-a * .62)], [low, 0], [mix(y, low, .62), d(a * .62)], [y, d(a)]], w, c, { th: .005, out, mat: "metal" });
/** Revers de veste, large en haut et fin en bas. */
const lapels = (A, c, { y0 = 1.45, y1 = 1.13, a0 = 25, a1 = 5, w = .058, out = .02, mat = "satin" } = {}) => both((s, i) => A.strap(A.torso, [[y0, d(a0 * i)], [mix(y0, y1, .33), d(mix(a0, a1, .22) * i)], [mix(y0, y1, .7), d(mix(a0, a1, .62) * i)], [y1, d(a1 * i)]], t => w * (.62 + .5 * bell(t - .3, .26) - .36 * ss(.55, 1, t)), c, { th: .008, out, mat }));
/** Boucle d'oreille : attache dorée et perle ou bijou pendant. */
const drop = (A, x, y, z, r, c, long = .03, mat = "satin") => { H(A, ball(.0075, 8), GOLD, x, y, z, { mat: "metal" }); H(A, new T.CylinderGeometry(.0018, .0018, long, 6), GOLD, x, y - long / 2, z, { mat: "metal" }); H(A, ball(r, 12), c, x, y - long - r * .8, z, { mat }); };
/** Coque de cheveux. Les mèches s'effacent près du front : la ligne reste nette. */
const skull = (A, M, c, { ripple = 0, waves = 12, twist = 0, lift = .06, ...o }) => shell(A, M, c, { taper: .09, nu: 84, nv: 26, side: .1, lift: (a, t) => (typeof lift === "function" ? lift(a, t) : lift) + ripple * cos(a * waves + t * twist * 2) * (1 - ss(.35, .8, t) * (.4 + .6 * ss(-.2, .5, cos(a)))), ...o });
const freckles = (A, oy, c) => both((s, i) => { for (const [x, y, z] of [[.062, -.02, .137], [.077, -.026, .129], [.07, -.036, .131], [.05, -.03, .141]]) H(A, ball(.0045, 6), c, x * i, oy + y, z, { scale: [1, 1, .5] }); });

// ---------- Fiches : couleurs et tête ----------
const M8 = {
  s1_opaline: fiche({ skin: "#8a5238", coat: "#ff9d86", pants: "#8a5238", shoe: "#f3c069", trim: GOLD, face: { eyes: "#c4761f", brow: "#24141f", hair: "#2a1826", mouth: "#a02a44" } }),
  s1_kaolin: fiche({ skin: "#f3d9c8", coat: "#fbfaf6", pants: "#203f9e", glove: "#ffffff", shoe: "#fbfaf6", trim: GOLD, face: { eyes: "#2450c8", brow: "#1b2350", hair: "#1b2350", mouth: "#8a4350", ears: true, angry: .22 }, rough: .4 }),
  s1_griotte: fiche({ skin: "#f1c4a4", coat: "#e0173f", pants: "#2a1420", glove: "#2a1420", shoe: "#e0173f", trim: "#ffffff", face: { eyes: "#b3203c", brow: "#cdb89a", hair: "#fff1d2", mouth: "#c4163a" } }),
  s1_ambroise: fiche({ skin: "#5c3626", coat: "#0f5a48", pants: "#1b2322", shoe: "#15100f", trim: GOLD, face: { eyes: "#7a4a1c", brow: "#17100f", hair: "#1f1413", mouth: "#5b2626", ears: true, angry: .2 } }),
  s1_rosalie: fiche({ skin: "#dba27c", coat: "#ffbfd0", pants: "#ffbfd0", shoe: BLACK, trim: PEARL, face: { eyes: "#3f8f7a", brow: "#1d1722", hair: "#1d1722", mouth: "#d01a3c", angry: .24 } }),
  s1_bergamote: fiche({ skin: "#ffdcc6", coat: "#ffd935", pants: "#fffaf0", glove: BLACK, shoe: BLACK, trim: "#ffffff", face: { eyes: "#3f9a4f", brow: "#a5481f", hair: "#c9592a", mouth: "#d8263f" } }),
  s1_kumo: fiche({ skin: "#e6b68c", coat: "#24346f", pants: "#1a2449", shoe: "#ffffff", trim: "#ff6b57", face: { eyes: "#3b4f8f", brow: "#151a2c", hair: "#151a2c", mouth: "#84443c", ears: true, angry: .26 } }),
  s1_eglantin: fiche({ skin: "#f8d3b8", coat: "#8fdcc0", pants: "#fff6e6", shoe: "#b0563c", trim: "#ff7f7a", face: { eyes: "#2f8f6a", brow: "#a94a1c", hair: "#d9662a", mouth: "#a8404a", ears: true } }),
};
export const COUTURE_MODELS = Object.fromEntries(Object.entries(M8).map(([id, M]) => [id, { ...M, face: { ...M.face, calotte: false }, sugar: id }]));

// ---------- Coupes ----------
export const COUTURE = {
  // Robe d'aube : corset sculpté, col en éventail, jupe courte devant et longue traîne derrière.
  s1_opaline: { morph: "femme", nails: GOLD, spec: { bust: .028 }, make(A, c, M) {
    const { skin, trim, coat } = c, hair = M.face.hair, oy = M.head.oy, DAWN = ["#ffe9c9", "#ffb58f", "#ff8fa8", "#c884dc", "#7f74dc"];
    legs(A, [[-.1, .008, coat], [.3, .008], [.3, 0, skin], [2.02, 0]], { fold: 0 }); arms(A, [[-.2, 0, skin], [2, 0]], { fold: 0 });
    A.wrap(A.torso, [[.868, .004, coat], [1.06, .008], [1.1, .008], [1.25, .009], [1.4, .011], [1.4, 0, skin], [1.62, 0]], { cap0: true, fold: 0, mat: "satin" });
    // pétales du corset, baleines d'or
    both((s, i) => { A.patch(A.torso, 1.348, d(33 * i), .092, .092, "#ffd9b8", { out: .011, th: .009, e: .9, rot: -.5 * i, mat: "satin", n: 30, rim: "#fff1dc" }); A.patch(A.torso, 1.31, d(62 * i), .08, .1, "#ffc09c", { out: .009, th: .008, e: .85, rot: -.35 * i, mat: "satin", n: 28, rim: "#ffe2c4" });
      A.strap(A.torso, [[1.33, d(13 * i)], [1.22, d(20 * i)], [1.09, d(12 * i)]], .006, trim, { out: .01, mat: "metal" }); A.strap(A.torso, [[1.32, d(52 * i)], [1.2, d(52 * i)], [1.09, d(38 * i)]], .006, trim, { out: .01, mat: "metal" });
      A.band(A.arm[s], .62, trim, { w: .018, h: .006, mat: "metal" }); A.band(A.arm[s], .69, trim, { w: .008, h: .005, mat: "metal" }); A.band(A.arm[s], 1.82, trim, { w: .034, h: .006, mat: "metal" });
      A.band(A.leg[s], 1.84, trim, { w: .01, h: .005, mat: "metal" }); A.band(A.leg[s], 1.72, trim, { w: .008, h: .004, mat: "metal" }); A.strap(A.leg[s], [[1.84, d(0)], [1.93, d(0)], [1.99, d(0)]], .01, trim, { th: .004, mat: "metal" }); });
    // jupes : une longue traîne à l'aube, une courte en corolle
    gown(A, { top: 1.085, len: a => mix(.44, 1.06, ((1 - cos(a)) / 2) ** 1.25), flare: (v, a) => (.1 + .16 * (1 - cos(a)) / 2) * v ** 1.15, folds: 11, depth: .02, calf: .8, nu: 96, nv: 22, tint: (v, a) => v > .975 ? trim : fade(DAWN, v * (.72 + .28 * (1 - cos(a)) / 2)) });
    gown(A, { top: 1.09, len: a => .25 + .05 * sin(a * 5) + .05 * (1 - cos(a)) / 2, flare: v => .15 * v ** .8, out: .022, folds: 5, depth: .018, nu: 80, nv: 8, tint: v => v > .93 ? "#fff6e4" : fade(["#ffb08c", "#ffd9b4"], v) });
    A.band(A.torso, 1.092, trim, { w: .03, h: .007, out: .022, mat: "metal" }); A.place(A.torso, 1.092, 0, .034, ball(.019, 14), PEARL, { mat: "satin", scale: [1, 1.2, .7] });
    fan(A, { y: 1.415, r0: .112, r1: .37, rise: .25, half: 1.95, pleats: 15, tint: v => v > .9 ? "#fff3dd" : fade(["#8b78e0", "#d28ad6", "#ff96a4", "#ffc09a", "#ffe4c0"], v * 1.08) });
    // collier : trois rangs de perles et un soleil
    for (const [y, n, r] of [[1.478, 22, .0068], [1.455, 26, .0068]]) A.pearls(A.torso, y, n, r, PEARL, { out: .001, mat: "satin" }); star(A, A.torso, 1.425, 0, .026, trim, .006, { n: 8, q: .5, mat: "metal" }); A.place(A.torso, 1.425, 0, .013, ball(.0085, 10), PEARL, { mat: "satin" });
    // chignon en spirale, raie de perles, rayons d'or
    skull(A, M, hair, { lim1: line([[0, .27], [.2, .31], [.36, .43], [.45, .58], [.55, .6], [.72, .64], [1, .7]]), lift: a => .06 + .02 * bell(a, .8), ripple: .006, waves: 18, twist: 0 });
    for (let j = 0; j < 4; j++) { const r = .094 - j * .02; H(A, new T.TorusGeometry(r, .034 - j * .003, 9, 30), j % 2 ? "#3d2536" : hair, 0, oy + .165 + j * .032, -.052 - j * .012, { rx: PI / 2 - .42 }); } H(A, ball(.034, 12), hair, 0, oy + .27, -.1);
    for (let j = 0; j < 9; j++) { const t = mix(-1.25, 1.25, j / 8), L = j % 2 ? .12 : .155; H(A, new T.ConeGeometry(.0065, L, 7), trim, sin(t) * (.11 + L / 2), oy + .185 + cos(t) * (.11 + L / 2), -.11, { rz: -t, mat: "metal" }); H(A, ball(j % 2 ? .0085 : .011, 9), PEARL, sin(t) * (.115 + L), oy + .185 + cos(t) * (.115 + L), -.11, { mat: "satin" }); }
    for (let j = 0; j < 11; j++) { const t = mix(-1.02, 1.02, j / 10); H(A, ball(.0068, 8), PEARL, sin(t) * .15, oy + .108 - Math.abs(t) * .045, cos(t) * .112 + .004, { mat: "satin" }); } both((s, i) => drop(A, .147 * i, oy - .045, .012, .013, PEARL, .034));
    hl(A, [[.075, oy + .1, .118], [.128, oy + .055, .09], [.142, oy - .02, .07], [.13, oy - .075, .085]], [.012, .015, .01, .002], hair, { flat: .6 });
    A.shoes({ c: skin, sole: trim, trim, size: .9, high: .03, heel: .012 });
  } },

  // Porcelaine vivante : redingote blanche, bleu de four, fêlures réparées à l'or.
  s1_kaolin: { morph: "fin", spec: { shoulder: 18.8 }, glove: true, make(A, c, M) {
    const { coat, pants, trim, shoe } = c, hair = M.face.hair, oy = M.head.oy, blue = "#2b55c9", soft = "#a9c4f2";
    legs(A, [[-.1, .01, pants], [.6, .009], [1.5, .01], [2.02, .013]], { fold: .003 }); body(A, { pants, top: coat, skin: c.skin, waist: 1.06, neck: 1.5, loose: .014 }); arms(A, [[-.2, .012, coat], [.05, .016], [1.55, .012], [1.55, .02, blue], [1.86, .024], [1.86, .008, coat], [2, .008]]);
    // basques : longues à gauche, courtes à droite, motifs peints
    const Q = gown(A, { top: 1.075, a0: d(18), a1: d(322), len: a => mix(.8, .36, ss(d(120), d(320), a)), flare: (v, a) => .11 * v ** 1.2, folds: 7, depth: .013, nu: 88, nv: 18, hue: [[0, coat], [.84, coat], [.84, soft], [.895, soft], [.895, blue], [.968, blue], [.968, trim], [1, trim]] });
    const petal = fleur, flower = (v, a, r, n) => { Q.sew(v, a, petal(r * 1.2, n), soft, .003); Q.sew(v, a, petal(r, n), blue, .006, { rot: .3 }); Q.sew(v, a, ball(r * .24, 8), trim, .011, { mat: "metal" }); };
    [[62, 1], [100, -1], [146, 1], [190, -1], [232, 1]].forEach(([a, k], j) => { const top = .24 + .06 * (j % 2); Q.stem([[.88, d(a)], [.7, d(a + 9 * k)], [.5, d(a - 5 * k)], [top, d(a + 5 * k)]], .0038, blue); flower(top, d(a + 5 * k), .03, 6); flower(.52, d(a - 8 * k), .044, 5); flower(.74, d(a + 12 * k), .036, 6); for (const [v, q, w] of [[.4, 7, -.9], [.62, -7, .9], [.82, -5, 1.1]]) Q.sew(v, d(a + q * k), leaf(.05), blue, .004, { rot: w * k * 1.6 }); });
    // plastron en biais, boutons d'or
    A.strap(A.torso, [[1.47, d(-30)], [1.36, d(-14)], [1.22, d(8)], [1.08, d(26)]], .034, blue, { out: .015, th: .007, mat: "satin" }); A.strap(A.torso, [[1.47, d(-24)], [1.36, d(-8.5)], [1.22, d(13)], [1.08, d(31)]], .005, trim, { out: .017, th: .006, mat: "metal" });
    for (let j = 0; j < 4; j++) A.place(A.torso, 1.41 - j * .095, d(-20 + j * 13.5), .026, ball(.0105, 10), trim, { mat: "metal", scale: [1, 1, .6] });
    // branches fleuries sur la poitrine et le dos
    const bloom = (u, a, r) => { A.place(A.torso, u, a, .016, fleur(r * 1.05, 6), blue, { mat: "satin" }); A.place(A.torso, u, a, .024, ball(r * .3, 8), trim, { mat: "metal", scale: [1, 1, .6] }); };
    A.strap(A.torso, [[1.17, d(48)], [1.25, d(30)], [1.33, d(36)], [1.42, d(24)]], .005, blue, { out: .015, th: .003 }); bloom(1.4, d(30), .028); bloom(1.31, d(32), .034); bloom(1.21, d(42), .024); A.strap(A.torso, [[1.12, d(150)], [1.22, d(190)], [1.32, d(165)], [1.42, d(195)]], .006, blue, { out: .015, th: .003 }); bloom(1.36, PI, .05); bloom(1.2, d(182), .036);
    // fêlures dorées
    A.strap(A.torso, [[1.44, d(-52)], [1.38, d(-40)], [1.35, d(-50)], [1.28, d(-34)], [1.24, d(-42)], [1.17, d(-28)]], t => .0062 - .003 * t, trim, { out: .015, th: .003, mat: "metal", m: 5 }); A.strap(A.torso, [[1.35, d(-50)], [1.3, d(-62)], [1.26, d(-58)]], .0036, trim, { out: .015, th: .003, mat: "metal", m: 2 });
    A.strap(A.arm.Right, [[.12, d(70)], [.28, d(95)], [.36, d(75)], [.55, d(100)], [.7, d(82)]], .005, trim, { out: .014, th: .003, mat: "metal", m: 4 });
    both((s, i) => { A.band(A.arm[s], 1.56, trim, { w: .009, h: .005, out: .02, mat: "metal" }); A.band(A.leg[s], .03 + 1.9, trim, { w: .008, h: .004, out: .014, mat: "metal" }); });
    // épaulette en éventail de pétales de porcelaine, à gauche seulement
    [[.02, .19, .12, .026], [.15, .17, .12, .02], [.29, .14, .11, .014]].forEach(([u, w, h, o], j) => A.patch(A.arm.Left, u, d(82), w, h, j % 2 ? soft : "#ffffff", { out: o, th: .012, e: .8, n: 34, rim: j % 2 ? "#ffffff" : blue, mat: "satin" })); A.strap(A.torso, [[1.43, d(62)], [1.36, d(30)], [1.4, d(4)], [1.45, d(-18)]], .006, trim, { out: .024, mat: "metal" });
    A.band(A.torso, 1.507, coat, { w: .058, h: .011, out: .006 }); A.band(A.torso, 1.533, trim, { w: .008, h: .005, out: .012, mat: "metal" }); belt(A, 1.072, blue, { w: .03, out: .02, buckle: trim, bw: .044, bh: .044 });
    // cheveux lissés, mèche blanche, longue queue nouée d'or
    skull(A, M, hair, { lim1: line([[0, .24], [.2, .29], [.36, .42], [.45, .56], [.5, .57], [.57, .47], [.72, .63], [1, .72]]), lift: (a, t) => .065 + .05 * bell(a + .5, .7) * bell(t - .7, .35), ripple: .007, waves: 21, twist: 1.2 });
    hl(A, [[-.045, .15, .03], [-.03, .14, .075], [.03, .118, .11], [.095, .07, .105], [.142, .0, .062]].map(([x, y, z]) => { const k = .169 / Math.hypot(x, y, z); return [x * k, oy + y * k, z * k]; }), [.003, .010, .011, .007, .001], "#f7f3ee", { flat: .35, n: 10, m: 24 }); hl(A, [[-.05, oy + .13, .085], [-.09, oy + .12, .118], [-.13, oy + .06, .095], [-.148, oy - .0, .05]], [.02, .03, .018, .003], hair, { flat: .5 });
    hl(A, [[0, oy + .02, -.15], [0, oy + .0, -.2], [.008, oy - .12, -.21], [-.008, oy - .27, -.185], [.004, oy - .4, -.19]], [.03, .036, .042, .034, .003], hair, { n: 14, m: 34, tip: blue }); H(A, ring(.034, .011, 24), trim, 0, oy + .012, -.176, { mat: "metal", rx: .3 }); drop(A, .156, oy - .034, .01, .009, blue, .03);
    // fêlure d'or sur la joue
    hl(A, [[.092, oy + .072, .102], [.1, oy + .035, .11], [.088, oy + .008, .121], [.099, oy - .022, .109], [.088, oy - .052, .112]], [.001, .0028, .0024, .0028, .001], trim, { n: 6, m: 14, mat: "metal", k0: 1 });
    A.shoes({ c: shoe, sole: trim, trim: blue, toe: soft, size: 1, high: .024, top: .13 });
  } },

  // Doudoune en vinyle cerise sur une combinaison noire complète, bottes hautes à plateforme, carré platine.
  s1_griotte: { morph: "femme", nails: "#e0173f", make(A, c, M) {
    const { coat, pants, skin, shoe } = c, hair = M.face.hair, oy = M.head.oy, dark = "#a30f30", V = { mat: "vinyle" };
    legs(A, [[-.1, .005, pants], [.74, .005]], { fold: 0 }); legs(A, [[.7, .012, shoe], [.74, .018], [1, .013], [1.5, .012], [2.02, .016]], { ...V, fold: .003 });
    A.wrap(A.torso, [[.868, .005, pants], [1.56, .006], [1.56, 0, skin], [1.62, 0]], { cap0: true, fold: 0 });
    // boudins gonflés
    const puff = (u0, u1, n, lo, hi) => Array.from({ length: n * 2 + 1 }, (_, j) => [mix(u0, u1, j / (n * 2)), j % 2 ? hi : lo]);
    const P = puff(1.215, 1.465, 3, .03, .066); P[0].push(coat); A.wrap(A.torso, [[1.2, .012, dark], ...P, [1.485, .012]], { ...V, fold: 0, step: .012 });
    both((s, i) => { const Q = puff(-.02, 1.72, 6, .022, .05); Q[0].push(coat); A.wrap(A.arm[s], [[-.2, .022, coat], ...Q, [1.72, .014, dark], [1.86, .014]], { ...V, fold: 0, step: .014 }); A.wrap(A.arm[s], [[1.7, 0, skin], [2, 0]], { fold: 0 });
      A.band(A.leg[s], .72, "#ffffff", { w: .012, h: .005, out: .016 }); A.strap(A.leg[s], [[.78, d(82)], [1.2, d(82)], [1.6, d(82)], [1.94, d(82)]], .01, "#ffffff", { out: .015, th: .003 }); });
    const zf = y => A.torso.at(y, 0, .092)[2], z0 = zf(1.47), z1 = Math.max(zf(1.36), zf(1.3)), z2 = mix(zf(1.215), z1, .55), glisse = (dz, l, e, c, mat) => A.lock([[0, 1.47, z0 + dz], [0, 1.4, mix(z0, z1, .62) + dz], [0, 1.33, z1 + dz], [0, 1.27, mix(z1, z2, .45) + dz], [0, 1.205, z2 + dz]], [l, l, l, l, l], c, { n: 8, m: 16, flat: e, k0: 1, mat, weight: p => A.torso.weight(p, p[1]) }); glisse(0, .0115, .6, "#ffffff", "satin"); glisse(.006, .0035, .8, "#8f98ad", "metal"); A.place(A.torso, 1.428, 0, .109, new T.BoxGeometry(.011, .034, .005), "#d6dbe6", { mat: "metal" });
    A.band(A.torso, 1.21, dark, { w: .034, h: .012, out: .026, ...V }); belt(A, 1.075, "#ffffff", { w: .024, out: .006, buckle: "#dfe5f0", bw: .044, bh: .032 });
    // col cheminée gonflé
    A.collar(coat, { y: 1.498, rx: .118, rz: .108, r: .042, tilt: .2, open: .34, ...V }); A.collar(coat, { y: 1.55, rx: .122, rz: .114, r: .036, tilt: .24, open: .42, ...V });
    // cerises brodées dans le dos
    both((s, i) => { A.place(A.torso, 1.3 - .012 * i, PI - d(13 * i), .064, ball(.034, 16), i > 0 ? "#ffffff" : "#ffd7de", { scale: [1, 1, .4] }); A.strap(A.torso, [[1.33 - .012 * i, PI - d(13 * i)], [1.38, PI - d(8 * i)], [1.41, PI + d(4)]], .006, "#ffffff", { out: .064, th: .004 }); });
    // carré net, frange droite, masque relevé
    A.mane(hair, { r: .168, len: .135, strands: 15, open: 1.0, depth: .003, flare: .016, tip: "#ffd9c4", top: .158 }); A.mane(dark, { r: .156, len: .128, strands: 9, open: 1.0, depth: .002, flare: .012, top: .14 });
    skull(A, M, hair, { a0: -1.32, a1: 1.32, lim1: line([[0, .4], [.3, .41], [.42, .47]]), lift: .1, taper: .06, side: .05, ripple: .003, waves: 24, twist: 0, nu: 72 });
    both((s, i) => { hl(A, [[.128 * i, oy + .07, .085], [.147 * i, oy - .01, .078], [.146 * i, oy - .07, .074], [.139 * i, oy - .115, .078]], [.016, .025, .023, .015], hair, { flat: .55, tip: "#ffd9c4" }); H(A, ball(.0145, 12), coat, .158 * i, oy - .15, .06, V); H(A, ball(.0145, 12), coat, .138 * i, oy - .158, .07, V); });
    H(A, sheet((u, v) => { const e = Math.abs(u * 2 - 1), t = (u * 2 - 1) * 1.62, y = .088 + (.5 - v) * .066 * (1 - .4 * e ** 2.4) - .014 * e * e, r = Math.sqrt(.17 ** 2 - y * y) + .014 + .008 * sin(v * PI) * (1 - e); return [sin(t) * r, y, cos(t) * r]; }, 44, 7, { th: .008, tint: (u, v) => v < .16 || v > .86 || u < .04 || u > .96 ? "#ffffff" : (u > .26 && u < .34) || (u > .37 && u < .4) ? "#ffd9e0" : fade(["#ff5a78", "#5a0820"], v) }), "#ffffff", 0, oy, -.008, V);
    A.shoes({ c: shoe, sole: "#ffffff", trim: pants, toe: dark, size: .94, high: .064, ...V });
  } },

  // Grand manteau de velours émeraude, revers de satin, or en cascade.
  s1_ambroise: { morph: "homme", nails: false, spec: { shoulder: 20.4, waist: .94 }, make(A, c, M) {
    const { coat, pants, trim, skin, shoe } = c, hair = M.face.hair, oy = M.head.oy, satin = "#1c8a6c", camel = "#d8a166", LONG = a => .74 + .06 * cos(a);
    legs(A, [[-.1, .012, pants], [.5, .02], [1.2, .022], [1.88, .024], [1.92, .012], [2.02, .012]], { fold: .005 }); arms(A, [[-.2, .02, coat], [.04, .026], [.9, .022], [1.66, .03], [1.66, .036, satin], [1.8, .038], [1.8, .012, camel], [1.88, .01], [1.88, 0, skin], [2, 0]], { fold: .005 });
    body(A, { pants, top: coat, skin: camel, waist: 1.08, neck: 1.44, loose: .024, belly: .018 }); pt(A, 1.27, 0, .17, .41, camel, { out: .02, th: .007, e: .3, n: 40 }); for (const x of [-9, 0, 9]) A.strap(A.torso, [[1.44, d(x)], [1.28, d(x)], [1.09, d(x)]], .003, "#b37e48", { out: .028, th: .002 });
    A.collar(camel, { y: 1.512, rx: .066, rz: .064, r: .022, tilt: .06, flat: 1.4 }); A.collar(camel, { y: 1.538, rx: .066, rz: .064, r: .014, tilt: .06 });
    gown(A, { top: 1.1, a0: d(24), a1: d(336), len: LONG, flare: v => .13 * v ** 1.1, out: .026, folds: 8, depth: .014, nu: 110, nv: 22, th: .01, mat: "main", tint: (v, a) => v > .985 ? trim : v < .02 ? satin : fade([coat, coat, "#0b4639"], v) });
    lapels(A, satin, { y0: 1.462, y1: 1.1, a0: 34, a1: 16, w: .085, out: .032 }); A.collar(satin, { y: 1.468, rx: .124, rz: .1, z: -.052, r: .034, tilt: .3, open: 1.15, flat: .8, mat: "satin" });
    belt(A, 1.075, "#15100f", { w: .034, out: .016, buckle: trim, bw: .05, bh: .044 });
    both((s, i) => { A.band(A.arm[s], 1.655, trim, { w: .008, h: .005, out: .034, mat: "metal" }); pt(A, 1.0, d(66 * i), .1, .024, satin, { out: .034, th: .008, e: .3, mat: "satin", rim: trim }); A.band(A.arm[s], 1.89, trim, { w: .012, h: .006, out: .001, mat: "metal" }); });
    star(A, A.torso, 1.375, d(33), .03, trim, .05, { n: 8, q: .55, mat: "metal" }); A.place(A.torso, 1.375, d(33), .058, ball(.0095, 10), "#49d6a6", { mat: "satin" }); A.strap(A.torso, [[1.375, d(33)], [1.31, d(36)], [1.27, d(44)], [1.29, d(54)]], .005, trim, { out: .044, mat: "metal" });
    chain(A, 1.45, 1.33, trim, .007, .03, 17); chain(A, 1.45, 1.25, trim, .006, .03, 17); A.place(A.torso, 1.245, 0, .038, new T.CylinderGeometry(.021, .021, .006, 22).rotateX(PI / 2), trim, { mat: "metal" }); A.place(A.torso, 1.245, 0, .043, ball(.009, 10), "#49d6a6", { mat: "satin", scale: [1, 1, .6] });
    // dreadlocks tenues en hauteur, bagues d'or, barbe courte
    skull(A, M, hair, { lim1: line([[0, .25], [.2, .29], [.36, .4], [.45, .55], [.5, .56], [.57, .48], [.72, .64], [1, .72]]), lift: .055, ripple: .016, waves: 15, twist: 0 });
    for (let j = 0; j < 17; j++) { const t = mix(1.62, TAU - 1.62, j / 16), L = .2 + .035 * sin(j * 2.3), r = .15; hl(A, [[sin(t) * .12, oy + .085, cos(t) * .12], [sin(t) * (r + .024), oy + .03, cos(t) * (r + .02)], [sin(t) * (r + .03), oy - .08, cos(t) * (r + .02)], [sin(t) * (r + .018), oy + .02 - L, cos(t) * (r + .012)]], [.014, .0165, .0155, .009], j % 3 ? hair : "#3a2420", { n: 7, m: 11 }); if (j % 2 === 0) H(A, new T.CylinderGeometry(.0185, .0185, .016, 12), trim, sin(t) * (r + .029), oy - .095, cos(t) * (r + .019), { mat: "metal" }); }
    for (let j = 0; j < 8; j++) { const t = j / 8 * TAU, r = .034; hl(A, [[sin(t) * r, oy + .14, -.04 + cos(t) * r], [sin(t) * r * 1.2, oy + .19, -.045 + cos(t) * r * 1.2], [sin(t) * .082, oy + .215, -.05 + cos(t) * .078], [sin(t) * .1, oy + .165, -.055 + cos(t) * .1]], [.017, .0175, .016, .008], j % 2 ? hair : "#3a2420", { n: 7, m: 11 }); } H(A, new T.TorusGeometry(.042, .011, 9, 24), trim, 0, oy + .177, -.043, { rx: PI / 2, mat: "metal" });
    shell(A, M, "#2a1a17", { side: .05, a0: -PI * .47, a1: PI * .47, lim0: line([[0, .715], [.1, .7], [.22, .64], [.47, .5]]), lim1: line([[0, .87], [.47, .72]]), lift: .035, taper: .1, nu: 48, nv: 14 }); hl(A, [[-.046, oy - .046, .137], [-.02, oy - .032, .146], [0, oy - .034, .148], [.02, oy - .032, .146], [.046, oy - .046, .137]], [.002, .0062, .005, .0062, .002], "#2a1a17", { n: 8, m: 18, flat: .8, k0: 1 });
    both((s, i) => { H(A, ring(.013, .0032, 18), trim, .157 * i, oy - .04, .012, { ry: PI / 2 - .3, mat: "metal" }); H(A, new T.TorusGeometry(.033, .0032, 7, 26), trim, .046 * i, oy + .016, .16, { ry: .27 * i, mat: "metal" }); hl(A, [[.079 * i, oy + .022, .151], [.12 * i, oy + .024, .112], [.152 * i, oy + .02, .03]], [.0026, .0026, .0026], trim, { n: 6, m: 8, mat: "metal", k0: 1 }); }); hl(A, [[-.014, oy + .024, .168], [0, oy + .03, .17], [.014, oy + .024, .168]], [.0028, .0028, .0028], trim, { n: 6, m: 6, mat: "metal", k0: 1 });
    A.shoes({ c: shoe, sole: "#4a2c1c", trim, size: 1, high: .024, mat: "satin", heel: .006 });
  } },

  // Smoking de satin rose poudré à une seule manche, cape de dos, cheveux crantés.
  s1_rosalie: { morph: "femme", nails: "#d01a3c", spec: { shoulder: 17.6 }, make(A, c, M) {
    const { coat, pants, skin, shoe } = c, hair = M.face.hair, oy = M.head.oy, S = { mat: "satin" }, deep = "#f093ad", R = A.arm.Right, L = A.arm.Left;
    legs(A, [[-.1, .012, pants], [.3, .022], [1, .034], [1.6, .046], [1.93, .058], [1.95, .058], [1.95, .046, deep], [1.75, .036]], { ...S, fold: .006, n: 30, hang: true }); legs(A, [[1.7, .002, BLACK], [2.02, .002]], { fold: 0 });
    A.wrap(A.torso, [[.868, .012, pants], [1.02, .014], [1.02, .02, coat], [1.09, .012], [1.16, .012], [1.3, .017], [1.42, .012], [1.44, .008], [1.44, 0, skin], [1.62, 0]], { ...S, cap0: true });
    A.wrap(L, [[-.2, .018, coat], [.02, .034], [.12, .024], [1, .02], [1.7, .026], [1.7, .03, BLACK], [1.82, .032], [1.82, .008, PEARL], [1.88, .008], [1.88, 0, skin], [2, 0]], { ...S, fold: .005 }); A.wrap(R, [[-.2, .006, coat], [.02, .006], [.02, 0, skin], [.62, 0], [.62, .005, BLACK], [2, .004]], { fold: 0 });
    // épaules nettes, basque longue à gauche
    A.patch(L, .03, d(80), .16, .13, coat, { out: .036, th: .016, e: .5, n: 34, ...S }); gown(A, { top: 1.09, a0: d(14), a1: d(346), len: a => .17 + .3 * bell(((a - d(75) + PI) % TAU) - PI, .75), flare: v => .055 * v, folds: 0, depth: 0, out: .014, nu: 72, nv: 9, th: .008, tint: v => v > .955 ? deep : coat });
    pt(A, 1.36, 0, .09, .2, skin, { out: .012, th: .004, e: .8, n: 34 }); lapels(A, BLACK, { y0: 1.452, y1: 1.14, a0: 30, a1: 2, w: .072, out: .018 });
    both((s, i) => { for (const y of [1.135, 1.07]) A.place(A.torso, y, d(17 * i), .026, ball(.0135, 12), PEARL, { ...S, scale: [1, 1, .55] }); }); A.band(A.torso, 1.105, BLACK, { w: .018, h: .005, out: .018, ...S });
    // cape de dos : du noir au rose, jusqu'aux chevilles
    gown(A, { top: 1.435, a0: d(118), a1: d(226), narrow: .3, len: () => 1.27, flare: (v, a) => .03 + .24 * v ** 1.3, out: .018, folds: 13, depth: .016, nu: 70, nv: 34, tint: v => v > .985 ? BLACK : fade(["#ffe9ee", coat, "#f58aa8", "#d3436f", "#7d1f45"], v) });
    A.lock([[-.12, 1.455, -.06], [-.04, 1.49, -.12], [.05, 1.48, -.115], [.13, 1.445, -.05]], [.02, .03, .03, .02], "#ffffff", { bone: "Spine2", n: 12, m: 20, face: [0, 1, 0], ...S }); A.place(A.torso, 1.425, d(47), .034, rose(.05, "#ffffff", deep), "#ffffff", S);
    // collier ras de cou, bracelet
    for (const y of [1.515, 1.499, 1.483]) A.pearls(A.torso, y, 16, .0068, PEARL, { out: .001, ...S }); A.place(A.torso, 1.499, 0, .012, starGeo(.017, 4, .6, .5), GOLD, { mat: "metal" }); A.pearls(R, 1.8, 13, .0068, PEARL, { out: .005, ...S }); A.band(R, .62, GOLD, { w: .007, h: .004, out: .004, mat: "metal" });
    // cheveux crantés, plaqués, accroche-cœurs
    skull(A, M, hair, { lim1: line([[0, .3], [.2, .33], [.34, .45], [.43, .6], [.52, .63], [.72, .67], [1, .74]]), lift: (a, t) => .06 + .035 * sin(t * 21 + 1.3 * sin(a * 2 + .7)) * ss(.12, .4, t), ripple: 0, nu: 72, nv: 44, taper: .1, mat: "satin" });
    hl(A, [[-.085, oy + .115, .075], [-.02, oy + .128, .112], [.05, oy + .1, .135], [.098, oy + .082, .118], [.126, oy + .035, .095], [.12, oy - .008, .1]], [.024, .036, .032, .026, .018, .003], hair, { flat: .45, n: 12, m: 34, ...S }); both((s, i) => { hl(A, [[.137 * i, oy + .0, .062], [.144 * i, oy - .035, .07], [.127 * i, oy - .062, .092], [.113 * i, oy - .046, .104], [.118 * i, oy - .032, .1]], [.014, .013, .009, .006, .002], hair, { flat: .55, m: 22, ...S }); });
    drop(A, .148, oy - .06, .012, .011, PEARL, .02); drop(A, -.148, oy - .06, .012, .019, PEARL, .075); H(A, ball(.0032, 6), "#4a2418", -.052, oy - .036, .1385);
    A.shoes({ c: shoe, sole: GOLD, trim: GOLD, size: .92, high: .036, ...S });
  } },

  // Robe cocon citron, capeline penchée, grand nœud dans le dos.
  s1_bergamote: { morph: "femme", nails: false, glove: true, spec: { bust: .02 }, make(A, c, M) {
    const { coat, skin, shoe } = c, hair = M.face.hair, oy = M.head.oy, S = { mat: "satin" }, warm = "#ffc53a", ivory = "#fffaf0";
    legs(A, [[-.1, .01, coat], [.26, .01], [.26, .004, ivory], [2.02, .004]], { fold: 0 }); arms(A, [[-.2, 0, skin], [.55, 0], [.55, .007, BLACK], [.62, .005], [2, .005]], { fold: .003 });
    A.wrap(A.torso, [[.868, .004, ivory], [1.02, .01], [1.02, .02, coat], [1.14, .022], [1.3, .016], [1.45, .012], [1.45, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    gown(A, { top: 1.17, len: () => .43, flare: v => .125 * sin(Math.min(1, v * 1.12) * PI * .8) ** .9, out: .02, folds: 8, depth: .012, nu: 112, nv: 18, tint: v => v > .94 ? ivory : fade(["#fff0a0", coat, warm], v * .95) }); A.band(A.torso, 1.165, BLACK, { w: .022, h: .006, out: .02, ...S });
    // manches ballon, gros boutons, écharpe de cou
    both((s, i) => { A.solid(s + "Arm", ball(.1, 24), coat, ...A.arm[s].at(.052, 0, 0).map((x, j) => (j === 2 ? -.046 : x) - A.at(s + "Arm").getComponent(j)), 0, 0, .7 * -i, { ...S, scale: [1.02, .84, .92] }); A.band(A.arm[s], .4, ivory, { w: .02, h: .007, out: .003, ...S }); A.band(A.arm[s], .555, ivory, { w: .008, h: .004, out: .007 }); A.band(A.arm[s], 1.8, GOLD, { w: .014, h: .006, out: .006, mat: "metal" });
      A.bow(A.leg[s], 1.93, 0, .024, BLACK, { out: .008, tails: 0, ...S }); });
    for (let j = 0; j < 4; j++) A.place(A.torso, 1.392 - j * .062, d(-17 + j * 11.5), .02, ball(.0105, 12), GOLD, { mat: "metal", scale: [1, 1, .6] });
    A.collar(ivory, { y: 1.464, rx: .096, rz: .08, r: .02, tilt: .22, flat: .8, ...S });
    // nœud géant du dos, avec sa traîne
    A.bow(A.torso, 1.13, PI, .17, ivory, { out: .06, tails: 2.6, open: .4, knot: BLACK, ...S });
    // chignon bas, bandeaux, capeline
    skull(A, M, hair, { lim1: line([[0, .3], [.2, .36], [.34, .5], [.43, .6], [.55, .62], [1, .72]]), lift: a => .06 + .02 * bell(a, .6), ripple: .009, waves: 16, twist: 1 }); H(A, ball(.075, 18), hair, 0, oy - .072, -.142, { scale: [1.15, .86, .8] }); for (const q of [0, 1]) H(A, ring(.046 - q * .02, .017, 24), q ? "#e07a3e" : "#b04a20", 0, oy - .072, -.186 - q * .006, {});
    both((s, i) => { hl(A, [[.02 * i, oy + .118, .112], [.082 * i, oy + .09, .122], [.13 * i, oy + .03, .09], [.142 * i, oy - .035, .045]], [.022, .031, .026, .006], hair, { flat: .55, m: 22, tip: "#e07a3e" }); drop(A, .146 * i, oy - .055, .02, .014, coat, .018); });
    const hat = { rx: -.27, rz: .27 }; H(A, sheet((u, v) => { const t = u * TAU, r = mix(.13, .345, v); return [sin(t) * r, .012 * sin(t * 2 + .9) * v * v - .05 * v ** 2.2, cos(t) * r]; }, 80, 10, { th: .01, tint: (u, v) => v > .94 ? BLACK : fade([coat, coat, "#fff0a0"], v) }), "#ffffff", -.012, oy + .102, -.014, { ...hat, ...S }); H(A, lat([[.155, 0], [.157, .03], [.15, .072], [.12, .096], [.06, .104], [.0, .105]], 44), coat, -.012, oy + .102, -.014, { ...hat, ...S }); H(A, lat([[.157, .002], [.164, .008], [.162, .04], [.155, .044]], 44), BLACK, -.012, oy + .102, -.014, { ...hat, ...S });
    // citron et feuilles sur le ruban
    H(A, ball(.032, 16), "#ffe24a", .125, oy + .19, .062, { scale: [1, 1.3, 1], rz: -.7, ...S }); for (const [r, x] of [[-.5, 0], [-1.9, .012]]) H(A, leaf(.075), "#4fae4a", .118 + x, oy + .19, .05, { rz: r, rx: .2, ...S }); freckles(A, oy, "#e79a72");
    A.shoes({ c: shoe, sole: BLACK, trim: GOLD, size: .9, high: .034, ...S });
  } },

  // Superpositions de Tokyo : manteau croisé dégradé, hakama immense, écharpe nuage.
  s1_kumo: { morph: "fin", nails: false, spec: { shoulder: 18.8 }, make(A, c, M) {
    const { coat, pants, trim, skin, shoe } = c, hair = M.face.hair, oy = M.head.oy, SKY = ["#24346f", "#3f5fae", "#7fb6ea", "#e6f4ff"], white = "#f7fbff", steel = "#dfe7f2";
    legs(A, [[-.1, .018, pants], [.25, .04], [1, .062], [1.62, .082], [1.66, .082], [1.66, .068, coat], [1.45, .05]], { fold: .01, n: 28, hang: true }); legs(A, [[1.4, .004, white], [1.7, .006], [2.02, .012]], { fold: .003 }); both(s => { A.band(A.leg[s], 1.8, trim, { w: .012, h: .004, out: .008 }); A.strap(A.leg[s], [[.12, d(80)], [.7, d(84)], [1.2, d(84)], [1.62, d(84)]], .014, white, { th: .003 }); });
    A.wrap(A.torso, [[.868, .01, pants], [1.02, .014], [1.02, .02, coat], [1.2, .02], [1.44, .014], [1.485, .01], [1.485, 0, skin], [1.62, 0]], { cap0: true });
    const G = Array.from({ length: 9 }, (_, j) => fade(SKY, j / 8)); arms(A, [[-.2, .018, coat], [.1, .034], ...G.flatMap((g, j) => [[.2 + j * .15, .036 + j * .005, j ? G[j - 1] : coat], [.2 + j * .15, .036 + j * .005, g]]), [1.52, .084], [1.52, .068, trim], [1.38, .054]], { fold: .006, n: 28, hang: true }); arms(A, [[1.2, .004, BLACK], [1.84, .004], [1.84, 0, skin], [2, 0]], { fold: 0 });
    // pans du manteau : nuages qui montent de l'ourlet
    const L = a => mix(.86, .4, ss(d(20), d(330), a)); gown(A, { top: 1.1, a0: d(-14), a1: d(318), len: L, flare: v => .12 * v ** 1.15, out: .024, folds: 6, depth: .015, nu: 96, nv: 30, th: .008, mat: "main", wave: (v, a) => .032 * sin(a * 2.5 + .6) + .012 * sin(a * 6), hue: [[0, coat], [.32, coat], [.45, "#304a94"], [.45, "#4c74bd"], [.58, "#6f9cd8"], [.58, "#93c4ef"], [.7, "#aed5f6"], [.7, "#cfe8fb"], [.81, "#e4f3fe"], [.81, "#ffffff"], [.982, "#ffffff"], [.982, trim], [1, trim]] });
    // croisé, ceinture large et cordon
    A.strap(A.torso, [[1.47, d(30)], [1.38, d(17)], [1.27, d(-4)], [1.17, d(-26)]], .044, white, { out: .02, th: .009, mat: "satin" }); A.strap(A.torso, [[1.47, d(-30)], [1.41, d(-20)], [1.36, d(-6)]], .044, white, { out: .017, th: .007, mat: "satin" }); A.strap(A.torso, [[1.47, d(21)], [1.38, d(8)], [1.27, d(-13)], [1.17, d(-34)]], .008, trim, { out: .022, th: .007 });
    A.band(A.torso, 1.125, white, { w: .096, h: .01, out: .024, mat: "satin" }); for (const y of [1.147, 1.103]) A.band(A.torso, y, trim, { w: .009, h: .006, out: .033 }); A.solid("Hips", ring(.02, .0055, 22), steel, .055, 1.125 - A.at("Hips").y, .158 - A.at("Hips").z, 0, .3, 0, { mat: "metal" }); for (const x of [0, .018]) A.lock([[.055 + x, 1.115, .158], [.062 + x, 1.03, .176], [.06 + x * 1.6, .93 - x * 2, .19]], [.0065, .0065, .009], trim, { bone: "Hips", n: 7, m: 10 });
    A.strap(A.torso, [[1.46, d(-155)], [1.35, d(-170)], [1.22, d(-195)], [1.17, d(-215)]], .03, BLACK, { out: .022, th: .007 }); star(A, A.torso, 1.33, PI, .06, white, .026, { n: 6, q: .7, mat: "satin" }); A.place(A.torso, 1.33, PI, .036, ball(.018, 12), trim, { scale: [1, 1, .4] });
    // écharpe nuage : volumes ronds autour du cou, un pan dans le dos
    A.collar("#ffffff", { y: 1.492, rx: .102, rz: .094, r: .042, tilt: .2, bumps: 9, flat: .95 }); A.collar("#dcefff", { y: 1.45, rx: .132, rz: .112, r: .03, tilt: .28, bumps: 11, flat: .9 });
    // cheveux longs, chignon haut, barbiche, bijoux d'oreille
    skull(A, M, hair, { lim1: line([[0, .24], [.2, .28], [.36, .41], [.45, .55], [.5, .56], [.57, .47], [.72, .63], [1, .72]]), lift: .06, ripple: .008, waves: 24, twist: 0 }); H(A, ball(.056, 16), hair, 0, oy + .205, -.058, { scale: [1, .92, 1] }); H(A, ring(.036, .012, 24), trim, 0, oy + .158, -.046, { rx: PI / 2 - .25 }); hl(A, [[0, oy + .24, -.06], [.012, oy + .268, -.085], [.022, oy + .258, -.122], [.026, oy + .232, -.138]], [.026, .023, .015, .003], hair, { n: 10 });
    A.mane(hair, { r: .15, len: .16, strands: 9, open: 1.95, depth: .008, flare: .01, top: .1, y: .09 }); both((s, i) => hl(A, [[.05 * i, oy + .13, .098], [.098 * i, oy + .1, .122], [.133 * i, oy + .03, .095], [.137 * i, oy - .07, .085], [.128 * i, oy - .13, .09]], [.01, .015, .013, .01, .002], hair, { flat: .55, m: 24 }));
    hl(A, [[0, oy - .098, .106], [0, oy - .12, .114], [0, oy - .14, .115], [0, oy - .15, .113]], [.011, .0135, .0105, .005], hair, { n: 12, flat: .75 }); both((s, i) => { H(A, ring(.012, .0034, 16), steel, .159 * i, oy + .012, .006, { ry: PI / 2, mat: "metal" }); H(A, ring(.01, .003, 16), steel, .16 * i, oy - .012, .008, { ry: PI / 2, mat: "metal" }); }); H(A, new T.BoxGeometry(.007, .062, .003), steel, -.159, oy - .065, .012, { mat: "metal" });
    A.shoes({ c: shoe, sole: "#ffffff", trim, toe: "#cfe6fa", laces: coat, size: 1.02, high: .046, wide: 1.05 });
  } },

  // Jardinier de défilé : costume menthe, cascade de roses, pantalon ivoire taille haute.
  s1_eglantin: { morph: "fin", nails: false, spec: { shoulder: 18.6 }, make(A, c, M) {
    const { coat, pants, trim, skin, shoe } = c, hair = M.face.hair, oy = M.head.oy, S = { mat: "satin" }, deep = "#4fb596", RO = [["#ff8f86", "#d23b57"], ["#ffc2b4", "#f2707c"], ["#fff0dc", "#f7b58a"], ["#ff6f7f", "#a8264a"]];
    legs(A, [[-.1, .014, pants], [.3, .026], [1, .032], [1.6, .044], [1.9, .054], [1.92, .054], [1.92, .042, "#e6d6b8"], [1.75, .032]], { fold: .006, n: 30, hang: true }); legs(A, [[1.7, .004, skin], [2.02, .004]], { fold: 0 });
    A.wrap(A.torso, [[.868, .013, pants], [1.17, .012], [1.17, .008, "#fffdf6"], [1.21, .008], [1.21, .026, coat], [1.25, .022], [1.42, .016], [1.488, .01], [1.488, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: .002 }); arms(A, [[-.2, .014, coat], [.03, .024], [.9, .02], [1.34, .024], [1.34, .03, deep], [1.42, .03], [1.42, .02, "#fffdf6"], [1.66, .044], [1.76, .04], [1.8, .01], [1.8, .012, "#fffdf6"], [1.87, .014], [1.87, 0, skin], [2, 0]], { ...S, fold: .004 });
    pt(A, 1.33, 0, .13, .24, "#fffdf6", { out: .018, th: .007, e: .35, n: 34 }); lapels(A, deep, { y0: 1.462, y1: 1.21, a0: 30, a1: 14, w: .062, out: .024 }); A.collar("#fffdf6", { y: 1.5, rx: .076, rz: .07, r: .018, tilt: .14, flat: 1.2, open: .3 });
    // lavallière, pli du pantalon, ceinture corset
    A.bow(A.torso, 1.452, 0, .046, "#fff0dc", { out: .032, tails: 2.6, open: .3, ...S }); both((s, i) => { A.strap(A.leg[s], [[.1, 0], [.9, 0], [1.5, 0], [1.9, 0]], .0075, "#d3bb8c", { th: .004 }); for (const y of [1.115, 1.065]) A.place(A.torso, y, d(13 * i), .016, ball(.009, 9), GOLD, { mat: "metal", scale: [1, 1, .6] }); A.band(A.arm[s], 1.335, GOLD, { w: .006, h: .004, out: .026, mat: "metal" }); pt(A, 1.02, d(50 * i), .004, .1, "#e2cfa9", { out: .015, th: .003 }); });
    const pose = (Q, u, a, out, r, k, o) => { A.place(Q, u, a, out, rose(r, ...RO[k]), "#ffffff", o); A.place(Q, u, a, out, ball(r * .56, 8), RO[k][1], { ...S, scale: [1, 1, .62] }); };
    // ceinture de cuir, tige brodée au bas des jambes
    belt(A, 1.163, shoe, { w: .034, h: .007, out: .03, buckle: GOLD, bw: .044, bh: .04 });
    both((s, i) => { A.strap(A.leg[s], [[1.86, d(30 * i)], [1.7, d(50 * i)], [1.52, d(36 * i)], [1.34, d(52 * i)]], .0055, "#3f9c5e", { out: .058, th: .003, ...S }); for (const [u, a, r, k] of [[1.34, 52, .032, 1], [1.56, 38, .025, 0], [1.77, 41, .029, 2]]) pose(A.leg[s], u, d(a * i), .062, r, k, S); for (const [u, a, q] of [[1.45, 45, 1.1], [1.64, 46, -1.2], [1.84, 33, 1.2]]) A.place(A.leg[s], u, d(a * i), .062, leaf(.04), "#3f9c5e", { ...S, rot: q * i }); });
    // cascade : de l'épaule droite à la hanche gauche, puis dans le dos
    const F = [[1.475, -52, .046, 0], [1.432, -38, .056, 3], [1.44, -72, .044, 1], [1.385, -24, .046, 2], [1.375, -50, .05, 1], [1.33, -12, .05, 0], [1.325, -34, .036, 2], [1.268, 2, .044, 1], [1.215, 16, .05, 3], [1.165, 30, .04, 2], [1.115, 42, .048, 0], [1.06, 58, .04, 1], [1.44, -112, .05, 0], [1.4, -140, .044, 2], [1.36, -118, .036, 3]];
    for (const [u, a, r, k] of F) pose(A.torso, u, d(a), u > 1.2 ? .026 : .014, r, k, { ...S, rot: u * 90 + a, tilt: .1 });
    for (const [u, a, r, q] of [[1.41, -8, .07, -1.2], [1.35, -66, .075, 1.6], [1.285, -22, .06, 1.9], [1.24, 24, .06, -1], [1.13, 14, .06, 1.5], [1.085, 68, .065, -1.3], [1.03, 44, .06, 2.7], [1.33, -138, .07, 2.4], [1.46, -92, .07, .3]]) A.place(A.torso, u, d(a), .026, leaf(r), "#3f9c5e", { ...S, rot: q });
    [[.02, 80, .046, 3], [.14, 60, .036, 1], [.16, 105, .042, 0], [.29, 82, .032, 2]].forEach(([u, a, r, k]) => pose(A.arm.Right, u, d(a), .024, r, k, S));
    // boucles rousses, rose à l'oreille, taches de rousseur
    skull(A, M, hair, { lim1: line([[0, .22], [.2, .27], [.36, .4], [.45, .54], [.5, .55], [.57, .47], [.72, .62], [1, .7]]), lift: .07, ripple: .02, waves: 13 });
    const curl = (x, y, z, r, k) => { const l = Math.hypot(x, y, z) || 1, e = 1 + .22 * sin(k * 2.7); H(A, new T.TorusGeometry(r * .55, r * .56, 6, 11).scale(e, 1.9 - e, .85).rotateZ(k * 1.3).rotateX(-Math.asin(y / l)).rotateY(Math.atan2(x, z)), blendColor("#b04a1b", "#f28d48", Math.max(0, Math.min(1, .42 + y * 2.6 + .1 * sin(k * 3.1)))), x, oy + y, z); };
    for (let j = 0; j < 58; j++) { const q = (j + .5) / 58, th = Math.acos(1 - q * 1.06), t = j * 2.39996, f = cos(t) * sin(th); if (f > .7 && cos(th) < .56) continue; curl(sin(t) * sin(th) * .158, cos(th) * .168 + .01, f * .156 - .008, .025 + .008 * sin(j * 1.7), j); } [[-.1, .098, .098, .023], [-.066, .118, .118, .026], [-.03, .112, .134, .022], [.004, .126, .13, .027], [.04, .11, .134, .023], [.074, .114, .115, .025], [.104, .094, .096, .022], [-.012, .158, .1, .028], [.045, .15, .1, .025]].forEach((x, j) => curl(...x, j * 2 + 1));
    H(A, rose(.036, ...RO[0]), "#ffffff", -.146, oy + .055, .066, { ry: -1.0, ...S }); H(A, leaf(.05), "#3f9c5e", -.15, oy + .03, .055, { ry: -1, rz: 2.4, ...S }); H(A, ring(.012, .003, 16), GOLD, .156, oy - .038, .012, { ry: PI / 2, mat: "metal" }); freckles(A, oy, "#dd8a5c");
    A.shoes({ c: shoe, sole: "#6b3022", trim: GOLD, size: .98, high: .026, heel: .006, ...S });
  } },
};

// ---------- Fiches du casier ----------
const C = { medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
export const COUTURE_SKINS = [
  ["s1_opaline", "Opaline", "super", true], ["s1_kaolin", "Lord Kaolin", "super", true],
  ["s1_griotte", "Griotte Vinyle", "epic", true], ["s1_rosalie", "Rosalie Smoking", "epic", true], ["s1_ambroise", "Ambroise Velours", "epic", false],
  ["s1_bergamote", "Miss Bergamote", "hard", true], ["s1_kumo", "Kumo", "hard", false], ["s1_eglantin", "Églantin", "hard", false],
].map(([id, name, rar, sold]) => ({ id, name, rar: C[rar], ...(sold ? { shop: true } : { quest: true }), model: id, season: 1, wave: 1, cols: [M8[id].chest.col, M8[id].trim, M8[id].pelvis.col] }));
