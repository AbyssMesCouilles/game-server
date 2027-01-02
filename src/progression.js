// Progression des joueurs : statistiques cumulées (toutes parties confondues), déblocage des mods,
// quêtes et récompenses (skins, emotes). Tout est enregistré avec le compte.
const fs = require("fs");
const path = require("path");
const S = require("../shared/stats");
const accounts = require("./accounts");

const BAGS = require("../shared/backpacks.json"), COATS = require("../shared/coats.json"), PROFILE = require("../shared/profile.json"), LOADINGS = require("../shared/loadings.json"), COCHONS = require("../shared/cochons");
const PASS = require("../shared/pass");
const SK = require("../shared/skills");
const WEEKLY = require("./weekly");
const DCH = require("../shared/decharge");
const DAILY = require("./daily");
const ACH = require("../shared/achievements");
const MAPCH = require("../shared/mapch");
const LISTS = { skin: "skins", emote: "emotes", mod: "mods", bag: "bags", coat: "coats", banner: "banners", tag: "tags", loading: "loadings", style: "styles", killfx: "killfx", trail: "trails", pose: "poses" };
const xpPops = new Map(); // gains d'XP à afficher (par compte), envoyés par la partie toutes les 0,5 s
let PROG = { skins: [], emotes: [], quests: [] };
try { PROG = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "shared", "progression.json"), "utf8")); } catch { /* fichier ajouté plus tard */ }
const BASE_EMOTES = (PROG.emotes || []).filter(e => !e.quest).map(e => e.id);
const QUEST_EMOTES = new Set((PROG.emotes || []).filter(e => e.quest).map(e => e.id));
const BOOM = new Set(["rpg", "grenade", "chicken", "ducks", "s1_dragees", "s1_montgolfiere", "s1_petards", "s1_soda", "explosion", "flamethrower", "sticky", "molotov", "flaregun", "dragon", "shock"]);

const initialized = new WeakSet();
/** Complète un compte avec les champs de progression (comptes créés avant cette mise à jour). */
function ensure(acc) {
  acc.aVoir ||= ["bags", "tags", "banners"].flatMap(l => (acc.unlocked?.[l] || []).filter(id => id.startsWith("cochon_")).map(i => ({ t: l.slice(0, -1), i, s: "Passe cochons" }))); // récompenses pas encore montrées (au départ : les cochons reçus avant cet écran)
  acc.stats ||= {};
  acc.unlocked ||= { skins: [], emotes: [], mods: [], bags: [], coats: [] };
  for (const k of ["skins", "emotes", "mods", "bags", "coats", "banners", "tags", "loadings", "styles", "killfx", "trails", "poses", "deco"]) acc.unlocked[k] ||= []; // deco : achats de la piaule
  acc.killfx ||= "none"; acc.trail ||= "none"; // effet d'élimination et traînée de jetpack équipés
  acc.pose ||= "none"; // pose de salon équipée
  for (const l of LOADINGS) if (l.free && !acc.unlocked.loadings.includes(l.id)) acc.unlocked.loadings.push(l.id);
  acc.loading ||= "default";
  acc.skills ||= { pts: 0, levels: {}, earned: 0 };
  // Deux ultimes retirés. La suppression du rang sert aussi de marqueur pour
  // que le remboursement ne soit jamais appliqué deux fois à un même compte.
  acc.skills.pts ??= 0;
  acc.skills.earned ??= 0;
  acc.skills.levels ||= {};
  for (const id of ["sur_cap", "tac_cap"]) {
    if (!(id in acc.skills.levels)) continue;
    if (acc.skills.levels[id] > 0) acc.skills.pts += 3;
    delete acc.skills.levels[id];
  }
  const active = passState(acc);
  // L’ancien passe S1 sautait quatre niveaux sur cinq après le 30.
  // Seuls les cosmétiques manquants sont rattrapés : les pièces, choix et points
  // des anciens jalons ne doivent jamais être versés une deuxième fois.
  if (active.s === 1 && active.got >= 30 && !initialized.has(acc)) {
    for (const r of PASS.SEASON.rewards) {
      if (r.lvl > active.got || r.lvl > 50) break;
      if (r.lvl > 30 && r.lvl % 5 && LISTS[r.type]) grant(acc, r);
    }
    // L’XP continuait de monter au-delà de l’ancien plafond.
    if (active.got < PASS.levelOf(active.xp).lvl) {
      passRewards(acc, PASS.SEASON, active);
      keepPass(acc);
    }
  }
  // Passe bonus (niveaux 101 à 200) arrivé en cours de saison : les niveaux déjà dépassés n'avaient rien à donner, leurs récompenses sont remises une seule fois.
  if (active.s === 1 && !acc.passBonus) { for (const r of PASS.byId(1).rewards) if (r.bonus && r.lvl <= active.got) grant(acc, r, `Passe bonus · niveau ${r.lvl}`); acc.passBonus = 1; }
  acc.cochons ||= { xp: 0, got: 0 }; // mini passe temporaire
  acc.weekly ||= { wk: -1, base: {}, done: [] };
  acc.daily ||= { day: -1, ids: [], base: {}, done: [], rr: 0, bonus: false };
  acc.ach ||= {}; acc.achMs ||= []; acc.mapch ||= {}; // succès obtenus (id → date), paliers de points donnés, défis de carte (carte → palier)
  for (const b of PROFILE.banners) if (b.free && !acc.unlocked.banners.includes(b.id)) acc.unlocked.banners.push(b.id);
  for (const t of PROFILE.tags) if (t.free && !acc.unlocked.tags.includes(t.id)) acc.unlocked.tags.push(t.id);
  acc.banner ||= "nuit"; acc.tag ??= "noob"; acc.bio ??= "";
  for (const c of COATS) if (c.free && !acc.unlocked.coats.includes(c.id)) acc.unlocked.coats.push(c.id);
  acc.coat ||= "none";
  for (const b of BAGS) if (b.free && !acc.unlocked.bags.includes(b.id)) acc.unlocked.bags.push(b.id); // sacs gratuits
  acc.bag ||= "none";
  for (const free of ["default", "mannequin", "louis", "louis_chantier", "louis_pixlow", "louis_burger", "louis_noel", "louis_pull"]) if (!acc.unlocked.skins.includes(free)) acc.unlocked.skins.push(free); // deux skins gratuits
  for (const e of BASE_EMOTES) if (!acc.unlocked.emotes.includes(e)) acc.unlocked.emotes.push(e);
  // Heartbreaker, Gambling!!!, MOSH et SS avaient été offertes à tout le monde par erreur : reprises une seule fois, elles se gagnent comme les autres super légendaires.
  if (!acc.emotesReprises) { const X = ["heartbreaker", "gambling", "mosh", "ss"]; acc.unlocked.emotes = acc.unlocked.emotes.filter(e => !X.includes(e)); if (Array.isArray(acc.emoteSet)) { acc.emoteSet = acc.emoteSet.map(e => X.includes(e) ? "" : e); if (!acc.emoteSet.some(Boolean)) acc.emoteSet = null; } acc.emotesReprises = 1; }
  if (Array.isArray(acc.skins)) { for (const s of acc.skins) if (!acc.unlocked.skins.includes(s)) acc.unlocked.skins.push(s); delete acc.skins; }
  acc.mods ||= {};
  acc.quests ||= [];
  acc.skin ||= "default";
  cochonXp(acc, 0); // niveau de départ du passe cochons : premier cochon offert tant que le passe est ouvert
  initialized.add(acc);
  return acc;
}

