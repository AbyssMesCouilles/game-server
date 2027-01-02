import { resetTravel, saveTravel, travelBody, travelBones } from "./rotationPose.js";
import { fitBreeze, gust, accessoryGust } from "./breeze.js";
// Personnage humain semi-réaliste (modèle "Soldier" des exemples three.js, animé).
// Par-dessus les animations du modèle, des poses procédurales ajoutent : emotes, escalade, coups, accroupi
// (IK des jambes : les pieds restent au sol), glissade, soin, pistolet en main, inclinaisons, ragdoll.
import * as THREE from "three";
import { idleId, lobbyPose } from "./lobbyPose.js";
import { lobbyProps } from "./lobbyProps.js";
import { robeLongue } from "./lobbyAttitudes.js";
import { markRest, resetFit } from "./rig.js";
import { poseHand } from "./hands.js";
import { Melange } from "./melange.js";
import { guardHands } from "./guard.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { makeItem, umbrellaClear } from "./items.js";
import { POMPE, TEMPS, animePompe, bascule, cloche, coursePompe, animePiece, mainGauche, navette, tient } from "./rechargement.js";
import { jette } from "./objetsJetes.js";
import { specialTracks, DROP } from "./specialTracks.js";
import { faceTarget, easeFace, applyFace, newFace, EXPR, idleFace } from "./faces.js";
import { stageEffects, stagePose } from "./stageEmotes.js";
import { ATELIER_EMOTES, atelierEffects, atelierPose } from "./sugarAtelierEmotes.js";
import { SPECTACLE_EMOTES, spectacleEffects, spectaclePose } from "./sugarSpectacle.js";
import { V3_EMOTES, v3Effects, v3Pose } from "./vague3/emotes.js";
import { DEMANDE_EMOTES, demandeEffects, demandePose } from "./demandeEmotes.js";
import { acquireBike, RIDE, TAILPIPES } from "./motorbike.js";
import { fuse } from "./surface.js";
import { anneau, nappe, zone } from "./auSol.js";
import { solSous, suitSol } from "./solVisible.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import WDATA from "../../shared/weapons.json";
const WDEF = WDATA.weapons;

const MODEL_URL = "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb";
const HIP = 0.95; // hauteur du centre du corps (pivot de rotation)
let template = null;

export async function loadCharacterAssets(onProgress) {
  try {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL, e => e.total && onProgress?.(e.loaded / e.total));
    gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    markRest(gltf.scene); // place d'origine des os : les tenues ajustent les proportions (bras, épaules, mains)
    // Seules les hanches se déplacent dans les animations : les 150 autres pistes de position et d'échelle répétaient la même valeur.
    for (const c of gltf.animations) c.tracks = c.tracks.filter(t => t.name.endsWith(".quaternion") || /Hips\.position$/.test(t.name));
    template = { scene: gltf.scene, clips: gltf.animations };
  } catch (e) {
    console.warn("Modèle non chargé, personnage de secours utilisé.", e);
    template = null;
  }
}

// ---------- Skins : motif, matière et accessoires (skins.js) ----------
import { mergeBody } from "./crowd.js";
import { balanceGroin } from "./cochons.js";
import { SCULPTEES, chargeArme, prete } from "./armes3d.js";
import { cachedAccessory, cacheAccessory } from "./outfitBatch.js";
import { SKINS, SKIN_BY_ID, skinTextures, releaseSkinTextures, setSkinBudget, skinSwatch, buildAccessory, buildModel, rendModele, buildEvo, buildBackpack, teteDe, baseSkinId, skinStyleOf, SKIN_STYLES } from "./skins.js";
export { SKINS, skinSwatch };
let skinSize = 512;
// Tenues hors casier (gardes du mode Braquage) : un module peut fournir la fiche d'un identifiant « g:… » et son corps.
// La fiche ressemble à un skin ; build(bones) renvoie la même chose que buildModel (skins.js).
let castSkin = null;
export function useCast(fn) { castSkin = fn; }
export function setSkinSize(size) { skinSize = size; setSkinBudget(size); }
/** Définition voulue en ce moment pour les motifs des tenues (réglage « Textures »). */
export const tailleTenues = () => skinSize;

export const EMOTES = [
  ...DEMANDE_EMOTES,
  { id: "wave", label: "Coucou", icon: "👋", dur: 2.4 },
  { id: "dance", label: "Danse", icon: "🕺", dur: 8, music: true },
  { id: "mdr", label: "MDRRR", icon: "🤣", dur: 3.2, music: true },
  { id: "takel", label: "Take the L", icon: "🫵", dur: 4, music: true },
  { id: "pullups", label: "Tractions", icon: "🧗", dur: 5 },
  { id: "sit", label: "Assis", icon: "🪑", dur: 7 },
  { id: "moonwalk", label: "Moonwalk", icon: "🌙", dur: 4, music: true },
  // boutique
  { id: "dj", label: "Air DJ", icon: "🎧", dur: 8, music: true, quest: true, shop: true },
  { id: "chicken", label: "Danse du poulet", icon: "🐔", dur: 5, quest: true, shop: true },
  { id: "zombie", label: "Démarche zombie", icon: "🧟", dur: 5, quest: true, shop: true },
  { id: "boxe", label: "Shadow boxing", icon: "🥊", dur: 4, quest: true, shop: true },
  { id: "selfie", label: "Selfie", icon: "🤳", dur: 3, quest: true, shop: true },
  // spéciales de la semaine (boutique)
  ...specialTracks,
  { id: "shootingstars", label: "Shooting Stars", icon: "🌠", dur: 600, music: true, quest: true, shop: true, weekly: true, loop: true, rar: "super" },
  { id: "fukjerk", label: "FUKJERK", icon: "🍑", dur: 22.8, music: true, quest: true, shop: true, weekly: true, rar: "super" },
  { id: "ifyouknow", label: "If You Know", icon: "🌹", dur: 15.6, music: true, quest: true, shop: true, weekly: true, rar: "super" },
  { id: "x2x4x8", label: "X2, X4, X8", icon: "🕊️", dur: 8.9, music: true, quest: true, shop: true, weekly: true, rar: "super" },
  { id: "longwayhome", label: "Long Way Home", icon: "🏍️", dur: 22, music: true, quest: true, shop: true, weekly: true, rar: "super" },
  { id: "check", label: "Check", icon: "🕶️", dur: 30.4, music: true, quest: true, shop: true, weekly: true, rar: "super" },
  { id: "twist", label: "Twist", icon: "🌀", dur: 6, music: true, quest: true, shop: true },
  { id: "lasso", label: "Lasso", icon: "🤠", dur: 4.5, quest: true, shop: true },
  { id: "mime", label: "Mur invisible", icon: "🤚", dur: 5, quest: true, shop: true },
  { id: "sprintplace", label: "Sprint sur place", icon: "🏃", dur: 4, quest: true, shop: true },
  { id: "hula", label: "Hula hoop", icon: "⭕", dur: 6, music: true, quest: true, shop: true },
  { id: "salto", label: "Salto arrière", icon: "🤸", dur: 1.6, quest: true, shop: true },
  { id: "dab", label: "Dab", icon: "🙅", dur: 2.6, quest: true },
  { id: "fingerguns", label: "Pistolets à doigts", icon: "👉", dur: 3, quest: true },
  { id: "airpiano", label: "Piano invisible", icon: "🎹", dur: 6, music: true, quest: true },
  { id: "karate", label: "Kata", icon: "🥋", dur: 4.4, quest: true },
  { id: "slowclap", label: "Applaudissements lents", icon: "👏", dur: 4.5, quest: true },
  { id: "yoga", label: "Yoga", icon: "🧘", dur: 7, quest: true },
  { id: "s0_parade", label: "Parade", icon: "🎖️", dur: 5, music: true, quest: true, pass: true },
  { id: "s0_trophee", label: "Trophée", icon: "🏆", dur: 5, music: true, quest: true, pass: true },
  { id: "s1_filsucre", label: "Barbe à papa", icon: "🍭", dur: 6.4, music: true, quest: true, pass: true },
  { id: "s1_avion", label: "Petit avion", icon: "🛩️", dur: 5, music: true, quest: true, pass: true },
  ...ATELIER_EMOTES,
  ...SPECTACLE_EMOTES,
  ...V3_EMOTES,
  { id: "dch_rise", label: "Réveil des morts", icon: "🧟", dur: 4.6, music: true, quest: true, dch: true },
  { id: "salute", label: "Salut", icon: "🫡", dur: 2.2 },
  { id: "clap", label: "Bravo", icon: "👏", dur: 2.4 },
  { id: "shrug", label: "Bof", icon: "🤷", dur: 1.8 },
  { id: "victory", label: "Victoire", icon: "🙌", dur: 2.6, music: true },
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
EMOTE_DUR.seasonPose = 2; // pose statique du visuel de saison, hors casier
EMOTE_DUR.shiver = EMOTE_DUR.sleep = 1e6; // poses des passants (pas dans la roue)
// actions des personnages des cartes (pas dans la roue) : en boucle tant que le serveur les garde
export const ACTS = ["pitchfork", "feed", "fix", "carry", "search", "searched", "queue", "desk", "phone", "wait", "shop", "talk", "sweep", "warm", "mourn", "dig", "hammer", "weld", "guard", "flashlight", "marshal", "cower", "seat", "read", "eat", "chat", "type"];
for (const a of ACTS) EMOTE_DUR[a] = 1e6;
EMOTE_DUR.sit ??= 7; EMOTE_DUR.guitar ??= 8;
/** Actions faites en marchant : les jambes gardent la marche, seuls les bras et la tête prennent la pose. */
export const WALK_ACTS = new Set(["carry", "flashlight"]);
// ---------- Accessoires des emotes : rose, moto et lunettes, colonne de lumière, balles au ralenti, cerceau, lasso, trophée ----------
const fxV1 = new THREE.Vector3(), fxV2 = new THREE.Vector3(), fxV3 = new THREE.Vector3(), fxQ = new THREE.Quaternion(), fxQ2 = new THREE.Quaternion(), FX_UP = new THREE.Vector3(0, 1, 0), fxM = new THREE.Matrix4();
const fxMat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
const fxGlowTex = (() => { let t = null; return () => t ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x; })(); })();
/** Position (repère du personnage) d'un os, et direction de l'avant-bras / d'un segment. */
function boneLocal(c, name, out) { const b = c.bones?.[name]; if (!b) return null; b.getWorldPosition(out); return c.root.worldToLocal(out); }
function segDir(c, a, b, out) { const A = c.bones?.[a], B = c.bones?.[b]; if (!A || !B) return null; A.getWorldPosition(fxV3); B.getWorldPosition(out); out.sub(fxV3).normalize(); c.root.getWorldQuaternion(fxQ2).invert(); return out.applyQuaternion(fxQ2); }
/** Objet tenu en main : placé au creux de la main, orienté selon l'avant-bras (+ un angle vers le haut). */
function holdInHand(c, obj, side, fwd = 0.06, tiltUp = 0) {
  const p = boneLocal(c, side + "Hand", fxV1), d = segDir(c, side + "ForeArm", side + "Hand", fxV2); if (!p || !d) return false;
  if (tiltUp) { d.y += tiltUp; d.normalize(); }
  obj.position.copy(p).addScaledVector(d, fwd); obj.quaternion.setFromUnitVectors(FX_UP, d); return true;
}
/** Accessoire collé à la tête (repère de l'os : +Y haut, +Z avant). */
/** Encombrement (mètres, repère de l'os) de ce qu'un modèle de skin accroche à un os : ses morceaux sont fusionnés, on lit donc
 *  les sommets liés à cet os. y0 / y1 : tranche de hauteur. */
function modelBox(c, bone, y0 = -9, y1 = 9) {
  const B = new THREE.Box3(), p = new THREE.Vector3(), s = bone.getWorldScale(new THREE.Vector3()).x;
  for (const m of c.model.meshes) {
    const at = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, k = si ? m.skeleton.bones.indexOf(bone) : -1; if (si ? k < 0 : m.parent !== bone) continue;
    if (!si) m.updateMatrix();
    for (let i = 0; i < at.count; i++) { if (si && si.getX(i) !== k) continue; p.fromBufferAttribute(at, i); if (!si) p.applyMatrix4(m.matrix); p.multiplyScalar(s); if (p.y > y0 && p.y < y1) B.expandByPoint(p); }
  }
  return B;
}
function onHead(c, obj, y, z) { const head = c.bones?.Head; if (!head) return false; head.getWorldScale(fxV1); const k = 1 / (fxV1.x || 1); obj.scale.setScalar(k); obj.position.set(0, y * k, z * k); head.add(obj); return true; }
function sunglasses() {
  const g = new THREE.Group(), lens = fxMat(0x0a0a0c, { roughness: 0.08, metalness: 0.6 }), fr = fxMat(0x111111, { metalness: 0.5, roughness: 0.3 });
  for (const x of [-0.042, 0.042]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.03, 0.008), lens); l.position.set(x, 0, 0); g.add(l); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), fr); g.add(br);
  for (const x of [-0.074, 0.074]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.13), fr); a.position.set(x, 0.004, -0.065); g.add(a); }
  return g;
}
function disposeTree(o) { o.removeFromParent(); o.traverse(x => { x.geometry?.dispose(); if (x.isInstancedMesh) x.dispose(); if (x.material && !x.material.userData?.keep && !x.material.userData?.shared) x.material.dispose?.(); }); }
/** Outil tenu à deux mains (fourche, pelle, balai) : le manche va de la main droite vers la gauche et dépasse. */
function twoHand(c, obj, back = 0.35) {
  const r = boneLocal(c, "RightHand", fxV1), l = boneLocal(c, "LeftHand", fxV2); if (!r || !l) return false;
  const d = fxV3.copy(l).sub(r).normalize(); obj.position.copy(r).addScaledVector(d, -back); obj.quaternion.setFromUnitVectors(FX_UP, d); return true;
}
/** Outil le long de l'axe +Y (manche de longueur L, tête au bout). */
function tool(L, head, headMat, shaftMat = fxMat(0x7a5a3a, { roughness: 0.8 })) {
  const g = new THREE.Group(), sh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, L, 6), shaftMat); sh.position.y = L / 2; g.add(sh);
  if (head) { head.position.y += L; g.add(head); } return g;
}
const ACT_FX = {
  pitchfork: c => { const tines = new THREE.Group(), m = fxMat(0x8a9096, { metalness: 0.8, roughness: 0.35 }); tines.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.03), m)); for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.3, 5), m); t.position.set(-0.11 + i * 0.075, 0.15, 0); tines.add(t); } const g = tool(1.45, tines, m); return { obj: g, place: () => twoHand(c, g, 0.55) }; },
  dig: c => { const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.02), fxMat(0x6a7078, { metalness: 0.7, roughness: 0.4 })); blade.position.y = 0.12; const g = tool(1.1, blade); return { obj: g, place: () => twoHand(c, g, 0.35) }; },
  sweep: c => { const br = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.06), fxMat(0xc8a050, { roughness: 1 })); br.position.y = 0.06; const g = tool(1.25, br); g.rotation.order = "YXZ"; return { obj: g, place: () => twoHand(c, g, 0.45) }; },
  hammer: c => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), fxMat(0x3a3d42, { metalness: 0.8, roughness: 0.4 })); const g = tool(0.32, h); return { obj: g, place: () => holdInHand(c, g, "Right", -0.05) }; },
  fix: c => { const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.012, 6, 10, Math.PI * 1.5), fxMat(0x9aa1a8, { metalness: 0.9, roughness: 0.3 })); h.position.y = 0.02; const g = tool(0.22, h, null, fxMat(0x9aa1a8, { metalness: 0.9, roughness: 0.3 })); return { obj: g, place: () => holdInHand(c, g, "Right", -0.03) }; },
  phone: c => { const g = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.012), fxMat(0x111318, { roughness: 0.3, metalness: 0.4 })); return { obj: g, place: () => holdInHand(c, g, "Right", 0.03, 0.4) }; },
  feed: c => { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.2, 12, 1, true), fxMat(0x8a9096, { metalness: 0.6, side: THREE.DoubleSide })); return { obj: g, place: () => holdInHand(c, g, "Left", 0.05) }; },
  carry: c => { const g = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.4), fxMat(0xb08a5a, { roughness: 0.9 })); return { obj: g, place: () => { const a = boneLocal(c, "RightHand", fxV1), b = boneLocal(c, "LeftHand", fxV2); if (!a || !b) return false; g.position.copy(a).add(b).multiplyScalar(0.5); g.position.z += 0.12; g.position.y += 0.06; g.rotation.set(0, 0, 0); return true; } }; },
  shop: c => { const g = new THREE.Group(); for (const [x, col] of [[-0.22, 0xff6a8a], [0.22, 0x46b6ff]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.1), fxMat(col, { roughness: 0.8 })); b.position.x = x; g.add(b); } return { obj: g, place: () => { const a = boneLocal(c, "RightHand", fxV1), b = boneLocal(c, "LeftHand", fxV2); if (!a || !b) return false; g.children[0].position.copy(a).y -= 0.16; g.children[1].position.copy(b).y -= 0.16; return true; } }; },
  queue: c => { const g = new THREE.Group(), m = fxMat(0x2a5a8a, { roughness: 0.4 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.22), m)); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 5), fxMat(0x888888, { metalness: 0.8 })); h.position.y = 0.5; g.add(h);
    return { obj: g, place: () => { const a = boneLocal(c, "RightHand", fxV1); if (!a) return false; g.position.set(a.x - 0.05, 0.3, a.z + 0.05); g.rotation.set(0, 0, 0); return true; } }; },
  weld: c => { const g = new THREE.Group(), torch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.22, 8), fxMat(0x3a3d42, { metalness: 0.7 })); torch.position.y = 0.11; g.add(torch);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxGlowTex(), color: 0xbfe8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); spark.position.y = 0.25; spark.scale.setScalar(0.35); g.add(spark);
    return { obj: g, place: () => holdInHand(c, g, "Right", 0.02, -0.2), tick: t => { const f = Math.random(); spark.material.opacity = f < 0.15 ? 0.2 : 0.7 + 0.3 * f; spark.scale.setScalar(0.2 + 0.25 * f); } }; },
  flashlight: c => { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 8), fxMat(0x1a1a1a, { metalness: 0.5 })); body.position.y = 0.1; g.add(body);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); cone.rotation.x = Math.PI; cone.position.y = 2.7; g.add(cone);
    return { obj: g, place: () => holdInHand(c, g, "Right", 0.02, 0.05) }; },
  marshal: c => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xff8a1a, emissive: 0xff6a00, emissiveIntensity: 1.6 }); for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), m); s.position.y = 0.2; const w = new THREE.Group(); w.add(s); g.add(w); }
    return { obj: g, place: () => holdInHand(c, g.children[0], "Right", 0.0) && holdInHand(c, g.children[1], "Left", 0.0) }; },
};
const EMOTE_FX = {
  ...stageEffects({ boneLocal, holdInHand, onHead, sunglasses, fxGlowTex }), ...atelierEffects, ...spectacleEffects, ...v3Effects, ...demandeEffects,
  ifyouknow(c) { // une rose dans la main tendue, quelques pétales qui tombent
    const g = new THREE.Group(), stemM = fxMat(0x2e6a2a), petalM = fxMat(0xb0101e, { roughness: 0.45, side: THREE.DoubleSide });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.34, 6), stemM); stem.position.y = 0.12; g.add(stem); g.scale.setScalar(1.25);
    for (const [y, r] of [[0.1, 0.6], [0.2, -2.2]]) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 4), stemM); lf.scale.set(1, 0.25, 0.5); lf.position.set(Math.cos(r) * 0.02, y, Math.sin(r) * 0.02); lf.rotation.z = r; g.add(lf); }
    const bloom = new THREE.Group(); bloom.position.y = 0.3; g.add(bloom);
    for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6, 0, Math.PI), petalM); const a = i / 9 * Math.PI * 2; p.position.set(Math.cos(a) * 0.012, 0.01 + (i % 3) * 0.008, Math.sin(a) * 0.012); p.rotation.set(-0.5 - (i % 3) * 0.25, a, 0); p.scale.setScalar(0.75 + (i % 3) * 0.18); bloom.add(p); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), petalM); core.position.y = 0.025; bloom.add(core);
    c.root.add(g);
    const petals = [], pg = new THREE.PlaneGeometry(0.03, 0.025);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(pg, petalM); m.visible = false; c.root.add(m); petals.push({ m, t: -i * 1.3, v: new THREE.Vector3() }); }
    return {
      update(t, dt) {
        g.visible = holdInHand(c, g, "Right", 0.04, 0.35);
        for (const p of petals) { p.t += dt; if (p.t < 0) continue; if (!p.m.visible) { p.m.visible = true; bloom.getWorldPosition(fxV1); c.root.worldToLocal(p.m.position.copy(fxV1)); p.v.set((Math.random() - 0.5) * 0.15, -0.28, (Math.random() - 0.5) * 0.15); }
          p.m.position.addScaledVector(p.v, dt); p.m.position.x += Math.sin(p.t * 3 + p.v.x * 30) * 0.004; p.m.rotation.x += dt * 2.3; p.m.rotation.z += dt * 1.7;
          if (p.m.position.y < 0.02) { p.m.visible = false; p.t = -1.5 - Math.random() * 1.5; } }
      },
      dispose() { disposeTree(g); for (const p of petals) p.m.removeFromParent(); pg.dispose(); petalM.dispose(); },
    };
  },
  x2x4x8(c) { // colonne de lumière venue du ciel, anneau au sol, étincelles qui montent
    const g = new THREE.Group(); c.root.add(g);
    const cv = document.createElement("canvas"); cv.width = 4; cv.height = 128; const cx = cv.getContext("2d"), gr = cx.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, "rgba(255,250,220,0)"); gr.addColorStop(0.1, "rgba(255,246,200,0.55)"); gr.addColorStop(0.6, "rgba(255,240,190,0.2)"); gr.addColorStop(1, "rgba(255,240,200,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 4, 128);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const beamM = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0 });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 16, 28, 1, true), beamM); beam.position.y = 8; g.add(beam);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 40), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    const cercle = nappe(ring, () => anneau(0.55, 0.75, 96, 2)), sol = suitSol(c, () => cercle.pose(zone(c, -0.9, 0.9, -0.9, 0.9))); // posé sur le sol qu'on voit
    const sparks = []; for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxGlowTex(), color: 0xfff0b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.scale.setScalar(0.08 + Math.random() * 0.06); g.add(s); sparks.push({ s, a: Math.random() * 6.28, r: 0.2 + Math.random() * 0.7, y: Math.random() * 6, v: 0.8 + Math.random() * 1.4 }); }
    const D = EMOTE_DUR.x2x4x8;
    return {
      update(t, dt) {
        sol(t); const on = smooth(Math.min(1, t / 1.2)) * smooth(Math.min(1, Math.max(0, D - t) / 0.8));
        beamM.opacity = 0.5 * on; beam.rotation.y += dt * 0.3; ringM.opacity = 0.7 * on; ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3)); cercle.suit(1 + 0.12 * Math.sin(t * 3));
        for (const p of sparks) { p.y += p.v * dt; p.a += dt * 0.8; if (p.y > 7) p.y = 0; p.s.position.set(Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r); p.s.material.opacity = on * Math.min(1, p.y) * (1 - p.y / 7); }
      },
      dispose() { cercle.jette(); disposeTree(g); tex.dispose(); for (const p of sparks) p.s.material.dispose(); },
    };
  },
  longwayhome(c) { // moto (motorbike.js) : le pilote est posé dessus par IK, les roues tournent, les pots fument, la route défile
    const B = acquireBike(), { bike } = B, glasses = fuse(sunglasses()); c.root.add(bike); bike.visible = false; onHead(c, glasses, 0.125, 0.14);
    // fumée + halo du phare : un seul lot de plans tournés vers la caméra (orientation de l'image précédente, invisible à l'œil)
    const face = new THREE.Quaternion(), N = 12, puffM = new THREE.MeshBasicMaterial({ map: fxGlowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), puffM, N + 1);
    const lm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }), lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.01, 0.9), lm, 7), road = [];
    for (const m of [puffs, lines]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); c.root.add(m); }
    const grey = new THREE.Color(), one = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3(), q0 = new THREE.Quaternion(); for (let i = 0; i <= N; i++) puffs.setColorAt(i, grey.setRGB(0, 0, 0));
    puffs.onBeforeRender = (_r, _s, cam) => { cam.getWorldQuaternion(face); };
    for (let i = 0; i < 7; i++) road.push(new THREE.Vector3((i % 2 ? 1 : -1) * (0.6 + Math.random() * 0.9), 0.02, -3 + i));
    const D = EMOTE_DUR.longwayhome, P = new THREE.Vector3(), F = new THREE.Vector3(), Nn = new THREE.Vector3(), A = new THREE.Vector3(), H = new THREE.Vector3(), up = new THREE.Vector3(), qb = new THREE.Quaternion();
    let on = 0, lit = false;
    // le sol qu'on voit : chaque roue posée sur le sien, le pilote suit sa moto ; les traits de la route passent au-dessus de ce qui dépasse
    let Z = null, ha = 0, hr = 0; const sol = suitSol(c, () => { Z = zone(c, -1.55, 1.55, -4.5, 3.6, 0.3); ha = solSous(c, 0, 0.8, 0.05); hr = solSous(c, 0, -0.76, 0.05); });
    const long = (x, z) => Z.bosse ? Math.max(Z.y(x, z - 0.45), Z.y(x, z), Z.y(x, z + 0.45)) : Z.h;
    return {
      /** Appelé pendant la pose : place la moto, puis le pilote (bassin, pieds, mains) sur elle. */
      rig(t) {
        sol(t); on = smooth(Math.min(1, t / 0.4)) * smooth(Math.min(1, Math.max(0, D - t) / 0.35)); const cor = Math.sin(t * 0.55);
        if (!lit) { let sc = c.root; while (sc.parent) sc = sc.parent; if (sc.isScene) { lit = true; if (!sc.environment) B.studio(); } } // salon : pas de reflets dans la scène, la moto apporte les siens
        bike.visible = on > 0.02; bike.scale.setScalar(0.6 + 0.4 * on); bike.rotation.z = cor * 0.12 * on; bike.position.y = Math.sin(t * 55) * 0.003; bike.position.y += hr + (ha - hr) * 0.76 / 1.56; bike.rotation.x = (hr - ha) / 1.56; B.turn((-0.05 * cor + 0.012 * Math.sin(t * 3.1)) * on);
        bike.updateWorldMatrix(true, true); bike.getWorldQuaternion(qb); up.set(0, 1, 0).applyQuaternion(qb);
        c.sitAt(bike.localToWorld(P.copy(RIDE.seat)).addScaledVector(up, c.seatH()), on);
        for (const s of [-1, 1]) {
          const side = s < 0 ? "Right" : "Left"; P.copy(RIDE.peg); P.x *= -s; P.y += RIDE.pegR; bike.localToWorld(P);
          F.set(s * 0.22, 0.06, 1).normalize().applyQuaternion(qb); H.set(s * 0.42, 0.25, 0.9).applyQuaternion(qb); c.footTo(side, P, F, up, H, on);
          B.grip(s, P, A); bike.localToWorld(P); A.applyQuaternion(qb); // la paume coiffe la poignée, les doigts passent devant
          Nn.set(0, -1, -0.12).applyQuaternion(qb); Nn.addScaledVector(A, -Nn.dot(A)).normalize(); F.crossVectors(Nn, A).multiplyScalar(s).normalize();
          c.handTo(side, P.addScaledVector(Nn, -RIDE.gripR), F, Nn, CURL.bar, on);
        }
      },
      update(t, dt) {
        B.front.rotation.x += dt * 22; B.rear.rotation.x += dt * 22; bike.updateMatrix();
        c.root.getWorldQuaternion(q0).invert().multiply(face);
        for (let i = 0; i < N; i++) { const k = ((t * 0.75 + i / N) % 1), T = TAILPIPES[i % 2]; P.copy(T).applyMatrix4(bike.matrix); P.x -= k * 0.12 + 0.03 * Math.sin(i * 9 + k * 5); P.y += k * k * 0.42; P.z -= k * 1.5; fxM.compose(P, q0, sc.setScalar(0.09 + k * 0.5)); puffs.setMatrixAt(i, fxM); const g = 0.2 * (1 - k) * Math.min(1, k * 12) * on; puffs.setColorAt(i, grey.setRGB(g, g, g * 1.05)); }
        P.set(0, 0.815, 0.67).applyMatrix4(bike.matrix); fxM.compose(P, q0, sc.setScalar(0.42)); puffs.setMatrixAt(N, fxM); puffs.setColorAt(N, grey.setRGB(0.36 * on, 0.32 * on, 0.23 * on));
        for (let i = 0; i < 7; i++) { const l = road[i]; l.z -= dt * 14; if (l.z < -4) l.z += 7; l.y = 0.02 + (Z ? long(l.x, l.z) : 0); fxM.compose(l, fxQ.identity(), one); lines.setMatrixAt(i, fxM); }
        lm.opacity = 0.35 * on; puffs.instanceMatrix.needsUpdate = puffs.instanceColor.needsUpdate = lines.instanceMatrix.needsUpdate = true;
      },
      /** Écarts réels (m) entre le pilote et ses appuis, lus sur les os (banc d'essai et tests). */
      mesure() {
        const out = {}; c.root.updateMatrixWorld(true); bike.getWorldQuaternion(qb); up.set(0, 1, 0).applyQuaternion(qb);
        out.bassin = c.bones.Hips.getWorldPosition(H).distanceTo(bike.localToWorld(P.copy(RIDE.seat)).addScaledVector(up, c.seatH()));
        for (const s of [-1, 1]) { const side = s < 0 ? "Right" : "Left"; B.grip(s, P, A); bike.localToWorld(P); c.palmAt(side, H); out["main" + side] = Math.abs(H.distanceTo(P) - RIDE.gripR);
          P.copy(RIDE.peg); P.x *= -s; P.y += RIDE.pegR; bike.localToWorld(P); c.soleAt(side, H, up); out["pied" + side] = H.distanceTo(P); }
        return out;
      },
      dispose() { B.release(); disposeTree(glasses); disposeTree(puffs); disposeTree(lines); },
    };
  },
  selfie(c) { // smartphone : écran allumé vers le visage, doigts derrière, éclair au moment de la photo
    const g = new THREE.Group(), dark = fxMat(0x14161b, { metalness: 0.55, roughness: 0.28 }), glass = fxMat(0x05060a, { metalness: 0.4, roughness: 0.06 }), ring = fxMat(0xb9bec6, { metalness: 0.95, roughness: 0.2 });
    const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }, W = 0.086, H = 0.178;
    add(new RoundedBoxGeometry(W, H, 0.0095, 4, 0.0045), ring); add(new RoundedBoxGeometry(W - 0.002, H - 0.002, 0.0101, 4, 0.0045), dark); // tranche métal, dos sombre (écran vers +Z)
    add(new RoundedBoxGeometry(0.031, 0.034, 0.004, 3, 0.0018), glass, 0.02, 0.062, -0.006);
    for (const [x, y] of [[0.0275, 0.0705], [0.0275, 0.0535], [0.0125, 0.062]]) { add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 18).rotateX(Math.PI / 2), ring, x, y, -0.009); add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0034, 18).rotateX(Math.PI / 2), glass, x, y, -0.0092); }
    add(new RoundedBoxGeometry(0.0016, 0.022, 0.004, 2, 0.0007), ring, W / 2, 0.03, 0);
    fuse(g);
    const cv = document.createElement("canvas"); cv.width = 96; cv.height = 200; const x = cv.getContext("2d"), sk = SKIN_BY_ID[baseSkinId(c.skin)] || {}, tone = sk.cols?.[0] || sk.accCol || "#b99a72"; // l'écran montre le joueur, aux couleurs de sa tenue
    const sky = x.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, "#5fb2f0"); sky.addColorStop(0.6, "#bfe2f6"); sky.addColorStop(1, "#7fa46a"); x.fillStyle = sky; x.fillRect(0, 0, 96, 200);
    x.fillStyle = tone; x.beginPath(); x.ellipse(50, 176, 40, 52, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(50, 98, 22, 28, 0, 0, 7); x.fill(); x.fillStyle = "rgba(10,12,16,0.75)"; x.beginPath(); x.ellipse(50, 94, 16, 9, 0, 0, 7); x.fill();
    x.strokeStyle = "#ffe14a"; x.lineWidth = 1.6; x.strokeRect(24, 64, 52, 66); x.fillStyle = "rgba(8,9,12,0.55)"; x.fillRect(0, 168, 96, 32); x.fillStyle = "#fff"; x.beginPath(); x.arc(48, 184, 10, 0, 7); x.fill(); x.fillStyle = "#0a0b0e"; x.beginPath(); x.roundRect(36, 5, 24, 7, 3.5); x.fill();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const scrM = new THREE.MeshBasicMaterial({ map: tex }), scr = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.007, H - 0.007), scrM); scr.position.z = 0.0053; g.add(scr);
    const flM = new THREE.SpriteMaterial({ map: fxGlowTex(), color: 0xf4f8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), fl = new THREE.Sprite(flM); fl.position.set(0.0095, 0.066, 0.02); fl.visible = false; g.add(fl);
    c.root.add(g); g.visible = false;
    const D = EMOTE_DUR.selfie, P = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), r = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), out = new THREE.Vector3();
    return {
      rig(t) {
        const k = smooth(Math.min(1, t / 0.45)) * smooth(Math.min(1, Math.max(0, D - t) / 0.35)), f = smooth(seg(t, 0.35, 0.8)), kick = Math.max(0, 1 - Math.abs(t - 1.22) / 0.09) + Math.max(0, 1 - Math.abs(t - 2.3) / 0.09); g.visible = k > 0.12; if (!g.visible) return;
        // cadrage : le bras cherche l'angle, se fige pour la photo, puis change de côté
        const re = smooth(seg(t, 1.45, 1.85)), y = 1.53 + 0.09 * k + 0.02 * Math.sin(t * 5) * (1 - f) + 0.035 * re - 0.006 * kick;
        c.root.updateWorldMatrix(true, false); c.root.localToWorld(P.set(-0.2 - 0.11 * k + 0.06 * re, y, 0.27 + 0.22 * k)); c.bones.Head.getWorldPosition(n); n.y += 0.1; n.sub(P).normalize();
        u.set(0, 1, 0).applyQuaternion(c.root.getWorldQuaternion(q)); r.crossVectors(u, n).normalize(); u.crossVectors(n, r); // écran (+Z du téléphone) vers le visage
        const tilt = 0.12 - 0.3 * re; F.copy(u); u.multiplyScalar(Math.cos(tilt)).addScaledVector(r, -Math.sin(tilt)); r.multiplyScalar(Math.cos(tilt)).addScaledVector(F, Math.sin(tilt));
        F.copy(r).multiplyScalar(-0.8).addScaledVector(u, 0.6).normalize(); Q.copy(P).addScaledVector(u, -0.062).addScaledVector(r, 0.01).addScaledVector(n, -0.007);
        c.handTo("Right", Q, F, n, CURL.phone, k);
        // le téléphone suit la main réelle (bras court, transitions) : jamais d'écart
        c.palmAt("Right", out); P.add(out).sub(Q); g.position.copy(c.root.worldToLocal(P)); m.makeBasis(r, u, n); g.quaternion.setFromRotationMatrix(m).premultiply(q.invert()); g.scale.setScalar(Math.min(1, 0.4 + k));
        const s = Math.max(Math.max(0, 1 - Math.abs(t - 1.2) / 0.07), Math.max(0, 1 - Math.abs(t - 2.28) / 0.07)); fl.visible = s > 0.01; flM.opacity = s; fl.scale.setScalar(0.1 + 0.26 * s); scrM.color.setScalar(1 + 2.2 * s);
      },
      update() {},
      mesure() { c.root.updateMatrixWorld(true); c.palmAt("Right", out); g.getWorldPosition(P); return { ecart: out.distanceTo(P) }; },
      dispose() { disposeTree(g); tex.dispose(); flM.dispose(); },
    };
  },
  boxe(c) { // gants de boxe rouges, calés sur les mains
    const leather = fxMat(0xc01820, { roughness: 0.32 }), cuff = fxMat(0xf2efe8, { roughness: 0.6 }), make = s => {
      const g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }; // +Y : vers les phalanges, +Z : dos de la main
      add(new THREE.SphereGeometry(0.078, 22, 16), leather, 0, 0.1, 0.004).scale.set(0.92, 1.02, 0.86); add(new THREE.SphereGeometry(0.066, 20, 14), leather, 0, 0.045, 0).scale.set(0.98, 1, 0.92);
      const th = add(new THREE.CapsuleGeometry(0.027, 0.05, 6, 12), leather, s * 0.068, 0.07, -0.026); th.rotation.z = s * -0.22;
      add(new THREE.CylinderGeometry(0.06, 0.064, 0.085, 24), cuff, 0, -0.03, 0); add(new THREE.TorusGeometry(0.0595, 0.007, 8, 24).rotateX(Math.PI / 2), leather, 0, 0.018, 0); return fuse(g); };
    const gl = { Right: make(-1), Left: make(1) }; for (const k in gl) c.root.add(gl[k]);
    return { update(t) { const k = Math.min(1, t / 0.2, Math.max(0, EMOTE_DUR.boxe - t) / 0.2 + 0.001); for (const side in gl) { const g = gl[side]; c.handFrame(side, g.position, g.quaternion); g.scale.setScalar(k); } }, dispose() { for (const k in gl) disposeTree(gl[k]); } };
  },
  dj(c) { // casque audio : une main plaque l'écouteur, l'autre scratche dans le vide
    const g = new THREE.Group(), shell = fxMat(0x15171c, { roughness: 0.25, metalness: 0.5 }), pad = fxMat(0x2a2c33, { roughness: 0.9 }), acc = fxMat(0x2fd4ff, { roughness: 0.3, metalness: 0.4 });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    add(new THREE.TorusGeometry(0.142, 0.013, 10, 36, Math.PI), shell, 0, 0, 0); add(new THREE.TorusGeometry(0.133, 0.011, 8, 30, Math.PI * 0.6), pad, 0, 0, 0).rotation.z = Math.PI * 0.2;
    for (const s of [-1, 1]) { const z = Math.PI / 2; add(new THREE.CylinderGeometry(0.047, 0.05, 0.03, 26), shell, s * 0.14, -0.025, 0).rotation.z = z; add(new THREE.TorusGeometry(0.036, 0.015, 10, 24), pad, s * 0.121, -0.025, 0).rotation.y = z; add(new THREE.TorusGeometry(0.036, 0.0045, 8, 26), acc, s * 0.156, -0.025, 0).rotation.y = z; }
    fuse(g); let big = 1; // écouteurs sur les oreilles, même sur une grosse tête (casque d'astronaute…)
    if (c.model) { const e = modelBox(c, c.bones.Head, 0.06, 0.15); if (!e.isEmpty()) big = Math.max(1, Math.min(1.6, (e.max.x - e.min.x) / 2 / 0.122)); }
    if (onHead(c, g, 0.115, 0.012)) g.scale.multiplyScalar(big);
    return { update() {}, dispose() { disposeTree(g); } };
  },
  check(c) { // balles au ralenti qui frôlent le danseur (il les esquive)
    const g = new THREE.Group(); c.root.add(g);
    const brass = fxMat(0xc89a3a, { metalness: 0.9, roughness: 0.25 }), wakeM = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending });
    const shots = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group(), slug = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), brass); slug.rotation.x = Math.PI / 2; b.add(slug);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.025, 8), brass); tip.rotation.x = Math.PI / 2; tip.position.z = 0.032; b.add(tip);
      const wake = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.05, 1.2, 10, 1, true), wakeM); wake.rotation.x = Math.PI / 2; wake.position.z = -0.62; b.add(wake);
      for (let r = 0; r < 3; r++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03 + r * 0.03, 0.003, 4, 20), wakeM); ring.position.z = -0.15 - r * 0.28; b.add(ring); }
      g.add(b); shots.push({ b, t: -i * 2.6, y: 1.0 + i * 0.35, x: (i - 1) * 0.55 });
    }
    return {
      update(t, dt) { for (const s of shots) { s.t += dt; if (s.t < 0) { s.b.visible = false; continue; } const k = s.t / 4.5; if (k > 1) { s.t = -Math.random() * 2; s.y = 0.9 + Math.random() * 0.9; s.x = (Math.random() - 0.5) * 1.3; continue; } s.b.visible = true; s.b.position.set(s.x, s.y, 5 - k * 10); s.b.rotation.z += dt * 3; } },
      dispose() { disposeTree(g); wakeM.dispose(); },
    };
  },
  hula(c) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 8, 40), fxMat(0xff3a8a, { roughness: 0.4 })); c.root.add(hoop);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.024, 6, 40, Math.PI / 3), fxMat(0xffe14a)); hoop.add(band);
    return {
      update(t) { const p = boneLocal(c, "Hips", fxV1); if (!p) return; const a = t * 9; hoop.position.set(p.x + Math.cos(a) * 0.12, p.y + 0.08 + Math.sin(a * 2) * 0.02, p.z + Math.sin(a) * 0.12); hoop.rotation.set(Math.PI / 2 + Math.sin(a) * 0.18, 0, Math.cos(a) * 0.18); band.rotation.z = -a; },
      dispose() { disposeTree(hoop); },
    };
  },
  lasso(c) {
    const rope = fxMat(0xc8a060, { roughness: 0.9 }), loop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.012, 6, 32), rope); c.root.add(loop);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 5), rope); c.root.add(line);
    return {
      update(t, dt) {
        const p = boneLocal(c, "RightHand", fxV1); if (!p) return; const thr = Math.max(0, Math.min(1, (t - 3.25) / 0.45));
        const a = t * 9, center = fxV2.set(p.x + Math.cos(a) * 0.25 * (1 - thr), p.y + 0.25 + 0.2 * (1 - thr) - thr * 0.6, p.z + 0.2 + thr * 4.5);
        loop.position.copy(center); loop.rotation.set(Math.PI / 2 - 0.25 * (1 - thr), a * (1 - thr), 0); loop.scale.setScalar(1 + thr * 0.4);
        const d = fxV3.copy(center).sub(p), L = d.length(); line.position.copy(p).addScaledVector(d, 0.5); line.scale.set(1, L, 1); line.quaternion.setFromUnitVectors(FX_UP, d.normalize());
      },
      dispose() { disposeTree(loop); disposeTree(line); },
    };
  },
  s0_trophee(c) { // trophée doré au-dessus de la tête, entre les deux mains
    const gold = fxMat(0xf2c040, { metalness: 1, roughness: 0.2, emissive: 0x3a2800, emissiveIntensity: 0.4 }), g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.06, 0.2, 20, 1, true), gold); cup.position.y = 0.26; cup.material.side = THREE.DoubleSide; g.add(cup);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.12, 10), gold); stem.position.y = 0.1; g.add(stem);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.16), fxMat(0x2a1a10, { roughness: 0.5 })); base.position.y = 0.02; g.add(base);
    for (const x of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16, Math.PI), gold); h.position.set(x * 0.14, 0.27, 0); h.rotation.z = x * -Math.PI / 2; g.add(h); }
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxGlowTex(), color: 0xfff0a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 })); star.position.y = 0.3; star.scale.setScalar(0.6); g.add(star);
    c.root.add(g);
    return {
      update(t) { const a = boneLocal(c, "RightHand", fxV1), b = boneLocal(c, "LeftHand", fxV2); if (!a || !b) return; g.position.copy(a).add(b).multiplyScalar(0.5); g.position.y += 0.02; g.rotation.y = Math.sin(t * 1.5) * 0.3; star.material.opacity = 0.4 + 0.3 * Math.sin(t * 6); },
      dispose() { disposeTree(g); },
    };
  },
  s1_filsucre(c) { // un bâton tourne dans les fils de sucre : la barbe à papa gonfle, puis se fait croquer
    const g = new THREE.Group(), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.005, 0.36, 8), fxMat(0xfff4e4)); stick.position.y = 0.1; g.add(stick);
    const N = 26, ball = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), fxMat(0xffffff, { roughness: 1, emissive: 0xffb8d4, emissiveIntensity: 0.16 }), N), col = new THREE.Color(), puffs = [];
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.4, r = Math.sqrt(1 - y * y); puffs.push([r * Math.cos(a) * 0.082, y * 0.105, r * Math.sin(a) * 0.082, 0.05 + 0.012 * Math.sin(i * 5)]); ball.setColorAt(i, col.set([0xff9cc4, 0xffc4dc, 0x9fe6de, 0xffb0d0][i % 4])); }
    ball.position.y = 0.33; ball.castShadow = true; ball.frustumCulled = false; g.add(ball); c.root.add(g);
    const K = 30, sugar = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), K); sugar.frustumCulled = false; c.root.add(sugar);
    for (let i = 0; i < K; i++) sugar.setColorAt(i, col.set([0xffffff, 0xffa8cc, 0x8fe8e0, 0xffe08a][i % 4]));
    const D = EMOTE_DUR.s1_filsucre, P = new THREE.Vector3(), Sc = new THREE.Vector3(), Q0 = new THREE.Quaternion();
    return {
      update(t) {
        const show = Math.min(1, t / 0.2, Math.max(0, D - t) / 0.2), grow = smooth(seg(t, 0.3, 3.2)), b1 = smooth(seg(t, 4.5, 4.6)), b2 = smooth(seg(t, 5.0, 5.1));
        g.visible = holdInHand(c, g, "Right", 0.03, 1.1 + 0.7 * smooth(seg(t, 3.3, 3.8)) + 4 * smooth(seg(t, 3.95, 4.3)) * (1 - smooth(seg(t, 5.25, 5.5)))) && show > 0.02; g.scale.setScalar(Math.max(0.01, show)); ball.rotation.y = t < 3.3 ? t * 9 : 29.7 + (t - 3.3) * 0.6;
        // deux bouchées : les flocons tournés vers la bouche disparaissent
        for (let i = 0; i < N; i++) { const p = puffs[i], bite = i % 5 === 0 ? b1 : i % 5 === 2 ? b2 : 0, k = Math.max(0.02, smooth(seg(grow, i / N * 0.55, i / N * 0.55 + 0.45)) * (1 - 0.92 * bite)), w = 0.35 + 0.65 * grow; P.set(p[0] * w, p[1] * w, p[2] * w); fxM.compose(P, Q0, Sc.setScalar(p[3] * k * 1.15)); ball.setMatrixAt(i, fxM); }
        ball.instanceMatrix.needsUpdate = true;
        // fils de sucre qui s'enroulent, puis miettes à chaque bouchée
        for (let i = 0; i < K; i++) {
          const f = (t * 0.9 + i / K) % 1, a = f * 9 + i * 2.1, bite = t > 5 ? t - 5 : t - 4.5; let k = 0;
          if (t < 3.3) { const r = 0.42 * (1 - f) + 0.08; P.set(Math.cos(a) * r, 0.33 + 0.16 * Math.sin(i * 4 + f * 4), Math.sin(a) * r).applyQuaternion(g.quaternion).add(g.position); k = 0.011 * Math.sin(f * Math.PI); }
          else if (bite > 0 && bite < 0.5) { P.set(Math.cos(i * 2.4) * bite * 0.6, 0.3 + bite * (0.35 * Math.sin(i * 7)) - bite * bite * 1.6, Math.sin(i * 2.4) * bite * 0.6 + 0.05).add(g.position); k = 0.012 * (1 - bite * 2); }
          fxM.compose(P, Q0, Sc.setScalar(Math.max(0.0001, k * show))); sugar.setMatrixAt(i, fxM);
        }
        sugar.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeTree(g); disposeTree(sugar); },
    };
  },
  s1_avion(c) { // petits nuages lâchés par les mains
    const N = 24, puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), fxMat(0xffffff, { roughness: 1, transparent: true, opacity: 0.8, emissive: 0xffd6e6, emissiveIntensity: 0.25 }), N), col = new THREE.Color(), L = [], Sc = new THREE.Vector3(), Q0 = new THREE.Quaternion();
    for (let i = 0; i < N; i++) { puffs.setColorAt(i, col.set([0xffffff, 0xffc4dc, 0xb8ece6][i % 3])); L.push({ p: new THREE.Vector3(), t: 9 }); } puffs.frustumCulled = false; c.root.add(puffs);
    let next = 0, wait = 0;
    return {
      update(t, dt) {
        wait -= dt; if (wait < 0 && t > 0.35 && t < EMOTE_DUR.s1_avion - 0.4) { wait = 0.09; for (const side of ["LeftHand", "RightHand"]) { const q = L[next++ % N]; if (boneLocal(c, side, q.p)) q.t = 0; } }
        for (let i = 0; i < N; i++) { const q = L[i]; q.t += dt; q.p.z -= dt * 1.5; q.p.y += dt * 0.06; const k = q.t < 0.95 ? 0.075 * Math.sin(Math.min(1, q.t / 0.95 + 0.12) * Math.PI) : 0.0001; fxM.compose(q.p, Q0, Sc.setScalar(Math.max(0.0001, k))); puffs.setMatrixAt(i, fxM); }
        puffs.instanceMatrix.needsUpdate = true;
      },
      dispose() { disposeTree(puffs); },
    };
  },
  s0_parade(c) { // confettis
    const g = new THREE.Group(); c.root.add(g); const geo = new THREE.PlaneGeometry(0.05, 0.03), bits = [];
    const cols = [0x7af0ff, 0xff6ad5, 0xffe14a, 0x4fd18b, 0xffffff];
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide })); g.add(m); bits.push({ m, p: new THREE.Vector3((Math.random() - 0.5) * 2.5, 2.4 + Math.random() * 2, (Math.random() - 0.5) * 2.5), s: 0.4 + Math.random() * 0.5, r: Math.random() * 6 }); }
    return {
      update(t, dt) { for (const b of bits) { b.p.y -= b.s * dt; b.r += dt * 4; if (b.p.y < 0) b.p.y = 2.6 + Math.random(); b.m.position.set(b.p.x + Math.sin(t * 2 + b.r) * 0.1, b.p.y, b.p.z); b.m.rotation.set(b.r, b.r * 0.7, 0); } },
      dispose() { for (const b of bits) b.m.material.dispose(); disposeTree(g); geo.dispose(); },
    };
  },
};
for (const [k, make] of Object.entries(ACT_FX)) EMOTE_FX[k] = c => {
  const P = make(c); c.root.add(P.obj); P.obj.visible = false;
  return { update(t) { P.obj.visible = P.place() !== false; P.tick?.(t); }, dispose() { disposeTree(P.obj); } };
};
const MOVING = new Set(["walk", "run", "sprint", "jump", "fall", "climb", "crouchwalk", "slide"]);

