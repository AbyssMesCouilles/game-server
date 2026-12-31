// Vague 3, lot « effets » : six effets d'élimination. Marche à suivre : RECETTE.md, § 6. Modèle : sugarAtelierEffets.js.
// Ce fichier n'importe JAMAIS effects.js ni vague3/particules.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as THREE from "three";
//   import { rnd, pick, ease, pop, round, ball, shine, starPath, heartPath, bit, V, out, dust, PASTEL, A, N } from "../sugarAtelierEffets.js";
// Contrôle du lot : LOT=effets node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : une gerbe de vingt disques à la couleur de la rareté.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
import * as PROVISOIRE from "../sugarAtelierEffets.js";
const provisoire = teinte => (fx, P, n) => { for (let i = 0; i < n(20); i++) PROVISOIRE.bit(fx, "fx_provisoire", P, { col: teinte, v: PROVISOIRE.out(3, PROVISOIRE.rnd(2, 5)), size: .3, g: 9, life: 1.5 }); };
// ===== fin du gabarit ================================================================================================

/** Dessins : nom(g) { … } sur une image de 128 points, repère centré, rayon utile 58. Préfixe tes noms par « fx_ » (l'autre lot écrit dans la même table). */
export const DESSINS = {
  fx_provisoire(g) { PROVISOIRE.round(g, 0, 0, 50, "#ffffff"); },
};

/** Effets : s1_x(fx, P, n) { for (let i = 0; i < n(26); i++) bit(fx, "fx_perle", P, { … }); } Garde la forme « deux espaces, s1_x(fx, P, n) { ». */
export const EFFETS = {
  s1_retour: provisoire(0xffa040),
  s1_etoiledeplus: provisoire(0xffa040),
  s1_largage: provisoire(0xa26bff),
  s1_badamtss: provisoire(0xa26bff),
  s1_pfuit: provisoire(0xa26bff),
  s1_dixsurdix: provisoire(0x46b6ff),
};
