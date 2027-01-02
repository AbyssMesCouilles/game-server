// Passe bonus (niveaux 101 à 200) : styles exclusifs des dix tenues du passe de la Saison 1.
// Un style reprend la coupe de sa tenue, change ses couleurs (table `c` : couleur d'origine → couleur du style, voir teinte()
// dans body.js) et coud des pièces en plus (`plus`). Rien n'est fabriqué avant que quelqu'un porte le style.
// Les couleurs des pièces ajoutées sont écrites en MAJUSCULES : la table, en minuscules, ne les touche pas.
import * as T from "three";
import { TAU, MATS, ss, mix, bell, shade, blendColor, starGeo } from "../body.js";
import { d, both, legs, arms, ball, ring, H, hl, sheet, pt, O } from "../sugarAtelierTenues.js";
import { cloth, fade, ruffle, pleats } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, M = { mat: "metal" }, S = { mat: "satin" }, V = { mat: "shiny" };
const OR = "#F2C04E", ARGENT = "#DDE6F2", PERLE = "#FFF8F0", NOIR = "#17141F";
// Lueurs : un appel de dessin de plus, seulement pour les styles qui s'en servent.
Object.assign(MATS, { b_boreal: { roughness: .25, metalness: .1, emissive: "#2fe0c0", emissiveIntensity: .55 }, b_soleil: { roughness: .3, metalness: .5, emissive: "#ffb52e", emissiveIntensity: .5 },
  b_rose: { roughness: .3, metalness: .1, emissive: "#ff2f7d", emissiveIntensity: .7 }, b_citron: { roughness: .35, metalness: 0, emissive: "#b6ff1f", emissiveIntensity: .7 }, b_lanterne: { roughness: .5, metalness: 0, emissive: "#ff8a2a", emissiveIntensity: .75 },
  b_lune: { roughness: .35, metalness: .1, emissive: "#ffe79a", emissiveIntensity: .55 }, b_abysse: { roughness: .25, metalness: .1, emissive: "#19f0b4", emissiveIntensity: .6 }, b_grenat: { roughness: .12, metalness: .3, emissive: "#c8102e", emissiveIntensity: .35 } });

// ---------- Pièces ----------
const cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n).rotateX(PI / 2), gemme = r => new T.OctahedronGeometry(r, 0), pique = (r, h, n = 6) => new T.ConeGeometry(r, h, n);
const DOS = [["Spine2", 1]];
/** Anneau dressé derrière la tête, avec ses rayons. */
const halo = (A, { r = .2, t = .006, y = .15, z = -.17, c = OR, mat = "metal", n = 0, h = .06, c2 = c, mat2 = mat, perle = null, de = 0, a = TAU }) => {
  H(A, new T.TorusGeometry(r, t, 8, 56), c, 0, y, z, { mat });
  for (let j = 0; j < n; j++) { const q = de + a * j / (a >= TAU ? n : n - 1), L = j % 2 ? h * .62 : h; H(A, pique(.0085, L, 6), c2, sin(q) * (r + L / 2), y + cos(q) * (r + L / 2), z, { rz: -q, mat: mat2 }); if (perle) H(A, ball(j % 2 ? .006 : .0085, 9), perle, sin(q) * (r + L + .004), y + cos(q) * (r + L + .004), z, V); }
};
/** Diadème : pointes et gemmes sur un bandeau qui suit le front. */
const tiare = (A, { r = .158, y = .2, pente = .05, n = 7, h = .07, c = OR, gem = "#FF4F7B", mat = "metal", large = 1.15, mg = "shiny", z = 0 }) => {
  const P = t => [sin(t) * r, y + pente * bell(t, .7), cos(t) * r * .94 + z]; hl(A, Array.from({ length: 15 }, (_, j) => P(mix(-large, large, j / 14))), [.005, .0075, .005], c, { n: 8, m: 40, k0: 1, mat });
  for (let j = 0; j < n; j++) { const t = mix(-large * .82, large * .82, j / (n - 1)), e = .45 + .55 * bell(t, .5), p = P(t), L = h * e; H(A, pique(.0095, L, 6), c, p[0] * 1.02, p[1] + L / 2, p[2] * 1.02, { rz: -t * .22, mat }); H(A, gemme(.0115 * (.7 + .5 * e)), gem, p[0] * 1.05, p[1] + .004, p[2] * 1.05 + .004, { mat: mg }); H(A, ball(.0062, 8), gem, p[0] * 1.02 + t * .22 * L * .5, p[1] + L + .003, p[2] * 1.02, { mat: mg }); }
};
/** Cape dans le dos, accrochée aux épaules. */
const cape = (A, { top = 1.465, a0 = 98, a1 = 262, len = () => .8, tint, flare = (v, a) => .03 + .2 * v, folds = 9, depth = .014, out = .03, mat = "satin", V: v = 18, agrafe = OR, hue = null, calf = .6 }) => {
  const Q = cloth(A, { top, a0: d(a0), a1: d(a1), len, out, flare, folds, depth, U: 52, V: v, tint, hue, narrow: .12, mat, calf }); if (agrafe) both((s, i) => A.place(A.torso, top - .015, d(180 - i * (180 - a0) * .97), out + .004, ball(.016, 12), agrafe, { mat: "metal", scale: [1, 1, .6] })); return Q;
};
/** Pans de tissu autour des hanches, ouverts devant. */
const pans = (A, o) => cloth(A, { top: 1.065, a0: d(o.ouvert ?? 40), a1: d(360 - (o.ouvert ?? 40)), len: () => .6, out: .03, flare: v => .02 + .12 * v ** 1.2, folds: 11, depth: .014, U: 84, V: 16, calf: .75, ...o });
/** Anneaux de métal sur les bras ou les jambes : [[position, largeur, couleur], …]. */
const anneaux = (A, Q, L, out = .012, mat = "metal") => both(s => { for (const [u, w, c] of L) A.band(Q === "bras" ? A.arm[s] : A.leg[s], u, c, { w, h: .006, out, mat }); });
/** Cristaux ou pointes plantés sur les épaules. */
const epaules = (A, c, { n = 5, h = .1, r = .016, mat = "shiny", tip = null, out = .012, u = .06 } = {}) => both((s, i) => { for (let j = 0; j < n; j++) { const a = mix(20, 160, j / (n - 1)), e = .55 + .45 * sin(PI * (j + .5) / n); A.place(A.arm[s], u + .05 * (j % 2), d(a), out + h * e * .4, cone(r * (.7 + .4 * e), h * e, 6), tip && j % 2 ? tip : c, { mat }); } });
/** Épaulettes de perles à franges. */
const franges = (A, c, c2 = c, mat = "metal") => both((s, i) => { A.band(A.arm[s], .03, c, { w: .05, h: .012, out: .03, mat }); for (let j = 0; j < 11; j++) { const a = mix(5, 175, j / 10), p = A.pin(A.arm[s], .05, d(a), .046); A.lock([p.p.toArray(), p.p.clone().addScaledVector(p.up, -.045).addScaledVector(p.n, .012).toArray(), p.p.clone().addScaledVector(p.up, -.09).addScaledVector(p.n, .004).toArray()], [.0045, .004, .0055], j % 2 ? c2 : c, { n: 6, m: 6, k0: 1, mat, weight: () => p.w }); } });
/** Plume : base en bas, pointe vers le haut. */
const plume = (L, W, tint, { cup = .16, curl = .12, q = 1.4 } = {}) => sheet((u, v) => { const x = u * 2 - 1, w = W * (.1 * (1 - v) + sin(PI * Math.min(1, v ** q * .985 + .008)) ** .62); return [x * w, v * L - x * x * w * .35, -cup * w * x * x - curl * L * v * v]; }, 4, 9, { th: .004, tint: (u, v) => tint(v, u) });
/** Ailes repliées dans le dos. */
const ailes = (A, { n = 7, L = .46, W = .05, tint, y = 1.37, z = -.15, de = 35, a = 155, rangs = 1, mat = "satin", ecart = .05 }) => both((s, i) => { for (let r = 0; r < rangs; r++) for (let j = 0; j < n; j++) { const t = j / (n - 1), q = d(mix(de, a, t)) * i, l = L * (1 - .38 * t) * (1 - .38 * r); A.solid(O, plume(l, W * (1 - .2 * t), (v, u) => tint(v, t, r)), "#ffffff", i * (ecart + .012 * j), y - .016 * j, z - .006 * j - .012 * r, -.18, i * .32, -q, { weight: DOS, mat }); } });
const noeud = (A, y, r, c, { tails = 2.2, a = PI, out = .02, knot = c, mat = "satin" } = {}) => A.bow(A.torso, y, a, r, c, { out, tails, open: .35, knot, mat });
/** Collier : rangs de perles et pendentif. */
const collier = (A, { y = 1.45, rangs = 2, c = PERLE, gem = null, r = .0075, mat = "shiny", bas = .05, out = .012, mg = "shiny" }) => { for (let k = 0; k < rangs; k++) A.pearls(A.torso, 0, 15 + k * 3, r, c, { from: d(-62 - k * 4), to: d(62 + k * 4), out, mat, drop: t => y - k * .024 - (bas + k * .014) * sin(t * PI) }); if (gem) A.place(A.torso, y - (rangs - 1) * .024 - bas - (rangs - 1) * .014 - .022, 0, out + .01, gemme(.02), gem, { mat: mg, scale: [.8, 1.25, .6] }); };
/** Éclats qui flottent autour du buste. */
const flottants = (A, L, geo, c, mat) => { for (const [x, y, z, e, r] of L) A.solid(O, geo(e), c, x, y, z, 0, 0, r || 0, { weight: DOS, mat }); };
/** Fleur à pétales ronds, posée sur la tête. */
const fleurTete = (A, x, y, z, r, c, coeur, ry = 0, n = 6, mat = "satin") => { for (let k = 0; k < 2; k++) for (let j = 0; j < n; j++) { const q = (j + k * .5) / n * TAU, e = r * (1 - .35 * k), g = new T.SphereGeometry(1, 10, 7).scale(e * .34, e * .55, e * .14).translate(0, e * .55, 0).rotateX(-.3 - .35 * k).rotateZ(q).translate(0, 0, k * r * .1); H(A, g, k ? shade(c, .86) : c, x, y, z, { ry, mat }); } H(A, ball(r * .24, 9), coeur, x + sin(ry) * r * .16, y, z + cos(ry) * r * .16, M); };
/** Corolle de tissu posée sur le corps. */
const rose = (A, Q, u, a, r, c, c2, out = .02) => { for (let k = 0; k < 4; k++) { const n = 6 - k, R = r * (1 - .23 * k); for (let j = 0; j < n; j++) { const q = (j + k * .5) / n * TAU, g = new T.SphereGeometry(1, 10, 7).scale(R * .5, R * .5, R * .13).translate(0, R * .52, 0).rotateX(.35 + .3 * k).rotateZ(q); A.place(Q, u, a, out + k * r * .12, g, blendColor(c, c2, k / 3), S); } } A.place(Q, u, a, out + r * .5, ball(r * .2, 9), c2, S); };
const arc = (n, a0, a1, r, y, z, e = .7) => Array.from({ length: n }, (_, j) => { const t = mix(a0, a1, n > 1 ? j / (n - 1) : .5); return [sin(t) * r, y + cos(t) * r * e, z]; });

