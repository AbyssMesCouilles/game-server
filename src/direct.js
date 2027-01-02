// Connexion directe aux serveurs maison (WebRTC) : le PC du joueur et celui de l'hôte se parlent sans faire le détour par le tunnel.
//  - le tunnel reste l'entrée du serveur : il sert à se présenter (POST /direct), puis de secours si le direct échoue ou se coupe ;
//  - chaque canal remplace UNE connexion WebSocket du jeu : il est relié ici, sur ce PC, au même serveur, qui ne voit aucune différence ;
//  - aucun port n'est ouvert sur la box : les deux côtés s'appellent en même temps.
// Les deux joueurs apprennent l'adresse IP l'un de l'autre : réservé aux comptes qui ont déjà joué ici, et l'hôte peut le couper
// (« "direct": false » dans host.json).
// Trames : 1er octet = 0 texte, 1 binaire, 2 morceau (la suite arrive), 3 ouvert, 4 fermé (code sur 2 octets).
const WS = require(require.resolve("ws", { paths: [require.resolve("@colyseus/ws-transport")] })); // la version du serveur de jeu (8), pas la 7 installée à la racine
const STUN = ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"];
const CHEMIN = /^[/](__ping|[\w-]{1,40}[/][\w-]{1,40})([?][\w%=&.-]{0,400})?$/, MORCEAU = 48 * 1024, PLEIN = 256 * 1024, MAX = 32;
const pairs = new Set(), essais = new Map();
let lib; // chargée au premier joueur seulement ; absente ou incompatible : le tunnel continue de servir tout le monde
const charge = () => { if (lib === undefined) { try { lib = require("node-datachannel"); } catch (e) { lib = null; console.log("Connexion directe indisponible : " + String(e.message).split("\n")[0]); } } return lib; };

/** Relie un canal à une connexion WebSocket locale. */
function relie(dc, port, canaux) {
  const chemin = dc.getLabel(); if (chemin === "base") return;
  if (!CHEMIN.test(chemin) || canaux.size > 12) { dc.close(); return; }
  const ws = new WS(`ws://127.0.0.1:${port}${chemin}`, { perMessageDeflate: false, maxPayload: 8 * 1024 * 1024 }); let fini = false, suite = [], taille = 0, pause = false;
  const fin = (code = 1006) => { if (fini) return; fini = true; canaux.delete(fin); try { if (dc.isOpen()) dc.sendMessageBinary(Buffer.from([4, code >> 8, code & 255])); } catch {} try { ws.terminate(); } catch {} setTimeout(() => { try { dc.close(); } catch {} }, 400); };
  canaux.add(fin);
  const envoie = b => { try { return dc.sendMessageBinary(b); } catch { fin(); return false; } };
  ws.on("open", () => envoie(Buffer.from([3])));
  ws.on("message", (m, binaire) => {
    if (fini) return; const d = Buffer.isBuffer(m) ? m : Buffer.from(m); let i = 0;
    for (; d.length - i > MORCEAU; i += MORCEAU) envoie(Buffer.concat([Buffer.from([2]), d.subarray(i, i + MORCEAU)]));
    envoie(Buffer.concat([Buffer.from([binaire ? 1 : 0]), d.subarray(i)]));
    // la ligne du joueur ne suit plus : on cesse de lire, le serveur voit sa file monter et allège comme pour une connexion normale
    if (!pause && dc.bufferedAmount() > PLEIN) { pause = true; ws.pause(); }
  });
  ws.on("close", code => fin(code)); ws.on("error", () => fin());
  dc.setBufferedAmountLowThreshold(PLEIN / 4); dc.onBufferedAmountLow(() => { if (pause && !fini) { pause = false; ws.resume(); } });
  dc.onMessage(m => {
    if (fini || typeof m === "string" || !m.length) return; const t = m[0], d = m.subarray(1);
    if (t === 4) { fini = true; canaux.delete(fin); try { ws.close(d.length > 1 && (d[0] << 8 | d[1]) >= 3000 ? d[0] << 8 | d[1] : 1000); } catch {} setTimeout(() => { try { ws.terminate(); dc.close(); } catch {} }, 1500); return; }
    if (t > 2) return; taille += d.length; if (taille > 256 * 1024) return fin(1009);
    if (t === 2) { suite.push(Buffer.from(d)); return; }
    const x = suite.length ? Buffer.concat([...suite, d]) : d; suite = []; taille = 0; if (ws.readyState === 1) ws.send(x, { binary: t === 1 });
  });
  dc.onClosed(() => fin()); dc.onError(() => fin());
}
/** Réponse à la présentation d'un joueur : rend notre description, chemins compris. */
function accueille(sdp, port) {
  const L = charge(); if (!L) return Promise.reject(new Error("indisponible"));
  return new Promise((ok, non) => {
    const pc = new L.PeerConnection("maison", { iceServers: STUN, maxMessageSize: 256 * 1024 }), canaux = new Set(); let fini = false, dit = false, garde = null;
    const fin = () => { if (fini) return; fini = true; clearTimeout(garde); clearTimeout(vite); pairs.delete(fin); for (const f of [...canaux]) f(); setTimeout(() => { try { pc.close(); } catch {} }, 500); non(new Error("fermé")); };
    const repond = () => { if (dit || fini) return; const d = pc.localDescription(); if (!d?.sdp) return; dit = true; ok(d.sdp); }, vite = setTimeout(repond, 1500);
    pairs.add(fin); garde = setTimeout(fin, 15000); // jamais relié : rien ne reste
    pc.onGatheringStateChange(s => { if (s === "complete") repond(); });
    pc.onStateChange(s => { if (s === "connected") clearTimeout(garde); else if (s === "failed" || s === "closed") fin(); else if (s === "disconnected") { clearTimeout(garde); garde = setTimeout(fin, 8000); } });
    pc.onDataChannel(dc => { try { relie(dc, port, canaux); } catch { try { dc.close(); } catch {} } });
    try { pc.setRemoteDescription(sdp, "offer"); } catch (e) { fin(); non(e); }
  });
}
const connu = jeton => { const A = require("./accounts"), a = typeof jeton === "string" && jeton.length >= 16 ? A.byToken.get(jeton) : null; return !!a && (a.stats?.games || 0) > 0; };
/** Branche POST /direct. actif() : vrai seulement pour un serveur maison annoncé. */
function monte(app, { actif, port, json, qui = connu, adresse }) {
  app.options("/direct", (_q, r) => r.set({ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }).end());
  app.post("/direct", json, async (q, r) => {
    r.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
    if (!actif()) return r.status(404).json({ ok: false });
    const { sdp, token } = q.body || {}, t = Date.now(), ip = adresse(q), e = (essais.get(ip) || []).filter(x => t - x < 60e3);
    if (essais.size > 500) essais.clear(); if (e.length >= 10 || pairs.size >= MAX) return r.status(429).json({ ok: false }); e.push(t); essais.set(ip, e);
    if (typeof sdp !== "string" || sdp.length > 20000 || !/^v=0/.test(sdp)) return r.status(400).json({ ok: false });
    if (!qui(token)) return r.status(403).json({ ok: false });
    try { r.json({ ok: true, sdp: await accueille(sdp, port) }); } catch { r.status(503).json({ ok: false }); }
  });
}
const ferme = () => { for (const f of [...pairs]) f(); };
module.exports = { monte, ferme, CHEMIN, actifs: () => pairs.size };
