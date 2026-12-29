// Coupures, retours, deux onglets, sauvegardes et commerces : un test par correctif.
const os = require("os"), path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const FICHIER = path.join(os.tmpdir(), `retour-${process.pid}.json`);
process.env.ACCOUNTS_FILE = FICHIER; delete process.env.DATABASE_URL;
const test = require("node:test"), assert = require("node:assert/strict");
const { Server } = require("colyseus"), { Client } = require("colyseus.js");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom"), { SocialRoom } = require("../src/rooms/SocialRoom");
const accounts = require("../src/accounts"), registry = require("../src/registry"), SH = require("../shared/shops"), { Shops } = require("../src/shops");
const PORT = Number(process.env.PORT_TEST) || 5121, pause = ms => new Promise(r => setTimeout(r, ms));
const jusqua = async (f, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) assert.fail("trop long : " + f); await pause(20); } };
let serveur; const url = "ws://127.0.0.1:" + PORT;
test.before(async () => { serveur = new Server(); serveur.define("playground", PlaygroundRoom); serveur.define("social", SocialRoom); await serveur.listen(PORT, "127.0.0.1"); });
test.after(async () => { await serveur.gracefullyShutdown(false).catch(() => {}); for (const f of fs.readdirSync(os.tmpdir())) if (f.startsWith(path.basename(FICHIER))) fs.unlinkSync(path.join(os.tmpdir(), f)); });
const muet = r => { r.onMessage("*", () => {}); r.onLeave(() => {}); return r; };
const partie = async (nom, o = {}) => { const acc = await accounts.login(null, nom), c = new Client(url), r = muet(await c.create("playground", { token: acc.token, map: "conteneur", ...o })); return { acc, c, r, salle: registry.rooms.get(r.roomId) }; };

