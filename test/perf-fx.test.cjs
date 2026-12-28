const test = require("node:test");
const assert = require("node:assert/strict");
global.location = new URL("http://localhost");
global.window = { addEventListener() {} };
global.document = {
  addEventListener() {},
  createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) })
};
global.localStorage = { getItem() {} };

test("Impacts fixes et douilles au repos ne sont plus renvoyés, même après un retrait", async () => {
  const T = await import("three");
  const { CombatDetail } = await import("../public/js/combatDetail.js");
  const pos = new T.Vector3(0, 1, 0);
  const g = { scene: new T.Scene(), pos, fx: {}, me:{}, world:{props:new Map()}, colliders:() => [] };
  const c = new CombatDetail(g);
  c.mark(pos, "concrete"); c.paint();
  c.mark(pos, "wood"); c.paint();
  const { instanceMatrix: matrix, instanceColor: color } = c.ink;
  assert.deepEqual(matrix.updateRanges, [{start:0, count:7 * 16}]);
  matrix.clearUpdateRanges(); color.clearUpdateRanges();
  c.mark(pos, "glass", "pane"); c.paint();
  assert.deepEqual(matrix.updateRanges, [{start:7 * 16, count:7 * 16}]);
  c.mark(pos, "metal"); c.paint();
  const last = matrix.array.slice(14 * 16, 18 * 16);
  c.clear("pane"); c.paint();
  assert.equal(c.ink.count, 11);
  assert.deepEqual(matrix.array.slice(7 * 16, 11 * 16), last);
  const m = matrix.version;
  c.paint();
  assert.equal(matrix.version, m);
  c.eject(pos, true); c.eject(pos);
  for (let i = 0; i < 170; i++) c.tick(.012);
  assert.equal(c.debris.count, 2);
  const d = c.debris.instanceMatrix.version;
  c.tick(.012);
  assert.equal(c.debris.instanceMatrix.version, d);
  for (let i = 0; i < 100; i++) c.tick(.012);
  assert.equal(c.debris.count, 0);
  c.dispose();
  assert.equal(g.scene.children.length, 0);
});

test("Débris opaques en un lot, verre trié séparément et matériaux du décor conservés", async () => {
  const T = await import("three");
  const { Effects } = await import("../public/js/effects.js");
  const fx = new Effects(new T.Scene(), null);
  const at = new T.Vector3(1, 2, 3), size = new T.Vector3(1, 3, 2);
  const mat = new T.MeshStandardMaterial();
  let expired = 0, matDisposed = 0;
  mat.addEventListener("dispose", () => matDisposed++);
  fx.debris(at, size, mat, at, 9, 10);
  assert.equal(fx.items.length, 1);
  const mesh = fx.items[0].obj;
  assert.equal(mesh.count, 10);
  mesh.addEventListener("dispose", () => expired++);
  const position = new T.Vector3(), matrix = new T.Matrix4();
  for (let i = 0; i < 200; i++) {
    fx.update(.03);
    for (let j = 0; j < mesh.count; j++) {
      mesh.getMatrixAt(j, matrix);
      assert.ok(mesh.boundingSphere.containsPoint(position.setFromMatrixPosition(matrix)));
    }
  }
  fx.update(2);
  assert.equal(expired, 1);
  assert.equal(matDisposed, 0);
  mat.transparent = true;
  fx.debris(at, size, mat, at, 9, 10);
  assert.equal(fx.items.length, 10);
  fx.clear(); assert.equal(matDisposed, 0);
  mat.dispose();
});

test("Traînées et cycle de vie des textures, lueurs et anneaux de tir", async () => {
  const T = await import("three");
  const { Effects } = await import("../public/js/effects.js");
  const fx = new Effects(new T.Scene(), null);
  const from = new T.Vector3(1, 2, 3), dir = new T.Vector3(1, 0, 0);
  fx.shot(from, dir); fx.update(.01);
  assert.deepEqual(fx.streaks.geometry.attributes.position.updateRanges, [{start:0,count:6}]);
  fx.pulse(from, dir);
  const glint = fx.glintSprite();
  const owned = [...Object.values(fx.tex), fx.pulseGeo, fx.boxGeo, glint.material];
  const disposed = [];
  for (const x of owned) x.addEventListener("dispose", () => disposed.push(x));
  fx.update(2); fx.clear(true);
  assert.equal(disposed.length, 0);
  fx.clear();
  assert.equal(disposed.length, owned.length);
  assert.equal(new Set(disposed).size, owned.length);
  assert.equal(fx.scene.children.length, 0);
});

test("Le parachute conserve ses huit suspentes et libère le marqueur à la sortie", async () => {
  const T = await import("three");
  const { CombatFx } = await import("../public/js/combatfx.js");
  const { audio } = await import("../public/js/audio.js");
  const save = audio.play;
  const fx = Object.assign(Object.create(CombatFx.prototype), {g:{scene:new T.Scene(),soundAt(){}},crates:[],root:{remove(){}}});
  audio.play = () => {};
  try {
    fx.airdrop({phase:"soon",x:0,z:0,ms:3000});
    fx.airdrop({phase:"fall",x:0,z:0,ms:1000});
    const crate = fx.crates[0].o;
    const line = new T.CylinderGeometry(.012,.012,1,3);
    assert.equal(crate.userData.chute.children[1].geometry.index.count, line.index.count * 8);
    let n = 0, released = 0;
    crate.traverse(o => { if (o.isMesh) n++; });
    assert.equal(n, 5);
    fx.beam.traverse(o => { o.geometry?.addEventListener("dispose", () => released++); });
    fx.dispose();
    assert.equal(released, 2);
    assert.equal(fx.g.scene.children.length, 0);
  } finally { audio.play = save; }
});

test("Décharge : viande en un dessin et géométrie de progression réutilisée à l'identique", async () => {
  const T = await import("three");
  const { HordeView } = await import("../public/js/dch.js");
  const state = { meats: new Map([["a", {x:1, y:2, z:3, kind:"meat", hp:50}]]), ot:"zone", op:0, ox:1, oz:1, or:3 };
  const d = Object.assign(Object.create(HordeView.prototype), { S:state, meats:new Map(), labels:new Map(), scene:new T.Scene() });
  d.updateMeats(.01);
  assert.equal(d.meats.get("a").mesh.children.length, 1);
  state.meats.set("b",state.meats.get("a")); state.meats.delete("a");
  d.updateMeats(.01);
  assert.equal(d.meats.size, 1); assert.ok(d.meats.has("b"));
  d.updateObjective(.01);
  const fill = d.objMesh.userData.fill.geometry;
  for (const op of [0, 3, 45, 98, 100, 7]) {
    state.op = op; d.updateObjective(.01);
    const ref = new T.RingGeometry(3 - .34, 3 - .1, 48, 1, Math.PI / 2, -Math.PI * 2 * Math.max(.002, op / 100));
    assert.equal(fill, d.objMesh.userData.fill.geometry);
    assert.deepEqual(fill.attributes.position.array, ref.attributes.position.array);
  }
  d.clearObj(); state.meats.clear(); d.updateMeats(.01);
  assert.equal(d.scene.children.length, 0);
});
