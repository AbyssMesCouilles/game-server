// Écrans de chargement personnalisables : chaque écran est une petite scène 3D (vrais personnages du jeu, poses d'emotes,
// décor, lumières) rendue une seule fois en 1920×1080 avec anticrénelage, retouchée (vignette, grain, lueur, titre),
// puis gardée en mémoire et sur le disque. « default » = la photo de la carte (comportement d'origine).
import * as THREE from "three";
import { Character } from "./character.js";
import { preview } from "./previews.js";
import { cacheGet, cachePut } from "./diskcache.js";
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
  // Décharge : la horde déborde du cercle de ferraille (récompense du niveau 5)
  dch_ecran: { sky: [[0, "#160404"], [0.45, "#5a120a"], [0.75, "#c84a1c"], [1, "#ff9a4a"]], ground: 0x3a2a1e, fog: [0x5a1c10, 12, 55], hemi: [0xffa070, 0x2a140c, 1.35], key: [0xff7a3a, 4.2, [-5, 6, 6]], rim: [0x7aff3a, 2.2, [6, 3, 4]],
    sun: [0xff3a10, [-8, 6, -40], 30], title: "DÉCHARGE", sub: "La horde", titleCols: ["#ff5a2a", "#9aff5a"],
    props: () => [junk(-5.2, -4.5, 1.4), junk(5.6, -5.5, 1.6), fireBarrel(-3.2, -2.2), fireBarrel(4.2, -1.6), zombie("boss", 0.4, -6.2, 0.15, ZST.ROAR, 0.8), zombie("bullie", -2.8, -3.4, 0.5, ZST.WALK, 0.4), zombie("walker", 2.4, -2.6, -0.4, ZST.WALK, 1.3), zombie("sprinter", -0.9, -1.6, 0.25, ZST.RUN, 0.3), zombie("walker", 3.4, -0.6, -0.8, ZST.WALK, 2.1, 1), zombie("pig", -3.6, -0.4, 0.7, ZST.CHARGE, 0.5), zombie("archer", 5, -3.2, -0.6, ZST.DRAW, 0.9)],
    chars: [{ skin: "revenant", emote: "dch_rise", at: 3.3, x: -1.6, z: 1.1, ry: 0.25 }, { skin: "commando", weapon: "zombifier", x: 1.5, z: 1.6, ry: Math.PI - 0.35, aim: true }],
    cam: [[0.3, 1.45, 6.6], [0, 1.4, -1.5]], fov: 42, bloom: true },
};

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
    if (c.weapon) ch.setWeapon(c.weapon); if (c.bag) ch.setBag(c.bag);
    sc.add(ch.root); if (!c.y) sc.add(shadowBlob(c.x, c.z));
    ch.update(0.016);
    if (c.emote) { ch.playEmote(c.emote); for (let t = 0; t < (c.at || 1); t += 0.05) ch.update(0.05); }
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
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.55)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(img, 0, 0);
  if (def.letterbox) { g.fillStyle = "#000"; g.fillRect(0, 0, W, 90); g.fillRect(0, H - 90, W, 90); }
  if (def.title) {
    g.textAlign = "right"; g.shadowColor = "rgba(122,240,255,0.8)"; g.shadowBlur = 24;
    g.font = "700 64px Rajdhani, sans-serif"; const grd = g.createLinearGradient(W - 900, 0, W - 80, 0); grd.addColorStop(0, def.titleCols?.[0] || "#7af0ff"); grd.addColorStop(1, def.titleCols?.[1] || "#ff6ad5"); g.fillStyle = grd; g.fillText(def.title, W - 80, 150);
    g.shadowBlur = 0; g.font = "600 34px Rajdhani, sans-serif"; g.fillStyle = "rgba(255,255,255,0.85)"; g.fillText(def.sub.toUpperCase(), W - 82, 196);
  }
}

/** Image (URL) d'un écran de chargement : rendue une seule fois, puis en mémoire et sur le disque. null = photo de la carte. */
export function loadingArt(id, renderer) {
  const def = SCENES[id]; if (!def || !renderer) return Promise.resolve(null);
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  if (wait.has(id)) return wait.get(id);
  const image = preview(id,"jpg");
  const job = image ? image.then(url => {
    if (url) { cache.set(id,url); return url; }
    return renderArt(id,renderer,def);
  }) : renderArt(id,renderer,def);
  wait.set(id,job);
  return job;
}
function renderArt(id,renderer,def) {
  const job = queue = queue.then(() => new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 800 }))).then(async () => {
    const key = `${VER}:${__LOADING_ART__}:${id}`, disk = await cacheGet("img", key).catch(() => null);
    if (disk instanceof Blob) { const u = URL.createObjectURL(disk); cache.set(id, u); return u; }
    try { await document.fonts?.load("700 64px Rajdhani"); } catch {}
    const { sc, cam, chars } = build(def), rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    if (id === "season0") rt.texture.colorSpace = THREE.SRGBColorSpace;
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
export const hasScene = id => !!SCENES[id];