// ---------- Les styles ----------
// [identifiant, tenue d'origine, nom, rareté, { look, c, plus }]
const LISTE = [
  // Sorbet Polaire
  ["s1_sorbet_cassis", "s1_sorbet", "Sorbet Polaire - Cassis", "epic", {
    c: { "#83dfd8": "#8a3f9e", "#586ba6": "#3b1d52", "#4487a2": "#d0508f", "#474370": "#2a1440", "#5f5c91": "#5a2f78", "#f478a8": "#ff8fc6", "#81e7d3": "#b56fd0", "#ffe883": "#ffd27a", "#fff8fa": "#ffe9f6", "#286b84": "#7a2a86", "#c0f6ff": "#ffd6f2" },
    plus(A) { for (const [x, y, z] of [[-.12, .29, .03], [-.098, .272, .062], [-.138, .262, .05], [-.116, .25, .075]]) H(A, ball(.021, 12), "#5B1F78", x, y, z, V); H(A, new T.SphereGeometry(.03, 10, 6).scale(1, .2, .55), "#5FBF7A", -.15, .3, .03, { rz: .6 }); noeud(A, 1.44, .05, "#FF8FC6", { a: 0, out: .03, tails: 1.4, knot: "#FFD27A" }); collier(A, { y: 1.47, rangs: 1, c: "#7B2E96", r: .011, bas: .03, out: .02 }); anneaux(A, "bras", [[1.45, .014, "#FF8FC6"]], .02, "satin"); } }],
  ["s1_sorbet_boreal", "s1_sorbet", "Sorbet Polaire - Nuit boréale", "super", { look: { roughness: .5, metalness: .08 },
    c: { "#83dfd8": "#1f3f78", "#586ba6": "#14244d", "#4487a2": "#2fd0c0", "#474370": "#101b3a", "#5f5c91": "#2b4f93", "#f478a8": "#3fe6cf", "#81e7d3": "#234a8c", "#ffe883": "#d8fff6", "#fff7e9": "#eef6ff", "#fffaff": "#dff0ff", "#fff8fa": "#e6f5ff", "#286b84": "#12b8a8" },
    plus(A) { tiare(A, { r: .15, y: .235, n: 7, h: .1, c: "#D9FFF7", gem: "#7FFFE6", mat: "b_boreal", mg: "b_boreal", large: 1 }); epaules(A, "#BFF7FF", { n: 6, h: .13, mat: "b_boreal", out: .02 });
      cape(A, { len: a => .74 + .1 * cos(a * 6), tint: (i, j, v, a) => fade(["#16244F", "#1F4F8C", "#25C7B3", "#8A6BE0", "#F08AD0"], v * .9 + .1 * sin(a * 5) * v), agrafe: "#BFF7FF" }); anneaux(A, "bras", [[1.3, .01, "#7FFFE6"]], .024, "b_boreal"); anneaux(A, "jambes", [[1.44, .01, "#7FFFE6"]], .018, "b_boreal"); } }],
  // Alizée
  ["s1_alizee_couchant", "s1_alizee", "Alizée - Soleil couchant", "epic", {
    c: { "#198196": "#f0743a", "#17304e": "#5a1f3d", "#7c493d": "#8a2f4a", "#673b33": "#7a2740", "#225e7e": "#ff9a4a", "#23b7bd": "#ffcf5c", "#69d8ff": "#ffe08a", "#f25a56": "#ffd35a", "#d6454a": "#f0a83a", "#eca33a": "#ffe3a0", "#ffc867": "#ffe3a0", "#27535c": "#b0482a", "#ffe883": "#fff0b8" },
    plus(A) { pans(A, { ouvert: 62, len: a => .3 + .1 * (1 - cos(a)) / 2, flare: v => .02 + .07 * v, hue: [[0, "#F0743A"], [.8, "#C44440"], [.8, "#FFE3A0"], [1, "#FFE3A0"]], V: 10, folds: 7 }); franges(A, "#FFE3A0", "#FFC15A"); A.place(A.torso, 1.36, d(34), .024, starGeo(.03, 8, .45, .3), OR, M); } }],
  ["s1_alizee_as", "s1_alizee", "Alizée - As de la nuit", "super", { look: { roughness: .42, metalness: .1 },
    c: { "#198196": "#1b1d2a", "#17304e": "#101119", "#7c493d": "#23242f", "#673b33": "#3a2b22", "#225e7e": "#f2c04e", "#23b7bd": "#f2c04e", "#69d8ff": "#ffe9a8", "#f25a56": "#fff6e6", "#d6454a": "#e6d9c4", "#ffdda9": "#fff6e6", "#502e37": "#1b1420", "#3b2a2c": "#f2c04e", "#27535c": "#c98a1c", "#fff7ed": "#f2c04e" },
    plus(A) { ailes(A, { n: 8, L: .52, W: .046, rangs: 2, de: 42, a: 160, tint: (v, t, r) => v > .9 ? OR : fade(r ? ["#F2C04E", "#FFF0C2"] : ["#101119", "#2B2E42", "#4A4F70"], v) }); anneaux(A, "bras", [[.3, .012, OR], [.36, .006, OR], [1.66, .018, OR]], .018); anneaux(A, "jambes", [[1.3, .016, OR], [1.5, .008, OR]], .018);
      for (const [u, a, c] of [[1.38, 26, OR], [1.345, 30, ARGENT], [1.38, 36, "#E0455A"]]) { pt(A, u + .016, d(a), .016, .02, c === OR ? "#E0455A" : "#2F6FD0", { out: .022, th: .003 }); A.place(A.torso, u - .008, d(a), .026, starGeo(.0135, 5, .5, .3), c, M); } } }],
  // Impératrice Cirrus
  ["s1_cirrus_menthe", "s1_cirrus", "Impératrice Cirrus - Menthe royale", "epic", {
    c: { "#ba5493": "#2f9e86", "#652971": "#14584f", "#fbc97c": "#f4f1e0", "#ffc0d9": "#b8f2dc", "#ffdbea": "#dcfbee", "#f99fca": "#7fdcc0", "#ffaed7": "#9be8cf", "#ffdeeb": "#e6fff6", "#ffdfed": "#e6fff6", "#de8cb0": "#5fc4a6", "#fbb6d8": "#a8efd6", "#ef88b8": "#63cfae", "#a24582": "#1d7866", "#ffe0a0": "#ffffff", "#55255b": "#1a6a5c", "#69d8ff": "#ff9ec4" },
    plus(A) { for (const [x, y, z, r] of [[-.13, .2, .09, .032], [.13, .2, .09, .032], [-.155, .135, .06, .024], [.155, .135, .06, .024]]) fleurTete(A, x, y, z, r, "#FFFFFF", OR, x * 6); noeud(A, 1.12, .085, "#5FC4A6", { tails: 3.2 }); collier(A, { y: 1.44, rangs: 2, gem: "#FF9EC4" }); } }],
  ["s1_cirrus_soleil", "s1_cirrus", "Impératrice Cirrus - Solaire", "super", { look: { roughness: .45, metalness: .12 },
    c: { "#ba5493": "#fffaf0", "#652971": "#e9d4a6", "#fbc97c": "#f2c04e", "#ffc0d9": "#ffd98a", "#ffdbea": "#ffeab8", "#f99fca": "#f0b64a", "#ffaed7": "#ffcf70", "#ffdeeb": "#fff3d6", "#ffdfed": "#fffaf0", "#de8cb0": "#f2c04e", "#fbb6d8": "#ffeec6", "#ef88b8": "#f4c765", "#a24582": "#c8871f", "#ffe0a0": "#fff6dc", "#55255b": "#b8741a", "#69d8ff": "#ff6a3a", "#ffe883": "#fff3c0" },
    plus(A) { halo(A, { r: .25, t: .008, y: .17, z: -.2, n: 24, h: .13, mat: "b_soleil", c: "#FFD56A", c2: "#FFE7A0" }); H(A, ring(.215, .0035, 48), "#FFF3C8", 0, .17, -.2, { mat: "b_soleil" });
      cape(A, { a0: 92, a1: 268, len: a => .98 + .08 * cos(a), flare: (v, a) => .04 + .26 * v, hue: [[0, "#FFF6DC"], [.55, "#FFE2A0"], [.82, "#F4B84A"], [.82, "#FFF6DC"], [.87, "#FFF6DC"], [.87, OR], [1, OR]], V: 24 }); franges(A, OR, "#FFF3C8"); collier(A, { y: 1.43, rangs: 2, c: OR, mat: "metal", gem: "#FF6A3A" }); } }],
  // Yumi
  ["s1_yumi_citron", "s1_yumi", "Yumi - Citron givré", "epic", {
    c: { "#ed75af": "#ffe05a", "#ffb3d6": "#9fe6ff", "#f43f85": "#35b6f0", "#ec559d": "#4cc6f5", "#f783b8": "#8fe0ff", "#d72772": "#1f93d6", "#ff8fbb": "#ffe05a", "#ffecf3": "#f0fbff", "#784384": "#2b82c9", "#ffb1eb": "#d8f6ff" },
    plus(A) { both((s, i) => { const x = .17 * i; H(A, new T.CylinderGeometry(.045, .045, .014, 24).rotateX(PI / 2), "#FFD91F", x, .235, .03, { ry: i * .5 }); H(A, new T.CylinderGeometry(.038, .038, .016, 24).rotateX(PI / 2), "#FFF6B8", x, .235, .03, { ry: i * .5 }); for (let j = 0; j < 7; j++) { const q = j / 7 * TAU; H(A, ball(.0095, 8).scale(.6, 1.35, .3).translate(0, .021, .009).rotateZ(q), "#FFE65C", x, .235, .03, { ry: i * .5 }); } }); noeud(A, 1.1, .075, "#FFE05A", { tails: 2.6, knot: "#FFFFFF" }); } }],
  ["s1_yumi_minuit", "s1_yumi", "Yumi - Minuit rose", "super", { look: { roughness: .5, metalness: .06 },
    c: { "#ed75af": "#2a1a33", "#ffb3d6": "#ff4f97", "#f43f85": "#ff3f8a", "#ec559d": "#1d1426", "#f783b8": "#3a2448", "#d72772": "#ff3f8a", "#ff8fbb": "#17101f", "#fff5fa": "#241a2e", "#fff2f5": "#1d1426", "#ffecf3": "#2a1f36", "#fffaff": "#ff8fc0", "#784384": "#e0246e", "#ffb1eb": "#ff8fc8", "#ffc867": "#ffd0e4", "#fff7ed": "#ff8fc0" },
    plus(A) { tiare(A, { r: .15, y: .245, n: 5, h: .075, c: "#2A1A33", gem: "#FF4F97", mg: "b_rose", mat: "shiny", large: .75 });
      both((s, i) => { const f = (u, v) => { const t = mix(.15, 1.5, u), r = .1 + (.32 + .07 * Math.abs(sin(u * PI * 3))) * v * (1 - .25 * u); return [i * (.04 + sin(t) * r), 1.36 + cos(t) * r * .8, -.15 - .09 * v * u]; }; A.solid(O, sheet(i > 0 ? f : (u, v) => f(1 - u, v), 24, 8, { th: .006, tint: (u, v) => v > .9 ? "#FF4F97" : fade(["#17101F", "#3A2040", "#7A2A5C"], v) }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: DOS, mat: "satin" }); for (const u of [0, .333, .667, 1]) { const t = mix(.15, 1.5, u), r = .43 * (1 - .22 * u); A.lock([[i * .05, 1.35, -.155], [i * (.04 + sin(t) * r * .6), 1.37 + cos(t) * r * .5, -.16 - .03 * u], [i * (.04 + sin(t) * r), 1.37 + cos(t) * r * .82, -.155 - .09 * u]], [.011, .009, .003], "#FF4F97", { n: 7, m: 14, k0: 1, mat: "b_rose", weight: () => DOS }); } });
      ruffle(A, A.torso, [[1.1, d(-178)], [1.1, d(-90)], [1.1, 0], [1.1, d(90)], [1.1, d(178)]], .05, -.02, 18, .008, [[0, "#FF4F97"], [1, "#FFC2DB"]]); anneaux(A, "jambes", [[1.05, .012, "#FF4F97"], [1.1, .006, "#FF4F97"]], .006, "b_rose"); } }],
  // Tapioca
  ["s1_tapioca_taro", "s1_tapioca", "Tapioca - Taro", "epic", {
    c: { "#8ae1bc": "#c9a8f0", "#603447": "#6a4aa0", "#75e7d1": "#f7d9ff", "#764032": "#8d6bc4", "#814639": "#7a55b5", "#33866e": "#8a5fd0", "#f9cb68": "#ffb8dd", "#683248": "#ff8fc4", "#8d5140": "#b698e6", "#49233b": "#6b3fb0", "#f4d9a6": "#fff0fa", "#7d5343": "#b698e6", "#653949": "#7b5a8c", "#744738": "#7b5a8c" },
    plus(A) { for (let j = 0; j < 9; j++) { const q = mix(-1.5, 1.5, j / 8); H(A, ball(.0155, 12), j % 2 ? "#F7D9FF" : "#4A2A78", sin(q) * .168, .212 + .02 * cos(q * 2), cos(q) * .15, V); } noeud(A, 1.13, .07, "#FF8FC4", { tails: 1.8, knot: "#FFF0FA" }); anneaux(A, "bras", [[.5, .014, "#FF8FC4"]], .024, "satin"); } }],
  ["s1_tapioca_imperial", "s1_tapioca", "Tapioca - Thé impérial", "super", { look: { roughness: .46, metalness: .08 },
    c: { "#8ae1bc": "#b3202f", "#603447": "#4a1018", "#75e7d1": "#2fae86", "#764032": "#1f1418", "#814639": "#f2c04e", "#33866e": "#b3202f", "#f9cb68": "#f2c04e", "#683248": "#2fae86", "#8d5140": "#f2c04e", "#49233b": "#8a1420", "#f4d9a6": "#f2c04e", "#7d5343": "#1f1418", "#fff7ed": "#ffeec2", "#ffd6ac": "#ffe2a0" },
    plus(A) { cape(A, { a0: 95, a1: 265, len: a => .92, hue: [[0, "#B3202F"], [.7, "#8A1420"], [.7, OR], [.73, OR], [.73, "#1F1418"], [.95, "#1F1418"], [.95, OR], [1, OR]], V: 22, flare: v => .03 + .17 * v }); halo(A, { r: .2, t: .005, y: .16, z: -.16, n: 9, h: .05, de: -1.5, a: 3, perle: "#2FAE86" });
      both((s, i) => { H(A, new T.CylinderGeometry(.002, .002, .1, 6), OR, i * .175, .05, .01, M); H(A, ball(.013, 10), "#2FAE86", i * .175, 0, .01, V); hl(A, [[i * .175, -.005, .01], [i * .178, -.04, .01], [i * .175, -.08, .012]], [.006, .009, .004], "#B3202F", { n: 8, m: 8 }); });
      pans(A, { ouvert: 64, top: 1.13, len: () => .38, flare: v => .02 + .05 * v, V: 12, folds: 8, hue: [[0, "#B3202F"], [.86, "#8A1420"], [.86, OR], [1, OR]] }); anneaux(A, "bras", [[1.6, .03, OR]], .02); } }],
  // Néko Néon
  ["s1_neko_peche", "s1_neko", "Néko Néon - Pêche pixel", "epic", {
    c: { "#242045": "#fff0e6", "#403265": "#ffc4b4", "#2e2354": "#ffd9c4", "#e06fa5": "#ff7a6b", "#53f1e1": "#ff9a5c", "#ff689e": "#ff7a6b", "#3d2858": "#ff8f9a", "#5b3a86": "#ffd0c8", "#5d4ab2": "#ffc2a0", "#2c1d39": "#ffe3d2", "#12b5da": "#e0603a" },
    plus(A) { for (const [x, y] of [[-3, 0], [-2, 1], [-1, 1], [0, 0], [1, 1], [2, 1], [3, 0], [-2, -1], [-1, -2], [0, -3], [1, -2], [2, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-1, -1], [0, -1], [1, -1], [0, -2]]) A.place(A.torso, 1.37 + y * .014, PI + x * .1, .024, new T.BoxGeometry(.0135, .0135, .008), y > 0 ? "#FF9A8C" : "#FF7A6B", S); noeud(A, 1.045, .06, "#FF7A6B", { tails: 1.6, a: PI }); H(A, ball(.024, 12), "#FF9F7A", -.13, .285, .05, S); H(A, new T.SphereGeometry(.02, 9, 6).scale(1, .18, .5), "#7CC98A", -.108, .31, .05, { rz: -.5 }); } }],
  ["s1_neko_surtension", "s1_neko", "Néko Néon - Surtension", "super", { look: { roughness: .4, metalness: .2 },
    c: { "#242045": "#14161c", "#403265": "#1c1f27", "#2e2354": "#0f1116", "#e06fa5": "#b6ff1f", "#53f1e1": "#b6ff1f", "#ff689e": "#f4ff5c", "#3d2858": "#1a1d24", "#5b3a86": "#b6ff1f", "#5d4ab2": "#262b35", "#2c1d39": "#14161c", "#12b5da": "#7fd400" },
    plus(A) { halo(A, { r: .215, t: .0075, y: .15, z: -.15, c: "#C8FF4A", mat: "b_citron" }); for (const q of [-2.2, -1.1, 0, 1.1, 2.2]) H(A, new T.BoxGeometry(.03, .055, .022), "#2B303B", sin(q) * .215, .15 + cos(q) * .215, -.15, { rz: -q, mat: "metal" });
      both((s, i) => { for (let j = 0; j < 4; j++) { const q = d(48 + j * 30) * i, L = .42 - j * .06, x = i * (.06 + .01 * j), y = 1.37 - j * .035; A.solid(O, new T.BoxGeometry(.03, L, .012).translate(0, L / 2, 0), "#2B303B", x, y, -.17, -.15, 0, -q, { weight: DOS, mat: "metal" }); A.solid(O, new T.BoxGeometry(.011, L * .94, .018).translate(0, L / 2, 0), "#C8FF4A", x, y, -.17, -.15, 0, -q, { weight: DOS, mat: "b_citron" }); }
        A.patch(A.arm[s], .2, d(90), .1, .12, "#2B303B", { out: .026, th: .014, e: .4, mat: "metal" }); A.strap(A.arm[s], [[.06, d(90)], [.38, d(90)]], .012, "#C8FF4A", { out: .042, mat: "b_citron" }); A.patch(A.leg[s], 1.02, 0, .09, .11, "#2B303B", { out: .014, th: .014, e: .4, mat: "metal" }); });
      for (let j = 0; j < 3; j++) A.strap(A.torso, [[1.4 - j * .045, d(-34 + j * 6)], [1.37 - j * .045, 0], [1.4 - j * .045, d(34 - j * 6)]], .009, "#C8FF4A", { out: .024, mat: "b_citron" }); } }],
  // Sakura
  ["s1_sakura_hortensia", "s1_sakura", "Sakura - Hortensia", "epic", {
    c: { "#cb395e": "#4f72d8", "#6a2545": "#2b2f78", "#ff9f9f": "#a9c4ff", "#ff689e": "#7f9cff", "#53203c": "#26244f", "#ffadbf": "#c6b8ff", "#7a3358": "#4a4aa8", "#791d48": "#3a3d98", "#ffc6d2": "#dcd6ff", "#8d2a58": "#5a5ac4", "#632654": "#8a5fc8", "#c23b62": "#3f62c8", "#f0c1ca": "#cdd8ff", "#f2a9ba": "#b6c6ff", "#b63c6f": "#4058c0", "#ffb1eb": "#dfe4ff", "#ffe39f": "#eaf0ff", "#fff1d8": "#f0edff" },
    plus(A) { for (const [x, y, z, r, c] of [[-.15, .25, .02, .034, "#8FA8FF"], [-.165, .205, .055, .028, "#C6B8FF"], [-.12, .285, .04, .028, "#B9CEFF"], [-.172, .245, -.03, .026, "#A58FE8"]]) fleurTete(A, x, y, z, r, c, "#FFF6D8", -.9, 4); ruffle(A, A.torso, [[1.05, d(-178)], [1.05, d(-90)], [1.05, 0], [1.05, d(90)], [1.05, d(178)]], .06, -.04, 15, .01, [[0, "#8A5FC8"], [1, "#DCD6FF"]]); rose(A, A.torso, 1.4, d(38), .032, "#C6B8FF", "#5A5AC4", .018); } }],
  ["s1_sakura_lanternes", "s1_sakura", "Sakura - Nuit des lanternes", "super", { look: { roughness: .48, metalness: .07 },
    c: { "#cb395e": "#191530", "#6a2545": "#0f0c20", "#ff9f9f": "#ffb56b", "#ff689e": "#ff8a3a", "#53203c": "#120e1e", "#ffadbf": "#ffb56b", "#7a3358": "#2a2148", "#791d48": "#1d1738", "#ffc6d2": "#ffd9a0", "#8d2a58": "#c83a2a", "#632654": "#c83a2a", "#c23b62": "#e0552f", "#f0c1ca": "#1d1738", "#f2a9ba": "#f2c04e", "#b63c6f": "#d8641f", "#ffb1eb": "#ffd9a0", "#fffaff": "#f2c04e", "#fff1d8": "#f2c04e", "#fff7ed": "#26203c" },
    plus(A) { const lanterne = (x, y, z, e) => { A.solid(O, new T.SphereGeometry(.04 * e, 14, 10).scale(1, 1.15, 1), "#FFB45C", x, y, z, 0, 0, 0, { weight: DOS, mat: "b_lanterne" }); for (const k of [-1, 1]) A.solid(O, new T.CylinderGeometry(.018 * e, .018 * e, .012 * e, 12), "#3A1A1A", x, y + k * .046 * e, z, 0, 0, 0, { weight: DOS }); A.solid(O, new T.CylinderGeometry(.0018, .0018, .05 * e, 5), OR, x, y - .078 * e, z, 0, 0, 0, { weight: DOS, mat: "metal" }); };
      for (const [x, y, z, e] of [[-.33, 1.5, -.2, 1], [.35, 1.42, -.22, 1.1], [-.25, 1.74, -.24, .8], [.27, 1.78, -.22, .85]]) lanterne(x, y, z, e);
      noeud(A, 1.11, .12, "#C83A2A", { tails: 1.5, knot: OR, out: .05 }); pans(A, { ouvert: 74, top: 1.06, len: a => .72 + .12 * (1 - cos(a)) / 2, flare: v => .03 + .14 * v, hue: [[0, "#191530"], [.5, "#3A1C48"], [.78, "#C83A2A"], [.9, "#FF9A3C"], [.9, OR], [1, OR]], V: 20, folds: 9 });
      for (const [x, y, z, r] of [[-.16, .26, .02, .04], [.16, .26, .02, .04]]) fleurTete(A, x, y, z, r, "#FF8A3A", OR, x * 5); for (const i of [-1, 1]) for (let j = 0; j < 2; j++) H(A, new T.CylinderGeometry(.003, .0045, .2, 7), OR, i * (.12 + j * .03), .3 - j * .03, -.06, { rz: i * (-.95 - j * .25), ...M }); collier(A, { y: 1.44, rangs: 1, c: OR, mat: "metal", gem: "#FF8A3A", mg: "b_lanterne" }); } }],
  // Nobi
  ["s1_nobi_menthe", "s1_nobi", "Nobi - Sieste à la menthe", "epic", {
    c: { "#b1a6ed": "#a6ead0", "#8474c7": "#5fb89a", "#b3a6f9": "#9fe8cf", "#7964ad": "#3f9a80", "#ef7ca9": "#ffb08a", "#ffd6df": "#ffe3cf", "#ffd9e2": "#ffe3cf", "#6257c0": "#2f8a72", "#ffb1eb": "#dffff2", "#ffda6e": "#ffc26e" },
    plus(A) { A.strap(A.torso, [[1.47, d(-60)], [1.42, d(-25)], [1.38, d(10)], [1.44, d(60)]], .05, "#FFB08A", { out: .03, th: .012, mat: "satin" }); A.lock([[.06, 1.4, .14], [.075, 1.3, .17], [.07, 1.17, .165]], [.03, .034, .036], "#FFB08A", { flat: .35, weight: () => DOS, mat: "satin", tip: "#FFE3CF" }); for (let j = 0; j < 3; j++) for (const i of [-1, 1]) A.place(A.torso, 1.24 - j * .05, d(13 * i), .024, ball(.0095, 10), "#FFF6E8", V); fleurTete(A, .13, .24, .07, .036, "#FFFFFF", "#FFC26E", .8, 7); } }],
  ["s1_nobi_etoiles", "s1_nobi", "Nobi - Gardien des étoiles", "super", { look: { roughness: .55, metalness: .06 },
    c: { "#b1a6ed": "#27306e", "#8474c7": "#171c48", "#b3a6f9": "#3b468f", "#7964ad": "#f2c04e", "#ef7ca9": "#ffd97a", "#ffd6df": "#ffe9b0", "#ffd9e2": "#f2c04e", "#6257c0": "#c98a1c", "#fff6e8": "#1f2660", "#fff7ed": "#f4f1ff", "#ffb1eb": "#fff0c4", "#ffda6e": "#fff3b8" },
    plus(A) { const C = cape(A, { a0: 90, a1: 270, len: a => 1.02, flare: v => .04 + .24 * v, hue: [[0, "#27306E"], [.5, "#3B3A9A"], [.85, "#7A5FC8"], [.93, "#F0A8D0"], [.93, OR], [1, OR]], V: 24, calf: .7 }); let g = 7; const r = () => (g = g * 16807 % 2147483647) / 2147483647; for (let j = 0; j < 26; j++) C.sew(.12 + .74 * r(), d(100 + 160 * r()), starGeo(.008 + .012 * r(), j % 3 ? 4 : 5, .4, .25), "#FFF3B8", .01, { mat: "b_lune", rot: r() });
      // croissant de lune derrière la tête
      const L = Array.from({ length: 17 }, (_, j) => { const q = mix(-2.35, 2.35, j / 16) + PI * .86; return [sin(q) * .24, .14 + cos(q) * .24, -.19]; }); hl(A, L, [.003, .03, .045, .03, .003], "#FFE79A", { n: 12, m: 52, k0: 1, flat: .5, mat: "b_lune" }); for (const [x, y, e] of [[.2, .36, .03], [.28, .27, .02], [.12, .43, .018]]) H(A, starGeo(e, 5, .48, .3), "#FFF3B8", x, y, -.17, { mat: "b_lune" }); franges(A, OR, "#FFF3B8"); } }],
  // Perline
  ["s1_perline_corail", "s1_perline", "Perline - Lagon corail", "epic", {
    c: { "#088baa": "#ff7a5c", "#6058b3": "#c2413f", "#1b7fab": "#ff8f70", "#72e3df": "#ffc2a0", "#61b5ec": "#ff8a7a", "#9970da": "#ffb48a", "#57d6cb": "#ff9f7f", "#79e6da": "#ffd0b4", "#f4a5da": "#fff0d8", "#75e7d1": "#ffd9b8", "#81e7d3": "#ffe3c8", "#4fc3d9": "#f26a50", "#b0fff5": "#fff6e6", "#f4c7e4": "#fff0d8", "#2866a3": "#b03a38", "#91f5e3": "#ffe3c8" },
    plus(A) { both((s, i) => { for (const [a, L] of [[.5, .12], [.9, .15], [1.3, .11]]) { hl(A, [[i * .15, .2, -.03], [i * (.15 + sin(a) * L * .6), .2 + cos(a) * L * .6, -.04], [i * (.15 + sin(a) * L), .22 + cos(a) * L, -.03]], [.012, .0095, .006], "#FF5F4A", { n: 7, m: 10, k0: 1 }); H(A, ball(.01, 8), "#FFB48A", i * (.15 + sin(a) * L), .22 + cos(a) * L, -.03); } }); A.place(A.torso, 1.09, 0, .03, starGeo(.05, 5, .5, .28), "#FFD27A", V); collier(A, { y: 1.44, rangs: 2, gem: "#FF5F4A" }); } }],
  ["s1_perline_abysses", "s1_perline", "Perline - Reine des abysses", "super", { look: { roughness: .36, metalness: .16 },
    c: { "#088baa": "#0b2b34", "#6058b3": "#0a1a24", "#1b7fab": "#0e333c", "#72e3df": "#1b4a52", "#61b5ec": "#19f0b4", "#9970da": "#123f48", "#57d6cb": "#0f4a4c", "#79e6da": "#17706a", "#f4a5da": "#19f0b4", "#75e7d1": "#2ad8b0", "#81e7d3": "#19f0b4", "#4fc3d9": "#0f5a5c", "#b0fff5": "#b8ffe9", "#f4c7e4": "#0a1a24", "#2866a3": "#0fa884", "#91f5e3": "#123f48" },
    plus(A) { tiare(A, { r: .165, y: .265, n: 9, h: .13, c: "#B8FFE9", gem: "#19F0B4", mat: "b_abysse", mg: "b_abysse", large: 1.25, pente: .03 });
      // nageoires : éventails plissés dans le dos
      for (const i of [-1, 1]) pleats(A, [i * .05, 1.38, -.16], .05, u => .36 + .05 * sin(u * PI * 5), i > 0 ? .35 : -2.1, i > 0 ? 2.1 : -.35, 9, .012, v => v > .9 ? "#19F0B4" : fade(["#0A1A24", "#0F4A4C", "#1FB896"], v), { tilt: -.25, yaw: i * .3 });
      pans(A, { ouvert: 52, top: 1.09, len: a => .62 + .38 * ((1 - cos(a)) / 2) ** 1.4, flare: (v, a) => .03 + .2 * v ** 1.3, hue: [[0, "#0B2B34"], [.45, "#0F5A5C"], [.8, "#1FB896"], [.93, "#B8FFE9"], [1, "#B8FFE9"]], wave: (v, a) => .03 * sin(a * 9), V: 22, folds: 13, depth: .02 }); collier(A, { y: 1.44, rangs: 3, c: "#B8FFE9", mat: "b_abysse", gem: "#19F0B4", mg: "b_abysse" }); flottants(A, [[-.34, 1.62, -.12, .016], [.36, 1.5, -.1, .02], [-.3, 1.3, -.2, .012], [.3, 1.72, -.18, .012]], ball, "#B8FFE9", "b_abysse"); } }],
  // Glutmother
  ["s1_glutmother_grenat", "s1_glutmother", "Glutmother - Grenat", "super", { look: { roughness: .4, metalness: .12 },
    c: { "#29212a": "#7d1127", "#fff9f5": "#1c161d", "#f4ebe9": "#7d1127", "#cb97a6": "#c8324d", "#84233a": "#c8324d", "#ac697b": "#e8d3a2", "#d9c3c8": "#e8d3a2", "#dbcaca": "#c8324d", "#ad2847": "#ff4a63" },
    plus(A) { both((s, i) => { A.strap(A.torso, [[1.235, d(4 * i)], [1.3, d(-3 * i)], [1.36, d(5 * i)], [1.4, d(-2 * i)]], .0055, "#E8D3A2", { out: .012, mat: "metal" }); A.strap(A.leg[s], [[.1, d(40)], [.6, d(40)], [1.1, d(40)], [1.7, d(40)]], .012, "#7D1127", { out: .02, hug: 1 }); for (let j = 0; j < 5; j++) A.band(A.arm[s], 1.15 + j * .16, j % 2 ? "#E8D3A2" : "#7D1127", { w: .016, h: .005, out: .002, mat: j % 2 ? "metal" : "satin" }); });
      for (let j = 0; j < 3; j++) A.strap(A.torso, [[1.05, d(-58 + j * 4)], [1.0 - j * .028, d(-32)], [1.05, d(-6 - j * 4)]], .0045, "#E8D3A2", { out: .03, mat: "metal" }); A.pearls(A.torso, 1.495, 18, .006, "#E8D3A2", { out: .006, mat: "metal" }); A.place(A.torso, 1.478, 0, .016, gemme(.014), "#FF4A63", { mat: "b_grenat", scale: [.8, 1.2, .6] }); pans(A, { ouvert: 118, top: 1.06, len: () => .62, flare: v => .03 + .12 * v, hue: [[0, "#7D1127"], [.9, "#4E0A18"], [.9, "#E8D3A2"], [1, "#E8D3A2"]], V: 14, folds: 7 }); } }],
];

