const http = require("http");
const path = require("path");
const express = require("express");
const { Server, matchMaker } = require("colyseus");
const { WebSocketTransport } = require("@colyseus/ws-transport");
const { SocialRoom } = require("./rooms/SocialRoom");
const { PlaygroundRoom } = require("./rooms/PlaygroundRoom");

const PORT = Number(process.env.PORT) || 2567;
const ROOT = path.join(__dirname, "..");
const app = express();
require("./pc-download").mount(app);
require("./launcher-feed").mount(app, { rooms: () => matchMaker.query({}) }); // saison, notes et état des serveurs pour le launcher PC
// Les anciens .exe chargent la racine distante. Les paquets du lanceur sont montés en local.
app.get(["/", "/index.html"], (req,res,next)=>{
  if(req.query.app!=="desktop")return next();
  res.set("Cache-Control","no-store").sendFile(path.join(ROOT,"public/update.html"));
});

app.get("/health", (_req, res) => { res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }); res.send("ok"); }); // aussi le « ping » du choix de serveur
// ---------- Serveurs de jeu (Paramètres > Serveur) ----------
// Liste = serveurs du jeu (shared/servers.json) + GAME_SERVERS (JSON, même format) + serveurs maison annoncés à chaud.
// Serveur maison = le PC d'un joueur qui héberge via un tunnel (tools/host.js). Son annonce est signée : avec SAVE_SECRET
// (serveurs du créateur du jeu) ou avec un code d'hébergement personnel (amis invités, révocable). Sans annonce, il expire.
const accounts = require("./accounts");
const DEV = !process.env.RENDER && process.env.NODE_ENV !== "production";
const announced = new Map(); // id -> { s, exp }
const clip = (v, n) => String(v || "").replace(/[<>]/g, "").slice(0, n);
const entry = (s, extra = {}) => ({ id: clip(s.id || s.url, 40), name: clip(s.name, 24) || "Serveur", city: clip(s.city, 40), flag: clip(s.flag, 8) || "🌐", country: /^[A-Z]{2}$/.test(s.country || "") ? s.country : "", url: s.url, ...extra });
app.post("/servers/announce", express.json({ limit: "4kb" }), (req, res) => {
  const { payload, sig, h } = req.body || {};
  if (typeof payload !== "string" || !accounts.signedFrom(payload, sig, h || null)) return res.status(403).json({ ok: false });
  let a; try { a = JSON.parse(payload); } catch { return res.status(400).json({ ok: false }); }
  const okUrl = /^wss:[/][/][a-z0-9.-]{3,200}$/.test(a?.url) || (DEV && /^ws:[/][/](127\.0\.0\.1|localhost):\d{2,5}$/.test(a?.url)); // tests en local
  if (!a || Math.abs(Date.now() - Number(a.ts)) > 5 * 60e3 || !/^[a-z0-9_-]{1,24}$/.test(a.id) || !okUrl) return res.status(400).json({ ok: false });
  if (h && a.id !== h) return res.status(403).json({ ok: false }); // un hébergeur invité n'annonce que son propre serveur
  if (a.bye) announced.delete(a.id);
  else if (announced.has(a.id) || announced.size < 24) announced.set(a.id, { s: entry(a, { live: true, guest: !!h }), exp: Date.now() + 150e3 });
  res.json({ ok: true });
});
// Hébergement ouvert à tous : le lanceur d'un nouveau serveur maison reçoit ici son code personnel (clé dérivée de
// SAVE_SECRET, révocable comme un code d'invitation). Limité par connexion pour éviter les abus. OPEN_HOSTING=0 pour fermer.
const regHits = new Map(); let regDay = { d: "", n: 0 };
app.post("/host/register", express.json({ limit: "1kb" }), (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  if (!accounts.isMaster || process.env.OPEN_HOSTING === "0") return res.status(403).json({ ok: false });
  const ip = String(req.headers["cf-connecting-ip"] || req.headers["true-client-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const now = Date.now(), day = new Date().toISOString().slice(0, 10), hits = (regHits.get(ip) || []).filter(t => now - t < 3600e3);
  if (regDay.d !== day) regDay = { d: day, n: 0 };
  if (hits.length >= 5 || regDay.n >= 200) return res.status(429).json({ ok: false });
  hits.push(now); regHits.set(ip, hits); regDay.n++; if (regHits.size > 5000) regHits.clear();
  const id = Array.from(require("crypto").randomBytes(8), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
  res.json({ ok: true, code: `${id}.${accounts.hostKeyOf(id)}` });
});
// Vérification d'une sauvegarde de compte pour un serveur maison invité (il n'a pas SAVE_SECRET). Ne révèle aucune clé.
app.post("/backup/check", express.json({ limit: "600kb" }), (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  if (!accounts.isMaster) return res.status(503).json({});
  const { d, s, h } = req.body || {};
  if (typeof d !== "string" || d.length > 400000) return res.status(400).json({ ok: false });
  res.json({ ok: accounts.signedFrom(Buffer.from(d, "base64").toString("utf8"), s, h || null) });
});
app.get("/servers", (_req, res) => {
  res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
  const list = require("../shared/servers.json").list.map(s => entry(s));
  try { for (const s of JSON.parse(process.env.GAME_SERVERS || "[]")) if (s && /^wss?:[/][/]\S{3,200}$/.test(s.url) && !list.some(x => x.url === s.url)) list.push(entry(s)); } catch {}
  for (const [id, e] of announced) { if (e.exp < Date.now() || accounts.REVOKED.has(id)) announced.delete(id); else if (!list.some(x => x.url === e.s.url)) list.push(e.s); }
  if (selfLive && !list.some(x => x.url === selfLive.url || x.id === selfLive.id)) list.push(selfLive);
  res.json({ self: process.env.SERVER_ID || "", list });
});
// Serveur maison : sa propre entrée (adresse publique du tunnel), donnée par tools/host.js ; arrêt propre demandé par host.js
// (Windows n'a pas de SIGTERM).
let selfLive = null;
process.on("message", m => {
  if (m === "shutdown") require("./direct").ferme(), gameServer.gracefullyShutdown();
  else if (m && m.self && /^wss?:[/][/][a-z0-9.:-]{3,200}$/.test(m.self.url || "")) selfLive = entry(m.self, { live: true });
});
// Version du jeu (le lanceur PC l'affiche ; les serveurs maison suivent le même commit que le serveur principal)
const fsys = require("fs");
const VERSION = (process.env.RENDER_GIT_COMMIT || "").slice(0, 7) || (() => { try { return fsys.statSync(path.join(ROOT, "public/build/app.js")).mtime.toISOString().slice(0, 16); } catch { return "dev"; } })();
// Canal du lanceur historique. Le lanceur modulaire a son propre catalogue dans /pc.
const LAUNCHER = (() => { try { return JSON.parse(fsys.readFileSync(path.join(ROOT, "public/download/launcher.json"), "utf8")); } catch { return null; } })();
app.get("/version", (_req, res) => { res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }); res.json({ version: VERSION, commit: process.env.RENDER_GIT_COMMIT || "", launcher: LAUNCHER }); });
app.use("/download", (_req, res, next) => { res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache" }); next(); });
app.get("/config", (_req, res) => res.json({ spotify: process.env.SPOTIFY_CLIENT_ID || "" })); // intégration Spotify si l'identifiant d'appli est défini
app.get("/maps", (_req, res) => res.json(require("./maps").list()));
app.get("/stats", async (_req, res) => {
  const rooms = await matchMaker.query({});
  const count = name => rooms.filter(r => r.name === name).reduce((n, r) => n + r.clients, 0);
  // charge serveur : durée moyenne / max des ticks et retard max de la boucle depuis la dernière lecture
  const perf = [...require("./registry").rooms.values()].filter(r => r.perf).map(r => { const P = r.perf, o = { map: r.M?.id, players: r.clients.length, tickAvg: +(P.sum / Math.max(1, P.n)).toFixed(2), tickMax: +P.max.toFixed(2), loopLagMax: P.lagMax }; Object.assign(P, { n: 0, sum: 0, max: 0, lagMax: 0 }); return o; });
  res.json({ online: count("social"), playgrounds: rooms.filter(r => r.name === "playground").length, inPlayground: count("playground") + count("piaule") + count("minuit"), perf });
});

// Partager une seule compression asynchrone par fichier et format. Même à
// froid, l'arrivée de joueurs ne doit pas bloquer la simulation des parties.
const zlib = require("zlib"), PUB = path.join(ROOT, "public"), cache = new Map();
const { promisify } = require("util");
const gzip = promisify(zlib.gzip), brotli = promisify(zlib.brotliCompress), { pret } = require("./compresse");
const TYPES = { ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml" };
function compressed(file, st, enc) {
  const key = file + "|" + enc;
  const entry = cache.get(key);
  if (entry?.mtime === st.mtimeMs) return entry.bytes;
  const bytes = fsys.promises.readFile(file).then(async raw => enc === "br"
    ? await pret(raw) || brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
    : gzip(raw, { level: 5 }));
  cache.set(key, { mtime: st.mtimeMs, bytes });
  bytes.catch(() => { if (cache.get(key)?.bytes === bytes) cache.delete(key); });
  return bytes;
}
app.use(async (req, res, next) => {
  if (req.method !== "GET") return next();
  // Les navigateurs annoncent « gzip, deflate, br » : demander les deux ensemble donnait toujours gzip, 20 % plus lourd.
  const enc = req.acceptsEncodings("br") || req.acceptsEncodings("gzip");
  if (!enc) return next();
  try {
    let rel = decodeURIComponent(req.path); if (rel.endsWith("/")) rel += "index.html";
    const type = TYPES[path.extname(rel)];
    const file = path.join(PUB, rel);
    if (!type || !file.startsWith(PUB + path.sep)) return next();
    const st = await fsys.promises.stat(file);
    if (!st.isFile()) return next();
    const etag = `"${st.size}-${Math.round(st.mtimeMs)}-${enc}"`;
    res.vary("Accept-Encoding");
    res.set({ "ETag": etag, "Cache-Control": "no-cache" });
    if (req.headers["if-none-match"] === etag) return res.status(304).end();
    const buf = await compressed(file, st, enc);
    res.set({ "Content-Type": type, "Content-Encoding": enc });
    res.end(buf);
  } catch { next(); }
});
// Outil de développement (jamais en ligne) : enregistre les photos « vue drone » des cartes rendues par le navigateur
if (process.env.DEV_TOOLS === "1") app.post("/dev/shot/:name", express.raw({ type: "*/*", limit: "8mb" }), (req, res) => {
  const ip = req.socket.remoteAddress || ""; if (!/127\.0\.0\.1|::1/.test(ip)) return res.status(403).end();
  const name = String(req.params.name).replace(/[^a-z0-9@_-]/gi, ""); const dir = path.join(PUB, "img", "maps"); fsys.mkdirSync(dir, { recursive: true });
  fsys.writeFileSync(path.join(dir, name + ".jpg"), req.body); res.json({ ok: true, bytes: req.body.length });
});
// Le jeu (client) est servi par le même serveur : les joueurs ouvrent juste l'adresse.
app.use(express.static(PUB, { maxAge: 0 }));

// Serveur maison : liaison directe avec les joueurs, sans le détour du tunnel (voir direct.js)
require("./direct").monte(app, { actif: () => !!selfLive && process.env.DIRECT !== "0", port: PORT, json: express.json({ limit: "24kb" }), adresse: q => String(q.headers["cf-connecting-ip"] || q.socket.remoteAddress || "") });

const httpServer = http.createServer(app);
const transport = new WebSocketTransport({ server: httpServer, pingInterval: 5000, pingMaxRetries: 3, maxPayload: 128 * 1024 }); // photos de profil (~50 Ko) : la limite par défaut (4 Ko) coupait la connexion
// Ping de la liste des serveurs : un écho WebSocket sur /__ping, le vrai chemin des messages du jeu. À travers un tunnel
// (serveurs maison), chaque requête HTTP coûte bien plus cher qu'un message WebSocket : la mesure HTTP était fausse.
{
  const echo = new transport.wss.constructor({ noServer: true, maxPayload: 64 });
  echo.on("connection", ws => { ws.on("message", (m, binary) => { try { ws.send(m, { binary }); } catch {} }); setTimeout(() => ws.terminate(), 15000); });
  const others = httpServer.listeners("upgrade"); httpServer.removeAllListeners("upgrade");
  httpServer.on("upgrade", (req, socket, head) => {
    if (/^[/]__ping([?]|$)/.test(req.url || "")) return echo.handleUpgrade(req, socket, head, ws => echo.emit("connection", ws, req));
    for (const l of others) l.call(httpServer, req, socket, head);
  });
}
const gameServer = new Server({ transport });
gameServer.define("social", SocialRoom);
if (require("../shared/minuit").OPEN) gameServer.define("minuit", require("./rooms/MinuitRoom").MinuitRoom);
gameServer.define("playground", PlaygroundRoom);
gameServer.define("piaule", require("./rooms/PiauleRoom").PiauleRoom); // la pièce à soi, et les visites des potes

// HOST=127.0.0.1 : n'écoute que sur ce PC (hébergement via tunnel : rien d'ouvert sur le réseau local)
require("./accounts").ready.then(() => gameServer.listen(PORT, process.env.HOST || undefined)).then(() => console.log(`Serveur prêt : http://localhost:${PORT}`));
process.on("SIGTERM", () => gameServer.gracefullyShutdown());
// Render gratuit : le serveur s'endort après 15 min sans visite. Il se rend visite lui-même toutes les 10 min et reste donc
// disponible 24 h/24 (≈ 744 h par mois, sous les 750 h gratuites d'un compte Render). KEEP_AWAKE=0 pour désactiver.
if (process.env.RENDER && process.env.RENDER_EXTERNAL_URL && process.env.KEEP_AWAKE !== "0") {
  setInterval(() => fetch(`${process.env.RENDER_EXTERNAL_URL}/health?keepalive=1`, { signal: AbortSignal.timeout(20e3) }).catch(() => {}), 10 * 60e3);
}
