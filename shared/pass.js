// Passe de combat : 30 niveaux par saison, XP gagnée en jouant, récompenses exclusives.
// Fichier partagé (serveur et jeu). La saison en cours est choisie par date : rien à relancer le jour du changement.

/** Début de la Saison 1 (minuit, heure de Paris). C'est la SEULE date à changer pour l'avancer ou la retarder. */
const S1_START = Date.UTC(2026, 11, 27, 23); // 28 décembre 2026
const S1_END = Date.UTC(2027, 1, 28, 23); // 1er mars 2027
const LEVELS = 30, MAX = 50; // niveaux 31 à 50 : bonus, une récompense tous les 5 niveaux
/** XP pour passer du niveau lvl au niveau lvl + 1 (de plus en plus long ; niveaux bonus : 4 200 chacun). */
const xpNeed = lvl => lvl < LEVELS ? 900 + 100 * lvl : 4200;
/** Niveau atteint avec cette XP totale, et avancement dans le niveau en cours. */
function levelOf(xp) {
  let l = 0, x = Math.max(0, xp | 0);
  while (l < MAX && x >= xpNeed(l)) { x -= xpNeed(l); l++; }
  return { lvl: l, into: l < MAX ? x : 0, need: l < MAX ? xpNeed(l) : 0 };
}
// ce qui rapporte de l'XP
const XP = {
  kill: 100, headKill: 40, streak5: 150, damagePer: 10, game: 60, minute: 25, heal: 4, barrel: 10, round: 120,
  quest: { easy: 250, medium: 400, hard: 600, epic: 900 }, contract: 150, weekly: { easy: 500, medium: 800, hard: 1200 },
};
const XP_LABEL = { secret: "Statuette dorée", kill: "Élimination", headKill: "Tir à la tête", streak5: "Série de 5", damage: "Dégâts", game: "Partie", minute: "Temps de jeu", heal: "Soin", barrel: "Bidon", quest: "Quête", contract: "Contrat", weekly: "Quête hebdo", round: "Manche", minuit: "Minuit Bis", zkill: "Zombie", zwave: "Vague survécue", zclear: "Niveau Décharge", zextra: "Niveau Extra", zmut: "Mutation de la semaine", daily: "Quête du jour", ach: "Succès", mapch: "Défi de carte", ffaWin: "Victoire" };
// ---------- Saison 0 « Origines » ----------
// récompenses : surtout des revêtements et des petits objets, le skin tout au bout. pts = points de compétence en bonus.
const R = (lvl, type, id, name, rar, extra = {}) => ({ lvl, type, id, name, rar, ...extra });
const REWARDS_S0 = [
  R(1, "coat", "s0_bronze", "Bronze Origines", "easy"),
  R(2, "tag", "s0", "Saison 0", "easy"),
  R(3, "coat", "s0_argent", "Argent Origines", "easy"),
  R(4, "banner", "s0_aube", "Aube d'Origines", "medium"),
  R(5, "emote", "s0_parade", "Parade", "medium", { pts: 1 }),
  R(6, "coat", "s0_circuit", "Circuit imprimé", "medium"),
  R(7, "loading", "s0_ecran1", "Origines : le départ", "medium"),
  R(8, "mod", "s0_holo", "Viseur Origines", "hard"),
  R(9, "coat", "s0_braise", "Braise", "medium"),
  R(10, "style", "holo", "Variante Holographique (tous tes skins)", "hard", { pts: 1 }),
  R(11, "coat", "s0_givre", "Givre", "medium"),
  R(12, "tag", "s0_veteran", "Vétéran S0", "medium"),
  R(13, "bag", "s0_reacteur", "Réacteur Origines", "hard"),
  R(14, "coat", "s0_jade", "Jade", "hard"),
  R(15, "mod", "s0_drum", "Chargeur tambour", "hard", { pts: 1 }),
  R(16, "banner", "s0_crepuscule", "Crépuscule d'Origines", "hard"),
  R(17, "coat", "s0_rubis", "Rubis", "hard"),
  R(18, "loading", "s0_ecran2", "Origines : l'affrontement", "hard"),
  R(19, "coat", "s0_nebuleuse", "Nébuleuse", "hard"),
  R(20, "style", "glitch", "Variante Glitch (tous tes skins)", "epic", { pts: 1 }),
  R(21, "coat", "s0_tigre", "Tigre royal", "epic"),
  R(22, "emote", "s0_trophee", "Trophée", "epic"),
  R(23, "coat", "s0_camoneige", "Camo des neiges", "epic"),
  R(24, "banner", "s0_origines", "Origines", "epic"),
  R(25, "mod", "s0_muzzle", "Silencieux Origines", "epic", { pts: 1 }),
  R(26, "coat", "s0_dorenoir", "Or noir", "epic"),
  R(27, "tag", "s0_legende", "Légende S0", "epic"),
  R(28, "coat", "s0_prisme", "Prisme", "epic"),
  R(29, "loading", "s0_ecran3", "Origines : la légende", "epic"),
  R(30, "skin", "sentinelle", "Sentinelle", "super", { pts: 1 }),
  // ---- niveaux bonus ----
  R(35, "banner", "s0_audela", "Au-delà des Origines", "epic", { bonus: true, pts: 1 }),
  R(40, "tag", "s0_audela", "Au-delà", "epic", { bonus: true, pts: 1 }),
  R(45, "coins", "s0_pieces", "2 000 pièces", "epic", { bonus: true, n: 2000, pts: 1 }),
  R(50, "emotepick", "super", "Emote super légendaire au choix", "super", { bonus: true, pts: 2 }),
];
// ---------- Saison 1 « Ciel de sucre » ----------
const REWARDS_S1 = [
  R(1, "coat", "s1_guimauve", "Guimauve", "easy"),
  R(2, "tag", "s1", "Saison 1", "easy"),
  R(3, "coat", "s1_menthe", "Menthe glacée", "easy"),
  R(4, "banner", "s1_matin", "Matin sucré", "medium"),
  R(5, "bag", "s1_ballon", "Montgolfière dragée", "medium", { pts: 1 }),
  R(6, "coat", "s1_dragee", "Dragées", "medium"),
  R(7, "loading", "s1_ecran1", "Ciel de sucre : l'envol", "medium"),
  R(8, "pose", "s1_salute", "Salut du pilote", "medium"),
  R(9, "coat", "s1_nuage", "Nuage", "medium"),
  R(10, "skin", "s1_sorbet", "Sorbet Polaire", "hard", { pts: 1 }),
  R(11, "tag", "s1_navigant", "Personnel navigant", "medium"),
  R(12, "coat", "s1_framboise", "Sorbet framboise", "medium"),
  R(13, "emote", "s1_filsucre", "Barbe à papa", "hard"),
  R(14, "coat", "s1_caramel", "Caramel coulant", "hard"),
  R(15, "banner", "s1_ballons", "Fête des ballons", "hard", { pts: 1 }),
  R(16, "loading", "s1_ecran2", "Ciel de sucre : bataille gourmande", "hard"),
  R(17, "coat", "s1_nacre", "Nacre", "hard"),
  R(18, "emote", "s1_avion", "Petit avion", "hard"),
  R(19, "coat", "s1_vitrail", "Vitrail de sucre", "hard"),
  R(20, "skin", "s1_alizee", "Alizée", "epic", { pts: 1 }),
  R(21, "coat", "s1_aurore", "Aurore sucrée", "epic"),
  R(22, "pose", "s1_crown", "Altesse", "epic"),
  R(23, "coat", "s1_zephyr", "Zéphyr", "epic"),
  R(24, "banner", "s1_mer", "Mer de nuages", "epic"),
  R(25, "bag", "s1_aureole", "Ailes d'aurore", "epic", { pts: 1 }),
  R(26, "coat", "s1_rosedore", "Rose et or", "epic"),
  R(27, "tag", "s1_legende", "Légende S1", "epic"),
  R(28, "coat", "s1_celeste", "Carte du ciel", "epic"),
  R(29, "loading", "s1_ecran3", "Ciel de sucre : l'impératrice", "epic"),
  R(30, "skin", "s1_cirrus", "Impératrice Cirrus", "super", { pts: 1 }),
  // ---- niveaux bonus ----
  R(35, "banner", "s1_stratosphere", "Stratosphère", "epic", { bonus: true, pts: 1 }),
  R(40, "tag", "s1_stratosphere", "Stratosphérique", "epic", { bonus: true, pts: 1 }),
  R(45, "coins", "s1_pieces", "2 000 pièces", "epic", { bonus: true, n: 2000, pts: 1 }),
  R(50, "emotepick", "super", "Emote super légendaire au choix", "super", { bonus: true, pts: 2 }),
];
/** Emotes super légendaires (musique et mise en scène) parmi lesquelles choisir au niveau 50. */
const PICK_EMOTES = ["watchawatcha", "pinkdiamond", "coconus", "92i", "ohreally", "shootingstars", "fukjerk", "ifyouknow", "x2x4x8", "longwayhome", "check"];

