// node --test test/frameTiming.test.cjs — compteur du 1 % low (public/js/frameTiming.js)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const src = readFileSync(require.resolve("../public/js/frameTiming.js"), "utf8");
const timing = import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));

// référence exacte : moyenne des 1 % de durées les plus longues, convertie en FPS
function reference(samples) {
  if (samples.length < 100) return "—";
  const worst = samples.slice().sort((a, b) => b - a).slice(0, Math.ceil(samples.length / 100));
  return Math.round(1000 * worst.length / worst.reduce((total, v) => total + v, 0));
}

test("cinq secondes complètes même à 2 000 FPS (avant : 8 192 images, soit 4 s)", async () => {
  const { FrameWindow } = await timing;
  const w = new FrameWindow();
  w.push(100, 100); // un pic tout au début de la fenêtre
  for (let i = 1; i <= 9800; i++) w.push(100 + i / 2, 0.5);
  assert.equal(w.size, 9801);
  assert.equal(w.lowFps(), Math.round(99000 / (100 + 98 * 0.5)));
  for (let i = 1; i <= 200; i++) w.push(5000 + i / 2, 0.5); // le pic sort de la fenêtre
  assert.equal(w.lowFps(), 2000);
});

test("le 1 % low suit la référence exacte, fenêtre glissante comprise", async () => {
  const { FrameWindow } = await timing;
  const w = new FrameWindow(); const samples = []; let t = 0;
  for (let i = 0; i < 13000; i++) {
    const dt = i % 241 === 0 ? 125 : i < 220 ? 40 : 2.5 + (i % 4);
    t += dt; samples.push({ t, dt }); w.push(t, dt);
    if (i % 137 === 0) {
      const inWin = samples.filter(s => t - s.t < 5000).map(s => s.dt);
      assert.equal(w.size, inWin.length);
      assert.equal(w.lowFps(), reference(inWin));
    }
  }
});

test("valeurs quelconques : écart d'au plus 1 FPS avec la référence (cases de 10 µs)", async () => {
  const { FrameWindow } = await timing;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const base of [0.4, 2.78, 6.94, 16.7]) {
    const w = new FrameWindow(); const all = []; let t = 0;
    for (let i = 0; i < 4000; i++) { const dt = base * (0.8 + rnd() * 0.4) + (rnd() < 0.02 ? rnd() * 20 : 0); t += dt; all.push({ t, dt }); w.push(t, dt); }
    const ref = reference(all.filter(s => t - s.t < 5000).map(s => s.dt));
    assert.ok(Math.abs(w.lowFps() - ref) <= 1, `${base} ms : ${w.lowFps()} au lieu de ${ref}`);
  }
});

test("remise à zéro : le nouveau plafond a sa propre mesure", async () => {
  const { FrameWindow } = await timing;
  const w = new FrameWindow();
  for (let i = 1; i <= 300; i++) w.push(i * 15, 15);
  w.clear();
  for (let i = 1; i < 100; i++) w.push(4500 + i * 1000 / 360, 1000 / 360);
  assert.equal(w.lowFps(), "—");
  w.push(4500 + 100 * 1000 / 360, 1000 / 360);
  assert.equal(w.lowFps(), 360);
});

test("au-delà de 50 ms : durée exacte gardée (gros pics)", async () => {
  const { FrameWindow } = await timing;
  const w = new FrameWindow(); let t = 0;
  for (let i = 0; i < 198; i++) { t += 5; w.push(t, 5); }
  t += 120; w.push(t, 120); t += 80; w.push(t, 80);
  assert.equal(w.lowFps(), 10); // 200 images → les 2 pires : (120 + 80) / 2 = 100 ms
});
