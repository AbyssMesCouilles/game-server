// Rechargements : la pièce qui sort de l'arme, celle que la main apporte et le moment exact de chaque geste.
// Le vieux chargeur glisse hors de son logement et tombe (objetsJetes.js) ; le neuf arrive dans la main gauche, s'aligne, puis rentre.
import * as THREE from "three";
import { jette, douilles, mesure, volute } from "./objetsJetes.js";
import { fuse } from "./surface.js";

const E = t => t * t * (3 - 2 * t), SEG = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export const cloche = (k, a, l) => Math.exp(-(((k - a) / l) ** 2));
// lache : le vieux chargeur se décroche ; sorti : il tombe ; prise : la main attrape le neuf ; aligne : il est face au logement ;
// fond : il claque en place ; fin : l'arme revient. Calé sur les bruits de audio.js (« reload »).
export const TEMPS = {
  mag: { lache: 0.1, sorti: 0.18, prise: 0.37, aligne: 0.53, fond: 0.6, fin: 0.66 },
  cylinder: { lache: 0.08, sorti: 0.2, prise: 0.34, aligne: 0.52, fond: 0.72, fin: 0.84 },
  single: { lache: 0.1, sorti: 0.16, prise: 0.24, aligne: 0.38, fond: 0.47, fin: 0.8 },
  rocket: { lache: 0, sorti: 0, prise: 0.25, aligne: 0.42, fond: 0.76, fin: 0.82 },
};
// ---------- Pompe ----------
/** Armes réarmées à la main après chaque tir. */
export const POMPES = new Set(["shotgun", "tacshotgun", "dragon", "s1_macaron", "elephant"]);
/** Un tir de ces armes ne lâche pas de douille tout de suite : elle sort quand on pompe, qu'on ouvre l'arme ou qu'on vide le barillet. */
export const garde = kind => POMPES.has(kind) || OUVRE.has(kind) || TARDIVES.has(kind);
const TARDIVES = new Set(["revolver", "nanmidas", "sniper_tac", "sniper_heavy", "musket"]);
/** Temps du geste (k de 0 à 1) : la main tire, la cartouche saute, la main repousse. */
export const POMPE = { tire: 0.13, recule: 0.39, saute: 0.36, pousse: 0.5, avance: 0.73 };
/** Durée du geste complet (s), toujours finie avant le tir suivant. */
export const dureePompe = cd => Math.min(0.62, (cd || 800) * 0.0009);
/** Position de la pompe : 0 devant, 1 tout au fond. Départ vif, arrêt net sur la butée. */
export function coursePompe(k) { return k < POMPE.recule ? SEG(k, POMPE.tire, POMPE.recule) ** 1.7 : 1 - SEG(k, POMPE.pousse, POMPE.avance) ** 1.5; }
let HULL = null;
/** La cartouche tirée saute par la fenêtre d'éjection, à droite de l'arme, avec un filet de fumée. */
function ejecte(it) {
  const m = stock(), doux = it.userData.kind === "s1_macaron"; HULL ||= [m.rouge, m.rose].map(c => { const o = new THREE.Group(); o.add(mesh(GEO.etui, c), mesh(GEO.culot, m.laiton)); fuse(o); return o; }); const H = HULL[+doux];
  const ud = it.userData; it.updateWorldMatrix(true, false); it.getWorldQuaternion(Q);
  const b = ud.bolt ? ud.bolt.userData.home : null; H.position.copy(it.localToWorld(A.set(-0.036, b ? b.y + 0.004 : 0.07, b ? b.z - 0.01 : 0.07))); H.quaternion.copy(Q); H.updateMatrixWorld(true);
  jette(H, V.set(-1.75 - Math.random() * 0.5, 1.55 + Math.random() * 0.4, -0.35 - Math.random() * 0.3).applyQuaternion(Q), 17, "cartouche"); volute(A);
}
/** Pompe et culasse : elles coulissent ensemble. Coupée en plein geste (rechargement), la pompe revient devant en douceur. */
export function animePompe(it, rl) {
  const ud = it.userData, pompe = ud.pump, t = performance.now(); let c = 0;
  if (rl?.mode === "pump") { c = coursePompe(rl.k); if (rl.k < POMPE.tire) ud.sautee = false; else if (rl.vide && !ud.sautee && rl.k >= POMPE.saute) { ud.sautee = true; ejecte(it); } }
  else { ud.sautee = false; if (rl && ud.course > 0) c = Math.max(0, ud.course - (t - ud.courseT) / 130); }
  ud.course = c; ud.courseT = t;
  const h = pompe.userData.home; pompe.position.set(h.x, h.y, h.z - 0.085 * c); return c;
}

