// Ascenseurs : deux cabines vitrées dans l'atrium du Centre commercial, un monte-charge de chantier sur la façade est
// de l'immeuble du Chantier (6 arrêts, jusqu'au toit). Ajoute aux cartes publiées la partie fixe (cage vitrée ou
// enclos grillagé, poteaux, mât, chapeau, linteaux au-dessus des portes palières) et la définition des cabines
// (« lifts ») ; la cabine, ses portes palières et le mouvement sont gérés par le jeu (serveur et client).
// Idempotent. Les cartes publiées ne sont jamais régénérées : ce script ne fait qu'ajouter des boîtes et couper le
// garde-corps vitré en face des portes de l'étage.
// Usage : node tools/lifts.js
"use strict";
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "public", "data", "maps");
const r2 = v => Math.round(v * 100) / 100;
const box = (x0, y0, z0, x1, y1, z1, look, mat, extra = {}) => ({ min: [r2(x0), r2(y0), r2(z0)], max: [r2(x1), r2(y1), r2(z1)], mat, look, climbable: false, ...extra });
const deco = (x0, y0, z0, x1, y1, z1, look, color) => ({ look, color, min: [r2(x0), r2(y0), r2(z0)], max: [r2(x1), r2(y1), r2(z1)] });

const LIFTS = {
  mall: [ // cabines panoramiques dans l'atrium, portes face aux galeries
    { id: "l1", x: -18.8, z: 0, w: 2.2, d: 2.2, face: [-1, 0], stops: [0.02, 4.2], h: 2.5, top: 7.6, kind: "glass", speed: 1.4 },
    { id: "l2", x: 18.8, z: 0, w: 2.2, d: 2.2, face: [1, 0], stops: [0.02, 4.2], h: 2.5, top: 7.6, kind: "glass", speed: 1.4 },
  ],
  construction: [ // monte-charge : cabine grillagée le long d'un mât, un arrêt par dalle
    { id: "l1", x: 11.3, z: -3, w: 2.4, d: 2.6, face: [-1, 0], stops: [0, 3.4, 6.8, 10.2, 13.6, 17], h: 2.3, top: 20.5, kind: "cage", speed: 2.2 },
  ],
};

/** Boîte orientée selon la face : a = axe des portes (x ou z), le reste suit. */
function frame(L) {
  const x0 = L.x - L.w / 2, x1 = L.x + L.w / 2, z0 = L.z - L.d / 2, z1 = L.z + L.d / 2, fx = L.face[0] !== 0;
  // plan des portes (côté face) et du fond
  const faceP = fx ? (L.face[0] < 0 ? x0 : x1) : (L.face[1] < 0 ? z0 : z1), backP = fx ? (L.face[0] < 0 ? x1 : x0) : (L.face[1] < 0 ? z1 : z0), s = fx ? L.face[0] : L.face[1];
  // boîte mince dans le plan p (épaisseur t vers l'extérieur de la cage, sens o), sur toute la largeur de la cage
  const plate = (p, o, y0, y1, look, mat, extra) => fx
    ? box(o < 0 ? p - 0.06 : p, y0, z0, o < 0 ? p : p + 0.06, y1, z1, look, mat, extra)
    : box(x0, y0, o < 0 ? p - 0.06 : p, x1, y1, o < 0 ? p : p + 0.06, look, mat, extra);
  const sides = (y0, y1, look, mat, extra) => fx
    ? [box(x0 - 0.06, y0, z0 - 0.06, x1 + 0.06, y1, z0, look, mat, extra), box(x0 - 0.06, y0, z1, x1 + 0.06, y1, z1 + 0.06, look, mat, extra)]
    : [box(x0 - 0.06, y0, z0 - 0.06, x0, y1, z1 + 0.06, look, mat, extra), box(x1, y0, z0 - 0.06, x1 + 0.06, y1, z1 + 0.06, look, mat, extra)];
  return { x0, x1, z0, z1, fx, faceP, backP, s, plate, sides };
}

