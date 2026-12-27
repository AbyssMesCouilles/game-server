// Prime à l'hélicoptère (serveur) et journal de la partie (faits retenus, édition).
const test = require("node:test"), assert = require("node:assert/strict"), path = require("node:path");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");
const { buildSync } = require("esbuild");

function salle(extra = {}) {
  const sent = [], drops = [];
  return Object.assign(Object.create(null), { state: { mode: "playground", players: new Map([["a", {}]]) }, M: { spots: [[5, 0, 5]] }, groundBelow: () => 0, enabled: ["ar", "ak", "sniper_heavy", "rpg", "deagle", "minigun"], dropAt: Date.now() + 9e5,
    broadcast: (k, m) => sent.push(m), drop: (...a) => drops.push(a), sent, drops, heliDown: PlaygroundRoom.prototype.heliDown, step: PlaygroundRoom.prototype.stepAirdrop }, extra);
}
test("Prime : la caisse arrive après la chute, avec une seule arme, un soin et deux protections", () => {
  const r = salle(); r.heliDown("Léo", 5); const t = Date.now();
  r.step(t + 5000); assert.equal(r.sent.length, 0); // l'épave n'est pas encore au sol
  r.step(t + 7600); assert.deepEqual([r.sent[0].phase, r.sent[0].by, r.sent[0].ms], ["soon", "Léo", 14000]);
  r.step(t + 7600 + 8100); assert.equal(r.sent[1].phase, "fall");
  r.step(t + 7600 + 14100); assert.equal(r.sent[2].phase, "land");
  assert.equal(r.drops.length,4);
  assert.ok(r.drops[0][5]>=2 && r.drops[0][5]<=4);
  assert.ok(["kit","bandage"].includes(r.drops[1][0]));
  assert.ok(["shield_big","vest"].includes(r.drops[2][0]));
  assert.equal(r.drops[3][0],"shield_small");
  assert.equal(r.bounty, null); assert.equal(r.airdrop, null);
});
test("Prime : elle attend la fin d'un largage en cours, et n'existe qu'en Playground", () => {
  const r = salle(), t = Date.now(); r.airdrop = { x: 1, z: 1, land: t + 9000, fell: false }; r.heliDown("Léo", 0);
  r.step(t + 4000); assert.ok(!r.sent.some(m => m.phase === "soon")); r.step(t + 9100); r.step(t + 9200); assert.equal(r.sent.at(-1).by, "Léo");
  const m = salle(); m.state.mode = "1v1"; m.heliDown("Léo", 5); assert.equal(m.bounty, undefined);
});
const code = buildSync({ entryPoints: [path.join(__dirname, "../public/js/journal.js")], bundle: true, write: false, format: "cjs", platform: "node", plugins: undefined }).outputFiles[0].text;
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {};
const mod = { exports: {} }; new Function("module", "exports", "require", code)(mod, mod.exports, require); const { Journal } = mod.exports;
function partie() {
  const players = new Map([["a", { name: "Léo", skin: "x", kills: 0, deaths: 0, shots: 0, hits: 0 }], ["b", { name: "Max", skin: "y", kills: 0, deaths: 0, shots: 0, hits: 0 }]]);
  return { players, j: new Journal({ room: { state: { players } }, world: { map: { name: "Ville" } } }) };
}
test("Journal : rien de gênant, pas d'édition", () => { assert.equal(partie().j.edition(), null); });
test("Journal : la poêle passe avant le reste, le joueur parti garde son article", () => {
  const { j, players } = partie(); j.kill({ killer: "Max", victim: "Léo", victimSid: "a", weapon: "pan" }); j.kill({ killer: "Léo", victim: "Max", victimSid: "b", weapon: "ar" }); players.get("b").deaths = 1; j.snap();
  players.delete("a"); const e = j.edition(); assert.equal(e.stories[0].name, "Léo"); assert.match(e.stories[0].title, /poêle/); assert.equal(e.stories[0].skin, "x"); assert.equal(e.stories.length, 2);
});
test("Journal : chute, explosion et réapparition volontaire", () => {
  const { j } = partie(); j.kill({ killer: "Max", victim: "Max", victimSid: "b", self: true, weapon: "respawn" }); assert.equal(j.edition(), null);
  j.kill({ killer: "La mer", victim: "Max", victimSid: "b", weapon: "void" }); assert.match(j.edition().stories[0].title, /Gravité 1, Max 0/);
  j.kill({ killer: "Max", victim: "Max", victimSid: "b", self: true, weapon: "rocket" }); assert.match(j.edition().stories[0].title, /exploser/);
});
