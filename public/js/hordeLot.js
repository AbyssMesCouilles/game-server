// Toute la horde en deux dessins : un pour les corps, un pour les yeux (et un seul dans la carte d'ombres).
// Les os de tous les zombies sont dans une seule texture : une ligne par place, puis deux points pour la matière
// (lueur + métal, couleur + rugosité). Mêmes modèles, mêmes poses, mêmes couleurs que les maillages un par un.
import * as T from "three";

const MAX = 96, WIDE = 4;

function skin(shader, bones, look) {
  shader.uniforms.zBones = { value: bones };
  shader.vertexShader = `attribute vec4 skinIndex; attribute vec4 skinWeight; uniform highp sampler2D zBones; varying vec4 zGlow, zTint;
    mat4 zBone(float b, int r) { int c = int(b) * 4; return mat4(texelFetch(zBones, ivec2(c, r), 0), texelFetch(zBones, ivec2(c + 1, r), 0), texelFetch(zBones, ivec2(c + 2, r), 0), texelFetch(zBones, ivec2(c + 3, r), 0)); }
  ` + shader.vertexShader
    .replace("#include <skinbase_vertex>", "")
    .replace("#include <skinnormal_vertex>", "objectNormal = (zPose * vec4(objectNormal, 0.)).xyz;")
    .replace("#include <skinning_vertex>", "transformed = (zPose * vec4(transformed, 1.)).xyz;")
    .replace("#include <batching_vertex>", `#include <batching_vertex>
      int zRow = int(getIndirectIndex(gl_DrawID)); mat4 zPose = zBone(skinIndex.x, zRow) * skinWeight.x + zBone(skinIndex.y, zRow) * skinWeight.y;
      ${look ? "int zEnd = textureSize(zBones, 0).x; zGlow = texelFetch(zBones, ivec2(zEnd - 2, zRow), 0); zTint = texelFetch(zBones, ivec2(zEnd - 1, zRow), 0);" : ""}`);
  if (!look) { shader.vertexShader = shader.vertexShader.replace("varying vec4 zGlow, zTint;", ""); return; }
  shader.fragmentShader = "varying vec4 zGlow, zTint;\n" + shader.fragmentShader
    .replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= zTint.rgb;")
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = zGlow.rgb;")
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = zTint.a;")
    .replace("#include <metalnessmap_fragment>", "float metalnessFactor = zGlow.a;");
}

export class HordeLot {
  static ok(game) { const r = game.renderer; return !!r.isWebGLRenderer && !!r.getContext().getExtension("WEBGL_multi_draw"); }

