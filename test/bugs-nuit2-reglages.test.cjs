// Sons, réglages, affichage (nuit du 30/12) : un test par bug corrigé. node --test test/bugs-nuit2-reglages.test.cjs
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = path.join(__dirname, "nonexistent", "test-accounts.json");
const { SocialRoom } = require("../src/rooms/SocialRoom");
const lit = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\r\n/g, "\n");
/** Extrait une méthode du client écrite sur plusieurs lignes. */
function methode(f, nom, env = {}) {
  const src = lit(f), m = new RegExp(`^  ${nom}\\([^\\n]*\\) \\{$`, "m").exec(src); assert.ok(m, nom);
  const fin = src.indexOf("\n  }\n", m.index) + 4, cles = Object.keys(env);
  return new Function(...cles, `return ({ ${src.slice(m.index, fin)} }).${nom}`)(...cles.map(k => env[k]));
}
const noeud = () => ({ gain: { value: 1, cible: null, setTargetAtTime(v) { this.cible = v; }, cancelScheduledValues() {} } });
function moteur() {
  const dance = methode("public/js/audio.js", "dance", { FILE_EMOTES: {}, ATELIER_EMOTES: [], SPECTACLE_EMOTES: [], V3_EMOTES: [], v3Music: {}, settings: { lobbyMusic: true } });
  const places = [], bus = noeud();
  return { places, bus, A: { ctx: { state: "running", currentTime: 0 }, musicBus: bus, musicOn: true, dancing: 0, dance, out: noeud, placer: (b, p) => { places.push(p); return { input: noeud(), set: o => places.push(o) }; },
    danceInner(style, o) { o.dest.wet = noeud(); this.echo = o.dest.wet; return () => {}; } } };
}

test("Deux emotes sonores au salon : la musique ne revient qu'après la dernière", () => {
  const { A, bus } = moteur(), a = A.dance("disco"), b = A.dance("dance");
  assert.equal(bus.gain.cible, 0); a(); assert.equal(bus.gain.cible, 0, "la seconde joue encore");
  a(); assert.equal(A.dancing, 1, "un double arrêt ne compte qu'une fois"); b(); assert.equal(bus.gain.cible, 1);
});
test("Danse d'un autre joueur : volume et écho suivent la distance jusqu'à la fin", () => {
  const { A, places } = moteur(), fin = A.dance("disco", { place: { k: 0, pan: 0 } });
  fin.place({ k: 0.45, pan: 0.2 }); assert.equal(places.at(-1).k, 0.45); assert.equal(A.echo.gain.cible, 0.5);
  fin(); fin.place({ k: 0.9, pan: 0 }); assert.equal(places.at(-1).k, 0.45, "plus rien après l'arrêt");
});
test("Emote en boucle au salon : les amis apprennent qu'elle s'arrête, une seule fois", () => {
  const h = {}, recu = [], ami = { client: { send: (t, m) => recu.push(m.emote) } }, moi = { id: "a", friends: new Set(["b"]), unlocked: {} };
  const salle = { onMessage: (n, f) => { h[n] = f; } };
  try { SocialRoom.prototype.onCreate.call(salle, {}); } catch {}
  salle.online = new Map([["a", { partyId: "p" }], ["b", ami]]); salle.parties = new Map();
  const client = { userData: { acc: moi }, send() {} }, dit = id => h["lobby:emote"].call(salle, client, id);
  dit(""); assert.deepEqual(recu, []); dit("disco"); dit(""); dit(""); assert.deepEqual(recu, ["disco", ""]);
});
test("Arrêter les emotes : tout le salon les coupe, un ami d'un autre salon ne perd que la mienne", () => {
  const h = {}, recu = [], c = n => ({ partyId: "p", client: { send: (t, m) => recu.push([n, t, m.emote ?? m.name]) } }), moi = { id: "a", name: "Ana", friends: new Set(["b", "x"]), unlocked: {} };
  const salle = { onMessage: (n, f) => { h[n] = f; } }; try { SocialRoom.prototype.onCreate.call(salle, {}); } catch {}
  salle.online = new Map([["a", c("a")], ["b", c("b")], ["c", c("c")], ["x", c("x")]]); salle.parties = new Map([["p", { members: ["a", "b", "c"] }]]);
  const client = { userData: { acc: moi } }; h["lobby:stop"].call(salle, client); h["lobby:stop"].call(salle, client);
  assert.deepEqual(recu, [["b", "lobby:stop", "Ana"], ["x", "lobby:emote", ""], ["c", "lobby:stop", "Ana"]]);
});
test("Réglages lus au bon endroit : volume de la bande-annonce, VSync du launcher, F11 jamais répété", () => {
  const src = lit("public/js/main.js");
  assert.doesNotMatch(src, /settings\.master\b/); assert.match(src, /settings\.vsync = L\.vsync/); assert.match(src, /"F11"\) \{ e\.preventDefault\(\); if \(e\.repeat\) return;/);
});
test("Carte graphique réinitialisée : le ciel et les reflets sont redessinés", () => {
  const src = lit("public/js/world.js"), corps = /export function rebakeWorld\(\) \{(.*)\}/.exec(src)[1], appels = [];
  const built = { setSky: n => appels.push(n), sun: { shadow: {} } };
  new Function("built", "styleWorld", corps)(built, w => w.setSky(256)); assert.deepEqual(appels, [0, 256]); assert.equal(built.sun.shadow.staticDirty, true);
  assert.match(lit("public/js/main.js"), /webglcontextrestored", \(\) => \{ rebakeWorld\(\)/);
});
