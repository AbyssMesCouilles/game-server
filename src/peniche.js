// « Mariage sur la péniche » : le bateau penche vers le côté le plus chargé, le gâteau à roulettes suit la pente, le DJ refuse d'arrêter.
// Le serveur décide seul du penchant et de la place du gâteau ; chaque joueur glisse chez lui (public/js/peniche.js).
const PONT = 3.6, LARGE = 6, LX = 5.3, LZ = 4.5, PENTE = 7 * Math.PI / 180, DJ = [8.1, 0], REFUS = 12;
const neuf = () => ({ a: 0, v: 0, x: 0, z: 0, vx: 0, vz: 0, tape: new Map(), n: 0, fort: 0, fortA: 0 });
/** Angle visé : + vers +z. Un seul joueur au bord compte déjà beaucoup ; deux joueurs face à face s'annulent. */
function vise(players) {
  let s = 0, n = 0; for (const p of players) { if (p.dead || p.spec || p.loading || p.y < .9) continue; n++; s += Math.max(-1, Math.min(1, p.z / LARGE)); }
  return n ? PENTE * Math.tanh(1.15 * s / Math.sqrt(n)) : 0;
}
/** Un pas ; rend la liste des chocs du gâteau : { sid } un joueur, { bord: 1 } le garde-corps. */
function pas(E, players, dt, now = Date.now()) {
  const houle = Math.sin(now / 1900) * .006, but = vise(players.values()) + houle; E.v += ((but - E.a) * 2.2 - E.v * 1.5) * dt; E.a += E.v * dt;
  const g = 9.8 * Math.sin(E.a), freine = Math.exp(-.22 * dt), chocs = []; if (Math.abs(E.a) > .012 || Math.abs(E.vz) > .05) E.vz += g * .8 * dt; E.vx *= Math.exp(-.35 * dt); E.vz *= freine; if (Math.abs(g) < .12 && Math.hypot(E.vx, E.vz) < .08) E.vx = E.vz = 0;
  E.x += E.vx * dt; E.z += E.vz * dt;
  for (const [k, v, L] of [["x", "vx", LX], ["z", "vz", LZ]]) if (Math.abs(E[k]) > L) { E[k] = Math.sign(E[k]) * L; const fort = Math.abs(E[v]); E[v] *= -.42; if (fort > .7) { chocs.push({ bord: 1, fort }); if (v === "vz") E.vx += (E.n++ % 2 ? -1 : 1) * fort * .35; } }
  for (const [sid, p] of players) {
    if (p.dead || p.spec || p.loading || Math.abs(p.y - PONT) > 1.1) continue; const dx = p.x - E.x, dz = p.z - E.z, d = Math.hypot(dx, dz); if (d > 1.05 || d < 1e-4) continue;
    const vers = (E.vx * dx + E.vz * dz) / d; if (vers > 1.3 && now > (E.tape.get(sid) || 0)) { E.tape.set(sid, now + 900); chocs.push({ sid, dx: dx / d, dz: dz / d, fort: vers }); E.vx *= .6; E.vz *= .6; }
    else if (vers <= 1.3) { E.vx -= dx / d * 3.2 * dt * 4; E.vz -= dz / d * 3.2 * dt * 4; } // on peut pousser le chariot
  }
  return chocs;
}
const arrondi = v => Math.round(v * 1000) / 1000;
/** À chaque pas de la salle ; envoie dix fois par seconde tant que quelque chose bouge. */
function tour(room, dt, now) {
  const E = room.noce ||= neuf(); if (!room.state.players.size) return; for (const c of pas(E, room.state.players, dt, now)) room.broadcast("noce", { k: "choc", ...c, x: arrondi(E.x), z: arrondi(E.z), fort: arrondi(c.fort) });
  if (E.fort && now > E.fortA) E.fort = 0; if (now - (E.dit || 0) < 100) return; E.dit = now; const m = [arrondi(E.a), arrondi(E.v), arrondi(E.x), arrondi(E.z), arrondi(E.vx), arrondi(E.vz), E.fort], s = m.join(); if (s !== E.der || now - (E.derA || 0) > 2000) { E.der = s; E.derA = now; room.broadcast("noce", { k: "etat", m }); }
}
/** « Arrête la musique. » Il refuse, et il monte le son. */
function demande(room, sid, now = Date.now()) {
  const p = room.state.players.get(sid), E = room.noce ||= neuf(); if (!p || p.dead || p.spec || Math.hypot(p.x - DJ[0], p.z - DJ[1]) > 3 || Math.abs(p.y - PONT) > 1.2 || !room.ready(sid, "dj", 2500)) return false;
  E.fort = Math.min(3, E.fort + 1); E.fortA = now + 45000; room.broadcast("noce", { k: "dj", n: E.non = ((E.non ?? -1) + 1) % REFUS, fort: E.fort, sid }); return true;
}
module.exports = { PONT, LX, LZ, PENTE, DJ, REFUS, neuf, vise, pas, tour, demande };
