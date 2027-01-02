// Corps du cochon dans le décor : même glissement contre les boîtes que le joueur (game.js, moveAndCollide), au format du serveur.
// c : { x, y, z, vx, vy, vz, sol, mur } ; monde : { boxes, alive, inHole, half, g }. Rien n'est gardé d'un appel à l'autre.
const { R, H, MARCHE } = require("./attrapeCochon").REGLES.COCHON;
const borne = (v, a, b) => v < a ? a : v > b ? b : v;

function pas(c, dt, monde) {
  const { boxes, alive, inHole, half, g } = monde, y0 = c.y, auSol = c.sol;
  const vy0 = c.vy; c.vy -= g * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.mur = 0;
  const L = boxes.near(c.x - R - .1, c.z - R - .1, c.x + R + .1, c.z + R + .1); // tableau réutilisé par near() : rien d'autre ne l'appelle ici
  for (let p = 0; p < 2; p++) for (let i = 0; i < L.length; i++) {
    const b = L[i], a = b.min, z = b.max; if (z[1] <= c.y + MARCHE || a[1] >= c.y + H || b.id && !alive(b.id)) continue;
    const dx = c.x - borne(c.x, a[0], z[0]), dz = c.z - borne(c.z, a[2], z[2]), d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
    let nx, nz, pen;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = R - d; }
    else { // centre dans la boîte : par le côté le plus proche
      const o = [c.x - a[0], z[0] - c.x, c.z - a[2], z[2] - c.z]; let k = 0; for (let j = 1; j < 4; j++) if (o[j] < o[k]) k = j;
      nx = k === 0 ? -1 : k === 1 ? 1 : 0; nz = k === 2 ? -1 : k === 3 ? 1 : 0; pen = o[k] + R;
    }
    c.x += nx * pen; c.z += nz * pen; const vn = c.vx * nx + c.vz * nz;
    if (vn < 0) { c.vx -= vn * nx; c.vz -= vn * nz; if (-vn > c.mur) { c.mur = -vn; c.mx = nx; c.mz = nz; } } // mur : force du choc, (mx, mz) sa normale
  }
  c.x = borne(c.x, -half + R, half - R); c.z = borne(c.z, -half + R, half - R);
  c.y += (vy0 + c.vy) / 2 * dt; let sol = y0 < -.5 || inHole(c.x, c.z) ? -1e9 : 0;
  for (let i = 0; i < L.length; i++) {
    const b = L[i], a = b.min, z = b.max; if (b.id && !alive(b.id)) continue;
    const dx = c.x - borne(c.x, a[0], z[0]), dz = c.z - borne(c.z, a[2], z[2]); if (dx * dx + dz * dz >= R * R * .81) continue;
    if (z[1] <= y0 + MARCHE + .01) { if (z[1] > sol) sol = z[1]; }
    else if (c.vy > 0 && a[1] >= y0 + H - .05 && c.y + H > a[1]) { c.y = a[1] - H; c.vy = 0; }
  }
  if (c.y <= sol || auSol && c.vy <= 0 && c.y - sol < MARCHE + .05) { c.y = sol; if (c.vy < 0) c.vy = 0; c.sol = true; } else c.sol = false;
}
/** Avance de dt secondes, découpé pour ne jamais traverser une boîte mince. */
function avance(c, dt, monde) {
  const v = Math.max(Math.abs(c.vx), Math.abs(c.vz), Math.abs(c.vy) * .6), n = Math.min(8, Math.max(1, Math.ceil(v * dt / .2))); let mur = 0, mx = 0, mz = 0;
  for (let i = 0; i < n; i++) { pas(c, dt / n, monde); if (c.mur > mur) { mur = c.mur; mx = c.mx; mz = c.mz; } }
  c.mur = mur; c.mx = mx; c.mz = mz;
}
/** Un tremplin ou une colonne d'air qui marche par moments : o.cycle = { on, off, dec } en ms ; t = ms depuis le début du match. */
const actif = (o, t) => !o.cycle || (t + (o.cycle.dec || 0)) % (o.cycle.on + o.cycle.off) < o.cycle.on;
/** Tremplin touché par des pieds posés en (x, y, z), ou -1. pret : tableau d'échéances propre à celui qui saute (jamais dans la carte). */
function surTremplin(liste, x, y, z, vy, now, pret, t) {
  if (vy > .1) return -1;
  for (let i = 0; i < liste.length; i++) { const o = liste[i], h = y - o.y;
    if (h >= -.12 && h <= .38 && !(pret[i] > now) && (x - o.x) ** 2 + (z - o.z) ** 2 <= o.r * o.r && actif(o, t)) { pret[i] = now + 700; return i; } }
  return -1;
}
/** Élan donné par un tremplin. v = 0 : saut droit, la vitesse en plan est gardée. */
function elan(o, v) { if (o.v) { v.x = Math.sin(o.yaw) * o.v; v.z = Math.cos(o.yaw) * o.v; } v.y = o.vy; return v; }
/** Colonne d'air : indice de celle où l'on se trouve, ou -1. Effet : v.y = min(o.v, v.y + 63 × dt). */
function dansCourant(liste, x, y, z, t) {
  for (let i = 0; i < liste.length; i++) { const o = liste[i], h = y - o.y; if (h >= -.12 && h <= o.h && (x - o.x) ** 2 + (z - o.z) ** 2 <= o.r * o.r && actif(o, t)) return i; }
  return -1;
}
// ---------- Conduite du cochon le long du graphe de la carte ----------
/** Vise (x, z) à la vitesse vit ; acc : élan (m/s²), virage : adhérence latérale (m/s²). Rend l'écart de direction en radians (dérapage si grand). */
function versPoint(c, x, z, vit, acc, virage, dt) {
  const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, long = c.vx * ux + c.vz * uz, lx = c.vx - ux * long, lz = c.vz - uz * long, l = Math.hypot(lx, lz);
  const n = long + borne(vit - long, -acc * dt, acc * dt), k = l > 1e-6 ? Math.max(0, 1 - virage * dt / l) : 0;
  c.vx = ux * n + lx * k; c.vz = uz * n + lz * k; return Math.atan2(l, long);
}
/** Vitesse de départ pour aller de a à b en cloche avec la montée vy (tableau [vx, vy, vz]), ou null si b est trop haut. */
function cloche(ax, ay, az, b, vy, g) {
  const q = vy * vy - 2 * g * (b[1] - ay); if (q < 0) return null;
  const T = (vy + Math.sqrt(q)) / g; return [(b[0] - ax) / T, vy, (b[2] - az) / T];
}
/** Montée juste suffisante pour passer 0,45 m au-dessus de l'arrivée (jamais moins de 4,5). */
const montee = (ay, by, g) => Math.max(4.5, Math.sqrt(2 * g * Math.max(0, by - ay + .45)));
/** Saut, chute ou tremplin vers le point b : pose la vitesse de départ sur c et la rend, ou null. o : tremplin ou colonne d’air, sinon rien. */
function envol(c, b, o, g) {
  const v = cloche(c.x, c.y, c.z, b, o ? Math.max(montee(c.y, b[1], g), Math.min(o.vy || o.v, 16) * .85) : montee(c.y, b[1], g), g);
  if (v) { c.vx = v[0]; c.vy = v[1]; c.vz = v[2]; c.sol = false; } return v;
}
module.exports = { envol, pas, avance, actif, surTremplin, elan, dansCourant, versPoint, cloche, montee };
