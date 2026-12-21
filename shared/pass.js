// Passe de combat — Saison 0 « Origines » : 30 niveaux, XP gagnée en jouant, récompenses exclusives.
// Fichier partagé (serveur et jeu).
const SEASON = { id: 0, name: "Saison 0", title: "Origines", start: Date.UTC(2026, 11, 21), end: Date.UTC(2027, 2, 22) };
const LEVELS = 30;
/** XP pour passer du niveau lvl au niveau lvl + 1 (de plus en plus long). */
const xpNeed = lvl => 900 + 100 * lvl;
/** Niveau atteint avec cette XP totale, et avancement dans le niveau en cours. */
function levelOf(xp) {
  let l = 0, x = Math.max(0, xp | 0);
  while (l < LEVELS && x >= xpNeed(l)) { x -= xpNeed(l); l++; }
  return { lvl: l, into: l < LEVELS ? x : 0, need: l < LEVELS ? xpNeed(l) : 0 };
}
// ce qui rapporte de l'XP
const XP = {
  kill: 100, headKill: 40, streak5: 150, damagePer: 10, game: 60, minute: 25, heal: 4, barrel: 10, round: 120,
  quest: { easy: 250, medium: 400, hard: 600, epic: 900 }, contract: 150, weekly: { easy: 500, medium: 800, hard: 1200 },
};
const XP_LABEL = { kill: "Élimination", headKill: "Tir à la tête", streak5: "Série de 5", damage: "Dégâts", game: "Partie", minute: "Temps de jeu", heal: "Soin", barrel: "Bidon", quest: "Quête", contract: "Contrat", weekly: "Quête hebdo", round: "Manche", zkill: "Zombie", zwave: "Vague survécue", zclear: "Niveau Décharge" };
// récompenses : surtout des revêtements et des petits objets, le skin tout au bout. pts = points de compétence en bonus.
const R = (lvl, type, id, name, rar, extra = {}) => ({ lvl, type, id, name, rar, ...extra });
const REWARDS = [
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
];
module.exports = { SEASON, LEVELS, xpNeed, levelOf, XP, XP_LABEL, REWARDS };
