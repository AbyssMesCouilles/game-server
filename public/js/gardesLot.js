// Tous les gardes visibles du Braquage en un seul dessin (et un seul dans la carte d'ombres). Chaque garde a déjà sa forme cousue,
// proche et lointaine ; ils partagent la même matière. Les os des gardes visibles sont rangés à la suite dans une seule table,
// renvoyée seulement si l'un d'eux a bougé. Sans envoi groupé, en couleurs unies sans Ultra performance ou pour un nouveau venu : dessin normal.
import * as T from "three";

function peau(s, os) {
  s.uniforms.gOs = os;
  s.vertexShader = `attribute vec4 skinIndex; attribute vec4 skinWeight; uniform highp sampler2D gOs;
    mat4 gOsDe(float b, int r) { int c = int(b) * 4; return mat4(texelFetch(gOs, ivec2(c, r), 0), texelFetch(gOs, ivec2(c + 1, r), 0), texelFetch(gOs, ivec2(c + 2, r), 0), texelFetch(gOs, ivec2(c + 3, r), 0)); }
  ` + s.vertexShader
    .replace("#include <skinbase_vertex>", "")
    .replace("#include <skinnormal_vertex>", "objectNormal = (gPose * vec4(objectNormal, 0.)).xyz;")
    .replace("#include <skinning_vertex>", "transformed = (gPose * vec4(transformed, 1.)).xyz;")
    .replace("#include <batching_vertex>", `#include <batching_vertex>
      int gRang = int(getIndirectIndex(gl_DrawID)); mat4 gPose = gOsDe(skinIndex.x, gRang) * skinWeight.x + gOsDe(skinIndex.y, gRang) * skinWeight.y + gOsDe(skinIndex.z, gRang) * skinWeight.z + gOsDe(skinIndex.w, gRang) * skinWeight.w;`);
}

// Le poids du tissu (breeze.js) n'existe que sur une partie des tenues : le lot veut les mêmes données partout, il s'en passe.
const sansTissu = g => {
  if (!g.hasAttribute("souplesse")) return g; const q = new T.BufferGeometry(); q.setIndex(g.index);
  for (const k in g.attributes) if (k !== "souplesse") q.setAttribute(k, g.attributes[k]); return q;
};

export class GardesLot {
  static ok(r) { return !!r.isWebGLRenderer && !!r.getContext().getExtension("WEBGL_multi_draw"); }
  /** chars : personnages des gardes, tous créés. */
  constructor(scene, chars) {
    const M = chars.map(c => c.model.meshes[0]), formes = new Set(); let v = 0, k = 0, os = 0;
    for (const m of M) { os = Math.max(os, m.skeleton.bones.length); const p = m.userData.proche; for (const g of [p, p.userData.far]) if (g && !formes.has(g)) { formes.add(g); v += g.attributes.position.count; k += g.index.count; } }
    this.n = M.length; this.large = os * 4; this.data = new Float32Array(this.large * this.n * 4); this.vus = 0; this.places = new Array(this.n).fill(null);
    const t = this.table = new T.DataTexture(this.data, this.large, this.n, T.RGBAFormat, T.FloatType); t.needsUpdate = true; const U = { value: t };
    const mat = this.mat = new T.MeshStandardMaterial().copy(M[0].material); mat.onBeforeCompile = s => peau(s, U); mat.customProgramCacheKey = () => "gardes-lot-1";
    const ombre = this.ombre = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); ombre.onBeforeCompile = s => peau(s, U); ombre.customProgramCacheKey = () => "gardes-ombre-1";
    const b = this.lot = new T.BatchedMesh(this.n, v, k, mat); b.name = "gardes"; b.customDepthMaterial = ombre; b.castShadow = true; b.receiveShadow = M[0].receiveShadow;
    b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = b.matrixAutoUpdate = false; b.boundingSphere = new T.Sphere();
    this.ids = new Map(); for (const g of formes) this.ids.set(g, b.addGeometry(sansTissu(g)));
    const id = this.ids.get(M[0].userData.proche); for (let i = 0; i < this.n; i++) { b.addInstance(id); b.setVisibleAt(i, false); }
    scene.add(b);
  }
  /** Prépare les shaders du lot (couleurs et ombres) sans figer le jeu : compilés à sa première image, ils la figeaient 100 à 160 ms.
   *  compile(objet) : préparation vers l'image du jeu ; ombres : carte d'ombres du soleil. */
  async prepare(renderer, camera, scene, compile, ombres) {
    const b = this.lot, old = renderer.getRenderTarget(), jobs = []; b.visible = false; if (!renderer.compileAsync) return;
    jobs.push(compile(b));
    // une ombre se dessine sans brouillard : avec lui, three.js préparerait un autre shader
    const fog = scene.fog; scene.fog = null;
    try { this.ombre.side = this.mat.shadowSide ?? T.BackSide; b.material = this.ombre; renderer.setRenderTarget(ombres || null); if (ombres) jobs.push(renderer.compileAsync(b, camera, scene)); }
    finally { scene.fog = fog; b.material = this.mat; renderer.setRenderTarget(old); }
    await Promise.all(jobs);
  }
  /** Après les poses de l'image : range les gardes visibles. cam : caméra de l'image ; ultra : mode Ultra performance. */
  range(guards, cam, ultra = false) {
    const D = this.data, L = this.large * 4, b = this.lot, zoom = 2 / cam.projectionMatrix.elements[5], seul = !!globalThis.PLAIN3D && !ultra; let n = 0, change = false;
    for (const G of guards) {
      const c = G.char, m = c?.model?.meshes[0]; if (!m) continue;
      const pris = !seul && c.root.visible && n < this.n && m.material.opacity === 1 && !m.material.transparent && this.ids.has(m.userData.proche);
      m.visible = !pris; if (!pris) continue;
      const root = c.root, p = root.position, proche = m.userData.proche, loin = proche.userData.far, d = zoom * Math.hypot(p.x - cam.position.x, p.y + 1 - cam.position.y, p.z - cam.position.z);
      G.loin = !!loin && d > (G.loin ? 22 : 24); const id = this.ids.get(G.loin ? loin : proche);
      const P = this.places[n], neuf = P?.c !== c;
      if (neuf || !root.reusePose) {
        root.reusePose = false; root.updateMatrixWorld(); m.skeleton.update(); D.set(m.skeleton.boneMatrices.subarray(0, L), n * L); root.reusePose = true; change = true;
      }
      if (neuf || P.id !== id) { b.setGeometryIdAt(n, id); this.places[n] = { c, id }; }
      if (n >= this.vus) b.setVisibleAt(n, true);
      n++;
    }
    for (let i = n; i < this.vus; i++) { b.setVisibleAt(i, false); this.places[i] = null; }
    this.vus = n; b.visible = n > 0; if (change) { this.table.usedRows = n; this.table.needsUpdate = true; }
  }
  dispose(guards = []) { for (const G of guards) { const m = G.char?.model?.meshes[0]; if (m) m.visible = true; } this.lot.removeFromParent(); this.lot.dispose(); this.mat.dispose(); this.ombre.dispose(); this.table.dispose(); this.places.length = 0; this.ids.clear(); }
}