function add(M, defs) {
  const boxes = [], decor = [];
  for (const L of defs) {
    const F = frame(L);
    if (L.kind === "glass") {
      // cage vitrée sur toute la hauteur (les balles traversent, pas les joueurs), linteaux au-dessus des portes, chapeau et machinerie
      boxes.push(...F.sides(0, L.top, "glass", "metal", { pass: true }), F.plate(F.backP, -F.s, 0, L.top, "glass", "metal", { pass: true }));
      L.stops.forEach((y, i) => { const y1 = i + 1 < L.stops.length ? L.stops[i + 1] : L.top; if (y1 - (y + L.h) > 0.05) boxes.push(F.plate(F.faceP, F.s, y + L.h, y1, "glass", "metal", { pass: true })); });
      boxes.push(box(F.x0 - 0.12, L.top, F.z0 - 0.12, F.x1 + 0.12, L.top + 0.25, F.z1 + 0.12, "metalSheet", "metal", { color: "3a3d40" }));
      decor.push(deco(L.x - 0.6, L.top + 0.25, L.z - 0.6, L.x + 0.6, L.top + 0.7, L.z + 0.6, "metalSheet", "4a4e52"));
      for (const [px, pz] of [[F.x0, F.z0], [F.x0, F.z1], [F.x1, F.z0], [F.x1, F.z1]]) decor.push(deco(px - 0.07, 0, pz - 0.07, px + 0.07, L.top, pz + 0.07, "metalSheet", "c8ccd0"));
    } else {
      // monte-charge : enclos grillagé au sol, mât (avec crémaillère) derrière la cabine, cadres jaunes des portes palières
      boxes.push(...F.sides(0, 2.2, "fence", "metal", { pass: true }), F.plate(F.backP, -F.s, 0, 2.2, "fence", "metal", { pass: true }));
      const mo = F.backP - F.s * 0.35; // axe du mât, derrière le fond
      boxes.push(F.fx ? box(mo - 0.25, 0, L.z - 0.3, mo + 0.25, L.top, L.z + 0.3, "paint", "metal", { color: "e0b23a" }) : box(L.x - 0.3, 0, mo - 0.25, L.x + 0.3, L.top, mo + 0.25, "paint", "metal", { color: "e0b23a" }));
      decor.push(F.fx ? deco(mo + F.s * 0.27 - 0.03, 0, L.z - 0.1, mo + F.s * 0.27 + 0.03, L.top, L.z + 0.1, "metalSheet", "6a6e72") : deco(L.x - 0.1, 0, mo + F.s * 0.27 - 0.03, L.x + 0.1, L.top, mo + F.s * 0.27 + 0.03, "metalSheet", "6a6e72"));
      for (const y of L.stops) for (const e of [-1, 1]) {
        const c = (F.fx ? L.z : L.x) + e * ((F.fx ? L.d : L.w) / 2 + 0.05), p = F.faceP + F.s * 0.03;
        decor.push(F.fx ? deco(p - 0.05, y, c - 0.05, p + 0.05, y + L.h + 0.12, c + 0.05, "paint", "e0b23a") : deco(c - 0.05, y, p - 0.05, c + 0.05, y + L.h + 0.12, p + 0.05, "paint", "e0b23a"));
      }
    }
  }
  // garde-corps vitré coupé en face des portes palières de l'étage (sinon la cabine ouvrirait sur une vitre)
  for (const L of defs) {
    const F = frame(L), [a0, a1] = F.fx ? [F.z0 - 0.06, F.z1 + 0.06] : [F.x0 - 0.06, F.x1 + 0.06], ax = F.fx ? 2 : 0, px = F.fx ? 0 : 2;
    M.boxes = M.boxes.flatMap(b => {
      const near = b.look === "glass" && b.min[px] < F.faceP + 0.25 && b.max[px] > F.faceP - 0.25 && b.min[ax] < a1 && b.max[ax] > a0 && L.stops.some(y => y > 0.5 && b.min[1] >= y - 0.05 && b.min[1] < y + 0.3);
      if (!near) return [b];
      const out = [];
      if (b.min[ax] < a0 - 0.05) { const c = { ...b, min: b.min.slice(), max: b.max.slice() }; c.max[ax] = r2(a0); out.push(c); }
      if (b.max[ax] > a1 + 0.05) { const c = { ...b, min: b.min.slice(), max: b.max.slice() }; c.min[ax] = r2(a1); out.push(c); }
      return out;
    });
  }
  M.boxes.push(...boxes); M.decor.push(...decor);
  M.lifts = defs;
  return { boxes: boxes.length, decor: decor.length };
}

if (require.main === module) {
  for (const [id, defs] of Object.entries(LIFTS)) {
    const file = path.join(DIR, id + ".json"), raw = fs.readFileSync(file, "utf8"), M = JSON.parse(raw);
    if (M.lifts) { console.log(id.padEnd(14), "déjà équipée"); continue; }
    const r = add(M, defs);
    fs.writeFileSync(file, JSON.stringify(M) + (raw.endsWith("\n") ? "\n" : ""));
    console.log(id.padEnd(14), `${defs.length} ascenseur(s), ${r.boxes} boîtes et ${r.decor} décors fixes`);
  }
}
module.exports = { add, LIFTS };