// ---------- Le grand final : Glutmother, haute couture ----------
const IVOIRE = "#FFFAF5", GRENAT = "#A8122F", SANG = "#5E0A1C", ROSEOR = "#F0C9A4";
function couture(A, c) {
  const { skin, hair } = c;
  // pantalon de tailleur ivoire, large et fluide, lampas grenat sur le côté
  legs(A, [[-.1, .01, IVOIRE], [.3, .02], [.8, .026], [1.1, .036], [1.5, .056], [1.95, .078], [1.95, .082, GRENAT], [2.02, .085], [2.1, .088], [2.1, .03], [2.02, .02]], { fold: .004, hang: true, n: 30, mat: "satin" });
  both(s => { const L = A.leg[s]; A.strap(L, [[.06, d(90)], [.5, d(90)], [1, d(90)], [1.5, d(90)], [2.0, d(90)]], .026, GRENAT, { out: .004, m: 34, hug: 1, mat: "satin" }); for (const k of [-9, 9]) A.strap(L, [[.06, d(90 + k)], [.5, d(90 + k)], [1, d(90 + k)], [1.5, d(90 + k * .8)], [2.0, d(90 + k * .7)]], .004, ROSEOR, { out: .006, m: 34, hug: 1, mat: "metal" }); for (let j = 0; j < 9; j++) A.place(L, .16 + j * .21, d(90), .034 + .05 * ss(.8, 1.9, .16 + j * .21), gemme(.0085), ROSEOR, { mat: "metal", scale: [.8, 1.3, .5] }); });
  // bustier noir à baleines, décolleté en cœur, pointe sur la taille
  A.wrap(A.torso, [[.868, .01, IVOIRE], [1.0, .014], [1.05, .012], [1.05, .012, NOIR], [1.12, .01], [1.25, .009], [1.38, .009], [1.395, .007], [1.395, 0, skin], [1.62, 0]], { cap0: true, fold: 0, mat: "satin" });
  arms(A, [[-.2, 0, skin], [.46, 0], [.46, .006, NOIR], [1, .006], [1.5, .005], [2, .004]], { fold: .003, mat: "satin" });
  both((s, i) => {
    A.patch(A.torso, 1.362, d(33 * i), .098, .088, NOIR, { out: .01, th: .009, e: .85, rot: -.4 * i, mat: "satin", n: 32, rim: ROSEOR });
    for (const [a, b, e] of [[10, 16, 7], [30, 31, 20], [54, 50, 40], [82, 78, 72]]) A.strap(A.torso, [[1.33, d(a * i)], [1.2, d(b * i)], [1.06, d(e * i)]], .0055, GRENAT, { out: .012, mat: "satin" });
    // laçage d'or au milieu
    for (let j = 0; j < 5; j++) A.strap(A.torso, [[1.1 + j * .04, d(-4.5 * i)], [1.12 + j * .04, d(4.5 * i)]], .004, ROSEOR, { out: .017, mat: "metal" });
    // longs gants d'opéra : bord d'or, bagues, chaînes de main
    const B = A.arm[s]; A.band(B, .47, ROSEOR, { w: .014, h: .006, out: .006, mat: "metal" }); A.band(B, .53, GRENAT, { w: .02, h: .005, out: .006, mat: "satin" }); A.band(B, 1.8, ROSEOR, { w: .03, h: .006, out: .005, mat: "metal" }); A.pearls(B, 1.7, 12, .0055, GRENAT, { out: .006 });
  });
  A.band(A.torso, 1.062, ROSEOR, { w: .02, h: .007, out: .016, mat: "metal" }); A.place(A.torso, 1.062, 0, .03, gemme(.026), GRENAT, { mat: "b_grenat", scale: [.9, 1.3, .5] });
  // sur-jupe à traîne : ouverte devant, ivoire au dos, doublure grenat qui s'ourle au sol
  const Q = cloth(A, { top: 1.075, a0: d(66), a1: d(294), len: a => mix(.7, 1.055, ss(.25, 1, (1 - cos(a)) / 2)), out: .024, flare: (v, a) => .03 + (.1 + .25 * ((1 - cos(a)) / 2) ** 1.6) * v ** 1.25, folds: 11, depth: .024, U: 104, hue: [[0, IVOIRE], [.5, "#FBE6E2"], [.72, "#D8596B"], [.86, GRENAT], [.95, SANG], [.95, ROSEOR], [1, ROSEOR]], V: 30, calf: .8 });
  Q.frill(() => .0, .17, .085, 17, .013, [[0, IVOIRE], [.8, "#FBE6E2"], [.8, GRENAT], [1, GRENAT]], { nv: 6 });
  // rinceaux brodés et cristaux sur la traîne
  let g = 11; const r = () => (g = g * 16807 % 2147483647) / 2147483647; for (let j = 0; j < 44; j++) { const v = .3 + .62 * r() ** .7, a = d(82 + 196 * r()); Q.sew(v, a, j % 4 ? gemme(.004 + .006 * r()) : starGeo(.016 + .01 * r(), 4, .3, .3), v > .7 ? ROSEOR : GRENAT, .01, { mat: j % 4 ? "metal" : "shiny", rot: r() * 2 }); }
  // grand col sculpté, asymétrique, en éventail grenat
  const col = (i, R, rise, y0, a0, a1) => A.solid(O, sheet((u, v) => { const a = mix(a0, a1, u), f = cos(u * 11 * TAU), k = sin(PI * Math.min(1, u * .9 + .1)) ** .6, e = mix(.1, R, v) * (1 + .03 * f * v); return [i * sin(a) * e, y0 + rise * v * k * (1 + .18 * v) + .012 * f * v, -.045 - cos(a) * e * .78 - .03 * v]; }, 66, 10, { th: .005, tint: (u, v) => v > .93 ? ROSEOR : shade(fade([NOIR, SANG, GRENAT, "#E0405A"], v), .86 + .14 * cos(u * 11 * TAU)) }), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: DOS, mat: "satin" });
  col(1, .33, .24, 1.415, -.15, 1.75); col(-1, .25, .15, 1.415, -.15, 1.6);
  // roses de soie à l'épaule et à la hanche
  rose(A, A.torso, 1.405, d(64), .058, "#C8243F", SANG, .03); rose(A, A.torso, 1.435, d(38), .034, "#E0405A", GRENAT, .022); rose(A, A.torso, 1.05, d(-62), .05, "#C8243F", SANG, .034); rose(A, A.torso, 1.015, d(-44), .03, "#E0405A", GRENAT, .03);
  // ras-du-cou, trois chaînes, goutte de grenat
  A.band(A.torso, 1.512, NOIR, { w: .024, h: .005, out: .003, mat: "satin" }); A.pearls(A.torso, 1.512, 20, .0048, ROSEOR, { out: .008, mat: "metal" }); A.place(A.torso, 1.498, 0, .014, gemme(.015), GRENAT, { mat: "b_grenat", scale: [.8, 1.4, .6] });
  for (let k = 0; k < 3; k++) A.pearls(A.torso, 0, 19 + k * 4, .0038, ROSEOR, { from: d(-46 - k * 6), to: d(46 + k * 6), out: .003, mat: "metal", drop: t => 1.47 - k * .006 - (.022 + k * .017) * sin(t * PI) });
  // chevelure : mêmes mèches, pointes trempées dans le grenat
  A.mane(hair, { r: .163, len: .2, strands: 11, open: 1.3, depth: .017, flare: .036, tip: "#C8243F" });
  // diadème d'épines posé de travers, longues boucles d'oreilles
  const T0 = (t, y = 0) => [sin(t) * .176, .262 + y + .035 * bell(t, .6) - .03 * sin(t), cos(t) * .15 - .012]; hl(A, Array.from({ length: 17 }, (_, j) => T0(mix(-1.5, 1.5, j / 16))), [.004, .0075, .004], ROSEOR, { n: 8, m: 44, k0: 1, mat: "metal" });
  for (let j = 0; j < 11; j++) { const t = mix(-1.35, 1.35, j / 10), L = (j % 2 ? .06 : .105) * (.55 + .6 * bell(t, .7)), p = T0(t); H(A, pique(.008, L, 5), j % 2 ? ROSEOR : GRENAT, p[0] * 1.03, p[1] + L / 2, p[2] * 1.03, { rz: -t * .4, mat: j % 2 ? "metal" : "b_grenat" }); } H(A, gemme(.021), GRENAT, 0, .305, .145, { mat: "b_grenat", scale: [.8, 1.3, .6] });
  both((s, i) => { H(A, ring(.019, .0026, 20), ROSEOR, i * .178, .05, .012, { ry: PI / 2 * i, mat: "metal" }); for (let j = 0; j < 4; j++) H(A, gemme(.007 + .0026 * j), j % 2 ? ROSEOR : GRENAT, i * .18, .018 - j * .027, .012, { mat: j % 2 ? "metal" : "b_grenat", scale: [.8, 1.4, .8] }); });
  // talons grenat
  A.shoes({ c: GRENAT, sole: NOIR, trim: ROSEOR, toe: SANG, size: .94, high: .046, heel: .016, wide: .95, mat: "satin" });
}
LISTE.push(["s1_glutmother_couture", "s1_glutmother", "Glutmother - Haute Couture", "super", { seul: true, longue: true, nails: "#F0C9A4", c: { "#dbcaca": "#d8415a", "#ac697b": "#f0c9a4", "#ad2847": "#e0203f", "#502439": "#3a1420" }, coupe: couture }]);

