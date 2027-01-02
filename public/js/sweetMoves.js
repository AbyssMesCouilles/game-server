// Saison 1 « Ciel de sucre » : gestes des mêlées et des soins sucrés. character.js reste intact : on enveloppe ici
// applyBones (buste, bras, tête), applyHold (arme en main) et holdHealItem (objet mangé ou bu) de Character.
import * as THREE from "three";
import S from "../../shared/stats.js";
import { Character } from "./character.js";

const clamp = k => Math.max(0, Math.min(1, k)), seg = (t, a, b) => clamp((t - a) / (b - a)), smooth = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
/** Valeurs entre images clés : [t, v1, v2…]. out est réutilisé. */
function keys(K, t, out) {
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const a = K[i], b = K[i + 1], k = smooth(seg(t, a[0], b[0])); for (let j = 1; j < a.length; j++) out[j - 1] = mix(a[j], b[j], k); return out;
}

// ---------- Mêlée : t, droite, haut, avant, inclinaison, lacet, roulis de l'arme ----------
const SWING = {
  // sucre d'orge : on lance le crochet loin devant, puis on tire d'un coup vers soi
  hook: [[0, 0.15, -0.12, 0.12, 2.15, -0.25, 0], [0.22, 0.24, -0.02, 0.02, 2.35, -0.75, 0], [0.45, 0.06, -0.14, 0.52, 0.12, 0.35, 1.35], [0.56, 0.04, -0.16, 0.54, 0.05, 0.3, 1.5], [0.76, 0.12, -0.3, 0.02, 0.3, -0.1, 1.3], [1, 0.15, -0.12, 0.12, 2.15, -0.25, 0]],
  // rouleau : armé au-dessus de la tête, bonk, puis on déroule vers l'avant
  roll: [[0, 0.21, -0.4, 0.24, -0.05, 0, 0], [0.28, 0.14, 0.06, 0.05, 1.75, 0.1, 0], [0.5, 0.06, -0.24, 0.46, -0.1, 0.25, 0], [0.74, 0.02, -0.27, 0.56, -0.05, 0.5, 6.28], [1, 0.21, -0.4, 0.24, -0.05, 0, 6.28]],
  // sucette-massue : levée à deux mains, écrasée au sol (l'onde part 0,24 s après le clic)
  smash: [[0, 0.15, -0.12, 0.12, 2.15, -0.25, 0], [0.16, 0.05, 0.14, 0.02, 2.55, 0, 0], [0.29, 0.02, -0.46, 0.5, -0.82, 0, 0], [0.36, 0.02, -0.42, 0.5, -0.7, 0, 0.12], [0.62, 0.03, -0.44, 0.47, -0.76, 0, 0], [1, 0.15, -0.12, 0.12, 2.15, -0.25, 0]],
  // hélice : bras tendus, tout le corps fait un tour complet
  spin: [[0, 0.15, -0.12, 0.12, 2.15, -0.25, 0], [0.16, 0.1, -0.2, 0.36, 0.25, -0.3, 0], [0.3, 0.06, -0.2, 0.5, 0.06, 0, 0], [0.8, 0.06, -0.2, 0.5, 0.06, 0.15, 0], [1, 0.15, -0.12, 0.12, 2.15, -0.25, 0]],
};
// Buste : t, lacet, inclinaison vers l'avant, hauteur
const BODY = {
  hook: [[0, 0, 0, 0], [0.22, 0.5, -0.06, 0], [0.45, -0.45, 0.28, -0.03], [0.56, -0.4, 0.3, -0.04], [0.76, 0.35, -0.16, 0], [1, 0, 0, 0]],
  roll: [[0, 0, 0, 0], [0.28, 0.25, -0.14, 0.01], [0.5, -0.2, 0.26, -0.02], [0.74, -0.25, 0.3, -0.03], [1, 0, 0, 0]],
  smash: [[0, 0, 0, 0], [0.16, 0, -0.3, 0.05], [0.29, 0, 0.55, -0.16], [0.62, 0, 0.46, -0.13], [1, 0, 0, 0]],
  spin: [[0, 0, 0, 0], [0.16, 0.4, 0.05, -0.02], [0.8, -5.9, 0.08, 0.02], [1, -6.2832, 0, 0]],
};

