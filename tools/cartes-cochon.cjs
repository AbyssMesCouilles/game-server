// Les cinq petites arènes d'Attrape-cochon et le graphe que suit le cochon. N'écrit QUE public/data/maps/cochon-*.json.
//   node tools/cartes-cochon.cjs            fabrique, vérifie, écrit
//   node tools/cartes-cochon.cjs --controle vérifie seulement
const fs = require("fs"), path = require("path"), P = require("../shared/cochonPhysique"), AC = require("../shared/attrapeCochon");
const log = console.log; console.log = () => {}; const maps = require("../src/maps"); console.log = log;
const VIDES = "containers crates barriers barrels boxes decor holes spawns spots lights ladders npcRoutes beds shelters doors propsGrab".split(" "), PI = Math.PI, S = Math.sin, C = Math.cos;
let graine = 1; const rnd = () => (graine = graine * 16807 % 2147483647) / 2147483647;

function atelier(id, half, theme) {
  const q = AC.PAR_CARTE.get("cochon-" + id), m = { id: q.id, mode: "cochon", name: q.nom, desc: q.desc, half, wall: { height: .6, thick: .6 }, theme: { noPoles: true, hideWalls: true, outside: "interior", noVariants: ["night", "snow", "cycle", "storm"], ...theme }, loose: [] };
  for (const k of VIDES) m[k] = []; const D = m.cochon = { depart: [0, 0, 0, 0], tremplins: [], courants: [], boosts: [], bacon: [], graphe: null }; graine = 77;
  for (const s of [-1, 1]) for (const ax of [0, 2]) { const a = [-half - .6, 0, -half - .6], b = [half + .6, 40, half + .6]; if (s < 0) b[ax] = -half; else a[ax] = half; m.boxes.push({ min: a, max: b, mat: "concrete", look: "paint", hidden: true, pass: true, climbable: false }); }
  const A = { m, D, pts: [], half };
  const boite = (x, y, z, w, h, d, o) => ({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], ...o });
  /** Bloc solide : (x, z) au centre, y au pied. */
  A.bloc = (x, y, z, w, h, d, color, look = "paint", mat = "concrete") => m.boxes.push(boite(x, y, z, w, h, d, { look, color, mat, climbable: true }));
  A.solide = (x, y, z, w, h, d, mat = "concrete") => m.boxes.push(boite(x, y, z, w, h, d, { look: "paint", mat, climbable: true, hidden: true }));
  A.deco = (x, y, z, w, h, d, color, look = "paint", o = {}) => m.decor.push(boite(x, y, z, w, h, d, { look, color, ...o }));
  A.cyl = (x, z, y0, y1, r, color, look = "paint", o = {}) => m.decor.push({ type: "cyl", x, z, y0, y1, r, seg: 24, look, color, ...o });
  A.tige = (axis, x, y, z, r, len, color, look = "paint", o = {}) => m.decor.push({ type: "cyl", axis, x, y, z, r, len, seg: 14, look, color, ...o });
  A.boule = (x, y, z, r, color, look = "paint", o = {}) => m.decor.push({ type: "sphere", x, y, z, r, look, color, detail: 2, ...o });
  A.cone = (x, z, y0, y1, r, color, look = "paint", o = {}) => m.decor.push({ type: "cone", x, z, y0, y1, r, seg: 24, look, color, ...o });
  /** Corps rond solide, sans dessin : trois boîtes croisées. */
  A.rond = (x, z, y0, y1, r, mat = "concrete") => { for (const [a, b] of [[.97, .42], [.42, .97], [.74, .74]]) A.solide(x, y0, z, a * r * 2, y1 - y0, b * r * 2, mat); };
  /** Disque plein : dessin et solidité. */
  A.disque = (x, z, y0, y1, r, color, look = "paint", mat = "concrete", o = {}) => { A.cyl(x, z, y0, y1, r, color, look, { seg: 36, ...o }); A.rond(x, z, y0, y1, r, mat); };
  /** Anneau couché (bord d'assiette, mousse…) fait de petits tronçons. */
  A.anneau = (x, z, y, r, w, h, color, n = 28, look = "paint") => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; A.deco(x + r * C(a), y, z + r * S(a), w, h, 2 * r * Math.tan(PI / n) + .03, color, look, { rotY: -a }); } };
  /** Texte peint, sans fond (dessiné par arene.js) ; plat : posé au sol. */
  A.texte = (t, x, y, z, w, h, color, ry = 0, plat = 0) => (D.textes ||= []).push({ t, x, y: y + h / 2, z, w, h, c: color, ...(ry ? { ry } : {}), ...(plat ? { plat: 1 } : {}) });
  A.tremplin = (x, y, z, vy, o = {}) => { D.tremplins.push({ x, y, z, r: 1.15, vy, yaw: 0, v: 0, ...o }); };
  A.courant = (x, y, z, h, v, o = {}) => D.courants.push({ x, y, z, r: 1.15, h, v, ...o });
  A.boost = (x, y, z, yaw = 0) => D.boosts.push({ x, y, z, r: 1.15, yaw });
  A.pt = (...L) => { for (const p of L) A.pts.push(p); };
  A.departs = (r, n = 10, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2; m.spawns.push([C(a) * r, 0, S(a) * r]); } };
  A.lampe = (x, y, z, i, d, c) => m.lights.push({ x, y, z, i, d, c });
  return A;
}
const gai = { ground: "tile", groundMat: "concrete", sun: 2.5, sunElev: 46, sunAz: 128, hemi: 1.5, envIntensity: .45, fogNear: 70, fogFar: 240 };

