// Boutique : rotation quotidienne (minuit, heure de Paris), achats en pièces, contrats répétables qui rapportent des pièces.
const SHOP = require("../shared/shop.json");
const PASS = require("../shared/pass");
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
  const day = Math.floor((now + off) / DAY); return { day, nextMidnight: midnight(day + 1), off };
}
const midnights = new Map();
/** Instant du minuit de Paris qui ouvre le jour `day`, juste aussi après un changement d'heure. */
function midnight(day) {
  let t = midnights.get(day); if (t) return t;
  t = day * DAY - 3600000; if (parisClock.format(t).includes("GMT+2")) t -= 3600000;
  if (midnights.size > 500) midnights.clear();
  midnights.set(day, t); return t;
}
const WEEK_ANCHOR = parisDay(Date.UTC(2026, 11, 16, 23, 30)).day;
const hash = (a, b) => { let h = 2166136261 ^ a; h = Math.imul(h ^ b, 16777619); h ^= h >>> 13; h = Math.imul(h, 2246822507); return (h ^ (h >>> 16)) >>> 0; };
// emplacements : [type, durée en jours] — les skins restent 2 à 3 jours, le reste change chaque jour
const SLOTS = [["skin", 3], ["skin", 2], ["skin", 1], ["bag", 1], ["bag", 2], ["emote", 1], ["emote", 2], ["coat", 2], ["coat", 1], ["banner", 2], ["banner", 1], ["tag", 1], ["tag", 1], ["loading", 2], ["killfx", 2], ["trail", 2]];
// objets de saison (champ « season » dans shop.json) : en boutique seulement pendant leur saison, dans des emplacements à eux.
// Ils défilent à tour de rôle (jamais au hasard) : un skin pendant 2 jours, plus 3 autres objets chaque jour.
const NEW_DAYS = 14; // étiquette « Nouveau » au début de la saison
// deuxième vague : [type, nombre à la fois, durée en jours]
const WAVE_SLOTS = [["skin", 1, 2], ["bag", 2, 1], ["coat", 2, 1], ["banner", 1, 1], ["tag", 1, 1], ["loading", 1, 2], ["emote", 1, 1], ["pose", 1, 1], ["killfx", 1, 1], ["trail", 1, 1]];
// troisième vague (« wave: 3 ») : sortie le 31 décembre 2026 à minuit, heure de Paris. Elle a ses emplacements à elle, comptés à partir
// de ce jour-là : la vitrine d'ouverture suit l'ordre de shop.json, et les tirages des deux premières vagues ne bougent pas.
const WAVE3_DAY = parisDay(Date.UTC(2026, 11, 31, 12)).day, WAVE3_START = midnight(WAVE3_DAY);
const WAVE3_SLOTS = [["skin", 2, 2], ["emote", 1, 1], ["bag", 1, 1], ["coat", 1, 1], ["pose", 1, 1], ["killfx", 1, 1], ["trail", 1, 1], ["banner", 1, 1], ["tag", 1, 1], ["loading", 1, 2]];
// Les idées choisies par le joueur (« idee » dans shop.json) : toutes en vente en même temps, tous les jours, sans toucher aux autres tirages.
const IDEES = ITEMS.filter(x => x.idee), IDEES_NEUVES = Date.UTC(2027, 0, 16, 23); // étiquette « Nouveau » jusqu'à cette date
function seasonItems(now, day) {
  const S = PASS.seasonAt(now); if (!PASS.isLive(S.id, now)) return [];
  const list = ITEMS.filter(x => x.season === S.id && !x.wave), skins = list.filter(x => x.type === "skin"), rest = list.filter(x => x.type !== "skin"), out = [];
  const fresh = now < S.start + NEW_DAYS * DAY, add = (it, end) => out.push({ ...it, debut: fresh, ends: Math.min(S.end, midnight(end)) });
  // troisième vague : en tête de liste, avec une étiquette « Nouveau » datée de sa sortie
  if (now >= WAVE3_START) {
    const d = day - WAVE3_DAY, neuf = now < WAVE3_START + NEW_DAYS * DAY;
    for (const [type, count, dur] of WAVE3_SLOTS) {
      const pool = ITEMS.filter(x => x.wave === 3 && x.season === S.id && x.type === type), b = Math.floor(d / dur);
      for (let k = 0; k < Math.min(count, pool.length); k++) out.push({ ...pool[(b * count + k) % pool.length], debut: neuf, ends: Math.min(S.end, midnight(WAVE3_DAY + (b + 1) * dur)) });
    }
  }
  const block = Math.floor(day / 2); if (skins.length) add(skins[block % skins.length], (block + 1) * 2);
  for (let k = 0; k < Math.min(3, rest.length); k++) add(rest[(day * 3 + k) % rest.length], day + 1);
  // deuxième vague (champ « wave ») : ses propres emplacements, chaque type défile à son tour, sans toucher aux autres tirages
  for (const [type, count, dur] of WAVE_SLOTS) {
    const pool = ITEMS.filter(x => x.wave && x.wave !== 3 && x.season === S.id && x.type === type), b = Math.floor(day / dur);
    for (let k = 0; k < Math.min(count, pool.length); k++) add(pool[(b * count + k) % pool.length], (b + 1) * dur);
  }
  return out;
}
// Emplacements du jour. Un objet garde sa place jusqu'à la date annoncée : on déroule donc les jours dans l'ordre,
// et seuls les emplacements qui se libèrent tirent un nouvel objet (jamais un identifiant déjà en vitrine).
const SLOTS_DAY0 = WEEK_ANCHOR - 30;
let slotsDay = null, slotsNow = [];
function slotsOf(day) {
  if (slotsDay === day) return slotsNow;
  let d = slotsDay != null && slotsDay < day ? slotsDay + 1 : Math.min(SLOTS_DAY0, day), cur = d === slotsDay + 1 && slotsDay != null ? slotsNow : [];
  for (; d <= day; d++) {
    const next = SLOTS.map(([, dur], i) => cur[i]?.block === Math.floor((d + i) / dur) ? cur[i] : null), used = new Set(next.filter(Boolean).map(s => s.it.id));
    SLOTS.forEach(([type, dur], i) => {
      if (next[i]) return;
      const pool = ITEMS.filter(x => x.type === type && x.season == null && !x.idee && !used.has(x.id)); if (!pool.length) return;
      const block = Math.floor((d + i) / dur), it = pool[hash(block, i * 97 + dur) % pool.length]; used.add(it.id);
      next[i] = { block, it, end: (block + 1) * dur - i };
    });
    cur = next;
  }
  slotsDay = day; return slotsNow = cur;
}
function rotation(now = Date.now()) {
  const { day } = parisDay(now), out = seasonItems(now, day);
  for (const it of IDEES) out.push({ ...it, debut: now < IDEES_NEUVES, ends: midnight(day + 7) });
  for (const s of slotsOf(day)) if (s) out.push({ ...s.it, ends: midnight(s.end) });
  // spéciales de la semaine : chères, elles restent 7 jours (semaines comptées à partir du 17 décembre 2026)
  const W0 = WEEK_ANCHOR, wk = Math.floor((day - W0) / 7), wEnds = midnight(W0 + (wk + 1) * 7);
  for (let k = 0; k < Math.min(3, WEEKLY.length); k++) {
    const slot = wk * 3 + k, it = WEEKLY[slot % WEEKLY.length];
    out.push({ ...it, weekly: true, debut: !!it.debut && slot < WEEKLY.length, ends: wEnds });
  }
  return out;
}
const statOf = (acc, path) => path.split(".").reduce((o, k) => (o == null ? 0 : o[k]), acc.stats || {}) || 0;
const LIST_OF = { skin: "skins", bag: "bags", emote: "emotes", coat: "coats", banner: "banners", tag: "tags", loading: "loadings", killfx: "killfx", trail: "trails", pose: "poses" };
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
// ---------- Lots : plusieurs objets à prix réduit (on ne paie que ceux qu'on n'a pas) ----------
const BUNDLES = SHOP.bundles || [];
const ownsItem = (acc, it) => !!acc.unlocked?.[LIST_OF[it.type]]?.includes(it.id);
/** Lots du moment : celui de la saison, l'édition limitée tant qu'elle dure, plus deux lots qui changent chaque semaine. */
function bundles(now = Date.now()) {
  const { day } = parisDay(now), W0 = WEEK_ANCHOR, wk = Math.floor((day - W0) / 7), wEnds = midnight(W0 + (wk + 1) * 7);
  const lim = BUNDLES.filter(b => !b.wave).filter(b => b.season != null ? PASS.isLive(b.season, now) : b.until && now < b.until).sort((x, y) => (y.season != null) - (x.season != null)), reg = BUNDLES.filter(b => !b.until && b.season == null);
  const out = lim.map(b => ({ ...b, ends: b.until || PASS.byId(b.season).end, limited: true }));
  // lots de la deuxième vague : un à la fois, trois jours chacun
  // lots de la troisième vague : un à la fois eux aussi, trois jours chacun, à partir de sa sortie
  const neufs = now >= WAVE3_START ? BUNDLES.filter(b => b.wave === 3 && PASS.isLive(b.season, now)) : [], tour = Math.floor((day - WAVE3_DAY) / 3);
  if (neufs.length) { const b = neufs[tour % neufs.length]; out.push({ ...b, ends: Math.min(PASS.byId(b.season).end, midnight(WAVE3_DAY + (tour + 1) * 3)), limited: true }); }
  const waves = BUNDLES.filter(b => b.wave && b.wave !== 3 && PASS.isLive(b.season, now)), turn = Math.floor(day / 3);
  if (waves.length) { const b = waves[turn % waves.length]; out.push({ ...b, ends: Math.min(PASS.byId(b.season).end, midnight((turn + 1) * 3)), limited: true }); }
  for (let k = 0; k < Math.min(2, reg.length); k++) out.push({ ...reg[(wk * 2 + k) % reg.length], ends: wEnds });
  return out.map(b => ({ ...b, items: b.items.map(k => { const [type, id] = k.split(":"); return ITEMS.find(x => x.type === type && x.id === id); }).filter(Boolean).map(it => ({ id: it.id, type: it.type, name: it.name, price: it.price, rar: it.rar })) }));
}
/** Prix d'un lot pour ce joueur (réduction appliquée aux objets qui lui manquent). */
function bundlePrice(acc, b) {
  const missing = b.items.filter(it => !ownsItem(acc, it)), full = missing.reduce((s, it) => s + it.price, 0);
  return { missing, full, price: Math.round(full * (1 - b.off) / 10) * 10 };
}
/** Ce qui peut s'acheter maintenant : un objet de la boutique du jour ou un lot du moment. */
function offerOf(id, now = Date.now()) {
  const b = bundles(now).find(x => x.id === id); if (b) return { bundle: b };
  const it = rotation(now).find(x => x.id === id); return it ? { item: it } : null;
}
/** Donne les objets à acc (sans rien débiter) et renvoie leurs noms. */
function give(acc, items) {
  const names = [];
  for (const it of items) { const list = LIST_OF[it.type]; acc.unlocked[list] ||= []; if (acc.unlocked[list].includes(it.id)) continue; acc.unlocked[list].push(it.id); (acc.unlockedAt ||= {})[list + ":" + it.id] = Date.now(); names.push(it.name); }
  return names;
}
function buyBundle(acc, id, now = Date.now()) {
  const o = offerOf(id, now); if (!o?.bundle) return { err: "Ce lot n'est plus en boutique." };
  const P = bundlePrice(acc, o.bundle); if (!P.missing.length) return { err: "Tu possèdes déjà tout ce lot." };
  if ((acc.coins || 0) < P.price) return { err: "Pas assez de pièces." };
  acc.coins -= P.price; return { names: give(acc, P.missing), n: P.missing.length };
}
// ---------- Cadeaux : un objet (ou un lot) de la boutique offert à un ami ----------
const GIFTS_PER_DAY = 5;
function giftsLeft(acc, now = Date.now()) { const { day } = parisDay(now); return acc.giftDay === day ? Math.max(0, GIFTS_PER_DAY - (acc.giftN | 0)) : GIFTS_PER_DAY; }
/** from offre id à to : { names, price } ou { err }. Les deux comptes doivent être amis. */
function gift(from, to, id, now = Date.now()) {
  if (!to || to.id === from.id) return { err: "Ami introuvable." };
  if (!from.friends?.has?.(to.id)) return { err: "Tu ne peux offrir qu'à tes amis." };
  if (giftsLeft(from, now) <= 0) return { err: `Tu as déjà offert ${GIFTS_PER_DAY} cadeaux aujourd'hui. Reviens demain !` };
  const o = offerOf(id, now); if (!o) return { err: "Cet objet n'est plus en boutique." };
  let items, price;
  if (o.bundle) { const P = bundlePrice(to, o.bundle); if (!P.missing.length) return { err: `${to.name} possède déjà tout ce lot.` }; items = P.missing; price = P.price; }
  else { if (ownsItem(to, o.item)) return { err: `${to.name} possède déjà cet objet.` }; items = [o.item]; price = o.item.price; }
  if ((from.coins || 0) < price) return { err: "Pas assez de pièces." };
  from.coins -= price; const { day } = parisDay(now); if (from.giftDay !== day) { from.giftDay = day; from.giftN = 0; } from.giftN++;
  const names = give(to, items);
  to.giftsIn = [...(to.giftsIn || []), { from: from.name, what: o.bundle ? o.bundle.name : o.item.name, names, at: now, seen: false }].slice(-20);
  return { names, price, what: o.bundle ? o.bundle.name : o.item.name };
}
function buy(acc, id, now = Date.now()) {
  const it = rotation(now).find(x => x.id === id); if (!it) return "Cet objet n'est plus en boutique.";
  const list = LIST_OF[it.type]; acc.unlocked[list] ||= [];
  if (acc.unlocked[list].includes(id)) return "Tu possèdes déjà cet objet.";
  if ((acc.coins || 0) < it.price) return "Pas assez de pièces.";
  acc.coins -= it.price; acc.unlocked[list].push(id); (acc.unlockedAt ||= {})[list + ":" + id] = Date.now(); return null;
}
/** Derniers achats de chaque rayon, avec leur prix : pour le revêtement « Le ticket de caisse ». Jamais envoyé à quelqu'un d'autre. */
function achats(acc) {
  const out = []; for (const l of Object.values(LIST_OF)) for (const id of (acc.unlocked?.[l] || []).slice(-3)) { const it = BY_ID.get(id); if (it && LIST_OF[it.type] === l) out.push([it.name, it.price]); }
  return out.sort((a, b) => b[1] - a[1]).slice(0, 5);
}
module.exports = { achats, rotation, contracts, contractView, buy, parisDay, midnight, BY_ID, bundles, bundlePrice, buyBundle, gift, giftsLeft, ownsItem, GIFTS_PER_DAY, WAVE3_START };