// ---------- Soins : t, bras droit (3), avant-bras droit (3), bras gauche (3), avant-bras gauche (3), tête (2), buste (2), bouche ----------
const R0 = [-0.25, -0.8, 0.4, 0.18, 0.3, 0.95], RM = [-0.2, -0.3, 0.9, 0.45, 0.85, 0.25], RB = [-0.24, -0.5, 0.78, 0.4, 0.62, 0.6], L0 = [0.22, -0.95, 0.15, 0.05, -0.85, 0.5], LC = [0.28, -0.72, 0.5, -0.4, 0.45, 0.8], UP = [-0.15, 0.55, 0.75, 0.05, 0.95, 0.25];
/** n bouchées : la main monte à la bouche, on croque, elle redescend un peu, on mâche. */
function bites(n, left = L0) {
  const K = [[0, ...R0, ...L0, 0, 0, 0, 0, 0]]; K.at = [];
  for (let i = 0; i < n; i++) { const a = 0.1 + i / n * 0.8, w = 0.8 / n; K.push([a + w * 0.3, ...RM, ...left, -0.08, 0, 0.06, 0, 0.95], [a + w * 0.45, ...RM, ...left, -0.02, 0, 0.09, 0, 0.1], [a + w * 0.72, ...RB, ...left, 0.05, 0.06 * (i % 2 ? 1 : -1), 0, 0, 0.45], [a + w * 0.95, ...RB, ...left, 0.02, 0, 0, 0, 0.05]); K.at.push(a + w * 0.4); }
  K.push([1, ...R0, ...L0, 0, 0, 0, 0, 0.2]); return K;
}
/** Paille : le gobelet reste sous le menton, joues creusées, n gorgées. */
function sips(n, up = 0.2) { const RS = [-0.2, -0.42, 0.85, 0.46, 0.66 + up * 0.2, 0.42], K = [[0, ...R0, ...L0, 0, 0, 0, 0, 0], [0.16, ...RS, ...LC, 0.14, 0, 0.05, 0, 0.35]]; K.at = []; for (let i = 0; i < n; i++) { const a = 0.18 + i / n * 0.66, w = 0.66 / n; K.push([a + w * 0.2, ...RS, ...LC, 0.17, 0, 0.07, 0, 0.32], [a + w * 0.8, ...RS, ...LC, 0.08, 0, 0.02, 0, 0.12]); K.at.push(a + w * 0.15); } K.push([0.9, ...RB, ...L0, -0.12, 0, -0.04, 0, 0.6], [1, ...R0, ...L0, 0, 0, 0, 0, 0.1]); return K; }
/** Bonbon lancé en l'air et rattrapé dans la bouche. */
const TOSS = Object.assign([[0, ...R0, ...L0, 0, 0, 0, 0, 0], [0.25, ...R0, ...L0, 0.1, 0, 0.05, 0, 0], [0.45, ...UP, ...L0, -0.4, 0, -0.1, 0, 0.7], [0.68, ...UP, ...L0, -0.5, 0, -0.12, 0, 1], [0.78, ...RB, ...L0, -0.2, 0, 0, 0, 0], [0.9, ...R0, ...L0, 0.05, 0.05, 0, 0, 0.45], [1, ...R0, ...L0, 0, 0, 0, 0, 0]], { at: [0.7] });
/** Porte-bonheur : levé bien haut, on l'embrasse, on le croque. */
const LUCK = Object.assign([[0, ...R0, ...L0, 0, 0, 0, 0, 0], [0.3, ...UP, ...L0, -0.3, 0, -0.08, 0, 0.5], [0.45, ...UP, ...L0, -0.32, 0.1, -0.08, 0, 0.6], [0.64, ...RM, ...L0, -0.05, 0, 0.05, 0, 0.9], [0.72, ...RM, ...L0, 0, 0, 0.08, 0, 0], [1, ...R0, ...L0, 0, 0, 0, 0, 0.3]], { at: [0.68] });
/** Ce qu'on fait de chaque soin. sound : bouchée ; crumbs : couleur des miettes ; eaten : part mangée à la fin. */
const SWEET_HEAL = {
  s1_gaufre: { K: bites(4), sound: "s1_crunch", crumbs: 0xe0a45a, eaten: 0.62 }, s1_sorbet: { K: bites(4, LC), sound: "s1_lick", crumbs: 0xff9ccd, eaten: 0.25 }, s1_guimauve: { K: bites(3), sound: "s1_munch", crumbs: 0xffffff, eaten: 0.55 },
  s1_granite: { K: sips(4), sound: "s1_slurp", crumbs: 0x76cfff, eaten: 0 }, s1_bubbletea: { K: sips(4, 0.6), sound: "s1_slurp", crumbs: 0xd9a273, eaten: 0 },
  s1_acidule: { K: TOSS, sound: "s1_candy", crumbs: 0xffdd45, eaten: 1, toss: true }, s1_chance: { K: LUCK, sound: "s1_candy", crumbs: 0xffc85d, eaten: 1 },
};
const buf = [], pose = { arms: { R: [new THREE.Vector3(), new THREE.Vector3()], L: [new THREE.Vector3(), new THREE.Vector3()] }, head: [0, 0], spine: [0, 0], mouth: 0, tilt: 0, pour: 0, twistL: 0, cap: 0, syr: 0, worn: 0 };
export const healK = (ch, elapsed = ch.healT) => clamp(elapsed / (ch.healDuration || S.def(ch.healing)?.heal?.time || 1.5));
function healPose(ch) {
  const v = keys(SWEET_HEAL[ch.healing].K, healK(ch), buf), A = pose.arms;
  A.R[0].set(v[0], v[1], v[2]).normalize(); A.R[1].set(v[3], v[4], v[5]).normalize(); A.L[0].set(v[6], v[7], v[8]).normalize(); A.L[1].set(v[9], v[10], v[11]).normalize();
  pose.head[0] = v[12]; pose.head[1] = v[13]; pose.spine[0] = v[14]; pose.spine[1] = v[15]; pose.mouth = v[16]; return pose;
}

