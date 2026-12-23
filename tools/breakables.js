// Murs cassables : « planches et cloisons qui cèdent au C4 et au lance-roquettes ».
// Marque dans les cartes les murs en planches (cabanes, granges, remises) et les cloisons des boutiques du centre
// commercial. Chaque mur est découpé en panneaux (3 m de large au plus ; bas de 2,40 m quand le mur est haut) pour
// qu'une explosion n'ouvre qu'un trou local. Les allèges et linteaux des fenêtres en planches cassent aussi.
// Restent fixes : les morceaux qui portent un décor (enseigne, lampe…), une échelle, ou qui bordent une porte.
// Idempotent : une carte déjà marquée n'est pas modifiée. Les cartes publiées ne sont jamais régénérées : ce script
// ne fait que découper et marquer leurs boîtes existantes (même géométrie, au centimètre près).
// Chaque morceau garde « par » (la boîte d’origine) pour que la texture reste continue d’un panneau à l’autre.
// Usage : node tools/breakables.js [id…]   (sans argument : toutes les cartes)
"use strict";
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "public", "data", "maps");
const r2 = v => Math.round(v * 100) / 100;
const dims = b => [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
const solid = b => !b.hidden && !b.pass;
const isPlank = b => solid(b) && b.look === "wood";
const isPartition = b => solid(b) && b.look === "plaster" && b.color === "efeae0"; // cloisons des boutiques
const thin = b => { const [sx, , sz] = dims(b); return Math.min(sx, sz) <= 0.36; };
const isMain = b => (isPlank(b) || isPartition(b)) && thin(b) && dims(b)[1] >= 1.6 && Math.max(dims(b)[0], dims(b)[2]) >= 0.8;
const overlap = (a, b, e = 0) => a.min[0] < b.max[0] + e && a.max[0] > b.min[0] - e && a.min[1] < b.max[1] + e && a.max[1] > b.min[1] - e && a.min[2] < b.max[2] + e && a.max[2] > b.min[2] - e;
/** Même plan de mur : même axe d'épaisseur et épaisseurs qui se recouvrent. */
const samePlane = (a, b) => {
  const ta = dims(a)[0] <= dims(a)[2] ? 0 : 2, tb = dims(b)[0] <= dims(b)[2] ? 0 : 2;
  return ta === tb && a.min[ta] < b.max[ta] - 0.05 && a.max[ta] > b.min[ta] + 0.05;
};

/** Boîte englobante d'un élément de décor (même construction que le jeu). */
function decoBox(d) {
  if (d.type === "horse" || d.type === "carousel") return null;
  if (d.type === "cyl" || d.type === "cone") {
    if (d.axis) { const L = (d.len || 1) / 2, y = d.y ?? d.y0 ?? d.r, ax = d.axis.replace("-", ""); return ax === "x" ? { min: [d.x - L, y - d.r, d.z - d.r], max: [d.x + L, y + d.r, d.z + d.r] } : { min: [d.x - d.r, y - d.r, d.z - L], max: [d.x + d.r, y + d.r, d.z + L] }; }
    const r = Math.max(d.r, d.r2 ?? d.r); return { min: [d.x - r, d.y0, d.z - r], max: [d.x + r, d.y1, d.z + r] };
  }
  if (d.type === "sphere") { const rx = d.r * (d.sx || 1), ry = d.r * (d.sy || 1), rz = d.r * (d.sz || 1); return { min: [d.x - rx, d.y - ry, d.z - rz], max: [d.x + rx, d.y + ry, d.z + rz] }; }
  if (!d.min || !d.max) return null;
  if (d.rotY) { const cx = (d.min[0] + d.max[0]) / 2, cz = (d.min[2] + d.max[2]) / 2, r = Math.hypot(d.max[0] - d.min[0], d.max[2] - d.min[2]) / 2; return { min: [cx - r, d.min[1], cz - r], max: [cx + r, d.max[1], cz + r] }; }
  return { min: d.min, max: d.max };
}

/** Découpe un mur en panneaux : 3 m de large au plus ; s'il dépasse 3,5 m de haut, un bas de 2,40 m (on passe dans le trou). */
function split(b) {
  const ax = dims(b)[0] >= dims(b)[2] ? 0 : 2, a0 = b.min[ax], a1 = b.max[ax], k = Math.max(1, Math.ceil((a1 - a0) / 3 - 1e-6));
  const y0 = b.min[1], y1 = b.max[1], cuts = [y0];
  if (y1 - y0 > 3.5) { const lo = y0 + 2.4, n = Math.ceil((y1 - lo) / 3.5 - 1e-6); cuts.push(lo); for (let i = 1; i < n; i++) cuts.push(lo + (y1 - lo) * i / n); }
  cuts.push(y1);
  const out = [];
  for (let j = 0; j + 1 < cuts.length; j++) for (let i = 0; i < k; i++) {
    const min = b.min.slice(), max = b.max.slice();
    min[ax] = i ? r2(a0 + (a1 - a0) * i / k) : a0; max[ax] = i === k - 1 ? a1 : r2(a0 + (a1 - a0) * (i + 1) / k);
    min[1] = j ? r2(cuts[j]) : y0; max[1] = j + 2 === cuts.length ? y1 : r2(cuts[j + 1]);
    out.push({ ...b, min, max });
  }
  // morceaux d’un mur découpé : « par » = boîte d’origine (le jeu y cale la texture : aucune couture visible)
  if (out.length > 1) for (const p of out) p.par = [...b.min, ...b.max];
  return out;
}

function mark(M) {
  if (!M.boxes || M.boxes.some(b => b.brk)) return { pieces: 0, fixed: 0, skipped: true };
  const mains = M.boxes.filter(isMain);
  if (!mains.length) return { pieces: 0, fixed: 0 };
  // allèges et linteaux en planches collés à un mur cassable (sinon ils flotteraient après l'explosion)
  const minor = new Set(M.boxes.filter(b => !isMain(b) && isPlank(b) && thin(b) && dims(b)[1] >= 0.25 && mains.some(m => samePlane(b, m) && overlap(b, m, 0.03))));
  const decos = (M.decor || []).map(decoBox).filter(Boolean);
  const doors = (M.doors || []).map(d => { const y = d.y || 0; return d.ax === "x" ? { min: [d.x - d.w / 2, y, d.z - 0.1], max: [d.x + d.w / 2, y + d.h, d.z + 0.1] } : { min: [d.x - 0.1, y, d.z - d.w / 2], max: [d.x + 0.1, y + d.h, d.z + d.w / 2] }; });
  const ladders = (M.ladders || []).map(l => ({ min: [l.x - 0.6, l.y0, l.z - 0.6], max: [l.x + 0.6, l.y1, l.z + 0.6] }));
  const keep = p => doors.some(d => overlap(p, d, 0.3)) || ladders.some(l => overlap(p, l)) || decos.some(d => overlap(p, d, 0.05) && d.max[1] > p.min[1] + 0.1);
  let n = 0, fixed = 0; const out = [];
  for (const b of M.boxes) {
    if (!isMain(b) && !minor.has(b)) { out.push(b); continue; }
    const parts = isMain(b) ? split(b) : [{ ...b }], free = parts.map(p => !keep(p));
    if (!free.some(Boolean)) { out.push(b); fixed += parts.length; continue; } // rien de cassable : boîte d'origine intacte
    parts.forEach((p, i) => {
      if (!free[i]) { fixed++; out.push(p); return; }
      out.push({ ...p, ...(isPlank(b) ? { mat: "wood" } : {}), id: "w" + ++n, brk: 1 });
    });
  }
  M.boxes = out;
  return { pieces: n, fixed };
}

if (require.main === module) {
  const ids = process.argv.slice(2), files = fs.readdirSync(DIR).filter(f => f.endsWith(".json") && !f.includes("_regen") && (!ids.length || ids.includes(f.replace(".json", ""))));
  for (const f of files) {
    const file = path.join(DIR, f), raw = fs.readFileSync(file, "utf8"), M = JSON.parse(raw), r = mark(M);
    if (r.skipped) { console.log(f.padEnd(20), "déjà marquée"); continue; }
    if (!r.pieces) continue;
    fs.writeFileSync(file, JSON.stringify(M) + (raw.endsWith("\n") ? "\n" : ""));
    console.log(f.padEnd(20), `${r.pieces} panneaux cassables, ${r.fixed} morceaux fixes (décor, porte, échelle)`);
  }
}
module.exports = { mark };
