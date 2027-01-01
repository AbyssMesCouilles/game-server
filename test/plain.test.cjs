const test = require("node:test"), assert = require("node:assert/strict");

async function outils() { return { T: await import("three"), ...await import("../public/js/plain.js"), ...await import("../public/js/breeze.js") }; }
const fige = o => { o.matrixAutoUpdate = false; return o; };

test("Ultra performance : les feuillages sont réunis en un seul objet qui balance toujours au vent", async () => {
  const { T, plainWorld, foliageWind } = await outils(), scene = new T.Scene(), vert = c => { const m = new T.MeshLambertMaterial({ color: c }); foliageWind(m); return m; };
  const arbres = [0x3f6b2a, 0x2c4f22].map((c, i) => fige(new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(i * 3, 2, 0), vert(c)))), mur = fige(new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ color: 0xff0000 }))); scene.add(...arbres, mur);
  const P = plainWorld(scene, () => [...arbres, mur], new Set()), unis = () => scene.children.filter(o => o.name === "décor uni");
  P.set(true, true); assert.equal(arbres[0].visible, true, "couleurs unies sans Ultra : rien ne change"); assert.equal(unis().length, 1); P.set(false);
  P.set(true, false); assert.equal(unis().length, 2); assert.ok(arbres.every(o => !o.visible) && !mur.visible);
  const u = unis().find(o => o.material.breezeFields); assert.equal(u.geometry.attributes.position.count, 48); assert.equal(u.material.breezeFields.briseT, arbres[0].material.breezeFields.briseT, "la même horloge du vent");
  assert.equal(u.material.customProgramCacheKey(), arbres[0].material.customProgramCacheKey(), "le même shader");
  assert.ok(u.renderOrder < unis().find(o => !o.material.breezeFields).renderOrder, "dessinés avant le décor, comme les originaux : deux surfaces confondues gardent le même gagnant");
  for (const [i, c] of [[0, 0x3f6b2a], [30, 0x2c4f22]]) { const t = new T.Color(c), C = u.geometry.attributes.color; for (const [k, v] of [["getX", t.r], ["getY", t.g], ["getZ", t.b]]) assert.ok(Math.abs(C[k](i) - v) < 1 / 65535); }
  P.set(false); assert.equal(unis().length, 0); assert.ok(arbres.every(o => o.visible) && mur.visible);
});

