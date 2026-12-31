// Vague 3, lot « tenues-a » : collection « Haute Altitude ». Tout ce qui vole devient une robe : une voilure, une lettre
// par avion, une hélice, une manche à air. Mêmes repères et mêmes outils que sugarParade.js. Trois appels de dessin par tenue.
// Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-a node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, ss, mix, bell, starGeo, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, ball, ring, lat, H, hl, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { trail, even, cells, grid, skull, cord } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, wr = a => Math.atan2(sin(a), cos(a));
const IVORY = "#fff6ea", BRASS = "#c98f3e", SAND = "#d8c39a", RED = "#e3263a", S = { mat: "satin" }, M = { mat: "metal" };

// ---------- Outils ----------
/** Petite voilure : n fuseaux, sommet en haut, bord festonné, bord posé à y = 0. */
const voilure = (R, h, n, tint, th = .003) => grid((u, v) => { const a = u * TAU, g = abs(sin(n / 2 * a)), r = R * sin(v * PI / 2) ** .9 * (1 + .08 * g ** .6 * v * v); return [sin(a) * r, h * cos(v * PI / 2) ** .8 - .12 * R * g * v ** 4, cos(a) * r]; },
  cells(n, 3), even(7), (i, j, u) => new T.Color(tint(i)).multiplyScalar(.84 + .16 * abs(sin(n / 2 * u * TAU)) ** .5), th);
/** Étoffe libre : f(u, v) → point, grille U × V, teinte tint(clé de colonne, clé de rangée, u, v), poids w(point, u, v). */
const voile = (A, f, U, V, tint, w, { th = .006, mat = "satin" } = {}) => { const N = U.length * V.length, P = []; let k = 0;
  // l'envers a exactement les poids de l'endroit : même très plié, le tissu ne se traverse pas lui-même
  return A.solid(O, grid(f, U, V, tint, th), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: p => { const i = k++; return i < N ? P[i] = w(p, U[i % U.length][0], V[i / U.length | 0][0]) : P[i % N]; }, mat }); };
/** Quatre os au plus par point. La plus petite part est retirée à toutes les autres : le passage d'un os à l'autre reste continu, sans cassure dans l'étoffe.
 *  part : quelle portion en retirer (moins de 1 là où cinq os pèsent presque autant : tout retirer donnerait le point à un seul os). */
const quatre = (L, part = 1) => { L.sort((a, b) => b[1] - a[1]); const e = L.length > 4 ? L[4][1] * part : 0, K = L.slice(0, 4).map(([b, x]) => [b, x - e]), s = K.reduce((a, x) => a + x[1], 0); return K.map(([b, x]) => [b, x / s]).filter(x => x[1] > .002); };
/** Poids d'une jupe à cerceaux : le dos tient au bassin ; le devant suit les cuisses, puis les mollets en bas, pour recouvrir les genoux pliés. */
const cerceau = (A, avant = .58, arriere = .1) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; return p => { if (p[1] > 1.03) return A.torso.weight(p, p[1]);
  const r = Math.max(.24, Math.hypot(p[0], p[2])), f = ss(-.35, .75, p[2] / r), h = (mix(arriere, avant, f) + .115 * ss(.6, .95, p[2] / r) * ss(.1, .3, hy - p[1])) * ss(-.05, .25, hy - p[1]), l = ss(-.9 * r, .9 * r, p[0]), q = .5 * ss(ky + .2, ky - .34, p[1]);
  // un seul mollet par point, jamais les deux : au milieu du devant, sa part revient au bassin (quatre os au plus, aucune cassure dans l'ourlet)
  const g = h * l * (1 - q), x = h * (1 - l) * (1 - q), mg = h * l * q * ss(.5, .9, l), md = h * (1 - l) * q * ss(.5, .9, 1 - l); return [["Hips", 1 - g - x - mg - md], ["LeftUpLeg", g], ["RightUpLeg", x], ["LeftLeg", mg], ["RightLeg", md]].filter(x => x[1] > .003); }; };
/** Poids d'une jupe étroite sans jambes dessous : d'une jambe à l'autre, le partage se fait sur toute la largeur. L'étoffe reste tendue au lieu de mouler les cuisses.
 *  Accroupi et en glissade, la jambe gauche est repliée en arrière : devant, l'ourlet suit donc un peu plus la jambe droite, sinon il partirait derrière elle. */
const fourreau = (A, large = .17, mollet = .85) => { const hy = A.at("LeftUpLeg").y, ky = A.at("LeftLeg").y; return p => { if (p[1] > 1.03) return A.torso.weight(p, p[1]);
  const h = ss(-.055, .1, hy - p[1]) * .97, l = ss(-large, large, p[0]) * (1 - .45 * ss(0, .14, p[2])), q = ss(ky + .13, ky - .18, p[1]) * mollet; return quatre([["Hips", 1 - h], ["LeftUpLeg", h * l * (1 - q)], ["RightUpLeg", h * (1 - l) * (1 - q)], ["LeftLeg", h * l * q], ["RightLeg", h * (1 - l) * q]], .5); }; };
/** Tour du bassin sous une jupe, calculé une seule fois : point du buste à la hauteur y (jamais plus bas que .955), décollé de .012. */
const bassin = (B, n = 180) => { const L = Array.from({ length: n + 1 }, (_, k) => B.at(.955, k / n * TAU, .012)); return (y, a) => { if (y > .955) return B.at(y, a, .012); const x = ((a / TAU) % 1 + 1) % 1 * n, i = x | 0, k = x - i, p = L[i], q = L[i + 1]; return [mix(p[0], q[0], k), y, mix(p[2], q[2], k)]; }; };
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
/** Pale d'hélice en bois lamellé : pied à l'origine, bout en bas (−Y), corde sur X, bord d'attaque du côté s. Volume fermé à section ovale : aucun bord vif.
 *  gaine : la bande de laiton du bord d'attaque seule. */
