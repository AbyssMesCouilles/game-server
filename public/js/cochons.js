// Sacs à dos cochons : modèles chargés à la demande, gros groin qui ballotte, « groink groink ».
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { chargeSerre } from "./serre.js";
import COCHONS from "../../shared/cochons.js";
import { audio } from "./audio.js";
import { reperePieces, matiereBiere, nouvelleBiere, animeBiere, calmeBiere, avanceLot, lotBiere } from "./biere.js";
import { aEffet, nouvelEffet, lanceEffet, animeEffet, calmeEffet, matiereEffet, deformations, lotEffets } from "./effetsCochons.js";

export { aEffet };
export const estCochon = COCHONS.estCochon;
const prets = new Map(), enCours = new Map();
let rendu = null, decor = null;
/** Donne le moteur de rendu et la scène affichée : textures et shaders partent sur la carte graphique avant que le cochon n'apparaisse. */
export function brancheCochons(renderer, scene) { rendu = renderer; decor = scene; }

const lisse = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** Trois déformations du groin (côté, hauteur, gonflé vers l'avant), fortes au bout du nez et nulles sur les joues. */
export { groin as groinMou };
function groin(mesh) {
  const g = mesh.geometry, P = g.attributes.position, n = P.count; let bout = 9, cx = 0, cy = 0, k = 0;
  for (let i = 0; i < n; i++) bout = Math.min(bout, P.getZ(i));
  for (let i = 0; i < n; i++) if (P.getZ(i) < bout + .035) { cx += P.getX(i); cy += P.getY(i); k++; }
  cx /= k; cy /= k; const T = [0, 1, 2].map(() => new Float32Array(n * 3));
  for (let i = 0; i < n; i++) {
    const x = P.getX(i) - cx, y = P.getY(i) - cy, w = (1 - lisse(.03, .145, P.getZ(i) - bout)) * (1 - lisse(.088, .135, Math.hypot(x, y))), j = i * 3; if (!w) continue;
    T[0][j] = .045 * w; T[0][j + 2] = x * .3 * w; T[1][j + 1] = .045 * w; T[1][j + 2] = y * .3 * w;
    T[2][j] = x * .22 * w; T[2][j + 1] = y * .22 * w; T[2][j + 2] = -.03 * w;
  }
  g.morphAttributes.position = T.map(a => new THREE.BufferAttribute(a, 3)); g.morphTargetsRelative = true; g.computeBoundingSphere(); mesh.updateMorphTargets();
}
const pause = () => new Promise(r => setTimeout(r, 0));
/** Modèle prêt à être copié (une seule fois par cochon). */
export function chargeCochon(id) {
  if (!enCours.has(id)) enCours.set(id, (async () => {
    const { scene } = await new GLTFLoader().parseAsync(await chargeSerre(`/models/cochons/${id.slice(7)}.gsm`), ""), modele = new THREE.Group(), textures = new Set(), infos = scene.userData.nez ? scene.userData : null; modele.userData.infos = infos; // repères posés par l'atelier (vague 2)
    const gros = Math.max(...scene.children.filter(m => m.material.name !== "groin" && !m.material.transparent).map(m => m.geometry.index.count));
    for (const m of [...scene.children]) {
      if (infos && m.name === "groin") m.material = matiereEffet(m.material, id, infos); const M = m.material; m.geometry.userData.shared = M.userData.shared = true; m.castShadow = M.name === "groin" || M.name === "coquille" || m.geometry.index.count === gros && !M.transparent; // tête et plus grosse pièce : le reste est dans leur ombre
      if (M.name === "groin") { // tête au repos : même forme sans les déformations, moins chère à dessiner
        const fixe = new THREE.BufferGeometry(); fixe.index = m.geometry.index; Object.assign(fixe.attributes, m.geometry.attributes); fixe.userData.shared = true; fixe.computeBoundingSphere();
        const r = new THREE.Mesh(fixe, M); r.name = "repos"; r.castShadow = true; if (infos) deformations(m, infos, id); else groin(m); modele.add(r); m.visible = false;
      } else if (infos) { m.name = "membre"; m.userData = {}; if (!m.morphTargetInfluences) m.updateMorphTargets(); } else if (M.transparent && m.geometry.index.count > 9000 || m.geometry.index.count < 1800) m.name = "detail"; // gouttes, petits yeux : invisibles de loin
      for (const k of ["map", "normalMap", "roughnessMap"]) if (M[k]) { M[k].anisotropy = 4; textures.add(M[k]); }
      modele.add(m); await pause();
    }
    if (id === "cochon_bierre") reperePieces(modele);
    if (rendu) try { // une texture à la fois, puis les shaders en parallèle : rien ne fige la partie
      for (const t of textures) { rendu.initTexture(t); await pause(); }
      const nez = modele.children.find(m => m.morphTargetInfluences && m.name !== "membre"); nez.visible = true;
      if (rendu.compileAsync && decor?.()) await Promise.race([Promise.all([modele, ...(id === "cochon_bierre" ? [lotBiere()] : []), ...(infos && aEffet(id) ? [lotEffets()] : [])].map(o => rendu.compileAsync(o, decor().camera, decor().scene))), new Promise(r => setTimeout(r, 4000))]);
      nez.visible = false;
    } catch (e) { console.warn("cochon", e); }
    prets.set(id, modele); return modele;
  })().catch(e => { enCours.delete(id); console.warn("Cochon non chargé", id, e); return null; }));
  return enCours.get(id);
}
/** Mémoire du ballottement d'un groin. suite(F, dt, t), facultatif : ce qui bouge en plus (neige, œuf). */
export const nouvelEtat = id => ({ id, nez: null, repos: null, details: [], pres: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, a: new THREE.Vector3(), v: new THREE.Vector3(), p: new THREE.Vector3(), pt: 0, cri: -9, biere: null, fx: null, suite: null, retourne: false });
/** Le sac : un groupe vide rempli dès que le modèle est là. */
export function fabriqueCochon(id) {
  const g = new THREE.Group(); g.userData.at = "back";
  const E = g.userData.cochon = nouvelEtat(id); if (id === "cochon_bierre") E.biere = nouvelleBiere();
  const pose = M => { const I = M.userData.infos; E.fx = nouvelEffet(id, I); let peau = null; for (const m of M.children) { const c = m.clone(); g.add(c); if (c.name === "membre") { E.fx.piece = c; continue; }
    if (I && c.material.userData.fx) { peau ||= matiereEffet(c.material, id, I); c.material = peau; E.fx.u = peau.userData.fx; }
    if (c.morphTargetInfluences) E.nez = c; else if (c.name === "repos") E.repos = c; else if (c.name === "detail") E.details.push(c); else if (c.name === "mousse") E.biere.mousse = c; else if (c.name === "biere") { c.material = matiereBiere(c.material); E.biere.u = c.material.userData.biere; } } };
  const M = prets.get(id); if (M) pose(M); else chargeCochon(id).then(m => { if (m) pose(m); });
  return g;
}

// ---------- Le gros nez : un ressort mou tiré par les mouvements du corps ----------
const P = new THREE.Vector3(), V = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion();
const RAIDE = 400, FREIN = 6.5, GAIN = 17; // 3,2 balancements par seconde, qui s'éteignent en une petite seconde
const borne = x => 1.25 * Math.tanh(x / 1.25);
/** Déforme le groin ; sous un demi-millimètre, la tête au repos prend la place. */
function bouge(E, x, y, z, n = 0, r = 0) {
  const I = E.nez.morphTargetInfluences, on = Math.abs(x) + Math.abs(y) + Math.abs(z) + Math.abs(n) + r > .012; I[0] = x; I[1] = y; I[2] = z; if (I.length > 3) { I[3] = n; if (I.length > 4) I[4] = r; }
  if (E.nez.visible !== on) { E.nez.visible = on; E.repos.visible = !on; }
}
/** Après chaque pose du corps : root = racine du perso (matrice à jour), bag = le sac déjà placé. */
export function balanceGroin(root, bag, loin) {
  const E = bag.userData.cochon; if (!E?.nez) return;
  const t = performance.now() / 1000, dt = t - E.t;
  if (E.pres === !!loin) { E.pres = !loin; for (const d of E.details) d.visible = !loin; }
  if (loin) { if (E.t) { E.t = 0; bouge(E, 0, 0, 0); if (E.biere) calmeBiere(E.biere); if (E.fx) calmeEffet(E.fx); } return; }
  P.set(0, 0, -.35).applyQuaternion(bag.quaternion).add(bag.position).applyMatrix4(root.matrixWorld);
  if (!E.t || dt > .25 || P.distanceToSquared(E.p) > 9) { E.t = E.pt = t; E.p.copy(P); E.v.set(0, 0, 0); E.a.set(0, 0, 0); E.vx = E.vy = E.vz = 0; return; }
  if (t - E.pt >= .012) { // vitesse mesurée 80 fois par seconde au plus : au-delà, l'arrondi des positions ferait trembler le nez
    const d = t - E.pt; V.subVectors(P, E.p).divideScalar(d); F.subVectors(V, E.v).divideScalar(d); E.v.copy(V); E.p.copy(P); E.pt = t;
    E.a.lerp(F.clampLength(0, 45), Math.min(1, d * 28));
  }
  E.t = t; if (dt <= 0) return;
  // force d'inertie et pesanteur, vues depuis le sac (couché ou penché, le nez pend du bon côté)
  root.getWorldQuaternion(Q1); Q.copy(Q1).multiply(bag.quaternion).invert();
  F.copy(E.a).negate(); F.y -= 9.8; F.applyQuaternion(Q); F.y += 9.8; if (E.retourne) { F.x = -F.x; F.z = -F.z; } // cochon posé sur les épaules : il regarde devant
  for (let reste = dt; reste > 1e-5;) {
    const h = Math.min(reste, .008); reste -= h;
    E.vx += (F.x * GAIN - RAIDE * E.x - FREIN * E.vx) * h; E.x += E.vx * h;
    E.vy += (F.y * GAIN - RAIDE * E.y - FREIN * E.vy) * h; E.y += E.vy * h;
    E.vz += (-F.z * GAIN * .7 - RAIDE * E.z - FREIN * E.vz) * h; E.z += E.vz * h;
  }
  if (E.biere) { animeBiere(E.biere, F, dt, t, bag, root, E.v, t - E.cri < .1); avanceLot(t); }
  let x = 0, y = 0, z = 0; const c = t - E.cri;
  if (c < .8) for (const d of [0, .34]) { const u = (c - d) / .26; if (u > 0 && u < 1) { const s = Math.sin(u * Math.PI); y += .75 * s; z += .6 * s; x += Math.sin(c * 75) * .14 * s; } } // il renifle
  if (E.suite) E.suite(F, dt, t);
  const f = E.fx; if (f) animeEffet(f, E, bag, root, dt, t);
  const fx = f?.x || 0, fy = f?.y || 0, fz = f?.z || 0; // la scène s'ajoute au ballottement, chacun avec sa limite : le nez gigote toujours quand on bouge
  bouge(E, borne(E.x + x) + fx, borne(E.y + y) + fy, borne(E.z + z) + fz, f ? f.n + Math.min(.5, Math.abs(y) * .25) : 0, f ? f.rentre : 0);
}
/** « Groink groink » : le son et le nez qui se retrousse. Faux si ce perso ne porte pas de cochon, ou s'il vient de crier. */
export function groink(char, opts = {}, ecart = .7, effet = true) {
  const E = char?.bag?.userData.cochon; if (!E) return false;
  const t = performance.now() / 1000; if (t - E.cri < ecart) return false;
  E.cri = t; audio.play("groink", { ...opts, cochon: E.id }); if (effet || E.id === "cochon_citron") lanceEffet(E.fx, t, opts); return true;
}
/** « Voir l'effet » : joue la scène tout de suite. Le citron et la bière ont besoin du « groink ». */
export function voirEffet(char) {
  const E = char?.bag?.userData.cochon; if (!E || !aEffet(E.id)) return false; if (E.id === "cochon_citron" || E.biere) { if (E.biere) { E.biere.vx += 4; E.biere.vz += 3; } return groink(char); }
  return lanceEffet(E.fx, performance.now() / 1000, {}, .05);
}
