// Construction des décors : la map Playground (conteneurs) et la scène du lobby.
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// ---------- Textures procédurales ----------
function canvasTex(w, h, draw, repeatX = 1, repeatY = 1, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, alpha, light = false) {
  for (let i = 0; i < n; i++) {
    const v = light ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

const texCache = new Map();
function containerMaterials(hex) {
  if (texCache.has(hex)) return texCache.get(hex);
  const base = new THREE.Color(hex);
  const ribs = (g, w, h, grey) => {
    for (let x = 0; x < w; x++) {
      const p = (x % 32) / 32, ridge = p < 0.15 || (p > 0.5 && p < 0.65) ? 1 : p < 0.5 ? 0.55 : 0.75;
      if (grey) { const v = Math.floor(ridge * 255); g.fillStyle = `rgb(${v},${v},${v})`; }
      else { const c = base.clone().multiplyScalar(0.62 + 0.45 * ridge); g.fillStyle = `#${c.getHexString()}`; }
      g.fillRect(x, 0, 1, h);
    }
  };
  const map = canvasTex(512, 256, (g, w, h) => {
    ribs(g, w, h, false);
    speckle(g, w, h, 5000, 0.18);
    for (let i = 0; i < 26; i++) { // rouille
      const x = Math.random() * w, y = Math.random() * h, r = 4 + Math.random() * 26;
      const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, "rgba(110,55,25,0.55)"); grd.addColorStop(1, "rgba(110,55,25,0)");
      g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const dirt = g.createLinearGradient(0, h, 0, h * 0.55); dirt.addColorStop(0, "rgba(40,30,20,0.55)"); dirt.addColorStop(1, "rgba(40,30,20,0)");
    g.fillStyle = dirt; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,20,10,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h * 0.3, 1, 30 + Math.random() * 120); }
  });
  const bump = canvasTex(512, 256, (g, w, h) => { ribs(g, w, h, true); speckle(g, w, h, 3000, 0.3); }, 1, 1, false);
  const side = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.72, metalness: 0.35 });
  const roof = new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.7), roughness: 0.85, metalness: 0.3, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#bbb"; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, 0.35); }) });
  const mats = { side, roof };
  texCache.set(hex, mats); return mats;
}

function groundMaterial(size = 1024) {
  const map = canvasTex(size, size, (g, w, h) => {
    g.fillStyle = "#5a5852"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 60000, 0.25); speckle(g, w, h, 20000, 0.12, true);
    for (let i = 0; i < 30; i++) { // taches
      const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 120;
      const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, "rgba(30,28,25,0.25)"); grd.addColorStop(1, "rgba(30,28,25,0)");
      g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = "rgba(20,20,20,0.35)"; g.lineWidth = 2; // joints de dalles
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    for (let i = 0; i < 25; i++) { // fissures
      g.strokeStyle = "rgba(15,15,15,0.4)"; g.lineWidth = 1; g.beginPath();
      let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke();
    }
  }, 12, 12);
  return new THREE.MeshLambertMaterial({ map }); // Lambert : bien moins coûteux, rendu identique sur un sol mat
}

function concreteMaterial() {
  const map = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#8d8a82"; g.fillRect(0, 0, w, h); speckle(g, w, h, 20000, 0.2); speckle(g, w, h, 8000, 0.15, true);
    for (let x = 0; x < w; x += 128) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x, 0, 2, h); }
    const dirt = g.createLinearGradient(0, h, 0, 0); dirt.addColorStop(0, "rgba(50,45,35,0.5)"); dirt.addColorStop(0.4, "rgba(50,45,35,0)");
    g.fillStyle = dirt; g.fillRect(0, 0, w, h);
  });
  return new THREE.MeshLambertMaterial({ map });
}

