const test = require("node:test"), assert = require("node:assert/strict"), path = require("path"), fs = require("fs"), os = require("os"), { pathToFileURL } = require("url");
const root = path.join(__dirname, "..");
// Le vrai fichier des tourelles ; le son et les gadgets sucrés n'ont rien à faire ici.
async function charge() {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tourelle-")), "m.mjs"), vide = { "audio.js": "export const audio = {};", "sweetFx.js": "export const SWEET_DEPLOYS = new Set(), sweetDeploy = 0, addSweetDeploy = 0, updateSweetDeploy = 0, hitSweetDeploy = 0, breakSweetDeploy = 0;" };
  await require("esbuild").build({ stdin: { contents: 'export * as T from "three"; export * from "./public/js/deploys.js";', resolveDir: root }, bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], outfile: out, logLevel: "error",
    plugins: [{ name: "vides", setup(b) { b.onLoad({ filter: /[\\/](audio|sweetFx)\.js$/ }, a => ({ contents: vide[path.basename(a.path)] })); } }] });
  const m = await import(pathToFileURL(out).href); fs.unlinkSync(out); fs.rmdirSync(path.dirname(out)); return m;
}

test("tourelle posée en Ultra performance : les pièces cousues gardent exactement la forme, les couleurs, l'ombre et la tête qui pivote", async () => {
  const { T, DeployView, makeGhost } = await charge();
  let pose; const scene = new T.Scene(), game = { scene, spatial: () => ({}), fx: { dust() {}, shot() {} }, room: { state: { deploys: { onAdd: f => pose = f, onRemove() {} } } } };
  const V = new DeployView(game, true), d = (x, ry) => ({ kind: "turret", x, y: 0, z: 2, ry, ammo: 10, mammo: 10 });
  pose(d(3, 0.7), "a"); pose(d(-4, 2), "b");
  const a = V.items.get("a").mesh, b = V.items.get("b").mesh, pieces = r => { const L = []; r.traverse(o => o.isMesh && L.push(o)); return L; };
  assert.equal(pieces(a).filter(o => o.visible).length, 5, "pied, caisse et boîtier, canon, pièces sombres, voyant");
  assert.ok(pieces(a).every(o => o.castShadow && !o.receiveShadow));
  // mêmes triangles que le fantôme de placement, resté en pièces séparées (à l'arrondi près)
  const G = makeGhost("turret"); G.position.copy(a.position); G.userData.head.rotation.y = 0.7;
  const tris = r => { r.updateMatrixWorld(true); const L = [], v = new T.Vector3(), n = new T.Vector3();
    for (const o of pieces(r)) { if (o === r.userData.flash) continue; const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, I = o.geometry.index, nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < I.count; i += 3) { const t = []; for (let k = 0; k < 3; k++) { const j = I.getX(i + k); v.fromBufferAttribute(P, j).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); t.push(v.x, v.y, v.z, n.x, n.y, n.z); } L.push(t); } }
    return L; };
  const A = tris(a), B = tris(G), reste = [...B]; assert.equal(A.length, B.length);
  let ecart = 0; for (const t of A) { let best = Infinity, k = -1; for (let i = 0; i < reste.length; i++) { let m = 0; for (let j = 0; j < 18 && m < best; j++) m = Math.max(m, Math.abs(t[j] - reste[i][j])); if (m < best) { best = m; k = i; } } reste.splice(k, 1); ecart = Math.max(ecart, best); }
  assert.ok(ecart < 1e-6, "écart " + ecart);
  // une seule forme pour toutes les tourelles ; retirer l'une ne casse pas l'autre
  const formes = r => pieces(r).map(o => o.geometry).filter(g => g.userData.shared); assert.deepEqual(formes(a), formes(b)); assert.equal(formes(a).length, 3);
  let libre = 0; formes(a)[0].addEventListener("dispose", () => libre++); V.remove("a"); assert.equal(libre, 0); assert.equal(a.parent, null);
  // le voyant et l'éclair restent propres à chaque tourelle
  V.update(0.016); assert.equal(b.userData.led.material.color.getHex(), 0x4fff8a); V.turretShot("b", null); V.update(0.016); assert.equal(b.userData.flash.visible, true);
  V.dispose(); assert.equal(libre, 1); assert.equal(scene.children.length, 0);
});

test("tourelle posée ailleurs qu'en Ultra performance : pièces séparées, et le réglage se change en pleine partie", async () => {
  const { T, DeployView, makeGhost } = await charge();
  let pose; const scene = new T.Scene(), game = { scene, spatial: () => ({}), fx: { dust() {} }, room: { state: { deploys: { onAdd: f => pose = f, onRemove() {} } } } };
  const V = new DeployView(game), pieces = r => { const L = []; r.traverse(o => o.isMesh && L.push(o)); return L; };
  pose({ kind: "turret", x: 0, y: 0, z: 0, ry: 1, ammo: 10, mammo: 10 }, "a"); const a = V.items.get("a").mesh, neuves = pieces(a), attendu = pieces(makeGhost("turret")).length + 1;
  assert.equal(neuves.length, attendu, "les pièces du fantôme, plus l'éclair"); assert.ok(neuves.every(o => !o.geometry.userData.shared));
  V.setTiny(false); assert.deepEqual(pieces(a), neuves, "rien ne bouge");
  V.setTiny(true); assert.equal(pieces(a).length, 6); V.setTiny(true); assert.equal(pieces(a).length, 6);
  V.setTiny(false); const apres = pieces(a); assert.equal(apres.length, attendu); assert.ok(neuves.every(o => apres.includes(o)), "ce sont les mêmes pièces");
  // retirée cousue : ses pièces d'origine, déjà envoyées à la carte graphique, sont rendues aussi
  let rendues = 0; for (const o of neuves) o.geometry.addEventListener("dispose", () => rendues++); V.setTiny(true); V.remove("a"); assert.equal(new Set(neuves.map(o => o.geometry)).size, attendu); assert.ok(rendues >= attendu);
  V.dispose(); assert.equal(scene.children.length, 0);
});
