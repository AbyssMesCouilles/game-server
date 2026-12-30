// Vague 3, lot « tenues-e » : quatre tenues de la troisième collection créative. Marche à suivre : RECETTE.md, § 1.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as T from "three";
//   import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "../body.js";
//   import { shell, line } from "../oldBodies.js";
//   import { d, both, legs, arms, body, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
//   import { fade, trail, even, cells, bands, grid, cloth, ruffle, cover, pleats, drop, skull, cord, freckle } from "../sugarDefile.js";

/** Fiches : couleurs et tête. s1_x: fiche({ skin, coat, pants, shoe, trim, face: { eyes, brow, hair, mouth, calotte: false } }) (calotte: false si tu sculptes la chevelure). */
export const FICHES = {
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. */
export const COUPES = {
};

/** Casier : identifiant, nom, rareté (medium, hard, epic, super), vendue en boutique (true) ou gagnée par quête (false). Garde cette forme exacte. */
export const CASIER = [
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches). */
export const ATTITUDES = {
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
};
