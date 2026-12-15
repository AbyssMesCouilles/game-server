// Playground : carte libre, sans objectif. Accès public ou privé (géré par le salon).
// Armes : poings, pistolet (tout le monde), fusil d'assaut et pompe (à ramasser). Soins : bandages et kits.
// Le serveur fait autorité sur les dégâts, avec compensation de latence (on rembobine les cibles).
const fs = require("fs");
const path = require("path");
const { Room } = require("colyseus");
const { Schema, MapSchema, defineTypes } = require("@colyseus/schema");
const accounts = require("../accounts");
const registry = require("../registry");

const MAP = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "public", "data", "map.json"), "utf8"));

class PlayerState extends Schema {
  constructor() {
    super();
    this.id = ""; this.name = ""; this.skin = "default";
    this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.pitch = 0;
    this.anim = "idle"; this.emote = ""; this.emoteSeq = 0; this.punchSeq = 0;
    this.hp = 100; this.dead = false; this.ts = 0;
    this.weapon = "fists"; this.primary = ""; this.bandages = 2; this.kits = 0; this.healing = "";
    // tableau des scores
    this.kills = 0; this.deaths = 0; this.dmgDealt = 0; this.dmgTaken = 0; this.streak = 0; this.bestStreak = 0;
    this.headshots = 0; this.shots = 0; this.hits = 0; this.healsUsed = 0;
  }
}
defineTypes(PlayerState, {
  id: "string", name: "string", skin: "string",
  x: "number", y: "number", z: "number", ry: "number", pitch: "number",
  anim: "string", emote: "string", emoteSeq: "uint16", punchSeq: "uint16",
  hp: "uint8", dead: "boolean", ts: "uint32",
  weapon: "string", primary: "string", bandages: "uint8", kits: "uint8", healing: "string",
  kills: "uint16", deaths: "uint16", dmgDealt: "uint32", dmgTaken: "uint32", streak: "uint16", bestStreak: "uint16",
  headshots: "uint16", shots: "uint32", hits: "uint32", healsUsed: "uint16",
});

class Pickup extends Schema {
  constructor(kind, x, y, z) { super(); this.kind = kind; this.x = x; this.y = y; this.z = z; }
}
defineTypes(Pickup, { kind: "string", x: "number", y: "number", z: "number" });

class PlaygroundState extends Schema {
  constructor() { super(); this.players = new MapSchema(); this.pickups = new MapSchema(); }
}
defineTypes(PlaygroundState, { players: { map: PlayerState }, pickups: { map: Pickup } });

const HALF = MAP.half;
const ANIMS = new Set(["idle", "walk", "run", "sprint", "jump", "fall", "climb", "aim", "emote", "crouch", "crouchwalk", "slide", "heal", "healcrouch"]);
const EMOTES = new Set(["wave", "dance", "salute", "clap", "shrug", "victory", "disco", "robot"]);
const PUNCH = { damage: 20, range: 1.9, cooldown: 420 };
const BLAST = { radius: 7, propRadius: 5, maxDamage: 110, restoreMs: 25000, chainMs: 180 };
const GUNS = {
  pistol:  { cd: 165, body: 25, head: 50, pellets: 1, range: 120, far: 40, farMul: 0.7 },
  ar:      { cd: 90,  body: 17, head: 34, pellets: 1, range: 150, far: 50, farMul: 0.75 },
  shotgun: { cd: 820, body: 9,  head: 22, pellets: 10, range: 45, near: 7 },
};
const HEALS = { bandage: { ms: 2000, amount: 30, max: 5 }, kit: { ms: 8000, amount: 100, max: 2 } };
// Probabilités d'apparition au sol (sur 100) : soins fréquents, armes moins, kit rare
const DROPS = [["bandage", 45], ["ar", 22], ["shotgun", 18], ["kit", 15]];
const PICKUP_COUNT = 16;

