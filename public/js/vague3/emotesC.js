// Vague 3, lot « emotes-c » : quatre emotes. Marche à suivre : RECETTE.md, § 2. Modèle : sugarSpectacle.js.
// Ce fichier n'importe JAMAIS character.js, audio.js, faces.js ni vague3/emotes.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as THREE from "three";
//   import { ease, seg, hump, lerp, fract, pop, seed, mix3, std, add, lathe, free, inst, put, card, palm, cloud, cloudMat, burst, together, mate, join } from "../sugarAtelierEmotes.js";
//   import { bump, kick, rot, turn, dir, both, faceOf, bone, span, done, tint, stripes, confetti, nimbo, partner, headFit, SWEET } from "../sugarSpectacle.js";
//   import { plate, starShape } from "../sugarAtelier.js";

/** Liste : { id: "s1_x", label: "Nom", icon: "🎂", dur: 8, music: true, shop: true } (shop: true = vendue ; sinon gagnée par quête). */
export const EMOTES = [
];

/** Poses : s1_x(t, V, w, bass, hit, c) { return { arms, hands, feet, … }; } */
export const POSES = {
};

/** Visages : s1_x: t => (t < 2 ? "joy" : "proud") */
export const FACES = {
};

/** Accessoires : s1_x(c) { … return { update() {}, rig(t) { … }, dispose() { … } }; } */
export const EFFETS = {
};

/** Musiques : s1_x(K) { K.kick(0, 1); … } */
export const MUSIQUES = {
};
