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
function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (disc < 0) return null; const t = -b - Math.sqrt(disc); return t >= 0 ? t : null;
}
function rayCylinder(o, d, x, z, r, y0, y1) {
  const ox = o[0] - x, oz = o[2] - z, a = d[0] * d[0] + d[2] * d[2];
  if (a < 1e-9) return null;
  const b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - r * r, disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a; if (t < 0) return null;
  const y = o[1] + d[1] * t; return y >= y0 && y <= y1 ? t : null;
}
/** Corps et tête selon la posture (accroupi, glissade, à terre = beaucoup plus bas et donc plus dur à viser). */
function hitboxes(p) {
  const crouch = ["crouch", "crouchwalk", "healcrouch"].includes(p.anim), slide = p.anim === "slide";
  if (p.down) return { y0: p.y, y1: p.y + 0.42, head: [p.x, p.y + 0.3, p.z], r: 0.5 };
  if (p.anim === "prone" || p.anim === "pronemove") { const fx = Math.sin(p.ry || 0), fz = Math.cos(p.ry || 0); return { y0: p.y, y1: p.y + 0.4, head: [p.x + fx * 0.7, p.y + 0.32, p.z + fz * 0.7], cx: p.x, cz: p.z, r: 0.45 }; } // couché : très bas, tête devant
  const top = slide ? 0.8 : crouch ? 1.0 : 1.45, head = slide ? 0.9 : crouch ? 1.17 : 1.63;
  // peek : le haut du corps dépasse sur le côté (la tête plus que le torse)
  const L = Math.abs(p.lean || 0) > 1.01 ? p.lean / 10 : p.lean || 0, rx = -Math.cos(p.ry || 0), rz = Math.sin(p.ry || 0);
  return { y0: p.y + 0.05, y1: p.y + top, head: [p.x + rx * L * 0.45, p.y + head - Math.abs(L) * 0.08, p.z + rz * L * 0.45], cx: p.x + rx * L * 0.2, cz: p.z + rz * L * 0.2, r: 0.36 };
}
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
    if (b.pass || (b.id && !alive(b.id))) continue; // vitres et grillages : les balles passent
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
function blocked(a, b, boxes, alive) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
  if (len < 1e-6) return false;
  d[0] /= len; d[1] /= len; d[2] /= len;
  for (const bx of boxes.alongRay ? boxes.alongRay(a, d, len) : boxes) {
    if (bx.pass || (bx.id && !alive(bx.id))) continue;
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
