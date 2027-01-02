// Écran du passe de combat : calculs sans affichage (testés à part, voir test/passVue.test.cjs).
const PASS = require("./pass");

const PROFIL = new Set(["banner", "tag", "loading"]);
/** Récompenses qu'on veut retrouver tout de suite : skins, emote au choix, super légendaires. */
const gros = r => r.type === "skin" || r.type === "emotepick" || r.rar === "super";
const FILTRES = [
  { id: "tout", nom: "Tout", test: () => true },
  { id: "gros", nom: "★ Gros lots", test: gros },
  { id: "skins", nom: "Skins", test: r => r.type === "skin" || r.type === "style" },
  { id: "gestes", nom: "Emotes et poses", test: r => r.type === "emote" || r.type === "pose" || r.type === "emotepick" },
  { id: "sacs", nom: "Sacs", test: r => r.type === "bag" },
  { id: "armes", nom: "Armes", test: r => r.type === "coat" || r.type === "mod" },
  { id: "profil", nom: "Profil", test: r => PROFIL.has(r.type) },
];
const filtrer = (id, rewards = PASS.REWARDS) => rewards.filter((FILTRES.find(f => f.id === id) || FILTRES[0]).test);
/** Filtres utiles pour cette saison, avec leur nombre de récompenses (un filtre vide n'est pas proposé). */
const filtres = (rewards = PASS.REWARDS) => FILTRES.map(f => ({ id: f.id, nom: f.nom, n: rewards.filter(f.test).length })).filter(f => f.n);

/** XP totale à avoir gagnée pour atteindre ce palier. */
function xpTotal(lvl) { let s = 0; for (let l = 0; l < lvl; l++) s += PASS.xpNeed(l); return s; }
const manque = (lvl, xp) => Math.max(0, xpTotal(lvl) - (xp || 0));
const prochaine = (lvl, rewards = PASS.REWARDS) => rewards.find(r => r.lvl > lvl) || null;
const prochainGros = (lvl, rewards = PASS.REWARDS) => rewards.find(r => r.lvl > lvl && gros(r)) || null;
/** Paliers atteints mais pas encore ouverts sur cet appareil (l'objet, lui, est déjà sur le compte). */
const nouvelles = (lvl, vu, rewards = PASS.REWARDS) => rewards.filter(r => r.lvl <= lvl && r.lvl > vu);
/** « neuf », « acquis », « suivant » ou « verrou ». */
function etat(r, lvl, vu, rewards = PASS.REWARDS) {
  if (r.lvl <= lvl) return r.lvl > vu ? "neuf" : "acquis";
  return prochaine(lvl, rewards) === r ? "suivant" : "verrou";
}
/** Groupe de dix paliers (ou bonus) qui contient ce palier : { de, a, bonus }. */
function chapitre(lvl, levels = PASS.LEVELS, max = PASS.MAX) {
  const de = Math.floor((Math.max(1, lvl) - 1) / 10) * 10 + 1;
  if (lvl > levels) return max - levels > 20 ? { de, a: Math.min(max, de + 9), bonus: true } : { de: levels + 1, a: max, bonus: true };
  return { de, a: Math.min(levels, de + 9), bonus: false };
}
/** Temps restant lisible : « 12 j 4 h », « 5 h 10 min », « terminée ». */
function reste(ms) {
  if (!(ms > 0)) return "terminée";
  const m = Math.floor(ms / 60000), j = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
  return j ? `${j} j ${h} h` : h ? `${h} h ${m % 60} min` : `${Math.max(1, m)} min`;
}
/**
 * Quêtes à faire qui rapportent de l'XP, les plus rentables et avancées d'abord.
 * stat : lecture d'une statistique du joueur. Au plus un contrat et deux grandes quêtes, pour varier.
 */
function quetes(me, stat = () => 0, max = 4) {
  const out = [], done = new Set(me?.quests || []);
  const add = (genre, q, have, xp) => {
    if (!(xp > 0) || !(q.n > 0)) return;
    const fait = Math.max(0, Math.min(q.n, Math.floor(have || 0)));
    out.push({ genre, id: q.id, nom: q.name, desc: q.desc || "", have: fait, n: q.n, xp, pct: fait / q.n });
  };
  for (const q of me?.weekly?.quests || []) if (!q.done) add("weekly", q, q.have, q.xp);
  for (const q of me?.daily?.quests || []) if (!q.done) add("daily", q, q.have, q.xp);
  for (const c of me?.contracts || []) add("contract", c, c.have, PASS.earnedXp("contract", PASS.XP.contract));
  for (const q of me?.prog?.quests || []) if (!done.has(q.id)) add("quest", q, stat(q.stat), PASS.XP.quest[q.tier]);
  const score = q => q.xp * (.35 + q.pct), limite = { contract: 1, quest: 2 }, pris = {};
  return out.sort((a, b) => score(b) - score(a)).filter(q => {
    pris[q.genre] = (pris[q.genre] || 0) + 1;
    return pris[q.genre] <= (limite[q.genre] || 9);
  }).slice(0, max);
}
module.exports = { FILTRES, filtres, filtrer, gros, xpTotal, manque, prochaine, prochainGros, nouvelles, etat, chapitre, reste, quetes };
