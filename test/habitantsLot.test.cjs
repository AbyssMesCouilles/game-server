const test = require("node:test"), assert = require("node:assert/strict");

// Deux petites formes cousues, comme celles des tenues (outfitBatch.js) : un corps mat et des pièces en métal.
async function outils() {
  const T = await import("three"), L = await import("../public/js/habitantsLot.js");
  const formes = [3, 4].map(n => {
    const g = new T.BufferGeometry(), at = (s, A, i, norme) => g.setAttribute(s, new T.BufferAttribute(new A(n * i).fill(norme ? 100 : 1), i, !!norme));
    at("position", Float32Array, 3); at("normal", Int8Array, 3, true); at("color", Uint16Array, 3, true); at("uv", Float32Array, 2); at("skinIndex", Uint8Array, 4); at("skinWeight", Uint8Array, 4, true);
    g.setIndex([0, 1, 2]); return g;
  });
  const perso = (skin, change = {}) => {
    const root = new T.Group(), pivot = new T.Group(), bones = [new T.Bone(), new T.Bone()]; root.add(pivot); pivot.add(bones[0]); bones[0].add(bones[1]); bones[1].position.y = 1;
    const skeleton = new T.Skeleton(bones, bones.map(() => new T.Matrix4())), materials = [.9, .3].map((r, i) => new T.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: i * .8, ...change }));
    const meshes = formes.map((g, i) => { const m = new T.SkinnedMesh(g, materials[i]); m.castShadow = true; m.bind(skeleton, new T.Matrix4()); pivot.add(m); return m; });
    return { skin, root, pivot, bones, materials: [], model: { meshes, materials }, accessories: [] };
  };
  const renderer = { isWebGLRenderer: true, properties: { get: () => ({}) }, getContext: () => ({ getExtension: () => ({}) }) };
  return { T, ...L, formes, perso, renderer };
}

test("les deux matières d'une tenue sont cousues en une seule forme", async () => {
  const { coudre, perso } = await outils(), g = coudre(perso("a").model.meshes);
  assert.equal(g.attributes.position.count, 7); assert.deepEqual([...g.index.array], [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(Array.from({ length: 7 }, (_, i) => g.attributes.partie.getX(i)), [0, 0, 0, 1, 1, 1, 1]);
  for (const c of [{ transparent: true }, { opacity: .5 }, { side: 2 }, { envMapIntensity: 1.4 }, { alphaTest: .5 }]) assert.equal(coudre(perso("b", c).model.meshes), null, "matière spéciale : dessin normal");
  const sans = perso("c"); sans.model.meshes[1].castShadow = false; assert.equal(coudre(sans.model.meshes), null, "pièce sans ombre : dessin normal");
});

test("le lot dessine les habitants, les os suivent la marche et chaque cas particulier reprend son dessin normal", async () => {
  const { T, HabitantsLot, perso, renderer } = await outils(), scene = new T.Scene(), npcs = new Map();
  assert.equal(HabitantsLot.ok({ renderer: {} }), false, "WebGPU");
  assert.equal(HabitantsLot.ok({ renderer: { isWebGLRenderer: true, getContext: () => ({ getExtension: () => null }) } }), false, "sans multi_draw");
  const game = { renderer, scene, npcs, warmSteps: 0 }, lot = new HabitantsLot(game);
  for (let i = 0; i < 3; i++) { const char = perso("tenue"); char.root.position.x = i * 5; scene.add(char.root); npcs.set(String(i), { char, state: { dead: false }, neuve: true }); }
  const [a, b] = [...npcs.values()], c = a.char; lot.prepareRender();
  assert.equal(lot.vus, 3); assert.equal(lot.cousu.visible, true); assert.equal(c.pivot.visible, false, "plus rien n'est dessiné seul");
  // entre deux poses, seul le déplacement change : position finale d'un os = celle du personnage normal
  c.root.position.set(4, 0, 2); c.root.rotation.y = 1; c.root.updateMatrix(); lot.prepareRender();
  const p = c.placeLot, I = new T.Matrix4(), B = new T.Matrix4().fromArray(lot.data, p.i * 512 * 4 + 32 + 16); lot.cousu.getMatrixAt(p.i, I);
  const vu = new T.Vector3(.2, .3, .4).applyMatrix4(B).applyMatrix4(I), vrai = c.bones[1].localToWorld(new T.Vector3(.2, .3, .4)); assert.ok(vu.distanceTo(vrai) < 1e-5);
  // coup reçu : la couleur passe à la bonne ligne
  c.model.materials[1].emissive.setRGB(.5, 0, 0); lot.prepareRender(); assert.equal(lot.data[p.i * 512 * 4 + 4 + 8 + 4], .5);
  for (const [nom, met, ote] of [["mort", () => a.state.dead = true, () => a.state.dead = false], ["otage", () => a.tenu = true, () => a.tenu = false], ["arme", () => c.held = {}, () => c.held = null], ["décor", () => c.emoteFx = {}, () => c.emoteFx = null],
    ["ragdoll", () => c.ragdoll = {}, () => c.ragdoll = null], ["chatoiement", () => c.styleFx = "holo", () => c.styleFx = null], ["couleurs unies", () => globalThis.PLAIN3D = true, () => globalThis.PLAIN3D = false]]) {
    met(); lot.prepareRender(); assert.equal(c.pivot.visible, true, nom); assert.equal(c.root.reusePose, false, nom); assert.equal(lot.cousu.getVisibleAt(p.i), false, nom);
    ote(); lot.prepareRender(); assert.equal(c.pivot.visible, false, nom); assert.equal(lot.cousu.getVisibleAt(p.i), true, nom);
  }
  // hors du champ, puis parti : il rend sa place
  b.char.root.visible = false; lot.prepareRender(); assert.equal(lot.vus, 2); npcs.delete("1"); lot.prepareRender(); assert.equal(b.char.pivot.visible, true); assert.equal(lot.places.filter(Boolean).length, 2);
  lot.active(false); assert.equal(c.pivot.visible, true); assert.equal(lot.cousu.visible, false); lot.active(true); lot.prepareRender();
  lot.dispose(); assert.equal(c.pivot.visible, true); assert.equal(scene.children.some(o => o.isBatchedMesh), false);
});
