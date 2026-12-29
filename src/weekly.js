// Quêtes de compétence hebdomadaires : 8 quêtes par semaine (3 faciles, 3 moyennes, 2 difficiles), tirées d'un très grand
// catalogue généré (armes, catégories, soins, cartes, actions). Le catalogue est mélangé une fois pour toutes (graine fixe),
// puis chaque semaine prend les suivantes : aucune répétition avant plus d'un an. Elles rapportent des points de compétence
// et de l'XP de passe de combat. Changement le lundi à minuit (heure de Paris).
const S = require("../shared/stats");
const maps = require("./maps");
const MINUIT = require("../shared/minuit");

const TIERS = { easy: { pts: 1, name: "Facile" }, medium: { pts: 2, name: "Moyenne" }, hard: { pts: 3, name: "Difficile" } };
const fmt = n => n >= 1000 ? n.toLocaleString("fr-FR") : String(n);
const pl = (n, w, ws = w + "s") => `${fmt(n)} ${n > 1 ? ws : w}`; // « 1 élimination », « 3 éliminations »
const pool = { easy: [], medium: [], hard: [] };
const add = (key, stat, name, desc, ns) => ["easy", "medium", "hard"].forEach((t, i) => { if (ns[i]) pool[t].push({ id: `w_${key}_${t}`, tier: t, stat, name, desc: desc(ns[i]), n: ns[i] }); });

// actions générales
add("kills", "kills", "Chasseur", n => `Élimine ${pl(n, "joueur")}.`, [8, 15, 30]);
add("head", "headshots", "Œil de lynx", n => `Touche ${n} fois un ennemi à la tête.`, [12, 25, 50]);
add("hsk", "headshotKills", "Exécuteur", n => `Fais ${pl(n, "élimination")} par tir à la tête.`, [3, 6, 12]);
add("dmg", "damage", "Puissance de feu", n => `Inflige ${fmt(n)} dégâts.`, [1500, 3500, 8000]);
add("games", "games", "Assidu", n => `Joue ${pl(n, "partie")}.`, [3, 6, 10]);
add("heals", "heals", "Soigneur", n => `Utilise ${pl(n, "soin")}.`, [6, 15, 30]);
add("shield", "shieldGained", "Blindé", n => `Gagne ${n} points de bouclier.`, [100, 250, 500]);
add("slides", "slides", "Glisseur", n => `Fais ${pl(n, "glissade")}.`, [15, 40, 80]);
add("climbs", "climbs", "Grimpeur", n => `Escalade ou monte aux échelles ${n} fois.`, [10, 30, 60]);
add("jets", "jetpacks", "Pilote", n => `Utilise le jetpack ${n} fois.`, [5, 12, 25]);
add("boom", "boomKills", "Artificier", n => `Fais ${pl(n, "élimination explosive", "éliminations explosives")} ou par le feu.`, [2, 5, 10]);
add("barrels", "barrels", "Pyromane", n => `Fais exploser ${pl(n, "bidon")}.`, [3, 8, 15]);
add("streak3", "streaks3", "En série", n => `Atteins ${n} fois une série de 3 éliminations.`, [1, 3, 6]);
add("streak5", "streaks5", "Inarrêtable", n => `Atteins ${n} fois une série de 5 éliminations.`, [0, 1, 3]);
add("epic", "killsRar.3", "Arsenal épique", n => `Fais ${pl(n, "élimination")} avec une arme épique.`, [2, 5, 10]);
add("legend", "killsRar.4", "Arsenal légendaire", n => `Fais ${pl(n, "élimination")} avec une arme légendaire.`, [1, 3, 8]);
add("emotes", "emotes", "Showman", n => `Fais ${pl(n, "emote")} en partie.`, [5, 15, 0]);
add("npc", "npcKills", "Sans pitié", n => `Élimine ${pl(n, "passant")}.`, [3, 8, 0]);
add("minutes", "minutes", "Marathon", n => `Joue ${n} minutes.`, [20, 45, 90]);
// catégories d'armes
for (const [cat, label] of [["ar", "au fusil d'assaut"], ["smg", "au pistolet-mitrailleur"], ["shotgun", "au fusil à pompe"], ["sniper", "au sniper"], ["pistol", "au pistolet"],
  ["melee", "au corps-à-corps"], ["lmg", "à la mitrailleuse"], ["special", "avec une arme spéciale"], ["launcher", "avec un lanceur"], ["throw", "à la grenade"]])
  add("cat_" + cat, "killsCat." + cat, "Spécialiste", n => `Fais ${pl(n, "élimination")} ${label}.`, [3, 6, 12]);
