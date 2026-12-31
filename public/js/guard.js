// Garde-fou des mains : une main ou un avant-bras ne rentre jamais dans la tête (cheveux et chapeau compris), le buste,
// le bassin, la jupe ou les cuisses, et ne finit jamais entre les jambes.
//
//   guardHands(perso, "both" | "Left" | "Right", { follow })   à appeler quand la pose est finie, avant de coller les objets.
//
// Les volumes viennent des vraies formes de la tenue : pour chaque hauteur et chaque direction, le rayon du corps à cet
// endroit. Ils sont mesurés une seule fois par tenue, à la première utilisation, puis partagés. Une main trop enfoncée est
// ramenée à la surface par le plus court chemin et le coude se replie dans son plan ; une main bien placée ne bouge pas.
// Le décalage de l'image précédente sert de départ, puis s'efface en douceur : la main reste du même côté, sans saut.
import * as T from "three";
import { restPose, fingerNodes, boneName } from "./rig.js";

const NT = 32, DY = .03, TOL = .003, TURN = Math.PI * 2;
const TORSO = new Set(["Hips", "Spine", "Spine1", "Spine2", "Neck", "LeftShoulder", "RightShoulder"]);
const v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
const cache = new WeakMap();

// ---------- Mesure ----------
const makeGrid = (y0, y1, a, b) => {
  const rows = Math.max(2, Math.ceil((y1 - y0) / DY) + 1);
  return { y0, rows, R: new Float32Array(rows * NT), a, b, max: 0 };
};
/** Axe du volume à la hauteur y (droite entre deux articulations, prolongée sans dépasser). */
const axis = (G, y, out) => {
  const k = Math.max(0, Math.min(1, (y - G.a.y) / (G.b.y - G.a.y || 1)));
  out.x = G.a.x + (G.b.x - G.a.x) * k; out.z = G.a.z + (G.b.z - G.a.z) * k; return out;
};
function plot(G, x, y, z) {
  const j = Math.round((y - G.y0) / DY); if (j < 0 || j >= G.rows) return;
  axis(G, y, v3); const dx = x - v3.x, dz = z - v3.z, r = Math.hypot(dx, dz);
  const i = ((Math.round(Math.atan2(dx, dz) / TURN * NT) % NT) + NT) % NT, c = j * NT + i;
  if (r > G.R[c]) G.R[c] = r;
}
function finish(G) { // trous bouchés, pointes fines (oreilles, mèches, queue) retirées : elles ne sont pas un obstacle plein
  const { R, rows } = G, A = new Float32Array(NT), B = new Float32Array(NT);
  for (let j = 0; j < rows; j++) {
    let n = 0; for (let i = 0; i < NT; i++) if (R[j * NT + i] > 0) n++;
    if (n < NT * .45) { R.fill(0, j * NT, j * NT + NT); continue; }
    for (let i = 0; i < NT; i++) {
      let r = R[j * NT + i];
      if (!r) { let p = 1, q = 1; while (!R[j * NT + (i - p + NT) % NT]) p++; while (!R[j * NT + (i + q) % NT]) q++; r = (R[j * NT + (i - p + NT) % NT] * q + R[j * NT + (i + q) % NT] * p) / (p + q); }
      A[i] = r;
    }
    for (let i = 0; i < NT; i++) B[i] = Math.min(A[i], A[(i + 1) % NT]);
    for (let i = 0; i < NT; i++) { const r = Math.max(B[(i + NT - 1) % NT], B[i]); R[j * NT + i] = r; if (r > G.max) G.max = r; }
  }
  for (let j = 1; j < rows - 1; j++) if (!R[j * NT] && R[(j - 1) * NT] && R[(j + 1) * NT]) for (let i = 0; i < NT; i++) R[j * NT + i] = (R[(j - 1) * NT + i] + R[(j + 1) * NT + i]) / 2;
  return G;
}
const POINTS = [["Hand", 0], ["Hand", .55], ["HandIndex1", 0], ["HandMiddle1", 0], ["HandPinky1", 0], ["HandIndex2", 0], ["HandMiddle2", 0], ["HandPinky2", 0], ["HandThumb2", 0],
  ["HandThumb3", 1], ["HandIndex3", 1], ["HandMiddle3", 1], ["HandRing3", 1], ["HandPinky3", 1]];
