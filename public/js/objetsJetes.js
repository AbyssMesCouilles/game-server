// Objets lâchés pour de vrai : chargeur vide, bouteille finie, bouchon. C'est la pièce elle-même qui tombe (même forme, mêmes
// matières), elle rebondit, tourne, se couche sur son côté le plus plat puis disparaît. Rien n'est calculé quand rien ne tombe.
import * as THREE from "three";
import { audio } from "./audio.js";

const VIE = 9, FIN = 0.5, G = 9.81, PAS = 1 / 120;
const b = new THREE.Box3(), box = new THREE.Box3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), c = new THREE.Vector3();
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
let actif = null;

/** Lâche une copie de `src` là où elle se trouve. vel : vitesse (m/s), tour : rotation (rad/s), son : metal, plastique, verre ou liege. */
export function jette(src, vel, tour = 6, son = "metal") { return actif ? actif.ajoute(src, vel, tour, son) : null; }
/** Douilles qui tombent (barillet vidé, fusil ouvert). */
export function douilles(at, n) { if (actif) for (let i = 0; i < n; i++) actif.g.detail.eject(at); }

/** Petite volute de fumée (effets élevés seulement). */
export function volute(at) { const c = actif?.g.fx.canon; if (c?.high) { const a = c.puff(at, 0xc9c6bf, 0.035, 0.55, 0.3, true); if (a) a.speed.set(0, 0.35, 0); } }

/** Demi-dimensions et centre d'une pièce, dans son propre repère. */
export function mesure(src, half, centre) {
  src.updateWorldMatrix(true, true); inv.copy(src.matrixWorld).invert(); box.makeEmpty();
  src.traverse(o => { if (!o.isMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); });
  if (box.isEmpty()) box.set(v.set(-0.02, -0.02, -0.02), w.set(0.02, 0.02, 0.02));
  box.getSize(half).multiplyScalar(0.5); box.getCenter(centre); return half;
}

// Les userData de la racine référencent des modèles entiers. Ne copier que le rendu du contenant vide.
function copieVide(src) {
  const o = src.isMesh ? new THREE.Mesh(src.geometry, src.material) : new THREE.Group();
  o.position.copy(src.position); o.quaternion.copy(src.quaternion); o.scale.copy(src.scale);
  for (const enfant of src.children) {
    if (enfant.visible && enfant.name !== "liquid" && enfant.name !== "payload") o.add(copieVide(enfant));
  }
  return o;
}

export class ObjetsJetes {
  constructor(g) { this.g = g; this.L = []; actif = this; }
  ajoute(src, vel, tour, son) {
    const g = this.g; if (!src || g.fx.bare) return null;
    src.updateWorldMatrix(true, true); v.setFromMatrixPosition(src.matrixWorld); if (v.distanceToSquared(g.pos) > (g.fx.lite ? 100 : 650)) return null;
    while (this.L.length >= (g.fx.lite ? 4 : 10)) this.retire(0);
    const half = new THREE.Vector3(), centre = new THREE.Vector3(), copie = copieVide(src);
    mesure(copie, half, centre);
    const o = new THREE.Group(); src.matrixWorld.decompose(o.position, o.quaternion, o.scale);
    copie.position.copy(centre).negate(); copie.quaternion.identity(); copie.scale.setScalar(1); copie.visible = true;
    half.multiply(o.scale); o.position.add(c.copy(centre).multiply(o.scale).applyQuaternion(o.quaternion)); o.add(copie); g.scene.add(o);
    const axe = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), e = { o, half, son, v: new THREE.Vector3().copy(vel), axe, tour: tour * (0.75 + Math.random() * 0.5), t: 0, pose: 0, acc: 0, pose_: false, taille: o.scale.clone(), bruit: 0, sol: g.detail.ground(o.position) };
    this.L.push(e); return o;
  }
  retire(i) { this.L[i].o.removeFromParent(); this.L.splice(i, 1); }
  /** Hauteur du centre quand la pièce touche le sol, selon son orientation. */
  haut(e) { m.makeRotationFromQuaternion(e.o.quaternion); const a = m.elements, h = e.half; return Math.abs(a[1]) * h.x + Math.abs(a[5]) * h.y + Math.abs(a[9]) * h.z; }
  pas(e, dt) {
    const o = e.o; e.v.y -= G * dt; o.position.addScaledVector(e.v, dt); o.quaternion.premultiply(q.setFromAxisAngle(e.axe, e.tour * dt));
    if (e.pose) this.couche(e, dt);
    const bas = e.sol.y + this.haut(e) + 0.003; if (o.position.y > bas) return;
    if (!e.pose) e.sol = this.g.detail.ground(v.copy(o.position).setY(bas + 0.05));
    const sol = e.sol.y + this.haut(e) + 0.003;
    if (o.position.y > sol) return;
    const choc = -e.v.y; o.position.y = sol;
    if (choc > 0.5 && e.bruit < 3) { const s = this.g.spatial(o.position); if (s.vol > 0.02) audio.play("objetSol", { ...s, vol: s.vol * Math.min(1, choc / 3.5) * (e.bruit ? 0.5 : 1), mat: e.son }); e.bruit++; }
    e.pose++; e.v.y = choc > 0.45 ? choc * Math.min(0.42, e.sol.bounce * 0.7) : 0; e.v.x *= 0.62; e.v.z *= 0.62; e.tour *= 0.45;
    if (e.pose > 60 && Math.hypot(e.v.x, e.v.z) < 0.03 && Math.abs(e.penche || 0) < 0.01) e.pose_ = true;
  }
  /** Se couche sur sa face la plus large : le petit côté se redresse vers le haut. */
  couche(e, dt) {
    const h = e.half, i = h.x <= h.y && h.x <= h.z ? 0 : h.y <= h.z ? 1 : 2; v.copy(AXES[i]).applyQuaternion(e.o.quaternion); if (v.y < 0) v.negate();
    w.crossVectors(v, AXES[1]); const s = w.length(); e.penche = Math.atan2(s, v.y); if (s < 1e-4) return;
    e.o.quaternion.premultiply(q.setFromAxisAngle(w.divideScalar(s), e.penche * (1 - Math.exp(-13 * dt))));
  }
  tick(dt) {
    for (let i = this.L.length - 1; i >= 0; i--) {
      const e = this.L[i]; e.t += dt; if (e.t + 1e-12 >= VIE) { this.retire(i); continue; }
      if (e.t > VIE - FIN) e.o.scale.copy(e.taille).multiplyScalar(Math.max(0.001, (VIE - e.t) / FIN));
      if (e.pose_) continue;
      e.acc = Math.min(0.1, e.acc + dt); while (e.acc + 1e-12 >= PAS && !e.pose_) { e.acc -= PAS; this.pas(e, PAS); }
    }
  }
  dispose() { while (this.L.length) this.retire(0); if (actif === this) actif = null; }
}
