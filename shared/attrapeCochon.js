// Attrape-cochon : mode temporaire du passe cochons. Un seul cochon, quinze secondes à le garder dans les bras.
// Fichier partagé : le serveur juge avec ces nombres, le jeu affiche les mêmes. Aucune autre copie des règles.
const COCHONS = require("./cochons");

const CARTES = [
  { id: "cochon-petitdej", nom: "Le petit-déj", desc: "Une table de petit-déjeuner géante. Il n'aime pas du tout l'assiette de bacon.", art: ["🥞", "#e0a24a", "#6a3420"] },
  { id: "cochon-bain", nom: "La salle de bain", desc: "Mousse, savonnettes et cuvette à réaction.", art: ["🛁", "#58b9d6", "#1f4a66"] },
  { id: "cochon-toit", nom: "Le toit du voisin", desc: "Cheminées soufflantes et fils à linge, au coucher du soleil.", art: ["🏠", "#e0785a", "#3a2a55"] },
  { id: "cochon-bureau", nom: "Le bureau", desc: "Clavier, agrafeuse et café brûlant, format cochon.", art: ["🖇️", "#5f9a72", "#25323e"] },
  { id: "cochon-gruyere", nom: "La lune de gruyère", desc: "Tout saute plus haut. Même le cochon.", art: ["🧀", "#e8c443", "#2a2450"] },
];
const PAR_CARTE = new Map(CARTES.map(c => [c.id, c]));
const nomCarte = id => PAR_CARTE.get(id)?.nom || "";

/** Toutes les durées sont en millisecondes, les longueurs en mètres, les vitesses en m/s. */
const REGLES = {
  GARDE: 15000,                        // temps à atteindre, cochon en main
  PAS: 33,                             // un tour de serveur
  ATTENTE: 15000, PREP: 4000, FETE: 6000, FIN: 10000, // attente des chargements, compte à rebours, fête de manche, écran de fin
  FATIGUE: 75000, CAP: 180000, AIDE: [35000, 110000], // manche longue : le cochon s'habitue peu à peu (AIDE : début, plein effet), porteur plus rapide à FATIGUE, le plus grand chrono gagne à CAP
  CIBLE: n => n >= 4 ? 2 : 3,          // manches à gagner selon le nombre de joueurs au départ
  // porteur
  PORTEUR: { k: 0.72, kJoueur: 0.045, tard: 1, tire: 0.8, neuf: 1200, parJoueur: 600, pris: 800, repris: 1500 }, // vitesse ; protection après un vol (plus longue à 4 et plus), après une prise libre ; l'ancien porteur attend
  BOOST: { k: 1.5, ms: 2500, retour: 9000, r: 1.1, dy: 1.2 },
  PRISE: { max: 100, regen: 5, ruade: 34, ruadeBoost: 24, ruadeParee: 6, epaule: 40, epauleParee: 12, plonge: 45, plongeOk: 70, // un plongeon arrache si la prise est à 70 ou moins ; sinon elle perd 45 (il faut insister, ou s'y mettre à deux)
    tire: 32, serre: 5, tard: 0.35 }, // tard : pertes multipliées quand le cochon est bien habitué
  RUADE: { min: 2600, max: 4200, boost: 1400, boostPremier: 600, annonce: 550, avant: 400, apres: 120, pousse: 3.2, pousseParee: 1, solo: 0.85 },
  SERRE: { cd: 200, rate: 700 },       // appui sans rien à parer : mains crispées 0,7 s
  // prendre le cochon libre à la main
  PREND: { r: 1.45, bas: -0.9, haut: 1.3, cone: 0.2, colle: 0.8, cd: 500 },
  // gestes : dist/dur = élan ; de/a = instants où le geste touche ; r, dy = portée ; cd = attente depuis le départ ; rate/touche = à terre ensuite
  GESTES: {
    plonge: { dist: 3.6, dur: 340, haut: 3.2, de: 60, a: 600, r: 0.95, rLibre: 1.1, dy: 1.1, cd: 2200, rate: 900, touche: 450 },
    epaule: { dist: 1.6, dur: 180, haut: 0, de: 40, a: 380, r: 0.95, dy: 1.1, cd: 1300, rate: 350, touche: 250, pousse: 5.5, pare: 450 },
    tacle: { r: 0.95, dy: 0.45, cd: 2500, chute: 650 },               // la glissade du jeu : rien à envoyer
    bombe: { vy: -21, sol: 1.8, chute: 1.2, r: 1.7, dy: 1.3, a: 1700, cd: 3000, rate: 950, touche: 500, sonne: 350 },
    tire: { r: 1.5, lache: 1.9, max: 4000, cd: 1200, k: 0.62 },
  },
  // cochon éjecté : vitesse en plan, vers le haut, et écart au hasard (radians) ; libre = ms avant que les autres puissent le prendre
  EJECTE: { tacle: [4, 5.5, .6], epaule: [3.5, 5, .2], bombe: [2.5, 8.2, 3.14], ruade: [2, 6.5, .5], chute: [0, 3, 0], parti: [0, 3, 0], temps: [0, 3, 0], libre: 250 },
  ABRI: 1800,                          // après une chute ou un étourdissement : plus rien ne le refait tomber pendant ce temps
  VIDE: 1200,                          // tombé hors de l'arène : replacé, immobile ce temps-là
  COCHON: {
    R: 0.32, H: 0.62, MARCHE: 0.45, G: 22,
    marche: 1.2, trot: 4.5, galop: 8.6, pointe: 10.8, acc: 26, virage: 16,
    saut: 7.6, vue: 11, ouie: 5, esquive: 2.2, esquiveCd: 2200,
    souffle: 100, pointeCout: 42, pointeMs: 1100, regen: 12,
    surprise: 350, doubleRegard: 700, moulin: 450, sonne: 900,
    las: 12000, lasSolo: 18000, lasMax: 32000, lasK: 0.75,  // libre depuis longtemps : il ralentit jusqu'à ×0,75
  },
  BASE: 20000,                         // présence mini (ms) pour qu'une manche ou un match rapporte de l'XP
};

