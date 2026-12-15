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
  }
}
defineTypes(PlayerState, {
  id: "string", name: "string", skin: "string",
  x: "number", y: "number", z: "number", ry: "number", pitch: "number",
  anim: "string", emote: "string", emoteSeq: "uint16", punchSeq: "uint16",
  hp: "uint8", dead: "boolean", kills: "uint16", deaths: "uint16",
});

class PlaygroundState extends Schema {
  constructor() { super(); this.players = new MapSchema(); }
}
defineTypes(PlaygroundState, { players: { map: PlayerState } });

const HALF = MAP.half;
const ANIMS = new Set(["idle", "walk", "run", "sprint", "jump", "fall", "climb", "aim", "emote", "crouch", "crouchwalk"]);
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
    this.broadcast("hit", { target: targetSid, attacker: attackerSid, amount, weapon, impulse });
    if (t.hp > 0) return;
    t.dead = true; t.deaths++; if (a && attackerSid !== targetSid) a.kills++;
    this.broadcast("kill", { killer: a?.name || "?", victim: t.name, victimSid: targetSid, self: attackerSid === targetSid, weapon, impulse });
    this.clock.setTimeout(() => this.respawn(targetSid), 3500);
  }

  respawn(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const s = MAP.spawns[Math.floor(Math.random() * MAP.spawns.length)];
    p.x = s[0]; p.y = 0; p.z = s[1]; p.hp = 100; p.dead = false; p.anim = "idle";
    this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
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
