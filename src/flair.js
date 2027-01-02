// Cochon renifleur, côté serveur : quelle direction il montre à celui qui tient sa laisse. Il ne dit jamais qui ni où, seulement par là et « ça chauffe ».
const S = require("../shared/stats");
const D = S.def("renifleur").deploy;
/** k : 0 il suit une vraie piste, 1 il s'est trompé (fleur), 2 rien à sentir. a : angle dans le plan, p : de 0 (loin) à 1 (tout près). */
function flaire(room, sid, p, now, hasard = Math.random) {
  const M = room.flairs ||= new Map(); let m = M.get(sid); if (!m) M.set(sid, m = { faux: now + 9000 + hasard() * 7000, fin: 0, a: 0 });
  let best = null, bd = D.range; for (const [q, e] of room.state.players) { if (q === sid || e.dead || e.spec || e.loading || room.allied(sid, e)) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < bd) { bd = d; best = e; } }
  if (!best) return { s: sid, a: 0, p: 0, k: 2 };
  if (now > m.faux && bd > 8) { m.fin = now + 2600; m.faux = now + 11000 + hasard() * 9000; m.a = hasard() * Math.PI * 2; } // jamais quand l'ennemi est tout près
  if (now < m.fin) return { s: sid, a: +m.a.toFixed(2), p: 0, k: 1 };
  return { s: sid, a: +(Math.atan2(best.x - p.x, best.z - p.z) + (hasard() - .5) * .3).toFixed(2), p: +(1 - bd / D.range).toFixed(2), k: 0 };
}
/** Appelé deux ou trois fois par seconde. */
function tour(room, now) { for (const [sid, p] of room.state.players) if (p.weapon === "renifleur" && !p.dead && !p.spec && !p.down) room.broadcast("flair", flaire(room, sid, p, now)); }
module.exports = { flaire, tour };
