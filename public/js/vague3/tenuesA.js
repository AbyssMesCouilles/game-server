// Vague 3, lot « tenues-a » : collection « Haute Altitude ». Tout ce qui vole devient une robe : une voilure, une lettre
// par avion, une hélice, une manche à air. Mêmes repères et mêmes outils que sugarParade.js. Trois appels de dessin par tenue.
// Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-a node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, ss, mix, bell, starGeo, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, ball, ring, lat, H, hl, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { trail, even, cells, grid, cloth, skull, cord } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, wr = a => Math.atan2(sin(a), cos(a));
const IVORY = "#fff6ea", NAVY = "#17307a", BRASS = "#c98f3e", SAND = "#d8c39a", RED = "#e3263a", S = { mat: "satin" }, M = { mat: "metal" };

// ---------- Outils ----------
/** Petite voilure : n fuseaux, sommet en haut, bord festonné, bord posé à y = 0. */
const voilure = (R, h, n, tint, th = .003) => grid((u, v) => { const a = u * TAU, g = abs(sin(n / 2 * a)), r = R * sin(v * PI / 2) ** .9 * (1 + .08 * g ** .6 * v * v); return [sin(a) * r, h * cos(v * PI / 2) ** .8 - .12 * R * g * v ** 4, cos(a) * r]; },
  cells(n, 3), even(7), (i, j, u) => new T.Color(tint(i)).multiplyScalar(.84 + .16 * abs(sin(n / 2 * u * TAU)) ** .5), th);
/** Étoffe libre : f(u, v) → point, grille U × V, teinte tint(clé de colonne, clé de rangée, u, v), poids w(point). */
const voile = (A, f, U, V, tint, w, { th = .006, mat = "satin" } = {}) => A.solid(O, grid(f, U, V, tint, th), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w, mat });
/** Poids d'une jupe à cerceaux : le dos tient au bassin ; le devant suit les cuisses, puis les mollets en bas, pour recouvrir les genoux pliés. */
const cerceau = (A, avant = .58, arriere = .1) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; return p => { if (p[1] > 1.03) return A.torso.weight(p, p[1]);
  const r = Math.max(.24, Math.hypot(p[0], p[2])), f = ss(-.35, .75, p[2] / r), h = (mix(arriere, avant, f) + .115 * ss(.6, .95, p[2] / r) * ss(.1, .3, hy - p[1])) * ss(-.1, .16, hy - p[1]), l = ss(-.75 * r, .75 * r, p[0]), q = .56 * ss(ky + .16, ky - .3, p[1]);
  return [["Hips", 1 - h], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]].sort((a, b) => b[1] - a[1]).slice(0, 4).map((x, i, T) => [x[0], x[1] / T.reduce((s, y) => s + y[1], 0)]).filter(x => x[1] > .004); }; };
