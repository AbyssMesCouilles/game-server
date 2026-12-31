// Vague 3, lot « emotes-c » : quatre emotes. Marche à suivre : RECETTE.md, § 2. Modèle : sugarSpectacle.js.
// Ce fichier n'importe JAMAIS character.js, audio.js, faces.js ni vague3/emotes.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as THREE from "three";
//   import { ease, seg, hump, lerp, fract, pop, seed, mix3, std, add, lathe, free, inst, put, card, palm, cloud, cloudMat, burst, together, mate, join } from "../sugarAtelierEmotes.js";
//   import { bump, kick, rot, turn, dir, both, faceOf, bone, span, done, tint, stripes, confetti, nimbo, partner, headFit, SWEET } from "../sugarSpectacle.js";
//   import { plate, starShape } from "../sugarAtelier.js";
// Contrôle du lot : LOT=emotes-c node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : les deux bras levés qui se balancent, aucun accessoire, seize coups de grosse caisse.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
const provisoire = {
  pose: (t, V, w) => { const k = Math.sin(t * 6) * w; return { arms: { R: [V(-.22 - .4 * w, -.95 + 1.2 * w, .15), V(-.05 + .3 * k, -.85 + 1.8 * w, .5 - .25 * w)], L: [V(.22 + .4 * w, -.95 + 1.2 * w, .15), V(.05 + .3 * k, -.85 + 1.8 * w, .5 - .25 * w)] }, head: [.06 * w, .12 * k], sway: .05 * k }; },
  decor: () => ({ update() {}, dispose() {} }),
  musique: K => { for (let i = 0; i < 16; i++) K.kick(i * .4, 1); },
};
// ===== fin du gabarit ================================================================================================

/** Liste : { id: "s1_x", label: "Nom", icon: "🎂", dur: 8, music: true, shop: true } (shop: true = vendue ; sinon gagnée par quête).
 *  Lignes posées par le socle : identifiant, nom et vente sont DÉFINITIFS. Tu peux ajuster dur (7,5 à 10 s) et icon. */
export const EMOTES = [
  { id: "s1_atterrissage", label: "Atterrissage couture", icon: "🪂", dur: 8.5, music: true, shop: true },
  { id: "s1_aupied", label: "Au pied, l’orage !", icon: "🌩️", dur: 9, music: true },
  { id: "s1_allumage", label: "Allumage des étoiles", icon: "🌟", dur: 9, music: true, shop: true },
  { id: "s1_sculpteur", label: "Sculpteur de ballons", icon: "🐩", dur: 9, music: true, shop: true },
];

/** Poses : s1_x(t, V, w, bass, hit, c) { return { arms, hands, feet, … }; } Garde la forme « deux espaces, s1_x(t, V, w ». */
export const POSES = {
  s1_atterrissage: provisoire.pose,
  s1_aupied: provisoire.pose,
  s1_allumage: provisoire.pose,
  s1_sculpteur: provisoire.pose,
};

/** Visages : s1_x: t => (t < 2 ? "joy" : "proud") */
export const FACES = {
  s1_atterrissage: "happy",
  s1_aupied: "happy",
  s1_allumage: "happy",
  s1_sculpteur: "happy",
};

/** Accessoires : s1_x(c) { … return { update() {}, rig(t) { … }, dispose() { … } }; } Garde la forme « deux espaces, s1_x(c) { ». */
export const EFFETS = {
  s1_atterrissage: provisoire.decor,
  s1_aupied: provisoire.decor,
  s1_allumage: provisoire.decor,
  s1_sculpteur: provisoire.decor,
};

/** Musiques : s1_x(K) { K.kick(0, 1); … } Garde la forme « deux espaces, s1_x(K) { ». Entre 15 et 420 sons, tous avant la fin de l'emote. */
export const MUSIQUES = {
  s1_atterrissage: provisoire.musique,
  s1_aupied: provisoire.musique,
  s1_allumage: provisoire.musique,
  s1_sculpteur: provisoire.musique,
};
