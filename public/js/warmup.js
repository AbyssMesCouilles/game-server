// Préchauffage des variantes de shaders des skins et des revêtements d'armes.
// Mesuré : la première apparition d'un skin à motif, néon, glitch ou d'un modèle (golem, ogre…), ou d'une arme au
// revêtement lumineux (Néon, Galaxie…), compilait un nouveau shader en pleine partie → 60 à 120 ms d'image figée.
// three.js détruit un shader dès que plus aucun matériau ne l'utilise : un préchauffage fait avec un personnage
// temporaire (puis libéré) ne servait donc à rien. Ici, un « gardien » jamais libéré, jamais affiché, garde un
// exemplaire de chaque variante ; les shaders se compilent en parallèle (sans bloquer le jeu) pour chaque carte.
import * as THREE from "three";
import { postfx } from "./postfx.js";
import { Character } from "./character.js";
import { coatMaterial, coatMap } from "./items.js";
import COATS from "../../shared/coats.json";
import { beamMat, glowMat, machineForms, machineImages } from "./demandeEmotes.js";
import { bikeForms } from "./motorbike.js";
import { facing } from "./sugarAtelierEmotes.js";
import { sugarTexture } from "./sugarAtelierEffets.js";
import { atelierMats } from "./sugarAtelier.js";
import { audio } from "./audio.js";
import { V3_D_AVANCE, v3Son } from "./vague3/emotes.js";
import { tissuTemoin } from "./breeze.js";
import { liquidMaterial } from "./liquid.js";
import { surfaceMat } from "./surface.js";
import { matArme } from "./matArme.js";

// Skins qui ajoutent une variante de shader (relevé en passant tous les skins et tous les styles en revue).
// Un personnage par skin : un skin à modèle libère ses matériaux quand on en change, il doit rester tel quel.
const SKIN_SAMPLES = ["desert", "elite", "plombier", "chevalier", "default~neon", "default~glitch", "default~holo", "desert~neon", "golem", "golem~neon", "golem~glitch", "ogre~neon", "ogre~glitch"];
let keeper = null;
const warmed = new WeakSet(); // scènes déjà préparées (les variantes dépendent des lumières et du brouillard de la carte)
// Textures des skins et revêtements : envoyées à la carte graphique une par une, dans les temps morts (sinon ~15 ms
// d'image figée à la première apparition d'un skin à motif ou néon). Une texture déjà envoyée n'est pas renvoyée.
const TEX_KEYS = ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "alphaMap", "bumpMap"];
const sentTex = new WeakSet(), queue = []; let sending = false;
// Images de la vague 3 longues à peindre : la carte graphique prépare un outil de dessin (ombre douce, découpe, dégradé…) la première
// fois qu'il sert, 60 à 115 ms d'image figée. Elles passent avant les autres et sont toujours parties quand une partie s'ouvre.
const lourdes = [];
function sendTextures(renderer) {
  if (sending) return; sending = true;
  const later = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 30);
  const step = () => { if (globalThis.PLAIN3D) queue.length = lourdes.length = 0; const t = lourdes.shift() || queue.shift(); if (!t) { sending = false; return; } try { renderer.initTexture(t); } catch {} later(step); };
  later(step);
}

