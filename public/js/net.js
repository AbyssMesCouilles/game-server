// Connexion au serveur (Colyseus). Le jeu est servi par le serveur lui-même.
import { direct } from "./direct.js"; // avant colyseus.js
import { Client } from "colyseus.js";
export { direct };
import { serverEndpoint } from "./platform.js";
import COPIE from "../../shared/copie.js";
const TOKEN_KEY = "proto.token", NAME_KEY = "proto.name", BACKUP_KEY = "proto.backup";
const endpoint = serverEndpoint();

// combats et effets du moment : sans intérêt une fois la partie chargée
const TRANSIENT = new Set(["shot", "hit", "kill", "explode", "zh", "zk", "flame", "pong", "restore", "dch:shoot", "dch:stomp", "dch:punch", "dch:roar", "dch:meat", "dch:eaten", "dch:kill", "dch:sweep", "dch:roidfx", "dch:flee"]);
export const net = {
  endpoint, // serveur actuel (choisi dans Paramètres > Serveur ; changeable sans redémarrer)
  client: new Client(endpoint),
  setEndpoint(url) { this.endpoint = url; this.client = new Client(this.route(url)); },
  /** Le serveur maison de CE PC se joint directement, sans passer par Internet. « endpoint » reste l'adresse publique, celle des potes. */
  locaux: new Map(),
  route(url) { return this.locaux.get(String(url).replace(/[/]+$/, "")) || url; },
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
    // connexion en train de se fermer (on quitte la partie) : l'envoi est ignoré (avant : erreur « WebSocket is already in CLOSING or CLOSED state »)
    for (const k of ["send", "sendBytes"]) if (typeof room[k] === "function") { const f = room[k].bind(room); room[k] = (...a) => { if (room.connection?.isOpen !== false) f(...a); }; }
    room.onMessage("backup", b => { const c = COPIE.recolle(b, () => this.backup); if (c) this.backup = c; else room.send("backup:full"); }); // copie sans la photo : on la recolle
    room.onMessage("dch:me", m => { room.dchMe = m; });
    room.onMessage("props", m => { room.initialProps = m; });
    // Messages reçus pendant le chargement de la carte, avant que la partie ait ses gestionnaires : gardés puis rejoués
    // par flushEarly (avant : perdus — progression, avis du serveur…). Les effets de combat déjà passés sont ignorés.
    room.early = [];
    room.onMessage("*", (type, m) => { if (room.early && room.early.length < 300 && !TRANSIENT.has(type)) room.early.push([type, m]); });
    return room;
  },
  /** Rejoue les messages gardés pendant le chargement (une fois la partie prête). */
  flushEarly(room) { const early = room.early; room.early = null; for (const [type, m] of early || []) room.dispatchMessage(type, m); },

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
