// Interrupteurs : « couper le courant d'une zone pour la plonger dans le noir ».
// Ajoute aux cartes publiées des zones électriques (boîtes plongées dans le noir quand le courant est coupé) et le
// tableau électrique qui les commande (posé sur un vrai mur fixe, avec de la place devant pour s'y tenir).
// Les boîtes s'arrêtent pile sur les faces extérieures (murs, toits) : dehors reste éclairé, dedans devient sombre.
// Idempotent. Les cartes publiées ne sont jamais régénérées : ce script n'ajoute que la définition « power ».
// Usage : node tools/power.js [--check]
"use strict";
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "public", "data", "maps");

const POWER = {
  lune: [{ id: "p1", name: "Base lunaire", k: 0.86, sw: { x: -6.7, y: 1.35, z: 3.2, n: [1, 0] }, boxes: [
    [-7, -0.5, -7, 7, 4.4, 7], [-5, -0.5, 16, 5, 3.6, 30], [-5, -0.5, -30, 5, 3.6, -16], [16, -0.5, -5, 30, 6.4, 5], [-30, -0.5, -5, -16, 3.6, 5],
    [-1.7, -0.5, -16, 1.7, 3.35, 16], [-16, -0.5, -1.7, 16, 3.35, 1.7]] }],
  mall: [
    { id: "p1", name: "Boutiques sud", k: 0.88, sw: { x: -37.6, y: 1.35, z: -16, n: [1, 0] }, boxes: [[-38, -0.5, -28, 38, 8.4, -18.6]] },
    { id: "p2", name: "Boutiques nord", k: 0.88, sw: { x: -37.6, y: 1.35, z: 16, n: [1, 0] }, boxes: [[-38, -0.5, 18.6, 38, 8.4, 28]] },
  ],
  conteneur: [{ id: "p1", name: "Souterrain", k: 0.93, sw: { x: 3, y: -2.65, z: 6, n: [0, -1] }, boxes: [[-38.3, -4.6, -6.3, 38.3, 0, 6.3]] }],
  airport: [{ id: "p1", name: "Terminal", k: 0.72, sw: { x: -14.3, y: 1.35, z: 39.4, n: [-1, 0] }, boxes: [[-52, -0.5, 24, -14, 8, 44]] }],
};

/** Le tableau est-il sur un mur fixe, avec un sol et de la place devant ? */
function check(M, P) {
  const { x, y, z, n } = P.sw, solid = b => !b.pass && !b.hidden && !b.brk && !b.id;
  const inBox = (b, px, py, pz, e = 0) => px > b.min[0] - e && px < b.max[0] + e && py > b.min[1] - e && py < b.max[1] + e && pz > b.min[2] - e && pz < b.max[2] + e;
  const wall = M.boxes.find(b => solid(b) && inBox(b, x - n[0] * 0.08, y, z - n[1] * 0.08) && inBox(b, x - n[0] * 0.08, y + 0.4, z - n[1] * 0.08) && inBox(b, x - n[0] * 0.08, y - 0.4, z - n[1] * 0.08));
  const fx = x + n[0] * 0.6, fz = z + n[1] * 0.6, floorY = y - 1.35;
  const blocked = M.boxes.filter(b => !b.pass && !b.hidden && [0.3, 0.9, 1.5].some(h => inBox(b, fx, floorY + h, fz, 0.05))).map(b => b.look + JSON.stringify([b.min, b.max]));
  const panelHit = M.boxes.filter(b => !b.pass && !b.hidden && inBox(b, x + n[0] * 0.07, y, z + n[1] * 0.07, 0.01)).map(b => b.look);
  return { wall: wall ? wall.look : null, blocked, panelHit };
}

if (require.main === module) {
  const only = process.argv.includes("--check");
  for (const [id, defs] of Object.entries(POWER)) {
    const file = path.join(DIR, id + ".json"), raw = fs.readFileSync(file, "utf8"), M = JSON.parse(raw);
    let ok = true;
    for (const P of defs) { const r = check(M, P); const good = r.wall && !r.blocked.length && !r.panelHit.length; ok &&= good; console.log(id.padEnd(10), P.name.padEnd(16), good ? "tableau OK sur " + r.wall : "PROBLÈME " + JSON.stringify(r)); }
    if (only || !ok) continue;
    if (M.power) { console.log(id.padEnd(10), "déjà équipée"); continue; }
    M.power = defs;
    fs.writeFileSync(file, JSON.stringify(M) + (raw.endsWith("\n") ? "\n" : ""));
  }
}
module.exports = { POWER, check };
