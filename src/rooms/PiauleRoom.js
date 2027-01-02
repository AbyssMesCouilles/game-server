// La piaule d'un joueur, ouverte tant que son propriétaire y est. Lui seul décore et choisit la musique ; ses potes du groupe visitent.
// Aucun état Colyseus : des petits messages. Les fichiers de musique ne font que passer (jamais gardés ici).
const { Room } = require("colyseus");
const accounts = require("../accounts"), progression = require("../progression"), P = require("../../shared/piaule"), EMOTES = new Set((progression.PROG.emotes || []).map(e => e.id));
const sessions = new Map(); // id de salle → salle
const parHote = new Map();  // id du compte → salle
const sortie = { jour: "", octets: 0 }, PAR_JOUR = 150 * 1024 * 1024; // musique envoyée aux visiteurs, tous joueurs compris : l'hébergement gratuit a un quota
const fini = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
const texte = (s, n) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").slice(0, n);
const SHA = /^(?:[a-f0-9]{64}|jeu:[a-z]{2,12})$/;
/** Fiche d'un morceau envoyée par le propriétaire. */
function piste(m) {
  if (!m || typeof m !== "object" || !SHA.test(m.sha) || !fini(m.dur, 1, P.LIMITES.duree)) return null;
  const cov = typeof m.cov === "string" && m.cov.length < 24000 && /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(m.cov) ? m.cov : "";
  return { sha: m.sha, titre: texte(m.titre, 80) || "Sans titre", artiste: texte(m.artiste, 60), dur: Math.round(m.dur * 1000) / 1000, poids: Number.isInteger(m.poids) && m.poids > 0 ? m.poids : 0, cov };
}

