import {compactSurface} from "./streetscape.js";
import {redefini} from "./redefini.js";
import { foliageWind } from "./breeze.js";
// Textures en direct (réglage « Textures ») : couleurs unies, demi-définition, normales ou plus nettes de biais.
// « Couleurs unies » (toujours en Ultra performance) : ni motif, ni relief, ni métal. Chaque matière prend la couleur
// moyenne de sa texture, et tout le décor fixe opaque est fusionné en un seul objet : beaucoup moins d'appels de dessin.
// Rien n'est détruit : les objets d'origine sont seulement cachés, on revient en arrière sans recharger.
import * as THREE from "three";

const averages = new WeakMap();
const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
/** Couleur moyenne (linéaire) d'une texture dessinée sur un canevas. */
function averageColor(tex) {
  const img = full.get(tex.source) || tex.image; if (!img?.width) return new THREE.Color(1, 1, 1);
  let c = averages.get(img); if (c) return c;
  const cv = img.getContext ? img : Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
  const g = cv.getContext("2d", { willReadFrequently: true }); if (cv !== img) g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height).data; let r = 0, v = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 13) { r += lin[d[i]]; v += lin[d[i + 1]]; b += lin[d[i + 2]]; n++; }
  c = new THREE.Color(r / n, v / n, b / n); averages.set(img, c); return c;
}

/** Couleurs unies pour toutes les matières réalistes : elles changent de shader au prochain dessin (tools/three-patches.js). */
export function setPlainShading(on) { globalThis.PLAIN3D = !!on; }

// ---------- Définition et netteté des textures du décor ----------
const textures = new Set(), full = new WeakMap(); let level = "high";
const tune = t => {
  const low = level === "low", img = full.get(t.source) || t.image;
  t.anisotropy = low ? 2 : level === "ultra" ? 16 : 8;
  if (low && !full.has(t.source) && img?.width >= 128) {
    full.set(t.source, img); const c = document.createElement("canvas"); c.width = img.width / 2; c.height = img.height / 2;
    const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); t.source.data = c;
  } else if (!low && full.has(t.source)) { t.source.data = full.get(t.source); full.delete(t.source); }
};
/** Inscrit une texture du décor : elle suit le réglage tout de suite et à chaque changement. */
export function trackTexture(t) { const r = new WeakRef(t); textures.add(r); if (level !== "high") tune(t); return t; }
export function setTextureLevel(next) {
  // couleurs unies : les textures ne servent plus, leur mémoire vidéo est rendue (three.js les renvoie si on en a besoin)
  if (next === "off") { for (const r of textures) r.deref()?.dispose(); return; }
  if (next === "medium") next = "high"; // même décor ; seules les textures des personnages diffèrent
  if (next === level) return; level = next;
  for (const r of textures) { const t = r.deref(); if (!t) { textures.delete(r); continue; } t.dispose(); }
  for (const r of textures) { const t = r.deref(); if (!t) continue; tune(t); t.needsUpdate = true; }
}

