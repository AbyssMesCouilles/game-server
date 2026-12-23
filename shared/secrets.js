// Secrets de carte : une statuette dorée cachée sur chaque carte, au point le plus haut où l'on peut grimper (haut de
// grue, tour de contrôle, tour de forage, toit…) ; sur une carte plate, au sommet de la plus haute pile de conteneurs.
// Elle se pose à côté du point si un décor l'y cacherait (flèche de grue, rambarde…), toujours sur un sol porteur.
// Même calcul pour le serveur (qui la compte) et pour le jeu (qui l'affiche).
"use strict";
const CH = 2.59;
function decoBox(d) {
  if (d.type === "horse" || d.type === "carousel") return null;
  if (d.type === "cyl" || d.type === "cone") {
    if (d.axis) { const L = (d.len || 1) / 2, y = d.y ?? d.y0 ?? d.r; return String(d.axis).replace("-", "") === "x" ? { min: [d.x - L, y - d.r, d.z - d.r], max: [d.x + L, y + d.r, d.z + d.r] } : { min: [d.x - d.r, y - d.r, d.z - L], max: [d.x + d.r, y + d.r, d.z + L] }; }
    const r = Math.max(d.r, d.r2 ?? d.r); return { min: [d.x - r, d.y0, d.z - r], max: [d.x + r, d.y1, d.z + r] };
  }
  if (d.type === "sphere") { const rx = d.r * (d.sx || 1), ry = d.r * (d.sy || 1), rz = d.r * (d.sz || 1); return { min: [d.x - rx, d.y - ry, d.z - rz], max: [d.x + rx, d.y + ry, d.z + rz] }; }
  return d.min && d.max ? { min: d.min, max: d.max } : null;
}
/** Boîtes pleines de la carte (conteneurs compris). */
function solids(M) {
  const out = (M.boxes || []).slice(); // collisions « cachées » comprises (leur visuel est dans le décor)
  for (const [x, z, long, ax, lvl] of M.containers || []) { const len = long ? 12.19 : 6.06, sx = ax ? len : 2.44, sz = ax ? 2.44 : len; out.push({ min: [x - sx / 2, (lvl || 0) * CH, z - sz / 2], max: [x + sx / 2, ((lvl || 0) + 1) * CH, z + sz / 2] }); }
  return out;
}
function fits(M, B, D, x, y, z) {
  const lo = [x - 0.24, y + 0.08, z - 0.24], hi = [x + 0.24, y + 0.85, z + 0.24];
  const hit = b => b && b.min[0] < hi[0] && b.max[0] > lo[0] && b.min[1] < hi[1] && b.max[1] > lo[1] && b.min[2] < hi[2] && b.max[2] > lo[2];
  if (B.some(hit) || D.some(hit)) return false; // un décor ou un mur la cacherait
  const holes = M.holes || [], ground = y < 0.08 && !holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
  return ground || B.some(b => !b.pass && Math.abs(b.max[1] - y) < 0.08 && x > b.min[0] + 0.05 && x < b.max[0] - 0.05 && z > b.min[2] + 0.05 && z < b.max[2] - 0.05); // posée sur un sol
}
const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]];
function secretSpot(M) {
  if (!M || M.mode) return null;
  if (M._secret !== undefined) return M._secret;
  const B = solids(M), D = (M.decor || []).filter(d => d.look !== "glass").map(decoBox).filter(Boolean); // derrière une vitre, on la voit
  let cands = (M.spots || []).slice().sort((a, b) => b[1] - a[1]).slice(0, 6).map(s => [s[0], s[1], s[2]]);
  if ((!cands.length || cands[0][1] < 2) && (M.containers || []).length) { // carte plate : en haut de la plus haute pile de conteneurs
    const c = M.containers.slice().sort((a, b) => (b[4] || 0) - (a[4] || 0))[0]; cands = [[c[0], ((c[4] || 0) + 1) * CH, c[1]], ...cands];
  }
  let p = null;
  for (const c of cands) { for (const [dx, dz] of AROUND) if (fits(M, B, D, c[0] + dx, c[1], c[2] + dz)) { p = [c[0] + dx, c[1], c[2] + dz]; break; } if (p) break; }
  Object.defineProperty(M, "_secret", { value: p, enumerable: false, configurable: true }); // calculé une fois par carte
  return p;
}
module.exports = { secretSpot };
