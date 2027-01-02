// Attrape-cochon : déroulé du match. Un seul cochon, chacun son chrono de quinze secondes qui monte en main et redescend sinon.
const AC = require("../../shared/attrapeCochon"), P = require("../../shared/cochonPhysique"), progression = require("../progression");
const { CochonEtat, CochonJoueur } = require("./etat"), { Cerveau } = require("./cerveau"), { Gestes } = require("./gestes");
const { REGLES, ACTE, TRAITS } = AC;
const r2 = v => Math.round(v * 100) / 100;

class AttrapeCochon {
  constructor(R) {
    this.R = R; this.D = R.M.data.cochon; if (!this.D) throw new Error("Cette carte n'a pas de cochon.");
    this.E = R.state.cochon = new CochonEtat(); this.J = new Map(); this.t0 = Date.now(); this.prise = 0; this.peurK = 0; this.libreA = 0; this.bouge = new Map();
    R.state.phase = "attente"; R.state.round = 0; R.state.loseInv = false; R.state.startPistol = false;
    // pas d'armes, pas de dégâts, pas de compétences : tout le monde joue avec les mêmes jambes
    R.damage = () => false; R.onMelee = R.onKick = () => {}; R.fxOf = () => null;
    R.giveStartKit = (p, sid) => { for (let i = 0; i < 5; i++) R.clearSlot(p, i); p.sl = -1; R.refreshWeapon(sid); };
    const rien = () => {}; for (const k of ["jetpack", "skate", "throw", "flame"]) R.onMessage(k, rien);
    R.onMessage("respawn:me", client => { const p = R.state.players.get(client.sessionId); if (p && !p.spec && this.phase === "live" && R.ready(client.sessionId, "c:replace", 5000)) this.replace(client.sessionId); });
    this.cerveau = new Cerveau(this, this.D); this.gestes = new Gestes(this); this.tres = new Array((this.D.boosts || []).length).fill(0); this.sac = []; this.choisis();
    R.onMessage("c:g", (client, m) => { const sid = client.sessionId, p = R.state.players.get(sid); if (!p || p.spec || p.loading || !m || typeof m !== "object") return; R.flushMovement(client); this.gestes.recoit(sid, p, m, Date.now()); });
    R.onMessage("c:t", (client, m) => { const sid = client.sessionId, p = R.state.players.get(sid), o = this.D.tremplins[m?.i]; if (p && !p.spec && o && R.ready(sid, "c:t", 400) && Math.hypot(p.x - o.x, p.z - o.z) < 3.5) this.dit("tremplin", { s: sid, i: m.i }, sid); });
  }
  get phase() { return this.R.state.phase; }
  set phase(v) { this.R.state.phase = v; }
  temps(now = Date.now()) { return now - this.t0; }
  dit(k, m, sauf = "") { const c = sauf && this.R.clientOf(sauf); this.R.broadcast("c:ev", { k, ...m }, c ? { except: c } : undefined); }
  a(sid, k, m) { this.R.clientOf(sid)?.send("c:ev", { k, ...m }); }
  fiche(sid) { const p = this.R.state.players.get(sid); return p && this.J.get(p.id); }
  actifs() { const L = []; for (const [sid, p] of this.R.state.players) if (!p.spec) L.push([sid, p]); return L; }
  seul() { return this.actifs().length < 2; }
  protege(now) { return now < this.abri; }
  /** 0 au début de la manche, 1 quand elle dure trop : le cochon se laisse un peu plus faire. */
  aide(now) { const [a, b] = REGLES.AIDE; return Math.max(0, Math.min(1, (now - this.debut - a) / (b - a))); }
  tardK(now) { return 1 - (1 - REGLES.PRISE.tard) * this.aide(now); }
  peur(k, dt) { this.peurK += (Math.max(k, now0() < this.gestes.boostFin && this.E.tenu ? 1 : 0) - this.peurK) * Math.min(1, dt * 5); const v = Math.round(this.peurK * 20) * 5; if (v !== this.E.peur) this.E.peur = v; }