// ---------- Décor fixe en couleurs unies ----------
const flat = new WeakMap(); // matière d'origine -> matière unie
function plainOf(m) {
  if (Array.isArray(m)) return plainOf(m[0]); // bidon : le corps et le couvercle ne font plus qu'un
  if (!m.map || m.transparent || m.isMeshBasicMaterial) return m;
  let p = flat.get(m);
  if (!p) flat.set(m, p = new THREE.MeshLambertMaterial({ vertexColors: m.vertexColors, side: m.side, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity }));
  p.color.copy(m.color).multiply(averageColor(m.map)); return p;
}
/** Fusionne des objets fixes en un seul, couleurs dans les sommets. */
function merge(list, material) {
  let nv = 0, ni = 0; for (const o of list) { const g = o.geometry, n = g.partie?.m ?? g.attributes.position.count; nv += n; ni += g.index ? g.partie?.n ?? g.index.count : n; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv < 65535 ? new Uint16Array(ni) : new Uint32Array(ni), c = new THREE.Color();
  let v = 0, k = 0;
  for (const o of list) {
    // partie : l'objet partage ses tampons avec d'autres (decorFondu.js), seuls ses sommets et ses triangles sont copiés
    const A = o.geometry.attributes, m = o.material, part = o.geometry.partie, d = part ? part.v : 0, n = part ? part.m : A.position.count, ident = o.matrixWorld.equals(ID), id = o.geometry.index;
    c.copy(m.color); if (m.map) c.multiply(averageColor(m.map));
    let pos=A.position,norm=A.normal;
    if(!ident){
      pos=pos.clone().applyMatrix4(o.matrixWorld);
      norm=norm.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(o.matrixWorld));
    }
    P.set(pos.array.subarray(d*3,(d+n)*3),v*3);
    const col=m.vertexColors?A.color:null;
    for(let i=0;i<n;i++){
      const j=(v+i)*3;
      N[j]=norm.getX(d+i);N[j+1]=norm.getY(d+i);N[j+2]=norm.getZ(d+i);
      C[j]=c.r*(col?col.getX(d+i):1);C[j+1]=c.g*(col?col.getY(d+i):1);C[j+2]=c.b*(col?col.getZ(d+i):1);
    }
    if (id) for (let i = part ? part.i : 0, f = part ? i + part.n : id.count; i < f; i++) I[k++] = id.array[i] - d + v; else for (let i = 0; i < n; i++) I[k++] = i + v;
    v += n;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  compactSurface(g);g.computeBoundingSphere();
  const o = new THREE.Mesh(g, material), s = list[0]; o.castShadow = s.castShadow; o.receiveShadow = s.receiveShadow; o.matrixAutoUpdate = false; o.staticShadow = true; o.name = "décor uni"; return o;
}
const ID = new THREE.Matrix4();
/** Le shader de cette matière a-t-il été retouché ? Comparé à sa famille, et non « possède ce champ » : three.js peut le poser lui-même. */
const retouchee = m => m.onBeforeCompile !== Object.getPrototypeOf(m).onBeforeCompile;

// ---------- Petits objets en un seul dessin (Ultra performance) ----------
/** Peut rejoindre le lot : opaque, côté face, couleur unie, sans lueur ni retouche du shader. */
const petit = m => !Array.isArray(m) && (m.isMeshLambertMaterial || m.isMeshStandardMaterial) && m.visible && !m.transparent && m.opacity === 1 && !m.alphaTest && m.side === THREE.FrontSide && !m.map && !m.flatShading && !m.wireframe
  && !retouchee(m) && !(m.emissive.getHex() && m.emissiveIntensity > 0);
/** Caisses, barrières, bidons, portes, poignées, murs cassables, gobelets et cadres : un dessin au lieu d'un par sorte. Les objets
 *  d'origine, cachés, restent les maîtres : le jeu les ouvre, les casse, les pousse et les remet sans rien savoir du lot, et suit()
 *  recopie juste avant le dessin ce qui a changé (un nombre comparé par sorte quand rien ne bouge). */
export class PetitsObjets {
  constructor(scene, sources) {
    let nv = 0, ni = 0; this.sortes = [];
    for (const o of sources) { const g = o.geometry, n = g.attributes.position.count, q = o.isInstancedMesh ? o.instanceMatrix.count : 1; nv += n * q; ni += (g.index ? g.index.count : n) * q; }
    const C = new Float32Array(nv * 3), I = nv < 65535 ? new Uint16Array(ni) : new Uint32Array(ni), c = new THREE.Color(), t = new THREE.Color(); let v = 0, k = 0;
    for (const o of sources) {
      o.updateWorldMatrix(true, false); const g = o.geometry, n = g.attributes.position.count, lot = o.isInstancedMesh, q = lot ? o.instanceMatrix.count : 1, teintes = o.material.vertexColors ? g.attributes.color : null;
      this.sortes.push({ o, v, n, q, lot, version: -1, vues: lot ? new Float32Array(q * 16).fill(NaN) : null });
      for (let i = 0; i < q; i++) {
        c.copy(o.material.color); if (lot && o.instanceColor) { o.getColorAt(i, t); c.multiply(t); }
        for (let j = 0; j < n; j++) { const a = (v + j) * 3; C[a] = c.r * (teintes ? teintes.getX(j) : 1); C[a + 1] = c.g * (teintes ? teintes.getY(j) : 1); C[a + 2] = c.b * (teintes ? teintes.getZ(j) : 1); }
        if (g.index) for (let j = 0; j < g.index.count; j++) I[k++] = g.index.array[j] + v; else for (let j = 0; j < n; j++) I[k++] = j + v;
        v += n;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    compactSurface(g); this.P = g.attributes.position; this.N = g.attributes.normal; this.P.setUsage(THREE.DynamicDrawUsage); this.N.setUsage(THREE.DynamicDrawUsage); this.suit();
    this.P.clearUpdateRanges(); this.N.clearUpdateRanges(); // premier envoi : tout part d'un coup
    const o = this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); o.name = "petits objets"; o.matrixAutoUpdate = o.frustumCulled = false; scene.add(o);
    o.renderOrder = -1; // avant le décor, comme les objets d'origine : là où deux surfaces se confondent, c'est toujours la même qui gagne
    for (const s of sources) s.visible = false;
  }
  /** Recopie ce qui a bougé depuis la dernière image. */
  suit() {
    for (const s of this.sortes) {
      const a = s.lot ? s.o.instanceMatrix : s.o.geometry.attributes.position; if (a.version === s.version) continue; s.version = a.version;
      if (!s.lot) { this.ecrit(s, 0, s.o.matrixWorld); continue; }
      const M = a.array, V = s.vues;
      for (let i = 0; i < s.q; i++) {
        let j = i * 16; const fin = j + 16; while (j < fin && M[j] === V[j]) j++; if (j === fin) continue;
        for (j = i * 16; j < fin; j++) V[j] = M[j]; this.ecrit(s, i, m4.fromArray(M, i * 16).premultiply(s.o.matrixWorld));
      }
    }
  }
  ecrit(s, i, m) {
    const { position, normal } = s.o.geometry.attributes, d = s.v + i * s.n; n3.getNormalMatrix(m);
    for (let j = 0; j < s.n; j++) {
      v3.fromBufferAttribute(position, j).applyMatrix4(m); this.P.setXYZ(d + j, v3.x, v3.y, v3.z);
      v3.fromBufferAttribute(normal, j).applyMatrix3(n3).normalize(); this.N.setXYZ(d + j, v3.x, v3.y, v3.z);
    }
    for (const a of [this.P, this.N]) { a.addUpdateRange(d * a.itemSize, s.n * a.itemSize); a.needsUpdate = true; }
  }
  libere() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); for (const s of this.sortes) s.o.visible = true; this.sortes.length = 0; }
}
const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v3 = new THREE.Vector3();