// ---------------------------------------------------------------- 1. Le petit-déj
function petitdej() {
  const A = atelier("petitdej", 20, { ...gai, sky: 1, turbidity: 3, rayleigh: 1.3, groundTint: "fff6ea", fog: "fbe9cf", sunColor: "fff0cf", hemiSky: "fff3da", hemiGround: "ffd0a8" });
  for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) if ((i + j) & 1) A.deco(i * 2.5 + 1.25, 0, j * 2.5 + 1.25, 2.5, .016, 2.5, "d8434a"); // nappe à carreaux
  for (const s of [-1, 1]) { A.deco(s * 20.3, 0, 0, .6, .25, 41.2, "fffaf0"); A.deco(0, 0, s * 20.3, 41.2, .25, .6, "fffaf0"); }
  // pile de crêpes, sirop et beurre
  const px = -10, pz = 7; A.cyl(px, pz, 0, .12, 5.6, "f7f3ea", "paint", { seg: 40 }); A.anneau(px, pz, .1, 5.45, .5, .14, "5a8fc4", 32);
  [[4.5, 1.1], [3.6, 2.2], [2.7, 3.3]].forEach(([r, y], i) => { A.cyl(px, pz, y - 1.1, y - .1, r, "c98a45", "paint", { seg: 36 }); A.rond(px, pz, y - 1.1, y, r); A.cyl(px, pz, y - .1, y, r - .1, "e9b56c", "paint", { seg: 36 }); A.cyl(px, pz, y - .72, y - .5, r + .06, "f1cf94", "paint", { seg: 36 }); });
  A.cyl(px, pz, 3.3, 3.34, 2, "9c4a12", "paint", { seg: 28 }); for (let i = 0; i < 7; i++) { const a = i * .9 + .3, l = .7 + rnd() * 1.1; A.deco(px + C(a) * 2.72, 3.32 - l, pz + S(a) * 2.72, .1, l, .34, "9c4a12", "paint", { rotY: -a }); }
  A.bloc(px, 3.3, pz, 1.1, .7, 1.1, "ffe27a");
  // tranches de pain grillé en escalier jusqu'au pot de confiture
  [[11.2, 11.5, .9], [12.2, 8.4, 1.8], [12.4, 5.3, 2.7], [12.1, 2.2, 3.7]].forEach(([x, z, h]) => { A.bloc(x, 0, z, 3.4, h - .18, 2.9, "b9733a"); A.bloc(x, h - .18, z, 3.1, .18, 2.6, "f0cf95"); A.deco(x, h - .5, z, 3.44, .12, 2.94, "d99a58"); });
  A.disque(11.6, -2.2, 0, 4.5, 2.3, "b3152f", "carPaint"); A.cyl(11.6, -2.2, 1.1, 3.1, 2.36, "fff8e6", "paint", { seg: 36 }); A.texte("CONFITURE", 11.6, 1.5, .2, 3.1, 1.1, "b3152f"); A.texte("DE GROINS", 11.6, 1.1, .2, 1.7, .5, "b3152f"); A.disque(11.6, -2.2, 4.5, 5, 2.45, "f4f4f4"); A.anneau(11.6, -2.2, 4.55, 2.45, .12, .38, "d8434a", 30);
  // sucres puis brique de lait
  A.bloc(9, 0, -6.4, 2, 6, 2, "fdfdfd"); for (const y of [1.98, 3.98]) A.deco(9, y, -6.4, 2.04, .05, 2.04, "dfe6ea");
  A.bloc(5, 0, -10, 4.4, 7, 4.4, "f6fbff"); A.deco(5, 2.2, -10, 4.46, 2.2, 4.46, "3f86d8"); A.texte("LAIT", 5, 2.55, -7.74, 3.2, 1.5, "ffffff"); A.texte("100 % PAS DU COCHON", 5, .9, -7.78, 3.6, .55, "3f86d8"); A.deco(5, 7, -11.9, 4.4, 1.5, .5, "3f86d8");
  // bol de céréales renversé
  const bx = -9.5, bz = -9; [[5, .8], [4.4, 1.6], [3.5, 2.4], [2.3, 3.1]].forEach(([r, y], i) => A.rond(bx, bz, 0, y, r)); A.boule(bx, -.35, bz, 1, "fffaf2", "paint", { sx: 5.1, sy: 3.55, sz: 5.1, detail: 4 }); A.cyl(bx, bz, 3.02, 3.3, 1.9, "e3ddd0", "paint", { seg: 30 }); A.rond(bx, bz, 3, 3.3, 1.9); A.anneau(bx, bz, .55, 4.95, .12, .3, "3f86d8", 40);
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.3, r = 5.4 + rnd() * 4, x = bx + C(a) * r, z = bz + S(a) * r; if (Math.abs(x) < 19 && Math.abs(z) < 19 && Math.hypot(x, z) > 4) { const c = ["f2a73b", "e9654b", "9fc24d", "f5d060", "c86fc9"][i % 5]; A.cyl(x, z, .02, .26, .34, c, "paint", { seg: 12 }); A.cyl(x, z, .2, .27, .13, "6b3a1a", "paint", { seg: 8 }); } }
  // couteau à beurre : un pont entre les crêpes et le bol
  A.bloc(-9.6, 2.9, -.8, 1.5, .2, 11.4, "d7dee4", "metalSheet", "metal"); A.bloc(-9.6, 2.88, -5.2, 1.1, .24, 3, "a8632f", "wood", "wood"); A.solide(-9.6, 0, -.8, .5, 2.9, .5); A.cyl(-9.6, -.8, 0, 2.9, .5, "d99a58");
  // tasse de café, petite cuillère, assiette de bacon
  A.disque(1.5, 13.5, 0, .25, 4.1, "f7f3ea"); A.disque(1.5, 13.5, .25, 2.5, 2.5, "f7f3ea"); A.cyl(1.5, 13.5, 2.5, 2.52, 2.2, "5a3218"); A.anneau(1.5, 13.5, 2.4, 2.4, .25, .16, "ffffff", 30); A.anneau(1.5, 13.5, 1.1, 2.52, .08, .3, "d8434a", 30); for (const y of [.8, 1.8]) A.tige("x", 4.4, y, 13.5, .18, 1.1, "f7f3ea"); A.tige("x", 4.9, 1.3, 13.5, .2, .4, "f7f3ea"); A.cyl(4.95, 13.5, .7, 1.95, .2, "f7f3ea");
  A.disque(-1, -14, 0, .22, 3.3, "f7f3ea"); A.anneau(-1, -14, .2, 3.2, .3, .1, "5a8fc4", 30); for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) { const x = -2.5 + i * 1.02, z = -15.8 + k * .6; A.deco(x, .26 + (k % 2) * .1, z, .74, .07, .66, k % 2 ? "a8321f" : "e98d6a", "paint", { rotX: (k % 2 ? 1 : -1) * .35 }); A.deco(x + .22, .32 + (k % 2) * .1, z, .16, .05, .66, "f8d9c0", "paint", { rotX: (k % 2 ? 1 : -1) * .35 }); } A.D.bacon.push({ x: -1, y: .2, z: -14, r: 3.3 });
  // salière, poivrier
  for (const [x, z, c] of [[16.5, 16, "f4f4f4"], [-16.5, 15.5, "3a3a40"]]) { A.disque(x, z, 0, 2, 1.1, c); A.cone(x, z, 2, 2.8, 1.1, c === "f4f4f4" ? "c9d2d8" : "c9d2d8"); }
  // œufs au plat : tremplins
  for (const [x, z, vy] of [[-3.8, 9.8, 12.5], [6.8, 4.2, 13.2], [4.6, -4.6, 16.6], [-15.4, -1, 12.6], [15.8, -9.5, 17]]) { A.cyl(x, z, 0, .07, 1.9, "fffdf6", "paint", { seg: 22 }); A.cyl(x + .9, z + .7, 0, .06, 1.1, "fffdf6", "paint", { seg: 16 }); A.cyl(x - .8, z + .9, 0, .065, .9, "fffdf6", "paint", { seg: 16 }); A.boule(x, .04, z, 1, "ffb81f", "paint", { sy: .2, detail: 3 }); A.tremplin(x, .07, z, vy); }
  // vapeur du café : une colonne d'air
  A.courant(1.5, 2.5, 13.5, 6, 11); A.boost(-4, 0, -6.5, 2.4); A.boost(7.5, 0, 15.5, 1.57); A.boost(-16.2, 0, 11.5, 0); A.boost(12.1, 3.7, 2.2, PI);
  A.pt([px, 1.1, pz + 4.05], [px + 4.05, 1.1, pz], [px, 2.2, pz - 3.15], [px, 3.3, pz - 1.9], [11.2, .9, 11.5], [12.2, 1.8, 8.4], [12.4, 2.7, 5.3], [12.1, 3.7, 2.2], [11.6, 5, -2.2], [9, 6, -6.4], [5, 7, -9.5], [bx + 4.68, .8, bz], [bx + 3.9, 1.6, bz], [bx + 2.85, 2.4, bz], [bx + 1.2, 3.3, bz], [-9.6, 3.1, -5.6], [-9.6, 3.1, 2.6], [1.5, 2.5, 13.5]);
  A.departs(13.2, 10, .2); return A;
}

