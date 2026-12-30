// Vague 3 : ajoute les motifs des deux lots et rend leurs matières. Importé par items.js.
import { ajouteMotifs } from "../sugarAtelierMotifs.js";
import * as A from "./motifsA.js";
import * as B from "./motifsB.js";

for (const l of [A, B]) ajouteMotifs(l.MOTIFS, l.VIVANTS);
export const V3_MATIERES = { ...A.MATIERES, ...B.MATIERES };
