// Personnage humain semi-réaliste (modèle "Soldier" des exemples three.js, animé).
// Par-dessus les animations du modèle, des poses procédurales ajoutent : emotes, escalade, coups, accroupi
// (IK des jambes : les pieds restent au sol), glissade, soin, pistolet en main, inclinaisons, ragdoll.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { makeItem } from "./items.js";
import WDATA from "../../shared/weapons.json";
const WDEF = WDATA.weapons;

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

// ---------- Skins : motif, matière et accessoires (skins.js) ----------
import { SKINS, SKIN_BY_ID, skinTextures, skinSwatch, buildAccessory, buildModel, buildBackpack } from "./skins.js";
export { SKINS, skinSwatch };
let liteTextures = false; // mode performance : textures de skins plus petites
export function setLiteSkins(on) { liteTextures = !!on; }

export const EMOTES = [
  { id: "wave", label: "Coucou", icon: "👋", dur: 2.4 },
  { id: "dance", label: "Danse", icon: "🕺", dur: 4.8 },
  { id: "salute", label: "Salut", icon: "🫡", dur: 2.2 },
  { id: "clap", label: "Bravo", icon: "👏", dur: 2.4 },
  { id: "shrug", label: "Bof", icon: "🤷", dur: 1.8 },
  { id: "victory", label: "Victoire", icon: "🙌", dur: 2.6 },
  { id: "disco", label: "Disco", icon: "🪩", dur: 8, music: true },
  { id: "robot", label: "Robot", icon: "🤖", dur: 8, music: true },
  // débloquées par les quêtes
  { id: "flex", label: "Muscles", icon: "💪", dur: 2.6, quest: true },
  { id: "spin", label: "Toupie", icon: "🌀", dur: 2.4, quest: true },
  { id: "bow", label: "Révérence", icon: "🙇", dur: 2.4, quest: true },
  { id: "facepalm", label: "Consterné", icon: "🤦", dur: 2.4, quest: true },
  { id: "guitar", label: "Air guitare", icon: "🎸", dur: 8, music: true, quest: true },
  { id: "pushups", label: "Pompes", icon: "🏋️", dur: 5, quest: true },
  { id: "meditate", label: "Méditation", icon: "🧘", dur: 6, quest: true },
  { id: "windmill", label: "Moulinet", icon: "🌪️", dur: 3, quest: true },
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
    case "flex": { const k = 0.5 + 0.5 * s(t * 6); return { arms: { R: [V(-1, 0.15, 0.1), V(-0.15 - 0.2 * k, 1, 0.2)], L: [V(1, 0.15, 0.1), V(0.15 + 0.2 * k, 1, 0.2)] }, bob: 0.02 * k }; }
    case "spin": return { arms: { R: [V(-1, 0.15, 0), V(-1, 0.2, 0)], L: [V(1, 0.15, 0), V(1, 0.2, 0)] }, spin: t * 13 * Math.min(1, t * 2) * Math.max(0, 1 - Math.max(0, t - 1.9) * 2) };
    case "bow": { const k = Math.min(1, t * 2) * Math.max(0, Math.min(1, (2.4 - t) * 2)); return { arms: { R: [V(-0.2, -0.75, 0.55), V(0.65, -0.1, 0.6)], L: [V(0.35, -0.85, -0.3), V(-0.3, -0.2, -0.9)] }, pitch: 0.75 * k }; }
    case "facepalm": return { arms: { R: [V(-0.35, -0.15, 0.9), V(0.55, 0.8, 0.2)], L: [V(0.5, -0.8, 0.2), V(-0.3, -0.3, 0.9)] }, pitch: 0.18, sway: 0.1 * s(t * 3) };
    case "guitar": { const st = s(t * 15); return { arms: { L: [V(0.75, -0.15, 0.6), V(0.25, 0.25, 1)], R: [V(-0.35, -0.65, 0.65), V(0.35 + 0.25 * st, -0.35, 0.8)] },
      legs: { R: [V(-0.3, -1, 0.1), V(0, -1, -0.1)], L: [V(0.3, -1, 0.1), V(0, -1, -0.1)] }, bob: 0.04 * Math.abs(s(t * 8)), pitch: 0.1 + 0.08 * Math.abs(s(t * 4)), sway: 0.2 * s(t * 2) }; }
    case "pushups": { const k = 0.5 + 0.5 * s(t * 4.5), on = Math.min(1, t * 2.5); return { pitch: 1.32 * on, drop: (0.5 + 0.12 * k) * on,
      arms: { R: [V(-0.25, -0.3 + 0.25 * k, 0.9), V(-0.05, -0.15, 1)], L: [V(0.25, -0.3 + 0.25 * k, 0.9), V(0.05, -0.15, 1)] }, legs: { R: [V(-0.08, -1, 0.05), V(0, -1, 0)], L: [V(0.08, -1, 0.05), V(0, -1, 0)] } }; }
    case "meditate": { const on = Math.min(1, t * 2); return { drop: 0.52 * on, bob: 0.08 * s(t * 1.6) * on,
      legs: { R: [V(-0.75, -0.15, 0.65), V(0.85, -0.25, 0.2)], L: [V(0.75, -0.15, 0.65), V(-0.85, -0.25, 0.2)] },
      arms: { R: [V(-0.35, -0.85, 0.35), V(-0.4, -0.2, 0.9)], L: [V(0.35, -0.85, 0.35), V(0.4, -0.2, 0.9)] } }; }
    case "windmill": { const a = t * 10; return { arms: { R: [V(-0.3, s(a), c(a)), V(-0.2, s(a), c(a))], L: [V(0.3, -s(a), -c(a)), V(0.2, -s(a), -c(a))] },
      legs: { R: [V(-0.3, -1, 0), V(-0.1, -1, 0)], L: [V(0.3, -1, 0), V(0.1, -1, 0)] }, sway: 0.25 * s(a * 0.5) }; }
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
/** Échelle : mains et pieds avancent barreau par barreau, au rythme de la montée (immobile = on reste accroché). */
function ladderPose(ph) {
  const a = Math.sin(ph), c = Math.cos(ph), up = v => Math.max(0, v);
  return {
    arms: { R: [V(-0.28, 0.5 + 0.35 * a, 0.55), V(-0.05, 0.75 + 0.2 * a, 0.6)], L: [V(0.28, 0.5 - 0.35 * a, 0.55), V(0.05, 0.75 - 0.2 * a, 0.6)] },
    legs: { R: [V(-0.1, -0.75 + 0.45 * up(-a), 0.35 + 0.35 * up(-a)), V(0, -1, -0.25 - 0.3 * up(-a))], L: [V(0.1, -0.75 + 0.45 * up(a), 0.35 + 0.35 * up(a)), V(0, -1, -0.25 - 0.3 * up(a))] },
    pitch: 0.12 + 0.03 * c,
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
  if (DRINKS.has(kind)) { // boire : la bouteille monte à la bouche, petites gorgées ; l'alcool : n'importe comment
    const sloppy = kind === "alcohol", sip = Math.sin(t * (sloppy ? 5 : 3.5)) * (sloppy ? 0.25 : 0.08), w = sloppy ? Math.sin(t * 2.3) * 0.35 : 0;
    if (kind === "apple" || kind === "coffee") return { arms: { R: [V(-0.25, -0.5, 0.6), V(0.4 + sip, 0.8, 0.35)] } };
    return { arms: { R: [V(-0.3 + w * 0.4, -0.25 + sip * 0.5, 0.65), V(0.35 + w, 0.9, 0.15 + sip)], ...(sloppy ? { L: [V(0.45, -0.55, 0.3 + w * 0.3), V(0.2, -0.6 - w * 0.3, 0.5)] } : {}) } };
  }
  if (kind === "vest") { const k = Math.min(1, t / 4.5), z = Math.sin(t * 5) * 0.15; return { arms: { R: [V(-0.3, -0.6, 0.5), V(0.5, 0.2 + z, 0.6 - k * 0.3)], L: [V(0.3, -0.6, 0.5), V(-0.5, 0.2 - z, 0.6 - k * 0.3)] } }; }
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

export { makeItem };
const DRINKS = new Set(["shield_small", "shield_big", "alcohol", "apple", "coffee"]);

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(),
  qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qI = new THREE.Quaternion(),
  vRight = new THREE.Vector3(), ikHip = new THREE.Vector3(), ikT = new THREE.Vector3(), ikK = new THREE.Vector3(), ikHint = new THREE.Vector3(),
  ragM = new THREE.Matrix4(), rawA = new THREE.Vector3(), rawB = new THREE.Vector3(), rq1 = new THREE.Quaternion(), rq2 = new THREE.Quaternion();
// tenue des armes (IK des bras + orientation de la main + doigts)
const hShR = new THREE.Vector3(), hShL = new THREE.Vector3(), hChest = new THREE.Vector3(), hRight = new THREE.Vector3(), hUp = new THREE.Vector3(), hFwd = new THREE.Vector3(),
  hGR = new THREE.Vector3(), hGF = new THREE.Vector3(), hGU = new THREE.Vector3(), hGX = new THREE.Vector3(), hGrip = new THREE.Vector3(), hTmp = new THREE.Vector3(), hTmp2 = new THREE.Vector3(),
  hPalm = new THREE.Vector3(), hWrist = new THREE.Vector3(), hF = new THREE.Vector3(), hS = new THREE.Vector3(), hN = new THREE.Vector3(), hElbow = new THREE.Vector3(),
  hQ = new THREE.Quaternion(), hQ2 = new THREE.Quaternion(), hQg = new THREE.Quaternion(), hM = new THREE.Matrix4(), hM2 = new THREE.Matrix4(), hAimU = new THREE.Vector3(), hAimF = new THREE.Vector3();
const FINGERS = ["Index", "Middle", "Ring", "Pinky"];
const acP = new THREE.Vector3(), acN = new THREE.Vector3(), acU = new THREE.Vector3(), acF = new THREE.Vector3(), acL = new THREE.Vector3(), acS = new THREE.Vector3(), acT = new THREE.Vector3(), acU2 = new THREE.Vector3(),
  acQ = new THREE.Quaternion(), acQh = new THREE.Quaternion(), acQr = new THREE.Quaternion(), acM = new THREE.Matrix4(), flashRed = new THREE.Color(1, 0.08, 0.05);
// courbure des doigts (radians par phalange) : prise de poignée, garde-main, manche, main en coupe
const CURL = {
  grip:   { Index: [0.35, 0.5, 0.3], Middle: [1.25, 1.3, 0.7], Ring: [1.3, 1.3, 0.7], Pinky: [1.3, 1.2], Thumb: [0.45, 0.45, 0.25] },
  fore:   { Index: [0.95, 1.0, 0.5], Middle: [1.05, 1.1, 0.6], Ring: [1.05, 1.1, 0.6], Pinky: [1.0, 1.0], Thumb: [0.35, 0.3, 0.2] },
  handle: { Index: [1.3, 1.3, 0.8], Middle: [1.35, 1.35, 0.8], Ring: [1.35, 1.35, 0.8], Pinky: [1.35, 1.3], Thumb: [0.6, 0.45, 0.3] },
  cup:    { Index: [0.75, 0.8, 0.4], Middle: [0.85, 0.9, 0.5], Ring: [0.9, 0.9, 0.5], Pinky: [0.9, 0.9], Thumb: [0.2, 0.2, 0.1] },
  hold:   { Index: [0.7, 0.8, 0.5], Middle: [0.8, 0.9, 0.5], Ring: [0.85, 0.9, 0.5], Pinky: [0.85, 0.9], Thumb: [0.4, 0.3, 0.2] },
};
const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const oA = new THREE.Vector3(), oB = new THREE.Vector3(), oF0 = new THREE.Vector3(), oS0 = new THREE.Vector3(), oS1 = new THREE.Vector3(), oN = new THREE.Vector3(),
  oT = new THREE.Vector3(), oT2 = new THREE.Vector3(), oM0 = new THREE.Matrix4(), oM1 = new THREE.Matrix4(), oQ0 = new THREE.Quaternion(), oQ1 = new THREE.Quaternion(), oQ2 = new THREE.Quaternion(),
  aS = new THREE.Vector3(), aD = new THREE.Vector3(), aH = new THREE.Vector3(), aE = new THREE.Vector3(), aT = new THREE.Vector3(), gP = new THREE.Vector3();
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
    this.itemCache = new Map(); this.held = null; this.heldKey = ""; this.weaponMods = []; this.healItems = {};
    this.attackT = -1; this.attackAnim = ""; this.attackDur = 0.35; this.throwT = -1;
    this.reloadState = null; this.remoteReload = null; this.downW = 0; this.isDown = false; this.stunned = false; this.handMag = null;
    if (template) this.buildFromTemplate(); else this.buildFallback();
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
    this.armLen = [len(b.RightArm, b.RightForeArm), len(b.RightForeArm, b.RightHand)];
    this.palmDist = b.RightHandMiddle1 ? len(b.RightHand, b.RightHandMiddle1) * 0.55 : 0.05;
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
      const base = m.userData.base ??= { roughness: m.roughness, metalness: m.metalness, map: m.map, emissiveMap: m.emissiveMap };
      const visor = /visor/i.test(m.name), hadMaps = [!!m.map, !!m.emissiveMap];
      if (visor) {
        m.userData.rest = { color: new THREE.Color(s.visor || "#ffffff"), emissive: new THREE.Color(s.glowVisor ? s.visor : "#000000") };
        m.emissiveIntensity = s.glowVisor ? 0.9 : 1;
      } else {
        const tex = s.pat ? skinTextures(s, base.map?.image, liteTextures ? 256 : 512) : null;
        m.map = tex ? tex.map : base.map; m.emissiveMap = tex?.emissiveMap || base.emissiveMap;
        m.userData.rest = { color: new THREE.Color("#ffffff"), emissive: new THREE.Color(tex?.emissiveMap ? "#ffffff" : "#000000") };
        m.emissiveIntensity = tex?.emissiveMap ? 1.3 : 1;
        m.roughness = s.rough ?? base.roughness; m.metalness = s.metal ?? base.metalness;
        if (m.metalness > 0.5) m.envMapIntensity = 1.4;
      }
      m.color.copy(m.userData.rest.color); m.emissive.copy(m.userData.rest.emissive);
      if (hadMaps[0] !== !!m.map || hadMaps[1] !== !!m.emissiveMap) m.needsUpdate = true;
    }
    // modèle entièrement différent : formes fixées sur les os, la tenue d'origine est masquée
    if (this.model) { for (const m of this.model.meshes) { m.removeFromParent(); m.geometry.dispose(); } for (const m of this.model.materials) m.dispose(); this.model = null; }
    const body = this.bodyMeshes ||= (() => { const l = []; this.pivot.traverse(o => { if (o.isSkinnedMesh) l.push(o); }); return l; })();
    if (s.model && this.bones?.Hips) { this.model = buildModel(s.model, this.bones); for (const b of body) b.visible = !this.model; }
    else for (const b of body) b.visible = true;
    this.flashMats = this.model ? this.model.materials : this.materials;
    for (const m of this.flashMats || []) m.userData.rest ??= { color: m.color.clone(), emissive: m.emissive.clone() };
    // accessoires : chapeaux, casques, sac… (purement visuels : la hitbox ne change pas)
    for (const a of this.accessories || []) a.removeFromParent();
    this.accessories = (s.acc || []).map(n => { const g = buildAccessory(n, s); this.root.add(g); return g; });
  }
  /** Les accessoires suivent la tête / le buste (repère calculé à partir des os). */
  updateAccessories() {
    const b = this.bones, list = this.extras?.length ? [...(this.accessories || []), ...this.extras.filter(e => e.visible)] : this.accessories;
    if (!list?.length || !b?.Head) return;
    b.Head.getWorldPosition(acP); (b.Neck || b.Spine2).getWorldPosition(acN);
    acU.subVectors(acP, acN).normalize();
    this.pivot.getWorldQuaternion(acQ); acF.set(0, 0, 1).applyQuaternion(acQ); acF.addScaledVector(acU, -acF.dot(acU)).normalize();
    acL.crossVectors(acU, acF); acM.makeBasis(acL, acU, acF); acQh.setFromRotationMatrix(acM);
    b.Spine2.getWorldPosition(acS); acU2.set(0, 1, 0).applyQuaternion(acQ);
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(acQr).invert();
    for (const a of list) {
      const at = a.userData.at;
      if (at === "head") { acT.copy(acP); a.quaternion.copy(acQr).multiply(acQh); }
      else { acT.copy(acS).addScaledVector(acF, at === "back" ? -0.17 : 0).addScaledVector(acU2, at === "back" ? -0.02 : 0.06); a.quaternion.copy(acQr).multiply(acQ); }
      a.position.copy(this.root.worldToLocal(acT));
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
  recoil() { this.recoilT = 0; if (WDEF[this.weapon]?.anim === "raise") this.raiseT = 0; }
  /** Gilet pare-balles visible quand le bouclier n'est pas vide. */
  setVest(on) {
    this.vestOn = !!on;
    if (on && !this.vest) { this.vest = buildVest(); this.root.add(this.vest); (this.extras ||= []).push(this.vest); }
    if (this.vest) this.vest.visible = this.vestOn;
  }
  /** Sac à dos cosmétique (caché le temps du jetpack). */
  setBag(id) {
    id = id || "none"; if (id === this.bagId) return; this.bagId = id;
    if (this.bag) { this.bag.removeFromParent(); this.bag.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.extras = (this.extras || []).filter(e => e !== this.bag); this.bag = null; }
    const b = buildBackpack(id); if (!b) return;
    this.bag = b; this.root.add(b); (this.extras ||= []).push(b);
  }
  /** Jetpack : apparaît dans le dos le temps de la poussée, puis disparaît. */
  showJetpack(t = 1) {
    if (!this.jetpack) { this.jetpack = buildJetpack(); this.root.add(this.jetpack); (this.extras ||= []).push(this.jetpack); }
    this.jetLeft = t; this.jetDur = t; this.jetpack.visible = true;
  }
  /** Point dans le dos (sortie des flammes du jetpack). */
  backWorld() { if (!this.jetpack?.visible) return null; return this.jetpack.localToWorld(new THREE.Vector3(0, -0.32, 0)); }
  handWorld(side = "Right") { return this.bones?.[side + "Hand"] ? this.bones[side + "Hand"].getWorldPosition(new THREE.Vector3()) : null; }
  land(k) { this.landT = 0; this.landK = Math.min(1, k); }
  flinch(side = 0) { this.flinchT = 0; this.flinchDir = side; }
  flash() { this.flashT = 0; }
  setAimPitch(p) { this.aimPitch = p; }
  setAiming(on) { this.aiming = on; }
  /** Direction du déplacement par rapport au regard (radians) : jambes orientées dans le sens de la marche, buste vers l'avant. */
  setMoveDir(a) { this.moveDir = a; }
  /** Objet tenu (type d'arme + mods visibles). */
  setWeapon(kind, mods = []) {
    this.weapon = kind || "fists"; this.weaponMods = mods || [];
    const key = this.weapon + "|" + this.weaponMods.join(",");
    if (key !== this.heldKey) {
      this.heldKey = key;
      if (this.held) this.held.removeFromParent();
      const D = WDEF[this.weapon];
      let it = null;
      if (D && D.hold && D.hold !== "none" && D.hold !== "heal") {
        it = this.itemCache.get(key);
        if (!it) { it = makeItem(this.weapon, this.weaponMods); this.itemCache.set(key, it); }
        this.root.add(it);
      }
      this.held = it;
      if (this.handMag) { this.handMag.removeFromParent(); this.handMag = null; }
      this.reloadState = null; this.remoteReload = null;
    }
    this.refreshHeld();
  }
  /** Soin en cours : "bandage", "kit" ou "" (l'animation s'adapte si on est accroupi). */
  setHealing(kind) {
    if (kind && !this.healing) this.healT = 0;
    this.healing = kind || "";
    if (this.healing && !this.healItems[this.healing]) { const it = makeItem(this.healing); this.root.add(it); this.healItems[this.healing] = it; }
    this.refreshHeld();
  }
  /** Compatibilité : progression simple du rechargement (0..1) ou -1. */
  setReload(k) { if (k < 0) this.reloadState = null; else this.reloadState = { mode: this.reloadState?.mode || "mag", k, phase: 0 }; }
  /** Rechargement du joueur local, piloté image par image : { mode: mag|shell|single|cylinder|rocket|pump, k, phase }. */
  setReloadState(st) { this.reloadState = st; }
  /** Rechargement d'un joueur distant (joué localement à partir de sa durée). */
  playReload(mode, dur, shells = 0, shellTime = 0) { this.remoteReload = { mode, start: performance.now(), dur, shells, shellTime }; }
  stopReload() { this.remoteReload = null; this.reloadState = null; }
  /** Attaque au corps-à-corps : stab | swing | slam. */
  attack(anim, dur) { this.attackT = 0; this.attackAnim = anim || "stab"; this.attackDur = dur || 0.35; }
  throwAnim() { this.throwT = 0; }
  setDown(on) { this.isDown = !!on; this.refreshHeld(); }
  setStunned(on) { this.stunned = !!on; }
  refreshHeld() {
    const hide = !!(this.ragdoll || this.overlay || this.healing || this.state === "climb" || this.state === "ladder" || this.isDown);
    if (this.held) this.held.visible = !hide && !(this.throwT >= 0 && this.throwT > 0.26);
    for (const k in this.healItems) this.healItems[k].visible = !this.ragdoll && k === this.healing;
  }
  setLean(forward, roll) { this.leanTarget = forward; this.rollTarget = roll; }
  /** Position du bout du canon (monde) : d'où partent les balles. */
  muzzleWorld(out) {
    if (this.held) { this.held.updateMatrixWorld(true); return this.held.localToWorld(out.copy(this.held.userData.muzzle)); }
    return this.bones?.RightHand ? this.bones.RightHand.getWorldPosition(out) : out.copy(this.root.position).setY(this.root.position.y + 1.4);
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
    this.updateAccessories();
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
    if (this.attackT >= 0) { this.attackT += dt; if (this.attackT > this.attackDur) this.attackT = -1; }
    if (this.throwT >= 0) { this.throwT += dt; if (this.throwT > 0.5) this.throwT = -1; }
    if (this.raiseT >= 0) { this.raiseT += dt; if (this.raiseT > 1.1) this.raiseT = -1; }
    if (this.jetLeft > 0) { // le jetpack arrive (grossit) puis repart (rétrécit)
      if (this.bag) this.bag.visible = this.jetLeft - dt <= 0;
      this.jetLeft -= dt; const e = this.jetDur - this.jetLeft, sc = Math.min(1, e / 0.12, Math.max(0, this.jetLeft) / 0.15);
      this.jetpack.scale.setScalar(Math.max(0.001, sc)); if (this.jetLeft <= 0) this.jetpack.visible = false;
    }
    this.downW += ((this.isDown ? 1 : 0) - this.downW) * Math.min(1, dt * 10);
    if (this.flashT >= 0) { // flash rouge quand on est touché (teinte : marche aussi sur les skins lumineux)
      this.flashT += dt; const k = Math.max(0, 1 - this.flashT / 0.18);
      for (const m of this.flashMats || this.materials) { const r = m.userData.rest; if (!r) continue; m.color.copy(r.color).lerp(flashRed, 0.75 * k); m.emissive.copy(r.emissive).lerp(flashRed, 0.6 * k); }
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
      // à reculons : l'animation de marche est jouée à l'envers ; de côté : le bassin pivote (voir applyBones)
      const back = Math.abs(this.moveDir || 0) > 2.1 && speed > 0.4;
      if (this.actions.Walk) this.actions.Walk.timeScale = back ? -ts : ts;
      if (this.actions.Run) this.actions.Run.timeScale = back ? -ts : ts;
      this.twist = (this.twist || 0) + ((speed > 0.4 && !back ? Math.max(-1.0, Math.min(1.0, this.moveDir || 0)) : back ? Math.max(-0.6, Math.min(0.6, Math.PI - Math.abs(this.moveDir)) * Math.sign(this.moveDir || 1) * -1) : 0) - (this.twist || 0)) * Math.min(1, dt * 8);
      this.idleT = (this.idleT || 0) + dt;
      this.mixer.update(dt);
    }

    // Corps entier : emote, accroupi, glissade, réception, inclinaison, réaction aux coups
    const pose = this.overlay ? emotePose(this.overlay.id, this.overlay.t) : null;
    const landDip = this.landT >= 0 ? Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * (0.08 + 0.17 * this.landK) : 0;
    this.lean += ((this.leanTarget || 0) - this.lean) * Math.min(1, dt * 6);
    this.roll += ((this.rollTarget || 0) - this.roll) * Math.min(1, dt * 6);
    const flinch = this.flinchT >= 0 ? Math.sin(Math.min(1, this.flinchT / 0.35) * Math.PI) : 0;
    this.drop = 0.42 * this.crouchW + 0.5 * this.slideW + landDip;
    this.pivot.position.y = HIP + ((pose?.bob || 0) - (pose?.drop || 0)) * this.overlayW - this.drop;
    this.pivot.rotation.set(this.lean * (1 - this.slideW) + 0.22 * this.crouchW - 0.45 * this.slideW - 0.3 * flinch + landDip * 0.8 + (pose?.pitch || 0) * this.overlayW,
      ((pose?.sway || 0) + (pose?.spin || 0)) * this.overlayW, this.roll + flinch * this.flinchDir * 0.25, "YXZ");
    if (this.downW > 0.01) { // à terre (coup de poêle, coussin) : allongé sur le dos, plus difficile à viser
      this.pivot.position.y = lerp(this.pivot.position.y, 0.3, this.downW);
      this.pivot.rotation.x = lerp(this.pivot.rotation.x, -1.42, this.downW);
    }
    if (this.stunned) this.pivot.rotation.z += Math.sin(performance.now() * 0.045) * 0.035;

    if (!this.mixer) return;
    let p = null, w = 0;
    if (this.overlay) { p = pose; w = this.overlayW; }
    else if (this.state === "climb") { p = climbPose(this.climbT); w = 1; }
    else if (this.state === "ladder") { p = ladderPose(this.root.position.y * Math.PI / 0.6); w = 1; this.pivot.rotation.x += 0.1; }
    else if (this.airW > 0.01) { p = this.state === "fall" && this.airT > 0.5 ? fallPose(this.airT) : JUMP_POSE; w = this.airW * 0.85; }
    else if (this.healW > 0.01) { p = healPose(this.healT, this.healing); w = this.healW; }
    this.applyBones(p, w);
    this.updateAccessories();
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

    // Marche de côté : bassin et jambes tournés vers le déplacement, buste qui reste face au regard
    if (!this.overlay && b.Hips && b.Spine && Math.abs(this.twist || 0) > 0.02 && !this.ragdoll) {
      vRight.set(0, 1, 0);
      qA.setFromAxisAngle(vRight, this.twist); b.Hips.getWorldQuaternion(qB); qB.premultiply(qA);
      b.Hips.parent.getWorldQuaternion(qA).invert(); b.Hips.quaternion.copy(qA.multiply(qB)); b.Hips.updateMatrixWorld(true);
      qA.setFromAxisAngle(vRight, -this.twist * 0.9); b.Spine.getWorldQuaternion(qB); qB.premultiply(qA);
      b.Spine.parent.getWorldQuaternion(qA).invert(); b.Spine.quaternion.copy(qA.multiply(qB)); b.Spine.updateMatrixWorld(true);
      this.pivot.getWorldQuaternion(qC);
    }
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
      if (!this.held) { limb("Right", "Arm", "ForeArm", "Hand", [V(-0.3, -0.75, 0.55), V(-0.1, -0.2, 1)], this.crouchW * 0.6); limb("Left", "Arm", "ForeArm", "Hand", [V(0.3, -0.75, 0.55), V(0.1, -0.2, 1)], this.crouchW * 0.6); }
    }
    // Glissade : jambe avant tendue, jambe arrière pliée, main au sol
    if (this.slideW > 0.01 && !this.ragdoll) {
      legIK("Right", footAt(-0.16, 0.1, 0.95), this.slideW);
      legIK("Left", footAt(0.18, 0.08, 0.15), this.slideW);
      limb("Left", "Arm", "ForeArm", "Hand", [V(0.6, -0.6, -0.4), V(0.2, -1, -0.2)], this.slideW);
      if (!this.held) limb("Right", "Arm", "ForeArm", "Hand", [V(-0.4, 0.15, 0.85), V(-0.1, 0.4, 1)], this.slideW);
    }
    // Réception de saut : genoux qui plient
    if (this.landT >= 0 && this.crouchW < 0.5 && this.slideW < 0.5) {
      const k = Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * (0.4 + this.landK * 0.6);
      legIK("Right", footAt(-0.12, 0.09, 0.08), k); legIK("Left", footAt(0.12, 0.09, -0.02), k);
    }
    if (this.punchT >= 0 && !this.ragdoll && !this.held) {
      const k = Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI), s = this.punchSide;
      const hit = s > 0 ? "Right" : "Left", guard = s > 0 ? "Left" : "Right", x = s > 0 ? -1 : 1;
      limb(hit, "Arm", "ForeArm", "Hand", [V(0.1 * x, 0.22, 1), V(-0.05 * x, 0.18, 1)], k);
      limb(guard, "Arm", "ForeArm", "Hand", [V(-0.35 * x, -0.45, 0.6), V(0.3 * x, 0.65, 0.6)], 0.8);
      this.pivot.rotation.y += -0.35 * k * s;
    }
    this.applyHold(b);
  }

  /** État du rechargement en cours (joueur local : fourni par le jeu ; joueur distant : rejoué à partir de sa durée). */
  currentReload() {
    if (this.reloadState) return this.reloadState;
    const r = this.remoteReload; if (!r) return null;
    const el = (performance.now() - r.start) / 1000;
    if (el >= r.dur) { this.remoteReload = null; return null; }
    if (r.mode === "shell") {
      const shellsT = r.shells * r.shellTime;
      if (el < shellsT) return { mode: "shell", k: el / r.dur, phase: (el / r.shellTime) % 1 };
      return { mode: "pump", k: Math.min(1, (el - shellsT) / Math.max(0.05, r.dur - shellsT)), phase: 0 };
    }
    return { mode: r.mode, k: el / r.dur, phase: 0 };
  }

  /** Arme en main : l'arme est placée contre le buste / l'épaule, puis les bras viennent la tenir (IK),
   *  la main s'oriente sur la poignée et les doigts se referment dessus. */
  applyHold(b) {
    if (!b?.RightHand) return;
    this.refreshHeld();
    if (this.healing) { this.placeInPalm(this.healItems[this.healing], DRINKS.has(this.healing) ? "Right" : "Left"); return; }
    const it = this.held; if (!it || !it.visible) return;
    const D = WDEF[this.weapon] || {}, ud = it.userData, hold = D.hold || "1h";
    const melee = D.arch === "melee" || D.arch === "throw";
    const sprint = this.state === "sprint" && !this.aiming;
    // repère du buste (entre les épaules)
    b.RightArm.getWorldPosition(hShR); b.LeftArm.getWorldPosition(hShL);
    hChest.addVectors(hShR, hShL).multiplyScalar(0.5);
    hRight.subVectors(hShR, hShL).normalize();
    this.pivot.getWorldQuaternion(hQ); hUp.set(0, 1, 0).applyQuaternion(hQ); hUp.addScaledVector(hRight, -hUp.dot(hRight)).normalize();
    hFwd.crossVectors(hUp, hRight).normalize();
    const ap = this.aimPitch;
    let ox, oy, oz, pitch, yaw = 0, roll = 0, aimFrame = false;
    if (hold === "2h") {
      if (this.aiming) { ox = 0.03; oy = -0.1; oz = 0.18; pitch = ap; aimFrame = true; }
      else if (sprint) { ox = 0.07; oy = -0.26; oz = 0.08; pitch = -0.6; yaw = 0.72; }
      else { ox = 0.07; oy = -0.19; oz = 0.15; pitch = -0.22 + ap * 0.35; yaw = 0.36; }
    } else if (hold === "bat") { ox = 0.15; oy = -0.12; oz = 0.12; pitch = 2.15; yaw = -0.25; }
    else if (this.aiming && !melee) { ox = 0.035; oy = -0.08; oz = 0.41; pitch = ap; aimFrame = true; }
    else if (sprint) { ox = 0.2; oy = -0.46; oz = 0.13; pitch = -1.1; }
    else { ox = 0.21; oy = -0.4; oz = 0.24; pitch = melee ? (this.weapon === "pan" ? 0.45 : -0.05) : -0.45 + ap * 0.35; }
    // attaques au corps-à-corps
    if (this.attackT >= 0) {
      const t = Math.min(1, this.attackT / this.attackDur), k = Math.sin(t * Math.PI);
      aimFrame = false;
      if (this.attackAnim === "stab") { oz += 0.32 * k; oy += 0.07 * k; pitch = -0.05 + 0.1 * k; yaw = 0; }
      else if (this.attackAnim === "slam") {
        const up = ease(seg(t, 0, 0.3)), down = ease(seg(t, 0.3, 0.6)), back = ease(seg(t, 0.6, 1));
        pitch = lerp(lerp(lerp(0.45, 1.8, up), -0.7, down), 0.45, back);
        oy = lerp(lerp(lerp(-0.4, -0.02, up), -0.36, down), -0.4, back);
        oz = lerp(lerp(lerp(0.24, 0.08, up), 0.46, down), 0.24, back);
      } else if (hold === "bat") {
        const w = ease(seg(t, 0, 0.25)), sw = ease(seg(t, 0.25, 0.7)), f = ease(seg(t, 0.7, 1));
        pitch = lerp(lerp(lerp(2.15, 2.5, w), 0.05, sw), -0.25, f); yaw = lerp(lerp(lerp(-0.25, -0.7, w), 1.0, sw), 1.25, f);
        ox = lerp(0.15, -0.02, sw); oz = lerp(0.12, 0.36, sw) - 0.08 * f; oy = lerp(-0.12, -0.26, sw);
      } else { // matraque : coup en diagonale
        const sw = ease(t); yaw = lerp(-0.9, 1.0, sw); pitch = 0.35 - 0.5 * sw; ox = 0.21 - 0.26 * sw; oz = 0.24 + 0.2 * k; oy = -0.3 + 0.05 * k;
      }
    }
    // lancer (grenade, couteau, poêle)
    if (this.throwT >= 0) {
      const t = Math.min(1, this.throwT / 0.45), w = ease(seg(t, 0, 0.5)), rl2 = ease(seg(t, 0.5, 1));
      ox = 0.24; oy = lerp(lerp(-0.4, -0.02, w), -0.25, rl2); oz = lerp(lerp(0.24, -0.16, w), 0.5, rl2); pitch = lerp(lerp(0, 1.2, w), -0.4, rl2); yaw = 0; aimFrame = false;
    }
    // recul
    const rec = this.recoilT >= 0 ? Math.sin(Math.min(1, this.recoilT / 0.18) * Math.PI) : 0;
    const heavy = D.cat === "shotgun" || D.cat === "sniper" || D.cat === "launcher";
    oz -= rec * (heavy ? 0.07 : 0.04); pitch += rec * (heavy ? 0.3 : 0.16);
    // Nan Midas : pose de duel, bras tendu ; au tir, le bras part vers le ciel puis redescend lentement
    if (D.anim === "raise" && this.attackT < 0 && this.throwT < 0) {
      if (this.aiming) { ox = 0.09; oy = -0.02; oz = 0.56; pitch = ap; aimFrame = true; }
      else if (!sprint) { ox = 0.2; oy = -0.16; oz = 0.42; pitch = -0.1 + ap * 0.5; }
      if (this.raiseT >= 0) {
        const t = this.raiseT, up = t < 0.12 ? ease(t / 0.12) : 1 - ease(Math.min(1, Math.max(0, t - 0.35) / 0.75));
        pitch += 1.35 * up; oy += 0.42 * up; oz -= 0.12 * up; roll = -0.25 * up;
      }
    }
    // rechargement : l'arme pivote sur le côté pendant que la main gauche travaille
    const rl = melee ? null : this.currentReload();
    if (rl) {
      const sn = rl.mode === "pump" ? 0.4 : Math.sin(Math.min(1, rl.k) * Math.PI);
      roll = (rl.mode === "cylinder" ? -0.9 : rl.mode === "shell" || rl.mode === "pump" ? -0.55 : rl.mode === "single" ? -0.25 : 0.45) * (rl.mode === "shell" ? 1 : sn);
      if (this.aiming && rl.mode !== "single") { aimFrame = false; ox = 0.11; oy = -0.27; oz = 0.25; pitch = 0.1; yaw = 0.15; }
      else if (!this.aiming) pitch = lerp(pitch, 0.12, rl.mode === "shell" ? 1 : sn);
    }
    // repère de l'arme (avant / haut / gauche)
    hGR.copy(hRight).applyAxisAngle(hUp, yaw); hGF.copy(hFwd).applyAxisAngle(hUp, yaw).applyAxisAngle(hGR, pitch).normalize();
    hGU.crossVectors(hGR, hGF).normalize(); hGR.crossVectors(hGF, hGU).normalize();
    if (aimFrame) {
      hAimU.copy(hUp).applyAxisAngle(hRight, ap); hAimF.copy(hFwd).applyAxisAngle(hRight, ap);
      hGrip.copy(hChest).addScaledVector(hRight, ox).addScaledVector(hAimU, oy).addScaledVector(hAimF, oz);
    } else hGrip.copy(hChest).addScaledVector(hRight, ox).addScaledVector(hUp, oy).addScaledVector(hFwd, oz);
    hGX.copy(hGR).negate();
    hM.makeBasis(hGX, hGU, hGF); hQg.setFromRotationMatrix(hM);
    if (roll) hQg.multiply(hQ2.setFromAxisAngle(hTmp.set(0, 0, 1), roll));
    this.root.updateMatrixWorld(true);
    it.position.copy(this.root.worldToLocal(hTmp.copy(hGrip)));
    this.root.getWorldQuaternion(hQ).invert(); it.quaternion.copy(hQ).multiply(hQg);
    it.updateMatrixWorld(true);
    hM2.extractRotation(it.matrixWorld); hGX.setFromMatrixColumn(hM2, 0); hGU.setFromMatrixColumn(hM2, 1); hGF.setFromMatrixColumn(hM2, 2);
    this.animateParts(it, rl);
    // main droite : sur la poignée (ou sur la culasse pendant le réarmement d'un sniper)
    const boltPhase = !!(rl && rl.mode === "single" && ud.bolt && (rl.k < 0.3 || rl.k > 0.7));
    if (boltPhase) ud.bolt.getWorldPosition(hPalm); else hPalm.copy(hGrip);
    if (melee || hold === "bat") { hF.copy(hGX).multiplyScalar(0.9).addScaledVector(hGU, -0.35).normalize(); hS.copy(hGF).negate(); }
    else { hF.copy(hGX).multiplyScalar(0.85).addScaledVector(hGF, 0.35).addScaledVector(hGU, -0.25).normalize(); hS.copy(hGU).multiplyScalar(-0.95).addScaledVector(hGF, -0.3).normalize(); }
    this.gripHand("Right", hPalm, hF, hS, melee || hold === "bat" ? CURL.handle : boltPhase ? CURL.hold : CURL.grip, true);
    // main gauche : garde-main (deux mains), manche (batte), en coupe sous le pistolet en visée
    let lPalm = null, curlL = CURL.fore;
    if (hold === "2h" && ud.fore != null) { lPalm = it.localToWorld(gP.set(0, -0.04, ud.fore)); hF.copy(hGX).multiplyScalar(-0.75).addScaledVector(hGU, 0.6).normalize(); hS.copy(hGF).negate(); }
    else if (hold === "bat") { lPalm = it.localToWorld(gP.set(0, 0, -0.1)); hF.copy(hGX).multiplyScalar(-0.9).addScaledVector(hGU, -0.3).normalize(); hS.copy(hGF).negate(); curlL = CURL.handle; }
    else if (hold === "1h" && this.aiming && !melee) {
      lPalm = gP.copy(hGrip).addScaledVector(hGX, 0.035).addScaledVector(hGU, -0.045).addScaledVector(hGF, -0.005);
      hF.copy(hGX).multiplyScalar(-0.6).addScaledVector(hGU, 0.3).addScaledVector(hGF, 0.5).normalize(); hS.copy(hGU).multiplyScalar(-0.8).addScaledVector(hGF, -0.2).normalize(); curlL = CURL.cup;
    }
    // rechargement : trajet de la main gauche (chargeur, cartouches, roquette…)
    if (rl) {
      const pouch = hTmp.copy(hChest).addScaledVector(hRight, -0.06).addScaledVector(hUp, -0.5).addScaledVector(hFwd, 0.1).clone();
      const well = ud.mag ? ud.mag.getWorldPosition(new THREE.Vector3()) : ud.port ? it.localToWorld(ud.port.clone()) : it.localToWorld(new THREE.Vector3(0, -0.06, 0.12));
      const port = ud.port ? it.localToWorld(ud.port.clone()) : well.clone();
      const handle = it.localToWorld(new THREE.Vector3(0.03, 0.08, 0.05));
      const rest = lPalm ? lPalm.clone() : hTmp2.copy(hGrip).addScaledVector(hGU, -0.12).addScaledVector(hGF, 0.05).clone();
      let target = null;
      if (rl.mode === "shell") { const ph = rl.phase; target = ph < 0.5 ? pouch.lerp(port, ease(ph / 0.5)) : port.clone().lerp(pouch, ease((ph - 0.5) / 0.5)); }
      else if (rl.mode === "pump") target = it.localToWorld(new THREE.Vector3(0, -0.04, (ud.fore || 0.3) - 0.07 * Math.sin(rl.k * Math.PI)));
      else {
        const k = rl.k, end = rl.mode === "single" || rl.mode === "rocket" ? port : handle;
        if (k < 0.2) target = rest.clone().lerp(well, ease(k / 0.2));
        else if (k < 0.45) target = well.clone().lerp(pouch, ease((k - 0.2) / 0.25));
        else if (k < 0.68) target = pouch.clone().lerp(well, ease((k - 0.45) / 0.23));
        else if (k < 0.85) target = well.clone().lerp(end, ease((k - 0.68) / 0.17));
        else target = end.clone().lerp(rest, ease((k - 0.85) / 0.15));
      }
      lPalm = target; hF.copy(hGX).multiplyScalar(-0.6).addScaledVector(hGU, 0.5).normalize(); hS.copy(hGF).negate(); curlL = CURL.hold;
      this.updateHandMag(it, rl, lPalm);
    } else if (this.handMag) this.handMag.visible = false;
    if (lPalm) this.gripHand("Left", lPalm, hF, hS, curlL, false);
  }

  /** Pièces mobiles de l'arme : culasse, pompe, chargeur, munition visible dans le canon. */
  animateParts(it, rl) {
    const ud = it.userData;
    if (ud.bolt) { const h = ud.bolt.userData.home, k = rl && rl.mode === "single" ? (rl.k < 0.3 ? ease(rl.k / 0.3) : rl.k > 0.7 ? 1 - ease((rl.k - 0.7) / 0.3) : 1) : 0; ud.bolt.position.set(h.x, h.y, h.z - 0.07 * k); }
    if (ud.pump) { const h = ud.pump.userData.home, k = rl && rl.mode === "pump" ? Math.sin(rl.k * Math.PI) : 0; ud.pump.position.set(h.x, h.y, h.z - 0.08 * k); }
    if (ud.mag) ud.mag.visible = !(rl && (rl.mode === "mag" || rl.mode === "cylinder") && rl.k > 0.2 && rl.k < 0.68);
    if (ud.payload) ud.payload.visible = !(rl && rl.k < 0.7 && rl.mode !== "shell" && rl.mode !== "pump");
  }
  /** Chargeur tenu dans la main gauche pendant l'échange. */
  updateHandMag(it, rl, palm) {
    const mag = it.userData.mag;
    const show = mag && palm && (rl.mode === "mag" || rl.mode === "cylinder") && rl.k > 0.2 && rl.k < 0.68;
    if (!show) { if (this.handMag) this.handMag.visible = false; return; }
    if (!this.handMag || this.handMag.userData.src !== mag) { this.handMag?.removeFromParent(); this.handMag = mag.clone(); this.handMag.userData.src = mag; this.root.add(this.handMag); }
    this.handMag.visible = true;
    this.handMag.position.copy(this.root.worldToLocal(palm.clone()));
    this.handMag.quaternion.copy(it.quaternion);
  }
  /** Place la main (paume au point "palm"), l'oriente (doigts F, index→auriculaire S) et referme les doigts. */
  gripHand(side, palm, F, S, curl, isRight) {
    const hand = this.bones[side + "Hand"]; if (!hand) return;
    const N = hN.crossVectors(isRight ? S : F, isRight ? F : S).normalize(); // normale de la paume (vers l'objet)
    hWrist.copy(palm).addScaledVector(F, -this.palmDist).addScaledVector(N, -0.028);
    this.armIK(side, hWrist, isRight);
    this.orientHand(side, F, S);
    this.curlFingers(side, curl, isRight);
  }
  /** IK à deux os pour le bras : le poignet va sur "target", coude vers le bas et l'extérieur. */
  armIK(side, target, isRight) {
    const b = this.bones, up = b[side + "Arm"], el = b[side + "ForeArm"], hand = b[side + "Hand"];
    if (!up || !el || !hand) return;
    const [L1, L2] = this.armLen;
    up.getWorldPosition(aS);
    aD.subVectors(target, aS); let d = aD.length(); d = Math.max(0.05, Math.min(d, (L1 + L2) * 0.999)); aD.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    aH.copy(hRight).multiplyScalar(isRight ? 0.55 : -0.55).addScaledVector(hUp, -0.85);
    aH.addScaledVector(aD, -aH.dot(aD)).normalize();
    aE.copy(aS).addScaledVector(aD, a).addScaledVector(aH, h);
    rawAim(up, el, aT.subVectors(aE, aS).normalize());
    el.getWorldPosition(aS); rawAim(el, hand, aT.subVectors(target, aS).normalize());
  }
  /** Tourne la main pour que ses doigts pointent selon F et que l'axe index→auriculaire suive S. */
  orientHand(side, F, S) {
    const b = this.bones, hand = b[side + "Hand"], mid = b[side + "HandMiddle1"], idx = b[side + "HandIndex1"], pin = b[side + "HandPinky1"];
    if (!mid || !idx || !pin) return;
    hand.getWorldPosition(oA); mid.getWorldPosition(oB); oF0.subVectors(oB, oA).normalize();
    idx.getWorldPosition(oA); pin.getWorldPosition(oB); oS0.subVectors(oB, oA); oS0.addScaledVector(oF0, -oS0.dot(oF0)).normalize();
    oS1.copy(S).addScaledVector(F, -S.dot(F)).normalize();
    oM0.makeBasis(oF0, oS0, oT.crossVectors(oF0, oS0)); oM1.makeBasis(F, oS1, oT2.crossVectors(F, oS1));
    oQ0.setFromRotationMatrix(oM0); oQ1.setFromRotationMatrix(oM1); oQ1.multiply(oQ0.invert());
    hand.getWorldQuaternion(oQ2); oQ2.premultiply(oQ1);
    hand.parent.getWorldQuaternion(oQ0).invert(); hand.quaternion.copy(oQ0.multiply(oQ2)); hand.updateMatrixWorld(true);
  }
  /** Referme chaque phalange vers la paume. */
  curlFingers(side, curl, isRight) {
    const fs = this.fingersSet ||= {};
    if (this.lod && fs[side] === this.weapon) return; // de loin : doigts posés une fois, pas recalculés
    fs[side] = this.lod ? this.weapon : "";
    const b = this.bones, hand = b[side + "Hand"], mid = b[side + "HandMiddle1"], idx = b[side + "HandIndex1"], pin = b[side + "HandPinky1"];
    if (!mid || !idx || !pin) return;
    hand.getWorldPosition(oA); mid.getWorldPosition(oB); oF0.subVectors(oB, oA).normalize();
    idx.getWorldPosition(oA); pin.getWorldPosition(oB); oS0.subVectors(oB, oA).normalize();
    const N = isRight ? oN.crossVectors(oS0, oF0).normalize() : oN.crossVectors(oF0, oS0).normalize();
    for (const name of [...FINGERS, "Thumb"]) {
      const angles = curl[name]; if (!angles) continue;
      for (let j = 0; j < angles.length; j++) {
        const bone = b[`${side}Hand${name}${j + 1}`]; if (!bone) break;
        const child = b[`${side}Hand${name}${j + 2}`] || bone.children.find(c => c.isBone);
        if (!child) continue;
        bone.getWorldPosition(oA); child.getWorldPosition(oB);
        const f = oT.subVectors(oB, oA); if (f.lengthSq() < 1e-12) continue; f.normalize();
        const axis = oT2.crossVectors(f, N); if (axis.lengthSq() < 1e-10) continue; axis.normalize();
        oQ1.setFromAxisAngle(axis, angles[j]);
        bone.getWorldQuaternion(oQ2); oQ2.premultiply(oQ1);
        bone.parent.getWorldQuaternion(oQ0).invert(); bone.quaternion.copy(oQ0.multiply(oQ2)); bone.updateMatrixWorld(true);
      }
    }
  }
  /** Objet de soin dans la paume (bandage, kit). */
  placeInPalm(item, side) {
    const b = this.bones; if (!item || !b) return;
    const hand = b[side + "Hand"], mid = b[side + "HandMiddle1"], idx = b[side + "HandIndex1"], pin = b[side + "HandPinky1"];
    if (!hand || !mid || !idx || !pin) return;
    hand.getWorldPosition(oA); mid.getWorldPosition(oB); oF0.subVectors(oB, oA).normalize();
    oT.copy(oA).addScaledVector(oF0, this.palmDist);
    idx.getWorldPosition(oA); pin.getWorldPosition(oB); oS0.subVectors(oB, oA); oS0.addScaledVector(oF0, -oS0.dot(oF0)).normalize();
    oN.crossVectors(side === "Right" ? oS0 : oF0, side === "Right" ? oF0 : oS0).normalize();
    oT.addScaledVector(oN, 0.04);
    oT2.crossVectors(oN, oS0).normalize();
    oM0.makeBasis(oT2, oN, oS0); oQ1.setFromRotationMatrix(oM0);
    this.root.updateMatrixWorld(true);
    item.position.copy(this.root.worldToLocal(oT.clone()));
    this.root.getWorldQuaternion(oQ0).invert(); item.quaternion.copy(oQ0).multiply(oQ1);
  }

  dispose() { if (this.model) { for (const m of this.model.meshes) m.geometry.dispose(); for (const m of this.model.materials) m.dispose(); } this.root.removeFromParent(); this.mixer?.stopAllAction(); for (const m of this.materials || []) m.dispose(); this.itemCache.clear(); for (const a of this.accessories || []) a.removeFromParent(); }
}

