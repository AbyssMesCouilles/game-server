// Troisième vague d'emotes « Ciel de sucre » : chaque emote se joue sur six tenues sans valeur invalide, sans fuite.
const { test, before } = require("node:test"), assert = require("node:assert/strict"), path = require("node:path"), fs = require("node:fs");
const R = path.join(__dirname, ".."), PROG = require("../shared/progression.json"), SHOP = require("../shared/shop.json"), IDS = ["s1_coulis", "s1_piste", "s1_patin", "s1_tapemain", "s1_corde", "s1_pinata", "s1_fuseesoda", "s1_gateau"];
let M, T;
before(async () => {
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop() {} }) : k === "measureText" ? () => ({ width: 10 }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  const out = await require("esbuild").build({ stdin: { contents: `export * as THREE from "three"; export * from "./public/js/sugarSpectacle.js";`, resolveDir: R }, bundle: true, format: "cjs", write: false, platform: "node", logLevel: "error" });
  const m = { exports: {} }; new Function("module", "exports", "require", out.outputFiles[0].text)(m, m.exports, require); M = m.exports; T = M.THREE;
});
/** Squelette simplifié, à l'échelle de la tenue voulue : assez pour que les décors trouvent mains, tête et pieds. */
function doll(k) {
  const root = new T.Group(), bones = {}, scene = new T.Group(); scene.add(root);
  const at = { Hips: [0, .95, 0], Neck: [0, 1.5, 0], Head: [0, 1.58, .02], RightArm: [-.17, 1.42, 0], RightForeArm: [-.3, 1.2, .1], RightHand: [-.25, 1.2, .35], RightHandMiddle1: [-.25, 1.25, .42], LeftArm: [.17, 1.42, 0], LeftForeArm: [.3, 1.2, .1], LeftHand: [.25, 1.2, .35], LeftHandMiddle1: [.25, 1.25, .42], RightLeg: [-.1, .5, .03], RightFoot: [-.12, .12, 0], RightToeBase: [-.13, .03, .14], LeftLeg: [.1, .5, .03], LeftFoot: [.12, .12, 0], LeftToeBase: [.13, .03, .14] };
  for (const n in at) { const b = bones[n] = new T.Object3D(); b.position.set(...at[n]).multiplyScalar(k); root.add(b); }
  return { root, bones, scene, overlay: null, handFrame(s, p, q) { p.copy(bones[s + "HandMiddle1"].position); q.identity(); } };
}
const finite = (o, why) => { if (typeof o === "number") assert(Number.isFinite(o), why); else if (o && typeof o === "object") for (const k in o) if (typeof o[k] !== "function") finite(o[k], why + "." + k); };