const pale = (L, W, s, { th = .014, n = 14, gaine = false, bout = RED } = {}) => {
  const large = v => W * mix(.3, 1, ss(0, .5, v)) * (v > .8 ? Math.sqrt(Math.max(0, 1 - ((v - .8) / .2) ** 2)) : 1);
  const f = (t0, v) => { const t = gaine ? PI + (t0 - PI) * ss(.2, .42, v) : t0, w = large(v) + (gaine ? .0022 : 0), c = -cos(t), x = c * w * s, z = .2 * w * (1 - c * c) + sin(t) * (th / 2 + (gaine ? .0022 : 0)) * Math.min(1, w / (.35 * W)), q = mix(.4, .13, v) * s; return new T.Vector3(x * cos(q) - z * sin(q), -L * (.05 + .95 * v), x * sin(q) + z * cos(q)); };
  const U = []; if (gaine) for (let k = 0; k <= 12; k++) U.push([mix(d(128), d(232), k / 12), 1]); else for (let k = 0; k < 12; k++) { const g = i => Math.acos(1 - i / 3), A = k < 6 ? g(k) : TAU - g(12 - k), B = k < 6 ? g(k + 1) : TAU - g(11 - k); for (let q = 0; q < 3; q++) U.push([mix(A, B, q / 2), k < 6 ? k : 11 - k]); }
  const V = gaine ? even(n).map(([v]) => [mix(.2, .8, v), 0]) : [...even(n).map(([v]) => [v * .8, 0]), [.8, 2], [.835, 2], [.835, 1], ...[.87, .9, .93, .955, .975, .99, 1].map(v => [v, 1])], P = [], N = [], C = [], I = [], du = new T.Vector3(), dv = new T.Vector3(), col = new T.Color(), m = U.length;
  for (const [v, j] of V) for (const [t, i] of U) { const p = f(t, v), w = Math.min(v, .985); du.copy(f(t + .02, w)).sub(f(t - .02, w)); dv.copy(f(t, w + .004)).sub(f(t, w - .004)); du.cross(dv).normalize().multiplyScalar(-s); P.push(p.x, p.y, p.z); N.push(du.x, du.y, du.z);
    col.set(gaine ? BRASS : j === 1 ? bout : j ? IVORY : i % 2 ? "#d9a45a" : "#7a3b1e"); if (!gaine && !j) col.multiplyScalar(.93 + .07 * sin(t * 11 + v * 2)); C.push(col.r, col.g, col.b); }
  for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < m - 1; i++) { const o = j * m + i; if (s < 0) I.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); else I.push(o, o + m, o + 1, o + 1, o + m, o + m + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
/** Pièces cachées sous une jupe (bas de jambe, chaussures) : elles suivent le tissu et non la jambe. Rien ne peut donc le traverser. w(côté) : poids du tissu, à gauche (1) et à droite (-1). */
const dessous = (A, mat, faire, w) => { const L = A.lot(mat), k0 = L.w.length, P = { 1: w(1), "-1": w(-1) }; faire(); for (let k = k0; k < L.w.length; k++) L.w[k] = P[L.pos[k * 3] > 0 ? 1 : -1]; };
/** Mains de la tenue (coupe : hands: false). fore: false : poses réglées avec l'avant-bras mesuré sans la naissance des doigts (voir guard.js). */
const mains = (A, c, gants) => A.hands({ color: c.glove, nails: false, glove: gants, fore: false });
/** Mélange de deux listes de poids [[os, part], …] : k = 0 → a, k = 1 → b. */
const fusion = (a, b, k, part) => { if (k < .01) return a; const W = new Map(); for (const [n, x] of a) W.set(n, x * (1 - k)); for (const [n, x] of b) W.set(n, (W.get(n) || 0) + x * k); return quatre([...W], part); };
/** Bout de soulier rapporté : il épouse la tige (anneaux de trente points écrits par A.shoes à partir de k0) et s'arrête net à z0 devant la cheville, sous un passepoil. */
const bout = (A, pos, k0, s, c, fil, z0 = .12) => { const F = A.at(s + "Foot"), B = A.at(s + "ToeBase"), zt = Math.hypot(B.x - F.x, B.z - F.z), fx = (B.x - F.x) / zt, fz = (B.z - F.z) / zt, avant = p => (p[0] - F.x) * fx + (p[2] - F.z) * fz;
  const pt3 = (r, j) => { const k = (k0 + r * 30 + (j % 30 + 30) % 30) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; }, m3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
  const tige = (r, t) => { const q = t / TAU * 30, j = Math.floor(q), i = Math.min(8, Math.floor(r)); return m3(m3(pt3(i, j), pt3(i, j + 1), q - j), m3(pt3(i + 1, j), pt3(i + 1, j + 1), q - j), r - i); };
  let R = 9; while (R > 5 && avant(tige(R, 0)) < z0 + .0005) R -= .05; const bord = r => { let lo = 0, hi = PI; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (avant(tige(r, m)) > z0) lo = m; else hi = m; } return lo; };
  const f = (u, v, o = .0026) => { const r = mix(5, R, v), p = tige(r, (u * 2 - 1) * bord(r)), n = [p[0] - F.x - fx * .1, p[1] - .02, p[2] - F.z - fz * .1], l = Math.hypot(...n); return p.map((x, i) => x + n[i] / l * o); };
  const w = p => { const k = ss(zt - .03, zt + .035, avant(p)); return [[s + "Foot", 1 - k], [s + "ToeBase", k]].filter(x => x[1] > .004); };
  voile(A, f, even(16), even(9), () => c, w, { th: .0024 }); A.lock([...even(9).map(([v]) => f(0, v)), ...even(9).slice(1).map(([v]) => f(1, 1 - v))], [.0024, .0024], fil, { ...M, n: 6, m: 40, k0: 1, weight: w }); };
/** Point posé sur le crâne : a = 0 devant, 90° à gauche ; th = 0 au sommet. */
const crane = (m, a, th, k = 1.07) => [sin(a) * sin(th) * m.head.a * k, m.head.oy + cos(th) * m.head.a * k * (m.head.sy || 1), cos(a) * sin(th) * m.head.a * k];

/** Fiches : couleurs et tête. s1_x: fiche({ skin, coat, pants, shoe, trim, face: { eyes, brow, hair, mouth, calotte: false } }) (calotte: false si tu sculptes la chevelure).
 *  Garde la forme « s1_x: fiche( ». */