// ---------- Saisons datées ----------
/** Dans l'ordre. Une saison se termine quand la suivante commence ; la dernière reste affichée après sa fin. */
const SEASONS = [
  { id: 0, name: "Saison 0", title: "Origines", start: Date.UTC(2026, 11, 21), end: S1_START, rewards: REWARDS_S0 },
  { id: 1, name: "Saison 1", title: "Ciel de sucre", start: S1_START, end: S1_END, rewards: REWARDS_S1 },
];
const byId = id => SEASONS.find(s => s.id === id) || null;
/** Saison en cours à cette date. */
function seasonAt(now = Date.now()) {
  let cur = SEASONS[0];
  for (const s of SEASONS) if (now >= s.start) cur = s;
  return cur;
}
/** Vrai entre le début et la fin de cette saison (objets de boutique et quêtes de saison). */
const isLive = (id, now = Date.now()) => { const s = byId(id); return !!s && now >= s.start && now < s.end && seasonAt(now) === s; };
let followed = null;
/** Jeu : suit la saison annoncée par le serveur (l'horloge du joueur peut être fausse). null : retour à la date. */
function follow(id) { followed = byId(id); }
const current = () => followed || seasonAt();
/** Récompense de passe qui donne cet objet, toutes saisons confondues : { season, reward, past } ou null. */
function sourceOf(type, id) {
  const cur = current();
  for (const s of [cur, ...SEASONS]) { const reward = s.rewards.find(r => r.type === type && r.id === id); if (reward) return { season: s, reward, past: s.id < cur.id }; }
  return null;
}
module.exports = {
  // relus à chaque accès : le changement de saison se fait sans redémarrer (ne pas les copier dans une constante)
  get SEASON() { return current(); },
  get REWARDS() { return current().rewards; },
  SEASONS, S1_START, S1_END, byId, seasonAt, isLive, follow, sourceOf,
  LEVELS, MAX, xpNeed, levelOf, XP, XP_LABEL, PICK_EMOTES,
};