test("deux onglets : la place de l'ancien est rendue tout de suite, les scores suivent", async () => {
  const { acc, c, r, salle } = await partie("Onglets"), vieux = r.sessionId; salle.state.players.get(vieux).kills = 7;
  const r2 = muet(await c.joinById(r.roomId, { token: acc.token })); await jusqua(() => !salle.accs.has(vieux), 3000);
  assert.equal(salle.state.players.size, 1); assert.equal(salle.state.players.get(r2.sessionId).kills, 7); await r2.leave();
});
test("coupure puis page rechargée : l'ancien onglet ne revient pas en fantôme", async () => {
  const { acc, c, r, salle } = await partie("Fantome"), jeton = r.reconnectionToken; r.connection.close(); await jusqua(() => salle.clients.length === 0);
  const r2 = muet(await c.joinById(r.roomId, { token: acc.token })); await pause(100);
  await assert.rejects(c.reconnect(jeton)); assert.equal(salle.clients.length, 1); await r2.leave();
});
test("coupure courte : même joueur, et le chariot élévateur n'est plus bloqué", async () => {
  const { c, r, salle } = await partie("Chariot"), sid = r.sessionId, V = { driver: sid }; salle.state.players.get(sid).kills = 3;
  const vrai = salle.releaseVehicle; let rendu = 0; salle.releaseVehicle = s => { if (s === sid) { rendu++; V.driver = ""; } return vrai.call(salle, s); };
  const jeton = r.reconnectionToken; r.connection.close(); await jusqua(() => rendu > 0); assert.equal(V.driver, "");
  const r2 = muet(await c.reconnect(jeton)); assert.equal(r2.sessionId, sid); assert.equal(salle.state.players.get(sid).kills, 3); await r2.leave();
});
test("Escalade : recharger la page garde l'arme atteinte", async () => {
  const { acc, c, r, salle } = await partie("Escalade", { mode: "escalade" }); assert.equal(salle.state.mode, "escalade"); salle.state.players.get(r.sessionId).gg = 5; salle.allow(acc.id);
  const r2 = muet(await c.joinById(r.roomId, { token: acc.token })), p = salle.state.players.get(r2.sessionId);
  if (!p.spec) { assert.equal(p.gg, 5); assert.equal(p.inv[0].k, salle.order[5]); } else assert.fail("spectateur"); await r2.leave();
});
test("Décharge : recharger la page garde ferraille, sac et ne ranime pas", async () => {
  const { acc, c, r, salle } = await partie("Decharge", { mode: "decharge", map: "decharge" }); assert.ok(salle.horde); const p = salle.state.players.get(r.sessionId);
  p.scrap = 840; p.hp = 31; salle.setSlot(p, 1, "shotgun", 2, 3, 1, r.sessionId); salle.horde.perks.set(r.sessionId, { essai: 2 });
  const r2 = muet(await c.joinById(r.roomId, { token: acc.token })), q = salle.state.players.get(r2.sessionId);
  assert.equal(q.scrap, 840); assert.equal(q.hp, 31); assert.equal(q.inv[1].k, "shotgun"); assert.equal(q.inv[1].a, 3); assert.equal(salle.horde.perks.get(r2.sessionId).essai, 2);
  q.dead = true; const r3 = muet(await c.joinById(r.roomId, { token: acc.token })); assert.equal(salle.state.players.get(r3.sessionId).dead, true); await r3.leave();
});
test("salon : après une coupure, on retrouve son salon et son rôle de chef", async () => {
  const A = await accounts.login(null, "ChefSalon"), B = await accounts.login(null, "AmiSalon"), c = new Client(url), join = a => c.joinOrCreate("social", { token: a.token, name: a.name }).then(muet);
  const a = await join(A), b = await join(B), S = require("colyseus").matchMaker.getRoomById?.(a.roomId) || registry.social; assert.ok(S);
  const party = S.parties.get(S.online.get(A.id).partyId); S.joinParty(B, party); assert.equal(party.members.size, 2);
  a.connection.close(); await jusqua(() => !S.online.has(A.id)); assert.equal(party.leader, B.id);
  const a2 = await join(A); assert.equal(S.online.get(A.id).partyId, party.id); assert.equal(party.leader, A.id);
  await a2.leave(); await jusqua(() => !S.online.has(A.id)); const a3 = await join(A); assert.notEqual(S.online.get(A.id).partyId, party.id, "départ voulu : salon neuf"); await a3.leave(); await b.leave();
});
test("comptes : un fichier abîmé n'est jamais écrasé, la copie de secours prend le relais", () => {
  const f = FICHIER + ".essai.json", code = `const a=require(${JSON.stringify(path.join(__dirname, "../src/accounts"))});Promise.resolve(a.ready).then(async()=>{if(process.argv[1])await a.login(null,process.argv[1]);console.log("N="+[...a.byId.values()].map(x=>x.name).join());setTimeout(()=>process.exit(0),900)})`;
  const va = n => /N=(.*)/.exec(execFileSync(process.execPath, ["-e", code, ...(n ? [n] : [])], { env: { ...process.env, ACCOUNTS_FILE: f }, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[1].trim();
  assert.equal(va("Alice"), "Alice"); assert.equal(va(), "Alice"); fs.writeFileSync(f, '[{"id":"coup'); assert.equal(va("Bob"), "Alice,Bob"); assert.equal(va(), "Alice,Bob");
  assert.ok(fs.readdirSync(os.tmpdir()).some(x => x.startsWith(path.basename(f) + ".abime-")));
});
test("comptes : une écriture refusée est retentée toute seule", async () => {
  const acc = await accounts.login(null, "Retente"); await pause(700); const vrai = fs.rename; let refus = 0; fs.rename = (a, b, f) => { fs.rename = vrai; refus++; f(Object.assign(new Error("EPERM"), { code: "EPERM" })); };
  acc.essai = 42; accounts.save(acc); await jusqua(() => refus === 1); await jusqua(() => fs.readFileSync(FICHIER, "utf8").includes('"essai":42'), 8000);
});

const comptoir = () => {
  const J = (x = 0) => ({ x, y: 0, z: 0, hp: 40, sh: 0, mhp: 100, team: -1 }), a = J(), b = J(1), env = [], room = { state: { mode: "playground", players: new Map([["a", a], ["b", b]]) }, regens: new Map(), broadcast() {}, drop() {}, clientOf: sid => ({ send: (t, m) => env.push([sid, t, m]) }) };
  const L = [["x", "pharmacie", 0], ["p", "poste", 0], ["c", "commissariat", 0], ["k", "arcade", 0], ["e", "ecole", 0], ["loin", "cafe", 60]].map(([id, type, x]) => ({ id, type, nom: id, x, y: 0, z: 0 }));
  const s = new Shops(room, L), der = t => env.filter(e => e[0] === "a" && e[1] === t).at(-1)?.[2]; return { a, b, s, env, der, room };
};
test("commerces : appuyer pendant une attente n'efface plus la jauge", () => { const { s, der } = comptoir(); s.achat("a", { id: "x", art: "traitement" }); s.achat("a", { id: "x", art: "pansement" }); assert.ok(s.de("a").att); assert.equal(der("shopEnd").k, 1); });
test("commerces : le repère du colis revient après les caméras", () => { const { s, der } = comptoir(); s.achat("a", { id: "p", art: "colis" }); s.achat("a", { id: "c", art: "indic" }); s.step(Date.now()); assert.match(der("shopGuide").txt, /Adversaire/); s.step(Date.now() + 12100); assert.match(der("shopGuide").txt, /Colis/); });
test("commerces : personne sur les caméras, ni prix ni attente", () => { const { s, room } = comptoir(); room.state.players.delete("b"); s.achat("a", { id: "c", art: "indic" }); assert.equal(s.de("a").n, SH.DEPART); assert.equal(s.de("a").cd.size, 0); });
test("commerces : braquage raté, la caisse reste pleine ; deux braqueurs, un seul à la fois", () => { const { a, s, env } = comptoir(); s.achat("a", { id: "x", art: "braquer" }); s.achat("b", { id: "x", art: "braquer" }); assert.match(env.at(-1)[2].txt, /déjà/); a.dead = true; s.step(Date.now()); assert.ok(s.caisses.get("x") - Date.now() <= 15000); });
test("commerces : retour après coupure, attente et colis réaffichés", () => { const { s, env, der } = comptoir(); s.achat("a", { id: "p", art: "colis" }); s.achat("a", { id: "x", art: "traitement" }); env.length = 0; s.ouvre("a"); assert.match(der("shopGuide").txt, /Colis/); assert.ok(der("shopWait").ms > 2000); });
test("commerces : question sans réponse, elle se ferme", () => { const { s, der } = comptoir(); s.achat("a", { id: "e", art: "quiz" }); s.step(Date.now() + 15100); assert.equal(s.de("a").quiz, null); assert.deepEqual(der("shopEnd"), { ok: false, txt: "Trop tard." }); });
test("commerces : arcade annulée par la latence, partie remboursée", () => { const { s } = comptoir(); s.achat("a", { id: "k", art: "jeu" }); s.de("a").jeu.t -= 2000; s.achat("a", { stop: 0.5 }); assert.equal(s.de("a").n, SH.DEPART); });
test("commerces : étourdi, l'attente est interrompue ; mort, on sait ce qui est perdu", () => { const { a, s, der } = comptoir(); s.achat("a", { id: "x", art: "traitement" }); a.stunned = true; s.step(Date.now() + 3100); assert.equal(a.hp, 40); a.stunned = false; s.achat("a", { id: "p", art: "colis" }); a.dead = true; s.step(Date.now()); assert.equal(der("shopEnd").txt, "Colis perdu."); });
