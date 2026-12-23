const { test } = require("node:test");
const assert = require("node:assert/strict");

test("Décharge : les lots respectent la distance, les réactions et la sortie de la horde", async () => {
  const T = await import("three");
  const { ZombieModel } = await import("../public/js/zombies.js");
  const { HordeBatch } = await import("../public/js/hordeBatch.js");
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const zs = new Map();
  for (let i = 0; i < 7; i++) {
    const m = new ZombieModel("walker");
    m.root.position.z = i ? -12 : -2;
    zs.set(i, { m });
  }
  const model = i => zs.get(i).m;
  const batch = new HordeBatch({ scene, camera, renderer: { isWebGLRenderer: true } }, model(0));
  zs.get(1).gold = true;
  model(2).root.visible = false;
  model(3).mat.emissive.r = 0.25;
  batch.update(zs, camera.position);
  assert.equal(scene.children[0].geometry.instanceCount, 4);
  for (let i = 0; i < 7; i++) assert.equal(model(i).eyes.visible, i < 3);
  assert.equal(model(3).mesh.material, model(3).mat);
  assert.equal(model(4).mesh.material, model(5).mesh.material);
  const mort = model(6);
  zs.delete(6);
  camera.position.z = -10;
  batch.update(zs, camera.position);
  assert.equal(scene.children[0].visible, false);
  for (const m of [mort, ...Array.from(zs.values(), z => z.m)]) {
    assert.equal(m.eyes.visible, true);
    assert.equal(m.mesh.material, m.mat);
    m.dispose();
  }
  batch.dispose();
  assert.equal(scene.children.length, 0);
});
