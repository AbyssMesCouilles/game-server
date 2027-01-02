// La piaule : tout le monde entend la même chose au même instant. Chacun lit son propre exemplaire, calé sur l'heure du serveur.
import { audio } from "../audio.js";
import P from "../../../shared/piaule.js";
import { source, leger, rangeRecu, oublieFaits } from "./musiques.js";

export class Son {
  constructor(salle, chef, dit) {
    this.salle = salle; this.chef = chef; this.dit = dit; this.etat = null; this.decal = null; this.mieux = 1e9; this.sha = ""; this.recu = new Map(); this.progres = null; this.n = 0;
    const c = audio.ctx, el = this.el = new Audio(); el.preload = "auto"; el.crossOrigin = "anonymous"; if (c) { this.src = c.createMediaElementSource(el); this.gain = c.createGain(); this.gain.gain.value = 0; this.ana = c.createAnalyser(); this.ana.fftSize = 256; this.bac = new Uint8Array(this.ana.frequencyBinCount); this.src.connect(this.gain); this.gain.connect(audio.master); this.src.connect(this.ana); }
    salle.onMessage("heure", ([t, s]) => { const now = performance.now(), rtt = now - t; if (rtt < this.mieux + 2) { this.mieux = Math.min(this.mieux, rtt); this.decal = s + rtt / 2 - now; } });
    salle.onMessage("mus", e => this.recoit(e)); salle.onMessage("bout", b => this.bout(b)); salle.onMessage("veut", m => this.envoie(m)); salle.onMessage("son:non", m => { if (this.att?.sha === m.sha) { this.att = null; this.progres = null; this.dit(m.raison === "quota" ? "Trop de musique envoyée aujourd'hui : ce morceau ne passera pas." : "Ce morceau n'est plus disponible."); } });
    this.minuteurs = [setInterval(() => this.cale(), 1000), setInterval(() => { this.mieux += 4; this.demandeHeure(); }, 30000)]; for (let i = 0; i < 5; i++) setTimeout(() => this.demandeHeure(), i * 160);
  }
  demandeHeure() { if (!this.fini) this.salle.send("heure", performance.now()); }
  heure() { return this.decal === null ? null : performance.now() + this.decal; }
  /** Où en est le morceau, en secondes (null si on ne sait pas encore). */
  position() { const p = this.etat?.p; if (!p) return 0; if (p.pause !== null && p.pause !== undefined) return p.pause; const h = this.heure(); if (h === null) return 0; const s = (h - p.debut) / 1000; return this.etat.boucle === 1 && s > 0 ? s % p.dur : Math.min(s, p.dur); }
  get joue() { return !!this.etat?.p && (this.etat.p.pause === null || this.etat.p.pause === undefined); }
  recoit(e) { this.etat = e; if (this.gain) this.gain.gain.setTargetAtTime(Math.pow(e.vol / 100, 1.6), audio.ctx.currentTime, .06); this.charge(); this.cale(); this.surEtat?.(e); if (!this.chef && e.suivant && !e.suivant.sha.startsWith("jeu:")) this.avance(e.suivant.sha); }
  async charge() {
    const p = this.etat?.p; if (!p) { this.sha = ""; this.el.pause(); return; } if (p.sha === this.sha) return; const n = ++this.n, sha = this.sha = p.sha; this.el.pause(); let s = null; try { s = await source(sha); } catch (e) { console.warn("musique", e); }
    if (this.fini || n !== this.n) return; if (!s) { if (this.chef) return this.dit("Le fichier de ce morceau n'est plus sur ce PC."); return this.demande(sha); } this.pose(s);
  }
  pose(s) { const v = this.url; this.url = s.blob ? URL.createObjectURL(s.blob) : ""; this.el.src = s.url || this.url; if (v) URL.revokeObjectURL(v); this.progres = null; this.el.onloadedmetadata = () => this.cale(true); this.surEtat?.(this.etat); }
  /** Rattrape l'écart avec les autres : un saut s'il est grand, un souffle plus vite ou plus lent s'il est petit. */
  cale(net = false) {
    const el = this.el; if (this.fini || !this.etat?.p || !el.src || el.readyState < 1 || this.sha !== this.etat.p.sha) return; if (!this.joue) { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - this.position()) > .3) el.currentTime = Math.min(this.position(), Math.max(0, el.duration - .05)); return; } if (this.decal === null) return;
    const v = this.position(); if (v < 0) { clearTimeout(this.bientot); this.bientot = setTimeout(() => this.cale(true), Math.max(5, -v * 1000)); if (!el.paused) el.pause(); return; } if (v >= el.duration - .03 && this.etat.boucle !== 1) return;
    if (el.paused) { el.currentTime = v; el.play().catch(() => {}); return; } let e = v - el.currentTime; if (this.etat.boucle === 1 && Math.abs(e) > el.duration / 2) e -= Math.sign(e) * el.duration; if (Math.abs(e) > .22 || net && Math.abs(e) > .05) { el.currentTime = v; el.playbackRate = 1; } else el.playbackRate = Math.abs(e) > .025 ? 1 + Math.sign(e) * .012 : 1;
  }
  /** Force des basses, de 0 à 1, pour faire vibrer les enceintes. */
  basses() { if (!this.ana || !this.joue || this.el.paused) return 0; this.ana.getByteFrequencyData(this.bac); return (this.bac[1] + this.bac[2] + this.bac[3]) / 765; }

  // ---------- Visiteur : demander le fichier, bout par bout ----------
  avance(sha) { if (this.att || this.recu.has(sha)) return; source(sha).then(s => { if (!s && !this.att && !this.fini) this.demande(sha, true); }).catch(() => {}); }
  demande(sha, devant = false) { if (this.att?.sha === sha) return; this.att = { sha, B: [], n: 0, i: 0, t: performance.now(), devant }; this.progres = devant ? null : 0; this.redemande(); }
  redemande() { const a = this.att; clearTimeout(this.rel); if (!a || this.fini) return; while (a.B[a.i]) a.i++; a.fen = a.i + 4; this.salle.send("morceau?", { sha: a.sha, i: a.i, n: 4 }); this.rel = setTimeout(() => { if (this.att === a && ++a.essais < 12) this.redemande(); }, 4000); a.essais ??= 0; }
  bout(b) {
    b = b instanceof Uint8Array ? b : new Uint8Array(b); const l = b[0] << 8 | b[1]; let e; try { e = JSON.parse(new TextDecoder().decode(b.subarray(2, 2 + l))); } catch { return; } const a = this.att; if (!a || e.sha !== a.sha || a.B[e.i]) return; a.n = e.n; a.B[e.i] = b.slice(2 + l); a.essais = 0; const recu = a.B.reduce((s, x) => s + (x ? 1 : 0), 0); if (!a.devant) { this.progres = recu / a.n; this.surEtat?.(this.etat); }
    if (recu >= a.n) { clearTimeout(this.rel); this.att = null; this.progres = null; const blob = new Blob(a.B, { type: e.t || "audio/mpeg" }); rangeRecu(a.sha, blob).catch(() => {}); if (this.sha === a.sha) this.pose({ blob }); else this.recu.set(a.sha, 1); return; }
    while (a.B[a.i]) a.i++; if (a.i >= a.fen) { const att = Math.max(0, 420 - (performance.now() - (a.dem || 0))); a.dem = performance.now() + att; clearTimeout(this.rel); this.rel = setTimeout(() => this.redemande(), att); }
  }
  // ---------- Propriétaire : envoyer ce qu'un pote demande ----------
  async envoie({ a, sha, i, n }) {
    try { const b = await leger(sha); if (!b || this.fini) return this.salle.send("refuse", { a, sha }); const T = P.LIMITES.bout, N = Math.ceil(b.size / T); if (b.size > P.LIMITES.morceau) return this.salle.send("refuse", { a, sha });
      for (let k = i; k < Math.min(N, i + n); k++) { const d = new Uint8Array(await b.slice(k * T, (k + 1) * T).arrayBuffer()), h = new TextEncoder().encode(JSON.stringify({ a, sha, i: k, n: N, t: b.type })), m = new Uint8Array(2 + h.length + d.length); m[0] = h.length >> 8; m[1] = h.length & 255; m.set(h, 2); m.set(d, 2 + h.length); if (this.fini) return; this.salle.sendBytes("bout", m); } } catch (e) { console.warn("envoi", e); }
  }
  dispose() { this.fini = true; for (const m of this.minuteurs) clearInterval(m); clearTimeout(this.rel); clearTimeout(this.bientot); const el = this.el; el.onloadedmetadata = null; el.pause(); el.removeAttribute("src"); el.load(); if (this.url) URL.revokeObjectURL(this.url); this.src?.disconnect(); this.gain?.disconnect(); this.ana?.disconnect(); this.att = null; oublieFaits(); }
}