/** Volumes du corps et grosseur des mains, lus sur les formes de la tenue. */
function measure(ch) {
  const bones = ch.bones, X = fingerNodes(bones), rest = restPose(X), at = n => new T.Vector3().setFromMatrixPosition(rest.get(n));
  const J = {}; for (const n of ["Hips", "Spine1", "Spine2", "Neck", "Head", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"]) J[n] = at(n);
  const parts = [], size = {};
  const head = [], torso = [], legs = { Left: [], Right: [] }, arms = {};
  for (const mesh of ch.model ? ch.model.meshes : ch.bodyMeshes) {
    const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, sk = mesh.skeleton; if (!si || !sk) continue;
    // os de chaque numéro (demi-plis ramenés à leur os, pièces mobiles à l'os qui les porte)
    const names = sk.bones.map((b, i) => { let o = i >= (sk.first ?? 1e9) ? sk.bones[sk.joints[i - sk.first].a] : b; while (o && !rest.has(boneName(o))) o = o.parent; return o ? boneName(o) : ""; });
    const mats = sk.bones.map((b, i) => { if (rest.has(boneName(b))) return new T.Matrix4().multiplyMatrices(rest.get(boneName(b)), sk.boneInverses[i]).multiply(mesh.bindMatrix); return null; });
    const P = new Float32Array(pos.count * 3), who = new Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let best = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k;
      const b = si.getComponent(i, best); who[i] = names[b]; v0.fromBufferAttribute(pos, i); if (mats[b]) v0.applyMatrix4(mats[b]); else who[i] = "";
      P[i * 3] = v0.x; P[i * 3 + 1] = v0.y; P[i * 3 + 2] = v0.z;
    }
    // Naissance de l'auriculaire et de l'index : comptée dans l'avant-bras, comme lors du réglage des poses.
    // La compter dans la paume change la grosseur du bras d'un rien, et des mains se posent ailleurs (jusqu'à 10 cm au salon).
    for (const i of g.userData.fore || []) who[i] = (who[i].startsWith("Left") ? "Left" : "Right") + "ForeArm";
    const ix = g.index, n = ix ? ix.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2, w = who[a];
      const list = w === "Head" ? head : TORSO.has(w) ? torso : w === "LeftUpLeg" ? legs.Left : w === "RightUpLeg" ? legs.Right : null;
      if (list) list.push([P, a * 3, b * 3, c * 3]);
    }
    for (let i = 0; i < pos.count; i++) { const w = who[i]; if (/Hand|ForeArm$/.test(w)) (arms[w] ||= []).push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
  }
  const build = (tris, a, b, lo = -9, hi = 9) => {
    let y0 = 9, y1 = -9; for (const [P, i, j, k] of tris) for (const q of [i, j, k]) { const y = P[q + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (y1 < y0) return null; y0 = Math.max(y0, lo); y1 = Math.min(y1, hi); const G = makeGrid(y0, y1 + DY, a, b);
    for (const [P, i, j, k] of tris) { // points répartis sur chaque triangle
      const l = Math.max(Math.hypot(P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]), Math.hypot(P[k] - P[i], P[k + 1] - P[i + 1], P[k + 2] - P[i + 2]), Math.hypot(P[k] - P[j], P[k + 1] - P[j + 1], P[k + 2] - P[j + 2]));
      const s = Math.min(12, Math.max(1, Math.ceil(l / .02)));
      for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) { const A = u / s, B = v / s, C = 1 - A - B; plot(G, P[i] * C + P[j] * A + P[k] * B, P[i + 1] * C + P[j + 1] * A + P[k + 1] * B, P[i + 2] * C + P[j + 2] * A + P[k + 2] * B); }
    }
    return finish(G);
  };
  const add = (bone, G, lo, hi, kind) => { if (G && G.max > 0) parts.push({ bone, G, lo, hi, kind, back: rest.get(bone).clone().invert() }); };
  const Gt = build(torso, new T.Vector3(0, J.Hips.y, J.Hips.z), new T.Vector3(0, J.Neck.y, J.Neck.z), J.LeftLeg.y - .1);
  add("Hips", Gt, -9, J.Spine1.y, "bassin"); add("Spine1", Gt, J.Spine1.y, J.Spine2.y, "buste"); add("Spine2", Gt, J.Spine2.y, 9, "buste");
  const hc = new T.Vector3(0, J.Head.y, J.Head.z + .015); add("Head", build(head, hc, hc, J.Head.y - .02), -9, 9, "tête");
  for (const s of ["Left", "Right"]) add(s + "UpLeg", build(legs[s], J[s + "UpLeg"], J[s + "Leg"], J[s + "Leg"].y, J[s + "UpLeg"].y + .02), J[s + "Leg"].y, J[s + "UpLeg"].y + .02, "cuisse");
  for (const h of ch.accessories || []) if (h.userData.at === "head") { // chapeau ou casque posé sur la tête (repère : os de la tête)
    const tris = []; h.updateMatrixWorld(true); const inv = h.matrixWorld.clone().invert();
    h.traverse(o => { const p = o.geometry?.attributes.position; if (!p || !o.isMesh) return; const M = inv.clone().multiply(o.matrixWorld), P = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v0.fromBufferAttribute(p, i).applyMatrix4(M).add(J.Head); v0.toArray(P, i * 3); }
      const ix = o.geometry.index, n = ix ? ix.count : p.count; for (let t = 0; t < n; t += 3) tris.push([P, (ix ? ix.getX(t) : t) * 3, (ix ? ix.getX(t + 1) : t + 1) * 3, (ix ? ix.getX(t + 2) : t + 2) * 3]); });
    if (tris.length) add("Head", build(tris, hc, hc, J.Head.y - .02), -9, 9, "tête");
  }
  // grosseur : demi-épaisseur de la paume, des doigts et de l'avant-bras
  const pick = (list, f, q) => { if (!list?.length) return 0; const d = []; for (let i = 0; i < list.length; i += 3) d.push(f(v0.fromArray(list, i))); d.sort((x, y) => x - y); return d[Math.floor((d.length - 1) * q)]; };
  const line = (A, B) => { const D = B.clone().sub(A), L = D.lengthSq() || 1; return p => { v1.copy(p).sub(A); return v1.addScaledVector(D, -Math.max(0, Math.min(1.3, v1.dot(D) / L))).length(); }; };
  for (const s of ["Left", "Right"]) {
    const W = at(s + "Hand"), I = at(s + "HandIndex1"), K = at(s + "HandPinky1"), N = at(s + "HandMiddle1").sub(W).cross(K.sub(I)).normalize();
    const palm = Math.min(.06, Math.max(.012, pick(arms[s + "Hand"], p => Math.abs(v1.copy(p).sub(W).dot(N)), .8) || .018));
    const fing = Math.min(.03, Math.max(.007, pick(arms[s + "HandMiddle2"] || arms[s + "HandMiddle1"], line(at(s + "HandMiddle2"), at(s + "HandMiddle3")), .8) || .009));
    size[s] = { palm, fing, arm: Math.min(.09, Math.max(.03, pick(arms[s + "ForeArm"], line(at(s + "ForeArm"), W), .7) || .04)) };
  }
  return { parts, size, J };
}

