// Personnage humain semi-réaliste (modèle "Soldier" des exemples three.js, animé).
// Par-dessus les animations du modèle, des poses procédurales ajoutent : emotes, escalade, coups, accroupi
// (IK des jambes : les pieds restent au sol), glissade, soin, pistolet en main, inclinaisons, ragdoll.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const MODEL_URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb";
const HIP = 0.95; // hauteur du centre du corps (pivot de rotation)
let template = null;

export async function loadCharacterAssets(onProgress) {
  try {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL, e => e.total && onProgress?.(e.loaded / e.total));
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    template = { scene: gltf.scene, clips: gltf.animations };
  } catch (e) {
    console.warn("Modèle non chargé, personnage de secours utilisé.", e);
    template = null;
  }
}

// ---------- Skins : variantes de couleur / matière du modèle ----------
export const SKINS = [
  { id: "default", name: "Défaut", rar: "#8b95a3", color: 0xffffff },
  { id: "urban", name: "Urbain", rar: "#46b6ff", color: 0x6f7986, roughness: 0.9 },
  { id: "desert", name: "Désert", rar: "#46b6ff", color: 0xe3c48f },
  { id: "arctic", name: "Arctique", rar: "#a26bff", color: 0xf4f8ff, emissive: 0x1a2430 },
  { id: "neon", name: "Néon", rar: "#a26bff", color: 0x5ff2ff, emissive: 0x06505c },
  { id: "gold", name: "Doré", rar: "#ffb020", color: 0xffcc55, metalness: 0.9, roughness: 0.28 },
];
const SKIN_BY_ID = Object.fromEntries(SKINS.map(s => [s.id, s]));

export const EMOTES = [
  { id: "wave", label: "Coucou", icon: "👋", dur: 2.4 },
  { id: "dance", label: "Danse", icon: "🕺", dur: 4.8 },
  { id: "salute", label: "Salut", icon: "🫡", dur: 2.2 },
  { id: "clap", label: "Bravo", icon: "👏", dur: 2.4 },
  { id: "shrug", label: "Bof", icon: "🤷", dur: 1.8 },
  { id: "victory", label: "Victoire", icon: "🙌", dur: 2.6 },
  { id: "disco", label: "Disco", icon: "🪩", dur: 8, music: true },
  { id: "robot", label: "Robot", icon: "🤖", dur: 8, music: true },
];
const EMOTE_DUR = Object.fromEntries(EMOTES.map(e => [e.id, e.dur]));
const MOVING = new Set(["walk", "run", "sprint", "jump", "fall", "climb", "crouchwalk", "slide"]);

// Directions dans l'espace du personnage : il regarde vers +Z, sa droite est -X.
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