/** Bascule du décor d'une carte. objects : ce que la carte a posé dans sa scène ; keep : objets gardés tels quels (sol qui défile). */
export function plainWorld(scene, objects, keep) {
  let merged = null, hidden = [], swapped = [], split = true, lot = null, fixes = [], refaire = false;
  const ajouts = new Set(), refais = () => { refaire = false; lot?.libere(); const l = [...fixes, ...ajouts]; lot = l.length ? new PetitsObjets(scene, l) : null; };
  return {
    get on() { return !!merged; },
    /** Juste avant le dessin : les petits objets suivent leurs modèles. */
    suit() { if (refaire) refais(); lot?.suit(); },
    /** Petits objets ajoutés à la scène après la carte (gobelets, cadres). Rend la fonction qui les retire. Le lot est refait au prochain
     *  dessin seulement : en quittant la partie il n'y en a plus, rien n'est recalculé pour rien. */
    avec(list) {
      const l = list.filter(o => o && petit(o.material)); for (const o of l) ajouts.add(o); if (l.length && merged && !split) refaire = true;
      return () => { for (const o of l) ajouts.delete(o); if (l.length && lot) { lot.libere(); lot = null; refaire = true; } };
    },
    /** shadows : garder à part ce qui porte ou reçoit des ombres (inutile quand elles sont coupées). */
    set(on, shadows = true) {
      if (on === !!merged && (!on || shadows === split)) return;
      if (on && merged) this.set(false);
      split = shadows;
      if (!on) {
        lot?.libere(); lot = null; fixes = []; refaire = false;
        for (const o of merged) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
        for (const o of hidden) o.visible = true; for (const [o, m] of swapped) o.material = m;
        merged = null; hidden = []; swapped = []; return;
      }
      merged = []; const groups = new Map();
      for (const o of objects()) {
        const m = o.material; if (!o.isMesh || !o.visible || keep.has(o) || !o.parent) continue;
        // Ultra performance : les feuillages, retouchés pour balancer au vent (breeze.js), sont réunis entre eux et balancent toujours
        const arbre = !shadows && !Array.isArray(m) && m.isMeshLambertMaterial && !m.map && !!m.breezeFields?.briseT;
        const one = !Array.isArray(m) && !m.transparent && !m.alphaTest && m.side === THREE.FrontSide && !m.isShaderMaterial && (arbre || !retouchee(m));
        if (o.isInstancedMesh || o.dynamicGeometry || !one || o.matrixAutoUpdate || o.children.length) { const p = plainOf(m); if (p !== m) { swapped.push([o, m]); o.material = p; } if (o.petit && !shadows && petit(p)) fixes.push(o); continue; }
        if (m.isMeshBasicMaterial && m.map) continue; // enseignes : le texte reste lisible
        const glow = m.emissive && !m.isMeshBasicMaterial ? m.emissive.clone().multiplyScalar(m.emissiveIntensity) : null, key = [m.isMeshBasicMaterial ? 1 : 0, glow ? glow.toArray() : 0, shadows ? +o.castShadow + 2 * +o.receiveShadow : 0, +arbre].join();
        if (!groups.has(key)) groups.set(key, { glow, basic: m.isMeshBasicMaterial, arbre, list: [] }); groups.get(key).list.push(o);
      }
      for (const { glow, basic, arbre, list } of groups.values()) {
        if (arbre && list.length < 2) continue;
        for (const o of list) o.updateWorldMatrix(true, false);
        const o = merge(list, basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true, emissive: glow || 0 }));
        if (arbre) { foliageWind(o.material); o.renderOrder = -1; } // avant le décor, comme les feuillages d'origine
        for (const x of list) { x.visible = false; x.geometry.dispose(); hidden.push(x); } // tampons vidéo rendus ; renvoyés si on revient en arrière
        scene.add(o); merged.push(o);
      }
      if (!shadows) refais();
    },
  };
}
