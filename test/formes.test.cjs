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

require("node:v8").setFlagsFromString("--allow-natives-syntax");
const meme = new Function("a", "b", "return %HaveSameMap(a, b)"), rapide = new Function("a", "return %HasFastProperties(a)");
const formes = (l, nom) => { for (const o of l) { assert.ok(rapide(o), nom + " : objet en mode lent"); assert.ok(meme(l[0], o), nom + " : " + Object.keys(o).filter(k => !Object.keys(l[0]).includes(k)) + " / " + Object.keys(l[0]).filter(k => !Object.keys(o).includes(k))); } };

test("maillages, matières et géométries gardent une seule forme, quel que soit l'ordre où le jeu les remplit", async () => {
  const T = await module3(src), geo = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3)); return g; };
  const M = Array.from({ length: 5 }, () => new T.Mesh(geo(), new T.MeshStandardMaterial()));
  M[1].onBeforeRender = () => {}; M[1].decorFixe = true; M[2].decorFixe = M[2].staticShadow = true; M[3].dynamicGeometry = true; M[3].onAfterRender = () => {}; M[3].onBeforeRender = () => {}; M[4].staticShadow = true;
  formes(M, "maillage");
  const m = M.map(o => o.material); m[1].onBeforeCompile = () => {}; m[2].customProgramCacheKey = () => "x"; m[2].onBeforeCompile = () => {}; m[3].breezeFields = {}; for (const x of m) x.addEventListener("dispose", () => {});
  formes(m, "matière");
  const g = M.map(o => o.geometry); g[1].addEventListener("dispose", () => {}); g[2].partie = {}; g[2]._attrList = []; g[3].parameters = {}; g[4]._attrList = []; g[4].addEventListener("dispose", () => {});
  formes(g, "géométrie");
});

test("les fiches du moteur de rendu : une seule forme par famille, champs absents toujours vides", () => {
  const P = new Function(src.slice(src.indexOf("function FicheMatiere()"), src.indexOf("function painterSortStable(")) + "return WebGLProperties();")();
  const a = P.get({ isMaterial: true }), b = P.get({ isMaterial: true }), t = P.get({ isTexture: true }), u = P.get({ isTexture: true }), x = P.get({});
  a.programs = new Map(); a.photo = new Float64Array(2); a.__version = 1; b.__version = 1; b.receiveShadow = true; b.currentProgram = {};
  t.regle = {}; t.__webglInit = true; u.__version = 3;
  formes([a, b], "fiche de matière"); formes([t, u], "fiche de texture");
  assert.ok(Object.values(P.get({ isMaterial: true })).every(v => v === undefined)); assert.deepEqual(Object.keys(x), []);
  for (const [, k] of src.matchAll(/\bmaterialProperties\.(\w+)/g)) assert.ok(k in a, "champ hors de la fiche : " + k);
});

test("moteur WebGPU : les fonctions d'origine posées sur chaque matière ne remplacent pas celles de ses propres matières", () => {
  const gpu = require("../tools/three-patches.js").patchGPU(fs.readFileSync(path.join(path.dirname(require.resolve("three")), "three.webgpu.js"), "utf8")).replace(/\r\n/g, "\n");
  const i = gpu.indexOf("\tfromMaterial( material ) {"), code = gpu.slice(i, gpu.indexOf("\n\t}\n", i) + 3);
  class Noeud { customProgramCacheKey() { return "noeud"; } } class M { constructor() { this.onBeforeCompile = this.onBeforeCompile; this.customProgramCacheKey = this.customProgramCacheKey; this.couleur = 7; } onBeforeCompile() {} customProgramCacheKey() { return "origine"; } }
  const bib = new (new Function("return class {" + code + "}")())(); bib.getMaterialNodeClass = () => Noeud;
  const n = bib.fromMaterial(new M()); assert.equal(n.couleur, 7); assert.equal(n.customProgramCacheKey(), "noeud"); assert.ok(!Object.hasOwn(n, "onBeforeCompile"));
  const m = new M(); m.customProgramCacheKey = () => "à moi"; assert.equal(bib.fromMaterial(m).customProgramCacheKey(), "à moi");
});

test("les boucles de matrices de chaque famille sont des copies exactes de celles d'Object3D", async () => {
  const T = await module3(src), O = T.Object3D.prototype;
  for (const C of [T.Mesh, T.Group, T.Bone, T.InstancedMesh]) for (const f of ["updateMatrix", "updateMatrixWorld", "updateWorldMatrix"]) {
    assert.ok(Object.hasOwn(C.prototype, f), C.name + "." + f); assert.notEqual(C.prototype[f], O[f]); assert.equal(C.prototype[f].toString(), O[f].toString());
  }
});