// ---------------------------------------------------------------- 2. La salle de bain
function bain() {
  const A = atelier("bain", 20, { ...gai, groundTint: "cfeef2", fog: "d9f3f6", sunColor: "ffffff", sun: 2, hemi: 1.9, hemiSky: "eafcff", hemiGround: "a8dfe6", skyColor: "bfe9ef" });
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) if (((i * 7 + j * 3) % 5 + 5) % 5 === 0) A.deco(i * 4 + 2, 0, j * 4 + 2, 1.9, .014, 1.9, "58b9d6");
  // murs carrelés bas, et grand mur du fond avec miroir
  A.bloc(0, 0, -19.6, 40, 9, .8, "e8fafc", "tile"); A.deco(0, 5.2, -19.18, 40, .45, .06, "2c9db8"); A.bloc(-19.6, 0, 0, .8, 9, 40, "e8fafc", "tile"); A.deco(-19.18, 5.2, 0, .06, .45, 40, "2c9db8"); A.bloc(0, 0, 19.7, 40, .7, .6, "2c9db8"); A.bloc(19.7, 0, 0, .6, .7, 40, "2c9db8");
  // baignoire pleine de mousse
  const x0 = -10, z0 = 7.5; for (const s of [-1, 1]) { A.bloc(x0, 0, z0 + s * 4.6, 15, 2.3, .9, "ffffff", "porcelain"); A.bloc(x0 + s * 7.2, 0, z0, .9, 2.3, 10, "ffffff", "porcelain"); } A.bloc(x0, 0, z0, 14, 1.35, 9, "ffffff", "porcelain");
  for (let i = 0; i < 70; i++) { const x = x0 + (rnd() - .5) * 13, z = z0 + (rnd() - .5) * 7.8, r = .35 + rnd() * .6; A.boule(x, 1.3 + r * .1, z, r, i % 4 ? "ffffff" : "e6fbff"); }
  A.bloc(-1.3, 0, 7.5, 1.7, 1.15, 3, "58b9d6"); A.bloc(-10, 0, 1.6, 3, 1.15, 1.8, "58b9d6"); A.bloc(-10, 0, 13.9, 3, 1.15, 2.6, "58b9d6"); // marchepieds
  A.cyl(-17.5, 7.5, 2.3, 5, .22, "cfd8dd", "carPaint"); A.tige("x", -16.6, 4.9, 7.5, .2, 2, "cfd8dd", "carPaint"); for (const s of [-1, 1]) A.boule(-17.4, 2.9, 7.5 + s * 1.3, .42, s < 0 ? "e9514e" : "3f86d8");
  // lavabo sur colonne, étagère, brosses à dents en pont
  A.bloc(9, 0, -15.2, 2, 3.1, 2.4, "ffffff", "porcelain"); A.bloc(9, 3.1, -15, 7.6, 1.1, 5.4, "ffffff", "porcelain"); A.cyl(9, -15.2, 4.2, 4.215, 2, "a9e3ee", "paint", { seg: 32 }); A.cyl(9, -17.2, 4.2, 5.5, .2, "cfd8dd", "carPaint"); A.tige("z", 9, 5.4, -16.6, .17, 1.4, "cfd8dd", "carPaint");
  A.deco(9, 6, -19.1, 8, 3, .1, "a5d3de", "window"); A.deco(9, 5.9, -19.14, 8.5, 3.2, .08, "ffffff");
  A.bloc(-4.5, 5.8, -17.4, 9, .3, 3.6, "c28a55", "wood", "wood"); for (const s of [-1, 1]) A.bloc(-4.5 + s * 3.6, 4.6, -18.8, .4, 1.2, .8, "8d5c30", "wood", "wood");
  for (const [x, c, c2] of [[-8, "f29ab5", "ffffff"], [-6.1, "8fd06a", "f7f3c8"], [-.9, "f5c451", "e0712f"]]) { A.disque(x, -18, 6.1, 7.7, .6, c); A.cyl(x, -18, 7.7, 8.2, .25, c2); }
  A.bloc(2.9, 4.85, -15.6, 5.6, .28, 1.3, "39b58a"); A.deco(.6, 5.13, -15.6, 1.6, .5, 1.1, "ffffff"); A.bloc(1.6, 0, -15.6, .5, 4.85, .5, "39b58a"); // brosse à dents
  // tabouret, serviettes : chemin du porteur jusqu'au lavabo
  A.bloc(15.8, 0, -8, 3, 1.1, 3, "f29ab5"); A.bloc(15.8, 1.1, -8, 2.9, .12, 2.9, "ffd0de"); A.bloc(16.4, 0, -11.6, 3.2, 2.2, 3, "8fd06a"); A.bloc(16.2, 0, -15, 3.4, 3.3, 3, "f5c451"); for (const [x, z, y] of [[16.4, -11.6, 1.1], [16.2, -15, 1.1], [16.2, -15, 2.2]]) A.deco(x, y - .04, z, 3.46, .08, 3.06, "ffffff");
  // cuvette à réaction
  A.disque(11, 8.5, 0, .7, 2, "ffffff", "porcelain"); A.anneau(11, 8.5, .7, 1.75, .55, .22, "ffffff", 30, "porcelain"); A.cyl(11, 8.5, .7, .72, 1.45, "58c6dc", "paint", { seg: 28 }); A.bloc(14.4, 0, 8.5, 1.8, 3.2, 4.2, "ffffff", "porcelain"); A.bloc(14.4, 3.2, 8.5, 2, .25, 4.4, "e9f4f6"); A.boule(14.4, 3.5, 8.5, .3, "cfd8dd", "carPaint"); A.bloc(14.2, 0, 12.2, 2, 2.1, 2.2, "fff8ee"); A.cyl(14.2, 12.2, 2.1, 2.11, .5, "b98a5a"); A.bloc(14.2, 0, 14.9, 2, 1.05, 2, "fff8ee");
  A.courant(11, .7, 8.5, 9, 15, { cycle: { on: 2000, off: 7000, dec: 0 } });
  // canards, tapis, savons
  for (const [x, z, s, r] of [[3.5, 14.5, 1.2, .6], [-4, -8, 1, 2.4], [6.5, -3.5, .8, 4]]) { A.boule(x, .85 * s, z, 1, "ffd23c", "paint", { sx: 1.25 * s, sy: .85 * s, sz: 1.25 * s, detail: 3 }); A.boule(x + S(r) * .75 * s, 1.95 * s, z + C(r) * .75 * s, .66 * s, "ffd23c", "paint", { detail: 3 }); A.boule(x + S(r) * 1.42 * s, 1.85 * s, z + C(r) * 1.42 * s, .24 * s, "f08a24"); for (const e of [-1, 1]) A.boule(x + S(r + e * .42) * 1.33 * s, 2.12 * s, z + C(r + e * .42) * 1.33 * s, .09 * s, "1c1c22"); A.rond(x, z, 0, 1.55 * s, 1.15 * s); }
  A.deco(0, 0, 0, 7, .03, 5, "f29ab5"); A.deco(0, .02, 0, 6.2, .025, 4.2, "ffc6d6");
  for (const [x, y, z, vy] of [[-15.5, 0, -8, 17], [3.5, 0, -9.8, 15.8], [7, 0, 3, 12], [-1, 0, 14, 12.4], [17, 0, 2, 13.4]]) { A.cyl(x, z, y, y + .06, 1.4, "ffe08a", "paint", { seg: 24 }); A.cyl(x, z, y + .05, y + .075, 1.05, "ffffff", "paint", { seg: 24 }); A.tremplin(x, y + .075, z, vy); }
  A.boost(-12, 0, -3.5, 1.57); A.boost(4, 0, 17.3, 1.57); A.boost(12.5, 0, -3.5, PI); A.boost(-6, 6.1, -17, 1.57);
  A.pt([-1.3, 1.15, 7.5], [-10, 1.15, 1.6], [-10, 1.15, 13.9], [-10, 2.3, 2.9], [-13, 1.35, 7.5], [-7, 1.35, 7.5], [15.8, 1.22, -8], [16.4, 2.2, -11.6], [16.2, 3.3, -15], [10.6, 4.2, -14], [7, 4.2, -14], [3.4, 5.13, -15.6], [-2, 6.1, -16.8], [-7, 6.1, -16.6], [14.2, 1.05, 14.9], [14.2, 2.1, 12.2], [14.4, 3.45, 9.6]);
  A.departs(12.6, 10, .35); return A;
}

