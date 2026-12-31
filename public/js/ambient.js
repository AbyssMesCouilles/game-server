// Vie des cartes, côté affichage : animaux (poules, corbeaux, mouettes, pigeons, cerfs), feux de camp et bidons enflammés
// des personnages, explosions lointaines sur le front, gyrophares… Purement décoratif (aucune collision), léger :
// peu d'objets, animés seulement quand ils sont près de la caméra. Le Conteneur reste sans vie.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { batchFor } from "./spriteBatch.js";
import { AnimauxLot } from "./animauxLot.js";

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
let glowTex = null;
const glow = () => glowTex ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
// Sprites groupés (un appel de dessin par lot pour tous les feux et fumées de la carte ; avant : un par sprite, ~100 en
// Décharge). Leur position est en coordonnées monde : celle du groupe parent + le décalage local.
const sprite = (scene, root, color, size, blend = THREE.AdditiveBlending, op = 1, fog = true) => { const s = batchFor(scene, glow(), blend, fog, fog ? 0 : -1).add(color, op, root); s.scale.setScalar(size); (root.userData.sprites ||= []).push(s); return s; };
const dropSprites = root => { for (const s of root.userData.sprites || []) s.removeFromParent(); root.userData.sprites = []; };

// ---------- animaux ----------
/** Poule : picore, fait quelques pas, s'enfuit quand on s'approche. */
function chicken(x, z, white = Math.random() < 0.6) {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(white ? 0xf4f0e6 : 0x8a4a22)); body.scale.set(0.85, 0.85, 1.15); body.position.y = 0.24; g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.36, 0.14); g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), body.material));
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.07), mat(0xd8282c)); comb.position.set(0, 0.07, 0); head.add(comb);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 6), mat(0xf2b33d)); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.005, 0.08); head.add(beak);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 4), mat(0xf2b33d)); l.position.set(s * 0.05, 0.07, 0); g.add(l); }
  g.position.set(x, 0, z); g.rotation.y = Math.random() * 6.28; g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const home = new THREE.Vector3(x, 0, z), goal = home.clone(); let t = Math.random() * 5, wait = Math.random() * 3, flee = 0;
  return { root: g, animal: true, update(dt, cam, players) {
    t += dt; wait -= dt;
    for (const p of players) if (Math.hypot(p.x - g.position.x, p.z - g.position.z) < 2.2) { flee = 1.2; goal.set(g.position.x - (p.x - g.position.x) * 2, 0, g.position.z - (p.z - g.position.z) * 2); }
    if (wait <= 0 && flee <= 0) { goal.set(home.x + (Math.random() - 0.5) * 6, 0, home.z + (Math.random() - 0.5) * 6); wait = 2 + Math.random() * 4; }
    const dx = goal.x - g.position.x, dz = goal.z - g.position.z, d = Math.hypot(dx, dz), sp = flee > 0 ? 3.2 : 0.7;
    if (d > 0.15) { g.rotation.y = Math.atan2(dx, dz); const k = Math.min(d, sp * dt); g.position.x += dx / d * k; g.position.z += dz / d * k; g.position.y = Math.abs(Math.sin(t * 14)) * 0.03; head.rotation.x = 0; }
    else { g.position.y = 0; head.rotation.x = Math.max(0, Math.sin(t * 5)) ** 3 * 1.1; } // picore
    flee -= dt;
  } };
}
/** Oiseau en vol (corbeau, mouette, pigeon) : tourne en cercle au-dessus d'un point, ailes qui battent. */
function bird(cx, cz, { color = 0x111111, y = 10, r = 8, speed = 0.5, size = 1 } = {}) {
  const g = new THREE.Group(), m = mat(color, { roughness: 0.9 }), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * size, 0.18 * size, 4, 6), m); body.rotation.x = Math.PI / 2; g.add(body);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(), p = new THREE.Mesh(new THREE.BoxGeometry(0.38 * size, 0.01, 0.14 * size), m); p.position.x = s * 0.19 * size; w.add(p); g.add(w); return w; });
  let a = Math.random() * 6.28, t = Math.random() * 3; const dir = Math.random() < 0.5 ? 1 : -1, yy = y + Math.random() * 3, rr = r * (0.7 + Math.random() * 0.6);
  return { root: g, animal: true, update(dt) {
    t += dt; a += dir * speed * dt;
    g.position.set(cx + Math.cos(a) * rr, yy + Math.sin(t * 0.7) * 0.6, cz + Math.sin(a) * rr); g.rotation.y = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
    const f = Math.sin(t * (Math.sin(t * 0.3) > 0.4 ? 3 : 11)) * 0.7; wings[0].rotation.z = f; wings[1].rotation.z = -f; // plane, puis bat des ailes
  } };
}
/** Pigeon au sol : picore, s'envole si on s'approche, puis revient se poser. */
function pigeon(x, z) {
  const P = bird(x, z, { color: 0x6a6e78, y: 0, r: 0.01, size: 0.8 }), g = P.root, home = new THREE.Vector3(x, 0, z), [body, w0, w1] = g.children; let fly = 0, t = Math.random() * 4;
  g.position.copy(home);
  return { root: g, animal: true, update(dt, cam, players) {
    t += dt;
    if (fly <= 0 && players.some(p => Math.hypot(p.x - home.x, p.z - home.z) < 3)) fly = 6;
    if (fly > 0) { // s'envole en spirale, puis revient se poser
      fly -= dt; const up = Math.min(1, (6 - fly) / 1.5) * Math.min(1, fly / 1.5), a = t * 2;
      g.position.set(home.x + Math.cos(a) * 3 * up, 0.06 + up * 6, home.z + Math.sin(a) * 3 * up); g.rotation.y = -a; const f = Math.sin(t * 16) * 0.8; w0.rotation.z = f; w1.rotation.z = -f; body.rotation.x = Math.PI / 2; return;
    }
    g.position.set(home.x, 0.06, home.z); g.rotation.y += Math.sin(t * 0.7) * dt; w0.rotation.z = w1.rotation.z = 0; body.rotation.x = Math.PI / 2 + Math.max(0, Math.sin(t * 6)) ** 3 * 0.6;
  } };
}

