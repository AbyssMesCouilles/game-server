// Préchauffage des variantes de shaders des skins et des revêtements d'armes.
// Mesuré : la première apparition d'un skin à motif, néon, glitch ou d'un modèle (golem, ogre…), ou d'une arme au
// revêtement lumineux (Néon, Galaxie…), compilait un nouveau shader en pleine partie → 60 à 120 ms d'image figée.
// three.js détruit un shader dès que plus aucun matériau ne l'utilise : un préchauffage fait avec un personnage
// temporaire (puis libéré) ne servait donc à rien. Ici, un « gardien » jamais libéré, jamais affiché, garde un
// exemplaire de chaque variante ; les shaders se compilent en parallèle (sans bloquer le jeu) pour chaque carte.
import * as THREE from "three";
import { Character } from "./character.js";
import { coatMaterial } from "./items.js";
import COATS from "../../shared/coats.json";

// Skins qui ajoutent une variante de shader (relevé en passant tous les skins et tous les styles en revue).
// Un personnage par skin : un skin à modèle libère ses matériaux quand on en change, il doit rester tel quel.
const SKIN_SAMPLES = ["desert", "elite", "plombier", "chevalier", "default~neon", "default~glitch", "default~holo", "desert~neon", "golem", "golem~neon", "golem~glitch", "ogre~neon", "ogre~glitch"];
let keeper = null;
const warmed = new WeakSet(); // scènes déjà préparées (les variantes dépendent des lumières et du brouillard de la carte)
// Textures des skins et revêtements : envoyées à la carte graphique une par une, dans les temps morts (sinon ~15 ms
// d'image figée à la première apparition d'un skin à motif ou néon). Une texture déjà envoyée n'est pas renvoyée.
const TEX_KEYS = ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap", "bumpMap"];
const sentTex = new WeakSet(), queue = []; let sending = false;
function sendTextures(renderer) {
  if (sending) return; sending = true;
  const later = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 30);
  const step = () => { const t = queue.shift(); if (!t) { sending = false; return; } try { renderer.initTexture(t); } catch {} later(step); };
  later(step);
}

function build() {
  const group = new THREE.Group(), box = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  group.name = "préchauffage";
  for (const id of SKIN_SAMPLES) { const ch = new Character(); ch.setSkin(id); ch.update(0.016); group.add(ch.root); }
  for (const c of COATS) { const m = coatMaterial(c.id); if (!m) continue; const mesh = new THREE.Mesh(box, m); mesh.castShadow = true; group.add(mesh); }
  group.position.set(0, -80, 0); group.updateMatrixWorld(true);
  return group;
}

/** Image rendue hors écran (portrait, écran de chargement) : ses shaders sont d'abord compilés en parallèle, sans figer le
 *  jeu (avant : 50 à 100 ms d'image figée par image générée). `prep` règle le moteur comme pour ce rendu (les shaders en
 *  dépendent, comme de la cible) et renvoie de quoi le remettre : le jeu continue de s'afficher normalement pendant l'attente. */
export async function compileOffscreen(renderer, scene, camera, target, prep) {
  if (!renderer.compileAsync) return;
  const old = renderer.getRenderTarget(), undo = prep?.(); let job;
  try { renderer.setRenderTarget(target); job = renderer.compileAsync(scene, camera); }
  finally { renderer.setRenderTarget(old); undo?.(); }
  await job.catch(() => {});
}

/** Compile (en parallèle, sans attendre) les variantes pour cette scène ; une seule fois par scène. */
export function warmVariants(renderer, scene, camera) {
  if (!renderer?.compileAsync || !scene || warmed.has(scene)) return;
  warmed.add(scene);
  try {
    if (!keeper) { const t0 = performance.now(); keeper = build(); performance.measure?.("préchauffage des variantes", { start: t0 }); }
    renderer.compileAsync(keeper, camera, scene).catch(() => {});
    keeper.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) for (const k of TEX_KEYS) { const t = m[k]; if (t?.isTexture && !sentTex.has(t)) { sentTex.add(t); queue.push(t); } } });
    sendTextures(renderer);
  } catch (e) { console.warn("préchauffage des variantes", e); }
}