/** Ce que fait le cochon, une valeur par animation (envoyée en uint8). */
const ACTES = ["calme", "regarde", "double", "moulin", "trotte", "galope", "derape", "feinte", "bluffe", "saute", "coince", "sonne", "souffle", "tenu", "lance", "fete", "coquille", "statue"];
const ACTE = Object.freeze(Object.fromEntries(ACTES.map((a, i) => [a, i])));

/** Caractères. v vitesse, s souffle, a adhérence, r rythme des ruades, f force des ruades, b bluffs et feintes, j saut, p allure du porteur, o vue, x manie. */
const T = (nom, dit, o = {}) => Object.freeze({ nom, dit, v: 1, s: 1, a: 1, r: 1, f: 1, b: 1, j: 1, p: 1, o: 1, x: "", ...o });
const TRAITS = {
  cochon_pomme: T("Vif", "Petit, rapide, léger.", { v: 1.06, p: 1.06, s: .9 }),
  cochon_cite: T("Provocateur", "Il fonce sur toi. Presque.", { b: 2.2 }),
  cochon_bierre: T("Pompette", "Même lui ne sait pas où il va.", { a: .7, x: "zigzag" }),
  cochon_emo: T("Boudeur", "Il s'arrête pour soupirer, puis il se venge.", { s: .65, r: 1.25 }),
  cochon_trauma: T("Parano", "Il t'a déjà vu.", { v: 1.07, o: 1.6, r: 1.15 }),
  cochon_monocle: T("Distingué", "Il esquive avec élégance.", { r: .75, b: 1.5 }),
  cochon_cube: T("Carré", "Il rebondit sur les murs.", { p: .95, x: "rebond" }),
  cochon_citron: T("Pressé", "Il ne se fatigue jamais.", { s: 1.6, v: .98 }),
  cochon_neige: T("Savonnette", "Il glisse, au sol comme dans les bras.", { a: .5, f: 1.2 }),
  cochon_debile: T("Tête en l'air", "Il regarde ailleurs. Attention au mur.", { o: .6, x: "distrait" }),
  cochon_ferrero: T("Emballé", "Il part au quart de tour.", { j: 1.12, r: 1.1 }),
  cochon_coquillage: T("Carapace", "Il rentre dedans au dernier moment.", { v: .96, x: "coquille" }),
  cochon_cochanus: T("Costaud", "Lourd à porter, dur à tenir.", { v: .93, p: .9, f: 1.25 }),
  cochon_rappeur: T("En rythme", "Ses ruades tombent sur le temps.", { f: 1.2, x: "rythme" }),
  cochon_jiangshi: T("Bondissant", "Il ne court pas, il saute.", { j: 1.3, x: "bonds" }),
  cochon_chicha: T("Enfumé", "Un petit nuage et il n'est plus là.", { s: .75, x: "fumee" }),
  cochon_statue: T("Lourdaud", "S'il ne bouge plus, c'est peut-être lui.", { v: .9, p: .88, r: .7, x: "statue" }),
};
const IDS = Object.keys(TRAITS);

/** Ouvert pendant le passe cochons, pas un jour de plus. */
const ouvert = (now = Date.now()) => COCHONS.ouvert(now);
/** Options de création d'une salle, remises au propre (appelé tout en haut de onCreate). */
function prepareOptions(o) {
  if (!ouvert()) throw new Error("Attrape-cochon est terminé.");
  o.map = PAR_CARTE.has(o.map) ? o.map : CARTES[Math.floor(Math.random() * CARTES.length)].id;
  o.mutator = ""; o.variant = ""; o.format = ""; o.startPistol = false; o.loseInv = false; o.weapons = undefined;
}
/** Chrono d'un joueur après « ms » : il monte en main, il redescend sinon, seconde pour seconde. */
const chrono = (garde, tient, ms) => Math.max(0, Math.min(REGLES.GARDE, garde + (tient ? ms : -ms)));
/** Protection (ms) du nouveau porteur ; n : joueurs présents. */
const protection = (vol, n) => vol ? REGLES.PORTEUR.neuf + REGLES.PORTEUR.parJoueur * Math.max(0, Math.min(8, n) - 3) : REGLES.PORTEUR.pris;
/** Allure du porteur : facteur de vitesse, le même des deux côtés. */
function allurePorteur({ id, boost = false, tire = false, tard = false, n = 2 }) { // n : joueurs présents. Plus ils sont nombreux à le chasser, moins le porteur est ralenti
  const P = REGLES.PORTEUR, t = TRAITS[id];
  return Math.max(tard ? P.tard : 0, P.k + P.kJoueur * Math.max(0, Math.min(6, n) - 2)) * (t?.p || 1) * (boost ? REGLES.BOOST.k : 1) * (tire ? P.tire : 1);
}
/** Où se trouve le cochon tenu : contre la poitrine, un peu en avant (origine du cochon = ses sabots). */
function tenu(x, y, z, ry, out = [0, 0, 0]) { out[0] = x + Math.sin(ry) * .42; out[1] = y + .92; out[2] = z + Math.cos(ry) * .42; return out; }
/** Distance en plan d'un point au segment a→b. */
function auSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, k = l2 > 1e-8 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * k, pz - az - dz * k);
}
module.exports = { CARTES, PAR_CARTE, nomCarte, REGLES, ACTES, ACTE, TRAITS, IDS, ouvert, prepareOptions, chrono, protection, allurePorteur, tenu, auSegment };
