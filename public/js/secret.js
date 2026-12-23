// Statuette dorée (secret de la carte) : petite idole sur un socle, qui tourne doucement, entourée d'étincelles.
// Une fois trouvée par ce joueur, elle reste en place mais perd son éclat (bronze terne, plus d'étincelles).
import * as THREE from "three";
import { fuse } from "./surface.js";
import { SpriteBatch } from "./spriteBatch.js";
import SECRETS from "../../shared/secrets.js";

function sparkTex() {
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,248,210,1)"); gr.addColorStop(0.35, "rgba(255,215,90,0.6)"); gr.addColorStop(1, "rgba(255,200,60,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildSecret(scene, MAP) {
  const p = SECRETS.secretSpot(MAP); if (!p) return null;
  const root = new THREE.Group(); root.position.set(p[0], p[1], p[2]); scene.add(root);
  const stone = new THREE.MeshStandardMaterial({ color: 0x5a5650, roughness: 0.9 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.22, emissive: 0x3a2600, emissiveIntensity: 0.6 });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), stone); ped.position.y = 0.11; ped.castShadow = true; root.add(ped);
  const idol = new THREE.Group(); idol.position.y = 0.22; root.add(idol);
  const parts = [
    [new THREE.CylinderGeometry(0.1, 0.13, 0.08, 12), 0.04], [new THREE.CylinderGeometry(0.07, 0.1, 0.22, 12), 0.19], // socle, corps
    [new THREE.SphereGeometry(0.075, 14, 10), 0.37], [new THREE.ConeGeometry(0.06, 0.09, 10), 0.47], // tête, coiffe
  ];
  for (const [geo, y] of parts) { const m = new THREE.Mesh(geo, gold); m.position.y = y; m.castShadow = true; idol.add(m); }
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 8), gold); arm.position.set(s * 0.085, 0.22, 0); arm.rotation.z = s * 0.5; idol.add(arm); }
  fuse(idol);
  // étincelles et halo : un seul lot (positions dans le repère du monde)
  const tex = sparkTex(), sparks = [], batch = new SpriteBatch(scene, tex, { blending: THREE.AdditiveBlending, cap: 8 });
  batch.mesh.frustumCulled = true; batch.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(p[0], p[1] + 0.5, p[2]), 3); // rien à dessiner quand on lui tourne le dos
  for (let i = 0; i < 4; i++) { const sp = batch.add(0xffffff, 1); sp.scale.setScalar(0.18); sparks.push({ sp, a: i * Math.PI / 2, h: 0.25 + i * 0.08 }); }
  const halo = batch.add(0xffffff, 0.5); halo.scale.setScalar(0.9); halo.position.set(p[0], p[1] + 0.5, p[2]);
  let t = 0, found = false, burst = 0;
  return {
    pos: new THREE.Vector3(p[0], p[1], p[2]),
    setFound(f) { found = !!f; gold.color.setHex(found ? 0x7a6440 : 0xffc83a); gold.metalness = found ? 0.4 : 1; gold.emissiveIntensity = found ? 0 : 0.6; for (const s of sparks) s.sp.visible = !found; halo.visible = !found; },
    /** Trouvée à l'instant : gerbe d'étincelles. */
    burst() { burst = 1.2; halo.visible = true; },
    update(dt) {
      t += dt; idol.rotation.y += dt * 0.8; idol.position.y = 0.22 + Math.sin(t * 2) * 0.02;
      if (!found) for (const s of sparks) { s.a += dt * 1.6; s.sp.position.set(p[0] + Math.cos(s.a) * 0.32, p[1] + s.h + Math.sin(t * 3 + s.a) * 0.06, p[2] + Math.sin(s.a) * 0.32); s.sp.material.opacity = 0.6 + 0.4 * Math.sin(t * 5 + s.a); }
      if (burst > 0) { burst -= dt; halo.scale.setScalar(0.9 + (1.2 - burst) * 3); halo.material.opacity = Math.max(0, burst / 1.2); if (burst <= 0) { halo.visible = !found; halo.scale.setScalar(0.9); halo.material.opacity = 0.5; } }
    },
    dispose() { batch.dispose(); root.removeFromParent(); root.traverse(o => { o.geometry?.dispose(); if (!o.material?.userData.shared) o.material?.dispose?.(); }); stone.dispose(); gold.dispose(); tex.dispose(); },
  };
}
