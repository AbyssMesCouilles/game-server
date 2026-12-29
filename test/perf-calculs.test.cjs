// Calculs refaits sans allocation : mêmes résultats que la version lisible.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "..");
const cut = (src, from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, "repère introuvable : " + from); return src.slice(i, j); };

test("Math.hypot rapide : mêmes longueurs, tous les nombres d'arguments", () => {
  const natif = Math.hypot; require("../shared/maths.js");
  assert.notStrictEqual(Math.hypot, natif);
  for (const a of [[], [-3], [3, 4], [1, -2, 2], [1, 1, 1, 1], [.001, 400], [12.5, -.3, 88]]) assert.ok(Math.abs(Math.hypot(...a) - natif(...a)) < 1e-12, a.join());
  assert.ok(Number.isNaN(Math.hypot(undefined, 1)));
});

test("squelette souple : demi-pli et torsion identiques au calcul par quaternions", async () => {
  const T = await import("three"), rig = fs.readFileSync(path.join(R, "public/js/rig.js"), "utf8");
  const code = cut(rig, "const mA = new T.Matrix4()", "/** Prépare un squelette souple");
  const Soft = new Function("T", code.replace("export class", "class") + "; return SoftSkeleton;")(T);
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1, quat = () => new T.Quaternion(rnd(), rnd(), rnd(), rnd()).normalize();
  for (let n = 0; n < 300; n++) {
    const size = .5 + Math.abs(rnd()), bones = [0, 1].map(() => { const b = new T.Bone(); b.matrixWorld.compose(new T.Vector3(rnd(), rnd(), rnd()), quat(), new T.Vector3(size, size, size)); return b; });
    const p = new T.Vector3(rnd(), rnd(), rnd()), axis = new T.Vector3(rnd(), rnd(), rnd()).normalize(), k = Math.abs(rnd());
    const S = new Soft(bones, [new T.Matrix4(), new T.Matrix4()], [{ a: 0, b: 1, p, k: .5, axis: null }, { a: 0, b: 1, p, k, axis }]); S.update();
    const [qa, qb] = bones.map(b => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(b.matrixWorld)));
    const f = qa.dot(qb) < 0 ? -.5 : .5, half = new T.Quaternion(qa.x * .5 + qb.x * f, qa.y * .5 + qb.y * f, qa.z * .5 + qb.z * f, qa.w * .5 + qb.w * f).normalize();
    const rel = qa.clone().invert().multiply(qb), d = axis.x * rel.x + axis.y * rel.y + axis.z * rel.z, h = Math.atan2(d, rel.w), a = Math.atan2(Math.sin(h * 2), Math.cos(h * 2)) * .5 * k;
    const twist = qa.clone().multiply(new T.Quaternion().setFromAxisAngle(axis, a * 2));
    [half, twist].forEach((q, i) => {
      const m = new T.Matrix4().compose(new T.Vector3(), q, new T.Vector3(size, size, size)), at = p.clone().applyMatrix4(bones[0].matrixWorld).sub(p.clone().applyMatrix4(m)); m.setPosition(at);
      for (let j = 0; j < 16; j++) assert.ok(Math.abs(m.elements[j] - S.boneMatrices[(2 + i) * 16 + j]) < 2e-4, `essai ${n}, os ${i}, case ${j}`);
    });
  }
});

test("rayon du décor : même distance et même face que l'essai axe par axe", () => {
  const code = cut(fs.readFileSync(path.join(R, "public/js/world.js"), "utf8"), "  const raycast = (o, d, far", "  const holes = MAP.holes");
  let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, box = () => { const x = rnd() * 40 - 20, y = rnd() * 6, z = rnd() * 40 - 20; return { min: { x, y, z }, max: { x: x + 1 + rnd() * 4, y: y + 1 + rnd() * 3, z: z + 1 + rnd() * 4 } }; };
  const colliders = Array.from({ length: 80 }, box), raycast = new Function("query", "colliders", code + "; return raycast;")(() => colliders, colliders);
  let hits = 0;
  for (let n = 0; n < 3000; n++) {
    const o = { x: rnd() * 40 - 20, y: rnd() * 6, z: rnd() * 40 - 20 }, d = n % 5 === 0 ? { x: 0, y: 0, z: 1 } : n % 5 === 1 ? { x: 0, y: -1, z: 0 } : { x: rnd() - .5, y: rnd() - .5, z: rnd() - .5 }, far = n % 2 ? 30 : 500;
    const l = Math.sqrt(d.x ** 2 + d.y ** 2 + d.z ** 2); d.x /= l; d.y /= l; d.z /= l; let best = far;
    for (const c of colliders) { let a = 0, b = best, ok = true; for (const k of ["x", "y", "z"]) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < c.min[k] || o[k] > c.max[k]) ok = false; continue; } const u = (c.min[k] - o[k]) / d[k], v = (c.max[k] - o[k]) / d[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } if (ok && a <= b && a > 1e-4 && a < best) best = a; }
    const out = {}, t = raycast(o, d, far, out); assert.strictEqual(t, best < far ? best : null); if (t !== null) { hits++; assert.strictEqual(Math.abs(out.n.x) + Math.abs(out.n.y) + Math.abs(out.n.z), 1); }
  }
  assert.ok(hits > 500);
});
