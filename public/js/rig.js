// Squelette des tenues : pose de base, proportions de chaque silhouette, articulations souples.
//
// Repère de coupe (« sculpt ») : mètres, +X à gauche du personnage, +Y vers le haut, +Z devant lui, origine au sol.
// Les formes sont dessinées dans ce repère, bras ouverts à 50° sous l'horizontale : chaque articulation n'a jamais
// plus d'un demi-tour à faire, les plis restent pleins. Les os, eux, comptent en centimètres.
import * as T from "three";

export const ARM_DROP = 50 * Math.PI / 180;
const v1 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), one = new T.Vector3(1, 1, 1), Z = new T.Vector3(0, 0, 1);
// racine du modèle (Z en haut, avant +Y, gauche -X, centimètres) → repère de coupe
const ROOT = new T.Matrix4().set(-.01, 0, 0, 0, 0, 0, .01, 0, 0, .01, 0, 0, 0, 0, 0, 1);
export const boneName = b => b.name.replace("mixamorig", "");

/** À appeler une fois sur le modèle chargé : chaque os retient sa place d'origine. */
export function markRest(scene) { scene.traverse(o => { o.userData.rest = [...o.position.toArray(), ...o.quaternion.toArray()]; }); }
const EXT = new WeakMap();
/** Toutes les phalanges, y compris celles sans os dans le modèle d'origine (bout du pouce gauche, auriculaires, bouts des
 *  doigts) : de simples nœuds, utilisables quand même. Renvoie les os plus ces nœuds, sans toucher à la liste d'origine. */
export function fingerNodes(bones) {
  let X = EXT.get(bones); if (X) return X;
  if (Object.getPrototypeOf(bones) !== Object.prototype) return bones; // déjà la liste complète
  X = Object.create(bones); EXT.set(bones, X);
  for (const s of ["Left", "Right"]) bones[s + "Hand"]?.traverse(o => { const n = boneName(o); if (n.startsWith(s + "Hand") && !X[n]) X[n] = o; });
  return X;
}
/** Remet chaque os à sa place d'origine (proportions du soldat). */
export function resetFit(bones) {
  const X = fingerNodes(bones); for (const k in X) { const r = X[k].userData.rest; if (r && k !== "Hips") X[k].position.fromArray(r); }
}
/** Pose de base de chaque os, dans le repère de coupe : Map nom → Matrix4. Lit les longueurs actuelles des os. */
export function restPose(bones, drop = ARM_DROP) {
  const out = new Map();
  const at = k => {
    if (out.has(k)) return out.get(k);
    const b = bones[k], r = b.userData.rest, p = boneName(b.parent), P = p !== k && bones[p] ? at(p) : ROOT, m = new T.Matrix4();
    if (k === "Hips") v1.fromArray(r); else v1.copy(b.position);
    q1.fromArray(r, 3); m.compose(v1, q1, one).premultiply(P);
    if (k === "LeftArm" || k === "RightArm") { // bras abaissés autour de l'épaule
      const x = m.elements[12], y = m.elements[13], z = m.elements[14];
      m.premultiply(new T.Matrix4().makeTranslation(-x, -y, -z)).premultiply(new T.Matrix4().makeRotationFromQuaternion(q2.setFromAxisAngle(Z, k === "LeftArm" ? -drop : drop))).premultiply(new T.Matrix4().makeTranslation(x, y, z));
    }
    out.set(k, m); return m;
  };
  for (const k in bones) if (bones[k].userData.rest) at(k);
  return out;
}