// armes précises
for (const [k, w] of Object.entries(S.W)) {
  if (/^s[1-9]\d*_/.test(k)) continue; // armes ajoutées par une saison : elles rebattraient tout le catalogue
  if (!w.spawn || w.mode || w.cat === "heal" || k === "nanmidas" || k === "smoke" || k === "shock") continue;
  const rare = w.spawn <= 2 || (w.rarities && w.rarities.every(r => r === "epic" || r === "legendary"));
  add("w_" + k, "killsW." + k, w.name, n => `Fais ${pl(n, "élimination")} avec : ${w.name}.`, rare ? [1, 2, 4] : [2, 4, 8]);
}
// soins précis
for (const [k, w] of Object.entries(S.W)) {
  if (/^s[1-9]\d*_/.test(k) || w.cat !== "heal" || w.mode) continue; // soins de saison et objets du mode Décharge : pas dans les quêtes hebdo (catalogue de la semaine inchangé)
  const rare = w.spawn < 3;
  add("h_" + k, "healsW." + k, w.name, n => `Utilise ${n} fois : ${w.name}.`, rare ? [1, 2, 3] : w.stack > 4 ? [6, 12, 25] : [3, 6, 12]);
}
// cartes (parties et éliminations sur une carte donnée)
// cartes d'origine seulement : ajouter une carte ne doit pas rebattre le catalogue des semaines (ni les quêtes en cours)
const WEEKLY_MAPS = new Set(["airport", "cemetery", "city", "construction", "conteneur", "farm", "forest", "harbor", "mall", "nightparking", "nuclear", "postapo", "village", "war"]);
for (const m of maps.list().filter(x => WEEKLY_MAPS.has(x.id))) {
  add("mg_" + m.id, "mapGames." + m.id, "Voyageur", n => `Joue ${n} partie${n > 1 ? "s" : ""} sur la carte ${m.name}.`, [1, 3, 5]);
  add("mk_" + m.id, "mapKills." + m.id, "Terrain conquis", n => `Fais ${pl(n, "élimination")} sur la carte ${m.name}.`, [5, 12, 25]);
}

