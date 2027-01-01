// Anciennes emotes et anciens effets : ce qu'ils mettent par terre se pose sur le sol qu'on voit (public/js/auSol.js, au-dessus de solVisible.js).
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), os = require("node:os"), { pathToFileURL } = require("node:url");
const R = path.join(__dirname, ".."); let M, T;
test.before(async () => {
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === "getImageData" || k === "createImageData") ? (a, b, w, h) => ({ data: new Uint8ClampedArray(4 * (w || a) * (h || b)) }) : /Gradient|Pattern/.test(String(k)) ? () => ({ addColorStop() {}, setTransform() {} }) : () => ({ width: 10 }), set: (o, k, v) => (o[k] = v, true) });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, addEventListener() {} }), createElementNS: () => ({ style: {}, addEventListener() {} }) };
  const js = f => JSON.stringify(path.join(R, "public/js", f)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ausol-")), "m.mjs");
  await require("esbuild").build({ stdin: { contents: `export * as THREE from "three"; export { stageEffects, stagePose } from ${js("stageEmotes.js")}; export { atelierEffects, atelierPose } from ${js("sugarAtelierEmotes.js")}; export { spectacleEffects, spectaclePose } from ${js("sugarSpectacle.js")};
    export { demandeEffects, demandePose } from ${js("demandeEmotes.js")}; export { releveSol, solVisible } from ${js("solVisible.js")}; export { Effects } from ${js("effects.js")}; export * as A from ${js("auSol.js")};`, resolveDir: R }, bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], outfile: out, logLevel: "error" });
  M = { ...await import(pathToFileURL(out).href) }; T = M.THREE;
  const aides = { boneLocal: (c, n, o) => o.copy(c.bones[n].position), holdInHand: (c, o, s) => (o.position.copy(c.bones[s + "Hand"].position), true), onHead: (c, o) => (c.bones.Head.add(o), true), sunglasses: () => new T.Group(), fxGlowTex: () => null };
  M.fx = { ...M.stageEffects(aides), ...M.atelierEffects, ...M.spectacleEffects, ...M.demandeEffects }; M.pose = { ...M.stagePose, ...M.atelierPose, ...M.spectaclePose, ...M.demandePose };
});
const boite = (x0, z0, x1, z1, bas, haut) => ({ min: [x0, bas, z0], max: [x1, haut, z1], look: "paint" });
const sol = (...decor) => M.releveSol({ boxes: [], decor });
const AT = { Hips: [0, .95, 0], Neck: [0, 1.5, 0], Head: [0, 1.58, .02], RightArm: [-.17, 1.42, 0], RightForeArm: [-.3, 1.2, .1], RightHand: [-.25, 1.2, .35], RightHandMiddle1: [-.25, 1.25, .42], LeftArm: [.17, 1.42, 0], LeftForeArm: [.3, 1.2, .1], LeftHand: [.25, 1.2, .35], LeftHandMiddle1: [.25, 1.25, .42], RightLeg: [-.1, .5, .03], RightFoot: [-.12, .12, 0], RightToeBase: [-.13, .03, .14], LeftLeg: [.1, .5, .03], LeftFoot: [.12, .12, 0], LeftToeBase: [.13, .03, .14] };
/** Joue une emote et appelle voir(c, t) à chaque image ; place(c, t) peut déplacer le personnage. */
function joue(id, duree, surface, voir, { a = 0, place } = {}) {
  const root = new T.Group(), bones = {}, scene = new T.Group(), V = (x, y, z) => new T.Vector3(x, y, z).normalize(); scene.add(root); for (const n in AT) { const b = bones[n] = new T.Object3D(); b.position.set(...AT[n]); root.add(b); }
  const c = { root, bones, scene, overlay: { id, t: 0, level: 0, hit: 0 }, handFrame(s, p, q) { p.copy(bones[s + "HandMiddle1"].position); q.identity(); } }; root.rotation.y = a; if (surface) scene.userData.sol = surface; place?.(c, 0);
  c.emoteFx = M.fx[id](c); for (let t = 0; t <= duree; t += 1 / 30) { c.overlay.t = t; place?.(c, t); c.p = M.pose[id](t, V, 1, 0, 0, c); scene.updateMatrixWorld(true); c.emoteFx.update(t, 1 / 30); c.emoteFx.rig?.(t); scene.updateMatrixWorld(true); voir(c, t); }
  c.emoteFx.dispose(); let reste = 0; root.traverse(o => { if (o.isMesh) reste++; }); assert.equal(reste, 0, id + " : objet oublié"); return c;
}
const visible = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, m = { }, p = { };
/** Chaque morceau dessiné : centre, demi-hauteur et taille dans le monde. */
function morceaux(c, f) {
  const K = m.a ||= new T.Matrix4(), B = m.b ||= new T.Box3(), C = m.c ||= new T.Vector3(), S = m.d ||= new T.Vector3(); let n = 0;
  c.root.traverse(o => { if (!o.isMesh) return; const k = n++; if (!visible(o)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) { if (o.isInstancedMesh) { o.getMatrixAt(i, K); K.premultiply(o.matrixWorld); } else K.copy(o.matrixWorld); B.copy(o.geometry.boundingBox).applyMatrix4(K); B.getCenter(C); B.getSize(S); f(k + "/" + i, o, C, S); } });
}
// durée jouée, et ce qui n'est pas posé : tenu en main, collé aux pieds, ou qui traverse le sol en tombant
const LISTE = { mosh: [9, ["Cone", "Plane", "Lathe", "Buffer"]], ss: [16.5, []], watchawatcha: [4, ["Torus", "Octahedron"]], pinkdiamond: [4, ["Cylinder", "Octahedron"]], "92i": [4, ["Plane", "Cylinder"]], gambling: [5, []], s1_claquettes: [6, ["Sphere", "Tube"]], s1_ombrelle: [6, ["Torus"]], s1_piste: [6.3, []], s1_patin: [6, ["Box"]], s1_corde: [9.4, ["Plane"]], s1_pinata: [8.4, []], s1_fuseesoda: [7, ["Lathe", "Cylinder", "Plane"]], s1_gateau: [7.2, []] };