// ---------- Cartes du Playground (public/data/maps/<id>.json) ----------
export let MAP = null;
const mapCache = new Map();
export async function loadMapData(id = "conteneur") {
  if (!mapCache.has(id)) {
    const r = await fetch(`data/maps/${id}.json`);
    if (!r.ok) { if (id !== "conteneur") return loadMapData("conteneur"); throw new Error("Carte introuvable"); }
    mapCache.set(id, await r.json());
  }
  MAP = mapCache.get(id); return MAP;
}
// un seul décor construit à la fois (libéré quand on change de carte : moins de mémoire)
let built = null, liteWorld = false;
export function setLiteWorld(on) { liteWorld = !!on; }
export function getWorld(renderer, M = MAP) {
  if (built && built.id === M.id && built.lite === liteWorld) return built;
  if (built) disposeWorld(built);
  built = buildPlayground(renderer, M, { lite: liteWorld }); built.id = M.id; built.lite = liteWorld;
  return built;
}
function disposeWorld(w) {
  w.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && !m.userData.shared) m.map.dispose(); m.dispose(); }); });
  w.scene.background?.dispose?.(); w.scene.environment?.dispose?.();
}

// Générateur pseudo-aléatoire fixe : le décor hors carte est toujours le même
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Matières des décors (créées à la demande, partagées) ----------
const lookCache = new Map();
function lookMat(name, color) {
  const key = name + (color || "");
  if (lookCache.has(key)) return lookCache.get(key);
  const c = color ? new THREE.Color(parseInt(color, 16)) : null;
  let m;
  switch (name) {
    case "brick": m = new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#6b3326"; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { g.fillStyle = `hsl(${10 + Math.random() * 8},${40 + Math.random() * 15}%,${30 + Math.random() * 10}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
      speckle(g, w, h, 4000, 0.2);
    }, 1, 1), color: c || 0xffffff }); m.map.repeat.set(0.5, 0.5); break;
    case "plaster": m = new THREE.MeshLambertMaterial({ color: c || 0xd8d0c0, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 0.12); const d = g.createLinearGradient(0, h, 0, h * 0.6); d.addColorStop(0, "rgba(60,50,40,0.25)"); d.addColorStop(1, "rgba(60,50,40,0)"); g.fillStyle = d; g.fillRect(0, 0, w, h); }) }); break;
    case "wood": case "woodDark": m = new THREE.MeshLambertMaterial({ color: c || (name === "wood" ? 0xffffff : 0x8a6f55), map: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#9a7650"; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.12})`; g.fillRect(x, 0, 2, h); for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(60,40,20,0.15)"; g.fillRect(x + 4 + Math.random() * 24, 0, 1, h); } }
      speckle(g, w, h, 3000, 0.15);
    }) }); break;
    case "roof": m = new THREE.MeshLambertMaterial({ color: c || 0xa0482e, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 20) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, y, w, 3); for (let x = (y / 20) % 2 ? 12 : 0; x < w; x += 24) g.fillRect(x, y, 2, 20); } speckle(g, w, h, 3000, 0.15); }) }); break;
    case "metalSheet": m = new THREE.MeshStandardMaterial({ color: c || 0x9aa1a8, roughness: 0.6, metalness: 0.45, map: canvasTex(256, 128, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 170 + 50 * Math.sin(x / 6); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); } speckle(g, w, h, 3000, 0.2); }) }); break;
    case "glass": m = new THREE.MeshStandardMaterial({ color: c || 0x8fb8cc, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.35, depthWrite: false }); break;
    case "window": m = new THREE.MeshStandardMaterial({ color: c || 0x2b3a46, roughness: 0.15, metalness: 0.7 }); break;
    case "tile": m = new THREE.MeshLambertMaterial({ color: c || 0xe9e6df, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } speckle(g, w, h, 2000, 0.06); }), emissive: 0x1a1a18 }); break;
    case "grass": m = new THREE.MeshLambertMaterial({ color: c || 0xffffff, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#4d6b2e"; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `hsla(${80 + Math.random() * 30},${35 + Math.random() * 25}%,${22 + Math.random() * 18}%,0.8)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 3); } }) }); break;
    case "dirt": m = new THREE.MeshLambertMaterial({ color: c || 0xffffff, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#7a6248"; g.fillRect(0, 0, w, h); speckle(g, w, h, 12000, 0.25); speckle(g, w, h, 5000, 0.12, true); }) }); break;
    case "bark": m = new THREE.MeshLambertMaterial({ color: c || 0x5b4330, map: canvasTex(64, 256, (g, w, h) => { g.fillStyle = "#8a7058"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`; g.fillRect(x, 0, 2, h); } }) }); break;
    case "leaves": m = new THREE.MeshLambertMaterial({ color: c || 0x3f6b2a }); break;
    case "leavesDark": m = new THREE.MeshLambertMaterial({ color: c || 0x2c4f22 }); break;
    case "rock": m = new THREE.MeshLambertMaterial({ color: c || 0x8a8780, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#9a978f"; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, 0.35); speckle(g, w, h, 2000, 0.2, true); }) }); break;
    case "hay": m = new THREE.MeshLambertMaterial({ color: c || 0xd8b55a, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#c9a648"; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${120 + Math.random() * 80},${90 + Math.random() * 60},30,0.6)`; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 6); g.stroke(); } }) }); break;
    case "carPaint": m = new THREE.MeshStandardMaterial({ color: c || 0xb03030, roughness: 0.35, metalness: 0.55 }); break;
    case "rubber": m = new THREE.MeshLambertMaterial({ color: 0x1b1b1b }); break;
    case "hazard": m = new THREE.MeshLambertMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#e8b818"; g.fillRect(0, 0, w, h); g.fillStyle = "#1a1a1a"; for (let i = -h; i < w; i += 32) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + 16, h); g.lineTo(i + 16 + h, 0); g.lineTo(i + h, 0); g.fill(); } }) }); break;
    case "paint": m = new THREE.MeshLambertMaterial({ color: c || 0xcccccc }); break;
    case "fence": m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.5, map: canvasTex(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = "#9aa3a8"; g.lineWidth = 2;
      for (let i = -h; i < w; i += 12) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
    }, 1, 1) }); m.map.repeat.set(0.6, 0.6); break;
    case "light": m = new THREE.MeshBasicMaterial({ color: c || 0xfff4d6 }); break;
    case "neonSign": m = new THREE.MeshBasicMaterial({ color: c || 0x46b6ff }); break;
    case "water": m = new THREE.MeshStandardMaterial({ color: c || 0x2f5d6e, roughness: 0.15, metalness: 0.3 }); break;
    default: return null;
  }
  m.userData.shared = true;
  lookCache.set(key, m); return m;
}
// Sol de la carte selon le thème
function themedGround(kind, lite) {
  if (kind === "grass") { const m = lookMat("grass"); const g = m.clone(); g.map = m.map.clone(); g.map.needsUpdate = true; g.map.repeat.set(0.25, 0.25); return g; }
  if (kind === "dirt") { const m = lookMat("dirt").clone(); m.map = lookMat("dirt").map.clone(); m.map.needsUpdate = true; m.map.repeat.set(0.25, 0.25); return m; }
  if (kind === "tile") { const m = lookMat("tile").clone(); m.map = lookMat("tile").map.clone(); m.map.needsUpdate = true; m.map.repeat.set(0.25, 0.25); return m; }
  const m = groundMaterial(lite ? 512 : 1024); m.map.repeat.set(0.1, 0.1); return m;
}