const P = Character.prototype, base = { applyBones: P.applyBones, applyHold: P.applyHold, holdHealItem: P.holdHealItem, updateFace: P.updateFace };
P.sweetHeal = SWEET_HEAL; P.healK = function (t) { return healK(this, t); }; // lus par sweetFx.js (bruits et miettes)
const eating = ch => ch.healing && SWEET_HEAL[ch.healing] && ch.healW > 0.01 && !ch.ragdoll;
const swinging = ch => (ch.attackT >= 0 && ch.held?.visible && !ch.healing && !ch.ragdoll ? SWING[ch.attackAnim] : null);
const b4 = [], h6 = [];

P.updateFace = function (dt, expr) { if (eating(this) && !this.healPoseCur) this.healPoseCur = healPose(this); return base.updateFace.call(this, dt, expr); };
P.applyBones = function (p, w) {
  const id = this.attackAnim;
  if (this.attackT >= 0 && BODY[id] && !this.ragdoll && !this.overlay) {
    const t = clamp(this.attackT / this.attackDur), a = smooth(seg(t, 0, 0.25)), sw = smooth(seg(t, 0.25, 0.7)), f = smooth(seg(t, 0.7, 1)), v = keys(BODY[id], t, b4);
    // on retire la torsion « coup de batte » ajoutée par défaut, puis on met la nôtre
    this.pivot.rotation.y += v[0] - (0.55 * a - 1.05 * sw) * (1 - f); this.pivot.rotation.x += v[1] - 0.15 * sw * (1 - f); this.pivot.position.y += v[2];
  }
  if (!p && eating(this)) { p = healPose(this); w = this.healW; this.healPoseCur = p; }
  return base.applyBones.call(this, p, w);
};