// ---------------------------------------------------------------- 3. Le toit du voisin
function toit() {
  const A = atelier("toit", 20, { ...gai, ground: "tile", groundTint: "b98f86", fog: "e9a27a", fogNear: 50, fogFar: 200, sun: 2.7, sunColor: "ffb277", sunElev: 72, sunAz: 245, hemi: 2.5, hemiSky: "ffd9c0", hemiGround: "a88098", turbidity: 9, rayleigh: 3 });
  const brique = (x, y, z, w, h, d) => A.bloc(x, y, z, w, h, d, "ffffff", "brick");
  for (const s of [-1, 1]) { brique(s * 19.7, 0, 0, .6, 1, 40); brique(0, 0, s * 19.7, 40, 1, .6); A.bloc(s * 19.7, 1, 0, .9, .14, 40.3, "d9c9b8"); A.bloc(0, 1, s * 19.7, 40.3, .14, .9, "d9c9b8"); }
  // la ville autour
  for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2 + rnd() * .1, r = 38 + rnd() * 34, w = 6 + rnd() * 7, h = 4 + rnd() * 22, x = C(a) * r, z = S(a) * r, c = ["6a4c66", "84586a", "9a6464", "5a4a70"][i % 4]; A.deco(x, -14, z, w, 14 + h, w, c); for (let y = 1; y < h - 1; y += 2.4) for (const s of [-1, 1]) if (rnd() > .45) { A.deco(x + s * w * .25, y, z, w * .16, 1, w + .1, "ffd48a", "light"); } }
  // cabane d'ascenseur, son toit, et son escalier
  brique(-10, 0, -10, 7, 3.2, 6); A.bloc(-10, 3.2, -10, 7.5, .25, 6.5, "d9c9b8"); A.deco(-8.5, 0, -6.96, 1.5, 2.3, .1, "3f6f78"); A.boule(-8, 1.1, -6.86, .08, "f0c060"); A.texte("SORTIE DES COCHONS", -10.8, 2.45, -6.95, 3.4, .5, "b8442f");
  A.bloc(-4.9, 0, -12, 2.4, 2.35, 2, "8a9aa0", "metalSheet", "metal"); A.bloc(-4.9, 0, -9.6, 2.4, 1.2, 2.4, "8a9aa0", "metalSheet", "metal");
  // citerne sur pieds, avec son estrade
  for (const a of [-1, 1]) for (const b of [-1, 1]) A.bloc(11 + a * 1.9, 0, -10 + b * 1.9, .35, 3.4, .35, "6b4a34", "wood", "wood"); A.bloc(11, 3.3, -10, 6.4, .25, 6.4, "8d5c30", "wood", "wood"); A.disque(11, -10, 3.55, 5.9, 2.15, "a86a3c", "wood", "wood"); for (const y of [3.9, 4.7, 5.4]) A.anneau(11, -10, y, 2.17, .06, .12, "4a4a52", 28); A.cone(11, -10, 5.9, 5.91, 2.2, "7a3a2c"); A.cyl(11, -10, 5.9, 6.05, 2.35, "7a3a2c", "paint", { seg: 30 }); A.rond(11, -10, 5.9, 6.05, 2.35);
  A.bloc(13.2, 3.55, -12.2, 1.5, 1.25, 1.5, "b98a5a", "wood", "wood"); A.bloc(5.8, 0, -8.4, 2.6, 1.15, 2.6, "b98a5a", "wood", "wood"); A.bloc(6.2, 0, -11.4, 2.6, 2.3, 2.6, "b98a5a", "wood", "wood"); // caisses
  // serre
  for (const s of [-1, 1]) { A.bloc(-11 + s * 3.4, 0, 9.5, .25, 2.5, 6.6, "4f7f62", "wood", "wood"); A.deco(-11 + s * 3.25, .9, 9.5, .05, 1.3, 6.2, "bfe6e0", "glass"); } A.bloc(-11, 2.5, 9.5, 7.2, .2, 6.9, "a8d8cf"); for (let i = -2; i <= 2; i++) A.deco(-11 + i * 1.6, 2.7, 9.5, .1, .06, 6.9, "4f7f62"); for (let i = 0; i < 10; i++) { const x = -13.4 + (i % 5) * 1.2, z = i < 5 ? 7.4 : 11.6; A.cyl(x, z, 0, .4, .32, "b5653f"); A.boule(x, .75, z, .42, ["4f9a52", "6bb04e", "3f8a60"][i % 3], "leaves"); } A.bloc(-5.6, 0, 9.5, 2.6, 1.25, 3, "5f8f5a"); for (let i = 0; i < 12; i++) A.boule(-6.5 + (i % 4) * .6, 1.3, 8.6 + Math.floor(i / 4) * .8, .22, ["e9514e", "ffd23c", "ffffff"][i % 3]);
  // linge tendu, antennes
  for (const x of [3, 15]) A.bloc(x, 0, 11, .2, 3.2, .2, "6b4a34", "wood", "wood"); A.tige("x", 9, 3.1, 11, .025, 12, "f4f4f4"); ["ffffff", "e9514e", "58b9d6", "ffd23c", "f29ab5", "ffffff", "8fd06a"].forEach((c, i) => A.deco(4.3 + i * 1.55, 1.5 + (i % 3) * .25, 11, 1.15, 1.6 - (i % 3) * .25, .04, c, "paint", { rotX: (i % 2 ? 1 : -1) * .12 }));
  // les trois cheminées qui soufflent à tour de rôle
  [[-1, -14.6, 1.1, 0], [15.5, 3, 1.1, 1], [-16, 1.5, 1.1, 2]].forEach(([x, z, h, k]) => { A.disque(x, z, 0, h, 1.5, "ffffff", "brick"); A.anneau(x, z, h - .15, 1.45, .3, .22, "5a3a34", 24); A.cyl(x, z, h, h + .02, 1.25, "1e1618"); A.courant(x, h, z, 8, 14.5, { cycle: { on: 3000, off: 6000, dec: k * 3000 } }); });
  // plateforme du barbecue
  A.bloc(10.5, 0, 16, 7, 1.1, 4.4, "9a6a44", "wood", "wood"); A.disque(12.5, 16.4, 1.1, 2, .7, "2a2a30"); A.cyl(12.5, 16.4, 2, 2.04, .6, "ff6a2a", "light"); A.bloc(-15.8, 0, 16.2, 5, 1.1, 4, "5f8f8a"); A.boule(-15.8, 1.3, 16.2, .9, "e9514e", "paint", { sx: 1.6, sy: .35, sz: 1 });
  for (const [x, z, vy, yaw, v] of [[-3.5, 4, 12.6, 0, 0], [4.5, -2.5, 15.6, 2.45, 5.5], [5.5, 6.5, 12.4, 0, 0], [-4.5, 15.6, 13, -2.3, 5], [16.5, -4, 16.6, -2.4, 5.5]]) { A.cyl(x, z, 0, .07, 1.35, "e8edf0", "metalSheet", { seg: 26 }); A.cyl(x, z, .07, .08, .95, "9fb3bd", "metalSheet", { seg: 26 }); A.tremplin(x, .08, z, vy, { yaw, v }); }
  A.boost(0, 0, 9.5, 0); A.boost(10.5, 1.1, 16, -1.57); A.boost(-14, 0, -4.5, 0); A.boost(-10, 3.45, -10, 0);
  A.pt([-4.9, 1.2, -9.6], [-4.9, 2.35, -12], [-8, 3.45, -11], [-12, 3.45, -9], [5.8, 1.15, -8.4], [6.2, 2.3, -11.4], [13.65, 3.55, -10.5], [13.2, 4.8, -12.2], [8.5, 3.55, -7.6], [12.3, 6.05, -11.3], [-5.6, 1.25, 9.5], [-11, 2.7, 8], [-11, 2.7, 11], [9, 1.1, 15.4], [-15.8, 1.1, 15], [-1, 1.1, -14.6], [15.5, 1.1, 3], [-16, 1.1, 1.5]);
  A.departs(12.4, 10, .05); return A;
}