// Directions dans l'espace du personnage : il regarde vers +Z, sa droite est -X.
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const smooth = t => t * t * (3 - 2 * t);
const DECOR = new Set(["chair", "crt", "extinguisher", "breadstick"]); // objets ramassés dans le décor (shared/fixtures.js)

// Le rig consomme les directions de la pose immédiatement, avant la pose suivante.
const poseVectors=[];
let poseIndex=0;
function poseVector(x,y,z) {
  const slot=poseIndex++;
  return (poseVectors[slot] ||= new THREE.Vector3()).set(x,y,z).normalize();
}
function emotePose(id, t, bass = 0, hit = 0, ch = null) {
  poseIndex=0;
  const V=poseVector;
  const s = Math.sin, c = Math.cos, D = EMOTE_DUR[id] || 2, inn = smooth(Math.min(1, t / 0.3)), out = smooth(Math.min(1, Math.max(0, D - t) / 0.35)), env = inn * out;
  const special = stagePose[id] || atelierPose[id] || spectaclePose[id] || v3Pose[id] || demandePose[id];
  if (special) return special(t, V, env, bass, hit, ch);
  const mix = (a, b, k) => (poseVectors[poseIndex++] ||= new THREE.Vector3()).copy(a).lerp(b, k).normalize(); // passe d'une position à l'autre (élan, puis retour au repos)
  const RR = V(-0.22, -0.95, 0.15), RF = V(-0.05, -0.85, 0.5), LR = V(0.22, -0.95, 0.15), LF = V(0.05, -0.85, 0.5);
  switch (id) {
    case "wave": { // le bras monte, la main s'agite du poignet, la tête penche, l'autre main sur la hanche
      const w = s(t * 10) * 0.45;
      return { arms: { R: [mix(RR, V(-0.6, 0.75, 0.2), env), mix(RF, V(-0.1 + w, 1, 0.25), env)], L: [mix(LR, V(0.55, -0.75, -0.1), env), mix(LF, V(-0.55, 0.1, 0.35), env)] },
        head: [0.08 * env, -0.25 * env + 0.05 * s(t * 5)], spine: [-0.04 * env, -0.15 * env], sway: 0.05 * s(t * 5) * env }; }
    case "salute": { // main qui claque au front, torse bombé, regard droit, puis bras qui redescend sec
      const snap = smooth(Math.min(1, t / 0.18)) * out;
      return { arms: { R: [mix(RR, V(-0.85, 0.1, 0.5), snap), mix(RF, V(0.75, 0.55, 0.25), snap)], L: [mix(LR, V(0.15, -1, 0), snap), mix(LF, V(0.05, -1, 0.1), snap)] },
        hands: { R: { at: "head", p: [-0.13, 0.15, 0.14], f: [0.62, 0.42, 0.12], n: [0.25, -0.75, -0.55], k: snap, curl: "flat" } }, feet: { R: [-0.1, 0.125, 0], L: [0.1, 0.125, 0] }, feetW: snap, flat: 0.45, head: [0.12 * snap, 0], spine: [-0.12 * snap, 0] }; }
    case "clap": { // les mains se rejoignent, le corps rebondit, la tête accompagne chaque claque
      const k = 0.5 + 0.5 * s(t * 14);
      return { arms: { R: [mix(RR, V(-0.3, -0.3, 0.9), env), mix(RF, V(0.35 + 0.5 * k, 0.3, 0.8), env)], L: [mix(LR, V(0.3, -0.3, 0.9), env), mix(LF, V(-0.35 - 0.5 * k, 0.3, 0.8), env)] },
        head: [(-0.08 + 0.1 * k) * env, 0.08 * s(t * 3) * env], spine: [0.06 * k * env, 0], bob: 0.03 * k * env }; }
    case "seasonPose":
      return { arms: { R: [V(-1, -0.25, 0.18), V(-0.86, 0.4, 0.6)], L: [V(1, -0.25, 0.18), V(0.86, 0.4, 0.6)] },
        head: [-0.12, 0], spine: [-0.06, 0] };
    case "shrug": { // bras ouverts paumes vers le ciel, tête qui penche, petit recul
      return { arms: { R: [mix(RR, V(-0.4, -0.85, 0.2), env), mix(RF, V(-0.8, 0.2, 0.6), env)], L: [mix(LR, V(0.4, -0.85, 0.2), env), mix(LF, V(0.8, 0.2, 0.6), env)] },
        feet: { R: [-0.13, 0.125, -0.05], L: [0.13, 0.125, 0.05] }, feetW: env, flat: 0.4, head: [0.1 * env, 0], spine: [-0.08 * env, 0], roll: 0.18 * env, bob: 0.03 * env }; }
    case "victory": { // poings levés qui pompent, petits sauts, tête renversée
      const p = s(t * 8);
      return { arms: { R: [mix(RR, V(-0.5, 0.9, 0.1), env), mix(RF, V(-0.3, 1, 0.15 * p), env)], L: [mix(LR, V(0.5, 0.9, 0.1), env), mix(LF, V(0.3, 1, -0.15 * p), env)] },
        fingers: { R: "fist", L: "fist" }, fingersK: env, head: [(0.35 + 0.1 * p) * env, 0], spine: [-0.15 * env, 0], bob: 0.08 * Math.abs(p) * env }; }
    case "dance": { const b = t * 7.2; return {
      arms: { R: [V(-0.7, 0.35 * s(b), 0.6 * c(b)), V(-0.1, 0.9 * s(b + 1), 0.6)], L: [V(0.7, -0.35 * s(b), -0.6 * c(b) + 0.4), V(0.1, -0.9 * s(b + 1), 0.6)] },
      legs: { R: [V(-0.15, -1, 0.35 * Math.max(0, s(b))), V(0, -1, -0.2)], L: [V(0.15, -1, 0.35 * Math.max(0, -s(b))), V(0, -1, -0.2)] },
      head: [0.12 * Math.abs(s(b)), 0.2 * s(b * 0.5)], spine: [0.05 * s(b), 0.3 * s(b * 0.5)], bob: 0.05 * Math.abs(s(b)), sway: 0.35 * s(b * 0.5) }; }
    case "disco": { // le bras monte en diagonale vers le ciel puis redescend en balayant jusqu'à la hanche opposée, en rythme ; hanches qui roulent
      const beat = t * 2, k = 0.5 - 0.5 * c(beat * Math.PI), hip = s(beat * Math.PI);
      const up = V(-0.55, 0.85, 0.25), down = V(0.35, -0.75, 0.5);
      return { arms: { R: [mix(up, down, k), mix(V(-0.4, 0.95, 0.2), V(0.45, -0.6, 0.6), k)], L: [V(0.45, -0.65 + 0.15 * hip, 0.35), V(-0.25 - 0.1 * hip, 0.25, 0.9)] },
        legs: { R: [V(-0.2, -1, 0.18 * (1 - k)), V(0, -1, -0.15)], L: [V(0.2, -1, 0.18 * k), V(0, -1, -0.15)] },
        head: [0.4 - 0.75 * k, -0.35 + 0.55 * k], spine: [-0.1 + 0.2 * k, -0.25 + 0.45 * k], bob: 0.06 * Math.abs(hip), sway: 0.3 * hip }; }
    case "mdr": { // éclat de rire : plié en deux, une main sur le ventre, l'autre qui tape la cuisse, secoué par le rire
      const sh = s(t * 22) * 0.04, slap = Math.max(0, s(t * 7));
      return { arms: { R: [mix(RR, V(-0.25, -0.6, 0.75), env), mix(RF, V(0.7, 0.1, 0.65), env)], L: [mix(LR, V(0.35, -0.85, 0.35), env), mix(LF, V(0.15, -0.75 - 0.2 * slap, 0.55 + 0.2 * slap), env)] },
        head: [(0.45 - 0.6 * Math.min(1, t / 1.2)) * env + sh * 3, 0.15 * s(t * 2)], spine: [(0.15 + 0.35 * Math.min(1, t / 1.2)) * env, 0.1 * s(t * 2)], pitch: 0.12 * env, feet: { R: [-0.17, 0.125, -0.08], L: [0.17, 0.125, 0.08] }, feetW: env, flat: 0.4, fingers: { L: "hold" }, drop: 0.07 * env, bob: Math.abs(sh) * env, sway: 0.05 * s(t * 3) }; }
    case "takel": { // L sur le front, puis les jambes qui sautillent en ciseaux
      const hop = s(t * 9), on = env, up = smooth(Math.min(1, t / 0.22)) * out;
      return { arms: { R: [mix(RR, V(-0.45, 0.45, 0.75), on), mix(RF, V(0.55, 0.75, 0.3), on)], L: [mix(LR, V(0.5, -0.5, 0.5), on), mix(LF, V(0.3, 0.2 * hop, 0.9), on)] },
        hands: { R: { at: "head", p: [-0.015, 0.165, 0.155], f: [0.06, 1, 0], n: [0, 0, 1], k: up, curl: "ell" } }, fingers: { L: "fist" },
        legs: { R: [V(-0.15, -1, 0.45 * Math.max(0, hop)), V(0, -1, -0.3 * Math.max(0, hop))], L: [V(0.15, -1, 0.45 * Math.max(0, -hop)), V(0, -1, -0.3 * Math.max(0, -hop))] },
        head: [0.15 * on, 0.25 * s(t * 4.5)], spine: [-0.05, 0.2 * s(t * 4.5)], bob: 0.08 * Math.abs(hop) * on, sway: 0.25 * s(t * 4.5) }; }
    case "shiver": { // grelotte : bras croisés qui frottent, épaules rentrées, tremblements rapides
      const tr = s(t * 47) * 0.5 + s(t * 31) * 0.5, rub = s(t * 6);
      return { arms: { R: [mix(RR, V(-0.25, -0.55, 0.75), inn), mix(RF, V(0.85, 0.1 + 0.08 * rub, 0.45), inn)], L: [mix(LR, V(0.25, -0.55, 0.75), inn), mix(LF, V(-0.85, 0.1 - 0.08 * rub, 0.45), inn)] },
        legs: { R: [V(-0.05, -1, 0.05), V(0, -1, -0.05)], L: [V(0.05, -1, 0.05), V(0, -1, -0.05)] },
        head: [-0.25 * inn + 0.02 * tr, 0.03 * tr], spine: [0.2 * inn, 0.02 * tr], drop: 0.05 * inn, bob: 0.008 * tr, sway: 0.025 * tr }; }
    case "sleep": { // allongé sur le dos sur son lit, respiration lente
      const br = s(t * 1.4);
      return { pitch: -1.5 * inn, drop: (HIP - 0.2) * inn, arms: { R: [V(-0.25, -0.95, 0.1), V(0.15, -0.6, 0.75)], L: [V(0.25, -0.95, 0.1), V(-0.15, -0.6, 0.75)] },
        legs: { R: [V(-0.06, -1, 0), V(0, -1, 0)], L: [V(0.06, -1, 0), V(0, -1, 0)] }, head: [0.15 + 0.02 * br, 0.3], spine: [0.03 * br, 0], bob: 0.01 * br }; }
    case "shootingstars": { // la tête levée vers le ciel, bras ballants légèrement écartés, le corps flotte doucement
      const on = inn, f = s(t * 1.3);
      return { arms: { R: [mix(RR, V(-0.55, -0.75, 0.15), on), mix(RF, V(-0.5, -0.8, 0.25), on)], L: [mix(LR, V(0.55, -0.75, 0.15), on), mix(LF, V(0.5, -0.8, 0.25), on)] },
        head: [0.75 * on, 0.08 * s(t * 0.7)], spine: [-0.22 * on, 0], pitch: -0.08 * on, bob: (0.03 + 0.03 * f) * on, sway: 0.12 * s(t * 0.5) }; }
    case "fukjerk": { // coups de bassin en rythme, mains devant qui pompent
      const b = t * Math.PI * 2 * 2.1, th = s(b), hit = Math.max(0, th) ** 2, al = s(b * 0.5);
      return { arms: { R: [mix(RR, V(-0.35, -0.25, 0.9), env), mix(RF, V(-0.05, 0.25 + 0.55 * hit * (al > 0 ? 1 : 0.4), 0.95), env)], L: [mix(LR, V(0.35, -0.25, 0.9), env), mix(LF, V(0.05, 0.25 + 0.55 * hit * (al > 0 ? 0.4 : 1), 0.95), env)] },
        drop: 0.04 * env }; }
    case "pullups": { // tractions à une barre imaginaire : bras tendus au-dessus de la tête, le corps monte et descend, jambes croisées
      const on = smooth(Math.min(1, t / 0.5)) * out, k = 0.5 - 0.5 * c(Math.max(0, t - 0.5) * 3.2), up = k * on;
      return { arms: { R: [V(-0.3, 0.9 - 0.9 * up, 0.25 + 0.4 * up), V(0.05, 0.98, 0.1)], L: [V(0.3, 0.9 - 0.9 * up, 0.25 + 0.4 * up), V(-0.05, 0.98, 0.1)] },
        legs: { R: [V(-0.05, -1, 0.15), V(0.15, -1, -0.45)], L: [V(0.05, -1, 0.15), V(-0.15, -1, -0.45)] }, bob: (0.25 + 0.45 * up) * on, head: [0.2 * on, 0], spine: [-0.05 * on, 0] }; }
    case "sit": { // s'assoit en tailleur (élan vers l'arrière, tassement), en appui sur les mains posées derrière lui, regarde autour
      const on = smooth(Math.min(1, t / 0.7)) * out, settle = Math.max(0, 1 - Math.abs(t - 0.78) / 0.16), h = smooth(Math.max(0, Math.min(1, (t - 0.3) / 0.4))) * out;
      return { point: on > 0.5 ? { R: [0.62, -0.12, 0.6], L: [-0.62, 0.02, 0.6] } : null, drop: 0.795 * on + 0.015 * settle, pitch: -0.14 * on, legs: { R: [V(-0.62, 0.02 - (1 - on), 0.75), V(0.86, -0.17, 0.3)], L: [V(0.62, 0.02 - (1 - on), 0.75), V(-0.8, -0.12, 0.52)] },
        arms: { R: [V(-0.35, -0.85, -0.3), V(-0.1, -0.9, -0.3)], L: [V(0.35, -0.85, -0.3), V(0.1, -0.9, -0.3)] }, hands: { R: { p: [-0.3, 0.012, -0.3], f: [-0.75, 0, -0.65], n: [0, -1, 0], k: h, curl: "flat" }, L: { p: [0.3, 0.012, -0.3], f: [0.75, 0, -0.65], n: [0, -1, 0], k: h, curl: "flat" } },
        head: [(0.05 + 0.08 * s(t * 0.9)) * on, 0.45 * s(t * 0.6) * on], spine: [(0.02 + 0.03 * s(t * 1.6)) * on, 0.08 * s(t * 0.6) * on] }; }
    case "moonwalk": { // glisse en arrière : une jambe tendue qui glisse, l'autre sur la pointe, bras qui accompagnent
      const st = s(t * 5.5), on = env;
      return { legs: { R: [V(-0.12, -1, -0.25 * st), V(0, -1, -0.35 * Math.max(0, st))], L: [V(0.12, -1, 0.25 * st), V(0, -1, -0.35 * Math.max(0, -st))] },
        arms: { R: [V(-0.3, -0.85, 0.3 - 0.4 * st), V(-0.3, -0.4, 0.8)], L: [V(0.3, -0.85, 0.3 + 0.4 * st), V(0.3, -0.4, 0.8)] }, head: [0.1, 0.1 * st], spine: [-0.05, 0.12 * st], bob: 0.03 * Math.abs(st) * on, slideBack: on }; }
    case "robot": { // saccades : tout bouge par crans, la tête claque d'un côté à l'autre
      const q = Math.floor(t * 4) / 4, a = Math.floor(q * 2) % 4;
      const poses = [[V(-0.9, 0, 0.3), V(-0.1, 0, 1)], [V(-0.9, 0, 0.3), V(-0.2, 1, 0.1)], [V(-0.3, -0.9, 0.3), V(0, -0.2, 1)], [V(-0.9, 0.1, 0.2), V(-0.3, -1, 0.1)]];
      const P = poses[a], Q = poses[(a + 2) % 4];
      return { arms: { R: P, L: [V(-Q[0].x, Q[0].y, Q[0].z), V(-Q[1].x, Q[1].y, Q[1].z)] }, head: [0, [0.4, 0, -0.4, 0][a]], spine: [0, [0, 0.25, 0, -0.25][a]], sway: [0, 0.4, 0, -0.4][a], bob: a % 2 ? 0.03 : 0 }; }
    case "flex": { // double biceps, puis pose de profil, le torse se tourne
      const k = 0.5 + 0.5 * s(t * 6), side = t > D / 2;
      return side ? { arms: { R: [V(-0.6, -0.4, 0.7), V(0.7, 0.2, 0.7)], L: [V(0.6, -0.5, 0.6), V(-0.7, 0.1, 0.7)] }, fingers: { R: "fist", L: "fist" }, spine: [0.1, 0.45 * env], head: [0, -0.5 * env], bob: 0.02 * k }
        : { arms: { R: [mix(RR, V(-1, 0.15, 0.1), env), mix(RF, V(-0.15 - 0.2 * k, 1, 0.2), env)], L: [mix(LR, V(1, 0.15, 0.1), env), mix(LF, V(0.15 + 0.2 * k, 1, 0.2), env)] }, fingers: { R: "fist", L: "fist" }, fingersK: env, head: [0.15 * env, 0.1 * s(t * 3)], spine: [-0.12 * env, 0], bob: 0.02 * k }; }
    case "spin": return { arms: { R: [V(-1, 0.15, 0), V(-1, 0.2, 0)], L: [V(1, 0.15, 0), V(1, 0.2, 0)] }, head: [0.25, 0], spin: t * 13 * Math.min(1, t * 2) * Math.max(0, 1 - Math.max(0, t - 1.9) * 2) };
    case "bow": { // révérence : petit recul d'élan, une jambe glisse derrière, buste qui plonge, main au cœur, l'autre bras qui balaie, puis on se redresse
      const wind = s(Math.min(1, t / 0.4) * Math.PI) * 0.5, k = smooth(Math.max(0, Math.min(1, (t - 0.25) / 0.55))) * smooth(Math.max(0, Math.min(1, (2.35 - t) / 0.5))), br = s(t * 5) * 0.03 * k;
      return { arms: { R: [mix(RR, V(-0.2, -0.6, 0.75), k), mix(RF, V(0.75, 0.25, 0.6), k)], L: [mix(LR, V(0.85, -0.25 + 0.3 * wind, -0.25), k), mix(LF, V(0.95, 0.05, -0.2), k)] },
        feet: { R: [-0.13 + 0.05 * k, 0.125 + 0.05 * s(k * Math.PI), -0.06 - 0.26 * k], L: [0.12, 0.125, 0.06 + 0.05 * k] }, feetW: Math.min(1, t * 6) * out, flat: 0.35,
        spine: [(0.75 + br) * k - 0.2 * wind, 0.1 * k], pitch: 0.22 * k, drop: 0.13 * k, head: [-0.3 * k + 0.2 * wind, 0] }; }
    case "facepalm": { // la main claque sur le visage, la tête tombe dedans puis fait non, épaules qui s'affaissent, l'autre main sur la hanche
      const hitK = smooth(Math.min(1, t / 0.28)) * out, sag = smooth(Math.max(0, Math.min(1, (t - 0.25) / 0.45))) * out, no = s(t * 4.6) * sag;
      return { arms: { R: [mix(RR, V(-0.35, -0.1, 0.9), hitK), mix(RF, V(0.55, 0.8, 0.2), hitK)], L: [mix(LR, V(0.75, -0.65, -0.1), env), mix(LF, V(-0.6, -0.55, 0.45), env)] },
        hands: { R: { at: "head", p: [0.0, 0.095, 0.165], f: [0.45, 0.9, 0.05], n: [0.05, 0, -1], k: hitK, curl: "flat" } }, feet: { R: [-0.14, 0.125, -0.05], L: [0.14, 0.125, 0.05] }, feetW: env, flat: 0.4,
        head: [-0.5 * sag, 0.2 * no], spine: [0.26 * sag, 0.05 * no], drop: 0.03 * sag, sway: 0.03 * no }; }
    case "guitar": { const st = s(t * 15), hb = Math.abs(s(t * 8)); return { arms: { L: [V(0.75, -0.15, 0.6), V(0.25, 0.25, 1)], R: [V(-0.35, -0.65, 0.65), V(0.35 + 0.25 * st, -0.35, 0.8)] },
      legs: { R: [V(-0.3, -1, 0.1), V(0, -1, -0.1)], L: [V(0.3, -1, 0.1), V(0, -1, -0.1)] }, head: [-0.35 * hb + 0.1, 0.15 * s(t * 2)], spine: [0.15 * hb, 0.1 * s(t * 2)], bob: 0.04 * hb, pitch: 0.1 + 0.08 * Math.abs(s(t * 4)), sway: 0.2 * s(t * 2) }; }
    case "pushups": { const k = 0.5 + 0.5 * s(t * 4.5), on = Math.min(1, t * 2.5); return { pitch: 1.32 * on, drop: (0.5 + 0.12 * k) * on, head: [0.6 * on, 0],
      arms: { R: [V(-0.25, -0.3 + 0.25 * k, 0.9), V(-0.05, -0.15, 1)], L: [V(0.25, -0.3 + 0.25 * k, 0.9), V(0.05, -0.15, 1)] }, legs: { R: [V(-0.08, -1, 0.05), V(0, -1, 0)], L: [V(0.08, -1, 0.05), V(0, -1, 0)] } }; }
    case "meditate": { const on = Math.min(1, t * 2), br = s(t * 1.6); return { drop: 0.52 * on, bob: 0.08 * br * on, head: [(-0.15 + 0.05 * br) * on, 0], spine: [-0.04 * br * on, 0],
      legs: { R: [V(-0.75, -0.15, 0.65), V(0.85, -0.25, 0.2)], L: [V(0.75, -0.15, 0.65), V(-0.85, -0.25, 0.2)] },
      arms: { R: [V(-0.35, -0.85, 0.35), V(-0.4, -0.2, 0.9)], L: [V(0.35, -0.85, 0.35), V(0.4, -0.2, 0.9)] } }; }
    case "dj": { // une main sur le casque, l'autre qui scratche, tête qui hoche
      const sc = s(t * 9), nod = Math.abs(s(t * 7.6));
      return { hands: { R: { at: "head", p: [-0.185, 0.09, 0.01], f: [0.05, 0.75, -0.55], n: [1, 0, 0], k: env, curl: "hold" } }, feet: { R: [-0.18, 0.125, -0.07], L: [0.18, 0.125, 0.07] }, feetW: env, flat: 0.45, arms: { R: [V(-0.4, 0.35, 0.6), V(0.6, 0.8, 0.1)], L: [V(0.3, -0.45, 0.85), V(-0.1 + 0.35 * sc, -0.1, 0.95)] }, drop: 0.06 + 0.04 * nod, head: [-0.25 * nod, 0.25], spine: [0.15 * nod, 0.15], sway: 0.1 * s(t * 3.8) }; }
    case "chicken": { // bras en ailes qui battent, tête qui picore, genoux qui plient
      const f = s(t * 10), p = Math.max(0, s(t * 5));
      return { arms: { R: [V(-0.7, -0.2 + 0.4 * f, 0.1), V(0.5, 0.2, 0.6)], L: [V(0.7, -0.2 + 0.4 * f, 0.1), V(-0.5, 0.2, 0.6)] }, legs: { R: [V(-0.25, -0.9, 0.3 * p), V(0, -1, -0.3 * p)], L: [V(0.25, -0.9, 0.3 * (1 - p)), V(0, -1, -0.3 * (1 - p))] },
        head: [-0.35 * p, 0], spine: [0.25 * p, 0], bob: 0.05 * Math.abs(f), drop: 0.08 }; }
    case "dch_rise": { // sort de terre en griffant, se redresse par à-coups, craque la nuque puis rugit bras levés
      const k1 = smooth(Math.min(1, t / 0.3)), rise = smooth(Math.min(1, Math.max(0, (t - 1.3) / 1.3))), jerk = Math.floor(rise * 5) / 5, roar = smooth(Math.min(1, Math.max(0, (t - 3.0) / 0.35))) * out, claw = s(t * 9);
      const drop = 0.78 * (1 - jerk) * k1, low = drop > 0.05;
      const arms = t < 1.4 ? { R: [V(-0.25, 0.85 + 0.1 * claw, 0.35), V(-0.15, 0.95, 0.25 + 0.2 * claw)], L: [V(0.25, 0.85 - 0.1 * claw, 0.35), V(0.15, 0.95, 0.25 - 0.2 * claw)] }
        : roar > 0.02 ? { R: [V(-0.75, 0.6, 0.15), V(-0.5, 0.85, 0.1)], L: [V(0.75, 0.6, 0.15), V(0.5, 0.85, 0.1)] }
        : { R: [V(-0.15, 0.05, 1), V(-0.1, 0, 1)], L: [V(0.15, 0.1, 1), V(0.1, 0.05, 1)] };
      return { drop, pitch: 0.45 * (1 - rise) * k1, arms, legs: low ? { R: [V(-0.3, -0.45, 0.85), V(0.05, -0.9, -0.4)], L: [V(0.3, -0.45, 0.85), V(-0.05, -0.9, -0.4)] } : undefined,
        head: [roar > 0.02 ? -0.6 * roar : t < 1.4 ? -0.5 : 0.35, t > 2.6 && t < 3.0 ? 0.7 : 0.15 * s(t * 2)], spine: [roar > 0.02 ? -0.25 * roar : 0.2, 0], roll: 0.1 * s(t * 3) * (1 - roar), bob: t < 1.4 ? 0.03 * Math.abs(claw) : 0 }; }
    case "zombie": { // bras tendus devant, tête penchée, démarche raide qui tangue
      const w = s(t * 3);
      return { arms: { R: [V(-0.15, 0.05, 1), V(-0.1, 0, 1)], L: [V(0.15, 0.1, 1), V(0.1, 0.05, 1)] }, legs: { R: [V(-0.12, -1, 0.25 * w), V(0, -1, 0)], L: [V(0.12, -1, -0.25 * w), V(0, -1, 0)] },
        head: [-0.2, 0.4 + 0.1 * w], spine: [0.15, 0.1 * w], roll: 0.15 * w, sway: 0.15 * w }; }
    case "boxe": { // garde haute, enchaînement jab-direct, petits sautillements
      const ph = (t * 3) % 2, jab = Math.max(0, s(t * 3 * Math.PI) * (ph < 1 ? 1 : 0)), cross = Math.max(0, s(t * 3 * Math.PI) * (ph >= 1 ? 1 : 0)), hop = Math.abs(s(t * 9));
      return { fingers: { R: "fist", L: "fist" }, feet: { R: [-0.17, 0.125 + 0.05 * Math.max(0, s(t * 9)), -0.2 + 0.04 * cross], L: [0.13, 0.125 + 0.05 * Math.max(0, -s(t * 9)), 0.17 + 0.07 * jab] }, feetW: env, flat: 0.3, drop: 0.09 * env, arms: { L: [mix(V(0.35, -0.45, 0.6), V(0.1, 0.15, 1), jab), mix(V(-0.3, 0.75, 0.55), V(-0.05, 0.15, 1), jab)], R: [mix(V(-0.35, -0.45, 0.6), V(-0.1, 0.15, 1), cross), mix(V(0.3, 0.75, 0.55), V(0.05, 0.15, 1), cross)] },
        head: [-0.15, 0.1 * (jab - cross)], spine: [0.15, 0.35 * cross - 0.3 * jab], bob: 0.04 * hop }; }
    case "selfie": { // téléphone à bout de bras (accessoire + IK), sourire, V de l'autre main ; on se recadre entre les deux photos
      const k = env, re = smooth(Math.max(0, Math.min(1, (t - 1.45) / 0.4))), pop = Math.max(0, 1 - Math.abs(t - 1.2) / 0.16) + Math.max(0, 1 - Math.abs(t - 2.28) / 0.16), v = smooth(Math.max(0, Math.min(1, (t - 0.45) / 0.35))) * out;
      return { arms: { R: [mix(RR, V(-0.25, 0.3, 0.9), k), mix(RF, V(-0.1, 0.5, 0.85), k)], L: [mix(LR, V(0.35, -0.55, 0.6), k), mix(LF, V(-0.05, 0.85, 0.45), k)] },
        hands: { L: { p: [0.2 - 0.02 * re, 1.5 + 0.1 * re + 0.012 * pop, 0.2], f: [0.12 - 0.35 * re, 1, 0.05], n: [-0.15, 0, 1], k: v, curl: "vee" } }, feet: { R: [-0.15, 0.125, -0.12], L: [0.14, 0.125, 0.1] }, feetW: k, flat: 0.35,
        head: [(0.12 + 0.05 * pop) * k, (-0.3 + 0.08 * re) * k], spine: [(-0.1 - 0.05 * pop) * k, (-0.12 + 0.24 * re) * k], roll: (0.05 - 0.13 * re) * k, drop: 0.03 * k + 0.015 * pop }; }
    // ---- spéciales de la semaine (avec leur musique) ----
    case "ifyouknow": { // un genou à terre, une rose tendue, abattu, la tête basse ; respiration lourde
      const on = smooth(Math.min(1, t / 0.9)) * out, br = s(t * 1.6), sob = Math.max(0, s(t * 0.7)) ** 3;
      return { drop: 0.47 * on, arms: { R: [mix(RR, V(-0.22, -0.42, 0.88), on), mix(RF, V(-0.02, -0.28 - 0.04 * br, 0.96), on)], L: [mix(LR, V(0.3, -0.85, 0.4), on), mix(LF, V(-0.1, -0.85, 0.5), on)] },
        legs: { R: [V(-0.14, -0.12 * on - (1 - on), 0.99 * on), V(0, -1, 0.06)], L: [V(0.12, -1, 0.05), V(0, -0.2 * on - (1 - on), -0.98 * on)] },
        head: [(-0.6 - 0.05 * br - 0.1 * sob) * on, 0.06 * s(t * 0.4)], spine: [(0.28 + 0.03 * br) * on, -0.05], pitch: 0.06 * on, bob: 0.01 * br }; }
    case "x2x4x8": { // il s'élève, les yeux vers le ciel, les bras tendus vers la lumière comme pour la rejoindre
      const rise = smooth(Math.min(1, t / (D * 0.85))) * out, reach = 0.5 + 0.5 * s(t * 2.1), sw = s(t * 0.9);
      return { bob: 1.15 * rise + 0.04 * s(t * 2.4), arms: { R: [mix(RR, V(-0.25, 0.9, 0.3 + 0.1 * reach), inn), mix(RF, V(-0.12, 0.98, 0.15 + 0.15 * reach), inn)], L: [mix(LR, V(0.25, 0.85 + 0.1 * reach, 0.3), inn), mix(LF, V(0.12, 0.98, 0.25 - 0.1 * reach), inn)] },
        legs: { R: [V(-0.08, -1, 0.12 + 0.08 * sw), V(0, -1, -0.25)], L: [V(0.08, -1, 0.05 - 0.08 * sw), V(0, -1, -0.35)] }, head: [0.9 * inn, 0.08 * sw], spine: [-0.18 * inn, 0], pitch: -0.1 * inn, spin: 0.35 * sw * rise }; }
    case "longwayhome": { // en selle, lunettes noires, le regard droit devant ; bassin, mains et pieds sont posés sur la moto par son accessoire (rig)
      const on = smooth(Math.min(1, t / 0.4)) * out, cor = s(t * 0.55) * 0.12, w = s(t * 0.8);
      return { drop: 0.18 * on, arms: { R: [mix(RR, V(-0.45, -0.5, 0.74), on), mix(RF, V(-0.05, -0.1, 0.95), on)], L: [mix(LR, V(0.45, -0.5, 0.74), on), mix(LF, V(0.05, -0.1, 0.95), on)] },
        legs: { R: [V(-0.3, -0.4 * on - (1 - on), 0.84 * on), V(0, -0.95, 0.2 * on)], L: [V(0.3, -0.4 * on - (1 - on), 0.84 * on), V(0, -0.95, 0.2 * on)] },
        head: [(0.26 + 0.02 * w) * on, -cor * 0.5 + 0.06 * s(t * 0.37) * on], spine: [(0.13 + 0.015 * w) * on, 0], roll: cor * on }; }
    case "check": { // danse au ralenti : ondulations lentes et esquives (penché en arrière, pas de côté)
      const ph = (t * 0.32) % 4, i = Math.floor(ph), k = smooth(ph - i), sl = s(t * 1.15), on = env;
      const dodge = i === 1 ? s(k * Math.PI) : 0, side = i === 3 ? s(k * Math.PI) : 0, low = i === 2 ? s(k * Math.PI) : 0;
      return { arms: { R: [V(-0.6 - 0.2 * dodge, 0.1 + 0.4 * sl + 0.5 * dodge, 0.35 - 0.3 * dodge), V(-0.3, 0.5 + 0.4 * sl, 0.6)], L: [V(0.55, -0.2 - 0.3 * sl + 0.6 * dodge, 0.5), V(0.4, 0.3 - 0.4 * sl, 0.7)] },
        legs: { R: [V(-0.18 - 0.2 * side, -1, 0.15 + 0.25 * dodge), V(0, -1, -0.2 - 0.3 * low)], L: [V(0.18, -1, 0.1 - 0.3 * dodge), V(0, -1, -0.2 - 0.3 * low)] },
        head: [0.1 + 0.35 * dodge - 0.2 * low, 0.25 * sl], spine: [0.08 * sl - 0.2 * dodge + 0.3 * low, 0.3 * sl], pitch: (-0.85 * dodge + 0.25 * low) * on, roll: (0.35 * side + 0.05 * sl) * on,
        sway: (0.35 * s(t * 0.6) + 0.5 * side) * on, drop: (0.22 * low + 0.1 * dodge) * on, bob: 0.02 * sl }; }
    // ---- boutique ----
    case "twist": { const b = t * 7, k = s(b); return { spin: 0.55 * k * env, legs: { R: [V(-0.15, -1, 0.25), V(0, -1, -0.35)], L: [V(0.15, -1, 0.25), V(0, -1, -0.35)] }, drop: 0.12 * env + 0.04 * Math.abs(k),
      arms: { R: [V(-0.6, -0.3, 0.5 - 0.4 * k), V(-0.2, 0.3, 0.9)], L: [V(0.6, -0.3, 0.5 + 0.4 * k), V(0.2, 0.3, 0.9)] }, head: [0.1, -0.35 * k], spine: [0.1, -0.4 * k] }; }
    case "lasso": { // le bras tourne au-dessus de la tête, puis lance
      const throwK = smooth(Math.max(0, Math.min(1, (t - 3.2) / 0.35))), a = t * 9;
      return { arms: { R: [mix(V(-0.3, 0.95, 0.1), V(-0.2, 0.3, 0.95), throwK), mix(V(-0.2 + 0.25 * c(a), 0.85, 0.25 * s(a)), V(-0.05, 0.2, 1), throwK)], L: [mix(LR, V(0.45, -0.5, 0.6), env), mix(LF, V(-0.2, -0.2, 0.95), env)] },
        legs: { R: [V(-0.22, -1, 0.1), V(0, -1, -0.1)], L: [V(0.22, -1, -0.1), V(0, -1, -0.1)] }, head: [0.25 - 0.2 * throwK, 0], spine: [-0.05 + 0.2 * throwK, -0.2 * throwK], bob: 0.02 * Math.abs(s(t * 4.5)) }; }
    case "mime": { // les paumes à plat sur une vitre invisible, qui se décollent l'une après l'autre pour en chercher le bord
      const m = s(t * 1.4), step = (o) => { const u = (t * 0.85 + o) % 1, lift = u < 0.4 ? s(u / 0.4 * Math.PI) : 0; return [Math.floor(t * 0.85 + o) + smooth(Math.min(1, u / 0.4)), lift]; };
      const [a, la] = step(0), [b, lb] = step(0.5), y = q => 1.36 + 0.13 * s(q * 2.4), x = q => 0.06 * s(q * 1.7), Z = 0.4;
      return { arms: { R: [mix(RR, V(-0.35, 0.1, 0.92), env), mix(RF, V(0.15, 0.55, 0.82), env)], L: [mix(LR, V(0.35, 0.1, 0.92), env), mix(LF, V(-0.15, 0.55, 0.82), env)] },
        hands: { R: { p: [-0.2 + x(a), y(a), Z - 0.09 * la], f: [0.08, 1, 0.12 * la], n: [0, 0, 1], k: env, curl: "flat" }, L: { p: [0.2 + x(b + 2), y(b + 2), Z - 0.09 * lb], f: [-0.08, 1, 0.12 * lb], n: [0, 0, 1], k: env, curl: "flat" } },
        feet: { R: [-0.15, 0.125, -0.06], L: [0.15, 0.125, 0.06] }, feetW: env, flat: 0.35, drop: 0.05 * env, head: [0.05, -0.3 * m], spine: [0.06, 0.1 * m], roll: 0.05 * m * env }; }
    case "sprintplace": { const b = t * 13, k = s(b); return { arms: { R: [V(-0.36, -0.5, 0.7 * k), V(-0.06, 0.5, 0.85)], L: [V(0.36, -0.5, -0.7 * k), V(0.06, 0.5, 0.85)] },
      legs: { R: [V(-0.12, -0.6 + 0.4 * Math.max(0, k), 0.8 * Math.max(0, k)), V(0, -1, -0.4)], L: [V(0.12, -0.6 + 0.4 * Math.max(0, -k), 0.8 * Math.max(0, -k)), V(0, -1, -0.4)] },
      bob: 0.06 * Math.abs(k), head: [0.05, 0], spine: [0.12, 0.12 * k], pitch: 0.08 }; }
    case "hula": { const a = t * 9; return { arms: { R: [mix(RR, V(-0.45, 0.85, 0.15), env), mix(RF, V(0.1, 1, 0.1), env)], L: [mix(LR, V(0.45, 0.85, 0.15), env), mix(LF, V(-0.1, 1, 0.1), env)] },
      legs: { R: [V(-0.15, -1, 0.1), V(0, -1, -0.15)], L: [V(0.15, -1, 0.1), V(0, -1, -0.15)] }, roll: 0.12 * s(a) * env, pitch: 0.1 * c(a) * env, sway: 0.08 * s(a), head: [0.1, -0.1 * s(a)], drop: 0.05 }; }
    case "salto": { // élan, salto arrière, réception
      const crouch = Math.max(0, 1 - Math.abs(t - 0.2) / 0.2), fl = Math.max(0, Math.min(1, (t - 0.3) / 0.75)), air = s(fl * Math.PI), land = Math.max(0, 1 - Math.abs(t - 1.15) / 0.2);
      return { pitch: -fl * Math.PI * 2, bob: 1.05 * air, drop: 0.35 * crouch + 0.3 * land, legs: { R: [V(-0.12, -0.4 - 0.6 * (1 - air), 0.9 * air + 0.1), V(0, -1, -0.8 * air)], L: [V(0.12, -0.4 - 0.6 * (1 - air), 0.9 * air + 0.1), V(0, -1, -0.8 * air)] },
        arms: { R: [V(-0.35, 0.8 - 1.2 * crouch, 0.3), V(-0.1, 0.9 - crouch, 0.3)], L: [V(0.35, 0.8 - 1.2 * crouch, 0.3), V(0.1, 0.9 - crouch, 0.3)] }, head: [0.2 * air, 0] }; }
    // ---- quêtes ----
    case "dab": { const k = env * (t < 1.2 ? smooth(Math.min(1, t / 0.25)) : smooth(Math.max(0, Math.min(1, (t - 1.45) / 0.2)))), side = t < 1.3 ? 1 : -1;
      return { arms: { R: [mix(RR, side > 0 ? V(-0.75, 0.55, 0.2) : V(0.2, 0.25, 0.95), k), mix(RF, side > 0 ? V(-0.8, 0.5, 0.1) : V(0.85, 0.35, -0.1), k)], L: [mix(LR, side > 0 ? V(-0.2, 0.25, 0.95) : V(0.75, 0.55, 0.2), k), mix(LF, side > 0 ? V(-0.85, 0.35, -0.1) : V(0.8, 0.5, 0.1), k)] },
        head: [-0.45 * k, -0.55 * side * k], spine: [0.15 * k, -0.15 * side * k] }; }
    case "fingerguns": { const pew = Math.max(0, s(t * 9)) ** 4, blow = smooth(Math.max(0, (t - 2.1) / 0.3)) * out;
      return { arms: { R: [mix(RR, V(-0.25, 0.05, 0.97), env), mix(RF, mix(V(-0.05, 0.1 + 0.3 * pew, 0.99), V(0.5, 0.75, 0.3), blow), env)], L: [mix(LR, V(0.25, 0.05, 0.97), env * (1 - blow)), mix(LF, V(0.05, 0.1 + 0.3 * pew, 0.99), env * (1 - blow))] },
        fingers: { R: "ell", L: "ell" }, fingersK: env, feet: { R: [-0.16, 0.125, -0.07], L: [0.16, 0.125, 0.07] }, feetW: env, flat: 0.4, drop: 0.04 * env, head: [0.05 - 0.15 * blow, -0.15 * blow], spine: [-0.05, 0.1 * s(t * 2)], bob: 0.02 * pew, roll: 0.05 * s(t * 3) }; }
    case "airpiano": { const a = s(t * 2.2), f = s(t * 17);
      return { arms: { R: [mix(RR, V(-0.25, -0.45, 0.86), env), mix(RF, V(-0.2 + 0.35 * a, -0.05 + 0.08 * Math.max(0, f), 0.95), env)], L: [mix(LR, V(0.25, -0.45, 0.86), env), mix(LF, V(0.2 + 0.35 * a, -0.05 + 0.08 * Math.max(0, -f), 0.95), env)] },
        head: [-0.15 + 0.12 * Math.abs(s(t * 4.4)), 0.3 * a], spine: [0.15, 0.25 * a], sway: 0.1 * a, drop: 0.05 }; }
    case "karate": { const ph = Math.floor(t / 1.1) % 4, k = s(Math.min(1, (t % 1.1) / 0.35) * Math.PI / 2) * env;
      const pose = [ // coup de poing, blocage haut, coup de pied, salut
        { arms: { R: [V(-0.15, 0.1, 1), V(-0.05, 0.1, 1)], L: [V(0.3, -0.4, 0.6), V(-0.4, 0.5, 0.6)] }, spine: [0.1, -0.35], legs: { R: [V(-0.3, -1, -0.2), V(0, -1, -0.1)], L: [V(0.3, -1, 0.3), V(0, -1, -0.1)] }, drop: 0.18 },
        { arms: { R: [V(-0.5, 0.65, 0.5), V(0.7, 0.6, 0.3)], L: [V(0.3, -0.4, 0.7), V(-0.3, 0.6, 0.6)] }, spine: [0, 0.3], legs: { R: [V(-0.3, -1, 0.2), V(0, -1, -0.1)], L: [V(0.3, -1, -0.2), V(0, -1, -0.1)] }, drop: 0.18 },
        { arms: { R: [V(-0.4, -0.3, 0.6), V(0.3, 0.6, 0.6)], L: [V(0.4, -0.3, 0.6), V(-0.3, 0.6, 0.6)] }, spine: [-0.2, -0.2], legs: { R: [V(-0.1, 0.1, 1), V(0, 0.15, 1)], L: [V(0.15, -1, 0), V(0, -1, -0.1)] }, roll: -0.15 },
        { arms: { R: [V(-0.2, -0.2, 0.95), V(0.6, 0.6, 0.5)], L: [V(0.2, -0.2, 0.95), V(-0.6, 0.6, 0.5)] }, pitch: 0.35, head: [-0.3, 0] },
      ][ph];
      return { ...pose, fingers: ph === 3 ? { R: "fist", L: "flat" } : { R: "fist", L: "fist" }, fingersK: env, arms: { R: [mix(RR, pose.arms.R[0], k), mix(RF, pose.arms.R[1], k)], L: [mix(LR, pose.arms.L[0], k), mix(LF, pose.arms.L[1], k)] }, drop: (pose.drop || 0) * k, pitch: (pose.pitch || 0) * k, roll: (pose.roll || 0) * k }; }
    case "slowclap": { const k = 0.5 + 0.5 * s(t * 3.2 - 1.6), cl = k > 0.97 ? 1 : 0;
      return { arms: { R: [mix(RR, V(-0.3, -0.35, 0.88), env), mix(RF, V(0.15 + 0.5 * k, 0.3, 0.85), env)], L: [mix(LR, V(0.3, -0.35, 0.88), env), mix(LF, V(-0.15 - 0.5 * k, 0.3, 0.85), env)] },
        head: [-0.05 - 0.05 * cl, 0.15], spine: [-0.06, 0], roll: 0.04 }; }
    case "yoga": { const tree = t < 3.4, k = tree ? smooth(Math.min(1, t / 0.8)) : smooth(Math.min(1, (t - 3.4) / 0.8)), br = s(t * 1.2);
      return tree ? { arms: { R: [mix(RR, V(-0.15, 0.95, 0.1), k), mix(RF, V(0.35, 0.92, 0.1), k)], L: [mix(LR, V(0.15, 0.95, 0.1), k), mix(LF, V(-0.35, 0.92, 0.1), k)] },
          legs: { R: [V(-0.1, -1, 0.02), V(0, -1, 0)], L: [V(0.55, -0.6 * k - (1 - k), 0.3 * k), V(-0.75, -0.65, 0.1)] }, head: [0.05 * br, 0], bob: 0.01 * br, sway: 0.03 * br }
        : { arms: { R: [mix(RR, V(-1, 0.1, 0.05), k * out), mix(RF, V(-1, 0.1, 0.05), k * out)], L: [mix(LR, V(1, 0.1, 0.05), k * out), mix(LF, V(1, 0.1, 0.05), k * out)] },
          legs: { R: [V(-0.6, -0.8, 0.1), V(-0.1, -1, 0)], L: [V(0.5, -0.6, 0.6), V(0, -1, -0.05)] }, drop: 0.25 * k * out, head: [0, 0.7 * k * out], spine: [0, 0.2], sway: 1.2 * k * out }; }
    // ---- passe de combat ----
    case "s0_parade": { const step = s(t * 6), sal = t > 2.5 && t < 4 ? smooth(Math.min(1, (t - 2.5) / 0.2)) * smooth(Math.min(1, (4 - t) / 0.2)) : 0;
      return { hands: { R: { at: "head", p: [-0.13, 0.15, 0.14], f: [0.62, 0.42, 0.12], n: [0.25, -0.75, -0.55], k: sal, curl: "flat" } }, arms: { R: [mix(V(-0.2, -0.6, 0.6 * step), V(-0.85, 0.1, 0.5), sal), mix(V(0, -0.2, 0.95), V(0.75, 0.55, 0.25), sal)], L: [V(0.2, -0.95, -0.25 * step), V(0.1, -0.9, 0.3)] },
        legs: { R: [V(-0.12, -0.55 + 0.45 * Math.max(0, -step), 0.75 * Math.max(0, step)), V(0, -1, -0.2)], L: [V(0.12, -0.55 + 0.45 * Math.max(0, step), 0.75 * Math.max(0, -step)), V(0, -1, -0.2)] },
        head: [0.12, 0], spine: [-0.12, 0], bob: 0.04 * Math.abs(step) }; }
    case "s0_trophee": { const lift = smooth(Math.min(1, t / 0.6)) * out, pump = 0.5 + 0.5 * s(t * 5);
      return { arms: { R: [mix(RR, V(-0.5, 0.78 + 0.1 * pump, 0.38), lift), mix(RF, V(0.48, 0.9, 0.1), lift)], L: [mix(LR, V(0.5, 0.78 + 0.1 * pump, 0.38), lift), mix(LF, V(-0.48, 0.9, 0.1), lift)] },
        head: [0.45 * lift, 0.1 * s(t * 2)], spine: [-0.18 * lift, 0], bob: 0.05 * pump * lift }; }
    case "s1_filsucre": { // la main droite tourne le bâton, le montre au ciel, puis deux bouchées et un dernier salut
      const spin = smooth(Math.min(1, t / 0.3)) * (1 - smooth(seg(t, 3.2, 3.6))), up = smooth(seg(t, 3.2, 3.7)) * (1 - smooth(seg(t, 3.95, 4.3))) + smooth(seg(t, 5.3, 5.6)) * out, eat = smooth(seg(t, 3.95, 4.3)) * (1 - smooth(seg(t, 5.25, 5.5))), a = t * 8.5, bite = Math.max(0, 1 - Math.abs(t - 4.5) / 0.16) + Math.max(0, 1 - Math.abs(t - 5) / 0.16), swing = s(t * 4.25);
      const RU = mix(mix(RR, V(-0.32 + 0.08 * c(a), -0.62, 0.6 + 0.08 * s(a)), spin), V(-0.5, 0.75, 0.35), up), RL = mix(mix(RF, V(0.12 + 0.26 * c(a), 0.12, 0.9 + 0.26 * s(a)), spin), V(-0.12, 0.97, 0.25), up);
      return { arms: { R: [mix(RU, V(-0.35, -0.5, 0.65), eat), mix(RL, V(0.35, 0.55, 0.6), eat)], L: [mix(mix(LR, V(0.62, -0.72, -0.12), Math.max(spin, eat)), V(0.75, 0.35, 0.3), up), mix(mix(LF, V(-0.62, -0.25, 0.42), Math.max(spin, eat)), V(0.35, 0.85, 0.35), up)] },
        hands: { R: { at: "head", p: [-0.04, -0.29 + 0.02 * bite, 0.31 - 0.06 * bite], f: [0.35, 0.75, 0.2], n: [0.2, 0.1, -1], k: eat, curl: "hold" } }, fingers: { R: "hold" }, fingersK: env,
        feet: { R: [-0.14, 0.125, -0.03], L: [0.14, 0.125, 0.04] }, feetW: env, flat: 0.4, head: [-0.16 * spin + 0.3 * up - 0.16 * bite, 0.12 * swing * spin], spine: [0.05 * spin - 0.14 * up + 0.06 * bite, 0.12 * swing * spin], sway: 0.12 * swing * (spin + 0.5 * up), bob: 0.025 * Math.abs(swing) * env }; }
    case "s1_avion": { // bras en ailes : petites foulées, virages à gauche et à droite, un looping de buste à la fin
      const step = s(t * 11), bank = s(t * 1.9) * env, dive = smooth(seg(t, 3.5, 3.9)) * (1 - smooth(seg(t, 4.2, 4.6)));
      return { arms: { R: [mix(RR, V(-1, 0.06 - 0.42 * bank, -0.12), env), mix(RF, V(-1, 0.06 - 0.5 * bank, -0.1), env)], L: [mix(LR, V(1, 0.06 + 0.42 * bank, -0.12), env), mix(LF, V(1, 0.06 + 0.5 * bank, -0.1), env)] }, fingers: { R: "flat", L: "flat" }, fingersK: env,
        legs: { R: [V(-0.12, -0.75, 0.55 * Math.max(0, step)), V(0, -1, -0.15 - 0.75 * Math.max(0, -step))], L: [V(0.12, -0.75, 0.55 * Math.max(0, -step)), V(0, -1, -0.15 - 0.75 * Math.max(0, step))] },
        head: [0.12 + 0.15 * dive, 0.3 * bank], spine: [0.16 * env + 0.35 * dive, 0.28 * bank], roll: 0.17 * bank, sway: 0.4 * bank, bob: 0.05 * Math.abs(step) * env, drop: 0.12 * dive }; }
    // ---- personnages des cartes ----
    case "pitchfork": { const c = (t * 0.9) % 1, dn = c < 0.35 ? smooth(c / 0.35) : c < 0.55 ? 1 : 1 - smooth((c - 0.55) / 0.45), up = c > 0.55 && c < 0.8 ? s((c - 0.55) / 0.25 * Math.PI) : 0;
      return { arms: { R: [V(-0.3, -0.5 + 0.3 * up, 0.8), V(0.15, -0.3 - 0.4 * dn + 0.6 * up, 0.9)], L: [V(0.35, -0.65 + 0.4 * up, 0.65), V(-0.1, -0.5 - 0.3 * dn + 0.7 * up, 0.85)] },
        spine: [0.35 * dn - 0.1 * up, 0.25 * up], head: [-0.25 * dn + 0.1 * up, 0.2 * up], legs: { R: [V(-0.2, -1, -0.15), V(0, -1, -0.1)], L: [V(0.2, -1, 0.3), V(0, -1, -0.1)] }, drop: 0.08 * dn }; }
    case "feed": { const k = Math.max(0, s(t * 3.2)) ** 2, w = s(t * 0.6);
      return { arms: { R: [V(-0.45, -0.4 + 0.3 * k, 0.75), V(-0.2 - 0.4 * k, -0.2 + 0.2 * k, 0.9)], L: [V(0.3, -0.55, 0.75), V(-0.45, 0.1, 0.85)] }, head: [-0.35, 0.2 * w], spine: [0.15, 0.25 * w] }; }
    case "fix": { const k = s(t * 5); return { drop: 0.5, pitch: 0.25, legs: { R: [V(-0.2, -0.3, 0.95), V(0, -1, -0.1)], L: [V(0.2, -1, 0.15), V(0, -0.2, -1)] },
      arms: { R: [V(-0.25, -0.35, 0.9), V(0.1 + 0.15 * k, -0.25, 0.95)], L: [V(0.25, -0.4, 0.88), V(-0.1, -0.3, 0.95)] }, head: [-0.3, 0.1 * s(t * 0.7)], spine: [0.2, 0] }; }
    case "carry": return { arms: { R: [V(-0.25, -0.45, 0.85), V(0.25, 0.15, 0.95)], L: [V(0.25, -0.45, 0.85), V(-0.25, 0.15, 0.95)] }, head: [0.05, 0], spine: [-0.08, 0] };
    case "search": { const k = s(t * 4.5), lv = 0.5 + 0.5 * s(t * 0.9); // le garde palpe de haut en bas
      return { arms: { R: [V(-0.15, -0.2 - 0.4 * lv, 0.95), V(0.2, -0.1 + 0.08 * k, 0.95)], L: [V(0.15, -0.2 - 0.4 * lv, 0.95), V(-0.2, -0.1 - 0.08 * k, 0.95)] }, spine: [0.3 * lv, 0], head: [-0.3, 0], drop: 0.15 * lv, legs: { R: [V(-0.2, -1, 0.15), V(0, -1, -0.2)], L: [V(0.2, -1, 0.15), V(0, -1, -0.2)] } }; }
    case "searched": return { arms: { R: [V(-1, 0.05, 0.05), V(-1, 0.1, 0.05)], L: [V(1, 0.05, 0.05), V(1, 0.1, 0.05)] }, head: [0.05, 0.1 * s(t * 0.8)], legs: { R: [V(-0.22, -1, 0), V(0, -1, 0)], L: [V(0.22, -1, 0), V(0, -1, 0)] }, sway: 0.03 * s(t * 1.1) };
    case "queue": { const look = (t * 0.25) % 2 < 0.35 ? 1 : 0; // attend, regarde sa montre de temps en temps
      return { arms: { R: [V(-0.22, -0.97, 0.05), V(-0.08, -0.98, 0.1)], L: [mix(LR, V(0.25, -0.5, 0.8), look), mix(LF, V(-0.65, 0.35, 0.65), look)] }, head: [-0.1 - 0.3 * look, 0.15 * s(t * 0.4)], sway: 0.04 * s(t * 0.5), bob: 0.005 * s(t * 1.4) }; }
    case "desk": { const k = s(t * 11), j = s(t * 13 + 1); return { arms: { R: [V(-0.2, -0.45, 0.86), V(0.15, -0.12 + 0.04 * k, 0.98)], L: [V(0.2, -0.45, 0.86), V(-0.15, -0.12 + 0.04 * j, 0.98)] }, head: [-0.2, 0.25 * s(t * 0.3)], spine: [0.12, 0] }; }
    case "seat": case "read": case "eat": case "chat": case "type": { // assis sur une chaise ou un banc : attend, lit, mange, discute, tape au clavier
      const legs = { R: [V(-0.16, -0.06, 0.98), V(-0.05, -0.99, 0.08)], L: [V(0.16, -0.06, 0.98), V(0.05, -0.99, 0.08)] }, base = { drop: 0.36, legs, spine: [0.04, 0] }, g = s(t * 2.1), l = s(t * 0.35);
      if (id === "read") return { ...base, arms: { R: [V(-0.3, -0.72, 0.62), V(0.05, 0.3 + 0.02 * g, 0.95)], L: [V(0.3, -0.72, 0.62), V(-0.05, 0.3, 0.95)] }, head: [-0.28, 0.12 * l] };
      if (id === "eat") { const k = Math.max(0, s(t * 1.5)); return { ...base, spine: [0.1, 0], arms: { R: [V(-0.3, -0.6 + 0.2 * k, 0.72), V(0.25 * k, -0.15 + 0.85 * k, 0.9)], L: [V(0.25, -0.6, 0.76), V(-0.15, -0.1, 0.98)] }, head: [-0.2 + 0.1 * k, 0.18 * l] }; }
      if (id === "chat") return { ...base, arms: { R: [V(-0.35, -0.7, 0.6), V(-0.05 + 0.3 * g, 0.15 + 0.2 * l, 0.95)], L: [V(0.2, -0.88, 0.4), V(-0.05, -0.35, 0.93)] }, head: [0.05 + 0.07 * Math.abs(g), 0.2 * l] };
      if (id === "type") return { ...base, arms: { R: [V(-0.2, -0.6, 0.76), V(0.08, 0.02 + 0.04 * s(t * 11), 0.99)], L: [V(0.2, -0.6, 0.76), V(-0.08, 0.02 + 0.04 * s(t * 13 + 1), 0.99)] }, head: [-0.12, 0.1 * l] };
      return { ...base, arms: { R: [V(-0.2, -0.86, 0.44), V(0.08, -0.4, 0.92)], L: [V(0.2, -0.86, 0.44), V(-0.08, -0.4, 0.92)] }, head: [0.02, 0.4 * l] };
    }
    case "phone": { const g = s(t * 1.7); return { arms: { R: [V(-0.4, -0.15, 0.55), V(0.55, 0.8, 0.1)], L: [V(0.3, -0.6, 0.6), V(-0.2 + 0.25 * g, 0.2 + 0.2 * g, 0.9)] }, head: [0.05, 0.3 * s(t * 0.5)], sway: 0.12 * s(t * 0.45), bob: 0.01 * Math.abs(g) }; }
    case "wait": return { arms: { R: [V(-0.25, -0.55, 0.75), V(0.85, 0.15, 0.45)], L: [V(0.25, -0.55, 0.75), V(-0.85, 0.2, 0.45)] }, head: [0.1, 0.35 * s(t * 0.35)], legs: { R: [V(-0.12, -1, 0.05 + 0.08 * Math.max(0, s(t * 6))), V(0, -1, -0.05)], L: [V(0.14, -1, 0), V(0, -1, 0)] }, sway: 0.05 * s(t * 0.4) };
    case "shop": return { arms: { R: [V(-0.3, -0.9, 0.2), V(-0.15, -0.95, 0.25)], L: [V(0.3, -0.9, 0.2), V(0.15, -0.95, 0.25)] }, head: [0.05 + 0.08 * s(t * 0.5), 0.35 * s(t * 0.3)], spine: [0.08, 0.15 * s(t * 0.3)], sway: 0.05 * s(t * 0.6) };
    case "talk": { const g = s(t * 2.3), h = s(t * 1.1); return { arms: { R: [V(-0.35, -0.6, 0.65), V(-0.1 + 0.3 * g, 0.1 + 0.2 * h, 0.95)], L: [V(0.3, -0.85, 0.35), V(0.1 - 0.15 * h, -0.4, 0.85)] }, head: [0.05 + 0.08 * Math.abs(g), 0.2 * h], spine: [0, 0.12 * h], bob: 0.01 * Math.abs(g) }; }
    case "sweep": { const k = s(t * 2.6); return { arms: { R: [V(-0.2, -0.65, 0.7), V(0.3 + 0.4 * k, -0.6, 0.75)], L: [V(0.3, -0.45, 0.82), V(-0.05 + 0.4 * k, -0.4, 0.9)] }, spine: [0.2, 0.3 * k], head: [-0.25, 0.25 * k], sway: 0.12 * k }; }
    case "warm": { const r = s(t * 7) * 0.08; return { arms: { R: [V(-0.25, -0.4, 0.88), V(0.2 + r, -0.1, 0.97)], L: [V(0.25, -0.4, 0.88), V(-0.2 + r, -0.1, 0.97)] }, head: [-0.2, 0.15 * s(t * 0.4)], spine: [0.15, 0], drop: 0.04, sway: 0.03 * s(t * 0.7) }; }
    case "mourn": { const br = s(t * 1.2); return { arms: { R: [V(-0.15, -0.75, 0.6), V(0.4, -0.35, 0.85)], L: [V(0.15, -0.75, 0.6), V(-0.4, -0.35, 0.85)] }, head: [-0.6 + 0.03 * br, 0], spine: [0.18, 0], bob: 0.006 * br }; }
    case "dig": { const c = (t * 0.7) % 1, push = c < 0.4 ? smooth(c / 0.4) : 1, lift = c > 0.4 ? s((c - 0.4) / 0.6 * Math.PI) : 0;
      return { arms: { R: [V(-0.25, -0.6 + 0.6 * lift, 0.75), V(0.1, -0.5 + 0.8 * lift, 0.85)], L: [V(0.25, -0.75 + 0.3 * lift, 0.6), V(-0.15, -0.8 + 0.6 * lift, 0.55)] },
        spine: [0.45 * push - 0.25 * lift, 0.35 * lift], head: [-0.3 * push, 0.2 * lift], drop: 0.15 * push, legs: { R: [V(-0.25, -0.9, 0.35), V(0, -1, -0.25)], L: [V(0.2, -1, -0.15), V(0, -1, -0.1)] } }; }
    case "hammer": { const c = (t * 2.2) % 1, hit = c < 0.25 ? 1 - smooth(c / 0.25) : smooth((c - 0.25) / 0.75);
      return { drop: 0.42, pitch: 0.2, legs: { R: [V(-0.2, -0.3, 0.95), V(0, -1, -0.1)], L: [V(0.2, -1, 0.15), V(0, -0.2, -1)] },
        arms: { R: [V(-0.3, -0.2 + 0.9 * hit, 0.7), V(-0.1, -0.6 + 1.4 * hit, 0.7 - 0.4 * hit)], L: [V(0.25, -0.5, 0.8), V(-0.15, -0.6, 0.75)] }, head: [-0.4, 0], spine: [0.25, -0.1] }; }
    case "weld": { const k = s(t * 9) * 0.03; return { drop: 0.48, pitch: 0.3, legs: { R: [V(-0.2, -0.3, 0.95), V(0, -1, -0.1)], L: [V(0.2, -1, 0.15), V(0, -0.2, -1)] },
      arms: { R: [V(-0.2, -0.45, 0.85), V(0.15 + k, -0.45, 0.88)], L: [V(0.2, -0.45, 0.85), V(-0.15, -0.45 + k, 0.88)] }, head: [-0.45, 0], spine: [0.25, 0] }; }
    case "guard": return { head: [0, 0.4 * s(t * 0.25)], spine: [0, 0.15 * s(t * 0.25)], sway: 0.02 * s(t * 0.8) };
    case "flashlight": { const k = s(t * 0.9); return { arms: { R: [V(-0.3, -0.2, 0.9), V(-0.05 + 0.25 * k, -0.1, 1)], L: [V(0.25, -0.9, 0.2), V(0.1, -0.9, 0.3)] }, head: [-0.05, 0.25 * k] }; }
    case "marshal": { const k = s(t * 2.4); return { arms: { R: [V(-0.95, 0.25 + 0.6 * k, 0.15), V(-0.6, 0.75 + 0.2 * k, 0.2)], L: [V(0.95, 0.25 + 0.6 * k, 0.15), V(0.6, 0.75 + 0.2 * k, 0.2)] }, head: [0.15, 0], legs: { R: [V(-0.22, -1, 0), V(0, -1, 0)], L: [V(0.22, -1, 0), V(0, -1, 0)] } }; }
    case "cower": { const tr = s(t * 31) * 0.02; return { drop: 0.55 * inn, pitch: 0.35 * inn, arms: { R: [V(-0.3, 0.45, 0.6), V(0.6, 0.75, 0.2)], L: [V(0.3, 0.45, 0.6), V(-0.6, 0.75, 0.2)] }, head: [-0.6 + tr, 0], spine: [0.4, 0], legs: { R: [V(-0.25, -0.3, 0.95), V(0, -1, -0.2)], L: [V(0.25, -0.3, 0.95), V(0, -1, -0.2)] }, sway: tr }; }
    case "windmill": { const a = t * 10; return { arms: { R: [V(-0.3, s(a), c(a)), V(-0.2, s(a), c(a))], L: [V(0.3, -s(a), -c(a)), V(0.2, -s(a), -c(a))] },
      legs: { R: [V(-0.3, -1, 0), V(-0.1, -1, 0)], L: [V(0.3, -1, 0), V(0.1, -1, 0)] }, head: [0.1 * s(a), 0.2 * s(a * 0.5)], spine: [0.1 * c(a), 0.25 * s(a)], sway: 0.25 * s(a * 0.5) }; }
  }
  return null;
}
/** Escalade d'un mur : une main va chercher plus haut pendant que l'autre tire, le regard vers le rebord. */
/** Mesure une fois les cycles « Walk » et « Run » du modèle : durée, longueur de foulée (m par cycle) et phase où le pied droit
 *  touche le sol (pour caler les deux cycles l'un sur l'autre). */
