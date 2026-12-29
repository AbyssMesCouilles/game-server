// Personnages en foule : corps + visière en un maillage, accessoires de tous en un seul lot (public/js/crowd.js).
const test = require("node:test"), assert = require("node:assert"), path = require("path"), os = require("os"), fs = require("fs");
const root = path.join(__dirname, "..");
let C, T;
test.before(async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "foule-")), "c.cjs");
  await require("esbuild").build({ stdin: { contents: 'export * from "./public/js/crowd.js"; export * as THREE from "three"; export { cacheAccessory, cachedAccessory } from "./public/js/outfitBatch.js";', resolveDir: root }, bundle: true, format: "cjs", platform: "node", outfile: out, logLevel: "error" });
  globalThis.window ??= {}; C = require(out); T = C.THREE; fs.rmSync(path.dirname(out), { recursive: true, force: true });
});
const skinned = (name, bones, inv) => {
  const g = new T.BoxGeometry(1, 1, 1), n = g.attributes.position.count, I = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { I[i * 4] = 1; W[i * 4] = 1; }
  g.setAttribute("skinIndex", new T.BufferAttribute(I, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(W, 4));
  const m = new T.SkinnedMesh(g, new T.MeshStandardMaterial({ map: new T.Texture() })); m.material.name = name; m.bind(new T.Skeleton(bones, inv), new T.Matrix4()); return m;
};
const pair = () => {
  const a = new T.Bone(), b = new T.Bone(); a.name = "Hips"; b.name = "Head"; const g = new T.Group(), id = () => new T.Matrix4(), t = () => new T.Matrix4().makeTranslation(0, 2, 0);
  const body = skinned("corps", [a, b], [id(), t()]), visor = skinned("visor", [b, a], [t(), id()]); g.add(body, visor); return [body, visor];
};
test("corps et visière : os retrouvés par leur nom, couleurs partagées, repli si la visière a sa propre lumière", () => {
  const [body, visor] = pair(), one = C.mergeBody([body, visor], {}), n = body.geometry.attributes.position.count, I = one.mesh.geometry.attributes.skinIndex;
  assert.equal(I.getX(0), 1); assert.equal(I.getX(n), 0); // l'os 1 de la visière (Hips) est l'os 0 du corps
  assert.equal(one.sync(), true); body.material.color.set(0xff0000); assert.equal(one.mat.color.getHex(), 0xff0000);
  visor.material.emissiveMap = new T.Texture(); assert.equal(one.sync(), false);
});
test("accessoires : un seul lot, pièces cachées seules, départ d'un personnage pris en compte", () => {
  const scene = new T.Scene(), crowd = new C.CrowdParts({ scene, renderer: { isWebGLRenderer: true, getContext: () => ({ getExtension: () => ({}) }) } });
  const make = () => { const g = new T.Group(), m = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x335577, roughness: .7 })); m.castShadow = true; g.add(m); return g; };
  const chars = [1, 5].map(x => { const c = { root: new T.Group(), accessories: [C.cachedAccessory("essai") || C.cacheAccessory("essai", make())] }; c.root.position.x = x; c.root.add(c.accessories[0]); scene.add(c.root); return c; });
  const tour = l => { crowd.begin(); l.forEach(c => crowd.add(c)); crowd.end(); };
  tour(chars); assert.equal(crowd.shown, 2); assert.equal(chars[0].accessories[0].children[0].visible, false);
  const m = new T.Matrix4(); crowd.lot.getMatrixAt(1, m); assert.equal(m.elements[12], 5);
  chars[0].root.visible = false; tour(chars); assert.equal(crowd.shown, 1); assert.equal(crowd.lot.getVisibleAt(1), false); crowd.lot.getMatrixAt(0, m); assert.equal(m.elements[12], 5);
  crowd.dispose(); assert.equal(scene.children.includes(crowd.lot), false);
});
