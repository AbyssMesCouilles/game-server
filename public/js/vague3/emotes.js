// Vague 3 : réunit les trois lots d'emotes. Importé par character.js (liste, poses, accessoires), audio.js (musiques) et faces.js (visages).
import * as A from "./emotesA.js";
import * as B from "./emotesB.js";
import * as C from "./emotesC.js";
import * as I from "../idees/emotes.js"; // « Tes idées » : même moteur, mais hors saison
import { ajouteAttitudes } from "../lobbyAttitudes.js";
import { QUEUES } from "./poses.js";

// les tenues à queue ou à sabre prennent les poses de leur variante
ajouteAttitudes({}, Object.fromEntries(QUEUES.map(s => [s, "queue"])));

const V3 = [A, B, C], LOTS = [...V3, I];
export const V3_EMOTES = [...V3.flatMap(l => l.EMOTES).map(e => ({ ...e, quest: true, season: 1, wave: 3, shop: !!e.shop })), ...I.EMOTES.map(e => ({ ...e, quest: true }))];
export const v3Pose = Object.assign({}, ...LOTS.map(l => l.POSES)), V3_FACES = Object.assign({}, ...LOTS.map(l => l.FACES)), v3Effects = Object.assign({}, ...LOTS.map(l => l.EFFETS));
const scores = Object.assign({}, ...LOTS.map(l => l.MUSIQUES));
/** Formes longues à tailler avant la première partie, une par temps libre (warmup.js). */
export const V3_D_AVANCE = LOTS.flatMap(l => l.D_AVANCE || []);
/** En quittant la partie : les formes gardées d'une emote à l'autre quittent la carte graphique (game.js). */
export const v3Libere = () => { for (const l of LOTS) l.libere?.(); };
/** Moteur de son du jeu, donné par warmup.js : ce fichier ne l'importe pas (audio.js importe déjà celui-ci). Sans lui, tout est posé d'un coup. */
let son = null; export const v3Son = a => { son = a; };
// Une partition fait jusqu'à mille éléments de son : posée d'un bloc, elle figeait l'image 8 à 11 ms. Le début part tout de suite, la suite note par note,
// un quart de seconde d'avance au moins (AudioEngine.etale). Chaque note garde l'heure exacte fixée ici : rien ne change à l'oreille.
// `from` : instant rejoint quand on entre dans un duo déjà lancé (même règle que sugarSpectacle.js).
export const v3Music = Object.fromEntries(Object.keys(scores).map(id => [id, (K, from = 0) => {
  if (!(from > .05)) from = 0; const notes = [], L = {}; for (const f in K) L[f] = (d, ...a) => { if (d >= from) notes.push([d - from, f, a]); }; scores[id](L);
  if (!son?.ctx || !son.etale) { for (const [d, f, a] of notes) K[f](d, ...a); return; }
  const t0 = son.ctx.currentTime; notes.sort((a, b) => a[0] - b[0]);
  // plus personne ne danse : la fin du morceau n'est pas montée pour rien ; une note déjà passée (fenêtre cachée un moment) ne sonne pas en retard
  son.etale(notes.map(([d, f, a]) => [t0 + d, heure => { const reste = heure - son.ctx.currentTime; if (son.dancing > 0 && reste > -.25) K[f](reste, ...a); }]));
}]));
