// Vague 3, lot « sacs-b » : six sacs. Marche à suivre : RECETTE.md, § 3. Modèle : sugarAtelierSacs.js.
// Repère : origine au milieu du dos, +z vers le joueur, -z vers l'extérieur. Ce fichier n'importe JAMAIS skins.js ni vague3/sacs.js.
// Imports utiles, à recopier selon tes besoins :
//   import * as T from "three";
//   import { TAU, PI, sin, cos, abs, min, max, hypot, atan2, floor, mix, clamp, smooth, rnd, V, fade, sway, ball, rbox, box, cyl, ring, gem, lathe, panels, loft, limb, tube, band, rail, sculpt, sheet, plate, outline, starShape, heartShape, roundRect, clay } from "../sugarAtelier.js";
//   import { harness, bow, puff, both, gloss, cloth, lit, GOLD, BRASS, STEEL, ROSE, CREAM, WHITE, MINT, TEAL, DEEP, SKY, NAVY, LEMON, LILAC, COCOA, CARAMEL, CHERRY, INK, LEAF } from "../sugarAtelierSacs.js";
// Contrôle du lot : LOT=sacs-b node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : les bretelles, une grosse boule à la couleur de la rareté et une petite boule blanche.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
import * as PROVISOIRE_FORMES from "../sugarAtelier.js";
import * as PROVISOIRE_SACS from "../sugarAtelierSacs.js";
const provisoire = teinte => k => { PROVISOIRE_SACS.harness(k, PROVISOIRE_SACS.NAVY); k.add(PROVISOIRE_FORMES.ball(.13), teinte, 0, .02, -.17); k.add(PROVISOIRE_FORMES.ball(.06), "#ffffff", 0, .2, -.17); };
// ===== fin du gabarit ================================================================================================

/** Sacs : s1_x(k) { harness(k, NAVY); k.add(forme, aspect, x, y, z, rx, ry, rz); … } Garde la forme « deux espaces, s1_x(k) { ». */
export const SACS = {
  s1_gramophone: provisoire("#ffa040"),
  s1_metronome: provisoire("#a26bff"),
  s1_hotte: provisoire("#ffe600"),
  s1_turbine: provisoire("#ffa040"),
  s1_bonbonne: provisoire("#a26bff"),
  s1_remontoir: provisoire("#46b6ff"),
};

/** Émoji montré quand la vignette manque : s1_x: "🎒" (posés par le socle d'après le plan). */
export const ICONES = {
  s1_gramophone: "📯",
  s1_metronome: "⏱️",
  s1_hotte: "🌟",
  s1_turbine: "🍭",
  s1_bonbonne: "🎈",
  s1_remontoir: "🗝️",
};