  // ---------- Arrivées et départs ----------
  arrive(sid, acc, p) {
    if (p.spec) return; let j = this.J.get(acc.id);
    if (!j) this.J.set(acc.id, j = { nom: acc.name, garde: 0, manches: 0, tenu: 0, vols: 0, rates: 0, ruades: 0, boosts: 0, present: 0, sol: 0, sonne: 0, recup: 0, abri: 0, reprise: 0 });
    if (j.sid && j.sid !== sid) this.parti(j.sid, true); j.sid = sid;
    const e = new CochonJoueur(); e.garde = Math.floor(j.garde / 100); e.manches = j.manches; this.E.joueurs.set(sid, e); if (this.phase === "countdown" || this.phase === "live") this.place(sid, p);
  }
  /** Connexion coupée : le cochon est libre tout de suite. */
  coupe(sid) { if (this.E.tenu === sid) this.perd("parti"); this.gestes.oublie(sid); }
  parti(sid, remplace = false) {
    this.coupe(sid); this.E.joueurs.delete(sid); this.bouge.delete(sid); if (remplace) return;
    if (["live", "countdown", "fete"].includes(this.phase) && !this.solo) { const L = this.actifs(); if (L.length === 1) this.fin(L[0][0], true); }
  }
  sync(client) {
    const now = Date.now(); client.send("c:sync", { t: this.temps(now), phase: this.phase, in: Math.max(0, (this.finPhase || now) - now), manche: this.R.state.round, id: this.E.id, suite: this.suite, tard: this.phase === "live" && now - this.debut > REGLES.FATIGUE ? 1 : 0, cible: this.E.cible, protege: this.protege(now) ? { sid: this.E.tenu, ms: this.abri - now } : null });
  }
  /** Le prochain cochon, sans doublon tant que tous ne sont pas passés. */
  choisis() { if (!this.sac.length) this.sac = [...AC.IDS].sort(() => Math.random() - .5); this.suite = this.sac.pop(); if (this.suite === this.E.id) this.suite = this.sac.pop() || AC.IDS[0]; if (!this.E.id) this.E.id = this.suite; }