function barrelMaterials() {
  const side = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#a8231b"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 6000, 0.2);
    for (const y of [h * 0.18, h * 0.5, h * 0.82]) { g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, y - 6, w, 4); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(0, y - 2, w, 3); }
    // pictogramme "inflammable"
    for (const cx of [w * 0.25, w * 0.75]) {
      g.save(); g.translate(cx, h * 0.5); g.rotate(Math.PI / 4); g.fillStyle = "#f2b33d"; g.fillRect(-34, -34, 68, 68); g.strokeStyle = "#111"; g.lineWidth = 4; g.strokeRect(-30, -30, 60, 60); g.restore();
      g.fillStyle = "#111"; g.beginPath(); g.moveTo(cx, h * 0.5 - 24); g.quadraticCurveTo(cx + 22, h * 0.5 + 2, cx, h * 0.5 + 20); g.quadraticCurveTo(cx - 22, h * 0.5 + 2, cx, h * 0.5 - 24); g.fill();
    }
    for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(60,30,15,${Math.random() * 0.4})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 2 + Math.random() * 10); }
  });
  return {
    side: new THREE.MeshStandardMaterial({ map: side, roughness: 0.5, metalness: 0.55 }),
    cap: new THREE.MeshStandardMaterial({ color: 0x7d1a14, roughness: 0.45, metalness: 0.6 }),
  };
}