  /** guests : modèles qui n'entrent dans le lot qu'en Ultra performance (setTiny). Leur place est réservée ici. */
  constructor(game, kits, source, guests = []) {
    this.scene = game.scene; this.enabled = true; this.ids = new Map(); this.list = new Array(MAX).fill(null); this.seen = new Uint8Array(MAX); this.high = 0;
    let bones = 1, v = 0, t = 0, ev = 0, et = 0; const L = [...new Set([...kits, ...guests])].filter(k => k.geo.index && k.eyes.index);
    for (const k of L) { bones = Math.max(bones, k.rig.length); v += k.geo.attributes.position.count; t += k.geo.index.count; ev += k.eyes.attributes.position.count; et += k.eyes.index.count; }
    this.cols = bones * WIDE + 2; this.data = new Float32Array(this.cols * MAX * 4);
    const tex = this.tex = new T.DataTexture(this.data, this.cols, MAX, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
    const body = source.mat.clone(), eyes = source.eyeMat.clone(), depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, colorWrite: false });
    delete body.defines.PROTO_TWO_BONES;
    body.onBeforeCompile = s => skin(s, tex, true); body.customProgramCacheKey = () => "horde-corps-1";
    eyes.onBeforeCompile = s => skin(s, tex, false); eyes.customProgramCacheKey = () => "horde-yeux-1";
    depth.onBeforeCompile = s => skin(s, tex, false); depth.customProgramCacheKey = () => "horde-ombre-1";
    this.mats = [body, eyes, depth];
    this.body = new T.BatchedMesh(MAX, v, t, body); this.eyes = new T.BatchedMesh(MAX, ev, et, eyes);
    this.body.customDepthMaterial = depth; this.body.castShadow = true;
    for (const b of [this.body, this.eyes]) { b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = b.matrixAutoUpdate = false; b.visible = false; b.boundingSphere = new T.Sphere(); this.scene.add(b); }
    for (const k of L) this.ids.set(k, [this.body.addGeometry(k.geo), this.eyes.addGeometry(k.eyes)]);
    this.guests = guests.filter(k => this.ids.has(k) && !kits.includes(k)).map(k => [k, this.ids.get(k)]);
    for (let i = 0; i < MAX; i++) for (const b of [this.body, this.eyes]) { b.addInstance(0); b.setVisibleAt(i, false); }
    // les yeux suivent la même racine que le corps : une seule table de positions à envoyer
    this.eyes._matricesTexture.dispose(); this.eyes._matricesTexture = this.body._matricesTexture;
  }

  /** Changement de réglage en pleine partie : les invités quittent le lot, ou y reviennent, à l'image suivante. */
  setTiny(on) { for (const [k, v] of this.guests) on ? this.ids.set(k, v) : this.ids.delete(k); }
  put(m) {
    const sk = m.skeleton, ids = sk?.rig && this.ids.get(m.kit); if (!ids || !m.root.visible || !m.root.parent) return;
    let i = m.lot ?? -1, fresh = false;
    if (i < 0 || this.list[i] !== m) {
      i = this.list.indexOf(null); if (i < 0) return;
      this.list[i] = m; m.lot = i; fresh = true;
      this.body.setGeometryIdAt(i, ids[0]); this.eyes.setGeometryIdAt(i, ids[1]); this.body.setVisibleAt(i, true); this.eyes.setVisibleAt(i, true);
      if (i >= this.high) this.high = i + 1;
    }
    this.seen[i] = 1; m.mesh.visible = m.eyes.visible = false;
    if (sk.dirty || fresh) { 
      sk.update(); this.dirty = true;
      // après un dessin seul, three.js agrandit ce tableau : ne copier que les vrais os
      const n = sk.bones.length * 16, B = sk.boneMatrices;
      this.data.set(B.length > n ? B.subarray(0, n) : B, i * this.cols * 4);
    }
    const D = this.data, j = ((i + 1) * this.cols - 2) * 4, M = m.mat, e = M.emissive, c = M.color, F = Math.fround;
    if (D[j] !== F(e.r) || D[j + 1] !== F(e.g) || D[j + 2] !== F(e.b) || D[j + 3] !== F(M.metalness) || D[j + 4] !== F(c.r) || D[j + 5] !== F(c.g) || D[j + 6] !== F(c.b) || D[j + 7] !== F(M.roughness)) {
      D[j] = e.r; D[j + 1] = e.g; D[j + 2] = e.b; D[j + 3] = M.metalness; D[j + 4] = c.r; D[j + 5] = c.g; D[j + 6] = c.b; D[j + 7] = M.roughness; this.dirty = true;
    }
    m.root.updateMatrix(); this.body.setMatrixAt(i, m.root.matrix);
  }
  free(i) {
    const m = this.list[i]; this.list[i] = null; m.lot = -1; m.mesh.visible = m.eyes.visible = true; m.skeleton.dirty = true;
    this.body.setVisibleAt(i, false); this.eyes.setVisibleAt(i, false);
  }

  update(zombies, camera, corpses) {
    if (!this.enabled) return;
    this.seen.fill(0);
    for (const o of zombies.values()) this.put(o.m);
    if (corpses) for (const c of corpses) this.put(c.m);
    let n = 0;
    for (let i = 0; i < this.high; i++) if (this.list[i]) { if (this.seen[i]) n = i + 1; else this.free(i); }
    this.high = n;
    if (this.dirty && n) { this.dirty = false; this.tex.usedRows = n; this.tex.needsUpdate = true; }
    this.body.visible = this.eyes.visible = n > 0;
  }
  reset() { for (let i = 0; i < MAX; i++) if (this.list[i]) this.free(i); this.high = 0; this.body.visible = this.eyes.visible = false; }
  dispose() { this.reset(); this.enabled = false; for (const b of [this.body, this.eyes]) { b.removeFromParent(); b.dispose(); } for (const m of this.mats) m.dispose(); this.tex.dispose(); this.ids.clear(); }
}