// ---------- accessoires des personnages ----------
/** Feu (feu de camp ou bidon enflammé) : flammes, braises, lueur qui vacille. */
/** Objets tenus par les habitants assis (journal, livre, tasse), devant leurs mains : un lot par sorte et par partie, donc
 *  trois dessins au plus. Avant : un ou deux par habitant, même derrière un mur. */
const lots = new WeakMap(), TENUS = ["journal", "livre", "tasse"], FORMES = {};
let JOURNAL = null;
function forme(kind) {
  if (FORMES[kind]) return FORMES[kind];
  const poids = new THREE.Matrix4().makeRotationX(kind === "tasse" ? 0 : -0.35).setPosition(0, 0.98, -0.5);
  if (kind === "tasse") return FORMES.tasse = { g: new THREE.CylinderGeometry(0.035, 0.03, 0.08, 10).translate(-0.05, -0.04, 0.02).applyMatrix4(poids), m: mat(0xf4f1ea) };
  if (kind === "journal") { const c = document.createElement("canvas"); c.width = 128; c.height = 96; const x = c.getContext("2d"); x.fillStyle = "#e9e4d6"; x.fillRect(0, 0, 128, 96); x.fillStyle = "#2b2a28"; x.font = "bold 13px serif"; x.fillText("LE MATIN", 4, 14); x.fillText("CIEL ROSE", 68, 14); x.fillStyle = "#8d8a82"; for (let a = 0; a < 4; a++) for (let b = 0; b < 12; b++) if (a !== 1 || b > 6) x.fillRect(4 + a * 31, 22 + b * 6, 24 + (b * 7 + a) % 4, 2); x.fillStyle = "#b5a48f"; x.fillRect(35, 22, 26, 38); JOURNAL = new THREE.CanvasTexture(c); JOURNAL.colorSpace = THREE.SRGBColorSpace; }
  const W = kind === "journal" ? 0.29 : 0.13, H = kind === "journal" ? 0.38 : 0.19, pages = [-1, 1].map(s => {
    const q = new THREE.PlaneGeometry(W, H), u = q.attributes.uv; for (let n = 0; n < 4; n++) u.setX(n, (s < 0 ? 0 : 0.5) + u.getX(n) * 0.5);
    return q.rotateY(-s * 0.32).translate(s * W * 0.48, 0, 0.03).applyMatrix4(poids);
  });
  return FORMES[kind] = { g: mergeGeometries(pages), m: kind === "journal" ? new THREE.MeshStandardMaterial({ map: JOURNAL, roughness: 0.95, side: THREE.DoubleSide }) : mat(0x8a3f3a, { side: THREE.DoubleSide }) };
}
/** Pendant le chargement : les lots existent avant la compilation des matières. */
export function prepareTenus(scene, sortes = TENUS) {
  const L = lots.get(scene) || {}; lots.set(scene, L);
  for (const k of sortes) if (!L[k] && TENUS.includes(k)) {
    const F = forme(k), m = L[k] = new THREE.InstancedMesh(F.g, F.m, 128); m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.montres = []; scene.add(m);
  }
  return L;
}
export function rangeTenus(scene) { for (const m of Object.values(lots.get(scene) || {})) { m.removeFromParent(); m.dispose(); m.geometry.dispose(); } lots.delete(scene); }
function tenu(kind, scene) {
  const g = new THREE.Object3D(), lot = prepareTenus(scene, [kind])[kind]; let on = false;
  const montre = v => {
    if (v === on || v && lot.montres.length >= 128) return; const l = lot.montres; on = v;
    if (v) { g.updateMatrixWorld(); lot.setMatrixAt(l.push(g) - 1, g.matrixWorld); }
    else { const i = l.indexOf(g), d = l.pop(); if (d !== g) { l[i] = d; lot.setMatrixAt(i, d.matrixWorld); } }
    lot.count = l.length; lot.visible = l.length > 0; lot.instanceMatrix.needsUpdate = true;
  };
  return { root: g, update(_dt, act) { montre(act === "read" || act === "eat" || act === "chat"); }, cache() { montre(false); }, dispose() { montre(false); } };
}
export function makeFire(kind, scene) {
  if (kind === "journal" || kind === "livre" || kind === "tasse") return tenu(kind, scene);
  const g = new THREE.Group();
  if (kind === "barrel") { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14, 1, true), mat(0x5a3a22, { roughness: 0.95, metalness: 0.4, side: THREE.DoubleSide })); b.position.y = 0.45; b.castShadow = true; g.add(b); }
  else { for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 6), mat(0x4a3020)); l.rotation.set(Math.PI / 2 - 0.25, i / 5 * 6.28, 0); l.position.y = 0.1; g.add(l); } for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09), mat(0x6a6a6e)); s.position.set(Math.cos(i / 8 * 6.28) * 0.45, 0.05, Math.sin(i / 8 * 6.28) * 0.45); g.add(s); } }
  const top = kind === "barrel" ? 0.9 : 0.15, flames = [];
  for (let i = 0; i < 6; i++) { const s = sprite(scene, g, i % 2 ? 0xffa030 : 0xff6a10, 0.5, THREE.AdditiveBlending, 0.9); flames.push({ s, p: Math.random(), x: (Math.random() - 0.5) * 0.25, z: (Math.random() - 0.5) * 0.25 }); }
  const halo = sprite(scene, g, 0xff8a30, 3.2, THREE.AdditiveBlending, 0.25), o = g.position;
  return { root: g, update(dt) { for (const f of flames) { f.p += dt * 1.6; if (f.p > 1) { f.p -= 1; f.x = (Math.random() - 0.5) * 0.25; f.z = (Math.random() - 0.5) * 0.25; } f.s.position.set(o.x + f.x * (1 - f.p), o.y + top + f.p * 0.8, o.z + f.z * (1 - f.p)); f.s.scale.setScalar(0.55 * (1 - f.p * 0.7)); f.s.material.opacity = 0.9 * (1 - f.p); } halo.position.set(o.x, o.y + top + 0.4, o.z); halo.material.opacity = 0.2 + Math.random() * 0.08; }, dispose() { dropSprites(g); } };
}

