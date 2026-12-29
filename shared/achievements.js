// Succès : faits d'armes permanents, classés par catégorie et par rang (bronze, argent, or, platine).
// Chaque succès rapporte de l'XP de passe de combat et des points de succès ; les paliers de points donnent
// des récompenses de profil. Fichier partagé : le serveur valide, le jeu affiche les mêmes listes.
const TIERS = {
  bronze: { name: "Bronze", pts: 10, xp: 150, col: "#d08a52" },
  argent: { name: "Argent", pts: 25, xp: 300, col: "#c9d4df" },
  or: { name: "Or", pts: 50, xp: 600, col: "#ffc94a" },
  platine: { name: "Platine", pts: 100, xp: 1200, col: "#8fe6ff" },
};
const CATS = { combat: ["Combat", "🎯"], armes: ["Armes", "🔫"], dch: ["Décharge", "🧟"], modes: ["Modes", "🏁"], minuit: ["Minuit Bis", "🕛"], braquage: ["Braquage", "💼"], explo: ["Exploration", "🧭"], style: ["Collection", "👕"], social: ["Social", "🤝"] };
const A = (id, cat, tier, icon, name, desc, stat, n, extra = {}) => ({ id, cat, tier, icon, name, desc, stat, n, ...extra });
const LIST = [
  // ---- Combat ----
  A("a_kill1", "combat", "bronze", "🩸", "Baptême du feu", "Élimine 10 joueurs.", "kills", 10),
  A("a_kill2", "combat", "argent", "🎯", "Chasseur confirmé", "Élimine 100 joueurs.", "kills", 100),
  A("a_kill3", "combat", "or", "💀", "Machine de guerre", "Élimine 1 000 joueurs.", "kills", 1000),
  A("a_kill4", "combat", "platine", "👑", "Légende vivante", "Élimine 5 000 joueurs.", "kills", 5000),
  A("a_head1", "combat", "bronze", "🎯", "Dans le mille", "Fais 25 éliminations par tir à la tête.", "headshotKills", 25),
  A("a_head2", "combat", "argent", "🔭", "Œil de faucon", "Fais 250 éliminations par tir à la tête.", "headshotKills", 250),
  A("a_head3", "combat", "or", "🦅", "Tireur d'élite", "Fais 1 000 éliminations par tir à la tête.", "headshotKills", 1000),
  A("a_streak1", "combat", "argent", "🔥", "En feu", "Atteins une série de 5 éliminations.", "bestStreak", 5),
  A("a_streak2", "combat", "or", "☄️", "Inarrêtable", "Atteins une série de 10 éliminations.", "bestStreak", 10),
  A("a_streak3", "combat", "platine", "🌋", "Carnage", "Atteins une série de 20 éliminations.", "bestStreak", 20),
  A("a_dmg1", "combat", "bronze", "💥", "Puissance de feu", "Inflige 10 000 dégâts.", "damage", 10000),
  A("a_dmg2", "combat", "argent", "🌧️", "Pluie de plomb", "Inflige 100 000 dégâts.", "damage", 100000),
  A("a_dmg3", "combat", "or", "⚡", "Déluge", "Inflige 1 000 000 de dégâts.", "damage", 1000000),
  A("a_parry1", "combat", "bronze", "🛡️", "Réflexes", "Pare 10 attaques.", "parries", 10),
  A("a_parry2", "combat", "argent", "🤺", "Maître d'armes", "Pare 100 attaques.", "parries", 100),
  A("a_kick1", "combat", "bronze", "🦶", "Coup de semelle", "Donne 50 coups de pied.", "kicks", 50),
  A("a_kick2", "combat", "argent", "🥾", "Pied de nez", "Élimine un joueur d'un coup de pied.", "killsW.kick", 1, { secret: true }),
  A("a_pan", "combat", "argent", "🍳", "Humiliation", "Fais 10 éliminations à la Poêle à frire.", "killsW.pan", 10, { secret: true }),
  A("a_boom", "combat", "argent", "🧨", "Artificier", "Fais 50 éliminations explosives ou par le feu.", "boomKills", 50),
  A("a_death", "combat", "bronze", "🪦", "Chair à canon", "Meurs 100 fois. Ça arrive aux meilleurs.", "deaths", 100, { secret: true }),
  A("a_duel1", "combat", "argent", "⚔️", "Duelliste", "Gagne 5 matchs en 1 VS 1, 2 VS 2 ou 1 VS 2.", "matchWins", 5),
  A("a_duel2", "combat", "or", "🏆", "Champion d'arène", "Gagne 50 matchs en 1 VS 1, 2 VS 2 ou 1 VS 2.", "matchWins", 50),
  // ---- Armes ----
  A("a_ar", "armes", "argent", "🔫", "Fusil d'assaut", "Fais 250 éliminations au fusil d'assaut.", "killsCat.ar", 250),
  A("a_smg", "armes", "argent", "💨", "Rafale", "Fais 250 éliminations au pistolet-mitrailleur.", "killsCat.smg", 250),
  A("a_shotgun", "armes", "argent", "💥", "Bout portant", "Fais 250 éliminations au fusil à pompe.", "killsCat.shotgun", 250),
  A("a_sniper", "armes", "argent", "🔭", "Longue distance", "Fais 150 éliminations au sniper.", "killsCat.sniper", 150),
  A("a_pistol", "armes", "argent", "🔫", "Cow-boy", "Fais 150 éliminations au pistolet.", "killsCat.pistol", 150),
  A("a_melee", "armes", "argent", "🔪", "Corps à corps", "Fais 100 éliminations au corps à corps.", "killsCat.melee", 100),
  A("a_launcher", "armes", "argent", "🚀", "Artillerie lourde", "Fais 100 éliminations avec un lanceur.", "killsCat.launcher", 100),
  A("a_cats", "armes", "or", "🧰", "Touche-à-tout", "Fais au moins 10 éliminations dans 8 catégories d'armes.", "catsUsed", 8),
  A("a_legend", "armes", "or", "🌟", "Arsenal de légende", "Fais 100 éliminations avec des armes légendaires.", "killsRar.4", 100),
  A("a_mods", "armes", "argent", "🔧", "Bricoleur", "Utilise 20 mods différents.", "modsCount", 20),
  // ---- Décharge ----
  A("a_z1", "dch", "bronze", "🧟", "Premier mort-vivant", "Élimine 100 zombies.", "zkills", 100),
  A("a_z2", "dch", "argent", "🪓", "Exterminateur", "Élimine 2 000 zombies.", "zkills", 2000),
  A("a_z3", "dch", "or", "☠️", "Fléau des morts", "Élimine 20 000 zombies.", "zkills", 20000),
  A("a_zl3", "dch", "bronze", "🔩", "Survivant", "Termine le niveau 3 de la Décharge.", "zdone", 3),
  A("a_zl5", "dch", "argent", "🏗️", "Roi de la ferraille", "Termine les 5 niveaux de la Décharge.", "zdone", 5),
  A("a_zl6", "dch", "platine", "😱", "Cauchemar vaincu", "Termine le niveau Cauchemar.", "zdone", 6),
  A("a_zx1", "dch", "argent", "➕", "Extra-ordinaire", "Termine 3 niveaux Extra.", "zextraDone", 3),
  A("a_zx2", "dch", "platine", "💠", "Rien ne m'arrête", "Termine les 6 niveaux Extra.", "zextraDone", 6),
  A("a_zmut", "dch", "argent", "🧬", "Mutant", "Gagne une mutation de la semaine.", "zmuts", 1),
  A("a_zinf", "dch", "or", "♾️", "Infini et au-delà", "Survis à 20 vagues en Infini.", "zinfBest", 20),
  A("a_zboss", "dch", "argent", "👹", "Tueur de géants", "Élimine 10 boss.", "zboss", 10),
  A("a_zlimb", "dch", "bronze", "🦴", "Démembreur", "Arrache 500 membres de zombies.", "zlimbs", 500),
  A("a_zbar", "dch", "bronze", "🛠️", "Rambardes en béton", "Répare 100 rambardes.", "zbars", 100),
  A("a_deploy", "dch", "bronze", "🔧", "Ingénieur", "Pose 25 tourelles, boucliers ou détecteurs.", "deploys", 25),
  // ---- Modes ----
  A("a_gg1", "modes", "argent", "🪜", "Escaladeur", "Gagne une partie d'Escalade d'armes.", "ffaWinsM.escalade", 1),
  A("a_gg2", "modes", "or", "🧗", "Au sommet", "Gagne 10 parties d'Escalade d'armes.", "ffaWinsM.escalade", 10),
  A("a_gg3", "modes", "or", "✨", "Sans une égratignure", "Gagne une partie d'Escalade d'armes sans mourir.", "ggFlawless", 1, { secret: true }),
  A("a_lava", "modes", "argent", "🌋", "Pieds au sec", "Gagne une partie de « Le sol est de la lave ».", "ffaWinsM.lava", 1),
  A("a_games1", "modes", "bronze", "🎮", "Habitué", "Joue 50 parties.", "games", 50),
  A("a_games2", "modes", "or", "🕹️", "Pilier du serveur", "Joue 500 parties.", "games", 500),
  A("a_time1", "modes", "argent", "⏱️", "Accro", "Joue 10 heures.", "minutes", 600),
  A("a_time2", "modes", "or", "🌙", "Nuits blanches", "Joue 50 heures.", "minutes", 3000),
  A("a_range1", "modes", "bronze", "🎯", "Tireur forain", "Fais 2 000 points au stand de tir du salon.", "rangeBest", 2000),
  A("a_range2", "modes", "argent", "🎪", "Roi de la fête foraine", "Fais 5 000 points au stand de tir du salon.", "rangeBest", 5000),
  A("a_range3", "modes", "or", "🏹", "Main sûre", "Fais 8 000 points au stand de tir du salon.", "rangeBest", 8000),
  // ---- Minuit Bis ----
  A("a_bis1", "minuit", "bronze", "💎", "Main légère", "Réussis ton premier casse dans Minuit Bis.", "bisWins", 1),
  A("a_bis2", "minuit", "argent", "🕛", "Oiseau de nuit", "Réussis 25 casses.", "bisWins", 25),
  A("a_bis3", "minuit", "or", "🖼️", "Conservateur en chef", "Réussis 100 casses.", "bisWins", 100),
  A("a_bis_loot", "minuit", "argent", "🔹", "Collection privée", "Ramasse 60 éclats dans Minuit Bis.", "bisShards", 60),
  A("a_bis_clean", "minuit", "or", "🤫", "Passé inaperçu", "Réussis 20 casses sans déclencher d'alarme.", "bisSilent", 20),
  A("a_bis_day", "minuit", "argent", "🗝️", "Habitué du musée", "Réussis le casse du jour 10 jours différents.", "bisDaily", 10),
  // ---- Braquage ----
  A("a_br1", "braquage", "bronze", "💼", "Premier gros coup", "Réussis ton premier braquage.", "heistWins", 1),
  A("a_br2", "braquage", "argent", "🚐", "Équipe rodée", "Réussis 15 braquages.", "heistWins", 15),
  A("a_br3", "braquage", "or", "🎩", "Cerveau de la bande", "Réussis 60 braquages.", "heistWins", 60),
  A("a_br_ko", "braquage", "bronze", "🔨", "Bonne nuit", "Assomme 50 gardes d'un coup de crosse.", "heistKo", 50),
  A("a_br_ghost", "braquage", "argent", "👻", "Courant d'air", "Réussis un braquage sans éveiller un seul soupçon.", "heistGhost", 1),
  A("a_br_clean", "braquage", "or", "🧤", "Mains propres", "Réussis 3 braquages sans toucher un seul garde.", "heistClean", 3),
  A("a_br_perf", "braquage", "or", "🌟", "Travail d'orfèvre", "Réussis 10 contrats avec 3 étoiles.", "heistPerfect", 10),
  A("a_br_loot", "braquage", "or", "💰", "Retraite dorée", "Rapporte 50 millions d'euros de primes.", "heistLoot", 50000000),
  A("a_br_lieux", "braquage", "or", "🗺️", "Tournée des grands-ducs", "Réussis un contrat dans chaque lieu.", "heistLieux", require("./heist-lieux.json").length),
  A("a_br_stars", "braquage", "platine", "✨", "Ciel étoilé", "Gagne 60 étoiles de contrat.", "heistStars", 60),
  A("a_br_inf1", "braquage", "argent", "♾️", "Sur la lancée", "Réussis l'étage 5 de la tournée infinie.", "heistBest", 5),
  A("a_br_inf2", "braquage", "platine", "🏙️", "Insaisissables", "Réussis l'étage 12 de la tournée infinie.", "heistBest", 12),
  // ---- Exploration ----
  A("a_maps", "explo", "argent", "🗺️", "Globe-trotteur", "Joue sur 12 cartes différentes.", "mapsCount", 12),
  A("a_mapch1", "explo", "argent", "🥇", "Cartographe", "Termine 3 défis de carte en or.", "mapGold", 3),
  A("a_mapch2", "explo", "platine", "🌍", "Maître des cartes", "Termine tous les défis de carte en or.", "mapGold", require("./mapch").MAPS.length),
  A("a_sky1", "explo", "bronze", "🎈", "Baptême de l'air", "Joue sur les trois cartes du ciel : Aéropostale, Roseraie de cristal et Cascades célestes.", "skyMaps", 3),
  A("a_sky2", "explo", "or", "☁️", "Maître du ciel", "Fais 150 éliminations sur les trois cartes du ciel.", "skyKills", 150),
  A("a_climb", "explo", "bronze", "🧗", "Alpiniste", "Escalade 500 fois un obstacle ou une échelle.", "climbs", 500),
  A("a_slide", "explo", "bronze", "🛝", "Glisse urbaine", "Fais 500 glissades.", "slides", 500),
  A("a_jet", "explo", "argent", "🚀", "Astronaute", "Utilise le jetpack 200 fois.", "jetpacks", 200),
  A("a_skate", "explo", "bronze", "🛹", "Planchiste", "Réussis 50 figures en skate (saute, puis retombe en roulant).", "skateTricks", 50),
  A("a_barrel", "explo", "bronze", "🛢️", "Pyromane", "Fais exploser 100 bidons.", "barrels", 100),
  A("a_wall1", "explo", "bronze", "🧱", "Passe-muraille", "Casse 30 panneaux de mur (planches, cloisons).", "walls", 30),
  A("a_wall2", "explo", "or", "🏚️", "Démolisseur", "Casse 300 panneaux de mur.", "walls", 300),
  A("a_secret1", "explo", "argent", "🗿", "Chercheur de trésors", "Trouve 5 statuettes dorées cachées sur les cartes.", "secretsFound", 5),
  A("a_secret2", "explo", "platine", "🏺", "Archéologue", "Trouve la statuette dorée de chaque carte.", "secretsFound", require("./mapch").MAPS.filter(m => m.id !== "decharge").length),
  // ---- Collection ----
  A("a_skins1", "style", "bronze", "👕", "Garde-robe", "Possède 15 skins.", "ownSkins", 15),
  A("a_skins2", "style", "or", "🧥", "Défilé de mode", "Possède 50 skins.", "ownSkins", 50),
  A("a_quests1", "style", "argent", "📜", "Aventurier", "Termine 50 quêtes à récompense.", "questsDone", 50),
  A("a_quests2", "style", "platine", "🗝️", "Tout vu, tout fait", "Termine 150 quêtes à récompense.", "questsDone", 150),
  A("a_daily1", "style", "bronze", "📆", "Routine", "Termine 20 quêtes du jour.", "dailyDone", 20),
  A("a_daily2", "style", "argent", "🗓️", "Discipline de fer", "Termine 150 quêtes du jour.", "dailyDone", 150),
  A("a_week", "style", "argent", "⭐", "Semaine parfaite", "Termine toutes les quêtes d'une semaine.", "weekPerfect", 1),
  A("a_pass", "style", "or", "🎖️", "Fin de saison", "Atteins le niveau 30 du passe de combat.", "passLvl", 30),
  A("a_sucre", "style", "argent", "🍭", "Dent sucrée", "Possède 12 objets de la Saison 1.", "ownS1", 12),
  A("a_buy", "style", "bronze", "🛍️", "Client fidèle", "Achète 10 objets en boutique.", "shopBuys", 10),
  // ---- Social ----
  A("a_days1", "social", "bronze", "📅", "Fidèle", "Joue 7 jours différents.", "daysPlayed", 7),
  A("a_days2", "social", "argent", "🏠", "Comme à la maison", "Joue 30 jours différents.", "daysPlayed", 30),
  A("a_days3", "social", "or", "🏛️", "Vétéran", "Joue 100 jours différents.", "daysPlayed", 100),
  A("a_gift1", "social", "bronze", "🎁", "Généreux", "Offre un objet à un ami.", "giftsSent", 1),
  A("a_gift2", "social", "argent", "🎅", "Père Noël", "Offre 10 objets à tes amis.", "giftsSent", 10),
  A("a_heal", "social", "argent", "💚", "Ange gardien", "Rends 2 000 PV à tes alliés.", "healOther", 2000),
  A("a_emote", "social", "bronze", "💃", "Showman", "Fais 200 emotes en partie.", "emotes", 200),
];
const BY_ID = new Map(LIST.map(a => [a.id, a]));
/** Paliers de points de succès : récompenses de profil. */
const MILESTONES = [
  { pts: 300, reward: { type: "tag", id: "succes", name: "tag Chasseur de succès" } },
  { pts: 1000, reward: { type: "banner", id: "trophees", name: "bannière Salle des trophées" } },
];
const SKY = ["aeropostale", "roseraie", "cascades"]; // cartes de la Saison 1
/** Valeurs calculées (pas des compteurs) : objets possédés, quêtes faites, défis de carte… */
function derived(a) {
  const st = a.stats || {}, u = a.unlocked || {};
  return {
    ownSkins: (u.skins || []).filter(s => !String(s).includes("~")).length,
    questsDone: (a.quests || []).length,
    passLvl: a.passLvl || 0,
    mapGold: Object.values(a.mapch || {}).filter(t => t >= 3).length,
    catsUsed: Object.values(st.killsCat || {}).filter(v => v >= 10).length,
    skyMaps: SKY.filter(m => st.mapGames?.[m] > 0).length,
    skyKills: SKY.reduce((n, m) => n + (st.mapKills?.[m] || 0), 0),
    ownS1: Object.values(u).reduce((n, l) => n + (Array.isArray(l) ? l.filter(id => /^s1(_\w+)?$/.test(id)).length : 0), 0),
  };
}
const DERIVED = new Set(["ownSkins", "questsDone", "passLvl", "mapGold", "catsUsed", "skyMaps", "skyKills", "ownS1"]);
const statPath = (st, p) => p.split(".").reduce((o, k) => (o == null ? 0 : o[k]), st || {}) || 0;
/** Valeur actuelle d'un succès pour ce joueur (D = derived(a), calculé une fois). */
const valueOf = (a, ach, D) => (DERIVED.has(ach.stat) ? (D || derived(a))[ach.stat] : statPath(a.stats, ach.stat));
/** Points de succès d'une liste d'identifiants obtenus. */
const pointsOf = got => Object.keys(got || {}).reduce((s, id) => s + (TIERS[BY_ID.get(id)?.tier]?.pts || 0), 0);
const TOTAL = LIST.reduce((s, a) => s + TIERS[a.tier].pts, 0);

module.exports = { TIERS, CATS, LIST, BY_ID, MILESTONES, DERIVED, derived, valueOf, pointsOf, TOTAL };
