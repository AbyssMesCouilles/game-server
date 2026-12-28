// L'échéance est exprimée dans le temps local synchronisé avec le serveur.
export function danceLabel(deadline) {
  const sec = Math.max(0, Math.ceil(((deadline || 0) - performance.now()) / 1000));
  return sec <= 3 ? "VALSE · CHANGEMENT DANS " + sec + " s" : "VALSE · " + sec + " s";
}
