// Personnages en foule, sans rien changer à l'image :
//  - mergeBody : le soldat de base et sa visière en un seul maillage (un appel de dessin et un squelette au lieu de deux) ;
//  - CrowdParts : chapeaux, sacs, gilets et autres pièces rigides de tous les habitants et joueurs dessinés en un seul lot.
import * as T from "three";
import { gpu } from "./platform.js";
import { enBits, rangeMatrice } from "./spriteBatch.js";

// Le moteur WebGPU n'accepte pas les matières retouchées : il garde les maillages séparés.
const webgpu = () => gpu.launcher?.api === "webgpu";

// ---------- Corps + visière ----------
const read = (a, i, k) => a.getComponent(i, k);
/** Géométrie commune du corps et de la visière, ou null si leurs os ou leurs repères diffèrent. */
function joinGeometry(body, visor) {
  const A = body.skeleton, B = visor.skeleton;
  if (!body.bindMatrix.equals(visor.bindMatrix) || body.parent !== visor.parent) return null;
  body.updateMatrix(); visor.updateMatrix(); if (!body.matrix.equals(visor.matrix)) return null;
  const bone = B.bones.map((b, i) => { const j = A.bones.findIndex(x => x.name === b.name); return j >= 0 && A.boneInverses[j].equals(B.boneInverses[i]) ? j : -1; });
  const list = [body.geometry, visor.geometry], n = list.map(g => g.attributes.position.count), total = n[0] + n[1];
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), idx = new Uint16Array(total * 4), wei = new Float32Array(total * 4), vis = new Uint8Array(total), tri = [];
  let o = 0;
  for (const [q, g] of list.entries()) {
    const { position: P, normal: N, uv: U, skinIndex: I, skinWeight: W } = g.attributes; if (!P || !N || !U || !I || !W) return null;
    for (let i = 0; i < P.count; i++) {
      const j = o + i; vis[j] = q;
      for (let k = 0; k < 3; k++) { pos[j * 3 + k] = read(P, i, k); nor[j * 3 + k] = read(N, i, k); }
      for (let k = 0; k < 2; k++) uv[j * 2 + k] = read(U, i, k);
      for (let k = 0; k < 4; k++) {
        const w = wei[j * 4 + k] = read(W, i, k); let b = read(I, i, k);
        if (q) { b = bone[b] ?? -1; if (b < 0) { if (w) return null; b = 0; } }
        idx[j * 4 + k] = b;
      }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) tri.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) tri.push(o + i);
    o += P.count;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new T.BufferAttribute(idx, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(wei, 4)); g.setAttribute("visiere", new T.BufferAttribute(vis, 1));
  g.setIndex(total > 65535 ? new T.Uint32BufferAttribute(tri, 1) : new T.Uint16BufferAttribute(tri, 1));
  return g;
}
const visorKey = () => "corps-visiere-1";
/** Maillage unique du corps et de la visière. Les couleurs sont celles des deux matières d'origine (mêmes objets : les
 *  éclats rouges et les styles qui les modifient se voient tout de suite). sync() après un changement de tenue. */
