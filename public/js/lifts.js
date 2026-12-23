// Ascenseurs (Centre commercial, Chantier) : cabine mobile et portes palières. La cage fixe (vitres, enclos, mât,
// chapeau) fait partie des boîtes de la carte. Le serveur décide (appel, départ, arrivée, sécurité) ; ici on anime,
// on déplace les collisions de la cabine (en hauteur seulement : la grille au sol reste valable) et on porte le joueur.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const GATE_T = 0.6; // durée d'ouverture / fermeture des portes palières (s)

function tex(key, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.userData.key = key; return t;
}
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const plate = new THREE.MeshStandardMaterial({ color: 0xa6abb0, metalness: 0.6, roughness: 0.5, map: tex("liftFloor", 128, 128, (g, w, h) => {
    g.fillStyle = "#5c6065"; g.fillRect(0, 0, w, h); g.fillStyle = "#8f949a";
    for (let y = 4; y < h; y += 16) for (let x = (y >> 4) % 2 ? 12 : 4; x < w; x += 16) { g.save(); g.translate(x, y); g.rotate(((x + y) >> 4) % 2 ? 0.7 : -0.7); g.fillRect(-4, -1, 8, 2); g.restore(); } // tôle larmée
  }) });
  plate.map.repeat.set(2, 2);
  const grid = tex("liftMesh", 64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#c9b24a"; g.lineWidth = 2; for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  grid.repeat.set(4, 4);
  MATS = {
    plate, steel: new THREE.MeshStandardMaterial({ color: 0xa4aab0, metalness: 0.8, roughness: 0.3 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe0b23a, metalness: 0.35, roughness: 0.55 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff3da }),
    glass: new THREE.MeshStandardMaterial({ color: 0xd6ecf2, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.25, depthWrite: false }),
    mesh: new THREE.MeshLambertMaterial({ map: grid, alphaTest: 0.5, side: THREE.DoubleSide }),
  };
  return MATS;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
function part(parent, m, w, h, d, x, y, z, shadow = true) { const o = new THREE.Mesh(BOX, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; }

/** Construit les ascenseurs de la carte. collider(cx, cy, cz, sx, sy, sz, mat, climbable) : boîte de collision du monde. */
export function buildLifts(scene, MAP, collider) {
  const out = new Map();
  for (const L of MAP.lifts || []) {
    const M = mats(), fx = L.face[0] !== 0, s = fx ? L.face[0] : L.face[1], cage = L.kind === "cage", h = L.h;
    const x0 = L.x - L.w / 2, z0 = L.z - L.d / 2, W = fx ? L.d : L.w; // W : largeur de l'ouverture
    const faceP = fx ? (s < 0 ? x0 : x0 + L.w) : (s < 0 ? z0 : z0 + L.d);
    // ---- cabine (groupe qui monte et descend) ----
    // pièces fusionnées par matériau : 3 ou 4 appels de dessin par cabine
    const g = new THREE.Group(); g.position.set(L.x, L.stops[0], L.z); scene.add(g);
    const acc = new Map(), add = (m, w, hh, d, x, y, z) => { const b = new THREE.BoxGeometry(w, hh, d); b.translate(x, y, z); if (!acc.has(m)) acc.set(m, []); acc.get(m).push(b); };
    add(M.plate, L.w, 0.15, L.d, 0, -0.075, 0);
    add(cage ? M.mesh : M.steel, L.w, 0.08, L.d, 0, h + 0.14, 0);
    add(M.lamp, L.w * 0.5, 0.02, L.d * 0.4, 0, h + 0.09, 0); // plafonnier
    const hw = L.w / 2 - 0.04, hd = L.d / 2 - 0.04;
    for (const [px, pz] of [[-hw, -hd], [-hw, hd], [hw, -hd], [hw, hd]]) add(cage ? M.yellow : M.steel, 0.08, h + 0.1, 0.08, px, (h + 0.1) / 2, pz);
    // parois : grillage (monte-charge) ou main courante (cabine vitrée, la cage autour est en verre) — pas du côté des portes
    const walls = [];
    const sides = fx ? [["z", -1], ["z", 1], ["x", -s]] : [["x", -1], ["x", 1], ["z", -s]];
    for (const [ax, e] of sides) {
      const along = ax === "x" ? L.d : L.w, px = ax === "x" ? e * (L.w / 2 - 0.03) : 0, pz = ax === "z" ? e * (L.d / 2 - 0.03) : 0;
      if (cage) {
        add(M.mesh, ax === "x" ? 0.04 : along, h, ax === "x" ? along : 0.04, px, h / 2, pz);
        add(M.yellow, ax === "x" ? 0.06 : along, 0.06, ax === "x" ? along : 0.06, px, 1.1, pz); // lisse à mi-hauteur
        walls.push({ c: collider(L.x + px, L.stops[0], L.z + pz, ax === "x" ? 0.06 : along, h, ax === "x" ? along : 0.06, "metal", false), y0: 0, y1: h });
      } else add(M.steel, ax === "x" ? 0.05 : along - 0.3, 0.05, ax === "x" ? along - 0.3 : 0.05, px * 0.92, 0.95, pz * 0.92); // main courante
    }
    for (const [m, list] of acc) { const o = new THREE.Mesh(mergeGeometries(list, false), m); list.forEach(b => b.dispose()); o.castShadow = m !== M.lamp && m !== M.mesh; o.receiveShadow = m !== M.lamp; g.add(o); }
    const cols = [
      { c: collider(L.x, L.stops[0] - 0.15, L.z, L.w, 0.15, L.d, "metal", false), y0: -0.15, y1: 0 },
      { c: collider(L.x, L.stops[0] + h + 0.1, L.z, L.w, 0.1, L.d, "metal", false), y0: h + 0.1, y1: h + 0.2 },
      ...walls,
    ];
    // ---- portes palières : une par arrêt (vitrées qui s'écartent, ou grille qui monte) ----
    const gp = faceP + s * 0.03, gates = L.stops.map(y => {
      const grp = new THREE.Group(), panels = []; scene.add(grp);
      if (cage) { const p = part(grp, M.mesh, fx ? 0.04 : W, h, fx ? W : 0.04, fx ? gp : L.x, y + h / 2, fx ? L.z : gp, false); p.userData.base = p.position.clone(); panels.push([p, 0, 1]); }
      else for (const e of [-1, 1]) {
        const p = part(grp, M.glass, fx ? 0.03 : W / 2 - 0.02, h - 0.04, fx ? W / 2 - 0.02 : 0.03, fx ? gp : L.x + e * W / 4, y + h / 2, fx ? L.z + e * W / 4 : gp, false);
        p.renderOrder = 2; p.userData.base = p.position.clone(); panels.push([p, e, 0]);
      }
      const col = collider(fx ? gp : L.x, y, fx ? L.z : gp, fx ? 0.06 : W, h, fx ? W : 0.06, "metal", false);
      return { y, grp, panels, col, k: 0, target: 0 };
    });
    const LS = {
      L, g, cols, gates, y: L.stops[0], at: 0, to: 0, ph: "open", dy: 0, x0, x1: x0 + L.w, z0, z1: z0 + L.d, faceP, s, fx,
      /** Le serveur annonce un changement : fermeture, départ, arrivée (instant : à l'arrivée dans la partie). */
      set(m, instant = false) {
        this.at = m.at; this.to = m.to; this.ph = m.ph; if (instant || m.ph !== "move" || Math.abs(m.y - this.y) > 0.6) this.y = m.y;
        if (m.ph === "move") { this.y0 = this.y; this.t0 = performance.now(); } // trajet suivi sur l'horloge (rattrape une image figée)
        if (m.ph === "open") this.y = L.stops[m.at];
        this.gates.forEach((G, i) => { G.target = m.ph === "open" && i === m.at ? 1 : 0; G.col.disabled = G.target === 1; if (instant) G.k = G.target; });
        this.place(); this.dirty = true;
      },
      /** Avance la cabine et les portes ; rend le déplacement vertical de cette image. */
      step(dt) {
        let dy = 0;
        if (this.ph === "move") { const ty = L.stops[this.to], dir = Math.sign(ty - this.y0), yy = this.y0 + dir * L.speed * (performance.now() - this.t0) / 1000, ny = dir > 0 ? Math.min(ty, yy) : dir < 0 ? Math.max(ty, yy) : ty; dy = ny - this.y; this.y = ny; }
        for (const G of this.gates) if (G.k !== G.target) { G.k = G.target > G.k ? Math.min(G.target, G.k + dt / GATE_T) : Math.max(G.target, G.k - dt / GATE_T); this.dirty = true; }
        if (dy || this.dirty) this.place();
        this.dy = dy; return dy;
      },
      place() {
        this.g.position.y = this.y;
        for (const { c, y0, y1 } of this.cols) { c.min.y = this.y + y0; c.max.y = this.y + y1; }
        for (const G of this.gates) for (const [p, e, up] of G.panels) {
          const b = p.userData.base, k = G.k * G.k * (3 - 2 * G.k); // douceur en début et fin de course
          p.position.copy(b); if (up) p.position.y = b.y + k * (h - 0.25); else p.position[fx ? "z" : "x"] = b[fx ? "z" : "x"] + e * k * (W / 2 - 0.08);
        }
        this.dirty = false; // pièces mobiles : dessinées à chaque mise à jour des ombres (pas dans le cache du décor fixe)
      },
      /** Debout sur le plancher (à sa hauteur actuelle). */
      on(p) { return p.x > this.x0 + 0.02 && p.x < this.x1 - 0.02 && p.z > this.z0 + 0.02 && p.z < this.z1 - 0.02 && Math.abs(p.y - this.y) < 0.2; },
      /** Le joueur (pieds en pos) est dans la cabine ? (au niveau du plancher, ou juste au-dessus) */
      inside(p, tol = 0.25) { return p.x > this.x0 + 0.05 && p.x < this.x1 - 0.05 && p.z > this.z0 + 0.05 && p.z < this.z1 - 0.05 && p.y > this.y - tol && p.y < this.y + 1.2; },
      /** Debout sur le plancher avant ce déplacement : la cabine le porte. */
      carries(p) { return p.x > this.x0 + 0.02 && p.x < this.x1 - 0.02 && p.z > this.z0 + 0.02 && p.z < this.z1 - 0.02 && Math.abs(p.y - (this.y - this.dy)) < 0.2; },
      /** Près d'une porte palière (arrêt le plus proche de sa hauteur), ou dans la cabine. */
      near(p) {
        if (this.inside(p)) return true;
        const i = this.stopNear(p.y); if (i < 0) return false;
        const a = this.fx ? p.z - L.z : p.x - L.x, n = (this.fx ? p.x : p.z) - this.faceP; // n : distance devant les portes (côté extérieur)
        return Math.abs(a) < W / 2 + 0.6 && n * s > -0.1 && n * s < 2.2;
      },
      stopNear(y) { let best = -1, bd = 1.3; L.stops.forEach((sy, i) => { if (Math.abs(sy - y) < bd) { bd = Math.abs(sy - y); best = i; } }); return best; },
    };
    LS.place();
    out.set(L.id, LS);
  }
  return out;
}
