// Playground : petite map libre, sans objectif. Rejoint uniquement par invitation (roomId).
const { Room } = require("colyseus");
const { Schema, MapSchema, defineTypes } = require("@colyseus/schema");
const accounts = require("../accounts");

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

const HALF = 30;                       // la map fait 60 x 60 m
const SPAWNS = [[-24, 0, -24], [24, 0, -24], [-24, 0, 24], [24, 0, 24], [0, 0, -26], [0, 0, 26], [-26, 0, 0], [26, 0, 0]];
const ANIMS = new Set(["idle", "walk", "run", "sprint", "jump", "fall", "climb", "aim", "emote"]);
const EMOTES = new Set(["wave", "dance", "salute", "clap", "shrug", "victory"]);
const PUNCH = { damage: 20, range: 1.9, cooldown: 450 };

class PlaygroundRoom extends Room {
  maxClients = 16;

  onCreate(options) {
    this.setState(new PlaygroundState());
    this.setPatchRate(50);             // 20 envois / seconde
    this.setPrivate(true);             // pas de matchmaking : uniquement par invitation
    this.lastPunch = new Map();

    this.onMessage("state", (client, m = {}) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead) return;
      const x = Number(m.x), y = Number(m.y), z = Number(m.z);
      if (![x, y, z].every(Number.isFinite)) return;
      // Anti-téléportation basique : 20 m max entre deux envois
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
      let best = null, bestD = Infinity;
      this.state.players.forEach((t, sid) => {
        if (sid === client.sessionId || t.dead || Math.abs(t.y - p.y) > 1.5) return;
        const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
        if (d > PUNCH.range || d < 0.01) return;
        if ((dx * fx + dz * fz) / d < 0.5) return; // doit être devant (cône ~60°)
        if (d < bestD) { best = sid; bestD = d; }
      });
      if (best) this.damage(client.sessionId, best, PUNCH.damage, "fists");
    });
  }

  /** Point d'entrée unique pour les dégâts (les futures armes passeront par ici). */
  damage(attackerSid, targetSid, amount, weapon) {
    const a = this.state.players.get(attackerSid), t = this.state.players.get(targetSid);
    if (!t || t.dead) return;
    t.hp = Math.max(0, t.hp - amount);
    this.broadcast("hit", { target: targetSid, attacker: attackerSid, amount, weapon });
    if (t.hp > 0) return;
    t.dead = true; t.deaths++; if (a) a.kills++;
    this.broadcast("kill", { killer: a?.name || "?", victim: t.name, weapon });
    this.clock.setTimeout(() => this.respawn(targetSid), 3000);
  }

  respawn(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const s = SPAWNS[Math.floor(Math.random() * SPAWNS.length)];
    p.x = s[0]; p.y = s[1]; p.z = s[2]; p.hp = 100; p.dead = false; p.anim = "idle";
    this.clients.find(c => c.sessionId === sid)?.send("respawn", { x: p.x, y: p.y, z: p.z });
  }

  onAuth(_client, options) {
    const acc = accounts.byToken.get(options.token);
    if (!acc) throw new Error("Session invalide, reconnecte-toi.");
    return acc;
  }

  onJoin(client, _options, acc) {
    for (const [sid, p] of this.state.players) {        // même compte déjà dedans : on remplace
      if (p.id === acc.id) { this.clients.find(c => c.sessionId === sid)?.leave(4001); this.state.players.delete(sid); }
    }
    const p = new PlayerState();
    const s = SPAWNS[this.state.players.size % SPAWNS.length];
    Object.assign(p, { id: acc.id, name: acc.name, skin: acc.skin, x: s[0], y: s[1], z: s[2] });
    this.state.players.set(client.sessionId, p);
    client.send("spawn", { x: p.x, y: p.y, z: p.z });
  }

  async onLeave(client, consented) {
    if (!consented) {
      try { await this.allowReconnection(client, 10); return; } catch {}
    }
    this.state.players.delete(client.sessionId);
    this.lastPunch.delete(client.sessionId);
  }
}

module.exports = { PlaygroundRoom };
