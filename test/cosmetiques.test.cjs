// Première et deuxième vagues de cosmétiques (Saison 1) : chaque récompense et chaque article pointent vers un objet réel, avec son image.
// La troisième vague a son propre fichier : test/vague3.test.cjs.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(R, f), "utf8"), there = f => fs.existsSync(path.join(R, "public", f));
const SHOP = require("../shared/shop.json"), PASS = require("../shared/pass"), PROG = require("../shared/progression.json"), PROFILE = require("../shared/profile.json"), COL = require("../shared/collections"), STATS = read("src/progression.js"), shop = require("../src/shop");
const LISTS = { bag: require("../shared/backpacks.json"), coat: require("../shared/coats.json"), loading: require("../shared/loadings.json"), banner: PROFILE.banners, tag: PROFILE.tags };
const CO = require("../shared/cosmetics.js"), source = f => require("node:fs").readFileSync(require("node:path").join(__dirname, "..", f), "utf8");
// Deuxième vague : effets, traînées, emotes et poses (la liste des poses vit côté client).
Object.assign(LISTS, { killfx: CO.KILLFX, trail: CO.TRAILS, emote: PROG.emotes,
  pose: [...source("public/js/lobbyPose.js").matchAll(/\{id:"(\w+)",name:"([^"]+)",season:1(,wave:1)?(,shop:true)?/g)].map(m => ({ id: m[1], name: m[2], season: 1, wave: m[3] ? 1 : 0, shop: !!m[4] })) });
// Tenues de la deuxième vague : la liste est dans sugarAtelierTenues.js.
LISTS.skin = [...(source("public/js/sugarAtelierTenues.js") + source("public/js/sugarCouture.js") + source("public/js/sugarDefile.js") + source("public/js/sugarParade.js")).matchAll(/\["(s1_\w+)", "([^"]+)", "(medium|hard|epic|super)", (true|false)\]/g)].map(m => ({ id: m[1], name: m[2], rar: m[3], season: 1, wave: 1, shop: m[4] === "true" }));
const S1 = PASS.byId(1), DAY = 86400000, key = x => x.type + ":" + x.id, avant3 = x => x.wave && x.wave < 3;
const wave = Object.entries(LISTS).flatMap(([type, l]) => l.filter(avant3).map(x => ({ ...x, type })));
const sold = SHOP.items.filter(avant3), quests = PROG.quests.filter(avant3);

test("chaque type a sa quantité, des noms et des identifiants uniques", () => {
  const n = t => wave.filter(x => x.type === t).length;
  assert.deepEqual([n("bag"), n("coat"), n("banner"), n("tag"), n("loading"), wave.filter(x => x.type === "emote" && x.wave === 1).length, n("pose"), n("killfx"), n("trail"), n("skin")], [20, 18, 14, 16, 5, 10, 20, 8, 8, 36]);
  for (const [type, l] of Object.entries(LISTS)) { assert.equal(new Set(l.map(x => x.id)).size, l.length, type); for (const x of l.filter(x => x.wave)) assert.equal(l.filter(y => y.name === x.name).length, 1, "nom déjà pris : " + x.name); }
  for (const x of wave) { assert.equal(x.season, 1); assert.match(COL.collection(x.type, x.id).label, /Saison 1/); }
});
test("chaque objet s'obtient d'une seule façon : boutique ou quête", () => {
  const S = new Set(sold.map(key)), Q = new Set(quests.map(q => key(q.reward))), known = new Set(wave.map(key));
  for (const x of wave) assert.equal(+S.has(key(x)) + +Q.has(key(x)), 1, key(x));
  for (const x of wave) assert.equal(!!x.shop, S.has(key(x)), "étiquette boutique : " + key(x));
  for (const i of sold) { assert(!LISTS[i.type] || known.has(key(i)), key(i)); assert(i.price > 0); assert.equal([...SHOP.items, ...SHOP.weekly].filter(x => x.id === i.id).length, 1, i.id); }
  for (const q of quests) { assert(!LISTS[q.reward.type] || known.has(key(q.reward)), q.id); assert(q.n > 0 && q.name && q.desc); }
  for (const q of quests) { const root = q.stat.split(".")[0]; assert(STATS.includes(root), q.id + " : statistique inconnue " + q.stat); }
  for (const b of SHOP.bundles.filter(avant3)) for (const k of b.items) assert(S.has(k), b.id + " " + k);
});
test("chaque objet a son modèle et son image", () => {
  const packs = read("public/js/sugarAtelierSacs.js"), motifs = read("public/js/sugarAtelierMotifs.js"), items = read("public/js/items.js"), screens = read("public/js/loadscreens.js");
  for (const x of wave) {
    if (x.type === "bag") { assert(packs.includes(`  ${x.id}(k) {`), x.id); assert(there(`img/preview/bag-${x.id}.webp`), "aperçu " + x.id); }
    if (x.type === "coat") { assert(motifs.includes(`  ${x.id}(g`), x.id); assert(items.includes(`${x.id}: ["atelier"`), x.id); }
    if (x.type === "banner") assert(there(x.img), x.img);
    if (x.type === "loading") { assert(screens.includes(`  ${x.id}: {`), x.id); assert(there(`img/preview/${x.id}.jpg`), "aperçu " + x.id); }
    if (x.type === "tag") assert(x.icon && x.bg);
  }
});
test("boutique : toute la vague défile pendant la saison, jamais en dehors", () => {
  const seen = new Set(), lots = new Set();
  for (const now of [S1.start - 1, S1.end]) { assert(!shop.rotation(now).some(i => i.wave)); assert(!shop.bundles(now).some(b => b.wave)); }
  for (let now = S1.start; now < S1.end; now += DAY) {
    const L = shop.rotation(now); assert.equal(new Set(L.map(i => i.id)).size, L.length, "doublon");
    for (const i of L.filter(avant3)) { seen.add(key(i)); assert(i.ends > now && i.ends <= S1.end); }
    const W = shop.bundles(now).filter(avant3); assert.equal(W.length, 1); lots.add(W[0].id); assert(W[0].items.length >= 4 && W[0].ends > now);
  }
  assert.deepEqual([...seen].sort(), sold.map(key).sort()); assert.equal(lots.size, SHOP.bundles.filter(avant3).length);
});

test("emotes, poses, effets et traînées : chaque objet vendu ou gagné est vraiment dessiné", () => {
  const fx = source("public/js/sugarAtelierEffets.js"), em = source("public/js/sugarAtelierEmotes.js"), em3 = source("public/js/sugarSpectacle.js"), lobby = source("public/js/lobbyPose.js");
  const [kills, trails] = fx.split("export const SUGAR_TRAILS"), [poses, props] = em.split("export const atelierEffects");
  for (const x of wave) {
    if (x.type === "killfx") assert(kills.includes(`  ${x.id}(fx, P, n) {`), x.id);
    if (x.type === "trail") { const tex = trails.match(new RegExp(`  ${x.id}: \\{.*?tex: "(\\w+)"`))?.[1]; assert(tex === "smoke" || kills.includes(`  ${tex}(g) {`), x.id); }
    if (x.type === "emote" && x.wave === 2) { assert(em3.includes(`{ id: "${x.id}", label: "${x.name}"`), x.id); assert(em3.split("export const spectacleEffects")[1].includes(`  ${x.id}(c) {`), "accessoires " + x.id); }
    if (x.type === "emote" && x.wave === 1) { assert(poses.includes(`{ id: "${x.id}", label: "${x.name}"`), x.id); assert(poses.includes(`  ${x.id}(t, V, w) {`), "pose " + x.id); assert(props.includes(`  ${x.id}(c) {`), "accessoires " + x.id); }
    if (x.type === "pose") assert(lobby.includes(`case "${x.id}":`), x.id);
  }
});

test("le serveur donne bien chaque emote, pose, effet et traînée, et chaque pose a son aperçu", () => {
  const prog = require("../src/progression"), acc = { unlocked: {} }, list = { emote: "emotes", pose: "poses", killfx: "killfx", trail: "trails" }; prog.ensure(acc);
  for (const x of wave.filter(x => list[x.type])) {
    assert(!acc.unlocked[list[x.type]].includes(x.id), "offert d'office : " + x.id);
    prog.grant(acc, { type: x.type, id: x.id }); assert(acc.unlocked[list[x.type]].includes(x.id), x.id);
    if (x.type === "pose") assert(there(`img/preview/pose-${x.id}.webp`), x.id);
  }
});
test("chaque tenue a sa fiche, sa coupe, son aperçu et le même prix de rareté qu'en boutique", () => {
  const t = source("public/js/sugarAtelierTenues.js") + source("public/js/sugarCouture.js") + source("public/js/sugarDefile.js") + source("public/js/sugarParade.js"), body = t.slice(t.indexOf("export const TENUES")), fs = require("node:fs"), path = require("node:path");
  for (const s of LISTS.skin) {
    assert.match(t, new RegExp(s.id + ": fiche\\("), s.id); assert.match(body, new RegExp(s.id + ": \\{ morph"), s.id); assert(fs.existsSync(path.join(__dirname, "../public/img/preview", s.id + ".png")), s.id);
    const i = sold.find(x => x.type === "skin" && x.id === s.id); if (i) { assert.equal(i.rar, s.rar); assert.equal(i.name, s.name); }
  }
});
