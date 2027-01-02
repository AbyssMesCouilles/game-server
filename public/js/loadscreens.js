// Écrans de chargement personnalisables : chaque écran est une petite scène 3D (vrais personnages du jeu, poses d'emotes,
// décor, lumières) rendue une seule fois en 1920×1080 avec anticrénelage, retouchée (vignette, grain, lueur, titre),
// puis gardée en mémoire et sur le disque. « default » = la photo de la carte (comportement d'origine).
import { atelierProp } from "./sugarAtelierSacs.js";
import { ecrans as v3Ecrans } from "./vague3/ecrans.js";
import * as THREE from "three";
import { Character } from "./character.js";
import { preview } from "./previews.js";
import { cacheGet, cacheKeys, cachePut } from "./diskcache.js";
import { compileOffscreen } from "./warmup.js";
import LOADINGS from "../../shared/loadings.json";
import { ZombieModel, poseHuman, posePig, ST as ZST } from "./zombies.js";
export { LOADINGS };

const W = 1920, H = 1080, VER = "ld4";
const cache = new Map(), wait = new Map();
let queue = Promise.resolve();

// ---------- petits décors ----------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const glowM = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
function mesh(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; return o; }
function gradientTex(stops, w = 4, h = 512, radial = false) {
  const c = document.createElement("canvas"); c.width = radial ? 512 : w; c.height = h; const g = c.getContext("2d");
  const gr = radial ? g.createRadialGradient(256, h * 0.75, 10, 256, h * 0.75, h) : g.createLinearGradient(0, 0, 0, h);
  stops.forEach(([k, col]) => gr.addColorStop(k, col)); g.fillStyle = gr; g.fillRect(0, 0, c.width, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowSprite(color, size, opacity = 1) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity })); s.scale.setScalar(size); return s;
}
function shadowBlob(x, z, r = 0.55) {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); return m;
}
const container = (x, y, z, color, ry = 0) => mesh(new THREE.BoxGeometry(6.06, 2.59, 2.44), mat(color, { roughness: 0.55, metalness: 0.35 }), x, y + 1.295, z, 0, ry);
const crate = (x, y, z, s = 1.1) => mesh(new THREE.BoxGeometry(s, s, s), mat(0x8a6a43, { roughness: 0.85 }), x, y + s / 2, z, 0, Math.random());
function palm(x, z, h = 6) { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.16, 0.24, h, 8), mat(0x8a6a48), x, h / 2, z, 0, 0, 0.08)); for (let i = 0; i < 7; i++) { const l = mesh(new THREE.ConeGeometry(0.5, 2.8, 4), mat(0x2e8a3a), x + Math.cos(i) * 1.1, h + 0.1, z + Math.sin(i) * 1.1, 0, -i, Math.PI / 2 - 0.4); l.scale.z = 0.25; l.rotation.y = -i; g.add(l); } return g; }
function cactus(x, z, h = 2.2) { const g = new THREE.Group(), m = mat(0x3a7a3a); g.add(mesh(new THREE.CapsuleGeometry(0.25, h, 6, 10), m, x, h / 2 + 0.2, z)); for (const s of [-1, 1]) { g.add(mesh(new THREE.CapsuleGeometry(0.14, 0.5, 6, 8), m, x + s * 0.42, h * 0.55, z, 0, 0, s * 1.2)); g.add(mesh(new THREE.CapsuleGeometry(0.12, 0.5, 6, 8), m, x + s * 0.62, h * 0.7 + 0.25, z)); } return g; }
function grave(x, z, ry = 0) { const g = new THREE.Group(), m = mat(0x6a6a70, { roughness: 0.95 }); g.add(mesh(new THREE.BoxGeometry(0.7, 1.0, 0.18), m, x, 0.5, z, 0, ry)); g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 16, 1, false, 0, Math.PI), m, x, 1.0, z, Math.PI / 2, 0, ry)); return g; }
function snowman(x, z) { const g = new THREE.Group(), w = mat(0xf4f8fc, { roughness: 0.9 }); g.add(mesh(new THREE.SphereGeometry(0.55, 16, 12), w, x, 0.5, z), mesh(new THREE.SphereGeometry(0.4, 16, 12), w, x, 1.2, z), mesh(new THREE.SphereGeometry(0.28, 16, 12), w, x, 1.75, z), mesh(new THREE.ConeGeometry(0.05, 0.25, 8), mat(0xff7a1a), x, 1.75, z + 0.32, Math.PI / 2)); return g; }
function blossom(x, z) { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 8), mat(0x4a2a1a), x, 1.6, z, 0, 0, 0.12)); for (let i = 0; i < 9; i++) g.add(mesh(new THREE.SphereGeometry(0.9 + (i % 3) * 0.25, 12, 10), mat(i % 2 ? 0xffb0c8 : 0xff8ab0, { roughness: 0.9 }), x + Math.cos(i * 0.7) * 1.3, 3.4 + Math.sin(i * 1.3) * 0.5, z + Math.sin(i * 0.7) * 1.1)); return g; }
function van(x, z, ry = 0) { const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(2.1, 2.0, 4.8), mat(0x2a2d33, { roughness: 0.4, metalness: 0.4 }), x, 1.2, z, 0, ry)); for (const [dx, dz] of [[-1, -1.6], [1, -1.6], [-1, 1.6], [1, 1.6]]) { const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 16), mat(0x111111), 0, 0.38, 0, 0, 0, Math.PI / 2); const p = new THREE.Vector3(dx, 0, dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); w.position.set(x + p.x, 0.38, z + p.z); w.rotation.y = ry; g.add(w); } return g; }
function discoBall(y) { const g = new THREE.Group(); g.add(mesh(new THREE.IcosahedronGeometry(0.55, 2), mat(0xe8eef4, { metalness: 0.35, roughness: 0.2, flatShading: true, emissive: 0x8a8aa0, emissiveIntensity: 0.7 }), 0, y, -2)); g.add(glowSprite(0xffffff, 2.2, 0.55).translateY(y).translateZ(-2)); for (let i = 0; i < 26; i++) g.add(glowSprite([0xff3ab8, 0x3affea, 0xffe14a][i % 3], 0.18, 0.9).translateX((Math.random() - 0.5) * 12).translateY(Math.random() * 5).translateZ(-5 - Math.random() * 3)); return g; }
function beam(color, x, z, rz) { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); const b = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 24, 1, true), m); b.position.set(x, 4.5, z); b.rotation.z = rz; return b; }
function hexPortal(y) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.3 + i * 0.35, 0.05, 6, 6), glowM(i % 2 ? 0xff6ad5 : 0x7af0ff, 2.5)); r.position.set(0, y, -4); r.rotation.z = Math.PI / 6 + i * 0.1; g.add(r); } g.add(glowSprite(0x7af0ff, 8, 0.6).translateY(y).translateZ(-4.2)); return g; }
function moneyRain(n) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x5ab86a, side: THREE.DoubleSide, roughness: 0.8 }); for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.14), m); b.position.set((Math.random() - 0.5) * 6, 0.3 + Math.random() * 3.2, (Math.random() - 0.5) * 3); b.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.add(b); } return g; }
function flakes(n, color = 0xffffff, size = 0.06) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color }); for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(size * (0.5 + Math.random()), 6, 4), m); s.position.set((Math.random() - 0.5) * 16, Math.random() * 7, -6 + Math.random() * 10); g.add(s); } return g; }
function stars(n) { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - 0.1, r = 60; p.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + 5, Math.sin(a) * Math.cos(e) * r - 20], i * 3); } g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, sizeAttenuation: true })); }

/** Zombie de la Décharge figé dans une pose (pour les écrans de chargement). */
function zombie(type, x, z, ry, st = 1, t = 0.6, lost = 0) {
  const m = new ZombieModel(type, Math.floor(x * 7 + z * 3) & 7); m.root.position.set(x, 0, z); m.root.rotation.y = ry; if (lost) m.setLost(lost);
  const A = { t, phase: t * 3, speed: st === 2 ? 5 : 1.2, st, k: 0.8, seed: (Math.abs(x * 13 + z) % 1), atkT: -1, atkDur: 1, flinch: 0, fx: 0, fz: 0, snap: true };
  for (let i = 0; i < 4; i++) (type === "pig" ? posePig : poseHuman)(m, A, 1);
  m.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); return m.root;
}
function junk(x, z, s = 1) { const g = new THREE.Group(), cols = [0x6a3a22, 0x4a3a30, 0x7a5a3a, 0x3a3a38]; for (let i = 0; i < 9; i++) g.add(mesh(new THREE.BoxGeometry((0.6 + Math.random()) * s, (0.3 + Math.random() * 0.6) * s, (0.5 + Math.random()) * s), mat(cols[i % 4], { roughness: 0.7, metalness: 0.4 }), x + (Math.random() - 0.5) * 2.4 * s, (0.2 + Math.random() * 1.4) * s, z + (Math.random() - 0.5) * 2 * s, Math.random(), Math.random() * 3, Math.random())); return g; }
function fireBarrel(x, z) { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), mat(0x4a2a1a, { metalness: 0.5 }), x, 0.45, z)); g.add(glowSprite(0xff7a20, 1.6, 0.9).translateX(x).translateY(1.15).translateZ(z), glowSprite(0xff3a10, 4, 0.35).translateX(x).translateY(1.3).translateZ(z)); return g; }

