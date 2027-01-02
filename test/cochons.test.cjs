// Passe cochons : mini passe temporaire, noms exacts, niveaux longs, récompenses données une seule fois.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const C = require("../shared/cochons"), PASS = require("../shared/pass"), prog = require("../src/progression"), BAGS = require("../shared/backpacks.json"), P = require("../shared/profile.json");
const pub = f => path.join(__dirname, "../public", f), compte = () => { const a = { id: "c" + Math.random(), name: "x" }; prog.ensure(a); return a; };
const a = (t, ms, fn) => { const vrai = Date.now; Date.now = () => ms; try { fn(); } finally { Date.now = vrai; } };
test("dix-sept cochons, avec leurs vrais noms, leur modèle et leur vignette", () => {
  const noms = { cochon_monocle: "cochon bien habillé avec monocle", cochon_bierre: "Cochon Bierre", cochon_pomme: "Cochon pomme", cochon_trauma: "Cochon trauma", cochon_emo: "Cochon Emo", cochon_cite: "Cochon de cité",
    cochon_chicha: "Cochon fumeur de chicha", cochon_rappeur: "Cochon rappeur", cochon_cochanus: "Cochanus", cochon_citron: "cochon citron", cochon_statue: "Cochon Statue", cochon_cube: "Cochon cube", cochon_debile: "cochon débile", cochon_neige: "cochon de neige", cochon_jiangshi: "cochon Jiangshi", cochon_ferrero: "cochon ferrero", cochon_coquillage: "cochon coquillage" };
  assert.deepEqual(C.REWARDS.filter(r => r.type === "bag").map(r => r.id).sort(), Object.keys(noms).sort());
  for (const [id, nom] of Object.entries(noms)) {
    assert.equal(BAGS.find(b => b.id === id)?.name, nom); assert.equal(C.sourceOf("bag", id).name, nom); assert(C.estCochon(id));
    assert(fs.statSync(pub(`models/cochons/${id.slice(7)}.gsm`)).size < 1.5e6, id); assert(fs.existsSync(pub(`img/preview/bag-${id}.webp`)), id);
  }
  assert(P.tags.some(t => t.id === "cochon_groink")); assert(P.banners.some(b => b.id === "cochon_boue")); assert(!C.estCochon("militaire")); assert(!C.estCochon("cochon_faux"));
});
test("trente niveaux, tous plus longs que ceux du passe classique, jusqu'au 31 janvier inclus", () => {
  assert.deepEqual(C.REWARDS.map(r => r.lvl), Array.from({ length: 30 }, (_, i) => i + 1));
  const classique = Math.max(...Array.from({ length: PASS.byId(1).max }, (_, l) => PASS.xpNeed(l)));
  for (let l = C.DEPART; l < C.TOTAL; l++) assert(C.xpNeed(l) > classique, "niveau " + l);
  assert(C.ouvert(Date.parse("2027-01-31T23:59:00+01:00"))); assert(!C.ouvert(Date.parse("2027-02-01T00:00:00+01:00")));
  assert.equal(C.levelOf(C.xpTotal(10), C.DEBUT).lvl, 10); assert.equal(C.levelOf(C.xpTotal(3) - 1).lvl, 2);
});
test("la même XP fait avancer les deux passes, chaque récompense tombe une fois, et tout s'arrête à la fin", () => {
  let u;
  a(0, Date.parse("2027-01-01T20:00:00+01:00"), () => {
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

test("vague 2 : ouverte le 2 janvier, avec l'XP gardée", () => {
  assert.equal(C.TOTAL, 30); const d = s => C.arrivee(Date.parse(s));
  assert.equal(d("2026-12-26T00:00:00+01:00"), "Arrive dans 7 jours"); assert.equal(d("2027-01-01T22:00:00+01:00"), "Arrive dans 2 h"); assert.equal(C.max(Date.parse("2027-01-02T00:00:00+01:00")), 30); assert(C.VAGUE2 < C.FIN);
  let u; a(0, C.VAGUE2 - 1000, () => { u = compte(); u.cochons.xp = C.xpTotal(13); prog.record(u, "game"); assert.equal(u.cochons.got, 10); assert(!u.unlocked.bags.includes("cochon_cube")); assert.equal(C.max(), 10); assert(C.secret("bag", "cochon_cube")); assert(C.secret("loading", "cochon_famille")); assert(!C.secret("bag", "cochon_pomme")); assert(!C.secret("bag", "militaire")); });
  a(0, C.VAGUE2, () => { prog.ensure(u); assert.equal(u.cochons.got, 13); for (const [l, id] of [["bags", "cochon_cube"], ["tags", "cochon_presse"], ["bags", "cochon_citron"]]) assert(u.unlocked[l].includes(id), id); assert(!C.secret("bag", "cochon_cube")); u.cochons.xp = C.xpTotal(30); prog.record(u, "game"); assert.equal(u.cochons.got, 30); for (const r of C.REWARDS.filter(r => r.type !== "coins")) assert(u.unlocked[r.type + "s"].includes(r.id), r.id); });
});
test("vague 2 : chaque récompense existe vraiment, avec son image", () => {
  const LD = require("../shared/loadings.json");
  for (const r of C.REWARDS.slice(10)) {
    if (r.type === "banner") { const b = P.banners.find(b => b.id === r.id); assert.equal(b.name, r.name); assert.equal(b.rar, r.rar); assert(fs.existsSync(pub(b.img))); }
    else if (r.type === "tag") { const t = P.tags.find(t => t.id === r.id); assert.equal(t.name, r.name); assert.equal(t.rar, r.rar); assert.match(t.icon, /^<img src="data:image\/webp/); }
    else if (r.type === "loading") { const l = LD.find(l => l.id === r.id); assert.equal(l.name, r.name); assert.equal(l.rar, r.rar); assert(fs.existsSync(pub("img/preview/" + r.id + ".jpg"))); } else assert.equal(r.type, "bag");
  }
  // modèles de la vague 2 : repères des effets livrés avec le modèle
  for (const r of C.REWARDS.slice(10).filter(r => r.type === "bag")) { const b = fs.readFileSync(path.join(__dirname, "../desktop/art/cochons/" + r.id.slice(7) + ".glb")), j = JSON.parse(b.slice(20, 20 + b.readUInt32LE(12))), I = j.scenes[0].extras; assert.equal(I.narines.length, 2, r.id); assert(I.nez.r > .02); assert(j.nodes.some(n => n.name === "groin")); if (r.id === "cochon_coquillage") assert(I.charniere && j.nodes.some(n => n.name === "coquille")); if (r.id === "cochon_debile") assert(I.langue && j.nodes.some(n => n.name === "langue")); if (r.id === "cochon_chicha") assert(I.braise); }
});
test("cochons serrés : une fois dépliés, ils sont identiques aux modèles d'origine, octet pour octet", async () => {
  const zlib = require("node:zlib"), D = path.join(__dirname, "../desktop/art/cochons/"), { deplie, ouvreGlb } = await import("data:text/javascript;base64," + fs.readFileSync(pub("js/serre.js")).toString("base64")), L = fs.readdirSync(D).filter(f => f.endsWith(".glb")); assert.equal(L.length, 17);
  for (const f of L) { const A = ouvreGlb(new Uint8Array(fs.readFileSync(D + f))), B = ouvreGlb(new Uint8Array(deplie(new Uint8Array(zlib.gunzipSync(fs.readFileSync(pub("models/cochons/" + f.replace(".glb", ".gsm")))))))); assert.deepEqual(B.j, A.j, f); for (const v of A.j.bufferViews) { const a = v.byteOffset || 0, e = a + v.byteLength; assert(Buffer.compare(A.bin.subarray(a, e), B.bin.subarray(a, e)) === 0, f); } }
});
