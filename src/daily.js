// Quêtes du jour : 3 petites quêtes par jour (facile, moyenne, difficile), les mêmes pour tout le monde,
// renouvelées à minuit (heure de Paris). Elles rapportent moins que les quêtes de la semaine : de l'XP de
// passe de combat seulement, plus un petit bonus de pièces quand les trois sont terminées.
// Chaque joueur peut changer une quête par jour (tirée dans la même difficulté).
const TIERS = { easy: { name: "Facile", xp: 150 }, medium: { name: "Moyenne", xp: 250 }, hard: { name: "Difficile", xp: 400 } };
const BONUS = 100; // pièces quand les 3 quêtes du jour sont terminées
const fmt = n => n >= 1000 ? n.toLocaleString("fr-FR") : String(n);
const pl = (n, w, ws = w + "s") => `${fmt(n)} ${n > 1 ? ws : w}`;
const pool = { easy: [], medium: [], hard: [] };
const add = (key, stat, name, desc, ns) => ["easy", "medium", "hard"].forEach((t, i) => { if (ns[i]) pool[t].push({ id: `d_${key}_${t}`, tier: t, stat, name, desc: desc(ns[i]), n: ns[i] }); });

add("kills", "kills", "Chasseur", n => `Élimine ${pl(n, "joueur")}.`, [3, 6, 12]);
add("head", "headshots", "Viseur", n => `Touche ${n} fois un ennemi à la tête.`, [5, 12, 25]);
add("hsk", "headshotKills", "Précision", n => `Fais ${pl(n, "élimination")} par tir à la tête.`, [1, 3, 5]);
add("dmg", "damage", "Puissance de feu", n => `Inflige ${fmt(n)} dégâts.`, [600, 1500, 3000]);
add("games", "games", "Présent", n => `Joue ${pl(n, "partie")}.`, [1, 3, 5]);
add("heals", "heals", "Premiers secours", n => `Utilise ${pl(n, "soin")}.`, [3, 6, 12]);
add("slides", "slides", "Glissade", n => `Fais ${pl(n, "glissade")}.`, [5, 12, 25]);
add("climbs", "climbs", "Grimpette", n => `Escalade ou monte aux échelles ${n} fois.`, [5, 12, 25]);
add("jets", "jetpacks", "Décollage", n => `Utilise le jetpack ${n} fois.`, [2, 5, 10]);
add("minutes", "minutes", "Temps de jeu", n => `Joue ${n} minutes.`, [10, 25, 45]);
add("kicks", "kicks", "Coup de pied", n => `Donne ${pl(n, "coup")} de pied.`, [3, 8, 15]);
add("barrels", "barrels", "Boum", n => `Fais exploser ${pl(n, "bidon")}.`, [1, 3, 6]);
add("emotes", "emotes", "Ambiance", n => `Fais ${pl(n, "emote")} en partie.`, [3, 8, 0]);
add("melee", "killsCat.melee", "Au contact", n => `Fais ${pl(n, "élimination")} au corps à corps.`, [1, 3, 5]);
add("ar", "killsCat.ar", "Fusil d'assaut", n => `Fais ${pl(n, "élimination")} au fusil d'assaut.`, [2, 4, 8]);
add("smg", "killsCat.smg", "Pistolet-mitrailleur", n => `Fais ${pl(n, "élimination")} au pistolet-mitrailleur.`, [2, 4, 8]);
add("shotgun", "killsCat.shotgun", "Fusil à pompe", n => `Fais ${pl(n, "élimination")} au fusil à pompe.`, [2, 4, 8]);
add("sniper", "killsCat.sniper", "Sniper", n => `Fais ${pl(n, "élimination")} au sniper.`, [1, 3, 5]);
add("pistol", "killsCat.pistol", "Pistolet", n => `Fais ${pl(n, "élimination")} au pistolet.`, [2, 4, 6]);
add("zkills", "zkills", "Décharge", n => `Élimine ${pl(n, "zombie")} dans la Décharge.`, [25, 60, 150]);
add("zwaves", "zwaves", "Survie", n => `Survis à ${pl(n, "vague")} de zombies.`, [2, 5, 10]);
add("zhead", "zheadKills", "Têtes mortes", n => `Élimine ${pl(n, "zombie")} d'un tir à la tête.`, [10, 25, 50]);
add("zbars", "zbars", "Bricoleur", n => `Répare ${pl(n, "rambarde")} dans la Décharge.`, [2, 5, 10]);
add("parry", "parries", "Parade", n => `Pare ${pl(n, "attaque")}.`, [1, 3, 6]);
add("deploy", "deploys", "Ingénieur", n => `Pose ${pl(n, "tourelle, bouclier ou détecteur", "tourelles, boucliers ou détecteurs")}.`, [1, 3, 5]);

// mélange fixe (même ordre sur tous les serveurs)
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (const [t, list] of Object.entries(pool)) { const r = mulberry({ easy: 101, medium: 202, hard: 303 }[t]); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } }
const BY_ID = new Map(Object.values(pool).flat().map(q => [q.id, q]));

/** Les 3 quêtes du jour `day` (une par difficulté, jamais deux fois la même statistique). */
function questsOf(day) {
  const out = [], stats = new Set();
  for (const t of ["easy", "medium", "hard"]) {
    const list = pool[t]; let i = (day * 7) % list.length, guard = 0;
    while (guard++ < list.length) { const q = list[i % list.length]; i++; if (stats.has(q.stat)) continue; stats.add(q.stat); out.push(q); break; }
  }
  return out;
}
/** Remplaçant d'une quête (même difficulté, statistique absente du jour) : tiré d'après le jour et le joueur. */
function rerollOf(day, ids, idx, salt = 0) {
  const cur = ids.map(id => BY_ID.get(id)).filter(Boolean), q = cur[idx]; if (!q) return null;
  const used = new Set(cur.map(x => x.stat)), list = pool[q.tier].filter(x => !used.has(x.stat)); if (!list.length) return null;
  return list[(day * 31 + salt * 17 + idx) % list.length];
}
module.exports = { TIERS, BONUS, pool, BY_ID, questsOf, rerollOf };
