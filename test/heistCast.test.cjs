// Personnages, gestes et objets du mode Braquage : tout ce qui est annoncé existe et donne des valeurs saines.
const test = require("node:test"), assert = require("node:assert"), path = require("path"), fs = require("fs"), os = require("os"), { pathToFileURL } = require("url");
const root = path.join(__dirname, ".."), js = f => JSON.stringify(path.join(root, "public/js", f));
let M;
test.before(async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "heist-")), "m.mjs");
  await require("esbuild").build({ stdin: { contents: `export * as THREE from "three"; export * from ${js("heistCast.js")}; export * from ${js("heistPose.js")}; export * from ${js("heistProps.js")};`, resolveDir: root }, bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error" });
  M = await import(pathToFileURL(out).href);
});
const TENUES = "police banque banquier blackout ministere musee conservateur casino croupier videur barman labo labosecu scientifique militaire douanier aeroport marin capitaine majordome jardinier cuisinier bijoutier livreur docker cheminot technicien ouvrier pompiste moine archeologue astronaute opera realisateur pilote prison chasseur bandit mafieux".split(" ");
const GESTES = "crosse poing saisie etrangle relache perdu sac lancer crochet porter etrangleV effondre ko mort_tete mort_corps touche surpris suspect cherche degaine tire radio discute telephone fume cafe montre lampe verifie assis clavier ecrans dort ennui etire inspecte balai sert".split(" ");
const OBJETS = "sac sacMoitie sacPlein liasse lingot bijoux tableauRoule statuette diamant dossier disque fiole couronne montre cle bouteille canette tasse brique reveil balleGolf vase casserole telephone badge carte talkie lampe douille".split(" ");
test("toutes les tenues existent et donnent toujours la même personne", () => {
  for (const id of TENUES) {
    const l = M.GUARD_LOOKS[id]; assert.ok(l, id); assert.ok(["pistol", "baton", "rifle", "none"].includes(l.arme), id); assert.ok(l.variantes >= 2 && l.nom, id);
    for (let g = 0; g < 12; g++) { const a = M.person(`g:${id}:${g}`), b = M.person(`g:${id}:${g}`); assert.deepEqual(a.traits, b.traits); assert.equal(a.hair, b.hair); for (const k in a.traits) assert.ok(Number.isFinite(a.traits[k]) && Math.abs(a.traits[k]) <= 1.6, id + " " + k); assert.ok(a.wear.pieds, id); }
  }
});
test("tous les gestes donnent des nombres finis, du début à la fin", () => {
  for (const n of GESTES) assert.ok(M.POSES[n], n);
  for (const n in M.POSES) { const c = {}, d = Math.min(M.POSES[n].dur, 9); for (const k of [0, 0.5, 1]) for (let t = 0; t <= d; t += d / 40) { const p = M.poseAt(n, t, c, k); for (const s of ["R", "L"]) for (const v of [...p.arms[s], ...p.legs[s]]) assert.ok(Math.abs(v.length() - 1) < 1e-3, n + " " + t); for (const v of [p.drop, p.bob, p.pitch, p.roll, p.spin, p.shift, ...p.head, ...p.spine, ...p.feet.R, ...p.feet.L]) assert.ok(Number.isFinite(v), n); } }
});
test("tous les objets ont une forme et une taille réaliste", () => {
  for (const n of OBJETS) assert.ok(M.PROPS[n], n);
  for (const n in M.PROPS) { const { geometry: g, taille } = M.PROPS[n](); assert.strictEqual(M.PROPS[n]().geometry, g); assert.ok(g.attributes.color && g.attributes.position.count > 30, n); for (const v of g.attributes.position.array) if (!Number.isFinite(v)) assert.fail(n); for (const s of taille) assert.ok(s > 0.001 && s < 1.6, n + " " + taille); }
  for (const k in M.POSE_PROPS) assert.ok(M.PROPS[M.POSE_PROPS[k][0]], k);
});
test("aucun geste ne saute d'une image à l'autre", () => {
  const LIB = { arms: 0.85, gun: 0.2 }, bad = [];
  for (const n in M.POSES) for (const k of [0, 0.5, 1]) {
    const c = {}, d = Math.min(M.POSES[n].dur, 6); let q = null;
    for (let t = 0; t <= d; t += 1 / 60) {
      const p = M.poseAt(n, t, c, k), v = [p.arms.R[0], p.arms.R[1], p.arms.L[0], p.arms.L[1], p.legs.R[0], p.legs.L[0]].map(a => [a.x, a.y, a.z]), g = p.gun ? [...p.gun] : null;
      if (q) { v.forEach((a, i) => { const e = Math.hypot(a[0] - q.v[i][0], a[1] - q.v[i][1], a[2] - q.v[i][2]); if (e > LIB.arms) bad.push(`${n} k${k} t${t.toFixed(2)} membre ${i} ${e.toFixed(2)}`); }); if (g && q.g) { const e = Math.hypot(g[0] - q.g[0], g[1] - q.g[1], g[2] - q.g[2]); if (e > LIB.gun) bad.push(`${n} t${t.toFixed(2)} arme ${e.toFixed(2)}`); } }
      q = { v, g };
    }
  }
  assert.deepEqual(bad.slice(0, 12), []);
});

/** Squelette au repos, comme dans le jeu (Soldier : centimètres, debout après rotation). */
function squelette() {
  const T = M.THREE, bones = {}, arm = new T.Object3D(); arm.scale.setScalar(0.01); arm.rotation.x = -Math.PI / 2;
  for (const [n, p, x, y, z, a, b, c, d] of require("./heistCast.squelette.json")) { const o = bones[n] = new T.Bone(); o.name = "mixamorig" + n; o.position.set(x, y, z); o.quaternion.set(a, b, c, d); o.userData.rest = [x, y, z, a, b, c, d]; (bones[p] || arm).add(o); }
  arm.updateMatrixWorld(true); return bones;
}
test("chaque tenue se construit, dans ses trois variantes, et tout se libère", () => {
  for (const id of TENUES) for (let g = 0; g < 3; g++) {
    const nom = `g:${id}:${g}`, r = M.castOf(nom).build(squelette()), G = r.meshes[0].geometry, p = G.attributes.position; assert.equal(r.meshes.length, 1, nom); assert.ok(p.count > 6000 && p.count < 12500, `${nom} ${p.count}`);
    for (const k of ["position", "normal", "skinWeight"]) for (const v of G.attributes[k].array) if (!Number.isFinite(v)) assert.fail(`${nom} ${k}`);
    let haut = 0; for (let i = 0; i < p.count; i++) haut = Math.max(haut, p.getY(i)); assert.ok(haut > 1.7 && haut < 2.25, `${nom} hauteur ${haut}`);
    const far = G.userData.far; assert.ok(far.index.count < G.index.count * 0.5 && far.index.count > 1500, `${nom} loin ${far.index.count}/${G.index.count}`); r.skeleton.dispose();
  }
  M.releaseCast();
});
