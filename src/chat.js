// Tchat écrit : nettoyage des messages et limite de débit (partagés par le salon et les parties).
const MAX = 140;
/** Texte affichable : sans caractères de contrôle, espaces resserrés, 140 caractères au plus ("" si vide). */
function clean(t) {
  return String(t ?? "").replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX).replace(/[\ud800-\udbff]$/, ""); // jamais un émoji coupé en deux
}
/** Limite : au plus 5 messages par 10 s, et 0,5 s entre deux. Renvoie une fonction ok(clé) → booléen. */
function limiter(n = 5, win = 10000, gap = 500) {
  const log = new Map();
  return key => {
    const now = Date.now(), l = (log.get(key) || []).filter(t => now - t < win);
    if (l.length >= n || (l.length && now - l[l.length - 1] < gap)) { log.set(key, l); return false; }
    l.push(now); log.set(key, l); if (log.size > 5000) log.clear(); return true;
  };
}
module.exports = { clean, limiter, MAX };