// ---------------------------------------------------------------- 4. Le bureau
function bureau() {
  const A = atelier("bureau", 20, { ...gai, ground: "tile", groundTint: "3a2a24", skyColor: "1d2a33", fog: "24323b", fogNear: 45, fogFar: 130, sun: 2.3, sunColor: "ffd9a0", sunElev: 34, sunAz: 110, hemi: 1.9, hemiSky: "b9d2e0", hemiGround: "9a6a48" });
  for (let i = 0; i < 16; i++) A.deco(0, 0, -18.75 + i * 2.5, 40, .01, 2.46, i % 3 ? "f0c090" : "e0ac78", "wood");
  for (const s of [-1, 1]) { A.deco(s * 20.3, 0, 0, .6, .3, 41.2, "5b3a22", "wood"); A.deco(0, 0, s * 20.3, 41.2, .3, .6, "5b3a22", "wood"); }
  // clavier en gradins (touches solides)
  const L = ["GROINK", "COCHON", "AZERTY", "QSDFGH"]; A.bloc(-9, 0, 9.5, 17, .35, 11, "2c363e"); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const x = -15.9 + k * 2.75, z = 13.6 - r * 2.75, h = .8 + r * .45; A.bloc(x, .35, z, 2.35, h - .35, 2.35, (r * 6 + k) % 7 === 3 ? "e0785a" : "eef2f4"); A.deco(x, h, z, 1.95, .012, 1.95, "ffffff"); A.texte(L[r][k], x, h + .02 - .7, z, 1.4, 1.4, "3a4750", 0, 1); }
  // piles de livres
  const livre = (x, y, z, w, h, d, c) => { A.bloc(x, y, z, w, h, d, c); A.deco(x + .08, y + .12, z + .08, w, h - .24, d, "f5edda"); A.deco(x - w / 2 - .01, y + .25, z, .04, .12, d * .7, "f0c060"); };
  livre(10.5, 0, 12.5, 7, 1.1, 5, "b3342f"); livre(11.2, 1.1, 12.9, 6, 1.1, 4.4, "2f6f8f"); livre(10.9, 2.2, 13.3, 5, 1.1, 3.8, "5f9a52"); livre(11.3, 3.3, 13.6, 4, 1.1, 3.2, "d9a13a");
  livre(-10, 0, -9, 6.4, 1.2, 5, "6a4a8a"); livre(-10.6, 1.2, -9.5, 5, 1.2, 4, "c9703a"); A.texte("LE PORC ET L'HOMME", 10.5, .35, 9.96, 4, .42, "fff3d8", PI); A.texte("COCHONS SANS PEINE", 11, 1.45, 10.66, 4, .42, "fff3d8", PI);
  // lampe d'architecte : socle, bras, abat-jour ; le bras fait un pont
  A.disque(14, -13, 0, .6, 3, "e9514e", "carPaint"); A.cyl(14, -13, .6, 6, .35, "cfd8dd", "carPaint"); A.solide(14, .6, -13, .6, 5.4, .6); A.bloc(8, 6, -13, 13, .35, 1.5, "cfd8dd", "metalSheet", "metal"); A.cyl(1.5, -13, 4.7, 6.35, .5, "e9514e", "carPaint", { r2: 1.9 }); A.m.decor[A.m.decor.length - 1].r = 1.9; A.m.decor[A.m.decor.length - 1].r2 = .6; A.cyl(1.5, -13, 4.66, 4.7, 1.6, "fff2c0", "light"); A.rond(1.5, -13, 4.8, 6.35, 1.3); A.lampe(1.5, 4.2, -13, 26, 18, "ffd9a0");
  // pot à crayons
  A.disque(-15.8, -15.5, 0, 3.4, 2.2, "3f8a78"); A.anneau(-15.8, -15.5, 3.2, 2.15, .16, .25, "2c6a5a", 26); [["f5c451", .3, 0], ["e9514e", -.9, .8], ["3f86d8", .9, -.9]].forEach(([c, dx, dz]) => { A.cyl(-15.8 + dx, -15.5 + dz, 3.4, 6.6, .28, c, "paint", { seg: 6 }); A.cone(-15.8 + dx, -15.5 + dz, 6.6, 7.3, .28, "f0cf95", "paint", { seg: 6 }); }); A.bloc(-11.9, 0, -15.5, 2.6, 2.3, 3, "f5e27a"); A.bloc(-8.8, 0, -16, 2.6, 1.15, 3, "f2a0c0");
  // tasse, agrafeuse, trombones, gomme, règle-pont
  A.disque(2.8, -3.6 - 2, 0, 2.6, 2, "f4f4f4", "porcelain"); A.cyl(2.8, -5.6, 2.6, 2.62, 1.75, "4a2814"); A.texte("N°1 DES GROINS", 2.8, 1, -3.58, 2.6, .7, "b3342f"); A.bloc(5.9, 0, -5.6, 1.8, 1.25, 2, "e98da8");
  A.bloc(16, 0, 1, 3, .5, 8, "3a4750"); A.bloc(16, .5, 3.6, 2.4, 1.3, 2.6, "3a4750"); A.deco(16, 1.5, .6, 2.1, .7, 7.6, "5f9a72", "paint", { rotX: -.16 }); A.solide(16, .5, 1.2, 2.2, .7, 2); A.tremplin(16, .5, -1.7, 17, { yaw: -1.2, v: 10, cycle: { on: 1200, off: 2800, dec: 0 } }); A.cyl(16, -1.7, .5, .52, 1.1, "cfd8dd", "metalSheet");
  A.bloc(-3.3, 2.15, -9.5, 8, .16, 1.5, "f0cf75", "wood", "wood"); for (let i = 0; i < 24; i++) A.deco(-7.1 + i * .33, 2.31, -9 - .08, .03, .01, i % 5 ? .3 : .6, "5b3a22"); A.solide(.4, 0, -9.5, .4, 2.15, 1); A.bloc(.4, 0, -9.5, .5, 2.15, 1.1, "f5e27a");
  for (const [x, z, a] of [[6, 5.5, .4], [-3, -14.5, 1.2], [17, 8.5, 2]]) { A.deco(x, 0, z, 1.6, .05, .08, "cfd8dd", "metalSheet", { rotY: a }); A.deco(x + .15, 0, z + .25, 1.6, .05, .08, "cfd8dd", "metalSheet", { rotY: a }); }
  for (const [x, z, vy] of [[3.5, 15.5, 16.4], [6.5, 1.5, 15.2], [-4.5, -4, 12.6], [-16.5, -6.5, 14.4]]) { A.cyl(x, z, 0, .05, 1.3, "f6a63c", "rubber", { seg: 26 }); A.cyl(x, z, .05, .08, 1.15, "f6a63c", "paint", { seg: 26 }); A.tremplin(x, .08, z, vy); }
  A.courant(2.8, 2.6, -5.6, 5.5, 11); for (const [x, y, z, a] of [[-2, 0, 17, 1.57], [9.5, 0, -8.5, 1.57], [-16, 0, 1, 0], [6, 6.35, -13, 1.57]]) A.boost(x, y, z, a);
  for (let r = 0; r < 4; r++) for (const k of [0, 2, 5]) A.pt([-15.9 + k * 2.75, .8 + r * .45, 13.6 - r * 2.75]);
  A.pt([7.6, 1.1, 10.8], [10.9, 2.2, 11.04], [10.9, 3.3, 11.66], [11.3, 4.4, 13.6], [-7.4, 1.2, -7.2], [-10.6, 2.4, -9.5], [-3.3, 2.31, -9.5], [2.8, 2.6, -5.6], [5.9, 1.25, -5.6], [12.2, .6, -12], [10.5, 6.35, -13], [4.4, 6.35, -13], [-15.2, 3.4, -14.3], [-11.9, 2.3, -15.5], [-8.8, 1.15, -16], [16, 1.8, 3.6]);
  A.departs(11.5, 10, .1); return A;
}