const KILL_STYLES = require("../shared/styles.js").STYLES.filter(s => s.kills);
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
/** Récompense à montrer au prochain passage au salon. s : d'où elle vient. */
function aMontrer(acc, t, i, s = "", n) {
  const L = acc.aVoir ||= []; if (t !== "coins" && L.some(r => r.t === t && r.i === i)) return;
  L.push({ t, i: String(i || t + Date.now()), ...(s && { s }), ...(n && { n }) }); if (L.length > 60) L.splice(0, L.length - 60);
}
/** Le joueur les a vues (clés « type:identifiant »). */
function vuesRecompenses(acc, cles) { const V = new Set(cles); acc.aVoir = (acc.aVoir || []).filter(r => !V.has(r.t + ":" + r.i)); }
/** Donne une récompense (quête, passe de combat…) ; renvoie true si c'était nouveau. */
function grant(acc, r, src) {
  if (!r || !r.type) return false;
  if (r.type === "coins") { acc.coins = (acc.coins || 0) + (r.n || 0); if (r.n) aMontrer(acc, "coins", r.id, src, r.n); return true; }
  if (r.type === "pts") { acc.skills.pts += r.n || 0; acc.skills.earned += r.n || 0; return true; }
  if (r.type === "emotepick") { acc.emotePicks = (acc.emotePicks || 0) + (r.n || 1); aMontrer(acc, "emotepick", r.id, src); return true; } // choisie ensuite (pass:pick)
  const list = LISTS[r.type]; if (!list || !r.id) return false;
  acc.unlocked[list] ||= [];
  if (acc.unlocked[list].includes(r.id)) return false;
  acc.unlocked[list].push(r.id); (acc.unlockedAt ||= {})[list + ":" + r.id] = Date.now(); aMontrer(acc, r.type, r.id, src);
  return true;
}
/** Donne les récompenses des niveaux atteints mais pas encore donnés (saison S, avancement pass). */
function passRewards(acc, S, pass, news) {
  const { lvl } = PASS.levelOf(pass.xp, S), now = S === PASS.SEASON;
  while (pass.got < lvl) {
    pass.got++;
    for (const r of S.rewards) {
      if (r.lvl !== pass.got) continue;
      grant(acc, r, `${now ? "Passe de combat" : S.name} · niveau ${r.lvl}`); if (r.pts) grant(acc, { type: "pts", n: r.pts });
      news?.push({ type: "pass", lvl: r.lvl, name: now ? `Passe de combat : niveau ${r.lvl} !` : `${S.name} : niveau ${r.lvl} !`, reward: { type: r.type, id: r.id, name: r.name + (r.pts ? ` + ${r.pts} point de compétence` : "") } });
    }
  }
}
/** Range l'avancement en cours dans acc.passHist (saison → { xp, got, lvl, at }). Une copie moins avancée n'écrase jamais l'archive. */
function keepPass(acc) {
  const p = acc.pass, h = acc.passHist[p.s], got = Math.max(p.got | 0, h?.got | 0);
  if (!h || p.xp >= h.xp) acc.passHist[p.s] = { xp: p.xp, got, lvl: PASS.levelOf(p.xp, PASS.byId(p.s) || PASS.SEASON).lvl, at: Date.now() };
}
/** Avancement de la saison en cours. Au changement de saison : les niveaux dus sont donnés, l'ancien passe est archivé et
 *  le nouveau démarre (ou reprend là où il en était : compte passé par un serveur resté sur l'autre saison). */