function emotePose(id, t) {
  const s = Math.sin, c = Math.cos;
  switch (id) {
    case "wave": return { arms: { R: [V(-0.55, 0.8, 0.15), V(-0.15 + 0.45 * s(t * 11), 1, 0.25)] } };
    case "salute": return { arms: { R: [V(-0.85, 0.1, 0.5), V(0.75, 0.55, 0.25)] } };
    case "clap": { const k = 0.5 + 0.5 * s(t * 14); return { arms: {
      R: [V(-0.3, -0.35, 0.9), V(0.35 + 0.5 * k, 0.25, 0.8)], L: [V(0.3, -0.35, 0.9), V(-0.35 - 0.5 * k, 0.25, 0.8)] } }; }
    case "shrug": return { arms: { R: [V(-0.35, -0.9, 0.15), V(-0.75, 0.15, 0.65)], L: [V(0.35, -0.9, 0.15), V(0.75, 0.15, 0.65)] } };
    case "victory": { const p = 0.15 * s(t * 8); return { arms: { R: [V(-0.5, 0.9, 0.1), V(-0.3, 1, p)], L: [V(0.5, 0.9, 0.1), V(0.3, 1, -p)] }, bob: 0.06 * Math.abs(s(t * 8)) }; }
    case "dance": { const b = t * 7.2; return {
      arms: { R: [V(-0.7, 0.35 * s(b), 0.6 * c(b)), V(-0.1, 0.9 * s(b + 1), 0.6)], L: [V(0.7, -0.35 * s(b), -0.6 * c(b) + 0.4), V(0.1, -0.9 * s(b + 1), 0.6)] },
      legs: { R: [V(-0.15, -1, 0.35 * Math.max(0, s(b))), V(0, -1, -0.2)], L: [V(0.15, -1, 0.35 * Math.max(0, -s(b))), V(0, -1, -0.2)] },
      bob: 0.05 * Math.abs(s(b)), sway: 0.35 * s(b * 0.5) }; }
    case "disco": { // bras pointé vers le ciel puis vers le sol, en rythme (120 BPM)
      const beat = t * 2, ph = Math.floor(beat) % 2, k = Math.sin((beat % 1) * Math.PI);
      const up = ph === 0 ? V(-0.55, 0.85, 0.25) : V(0.35, -0.75, 0.5);
      return { arms: { R: [up, up], L: [V(0.45, -0.7, 0.3), V(-0.2, 0.3, 0.9)] },
        legs: { R: [V(-0.2, -1, 0.15 * k), V(0, -1, -0.1)], L: [V(0.2, -1, 0.15 * (1 - k)), V(0, -1, -0.1)] },
        bob: 0.06 * k, sway: (ph ? 0.3 : -0.3) * k }; }
    case "robot": { // mouvements saccadés (le temps avance par crans)
      const q = Math.floor(t * 4) / 4, a = Math.floor(q * 2) % 4;
      const poses = [[V(-0.9, 0, 0.3), V(-0.1, 0, 1)], [V(-0.9, 0, 0.3), V(-0.2, 1, 0.1)], [V(-0.3, -0.9, 0.3), V(0, -0.2, 1)], [V(-0.9, 0.1, 0.2), V(-0.3, -1, 0.1)]];
      const P = poses[a], Q = poses[(a + 2) % 4];
      return { arms: { R: P, L: [V(-Q[0].x, Q[0].y, Q[0].z), V(-Q[1].x, Q[1].y, Q[1].z)] }, sway: [0, 0.4, 0, -0.4][a], bob: a % 2 ? 0.03 : 0 }; }
  }
  return null;
}
function climbPose(t) {
  const a = Math.sin(t * 9), b = Math.sin(t * 9 + Math.PI);
  return {
    arms: { R: [V(-0.3, 0.85 + 0.15 * a, 0.45), V(-0.1, 1, 0.3)], L: [V(0.3, 0.85 + 0.15 * b, 0.45), V(0.1, 1, 0.3)] },
    legs: { R: [V(-0.1, -0.6 + 0.3 * a, 0.75), V(0, -1, -0.15)], L: [V(0.1, -0.6 + 0.3 * b, 0.75), V(0, -1, -0.15)] },
  };
}
const JUMP_POSE = { legs: { R: [V(-0.1, -0.55, 0.8), V(0, -1, -0.45)], L: [V(0.1, -0.85, 0.35), V(0, -1, -0.6)] }, arms: { R: [V(-0.55, -0.35, 0.5)], L: [V(0.55, -0.1, 0.4)] } };
function fallPose(t) {
  const w = Math.sin(t * 10) * 0.25;
  return { legs: { R: [V(-0.15, -0.9, 0.3), V(0, -1, -0.25)], L: [V(0.15, -0.95, 0.1), V(0, -1, -0.15)] },
           arms: { R: [V(-0.8, 0.35 + w, 0.2)], L: [V(0.8, 0.35 - w, 0.2)] } };
}
function _unusedRagdollPose(t, energy, seed) {
  const f = (o) => Math.sin(t * (9 + seed * 3) + o) * energy;
  return {
    arms: { R: [V(-0.9, 0.2 + f(0), 0.3 + f(1)), V(-0.6, 0.4 + f(2), 0.4)], L: [V(0.9, 0.1 + f(3), 0.2 - f(1)), V(0.6, 0.5 - f(2), 0.3)] },
    legs: { R: [V(-0.35, -0.9, 0.15 + f(4)), V(-0.1, -1, -0.2 + f(5) * 0.5)], L: [V(0.4, -0.9, -0.1 - f(4)), V(0.1, -1, 0.1 - f(5) * 0.5)] },
  };
}
function healPose(t, kind) {
  if (kind === "kit") { // kit de soin : ouvre la trousse, soigne, puis injection à la fin
    const w = Math.sin(t * 6) * 0.25, inject = t > 6.8 ? Math.min(1, (t - 6.8) / 0.4) : 0;
    return { arms: {
      R: [V(-0.2, -0.75, 0.6), inject ? V(0.7, 0.1, 0.5) : V(0.25 + w, -0.2, 0.9)],
      L: [V(0.2, -0.75, 0.6), V(-0.3 - w, -0.2, 0.9)] } };
  }
  // bandage : l'avant-bras gauche devant soi, la main droite enroule la bande autour
  const a = t * 9, rx = Math.cos(a) * 0.35, ry = Math.sin(a) * 0.35;
  return { arms: { L: [V(0.35, -0.55, 0.75), V(-0.85, 0.15, 0.45)], R: [V(-0.3, -0.5, 0.8), V(0.55 + rx, 0.1 + ry, 0.7)] } };
}