// ---------- effets de carte ----------
/** Explosions lointaines (front) : éclair, boule de feu, colonne de fumée qui monte, grondement. */
function warFront(scene, half, audio) {
  const items = [], cols = [];
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + 0.5, x = Math.cos(a) * (half + 25), z = Math.sin(a) * (half + 25), g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); const puffs = [];
    for (let k = 0; k < 7; k++) { const s = sprite(scene, g, 0x3a3836, 9, THREE.NormalBlending, 0.5); puffs.push({ s, p: k / 7 }); } cols.push({ g, puffs }); }
  let next = 3;
  return { update(dt) {
    for (const c of cols) for (const p of c.puffs) { p.p = (p.p + dt * 0.04) % 1; const o = c.g.position; p.s.position.set(o.x + Math.sin(p.p * 9) * 2, p.p * 40, o.z + Math.cos(p.p * 7) * 2); p.s.scale.setScalar(6 + p.p * 18); p.s.material.opacity = 0.45 * Math.min(1, p.p * 6) * (1 - p.p); }
    next -= dt; if (next <= 0) { next = 5 + Math.random() * 8; const a = Math.random() * 6.28, d = half + 15 + Math.random() * 25, at = new THREE.Vector3(Math.cos(a) * d, 2, Math.sin(a) * d);
      const f = batchFor(scene, glow(), THREE.AdditiveBlending).add(0xffb060, 1); f.scale.setScalar(1); f.position.copy(at); items.push({ f, t: 0 }); audio?.play("explosion", { vol: 0.18, far: true }); }
    for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; it.t += dt; const k = it.t / 1.4; it.f.scale.setScalar(4 + k * 26); it.f.material.opacity = Math.max(0, 1 - k); it.f.position.y = 2 + k * 6; if (k >= 1) { it.f.removeFromParent(); items.splice(i, 1); } }
  }, dispose() { for (const c of cols) { c.g.removeFromParent(); dropSprites(c.g); } for (const it of items) it.f.removeFromParent(); } };
}
/** Gyrophare orange qui tourne (centrale, chantier). */
function beacon(scene, x, y, z, color = 0xff8a10) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, transparent: true, opacity: 0.9 })));
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.rotation.z = Math.PI / 2; beam.position.x = 1.5; const pivot = new THREE.Group(); pivot.add(beam); g.add(pivot); const s = sprite(scene, g, color, 1.2, THREE.AdditiveBlending, 0.7); s.position.set(x, y, z);
  return { root: g, update(dt) { pivot.rotation.y += dt * 4; s.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(pivot.rotation.y)); }, dispose() { dropSprites(g); } };
}

