// Rythme du navigateur, retour au salon et gardes en lot.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
const J = f => path.join(__dirname, "../public/js", f), lit = f => fs.readFileSync(J(f), "utf8").replace(/\r\n/g, "\n");
const neuf = async () => { const { gpuPace } = await import(pathToFileURL(J("gpuPace.js")).href); const g = Object.create(gpuPace); Object.assign(g, { lag: 8, n: 100, pressure: 0, kick: false, slow: 0, kickAt: 0, kickGap: 700, avg: 0.55, lat: 2, ms: 0.3, stallAt: 0, freeAt: 0, freeGap: 3000 }); return g; };
test("Rythme lent du navigateur : reconnu à sa file courte et relancé une seule fois à la fois", async () => {
  const g = await neuf(); let t = 5000; for (let i = 0; i < 900 && !g.kick; i++) g.rhythm(t += .55, .55); assert.equal(g.kick, true);
  g.kick = false; const a = g.kickAt; for (let i = 0; i < 300; i++) g.rhythm(t += .55, .55); assert.equal(g.kickAt, a, "la relance suivante attend");
});
test("Rythme rapide, ou carte vraiment chargée : aucune pause ajoutée", async () => {
  for (const o of [{ avg: .4, lat: 5 }, { avg: .22, lat: 1.2 }, { avg: 3, lat: 6, ms: 2.9 }]) { const g = Object.assign(await neuf(), o); let t = 5000; for (let i = 0; i < 4000; i++) g.rhythm(t += g.avg, g.avg); assert.equal(g.kick, false, JSON.stringify(o)); }
});
test("Retour au salon : la carte est libérée et les menus préparés derrière l'écran de chargement", () => {
  const m = lit("main.js"), f = m.slice(m.indexOf("async function prepareReturn()"), m.indexOf("async function leaveGame()"));
  for (const x of [/releaseWorld\(\); trimMaps\(\);/, /rehearseMenus\(here/, /layoutPanels\(\)/, /show\("gameLoading", false\)/]) assert.match(f, x);
  assert.ok(m.indexOf("releaseLobbyGpu(); //") < m.indexOf("game = new PlaygroundGame({"));
});
test("Gardes en lot : forme proche connue dès la création, et tout rendu en quittant", () => {
  assert.match(lit("heistCast.js"), /mesh\.userData\.proche = e\.g/); assert.match(lit("heist.js"), /this\.gLot\?\.dispose\(this\.guards\)/);
});
