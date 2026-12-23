// Régulateur de cadence : des mesures en retard ne doivent jamais faire s'effondrer la cadence.
const test = require("node:test"), assert = require("node:assert/strict"), path = require("path"), { pathToFileURL } = require("url");
const load = () => import(pathToFileURL(path.join(__dirname, "../public/js/gpuPace.js")).href + "?t=" + Math.random()).then(m => m.gpuPace);
const setup = p => { p.gl = {}; p.ext = {}; p.direct = true; p.lag = 27; p.cpu = 0.15; p.ms = 0.4; p.tick(0, 0.3, 0); };

test("Cadence : lenteur passagère puis mesures toujours en retard → l'attente reste proche du travail réel", async () => {
  const p = await load(); setup(p); let now = 0;
  for (let i = 0; i < 300; i++) p.tick(now += 40, 40, 0); // chargement, ordinateur occupé : images de 40 ms
  assert.ok(p.own > 5, "la lenteur a bien été observée");
  for (let i = 0; i < 2000; i++) { const f = Math.max(0.3, p.pressure); p.tick(now += f, f, 0); p.feedback(now, now - 400 + i * 0); p.nextAdjust = 0; }
  assert.ok(p.pressure <= 0.8, "attente de " + p.pressure + " ms");
});
test("Cadence : carte réellement lente → l'attente suit son travail, puis redescend avec lui", async () => {
  const p = await load(); setup(p); p.ms = 12; let now = 1000;
  for (let i = 0; i < 200; i++) { p.nextAdjust = 0; p.feedback(now += 12, now - 400); p.tick(now, 12, 0); }
  assert.ok(p.pressure >= 12 && p.pressure <= 12 * 1.36, "attente de " + p.pressure + " ms");
  p.ms = 0.4; p.tick(now += 12, 12, 0); assert.ok(p.pressure <= 3);
});
