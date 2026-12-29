// Bugs vus du côté du joueur (S1.1) : un test par bug corrigé. node --test test/bugs-client.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = path.join(__dirname, "nonexistent", "test-accounts.json");
const S = require("../shared/stats");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { Horde } = require("../src/horde");
const lit = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\r\n/g, "\n");
/** Extrait une méthode du client (le module complet a besoin du navigateur). */
function methode(f, nom, env = {}) {
  const src = lit(f), m = new RegExp(`^  ${nom}\\([^\\n]*\\) \\{`, "m").exec(src); assert.ok(m, nom);
  let fin = src.indexOf("\n", m.index), corps = src.slice(m.index, fin); if (!/\}[;,]?\s*(\/\/.*)?$/.test(corps)) { fin = /^  \},?$/m.exec(src.slice(fin)).index + fin + 3; corps = src.slice(m.index, fin); }
  const cles = Object.keys(env); return new Function(...cles, `return ({ ${corps.trim().replace(/,$/, "")} }).${nom}`)(...cles.map(k => env[k]));
}
const sac = (...l) => Array.from({ length: 5 }, (_, i) => ({ k: l[i] || "", n: l[i] ? 1 : 0, a: 0, r: 0 }));
const base = o => ({ said: [], notice(t) { this.said.push(t); }, hp: 100, sh: 0, ar: 0, mhp: 100, sl: -1, selectSlot(i) { this.sl = i; }, startHeal(k) { this.pris = k; }, ...o });
const audio = { play() {} };

test("Touche « soin » : les friandises de la saison sont enfin trouvées", () => {
  const quickHeal = methode("public/js/arsenal.js", "quickHeal", { S, audio });
  for (const [k, o] of [["s1_gaufre", { hp: 30 }], ["s1_bubbletea", { hp: 30 }], ["s1_guimauve", { hp: 60 }], ["s1_sorbet", { hp: 60 }], ["s1_granite", { hp: 100 }]]) {
    const g = base({ inv: sac("ar", k), ...o }); quickHeal.call(g); assert.equal(g.pris, k); assert.equal(g.sl, 1);
  }
  const g = base({ inv: sac("bandage"), sh: 60 }); quickHeal.call(g); assert.match(g.said[0], /utile/);
  const v = base({ inv: sac("ar"), hp: 20 }); quickHeal.call(v); assert.match(v.said[0], /Aucun soin/);
});

test("Ranger un autre objet ne coupe plus le rechargement affiché", () => {
  const swapLocal = methode("public/js/arsenal.js", "swapLocal");
  const jeu = () => ({ inv: sac("ar", "bandage", "kit"), ammo: [3, 0, 0, 0, 0], ammoLock: [], sl: 0, reload: { slot: 0 }, rttLock: () => 100, refreshWeapon() {}, cancelReload() { this.reload = null; } });
  const a = jeu(); swapLocal.call(a, 1, 2); assert.ok(a.reload); assert.equal(a.inv[2].k, "bandage");
  const b = jeu(); swapLocal.call(b, 0, 1); assert.equal(b.reload, null); assert.equal(b.sl, 1);
});

test("Escalade, couteaux, braquage : la touche « lâcher » ne casse plus le rechargement", () => {
  const src = "public/js/arsenal.js", noDrop = methode(src, "noDrop", { audio }), dropActive = methode(src, "dropActive", { audio });
  for (const [mode, mutator, permis] of [["escalade", "", false], ["heist", "", false], ["2v2", "knife", false], ["playground", "", true]]) {
    const g = base({ room: { state: { mode, mutator }, sent: 0, send() { this.sent++; } }, inv: sac("ar"), sl: 0, reload: {}, noDrop, cancelReload() { this.reload = null; } });
    dropActive.call(g); assert.equal(!!g.room.sent, permis, mode); assert.equal(!!g.reload, !permis, mode);
  }
});

test("Molette sous stéroïdes : les poings restent", () => {
  const cycleSlot = methode("public/js/arsenal.js", "cycleSlot", { audio }), g = base({ inv: sac("ar", "ak"), horde: { isRoid: () => true }, room: { send() { assert.fail("aucune arme demandée"); } }, selectSlot(i) { this.refus = i; } });
  cycleSlot.call(g, 1); assert.equal(g.refus, 0); assert.equal(g.sl, -1);
});