/** Colonne de fumée noire qui monte (incendie lointain). */
function smokeColumn(scene, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); const puffs = [];
  for (let i = 0; i < 9; i++) { const s = sprite(scene, g, 0x16100e, 14, THREE.NormalBlending, 0.6, false); puffs.push({ s, p: i / 9 }); }
  const base = sprite(scene, g, 0xff5a1a, 22, THREE.AdditiveBlending, 0.5, false); base.position.set(x, 3, z);
  return { root: g, far: true, update(dt) { for (const P of puffs) { P.p += dt * 0.04; if (P.p > 1) P.p -= 1; P.s.position.set(x + Math.sin(P.p * 6) * 4 + P.p * 10, 6 + P.p * 70, z + Math.cos(P.p * 5) * 3); P.s.scale.setScalar(10 + P.p * 40); P.s.material.opacity = 0.65 * (1 - P.p); } base.material.opacity = 0.4 + Math.random() * 0.15; }, dispose() { dropSprites(g); } };
}

// ---------- par carte ----------
const SPOTS = {
  farm: w => [...[[22, -28], [24, -26], [27, -29], [25, -30], [21, -25], [28, -26], [23, -31]].map(([x, z]) => chicken(x, z)), ...[[-14, -14], [-13, -10], [-15, -11]].map(([x, z]) => chicken(x, z, false)), bird(10, 0, { color: 0x222222, y: 14, r: 14 }), bird(-10, 20, { color: 0x222222, y: 16, r: 10 })],
  village: w => [...[[10, 27], [12, 30], [9, 31], [13, 28], [11, 32]].map(([x, z]) => chicken(x, z)), ...[[-20, 0], [5, -5], [25, 10]].map(([x, z], i) => bird(x, z, { color: 0x333333, y: 13 + i, r: 9 }))],
  forest: w => [...[[0, 5], [20, -10], [-25, 30], [30, 30], [-30, -20]].map(([x, z], i) => bird(x, z, { color: 0x2a2a2a, y: 15 + i, r: 10 + i * 2, speed: 0.6 }))],
  cemetery: w => [...[[0, 10], [0, 10], [0, 10], [-20, -20], [-20, -20], [25, 20]].map(([x, z]) => bird(x, z, { color: 0x0a0a0c, y: 9, r: 7, speed: 0.45 }))],
  postapo: w => [...[[0, 0], [0, 0], [10, 20], [-25, -20], [-25, -20]].map(([x, z]) => bird(x, z, { color: 0x0a0a0c, y: 12, r: 9, speed: 0.4 }))],
  harbor: w => [...Array.from({ length: 8 }, (_, i) => bird(-30 + (i % 4) * 20, 42 + (i % 2) * 8, { color: 0xf4f4f4, y: 9 + (i % 3) * 2, r: 7, speed: 0.55, size: 1.3 }))],
  city: w => [...[[0, 37], [1, 38], [-1, 39], [0.5, 40], [-36, 3], [-35, -1], [-37, 0.5], [39, 37], [40, 38]].map(([x, z]) => pigeon(x, z)), bird(0, 0, { color: 0x555555, y: 22, r: 16 })],
  nuclear: sc => [beacon(sc, -34, 3.2, 14), beacon(sc, 33, 3.2, 42), beacon(sc, -12, 3.2, -38), beacon(sc, 51, 3.2, 13)],
  construction: sc => [beacon(sc, -24, 2.6, -10), beacon(sc, 21, 2.6, -3), beacon(sc, 1, 2.6, -31), bird(0, 0, { color: 0x444444, y: 20, r: 12 })],
  nightparking: sc => [beacon(sc, -41, 1.6, -32, 0x2a6aff), beacon(sc, -39.6, 1.6, -32, 0xff2a2a)],
  war: w => [bird(0, 0, { color: 0x111111, y: 18, r: 20, speed: 0.3 }), bird(-20, 10, { color: 0x111111, y: 20, r: 14, speed: 0.35 })],
  // Décharge : bidons enflammés autour du cercle (hors des couloirs des zombies), corbeaux, colonnes de fumée au loin
  decharge: sc => {
    const out = [], gates = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
    const inCor = (x, z) => gates.some(a => { const al = x * Math.cos(a) + z * Math.sin(a), lat = -x * Math.sin(a) + z * Math.cos(a); return al > 0 && Math.abs(lat) < 5.5; });
    for (const [deg, r] of [[-30, 27], [90, 27], [210, 27], [-55, 35], [115, 34], [185, 36], [10, 36], [255, 33]]) {
      const a = deg / 180 * Math.PI, x = Math.cos(a) * r, z = Math.sin(a) * r; if (inCor(x, z)) continue;
      const f = makeFire("barrel", sc); f.root.position.set(x, 0, z); out.push(f);
    }
    for (let i = 0; i < 5; i++) out.push(bird(0, 0, { color: 0x0a0a0c, y: 16 + i * 2, r: 12 + i * 4, speed: 0.3 + i * 0.05 }));
    for (const [x, z] of [[-70, -40], [60, -65], [75, 45], [-55, 70]]) out.push(smokeColumn(sc, x, z));
    return out;
  },
};