/** Devant (s = 1) ou dos (s = -1) du buste, comme le sent une feuille tendue dessus : z(x, y). Les bosses comptent, les creux sont comblés. */
const tendu = (A, s, y0, y1, X = .22, nx = 11, ny = 13) => {
  const B = A.torso, Z = [];
  for (let i = 0; i <= nx; i++) { const x = i / nx * X, col = [];
    for (let j = 0; j <= ny; j++) { const y = mix(y0, y1, j / ny); let lo = 0, hi = PI / 2; for (let k = 0; k < 9; k++) { const a = (lo + hi) / 2; if (B.at(y, s > 0 ? a : PI - a)[0] < x) lo = a; else hi = a; } col.push(B.at(y, s > 0 ? lo : PI - lo)[2] * s); }
    for (let j = 1; j < ny; j++) { let h = col[j]; for (let a = 0; a < j; a++) for (let b = j + 1; b <= ny; b++) h = Math.max(h, mix(col[a], col[b], (j - a) / (b - a))); col[j] = h; }
    Z.push(col); }
  return (x, y) => { const fx = Math.min(nx - 1e-6, abs(x) / X * nx), fy = Math.min(ny - 1e-6, Math.max(0, (y - y0) / (y1 - y0) * ny)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j; return s * mix(mix(Z[i][j], Z[i + 1][j], u), mix(Z[i][j + 1], Z[i + 1][j + 1], u), v); };
};
/** Cachet de cire : pastille au bord irrégulier, bourrelet, fond frappé. Axe +Z vers l'extérieur. */
const cachet = (R, lobes = 9) => { const K = 9, N = 54, P = [], I = [];
  for (let k = 0; k <= K; k++) for (let j = 0; j < N; j++) { const q = k / K, a = j / N * TAU, r = q * R * (1 + (.07 * sin(lobes * a + .6) + .04 * sin(4 * a + 2) + .025 * sin(13 * a)) * q * q), z = q < .6 ? .0042 : q < .8 ? mix(.0042, .0112, ss(.6, .8, q)) : .0112 * Math.sqrt(Math.max(0, 1 - ((q - .8) / .2) ** 2)); P.push(sin(a) * r, cos(a) * r, z); }
  for (let k = 0; k < K; k++) for (let j = 0; j < N; j++) { const a = k * N + j, b = k * N + (j + 1) % N; I.push(a, b, a + N, b, b + N, a + N); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
/** Pale d'hélice en bois lamellé : pied à l'origine, bout en bas (−Y), corde sur X, bord d'attaque du côté s. gaine : la bande de laiton seule. */
const pale = (L, W, s, { th = .012, n = 12, gaine = false, bout = RED } = {}) => {
  const f = (u, v) => { const c = u * 2 - 1, w = W * mix(.44, 1, ss(0, .5, v)) * (v > .8 ? Math.sqrt(Math.max(0, 1 - ((v - .8) / .2) ** 2)) : 1), x = c * w * s, z = .2 * w * (1 - c * c) + (gaine ? .0025 : 0), q = mix(.4, .13, v) * s; return [x * cos(q) - z * sin(q), -L * (.05 + .95 * v), x * sin(q) + z * cos(q)]; };
  if (gaine) return grid((u, v) => f(mix(.78, 1.035, u), mix(.22, .8, v)), even(3), even(n), () => BRASS, th + .005);
  return grid(f, cells(6, 2), [...even(n).map(([v]) => [v * .8, 0]), [.8, 2], [.835, 2], [.835, 1], [.885, 1], [.93, 1], [.965, 1], [.99, 1], [1, 1]], (i, j, u) => j === 1 ? bout : j ? IVORY : new T.Color(i % 2 ? "#d9a45a" : "#7a3b1e").multiplyScalar(.9 + .1 * sin(u * 37)), th); };
/** Mélange de deux listes de poids [[os, part], …] : k = 0 → a, k = 1 → b. */
const fusion = (a, b, k) => { if (k < .01) return a; const W = new Map(); for (const [n, x] of a) W.set(n, x * (1 - k)); for (const [n, x] of b) W.set(n, (W.get(n) || 0) + x * k); return [...W].filter(x => x[1] > .004); };
/** Point posé sur le crâne : a = 0 devant, 90° à gauche ; th = 0 au sommet. */
const crane = (m, a, th, k = 1.07) => [sin(a) * sin(th) * m.head.a * k, m.head.oy + cos(th) * m.head.a * k * (m.head.sy || 1), cos(a) * sin(th) * m.head.a * k];

/** Fiches : couleurs et tête. s1_x: fiche({ skin, coat, pants, shoe, trim, face: { eyes, brow, hair, mouth, calotte: false } }) (calotte: false si tu sculptes la chevelure).
 *  Garde la forme « s1_x: fiche( ». */
export const FICHES = {
  s1_ombelle: fiche({ skin: "#f1c9a8", coat: IVORY, pants: "#ff6a3d", glove: "#f6e6cb", shoe: IVORY, trim: RED, face: { eyes: "#8a5a2e", brow: "#6a2c16", hair: "#8a3b1e", mouth: "#c8414a", ears: true, angry: -.1, calotte: false } }),
  s1_cachet: fiche({ skin: "#d9a07a", coat: "#fbf1dc", pants: "#fbf1dc", glove: "#1f2a52", shoe: "#b3122e", trim: RED, face: { eyes: "#3a2a5e", brow: "#1b1a2a", hair: "#1b1a2a", mouth: "#b3122e", ears: true, angry: .22, calotte: false } }),
  s1_gaspard: fiche({ skin: "#e9b98f", coat: "#1b2444", pants: "#1b2444", glove: IVORY, shoe: IVORY, trim: BRASS, face: { eyes: "#7d8ea3", brow: "#4a2b1c", hair: "#4a2b1c", mouth: "#9a4a40", ears: true, angry: .16, calotte: false } }),
  s1_mistral: fiche({ skin: "#f4d6c2", coat: IVORY, pants: IVORY, shoe: "#2a2a33", trim: RED, face: { eyes: "#9fc4e6", brow: "#b9a987", hair: "#f2ecd9", mouth: "#b9706a", ears: true, angry: .08, calotte: false } }),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Ombelle = femme, Dame Cachet = femme, Gaspard Hélice = homme, Mistral = fin. */
export const COUPES = {
  // Ombelle : la robe-parachute. Douze fuseaux orange et ivoire gonflés d'air, douze suspentes, un harnais, une poignée rouge.
  s1_ombelle: { morph: "femme", nails: false, glove: true, spec: { bust: .022, waist: .95 }, make(A, c, m) {
    const { skin, glove } = c, hair = m.face.hair, oy = m.head.oy, ORANGE = "#ff6a3d", ROPE = "#bfa678", w = cerceau(A), B = A.torso;
    // sous la coupole, les jambes s'arrêtent au mollet : rien ne peut percer la voilure
    legs(A, [[1.6, .013, IVORY], [1.74, .016], [1.74, .006], [2.02, .006]], { ...S, cap0: true, fold: .004 });
    arms(A, [[-.2, .008, IVORY], [.1, .011], [.6, .009], [1.12, .008], [1.12, .013, glove], [1.2, .01], [2, .006]], { ...S, fold: .003 });
    both(s => { A.band(A.arm[s], 1.135, SAND, { w: .016, h: .004, out: .012 }); A.place(A.arm[s], 1.135, d(90), .017, ball(.0062, 8), BRASS, { ...M, scale: [1, 1, .6] }); });
    A.wrap(B, [[1.035, .004, IVORY], [1.06, .008], [1.25, .009], [1.46, .01], [1.54, .008], [1.54, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    A.band(B, 1.534, IVORY, { w: .014, h: .004, out: .007, ...S });
    // jupe-voilure : elle bombe dès la taille, tombe droit, et chaque fuseau se gonfle jusqu'à l'ourlet festonné
    const lobe = a => abs(cos(6 * a)), top = 1.085, len = a => 1.035 + .03 * lobe(a) ** .7 - .03 * bell(wr(a), .5);
    const der = a => bell(wr(a - PI), .85);
    const R = (v0, a) => { const v = Math.max(0, v0 - .048 * bell(wr(a - PI), .25) * (1 - v0)); return .3 * sin(PI / 2 * Math.min(1, v / .42)) ** .66 + .016 * v + .09 * der(a) * ss(.0, .16, v) + .035 * bell(wr(a), .8) * ss(.5, .95, v) + lobe(a) ** .6 * (.012 * ss(0, .2, v) + .034 * ss(.4, .95, v)) - .032 * ss(.9, 1, v); };
    const at = (v, a, o = 0) => { const y = Math.max(.022, top - len(a) * v), p = B.at(Math.max(.955, y), a, .012), l = Math.hypot(p[0], p[2]) || 1, r = R(v, a) + o; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
    voile(A, (u, v) => at(v, d(15) + u * TAU), cells(12, 8), [...even(22).map(([v]) => [v * .972, 0]), [.972, 1], [1, 1]], (i, j, u) => new T.Color(j ? SAND : i % 2 ? ORANGE : IVORY).multiplyScalar(.82 + .18 * lobe(d(15) + u * TAU) ** .5), w);
    // jupon : un fond plissé, en retrait de l'ourlet ; couchée ou en glissade, on ne voit jamais l'intérieur
    voile(A, (u, v) => { const a = u * TAU, p = at(.92, a, -.055), k = 1 - .93 * v; return [p[0] * k, p[1] + .1 * ss(0, .8, v) + .012 * sin(18 * a) * (1 - v), p[2] * k]; }, even(72), even(4), (i, j, u, v) => new T.Color(IVORY).multiplyScalar(.9 - .3 * v + .08 * sin(18 * u * TAU)), w, { th: .003 });
    // douze suspentes le long des coutures, réunies trois par trois dans quatre mousquetons
    for (let k = 0; k < 12; k++) { const as = d(15 + 30 * k), ac = d(45 + 90 * Math.floor(k / 3));
      A.lock(Array.from({ length: 15 }, (_, q) => { const v = mix(.014, .985, (q / 14) ** 1.25); return at(v, mix(ac, as, ss(0, .2, v)), .0045 + .006 * bell(v - .12, .09)); }), [.0042, .0042], ROPE, { n: 5, m: 34, weight: p => w(p), k0: 1 }); A.solid(O, ball(.0085, 8), BRASS, ...at(.978, as, .005), 0, 0, 0, { weight: w, scale: [1, 1.25, 1], ...M }); }
    for (const a of [45, 135, 225, 315]) { A.place(B, 1.07, d(a), .024, ring(.019, .0044, 18).scale(.64, 1, 1), BRASS, M); A.place(B, 1.094, d(a), .024, ball(.0075, 8), BRASS, M); }
    // harnais : ceinture large, deux bretelles, sangle de poitrine à boucle, et la poignée rouge sur le cœur
    A.band(B, 1.105, SAND, { w: .052, h: .007, out: .015 }); pt(A, 1.105, 0, .05, .06, BRASS, { out: .024, th: .006, e: .3, n: 22, ...M }); pt(A, 1.105, 0, .028, .036, shade(SAND, .78), { out: .03, th: .002, e: .3, n: 16 });
    both((s, i) => A.strap(B, [[1.125, d(21 * i)], [1.26, d(19 * i)], [1.38, d(23 * i)], [1.44, d(40 * i)], [1.466, d(84 * i)], [1.462, d(124 * i)], [1.38, d(157 * i)], [1.26, d(163 * i)], [1.125, d(159 * i)]], .032, SAND, { out: .013, th: .005, m: 54 }));
    A.strap(B, [[1.388, d(-32)], [1.392, d(-12)], [1.392, d(12)], [1.388, d(32)]], .028, SAND, { out: .018, th: .005 }); pt(A, 1.392, 0, .046, .04, BRASS, { out: .025, th: .006, e: .28, n: 22, ...M }); pt(A, 1.392, 0, .024, .02, shade(SAND, .78), { out: .031, th: .002, e: .3, n: 16 });
    A.patch(B, 1.3, d(-20), .042, .088, shade(SAND, .86), { out: .019, th: .004, e: .3 });
    A.place(B, 1.3, d(-20), .029, new T.TorusGeometry(.034, .0078, 8, 20, PI), RED, { rot: PI / 2, ...S }); A.place(B, 1.3, d(-20), .029, new T.CylinderGeometry(.0078, .0078, .083, 8).rotateZ(PI / 2), RED, { rot: PI / 2, ...S });
    // chignon bas roulé, raie au milieu
    skull(A, m, hair, { lim1: line([[0, .27], [.2, .31], [.36, .44], [.45, .58], [.55, .6], [.72, .64], [1, .7]]), lift: (a, t) => mix(.062, .028 + .034 * ss(0, .3, Math.min(abs(a), PI - abs(a))), ss(.02, .22, t)), ripple: .004, waves: 22, twist: 0, taper: .06, ...S });
    for (let k = 0; k < 3; k++) hl(A, Array.from({ length: 9 }, (_, j) => { const t = j / 8, x = (t * 2 - 1) * .088, e = 1 - (t * 2 - 1) ** 2, q = k * TAU / 3 + t * 7, r = .017 * e ** .5; return [x, oy - .098 + .012 * (1 - e) + sin(q) * r, -.112 - .04 * e + cos(q) * r * .8]; }), [.012, .027, .031, .027, .012], k === 1 ? shade(hair, .82) : hair, { n: 9, m: 30, ...S });
    // mèches peignées de la raie jusqu'au chignon
    both((s, i) => { [[[8, 45], [52, 63], [96, 87], [140, 110]], [[9, 30], [62, 50], [104, 73], [146, 98]], [[14, 13], [80, 34], [114, 58], [151, 88]], [[172, 9], [124, 27], [134, 49], [158, 79]], [[172, 27], [150, 38], [155, 54], [166, 74]]].forEach((q, k) => { const P = q.map(([a, t], j) => crane(m, d(a * i), d(t), 1.062 + .012 * (j === 1 || j === 2)));
        hl(A, [...P, [(.052 - .009 * k) * i, oy - .092 + .006 * k, -.138]], [.008, .025, .028, .024, .012], shade(hair, [1, .84, 1.08, .88, 1][k]), { flat: .34, n: 9, m: 20, face: P[0].map((x, j) => x - (j === 1 ? oy : 0)), wind: 0, ...S }); });
      H(A, ring(.0075, .0022, 12), BRASS, .156 * i, oy - .046, .012, { ry: PI / 2, ...M }); H(A, ring(.0125, .0028, 16).scale(.64, 1, 1), BRASS, .156 * i, oy - .066, .012, { ry: PI / 2, ...M }); });
    // bibi « extracteur » : une petite voilure plantée dans les cheveux, penchée sur le côté gauche
    const K = crane(m, d(84), d(27), 1.17), tl = d(22), ph = (x, y, z) => [K[0] + x * cos(tl) + y * sin(tl), K[1] - x * sin(tl) + y * cos(tl), K[2] + z], C = ph(0, .09, 0);
    H(A, voilure(.1, .058, 8, i => i % 2 ? ORANGE : IVORY), "#ffffff", C[0], C[1], C[2], { rz: -tl, ...S }); H(A, ball(.009, 10), BRASS, ...ph(0, .149, 0), M); H(A, ball(.009, 10), BRASS, ...K, M);
    for (let k = 0; k < 8; k++) hl(A, [K, ph(sin(k * TAU / 8) * .099, .09, cos(k * TAU / 8) * .099)], [.0015, .0015], BRASS, { n: 4, m: 1, k0: 1, ...M });
    // l'épingle à chapeau : une embase de laiton posée sur les cheveux, une tige, un anneau où se rejoignent les fils
    H(A, lat([[.0125, -.006], [.0125, .001], [.0095, .004], [.0035, .0055], [.0028, .02]], 16), BRASS, ...crane(m, d(84), d(27), 1.07), { rz: -d(26), ...M }); H(A, ring(.0085, .0024, 16), BRASS, ...K, { rz: -tl, ...M });
    A.shoes({ c: IVORY, sole: SAND, trim: SAND, toe: ORANGE, size: .86, high: .022, heel: .008, ...S });
  } },
  // Dame Cachet : la robe-enveloppe. Un rabat de papier fermé par un cachet de cire, un liseré de la poste aérienne, une lettre en traîne.
  s1_cachet: { morph: "femme", nails: false, glove: true, spec: { bust: .022 }, make(A, c, m) {
    const { skin, glove } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, VELIN = "#fffaf0", COTE = "#eddcb8", BAS = "#f7ebd0", PLI = "#cdb78e", WAX = "#b3122e", BLUE = "#2f6fd6", POSTE = [RED, RED, VELIN, BLUE, BLUE, VELIN], w = trail(A, .85), raide = p => B.weight([0, p[1], p[2]], p[1]), coin = p => fusion(raide(p), B.weight(p), ss(.1, .19, abs(p[0])) * ss(1.3, 1.42, p[1]));
    legs(A, [[-.1, .004, COTE], [2.02, .004]], { fold: 0 }); arms(A, [[-.2, 0, skin], [.66, 0], [.66, .008, glove], [.74, .006], [2, .005]], { fold: .003 });
    A.wrap(B, [[.868, .004, COTE], [1.06, .008], [1.3, .009], [1.44, .01], [1.44, 0, skin], [1.62, 0]], { cap0: true, fold: 0 });
    // fourreau colonne de vélin, à peine évasé ; le rabat du bas de l'enveloppe monte en pointe vers le cachet
    const pli = v => d(4 + 82 * Math.max(0, (v - .01) / .935) ** 1.15);
    const Q = cloth(A, { top: 1.1, len: () => 1.075, flare: v => -.008 * bell(v - .42, .18) + .08 * ss(.5, 1.02, v) ** 1.5, out: .012, folds: 0, depth: 0, calf: .85, U: 56, V: 22, tint: (i, j, v, a) => abs(wr(a)) < pli(v) ? BAS : COTE, mat: "main" });
    const on = (v, a, o) => { const p = Q.at(v, a), l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + o / l), p[1], p[2] * (1 + o / l)]; };
    both((s, i) => A.lock(Array.from({ length: 12 }, (_, k) => { const v = mix(.012, .944, k / 11); return on(v, i * pli(v), .0045); }), [.003, .003], PLI, { n: 5, m: 22, weight: p => w(p), k0: 1 }));
    // liseré de la poste aérienne à l'ourlet : rouge, vélin, bleu, vélin
    voile(A, (u, v) => on(.928 + .072 * v, (u + v / 66) * TAU, .003), cells(66, 1), [[0, 0], [1, 0]], i => POSTE[i % 6], w, { th: .003, mat: "main" });
    // rabat : triangle de papier épais décollé du buste, d'une épaule à l'autre, en pointe jusqu'au-dessus de la taille ; le même, plus court, dans le dos
    const W = .216, haut = x => 1.468 + .012 * ss(.1, W, abs(x)), bord = [x => mix(.05, .016, ss(.05, .2, abs(x))), () => -.136];
    const rabat = (s, tip, n) => { const Z = tendu(A, s, tip - .03, 1.47), zt = bord[s > 0 ? 0 : 1], zp = Z(0, tip) + s * .026, X = (u, v) => { const hw = W * (1 - v), bw = Math.min(.029, hw * .5); return u < .07 ? -hw + u / .07 * bw : u > .93 ? hw - (1 - u) / .07 * bw : mix(-hw + bw, hw - bw, (u - .07) / .86); };
      voile(A, (u, v) => { const x = X(u, v), xt = v < .999 ? x / (1 - v) : 0, y = mix(haut(xt), tip, v); return [x, y, s * Math.max(s * mix(zt(xt), zp, v), s * Z(x, Math.min(y, 1.462)) + .024)]; },
        [[0, 1], [.07, 1], [.07, 0], [.2, 0], [.35, 0], [.5, 0], [.65, 0], [.8, 0], [.93, 0], [.93, 1], [1, 1]], cells(n, 1), (i, j) => i ? POSTE[j % 6] : VELIN, coin, { th: .008, mat: "main" }); return Z; };
    const Z = rabat(1, 1.108, 24); rabat(-1, 1.27, 12);
    // épaules pointues : le papier plié en toit par-dessus chaque épaule, comme deux coins d'enveloppe
    both((s, i) => voile(A, (u, v) => { const x = mix(.106, .232, u); return [i * x, haut(x) + mix(.01, .06, u ** 1.3) * (1 - abs(2 * v - 1)), mix(bord[0](x), bord[1](), v)]; }, [[0, 0], [.45, 0], [.84, 0], [.84, 1], [1, 1]], cells(6, 1), (k, j) => k ? POSTE[(j + 2) % 6] : VELIN, coin, { th: .008, mat: "main" }));
    // le cachet : cire rouge, étoile frappée, deux coulures
    const ys = 1.168, zs = Z(0, ys) + .0325, rx = Math.atan((Z(0, ys + .02) - Z(0, ys - .02)) / .04), sceau = (g, col, x, y, z, k) => A.solid(O, g, col, x, ys + y, zs + z, rx, 0, 0, { weight: raide, mat: "shiny", ...k });
    sceau(cachet(.045), WAX, 0, 0, 0); sceau(starGeo(.021, 5, .44, .16), "#e0314f", 0, 0, .0042);
    for (const [x, y, l, r] of [[-.014, -.045, .032, .0064], [.011, -.042, .019, .005]]) sceau(lat([[0, -l], [r * .9, -l + r * .55], [r, -l + r * 1.5], [r * .62, -l * .35], [r * .5, .006]], 12), WAX, x, y, .002, { scale: [1, 1, .62] });
    // traîne : une feuille de lettre dépliée, neuf lignes d'écriture, un pli, le bas dentelé comme un timbre
    const LIGNE = "#8f9ac6", rows = [[0, 0]]; for (let k = 0; k < 9; k++) { const v = .085 + k * .092 + (k > 4 ? .03 : 0); rows.push([v, 0], [v, k + 1], [v + .022, k + 1], [v + .022, 0]); if (k === 4) rows.push([.5, 0], [.5, -1], [.508, -1], [.508, 0]); } rows.push([.955, 0], [1, 0]);
    const dos = new Map(), zdos = v => { let z = dos.get(v); if (z === undefined) dos.set(v, z = Q.at(Math.min(1, (.034 + 1.024 * v) / 1.075), PI)[2]); return z; };
    voile(A, (u, v) => [(u - .5) * .4, 1.066 - 1.024 * v + (v > .999 ? .014 * abs(sin(u * 20 * PI)) : 0), zdos(v) - .016 - .07 * v - .035 * (1 - abs(2 * v - 1)) - .02 * (2 * u - 1) ** 2],
      cells(20, 2), rows, (i, j) => j < 0 ? PLI : j && i > 1 && i < (j === 1 ? 8 : j === 9 ? 17 : 18 - (j * 5) % 4) && (j === 9 ? i > 11 : (i * 7 + j * 3) % 6 > 0) ? LIGNE : VELIN, w, { th: .004, mat: "main" });
    // ficelle rouge et blanche : à la taille, nouée dans le dos, et en ras-de-cou avec un petit cor de poste
    for (const [y, o, n] of [[1.1, .016, 30], [1.505, .001, 18]]) { A.band(B, y, RED, { w: .011, h: .0045, out: o }); A.pearls(B, y, n, .0046, "#fffaf4", { out: o + .0012, mat: "main" }); }
    A.bow(B, 1.098, PI, .03, RED, { out: .028, tails: 1.5 });
    A.place(B, 1.482, 0, .008, ring(.0105, .0027, 18), BRASS, M); A.place(B, 1.482, 0, .008, lat([[.0027, 0], [.004, .01], [.011, .018]], 14).rotateZ(-PI / 2).translate(.0105, -.0105, 0), BRASS, M); A.place(B, 1.482, 0, .008, new T.CylinderGeometry(.002, .0027, .014, 8).rotateZ(PI / 2).translate(-.016, -.0105, 0), BRASS, M);
    // chignon bas et lisse, raie de côté ; une plume d'oie plantée dedans, un avion en papier posé de travers
    skull(A, m, hair, { lim1: line([[0, .27], [.2, .31], [.36, .44], [.45, .58], [.55, .6], [.72, .64], [1, .7]]), lift: (a, t) => mix(.058, .03 + .028 * ss(0, .24, abs(wr(a - .62))), ss(.02, .22, t)), ripple: 0, twist: 0, taper: .06, nu: 72 });
    H(A, ball(.052, 18), hair, 0, oy - .1, -.142, { scale: [1.2, .86, .8] }); H(A, ring(.036, .0048, 20), RED, 0, oy - .092, -.118, { rx: .5 });
    both((s, i) => { hl(A, [crane(m, d(36 + 10 * i), d(44)), crane(m, d(36 + 50 * i), d(64), 1.085), crane(m, d(92 * i), d(88), 1.08), crane(m, d(140 * i), d(112), 1.06), [.045 * i, oy - .095, -.13]], [.01, .028, .03, .024, .012], hair, { flat: .4, m: 26 });
      H(A, ring(.006, .0018, 10), BRASS, .156 * i, oy - .045, .012, { ry: PI / 2, ...M }); H(A, lat([[0, -.03], [.0075, -.023], [.0085, -.014], [.004, .002], [.0015, .012]], 12), WAX, .156 * i, oy - .062, .012, { mat: "shiny" }); });
    const QUILL = "#fffdf6", ENCRE = "#1f2a52", L = .33, plume = sheet((u, v) => { const x = u * 2 - 1, k = sin(PI * Math.min(1, .03 + (Math.max(0, v - .1) / .9) ** .8 * .96)) ** .55 * (1 - .3 * v) * (x < 0 ? 1 : .6) * ss(.08, .2, v); return [x * (.002 + .054 * k) + .06 * L * v * v, v * L, -.3 * .044 * k * x * x - .1 * L * v * v]; }, 6, 18, { th: .0025, tint: (u, v) => abs(u - .5) < .01 ? "#e4d6b6" : blendColor(QUILL, ENCRE, ss(.78, .93, v + .06 * abs(u - .5))) });
    H(A, plume.rotateY(.25), "#ffffff", .03, oy - .1, -.166, { rx: -.14, rz: -.66 });
    const aile = (i, edge) => grid((u, v) => [i * .058 * u * v, .016 * u * v, mix(.085, -.08, v)], [[0, 0], [.4, 0], [.78, 0], [.78, 1], [1, 1]], even(3), k => k ? edge : VELIN, .002);
    const P = crane(m, d(-52), d(31), 1.1); for (const g of [aile(1, BLUE), aile(-1, RED), sheet((u, v) => [0, -.028 * u * v, mix(.085, -.08, v)], 2, 3, { th: .002, tint: () => "#eadfc6" })]) H(A, g, "#ffffff", P[0] - .012, P[1] + .03, P[2] + .01, { rx: -.5, ry: .5, rz: .85 });
    A.shoes({ c: WAX, sole: VELIN, trim: VELIN, size: .9, high: .036, heel: .01, mat: "shiny" });
  } },
  // Gaspard Hélice : la queue-de-pie dont les deux basques sont deux pales d'hélice en bois verni. Le nœud papillon est une hélice lui aussi.
  s1_gaspard: { morph: "homme", nails: false, glove: true, spec: { shoulder: 19.4, waist: .9, chest: .97, arm: .84, fore: .92 }, make(A, c, m) {
    const { skin, coat, pants } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, WHITE = "#fffdf8", hips = { weight: [["Hips", 1]] };
    legs(A, [[-.1, .012, pants], [.6, .013], [1.5, .012], [2.02, .016]], { ...S, fold: .003 }); both(s => cord(A, A.leg[s], [[.04, d(88)], [.7, d(88)], [1.4, d(88)], [1.97, d(88)]], .011, BRASS, .0125, { th: .002 }));
    arms(A, [[-.2, .012, coat], [.02, .017], [.9, .014], [1.6, .014], [1.6, .011, WHITE], [1.74, .011], [1.74, .006, IVORY], [2, .006]], { ...S, fold: .004 });
    A.wrap(B, [[.868, .012, pants], [1.055, .013], [1.055, .018, IVORY], [1.2, .016], [1.33, .015], [1.33, .01, WHITE], [1.49, .01], [1.49, 0, skin], [1.62, 0]], { cap0: true, fold: .002 });
    // gilet ivoire : fermé en biais par quatre petits boutons de laiton, deux pointes en bas
    A.strap(B, [[1.31, d(13)], [1.22, d(4)], [1.12, d(-6)], [1.06, d(-11)]], .006, shade(IVORY, .8), { out: .019, th: .002 }); for (let k = 0; k < 4; k++) A.place(B, 1.265 - k * .058, d(6 - 5.2 * k), .021, ball(.0068, 9), BRASS, { ...M, scale: [1, 1, .6] });
    both((s, i) => A.patch(B, 1.05, d(15 * i), .085, .05, IVORY, { out: .018, th: .004, e: .5, rot: -.5 * i, n: 20 }));
    // veste bleu nuit, courte devant, plus longue dans le dos ; revers châle ivoire
    voile(A, (u, v) => { const a = mix(d(23), d(337), u); return B.at(mix(1.474, mix(1.16, 1.052, ss(d(55), d(120), abs(wr(a)))), v), a, .019 + .01 * v); }, even(48), even(10), () => coat, p => B.weight(p, p[1]), { th: .008 });
    both((s, i) => { A.strap(B, [[1.478, d(62 * i)], [1.455, d(36 * i)], [1.38, d(24.5 * i)], [1.28, d(24 * i)], [1.2, d(26 * i)], [1.172, d(27 * i)]], q => .02 + .036 * sin(PI * Math.min(1, q * 1.05)) ** .7, IVORY, { out: .035, th: .006, m: 26, ...S }); A.place(B, 1.185, d(33 * i), .033, ball(.0085, 10), BRASS, { ...M, scale: [1, 1, .6] }); A.band(A.arm[s], 1.58, shade(coat, 1.5), { w: .012, h: .003, out: .015, ...S }); A.place(A.arm[s], 1.66, d(90), .014, ball(.0055, 8), BRASS, M); });
    // col cassé et plastron ; le nœud papillon est une petite hélice bipale à moyeu de laiton, inclinée
    A.collar(WHITE, { y: 1.508, rx: .068, rz: .066, r: .019, tilt: .08, flat: 1.5 }); pt(A, 1.4, 0, .1, .15, WHITE, { out: .0125, th: .003, e: .5, n: 22 }); for (const y of [1.39, 1.345]) A.place(B, y, 0, .017, ball(.0048, 8), BRASS, M);
    for (const k of [0, PI]) A.place(B, 1.474, 0, .034, pale(.074, .019, 1, { th: .006, n: 6 }).rotateZ(k), "#ffffff", { rot: PI / 2 + d(20), ...S }); A.place(B, 1.474, 0, .036, lat([[.0115, -.006], [.0115, 0], [.0105, .004], [.006, .011], [0, .014]], 14).rotateX(PI / 2), BRASS, M);
    // moyeu de laiton dans le dos, à la taille : six boulons, un cône ; les deux pales tiennent au bassin et s'écartent des jambes
    const yh = 1.08, zh = B.at(yh, PI, .034)[2];
    A.solid(O, lat([[0, 0], [.05, 0], [.05, .009], [.048, .012], [.028, .012], [.024, .014], [.018, .023], [.009, .03], [0, .032]], 26).rotateX(-PI / 2), BRASS, 0, yh, zh, 0, 0, 0, { ...hips, ...M }); for (let k = 0; k < 6; k++) A.solid(O, ball(.0058, 8), shade(BRASS, .8), sin(k * TAU / 6) * .038, yh + cos(k * TAU / 6) * .038, zh - .013, 0, 0, 0, { ...hips, ...M });
    both((s, i) => { for (const g of [0, 1]) A.solid(O, pale(.6, .074, i, { gaine: !!g }), "#ffffff", .01 * i, yh, zh - .004, d(13), 0, d(27) * i, { ...hips, ...(g ? M : S) }); });
    // écharpe d'aviateur en soie blanche : courte, figée dans le vent, derrière l'épaule gauche (à droite, elle passerait devant la visée)
    A.collar(WHITE, { y: 1.5, rx: .082, rz: .078, r: .02, tilt: .1, open: 1.5, flat: 1.2, ...S });
    A.lock([[.055, 1.5, -.1], [.13, 1.525, -.16], [.21, 1.485, -.21], [.29, 1.53, -.26], [.365, 1.498, -.305], [.41, 1.522, -.335]], [.02, .044, .054, .052, .05, .044], WHITE, { bone: "Spine2", n: 12, m: 30, flat: .1, face: [0, 1, .25], k0: 1, ...S });
    // cheveux gominés, raie de côté ; fine moustache en pointes
    skull(A, m, hair, { lim1: line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .61], [1, .69]]), lift: .05, taper: .05, ripple: 0, nu: 64, nv: 18, ...S });
    for (let k = 0; k < 7; k++) { const q = k / 6, th = d(mix(50, 16, q)), e = .86 + .14 * sin(k * 2.4); hl(A, [crane(m, d(42 + 70 * q * q), th + d(14 * q), 1.06), crane(m, d(mix(14, 30, q)), th - d(mix(9, 2, q)), mix(1.16, 1.085, q)), crane(m, d(-mix(28, 10, q)), th + d(4), mix(1.12, 1.075, q)), crane(m, d(-mix(78, 60, q)), th + d(mix(24, 40, q)), 1.075), crane(m, d(-mix(118, 150, q)), th + d(mix(46, 80, q)), 1.03)], [.012, .027, .03, .026, .008], blendColor(hair, "#6b4128", .5 * e - .3), { n: 10, m: 24, flat: .5, face: [0, 1, .2], ...S }); }
    for (let k = 0; k < 3; k++) hl(A, [crane(m, d(48), d(46 - k * 15), 1.05), crane(m, d(72), d(60 - k * 12), 1.07), crane(m, d(108), d(78 - k * 6), 1.06), crane(m, d(150), d(96 - k * 4), 1.035)], [.01, .024, .026, .008], k % 2 ? hair : shade(hair, 1.25), { n: 9, m: 18, flat: .42, ...S });
    both((s, i) => hl(A, [[.002 * i, oy - .0305, .151], [.022 * i, oy - .033, .148], [.044 * i, oy - .0285, .139], [.058 * i, oy - .018, .132], [.066 * i, oy - .004, .127]], [.0048, .0058, .0042, .0024, .0008], hair, { n: 7, m: 14 }));
    A.shoes({ c: IVORY, sole: pants, trim: pants, toe: pants, laces: pants, size: 1, high: .022, heel: .008, ...S });
  } },
  // Mistral : une ligne blanche très fine, et une seule manche démesurée, rayée rouge et blanc. Une manche à air.
  s1_mistral: { morph: "fin", nails: false, spec: { shoulder: 18 }, make(A, c, m) {
    const { skin } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, L = A.arm.Left, R = A.arm.Right, GRAPH = "#2a2a33", WHITE = "#fffaf4";
    // pantalon palazzo ivoire, une bande rouge sur la jambe droite seulement : elle répond à la manche
    legs(A, [[-.1, .012, IVORY], [.3, .014], [.62, .024], [1, .044], [1.6, .062], [1.94, .072], [1.94, .012, GRAPH], [2.02, .012]], { ...S, fold: .005 });
    A.strap(A.leg.Right, [[.66, d(48)], [1, d(48)], [1.4, d(48)], [1.7, d(48)], [1.925, d(48)]], .05, RED, { th: .003, ...S });
    // tunique sans col, jusqu'à mi-cuisse, fendue sur les côtés ; manche droite ajustée, graphite, trois anneaux rouges
    A.wrap(B, [[.868, .012, IVORY], [1.06, .014], [1.3, .013], [1.47, .011], [1.47, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: .002 }); A.band(B, 1.466, IVORY, { w: .014, h: .0045, out: .011, ...S });
    for (const a of [0, PI]) cloth(A, { top: 1.065, a0: a - d(79), a1: a + d(79), len: x => .31 - .05 * ss(.7, 1, abs(wr(x - a)) / d(79)) ** 2, flare: v => .012 + .026 * v, out: .016, folds: 0, depth: 0, U: 26, V: 8, tint: () => IVORY });
    belt(A, 1.072, GRAPH, { w: .02, h: .005, out: .018, buckle: BRASS, bw: .036, bh: .03 });
    A.wrap(R, [[-.2, .01, GRAPH], [.05, .012], [1, .009], [1.8, .008], [1.8, 0, skin], [2.02, 0]], { ...S, fold: .003 }); for (const u of [1.4, 1.5, 1.6]) A.band(R, u, RED, { w: .009, h: .0035, out: .0085, ...S });
    // la manche à air : un cerceau de laiton de 30 cm fixé à l'épaule, cinq bandes, 9 cm au poignet. Pas de bras dedans : rien ne peut percer.
    A.wrap(L, [[-.2, .011, IVORY], [.03, .011]], { ...S, cap1: true, fold: 0 }); A.wrap(L, [[1.86, 0, skin], [2.02, 0]], { fold: 0 });
    const N = 30, U1 = 1.93, rows = [], us = [], V3 = p => new T.Vector3(...p), SOMBRE = "#8f1626";
    const tour = (u, rr) => { const v = A.v(L, u), P = [0, 1, 2, 3].map(k => V3(L.at(v, k * PI / 2, 0))), o = P[0].clone().add(P[1]).add(P[2]).add(P[3]).multiplyScalar(.25), up = P[1].clone().sub(o), rin = P[3].distanceTo(o), f = P[0].clone().sub(o).normalize(); up.normalize();
      const r = rr ?? mix(.15, .045, (u / U1) ** .92), e = Math.max(0, r - rin - mix(.012, .017, u / U1)); return { o, up, f, r, e, p: Array.from({ length: N }, (_, j) => { const a = j / N * TAU, q = e * sin(a) + Math.sqrt(Math.max(0, r * r - e * e * cos(a) ** 2)); return o.clone().addScaledVector(up, q * sin(a)).addScaledVector(f, q * cos(a)).toArray(); }) }; };
    const add = (u, col, x = {}) => { rows.push({ p: tour(u, x.r).p, c: col, k: j => (x.k ?? 1) * (.9 + .1 * sin(j / N * TAU)), ...(x.cut ? { cut: true } : {}) }); us.push(u); };
    add(.012, SOMBRE, { r: .143, k: .8 }); for (let b = 0; b < 5; b++) for (let q = 0; q <= 5; q++) add(mix(0, U1, (b + q / 5) / 5), b % 2 ? WHITE : RED, { cut: !q });
    add(U1, SOMBRE, { r: .036, cut: true, k: .8 }); add(U1 - .05, SOMBRE, { r: .03, k: .7 });
    A.loft(rows, { cap0: -.07, flip: "auto", ...S, weight: (p, i) => { const k = ss(0, .42, us[i]); return [["Spine2", 1 - k], ...L.weight(p, Math.max(.12, A.v(L, us[i]))).map(([b, x]) => [b, x * k])].filter(x => x[1] > .004); } });
    const C = tour(0), e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(C.f, C.up, new T.Vector3().crossVectors(C.f, C.up))), hc = C.o.clone().addScaledVector(C.up, C.e);
    A.solid(O, new T.TorusGeometry(.15, .009, 8, 44), BRASS, hc.x, hc.y, hc.z, e.x, e.y, e.z, { weight: [["Spine2", 1]], ...M });
    // sur l'épaule droite, une petite girouette de laiton : sa flèche pointe vers la manche
    const G = A.pin(R, .02, d(90), .01), vane = (g, x, y, z) => A.solid(G.p, g, BRASS, x, y, z, 0, 0, 0, { weight: G.w, ...M }), tige = (l, r = .0018) => new T.CylinderGeometry(r, r, l, 6);
    vane(tige(.05, .0022), 0, .025, 0); vane(ball(.0045, 8), 0, .004, 0); vane(tige(.04).rotateZ(PI / 2), 0, .022, 0); vane(tige(.04).rotateX(PI / 2), 0, .022, 0); for (const [x, z] of [[.022, 0], [-.022, 0], [0, .022], [0, -.022]]) vane(ball(.0042, 8), x, .022, z);
    vane(tige(.07).rotateZ(PI / 2), .004, .046, 0); vane(new T.ConeGeometry(.0075, .02, 8).rotateZ(-PI / 2), .047, .046, 0); vane(sheet((u, v) => [-.04 + .02 * u, .046 + (v - .5) * .022 * (1 - u * .6), 0], 2, 2, { th: .0016 }), 0, 0, .0008); vane(ball(.0052, 8), 0, .051, 0);
    // cheveux platine plaqués par un coup de vent : toutes les mèches filent vers la droite
    skull(A, m, hair, { lim1: line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .61], [1, .69]]), lift: .045, taper: .05, ripple: 0, nu: 64, nv: 18, ...S });
    const dir = (a, th) => [sin(a) * sin(th), cos(th), cos(a) * sin(th)], arc = (S0, E0, x, f) => { const p = S0.map((s, i) => mix(s, E0[i], x) + (i === 1 ? .55 * sin(PI * x) : 0)), l = Math.hypot(...p) / (m.head.a * f); return [p[0] / l, oy + p[1] / l * m.head.sy, p[2] / l]; };
    for (let k = 0; k < 11; k++) { const q = k / 10, g = 1 + .2 * sin(k * 2.3 + 1), S0 = dir(d(mix(46, 152, q)), d(mix(52, 40, q))), E0 = dir(d(mix(-60, -168, q)), d(mix(66, 82, q))), E = arc(S0, E0, 1, 1.07);
      hl(A, [arc(S0, E0, 0, 1.045), arc(S0, E0, .3, 1.1), arc(S0, E0, .62, 1.105), arc(S0, E0, .88, 1.085), E, [E[0] - .045 * g, E[1] + .014 + .016 * sin(k * 1.7), E[2] - .02 - .03 * q], [E[0] - .092 * g, E[1] + .044 + .026 * sin(k * 1.7), E[2] - .05 - .06 * q]], [.008, .021, .024, .022, .018, .011, .0015], k % 3 === 1 ? shade(hair, .92) : hair, { n: 8, m: 30, flat: .5, face: [0, 1, .1], wind: 0, ...S }); }
    A.shoes({ c: GRAPH, sole: WHITE, trim: WHITE, laces: GRAPH, size: 1, high: .03, heel: .006 });
  } },
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_ombelle", "Ombelle", "super", true],
  ["s1_cachet", "Dame Cachet", "epic", false],
  ["s1_gaspard", "Gaspard Hélice", "epic", true],
  ["s1_mistral", "Mistral", "hard", false],
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches). Lignes d'attente : choisis la tienne.
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_ombelle: ["mannequin", { ex: "serein", h: [.2, -.26], s: [-.13, .16], yaw: -.18, lk: .05, l: [.75, -.7, .1, -.55, -.7, .4], r: [-.62, -.72, .06, -.5, -.8, .28], F: null, H: { L: { p: [.168, 1.1, .1], f: [-.6, -.7, .25], n: [-.78, 0, -.62], curl: "loose" }, R: { p: [-.355, .9, .11], f: [-.42, -.9, .2], n: [.92, -.1, -.35], curl: "loose" } }, g: [[7.5, 3, 1.6, .9, { h: [.26, .1], s: [-.15, -.02] }]] }],
  s1_cachet: ["coeur", { ex: "proud", yaw: .22, h: [.16, -.24], lk: .07 }],
  s1_gaspard: ["poches", { ex: "smirk", s: [.07, .06], h: [.08, -.4], yaw: .26, lk: .1, H: { L: { p: [.172, 1.0, .075], f: [-.1, -1, .2], n: [-1, 0, -.05], curl: "loose" }, R: { p: [-.172, 1.0, .075], f: [.1, -1, .2], n: [1, 0, -.05], curl: "loose" } } }],
  s1_mistral: ["mannequin", { ex: "serein", l: [.9, -.2, .34, .92, -.13, .36], h: [.1, .2], s: [-.1, .12], yaw: -.2, lk: .05, F: { L: "rest", R: "rest" }, g: [[9, 3.2, 2, 1.3, { l: [.56, -.82, .06, .42, -.9, .1], h: [.02, .2] }]] }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_ombelle: "longue",
  s1_cachet: "longue",
};