function passState(acc, news) {
  const S = PASS.SEASON; acc.passHist ||= {};
  if (acc.pass?.s === S.id) return acc.pass;
  if (acc.pass) { const old = PASS.byId(acc.pass.s), h = acc.passHist[acc.pass.s]; if (h?.got > acc.pass.got) acc.pass.got = h.got; if (old) passRewards(acc, old, acc.pass, news); keepPass(acc); }
  const h = acc.passHist[S.id]; // got = dernier niveau dont la récompense a été donnée
  return acc.pass = { s: S.id, xp: h?.xp || 0, got: h?.got || 0 };
}
/** Meilleur niveau atteint, toutes saisons confondues (succès « Fin de saison »). */
const bestPassLvl = acc => Math.max(PASS.levelOf(passState(acc).xp).lvl, ...Object.values(acc.passHist).map(h => h.lvl | 0));
/** Passe cochons : la même XP le fait avancer tant qu'il est ouvert. */
function cochonXp(acc, n, news) {
  if (!COCHONS.ouvert()) return;
  const p = acc.cochons ||= { xp: 0, got: 0 }; p.xp += n; const { lvl } = COCHONS.levelOf(p.xp);
  while (p.got < lvl) { const r = COCHONS.REWARDS.find(r => r.lvl === p.got + 1); p.got++; if (!r) continue; grant(acc, r, `Passe cochons · niveau ${r.lvl}`); news?.push({ type: "cochon", lvl: r.lvl, name: `Passe cochons : niveau ${r.lvl} !`, reward: { type: r.type, id: r.id, name: r.name } }); }
}
// reste : minutes, à l'heure du serveur (celle du joueur peut être fausse)
function cochonsView(acc) { ensure(acc); return { xp: acc.cochons.xp, ...COCHONS.levelOf(acc.cochons.xp), ouvert: COCHONS.ouvert(), reste: Math.max(0, Math.ceil((COCHONS.FIN - Date.now()) / 60000)) }; }
/** XP de passe de combat : passe les niveaux et donne leurs récompenses. */
function addXp(acc, n, why, news) {
  n = PASS.earnedXp(why, n); if (!(n > 0)) return;
  passState(acc, news).xp += n;
  const pops = xpPops.get(acc.id) || []; const last = pops[pops.length - 1];
  if (last && last.why === why) last.n += n; else pops.push({ n, why }); if (pops.length > 8) pops.shift(); xpPops.set(acc.id, pops);
  passRewards(acc, PASS.SEASON, acc.pass, news); cochonXp(acc, n, news);
  keepPass(acc); // copie à jour : un serveur pas encore passé à cette saison ne peut pas l'effacer
}
const takeXpPops = acc => { const l = xpPops.get(acc.id); if (!l || !l.length) return null; xpPops.delete(acc.id); return l; };

// Les rafales ne changent que ces compteurs. Garder l'ordre des récompenses
// sans reparcourir les skins et les 154 quêtes à chaque balle.
const combatChecks = new Map(["damage", "headshots"].map(stat => [
  stat, {
    ach: ACH.LIST.filter(a => a.stat === stat),
    quests: PROG.quests.filter(q => q.stat === stat),
    mods: Object.keys(S.MODS).filter(id => {
      const m = S.MODS[id];
      return m.unlock?.stat === stat || Object.values(m.unlockBy || {}).some(c => c.stat === stat);
    })
  }
]));

// Mode Décharge : seules les quêtes des statistiques de zombies sont à revérifier (rien à voir avec les mods).
const Z_EVENTS = new Set(["zkill", "zlimb", "zwave", "zmeat", "zbar"]);
const zChecks = { quests: PROG.quests.filter(q => /^z/.test(q.stat)), mods: [], ach: ACH.LIST.filter(a => /^z/.test(a.stat)), maps: true };