let LOCO = null;
function measureLoco(c) {
  const out = {}, v = new THREE.Vector3(), N = 90;
  for (const name of ["Walk", "Run"]) {
    for (const n in c.actions) c.actions[n].setEffectiveWeight(n === name ? 1 : 0);
    const dur = c.actions[name].getClip().duration, ys = [], zs = [];
    for (let i = 0; i < N; i++) { c.mixer.setTime(i / N * dur); c.root.updateMatrixWorld(true); c.bones.RightFoot.getWorldPosition(v); ys.push(v.y); zs.push(v.z); }
    const ymin = Math.min(...ys); let contact = 0, best = 1e9; const st = [];
    for (let i = 0; i < N; i++) { if (ys[i] < ymin + 0.04) st.push(i); if (ys[i] < best) { best = ys[i]; contact = i; } }
    const sz = st.map(i => zs[i]), stanceDist = Math.max(...sz) - Math.min(...sz), stanceT = st.length / N * dur;
    out[name.toLowerCase()] = { dur, stride: Math.max(0.4, stanceDist / Math.max(0.05, stanceT) * dur), off: contact / N };
  }
  // les deux cycles posent le pied droit à la même phase
  out.run.off = (out.run.off - out.walk.off + 1) % 1; out.walk.off = 0;
  for (const n in c.actions) c.actions[n].setEffectiveWeight(n === "Idle" ? 1 : 0);
  return out;
}
function climbPose(t) {
  const ph = t * 6.5, a = Math.sin(ph), reachR = Math.max(0, a), reachL = Math.max(0, -a);
  return {
    arms: { R: [V(-0.3, 0.55 + 0.4 * reachR, 0.6 - 0.2 * reachR), V(-0.1, 0.8 + 0.2 * reachR, 0.45)], L: [V(0.3, 0.55 + 0.4 * reachL, 0.6 - 0.2 * reachL), V(0.1, 0.8 + 0.2 * reachL, 0.45)] },
    legs: { R: [V(-0.1, -0.7 + 0.35 * reachL, 0.65), V(0, -1, -0.25)], L: [V(0.1, -0.7 + 0.35 * reachR, 0.65), V(0, -1, -0.25)] },
    head: [0.35 + 0.05 * a, 0.08 * a], spine: [-0.08, 0.12 * a],
  };
}
/** Se hisser sur un rebord : jambes qui pendent et poussent, une jambe passe dessus, buste qui bascule vers l'avant (les mains sont placées par IK sur le rebord). */
function mantlePose(M) {
  const k = M.k, sm = smooth;
  if (M.vault) { const t = sm(Math.min(1, k / 0.6)); return { legs: { R: [V(-0.5, -0.4, 0.75), V(-0.3, -0.9, 0.3)], L: [V(0.2, -0.6, 0.75), V(0.1, -1, -0.2)] }, spine: [0.35 * t, 0.2 * t], head: [-0.1, 0.2] }; }
  const pull = sm(Math.min(1, k / 0.4)), push = sm(Math.max(0, Math.min(1, (k - 0.4) / 0.32))), step = sm(Math.max(0, (k - 0.6) / 0.4)), kick = Math.sin(k * 26) * (1 - push) * 0.25;
  return {
    legs: { R: [V(-0.1, -0.95 + 0.85 * push, 0.15 + 0.75 * push + kick), V(0, -1, -0.15 - 0.6 * push)], L: [V(0.1, -0.95, 0.1 - kick * 0.8 + 0.2 * step), V(0, -1, -0.25 + 0.15 * step)] },
    spine: [0.15 * pull + 0.45 * push - 0.5 * step, 0.06 * Math.sin(k * 9) * (1 - push)], head: [0.45 * (1 - push) - 0.15 * push + 0.1 * step, 0],
  };
}
/** Échelle : mains et pieds avancent barreau par barreau, au rythme de la montée (immobile = on reste accroché). */
function ladderPose(ph) {
  const a = Math.sin(ph), c = Math.cos(ph), up = v => Math.max(0, v);
  return {
    arms: { R: [V(-0.28, 0.5 + 0.35 * a, 0.55), V(-0.05, 0.75 + 0.2 * a, 0.6)], L: [V(0.28, 0.5 - 0.35 * a, 0.55), V(0.05, 0.75 - 0.2 * a, 0.6)] },
    legs: { R: [V(-0.1, -0.75 + 0.45 * up(-a), 0.35 + 0.35 * up(-a)), V(0, -1, -0.25 - 0.3 * up(-a))], L: [V(0.1, -0.75 + 0.45 * up(a), 0.35 + 0.35 * up(a)), V(0, -1, -0.25 - 0.3 * up(a))] },
    pitch: 0.12 + 0.03 * c, head: [0.25, 0], spine: [0, 0.06 * a],
  };
}
/** Saut : impulsion (bras lancés vers le haut, jambe d'appui tendue), puis genoux ramenés au sommet, jambes qui se déplient en redescendant. */
function jumpPose(t) {
  const push = 1 - smooth(Math.min(1, t / 0.22)), tuck = smooth(Math.min(1, t / 0.3)) * (1 - smooth(Math.min(1, Math.max(0, t - 0.45) / 0.35)));
  return { legs: { R: [V(-0.1, -0.9 + 0.5 * tuck, 0.2 + 0.65 * tuck), V(0, -1, -0.2 - 0.5 * tuck)], L: [V(0.1, -1, 0.05 + 0.35 * tuck - 0.25 * push), V(0, -1, -0.3 - 0.35 * tuck)] },
    arms: { R: [V(-0.45, -0.2 + 0.9 * push, 0.5), V(-0.2, 0.4 * push, 0.8)], L: [V(0.45, -0.1 + 0.8 * push, 0.4), V(0.2, 0.3 * push, 0.8)] }, head: [0.1 * push - 0.08 * tuck, 0], spine: [-0.1 * push + 0.12 * tuck, 0] };
}
function fallPose(t) {
  const w = Math.sin(t * 10) * 0.25;
  return { legs: { R: [V(-0.15, -0.9, 0.3), V(0, -1, -0.25)], L: [V(0.15, -0.95, 0.1), V(0, -1, -0.15)] },
           arms: { R: [V(-0.8, 0.35 + w, 0.2)], L: [V(0.8, 0.35 - w, 0.2)] } };
}
// ---------- Animations de soin à étapes (images clés) ----------
// Chaque clé : t (0..1 de la durée), R / L = [bras, avant-bras] (directions dans le repère du buste : x = gauche du perso, y = haut, z = avant),
// head = [renversée en arrière, tournée], spine = [penchée en avant, torsion], mouth 0..1, tilt (inclinaison de l'objet dans la main),
// cap (0 aucun, 1 sur la bouteille, 2 dans la main gauche), pour 0..1 (liquide qui coule), syr (seringue visible), worn (gilet enfilé).
const D3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const REST_R = [D3(-0.22, -0.95, 0.15), D3(-0.05, -0.85, 0.5)], REST_L = [D3(0.22, -0.95, 0.15), D3(0.05, -0.85, 0.5)];
function track(keys) { // complète chaque clé avec les valeurs de la précédente (on n'écrit que ce qui change)
  let prev = { R: REST_R, L: REST_L, head: [0, 0], spine: [0, 0], mouth: 0, tilt: 0, cap: 0, pour: 0, syr: 0, worn: 0, twistL: 0, ease: 1 };
  return keys.map(k => (prev = { ...prev, ease: 1, ...k, R: k.R ? k.R.map(v => D3(...v)) : prev.R, L: k.L ? k.L.map(v => D3(...v)) : prev.L }));
}
const lerpA = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e);
function sample(keys, k) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1].t <= k) i++;
  const a = keys[i], b = keys[i + 1] || a, span = b.t - a.t, e0 = span > 0 ? Math.max(0, Math.min(1, (k - a.t) / span)) : 1, e = b.ease ? smooth(e0) : e0;
  const dir = (u, v) => { const x = u[0] + (v[0] - u[0]) * e, y = u[1] + (v[1] - u[1]) * e, z = u[2] + (v[2] - u[2]) * e; return new THREE.Vector3(x, y, z).normalize(); };
  const num = f => a[f] + (b[f] - a[f]) * e;
  return { arms: { R: [dir(a.R[0], b.R[0]), dir(a.R[1], b.R[1])], L: [dir(a.L[0], b.L[0]), dir(a.L[1], b.L[1])] },
    head: lerpA(a.head, b.head, e), spine: lerpA(a.spine, b.spine, e), mouth: num("mouth"), tilt: num("tilt"), pour: num("pour"), twistL: num("twistL"),
    cap: e < 0.5 ? a.cap : b.cap, syr: e < 0.5 ? a.syr : b.syr, worn: e < 0.5 ? a.worn : b.worn };
}
// bouteille tenue devant soi, bras tendu au-dessus du visage pour verser, etc.
const HOLD_R = [[-0.25, -0.8, 0.4], [0.18, 0.3, 0.95]], RAISE_R = [[-0.12, 0.8, 0.55], [0.12, 0.92, 0.3]];
const HEAL_ANIMS = {
  // petite boisson : dévisser le bouchon, le jeter, bras tendu au-dessus de la tête, bouche grande ouverte, ça coule dedans
  shield_small: track([
    { t: 0, R: HOLD_R, cap: 1 },
    { t: 0.1, L: [[0.12, -0.62, 0.7], [-0.62, 0.42, 0.66]], twistL: 1 },
    { t: 0.17, L: [[0.12, -0.6, 0.7], [-0.5, 0.55, 0.65]], spine: [0.08, 0] },
    { t: 0.24, L: [[0.12, -0.62, 0.7], [-0.64, 0.38, 0.66]] },
    { t: 0.3, L: [[0.14, -0.55, 0.72], [-0.45, 0.62, 0.62]], cap: 2, twistL: 0 },
    { t: 0.38, L: [[0.55, -0.45, 0.35], [0.75, -0.2, 0.4]], cap: 0, ease: 0 },
    { t: 0.48, R: RAISE_R, L: [[0.25, -0.95, 0.1], [0.05, -0.9, 0.3]], head: [0.65, 0.05], spine: [-0.1, 0], mouth: 1, tilt: 2.4 },
    { t: 0.53, pour: 1 },
    { t: 0.66, head: [0.72, 0.05], spine: [-0.14, 0] },
    { t: 0.78, head: [0.62, -0.03] },
    { t: 0.86, pour: 1, mouth: 1 },
    { t: 0.9, R: HOLD_R, head: [0.1, 0], spine: [0.06, 0], mouth: 0.2, tilt: 0.3, pour: 0 },
    { t: 0.95, L: [[0.18, -0.3, 0.8], [-0.7, 0.68, 0.2]], mouth: 0 },
    { t: 1, L: REST_L, head: [0, 0], spine: [0, 0], tilt: 0 },
  ]),
  // grande boisson : à deux mains, dévisse, soulève au-dessus de la tête et boit longuement, souffle à la fin
  shield_big: track([
    { t: 0, R: HOLD_R, L: [[0.2, -0.75, 0.55], [-0.45, 0.2, 0.85]], cap: 1 },
    { t: 0.08, L: [[0.1, -0.6, 0.75], [-0.55, 0.55, 0.62]], twistL: 1 },
    { t: 0.14, L: [[0.1, -0.6, 0.75], [-0.4, 0.62, 0.66]] },
    { t: 0.2, L: [[0.1, -0.6, 0.75], [-0.6, 0.45, 0.65]], cap: 2, twistL: 0 },
    { t: 0.26, L: [[0.6, -0.5, 0.2], [0.7, -0.4, 0.3]], cap: 0 },
    { t: 0.34, R: RAISE_R, L: [[0.2, 0.75, 0.6], [-0.35, 0.85, 0.3]], head: [0.6, 0], spine: [-0.12, 0], mouth: 1, tilt: 2.3 },
    { t: 0.38, pour: 1 },
    { t: 0.55, head: [0.7, 0.04], spine: [-0.16, 0] },
    { t: 0.7, head: [0.6, -0.04] },
    { t: 0.82, head: [0.72, 0], pour: 1 },
    { t: 0.86, R: HOLD_R, L: [[0.2, -0.75, 0.55], [-0.45, 0.2, 0.85]], head: [-0.2, 0], spine: [0.25, 0], mouth: 0.8, tilt: 0.2, pour: 0 },
    { t: 0.93, head: [0.05, 0], spine: [0.05, 0], mouth: 0.3 },
    { t: 1, R: HOLD_R, L: REST_L, head: [0, 0], spine: [0, 0], mouth: 0, tilt: 0 },
  ]),
  // gnôle : le bouchon arraché avec les dents et recraché, goulot à la bouche en titubant, ça déborde, hoquet
  alcohol: track([
    { t: 0, R: HOLD_R, cap: 1 },
    { t: 0.12, R: [[-0.2, -0.2, 0.9], [0.4, 0.85, 0.3]], head: [-0.1, 0], mouth: 0.6, tilt: 0.3 },
    { t: 0.2, R: [[-0.35, -0.5, 0.75], [0.1, 0.4, 0.9]], head: [0.15, 0.3], mouth: 0.2, cap: 3, ease: 0 },
    { t: 0.26, head: [0.05, -0.25], mouth: 0.9, cap: 0 },
    { t: 0.36, R: [[-0.15, 0.55, 0.8], [0.3, 0.9, 0.2]], head: [0.55, 0.12], spine: [-0.12, 0.08], mouth: 1, tilt: 2.5 },
    { t: 0.4, pour: 1 },
    { t: 0.52, R: [[-0.25, 0.5, 0.8], [0.45, 0.85, 0.1]], head: [0.65, -0.15], spine: [-0.18, -0.1] },
    { t: 0.64, R: [[-0.1, 0.6, 0.78], [0.2, 0.95, 0.3]], head: [0.5, 0.18], spine: [-0.1, 0.12] },
    { t: 0.76, head: [0.68, -0.1], pour: 1 },
    { t: 0.82, R: HOLD_R, head: [-0.05, 0.2], spine: [0.12, 0.15], mouth: 0.3, tilt: 0.4, pour: 0 },
    { t: 0.88, head: [0.25, -0.1], spine: [-0.08, -0.05], mouth: 0.7, ease: 0 },
    { t: 0.93, L: [[0.2, -0.2, 0.85], [-0.75, 0.6, 0.25]], head: [0.05, 0.1], mouth: 0 },
    { t: 1, L: REST_L, head: [0, 0], spine: [0, 0], tilt: 0 },
  ]),
  // pomme : à la bouche, trois croquées (la tête avance, la bouche s'ouvre), on mâche
  apple: track([
    { t: 0, R: HOLD_R },
    { t: 0.18, R: [[-0.2, -0.3, 0.9], [0.45, 0.85, 0.25]], mouth: 0.8, head: [-0.08, 0] },
    { t: 0.28, head: [-0.18, 0], spine: [0.08, 0], mouth: 0 },
    { t: 0.4, head: [-0.05, 0], mouth: 0.8 },
    { t: 0.5, head: [-0.2, 0.05], spine: [0.1, 0], mouth: 0 },
    { t: 0.62, head: [-0.05, 0], mouth: 0.8 },
    { t: 0.72, head: [-0.2, -0.05], mouth: 0 },
    { t: 0.85, R: HOLD_R, head: [0, 0], spine: [0, 0], mouth: 0.4 },
    { t: 0.92, mouth: 0 }, { t: 1, mouth: 0.3 },
  ]),
  // café : on souffle dessus, une gorgée, petit soupir
  coffee: track([
    { t: 0, R: HOLD_R },
    { t: 0.2, R: [[-0.2, -0.35, 0.9], [0.4, 0.82, 0.38]], head: [-0.1, 0], mouth: 0.3, tilt: 0.1 },
    { t: 0.35, mouth: 0.15 }, { t: 0.42, mouth: 0.35 },
    { t: 0.55, R: [[-0.2, -0.2, 0.95], [0.4, 0.88, 0.2]], head: [0.3, 0], mouth: 0.6, tilt: 0.9 },
    { t: 0.75, head: [0.35, 0], tilt: 1.0, mouth: 0.5 },
    { t: 0.88, R: HOLD_R, head: [-0.05, 0], spine: [0.05, 0], mouth: 0.4, tilt: 0 },
    { t: 1, head: [0, 0], spine: [0, 0], mouth: 0 },
  ]),
  // bandage : l'avant-bras gauche tendu, la bande fait trois tours qui remontent le bras, on serre fort, on tapote
  bandage: (() => {
    const keys = [{ t: 0, R: HOLD_R, L: [[0.3, -0.55, 0.78], [-0.8, 0.12, 0.55]], head: [-0.25, 0.15], spine: [0.1, 0] }];
    for (let i = 0; i < 12; i++) { const a = (i / 4) * Math.PI * 2, up = i / 12; keys.push({ t: 0.06 + i * 0.06, R: [[-0.3, -0.45 + up * 0.15, 0.82], [0.55 + Math.cos(a) * 0.3 - up * 0.25, 0.12 + Math.sin(a) * 0.35, 0.72]] }); }
    keys.push({ t: 0.82, R: [[-0.5, -0.3, 0.75], [-0.6, 0.2, 0.75]], head: [-0.2, 0.25] }, { t: 0.88, R: [[-0.25, -0.45, 0.85], [0.55, 0.25, 0.75]] },
      { t: 0.93, R: [[-0.28, -0.42, 0.84], [0.5, 0.3, 0.7]] }, { t: 1, R: REST_R, L: REST_L, head: [0, 0], spine: [0, 0] });
    return track(keys);
  })(),
  // kit : ouvre la trousse, prend la seringue, se pique dans la cuisse, applique une compresse sur l'épaule, referme
  kit: track([
    { t: 0, R: [[-0.2, -0.75, 0.6], [0.3, -0.1, 0.95]], L: [[0.2, -0.75, 0.6], [-0.3, -0.1, 0.95]], head: [-0.3, 0], spine: [0.15, 0] },
    { t: 0.06, R: [[-0.2, -0.6, 0.75], [0.25, 0.4, 0.88]] },
    { t: 0.11, R: [[-0.25, -0.75, 0.6], [0.35, -0.05, 0.94]] },
    { t: 0.18, R: [[-0.2, -0.8, 0.55], [0.15, -0.45, 0.88]], syr: 1 },
    { t: 0.28, R: [[-0.3, -0.85, 0.42], [-0.1, -0.6, 0.79]], head: [-0.45, -0.1], spine: [0.25, 0] },
    { t: 0.34, R: [[-0.2, -0.92, 0.3], [0.2, -0.88, 0.42]], head: [-0.5, -0.15], spine: [0.3, 0.05], ease: 0 },
    { t: 0.44, head: [-0.5, -0.12] },
    { t: 0.5, R: [[-0.3, -0.8, 0.5], [0.15, -0.3, 0.94]], head: [-0.3, 0], spine: [0.15, 0], syr: 0 },
    { t: 0.58, R: [[-0.15, -0.3, 0.92], [0.75, 0.55, 0.35]], head: [-0.15, 0.35] },
    { t: 0.66, R: [[-0.1, -0.35, 0.92], [0.8, 0.45, 0.4]] }, { t: 0.72, R: [[-0.12, -0.25, 0.94], [0.72, 0.6, 0.35]] },
    { t: 0.78, R: [[-0.1, -0.35, 0.92], [0.8, 0.45, 0.4]] },
    { t: 0.86, R: [[-0.2, -0.75, 0.6], [0.3, -0.1, 0.95]], head: [-0.3, 0] },
    { t: 0.92, R: [[-0.2, -0.6, 0.75], [0.25, 0.35, 0.9]] },
    { t: 1, R: REST_R, L: REST_L, head: [0.1, 0], spine: [-0.05, 0] },
  ]),
  // gilet : tenu devant, passé au-dessus de la tête, enfilé, on serre les sangles sur les côtés, on tapote le torse
  vest: track([
    { t: 0, R: [[-0.2, -0.7, 0.65], [0.3, 0.1, 0.95]], L: [[0.2, -0.7, 0.65], [-0.3, 0.1, 0.95]] },
    { t: 0.18, R: [[-0.35, 0.85, 0.35], [-0.05, 0.95, 0.1]], L: [[0.35, 0.85, 0.35], [0.05, 0.95, 0.1]], head: [-0.2, 0] },
    { t: 0.32, R: [[-0.6, 0.6, 0.2], [0.45, 0.6, -0.1]], L: [[0.6, 0.6, 0.2], [-0.45, 0.6, -0.1]], head: [-0.35, 0], spine: [0.15, 0] },
    { t: 0.42, R: [[-0.5, -0.4, 0.4], [0.5, 0.6, 0.4]], L: [[0.5, -0.4, 0.4], [-0.5, 0.6, 0.4]], head: [0, 0], spine: [0, 0], worn: 1 },
    { t: 0.52, R: [[-0.55, -0.8, 0.1], [0.4, 0.2, 0.6]], L: [[0.55, -0.8, 0.1], [-0.4, 0.2, 0.6]] },
    { t: 0.58, R: [[-0.7, -0.6, 0.1], [-0.6, 0.0, 0.5]], L: [[0.7, -0.6, 0.1], [0.6, 0.0, 0.5]], ease: 0 },
    { t: 0.64, R: [[-0.55, -0.8, 0.1], [0.4, 0.2, 0.6]], L: [[0.55, -0.8, 0.1], [-0.4, 0.2, 0.6]] },
    { t: 0.7, R: [[-0.7, -0.6, 0.1], [-0.6, 0.0, 0.5]], L: [[0.7, -0.6, 0.1], [0.6, 0.0, 0.5]], ease: 0 },
    { t: 0.8, R: [[-0.25, -0.6, 0.75], [0.7, 0.55, 0.45]], L: REST_L, head: [-0.2, 0] },
    { t: 0.85, R: [[-0.22, -0.55, 0.78], [0.65, 0.65, 0.4]] }, { t: 0.9, R: [[-0.25, -0.6, 0.75], [0.7, 0.55, 0.45]] },
    { t: 1, R: REST_R, head: [0, 0] },
  ]),
};
// barre énergétique : mangée comme la pomme
HEAL_ANIMS.energybar = HEAL_ANIMS.apple;
// spray médical : bras gauche tendu, on vaporise l'avant-bras puis l'épaule, on secoue la bombe
HEAL_ANIMS.medspray = track([
  { t: 0, R: HOLD_R, L: [[0.3, -0.55, 0.78], [-0.8, 0.12, 0.55]], head: [-0.25, 0.2], spine: [0.1, 0] },
  { t: 0.1, R: [[-0.2, -0.3, 0.92], [0.2, 0.75, 0.6]] }, { t: 0.16, R: [[-0.2, -0.35, 0.9], [0.25, 0.6, 0.75]] }, { t: 0.22, R: [[-0.2, -0.3, 0.92], [0.2, 0.75, 0.6]] },
  { t: 0.32, R: [[-0.3, -0.45, 0.82], [0.65, 0.2, 0.72]], head: [-0.3, 0.3] },
  { t: 0.5, R: [[-0.3, -0.4, 0.84], [0.75, 0.05, 0.66]] },
  { t: 0.62, R: [[-0.2, -0.25, 0.94], [0.75, 0.5, 0.42]], L: [[0.45, -0.75, 0.3], [0.2, -0.8, 0.4]], head: [-0.15, 0.45] },
  { t: 0.82, R: [[-0.15, -0.2, 0.96], [0.8, 0.55, 0.25]] },
  { t: 1, R: HOLD_R, L: REST_L, head: [0, 0], spine: [0, 0] },
]);
// patch : on le colle sur l'épaule gauche et on le lisse du plat de la main
HEAL_ANIMS.regenpatch = track([
  { t: 0, R: HOLD_R, head: [-0.1, 0.25] },
  { t: 0.35, R: [[-0.1, -0.25, 0.96], [0.8, 0.55, 0.25]], head: [-0.2, 0.5], spine: [0.05, 0.1], ease: 0 },
  { t: 0.55, R: [[-0.12, -0.2, 0.96], [0.78, 0.62, 0.15]] }, { t: 0.72, R: [[-0.1, -0.28, 0.95], [0.82, 0.5, 0.3]] },
  { t: 1, R: REST_R, head: [0, 0], spine: [0, 0] },
]);
// adrénaline : l'injecteur levé, planté d'un coup sec dans la cuisse, on serre les dents
HEAL_ANIMS.adrenaline = HEAL_ANIMS.superadrenaline = HEAL_ANIMS.steroids = track([
  { t: 0, R: [[-0.3, -0.25, 0.9], [0.1, 0.55, 0.85]], head: [-0.25, 0], spine: [0.08, 0] },
  { t: 0.3, R: [[-0.35, -0.55, 0.75], [-0.05, 0.4, 0.92]], head: [-0.45, -0.1], spine: [0.18, 0] },
  { t: 0.45, R: [[-0.4, -0.85, 0.35], [-0.05, -0.97, 0.25]], head: [-0.55, -0.15], spine: [0.25, 0.05], mouth: 0.6, ease: 0 },
  { t: 0.8, R: [[-0.42, -0.86, 0.3], [-0.05, -0.97, 0.22]], head: [-0.2, 0], spine: [0.08, 0], mouth: 0.9 },
  { t: 1, R: REST_R, head: [0.1, 0], spine: [-0.05, 0], mouth: 0 },
]);
// objets finis que l'on jette, et la matière qu'on entend au sol
const VIDES = { shield_small: "verre", shield_big: "verre", alcohol: "verre", coffee: "plastique", s1_granite: "plastique", s1_bubbletea: "plastique", adrenaline: "plastique", superadrenaline: "plastique", steroids: "plastique", medspray: "metal" };
/** Ce qui reste à boire (1 plein, 0 vide) : baisse seulement pendant qu'on boit. */
const GORGEES = {};
function reste(kind, k) {
  const g = GORGEES[kind] ||= (() => { const K = HEAL_ANIMS[kind] || [], a = K.find(x => x.pour > 0), b = a && K.find(x => x.t > a.t && x.pour === 0); return a && b ? [a.t, b.t] : [0.5, 0.86]; })();
  return 1 - seg(k, g[0], g[1]);
}
function healPose(t, kind, dur) {
  const keys = HEAL_ANIMS[kind]; if (!keys) return null;
  const T = dur || (WDEF[kind]?.heal?.time) || 2;
  return sample(keys, Math.min(1, t / T));
}