// ---------- décors de la Saison 1 « Ciel de sucre » ----------
const PINK = 0xff9cc4, MINT = 0x8fe0d0, CREAM = 0xfff6ee, GOLD = 0xf2c25a, SKY = 0x5cc2e2;
/** Bancs de nuages : boules écrasées, une instance par boule. L : [x, y, z, largeur, hauteur, profondeur] ; cols : du bas vers le haut. */
/** Objet de l'atelier agrandi en décor (de face), posé au sol si y est absent. */
function giant(id, x, y, z, s, ry = 0, rz = 0) {
  const g = atelierProp(id); g.scale.setScalar(s); g.rotation.set(0, Math.PI + ry, rz);
  if (y == null) y = -new THREE.Box3().setFromObject(g).min.y;
  g.position.set(x, y, z); return g;
}
function clouds(L, cols = [0xffa9c9, 0xffd3e2, 0xfffaf6], glow = 0.12) {
  const per = 17, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 22, 16), mat(0xffffff, { roughness: 1, emissive: 0xffc4dc, emissiveIntensity: glow }), L.length * per), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), d = new THREE.Color();
  let n = 0;
  L.forEach(([x, y, z, w, h, dp], j) => { for (let i = 0; i < per; i++) {
    const a = i * 2.4 + j, r = Math.sqrt((i + 0.3) / per), k = 1 - r, up = 0.15 + 0.85 * k * (0.7 + 0.3 * Math.sin(i * 5.1 + j)), R = h * (0.42 + 0.34 * k);
    p.set(x + Math.cos(a) * r * w * 0.5, y + h * 0.55 * up, z + Math.sin(a) * r * dp * 0.5); M.compose(p, q, s.set(R * 1.18, R, R * 1.05)); m.setMatrixAt(n, M);
    m.setColorAt(n++, c.set(cols[0]).lerp(d.set(cols[1]), Math.min(1, up * 1.8)).lerp(d.set(cols[2]), Math.max(0, up * 1.7 - 0.7)));
  } });
  m.castShadow = m.receiveShadow = true; return m;
}
/** Montgolfière à fuseaux de couleur. */
function balloon(x, y, z, r, cols, ry = 0) {
  const g = new THREE.Group(), n = 14; g.position.set(x, y, z); g.rotation.y = ry;
  const prof = [[0.02, 1], [0.34, 0.95], [0.66, 0.76], [0.9, 0.42], [1, 0.05], [0.95, -0.3], [0.76, -0.66], [0.5, -1], [0.27, -1.25]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
  for (let i = 0; i < n; i++) g.add(mesh(new THREE.LatheGeometry(prof, 5, i / n * Math.PI * 2, Math.PI * 2 / n), mat(cols[i % cols.length], { roughness: 0.42, side: THREE.DoubleSide })));
  g.add(mesh(new THREE.TorusGeometry(r * 0.99, r * 0.025, 8, 60), mat(GOLD, { metalness: 0.6, roughness: 0.3 }), 0, r * 0.03, 0, Math.PI / 2));
  g.add(mesh(new THREE.TorusGeometry(r * 0.28, r * 0.03, 8, 30), mat(GOLD, { metalness: 0.6, roughness: 0.3 }), 0, -r * 1.25, 0, Math.PI / 2));
  for (const a of [0.8, 2.36, 3.93, 5.5]) g.add(mesh(new THREE.CylinderGeometry(r * 0.012, r * 0.012, r * 0.45, 5), mat(0x7a4a3a), Math.cos(a) * r * 0.21, -r * 1.46, Math.sin(a) * r * 0.21));
  g.add(mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.19, r * 0.28, 14), mat(0xb87848, { roughness: 0.9 }), 0, -r * 1.8, 0), mesh(new THREE.TorusGeometry(r * 0.24, r * 0.03, 8, 24), mat(CREAM), 0, -r * 1.66, 0, Math.PI / 2));
  return g;
}
/** Biplan rose et crème, vu de trois quarts. */
function biplane(x, y, z, s, ry, rz) {
  const g = new THREE.Group(), body = mat(0xff7faa, { roughness: 0.3 }), wing = mat(CREAM, { roughness: 0.4 }), au = mat(GOLD, { metalness: 0.7, roughness: 0.25 });
  g.position.set(x, y, z); g.rotation.set(0.1, ry, rz); g.scale.setScalar(s);
  const fus = mesh(new THREE.SphereGeometry(1, 28, 18), body); fus.scale.set(0.36, 0.38, 1.7); g.add(fus);
  g.add(mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.4, 20), au, 0, 0, 1.38, Math.PI / 2), mesh(new THREE.SphereGeometry(0.12, 14, 10), body, 0, 0, 1.65));
  for (const h of [-0.24, 0.72]) { const w = mesh(new THREE.CapsuleGeometry(0.42, 3.9, 6, 18), wing, 0, h, 0.45, 0, 0, Math.PI / 2); w.scale.z = 1; w.scale.x = 0.12; g.add(w); for (const k of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.42, 0.105, 0.86), mat(0x4fc6bd), k * 1.55, h, 0.45)); }
  for (const k of [-1, 1]) for (const d of [0.15, 0.75]) g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.96, 6), au, k * 1.25, 0.24, d));
  const tail = mesh(new THREE.CapsuleGeometry(0.25, 0.95, 4, 12), wing, 0, 0.1, -1.5, 0, 0, Math.PI / 2); tail.scale.x = 0.12; g.add(tail);
  const fin = mesh(new THREE.SphereGeometry(0.36, 16, 12), mat(0x4fc6bd), 0, 0.42, -1.5); fin.scale.set(0.12, 1, 0.8); g.add(fin);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.85, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); disc.position.z = 1.68; g.add(disc);
  return g;
}
/** Sucette géante : disque en spirale sur un bâton. */
function lolly(x, y, z, r, a, b, rz = 0) {
  const g = new THREE.Group(), c = document.createElement("canvas"); c.width = c.height = 256; const k = c.getContext("2d"); g.position.set(x, y, z); g.rotation.z = rz;
  k.fillStyle = a; k.fillRect(0, 0, 256, 256); k.strokeStyle = b; k.lineWidth = 15; k.lineCap = "round"; k.beginPath(); for (let i = 0; i < 150; i++) { const t = i / 150 * Math.PI * 2 * 4, q = i / 150 * 122; k.lineTo(128 + Math.cos(t) * q, 128 + Math.sin(t) * q); } k.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.18 });
  g.add(mesh(new THREE.CylinderGeometry(r, r, r * 0.3, 48).rotateX(Math.PI / 2), [mat(b, { roughness: 0.2 }), face, face], 0, 0, 0), mesh(new THREE.CylinderGeometry(r * 0.07, r * 0.07, r * 3, 10), mat(CREAM), 0, -r * 2.2, 0)); return g;
}
/** Éclats de bonbon et grains de sucre en suspension, une instance par éclat. */
function sweets(n, box, size, cols, seed = 1) {
  const g = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), mat(0xffffff, { roughness: 0.18 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), rnd = i => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < n; i++) { const s = size * (0.35 + rnd(i + 0.7)); e.set(rnd(i) * 6, rnd(i + 0.2) * 6, 0); M.compose(new THREE.Vector3(box[0] + (rnd(i + 0.1) - 0.5) * box[3], box[1] + rnd(i + 0.3) * box[4], box[2] + (rnd(i + 0.5) - 0.5) * box[5]), q.setFromEuler(e), new THREE.Vector3(s, s * 0.66, s * 0.66)); g.setMatrixAt(i, M); g.setColorAt(i, c.set(cols[i % cols.length])); }
  g.castShadow = true; return g;
}
/** Pièce montée à quatre étages : crème, glaçage qui coule, dragées et cerise. */
function cake(z) {
  const L = [], cols = [0xffb3cf, 0xfff1e2, 0x9fe4d8, 0xffc98a], ice = [0xfff6ee, 0xff8fb8, 0xfff6ee, 0xff8fb8], beads = [];
  let y = 0.12; L.push(mesh(new THREE.CylinderGeometry(1.5, 1.62, 0.12, 60), mat(GOLD, { metalness: 0.7, roughness: 0.25 }), 0, 0.06, z));
  for (let i = 0; i < 4; i++) {
    const r = 1.22 - i * 0.29, h = 0.62; L.push(mesh(new THREE.CylinderGeometry(r, r, h, 60), mat(cols[i], { roughness: 0.55 }), 0, y + h / 2, z));
    const top = mesh(new THREE.TorusGeometry(r - 0.02, 0.085, 12, 70), mat(ice[i], { roughness: 0.25 }), 0, y + h, z, Math.PI / 2); L.push(top, mesh(new THREE.CylinderGeometry(r, r, 0.07, 60), top.material, 0, y + h + 0.03, z));
    const n = 18 - i * 3; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, d = 0.13 + 0.1 * Math.abs(Math.sin(k * 2.7 + i)); L.push(mesh(new THREE.CapsuleGeometry(0.062, d, 6, 10), top.material, Math.sin(a) * r, y + h - d * 0.6, z + Math.cos(a) * r)); beads.push([Math.sin(a + 0.1) * (r + 0.03), y + 0.06, z + Math.cos(a + 0.1) * (r + 0.03)]); }
    y += h;
  }
  const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 14, 10), mat(CREAM, { roughness: 0.2 }), beads.length), M = new THREE.Matrix4(); beads.forEach((b, i) => pearls.setMatrixAt(i, M.makeTranslation(...b))); pearls.castShadow = true;
  L.push(pearls, mesh(new THREE.SphereGeometry(0.19, 26, 18), mat(0xe0314f, { roughness: 0.12 }), 0, y + 0.22, z), mesh(new THREE.TorusGeometry(0.2, 0.014, 6, 16, 1.5), mat(0x4f8a4a), -0.2, y + 0.4, z)); return L;
}
/** Trône de nacre et d'or, posé sur un nuage : dossier en éventail et trois marches rondes. */
function skyThrone() {
  const L = [], au = mat(GOLD, { metalness: 0.75, roughness: 0.24 }), pearl = mat(0xffe6ef, { roughness: 0.2, metalness: 0.15 });
  for (let i = 0; i < 3; i++) { L.push(mesh(new THREE.CylinderGeometry(2.7 - i * 0.62, 2.8 - i * 0.62, 0.3, 64), pearl, 0, 0.15 + i * 0.3, -1.2), mesh(new THREE.TorusGeometry(2.71 - i * 0.62, 0.035, 8, 90), au, 0, 0.29 + i * 0.3, -1.2, Math.PI / 2)); }
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) * 0.225, len = 2.5 - Math.abs(i - 6) * 0.11, x = Math.sin(a), y = Math.cos(a), p = mesh(new THREE.SphereGeometry(1, 18, 14), mat([PINK, 0xffd9e6, 0xd9b8f0][i % 3], { roughness: 0.3 }), x * len * 0.66, 1.75 + y * len * 0.66, -2.35 - Math.abs(i - 6) * 0.015, 0, 0, -a);
    p.scale.set(0.27, len * 0.52, 0.07); L.push(p, mesh(new THREE.SphereGeometry(0.075, 14, 10), au, x * len * 1.2, 1.75 + y * len * 1.2, -2.33));
  }
  for (const [r, w] of [[1.02, 0.05], [3.3, 0.03]]) L.push(mesh(new THREE.TorusGeometry(r, w, 10, 100), au, 0, 1.75, -2.5));
  return L;
}

