// Contrôle des trois cartes de la Saison 1 avec les collisions du serveur : on parcourt la carte comme un joueur
// (marcher, sauter, escalader, prendre une échelle, tomber) et on vérifie départs, butin, pièges et zone réduite.
const test = require("node:test");
const assert = require("node:assert/strict");
const maps = require("../src/maps");
const combat = require("../src/combat");
const R = .35, STEP = .4, TALL = 1.8, JUMP = 1.2, CLIMB = 2.75, CELL = .5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Graphe des endroits où l'on tient debout. limit : demi-côté de la zone réduite des duels. */
function explore(m, limit = m.half) {
  const H = Math.min(m.half, limit), N = Math.floor(2 * H / CELL) + 1, at = i => i * CELL - H, nodes = [], cells = Array.from({ length: N * N }, () => []);
  const touch = (b, x, z, r) => (x - clamp(x, b.min[0], b.max[0])) ** 2 + (z - clamp(z, b.min[2], b.max[2])) ** 2 < r * r;
  const around = (x, z) => m.boxes.near(x - .4, z - .4, x + .4, z + .4).filter(b => touch(b, x, z, R));
  const free = (list, x, z, y, h = TALL) => !list.some(b => b.max[1] > y + STEP && b.min[1] < y + h);
  const ground = (list, x, z, top) => { let y = 0, box = null; for (const b of list) if (b.max[1] <= top && b.max[1] > y && touch(b, x, z, R * .9)) { y = b.max[1]; box = b; } return { y, box }; };
  const walls = new Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = at(i), z = at(j), list = walls[i * N + j] = around(x, z).slice();
    if (Math.abs(x) > H - R || Math.abs(z) > H - R) continue;
    for (const y of new Set([0, ...list.filter(b => touch(b, x, z, R * .9)).map(b => b.max[1])])) {
      const g = ground(list, x, z, y + STEP + .01);
      if (Math.abs(g.y - y) > 1e-6 || !free(list, x, z, y)) continue;
      const n = { id: nodes.length, x, z, y, box: g.box, out: [], from: [] }; nodes.push(n); cells[i * N + j].push(n);
    }
  }
  const cell = (x, z) => { const i = Math.round((x + H) / CELL), j = Math.round((z + H) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? [] : cells[i * N + j]; };
  const link = (a, b) => { if (a !== b && !a.out.includes(b)) { a.out.push(b); b.from.push(a); } };
  for (const a of nodes) {
    const i = Math.round((a.x + H) / CELL), j = Math.round((a.z + H) / CELL), up = free(walls[i * N + j], a.x, a.z, a.y, TALL + JUMP);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (u || v) {
      if (i + u < 0 || j + v < 0 || i + u >= N || j + v >= N) continue;
      const k = (i + u) * N + j + v, list = walls[k];
      if (free(list, 0, 0, a.y)) { const g = ground(list, a.x + u * CELL, a.z + v * CELL, a.y + STEP + .01); const b = cells[k].find(c => Math.abs(c.y - g.y) < 1e-6); if (b) link(a, b); }
      if (up) for (const b of cells[k]) if (b.y > a.y + STEP && b.y <= a.y + JUMP + STEP) link(a, b);
    }
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let d = 1; d <= 3; d++) {
      for (const b of cell(a.x + u * d * CELL, a.z + v * d * CELL)) {
        const h = b.y - a.y; if (h <= STEP || h > CLIMB || !b.box || b.box.climbable === false || b.box.min[1] > a.y + STEP + .05) continue;
        link(a, b);
      }
    }
  }
  for (const L of m.data.ladders || []) {
    const top = [.7, 1, 1.4, 1.9].flatMap(d => cell(L.x - L.nx * d, L.z - L.nz * d)).filter(n => n.y > L.y1 - 1.2 && n.y <= L.y1 + .4);
    L.top = top.length; L.foot = 0;
    for (const n of nodes) if (Math.hypot(n.x - L.x, n.z - L.z) < 1.3 && (n.x - L.x) * L.nx + (n.z - L.z) * L.nz > .3 && n.y >= L.y0 - .3 && n.y <= L.y0 + .6) { L.foot++; for (const t of top) link(n, t); }
  }
  const nearest = (x, z, y, r = 1.2) => { let best = null, d = r; for (const n of nodes) { const e = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y); if (e < d) { d = e; best = n; } } return best; };
  const flood = (starts, key) => { const seen = new Set(starts), todo = [...starts]; while (todo.length) for (const b of todo.pop()[key]) if (!seen.has(b)) { seen.add(b); todo.push(b); } return seen; };
  return { nodes, cell, nearest, flood };
}
const room = (m, x, y, z, r = .5) => !m.boxes.near(x - 1, z - 1, x + 1, z + 1).some(b => b.max[1] > y + .1 && b.min[1] < y + TALL && Math.hypot(x - clamp(x, b.min[0], b.max[0]), z - clamp(z, b.min[2], b.max[2])) < r);
const floorAt = (m, x, y, z) => { const h = combat.trace([x, y + .8, z], [0, -1, 0], 30, m.boxes, () => true, [], m.inHole); return h.kind === "none" ? -99 : y + .8 - h.t; };

