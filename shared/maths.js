// Math.hypot est une fonction native lente (appel générique, mémoire allouée à chaque appel) et le jeu s'en sert des
// milliers de fois par seconde. À deux ou trois nombres, une simple racine carrée donne la même longueur sans rien allouer.
// À charger une fois : tout le code du jeu, client et serveur, en profite sans changer d'écriture.
const native = Math.hypot;
if (native.name !== "longueur") Math.hypot = function longueur(a, b, c) {
  const n = arguments.length;
  if (n === 2) return Math.sqrt(a * a + b * b);
  if (n === 3) return Math.sqrt(a * a + b * b + c * c);
  return native.apply(Math, arguments);
};
module.exports = {};
