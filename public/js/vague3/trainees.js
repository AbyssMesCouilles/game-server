// Vague 3, lot « trainees » : six traînées de jetpack. Marche à suivre : RECETTE.md, § 7. Modèle : sugarAtelierEffets.js.
// Ce fichier n'importe JAMAIS effects.js ni vague3/particules.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as THREE from "three";
//   import { rnd, pick, ease, pop, round, ball, shine, starPath, heartPath, bit, V, out, dust, PASTEL, A, N } from "../sugarAtelierEffets.js";
// Contrôle du lot : LOT=trainees node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : une fumée à la couleur de la rareté.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
const provisoire = teinte => ({ flame: [0xffffff, teinte], tex: "smoke", cols: [teinte], size: [.2, .3], life: 1, down: 1, rate: .5 });
// ===== fin du gabarit ================================================================================================

/** Dessins : nom(g) { … } sur une image de 128 points, repère centré, rayon utile 58. Préfixe tes noms par « tr_ » (l'autre lot écrit dans la même table). */
export const DESSINS = {
};

/** Traînées : s1_x: { flame: [0xffc4e0, 0xffffff], tex: "tr_nuage", cols: [0xffffff], size: [.28, .46], life: 1.15, down: 1.1, rate: .75 } (tout sur UNE ligne).
 *  Garde la forme « deux espaces, s1_x: { » ; tex = un dessin de TA table DESSINS (ou "smoke"). */
export const TRAINEES = {
  s1_reverberes: provisoire(0xffa040),
  s1_laine: provisoire(0xa26bff),
  s1_enretard: provisoire(0xa26bff),
  s1_chaussettes: provisoire(0xa26bff),
  s1_fausses: provisoire(0x46b6ff),
  s1_gommettes: provisoire(0x46b6ff),
};
