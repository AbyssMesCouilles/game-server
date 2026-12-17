// Progression des joueurs : statistiques cumulées (toutes parties confondues), déblocage des mods,
// quêtes et récompenses (skins, emotes). Tout est enregistré avec le compte.
const fs = require("fs");
const path = require("path");
const S = require("../shared/stats");
const accounts = require("./accounts");

const BAGS = require("../shared/backpacks.json"), COATS = require("../shared/coats.json"), PROFILE = require("../shared/profile.json");
let PROG = { skins: [], emotes: [], quests: [] };
try { PROG = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "shared", "progression.json"), "utf8")); } catch { /* fichier ajouté plus tard */ }
const BASE_EMOTES = (PROG.emotes || []).filter(e => !e.quest).map(e => e.id);
const QUEST_EMOTES = new Set((PROG.emotes || []).filter(e => e.quest).map(e => e.id));
const BOOM = new Set(["rpg", "grenade", "chicken", "explosion", "flamethrower"]);

/** Complète un compte avec les champs de progression (comptes créés avant cette mise à jour). */
function ensure(acc) {
  acc.stats ||= {};
  acc.unlocked ||= { skins: [], emotes: [], mods: [], bags: [], coats: [] };
  for (const k of ["skins", "emotes", "mods", "bags", "coats", "banners", "tags"]) acc.unlocked[k] ||= [];
  for (const b of PROFILE.banners) if (b.free && !acc.unlocked.banners.includes(b.id)) acc.unlocked.banners.push(b.id);
  for (const t of PROFILE.tags) if (t.free && !acc.unlocked.tags.includes(t.id)) acc.unlocked.tags.push(t.id);
  acc.banner ||= "nuit"; acc.tag ??= "noob"; acc.bio ??= "";
  for (const c of COATS) if (c.free && !acc.unlocked.coats.includes(c.id)) acc.unlocked.coats.push(c.id);
  acc.coat ||= "none";
  for (const b of BAGS) if (b.free && !acc.unlocked.bags.includes(b.id)) acc.unlocked.bags.push(b.id); // sacs gratuits
  acc.bag ||= "none";
  for (const free of ["default", "mannequin", "louis", "louis_chantier", "louis_pixlow", "louis_burger"]) if (!acc.unlocked.skins.includes(free)) acc.unlocked.skins.push(free); // deux skins gratuits
  for (const e of BASE_EMOTES) if (!acc.unlocked.emotes.includes(e)) acc.unlocked.emotes.push(e);
  if (Array.isArray(acc.skins)) { for (const s of acc.skins) if (!acc.unlocked.skins.includes(s)) acc.unlocked.skins.push(s); delete acc.skins; }
  acc.mods ||= {};
  acc.quests ||= [];
  acc.skin ||= "default";
  return acc;
}

const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