/** Tous les défauts de jeu d'une carte, en clair. */
function inspect(id) {
  const m = maps.get(id), bad = [], say = (...a) => bad.push(a.join(" ")), G = explore(m), f = p => p.map(v => +v.toFixed(2)).join(",");
  assert.equal(m.id, id);
  m.spawns.forEach(([x, y, z]) => {
    if (Math.abs(floorAt(m, x, y, z) - y) > .06) say("départ sans sol", f([x, y, z]), "sol", floorAt(m, x, y, z).toFixed(2));
    if (!room(m, x, y, z)) say("départ serré", f([x, y, z]));
  });
  const base = G.nearest(m.spawns[0][0], m.spawns[0][2], m.spawns[0][1]), reach = G.flood([base], "out"), back = G.flood([base], "from");
  for (const [x, y, z] of m.spawns) { const n = G.nearest(x, z, y); if (!n || !reach.has(n) || !back.has(n)) say("départ isolé", f([x, y, z])); }
  for (const [x, y, z] of m.spots) {
    if (Math.abs(floorAt(m, x, y, z) - y) > .12) say("butin sans sol", f([x, y, z]), "sol", floorAt(m, x, y, z).toFixed(2));
    if (!room(m, x, y, z, .2)) say("butin dans un mur", f([x, y, z]));
    const n = G.nearest(x, z, y); if (!n || !reach.has(n)) say("butin inaccessible", f([x, y, z]));
  }
  for (const p of m.data.fixtures || []) { let n = null; for (let a = 0; a < 8 && !n; a++) { const k = G.nearest(p.x + Math.cos(a * .785) * 1.3, p.z + Math.sin(a * .785) * 1.3, p.y, .6); if (k && reach.has(k)) n = k; } if (!n) say("objet inaccessible", p.k, f([p.x, p.y, p.z])); }
  const props = m.data.propsGrab || [], placed = m.data.fixtures || [];
  if (props.length && placed.length !== props.length) say("objets à saisir posés", placed.length, "sur", props.length);
  for (const L of m.data.ladders || []) if (!L.foot || !L.top) say("échelle inutilisable", f([L.x, L.y0, L.z]), "pied", L.foot, "haut", L.top);
  const traps = [...reach].filter(n => !back.has(n)); if (traps.length) say("coincé", traps.length, "cases, ex.", traps.filter((_, i) => i % Math.ceil(traps.length / 8) === 0).map(n => f([n.x, n.y, n.z])).join(" | "));
  const lost = G.nodes.filter(n => n.y < .1 && !reach.has(n)); if (lost.length > 0) say("sol fermé", lost.length, "cases, ex.", lost.filter((_, i) => i % Math.ceil(lost.length / 8) === 0).map(n => f([n.x, n.y, n.z])).join(" | "));
  // passants : tout le trajet doit être libre et au sol
  for (const route of m.data.npcRoutes || []) route.forEach((p, i) => { const q = route[(i + 1) % route.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let s = 0; s <= len; s += .4) { const x = p[0] + (q[0] - p[0]) * s / len, z = p[1] + (q[1] - p[1]) * s / len, y = p[2] || 0; if (!room(m, x, y, z, .28) || Math.abs(floorAt(m, x, y, z) - y) > .1) return say("trajet de passant bouché", f([x, y, z])); } });
  // duel : zone réduite à 55 %
  const B = Math.max(22, Math.round(m.half * .55)), D = explore(m, B), duel = m.spawns.filter(s => Math.abs(s[0]) < B - 2 && Math.abs(s[2]) < B - 2);
  if (duel.length < 6) say("duel : seulement", duel.length, "départs");
  if (duel.length) {
    const s0 = duel[0], b0 = D.nearest(s0[0], s0[2], s0[1]), r0 = D.flood([b0], "out"), k0 = D.flood([b0], "from");
    for (const [x, y, z] of duel) { const n = D.nearest(x, z, y); if (!n || !r0.has(n) || !k0.has(n)) say("duel : départ isolé", f([x, y, z])); }
    const t = [...r0].filter(n => !k0.has(n)); if (t.length) say("duel : coincé", t.length, f([t[0].x, t[0].y, t[0].z]));
  }
  // zones vides : grands sols (rue, toit, terrasse) sans aucun abri à moins de 7 m
  const empty = []; let floors = 0; for (let x = -m.half + 6; x <= m.half - 6; x += 4) for (let z = -m.half + 6; z <= m.half - 6; z += 4) for (const n of G.cell(x, z)) { if (!reach.has(n) || n.box && Math.min(n.box.max[0] - n.box.min[0], n.box.max[2] - n.box.min[2]) < 8) continue;
    floors++;
    const near = m.boxes.near(x - 7, z - 7, x + 7, z + 7).some(b => b.max[1] > n.y + .8 && b.min[1] < n.y + 1.2 && Math.hypot(x - clamp(x, b.min[0], b.max[0]), z - clamp(z, b.min[2], b.max[2])) < 7); if (!near) empty.push(f([n.x, n.y, n.z])); }
  return { bad, empty, floors, nodes: G.nodes.length, reach: reach.size, duel: duel.length };
}
test("Ciel de sucre • la limite invisible retient les joueurs jusqu'au ciel, sans arrêter les balles", () => {
  for (const id of ["aeropostale", "roseraie", "cascades"]) {
    const m = maps.get(id), H = m.half;
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const side of [-H + .2, 0, H - .2]) for (const y of [3, 13, 19, 39]) {
      const x = u * (H + .3) + v * side, z = v * (H + .3) + u * side, wall = m.boxes.near(x, z, x, z).filter(b => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && y > b.min[1] && y < b.max[1]);
      assert.ok(wall.some(b => b.pass), id + " ouverte en " + [x, y, z]);
      if (y > 20) assert.equal(combat.trace([u * (H - 1) + v * side, y, v * (H - 1) + u * side], [u, 0, v], 10, m.boxes, () => true, [], m.inHole).kind, "none");
    }
    assert.ok(m.data.boxes.filter(b => b.pass).every(b => b.hidden && b.climbable === false), id);
  }
});
for (const id of ["aeropostale", "roseraie", "cascades"]) test("Ciel de sucre • " + id + " : départs, butin, échelles, trajets et duels", () => {
  const r = inspect(id);
  assert.deepEqual(r.bad, []);
  assert.ok(r.empty.length <= r.floors * .12, "zones sans abri : " + r.empty.join(" | "));
});
