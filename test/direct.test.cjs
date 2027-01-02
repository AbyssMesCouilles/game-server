// Liaison directe des serveurs maison (src/direct.js) : vraie liaison WebRTC sur ce PC, reliée à un vrai serveur WebSocket.
const test = require("node:test"), assert = require("node:assert/strict"), http = require("http"), express = require("express"), WS = require(require.resolve("ws", { paths: [require.resolve("@colyseus/ws-transport")] })), D = require("../src/direct");
let L = null; try { L = require("node-datachannel"); } catch {}
const attend = (f, ms = 8000, ici = new Error("trop long")) => new Promise((ok, non) => { const t = setTimeout(() => non(ici), ms); f(v => { clearTimeout(t); ok(v); }); });
const trames = m => m[0] === 0 ? m.subarray(1).toString() : m;

test("seuls les chemins du jeu passent par la liaison directe", () => {
  for (const c of ["/__ping", "/abcDEF_12/x-Y9?sessionId=abc&_authToken=", "/p/r?reconnectionToken=a_b-c"]) assert(D.CHEMIN.test(c), c);
  for (const c of ["", "/", "/../x", "/host/register/x", "//evil.fr/x", "/a/b?x=http://y", "/servers"]) assert(!D.CHEMIN.test(c), c);
});
test("présentation, échange, gros messages, fermeture ; tout est rendu à la fin", { skip: !L }, async () => {
  let ouvert = false, connus = true; const app = express(), srv = http.createServer(app), wss = new WS.Server({ server: srv }), vus = [];
  wss.on("connection", (ws, q) => { vus.push(q.url); ws.on("message", (m, b) => b && m[0] === 7 ? ws.close(4001) : ws.send(m, { binary: b })); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const port = srv.address().port, url = `http://127.0.0.1:${port}/direct`;
  D.monte(app, { actif: () => ouvert, port, json: express.json({ limit: "24kb" }), qui: () => connus, adresse: () => "1" });
  const pc = new L.PeerConnection("joueur", { iceServers: [] }); let base;
  const sdp = await attend(ok => { pc.onGatheringStateChange(s => s === "complete" && ok(pc.localDescription().sdp)); base = pc.createDataChannel("base"); });
  const poste = corps => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  assert.equal((await poste({ sdp })).status, 404); ouvert = true; connus = false; assert.equal((await poste({ sdp })).status, 403); connus = true; assert.equal((await poste({ sdp: "x" })).status, 400);
  const j = await (await poste({ sdp })).json(); assert(j.ok); pc.setRemoteDescription(j.sdp, "answer"); await attend(ok => base.onOpen(ok));
  const canal = async chemin => { const c = pc.createDataChannel(chemin), file = [], prets = []; c.onMessage(m => prets.length ? prets.shift()(m) : file.push(m)); return { c, lit: () => file.length ? Promise.resolve(file.shift()) : attend(ok => prets.push(ok)) }; };
  const a = await canal("/salle/partie?sessionId=1"); assert.equal((await a.lit())[0], 3); assert.deepEqual(vus, ["/salle/partie?sessionId=1"]);
  a.c.sendMessageBinary(Buffer.from("\0bonjour")); assert.equal(trames(await a.lit()), "bonjour");
  // 120 Ko : découpé dans les deux sens, rendu intact
  const gros = Buffer.alloc(120000, 0).map((_, i) => i * 7 % 251); gros[0] = 1; for (let i = 0; i < gros.length; i += 48000) a.c.sendMessageBinary(Buffer.concat([Buffer.from([i + 48000 < gros.length ? 2 : 1]), gros.subarray(i, i + 48000)]));
  const recu = []; for (;;) { const m = await a.lit(); recu.push(m.subarray(1)); if (m[0] === 1) break; } assert(Buffer.concat(recu).equals(Buffer.from(gros)));
  a.c.sendMessageBinary(Buffer.from([1, 7])); const fin = await a.lit(); assert.deepEqual([...fin], [4, 4001 >> 8, 4001 & 255]);
  const interdit = pc.createDataChannel("/servers"); await attend(ok => interdit.onClosed(ok)); assert.equal(vus.length, 1);
  const b = await canal("/salle/autre"); await b.lit(); assert.equal(wss.clients.size, 1); pc.close(); await attend(ok => { const t = setInterval(() => { if (!wss.clients.size && !D.actifs()) { clearInterval(t); ok(); } }, 50); });
  srv.close(); wss.close(); setTimeout(() => L.cleanup(), 50);
});
