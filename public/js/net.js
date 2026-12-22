// Connexion au serveur (Colyseus). Le jeu est servi par le serveur lui-même.
import { Client } from "colyseus.js";
import { serverEndpoint } from "./platform.js";
const TOKEN_KEY = "proto.token", NAME_KEY = "proto.name", BACKUP_KEY = "proto.backup";
const endpoint = serverEndpoint();

export const net = {
  endpoint, // serveur actuel (choisi dans Paramètres > Serveur ; changeable sans redémarrer)
  client: new Client(endpoint),
  setEndpoint(url) { this.endpoint = url; this.client = new Client(url); },
  social: null,
  game: null,
  me: null,
  get token() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set token(v) { try { localStorage.setItem(TOKEN_KEY, v); } catch {} },
  get savedName() { try { return localStorage.getItem(NAME_KEY); } catch { return null; } },
  set savedName(v) { try { localStorage.setItem(NAME_KEY, v); } catch {} },

  /** Copie signée du compte (restaurée automatiquement si le serveur a perdu les comptes). */
  get backup() { try { return JSON.parse(localStorage.getItem(BACKUP_KEY) || "null"); } catch { return null; } },
  set backup(v) { try { localStorage.setItem(BACKUP_KEY, JSON.stringify(v)); } catch {} },

  async connectSocial(name) {
    const room = await this.client.joinOrCreate("social", { token: this.token, name, backup: this.backup });
    this.social = room;
    room.onMessage("me", me => { this.me = me; this.token = me.token; this.savedName = me.name; this.onMe?.(me); });
    room.onMessage("backup", b => { this.backup = b; this.onBackup?.(b); });
    return room;
  },
  bindGameRoom(room) {
    room.onMessage("dch:me", m => { room.dchMe = m; });
    room.onMessage("props", m => { room.initialProps = m; });
    room.onMessage("backup", b => { this.backup = b; });
    return room;
  },

  async createPlayground(options = {}) {
    this.game = this.bindGameRoom(await this.client.create("playground", { token: this.token, ...options }));
    return this.game;
  },

  async joinPlayground(roomId) {
    this.game = this.bindGameRoom(await this.client.joinById(roomId, { token: this.token }));
    return this.game;
  },

  async leaveGame() {
    const g = this.game; this.game = null;
    // on n'attend jamais plus de 1,5 s la réponse du serveur : sinon le jeu restait bloqué (ex. quitter pendant l'écran de mort)
    if (g) try { await Promise.race([g.leave(true), new Promise(r => setTimeout(r, 1500))]); } catch {}
  },

  setStatus(status, roomId) {
    try { this.social?.send("status", { status, roomId }); } catch {}
  },
};