// ---------- Géométrie du décor pour les balles ----------
const CH = 2.59, WORLD_BOXES = [];
{
  const H = HALF, T = MAP.wall.thick, S = H * 2 + T * 2, W = MAP.wall.height;
  const add = (cx, cy, cz, sx, sy, sz, mat, id) => WORLD_BOXES.push({ min: [cx - sx / 2, cy, cz - sz / 2], max: [cx + sx / 2, cy + sy, cz + sz / 2], mat, id });
  add(0, 0, -H - T / 2, S, W, T, "concrete"); add(0, 0, H + T / 2, S, W, T, "concrete");
  add(-H - T / 2, 0, 0, T, W, S, "concrete"); add(H + T / 2, 0, 0, T, W, S, "concrete");
  for (const [x, z, long, ax, lvl] of MAP.containers) { const len = long ? 12.19 : 6.06; add(x, lvl * CH, z, ax ? len : 2.44, CH, ax ? 2.44 : len, "metal"); }
  for (const b of MAP.boxes) WORLD_BOXES.push({ min: b.min, max: b.max, mat: b.mat });
  for (const c of MAP.crates) add(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, "wood", c.id);
  for (const b of MAP.barriers) add(b.x, 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, "concrete", b.id);
  for (const g of MAP.barrels) add(g.x, 0, g.z, 0.6, 0.92, 0.6, "metal", g.id);
}
const inHole = (x, z) => MAP.holes.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < b.min[i] || o[i] > b.max[i]) return null; continue; }
    let a = (b.min[i] - o[i]) / d[i], c = (b.max[i] - o[i]) / d[i]; if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return null;
  }
  return t0;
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
function hitboxes(p) {
  const crouch = ["crouch", "crouchwalk", "healcrouch"].includes(p.anim), slide = p.anim === "slide";
  const top = slide ? 0.8 : crouch ? 1.0 : 1.45, head = slide ? 0.9 : crouch ? 1.17 : 1.63;
  return { y0: p.y + 0.05, y1: p.y + top, head: [p.x, p.y + head, p.z] };
}

class PlaygroundRoom extends Room {
  maxClients = 16;