test("huit copies du dessin : les bonnes familles, et le même code que l'original", async () => {
  const T = await module3(src), s = (m, o) => m.sorte + o.sorte, mesh = new T.Mesh(), copies = new T.InstancedMesh(undefined, undefined, 1), os = new T.SkinnedMesh();
  assert.deepEqual([new T.MeshStandardMaterial(), new T.MeshLambertMaterial(), new T.MeshBasicMaterial(), new T.MeshPhysicalMaterial(), new T.MeshDepthMaterial(), new T.ShaderMaterial(), new T.SpriteMaterial()].map(m => [s(m, mesh), s(m, copies), s(m, os), s(m, new T.Sprite())]), [[0, 1, 1, 1], [2, 3, 3, 3], [4, 5, 5, 5], ...Array(4).fill([6, 7, 7, 7])]);
  for (const k in new T.MeshStandardMaterial()) assert.notEqual(k, "sorte");
  const coupe = (debut, fin) => { const i = src.indexOf(debut); assert.ok(i > 0, debut); return src.slice(i + debut.length, src.indexOf(fin, i)); }, sans = t => t.replace(/_this\.renderBufferDirect\(/g, "renderBufferDirect(").replace(/\b(renderBufferDirect|setProgram|memesValeurs)[0-7]\(/g, "$1(");
  for (let k = 0; k < 8; k++) {
    assert.equal(sans(coupe(`function renderObject${k}( `, "\n\t\t}")), sans(coupe("function renderObject( object, scene, camera", "\n\t\t}")).replace(/^/, "object, scene, camera"));
    assert.equal(sans(coupe(`function renderBufferDirect${k}( `, "\n\t\t}")), sans(coupe("this.renderBufferDirect = function ( ", "\n\t\t}")));
    assert.equal(sans(coupe(`function setProgram${k}( `, "\n\t\t}")), sans(coupe("function setProgram( ", "\n\t\t}")));
    assert.equal(coupe(`function memesValeurs${k}( `, "\n\t}"), coupe("function memesValeurs( ", "\n\t}"));
  }
});

// Champs écrits sur un personnage depuis un autre fichier : [fichier, nom que le personnage y porte].
const AILLEURS = [["attention.js", "c"], ["breeze.js", "c"], ["rotationPose.js", "c"], ["heistPose.js", "char"], ["lobbyPose.js", "ch"], ["lobbyProps.js", "ch"], ["guard.js", "ch"], ["sweetMoves.js", "this"], ["sweetFx.js", "ch"], ["street.js", "[ch]"],
  ["combatDetail.js", "(?:c|g\\.me)"], ["arsenal.js", "(?:char|this\\.me)"], ["habitantsLot.js", "(?:p\\.)?c"], ["corpsRigide.js", "char"], ["game.js", "(?:ch|this\\.me|[or]\\.char)"], ["main.js", "(?:lobbyChar|lm\\.char)"], ["heist.js", "c(?=\\.guardLook)"]];
const ecrits = (texte, qui) => [...texte.matchAll(new RegExp("(?<![\\w$.])" + qui + "\\.([a-zA-Z_]\\w*) ?(?:=(?![=>])|\\|\\|=|\\?\\?=|[-+*]=|\\+\\+|--)", "g"))].map(m => m[1]);

test("personnages : tout champ écrit un jour est posé dans le constructeur, dans le même ordre pour tous", () => {
  const s = lis("public/js/character.js"), i = s.indexOf("export class Character {"), C = s.slice(i, s.indexOf("\n}\n", i)), a = C.indexOf("  constructor("), K = C.slice(a, C.indexOf("    if (template)", a));
  const poses = new Set([...K.matchAll(/\bthis\.([a-zA-Z_]\w*) =\s/g)].map(m => m[1])), fonctions = [...C.matchAll(/^  (?:get |set |async )?([a-zA-Z_]\w*)\(.*\{/gm)].map(m => m[1]);
  const manque = new Set(ecrits(C, "this").filter(k => !poses.has(k)));
  for (const [f, qui] of AILLEURS) for (const k of ecrits(lis("public/js/" + f), qui)) if (!poses.has(k)) manque.add(f + " " + k);
  // gripHand : posé puis retiré avec delete, il doit rester le dernier. Les autres ne sont pas des personnages (pièce de toile, réserve…).
  manque.delete("sweetMoves.js gripHand");
  assert.deepEqual([...manque], [], "à déclarer dans le constructeur de Character");
  assert.ok(!poses.has("gripHand")); for (const k of poses) assert.ok(!fonctions.includes(k), k + " cacherait une fonction");
  // NaN remplace undefined seulement là où personne ne fait la différence
  const nan = K.slice(K.indexOf("// vraie valeur de départ"), K.indexOf("// 2)")), tout = [s, ...AILLEURS.map(([f]) => lis("public/js/" + f))].join("\n");
  for (const [, k] of nan.matchAll(/this\.(\w+) =\s/g)) assert.ok(!new RegExp("\\b(c|ch|char|this|me)\\??\\." + k + "\\s*(\\?\\?|[!=]==?\\s*(undefined|null))").test(tout), k + " est comparé à undefined : NaN n'y est pas équivalent");
});

test("habitants : les champs de leur fiche naissent avec elle", () => {
  const g = lis("public/js/game.js"), i = g.indexOf("const o = { state: n, skin: n.skin"), fiche = g.slice(i, g.indexOf("};", i)), f = d => { const a = g.indexOf(d); assert.ok(a > 0, d); return g.slice(a, g.indexOf("\n  }\n", a)); };
  const noms = new Set([...fiche.matchAll(/(\w+):/g)].map(m => m[1])), rue = lis("public/js/street.js"), h = rue.indexOf("  hold(id,o,dt){");
  for (const k of [...ecrits(f("  updateNpcs(image) {"), "o"), ...ecrits(f("  vueFraiche() {"), "o"), ...ecrits(rue.slice(h, rue.indexOf("\n  }\n", h)), "o"), ...ecrits(lis("public/js/habitantsLot.js"), "o")]) assert.ok(noms.has(k), "à déclarer dans la fiche d'un habitant : " + k);
});