export { makeItem };
const NECK = { shield_small: [0, 0.1, 0], shield_big: [0, 0.115, 0], alcohol: [0, 0.18, 0], coffee: [0, 0.05, 0] };
const POUR_COL = { shield_small: 0x4fb6ff, shield_big: 0x4fb6ff, alcohol: 0xc8862a, coffee: 0x3a2214 };
const hv1 = new THREE.Vector3(), hv2 = new THREE.Vector3(), hv3 = new THREE.Vector3(), hq1 = new THREE.Quaternion(), hq2 = new THREE.Quaternion(), hq3 = new THREE.Quaternion();
let ADREN_TEX = null;
const DRINKS = new Set(["shield_small", "shield_big", "alcohol", "apple", "coffee"]);

/** Texture partagée de lignes de circuit pour la variante Néon (sert de carte d'émission). */
let NEON_TEX = null, NEON_EDGE = null;
/** Variante Glitch (passe de combat) : bandes lumineuses horizontales cyan / magenta. */
let GLITCH_TEX = null;
function glitchBands() {
  if (GLITCH_TEX) return GLITCH_TEX;
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? "#3affea" : "#ff3ab8"; g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(r() * 256, r() * 256, 20 + r() * 140, 2 + r() * 8); }
  GLITCH_TEX = new THREE.CanvasTexture(c); GLITCH_TEX.colorSpace = THREE.SRGBColorSpace; GLITCH_TEX.userData = { shared: true }; return GLITCH_TEX;
}
function neonLines(model) {
  if (model) { // modèles en formes simples : seulement des arêtes lumineuses (chaque face est dépliée sur toute la texture)
    if (NEON_EDGE) return NEON_EDGE;
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
    g.lineWidth = 2; g.beginPath(); g.moveTo(64, 10); g.lineTo(64, 118); g.stroke();
    NEON_EDGE = new THREE.CanvasTexture(c); NEON_EDGE.colorSpace = THREE.SRGBColorSpace; NEON_EDGE.userData = { shared: true }; return NEON_EDGE;
  }
  if (NEON_TEX) return NEON_TEX;
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#fff"; g.lineCap = "round";
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineWidth = 3; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { // pistes de circuit : segments en L terminés par un point
    let x = Math.round(rnd() * 8) * 32, y = Math.round(rnd() * 8) * 32; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 3; k++) { if (rnd() < 0.5) x += (rnd() < 0.5 ? -1 : 1) * 32; else y += (rnd() < 0.5 ? -1 : 1) * 32; g.lineTo(x, y); }
    g.stroke(); g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
  }
  NEON_TEX = new THREE.CanvasTexture(c); NEON_TEX.wrapS = NEON_TEX.wrapT = THREE.RepeatWrapping; NEON_TEX.colorSpace = THREE.SRGBColorSpace; NEON_TEX.userData = { shared: true };
  return NEON_TEX;
}
const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion();
const footTgt = new THREE.Vector3(); // cible d'un pied (échelle, escalade) : vecteur à part, jamais réutilisé pendant le calcul de la jambe
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(), footTarget = new THREE.Vector3(),
  qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion(), qI = new THREE.Quaternion(),
  vRight = new THREE.Vector3(), ikHip = new THREE.Vector3(), ikT = new THREE.Vector3(), ikK = new THREE.Vector3(), ikHint = new THREE.Vector3(),
  ragM = new THREE.Matrix4(), rawA = new THREE.Vector3(), rawB = new THREE.Vector3(), rq1 = new THREE.Quaternion(), rq2 = new THREE.Quaternion();
// tenue des armes (IK des bras + orientation de la main + doigts)
const hShR = new THREE.Vector3(), hShL = new THREE.Vector3(), hChest = new THREE.Vector3(), hRight = new THREE.Vector3(), hUp = new THREE.Vector3(), hFwd = new THREE.Vector3(),
  hGR = new THREE.Vector3(), hGF = new THREE.Vector3(), hGU = new THREE.Vector3(), hGX = new THREE.Vector3(), hGrip = new THREE.Vector3(), hTmp = new THREE.Vector3(), hTmp2 = new THREE.Vector3(),
  trajet = { rest: new THREE.Vector3(), poche: new THREE.Vector3(), poignee: new THREE.Vector3() },
  hPalm = new THREE.Vector3(), hWrist = new THREE.Vector3(), hF = new THREE.Vector3(), hS = new THREE.Vector3(), hN = new THREE.Vector3(), hQ = new THREE.Quaternion(), hQ2 = new THREE.Quaternion(), hQg = new THREE.Quaternion(), hM = new THREE.Matrix4(), hM2 = new THREE.Matrix4(), hAimU = new THREE.Vector3(), hAimF = new THREE.Vector3();
