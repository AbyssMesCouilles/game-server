// node --test test/frameTiming.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const src = readFileSync(require.resolve("../public/js/frameTiming.js"), "utf8");
const timing = import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));

function reference(samples) {
  if (samples.length < 100) return "—";
  const worst = samples.slice().sort((a, b) => b - a).slice(0, Math.ceil(samples.length / 100));
  return Math.round(1000 * worst.length / worst.reduce((total, v) => total + v, 0));
}

test("cinq secondes à 2 000 FPS, y compris les pics au début de la fenêtre", async () => {
  const { FrameWindow } = await timing;
  const window = new FrameWindow();
  window.push(100, 100);
  for (let i = 1; i <= 9800; i++) window.push(100 + i / 2, 0.5);
  assert.equal(window.size, 9801);
  assert.equal(window.lowFps(), Math.round(99000 / (100 + 98 * 0.5)));
  for (let i = 1; i <= 200; i++) window.push(5000 + i / 2, 0.5);
  assert.equal(window.size, 10000);
  assert.equal(window.lowFps(), 2000);
});

test("le 1 % low correspond à la moyenne des durées les plus lentes, même après bouclage", async () => {
  const { FrameWindow } = await timing;
  const window = new FrameWindow(128);
  const samples = [];
  let t = 0;
  for (let i = 0; i < 13000; i++) {
    const dt = i % 241 === 0 ? 125 : i < 220 ? 40 : 2.5 + i % 4;
    t += dt;
    samples.push({ t, dt });
    window.push(t, dt);
    if (i % 137 === 0) {
      const expected = samples.filter(s => t - s.t < 5000).map(s => s.dt);
      assert.equal(window.size, expected.length);
      assert.equal(window.lowFps(), reference(expected));
    }
  }
});

test("après réinitialisation le nouveau plafond a sa propre mesure", async () => {
  const { FrameWindow } = await timing;
  const window = new FrameWindow();
  for (let i = 1; i <= 300; i++) window.push(i * 15, 15);
  window.clear();
  for (let i = 1; i < 100; i++) window.push(4500 + i * 1000 / 360, 1000 / 360);
  assert.equal(window.lowFps(), "—");
  window.push(4500 + 100 * 1000 / 360, 1000 / 360);
  assert.equal(window.lowFps(), 360);
});

test("le limiteur maintient sa cadence sans doubler une image après un blocage", async () => {
  const { nextDeadline } = await timing;
  for (const fps of [60, 120, 144, 180, 240, 360]) {
    const interval = 1000 / fps;
    const due = 500;
    assert.equal(nextDeadline(due, due, interval), due + interval);
    assert.equal(nextDeadline(due, due + interval * 0.01, interval), due + interval);
    for (const delay of [1, 5, 50, 1000]) {
      const after = nextDeadline(due, due + delay, interval);
      assert.ok(after >= due + delay + interval * 0.95);
      assert.ok(after <= due + delay + interval);
    }
  }
});