/** Vie décorative de la carte : animaux, gyrophares, front lointain. update(dt, positionCaméra, joueurs) à chaque image. */
export function buildAmbient(mapId, scene, half, audio, renderer = null) {
  if (!mapId || mapId === "conteneur") return null;
  const list = (SPOTS[mapId]?.(scene) || []).filter(Boolean), betes = list.filter(o => o.animal);
  const lot = betes.length && AnimauxLot.ok(renderer) ? new AnimauxLot(scene, betes) : null; // un seul envoi pour tous les animaux
  for (const o of list) if (!lot || !o.animal) scene.add(o.root);
  const front = mapId === "war" ? warFront(scene, half || 58, audio) : null;
  let acc = 0;
  return {
    lot,
    update(dt, cam, players) {
      acc += dt; if (acc < 1 / 45) return; const step = acc; acc = 0; // 45 fois par seconde au plus
      for (const o of list) { if (cam && !o.far && o.root.position.distanceToSquared(cam) > 8100) { o.root.visible = o.vu = false; continue; } o.root.visible = o.vu = true; o.update(step, cam, players); }
      lot?.range();
      front?.update(step);
    },
    dispose() { lot?.dispose(); for (const o of list) { o.dispose?.(); o.root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); o.root.removeFromParent(); } front?.dispose(); },
  };
}