/** À quel point l'arme est tournée vers la main gauche (0 normale, 1 prête à recharger). */
export function bascule(mode, k) { const T = TEMPS[mode] || TEMPS.mag; return E(SEG(k, 0.02, 0.13)) * (1 - E(SEG(k, T.fin, Math.min(1, T.fin + 0.14)))); }

const OUVRE = new Set(["doublebarrel", "sawedoff", "derringer", "elephant"]), SANS_BALLE = new Set(["charge", "flamethrower", "ricochet", "pulse", "railgun", "ducks", "snowball"]);
const ROUGE = new Set(["shotgun", "tacshotgun", "dragon", "doublebarrel", "sawedoff", "drumshot", "autoshotgun"]);
let M = null, GEO = null;
function stock() {
  M ||= { acier: new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.45, metalness: 0.7 }), laiton: new THREE.MeshStandardMaterial({ color: 0xd2a142, roughness: 0.3, metalness: 0.9 }), rouge: new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.55 }), rose: new THREE.MeshStandardMaterial({ color: 0xff7fb6, roughness: 0.45 }), vert: new THREE.MeshStandardMaterial({ color: 0x5b6b3a, roughness: 0.5, metalness: 0.3 }) };
  GEO ||= { disque: new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14).rotateX(Math.PI / 2), corps: new THREE.BoxGeometry(0.022, 0.1, 0.034).translate(0, 0.055, 0), balle: new THREE.CapsuleGeometry(0.0055, 0.014, 3, 8).rotateX(Math.PI / 2), culot: new THREE.CylinderGeometry(0.0112, 0.0112, 0.014, 12).rotateX(Math.PI / 2).translate(0, 0, -0.026), etui: new THREE.CylinderGeometry(0.0105, 0.0105, 0.046, 12).rotateX(Math.PI / 2), longue: new THREE.CylinderGeometry(0.003, 0.0065, 0.07, 10).rotateX(Math.PI / 2), grosse: new THREE.CapsuleGeometry(0.02, 0.05, 4, 12).rotateX(Math.PI / 2) };
  return M;
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
/** Cartouche tenue entre les doigts quand l'arme n'a pas de chargeur à montrer. */
function cartouche(kind) {
  const m = stock(), o = new THREE.Group();
  if (kind === "grenadelauncher") o.add(mesh(GEO.grosse, m.vert));
  else if (ROUGE.has(kind)) o.add(mesh(GEO.etui, m.rouge), mesh(GEO.culot, m.laiton));
  else o.add(mesh(GEO.longue, m.laiton));
  return o;
}
/** Chargeur rapide de barillet : six balles en couronne. */
function couronne() { const m = stock(), o = new THREE.Group(); for (let i = 0; i < 6; i++) { const b = mesh(GEO.balle, m.laiton), a = i * Math.PI / 3; b.position.set(Math.cos(a) * 0.013, Math.sin(a) * 0.013, 0.008); o.add(b); } const d = mesh(GEO.disque, m.acier); d.position.z = -0.012; o.add(d); return o; }

/** Ce que cette arme échange : { type, src, dir, len, prise, pos, rot, neuf, vide }. Calculé une fois par modèle tenu. */
export function piece(it, mode) {
  const ud = it.userData, cle = mode === "pump" ? "shell" : mode; if (ud.piece?.cle === cle) return ud.piece;
  const kind = ud.kind, half = new THREE.Vector3(), centre = new THREE.Vector3(), p = { cle, type: "main", src: null, dir: new THREE.Vector3(0, 1, 0), len: 0.07, prise: new THREE.Vector3(), pos: new THREE.Vector3(), rot: new THREE.Quaternion(), ech: new THREE.Vector3(1, 1, 1), neuf: null, vide: null };
  if (mode === "cylinder" && ud.mag) { p.type = "barillet"; p.src = ud.mag; p.pos.copy(ud.mag.userData.home).add(new THREE.Vector3(0.036, -0.006, 0)); p.dir.set(0, 0, -1); p.neuf = couronne(); }
  else if (mode === "mag" && ud.mag) {
    const s = ud.mag; p.ou = new THREE.Vector3(); p.va = new THREE.Vector3(); p.type = "chargeur"; p.src = s; p.pos.copy(s.userData.home); p.rot.copy(s.quaternion); p.ech.copy(s.scale);
    const visible = s.visible; s.visible = true; mesure(s, half, centre); s.visible = visible;
    const haut = p.pos.y + centre.y * s.scale.y > 0.07, court = half.y < 0.02, sens = haut ? 1 : -1;
    p.dir.set(0, sens, 0).applyQuaternion(s.quaternion); p.len = court ? 0.1 : Math.min(0.17, half.y * 2 * s.scale.y + 0.01);
    p.prise.copy(centre); p.prise.y += sens * half.y * (court ? 0 : 0.45);
    const fait = plein => { const o = new THREE.Group(), c = s.clone(); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.setScalar(1); c.visible = true; o.add(c); if (court) o.add(mesh(GEO.corps, M.acier));
      if (plein && !haut && !SANS_BALLE.has(kind) && !/^s1_/.test(kind)) { const b = mesh(GEO.balle, M.laiton); b.position.set(centre.x, court ? 0.107 : centre.y + half.y + 0.003, centre.z); o.add(b); } return o; };
    stock(); p.neuf = fait(true); p.vide = fait(false);
  } else if (ud.payload && mode !== "shell") { const s = ud.payload; p.type = "munition"; p.src = s; p.pos.copy(s.userData.home); p.rot.copy(s.quaternion); p.ech.copy(s.scale); p.dir.set(0, 0, 1); p.len = mode === "rocket" ? 0.22 : 0.12; const vu = s.visible; s.visible = true; mesure(s, half, p.prise); s.visible = vu; p.neuf = s.clone(); p.neuf.position.set(0, 0, 0); p.neuf.quaternion.identity(); p.neuf.scale.setScalar(1); p.neuf.visible = true; }
  else if (mode === "shell" || mode === "single" || OUVRE.has(kind)) { p.type = "cartouche"; if (ud.port) p.pos.copy(ud.port); else p.pos.set(0, 0.055, 0.11); if (mode === "shell") p.dir.set(0, -1, -0.4).normalize(); if (kind !== "slingshot" && !/^s1_/.test(kind)) p.neuf = cartouche(kind); }
  else p.pos.set(0, -0.06, 0.11);
  return (ud.piece = p);
}

