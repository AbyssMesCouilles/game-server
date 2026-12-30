// « Grande parade » : troisième collection de mode de la Saison 1. Créatures élégantes, armure de cérémonie, sport du futur, soirée.
// Mêmes repères et mêmes outils que sugarAtelierTenues.js et sugarDefile.js. Trois appels de dessin par tenue.
import * as T from "three";
import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "./body.js";
import { line } from "./oldBodies.js";
import { d, both, legs, arms, ball, ring, lat, H, hl, star, sheet, pt, fiche, O } from "./sugarAtelierTenues.js";
import { fade, trail, even, cells, bands, cloth, ruffle, cover, skull, cord, drop } from "./sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, GOLD = "#f5b93f", WHITE = "#fffaf4", S = { mat: "satin" }, M = { mat: "metal" }, N = { mat: "neon" };
Object.assign(MATS, { neon: { roughness: .35, metalness: 0, emissive: "#ff2f6d", emissiveIntensity: .55 }, facette: { roughness: .17, metalness: .55 } });

// ---------- Outils ----------
/** Plume ou nageoire : base en bas, pointe vers +Y, bombée vers +Z. q déplace le point le plus large vers la pointe. */
const plume = (L, W, tint, { q = 1.5, curl = .1, cup = .16, nu = 4, nv = 9, th = .004, wave = 0 } = {}) => sheet((u, v) => {
  const x = u * 2 - 1, w = W * (.1 * (1 - v) + sin(PI * Math.min(1, v ** q * .985 + .008)) ** .62);
  return [x * w, v * L - x * x * w * .35, -cup * w * x * x + curl * L * v * v + wave * sin(x * 7) * v]; }, nu, nv, { th, tint: (u, v) => tint(v, u) });
/** Plume placée : p base, dir (rx, ry, rz) puis poids. */
const pose = (A, bone, geo, p, r, o = {}) => A.solid(bone, geo, "#ffffff", ...p, ...r, o);
const hexa = (r, h) => new T.CylinderGeometry(r * .82, r, h, 6).rotateX(PI / 2);
const HAIR = line([[0, .26], [.2, .29], [.36, .43], [.45, .58], [.55, .61], [.72, .65], [1, .72]]), COURT = line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .61], [1, .69]]);
/** Pan du dos accroché aux épaules et au bassin. */
const cape = A => { const w = trail(A); return p => p[1] > 1.3 ? [["Spine2", 1]] : w(p); };

// ---------- Fiches : couleurs et tête ----------
const M8 = {
  s1_alveole: fiche({ skin: "#e3a469", coat: "#221718", pants: "#221718", glove: "#221718", shoe: "#221718", trim: "#ffb21c", face: { eyes: "#e08a00", brow: "#3a1d12", hair: "#3a1d14", mouth: "#a5371f", angry: .22 } }),
  s1_seraphin: fiche({ skin: "#d9a07a", coat: "#faf3e8", pants: "#5b3156", glove: "#faf3e8", shoe: "#faf3e8", trim: "#e9a27f", face: { eyes: "#5d8fe0", brow: "#a8703c", hair: "#faf3e8", mouth: "#8f4b40", ears: false, angry: .26 } }),
  s1_paon: fiche({ skin: "#7d4d35", coat: "#0d5b57", pants: "#121b3a", shoe: "#121b3a", trim: GOLD, face: { eyes: "#19b7a4", brow: "#10142a", hair: "#152052", mouth: "#6e2f33", ears: true, angry: .2 } }),
  s1_facette: fiche({ skin: "#6a3e2c", coat: "#cfd8ee", pants: "#6a3e2c", shoe: "#dfe6f7", trim: "#ff5fa8", face: { eyes: "#b06bff", brow: "#24121c", hair: "#ff6fb5", mouth: "#d92d7c" } }),
  s1_ramure: fiche({ skin: "#b87850", coat: "#7b2438", pants: "#3b2320", shoe: "#2a1917", trim: GOLD, face: { eyes: "#4a2a18", brow: "#4a2a1c", hair: "#8a5030", mouth: "#5b2c25", angry: .1 } }),
  s1_koi: fiche({ skin: "#ffeae0", coat: "#fff7f0", pants: "#fff7f0", shoe: "#ff5b2e", trim: "#ff5b2e", face: { eyes: "#e2571f", brow: "#e9a98a", hair: "#fff5ee", mouth: "#e0452f" } }),
  s1_sprint: fiche({ skin: "#c98a62", coat: "#f6f8ff", pants: "#1c1d33", glove: "#1c1d33", shoe: "#f6f8ff", trim: "#ff3d74", face: { eyes: "#2fb6d6", brow: "#2b1a24", hair: "#231a33", mouth: "#a8383f", angry: .32 } }),
  s1_ozone: fiche({ skin: "#f0bf9e", coat: "#39c6c9", pants: "#22324f", glove: "#22324f", shoe: "#f3f7fb", trim: "#ff7a2e", face: { eyes: "#2a8fd0", brow: "#c9b27a", hair: "#fff0b8", mouth: "#9b5147", ears: true, angry: .2 } }),
};
export const PARADE_MODELS = Object.fromEntries(Object.entries(M8).map(([id, m]) => [id, { ...m, face: { ...m.face, calotte: false }, sugar: id }]));

