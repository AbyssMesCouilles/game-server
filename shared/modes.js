// Modes chacun pour soi : Escalade d'armes et « Le sol est de la lave » (mode temporaire, événement des fêtes).
// Fichier partagé : le serveur applique les règles, le jeu affiche les mêmes chiffres.

/** Escalade d'armes : chaque élimination donne l'arme suivante ; la dernière se joue à la Poêle à frire. */
const GG = ["pistol", "revolver", "smg", "uzi", "shotgun", "ar", "ak", "burst", "tacshotgun", "dmr", "lmg", "sniper_tac", "crossbow", "rpg", "chicken", "pan"];
/** Une élimination au corps à corps fait redescendre la victime d'une arme. */
const GG_HUMILIATE = new Set(["pan", "kick", "fists", "knife", "katana", "machete", "bat", "axe"]);

/** Le sol est de la lave : la lave monte lentement, il faut grimper toujours plus haut. Le dernier debout gagne. */
const LAVA = {
  until: Date.UTC(2027, 0, 6, 0, 0, 0), // mode temporaire : jusqu'au 5 janvier inclus (fin des fêtes)
  maps: ["conteneur", "construction", "harbor", "lune", "train", "plateforme"], // cartes avec de quoi grimper (conteneurs, échafaudages, ponts)
  base: { train: 0.6, plateforme: 7.6 }, // hauteur de départ de la lave selon la carte (ponts de la plateforme à 9 m)
  grace: 20000, start: -0.3, rise: 2.85 / 150, max: 3.1, dps: 24,
  hold: 45000, surge: 0.08, top: 40, // palier de 45 s, puis montée finale (8 cm/s) : plus aucun abri, la partie finit toujours
};
const lavaOpen = (now = Date.now()) => now < LAVA.until;
/** Nombre de joueurs (hors spectateurs) pour lancer chaque mode. */
const PLAYERS = { "1v1": [2, 2], "2v2": [4, 4], "1v2": [3, 3], escalade: [2, 8], lava: [1, 8] };
const FFA = new Set(["escalade", "lava"]);

const mutators = { moon: "Gravité lunaire", hit: "Un seul coup", heads: "Grosses têtes", knife: "Couteau seulement", rush: "Super vitesse", heavy: "Gravité lourde" };
const reverse = ["rpg", "sniper_tac", "lmg", "tacshotgun", "ak", "ar", "burst", "dmr", "shotgun", "crossbow", "smg", "uzi", "revolver", "pistol", "chicken", "pan"];
const dance = GG.slice(0, -1);
module.exports = { mutators, reverse, dance, GG, GG_HUMILIATE, LAVA, lavaOpen, PLAYERS, FFA };