// mélange fixe (même ordre sur tous les serveurs)
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (const [t, list] of Object.entries(pool)) { const r = mulberry({ easy: 11, medium: 22, hard: 33 }[t]); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } }
// ---- Quêtes de saison ----
// Deux quêtes en plus des 8 habituelles (une facile, une moyenne), prises dans un catalogue à part : le tirage des
// semaines n'est pas rebattu et les quêtes déjà commencées ne bougent pas.
const seasonPool = { 1: { easy: [], medium: [] } };
const addS1 = (key, stat, name, desc, ns, mode) => ["easy", "medium"].forEach((t, i) => { if (ns[i]) seasonPool[1][t].push({ id: `w_s1_${key}_${t}`, tier: t, stat, name, desc: desc(ns[i]), n: ns[i], mode }); });
const SKY = { aeropostale: "Aéropostale", roseraie: "Roseraie de cristal", cascades: "Cascades célestes" };
addS1("mg_aeropostale", "mapGames.aeropostale", "Plan de vol", n => `Joue ${pl(n, "partie")} sur la carte ${SKY.aeropostale}.`, [3, 0]);
addS1("casse", "bisWins", "Double des clés", n => `Réussis ${pl(n, "casse")} dans Minuit Bis.`, [3, 8], "minuit");
addS1("mk_roseraie", "mapKills.roseraie", "Rose et épines", n => `Fais ${pl(n, "élimination")} sur la carte ${SKY.roseraie}.`, [0, 12]);
addS1("mg_roseraie", "mapGames.roseraie", "Thé au jardin", n => `Joue ${pl(n, "partie")} sur la carte ${SKY.roseraie}.`, [3, 0]);
addS1("eclats", "bisShards", "Vitrine vide", n => `Ramasse ${pl(n, "éclat")} dans Minuit Bis.`, [5, 14], "minuit");
addS1("mk_cascades", "mapKills.cascades", "Grandes eaux", n => `Fais ${pl(n, "élimination")} sur la carte ${SKY.cascades}.`, [0, 12]);
addS1("mg_cascades", "mapGames.cascades", "Au fil de l'eau", n => `Joue ${pl(n, "partie")} sur la carte ${SKY.cascades}.`, [3, 0]);
addS1("silence", "bisSilent", "Semelles de feutre", n => `Réussis ${pl(n, "casse")} sans déclencher d'alarme.`, [1, 4], "minuit");
addS1("dragees", "killsW.s1_dragees", "Pluie de dragées", n => `Fais ${pl(n, "élimination")} avec le Lance-dragées.`, [2, 4]);
addS1("bulles", "killsW.s1_bulles", "Tout en bulles", n => `Fais ${pl(n, "élimination")} avec le Canon à bulles.`, [1, 3]);
addS1("mk_aeropostale", "mapKills.aeropostale", "Pli urgent", n => `Fais ${pl(n, "élimination")} sur la carte ${SKY.aeropostale}.`, [0, 12]);
// Contrat de la semaine du Braquage : une quête de plus, dans un catalogue à part pour ne rien décaler au reste.
const braquage = [
  { key: "coups", stat: "heistWins", name: "Agenda chargé", desc: "Réussis 5 braquages.", n: 5 },
  { key: "crosse", stat: "heistKo", name: "Berceuse", desc: "Assomme 20 gardes d'un coup de crosse en Braquage.", n: 20 },
  { key: "prime", stat: "heistLoot", name: "Gros client", desc: "Rapporte 8 millions d'euros de primes en Braquage.", n: 8000000 },
  { key: "fantome", stat: "heistGhost", name: "Fantômes de la semaine", desc: "Réussis un braquage sans éveiller un seul soupçon.", n: 1 },
  { key: "etoiles", stat: "heistPerfect", name: "Travail soigné", desc: "Réussis 2 contrats de Braquage avec 3 étoiles.", n: 2 },
].map(({ key, ...q }) => ({ id: `w_br_${key}`, tier: "medium", mode: "heist", ...q }));
/** Quêtes de saison de la semaine wk (jamais deux fois la même statistique, jamais un mode fermé). */
function seasonQuests(wk, season) {
  const P = seasonPool[season], out = []; if (!P) return out;
  for (const t of ["easy", "medium"]) {
    const list = P[t].filter(q => (q.mode !== "minuit" || MINUIT.OPEN) && !out.some(o => o.stat === q.stat));
    if (list.length) out.push({ ...list[wk % list.length], pts: TIERS[t].pts });
  }
  out.push({ ...braquage[wk % braquage.length], pts: TIERS.medium.pts });
  return out;
}
const PER_WEEK = { easy: 3, medium: 3, hard: 2 };

/** Les quêtes de la semaine wk (sans deux fois la même statistique). season : saison en cours, ou null. */
function questsOf(wk, season = null) {
  const out = [], stats = new Set();
  for (const t of ["easy", "medium", "hard"]) {
    const list = pool[t], n = PER_WEEK[t]; let i = (wk * n) % list.length, taken = 0, guard = 0;
    while (taken < n && guard++ < list.length) { const q = list[i % list.length]; i++; if (stats.has(q.stat)) continue; stats.add(q.stat); out.push({ ...q, pts: TIERS[t].pts }); taken++; }
  }
  return out.concat(seasonQuests(wk, season));
}
const SIZE = pool.easy.length + pool.medium.length + pool.hard.length;
module.exports = { questsOf, TIERS, SIZE, pool, seasonPool, braquage };