/** Petite illustration SVG pour les cartes de skin. */
/** Silhouette du skin pour la grille (remplie avec le motif du skin). */
let artSeq = 0;
export function skinArt(id) {
  // identifiant unique : un motif défini dans un onglet caché ne s'afficherait pas ailleurs
  const sk = SKIN_BY_ID[id] || SKIN_BY_ID.default, sw = skinSwatch(sk), pid = "sk_" + sk.id + "_" + (++artSeq);
  const fill = sw ? `url(#${pid})` : "#8b8f7c";
  return `<svg viewBox="0 0 60 120">${sw ? `<defs><pattern id="${pid}" patternUnits="userSpaceOnUse" width="60" height="60"><image href="${sw}" width="60" height="60"/></pattern></defs>` : ""}
  <g fill="${fill}" stroke="rgba(0,0,0,0.35)" stroke-width="1"><circle cx="30" cy="14" r="10"/><rect x="18" y="27" width="24" height="42" rx="8"/>
  <rect x="8" y="29" width="9" height="36" rx="4.5"/><rect x="43" y="29" width="9" height="36" rx="4.5"/>
  <rect x="19" y="68" width="10" height="46" rx="5"/><rect x="31" y="68" width="10" height="46" rx="5"/></g></svg>`;
}

// ---------- Gilet pare-balles et jetpack (fixés au buste par updateAccessories) ----------
function buildVest() {
  const g = new THREE.Group(); g.userData.at = "chest";
  const cloth = new THREE.MeshStandardMaterial({ color: 0x3a4630, roughness: 0.85 }), plate = new THREE.MeshStandardMaterial({ color: 0x2a3224, roughness: 0.7, metalness: 0.2 });
  const strap = new THREE.MeshStandardMaterial({ color: 0x1c1f1a, roughness: 0.9 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
  add(new THREE.BoxGeometry(0.44, 0.46, 0.06), cloth, 0, -0.14, 0.13);   // devant
  add(new THREE.BoxGeometry(0.44, 0.46, 0.06), cloth, 0, -0.14, -0.15);  // dos
  add(new THREE.BoxGeometry(0.06, 0.4, 0.26), cloth, 0.22, -0.16, -0.01); add(new THREE.BoxGeometry(0.06, 0.4, 0.26), cloth, -0.22, -0.16, -0.01);
  add(new THREE.BoxGeometry(0.3, 0.26, 0.03), plate, 0, -0.08, 0.17);
  for (const x of [-0.12, 0, 0.12]) add(new THREE.BoxGeometry(0.09, 0.1, 0.05), plate, x, -0.3, 0.18); // poches
  add(new THREE.BoxGeometry(0.08, 0.04, 0.3), strap, 0.13, 0.1, -0.01); add(new THREE.BoxGeometry(0.08, 0.04, 0.3), strap, -0.13, 0.1, -0.01);
  g.visible = false; return g;
}
function buildJetpack() {
  const g = new THREE.Group(); g.userData.at = "back";
  const body = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.35, metalness: 0.8 }), red = new THREE.MeshStandardMaterial({ color: 0xd8282c, roughness: 0.5 });
  const noz = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.4, metalness: 0.8, emissive: 0xff6a00, emissiveIntensity: 0.6 });
  for (const x of [-0.1, 0.1]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 12), body); t.position.set(x, -0.08, -0.05); g.add(t);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), red); c.position.set(x, 0.13, -0.05); g.add(c);
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.1, 10), noz); n.position.set(x, -0.33, -0.05); g.add(n);
  }
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.03), red); plate.position.set(0, -0.06, 0.04); g.add(plate);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.visible = false; return g;
}