// ---------- scènes ----------
// chaque scène : ciel (dégradé), sol, lumières, décor, personnages { skin, emote, at, x, z, ry, weapon, bag, walk }, caméra, retouches
// Couverture exportée en JPEG avec ?debug. Aucun rendu de cette scène
// au lancement du jeu, l'image est disponible dès le premier écran.
function seasonBackdrop() {
  const props = [];
  const sun = mesh(new THREE.CircleGeometry(3.5, 96), new THREE.MeshBasicMaterial({ color: 0xffe8ab, toneMapped: false, fog: false }), 0, 4.25, -12);
  sun.castShadow = false;
  props.push(sun, glowSprite(0xff983a, 14, 0.86).translateY(4).translateZ(-11.8));
  for (const side of [-1, 1]) {
    const tint = side < 0 ? 0x188fff : 0xff5214;
    const fill = new THREE.PointLight(tint, 13, 6, 1.6);
    fill.position.set(side * 2, 1.9, 0.3); props.push(fill);
    props.push(container(side * 5.5, -0.74, -4.6, side < 0 ? 0x144d8a : 0xa1341e, side * -0.22));
    props.push(crate(side * 2.55, 0, -1.8), fireBarrel(side * 1.98, -1.2));
    for (let i = 0; i < 8; i++) {
      const h = 2.8 + Math.sin(i * 3.8) * 1.3;
      props.push(mesh(new THREE.BoxGeometry(1.9, h, 2.5), mat(0x212845), side * (4 + i * 1.32), h / 2, -10));
    }
    for (let i = 0; i < 15; i++) {
      const x = 1.3 + (i * 0.57) % 3, y = (i * 0.84) % 3.8;
      const shard = mesh(new THREE.IcosahedronGeometry(0.025 + 0.045 * Math.abs(Math.cos(i)), 0), mat(0x35303a), side * x, y, -3 + Math.sin(i + side), i, side * i, 2 * i);
      shard.scale.set(1.4, 0.7, 1); props.push(shard);
    }
    for (let i = 0; i < 80; i++) {
      const streak = glowSprite(i % 3 ? tint : 0xffdb78, 1, 0.85);
      streak.position.set(side * (0.32 + 4 * Math.random()), Math.random() * 3.6, 1.3 - Math.random() * 5);
      streak.scale.set(0.02 + Math.random() * 0.16, 0.006 + Math.random() * 0.021, 1);
      streak.material.rotation = side * (0.3 + Math.random() * 0.6); props.push(streak);
    }
  }
  return props;
}
const SCENES = {
  season0: {
    sky: [[0,"#162176"],[0.31,"#7845c1"],[0.56,"#fc9561"],[1,"#f95312"]],
    fog: [0x93597d, 5, 22], ground: 0x201929,
    hemi: [0xffe9ef, 0x515382, 1.65], key: [0xffe5ba, 3.2, [4, 7, 4]], rim: [0xff873c, 5, [-1, 3, -6]],
    props: seasonBackdrop,
    chars: [
      { skin: "sentinelle", emote: "seasonPose", at: 1, x: 0, z: 0.69, ry: 0.10 },
      { skin: "glitch", weapon: "ar", run: 13, x: -1.06, z: -0.67, ry: -0.34 },
      { skin: "samourai", weapon: "shotgun", run: 8, x: 1.08, z: -0.68, ry: 0.32 },
      { skin: "infirmier", weapon: "sniper_tac", run: 6, x: -1.69, z: -0.4, ry: -0.65 },
      { skin: "phenix", weapon: "ar", run: 16, x: 1.79, z: -0.56, ry: 0.49 }
    ],
    cam: [[0, 0.72, 3.35], [0, 1.31, 0.25]], fov: 37
  },
  ld_aube: { sky: [[0, "#2a3a6a"], [0.45, "#e8865a"], [0.62, "#ffd08a"], [1, "#ffe8b0"]], ground: 0x6a6a6e, fog: [0xe8a070, 18, 70], hemi: [0xffd8a8, 0x3a3048, 1.1], key: [0xffb070, 3.2, [-8, 4, -10]], rim: [0x7aa8ff, 1.2, [6, 5, 8]],
    sun: [0xffc070, [-14, 6, -40], 26], props: () => [container(-5, 0, -6, 0x2f5f8a, 0.1), container(-5, 2.59, -6, 0x9c2f24, 0.1), container(4.5, 0, -8, 0x2e6b45, -0.2), crate(2.2, 0, -2.2), crate(2.9, 0, -2.6), crate(2.5, 1.1, -2.4)],
    chars: [{ skin: "recrue", emote: "sit", at: 1.2, x: -4.4, y: 5.18, z: -5.6, ry: 2.6 }, { skin: "commando", weapon: "sniper_tac", x: 0.6, z: 0, ry: -2.7, aim: true }, { skin: "explorateur", emote: "salute", at: 0.9, x: -1.4, z: 0.8, ry: 0.3 }],
    cam: [[1.4, 1.55, 6.2], [-0.8, 1.6, -2]], fov: 36 },
  ld_duel: { sky: [[0, "#5a8ac8"], [0.5, "#f0c070"], [1, "#ffe8b0"]], ground: 0xd8b070, fog: [0xf0d8a0, 25, 90], hemi: [0xfff0d0, 0x8a6a40, 1.2], key: [0xfff0c0, 3.6, [10, 12, 4]], rim: [0xffa060, 1.0, [-8, 3, -6]],
    sun: [0xfff0b0, [20, 18, -50], 30], props: () => [cactus(-6, -6), cactus(7, -9, 2.8), cactus(-9, -14, 1.8)],
    chars: [{ skin: "cowboy", weapon: "revolver", x: -2.6, z: 0, ry: Math.PI / 2, aim: true }, { skin: "desert", weapon: "deagle", x: 3.2, z: -1.4, ry: -Math.PI / 2 - 0.2, aim: true }],
    cam: [[0.2, 1.1, 5.8], [0.2, 1.3, -0.6]], fov: 34, letterbox: true },
  ld_fete: { sky: [[0, "#0a0418"], [0.6, "#2a0a4a"], [1, "#5a1a6a"]], ground: 0x1a1020, groundM: { roughness: 0.25, metalness: 0.5 }, fog: [0x2a0a3a, 10, 40], hemi: [0xb080ff, 0x200830, 0.6], key: [0xff3ab8, 2.4, [-5, 6, 4]], rim: [0x3affea, 2.4, [5, 5, -3]],
    props: () => [discoBall(3.4), beam(0xff3ab8, -3, -1, 0.35), beam(0x3affea, 3, -1, -0.35), beam(0xffe14a, 0, -3, 0.05)],
    chars: [{ skin: "djneon", emote: "dj", at: 1.3, x: 0, z: -1.6, ry: 0 }, { skin: "clown", emote: "disco", at: 0.7, x: -2.0, z: 0.2, ry: 0.5 }, { skin: "neon", emote: "robot", at: 1.1, x: 2.0, z: 0.1, ry: -0.5 }, { skin: "lapin", emote: "dance", at: 2.2, x: -0.9, z: 1.6, ry: 0.2 }],
    cam: [[0, 1.6, 6.4], [0, 1.4, -0.5]], fov: 40, bloom: true },
  ld_neige: { sky: [[0, "#7aa8d8"], [0.7, "#d8e8f8"], [1, "#f4f8ff"]], ground: 0xf4f8fc, fog: [0xe0ecf8, 14, 60], hemi: [0xffffff, 0xa8c0d8, 1.4], key: [0xfff8f0, 2.6, [6, 10, 6]], rim: [0x9fd8ff, 1.2, [-6, 4, -6]],
    props: () => [snowman(-3.6, -2.5), snowman(4, -4), flakes(240)],
    chars: [{ skin: "lutin", weapon: "snowball", x: -1.8, z: 0.4, ry: 0.7, aim: true }, { skin: "perenoel", emote: "victory", at: 1.0, x: 1.2, z: -1.2, ry: -0.3 }, { skin: "bonhomme", emote: "facepalm", at: 0.8, x: 2.6, z: 0.8, ry: -0.9 }],
    cam: [[0, 1.5, 6.2], [0.2, 1.2, -0.8]], fov: 38 },
  ld_casse: { sky: [[0, "#05070c"], [0.7, "#141c2a"], [1, "#2a3448"]], ground: 0x1c1e22, groundM: { roughness: 0.3, metalness: 0.3 }, fog: [0x0a0e16, 10, 45], hemi: [0x4a6a9a, 0x05070a, 0.5], key: [0xffd8a0, 3.0, [3, 6, 5]], rim: [0xff2a2a, 2.2, [-6, 3, -4]],
    props: () => [van(-3.6, -2.2, 0.5), moneyRain(40), glowSprite(0xff2a2a, 3, 0.5).translateX(-6).translateY(3).translateZ(-6), glowSprite(0x2a6aff, 3, 0.5).translateX(6).translateY(3).translateZ(-6)],
    chars: [{ skin: "ninja", weapon: "smg", bag: "valise", x: -0.6, z: 0.4, ry: 0.4, aim: true }, { skin: "gentleman", weapon: "deagle", x: 1.4, z: -0.4, ry: -0.3 }, { skin: "hacker", emote: "selfie", at: 1.2, x: 2.9, z: 0.9, ry: -0.8 }],
    cam: [[0.4, 1.5, 6.0], [0.2, 1.2, -0.6]], fov: 38 },
  ld_plage: { sky: [[0, "#3a9ae8"], [0.65, "#9fd8ff"], [1, "#e8f8ff"]], ground: 0xf0d8a8, fog: [0xd8f0ff, 30, 110], hemi: [0xffffff, 0xc8a878, 1.4], key: [0xfff4e0, 3.4, [8, 14, 6]], rim: [0x9fe8ff, 1.0, [-6, 3, -6]],
    sea: 0x2a9ad8, sun: [0xfff8d0, [-18, 22, -50], 22], props: () => [palm(-4.5, -3), palm(5.5, -5, 7)],
    chars: [{ skin: "vacancier", emote: "sit", at: 1.5, x: -1.6, z: 0.6, ry: 0.4 }, { skin: "lapin", emote: "hula", at: 1.3, x: 1.4, z: -0.6, ry: -0.3 }, { skin: "plongeur", emote: "wave", at: 0.8, x: 3.2, z: 0.8, ry: -0.7 }],
    cam: [[0, 1.4, 6.0], [0.3, 1.1, -0.8]], fov: 40 },
  ld_horreur: { sky: [[0, "#020604"], [0.6, "#0a1a12"], [1, "#1a3a2a"]], ground: 0x1a2218, fog: [0x0e1a14, 6, 30], hemi: [0x5a8a6a, 0x050805, 0.5], key: [0xd8f0ff, 2.2, [-4, 8, -8]], rim: [0x7aff9a, 1.4, [6, 2, 2]],
    sun: [0xe8f4ff, [-10, 14, -40], 10], props: () => [grave(-3.5, -2.8, 0.2), grave(-1.2, -4.2, -0.1), grave(2.6, -3.4, 0.15), grave(4.8, -1.8, -0.3)],
    chars: [{ skin: "zombie", emote: "zombie", at: 1.4, x: -2.2, z: -1, ry: 0.5 }, { skin: "zombie", emote: "zombie", at: 2.4, x: 2.4, z: -0.8, ry: -0.6 }, { skin: "pyro", weapon: "shotgun", x: 0.2, z: 1.5, ry: Math.PI - 0.2, aim: true }],
    cam: [[0.6, 1.5, 5.6], [0, 1.2, -1]], fov: 40 },
  ld_espace: { sky: [[0, "#02020a"], [0.6, "#0a0a2a"], [1, "#1a0a3a"]], ground: 0x8a8a92, groundM: { roughness: 1 }, fog: null, hemi: [0x8aa0ff, 0x101018, 0.7], key: [0xffffff, 3.0, [8, 6, 4]], rim: [0xff6ad5, 2.0, [-6, 3, -4]],
    planet: true, props: () => [stars(900)],
    chars: [{ skin: "astronaute", emote: "x2x4x8", at: 3.2, x: -1.2, z: 0, ry: 0.5 }, { skin: "alien", emote: "wave", at: 0.8, x: 1.8, z: -0.4, ry: -0.6 }],
    cam: [[0, 1.6, 6.6], [0, 1.9, -1]], fov: 40 },
  ld_samourai: { sky: [[0, "#3a0a14"], [0.55, "#c8401a"], [0.75, "#ff9a4a"], [1, "#ffd08a"]], ground: 0x3a2a24, fog: [0xc85a3a, 14, 60], hemi: [0xffb080, 0x1a0a0a, 0.9], key: [0xff8a4a, 3.0, [0, 6, -10]], rim: [0xffd8a0, 1.4, [4, 3, 6]],
    sun: [0xff5a2a, [0, 6, -40], 34], props: () => [blossom(-5, -4), blossom(6, -6), flakes(80, 0xffb0c8, 0.05)],
    chars: [{ skin: "samourai", weapon: "katana", x: -1.8, z: 0, ry: Math.PI / 2 - 0.15 }, { skin: "ninja", weapon: "katana", x: 2.0, z: -0.6, ry: -Math.PI / 2 + 0.2 }],
    cam: [[0.1, 1.2, 5.4], [0.1, 1.2, -0.6]], fov: 36, letterbox: true },
  s0_ecran1: { sky: [[0, "#050a20"], [0.55, "#1a1a5a"], [1, "#5a2a7a"]], ground: 0x101428, groundM: { roughness: 0.3, metalness: 0.6 }, fog: [0x1a1040, 10, 45], hemi: [0x7a8aff, 0x0a0a1a, 0.7], key: [0x7af0ff, 2.6, [-5, 6, 5]], rim: [0xff6ad5, 2.6, [5, 4, -4]],
    props: () => [hexPortal(2.6)], title: "SAISON 0 · ORIGINES", sub: "Le départ",
    chars: [{ skin: "commando", weapon: "ar", x: -1.6, z: 0.2, ry: 0.15, walk: true }, { skin: "recrue", weapon: "smg", x: 0.2, z: -0.4, ry: 0, walk: true }, { skin: "pilote", weapon: "shotgun", x: 1.9, z: 0.4, ry: -0.15, walk: true }],
    cam: [[0, 1.3, 6.2], [0, 1.5, -1]], fov: 40, bloom: true },
  s0_ecran2: { sky: [[0, "#0a0410"], [0.5, "#2a0a3a"], [1, "#0a2a4a"]], ground: 0x0e0e18, groundM: { roughness: 0.25, metalness: 0.6 }, fog: [0x140a24, 8, 40], hemi: [0x6a5aff, 0x050508, 0.6], key: [0xff3a6a, 3.0, [-7, 5, 2]], rim: [0x3ad8ff, 3.0, [7, 5, 2]],
    props: () => [beam(0xff3a6a, -4, -2, 0.3), beam(0x3ad8ff, 4, -2, -0.3)], title: "SAISON 0 · ORIGINES", sub: "L'affrontement",
    chars: [{ skin: "dragon", weapon: "ak", x: -2.6, z: -0.3, ry: Math.PI / 2 - 0.3, aim: true }, { skin: "pyro", weapon: "flamethrower", x: -3.6, z: 1.0, ry: Math.PI / 2 - 0.5 }, { skin: "glace", weapon: "sniper_tac", x: 2.7, z: -0.4, ry: -Math.PI / 2 + 0.3, aim: true }, { skin: "neon", weapon: "vector", x: 3.6, z: 1.0, ry: -Math.PI / 2 + 0.5 }],
    cam: [[0, 1.5, 6.6], [0, 1.3, -0.4]], fov: 42, bloom: true },
  s0_ecran3: { sky: [[0, "#02030a"], [0.5, "#0a1a4a"], [0.85, "#3a2a7a"], [1, "#ff6ad5"]], ground: 0x0a0c18, groundM: { roughness: 0.2, metalness: 0.7 }, fog: [0x0a0a2a, 12, 50], hemi: [0x9aa8ff, 0x05050a, 0.8], key: [0xfff0c0, 3.0, [3, 8, 6]], rim: [0x7af0ff, 3.0, [-4, 4, -4]],
    pedestal: true, props: () => [glowSprite(0x7af0ff, 12, 0.35).translateY(3).translateZ(-3), stars(500)], title: "SAISON 0 · ORIGINES", sub: "La légende",
    chars: [{ skin: "sentinelle", emote: "s0_trophee", at: 1.6, x: 0, y: 0.9, z: -0.3, ry: 0.1 }],
    cam: [[0, 1.7, 6.0], [0, 1.9, -0.5]], fov: 36, bloom: true },
  // Saison 1 : ciel clair, nuages de sucre (srgb : couleurs vives, vig : bords à peine assombris)
  s1_ecran1: { sky: [[0, "#3aa6da"], [0.38, "#a5e4ea"], [0.6, "#ffe3ea"], [1, "#ffc0d6"]], ground: 0xffd9e6, fog: [0xffdce8, 16, 70], hemi: [0xf2fbff, 0xffa8c8, 1.75], key: [0xfff0cf, 2.7, [6, 9, 7]], rim: [0xff9fc6, 2.2, [-7, 4, -5]],
    srgb: true, vig: 0.2, sun: [0xfff0bf, [15, 15, -42], 24], title: "SAISON 1 · CIEL DE SUCRE", sub: "L'envol", titleCols: ["#fffbe6", "#ffe08a"], titleGlow: "rgba(150,40,105,0.95)",
    props: () => [balloon(-5.6, 6.2, -11, 2.5, [PINK, CREAM, MINT, 0xffd98a], 0.4), balloon(0.9, 7.4, -23, 2.6, [0xb9a4f2, CREAM, SKY], 1), balloon(8.4, 4.6, -15, 1.9, [0xffb066, CREAM, PINK], 0.2), balloon(-12, 8.6, -30, 2.3, [MINT, CREAM], 0.6), biplane(4.6, 4.15, -6.2, 0.82, -0.85, 0.2),
      clouds([[-6.5, -0.7, -5, 6, 2.5, 4], [6.4, -0.8, -5.6, 7, 2.7, 4], [0, -1, -9, 10, 2.6, 5], [-13, -0.5, -14, 11, 4.4, 6], [12.5, -0.4, -16, 12, 4.8, 6], [-3.9, -0.5, 1.5, 2.5, 1.05, 2], [4.1, -0.5, 1.2, 2.6, 1.1, 2], [0.2, -1.1, -4.4, 7, 1.7, 3], [1, 2, -30, 20, 5, 6], [-18, 6, -36, 12, 4, 5]]), sweets(46, [0, 0.3, -2, 12, 5, 7], 0.05, [PINK, MINT, 0xffe08a, CREAM])],
    chars: [{ skin: "s1_alizee", emote: "salute", at: 0.9, x: 0, z: 0.75, ry: 0.12, bag: "s1_ballon" }, { skin: "s1_moka", weapon: "smg", coat: "s1_caramel", x: -1.75, z: -0.35, ry: 0.28, walk: true }, { skin: "s1_azur", weapon: "ar", coat: "s1_lagon", x: 1.85, z: -0.3, ry: -0.3, walk: true }],
    cam: [[-0.25, 0.92, 5.7], [0.1, 1.62, -1]], fov: 41, bloom: true },
  s1_ecran2: { sky: [[0, "#5fb8e6"], [0.42, "#bfe9ea"], [0.66, "#ffe9c9"], [1, "#ffb9d0"]], ground: 0xffb9d2, groundM: { roughness: 0.55 }, fog: [0xffdfe6, 13, 55], hemi: [0xf4fbff, 0xff8fb8, 1.35], key: [0xfff2d6, 2.5, [3, 9, 7]], rim: [0x7ff0e4, 2.4, [6, 4, -5]],
    srgb: true, vig: 0.22, title: "SAISON 1 · CIEL DE SUCRE", sub: "Bataille gourmande", titleCols: ["#fffbe6", "#ffe08a"], titleGlow: "rgba(150,40,105,0.95)",
    props: () => [lolly(-5.3, 3.5, -4.6, 1.25, "#ff7fae", "#fff4f0", 0.16), lolly(-7.6, 2.4, -7, 1, "#5fcfc2", "#fff4f0", -0.12), lolly(5.7, 3, -5, 1.15, "#ffc85e", "#fff4f0", -0.18), lolly(8.3, 4, -8.5, 1.4, "#b39af0", "#fff4f0", 0.1), ...cake(-1.7), glowSprite(0xffe2a8, 9, 0.42).translateY(1.9).translateZ(-3.4),
      clouds([[-5.4, -0.7, -5.6, 7, 2.2, 4], [5.6, -0.7, -6.2, 8, 2.3, 4], [0, -0.8, -9, 12, 3, 5], [-4.9, -0.42, 2, 2.4, 0.95, 1.6], [5, -0.42, 1.9, 2.4, 0.95, 1.6], [-12, 0, -15, 12, 4.4, 6], [12, 0, -15, 12, 4.6, 6]]),
      sweets(130, [0, 0.35, -0.9, 8, 3.8, 2.8], 0.07, [PINK, MINT, 0xffd36a, CREAM, 0xb39af0, 0xff6d9e], 3)],
    chars: [{ skin: "s1_praline", weapon: "shotgun", coat: "s1_gaufrette", x: -2.05, z: 0.55, ry: Math.PI / 2 - 0.42, aim: true }, { skin: "s1_moka", weapon: "smg", coat: "s1_dragee", x: -3.25, z: -0.75, ry: Math.PI / 2 - 0.5, aim: true }, { skin: "s1_sorbet", weapon: "ar", coat: "s1_framboise", x: 2.05, z: 0.5, ry: -Math.PI / 2 + 0.42, aim: true }, { skin: "s1_azur", weapon: "sniper_tac", coat: "s1_menthe", x: 3.3, z: -0.85, ry: -Math.PI / 2 + 0.5, aim: true }],
    cam: [[0, 1.3, 6.3], [0, 1.45, -0.6]], fov: 41, bloom: true },
  s1_ecran3: { sky: [[0, "#6a6bc8"], [0.4, "#cf8fcb"], [0.64, "#ffb4b8"], [0.82, "#ffdca0"], [1, "#ffc0d4"]], ground: 0xffc2d8, fog: [0xffc6cf, 15, 70], hemi: [0xffeef6, 0xe08abf, 1.5], key: [0xffe6b8, 2.7, [4, 8, 7]], rim: [0xff9ad2, 3, [-5, 5, -6]],
    srgb: true, vig: 0.28, sun: [0xffe3a0, [0, 9, -42], 34], title: "SAISON 1 · CIEL DE SUCRE", sub: "L'impératrice", titleCols: ["#fffbe6", "#ffe08a"], titleGlow: "rgba(110,30,110,0.95)",
    props: () => [...skyThrone(), glowSprite(0xffe0a0, 9, 0.55).translateY(2.6).translateZ(-3.4), balloon(-8.6, 6.4, -18, 1.9, [PINK, CREAM, 0xffd98a], 0.3), balloon(9.2, 7.2, -20, 2.1, [0xb9a4f2, CREAM, PINK], 0.8),
      clouds([[-4.6, -0.6, -2.6, 5, 2, 3.6], [4.6, -0.6, -2.6, 5, 2, 3.6], [-3.2, -0.5, 1.6, 2.4, 0.95, 1.6], [3.3, -0.5, 1.5, 2.4, 0.95, 1.6], [-9.5, -0.4, -9, 10, 4, 6], [9.5, -0.4, -9, 10, 4.2, 6], [0, -0.6, -13, 16, 3.4, 6]], [0xf08fbe, 0xffcadb, 0xfff2e6]), sweets(60, [0, 0.6, -0.6, 8.5, 4.4, 4], 0.035, [0xffe08a, CREAM, PINK], 5)],
    chars: [{ skin: "s1_cirrus", idle: "s1_cirrus", x: 0, y: 0.9, z: -0.75, ry: 0.06, bag: "s1_aureole" }, { skin: "s1_alizee", emote: "salute", at: 0.9, x: -2.15, z: 0.75, ry: 0.42 }, { skin: "s1_sorbet", emote: "bow", at: 1.1, x: 2.15, z: 0.75, ry: -0.75 }],
    cam: [[0, 1.25, 5.9], [0, 1.95, -1]], fov: 41, bloom: true },
  // Saison 1, deuxième vague : grands décors faits avec les objets de l'atelier
  s1_ecran_escale: { sky: [[0, "#2f8fd0"], [0.36, "#8fdcec"], [0.6, "#fff0e2"], [1, "#ffc4d8"]], ground: 0xffe0ea, fog: [0xffe4ea, 18, 78], hemi: [0xf4fbff, 0xffa8c8, 1.7], key: [0xfff0cf, 2.8, [6, 9, 7]], rim: [0xff9fc6, 2.2, [-7, 4, -5]],
    soft: true, srgb: true, vig: 0.22, sun: [0xfff0bf, [18, 14, -42], 26], title: "SAISON 1 · CIEL DE SUCRE", sub: "Escale en plein ciel", titleCols: ["#fffbe6", "#ffe08a"], titleGlow: "rgba(20,70,130,0.95)",
    props: () => [giant("s1_zeppelin", -3.4, 4.3, -10, 15, 0.42, 0.04), giant("s1_biplan", 4.6, 3.3, -5.4, 5.2, -0.62, 0.24), giant("s1_ilot", 8.8, 3.6, -15, 15, -0.3), giant("s1_ilot", -14, 2.6, -24, 17, 0.7), balloon(1.2, 6.2, -24, 1.9, [PINK, CREAM, MINT], 0.5), balloon(13.5, 7.8, -30, 2.3, [0xffd98a, CREAM, 0xb9a4f2], 0.2),
      clouds([[-6.4, -0.7, -5, 6, 2.2, 4], [6.6, -0.8, -5.4, 7, 2.2, 4], [0, -1, -8, 10, 2.2, 5], [-13, -0.5, -15, 11, 4.2, 6], [13, -0.4, -17, 12, 4.4, 6], [-4.3, -0.5, 1.4, 2.6, 1.0, 2], [4.4, -0.5, 1.2, 2.6, 1.0, 2], [2, 0.6, -28, 26, 5, 6]]), sweets(30, [0, 0.4, -2, 12, 5, 6], 0.045, [PINK, MINT, 0xffe08a, CREAM], 9)],
    chars: [{ skin: "s1_alizee", emote: "salute", at: 0.9, x: -0.7, z: 0.9, ry: 0.2, bag: "s1_facteur" }, { skin: "s1_nobi", weapon: "ar", coat: "s1_fuselage", x: 1.25, z: 0.35, ry: -0.35, walk: true }, { skin: "s1_yumi", weapon: "smg", coat: "s1_courrier", x: -2.4, z: -0.1, ry: 0.42, walk: true, bag: "s1_carpes" }],
    cam: [[0.1, 0.95, 6], [0.1, 1.75, -1]], fov: 42, bloom: true },
  s1_ecran_the: { sky: [[0, "#f7b7c9"], [0.45, "#ffe0d2"], [0.72, "#fff4df"], [1, "#ffd9c8"]], ground: 0xfff2e6, groundM: { roughness: 0.6 }, fog: [0xffe6d8, 15, 60], hemi: [0xfff8f0, 0xe890a4, 1.25], key: [0xfff0d0, 2.5, [-5, 9, 6]], rim: [0xffb0cc, 2.2, [6, 4, -5]],
    soft: true, srgb: true, vig: 0.24, sun: [0xfff2cc, [-14, 12, -40], 26], title: "SAISON 1 · CIEL DE SUCRE", sub: "L'heure du thé", titleCols: ["#fffbe6", "#ffd27a"], titleGlow: "rgba(150,40,70,0.95)",
    props: () => [giant("s1_theiere", -4.5, null, -4.6, 9, 0.5), giant("s1_macarons", 4.7, null, -4.2, 7.6, -0.3), giant("s1_cupcake", 0.9, null, -8.6, 9.5, 0.1), giant("s1_billes", 9.4, null, -10.5, 11, -0.4), giant("s1_musique", -10.4, null, -11, 11, 0.55),
      sweets(70, [0, 0.12, -0.6, 9, 0.25, 4.5], 0.11, [PINK, MINT, 0xffd36a, 0xb39af0, 0xff6d9e], 12), sweets(36, [0, 1.4, -2, 11, 5, 4], 0.04, [0xffe08a, CREAM, PINK], 6), clouds([[-15, 1, -24, 14, 5, 6], [14, 1, -26, 16, 5.4, 6], [0, 2.4, -32, 18, 4.6, 6]])],
    chars: [{ skin: "s1_moka", weapon: "shotgun", coat: "s1_vermicelles", x: -1.75, z: 0.75, ry: 0.75, aim: true }, { skin: "s1_perline", weapon: "smg", coat: "s1_billesgomme", x: 0.25, z: 1.05, ry: 0.1, walk: true, bag: "s1_theiere" }, { skin: "s1_praline", weapon: "ar", coat: "s1_dentelle", x: 2.2, z: 0.6, ry: -0.7, aim: true }],
    cam: [[0, 1.0, 6.2], [0, 1.75, -1]], fov: 42, bloom: true },
  s1_ecran_foire: { sky: [[0, "#171046"], [0.4, "#4a2c94"], [0.7, "#c257ae"], [1, "#ff9cb4"]], ground: 0x8a5aa8, groundM: { roughness: 0.42 }, fog: [0x8a4aa6, 15, 64], hemi: [0xd8c4ff, 0xc85a98, 1.35], key: [0xffe0c0, 2.3, [4, 8, 7]], rim: [0x6af0f0, 3, [-6, 4, -4]],
    soft: true, srgb: true, vig: 0.34, title: "SAISON 1 · CIEL DE SUCRE", sub: "La foire des nuages", titleCols: ["#fffbe6", "#ff9ed0"], titleGlow: "rgba(60,10,110,0.95)",
    props: () => { const lamps = [[-3, 3.4, -2, 0xff8ac0], [3, 3.4, -2, 0x7af0ff], [0, 6.6, -3.2, 0xffd98a]].map(([x, y, z, c]) => { const l = new THREE.PointLight(c, 15, 12, 1.5); l.position.set(x, y, z); return l; });
      return [...lamps, stars(420), giant("s1_carrousel", 0.2, null, -7.6, 12.5, 0.2), glowSprite(0xffb0d0, 13, 0.5).translateY(4.2).translateZ(-10.5), giant("s1_borne", -4.1, null, -3.1, 5.4, 0.62), giant("s1_borne", -6.3, null, -5.4, 5.4, 0.8), giant("s1_billes", 4.4, null, -3.2, 5.8, -0.4), giant("s1_nuagetto", 7.6, 5.2, -9, 7, -0.35), giant("s1_lanterne", -8.2, 5.8, -10, 8, 0.3), giant("s1_lanterne", 11.5, 6.6, -16, 9, 0),
        clouds([[-10, -0.6, -11, 12, 3.4, 6], [10.5, -0.6, -11, 12, 3.2, 6], [-4.9, -0.45, 1.6, 2.6, 0.95, 1.8], [5, -0.45, 1.6, 2.6, 0.95, 1.8]], [0x9a62c4, 0xe59ad0, 0xffe0ee], 0.2), sweets(80, [0, 0.8, -1.6, 11, 5.5, 5], 0.035, [0xffe08a, 0x7af0ff, 0xff9ed0], 8)]; },
    chars: [{ skin: "s1_neko", weapon: "smg", coat: "s1_partie", x: -1.85, z: 0.6, ry: 0.45, aim: true }, { skin: "s1_yumi", emote: "salute", at: 0.9, x: 0.1, z: 0.95, ry: 0.05, bag: "s1_musique" }, { skin: "s1_sorbet", weapon: "shotgun", coat: "s1_sirop", x: 2.1, z: 0.45, ry: -0.5, walk: true }],
    cam: [[0, 1.0, 6.1], [0, 1.85, -1]], fov: 42, bloom: true },
  s1_ecran_dragon: { sky: [[0, "#3f6fc4"], [0.38, "#8fc4e6"], [0.62, "#ffd8c2"], [1, "#ff9fb4"]], ground: 0xffc6d6, fog: [0xffcdd2, 15, 62], hemi: [0xf4fbff, 0xff90b0, 1.5], key: [0xffe8c4, 2.8, [5, 9, 7]], rim: [0xffc070, 2.8, [-6, 5, -4]],
    soft: true, srgb: true, vig: 0.28, sun: [0xffe2a0, [0, 7, -40], 40], title: "SAISON 1 · CIEL DE SUCRE", sub: "Il a faim", titleCols: ["#fffbe6", "#a8ffe0"], titleGlow: "rgba(20,60,110,0.95)",
    props: () => [giant("s1_dragonnet", 0.3, 3.4, -7.2, 14.5, 0.1), giant("s1_cupcake", -5.4, null, -3.4, 4.6, 0.3, 0.16), giant("s1_macarons", 5.6, null, -3.8, 4.4, -0.4, -0.12), giant("s1_ilot", -11.5, 5, -18, 13, 0.5), giant("s1_ilot", 12, 6, -20, 13, -0.5),
      clouds([[-3.8, -0.7, -4.6, 6, 2.0, 3], [4, -0.7, -4.8, 6, 2.1, 3], [0.2, -0.8, -4.1, 6, 1.35, 3], [-11, -0.4, -11, 11, 4, 6], [11, -0.4, -11, 11, 4, 6], [-5.2, -0.45, 1.6, 2.5, 0.95, 1.6], [5.2, -0.45, 1.6, 2.5, 0.95, 1.6]]), sweets(110, [0, 0.6, -2.4, 9, 6, 3], 0.06, [PINK, MINT, 0xffd36a, CREAM, 0xb39af0], 4)],
    chars: [{ skin: "s1_azur", weapon: "ar", coat: "s1_carpe", x: -1.9, z: 1.5, ry: Math.PI - 0.32, aim: true, bag: "s1_soda" }, { skin: "s1_sakura", weapon: "sniper_tac", coat: "s1_papillon", x: 0.1, z: 1.9, ry: Math.PI, aim: true, bag: "s1_biplan" }, { skin: "s1_nobi", weapon: "shotgun", coat: "s1_marbreglace", x: 2.1, z: 1.4, ry: Math.PI + 0.34, aim: true, bag: "s1_zeppelin" }],
    cam: [[0.2, 1.15, 6.9], [0.2, 2.35, -3]], fov: 43, bloom: true },
  s1_ecran_casse: { sky: [[0, "#0c0828"], [0.42, "#2c1a66"], [0.74, "#8a3f9c"], [1, "#f08a8a"]], ground: 0x4c3470, groundM: { roughness: 0.38, metalness: 0.15 }, fog: [0x4a2a7c, 14, 62], hemi: [0xc8b8ff, 0x8a4a90, 1.2], key: [0xffe0b0, 2.6, [5, 8, 7]], rim: [0xffc24a, 4, [-3, 6, -6]],
    soft: true, srgb: true, vig: 0.4, sun: [0xffc860, [0, 8.5, -38], 34], title: "SAISON 1 · CIEL DE SUCRE", sub: "Le grand casse de l'éclipse", titleCols: ["#fffbe6", "#ffc84a"], titleGlow: "rgba(40,10,90,0.95)",
    props: () => { const l = new THREE.PointLight(0xffc860, 34, 18, 1.4); l.position.set(0, 4.6, -5.2);
      return [l, stars(520), giant("s1_astrolabe", 0, 5.1, -11, 17, 0.1), giant("s1_butin", -4, null, -2.5, 5.4, 0.35), giant("s1_butin", 4.3, null, -3, 6.2, -0.3), giant("s1_butin", -6.8, null, -5, 7, 0.1), giant("s1_sablier", 7.6, null, -6, 8, -0.3), giant("s1_raie", -10, 7, -16, 8, 0.5, 0.2), giant("s1_raie", 10.5, 8, -18, 8, -0.5, -0.2),
        clouds([[-9, -0.6, -11, 12, 3, 6], [9.5, -0.6, -12, 12, 3, 6], [0, -0.9, -9, 9, 2, 4]], [0x4a2c86, 0x9a5cb8, 0xf0b0d8], 0.12), sweets(90, [0, 0.8, -1.4, 9, 5, 4], 0.045, [0xffc84a, 0xffe49a], 7)]; },
    chars: [{ skin: "s1_moka", weapon: "shotgun", coat: "s1_coffre", x: -2, z: 0.55, ry: 0.55, aim: true }, { skin: "s1_sakura", weapon: "smg", coat: "s1_laque", x: 0.1, z: 1, ry: 0.05, walk: true, bag: "s1_butin" }, { skin: "s1_azur", weapon: "ar", coat: "s1_voielactee", x: 2.1, z: 0.5, ry: -0.55, aim: true }],
    cam: [[0, 0.95, 6.1], [0, 1.85, -1]], fov: 42, bloom: true },
  // Décharge : la horde déborde du cercle de ferraille (récompense du niveau 5)
  dch_ecran: { sky: [[0, "#160404"], [0.45, "#5a120a"], [0.75, "#c84a1c"], [1, "#ff9a4a"]], ground: 0x3a2a1e, fog: [0x5a1c10, 12, 55], hemi: [0xffa070, 0x2a140c, 1.35], key: [0xff7a3a, 4.2, [-5, 6, 6]], rim: [0x7aff3a, 2.2, [6, 3, 4]],
    sun: [0xff3a10, [-8, 6, -40], 30], title: "DÉCHARGE", sub: "La horde", titleCols: ["#ff5a2a", "#9aff5a"],
    props: () => [junk(-5.2, -4.5, 1.4), junk(5.6, -5.5, 1.6), fireBarrel(-3.2, -2.2), fireBarrel(4.2, -1.6), zombie("boss", 0.4, -6.2, 0.15, ZST.ROAR, 0.8), zombie("bullie", -2.8, -3.4, 0.5, ZST.WALK, 0.4), zombie("walker", 2.4, -2.6, -0.4, ZST.WALK, 1.3), zombie("sprinter", -0.9, -1.6, 0.25, ZST.RUN, 0.3), zombie("walker", 3.4, -0.6, -0.8, ZST.WALK, 2.1, 1), zombie("pig", -3.6, -0.4, 0.7, ZST.CHARGE, 0.5), zombie("archer", 5, -3.2, -0.6, ZST.DRAW, 0.9)],
    chars: [{ skin: "revenant", emote: "dch_rise", at: 3.3, x: -1.6, z: 1.1, ry: 0.25 }, { skin: "commando", weapon: "zombifier", x: 1.5, z: 1.6, ry: Math.PI - 0.35, aim: true }],
    cam: [[0.3, 1.45, 6.6], [0, 1.4, -1.5]], fov: 42, bloom: true },
};
// Vague 3 : les scènes du lot vivent dans vague3/ecrans.js, qui reçoit les décors tout prêts.
Object.assign(SCENES, v3Ecrans({ THREE, mesh, mat, glowM, gradientTex, glowSprite, shadowBlob, giant, clouds, balloon, biplane, lolly, sweets, cake, skyThrone, PINK, MINT, CREAM, GOLD, SKY }));

