// Objets de même forme pour le moteur JavaScript (tools/three-patches.js, 23 et suivants) : aucune valeur ne change,
// seulement l'ordre et la présence des champs. Ces essais échouent si un champ réapparaît après la naissance d'un objet.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = path.join(__dirname, ".."), lis = f => fs.readFileSync(path.join(R, f), "utf8").replace(/\r\n/g, "\n");
const brut = fs.readFileSync(path.join(path.dirname(require.resolve("three")), "three.module.js"), "utf8"), src = require("../tools/three-patches.js").patch(brut);
const module3 = s => import("data:text/javascript;base64," + Buffer.from(s).toString("base64"));

test("redefini répond comme Object.hasOwn sur le three.js d'origine", async () => {
  const { redefini } = await import("../public/js/redefini.js"), corps = T => {
    class Ondule extends T.MeshStandardMaterial { onBeforeCompile() { return 1; } customProgramCacheKey() { return "ondule"; } }
    class Lot extends T.BatchedMesh { onBeforeRender() { return 2; } }
    const perso = new T.MeshLambertMaterial(), lache = new T.Mesh(), lot = new Lot(1, 3, 3, perso); perso.onBeforeCompile = () => {}; lache.onBeforeRender = () => {};
    return { m: [new T.MeshStandardMaterial(), new T.MeshBasicMaterial(), new T.ShaderMaterial(), new Ondule(), new Ondule().clone(), perso, perso.clone()], o: [new T.Mesh(), new T.Group(), new T.InstancedMesh(undefined, undefined, 1), lot, lache, lache.clone()] };
  };
  const a = corps(await module3(brut)), b = corps(await module3(src));
  a.m.forEach((m, i) => assert.equal(redefini(b.m[i], "onBeforeCompile"), Object.hasOwn(m, "onBeforeCompile"), "matière " + i));
  a.o.forEach((o, i) => assert.equal(redefini(b.o[i], "onBeforeRender"), Object.hasOwn(o, "onBeforeRender"), "objet " + i));
  a.m.forEach((m, i) => assert.equal(b.m[i].customProgramCacheKey(), m.customProgramCacheKey(), "clé " + i));
});

test("plus aucun Object.hasOwn sur les fonctions que three.js pose maintenant lui-même", () => {
  const dossier = d => fs.readdirSync(path.join(R, d), { withFileTypes: true }).flatMap(f => /^(build|morne)/.test(f.name) ? [] : f.isDirectory() ? dossier(d + "/" + f.name) : f.name.endsWith(".js") ? [d + "/" + f.name] : []);
  for (const f of dossier("public/js")) assert.ok(!/hasOwn(Property)?(\.call)?\([^)]*(onBefore|onAfter|customProgram)/.test(lis(f)), f);
  assert.ok(!/hasOwn\([^)]*(onBefore|onAfter|customProgram)/.test(src));
});
