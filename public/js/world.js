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

export function buildPlayground(renderer) {
  const scene = new THREE.Scene();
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
  u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8; u.sunPosition.value.copy(sunDir);
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(0.1, 100, cubeRT).update(renderer, skyScene);
  scene.background = cubeRT.texture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyScene, 0.04).texture; scene.environmentIntensity = 0.55;
  pmrem.dispose(); sky.geometry.dispose(); sky.material.dispose();
  scene.fog = new THREE.Fog(0xb9c4cc, 60, 260);

  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.copy(sunDir).multiplyScalar(50); sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 120; // ombres autour du joueur
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x5b5246, 0.6));
  // Lumière réutilisable pour les flashs (explosions, tirs) : jamais ajoutée/retirée → pas de recompilation des shaders
  const flashLight = new THREE.PointLight(0xffa040, 0, 30, 1.6); scene.add(flashLight);

  // Sol avec des ouvertures (escaliers et trappe vers le souterrain)
  const shape = new THREE.Shape([new THREE.Vector2(-200, -200), new THREE.Vector2(200, -200), new THREE.Vector2(200, 200), new THREE.Vector2(-200, 200)]);
  for (const [x0, z0, x1, z1] of MAP.holes) shape.holes.push(new THREE.Path([new THREE.Vector2(x0, -z0), new THREE.Vector2(x0, -z1), new THREE.Vector2(x1, -z1), new THREE.Vector2(x1, -z0)]));
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(shape), groundMaterial());
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.matrixAutoUpdate = false; ground.updateMatrix();
  ground.material.map.repeat.set(0.1, 0.1);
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
  const wallMat = concreteMaterial(); wallMat.map.repeat.set(6, 1);
  const H = MAP.wall.height, T = MAP.wall.thick, S = HALF * 2 + T * 2;
  staticBox(0, 0, -HALF - T / 2, S, H, T, wallMat, "concrete", false);
  staticBox(0, 0, HALF + T / 2, S, H, T, wallMat, "concrete", false);
  staticBox(-HALF - T / 2, 0, 0, T, H, S, wallMat, "concrete", false);
  staticBox(HALF + T / 2, 0, 0, T, H, S, wallMat, "concrete", false);

  // Conteneurs maritimes (2,44 m de large, 2,59 m de haut)
  const COLORS = [0x2f5f8a, 0x9c2f24, 0x2e6b45, 0xb5762a, 0x6d6f73, 0x8a3b1f, 0x1f4f6e];
  const CW = 2.44, CH = 2.59;
  MAP.containers.forEach(([x, z, long, alongX, level, color], i) => {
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
  for (const b of MAP.boxes) {
    let m = looks[b.look] || looks.concrete;
    if (b.look === "container" || b.look === "containerRoof") { const cm = containerMaterials(parseInt(b.color, 16)); m = b.look === "container" ? cm.side : cm.roof; }
    staticBox((b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2, b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2], m, b.mat, b.climbable);
  }
  // néons du souterrain (décor lumineux, sans calcul d'éclairage)
  const neon = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });
  for (const d of MAP.decor) {
    const g = new THREE.BoxGeometry(d.max[0] - d.min[0], d.max[1] - d.min[1], d.max[2] - d.min[2]);
    g.translate((d.min[0] + d.max[0]) / 2, (d.min[1] + d.max[1]) / 2, (d.min[2] + d.max[2]) / 2); addStatic(g, neon);
  }
  // le souterrain est éclairé par une lumière d'ambiance (le soleil n'y entre pas grâce aux ombres)
  const under = new THREE.PointLight(0xffe2b0, 40, 45, 1.0); under.position.set(0, -1.2, 0); scene.add(under);

  // Caisses en bois (destructibles)
  const wood = new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#8a6a43"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.15})`; g.fillRect(0, y, w, 2); }
    speckle(g, w, h, 6000, 0.2);
    g.strokeStyle = "#5b4429"; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
    g.beginPath(); g.moveTo(9, 9); g.lineTo(w - 9, h - 9); g.stroke();
  }) });
  for (const c of MAP.crates) props.set(c.id, { type: "crate", collider: propBox(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, wood, "wood"), mat: wood });

  // Barrières béton (destructibles)
  const jersey = concreteMaterial();
  for (const b of MAP.barriers)
    props.set(b.id, { type: "barrier", collider: propBox(b.x, 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, jersey, "concrete"), mat: jersey });

  // Bidons d'essence : explosent quand on les frappe ou qu'on leur tire dessus
  const bm = barrelMaterials(), barrelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.92, 20);
  for (const g of MAP.barrels) {
    const col = propBox(g.x, 0, g.z, 0.6, 0.92, 0.6, [bm.side, bm.cap, bm.cap], "metal", "barrel", barrelGeo, Math.random() * Math.PI);
    props.set(g.id, { type: "barrel", collider: col, mat: bm.side });
  }
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const grp of groups.values()) {
    const im = new THREE.InstancedMesh(grp.geo, grp.material, grp.list.length);
    grp.list.forEach((it, i) => { im.setMatrixAt(i, it.matrix); it.col.inst = { im, i, matrix: it.matrix }; it.col.mesh = im; });
    im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); solids.push(im);
  }

  // Décor hors-map (entrepôts lointains, sans collision, fusionnés)
  const shed = new THREE.MeshStandardMaterial({ color: 0x7d8288, roughness: 0.8, metalness: 0.2 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, d = 70 + Math.random() * 50, w = 20 + Math.random() * 30, h = 8 + Math.random() * 14;
    const geo = new THREE.BoxGeometry(w, h, 18 + Math.random() * 20);
    geo.rotateY(-a); geo.translate(Math.cos(a) * d, h / 2, Math.sin(a) * d); addStatic(geo, shed);
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.7, roughness: 0.4 });
  for (const [x, z] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) { const g = new THREE.CylinderGeometry(0.1, 0.14, 9, 8); g.translate(x, 4.5, z); addStatic(g.toNonIndexed(), poleMat); g.dispose(); }

  // Fusion : un mesh par matériau
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false);
    const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
    if (mat !== shed && mat !== poleMat && mat !== neon) solids.push(m);
    if (mat === neon) m.castShadow = m.receiveShadow = false;
    geos.forEach(g => g.dispose());
  }

  /** Active / désactive un objet destructible (mesh + collision). */
  const setProp = (id, alive) => {
    const p = props.get(id); if (!p) return;
    p.collider.disabled = !alive;
    const { im, i, matrix } = p.collider.inst; im.setMatrixAt(i, alive ? matrix : zero); im.instanceMatrix.needsUpdate = true;
  };

  const inHole = (x, z) => MAP.holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
  return { scene, sun, sunOffset: sun.position.clone(), colliders, solids, props, setProp, flashLight, inHole, spawns: MAP.spawns };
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