// ---------- Articulations souples ----------
// « Os~ »  : demi-pli entre un os et son parent (coude, genou, phalange) : le pli se fait en deux fois, sans s'écraser.
// « Os^f » : l'os avec une part f de la torsion de son enfant (avant-bras qui suit la main).
// Elles n'existent que dans la table des matrices : aucun objet en plus dans la scène.
const mA = new T.Matrix4(), qa = new T.Quaternion(), qb = new T.Quaternion(), qh = new T.Quaternion(), pw = new T.Vector3();
const quatOf = (e, o, q) => { // rotation d'une matrice de la table (échelle uniforme)
  const s = 1 / Math.hypot(e[o], e[o + 1], e[o + 2]), a = e[o] * s, b = e[o + 1] * s, c = e[o + 2] * s, d = e[o + 4] * s, f = e[o + 5] * s, g = e[o + 6] * s, h = e[o + 8] * s, i = e[o + 9] * s, j = e[o + 10] * s, t = a + f + j;
  if (t > 0) { const k = .5 / Math.sqrt(t + 1); return q.set((g - i) * k, (h - c) * k, (b - d) * k, .25 / k); }
  if (a > f && a > j) { const k = 2 * Math.sqrt(1 + a - f - j); return q.set(.25 * k, (d + b) / k, (h + c) / k, (g - i) / k); }
  if (f > j) { const k = 2 * Math.sqrt(1 + f - a - j); return q.set((d + b) / k, .25 * k, (i + g) / k, (h - c) / k); }
  const k = 2 * Math.sqrt(1 + j - a - f); return q.set((h + c) / k, (i + g) / k, .25 * k, (b - d) / k);
};
export class SoftSkeleton extends T.Skeleton {
  /** bones, inverses : comme T.Skeleton (inverses : repère de coupe → os). joints : [{ a, b, p, k, axis }] indices dans bones. */
  constructor(bones, inverses, joints = []) {
    super([...bones, ...joints.map(j => bones[j.a])], [...inverses, ...joints.map(j => inverses[j.a])]);
    this.joints = joints; this.first = bones.length;
  }
  update() {
    const { bones, boneInverses: inv, boneMatrices: M, joints, first } = this;
    for (let i = 0; i < first; i++) mA.multiplyMatrices(bones[i].matrixWorld, inv[i]).toArray(M, i * 16);
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i], A = j.a * 16, B = j.b * 16, O = (first + i) * 16, p = j.p;
      quatOf(M, A, qa); quatOf(M, B, qb);
      if (j.axis) { // torsion : part de la rotation de l'enfant autour de l'axe du membre
        qh.copy(qa).invert().multiply(qb); const d = qh.x * j.axis.x + qh.y * j.axis.y + qh.z * j.axis.z, n = Math.hypot(d, qh.w) || 1;
        const half = Math.atan2(d, qh.w) * (qh.w < 0 && d < 0 ? 1 : 1), a = Math.atan2(Math.sin(half * 2), Math.cos(half * 2)) * .5 * j.k, s = Math.sin(a);
        qh.set(j.axis.x * s, j.axis.y * s, j.axis.z * s, Math.cos(a)).premultiply(qa); if (n === 0) qh.copy(qa);
      } else {
        const k = j.k, f = qa.dot(qb) < 0 ? -k : k, g = 1 - k;
        qh.set(qa.x * g + qb.x * f, qa.y * g + qb.y * f, qa.z * g + qb.z * f, qa.w * g + qb.w * f).normalize();
      }
      const s = Math.hypot(M[A], M[A + 1], M[A + 2]); // l'articulation reste à sa place, l'os tourne autour
      pw.set(M[A] * p.x + M[A + 4] * p.y + M[A + 8] * p.z + M[A + 12], M[A + 1] * p.x + M[A + 5] * p.y + M[A + 9] * p.z + M[A + 13], M[A + 2] * p.x + M[A + 6] * p.y + M[A + 10] * p.z + M[A + 14]);
      const { x, y, z, w } = qh, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      M[O] = (1 - yy - zz) * s; M[O + 1] = (xy + wz) * s; M[O + 2] = (xz - wy) * s; M[O + 3] = 0;
      M[O + 4] = (xy - wz) * s; M[O + 5] = (1 - xx - zz) * s; M[O + 6] = (yz + wx) * s; M[O + 7] = 0;
      M[O + 8] = (xz + wy) * s; M[O + 9] = (yz - wx) * s; M[O + 10] = (1 - xx - yy) * s; M[O + 11] = 0;
      M[O + 12] = pw.x - (M[O] * p.x + M[O + 4] * p.y + M[O + 8] * p.z); M[O + 13] = pw.y - (M[O + 1] * p.x + M[O + 5] * p.y + M[O + 9] * p.z); M[O + 14] = pw.z - (M[O + 2] * p.x + M[O + 6] * p.y + M[O + 10] * p.z); M[O + 15] = 1;
    }
    if (this.boneTexture !== null) this.boneTexture.needsUpdate = true;
  }
}
/** Prépare un squelette souple à partir de noms : « LeftForeArm », « LeftForeArm~ » (demi-pli), « LeftForeArm^0.5 » (torsion).
 *  Renvoie { names, joints } avec les os simples d'abord ; index(nom) donne le numéro à écrire dans skinIndex. */
export function plan(list, bones, rest) {
  const plain = [], soft = [], add = n => { if (!plain.includes(n)) plain.push(n); };
  for (const n of list) { const [, base, kind] = /^([A-Za-z0-9]+)(.*)$/.exec(n); add(base); if (kind) { soft.push(n); add(kind === "~" ? boneName(bones[base].parent) : CHILD[base.replace(/^(Left|Right)/, "")] ? base.slice(0, base.startsWith("L") ? 4 : 5) + CHILD[base.replace(/^(Left|Right)/, "")] : base); } }
  const joints = soft.map(n => {
    const [, base, kind] = /^([A-Za-z0-9]+)(.*)$/.exec(n), p = new T.Vector3().setFromMatrixPosition(rest.get(base));
    if (kind === "~") return { a: plain.indexOf(boneName(bones[base].parent)), b: plain.indexOf(base), p, k: .5, axis: null };
    const side = base.startsWith("L") ? "Left" : "Right", c = side + CHILD[base.slice(side.length)], e = new T.Vector3().setFromMatrixPosition(rest.get(c));
    return { a: plain.indexOf(base), b: plain.indexOf(c), p, k: +kind.slice(1), axis: e.sub(p).normalize() };
  });
  const names = [...plain, ...soft]; return { names, plain, joints, index: new Map(names.map((n, i) => [n, i])) };
}
const CHILD = { ForeArm: "Hand", Arm: "ForeArm", Leg: "Foot", UpLeg: "Leg" };