// ---------- Coupes ----------
export const PARADE = {
  // Reine des abeilles : corset d'alvéoles d'ambre, robe rayée en cloche, ailes nacrées en cape, étole de duvet.
  s1_alveole: { morph: "femme", nails: "#ffb21c", glove: true, spec: { bust: .028 }, make(A, c, m) {
    const { coat, trim, skin } = c, hair = m.face.hair, oy = m.head.oy, AMB = ["#ffd866", "#ffb21c", "#f28a12", "#c95a0c"];
    legs(A, [[-.1, .004, coat], [2.02, .005]], { ...S, fold: 0 }); arms(A, [[-.2, 0, skin], [.5, 0], [.5, .007, coat], [2, .005]], { ...S, fold: .002 });
    A.wrap(A.torso, [[.868, .005, coat], [1.06, .009], [1.3, .01], [1.405, .012], [1.405, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // corset : un vrai pavage d'alvéoles, plus clair vers le cœur
    for (let j = 0; j < 9; j++) { const y = 1.125 + j * .0315, n = 17; for (let k = 0; k < n; k++) { const a = (k + (j % 2) / 2) / n * TAU, w = Math.atan2(sin(a), cos(a)), lim = 1.405 - .035 * (1 - cos(w)); if (y > lim || (j > 6 && abs(w) > 1.9)) continue; const hot = bell(w, .55) * bell(y - 1.31, .1); A.place(A.torso, y, a, .012, hexa(.0175, .013 + .006 * hot), fade(AMB, .85 - .75 * hot - .1 * ((k * 7 + j * 3) % 3 / 2)), M); } }
    // robe : courte devant, longue derrière, rayée comme une abeille
    const R = []; for (let k = 0; k < 7; k++) { const q = k % 2 ? fade(["#ffc638", "#f0890f"], k / 6) : coat; R.push([k / 7, q], [(k + 1) / 7, q]); }
    const Q = cloth(A, { top: 1.125, len: a => .37 + .56 * ss(.9, 2.7, abs(Math.atan2(sin(a), cos(a)))), flare: (v, a) => .13 * ss(0, .5, v) * (1 + .35 * bell(Math.atan2(sin(a - PI), cos(a - PI)), .8)) + .03 * v, out: .014, folds: 14, depth: .012, U: 84, V: 18, hue: R });
    Q.frill(() => .955, .045, .022, 26, .008, [[0, "#ffe9b0"], [1, WHITE]], { nv: 2, nu: 104 });
    A.band(A.torso, 1.108, GOLD, { w: .026, h: .008, out: .016, ...M }); A.place(A.torso, 1.108, 0, .026, hexa(.03, .014), "#c95a0c", M); A.place(A.torso, 1.108, 0, .036, hexa(.02, .012), "#ffd866", S);
    // quatre ailes nacrées, repliées en cape
    both((s, i) => { for (const [L, W, x, y, rz, ry, k] of [[.6, .098, .05, 1.4, 2.35, .42, 0], [.43, .08, .042, 1.35, 2.86, .3, 1]]) {
      const r = [-.16 - .06 * k, -ry * i, -rz * i];
      pose(A, O, plume(L, W, (v, u) => abs(u - .5) > .47 || v > .97 ? GOLD : fade(["#ffcf6b", "#ffeec4", "#fdf7ff", "#d9ecff"], v), { q: 1.7, curl: -.12, nu: 8, nv: 14 }).rotateX(PI).rotateZ(PI), [x * i, y, -.135 - .012 * k], r, { weight: [["Spine2", 1]], ...S });
    } });
    // étole de duvet et broche
    A.collar("#ffe7ad", { y: 1.45, rx: .135, rz: .1, r: .034, tilt: .28, bumps: 13, z: -.03 }); A.collar("#5a3420", { y: 1.486, rx: .1, rz: .08, r: .022, tilt: .2, bumps: 11, z: -.035 });
    both(s => { A.band(A.arm[s], .52, "#ffe7ad", { w: .034, h: .014, out: .004, waves: 9 }); for (const u of [1.45, 1.58, 1.71]) A.band(A.arm[s], u, trim, { w: .014, h: .004, out: .005, ...M }); });
    // cheveux bruns en vagues, couronne d'alvéoles, antennes
    A.mane(hair, { r: .162, len: .17, strands: 11, open: 1.12, tip: "#e08a1c", flare: .03 }); skull(A, m, hair, { lim1: HAIR, lift: .06, ripple: .01, waves: 16, twist: .5, ...S });
    both((s, i) => { hl(A, [[.02 * i, oy + .135, .09], [.09 * i, oy + .1, .118], [.142 * i, oy + .02, .075], [.15 * i, oy - .06, .06], [.138 * i, oy - .13, .07]], [.012, .03, .03, .024, .004], hair, { flat: .6, tip: "#e08a1c", ...S });
      hl(A, [[.035 * i, oy + .15, .05], [.06 * i, oy + .23, .07], [.1 * i, oy + .285, .1], [.135 * i, oy + .275, .135]], [.006, .005, .0045, .004], coat, { n: 7, k0: 1, ...S }); H(A, ball(.017, 12), trim, .139 * i, oy + .272, .139, S); drop(A, .15 * i, oy - .055, .02, .011, "#f28a12", .03); });
    for (let k = -4; k <= 4; k++) { const a = k * .27, h = 1 - abs(k) * .13; H(A, hexa(.021 * (.75 + .25 * h), .012), k % 2 ? "#ffd866" : "#f28a12", sin(a) * .15, oy + .115 + .02 * h - abs(k) * .004, cos(a) * .128 - .002, { ry: a, rx: -.35, ...M }); if (!(k % 2)) H(A, hexa(.015 * h, .01), "#ffe9a0", sin(a) * .148, oy + .115 + .02 * h - abs(k) * .004 + .032 * h, cos(a) * .122 - .008, { ry: a, rx: -.4, ...M }); }
    A.shoes({ c: coat, sole: trim, trim: GOLD, size: .9, high: .04, heel: .008, ...S });
  } },

  // Armure de cérémonie : émail ivoire, or rose, cape de l'aube sur une épaule, casque ailé.
  s1_seraphin: { morph: "homme", glove: true, spec: { shoulder: 20, chest: 1.05 }, make(A, c, m) {
    const { coat, pants, trim } = c, oy = m.head.oy, IV = "#e9dccb", P = pants;
    legs(A, [[-.1, .008, P], [.12, .012], [.12, .018, coat], [.55, .026], [.8, .016], [.8, .008, P], [1.12, .01], [1.12, .018, coat], [1.45, .028], [1.86, .014], [2.02, .016]], { ...S, fold: 0 });
    arms(A, [[-.2, .01, P], [.42, .012], [.42, .017, coat], [.84, .015], [.84, .008, P], [1.16, .008], [1.16, .018, coat], [1.6, .022], [1.86, .014], [2, .012]], { ...S, fold: 0 });
    A.wrap(A.torso, [[.868, .008, P], [1.05, .012], [1.05, .017, IV], [1.15, .013], [1.15, .024, coat], [1.25, .022], [1.36, .034], [1.45, .02], [1.49, .016], [1.49, .01, P], [1.62, .004]], { ...S, cap0: true, fold: 0 });
    for (const y of [1.066, 1.095, 1.124]) A.band(A.torso, y, y === 1.095 ? IV : coat, { w: .034, h: .006, out: .016, ...S }); A.band(A.torso, 1.153, trim, { w: .014, h: .006, out: .024, ...M });
    // plastron : arêtes d'or rose et soleil levant
    both((s, i) => { A.strap(A.torso, [[1.47, d(52 * i)], [1.4, d(40 * i)], [1.32, d(27 * i)], [1.24, d(12 * i)], [1.17, d(1 * i)]], .012, trim, { th: .006, ...M }); A.strap(A.torso, [[1.36, d(74 * i)], [1.28, d(56 * i)], [1.21, d(36 * i)], [1.165, d(22 * i)]], .007, trim, { th: .005, ...M });
      // spalières en quatre lames, bord doré
      [[.02, .175, .1, .04], [.17, .165, .085, .032], [.29, .15, .075, .026], [.4, .135, .065, .021]].reverse().forEach(([u, w, h, o]) => A.patch(A.arm[s], u, d(88), w, h, coat, { out: o, th: .014, e: .7, n: 34, rim: trim, ...S })); star(A, A.arm[s], .03, d(88), .034, trim, .056, { n: 8, q: .45, ...M });
      // coudes, genoux, tassettes, gantelets
      A.patch(A.arm[s], 1.0, d(180), .075, .075, coat, { out: .018, th: .016, e: .9, rim: trim, ...S }); A.patch(A.leg[s], .98, 0, .1, .11, coat, { out: .016, th: .022, e: .85, rim: trim, ...S }); A.place(A.leg[s], .98, 0, .038, ball(.014, 12), "#ff9f9b", S);
      for (const [u, w, h, o] of [[.21, .135, .11, .026], [.1, .15, .12, .036]]) A.patch(A.leg[s], u, d(38 * i), w, h, coat, { out: o, th: .01, e: .5, n: 34, rim: trim, ...S });
      A.band(A.arm[s], 1.2, trim, { w: .013, h: .006, out: .018, ...M }); A.band(A.arm[s], 1.84, trim, { w: .022, h: .008, out: .013, ...M }); A.band(A.leg[s], 1.15, trim, { w: .014, h: .006, out: .02, ...M }); A.strap(A.leg[s], [[1.2, 0], [1.5, 0], [1.84, 0]], .01, trim, { th: .006, ...M }); });
    star(A, A.torso, 1.385, 0, .042, trim, .042, { n: 12, q: .55, ...M }); A.place(A.torso, 1.385, 0, .052, ball(.0165, 14), "#ff9f9b", S); A.collar(coat, { y: 1.505, rx: .088, rz: .078, r: .022, tilt: .1, flat: 1.5, ...S }); A.collar(trim, { y: 1.535, rx: .092, rz: .082, r: .007, tilt: .1, ...M });
    // cape de l'aube, agrafée à gauche
    cloth(A, { top: 1.455, a0: d(52), a1: d(232), len: a => 1.16 - .3 * ss(d(190), d(232), a), flare: v => .03 + .12 * v, out: .05, folds: 11, depth: .024, narrow: .22, U: 60, V: 22, hue: [[0, "#fff0dc"], [.3, "#ffc9a3"], [.6, "#ff8f9f"], [.86, "#b06bc4"], [.86, trim], [.89, trim], [.89, "#7a4aa8"], [1, "#5f3a92"]] });
    cord(A, A.torso, [[1.44, d(58)], [1.4, d(30)], [1.42, d(-8)], [1.45, d(-48)]], .012, trim, .05); A.place(A.torso, 1.45, d(56), .055, ball(.022, 14), trim, { ...M, scale: [1, 1, .55] });
    // casque ouvert : calotte d'émail, nasal, joues, crête de plumes, deux ailes
    skull(A, m, coat, { lim1: line([[0, .29], [.16, .31], [.3, .42], [.38, .66], [.5, .74], [.72, .76], [1, .8]]), lift: .1, ripple: 0, ...S });
    H(A, new T.TorusGeometry(.156, .009, 8, 40, PI), trim, 0, oy + .062, .012, { rx: -PI / 2 + .12, rz: PI, ...M }); hl(A, [[0, oy + .16, .1], [0, oy + .115, .148], [0, oy + .068, .164], [0, oy + .035, .162]], [.008, .013, .01, .003], trim, { flat: .6, m: 16, ...M });
    both((s, i) => { hl(A, [[.148 * i, oy + .04, .07], [.15 * i, oy - .03, .082], [.13 * i, oy - .09, .1], [.1 * i, oy - .118, .118]], [.026, .033, .026, .008], coat, { flat: .3, face: [1, 0, .4], ...S }); H(A, ball(.026, 14), trim, .163 * i, oy + .03, .015, { ...M, scale: [.5, 1, 1] });
      for (let k = 0; k < 5; k++) pose(A, "Head", plume(.235 - k * .032, .028, v => v > .93 ? trim : fade([IV, WHITE, WHITE], v), { q: 1.25, curl: .08, nu: 4, nv: 8 }), [.166 * i, oy + .03, .012 - .008 * k], [-.42 - k * .3, .3 * i, -.36 * i - k * .03 * i], S); });
    for (let k = 0; k < 11; k++) { const t = k / 10, a = mix(.95, -1.2, t), y = oy + .015 + cos(a) * .165, z = sin(a) * .16; H(A, plume(.1 + .06 * sin(t * PI), .026, v => fade(["#6a3aa0", "#e0608f", "#ff9f9f"], v), { q: 1.2, curl: -.3, nu: 4, nv: 7 }), "#ffffff", 0, y, z, { rx: a - .35, ry: 0, ...S }); H(A, plume(.09 + .05 * sin(t * PI), .024, v => fade(["#6a3aa0", "#ff7f9a", "#fff0e6"], v), { q: 1.2, curl: -.3, nu: 4, nv: 6 }), "#ffffff", 0, y, z, { rx: a - .35, ry: PI / 2, ...S }); }
    both((s, i) => hl(A, [[.03 * i, oy + .1, .138], [.07 * i, oy + .085, .142], [.11 * i, oy + .05, .118]], [.006, .014, .004], "#d99a52", { flat: .5, m: 12 }));
    A.shoes({ c: coat, sole: IV, trim, toe: IV, size: 1.02, high: .024, ...S });
  } },

  // Soirée du paon : smoking de velours, revers violets, traîne de plumes ocellées, loup doré.
  s1_paon: { morph: "fin", nails: false, spec: { shoulder: 19.2 }, make(A, c, m) {
    const { coat, pants, trim, skin } = c, hair = m.face.hair, oy = m.head.oy, VIO = "#6a35c9", EM = ["#0b4a4a", "#0f8f7c", "#3fc48c", "#d8d95a"];
    legs(A, [[-.1, .01, pants], [.6, .013], [1.7, .011], [1.93, .012], [1.93, 0, skin], [2.02, 0]], { ...S, fold: .003 }); arms(A, [[-.2, .013, coat], [.02, .022], [.9, .016], [1.72, .017], [1.72, .024, VIO], [1.86, .024], [1.86, 0, skin], [2, 0]], { fold: .004 });
    A.wrap(A.torso, [[.868, .01, pants], [1.06, .012], [1.06, .017, "#19b7a4"], [1.17, .015], [1.17, .009, "#0a2f3f"], [1.38, .008], [1.38, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: .002 }); for (const y of [1.078, 1.112, 1.146]) A.band(A.torso, y, "#1fc9b3", { w: .032, h: .006, out: .014, ...S });
    cover(A, A.torso, 1.475, 1.075, d(24), d(336), v => .018 + .008 * v, even(44), even(12), () => coat, { th: .009, mat: "main" });
    both((s, i) => { A.strap(A.torso, [[1.492, d(62 * i)], [1.45, d(34 * i)], [1.36, d(22 * i)], [1.25, d(17 * i)], [1.14, d(20 * i)], [1.085, d(27 * i)]], t => .02 + .05 * bell(t - .36, .26), VIO, { out: .028, th: .008, ...S }); A.strap(A.torso, [[1.485, d(70 * i)], [1.43, d(46 * i)], [1.34, d(36 * i)], [1.22, d(28 * i)], [1.1, d(28 * i)]], .006, trim, { out: .031, th: .005, ...M });
      A.band(A.arm[s], 1.72, trim, { w: .009, h: .005, out: .023, ...M }); A.strap(A.leg[s], [[.04, d(88)], [1, d(88)], [1.9, d(88)]], .018, "#19b7a4", { th: .003, ...S }); });
    A.place(A.torso, 1.12, 0, .024, ball(.017, 14), trim, { ...M, scale: [1, 1, .5] }); for (const [y, n, r] of [[1.485, 15, .0065], [1.455, 17, .0075]]) A.pearls(A.torso, y, n, r, trim, { out: .001, ...M }); A.place(A.torso, 1.42, 0, .01, ball(.017, 14), "#19b7a4", { ...S, scale: [.8, 1.25, .5] });
    // plume à ocelle : lame verte, œil en trois cercles
    const eye = (bone, L, W, p, r, w, k = 1, o = {}) => { const e = new T.Euler(...r), at = (y, z) => { const q = new T.Vector3(0, y, z).applyEuler(e); return [p[0] + q.x, p[1] + q.y, p[2] + q.z]; }, z = (o.curl ?? .06) * L * .66; pose(A, bone, plume(L, W, v => fade(EM, v), { q: 1.9, cup: .1, nu: 4, nv: 9, ...o }), p, r, { weight: w, ...S });
      [["#f0a63a", 1, 0], ["#22c9c0", .74, .0035], ["#2a2f9e", .46, .007]].forEach(([q, f, h]) => A.solid(bone, new T.SphereGeometry(1, 10, 6), q, ...at(L * .8, z + .004 + h * k), ...r, { scale: [W * .72 * f, W * .86 * f, .005], weight: w, ...S })); };
    // traîne : trois rangs de plumes qui tombent du bas du dos
    const tail = trail(A); [[9, .88, .078, 1.09, .03, 1.45], [8, .66, .07, 1.1, .04, 1.3], [6, .44, .062, 1.11, .05, 1.05]].forEach(([n, L, W, y, o, sp], j) => { for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) * 2 - 1 : 0, a = PI + t * sp, q = A.torso.at(y, a, .02 + j * .012); eye(O, L * (1 - .16 * t * t), W, [q[0], q[1], q[2]], [PI + .17 + .05 * j, 0, t * .3], tail, 1, { curl: -.04 }); } });
    // la fausse face avant de ces plumes regarde l'arrière : collerette de plumes à l'épaule gauche
    for (let k = 0; k < 7; k++) { const t = k / 6 * 2 - 1; eye("Spine2", .25 - .04 * t * t, .034, [.115 + t * .035, .115 - abs(t) * .01, -.07 - t * .02], [-.35, .25, -.62 - t * .52], [["Spine2", .6], ["LeftShoulder", .4]], 1, { curl: .1 }); }
    // cheveux bleu nuit plaqués, aigrette, loup doré
    skull(A, m, hair, { lim1: COURT, lift: .045, ripple: .006, waves: 20, twist: .8, ...S }); hl(A, [[.05, oy + .125, .1], [-.03, oy + .165, .07], [-.1, oy + .125, .03], [-.13, oy + .04, -.03]], [.008, .034, .032, .006], "#22327a", { flat: .5, ...S });
    for (let k = 0; k < 5; k++) { const t = k / 4 * 2 - 1, x = t * .03, X = t * .1, h = .1 - .02 * t * t; hl(A, [[x, oy + .15, -.01], [mix(x, X, .5), oy + .2, -.02], [X, oy + .16 + h, -.045]], [.0035, .0028, .0025], trim, { n: 6, m: 8, k0: 1, ...M }); H(A, ball(.0145, 10), "#22c9c0", X, oy + .166 + h, -.045, { ...S, scale: [1, 1.2, .5] }); H(A, ball(.0085, 8), "#2a2f9e", X, oy + .166 + h, -.039, { ...S, scale: [1, 1.2, .5] }); }
    both((s, i) => { hl(A, [[.008 * i, oy + .058, .153], [.04 * i, oy + .074, .148], [.085 * i, oy + .076, .13], [.128 * i, oy + .09, .098]], [.005, .012, .012, .002], trim, { flat: .45, m: 16, ...M }); for (let k = 0; k < 3; k++) H(A, plume(.075 - k * .012, .015, v => fade(["#0f8f7c", "#3fc48c", GOLD], v), { nu: 2, nv: 5 }), "#ffffff", .118 * i, oy + .082 - k * .012, .102 - k * .004, { rz: (-.95 - k * .32) * i, rx: -.2, ...S }); H(A, ball(.006, 8), trim, .157 * i, oy - .04, .01, M); });
    A.shoes({ c: pants, sole: "#0d5b57", trim, toe: VIO, size: 1.02, high: .024, wide: .94, ...S });
  } },

  // Boule à facettes : robe de miroirs, franges qui dansent, cuissardes d'argent, afro rose.
  s1_facette: { morph: "femme", nails: "#ff5fa8", spec: { bust: .026 }, make(A, c, m) {
    const { skin, trim } = c, hair = m.face.hair, oy = m.head.oy, F = { mat: "facette" }, MI = ["#ffffff", "#e6ecfb", "#cfd8ee", "#b3bfdd", "#ffffff", "#dbe3f6", "#98a5c8", "#eef2ff", "#ffb0d8", "#c4cfe8", "#a4dcf6"], pick = (i, j) => MI[Math.floor(abs(sin(i * 12.99 + j * 78.23) * 437.5) % 1 * 11)];
    legs(A, [[-.1, .005, "#8d98c4"], [.5, .005], [.5, .004, "#cfd8ee"], [2.02, .004]], { fold: 0 }); arms(A, [[-.2, 0, skin], [2, 0]], { fold: 0 });
    A.wrap(A.torso, [[.868, .005, "#38405f"], [1.36, .008], [1.36, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // robe : carreaux de miroir aux bords nets, buste puis jupe
    cover(A, A.torso, 1.405, 1.05, d(-180), d(180), .012, cells(36), cells(15), pick, F);
    const Q = cloth(A, { top: 1.055, len: () => .2, flare: v => .035 * v, out: .013, folds: 0, depth: 0, U: cells(36), V: cells(8), tint: pick, mat: "facette" });
    both((s, i) => { A.strap(A.torso, [[1.4, d(28 * i)], [1.455, d(36 * i)], [1.49, d(70 * i)], [1.48, d(140 * i)]], .024, "#dfe7fa", { th: .007, ...F }); cover(A, A.leg[s], .47, 1.96, d(-180 * i), d(180 * i), v => .008 + .004 * (1 - v), cells(14), cells(29), (a, b) => pick(a + 3, b), F); A.band(A.leg[s], .465, trim, { w: .016, h: .007, out: .01, ...S }); cover(A, A.arm[s], 1.3, 1.84, d(-180 * i), d(180 * i), .007, cells(12), cells(8), (a, b) => pick(a, b + 2), F); A.band(A.arm[s], 1.3, trim, { w: .012, h: .005, out: .008, ...S }); });
    // franges : ourlet et taille
    const w = trail(A); for (const [v, L, n, o] of [[.98, .15, 84, .004], [.04, .1, 66, .012]]) for (let k = 0; k < n; k++) { const a = k / n * TAU, p = Q.at(v, a), sx = sin(a), cz = cos(a), l = L * (.88 + .12 * sin(k * 2.3)); A.lock([[p[0] + sx * o, p[1], p[2] + cz * o], [p[0] + sx * (o + .016), p[1] - l * .5, p[2] + cz * (o + .016)], [p[0] + sx * (o + .022), p[1] - l, p[2] + cz * (o + .022)]], [.0044, .0048, .0052], k % 3 ? "#e9eefb" : "#ff8fc4", { n: 5, m: 4, k0: .85, weight: w, ...S }); }
    A.band(A.torso, 1.058, trim, { w: .02, h: .007, out: .018, ...S }); A.band(A.torso, 1.5, trim, { w: .02, h: .005, out: .002, ...S }); star(A, A.torso, 1.488, 0, .024, "#f4f7ff", .008, F);
    // afro rose sculptée, bandeau de miroirs, étoiles
    skull(A, m, shade(hair, .8), { lim1: HAIR, lift: .06, ripple: 0, nu: 48, nv: 14 });
    for (let k = 0; k < 74; k++) { const y = 1 - (k + .5) / 74 * 1.52, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996, x = sin(a) * r, z = cos(a) * r; if (z > .38 && y < .66 || z > .1 && y < -.05 && abs(x) < .8) continue; const R = .195; H(A, ball(.052 + .008 * sin(k * 1.7), 9), fade(["#c93b8c", hair, "#ff9fd0"], .5 + .5 * y), x * R * 1.06, oy + .045 + y * R * .95, z * R - .035); }
    for (let k = -7; k <= 7; k++) for (let j = 0; j < 2; j++) { const a = k * .185; H(A, new T.BoxGeometry(.025, .017, .008), pick(k + 9, j + 2), sin(a) * .158, oy + .088 + j * .018 - abs(k) * .0012, cos(a) * .142 - j * .006, { ry: a, rx: -.3, ...F }); }
    both((s, i) => { H(A, ball(.024, 12), "#dfe7fa", .165 * i, oy - .09, .03, F); H(A, ring(.024, .003, 18), trim, .165 * i, oy - .09, .03, { rx: PI / 2, ...S }); hl(A, [[.15 * i, oy - .035, .03], [.16 * i, oy - .05, .03], [.165 * i, oy - .068, .03]], [.002, .002, .002], "#dfe7fa", { n: 5, m: 5, k0: 1, ...F }); H(A, starGeo(.013, 5, .45, .3), "#ffe27a", .098 * i, oy - .018, .124, { ry: .7 * i, ...S }); });
    A.shoes({ c: "#dfe6f7", sole: trim, trim: "#ffffff", size: .92, high: .058, heel: .008, mat: "facette" });
  } },

  // Seigneur des bois : bois fleuris, longue redingote bordeaux brodée d'or, fraise de duvet crème.
  s1_ramure: { morph: "homme", nails: "#2a1917", spec: { shoulder: 19.2, waist: .94 }, make(A, c, m) {
    const { coat, pants, trim, skin, shoe } = c, hair = m.face.hair, oy = m.head.oy, CR = "#ffeacb", BOIS = "#6b452c", ROSE = "#ff8fa3";
    legs(A, [[-.1, .01, pants], [.92, .01], [1.02, .013], [1.02, .02, shoe], [1.1, .02], [1.5, .014], [2.02, .014]], { fold: .003 }); arms(A, [[-.2, .014, coat], [.02, .026], [.4, .022], [1.5, .017], [1.5, .034, "#5a1828"], [1.74, .038], [1.74, .02, CR], [1.88, .026], [1.88, 0, skin], [2, 0]], { fold: .004 });
    A.wrap(A.torso, [[.868, .01, pants], [1.02, .012], [1.02, .018, CR], [1.12, .013], [1.3, .013], [1.47, .012], [1.47, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: .001 }); for (let k = 0; k < 6; k++) A.place(A.torso, 1.07 + k * .05, 0, .018, ball(.0085, 9), trim, { ...M, scale: [1, 1, .6] });
    // redingote ajustée puis évasée, ouverte devant
    const Q = cloth(A, { top: 1.475, a0: d(26), a1: d(334), len: a => 1.02 - .22 * ss(d(80), d(20), Math.min(a, TAU - a)), flare: v => .012 * v + .17 * ss(.36, 1, v), out: .026, folds: 8, depth: .02, U: 66, V: 24, hue: [[0, coat], [.7, "#8f2b40"], [.925, "#5a1828"], [.925, trim], [.94, trim], [.94, "#5a1828"], [.985, "#5a1828"], [.985, trim], [1, trim]], th: .009, mat: "main" });
    // broderies : feuilles d'or le long des bords et au dos
    const leaf = (r, l) => new T.SphereGeometry(1, 6, 4).scale(r, l, .0035).translate(0, l * .8, 0);
    both((s, i) => { const e = i > 0 ? d(26) : d(334); const tige = (a, v0, v1) => { const w = trail(A), P = Array.from({ length: 13 }, (_, k) => { const v = mix(v0, v1, k / 12), t = a(v) + .035 * sin(k * 1.55), p = Q.at(v, t), l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + .01 / l), p[1], p[2] * (1 + .01 / l)]; }); A.lock(P, [.0022, .0036, .0036, .0022], trim, { n: 6, m: 48, k0: 1, weight: w, ...M }); for (let k = 0; k < 13; k++) { const v = mix(v0, v1, k / 12), t = a(v) + .035 * sin(k * 1.55); if (k % 4 === 2) { for (let q = 0; q < 5; q++) Q.sew(v, t, new T.SphereGeometry(1, 6, 3).scale(.0075, .0075, .004).translate(cos(q * TAU / 5) * .0095, sin(q * TAU / 5) * .0095, 0), ROSE, .010, S); Q.sew(v, t, ball(.005, 7), trim, .015, M); } else for (const q of [-1, 1]) Q.sew(v, t, leaf(.009, .02), k % 2 ? trim : "#ffd88a", .0095, { rot: q * 1.05, ...M }); } };
      tige(v => e + .17 * i / (1 + v * .3), .3, .88);
      tige(v => PI + (.1 + .5 * ss(.42, .9, v)) * i, .4, .87);
      A.strap(A.torso, [[1.46, e], [1.36, e], [1.26, e]], .012, trim, { out: .034, th: .005, ...M }); A.strap(A.leg[s], [[1.06, d(-90)], [1.06, 0], [1.06, d(90)], [1.06, d(180)], [1.06, d(268)]], .014, trim, { th: .006, ...M }); for (let k = 0; k < 3; k++) A.place(A.arm[s], 1.62, d(60 + 30 * k), .04, ball(.008, 8), trim, { ...M, scale: [1, 1, .6] }); });
    // fraise de duvet et broche-gland
    A.collar(CR, { y: 1.468, rx: .13, rz: .1, r: .04, tilt: .3, bumps: 12, z: -.03 }); A.collar("#d9a878", { y: 1.505, rx: .1, rz: .082, r: .026, tilt: .22, bumps: 10, z: -.035 }); A.place(A.torso, 1.405, 0, .06, ball(.021, 14), ROSE, { ...S, scale: [.9, 1.25, .6] }); A.place(A.torso, 1.428, 0, .06, ball(.02, 12), trim, { ...M, scale: [1.1, .55, .7] });
    // tête : cheveux feuille morte, museau poudré, oreilles de cerf, grands bois
    A.mane(hair, { r: .152, len: .1, strands: 9, open: 1.35, tip: "#c98652" }); skull(A, m, hair, { lim1: COURT, lift: .06, ripple: .01, waves: 14, twist: .5 });
    for (let k = -3; k <= 3; k++) hl(A, [[k * .024, oy + .13, .1], [k * .03 + .008, oy + .122, .14 - k * k * .004], [k * .034 + .012, oy + .076, .146 - k * k * .0045]], [.012, .022, .003], k % 2 ? "#a0653b" : hair, { flat: .6, m: 14 });
    for (const [x, y] of [[.034, .05], [.012, .066], [-.02, .052], [.055, .028], [-.045, .034]]) H(A, ball(.0062, 7), CR, x * 1.2, oy + y - .02, .1485 - abs(x) * .16, { scale: [1, 1, .4] });
    both((s, i) => { for (const [q, f, z] of [[hair, 1, 0], [CR, .62, .011]]) H(A, plume(.115, .036 * f, v => v > .75 ? shade(q, .85) : q, { q: 1.1, cup: .5, curl: .05, th: .008 }), "#ffffff", .135 * i, oy + .055, .0 + z, { rz: -1.45 * i, rx: .1, ry: .1 * i });
      const B = (p, w) => hl(A, p.map(([x, y, z]) => [x * i, oy + y, z]), w, BOIS, { n: 8, m: 16, tip: "#f2d29a", k0: .9 });
      B([[.058, .13, .01], [.09, .21, -.02], [.17, .27, -.05], [.205, .36, -.03], [.18, .45, .01]], [.017, .0165, .0145, .011, .002]); B([[.078, .19, -.01], [.075, .25, .05], [.09, .31, .085]], [.012, .0095, .002]); B([[.15, .255, -.045], [.23, .285, -.055], [.275, .345, -.04]], [.0125, .0095, .002]); B([[.202, .34, -.035], [.255, .39, -.02], [.27, .435, .01]], [.01, .0075, .002]); B([[.135, .245, -.04], [.125, .31, -.03], [.14, .37, 0]], [.0105, .008, .002]);
      for (const [x, y, z, r, q] of [[.105, .225, -.0, .021, ROSE], [.2, .3, -.025, .018, "#ffd1c4"], [.178, .275, -.02, .013, ROSE]]) { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; H(A, ball(r * .55, 8), q, (x + cos(a) * r * .62) * i, oy + y + sin(a) * r * .62, z + .008, { ...S, scale: [1, 1, .5] }); } H(A, ball(r * .36, 7), trim, x * i, oy + y, z + .015, S); }
      for (const [x, y, z, r] of [[.12, .235, .005, .9], [.215, .315, -.02, -.7], [.09, .205, .01, -.5]]) H(A, leaf(.01, .021), "#6fa35c", x * i, oy + y, z, { ...S, rz: r * i }); H(A, new T.CylinderGeometry(.0013, .0013, .09, 5), trim, .2 * i, oy + .225, -.04, M); H(A, ball(.0095, 9), ROSE, .2 * i, oy + .172, -.04, S); });
    A.shoes({ c: shoe, sole: BOIS, trim, size: 1, high: .028, heel: .008, ...S });
  } },

  // Dame carpe : corsage d'écailles, robe de nageoires en trois étages, chevelure en queue de poisson.
  s1_koi: { morph: "femme", nails: "#ff5b2e", spec: { bust: .026 }, make(A, c, m) {
    const { skin, trim } = c, hair = m.face.hair, oy = m.head.oy, INK = "#27213b", FIN = [[0, "#ff4a22"], [.35, "#ff8250"], [.72, "#ffd9c2"], [.95, "#fffaf6"], [.95, GOLD], [1, GOLD]];
    legs(A, [[-.1, .004, "#ff7a48"], [.3, .004], [.3, 0, skin], [2.02, 0]], { fold: 0 }); arms(A, [[-.2, 0, skin], [2, 0]], { fold: 0 });
    A.wrap(A.torso, [[.868, .005, "#ff7a48"], [1.05, .008, WHITE], [1.395, .009], [1.395, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // écailles en tuiles, avec les taches d'une carpe
    const spot = (a, y) => bell(Math.hypot((a - .7) * .13, y - 1.33), .055) + bell(Math.hypot((a + 1) * .13, y - 1.2), .06) + bell(Math.hypot((abs(a) - 2.7) * .13, y - 1.28), .07), ink = (a, y) => bell(Math.hypot((a + .35) * .13, y - 1.35), .022) + bell(Math.hypot((a - 1.35) * .13, y - 1.17), .026);
    for (let j = 0; j < 12; j++) { const y = 1.105 + j * .025, n = 24; for (let k = 0; k < n; k++) { const a = Math.atan2(sin((k + (j % 2) / 2) / n * TAU), cos((k + (j % 2) / 2) / n * TAU)); if (y > 1.385 - .03 * (1 - cos(a)) - .012 * bell(a, .3)) continue; A.place(A.torso, y, a, .012, new T.SphereGeometry(.0205, 6, 3), ink(a, y) > .5 ? INK : spot(a, y) > .45 ? trim : (j + k) % 5 ? WHITE : "#ffe3d2", { ...S, scale: [1, 1.05, .3], tilt: .28 }); } }
    // trois étages de nageoires asymétriques
    const wv = (n, k) => (v, a) => .035 * sin(a * n + k) * v;
    cloth(A, { top: 1.1, len: a => .55 + .38 * ss(.4, 2.8, abs(Math.atan2(sin(a - .5), cos(a - .5)))), flare: v => .03 + .15 * v ** 1.2, out: .012, folds: 15, depth: .02, U: 76, V: 11, hue: FIN, wave: wv(5, 0), a0: d(48), a1: d(408) });
    cloth(A, { top: 1.105, len: a => .36 + .16 * ss(.3, 2.9, abs(Math.atan2(sin(a + .4), cos(a + .4)))), flare: v => .05 * v + .13 * v ** 1.3, out: .02, folds: 13, depth: .018, U: 66, V: 8, hue: [[0, "#fff"], [.5, "#ffe5d6"], [.94, "#ff9d72"], [.94, GOLD], [1, GOLD]], wave: wv(4, 1) });
    cloth(A, { top: 1.11, len: a => .19 + .05 * sin(a * 2 + 1), flare: v => .06 * v + .09 * v ** 1.4, out: .028, folds: 11, depth: .015, U: 66, V: 7, hue: [[0, trim], [.55, "#ff7f4d"], [.92, "#ffe0cf"], [.92, GOLD], [1, GOLD]], wave: wv(4, 2) });
    A.band(A.torso, 1.112, GOLD, { w: .02, h: .008, out: .024, ...M }); A.place(A.torso, 1.112, d(30), .034, ball(.021, 14), "#7fe0e8", { ...S, scale: [1.1, 1, .55] });
    // manches-nageoires, bracelets d'eau
    both((s, i) => { const B = A.arm[s]; ruffle(A, B, [[.16, -PI / 2], [.12, 0], [.1, PI / 2], [.12, PI], [.16, PI * 1.5]], (t, a) => .035 + .06 * ((1 + sin(a)) / 2), -.9, 8, .009, FIN, { nu: 36, nv: 6, out: .004 }); ruffle(A, B, [[1.42, d(-20)], [1.4, d(90)], [1.42, d(200)]], (t, a) => .03 + .1 * sin(PI * t), -.95, 5, .008, FIN, { nu: 28, nv: 6, out: .004 }); A.band(B, 1.42, GOLD, { w: .012, h: .006, ...M }); A.band(B, .1, GOLD, { w: .012, h: .007, ...M });
      for (const u of [1.84, 1.9]) A.band(A.leg[s], u, GOLD, { w: .009, h: .005, ...M }); });
    A.pearls(A.torso, 1.47, 19, .0085, [WHITE, "#7fe0e8", WHITE], { out: .001, ...S }); A.place(A.torso, 1.445, 0, .008, ball(.014, 12), "#7fe0e8", { ...S, scale: [.8, 1.4, .6] });
    // chevelure blanche tachée d'orange, longue queue fendue, nageoires d'oreille
    skull(A, m, hair, { lim1: HAIR, lift: .06, ripple: .009, waves: 18, twist: .8, ...S }); for (const [x, y, z, r, q] of [[.075, .118, .07, .05, trim], [-.08, .13, .0, .055, trim], [.09, .1, -.075, .05, trim]]) { const l = Math.hypot(x, y, z), n = new T.Vector3(x, y, z).multiplyScalar(1 / l); H(A, ball(r, 12), q, n.x * .15, oy + n.y * .145, n.z * .142, { ...S, scale: [.95, .42, .8], rz: -n.x, rx: n.z }); }
    H(A, ball(.056, 14), hair, 0, oy + .115, -.125, S); H(A, ring(.046, .011, 24), GOLD, .0, oy + .11, -.16, { rx: -.35, ...M });
    for (const [x, L, q, z] of [[0, .56, trim, .0], [.055, .64, hair, .016], [-.055, .6, hair, .016], [.02, .5, "#ff8250", -.012]]) hl(A, [[x * .2, oy + .11, -.16], [x * .8, oy + .06, -.235 + z], [x * 1.1, oy - L * .4, -.225 + z], [x * 1.9, oy - L * .72, -.2 + z], [x * 3.1, oy - L, -.23 + z]], [.026, .046, .042, .05, .004], q, { flat: .34, m: 26, n: 12, tip: q === trim ? "#ffd2bb" : trim, ...S });
    both((s, i) => { for (const [L, r, q] of [[.15, -.95, 0], [.12, -1.45, 1], [.085, -1.95, 2]]) H(A, plume(L, .03, v => fade([trim, "#ff8f62", "#ffe9de"], v), { q: 1.6, cup: .3, curl: -.12, nu: 6, nv: 9, wave: .003 }), "#ffffff", .142 * i, oy + .015 - q * .016, .012 - q * .01, { rz: r * i, ry: .35 * i, ...S }); H(A, ball(.013, 10), GOLD, .15 * i, oy + .005, .024, M);
      hl(A, [[.05 * i, oy + .14, .1], [.118 * i, oy + .09, .108], [.148 * i, oy + .0, .072], [.14 * i, oy - .1, .078], [.15 * i, oy - .17, .085]], [.012, .025, .02, .014, .003], hair, { flat: .5, tip: trim, ...S }); H(A, ball(.0075, 8), trim, .048 * i, oy + .062, .142, { ...S, scale: [.8, 1.5, .4] }); });
    A.shoes({ c: trim, sole: WHITE, trim: GOLD, size: .9, high: .036, ...S });
  } },

  // Sprinteuse du futur : combinaison à deux vitesses, coque courte à col entonnoir, semelles néon.
  s1_sprint: { morph: "femme", nails: false, glove: true, spec: { bust: .02 }, make(A, c, m) {
    const { coat, pants, trim } = c, hair = m.face.hair, oy = m.head.oy, LI = "#8f7bff", ICE = "#cfd8ee";
    A.wrap(A.leg.Left, [[-.1, .005, pants], [2.02, .006]], { ...S, fold: 0 }); A.wrap(A.leg.Right, [[-.1, .005, pants], [.42, .006], [.42, .006, coat], [2.02, .006]], { ...S, fold: 0 }); arms(A, [[-.2, .012, coat], [.02, .026], [.45, .034], [.82, .026], [.82, .005, pants], [2, .005]], { ...S, fold: .002 });
    A.wrap(A.torso, [[.868, .005, pants], [1.2, .006], [1.53, .006], [1.53, 0, c.skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    // panneaux de vitesse, taille marquée
    both((s, i) => { A.strap(A.torso, [[1.24, d(66 * i)], [1.14, d(78 * i)], [1.04, d(70 * i)], [.94, d(56 * i)]], t => .045 + .03 * t, i > 0 ? LI : coat, { th: .004, ...S }); A.strap(A.torso, [[1.24, d(46 * i)], [1.14, d(60 * i)], [1.04, d(50 * i)], [.95, d(34 * i)]], .006, trim, { th: .005, ...N });
      const l = A.leg[s]; A.strap(l, [[.0, d(60 * i)], [.5, d(84 * i)], [1, d(110 * i)], [1.5, d(140 * i)], [1.9, d(160 * i)]], .007, trim, { th: .005, ...N }); A.strap(l, [[.06, d(82 * i)], [.5, d(108 * i)], [.95, d(134 * i)]], t => .036 - .02 * t, i > 0 ? LI : ICE, { th: .004, ...S });
      for (const u of [1.3, 1.37, 1.44]) A.band(A.arm[s], u, u === 1.37 ? trim : ICE, { w: .01, h: .004, out: .005, ...(u === 1.37 ? N : S) }); A.band(A.arm[s], .84, trim, { w: .012, h: .007, out: .02, ...N }); A.patch(A.leg[s], .99, 0, .078, .09, i > 0 ? LI : pants, { out: .006, th: .012, e: .55, rim: i > 0 ? pants : trim, ...S }); });
    // coque courte gonflée, trois boudins, ouverte sur une fermeture néon
    cover(A, A.torso, 1.475, 1.225, d(9), d(351), v => .03 + .013 * abs(sin(v * PI * 3)) + .004 * v, even(48), bands([[0, coat], [.33, coat], [.33, LI], [.66, "#7a68f0"], [.66, coat], [1, ICE]], 21), (i, q) => q, { th: .014 }); both((s, i) => A.strap(A.torso, [[1.475, d(9 * i)], [1.35, d(9 * i)], [1.228, d(9 * i)]], .009, trim, { out: .04, th: .005, ...N })); A.band(A.torso, 1.222, pants, { w: .018, h: .006, out: .026, ...S });
    A.collar(coat, { y: 1.51, rx: .098, rz: .088, r: .021, tilt: .12, flat: 2.1, open: .55, ...S }); A.collar(trim, { y: 1.55, rx: .101, rz: .091, r: .006, tilt: .12, open: .55, ...N });
    // dossard 01 au dos et sur la cuisse
    const digit = (S0, u, a, k, o, q) => { A.place(S0, u, a, o, new T.TorusGeometry(.021 * k, .0052 * k, 6, 18).scale(.78, 1.25, .5), q, S); const p = a + .062 * k / (S0 === A.torso ? .13 : .075); A.place(S0, u, p, o, new T.BoxGeometry(.0105 * k, .063 * k, .005), q, S); };
    A.patch(A.torso, 1.35, d(212), .15, .1, pants, { out: .062, th: .004, e: .4, ...S }); digit(A.torso, 1.35, d(212) - .24, 1.25, .069, WHITE); digit(A.leg.Right, .56, d(-24), .8, .009, trim); star(A, A.arm.Left, .3, d(88), .024, trim, .04, { n: 3, q: .4, ...N });
    // visière remontée, tresse de course gainée
    skull(A, m, hair, { lim1: HAIR, lift: .04, ripple: .008, waves: 24, twist: 0, ...S }); H(A, sheet((u, v) => { const a = mix(-1.28, 1.28, u), y = mix(.122, .052 + .014 * abs(a), v), r = .1475 + .0035 * sin(PI * v) + .006 * v; return [sin(a) * r, oy + y, cos(a) * (r + .001) + .002]; }, 28, 6, { th: .006, tint: (u, v) => fade(["#ff3d74", "#ff8a5c", "#ffd36e", "#7fe3ff", LI], Math.min(1, u * .8 + v * .2)) }), "#ffffff", 0, 0, 0, { mat: "facette" });
    A.solid("Head", new T.TorusGeometry(.143, .007, 7, 44), pants, 0, oy + .096, -.004, PI / 2 + .12, 0, 0, S); H(A, ball(.05, 14), hair, 0, oy + .115, -.12, S); H(A, new T.CylinderGeometry(.034, .04, .042, 18), trim, 0, oy + .135, -.158, { rx: -.9, ...N });
    for (let j = 0; j < 18; j++) { const t = j / 17, r = .037 * (1 - .4 * t), y = oy + .125 - t * .56, z = -.19 - .05 * sin(Math.min(1, t * 2) * PI / 2) + .03 * t; H(A, ball(r, 9), j % 2 ? "#3a2b57" : hair, (j % 2 ? 1 : -1) * r * .5, y, z, { ...S, scale: [1.05, .95, .85], rz: (j % 2 ? -1 : 1) * .5 }); if (j === 7 || j === 14) H(A, ring(r * 1.25, .007, 18), trim, 0, y - .014, z, { rx: PI / 2, ...N }); } hl(A, [[0, oy - .43, -.21], [.004, oy - .49, -.205], [-.01, oy - .57, -.19]], [.012, .022, .002], hair, { tip: trim, ...S });
    both((s, i) => { hl(A, [[.128 * i, oy + .06, .085], [.146 * i, oy + .0, .075], [.142 * i, oy - .06, .08]], [.008, .008, .001], hair, { m: 12, ...S }); H(A, ball(.017, 12), pants, .155 * i, oy + .01, .012, { ...S, scale: [.5, 1, 1] }); H(A, ball(.0085, 8), trim, .163 * i, oy + .01, .012, { ...N, scale: [.5, 1, 1] }); H(A, ball(.024, 8), trim, .083 * i, oy - .03, .128, { ...S, scale: [.75, .14, .12], rz: .35 * i, ry: .5 * i }); });
    A.shoes({ c: coat, sole: trim, trim: LI, toe: ICE, laces: pants, size: 1.02, high: .062, wide: 1.06, ...S });
  } },

  // Coureur des hautes altitudes : cape technique asymétrique, tuyaux d'air, demi-masque au cou, bottes lunaires.
  s1_ozone: { morph: "homme", nails: false, glove: true, spec: { shoulder: 19.6 }, make(A, c, m) {
    const { coat, pants, trim, skin } = c, hair = m.face.hair, oy = m.head.oy, ICE = "#e9f6fb", TE = "#1f8f9a", GR = "#8fa3bd";
    legs(A, [[-.1, .018, ICE], [.5, .034], [.86, .032], [.86, .008, pants], [1.5, .01], [1.5, .026, ICE], [1.72, .036], [1.95, .03], [2.02, .028]], { ...S, fold: .004 }); arms(A, [[-.2, .014, ICE], [.02, .024], [.9, .022], [.98, .018], [.98, .02, TE], [1.68, .022], [1.68, .01, pants], [2, .008]], { ...S, fold: .005 });
    A.wrap(A.torso, [[.868, .012, ICE], [1.04, .016], [1.04, .02, TE], [1.12, .017], [1.45, .016], [1.52, .014, pants], [1.545, .012], [1.545, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: .003 });
    // cape coupe-vent à trois bandes, longue à gauche, ourlet lesté
    const Q = cloth(A, { top: 1.462, a0: d(-28), a1: d(212), len: a => .46 + .36 * bell(a - d(105), .95), flare: v => .012 + .1 * v, out: .036, folds: 6, depth: .014, narrow: .16, U: 52, V: 16, hue: [[0, coat], [.42, coat], [.42, ICE], [.56, ICE], [.56, trim], [.62, trim], [.62, TE], [.96, "#17707f"], [.96, trim], [1, trim]], th: .008 });
    for (let k = 0; k < 5; k++) Q.sew(.965, d(0 + k * 46), ball(.0105, 9), GR, .008, M); pt(A, 1.3, d(-9), .05, .03, WHITE, { out: .068, th: .003, e: .4, n: 18 }); 
    // harnais, module d'air et tuyaux
    A.strap(A.torso, [[1.47, d(-62)], [1.38, d(-46)], [1.26, d(-52)], [1.14, d(-70)], [1.1, d(-110)]], .03, trim, { out: .022, th: .007, ...S }); A.band(A.torso, 1.085, pants, { w: .044, h: .009, out: .02, ...S }); pt(A, 1.085, 0, .058, .04, GR, { out: .03, th: .009, e: .4, mat: "metal", n: 22 }); pt(A, 1.085, 0, .03, .016, trim, { out: .039, th: .004, e: .5, n: 16 });
    pt(A, 1.35, d(-50), .078, .07, ICE, { out: .03, th: .026, e: .45, mat: "satin", n: 26 }); A.place(A.torso, 1.355, d(-50), .057, new T.TorusGeometry(.021, .005, 8, 24), trim, S); A.place(A.torso, 1.355, d(-50), .057, ball(.017, 14), "#8ff0ff", { mat: "lagon", scale: [1, 1, .5] });
    const tuyau = (P, w = .0125) => { const p = P.map(([u, a, o]) => A.torso.at(u, d(a), o)); A.lock(p, [w, w, w, w], TE, { n: 10, m: 44, k0: 1, weight: q => A.torso.weight(q, Math.min(1.5, q[1])), ...S }); }; tuyau([[1.33, -62, .05], [1.27, -86, .062], [1.3, -118, .055], [1.4, -146, .04]]); tuyau([[1.385, -52, .052], [1.44, -44, .05], [1.485, -28, .05], [1.505, -14, .062]]);
    both((s, i) => { A.patch(A.leg[s], .52, d(86 * i), .1, .105, "#dbe9f1", { out: .036, th: .016, e: .35, rim: GR, ...S }); A.strap(A.leg[s], [[.44, d(62 * i)], [.44, d(86 * i)], [.44, d(110 * i)]], .014, trim, { out: .05, th: .005, ...S }); A.band(A.leg[s], .87, trim, { w: .014, h: .008, out: .026, ...S }); for (const u of [1.56, 1.68, 1.8]) A.band(A.leg[s], u, u === 1.68 ? coat : "#f8fcff", { w: .05, h: .014, out: .026, ...S }); A.band(A.leg[s], 1.5, trim, { w: .016, h: .008, out: .02, ...S }); A.band(A.arm[s], 1.7, trim, { w: .018, h: .007, out: .014, ...S }); });
    // col-bulle et demi-masque descendu sur le cou
    A.collar(ICE, { y: 1.505, rx: .118, rz: .102, r: .032, tilt: .2, flat: 1.25, ...S }); A.collar(trim, { y: 1.545, rx: .122, rz: .106, r: .008, tilt: .2, ...S });
    A.solid("Neck", new T.SphereGeometry(1, 20, 12), pants, 0, .052, .125, 0, 0, 0, { scale: [.056, .037, .036], weight: [["Neck", .5], ["Spine2", .5]], ...S }); for (const i of [-1, 1]) { A.solid("Neck", new T.CylinderGeometry(.019, .021, .026, 16).rotateX(PI / 2), GR, .045 * i, .046, .14, .1, .7 * i, 0, { weight: [["Neck", .5], ["Spine2", .5]], ...M }); A.solid("Neck", ball(.0125, 10), trim, .054 * i, .046, .151, 0, .7 * i, 0, { scale: [1, 1, .5], weight: [["Neck", .5], ["Spine2", .5]], ...S }); }
    // cheveux platine en crête souple, lunettes d'altitude sur le front
    skull(A, m, "#e8cf86", { lim1: COURT, lift: .022, taper: .08, ripple: 0, nu: 56, nv: 16 }); for (let k = 0; k < 9; k++) { const t = k / 8, a = mix(.72, -1.5, t), y = oy + cos(a) * .15, z = sin(a) * .147, h = .075 * (1 - .5 * t); for (const x of [-1, 0, 1]) hl(A, [[x * .03, y - .008, z], [x * .04 + .008, y + h * .7, z + .012], [x * .036 + .03, y + h * (1.15 - .2 * abs(x)), z - .012]], [.018, .021, .002], (k + x) % 2 ? hair : "#ffe58f", { flat: .7, m: 9, n: 8, tip: "#ffffff" }); }
    A.solid("Head", new T.TorusGeometry(.142, .011, 8, 44).scale(1, 1, 1.6), pants, 0, oy + .078, -.004, PI / 2 + .2, 0, 0, S); both((s, i) => { H(A, ball(.043, 18), trim, .046 * i, oy + .099, .13, { ...S, scale: [1, .74, .42], rx: -.45, ry: .3 * i }); H(A, ball(.036, 18), "#8ff0ff", .0475 * i, oy + .1015, .1375, { mat: "lagon", scale: [1, .74, .42], rx: -.45, ry: .3 * i }); H(A, ring(.011, .0032, 16), GR, .157 * i, oy - .034, .012, { ry: PI / 2, ...M }); H(A, ball(.02, 8), "#8ff0ff", .084 * i, oy - .028, .127, { ...S, scale: [.8, .16, .12], ry: .5 * i }); });
    A.shoes({ c: "#f3f7fb", sole: trim, trim: TE, toe: "#dbe9f1", laces: null, size: 1.1, high: .06, wide: 1.14, ...S });
  } },
};

// ---------- Fiches du casier ----------
const C = { medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
export const PARADE_SKINS = [
  ["s1_alveole", "Reine Alvéole", "super", true], ["s1_seraphin", "Sire Séraphin", "super", false],
  ["s1_paon", "Octave Paon", "epic", true], ["s1_facette", "Stella Facette", "epic", true], ["s1_ramure", "Comte Ramure", "epic", false],
  ["s1_koi", "Koïra", "epic", true], ["s1_sprint", "Nova Sprint", "hard", true], ["s1_ozone", "Ozone", "hard", false],
].map(([id, name, rar, sold]) => ({ id, name, rar: C[rar], ...(sold ? { shop: true } : { quest: true }), model: id, season: 1, wave: 1, cols: [M8[id].chest.col, M8[id].trim, M8[id].pelvis.col] }));
