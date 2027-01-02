// Armes sculptées (modèles de public/models/armes) : chargées une fois, partagées par tous. Tant qu'un modèle n'est pas là, makeItem
// garde l'arme bâtie par armesModeles.js, aux mêmes repères : rien ne manque, rien ne saute.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Armes qui ont leur modèle sculpté. */
export const SCULPTEES = new Set(["ak", "shotgun", "chicken", "ar", "pistol", "smg", "sniper_heavy", "tacshotgun", "sausage"]);
/** Points d'attache sous l'arme quand la sculpture est plus épaisse que l'ancienne. */
export const DESSOUS = { smg: [0, -0.035, 0.225] };
const PIECES = ["mag", "pump", "bolt", "payload"], prets = new Map(), enCours = new Map();
/** Les positions sont livrées en entiers serrés : remises en nombres réels avant d'être déplacées (sinon elles seraient arrondies). */
function enReels(g) { const r = g.clone(); for (const n of ["position", "normal"]) { const a = r.attributes[n]; if (!a || a.array instanceof Float32Array) continue; const t = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { t[i * 3] = a.getX(i); t[i * 3 + 1] = a.getY(i); t[i * 3 + 2] = a.getZ(i); } r.setAttribute(n, new THREE.BufferAttribute(t, 3)); } return r; }
let rendu = null, decor = null; const pause = () => new Promise(r => setTimeout(r, 0));
export const litGlb = url => new GLTFLoader().loadAsync(url);
/** Donne le moteur : textures et programme partent à la carte graphique avant que l'arme apparaisse, rien ne fige. */
export function brancheArmes(renderer, scene) { rendu = renderer; decor = scene; }
async function prepare(L) {
  if (!rendu) return; const M = L[0].mat; for (const k of ["map", "normalMap", "roughnessMap"]) if (M[k]) { M[k].anisotropy = 4; rendu.initTexture(M[k]); await pause(); }
  const d = decor?.(), g = new THREE.Group(); for (const { geo, mat } of L) { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = false; g.add(o); }
  if (d && rendu.compileAsync) await Promise.race([rendu.compileAsync(g, d.camera, d.scene), new Promise(r => setTimeout(r, 1500))]);
}
/** Charge un modèle ; rend une promesse (null si le fichier manque : l'ancienne version reste). */
export function chargeArme(kind) {
  if (!SCULPTEES.has(kind)) return Promise.resolve(null); if (enCours.has(kind)) return enCours.get(kind);
  const p = litGlb("/models/armes/" + kind + ".glb").then(async g => {
    const L = []; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; let n = o; while (n && !PIECES.includes(n.name) && n.parent) n = n.parent; const nom = PIECES.includes(n?.name) ? n.name : "corps", ou = new THREE.Vector3(); if (nom !== "corps") n.getWorldPosition(ou);
      const geo = enReels(o.geometry).applyMatrix4(new THREE.Matrix4().makeTranslation(-ou.x, -ou.y, -ou.z).multiply(o.matrixWorld)); geo.userData.tete = nom === "mag"; geo.computeBoundingBox(); geo.computeBoundingSphere(); o.material.userData.shared = true; L.push({ nom, ou, geo, mat: o.material }); });
    try { await prepare(L); } catch (e) { console.warn("arme sculptée", kind, e); }
    prets.set(kind, L); return L;
  }).catch(e => { console.warn("arme sculptée absente", kind, e); enCours.delete(kind); return null; });
  enCours.set(kind, p); return p;
}
/** Version posée au sol : sommets déjà colorés (positions en 1/20 mm, normale, couleur), lue avant la première partie. */
const sols = new Map();
export function chargeSols() {
  for (const k of SCULPTEES) fetch("/models/armes/" + k + ".sol").then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => {
    const n = b.byteLength / 4, p = new Int16Array(b, 0, n), N = new Int8Array(b, n * 2, n), c = new Uint8Array(b, n * 3, n), g = new THREE.BufferGeometry(), C = new THREE.Color(), col = new Float32Array(n);
    for (let i = 0; i < n; i += 3) C.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, THREE.SRGBColorSpace).toArray(col, i);
    g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(p, x => x / 20000), 3)); g.setAttribute("normal", new THREE.BufferAttribute(Float32Array.from(N, x => x / 127), 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); sols.set(k, g);
  }).catch(e => console.warn("arme au sol", k, e));
}
export const solSculpte = kind => sols.get(kind);
export const prete = kind => prets.has(kind);
/** Copie dont le dessin est posé à plat selon la face (20 cm par motif), pour les revêtements. */
export function projete(geo) {
  const g = geo.clone(), P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i)), cote = x >= y && x >= z, haut = !cote && y >= z; uv[i * 2] = (cote || haut ? P.getZ(i) : P.getX(i)) * 5; uv[i * 2 + 1] = (haut ? P.getX(i) : P.getY(i)) * 5; }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); Object.assign(g.userData, geo.userData); return g;
}
/** Remplace les pièces bâties de g par le modèle sculpté. Rend faux s'il n'est pas encore chargé. */
export function sculpte(g, kind) {
  const L = prets.get(kind); if (!L) { chargeArme(kind); return false; }
  for (const o of [...g.children]) g.remove(o);
  for (const { nom, ou, geo, mat } of L) { const o = new THREE.Mesh(geo, mat); o.name = nom === "corps" ? "corps3d" : nom; o.position.copy(ou); o.castShadow = true; g.add(o); }
  return true;
}
