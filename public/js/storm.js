// Foudre : vrais éclairs pendant l'orage. Un trait brisé (et quelques branches) tombe du ciel au loin, scintille en même
// temps que le flash de lumière, puis le tonnerre arrive avec le retard du son (340 m/s). Purement visuel : rien ne
// touche les joueurs. Géométrie fabriquée à chaque éclair (toutes les 5 à 15 s) puis libérée.
import * as THREE from "three";

const BOLT_T = 0.34; // durée de vie (s)
const VIS = [[0.07, 1], [0.12, 0], [0.19, 1], [0.23, 0.25], [BOLT_T, 0.8]]; // scintillement (même rythme que le flash)

/** Trait brisé de a vers b (déplacement du point milieu, 6 fois). */
function jagged(a, b, rough) {
  let pts = [a.clone(), b.clone()];
  for (let it = 0; it < 6; it++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], m = p.clone().add(q).multiplyScalar(0.5), len = p.distanceTo(q);
      m.x += (Math.random() - 0.5) * len * rough; m.z += (Math.random() - 0.5) * len * rough; m.y += (Math.random() - 0.5) * len * rough * 0.3;
      out.push(m, q);
    }
    pts = out;
  }
  return pts;
}
function tube(pts, r) {
  const path = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  return new THREE.TubeGeometry(path, pts.length - 1, r, 4, false);
}

/** Un éclair qui frappe en `at` (sol), couleur `hex`. Rend { update(dt) → encore en vie ? }. */
export function strike(scene, at, hex = 0xdfe8ff) {
  const top = new THREE.Vector3(at.x + (Math.random() - 0.5) * 24, 60 + Math.random() * 25, at.z + (Math.random() - 0.5) * 24); // nuages bas (orage)
  const main = jagged(top, at, 0.55), geos = [tube(main, 0.35)], glow = [tube(main, 1.6)];
  for (let k = 0, nb = 1 + Math.floor(Math.random() * 3); k < nb; k++) { // branches
    const i = 8 + Math.floor(Math.random() * (main.length * 0.5)), s = main[i], len = 12 + Math.random() * 22;
    const e = s.clone().add(new THREE.Vector3((Math.random() - 0.5) * len, -len * (0.5 + Math.random() * 0.4), (Math.random() - 0.5) * len));
    const br = jagged(s, e, 0.6); geos.push(tube(br, 0.18)); glow.push(tube(br, 0.9));
  }
  const core = new THREE.MeshBasicMaterial({ color: hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const halo = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const g = new THREE.Group(); for (const x of geos) g.add(new THREE.Mesh(x, core)); for (const x of glow) g.add(new THREE.Mesh(x, halo));
  g.traverse(o => { o.frustumCulled = false; o.renderOrder = 3; }); scene.add(g);
  let t = 0;
  return {
    update(dt) {
      t += dt; let v = 0; for (const [end, k] of VIS) if (t < end) { v = k; break; }
      core.opacity = v; halo.opacity = 0.22 * v; g.visible = v > 0.02;
      if (t < BOLT_T) return true;
      g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); core.dispose(); halo.dispose(); return false;
    },
  };
}
