// Préchauffage des variantes de shaders des skins et des revêtements d'armes.
// Mesuré : la première apparition d'un skin à motif, néon, glitch ou d'un modèle (golem, ogre…), ou d'une arme au
// revêtement lumineux (Néon, Galaxie…), compilait un nouveau shader en pleine partie → 60 à 120 ms d'image figée.
// three.js détruit un shader dès que plus aucun matériau ne l'utilise : un préchauffage fait avec un personnage
// temporaire (puis libéré) ne servait donc à rien. Ici, un « gardien » jamais libéré, jamais affiché, garde un
// exemplaire de chaque variante ; les shaders se compilent en parallèle (sans bloquer le jeu) pour chaque carte.
import * as THREE from "three";
import { postfx } from "./postfx.js";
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
  const step = () => { if (globalThis.PLAIN3D) queue.length = 0; const t = queue.shift(); if (!t) { sending = false; return; } try { renderer.initTexture(t); } catch {} later(step); };
  later(step);
}

// Gardien construit par petits morceaux : un personnage par temps libre au salon (avant : ~60 ms d'un bloc, juste
// quand le bouton « Jouer » apparaît) ; d'un coup si une partie le demande avant la fin (derrière l'écran de chargement).
let group = null, steps = null, next = 0, waiting = [];
function buildSteps() {
  group = new THREE.Group(); group.name = "préchauffage"; group.position.set(0, -80, 0);
  steps = [...SKIN_SAMPLES.map(id => () => { const ch = new Character(); ch.setSkin(id); ch.update(0.016); group.add(ch.root); }),
    () => { const box = new THREE.BoxGeometry(0.1, 0.1, 0.1); for (const c of COATS) { if (c.wave) continue; const m = coatMaterial(c.id); if (!m) continue; const mesh = new THREE.Mesh(box, m); mesh.castShadow = true; group.add(mesh); } },
    // Éclats de vitre et bout du canon brûlant : jamais dessinés avant la première vitre cassée et la première longue rafale.
    // Leur shader se compilait à cet instant (60 à 75 ms d'image figée pour la vitre, 7 à 19 ms pour le canon).
    () => { const box = new THREE.BoxGeometry(0.1, 0.1, 0.1);
      for (const m of [new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.35, depthWrite: false }),
        new THREE.MeshBasicMaterial({ color: 0xff3708, transparent: true, depthWrite: false })]) group.add(new THREE.Mesh(box, m)); }];
}
function finish() { group.updateMatrixWorld(true); keeper = group; for (const f of waiting.splice(0)) f(keeper); return keeper; }
function buildNow() { if (keeper) return keeper; if (!steps) buildSteps(); while (next < steps.length) steps[next++](); return finish(); }
function buildLater(done) {
  if (keeper) return done(keeper);
  waiting.push(done); if (steps) return; buildSteps();
  const later = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 30);
  const step = d => { if (keeper) return; const end = performance.now() + Math.min(2, d?.timeRemaining?.() ?? 2);
    do steps[next++](); while (next < steps.length && performance.now() < end);
    if (next < steps.length) later(step); else finish(); };
  later(step);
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

/** Compile (en parallèle, sans attendre) les variantes pour cette scène ; une seule fois par scène.
 *  `lazy` : le gardien se construit pendant les temps libres (salon) au lieu d'un coup (chargement d'une partie). */
export function warmVariants(renderer, scene, camera, lazy = false) {
  if (!renderer?.compileAsync || !scene || warmed.has(scene)) return;
  warmed.add(scene);
  const go = k => { try {
    const compiled = postfx.compileAsync(renderer, k, camera, scene); // cible des effets avancés s'ils sont actifs
    k.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) for (const key of TEX_KEYS) { const t = m[key]; if (t?.isTexture && !sentTex.has(t)) { sentTex.add(t); queue.push(t); } } });
    sendTextures(renderer);
    return compiled;
  } catch (e) { console.warn("préchauffage des variantes", e); } };
  try {
    if (!lazy) return go(buildNow());
    return new Promise(resolve => buildLater(k => resolve(go(k))));
  } catch (e) { console.warn("préchauffage des variantes", e); }
}
