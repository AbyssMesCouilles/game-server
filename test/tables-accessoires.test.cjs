// Accessoires des personnages : rien ne part vers la carte graphique quand rien ne bouge, et rien de dessiné ne manque.
const test = require("node:test"), assert = require("node:assert/strict"), { charge, Carte, lot } = require("./outils-tables.cjs");
test("accessoires : rien ne part quand personne ne bouge, tout est là quand on revient ou après une perte du contexte", async () => {
  const L = await charge("public/js/crowd.js", "public/js/outfitBatch.js"), T = L.THREE;
  const scene = new T.Scene(), c = new L.CrowdParts({ scene, renderer: { isWebGLRenderer: true, getContext: () => ({ getExtension: () => ({}) }) } }); let carte = new Carte();
  const persos = Array.from({ length: 20 }, (_, i) => { const g = new T.Group(), m = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: .7 })); m.castShadow = true; g.add(m); const p = { root: new T.Group(), accessories: [L.cacheAccessory("t" + i, g)] }; p.root.position.x = i; p.root.add(p.accessories[0]); scene.add(p.root); return p; });
  const tour = l => { c.begin(); l.forEach(p => c.add(p)); c.end(); };
  tour(persos); assert.equal(lot(T, c.lot, carte).length, 20); const n = carte.n; tour(persos); lot(T, c.lot, carte); assert.equal(carte.n, n); assert.equal(c.places.usedRows, 3);
  persos[2].root.position.y = 3; tour(persos.slice(0, 4)); tour(persos.slice(0, 4)); assert.equal(lot(T, c.lot, carte).length, 4); // la première image n'a pas été dessinée
  carte = new Carte(); tour(persos.slice(0, 4)); lot(T, c.lot, carte); tour(persos); assert.equal(lot(T, c.lot, carte).length, 20);
  c.dispose();
});