/** Enregistre un évènement de jeu et renvoie la liste des nouveautés débloquées. */
function record(acc, ev, d = {}) {
  if (!acc) return [];
  if (!initialized.has(acc)) ensure(acc);
  // nouveau jour (ou nouvelle semaine) : le point de départ des quêtes se prend avant de compter cet évènement
  if (acc.daily.day !== require("./shop").parisDay().day) { dailyState(acc); weekState(acc); }
  const st = acc.stats, news = [], X = PASS.XP;
  if (ev === "mods" && d.mods?.every(m => st.modsUsed?.[m])) return news;
  switch (ev) {
    case "kill": {
      inc(st, "kills"); addXp(acc, X.kill + (d.head ? X.headKill : 0), "kill", news);
      if (d.map) { st.mapKills ||= {}; inc(st.mapKills, d.map); if (d.head) { st.mapHead ||= {}; inc(st.mapHead, d.map); } }
      if (d.streak === 3) inc(st, "streaks3");
      if (d.streak === 5) { inc(st, "streaks5"); addXp(acc, X.streak5, "streak5", news); }
      st.killsW ||= {}; inc(st.killsW, d.weapon || "fists");
      const cat = d.weapon === "explosion" ? "explosion" : S.def(d.weapon)?.cat || "melee";
      st.killsCat ||= {}; inc(st.killsCat, cat);
      if (d.head) inc(st, "headshotKills");
      if (BOOM.has(d.weapon)) inc(st, "boomKills");
      st.killsRar ||= {}; inc(st.killsRar, String(d.rar || 0));
      st.bestStreak = Math.max(st.bestStreak || 0, d.streak || 0);
      if (d.skin) { st.skinKills ||= {}; inc(st.skinKills, String(d.skin).split("~")[0]); } // variantes de skin
      break;
    }
    case "minuit":
      inc(st,"bisWins"); inc(st,"bisShards",d.loot);
      if(d.clean)inc(st,"bisSilent");
      if(d.mode==="daily"&&d.first)inc(st,"bisDaily");
      if(d.first)addXp(acc,d.mode==="daily"?200:125,"minuit",news);
      break;
    // ---- Braquage ---- d : win, stars, diff, level (tournée), loot (butin ramassé par ce joueur), prime, ghost, clean, ko, n, lieu, best
    case "heist": {
      inc(st, "heistRuns"); if (d.ko) inc(st, "heistKo", d.ko); if (d.n) inc(st, "heistOut", d.n);
      if (!d.win) { addXp(acc, 25, "heist", news); break; }
      inc(st, "heistWins"); inc(st, "heistLoot", d.prime || 0); if (d.ghost) inc(st, "heistGhost"); if (d.clean) inc(st, "heistClean"); if (d.stars === 3) inc(st, "heistPerfect");
      st.heistBest = Math.max(st.heistBest || 0, d.best || 0); st.heistStars = acc.heist?.stars || 0; st.heistLieux = Object.keys(acc.heist?.lieux || {}).length;
      addXp(acc, Math.round((80 + 30 * (d.stars || 1)) * Math.min(3, 1 + ((d.diff || 1) - 1) * 0.35)), "heist", news); break;
    }
    case "death": inc(st, "deaths"); break;
    case "headshot": inc(st, "headshots"); break;
    case "damage": { const a = Math.round(d.amount || 0); inc(st, "damage", a); acc._dmgXp = (acc._dmgXp || 0) + a; if (acc._dmgXp >= X.damagePer * 10) { const n = Math.floor(acc._dmgXp / X.damagePer); acc._dmgXp -= n * X.damagePer; addXp(acc, n, "damage", news); } break; }
    case "heal": inc(st, "heals"); if (d.kind) { st.healsW ||= {}; inc(st.healsW, d.kind); } if (d.shield) inc(st, "shieldGained", d.shield); addXp(acc, X.heal, "heal", news); break;
    case "jetpack": inc(st, "jetpacks"); break;
    case "skateTrick": inc(st, "skateTricks"); break;
    case "game": { const day = require("./shop").parisDay().day; if (acc.playDay !== day) { acc.playDay = day; inc(st, "daysPlayed"); } }
      inc(st, "games"); st.maps ||= {}; st.maps[d.map] = 1; st.mapsCount = Object.keys(st.maps).length; st.mapGames ||= {}; inc(st.mapGames, d.map); addXp(acc, X.game, "game", news); break;
    case "minute": inc(st, "minutes"); addXp(acc, X.minute, "minute", news); break;
    case "npcKill": inc(st, "npcKills"); break;
    case "round": addXp(acc, X.round, "round", news); break;
    case "slide": inc(st, "slides"); break;
    case "climb": inc(st, "climbs"); break;
    case "emote": inc(st, "emotes"); break;
    case "barrel": inc(st, "barrels"); addXp(acc, X.barrel, "barrel", news); break;
    case "wall": inc(st, "walls", Math.max(1, Math.min(40, d.n | 0))); break;
    case "secret": { st.secrets ||= {}; if (!d.map || st.secrets[d.map]) break; st.secrets[d.map] = 1; st.secretsFound = Object.keys(st.secrets).length; addXp(acc, 150, "secret", news); break; }
    case "mods": st.modsUsed ||= {}; for (const m of d.mods || []) st.modsUsed[m] = 1; st.modsCount = Object.keys(st.modsUsed).length; break;
    // ---- Décharge ----
    case "zkill": inc(st, "zkills"); if (d.head) inc(st, "zheadKills"); if (d.boss) inc(st, "zboss"); if (d.roid) inc(st, "zroidKills"); if (d.c4) inc(st, "zc4Kills");
      st.zkillsT ||= {}; inc(st.zkillsT, d.type || "walker"); addXp(acc, d.xp || 12, "zkill", news); break;
    case "zlimb": inc(st, "zlimbs", d.n || 1); break;
    case "zwave": inc(st, "zwaves"); addXp(acc, d.xp || 50, "zwave", news); break;
    case "zmeat": inc(st, "zmeat"); break;
    case "zbar": inc(st, "zbars"); break;
    case "healOther": inc(st, "healOther", d.n || 1); break;
    case "kick": inc(st, "kicks"); break;
    case "ffaWin": inc(st, "ffaWins"); st.ffaWinsM ||= {}; inc(st.ffaWinsM, d.mode || "?"); if (d.flawless) inc(st, "ggFlawless"); addXp(acc, X.round * 4, "ffaWin", news); break;
    case "matchWin": inc(st, "matchWins"); st.matchWinsM ||= {}; inc(st.matchWinsM, d.mode || "?"); break;
    case "giftSent": inc(st, "giftsSent"); break;
    case "giftGot": inc(st, "giftsGot"); break;
    case "buy": inc(st, "shopBuys", d.n || 1); break;
    case "parry": inc(st, "parries"); if (d.z) inc(st, "zparries"); break;
    case "deploy": inc(st, "deploys"); st.deploysK ||= {}; inc(st.deploysK, d.kind || "?"); break;
  }
  news.push(...refresh(acc, Z_EVENTS.has(ev) ? zChecks : combatChecks.get(ev === "headshot" ? "headshots" : ev)), ...require("./shop").contracts(acc));
  for (const n of news) if (n.type === "quest" && n.id && n.id.startsWith("c_")) addXp(acc, X.contract, "contract", news); // contrats terminés
  accounts.save(acc);
  return news;
}

