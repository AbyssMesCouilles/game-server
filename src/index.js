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

app.get("/health", (_req, res) => res.send("ok"));
// Version du jeu (le lanceur PC l'affiche et sait ainsi qu'une mise à jour a eu lieu)
const fsys = require("fs");
const VERSION = (process.env.RENDER_GIT_COMMIT || "").slice(0, 7) || (() => { try { return fsys.statSync(path.join(ROOT, "public/build/app.js")).mtime.toISOString().slice(0, 16); } catch { return "dev"; } })();
app.get("/version", (_req, res) => { res.set("Access-Control-Allow-Origin", "*"); res.json({ version: VERSION }); });
app.get("/maps", (_req, res) => res.json(require("./maps").list()));
app.get("/stats", async (_req, res) => {
  const rooms = await matchMaker.query({});
  const count = name => rooms.filter(r => r.name === name).reduce((n, r) => n + r.clients, 0);
  res.json({ online: count("social"), playgrounds: rooms.filter(r => r.name === "playground").length, inPlayground: count("playground") });
});

// Le jeu (client) est servi par le même serveur : les joueurs ouvrent juste l'adresse.
app.use(express.static(path.join(ROOT, "public"), { maxAge: 0 }));

const gameServer = new Server({
  transport: new WebSocketTransport({ server: http.createServer(app), pingInterval: 5000, pingMaxRetries: 3 }),
});
gameServer.define("social", SocialRoom);
gameServer.define("playground", PlaygroundRoom);

require("./accounts").ready.then(() => gameServer.listen(PORT)).then(() => console.log(`Serveur prêt : http://localhost:${PORT}`));
process.on("SIGTERM", () => gameServer.gracefullyShutdown());