test("Fiches : adrénaline, stéroïdes, patch, soda et grenade de soin décrivent leur effet, sans NaN ni undefined", () => {
  const statRows = new Function("S", "itemIcon", lit("public/js/weaponui.js").replace(/^import .*$/gm, "").replace(/^export /gm, "") + "\nreturn statRows;")(S, () => "");
  const txt = k => JSON.stringify(statRows(k, S.rarityIdx?.(S.def(k).rarities?.[0]) ?? 0));
  assert.match(txt("adrenaline"), /−50 %/); assert.match(txt("adrenaline"), /\+20 %/); assert.match(txt("superadrenaline"), /1 PV/);
  assert.match(txt("steroids"), /Poings/); assert.match(txt("regenpatch"), /\+50 PV en 10 s/); assert.match(txt("healnade"), /6 PV\/s/); assert.match(txt("soda"), /Saut/);
  for (const k of Object.keys(S.W)) for (const [l, v] of statRows(k, 0)) assert.doesNotMatch(l + v, /NaN|undefined|Infinity|null/, k);
});

test("Mourir sous stéroïdes : l'écran l'apprend, on peut ressortir ses armes à la vague suivante", () => {
  const sent = [], p = { roid: 1 }, h = Object.create(Horde.prototype);
  Object.assign(h, { roids: new Map([["a", Date.now() + 9000]]), checkDefeat() {}, room: { state: { players: new Map([["a", p]]) }, clientOf: () => ({ send: (t, m) => sent.push([t, m]) }) } });
  h.onPlayerDeath("a"); assert.deepEqual(sent[0], ["dch:roid", { ms: 0 }]); assert.equal(p.roid, 0);
  sent.length = 0; h.onPlayerDeath("a"); assert.equal(sent.some(([t]) => t === "dch:roid"), false);
});

test("Achat dans une case : l'arme en train de recharger dans une autre case continue", () => {
  const h = Object.create(Horde.prototype), R = { reloads: new Map([["a", { slot: 0 }]]), stopHeal() {}, drop() {}, clearSlot() {}, setSlot() {}, refreshWeapon() {} }; h.room = R;
  h.swapItem("a", { sl: 0, inv: sac("ar", "ak") }, 1, "smg", 0, 1); assert.ok(R.reloads.has("a"));
  h.swapItem("a", { sl: 0, inv: sac("ar", "ak") }, 0, "smg", 0, 1); assert.ok(!R.reloads.has("a"));
});

test("Atouts : la rangée de chiffres d'un clavier AZERTY choisit la carte, et écrire dans la discussion n'en choisit aucune", () => {
  const src = /this\.perkKeys \|\|= (e => \{[\s\S]*?\n?[^\n]*pickPerk[^\n]*\});/.exec(lit("public/js/dch.js"))[1];
  const g = { offer: { ids: ["x", "y", "z"] }, dom: {}, pickPerk(id) { this.pris = id; } }, f = new Function(`return ${src}`).call(g), ev = o => ({ preventDefault() {}, stopPropagation() {}, ...o });
  f(ev({ key: "é", code: "Digit2" })); assert.equal(g.pris, "y"); g.pris = null;
  f(ev({ key: "1", code: "Digit1", target: { tagName: "INPUT" } })); assert.equal(g.pris, null);
  f(ev({ key: "3", code: "Numpad3" })); assert.equal(g.pris, "z");
});

test("Deux soins lents d'affilée s'additionnent, et le bonus de soin n'est plus perdu", () => {
  const src = lit("src/rooms/PlaygroundRoom.js"), bloc = /if \(H\.regen\) \{[^\n]*\n([\s\S]*?)\n      \}/.exec(src)[1], envois = [];
  const f = new Function("H", "sid", "fx", "client", bloc), r = { regens: new Map() }, c = { send: (_t, m) => envois.push(m) }, H = S.def("regenpatch").heal;
  f.call(r, H, "a", { healPower: 1.2 }, c); assert.equal(r.regens.get("a").left, 60); assert.ok(envois[0].ms >= 12000);
  f.call(r, H, "a", {}, c); assert.equal(r.regens.get("a").left, 110); assert.ok(envois[1].ms >= 22000); assert.equal(envois[1].n, 5);
});

test("Comptes à rebours de la Décharge : justes même avec une horloge de PC décalée", () => {
  const now = methode("public/js/dch.js", "now"), serveur = Date.now() - 45000, skew = ((Date.now() >>> 0) - (serveur >>> 0)) | 0;
  assert.ok(Math.abs(now.call({ skew }) - serveur) < 50);
});

test("Rien ne reste d'un état passé : rafale, pose de pompe, saut du soda, carte ouverte pendant les tirs", () => {
  const g = lit("public/js/game.js"), a = lit("public/js/arsenal.js"), hp = methode("public/js/game.js", "updateHpUi");
  assert.doesNotMatch(String(hp), /worldMap/); assert.match(g, /this\.regenUntil = this\.jumpUntil = 0/); assert.doesNotMatch(g, /\|\| this\.healing \|\|/);
  assert.match(a, /this\.pumpT = -1; this\.inBurst = false;\n\s+this\.me\.setReloadState\(null\)/); assert.ok(PlaygroundRoom.prototype.onThrow);
});