const statOf = (acc, p) => S.getStat(acc.stats, p);

/** Vérifie les conditions de déblocage (mods et quêtes). */
function refresh(acc, checks) {
  if (!checks) ensure(acc);
  const news = [];
  // mods : conditions sur les statistiques (le zoom 1,5× se débloque arme par arme)
  for (const id of checks?.mods || Object.keys(S.MODS)) {
    const m = S.MODS[id];
    const targets = m.unlockBy ? Object.keys(m.unlockBy) : [null];
    for (const kind of targets) {
      const key = kind ? `${id}@${kind}` : id, cond = kind ? m.unlockBy[kind] : m.unlock;
      if (!cond || acc.unlocked.mods.includes(key)) continue;
      if (statOf(acc, cond.stat) >= cond.n) {
        acc.unlocked.mods.push(key); aMontrer(acc, "mod", key, "Mod débloqué en jouant"); news.push({ type: "mod", id: key, name: m.name + (kind ? ` (${S.def(kind).name})` : "") });
        if (kind && m.slot === "zoom") { acc.mods[kind] ||= {}; acc.mods[kind].zoom ||= id; } // équipé d'office (un seul mod possible ici)
      }
    }
  }
  // styles des skins possédés, débloqués par les éliminations faites avec ce skin (seuils : shared/styles.js)
  if (!checks) for (const base of acc.unlocked.skins.filter(x => !x.includes("~"))) for (const { id: style, name: label, kills: n } of KILL_STYLES) {
    const id = base + "~" + style; if (!acc.unlocked.skins.includes(id) && ((acc.stats.skinKills || {})[base] || 0) >= n) { acc.unlocked.skins.push(id); aMontrer(acc, "skin", id, `${n} éliminations avec ce skin`); news.push({ type: "quest", id: "style_" + id, name: `Style ${label} débloqué`, reward: { type: "skin", id, name: "style " + label } }); }
  }
  // quêtes
  for (const q of checks?.quests || PROG.quests || []) {
    if (acc.quests.includes(q.id)) continue;
    if (statOf(acc, q.stat) < q.n) continue;
    acc.quests.push(q.id);
    const r = q.reward || {};
    grant(acc, r, "Quête · " + q.name);
    news.push({ type: "quest", id: q.id, name: q.name, reward: r });
    addXp(acc, PASS.XP.quest[q.tier] || 300, "quest", news);
  }
  // quêtes de compétence de la semaine
  const W = weekState(acc);
  for (const q of W.quests) {
    if (acc.weekly.done.includes(q.id) || statOf(acc, q.stat) - (acc.weekly.base[q.id] ?? 0) < q.n) continue;
    acc.weekly.done.push(q.id); grant(acc, { type: "pts", n: q.pts });
    news.push({ type: "quest", id: q.id, name: `Quête hebdo : ${q.name}`, reward: { type: "pts", n: q.pts, name: `${q.pts} point${q.pts > 1 ? "s" : ""} de compétence` } });
    addXp(acc, PASS.XP.weekly[q.tier] || 500, "weekly", news);
    if (!acc.weekly.perfect && W.quests.every(x => acc.weekly.done.includes(x.id))) { acc.weekly.perfect = true; inc(acc.stats, "weekPerfect"); }
  }
  // quêtes du jour (moins rentables que celles de la semaine : de l'XP, et des pièces quand les 3 sont faites)
  const D = dailyState(acc);
  for (const q of D.quests) {
    if (acc.daily.done.includes(q.id) || statOf(acc, q.stat) - (acc.daily.base[q.id] ?? 0) < q.n) continue;
    const xp = DAILY.TIERS[q.tier].xp; acc.daily.done.push(q.id); inc(acc.stats, "dailyDone");
    news.push({ type: "daily", id: q.id, name: q.name, reward: { type: "xp", n: xp, name: `${xp} XP` } });
    addXp(acc, xp, "daily", news);
  }
  if (!acc.daily.bonus && D.quests.length && D.quests.every(q => acc.daily.done.includes(q.id))) {
    acc.daily.bonus = true; acc.coins = (acc.coins || 0) + DAILY.BONUS;
    news.push({ type: "daily", id: "d_bonus", name: "Les 3 quêtes du jour", reward: { type: "coins", n: DAILY.BONUS, name: `${DAILY.BONUS} pièces` } });
  }
  // défis de carte (bronze, argent, or : la bannière de la carte)
  if (!checks || checks.maps) for (const m of MAPCH.MAPS) {
    const had = acc.mapch[m.id] | 0, t = MAPCH.tierOf(acc.stats, m); if (t <= had) continue;
    acc.mapch[m.id] = t;
    for (let k = had; k < t; k++) {
      const T = MAPCH.TIERS[k], gold = k === 2;
      if (gold) grant(acc, { type: "banner", id: m.banner }, `Défi de carte en or · ${m.name}`);
      news.push({ type: "mapch", id: `m_${m.id}_${k}`, map: m.id, tier: T.id, name: `${m.name} — défi ${T.name.toLowerCase()}`, reward: gold ? { type: "banner", id: m.banner, name: `bannière ${m.name} + ${T.xp} XP` } : { type: "xp", n: T.xp, name: `${T.xp} XP` } });
      addXp(acc, T.xp, "mapch", news);
    }
  }
  // succès (et paliers de points de succès)
  checkAch(acc, checks ? checks.ach || [] : ACH.LIST, news);
  return news;
}
/** Succès : chacun rapporte de l'XP et des points ; les paliers de points donnent des objets de profil. */
function checkAch(acc, list, news) {
  let D = null, got = false;
  for (const a of list) {
    if (acc.ach[a.id]) continue;
    let v; // valeurs calculées (objets possédés, niveau du passe…) seulement si ce succès en a besoin
    if (ACH.DERIVED.has(a.stat)) { D ||= ACH.derived({ stats: acc.stats, unlocked: acc.unlocked, quests: acc.quests, passLvl: bestPassLvl(acc), mapch: acc.mapch }); v = D[a.stat]; } else v = statOf(acc, a.stat);
    if (v < a.n) continue;
    const T = ACH.TIERS[a.tier]; acc.ach[a.id] = Date.now(); got = true;
    news.push({ type: "ach", id: a.id, name: a.name, tier: a.tier, icon: a.icon, pts: T.pts, reward: { type: "xp", n: T.xp, name: `${T.xp} XP` } });
    addXp(acc, T.xp, "ach", news);
  }
  if (!got) return;
  const pts = ACH.pointsOf(acc.ach);
  for (const m of ACH.MILESTONES) if (pts >= m.pts && !acc.achMs.includes(m.pts)) {
    acc.achMs.push(m.pts); grant(acc, m.reward, `Succès · ${m.pts} points`);
    news.push({ type: "quest", id: "ach_ms_" + m.pts, name: `${m.pts} points de succès`, reward: m.reward });
  }
}
/** Saison ouverte en ce moment (null entre deux saisons) : ses quêtes et ses objets sont disponibles. */
const liveSeason = () => { const { id } = PASS.SEASON; return PASS.isLive(id) ? id : null; };
/** Jour en cours (minuit, heure de Paris) : les 3 quêtes et le point de départ de chaque compteur. */
function dailyState(acc) {
  const { day, nextMidnight } = require("./shop").parisDay();
  if (acc.daily.day !== day) acc.daily = { day, ids: DAILY.questsOf(day, liveSeason()).map(q => q.id), base: {}, done: [], rr: 0, bonus: false };
  const quests = acc.daily.ids.map(id => DAILY.BY_ID.get(id)).filter(Boolean);
  for (const q of quests) if (acc.daily.base[q.id] == null) acc.daily.base[q.id] = statOf(acc, q.stat);
  return { day, ends: nextMidnight, quests };
}
function dailyView(acc) {
  ensure(acc); const D = dailyState(acc);
  return { day: D.day, ends: D.ends, rr: acc.daily.rr | 0, bonus: !!acc.daily.bonus, bonusN: DAILY.BONUS, quests: D.quests.map(q => ({ id: q.id, tier: q.tier, name: q.name, desc: q.desc, n: q.n, xp: DAILY.TIERS[q.tier].xp, have: Math.max(0, Math.min(q.n, statOf(acc, q.stat) - acc.daily.base[q.id])), done: acc.daily.done.includes(q.id) })) };
}
/** Changer une quête du jour (une fois par jour) : renvoie null ou le message d'erreur. */
function rerollDaily(acc, idx) {
  ensure(acc); const D = dailyState(acc); idx = Number(idx) | 0;
  if (acc.daily.rr >= 1) return "Tu as déjà changé une quête aujourd'hui.";
  const q = D.quests[idx]; if (!q) return "Quête introuvable.";
  if (acc.daily.done.includes(q.id)) return "Cette quête est déjà terminée.";
  let salt = 0; for (const c of String(acc.id)) salt = (salt * 31 + c.charCodeAt(0)) >>> 0;
  const r = DAILY.rerollOf(D.day, acc.daily.ids, idx, salt % 997); if (!r) return "Aucune autre quête disponible.";
  acc.daily.ids[idx] = r.id; delete acc.daily.base[q.id]; acc.daily.base[r.id] = statOf(acc, r.stat); acc.daily.rr = 1; accounts.save(acc); return null;
}
/** Fin d'une partie de Décharge : record, niveau suivant débloqué (un seul à la fois), XP de la première victoire,
 *  récompenses du niveau 5. Un joueur emmené plus loin par son groupe ne débloque que le niveau qu'il devait faire. */