const RAR = { epic: "#ffa040", super: "#ffe600" }, PAR_ID = new Map(LISTE.map(x => [x[0], x]));
export const estLongue = id => !!PAR_ID.get(id)?.[4].longue;
/** Fiches des modèles : celles des tenues d'origine, plus la table des couleurs. */
export const bonusModeles = FICHES => Object.fromEntries(LISTE.map(([id, base, , , o]) => [id, { ...FICHES[base], sugar: base, teinte: o.c }]));
/** Coupes : celle de la tenue d'origine, puis les pièces en plus. */
export const bonusCoupes = COUPES => Object.fromEntries(LISTE.map(([id, base, , , o]) => { const D = COUPES[base]; return [id, { ...D, nails: o.nails || (D.nails && o.c[D.nails]) || D.nails, look: o.look || D.look, make(A, c, m) { if (o.seul) o.coupe(A, c, m); else { D.make(A, c, m); o.plus?.(A, c, m); } } }]; }));
const vive = c => Object.values(c).filter(x => x !== "#ffffff").slice(0, 3);
export const BONUS_SKINS = LISTE.map(([id, base, name, rar, o]) => ({ id, name, rar: RAR[rar], pass: true, model: id, season: 1, attitude: base, variantOf: base, cols: o.seul ? ["#a8122f", "#fffaf5", "#17141f"] : vive(o.c) }));
