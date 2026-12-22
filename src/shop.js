// Boutique : rotation quotidienne (minuit, heure de Paris), achats en pièces, contrats répétables qui rapportent des pièces.
const SHOP = require("../shared/shop.json");
const ITEMS = SHOP.items, WEEKLY = SHOP.weekly || [], BY_ID = new Map([...ITEMS, ...WEEKLY].map(i => [i.id, i]));
const DAY = 86400000;
// Les changements d'heure à Paris se font à l'heure UTC pleine.
const parisClock = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", timeZoneName: "shortOffset" });
let cachedHour, cachedOffset;
/** Numéro du jour à Paris et heure du prochain minuit (ms). */
function parisDay(now = Date.now()) {
  const hour = Math.floor(now / 3600000);
  if (cachedHour !== hour) {
    cachedOffset = (parisClock.format(now).includes("GMT+2") ? 2 : 1) * 3600000;
    cachedHour = hour;
  }
  const off = cachedOffset;
  const day = Math.floor((now + off) / DAY); return { day, nextMidnight: (day + 1) * DAY - off, off };
}
const WEEK_ANCHOR = parisDay(Date.UTC(2026, 11, 16, 23, 30)).day;
const hash = (a, b) => { let h = 2166136261 ^ a; h = Math.imul(h ^ b, 16777619); h ^= h >>> 13; h = Math.imul(h, 2246822507); return (h ^ (h >>> 16)) >>> 0; };
// emplacements : [type, durée en jours] — les skins restent 2 à 3 jours, le reste change chaque jour
const SLOTS = [["skin", 3], ["skin", 2], ["skin", 1], ["bag", 1], ["bag", 2], ["emote", 1], ["emote", 2], ["coat", 2], ["coat", 1], ["banner", 2], ["banner", 1], ["tag", 1], ["tag", 1], ["loading", 2]];
function rotation(now = Date.now()) {
  const { day, off } = parisDay(now), used = new Set(), out = [];
  SLOTS.forEach(([type, dur], i) => {
    const pool = ITEMS.filter(x => x.type === type && !used.has(x.id)); if (!pool.length) return;
    const block = Math.floor((day + i) / dur), it = pool[hash(block, i * 97 + dur) % pool.length]; used.add(it.id);
    out.push({ ...it, ends: ((block + 1) * dur - i) * DAY - off });
  });
  // spéciales de la semaine : chères, elles restent 7 jours (semaines comptées à partir du 17 décembre 2026)
  const W0 = WEEK_ANCHOR, wk = Math.floor((day - W0) / 7), wEnds = (W0 + (wk + 1) * 7) * DAY - off;
  for (let k = 0; k < Math.min(3, WEEKLY.length); k++) {
    const slot = wk * 3 + k, it = WEEKLY[slot % WEEKLY.length];
    out.push({ ...it, weekly: true, debut: !!it.debut && slot < WEEKLY.length, ends: wEnds });
  }
  return out;
}
const statOf = (acc, path) => path.split(".").reduce((o, k) => (o == null ? 0 : o[k]), acc.stats || {}) || 0;
/** Contrats répétables : progression depuis le dernier palier ; terminé → pièces et on recommence. */
function contracts(acc) {
  acc.contracts ||= {}; const news = [];
  for (const c of SHOP.contracts) {
    const v = statOf(acc, c.stat); if (acc.contracts[c.id] == null) acc.contracts[c.id] = v;
    if (v - acc.contracts[c.id] >= c.n) { acc.coins = (acc.coins || 0) + c.coins; acc.contracts[c.id] = v; news.push({ type: "quest", id: c.id, name: `Contrat terminé : ${c.name}`, reward: { type: "coins", n: c.coins, name: `${c.coins} pièces` } }); }
  }
  return news;
}
function contractView(acc) { acc.contracts ||= {}; return SHOP.contracts.map(c => ({ ...c, have: Math.min(c.n, statOf(acc, c.stat) - (acc.contracts[c.id] ?? statOf(acc, c.stat))) })); }
function buy(acc, id, now = Date.now()) {
  const it = rotation(now).find(x => x.id === id); if (!it) return "Cet objet n'est plus en boutique.";
  const list = { skin: "skins", bag: "bags", emote: "emotes", coat: "coats", banner: "banners", tag: "tags", loading: "loadings" }[it.type]; acc.unlocked[list] ||= [];
  if (acc.unlocked[list].includes(id)) return "Tu possèdes déjà cet objet.";
  if ((acc.coins || 0) < it.price) return "Pas assez de pièces.";
  acc.coins -= it.price; acc.unlocked[list].push(id); (acc.unlockedAt ||= {})[list + ":" + id] = Date.now(); return null;
}
module.exports = { rotation, contracts, contractView, buy, parisDay, BY_ID };
