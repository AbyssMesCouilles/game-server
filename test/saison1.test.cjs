const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
delete process.env.DATABASE_URL;
process.env.ACCOUNTS_FILE = join(__dirname, "nonexistent", "test-accounts.json");
const PASS = require("../shared/pass"), accounts = require("../src/accounts"), prog = require("../src/progression"), shop = require("../src/shop");
const daily = require("../src/daily"), weekly = require("../src/weekly"), ACH = require("../shared/achievements"), SHOP = require("../shared/shop.json");
accounts.save = () => {};
const DAY = 86400000, S0 = PASS.byId(0), S1 = PASS.byId(1);
const xpAt = lvl => { let s = 0; for (let l = 0; l < lvl; l++) s += PASS.xpNeed(l); return s; };
const compte = (extra = {}) => ({ id: "x" + Math.random(), token: "t".repeat(32), name: "Test", friends: new Set(), incoming: new Set(), outgoing: new Set(), ...extra });
const LIST = { skin: "skins", emote: "emotes", mod: "mods", bag: "bags", coat: "coats", banner: "banners", tag: "tags", loading: "loadings", style: "styles", pose: "poses" };
const horloge = (t, now) => t.mock.timers.enable({ apis: ["Date"], now });
/** Compte de Saison 0 au niveau donné, avec les récompenses de ces niveaux. */
function s0(lvl, plus = 0) {
  const a = compte({ pass: { s: 0, xp: xpAt(lvl) + plus, got: lvl } }); a.unlocked = Object.fromEntries(Object.values(LIST).map(k => [k, []]));
  for (const r of S0.rewards) if (r.lvl <= lvl && LIST[r.type]) a.unlocked[LIST[r.type]].push(r.id);
  return a;
}

test("les saisons s'enchaînent sans trou, au jour près à Paris", t => {
  assert.equal(S0.end, S1.start);
  for (const s of [S1.start, S1.end]) assert.equal(new Date(s).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }), "00:00:00");
  assert.equal(PASS.seasonAt(S1.start - 1), S0); assert.equal(PASS.seasonAt(S1.start), S1); assert.equal(PASS.seasonAt(S1.end + DAY), S1);
  assert(!PASS.isLive(1, S1.start - 1)); assert(PASS.isLive(1, S1.start)); assert(!PASS.isLive(1, S1.end));
  horloge(t, S1.start - 1000); assert.equal(PASS.SEASON.id, 0); assert.equal(PASS.REWARDS, S0.rewards);
  t.mock.timers.tick(1000); assert.equal(PASS.SEASON.id, 1); assert.equal(PASS.REWARDS, S1.rewards);
  PASS.follow(0); assert.equal(PASS.SEASON.id, 0); PASS.follow(null); assert.equal(PASS.SEASON.id, 1);
  assert.deepEqual([PASS.sourceOf("skin", "sentinelle").past, PASS.sourceOf("skin", "s1_cirrus").past, PASS.sourceOf("skin", "default")], [true, false, null]);
});

