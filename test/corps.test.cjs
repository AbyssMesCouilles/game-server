// Mains et corps : sur toutes les tenues, le garde-fou sort les mains et les avant-bras du corps, sans saut ni valeur folle.
const test = require("node:test"), assert = require("node:assert"), path = require("path"), fs = require("fs"), os = require("os"), { pathToFileURL } = require("url");
const root = path.join(__dirname, ".."), js = f => JSON.stringify(path.join(root, "public/js", f));
let M, T;
test.before(async () => {
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === "getImageData" || k === "createImageData") ? (a, b, w, h) => ({ data: new Uint8ClampedArray(4 * (w || a) * (h || b)) }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => ({ width: 1 }), set: (o, k, v) => (o[k] = v, true) });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, addEventListener() {} }), createElementNS: () => ({ style: {}, addEventListener() {} }) };
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "corps-")), "m.mjs");
  await require("esbuild").build({ stdin: { contents: `export * as THREE from "three"; export { guardHands, handHits } from ${js("guard.js")}; export { SKINS, buildModel } from ${js("skins.js")}; export { LOBBY_IDLES, lobbyPose } from ${js("lobbyPose.js")}; export * as AT from ${js("lobbyAttitudes.js")};`, resolveDir: root }, bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], outfile: out, logLevel: "error", define: { __PREVIEWS__: "{}" } });
  M = await import(pathToFileURL(out).href); T = M.THREE;
});
/** Squelette au repos, comme dans le jeu, face à +Z. */
function perso(model) {
  const bones = {}, r = new T.Object3D(), pivot = new T.Object3D(), arm = new T.Object3D(); arm.scale.setScalar(0.01); arm.rotation.x = -Math.PI / 2; pivot.rotation.y = Math.PI; r.add(pivot); pivot.add(arm);
  for (const [n, p, x, y, z, a, b, c, d] of require("./heistCast.squelette.json")) { const o = bones[n] = new T.Bone(); o.name = "mixamorig" + n; o.position.set(x, y, z); o.quaternion.set(a, b, c, d); o.userData.rest = [x, y, z, a, b, c, d]; (bones[p] || arm).add(o); }
  r.updateMatrixWorld(true); const m = M.buildModel(model, bones); r.updateMatrixWorld(true); return { root: r, bones, model: m, accessories: [], skin: model };
}
const vise = (c, bone, child, dir) => { // tourne un os pour pointer dans une direction
  const b = c.bones[bone], a = b.getWorldPosition(new T.Vector3()), d = c.bones[child].getWorldPosition(new T.Vector3()).sub(a).normalize(), q = new T.Quaternion().setFromUnitVectors(d, dir.clone().normalize()).multiply(b.getWorldQuaternion(new T.Quaternion()));
  b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)); b.updateMatrixWorld(true);
};
const D = (x, y, z) => new T.Vector3(x, y, z);
// gestes volontairement mal pensés : main dans le ventre, entre les jambes, dans la tête, dans le dos
const pieges = () => ({ ventre: [D(.3, -1, .1), D(-1, .1, .1)], jambes: [D(.05, -1, .05), D(-.35, -1, .02)], tete: [D(.7, .2, .3), D(-.8, .6, -.25)], hanche: [D(.6, -.8, -.3), D(-.7, -.5, .3)], menton: [D(.2, -.7, .7), D(-.3, 1, -.3)] });
const pose = (c, [a, b]) => { for (const [s, k] of [["Left", 1], ["Right", -1]]) { vise(c, s + "Arm", s + "ForeArm", D(a.x * k, a.y, a.z)); vise(c, s + "ForeArm", s + "Hand", D(b.x * k, b.y, b.z)); } };
test("aucune main ne reste dans le corps, quelle que soit la tenue", () => {
  const bad = [], PIEGES = pieges(); let n = 0, before = 0;
  for (const s of M.SKINS.filter(s => s.model)) {
    const c = perso(s.model);
    for (const k in PIEGES) {
      c.handGuard = null; pose(c, PIEGES[k]); before += M.handHits(c, .015).length ? 1 : 0;
      for (let i = 0; i < 4; i++) { pose(c, PIEGES[k]); const m = M.guardHands(c); assert.ok(Number.isFinite(m)); }
      for (const h of ["LeftHand", "RightHand"]) for (const v of c.bones[h].matrixWorld.elements) assert.ok(Number.isFinite(v), s.id);
      const h = M.handHits(c, .015)[0]; n++; if (h) bad.push(`${s.id} ${k} ${h.side} ${h.at} ${h.in} ${Math.round(h.d * 1000)} mm`);
    }
  }
  assert.ok(n >= 48 * 5, "tenues contrôlées : " + n); assert.ok(before > n * .6, "les pièges doivent toucher le corps : " + before); assert.deepEqual(bad, []);
});
test("une main bien placée ne bouge pas, une main qui balaie le corps ne saute pas", () => {
  for (const id of ["s1_neko", "golem", "s1_yumi", "nounours"]) {
    const c = perso(M.SKINS.find(s => s.id === id).model), v = D(), p = D();
    pose(c, [D(1, .1, .3), D(1, .2, .4)]); const q = c.bones.LeftArm.quaternion.clone(); assert.equal(M.guardHands(c), 0); assert.ok(q.equals(c.bones.LeftArm.quaternion));
    let max = 0; for (let i = 0; i < 180; i++) { const x = .9 - i / 100; pose(c, [D(.35, -.9, .3), D(x, -.1, .35)]); M.guardHands(c); c.bones.LeftHand.getWorldPosition(v); if (i) max = Math.max(max, v.distanceTo(p)); p.copy(v); }
    assert.ok(max < .05, `${id} : saut de ${Math.round(max * 1000)} mm`);
  }
});
test("les poses du salon restent des nombres finis et changent sans saut", () => {
  for (const { id } of M.LOBBY_IDLES) { const ch = { lobbyIdle: id }; let q = null; for (let i = 0; i < 600; i++) { const p = M.lobbyPose(ch, 1 / 60), a = [...p.arms.L, ...p.arms.R].flatMap(v => [v.x, v.y, v.z]).concat(p.spine, p.head); for (const x of a) assert.ok(Number.isFinite(x), id); if (q) a.forEach((x, j) => assert.ok(Math.abs(x - q[j]) < .12, `${id} image ${i}`)); q = a; } }
});
test("salon : chaque tenue a son attitude à elle, et les images clés sont complètes", () => {
  const ids = [...new Set(M.SKINS.map(s => s.id))], own = new Set(M.AT.ATTITUDES ? Object.keys(M.AT.SKIN_ATTITUDES) : []), seen = new Map();
  assert.ok(Object.keys(M.AT.ATTITUDES).filter(k => !k.startsWith("s1_")).length >= 36);
  for (const id of own) { assert.ok(ids.includes(id), "tenue inconnue : " + id); const [name, touch] = M.AT.SKIN_ATTITUDES[id], key = name + JSON.stringify(touch || {}); assert.ok(M.AT.ATTITUDES[name], id); assert.ok(!seen.has(key), `${id} et ${seen.get(key)} ont la même attitude`); seen.set(key, id); }
  for (const id of ids) for (const s of [id, "tenue_inconnue"]) { const ch = { lobbyBase: s }; for (let i = 0; i < 300; i++) { const p = M.lobbyPose(ch, 1 / 30); for (const x of [...p.spine, ...p.head, ...p.feet.L, ...p.feet.R, p.lift, p.yaw, p.hip, p.roll, p.dx]) assert.ok(Number.isFinite(x), s); } }
});
test("aucun point d'un doigt ne tient au pli du poignet (sinon il s'étire en épine quand le poignet plie)", () => {
  const bad = [];
  for (const s of M.SKINS.filter(s => s.model)) for (const { geometry: g, skeleton: k } of perso(s.model).model.meshes) {
    if (!k.joints) continue; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const pli = k.bones.map((b, i) => i >= k.first && !k.joints[i - k.first].axis && /Hand$/.test(k.bones[k.joints[i - k.first].b].name)), doigt = k.bones.map((b, i) => i < k.first && /Hand(Index|Middle|Ring|Pinky)/.test(b.name));
    for (let i = 0; i < si.count; i++) { let p = 0, d = 0; for (let j = 0; j < 4; j++) if (sw.getComponent(i, j) > .02) { const b = si.getComponent(i, j); p ||= pli[b]; d ||= doigt[b]; } if (p && d) { bad.push(s.id + " point " + i); break; } }
  }
  assert.deepEqual(bad, []);
});
test("la naissance des doigts reste comptée dans l'avant-bras par le garde-fou (sinon des bras changent de place au salon)", () => {
  const compte = id => perso(M.SKINS.find(s => s.id === id).model).model.meshes.flatMap(({ geometry: g }) => (g.userData.fore || []).map(i => { assert.ok(i < g.attributes.position.count, id); return i; })).length;
  for (const id of ["s1_cassis", "s1_koi", "s1_ninon", "zombie", "streameur"]) assert.ok(compte(id) > 0, id + " : aucun point compté");
  for (const id of ["s1_ombelle", "s1_cachet", "s1_gaspard", "s1_mistral", "s1_violoncelle", "s1_potard"]) assert.equal(compte(id), 0, id + " : réglée sans ces points");
});