// ---------------------------------------------------------------- 5. La lune de gruyère
function gruyere() {
  const A = atelier("gruyere", 20, { ...gai, gravity: .62, ground: "tile", groundTint: "f0c648", skyColor: "15122e", stars: true, fog: "2a2450", fogNear: 60, fogFar: 200, sun: 2.8, sunColor: "fff4d8", sunElev: 40, sunAz: 150, hemi: 1, hemiSky: "9a8fe0", hemiGround: "e8b83a" });
  const J = "f2c94c", J2 = "e3b23a", O = "c98f24", from = (x, y, z, w, h, d, c = J) => A.bloc(x, y, z, w, h, d, c);
  const trou = (x, y, z, r, ax) => { const t = ax === "y" ? { y0: y, y1: y + .02 } : null; if (t) A.cyl(x, z, y, y + .02, r, O, "paint", { seg: 20 }); else A.tige(ax, x, y, z, r, .06, O); };
  for (let i = 0; i < 46; i++) { const x = (rnd() - .5) * 38, z = (rnd() - .5) * 38, r = .3 + rnd() * .9; if (Math.hypot(x, z) > 2) A.cyl(x, z, 0, .012, r, i % 3 ? J2 : O, "paint", { seg: 20 }); }
  // bord de meule irrégulier
  for (let i = 0; i < 52; i++) { const a = i / 52 * PI * 2, k = 20.6 / Math.max(Math.abs(C(a)), Math.abs(S(a))); A.boule(C(a) * k, -.2, S(a) * k, 1.1 + rnd() * 1, i % 2 ? J : J2, "paint", { sy: .8 }); }
  // grosse meule entamée au centre-nord : trois terrasses
  from(-8, 0, -10, 11, 1.5, 9); from(-9, 1.5, -11, 8, 1.6, 6.5); from(-10, 3.1, -12, 5, 1.7, 4); A.deco(-8, 1.48, -10, 11.06, .05, 9.06, J2); A.deco(-9, 3.08, -11, 8.06, .05, 6.56, J2);
  for (const [x, y, r] of [[-11, .75, .5], [-8, .6, .35], [-5, .9, .45]]) trou(x, y, -5.5, r, "z"); for (const [x, y, r] of [[-11, 2.3, .5], [-7.5, 2.4, .4]]) trou(x, y, -7.75, r, "z"); for (const [x, y, z, r] of [[-4.5, 1.5, -8, .6], [-6.5, 3.1, -9.5, .45], [-10, 4.8, -11.5, .6]]) trou(x, y, z, r, "y");
  // arche
  from(7, 0, -11.5, 3, 4.6, 3.4); from(15, 0, -11.5, 3, 4.6, 3.4); from(11, 4.6, -11.5, 11, 1.1, 3.4); trou(7, 2.4, -9.79, .7, "z"); trou(15, 1.7, -9.79, .55, "z"); trou(11, 5.15, -9.79, .32, "z"); trou(9, 5.7, -11.5, .5, "y"); from(17.4, 0, -7.4, 3, 1.6, 3.2, J2); from(17.5, 0, -11.2, 2.2, 3.2, 3.4, J2);
  // dunes rondes
  for (const [x, z, R0, h] of [[11, 5, 4.6, 2.4], [-13, 6, 4.4, 2.2], [1, 14.5, 4.4, 2.6]]) { A.boule(x, -.3, z, 1, J, "paint", { sx: R0 * 1.06, sy: h + .32, sz: R0 * 1.06, detail: 4 }); for (let i = 0; i < 5; i++) { const t = i / 5, y = h * (i + 1) / 5; A.rond(x, z, 0, y, R0 * Math.sqrt(Math.max(.08, 1 - (y / h) ** 2 * .9))); } }
  // fusée de cochon
  const fx = 14.5, fz = 14; A.disque(fx, fz, 0, .4, 2.6, "8a8fa0", "metalSheet", "metal"); A.disque(fx, fz, .4, 5.6, 1.5, "f4f4f8", "carPaint", "metal"); A.cyl(fx, fz, 2, 2.5, 1.53, "e9514e", "paint", { seg: 36 }); A.cyl(fx, fz, 5.6, 6.9, 1.5, "e9514e", "carPaint", { r2: 1.5 }); A.rond(fx, fz, 5.6, 6.9, 1.5, "metal"); A.cyl(fx, fz, 6.9, 6.95, 1.35, "ffd0de"); A.tige("z", fx, 4.2, fz - 1.48, .55, .14, "3a4750"); A.tige("z", fx, 4.2, fz - 1.52, .42, .14, "9fe3ff", "light"); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; A.deco(fx + C(a) * 1.9, .4, fz + S(a) * 1.9, 1.3, 1.9, .2, "e9514e", "paint", { rotY: -a }); } from(10.8, 0, 16.6, 2.6, 1.9, 2.6, "b8bcc8"); from(11.2, 0, 13.6, 2, 3.7, 2, "b8bcc8"); A.texte("GROINK 1", fx, 2.95, fz - 1.56, 1.6, .5, "e9514e", PI);
  // cratères : tremplins ; drapeau
  for (const [x, z, vy, yaw, v] of [[-2, -4.5, 11.6, 0, 0], [5, 0, 14, 0, 0], [-15.5, -3, 12.4, 0, 0], [6.5, 9.5, 14.8, 0, 0], [-6, 11.5, 12, 0, 0]]) { A.anneau(x, z, 0, 1.45, .5, .2, O, 22); A.cyl(x, z, 0, .06, 1.25, "8f6be0", "paint", { seg: 26 }); A.tremplin(x, .06, z, vy, { yaw, v }); }
  A.cyl(-10, -12.6, 4.8, 7.8, .07, "e8edf0"); A.deco(-9.2, 6.8, -12.6, 1.6, .95, .04, "f29ab5"); A.boule(-9.2, 7.28, -12.6, .26, "d9688a", "paint", { sz: .3 }); for (const s of [-1, 1]) A.boule(-9.2 + s * .1, 7.28, -12.52, .06, "7a2a4a");
  A.courant(-16.5, 0, -15.8, 7, 11.5); A.cyl(-16.5, -15.8, 0, .03, 1.5, "8f6be0", "paint", { seg: 24 }); A.anneau(-16.5, -15.8, 0, 1.6, .4, .3, O, 22);
  A.boule(-52, 46, -70, 9, "7fb4e8", "light"); A.boule(40, 58, -88, 3.4, "f29ab5", "light");
  for (let i = 0; i < 110; i++) { const a = rnd() * PI * 2, e = .12 + rnd() * 1.2, r = 95; A.m.decor.push({ type: "sphere", x: C(a) * C(e) * r, y: S(e) * r, z: S(a) * C(e) * r, r: .12 + rnd() * .22, detail: 0, look: "light", color: i % 5 ? "fffbe8" : "ffc8da" }); }
  A.boost(0, 0, -16, 1.57); A.boost(-17, 0, 14.5, 0); A.boost(17.5, 0, -1, PI); A.boost(11, 5.7, -11.5, 1.57);
  A.pt([-4, 1.5, -7.5], [-12, 1.5, -6.7], [-6.3, 3.1, -9.2], [-12, 3.1, -8.8], [-10, 4.8, -12], [17.4, 1.6, -7.4], [17.5, 3.2, -11.2], [14, 5.7, -11.5], [8, 5.7, -11.5], [11, 2.4, 5], [-13, 2.2, 6], [1, 2.6, 14.5], [10.8, 1.9, 16.6], [11.2, 3.7, 13.6], [fx, 6.9, fz]);
  A.departs(12, 10, .3); return A;
}

