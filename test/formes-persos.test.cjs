// Personnages et habitants : tous leurs champs posés à la naissance, dans le même ordre pour tous (voir tools/three-patches.js, 23,
// et le constructeur de Character). À part de formes.test.cjs : chaque moitié peut ainsi être retirée sans l'autre.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = process.env.COPIE || path.join(__dirname, ".."), lis = f => fs.readFileSync(path.join(R, f), "utf8").replace(/\r\n/g, "\n");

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

test("habitants : NaN n'est jamais pris pour un champ absent", () => {
  // Un seul « o.pas ?? … » suffirait : pas resterait NaN, la position aussi, et l'habitant ne serait plus jamais dessiné.
  const g = lis("public/js/game.js"), i = g.indexOf("const o = { state: n, skin: n.skin"), fiche = g.slice(i, g.indexOf("};", i)), nan = [...fiche.matchAll(/(\w+): NaN/g)].map(m => m[1]);
  assert.ok(nan.length >= 6, "fiche introuvable");
  for (const f of ["game.js", "street.js", "vueDirecte.js", "habitantsLot.js", "etale.js"]) if (fs.existsSync(path.join(R, "public/js", f))) for (const k of nan) {
    const m = lis("public/js/" + f).match(new RegExp("(?<![\\w$.])o\\??\\." + k + "\\s*(\\?\\?|[!=]==?\\s*(undefined|null|void 0))"));
    assert.ok(!m, f + " : « " + m?.[0] + " » : NaN n'y vaut pas undefined");
  }
});

test("habitants : ce qu'etale.js pose sur leur fiche naît aussi avec elle", { skip: !fs.existsSync(path.join(R, "public/js/etale.js")) }, () => {
  const g = lis("public/js/game.js"), i = g.indexOf("const o = { state: n, skin: n.skin"), noms = new Set([...g.slice(i, g.indexOf("};", i)).matchAll(/(\w+):/g)].map(m => m[1]));
  assert.ok(noms.has("rang"), "à déclarer dans la fiche d'un habitant : rang");
  for (const [, k] of lis("public/js/etale.js").matchAll(/(?<![\w$.])o\.(\w+) = /g)) assert.ok(noms.has(k), "à déclarer dans la fiche d'un habitant : " + k);
});
