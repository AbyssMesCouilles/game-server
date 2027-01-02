const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Vector3 } = require("three");

async function goutte(hauteur, k, sloppy = false) {
  const { Effects } = await import("../public/js/effects.js");
  const fx = {
    lite: true, tex: {},
    sprite: () => ({ position: new Vector3(), scale: new Vector3(), material: {} }),
    add(it) { this.item = it; }
  };
  Effects.prototype.pourStream.call(fx, { from: new Vector3(0, hauteur, 0), to: new Vector3(0.1, 0, 0), k, sloppy });
  return fx.item;
}

test("Le filet descend du goulot à la bouche et s'affine à faible débit", async () => {
  assert.equal(await goutte(-0.01, 1), undefined);
  assert.equal(await goutte(0.2, 0), undefined);
  for (const h of [0.005, 0.3]) {
    const it = await goutte(h, 1);
    assert.ok(it.obj.scale.x > (await goutte(h, 0.25)).obj.scale.x);
    let y = h;
    for (let i = 1; i <= 20; i++) {
      it.t = it.life * (i / 20);
      it.upd(it);
      assert.ok(it.obj.position.y <= y);
      y = it.obj.position.y;
    }
    assert.ok(it.obj.position.distanceTo(new Vector3(0.1, 0, 0)) < 1e-8);
  }
});

test("Une éclaboussure suit la même chute après une image sautée", async t => {
  t.mock.method(Math, "random", () => 0.2);
  const a = await goutte(0.2, 1, true), b = await goutte(0.2, 1, true);
  assert.ok(a.life > 0.64);
  for (let i = 1; i <= 40; i++) { a.t = i / 100; a.upd(a); }
  b.t = 0.4;
  b.upd(b);
  assert.ok(b.obj.position.y < 0);
  assert.deepEqual(a.obj.position, b.obj.position);
});
