const test = require("node:test"), assert = require("node:assert/strict");

test("toute la horde tient dans un seul lot, sans rien perdre d'un zombie", async () => {
  const T = await import("three"), { ZombieModel, prewarmKits } = await import("../public/js/zombies.js"), { HordeLot } = await import("../public/js/hordeLot.js");
  assert.equal(HordeLot.ok({ renderer: {} }), false, "WebGPU : un maillage par zombie");
  assert.equal(HordeLot.ok({ renderer: { isWebGLRenderer: true, getContext: () => ({ getExtension: () => null }) } }), false, "sans multi_draw : un maillage par zombie");
  const scene = new T.Scene(), kits = prewarmKits(true), preview = new ZombieModel("walker", 0);
  assert.ok(kits.length >= 30 && kits.includes(preview.kit));
  const lot = new HordeLot({ scene }, kits, preview.kit), zs = new Map(), cam = new T.Vector3();
  ["walker", "boss", "pig", "dog", "archer"].forEach((t, i) => { const m = new ZombieModel(t, 0); scene.add(m.root); m.root.position.x = i; zs.set(i, { m }); });
  const m0 = zs.get(0).m, boss = zs.get(1).m, archer = zs.get(4).m;
  // un zombie déjà dessiné seul a un tableau d'os agrandi : il ne doit pas déborder sur la ligne suivante
  boss.skeleton.computeBoneTexture(); m0.setLost(4); m0.mat.emissive.setRGB(.25, .04, 0);
  lot.update(zs, cam, []);
  assert.equal(lot.high, 4, "l'archer garde son squelette dans la scène, il reste seul");
  assert.equal(archer.mesh.visible, true);
  const row = m => m.lot * lot.cols * 4;
  for (const m of [m0, boss]) {
    const n = m.skeleton.bones.length * 16;
    assert.deepEqual(lot.data.slice(row(m), row(m) + n), Float32Array.from(m.skeleton.boneMatrices.subarray(0, n)));
    assert.equal(m.mesh.visible || m.eyes.visible, false);
  }
  assert.equal(lot.data[row(m0) + lot.cols * 4 - 8], .25);
  // mort : la partie rallume ses yeux, le lot continue de le dessiner une seule fois
  zs.delete(0); m0.eyes.visible = true; lot.update(zs, cam, [{ m: m0 }]);
  assert.equal(m0.eyes.visible, false); assert.equal(m0.lot, 0);
  // hors du champ, puis disparu : il rend sa place et retrouve son dessin seul
  boss.root.visible = false; lot.update(zs, cam, []);
  assert.equal(lot.list.filter(Boolean).length, 2); assert.equal(m0.mesh.visible && m0.eyes.visible && boss.mesh.visible, true);
  lot.dispose(); assert.equal(scene.children.some(o => o.isBatchedMesh), false);
  for (const { m } of zs.values()) assert.equal(m.mesh.visible, true);
});

test("Apocalypse en Ultra performance : les zombies de la Décharge mêlés à la horde sont dans le lot, sauf l'archer et le costaud", async () => {
  const T = await import("three"), { ZombieModel, prewarmKits, guestKits } = await import("../public/js/zombies.js"), { HordeLot } = await import("../public/js/hordeLot.js"), A = require("../shared/apocalypse");
  const ville = prewarmKits(true, true), invites = guestKits(false), preview = new ZombieModel("walker", 0), scene = new T.Scene();
  const lot = new HordeLot({ scene }, [...new Set([...ville, preview.kit])], preview.kit, invites), avant = new HordeLot({ scene }, [...new Set([...ville, preview.kit])], preview.kit);
  // tout ce qu'une vague peut envoyer, dans toutes ses variantes : si une vague gagne un type, ce test le dit
  const types = new Set(); for (let n = 1; n <= 60; n++) for (const k in A.wave(n)) types.add(k);
  const seuls = [...types].filter(t => [0, 1, 2, 3].some(v => !lot.ids.has(new ZombieModel(t, v).kit)));
  assert.deepEqual(seuls.sort(), ["archer", "bullie"]);
  assert.equal(lot.cols, avant.cols, "la table des os garde la même largeur");
  // 42 vivants et 16 corps au plus, avec la réserve d'un boss : tout le monde a sa place
  const zs = new Map(), L = [...types].filter(t => !seuls.includes(t)); for (let i = 0; i < 60; i++) { const m = new ZombieModel(L[i % L.length], i); scene.add(m.root); zs.set(i, { m }); }
  lot.update(zs, new T.Vector3(), []); assert.equal(lot.high, 60); assert.ok([...zs.values()].every(({ m }) => !m.mesh.visible && !m.eyes.visible));
  // le réglage change en pleine partie : les invités redeviennent seuls, puis reviennent ; ceux de la ville ne bougent pas
  const ville0 = new Set([...ville, preview.kit]), seul = m => m.mesh.visible && m.eyes.visible && m.lot === -1, dedans = m => !m.mesh.visible && !m.eyes.visible && m.lot >= 0;
  lot.setTiny(false); lot.update(zs, new T.Vector3(), []); assert.deepEqual([...lot.ids.keys()].filter(k => !avant.ids.has(k)), [], "les mêmes modèles que sans invités");
  assert.ok([...zs.values()].every(({ m }) => ville0.has(m.kit) ? dedans(m) : seul(m))); assert.ok([...zs.values()].some(({ m }) => seul(m)));
  lot.setTiny(true); lot.update(zs, new T.Vector3(), []); assert.ok([...zs.values()].every(({ m }) => dedans(m)));
  avant.setTiny(true); assert.equal([...avant.ids.keys()].length, ville0.size, "partie commencée sans Ultra performance : aucune place réservée");
  // partie personnalisée : tous les modèles de base, toujours sans l'archer ni ceux dont deux faces se confondent
  const tous = guestKits(true); assert.ok(tous.length > invites.length && tous.every(k => !["archer", "bullie", "giant", "boss"].includes(k.type) && !A.byId[k.type]));
  lot.dispose(); avant.dispose();
});
