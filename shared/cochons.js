// Passe cochons : mini passe temporaire, à côté du passe de combat. La même XP fait avancer les deux.
// Fichier partagé (serveur et jeu). Les noms sont les noms exacts choisis par le joueur : ne pas les « corriger ».
const DEBUT = Date.UTC(2027, 0, 1, 12), FIN = Date.UTC(2027, 0, 31, 23); // jusqu'au 31 janvier 2027 inclus (minuit, heure de Paris)
const DEPART = 1; // tout le monde commence au niveau 1 : le Cochon pomme est offert
/** XP du niveau lvl au suivant : toujours plus que le plus long niveau du passe classique (4 200). La vague 2 reste à 4 500 : vingt niveaux en un mois. */
const xpNeed = lvl => lvl < 10 ? 4500 + 100 * lvl : 4500;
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
  // vague 2
  R(11, "bag", "cochon_cube", "Cochon cube", "hard"),
  R(12, "tag", "cochon_presse", "Bien pressé", "medium"),
  R(13, "bag", "cochon_citron", "cochon citron", "hard"),
  R(14, "banner", "cochon_blizzard", "Seul dans le blizzard", "hard"),
  R(15, "bag", "cochon_neige", "cochon de neige", "hard"),
  R(16, "tag", "cochon_slurp", "Slurp", "hard"),
  R(17, "bag", "cochon_debile", "cochon débile", "epic"),
  R(18, "tag", "cochon_flair", "Au flair", "hard"),
  R(19, "bag", "cochon_ferrero", "cochon ferrero", "epic"),
  R(20, "banner", "cochon_ballotin", "Le dernier de la boîte", "epic"),
  R(21, "bag", "cochon_coquillage", "cochon coquillage", "epic"),
  R(22, "banner", "cochon_maree", "Marée basse", "epic"),
  R(23, "bag", "cochon_cochanus", "Cochanus", "epic"),
  R(24, "loading", "cochon_scene", "Première partie", "epic"),
  R(25, "bag", "cochon_rappeur", "Cochon rappeur", "epic"),
  R(26, "banner", "cochon_musee", "Nuit au musée", "epic"),
  R(27, "bag", "cochon_jiangshi", "cochon Jiangshi", "super"),
  R(28, "loading", "cochon_famille", "Photo de famille", "super"),
  R(29, "bag", "cochon_chicha", "Cochon fumeur de chicha", "super"),
  R(30, "bag", "cochon_statue", "Cochon Statue", "super"),
];
// Vague 2 : niveaux 11 à 30, en mystère jusqu'à cette date, puis ouverts tout seuls. L'XP gagnée après le niveau 10 est gardée et compte à son arrivée.
const VAGUE2 = Date.UTC(2027, 0, 1, 23), TOTAL = 30;
/** « Arrive dans 7 jours ». */
function arrivee(now = Date.now()) { const h = Math.ceil((VAGUE2 - now) / 3600000); return h <= 0 ? "Arrive très bientôt" : h <= 24 ? `Arrive dans ${h} h` : `Arrive dans ${Math.ceil(h / 24)} jours`; }
/** Dernier niveau ouvert en ce moment. */
const max = (now = Date.now()) => now >= VAGUE2 ? TOTAL : 10;
/** Récompense encore secrète (vague 2 pas arrivée) : absente du casier. */
const secret = (type, id, now = Date.now()) => (sourceOf(type, id)?.lvl || 0) > max(now);
const ouvert = (now = Date.now()) => now >= DEBUT && now < FIN;
function levelOf(xp, now = Date.now()) {
  const MAX = max(now); let l = DEPART, x = Math.max(0, xp | 0);
  while (l < MAX && x >= xpNeed(l)) { x -= xpNeed(l); l++; }
  return { lvl: l, into: l < MAX ? x : 0, need: l < MAX ? xpNeed(l) : 0 };
}
/** XP totale à avoir gagnée pour atteindre ce niveau. */
function xpTotal(lvl) { let s = 0; for (let l = DEPART; l < lvl; l++) s += xpNeed(l); return s; }
const sourceOf = (type, id) => REWARDS.find(r => r.type === type && r.id === id) || null;
const estCochon = id => typeof id === "string" && id.startsWith("cochon_") && !!sourceOf("bag", id);
module.exports = { DEBUT, FIN, max, secret, DEPART, VAGUE2, TOTAL, arrivee, REWARDS, xpNeed, xpTotal, levelOf, ouvert, sourceOf, estCochon };