// Découpe une BoxGeometry en ses 6 faces (une géométrie par face) pour les regrouper par matériau.
function boxFaces(geo) {
  const ng = geo.toNonIndexed(), out = [];
  for (const g of geo.groups) {
    const f = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "uv"]) {
      const a = ng.attributes[name];
      f.setAttribute(name, new THREE.BufferAttribute(a.array.slice(g.start * a.itemSize, (g.start + g.count) * a.itemSize), a.itemSize));
    }
    out.push(f);
  }
  ng.dispose(); return out;
}

export function buildPlayground(renderer, MAP, opts = {}) {
  const scene = new THREE.Scene(), TH = MAP.theme || {}, lite = !!opts.lite;
  const colliders = [];   // boîtes alignées { min, max, mat, climbable, disabled, mesh }
  const solids = [];      // meshes pour la collision caméra
  const props = new Map(); // id -> { type, collider, mat }
  const HALF = MAP.half;
  const buckets = new Map(); // matériau -> géométries statiques à fusionner (1 appel de dessin par matériau)
  const addStatic = (geo, mat) => { if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(geo); };

  // Ciel physique calculé UNE fois dans une cubemap (au lieu de recalculer le shader à chaque image)
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(135));
  const skyScene = new THREE.Scene(), sky = new Sky(); sky.scale.setScalar(50); skyScene.add(sky);
  const u = sky.material.uniforms;
  if (TH.sunElev != null) sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(TH.sunElev), THREE.MathUtils.degToRad(TH.sunAz ?? 135));
  u.turbidity.value = TH.turbidity ?? 6; u.rayleigh.value = TH.rayleigh ?? 1.6; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8; u.sunPosition.value.copy(sunDir);
  const cubeRT = new THREE.WebGLCubeRenderTarget(lite ? 128 : 256, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.1, 100, cubeRT).update(renderer, skyScene);
  scene.background = cubeRT.texture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyScene, 0.04).texture; scene.environmentIntensity = 0.55;
  pmrem.dispose(); sky.geometry.dispose(); sky.material.dispose();
  scene.fog = new THREE.Fog(TH.fog ? parseInt(TH.fog, 16) : 0xb9c4cc, TH.fogNear ?? 60, TH.fogFar ?? 260);

  const sun = new THREE.DirectionalLight(TH.sunColor ? parseInt(TH.sunColor, 16) : 0xfff1dc, TH.sun ?? 2.6);
  sun.position.copy(sunDir).multiplyScalar(50); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 120; // ombres autour du joueur
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(TH.hemiSky ? parseInt(TH.hemiSky, 16) : 0xcfe0ff, TH.hemiGround ? parseInt(TH.hemiGround, 16) : 0x5b5246, TH.hemi ?? 0.6));
  // Lumière réutilisable pour les flashs (explosions, tirs) : jamais ajoutée/retirée → pas de recompilation des shaders
  const flashLight = new THREE.PointLight(0xffa040, 0, 30, 1.6); scene.add(flashLight);

  // Sol avec des ouvertures (escaliers et trappe vers le souterrain)
  const shape = new THREE.Shape([new THREE.Vector2(-200, -200), new THREE.Vector2(200, -200), new THREE.Vector2(200, 200), new THREE.Vector2(-200, 200)]);
  for (const [x0, z0, x1, z1] of MAP.holes || []) shape.holes.push(new THREE.Path([new THREE.Vector2(x0, -z0), new THREE.Vector2(x0, -z1), new THREE.Vector2(x1, -z1), new THREE.Vector2(x1, -z0)]));
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(shape), themedGround(TH.ground, lite));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.matrixAutoUpdate = false; ground.updateMatrix();
  scene.add(ground);

  const collider = (cx, cy, cz, sx, sy, sz, mat, climbable = true, mesh = null) => {
    const col = { min: new THREE.Vector3(cx - sx / 2, cy, cz - sz / 2), max: new THREE.Vector3(cx + sx / 2, cy + sy, cz + sz / 2), mat, climbable, disabled: false, mesh };
    colliders.push(col); return col;
  };
  // Boîte statique : fusionnée avec les autres du même matériau
  const staticBox = (cx, cy, cz, sx, sy, sz, materials, mat, climbable = true) => {
    const geo = new THREE.BoxGeometry(sx, sy, sz); geo.translate(cx, cy + sy / 2, cz);
    const list = Array.isArray(materials) ? materials : Array(6).fill(materials);
    boxFaces(geo).forEach((f, i) => addStatic(f, list[i]));
    geo.dispose();
    return collider(cx, cy, cz, sx, sy, sz, mat, climbable);
  };
  // Objets destructibles : un seul "InstancedMesh" par type (1 appel de dessin pour toutes les caisses, etc.)
  const groups = new Map(); // clé -> { geo, material, list: [{ matrix, col }] }
  const propBox = (cx, cy, cz, sx, sy, sz, material, mat, geoKey = "box", geo = null, rotY = 0) => {
    const key = geoKey + sx + "x" + sy + "x" + sz;
    if (!groups.has(key)) groups.set(key, { geo: geo || new THREE.BoxGeometry(sx, sy, sz), material, list: [] });
    const col = collider(cx, cy, cz, sx, sy, sz, mat, true, null);
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy + sy / 2, cz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(1, 1, 1));
    groups.get(key).list.push({ matrix, col });
    return col;
  };

  // Murs d'enceinte en béton (non escaladables)
  const wallMat = (TH.wall && lookMat(TH.wall)) || concreteMaterial(); if (!TH.wall) wallMat.map.repeat.set(6, 1);
  const H = MAP.wall.height, T = MAP.wall.thick, S = HALF * 2 + T * 2;
  staticBox(0, 0, -HALF - T / 2, S, H, T, wallMat, "concrete", false);
  staticBox(0, 0, HALF + T / 2, S, H, T, wallMat, "concrete", false);
  staticBox(-HALF - T / 2, 0, 0, T, H, S, wallMat, "concrete", false);
  staticBox(HALF + T / 2, 0, 0, T, H, S, wallMat, "concrete", false);

  // Conteneurs maritimes (2,44 m de large, 2,59 m de haut)
  const COLORS = [0x2f5f8a, 0x9c2f24, 0x2e6b45, 0xb5762a, 0x6d6f73, 0x8a3b1f, 0x1f4f6e];
  const CW = 2.44, CH = 2.59;
  (MAP.containers || []).forEach(([x, z, long, alongX, level, color], i) => {
    const len = long ? 12.19 : 6.06, hex = color ? parseInt(color, 16) : COLORS[i % COLORS.length];
    const mats = containerMaterials(hex);
    staticBox(x, level * CH, z, alongX ? len : CW, CH, alongX ? CW : len, [mats.side, mats.side, mats.roof, mats.roof, mats.side, mats.side], "metal");
  });

  // Boîtes statiques générées : souterrain, escaliers, conteneurs ouverts, garde-corps
  const looks = {
    // légère auto-illumination : le souterrain reste lisible sans ajouter de lumières (coûteuses)
    concrete: concreteMaterial(), stairs: new THREE.MeshLambertMaterial({ color: 0x8a8780, emissive: 0x24221e }),
    tunnelWall: new THREE.MeshLambertMaterial({ color: 0x5d5a55, emissive: 0x2a2722 }), tunnelFloor: new THREE.MeshLambertMaterial({ color: 0x45433f, emissive: 0x1c1a17 }),
    tunnelCeil: new THREE.MeshLambertMaterial({ color: 0x3a3936, emissive: 0x161513 }),
  };
  const lookOf = (look, color) => {
    if (look === "container" || look === "containerRoof") { const cm = containerMaterials(parseInt(color || "6d6f73", 16)); return look === "container" ? cm.side : cm.roof; }
    return looks[look] || lookMat(look, color) || looks.concrete;
  };
  const noShadow = new Set(), passMats = new Set();
  for (const b of MAP.boxes || []) {
    const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, sx = b.max[0] - b.min[0], sy = b.max[1] - b.min[1], sz = b.max[2] - b.min[2];
    if (b.hidden) { collider(cx, b.min[1], cz, sx, sy, sz, b.mat, b.climbable); continue; } // collision seule (le visuel est dans le décor)
    const m = lookOf(b.look, b.color);
    if (b.look === "glass" || b.look === "fence") noShadow.add(m);
    if (b.pass) passMats.add(m); // vitres, grillages : les balles et la caméra passent au travers
    staticBox(cx, b.min[1], cz, sx, sy, sz, m, b.mat, b.climbable);
  }
  // décor sans collision : néons, feuillages, roues, troncs, cheminées…
  const neon = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });
  for (const d of MAP.decor || []) {
    const m = d.look === "light" || !d.look ? neon : lookOf(d.look, d.color);
    let g;
    if (d.type === "cyl") {
      if (d.axis) { g = new THREE.CylinderGeometry(d.r, d.r, d.len || 1, d.seg || 10); if (d.axis === "x") g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(d.x, d.y ?? d.r, d.z); } // couché
      else { g = new THREE.CylinderGeometry(d.r2 ?? d.r, d.r, d.y1 - d.y0, d.seg || 10); g.translate(d.x, (d.y0 + d.y1) / 2, d.z); }
    }
    else if (d.type === "cone") { g = new THREE.ConeGeometry(d.r, d.y1 - d.y0, d.seg || 8); g.translate(d.x, (d.y0 + d.y1) / 2, d.z); }
    else if (d.type === "sphere") { g = new THREE.IcosahedronGeometry(d.r, 1); if (d.sy) g.scale(1, d.sy, 1); g.translate(d.x, d.y, d.z); }
    else { g = new THREE.BoxGeometry(d.max[0] - d.min[0], d.max[1] - d.min[1], d.max[2] - d.min[2]); g.translate((d.min[0] + d.max[0]) / 2, (d.min[1] + d.max[1]) / 2, (d.min[2] + d.max[2]) / 2); }
    if (d.rotY) { const c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox.getCenter(c); g.translate(-c.x, 0, -c.z); g.rotateY(d.rotY); g.translate(c.x, 0, c.z); }
    addStatic(g.index ? g.toNonIndexed() : g, m);
    if (m === neon) noShadow.add(m);
  }
  // lumières d'ambiance (souterrain, intérieurs) : peu nombreuses, jamais ajoutées/retirées en jeu
  const lamps = MAP.lights || ((MAP.holes || []).length ? [{ x: 0, y: -1.2, z: 0, i: 40, d: 45, c: "ffe2b0" }] : []);
  for (const L of lamps.slice(0, 4)) { const pl = new THREE.PointLight(parseInt(L.c || "ffe2b0", 16), L.i, L.d, 1.0); pl.position.set(L.x, L.y, L.z); scene.add(pl); }

  // Caisses en bois (destructibles)
  const wood = new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#8a6a43"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.15})`; g.fillRect(0, y, w, 2); }
    speckle(g, w, h, 6000, 0.2);
    g.strokeStyle = "#5b4429"; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
    g.beginPath(); g.moveTo(9, 9); g.lineTo(w - 9, h - 9); g.stroke();
  }) });
  for (const c of MAP.crates || []) props.set(c.id, { type: "crate", collider: propBox(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, wood, "wood"), mat: wood });

  // Barrières béton (destructibles)
  const jersey = concreteMaterial();
  for (const b of MAP.barriers || [])
    props.set(b.id, { type: "barrier", collider: propBox(b.x, 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, jersey, "concrete"), mat: jersey });

  // Bidons d'essence : explosent quand on les frappe ou qu'on leur tire dessus
  const bm = barrelMaterials(), barrelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.92, 20);
  for (const g of MAP.barrels || []) {
    const col = propBox(g.x, 0, g.z, 0.6, 0.92, 0.6, [bm.side, bm.cap, bm.cap], "metal", "barrel", barrelGeo, Math.random() * Math.PI);
    props.set(g.id, { type: "barrel", collider: col, mat: bm.side });
  }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const grp of groups.values()) {
    const im = new THREE.InstancedMesh(grp.geo, grp.material, grp.list.length);
    grp.list.forEach((it, i) => { im.setMatrixAt(i, it.matrix); it.col.inst = { im, i, matrix: it.matrix }; it.col.mesh = im; });
    im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); solids.push(im);
  }

  // Décor hors-carte (sans collision, fusionné) : toujours AU-DELÀ des murs, jamais à l'intérieur
  const shed = new THREE.MeshStandardMaterial({ color: 0x6d7278, roughness: 0.85, metalness: 0.15 });
  const rnd = seeded(MAP.id ? [...MAP.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) : 7), outside = lite ? "none" : TH.outside || "warehouses"; // mode performance : rien hors carte
  const ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * 0.2; fn(a, Math.cos(a), Math.sin(a)); } };
  const edge = (cx, cz) => Math.max(Math.abs(cx), Math.abs(cz)); // distance au bord (carte carrée)
  if (outside === "warehouses" || outside === "city") {
    ring(outside === "city" ? 22 : 14, (a, ca, sa) => {
      const w = 18 + rnd() * 24, dpt = 14 + rnd() * 16, h = outside === "city" ? 14 + rnd() * 40 : 8 + rnd() * 12;
      const r = Math.hypot(w, dpt) / 2, d = HALF + 8 + r + rnd() * 40;
      const geo = new THREE.BoxGeometry(w, h, dpt); geo.rotateY(-a); geo.translate(ca * d, h / 2, sa * d); addStatic(geo, shed);
    });
  }
  if (outside === "trees" || outside === "hills") {
    const leaves = lookMat("leavesDark"), bark = lookMat("bark");
    for (let i = 0; i < 160; i++) {
      const a = rnd() * Math.PI * 2, d = HALF + 4 + rnd() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (edge(x, z) < HALF + 3) continue;
      const h = 7 + rnd() * 9, cone = new THREE.ConeGeometry(1.8 + rnd() * 1.6, h * 0.8, 7); cone.translate(x, h * 0.6, z); addStatic(cone.toNonIndexed(), leaves);
      const tr = new THREE.CylinderGeometry(0.2, 0.3, h * 0.3, 6); tr.translate(x, h * 0.15, z); addStatic(tr.toNonIndexed(), bark);
    }
    if (outside === "hills") ring(9, (a, ca, sa) => { const r = 30 + rnd() * 25, d = HALF + r * 0.6 + 25; const g = new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.32, 1); g.translate(ca * d, -2, sa * d); addStatic(g.toNonIndexed(), lookMat("grass")); });
  }
  if (outside === "plant") { // centrale : tours de refroidissement et pylônes au loin
    for (const [x, z, r] of [[-HALF - 45, -20, 16], [-HALF - 50, 25, 14], [HALF + 50, -35, 17]]) {
      const g = new THREE.CylinderGeometry(r * 0.72, r, 42, 24, 1, true); g.translate(x, 21, z); addStatic(g.toNonIndexed(), lookMat("paint", "c9c6bf"));
    }
    ring(16, (a, ca, sa) => { const d = HALF + 20 + rnd() * 30, w = 16 + rnd() * 18, h = 8 + rnd() * 10; const geo = new THREE.BoxGeometry(w, h, w * 0.7); geo.rotateY(-a); geo.translate(ca * (d + w * 0.5), h / 2, sa * (d + w * 0.5)); addStatic(geo, shed); });
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.7, roughness: 0.4 });
  if (!TH.noPoles) for (const [x, z] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) { const g = new THREE.CylinderGeometry(0.1, 0.14, 9, 8); g.translate(x, 4.5, z); addStatic(g.toNonIndexed(), poleMat); g.dispose(); }

  // Fusion : un mesh par matériau
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false);
    const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
    if (mat !== shed && mat !== poleMat && mat !== neon && !passMats.has(mat) && !(mat.transparent && mat.opacity < 0.5)) solids.push(m);
    if (noShadow.has(mat)) m.castShadow = m.receiveShadow = false;
    geos.forEach(g => g.dispose());
  }

  /** Active / désactive un objet destructible (mesh + collision). */
  const setProp = (id, alive) => {
    const p = props.get(id); if (!p) return;
    p.collider.disabled = !alive;
    const { im, i, matrix } = p.collider.inst; im.setMatrixAt(i, alive ? matrix : zero); im.instanceMatrix.needsUpdate = true;
  };

  const holes = MAP.holes || [];
  const inHole = (x, z) => holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
  return { scene, sun, sunOffset: sun.position.clone(), colliders, solids, props, setProp, flashLight, inHole, spawns: MAP.spawns, groundMat: TH.groundMat || "asphalt", map: MAP };
}

