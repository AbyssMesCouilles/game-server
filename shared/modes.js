// Modes chacun pour soi : Escalade d'armes et « Le sol est de la lave » (mode temporaire, événement des fêtes).
// Fichier partagé : le serveur applique les règles, le jeu affiche les mêmes chiffres.

/** Escalade d'armes : chaque élimination donne l'arme suivante ; la dernière se joue à la Poêle à frire. */
// Saison 1 : huit armes « Ciel de sucre » ont pris la place de doublons (silencieux, rafale, sniper semi-auto…) ; la partie garde la même longueur.
const GG = ["pistol", "s1_sirop", "revolver", "derringer", "charge", "autopistol", "deagle", "smg", "s1_perles", "uzi", "pdw", "vector", "dualuzi", "shotgun", "doublebarrel", "sawedoff", "tacshotgun", "s1_macaron", "ar", "carbine", "ak", "s1_berlingot", "bullpup", "battlerifle", "dmr", "lever", "lmg", "s1_reglisse", "minigun", "sniper_tac", "sniper_heavy", "s1_filsucre", "musket", "antimat", "s1_arcenciel", "flamethrower", "pulse", "s1_bulles", "railgun", "s1_montgolfiere", "s1_dragees", "rpg", "chicken", "ricochet", "s1_sucredorge", "katana", "pan"];
/** Une élimination au corps à corps fait redescendre la victime d'une arme. */
const GG_HUMILIATE = new Set(["pan", "kick", "fists", "knife", "katana", "machete", "bat", "axe", "s1_sucredorge", "s1_rouleau", "s1_sucette", "s1_helice"]);

/** Le sol est de la lave : la lave monte lentement, il faut grimper toujours plus haut. Le dernier debout gagne. */
const LAVA = {
  until: Date.UTC(2027, 0, 6, 0, 0, 0), // mode temporaire : jusqu'au 5 janvier inclus (fin des fêtes)
  maps: ["conteneur", "construction", "harbor", "lune", "train", "plateforme"], // cartes avec de quoi grimper (conteneurs, échafaudages, ponts)
  base: { train: 0.6, plateforme: 7.6 }, // hauteur de départ de la lave selon la carte (ponts de la plateforme à 9 m)
  grace: 35000, start: -0.3, rise: 2.85 / 300, max: 3.1, dps: 16,
  hold: 75000, surge: 0.045, top: 40,
};
const lavaOpen = (now = Date.now()) => now < LAVA.until;
/** Nombre de joueurs (hors spectateurs) pour lancer chaque mode. */
const PLAYERS = { "1v1": [2, 2], "2v2": [4, 4], "1v2": [3, 3], escalade: [2, 8], lava: [1, 8], cochon: [1, 8] };
const FFA = new Set(["escalade", "lava", "cochon"]);

const mutators = { moon: "Gravité lunaire", hit: "Un seul coup", heads: "Grosses têtes", knife: "Couteau seulement", rush: "Super vitesse", heavy: "Gravité lourde" };
const reverse = ["rpg", ...GG.slice(0,-1).filter(k=>k!=="rpg").reverse(), "pan"];
const dance = Object.entries(require("./stats").W).filter(([id,w]) => id !== "fists" && id !== "kick" && !w.mode && (w.mag || w.arch === "melee")).map(([id]) => id);
module.exports = { mutators, reverse, dance, GG, GG_HUMILIATE, LAVA, lavaOpen, PLAYERS, FFA };
