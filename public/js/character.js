// Personnage humain semi-réaliste (modèle "Soldier" des exemples three.js, animé).
// Les emotes, l'escalade et les coups sont des poses procédurales appliquées par-dessus les animations.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const MODEL_URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb";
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

// Directions dans l'espace du personnage : il regarde vers +Z, sa droite est -X.
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const R = -1, L = 1;

function emotePose(id, t) {
  const s = Math.sin, c = Math.cos;
  switch (id) {
    case "wave": return { arms: { R: [V(-0.55, 0.8, 0.15), V(-0.15 + 0.45 * s(t * 11), 1, 0.25)] } };
    case "salute": return { arms: { R: [V(-0.85, 0.1, 0.5), V(0.75, 0.55, 0.25)] } };
    case "clap": { const k = 0.5 + 0.5 * s(t * 14); return { arms: {
      R: [V(-0.3, -0.35, 0.9), V(0.35 + 0.5 * k, 0.25, 0.8)], L: [V(0.3, -0.35, 0.9), V(-0.35 - 0.5 * k, 0.25, 0.8)] } }; }
    case "shrug": return { arms: { R: [V(-0.35, -0.9, 0.15), V(-0.75, 0.15, 0.65)], L: [V(0.35, -0.9, 0.15), V(0.75, 0.15, 0.65)] }, lift: 0.04 };
    case "victory": { const p = 0.15 * s(t * 8); return { arms: { R: [V(-0.5, 0.9, 0.1), V(-0.3, 1, p)], L: [V(0.5, 0.9, 0.1), V(0.3, 1, -p)] } }; }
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
const AIR_POSE = { legs: { R: [V(-0.1, -0.75, 0.6), V(0, -1, -0.3)], L: [V(0.1, -0.9, 0.2), V(0, -1, -0.5)] }, arms: { R: [V(-0.6, -0.5, 0.3)], L: [V(0.6, -0.5, 0.3)] } };

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qI = new THREE.Quaternion();

export class Character {
  constructor() {
    this.root = new THREE.Group();          // pieds, orienté par le jeu (rotation.y)
    this.inner = new THREE.Group();          // décalages d'emote / mort
    this.root.add(this.inner);
    this.state = "idle"; this.overlay = null; this.punchT = -1; this.climbT = 0; this.deadT = -1; this.airW = 0; this.overlayW = 0;
    if (template) this.buildFromTemplate(); else this.buildFallback();
  }

  buildFromTemplate() {
    const model = cloneSkinned(template.scene);
    model.rotation.y = Math.PI;               // le modèle regarde vers -Z, on le retourne vers +Z
    this.inner.add(model);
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
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.0, 6, 12), mat); body.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 0.6 }));
    head.position.y = 1.62;
    for (const m of [body, head]) { m.castShadow = true; this.inner.add(m); }
  }

  /** idle | walk | run | sprint | aim | jump | fall | climb | emote */
  setState(state) { this.state = state; if (state !== "emote" && this.overlay) this.overlay = null; }
  playEmote(id) { if (EMOTE_DUR[id]) { this.overlay = { id, t: 0 }; this.state = "emote"; } }
  get emoting() { return !!this.overlay; }
  punch() { this.punchT = 0; }
  setDead(dead) { if (dead && this.deadT < 0) this.deadT = 0; if (!dead) { this.deadT = -1; this.inner.rotation.set(0, 0, 0); this.inner.position.set(0, 0, 0); } }

  update(dt, speed = 0) {
    // Emote terminée ?
    if (this.overlay) { this.overlay.t += dt; if (this.overlay.t > EMOTE_DUR[this.overlay.id]) { this.overlay = null; if (this.state === "emote") this.state = "idle"; } }
    this.overlayW += ((this.overlay ? 1 : 0) - this.overlayW) * Math.min(1, dt * 10);
    const inAir = this.state === "jump" || this.state === "fall";
    this.airW += ((inAir ? 1 : 0) - this.airW) * Math.min(1, dt * 8);
    if (this.state === "climb") this.climbT += dt;
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > 0.4) this.punchT = -1; }

    if (this.mixer) {
      const target = { Idle: 0, Walk: 0, Run: 0 };
      let ts = 1;
      switch (this.state) {
        case "walk": case "aim": target.Walk = 1; ts = Math.max(0.6, speed / 2.6); break;
        case "run": target.Run = 1; ts = 0.85; break;
        case "sprint": target.Run = 1; ts = 1.15; break;
        default: target.Idle = 1;
      }
      if ((this.state === "aim") && speed < 0.3) { target.Walk = 0; target.Idle = 1; }
      const k = Math.min(1, dt * 9);
      for (const n in target) { this.weights[n] += (target[n] - this.weights[n]) * k; this.actions[n]?.setEffectiveWeight(this.weights[n]); }
      this.actions.Walk && (this.actions.Walk.timeScale = ts);
      this.actions.Run && (this.actions.Run.timeScale = ts);
      this.mixer.update(dt);
      this.applyProcedural();
    }

    // Mouvements du corps entier (danse, mort)
    const pose = this.overlay ? emotePose(this.overlay.id, this.overlay.t) : null;
    this.inner.position.y = (pose?.bob || 0) * this.overlayW;
    this.inner.rotation.y = (pose?.sway || 0) * this.overlayW;
    if (this.deadT >= 0) {
      this.deadT += dt; const k = Math.min(1, this.deadT / 0.45);
      this.inner.rotation.x = -Math.PI / 2 * (k * k); this.inner.position.y = 0.15 * k;
    }
  }

  applyProcedural() {
    let pose = null, w = 0;
    if (this.overlay) { pose = emotePose(this.overlay.id, this.overlay.t); w = this.overlayW; }
    else if (this.state === "climb") { pose = climbPose(this.climbT); w = 1; }
    else if (this.airW > 0.01) { pose = AIR_POSE; w = this.airW * 0.8; }
    const punching = this.punchT >= 0;
    if (!pose && !punching) return;
    this.root.updateMatrixWorld(true);
    this.root.getWorldQuaternion(qC);
    const b = this.bones;
    const aim = (bone, child, dir, weight) => {
      if (!bone || !child || weight <= 0) return;
      bone.getWorldPosition(tmpA); child.getWorldPosition(tmpB);
      const cur = tmpB.sub(tmpA).normalize();
      const want = tmpA.copy(dir).applyQuaternion(qC);
      qD.setFromUnitVectors(cur, want); qA.slerpQuaternions(qI, qD, weight);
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
    if (pose) {
      limb("Right", "Arm", "ForeArm", "Hand", pose.arms?.R, w);
      limb("Left", "Arm", "ForeArm", "Hand", pose.arms?.L, w);
      limb("Right", "UpLeg", "Leg", "Foot", pose.legs?.R, w);
      limb("Left", "UpLeg", "Leg", "Foot", pose.legs?.L, w);
    }
    if (punching) {
      const k = Math.sin(Math.min(1, this.punchT / 0.32) * Math.PI);
      limb("Right", "Arm", "ForeArm", "Hand", [V(-0.12, 0.25, 1), V(0.05, 0.2, 1)], k);
      limb("Left", "Arm", "ForeArm", "Hand", [V(0.35, -0.5, 0.6), V(-0.3, 0.6, 0.6)], k * 0.7);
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
