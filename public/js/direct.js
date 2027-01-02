// Connexion directe à un serveur maison (WebRTC), voir src/direct.js. À importer AVANT colyseus.js : il garde la classe WebSocket
// trouvée à son chargement. Tant qu'aucune liaison directe n'existe, tout passe par la vraie classe WebSocket, sans différence.
const Vraie = globalThis.WebSocket, STUN = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }], MORCEAU = 48 * 1024;
const liaisons = new Map(), refus = new Map(), enCours = new Map(), cle = u => String(u || "").replace(/[/]+$/, "");

/** Un canal qui se présente comme un WebSocket. */
class Tuyau extends EventTarget {
  constructor(liaison, url, chemin) {
    super(); this.url = url; this.protocol = ""; this.extensions = ""; this.readyState = 0; this.binaryType = "blob"; this.onopen = this.onmessage = this.onclose = this.onerror = null; this.suite = [];
    const c = this.c = liaison.pc.createDataChannel(chemin, { ordered: true }); c.binaryType = "arraybuffer"; liaison.tuyaux.add(this); this.liaison = liaison;
    c.onmessage = e => this.recoit(new Uint8Array(e.data)); c.onclose = c.onerror = () => this.fini(1006); this.garde = setTimeout(() => this.fini(1006), 6000);
  }
  get bufferedAmount() { return this.c.readyState === "open" ? this.c.bufferedAmount : 0; }
  dit(type, plus) { const e = type === "message" ? new MessageEvent("message", plus) : type === "close" ? new CloseEvent("close", plus) : new Event(type); this["on" + type]?.(e); this.dispatchEvent(e); }
  recoit(o) {
    if (this.readyState > 1 || !o.length) return; const t = o[0], d = o.subarray(1);
    if (t === 3) { if (this.readyState === 0) { clearTimeout(this.garde); this.readyState = 1; this.dit("open"); } return; }
    if (t === 4) return this.fini(d.length > 1 ? d[0] << 8 | d[1] : 1006);
    if (t === 2) { this.suite.push(d); return; }
    let x = d; if (this.suite.length) { const L = [...this.suite, d]; this.suite = []; x = new Uint8Array(L.reduce((n, y) => n + y.length, 0)); let i = 0; for (const y of L) { x.set(y, i); i += y.length; } }
    this.dit("message", { data: t === 0 ? new TextDecoder().decode(x) : this.binaryType === "arraybuffer" ? x.slice().buffer : new Blob([x]) });
  }
  send(m) {
    if (this.readyState === 0) throw new DOMException("Connexion pas encore ouverte", "InvalidStateError"); if (this.readyState !== 1) return;
    const texte = typeof m === "string", d = texte ? new TextEncoder().encode(m) : ArrayBuffer.isView(m) ? new Uint8Array(m.buffer, m.byteOffset, m.byteLength) : new Uint8Array(m); let i = 0;
    const part = (type, a, b) => { const o = new Uint8Array(b - a + 1); o[0] = type; o.set(d.subarray(a, b), 1); this.c.send(o); };
    try { for (; d.length - i > MORCEAU; i += MORCEAU) part(2, i, i + MORCEAU); part(texte ? 0 : 1, i, d.length); } catch { this.fini(1006); }
  }
  close(code = 1000) { if (this.readyState > 1) return; this.readyState = 2; try { this.c.send(new Uint8Array([4, code >> 8, code & 255])); } catch {} setTimeout(() => this.fini(code), 30); }
  fini(code) { if (this.readyState === 3) return; clearTimeout(this.garde); this.readyState = 3; this.liaison.tuyaux.delete(this); this.c.onclose = this.c.onerror = this.c.onmessage = null; setTimeout(() => { try { this.c.close(); } catch {} }, 200); if (code === 1006) this.dit("error"); this.dit("close", { code, reason: "", wasClean: code !== 1006 }); }
}
function coupe(base, minutes = 10) {
  const L = liaisons.get(base); if (minutes) refus.set(base, Date.now() + minutes * 60e3); if (!L) return; liaisons.delete(base);
  for (const t of [...L.tuyaux]) t.fini(1006); try { L.pc.close(); } catch {}
}
if (Vraie) globalThis.WebSocket = new Proxy(Vraie, { construct(C, args) {
  const url = String(args[0]); for (const [base, L] of liaisons) if (url.startsWith(base + "/") && L.pc.connectionState === "connected") return new Tuyau(L, url, url.slice(base.length));
  return new C(...args);
} });
const attend = (ms, f) => new Promise((ok, non) => { const t = setTimeout(() => non(new Error("trop long")), ms); f(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); non(e); }); });
async function ouvre(base, jeton) {
  const pc = new RTCPeerConnection({ iceServers: STUN }), L = { pc, tuyaux: new Set() };
  try {
    pc.createDataChannel("base"); await pc.setLocalDescription(await pc.createOffer());
    await attend(1200, ok => { if (pc.iceGatheringState === "complete") return ok(); pc.onicegatheringstatechange = () => pc.iceGatheringState === "complete" && ok(); }).catch(() => {});
    const r = await fetch(base.replace(/^ws/, "http") + "/direct", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sdp: pc.localDescription.sdp, token: jeton }), signal: AbortSignal.timeout(4000) }), j = await r.json();
    if (!j.ok) throw new Error("refusé"); await pc.setRemoteDescription({ type: "answer", sdp: j.sdp });
    await attend(5000, (ok, non) => { const voir = () => pc.connectionState === "connected" ? ok() : /failed|closed/.test(pc.connectionState) && non(new Error("impossible")); pc.onconnectionstatechange = voir; voir(); });
  } catch (e) { try { pc.close(); } catch {} throw e; }
  let doute = 0; pc.onconnectionstatechange = () => { clearTimeout(doute); if (/failed|closed/.test(pc.connectionState)) coupe(base); else if (pc.connectionState === "disconnected") doute = setTimeout(() => pc.connectionState !== "connected" && coupe(base), 4000); };
  liaisons.set(base, L); return true;
}
export const direct = {
  /** Tente la liaison directe vers ce serveur maison. Vrai si elle est prête. Un échec n'est pas retenté avant dix minutes. */
  tente(url, jeton) {
    const base = cle(url); if (liaisons.has(base)) return Promise.resolve(true); if (!jeton || typeof RTCPeerConnection === "undefined" || (refus.get(base) || 0) > Date.now()) return Promise.resolve(false);
    let p = enCours.get(base); if (!p) enCours.set(base, p = ouvre(base, jeton).catch(() => { refus.set(base, Date.now() + 10 * 60e3); return false; }).finally(() => enCours.delete(base))); return p;
  },
  enCours: () => enCours.size > 0,
  relie: url => liaisons.has(cle(url)),
  coupe: (url, minutes) => coupe(cle(url), minutes),
  /** Vraie mesure par le tunnel, même quand le direct est ouvert. */
  Tunnel: Vraie,
};
globalThis.addEventListener?.("pagehide", () => { for (const b of [...liaisons.keys()]) coupe(b, 0); });