// ---------- Objets à ramasser ----------
let bandageProto = null;
export function makeBandagePickup() {
  if (!bandageProto) {
    const tex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#f3f1ea"; g.fillRect(0, 0, w, h); g.fillStyle = "#d22b2b"; g.fillRect(w * 0.4, h * 0.18, w * 0.2, h * 0.64); g.fillRect(w * 0.18, h * 0.4, w * 0.64, h * 0.2); });
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.9 }));
    roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.15, 0);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 32), new THREE.MeshBasicMaterial({ color: 0x4fd18b, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = -0.33; glow.name = "glow";
    box.castShadow = roll.castShadow = true;
    g.add(box, roll, glow); bandageProto = g;
  }
  return bandageProto.clone();
}

// ---------- Scène du lobby ----------
export function buildLobbyStage() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e12);
  scene.fog = new THREE.Fog(0x0b0e12, 9, 24);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.55, metalness: 0.3 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.35, metalness: 0.7 }));
  pad.position.y = 0.06; pad.receiveShadow = true; scene.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0xf2b33d }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.125; scene.add(ring);

  const key = new THREE.SpotLight(0xffe6c4, 60, 20, 0.45, 0.6, 1.6);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; scene.add(key, key.target);
  const rim = new THREE.SpotLight(0x6fb6ff, 50, 20, 0.5, 0.7, 1.6); rim.position.set(-3, 4, -4); scene.add(rim, rim.target);
  const rim2 = new THREE.SpotLight(0xf2b33d, 25, 20, 0.5, 0.8, 1.6); rim2.position.set(4, 2, -3); scene.add(rim2, rim2.target);
  scene.add(new THREE.HemisphereLight(0x8899aa, 0x111111, 0.6));

  // Panneaux lumineux en arrière-plan
  const strip = new THREE.MeshBasicMaterial({ color: 0x23303d });
  for (let i = -4; i <= 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 6), strip);
    m.position.set(i * 1.6, 3, -7 - Math.abs(i) * 0.4); scene.add(m);
  }
  return { scene, ring, key };
}