  // ---------- Placement ----------
  place(sid, p, point = null) {
    const R = this.R, s = point || R.chooseSpawn(sid), d = this.D.depart;
    Object.assign(p, { x: s[0], y: s[1], z: s[2], ry: Math.atan2(d[0] - s[0], d[2] - s[2]), dead: false, down: false, stunned: false, anim: "idle" });
    R.stuns.delete(sid); R.history.delete(sid); R.bursts.delete(sid); R.sweetForget(sid); R.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z, ry: p.ry });
  }
  replace(sid) { const p = this.R.state.players.get(sid), j = this.fiche(sid); if (!p || !j) return; if (this.E.tenu === sid) this.perd("chute"); this.gestes.oublie(sid); this.place(sid, p); j.recup = Date.now() + REGLES.VIDE; this.dit("rate", { s: sid, g: "replace", ms: REGLES.VIDE }); }
  sonne(sid, ms, now) { const j = this.fiche(sid); if (!j || now < j.abri) return; j.sonne = now + ms; j.abri = now + REGLES.ABRI; this.dit("sonne", { s: sid, ms }); }

  // ---------- Le cochon change de bras : les deux seules façons ----------
  donne(sid, { vol = "", g = "main" } = {}) {
    const now = Date.now(), E = this.E, p = this.R.state.players.get(sid), j = this.fiche(sid); if (!p || !j || this.phase !== "live") return;
    if (vol) { const v = this.fiche(vol); if (v) v.reprise = now + REGLES.PORTEUR.repris; j.vols++; }
    E.tenu = sid; E.acte = ACTE.tenu; this.prise = REGLES.PRISE.max; this.abri = now + AC.protection(!!vol, this.actifs().length) * (1 + 1.6 * this.aide(now)); this.gestes.boostFin = 0; this.gestes.ruade = null; if (this.gestes.tirage) this.gestes.finTirage(); this.gestes.prevoit(now);
    this.dit(vol ? "vole" : "prend", { s: sid, ...(vol ? { de: vol } : {}), g, p: this.abri - now });
  }
  perd(g, par = "", dir = null) {
    const now = Date.now(), E = this.E, sid = E.tenu; if (!sid) return; const p = this.R.state.players.get(sid), j = this.fiche(sid), [plat, haut, ecart] = REGLES.EJECTE[g] || REGLES.EJECTE.chute;
    E.tenu = ""; if (j) j.reprise = now + REGLES.PORTEUR.repris; this.libreA = now + REGLES.EJECTE.libre; this.gestes.ruade = null; if (this.gestes.tirage) this.gestes.finTirage(); this.gestes.boostFin = 0;
    const q = p || this.cerveau.c, a = (dir ? Math.atan2(dir[0], dir[1]) : q.ry || 0) + (Math.random() * 2 - 1) * ecart, k = Math.sqrt(this.R.gravK || 1), v = [Math.sin(a) * plat, haut * k, Math.cos(a) * plat]; let o = p ? AC.tenu(p.x, p.y, p.z, p.ry) : [q.x, q.y, q.z];
    if (p && !this.gestes.atteint(p, { x: o[0], y: o[1], z: o[2] })) o = [p.x, p.y + .9, p.z];
    this.cerveau.lance(o[0], o[1], o[2], v, now); this.ecrit(now); this.dit("perd", { s: sid, g, par, x: r2(o[0]), y: r2(o[1]), z: r2(o[2]), v: v.map(r2) });
  }

  // ---------- Phases ----------
  prepare(now) {
    const R = this.R, L = this.actifs(); if (!L.length) return;
    if (!R.state.round) { this.solo = L.length < 2; this.E.cible = REGLES.CIBLE(L.length); R.state.toWin = this.E.cible; }
    R.state.round++; this.E.id = this.suite; this.choisis(); this.phase = "countdown"; this.t1 = now; this.finPhase = now + REGLES.PREP; this.E.tenu = ""; this.abri = 0; this.libreA = 0; this.tard = false; this.gestes.reset();
    for (const j of this.J.values()) Object.assign(j, { garde: 0, sol: 0, sonne: 0, recup: 0, abri: 0, reprise: 0 }); for (const e of this.E.joueurs.values()) e.garde = 0;
    const S = [...R.M.spawns], dec = Math.floor(Math.random() * S.length), pas = Math.max(1, Math.floor(S.length / L.length)); L.forEach(([sid, p], i) => this.place(sid, p, S[(dec + i * pas) % S.length]));
    this.tres.fill(0); const d = this.D.depart; this.cerveau.pose(d[0], d[1], d[2], d[3] || 0); this.ecrit(now); this.manche("countdown", now);
  }
  manche(phase, now, extra = {}) { this.R.broadcast("c:manche", { phase, n: this.R.state.round, in: Math.max(0, (this.finPhase || now) - now), id: this.E.id, suite: this.suite, t: this.temps(now), ...extra }); }
  gagne(sid, now, cause) {
    const j = sid && this.fiche(sid), p = sid && this.R.state.players.get(sid); this.phase = "fete"; this.finPhase = now + REGLES.FETE; this.gestes.en.clear(); this.gestes.ruade = null;
    if (j) { j.manches++; const e = this.E.joueurs.get(sid); if (e) e.manches = j.manches; if (cause === "garde") this.E.acte = ACTE.fete; if (this.vrai()) this.R.notifyNews(this.R.clientOf(sid), progression.record(this.R.accs.get(sid), "round")); }
    this.manche("fete", now, { sid: sid || "", gagnant: p?.name || "", cause, dernier: j && j.manches >= this.E.cible ? 1 : 0 });
  }
  /** Vrai match : au moins deux comptes présents assez longtemps (sinon pas d'XP). */
  vrai() { let n = 0; for (const j of this.J.values()) if (j.present >= REGLES.BASE) n++; return n >= 2; }
  fin(sid, forfait = false) {
    const now = Date.now(), R = this.R, p = R.state.players.get(sid); this.phase = "end"; this.finPhase = R.state.phaseEnd = now + REGLES.FIN; if (this.E.tenu) { this.E.acte = ACTE.fete; }
    const board = [...this.J.values()].filter(j => j.present > 0).sort((a, b) => b.manches - a.manches || b.tenu - a.tenu).map(j => ({ sid: j.sid, name: j.nom, manches: j.manches, tenu: Math.round(j.tenu / 1000), vols: j.vols, rates: j.rates, ruades: j.ruades, boosts: j.boosts }));
    R.broadcast("ffa", { mode: "cochon", winner: p?.name || "", sid, forfeit: forfait ? 1 : 0, board });
    if (!forfait && this.vrai()) R.notifyNews(R.clientOf(sid), progression.record(R.accs.get(sid), "ffaWin", { mode: "cochon" }));
  }
  step(now) {
    const ms = Math.max(0, Math.min(250, now - (this.hier || now))), dt = Math.min(.1, ms / 1000); this.hier = now; const R = this.R, E = this.E, L = this.actifs(); if (!ms || !L.length) return;
    switch (this.phase) {
      case "attente": if (!this.premier && L.some(([, p]) => !p.loading)) this.premier = now; if (this.premier && (L.every(([, p]) => !p.loading) || now - this.premier > REGLES.ATTENTE)) this.prepare(now); return;
      case "countdown": this.cerveau.scene(now - this.t1, now, dt); this.peur(.3, dt); this.ecrit(now); if (now >= this.finPhase) { this.phase = "live"; this.debut = now; this.cerveau.pointe = now + 1100; this.cerveau.etat = "fuit"; this.cerveau.vu = now; this.finPhase = now + REGLES.CAP; this.manche("live", now); } return;
      case "fete": if (!E.tenu) { this.cerveau.step(now, dt); this.ecrit(now); } this.sorties(L, now); if (now >= this.finPhase) { const g = [...this.J.values()].find(j => j.manches >= E.cible && R.state.players.has(j.sid)); if (g) this.fin(g.sid); else this.prepare(now); } return;
      case "live": break; default: return;
    }
    // 1. chronos : ils montent en main, ils redescendent sinon ; la victoire est jugée avant les gestes
    for (const [sid, p] of L) { const j = this.J.get(p.id); if (!j) continue; if (!p.loading) j.present += ms; const tient = sid === E.tenu; if (tient) j.tenu += ms; j.garde = AC.chrono(j.garde, tient, ms); if (j.garde >= REGLES.GARDE) { this.note(sid, j); return this.gagne(sid, now, "garde"); } }
    for (const j of this.J.values()) if (!R.state.players.has(j.sid)) j.garde = AC.chrono(j.garde, false, ms);
    if (!this.tard && now - this.debut > REGLES.FATIGUE) { this.tard = true; this.dit("tard", {}); }
    if (now - this.debut > REGLES.CAP) { let m = null, mg = 0; for (const [sid, p] of L) { const g = this.J.get(p.id)?.garde || 0; if (g > mg || g === mg && g && sid === E.tenu) { mg = g; m = sid; } } if (!m) { R.state.round--; this.finPhase = now; } return this.gagne(m, now, m ? "temps" : "nul"); }
    // 2. porteur muet (fenêtre en arrière-plan) ou sorti de l'arène
    if (E.tenu) { const p = R.state.players.get(E.tenu), h = R.history.get(E.tenu), t = h?.length ? h[h.length - 1].t : 0; if (!p || t && now - t > 3000) this.perd("parti"); }
    this.sorties(L, now);
    // 3. gestes, prise, ruades
    this.gestes.step(now, ms);
    // 4. le cochon
    if (E.tenu) { this.peur(Math.max(.35, 1 - this.prise / 140), dt); this.zones(now); } else this.cerveau.step(now, dt);
    for (const [sid, p] of L) { const j = this.J.get(p.id); if (j) this.note(sid, j); }
    this.ecrit(now);
  }
  note(sid, j) { const e = this.E.joueurs.get(sid), g = Math.floor(j.garde / 100); if (e && e.garde !== g) e.garde = g; }
  sorties(L, now) { const H = this.R.M.half + 1; for (const [sid, p] of L) if (p.y < -3 || Math.abs(p.x) > H || Math.abs(p.z) > H) this.replace(sid); }
  /** Boosts (le porteur seulement) et bacon. */
  zones(now) {
    const E = this.E, p = this.R.state.players.get(E.tenu), B = REGLES.BOOST; if (!p) return;
    (this.D.boosts || []).forEach((b, i) => { if (now < this.tres[i] || Math.hypot(p.x - b.x, p.z - b.z) > (b.r || B.r) || Math.abs(p.y - b.y) > B.dy) return; this.tres[i] = now + B.retour; this.gestes.boostFin = now + B.ms; this.gestes.ruade = null; this.gestes.prochaine = now + B.ms; this.gestes.prochaine = now + REGLES.RUADE.boostPremier; const j = this.fiche(E.tenu); if (j) j.boosts++; this.dit("boost", { s: E.tenu, i }); });
    const b = (this.D.bacon || []).some(k => Math.hypot(p.x - k.x, p.z - k.z) < k.r && Math.abs(p.y - k.y) < 1); if (b && !this.bacon) { this.gestes.prochaine = Math.min(this.gestes.prochaine, now + REGLES.RUADE.annonce); this.dit("bacon", { s: E.tenu }); } this.bacon = b; if (b) this.peurK = 1;
  }
  ecrit(now) {
    const E = this.E, c = this.cerveau.c, t = this.temps(now) >>> 0; E.ts = t;
    if (!E.tenu) { E.x = c.x; E.y = c.y; E.z = c.z; E.ry = this.cerveau.ry; if (E.acte !== this.cerveau.acte) E.acte = this.cerveau.acte; }
    const pr = Math.max(0, Math.round(this.prise)); if (E.prise !== pr) E.prise = pr;
    let m = 0; this.tres.forEach((f, i) => { if (now >= f) m |= 1 << i; }); if (E.boosts !== m) E.boosts = m;
  }
}
const now0 = () => Date.now();
module.exports = { AttrapeCochon };