class PiauleRoom extends Room {
  onCreate(options = {}) {
    const acc = accounts.byToken.get(options.token); if (!acc) throw new Error("Compte inconnu.");
    progression.ensure(acc); this.maxClients = P.LIMITES.gens + 1; this.setPrivate(true); this.setPatchRate(null); this.setSimulationInterval(() => {}, 50); // sans elle, l'horloge de la salle ne tourne pas : ni morceau suivant, ni sauvegarde
    this.avant = acc.piaule?.avant ? P.relit(acc.piaule.avant) : null; // la pièce d'avant un décor tout fait : on peut toujours y revenir
    this.hote = acc; this.invites = new Set(); this.gens = new Map(); this.freins = new Map(); this.p = P.relit(acc.piaule); this.o = new Map(); this.seq = 0; for (const o of this.p.o) this.o.set(++this.seq, o);
    this.mus = null; this.suivant = null; this.regles = { vol: 60, boucle: 2, alea: 0 }; this.veut = new Map();
    parHote.get(acc.id)?.ferme("Ta piaule est ouverte ailleurs."); parHote.set(acc.id, this); sessions.set(this.roomId, this);
    const sur = (k, ms, f, chef = true) => this.onMessage(k, (c, m) => { const g = this.gens.get(c.sessionId); if (!g || chef && !g.chef || ms && !this.frein(c, k, ms)) return; f(c, m, g); });
    this.onMessage("heure", (c, t) => { if (Number.isFinite(t)) c.send("heure", [t, Date.now()]); });
    sur("pos", 30, (c, m, g) => { if (!Array.isArray(m) || m.length !== 5 || !m.slice(0, 4).every(v => fini(v, -50, 50)) || !Number.isInteger(m[4]) || m[4] < 0 || m[4] > 5) return; g.pos = m.map((v, i) => i < 4 ? Math.round(v * 1000) / 1000 : v); this.broadcast("pos", [c.sessionId, ...g.pos], { except: c }); }, false);
    sur("emote", 300, (c, id) => { if (!EMOTES.has(id) || !progression.canEmote(c.userData.acc, id)) return; this.broadcast("emote", [c.sessionId, id], { except: c }); }, false);
    // ---- décoration ----
    sur("pose", 0, (c, m) => { const o = P.objet(m?.o, P.TAILLES[this.p.t]), k = m?.k; if (!o || !P.possede(this.hote, o[0]) || !this.rafale()) return c.send("refus", { n: m?.n, k }); let id = Number.isInteger(k) && this.o.has(k) ? k : 0; if (!id) { if (this.o.size >= P.LIMITES.objets) return c.send("refus", { n: m?.n, raison: `Ta piaule est pleine : ${P.LIMITES.objets} objets au plus.` }); id = ++this.seq; } this.o.set(id, o); this.broadcast("pose", { k: id, o }, { except: c }); c.send("pose", { k: id, o, n: m.n }); this.garde(); });
    sur("ote", 0, (c, L) => { if (!Array.isArray(L) || L.length > P.LIMITES.objets) return; const ok = L.filter(k => this.o.delete(k)); if (ok.length) { this.broadcast("ote", ok, { except: c }); this.garde(); } });
    sur("peint", 40, (c, m) => { const ou = m?.ou, r = P.revetement(m?.r, ou === "s" ? "s" : ou === "p" ? "p" : "m"); if (!r || !P.aRevetement(this.hote, r[0])) return; if (ou === "s" || ou === "p") this.p[ou] = r; else if (ou === "m") for (const i of Array.isArray(m.i) ? m.i.slice(0, 4) : []) { if (Number.isInteger(i) && i >= 0 && i < 4) this.p.m[i] = r; } else return; this.broadcast("peint", { m: this.p.m, s: this.p.s, p: this.p.p }); this.garde(); });
    sur("taille", 800, (c, t) => { if (!Number.isInteger(t) || !P.aTaille(this.hote, t) || t === this.p.t) return; this.p.t = t; const T = P.TAILLES[t]; for (const [k, o] of this.o) { const W = T.w * 50, D = T.d * 50, q = [o[0], Math.round(Math.max(-W, Math.min(W, o[1]))), Math.min(o[2], Math.round(T.h * 100)), Math.round(Math.max(-D, Math.min(D, o[3]))), ...o.slice(4)]; this.o.set(k, q); } this.broadcast("tout", this.etat()); this.garde(); });
    sur("decor", 900, (c, id) => this.decor(c, id));
    sur("amb", 100, (c, a) => { if (!Number.isInteger(a) || !P.AMBIANCES[a]) return; this.p.a = a; this.broadcast("amb", a); this.garde(); });
    sur("ferme", 300, (c, v) => { this.p.ferme = v ? 1 : 0; this.garde(); });
    sur("achat", 250, (c, id) => this.achat(c, id));
    sur("dehors", 500, (c, sid) => { const q = this.clients.find(x => x.sessionId === sid); if (q && q !== c) { this.invites.delete(q.userData.acc.id); q.send("fin", "Tu as été raccompagné à la porte."); q.leave(4000); } });
    // ---- musique ----
    sur("mus", 60, (c, m) => this.musique(c, m)); sur("morceau?", 400, (c, m, g) => this.demande(c, m), false); this.onMessage("bout", (c, b) => { if (this.gens.get(c.sessionId)?.chef) this.passe(b); });
    sur("refuse", 0, (c, m) => { this.clients.find(x => x.sessionId === m?.a)?.send("son:non", { sha: m.sha, raison: "indisponible" }); });
  }
  /** Annuler un grand ménage repose 400 objets d'un coup : permis, mais pas sans fin. */
  rafale() { const t = Date.now(); if (t - (this.rafT || 0) > 10000) { this.rafT = t; this.rafN = 0; } return ++this.rafN <= 1200; }
  frein(c, k, ms) { const id = c.sessionId + k, t = Date.now(); if (t - (this.freins.get(id) || 0) < ms) return false; this.freins.set(id, t); return true; }
  onAuth(client, options = {}) {
    const acc = accounts.byToken.get(options.token); if (!acc) throw new Error("Compte inconnu."); if (acc.id !== this.hote.id && !this.invites.has(acc.id)) throw new Error("Tu n'es pas invité dans cette piaule."); return acc;
  }
  onJoin(c, options, acc) {
    c.userData = { acc }; const chef = acc.id === this.hote.id; for (const [sid, g] of this.gens) if (g.id === acc.id) { const v = this.clients.find(x => x.sessionId === sid); this.part(sid); v?.leave(4001); }
    if (this.gens.size >= P.LIMITES.gens) throw new Error("La piaule est pleine."); const T = P.TAILLES[this.p.t], g = { id: acc.id, nom: acc.name, skin: acc.skin || "default", bag: acc.bag || "none", coat: acc.coat || "none", chef, pos: [0, 0, Math.max(.4, T.d / 2 - 2.6), Math.PI, 0] }; this.gens.set(c.sessionId, g);
    c.send("bonjour", { moi: c.sessionId, hote: this.hote.name, chef, ...this.etat(), gens: [...this.gens].map(([sid, g]) => ({ sid, ...g })), mus: this.sonEtat(), deco: chef ? acc.unlocked.deco : null, coins: chef ? acc.coins || 0 : 0, invites: this.p.ferme ? 0 : 1 });
    this.broadcast("entre", { sid: c.sessionId, ...g }, { except: c });
  }
  etat() { return { avant: this.avant ? 1 : 0, t: this.p.t, m: this.p.m, s: this.p.s, p: this.p.p, a: this.p.a, o: [...this.o].map(([k, o]) => [k, ...o]) }; }
  part(sid) { if (!this.gens.delete(sid)) return; for (const k of this.freins.keys()) if (k.startsWith(sid)) this.freins.delete(k); this.veut.delete(sid); this.broadcast("sort", sid); }
  onLeave(c) {
    const g = this.gens.get(c.sessionId);
    this.part(c.sessionId); if (g?.chef && !this.finie && ![...this.gens.values()].some(x => x.chef)) this.ferme(`${this.hote.name} a fermé sa piaule.`);
  }
  ferme(raison) { if (this.finie) return; this.finie = true; this.broadcast("fin", raison); this.clock.setTimeout(() => this.disconnect().catch(() => {}), 150); }
  onDispose() { this.ecrit(); this.fin?.clear(); sessions.delete(this.roomId); if (parHote.get(this.hote.id) === this) parHote.delete(this.hote.id); }

