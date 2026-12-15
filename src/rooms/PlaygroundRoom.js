// Playground : petite map libre, sans objectif.
// Accès : public (tout le monde peut entrer) ou privé (invitation requise, géré par le salon).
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
    this.hp = 100; this.dead = false; this.kills = 0; this.deaths = 0;
    this.weapon = "fists"; this.bandages = 2; this.healing = false;
  }
}
defineTypes(PlayerState, {
  id: "string", name: "string", skin: "string",
  x: "number", y: "number", z: "number", ry: "number", pitch: "number",
  anim: "string", emote: "string", emoteSeq: "uint16", punchSeq: "uint16",
  hp: "uint8", dead: "boolean", kills: "uint16", deaths: "uint16",
  weapon: "string", bandages: "uint8", healing: "boolean",
});

class Pickup extends Schema {
  constructor(kind, x, z) { super(); this.kind = kind; this.x = x; this.z = z; }
}
defineTypes(Pickup, { kind: "string", x: "number", z: "number" });

class PlaygroundState extends Schema {
  constructor() { super(); this.players = new MapSchema(); this.pickups = new MapSchema(); }
}
defineTypes(PlaygroundState, { players: { map: PlayerState }, pickups: { map: Pickup } });

const HALF = MAP.half;
const ANIMS = new Set(["idle", "walk", "run", "sprint", "jump", "fall", "climb", "aim", "emote", "crouch", "crouchwalk", "slide", "heal"]);
const WEAPONS = new Set(["fists", "pistol", "bandage"]);
const PISTOL = { cooldown: 170, body: 25, head: 50, range: 120 };
const HEAL = { amount: 30, ms: 2000, max: 5 };
const BANDAGE_PICKUPS = 5;

