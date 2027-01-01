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

// Un corps de soldat habillé d'un motif (une texture par tenue), et une carte graphique qui accepte tout.
async function soldats(voulue) {
  const { T, HabitantsLot } = await outils(), relief = new T.Texture(), visiere = new T.Texture(), fond = new T.Texture(), g = new T.BufferGeometry();
  const at = (s, A, i, norme) => g.setAttribute(s, new T.BufferAttribute(new A(3 * i).fill(1), i, !!norme)); at("position", Float32Array, 3); at("normal", Float32Array, 3); at("uv", Float32Array, 2); at("skinIndex", Uint16Array, 4); at("skinWeight", Float32Array, 4); at("visiere", Uint8Array, 1); g.setIndex([0, 1, 2]);
  const motif = n => Object.assign(new T.CanvasTexture({ width: n, height: n }), { colorSpace: T.SRGBColorSpace });
  const perso = (skin, n) => {
    const root = new T.Group(), pivot = new T.Group(), bones = [new T.Bone()]; root.add(pivot); pivot.add(bones[0]);
    const mat = new T.MeshStandardMaterial({ map: motif(n), normalMap: relief }), corps = new T.MeshStandardMaterial({ name: "corps" }), vis = new T.MeshStandardMaterial({ name: "visor", map: visiere }); corps.userData.base = { map: fond };
    const mesh = new T.SkinnedMesh(g, mat); mesh.bind(new T.Skeleton(bones, [new T.Matrix4()]), new T.Matrix4()); pivot.add(mesh);
    return { skin, root, pivot, bones, materials: [corps, vis], model: null, one: { mesh, mat }, accessories: [], habille(n) { mat.map = motif(n); } };
  };
  const P = new Map(), gl = new Proxy({}, { get: (_, k) => k === "getExtension" ? () => ({}) : k === "createTexture" ? () => ({}) : /^[A-Z_0-9]+$/.test(String(k)) ? 1 : () => {} });
  const renderer = { isWebGLRenderer: true, getContext: () => gl, state: { bindTexture() {}, unbindTexture() {} }, capabilities: { getMaxAnisotropy: () => 8 }, properties: { get: k => { if (!P.has(k)) P.set(k, {}); return P.get(k); }, remove: k => P.delete(k) } };
  const scene = new T.Scene(), game = { renderer, scene, npcs: new Map(), npcPool: new Map(), warmSteps: 0 }, lot = new HabitantsLot(game, [], voulue);
  let refaits = 0; const refait = lot.refait; lot.refait = function (c) { refaits++; return refait.call(this, c); };
  return { game, lot, perso, entre: (id, char) => { scene.add(char.root); game.npcs.set(id, { char, state: { dead: false }, neuve: true }); }, compte: () => { const n = refaits; refaits = 0; return n; } };
}

test("réglage changé en pleine partie : un habitant resté à l'ancienne taille ne fait pas refaire la table des motifs", async () => {
  let taille = 512; const { lot, perso, entre, compte } = await soldats(() => taille), a = perso("a", 512), b = perso("b", 512), c = perso("c", 512);
  entre("a", a); entre("b", b); for (let i = 0; i < 4; i++) lot.prepareRender(); assert.equal(lot.vus, 2); assert.ok(compte() <= 1);
  // Haute → Performance : a et b changent de tenue, c attendait en réserve et entre après
  taille = 256; a.habille(256); b.habille(256); entre("c", c); for (let i = 0; i < 20; i++) lot.prepareRender();
  assert.equal(compte(), 1, "une seule table neuve pour un réglage"); assert.equal(lot.vus, 2); assert.equal(lot.seuls, 1, "le retardataire est dessiné seul, comme avant le lot"); assert.equal(c.pivot.visible, true);
  // sa tenue suit enfin : il rejoint les autres
  c.habille(256); for (let i = 0; i < 4; i++) lot.prepareRender(); assert.equal(lot.vus, 3); assert.equal(compte(), 0);
  lot.dispose();
});

test("la réserve suit le réglage : tous les motifs de la nouvelle taille sont prêts d'un coup, chacun à sa place", async () => {
  let taille = 512; const { game, lot, perso, entre, compte } = await soldats(() => taille), a = perso("a", 512), c = perso("c", 512);
  entre("a", a); game.npcPool.set("c", [c]); lot.prepare(1); lot.prepareRender(); compte();
  taille = 128; for (const x of [a, c]) x.habille(128); lot.prepare(lot.attendus); assert.equal(compte(), 1); assert.equal(lot.attendus, 1); assert.equal(lot.cote, 128);
  game.npcPool.clear(); entre("c", c); for (let i = 0; i < 3; i++) lot.prepareRender(); assert.equal(lot.vus, 2); assert.equal(compte(), 0);
  for (const x of [a, c]) assert.equal(lot.motifs[x.placeLot.motif].map, x.one.mat.map, "chacun porte son motif");
  lot.dispose();
});