  // ---------- Compte : la pièce est rangée une seconde après le dernier changement, la copie du joueur trois secondes après ----------
  garde() { this.change = true; this.rang?.clear(); this.rang = this.clock.setTimeout(() => this.ecrit(), 1000); this.copie(); }
  ecrit() { if (!this.change) return; this.change = false; this.hote.piaule = { v: 1, t: this.p.t, m: this.p.m, s: this.p.s, p: this.p.p, a: this.p.a, ferme: this.p.ferme ? 1 : 0, o: [...this.o.values()], ...(this.avant ? { avant: this.avant } : {}) }; accounts.save(this.hote); }
  copie() { this.cop?.clear(); this.cop = this.clock.setTimeout(() => { this.ecrit(); const c = this.clients.find(x => this.gens.get(x.sessionId)?.chef); c?.send("backup", accounts.backupOf(this.hote)); }, 3000); }
  /** Décor tout fait, ou « avant » : la pièce actuelle est rangée de côté, jamais perdue. */
  decor(c, id) {
    const acc = this.hote, moi = { ...P.relit({ ...this.p, o: [...this.o.values()] }) }; let n;
    if (id === "avant") { if (!this.avant) return; n = this.avant; if (!P.aTaille(acc, n.t)) n.t = this.p.t; }
    else {
      const d = P.decorPour(acc, id, this.p.t); if (!d) return; if ((acc.coins || 0) < d.prix) return c.send("achat", { ok: 0, id: "d:" + id, coins: acc.coins || 0, t: `Il te manque ${d.prix - (acc.coins || 0)} pièces.` });
      if (d.manque.length) { acc.coins -= d.prix; for (const i of d.manque) { acc.unlocked.deco.push(i); c.send("achat", { ok: 1, id: i, coins: acc.coins, t: "" }); } const news = progression.record(acc, "buy"); if (news?.length) c.send("unlock", { news }); }
      n = P.relit({ t: this.p.t, m: [d.D.m, d.D.m, d.D.m, d.D.m], s: d.D.s, p: d.D.p, a: d.D.a, o: d.o });
    }
    this.avant = moi; for (const k of ["t", "m", "s", "p", "a"]) this.p[k] = n[k]; this.o.clear(); for (const o of n.o) this.o.set(++this.seq, o); this.broadcast("tout", this.etat()); this.garde();
  }
  achat(c, id) {
    const acc = this.hote, prix = P.prixDe(id), dit = (ok, t) => c.send("achat", { ok, id, coins: acc.coins || 0, t }); if (prix === null) return dit(0, "Cet article n'existe pas.");
    if (!prix || acc.unlocked.deco.includes(id)) return dit(1, ""); if ((acc.coins || 0) < prix) return dit(0, `Il te manque ${prix - (acc.coins || 0)} pièces.`);
    acc.coins -= prix; acc.unlocked.deco.push(id); accounts.save(acc); const news = progression.record(acc, "buy"); dit(1, ""); if (news?.length) c.send("unlock", { news }); this.copie();
  }