function build(def) {
  const sc = new THREE.Scene(), chars = [];
  sc.background = gradientTex(def.sky);
  if (def.fog) sc.fog = new THREE.Fog(def.fog[0], def.fog[1], def.fog[2]);
  sc.add(new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2]));
  const key = new THREE.DirectionalLight(def.key[0], def.key[1]); key.position.set(...def.key[2]); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 50 }); key.shadow.bias = -0.0004; sc.add(key);
  const rim = new THREE.DirectionalLight(def.rim[0], def.rim[1]); rim.position.set(...def.rim[2]); sc.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat(def.ground, def.groundM || { roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
  if (def.sea) { const s = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), mat(def.sea, { roughness: 0.15, metalness: 0.3 })); s.rotation.x = -Math.PI / 2; s.position.set(0, 0.02, -50); sc.add(s); }
  if (def.sun) { const s = glowSprite(def.sun[0], def.sun[2], 0.95); s.position.set(...def.sun[1]); sc.add(s); }
  if (def.planet) { const p = new THREE.Mesh(new THREE.SphereGeometry(9, 48, 32), mat(0x6a4aa8, { roughness: 0.8, emissive: 0x1a0a3a, emissiveIntensity: 0.5 })); p.position.set(16, 12, -40); sc.add(p);
    const r = new THREE.Mesh(new THREE.RingGeometry(11, 16, 64), new THREE.MeshBasicMaterial({ color: 0xd8b8ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); r.position.copy(p.position); r.rotation.set(1.2, 0.3, 0.2); sc.add(r); }
  if (def.pedestal) { sc.add(mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.9, 6), mat(0x1a2a6a, { metalness: 0.7, roughness: 0.3 }), 0, 0.45, -0.3)); sc.add(mesh(new THREE.TorusGeometry(1.45, 0.04, 6, 6), glowM(0x7af0ff, 3), 0, 0.92, -0.3, Math.PI / 2, 0, Math.PI / 6)); }
  for (const o of def.props ? def.props() : []) sc.add(o);
  for (const c of def.chars) {
    const ch = new Character(c.skin); ch.root.position.set(c.x, c.y || 0, c.z); ch.root.rotation.y = c.ry || 0;
    if (c.weapon) ch.setWeapon(c.weapon, [], c.coat); if (c.bag) ch.setBag(c.bag);
    sc.add(ch.root); if (!c.y) sc.add(shadowBlob(c.x, c.z));
    ch.update(0.016);
    if (c.emote) { ch.playEmote(c.emote); for (let t = 0; t < (c.at || 1); t += 0.05) ch.update(0.05); }
    else if (c.idle) { ch.setLobbyIdle(c.idle); for (let i = 0; i < 26; i++) ch.update(0.05); }
    else if (c.run) { ch.setState("sprint"); for (let i = 0; i < c.run; i++) ch.update(0.05, 7); }
    else if (c.walk) { ch.setState("walk"); for (let i = 0; i < 18; i++) ch.update(0.05, 1.5); }
    else if (c.aim) { ch.setAiming(true); ch.setState("aim"); for (let i = 0; i < 12; i++) ch.update(0.05); }
    else for (let i = 0; i < 12; i++) ch.update(0.05);
    ch.root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    chars.push(ch);
  }
  const cam = new THREE.PerspectiveCamera(def.fov || 38, W / H, 0.1, 400); cam.position.set(...def.cam[0]); cam.lookAt(...def.cam[1]);
  return { sc, cam, chars };
}