const PAUME = new THREE.Vector3(), SORTIE = new THREE.Vector3(), PORT = new THREE.Vector3(), DIR = new THREE.Vector3();
const A = new THREE.Vector3(), B = new THREE.Vector3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), MX = new THREE.Matrix4(), ML = new THREE.Matrix4();
/** Pièces mobiles pendant l'échange (et remise en place le reste du temps). */
export function animePiece(it, rl, seconde) {
  const ud = it.userData, mag = ud.mag, mode = rl?.mode; if (!mag) { if (!rl) ud.jete = false; else if (mode === "mag" && !ud.jete && rl.k >= 0.1 && OUVRE.has(ud.kind) && !POMPES.has(ud.kind)) { ud.jete = true; it.updateMatrixWorld(true); douilles(it.localToWorld(A.copy(piece(it, mode).pos)), 2); } return; }
  const h = mag.userData.home; mag.position.copy(h); mag.visible = true;
  if (!rl || (mode !== "mag" && mode !== "cylinder")) { ud.jete = false; ud.suivi = 0; return; }
  const k = rl.k, T = TEMPS[mode], p = piece(it, mode);
  if (mode === "cylinder") { // le barillet bascule sur le côté, se vide, puis reprend sa place
    const o = E(SEG(k, 0.06, 0.15)) * (1 - E(SEG(k, 0.8, 0.88))); mag.position.set(h.x + 0.036 * o, h.y - 0.006 * o, h.z);
    if (k > T.sorti && !ud.jete) { ud.jete = true; it.updateMatrixWorld(true); douilles(mag.getWorldPosition(A), 6); } return;
  }
  if (!ud.jete) {
    // Vitesse de l'arme jusqu'au lâcher uniquement.
    const t = performance.now(), dt = ud.suivi ? (t - ud.suivi) / 1000 : 1;
    it.updateWorldMatrix(true, false);
    A.setFromMatrixPosition(it.matrixWorld);
    if (dt > 0 && dt < 0.2) p.va.lerp(V.copy(A).sub(p.ou).divideScalar(dt).clampLength(0, 9), 1 - Math.exp(-dt * 25));
    else if (dt >= 0.2) p.va.set(0, 0, 0);
    p.ou.copy(A); ud.suivi = t;
    if (k < T.sorti) {
      mag.position.addScaledVector(p.dir, p.len * 0.75 * SEG(k, T.lache, T.sorti) ** 2);
      return;
    }
    ud.jete = true;
    MX.compose(A.copy(h).addScaledVector(p.dir, p.len * 0.75), p.rot, p.ech).premultiply(it.matrixWorld);
    MX.decompose(p.vide.position, p.vide.quaternion, p.vide.scale);
    V.copy(p.dir).applyQuaternion(it.getWorldQuaternion(Q)).multiplyScalar(0.55).add(p.va);
    if (p.dir.y > 0) V.add(B.set(1.1, 0, 0).applyQuaternion(Q));
    jette(p.vide, V, 5, /^s1_|snowball|ducks/.test(ud.kind) ? "plastique" : "metal");
  }
  mag.visible = k >= T.fond || (!!seconde && k > T.aligne);
  if (seconde && k > T.aligne && k < T.fond) mag.position.addScaledVector(p.dir, p.len * (1 - E(SEG(k, T.aligne, T.fond))));
}

