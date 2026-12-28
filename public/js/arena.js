// Arène du mode Décharge (affichage) : mur circulaire de ferraille (tôles, portières, palettes, pneus, barbelés),
// trois brèches avec gyrophares, rambardes en bois devant les brèches (bordures de jardin en rondins, abîmées selon leurs PV)
// et l'établi, qui s'équipe à chaque amélioration. Le rayon change quand on agrandit le cercle (mode Infini).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import D from "../../shared/decharge.js";

function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const corrugated = canvasTex(128, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 120 + Math.sin(x / w * Math.PI * 16) * 50; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.8})`; g.fillRect(x, 0, 1, h); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${40 + Math.random() * 30},10,${Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 7, 0, 7); g.fill(); } });
  const planks = canvasTex(64, 64, (g, w, h) => { g.fillStyle = "#7a5a38"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = `rgba(0,0,0,${0.2 + Math.random() * 0.2})`; g.fillRect(0, y, w, 2); for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(40,25,10,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, y + Math.random() * 14, 8 + Math.random() * 20, 1); } } });
  const log = canvasTex(32, 64, (g, w, h) => { g.fillStyle = "#6a4a2a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,18,8,${Math.random() * 0.4})`; g.fillRect(Math.random() * w, 0, 1 + Math.random() * 2, h); } });
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.2, ...o });
  MATS = {
    sheet: std({ map: corrugated, metalness: 0.45, roughness: 0.6, side: THREE.DoubleSide }), sheetRust: std({ map: corrugated, color: 0xb0704a, metalness: 0.35, roughness: 0.7, side: THREE.DoubleSide }),
    wood: std({ map: planks, roughness: 0.9, metalness: 0 }), log: std({ map: log, roughness: 0.95, metalness: 0 }), logEnd: std({ color: 0xa8845a, roughness: 0.9, metalness: 0 }),
    post: std({ color: 0x3a3632, metalness: 0.6, roughness: 0.5 }), rubber: std({ color: 0x161616, roughness: 0.95, metalness: 0 }), wire: std({ color: 0x8a8a86, metalness: 0.8, roughness: 0.35 }),
    paint: std({ vertexColors: true, metalness: 0.5, roughness: 0.45 }), glass: std({ color: 0x1a2430, metalness: 0.8, roughness: 0.15 }),
    red: new THREE.MeshBasicMaterial({ color: 0xff2a1a }), hazard: std({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = "#e8b818"; g.fillRect(0, 0, w, h); g.fillStyle = "#1a1a1a"; for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 8, 0); g.lineTo(i + 8 + h, h); g.lineTo(i + h, h); g.fill(); } }) }),
    steel: std({ color: 0x8a8e94, metalness: 0.85, roughness: 0.3 }), dark: std({ color: 0x24221e, metalness: 0.4, roughness: 0.7 }), bulb: new THREE.MeshBasicMaterial({ color: 0xffe0a0 }),
    lampOn: new THREE.MeshBasicMaterial({ color: 0x4fff8a }), lampOff: std({ color: 0x2a3a2a, metalness: 0.3, roughness: 0.6 }),
  };
  // rideau de fer de l'établi : lames horizontales
  const slats = corrugated.clone(); slats.center.set(0.5, 0.5); slats.rotation = Math.PI / 2; slats.repeat.set(4, 1); slats.needsUpdate = true;
  MATS.shutter = std({ map: slats, color: 0xb8bec6, metalness: 0.7, roughness: 0.38, side: THREE.DoubleSide });
  return MATS;
}
let glowTex = null;
const glowSprite = (color, size, op = 0.7) => { glowTex ||= canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op })); s.scale.setScalar(size); return s; };
function signTex(text, bg = "#1a1410", fg = "#ff6a2a") { return canvasTex(256, 64, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8); g.font = "700 34px Rajdhani, Impact, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 2); }); }

/** Ajoute une géométrie transformée à une liste par matériau (fusionnées ensuite : peu d'appels de dessin). */
function put(lists, mat, geo, x, y, z, ry = 0, rx = 0, rz = 0) { geo.rotateX(rx); geo.rotateZ(rz); geo.rotateY(ry); geo.translate(x, y, z); (lists.get(mat) || lists.set(mat, []).get(mat)).push(geo.index ? geo.toNonIndexed() : geo); }
function flush(lists, group) {
  for (const [mat, geos] of lists) {
    const clean = geos.map(g => { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color", "surfaceRM"].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (mat.vertexColors && !g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(0.6); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); } else if (!mat.vertexColors && g.attributes.color) g.deleteAttribute("color"); return g; });
    const m = new THREE.Mesh(mergeGeometries(clean, false), mat); m.castShadow = m.receiveShadow = true; group.add(m); clean.forEach(g => g.dispose());
  }
}

// Les surfaces opaques sans texture partagent une passe. Le métal et la
// rugosité restent constants par triangle, y compris sur la peinture colorée.
function packSurfaces(lists, M) {
  if (!M.surfaces) {
    const mat = M.surfaces = new THREE.MeshStandardMaterial({ vertexColors: true });
    mat.customProgramCacheKey = () => "arena-surfaces-v1";
    mat.onBeforeCompile = shader => {
      shader.vertexShader = "attribute vec2 surfaceRM; flat varying vec2 vRM;\n" +
        shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vRM = surfaceRM;");
      shader.fragmentShader = "flat varying vec2 vRM;\n" + shader.fragmentShader
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRM.x;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRM.y;");
    };
  }
  const parts = [];
  for (const mat of [M.post,M.rubber,M.wire,M.paint,M.glass,M.steel,M.dark]) {
    const geos = lists.get(mat);
    if (!geos) continue;
    lists.delete(mat);
    for (const geo of geos) {
      const n = geo.attributes.position.count, rm = new Float32Array(n * 2);
      const colors = mat.vertexColors ? null : new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        rm[i*2] = mat.roughness; rm[i*2+1] = mat.metalness;
        if (colors) mat.color.toArray(colors,i*3);
      }
      if (colors) geo.setAttribute("color", new THREE.BufferAttribute(colors,3));
      geo.setAttribute("surfaceRM", new THREE.BufferAttribute(rm,2));
      parts.push(geo);
    }
  }
  if (parts.length) lists.set(M.surfaces,parts);
}

export class Arena {
  constructor(scene, pack = false) {
    this.pack = pack;
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.R = 0; this.t = 0;
    this.gates = []; this.bars = [null, null, null]; this.barHp = [0, 0, 0]; this.benchLvl = 1;
  }
  /** (Re)construit le mur, les brèches et l'établi pour ce rayon. */
  build(R, benchLvl = 1) {
    if (this.R === R) return; this.R = R;
    for (const c of [...this.group.children]) { c.removeFromParent(); c.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    const M = mats(), lists = new Map(), rnd = (() => { let a = 1234; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
    const halfGate = (D.ARENA.gateW / 2 + 0.25) / R, segLen = 2.1;
    if(!this.city){
    const inGate = a => D.ARENA.gates.some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < halfGate);
    const n = Math.round(Math.PI * 2 * R / segLen), H = D.ARENA.wallH;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      if (inGate(am) || inGate(a0) || inGate(a1)) continue;
      const x = Math.cos(am) * R, z = Math.sin(am) * R, ry = -am + Math.PI / 2, w = 2 * R * Math.sin(Math.PI / n) + 0.05;
      const kind = rnd();
      if (kind < 0.42) { put(lists, rnd() < 0.5 ? M.sheet : M.sheetRust, new THREE.BoxGeometry(w, H * (0.92 + rnd() * 0.12), 0.05), x, H * 0.5, z, ry, 0, (rnd() - 0.5) * 0.06); }
      else if (kind < 0.62) { // portière de voiture
        const col = new THREE.Color().setHSL(rnd(), 0.35, 0.28 + rnd() * 0.15), g = new THREE.BoxGeometry(w * 0.95, H * 0.85, 0.09), c = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < c.length; k += 3) { c[k] = col.r; c[k + 1] = col.g; c[k + 2] = col.b; } g.setAttribute("color", new THREE.BufferAttribute(c, 3));
        put(lists, M.paint, g, x, H * 0.45, z, ry, 0, (rnd() - 0.5) * 0.1); put(lists, M.glass, new THREE.BoxGeometry(w * 0.6, H * 0.3, 0.1), x, H * 0.68, z, ry);
        put(lists, M.sheetRust, new THREE.BoxGeometry(w, H * 0.3, 0.05), x, H * 0.97, z, ry);
      } else if (kind < 0.82) { // palettes / planches
        for (let k = 0; k < 4; k++) put(lists, M.wood, new THREE.BoxGeometry(w * (0.9 + rnd() * 0.15), 0.26, 0.06), x, 0.18 + k * 0.33, z, ry, 0, (rnd() - 0.5) * 0.12);
      } else { // pneus empilés
        for (let k = 0; k < 4; k++) put(lists, M.rubber, new THREE.TorusGeometry(0.42, 0.16, 6, 12), x + Math.cos(am) * (rnd() - 0.5) * 0.1, 0.16 + k * 0.3, z + Math.sin(am) * (rnd() - 0.5) * 0.1, 0, Math.PI / 2, 0);
        put(lists, M.sheetRust, new THREE.BoxGeometry(w, H * 0.5, 0.04), x - Math.cos(am) * 0.3, H * 0.5, z - Math.sin(am) * 0.3, ry);
      }
      put(lists, M.post, new THREE.CylinderGeometry(0.06, 0.07, H + 0.45, 6), Math.cos(a0) * R, (H + 0.45) / 2, Math.sin(a0) * R);
    }
    // barbelés : une spirale sur le haut du mur, entre deux brèches
    for (let g = 0; g < 3; g++) {
      const a0 = D.ARENA.gates[g] + halfGate, a1 = D.ARENA.gates[(g + 1) % 3] - halfGate + (g === 2 ? Math.PI * 2 : 0), pts = [], steps = Math.round((a1 - a0) * R * 7);
      for (let i = 0; i <= steps; i++) { const a = a0 + (a1 - a0) * i / steps, k = i * 1.1; pts.push(new THREE.Vector3(Math.cos(a) * (R + Math.cos(k) * 0.16), H + 0.22 + Math.sin(k) * 0.16, Math.sin(a) * (R + Math.cos(k) * 0.16))); }
      put(lists, M.wire, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, 0.012, 3, false), 0, 0, 0);
    }
    }
    // brèches : grands poteaux, éboulis, panneau
    this.gates = [];
    for (let g = 0; g < 3; g++) {
      const a = D.ARENA.gates[g], ax = Math.cos(a), az = Math.sin(a), px = -az, pz = ax, hw = D.ARENA.gateW / 2 + 0.2;
      for (const s of [-1, 1]) { put(lists, M.dark, new THREE.BoxGeometry(0.28, 2.7, 0.28), ax * R + px * hw * s, 1.35, az * R + pz * hw * s, -a); put(lists, M.hazard, new THREE.BoxGeometry(0.3, 0.6, 0.3), ax * R + px * hw * s, 0.3, az * R + pz * hw * s, -a); }
      put(lists, M.dark, new THREE.BoxGeometry(0.2, 0.2, hw * 2 + 0.3), ax * R, 2.6, az * R, -a);
      for (let k = 0; k < 7; k++) put(lists, rnd() < 0.5 ? M.dark : M.sheetRust, new THREE.BoxGeometry(0.2 + rnd() * 0.4, 0.08 + rnd() * 0.12, 0.2 + rnd() * 0.4), ax * (R + 0.6 + rnd() * 1.2) + px * (rnd() - 0.5) * 2.6, 0.05, az * (R + 0.6 + rnd() * 1.2) + pz * (rnd() - 0.5) * 2.6, rnd() * 3);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.38), new THREE.MeshBasicMaterial({ map: signTex(`☠ ${D.ARENA.gateNames[g].toUpperCase()} ☠`), side: THREE.DoubleSide })); sign.position.set(ax * (R - 0.12), 2.25, az * (R - 0.12)); sign.rotation.y = -a + Math.PI / 2; this.group.add(sign);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), M.red); lamp.position.set(ax * R, 2.85, az * R); const halo = glowSprite(0xff2a1a, 1.6, 0.6); halo.position.copy(lamp.position); this.group.add(lamp, halo);
      this.gates.push({ a, halo, x: ax * R, z: az * R });
    }
    if (this.pack) packSurfaces(lists,M);
    flush(lists, this.group);
    this.group.traverse(o => {
      if (!o.isMesh) return;
      o.staticShadow = true;
      o.updateMatrix(); o.matrixAutoUpdate = false;
    });
    // rambardes et établi (à la nouvelle position)
    for (let g = 0; g < 3; g++) { this.bars[g] = null; this.barHp[g] = -1; }
    this.bench = this.buildBench(); this.benchLvl = 0; this.setBench(benchLvl);
  }
  /** Rambarde = bordure de jardin en rondins de bois, plus ou moins abîmée selon ses PV (k = 0..1). */
  setBar(g, k, wire=false) {
    if(this.bars[g] && this.bars[g].userData.wire!==wire)this.barHp[g]=-1;
    if (this.barHp[g] === k) return;
    if (k > 0 && Math.abs((this.barHp[g] ?? -1) - k) < 0.04 && this.bars[g]) return;
    const prev = this.barHp[g]; this.barHp[g] = k;
    if (this.bars[g]) { this.bars[g].removeFromParent(); this.bars[g].traverse(o => { if (o.isMesh) o.geometry.dispose(); }); this.bars[g] = null; }
    if (k <= 0) return prev > 0 ? "broken" : null;
    const M = mats(), a = D.ARENA.gates[g], R = this.R, grp = new THREE.Group(), ax = Math.cos(a), az = Math.sin(a), px = -az, pz = ax, N = 13, w = D.ARENA.gateW + 0.2;
    const lists = new Map(), seed = g * 97 + 7; let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const keep = Math.ceil(N * Math.min(1, k * 1.15));
    for (let i = 0; i < N; i++) {
      if (i >= keep && rnd() < 0.85) continue;
      const lat = -w / 2 + (i + 0.5) * w / N, h = 0.5 + rnd() * 0.18 - (k < 0.4 ? rnd() * 0.25 : 0), tilt = (1 - k) * (rnd() - 0.5) * 0.9;
      const x = ax * (R + 0.15) + px * lat, z = az * (R + 0.15) + pz * lat;
      put(lists, M.log, new THREE.CylinderGeometry(0.11, 0.12, h, 8), x, h / 2, z, rnd() * 3, tilt * 0.4, tilt);
      put(lists, M.logEnd, new THREE.CircleGeometry(0.11, 8), x, h + 0.001, z, 0, -Math.PI / 2, 0);
    }
    put(lists, M.wire, new THREE.TorusGeometry(w / 2, 0.01, 3, 24, Math.PI), ax * (R + 0.15), 0.32, az * (R + 0.15), -a + Math.PI / 2, Math.PI / 2, 0); // fil de fer qui tient les rondins
    grp.userData.wire=wire;
    if(wire)for(let i=0;i<13;i++){
      const l=w*(i/12-.5);
      put(lists,M.wire,new THREE.TorusGeometry(.19,.019,4,10),ax*(R+.22)+px*l,.67,az*(R+.22)+pz*l,-a+.5,0,0);
    }
    flush(lists, grp); this.group.add(grp); this.bars[g] = grp;
    return prev <= 0 ? "built" : null;
  }
  buildBench() {
    const M = mats(), R = this.R, [bx, bz] = D.benchPos(R), g = new THREE.Group(); g.position.set(bx, 0, bz); g.rotation.y = Math.atan2(-bx, -bz); // face au centre
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.95), M.wood); top.position.y = 0.92; g.add(top);
    for (const [x, z] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), M.post); l.position.set(x, 0.45, z); g.add(l); }
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.85), M.wood); shelf.position.y = 0.3; g.add(shelf);
    const vise = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.2), M.steel); vise.position.set(0.85, 1.06, 0.2); g.add(vise);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.06), M.wood); board.position.set(0, 1.65, -0.5); g.add(board);
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3 + (i % 2) * 0.12, 0.03), M.steel); t.position.set(-0.9 + i * 0.32, 1.7, -0.45); t.rotation.z = (i % 3 - 1) * 0.2; g.add(t); }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.36), new THREE.MeshBasicMaterial({ map: signTex("ÉTABLI", "#14100c", "#4fff8a") })); sign.position.set(0, 2.5, -0.46); g.add(sign);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M.bulb); lamp.position.set(-0.7, 2.05, -0.2); const halo = glowSprite(0xffd890, 1.8, 0.55); halo.position.copy(lamp.position); g.add(lamp, halo);
    // rideau de fer devant les outils : fermé tant qu'on n'utilise pas l'établi, il remonte dans son coffre à l'ouverture
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.16, 0.16), M.dark); box.position.set(0, 2.2, -0.4); g.add(box);
    this.shutter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 0.03), M.shutter); this.shutter.position.set(0, 1.62, -0.42); g.add(this.shutter);
    this.shutterBar = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.05, 0.06), M.steel); g.add(this.shutterBar);
    this.shutterK = 1; this.shutterWant = 1; this.placeShutter();
    // voyants de niveau (1 à 5), sur le coffre du rideau
    // Les cinq voyants se répartissent en deux plages contiguës.
    const bulbs = Array.from({length:5}, (_,i) => new THREE.SphereGeometry(.04,8,6).translate(-.4+i*.2,2.2,-.31));
    this.bulbIndices = bulbs[0].index.count;
    this.lights = new THREE.Mesh(mergeGeometries(bulbs,false), [M.lampOn,M.lampOff]);
    bulbs.forEach(b => b.dispose());
    g.add(this.lights);
    // tas de ferraille à côté
    for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2 + Math.random() * 0.3, 0.08 + Math.random() * 0.15, 0.2 + Math.random() * 0.3), Math.random() < 0.5 ? M.sheetRust : M.steel); p.position.set(1.55 + Math.random() * 0.6, 0.06 + Math.random() * 0.25, (Math.random() - 0.5) * 0.8); p.rotation.set(Math.random(), Math.random() * 3, Math.random()); g.add(p); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    // pièces fixes de l'établi : une par matière au lieu d'une vingtaine (même image)
    const sets = new Map();
    for (const o of [...g.children]) if (o.isMesh && !o.children.length && o !== this.shutter && o !== this.shutterBar && o !== this.lights) { const k = o.material.uuid + o.castShadow + o.receiveShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); }
    for (const l of sets.values()) if (l.length > 1) {
      const m = new THREE.Mesh(mergeGeometries(l.map(o => { o.updateMatrix(); return o.geometry.applyMatrix4(o.matrix); }), false), l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = l[0].receiveShadow;
      for (const o of l) { o.removeFromParent(); o.geometry.dispose(); } g.add(m);
    }
    // Le châssis ne bouge qu'à la reconstruction de l'arène, qui invalide les ombres.
    for (const part of g.children) {
      if (!part.isMesh || part === this.shutter || part === this.shutterBar) continue;
      part.staticShadow = true;
      part.updateMatrix(); part.matrixAutoUpdate = false;
    }
    this.extras = new THREE.Group(); g.add(this.extras); this.group.add(g); this.benchHalo = halo;
    return g;
  }
  /** Rideau de fer : k = 1 fermé (déroulé), 0 ouvert (enroulé dans le coffre). */
  placeShutter() { const k = Math.max(0.04, this.shutterK); this.shutter.scale.y = k; this.shutter.position.y = 2.12 - k * 0.5; this.shutterBar.position.set(0, 2.12 - k, -0.41); }
  setBenchOpen(open) { this.shutterWant = open ? 0 : 1; }
  /** L'établi s'équipe à chaque niveau (boîte à outils, enclume et chalumeau, groupe électrogène, néon). */
  setBench(lvl) {
    if (lvl === this.benchLvl) return; this.benchLvl = lvl; const M = mats(), X = this.extras;
    this.fan = null;
    const geo = this.lights.geometry, split = Math.max(0,Math.min(5,lvl))*this.bulbIndices;
    geo.clearGroups();
    if (split) geo.addGroup(0, split, 0);
    if (split < geo.index.count) geo.addGroup(split, geo.index.count-split, 1);
    for (const c of [...X.children]) { c.removeFromParent(); c.traverse(o => o.geometry?.dispose()); }
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; X.add(m); return m; };
    if (lvl >= 2) { add(new THREE.BoxGeometry(0.5, 0.25, 0.28), new THREE.MeshStandardMaterial({ color: 0xc8302a, metalness: 0.5, roughness: 0.4 }), -0.6, 1.1, 0.15); add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), M.steel, 0.3, 0.98, 0.1, Math.PI / 2, 0, 0); }
    if (lvl >= 3) { add(new THREE.BoxGeometry(0.45, 0.25, 0.25), M.dark, -1.6, 0.62, 0.2); add(new THREE.BoxGeometry(0.3, 0.5, 0.25), M.dark, -1.6, 0.25, 0.2); add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x2a6a3a, metalness: 0.5 }), 1.6, 0.25, -0.3); }
    if (lvl >= 4) { add(new THREE.BoxGeometry(0.8, 0.55, 0.5), new THREE.MeshStandardMaterial({ color: 0xd8a02a, metalness: 0.4, roughness: 0.5 }), 1.9, 0.28, 0.3); this.fan = add(new THREE.BoxGeometry(0.42, 0.04, 0.06), M.dark, 1.9, 0.3, 0.56); }
    if (lvl >= 5) { const neon = add(new THREE.TorusGeometry(0.28, 0.025, 6, 20), new THREE.MeshBasicMaterial({ color: 0x4fff8a }), 0, 2.75, -0.45); neon.userData.neon = 1; const s = glowSprite(0x4fff8a, 1.6, 0.45); s.position.set(0, 2.75, -0.4); X.add(s); }
  }
  update(dt, now) {
    this.t += dt;
    for (const G of this.gates) G.halo.material.opacity = 0.35 + 0.35 * Math.max(0, Math.sin(this.t * 4 + G.a * 3));
    if (this.fan) this.fan.rotation.z += dt * 25;
    if (this.shutter && this.shutterK !== this.shutterWant) { // le rideau roule (vite en descendant, avec un petit rebond en bas)
      const sp = this.shutterWant > this.shutterK ? 4.2 : 3.2; this.shutterK += Math.sign(this.shutterWant - this.shutterK) * Math.min(Math.abs(this.shutterWant - this.shutterK), dt * sp);
      if (this.shutterK === 1) this.shutterBounce = 0.12; this.placeShutter();
    }
    if (this.shutterBounce > 0) { this.shutterBounce = Math.max(0, this.shutterBounce - dt); this.shutterBar.position.y = 1.12 + Math.sin(this.shutterBounce * 60) * this.shutterBounce * 0.15; }
    if (this.benchHalo) this.benchHalo.material.opacity = 0.45 + Math.sin(this.t * 13) * 0.04 + (Math.random() < 0.01 ? -0.3 : 0);
  }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); if (o.isSprite || (o.isMesh && o.material?.map && o.material !== mats().sheet)) o.material?.dispose?.(); }); }
}
