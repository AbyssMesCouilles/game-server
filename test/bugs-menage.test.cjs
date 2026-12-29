// Chasse aux bugs hors combat : tchat, boutique, quêtes de la semaine, vote de revanche, erreurs de salle.
process.env.ACCOUNTS_FILE = require("path").join(require("os").tmpdir(), `menage-${process.pid}.json`);
const test = require("node:test"), assert = require("node:assert/strict");
// La revanche ouvre une vraie salle : ici, un faux ouvreur, le temps de charger src/rematch.js.
const colyseus = require("colyseus"), cache = require.cache[require.resolve("colyseus")], matchMaker = { createRoom: null };
cache.exports = { ...colyseus, matchMaker }; const rematch = require("../src/rematch"); cache.exports = colyseus;
const chat = require("../src/chat"), shop = require("../src/shop"), registry = require("../src/registry");

test("tchat : un émoji à la limite n'est jamais coupé en deux", () => {
  const t = chat.clean("a".repeat(139) + "🍭");
  assert.ok(t.isWellFormed()); assert.equal(t, "a".repeat(139));
  assert.equal(chat.clean("a".repeat(138) + "🍭").length, 140);
});
test("boutique : les fins d'offre tombent à minuit, même autour d'un changement d'heure", () => {
  const paris = t => new Date(t).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" });
  for (const now of [Date.UTC(2027, 2, 27, 23, 30), Date.UTC(2027, 2, 26, 12), Date.UTC(2027, 9, 30, 22, 30), Date.UTC(2027, 9, 29, 12), Date.UTC(2027, 0, 5, 12)]) {
    assert.equal(paris(shop.parisDay(now).nextMidnight), "00:00:00");
    for (const o of [...shop.rotation(now), ...shop.bundles(now).filter(b => !b.limited)]) assert.equal(paris(o.ends), "00:00:00", o.id);
  }
});
function vote(n, mode = {}) {
  const sent = [], handlers = {}, made = [], clients = Array.from({ length: n }, (_, i) => ({ sessionId: "j" + i }));
  const room = { clients, accs: new Map(), owner: "j0", state: { phase: "end", players: new Map(clients.map(c => [c.sessionId, { spec: false }])) },
    ready: () => true, onMessage: (k, f) => { handlers[k] = f; }, broadcast: (k, m) => sent.push([k, m]), ...mode };
  matchMaker.createRoom = async () => { made.push(1); registry.rooms.set("suite", { allow() {} }); return { roomId: "suite" }; };
  rematch(room, { map: "city" });
  return { room, sent, made, say: i => handlers.rematch({ sessionId: "j" + i }),
    leave: async i => { room.clients = room.clients.filter(c => c.sessionId !== "j" + i); room.state.players.delete("j" + i); await room.recountRematch?.(); } };
}
test("revanche : le départ du seul joueur qui n'avait pas voté lance la partie", async () => {
  const v = vote(3); await v.say(0); await v.say(1); assert.equal(v.made.length, 0);
  await v.leave(2); assert.equal(v.made.length, 1); assert.deepEqual(v.sent.at(-1), ["encore", { id: "suite" }]);
});
test("revanche : rester seul met le compteur à jour sans lancer une arène vide", async () => {
  const v = vote(2); await v.say(0); await v.leave(1);
  assert.equal(v.made.length, 0); assert.deepEqual(v.sent.at(-1), ["ballot", { n: 1, total: 1 }]);
});
test("un message mal formé ne fait plus tomber le serveur", () => {
  const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom"), { MinuitRoom } = require("../src/rooms/MinuitRoom");
  const error = console.error; let lines = 0; console.error = () => lines++;
  try {
    for (const R of [PlaygroundRoom, MinuitRoom]) {
      const r = Object.defineProperties(Object.create(R.prototype), { roomName: { value: R.name }, onMessageHandlers: { value: {} } });
      r.onMessage("essai", (c, { x }) => x);
      for (let i = 0; i < 3; i++) assert.doesNotThrow(() => r.onMessageHandlers.essai({}, null));
    }
  } finally { console.error = error; }
  assert.equal(lines, 2);
});