// ---------- Armes et objets en main (géométries partagées, très légères) ----------
const protos = {};
function gunMats() {
  return protos.mats ??= {
    metal: new THREE.MeshStandardMaterial({ color: 0x24272b, metalness: 0.75, roughness: 0.38 }),
    grip: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.85 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.7 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: 0.8 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.9 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.6 }),
  };
}
function build(parts) {
  const g = new THREE.Group();
  for (const [geo, mat, x, y, z, rx = 0] of parts) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); }
  return g;
}
const B = (x, y, z) => new THREE.BoxGeometry(x, y, z), C = (r, l) => new THREE.CylinderGeometry(r, r, l, 8);
/** Modèle 3D d'une arme / d'un objet (le canon pointe vers +Z, origine = poignée). */
export function makeItem(kind) {
  const m = gunMats();
  if (!protos[kind]) {
    if (kind === "pistol") protos[kind] = build([[B(0.032, 0.04, 0.19), m.metal, 0, 0.025, 0.06], [B(0.03, 0.025, 0.16), m.grip, 0, -0.005, 0.05], [B(0.028, 0.1, 0.045), m.grip, 0, -0.06, -0.015, -0.25]]);
    else if (kind === "ar") protos[kind] = build([
      [B(0.05, 0.07, 0.42), m.metal, 0, 0.03, 0.12], [C(0.012, 0.3), m.metal, 0, 0.045, 0.47, Math.PI / 2], [B(0.045, 0.06, 0.22), m.olive, 0, 0.02, 0.26],
      [B(0.04, 0.14, 0.06), m.grip, 0, -0.08, 0.16, 0.2], [B(0.035, 0.1, 0.04), m.grip, 0, -0.06, -0.02, -0.2], [B(0.05, 0.09, 0.26), m.olive, 0, 0.0, -0.2]]);
    else if (kind === "shotgun") protos[kind] = build([
      [C(0.02, 0.62), m.metal, 0, 0.05, 0.3, Math.PI / 2], [C(0.016, 0.5), m.metal, 0, 0.012, 0.28, Math.PI / 2], [B(0.05, 0.05, 0.18), m.wood, 0, 0.01, 0.34],
      [B(0.05, 0.07, 0.2), m.metal, 0, 0.03, 0.0], [B(0.04, 0.1, 0.05), m.grip, 0, -0.06, -0.06, -0.3], [B(0.05, 0.1, 0.3), m.wood, 0, -0.02, -0.25]]);
    else if (kind === "bandage") protos[kind] = build([[C(0.045, 0.1), m.white, 0, 0, 0, 0]]);
    else if (kind === "kit") protos[kind] = build([[B(0.2, 0.12, 0.14), m.red, 0, 0, 0], [B(0.06, 0.125, 0.02), m.white, 0, 0, 0.071], [B(0.02, 0.125, 0.06), m.white, 0, 0, 0.071]]);
  }
  return protos[kind].clone();
}
const TWO_HANDED = new Set(["ar", "shotgun"]);

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(),
  qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qI = new THREE.Quaternion(),
  vRight = new THREE.Vector3(), ikHip = new THREE.Vector3(), ikT = new THREE.Vector3(), ikK = new THREE.Vector3(), ikHint = new THREE.Vector3(),
  ragM = new THREE.Matrix4(), rawA = new THREE.Vector3(), rawB = new THREE.Vector3(), rq1 = new THREE.Quaternion(), rq2 = new THREE.Quaternion();
/** Tourne un os pour que la direction os→enfant pointe vers "want" (monde). */
function rawAim(bone, child, want) {
  if (!bone || !child) return;
  bone.getWorldPosition(rawA); child.getWorldPosition(rawB);
  rq1.setFromUnitVectors(rawB.sub(rawA).normalize(), want);
  bone.getWorldQuaternion(rq2); rq2.premultiply(rq1);
  bone.parent.getWorldQuaternion(rq1).invert();
  bone.quaternion.copy(rq1.multiply(rq2)); bone.updateMatrixWorld(true);
}

export class Character {
  constructor(skin = "default") {
    this.root = new THREE.Group();     // aux pieds, orienté par le jeu (rotation.y)
    this.pivot = new THREE.Group();    // centre du corps : inclinaisons, emotes, ragdoll
    this.pivot.position.y = HIP;
    this.root.add(this.pivot);
    this.state = "idle"; this.overlay = null;
    this.punchT = -1; this.punchSide = 1; this.climbT = 0; this.airT = 0; this.healT = 0; this.recoilT = -1; this.flashT = -1;
    this.airW = 0; this.overlayW = 0; this.crouchW = 0; this.slideW = 0; this.healW = 0; this.stepPhase = 0;
    this.lean = 0; this.roll = 0; this.landT = -1; this.landK = 0; this.flinchT = -1; this.flinchDir = 0;
    this.aimPitch = 0; this.aiming = false; this.weapon = "fists"; this.ragdoll = null; this.seed = Math.random();
    this.healing = ""; this.reloadK = -1;
    if (template) this.buildFromTemplate(); else this.buildFallback();
    this.items = {}; this.held = null;
    for (const k of ["pistol", "ar", "shotgun", "bandage", "kit"]) { const it = makeItem(k); it.visible = false; this.root.add(it); this.items[k] = it; }
    this.pistol = this.items.pistol; // compat
    this.setSkin(skin);
  }