// Échantillons : une petite forme par variante de shader qui n'apparaît jamais pendant le chargement (décors des emotes, boissons,
// tenues transparentes ou flottantes, câble du harpon…). Chacune se compilait à sa première apparition : 7 à 155 ms d'image figée.
// Liste relevée en dessinant les 76 emotes, les 154 armes et objets, les 99 tenues, les sacs, les revêtements, les effets et les
// évènements de carte. Une variante tient au type de matière, à ses
// options, aux instances, et aux données de la forme : la taille et les couleurs ne comptent pas.
let ombres = null;
function samples() {
  // invisible : le moteur WebGL compile quand même ; WebGPU, qui n'a pas ces variantes, l'ignore
  const g = new THREE.Group(); g.visible = false; const D = THREE.DoubleSide, map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
  const forme = (couleur = 0, tissu = false, nue = false) => { const b = new THREE.PlaneGeometry(0.1, 0.1), n = b.attributes.position.count;
    if (nue) { b.deleteAttribute("normal"); b.deleteAttribute("uv"); }
    if (couleur) b.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * couleur).fill(1), couleur));
    if (tissu) b.setAttribute("souplesse", new THREE.BufferAttribute(new Uint8Array(n), 1, true)); return b; };
  const os = b => { const n = b.attributes.position.count; b.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(n * 4), 4)); b.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); return b; };
  const F = forme(), F3 = forme(3), F4 = forme(4), M = new THREE.Matrix4(), blanc = new THREE.Color(1, 1, 1);
  const B = o => new THREE.MeshBasicMaterial(o), N = o => new THREE.MeshStandardMaterial(o);
  const un = (m, f = F) => { const o = new THREE.Mesh(f, m); g.add(o); return o; };
  const lot = (m, teinte, f = F) => { const o = new THREE.InstancedMesh(f, m, 1); o.setMatrixAt(0, M); if (teinte) o.setColorAt(0, blanc); g.add(o); return o; };
  // une seule forme
  for (const m of [B({ map }), B({ map, toneMapped: false }), B({ map, transparent: true }), B({ transparent: true, toneMapped: false }), B({ transparent: true, fog: false }), B({ side: D }), B({ map, side: D, transparent: true }), N({ side: D }), N({ side: D, transparent: true }), N({ side: THREE.BackSide }), N({ flatShading: true }),
    N({ map, side: D, alphaTest: 0.5 }), new THREE.MeshPhysicalMaterial({ clearcoat: 1, transparent: true }), liquidMaterial({ color: 0xffffff })]) un(m);
  const atelier = atelierMats(map); for (const m of atelier) un(m, F4);
  un(surfaceMat, F3); un(matArme(), F3); // objets en plusieurs pièces (boissons, outils) et armes
  un(new THREE.MeshPhysicalMaterial({ clearcoat: 1, vertexColors: true }), F3); // ballon du sculpteur
  const voile = forme(3); voile.morphTargetsRelative = true; for (const k of ["position", "normal"]) voile.morphAttributes[k] = Array.from({ length: 6 }, () => voile.attributes[k].clone()); // voile de l'atterrissage : six formes mélangées
  un(N({ vertexColors: true, side: D }), voile);
  un(B({ vertexColors: true }), F3); un(N({ vertexColors: true, transparent: true }), F3); un(B({ vertexColors: true, side: D }), forme(3, false, true));
  g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map })), new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false })), new THREE.Line(forme(0, false, true), new THREE.LineBasicMaterial()));
  // en plusieurs exemplaires, sans puis avec une teinte par exemplaire
  for (const m of [B({}), B({ toneMapped: false }), B({ transparent: true }), B({ side: D }), B({ side: D, transparent: true }), B({ map, side: D }), B({ map, side: D, transparent: true }), N({ transparent: true }), facing(B({ map, side: D, transparent: true })), facing(B({ map, side: D, transparent: true, toneMapped: false })), N({ map, emissiveMap: map })]) lot(m, false);
  lot(atelier[0], false, F4); lot(atelier[0], true, F4); // fanfare et contre-ut : objets de l'atelier en plusieurs exemplaires
  lot(N({ vertexColors: true }), false, F3);
  for (const m of [B({ toneMapped: false }), B({ transparent: true }), B({ map, transparent: true }), B({ side: D }), N({ transparent: true }), N({ side: D }), facing(B({ map, side: D, transparent: true }))]) lot(m, true);
  lot(beamMat(), true, F4); lot(glowMat(), true, F4);
  // tenues : étoffe transparente, étoffe à deux faces qui bouge au vent
  g.add(new THREE.SkinnedMesh(os(forme(3)), N({ vertexColors: true, transparent: true })), new THREE.SkinnedMesh(os(forme(3, true)), tissuTemoin(N({ vertexColors: true, side: D }))));
  // ombres : celles-ci doivent vraiment être dessinées (voir ombresTemoins)
  ombres = new THREE.Group(); ombres.position.set(0, -80, 0);
  const a = new THREE.Mesh(F, N({ map, side: D, alphaTest: 0.5 })), b = new THREE.InstancedMesh(F, N({}), 1); b.setMatrixAt(0, M); b.setColorAt(0, blanc);
  const c = new THREE.InstancedMesh(F4, atelier[0], 1); c.setMatrixAt(0, M);
  for (const o of [a, b, c, new THREE.Mesh(F4, atelier[0]), new THREE.Mesh(voile, N({ vertexColors: true, side: D }))]) { o.castShadow = true; o.frustumCulled = false; ombres.add(o); }
  return g;
}
/** Quelques petites formes posées loin sous la carte pendant le tour de préparation, derrière l'écran de chargement : le shader d'ombre
 *  des décors d'emotes se prépare avec les vrais réglages d'ombre de la carte. on = false : retirées avant de jouer. */