/** Retouches 2D : vignette, lueur douce, grain, bandes cinéma, titre. */
function grade(cv, def) {
  const g = cv.getContext("2d");
  if (def.bloom) { g.globalCompositeOperation = "screen"; g.filter = "blur(18px) brightness(0.9)"; g.globalAlpha = 0.45; g.drawImage(cv, 0, 0); g.filter = "none"; g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); v.addColorStop(0, "rgba(0,0,0,0)"); if (def.soft) v.addColorStop(0.55, `rgba(0,0,0,${def.vig * 0.24})`); v.addColorStop(1, `rgba(0,0,0,${def.vig ?? 0.55})`); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * (def.soft ? 4 : 10); d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(img, 0, 0);
  if (def.letterbox) { g.fillStyle = "#000"; g.fillRect(0, 0, W, 90); g.fillRect(0, H - 90, W, 90); }
  if (def.title) {
    g.textAlign = "right"; g.shadowColor = def.titleGlow || "rgba(122,240,255,0.8)"; g.shadowBlur = 24;
    g.font = "700 64px Rajdhani, sans-serif"; const grd = g.createLinearGradient(W - 900, 0, W - 80, 0); grd.addColorStop(0, def.titleCols?.[0] || "#7af0ff"); grd.addColorStop(1, def.titleCols?.[1] || "#ff6ad5"); g.fillStyle = grd; g.fillText(def.title, W - 80, 150);
    if (!def.srgb) g.shadowBlur = 0; g.font = "600 34px Rajdhani, sans-serif"; g.fillStyle = "rgba(255,255,255,0.85)"; g.fillText(def.sub.toUpperCase(), W - 82, 196);
  }
}