  buildFromTemplate() {
    const model = cloneSkinned(template.scene);
    model.rotation.y = Math.PI;               // le modèle regarde vers -Z, on le retourne vers +Z
    model.position.y = -HIP;
    this.pivot.add(model);
    // matériaux propres à ce personnage (skin et flash rouge individuels)
    this.materials = [];
    model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); this.materials.push(o.material); } });
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const clip of template.clips) this.actions[clip.name] = this.mixer.clipAction(clip);
    for (const n of ["Idle", "Walk", "Run"]) this.actions[n]?.play().setEffectiveWeight(n === "Idle" ? 1 : 0);
    this.bones = {};
    model.traverse(o => { if (o.isBone) this.bones[o.name.replace("mixamorig", "")] = o; });
    this.weights = { Idle: 1, Walk: 0, Run: 0 };
    // longueurs des os des jambes (pour l'IK)
    this.root.updateMatrixWorld(true);
    const b = this.bones, len = (a, c) => a && c ? a.getWorldPosition(tmpA).distanceTo(c.getWorldPosition(tmpB)) : 0.45;
    this.legLen = [len(b.RightUpLeg, b.RightLeg), len(b.RightLeg, b.RightFoot)];
  }

  buildFallback() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a8f7a, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 6, 12), mat); body.position.y = 0.9 - HIP;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 0.6 }));
    head.position.y = 1.62 - HIP;
    for (const m of [body, head]) { m.castShadow = true; this.pivot.add(m); }
    this.materials = [mat, head.material];
  }

  setSkin(id) {
    const s = SKIN_BY_ID[id] || SKIN_BY_ID.default; this.skin = s.id;
    for (const m of this.materials || []) {
      m.userData.base ??= { roughness: m.roughness, metalness: m.metalness };
      m.color.setHex(s.color); m.emissive?.setHex(s.emissive || 0);
      m.roughness = s.roughness ?? m.userData.base.roughness; m.metalness = s.metalness ?? m.userData.base.metalness;
    }
  }

  // ---------- Commandes ----------
  /** idle | walk | run | sprint | aim | jump | fall | climb | emote | crouch | crouchwalk | slide | heal */
  setState(state) {
    if (state === this.state) return;
    if (MOVING.has(state)) this.overlay = null;   // bouger annule l'emote ; "idle" ne l'annule pas
    if ((state === "jump" || state === "fall") && this.state !== "jump" && this.state !== "fall") this.airT = 0;
    this.state = state;
  }
  playEmote(id) { if (EMOTE_DUR[id]) { this.overlay = { id, t: 0 }; this.state = "emote"; } }
  cancelEmote() { this.overlay = null; if (this.state === "emote") this.state = "idle"; }
  get emoting() { return !!this.overlay; }
  punch() { this.punchT = 0; this.punchSide = -this.punchSide; }
  recoil() { this.recoilT = 0; }
  land(k) { this.landT = 0; this.landK = Math.min(1, k); }
  flinch(side = 0) { this.flinchT = 0; this.flinchDir = side; }
  flash() { this.flashT = 0; }
  setAimPitch(p) { this.aimPitch = p; }
  setAiming(on) { this.aiming = on; }
  setWeapon(w) { this.weapon = w; this.refreshHeld(); }
  /** Soin en cours : "bandage", "kit" ou "" (l'animation s'adapte si on est accroupi). */
  setHealing(kind) { if (kind && !this.healing) this.healT = 0; this.healing = kind || ""; this.refreshHeld(); }
  /** Progression du rechargement (0..1) ou -1. */
  setReload(k) { this.reloadK = k; }
  refreshHeld() {
    const show = this.ragdoll ? null : this.healing || (this.items[this.weapon] ? this.weapon : null);
    for (const k in this.items) this.items[k].visible = k === show;
    this.held = show ? this.items[show] : null;
  }
  setLean(forward, roll) { this.leanTarget = forward; this.rollTarget = roll; }
  /** Position du bout du canon (monde) : d'où partent les balles. */
  muzzleWorld(out) {
    const it = this.items[this.weapon] || this.items.pistol;
    return it.localToWorld(out.set(0, 0.03, this.weapon === "ar" ? 0.62 : this.weapon === "shotgun" ? 0.6 : 0.18));
  }

  // ---------- Ragdoll : chaque membre est simulé séparément (particules + contraintes), aucune raideur ----------
  static RAG_BONES = ["Hips", "Spine2", "Head", "LeftArm", "RightArm", "LeftForeArm", "RightForeArm", "LeftHand", "RightHand",
    "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot"];
  /** Positions monde des articulations, pour initialiser la simulation. */
  ragdollPoints() {
    this.root.updateMatrixWorld(true);
    return Character.RAG_BONES.map(n => this.bones?.[n] ? this.bones[n].getWorldPosition(new THREE.Vector3()) : this.root.position.clone().add(new THREE.Vector3(0, 1, 0)));
  }
  startRagdoll() { this.ragdoll = { t: 0 }; this.overlay = null; this.refreshHeld(); }
  stopRagdoll() { this.ragdoll = null; this.root.rotation.set(0, this.root.rotation.y, 0); this.pivot.quaternion.identity(); this.pivot.position.set(0, HIP, 0); this.refreshHeld(); }
  /** Applique la simulation au squelette : bassin + buste orientés, puis chaque os pointé vers l'articulation suivante. */
  applyRagdoll(P) {
    if (!this.bones?.Hips) { this.root.position.copy(P[0]).y -= HIP; return; }
    const b = this.bones, X = tmpA.subVectors(P[9], P[10]).normalize(), Y = tmpB.subVectors(P[1], P[0]);
    Y.addScaledVector(X, -Y.dot(X)).normalize(); const Z = tmpC.crossVectors(X, Y);
    this.root.rotation.set(0, 0, 0);
    this.pivot.quaternion.setFromRotationMatrix(ragM.makeBasis(X, Y, Z));
    this.pivot.position.set(0, HIP, 0);
    this.root.updateMatrixWorld(true);
    b.Hips.getWorldPosition(tmpD); this.root.position.add(tmpC.subVectors(P[0], tmpD));
    this.root.updateMatrixWorld(true);
    const aimTo = (bone, child, target) => { bone.getWorldPosition(tmpD); rawAim(bone, child, tmpB.subVectors(target, tmpD).normalize()); };
    aimTo(b.Spine, b.Spine1, P[1]); if (b.Neck) aimTo(b.Neck, b.Head, P[2]);
    aimTo(b.LeftArm, b.LeftForeArm, P[5]); aimTo(b.LeftForeArm, b.LeftHand, P[7]);
    aimTo(b.RightArm, b.RightForeArm, P[6]); aimTo(b.RightForeArm, b.RightHand, P[8]);
    aimTo(b.LeftUpLeg, b.LeftLeg, P[11]); aimTo(b.LeftLeg, b.LeftFoot, P[13]);
    aimTo(b.RightUpLeg, b.RightLeg, P[12]); aimTo(b.RightLeg, b.RightFoot, P[14]);
  }

  // ---------- Mise à jour ----------
  update(dt, speed = 0) {
    if (this.overlay) { this.overlay.t += dt; if (this.overlay.t > EMOTE_DUR[this.overlay.id]) this.cancelEmote(); }
    const ease = (w, on, k) => w + ((on ? 1 : 0) - w) * Math.min(1, dt * k);
    this.overlayW = ease(this.overlayW, this.overlay, 10);
    const inAir = this.state === "jump" || this.state === "fall";
    this.airW = ease(this.airW, inAir, 8); this.airT += dt;
    this.crouchW = ease(this.crouchW, this.state === "crouch" || this.state === "crouchwalk", 12);
    this.slideW = ease(this.slideW, this.state === "slide", 14);
    this.healW = ease(this.healW, !!this.healing, 10); if (this.healing) this.healT += dt;
    if (this.state === "climb") this.climbT += dt;
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > 0.36) this.punchT = -1; }
    if (this.recoilT >= 0) { this.recoilT += dt; if (this.recoilT > 0.18) this.recoilT = -1; }
    if (this.landT >= 0) { this.landT += dt; if (this.landT > 0.35) this.landT = -1; }
    if (this.flinchT >= 0) { this.flinchT += dt; if (this.flinchT > 0.35) this.flinchT = -1; }
    if (this.flashT >= 0) {
      this.flashT += dt; const k = Math.max(0, 1 - this.flashT / 0.18);
      const base = SKIN_BY_ID[this.skin]?.emissive || 0;
      for (const m of this.materials) m.emissive?.setRGB(((base >> 16) & 255) / 255 + 0.9 * k, ((base >> 8) & 255) / 255, (base & 255) / 255);
      if (k <= 0) this.flashT = -1;
    }
    this.stepPhase += dt * Math.max(2, speed * 2.6);
    if (this.ragdoll) { this.ragdoll.t += dt; return; } // le squelette est piloté par la physique (applyRagdoll)

    if (this.mixer) {
      const target = { Idle: 0, Walk: 0, Run: 0 };
      let ts = 1;
      switch (this.ragdoll ? "idle" : this.state) {
        case "walk": case "aim": case "crouchwalk": target.Walk = 1; ts = Math.max(0.6, speed / 2.6); break;
        case "run": target.Run = 1; ts = 0.85; break;
        case "sprint": target.Run = 1; ts = 1.15; break;
        default: target.Idle = 1;
      }
      if ((this.state === "aim" || this.state === "crouchwalk") && speed < 0.3) { target.Walk = 0; target.Idle = 1; }
      const k = Math.min(1, dt * 9);
      for (const n in target) { this.weights[n] += (target[n] - this.weights[n]) * k; this.actions[n]?.setEffectiveWeight(this.weights[n]); }
      if (this.actions.Walk) this.actions.Walk.timeScale = ts;
      if (this.actions.Run) this.actions.Run.timeScale = ts;
      this.mixer.update(dt);
    }

    // Corps entier : emote, accroupi, glissade, réception, inclinaison, réaction aux coups
    const pose = this.overlay ? emotePose(this.overlay.id, this.overlay.t) : null;
    const landDip = this.landT >= 0 ? Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * (0.08 + 0.17 * this.landK) : 0;
    this.lean += ((this.leanTarget || 0) - this.lean) * Math.min(1, dt * 6);
    this.roll += ((this.rollTarget || 0) - this.roll) * Math.min(1, dt * 6);
    const flinch = this.flinchT >= 0 ? Math.sin(Math.min(1, this.flinchT / 0.35) * Math.PI) : 0;
    this.drop = 0.42 * this.crouchW + 0.5 * this.slideW + landDip;
    this.pivot.position.y = HIP + (pose?.bob || 0) * this.overlayW - this.drop;
    this.pivot.rotation.set(this.lean * (1 - this.slideW) + 0.22 * this.crouchW - 0.45 * this.slideW - 0.3 * flinch + landDip * 0.8,
      (pose?.sway || 0) * this.overlayW, this.roll + flinch * this.flinchDir * 0.25, "YXZ");

    if (!this.mixer) return;
    let p = null, w = 0;
    if (this.overlay) { p = pose; w = this.overlayW; }
    else if (this.state === "climb") { p = climbPose(this.climbT); w = 1; }
    else if (this.airW > 0.01) { p = this.state === "fall" && this.airT > 0.5 ? fallPose(this.airT) : JUMP_POSE; w = this.airW * 0.85; }
    else if (this.healW > 0.01) { p = healPose(this.healT, this.healing); w = this.healW; }
    this.applyBones(p, w);
  }

  applyBones(pose, w) {
    const b = this.bones;
    this.root.updateMatrixWorld(true);
    this.pivot.getWorldQuaternion(qC);
    const aimWorld = (bone, child, want, weight) => {
      if (!bone || !child || weight <= 0) return;
      bone.getWorldPosition(tmpA); child.getWorldPosition(tmpB);
      const cur = tmpB.sub(tmpA).normalize();
      qD.setFromUnitVectors(cur, want); qA.slerpQuaternions(qI, qD, Math.min(1, weight));
      bone.getWorldQuaternion(qB); qB.premultiply(qA);
      bone.parent.getWorldQuaternion(qA).invert();
      bone.quaternion.copy(qA.multiply(qB));
      bone.updateMatrixWorld(true);
    };
    const aim = (bone, child, dir, weight) => aimWorld(bone, child, tmpC.copy(dir).applyQuaternion(qC), weight);
    const limb = (side, upper, lower, end, dirs, weight) => {
      if (!dirs) return;
      aim(b[side + upper], b[side + lower], dirs[0], weight);
      if (dirs[1]) aim(b[side + lower], b[side + end], dirs[1], weight);
    };
    // IK à 2 os : la jambe va poser le pied sur "target" (monde), genou vers l'avant
    const legIK = (side, target, weight) => {
      const up = b[side + "UpLeg"], knee = b[side + "Leg"], foot = b[side + "Foot"];
      if (!up || !knee || !foot || weight <= 0) return;
      const [L1, L2] = this.legLen;
      up.getWorldPosition(ikHip);
      const toT = ikT.copy(target).sub(ikHip); let d = toT.length();
      d = Math.min(d, (L1 + L2) * 0.999); toT.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      ikHint.set(0, 0, 1).applyQuaternion(this.root.quaternion);            // genou vers l'avant du perso
      ikHint.addScaledVector(toT, -ikHint.dot(toT)).normalize();
      ikK.copy(ikHip).addScaledVector(toT, a).addScaledVector(ikHint, h);
      aimWorld(up, knee, tmpD.copy(ikK).sub(ikHip).normalize(), weight);
      knee.getWorldPosition(ikHip);
      aimWorld(knee, foot, tmpD.subVectors(target, ikHip).normalize(), weight);
    };
    const footAt = (x, y, z) => this.root.localToWorld(tmpD.set(x, y, z)).clone();

    // Buste qui suit la visée (haut / bas)
    if (!this.overlay && b.Spine1 && Math.abs(this.aimPitch) > 0.02) {
      vRight.set(-1, 0, 0).applyQuaternion(qC);
      qA.setFromAxisAngle(vRight, -this.aimPitch * (this.aiming ? 0.6 : 0.35));
      b.Spine1.getWorldQuaternion(qB); qB.premultiply(qA);
      b.Spine1.parent.getWorldQuaternion(qA).invert();
      b.Spine1.quaternion.copy(qA.multiply(qB)); b.Spine1.updateMatrixWorld(true);
      this.pivot.getWorldQuaternion(qC);
    }
    if (pose) {
      limb("Right", "Arm", "ForeArm", "Hand", pose.arms?.R, w);
      limb("Left", "Arm", "ForeArm", "Hand", pose.arms?.L, w);
      limb("Right", "UpLeg", "Leg", "Foot", pose.legs?.R, w);
      limb("Left", "UpLeg", "Leg", "Foot", pose.legs?.L, w);
    }
    // Accroupi : vraies jambes pliées, pieds au sol (IK), avance en canard
    if (this.crouchW > 0.01 && !this.ragdoll) {
      const moving = this.state === "crouchwalk", s = Math.sin(this.stepPhase);
      const zR = moving ? 0.28 * s : 0.16, zL = moving ? -0.28 * s : -0.08;
      const yR = 0.09 + (moving ? Math.max(0, Math.cos(this.stepPhase)) * 0.07 : 0), yL = 0.09 + (moving ? Math.max(0, -Math.cos(this.stepPhase)) * 0.07 : 0);
      legIK("Right", footAt(-0.14, yR, zR), this.crouchW);
      legIK("Left", footAt(0.14, yL, zL), this.crouchW);
      if (this.weapon !== "pistol") { limb("Right", "Arm", "ForeArm", "Hand", [V(-0.3, -0.75, 0.55), V(-0.1, -0.2, 1)], this.crouchW * 0.6); limb("Left", "Arm", "ForeArm", "Hand", [V(0.3, -0.75, 0.55), V(0.1, -0.2, 1)], this.crouchW * 0.6); }
    }
    // Glissade : jambe avant tendue, jambe arrière pliée, main au sol
    if (this.slideW > 0.01 && !this.ragdoll) {
      legIK("Right", footAt(-0.16, 0.1, 0.95), this.slideW);
      legIK("Left", footAt(0.18, 0.08, 0.15), this.slideW);
      limb("Left", "Arm", "ForeArm", "Hand", [V(0.6, -0.6, -0.4), V(0.2, -1, -0.2)], this.slideW);
      if (this.weapon !== "pistol") limb("Right", "Arm", "ForeArm", "Hand", [V(-0.4, 0.15, 0.85), V(-0.1, 0.4, 1)], this.slideW);
    }
    // Réception de saut : genoux qui plient
    if (this.landT >= 0 && this.crouchW < 0.5 && this.slideW < 0.5) {
      const k = Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * (0.4 + this.landK * 0.6);
      legIK("Right", footAt(-0.12, 0.09, 0.08), k); legIK("Left", footAt(0.12, 0.09, -0.02), k);
    }
    // Arme en main : pistolet à une main, fusil / pompe à deux mains ; animation de rechargement
    const gun = !this.overlay && this.state !== "climb" && this.healW < 0.5 && (this.weapon === "pistol" || TWO_HANDED.has(this.weapon));
    const rk = this.reloadK >= 0 ? Math.sin(Math.min(1, this.reloadK) * Math.PI) : 0;
    if (gun) {
      const rec = this.recoilT >= 0 ? Math.sin(Math.min(1, this.recoilT / 0.18) * Math.PI) * 0.45 : 0;
      const sp = Math.sin(this.aimPitch * 0.6), cp = Math.cos(this.aimPitch * 0.6);
      if (TWO_HANDED.has(this.weapon)) {
        if (this.aiming) { limb("Right", "Arm", "ForeArm", "Hand", [V(-0.35, sp * 0.8 - 0.25, cp), V(0.05, sp + rec * 0.5, cp)], 1); }
        else limb("Right", "Arm", "ForeArm", "Hand", [V(-0.3, -0.6, 0.5), V(0.15, -0.05 + rec * 0.4, 1)], 1);
        // main gauche sous le garde-main (ou qui va chercher un chargeur pendant la recharge)
        if (rk > 0) limb("Left", "Arm", "ForeArm", "Hand", [V(0.25, -0.8 + 0.3 * Math.cos(this.reloadK * Math.PI * 2), 0.5), V(-0.4, -0.3, 0.7)], 1);
        else limb("Left", "Arm", "ForeArm", "Hand", this.aiming ? [V(0.15, sp * 0.8 - 0.3, cp), V(-0.25, sp + 0.05, cp)] : [V(0.2, -0.5, 0.8), V(-0.25, 0.05, 1)], 1);
      } else if (this.aiming) {
        limb("Right", "Arm", "ForeArm", "Hand", [V(-0.12, sp * 0.9 - 0.05, cp), V(0.02, sp + rec, cp)], 1);
        limb("Left", "Arm", "ForeArm", "Hand", rk > 0 ? [V(0.25, -0.5, 0.7), V(-0.6, -0.1, 0.6)] : [V(0.38, sp * 0.8 - 0.12, cp), V(-0.55, sp + 0.05 + rec, cp)], 1);
      } else {
        limb("Right", "Arm", "ForeArm", "Hand", [V(-0.22, -0.78, 0.5), V(-0.05, -0.15 + rec, 1)], 0.9);
        if (rk > 0) limb("Left", "Arm", "ForeArm", "Hand", [V(0.2, -0.75, 0.55), V(-0.6, -0.2 + 0.2 * Math.cos(this.reloadK * Math.PI * 2), 0.6)], rk);
      }
    }
    if (this.punchT >= 0 && !this.ragdoll) {
      const k = Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI), s = this.punchSide;
      const hit = s > 0 ? "Right" : "Left", guard = s > 0 ? "Left" : "Right", x = s > 0 ? -1 : 1;
      limb(hit, "Arm", "ForeArm", "Hand", [V(0.1 * x, 0.22, 1), V(-0.05 * x, 0.18, 1)], k);
      limb(guard, "Arm", "ForeArm", "Hand", [V(-0.35 * x, -0.45, 0.6), V(0.3 * x, 0.65, 0.6)], 0.8);
      this.pivot.rotation.y += -0.35 * k * s;
    }
    // L'objet tenu suit la main (droite pour les armes, gauche pour bandage / kit)
    const it = this.held;
    if (it) {
      const hand = this.healing ? b.LeftHand : b.RightHand;
      if (hand) {
        hand.getWorldPosition(tmpA); this.root.worldToLocal(tmpA); it.position.copy(tmpA);
        if (this.healing) it.rotation.set(0.3, 0, Math.PI / 2);
        else {
          // l'arme suit les mains : main droite → main gauche (deux mains) ou avant-bras → main (pistolet)
          const two = TWO_HANDED.has(this.weapon) && rk <= 0 && b.LeftHand;
          const from = two ? b.RightHand : b.RightForeArm, to = two ? b.LeftHand : b.RightHand;
          from.getWorldPosition(tmpB); to.getWorldPosition(tmpC);
          const dir = tmpC.sub(tmpB);
          if (dir.lengthSq() > 1e-6) {
            this.root.getWorldQuaternion(qA).invert(); dir.applyQuaternion(qA).normalize();
            if (two && dir.z < 0.3) dir.set(0, Math.sin(this.aimPitch * 0.6), 1).normalize(); // sécurité si les mains se croisent
            it.quaternion.setFromUnitVectors(tmpD.set(0, 0, 1), dir);
          }
          const rec = this.recoilT >= 0 ? Math.sin(Math.min(1, this.recoilT / 0.18) * Math.PI) * (this.weapon === "shotgun" ? 0.5 : 0.3) : 0;
          if (rec || rk) it.rotateX(-rec + rk * 0.5).rotateZ(rk * 0.7);
        }
      }
    }
  }

  dispose() { this.root.removeFromParent(); this.mixer?.stopAllAction(); for (const m of this.materials || []) m.dispose(); }
}

/** Petite illustration SVG pour les cartes de skin. */
export function skinArt(color) {
  return `<svg viewBox="0 0 60 120"><g fill="${color}"><circle cx="30" cy="14" r="10"/><rect x="18" y="27" width="24" height="42" rx="8"/>
  <rect x="8" y="29" width="9" height="36" rx="4.5"/><rect x="43" y="29" width="9" height="36" rx="4.5"/>
  <rect x="19" y="68" width="10" height="46" rx="5"/><rect x="31" y="68" width="10" height="46" rx="5"/></g></svg>`;
}
