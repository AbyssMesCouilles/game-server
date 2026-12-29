// Une erreur dans un message, un minuteur ou la boucle d'une salle ne coupe plus le serveur pour tout le monde.
// Colyseus l'appelle dès qu'une salle porte cette méthode. Une même erreur n'est écrite qu'une fois par minute.
const seen = new Map();
module.exports = function onUncaughtException(err, method) {
  const cause = err?.cause || err, key = `${this.roomName}:${method}:${cause?.message}`, now = Date.now();
  if (now - (seen.get(key) || 0) < 60000) return;
  if (seen.size > 200) seen.clear();
  seen.set(key, now);
  console.error(`Erreur dans la salle ${this.roomName} (${method})`, cause?.stack || cause);
};