const FINGERS = ["Index", "Middle", "Ring", "Pinky"], FINGERS_T = [...FINGERS, "Thumb"];
const acP = new THREE.Vector3(), acN = new THREE.Vector3(), acU = new THREE.Vector3(), acF = new THREE.Vector3(), acL = new THREE.Vector3(), acS = new THREE.Vector3(), acT = new THREE.Vector3(), acU2 = new THREE.Vector3(),
  acQ = new THREE.Quaternion(), acQh = new THREE.Quaternion(), acQr = new THREE.Quaternion(), acM = new THREE.Matrix4(), flashRed = new THREE.Color(1, 0.08, 0.05);
// courbure des doigts (radians par phalange) : prise de poignée, garde-main, manche, main en coupe
const CURL = {
  point:  { Index: [0, 0, 0], Middle: [1.28, 1.44, .84], Ring: [1.3, 1.48, .85], Pinky: [1.29, 1.44], Thumb: [.45, .76, .42] },
  grip:   { Index: [0.35, 0.5, 0.3], Middle: [1.25, 1.3, 0.7], Ring: [1.3, 1.3, 0.7], Pinky: [1.3, 1.2], Thumb: [0.45, 0.45, 0.25] },
  fore:   { Index: [0.95, 1.0, 0.5], Middle: [1.05, 1.1, 0.6], Ring: [1.05, 1.1, 0.6], Pinky: [1.0, 1.0], Thumb: [0.35, 0.3, 0.2] },
  pompe:  { Index: [1.15, 1.15, 0.6], Middle: [1.2, 1.2, 0.7], Ring: [1.2, 1.2, 0.7], Pinky: [1.15, 1.1], Thumb: [0.5, 0.4, 0.25] },
  handle: { Index: [1.3, 1.3, 0.8], Middle: [1.35, 1.35, 0.8], Ring: [1.35, 1.35, 0.8], Pinky: [1.35, 1.3], Thumb: [0.6, 0.45, 0.3] },
  cup:    { Index: [0.75, 0.8, 0.4], Middle: [0.85, 0.9, 0.5], Ring: [0.9, 0.9, 0.5], Pinky: [0.9, 0.9], Thumb: [0.2, 0.2, 0.1] },
  // emotes
  fist:   { Index: [1.2, 1.5, 0.9], Middle: [1.2, 1.5, 0.9], Ring: [1.2, 1.5, 0.9], Pinky: [1.2, 1.5], Thumb: [0.75, 1.1, 0.9] },
  phone:  { Index: [0.05, 0.5, 0.6], Middle: [0.05, 0.6, 0.7], Ring: [0.08, 0.65, 0.7], Pinky: [0.12, 0.7], Thumb: [0.4, 0.4, 0.3] },
  bar:    { Index: [0.85, 1.25, 0.8], Middle: [0.9, 1.3, 0.8], Ring: [0.95, 1.3, 0.8], Pinky: [1, 1.3], Thumb: [0.35, 0.9, 0.8], wrap: true },
  vee:    { Index: [-0.05, 0, 0], Middle: [-0.05, 0, 0], Ring: [1.4, 1.6, 0.9], Pinky: [1.4, 1.6], Thumb: [0.7, 0.8, 0.5] },
  ell:    { Index: [0, 0, 0], Middle: [1.4, 1.6, 0.9], Ring: [1.4, 1.6, 0.9], Pinky: [1.4, 1.6], Thumb: [-0.25, -0.1, 0] },
  flat:   { Index: [0, 0, 0], Middle: [0, 0, 0], Ring: [0, 0, 0], Pinky: [0, 0], Thumb: [0, 0, 0] },
  horn:   { Index: [0, 0, 0], Middle: [1.4, 1.6, 0.9], Ring: [1.4, 1.6, 0.9], Pinky: [0, 0], Thumb: [0.7, 0.8, 0.5] },
  trio:   { Index: [0, 0, 0], Middle: [0, 0, 0], Ring: [1.4, 1.6, 0.9], Pinky: [1.4, 1.6], Thumb: [-0.25, -0.1, 0] },
  hold:   { Index: [0.7, 0.8, 0.5], Middle: [0.8, 0.9, 0.5], Ring: [0.85, 0.9, 0.5], Pinky: [0.85, 0.9], Thumb: [0.4, 0.3, 0.2] },
};
CURL.heart = { ...CURL.cup }; CURL.rest = { ...CURL.hold };
CURL.loose = { ...CURL.hold }; // doigts à demi fermés (forme propre aux mains sculptées)
// pouce levé, rond du pouce et de l'index, griffes : mêmes noms que dans hands.js
CURL.thumb = { ...CURL.fist, Thumb: [-0.25, -0.1, 0] };
CURL.ok = { Index: [0.95, 1.0, 0.4], Middle: [0.3, 0.3, 0.15], Ring: [0.2, 0.25, 0.15], Pinky: [0.12, 0.2], Thumb: [0.5, 0.6, 0.4] };
CURL.claw = { Index: [0.1, 0.95, 0.7], Middle: [0.12, 1.0, 0.74], Ring: [0.14, 1.0, 0.74], Pinky: [0.16, 0.95], Thumb: [0.3, 0.5, 0.4] };
const CURL_NAME = new Map(Object.entries(CURL).map(([n, c]) => [c, n])); // même nom dans hands.js (HAND_POSES)
// pied du modèle : hauteur de la cheville et longueur cheville → pointe ; poses au sol (emotes)
const SOLE = 0.118, FOOT_L = 0.198, gA = new THREE.Vector3(), gB = new THREE.Vector3(), gC = new THREE.Vector3(), gF = new THREE.Vector3(), gH = new THREE.Vector3(), groundU = new THREE.Vector3(), gQ = new THREE.Quaternion();
const UNGROUNDED = new Set(["dch_rise", "sleep", "pushups", "pullups", "longwayhome", "x2x4x8", "watchawatcha", "salto", "sit", "meditate", "seat", "read", "eat", "chat", "type"]);
const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const oA = new THREE.Vector3(), oB = new THREE.Vector3(), oF0 = new THREE.Vector3(), oS0 = new THREE.Vector3(), oS1 = new THREE.Vector3(), oN = new THREE.Vector3(),
  oT = new THREE.Vector3(), oT2 = new THREE.Vector3(), oM0 = new THREE.Matrix4(), oM1 = new THREE.Matrix4(), oQ0 = new THREE.Quaternion(), oQ1 = new THREE.Quaternion(), oQ2 = new THREE.Quaternion(),
  aS = new THREE.Vector3(), aD = new THREE.Vector3(), aH = new THREE.Vector3(), aE = new THREE.Vector3(), aT = new THREE.Vector3(), gP = new THREE.Vector3(), aQ = new THREE.Quaternion();
// Lectures « monde » sur des matrices déjà à jour. getWorldPosition / getWorldQuaternion recalculent toute la chaîne
// d'os jusqu'à la racine à CHAQUE appel (~12 matrices pour un doigt) : la tenue des armes en faisait ~1 400 par
// personnage et par image, pour retrouver les mêmes valeurs. Ici, la chaîne est mise à jour une fois, puis lue.
const wdP = new THREE.Vector3(), wdS = new THREE.Vector3(), noop = () => {};
const worldPos = (o, v) => v.setFromMatrixPosition(o.matrixWorld);
const worldQuat = (o, q) => { o.matrixWorld.decompose(wdP, q, wdS); return q; };
/** Met à jour la matrice monde d'un os : seule si son parent `p` vient de l'être, sinon toute sa chaîne. */
const fresh = (o, p) => { o.updateWorldMatrix(o.parent !== p, false); return o; };
/** Tourne un os pour que la direction os→enfant pointe vers "want" (monde). */
function rawAim(bone, child, want, ready = false) {
  if (!bone || !child) return;
  if (!ready) bone.updateWorldMatrix(true, false);
  worldPos(bone, rawA); worldPos(fresh(child, bone), rawB);
  rq1.setFromUnitVectors(rawB.sub(rawA).normalize(), want);
  worldQuat(bone, rq2).premultiply(rq1);
  worldQuat(bone.parent, rq1).invert();
  bone.quaternion.copy(rq1.multiply(rq2));
  if (ready) bone.updateWorldMatrix(false, false);
  else bone.updateMatrixWorld(true);
}

// Three parcourt aussi les descendants des groupes masqués. Hors champ,
// conserver le squelette tel quel, sauf mise à jour explicitement demandée.
// os gonflés par les stéroïdes : [nom, x, y, z] (épaisseur, longueur, profondeur) ; le cou compense le torse
let ROID_TEX = null;
const ROID_BONES = [["Spine2", 1.32, 1.08, 1.35], ["Neck", 0.76, 0.93, 0.74], ["LeftArm", 1.28, 1.04, 1.28], ["RightArm", 1.28, 1.04, 1.28], ["LeftForeArm", 1.12, 1, 1.12], ["RightForeArm", 1.12, 1, 1.12], ["LeftHand", 1.2, 1.1, 1.2], ["RightHand", 1.2, 1.1, 1.2]];
const ROBE_OS = ["LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"], tmpRobe = new THREE.Quaternion();
class CharacterRoot extends THREE.Group {
  // posés dès la naissance, toujours dans cet ordre (corpsRigide.js, game.js) : voir le constructeur de Character
  constructor() { super(); this.poseN = this.rattrape = this.reusePose = this.rigide = this.derriere = undefined; }
  updateMatrixWorld(force) {
    if (!this.reusePose && (this.visible || force)) super.updateMatrixWorld(force);
  }
}

/** Distance entre deux os, 45 cm si l'un des deux manque. */
const boneLen = (a, c) => a && c ? a.getWorldPosition(tmpA).distanceTo(c.getWorldPosition(tmpB)) : 0.45;
export class Character {
  // Uniquement sur le mannequin du salon. Réutiliser les matrices des os
  // évite aussi de retransmettre leur texture quand la pose n'a pas changé.
  cacheLobbyPose() {
    this.isLobbyModel = true;
    this.cacheRig();
  }

  cacheRig() {
    const seen = new Set(), root = this.root;
    root.traverse(o => {
      const sk = o.skeleton;
      if (!sk || seen.has(sk) || sk.poseOwner === root) return;
      sk.poseOwner = root;
      seen.add(sk);
      const update = sk.update;
      sk.refait = () => { update.call(sk); sk.poseN = root.poseN; };
      // corps rigide (corpsRigide.js) : la table des os reste bonne tant qu'elle date de la dernière pose (poseN absent ailleurs : toujours refaite)
      sk.update = () => { if (root.reusePose || root.poseN >= 0 && sk.poseN === root.poseN) return; if (root.rigide) root.rattrape(); sk.refait(); };
    });
  }

  /** Robe jusqu'au sol : en courant, les jambes font de plus petits pas pour rester sous l'étoffe. on : applique, sinon rend les jambes au clip. */
  petitsPas(on) {
    const Q = this.robeJambes ||= Array.from({ length: 4 }, () => new THREE.Quaternion());
    for (let i = 0; i < 4; i++) {
      const o = this.bones[ROBE_OS[i]]; if (!o) continue;
      if (!on) { o.quaternion.copy(Q[i]); continue; }
      Q[i].copy(o.quaternion);
      const r = o.userData.rest; if (r) o.quaternion.slerp(tmpRobe.set(r[3], r[4], r[5], r[6]), i < 2 ? 0.28 : 0.6);
    }
    this.robePas = on;
  }

  setLobbyIdle(id) {
    const selected=idleId(id);
    this.isLobbyModel=true;
    if(this.lobbyIdle===selected)return;
    this.lobbyIdle=selected;this.lobbyT=0;this.handGuard=null;this.root.reusePose=false;
  }

