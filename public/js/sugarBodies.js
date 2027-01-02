// Corps de la Saison 1 : chaque tenue est décrite en quelques lignes avec l'Atelier (body.js).
// La tête, le visage et la coiffure restent dans candySky.js / sugarStudio.js ; tout le reste (buste, bras, jambes, mains,
// chaussures, jupes, ceintures, cols) est cousu ici, d'un seul tenant et posé sur la surface du corps.
// Repères : buste en mètres (taille vers 1,12, épaules 1,42, cou 1,50) ; membres de 0 à 1 (haut) puis 1 à 2 (bas).
// Angle 0 = devant, 90° = côté extérieur (buste : gauche du personnage), 180° = derrière.
import * as T from "three";
import { teinte, Atelier, RAD, TAU, fitBody, starGeo, shade } from "./body.js";
import { OLD } from "./oldBodies.js";
import { TENUES } from "./sugarAtelierTenues.js";
import { COUTURE } from "./sugarCouture.js";
import { DEFILE } from "./sugarDefile.js";
import { PARADE } from "./sugarParade.js";
import { V3_COUPES } from "./vague3/tenues.js";
import { IDEES_COUPES } from "./idees/tenue.js";
import { bonusCoupes } from "./bonus/styles.js";

const CREAM = "#fff7ed", SNOW = "#fffaff", ROSE = "#ff689e", GOLD = "#ffc867", INK = "#2c1d39", MINT = "#75e7d1";
const d = x => x * RAD, both = f => { f("Left", 1); f("Right", -1); };
const disc = (r, h) => new T.CylinderGeometry(r, r * 1.04, h, 22).rotateX(Math.PI / 2), ball = (r, n = 12) => new T.SphereGeometry(r, n, Math.max(6, n * .7 | 0));

// ---------- Morceaux communs ----------
/** Jambes d'une même coupe. keys : clés de A.wrap. */
const legs = (A, keys, o) => both(s => A.wrap(A.leg[s], keys, o)), arms = (A, keys, o) => both(s => A.wrap(A.arm[s], keys, o));
/** Bas du corps + haut, d'un seul tenant : pantalon jusqu'à la taille, puis le haut qui le recouvre, puis la peau du cou. */
const body = (A, { pants, top, skin, waist = 1.075, hem = waist - .02, neck = 1.492, tight = .007, loose = .013, belly = loose }) => A.wrap(A.torso, [[.868, .004, pants], [.93, tight], [hem, tight], [hem, loose + .006, top], [hem + .035, loose + .004], [1.12, belly], [1.25, loose], [1.44, .009], [neck, .008], [neck, 0, skin], [1.62, 0]], { cap0: true });
const flower = (A, S, u, a, r, c, heart, out = .012) => { const P = A.pin(S, u, a, out); for (let j = 0; j < 5; j++) { const t = j * TAU / 5, x = Math.sin(t) * r * .58, y = Math.cos(t) * r * .58, M = new T.Matrix4().makeBasis(P.x, P.up, P.n).multiply(new T.Matrix4().makeRotationZ(-t)), e = new T.Euler().setFromRotationMatrix(M); A.solid(P.p, ball(1, 10), c, P.x.x * x + P.up.x * y, P.x.y * x + P.up.y * y, P.x.z * x + P.up.z * y, e.x, e.y, e.z, { scale: [r * .4, r * .56, r * .2], weight: P.w }); } A.place(S, u, a, out + r * .12, ball(r * .27, 9), heart); };
const spark = (A, S, u, a, r, c, out = .008, o = {}) => A.place(S, u, a, out, starGeo(r, 4, .38, .26), c, { mat: "shiny", ...o });
const star = (A, S, u, a, r, c, out = .008, o = {}) => A.place(S, u, a, out, starGeo(r, 5, .5, .3), c, { mat: "shiny", ...o });
/** Ceinture : bande, passepoils et boucle. */
const belt = (A, y, c, { w = .034, h = .006, out = .012, buckle = null, bw = .046, bh = .04 } = {}) => { A.band(A.torso, y, c, { w, h, out }); if (buckle) { A.patch(A.torso, y, 0, bw, bh, buckle, { out: out + h, th: .007, e: .4, mat: "metal", n: 20 }); A.patch(A.torso, y, 0, bw * .55, bh * .5, shade(c, .7), { out: out + h + .0062, th: .002, e: .4, n: 16 }); } };
/** Queue souple derrière le bassin. pts relatifs au bas du dos. */
const tail = (A, pts, w, c, o) => A.lock(pts.map(p => [p[0], .985 + p[1], -.115 + p[2]]), w, c, { bone: "Hips", n: 14, m: 30, face: [0, 1, 0], k0: .8, ...o });
const pouch = (A, S, u, a, w, h, c, flap, btn, out = .014) => { A.patch(S, u, a, w, h, c, { out, th: .02, e: .3 }); const up = S.name === "torso" ? h * .27 : -h * .27 / (u <= 1 ? S.L1 : S.L2); A.patch(S, u + up, a, w * 1.08, h * .5, flap, { out: out + .012, th: .012, e: .32 }); if (btn) A.place(S, u + up * .45, a, out + .026, ball(.007, 8), btn, { mat: "metal" }); };

