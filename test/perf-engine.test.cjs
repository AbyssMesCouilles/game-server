const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const src = require("../tools/three-patches.js").patch(fs.readFileSync(require.resolve("three").replace("three.cjs", "three.module.js"), "utf8"));

test("VAO partagé : chaque changement de disposition ou d'instance est pris en compte", () => {
  const createStates = Function("IntType", src.slice(src.indexOf("function WebGLBindingStates("), src.indexOf("function WebGLBufferRenderer(")) + "\nreturn WebGLBindingStates")(1010);
  let bindings = 0, updates = 0;
  const gl = { getParameter: () => 16, createVertexArray: () => ({}), bindVertexArray() {}, bindBuffer() {},
    enableVertexAttribArray() {}, vertexAttribPointer() { bindings++; }, vertexAttribDivisor() {}, disableVertexAttribArray() {}, FLOAT: 5126 };
  const states = createStates(gl, { get: () => ({buffer:{}, type:5126, bytesPerElement:4}), update() { updates++; } });
  const attr = () => ({itemSize: 3, normalized: false});
  const g = {id: 1, attributes: {position: attr()}, index: {}};
  const p = {id: 1, getAttributes: () => ({position: {location:0, locationSize:1}, instanceColor: {location:1, locationSize:1}})};
  const o = {instanceColor: attr()};
  function draw() {
    g._attrList ??= Object.values(g.attributes);
    states.setup(o, {}, p, g, g.index);
  }
  draw(); draw();
  assert.equal(bindings, 2);
  assert.equal(updates, 2);
  o.instanceColor = attr(); draw();
  assert.equal(bindings, 4);
  g.index = {}; draw();
  assert.equal(bindings, 6);
  g.attributes.position = attr(); g._attrList = null; draw();
  assert.equal(bindings, 8);
  states.reset(); draw();
  assert.equal(bindings, 10);
  g.attributes.position = {...attr(), isInterleavedBufferAttribute:true, data:{stride:3}, offset:0};
  g._attrList = null; draw();
  g.attributes.position.data = {stride:6}; draw();
  assert.equal(bindings, 14);
  assert.equal(updates, 8);
});

test("Les corps de la horde n'utilisent jamais de troisième ou quatrième os", async () => {
  const { ZombieModel } = await import("../public/js/zombies.js");
  const { ZI } = require("../shared/decharge.js");
  for (const name of Object.keys(ZI)) {
    if (name === "crows") continue;
    const m = new ZombieModel(name);
    assert.equal(m.mesh.material.defines.PROTO_TWO_BONES, 1);
    const weights = m.mesh.geometry.attributes.skinWeight.array;
    for (let i = 0; i < weights.length; i += 4) {
      if (weights[i + 2] !== 0 || weights[i + 3] !== 0) assert.fail(name + " utilise un poids supplémentaire");
    }
    m.dispose();
  }
  for (const key of ["skinbase_vertex", "skinning_vertex", "skinnormal_vertex"]) {
    const chunk = JSON.parse(src.match(new RegExp("var " + key + " = (.+);"))[1]);
    const fast = chunk.replace(/#ifndef PROTO_TWO_BONES[^#]+#endif/, "");
    assert.match(chunk, /boneMatW/);
    assert.match(fast, /boneMatY/);
    assert.doesNotMatch(fast, /boneMat[ZW]/);
  }
});

test("Après trois blocages de chargement, 3 ms ne deviennent pas un plancher du rendu direct", async () => {
  const { gpuPace } = await import("../public/js/gpuPace.js");
  const p = { ...gpuPace, gl: {}, ext: {}, direct: true, cpu: .35, avg: 4, ms: .42 };
  p.tick(900, 5, 0);
  p.stall(1000, 7); p.stall(1010, 8); p.stall(1020, 6);
  assert.equal(p.pressure, 3);
  p.tick(1023, 3, 0);
  assert.ok(p.pressure > 0 && p.pressure <= (.35 + .4) * 1.35);
  // À 9 ms, l'attente précise suffit encore ; la minuterie ne sert qu'au-delà de 12 ms.
  p.ms = 9; p.pressure = 11;
  p.tick(1032, 9, 0);
  assert.equal(p.iv, 0);
  p.ms = 14; p.pressure = 15;
  p.tick(1032, 14, 0);
  assert.equal(p.iv, 15);
  p.ms = .45;
  p.tick(1043, 11, 0);
  assert.equal(p.iv, 0);
  assert.ok(p.pressure < 1.1);
  // Avec une file chargée, ne pas précipiter la reprise. Une fois la file
  // vide, une poignée de mesures fraîches suffit à la place des 1,5 s.
  const held = p.pressure;
  p.feedback(1233, 1100);
  assert.equal(p.pressure, held);
  for (let t = 1250; t < 1380; t += 15) p.feedback(t, t - 2);
  assert.ok(p.pressure >= .45 && p.pressure < .61);
});
