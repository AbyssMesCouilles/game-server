const http = require("http");
const express = require("express");
const { Server, matchMaker } = require("colyseus");
const { WebSocketTransport } = require("@colyseus/ws-transport");
const { GameRoom } = require("./rooms/GameRoom");

const PORT = Number(process.env.PORT) || 2567;
const app = express();
app.get("/health", (_req, res) => res.send("ok"));
app.get("/stats", async (_req, res) => {
  const rooms = await matchMaker.query({ name: "game" });
  res.json({ rooms: rooms.length, players: rooms.reduce((n, r) => n + r.clients, 0) });
});

const gameServer = new Server({
  transport: new WebSocketTransport({ server: http.createServer(app), pingInterval: 5000, pingMaxRetries: 3 }),
});

// Matchmaking public : remplit les salons existants avant d'en créer un nouveau
gameServer.define("game", GameRoom);
// Salons privés : rejoints uniquement par code (roomId)
gameServer.define("private", GameRoom).filterBy(["code"]);

gameServer.listen(PORT).then(() => console.log(`Serveur prêt sur le port ${PORT}`));
process.on("SIGTERM", () => gameServer.gracefullyShutdown());