// ---------- Tenues ----------
const DRESS = {
  s1_yumi: { morph: "ado", nails: "#ff5c98", make(A, M) {
    const { coat, skin, hair } = M, berry = "#d72772", peach = "#ffb3d6", tights = "#ffecf3";
    legs(A, [[-.1, .008, "#ec559d"], [.22, .008], [.22, .002, tights], [1.08, .002], [1.3, .002], [1.3, .009, SNOW], [1.42, .008], [1.7, .006], [2.02, .008]]);
    body(A, { pants: tights, top: coat, skin, waist: 1.07, neck: 1.478, loose: .009 });
    arms(A, [[-.2, .008, coat], [.0, .012], [.18, .021], [.36, .02], [.44, .009], [.47, .008, peach], [.53, .008], [.53, 0, skin], [1.4, 0], [2, 0]], { fold: .003 });
    both((s, i) => { A.band(A.arm[s], .5, berry, { w: .02, h: .004, out: .009 }); A.band(A.arm[s], 1.84, berry, { w: .024, h: .006 }); A.pearls(A.arm[s], 1.92, 12, .0068, CREAM); A.pearls(A.arm[s], 1.76, 12, .0068, CREAM);
      A.band(A.leg[s], 1.3, peach, { w: .03, h: .007, out: .006, waves: 14 }); A.bow(A.leg[s], 1.31, d(20), .021, berry, { out: .014 });
      A.strap(A.torso, [[1.475, d(150 * i)], [1.455, d(95 * i)], [1.41, d(46 * i)], [1.35, d(19 * i)], [1.318, d(5 * i)]], .034, berry, { out: .012 }); A.strap(A.torso, [[1.47, d(150 * i)], [1.45, d(95 * i)], [1.404, d(47 * i)], [1.346, d(20 * i)], [1.32, d(8 * i)]], .006, SNOW, { out: .017, th: .002 }); });
    A.patch(A.torso, 1.408, d(180), .215, .115, berry, { out: .011, th: .004, e: .3, n: 36 }); A.patch(A.torso, 1.41, d(180), .195, .096, SNOW, { out: .0145, th: .0025, e: .3, n: 36 }); A.patch(A.torso, 1.412, d(180), .183, .084, berry, { out: .0165, th: .0025, e: .3, n: 36 });
    A.mane(hair, { r: .163, len: .1, strands: 9, open: 1.5, tip: peach });
    A.skirt({ top: 1.085, len: .27, flare: .095, pleats: 16, c: "#ec559d", edge: SNOW, alt: "#f783b8", out: .016 }); belt(A, 1.082, berry, { w: .04, h: .007, out: .016 }); A.pearls(A.torso, 1.082, 22, .005, SNOW, { out: .023 });
    A.bow(A.torso, 1.318, 0, .052, berry, { out: .02, tails: 1.6 }); star(A, A.torso, 1.318, 0, .021, GOLD, .042); A.bow(A.torso, 1.082, d(-38), .036, peach, { out: .026, tails: 1.8 });
    A.shoes({ c: SNOW, sole: "#ff8fbb", trim: SNOW, toe: peach, laces: berry, size: .92, high: .03, wide: .95 });
    both((s, i) => { A.lock([[.12 * i, .2, -.05], [.185 * i, .222, -.055], [.232 * i, .15, -.06], [.236 * i, .05, -.07], [.206 * i, -.045, -.078], [.226 * i, -.13, -.072], [.262 * i, -.172, -.05]], [.03, .064, .072, .066, .052, .032, .003], hair, { rel: "Head", n: 16, m: 34, flat: .9, tip: peach });
      A.lock([[.16 * i, .2, -.02], [.215 * i, .16, -.012], [.258 * i, .05, -.03], [.232 * i, -.05, -.034], [.252 * i, -.115, -.022]], [.014, .03, .03, .022, .002], peach, { rel: "Head", n: 10, m: 22 }); });
  } },
  s1_glutmother: { morph: "femme", nails: "#7c1f35", spec: { bust: .021, shoulder: 16.9 }, make(A, M) { cargo(A, M, false); } },
  s1_glutmother_eclipse: { morph: "femme", nails: "#25dbeb", spec: { bust: .021, shoulder: 16.9 }, make(A, M) { cargo(A, M, true); } },
  s1_neko: { morph: "fin", spec: { hand: "normal", shoulder: 17.4 }, nails: "#53f1e1", make(A, M) {
    const { coat, pants, trim, shoe, skin } = M, dark = shade(coat, .8);
    legs(A, [[-.1, .008, pants], [.3, .013], [.9, .011], [1.3, .009], [1.5, .009], [1.5, .012, shoe], [1.75, .011], [2.02, .011]]);
    body(A, { pants, top: coat, skin, waist: 1.035, loose: .02, neck: 1.488 }); arms(A, [[-.2, .012, coat], [.1, .018], [.8, .022], [1.3, .02], [1.62, .019], [1.72, .013, "#e06fa5"], [1.86, .013], [1.88, .013], [1.88, .002, "#e06fa5"], [2, .001]], { fold: .004 });
    A.band(A.torso, 1.035, dark, { w: .04, h: .008, out: .02 }); both((s, i) => {
      A.band(A.arm[s], 1.79, "#e06fa5", { w: .046, h: .007, out: .013 }); A.band(A.arm[s], 1.66, trim, { w: .01, h: .004, out: .019 });
      A.strap(A.leg[s], [[.02, d(88)], [.5, d(90)], [1, d(90)], [1.44, d(90)]], .016, trim, { out: .012, th: .004 }); for (let j = 0; j < 3; j++) A.band(A.leg[s], 1.58 + j * .08, j % 2 ? ROSE : trim, { w: .013, h: .004, out: .011 });
      A.strap(A.torso, [[1.45, d(24 * i)], [1.4, d(21 * i)], [1.325, d(23 * i)]], .008, trim, { out: .022, th: .006 }); A.place(A.torso, 1.32, d(23 * i), .028, ball(.0095, 9), ROSE, { mat: "shiny" }); });
    A.collar(coat, { y: 1.462, rx: .098, rz: .083, r: .034, tilt: .34, flat: .85 }); A.collar(dark, { y: 1.497, rx: .082, rz: .07, r: .016, tilt: .34 });
    A.lock([[-.115, 1.475, -.09], [-.085, 1.425, -.15], [0, 1.395, -.175], [.085, 1.425, -.15], [.115, 1.475, -.09]], [.028, .062, .08, .062, .028], coat, { bone: "Spine2", flat: .42, face: [0, 0, 1], n: 14, k0: 1 });
    A.mane(M.hair, { r: .166, len: .13, strands: 9, open: 1.35, tip: "#5b3a86" });
    A.patch(A.torso, 1.13, 0, .205, .105, "#5d4ab2", { out: .021, th: .01, e: .3, rim: trim }); spark(A, A.torso, 1.13, 0, .034, trim, .035);
    A.strap(A.torso, [[1.42, d(180)], [1.3, d(180)], [1.12, d(180)]], .012, trim, { out: .021, th: .004 });
    tail(A, [[0, 0, .03], [0, -.02, -.07], [.03, -.1, -.17], [.08, -.18, -.25], [.13, -.16, -.34], [.14, -.06, -.39], [.11, .02, -.4]], [.026, .03, .031, .031, .031, .03, .02], coat, { tip: ROSE });
    A.shoes({ c: shoe, sole: trim, trim: ROSE, toe: "#5d4ab2", laces: trim, size: 1, high: .028 });
  } },
  s1_sakura: { morph: "ado", nails: "#e8447a", make(A, M) {
    const { coat, pants, trim, shoe, skin } = M, plum = "#632654", blush = "#ffadbf";
    legs(A, [[-.1, .005, pants], [.95, .006], [1.12, .006], [1.12, .003, CREAM], [1.6, .003], [2.02, .004]]);
    body(A, { pants, top: coat, skin, waist: 1.07, neck: 1.47, loose: .011 });
    arms(A, [[-.2, .01, coat], [.2, .015], [.9, .02], [1.2, .035], [1.62, .056], [1.62, .0, skin], [2, 0]], { fold: .003, hang: true });
    both((s, i) => { A.band(A.arm[s], 1.6, trim, { w: .02, h: .004, out: .054 }); flower(A, A.arm[s], 1.36, d(60), .024, blush, GOLD, .044);
      A.strap(A.torso, [[1.48, d(155 * i)], [1.462, d(100 * i)], [1.42, d(52 * i)], [1.34, d(i > 0 ? 12 : 22)], [1.235, d(i > 0 ? -34 : 34)]], .036, SNOW, { out: .012 + (i > 0 ? .003 : 0) }); A.strap(A.torso, [[1.46, d(150 * i)], [1.44, d(100 * i)], [1.398, d(56 * i)], [1.318, d(i > 0 ? 20 : 29)], [1.225, d(i > 0 ? -24 : 42)]], .008, ROSE, { out: .013 }); });
    A.mane(M.hair, { r: .164, len: .11, strands: 11, open: 1.4, depth: .007, tip: "#7a3358" });
    A.skirt({ top: 1.09, len: .29, flare: .085, pleats: 14, c: "#791d48", edge: "#ffc6d2", alt: "#8d2a58", out: .016 });
    A.band(A.torso, 1.145, plum, { w: .125, h: .012, out: .012 }); A.band(A.torso, 1.145, trim, { w: .022, h: .005, out: .023 }); flower(A, A.torso, 1.145, 0, .036, ROSE, GOLD, .032);
    A.bow(A.torso, 1.15, d(180), .085, trim, { out: .034, tails: 2.6, open: .42, knot: plum }); A.shoes({ c: shoe, sole: "#fff1d8", trim: "#c23b62", toe: SNOW, laces: "#c23b62", size: .93, wide: .95 }); both(s => A.band(A.leg[s], 1.16, "#f2a9ba", { w: .02, h: .004, out: .004 }));
  } },
  s1_tapioca: { morph: "ado", nails: false, spec: { waist: 1.2, hips: 1.02, depth: 1.1, hand: "normal", thigh: .95 }, make(A, M) {
    const { coat, pants, trim, shoe, skin, hair, glove } = M, straps = "#814639";
    legs(A, [[-.1, .01, pants], [.4, .016], [1.05, .014], [1.3, .013], [1.3, .016, MINT], [1.42, .016], [1.42, .011, shoe], [2.02, .012]]);
    A.wrap(A.torso, [[.868, .006, pants], [.95, .012], [1.13, .014], [1.13, .013, coat], [1.3, .016], [1.44, .011], [1.485, .01], [1.485, 0, skin], [1.62, 0]], { cap0: true });
    arms(A, [[-.2, .011, coat], [.3, .02], [.62, .021], [.66, .012, CREAM], [.76, .012], [.78, .014, coat], [1.3, .018], [1.78, .016], [1.78, 0, glove], [2, 0]], { fold: .003 }); both(s => { A.band(A.arm[s], .7, CREAM, { w: .04, h: .01, out: .012 }); A.band(A.arm[s], 1.76, CREAM, { w: .034, h: .009, out: .014, waves: 12 }); A.band(A.leg[s], 1.36, MINT, { w: .05, h: .006, out: .015 }); });
    A.band(A.torso, 1.13, straps, { w: .03, h: .006, out: .013 }); A.patch(A.torso, 1.235, 0, .2, .2, straps, { out: .014, th: .008, e: .35 }); pouch(A, A.torso, 1.0, 0, .2, .13, straps, shade(straps, 1.18), GOLD, .012);
    A.patch(A.torso, 1.245, 0, .125, .09, MINT, { out: .021, th: .005, e: .4, rim: CREAM }); for (let j = 0; j < 5; j++) A.place(A.torso, 1.228 + (j % 2) * .024, d((j - 2) * 9), .026, ball(.0095, 10), INK, { mat: "shiny" });
    both((s, i) => { A.strap(A.torso, [[1.325, d(38 * i)], [1.4, d(37 * i)], [1.47, d(62 * i)], [1.47, d(125 * i)], [1.38, d(155 * i)], [1.14, d(164 * i)]], .03, trim, { out: .013 }); A.place(A.torso, 1.325, d(38 * i), .019, ball(.011, 10), GOLD, { mat: "metal" }); });
    A.collar(CREAM, { y: 1.485, rx: .082, rz: .072, r: .026, tilt: .22, bumps: 13 }); A.bow(A.torso, 1.418, 0, .04, "#683248", { out: .034 }); tail(A, [[0, 0, .02], [0, .012, -.03], [0, .02, -.06]], [.02, .044, .012], hair, {});
    A.shoes({ c: shoe, sole: "#f4d9a6", trim, toe: "#8d5140", laces: CREAM, size: .95, wide: 1.06, high: .03 });
  } },
  s1_nobi: { morph: "ado", spec: { hand: "paw", waist: 1.14, handSize: .92, thigh: .95 }, nails: false, make(A, M) {
    const { coat, pants, trim, shoe, skin, glove } = M;
    legs(A, [[-.1, .011, pants], [.4, .017], [1.0, .015], [1.28, .013], [1.28, .012, shoe], [1.6, .012], [2.02, .013]]);
    body(A, { pants, top: coat, skin, waist: 1.03, neck: 1.49, loose: .018 });
    arms(A, [[-.2, .012, coat], [.12, .02], [.22, .014, CREAM], [.62, .016], [.68, .017, coat], [1.2, .021], [1.7, .02], [1.7, .003, glove], [2, .002]], { fold: .003 });
    A.band(A.torso, 1.028, shade(coat, .86), { w: .038, h: .007, out: .018 }); both(s => { A.band(A.arm[s], .2, SNOW, { w: .03, h: .012, out: .014, waves: 11 }); A.band(A.arm[s], .65, SNOW, { w: .03, h: .012, out: .014, waves: 11 }); A.band(A.arm[s], 1.72, CREAM, { w: .045, h: .014, out: .014, waves: 11 }); A.band(A.leg[s], 1.28, CREAM, { w: .05, h: .017, out: .01, waves: 13 }); A.lock([[0, -.005, .088], [0, .002, .1]].map(p => { const f = A.at(s + "Foot"), t = A.at(s + "ToeBase"), k = p[2] / Math.hypot(t.x - f.x, t.z - f.z); return [f.x + (t.x - f.x) * k, f.y - .03 + p[1], f.z + (t.z - f.z) * k]; }), [.028, .022], SNOW, { bone: s + "Foot", n: 12 }); });
    A.collar(CREAM, { y: 1.48, rx: .088, rz: .076, r: .031, tilt: .22, bumps: 12 }); A.patch(A.torso, 1.14, 0, .205, .105, "#7964ad", { out: .02, th: .009, e: .35, rim: CREAM }); for (let j = 0; j < 3; j++) star(A, A.torso, 1.147 - j * .008, d((j - 1) * 24), .019, trim, .032);
    A.lock([[0, 1.03, -.12], [0, 1.036, -.16], [0, 1.04, -.2]], [.05, .066, .03], SNOW, { bone: "Hips", n: 16 }); A.shoes({ c: shoe, sole: "#ffd9e2", trim: "#ffd9e2", size: .95, wide: 1.1, high: .03 });
  } },
  s1_perline: { morph: "femme", nails: "#f4a5da", spec: { bust: .022 }, make(A, M) {
    const { coat, pants, trim, shoe, skin } = M, lilac = "#9970da";
    legs(A, [[-.1, .003, pants], [.6, .004], [1.22, .004], [1.22, .011, shoe], [1.5, .01], [2.02, .01]]);
    body(A, { pants, top: coat, skin, waist: 1.08, neck: 1.462, loose: .008 });
    arms(A, [[-.2, .009, lilac], [.08, .026], [.3, .032], [.46, .02], [.52, .006, coat], [1.2, .006], [1.8, .006], [1.8, 0, skin], [2, 0]], { fold: .003 });
    both((s, i) => { A.band(A.arm[s], .5, trim, { w: .016, h: .005, out: .008 }); A.pearls(A.arm[s], 1.83, 12, .0082, SNOW, { out: .003 }); A.band(A.leg[s], 1.22, trim, { w: .02, h: .005, out: .009 });
      for (let j = 0; j < 3; j++) { const P = A.pin(A.leg[s], 1.36 + j * .12, d(95), .006), k = .07 - j * .012; A.lock([P.p.toArray(), P.p.clone().addScaledVector(P.n, k * .55).addScaledVector(P.up, k * .35).toArray(), P.p.clone().addScaledVector(P.n, k).addScaledVector(P.up, k * .9).toArray()], [.022, .02, .002], "#81e7d3", { weight: () => P.w, flat: .28, face: [0, 0, 1], tip: "#4fc3d9" }); } });
    A.mane(M.hair, { r: .168, len: .15, strands: 10, open: 1.45, tip: "#61b5ec" });
    A.skirt({ top: 1.095, len: .25, flare: .115, pleats: 18, c: "#57d6cb", edge: trim, alt: "#79e6da", out: .014, wave: .012 }); belt(A, 1.09, trim, { w: .03, out: .013 }); spark(A, A.torso, 1.09, d(0), .03, GOLD, .026);
    A.pearls(A.torso, 0, 13, .0095, CREAM, { from: d(-62), to: d(62), out: .009, drop: t => 1.4 - .055 * Math.sin(t * Math.PI) }); A.place(A.torso, 1.318, 0, .02, ball(.018, 14), "#b0fff5", { mat: "shiny", scale: [.9, 1.5, .7] }); spark(A, A.torso, 1.272, 0, .022, trim, .018);
    A.shoes({ c: shoe, sole: "#f4c7e4", trim: "#81e7d3", toe: "#57d6cb", laces: SNOW, size: .93, wide: .95 });
    both((s, i) => { for (const [c, z, k, h] of [[M.hair, 0, 1, 0], ["#61b5ec", -.022, .82, Math.PI]]) A.lock(Array.from({ length: 11 }, (_, j) => { const t = j / 10, q = t * 9.2 + h; return [i * (.165 + .012 * Math.sin(q) - .012 * t), .16 - .4 * t, -.055 - .1 * t + z * .5 + .014 * Math.cos(q)]; }), [.026, .036, .034, .03, .024, .004].map(x => x * k), c, { rel: "Head", n: 10, m: 40 }); });
  } },
  s1_alizee: { morph: "femme", glove: true, spec: { bust: .02, arm: .88, fore: .9, thigh: .95 }, make(A, M) {
    const { coat, pants, trim, shoe, skin } = M, leather = "#673b33", fur = "#ffdda9";
    legs(A, [[-.1, .008, pants], [.3, .017], [.85, .015], [1.24, .008], [1.24, .013, shoe], [1.5, .011], [2.02, .012]]);
    body(A, { pants, top: coat, skin, waist: 1.05, neck: 1.49, loose: .017 }); arms(A, [[-.2, .012, coat], [.15, .018], [.5, .018], [.52, .016, "#17304e"], [.72, .016], [.74, .018, coat], [1.2, .019], [1.6, .015], [1.6, .016, leather], [1.8, .013], [1.98, .008], [2, .004]], { fold: .003 });
    A.band(A.torso, 1.05, shade(coat, .8), { w: .046, h: .007, out: .017 }); belt(A, 1.012, leather, { out: .008, buckle: GOLD });
    both((s, i) => { A.band(A.arm[s], 1.61, GOLD, { w: .012, h: .005, out: .015 }); A.band(A.leg[s], 1.25, leather, { w: .05, h: .006, out: .012 }); A.band(A.leg[s], 1.36, GOLD, { w: .011, h: .004, out: .011 }); A.strap(A.torso, [[1.075, d(30 * i)], [1.25, d(33 * i)], [1.4, d(35 * i)], [1.47, d(64 * i)], [1.47, d(118 * i)], [1.36, d(152 * i)], [1.08, d(168 * i)]], .026, leather, { out: .018 }); A.patch(A.torso, 1.33, d(34 * i), .04, .034, GOLD, { out: .023, th: .005, mat: "metal", n: 18 }); });
    A.strap(A.torso, [[1.07, 0], [1.25, 0], [1.43, 0]], .007, GOLD, { out: .017, th: .004, mat: "metal" }); A.collar(fur, { y: 1.468, rx: .092, rz: .08, r: .033, tilt: .24, bumps: 14 }); A.collar("#f25a56", { y: 1.505, rx: .066, rz: .062, r: .026, tilt: .22 });
    A.lock([[-.03, 1.49, -.12], [-.14, 1.485, -.19], [-.25, 1.5, -.25], [-.35, 1.545, -.33]], [.022, .034, .04, .046], "#f25a56", { bone: "Spine2", flat: .28, face: [0, 1, .4] }); A.lock([[-.01, 1.48, -.12], [-.08, 1.41, -.18], [-.17, 1.36, -.235], [-.27, 1.35, -.29]], [.02, .032, .038, .042], "#d6454a", { bone: "Spine2", flat: .28, face: [0, .8, .6] });
    A.patch(A.torso, 1.35, d(-58), .046, .046, GOLD, { out: .017, th: .006, e: 1, mat: "metal" }); spark(A, A.torso, 1.35, d(-58), .018, trim, .026); A.shoes({ c: shoe, sole: "#3b2a2c", trim, toe: leather, laces: CREAM, size: .97 });
  } },
  s1_sorbet: { morph: "fin", spec: { hand: "paw", handSize: .95 }, nails: false, make(A, M) {
    const { coat, pants, trim, shoe, skin, glove } = M;
    legs(A, [[-.1, .009, pants], [.4, .017], [1.0, .014], [1.36, .01], [1.36, .014, "#4487a2"], [1.52, .013], [1.52, .011, shoe], [2.02, .012]]);
    body(A, { pants, top: coat, skin, waist: 1.04, neck: 1.49, loose: .018 }); arms(A, [[-.2, .012, SNOW], [.1, .024], [.34, .024], [.4, .018, trim], [.52, .018], [.54, .017, coat], [1.2, .02], [1.6, .017], [1.6, .016, "#4487a2"], [1.78, .015], [1.78, .004, glove], [2, .002]], { fold: .003 });
    A.band(A.torso, 1.04, shade(coat, .84), { w: .044, h: .007, out: .018 }); both(s => { A.band(A.arm[s], 1.59, trim, { w: .013, h: .005, out: .016 }); A.band(A.leg[s], 1.35, trim, { w: .014, h: .005, out: .013 }); A.band(A.arm[s], 1.8, SNOW, { w: .04, h: .014, out: .008, waves: 11 }); });
    A.collar(SNOW, { y: 1.465, rx: .098, rz: .084, r: .034, tilt: .24, bumps: 13 }); A.collar(trim, { y: 1.508, rx: .068, rz: .064, r: .022, tilt: .2 }); spark(A, A.torso, 1.335, 0, .038, "#ffe883", .024); A.strap(A.torso, [[1.06, 0], [1.2, 0], [1.42, 0]], .008, SNOW, { out: .018, th: .004 });
    tail(A, [[0, 0, .02], [.03, -.06, -.1], [.12, -.13, -.21], [.25, -.11, -.29], [.34, .01, -.31], [.35, .15, -.27], [.31, .24, -.22]], [.03, .055, .078, .086, .078, .052, .004], coat, { tip: "#fff7e9", n: 18, m: 40 }); tail(A, [[.27, -.1, -.295], [.315, -.045, -.31], [.342, .02, -.31]], [.0925, .0915, .087], trim, { n: 18, m: 8, k0: 1 });
    A.shoes({ c: shoe, sole: trim, trim: SNOW, toe: "#5f5c91", laces: SNOW });
  } },
  s1_cirrus: { morph: "femme", nails: "#ffd76e", spec: { bust: .032 }, make(A, M) {
    const { coat, pants, trim, shoe, skin } = M, blush = "#fbb6d8", mauve = "#ef88b8";
    legs(A, [[-.1, .004, pants], [.95, .005], [1.18, .005], [1.18, .012, shoe], [1.5, .01], [2.02, .01]]);
    body(A, { pants, top: coat, skin, waist: 1.06, neck: 1.445, loose: .008 }); arms(A, [[-.2, .012, SNOW], [.02, .036], [.26, .042], [.46, .024], [.52, .004], [.52, 0, skin], [1.24, 0], [1.24, .006, "#ffdfed"], [1.9, .004], [2, .003]], { fold: .004 });
    both((s, i) => { A.band(A.arm[s], .52, trim, { w: .02, h: .007, out: .003, mat: "metal" }); A.band(A.arm[s], 1.25, trim, { w: .014, h: .006, out: .005, mat: "metal" }); A.band(A.arm[s], 1.9, "#de8cb0", { w: .03, h: .006, out: .004 }); A.band(A.leg[s], 1.2, "#de8cb0", { w: .05, h: .007, out: .011 }); A.band(A.leg[s], 1.27, trim, { w: .011, h: .005, out: .011, mat: "metal" });
      A.strap(A.torso, [[1.44, d(62 * i)], [1.39, d(38 * i)], [1.32, d(12 * i)], [1.29, d(2 * i)]], .02, trim, { out: .009, mat: "metal" }); });
    A.skirt({ top: 1.09, len: .2, flare: .1, pleats: 13, depth: .03, c: blush, alt: mauve, out: .016 }); A.skirt({ top: 1.09, len: .125, flare: .085, pleats: 13, depth: .028, c: SNOW, alt: blush, out: .024 });
    A.band(A.torso, 1.1, "#a24582", { w: .06, h: .01, out: .012 }); A.band(A.torso, 1.1, trim, { w: .02, h: .006, out: .022, mat: "metal" }); star(A, A.torso, 1.1, 0, .034, "#ffe883", .034); A.place(A.torso, 1.3, 0, .018, disc(.024, .01), trim, { mat: "metal" }); A.place(A.torso, 1.3, 0, .028, ball(.013, 12), "#69d8ff", { mat: "shiny" });
    A.lock([[-.075, 1.5, -.13], [-.04, 1.512, -.145], [.04, 1.512, -.145], [.075, 1.5, -.13]], [.02, .03, .03, .02], SNOW, { bone: "Spine2", k0: 1 }); A.collar(SNOW, { y: 1.452, rx: .098, rz: .078, r: .02, tilt: .3, bumps: 14 });
    A.shoes({ c: shoe, sole: SNOW, trim: "#de8cb0", toe: "#ffe0a0", size: .92, wide: .93 });
  } },
  s1_moka: { morph: "fin", glove: true, spec: { waist: .98 }, make(A, M) {
    const { coat, pants, trim, shoe, skin } = M, cap = "#629773", milk = "#f9d499", cocoa = "#46293a";
    legs(A, [[-.1, .01, pants], [.4, .02], [1.05, .017], [1.32, .012], [1.32, .014, cap], [1.46, .013], [1.46, .011, shoe], [2.02, .012]]);
    body(A, { pants, top: coat, skin, waist: 1.04, neck: 1.488, loose: .019 }); arms(A, [[-.2, .012, coat], [.15, .019], [.58, .02], [.6, .018, milk], [.76, .018], [.78, .02, coat], [1.3, .02], [1.6, .017], [1.6, .015, cap], [1.8, .013], [1.8, .006, M.glove], [2, .004]], { fold: .003 });
    A.band(A.torso, 1.038, shade(coat, .82), { w: .046, h: .007, out: .019 }); both((s, i) => { A.band(A.arm[s], 1.6, trim, { w: .012, h: .004, out: .016 }); A.band(A.leg[s], 1.31, trim, { w: .012, h: .004, out: .013 }); pouch(A, A.leg[s], .24, d(92), .09, .12, cocoa, "#b87641", GOLD, .014); });
    A.strap(A.torso, [[1.09, d(66)], [1.2, d(38)], [1.32, d(-2)], [1.41, d(-38)], [1.475, d(-78)], [1.44, d(-128)], [1.28, d(-172)], [1.12, d(-222)], [1.08, d(-262)], [1.085, d(-292)]], .036, cocoa, { out: .02 }); A.patch(A.torso, 1.31, d(2), .052, .046, cap, { out: .025, th: .008, rot: .5, rim: trim }); pouch(A, A.torso, 1.17, d(46), .085, .075, cap, shade(cap, .82), GOLD, .02);
    A.collar(milk, { y: 1.485, rx: .08, rz: .07, r: .027, tilt: .22 }); A.patch(A.torso, 1.335, d(-34), .04, .04, milk, { out: .024, th: .005, e: 1, rim: cocoa }); A.shoes({ c: shoe, sole: trim, trim: "#e8d2a4", toe: cocoa, laces: milk });
  } },
  s1_azur: { morph: "homme", glove: "#1d3a63", spec: { hand: "glove", chest: .98, waist: 1.02 }, look: { roughness: .38, metalness: .22 }, make(A, M) {
    const { coat, pants, trim, shoe } = M, dark = "#173056";
    legs(A, [[-.1, .006, pants], [.85, .009], [1.16, .009], [1.16, .02, coat], [1.3, .02], [1.3, .013, shoe], [2.02, .014]], { fold: .0012 });
    A.wrap(A.torso, [[.868, .006, pants], [1.1, .008], [1.1, .02, coat], [1.14, .02], [1.3, .02], [1.43, .016], [1.478, .012], [1.478, .004, dark], [1.62, .003]], { cap0: true, fold: 0 }); arms(A, [[-.2, .016, coat], [.1, .034], [.4, .034], [.62, .016], [.62, .006, pants], [1.1, .008], [1.2, .008], [1.2, .017, shoe], [1.74, .013], [1.74, .02, coat], [1.94, .018], [1.94, .006, dark], [2, .004]], { fold: .001 });
    A.band(A.torso, 1.1, trim, { w: .018, h: .006, out: .019 }); for (let j = 0; j < 3; j++) A.band(A.torso, .99 + j * .034, "#2c5590", { w: .024, h: .006, out: .008 }); A.collar(coat, { y: 1.485, rx: .082, rz: .076, r: .022, tilt: .2 }); A.collar(trim, { y: 1.512, rx: .07, rz: .066, r: .009, tilt: .2 });
    both(s => { A.band(A.arm[s], .6, trim, { w: .014, h: .006, out: .018 }); A.band(A.arm[s], 1.74, trim, { w: .012, h: .005, out: .018 }); A.band(A.leg[s], 1.17, trim, { w: .014, h: .005, out: .019 }); A.patch(A.leg[s], 1.0, 0, .088, .11, coat, { out: .009, th: .016, e: .5 }); A.patch(A.leg[s], 1.55, d(90), .03, .13, trim, { out: .012, th: .006, e: .5 }); A.patch(A.arm[s], 1.45, d(70), .034, .08, coat, { out: .014, th: .008 }); });
    A.place(A.torso, 1.31, 0, .024, disc(.058, .03), dark); A.place(A.torso, 1.31, 0, .04, new T.TorusGeometry(.047, .009, 10, 32), trim, { mat: "shiny" }); A.place(A.torso, 1.31, 0, .04, ball(.033, 18), "#2f7fd0", { mat: "shiny", scale: [1, 1, .5] }); A.place(A.torso, 1.32, d(-4), .054, ball(.007, 8), "#eafcff");
    both((s, i) => { A.patch(A.torso, 1.37, d(48 * i), .05, .014, trim, { out: .02, th: .004 }); A.patch(A.torso, 1.33, d(180 - 32 * i), .09, .14, "#dfe6f2", { out: .02, th: .008 }); }); A.shoes({ c: shoe, sole: coat, trim, toe: coat, wide: 1.08, high: .03 });
  } },
  s1_praline: { morph: "femme", nails: "#c22f55", spec: { bust: .026, waist: 1.1, arm: .9, hips: 1.04, thigh: 1 }, make(A, M) {
    const { coat, pants, shoe, skin } = M, cherry = "#c62b4e";
    legs(A, [[-.1, .008, pants], [.4, .013], [1.0, .012], [1.22, .009], [1.22, .013, shoe], [1.5, .011], [2.02, .012]]);
    body(A, { pants, top: coat, skin, waist: 1.06, neck: 1.47, loose: .012 }); arms(A, [[-.2, .011, "#ff9dbb"], [.04, .034], [.28, .038], [.5, .02], [.55, .008, coat], [1.02, .008], ...[0, 1, 2, 3].flatMap(j => [[1.05 + j * .18, .008, SNOW], [1.13 + j * .18, .008], [1.14 + j * .18, .008, coat], [1.22 + j * .18, .008]]), [1.78, .008], [1.78, 0, skin], [2, 0]], { fold: .002 });
    both((s, i) => { A.band(A.arm[s], .54, SNOW, { w: .018, h: .006, out: .008, waves: 10 }); A.band(A.arm[s], 1.78, SNOW, { w: .024, h: .007, out: .007, waves: 10 }); A.band(A.leg[s], 1.22, SNOW, { w: .03, h: .007, out: .012, waves: 13 }); A.strap(A.torso, [[1.33, d(33 * i)], [1.42, d(36 * i)], [1.462, d(70 * i)], [1.455, d(125 * i)], [1.36, d(150 * i)], [1.12, d(178 * i)]], .034, SNOW, { out: .013 }); });
    A.mane(M.hair, { r: .15, len: .085, strands: 9, open: 1.5, tip: "#f25a56" });
    A.patch(A.torso, 1.265, 0, .19, .2, SNOW, { out: .013, th: .006, e: .3, rim: "#ffc4d3" }); A.band(A.torso, 1.13, SNOW, { w: .04, h: .007, out: .014 });
    A.skirt({ top: 1.115, len: .235, flare: .05, pleats: 12, depth: .009, c: SNOW, edge: "#f25a56", edgeW: .028, out: .022 }); A.bow(A.torso, 1.13, d(180), .07, SNOW, { out: .024, tails: 2.4, open: .4 });
    A.place(A.torso, 1.29, 0, .026, disc(.03, .01), "#f25a56"); star(A, A.torso, 1.29, 0, .019, "#ffe883", .035); A.pearls(A.torso, 1.17, 3, .008, cherry, { from: d(-20), to: d(20), out: .021 }); A.bow(A.torso, 1.425, 0, .034, cherry, { out: .014, tails: 1.1 }); A.shoes({ c: shoe, sole: SNOW, trim: "#ffb1c4", toe: "#e04a6e", laces: SNOW, size: .94 });
  } },
};