test("huit emotes, chacune avec sa pose, son visage, son décor et sa musique, gagnée d'une seule façon", () => {
  assert.deepEqual(M.SPECTACLE_EMOTES.map(e => e.id), IDS);
  for (const e of M.SPECTACLE_EMOTES) {
    for (const L of [M.spectaclePose, M.SPECTACLE_FACES, M.spectacleEffects, M.spectacleMusic]) assert(L[e.id], e.id);
    const p = PROG.emotes.find(x => x.id === e.id), s = SHOP.items.filter(x => x.type === "emote" && x.id === e.id), q = PROG.quests.filter(x => x.reward?.type === "emote" && x.reward.id === e.id);
    assert.equal(p.name, e.label); assert.equal(!!p.shop, e.shop); assert.equal(s.length, +e.shop, e.id); assert.equal(q.length, +!e.shop, e.id); if (s[0]) assert.equal(s[0].name, e.label);
  }
});
test("chaque emote se joue en entier sur six gabarits, seule et à deux, sans valeur invalide ni objet oublié", () => {
  const V = (x, y, z) => new T.Vector3(x, y, z).normalize();
  for (const e of M.SPECTACLE_EMOTES) for (const [i, k] of [.86, .93, 1, 1.04, 1.1, 1.18].entries()) {
    const duo = i % 2, list = Array.from({ length: 1 + duo }, () => doll(k)); if (duo) { list[0].scene.add(list[1].root); list[1].root.position.set(0, 0, 1.6); list[1].root.rotation.y = Math.PI; }
    for (const c of list) { c.overlay = { id: e.id, t: 0 }; c.fx = M.spectacleEffects[e.id](c); }
    for (let t = 0; t <= e.dur + .02; t += 1 / 30) for (const c of list) {
      const T0 = c.overlay.t = Math.min(e.dur, c === list[0] ? t : c.overlay.t + 1 / 30), w = Math.min(1, T0 / .3, Math.max(0, e.dur - T0) / .35), pose = M.spectaclePose[e.id](T0, V, w, 0, 0, c); finite(pose, e.id + " " + T0.toFixed(2));
      for (const s in pose.hands) { const h = pose.hands[s]; assert(Math.hypot(...h.f) > .05 && Math.hypot(...h.n) > .05, `${e.id} main ${s} à ${T0.toFixed(2)} s`); }
      c.scene.updateMatrixWorld(true); c.fx.update(T0, 1 / 30); c.fx.rig?.(T0);
      c.root.traverse(o => { if (o.name) return; for (const a of o.isInstancedMesh ? [o.instanceMatrix.array] : [o.position.toArray(), o.scale.toArray(), o.quaternion.toArray()]) for (const v of a) if (!Number.isFinite(v)) assert.fail(`${e.id} : valeur invalide à ${T0.toFixed(2)} s`); });
    }
    for (const c of list) { c.fx.dispose(); let left = 0; c.root.traverse(o => { if (o.isMesh) left++; }); assert.equal(left, 0, e.id); }
  }
});
test("aucune main ni aucun bassin ne saute d'une image à l'autre, et la chute à la corde se relève debout", () => {
  const V = (x, y, z) => new T.Vector3(x, y, z).normalize();
  for (const e of M.SPECTACLE_EMOTES) { let was = null; for (let t = .4; t < e.dur - .4; t += 1 / 60) { const p = M.spectaclePose[e.id](t, V, 1, 0, 0, null), now = [p.hands.R, p.hands.L].filter(h => h.k > .5).map(h => h.p).concat([[0, (p.bob || 0) - (p.drop || 0), 0]]); if (was?.length === now.length) now.forEach((q, i) => assert(Math.hypot(...q.map((v, j) => v - was[i][j])) < (i === now.length - 1 ? .16 : .3), `${e.id} à ${t.toFixed(2)} s`)); was = now; } }
  const end = M.spectaclePose.s1_corde(9.95, V, .1, 0, 0, null); for (const s of "RL") assert(end.legs[s][0].y < -.95, "jambes debout à la fin");
});
test("les musiques ne jouent que des notes valides, tiennent dans la durée et se rejoignent en cours de route", () => {
  for (const e of M.SPECTACLE_EMOTES) for (const from of [0, 2.4]) {
    let n = 0; const K = new Proxy({}, { ownKeys: () => ["kick", "snare", "clap", "hat", "bass", "chord", "pluck", "lead", "keys", "glide", "souffle"], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (o, k) => (d, ...a) => { n++; assert(d >= 0 && d < e.dur, `${e.id} ${String(k)} ${d}`); finite(a, e.id); if (["bass", "pluck", "lead", "glide"].includes(k)) assert(a[0] > 20 && a[0] < 112, `${e.id} note ${a[0]}`); } });
    M.spectacleMusic[e.id](K, from); assert(n > 15 && n < 420, `${e.id} : ${n} sons`);
  }
});
test("le jeu connaît les huit emotes (liste, poses, décors, sons, visages)", () => {
  const src = f => fs.readFileSync(path.join(R, "public/js", f), "utf8"); for (const w of ["...SPECTACLE_EMOTES", "...spectacleEffects", "spectaclePose[id]"]) assert(src("character.js").includes(w), w);
  assert(src("audio.js").includes("spectacleMusic[style](K")); assert(src("faces.js").includes("...SPECTACLE_FACES"));
});