test("chaque récompense du passe et chaque objet de boutique existe vraiment", async () => {
  const src = f => readFileSync(join(__dirname, "../public/js", f), "utf8");
  // vague 3 : chaque lot a son fichier dans public/js/vague3 (lu sans ses commentaires, qui citent des exemples)
  const v3 = (...l) => l.map(f => src("vague3/" + f).split(/\r?\n/).filter(x => !/^\s*(\/\/|\/\*\*| \*)/.test(x)).join("\n")).join("\n"), cle = (texte, id) => new RegExp(`\\b${id}[:(]`).test(texte);
  const v3Emotes = v3("emotesA.js", "emotesB.js", "emotesC.js"), v3Motifs = v3("motifsA.js", "motifsB.js"), v3Poses = v3("poses.js"), v3Ecrans = v3("ecrans.js"), V3P = require("../public/js/vague3/profil.json");
  const poses = [...(src("lobbyPose.js") + v3Poses).matchAll(/\{id:"(\w+)",name:"([^"]+)"/g)].map(m => m[1]);
  const char = src("character.js"), faces = src("faces.js"), items = src("items.js"), load = src("loadscreens.js"), skins = src("skins.js") + src("candySky.js") + src("sugarAtelierTenues.js") + src("sugarCouture.js") + src("sugarDefile.js") + src("sugarParade.js") + v3("tenuesA.js", "tenuesB.js", "tenuesC.js", "tenuesD.js", "tenuesE.js") + src("bonus/styles.js");
  const P = require("../shared/profile.json"), W = require("../shared/weapons.json"); P.banners = [...P.banners, ...V3P.banners]; P.tags = [...P.tags, ...V3P.tags];
  const has = {
    skin: id => skins.includes(`"${id}"`), bag: id => require("../shared/backpacks.json").some(b => b.id === id),
    coat: id => require("../shared/coats.json").some(c => c.id === id) && (new RegExp(`\\b${id}: \\[|case "${id}"`).test(items) || cle(v3Motifs, id)),
    banner: id => P.banners.some(b => b.id === id && (b.css || b.img)), tag: id => P.tags.some(b => b.id === id),
    loading: id => require("../shared/loadings.json").some(l => l.id === id) && (new RegExp(`\\b${id}: \\{`).test(load) || cle(v3Ecrans, id)),
    emote: id => prog.PROG.emotes.some(e => e.id === id && (e.pass || e.shop || !e.quest)) && ([src("sugarAtelierEmotes.js"), src("sugarSpectacle.js")].some(e => e.includes(`{ id: "${id}"`) && e.includes(`  ${id}(t, V, w`) && e.includes(id + ":")) || v3Emotes.includes(`{ id: "${id}"`) && cle(v3Emotes, id) || char.includes(`{ id: "${id}"`) && char.includes(`case "${id}"`) && faces.includes(id + ":")),
    killfx: id => require("../shared/cosmetics").BY_KFX.has(id), trail: id => require("../shared/cosmetics").BY_TRAIL.has(id),
    pose: id => poses.includes(id) && (src("lobbyPose.js").includes(`case "${id}"`) || cle(v3Poses, id)), mod: id => !!W.mods[id], style: id => ["holo", "glitch"].includes(id), coins: () => true, emotepick: () => true,
  };
  for (const S of PASS.SEASONS) {
    for (const r of S.rewards) assert(has[r.type](r.id), `${S.name}, niveau ${r.lvl} : ${r.type} ${r.id}`);
    const count = S.id === 1 ? 100 : 30, apres = S.id === 1 ? Array.from({ length: 100 }, (_, i) => 101 + i) : [35, 40, 45, 50];
    assert.deepEqual(S.rewards.map(r => r.lvl), [...Array.from({ length: count }, (_, i) => i + 1), ...apres]);
    assert.deepEqual(S.rewards.filter(r => r.bonus).map(r => r.lvl), apres);
    assert.equal(new Set(S.rewards.map(r => r.type + r.id)).size, S.rewards.length);
  }
  assert.equal(S1.rewards.reduce((n, r) => n + (r.pts || 0), 0), S0.rewards.reduce((n, r) => n + (r.pts || 0), 0));
  const mine = SHOP.items.filter(i => i.season === 1), paid = new Set(mine.map(i => i.type + ":" + i.id));
  for (const i of mine) { assert(has[i.type](i.id), i.type + " " + i.id); assert(i.price > 0); assert.equal([...SHOP.items, ...SHOP.weekly].filter(x => x.id === i.id).length, 1, "identifiant unique : l'achat se fait par id"); }
  for (const r of [...S1.rewards, ...prog.PROG.quests.map(q => q.reward)]) assert(!paid.has(r.type + ":" + r.id), "payant et gratuit : " + r.id);
  const neuf = compte(); prog.ensure(neuf); for (const l of Object.values(neuf.unlocked)) assert(!l.some(id => /^s1/.test(id)));
  assert.deepEqual(new Set(poses), new Set([...S1.rewards, ...mine, ...prog.PROG.quests.map(q => q.reward)].filter(r => r.type === "pose").map(r => r.id)));
});

test("compte avancé en Saison 0 : tout est gardé, archivé, et la Saison 1 repart de zéro", t => {
  horloge(t, S1.start - 5000);
  const a = s0(22, 300); prog.ensure(a); const before = structuredClone(a.unlocked), xp = a.pass.xp;
  assert.equal(prog.passView(a).season, 0); assert.equal(prog.passView(a).lvl, 22);
  t.mock.timers.tick(6000);
  const news = prog.record(a, "round"), v = prog.passView(a);
  assert.deepEqual([v.season, v.lvl, v.best], [1, 0, 22]); assert(v.xp > 0 && v.xp < 200);
  assert.deepEqual(v.hist, [{ s: 0, name: "Saison 0", title: "Origines", xp, lvl: 22 }]);
  for (const k in before) for (const id of before[k]) assert(a.unlocked[k].includes(id), id);
  assert(!news.some(n => n.type === "pass"));
  const pts = a.skills.pts; a.pass.xp = xpAt(30) - 1; const got = prog.record(a, "game");
  assert.equal(got.filter(n => n.type === "pass").length, 30); assert(a.unlocked.skins.includes("s1_cirrus") && a.unlocked.poses.includes("s1_crown"));
  assert.equal(a.skills.pts - pts, 6 + got.filter(n => n.reward?.type === "pts").reduce((s, n) => s + n.reward.n, 0));
  assert.equal(prog.publicData(a).pose, "none");
});

test("niveaux atteints mais pas donnés : donnés avant l'archivage, une seule fois", t => {
  horloge(t, S1.start + DAY);
  const a = s0(24); a.pass.xp = xpAt(35); prog.ensure(a);
  assert(a.unlocked.skins.includes("sentinelle") && a.unlocked.banners.includes("s0_audela") && a.unlocked.mods.includes("s0_muzzle"));
  assert.deepEqual([a.passHist[0].got, a.passHist[0].lvl, a.skills.pts], [35, 35, 3]);
  prog.ensure(a); prog.record(a, "round"); assert.equal(a.skills.pts, 3);
});

test("compte neuf et compte absent depuis longtemps (sans passe, ou d'avant les nouveaux champs)", t => {
  horloge(t, S1.end + 40 * DAY);
  const neuf = compte(), v = prog.publicData(neuf); assert.deepEqual([v.pass.season, v.pass.lvl, v.pass.hist.length, v.pose], [1, 0, 0, "none"]); assert.deepEqual(v.unlocked.poses, []);
  const vieux = { ...s0(3), skins: ["pirate"], weekly: { wk: 0, base: {}, done: [] }, daily: { day: 20000, ids: ["d_kills_easy", "inconnue"], base: {}, done: [], rr: 0, bonus: false } };
  prog.record(vieux, "kill", { weapon: "ar" });
  assert(vieux.unlocked.skins.includes("pirate")); assert.equal(vieux.passHist[0].lvl, 3); assert.equal(vieux.pass.s, 1); assert.equal(vieux.daily.ids.length, 3);
});

test("détour par un serveur resté en Saison 0 : l'avancement de la Saison 1 revient", t => {
  horloge(t, S1.start + DAY);
  const a = s0(12); prog.record(a, "game"); a.pass.xp = xpAt(8); prog.record(a, "game"); const s1 = { ...a.pass }, old = a.passHist[0].xp;
  a.pass = { s: 0, xp: 40, got: 0 }; // ce que fait l'ancien code
  prog.ensure(a); assert.deepEqual(a.pass, s1); assert.equal(a.passHist[0].xp, old); assert.equal(a.passHist[0].got, 12);
});

test("sauvegarde signée : l'archive et les poses reviennent, une copie modifiée est refusée", async t => {
  horloge(t, S1.start + DAY);
  const a = s0(18); prog.record(a, "game"); prog.grant(a, { type: "pose", id: "s1_salute" }); a.pose = "s1_salute";
  const b = accounts.backupOf(a), triche = JSON.parse(Buffer.from(b.d, "base64")); triche.passHist[0].lvl = 50;
  await assert.rejects(accounts.login(a.token, "", { ...b, d: Buffer.from(JSON.stringify(triche)).toString("base64") }));
  const r = await accounts.login(a.token, a.name, b);
  assert.notEqual(r, a); assert.deepEqual(r.passHist, a.passHist); assert.deepEqual(r.pass, a.pass); assert.equal(prog.publicData(r).pose, "s1_salute"); assert(r.unlocked.poses.includes("s1_salute"));
  // copie de Saison 0 plus récente que le compte d'ici : reprise, puis passage à la Saison 1
  const c = s0(9); c.token = "u".repeat(32); const copie = accounts.backupOf(c); const d = await accounts.login(c.token, c.name, copie); prog.ensure(d);
  assert.equal(d.pass.s, 1); assert.equal(d.passHist[0].lvl, 9);
  t.mock.timers.tick(60000); const e = structuredClone(accounts.backupOf(s0(14))); const brut = JSON.parse(Buffer.from(e.d, "base64")); assert.equal(brut.pass.xp, xpAt(14));
  accounts.byId.delete(r.id); accounts.byToken.delete(r.token); accounts.byId.delete(d.id); accounts.byToken.delete(d.token);
});

test("boutique : une nouveauté chaque jour de la saison, jamais en dehors, sans toucher aux autres rotations", () => {
  const vus = new Set(), base = now => shop.rotation(now).filter(i => i.season == null).map(i => i.type + i.id + i.ends);
  assert(!shop.rotation(S1.start - 1).some(i => i.season)); assert(!shop.rotation(S1.end).some(i => i.season)); assert(!shop.bundles(S1.end).some(b => b.season));
  assert(!shop.bundles(S1.start - 1).some(b => b.season));
  for (let now = S1.start; now < S1.end; now += DAY) {
    const L = shop.rotation(now), mine = L.filter(i => i.season && !i.wave); assert.equal(mine.length, 4); assert.equal(mine.filter(i => i.type === "skin").length, 1);
    assert.equal(base(now).length, 19); assert.equal(new Set(mine.map(i => i.id)).size, 4);
    for (const i of mine) { vus.add(i.id); assert(i.ends > now && i.ends <= S1.end); assert.equal(i.debut, now < S1.start + 14 * DAY); }
    const lot = shop.bundles(now).find(b => b.id === "b_s1"); assert.equal(lot.items.length, 5); assert.equal(lot.ends, S1.end);
  }
  assert.equal(vus.size, SHOP.items.filter(i => i.season === 1 && !i.wave).length);
  const now = S1.start + DAY, a = compte({ coins: 5000 }), ami = compte(); prog.ensure(a); prog.ensure(ami); a.friends.add(ami.id);
  assert.equal(shop.buyBundle(a, "b_s1", now).n, 5); assert(a.unlocked.poses.includes("s1_daydream")); assert(a.coins < 5000);
  let jour = now; while (!shop.rotation(jour).some(i => i.id === "s1_breeze")) jour += DAY;
  assert.equal(shop.buy(a, "s1_breeze", jour), null); assert.match(shop.buy(a, "s1_breeze", jour), /déjà/); assert.match(shop.buy(ami, "s1_breeze", jour), /pièces/);
  assert.equal(shop.gift(a, ami, "s1_breeze", jour).err, undefined); assert.deepEqual(ami.unlocked.poses, ["s1_breeze"]);
});

test("quêtes de saison : ajoutées sans rebattre les tirages, jamais sur un mode fermé", t => {
  const ouvert = require("../shared/minuit").OPEN;
  for (let wk = 0; wk < 30; wk++) { const base = weekly.questsOf(wk), S = weekly.questsOf(wk, 1); assert.deepEqual(S.slice(0, 8), base); assert.equal(S.length, 11); assert.equal(new Set(S.map(q => q.stat)).size, 11); }
  for (let d = 20800; d < 20900; d++) {
    const q = daily.questsOf(d, 1); assert.deepEqual(q.map(x => x.tier), ["easy", "medium", "hard"]); assert.equal(q.filter(x => x.id.startsWith("d_s1_")).length, 1); assert.equal(new Set(q.map(x => x.stat)).size, 3);
    assert(!daily.questsOf(d).some(x => x.id.startsWith("d_s1_"))); if (!ouvert) assert(!q.some(x => x.mode === "minuit"));
    assert(daily.rerollOf(d, q.map(x => x.id), d % 3, 5));
  }
  // catalogue figé : ajouter une arme ou une carte ne doit pas changer les quêtes d'une semaine en cours
  assert.deepEqual([1, 5].map(wk => weekly.questsOf(wk).map(q => q.id)), [["w_npc_easy","w_mg_cemetery_easy","w_w_hmg_easy","w_w_pan_medium","w_shield_medium","w_h_superadrenaline_medium","w_cat_pistol_hard","w_w_sausage_hard"],["w_heals_easy","w_streak3_easy","w_w_revolver_easy","w_w_carbine_medium","w_w_katana_medium","w_mk_nightparking_medium","w_w_burst_hard","w_h_alcohol_hard"]]);
  // journée et semaine déjà commencées : rien ne bouge
  horloge(t, S1.start + 3600000);
  const a = compte(); prog.ensure(a); const { day } = shop.parisDay(), ids = daily.questsOf(day).map(q => q.id), wk = prog.weekNow().wk, w = weekly.questsOf(wk);
  a.daily = { day, ids: [...ids], base: Object.fromEntries(ids.map(i => [i, 0])), done: [ids[0]], rr: 1, bonus: false };
  a.weekly = { wk, base: Object.fromEntries(w.map(q => [q.id, 0])), done: [w[0].id], perfect: false };
  const dv = prog.dailyView(a), wv = prog.weeklyView(a);
  assert.deepEqual(dv.quests.map(q => q.id), ids); assert.equal(dv.rr, 1); assert(dv.quests[0].done);
  assert.deepEqual(wv.quests.slice(0, 8).map(q => q.id), w.map(q => q.id)); assert(wv.quests[0].done); assert.equal(wv.quests.length, 11);
});

test("Minuit Bis et cartes du ciel : statistiques, quêtes et succès", t => {
  horloge(t, S1.start + DAY);
  const ids = new Set(prog.PROG.quests.map(q => q.id)); assert.equal(ids.size, prog.PROG.quests.length); assert.equal(new Set(ACH.LIST.map(x => x.id)).size, ACH.LIST.length);
  const a = compte(); let news = [];
  for (let i = 0; i < 8; i++) news.push(...prog.record(a, "minuit", { first: true, clean: true, loot: 3, mode: i < 5 ? "daily" : "album" }));
  assert.deepEqual([a.stats.bisWins, a.stats.bisShards, a.stats.bisSilent, a.stats.bisDaily], [8, 24, 8, 5]);
  for (const id of ["q_s1_casse", "q_s1_eclats", "q_s1_silence", "q_s1_jour"]) assert(a.quests.includes(id), id);
  assert(a.ach.a_bis1 && !a.ach.a_bis2); assert(prog.takeXpPops(a).some(p => p.why === "minuit")); assert.equal(PASS.XP_LABEL.minuit, "Minuit Bis");
  for (const map of ["aeropostale", "roseraie", "cascades"]) for (let i = 0; i < 3; i++) prog.record(a, "game", { map });
  assert(a.ach.a_sky1); for (const m of ["aeropostale", "roseraie", "cascades"]) assert(a.quests.includes("q_s1_" + m));
  const cartes = new Set(require("../src/maps").list().map(m => m.id));
  for (const q of [...prog.PROG.quests, ...Object.values(daily.seasonPool[1]).flat(), ...Object.values(weekly.seasonPool[1]).flat()]) { const m = /^map(?:Games|Kills)\.(\w+)$/.exec(q.stat); if (m) assert(cartes.has(m[1]), q.id); }
});

test("passe étendu : rattrapage des trous S1, des XP au-delà de 50 et aucune double attribution", t => {
  horloge(t, S1.start + DAY);
  assert.deepEqual([PASS.LEVELS, PASS.MAX], [100,200]);
  assert.equal(PASS.levelOf(xpAt(120), S0).lvl, 50);
  const acc = compte({ pass: {s:1, xp:xpAt(60), got:50}, emotePicks:1, coins:2000 });
  prog.ensure(acc);
  assert(acc.unlocked.skins.includes("s1_yumi"));
  assert(acc.unlocked.skins.includes("s1_neko"));
  assert.equal(acc.pass.got,60);
  assert.equal(acc.passHist[1].lvl,60);
  assert.equal(acc.coins,2150);
  assert.equal(acc.skills.pts,0);
  assert.equal(acc.emotePicks,1);
  const saved=structuredClone(acc);
  prog.ensure(saved);
  assert.deepEqual(saved.unlocked,acc.unlocked);
  assert.equal(saved.coins,acc.coins);
  assert.equal(saved.emotePicks,acc.emotePicks);
  saved.pass.xp=xpAt(200)-1;
  const news=prog.record(saved,"game").filter(x=>x.type==="pass");
  assert.deepEqual(news.slice(-5).map(x=>x.lvl),[196,197,198,199,200]);
  assert.equal(saved.unlocked.skins.filter(x=>x==="s1_glutmother_couture").length,1); assert(!saved.unlocked.skins.includes("s1_glutmother_eclipse"));
  assert.equal(prog.passView(saved).need,0);
  assert(!prog.record(saved,"game").some(x=>x.type==="pass"));
});

test("passe bonus : les paliers déjà dépassés sont remis une seule fois, les objets retirés restent à ceux qui les ont", () => {
  const vieux = compte(); prog.ensure(vieux); delete vieux.passBonus; vieux.pass = { s: 1, xp: xpAt(112), got: 112 }; vieux.unlocked.skins.push("s1_glutmother_eclipse"); const pieces = vieux.coins || 0;
  const a = structuredClone(vieux); prog.ensure(a);
  for (const id of ["s1_sorbet_cassis", "s1_sorbet_boreal", "s1_glutmother_eclipse"]) assert(a.unlocked.skins.includes(id), id);
  assert(a.unlocked.coats.includes("s1_cuirdenuit") && !a.unlocked.skins.includes("s1_alizee_couchant")); assert.equal(a.coins - pieces, 500);
  const b = structuredClone(a); prog.ensure(b); assert.equal(b.coins, a.coins);
  assert(PASS.retire("skin", "s1_glutmother_eclipse") && !PASS.sourceOf("skin", "s1_glutmother_eclipse"));
  assert.equal(PASS.lots("base", S1).length, 100); assert.equal(PASS.lots("bonus", S1).length, 100); assert.equal(PASS.lots("base", S0), S0.rewards);
  assert.equal(S1.rewards.filter(r => r.bonus && r.type === "skin").length, 20); assert.equal(S1.rewards.at(-1).id, "s1_glutmother_couture");
});