/** Trajet de la main gauche, et pièce neuve qu'elle tient. hand : objet montré dans la main. Renvoie le point de la paume (monde). */
export function mainGauche(c, it, rl, { rest, poche, poignee }) {
  const k = rl.k, mode = TEMPS[rl.mode] ? rl.mode : "mag", T = TEMPS[mode], p = piece(it, mode), base = it.matrixWorld;
  const off = k < T.aligne ? p.len : p.len * (1 - E(SEG(k, T.aligne, T.fond)));
  MX.compose(A.copy(p.pos).addScaledVector(p.dir, off), p.rot, p.ech).premultiply(base); const paume = PAUME.copy(p.prise).applyMatrix4(MX);
  let out;
  if (k < T.prise) out = SORTIE.copy(rest).lerp(poche, E(SEG(k, Math.min(0.04, T.prise * 0.2), T.prise - 0.03)));
  else if (k < T.aligne) { const u = E(SEG(k, T.prise, T.aligne)); out = SORTIE.copy(poche).lerp(paume, u); out.addScaledVector(A.copy(p.dir).applyQuaternion(it.getWorldQuaternion(Q)), 0.05 * Math.sin(Math.PI * u)); }
  else if (k < T.fond + 0.03) out = paume;
  else if (mode === "mag") { const u = E(SEG(k, T.fond + 0.03, 0.79)); out = paume.lerp(poignee, u); A.set(0, 0, -0.075 * E(SEG(k, 0.8, 0.85)) * (1 - E(SEG(k, 0.87, 0.9)))).applyQuaternion(it.getWorldQuaternion(Q)); out.add(A); if (k > 0.89) out.lerp(rest, E(SEG(k, 0.89, 1))); }
  else if (mode === "cylinder" && k < 0.9) { MX.compose(A.copy(p.src ? p.src.position : p.pos).add(B.set(0.02, 0, 0)), Q.identity(), S.set(1, 1, 1)).premultiply(base); out = paume.lerp(A.setFromMatrixPosition(MX), E(SEG(k, T.fond + 0.03, 0.8))); }
  else { if (mode === "cylinder") paume.copy(it.localToWorld(A.copy(p.src ? p.src.userData.home : p.pos).add(B.set(0.02, 0, 0)))); out = paume.lerp(rest, E(SEG(k, mode === "cylinder" ? 0.9 : T.fond + 0.03, mode === "cylinder" ? 1 : Math.min(1, T.fond + 0.2)))); }
  const montre = !!p.neuf && k > T.prise - 0.02 && k < T.fond; tient(c, montre ? p : null);
  if (montre) { // dans la main, le chargeur est penché ; il se redresse en arrivant face au logement
    const u = E(SEG(k, T.prise, T.aligne)); it.getWorldQuaternion(Q).multiply(p.rot); Q2.setFromAxisAngle(A.set(0.6, 0, 0.8), 0.75 * (1 - u)); Q.multiply(Q2);
    pose(c, p, out, Q);
  }
  return out;
}
/** Cartouche par cartouche : la main fait la navette, la cartouche disparaît dans l'arme. */
export function navette(c, it, rl, poche) {
  const p = piece(it, "shell"), ph = rl.phase, port = it.localToWorld(PORT.copy(p.pos)), dir = DIR.copy(p.dir).applyQuaternion(it.getWorldQuaternion(Q)); let out;
  if (ph < 0.42) out = SORTIE.copy(poche).lerp(port.addScaledVector(dir, 0.055), E(ph / 0.42)); else if (ph < 0.6) out = port.addScaledVector(dir, 0.055 * (1 - E(SEG(ph, 0.42, 0.58)))); else out = port.lerp(poche, E(SEG(ph, 0.6, 1)));
  const montre = !!p.neuf && ph < 0.56; tient(c, montre ? p : null); if (montre) pose(c, p, V.copy(out).addScaledVector(dir, -0.028), it.getWorldQuaternion(Q)); return out;
}
function pose(c, p, paume, rot) {
  const o = c.handMag; c.root.updateWorldMatrix(true, false); S.setFromMatrixScale(c.root.matrixWorld); ML.compose(A.copy(p.prise).multiply(p.ech).applyQuaternion(rot).multiplyScalar(-S.x).add(paume), rot, V.copy(p.ech).multiply(S));
  MX.copy(c.root.matrixWorld).invert().multiply(ML); MX.decompose(o.position, o.quaternion, o.scale);
}
/** Montre la pièce neuve dans la main (ou rien). */
export function tient(c, p) {
  const o = p?.neuf || null; if (c.handMag !== o) { c.handMag?.removeFromParent(); c.handMag = o; if (o) c.root.add(o); } if (o) o.visible = true;
}