  constructor(skin = "default") {
    // Tous les champs qu'un personnage peut recevoir un jour, posés ici dans le même ordre pour tous. Sinon chacun les gagnait dans
    // l'ordre de sa propre histoire (240 formes différentes vues par update) et le moteur JavaScript cherchait chaque champ à
    // chaque lecture (tools/three-patches.js, 23). Un nouveau champ se déclare ici : test/formes.test.cjs le rappelle.
    // Jamais gripHand : sweetMoves.js le pose puis le retire avec delete, possible sans dommage pour le dernier champ seulement.
    // 1) Nombres à virgule. NaN se comporte comme undefined dans un calcul, une comparaison, un test ou « || », et garde la place
    //    d'un nombre (rien n'est alloué à chaque écriture). Ceux qui se lisent avec « ?? » sont plus bas, avec undefined.
    this.punchT = this.kickT = this.parryT = this.climbT = this.airT = this.healT = this.recoilT = this.flashT = this.airW =
    this.overlayW = this.crouchW = this.slideW = this.healW = this.stepPhase = this.lean = this.roll = this.landT =
    this.landK = this.flinchT = this.flinchDir = this.aimPitch = this.reloadK = this.inspectT = this.attackT = this.attackDur =
    this.throwT = this.degT = this.downW = NaN; // vraie valeur de départ juste après
    this.palmDist = this.frameDt = this.umK = this.proneW = this.twist = this.idleT = this.yawRateS = this.accS = this.leanA =
    this.bankA = this.peek = this.peekT = this.strideK = this.drop = this.reloadLook = this.wallK = this.wallAt =
    this.wallTarget = this.handsMoved = this.gaze = this.gazeY = this.gazeTarget = this.gazePitch = this.moveDir =
    this.leanTarget = this.rollTarget = this.stagger = this.lobbyT = this.poleK = NaN;
    // 2) Le reste : undefined, ce que répond déjà un champ absent.
    this.isLobbyModel = this.robeJambes = this.robePas = this.lobbyIdle = this.handGuard = this.materials = this.mixer =
    this.actions = this.bones = this.locoPhase = this.weights = this.melange = this.legLen = this.armLen = this.posee =
    this.skin = this.lobbyBase = this.robe = this.pattern = this.model = this.bodyMeshes = this.flashMats = this.styleFx =
    this.one = this.evoMeshes = this.accessories = this.emoteFx = this.pullBar = this.starFx = this.recoilL = this.dualSide =
    this.raiseT = this.heat = this.tipGeo = this.tipMat = this.tips = this.vestConfirmed = this.vestOn = this.vest =
    this.tete = this.extras = this.bagId = this.bag = this.skateBoard = this.skateLift = this.skating = this.skateFlipT = this.jetpack =
    this.jetLeft = this.jetDur = this.adrenOn = this.adrenFx = this.roidOn = this.roidFx = this.coatSpec = this.coat =
    this.held2 = this.sweetBite = this.healStartedAt = this.healDuration = this.pour = this.vestFromAnim = this.umHit =
    this.styleT = this.adrenT = this.lookBase = this.prevYaw = this.prevSpeed = this.healPoseCur = this.emoteOn = this.poles =
    this.leave = this.umAir = this.fingersSet = this.emoteFingers = this.fingerBones = this.fingerChain = this.capMesh =
    this.syringe = this.att = this.attBase = this.attSkin = this.blinks = this.climbInfo = this.coverEyes = this.fabric =
    this.faceNear = this.flightClip = this.gesture = this.gestureRole = this.gestureSeed = this.guardLook = this.hideHeld =
    this.hostage = this.ladderInfo = this.lobbyPose = this.lobbyProp = this.lod = this.mantleInfo = this.pauseLook =
    this.placeLot = this.shelter = this.startLook = this.trainGust = this.trainV = this.travel = this.travelPose =
    this.travelW = this.umBroken = this.umClear = this.umOpen = this.windAt = this.nextHiss = undefined;
    this.root = new CharacterRoot();   // aux pieds, orienté par le jeu (rotation.y)
    this.pivot = new THREE.Group();    // centre du corps : inclinaisons, emotes, ragdoll
    this.pivot.position.y = HIP;
    this.root.add(this.pivot);
    this.state = "idle"; this.overlay = null;
    this.punchT = -1; this.punchSide = 1; this.kickT = -1; this.parryT = -1; this.climbT = 0; this.airT = 0; this.healT = 0; this.recoilT = -1; this.flashT = -1;
    this.airW = 0; this.overlayW = 0; this.crouchW = 0; this.slideW = 0; this.healW = 0; this.stepPhase = 0;
    this.lean = 0; this.roll = 0; this.landT = -1; this.landK = 0; this.flinchT = -1; this.flinchDir = 0;
    this.aimPitch = 0; this.aiming = false; this.weapon = "fists"; this.ragdoll = null; this.seed = Math.random();
    this.healing = ""; this.reloadK = -1;
    this.itemCache = new Map(); this.held = null; this.heldKey = ""; this.weaponMods = []; this.healItems = {};
    this.inspectT = -1; this.magCheck = false;
    this.attackT = -1; this.attackAnim = ""; this.attackDur = 0.35; this.throwT = -1; this.degT = -1;
    this.reloadState = null; this.remoteReload = null; this.downW = 0; this.isDown = false; this.stunned = false; this.handMag = null; this.capPris = 0; this.capJete = this.videJete = false; this.mouthW = null;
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
    // Les os ne tournent que par quaternions (animations, IK, poses) : three.js recalculait en plus leurs angles d'Euler à
    // chaque changement, jamais lus (~13 % du temps d'animation d'un personnage). Ne pas utiliser bone.rotation.
    for (const k in this.bones) this.bones[k].quaternion._onChange(noop);
    if (!LOCO && this.actions.Walk && this.actions.Run && this.bones.RightFoot) LOCO = measureLoco(this);
    for (const n of ["Walk", "Run"]) if (this.actions[n]) this.actions[n].timeScale = 0; // temps piloté par la vraie vitesse (plus de pieds qui glissent)
    this.locoPhase = Math.random();
    this.weights = { Idle: 1, Walk: 0, Run: 0 };
    this.melange = Melange.de(this);
    // longueurs des os des jambes (pour l'IK)
    this.root.updateMatrixWorld(true);
    const b = this.bones;
    this.legLen = [boneLen(b.RightUpLeg, b.RightLeg), boneLen(b.RightLeg, b.RightFoot)];
    this.measureArms();
  }
  /** Longueur des bras et de la paume (pour l'IK) : elle dépend de la tenue. */
  measureArms() {
    this.root.updateMatrixWorld(true);
    const b = this.bones;
    this.armLen = [boneLen(b.RightArm, b.RightForeArm), boneLen(b.RightForeArm, b.RightHand)];
    this.palmDist = b.RightHandMiddle1 ? boneLen(b.RightHand, b.RightHandMiddle1) * 0.55 : 0.05;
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
    this.posee = true;
    this.handGuard = null;
    const s = (castSkin && String(id).startsWith("g:") && castSkin(id)) || SKIN_BY_ID[baseSkinId(id)] || SKIN_BY_ID.default; this.skin = skinStyleOf(id) ? s.id + "~" + skinStyleOf(id) : s.id; const style = skinStyleOf(id);
    this.lobbyBase=s.attitude||s.id; this.robe=robeLongue(s.id);
    const previous = this.pattern;
    this.pattern = null;
    for (const m of this.materials || []) {
      m.userData.styleBase = null; // l'émission et les reflets dépendent du nouveau motif
      const base = m.userData.base ??= { roughness: m.roughness, metalness: m.metalness, map: m.map, emissiveMap: m.emissiveMap };
      const visor = /visor/i.test(m.name), hadMaps = [!!m.map, !!m.emissiveMap];
      if (visor) {
        m.userData.rest = { color: new THREE.Color(s.visor || "#ffffff"), emissive: new THREE.Color(s.glowVisor ? s.visor : "#000000") };
        m.emissiveIntensity = s.glowVisor ? 0.9 : 1;
      } else {
        const tex = s.pat ? (this.pattern ??= skinTextures(s, base.map?.image, skinSize)) : null;
        m.map = tex ? tex.map : base.map; m.emissiveMap = tex?.emissiveMap || base.emissiveMap;
        m.userData.rest = { color: new THREE.Color("#ffffff"), emissive: new THREE.Color(tex?.emissiveMap ? "#ffffff" : "#000000") };
        m.emissiveIntensity = tex?.emissiveMap ? 1.3 : 1;
        m.roughness = s.rough ?? base.roughness; m.metalness = s.metal ?? base.metalness;
        if (m.metalness > 0.5) m.envMapIntensity = 1.4;
      }
      m.color.copy(m.userData.rest.color); m.emissive.copy(m.userData.rest.emissive);
      if (hadMaps[0] !== !!m.map || hadMaps[1] !== !!m.emissiveMap) m.needsUpdate = true;
    }
    releaseSkinTextures(previous);
    // modèle entièrement différent : formes fixées sur les os, la tenue d'origine est masquée
    if (this.model) { this.model.skeleton?.dispose(); for (const n of this.model.nodes || []) n.removeFromParent(); for (const m of this.model.meshes) { m.removeFromParent(); if (!m.geometry.userData.shared) m.geometry.dispose(); } for (const m of this.model.materials) m.dispose(); rendModele(this.model); this.model = null; } // géométries du modèle partagées entre personnages : gardées
    const body = this.bodyMeshes ||= (() => { const l = []; this.pivot.traverse(o => { if (o.isSkinnedMesh) l.push(o); }); return l; })();
    if (this.bones?.Hips) resetFit(this.bones); // proportions du soldat ; chaque tenue remet ensuite les siennes
    if ((s.model || s.build) && this.bones?.Hips) { this.model = s.build ? s.build(this.bones) : buildModel(s.model, this.bones); for (const b of body) b.visible = !this.model; }
    else for (const b of body) b.visible = true;
    if (this.tete) { this.tete.removeFromParent(); this.extras = (this.extras || []).filter(e => e !== this.tete); this.tete = null; }
    { const t = teteDe(s.id); if (t) { this.tete = t; this.root.add(t); (this.extras ||= []).push(t); } } // « Adulte tout à fait normal » : un vrai cochon en guise de tête
    if (this.armLen) this.measureArms();
    this.flashMats = this.model ? this.model.materials : this.materials;
    for (const m of this.flashMats || []) m.userData.rest ??= { color: m.color.clone(), emissive: m.emissive.clone() };
    // style de la variante : Ombre (sombre), Néon (les couleurs brillent), Or (métal doré)
    const GOLD = new THREE.Color("#ffc840");
    for (const m of this.flashMats || []) {
      const r = m.userData.rest, base = m.userData.styleBase ??= { color: r.color.clone(), emissive: r.emissive.clone(), metal: m.metalness, rough: m.roughness, ei: m.emissiveIntensity, emap: m.emissiveMap };
      r.color.copy(base.color); r.emissive.copy(base.emissive); m.metalness = base.metal; m.roughness = base.rough; m.emissiveIntensity = base.ei;
      const emap = style === "neon" ? neonLines(!!this.model) : style === "glitch" ? glitchBands() : base.emap; if (m.emissiveMap !== emap) { m.emissiveMap = emap; m.needsUpdate = true; }
      // Les styles métalliques remplacent la teinte de la tenue, les
      // styles d'ombre conservent les couleurs des sommets sous le voile.
      if(this.model && ["neon","glitch","or","gold","holo"].includes(style)) m.vertexColors=false;
      if (style === "ombre") { r.color.multiplyScalar(0.3); m.roughness = 0.95; }
      else if (style === "neon") { // couleur vive propre au skin (avant : les skins texturés devenaient tout blancs)
        const hsl = base.color.getHSL({}), hue = hsl.s > 0.25 ? hsl.h : ([...s.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 360) / 360;
        // corps presque noir et lignes lumineuses en deux teintes (la teinte du skin et sa complémentaire)
        const k = (this.flashMats.indexOf(m) % 3 === 2) ? 0.5 : 0, l = base.color.getHSL({}).l;
        r.color.setHSL(hue, 0.35, 0.03 + l * 0.06); r.emissive.setHSL((hue + k) % 1, 1, 0.55); m.emissiveIntensity = this.model ? 1.6 : 2.2; m.roughness = 0.25; m.metalness = 0.4; }
      else if (style === "or") { r.color.lerp(GOLD, 0.75); m.metalness = 0.9; m.roughness = 0.25; }
      else if (style === "holo") { // holographique : reflets irisés qui changent de teinte en continu (voir update)
        const l = base.color.getHSL({}).l; r.color.setHSL(0.55, 0.25, 0.45 + l * 0.3); r.emissive.setHSL(0.55, 0.9, 0.35); m.emissiveIntensity = 0.55; m.metalness = 0.75; m.roughness = 0.12; }
      else if (style === "glitch") { r.color.setRGB(0.03, 0.03, 0.05); r.emissive.setRGB(1, 1, 1); m.emissiveIntensity = 1.8; m.roughness = 0.35; m.metalness = 0.3; }
      m.color.copy(r.color); m.emissive.copy(r.emissive);
    }
    this.styleFx = style === "holo" || style === "glitch" ? style : null;
    // corps et visière en un seul dessin (sauf styles qui éclairent la visière à part)
    if (!this.model && template) this.one ??= mergeBody(body, template) || false;
    if (this.one) { const on = !this.model && this.one.sync(); this.one.mesh.visible = on; if (on) for (const b of body) b.visible = false; }
    fitBreeze(this);
    // style évolutif : armure ajoutée par-dessus la tenue (formes et matières partagées : rien à libérer)
    for (const m of this.evoMeshes || []) { m.removeFromParent(); m.skeleton?.dispose(); m.material.dispose(); }
    const evo = SKIN_STYLES.find(x => x.id === style)?.evo;
    this.evoMeshes = evo && this.bones?.Hips ? buildEvo(evo, s, this.bones) : null;
    // accessoires : chapeaux, casques, sac… (purement visuels : la hitbox ne change pas)
    for (const a of this.accessories || []) { a.removeFromParent(); a.traverse(o => { if (!o.geometry?.userData.shared) o.geometry?.dispose(); }); }
    this.accessories = (s.acc || []).map(n => { const g = buildAccessory(n, s); if (s.accUp) for (const c of g.children) c.position.y += s.accUp; this.root.add(g); return g; });
  }
  /** Visage (skins qui en ont un) : expression de l'emote en cours ou du soin, clignements. Hors emote en partie, rien
   *  n'est calculé (visage neutre, aucun coût) ; au salon (perso.blinks), les yeux clignent naturellement. */
  updateFace(dt, expression) {
    const F = this.model.face, o = this.overlay, heal = this.healPoseCur?.mouth || 0, t0 = F.t || 0;
    // réaction en cours (douleur, sourire en coin…), sinon l'état du corps (mort, sprint, escalade, visée)
    const mood = F.mood && t0 < F.moodUntil ? F.mood : null;
    const body = this.ragdoll ? "dead" : this.hostage ? "smirk" : mood || (this.state === "sprint" || this.state === "climb" || this.state === "ladder" ? "effort" : this.aiming ? "focus" : null);
    const live = !!o || heal > 0 || !!body || !!expression || ((this.blinks || this.faceNear) && !this.lod);
    if (!live && !F.busy) return;
    const cur = F.cur ||= newFace(), t = (F.t = t0 + dt);
    const tgt = o ? faceTarget(o.faceId || o.id, o.t, o.hit || 0, DROP) : body ? EXPR[body] : expression ? EXPR[expression] : live ? idleFace(F, t) : EXPR.neutral;
    const rest = easeFace(cur, tgt, Math.min(1, dt * (body === "pain" ? 24 : 12)));
    // clignement toutes les 2 à 6 s (0,14 s)
    if (live && (F.blinkAt == null || t > F.blinkAt + 0.14)) F.blinkAt = t + (F.blinkAt == null ? 1 : 2) + Math.random() * 4;
    const blink = live && t > F.blinkAt ? Math.sin(Math.min(1, (t - F.blinkAt) / 0.14) * Math.PI) : 0;
    if (this.gaze && !o && !body) cur.gx += (this.gaze*.66-cur.gx)*Math.min(1,dt*25);
    const beat = o?.id === "watchawatcha" ? (o.hit || 0) * 0.5 : 0; // coups de basse : la bouche s'ouvre en rythme
    applyFace(F, cur, t, blink, heal * 0.9 + beat);
    F.busy = live || rest > 0.004 || blink > 0; // revient au neutre, puis plus rien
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
    this.root.updateWorldMatrix(true, false); this.root.getWorldQuaternion(acQr).invert(); // (repère de la racine seul : avant, tout le squelette était recalculé)
    for (const a of list) {
      const at = a.userData.at;
      if (at === "head") { acT.copy(acP); a.quaternion.copy(acQr).multiply(acQh); }
      else { acT.copy(acS).addScaledVector(acF, at === "back" ? -0.17 : 0).addScaledVector(acU2, at === "back" ? -0.02 : 0.06); a.quaternion.copy(acQr).multiply(acQ); }
      a.position.copy(this.root.worldToLocal(acT));
      accessoryGust(this,a,at);
      if (a.userData.cochon) balanceGroin(this.root, a, this.lod && !this.faceNear); else a.userData.suit?.(this);
    }
  }

  // ---------- Commandes ----------
  /** idle | walk | run | sprint | aim | jump | fall | climb | emote | crouch | crouchwalk | slide | heal */
  setState(state) {
    if (state === this.state) return;
    if (MOVING.has(state) && !this.overlay?.walk) this.overlay = null;   // bouger annule l'emote ; "idle" ne l'annule pas
    if ((state === "jump" || state === "fall") && this.state !== "jump" && this.state !== "fall") this.airT = 0;
    this.state = state;
  }
  /** Pose fournie par un autre module : fn(t, perso) renvoie le même genre d'objet que les emotes. dur : fin automatique (Infinity : jusqu'à
   *  cancelEmote) ; held : l'arme reste en main ; end : appelé à la fin. */
  playPose(name, fn, { dur = Infinity, held = false, end = null, blend = 0.15 } = {}) {
    this.overlay = { id: "pose:" + name, t: 0, keep: false, fn, dur, held, end, blend }; this.state = "emote";
    if (this.pullBar) this.pullBar.visible = false; if (this.emoteFx) { this.emoteFx.dispose(); this.emoteFx = null; } this.refreshHeld();
  }
  playEmote(id, keepState = false) {
    if (!EMOTE_DUR[id]) return; this.overlay = { id, t: 0, keep: keepState }; if (!keepState) this.state = "emote"; if (this.pullBar) this.pullBar.visible = id === "pullups";
    if (id === "pullups") { // barre de traction qui apparaît au-dessus de la tête
      if (!this.pullBar) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.8, roughness: 0.3 });
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 10), m); bar.rotation.z = Math.PI / 2; bar.position.y = 2.25; g.add(bar);
        for (const x of [-0.55, 0.55]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 8), m); post.position.set(x, 1.125, 0); g.add(post); }
        g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.pullBar = g; this.root.add(g); }
      this.pullBar.visible = true;
    }
    if (id === "shootingstars") this.buildStarFx();
    if (this.emoteFx) { this.emoteFx.dispose(); this.emoteFx = null; }
    if (EMOTE_FX[id]) { this.emoteFx = EMOTE_FX[id](this); this.emoteFx.id = id; }
  }
  /** Shooting Stars : grosses étoiles 3D dans les yeux + étoiles filantes au-dessus de la tête. */
  buildStarFx() {
    if (!this.starFx) {
      const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.42 : 1; shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 }); geo.center();
      const mat = new THREE.MeshStandardMaterial({ color: 0xffe26a, emissive: 0xffc61a, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.3 });
      const eyes = [], head = this.bones?.Head; const sc = new THREE.Vector3(); head?.getWorldScale(sc); const k = 1 / (sc.x || 1);
      for (const x of [-0.045, 0.045]) { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(0.042 * k); m.position.set(x * k, 0.125 * k, 0.135 * k); (head || this.root).add(m); eyes.push(m); }
      const sky = new THREE.Group(), tailG = new THREE.ConeGeometry(0.07, 1.6, 8, 1, true); tailG.rotateZ(Math.PI / 2); tailG.translate(0.8, 0, 0);
      const tailM = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
      const meteors = [];
      for (let i = 0; i < 4; i++) { const g = new THREE.Group(), st = new THREE.Mesh(geo, mat); st.scale.setScalar(0.06); g.scale.setScalar(0.45); g.add(st, new THREE.Mesh(tailG, tailM)); sky.add(g); meteors.push({ g, st, t: -i * 0.9 }); }
      this.root.add(sky);
      this.starFx = { eyes, sky, meteors, geo, mat, tailG, tailM };
    }
    for (const e of this.starFx.eyes) e.visible = true; this.starFx.sky.visible = true;
  }
  updateStarFx(dt) {
    const F = this.starFx; if (!F) return;
    const on = this.overlay?.id === "shootingstars";
    if (!on) { if (F.sky.visible) { F.sky.visible = false; for (const e of F.eyes) e.visible = false; } return; }
    for (const e of F.eyes) e.rotation.z += dt * 1.5;
    for (const m of F.meteors) { // traversent le ciel en diagonale au-dessus du joueur, puis recommencent
      m.t += dt; const k = m.t / 1.1; m.g.visible = k >= 0 && k <= 1; if (k > 1.25) m.t = -Math.random() * 0.8;
      if (!m.g.visible) continue;
      const seed = m.seed ??= Math.random(); m.g.position.set(1.1 - k * 2.2, 2.35 - k * 0.25 + seed * 0.15, -0.4 + seed * 0.8); m.g.rotation.z = -0.24; m.st.rotation.z += dt * 4;
    }
  }
  cancelEmote() { this.overlay = null; if (this.state === "emote") this.state = "idle"; if (this.pullBar) this.pullBar.visible = false; if (this.emoteFx) { this.emoteFx.dispose(); this.emoteFx = null; } }
  get emoting() { return !!this.overlay; }
  punch() { this.punchT = 0; this.punchSide = -this.punchSide; }
  kick() { this.kickT = 0; }
  /** Inspection de l'arme en main (2,6 s). */
  inspect(mag=false) { this.inspectT = 0; this.magCheck=!!mag; }
  parryPose() { this.parryT = 0; }
  recoil() { if (this.remoteReload) this.stopReloadPose(); this.recoilT = 0; if (this.held2) { this.recoilL = this.dualSide; this.dualSide = 1 - this.dualSide; } if (WDEF[this.weapon]?.anim === "raise") this.raiseT = 0;
    if(!WDEF[this.weapon]?.auto || !this.held)return;
    this.heat=Math.min(1,(this.heat||0)+.078);
    if(this.heat<=.45||this.tips?.length)return;
    this.tipGeo??=new THREE.CylinderGeometry(.017,.021,.09,8).rotateX(Math.PI/2);
    this.tipMat??=new THREE.MeshBasicMaterial({color:0xff3708,transparent:true,depthWrite:false});
    this.tipMat.opacity=.1;this.tips=[];
    for(const gun of [this.held,this.held2])if(gun?.userData.muzzle){
      const tip=new THREE.Mesh(this.tipGeo,this.tipMat);
      tip.position.copy(gun.userData.muzzle);tip.position.z-=.047;
      gun.add(tip);this.tips.push(tip);
    }
  }
  coolBarrel(){
    this.heat=0;
    if(this.tips){for(const tip of this.tips)tip.removeFromParent();this.tips=null;}
  }
  /** Gilet pare-balles visible quand le bouclier n'est pas vide. */
  setVest(on, confirmed) {
    if (confirmed !== undefined) this.vestConfirmed = !!confirmed;
    this.vestOn = !!on;
    if (on && !this.vest) { this.vest = buildVest(); this.root.add(this.vest); (this.extras ||= []).push(this.vest); }
    if (this.vest) this.vest.visible = this.vestOn;
  }
  /** Sac à dos cosmétique (caché le temps du jetpack). */
  setBag(id) {
    id = id || "none"; if (id === this.bagId) return; this.bagId = id;
    if (this.bag) { this.bag.removeFromParent(); this.bag.userData.fini?.(); this.extras = (this.extras || []).filter(e => e !== this.bag); this.bag = null; }
    const b = buildBackpack(id); if (!b) return;
    this.bag = b; this.root.add(b); (this.extras ||= []).push(b);
  }
  /** Jetpack : apparaît dans le dos le temps de la poussée, puis disparaît. */
  /** Skate sous les pieds : le corps monte de la hauteur de la planche. */
  setSkate(on) {
    if (on && !this.skateBoard) { this.skateBoard = buildSkate(); this.root.add(this.skateBoard); } // aux pieds (pas dans les accessoires, qui suivent la tête ou le buste)
    if (this.skateBoard) this.skateBoard.visible = !!on;
    this.skateLift = on ? 0.13 : 0; this.skating = !!on;
  }
  /** Figure : la planche fait un tour sur elle-même (kickflip) en sautant avec le joueur. */
  skateTrick() { if (this.skateBoard) this.skateFlipT = 0.45; }
  showJetpack(t = 1) {
    if (!this.jetpack) { this.jetpack = buildJetpack(); this.root.add(this.jetpack); (this.extras ||= []).push(this.jetpack); }
    this.jetLeft = t; this.jetDur = t; this.jetpack.visible = true;
  }
  /** Point dans le dos (sortie des flammes du jetpack). */
  backWorld() { if (!this.jetpack?.visible) return null; return this.jetpack.localToWorld(new THREE.Vector3(0, -0.32, 0)); }
  land(k) { this.stagger = k > .69 && !this.skating ? .59 : 0; this.landT = 0; this.landK = Math.min(1, k); }
  flinch(side = 0) { this.flinchT = 0; this.flinchDir = side; }
  flash() { this.flashT = 0; }
  /** Adrénaline : halo jaune (doré pour la super) qui pulse autour du personnage, visible par tous. */
  setAdren(k) {
    this.adrenOn = k || 0;
    if (!k) { if (this.adrenFx) { this.adrenFx.removeFromParent(); this.adrenFx.material.dispose(); this.adrenFx = null; } return; }
    if (!this.adrenFx) {
      ADREN_TEX ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, "rgba(255,240,120,0.9)"); gr.addColorStop(0.5, "rgba(255,210,40,0.35)"); gr.addColorStop(1, "rgba(255,200,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      this.adrenFx = new THREE.Sprite(new THREE.SpriteMaterial({ map: ADREN_TEX, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }));
      this.adrenFx.scale.set(1.5, 2.3, 1); this.adrenFx.position.y = 1.0; this.root.add(this.adrenFx);
    }
    this.adrenFx.material.color.setHex(k >= 2 ? 0xffc030 : 0xfff060);
  }
  /** Stéroïdes (mode Décharge) : torse et bras gonflés, halo rouge. Appliqué après l'animation à chaque mise à jour. */
  setRoid(k) {
    this.roidOn = k || 0; this.posee = true;
    if (!k) { if (this.roidFx) { this.roidFx.removeFromParent(); this.roidFx.material.dispose(); this.roidFx = null; } for (const n of ROID_BONES) this.bones?.[n[0]]?.scale.set(1, 1, 1); return; }
    if (!this.roidFx) { ROID_TEX ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, "rgba(255,60,30,0.55)"); gr.addColorStop(0.5, "rgba(220,20,10,0.25)"); gr.addColorStop(1, "rgba(160,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      this.roidFx = new THREE.Sprite(new THREE.SpriteMaterial({ map: ROID_TEX, color: 0xff2a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.18 })); this.roidFx.scale.set(1.5, 2.1, 1); this.roidFx.position.y = 1.05; this.root.add(this.roidFx); }
  }
  applyRoid() { if (!this.roidOn || !this.bones) return; for (const [n, x, y, z] of ROID_BONES) this.bones[n]?.scale.set(x, y, z); if (this.roidFx) this.roidFx.material.opacity = 0.12 + 0.07 * Math.sin(performance.now() / 120); }
  /** Réaction passagère du visage (douleur, sourire en coin, cri…), pendant secs secondes. */
  setMood(id, secs = 0.8) { const F = this.model?.face; if (!F || !EXPR[id]) return; F.mood = id; F.moodUntil = (F.t || 0) + secs; F.busy = true; }
  setAimPitch(p) { this.aimPitch = p; }
  setAiming(on) { this.aiming = on; }
  /** Direction du déplacement par rapport au regard (radians) : jambes orientées dans le sens de la marche, buste vers l'avant. */
  setMoveDir(a) { this.moveDir = a; }
  /** Objet tenu (type d'arme + mods visibles). */
  setWeapon(kind, mods = [], coatSpec = this.coatSpec) {
    this.weapon = kind || "fists"; this.weaponMods = mods || []; this.coatSpec = coatSpec || null;
    // "all:or;pistol:neon" → revêtement de la catégorie de l'arme, sinon celui par défaut
    const map = Object.fromEntries(String(coatSpec || "").split(";").filter(Boolean).map(x => x.includes(":") ? x.split(":") : ["all", x]));
    this.coat = map[WDEF[this.weapon]?.cat] || map.all || null; if (this.coat === "none" || DECOR.has(this.weapon)) this.coat = null; // un objet pris au décor garde son aspect : pas de revêtement
    const modele = WDEF[this.weapon]?.dual || this.weapon, key = this.weapon + "|" + this.weaponMods.join(",") + "|" + (this.coat || "") + (prete(modele) ? "|3d" : "");
    if (SCULPTEES.has(modele) && !prete(modele)) { const w = this.weapon; chargeArme(modele).then(L => { if (L && this.weapon === w && this.held?.parent) this.setWeapon(w, this.weaponMods, coatSpec); }); } // modèle sculpté : échangé dès qu'il est prêt
    if (key !== this.heldKey) {
      this.stopReloadPose();
      this.heldKey = key;
      this.coolBarrel();
      if (this.held) this.held.removeFromParent();
      if (this.held2) { this.held2.removeFromParent(); this.held2 = null; }
      const D = WDEF[this.weapon];
      let it = null;
      if (D && D.hold && D.hold !== "none" && D.hold !== "heal") {
        it = this.itemCache.get(key);
        if (!it) { it = makeItem(D.dual || this.weapon, this.weaponMods, D.cat === "heal" || D.arch === "throw" ? null : this.coat); this.itemCache.set(key, it); }
        this.root.add(it);
        if (D.dual) { // une arme dans chaque main (elles tirent chacune leur tour)
          let l = this.itemCache.get(key + "|G"); if (!l) { l = makeItem(D.dual, this.weaponMods, this.coat); this.itemCache.set(key + "|G", l); }
          this.held2 = l; this.dualSide = 0; this.root.add(l);
        }
      }
      this.held = it;
    }
    this.refreshHeld();
  }
  /** Soin en cours : "bandage", "kit" ou "" (l'animation s'adapte si on est accroupi). */
  setHealing(kind, duration = 0, fini) {
    kind ||= "";
    if (kind !== this.healing) {
      if (!kind && fini !== false) this.jetteVide(fini);
      if (kind && this.remoteReload) this.stopReloadPose();
      this.healPoseCur = null; this.capPris = 0; this.capJete = false; this.videJete = false; this.pour = null;
      if (this.capMesh) this.capMesh.visible = false;
      if (this.syringe) this.syringe.visible = false;
      this.healT = 0; this.sweetBite = 0;
      this.healStartedAt = kind ? performance.now() : 0; this.healDuration = duration;
    }
    if (!kind && this.vestFromAnim) { this.vestFromAnim = false; setTimeout(() => { if (!this.vestConfirmed) this.setVest(false); }, 600); }
    this.healing = kind || "";
    if (this.healing && !this.healItems[this.healing]) { const it = makeItem(this.healing); this.root.add(it); this.healItems[this.healing] = it; }
    this.refreshHeld();
  }
  /** Boisson ou seringue finie : la main la jette sur le côté. Une boisson interrompue reste dans l'inventaire, donc rien ne tombe. */
  jetteVide(fini) {
    const kind = this.healing, son = VIDES[kind], it = this.healItems[kind];
    if (!son || !it?.visible || this.ragdoll || this.isDown || this.videJete) return;
    // À distance, seul le changement d’état est transmis.
    if (!fini && this.healT < 0.88 * (this.healDuration || WDEF[kind]?.heal?.time || 2)) return;
    this.videJete = true;
    this.root.getWorldQuaternion(hq1); jette(it, hv1.set(-1.15, 1.1, 0.5).applyQuaternion(hq1), 7, son);
  }
  /** Restaure aussi les modèles qui vont retourner dans le cache, même sans image suivante. */
  stopReloadPose() {
    if (this.held) this.animateParts(this.held, null);
    if (this.held2) this.animateParts(this.held2, null);
    tient(this, null);
    this.reloadState = this.remoteReload = null;
  }
  setReloadState(st) {
    if (!st || this.ragdoll || this.isDown) { this.stopReloadPose(); return; }
    this.reloadState = st;
  }
  /** Rechargement d'un joueur distant (joué localement à partir de sa durée). */
  playReload(mode, dur, shells = 0, shellTime = 0, vide = false) { this.stopReloadPose(); if (!this.ragdoll && !this.isDown) this.remoteReload = { mode, start: performance.now(), dur, shells, shellTime, state: { mode, k: 0, phase: 0, vide } }; }
  /** Attaque au corps-à-corps : stab | swing | slam. */
  attack(anim, dur) { this.attackT = 0; this.attackAnim = anim || "stab"; this.attackDur = dur || 0.35; }
  throwAnim() { this.throwT = 0; }
  /** L'arme vient d'être sortie : elle monte de la hanche (ou de l'épaule pour les longues) à sa place, en 0,2 s. */
  degaine() { this.degT = this.held ? 0 : -1; }
  setDown(on) { if (on) this.stopReloadPose(); this.isDown = !!on; this.refreshHeld(); }
  setStunned(on) { this.stunned = !!on; }
  refreshHeld() {
    const hide = !!(this.ragdoll || (this.overlay && !this.overlay.held) || this.healing || this.state === "climb" || this.state === "ladder" || this.isDown);
    if (this.held) this.held.visible = !hide && !(this.travelPose && WDEF[this.weapon]?.arch==="rotation") && !this.hideHeld && !(this.throwT >= 0 && this.throwT > 0.26);
    if (this.handMag && !this.held?.visible) tient(this, null);
    if (this.held2) this.held2.visible = !!this.held?.visible && !this.hostage;
    for (const k in this.healItems) this.healItems[k].visible = !this.ragdoll && k === this.healing;
  }
  /** Parapluie : déployé en grand devant soi quand on vise (umOpen, réglé par le jeu) ; il arrête les balles. Trop
   *  touché, il se retourne (umBroken : instant où il redevient utilisable). */
  updateUmbrella(dt = 0) {
    if (this.weapon !== "umbrella" || !this.held) { this.umK = 0; return; }
    const open = !!this.umOpen && !this.ragdoll && !this.overlay, U = this.held.userData, was = this.umK || 0;
    this.umK = open ? Math.min(1, was + dt / 0.16) : Math.max(0, was - dt / 0.12);
    if (!U.um) { U.um = {}; this.held.traverse(o => { if (o.name === "canopy" || o.name === "rib" || o.name === "furl") U.um[o.name] = o; }); if (this.umClear && U.um.canopy) { U.um.canopy.material = umbrellaClear(); U.um.canopy.castShadow = false; } }
    const { canopy, rib, furl } = U.um, k = this.umK, vis = k > 0.01; if (!canopy) return;
    canopy.visible = rib.visible = vis; furl.visible = !vis; if (!vis) return;
    const e = k * k * (3 - 2 * k), flip = this.umBroken > performance.now(), hit = this.umHit > 0 ? (this.umHit = Math.max(0, this.umHit - dt * 6)) : 0;
    const r = (0.05 + 0.95 * e) * (flip ? 0.8 : 1), z = flip ? -0.9 + 0.08 * Math.sin(performance.now() * 0.03) : 1 + 0.9 * (1 - e) - 0.22 * hit;
    canopy.scale.set(r, r, z); rib.scale.set(r, r, z);
  }
  /** Peek : -1 (gauche) … 1 (droite) ; le buste s'incline, la tête dépasse. */
  setPeek(k) { this.peekT = k; }
  setLean(forward, roll) { this.leanTarget = forward; this.rollTarget = roll; }
  /** Position du bout du canon (monde) : d'où partent les balles. */
  muzzleWorld(out) {
    if (this.dualSide && this.held2?.visible) { this.held2.updateMatrixWorld(true); return this.held2.localToWorld(out.copy(this.held2.userData.muzzle)); }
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
  startRagdoll() { this.ragdoll = { t: 0 }; this.stopReloadPose(); if (this.healing) this.setHealing("", 0, false); this.overlay = null; if (this.pullBar) this.pullBar.visible = false; if (this.emoteFx) { this.emoteFx.dispose(); this.emoteFx = null; } this.refreshHeld(); } // tué en pleine emote : moto, téléphone… disparaissent avec elle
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
    this.posee = true;
    gust(this,dt,speed);
    const follow = !this.overlay && !this.aiming && !this.ragdoll && !this.healing && this.attackT<0 && this.inspectT<0 && (this.state==="idle" || this.state==="walk");
    if (this.gazeTarget || this.gazePitch || this.gaze || this.gazeY) {
      const rate=1-Math.exp(-dt*(follow?8:18));
      this.gaze=(this.gaze||0)+((follow?this.gazeTarget||0:0)-(this.gaze||0))*rate;
      this.gazeY=(this.gazeY||0)+((follow?this.gazePitch||0:0)-(this.gazeY||0))*rate;
      if (Math.abs(this.gaze)+Math.abs(this.gazeY)<.0002) this.gaze=this.gazeY=0;
    }
    this.frameDt = dt;
    if(this.heat>0){
      this.heat=Math.max(0,this.heat-.28*dt);
      if(this.tips){
        this.tipMat.opacity=Math.max(0,(this.heat-.4)*1.55);
        if(this.heat<=.4)this.coolBarrel();
      }
    }
    if (this.skateFlipT > 0 && this.skateBoard) { this.skateFlipT -= dt; const k = 1 - Math.max(0, this.skateFlipT) / 0.45; this.skateBoard.rotation.z = k * Math.PI * 2; this.skateBoard.position.y = Math.sin(k * Math.PI) * 0.22; if (this.skateFlipT <= 0) { this.skateBoard.rotation.z = 0; this.skateBoard.position.y = 0; } }
    if (this.skating) speed = 0; // sur la planche : les jambes ne courent pas
    this.updateUmbrella(dt);
    if (this.overlay) {
      const o = this.overlay;
      o.t = o.clock?.() ?? o.t + dt;
      if (o.bass) o.level = (o.level || 0) + ((o.bass[Math.floor(o.t * 50)] || 0) - (o.level || 0)) * Math.min(1, dt * 32);
      if (o.hits) { const f = o.t * 50, i = Math.floor(f), a = o.hits[i] || 0; o.hit = a + ((o.hits[i + 1] || 0) - a) * (f - i); } // coups de basse (headbang)
      if (o.t > (o.dur ?? EMOTE_DUR[o.id])) { this.cancelEmote(); o.end?.(); }
    }
    if (this.emoteOn !== this.overlay) this.emoteChanged(); else if (this.leave?.t >= 0) this.leave.t += dt;
    if (this.starFx) this.updateStarFx(dt);
    const ease = (w, on, k) => w + ((on ? 1 : 0) - w) * Math.min(1, dt * k);
    this.overlayW = ease(this.overlayW, this.overlay, this.overlay?.blend ? 1 / this.overlay.blend : 10);
    const inAir = this.state === "jump" || this.state === "fall";
    this.airW = ease(this.airW, inAir, 8); this.airT += dt;
    this.crouchW = ease(this.crouchW, this.state === "crouch" || this.state === "crouchwalk", 12);
    this.proneW = ease(this.proneW || 0, this.state === "prone" || this.state === "pronemove", 7);
    this.slideW = ease(this.slideW, this.state === "slide", 14);
    this.healW = ease(this.healW, !!this.healing, 10); if (this.healing) this.healT = (performance.now() - this.healStartedAt) * .001;
    if (this.state === "climb") this.climbT += dt;
    if (this.punchT >= 0) { this.punchT += dt; if (this.punchT > 0.36) this.punchT = -1; }
    if (this.kickT >= 0) { this.kickT += dt; if (this.kickT > 0.5) this.kickT = -1; }
    if (this.inspectT >= 0) { this.inspectT += dt; if (this.inspectT > 2.6 || this.aiming || this.ragdoll || this.magCheck && (this.state!=="idle" || this.overlay || this.healing || this.attackT>=0 || this.currentReload())) { this.inspectT = -1; this.magCheck=false; } }
    if (this.parryT >= 0) { this.parryT += dt; if (this.parryT > 0.4) this.parryT = -1; }
    if (this.recoilT >= 0) { this.recoilT += dt; if (this.recoilT > 0.18) this.recoilT = -1; }
    if (this.landT >= 0) { this.landT += dt; if (this.landT > 0.35) this.landT = -1; }
    if (this.flinchT >= 0) { this.flinchT += dt; if (this.flinchT > 0.35) this.flinchT = -1; }
    if (this.attackT >= 0) { this.attackT += dt; if (this.attackT > this.attackDur) this.attackT = -1; }
    if (this.degT >= 0) { this.degT += dt; if (this.degT >= 0.2) this.degT = -1; }
    if (this.throwT >= 0) { this.throwT += dt; if (this.throwT > 0.5) this.throwT = -1; }
    if (this.raiseT >= 0) { this.raiseT += dt; if (this.raiseT > 1.1) this.raiseT = -1; }
    if (this.jetLeft > 0) { // le jetpack arrive (grossit) puis repart (rétrécit)
      if (this.bag) this.bag.visible = this.jetLeft - dt <= 0;
      this.jetLeft -= dt; const e = this.jetDur - this.jetLeft, sc = Math.min(1, e / 0.12, Math.max(0, this.jetLeft) / 0.15);
      this.jetpack.scale.setScalar(Math.max(0.001, sc)); if (this.jetLeft <= 0) this.jetpack.visible = false;
    }
    this.downW += ((this.isDown ? 1 : 0) - this.downW) * Math.min(1, dt * 10);
    if (this.styleFx && this.flashMats) { // variantes animées : irisation (holo), scintillement (glitch)
      this.styleT = (this.styleT || 0) + dt; const T = this.styleT;
      if (this.styleFx === "holo") { let i = 0; for (const m of this.flashMats) { const h = (T * 0.12 + i++ * 0.13) % 1; m.userData.rest.emissive.setHSL(h, 0.9, 0.35); if (this.flashT < 0) m.emissive.copy(m.userData.rest.emissive); } }
      else { const on = Math.sin(T * 23) > 0.85 || Math.sin(T * 7.3) > 0.97 ? 0.3 : 1.8; for (const m of this.flashMats) m.emissiveIntensity = on; }
    }
    if (this.adrenFx) { this.adrenT = (this.adrenT || 0) + dt; this.adrenFx.material.opacity = 0.28 + 0.16 * Math.sin(this.adrenT * (this.adrenOn >= 2 ? 9 : 6)); }
    if (this.flashT >= 0) { // flash rouge quand on est touché (teinte : marche aussi sur les skins lumineux)
      this.flashT += dt; const k = Math.max(0, 1 - this.flashT / 0.18);
      for (const m of this.flashMats || this.materials) { const r = m.userData.rest; if (!r) continue; m.color.copy(r.color).lerp(flashRed, 0.75 * k); m.emissive.copy(r.emissive).lerp(flashRed, 0.6 * k); }
      if (k <= 0) this.flashT = -1;
    }
    this.stepPhase += dt * Math.max(2, speed * 2.6);
    if (this.ragdoll) { this.ragdoll.t += dt; return; } // le squelette est piloté par la physique (applyRagdoll)

    if (this.mixer) {
      // Locomotion : marche et course mélangées selon la vitesse réelle, sur UNE phase commune (pieds synchronisés),
      // avancée de « vitesse / longueur de foulée » → le pied d'appui reste planté au sol. Au sprint la foulée s'allonge
      // (au lieu de pédaler 2,5× trop vite).
      const target = { Idle: 0, Walk: 0, Run: 0 };
      const st = this.ragdoll ? "idle" : this.state, locoSt = st === "walk" || st === "aim" || st === "crouchwalk" || st === "run" || st === "sprint";
      // tourner sur place : petits pas (au lieu de pivoter les pieds collés au sol)
      const turning = !locoSt && (st === "idle") && !this.overlay && Math.abs(this.yawRateS || 0) > 1.3;
      const sp = locoSt ? Math.max(0, speed) : turning ? Math.min(1.1, Math.abs(this.yawRateS) * 0.35) : 0, moving = sp > 0.3;
      const runK = st === "crouchwalk" ? 0 : Math.min(1, Math.max(0, (sp - 1.9) / 1.6));
      if (moving) { target.Walk = 1 - runK; target.Run = runK; } else target.Idle = 1;
      const k = Math.min(1, dt * 9);
      for (const n in target) { this.weights[n] += (target[n] - this.weights[n]) * k; this.actions[n]?.setEffectiveWeight(this.weights[n]); }
      const back = Math.abs(this.moveDir || 0) > 2.1 && sp > 0.4; // à reculons : la phase tourne à l'envers
      if (LOCO && moving) {
        // cadence posée : proche de celle du modèle, elle n'augmente que doucement avec la vitesse (la foulée s'allonge à la place)
        const nat = lerp(LOCO.walk.stride / LOCO.walk.dur, LOCO.run.stride / LOCO.run.dur, runK), cad0 = lerp(1 / LOCO.walk.dur, 1 / LOCO.run.dur, runK);
        const cad = cad0 * Math.pow(Math.max(0.2, sp / nat), lerp(0.7, 0.15, runK)) * (st === "crouchwalk" ? 0.85 : 1);
        this.locoPhase = (((this.locoPhase || 0) + (back ? -1 : 1) * dt * cad) % 1 + 1) % 1;
      }
      if (LOCO) {
        const ph = this.locoPhase || 0;
        if (this.actions.Walk) this.actions.Walk.time = ((ph + LOCO.walk.off) % 1) * LOCO.walk.dur;
        if (this.actions.Run) this.actions.Run.time = ((ph + LOCO.run.off) % 1) * LOCO.run.dur;
      }
      this.twist = (this.twist || 0) + ((speed > 0.4 && !back ? Math.max(-1.0, Math.min(1.0, this.moveDir || 0)) : back ? Math.max(-0.6, Math.min(0.6, Math.PI - Math.abs(this.moveDir)) * Math.sign(this.moveDir || 1) * -1) : 0) - (this.twist || 0)) * Math.min(1, dt * 8);
      this.idleT = (this.idleT || 0) + dt;
      // Le mixeur ne réécrit pas une clé identique à la précédente. Repartir
      // des rotations du clip avant d'ajouter le regard, même sur un arrêt.
      const look = this.lookBase;
      if (look) { this.bones.Neck.quaternion.copy(look.neck); this.bones.Head.quaternion.copy(look.head); }
      if (this.flightClip?.active) resetTravel(this);
      if (this.robePas) this.petitsPas(false);
      if (this.melange) this.melange.update(dt); else this.mixer.update(dt);
      if (this.robe && speed > 0.4) this.petitsPas(true);
      if (this.travel || this.travelW) saveTravel(this);
      if ((this.guardLook !== undefined || this.gaze || this.gazeY || this.magCheck || this.lookBase) && this.bones.Neck && this.bones.Head) {
        const base = this.lookBase ||= { neck: new THREE.Quaternion(), head: new THREE.Quaternion() };
        base.neck.copy(this.bones.Neck.quaternion); base.head.copy(this.bones.Head.quaternion);
      }
      if (this.model?.hands && !this.lod) { poseHand(this.model.hands, "Left", "rest"); poseHand(this.model.hands, "Right", "rest"); } // doigts détendus, puis chaque geste les reprend
    }

    // Corps entier : emote, accroupi, glissade, réception, inclinaison, réaction aux coups
    const pose = this.overlay ? this.overlay.fn ? this.overlay.fn(this.overlay.t, this) : emotePose(this.overlay.id, this.overlay.t, this.overlay.level, this.overlay.hit, this) : null;
    // Déséquilibre de réception purement visuel. Position réseau et vitesse intactes.
    if (this.stagger) this.stagger=Math.max(0,this.stagger-dt);
    const landDip = this.landT >= 0 ? Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * (0.08 + 0.17 * this.landK) : 0;
    this.lean += ((this.leanTarget || 0) - this.lean) * Math.min(1, dt * 6);
    this.roll += ((this.rollTarget || 0) - this.roll) * Math.min(1, dt * 6);
    const flinch = this.flinchT >= 0 ? Math.sin(Math.min(1, this.flinchT / 0.35) * Math.PI) : 0;
    this.drop = 0.42 * this.crouchW + 0.5 * this.slideW + landDip;
    this.pivot.position.y = HIP + ((pose?.bob || 0) - (pose?.drop || 0)) * this.overlayW - this.drop + (this.skateLift || 0);
    this.pivot.position.z = (pose?.thrust || 0) * this.overlayW; // coups de bassin (emotes)
    this.pivot.rotation.set(this.lean * (1 - this.slideW) + 0.22 * this.crouchW - 0.45 * this.slideW - 0.3 * flinch + landDip * 0.8 + (pose?.pitch || 0) * this.overlayW,
      ((pose?.sway || 0) + (pose?.spin || 0)) * this.overlayW, this.roll + flinch * this.flinchDir * 0.25 + (pose?.roll || 0) * this.overlayW, "YXZ");
    if(this.stagger && !this.overlay && this.crouchW<.3 && this.slideW<.3) {
      const t=1-this.stagger/.59, wave=Math.sin(t*Math.PI)*this.landK;
      this.pivot.rotation.x+=wave*(.14+.095*Math.sin(t*7));
      this.pivot.rotation.z+=wave*Math.sin(t*8)*.105;
      this.pivot.position.y-=Math.abs(Math.sin(t*Math.PI*2))*wave*.055;
    }
    { // inertie : le corps se penche quand il accélère / freine, s'incline dans les virages (comme un vrai coureur), plus penché au sprint
      const yaw = this.root.rotation.y; let dy = yaw - (this.prevYaw ?? yaw); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.prevYaw = yaw;
      const loco = !this.overlay && (this.state === "walk" || this.state === "run" || this.state === "sprint" || this.state === "aim"), id = Math.max(dt, 1e-3);
      const acc = (speed - (this.prevSpeed ?? speed)) / id; this.prevSpeed = speed;
      this.yawRateS = (this.yawRateS || 0) + (dy / id - (this.yawRateS || 0)) * Math.min(1, dt * 10);
      this.accS = (this.accS || 0) + (acc - (this.accS || 0)) * Math.min(1, dt * 6);
      const wantLean = loco ? Math.max(-0.05, Math.min(0.06, this.accS * 0.005)) + (this.state === "sprint" ? 0.05 : this.state === "run" ? 0.02 : 0) : 0;
      const wantBank = loco ? Math.max(-0.07, Math.min(0.07, -(dy / id) * Math.min(speed, 9) * 0.005)) : 0;
      this.leanA = (this.leanA || 0) + (wantLean - (this.leanA || 0)) * Math.min(1, dt * 3);
      this.bankA = (this.bankA || 0) + (wantBank - (this.bankA || 0)) * Math.min(1, dt * 3.5);
      const aimK = this.aiming ? 0.3 : 1; this.pivot.rotation.x += this.leanA * aimK; this.pivot.rotation.z += this.bankA * aimK;
    }
    if (this.proneW > 0.01) { // couché sur le ventre : corps à plat, appui sur les coudes
      this.pivot.position.y = lerp(this.pivot.position.y, 0.3, this.proneW); this.pivot.rotation.x = lerp(this.pivot.rotation.x, 1.42, this.proneW);
      this.pivot.position.z = -0.35 * this.proneW;
    } else this.pivot.position.z = (pose?.shift || 0) * this.overlayW; // shift : chute en avant ou en arrière (heistPose.js)
    if (this.downW > 0.01) { // à terre (coup de poêle, coussin) : allongé sur le dos, plus difficile à viser
      this.pivot.position.y = lerp(this.pivot.position.y, 0.3, this.downW);
      this.pivot.rotation.x = lerp(this.pivot.rotation.x, -1.42, this.downW);
    }
    if (this.stunned) this.pivot.rotation.z += Math.sin(performance.now() * 0.045) * 0.035;
    this.peek = (this.peek || 0) + ((this.peekT || 0) - (this.peek || 0)) * Math.min(1, dt * 14);
    if (Math.abs(this.peek) > 0.01) this.pivot.rotation.z += this.peek * 0.32;
    if (this.state === "idle" && !this.overlay && !this.healing) { const ws = Math.sin((this.idleT || 0) * 0.45); this.pivot.rotation.z += ws * 0.012; this.pivot.position.x = ws * 0.012; } else this.pivot.position.x = 0; // transfert de poids d'une jambe à l'autre
    if (pose?.move) { this.pivot.position.x += pose.move[0] * this.overlayW; this.pivot.position.z += pose.move[1] * this.overlayW; } // emotes qui se déplacent autour du point de départ
    if (this.stagger && !this.overlay && this.crouchW<.3 && this.slideW<.3) this.pivot.position.z+=.075*this.landK*Math.sin(Math.PI*this.stagger/.59);
    if (this.travel || this.travelW) travelBody(this,dt);
    // gestes de combat : le buste accompagne (torsion d'armé, élan, fente) au lieu des seuls bras
    if (!this.ragdoll && !this.overlay) {
      let yaw = 0, lean = 0;
      if (this.throwT >= 0) { const t = Math.min(1, this.throwT / 0.45), wind = smooth(seg(t, 0, 0.45)), rel = smooth(seg(t, 0.45, 0.8)), back = smooth(seg(t, 0.8, 1)); yaw += (0.6 * wind - 1.0 * rel) * (1 - back); lean += (-0.12 * wind + 0.3 * rel) * (1 - back); }
      if (this.attackT >= 0) {
        const t = Math.min(1, this.attackT / this.attackDur), k = Math.sin(t * Math.PI);
        if (this.attackAnim === "stab") { lean += 0.22 * k; yaw -= 0.18 * k; }
        else if (this.attackAnim === "saw") { lean += 0.14; }
        else if (this.attackAnim === "slam") { const up = smooth(seg(t, 0, 0.3)), dn = smooth(seg(t, 0.3, 0.6)), bk = smooth(seg(t, 0.6, 1)); lean += (-0.15 * up + 0.4 * dn) * (1 - bk); }
        else { const w = smooth(seg(t, 0, 0.25)), sw = smooth(seg(t, 0.25, 0.7)), f = smooth(seg(t, 0.7, 1)); yaw += (0.55 * w - 1.05 * sw) * (1 - f); lean += 0.15 * sw * (1 - f); }
      }
      if (this.punchT >= 0) lean += 0.12 * Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI);
      this.pivot.rotation.y += yaw; this.pivot.rotation.x += lean;
    }

    if (!this.mixer) return;
    let p = null, w = 0;
    if (this.overlay) { p = pose; w = this.overlayW; }
    else if (this.isLobbyModel && this.state==="idle" && !this.healing && !this.emoting && !this.ragdoll && !this.held?.visible) {
      p=lobbyPose(this,dt);w=1;
      // Jambes presque tendues : avant, le perso restait à demi accroupi.
      this.pivot.position.y+=.045+p.lift;this.pivot.position.x+=p.dx;this.pivot.rotation.y+=p.yaw;this.pivot.rotation.z+=p.roll;
    }
    else if (this.proneW > .05 && this.healing) {
      const cycle=Math.sin(this.healT*8);
      p={...healPose(this.healT,this.healing,this.healDuration), arms:{L:[V(.45,-.45,.85),V(-.25,.7,.65)],R:[V(-.45,-.38,.8),V(.6,.55+.13*cycle,.55)]},head:[1.03+.07*cycle,.18],spine:[-.23,.1*cycle]};
      w=this.proneW;
    }
    else if (this.proneW > 0.05) { // ramper : coudes et genoux qui avancent en alternance, tête relevée
      const c = this.state === "pronemove" ? Math.sin(this.stepPhase * 0.8) : 0;
      p = { arms: this.held?.visible ? null : { R: [V(-0.3, -0.25, 0.9 + 0.1 * c), V(-0.05, 0.2, 1)], L: [V(0.3, -0.25, 0.9 - 0.1 * c), V(0.05, 0.2, 1)] },
        legs: { R: [V(-0.15, -1, -0.05 + 0.25 * Math.max(0, c)), V(-0.05, -1, -0.1 + 0.3 * Math.max(0, c))], L: [V(0.15, -1, -0.05 + 0.25 * Math.max(0, -c)), V(0.05, -1, -0.1 + 0.3 * Math.max(0, -c))] },
        head: [1.15, 0], spine: [-0.3, 0.08 * c] }; w = this.proneW; }
    else if (this.state === "climb" && this.mantleInfo) { p = mantlePose(this.mantleInfo); w = 1; }
    else if (this.state === "climb") { p = climbPose(this.climbT); w = 1; }
    else if (this.state === "ladder") { p = ladderPose(this.root.position.y * Math.PI / 0.6); w = 1; this.pivot.rotation.x += 0.1; }
    else if (this.airW > 0.01) { p = this.state === "fall" && this.airT > 0.8 ? fallPose(this.airT) : jumpPose(this.airT); w = this.airW * 0.85; }
    else if (this.healW > 0.01) { p = this.healing ? healPose(this.healT, this.healing, this.healDuration) : null; w = this.healW; }
    this.healPoseCur = this.healing && p && this.healW > 0.01 ? p : null;
    if (this.isLobbyModel) lobbyProps(this, p && p === this.lobbyPose ? p.props : null);
    if (this.model?.face) this.updateFace(dt, p?.expression); // expressions (skins avec visage)
    this.applyBones(p, w);
    this.updateAccessories();
    if (this.emoteFx) { if (this.overlay?.id === this.emoteFx.id) this.emoteFx.update(this.overlay.t, dt); else { this.emoteFx.dispose(); this.emoteFx = null; } } // accessoires d'emote (après la pose : collés aux mains)
  }

  applyBones(pose, w) {
    const b = this.bones;
    // En combat les chaînes utilisées par l'IK sont actualisées à la demande.
    // Les poses spéciales peuvent lire directement les matrices des accessoires.
    if (pose || this.overlay || this.ragdoll) this.root.updateMatrixWorld(true);
    this.pivot.getWorldQuaternion(qC);
    const aimWorld = (bone, child, want, weight) => {
      if (!bone || !child || weight <= 0) return;
      bone.updateWorldMatrix(true, false); worldPos(bone, tmpA); worldPos(fresh(child, bone), tmpB); // une remontée de chaîne (avant : quatre)
      const cur = tmpB.sub(tmpA).normalize();
      qD.setFromUnitVectors(cur, want); qA.slerpQuaternions(qI, qD, Math.min(1, weight));
      worldQuat(bone, qB).premultiply(qA);
      worldQuat(bone.parent, qA).invert();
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
    const turned = pose && pose === this.lobbyPose ? pose.yaw : 0; // corps tourné dans le salon : les pieds suivent
    const legIK = (side, target, weight) => {
      const up = b[side + "UpLeg"], knee = b[side + "Leg"], foot = b[side + "Foot"];
      if (!up || !knee || !foot || weight <= 0) return;
      const [L1, L2] = this.legLen;
      up.getWorldPosition(ikHip);
      const toT = ikT.copy(target).sub(ikHip); let d = toT.length();
      d = Math.min(d, (L1 + L2) * 0.999); toT.normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      ikHint.set(0, 0, 1); if (pose?.yaw) ikHint.applyAxisAngle(groundU.set(0, 1, 0), pose.yaw);
      ikHint.applyQuaternion(this.root.quaternion);            // genou vers l'avant du perso
      ikHint.addScaledVector(toT, -ikHint.dot(toT)).normalize();
      ikK.copy(ikHip).addScaledVector(toT, a).addScaledVector(ikHint, h);
      aimWorld(up, knee, tmpD.copy(ikK).sub(ikHip).normalize(), weight);
      worldPos(fresh(knee, up), ikHip); // (cuisse tout juste mise à jour)
      aimWorld(knee, foot, tmpD.subVectors(target, ikHip).normalize(), weight);
    };
    const footAt = (x, y, z) => this.root.localToWorld(footTarget.set(x, y, z));

    // Marche de côté : bassin et jambes tournés vers le déplacement, buste qui reste face au regard
    if (!this.overlay && b.Hips && b.Spine && Math.abs(this.twist || 0) > 0.02 && !this.ragdoll) {
      vRight.set(0, 1, 0);
      qA.setFromAxisAngle(vRight, this.twist); b.Hips.updateWorldMatrix(true, false); worldQuat(b.Hips, qB).premultiply(qA);
      worldQuat(b.Hips.parent, qA).invert(); b.Hips.quaternion.copy(qA.multiply(qB)); b.Hips.updateWorldMatrix(false, false);
      qA.setFromAxisAngle(vRight, -this.twist * 0.9); b.Spine.updateWorldMatrix(true, false); worldQuat(b.Spine, qB).premultiply(qA);
      worldQuat(b.Spine.parent, qA).invert(); b.Spine.quaternion.copy(qA.multiply(qB)); b.Spine.updateWorldMatrix(false, false);
      this.pivot.getWorldQuaternion(qC);
    }
    // Buste qui suit la visée (haut / bas)
    if (!this.overlay && b.Spine1 && Math.abs(this.aimPitch) > 0.02) {
      vRight.set(-1, 0, 0).applyQuaternion(qC);
      qA.setFromAxisAngle(vRight, -this.aimPitch * (this.aiming ? 0.6 : 0.35));
      b.Spine1.updateWorldMatrix(true, false); worldQuat(b.Spine1, qB).premultiply(qA);
      worldQuat(b.Spine1.parent, qA).invert();
      b.Spine1.quaternion.copy(qA.multiply(qB)); b.Spine1.updateWorldMatrix(false, false);
      this.pivot.getWorldQuaternion(qC);
    }
    // buste (penché / tourné) puis bras, puis tête : animations à étapes
    const twistBone = (bone, bend, yaw, k) => {
      if (!bone || (!bend && !yaw)) return;
      hv1.set(1, 0, 0).applyQuaternion(qC); hq1.setFromAxisAngle(hv1, bend * k);
      if (yaw) { hv2.set(0, 1, 0).applyQuaternion(qC); hq1.multiply(hq2.setFromAxisAngle(hv2, yaw * k)); }
      bone.updateWorldMatrix(true, false); worldQuat(bone, hq2).premultiply(hq1); worldQuat(bone.parent, hq3).invert(); bone.quaternion.copy(hq3.multiply(hq2));
      if (pose) bone.updateMatrixWorld(true); else bone.updateWorldMatrix(false, false);
    };
    // Marche / course : les épaules tournent à l'inverse des hanches (calé sur la position réelle des pieds), le buste respire
    const locomote = !this.overlay && !this.ragdoll && this.state !== "climb" && this.state !== "ladder" && this.airW < 0.5 && this.crouchW < 0.5 && this.slideW < 0.5 && !this.healing;
    if (locomote && b.LeftFoot && b.RightFoot && b.Spine2) {
      b.LeftFoot.getWorldPosition(tmpA); b.RightFoot.getWorldPosition(tmpB); tmpA.sub(tmpB); hq1.copy(qC).invert(); tmpA.applyQuaternion(hq1);
      const moving = ["walk", "run", "sprint", "aim"].includes(this.state), stride = Math.max(-1, Math.min(1, tmpA.z / 0.55)), amp = this.state === "sprint" ? 0.22 : this.state === "run" ? 0.16 : 0.1;
      this.strideK = (this.strideK || 0) + ((moving ? stride * amp : 0) - (this.strideK || 0)) * 0.35;
      if (Math.abs(this.strideK) > 0.003 && !this.held?.visible) twistBone(b.Spine2, 0, this.strideK, 1);
      else if (Math.abs(this.strideK) > 0.003) twistBone(b.Spine2, 0, this.strideK * 0.4, 1); // arme en main : buste plus stable
      if (!moving) { const br = Math.sin((this.idleT || 0) * 1.7); twistBone(b.Spine2, -0.025 * br, 0, 1); } // respiration à l'arrêt
    }
    if (pose && pose===this.lobbyPose && !this.ragdoll) twistBone(b.Hips,0,pose.hip,w);
    if (pose?.spine && !this.ragdoll) { twistBone(b.Spine1, pose.spine[0] * 0.6, pose.spine[1] * 0.5, w); twistBone(b.Spine2, pose.spine[0] * 0.4, pose.spine[1] * 0.5, w); }
    if (pose) {
      limb("Right", "Arm", "ForeArm", "Hand", pose.arms?.R, w);
      limb("Left", "Arm", "ForeArm", "Hand", pose.arms?.L, w);
      limb("Right", "UpLeg", "Leg", "Foot", pose.legs?.R, w);
      limb("Left", "UpLeg", "Leg", "Foot", pose.legs?.L, w);
      if (pose.feet) {
        const fw = w * (pose.feetW ?? 1);
        legIK("Right", footAt(...pose.feet.R), fw);
        legIK("Left", footAt(...pose.feet.L), fw);
        if (pose.toe) { // pied qui se déroule : angle de la pointe (vers le bas = positif), corps tourné de pose.yaw
          for (const s of ["R", "L"]) {
            const a = pose.toe[s], y = pose.yaw || 0;
            gF.set((s === "R" ? -1 : 1) * (pose.flat || 0), -Math.sin(a), Math.cos(a)).normalize(); gH.set(0, Math.cos(a), Math.sin(a));
            gF.applyAxisAngle(groundU.set(0, 1, 0), y).applyQuaternion(this.root.quaternion); gH.applyAxisAngle(groundU, y).applyQuaternion(this.root.quaternion);
            this.lobbyFoot(s === "R" ? "Right" : "Left", gF, groundU.copy(gH), fw);
          }
        } else if (pose.flat) {
          this.lobbyFoot("Right",gF.set(-pose.flat,0,1).applyAxisAngle(groundU.set(0,1,0),turned).normalize().applyQuaternion(this.root.quaternion),groundU.set(0,1,0),fw);
          if (pose.kick) {
            // La jambe est repliée vers l'arrière. Construire la base de la
            // chaussure depuis le tibia, avec la pointe légèrement tendue.
            b.LeftLeg.getWorldPosition(ikK); b.LeftFoot.getWorldPosition(ikT);
            groundU.subVectors(ikK,ikT).normalize();
            gH.set(Math.cos(turned),0,-Math.sin(turned)).applyQuaternion(this.root.quaternion);
            gF.crossVectors(gH,groundU).normalize();
            gH.crossVectors(groundU,gF).normalize();
            gF.applyAxisAngle(gH,.26); groundU.applyAxisAngle(gH,.26);
            this.lobbyFoot("Left",gF,groundU,fw);
          } else this.lobbyFoot("Left",gF.set(pose.flat,0,1).applyAxisAngle(groundU.set(0,1,0),turned).normalize().applyQuaternion(this.root.quaternion),groundU.set(0,1,0),fw);
        }
      }
      if (pose.head && !this.ragdoll) { twistBone(b.Neck, -pose.head[0] * 0.45, pose.head[1] * 0.5, w); twistBone(b.Head, -pose.head[0] * 0.55, pose.head[1] * 0.5, w); } // tête renversée en arrière = valeur positive
    }
    // Regard relatif à la pose du garde. Les rotations Euler des os ne sont pas synchronisées.
    if ((this.gaze || this.gazeY || this.magCheck) && !this.ragdoll && !this.aiming) {
      const dip=this.magCheck ? Math.sin(Math.PI*this.inspectT/2.6)*.46 : 0;
      const yaw=(this.gaze||0)-dip*.24, bend=dip-(this.gazeY||0);
      twistBone(b.Neck,bend,yaw,.38); twistBone(b.Head,bend,yaw,.62);
    }
    if (this.guardLook && !this.ragdoll) {
      twistBone(b.Neck, 0, this.guardLook, .4);
      twistBone(b.Head, 0, this.guardLook, .6);
    }
    if (pose && (this.overlay || pose === this.lobbyPose && pose.hands) && !this.ragdoll && b.RightFoot) {
      if (pose.hands) this.placeHands(pose.hands);
      if (pose.fingers) for (const s in pose.fingers) if (CURL[pose.fingers[s]]) this.shapeHand(s === "R" ? "Right" : "Left", CURL[pose.fingers[s]], pose.fingersK ?? 1);
      if (pose.point) for (const s in pose.point) { const side = s === "R" ? "Right" : "Left"; rawAim(b[side + "Foot"], b[side + "ToeBase"], gF.set(...pose.point[s]).normalize().applyQuaternion(this.root.getWorldQuaternion(gQ))); } // pointe de pied allongée
      if (this.overlay && !UNGROUNDED.has(this.overlay.id)) this.groundFeet();
      if (this.overlay && this.emoteFx?.id === this.overlay.id) this.emoteFx.rig?.(this.overlay.t);
    }
    if (this.overlay?.id === "coconus" && this.emoteFx?.brim && !this.ragdoll) {
      hRight.set(-1, 0, 0).applyQuaternion(qC); hUp.set(0, 1, 0).applyQuaternion(qC);
      this.emoteFx.brim.getWorldPosition(tmpB);
      this.armIK("Right", tmpB, true);
      this.curlFingers("Right", .4, true); this.curlFingers("Left", .63, false);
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
    if (this.throwT >= 0 && !this.ragdoll && (WDEF[this.weapon]?.hold || "1h") !== "2h") {
      const t = Math.min(1, this.throwT / 0.45), k = Math.sin(Math.min(1, t / 0.6) * Math.PI);
      limb("Left", "Arm", "ForeArm", "Hand", [V(0.25, 0.2, 1), V(0.1, 0.25, 1)], k * 0.9);
    }
    if (this.stagger && !this.overlay && !this.ragdoll && this.slideW<.3 && this.crouchW<.3) {
      const t=1-this.stagger/.59, k=Math.sin(Math.PI*t)*this.landK;
      const catchFoot=t<.52 ? "Right":"Left";
      limb(catchFoot,"UpLeg","Leg","Foot",[V(catchFoot==="Right"?-.22:.16,-.96,.57),V(0,-1,-.32)],k*Math.abs(Math.sin(t*Math.PI*2))*.65);
      if (!this.held) limb("Left","Arm","ForeArm","Hand",[V(.96,-.24,.28),V(.8,.16,.44)],k*.78);
    }
    if (this.landT >= 0 && this.landK > 0.4 && !this.held && this.crouchW < 0.5) {
      const k = Math.sin(Math.min(1, this.landT / 0.35) * Math.PI) * this.landK;
      limb("Right", "Arm", "ForeArm", "Hand", [V(-0.8, -0.3, 0.45), V(-0.6, -0.2, 0.7)], k); limb("Left", "Arm", "ForeArm", "Hand", [V(0.8, -0.3, 0.45), V(0.6, -0.2, 0.7)], k);
    }
    if (this.punchT >= 0 && !this.ragdoll && !this.held) {
      const k = Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI), s = this.punchSide;
      const hit = s > 0 ? "Right" : "Left", guard = s > 0 ? "Left" : "Right", x = s > 0 ? -1 : 1;
      limb(hit, "Arm", "ForeArm", "Hand", [V(0.1 * x, 0.22, 1), V(-0.05 * x, 0.18, 1)], k);
      limb(guard, "Arm", "ForeArm", "Hand", [V(-0.35 * x, -0.45, 0.6), V(0.3 * x, 0.65, 0.6)], 0.8);
      this.pivot.rotation.y += -0.35 * k * s;
    }
    if (this.kickT >= 0 && !this.ragdoll) { // coup de pied : la jambe droite part devant, le buste recule
      const k = Math.sin(Math.min(1, this.kickT / 0.5) * Math.PI);
      limb("Right", "UpLeg", "Leg", "Foot", [V(-0.1, -0.2, 1), V(-0.08, -0.05, 1)], k); this.pivot.rotation.y += 0.18 * k;
    }
    if (this.parryT >= 0 && !this.ragdoll) { // parade : les avant-bras se lèvent devant le visage
      const k = Math.sin(Math.min(1, this.parryT / 0.4) * Math.PI);
      limb("Right", "Arm", "ForeArm", "Hand", [V(-0.2, 0.1, 1), V(0.6, 0.55, 0.3)], k); limb("Left", "Arm", "ForeArm", "Hand", [V(0.2, 0.1, 1), V(-0.6, 0.55, 0.3)], k);
    }
    if (this.degT >= 0 && this.held?.visible && !this.ragdoll && !this.aiming) twistBone(b.Spine2, 0.06 * (1 - smooth(this.degT / 0.2)), -0.1 * (1 - smooth(this.degT / 0.2)), 1);
    // Rechargement : le regard descend sur l'arme, le buste se penche et se tourne un peu vers elle
    if ((this.reloadState || this.remoteReload || this.reloadLook) && this.held?.visible && !this.ragdoll && b.Head) {
      const rl = this.currentReload();
      if (rl) { const sn = rl.mode === "shell" ? 0.8 : rl.mode === "pump" ? 0.3 * Math.sin(Math.min(1, rl.k) * Math.PI) : Math.sin(Math.min(1, rl.k) * Math.PI); this.reloadLook = (this.reloadLook || 0) + (sn - (this.reloadLook || 0)) * 0.25; }
      else if (this.reloadLook) this.reloadLook = this.reloadLook > 0.02 ? this.reloadLook * 0.8 : 0;
      if (this.reloadLook > 0.02) { const k = this.reloadLook * (this.aiming ? 0.5 : 1); twistBone(b.Spine2, 0.12 * k, -0.12 * k, 1); twistBone(b.Neck, 0.18 * k, -0.15 * k, 1); twistBone(b.Head, 0.22 * k, -0.15 * k, 1); }
    }
    if (this.mantleInfo && this.state === "climb" && !this.ragdoll && b.RightHand) {
      const M = this.mantleInfo, k = M.k, release = M.vault ? smooth(Math.max(0, (k - 0.55) / 0.3)) : smooth(Math.max(0, (k - 0.78) / 0.22));
      hRight.set(-1, 0, 0).applyQuaternion(qC); hUp.set(0, 1, 0).applyQuaternion(qC);
      if (release < 0.99) for (const [side, sx] of [["Right", 1], ["Left", -1]]) {
        if (M.vault && side === "Left") continue; // saut de haie : une seule main en appui
        const target = M.edge.clone().addScaledVector(hRight, sx * 0.24).setY(M.edge.y + 0.02);
        this.bones[side + "Hand"].getWorldPosition(tmpA); target.lerp(tmpA, release);
        this.armIK(side, target, side === "Right");
      }
    }
    // Échelle : chaque main et chaque pied se posent VRAIMENT sur un barreau, et passent au barreau suivant à tour de rôle
    // garde-fou : seulement si le perso est vraiment face à l'échelle, à bonne distance (sinon animation d'échelle simple, sans risque)
    const ladderOk = (() => { const L0 = this.ladderInfo; if (!L0) return false;
      const dx = this.root.position.x - L0.x, dz = this.root.position.z - L0.z, along = dx * L0.nx + dz * L0.nz, lat = Math.abs(dx * -L0.nz + dz * L0.nx);
      tmpA.set(0, 0, 1).applyQuaternion(this.root.quaternion); const facing = -(tmpA.x * L0.nx + tmpA.z * L0.nz) * Math.sign(along || 1);
      return Math.abs(along) > 0.2 && Math.abs(along) < 0.75 && lat < 0.35 && facing > 0.7 && this.root.position.y > L0.y0 - 0.2 && this.root.position.y < L0.y1; })();
    if (this.state === "ladder" && ladderOk && !this.ragdoll && b.RightHand) {
      const L0 = this.ladderInfo, side0 = Math.sign((this.root.position.x - L0.x) * L0.nx + (this.root.position.z - L0.z) * L0.nz) || 1;
      const L = { x: L0.x, z: L0.z, y0: L0.y0, nx: L0.nx * side0, nz: L0.nz * side0 }; // normale tournée vers le perso (certaines échelles sont enregistrées dans l'autre sens)
      const s = this.root.position.y, ox = L0.x + L0.nx * 0.06, oz = L0.z + L0.nz * 0.06;
      hRight.set(-1, 0, 0).applyQuaternion(this.root.quaternion);
      const rungAt = y => L.y0 + 0.3 * Math.max(1, Math.round((y - L.y0) / 0.3));
      const grip = (offset, reach, lift, release) => { // cycle de 2 barreaux (0,6 m) : tenu, puis déplacé en arc vers 2 barreaux plus haut
        const u = (s + offset) / 0.6, base = Math.floor(u), f = u - base, y0 = rungAt(0.6 * base - offset + reach);
        if (f < release) return { y: y0, away: 0 };
        const t = smooth((f - release) / (1 - release)); return { y: y0 + 0.6 * t, away: Math.sin(t * Math.PI) * lift };
      };
      for (const [side, sx, off] of [["Right", 1, 0], ["Left", -1, 0.3]]) {
        const h = grip(off, 1.85, 0.13, 0.7);
        tmpB.set(ox, h.y, oz).addScaledVector(hRight, sx * 0.19).add(tmpC.set(L.nx, 0, L.nz).multiplyScalar(0.05 + h.away));
        this.armIK(side, tmpB, side === "Right"); this.curlFingers?.(side, 0.95, side === "Right");
        const f = grip(off + 0.3, 0.12, 0.16, 0.62); // pied opposé à la main
        footTgt.set(ox, f.y + 0.08, oz).addScaledVector(hRight, sx * 0.13).add(tmpC.set(L.nx, 0, L.nz).multiplyScalar(0.12 + f.away));
        legIK(side, footTgt, 1);
      }
    }
    // Escalade d'un mur : mains et pieds sur la paroi à tour de rôle (prises tous les 55 cm), les mains finissent sur le rebord
    if (this.state === "climb" && !this.mantleInfo && this.climbInfo && !this.ragdoll && b.RightHand) {
      const C = this.climbInfo, s = this.root.position.y, sp = 0.55;
      hRight.set(-1, 0, 0).applyQuaternion(this.root.quaternion);
      const hold = (offset, reach, lift, release, maxY) => {
        const u = (s + offset) / sp, base = Math.floor(u), f = u - base, y0 = Math.min(maxY, sp * base - offset + reach);
        if (f < release) return { y: y0, away: 0 };
        const t = smooth((f - release) / (1 - release)); return { y: Math.min(maxY, y0 + sp * t), away: Math.sin(t * Math.PI) * lift };
      };
      for (const [side, sx, off] of [["Right", 1, 0], ["Left", -1, sp / 2]]) {
        const h = hold(off, 1.95, 0.12, 0.62, C.top + 0.02);
        tmpB.set(C.x, h.y, C.z).addScaledVector(hRight, sx * 0.24).add(tmpC.set(C.nx, 0, C.nz).multiplyScalar(0.06 + h.away));
        this.armIK(side, tmpB, side === "Right"); this.curlFingers?.(side, 0.85, side === "Right");
        const f = hold(off + sp / 2, 0.25, 0.2, 0.55, C.top - 0.6);
        footTgt.set(C.x, f.y + 0.06, C.z).addScaledVector(hRight, sx * 0.14).add(tmpC.set(C.nx, 0, C.nz).multiplyScalar(0.16 + f.away));
        legIK(side, footTgt, 1);
      }
    }
    // tête stabilisée : le regard reste droit quand le corps se penche ou s'incline en courant
    if (b.Head && !this.ragdoll && !this.overlay && Math.abs(this.leanA || 0) > 0.005) twistBone(b.Head, -(this.leanA || 0) * 0.55 * (this.aiming ? 0.3 : 1), 0, 1);
    // FUKJERK : seul le bassin bascule d'avant en arrière (le buste et les jambes compensent : ils ne bougent pas)
    if (this.overlay?.id === "fukjerk" && b.Hips && b.Spine && !this.ragdoll) {
      const a = Math.sin(this.overlay.t * Math.PI * 2 * 2.1) * 0.22 * this.overlayW, q = tmpQ.setFromAxisAngle(tmpA.set(1, 0, 0), a), qi = tmpQ2.copy(q).invert();
      b.Hips.quaternion.multiply(q);
      for (const c of [b.Spine, b.LeftUpLeg, b.RightUpLeg]) if (c) c.quaternion.premultiply(qi);
    }
    // tractions : les mains agrippent vraiment la barre
    if (this.overlay?.id === "pullups" && this.pullBar?.visible && !this.ragdoll && b.RightHand) {
      const w = Math.min(1, this.overlay.t / 0.35);
      hRight.set(-1, 0, 0).applyQuaternion(this.root.quaternion); hUp.set(0, 1, 0).applyQuaternion(this.root.quaternion);
      for (const [side, sx] of [["Right", -1], ["Left", 1]]) {
        const target = this.pullBar.localToWorld(tmpB.set(sx * 0.24, 2.27, 0.02));
        if (w < 1) { this.bones[side + "Hand"].getWorldPosition(tmpA); target.lerp(tmpA, 1 - w); }
        this.armIK(side, target, side === "Right");
      }
    }
    if (this.travelPose) travelBones(this,limb,legIK,!this.held || WDEF[this.weapon]?.arch==="rotation");
    this.keepHandsOut(pose);
    this.applyHold(b);
    if (this.leave?.t >= 0) this.leaveEmote();
  }
  /** Une emote vient de commencer, de finir ou d'être coupée. Si une autre était en cours, sa dernière image est gardée : le corps la quitte en douceur. */
  emoteChanged() {
    const old = this.emoteOn, o = this.overlay; this.emoteOn = o; this.poles = null; if (this.leave) this.leave.t = -1;
    if (!old || old.fn || old.walk || this.ragdoll || this.lod || !this.bones?.Hips) return;
    const L = this.leave ||= { t: -1, list: Object.values(this.bones), rot: [], q: new THREE.Quaternion(), p: new THREE.Vector3() };
    L.list.forEach((x, i) => (L.rot[i] ||= new THREE.Quaternion()).copy(x.quaternion)); L.q.copy(this.pivot.quaternion); L.p.copy(this.pivot.position); L.t = 0;
  }
  /** Passage de la dernière image d'une emote au geste suivant : 0,24 s à l'arrêt, plus court dès que le joueur bouge ou vise. */
  leaveEmote() {
    const L = this.leave, k = L.t / (this.overlay || this.state === "idle" && !this.aiming ? 0.24 : 0.11); if (k >= 1 || this.ragdoll) { L.t = -1; return; }
    const w = 1 - k * k * (3 - 2 * k), piv = this.pivot; for (let i = 0; i < L.list.length; i++) L.list[i].quaternion.slerp(L.rot[i], w);
    piv.quaternion.slerp(L.q, w); piv.position.lerp(L.p, w); piv.updateMatrixWorld(true);
  }
  /** Garde-fou (guard.js) : mains et avant-bras hors de la tête, du buste, du bassin et des jambes, quel que soit le
   *  gabarit de la tenue. Rien pour les bras tenus par une arme, une échelle ou un mur, ni de loin ; les figurants du
   *  Braquage (« g: ») n'en ont besoin que pendant leurs gestes. */
  keepHandsOut(pose) {
    if (this.ragdoll || this.lod || this.state === "climb" || this.state === "ladder") return;
    if (!pose && this.skin?.startsWith("g:")) return;
    const armed = this.held?.visible && !this.healing; if (armed && ((WDEF[this.weapon]?.hold || "1h") !== "1h" || this.currentReload())) return;
    this.handsMoved = guardHands(this, armed ? "Left" : "both", !pose, this.frameDt);
  }

  /** État du rechargement en cours (joueur local : fourni par le jeu ; joueur distant : rejoué à partir de sa durée). */
  currentReload() {
    if (this.reloadState) return this.reloadState;
    const r = this.remoteReload; if (!r) return null;
    const el = (performance.now() - r.start) / 1000;
    if (el >= r.dur) { this.stopReloadPose(); return null; }
    const st = r.state;
    st.k = el / r.dur;
    if (r.mode === "shell") {
      const shellsT = r.shells * r.shellTime;
      if (el < shellsT) st.phase = (el / r.shellTime) % 1;
      else { st.mode = "pump"; st.phase = 0; st.k = Math.min(1, (el - shellsT) / Math.max(0.05, r.dur - shellsT)); }
    }
    return st;
  }

  /** Arme en main : l'arme est placée contre le buste / l'épaule, puis les bras viennent la tenir (IK),
   *  la main s'oriente sur la poignée et les doigts se referment dessus. */
  applyHold(b) {
    if (!b?.RightHand) return;
    this.refreshHeld();
    if (this.healing) { this.holdHealItem(); return; }
    const it = this.held; if (!it || !it.visible) return;
    const D = WDEF[this.weapon] || {}, ud = it.userData, hold = D.hold || "1h";
    const melee = D.arch === "melee" || D.arch === "throw";
    const sprint = this.state === "sprint" && !this.aiming, dual = hold === "dual" && this.held2?.visible ? this.held2 : null;
    // repère du buste (entre les épaules)
    b.RightArm.getWorldPosition(hShR); b.LeftArm.getWorldPosition(hShL);
    hChest.addVectors(hShR, hShL).multiplyScalar(0.5);
    hRight.subVectors(hShR, hShL).normalize();
    this.pivot.getWorldQuaternion(hQ); hUp.set(0, 1, 0).applyQuaternion(hQ);
    if (this.proneW > 0.05) hUp.lerp(hv1.set(0, 1, 0), this.proneW); // couché : l'arme reste à l'horizontale (pas vers le sol)
    hUp.addScaledVector(hRight, -hUp.dot(hRight)).normalize();
    hFwd.crossVectors(hUp, hRight).normalize();
    const ap = this.aimPitch;
    let ox, oy, oz, pitch, yaw = 0, roll = 0, aimFrame = false;
    if (hold === "2h") {
      if (this.aiming) { ox = 0.03; oy = -0.1; oz = 0.18; pitch = ap; aimFrame = true; }
      else if (sprint) { ox = 0.07; oy = -0.26; oz = 0.08; pitch = -0.6; yaw = 0.72; }
      else { // à l'épaule droite : l'arme se voit depuis la caméra, derrière le joueur
        ox = 0.215; oy = -0.1; oz = 0.2 + Math.min(0.1, Math.max(0, -(ud.arriere || 0) - 0.25)); pitch = -0.05 + ap * 0.6; yaw = -0.24;
        // les épaules pivotent de 40° à chaque foulée : l'arme pointe là où va le joueur et n'en garde qu'un léger balancement
        this.root.getWorldQuaternion(hQ); hv2.set(0, 0, 1).applyQuaternion(hQ); hv2.addScaledVector(hUp, -hv2.dot(hUp));
        if (hv2.lengthSq() > 0.01) { hFwd.multiplyScalar(0.12).addScaledVector(hv2.normalize(), 0.88).normalize(); hRight.crossVectors(hFwd, hUp).normalize(); }
      }
    } else if (hold === "bat") { ox = 0.15; oy = -0.12; oz = 0.12; pitch = 2.15; yaw = -0.25; }
    else if (hold === "dual") {
      if (this.aiming) { ox = 0.15; oy = -0.1; oz = 0.42; pitch = ap; aimFrame = true; }
      else if (sprint) { ox = 0.24; oy = -0.42; oz = 0.16; pitch = -0.95; }
      else { ox = 0.21; oy = -0.32; oz = 0.3; pitch = -0.2 + ap * 0.4; }
    }
    else if (this.aiming && !melee) { ox = 0.035; oy = -0.08; oz = 0.41; pitch = ap; aimFrame = true; }
    else if (sprint) { ox = 0.2; oy = -0.46; oz = 0.13; pitch = -1.1; }
    else { ox = 0.21; oy = -0.4; oz = 0.24; pitch = melee ? (this.weapon === "pan" ? 0.45 : -0.05) : -0.45 + ap * 0.35; }
    // parapluie déployé : bras tendu, toile face au danger ; en l'air, au-dessus de la tête (vol plané)
    if (this.hostage && !melee) { ox += .23; oz += .07; }
    if (this.umK > 0 && this.weapon === "umbrella") {
      const k = ease(this.umK), air = this.state === "fall" || this.state === "jump";
      this.umAir = (this.umAir || 0) + ((air ? 1 : 0) - (this.umAir || 0)) * 0.18; const u = this.umAir;
      ox = lerp(ox, lerp(0.1, 0.12, u), k); oy = lerp(oy, lerp(-0.14, 0.34, u), k); oz = lerp(oz, lerp(0.5, 0.12, u), k); pitch = lerp(pitch, lerp(ap, 1.45, u), k); aimFrame = k > 0.5 && u < 0.5;
    }
    // attaques au corps-à-corps
    if (this.attackT >= 0) {
      const t = Math.min(1, this.attackT / this.attackDur), k = Math.sin(t * Math.PI);
      aimFrame = false;
      if (this.attackAnim === "stab") { oz += 0.32 * k; oy += 0.07 * k; pitch = -0.05 + 0.1 * k; yaw = 0; }
      else if (this.attackAnim === "saw") { const v = Math.sin(performance.now() * 0.09) * 0.012; oz += 0.2; oy += 0.05 + v; pitch = 0.06; yaw = v * 2; } // tronçonneuse tenue devant soi, qui vibre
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
    const rec0 = this.recoilT >= 0 ? Math.sin(Math.min(1, this.recoilT / 0.18) * Math.PI) : 0, recL = dual && this.recoilL ? rec0 : 0, rec = recL ? 0 : rec0; // deux armes : seule celle qui a tiré recule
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
    // inspection : l'arme monte devant le buste, montre un flanc puis l'autre, puis revient
    if (this.inspectT >= 0 && this.attackT < 0 && this.throwT < 0 && !this.aiming) {
      const t = Math.min(1, this.inspectT / 2.6), k = ease(seg(t, 0, 0.16)) * (1 - ease(seg(t, 0.84, 1))), turn = Math.sin(seg(t, 0.16, 0.84) * Math.PI * 2);
      ox = lerp(ox, 0.14, k); oy = lerp(oy, -0.1, k); oz = lerp(oz, hold === "2h" ? 0.34 : 0.42, k); pitch = lerp(pitch, 0.08 + 0.12 * Math.sin(t * Math.PI * 3), k);
      yaw = lerp(yaw, 0.55 + 0.75 * turn, k); roll = lerp(roll, 1.1 * Math.sin(seg(t, 0.2, 0.8) * Math.PI), k); aimFrame = false;
    }
    if(this.magCheck && this.inspectT>=0) {
      const u=this.inspectT/2.6, w=ease(seg(u,0,.23))*(1-ease(seg(u,.71,1)));
      yaw=lerp(yaw,-.36,w); roll=lerp(roll,-.59,w);
      pitch=lerp(pitch,.24+.05*Math.sin(14*u),w); oy=lerp(oy,-.095,w);
    }
    // rechargement : l'arme pivote sur le côté pendant que la main gauche travaille
    const rl = melee ? null : this.reloadState || (this.remoteReload && this.currentReload());
    if (rl && dual) { const sn = Math.sin(Math.min(1, rl.k) * Math.PI); roll = -0.45 * sn; pitch += 0.35 * sn; oy += 0.05 * sn; oz -= 0.05 * sn; }
    else if (rl) {
      const cart = rl.mode === "shell", sn = cart ? 1 : rl.mode === "pump" ? 0 : bascule(rl.mode, rl.k), T = TEMPS[rl.mode];
      if (this.aiming && rl.mode !== "single") { ox = lerp(ox, 0.11, sn); oy = lerp(oy, -0.27, sn); oz = lerp(oz, 0.25, sn); pitch = lerp(pitch, 0.1, sn); yaw = 0.15 * sn; }
      else if (!this.aiming) pitch = lerp(pitch, 0.12, sn);
      roll = (rl.mode === "cylinder" ? -1.1 : cart || rl.mode === "pump" ? -0.75 : rl.mode === "single" ? -0.35 : 0.62) * sn; yaw += 0.25 * sn; oz += 0.03 * sn;
      if (rl.mode === "pump") { // l'arme suit la main : tirée vers soi, choc en butée, puis repoussée d'un coup sec. En visée, le geste est retenu
        const c = coursePompe(rl.k), a = this.aiming ? 0.45 : 1, fond = cloche(rl.k, POMPE.recule, 0.05), devant = cloche(rl.k, POMPE.avance, 0.05);
        oz -= (0.03 * c + 0.016 * fond - 0.022 * devant) * a; oy += (0.03 * c + 0.01 * fond - 0.012 * devant) * a; pitch += (0.19 * c + 0.06 * fond - 0.08 * devant) * a; roll += (0.3 * c + 0.06 * fond) * a; yaw -= 0.05 * c * a;
      }
      if (cart) { const p = cloche(rl.phase, 0.56, 0.06); oy += 0.008 * p; pitch += 0.03 * p; } // chaque cartouche poussée se sent dans l'arme
      else if (T) { // l'arme vit : petit coup pour éjecter, choc du chargeur claqué, recul de la culasse tirée
        const coup = cloche(rl.k, T.lache + 0.02, 0.035), claque = cloche(rl.k, T.fond, 0.028), tire = rl.mode === "mag" ? cloche(rl.k, 0.85, 0.03) : 0;
        roll += (rl.mode === "mag" ? 0.16 : -0.1) * coup; pitch += 0.1 * coup + 0.17 * claque - 0.05 * tire; oy += 0.03 * claque; oz -= 0.028 * tire;
        if (rl.mode === "cylinder") pitch += 0.55 * cloche(rl.k, 0.22, 0.07); // canon vers le haut : les douilles tombent
      }
    }
    if(sprint && rl){
      const sn=Math.sin(Math.min(1,rl.k)*Math.PI),bob=Math.sin(performance.now()*.018);
      ox-=.13*sn;oy+=(.26+.034*bob)*sn;oz+=.12*sn;roll-=.44*sn;yaw-=.62*sn;pitch+=.27*sn;
    }
    const t=performance.now(),guard=Math.min(1,Math.max(0,((this.coverEyes||0)-t)/180));
    const wall=this.wallK=(this.wallK||0)+((this.wallTarget||0)-(this.wallK||0))*(1-Math.exp(-.018*Math.min(60,t-(this.wallAt||t))));
    this.wallAt=t;
    if(!melee && !rl && (wall>.01 || guard)){
      const lower=Math.max(wall,guard*.62);aimFrame=false;pitch-=lower*1.04;oz-=lower*.22;oy-=lower*.14;
    }
    // l'arme vient d'être sortie : elle monte de la hanche, les longues et les battes passent l'épaule. En visée, le geste est plus discret
    if (this.degT >= 0 && this.attackT < 0 && this.throwT < 0) {
      const k = (1 - ease(Math.min(1, this.degT / 0.2))) * (this.aiming ? 0.45 : 1);
      if (hold === "2h") { ox += 0.07 * k; oy -= 0.17 * k; oz -= 0.05 * k; pitch -= 0.75 * k; roll += 0.35 * k; }
      else if (hold === "bat") { ox += 0.05 * k; oy += 0.1 * k; oz -= 0.1 * k; pitch += 0.6 * k; }
      else { ox += 0.06 * k; oy -= 0.14 * k; oz -= 0.2 * k; pitch -= 0.8 * k; roll += 0.25 * k; }
    }
    // repère de l'arme (avant / haut / gauche)
    hGR.copy(hRight).applyAxisAngle(hUp, yaw); hGF.copy(hFwd).applyAxisAngle(hUp, yaw).applyAxisAngle(hGR, pitch).normalize();
    hGU.crossVectors(hGR, hGF).normalize(); hGR.crossVectors(hGF, hGU).normalize();
    const hg = this.overlay?.fn && this.gesture?.v.gun; // geste du mode Braquage (heistPose.js) : il place lui-même l'arme
    if (hg) { ox = hg[0]; oy = hg[1]; oz = hg[2]; pitch = hg[3]; yaw = hg[4]; roll = hg[5]; aimFrame = false; }
    if (aimFrame) {
      hAimU.copy(hUp).applyAxisAngle(hRight, ap); hAimF.copy(hFwd).applyAxisAngle(hRight, ap);
      hGrip.copy(hChest).addScaledVector(hRight, ox).addScaledVector(hAimU, oy).addScaledVector(hAimF, oz);
    } else hGrip.copy(hChest).addScaledVector(hRight, ox).addScaledVector(hUp, oy).addScaledVector(hFwd, oz);
    hGX.copy(hGR).negate();
    hM.makeBasis(hGX, hGU, hGF); hQg.setFromRotationMatrix(hM);
    if (roll) hQg.multiply(hQ2.setFromAxisAngle(hTmp.set(0, 0, 1), roll));
    this.root.updateWorldMatrix(true, false); // repère de la racine (les os lus ensuite mettent leur propre chaîne à jour)
    it.position.copy(this.root.worldToLocal(hTmp.copy(hGrip)));
    this.root.getWorldQuaternion(hQ).invert(); it.quaternion.copy(hQ).multiply(hQg);
    it.updateMatrixWorld(true);
    hM2.extractRotation(it.matrixWorld); hGX.setFromMatrixColumn(hM2, 0); hGU.setFromMatrixColumn(hM2, 1); hGF.setFromMatrixColumn(hM2, 2);
    if (rl || ud.enGeste) this.animateParts(it, rl);
    if (dual) { // arme gauche : reflet de la droite par rapport au buste
      hTmp.copy(hGrip).addScaledVector(hRight, -2 * ox).addScaledVector(hGF, -0.05 * recL); dual.position.copy(this.root.worldToLocal(hTmp));
      dual.quaternion.copy(it.quaternion); if (roll) dual.quaternion.multiply(hQ2.setFromAxisAngle(hTmp.set(0, 0, 1), -2 * roll));
      if (yaw) dual.quaternion.multiply(hQ2.setFromAxisAngle(hTmp.set(0, 1, 0), -2 * yaw)); if (recL) dual.quaternion.multiply(hQ2.setFromAxisAngle(hTmp.set(1, 0, 0), -0.16 * recL));
      dual.updateMatrixWorld(true); if (rl || dual.userData.enGeste) this.animateParts(dual, rl);
    }
    // main droite : sur la poignée (ou sur la culasse pendant le réarmement d'un sniper)
    const boltPhase = !!(rl && rl.mode === "single" && ud.bolt && (rl.k < 0.3 || rl.k > 0.7));
    if (boltPhase) ud.bolt.getWorldPosition(hPalm); else hPalm.copy(hGrip);
    if (melee || hold === "bat") { hF.copy(hGX).multiplyScalar(0.9).addScaledVector(hGU, -0.35).normalize(); hS.copy(hGF).negate(); }
    else { hF.copy(hGX).multiplyScalar(0.85).addScaledVector(hGF, 0.35).addScaledVector(hGU, -0.25).normalize(); hS.copy(hGU).multiplyScalar(-0.95).addScaledVector(hGF, -0.3).normalize(); }
    this.gripHand("Right", hPalm, hF, hS, melee || hold === "bat" ? CURL.handle : boltPhase ? CURL.hold : CURL.grip, true);
    // main gauche : garde-main (deux mains), manche (batte), en coupe sous le pistolet en visée
    let lPalm = null, curlL = CURL.fore;
    if (dual) { // main gauche sur la poignée de la seconde arme (elle ne lâche pas pendant le rechargement)
      hM2.extractRotation(dual.matrixWorld); hGX.setFromMatrixColumn(hM2, 0); hGU.setFromMatrixColumn(hM2, 1); hGF.setFromMatrixColumn(hM2, 2);
      hF.copy(hGX).multiplyScalar(-0.85).addScaledVector(hGF, 0.35).addScaledVector(hGU, -0.25).normalize(); hS.copy(hGU).multiplyScalar(-0.95).addScaledVector(hGF, -0.3).normalize();
      this.gripHand("Left", dual.getWorldPosition(gP), hF, hS, CURL.grip, false); if (this.handMag) tient(this, null); return;
    }
    if (hold === "2h" && ud.fore != null) { lPalm = it.localToWorld(gP.set(0, -0.04, ud.fore)); hF.copy(hGX).multiplyScalar(-0.75).addScaledVector(hGU, 0.6).normalize(); hS.copy(hGF).negate(); }
    else if (hold === "bat") { lPalm = it.localToWorld(gP.set(0, 0, -0.1)); hF.copy(hGX).multiplyScalar(-0.9).addScaledVector(hGU, -0.3).normalize(); hS.copy(hGF).negate(); curlL = CURL.handle; }
    else if (hold === "1h" && !melee && (hg ? hg[6] > 0 : this.aiming)) {
      lPalm = gP.copy(hGrip).addScaledVector(hGX, 0.035).addScaledVector(hGU, -0.045).addScaledVector(hGF, -0.005);
      hF.copy(hGX).multiplyScalar(-0.6).addScaledVector(hGU, 0.3).addScaledVector(hGF, 0.5).normalize(); hS.copy(hGU).multiplyScalar(-0.8).addScaledVector(hGF, -0.2).normalize(); curlL = CURL.cup; if (hg && hg[6] < 1) lPalm.lerp(b.LeftHand.getWorldPosition(hTmp), 1 - hg[6]);
    }
    // rechargement : trajet de la main gauche (chargeur, cartouches, roquette…)
    if (this.magCheck && this.inspectT>=0 && !dual && !rl) {
      const t=this.inspectT/2.6, k=ease(seg(t,.05,.33))*(1-ease(seg(t,.64,.92)));
      const to=ud.mag ? ud.mag.getWorldPosition(hTmp2) : it.localToWorld(hTmp2.set(0,-.062,.071));
      to.addScaledVector(hGU,-.037-.016*Math.sin(Math.PI*seg(t,.32,.57)));
      lPalm=(lPalm || gP.copy(hGrip).addScaledVector(hGX,.16).addScaledVector(hGU,-.22)).lerp(to,k);
      hF.copy(hGX).negate(); hS.copy(hGU).negate(); curlL=CURL.hold;
    }
    if (rl?.mode === "pump") { // la main ne lâche pas la pompe : elle la tire jusqu'au fond, puis la repousse
      tient(this, null); if (lPalm) lPalm.addScaledVector(hGF, -0.085 * (ud.pump ? ud.course || 0 : coursePompe(rl.k))); curlL = CURL.pompe;
    } else if (rl) {
      const pouch = trajet.poche.copy(hChest).addScaledVector(hRight, -0.06).addScaledVector(hUp, -0.5).addScaledVector(hFwd, 0.1);
      if (rl.mode === "shell") lPalm = navette(this, it, rl, pouch);
      else {
        if (lPalm) trajet.rest.copy(lPalm);
        else trajet.rest.copy(hGrip).addScaledVector(hGU, -0.12).addScaledVector(hGF, 0.05);
        it.localToWorld(trajet.poignee.set(0.03, 0.08, 0.05));
        lPalm = mainGauche(this, it, rl, trajet);
      }
      hF.copy(hGX).multiplyScalar(-0.6).addScaledVector(hGU, 0.5).normalize(); hS.copy(hGF).negate(); curlL = CURL.hold;
    } else if (this.handMag) tient(this, null);
    if (this.hostage && !rl && !melee) {
      lPalm=hv1.copy(hChest).addScaledVector(hFwd,.47).addScaledVector(hRight,-.18).addScaledVector(hUp,-.08);
      hF.copy(hRight); hS.copy(hUp); curlL=CURL.hold;
    }
    if(guard && !dual && !rl && b.Head && !this.hostage){
      const face=b.Head.getWorldPosition(hv1).addScaledVector(hFwd,.195).addScaledVector(hUp,.095);
      if(lPalm && lPalm!==face)lPalm.lerp(face,guard);else lPalm=face;
      hF.copy(hRight);hS.copy(hFwd);curlL=CURL.hold;
    }
    if (lPalm) this.gripHand("Left", lPalm, hF, hS, curlL, false);
  }

  /** Pièces mobiles de l'arme : culasse, pompe, chargeur, munition visible dans le canon. */
  animateParts(it, rl) {
    const ud = it.userData;
    if (!rl && !ud.enGeste) return;
    ud.enGeste = !!rl;
    if (ud.bolt) { const h = ud.bolt.userData.home, k = rl && rl.mode === "single" ? (rl.k < 0.3 ? ease(rl.k / 0.3) : rl.k > 0.7 ? 1 - ease((rl.k - 0.7) / 0.3) : 1) : 0; ud.bolt.position.set(h.x, h.y, h.z - 0.07 * k); }
    if (ud.pump) { const c = animePompe(it, rl); if (ud.bolt) { const h = ud.bolt.userData.home; ud.bolt.position.set(h.x, h.y, h.z - 0.052 * c); } }
    animePiece(it, rl, !!this.held2?.visible && (it === this.held || it === this.held2));
    if (ud.payload) ud.payload.visible = !(rl && rl.k < (TEMPS[rl.mode]?.fond ?? 0.7) && rl.mode !== "shell" && rl.mode !== "pump");
  }
  /** Place la main (paume au point "palm"), l'oriente (doigts F, index→auriculaire S) et referme les doigts. */
  gripHand(side, palm, F, S, curl, isRight) {
    const hand = this.bones[side + "Hand"]; if (!hand) return;
    const N = hN.crossVectors(isRight ? S : F, isRight ? F : S).normalize(); // normale de la paume (vers l'objet)
    hWrist.copy(palm).addScaledVector(F, -this.palmDist).addScaledVector(N, -0.028);
    this.armIK(side, hWrist, isRight, true);
    this.orientHand(side, F, S);
    this.curlFingers(side, curl, isRight, true); // (main et doigts déjà à jour : orientHand vient de les recalculer)
  }
  /** IK à deux os pour le bras : le poignet va sur "target", coude vers le bas et l'extérieur. */
  armIK(side, target, isRight, grip = false) {
    const b = this.bones, up = b[side + "Arm"], el = b[side + "ForeArm"], hand = b[side + "Hand"];
    if (!up || !el || !hand) return;
    const [L1, L2] = this.armLen;
    up.getWorldPosition(aS);
    aD.subVectors(target, aS); let d = aD.length(); d = Math.max(0.05, Math.min(d, (L1 + L2) * 0.999)); aD.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    aH.copy(hRight).multiplyScalar(isRight ? 0.55 : -0.55).addScaledVector(hUp, -0.85);
    aH.addScaledVector(aD, -aH.dot(aD)).normalize();
    if (this.poleK) { // emote : le coude change de côté en glissant, jamais d'une image à l'autre (repère du corps : hQ)
      const P = (this.poles ||= {})[side]; if (!P) this.poles[side] = aH.clone().applyQuaternion(aQ.copy(hQ).invert());
      else { P.applyQuaternion(hQ).lerp(aH, this.poleK).addScaledVector(aD, -P.dot(aD)); if (P.lengthSq() > 0.01) aH.copy(P.normalize()); P.copy(aH).applyQuaternion(aQ.copy(hQ).invert()); }
    }
    aE.copy(aS).addScaledVector(aD, a).addScaledVector(aH, h);
    rawAim(up, el, aT.subVectors(aE, aS).normalize(), grip);
    worldPos(fresh(el, up), aS); rawAim(el, hand, aT.subVectors(target, aS).normalize(), grip); // (bras tout juste mis à jour)
  }
  // ---------- Appuis des emotes (mains, pieds, bassin posés par IK ; w : 0 = pose libre, 1 = appui exact) ----------
  /** Main posée : la paume va au point P, doigts vers F, creux de la main tourné vers N (monde). */
  handTo(side, P, F, N, curl, w = 1) {
    const hand = this.bones?.[side + "Hand"], right = side === "Right"; if (!hand || !this.bones[side + "HandMiddle1"] || w <= 0) return;
    this.pivot.getWorldQuaternion(hQ); hRight.set(-1, 0, 0).applyQuaternion(hQ); hUp.set(0, 1, 0).applyQuaternion(hQ);
    hWrist.copy(P).addScaledVector(F, -this.palmDist).addScaledVector(N, -0.028); if (w < 1) hWrist.lerp(hand.getWorldPosition(hTmp), 1 - w);
    this.armIK(side, hWrist, right); hQ2.copy(hand.quaternion);
    this.orientHand(side, F, right ? hS.crossVectors(N, F) : hS.crossVectors(F, N)); if (w < 1) { hQ2.slerp(hand.quaternion, w); hand.quaternion.copy(hQ2); hand.updateMatrixWorld(true); }
    if (curl) this.shapeHand(side, curl, w);
  }
  /** Doigts en forme (poing, V, prise…), plus ou moins fermés selon k. */
  shapeHand(side, curl, k = 1) {
    const b = this.bones; if (!b[side + "HandMiddle1"]) return;
    if (this.model?.hands) { // mains sculptées : formes exactes, jamais emmêlées
      poseHand(this.model.hands, side, CURL_NAME.get(curl) || "rest", k); b[side + "Hand"].updateMatrixWorld(true); (this.fingersSet ||= {})[side] = ""; return;
    }
    b[side + "Hand"].updateWorldMatrix(true, true); this.handAxes(side);
    const list = this.emoteFingers?.b === b ? this.emoteFingers : (this.emoteFingers = { b });
    list[side] ||= FINGERS_T.flatMap(n => [1, 2, 3].map(j => [n, j - 1, b[side + "Hand" + n + j], b[side + "Hand" + n + (j + 1)] || b[side + "Hand" + n + j]?.children.find(c => c.isBone)]).filter(x => x[2]));
    hF.copy(oF0); hN.copy(oN); hS.crossVectors(hF, hN).normalize(); // axe de fermeture fixe : un poing se ferme au-delà de 90°
    for (const [n, j, bone, child] of list[side]) {
      if (curl === CURL.vee && j === 0 && (n === "Index" || n === "Middle")) {
        const spread = (side === "Right" ? 1 : -1) * (n === "Index" ? -.29 : .24);
        oQ1.setFromAxisAngle(hN, spread * k);
        worldQuat(bone, oQ2).premultiply(oQ1);
        worldQuat(bone.parent, oQ0).invert();
        bone.quaternion.copy(oQ0.multiply(oQ2)); bone.updateMatrixWorld(true);
      }
      const a = (curl[n][j] || 0) * k; if (!a) continue;
      if (n === "Thumb") { if (!child) continue; worldPos(bone, oA); worldPos(child, oB); oB.sub(oA).normalize(); if (curl.wrap && j) aT.copy(hS).negate(); else aT.crossVectors(oB, hN).normalize(); } else aT.copy(hS);
      oQ1.setFromAxisAngle(aT, a); worldQuat(bone, oQ2).premultiply(oQ1); worldQuat(bone.parent, oQ0).invert(); bone.quaternion.copy(oQ0.multiply(oQ2)); bone.updateMatrixWorld(true);
    }
    (this.fingersSet ||= {})[side] = ""; // l'arme reprendra ses doigts ensuite
  }
  /** Creux de la main (monde), lu sur les os. */
  palmAt(side, out) { this.handAxes(side); return out.copy(oA).addScaledVector(oF0, this.palmDist).addScaledVector(oN, 0.028); }
  /** Axes réels de la main : oA poignet, oF0 doigts, oN creux de la paume. */
  handAxes(side) { const b = this.bones; b[side + "HandIndex1"].getWorldPosition(oT); b[side + "HandPinky1"].getWorldPosition(oB); oS0.subVectors(oB, oT); b[side + "Hand"].getWorldPosition(oA); b[side + "HandMiddle1"].getWorldPosition(oB); oF0.subVectors(oB, oA).normalize(); oS0.addScaledVector(oF0, -oS0.dot(oF0)).normalize(); if (side === "Right") oN.crossVectors(oF0, oS0); else oN.crossVectors(oS0, oF0); }
  /** Repère (racine) d'un objet enfilé sur la main : +Y vers les doigts, +Z sur le dos de la main. */
  handFrame(side, pos, quat) { if (!this.bones?.[side + "HandMiddle1"]) return; this.handAxes(side); this.root.worldToLocal(pos.copy(oA)); oN.negate(); oM0.makeBasis(oT.crossVectors(oF0, oN), oF0, oN); quat.setFromRotationMatrix(oM0).premultiply(this.root.getWorldQuaternion(oQ0).invert()); }
  /** Hauteur de l'os du bassin au-dessus de ce sur quoi on s'assoit (selon le gabarit du skin). */
  seatH() {
    const M = this.model, b = this.bones; if (!M) return 0.105; if (M.seat) return M.seat;
    const B = modelBox(this, b.Hips), T = modelBox(this, b.RightUpLeg); let h = 0.07;
    if (!B.isEmpty()) h = Math.max(h, -B.min.y - 0.012); if (!T.isEmpty()) { T.getSize(oB); h = Math.max(h, 0.04 + Math.min(oB.x, oB.z) / 2); }
    return M.seat = Math.min(0.16, h);
  }
  /** Bassin (monde) amené au point P, face à l'avant ; le reste du corps suit. */
  sitAt(P, w = 1) {
    const b = this.bones; if (!b?.Hips) return;
    b.LeftUpLeg.getWorldPosition(oA); b.RightUpLeg.getWorldPosition(oB); oA.sub(oB).normalize(); this.pivot.getWorldQuaternion(oQ0); oB.set(1, 0, 0).applyQuaternion(oQ0); // l'animation d'attente a le bassin de travers : hanches remises d'équerre
    oQ1.setFromUnitVectors(oA, oB); oQ2.identity().slerp(oQ1, w); const Q = hQ2.copy(oQ2), spin = b.Spine.getWorldQuaternion(hQg);
    worldQuat(b.Hips, oQ1).premultiply(Q); worldQuat(b.Hips.parent, oQ0).invert(); b.Hips.quaternion.copy(oQ0.multiply(oQ1)); b.Hips.updateMatrixWorld(true);
    b.Spine.quaternion.copy(worldQuat(b.Hips, oQ0).invert().multiply(spin)); b.Hips.updateMatrixWorld(true);
    b.Hips.getWorldPosition(oA); oB.copy(P); this.root.worldToLocal(oA); this.root.worldToLocal(oB); this.pivot.position.addScaledVector(oB.sub(oA), w); this.pivot.updateMatrixWorld(true);
  }
  /** Plante du pied posée au point P (milieu de la semelle), pointe vers F, semelle selon U, genou vers H. */
  footTo(side, P, F, U, H, w = 1) {
    const b = this.bones, up = b?.[side + "UpLeg"], knee = b?.[side + "Leg"], foot = b?.[side + "Foot"]; if (!up || !knee || !foot || w <= 0) return;
    const [L1, L2] = this.legLen; ikT.copy(P).addScaledVector(F, -0.075).addScaledVector(U, SOLE); if (w < 1) ikT.lerp(foot.getWorldPosition(oA), 1 - w); // cheville
    up.getWorldPosition(ikHip); aD.subVectors(ikT, ikHip); const d = Math.min(aD.length(), (L1 + L2) * 0.999), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); aD.normalize();
    aH.copy(H).addScaledVector(aD, -H.dot(aD)).normalize(); aE.copy(ikHip).addScaledVector(aD, a).addScaledVector(aH, h); aT.copy(ikT);
    if (w < 1) aE.lerp(knee.getWorldPosition(oA), (1 - w) * 0.5);
    rawAim(up, knee, oB.subVectors(aE, ikHip).normalize()); knee.getWorldPosition(ikHip); rawAim(knee, foot, oB.subVectors(aT, ikHip).normalize());
    this.levelFoot(side, F, U, w);
  }
  // Les chaussures de tailor.js sont montées sur +Y (pointe) et +Z
  // (semelle). Orienter ces deux axes neutralise aussi le roulis du genou.
  lobbyFoot(side, forward, up, weight) {
    const foot = this.bones[side + "Foot"];
    if (!this.model?.tailoredFeet || !foot) return this.levelFoot(side, forward, up, weight);
    gA.crossVectors(up, forward).normalize();
    gB.copy(up).negate();
    gQ.setFromRotationMatrix(oM0.makeBasis(gA, forward, gB));
    foot.parent.getWorldQuaternion(hQ2).invert();
    foot.quaternion.slerp(gQ.premultiply(hQ2), weight);
    foot.updateMatrixWorld(true);
  }
  /** Pied à plat : cheville → pointe selon F, sans vriller la jambe. */
  levelFoot(side, F, U, w = 1) {
    const foot = this.bones[side + "Foot"], toe = this.bones[side + "ToeBase"]; if (!foot || !toe) return;
    hQ2.copy(foot.quaternion); foot.getWorldPosition(oA); toe.getWorldPosition(oB); oB.sub(oA).normalize(); const dn = -Math.min(0.95, (SOLE - 0.014) / FOOT_L);
    rawAim(foot, toe, aT.copy(F).multiplyScalar(Math.sqrt(1 - dn * dn)).addScaledVector(U, dn).normalize());
    if (w < 1) { hQ2.slerp(foot.quaternion, w); foot.quaternion.copy(hQ2); foot.updateMatrixWorld(true); }
  }
  soleAt(side, out, U) { const b = this.bones; b[side + "Foot"].getWorldPosition(oA); b[side + "ToeBase"].getWorldPosition(oB); oB.sub(oA); oB.addScaledVector(U, -oB.dot(U)).normalize(); return out.copy(oA).addScaledVector(U, -SOLE).addScaledVector(oB, 0.075); }
  /** Emotes debout : aucun pied sous le sol (les poses qui baissent le bassin l'y enfonçaient), semelles à plat au contact. */
  groundFeet() {
    const b = this.bones, U = groundU.set(0, 1, 0);
    for (const side of ["Right", "Left"]) {
      const foot = b[side + "Foot"], toe = b[side + "ToeBase"]; if (!foot || !toe) continue;
      this.root.worldToLocal(foot.getWorldPosition(gA)); this.root.worldToLocal(toe.getWorldPosition(gB)); if (Math.min(gA.y - SOLE, gB.y - 0.014) > 0.004) continue;
      gF.subVectors(gB, gA); gF.y = 0; if (gF.length() < 0.05) { this.root.worldToLocal(b[side + "Leg"].getWorldPosition(gH)); gF.subVectors(gA, gH); gF.y = 0; } gF.normalize(); this.root.getWorldQuaternion(gQ); gF.applyQuaternion(gQ);
      if (gA.y < SOLE) { // cheville remontée, genou plié davantage dans son plan
        gA.y = SOLE; b[side + "UpLeg"].getWorldPosition(gB); b[side + "Leg"].getWorldPosition(gH).sub(gB); this.root.localToWorld(gA); gH.addScaledVector(gC.copy(gF), 0.05);
        this.footTo(side, gA.addScaledVector(U, -SOLE).addScaledVector(gF, 0.075), gF, U, gH, 1);
      } else this.levelFoot(side, gF, U, 1);
    }
  }
  /** Mains posées par une emote : pose.hands = { R: { p, f, n, k, curl, at } } (at : "head" = repère de la tête, sinon personnage). */
  placeHands(hands) {
    this.poleK = this.overlay ? 1 - Math.exp(-20 * (this.frameDt || 0)) : 0;
    for (const s in hands) {
      const h = hands[s], at = h.at === "head" ? this.bones.Head : h.at === "chest" ? this.bones.Spine2 : this.root; if (!(h.k > 0)) continue; at.updateWorldMatrix(true, false);
      const e = at === this.root ? 1 : 1 / (at.getWorldScale(gB).x || 1); at.localToWorld(gA.set(h.p[0] * e, h.p[1] * e, h.p[2] * e)); at.getWorldQuaternion(gQ);
      gF.set(...h.f).normalize().applyQuaternion(gQ); gH.set(...h.n).applyQuaternion(gQ); gH.addScaledVector(gF, -gH.dot(gF)).normalize();
      this.handTo(s === "R" ? "Right" : "Left", gA, gF, gH, h.curl ? CURL[h.curl] : null, h.k);
    }
    this.poleK = 0;
  }
  /** Tourne la main pour que ses doigts pointent selon F et que l'axe index→auriculaire suive S. */
  orientHand(side, F, S) {
    const b = this.bones, hand = b[side + "Hand"], mid = b[side + "HandMiddle1"], idx = b[side + "HandIndex1"], pin = b[side + "HandPinky1"];
    if (!mid || !idx || !pin) return;
    hand.updateWorldMatrix(true, false); // chaîne du bras une fois ; les doigts lus juste après sont ses enfants
    worldPos(hand, oA); worldPos(fresh(mid, hand), oB); oF0.subVectors(oB, oA).normalize();
    worldPos(fresh(idx, hand), oA); worldPos(fresh(pin, hand), oB); oS0.subVectors(oB, oA); oS0.addScaledVector(oF0, -oS0.dot(oF0)).normalize();
    oS1.copy(S).addScaledVector(F, -S.dot(F)).normalize();
    oM0.makeBasis(oF0, oS0, oT.crossVectors(oF0, oS0)); oM1.makeBasis(F, oS1, oT2.crossVectors(F, oS1));
    oQ0.setFromRotationMatrix(oM0); oQ1.setFromRotationMatrix(oM1); oQ1.multiply(oQ0.invert());
    worldQuat(hand, oQ2).premultiply(oQ1);
    worldQuat(hand.parent, oQ0).invert(); hand.quaternion.copy(oQ0.multiply(oQ2)); hand.updateMatrixWorld(true);
  }
  /** Referme chaque phalange vers la paume. */
  curlFingers(side, curl, isRight, ready = false) {
    const fs = this.fingersSet ||= {};
    if (this.lod && fs[side] === this.weapon) return; // de loin : doigts posés une fois, pas recalculés
    fs[side] = this.lod ? this.weapon : "";
    if (this.model?.hands) { const n = CURL_NAME.get(curl); if (n) { poseHand(this.model.hands, side, n); this.bones[side + "Hand"].updateMatrixWorld(true); } return; }
    const b = this.bones, hand = b[side + "Hand"], mid = b[side + "HandMiddle1"], idx = b[side + "HandIndex1"], pin = b[side + "HandPinky1"];
    if (!mid || !idx || !pin) return;
    // main et doigts à jour une fois ; ensuite chaque phalange tournée remet sa branche à jour (updateMatrixWorld) :
    // toutes les matrices lues dans la boucle sont donc exactes, sans remonter la chaîne à chaque lecture
    if (!ready) hand.updateWorldMatrix(true, true);
    worldPos(hand, oA); worldPos(mid, oB); oF0.subVectors(oB, oA).normalize();
    worldPos(idx, oA); worldPos(pin, oB); oS0.subVectors(oB, oA).normalize();
    const N = isRight ? oN.crossVectors(oS0, oF0).normalize() : oN.crossVectors(oF0, oS0).normalize();
    // chaîne des phalanges préparée une fois par squelette (avant : noms d'os reconstruits et tableaux à chaque image)
    if (this.fingerBones !== b) { this.fingerBones = b; this.fingerChain = {}; }
    const chain = this.fingerChain[side] ||= FINGERS_T.flatMap(name => {
      const out = [];
      for (let j = 0; b[`${side}Hand${name}${j + 1}`]; j++) { const bone = b[`${side}Hand${name}${j + 1}`]; out.push({ name, j, bone, child: b[`${side}Hand${name}${j + 2}`] || bone.children.find(c => c.isBone) || null }); }
      return out;
    });
    for (let c = 0; c < chain.length; c++) {
      const { name, j, bone, child } = chain[c], angles = curl[name];
      if (!angles || j >= angles.length || !child) continue;
      {
        worldPos(bone, oA); worldPos(child, oB);
        const f = oT.subVectors(oB, oA); if (f.lengthSq() < 1e-12) continue; f.normalize();
        const axis = oT2.crossVectors(f, N); if (axis.lengthSq() < 1e-10) continue; axis.normalize();
        oQ1.setFromAxisAngle(axis, angles[j]);
        worldQuat(bone, oQ2).premultiply(oQ1);
        worldQuat(bone.parent, oQ0).invert(); bone.quaternion.copy(oQ0.multiply(oQ2)); bone.updateMatrixWorld(true);
      }
    }
  }
  /** Objet de soin dans la paume (bandage, kit). */
  /** Objet de soin dans la main pendant l'animation : bouteille orientée vers la bouche pour verser, bouchon, seringue, gilet. */
  holdHealItem() {
    const kind = this.healing, it = this.healItems[kind], P = this.healPoseCur, drink = DRINKS.has(kind), b = this.bones;
    if (!it) return;
    const side = kind === "kit" ? "Left" : "Right";
    this.placeInPalm(it, side);
    // la bouche (monde) : devant le visage, suit la tête renversée
    const head = b.Head; let mouthW = null;
    if (head) { head.getWorldScale(hv1); const s = hv1.x || 1; mouthW = head.localToWorld((this.mouthW ||= new THREE.Vector3()).set(0, 0.055 / s, 0.11 / s)); }
    if (drink && P && mouthW && P.tilt > 0.05) { // goulot qui pointe vers la bouche, de plus en plus quand on verse
      const k = Math.min(1, P.tilt / 2.3);
      it.updateMatrixWorld(true); it.getWorldPosition(hv1);
      hv3.subVectors(mouthW, hv1).normalize();
      it.getWorldQuaternion(hq1); hv2.set(0, 1, 0).applyQuaternion(hq1);
      hq2.setFromUnitVectors(hv2, hv3); hq3.identity().slerp(hq2, k); hq1.premultiply(hq3);
      this.root.getWorldQuaternion(hq2).invert(); it.quaternion.copy(hq2.multiply(hq1));
    }
    const pay = it.userData.payload;
    if (pay) pay.visible = !P || P.cap === 1;
    if (P && P.twistL > 0.02 && b.LeftHand && b.LeftForeArm) { // la main gauche dévisse : rotations du poignet par quarts de tour
      const ang = Math.sin(this.healT * 16) * 0.9 * P.twistL;
      b.LeftForeArm.getWorldPosition(hv1); b.LeftHand.getWorldPosition(hv2); hv3.subVectors(hv2, hv1).normalize();
      hq1.setFromAxisAngle(hv3, ang); b.LeftHand.getWorldQuaternion(hq2); hq2.premultiply(hq1); b.LeftHand.parent.getWorldQuaternion(hq3).invert(); b.LeftHand.quaternion.copy(hq3.multiply(hq2)); b.LeftHand.updateMatrixWorld(true);
      if (pay) pay.rotation.y = this.healT * 16 * P.twistL;
    } else if (pay) pay.rotation.y = 0;
    // bouchon : dans la main gauche (2) ou entre les dents (3)
    if (pay && P && (P.cap === 2 || P.cap === 3)) {
      const c = this.capMesh ||= (() => { const m = pay.clone(); this.root.add(m); return m; })();
      if (c.userData.src !== kind) { c.geometry = pay.geometry; c.material = pay.material; c.userData.src = kind; }
      c.visible = true;
      this.root.updateWorldMatrix(true, false); this.root.getWorldQuaternion(hq3).invert();
      if (P.cap === 2) { // dans les doigts gauches : garde l'axe de la bouteille (comme au moment où il vient d'être dévissé), ouverture vers le bas
        this.placeInPalm(c, "Left");
        it.updateMatrixWorld(true); it.getWorldQuaternion(hq1); hq1.multiply(pay.quaternion);
        c.quaternion.copy(hq3).multiply(hq1);
      } else if (mouthW && head) { // entre les dents : couché, le dessus vers l'avant du visage, l'ouverture contre la bouche
        head.getWorldQuaternion(hq1); hv3.set(0, 0, 1).applyQuaternion(hq1).normalize();
        hq2.setFromUnitVectors(hv1.set(0, 1, 0), hv3);
        c.quaternion.copy(hq3).multiply(hq2);
        c.position.copy(this.root.worldToLocal(hv2.copy(mouthW).addScaledVector(hv3, 0.012)));
      }
    } else if (this.capMesh) {
      if (this.capMesh.visible && P && P.cap === 0 && this.capPris && !this.capJete) { this.capJete = true; this.root.getWorldQuaternion(hq1); jette(this.capMesh, (this.capPris === 3 ? hv1.set(0.25, 0.9, 2.3) : hv1.set(1.3, 1.2, 0.5)).applyQuaternion(hq1), 14, "liege"); } // bouchon jeté, ou recraché
      this.capMesh.visible = false;
    }
    this.capPris = P && P.cap >= 2 ? P.cap : 0;
    // seringue du kit (main droite)
    if (kind === "kit") { const sy = this.syringe ||= (() => { const m = makeItem("syringe"); this.root.add(m); return m; })(); sy.visible = !!P?.syr; if (sy.visible) this.placeInPalm(sy, "Right"); }
    else if (this.syringe) this.syringe.visible = false;
    // gilet : une fois passé par-dessus la tête, il est porté (avant même la confirmation du serveur)
    if (kind === "vest") { const worn = !!P?.worn; it.visible = !worn; if (worn && !this.vestOn) { this.setVest(true); this.vestFromAnim = true; } }
    // niveau du liquide : baisse pendant qu'on boit, plein pour la bouteille suivante
    const liq = it.userData.liquid;
    if (liq) liq.userData.level = drink && P ? reste(kind, this.healT / (this.healDuration || WDEF[kind]?.heal?.time || 2)) : 1;
    // liquide qui coule du goulot vers la bouche
    if (drink && P && P.pour > 0.05 && mouthW && NECK[kind]) { it.updateMatrixWorld(true); const jet = this.pour ||= { from: new THREE.Vector3(), to: mouthW, sloppy: kind === "alcohol", color: POUR_COL[kind] }; it.localToWorld(jet.from.set(...NECK[kind])); jet.k = P.pour; }
    else this.pour = null;
  }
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
    this.root.updateWorldMatrix(true, false);
    item.position.copy(this.root.worldToLocal(oT));
    this.root.getWorldQuaternion(oQ0).invert(); item.quaternion.copy(oQ0).multiply(oQ1);
  }

  dispose() { releaseSkinTextures(this.pattern); this.pattern = null; this.cancelEmote(); this.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton?.dispose(); }); // texture des os (une par personnage : fuite avant)
    this.coolBarrel();this.tipGeo?.dispose();this.tipMat?.dispose();
    if (this.model) { for (const m of this.model.meshes) if (!m.geometry.userData.shared) m.geometry.dispose(); for (const m of this.model.materials) m.dispose(); rendModele(this.model); } this.root.removeFromParent(); this.mixer?.stopAllAction(); for (const m of this.materials || []) m.dispose(); if (this.one) this.one.mat.dispose(); this.stopReloadPose();
    // Les matériaux de liquide sont propres à chaque flacon. Les géométries et revêtements sont partagés.
    for (const it of [...this.itemCache.values(), ...Object.values(this.healItems)]) {
      it.removeFromParent(); it.userData.liquid?.material.dispose();
    }
    this.capMesh?.removeFromParent(); this.syringe?.removeFromParent();
    this.held = this.held2 = this.capMesh = this.syringe = null;
    this.healItems = {}; this.itemCache.clear();
    // Les formes du casier sont partagées ; seule la barre est individuelle.
    this.bag?.userData.fini?.();
    for (const a of [...(this.accessories || []), this.bag, this.tete, this.pullBar, this.vest, this.jetpack, this.skateBoard]) { if (!a) continue; a.removeFromParent(); a.traverse(o => { if(!o.geometry?.userData.shared)o.geometry?.dispose(); if (o.material && !o.material.userData?.shared) o.material.dispose?.(); }); }
    if (this.starFx) { const F = this.starFx; for (const e of F.eyes) e.removeFromParent(); F.sky.removeFromParent(); F.geo.dispose(); F.mat.dispose(); F.tailG.dispose(); F.tailM.dispose(); this.starFx = null; }
    this.accessories = []; this.bag = null; this.pullBar = null; this.danceProps?.forEach?.(o => o.removeFromParent?.()); }
}

