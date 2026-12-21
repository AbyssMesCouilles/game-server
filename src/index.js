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

app.get("/health", (_req, res) => { res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" }); res.send("ok"); }); // aussi le « ping » du choix de serveur
// Liste des serveurs de jeu (Paramètres > Serveur) : ceux du jeu + ceux annoncés par GAME_SERVERS (JSON, même format)
app.get("/servers", (_req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  const list = [...require("../shared/servers.json").list];
  try { for (const s of JSON.parse(process.env.GAME_SERVERS || "[]")) if (s && /^wss?:\/\/\S{3,200}$/.test(s.url) && !list.some(x => x.url === s.url)) list.push({ id: String(s.id || s.url), name: String(s.name || "Serveur"), city: String(s.city || ""), flag: String(s.flag || "🌐"), url: s.url }); } catch {}
  res.json({ self: process.env.SERVER_ID || "", list });
});
// Version du jeu (le lanceur PC l'affiche et sait ainsi qu'une mise à jour a eu lieu)
const fsys = require("fs");
const VERSION = (process.env.RENDER_GIT_COMMIT || "").slice(0, 7) || (() => { try { return fsys.statSync(path.join(ROOT, "public/build/app.js")).mtime.toISOString().slice(0, 16); } catch { return "dev"; } })();
app.get("/version", (_req, res) => { res.set("Access-Control-Allow-Origin", "*"); res.json({ version: VERSION }); });
app.get("/config", (_req, res) => res.json({ spotify: process.env.SPOTIFY_CLIENT_ID || "" })); // intégration Spotify si l'identifiant d'appli est défini
app.get("/maps", (_req, res) => res.json(require("./maps").list()));
app.get("/stats", async (_req, res) => {
  const rooms = await matchMaker.query({});
  const count = name => rooms.filter(r => r.name === name).reduce((n, r) => n + r.clients, 0);
  // charge serveur : durée moyenne / max des ticks et retard max de la boucle depuis la dernière lecture
  const perf = [...require("./registry").rooms.values()].filter(r => r.perf).map(r => { const P = r.perf, o = { map: r.M?.id, players: r.clients.length, tickAvg: +(P.sum / Math.max(1, P.n)).toFixed(2), tickMax: +P.max.toFixed(2), loopLagMax: P.lagMax }; Object.assign(P, { n: 0, sum: 0, max: 0, lagMax: 0 }); return o; });
  res.json({ online: count("social"), playgrounds: rooms.filter(r => r.name === "playground").length, inPlayground: count("playground"), perf });
});

// Partager une seule compression asynchrone par fichier et format. Même à
// froid, l'arrivée de joueurs ne doit pas bloquer la simulation des parties.
const zlib = require("zlib"), PUB = path.join(ROOT, "public"), cache = new Map();
const { promisify } = require("util");
const gzip = promisify(zlib.gzip), brotli = promisify(zlib.brotliCompress);
const TYPES = { ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml" };
function compressed(file, st, enc) {
  const key = file + "|" + enc;
  const entry = cache.get(key);
  if (entry?.mtime === st.mtimeMs) return entry.bytes;
  const bytes = fsys.promises.readFile(file).then(raw => enc === "br"
    ? brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
    : gzip(raw, { level: 5 }));
  cache.set(key, { mtime: st.mtimeMs, bytes });
  bytes.catch(() => { if (cache.get(key)?.bytes === bytes) cache.delete(key); });
  return bytes;
}
app.use(async (req, res, next) => {
  if (req.method !== "GET") return next();
  const enc = req.acceptsEncodings("br", "gzip");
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

const gameServer = new Server({
  transport: new WebSocketTransport({ server: http.createServer(app), pingInterval: 5000, pingMaxRetries: 3, maxPayload: 128 * 1024 }), // photos de profil (~50 Ko) : la limite par défaut (4 Ko) coupait la connexion
});
gameServer.define("social", SocialRoom);
gameServer.define("playground", PlaygroundRoom);

require("./accounts").ready.then(() => gameServer.listen(PORT)).then(() => console.log(`Serveur prêt : http://localhost:${PORT}`));
process.on("SIGTERM", () => gameServer.gracefullyShutdown());
