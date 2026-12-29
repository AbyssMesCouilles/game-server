// Fusion des objets en plusieurs pièces : toutes les pièces fixes sans texture d'un groupe ne font plus qu'un seul
// appel de dessin (et un seul dans la carte d'ombres), avec exactement les mêmes couleurs et les mêmes reflets.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Une palette de paramètres PBR pour toutes les pièces sans texture. Chaque sommet porte sa couleur et pointe au centre
// d'un texel (rugosité, métal), sans interpolation entre matériaux.
const data = new Uint8Array(256 * 4), slots = new Map(), tex = new THREE.DataTexture(data, 256, 1);
export const surfaceMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, metalnessMap: tex, roughnessMap: tex });
surfaceMat.userData.shared = true;
// La même pour les objets dessinés en lot (InstancedMesh) : une matière qui passe d'un objet seul à un lot dans la même
// image fait réévaluer son programme par three.js à chaque passage.
const surfaceLot = surfaceMat.clone();
export const lotMat = m => m === surfaceMat ? surfaceLot : m;
/** Range la matière m dans la palette et l'écrit dans les sommets de geo ; rend la matière à utiliser (m elle-même si c'est impossible). */
export function packSurface(geo, m) {
  if (!m.isMeshStandardMaterial || m.transparent || m.side !== THREE.FrontSide || m.map || m.emissiveMap || m.vertexColors || m.normalMap || m.bumpMap || m.flatShading
    || m.emissive.getHex() || m.userData.coat || !geo.attributes.uv) return m;
  // clé = les valeurs (et non la matière) : la palette ne se remplit pas de partie en partie
  const r = Math.round(255 * m.roughness), k = Math.round(255 * m.metalness), key = r * 256 + k;
  let slot = slots.get(key);
  if (slot === undefined) {
    slot = slots.size; if (slot >= 256) return m;
    slots.set(key, slot); data.set([255, r, k, 255], slot * 4); tex.needsUpdate = true;
  }
  const uv = geo.attributes.uv, color = new THREE.BufferAttribute(new Float32Array(3 * uv.count), 3);
  for (let i = 0; i < uv.count; i++) { uv.setXY(i, (slot + 0.5) / 256, 0.5); color.setXYZ(i, m.color.r, m.color.g, m.color.b); }
  geo.setAttribute("color", color);
  return surfaceMat;
}

/** Fusionne les pièces fixes de g (enfants directs), sauf celles de keep (animées, clignotantes). Les sous-groupes mobiles se fusionnent à part. */
export function fuse(g, keep = []) {
  const by = new Map();
  for (const o of g.children) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.children.length || !o.visible || keep.includes(o)) continue;
    o.updateMatrix();
    let geo = o.geometry.clone().applyMatrix4(o.matrix); if (geo.index) { const n = geo.toNonIndexed(); geo.dispose(); geo = n; }
    for (const n of Object.keys(geo.attributes)) if (n !== "position" && n !== "normal" && n !== "uv") geo.deleteAttribute(n);
    const mat = packSurface(geo, o.material), key = mat.uuid + (o.castShadow ? "o" : "") + (o.receiveShadow ? "r" : "") + o.renderOrder;
    if (!by.has(key)) by.set(key, { mat, list: [] }); by.get(key).list.push([o, geo]);
  }
  for (const { mat, list } of by.values()) {
    if (list.length < 2) { list[0][1].dispose(); continue; }
    const geo = mergeGeometries(list.map(x => x[1]), false); if (!geo) continue;
    const src = list[0][0], m = new THREE.Mesh(geo, mat);
    m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; m.renderOrder = src.renderOrder; m.matrixAutoUpdate = false;
    for (const [o, x] of list) { x.dispose(); o.removeFromParent(); }
    g.add(m);
  }
  return g;
}
