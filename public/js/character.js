// Personnage humain semi-réaliste (modèle "Soldier" des exemples three.js, animé).
// Par-dessus les animations du modèle, des poses procédurales ajoutent : emotes, escalade, coups,
// accroupi, inclinaison en course, réception de saut, réaction aux coups, buste qui suit la visée et ragdoll.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const MODEL_URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb";
const HIP = 0.95; // hauteur du centre du corps (pivot de rotation)
let template = null;

export async function loadCharacterAssets(onProgress) {
  try {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL, e => e.total && onProgress?.(e.loaded / e.total));
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    template = { scene: gltf.scene, clips: gltf.animations };
  } catch (e) {
    console.warn("Modèle non chargé, personnage de secours utilisé.", e);
    template = null;
  }
}

export const EMOTES = [
  { id: "wave", label: "Coucou", icon: "👋", dur: 2.4 },
  { id: "dance", label: "Danse", icon: "🕺", dur: 4.8 },
  { id: "salute", label: "Salut", icon: "🫡", dur: 2.2 },
  { id: "clap", label: "Bravo", icon: "👏", dur: 2.4 },
  { id: "shrug", label: "Bof", icon: "🤷", dur: 1.8 },
  { id: "victory", label: "Victoire", icon: "🙌", dur: 2.6 },
];
const EMOTE_DUR = Object.fromEntries(EMOTES.map(e => [e.id, e.dur]));
const MOVING = new Set(["walk", "run", "sprint", "jump", "fall", "climb", "crouchwalk"]);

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
function crouchPose(phase, moving) {
  const s = moving ? Math.sin(phase) : 0;
  return { legs: { R: [V(-0.12, -0.5, 0.85 + 0.35 * s), V(0, -1, -0.45)], L: [V(0.12, -0.5, 0.85 - 0.35 * s), V(0, -1, -0.45)] } };
}
function ragdollPose(t, energy, seed) {
  // en vol : membres qui battent l'air ; au sol : bras et jambes écartés, relâchés
  const f = (o) => Math.sin(t * (9 + seed * 3) + o) * energy;
  return {
    arms: { R: [V(-0.9, 0.2 + f(0), 0.3 + f(1)), V(-0.6, 0.4 + f(2), 0.4)], L: [V(0.9, 0.1 + f(3), 0.2 - f(1)), V(0.6, 0.5 - f(2), 0.3)] },
    legs: { R: [V(-0.35, -0.9, 0.15 + f(4)), V(-0.1, -1, -0.2 + f(5) * 0.5)], L: [V(0.4, -0.9, -0.1 - f(4)), V(0.1, -1, 0.1 - f(5) * 0.5)] },
  };
}

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(),
  qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qI = new THREE.Quaternion(), vRight = new THREE.Vector3();

export class Character {
  constructor() {
    this.root = new THREE.Group();     // aux pieds, orienté par le jeu (rotation.y)
    this.pivot = new THREE.Group();    // centre du corps : inclinaisons, emotes, ragdoll
    this.pivot.position.y = HIP;
    this.root.add(this.pivot);
    this.state = "idle"; this.overlay = null;
    this.punchT = -1; this.punchSide = 1; this.climbT = 0; this.airT = 0;
    this.airW = 0; this.overlayW = 0; this.crouchW = 0; this.stepPhase = 0;
    this.lean = 0; this.roll = 0; this.landT = -1; this.landK = 0; this.flinchT = -1; this.flinchDir = 0;
    this.aimPitch = 0; this.ragdoll = null; this.seed = Math.random();
    if (template) this.buildFromTemplate(); else this.buildFallback();
  }