  onCreate(options = {}) {
    this.setState(new PlaygroundState());
    this.setPatchRate(50);
    this.isPublic = options.privacy === "public";
    this.allowed = new Set(); this.owner = null;
    this.setPrivate(true);
    this.lastPunch = new Map(); this.lastShot = new Map(); this.healStart = new Map();
    this.history = new Map(); this.rtt = new Map(); this.dropInfo = new Map();
    registry.rooms.set(this.roomId, this);

    this.props = new Map();
    for (const c of MAP.crates) this.props.set(c.id, { type: "crate", x: c.x, y: c.lvl * 1.1, z: c.z, h: 1.1, alive: true, lvl: c.lvl });
    for (const b of MAP.barriers) this.props.set(b.id, { type: "barrier", x: b.x, y: 0, z: b.z, h: 0.9, alive: true, lvl: 0 });
    for (const g of MAP.barrels) this.props.set(g.id, { type: "barrel", x: g.x, y: 0, z: g.z, h: 0.95, alive: true, lvl: 0 });
    for (let i = 0; i < PICKUP_COUNT; i++) this.spawnPickup();

    this.onMessage("ping", (client, t) => client.send("pong", t));
    this.onMessage("rtt", (client, ms) => { const v = Number(ms); if (v >= 0 && v < 2000) this.rtt.set(client.sessionId, v); });

    this.onMessage("state", (client, m = {}) => {
      const sid = client.sessionId, p = this.state.players.get(sid);
      if (!p || p.dead) return;
      const x = Number(m.x), y = Number(m.y), z = Number(m.z);
      if (![x, y, z].every(Number.isFinite)) return;
      if (Math.hypot(x - p.x, z - p.z) > 20) return client.send("correct", { x: p.x, y: p.y, z: p.z });
      p.x = Math.max(-HALF, Math.min(HALF, x)); p.y = Math.max(-6, Math.min(30, y)); p.z = Math.max(-HALF, Math.min(HALF, z));
      p.ry = Number(m.ry) || 0; p.pitch = Math.max(-1.6, Math.min(1.6, Number(m.pitch) || 0));
      if (ANIMS.has(m.anim)) p.anim = m.anim;
      const ts = Number(m.ts); if (Number.isFinite(ts)) p.ts = ts >>> 0; // heure d'envoi du joueur (lissage chez les autres)
      // historique des positions (compensation de latence)
      let h = this.history.get(sid); if (!h) this.history.set(sid, h = []);
      h.push({ t: Date.now(), x: p.x, y: p.y, z: p.z, anim: p.anim }); if (h.length > 40) h.shift();
      const hs = this.healStart.get(sid);
      if (p.healing && hs && Math.hypot(p.x - hs.x, p.z - hs.z) > 0.5) this.stopHeal(sid);
      this.collectPickups(client, p);
    });

    this.onMessage("emote", (client, name) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead || !EMOTES.has(name)) return;
      p.emote = name; p.emoteSeq = (p.emoteSeq + 1) % 65535;
    });

    this.onMessage("weapon", (client, w) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !["fists", "pistol", "primary", "bandage", "kit"].includes(w)) return;
      const real = w === "primary" ? p.primary : w;
      if (!real) return;
      p.weapon = real; if (p.healing) this.stopHeal(client.sessionId);
    });

    this.onMessage("punch", (client) => {
      const sid = client.sessionId, p = this.state.players.get(sid), now = Date.now();
      if (!p || p.dead || now - (this.lastPunch.get(sid) || 0) < PUNCH.cooldown) return;
      this.lastPunch.set(sid, now);
      p.punchSeq = (p.punchSeq + 1) % 65535;
      const fx = Math.sin(p.ry), fz = Math.cos(p.ry), rewind = this.rewindFor(sid);
      const inFront = (dx, dz, d) => d > 0.01 && (dx * fx + dz * fz) / d >= 0.45;
      let best = null, bestD = Infinity;
      this.state.players.forEach((t, tsid) => {
        if (tsid === sid || t.dead) return;
        const tp = this.posAt(tsid, rewind);
        if (Math.abs(tp.y - p.y) > 1.5) return;
        const dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz);
        if (d <= PUNCH.range && inFront(dx, dz, d) && d < bestD) { best = { sid: tsid, dx, dz, d }; bestD = d; }
      });
      for (const [id, pr] of this.props) {
        if (pr.type !== "barrel" || !pr.alive || Math.abs(pr.y - p.y) > 1.4) continue;
        const dx = pr.x - p.x, dz = pr.z - p.z, d = Math.hypot(dx, dz) - 0.3;
        if (d <= PUNCH.range - 0.2 && inFront(dx, dz, d + 0.3) && d < bestD) { best = { barrel: id }; bestD = d; }
      }
      if (best?.barrel) return this.explode(best.barrel, sid);
      if (best) { const k = 1 / best.d; this.damage(sid, best.sid, PUNCH.damage, "fists", { x: best.dx * k * 4, y: 2.2, z: best.dz * k * 4 }); }
    });

    // ---- Remplacer son arme principale par celle au sol (confirmé par le joueur) ----
    this.onMessage("swap", (client, id) => {
      const sid = client.sessionId, p = this.state.players.get(sid), pk = this.state.pickups.get(String(id));
      if (!p || p.dead || !pk || !GUNS[pk.kind] || pk.kind === "pistol" || p.primary === pk.kind) return;
      if (Math.hypot(pk.x - p.x, pk.z - p.z) > 1.8 || Math.abs(pk.y - p.y) > 1.0) return;
      const old = p.primary, wasHolding = p.weapon === old;
      this.state.pickups.delete(pk.id || String(id)); this.dropInfo.delete(String(id));
      if (old) this.drop(old, pk.x, pk.y, pk.z, sid); // l'ancienne arme prend sa place au sol
      p.primary = pk.kind; if (wasHolding) p.weapon = pk.kind;
      this.broadcast("pickup", { sid, kind: pk.kind, x: pk.x, y: pk.y, z: pk.z });
      if (String(id).startsWith("p")) this.clock.setTimeout(() => this.spawnPickup(), 20000 + Math.random() * 10000);
    });

    // ---- Tir : origine + directions (plusieurs plombs pour le pompe) ----
    this.onMessage("shoot", (client, m = {}) => {
      const sid = client.sessionId, p = this.state.players.get(sid), now = Date.now();
      const W = GUNS[m.w];
      if (!p || p.dead || !W || p.weapon !== m.w || now - (this.lastShot.get(sid) || 0) < W.cd * 0.85) return;
      if (m.w !== "pistol" && p.primary !== m.w) return;
      const o = [Number(m.o?.x), Number(m.o?.y), Number(m.o?.z)];
      if (!o.every(Number.isFinite) || Math.hypot(o[0] - p.x, o[1] - (p.y + 1.2), o[2] - p.z) > 2.5) return;
      const dirs = (Array.isArray(m.d) ? m.d : [m.d]).slice(0, W.pellets).map(v => [Number(v?.x), Number(v?.y), Number(v?.z)])
        .filter(d => d.every(Number.isFinite)).map(d => { const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; });
      if (!dirs.length) return;
      const d0 = dirs[0]; if (dirs.some(d => d[0] * d0[0] + d[1] * d0[1] + d[2] * d0[2] < 0.96)) return; // dispersion maximale
      this.lastShot.set(sid, now); p.shots++;
      if (p.healing) this.stopHeal(sid);
      const rewind = this.rewindFor(sid), targets = [];
      this.state.players.forEach((t, tsid) => { if (tsid !== sid && !t.dead) targets.push({ sid: tsid, hb: hitboxes(this.posAt(tsid, rewind)) }); });
      const ends = [], dmg = new Map();
      for (const d of dirs) {
        let best = { t: W.range, kind: "none" };
        for (const b of WORLD_BOXES) {
          if (b.id && !this.props.get(b.id)?.alive) continue;
          const t = rayBox(o, d, b);
          if (t != null && t < best.t) best = { t, kind: b.id?.startsWith("g") ? "barrel" : "world", mat: b.mat, id: b.id };
        }
        if (d[1] < 0) { const t = -o[1] / d[1]; if (t > 0 && t < best.t && !inHole(o[0] + d[0] * t, o[2] + d[2] * t)) best = { t, kind: "world", mat: "asphalt" }; }
        for (const tg of targets) {
          const th = raySphere(o, d, tg.hb.head, 0.22);
          if (th != null && th < best.t) best = { t: th, kind: "player", sid: tg.sid, head: true };
          const tb = rayCylinder(o, d, tg.hb.head[0], tg.hb.head[2], 0.36, tg.hb.y0, tg.hb.y1);
          if (tb != null && tb < best.t) best = { t: tb, kind: "player", sid: tg.sid, head: false };
        }
        ends.push({ x: +(o[0] + d[0] * best.t).toFixed(2), y: +(o[1] + d[1] * best.t).toFixed(2), z: +(o[2] + d[2] * best.t).toFixed(2), h: best.kind[0], m: best.mat, hd: best.head ? 1 : 0 });
        if (best.kind === "barrel") this.explode(best.id, sid);
        else if (best.kind === "player") {
          let v = best.head ? W.head : W.body;
          if (W.near && best.t > W.near) v *= Math.pow(W.near / best.t, 1.5);
          if (W.far && best.t > W.far) v *= W.farMul;
          const cur = dmg.get(best.sid) || { v: 0, head: false, d };
          cur.v += v; cur.head ||= best.head; dmg.set(best.sid, cur);
        }
      }
      this.broadcast("shot", { sid, w: m.w, o: { x: +o[0].toFixed(2), y: +o[1].toFixed(2), z: +o[2].toFixed(2) }, ends });
      for (const [tsid, { v, head, d }] of dmg) {
        p.hits++; if (head) p.headshots++;
        const t = this.state.players.get(tsid), lethal = t && t.hp <= Math.round(v);
        const push = m.w === "shotgun" ? (lethal ? 24 : 2) : lethal ? 6 : 0; // plus de petite poussée à chaque balle reçue
        this.damage(sid, tsid, Math.round(v), head ? "headshot" : m.w, push ? { x: d[0] * push, y: m.w === "shotgun" && lethal ? 8 : 0.5, z: d[2] * push } : null);
      }
    });

    // ---- Soins : bandage (2 s, +30) ou kit (8 s, vie pleine). Immobile. ----
    this.onMessage("heal:start", (client, kind) => {
      const p = this.state.players.get(client.sessionId), H = HEALS[kind];
      if (!p || !H || p.dead || p.hp >= 100) return;
      if ((kind === "bandage" ? p.bandages : p.kits) <= 0) return;
      p.healing = kind; this.healStart.set(client.sessionId, { t: Date.now(), x: p.x, z: p.z, kind });
    });
    this.onMessage("heal:cancel", (client) => this.stopHeal(client.sessionId));
    this.onMessage("heal:finish", (client) => {
      const sid = client.sessionId, p = this.state.players.get(sid), h = this.healStart.get(sid);
      if (!p || !p.healing || !h || p.dead) return;
      const H = HEALS[h.kind];
      if (Date.now() - h.t < H.ms - 200 || Math.hypot(p.x - h.x, p.z - h.z) > 0.5) return this.stopHeal(sid);
      p.hp = Math.min(100, p.hp + H.amount); if (h.kind === "bandage") p.bandages--; else p.kits--;
      p.healsUsed++; this.stopHeal(sid);
      this.broadcast("healed", { sid, kind: h.kind });
    });
  }

  // ---------- Compensation de latence ----------
  // demi-ping + délai d'interpolation, plafonné : un joueur avec un très mauvais ping n'avantage pas ses tirs au détriment des autres
  rewindFor(sid) { return Math.min(200, (this.rtt.get(sid) || 80) / 2 + 110); }
  posAt(sid, ago) {
    const p = this.state.players.get(sid), h = this.history.get(sid);
    if (!h?.length) return p;
    const t = Date.now() - ago;
    for (let i = h.length - 1; i > 0; i--) {
      if (h[i - 1].t <= t) {
        const a = h[i - 1], b = h[i], k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 1;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, anim: b.anim };
      }
    }
    return h[0];
  }

  // ---------- Objets au sol ----------
  spawnPickup(kind) {
    if (!kind) { let r = Math.random() * 100; for (const [k, w] of DROPS) { if ((r -= w) < 0) { kind = k; break; } } }
    const used = new Set([...this.state.pickups.values()].map(p => `${p.x},${p.z}`));
    const free = MAP.spots.filter(s => !used.has(`${s[0]},${s[2]}`));
    const s = free[Math.floor(Math.random() * free.length)]; if (!s) return;
    this.state.pickups.set("p" + Math.random().toString(36).slice(2, 9), new Pickup(kind, s[0], s[1], s[2]));
  }
  drop(kind, x, y, z, bySid) {
    const id = "d" + Math.random().toString(36).slice(2, 9);
    this.state.pickups.set(id, new Pickup(kind, x, y, z));
    this.dropInfo.set(id, { by: bySid, t: Date.now() });
  }
  collectPickups(client, p) {
    // on parcourt une COPIE : ramasser une arme en fait tomber une autre (sinon boucle infinie)
    const now = Date.now();
    for (const [id, pk] of [...this.state.pickups.entries()]) {
      if (!this.state.pickups.has(id)) continue;
      if (Math.hypot(pk.x - p.x, pk.z - p.z) > 1.5 || Math.abs(pk.y - p.y) > 1.0) continue;
      const di = this.dropInfo.get(id);
      if (di && di.by === client.sessionId && now - di.t < 2000) continue; // on ne ramasse pas tout de suite ce qu'on vient de lâcher
      if (pk.kind === "bandage") { if (p.bandages >= HEALS.bandage.max) continue; p.bandages++; }
      else if (pk.kind === "kit") { if (p.kits >= HEALS.kit.max) continue; p.kits++; }
      else { // arme : ramassée automatiquement seulement si on n'en a pas. Sinon il faut confirmer ("Remplacer ?")
        if (p.primary) continue;
        p.primary = pk.kind;
      }
      this.state.pickups.delete(id); this.dropInfo.delete(id);
      this.broadcast("pickup", { sid: client.sessionId, kind: pk.kind, x: pk.x, y: pk.y, z: pk.z });
      if (id.startsWith("p")) this.clock.setTimeout(() => this.spawnPickup(), 20000 + Math.random() * 10000);
      if (!["bandage", "kit"].includes(pk.kind)) break; // une seule arme par passage
    }
    // les armes lâchées disparaissent après 60 s (évite d'encombrer la carte)
    for (const [id, di] of this.dropInfo) if (now - di.t > 60000) { this.state.pickups.delete(id); this.dropInfo.delete(id); }
  }

  // ---------- Explosions ----------
  explode(id, bySid) {
    const b = this.props.get(id);
    if (!b || !b.alive) return;
    b.alive = false;
    const cx = b.x, cy = b.y + 0.5, cz = b.z;
    const destroyed = [], chain = [];
    for (const [pid, pr] of this.props) {
      if (!pr.alive) continue;
      const d = Math.hypot(pr.x - cx, pr.y + pr.h / 2 - cy, pr.z - cz);
      if (d > BLAST.propRadius) continue;
      if (pr.type === "barrel") chain.push(pid); else { pr.alive = false; destroyed.push(pid); }
    }
    for (const [pid, pr] of this.props) {
      if (pr.alive && pr.lvl > 0 && destroyed.some(d => { const o = this.props.get(d); return Math.hypot(o.x - pr.x, o.z - pr.z) < 1.2; })) { pr.alive = false; destroyed.push(pid); }
    }
    this.broadcast("explode", { id, x: cx, y: cy, z: cz, destroyed });
    this.state.players.forEach((t, sid) => {
      if (t.dead) return;
      const dx = t.x - cx, dy = t.y + 0.9 - cy, dz = t.z - cz, d = Math.hypot(dx, dy, dz);
      if (d > BLAST.radius) return;
      const k = 1 - d / BLAST.radius, h = Math.hypot(dx, dz) || 1, force = 6 + 16 * k;
      this.damage(bySid, sid, Math.round(BLAST.maxDamage * Math.pow(k, 1.2)), "explosion", { x: dx / h * force, y: 5 + 9 * k, z: dz / h * force });
    });
    for (const c of chain) this.clock.setTimeout(() => this.explode(c, bySid), BLAST.chainMs);
    this.clock.setTimeout(() => {
      const ids = [id, ...destroyed].filter(i => !this.props.get(i).alive);
      ids.forEach(i => { this.props.get(i).alive = true; });
      this.broadcast("restore", { ids });
    }, BLAST.restoreMs);
  }

  /** Point d'entrée unique pour les dégâts. */
  damage(attackerSid, targetSid, amount, weapon, impulse) {
    const a = this.state.players.get(attackerSid), t = this.state.players.get(targetSid);
    if (!t || t.dead || amount <= 0) return;
    const real = Math.min(t.hp, amount);
    t.hp -= real; t.dmgTaken += real; if (a && a !== t) a.dmgDealt += real;
    if (t.healing) this.stopHeal(targetSid);
    this.broadcast("hit", { target: targetSid, attacker: attackerSid, amount, weapon, impulse });
    if (t.hp > 0) return;
    t.dead = true; t.deaths++; t.streak = 0;
    if (a && attackerSid !== targetSid) { a.kills++; a.streak++; a.bestStreak = Math.max(a.bestStreak, a.streak); }
    if (t.primary) { this.drop(t.primary, t.x, t.y, t.z, null); t.primary = ""; }
    this.broadcast("kill", { killer: a?.name || "?", victim: t.name, victimSid: targetSid, self: attackerSid === targetSid, weapon, impulse, streak: a?.streak || 0 });
    this.clock.setTimeout(() => this.respawn(targetSid), 3500);
  }

  /** Réapparition : parmi les points libres, on choisit l'un des plus éloignés des autres joueurs. */
  chooseSpawn(sid) {
    const others = [...this.state.players.entries()].filter(([s, p]) => s !== sid && !p.dead);
    const scored = MAP.spawns.map(s => ({ s, d: others.length ? Math.min(...others.map(([, p]) => Math.hypot(p.x - s[0], p.z - s[2]))) : Math.random() * 100 }));
    scored.sort((a, b) => b.d - a.d);
    const top = scored.slice(0, Math.min(4, scored.length));
    return top[Math.floor(Math.random() * top.length)].s;
  }
  respawn(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const s = this.chooseSpawn(sid);
    p.x = s[0]; p.y = s[1]; p.z = s[2]; p.hp = 100; p.dead = false; p.anim = "idle"; p.bandages = 2; p.kits = 0; p.weapon = "pistol";
    this.history.delete(sid);
    this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
  }

  stopHeal(sid) { const p = this.state.players.get(sid); if (p) p.healing = ""; this.healStart.delete(sid); }

  // ---- accès (appelé par le salon social) ----
  allow(accId) { this.allowed.add(accId); }
  setPublic(on) { this.isPublic = !!on; }

  onAuth(_client, options) {
    const acc = accounts.byToken.get(options.token);
    if (!acc) throw new Error("Session invalide, reconnecte-toi.");
    if (!this.owner) { this.owner = acc.id; this.allowed.add(acc.id); }
    else if (!this.isPublic && !this.allowed.has(acc.id)) throw new Error("Partie privée : il te faut une invitation.");
    return acc;
  }

  onJoin(client, _options, acc) {
    for (const [sid, p] of this.state.players) {
      if (p.id === acc.id) { this.clients.find(c => c.sessionId === sid)?.leave(4001); this.state.players.delete(sid); }
    }
    const p = new PlayerState();
    Object.assign(p, { id: acc.id, name: acc.name, skin: acc.skin, weapon: "pistol" });
    this.state.players.set(client.sessionId, p);
    const s = this.chooseSpawn(client.sessionId); p.x = s[0]; p.y = s[1]; p.z = s[2];
    client.send("spawn", { x: p.x, y: p.y, z: p.z });
    client.send("props", { destroyed: [...this.props].filter(([, pr]) => !pr.alive).map(([id]) => id) });
  }

  async onLeave(client, consented) {
    if (!consented) {
      try { await this.allowReconnection(client, 20); return; } catch {}
    }
    this.state.players.delete(client.sessionId);
    this.lastPunch.delete(client.sessionId); this.lastShot.delete(client.sessionId); this.history.delete(client.sessionId); this.rtt.delete(client.sessionId);
  }

  onDispose() { registry.rooms.delete(this.roomId); }
}

module.exports = { PlaygroundRoom };
