// Construction des décors : la map Playground (conteneurs) et la scène du lobby.
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";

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

function groundMaterial() {
  const map = canvasTex(1024, 1024, (g, w, h) => {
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
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
}

function concreteMaterial() {
  const map = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#8d8a82"; g.fillRect(0, 0, w, h); speckle(g, w, h, 20000, 0.2); speckle(g, w, h, 8000, 0.15, true);
    for (let x = 0; x < w; x += 128) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x, 0, 2, h); }
    const dirt = g.createLinearGradient(0, h, 0, 0); dirt.addColorStop(0, "rgba(50,45,35,0.5)"); dirt.addColorStop(0.4, "rgba(50,45,35,0)");
    g.fillStyle = dirt; g.fillRect(0, 0, w, h);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
}

// ---------- Map Playground ----------
export let MAP = null;
export async function loadMapData() { MAP = await (await fetch("data/map.json")).json(); return MAP; }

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

export function buildPlayground(renderer) {
  const scene = new THREE.Scene();
  const colliders = [];   // boîtes alignées { min, max, mat, climbable, disabled, mesh }
  const solids = [];      // meshes pour la collision caméra
  const props = new Map(); // id -> { type, collider, mesh, mats }
  const HALF = MAP.half;

  // Ciel physique + lumière du soleil
  const sky = new Sky(); sky.scale.setScalar(3000); scene.add(sky);
  const u = sky.material.uniforms;
  u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(135));
  u.sunPosition.value.copy(sunDir);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); const skyCopy = new Sky(); skyCopy.scale.setScalar(50); skyCopy.material.uniforms.sunPosition.value.copy(sunDir);
  skyCopy.material.uniforms.turbidity.value = 6; envScene.add(skyCopy);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture; scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog(0xb9c4cc, 60, 260);

  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 160;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x5b5246, 0.6));

  // Sol
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), groundMaterial());
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  ground.material.map.repeat.set(40, 40);
  scene.add(ground);

  const addBox = (cx, cy, cz, sx, sy, sz, material, mat = "concrete", climbable = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
    m.position.set(cx, cy + sy / 2, cz); m.castShadow = m.receiveShadow = true; scene.add(m);
    const col = { min: new THREE.Vector3(cx - sx / 2, cy, cz - sz / 2), max: new THREE.Vector3(cx + sx / 2, cy + sy, cz + sz / 2), mat, climbable, disabled: false, mesh: m };
    colliders.push(col); solids.push(m);
    return col;
  };

  // Murs d'enceinte en béton (non escaladables)
  const wallMat = concreteMaterial(); wallMat.map.repeat.set(6, 1);
  const H = MAP.wall.height, T = MAP.wall.thick, S = HALF * 2 + T * 2;
  addBox(0, 0, -HALF - T / 2, S, H, T, wallMat, "concrete", false);
  addBox(0, 0, HALF + T / 2, S, H, T, wallMat, "concrete", false);
  addBox(-HALF - T / 2, 0, 0, T, H, S, wallMat, "concrete", false);
  addBox(HALF + T / 2, 0, 0, T, H, S, wallMat, "concrete", false);

  // Conteneurs maritimes (2,44 m de large, 2,59 m de haut)
  const COLORS = [0x2f5f8a, 0x9c2f24, 0x2e6b45, 0xb5762a, 0x6d6f73, 0x8a3b1f, 0x1f4f6e];
  const CW = 2.44, CH = 2.59;
  for (const [x, z, long, alongX, level, color] of MAP.containers) {
    const len = long ? 12.19 : 6.06, hex = color ? parseInt(color, 16) : COLORS[Math.floor(Math.random() * COLORS.length)];
    const mats = containerMaterials(hex);
    addBox(x, level * CH, z, alongX ? len : CW, CH, alongX ? CW : len, [mats.side, mats.side, mats.roof, mats.roof, mats.side, mats.side], "metal");
  }

  // Caisses en bois (destructibles)
  const wood = new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#8a6a43"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.15})`; g.fillRect(0, y, w, 2); }
    speckle(g, w, h, 6000, 0.2);
    g.strokeStyle = "#5b4429"; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
    g.beginPath(); g.moveTo(9, 9); g.lineTo(w - 9, h - 9); g.stroke();
  }) });
  for (const c of MAP.crates) props.set(c.id, { type: "crate", collider: addBox(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, wood, "wood"), mat: wood });

  // Barrières béton (destructibles)
  const jersey = concreteMaterial();
  for (const b of MAP.barriers)
    props.set(b.id, { type: "barrier", collider: addBox(b.x, 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, jersey, "concrete"), mat: jersey });

  // Bidons d'essence : explosent quand on les frappe
  const bm = barrelMaterials(), barrelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.92, 24);
  for (const g of MAP.barrels) {
    const col = addBox(g.x, 0, g.z, 0.6, 0.92, 0.6, bm.side, "metal");
    col.mesh.geometry.dispose(); col.mesh.geometry = barrelGeo; col.mesh.material = [bm.side, bm.cap, bm.cap];
    col.mesh.rotation.y = Math.random() * Math.PI;
    props.set(g.id, { type: "barrel", collider: col, mat: bm.side });
  }

  // Décor hors-map (entrepôts lointains, sans collision)
  const shed = new THREE.MeshStandardMaterial({ color: 0x7d8288, roughness: 0.8, metalness: 0.2 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, d = 70 + Math.random() * 50, w = 20 + Math.random() * 30, h = 8 + Math.random() * 14;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 18 + Math.random() * 20), shed);
    m.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); m.rotation.y = -a; scene.add(m);
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.7, roughness: 0.4 });
  for (const [x, z] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 9, 8), poleMat); p.position.set(x, 4.5, z); p.castShadow = true; scene.add(p);
  }

  /** Active / désactive un objet destructible (mesh + collision). */
  const setProp = (id, alive) => {
    const p = props.get(id); if (!p) return;
    p.collider.disabled = !alive; p.collider.mesh.visible = alive;
    const i = solids.indexOf(p.collider.mesh);
    if (!alive && i >= 0) solids.splice(i, 1); else if (alive && i < 0) solids.push(p.collider.mesh);
  };

  return { scene, sun, sunOffset: sun.position.clone(), colliders, solids, props, setProp, spawns: MAP.spawns };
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
