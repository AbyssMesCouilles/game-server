// Décor fixe : les objets de même matière qui se suivent partent en un seul envoi.
// Ils restent des objets à part (rejet hors champ, tri, ombres : rien ne change), mais ils partagent les mêmes tampons.
// Quand three.js a rangé sa liste, tools/three-patches.js (22) regarde si plusieurs objets d'un même groupe s'y suivent :
// ils sont alors dessinés ensemble, dans cet ordre exact. Là où deux surfaces sont confondues, c'est la dernière dessinée
// qui se voit : l'ordre ne bouge pas, donc l'image non plus.
import * as THREE from "three";

const ID = new THREE.Matrix4();
class Groupe {
  constructor(objets) {
    const G = objets.map(o => o.geometry); let nv = 0, ni = 0;
    for (const g of G) { nv += g.attributes.position.count; ni += g.index.count; }
    const g = new THREE.BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
    for (const [k, a] of Object.entries(G[0].attributes)) { const t = new a.array.constructor(nv * a.itemSize); let p = 0; for (const x of G) { t.set(x.attributes[k].array, p); p += x.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(t, a.itemSize, a.normalized)); }
    g.setIndex(new THREE.BufferAttribute(I, 1));
    this.debuts = new Int32Array(G.length); this.nombres = new Int32Array(G.length); this.n = 0; this.pas = I.BYTES_PER_ELEMENT;
    const e = this.ensemble = new THREE.Mesh(g, objets[0].material); e.matrixAutoUpdate = false; e.receiveShadow = objets[0].receiveShadow; e.plages = this;
    for (const o of objets) {
      const x = o.geometry, J = x.index.array, n = J.length, m = x.attributes.position.count;
      for (let q = 0; q < n; q++) I[i + q] = J[q] + v;
      // les bornes de l'objet, avant qu'il ne partage les tampons du groupe
      if (!x.boundingSphere) x.computeBoundingSphere(); if (!x.boundingBox) x.computeBoundingBox();
      x.dispose(); for (const k in g.attributes) x.setAttribute(k, g.attributes[k]); x.setIndex(g.index); x.setDrawRange(i, n); x.partie = { i, n, v, m };
      x.addEventListener("dispose", () => g.dispose()); o.lotDecor = this; i += n; v += m;
    }
  }
  /** Objets de ce groupe qui se suivent dans la liste à partir de d : leurs morceaux sont notés, leur nombre est rendu. */
  suite(liste, d, renderer, scene, camera) {
    const m = liste[d].material, D = this.debuts, N = this.nombres; let q = d, n = -1, fin = -1;
    for (; q < liste.length; q++) {
      const { object: o, geometry: g, material } = liste[q]; if (o.lotDecor !== this || material !== m) break;
      o.onBeforeRender(renderer, scene, camera, g, m, null); const { start, count } = g.drawRange; o.onAfterRender(renderer, scene, camera, g, m, null);
      if (start === fin) N[n] += count; else { D[++n] = start * this.pas; N[n] = count; } fin = start + count;
    }
    this.n = n + 1; return q - d;
  }
}
/** Réunit les tampons des objets marqués decorFixe qui ont la même matière. À appeler quand le décor est construit. */
export function relieDecor(scene, renderer) {
  if (!renderer?.isWebGLRenderer || !renderer.getContext().getExtension("WEBGL_multi_draw")) return 0;
  const groupes = new Map(); let n = 0;
  for (const o of scene.children) {
    if (!o.decorFixe || o.lotDecor || Array.isArray(o.material) || !o.geometry.index || o.geometry.groups.length || !o.matrix.equals(ID)) continue;
    const A = o.geometry.attributes, k = o.material.uuid + o.receiveShadow + Object.keys(A).map(k => k + A[k].itemSize + A[k].array.constructor.name + A[k].normalized), l = groupes.get(k);
    if (l) l.push(o); else groupes.set(k, [o]);
  }
  for (const l of groupes.values()) if (l.length > 1) { new Groupe(l); n += l.length; }
  return n;
}
