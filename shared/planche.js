// Planche d'images des intérieurs : une seule texture pour les rayons garnis, affiches, écrans, tapis, façades d'appareils…
// Ici, seulement le nom, la taille en pixels et la largeur conseillée en mètres de chaque image. Le dessin est dans
// public/js/planche.js. L'outil tools/mobilier.cjs vérifie les noms, le jeu place les images au même endroit à chaque lancement.
const L = 2048, H = 2048, MARGE = 4;
const liste = [
  // rayons et vitrines (nom, largeur, hauteur, mètres)
  ["livres1", 512, 124, 1.3], ["livres2", 512, 124, 1.3], ["classeurs", 256, 124, .9], ["revues", 252, 252, .9],
  ["conserves", 256, 120, .9], ["bocaux", 256, 120, .9], ["bouteilles", 256, 124, .9], ["paquets", 256, 124, .9], ["boissons", 252, 252, .9],
  ["surgeles", 256, 120, .9], ["fruits", 256, 120, .9], ["legumes", 256, 120, .9], ["pains", 256, 120, .9], ["gateaux", 256, 120, .9], ["bonbons", 256, 120, .9],
  ["medocs", 508, 120, 1.6], ["flacons", 256, 120, .9], ["peintures", 256, 120, .9], ["outils", 252, 252, 1.2], ["tiroirs", 252, 124, .9],
  ["jouets", 256, 120, .9], ["disques", 256, 124, .9], ["linge", 256, 120, .9], ["vetements", 256, 188, 1.2], ["chaussures", 256, 120, .9],
  ["poissons", 256, 120, .9], ["sushis", 256, 120, .9], ["fromages", 256, 120, .9], ["colis", 188, 188, 1],
  // papiers, affiches, tableaux
  ["journal", 188, 252, .34], ["journal2", 252, 188, .62],
  ["affiche1", 128, 188, .6], ["affiche2", 128, 188, .6], ["affiche3", 128, 188, .6], ["affiche4", 128, 188, .6], ["affiche5", 128, 188, .6], ["affiche6", 128, 188, .6], ["affiche7", 128, 188, .6], ["affiche8", 128, 188, .6],
  ["tableau1", 188, 124, .9], ["tableau2", 188, 124, .9], ["tableau3", 188, 124, .9], ["tableau4", 124, 156, .6], ["tableau5", 188, 124, .9], ["tableau6", 188, 124, .9], ["tableau7", 124, 156, .6], ["tableau8", 188, 124, .9],
  ["calendrier", 92, 124, .32], ["horloge", 124, 124, .38], ["planMetro", 252, 188, 1.3], ["carteMonde", 252, 140, 1.4], ["diplome", 124, 92, .42],
  ["ardoise", 124, 188, .6], ["menuCafe", 252, 124, 1.5], ["menuRamen", 252, 124, 1.6], ["annonces", 252, 156, 1.2], ["tableauNoir", 380, 188, 2.6], ["tableauBlanc", 252, 140, 1.7],
  ["sortie", 124, 60, .42], ["croix", 92, 92, .5], ["avis", 92, 124, .32], ["billets", 92, 44, .16], ["prix", 60, 28, .12],
  // écrans
  ["tele1", 220, 124, 1.1], ["tele2", 220, 124, 1.1], ["tele3", 220, 124, 1.1], ["pc1", 124, 92, .5], ["pc2", 124, 92, .5], ["pc3", 124, 92, .5],
  ["dab", 124, 156, .5], ["caisse", 124, 60, .3], ["arcade1", 124, 124, .55], ["arcade2", 124, 124, .55], ["arcade3", 124, 124, .55], ["arcade4", 124, 124, .55],
  ["horaires", 252, 124, 1.8], ["cctv", 156, 124, .7], ["radio", 124, 156, .5], ["menuLed", 252, 92, 1.7],
  // façades d'appareils et de meubles
  ["distrib1", 156, 316, .95], ["distrib2", 156, 316, .95], ["clavier", 124, 44, .42], ["plaques", 124, 124, .56], ["four", 124, 124, .58], ["hublot", 124, 124, .58],
  ["frigo", 124, 252, .66], ["microOndes", 124, 76, .48], ["casiers", 156, 188, .9], ["coffres", 252, 220, 1.4], ["compteur", 92, 124, .4],
  // sols, tissus et façades
  ["tapis1", 252, 156, 2.4], ["tapis2", 252, 156, 2.4], ["tapis3", 252, 156, 2.4], ["tapis4", 188, 188, 2], ["paillasson", 124, 76, .75], ["tatami", 252, 124, 1.9], ["shoji", 124, 188, .9],
  ["noren1", 252, 92, 1.6], ["noren2", 252, 92, 1.6], ["cible", 92, 92, .45], ["damier", 60, 60, .5], ["marbre", 124, 124, 1], ["carreaux", 124, 124, 1],
  ["vitrail", 124, 252, 1.1], ["graffiti1", 252, 124, 2.4], ["graffiti2", 252, 124, 2.4], ["graffiti3", 188, 124, 1.8], ["rideauFer", 252, 188, 2.4],
  ["vitrine1", 252, 156, 2.6], ["vitrine2", 252, 156, 2.6], ["vitrine3", 252, 156, 2.6], ["fenetre1", 124, 156, 1.1], ["fenetre2", 124, 156, 1.1], ["fenetre3", 124, 156, 1.1], ["porte1", 124, 252, 1], ["porte2", 124, 252, 1],
  ["plaque1", 124, 44, .7], ["plaque2", 124, 44, .7], ["uni", 12, 12, 1],
];
// Rangement par étagères, du plus haut au plus bas : toujours le même résultat.
const TUILES = {}; let x = 0, y = 0, rang = 0;
for (const [nom, w, h, m] of liste.slice().sort((a, b) => b[2] - a[2] || b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
  if (x + w + MARGE > L) { x = 0; y += rang; rang = 0; }
  TUILES[nom] = { x: x + MARGE / 2, y: y + MARGE / 2, w, h, m, mh: m * h / w }; x += w + MARGE; rang = Math.max(rang, h + MARGE);
}
module.exports = { L, H, TUILES, haut: y + rang };
