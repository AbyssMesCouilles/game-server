// Vague 3, lot « tenues-e » : quatre tenues de la troisième collection créative. Marche à suivre : RECETTE.md, § 1.
// Mêmes repères et mêmes outils que sugarParade.js. Ce fichier n'importe JAMAIS skins.js, sugarBodies.js, lobbyAttitudes.js ni vague3/tenues.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as T from "three";
//   import { TAU, MATS, ss, mix, bell, starGeo, shade, blendColor } from "../body.js";
//   import { shell, line } from "../oldBodies.js";
//   import { d, both, legs, arms, body, ball, ring, lat, H, hl, star, belt, sheet, pt, fiche, O } from "../sugarAtelierTenues.js";
//   import { fade, trail, even, cells, bands, grid, cloth, ruffle, cover, pleats, drop, skull, cord, freckle } from "../sugarDefile.js";
// Contrôle du lot : LOT=tenues-e node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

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
  s1_altesse: provisoireFiche("#ff5f93", "#ffa040"),
  s1_toutou: provisoireFiche("#ff5f93", "#a26bff"),
  s1_carton: provisoireFiche("#ff5f93", "#a26bff"),
  s1_languette: provisoireFiche("#ff5f93", "#46b6ff"),
};

/** Coupes : s1_x: { morph: "femme", spec: { … }, make(A, c, m) { … } }. Garde la forme « s1_x: { morph ». Morphologie prévue par le plan : Altesse Hélium = femme, Toutou Pouic = fin, Sire Carton = fort, Lise Languette = femme. */
export const COUPES = {
  s1_altesse: provisoireCoupe("femme"),
  s1_toutou: provisoireCoupe("fin"),
  s1_carton: provisoireCoupe("fort"),
  s1_languette: provisoireCoupe("femme"),
};

/** Casier : identifiant, nom, rareté, vendue en boutique (true) ou gagnée par quête (false). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const CASIER = [
  ["s1_altesse", "Altesse Hélium", "epic", true],
  ["s1_toutou", "Toutou Pouic", "hard", false],
  ["s1_carton", "Sire Carton", "hard", false],
  ["s1_languette", "Lise Languette", "medium", true],
];

/** Attitude du salon : s1_x: ["mannequin", { m: 1, ex: "cool" }] (nom d'une attitude de lobbyAttitudes.js, puis ses touches). Lignes d'attente : choisis la tienne.
 *  Deux tenues ne peuvent pas avoir la même attitude avec les mêmes touches (test/corps.test.cjs). */
export const ATTITUDES = {
  s1_altesse: ["magazine", { lk: .317 }],
  s1_toutou: ["poches", { lk: .318 }],
  s1_carton: ["croise", { lk: .319 }],
  s1_languette: ["lunettes", { lk: .320 }],
};

/** Coupe des jupes : s1_x: "longue" (robe jusqu'au sol) ou "courte" (jupe courte, robe ouverte devant). Rien pour un pantalon. */
export const ROBES = {
};
