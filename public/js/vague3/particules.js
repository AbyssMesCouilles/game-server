// Vague 3 : ajoute les effets d'élimination et les traînées des deux lots. Importé par effects.js.
import { ajouteEffets } from "../sugarAtelierEffets.js";
import * as E from "./effets.js";
import * as T from "./trainees.js";

ajouteEffets({ dessins: { ...E.DESSINS, ...T.DESSINS }, effets: E.EFFETS, trainees: T.TRAINEES });
