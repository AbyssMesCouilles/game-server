// Salle « en carton » pour essayer le Braquage sans réseau ni horloge réelle : le temps avance à la demande.
const log = console.log; console.log = () => {}; const maps = require("../src/maps"), { Heist } = require("../src/heist"); console.log = log;
const C = require("../src/combat");
function salle(lieu, { diff = 1, infini = false, joueurs = 1 } = {}) {
  const M = maps.get("heist-" + lieu); if (M.id !== "heist-" + lieu) throw new Error("lieu absent : " + lieu);
  const S = { t: Date.now(), files: [], msgs: [], handlers: {} }, props = new Map(), doorList = M.data.doors || [];
  for (const d of doorList) props.set(d.id, { type: "door", door: d, x: d.x, y: d.y || 0, z: d.z, alive: true });
  const vrai = Date.now; S.vrai = vrai; Date.now = () => S.t;
  const alive = id => props.get(id)?.alive !== false, boxes = maps.withBoxes(M, []);
  const room = { M, props, doorList, boxes, alive, state: { players: new Map(), doors: doorList.map(() => "0").join("") }, rtt: new Map(), history: new Map(), bursts: new Map(), accs: new Map(), specIds: new Set(), owner: "",
    onMessage: (k, f) => { S.handlers[k] = f; }, broadcast: (k, m) => S.msgs.push([k, m]), clientOf: sid => ({ sessionId: sid, send: (k, m) => S.msgs.push([k, m, sid]) }), flushMovement() {}, refreshWeapon() {}, setSlot(p, i, k) { p.inv[i] = { k, a: 12, n: 1 }; }, ready: () => true, notifyNews() {},
    norm: v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, toggleDoor(id, by, kick) { const pr = props.get(id); if (!pr) return false; pr.alive = !pr.alive; return true; },
    groundBelow(x, y, z) { let g = M.inHole(x, z) ? -Infinity : 0; for (const b of boxes.near(x, z, x, z)) if (x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && b.max[1] <= y + 0.01 && b.max[1] > g) g = b.max[1]; return g; },
    clock: { setTimeout: (f, ms) => S.files.push({ t: S.t + ms, f }) } };
  const h = new Heist(room, { diff, infini }); room.heist = h; const J = [];
  for (let i = 0; i < joueurs; i++) { const sid = "j" + i, p = { name: "J" + i, x: 0, y: 0, z: 0, ry: 0, anim: "idle", hp: 100, inv: [], sl: 0, kills: 0, headshots: 0, deaths: 0, dmgDealt: 0 }, acc = { id: "a" + i, name: p.name, stats: {}, unlocked: {} }; room.state.players.set(sid, p); room.accs.set(sid, acc); h.onJoin({ sessionId: sid }, acc, p); J.push({ sid, p, acc, dit: (k, m) => S.handlers[k]({ sessionId: sid, send: (a, b) => S.msgs.push([a, b, sid]) }, m) }); }
  Object.assign(S, { room, h, M, J, joueur: J[0],
    avance(sec, chaque) { const fin = S.t + sec * 1000; while (S.t < fin) { S.t += 33; for (const q of S.files.splice(0)) (q.t <= S.t ? q.f() : S.files.push(q)); h.step(0.033, S.t); if (chaque?.(S.t) === false) return; } },
    go() { h.sync({ sessionId: "j0", send: (k, m) => S.msgs.push([k, m, "j0"]) }); J.forEach((j, i) => j.dit("h:ready", { e: i % M.data.heist.entrees.length, at: null, r: 1 })); return S; },
    recu: k => S.msgs.filter(m => m[0] === k || (m[0] === "h:e" && m[1].k === k)), fin() { Date.now = vrai; } });
  return S;
}
module.exports = { salle, C };
