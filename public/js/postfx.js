// Effets avancés (désactivés par défaut, pour les PC puissants) : occlusion ambiante GTAO (ombrage de contact dans les
// coins, sous les objets, entre les personnages : relief plus réaliste) et halo lumineux (bloom) des lumières, néons et
// explosions. Rendu en HDR puis tonalité et couleurs finales (comme le rendu normal). Rien n'est créé tant que c'est coupé.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// qualité de l'occlusion : résolution (part de l'écran), échantillons, rayon (m)
const AO = { low: [0.5, 8, 0.3], medium: [0.5, 16, 0.35], high: [1, 16, 0.4], ultra: [1, 24, 0.45] };
// halo : force, étalement, seuil de nuit, seuil de jour (luminosité HDR à partir de laquelle ça brille). Mesuré : le ciel
// d'une carte de jour monte à ~2,9 (tout le ciel brillait, image délavée) ; de nuit la scène reste sous 0,5.
const BLOOM = { high: [0.38, 0.45, 0.9, 3.0], ultra: [0.6, 0.6, 0.75, 2.6] };

/** GTAO sans les objets transparents (fumée, étincelles, halos : pas de faux ombrage autour) ni second calcul des ombres. */
class GameGTAO extends GTAOPass {
  constructor(scene, camera, w, h, scale) { super(scene, camera, w, h); this.scale = scale; }
  overrideVisibility() {
    const cache = this._visibilityCache;
    this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.material?.transparent) o.visible = false; });
  }
  setSize(w, h) { const k = this.scale || 1; super.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
  render(renderer, ...a) {
    const sm = renderer.shadowMap, au = sm.autoUpdate, nu = sm.needsUpdate; sm.autoUpdate = false; sm.needsUpdate = false; // ombres déjà à jour
    try { super.render(renderer, ...a); } finally { sm.autoUpdate = au; sm.needsUpdate = nu; }
  }
}

export const postfx = {
  active: false, comp: null, key: "", scene: null, camera: null, passes: null,
  /** Réglages (settings.fxOn / fxAo / fxBloom), taille et antialiasing : la chaîne n'est reconstruite que si besoin. */
  configure(renderer, s, w, h, aa) {
    const ao = s.fxOn ? (AO[s.fxAo || "high"] ? s.fxAo || "high" : "off") : "off", bloom = s.fxOn ? (BLOOM[s.fxBloom || "high"] ? s.fxBloom || "high" : "off") : "off";
    const on = !!s.fxOn && (ao !== "off" || bloom !== "off"), key = on ? [ao, bloom, aa ? 4 : 0].join("|") : "";
    if (key !== this.key) { this.dispose(); this.key = key; if (on) this.build(renderer, ao, bloom, aa); }
    this.active = on;
    if (on) { this.comp.setPixelRatio(renderer.getPixelRatio()); this.comp.setSize(w, h); }
  },
  build(renderer, ao, bloom, aa) {
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: aa ? 4 : 0 });
    const comp = this.comp = new EffectComposer(renderer, rt), cam = new THREE.PerspectiveCamera(), sc = new THREE.Scene();
    const P = this.passes = { render: new RenderPass(sc, cam) }; comp.addPass(P.render);
    if (ao !== "off") { const [scale, samples, radius] = AO[ao]; P.ao = new GameGTAO(sc, cam, 2, 2, scale); P.ao.updateGtaoMaterial({ samples, radius, distanceFallOff: 1, scale: 1, thickness: 1 }); P.ao.updatePdMaterial({ samples: samples >= 16 ? 16 : 8, rings: 2, radius: 4 }); P.ao.blendIntensity = 1; comp.addPass(P.ao); }
    if (bloom !== "off") { const [strength, radius, night, day] = BLOOM[bloom]; P.bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), strength, radius, night); P.bloom.thresholds = [night, day]; comp.addPass(P.bloom); }
    comp.addPass(new OutputPass());
    this.scene = this.camera = null;
  },
  /** Dessine la scène avec les effets (à la place de renderer.render). */
  render(scene, camera) {
    const P = this.passes;
    if (scene !== this.scene || camera !== this.camera) {
      this.scene = scene; this.camera = camera; P.render.scene = scene; P.render.camera = camera; if (P.ao) { P.ao.scene = scene; P.ao.camera = camera; }
      // carte de jour (brouillard clair) : seuil haut, seuls flashs et explosions brillent ; de nuit : néons et lumières
      const c = scene.fog?.color, day = c && 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.2; if (P.bloom) P.bloom.threshold = P.bloom.thresholds[day ? 1 : 0];
    }
    this.comp.render();
  },
  dispose() {
    if (!this.comp) return;
    for (const p of this.comp.passes) p.dispose?.();
    this.comp.renderTarget1.dispose(); this.comp.renderTarget2.dispose(); this.comp = null; this.passes = null; this.active = false;
  },
};
