const { Room } = require("colyseus");
const { Schema, MapSchema, defineTypes } = require("@colyseus/schema");

class Player extends Schema {
  constructor(name) { super(); this.name = name; this.x = 0; this.y = 0; this.score = 0; }
}
defineTypes(Player, { name: "string", x: "number", y: "number", score: "number" });

class GameState extends Schema {
  constructor() { super(); this.players = new MapSchema(); }
}
defineTypes(GameState, { players: { map: Player } });

const TICK_RATE = 30;            // mises à jour serveur par seconde
const MAX_SPEED = 8;             // anti-triche : déplacement max par input

function cleanName(raw) {
  const name = String(raw || "").replace(/[^\p{L}\p{N}_\- ]/gu, "").trim().slice(0, 16);
  return name || "Joueur" + Math.floor(Math.random() * 1000);
}

class GameRoom extends Room {
  maxClients = 8;

  onCreate() {
    this.setState(new GameState());
    this.setPatchRate(1000 / TICK_RATE);
    this.autoDispose = true;

    // Le serveur fait autorité : le client envoie une direction, pas une position
    this.onMessage("move", (client, { dx = 0, dy = 0 } = {}) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const len = Math.hypot(dx, dy) || 1;
      const s = Math.min(len, 1) * MAX_SPEED / len;
      p.x = Math.max(0, Math.min(1000, p.x + dx * s));
      p.y = Math.max(0, Math.min(1000, p.y + dy * s));
    });

    this.onMessage("chat", (client, text) => {
      const p = this.state.players.get(client.sessionId);
      if (p) this.broadcast("chat", { from: p.name, text: String(text).slice(0, 200) });
    });
  }

  onJoin(client, options) {
    const p = new Player(cleanName(options.name));
    p.x = Math.random() * 1000; p.y = Math.random() * 1000;
    this.state.players.set(client.sessionId, p);
    console.log(`${p.name} a rejoint ${this.roomId}`);
  }

  async onLeave(client, consented) {
    // Reconnexion possible pendant 15 s (coupure Wi-Fi, etc.)
    if (!consented) {
      try { await this.allowReconnection(client, 15); return; } catch {}
    }
    this.state.players.delete(client.sessionId);
  }
}

module.exports = { GameRoom };
