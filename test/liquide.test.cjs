const { test } = require("node:test");
const assert = require("node:assert/strict");
const items = import("../public/js/items.js");
const drinks = ["shield_small", "shield_big", "alcohol", "coffee", "s1_granite", "s1_bubbletea"];

// Intégration indépendante du plan réellement envoyé au shader, par 2048 tranches horizontales locales.
function fraction(mesh) {
  const { radius, height, radiusTop, radiusBottom } = mesh.geometry.parameters;
  const { uFill, uN } = mesh.material.userData.liq;
  const n = uN.value, e = mesh.matrixWorld.elements;
  const h = n.dot(uFill.value.clone().sub(n.clone().setFromMatrixPosition(mesh.matrixWorld)));
  const dot = i => n.x * e[i] + n.y * e[i + 1] + n.z * e[i + 2];
  const radial = Math.hypot(dot(0), dot(8)), axial = dot(4);
  let wet = 0, total = 0;
  for (let i = 0; i < 2048; i++) {
    const t = (i + 0.5) / 2048, y = (t - 0.5) * (height || 2 * radius);
    const r = radius ? Math.sqrt(radius * radius - y * y) : radiusBottom + t * (radiusTop - radiusBottom);
    const x = (h - axial * y) / (radial * r);
    const angle = Math.acos(Math.max(-1, Math.min(1, -x)));
    wet += r * r * (angle - Math.sin(2 * angle) / 2);
    total += Math.PI * r * r;
  }
  return wet / total;
}

test("les six boissons gardent leur volume de 0 à 180 degrés", async t => {
  const { makeItem } = await items;
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const keys = new Set();
  for (const kind of drinks) {
    const g = makeItem(kind), mesh = g.userData.liquid;
    assert.equal(mesh.name, "liquid");
    assert.equal(g.children.filter(o => o.name === "liquid").length, 1);
    assert.equal(mesh.userData.level, 1);
    keys.add(mesh.material.customProgramCacheKey());
    g.scale.setScalar(1.35);
    let previous = -1;
    for (const level of [0, 0.1, 0.37, 0.65, 1]) {
      mesh.userData.level = level;
      let upright;
      for (let degrees = 0; degrees <= 180; degrees += 5) {
        now += 500;
        g.rotation.z = degrees * Math.PI / 180;
        g.updateMatrixWorld();
        mesh.onBeforeRender();
        const f = fraction(mesh);
        if (!degrees) {
          upright = f;
          assert.ok(f > previous);
          previous = f;
        }
        if (!level) assert.equal(f, 0);
        assert.ok(Math.abs(f - upright) < 0.005, `${kind} niveau ${level} à ${degrees}° : ${f} contre ${upright}`);
      }
    }
    assert.ok(previous > 0.65 && previous < 1);
  }
  assert.equal(keys.size, 1);
});

test("rotation seule et translation, arrêt net et amortissement à 30, 144 et 1000 i/s", async t => {
  const { makeItem } = await items;
  let now;
  t.mock.method(performance, "now", () => now);
  function run(fps, rotate) {
    const mesh = makeItem("shield_big").userData.liquid, samples = [];
    let peak = 0;
    for (let i = 0; i <= 2 * fps; i++) {
      now = 1000 * i / fps;
      const time = Math.min(i / fps, 0.5);
      if (rotate) mesh.rotation.z = 3 * time;
      else mesh.position.x = 0.45 * time;
      mesh.updateMatrixWorld();
      mesh.onBeforeRender();
      const x = mesh.material.userData.liq.uN.value.x;
      peak = Math.max(peak, Math.abs(x));
      samples.push(x);
    }
    const start = samples[Math.round(0.1 * fps)], stop = samples[Math.round(0.6 * fps)];
    assert.ok(peak < 0.15 && Math.abs(start) > 0.01);
    assert.ok(start * stop < 0 && Math.abs(stop) > 0.01);
    assert.ok(Math.abs(samples.at(-1)) < 0.0002);
    return samples;
  }
  for (const rotate of [true, false]) {
    const reference = run(1000, rotate);
    for (const fps of [30, 144]) run(fps, rotate).forEach((x, i) => {
      const ms = Math.round(i * 1000 / fps);
      assert.ok(Math.abs(x - reference[ms]) < 0.002, `${fps} i/s à ${ms} ms`);
    });
  }
});

test("aucune impulsion après une pause ou une téléportation", async t => {
  const { makeItem } = await items;
  const mesh = makeItem("alcohol").userData.liquid;
  let now;
  t.mock.method(performance, "now", () => now);
  for (const [ms, x] of [[0, 0], [16, 0.01], [32, 5], [48, 5], [64, 5.01], [2000, 5.1], [2016, 5.1]]) {
    now = ms;
    mesh.position.x = x;
    mesh.updateMatrixWorld();
    mesh.onBeforeRender();
    assert.equal(mesh.material.userData.liq.uN.value.y === 1, ms !== 16 && ms !== 64);
  }
});
