// Chargement des cartes (public/data/maps/*.json) et précalcul de leur géométrie pour le serveur.
const fs = require("fs");
const path = require("path");
const { secretSpot } = require("../shared/secrets");

const DIR = path.join(__dirname, "..", "public", "data", "maps");
const CH = 2.59;
const maps = new Map();

function build(id, M) {
  M=require('../shared/fixtures')(require('../shared/panes')(M));
  const H = M.half, T = M.wall.thick, S = H * 2 + T * 2, W = M.wall.height;
  const boxes = [];
  const add = (cx, cy, cz, sx, sy, sz, mat, extra = {}) => boxes.push({ min: [cx - sx / 2, cy, cz - sz / 2], max: [cx + sx / 2, cy + sy, cz + sz / 2], mat, ...extra });
  add(0, 0, -H - T / 2, S, W, T, "concrete"); add(0, 0, H + T / 2, S, W, T, "concrete");
  add(-H - T / 2, 0, 0, T, W, S, "concrete"); add(H + T / 2, 0, 0, T, W, S, "concrete");
  for (const [x, z, long, ax, lvl] of M.containers || []) { const len = long ? 12.19 : 6.06; add(x, lvl * CH, z, ax ? len : 2.44, CH, ax ? 2.44 : len, "metal"); }
  for (const b of M.boxes || []) boxes.push({ min: b.min, max: b.max, mat: b.mat, pass: b.look!=="glass" && !!b.pass, ...(b.brk ? { id: b.id } : {}), ...(b.hidden || b.look === "glass" || b.look === "fence" ? { clair: true } : {}) }); // brk : mur cassable

  for (const c of M.crates || []) add(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, "wood", { id: c.id });
  for (const b of M.barriers || []) add(b.x, b.y || 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, "concrete", { id: b.id });
  for (const g of M.barrels || []) add(g.x, g.y || 0, g.z, 0.6, 0.92, 0.6, "metal", { id: g.id });
  for (const d of M.doors || []) add(d.x, d.y || 0, d.z, d.ax === "x" ? d.w : 0.12, d.h, d.ax === "x" ? 0.12 : d.w, "wood", { id: d.id, door: true }); // fermée : bloque (ouverte : « morte »)
  const holes = M.holes || [];
  index(boxes, H + T + 1);
  if (M.loose?.length) {
    M.loose.forEach((b,i)=>{b.index=i;});
    index(M.loose,H+T+1);
  }
  return {
    id, data: M, name: M.name || id, half: H, boxes, holes, spawns: M.spawns, spots: M.spots,
    inHole: (x, z) => holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]),
    pickupCount: M.pickupCount || Math.max(14, Math.round((M.spots || []).length * 0.55)),
  };
}

/** Grille au sol (cases de 4 m) : les tirs, projectiles et explosions ne testent que les boîtes des cases traversées,
 *  au lieu des milliers de boîtes de la carte. Ajoute boxes.near(x0,z0,x1,z1) et boxes.alongRay(o,d,len). */
