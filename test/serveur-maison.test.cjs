// Serveur maison : recherche d'une entrée Cloudflare plus proche, sans jamais déranger un joueur connecté.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const src = fs.readFileSync(require("path").join(__dirname, "../tools/host.js"), "utf8").replace(/\r/g, "");
const pris = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
function monde({ rtt = 51, neuf = 20, online = 0, refuse = false } = {}) {
  const J = { ouverts: 0, morts: [], annonces: 0, online }, proc = n => ({ n, on() {}, kill() { J.morts.push(n); } });
  const c = vm.createContext({
    console, Date, URL, PORT: 2580, stopping: false, J, log() {}, warn() {}, writeStatus() {}, tellSelf() {}, online() {}, setTimeout: f => f(),
    trop: e => /429/.test(e.message), stats: async () => ({ online: J.online }), edgeOf: async () => "Genève", waitDns: async () => true, waitHealth: async () => true,
    selfRtt: async () => neuf, announce: async () => { J.annonces++; }, useTunnel: async () => {},
    startTunnel: async () => { J.ouverts++; if (refuse) throw new Error("429 Too Many Requests"); return { proc: proc("neuf" + J.ouverts), url: "https://neuf" + J.ouverts + ".trycloudflare.com" }; },
  });
  c.vieux = { proc: proc("vieux"), url: "https://vieux.trycloudflare.com", rtt };
  vm.runInContext('let tunnelProc = null, wsUrl = "", tunnelInfo = "", tunnelRtt = null;' + pris("const BON = 35", "\nlet tunnelInfo") + "\n" + pris("function adopte(", "\n/** Tunnel ouvert") + "\nadopte(1, vieux);", c);
  return { J, va: () => vm.runInContext("rapproche(1)", c), lit: e => vm.runInContext(e, c) };
}
test("entrée lointaine et personne : on passe à la plus proche, l'ancienne est fermée après l'annonce", async () => {
  const m = monde(); await m.va(); assert.equal(m.lit("wsUrl"), "wss://neuf1.trycloudflare.com"); assert.equal(m.lit("tunnelRtt"), 20); assert.equal(m.J.annonces, 1); assert.deepEqual(m.J.morts, ["vieux"]);
  await m.va(); assert.equal(m.J.ouverts, 1);
});
test("quelqu'un est connecté : rien ne bouge", async () => { const m = monde({ online: 1 }); await m.va(); assert.equal(m.J.ouverts, 0); assert.equal(m.lit("wsUrl"), "wss://vieux.trycloudflare.com"); });
test("pas mieux : on garde l'ancienne et on ferme l'essai", async () => { const m = monde({ neuf: 48 }); await m.va(); assert.equal(m.lit("wsUrl"), "wss://vieux.trycloudflare.com"); assert.deepEqual(m.J.morts, ["neuf1"]); });
test("entrée déjà proche : aucune demande", async () => { const m = monde({ rtt: 20 }); await m.va(); assert.equal(m.J.ouverts, 0); });
test("Cloudflare dit stop : plus aucun essai de la journée", async () => { const m = monde({ refuse: true }); await m.va(); await m.va(); assert.equal(m.J.ouverts, 1); assert.equal(m.lit("wsUrl"), "wss://vieux.trycloudflare.com"); });