// Boîtes de collision du décor (mêmes données que le client) pour les balles
const CH = 2.59, WORLD_BOXES = [];
{
  const H = MAP.half, T = MAP.wall.thick, S = H * 2 + T * 2, W = MAP.wall.height;
  const box = (cx, cy, cz, sx, sy, sz, mat, id) => WORLD_BOXES.push({ min: [cx - sx / 2, cy, cz - sz / 2], max: [cx + sx / 2, cy + sy, cz + sz / 2], mat, id });
  box(0, 0, -H - T / 2, S, W, T, "concrete"); box(0, 0, H + T / 2, S, W, T, "concrete");
  box(-H - T / 2, 0, 0, T, W, S, "concrete"); box(H + T / 2, 0, 0, T, W, S, "concrete");
  for (const [x, z, long, ax, lvl] of MAP.containers) { const len = long ? 12.19 : 6.06; box(x, lvl * CH, z, ax ? len : 2.44, CH, ax ? 2.44 : len, "metal"); }
  for (const c of MAP.crates) box(c.x, c.lvl * 1.1, c.z, 1.1, 1.1, 1.1, "wood", c.id);
  for (const b of MAP.barriers) box(b.x, 0, b.z, b.alongX ? 3.6 : 0.7, 0.9, b.alongX ? 0.7 : 3.6, "concrete", b.id);
  for (const g of MAP.barrels) box(g.x, 0, g.z, 0.6, 0.92, 0.6, "metal", g.id);
}
function rayBox(o, d, b) { // intersection rayon / boîte (méthode des plans)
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
function rayCylinder(o, d, x, z, r, y0, y1) { // cylindre vertical
  const ox = o[0] - x, oz = o[2] - z, a = d[0] * d[0] + d[2] * d[2];
  if (a < 1e-9) return null;
  const b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - r * r, disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a; if (t < 0) return null;
  const y = o[1] + d[1] * t; return y >= y0 && y <= y1 ? t : null;
}
function hitboxes(p) { // corps + tête selon la posture
  const crouch = p.anim === "crouch" || p.anim === "crouchwalk", slide = p.anim === "slide";
  const top = slide ? 0.8 : crouch ? 1.0 : 1.45, head = slide ? 0.9 : crouch ? 1.17 : 1.63;
  return { y0: p.y + 0.05, y1: p.y + top, head: [p.x, p.y + head, p.z] };
}
const EMOTES = new Set(["wave", "dance", "salute", "clap", "shrug", "victory"]);
const PUNCH = { damage: 20, range: 1.9, cooldown: 420 };
const BLAST = { radius: 7, propRadius: 5, maxDamage: 110, restoreMs: 25000, chainMs: 180 };

class PlaygroundRoom extends Room {
  maxClients = 16;

  onCreate(options = {}) {
    this.setState(new PlaygroundState());
    this.setPatchRate(50);             // 20 envois / seconde
    this.isPublic = options.privacy === "public";
    this.allowed = new Set();          // comptes autorisés (invités / membres du salon)
    this.owner = null;
    this.setPrivate(true);             // jamais dans le matchmaking automatique : on entre par le salon
    this.lastPunch = new Map();
    registry.rooms.set(this.roomId, this);

    // Décor destructible : caisses, barrières, bidons d'essence
    this.props = new Map();
    for (const c of MAP.crates) this.props.set(c.id, { type: "crate", x: c.x, y: c.lvl * 1.1, z: c.z, h: 1.1, alive: true, lvl: c.lvl });
    for (const b of MAP.barriers) this.props.set(b.id, { type: "barrier", x: b.x, y: 0, z: b.z, h: 0.9, alive: true, lvl: 0 });
    for (const g of MAP.barrels) this.props.set(g.id, { type: "barrel", x: g.x, y: 0, z: g.z, h: 0.95, alive: true, lvl: 0 });

    this.onMessage("ping", (client, t) => client.send("pong", t));
    this.lastShot = new Map(); this.healStart = new Map();
    for (let i = 0; i < BANDAGE_PICKUPS; i++) this.spawnPickup();

    this.onMessage("weapon", (client, w) => {
      const p = this.state.players.get(client.sessionId);
      if (p && WEAPONS.has(w)) { p.weapon = w; if (p.healing) this.stopHeal(client.sessionId); }
    });

    // ---- Pistolet : le client envoie l'origine et la direction, le serveur calcule l'impact ----
    this.onMessage("shoot", (client, m = {}) => {
      const sid = client.sessionId, p = this.state.players.get(sid), now = Date.now();
      if (!p || p.dead || p.weapon !== "pistol" || now - (this.lastShot.get(sid) || 0) < PISTOL.cooldown) return;
      const o = [Number(m.o?.x), Number(m.o?.y), Number(m.o?.z)], d = [Number(m.d?.x), Number(m.d?.y), Number(m.d?.z)];
      if (![...o, ...d].every(Number.isFinite)) return;
      if (Math.hypot(o[0] - p.x, o[1] - (p.y + 1.2), o[2] - p.z) > 2.5) return; // la balle doit partir du joueur
      const len = Math.hypot(...d); if (len < 0.5) return; d[0] /= len; d[1] /= len; d[2] /= len;
      this.lastShot.set(sid, now);
      if (p.healing) this.stopHeal(sid);
      let best = { t: PISTOL.range, kind: "none" };
      for (const b of WORLD_BOXES) {
        if (b.id && !this.props.get(b.id)?.alive) continue;
        const t = rayBox(o, d, b);
        if (t != null && t < best.t) best = { t, kind: b.id?.startsWith("g") ? "barrel" : "world", mat: b.mat, id: b.id };
      }
      if (o[1] + d[1] * best.t < 0) { const t = -o[1] / d[1]; if (t > 0 && t < best.t) best = { t, kind: "world", mat: "asphalt" }; }
      this.state.players.forEach((t, tsid) => {
        if (tsid === sid || t.dead) return;
        const hb = hitboxes(t);
        const th = raySphere(o, d, hb.head, 0.22);
        if (th != null && th < best.t) best = { t: th, kind: "player", sid: tsid, head: true };
        const tb = rayCylinder(o, d, t.x, t.z, 0.36, hb.y0, hb.y1);
        if (tb != null && tb < best.t) best = { t: tb, kind: "player", sid: tsid, head: false };
      });
      const e = { x: o[0] + d[0] * best.t, y: o[1] + d[1] * best.t, z: o[2] + d[2] * best.t };
      this.broadcast("shot", { sid, o: { x: o[0], y: o[1], z: o[2] }, e, hit: best.kind, mat: best.mat, head: !!best.head, target: best.sid });
      if (best.kind === "barrel") this.explode(best.id, sid);
      else if (best.kind === "player") {
        const dmg = Math.round((best.head ? PISTOL.head : PISTOL.body) * (best.t > 40 ? 0.7 : 1));
        this.damage(sid, best.sid, dmg, best.head ? "headshot" : "pistol", { x: d[0] * 2.5, y: 0.8, z: d[2] * 2.5 });
      }
    });

    // ---- Bandage : 2 s immobile, +30 PV ----
    this.onMessage("heal:start", (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead || p.bandages <= 0 || p.hp >= 100) return;
      p.healing = true; this.healStart.set(client.sessionId, { t: Date.now(), x: p.x, z: p.z });
    });
    this.onMessage("heal:cancel", (client) => this.stopHeal(client.sessionId));
    this.onMessage("heal:finish", (client) => {
      const sid = client.sessionId, p = this.state.players.get(sid), h = this.healStart.get(sid);
      if (!p || !p.healing || !h || p.dead) return;
      if (Date.now() - h.t < HEAL.ms - 150 || Math.hypot(p.x - h.x, p.z - h.z) > 0.5) return this.stopHeal(sid);
      p.hp = Math.min(100, p.hp + HEAL.amount); p.bandages--; this.stopHeal(sid);
      this.broadcast("healed", { sid });
    });

    this.onMessage("state", (client, m = {}) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead) return;
      const x = Number(m.x), y = Number(m.y), z = Number(m.z);
      if (![x, y, z].every(Number.isFinite)) return;
      // Anti-téléportation basique : 20 m max entre deux envois (50 ms)
      if (Math.hypot(x - p.x, z - p.z) > 20) return client.send("correct", { x: p.x, y: p.y, z: p.z });
      p.x = Math.max(-HALF, Math.min(HALF, x)); p.y = Math.max(-1, Math.min(30, y)); p.z = Math.max(-HALF, Math.min(HALF, z));
      p.ry = Number(m.ry) || 0; p.pitch = Math.max(-1.6, Math.min(1.6, Number(m.pitch) || 0));
      if (ANIMS.has(m.anim)) p.anim = m.anim;
      const h = this.healStart.get(client.sessionId);
      if (p.healing && h && Math.hypot(p.x - h.x, p.z - h.z) > 0.5) this.stopHeal(client.sessionId);
      // ramassage des bandages au sol
      if (p.bandages < HEAL.max && p.y < 1.5) this.state.pickups.forEach((pk, id) => {
        if (pk.kind !== "bandage" || Math.hypot(pk.x - p.x, pk.z - p.z) > 1.1 || p.bandages >= HEAL.max) return;
        p.bandages++; this.state.pickups.delete(id);
        this.broadcast("pickup", { sid: client.sessionId, kind: "bandage", x: pk.x, z: pk.z });
        this.clock.setTimeout(() => this.spawnPickup(), 15000 + Math.random() * 10000);
      });
    });

    this.onMessage("emote", (client, name) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead || !EMOTES.has(name)) return;
      p.emote = name; p.emoteSeq = (p.emoteSeq + 1) % 65535;
    });

    this.onMessage("punch", (client) => {
      const p = this.state.players.get(client.sessionId);
      const now = Date.now();
      if (!p || p.dead || now - (this.lastPunch.get(client.sessionId) || 0) < PUNCH.cooldown) return;
      this.lastPunch.set(client.sessionId, now);
      p.punchSeq = (p.punchSeq + 1) % 65535;
      const fx = Math.sin(p.ry), fz = Math.cos(p.ry);
      const inFront = (dx, dz, d) => d > 0.01 && (dx * fx + dz * fz) / d >= 0.45;
      let best = null, bestD = Infinity;
      this.state.players.forEach((t, sid) => {
        if (sid === client.sessionId || t.dead || Math.abs(t.y - p.y) > 1.5) return;
        const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
        if (d <= PUNCH.range && inFront(dx, dz, d) && d < bestD) { best = { sid, dx, dz, d }; bestD = d; }
      });
      for (const [id, pr] of this.props) {
        if (pr.type !== "barrel" || !pr.alive || Math.abs(pr.y - p.y) > 1.4) continue;
        const dx = pr.x - p.x, dz = pr.z - p.z, d = Math.hypot(dx, dz) - 0.3;
        if (d <= PUNCH.range - 0.2 && inFront(dx, dz, d + 0.3) && d < bestD) { best = { barrel: id }; bestD = d; }
      }
      if (best?.barrel) return this.explode(best.barrel, client.sessionId);
      if (best) {
        const k = 1 / best.d;
        this.damage(client.sessionId, best.sid, PUNCH.damage, "fists", { x: best.dx * k * 4, y: 2.2, z: best.dz * k * 4 });
      }
    });
  }

  /** Explosion d'un bidon : dégâts + propulsion des joueurs, destruction du décor proche, réactions en chaîne. */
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
    // ce qui était posé sur un objet détruit tombe avec
    for (const [pid, pr] of this.props) {
      if (pr.alive && pr.lvl > 0 && destroyed.some(d => { const o = this.props.get(d); return Math.hypot(o.x - pr.x, o.z - pr.z) < 1.2; })) { pr.alive = false; destroyed.push(pid); }
    }
    this.broadcast("explode", { id, x: cx, y: cy, z: cz, destroyed });
    this.state.players.forEach((t, sid) => {
      if (t.dead) return;
      const dx = t.x - cx, dy = t.y + 0.9 - cy, dz = t.z - cz, d = Math.hypot(dx, dy, dz);
      if (d > BLAST.radius) return;
      const k = 1 - d / BLAST.radius, h = Math.hypot(dx, dz) || 1;
      const force = 6 + 16 * k;
      this.damage(bySid, sid, Math.round(BLAST.maxDamage * Math.pow(k, 1.2)), "explosion", { x: dx / h * force, y: 5 + 9 * k, z: dz / h * force });
    });
    for (const c of chain) this.clock.setTimeout(() => this.explode(c, bySid), BLAST.chainMs);
    this.clock.setTimeout(() => {
      const ids = [id, ...destroyed].filter(i => !this.props.get(i).alive);
      ids.forEach(i => { this.props.get(i).alive = true; });
      this.broadcast("restore", { ids });
    }, BLAST.restoreMs);
  }

  /** Point d'entrée unique pour les dégâts (les futures armes passeront par ici). */
  damage(attackerSid, targetSid, amount, weapon, impulse) {
    const a = this.state.players.get(attackerSid), t = this.state.players.get(targetSid);
    if (!t || t.dead || amount <= 0) return;
    t.hp = Math.max(0, t.hp - amount);
    if (t.healing) this.stopHeal(targetSid);
    this.broadcast("hit", { target: targetSid, attacker: attackerSid, amount, weapon, impulse });
    if (t.hp > 0) return;
    t.dead = true; t.deaths++; if (a && attackerSid !== targetSid) a.kills++;
    this.broadcast("kill", { killer: a?.name || "?", victim: t.name, victimSid: targetSid, self: attackerSid === targetSid, weapon, impulse });
    this.clock.setTimeout(() => this.respawn(targetSid), 3500);
  }

  respawn(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const s = MAP.spawns[Math.floor(Math.random() * MAP.spawns.length)];
    p.x = s[0]; p.y = 0; p.z = s[1]; p.hp = 100; p.dead = false; p.anim = "idle"; p.bandages = 2;
    this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
  }

  stopHeal(sid) { const p = this.state.players.get(sid); if (p) p.healing = false; this.healStart.delete(sid); }

  /** Fait apparaître un bandage à un endroit libre au hasard. */
  spawnPickup() {
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * 2 - 1) * (HALF - 3), z = (Math.random() * 2 - 1) * (HALF - 3);
      const blocked = WORLD_BOXES.some(b => b.min[1] < 0.5 && x > b.min[0] - 0.8 && x < b.max[0] + 0.8 && z > b.min[2] - 0.8 && z < b.max[2] + 0.8);
      if (blocked) continue;
      this.state.pickups.set(Math.random().toString(36).slice(2, 9), new Pickup("bandage", x, z));
      return;
    }
  }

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
    for (const [sid, p] of this.state.players) {        // même compte déjà dedans : on remplace
      if (p.id === acc.id) { this.clients.find(c => c.sessionId === sid)?.leave(4001); this.state.players.delete(sid); }
    }
    const p = new PlayerState();
    const s = MAP.spawns[this.state.players.size % MAP.spawns.length];
    Object.assign(p, { id: acc.id, name: acc.name, skin: acc.skin, x: s[0], y: 0, z: s[1] });
    this.state.players.set(client.sessionId, p);
    client.send("spawn", { x: p.x, y: p.y, z: p.z });
    client.send("props", { destroyed: [...this.props].filter(([, pr]) => !pr.alive).map(([id]) => id) });
  }

  async onLeave(client, consented) {
    if (!consented) {
      try { await this.allowReconnection(client, 10); return; } catch {}
    }
    this.state.players.delete(client.sessionId);
    this.lastPunch.delete(client.sessionId);
  }

  onDispose() { registry.rooms.delete(this.roomId); }
}

module.exports = { PlaygroundRoom };