function index(boxes, half) {
  const C = 4, N = Math.ceil(half * 2 / C), cells = Array.from({ length: N * N }, () => []), big = [];
  const ci = v => Math.max(0, Math.min(N - 1, Math.floor((v + half) / C)));
  for (const b of boxes) {
    const x0 = ci(b.min[0]), x1 = ci(b.max[0]), z0 = ci(b.min[2]), z1 = ci(b.max[2]);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 64) { big.push(b); continue; } // murs d'enceinte : toujours testés
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) cells[z * N + x].push(b);
  }
  let stamp = 0; const seen = new Map(), out = [];
  const collect = (cx, cz) => { for (const b of cells[cz * N + cx]) if (seen.get(b) !== stamp) { seen.set(b, stamp); out.push(b); } };
  boxes.near = (x0, z0, x1, z1) => {
    stamp++; out.length = 0; for (const b of big) out.push(b);
    for (let x = ci(x0); x <= ci(x1); x++) for (let z = ci(z0); z <= ci(z1); z++) collect(x, z);
    return out;
  };
  boxes.alongRay = (o, d, len) => { // parcours des cases (DDA) le long du segment, en 2D
    stamp++; out.length = 0; for (const b of big) out.push(b);
    let cx = ci(o[0]), cz = ci(o[2]); const ex = ci(o[0] + d[0] * len), ez = ci(o[2] + d[2] * len);
    const sx = d[0] > 0 ? 1 : -1, sz = d[2] > 0 ? 1 : -1;
    const dx = Math.abs(d[0]) > 1e-9 ? C / Math.abs(d[0]) : Infinity, dz = Math.abs(d[2]) > 1e-9 ? C / Math.abs(d[2]) : Infinity;
    const bx = (cx + (sx > 0 ? 1 : 0)) * C - half, bz = (cz + (sz > 0 ? 1 : 0)) * C - half;
    let tx = dx === Infinity ? Infinity : (bx - o[0]) / d[0], tz = dz === Infinity ? Infinity : (bz - o[2]) / d[2];
    for (let i = 0; i < N * 2 + 2; i++) {
      collect(cx, cz);
      if (cx === ex && cz === ez) break;
      if (tx < tz) { if (tx > len) break; cx += sx; tx += dx; } else { if (tz > len) break; cz += sz; tz += dz; }
      if (cx < 0 || cz < 0 || cx >= N || cz >= N) break;
    }
    return out;
  };
}

/** Le décor ne sert qu'au joueur (15 Mo de mémoire pour rien ici). La statuette se cache d'après lui : son endroit est calculé avant. */
function allege(m) { secretSpot(m.data); m.data.decor = []; m.data.paquet = null; return m; }
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".json") && !f.includes("_regen") && !f.startsWith("heist-"))) {
  try { const M = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); maps.set(M.id || f.replace(".json", ""), allege(build(M.id || f.replace(".json", ""), M))); }
  catch (e) { console.error("Carte illisible :", f, e.message); }
}
console.log("Cartes chargées :", [...maps.keys()].join(", "));

// Lieux du Braquage : chargés seulement quand une équipe y va (gros fichiers), les 4 derniers restent en mémoire.
const lieux = new Map();
function lieu(id) {
  let m = lieux.get(id); if (m) { lieux.delete(id); lieux.set(id, m); return m; }
  try { m = build(id, JSON.parse(fs.readFileSync(path.join(DIR, id + ".json"), "utf8"))); } catch (e) { console.error("Lieu illisible :", id, e.message); return null; }
  allege(m); lieux.set(id, m); if (lieux.size > 4) lieux.delete(lieux.keys().next().value); return m;
}

module.exports = {
  build,
  /** Boîtes de la carte + boîtes propres à une salle (cabines d'ascenseur qui montent et descendent), avec leur grille. */
  withBoxes: (m, extra, dyn = null) => {
    const b = m.boxes.concat(extra); index(b, m.half + m.data.wall.thick + 1);
    if (dyn?.length) { // boîtes mobiles (chariot élévateur, conteneur porté) : hors de la grille, toujours testées
      b.push(...dyn); const n0 = b.near, a0 = b.alongRay;
      b.near = (...a) => { const o = n0(...a); for (const x of dyn) o.push(x); return o; }; b.alongRay = (...a) => { const o = a0(...a); for (const x of dyn) o.push(x); return o; };
    }
    return b;
  },
  get: id => maps.get(id) || (/^heist-[a-z0-9]+$/.test(id) && lieu(id)) || maps.get("conteneur"), list: () => [...maps.values()].filter(m => !m.data.mode).map(m => ({ id: m.id, name: m.name, desc: m.data.desc || "", ...(m.data.theme?.noVariants || m.data.theme?.skyColor ? { noVariants: [...(m.data.theme.noVariants || []), ...(m.data.theme.skyColor ? ["cycle"] : [])] } : {}) })) }; // cartes réservées à un mode (Décharge) : pas dans les votes ni le Playground
