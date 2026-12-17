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
import { SKINS, SKIN_BY_ID, skinTextures, skinSwatch, buildAccessory, buildModel, buildBackpack, baseSkinId, skinStyleOf } from "./skins.js";
export { SKINS, skinSwatch };
let liteTextures = false; // mode performance : textures de skins plus petites
export function setLiteSkins(on) { liteTextures = !!on; }

export const EMOTES = [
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
  { id: "shootingstars", label: "Shooting Stars", icon: "🌠", dur: 600, music: true, quest: true, shop: true, weekly: true, loop: true },
  { id: "fukjerk", label: "FUKJERK", icon: "🍑", dur: 22.8, music: true, quest: true, shop: true, weekly: true },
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
EMOTE_DUR.shiver = EMOTE_DUR.sleep = 1e6; // poses des passants (pas dans la roue)
const MOVING = new Set(["walk", "run", "sprint", "jump", "fall", "climb", "crouchwalk", "slide"]);

// Directions dans l'espace du personnage : il regarde vers +Z, sa droite est -X.
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const smooth = t => t * t * (3 - 2 * t);

function emotePose(id, t) {
  const s = Math.sin, c = Math.cos, D = EMOTE_DUR[id] || 2, inn = smooth(Math.min(1, t / 0.3)), out = smooth(Math.min(1, Math.max(0, D - t) / 0.35)), env = inn * out;
  const mix = (a, b, k) => a.clone().lerp(b, k).normalize(); // passe d'une position à l'autre (élan, puis retour au repos)
  const RR = V(-0.22, -0.95, 0.15), RF = V(-0.05, -0.85, 0.5), LR = V(0.22, -0.95, 0.15), LF = V(0.05, -0.85, 0.5);
  switch (id) {
    case "wave": { // le bras monte, la main s'agite du poignet, la tête penche, l'autre main sur la hanche
      const w = s(t * 10) * 0.45;
      return { arms: { R: [mix(RR, V(-0.6, 0.75, 0.2), env), mix(RF, V(-0.1 + w, 1, 0.25), env)], L: [mix(LR, V(0.55, -0.75, -0.1), env), mix(LF, V(-0.55, 0.1, 0.35), env)] },
        head: [0.08 * env, -0.25 * env + 0.05 * s(t * 5)], spine: [-0.04 * env, -0.15 * env], sway: 0.05 * s(t * 5) * env }; }
    case "salute": { // main qui claque au front, torse bombé, regard droit, puis bras qui redescend sec
      const snap = smooth(Math.min(1, t / 0.18)) * out;
      return { arms: { R: [mix(RR, V(-0.85, 0.1, 0.5), snap), mix(RF, V(0.75, 0.55, 0.25), snap)], L: [mix(LR, V(0.15, -1, 0), snap), mix(LF, V(0.05, -1, 0.1), snap)] },
        head: [0.12 * snap, 0], spine: [-0.12 * snap, 0] }; }
    case "clap": { // les mains se rejoignent, le corps rebondit, la tête accompagne chaque claque
      const k = 0.5 + 0.5 * s(t * 14);
      return { arms: { R: [mix(RR, V(-0.3, -0.3, 0.9), env), mix(RF, V(0.35 + 0.5 * k, 0.3, 0.8), env)], L: [mix(LR, V(0.3, -0.3, 0.9), env), mix(LF, V(-0.35 - 0.5 * k, 0.3, 0.8), env)] },
        head: [(-0.08 + 0.1 * k) * env, 0.08 * s(t * 3) * env], spine: [0.06 * k * env, 0], bob: 0.03 * k * env }; }
    case "shrug": { // bras ouverts paumes vers le ciel, tête qui penche, petit recul
      return { arms: { R: [mix(RR, V(-0.4, -0.85, 0.2), env), mix(RF, V(-0.8, 0.2, 0.6), env)], L: [mix(LR, V(0.4, -0.85, 0.2), env), mix(LF, V(0.8, 0.2, 0.6), env)] },
        head: [0.1 * env, 0], spine: [-0.08 * env, 0], roll: 0.18 * env, bob: 0.03 * env }; }
    case "victory": { // poings levés qui pompent, petits sauts, tête renversée
      const p = s(t * 8);
      return { arms: { R: [mix(RR, V(-0.5, 0.9, 0.1), env), mix(RF, V(-0.3, 1, 0.15 * p), env)], L: [mix(LR, V(0.5, 0.9, 0.1), env), mix(LF, V(0.3, 1, -0.15 * p), env)] },
        head: [(0.35 + 0.1 * p) * env, 0], spine: [-0.15 * env, 0], bob: 0.08 * Math.abs(p) * env }; }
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
        head: [(0.45 - 0.6 * Math.min(1, t / 1.2)) * env + sh * 3, 0.15 * s(t * 2)], spine: [(0.15 + 0.35 * Math.min(1, t / 1.2)) * env, 0.1 * s(t * 2)], pitch: 0.12 * env, bob: Math.abs(sh) * env, sway: 0.05 * s(t * 3) }; }
    case "takel": { // L sur le front, puis les jambes qui sautillent en ciseaux
      const hop = s(t * 9), on = env;
      return { arms: { R: [mix(RR, V(-0.45, 0.45, 0.75), on), mix(RF, V(0.55, 0.75, 0.3), on)], L: [mix(LR, V(0.5, -0.5, 0.5), on), mix(LF, V(0.3, 0.2 * hop, 0.9), on)] },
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
    case "sit": { // s'assoit en tailleur, s'appuie sur ses mains, regarde autour de lui
      const on = smooth(Math.min(1, t / 0.6)) * out;
      return { drop: 0.6 * on, pitch: -0.12 * on, legs: { R: [V(-0.5, -0.3, 0.8), V(0.6, -0.4, 0.6)], L: [V(0.5, -0.3, 0.8), V(-0.6, -0.4, 0.6)] },
        arms: { R: [V(-0.35, -0.85, -0.3), V(-0.1, -0.9, -0.3)], L: [V(0.35, -0.85, -0.3), V(0.1, -0.9, -0.3)] }, head: [0.05 + 0.08 * s(t * 0.9), 0.45 * s(t * 0.6)], spine: [-0.08 + 0.03 * s(t * 1.6), 0.1 * s(t * 0.6)] }; }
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
      return side ? { arms: { R: [V(-0.6, -0.4, 0.7), V(0.7, 0.2, 0.7)], L: [V(0.6, -0.5, 0.6), V(-0.7, 0.1, 0.7)] }, spine: [0.1, 0.45 * env], head: [0, -0.5 * env], bob: 0.02 * k }
        : { arms: { R: [mix(RR, V(-1, 0.15, 0.1), env), mix(RF, V(-0.15 - 0.2 * k, 1, 0.2), env)], L: [mix(LR, V(1, 0.15, 0.1), env), mix(LF, V(0.15 + 0.2 * k, 1, 0.2), env)] }, head: [0.15 * env, 0.1 * s(t * 3)], spine: [-0.12 * env, 0], bob: 0.02 * k }; }
    case "spin": return { arms: { R: [V(-1, 0.15, 0), V(-1, 0.2, 0)], L: [V(1, 0.15, 0), V(1, 0.2, 0)] }, head: [0.25, 0], spin: t * 13 * Math.min(1, t * 2) * Math.max(0, 1 - Math.max(0, t - 1.9) * 2) };
    case "bow": { // révérence : main sur le cœur, l'autre bras ouvert sur le côté, tête baissée
      const k = Math.min(1, t * 2) * Math.max(0, Math.min(1, (2.4 - t) * 2));
      return { arms: { R: [mix(RR, V(-0.2, -0.6, 0.75), k), mix(RF, V(0.75, 0.25, 0.6), k)], L: [mix(LR, V(0.8, -0.4, -0.3), k), mix(LF, V(0.9, -0.2, -0.3), k)] }, pitch: 0.7 * smooth(k), head: [-0.35 * k, 0] }; }
    case "facepalm": { // main sur le visage, tête qui tombe puis qui secoue lentement
      return { arms: { R: [mix(RR, V(-0.35, -0.1, 0.9), env), mix(RF, V(0.55, 0.8, 0.2), env)], L: [mix(LR, V(0.5, -0.8, 0.2), env), mix(LF, V(-0.3, -0.3, 0.9), env)] },
        head: [-0.35 * env, 0.25 * s(t * 3) * env], spine: [0.2 * env, 0], pitch: 0.1 * env, sway: 0.06 * s(t * 3) }; }
    case "guitar": { const st = s(t * 15), hb = Math.abs(s(t * 8)); return { arms: { L: [V(0.75, -0.15, 0.6), V(0.25, 0.25, 1)], R: [V(-0.35, -0.65, 0.65), V(0.35 + 0.25 * st, -0.35, 0.8)] },
      legs: { R: [V(-0.3, -1, 0.1), V(0, -1, -0.1)], L: [V(0.3, -1, 0.1), V(0, -1, -0.1)] }, head: [-0.35 * hb + 0.1, 0.15 * s(t * 2)], spine: [0.15 * hb, 0.1 * s(t * 2)], bob: 0.04 * hb, pitch: 0.1 + 0.08 * Math.abs(s(t * 4)), sway: 0.2 * s(t * 2) }; }
    case "pushups": { const k = 0.5 + 0.5 * s(t * 4.5), on = Math.min(1, t * 2.5); return { pitch: 1.32 * on, drop: (0.5 + 0.12 * k) * on, head: [0.6 * on, 0],
      arms: { R: [V(-0.25, -0.3 + 0.25 * k, 0.9), V(-0.05, -0.15, 1)], L: [V(0.25, -0.3 + 0.25 * k, 0.9), V(0.05, -0.15, 1)] }, legs: { R: [V(-0.08, -1, 0.05), V(0, -1, 0)], L: [V(0.08, -1, 0.05), V(0, -1, 0)] } }; }
    case "meditate": { const on = Math.min(1, t * 2), br = s(t * 1.6); return { drop: 0.52 * on, bob: 0.08 * br * on, head: [(-0.15 + 0.05 * br) * on, 0], spine: [-0.04 * br * on, 0],
      legs: { R: [V(-0.75, -0.15, 0.65), V(0.85, -0.25, 0.2)], L: [V(0.75, -0.15, 0.65), V(-0.85, -0.25, 0.2)] },
      arms: { R: [V(-0.35, -0.85, 0.35), V(-0.4, -0.2, 0.9)], L: [V(0.35, -0.85, 0.35), V(0.4, -0.2, 0.9)] } }; }
    case "dj": { // une main sur le casque, l'autre qui scratche, tête qui hoche
      const sc = s(t * 9), nod = Math.abs(s(t * 7.6));
      return { arms: { R: [V(-0.4, 0.35, 0.6), V(0.6, 0.8, 0.1)], L: [V(0.3, -0.45, 0.85), V(-0.1 + 0.35 * sc, -0.1, 0.95)] }, head: [-0.25 * nod, 0.25], spine: [0.15 * nod, 0.15], bob: 0.04 * nod, sway: 0.1 * s(t * 3.8) }; }
    case "chicken": { // bras en ailes qui battent, tête qui picore, genoux qui plient
      const f = s(t * 10), p = Math.max(0, s(t * 5));
      return { arms: { R: [V(-0.7, -0.2 + 0.4 * f, 0.1), V(0.5, 0.2, 0.6)], L: [V(0.7, -0.2 + 0.4 * f, 0.1), V(-0.5, 0.2, 0.6)] }, legs: { R: [V(-0.25, -0.9, 0.3 * p), V(0, -1, -0.3 * p)], L: [V(0.25, -0.9, 0.3 * (1 - p)), V(0, -1, -0.3 * (1 - p))] },
        head: [-0.35 * p, 0], spine: [0.25 * p, 0], bob: 0.05 * Math.abs(f), drop: 0.08 }; }
    case "zombie": { // bras tendus devant, tête penchée, démarche raide qui tangue
      const w = s(t * 3);
      return { arms: { R: [V(-0.15, 0.05, 1), V(-0.1, 0, 1)], L: [V(0.15, 0.1, 1), V(0.1, 0.05, 1)] }, legs: { R: [V(-0.12, -1, 0.25 * w), V(0, -1, 0)], L: [V(0.12, -1, -0.25 * w), V(0, -1, 0)] },
        head: [-0.2, 0.4 + 0.1 * w], spine: [0.15, 0.1 * w], roll: 0.15 * w, sway: 0.15 * w }; }
    case "boxe": { // garde haute, enchaînement jab-direct, petits sautillements
      const ph = (t * 3) % 2, jab = Math.max(0, s(t * 3 * Math.PI) * (ph < 1 ? 1 : 0)), cross = Math.max(0, s(t * 3 * Math.PI) * (ph >= 1 ? 1 : 0)), hop = Math.abs(s(t * 9));
      return { arms: { L: [mix(V(0.35, -0.45, 0.6), V(0.1, 0.15, 1), jab), mix(V(-0.3, 0.75, 0.55), V(-0.05, 0.15, 1), jab)], R: [mix(V(-0.35, -0.45, 0.6), V(-0.1, 0.15, 1), cross), mix(V(0.3, 0.75, 0.55), V(0.05, 0.15, 1), cross)] },
        head: [-0.15, 0.1 * (jab - cross)], spine: [0.15, 0.35 * cross - 0.3 * jab], bob: 0.04 * hop }; }
    case "selfie": { // téléphone tendu au-dessus, pose, tête penchée, signe V
      const k = env;
      return { arms: { R: [mix(RR, V(-0.25, 0.55, 0.8), k), mix(RF, V(-0.1, 0.6, 0.8), k)], L: [mix(LR, V(0.45, -0.1, 0.6), k), mix(LF, V(-0.2, 0.9, 0.3), k)] }, head: [0.3 * k, -0.3 * k], spine: [-0.08 * k, -0.15 * k], roll: 0.1 * k }; }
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
const JUMP_POSE = { legs: { R: [V(-0.1, -0.55, 0.8), V(0, -1, -0.45)], L: [V(0.1, -0.85, 0.35), V(0, -1, -0.6)] }, arms: { R: [V(-0.55, -0.35, 0.5)], L: [V(0.55, -0.1, 0.4)] } };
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
function _unusedRagdollPose(t, energy, seed) {
  const f = (o) => Math.sin(t * (9 + seed * 3) + o) * energy;
  return {
    arms: { R: [V(-0.9, 0.2 + f(0), 0.3 + f(1)), V(-0.6, 0.4 + f(2), 0.4)], L: [V(0.9, 0.1 + f(3), 0.2 - f(1)), V(0.6, 0.5 - f(2), 0.3)] },
    legs: { R: [V(-0.35, -0.9, 0.15 + f(4)), V(-0.1, -1, -0.2 + f(5) * 0.5)], L: [V(0.4, -0.9, -0.1 - f(4)), V(0.1, -1, 0.1 - f(5) * 0.5)] },
  };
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
function healPose(t, kind) {
  const keys = HEAL_ANIMS[kind]; if (!keys) return null;
  const T = (WDEF[kind]?.heal?.time) || 2;
  return sample(keys, Math.min(1, t / T));
}

export { makeItem };
const NECK = { shield_small: [0, 0.1, 0], shield_big: [0, 0.115, 0], alcohol: [0, 0.18, 0], coffee: [0, 0.05, 0] };
const POUR_COL = { shield_small: 0x4fb6ff, shield_big: 0x4fb6ff, alcohol: 0xc8862a, coffee: 0x3a2214 };
const hv1 = new THREE.Vector3(), hv2 = new THREE.Vector3(), hv3 = new THREE.Vector3(), hq1 = new THREE.Quaternion(), hq2 = new THREE.Quaternion(), hq3 = new THREE.Quaternion();
const DRINKS = new Set(["shield_small", "shield_big", "alcohol", "apple", "coffee"]);

/** Texture partagée de lignes de circuit pour la variante Néon (sert de carte d'émission). */
let NEON_TEX = null, NEON_EDGE = null;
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
    if (!LOCO && this.actions.Walk && this.actions.Run && this.bones.RightFoot) LOCO = measureLoco(this);
    for (const n of ["Walk", "Run"]) if (this.actions[n]) this.actions[n].timeScale = 0; // temps piloté par la vraie vitesse (plus de pieds qui glissent)
    this.locoPhase = Math.random();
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
    const s = SKIN_BY_ID[baseSkinId(id)] || SKIN_BY_ID.default; this.skin = skinStyleOf(id) ? s.id + "~" + skinStyleOf(id) : s.id; const style = skinStyleOf(id);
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
    // style de la variante : Ombre (sombre), Néon (les couleurs brillent), Or (métal doré)
    const GOLD = new THREE.Color("#ffc840");
    for (const m of this.flashMats || []) {
      const r = m.userData.rest, base = m.userData.styleBase ??= { color: r.color.clone(), emissive: r.emissive.clone(), metal: m.metalness, rough: m.roughness, ei: m.emissiveIntensity, emap: m.emissiveMap };
      r.color.copy(base.color); r.emissive.copy(base.emissive); m.metalness = base.metal; m.roughness = base.rough; m.emissiveIntensity = base.ei;
      const emap = style === "neon" ? neonLines(!!this.model) : base.emap; if (m.emissiveMap !== emap) { m.emissiveMap = emap; m.needsUpdate = true; }
      if (style === "ombre") { r.color.multiplyScalar(0.3); m.roughness = 0.95; }
      else if (style === "neon") { // couleur vive propre au skin (avant : les skins texturés devenaient tout blancs)
        const hsl = base.color.getHSL({}), hue = hsl.s > 0.25 ? hsl.h : ([...s.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 360) / 360;
        // corps presque noir et lignes lumineuses en deux teintes (la teinte du skin et sa complémentaire)
        const k = (this.flashMats.indexOf(m) % 3 === 2) ? 0.5 : 0, l = base.color.getHSL({}).l;
        r.color.setHSL(hue, 0.35, 0.03 + l * 0.06); r.emissive.setHSL((hue + k) % 1, 1, 0.55); m.emissiveIntensity = this.model ? 1.6 : 2.2; m.roughness = 0.25; m.metalness = 0.4; }
      else if (style === "or") { r.color.lerp(GOLD, 0.75); m.metalness = 0.9; m.roughness = 0.25; }
      m.color.copy(r.color); m.emissive.copy(r.emissive);
    }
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
  playEmote(id) {
    if (!EMOTE_DUR[id]) return; this.overlay = { id, t: 0 }; this.state = "emote";
    if (id === "pullups") { // barre de traction qui apparaît au-dessus de la tête
      if (!this.pullBar) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.8, roughness: 0.3 });
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 10), m); bar.rotation.z = Math.PI / 2; bar.position.y = 2.25; g.add(bar);
        for (const x of [-0.55, 0.55]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.25, 8), m); post.position.set(x, 1.125, 0); g.add(post); }
        g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.pullBar = g; this.root.add(g); }
      this.pullBar.visible = true;
    }
    if (id === "shootingstars") this.buildStarFx();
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
  cancelEmote() { this.overlay = null; if (this.state === "emote") this.state = "idle"; if (this.pullBar) this.pullBar.visible = false; }
  get emoting() { return !!this.overlay; }
  punch() { this.punchT = 0; this.punchSide = -this.punchSide; }
  recoil() { this.recoilT = 0; if (WDEF[this.weapon]?.anim === "raise") this.raiseT = 0; }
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
  setWeapon(kind, mods = [], coatSpec = this.coatSpec) {
    this.weapon = kind || "fists"; this.weaponMods = mods || []; this.coatSpec = coatSpec || null;
    // "all:or;pistol:neon" → revêtement de la catégorie de l'arme, sinon celui par défaut
    const map = Object.fromEntries(String(coatSpec || "").split(";").filter(Boolean).map(x => x.includes(":") ? x.split(":") : ["all", x]));
    this.coat = map[WDEF[this.weapon]?.cat] || map.all || null; if (this.coat === "none") this.coat = null;
    const key = this.weapon + "|" + this.weaponMods.join(",") + "|" + (this.coat || "");
    if (key !== this.heldKey) {
      this.heldKey = key;
      if (this.held) this.held.removeFromParent();
      const D = WDEF[this.weapon];
      let it = null;
      if (D && D.hold && D.hold !== "none" && D.hold !== "heal") {
        it = this.itemCache.get(key);
        if (!it) { it = makeItem(this.weapon, this.weaponMods, D.cat === "heal" || D.arch === "throw" ? null : this.coat); this.itemCache.set(key, it); }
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
    if (!kind) { this.pour = null; if (this.capMesh) this.capMesh.visible = false; if (this.syringe) this.syringe.visible = false; if (this.vestFromAnim) { this.vestFromAnim = false; setTimeout(() => { if (!this.vestConfirmed) this.setVest(false); }, 600); } }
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
  /** Peek : -1 (gauche) … 1 (droite) ; le buste s'incline, la tête dépasse. */
  setPeek(k) { this.peekT = k; }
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
    if (this.starFx) this.updateStarFx(dt);
    const ease = (w, on, k) => w + ((on ? 1 : 0) - w) * Math.min(1, dt * k);
    this.overlayW = ease(this.overlayW, this.overlay, 10);
    const inAir = this.state === "jump" || this.state === "fall";
    this.airW = ease(this.airW, inAir, 8); this.airT += dt;
    this.crouchW = ease(this.crouchW, this.state === "crouch" || this.state === "crouchwalk", 12);
    this.proneW = ease(this.proneW || 0, this.state === "prone" || this.state === "pronemove", 7);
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
    this.pivot.position.z = (pose?.thrust || 0) * this.overlayW; // coups de bassin (emotes)
    this.pivot.rotation.set(this.lean * (1 - this.slideW) + 0.22 * this.crouchW - 0.45 * this.slideW - 0.3 * flinch + landDip * 0.8 + (pose?.pitch || 0) * this.overlayW,
      ((pose?.sway || 0) + (pose?.spin || 0)) * this.overlayW, this.roll + flinch * this.flinchDir * 0.25 + (pose?.roll || 0) * this.overlayW, "YXZ");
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
    } else this.pivot.position.z = 0;
    if (this.downW > 0.01) { // à terre (coup de poêle, coussin) : allongé sur le dos, plus difficile à viser
      this.pivot.position.y = lerp(this.pivot.position.y, 0.3, this.downW);
      this.pivot.rotation.x = lerp(this.pivot.rotation.x, -1.42, this.downW);
    }
    if (this.stunned) this.pivot.rotation.z += Math.sin(performance.now() * 0.045) * 0.035;
    this.peek = (this.peek || 0) + ((this.peekT || 0) - (this.peek || 0)) * Math.min(1, dt * 14);
    if (Math.abs(this.peek) > 0.01) this.pivot.rotation.z += this.peek * 0.32;
    if (this.state === "idle" && !this.overlay && !this.healing) { const ws = Math.sin((this.idleT || 0) * 0.45); this.pivot.rotation.z += ws * 0.012; this.pivot.position.x = ws * 0.012; } else this.pivot.position.x = 0; // transfert de poids d'une jambe à l'autre
    // gestes de combat : le buste accompagne (torsion d'armé, élan, fente) au lieu des seuls bras
    if (!this.ragdoll && !this.overlay) {
      let yaw = 0, lean = 0;
      if (this.throwT >= 0) { const t = Math.min(1, this.throwT / 0.45), wind = smooth(seg(t, 0, 0.45)), rel = smooth(seg(t, 0.45, 0.8)), back = smooth(seg(t, 0.8, 1)); yaw += (0.6 * wind - 1.0 * rel) * (1 - back); lean += (-0.12 * wind + 0.3 * rel) * (1 - back); }
      if (this.attackT >= 0) {
        const t = Math.min(1, this.attackT / this.attackDur), k = Math.sin(t * Math.PI);
        if (this.attackAnim === "stab") { lean += 0.22 * k; yaw -= 0.18 * k; }
        else if (this.attackAnim === "slam") { const up = smooth(seg(t, 0, 0.3)), dn = smooth(seg(t, 0.3, 0.6)), bk = smooth(seg(t, 0.6, 1)); lean += (-0.15 * up + 0.4 * dn) * (1 - bk); }
        else { const w = smooth(seg(t, 0, 0.25)), sw = smooth(seg(t, 0.25, 0.7)), f = smooth(seg(t, 0.7, 1)); yaw += (0.55 * w - 1.05 * sw) * (1 - f); lean += 0.15 * sw * (1 - f); }
      }
      if (this.punchT >= 0) lean += 0.12 * Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI);
      this.pivot.rotation.y += yaw; this.pivot.rotation.x += lean;
    }

    if (!this.mixer) return;
    let p = null, w = 0;
    if (this.overlay) { p = pose; w = this.overlayW; }
    else if (this.proneW > 0.05) { // ramper : coudes et genoux qui avancent en alternance, tête relevée
      const c = this.state === "pronemove" ? Math.sin(this.stepPhase * 0.8) : 0;
      p = { arms: this.held?.visible ? null : { R: [V(-0.3, -0.25, 0.9 + 0.1 * c), V(-0.05, 0.2, 1)], L: [V(0.3, -0.25, 0.9 - 0.1 * c), V(0.05, 0.2, 1)] },
        legs: { R: [V(-0.15, -1, -0.05 + 0.25 * Math.max(0, c)), V(-0.05, -1, -0.1 + 0.3 * Math.max(0, c))], L: [V(0.15, -1, -0.05 + 0.25 * Math.max(0, -c)), V(0.05, -1, -0.1 + 0.3 * Math.max(0, -c))] },
        head: [1.15, 0], spine: [-0.3, 0.08 * c] }; w = this.proneW; }
    else if (this.state === "climb" && this.mantleInfo) { p = mantlePose(this.mantleInfo); w = 1; }
    else if (this.state === "climb") { p = climbPose(this.climbT); w = 1; }
    else if (this.state === "ladder") { p = ladderPose(this.root.position.y * Math.PI / 0.6); w = 1; this.pivot.rotation.x += 0.1; }
    else if (this.airW > 0.01) { p = this.state === "fall" && this.airT > 0.8 ? fallPose(this.airT) : jumpPose(this.airT); w = this.airW * 0.85; }
    else if (this.healW > 0.01) { p = this.healing ? healPose(this.healT, this.healing) : null; w = this.healW; }
    this.healPoseCur = this.healing && p && this.healW > 0.01 ? p : null;
    if (this.model?.mouth) { // bouche qui s'ouvre (skins avec visage)
      const m = this.model.mouth, o = this.healPoseCur?.mouth || 0, h = m.geometry.parameters?.height || 0.01;
      m.scale.y = 1 + o * 5; m.position.y = m.userData.y0 - o * h * 2.2;
    }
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
    // buste (penché / tourné) puis bras, puis tête : animations à étapes
    const twistBone = (bone, bend, yaw, k) => {
      if (!bone || (!bend && !yaw)) return;
      hv1.set(1, 0, 0).applyQuaternion(qC); hq1.setFromAxisAngle(hv1, bend * k);
      if (yaw) { hv2.set(0, 1, 0).applyQuaternion(qC); hq1.multiply(hq2.setFromAxisAngle(hv2, yaw * k)); }
      bone.getWorldQuaternion(hq2); hq2.premultiply(hq1); bone.parent.getWorldQuaternion(hq3).invert(); bone.quaternion.copy(hq3.multiply(hq2)); bone.updateMatrixWorld(true);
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
    if (pose?.spine && !this.ragdoll) { twistBone(b.Spine1, pose.spine[0] * 0.6, pose.spine[1] * 0.5, w); twistBone(b.Spine2, pose.spine[0] * 0.4, pose.spine[1] * 0.5, w); }
    if (pose) {
      limb("Right", "Arm", "ForeArm", "Hand", pose.arms?.R, w);
      limb("Left", "Arm", "ForeArm", "Hand", pose.arms?.L, w);
      limb("Right", "UpLeg", "Leg", "Foot", pose.legs?.R, w);
      limb("Left", "UpLeg", "Leg", "Foot", pose.legs?.L, w);
      if (pose.head && !this.ragdoll) { twistBone(b.Neck, -pose.head[0] * 0.45, pose.head[1] * 0.5, w); twistBone(b.Head, -pose.head[0] * 0.55, pose.head[1] * 0.5, w); } // tête renversée en arrière = valeur positive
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
    // Rechargement : le regard descend sur l'arme, le buste se penche et se tourne un peu vers elle
    if (this.held?.visible && !this.ragdoll && b.Head) {
      const rl = this.currentReload();
      if (rl) { const sn = rl.mode === "shell" ? 0.8 : Math.sin(Math.min(1, rl.k) * Math.PI); this.reloadLook = (this.reloadLook || 0) + (sn - (this.reloadLook || 0)) * 0.25; }
      else this.reloadLook = (this.reloadLook || 0) * 0.8;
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
    if (this.healing) { this.holdHealItem(); return; }
    const it = this.held; if (!it || !it.visible) return;
    const D = WDEF[this.weapon] || {}, ud = it.userData, hold = D.hold || "1h";
    const melee = D.arch === "melee" || D.arch === "throw";
    const sprint = this.state === "sprint" && !this.aiming;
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
      roll = (rl.mode === "cylinder" ? -1.2 : rl.mode === "shell" || rl.mode === "pump" ? -0.75 : rl.mode === "single" ? -0.35 : 0.7) * (rl.mode === "shell" ? 1 : sn);
      const slap = Math.exp(-(((rl.k - 0.68) / 0.035) ** 2)); // chargeur claqué : l'arme sursaute
      pitch += 0.28 * slap; oy += 0.04 * slap; oz += 0.03 * sn; yaw += 0.25 * sn;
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
  /** Objet de soin dans la main pendant l'animation : bouteille orientée vers la bouche pour verser, bouchon, seringue, gilet. */
  holdHealItem() {
    const kind = this.healing, it = this.healItems[kind], P = this.healPoseCur, drink = DRINKS.has(kind), b = this.bones;
    if (!it) return;
    const side = kind === "kit" ? "Left" : "Right";
    this.placeInPalm(it, side);
    // la bouche (monde) : devant le visage, suit la tête renversée
    const head = b.Head; let mouthW = null;
    if (head) { head.getWorldScale(hv1); const s = hv1.x || 1; mouthW = head.localToWorld(hv2.set(0, 0.055 / s, 0.11 / s)).clone(); }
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
      this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(hq3).invert();
      if (P.cap === 2) { // dans les doigts gauches : garde l'axe de la bouteille (comme au moment où il vient d'être dévissé), ouverture vers le bas
        this.placeInPalm(c, "Left");
        it.updateMatrixWorld(true); it.getWorldQuaternion(hq1); hq1.multiply(pay.quaternion);
        c.quaternion.copy(hq3).multiply(hq1);
      } else if (mouthW && head) { // entre les dents : couché, le dessus vers l'avant du visage, l'ouverture contre la bouche
        head.getWorldQuaternion(hq1); hv3.set(0, 0, 1).applyQuaternion(hq1).normalize();
        hq2.setFromUnitVectors(hv1.set(0, 1, 0), hv3);
        c.quaternion.copy(hq3).multiply(hq2);
        c.position.copy(this.root.worldToLocal(mouthW.clone().addScaledVector(hv3, 0.012)));
      }
    } else if (this.capMesh) this.capMesh.visible = false;
    // seringue du kit (main droite)
    if (kind === "kit") { const sy = this.syringe ||= (() => { const m = makeItem("syringe"); this.root.add(m); return m; })(); sy.visible = !!P?.syr; if (sy.visible) this.placeInPalm(sy, "Right"); }
    else if (this.syringe) this.syringe.visible = false;
    // gilet : une fois passé par-dessus la tête, il est porté (avant même la confirmation du serveur)
    if (kind === "vest") { const worn = !!P?.worn; it.visible = !worn; if (worn && !this.vestOn) { this.setVest(true); this.vestFromAnim = true; } }
    // liquide qui coule du goulot vers la bouche
    if (drink && P && P.pour > 0.05 && mouthW && NECK[kind]) { it.updateMatrixWorld(true); this.pour = { from: it.localToWorld(hv1.set(...NECK[kind])).clone(), to: mouthW, k: P.pour, sloppy: kind === "alcohol", color: POUR_COL[kind] }; }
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
    this.root.updateMatrixWorld(true);
    item.position.copy(this.root.worldToLocal(oT.clone()));
    this.root.getWorldQuaternion(oQ0).invert(); item.quaternion.copy(oQ0).multiply(oQ1);
  }

  dispose() { this.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton?.dispose(); }); // texture des os (une par personnage : fuite avant)
    if (this.model) { for (const m of this.model.meshes) m.geometry.dispose(); for (const m of this.model.materials) m.dispose(); } this.root.removeFromParent(); this.mixer?.stopAllAction(); for (const m of this.materials || []) m.dispose(); this.itemCache.clear();
    // accessoires, sac, barre de traction : géométries propres à ce personnage (fuite de mémoire avant)
    for (const a of [...(this.accessories || []), this.bag, this.pullBar]) { if (!a) continue; a.removeFromParent(); a.traverse(o => { o.geometry?.dispose(); if (o.material && !o.material.userData?.shared) o.material.dispose?.(); }); }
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
