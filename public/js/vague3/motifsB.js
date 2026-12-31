// Vague 3, lot « motifs-b » : six revêtements d'armes. Marche à suivre : RECETTE.md, § 4. Modèle : sugarAtelierMotifs.js.
// Chaque motif se raccorde sur ses quatre bords. Ce fichier n'importe JAMAIS items.js ni vague3/motifs.js.
// Imports utiles, à recopier selon tes besoins :
//   import { S, clamp, step, rgb, mix, ramp, seeded, field, swirl, at, disc, round, radial, star, flower, sprite } from "../sugarAtelierMotifs.js";
// Contrôle du lot : LOT=motifs-b node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : un fond à la couleur de la collection et des pois à la couleur de la rareté, matière mate.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
import * as PROVISOIRE from "../sugarAtelierMotifs.js";
const provisoire = {
  motif: (fond, pois) => g => { g.fillStyle = fond; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i++) PROVISOIRE.at(g, 32 + 64 * (i % 4) + 32 * (i >> 2), 64 + 128 * (i >> 2), 22, () => PROVISOIRE.disc(g, 0, 0, 22, pois)); },
  matiere: () => ["atelier", ["#ffffff"], .5, .1],
};
// ===== fin du gabarit ================================================================================================

/** Peintures : s1_x(g, R) { … } sur une image de 256 × 256. Garde la forme « deux espaces, s1_x(g ». */
export const MOTIFS = {
  s1_seizepas: provisoire.motif("#c9762c", "#ffa040"),
  s1_lutherie: provisoire.motif("#c9762c", "#a26bff"),
  s1_couchant: provisoire.motif("#3a3f9a", "#ffa040"),
  s1_chapiteau: provisoire.motif("#3a3f9a", "#46b6ff"),
  s1_baudruche: provisoire.motif("#ff5f93", "#46b6ff"),
  s1_cartonplein: provisoire.motif("#ff5f93", "#46b6ff"),
};

/** Motifs vivants : s1_x: { scroll: [0.012, -0.11], beat: [1.6, 0.16, 0.24] } Garde la forme « deux espaces, s1_x: { ».
 *  Vivants d'après le plan : s1_seizepas, s1_couchant, s1_chapiteau, s1_baudruche. */
export const VIVANTS = {
};

/** Matières : s1_x: ["atelier", ["#ffffff"], rugosité, métal] ou ["atelier", ["#ffffff"], rugosité, métal, "#ffffff", lueur]. Garde la forme « s1_x: ["atelier" ». */
export const MATIERES = {
  s1_seizepas: provisoire.matiere(),
  s1_lutherie: provisoire.matiere(),
  s1_couchant: provisoire.matiere(),
  s1_chapiteau: provisoire.matiere(),
  s1_baudruche: provisoire.matiere(),
  s1_cartonplein: provisoire.matiere(),
};
