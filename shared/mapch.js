// Défis de carte : trois défis par carte (bronze, argent, or). L'or donne la bannière de la carte.
// Fichier partagé : le serveur valide les paliers, le jeu affiche les mêmes défis et la progression.
const TIERS = [
  { id: "bronze", name: "Bronze", xp: 200, col: "#d08a52", medal: "🥉" },
  { id: "argent", name: "Argent", xp: 400, col: "#c9d4df", medal: "🥈" },
  { id: "or", name: "Or", xp: 800, col: "#ffc94a", medal: "🥇" },
];
const STD = (id, name) => [
  { stat: `mapGames.${id}`, n: 5, desc: "Joue 5 parties sur cette carte." },
  { stat: `mapKills.${id}`, n: 50, desc: "Fais 50 éliminations sur cette carte." },
  { stat: `mapHead.${id}`, n: 15, desc: "Fais 15 éliminations par tir à la tête ici." },
];
const MAPS = [
  ["conteneur", "Conteneur"], ["forest", "Forêt"], ["mall", "Centre commercial"], ["city", "Ville"], ["village", "Village de campagne"],
  ["nuclear", "Centrale nucléaire"], ["airport", "Aéroport"], ["nightparking", "Parking de nuit"], ["war", "Guerre"], ["postapo", "Post-apo"],
  ["cemetery", "Cimetière"], ["farm", "Ferme"], ["harbor", "Port"], ["construction", "Chantier"],
  ["lune", "Base lunaire"], ["train", "Train en marche"], ["plateforme", "Plateforme pétrolière"],
  ["aeropostale", "Aéropostale"], ["roseraie", "Roseraie de cristal"], ["cascades", "Cascades célestes"],
].map(([id, name]) => ({ id, name, banner: "map_" + id, tiers: STD(id, name) }));
MAPS.push({ id: "decharge", name: "La Décharge", banner: "map_decharge", tiers: [
  { stat: "zwaves", n: 25, desc: "Survis à 25 vagues de zombies." },
  { stat: "zkills", n: 1000, desc: "Élimine 1 000 zombies." },
  { stat: "zdone", n: 4, desc: "Termine le niveau 4." },
] });
const BY_MAP = new Map(MAPS.map(m => [m.id, m]));
const statPath = (st, p) => p.split(".").reduce((o, k) => (o == null ? 0 : o[k]), st || {}) || 0;
/** Palier atteint (0 à 3) d'après les statistiques : les défis se font dans l'ordre. */
function tierOf(stats, m) { let t = 0; for (const d of m.tiers) { if (statPath(stats, d.stat) >= d.n) t++; else break; } return t; }

module.exports = { TIERS, MAPS, BY_MAP, tierOf, statPath };
