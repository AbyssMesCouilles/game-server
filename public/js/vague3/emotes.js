// Vague 3 : réunit les trois lots d'emotes. Importé par character.js (liste, poses, accessoires), audio.js (musiques) et faces.js (visages).
import * as A from "./emotesA.js";
import * as B from "./emotesB.js";
import * as C from "./emotesC.js";

const LOTS = [A, B, C];
export const V3_EMOTES = LOTS.flatMap(l => l.EMOTES).map(e => ({ ...e, quest: true, season: 1, wave: 3, shop: !!e.shop }));
export const v3Pose = Object.assign({}, ...LOTS.map(l => l.POSES)), V3_FACES = Object.assign({}, ...LOTS.map(l => l.FACES)), v3Effects = Object.assign({}, ...LOTS.map(l => l.EFFETS));
const scores = Object.assign({}, ...LOTS.map(l => l.MUSIQUES));
// `from` : instant rejoint quand on entre dans un duo déjà lancé (même règle que sugarSpectacle.js).
export const v3Music = Object.fromEntries(Object.keys(scores).map(id => [id, (K, from = 0) => {
  if (!(from > .05)) return scores[id](K); const L = {}; for (const f in K) L[f] = (d, ...a) => { if (d >= from) K[f](d - from, ...a); }; scores[id](L);
}]));
