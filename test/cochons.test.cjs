// Passe cochons : mini passe temporaire, noms exacts, niveaux longs, récompenses données une seule fois.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const C = require("../shared/cochons"), PASS = require("../shared/pass"), prog = require("../src/progression"), BAGS = require("../shared/backpacks.json"), P = require("../shared/profile.json");
const pub = f => path.join(__dirname, "../public", f), compte = () => { const a = { id: "c" + Math.random(), name: "x" }; prog.ensure(a); return a; };
const a = (t, ms, fn) => { const vrai = Date.now; Date.now = () => ms; try { fn(); } finally { Date.now = vrai; } };
test("six cochons, avec leurs vrais noms, leur modèle et leur vignette", () => {
  const noms = { cochon_monocle: "cochon bien habillé avec monocle", cochon_bierre: "Cochon Bierre", cochon_pomme: "Cochon pomme", cochon_trauma: "Cochon trauma", cochon_emo: "Cochon Emo", cochon_cite: "Cochon de cité" };
  for (const [id, nom] of Object.entries(noms)) {
    assert.equal(BAGS.find(b => b.id === id)?.name, nom); assert.equal(C.sourceOf("bag", id).name, nom); assert(C.estCochon(id));
    assert(fs.statSync(pub(`models/cochons/${id.slice(7)}.glb`)).size < 1.5e6, id); assert(fs.existsSync(pub(`img/preview/bag-${id}.webp`)), id);
  }
  assert(P.tags.some(t => t.id === "cochon_groink")); assert(P.banners.some(b => b.id === "cochon_boue")); assert(!C.estCochon("militaire")); assert(!C.estCochon("cochon_faux"));
});
test("dix niveaux, tous plus longs que ceux du passe classique, jusqu'au 31 janvier inclus", () => {
  assert.deepEqual(C.REWARDS.map(r => r.lvl), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const classique = Math.max(...Array.from({ length: PASS.byId(1).max }, (_, l) => PASS.xpNeed(l)));
  for (let l = C.DEPART; l < C.MAX; l++) assert(C.xpNeed(l) > classique, "niveau " + l);
  assert(C.ouvert(Date.parse("2027-01-31T23:59:00+01:00"))); assert(!C.ouvert(Date.parse("2027-02-01T00:00:00+01:00")));
  assert.equal(C.levelOf(C.xpTotal(10)).lvl, 10); assert.equal(C.levelOf(C.xpTotal(3) - 1).lvl, 2);
});
test("la même XP fait avancer les deux passes, chaque récompense tombe une fois, et tout s'arrête à la fin", () => {
  let u;
  a(0, Date.parse("2027-01-10T12:00:00+01:00"), () => {
    u = compte(); assert(u.unlocked.bags.includes("cochon_pomme"), "offert dès le départ"); assert.equal(prog.publicData(u).cochons.lvl, 1);
    u.cochons.xp = C.xpTotal(2) - 1; const avant = u.pass.xp, news = prog.record(u, "game") || [];
    assert(u.pass.xp > avant); assert(u.unlocked.tags.includes("cochon_groink")); assert.equal(news.filter(n => n.type === "cochon").length, 1);
    u.cochons.xp = C.xpTotal(10); const or = u.coins || 0; prog.record(u, "game"); prog.record(u, "game");
    assert.equal(u.cochons.got, 10); assert.equal(u.coins - or, 600); assert.equal(u.unlocked.bags.filter(b => C.estCochon(b)).length, 6);
    assert(prog.publicData(u).cochons.ouvert);
  });
  a(0, Date.parse("2027-02-01T00:00:01+01:00"), () => { // terminé : plus rien à gagner, mais tout ce qui est gagné reste
    const v = compte(); prog.record(v, "game"); assert.equal(v.cochons.xp, 0); assert(!v.unlocked.bags.includes("cochon_pomme"));
    prog.ensure(u); const d = prog.publicData(u); assert.equal(d.cochons.ouvert, false); assert.equal(d.cochons.reste, 0); assert.equal(d.unlocked.bags.filter(b => C.estCochon(b)).length, 6);
  });
});
test("un cochon ne s'obtient nulle part ailleurs : il reste exclusif", () => {
  const SHOP = require("../shared/shop.json"), Q = require("../shared/progression.json").quests, ids = new Set(C.REWARDS.filter(r => r.type !== "coins").map(r => r.id));
  for (const l of [SHOP.items, SHOP.weekly, Q.map(q => q.reward), ...PASS.SEASONS.map(s => s.rewards)]) assert(!l.some(x => ids.has(x?.id)));
  assert(!SHOP.bundles.some(b => b.items.some(k => ids.has(k.split(":")[1])))); assert(!BAGS.some(b => ids.has(b.id) && (b.free || b.shop)));
});

// ---------- Écran des récompenses ----------
const accounts = require("../src/accounts");
test("tout déblocage attend d'être montré, survit à une coupure, et ne revient pas une fois vu", () => {
  const u = compte(); u.aVoir = []; for (const k of ["friends", "incoming", "outgoing", "blocked"]) u[k] ||= [];
  for (const [type, id] of [["skin", "pirate"], ["coat", "s1_caramel"], ["banner", "cochon_boue"], ["tag", "cochon_groink"], ["emote", "s1_avion"], ["bag", "s1_aureole"], ["loading", "s1_ecran1"], ["pose", "s1_crown"], ["killfx", "s1_retour"], ["trail", "s1_laine"], ["mod", "s0_holo"], ["style", "holo"], ["coins", "x"]]) prog.grant(u, { type, id, n: 50 }, "Essai");
  assert.equal(u.aVoir.length, 13); assert.deepEqual(u.aVoir[0], { t: "skin", i: "pirate", s: "Essai" }); prog.grant(u, { type: "skin", id: "pirate" }); assert.equal(u.aVoir.length, 13);
  const copie = JSON.parse(Buffer.from(accounts.backupOf(u).d, "base64")); assert.equal(copie.aVoir.length, 13); // jeu fermé d'un coup : la liste est sur le compte
  prog.vuesRecompenses(u, ["skin:pirate", "coat:s1_caramel"]); assert.equal(prog.publicData(u).aVoir.length, 11); prog.ensure(u); assert(!u.aVoir.some(r => r.i === "pirate"));
});
test("style de skin gagné aux éliminations : montré aussi ; cochon reçu avant cet écran : montré une fois", () => {
  const st = require("../shared/styles.js").STYLES.find(s => s.kills), u = compte(); u.aVoir = []; u.unlocked.skins.push("pirate"); u.stats.skinKills = { pirate: st.kills }; prog.refresh(u); assert(u.aVoir.some(r => r.t === "skin" && r.i === "pirate~" + st.id));
  const v = { id: "vieux", name: "v", unlocked: { skins: [], emotes: [], mods: [], bags: ["cochon_pomme"], coats: [] }, cochons: { xp: 0, got: 1 } }; prog.ensure(v); assert.deepEqual(v.aVoir.map(r => r.t + ":" + r.i), ["bag:cochon_pomme"]); prog.vuesRecompenses(v, ["bag:cochon_pomme"]); prog.ensure(v); assert.equal(v.aVoir.length, 0);
});

test("vague 2 : vingt niveaux mystère, rien à gagner avant leur arrivée, l'XP en trop est gardée", () => {
  assert.equal(C.TOTAL, 30); const d = s => C.arrivee(Date.parse(s));
  assert.equal(d("2027-01-01T20:00:00+01:00"), "Arrive dans 7 jours"); assert.equal(d("2027-01-08T10:00:00+01:00"), "Arrive dans 2 h"); assert.equal(d("2027-01-09T00:00:00+01:00"), "Arrive très bientôt"); assert(C.VAGUE2 < C.FIN);
  a(0, Date.parse("2027-01-10T12:00:00+01:00"), () => { const u = compte(); u.cochons.xp = C.xpTotal(10) + 20000; prog.record(u, "game"); assert.equal(u.cochons.got, C.MAX); assert(prog.publicData(u).cochons.xp > C.xpTotal(10) + 20000); });
});