/** Petite illustration SVG pour les cartes de skin. */
/** Silhouette du skin pour la grille (remplie avec le motif du skin). */
let artSeq = 0;
export function skinArt(id) {
  // identifiant unique : un motif défini dans un onglet caché ne s'afficherait pas ailleurs
  const sk = SKIN_BY_ID[baseSkinId(id)] || SKIN_BY_ID.default, sw = skinSwatch(sk), pid = "sk_" + sk.id + "_" + (++artSeq);
  const fill = sw ? `url(#${pid})` : "#8b8f7c";
  return `<svg viewBox="0 0 60 120">${sw ? `<defs><pattern id="${pid}" patternUnits="userSpaceOnUse" width="60" height="60"><image href="${sw}" width="60" height="60"/></pattern></defs>` : ""}
  <g fill="${fill}" stroke="rgba(0,0,0,0.35)" stroke-width="1"><circle cx="30" cy="14" r="10"/><rect x="18" y="27" width="24" height="42" rx="8"/>
  <rect x="8" y="29" width="9" height="36" rx="4.5"/><rect x="43" y="29" width="9" height="36" rx="4.5"/>
  <rect x="19" y="68" width="10" height="46" rx="5"/><rect x="31" y="68" width="10" height="46" rx="5"/></g></svg>`;
}

