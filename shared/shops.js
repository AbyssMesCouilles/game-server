// Commerces des cartes : catalogue partagé (le serveur valide, le client affiche).
// Monnaie de partie en « billets » ($) : remise à zéro à chaque partie, sans lien avec le compte.
// Effets : hp, sh (soins immédiats), regen [PV par seconde, secondes], boost { speed, time }, jump { k, time }, give (objet posé à tes pieds),
// gain (billets reçus), wait (secondes sans bouger), cd (attente avant de recommencer), jeu / colis / quiz / taxi / indic / placement (services).
const DEPART = 150, PAR_ELIM = 100, MAX = 9999, PORTEE = 1.9;
const a = (id, nom, desc, prix, fx) => ({ id, nom, desc, prix, ...fx });
const BRAQUER = a("braquer", "Braquer la caisse", "6 s sans bouger. Tout le monde est prévenu.", 0, { wait: 6, cd: 150, braquage: [160, 280], mal: 1 });
const TYPES = {
  pharmacie: { nom: "Pharmacie", icone: "✚", couleur: "4ed39a", articles: [a("pansement", "Pansement", "+25 PV tout de suite", 40, { hp: 25 }), a("traitement", "Traitement complet", "Tous tes PV en 3 s", 110, { hp: 200, wait: 3 }), a("sirop", "Sirop tonique", "3 PV par seconde pendant 20 s", 60, { regen: [3, 20] })] },
  clinique: { nom: "Clinique", icone: "✚", couleur: "6fc3ff", articles: [a("consult", "Consultation", "+60 PV en 2 s", 70, { hp: 60, wait: 2 }), a("perf", "Perfusion", "Tous tes PV et +50 bouclier en 5 s", 170, { hp: 200, sh: 50, wait: 5 })] },
  cafe: { nom: "Café", icone: "☕", couleur: "e2a868", articles: [a("espresso", "Expresso serré", "Course +15 % pendant 25 s", 35, { boost: { speed: 1.15, time: 25 } }), a("tartine", "Tartine beurrée", "+20 PV", 25, { hp: 20 })] },
  boulangerie: { nom: "Boulangerie", icone: "🥐", couleur: "f0c27a", articles: [a("croissant", "Croissant", "+15 PV", 15, { hp: 15 }), a("brioche", "Brioche du matin", "2 PV par seconde pendant 25 s", 40, { regen: [2, 25] })] },
  resto: { nom: "Bistrot", icone: "🍽", couleur: "ff9f7a", articles: [a("plat", "Plat du jour", "+50 PV et 1 PV par seconde pendant 20 s", 70, { hp: 50, regen: [1, 20], wait: 2 }), a("soupe", "Soupe brûlante", "+30 bouclier", 45, { sh: 30 })] },
  superette: { nom: "Supérette", icone: "🛒", couleur: "8fdc7a", articles: [a("soda", "Soda", "Une canette à emporter", 40, { give: "soda" }), a("bandes", "Bandage", "À emporter", 45, { give: "bandage" }), a("sandwich", "Sandwich", "+20 PV", 25, { hp: 20 })] },
  armurerie: { nom: "Armurerie", icone: "🎯", couleur: "ff7a6b", articles: [a("gilet", "Gilet léger", "+50 bouclier en 2 s", 90, { sh: 50, wait: 2 }), a("grenade", "Grenade", "À emporter", 120, { give: "grenade" }), a("surprise", "Arme d'occasion", "Une arme au hasard, au moins rare", 200, { give: "@arme" })] },
  quincaillerie: { nom: "Quincaillerie", icone: "🔧", couleur: "ffc857", articles: [a("poele", "Poêle en fonte", "À emporter", 50, { give: "pan" }), a("fumigene", "Fumigène", "À emporter", 60, { give: "smoke" })] },
  banque: { nom: "Banque", icone: "🏦", couleur: "ffd76a", caisse: 1.8, articles: [a("retrait", "Retirer au guichet", "+60 $, une fois toutes les 90 s", 0, { gain: 60, cd: 90, wait: 2 }), a("placer", "Placement éclair", "Rend 160 $ après 60 s. Perdu si tu es éliminé.", 100, { placement: [160, 60], cd: 60 })] },
  laverie: { nom: "Laverie", icone: "🧺", couleur: "9ad8f0", articles: [a("lavage", "Vêtements propres", "+25 bouclier en 3 s", 35, { sh: 25, wait: 3 }), a("poches", "Fouiller les poches", "Un peu de monnaie oubliée", 0, { gain: [10, 45], cd: 70, wait: 3 })] },
  arcade: { nom: "Salle d'arcade", icone: "🕹", couleur: "d28bff", articles: [a("jeu", "Stoppe la barre", "Zone verte : 50 $. Centre parfait : 100 $.", 20, { jeu: 1, cd: 4 })] },
  hotel: { nom: "Hôtel", icone: "🛏", couleur: "f2b8c6", articles: [a("sieste", "Chambre pour une sieste", "Tous tes PV en 6 s", 60, { hp: 200, wait: 6 }), a("suite", "Suite avec petit déjeuner", "Tous tes PV, +50 bouclier en 6 s", 120, { hp: 200, sh: 50, wait: 6 })] },
  taxi: { nom: "Station de taxis", icone: "🚕", couleur: "ffd23f", articles: [a("course", "Course en ville", "T'emmène devant un commerce éloigné", 50, { taxi: 1, wait: 2, cd: 15 })] },
  bibliotheque: { nom: "Bibliothèque", icone: "📚", couleur: "c9a27a", articles: [a("quiz", "Question du jour", "Une bonne réponse rapporte 50 $", 0, { quiz: 1, cd: 45 }), a("calme", "Coin lecture", "+30 PV en 4 s, au calme", 15, { hp: 30, wait: 4 })] },
  commissariat: { nom: "Commissariat", icone: "👮", couleur: "7aa2ff", garde: 1, articles: [a("indic", "Consulter les caméras", "Montre l'adversaire le plus proche pendant 12 s", 90, { indic: 12, cd: 30 }), a("plastron", "Plastron de service", "+75 bouclier en 3 s", 130, { sh: 75, wait: 3 })] },
  ecole: { nom: "École", icone: "✏", couleur: "ffdf8a", garde: 1, articles: [a("quiz", "Interro surprise", "Une bonne réponse rapporte 50 $", 0, { quiz: 1, cd: 45 }), a("cantine", "Plateau de cantine", "+25 PV", 20, { hp: 25 })] },
  coiffeur: { nom: "Salon de coiffure", icone: "✂", couleur: "ff9fd0", articles: [a("coupe", "Coupe aérodynamique", "Course +10 % pendant 45 s", 45, { boost: { speed: 1.1, time: 45 }, wait: 3 })] },
  garage: { nom: "Garage", icone: "🛞", couleur: "ff9d4d", articles: [a("ressorts", "Semelles à ressorts", "Sauts plus hauts pendant 30 s", 60, { jump: { k: 1.35, time: 30 } }), a("boulot", "Serrer des boulons", "Petit boulot de 5 s : 45 $", 0, { gain: 45, wait: 5, cd: 60 })] },
  poste: { nom: "Bureau de poste", icone: "📦", couleur: "ffe066", articles: [a("colis", "Livrer un colis", "Porte-le à l'adresse en 75 s : 130 $", 0, { colis: [130, 75], cd: 20 })] },
  sport: { nom: "Club de sport", icone: "🥊", couleur: "ff8a8a", articles: [a("seance", "Séance express", "Sauts plus hauts et course +10 % pendant 25 s", 55, { boost: { speed: 1.1, time: 25 }, jump: { k: 1.2, time: 25 }, wait: 3 })] },
  mode: { nom: "Friperie", icone: "👕", couleur: "b79cff", articles: [a("veste", "Veste doublée", "+30 bouclier", 45, { sh: 30 }), a("ranger", "Plier des vêtements", "Petit boulot de 5 s : 40 $", 0, { gain: 40, wait: 5, cd: 60 })] },
  fleuriste: { nom: "Fleuriste", icone: "💐", couleur: "ff9ec4", articles: [a("bouquet", "Bouquet apaisant", "2 PV par seconde pendant 15 s", 25, { regen: [2, 15] }), a("arroser", "Arroser les plantes", "Petit boulot de 4 s : 35 $", 0, { gain: 35, wait: 4, cd: 60 })] },
  metro: { nom: "Station de métro", icone: "🚇", couleur: "7fd7ff", articles: [a("rame", "Prochaine rame", "T'emmène devant un commerce éloigné", 40, { taxi: 1, wait: 3, cd: 15 }), a("guichet", "Rendre la monnaie", "Petit boulot de 5 s : 40 $", 0, { gain: 40, wait: 5, cd: 60 })] },
  ramen: { nom: "Bar à ramens", icone: "🍜", couleur: "ff8f5a", articles: [a("bol", "Bol de ramens fumant", "+60 PV en 2 s", 65, { hp: 60, wait: 2 }), a("raviolis", "Raviolis grillés", "2 PV par seconde pendant 20 s", 35, { regen: [2, 20] })] },
  konbini: { nom: "Konbini", icone: "🏪", couleur: "8be0b0", articles: [a("onigiri", "Boulette de riz", "+25 PV", 25, { hp: 25 }), a("soda", "Soda au melon", "Une canette à emporter", 40, { give: "soda" }), a("tonus", "Boisson tonique", "Course +12 % pendant 30 s", 40, { boost: { speed: 1.12, time: 30 } }), a("bandes", "Bandage", "À emporter", 45, { give: "bandage" })] },
  onsen: { nom: "Bains chauds", icone: "♨", couleur: "ffb199", articles: [a("bain", "Bain fumant", "5 PV par seconde pendant 20 s", 60, { regen: [5, 20], wait: 3 }), a("serviette", "Peignoir épais", "+35 bouclier", 50, { sh: 35 })] },
  karaoke: { nom: "Karaoké", icone: "🎤", couleur: "ff7fd8", articles: [a("chanter", "Chanter pour la salle", "Pourboires : 30 à 70 $ après 5 s", 0, { gain: [30, 70], wait: 5, cd: 60 }), a("the", "Thé glacé", "+20 PV", 20, { hp: 20 })] },
  mairie: { nom: "Mairie", icone: "🏛", couleur: "a8c8ff", garde: 1, articles: [a("quiz", "Question du conseil", "Une bonne réponse rapporte 50 $", 0, { quiz: 1, cd: 45 }), a("aide", "Aide aux habitants", "+50 $, une fois toutes les 90 s", 0, { gain: 50, cd: 90, wait: 2 }), a("garde", "Demander au garde champêtre", "Montre l'adversaire le plus proche pendant 10 s", 80, { indic: 10, cd: 30 })] },
  ferme: { nom: "Ferme", icone: "🐄", couleur: "c8e07a", articles: [a("lait", "Grand verre de lait", "+30 PV", 25, { hp: 30 }), a("foin", "Rentrer le foin", "Petit boulot de 5 s : 45 $", 0, { gain: 45, wait: 5, cd: 60 }), a("panier", "Panier fermier", "+40 PV et 1 PV par seconde pendant 20 s", 60, { hp: 40, regen: [1, 20], wait: 2 })] },
};
for (const t of Object.values(TYPES)) if (!t.garde) t.articles.push(BRAQUER);
const QUIZ = [
  ["Combien font 7 × 8 ?", ["54", "56", "64"], 1], ["Quelle planète est la plus proche du Soleil ?", ["Mercure", "Vénus", "Mars"], 0], ["Combien de côtés a un hexagone ?", ["5", "8", "6"], 2],
  ["Quel métal est liquide à température ambiante ?", ["Le mercure", "Le zinc", "L'étain"], 0], ["Quel est le plus grand océan ?", ["Atlantique", "Pacifique", "Indien"], 1], ["Combien de minutes dans deux heures et quart ?", ["125", "145", "135"], 2],
  ["Quel animal est un mammifère ?", ["Le requin", "Le dauphin", "La truite"], 1], ["Quelle est la racine carrée de 144 ?", ["12", "14", "11"], 0], ["Quel gaz les plantes absorbent-elles ?", ["L'azote", "L'hélium", "Le dioxyde de carbone"], 2], ["Combien d'os a un adulte, environ ?", ["106", "206", "306"], 1],
];
/** Barre d'arcade : position (0 à 1) à l'instant t (s) ; zone verte autour de c. */
const barre = (t, v) => { const u = (t * v) % 2; return u < 1 ? u : 2 - u; };
const ZONE = 0.085, PARFAIT = 0.022;
const actif = room => room.mode === "playground";
module.exports = { TYPES, QUIZ, DEPART, PAR_ELIM, MAX, PORTEE, barre, ZONE, PARFAIT, actif };
