// Cosmétiques de partie : effets d'élimination (visibles par tous à l'endroit où l'adversaire tombe) et traînées de jetpack.
// Fichier partagé : le serveur vérifie qu'on les possède, le jeu les dessine. « none » = celui de base, toujours disponible.
const KILLFX = [
  { id: "none", name: "Aucun", icon: "✖️", rar: "easy", free: true, desc: "Pas d'effet particulier." },
  { id: "confettis", name: "Confettis", icon: "🎉", rar: "medium", price: 600, desc: "Une pluie de confettis multicolores." },
  { id: "petales", name: "Pétales", icon: "🌸", rar: "medium", price: 600, desc: "Des pétales roses qui virevoltent." },
  { id: "neige", name: "Flocons", icon: "❄️", rar: "medium", price: 500, desc: "Une bourrasque de flocons de neige." },
  { id: "pieces", name: "Pluie de pièces", icon: "🪙", rar: "hard", price: 800, desc: "Des pièces d'or qui rebondissent au sol." },
  { id: "fantome", name: "Âme qui s'envole", icon: "👻", rar: "hard", price: 900, desc: "Une lueur blanche s'élève vers le ciel." },
  { id: "pixels", name: "Désintégration", icon: "👾", rar: "hard", price: 900, desc: "Des pixels néon qui s'évaporent." },
  { id: "flammes", name: "Flammes bleues", icon: "🔥", rar: "epic", price: 1100, desc: "Un brasier bleu qui jaillit du sol." },
  { id: "foudre", name: "Coup de foudre", icon: "⚡", rar: "epic", price: 1200, desc: "Un éclair tombe du ciel, avec le tonnerre." },
];
const TRAILS = [
  { id: "none", name: "Flamme classique", icon: "🔥", rar: "easy", free: true, desc: "La flamme orange du jetpack." },
  { id: "rose", name: "Fumée rose", icon: "🌸", rar: "medium", price: 600, desc: "Un panache de fumée rose." },
  { id: "glace", name: "Givre", icon: "🧊", rar: "medium", price: 600, desc: "Une traînée bleu glacier et des cristaux." },
  { id: "toxique", name: "Toxique", icon: "☣️", rar: "medium", price: 600, desc: "Une flamme verte et une fumée toxique." },
  { id: "neon", name: "Néon cyan", icon: "💠", rar: "hard", price: 800, desc: "Une traînée néon et des étincelles cyan." },
  { id: "etincelles", name: "Étincelles dorées", icon: "✨", rar: "hard", price: 900, desc: "Une gerbe d'étincelles d'or." },
  { id: "arcenciel", name: "Arc-en-ciel", icon: "🌈", rar: "epic", price: 1200, desc: "Toutes les couleurs, en continu." },
];
const BY_KFX = new Map(KILLFX.map(x => [x.id, x])), BY_TRAIL = new Map(TRAILS.map(x => [x.id, x]));
module.exports = { KILLFX, TRAILS, BY_KFX, BY_TRAIL };
