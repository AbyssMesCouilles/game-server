// Attrape-cochon : chronos, gestes, messages faux, arènes, et des manches entières jouées par des robots.
const test = require("node:test"), assert = require("node:assert/strict"), path = require("path");
const AC = require("../shared/attrapeCochon"), COCHONS = require("../shared/cochons"), { REGLES } = AC;
const { partie } = require("./attrapeCochon-salle.cjs"), log = console.log; console.log = () => {}; const maps = require("../src/maps"); console.log = log;
const { AttrapeCochon } = require("../src/cochon/partie"), { CARTES, finit } = require("../tools/cartes-cochon.cjs");

/** Petite salle : deux joueurs posés où l'on veut, le temps avance à la demande. */
function salle(carte = "petitdej", n = 2) {
  const M = maps.get("cochon-" + carte), S = { t: 2e12, ev: [], H: {} }, vrai = Date.now; Date.now = () => S.t; S.fin = () => { Date.now = vrai; };
  const R = S.R = { M, boxes: M.boxes, alive: () => true, gravK: 1, state: { players: new Map(), phase: "live", round: 0 }, rtt: new Map(), history: new Map(), bursts: new Map(), stuns: new Map(), accs: new Map(), onMessage: (k, f) => { S.H[k] = f; }, broadcast: (k, m) => S.ev.push(k === "c:ev" ? m : { k, ...m }), clientOf: s => ({ sessionId: s, send: (k, m) => S.ev.push({ a: s, ...m }) }), flushMovement() {}, refreshWeapon() {}, clearSlot() {}, sweetForget() {}, notifyNews() {}, stun() {}, ready: () => true, rewindFor: () => 0, posAt: s => R.state.players.get(s), canReach: () => true, groundBelow: () => 0, chooseSpawn: () => M.spawns[0] };
  const G = S.G = new AttrapeCochon(R); S.J = [];
  for (let i = 0; i < n; i++) { const p = { id: "a" + i, name: "J" + i, x: 0, y: 0, z: 0, ry: 0, anim: "idle" }; R.state.players.set("s" + i, p); G.arrive("s" + i, { id: p.id, name: p.name }, p); S.J.push(p); }
  S.avance = ms => { const f = S.t + ms; while (S.t < f) { S.t += Math.min(33, f - S.t); G.step(S.t); } }; S.dit = (i, m) => S.H["c:g"]({ sessionId: "s" + i }, m); S.vu = k => S.ev.some(e => e.k === k);
  S.avance(4200); assert.equal(R.state.phase, "live"); S.J.forEach((p, i) => Object.assign(p, { x: 1 + i * 6, y: 0, z: -3 })); S.garde = i => G.J.get("a" + i).garde; return S;
}
test("le mode ferme avec le passe cochons", () => {
  assert.equal(AC.ouvert(COCHONS.FIN - 1), true); assert.equal(AC.ouvert(COCHONS.FIN), false);
  assert.deepEqual([...AC.IDS].sort(), COCHONS.REWARDS.filter(r => r.type === "bag").map(r => r.id).sort());
});
test("chaque chrono monte en main et redescend seconde pour seconde, sans jamais repartir de zéro d'un coup", () => {
  const S = salle(); try {
    S.G.donne("s0"); S.G.gestes.prochaine = Infinity; S.avance(14000); assert.ok(Math.abs(S.garde(0) - 14000) < 80, "14 s tenues : " + S.garde(0));
    S.G.donne("s1", { vol: "s0", g: "plonge" }); S.G.gestes.prochaine = Infinity; S.avance(5000); assert.ok(Math.abs(S.garde(0) - 9000) < 120, "5 s plus tard, il en reste 9 : " + S.garde(0)); assert.ok(Math.abs(S.garde(1) - 5000) < 80);
    S.G.donne("s0", { vol: "s1", g: "plonge" }); S.G.gestes.prochaine = Infinity; S.avance(6200); assert.equal(S.R.state.phase, "fete"); assert.equal(S.G.J.get("a0").manches, 1); assert.ok(S.ev.some(e => e.k === "c:manche" && e.sid === "s0" && e.cause === "garde"));
  } finally { S.fin(); }
});
test("un plongeon ébranle la prise, le deuxième arrache ; protégé, rien ne se passe", () => {
  const S = salle(); try {
    S.G.donne("s0"); S.G.gestes.prochaine = Infinity; Object.assign(S.J[1], { x: 1, z: -4.2 });
    S.dit(1, { g: "plonge", ry: 0 }); S.avance(700); assert.equal(S.G.E.tenu, "s0", "protégé juste après la prise");
    S.avance(2000); S.dit(1, { g: "plonge", ry: 0 }); S.avance(300); assert.equal(S.G.E.tenu, "s0"); assert.ok(S.G.prise < 62, "prise " + S.G.prise);
    S.avance(2000); S.dit(1, { g: "plonge", ry: 0 }); S.avance(300); assert.equal(S.G.E.tenu, "s1"); assert.ok(S.vu("vole"));
  } finally { S.fin(); }
});
test("tacle et bombe font lâcher, la ruade se pare au bon moment", () => {
  const S = salle(); try {
    S.G.donne("s0"); S.avance(900); Object.assign(S.J[1], { x: 1, z: -3.6, anim: "slide" }); S.avance(70); assert.equal(S.G.E.tenu, ""); assert.ok(S.ev.some(e => e.k === "perd" && e.g === "tacle")); S.J[1].anim = "run";
    S.avance(1800); S.G.donne("s0"); S.avance(900); Object.assign(S.J[1], { x: 1.5, y: 3, z: -3 }); S.dit(1, { g: "bombe", ry: 0 }); S.avance(200); S.J[1].y = 0; S.dit(1, { g: "choc" }); assert.ok(S.ev.some(e => e.k === "perd" && e.g === "bombe"));
    S.J[1].x = 15; S.avance(1800); S.G.donne("s0"); S.G.gestes.prochaine = S.t + 800; S.avance(700); S.dit(0, { g: "serre" }); S.avance(500); assert.ok(S.ev.some(e => e.k === "ruadeFin" && e.ok === 1)); assert.ok(S.G.prise > 90);
  } finally { S.fin(); }
});
test("les messages faux ne cassent rien et un joueur coupé lâche le cochon", () => {
  const S = salle(); try {
    for (const m of [null, 3, "x", {}, { g: "zzz" }, { g: "plonge" }, { g: "plonge", ry: NaN }, { g: "prend", ry: "a" }, { g: "choc" }, { g: "__proto__", ry: 1 }]) S.H["c:g"]({ sessionId: "s0" }, m); S.H["c:g"]({ sessionId: "inconnu" }, { g: "prend", ry: 0 }); S.H["c:t"]({ sessionId: "s0" }, { i: 99 }); S.H["c:t"]({ sessionId: "s0" }, null); S.avance(200);
    S.G.donne("s0"); S.G.coupe("s0"); assert.equal(S.G.E.tenu, ""); S.avance(300); assert.equal(S.R.state.phase, "live");
    S.G.donne("s1"); S.R.state.players.delete("s0"); S.G.parti("s0"); assert.equal(S.R.state.phase, "end"); assert.ok(S.ev.some(e => e.k === "ffa" && e.forfeit === 1 && e.sid === "s1"));
  } finally { S.fin(); }
});
for (const k of Object.keys(CARTES)) {
  test("arène " + k + " : tout est accessible, fichier à jour", () => {
    const r = finit(CARTES[k]()); assert.deepEqual(r.err, []); assert.deepEqual(JSON.parse(r.txt), JSON.parse(require("fs").readFileSync(path.join(__dirname, "../public/data/maps/cochon-" + k + ".json"), "utf8")));
    const D = r.m.cochon; assert.ok(D.tremplins.length >= 4 && D.boosts.length >= 3 && D.graphe.points.length >= 16); assert.ok(r.m.spawns.length >= 8);
  });
  test("arène " + k + " : des robots jouent jusqu'au bout", () => { const s = partie(k, 3, 6); assert.ok(s.dur.length === 6, "manches finies : " + s.dur.length); assert.ok(s.dur.every(d => d <= REGLES.CAP + 100)); assert.ok(s.cout / s.tours < .5); });
}
