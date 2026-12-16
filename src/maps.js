// Chargement des cartes (public/data/maps/*.json) et précalcul de leur géométrie pour le serveur.
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "public", "data", "maps");
const CH = 2.59;
const maps = new Map();

function build(id, M) {
  const H = M.half, T = M.wall.thick, S = H * 2 + T * 2, W = M.wall.height;
  const boxes = [];
  const add = (cx, cy, cz, sx, sy, sz, mat, extra = {}) => boxes.push({ min: [cx - sx / 2, cy, cz - sz / 2], max: [cx + sx / 2, cy + sy, cz + sz / 2], mat, ...extra });
  add(0, 0, -H - T / 2, S, W, T, "concrete"); add(0, 0, H + T / 2, S, W, T, "concrete");
  add(-H - T / 2, 0, 0, T, W, S, "concrete"); add(H + T / 2, 0, 0, T, W, S, "concrete");
  for (const [x, z, long, ax, lvl] of M.containers || []) { const len = long ? 12.19 : 6.06; add(x, lvl * CH, z, ax ? len : 2.44, CH, ax ? 2.44 : len, "metal"); }
  for (const b of M.boxes || []) boxes.push({ min: b.min, max: b.max, mat: b.mat, pass: !!b.pass });
  for (const c of M.crates || []) add(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, "wood", { id: c.id });
  for (const b of M.barriers || []) add(b.x, 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, "concrete", { id: b.id });
  for (const g of M.barrels || []) add(g.x, 0, g.z, 0.6, 0.92, 0.6, "metal", { id: g.id });
  const holes = M.holes || [];
  return {
    id, data: M, name: M.name || id, half: H, boxes, holes, spawns: M.spawns, spots: M.spots,
    inHole: (x, z) => holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]),
    pickupCount: M.pickupCount || Math.max(14, Math.round((M.spots || []).length * 0.38)),
  };
}

for (const f of fs.readdirSync(DIR).filter(f => f.endsWith(".json") && !f.includes("_regen"))) {
  try { const M = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); maps.set(M.id || f.replace(".json", ""), build(M.id || f.replace(".json", ""), M)); }
  catch (e) { console.error("Carte illisible :", f, e.message); }
}
console.log("Cartes chargées :", [...maps.keys()].join(", "));

module.exports = { get: id => maps.get(id) || maps.get("conteneur"), list: () => [...maps.values()].map(m => ({ id: m.id, name: m.name, desc: m.data.desc || "" })) };
