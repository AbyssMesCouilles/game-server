// Vague 3 : réunit les cinq lots de tenues. Importé par skins.js (fiches et casier) et par sugarBodies.js (coupes).
import * as A from "./tenuesA.js";
import * as B from "./tenuesB.js";
import * as C from "./tenuesC.js";
import * as D from "./tenuesD.js";
import * as E from "./tenuesE.js";
import { ajouteAttitudes } from "../lobbyAttitudes.js";

const LOTS = [A, B, C, D, E], RAR = { medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
const FICHES = Object.assign({}, ...LOTS.map(l => l.FICHES));
export const V3_MODELS = Object.fromEntries(Object.entries(FICHES).map(([id, m]) => [id, { ...m, sugar: id }]));
export const V3_COUPES = Object.assign({}, ...LOTS.map(l => l.COUPES));
export const V3_SKINS = LOTS.flatMap(l => l.CASIER).map(([id, name, rar, sold]) => ({ id, name, rar: RAR[rar], ...(sold ? { shop: true } : { quest: true }), model: id, season: 1, wave: 3, cols: [FICHES[id].chest.col, FICHES[id].trim, FICHES[id].pelvis.col] }));
for (const l of LOTS) ajouteAttitudes(l.ATTITUDES, l.ROBES);