  buildFromTemplate() {
    const model = cloneSkinned(template.scene);
    model.rotation.y = Math.PI;               // le modèle regarde vers -Z, on le retourne vers +Z
    model.position.y = -HIP;
    this.pivot.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const clip of template.clips) this.actions[clip.name] = this.mixer.clipAction(clip);
    for (const n of ["Idle", "Walk", "Run"]) this.actions[n]?.play().setEffectiveWeight(n === "Idle" ? 1 : 0);
    this.bones = {};
    model.traverse(o => { if (o.isBone) this.bones[o.name.replace("mixamorig", "")] = o; });
    this.weights = { Idle: 1, Walk: 0, Run: 0 };
  }

  buildFallback() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a8f7a, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 6, 12), mat); body.position.y = 0.9 - HIP;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 0.6 }));
    head.position.y = 1.62 - HIP;
    for (const m of [body, head]) { m.castShadow = true; this.pivot.add(m); }
  }

  // ---------- Commandes ----------
  /** idle | walk | run | sprint | aim | jump | fall | climb | emote | crouch | crouchwalk */
  setState(state) {
    if (state === this.state) return;
    if (MOVING.has(state)) this.overlay = null;   // bouger annule l'emote ; "idle" ne l'annule pas (évite de couper une emote distante)
    if ((state === "jump" || state === "fall") && this.state !== "jump" && this.state !== "fall") this.airT = 0;
    this.state = state;
  }
  playEmote(id) { if (EMOTE_DUR[id]) { this.overlay = { id, t: 0 }; this.state = "emote"; } }
  cancelEmote() { this.overlay = null; if (this.state === "emote") this.state = "idle"; }
  get emoting() { return !!this.overlay; }
  punch() { this.punchT = 0; this.punchSide = -this.punchSide; }
  land(k) { this.landT = 0; this.landK = Math.min(1, k); }
  flinch(side = 0) { this.flinchT = 0; this.flinchDir = side; }
  setAimPitch(p) { this.aimPitch = p; }
  setLean(forward, roll) { this.leanTarget = forward; this.rollTarget = roll; }

  /** Active le ragdoll : la position/rotation du corps est pilotée de l'extérieur (physique du jeu). */
  startRagdoll() { this.ragdoll = { t: 0, energy: 1 }; this.overlay = null; }
  stopRagdoll() { this.ragdoll = null; this.pivot.quaternion.identity(); this.pivot.position.set(0, HIP, 0); }
  setRagdollEnergy(e) { if (this.ragdoll) this.ragdoll.energy = e; }

  // ---------- Mise à jour ----------
  update(dt, speed = 0) {
    if (this.overlay) { this.overlay.t += dt; if (this.overlay.t > EMOTE_DUR[this.overlay.id]) this.cancelEmote(); }
    this.overlayW += ((this.overlay ? 1 : 0) - this.overlayW) * Math.min(1, dt * 10);
    const inAir = this.state === "jump" || this.state === "fall";
    this.airW += ((inAir ? 1 : 0) - this.airW) * Math.min(1, dt * 8);
    this.airT += dt;
    const crouching = this.state === "crouch" || this.state === "crouchwalk";
    this.crouchW += ((crouching ? 1 : 0) - this.crouchW) * Math.min(1, dt * 12);
    if (this.state === "climb") this.climbT += dt;
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > 0.36) this.punchT = -1; }
    if (this.landT >= 0) { this.landT += dt; if (this.landT > 0.35) this.landT = -1; }
    if (this.flinchT >= 0) { this.flinchT += dt; if (this.flinchT > 0.35) this.flinchT = -1; }
    this.stepPhase += dt * Math.max(2, speed * 2.6);
    if (this.ragdoll) this.ragdoll.t += dt;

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

    if (this.ragdoll) { this.applyBones(ragdollPose(this.ragdoll.t, this.ragdoll.energy, this.seed), 1); return; }

    // Corps entier : emote, accroupi, réception, inclinaison, réaction aux coups
    const pose = this.overlay ? emotePose(this.overlay.id, this.overlay.t) : null;
    const landDip = this.landT >= 0 ? Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * (0.08 + 0.17 * this.landK) : 0;
    this.lean += ((this.leanTarget || 0) - this.lean) * Math.min(1, dt * 6);
    this.roll += ((this.rollTarget || 0) - this.roll) * Math.min(1, dt * 6);
    const flinch = this.flinchT >= 0 ? Math.sin(Math.min(1, this.flinchT / 0.35) * Math.PI) : 0;
    this.pivot.position.y = HIP + (pose?.bob || 0) * this.overlayW - 0.4 * this.crouchW - landDip;
    this.pivot.rotation.set(this.lean + 0.18 * this.crouchW - 0.3 * flinch + landDip * 0.8, (pose?.sway || 0) * this.overlayW, this.roll + flinch * this.flinchDir * 0.25, "YXZ");

    if (!this.mixer) return;
    // Poses procédurales sur les os
    let p = null, w = 0;
    if (this.overlay) { p = pose; w = this.overlayW; }
    else if (this.state === "climb") { p = climbPose(this.climbT); w = 1; }
    else if (this.airW > 0.01) { p = this.state === "fall" && this.airT > 0.5 ? fallPose(this.airT) : JUMP_POSE; w = this.airW * 0.85; }
    else if (this.crouchW > 0.01) { p = crouchPose(this.stepPhase, this.state === "crouchwalk"); w = this.crouchW * 0.9; }
    else if (this.landT >= 0) { p = crouchPose(0, false); w = Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * 0.6 * (0.3 + this.landK); }
    this.applyBones(p, w);
  }

  applyBones(pose, w) {
    const punching = this.punchT >= 0 && !this.ragdoll;
    const aiming = Math.abs(this.aimPitch) > 0.02 && !this.ragdoll && !this.overlay;
    if (!pose && !punching && !aiming) return;
    this.root.updateMatrixWorld(true);
    this.pivot.getWorldQuaternion(qC);
    const b = this.bones;
    const aim = (bone, child, dir, weight) => {
      if (!bone || !child || weight <= 0) return;
      bone.getWorldPosition(tmpA); child.getWorldPosition(tmpB);
      const cur = tmpB.sub(tmpA).normalize();
      const want = tmpA.copy(dir).applyQuaternion(qC);
      qD.setFromUnitVectors(cur, want); qA.slerpQuaternions(qI, qD, Math.min(1, weight));
      bone.getWorldQuaternion(qB); qB.premultiply(qA);
      bone.parent.getWorldQuaternion(qA).invert();
      bone.quaternion.copy(qA.multiply(qB));
      bone.updateMatrixWorld(true);
    };
    const limb = (side, upper, lower, end, dirs, weight) => {
      if (!dirs) return;
      aim(b[side + upper], b[side + lower], dirs[0], weight);
      if (dirs[1]) aim(b[side + lower], b[side + end], dirs[1], weight);
    };
    // Buste qui suit la visée (haut / bas)
    if (aiming && b.Spine1) {
      vRight.set(-1, 0, 0).applyQuaternion(qC);
      qA.setFromAxisAngle(vRight, -this.aimPitch * 0.45);
      b.Spine1.getWorldQuaternion(qB); qB.premultiply(qA);
      b.Spine1.parent.getWorldQuaternion(qA).invert();
      b.Spine1.quaternion.copy(qA.multiply(qB)); b.Spine1.updateMatrixWorld(true);
    }
    if (pose) {
      limb("Right", "Arm", "ForeArm", "Hand", pose.arms?.R, w);
      limb("Left", "Arm", "ForeArm", "Hand", pose.arms?.L, w);
      limb("Right", "UpLeg", "Leg", "Foot", pose.legs?.R, w);
      limb("Left", "UpLeg", "Leg", "Foot", pose.legs?.L, w);
    }
    if (punching) {
      // crochets alternés gauche / droite avec rotation du buste
      const k = Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI), s = this.punchSide;
      const hit = s > 0 ? "Right" : "Left", guard = s > 0 ? "Left" : "Right", x = s > 0 ? -1 : 1;
      limb(hit, "Arm", "ForeArm", "Hand", [V(0.1 * x, 0.22, 1), V(-0.05 * x, 0.18, 1)], k);
      limb(guard, "Arm", "ForeArm", "Hand", [V(-0.35 * x, -0.45, 0.6), V(0.3 * x, 0.65, 0.6)], 0.8);
      this.pivot.rotation.y += -0.35 * k * s;
    }
  }

  dispose() { this.root.removeFromParent(); this.mixer?.stopAllAction(); }
}

/** Petite illustration SVG pour les cartes de skin. */
export function skinArt(color) {
  return `<svg viewBox="0 0 60 120"><g fill="${color}"><circle cx="30" cy="14" r="10"/><rect x="18" y="27" width="24" height="42" rx="8"/>
  <rect x="8" y="29" width="9" height="36" rx="4.5"/><rect x="43" y="29" width="9" height="36" rx="4.5"/>
  <rect x="19" y="68" width="10" height="46" rx="5"/><rect x="31" y="68" width="10" height="46" rx="5"/></g></svg>`;
}