/** Enregistre un évènement de jeu et renvoie la liste des nouveautés débloquées. */
function record(acc, ev, d = {}) {
  if (!acc) return [];
  ensure(acc); const st = acc.stats;
  switch (ev) {
    case "kill": {
      inc(st, "kills");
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
    case "death": inc(st, "deaths"); break;
    case "headshot": inc(st, "headshots"); break;
    case "damage": inc(st, "damage", Math.round(d.amount || 0)); break;
    case "heal": inc(st, "heals"); if (d.kind) { st.healsW ||= {}; inc(st.healsW, d.kind); } if (d.shield) inc(st, "shieldGained", d.shield); break;
    case "jetpack": inc(st, "jetpacks"); break;
    case "game": inc(st, "games"); st.maps ||= {}; st.maps[d.map] = 1; st.mapsCount = Object.keys(st.maps).length; break;
    case "slide": inc(st, "slides"); break;
    case "climb": inc(st, "climbs"); break;
    case "emote": inc(st, "emotes"); break;
    case "barrel": inc(st, "barrels"); break;
    case "mods": st.modsUsed ||= {}; for (const m of d.mods || []) st.modsUsed[m] = 1; st.modsCount = Object.keys(st.modsUsed).length; break;
  }
  const news = refresh(acc).concat(require("./shop").contracts(acc));
  accounts.save(acc);
  return news;
}

const statOf = (acc, p) => S.getStat(acc.stats, p);

/** Vérifie les conditions de déblocage (mods et quêtes). */
function refresh(acc) {
  ensure(acc); const news = [];
  // mods : conditions sur les statistiques (le zoom 1,5× se débloque arme par arme)
  for (const id in S.MODS) {
    const m = S.MODS[id];
    const targets = m.unlockBy ? Object.keys(m.unlockBy) : [null];
    for (const kind of targets) {
      const key = kind ? `${id}@${kind}` : id, cond = kind ? m.unlockBy[kind] : m.unlock;
      if (!cond || acc.unlocked.mods.includes(key)) continue;
      if (statOf(acc, cond.stat) >= cond.n) {
        acc.unlocked.mods.push(key); news.push({ type: "mod", id: key, name: m.name + (kind ? ` (${S.def(kind).name})` : "") });
        if (kind && m.slot === "zoom") { acc.mods[kind] ||= {}; acc.mods[kind].zoom ||= id; } // équipé d'office (un seul mod possible ici)
      }
    }
  }
  // variantes de style des skins possédés : 10 / 25 / 50 éliminations avec ce skin
  for (const base of acc.unlocked.skins.filter(x => !x.includes("~"))) for (const [style, n] of [["ombre", 10], ["neon", 25], ["or", 50]]) {
    const id = base + "~" + style; if (!acc.unlocked.skins.includes(id) && ((acc.stats.skinKills || {})[base] || 0) >= n) { acc.unlocked.skins.push(id); news.push({ type: "quest", id: "style_" + id, name: `Variante ${style === "or" ? "Or" : style === "neon" ? "Néon" : "Ombre"} débloquée`, reward: { type: "skin", id, name: "variante " + style } }); }
  }
  // quêtes
  for (const q of PROG.quests || []) {
    if (acc.quests.includes(q.id)) continue;
    if (statOf(acc, q.stat) < q.n) continue;
    acc.quests.push(q.id);
    const r = q.reward || {};
    if (r.type === "skin" && !acc.unlocked.skins.includes(r.id)) acc.unlocked.skins.push(r.id);
    if (r.type === "emote" && !acc.unlocked.emotes.includes(r.id)) acc.unlocked.emotes.push(r.id);
    if (r.type === "mod" && !acc.unlocked.mods.includes(r.id)) acc.unlocked.mods.push(r.id);
    if (r.type === "bag" && !acc.unlocked.bags.includes(r.id)) acc.unlocked.bags.push(r.id);
    if (r.type === "coat" && !acc.unlocked.coats.includes(r.id)) acc.unlocked.coats.push(r.id);
    if (r.type === "banner" && !acc.unlocked.banners.includes(r.id)) acc.unlocked.banners.push(r.id);
    if (r.type === "tag" && !acc.unlocked.tags.includes(r.id)) acc.unlocked.tags.push(r.id);
    news.push({ type: "quest", id: q.id, name: q.name, reward: r });
    if (r.type && r.id) (acc.unlockedAt ||= {})[({ skin: "skins", emote: "emotes", mod: "mods", bag: "bags", coat: "coats", banner: "banners", tag: "tags" })[r.type] + ":" + r.id] = Date.now();
  }
  return news;
}

/** Données envoyées au joueur (menus skins, mods, quêtes). */
function publicData(acc) {
  ensure(acc);
  return { stats: acc.stats, unlocked: acc.unlocked, mods: acc.mods, quests: acc.quests, skin: acc.skin, bag: acc.bag || "none", coat: acc.coat || "none", coins: acc.coins || 0, contracts: require("./shop").contractView(acc), unlockedAt: acc.unlockedAt || {}, emoteSet: acc.emoteSet || null, banner: acc.banner, tag: acc.tag, bio: acc.bio || "", pfp: acc.pfp || "" };
}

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
function profileOf(acc) { ensure(acc); const st = acc.stats || {}; return { id: acc.id, name: acc.name, banner: acc.banner, tag: acc.tag, bio: acc.bio || "", pfp: acc.pfp || "", skin: acc.skin, stats: { kills: st.kills || 0, games: st.games || 0, headshots: st.headshots || 0, bestStreak: st.bestStreak || 0 }, quests: (acc.quests || []).length }; }
module.exports = { profileOf, PROFILE, PROG, ensure, record, refresh, publicData, equipMod, canEmote };
