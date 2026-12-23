const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../shared/heli");
const { Heli } = require("../src/heli");
const { PlaygroundRoom } = require("../src/rooms/PlaygroundRoom");

function room(n = 1) {
  const players = new Map(Array.from({ length: n }, (_, i) => ["p" + i, { name: "J" + i, x: 0, y: 0, z: 0, hits: 0 }])), sent = [];
  return { M: { half: 50 }, state: { players }, rtt: new Map([["p0", 100]]), sent, broadcast: (k, m) => sent.push([k, m]), projs: new Map(), removeProj(id) { this.removed = id; }, projEnd(pr) { this.ended = pr.kind; } };
}
const aim = (o, p) => { const d = [p.x - o[0], p.y - o[1], p.z - o[2]], l = Math.hypot(...d); return d.map(v => v / l); };

test("Hélicoptère : il s'écrase toujours hors de la carte, chute continue de 4 à 6 s", () => {
  for (const half of [50, 58, 68]) for (let s = 1; s < 120; s++) for (const t of [1, 6, 9, 11, 14, 19]) {
    const F = H.flight(s * 7919, half), D = H.fallOf(F, t), a = H.cruise(F, t), b = H.falling(F, D, t), z = H.falling(F, D, t + D.dur);
    assert.ok(H.outside(D.x, D.z, half) >= H.GAP - 1e-6); assert.ok(D.dur >= 4 && D.dur <= 6);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.01);
    assert.ok(Math.hypot(z.x - D.x, z.y, z.z - D.z) < 0.01);
  }
});
test("Hélicoptère : la balle touche la carlingue, la poutre est un point faible, à côté rien", () => {
  const p = H.cruise(H.flight(11, 50), 9.5), o = [0, 1.5, 0];
  assert.equal(H.ray(p, o, aim(o, p), 200).crit, false);
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), tail = { x: p.x - 5 * c, y: p.y + 1.2, z: p.z + 5 * s };
  assert.equal(H.ray(p, o, aim(o, tail), 200)?.crit, true);
  assert.equal(H.ray(p, o, aim(o, { ...p, x: p.x + 20 }), 200), null);
  assert.equal(H.ray(p, o, aim(o, p), 20), null); // hors de portée
});
test("Hélicoptère : compensation du ping, une seule chute, état pour les retardataires", () => {
  const r = room(3), h = new Heli(r, 11, Date.now() - 9500), now = Date.now(), o = [0, 1.5, 0];
  const vu = H.cruise(h.F, h.time(now - 100)); assert.ok(h.ray("p0", o, aim(o, vu), 200, now));
  assert.equal(h.mhp, 540);
  h.hurt("inconnu", 999, [0, 0, 0], false); assert.equal(h.hp, 540); // seulement un joueur de la salle
  h.hurt("p0", 100, [0, 0, 0], false); assert.equal(h.sync().h, 0.815); assert.equal(h.sync().d, undefined);
  h.hurt("p1", 1000, [0, 0, 0], true); h.hurt("p2", 1000, [0, 0, 0], true);
  assert.equal(r.sent.length, 2); assert.equal(r.sent[1][1].n, "J1"); assert.equal(h.by, "J1"); assert.equal(h.sync().d, h.down.t);
  assert.equal(h.ray("p0", o, aim(o, vu), 200), null); assert.equal(h.over(), false);
  assert.ok(h.over(Date.now() + 25000));
});
test("Hélicoptère : roquette et flèche l'atteignent, la fumée passe, l'explosion fait très mal", () => {
  const r = room(1), h = new Heli(r, 11, Date.now() - 9500), p = H.cruise(h.F, h.time()), at = k => ({ id: "j", kind: k, owner: "p0", radius: 0.15, x: p.x, y: p.y, z: p.z, st: { dmg: 90 } });
  assert.equal(h.touch(at("smoke")), false); assert.equal(h.touch({ ...at("rocket"), owner: "z:4" }), false);
  assert.equal(h.touch(at("rocket")), true); assert.equal(r.ended, "rocket"); assert.equal(h.hp, 380);
  assert.equal(h.touch(at("arrow")), true); assert.equal(h.hp, 236);
  h.blast(p.x, p.y, p.z, 5.5, 95, "p0"); assert.equal(h.hp, 0); assert.ok(h.down);
});
test("Hélicoptère : les plombs d'un tir s'additionnent avec la baisse de portée de l'arme", () => {
  const air = { v: 0, at: null, crit: false }, st = { dmg: 15, cat: "ar", far: [50, 0.75] };
  PlaygroundRoom.prototype.airHit(air, { t: 40, crit: false, at: [1, 0, 0] }, st, 1); PlaygroundRoom.prototype.airHit(air, { t: 60, crit: true, at: [2, 0, 0] }, st, 1);
  assert.equal(air.v, 15 + 15 * 1.5 * 0.75); assert.deepEqual(air.at, [1, 0, 0]); assert.ok(air.crit);
});
