// Styles de skins : une seule liste pour le serveur (déblocage) et le jeu (casier des styles).
// kills = éliminations à faire avec la tenue ; pass = niveau du passe de combat.
// Paliers « evo » : chacun garde tout ce que portait le précédent et y ajoute des pièces. On les choisit dans le
// casier, dans l'ordre qu'on veut : rien ne change tout seul en pleine partie et on peut toujours revenir en arrière.
const STYLES = [
  { id: "ombre", name: "Ombre", kills: 10 },
  { id: "neon", name: "Néon", kills: 25 },
  { id: "or", name: "Or", kills: 50 },
  { id: "holo", name: "Holographique", pass: 10 },
  { id: "glitch", name: "Glitch", pass: 20 },
  { id: "evo1", name: "Renfort", kills: 15, evo: 1, adds: "Épaulières et genouillères" },
  { id: "evo2", name: "Blindage", kills: 40, evo: 2, adds: "+ plastron, brassards et jambières" },
  { id: "evo3", name: "Légende", kills: 80, evo: 3, adds: "+ col, ailettes et noyau lumineux" },
];
const BY_ID = Object.fromEntries(STYLES.map(s => [s.id, s]));
module.exports = { STYLES, BY_ID };