function dchFinish(acc, { city, ultimate, lvl, won, score, waves, extra, mut, wk }) {
  const news = [], res = { news, newBest: false, prev: 0, first: false, again: false, xp: 0, rewards: [], next: 0, unlockedInf: false, waveBest: false, shards: 0, extraUnlocked: false };
  if (!acc) return res;
  ensure(acc);
  const d = acc.decharge ||= { done: 0, best: {}, infWave: 0, clears: {} }; d.best ||= {}; d.clears ||= {}; d.xdone ||= []; d.meta ||= {};
  const key = city ? (ultimate?"ultimateCity":"city") : ultimate ? "ultimate" : DCH.keyOf({ lvl, extra, mut: !!mut, wk });
  res.prev = d.best[key] || 0;
  if (score > res.prev) { d.best[key] = score; res.newBest = true; }
  if(city || ultimate){
    const field=key+"Wave";
    if(waves>(d[field]||0)){ d[field]=waves;res.waveBest=true; }
  }
  else if (!lvl && extra) { if (waves > (d.xinfWave || 0)) { d.xinfWave = waves; res.waveBest = true; } }
  else if (!lvl) { if (waves > (d.infWave || 0)) { d.infWave = waves; res.waveBest = true; } acc.stats.zinfBest = Math.max(acc.stats.zinfBest || 0, waves); }
  // éclats 💠 (améliorations permanentes de l'Atelier) : à chaque partie
  res.shards = DCH.shardsOf({ lvl, won, waves, extra, mut }); d.shards = (d.shards || 0) + res.shards;
  if (mut && won) { // mutation de la semaine : l'XP se gagne une fois par rotation (à nouveau la semaine suivante)
    inc(acc.stats, "zmuts");
    if (d.mutWk !== wk) { d.mutWk = wk; res.first = true; res.xp = DCH.MUT_XP; addXp(acc, res.xp, "zmut", news); } else res.again = true;
  } else if (extra && won) { // niveau Extra : XP à la 1re victoire (moins qu'un niveau terminé la 1re fois)
    inc(acc.stats, "zextras");
    if (!d.xdone.includes(lvl)) { d.xdone.push(lvl); res.first = true; res.xp = Math.round(DCH.LEVELS[lvl - 1].xp * DCH.EXTRA_XP); addXp(acc, res.xp, "zextra", news); } else res.again = true;
    acc.stats.zextraDone = d.xdone.length;
  } else if (lvl && won) {
    d.clears[key] = (d.clears[key] || 0) + 1; inc(acc.stats, "zlevels");
    const cur = (d.done | 0) + 1; // le niveau que ce joueur devait faire
    if (lvl >= cur && cur <= DCH.NLEVELS) {
      d.done = cur; res.first = true; res.xp = DCH.LEVELS[cur - 1].xp; res.next = Math.min(DCH.NLEVELS, cur + 1); res.extraUnlocked = true;
      addXp(acc, res.xp, "zclear", news);
      if (cur === DCH.INF_UNLOCK) res.unlockedInf = true;
      const rew = cur === 5 ? DCH.REWARDS : cur === 6 ? DCH.NIGHTMARE_REWARDS : [];
      for (const r of rew) if (grant(acc, r, cur === 6 ? "Décharge · niveau Cauchemar" : "Décharge · niveau 5")) { res.rewards.push(r); news.push({ type: "dch", id: "dch_" + r.id, name: cur === 6 ? "Cauchemar terminé" : "Niveau 5 terminé", reward: { type: r.type, id: r.id, name: r.name } }); }
    } else res.again = true;
  }
  acc.stats.zdone = d.done | 0;
  news.push(...refresh(acc));
  accounts.save(acc);
  return res;
}