// ---------- Gilet pare-balles et jetpack (fixés au buste par updateAccessories) ----------
/** Pièces fusionnées par matière et partagées entre tous les personnages (rendues cachées). */
const packed = (key, build) => { const g = cachedAccessory(key) || cacheAccessory(key, build()); g.visible = false; return g; };
function buildVest() { return packed("gilet", () => {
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
  return g;
}); }
function buildJetpack() { return packed("jetpack", () => {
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
  return g;
}); }

// Stéroïdes : les os gonflés sont réappliqués après chaque mise à jour de l'animation (qui les remettrait à zéro)
{ const up = Character.prototype.update; Character.prototype.update = function (dt, speed) { const r = up.call(this, dt, speed); if (this.roidOn) this.applyRoid(); return r; }; }

/** Planche de skate (plateau à relevés, grip noir, dessous coloré, trucks, roues) : axe long vers l'avant (z). */
const SKATE_MATS = {};
function buildSkate() { return packed("skate", () => {
  const M = SKATE_MATS; M.grip ||= new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.95 }); M.deck ||= new THREE.MeshStandardMaterial({ color: 0xd8562a, roughness: 0.6 });
  M.truck ||= new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.85, roughness: 0.3 }); M.wheel ||= new THREE.MeshStandardMaterial({ color: 0xf2ecd8, roughness: 0.5 });
  const g = new THREE.Group(), add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(0.21, 0.012, 0.56), M.grip, 0, 0.121, 0); add(new THREE.BoxGeometry(0.21, 0.02, 0.56), M.deck, 0, 0.105, 0);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.21, 0.02, 0.15), M.deck, 0, 0.125, s * 0.34, -s * 0.38); add(new THREE.BoxGeometry(0.21, 0.01, 0.15), M.grip, 0, 0.138, s * 0.34, -s * 0.38); } // relevés
  for (const z of [-0.2, 0.2]) { add(new THREE.BoxGeometry(0.16, 0.04, 0.05), M.truck, 0, 0.07, z); for (const x of [-0.085, 0.085]) { const w = add(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 12), M.wheel, x, 0.032, z); w.rotation.z = Math.PI / 2; } }
  return g;
}); }