  // ---------- Musique : un état daté à l'heure du serveur ; chacun lit son propre exemplaire ----------
  sonEtat() { return { ...this.regles, p: this.mus && { ...this.mus.p, debut: this.mus.debut, pause: this.mus.pause }, suivant: this.suivant && { sha: this.suivant.sha, poids: this.suivant.poids } }; }
  musique(c, m) {
    if (!m || typeof m !== "object") return; const t = Date.now(), M = this.mus;
    switch (m.op) {
      case "joue": { const p = piste(m.p); if (!p) return; const pos = fini(m.pos, 0, p.dur) ? m.pos : 0; this.mus = { p, debut: t + 350 - pos * 1000, pause: m.pause ? pos : null }; this.suivant = null; break; }
      case "pause": if (!M || M.pause !== null) return; M.pause = Math.max(0, this.position(t)); break;
      case "reprend": if (!M || M.pause === null) return; M.debut = t + 250 - M.pause * 1000; M.pause = null; break;
      case "va": if (!M || !fini(m.pos, 0, M.p.dur)) return; if (M.pause !== null) M.pause = m.pos; else M.debut = t + 250 - m.pos * 1000; break;
      case "suivant": this.suivant = piste(m.p); break;
      case "stop": this.mus = this.suivant = null; break;
      case "regles": if (Number.isInteger(m.vol) && m.vol >= 0 && m.vol <= 100) this.regles.vol = m.vol; if ([0, 1, 2].includes(m.boucle)) this.regles.boucle = m.boucle; if (m.alea === 0 || m.alea === 1) this.regles.alea = m.alea; break;
      default: return;
    }
    this.programme(); this.broadcast("mus", this.sonEtat());
  }
  position(t) { const M = this.mus; if (!M) return 0; if (M.pause !== null) return M.pause; const s = (t - M.debut) / 1000; return this.regles.boucle === 1 && s > 0 ? s % M.p.dur : s; }
  /** C'est la salle qui passe au morceau d'après, pas un des joueurs. */
  programme() {
    this.fin?.clear(); this.fin = null; const M = this.mus; if (!M || M.pause !== null || this.regles.boucle === 1) return;
    this.fin = this.clock.setTimeout(() => { if (this.mus !== M) return; if (this.suivant) { this.mus = { p: this.suivant, debut: Date.now() + 150, pause: null }; this.suivant = null; this.programme(); } else M.pause = M.p.dur; this.broadcast("mus", this.sonEtat()); this.clients.find(x => this.gens.get(x.sessionId)?.chef)?.send("apres", { sha: this.mus.p.sha, fini: this.mus === M ? 1 : 0 }); }, Math.max(20, M.debut + M.p.dur * 1000 - Date.now()));
  }
  /** Un visiteur n'a pas le fichier : on le demande au propriétaire, morceau par morceau. */
  demande(c, m) {
    const p = [this.mus?.p, this.suivant].find(q => q && q.sha === m?.sha); if (!p || p.sha.startsWith("jeu:")) return; const j = new Date().toISOString().slice(0, 10); if (sortie.jour !== j) { sortie.jour = j; sortie.octets = 0; }
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > 400) return; const poids = this.veut.get(c.sessionId)?.poids || 0; if (sortie.octets + 2e6 > PAR_JOUR) return c.send("son:non", { sha: p.sha, raison: "quota" });
    const h = this.clients.find(x => this.gens.get(x.sessionId)?.chef); if (!h || h === c) return; this.veut.set(c.sessionId, { sha: p.sha, i: m.i, n: Math.min(4, Math.max(1, m.n | 0)), poids }); h.send("veut", { a: c.sessionId, sha: p.sha, i: m.i, n: this.veut.get(c.sessionId).n });
  }
  /** [longueur de l'en-tête sur 2 octets][en-tête JSON { a, sha, i, n }][octets] : transmis au seul demandeur. */
  passe(b) {
    if (!b?.length || b.length > P.LIMITES.bout + 400) return; const buf = Buffer.from(b.buffer, b.byteOffset, b.length), l = buf.readUInt16BE(0); if (l > 300 || l + 2 >= buf.length) return; let e; try { e = JSON.parse(buf.toString("utf8", 2, 2 + l)); } catch { return; }
    const v = this.veut.get(e.a), c = this.clients.find(x => x.sessionId === e.a); if (!v || !c || e.sha !== v.sha || !Number.isInteger(e.i) || e.i < v.i || e.i >= v.i + v.n || v.poids > P.LIMITES.morceau * 3) return; if ((c.ref?.bufferedAmount || 0) > 2e6) return; v.poids += buf.length; sortie.octets += buf.length; c.sendBytes("bout", buf);
  }
}
PiauleRoom.prototype.onUncaughtException = require("../garde-fou");
module.exports = { PiauleRoom, sessions, parHote };
