// Passe cochons : mini passe temporaire, à côté du passe de combat. La même XP fait avancer les deux.
// Fichier partagé (serveur et jeu). Les noms sont les noms exacts choisis par le joueur : ne pas les « corriger ».
const DEBUT = Date.UTC(2027, 0, 1, 12), FIN = Date.UTC(2027, 0, 31, 23); // jusqu'au 31 janvier 2027 inclus (minuit, heure de Paris)
const MAX = 10, DEPART = 1; // tout le monde commence au niveau 1 : le Cochon pomme est offert
/** XP du niveau lvl au suivant : chaque niveau est plus long que le plus long du passe classique (4 200). */
const xpNeed = lvl => 4500 + 100 * lvl;
const R = (lvl, type, id, name, rar, extra = {}) => ({ lvl, type, id, name, rar, ...extra });
const REWARDS = [
  R(1, "bag", "cochon_pomme", "Cochon pomme", "medium"),
  R(2, "tag", "cochon_groink", "Groink groink", "medium"),
  R(3, "bag", "cochon_cite", "Cochon de cité", "hard"),
  R(4, "coins", "cochon_tirelire", "200 pièces", "hard", { n: 200 }),
  R(5, "bag", "cochon_bierre", "Cochon Bierre", "hard"),
  R(6, "banner", "cochon_boue", "Bain de boue", "epic"),
  R(7, "bag", "cochon_emo", "Cochon Emo", "epic"),
  R(8, "coins", "cochon_magot", "400 pièces", "epic", { n: 400 }),
  R(9, "bag", "cochon_trauma", "Cochon trauma", "epic"),
  R(10, "bag", "cochon_monocle", "cochon bien habillé avec monocle", "super"),
];
// Vague 2 : niveaux 11 à 30, montrés en mystère. L'XP gagnée après le niveau 10 est gardée et comptera à son arrivée
// (ajouter les récompenses à REWARDS et passer MAX à 30).
const VAGUE2 = Date.UTC(2027, 0, 8, 11), TOTAL = 30;
/** « Arrive dans 7 jours ». */
function arrivee(now = Date.now()) { const h = Math.ceil((VAGUE2 - now) / 3600000); return h <= 0 ? "Arrive très bientôt" : h <= 24 ? `Arrive dans ${h} h` : `Arrive dans ${Math.ceil(h / 24)} jours`; }
const ouvert = (now = Date.now()) => now >= DEBUT && now < FIN;
function levelOf(xp) {
  let l = DEPART, x = Math.max(0, xp | 0);
  while (l < MAX && x >= xpNeed(l)) { x -= xpNeed(l); l++; }
  return { lvl: l, into: l < MAX ? x : 0, need: l < MAX ? xpNeed(l) : 0 };
}
/** XP totale à avoir gagnée pour atteindre ce niveau. */
function xpTotal(lvl) { let s = 0; for (let l = DEPART; l < lvl; l++) s += xpNeed(l); return s; }
const sourceOf = (type, id) => REWARDS.find(r => r.type === type && r.id === id) || null;
const estCochon = id => typeof id === "string" && id.startsWith("cochon_") && !!sourceOf("bag", id);
module.exports = { DEBUT, FIN, MAX, DEPART, VAGUE2, TOTAL, arrivee, REWARDS, xpNeed, xpTotal, levelOf, ouvert, sourceOf, estCochon };
