// Géométrie du combat côté serveur : rayons (balles), corps des joueurs, collisions des projectiles.

/** Intersection rayon / boîte (méthode des plans). Retourne { t, axis, sign } (normale de la face touchée) ou null. */
function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity, axis = -1, sign = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < b.min[i] || o[i] > b.max[i]) return null; continue; }
    let a = (b.min[i] - o[i]) / d[i], c = (b.max[i] - o[i]) / d[i], s = -1;
    if (a > c) { [a, c] = [c, a]; s = 1; }
    if (a > t0) { t0 = a; axis = i; sign = s; }
    t1 = Math.min(t1, c); if (t0 > t1) return null;
  }
  return { t: t0, axis, sign };
}
const { raySphere, rayCylinder, hitboxes } = require("../shared/aim");
/** Distance d'un point au "tronc" d'un joueur (segment vertical). */
function distToBody(px, py, pz, p) {
  const hb = p.hb || hitboxes(p), y = Math.max(hb.y0, Math.min(hb.head[1], py)); // p.hb : silhouette fournie (zombies)
  return Math.hypot(px - (hb.cx ?? p.x), py - y, pz - (hb.cz ?? p.z)) - hb.r;
}

/**
 * Trace un rayon dans le décor et contre les joueurs.
 * boxes : décor ({min,max,mat,id}) ; alive(id) : objets destructibles encore là ; targets : [{sid, hb}] ;
 * inHole(x,z) : ouvertures dans le sol. Retourne le premier impact.
 */
function trace(o, d, range, boxes, alive, targets, inHole, skip = null) {
  let best = { t: range, kind: "none" };
  for (const b of boxes.alongRay ? boxes.alongRay(o, d, range) : boxes) {
    if (b.pass || (b.id && !alive(b.id))) continue; // grillages perméables aux balles
    const h = rayBox(o, d, b);
    if (h && h.t < best.t && h.t > 1e-4) best = { t: h.t, kind: b.id && b.id[0] === "g" ? "barrel" : "world", mat: b.mat, id: b.id, normal: normalOf(h) };
  }
  if (d[1] < 0 && o[1] > -0.5) { const t = -o[1] / d[1]; if (t > 0 && t < best.t && !inHole(o[0] + d[0] * t, o[2] + d[2] * t)) best = { t, kind: "world", mat: "asphalt", normal: [0, 1, 0] }; }
  for (const tg of targets) {
    if (skip && skip.has(tg.sid)) continue;
    const th = raySphere(o, d, tg.hb.head, tg.hb.hr || 0.22);
    if (th != null && th < best.t) best = { t: th, kind: "player", sid: tg.sid, head: true };
    const tb = rayCylinder(o, d, tg.hb.cx ?? tg.hb.head[0], tg.hb.cz ?? tg.hb.head[2], tg.hb.r, tg.hb.y0, tg.hb.y1);
    if (tb != null && tb < best.t) best = { t: tb, kind: "player", sid: tg.sid, head: false };
  }
  return best;
}
function normalOf(h) { const n = [0, 0, 0]; if (h.axis >= 0) n[h.axis] = h.sign; return n; }

/** Le segment a→b traverse-t-il le décor ? (ligne de vue du lance-flammes, explosions) */
function blocked(a, b, boxes, alive, sight = false) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
  if (len < 1e-6) return false;
  d[0] /= len; d[1] /= len; d[2] /= len;
  for (const bx of boxes.alongRay ? boxes.alongRay(a, d, len) : boxes) {
    if (bx.pass || (sight && bx.clair) || (bx.id && !alive(bx.id))) continue;
    const h = rayBox(a, d, bx);
    if (h && h.t > 0.05 && h.t < len - 0.05) return true;
  }
  return false;
}

/** Collision sphère / boîte : renvoie la normale de sortie et la pénétration, ou null. */
function sphereBox(x, y, z, r, b) {
  const cx = Math.max(b.min[0], Math.min(x, b.max[0])), cy = Math.max(b.min[1], Math.min(y, b.max[1])), cz = Math.max(b.min[2], Math.min(z, b.max[2]));
  const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= r * r) return null;
  const d = Math.sqrt(d2);
  if (d > 1e-6) return { n: [dx / d, dy / d, dz / d], pen: r - d };
  return { n: [0, 1, 0], pen: r };
}

module.exports = { rayBox, raySphere, rayCylinder, hitboxes, distToBody, trace, blocked, sphereBox };