test("le shader des couleurs unies contient tous les morceaux que les lots remplacent", async () => {
  const { T } = await outils(), { vertexShader: v, fragmentShader: f } = T.ShaderLib.lambert;
  for (const m of ["skinbase_vertex", "skinnormal_vertex", "skinning_vertex", "batching_vertex", "project_vertex"]) assert.equal(v.split(`#include <${m}>`).length, 2, m);
  for (const m of ["map_fragment", "emissivemap_fragment"]) assert.equal(f.split(`#include <${m}>`).length, 2, m);
  // la pose et le rang du personnage sont calculés avant d'être utilisés
  const o = ["batching_vertex", "skinnormal_vertex", "skinning_vertex", "project_vertex"].map(m => v.indexOf(`<${m}>`)); assert.deepEqual(o, [...o].sort((a, b) => a - b));
  const p = ["map_fragment", "emissivemap_fragment"].map(m => f.indexOf(`<${m}>`)); assert.ok(p[0] < p[1]); assert.ok(f.includes("vec3 totalEmissiveRadiance = emissive;"));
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
    ["ragdoll", () => c.ragdoll = {}, () => c.ragdoll = null], ["chatoiement", () => c.styleFx = "holo", () => c.styleFx = null]]) {
    met(); lot.prepareRender(); assert.equal(c.pivot.visible, true, nom); assert.equal(c.root.reusePose, false, nom); assert.equal(lot.cousu.getVisibleAt(p.i), false, nom);
    ote(); lot.prepareRender(); assert.equal(c.pivot.visible, false, nom); assert.equal(lot.cousu.getVisibleAt(p.i), true, nom);
  }
  // couleurs unies : en Ultra performance toujours dans le lot, sinon un par un comme avant
  globalThis.PLAIN3D = true; try { game.slowAnims = true; lot.prepareRender(); assert.equal(lot.vus, 3); assert.equal(lot.seuls, 0); game.slowAnims = false; lot.prepareRender(); assert.equal(lot.vus, 0); assert.equal(lot.seuls, 3); assert.equal(c.pivot.visible, true); assert.equal(lot.cousu.visible, false); } finally { globalThis.PLAIN3D = false; }
  lot.prepareRender(); assert.equal(lot.vus, 3);
  // hors du champ, puis parti : il rend sa place
  b.char.root.visible = false; lot.prepareRender(); assert.equal(lot.vus, 2); npcs.delete("1"); lot.prepareRender(); assert.equal(b.char.pivot.visible, true); assert.equal(lot.places.filter(Boolean).length, 2);
  lot.active(false); assert.equal(c.pivot.visible, true); assert.equal(lot.cousu.visible, false); lot.active(true); lot.prepareRender();
  lot.dispose(); assert.equal(c.pivot.visible, true); assert.equal(scene.children.some(o => o.isBatchedMesh), false);
});

test("gardes du Braquage : en couleurs unies, le lot ne sert qu'en Ultra performance", async () => {
  const { GardesLot } = await import("../public/js/gardesLot.js"), T = await import("three"), g = { userData: {} }, vu = [];
  const m = { visible: true, userData: { proche: g }, material: { opacity: 1, transparent: false }, skeleton: { update() {}, boneMatrices: new Float32Array(16) } }, root = { visible: true, position: new T.Vector3(), updateMatrixWorld() {} };
  const lot = { data: new Float32Array(16), large: 4, n: 1, vus: 0, places: [null], table: {}, ids: new Map([[g, 0]]), lot: { visible: false, setGeometryIdAt() {}, setVisibleAt: (i, v) => vu.push(v) } }, cam = new T.PerspectiveCamera(), G = [{ char: { root, model: { meshes: [m] } } }];
  const range = ultra => { GardesLot.prototype.range.call(lot, G, cam, ultra); return [m.visible, lot.lot.visible]; };
  assert.deepEqual(range(false), [false, true], "qualité normale : dans le lot");
  globalThis.PLAIN3D = true; try { assert.deepEqual(range(false), [true, false], "couleurs unies seules : un par un"); assert.deepEqual(range(true), [false, true], "Ultra : dans le lot"); } finally { globalThis.PLAIN3D = false; }
});