/** Semaine en cours (lundi minuit, heure de Paris) : quêtes et point de départ de chaque compteur. */
const WEEK0 = require("./shop").parisDay(Date.UTC(2026, 11, 21, 12)).day; // lundi 21 décembre 2026
function weekNow() { const shop = require("./shop"), { day } = shop.parisDay(); const wk = Math.floor((day - WEEK0) / 7); return { wk, ends: shop.midnight(WEEK0 + (wk + 1) * 7) }; }
let currentWeek;
function weekState(acc) {
  const { wk, ends } = weekNow();
  const season = liveSeason(); if (currentWeek?.wk !== wk || currentWeek.season !== season) currentWeek = { wk, season, quests: WEEKLY.questsOf(wk, season) };
  const quests = currentWeek.quests;
  if (acc.weekly.wk !== wk) acc.weekly = { wk, base: {}, done: [] };
  for (const q of quests) if (acc.weekly.base[q.id] == null) acc.weekly.base[q.id] = statOf(acc, q.stat);
  return { wk, ends, quests };
}
function weeklyView(acc) {
  ensure(acc); const W = weekState(acc);
  return { wk: W.wk, ends: W.ends, quests: W.quests.map(q => ({ id: q.id, tier: q.tier, name: q.name, desc: q.desc, n: q.n, pts: q.pts, xp: PASS.XP.weekly[q.tier], have: Math.max(0, Math.min(q.n, statOf(acc, q.stat) - acc.weekly.base[q.id])), done: acc.weekly.done.includes(q.id) })) };
}
/** best : meilleur niveau toutes saisons ; hist : saisons passées, de la plus récente à la plus ancienne. */
function passView(acc) {
  ensure(acc); const L = PASS.levelOf(acc.pass.xp), hist = [];
  for (const S of PASS.SEASONS) { const h = acc.passHist[S.id]; if (h && S.id < acc.pass.s) hist.unshift({ s: S.id, name: S.name, title: S.title, xp: h.xp, lvl: h.lvl }); }
  return { season: acc.pass.s, xp: acc.pass.xp, ...L, best: bestPassLvl(acc), hist };
}
function skillsView(acc) { ensure(acc); return { pts: acc.skills.pts, levels: acc.skills.levels, earned: acc.skills.earned }; }
/** Arbre de compétences : ajoute un rang (null si ok, sinon le message d'erreur). */
function raiseSkill(acc, id) {
  ensure(acc); const err = SK.canRaise(acc.skills.levels, id, acc.skills.pts); if (err) return err;
  acc.skills.levels[id] = (acc.skills.levels[id] | 0) + 1; acc.skills.pts -= SK.BY_ID[id].cost; accounts.save(acc); return null;
}
/** Réinitialisation gratuite : tous les points reviennent. */
function resetSkills(acc) { ensure(acc); acc.skills.pts += SK.spent(acc.skills.levels); acc.skills.levels = {}; accounts.save(acc); }