export function ombresTemoins(scene, on) { if (!on) ombres?.removeFromParent(); else if (ombres) scene.add(ombres); }

// Gardien construit par petits morceaux : un personnage par temps libre au salon (avant : ~60 ms d'un bloc, juste
// quand le bouton « Jouer » apparaît) ; d'un coup si une partie le demande avant la fin (derrière l'écran de chargement).
v3Son(audio); // les partitions de la vague 3 se posent note par note
let group = null, steps = null, next = 0, coeur = 0, waiting = [], acteur = null, moteur = null, travail = null, arret = false;
// Emotes de la vague 3 dont les accessoires se sculptent à la première fois (4 à 15 ms d'image figée) : jouées une fois, sans être montrées.
// Cinq images : la fanfare fabrique ses pièces l'une après l'autre. Les autres formes longues (V3_D_AVANCE) sont taillées une par une juste avant.
const REPETITIONS = ["s1_fanfare", "s1_pads", "s1_contreut", "s1_tapisrose", "s1_photobande", "s1_juges", "s1_soleil123", "s1_feve", "s1_atterrissage", "s1_aupied", "s1_allumage", "s1_sculpteur"];
function repete(id) { try { acteur ??= new Character(); acteur.playEmote(id); for (let i = 0; i < 5; i++) acteur.update(0.05); acteur.cancelEmote(); } catch (e) { console.warn("répétition d'emote", id, e); } }
const MOTIFS_LONGS = ["s1_cire", "s1_seizepas", "s1_bouquetfinal"];
// Les autres motifs de la vague 3, un par un. Leurs pastilles sont relues du disque (items.js) : sans ceci, chacun se peindrait à la première
// arme qui le porte, en pleine partie si c'est celle d'un ami. Envoyés à la carte graphique avec les images longues, toujours avant une partie.
const motif = id => { const t = coatMap(id); if (t) lourdes.push(t); if (moteur) sendTextures(moteur); };
function buildSteps() {
  group = new THREE.Group(); group.name = "préchauffage"; group.position.set(0, -80, 0);
  steps = [...SKIN_SAMPLES.map(id => () => { const ch = new Character(); ch.setSkin(id); ch.update(0.016); group.add(ch.root); }),
    () => { const box = new THREE.BoxGeometry(0.1, 0.1, 0.1); for (const c of COATS) { if (c.wave) continue; const m = coatMaterial(c.id); if (!m) continue; const mesh = new THREE.Mesh(box, m); mesh.castShadow = true; group.add(mesh); } },
    // Éclats de vitre et bout du canon brûlant : jamais dessinés avant la première vitre cassée et la première longue rafale.
    // Leur shader se compilait à cet instant (60 à 75 ms d'image figée pour la vitre, 7 à 19 ms pour le canon).
    () => { const box = new THREE.BoxGeometry(0.1, 0.1, 0.1);
      for (const m of [new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.35, depthWrite: false }),
        new THREE.MeshBasicMaterial({ color: 0xff3708, transparent: true, depthWrite: false })]) group.add(new THREE.Mesh(box, m)); },
    () => group.add(samples()),
    // décors d'emotes lourds (machine à sous, moto) : leurs formes prenaient 8 à 35 ms sur l'image où l'emote commence, à chaque fois
    machineForms, () => { for (const t of machineImages()) queue.push(t); }, bikeForms];
  const images = () => { for (const id of MOTIFS_LONGS) lourdes.push(coatMaterial(id).map); if (!globalThis.PLAIN3D) for (const id of ["fx_caisse", "fx_trait", "fx_cymbale", "fx_halo"]) lourdes.push(sugarTexture(id)); if (moteur) sendTextures(moteur); };
  if (globalThis.PLAIN3D) steps.unshift(images); // Ultra performance : au salon, avant tout le reste (40 ms d'image figée au premier Bouquet final sinon)
  // le reste ne change aucun shader : il attend que ceux du gardien soient prêts (en même temps, le lancement durait 0,5 s de plus)
  coeur = steps.length; if (!globalThis.PLAIN3D) steps.push(images, ...COATS.filter(c => c.wave && !MOTIFS_LONGS.includes(c.id)).map(c => () => motif(c.id)));
  steps.push(...V3_D_AVANCE, ...REPETITIONS.map(id => () => repete(id)), () => { acteur?.dispose(); acteur = null; });
}
/** Les modèles d'essai sont construits : il ne reste que le travail de la carte graphique. */
let construit; export const keeperBuilt = new Promise(r => { construit = r; });
function finish() { group.updateMatrixWorld(true); keeper = group; construit(); for (const f of waiting.splice(0)) f(keeper); return keeper; }
// Une partie s'ouvre : tout d'un coup. En couleurs unies (Ultra performance), seulement les shaders : images et répétitions y prenaient
// 0,35 s de chargement ; ce qui n'a pas été fait au salon se fait au retour, derrière l'écran de chargement (prepareRest).
function buildNow() { if (!steps) buildSteps(); arret = true; const fin = globalThis.PLAIN3D ? coeur : steps.length; while (next < fin) steps[next++](); return keeper || finish(); }
/** Lancement : les images longues à peindre partent derrière l'écran d'accueil. Une fois les menus répétés pendant les shaders, elles seraient
 *  tombées juste après le bouton « Jouer », à l'arrivée au salon. Gardien pas fini (PC très lent) : elles partent dans les temps libres, comme le reste. */
