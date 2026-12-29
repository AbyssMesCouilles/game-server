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
  { id: "s1_ballons", name: "Lâcher de ballons", icon: "🎈", rar: "medium", shop: true, price: 700, season: 1, wave: 1, desc: "Des ballons s’envolent, puis éclatent un par un." },
  { id: "s1_barbapapa", name: "Tornade de barbe à papa", icon: "🍭", rar: "hard", shop: true, price: 850, season: 1, wave: 1, desc: "Deux fils de sucre s’enroulent autour de ta cible." },
  { id: "s1_piecemontee", name: "Averse de macarons", icon: "🧁", rar: "medium", shop: true, price: 700, season: 1, wave: 1, desc: "Une pluie de macarons qui rebondissent." },
  { id: "s1_escadrille", name: "Escadrille de papier", icon: "🛩️", rar: "epic", shop: true, price: 1100, season: 1, wave: 1, desc: "Cinq avions en papier montent en spirale, fumée colorée comprise." },
  { id: "s1_arcade", name: "Bonus d’arcade", icon: "🕹️", rar: "hard", shop: true, price: 900, season: 1, wave: 1, desc: "Un gros « +100 », des cœurs en pixels et des étoiles." },
  { id: "s1_perles", name: "Thé renversé", icon: "🧋", rar: "hard", season: 1, wave: 1, desc: "Les perles de tapioca roulent partout." },
  { id: "s1_eclipse", name: "Petite éclipse", icon: "🌒", rar: "epic", season: 1, wave: 1, desc: "Une éclipse avale la lumière, puis s’effondre." },
  { id: "s1_geyser", name: "Geyser du lagon", icon: "🌊", rar: "hard", season: 1, wave: 1, desc: "Une colonne d’eau turquoise et ses bulles." },
];
const TRAILS = [
  { id: "none", name: "Flamme classique", icon: "🔥", rar: "easy", free: true, desc: "La flamme orange du jetpack." },
  { id: "rose", name: "Fumée rose", icon: "🌸", rar: "medium", price: 600, desc: "Un panache de fumée rose." },
  { id: "glace", name: "Givre", icon: "🧊", rar: "medium", price: 600, desc: "Une traînée bleu glacier et des cristaux." },
  { id: "toxique", name: "Toxique", icon: "☣️", rar: "medium", price: 600, desc: "Une flamme verte et une fumée toxique." },
  { id: "neon", name: "Néon cyan", icon: "💠", rar: "hard", price: 800, desc: "Une traînée néon et des étincelles cyan." },
  { id: "etincelles", name: "Étincelles dorées", icon: "✨", rar: "hard", price: 900, desc: "Une gerbe d'étincelles d'or." },
  { id: "arcenciel", name: "Arc-en-ciel", icon: "🌈", rar: "epic", price: 1200, desc: "Toutes les couleurs, en continu." },
  { id: "s1_nuages", name: "Chapelet de nuages", icon: "☁️", rar: "medium", shop: true, price: 700, season: 1, wave: 1, desc: "De petits nuages pastel restent derrière toi." },
  { id: "s1_bonbons", name: "Sac percé", icon: "🍬", rar: "hard", shop: true, price: 850, season: 1, wave: 1, desc: "Des bonbons tombent en tournoyant." },
  { id: "s1_erable", name: "Sirop d’érable", icon: "🍯", rar: "medium", shop: true, price: 700, season: 1, wave: 1, desc: "De grosses gouttes dorées." },
  { id: "s1_fumigenes", name: "Fumigènes de voltige", icon: "🎪", rar: "epic", shop: true, price: 1100, season: 1, wave: 1, desc: "Deux fumées, rose et turquoise, qui se croisent." },
  { id: "s1_coeurs", name: "Billets doux", icon: "💕", rar: "medium", shop: true, price: 700, season: 1, wave: 1, desc: "Une traînée de cœurs qui flottent." },
  { id: "s1_bulles", name: "Bain moussant", icon: "🫧", rar: "medium", season: 1, wave: 1, desc: "Des bulles irisées qui remontent." },
  { id: "s1_tapioca", name: "Fond de gobelet", icon: "🟤", rar: "hard", season: 1, wave: 1, desc: "Des perles de tapioca et un nuage de lait." },
  { id: "s1_couronne", name: "Couronne solaire", icon: "🌘", rar: "epic", season: 1, wave: 1, desc: "Des étoiles d’or dans une fumée d’éclipse." },
];
const BY_KFX = new Map(KILLFX.map(x => [x.id, x])), BY_TRAIL = new Map(TRAILS.map(x => [x.id, x]));
module.exports = { KILLFX, TRAILS, BY_KFX, BY_TRAIL };