/** Données envoyées au joueur (menus skins, mods, quêtes). */
function publicData(acc) {
  ensure(acc);
  return { piaule: acc.piaule ? { t: acc.piaule.t, n: acc.piaule.o?.length || 0 } : null, stats: acc.stats, unlocked: acc.unlocked, mods: acc.mods, quests: acc.quests, skin: acc.skin, bag: acc.bag || "none", coat: acc.coat || "none", coins: acc.coins || 0, contracts: require("./shop").contractView(acc), unlockedAt: acc.unlockedAt || {}, emoteSet: acc.emoteSet || null, banner: acc.banner, tag: acc.tag, bio: acc.bio || "", pfp: acc.pfp || "",
    loading: acc.loading || "default", emotePicks: acc.emotePicks || 0, pass: passView(acc), cochons: cochonsView(acc), aVoir: acc.aVoir, weekly: weeklyView(acc), skills: skillsView(acc), heist: acc.heist || { stars: 0, lieux: {}, inf: { level: 0, score: 0 } }, decharge: acc.decharge || { done: 0, best: {}, infWave: 0 }, dchMut: mutView(acc),
    minuit: acc.minuit || {}, daily: dailyView(acc), ach: acc.ach, achMs: acc.achMs, mapch: acc.mapch, killfx: acc.killfx || "none", trail: acc.trail || "none", pose: acc.pose || "none" };
}

/** Mutation de la semaine : laquelle, jusqu'à quand, déjà gagnée dans cette rotation ? */
function mutView(acc) { const W = weekNow(), m = DCH.mutationOf(W.wk); return { wk: W.wk, ends: W.ends, id: m.id, won: (acc?.decharge?.mutWk ?? -1) === W.wk }; }
/** Équipe / retire un mod pour une arme (seulement s'il est débloqué et compatible). */
function equipMod(acc, weapon, slot, modId) {
  ensure(acc);
  if (!S.def(weapon)) return "Arme inconnue.";
  if (!S.DATA.modSlots[slot]) return "Emplacement inconnu.";
  acc.mods[weapon] ||= {};
  if (!modId) { delete acc.mods[weapon][slot]; accounts.save(acc); return null; }
  const m = S.MODS[modId];
  if (!m || m.slot !== slot) return "Ce mod ne va pas sur cet emplacement.";
  if (!S.compatible(modId, weapon)) return "Mod incompatible avec cette arme.";
  if (!S.isUnlocked(acc.unlocked.mods, modId, weapon)) return "Mod verrouillé.";
  acc.mods[weapon][slot] = modId; accounts.save(acc);
  return null;
}

/** Emote utilisable par ce joueur ? (les emotes de quête doivent être débloquées) */
const canEmote = (acc, id) => !QUEST_EMOTES.has(id) || !!acc?.unlocked?.emotes?.includes(id);

/** Profil public (vu par les autres joueurs). */
function profileOf(acc) { ensure(acc); const st = acc.stats || {}; return { id: acc.id, name: acc.name, banner: acc.banner, tag: acc.tag, bio: acc.bio || "", pfp: acc.pfp || "", skin: acc.skin, stats: { kills: st.kills || 0, games: st.games || 0, headshots: st.headshots || 0, bestStreak: st.bestStreak || 0 }, quests: (acc.quests || []).length, ach: Object.keys(acc.ach || {}).length, achPts: ACH.pointsOf(acc.ach) }; }
/** Atelier de la Décharge : achète le rang suivant d'une amélioration permanente avec les éclats. Renvoie une erreur ou null. */
function buyMeta(acc, id) {
  ensure(acc); const M = DCH.META_BY_ID[id]; if (!M) return "Amélioration inconnue.";
  const d = acc.decharge ||= { done: 0, best: {}, infWave: 0, clears: {} }; d.meta ||= {};
  const r = d.meta[id] | 0; if (r >= M.cost.length) return "Déjà au maximum.";
  const cost = M.cost[r]; if ((d.shards || 0) < cost) return `Il te faut ${cost} éclats 💠.`;
  d.shards -= cost; d.meta[id] = r + 1; accounts.save(acc); return null;
}
module.exports = { vuesRecompenses,  profileOf, PROFILE, PROG, ensure, record, refresh, publicData, equipMod, canEmote, passView, cochonsView, weeklyView, skillsView, raiseSkill, resetSkills, takeXpPops, grant, dchFinish, buyMeta, weekNow, rerollDaily, dailyView };