const shR = new THREE.Vector3(), shL = new THREE.Vector3(), mid = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3(), gr = new THREE.Vector3(), gf = new THREE.Vector3(), gu = new THREE.Vector3(), gx = new THREE.Vector3(), at = new THREE.Vector3(), palm = new THREE.Vector3(), F = new THREE.Vector3(), Sd = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
const curls = { Right: null, Left: null };
const catchCurl = (sideName, _p, _f, _s, curl) => { curls[sideName] = curl; };
P.applyHold = function (b) {
  const K = swinging(this); if (!K || !b?.RightHand) return base.applyHold.call(this, b);
  // l'original cache, montre et anime les pièces ; on lui prend seulement la forme des doigts
  curls.Left = null; this.gripHand = catchCurl; try { base.applyHold.call(this, b); } finally { delete this.gripHand; }
  const it = this.held; if (!it?.visible) return;
  const [ox, oy, oz, pitch, yaw, roll] = keys(K, clamp(this.attackT / this.attackDur), h6);
  b.RightArm.getWorldPosition(shR); b.LeftArm.getWorldPosition(shL); mid.addVectors(shR, shL).multiplyScalar(0.5); right.subVectors(shR, shL).normalize();
  this.pivot.getWorldQuaternion(q1); up.set(0, 1, 0).applyQuaternion(q1); up.addScaledVector(right, -up.dot(right)).normalize(); fwd.crossVectors(up, right).normalize();
  gr.copy(right).applyAxisAngle(up, yaw); gf.copy(fwd).applyAxisAngle(up, yaw).applyAxisAngle(gr, pitch).normalize(); gu.crossVectors(gr, gf).normalize(); gr.crossVectors(gf, gu).normalize();
  at.copy(mid).addScaledVector(right, ox).addScaledVector(up, oy).addScaledVector(fwd, oz);
  M.makeBasis(gx.copy(gr).negate(), gu, gf); q2.setFromRotationMatrix(M);
  this.root.updateWorldMatrix(true, false); this.root.getWorldQuaternion(q1).invert(); it.quaternion.copy(q1).multiply(q2);
  if (roll) it.quaternion.multiply(q2.setFromAxisAngle(Z, roll)); // l'objet roule dans les mains, pas les mains
  it.position.copy(this.root.worldToLocal(palm.copy(at))); it.updateMatrixWorld(true);
  F.copy(gx).multiplyScalar(0.9).addScaledVector(gu, -0.35).normalize(); Sd.copy(gf).negate(); this.gripHand("Right", palm.copy(at), F, Sd, curls.Right, true);
  if (curls.Left) { F.copy(gx).multiplyScalar(-0.9).addScaledVector(gu, -0.3).normalize(); this.gripHand("Left", palm.copy(at).addScaledVector(gf, -0.1), F, Sd, curls.Left, false); }
};

const mouth = new THREE.Vector3(), hq = new THREE.Quaternion();
P.holdHealItem = function () {
  base.holdHealItem.call(this);
  const H = SWEET_HEAL[this.healing], it = this.healItems[this.healing]; if (!H || !it) return;
  const k = healK(this); let done = 0; for (const a of H.K.at) if (k > a) done += 1 / H.K.at.length;
  const liq = it.userData.liquid; if (liq) { let bu = 0; for (const a of H.K.at) bu += seg(k, a - 0.02, a + 0.07) / H.K.at.length; liq.userData.level = 1 - 0.96 * bu; } // une gorgée à la fois
  // l'objet reste droit dans le monde (un gobelet ne se renverse pas), légèrement penché vers la bouche
  this.root.getWorldQuaternion(hq).invert(); this.pivot.getWorldQuaternion(q2); it.quaternion.copy(hq).multiply(q2); it.rotateX(-0.22);
  if (H.eaten >= 1) { it.scale.setScalar(done >= 1 ? 0.0001 : 1); if (H.toss && k > 0.45 && this.bones.Head) { const f = seg(k, 0.45, 0.7), h = this.bones.Head; h.getWorldPosition(mouth); this.root.worldToLocal(mouth); it.position.lerp(mouth, f); it.position.y += Math.sin(f * Math.PI) * 0.3; it.rotateZ(k * 22); } }
  else it.scale.setScalar(1 - H.eaten * done);
};