// ---------- Utilisation ----------
const nW = new T.Vector3(), nB = new T.Vector3(), nH = new T.Vector3(), nA = new T.Vector3(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Vector3(), W = new T.Vector3(), D = new T.Vector3(), H = new T.Vector3(), K = new T.Vector3(),
  LA = new T.Vector3(), LB = new T.Vector3(), LC = new T.Vector3(), LD = new T.Vector3(), Q = new T.Vector3(), F = new T.Vector3(), U = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
const frames = []; // matrices « corps au repos → monde » des volumes du personnage en cours
const legs = { on: false, len: 0, gap: 0, rA: 0 };

/** Enfoncement d'une boule (centre p, rayon r) dans un volume ; direction de sortie dans nW (monde). */
function depthIn(part, f, p, r) {
  const G = part.G; v0.copy(p).applyMatrix4(f.inv); const y = v0.y;
  if (y < part.lo || y >= part.hi) return -1;
  axis(G, y, v3); const x = v0.x - v3.x, z = v0.z - v3.z, rho = Math.max(.015, Math.hypot(x, z)); if (rho > G.max + r) return -1;
  const fy = (y - G.y0) / DY, j = Math.floor(fy); if (j < 0 || j >= G.rows - 1) return -1;
  const a = Math.atan2(x, z), ft = ((a / TURN * NT) % NT + NT) % NT, i = Math.floor(ft) % NT, i2 = (i + 1) % NT, u = ft - Math.floor(ft), w = fy - j, R = G.R;
  const A = R[j * NT + i], B = R[j * NT + i2], C = R[j * NT + NT + i], Y = R[j * NT + NT + i2]; if (A + B + C + Y <= .001) return -1;
  const lo = A + (B - A) * u, hi = C + (Y - C) * u, rad = lo + (hi - lo) * w;
  const gt = Math.max(-1, Math.min(1, ((B - A) * (1 - w) + (Y - C) * w) / (TURN / NT) / rho)), gy = Math.max(-2.5, Math.min(2.5, (hi - lo) / DY)), k = 1 / Math.sqrt(1 + gt * gt + gy * gy);
  const s = x / rho, c = z / rho; nW.set((s - c * gt) * k, -gy * k, (c + s * gt) * k).transformDirection(f.M);
  return (rad - rho) * k + r;
}
/** Vrai si p est entre les deux cuisses (serrées) : la main ressort devant ou derrière, jamais vers l'intérieur. */
function betweenLegs(p, r) {
  if (!legs.on) return -2;
  Q.subVectors(p, LA); const t = Q.dot(U) / legs.len; if (t < -.35 || t > 1) return -2;
  v1.copy(LA).addScaledVector(U, t * legs.len); v2.copy(LB).addScaledVector(U, t * legs.len);
  Q.lerpVectors(LA, LC, t); H.lerpVectors(LB, LD, t); v2.subVectors(H, Q); const g = v2.length(); if (g > legs.rA * 2 + .1) return -2;
  v2.divideScalar(g || 1); v1.subVectors(p, Q); const s = v1.dot(v2) / (g || 1); if (s <= 0 || s >= 1) return -2;
  K.crossVectors(U, v2).normalize(); if (K.dot(F) < 0) K.negate(); const off = v1.dot(K), side = off < -legs.rA * .55 ? -1 : 1;
  nW.copy(K).multiplyScalar(side); return legs.rA + r - side * off;
}
/** Volume le plus enfoncé pour une boule ; direction dans nB. */
let hitKind = "";
function deepest(V, p, r) {
  let d = -1; const b = betweenLegs(p, r); if (b > d) { d = b; nB.copy(nW); hitKind = "entre les jambes"; }
  for (let i = 0; i < V.parts.length; i++) { const part = V.parts[i]; if (b > -2 && part.kind === "cuisse") continue; const e = depthIn(part, frames[i], p, r); if (e > d) { d = e; nB.copy(nW); hitKind = part.kind; } }
  return d;
}
const worldQ = (o, q) => { o.matrixWorld.decompose(ps, q, sc); return q; };
/** Tourne un os pour amener la direction a → b vers a → c (monde). */
function swing(bone, a, b, c) {
  q0.setFromUnitVectors(v1.subVectors(b, a).normalize(), v2.subVectors(c, a).normalize()); worldQ(bone, q1).premultiply(q0);
  bone.quaternion.copy(worldQ(bone.parent, q0).invert().multiply(q1)); bone.updateMatrixWorld(true);
}
const spot = (X, side, [n, k], out) => { // point de contact sur la main
  const o = X[side + n]; if (!o) return null; out.setFromMatrixPosition(o.matrixWorld);
  if (k) { const c = n === "Hand" ? X[side + "HandMiddle1"] : X[side + n.slice(0, -1) + "4"] || o.children[0]; if (c) out.lerp(v1.setFromMatrixPosition(c.matrixWorld), n === "Hand" ? k : .85); }
  return out;
};
const FORE = [.32, .55, .8];
function prepare(ch) {
  const key = (ch.model ? ch.model.meshes : ch.bodyMeshes)[0]?.geometry, sub = ch.accessories?.length ? ch.skin : ""; if (!key) return null;
  let byAcc = cache.get(key); if (!byAcc) cache.set(key, byAcc = new Map());
  let V = byAcc.get(sub); if (!V) byAcc.set(sub, V = measure(ch));
  for (let i = 0; i < V.parts.length; i++) { const p = V.parts[i], f = frames[i] ||= { M: new T.Matrix4(), inv: new T.Matrix4() }; f.M.multiplyMatrices(ch.bones[p.bone].matrixWorld, p.back); f.inv.copy(f.M).invert(); }
  const iL = V.parts.findIndex(p => p.bone === "LeftUpLeg"), iR = V.parts.findIndex(p => p.bone === "RightUpLeg"); legs.on = iL >= 0 && iR >= 0;
  if (legs.on) {
    LA.copy(V.J.LeftUpLeg).applyMatrix4(frames[iL].M); LC.copy(V.J.LeftLeg).applyMatrix4(frames[iL].M); LB.copy(V.J.RightUpLeg).applyMatrix4(frames[iR].M); LD.copy(V.J.RightLeg).applyMatrix4(frames[iR].M);
    U.copy(LC).add(LD).sub(LA).sub(LB); legs.len = U.length() / 2 || 1; U.normalize(); F.set(0, 0, 1).transformDirection(frames[0].M); legs.rA = V.legR ??= Math.min(V.parts[iL].G.max, .13);
  }
  return V;
}
/** Mains et avant-bras hors du corps. follow : la main suit l'avant-bras (bras ballants) au lieu de garder son orientation. */
export function guardHands(ch, which = "both", follow = false, dt = 1 / 60) {
  const b = ch.bones; if (!b?.LeftHandMiddle1 || !b.Head) return 0;
  if (!b.Neck) return 0; b.Hips.updateWorldMatrix(true, false); b.Hips.updateMatrixWorld(false);
  const V = prepare(ch); if (!V) return 0; const X = fingerNodes(b); let moved = 0;
  const salon = ch.isLobbyModel && !ch.overlay && !ch.healing && ch.state === "idle", tol = salon ? .0006 : TOL;
  const blend = salon ? 1 - Math.exp(-26 * dt) : 1;
  const mem = ch.handGuard ||= { Left: { w: new T.Vector3(), e: new T.Vector3(), on: false }, Right: { w: new T.Vector3(), e: new T.Vector3(), on: false } }, fade = Math.exp(-dt * (salon ? 3 : 9)); worldQ(ch.root, qR);
  for (const side of ["Left", "Right"]) {
    if (which !== "both" && which !== side) continue;
    const up = b[side + "Arm"], el = b[side + "ForeArm"], hand = b[side + "Hand"], Z = V.size[side], keep = worldQ(hand, q3);
    S.setFromMatrixPosition(up.matrixWorld); E.setFromMatrixPosition(el.matrixWorld); W.setFromMatrixPosition(hand.matrixWorld); const L1 = S.distanceTo(E), L2 = E.distanceTo(W), M = mem[side]; W0.copy(W); E0.copy(E);
    for (let it = M.on ? -1 : 0; it < 12; it++) {
      let dh = 0, da = 0;
      if (it < 0) { K.copy(M.w).multiplyScalar(fade).applyQuaternion(qR).add(W); H.copy(M.e).multiplyScalar(fade).applyQuaternion(qR).add(E).sub(S); }
      else {
      for (let i = 0; i < POINTS.length; i++) { if (!spot(X, side, POINTS[i], P)) continue; const d = deepest(V, P, i < 5 ? Z.palm : Z.fing); if (d > dh) { dh = d; nH.copy(nB); } }
      for (const t of FORE) { const d = deepest(V, P.lerpVectors(E, W, t), Z.arm * (1 - .25 * t)); if (d > da) { da = d; nA.copy(nB); } }
      if (dh <= tol && da <= tol) break;
      K.copy(W); H.subVectors(E, S); if (dh > tol) K.addScaledVector(nH, dh);
      if (da > tol) { const g = 1 + it * .2; H.addScaledVector(nA, da * 2.4 * g); K.addScaledVector(nA, da * (dh > tol ? .35 : .7) * g); }
      moved = Math.max(moved, dh, da);
      }
      D.subVectors(K, S); const d = Math.max(Math.abs(L1 - L2) + .03, Math.min(D.length(), (L1 + L2) * .998)); D.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); H.addScaledVector(D, -H.dot(D)); if (H.lengthSq() < 1e-7) H.copy(nA).addScaledVector(D, -nA.dot(D)); H.normalize();
      LQ.copy(S).addScaledVector(D, a).addScaledVector(H, h); LW.copy(S).addScaledVector(D, d);
      swing(up, S, E, LQ); E.setFromMatrixPosition(el.matrixWorld); W.setFromMatrixPosition(hand.matrixWorld); swing(el, E, W, LW); W.setFromMatrixPosition(hand.matrixWorld);
      if (!follow) { hand.quaternion.copy(worldQ(el, q2).invert().multiply(keep)); hand.updateMatrixWorld(true); }
    }
    qI.copy(qR).invert(); M.w.subVectors(W, W0).applyQuaternion(qI); E.setFromMatrixPosition(el.matrixWorld); M.e.subVectors(E, E0).applyQuaternion(qI); M.on = M.w.lengthSq() + M.e.lengthSq() > (salon ? 1e-7 : 4e-6);
    // Deux passes amortissent les changements de normale au contact d'une couture.
    // On conserve les corrections physiques ci-dessus, sans les réalimenter avec le lissage.
    if (salon) {
      const s = M.smooth;
      if (!s) M.smooth = [up.quaternion.clone(), el.quaternion.clone(), hand.quaternion.clone(), up.quaternion.clone(), el.quaternion.clone(), hand.quaternion.clone()];
      else {
        up.quaternion.copy(s[3].slerp(s[0].slerp(up.quaternion, blend), blend));
        el.quaternion.copy(s[4].slerp(s[1].slerp(el.quaternion, blend), blend));
        hand.quaternion.copy(s[5].slerp(s[2].slerp(hand.quaternion, blend), blend));
        up.updateMatrixWorld(true);
      }
    } else M.smooth = null;
  }
  return moved;
}
const LQ = new T.Vector3(), LW = new T.Vector3(), W0 = new T.Vector3(), E0 = new T.Vector3(), qR = new T.Quaternion(), qI = new T.Quaternion();
/** Contrôle : enfoncements restants (mètres) des mains et avant-bras, sans rien corriger. Sert au test des tenues. */
export function handHits(ch, min = .01) {
  const b = ch.bones, V = (b.Hips.updateWorldMatrix(true, true), prepare(ch)), X = fingerNodes(b), out = [];
  for (const side of ["Left", "Right"]) {
    const Z = V.size[side]; E.setFromMatrixPosition(b[side + "ForeArm"].matrixWorld); W.setFromMatrixPosition(b[side + "Hand"].matrixWorld);
    for (const pt of POINTS) { if (!spot(X, side, pt, P)) continue; const d = deepest(V, P, pt[0].length < 11 && !/[23]/.test(pt[0]) ? Z.palm : Z.fing); if (d > min) out.push({ side, at: pt[0], in: hitKind, d }); }
    for (const t of FORE) { const d = deepest(V, P.lerpVectors(E, W, t), Z.arm * (1 - .25 * t)); if (d > min) out.push({ side, at: "avant-bras " + t, in: hitKind, d }); }
  }
  return out.sort((x, y) => y.d - x.d);
}