export function sendHeavy(renderer) {
  if (!keeper || arret || globalThis.PLAIN3D) return;
  if (next === coeur) prepareRest();
  for (const t of lourdes.splice(0)) try { renderer.initTexture(t); } catch {}
}
/** Une étape en retard par appel. Faux : il n'en reste plus. */
export function prepareRest() { if (!steps || next >= steps.length) return false; try { steps[next++](); } catch (e) { console.warn("préparation", e); } return true; }
function buildLater(done, vite = false) {
  if (keeper) return done(keeper);
  waiting.push(done); if (steps) return; buildSteps();
  const later = window.requestIdleCallback && !vite ? f => requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 30);
  const step = d => { if (arret || next >= steps.length) return; const end = performance.now() + Math.min(2, d?.timeRemaining?.() ?? 2);
    do { steps[next++](); if (next === coeur) { finish(); const suite = () => later(step); return void Promise.resolve(travail).then(suite, suite); } } while (next < steps.length && performance.now() < end);
    if (next < steps.length) later(step); };
  later(step);
}

/** Ultra performance : rien n'est préparé pendant le lancement. Le gardien se construit juste après, sans rien compiler : la première
 *  partie n'a plus qu'à préparer ses shaders. Une étape toutes les 30 ms, pas les temps libres : ils sont rares quand le salon tourne à
 *  fond, et tout doit être fini avant la première partie (moins de 3 s, en bonne partie devant l'écran d'accueil, une image fixe). */
export function prepareAhead() { buildLater(() => {}, true); }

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
    moteur = renderer; const compiled = travail = postfx.compileAsync(renderer, k, camera, scene); // cible des effets avancés s'ils sont actifs
    k.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) for (const key of TEX_KEYS) { const t = m[key]; if (t?.isTexture && !sentTex.has(t)) { sentTex.add(t); queue.push(t); } } });
    if (!lazy && !globalThis.PLAIN3D) for (const t of lourdes.splice(0)) renderer.initTexture(t); // une partie s'ouvre : tout de suite, derrière l'écran de chargement
    sendTextures(renderer);
    return compiled;
  } catch (e) { console.warn("préchauffage des variantes", e); } };
  try {
    if (!lazy) return go(buildNow());
    return new Promise(resolve => buildLater(k => resolve(go(k))));
  } catch (e) { console.warn("préchauffage des variantes", e); }
}
