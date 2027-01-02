// Attrape-cochon : les poses des joueurs (plongeon, à plat ventre, épaule, bombe…), posées par-dessus la marche comme celles des rotations.
import { Vector3 } from "three";
const A = new Vector3(), B = new Vector3(), pair = [A, B], actives = new Set();
const membre = (limb, s, a, b, j, w) => { A.set(...a).normalize(); B.set(...b).normalize(); A.x *= s; B.x *= s; limb(s === 1 ? "Left" : "Right", ...j, pair, w); };
const JAMBE = ["UpLeg", "Leg", "Foot"], BRAS = ["Arm", "ForeArm", "Hand"];
const P = {
  plonge: { x: 1.22, monte: .05, j: [[.14, -1, -.12], [.06, -.8, -.6]], b: [[.22, .93, .34], [.1, .96, .24]] },
  aplat: { x: 1.5, drop: .72, j: [[.22, -1, .02], [.08, -1, -.2]], b: [[.34, .9, .12], [.05, 1, .1]] },
  epaule: { x: .5, y: .5, z: -.16, j: null, b: [[.5, -.7, .5], [-.55, .2, .8]] },
  bombe: { x: .12, monte: .25, j: [[.16, .05, 1], [.05, -.95, .25]], b: [[.35, -.45, .8], [-.2, -.6, .75]] },
  plante: { x: -.12, drop: .74, j: [[.35, -.05, 1], [.16, -.2, 1]], b: [[.7, -.7, -.35], [.2, -1, -.2]] },
  tire: { x: -.24, drop: .1, j: [[.18, -.85, .5], [.08, -.95, -.25]], b: null },
};
/** Pose k pendant « s » secondes, à la place de la précédente. */
export function pose(c, k, s) {
  if (!c) return; const D = P[k], o = { k: "cochon", geste: k, age: 0, fin: s, c,
    corps(c, w) { const p = c.pivot, q = D; p.rotation.x += w * (q.x || 0); p.rotation.y += w * (q.y || 0); p.rotation.z += w * (q.z || 0); p.position.y += w * ((q.monte || 0) - (q.drop || 0)); },
    os(c, limb, legIK, w, t, main) { for (const s of [1, -1]) { if (D.j) membre(limb, s, ...D.j, JAMBE, w); if (D.b && main) membre(limb, s, ...D.b, BRAS, w); } } };
  if (c.travel?.k === "cochon") actives.delete(c.travel); c.travel = o; actives.add(o);
}
export function finPose(c, k = "") { const o = c?.travel; if (o?.k === "cochon" && (!k || o.geste === k)) { c.travel = null; actives.delete(o); } }
export function avancePoses(dt) { for (const o of actives) { o.age += dt; if (o.age >= o.fin || o.c.travel !== o) { if (o.c.travel === o) o.c.travel = null; actives.delete(o); } } }
export function oubliePoses() { for (const o of actives) if (o.c.travel === o) o.c.travel = null; actives.clear(); }
