// Vague 3 : ajoute les sacs des deux lots à l'atelier. Importé par skins.js.
import { ajouteSacs } from "../sugarAtelierSacs.js";
import * as A from "./sacsA.js";
import * as B from "./sacsB.js";

for (const l of [A, B]) ajouteSacs(l.SACS, l.ICONES);