test("en pleine peinture, tout ce qui est par terre monte d'autant, et rien d'autre ne bouge", () => {
  const H = .05, plein = sol(boite(-9, -9, 9, 9, 0, H));
  for (const [id, [duree, sauf]] of Object.entries(LISTE)) {
    const nu = new Map(); let pose = 0, k = 0; joue(id, duree, null, (c, t) => { const L = new Map(); morceaux(c, (q, o, C, S) => L.set(q, [C.x, C.y, C.z, S.y, Math.max(S.x, S.z)])); nu.set(k++, L); }); k = 0;
    joue(id, duree, plein, (c, t) => { const L = nu.get(k++); morceaux(c, (q, o, C, S) => {
      const r = L.get(q); if (!r || r[4] < .01 || t < .7) return; const d = C.y - r[1], bas = r[1] - r[3] / 2, type = o.geometry.type.replace("Geometry", ""); for (const v of [C.x, C.y, C.z]) assert(Number.isFinite(v), id);
      assert(d > -1e-4 && d < H + (id === "s1_pinata" ? .06 : 1e-3), `${id} ${type} : bouge de ${d.toFixed(3)} m à ${t.toFixed(2)} s`); if (bas < .035 && !sauf.includes(type) && t > ({ s1_corde: 8.4, s1_pinata: 8 }[id] || 0)) { pose++; assert(Math.abs(d - H) < 2e-3 || (type === "Plane" || id === "s1_fuseesoda") && C.y > H + .008, `${id} ${type} : resté sous la peinture (${d.toFixed(3)} m) à ${t.toFixed(2)} s`); }
    }); }); assert(pose > 30, id + " : rien de posé au sol ? " + pose);
  }
});
test("à cheval sur un bord, sur une bordure étroite : rien ne traverse les cercles, le tapis ni la glace, et rien ne flotte", () => {
  const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), K = new T.Matrix4();
  for (const [nom, surface] of [["piste", sol(boite(0, -9, 9, 9, 0, .06))], ["bordure", sol(boite(.2, -9, .3, 9, 0, .07), boite(.3, -9, 9, 9, 0, .05))]]) for (const a of [.1, .8, 2.3]) for (const id of ["pinkdiamond", "92i", "s1_claquettes", "s1_patin", "mosh"]) {
    const marche = [9, 0]; joue(id, id === "mosh" ? 5 : 2, surface, (c, t) => {
      if (t < .6 || Math.round(t * 30) % 10) return; const h = (x, z) => M.solVisible(c.scene, x, 0, z, 0);
      c.root.traverse(o => { const G = o.geometry; if (!o.isMesh || !visible(o) || G.boundingSphere?.radius !== 9 && !(id === "mosh" && G.type === "RingGeometry")) return; const P = G.attributes.position, I = G.index, lim = G.type === "TorusGeometry" ? .012 : 0;
        if (o.isInstancedMesh) { o.getMatrixAt(0, K); K.premultiply(o.matrixWorld); } else K.copy(o.matrixWorld);
        for (let i = 0; i < I.count; i += 3) { A.fromBufferAttribute(P, I.getX(i)).applyMatrix4(K); B.fromBufferAttribute(P, I.getX(i + 1)).applyMatrix4(K); C.fromBufferAttribute(P, I.getX(i + 2)).applyMatrix4(K); A.add(B).add(C).multiplyScalar(1 / 3); if (G.type === "BoxGeometry" && G.attributes.normal.getY(I.getX(i)) < .5) continue;
          marche[0] = Math.min(marche[0], A.y); marche[1] = Math.max(marche[1], A.y); const s = h(A.x, A.z); assert(A.y > s - lim, `${id} (${nom}, cap ${a}) : le sol peint traverse à ${A.toArray().map(v => v.toFixed(3))}`); assert(A.y < .12, id + " : en l'air"); } });
    }, { a }); assert(marche[0] < .045 && marche[1] > .065, `${id} (${nom}, cap ${a}) n'épouse pas la marche : ${marche}`);
  }
});
test("meubles : posés, la main sur le levier et le danseur sur son gâteau montent avec eux ; jamais plus de 2,5 cm de vide", () => {
  const plein = sol(boite(-9, -9, 9, 9, 0, .05)), bord = sol(boite(0, -9, 9, 9, 0, .06));
  const de = (id, t, s, f) => { let r; joue(id, t, s, c => { r = f(c); }); return r; };
  for (const [id, t, f] of [["gambling", 1.2, c => c.p.hands.L.p[1]], ["watchawatcha", 2, c => c.p.bob], ["s1_gateau", 3, c => c.p.bob], ["s1_gateau", 3, c => c.p.feet.R[1]]]) { const d = de(id, t, plein, f) - de(id, t, null, f); assert(Math.abs(d - .05) < 1e-6, `${id} : ${d}`); }
  for (const id of ["gambling", "watchawatcha", "s1_gateau"]) { assert.equal(de(id, 1, null, c => c.emoteFx.leve), 0); const h = de(id, 1, bord, c => c.emoteFx.leve); assert(h > 0 && h < .0251, id + " " + h); }
});
test("un ami vu en train de finir sa course : tout est ensuite posé comme s'il avait toujours été là", () => {
  const bord = sol(boite(0, -9, 9, 9, 0, .06)), releve = (id, duree, o) => { const L = []; joue(id, duree, bord, (c, t) => { if (t > .45) morceaux(c, (q, m, C) => L.push(C.y)); }, { a: .4, ...o }); return L; };
  for (const id of Object.keys(LISTE)) { const d = Math.min(3, LISTE[id][0]), A = releve(id, d), B = releve(id, d, { place: (c, t) => c.root.position.set(-.7 * Math.max(0, 1 - t / .2), 0, 0) }); assert.equal(A.length, B.length); A.forEach((v, i) => assert(Math.abs(v - B[i]) < 1e-3, `${id} : ${v} au lieu de ${B[i]}`)); }
});
test("effets d'élimination : pièces, perles et macarons retombent sur la peinture ; taches et acide passent dessus", () => {
  const scene = new T.Scene(), fx = new M.Effects(scene, null); scene.userData.sol = sol(boite(0, -9, 9, 9, 0, .06)); const P = new T.Vector3(0, 1.1, 0), H = (x, z) => M.solVisible(scene, x, 0, z, 0);
  const hauts = []; fx.sparkBuf.emit = (...a) => hauts.push(a); fx.killEffect("pieces", P); assert(hauts.some(a => Math.abs(a[10] - .08) < 1e-6) && hauts.some(a => Math.abs(a[10] - .02) < 1e-6)); let vus = 0;
  for (const k of ["s1_perles", "s1_piecemontee", "s1_arcade", "s1_geyser"]) { const debut = fx.items.length; fx.killEffect(k, P); const L = fx.items.slice(debut).filter(i => i.obj?.position); for (let t = 0; t < 1.5; t += 1 / 60) { fx.update(1 / 60); for (const { obj: o, t: age, life } of L) if (age > .3 && age < life * .9) { const y = o.position.y; const bas = y - o.scale.y / 2; if (o.scale.y > .45 || Math.abs(o.position.x) < .15 || !k.startsWith("s1_p") || y > .5) continue; vus++; assert(bas > H(o.position.x, o.position.z) - .002, `${k} : enfoncé à ${bas.toFixed(3)} m`); } } fx.clear(); }
  assert(vus > 50);
  for (const x of [-4, 0, 4]) { fx.acidPatch(new T.Vector3(x, .03, 0), 1.7, 3); const d = fx.items.find(i => i.obj?.isMesh).obj, a = d.geometry.attributes.position, q = new T.Vector3(); d.updateMatrixWorld(true); for (let i = 0; i < a.count; i++) { q.fromBufferAttribute(a, i).applyMatrix4(d.matrixWorld); assert(q.y > H(q.x, q.z) + .005 && q.y < .125, "acide à " + q.y); } fx.clear(); }
});