export const FICHES = {
  s1_ombelle: fiche({ skin: "#f1c9a8", coat: IVORY, pants: "#ff6a3d", glove: "#f6e6cb", shoe: IVORY, trim: RED, face: { eyes: "#8a5a2e", brow: "#6a2c16", hair: "#8a3b1e", mouth: "#c8414a", ears: true, angry: -.1, calotte: false } }),
  s1_cachet: fiche({ skin: "#d9a07a", coat: "#fbf1dc", pants: "#fbf1dc", glove: "#1f2a52", shoe: "#b3122e", trim: RED, face: { eyes: "#3a2a5e", brow: "#1b1a2a", hair: "#1b1a2a", mouth: "#b3122e", ears: true, angry: -.05, calotte: false } }),
  s1_gaspard: fiche({ skin: "#e9b98f", coat: "#1c264c", pants: "#161d3a", glove: IVORY, shoe: IVORY, trim: BRASS, face: { eyes: "#7d8ea3", brow: "#4a2b1c", hair: "#4a2b1c", mouth: "#9a4a40", ears: true, angry: -.04, calotte: false } }),
  s1_mistral: fiche({ skin: "#eebf9f", coat: IVORY, pants: IVORY, shoe: "#2a2a33", trim: RED, face: { eyes: "#8fbbe4", brow: "#7d673f", hair: "#d2b37b", mouth: "#c25a58", ears: true, angry: -.03, calotte: false } }),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Ombelle = femme, Dame Cachet = femme, Gaspard Hélice = homme, Mistral = fin. */
export const COUPES = {
  // Ombelle : la robe-parachute. Douze fuseaux orange et ivoire gonflés d'air, douze suspentes, un harnais, une poignée rouge.
  s1_ombelle: { morph: "femme", nails: false, glove: true, hands: false, spec: { bust: .022, waist: .95 }, make(A, c, m) {
    const { skin, glove } = c, hair = m.face.hair, oy = m.head.oy, ORANGE = "#ff6a3d", ROPE = "#bfa678", w = cerceau(A), B = A.torso, H0 = bassin(B);
    arms(A, [[-.2, .008, IVORY], [.1, .011], [.6, .009], [1.12, .008], [1.12, .013, glove], [1.2, .01], [1.78, .007], [1.9, .002], [1.985, -.01]], { ...S, fold: .003 });
    both(s => { A.band(A.arm[s], 1.135, SAND, { w: .016, h: .004, out: .012 }); A.place(A.arm[s], 1.135, d(90), .017, ball(.0062, 8), BRASS, { ...M, scale: [1, 1, .6] }); });
    A.wrap(B, [[1.035, .004, IVORY], [1.06, .008], [1.25, .009], [1.46, .01], [1.54, .008], [1.54, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    A.band(B, 1.534, IVORY, { w: .014, h: .004, out: .007, ...S });
    // jupe-voilure : elle bombe dès la taille, tombe droit, et chaque fuseau se gonfle jusqu'à l'ourlet festonné
    const lobe = a => abs(cos(6 * a)), top = 1.085, len = a => 1.035 + .03 * lobe(a) ** .7 - .008 * bell(wr(a), .5);
    const der = a => bell(wr(a - PI), .85);
    const R = (v0, a) => { const v = Math.max(0, v0 - .048 * bell(wr(a - PI), .25) * (1 - v0)); return .3 * sin(PI / 2 * Math.min(1, v / .42)) ** .66 + .016 * v + .09 * der(a) * ss(.0, .16, v) + .035 * bell(wr(a), .8) * ss(.5, .95, v) + lobe(a) ** .6 * (.012 * ss(0, .2, v) + .034 * ss(.4, .95, v)) - .032 * ss(.9, 1, v); };
    const at = (v, a, o = 0) => { const y = Math.max(.022, top - len(a) * v), p = H0(y, a), l = Math.hypot(p[0], p[2]) || 1, r = R(v, a) + o; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
    voile(A, (u, v) => at(v, d(15) + u * TAU), cells(12, 8), [...even(22).map(([v]) => [v * .972, 0]), [.972, 1], [1, 1]], (i, j, u) => new T.Color(j ? SAND : i % 2 ? ORANGE : IVORY).multiplyScalar(.82 + .18 * lobe(d(15) + u * TAU) ** .5), w);
    // jupon : un fond plissé, en retrait de l'ourlet ; couchée ou en glissade, on ne voit jamais l'intérieur. Son bord suit l'ourlet, son milieu reste entre les jambes.
    const milieu = [["Hips", .8], ["LeftUpLeg", .1], ["RightUpLeg", .1]], fond = p => { const r = Math.hypot(p[0], p[2]) || 1, k = .46 / r; return fusion(w([p[0] * k, .05, p[2] * k]), milieu, .45 + .55 * ss(.3, .05, r)); };
    voile(A, (u, v) => { const a = u * TAU, p = at(.92, a, -.14), k = 1 - .985 * v; return [p[0] * k, p[1] + .1 * ss(0, .8, v) + .012 * sin(18 * a) * (1 - v), p[2] * k]; }, even(72), even(4), (i, j, u, v) => new T.Color(IVORY).multiplyScalar(.9 - .3 * v + .08 * sin(18 * u * TAU)), fond, { th: .003 });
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
    // bottines basses, portées par l'ourlet : on ne les voit que par-dessous, jamais à travers la voilure
    dessous(A, "satin", () => A.shoes({ c: IVORY, sole: SAND, trim: SAND, toe: ORANGE, size: .72, high: .022, heel: .008, ...S }), i => fusion(w([.1 * i, .05, .26]), [["Hips", 1]], .3)); mains(A, c, true);
  } },
  // Dame Cachet : la robe-enveloppe. Un rabat de papier fermé par un cachet de cire, un liseré de la poste aérienne, une lettre en traîne.
  s1_cachet: { morph: "femme", nails: false, glove: true, hands: false, spec: { bust: .022 }, make(A, c, m) {
    const { skin, glove } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, VELIN = "#fffdf6", COTE = "#e2cb9c", BAS = "#f1e1bd", WAX = "#b3122e", BLUE = "#2f6fd6", POSTE = [RED, VELIN, BLUE, VELIN], long = fourreau(A), w = p => p[2] < 0 ? fusion(long(p), [["Hips", 1]], .48 * bell(p[0], .1) * bell(p[1] - .64, .15), .5) : long(p), raide = p => B.weight([0, p[1], p[2]], p[1]), coin = p => fusion(raide(p), B.weight(p), ss(.1, .19, abs(p[0])) * ss(1.3, 1.42, p[1]));
    arms(A, [[-.2, 0, skin], [.66, 0], [.66, .008, glove], [.74, .006], [1.78, .005], [1.9, .002], [1.985, -.01]], { fold: .003 });
    A.wrap(B, [[1.03, .004, COTE], [1.06, .008], [1.24, .009], [1.32, .005], [1.44, .004], [1.44, 0, skin], [1.62, 0]], { cap0: true, fold: 0 });
    // fourreau colonne de vélin, à peine évasé ; le rabat du bas de l'enveloppe monte en pointe vers le cachet
    const pli = v => d(4 + 82 * Math.max(0, (v - .01) / .935) ** 1.15);
    const H0 = bassin(B), Q = { at: (v, a) => { const y = Math.max(.022, 1.1 - 1.075 * v), p = H0(y, a), l = Math.hypot(p[0], p[2]) || 1, r = -.008 * bell(v - .42, .18) + .085 * ss(.5, 1.02, v) ** 1.5; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; } };
    voile(A, (u, v) => Q.at(v, PI + u * TAU), even(56), even(20).map(([v]) => [v * .945, 0]), (i, j, u, v) => abs(wr(PI + u * TAU)) < pli(v) ? BAS : COTE, w, { mat: "main" });
    const on = (v, a, o) => { const p = Q.at(v, a), l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + o / l), p[1], p[2] * (1 + o / l)]; }, pose = (f, U, V, tint, th = .003) => voile(A, f, U, V, tint, w, { th, mat: "main" });
    // les deux plis de l'enveloppe : une arête claire, un côté dans l'ombre
    both((s, i) => pose((u, v) => { const k = mix(.02, .925, v), x = u * 2 - 1; return on(k, i * (pli(k) + (i * x) * .011 / Math.max(.12, Math.hypot(...Q.at(k, pli(k)).filter((_, q) => q !== 1)))), .004 + .005 * (1 - x * x)); }, [[0, 0], [.5, 0], [.5, 1], [1, 1]], even(18), j => (j ? 1 : 0) === (i > 0 ? 1 : 0) ? "#b99a63" : VELIN));
    // liseré de la poste aérienne à l'ourlet : des parallélogrammes égaux, comptés en longueur d'étoffe et non en angle
    const tours = [0]; for (let k = 1, p = Q.at(.97, 0); k <= 240; k++) { const q = Q.at(.97, k / 240 * TAU); tours.push(tours[k - 1] + Math.hypot(p[0] - q[0], p[2] - q[2])); p = q; }
    const angle = s => { const T1 = tours[240], x = (s - Math.floor(s)) * T1; let lo = 0, hi = 240; while (hi - lo > 1) { const k = lo + hi >> 1; if (tours[k] <= x) lo = k; else hi = k; } return (lo + (x - tours[lo]) / (tours[hi] - tours[lo]) + 240 * Math.floor(s)) / 240 * TAU; };
    pose((u, v) => on(mix(.93, 1, v), angle(u + v * .046), .004), cells(36, 2), even(4), i => POSTE[i % 4], .006);
    // rabat : triangle de papier épais décollé du buste, d'une épaule à l'autre, en pointe jusqu'au-dessus de la taille ; le même, plus court, dans le dos
    const W = .216, haut = x => 1.468 + .012 * ss(.1, W, abs(x)), bord = [x => mix(.05, .016, ss(.05, .2, abs(x))), () => -.136];
    const rabat = (s, tip, n) => { const Z = tendu(A, s, tip - .03, 1.47), zt = bord[s > 0 ? 0 : 1], zp = Z(0, tip) + s * .026, X = (u, v) => { const hw = W * (1 - v), bw = Math.min(.046, hw * .5); return u < .07 ? -hw + u / .07 * bw : u > .93 ? hw - (1 - u) / .07 * bw : mix(-hw + bw, hw - bw, (u - .07) / .86); };
      voile(A, (u, v0) => { const v = v0 * .985, x = X(u, v), xt = x / (1 - v), y = mix(haut(xt), tip, v); return [x, y, s * Math.max(s * mix(zt(xt), zp, v), s * Z(x, Math.min(y, 1.462)) + .024)]; },
        [[0, 1], [.07, 1], [.07, 0], [.2, 0], [.35, 0], [.5, 0], [.65, 0], [.8, 0], [.93, 0], [.93, 1], [1, 1]], cells(n, 1), (i, j) => i ? POSTE[j % 4] : VELIN, coin, { th: .008, mat: "main" }); return Z; };
    const Z = rabat(1, 1.108, 17); rabat(-1, 1.27, 10);
    // épaules pointues : deux coins d'enveloppe pliés, francs et symétriques, liserés sur leur tranche
    both((s, i) => voile(A, (u, v) => { const k = abs(2 * u - 1), q = u < .5 ? 0 : 1; return [i * mix(mix(.1, .3, v), mix(.1, .236, v), k), mix(mix(1.497, 1.568, v), mix(1.476, 1.468, v), k), mix(-.046, mix(q ? -.13 : .04, q ? -.112 : .026, v), k)]; }, cells(8, 1), [[0, 0], [.45, 0], [.87, 0], [.87, 1], [1, 1]], (j, k) => k ? POSTE[(i > 0 ? j : 9 - j) % 4] : VELIN, coin, { th: .007, mat: "main" }));
    // le cachet : cire rouge, étoile frappée, deux coulures
    const ys = 1.172, zs = Z(0, ys) + .0335, rx = Math.atan((Z(0, ys + .03) - Z(0, ys - .03)) / .06), sceau = (g, col, x, y, z, k) => A.solid(O, g, col, x, ys + y, zs + z, rx, 0, 0, { weight: raide, mat: "shiny", ...k });
    sceau(cachet(.0645), WAX, 0, 0, 0, { scale: [1, 1, 1.75] }); sceau(starGeo(.031, 5, .44, .22), "#e8364f", 0, 0, .0072);
    for (const [x, y, l, r] of [[-.021, -.064, .044, .009], [.016, -.06, .027, .007]]) sceau(lat([[0, -l], [r * .9, -l + r * .55], [r, -l + r * 1.5], [r * .62, -l * .35], [r * .5, .006]], 12), WAX, x, y, .004, { scale: [1, 1, .7] });
    // la lettre : une feuille dépliée posée sur le dos du fourreau, avec les mêmes poids que lui ; timbre dentelé, tampon à vagues, écriture, pli, bas dentelé
    const LIGNE = "#8f9ac6", feuille = (u, v, h = 0) => on(mix(.036, .905, v), PI + (u - .5) * 2 * mix(d(60), d(50), v), .009 + .011 * (1 - ss(.18, .4, v)) + .026 * ss(.74, 1, v) + h), rows = [0, .045, .09, .135, .18, .225].map(v => [v, 0]);
    for (let k = 0; k < 8; k++) { const v = .27 + k * .082 + (k > 2 ? .025 : 0); rows.push([v, 0], [v, k + 1], [v + .024, k + 1], [v + .024, 0]); if (k === 2) rows.push([.5, 0], [.5, -1], [.508, -1], [.508, 0]); } rows.push([.95, 0], [1, 0]);
    pose((u, v) => feuille(u, v > .999 ? 1 - .016 * abs(sin(u * 14 * PI)) : v), cells(28, 1), rows, (i, j) => j < 0 ? "#cdb78e" : j && i > 2 && i < (j === 3 ? 13 : j === 8 ? 25 : 26 - (j * 5) % 4) && (j === 8 ? i > 16 : (i * 5 + j * 3) % 9 > 0) ? LIGNE : VELIN, .004);
    const timbre = (a, b, h) => feuille(mix(.55, .93, a), mix(.035, .205, b), h), dent = (t, n) => Math.round(t * n) % 2;
    pose((u, v) => timbre(u < .001 ? .035 * dent(v, 16) : u > .999 ? 1 - .035 * dent(v, 16) : u, v < .001 ? .035 * dent(u, 12) : v > .999 ? 1 - .035 * dent(u, 12) : v, .004), even(12), even(16), () => "#fffdf6", .002);
    pose((u, v) => timbre(mix(.13, .87, u), mix(.1, .9, v), .0065), cells(4, 1), even(4), () => RED, .002);
    pose((u, v) => { const e = u < .5 ? -1 : 1, x = (e - cos(PI * (u < .5 ? u * 2 : u * 2 - 1))) / 2, r = abs(x), y = mix(.42 * Math.sqrt(Math.max(0, 1 - (2 * r - 1) ** 2)) + .1, -.9 * (1 - r) ** .8 + .1, v); return timbre(.5 + .27 * x, .43 - .3 * y, .009); }, even(24), even(4), () => "#fffdf6", .0015);
    for (let k = 0; k < 4; k++) pose((u, v) => feuille(mix(.06, .68, u), .062 + .033 * k + .0085 * sin(u * 4 * TAU) + .0085 * v, .0035 + .0105 * ss(.05, .8, u)), even(44), even(1), () => "#1f2a52", .0015);
    // ficelle rouge et blanche : à la taille, nouée dans le dos, et en ras-de-cou avec un petit cor de poste
    for (const [y, o, n] of [[1.1, .016, 30], [1.505, .001, 18]]) { A.band(B, y, RED, { w: .011, h: .0045, out: o }); A.pearls(B, y, n, .0046, "#fffaf4", { out: o + .0012, mat: "main" }); }
    A.bow(B, 1.098, PI, .03, RED, { out: .028, tails: 1.5 });
    A.place(B, 1.482, 0, .008, ring(.0105, .0027, 18), BRASS, M); A.place(B, 1.482, 0, .008, lat([[.0027, 0], [.004, .01], [.011, .018]], 14).rotateZ(-PI / 2).translate(.0105, -.0105, 0), BRASS, M); A.place(B, 1.482, 0, .008, new T.CylinderGeometry(.002, .0027, .014, 8).rotateZ(PI / 2).translate(-.016, -.0105, 0), BRASS, M);
    // chignon bas et lisse, raie de côté, mèches peignées
    skull(A, m, hair, { lim1: line([[0, .27], [.2, .31], [.36, .44], [.45, .58], [.55, .6], [.72, .64], [1, .7]]), lift: (a, t) => mix(.058, .03 + .028 * ss(0, .24, abs(wr(a - .62))), ss(.02, .22, t)), ripple: 0, twist: 0, taper: .06, nu: 64, nv: 18 });
    H(A, ball(.052, 18), hair, 0, oy - .1, -.142, { scale: [1.2, .86, .8] }); H(A, ring(.036, .0048, 20), RED, 0, oy - .092, -.118, { rx: .5 });
    both((s, i) => { [[[36 + 8 * i, 45], [36 + 48 * i, 63], [92 * i, 87], [140 * i, 110]], [[36 + 9 * i, 30], [36 + 60 * i, 50], [106 * i, 74], [146 * i, 98]], [[36 + 16 * i, 13], [36 + 80 * i, 34], [116 * i, 59], [152 * i, 88]], [[36 + 150 * i, 10], [128 * i, 30], [140 * i, 52], [161 * i, 80]]].forEach((q, k) => { const P = q.map(([a, t], j) => crane(m, d(a), d(t), 1.06 + .012 * (j === 1 || j === 2)));
        hl(A, [...P, [(.05 - .009 * k) * i, oy - .092 + .006 * k, -.128]], [.008, .025, .028, .024, .012], shade(hair, [1, 1.5, .9, 1.35][k]), { flat: .34, n: 8, m: 18, face: P[0].map((x, j) => x - (j === 1 ? oy : 0)), wind: 0 }); });
      H(A, ring(.006, .0018, 10), BRASS, .156 * i, oy - .045, .012, { ry: PI / 2, ...M }); H(A, lat([[0, -.03], [.0075, -.023], [.0085, -.014], [.004, .002], [.0015, .012]], 12), WAX, .156 * i, oy - .062, .012, { mat: "shiny" }); });
    // plume d'oie : étroite, tuyau nu, barbes entaillées, bout trempé d'encre, couchée vers l'arrière
    const ENCRE = "#1f2a52", LP = .3, axe = v => [.05 * LP * v * v, v * LP, -.16 * LP * v * v], barbe = (x, v) => { const e = x < 0 ? [.38, .7] : [.52, .84]; let k = ss(.2, .32, v) * (1 - ss(.8, 1.01, v) ** 2) ** .5 * (x < 0 ? 1 : .7); for (const c of e) k *= 1 - .75 * Math.max(0, 1 - abs(v - c - .05 * abs(x)) / .022); return x * (.0012 + .0185 * k); };
    const plume = [sheet((u, v) => { const x = u * 2 - 1, y = mix(.18, 1, v), p = axe(y); return [p[0] + barbe(x, y), p[1] - .03 * abs(x) * (1 - y), p[2] - .006 * x * x]; }, 4, 44, { th: .0016, tint: (u, v) => v > .89 - .03 * abs(u - .5) ? ENCRE : "#fffdf6" })];
    const place = { rx: -.72, rz: -.5 }, pied = [.03, oy - .1, -.16]; H(A, plume[0].rotateY(.35), "#ffffff", ...pied, place); H(A, new T.TubeGeometry(new T.CatmullRomCurve3([-.04, .2, .5, .93].map(v => new T.Vector3(...axe(v)).add(new T.Vector3(0, 0, .0012)))), 14, .0026, 6).rotateY(.35), "#e2cfa4", ...pied, place);
    // avion en papier posé sur les cheveux, tenu par une épingle à chapeau de laiton
    const aile = (i, edge) => grid((u, v) => [i * .058 * u * v, .016 * u * v, mix(.085, -.08, v)], [[0, 0], [.4, 0], [.74, 0], [.74, 1], [1, 1]], even(3), k => k ? edge : VELIN, .002);
    const P = crane(m, d(-52), d(31), 1.075), vol = { rx: -.5, ry: .5, rz: .85 }; for (const g of [aile(1, BLUE), aile(-1, RED), sheet((u, v) => [0, -.024 * u * v, mix(.085, -.08, v)], 2, 3, { th: .002, tint: () => "#d9c79c" })]) H(A, g, "#ffffff", P[0] - .008, P[1] + .016, P[2] + .006, vol);
    H(A, new T.CylinderGeometry(.0016, .0016, .07, 6).rotateX(.5).translate(0, .012, .01), BRASS, P[0] - .008, P[1] + .016, P[2] + .006, { ...vol, ...M }); H(A, ball(.0062, 10).translate(0, .043, .027), BRASS, P[0] - .008, P[1] + .016, P[2] + .006, { ...vol, ...M });
    // les escarpins suivent l'ourlet, jamais la jambe : rien ne perce le papier
    dessous(A, "shiny", () => A.shoes({ c: WAX, sole: VELIN, trim: VELIN, size: .74, high: .036, heel: .01, mat: "shiny" }), i => i > 0 ? w([.08, .05, -.03]) : fusion(w([-.09, .05, .12]), [["Hips", 1]], .3)); mains(A, c, true);
  } },
  // Gaspard Hélice : la queue-de-pie dont les deux basques sont deux pales d'hélice en bois verni. Le nœud papillon est une hélice lui aussi.
  s1_gaspard: { morph: "homme", nails: false, glove: true, hands: false, spec: { shoulder: 19.4, waist: .9, chest: .97, arm: .84, fore: .92 }, make(A, c, m) {
    const { skin, coat, pants } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, WHITE = "#ffffff", GILET = "#ecd3a0", SATIN = "#fbf0da", hips = { weight: [["Hips", 1]] }, drap = p => B.weight(p, p[1]);
    // chemise, veste, revers et coutures ont le même poids au même endroit du buste, quelle que soit leur épaisseur ; devant, le bras n'emporte pas le revers
    const habit = (y, q) => { const p = B.at(y, q), a = abs(wr(q)), k = ss(d(62), d(86), a); return B.weight([p[0] * mix(.62, 1, k), y, p[2]], y); }, pan = (f, U, V, tint, o) => voile(A, f, U, V, tint, o?.w || drap, { mat: "main", ...o });
    // étoffes mates pour l'habit ; le satin est réservé aux revers, à l'écharpe et aux pales
    legs(A, [[-.1, 0, pants], [.08, .006], [.24, .012], [.6, .013], [1.5, .012], [2.02, .016]], { fold: .003 }); both(s => cord(A, A.leg[s], [[.04, d(88)], [.7, d(88)], [1.4, d(88)], [1.97, d(88)]], .011, BRASS, .0125, { th: .002 }));
    arms(A, [[-.2, .012, coat], [.02, .017], [.9, .014], [1.6, .014], [1.6, .011, WHITE], [1.74, .011], [1.74, .006, IVORY], [1.8, .005], [1.9, .002], [1.985, -.01]], { fold: .004 });
    A.wrap(B, [[.868, .012, pants], [.93, .019], [1.0, .018], [1.1, .013], [1.1, .006, coat], [1.2, .002], [1.46, .001], [1.46, .002, WHITE], [1.49, .008], [1.49, 0, skin], [1.62, 0]], { cap0: true, fold: .002 });
    // chemise : un plastron blanc à trois plis verticaux, deux boutons ; il s'arrête sous les revers, rien de blanc ne dort sous la veste
    const plis = u => { const x = (u - .5) * 124 / 72; return abs(x) > .5 ? 1 : abs(cos(4 * PI * x)); };
    pan((u, v) => B.at(mix(1.24, 1.492, v), mix(d(-62), d(62), u), .0115 + .0035 * plis(u) ** .7), even(56), even(8), (i, j, u) => new T.Color(WHITE).multiplyScalar(.8 + .2 * plis(u) ** .5), { th: .002, w: (p, u, v) => habit(mix(1.24, 1.492, v), mix(d(-62), d(62), u)) });
    for (const y of [1.405, 1.35]) A.place(B, y, 0, .017, ball(.0052, 8), BRASS, M);
    // gilet champagne : encolure en V, deux pointes nettes, quatre boutons de laiton en biais
    const pointe = q => 1.066 - .05 * Math.max(0, 1 - abs(q - d(14)) / d(q < d(14) ? 14 : 30)) + .016 * ss(d(70), d(100), q), vee = q => mix(1.268, 1.45, Math.min(1, q / d(40)));
    const gilet = (u, v) => { const q = u < .5 ? u * 2 * d(40) : mix(d(40), d(106), u * 2 - 1); return [mix(pointe(q), vee(q), v), q]; };
    both((s, i) => pan((u, v) => { const [y, q] = gilet(u, v); return B.at(y, i * q, .019 - .008 * ss(d(58), d(74), q) * ss(1.2, 1.28, y)); }, [...even(10).map(([u]) => [u * .5, 0]), [.62, 0], [.75, 0], [.88, 0], [1, 0]], even(12), () => GILET, { th: .005, w: (p, u, v) => { const [y, q] = gilet(u, v); return habit(y, i * q); } }));
    A.strap(B, [[1.262, 0], [1.16, 0], [1.07, 0]], .0028, shade(GILET, .72), { out: .0185, th: .0012 });
    for (let k = 0; k < 4; k++) A.place(B, 1.24 - k * .05, d(8.5 - 1.8 * k), .0205, ball(.0074, 10), BRASS, { ...M, scale: [1, 1, .6] });
    // veste bleu nuit : courte devant, longue au dos ; un seul bord, sur lequel court le revers châle de satin ivoire
    const memo = new Map(), angleX = (y, x) => { const c = y.toFixed(4) + "|" + x.toFixed(4); if (memo.has(c)) return memo.get(c); let lo = 0, hi = d(88); for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (B.at(y, m)[0] + .025 * sin(m) < x) lo = m; else hi = m; } memo.set(c, lo); return lo; };
    // bords du revers : deux courbes tracées de face, sans suivre les creux du corps
    const X0 = B.at(1.49, d(55), .025)[0], X1 = B.at(1.165, d(25), .025)[0], vy = y => Math.min(1, Math.max(0, (1.49 - y) / .325)), bordX = y => { const t = vy(y); return mix(X0, X1, t) - .012 * sin(PI * t); }, BORD = Array.from({ length: 33 }, (_, k) => { const y = mix(1.04, 1.49, k / 32); return angleX(y, bordX(y)); }), bord = y => { const x = Math.max(0, Math.min(31.999, (y - 1.04) / .45 * 32)), i = x | 0; return mix(BORD[i], BORD[i + 1], x - i); }, bas = q => mix(1.165, 1.05, ss(d(48), d(108), abs(wr(q)))), veste = (y, q, h = 0) => B.at(y, q, .021 + .008 * Math.min(1, (1.49 - y) / .4) + h);
    pan((u, v) => { let q = mix(d(25), d(335), u), y = mix(1.49, bas(q), v); const e = bord(y), k = (q - d(25)) / d(310); q = mix(e, TAU - e, k); return veste(y, q); }, even(56), even(20), () => coat, { th: .008, w: (p, u, v) => { let q = mix(d(25), d(335), u), y = mix(1.49, bas(q), v); const e = bord(y); return habit(y, mix(e, TAU - e, (q - d(25)) / d(310))); } });
    const revers = (u, v) => { const y = mix(1.488, 1.168, v), x = bordX(y) + .0045; return [y, angleX(y, x + u * (.005 + .054 * sin(PI * v ** .8) ** .9))]; };
    both((s, i) => { pan((u, v) => { const [y, q] = revers(u, v); return veste(y, i * q, .0105 + .004 * sin(PI * u)); }, even(8), even(26), () => SATIN, { th: .006, mat: "satin", w: (p, u, v) => { const [y, q] = revers(u, v); return habit(y, i * q); } });
      A.place(B, 1.19, d(35 * i), .034, ball(.0085, 10), BRASS, { ...M, scale: [1, 1, .6] }); A.band(A.arm[s], 1.58, shade(coat, 1.7), { w: .012, h: .003, out: .015, ...S }); A.place(A.arm[s], 1.66, d(90), .014, ball(.0055, 8), BRASS, M);
      // poche de poitrine et poche passepoilée de la hanche
      pan((u, v) => veste(1.215 - .012 * v + .01 * u, i * mix(d(56), d(84), u), .013), even(8), even(1), () => shade(coat, 1.7), { th: .003, mat: "satin", w: (p, u, v) => habit(1.215 - .012 * v + .01 * u, i * mix(d(56), d(84), u)) }); });
    // dos : une couture au milieu, deux coutures d'habit qui descendent vers le moyeu, et l'ourlet passepoilé
    const couture = (f, n = 24) => pan((u, v) => { const [y, q] = f(v), R = .13; return veste(y, q + (u - .5) * .0062 / R, .0128); }, even(1), even(n), () => shade(coat, 1.75), { th: .002, mat: "satin", w: (p, u, v) => habit(...f(v)) });
    couture(v => [mix(1.482, 1.13, v), PI]); both((s, i) => couture(v => [mix(1.41, 1.115, v), PI + i * d(mix(62, 11, sin(PI / 2 * v) ** 1.25))]));
    pan((u, v) => { const q = mix(d(62), d(298), u); return veste(bas(q) + .012 * (1 - v) - .001, q, .0122); }, even(48), even(1), () => shade(coat, 1.75), { th: .002, mat: "satin", w: (p, u) => { const q = mix(d(62), d(298), u); return habit(bas(q), q); } });
    // col cassé ; le nœud papillon est une petite hélice bipale à moyeu de laiton, inclinée
    A.collar(WHITE, { y: 1.508, rx: .068, rz: .066, r: .016, tilt: .08, flat: 1.5 });
    for (const k of [0, PI]) A.place(B, 1.474, 0, .034, pale(.074, .019, 1, { th: .007, n: 6 }).rotateZ(k), "#ffffff", { rot: PI / 2 + d(20), ...S }); A.place(B, 1.474, 0, .036, lat([[.0115, -.006], [.0115, 0], [.0105, .004], [.006, .011], [0, .014]], 14).rotateX(PI / 2), BRASS, M);
    // moyeu de laiton dans le dos, à la taille : six boulons, un cône ; les deux pales tiennent au bassin et s'écartent des jambes
    const yh = 1.08, zh = B.at(yh, PI, .046)[2];
    A.solid(O, lat([[.05, -.02], [.05, .009], [.048, .012], [.028, .012], [.024, .014], [.018, .023], [.009, .03], [0, .032]], 26).rotateX(-PI / 2), BRASS, 0, yh, zh, 0, 0, 0, { ...hips, ...M }); for (let k = 0; k < 6; k++) A.solid(O, ball(.0058, 8), shade(BRASS, .8), sin(k * TAU / 6) * .038, yh + cos(k * TAU / 6) * .038, zh - .013, 0, 0, 0, { ...hips, ...M });
    both((s, i) => { for (const g of [0, 1]) A.solid(O, pale(.6, .074, i, { gaine: !!g }), "#ffffff", .01 * i, yh, zh - .014, d(16), 0, d(31) * i, { ...hips, ...(g ? M : S) }); });
    // écharpe d'aviateur en soie blanche : fine au cou, figée dans le vent, elle file au-dessus de l'épaule gauche (à droite, elle passerait devant la visée)
    A.collar(WHITE, { y: 1.497, rx: .08, rz: .077, r: .0125, tilt: .1, open: 1.5, flat: 1.35, ...S });
    A.lock([[.045, 1.503, -.085], [.115, 1.543, -.115], [.19, 1.522, -.14], [.27, 1.572, -.165], [.345, 1.548, -.19], [.42, 1.58, -.2]], [.014, .034, .042, .038, .026, .004], WHITE, { bone: "Spine2", n: 12, m: 32, flat: .075, face: [0, 1, .25], k0: 1, ...S });
    // cheveux gominés, raie de côté, sillons du peigne jusqu'à la nuque ; fine moustache en pointes
    const nuque = line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .56], [.57, .47], [.72, .61], [1, .735]]); skull(A, m, hair, { lim1: nuque, lift: (a, t) => .045 * (1 - .6 * ss(.62, 1, abs(a) / PI) * ss(.7, 1, t)), taper: .05, ripple: 0, nu: 60, nv: 16, ...S });
    for (let k = 0; k < 7; k++) { const q = k / 6, th = d(mix(50, 16, q)), e = .86 + .14 * sin(k * 2.4); hl(A, [crane(m, d(42 + 70 * q * q), th + d(14 * q), 1.06), crane(m, d(mix(14, 30, q)), th - d(mix(9, 2, q)), mix(1.16, 1.085, q)), crane(m, d(-mix(28, 10, q)), th + d(4), mix(1.12, 1.075, q)), crane(m, d(-mix(78, 60, q)), th + d(mix(24, 40, q)), 1.075), crane(m, d(-mix(118, 150, q)), th + d(mix(46, 80, q)), 1.045)], [.012, .027, .03, .026, .008], blendColor(hair, "#6b4128", .5 * e - .3), { n: 9, m: 22, flat: .5, face: [0, 1, .2], ...S }); }
    for (let k = 0; k < 3; k++) hl(A, [crane(m, d(48), d(46 - k * 15), 1.05), crane(m, d(72), d(60 - k * 12), 1.07), crane(m, d(108), d(78 - k * 6), 1.06), crane(m, d(142), d(100 - k * 4), 1.04)], [.01, .024, .026, .008], k % 2 ? hair : shade(hair, 1.25), { n: 9, m: 18, flat: .42, ...S });
    for (let k = -4; k <= 4; k++) { const e = 180 + k * 19 - 6, g = 180 + (e - 180) * .8, t1 = nuque(wr(d(g))) / d(1) - 7, P = [[e - 14, 14 + 3 * abs(k)], [e - 7, 46], [e, Math.min(80, t1 - 22)], [g, t1]].map(([q, t], j) => crane(m, d(q), d(t), [1.03, 1.062, 1.058, 1.012][j])); hl(A, P, [.008, .0255, .0265, .007], shade(hair, [1, 1.28, .86][(k + 6) % 3]), { n: 8, m: 14, flat: .34, face: P[0].map((x, j) => x - (j === 1 ? oy : 0)), wind: 0, ...S }); }
    both((s, i) => hl(A, [[.002 * i, oy - .0305, .151], [.022 * i, oy - .033, .148], [.044 * i, oy - .0285, .139], [.058 * i, oy - .018, .132], [.066 * i, oy - .004, .127]], [.0048, .0058, .0042, .0024, .0008], hair, { n: 7, m: 14 }));
    // souliers bicolores : un bout bleu nuit coupé droit, bordé d'un passepoil de laiton
    const L0 = A.lot("satin"), s0 = L0.w.length; A.shoes({ c: IVORY, sole: pants, trim: pants, laces: pants, size: 1, high: .022, heel: .008, ...S }); const demi = (L0.w.length - s0) / 2;
    both((s, i) => bout(A, L0.pos, i > 0 ? s0 : s0 + demi, s, pants, BRASS)); mains(A, c, true);
  } },
  // Mistral : une ligne blanche très fine, et une seule manche démesurée, rayée rouge et blanc. Une manche à air.
  s1_mistral: { morph: "fin", nails: false, hands: false, spec: { shoulder: 18 }, make(A, c, m) {
    const { skin } = c, hair = m.face.hair, oy = m.head.oy, B = A.torso, L = A.arm.Left, R = A.arm.Right, GRAPH = "#2a2a33", WHITE = "#fffaf4", FIL = "#b9a888", pan = (f, U, V, tint, o) => voile(A, f, U, V, tint, p => B.weight(p, p[1]), { ...S, ...o });
    // pantalon palazzo ivoire mat : un seul évasement, un pli marqué ; une bande rouge sur la jambe droite seulement, elle répond à la manche
    legs(A, [[-.1, .008, IVORY], [.3, .012], [1.94, .08], [1.94, .012, GRAPH], [2.02, .012]], { fold: 0, n: 28 });
    both(s => A.strap(A.leg[s], [[.5, 0], [1, 0], [1.5, 0], [1.93, 0]], .0055, shade(IVORY, .9), { th: .0035, m: 30 }));
    A.strap(A.leg.Right, [[.66, d(48)], [1, d(48)], [1.4, d(48)], [1.7, d(48)], [1.925, d(48)]], .05, RED, { th: .003, ...S });
    // tunique de satin sans col, jusqu'à mi-cuisse ; parement d'encolure, fermeture de biais à cinq pressions sur l'épaule droite
    A.wrap(B, [[.868, .012, IVORY], [1.06, .014], [1.3, .013], [1.47, .011], [1.47, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 }); A.band(B, 1.467, IVORY, { w: .012, h: .0045, out: .011, ...S });
    A.band(B, 1.448, shade(IVORY, .93), { w: .022, h: .0035, out: .0105, ...S }); A.band(B, 1.4355, FIL, { w: .0022, h: .0022, out: .0115 });
    const biais = [[1.436, d(-29)], [1.386, d(-37)], [1.325, d(-49)], [1.262, d(-66)]]; A.strap(B, biais, .019, shade(IVORY, .87), { out: .0168, th: .0035, m: 26, ...S });
    for (let k = 0; k < 5; k++) { const u = .06 + k * .71, i = Math.min(2, u | 0), x = u - i; A.place(B, mix(biais[i][0], biais[i + 1][0], x), mix(biais[i][1], biais[i + 1][1], x), .0232, ball(.0068, 10), BRASS, { ...M, scale: [1, 1, .55] }); }
    // deux pans fendus sur les côtés : coins arrondis, surpiqûre, ourlet à revers, œillet de laiton en haut de chaque fente
    const bordU = [[0, 0], [.035, 0], [.035, 1], [.046, 1], [.046, 0], ...even(18).slice(1, 18).map(([u]) => [.046 + u * .908, 0]), [.954, 0], [.954, 1], [.965, 1], [.965, 0], [1, 0]];
    // devant, le pan suit les cuisses ; derrière, il tombe du bassin comme un tablier, tendu d'une cuisse à l'autre et décollé : il ne moule rien, même accroupi
    const long = trail(A), hy = A.at("LeftUpLeg").y, tablier = p => { if (p[1] > 1.03) return B.weight(p, p[1]); const h = ss(-.055, .13, hy - p[1]), l = ss(-.15, .15, p[0]), k = h * mix(.62, .36, bell(p[0], .08)); return [["Hips", 1 - k], ["LeftUpLeg", k * l], ["RightUpLeg", k * (1 - l)]].filter(x => x[1] > .004); };
    for (const a of [0, PI]) { const dos = a > 1, L0 = x => .307 - .045 * (1 - Math.sqrt(Math.max(0, 1 - Math.max(0, (abs(wr(x - a)) / d(80) - .8) / .2) ** 2)));
      const P = (v, x, o = 0) => { const y = 1.057 - L0(x) * v, p = B.at(Math.max(.955, y), x, .016), r = .012 + .026 * v + (dos ? .03 * ss(0, .7, v) + .012 * bell(wr(x - PI), .4) * ss(0, .35, v) : 0) + o, l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; }, q = (u, e = 80) => a + mix(-d(e), d(e), u), w = dos ? tablier : long;
      voile(A, (u, v) => P(v, q(u)), bordU, [...even(9).map(([v]) => [v * .92, 0]), [.92, 1], [.932, 1], [.932, 0], [1, 0]], (i, j) => i || j ? FIL : IVORY, w);
      voile(A, (u, v) => P(mix(.944, 1.002, v), q(u, 79.4), .0045 * sin(PI * mix(.08, .92, v)) ** .5), even(30), even(3), () => shade(IVORY, .95), w, { th: .003 }); }
    for (const a of [90, -90]) { A.place(B, 1.043, d(a), .021, ring(.0085, .0028, 16), BRASS, M); A.place(B, 1.043, d(a), .02, new T.CircleGeometry(.0075, 14), GRAPH); }
    pan((u, v) => { const p = B.at(1.07, u * TAU, 0), k = 1 + (.0215 + .0065 * sin(PI * v) ** .5) / Math.hypot(p[0], p[2]); return [p[0] * k, 1.081 - .023 * v, p[2] * k]; }, even(64), even(5), () => GRAPH, { th: .002, mat: "main" }); pt(A, 1.07, 0, .036, .03, BRASS, { out: .026, th: .007, e: .4, n: 22, ...M }); pt(A, 1.07, 0, .02, .015, shade(GRAPH, .7), { out: .0325, th: .002, e: .4, n: 16 });
    A.wrap(R, [[-.2, .01, GRAPH], [.05, .012], [1, .009], [1.8, .008], [1.8, 0, skin], [2.02, 0]], { ...S, fold: .003 }); for (const u of [1.4, 1.5, 1.6]) A.band(R, u, RED, { w: .009, h: .0035, out: .0085, ...S });
    // la manche à air : un cerceau de laiton de 23 cm, écarté de l'épaule par quatre brides et couché vers l'extérieur ; son bord ne dépasse jamais l'épaule, le visage reste
    // libre dans toutes les poses. Cinq bandes de toile qui se gonflent, puis un bout mou qui pend sous le poignet. Pas de bras dedans : rien ne peut percer.
    A.wrap(L, [[-.2, .011, IVORY], [.14, .012]], { ...S, cap1: true, fold: 0 }); A.wrap(L, [[1.86, 0, skin], [2.02, 0]], { fold: 0 });
    const N = 34, U0 = .14, U1 = 1.93, RC = .12, SUIT = .28, PENTE = d(12), rows = [], us = [], V3 = p => new T.Vector3(...p), SOMBRE = "#8f1626";
    const hc = new T.Vector3(.238, 1.43, -.054), up = new T.Vector3(sin(PENTE), cos(PENTE), 0), avant = new T.Vector3(0, 0, 1), axe = new T.Vector3(cos(PENTE), -sin(PENTE), 0);
    // r : rayon de la toile ; g : gonflement entre deux coutures ; mou : le dessous du bout retombe, de plus en plus, et sa toile fronce
    const rayon = u => { const t = Math.max(0, (u - U0) / (U1 - U0)), b = t * 5; return mix(RC, .047, t ** .9) + .0055 * abs(sin(PI * b)) ** .7 * (1 - .3 * t); };
    const tour = (u, rr, pend = 1) => { const v = A.v(L, u), P = [0, 1, 2, 3].map(k => V3(L.at(v, k * PI / 2, 0))), o = P[0].clone().add(P[1]).add(P[2]).add(P[3]).multiplyScalar(.25), y = P[1].clone().sub(o), rin = P[3].distanceTo(o), f = P[0].clone().sub(o).normalize(), r = rr ?? rayon(u); y.normalize();
      const e = mix(.022, -.006, ss(.75, 1.5, u)), k = ss(U0, .8, u), mou = ss(1.35, U1, u), c = hc.clone().addScaledVector(axe, (u - U0) * .23);
      return Array.from({ length: N }, (_, j) => { const a = j / N * TAU, R = r * (1 + .05 * mou * sin(5 * a + 4 * u) + .012 * ss(.3, .9, u) * sin(4 * a - 5 * u)), q = e * sin(a) + Math.sqrt(Math.max(0, R * R - e * e * cos(a) ** 2)), bas = Math.max(0, -sin(a)) ** 1.5 * mou;
        const m = o.clone().addScaledVector(y, q * sin(a) - .066 * pend * bas).addScaledVector(f, q * cos(a)); return c.clone().addScaledVector(up, r * sin(a)).addScaledVector(avant, r * cos(a)).lerp(m, k).toArray(); }); };
    const add = (u, col, x = {}) => { rows.push({ p: tour(u, x.r, x.pend), c: col, k: j => (x.k ?? 1) * (.9 + .1 * sin(j / N * TAU)), ...(x.cut ? { cut: true } : {}) }); us.push(u); };
    // l'intérieur : les mêmes bandes, de plus en plus sombres vers le fond
    const B1 = mix(U0, U1, .2), dedans = u => rayon(u) - .0065; for (const [u, b, cut] of [[1.02, 1], [.86, 1], [.7, 1], [B1, 1], [B1, 0, 1], [.4, 0], [.3, 0], [.23, 0], [.18, 0], [U0 + .008, 0]]) add(u, b === 1 ? WHITE : RED, { r: dedans(u), k: mix(.72, .1, Math.min(1, (u - U0) / .5) ** .8), cut });
    for (let b = 0; b < 5; b++) for (let q = 0; q <= 6; q++) add(mix(U0, U1, (b + q / 6) / 5), b % 2 ? WHITE : RED, { cut: !q });
    add(U1, SOMBRE, { r: rayon(U1) - .006, cut: true, k: .8 }); add(U1 - .06, SOMBRE, { r: .036, k: .6, pend: .55 }); add(U1 - .1, SOMBRE, { r: .012, k: .4, pend: 0 });
    A.loft(rows, { cap0: true, cap1: true, flip: "auto", ...S, weight: (p, i) => { const k = mix(SUIT, 1, ss(U0, .6, us[i])); return [["Spine2", 1 - k], ...L.weight(p, Math.max(.12, A.v(L, us[i]))).map(([b, x]) => [b, x * k])].filter(x => x[1] > .004); } });
    const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(avant, up, new T.Vector3().crossVectors(avant, up))), tenu = { weight: [["Spine2", 1 - SUIT], ["LeftArm", SUIT]] };
    A.solid(O, new T.TorusGeometry(RC, .008, 8, 44), BRASS, hc.x, hc.y, hc.z, e.x, e.y, e.z, { ...tenu, ...M });
    // quatre brides tendues du cerceau à l'épaule, comme sur une vraie manche à air
    const noeud = V3(B.at(1.452, d(97), .022)); A.solid(O, ball(.0115, 12), BRASS, noeud.x, noeud.y, noeud.z, 0, 0, 0, { ...tenu, ...M });
    for (const g of [12, 62, 118, 168]) { const p = hc.clone().addScaledVector(avant, cos(d(g)) * RC).addScaledVector(up, sin(d(g)) * RC); A.lock([p.toArray(), p.clone().lerp(noeud, .5).toArray(), noeud.toArray()], [.0038, .0038], GRAPH, { n: 6, m: 4, k0: 1, weight: (_, t) => [["Spine2", 1 - SUIT * (1 - t)], ["LeftArm", SUIT * (1 - t)]].filter(x => x[1] > .004) }); A.solid(O, ball(.0095, 10), BRASS, p.x, p.y, p.z, 0, 0, 0, { ...tenu, ...M }); }
    // sur l'épaule droite, une petite girouette de laiton : sa flèche pointe vers la manche
    const G = A.pin(R, .02, d(90), .01), z = 1.4, vane = (g, x, y, q) => A.solid(G.p, g.scale(z, z, z), BRASS, x * z, y * z, q * z, 0, 0, 0, { weight: G.w, ...M }), tige = (l, r = .0018) => new T.CylinderGeometry(r, r, l, 6);
    vane(tige(.05, .0022), 0, .025, 0); vane(ball(.0045, 8), 0, .004, 0); vane(tige(.04).rotateZ(PI / 2), 0, .022, 0); vane(tige(.04).rotateX(PI / 2), 0, .022, 0); for (const [x, q] of [[.022, 0], [-.022, 0], [0, .022], [0, -.022]]) vane(ball(.0042, 8), x, .022, q);
    vane(tige(.07).rotateZ(PI / 2), .004, .046, 0); vane(new T.ConeGeometry(.0075, .02, 8).rotateZ(-PI / 2), .047, .046, 0); vane(sheet((u, v) => [-.04 + .02 * u, .046 + (v - .5) * .022 * (1 - u * .6), 0], 2, 2, { th: .0016 }), 0, 0, .0008); vane(ball(.0052, 8), 0, .051, 0);
    // cheveux platine cendré plaqués par un coup de vent venu de la gauche : toutes les mèches partent de la lisière gauche, font le tour du crâne et se rejoignent au-dessus de l'oreille droite
    const TONS = [hair, shade(hair, .84), shade(hair, 1.1)], face = P => P.map((x, j) => x - (j === 1 ? oy : 0)), lisiere = line([[0, .25], [.2, .27], [.36, .39], [.45, .54], [.5, .55], [.58, .49], [.72, .6], [1, .69]]);
    skull(A, m, shade(hair, .66), { lim1: lisiere, lift: (a, t) => .034 * (1 - .5 * ss(.8, 1, t)), taper: .05, ripple: 0, nu: 60, nv: 16, ...S });
    const dir = (a, th) => new T.Vector3(sin(a) * sin(th), cos(th), cos(a) * sin(th)), sur = (v, k) => { const l = m.head.a * k / v.length(); return [v.x * l, oy + v.y * l * m.head.sy, v.z * l]; }, entre = (p, q, k) => { const w = Math.acos(Math.max(-1, Math.min(1, p.dot(q)))), n = sin(w) || 1; return p.clone().multiplyScalar(sin((1 - k) * w) / n).addScaledVector(q, sin(k * w) / n); };
    const noue = q => dir(d(mix(-84, -112, q)), d(mix(57, 80, q))), meche = (P, w, k, o) => hl(A, P, w, TONS[k % 3], { n: 8, m: 22, flat: .4, face: face(P[0]), wind: 0, ...S, ...o });
    const NM = 14; for (let k = 0; k < NM; k++) { const q = k / (NM - 1), a0 = d(mix(12, 168, q)), s0 = dir(a0, lisiere(a0) - d(2)), t = d(mix(-41, 114, q)), M0 = new T.Vector3(-.1, cos(t), -sin(t)).normalize(), K0 = noue(q), e = k % 2 * .013;
      meche([sur(s0, 1), sur(entre(s0, M0, .38), 1.056 + e), sur(M0, 1.068 + e), sur(entre(M0, K0, .55), 1.066 + 1.4 * e), sur(K0, 1.03)], [.012, .0195, .0225, .0185, .007], k); }
    // tempe et nuque droites : deux mèches courtes remontent vers le même point, sous les autres
    for (const [q, t, k] of [[-58, 66, 1], [-142, 101, 2]]) { const s0 = dir(d(q), d(t)), K0 = noue(q < -100 ? .9 : .15); meche([sur(s0, 1), sur(entre(s0, K0, .5), 1.034), sur(K0, 1.02)], [.009, .021, .009], k, { m: 14 }); }
    // la lisière : un ourlet de cheveux net, du front à la nuque
    { const P = Array.from({ length: 40 }, (_, j) => { const q = d(mix(-32, 256, j / 39)); return sur(dir(q, lisiere(wr(q)) - d(1.5)), 1.008); }); A.lock(P, [.003, .0058, .006, .006, .0058, .003], shade(hair, .84), { rel: "Head", n: 6, m: 84, flat: .8, wind: 0, k0: 1, ...S }); }
    // une seule flamme couchée : cinq mèches qui se recouvrent, une pointe plus longue
    for (const [q, l, h, z, k] of [[.1, .125, .045, .03, 1], [.32, .17, .045, .005, 2], [.55, .245, .036, -.03, 0], [.76, .165, .004, -.065, 1], [.95, .12, -.022, -.085, 2]]) { const K0 = noue(q), g = sur(entre(K0, dir(d(-92), d(20)), .3), 1.05), p = sur(K0, 1.06), o = sur(noue(.5), 1.12), c1 = [mix(p[0], o[0], .5) - .25 * l, mix(p[1], o[1], .6) - .004 + .1 * h, mix(p[2], o[2], .6) + .2 * z];
      hl(A, [g, p, c1, [o[0] - .62 * l, o[1] + .35 * h, o[2] + .55 * z], [o[0] - l, o[1] + h, o[2] + z]], [.012, .026, .0265, .0165, .0012], TONS[k], { n: 9, m: 26, flat: .5, face: face(g), wind: 0, ...S }); }
    A.shoes({ c: GRAPH, sole: WHITE, trim: WHITE, laces: GRAPH, size: 1, high: .03, heel: .006 }); mains(A, c, false);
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
  s1_cachet: ["mannequin", { ex: "serein", yaw: .2, h: [.14, -.24], s: [-.12, .02], lk: .06, l: [.95, -.61, .04, -.74, -.65, .29], r: [-.8, -.6, .1, .6, -.55, .5], F: null, H: { L: { p: [.118, 1.055, .035], f: [-.24, -.4, .88], n: [-1, .06, -.22], curl: "rest" }, R: { p: [-.085, 1.035, .172], f: [.93, .24, -.16], n: [.12, .05, -1], curl: "flat" } }, g: [[7, 3, 1.5, .8, { h: [.2, .12], s: [-.14, -.08] }]] }],
  s1_gaspard: ["mannequin", { ex: "smirk", s: [-.06, .04], h: [.1, -.34], yaw: .4, lk: .08, ft: [.085, .127, .06, -.085, .127, -.03], l: [.95, -.61, .04, -.74, -.65, .29], r: [-.7, -.7, .2, .62, .7, .45], F: null, H: { L: { p: [.15, 1.07, .045], f: [-.2, -.42, .88], n: [-1, .02, -.2], curl: "rest" }, R: { at: "chest", p: [-.135, .055, .185], f: [.72, .6, -.05], n: [.25, -.1, -.95], curl: "ok" } }, g: [[7, 3, 1.4, .7, { h: [.2, .1], s: [-.1, -.08], ex: "cool" }]] }],
  s1_mistral: ["mannequin", { ex: "serein", l: [.9, -.36, .34, .92, -.2, .36], h: [.1, .2], s: [-.1, .12], yaw: -.2, lk: .05, F: { L: "rest", R: "rest" }, g: [[9, 3.2, 2, 1.3, { l: [.56, -.82, .06, .42, -.9, .1], h: [.02, .2] }]] }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_ombelle: "longue",
  s1_cachet: "longue",
};