export function mergeBody(meshes, cache) {
  const visor = meshes.find(m => /visor/i.test(m.material.name)), body = meshes.find(m => m !== visor);
  if (webgpu() || meshes.length !== 2 || !visor?.material.map || !body.material.map || !visor.material.isMeshStandardMaterial) return null;
  if (cache.geometry === undefined) cache.geometry = joinGeometry(body, visor);
  if (!cache.geometry) return null;
  const b = body.material, v = visor.material, keep = b.userData; b.userData = {}; const mat = b.clone(); b.userData = keep; // (les données de la matière contiennent des textures : ne pas les recopier)
  const U = { visC: { value: v.color }, visE: { value: v.emissive }, visP: { value: new T.Vector3() }, visMap: { value: v.map } };
  mat.color = b.color; mat.emissive = b.emissive;
  mat.customProgramCacheKey = visorKey;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = "attribute float visiere;\nflat varying float vVis;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvVis = visiere;");
    s.fragmentShader = "flat varying float vVis;\nuniform vec3 visC, visE, visP;\nuniform sampler2D visMap;\n" + s.fragmentShader
      .replace("#include <map_fragment>", `vec2 visX = dFdx( vMapUv ), visY = dFdy( vMapUv );
        if ( vVis > 0.5 ) diffuseColor = vec4( visC, opacity ) * textureGrad( visMap, vMapUv, visX, visY );
        else diffuseColor *= textureGrad( map, vMapUv, visX, visY );`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif ( vVis > 0.5 ) roughnessFactor = visP.x;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nif ( vVis > 0.5 ) metalnessFactor = visP.y;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif ( vVis > 0.5 ) totalEmissiveRadiance = visE * visP.z;");
  };
  const mesh = new T.SkinnedMesh(cache.geometry, mat);
  mesh.name = "corps"; mesh.castShadow = body.castShadow; mesh.receiveShadow = body.receiveShadow; mesh.frustumCulled = false;
  mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); mesh.scale.copy(body.scale);
  mesh.bind(body.skeleton, body.bindMatrix); body.parent.add(mesh);
  return {
    mesh, mat,
    /** Reprend les réglages des deux matières ; rend false si la visière a une texture lumineuse à elle (style néon ou glitch). */
    sync() {
      mat.visible = !webgpu() && !v.emissiveMap && v.map === U.visMap.value && !!b.map; if (!mat.visible) return false;
      if (!!mat.emissiveMap !== !!b.emissiveMap) mat.needsUpdate = true;
      mat.map = b.map; mat.emissiveMap = b.emissiveMap; mat.emissiveIntensity = b.emissiveIntensity; mat.roughness = b.roughness; mat.metalness = b.metalness; mat.envMapIntensity = b.envMapIntensity;
      U.visP.value.set(v.roughness, v.metalness, v.emissiveIntensity);
      return true;
    }
  };
}

// ---------- Accessoires de tous les personnages en un lot ----------
const MAX = 256, VERTS = 24000, INDEX = 60000;
const M = new T.Matrix4(), OUT = new T.Matrix4();
const plainMat = m => m.isMeshStandardMaterial && !m.transparent && m.vertexColors && !m.map && !m.emissiveMap && !m.normalMap && !m.bumpMap && !m.roughnessMap && !m.metalnessMap && !m.alphaMap
  && !m.alphaTest && !m.flatShading && !m.wireframe && m.depthWrite && m.depthTest && m.envMapIntensity === 1 && !m.emissive.getHex() && m.color.getHex() === 0xffffff && m.side === T.FrontSide && m.userData.shared;

