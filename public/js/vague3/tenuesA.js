// Vague 3, lot « tenues-a » : collection « Haute Altitude ». Tout ce qui vole devient une robe : une voilure, une lettre
// par avion, une hélice, une manche à air. Mêmes repères et mêmes outils que sugarParade.js. Trois appels de dessin par tenue.
// Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Contrôle du lot : LOT=tenues-a node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).
import * as T from "three";
import { TAU, ss, mix, bell, shade, blendColor } from "../body.js";
import { line } from "../oldBodies.js";
import { d, both, legs, arms, ball, ring, lat, H, hl, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
import { even, cells, grid, cloth, skull } from "../sugarDefile.js";

const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, wr = a => Math.atan2(sin(a), cos(a));
const IVORY = "#fff6ea", NAVY = "#17307a", BRASS = "#c98f3e", SAND = "#d8c39a", RED = "#e3263a", S = { mat: "satin" }, M = { mat: "metal" };

// ---------- Outils ----------
/** Petite voilure : n fuseaux, sommet en haut, bord festonné, bord posé à y = 0. */
const voilure = (R, h, n, tint, th = .003) => grid((u, v) => { const a = u * TAU, g = abs(sin(n / 2 * a)), r = R * sin(v * PI / 2) ** .9 * (1 + .08 * g ** .6 * v * v); return [sin(a) * r, h * cos(v * PI / 2) ** .8 - .12 * R * g * v ** 4, cos(a) * r]; },
  cells(n, 3), even(7), (i, j, u) => new T.Color(tint(i)).multiplyScalar(.84 + .16 * abs(sin(n / 2 * u * TAU)) ** .5), th);
/** Étoffe libre : f(u, v) → point, grille U × V, teinte tint(clé de colonne, clé de rangée, u, v), poids w(point). */
const voile = (A, f, U, V, tint, w, { th = .006, mat = "satin" } = {}) => A.solid(O, grid(f, U, V, tint, th), "#ffffff", 0, 0, 0, 0, 0, 0, { weight: w, mat });
/** Poids d'une jupe à cerceaux : elle tient au bassin, les cuisses ne font que la balancer (part : leur part en bas). */
const cerceau = (A, part = .4) => { const hy = A.at("LeftUpLeg").y; return p => { if (p[1] > 1.03) return A.torso.weight(p, p[1]); const r = Math.hypot(p[0], p[2]) || 1, h = part * ss(-.05, .45, hy - p[1]), l = ss(-.8 * r, .8 * r, p[0]); return [["Hips", 1 - h], ["LeftUpLeg", h * l], ["RightUpLeg", h * (1 - l)]].filter(x => x[1] > .004); }; };
/** Point posé sur le crâne : a = 0 devant, 90° à gauche ; th = 0 au sommet. */
const crane = (m, a, th, k = 1.07) => [sin(a) * sin(th) * m.head.a * k, m.head.oy + cos(th) * m.head.a * k * (m.head.sy || 1), cos(a) * sin(th) * m.head.a * k];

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

/** Fiches : couleurs et tête. s1_x: fiche({ skin, coat, pants, shoe, trim, face: { eyes, brow, hair, mouth, calotte: false } }) (calotte: false si tu sculptes la chevelure).
 *  Garde la forme « s1_x: fiche( ». */
export const FICHES = {
  s1_ombelle: fiche({ skin: "#f1c9a8", coat: IVORY, pants: "#ff6a3d", glove: "#f6e6cb", shoe: IVORY, trim: RED, face: { eyes: "#8a5a2e", brow: "#6a2c16", hair: "#8a3b1e", mouth: "#c8414a", ears: true, angry: .2, calotte: false } }),
  s1_cachet: provisoireFiche("#ff8a3c", "#ffa040"),
  s1_gaspard: provisoireFiche("#ff8a3c", "#ffa040"),
  s1_mistral: provisoireFiche("#ff8a3c", "#a26bff"),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Ombelle = femme, Dame Cachet = femme, Gaspard Hélice = homme, Mistral = fin. */
export const COUPES = {
  // Ombelle : la robe-parachute. Douze fuseaux orange et ivoire gonflés d'air, douze suspentes, un harnais, une poignée rouge.
  s1_ombelle: { morph: "femme", nails: false, glove: true, spec: { bust: .022, waist: .95 }, make(A, c, m) {
    const { skin, glove } = c, hair = m.face.hair, oy = m.head.oy, ORANGE = "#ff6a3d", ROPE = "#bfa678", w = cerceau(A), B = A.torso;
    legs(A, [[-.1, .008, IVORY], [.5, .014], [1.5, .013], [1.74, .016], [1.74, .006], [2.02, .006]], { ...S, fold: .004 });
    arms(A, [[-.2, .008, IVORY], [.1, .011], [.6, .009], [1.12, .008], [1.12, .013, glove], [1.2, .01], [2, .006]], { ...S, fold: .003 });
    both(s => { A.band(A.arm[s], 1.135, SAND, { w: .016, h: .004, out: .012 }); A.place(A.arm[s], 1.135, d(90), .017, ball(.0062, 8), BRASS, { ...M, scale: [1, 1, .6] }); });
    A.wrap(B, [[.868, .004, IVORY], [1.06, .008], [1.25, .009], [1.46, .01], [1.54, .008], [1.54, 0, skin], [1.62, 0]], { ...S, cap0: true, fold: 0 });
    A.band(B, 1.534, IVORY, { w: .014, h: .004, out: .007, ...S });
    // jupe-voilure : elle bombe dès la taille, tombe droit, et chaque fuseau se gonfle jusqu'à l'ourlet festonné
    const lobe = a => abs(cos(6 * a)), top = 1.085, len = a => 1.035 + .03 * lobe(a) ** .7 - .03 * bell(wr(a), .5);
    const R = (v, a) => .3 * sin(PI / 2 * Math.min(1, v / .46)) ** .8 + .016 * v + lobe(a) ** .6 * (.012 * ss(0, .2, v) + .034 * ss(.4, .95, v)) - .032 * ss(.9, 1, v);
    const at = (v, a, o = 0) => { const y = Math.max(.022, top - len(a) * v), p = B.at(Math.max(.955, y), a, .012), l = Math.hypot(p[0], p[2]) || 1, r = R(v, a) + o; return [p[0] * (1 + r / l), y, p[2] * (1 + r / l)]; };
    voile(A, (u, v) => at(v, d(15) + u * TAU), cells(12, 8), [...even(22).map(([v]) => [v * .972, 0]), [.972, 1], [1, 1]], (i, j, u) => new T.Color(j ? SAND : i % 2 ? ORANGE : IVORY).multiplyScalar(.82 + .18 * lobe(d(15) + u * TAU) ** .5), w);
    // douze suspentes le long des coutures, réunies trois par trois dans quatre mousquetons
    for (let k = 0; k < 12; k++) { const as = d(15 + 30 * k), ac = d(45 + 90 * Math.floor(k / 3));
      A.lock(Array.from({ length: 15 }, (_, q) => { const v = mix(.014, .985, (q / 14) ** 1.25); return at(v, mix(ac, as, ss(0, .2, v)), .0045); }), [.0042, .0042], ROPE, { n: 5, m: 30, weight: p => w(p), k0: 1 }); A.solid(O, ball(.0085, 8), BRASS, ...at(.978, as, .005), 0, 0, 0, { weight: w, scale: [1, 1.25, 1], ...M }); }
    for (const a of [45, 135, 225, 315]) { A.place(B, 1.07, d(a), .024, ring(.019, .0044, 18).scale(.64, 1, 1), BRASS, M); A.place(B, 1.094, d(a), .024, ball(.0075, 8), BRASS, M); }
    // harnais : ceinture large, deux bretelles, sangle de poitrine à boucle, et la poignée rouge sur le cœur
    A.band(B, 1.105, SAND, { w: .052, h: .007, out: .015 }); pt(A, 1.105, 0, .05, .06, BRASS, { out: .024, th: .006, e: .3, n: 22, ...M }); pt(A, 1.105, 0, .028, .036, shade(SAND, .78), { out: .03, th: .002, e: .3, n: 16 });
    both((s, i) => A.strap(B, [[1.125, d(21 * i)], [1.26, d(19 * i)], [1.38, d(23 * i)], [1.44, d(40 * i)], [1.466, d(84 * i)], [1.462, d(124 * i)], [1.38, d(157 * i)], [1.26, d(163 * i)], [1.125, d(159 * i)]], .032, SAND, { out: .013, th: .005, m: 54 }));
    A.strap(B, [[1.388, d(-32)], [1.392, d(-12)], [1.392, d(12)], [1.388, d(32)]], .028, SAND, { out: .018, th: .005 }); pt(A, 1.392, 0, .046, .04, BRASS, { out: .025, th: .006, e: .28, n: 22, ...M }); pt(A, 1.392, 0, .024, .02, shade(SAND, .78), { out: .031, th: .002, e: .3, n: 16 });
    A.patch(B, 1.3, d(-20), .04, .075, shade(SAND, .86), { out: .019, th: .004, e: .3 });
    A.place(B, 1.3, d(-20), .028, new T.TorusGeometry(.029, .0068, 8, 20, PI), RED, { rot: PI / 2, ...S }); A.place(B, 1.3, d(-20), .028, new T.CylinderGeometry(.0068, .0068, .071, 8).rotateZ(PI / 2), RED, { rot: PI / 2, ...S });
    // chignon bas roulé, raie au milieu
    skull(A, m, hair, { lim1: line([[0, .27], [.2, .31], [.36, .44], [.45, .58], [.55, .6], [.72, .64], [1, .7]]), lift: (a, t) => mix(.062, .028 + .034 * ss(0, .3, Math.min(abs(a), PI - abs(a))), ss(.02, .22, t)), ripple: .004 , waves: 22, twist: 0, ...S });
    for (let k = 0; k < 3; k++) hl(A, Array.from({ length: 9 }, (_, j) => { const t = j / 8, x = (t * 2 - 1) * .088, e = 1 - (t * 2 - 1) ** 2, q = k * TAU / 3 + t * 7, r = .017 * e ** .5; return [x, oy - .098 + .012 * (1 - e) + sin(q) * r, -.112 - .04 * e + cos(q) * r * .8]; }), [.012, .027, .031, .027, .012], k === 1 ? shade(hair, .82) : hair, { n: 9, m: 30, ...S });
    both((s, i) => { hl(A, [crane(m, d(8 * i), d(46)), crane(m, d(50 * i), d(62), 1.09), crane(m, d(92 * i), d(86), 1.085), crane(m, d(140 * i), d(112), 1.06), [.05 * i, oy - .095, -.14]], [.01, .03, .032, .026, .012], hair, { flat: .42, m: 26, ...S });
      H(A, ring(.0075, .0022, 12), BRASS, .156 * i, oy - .046, .012, { ry: PI / 2, ...M }); H(A, ring(.0125, .0028, 16).scale(.64, 1, 1), BRASS, .156 * i, oy - .066, .012, { ry: PI / 2, ...M }); });
    // bibi « extracteur » : une petite voilure plantée dans les cheveux, penchée sur le côté gauche
    const K = crane(m, d(84), d(27), 1.04), tl = d(22), ph = (x, y, z) => [K[0] + x * cos(tl) + y * sin(tl), K[1] - x * sin(tl) + y * cos(tl), K[2] + z], C = ph(0, .09, 0);
    H(A, voilure(.1, .058, 8, i => i % 2 ? ORANGE : IVORY), "#ffffff", C[0], C[1], C[2], { rz: -tl, ...S }); H(A, ball(.009, 10), BRASS, ...ph(0, .149, 0), M); H(A, ball(.009, 10), BRASS, ...K, M);
    for (let k = 0; k < 8; k++) hl(A, [K, ph(sin(k * TAU / 8) * .099, .09, cos(k * TAU / 8) * .099)], [.0015, .0015], BRASS, { n: 4, m: 1, k0: 1, ...M });
    hl(A, [K, crane(m, d(130), d(52), 1.075), crane(m, d(165), d(84), 1.075), [.012, oy - .085, -.158]], [.0016, .0016], BRASS, { n: 4, m: 12, k0: 1, ...M });
    A.shoes({ c: IVORY, sole: SAND, trim: SAND, toe: ORANGE, size: .92, high: .034, heel: .008, ...S });
  } },
  s1_cachet: provisoireCoupe("femme"),
  s1_gaspard: provisoireCoupe("homme"),
  s1_mistral: provisoireCoupe("fin"),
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
  s1_ombelle: ["mannequin", { ex: "proud", h: [.2, -.3], yaw: -.16, lk: .06 }],
  s1_cachet: ["magazine", { lk: .302 }],
  s1_gaspard: ["poches", { lk: .303 }],
  s1_mistral: ["croise", { lk: .304 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
  s1_ombelle: "longue",
};