// ================================================================ Graphe et contrôles
function finit(A) {
  const { m, D } = A, M = maps.build(m.id, structuredClone(m)), g = 22 * (m.theme.gravity || 1), monde = { boxes: M.boxes, alive: () => true, inHole: M.inHole, half: m.half, g }, err = [];
  const neuf = p => ({ x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, sol: true, mur: 0 });
  const tient = p => { const c = neuf(p); for (let i = 0; i < 12; i++) P.avance(c, .033, monde); return Math.hypot(c.x - p[0], c.z - p[2]) < .06 && Math.abs(c.y - p[1]) < .1; };
  const pts = [], nom = []; const libre = (x, z) => tient([x, 0, z]) && tient([x + .5, 0, z]) && tient([x - .5, 0, z]) && tient([x, 0, z + .5]) && tient([x, 0, z - .5]);
  D.tremplins.forEach((t, i) => { pts.push([t.x, t.y, t.z]); nom.push({ t: i }); }); D.courants.forEach((t, i) => { pts.push([t.x, t.y, t.z]); nom.push({ c: i }); });
  for (const p of A.pts) { if (!tient(p)) err.push("point qui ne tient pas : " + p); else { pts.push(p); nom.push({}); } }
  const hauts = pts.length; if (!tient(D.depart)) err.push("départ du cochon occupé"); pts.push(D.depart.slice(0, 3)); nom.push({});
  for (let x = -m.half + 2; x <= m.half - 2; x += 1) for (let z = -m.half + 2; z <= m.half - 2; z += 1) if (libre(x, z) && pts.every(p => p[1] > .5 || Math.hypot(p[0] - x, p[2] - z) > 5.6) && !D.bacon.some(b => Math.hypot(b.x - x, b.z - z) < b.r + 1)) { pts.push([x, 0, z]); nom.push({}); }
  // pour de vrai : on lance le corps du cochon d'un point à l'autre
  const marche = (a, b) => [.033, .066].every(dt => { const c = neuf(a); for (let t = 0; t < 6; t += dt) { P.versPoint(c, b[0], b[2], 8.6, 26, 16, dt); P.avance(c, dt, monde); if (Math.hypot(c.x - b[0], c.z - b[2]) < .5) return Math.abs(c.y - b[1]) < .35; if (c.y < a[1] - .6 && c.y < b[1] - .6) return false; } return false; });
  const vole = (a, b, o) => [.033, .066].every(dt => { const c = neuf(a), v = P.envol(c, b, o, g); if (!v || Math.hypot(v[0], v[2]) > 13) return false; for (let t = 0; t < 4; t += dt) { if (!c.sol) { c.vx = v[0]; c.vz = v[2]; } P.avance(c, dt, monde); if (c.sol && t > .12) return Math.hypot(c.x - b[0], c.z - b[2]) < .9 && Math.abs(c.y - b[1]) < .2; } return false; });
  const aretes = [], angle = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]), ecart = (u, v) => Math.abs(((u - v) % (2 * PI) + 3 * PI) % (2 * PI) - PI), fait = new Set();
  for (let a = 0; a < pts.length; a++) {
    const L = pts.map((p, b) => ({ b, d: Math.hypot(p[0] - pts[a][0], p[2] - pts[a][2]), dy: p[1] - pts[a][1] })).filter(q => q.b !== a).sort((u, v) => u.d - v.d); let n = 0; const pris = [];
    for (const q of L) { if (q.d > 11 || n >= 5) break; if (Math.abs(q.dy) > .45 || pris.some(u => ecart(u, angle(pts[a], pts[q.b])) < .55)) continue; const k = Math.min(a, q.b) + "-" + Math.max(a, q.b); if (fait.has(k)) { n++; pris.push(angle(pts[a], pts[q.b])); continue; } if (marche(pts[a], pts[q.b]) && marche(pts[q.b], pts[a])) { fait.add(k); n++; pris.push(angle(pts[a], pts[q.b])); aretes.push({ a, b: q.b, par: "marche", r: 1 }); } }
    let s = 0, c = 0, t = 0; for (const q of L) { if (q.d > 9) break; if (q.d < .5) continue;
      if (q.dy > .45 && q.dy <= 2.4 && s < 2 && q.d < 7 && P.montee(pts[a][1], pts[q.b][1], g) <= 10.6 * Math.sqrt(g / 22) && vole(pts[a], pts[q.b])) { s++; aretes.push({ a, b: q.b, par: "saut" }); }
      else if (q.dy < -.45 && c < 2 && vole(pts[a], pts[q.b])) { c++; aretes.push({ a, b: q.b, par: "chute" }); } }
    const o = nom[a].t != null ? D.tremplins[nom[a].t] : nom[a].c != null ? D.courants[nom[a].c] : null; if (o) for (const q of [...L].sort((u, v) => v.dy - u.dy || u.d - v.d)) { if (t >= 4) break; if (q.d > 13) continue; if (q.d < 1.5 || q.dy < .8 || q.dy > (o.vy || 15) ** 2 / 2 / g - .6) continue; if (vole(pts[a], pts[q.b], o)) { t++; aretes.push({ a, b: q.b, par: nom[a].t != null ? "tremplin" : "courant", i: nom[a].t ?? nom[a].c }); } }
  }
  // garder le plus grand morceau où tout mène à tout
  const voisins = (i, dos) => aretes.flatMap(e => (dos ? e.b : e.a) === i ? [dos ? e.a : e.b] : e.r && (dos ? e.a : e.b) === i ? [dos ? e.b : e.a] : []);
  const tour = (i, dos) => { const V = new Set([i]), F = [i]; while (F.length) for (const j of voisins(F.pop(), dos)) if (!V.has(j)) { V.add(j); F.push(j); } return V; };
  const av = tour(hauts, false), ar = tour(hauts, true), garde = pts.map((_, i) => av.has(i) && ar.has(i)), num = []; let n = 0; garde.forEach((g, i) => num[i] = g ? n++ : -1);
  pts.forEach((p, i) => { if (!garde[i]) err.push((i < hauts ? "lieu" : "point au sol") + " hors du graphe : " + p.map(v => +v.toFixed(1)) + (av.has(i) ? " (on n'en repart pas)" : " (on n'y va pas)")); });
  D.graphe = { points: pts.filter((_, i) => garde[i]), aretes: aretes.filter(e => garde[e.a] && garde[e.b]).map(e => ({ ...e, a: num[e.a], b: num[e.b] })) };
  // départs : la place libre la plus proche du cercle voulu, tous à peu près à la même distance du cochon
  m.spawns = m.spawns.map(s => { const a0 = Math.atan2(s[2], s[0]); let b = null, k = 1e9; for (let r = 9.5; r <= 17; r += .5) for (let d = -.3; d <= .3; d += .05) { const x = C(a0 + d) * r, z = S(a0 + d) * r, n = Math.abs(r - 13) + Math.abs(d) * 3; if (n < k && libre(x, z) && !D.tremplins.some(t => Math.hypot(t.x - x, t.z - z) < 2)) { k = n; b = [x, 0, z]; } } return b || s; });
  for (const s of m.spawns) if (!libre(s[0], s[2])) err.push("départ de joueur occupé : " + s.map(v => +v.toFixed(1)));
  for (const b of D.boosts) if (!tient([b.x, b.y, b.z])) err.push("boost occupé : " + [b.x, b.y, b.z]); for (const t of D.tremplins) if (!tient([t.x, t.y, t.z])) err.push("tremplin occupé : " + [t.x, t.y, t.z]);
  for (const d of m.boxes) { for (let i = 0; i < 3; i++) if (d.min[i] >= d.max[i]) err.push("boîte retournée " + JSON.stringify(d)); } m.boxes.forEach((b, i) => { b.min = b.min.map(v => +v.toFixed(3)); });
  const txt = JSON.stringify(m, (k, v) => typeof v === "number" ? +v.toFixed(3) : v) + "\n";
  return { m, err, txt, bilan: `${m.id} : ${m.boxes.length} boîtes, ${m.decor.length} décors, ${new Set([...m.boxes, ...m.decor].filter(b => !b.hidden).map(b => b.look)).size} matières, ${D.graphe.points.length} points, ${aretes.length} arêtes (${["saut", "chute", "tremplin", "courant"].map(k => aretes.filter(e => e.par === k).length + " " + k).join(", ")}), ${(txt.length / 1024).toFixed(0)} Ko` };
}
const CARTES = { petitdej, bain, toit, bureau, gruyere };
if (require.main === module) {
  let mal = 0; const seul = process.argv.find(a => CARTES[a]);
  for (const k of seul ? [seul] : Object.keys(CARTES)) { const r = finit(CARTES[k]()); console.log(r.bilan); for (const e of r.err) { console.log("   -", e); mal++; } if (!process.argv.includes("--controle")) fs.writeFileSync(path.join(__dirname, "../public/data/maps", r.m.id + ".json"), r.txt); }
  process.exitCode = mal ? 1 : 0;
}
module.exports = { CARTES, finit };