export class CrowdParts {
  constructor(game) {
    this.enabled = !webgpu() && !!game.renderer.isWebGLRenderer && !!game.renderer.getContext().getExtension("WEBGL_multi_draw");
    this.known = new Map(); this.finishes = new Map(); this.count = 0; this.shown = 0; this.verts = 0; this.tris = 0;
    if (!this.enabled) return;
    // palette des finitions (rugosité, métal), en nombres exacts : une seule matière pour toutes les pièces
    this.table = new T.DataTexture(new Float32Array(64 * 4), 64, 1, T.RGBAFormat, T.FloatType); this.table.needsUpdate = true;
    this.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, roughnessMap: this.table, metalnessMap: this.table });
    const lot = this.lot = new T.BatchedMesh(MAX, VERTS, INDEX, this.mat);
    lot.name = "accessoires"; lot.castShadow = true; lot.frustumCulled = false; lot.perObjectFrustumCulled = false; lot.sortObjects = false; lot.matrixAutoUpdate = false;
    game.scene.add(lot);
    // places des pièces : la table ne part que si une place a changé, et seulement ses lignes déjà occupées (voir end)
    this.places = lot._matricesTexture; this.bits = enBits(this.places.image.data); this.change = false;
  }

  /** Numéro de la forme dans le lot, ou -1 si cette pièce doit rester seule. */
  shape(mesh) {
    let id = this.known.get(mesh.geometry); if (id !== undefined) return id;
    id = -1; const g = mesh.geometry, m = mesh.material, a = g.attributes;
    if (!Array.isArray(m) && plainMat(m) && mesh.castShadow && !mesh.receiveShadow && g.userData.shared && g.index && a.normal && a.color?.array instanceof Uint16Array && a.color.normalized) {
      const key = m.roughness + "|" + m.metalness; let f = this.finishes.get(key);
      if (f === undefined && this.finishes.size < 64) { f = this.finishes.size; this.finishes.set(key, f); this.table.image.data.set([1, m.roughness, m.metalness, 1], f * 4); this.table.needsUpdate = true; }
      const n = a.position.count;
      if (f !== undefined && this.verts + n <= VERTS && this.tris + g.index.count <= INDEX) {
        const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = (f + .5) / 64; uv[i * 2 + 1] = .5; }
        const copy = new T.BufferGeometry(); copy.setAttribute("position", a.position); copy.setAttribute("normal", a.normal); copy.setAttribute("color", a.color); copy.setAttribute("uv", new T.BufferAttribute(uv, 2)); copy.setIndex(g.index);
        id = this.lot.addGeometry(copy); this.verts += n; this.tris += g.index.count;
      }
    }
    this.known.set(g, id); return id;
  }

  begin() { this.shown = 0; }
  /** Ajoute les pièces rigides d'un personnage affiché. */
  add(char) {
    if (!this.enabled || !char.root.visible) return;
    const root = char.root; let ready = false;
    for (let k = 0; k < 3; k++) {
      const list = k === 2 ? null : k ? char.extras : char.accessories, n = k === 2 ? (char.skateBoard ? 1 : 0) : list ? list.length : 0;
      for (let i = 0; i < n; i++) {
        const a = list ? list[i] : char.skateBoard; if (!a.visible || a.parent !== root) continue;
        const parts = a.userData.lot ??= this.sort(a); if (!parts.length) continue;
        if (!ready) { if (root.parent === this.lot.parent) root.updateMatrix(); else root.updateWorldMatrix(true, false); ready = true; }
        a.updateMatrix(); M.multiplyMatrices(root.parent === this.lot.parent ? root.matrix : root.matrixWorld, a.matrix);
        for (let j = 0; j < parts.length; j++) this.put(parts[j]);
      }
    }
  }
  /** Pièces du groupe qui passent dans le lot (elles ne sont plus dessinées seules). */
  sort(a) {
    const parts = [];
    for (const mesh of a.children) {
      if (!mesh.isMesh || !mesh.visible || mesh.children.length) continue;
      const id = this.shape(mesh); if (id < 0) continue;
      mesh.updateMatrix(); mesh.visible = false; parts.push({ mesh, id, own: mesh.matrix });
    }
    return parts;
  }
  put(p) {
    const i = this.shown; if (i >= MAX) return; const lot = this.lot;
    if (i === this.count) { lot.addInstance(p.id); this.count++; }
    else { if (lot.getGeometryIdAt(i) !== p.id) lot.setGeometryIdAt(i, p.id); if (!lot.getVisibleAt(i)) lot.setVisibleAt(i, true); }
    if (rangeMatrice(this.places.image.data, this.bits, i * 16, OUT.multiplyMatrices(M, p.own).elements)) this.change = true;
    this.shown++;
  }
  end() {
    if (!this.enabled) return;
    for (let i = this.shown; i < this.count; i++) if (this.lot.getVisibleAt(i)) this.lot.setVisibleAt(i, false);
    this.lot.visible = this.shown > 0;
    // count ne redescend jamais : au-delà il n'y a que des zéros, comme dans une texture neuve (même après une perte du contexte)
    this.places.usedRows = Math.ceil(this.count * 4 / this.places.image.width);
    if (this.change) { this.change = false; this.places.needsUpdate = true; }
  }
  dispose() { if (!this.enabled) return; this.enabled = false; this.lot.removeFromParent(); this.lot.dispose(); this.mat.dispose(); this.table.dispose(); this.known.clear(); }
}