test("Ultra performance : portes, caisses, murs cassables et gobelets en un seul dessin, qui suit tout ce que le jeu leur fait", async () => {
  const { T, plainWorld } = await outils(), scene = new T.Scene(), M = new T.Matrix4(), rouge = new T.MeshStandardMaterial({ color: 0x804020 });
  const caisses = new T.InstancedMesh(new T.BoxGeometry(), rouge, 2), place = (o, i, x, a = 0, k = 1) => { o.setMatrixAt(i, M.makeRotationY(a).scale(new T.Vector3(k, k * 2, k)).setPosition(x, 1, 0)); o.instanceMatrix.needsUpdate = true; };
  place(caisses, 0, 0); place(caisses, 1, 5); caisses.petit = true;
  const pg = new T.BoxGeometry().toNonIndexed(), mur = fige(new T.Mesh(pg, new T.MeshLambertMaterial({ color: 0x00ff00 }))); mur.petit = mur.dynamicGeometry = true; const entier = pg.attributes.position.array.slice();
  const vitre = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ transparent: true, opacity: .3 }), 1); vitre.petit = true;
  scene.add(caisses, mur, vitre); const P = plainWorld(scene, () => [caisses, mur, vitre], new Set()), lot = () => scene.children.filter(o => o.name === "petits objets");
  P.set(true, true); assert.equal(lot().length, 0, "couleurs unies sans Ultra : rien ne change"); P.set(false);
  P.set(true, false); assert.equal(lot().length, 1); assert.deepEqual([caisses.visible, mur.visible, vitre.visible], [false, false, true], "une vitre reste dessinée seule"); assert.ok(lot()[0].renderOrder < 0, "avant le décor");
  // chaque sommet du lot est là où l'objet d'origine l'aurait dessiné, avec la même normale
  const egal = (o, debut, q) => { const A = o.geometry.attributes, n = A.position.count, L = lot()[0].geometry.attributes, a = new T.Vector3(), b = new T.Vector3(), N = new T.Matrix3();
    for (let i = 0; i < q; i++) { if (o.isInstancedMesh) o.getMatrixAt(i, M); else M.identity(); N.getNormalMatrix(M); for (let j = 0; j < n; j++) { const d = debut + i * n + j;
      assert.ok(a.fromBufferAttribute(A.position, j).applyMatrix4(M).distanceTo(b.fromBufferAttribute(L.position, d)) < 1e-5); assert.ok(a.fromBufferAttribute(A.normal, j).applyMatrix3(N).normalize().distanceTo(b.fromBufferAttribute(L.normal, d)) < 1e-4); } } };
  egal(caisses, 0, 2); egal(mur, 48, 1); const A = lot()[0].geometry.attributes, c = new T.Color(0x804020); assert.ok(Math.abs(A.color.getX(0) - c.r) < 1e-4); assert.ok(A.color.getY(48) > .99);
  // rien ne bouge : rien n'est envoyé ; une porte tourne : seuls ses sommets partent
  let v = A.position.version; P.suit(); assert.equal(A.position.version, v); place(caisses, 1, 5, .7); P.suit(); assert.ok(A.position.version > v); assert.deepEqual(A.position.updateRanges, [{ start: 24 * 3, count: 24 * 3 }]); egal(caisses, 0, 2);
  // caisse détruite puis remise, mur cassé puis réparé
  caisses.setMatrixAt(0, M.makeScale(0, 0, 0)); caisses.instanceMatrix.needsUpdate = true; P.suit(); assert.ok([...A.position.array.slice(0, 72)].every(x => x === 0)); assert.ok([...A.normal.array.slice(0, 96)].every(Number.isFinite));
  place(caisses, 0, 0); pg.attributes.position.array.fill(3); pg.attributes.position.needsUpdate = true; P.suit(); egal(caisses, 0, 2); assert.ok([...A.position.array.slice(48 * 3)].every(x => x === 3));
  pg.attributes.position.array.set(entier); pg.attributes.position.needsUpdate = true; P.suit(); egal(mur, 48, 1);
  // gobelets de la partie : ajoutés après la carte, avec leur couleur à chacun, puis retirés en partant
  const gob = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 3); for (let i = 0; i < 3; i++) { place(gob, i, 10 + i); gob.setColorAt(i, new T.Color(i / 2, 0, 1)); } scene.add(gob);
  const retire = P.avec([gob, undefined]); P.suit(); assert.equal(lot().length, 1); assert.equal(gob.visible, false); egal(gob, 84, 3); assert.ok(Math.abs(lot()[0].geometry.attributes.color.getX(84 + 24) - .5) < 1e-4);
  P.set(false); assert.equal(lot().length, 0); assert.ok(gob.visible && caisses.visible && mur.visible); P.set(true, false); assert.equal(gob.visible, false, "l'Ultra remis en pleine partie les reprend");
  // la partie se ferme : l'ancien lot est libéré tout de suite, rien n'est recalculé tant qu'on ne dessine pas
  retire(); assert.equal(lot().length, 0); assert.equal(gob.visible, true); P.suit(); assert.equal(lot().length, 1); assert.equal(lot()[0].geometry.attributes.position.count, 84); assert.equal(gob.visible, true);
  const r1 = P.avec([gob]); r1(); P.set(false); P.suit(); assert.equal(lot().length, 0);
  // ajoutés hors Ultra : rien ; l'Ultra mis ensuite les prend
  const r2 = P.avec([gob]); assert.equal(lot().length, 0); assert.equal(gob.visible, true); P.set(true, false); assert.equal(gob.visible, false); r2(); P.set(false);
});