/** Écrans livrés en image seulement (les cochons du passe, les idées du joueur). */
const IMAGES = new Set(["cochon_scene", "cochon_famille", "i_ecran_gourmand", "i_ecran_coulisses"]);
/** Image (URL) d'un écran de chargement : rendue une seule fois, puis en mémoire et sur le disque. null = photo de la carte. */
export function loadingArt(id, renderer) {
  const def = SCENES[id]; if ((!def && !IMAGES.has(id)) || !renderer) return Promise.resolve(null);
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  if (wait.has(id)) return wait.get(id);
  const image = preview(id,"jpg");
  const job = image ? image.then(url => {
    if (url) { cache.set(id,url); return url; }
    return def ? renderArt(id,renderer,def) : null;
  }) : renderArt(id,renderer,def);
  wait.set(id,job);
  return job;
}
/** Les vignettes des écrans de chargement sont-elles déjà sur le disque (ou livrées avec le jeu) ? */
export async function scenesOnDisk() {
  const keys = new Set((await cacheKeys("img").catch(() => [])).map(String));
  return Object.keys(SCENES).every(id => cache.has(id) || preview(id, "jpg") || keys.has(`${VER}:${__LOADING_ART__}:${id}`));
}
function renderArt(id,renderer,def) {
  const job = queue = queue.then(() => new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 800 }))).then(async () => {
    const key = `${VER}:${__LOADING_ART__}:${id}`, disk = await cacheGet("img", key).catch(() => null);
    if (disk instanceof Blob) { const u = URL.createObjectURL(disk); cache.set(id, u); return u; }
    try { await document.fonts?.load("700 64px Rajdhani"); } catch {}
    const { sc, cam, chars } = build(def), rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    if (id === "season0" || def.srgb) rt.texture.colorSpace = THREE.SRGBColorSpace;
    const shadows = () => { const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = true; return () => { renderer.shadowMap.enabled = sm; }; };
    await compileOffscreen(renderer, sc, cam, rt, shadows);
    const old = renderer.getRenderTarget(), undo = shadows(); renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam);
    const px = new Uint8Array(W * H * 4), read = renderer.readRenderTargetPixelsAsync ? renderer.readRenderTargetPixelsAsync(rt, 0, 0, W, H, px) : renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
    // réglages du jeu remis AVANT d'attendre la lecture (avant : pendant ce temps, le salon se dessinait dans l'image de
    // l'écran de chargement, avec ombres forcées → écran figé et ~190 ms de shaders compilés pour rien)
    renderer.setRenderTarget(old); undo(); await read;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), im = new ImageData(new Uint8ClampedArray(px.buffer),W,H);
    // Retourner les lignes sur place, sans deuxième image RGBA de 8 Mo.
    const stride=W*4, row=new Uint8Array(stride);
    for(let a=0,b=px.length-stride;a<b;a+=stride,b-=stride){
      row.set(px.subarray(a,a+stride)); px.copyWithin(a,b,b+stride); px.set(row,b);
    }
    g.putImageData(im, 0, 0); grade(cv, def);
    for (const c of chars) c.dispose(); rt.dispose();
    // carte d'ombre de la lumière (2048² : ~32 Mo de mémoire graphique gardés par image générée avant) ; les zombies
    // gardent leurs formes, partagées avec la Décharge
    sc.traverse(o => { if (o.isLight) { o.dispose(); return; } if (o.isSkinnedMesh) { o.skeleton?.dispose(); o.material?.userData?.zombie && o.material.dispose(); return; }
      o.geometry?.dispose?.(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); } });
    sc.background?.dispose?.();
    const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.92)); if (blob) cachePut("img", key, blob).catch(() => {});
    const u = blob ? URL.createObjectURL(blob) : cv.toDataURL("image/jpeg", 0.92); cache.set(id, u); return u;
  }).catch(e => { console.warn("écran de chargement", id, e); return null; });
  return job;
}
export const hasScene = id => !!SCENES[id] || IMAGES.has(id);