/** Glutmother : haut court noir, grand cargo évasé à coutures, poches à soufflet, sangles et ceinture à boutons. */
function cargo(A, M, dark) {
  const { coat, pants, trim, skin, shoe } = M, seam = dark ? "#6a5ea6" : "#cb97a6", metal = dark ? GOLD : "#ac697b", glow = dark ? "#82faff" : "#ad2847";
  legs(A, [[-.1, .012, pants], [.3, .022], [.8, .022], [1.02, .024], [1.12, .03], [1.5, .058], [1.95, .082], [2.13, .09], [2.13, .03], [2.02, .02]], { fold: .005, hang: true, n: 28 });
  A.wrap(A.torso, [[.868, .008, pants], [.95, .015], [1.02, .011], [1.075, .01], [1.075, 0, skin], [1.225, 0], [1.225, .007, coat], [1.24, .006], [1.31, .006], [1.4, .005], [1.412, .005], [1.412, 0, skin], [1.62, 0]], { cap0: true });
  arms(A, [[-.2, 0, skin], [1, 0], [2, 0]]); A.band(A.torso, 1.056, pants, { w: .05, h: .008, out: .01 }); A.band(A.torso, 1.078, seam, { w: .006, h: .004, out: .012 }); A.band(A.torso, 1.225, dark ? "#efb858" : shade(coat, 1.5), { w: .009, h: .004, out: .005 });
  both((s, i) => {
    const L = A.leg[s]; A.strap(A.torso, [[1.4, d(38 * i)], [1.455, d(58 * i)], [1.468, d(98 * i)], [1.445, d(130 * i)], [1.4, d(143 * i)]], .017, coat, { out: .001 });
    A.strap(L, [[.06, d(90)], [.5, d(90)], [1, d(90)], [1.5, d(90)], [2.1, d(90)]], .006, seam, { out: .003, m: 34, th: .004, hug: 1 }); pouch(A, L, .56, d(88), .1, .13, pants, shade(pants, dark ? 1.35 : .95), metal, .02);
    A.strap(L, [[.38, d(-60)], [.42, 0], [.38, d(75)]], .013, trim, { out: .005, th: .005, hug: 1 }); A.patch(L, .415, d(26), .014, .026, metal, { out: .025, th: .005, mat: "metal", n: 14 });
    for (const [u, o, c] of [[1.06, .027, seam], [1.13, .031, pants], [2.08, .087, trim]]) A.band(L, u, c, { w: .012, h: .005, out: o });
    A.patch(A.torso, .985, d(180 - 32 * i), .075, .08, pants, { out: .014, th: .006, rim: seam }); A.patch(A.torso, 1.053, d(52 * i), .017, .054, pants, { out: .017, th: .006 }); for (let j = 0; j < 4; j++) A.place(A.torso, 1.056 - j * .036, d(9 * i), .02, disc(.0075, .005), metal, { mat: "metal" });
    A.band(A.arm[s], 1.87, i > 0 ? trim : metal, { w: .013, h: .004 }); if (i > 0) A.band(A.arm[s], 1.8, metal, { w: .006, h: .003, mat: "metal" });
  });
  A.mane(M.hair, { r: .163, len: .13, strands: 11, open: 1.3, depth: .015, flare: .03, tip: dark ? "#7659a6" : "#dbcaca" });
  A.strap(A.torso, [[1.03, 0], [.96, 0], [.9, 0]], .005, seam, { out: .013, th: .003 }); A.band(A.torso, 1.515, dark ? GOLD : trim, { w: .013, h: .004, mat: dark ? "metal" : "main" }); A.place(A.torso, 1.508, 0, .008, starGeo(.013, 4, .4, .3), glow, { mat: "shiny" }); A.place(A.torso, 1.135, 0, .0005, ball(.0045, 8), shade(skin, .62), { scale: [.8, 1.4, .4] });
  if (dark) spark(A, A.torso, 1.33, d(34), .024, glow, .008); A.shoes({ c: shoe, sole: dark ? GOLD : trim, trim: dark ? "#25dbeb" : "#d9c3c8", toe: shade(shoe, dark ? 1.6 : .93), laces: metal, wide: 1.05, high: .034 });
}

Object.assign(DRESS, OLD, TENUES, COUTURE, DEFILE, PARADE, V3_COUPES, IDEES_COUPES);
Object.assign(DRESS, bonusCoupes(DRESS));
export const isAtelier = id => id in DRESS;
const spec = id => { const D = DRESS[id]; return { morph: D.morph, ...(D.spec || {}) }; };
/** Proportions du skin, à poser sur les os de CHAQUE personnage qui le porte. */
export function fitSugar(id, bones) { const A = Atelier.measure(spec(id)); fitBody(bones, A); }
/** Coud le corps du skin. Renvoie l'Atelier, prêt pour A.sew(pièces de la tête, os du visage). */
export function sewSugar(id, M, bones) {
  const D = DRESS[id], A = new Atelier(bones, spec(id)), c = { coat: M.chest.col, pants: M.pelvis.col, trim: M.trim, shoe: M.foot.col, skin: M.head.col, hair: M.face?.hair, glove: M.hand.col };
  A.look = D.look; D.make(A, c, M); if (D.hands !== false) A.hands({ color: teinte(c.glove), nails: D.glove ? false : D.nails, glove: typeof D.glove === "string" ? teinte(D.glove) : D.glove || false }); return A;
}
