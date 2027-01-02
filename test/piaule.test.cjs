// La piaule : catalogue, pièce sauvegardée, droits de l'hôte, achats, musique datée par la salle.
const test = require("node:test"), assert = require("node:assert"), path = require("path"), W = path.join(__dirname, "..");
const P = require(W + "/shared/piaule"), accounts = require(W + "/src/accounts"), progression = require(W + "/src/progression");
progression.record = () => []; accounts.save = () => {};
const { PiauleRoom, parHote } = require(W + "/src/rooms/PiauleRoom");
const compte = (id, o = {}) => ({ id, name: "J" + id, token: "t" + id, skin: "default", bag: "none", coins: 1000, unlocked: {}, stats: {}, friends: [], incoming: [], outgoing: [], ...o });
/** Salle sans réseau ; l'horloge se déclenche à la main. */
function salle(acc) {
  accounts.byToken.set(acc.token, acc); const r = Object.create(PiauleRoom.prototype), H = {}, minuteurs = new Set(); Object.defineProperty(r, "roomId", { value: "r" + acc.id }); Object.assign(r, { setPrivate() {}, setPatchRate() {}, setSimulationInterval() { this.tourne = true; }, onMessage: (k, f) => { H[k] = f; }, disconnect: async () => {} });
  Object.defineProperty(r, "clients", { value: [], writable: true }); Object.defineProperty(r, "clock", { value: { setTimeout(f, ms) { const t = { f, ms, clear() { minuteurs.delete(t); } }; minuteurs.add(t); return t; } } });
  r.broadcast = (k, m, o) => { for (const c of r.clients) if (c !== o?.except) c.send(k, m); }; r.onCreate({ token: acc.token });
  const entre = a => { accounts.byToken.set(a.token, a); const c = { sessionId: "s" + a.id + r.clients.length, recu: [], send(k, m) { this.recu.push([k, m]); }, sendBytes(k, m) { this.recu.push([k, m]); }, leave() {}, dernier(k) { return this.recu.filter(x => x[0] === k).at(-1)?.[1]; } }; r.onAuth(c, { token: a.token }); r.clients.push(c); r.onJoin(c, {}, a); return c; };
  const dit = (c, k, m) => { r.freins.clear(); H[k](c, m); }; return { r, entre, dit, minuteurs };
}
test("chaque objet du catalogue est complet et unique", () => {
  assert.equal(new Set(P.LISTE.map(o => o.id)).size, P.LISTE.length); const R = new Set(P.RAYONS.map(r => r[0]));
  for (const o of P.LISTE) { assert.ok(R.has(o.cat), o.nom); assert.ok("SPMHT".includes(o.pose), o.nom); assert.ok(Number.isInteger(o.prix) && o.prix >= 0, o.nom); } assert.ok(P.LISTE.filter(o => !o.prix).length >= 12, "de quoi meubler gratuitement");
});
test("une pièce pleine tient largement dans la copie du compte", () => { const p = P.neuve(); p.o = Array.from({ length: P.LIMITES.objets }, () => ["ca1", -249, 100, -249, 359, 23, 250]); assert.ok(JSON.stringify(P.relit(p)).length < 30000); assert.equal(P.relit(p).o.length, P.LIMITES.objets); });
test("une sauvegarde abîmée redonne une pièce valable", () => { for (const x of [null, 5, {}, { t: 99, o: "x", m: [1] }, { o: [["inconnu", 0, 0, 0, 0, 0, 100], ["ca1", NaN, 0, 0, 0, 0, 100]] }]) { const p = P.relit(x); assert.ok(P.TAILLES[p.t]); assert.equal(p.m.length, 4); assert.equal(p.o.length, 0); } });
test("l'hôte pose, déplace, retire ; rien de pas acheté, rien hors de la pièce", () => {
  const a = compte("1"), { r, entre, dit } = salle(a), c = entre(a); dit(c, "pose", { o: ["ca1", 0, 0, 0, 0, 0, 100], n: 1 }); assert.equal(r.o.size, 1); const k = c.dernier("pose").k;
  dit(c, "pose", { k, o: ["ca1", 50, 0, 0, 90, 3, 100] }); assert.equal(r.o.size, 1); assert.equal(r.o.get(k)[1], 50); dit(c, "pose", { o: ["ca2", 0, 0, 0, 0, 0, 100], n: 2 }); assert.equal(r.o.size, 1); assert.equal(c.dernier("refus").n, 2); dit(c, "pose", { o: ["ca1", 9999, 0, 0, 0, 0, 100], n: 3 }); assert.equal(r.o.size, 1);
  dit(c, "ote", [k]); assert.equal(r.o.size, 0);
});
test("un achat débite une seule fois, et jamais à découvert", () => { const a = compte("2", { coins: 130 }), { entre, dit } = salle(a), c = entre(a); dit(c, "achat", "ca2"); assert.equal(a.coins, 10); dit(c, "achat", "ca2"); assert.equal(a.coins, 10); dit(c, "achat", "ca3"); assert.equal(a.coins, 10); assert.equal(c.dernier("achat").ok, 0); assert.deepEqual(a.unlocked.deco, ["ca2"]); dit(c, "achat", "__proto__"); assert.equal(a.coins, 10); });
test("un visiteur non invité reste dehors ; un invité regarde sans toucher", () => {
  const a = compte("3"), b = compte("4"), { r, entre, dit } = salle(a), c = entre(a); assert.throws(() => entre(b)); r.invites.add("4"); const v = entre(b); assert.equal(v.dernier("bonjour").chef, false); assert.equal(v.dernier("bonjour").deco, null);
  dit(v, "pose", { o: ["ca1", 0, 0, 0, 0, 0, 100] }); dit(v, "peint", { ou: "s", r: ["uni", 4] }); dit(v, "mus", { op: "joue", p: { sha: "jeu:nuit", dur: 60 } }); dit(v, "achat", "ca2"); dit(v, "taille", 0); assert.equal(r.o.size, 0); assert.equal(r.p.s[1], 0); assert.equal(r.mus, null); assert.equal(a.coins, 1000); assert.equal(b.coins, 1000);
  dit(c, "dehors", v.sessionId); assert.ok(!r.invites.has("4")); r.onLeave(c); assert.ok(r.finie); r.onDispose(); assert.ok(!parHote.has("3"));
});
test("annuler un grand ménage repose tout d'un coup", () => { const a = compte("10"), { r, entre, dit } = salle(a), c = entre(a); for (let i = 0; i < P.LIMITES.objets + 3; i++) dit(c, "pose", { o: ["ca1", i % 200, 0, 0, 0, 0, 100], n: i + 1 }); assert.equal(r.o.size, P.LIMITES.objets); assert.match(c.dernier("refus").raison, /pleine/); });
test("la pièce est rangée dans le compte", () => { const a = compte("5"), { r, entre, dit } = salle(a), c = entre(a); dit(c, "pose", { o: ["ca1", 10, 0, 20, 0, 5, 120] }); dit(c, "peint", { ou: "m", r: ["uni", 7], i: [1] }); assert.ok(r.tourne, "l'horloge de la salle doit tourner"); r.onDispose(); const p = P.relit(a.piaule); assert.deepEqual(p.o, [["ca1", 10, 0, 20, 0, 5, 120]]); assert.deepEqual(p.m[1], ["uni", 7]); assert.deepEqual(p.m[0], ["uni", 0]); });
test("musique : un arrivant tombe au même moment, pause et suite tenues par la salle", () => {
  const a = compte("6"), b = compte("7"), { r, entre, dit, minuteurs } = salle(a), c = entre(a), vrai = Date.now; let t = vrai(); Date.now = () => t; try {
    dit(c, "mus", { op: "joue", p: { sha: "jeu:nuit", titre: "Un", dur: 60 } }); dit(c, "mus", { op: "suivant", p: { sha: "jeu:sieste", titre: "Deux", dur: 50 } }); t += 20350; r.invites.add("7"); const v = entre(b), m = v.dernier("bonjour").mus; assert.ok(Math.abs((t - m.p.debut) / 1000 - 20) < .001);
    dit(c, "mus", { op: "pause" }); t += 9000; assert.ok(Math.abs(r.position(t) - 20) < .001); dit(c, "mus", { op: "reprend" }); t += 250; assert.ok(Math.abs(r.position(t) - 20) < .001); const f = [...minuteurs].find(x => x === r.fin); t = r.mus.debut + 60000; f.f(); assert.equal(r.mus.p.titre, "Deux"); assert.equal(v.dernier("mus").p.titre, "Deux"); dit(c, "mus", { op: "regles", vol: 35 }); assert.equal(v.dernier("mus").vol, 35);
    dit(c, "mus", { op: "joue", p: { sha: "../etc", dur: 60 } }); assert.equal(r.mus.p.titre, "Deux");
  } finally { Date.now = vrai; }
});
test("un morceau n'est transmis qu'à celui qui l'a demandé", () => {
  const a = compte("8"), b = compte("9"), { r, entre, dit } = salle(a), c = entre(a); r.invites.add("9"); const v = entre(b), sha = "a".repeat(64); dit(c, "mus", { op: "joue", p: { sha, titre: "x", dur: 60 } }); const bout = (i, q = v.sessionId) => { const h = Buffer.from(JSON.stringify({ a: q, sha, i, n: 9 })), l = Buffer.alloc(2); l.writeUInt16BE(h.length); return Buffer.concat([l, h, Buffer.alloc(100)]); };
  r.passe(bout(0)); assert.equal(v.dernier("bout"), undefined); dit(v, "morceau?", { sha, i: 0, n: 4 }); assert.equal(c.dernier("veut").i, 0); r.passe(bout(0)); assert.ok(v.dernier("bout")); const n = v.recu.length; r.passe(bout(7)); r.passe(Buffer.alloc(3)); assert.equal(v.recu.length, n); dit(v, "morceau?", { sha: "b".repeat(64), i: 0, n: 4 }); assert.equal(c.recu.filter(x => x[0] === "veut").length, 1);
});
