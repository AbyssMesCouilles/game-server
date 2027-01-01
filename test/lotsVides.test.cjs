const test = require("node:test"), assert = require("node:assert/strict");

test("objets au sol : un lot vide quitte l'image une fois la partie prête, et revient avec le premier objet", async () => {
  const T = await import("three"), { PickupField } = await import("../public/js/pickups.js");
  const scene = new T.Scene(), F = new PickupField(scene), vus = () => [F.bm, F.ring.mesh, F.beam.mesh].map(m => m.visible).join();
  assert.equal(vus(), "true,true,true", "pendant le chargement, rien n'est caché : les programmes se préparent");
  F.add("a", "ar", 0, 0, 0, 0); F.remove("a");
  assert.equal(vus(), "true,true,true");
  F.ready(); assert.equal(vus(), "false,false,false");
  F.add("b", "ar", 0, 1, 0, 0); assert.equal(vus(), "true,true,false", "un objet commun n'a pas de faisceau");
  F.add("c", "smg", 3, 2, 0, 0); assert.equal(vus(), "true,true,true");
  F.remove("b"); assert.equal(vus(), "true,true,true");
  F.remove("c"); assert.equal(vus(), "false,false,false");
  // le lot s'agrandit (32 anneaux au départ) : la nouvelle table reste visible, et se cache comme l'ancienne
  for (let i = 0; i < 40; i++) F.add("n" + i, "ar", 2, i, 0, 0);
  assert.equal(vus(), "true,true,true"); assert.equal(F.ring.mesh.count, 40);
  for (let i = 0; i < 40; i++) F.remove("n" + i);
  assert.equal(vus(), "false,false,false"); assert.equal(scene.children.filter(o => o.visible).length, 0);
  // Ultra performance : le faisceau reste hors de l'image par son calque, visible ou non
  F.setBare(true); F.add("d", "ar", 3, 0, 0, 0); assert.equal(F.beam.mesh.layers.mask >>> 0, 2 ** 31);
  F.dispose();
});

test("objets au sol : après un changement de réglage, les lots vides repassent deux images puis se cachent de nouveau", async () => {
  const T = await import("three"), { PickupField } = await import("../public/js/pickups.js");
  const F = new PickupField(new T.Scene()), vus = () => [F.bm, F.ring.mesh, F.beam.mesh].map(m => m.visible).join();
  F.setBare(false); F.update(1); assert.equal(vus(), "true,true,true", "pendant le chargement, rien ne change");
  F.ready(); F.setBare(false); assert.equal(vus(), "true,true,true");
  // deux images dessinées avec eux, même quand elles se suivent à moins d'un soixantième de seconde
  F.update(1.001); assert.equal(vus(), "true,true,true"); F.update(1.002); assert.equal(vus(), "true,true,true");
  F.update(1.003); assert.equal(vus(), "false,false,false"); F.update(1.004); assert.equal(vus(), "false,false,false");
  // un objet posé entre-temps garde ses lots
  F.setBare(true); F.add("a", "ar", 0, 0, 0, 0); for (let i = 0; i < 4; i++) F.update(2 + i); assert.equal(vus(), "true,true,false");
  F.dispose();
});

test("objets au sol : des objets déjà posés au chargement restent visibles", async () => {
  const T = await import("three"), { PickupField } = await import("../public/js/pickups.js");
  const F = new PickupField(new T.Scene()); F.add("a", "ar", 2, 0, 0, 0); F.ready();
  assert.ok(F.bm.visible && F.ring.mesh.visible && F.beam.mesh.visible); F.dispose();
});
