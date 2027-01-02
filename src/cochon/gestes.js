// Attrape-cochon : qui attrape, qui arrache, qui pare. Le joueur annonce son geste, jamais le résultat : c'est ici qu'on juge.
const AC = require("../../shared/attrapeCochon"), { REGLES, ACTE, TRAITS } = AC, G = REGLES.GESTES, PR = REGLES.PRISE, RU = REGLES.RUADE;
const CONNUS = new Set(["prend", "plonge", "epaule", "bombe", "choc", "serre", "tire"]);

class Gestes {
  constructor(partie) { this.P = partie; this.R = partie.R; this.reset(); }
  reset() { this.en = new Map(); this.cd = new Map(); this.sol = new Map(); this.ruade = null; this.prochaine = 0; this.tirage = null; this.serres = new Map(); this.boostFin = 0; }
  oublie(sid) { for (const m of [this.en, this.sol, this.serres]) m.delete(sid); if (this.tirage?.s === sid) this.finTirage(); }
  attend(sid, k, now, cd) { const id = sid + k; if ((this.cd.get(id) || 0) > now) return false; this.cd.set(id, now + cd); return true; }
  occupe(j, now) { return !j || now < j.sol || now < j.sonne || now < j.recup; }
  aller(sid) { return Math.min(200, this.R.rtt.get(sid) || 80); }

  recoit(sid, p, m, now) {
    const P = this.P, g = m.g, E = P.E; if (!CONNUS.has(g) || P.phase !== "live") return;
    const j = P.J.get(p.id); if (!j) return;
    if (g === "tire") { if (!m.on) { if (this.tirage?.s === sid) this.finTirage(); return; } }
    else if (!["serre", "tire"].includes(g) && !Number.isFinite(m.ry)) return;
    if (g === "choc") return this.choc(sid, p, now);
    if (!this.attend(sid, "msg", now, 40) || this.occupe(j, now)) return;
    if (g === "serre") return E.tenu === sid && this.serre(sid, j, now);
    if (E.tenu === sid) return; // les bras sont pris
    const ry = m.ry;
    if (g === "prend") {
      if (E.tenu || !this.attend(sid, "prend", now, REGLES.PREND.cd)) return;
      if (now < (j.reprise || 0) || now < P.libreA || P.cerveau.etat === "coquille") return;
      const c = P.cerveau.passe(this.R.rewindFor(sid)), Q = REGLES.PREND, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), dy = c.y - p.y;
      if (d > Q.r + .15 || dy < Q.bas || dy > Q.haut || d > Q.colle && (dx * Math.sin(ry) + dz * Math.cos(ry)) / d < Q.cone || !this.atteint(p, c)) return;
      return P.donne(sid, { g: "main" });
    }
    if (g === "tire") {
      if (!E.tenu || this.tirage || P.protege(now) || !this.attend(sid, "tire", now, G.tire.cd)) return;
      const q = this.R.state.players.get(E.tenu); if (!q || Math.hypot(q.x - p.x, q.z - p.z) > G.tire.r + .25 || Math.abs(q.y - p.y) > 1.2 || !this.R.canReach(p, q)) return;
      this.tirage = { s: sid, t: now }; E.tire = sid; P.dit("geste", { s: sid, g: "tire", on: 1 }, sid); return;
    }
    const D = G[g]; if (this.en.has(sid) || !this.attend(sid, g, now, D.cd - 120)) return;
    if (g === "bombe") { if (p.y - this.R.groundBelow(p.x, p.y, p.z) < 1.4) return; this.en.set(sid, { g, t: now, y: p.y }); }
    else this.en.set(sid, { g, t: now + Math.min(100, this.aller(sid) / 2), ry, x: p.x, z: p.z });
    P.dit("geste", { s: sid, g, ry }, sid);
  }
  /** Rien entre les mains du joueur et le cochon ? */
  atteint(p, c) { const R = this.R, K = require("../combat"); return !K.blocked([p.x, p.y + 1.1, p.z], [c.x, c.y + .4, c.z], R.boxes, R.alive) || !K.blocked([p.x, p.y + .7, p.z], [c.x, c.y + .55, c.z], R.boxes, R.alive); }
  serre(sid, j, now) {
    if (now < (j.crispe || 0) || !this.attend(sid, "serre", now, REGLES.SERRE.cd)) return;
    const vrai = now - this.aller(sid) / 2, U = this.ruade; let utile = false; this.serres.set(sid, vrai);
    if (U && !U.ok && vrai >= U.t - RU.avant && vrai <= U.t + RU.apres) { U.ok = true; utile = true; j.ruades++; }
    if (this.tirage) { this.P.prise += PR.serre; utile = true; }
    const p = this.R.state.players.get(sid); for (const [s, e] of this.en) if (e.g === "epaule") { const q = this.R.state.players.get(s); if (q && Math.hypot(q.x - p.x, q.z - p.z) < 3) utile = true; }
    if (!utile) { j.crispe = now + REGLES.SERRE.rate; this.P.a(sid, "crispe", { ms: REGLES.SERRE.rate }); }
  }
  finTirage() { const t = this.tirage; this.tirage = null; this.P.E.tire = ""; if (t) this.P.dit("geste", { s: t.s, g: "tire", on: 0 }); }
  /** Le joueur a fini son geste : il reste immobile un moment. */
  repose(sid, g, ms, now) { const p = this.R.state.players.get(sid), j = p && this.P.J.get(p.id); this.en.delete(sid); if (!j) return; j.recup = now + ms; if (g === "plonge" && ms === G.plonge.rate) j.rates++; this.P.dit("rate", { s: sid, g, ms }); }
  /** L'onde de la bombe. */
  choc(sid, p, now) {
    const e = this.en.get(sid), B = G.bombe, P = this.P, E = P.E; if (!e || e.g !== "bombe" || now - e.t < 60 || now - e.t > B.a) return;
    if (e.y - p.y < B.chute - .2) return this.repose(sid, "bombe", 300, now);
    P.dit("choc", { s: sid, x: p.x, y: p.y, z: p.z }); let touche = false;
    if (E.tenu) { const q = this.R.posAt(E.tenu, this.R.rewindFor(sid)); if (!P.protege(now) && Math.hypot(q.x - p.x, q.z - p.z) < B.r && Math.abs(q.y - p.y) < B.dy && this.R.canReach(p, q)) { const v = E.tenu; touche = true; P.perd("bombe", sid); P.sonne(v, B.sonne, now); } }
    else { const c = P.cerveau.passe(this.R.rewindFor(sid)); if (Math.hypot(c.x - p.x, c.z - p.z) < B.r && Math.abs(c.y - p.y) < B.dy) { touche = true; P.cerveau.sonne(now, REGLES.COCHON.sonne); } }
    this.repose(sid, "bombe", touche ? B.touche : B.rate, now);
  }

  step(now, ms) {
    const P = this.P, R = this.R, E = P.E;
    for (const [sid, e] of [...this.en]) {
      const p = R.state.players.get(sid); if (!p) { this.en.delete(sid); continue; } const D = G[e.g];
      if (e.g === "bombe") { if (now - e.t > D.a) this.repose(sid, "bombe", D.rate, now); continue; }
      const t = now - e.t, ax = e.x, az = e.z, bx = p.x + Math.sin(e.ry) * .45, bz = p.z + Math.cos(e.ry) * .45; e.x = p.x; e.z = p.z;
      if (t > D.a) { this.repose(sid, e.g, D.rate, now); continue; } if (t < D.de) continue;
      if (E.tenu && E.tenu !== sid) {
        const q = R.posAt(E.tenu, R.rewindFor(sid));
        if (!P.protege(now) && Math.abs(q.y - p.y) < D.dy && AC.auSegment(q.x, q.z, ax, az, bx, bz) < D.r && R.canReach(p, q)) {
          if (e.g === "plonge" && P.prise > PR.plongeOk) { P.prise -= PR.plonge * P.tardK(now); P.dit("pousse", { s: E.tenu, x: Math.sin(e.ry) * 2.5, z: Math.cos(e.ry) * 2.5, ok: 0, g: "plonge", par: sid }); this.repose(sid, "plonge", D.touche, now); continue; }
          if (e.g === "plonge") { const de = E.tenu; P.donne(sid, { vol: de, g: "plonge" }); this.repose(sid, "plonge", D.touche, now); continue; }
          const v = E.tenu, pare = Math.abs(now - (this.serres.get(v) || 0)) < 420 + this.aller(v) / 2, dx = Math.sin(e.ry), dz = Math.cos(e.ry);
          P.prise -= (pare ? PR.epauleParee : PR.epaule) * P.tardK(now); P.dit("pousse", { s: v, x: dx * D.pousse * (pare ? .3 : 1), z: dz * D.pousse * (pare ? .3 : 1), ok: pare ? 1 : 0 });
          this.repose(sid, "epaule", pare ? D.pare : D.touche, now); if (P.prise <= 0) P.perd("epaule", sid, [dx, dz]); continue;
        }
      } else if (!E.tenu && e.g === "plonge" && now >= P.libreA && now >= (P.J.get(p.id)?.reprise || 0)) {
        const c = P.cerveau.passe(R.rewindFor(sid)); if (Math.abs(c.y - p.y) < 1.2 && AC.auSegment(c.x, c.z, ax, az, bx, bz) < D.rLibre && this.atteint(p, c)) { P.donne(sid, { g: "plonge" }); this.repose(sid, "plonge", D.touche, now); continue; }
      }
    }
    // tacle : la glissade du jeu, rien à annoncer
    if (E.tenu && !P.protege(now)) for (const [sid, p] of R.state.players) if (sid !== E.tenu && p.anim === "slide" && !p.spec) {
      const v = E.tenu, q = R.posAt(v, R.rewindFor(sid)), vj = P.fiche(v); if (now < (vj?.abri || 0) || Math.hypot(q.x - p.x, q.z - p.z) > G.tacle.r || q.y - p.y > G.tacle.dy || q.y - p.y < -.8 || !R.canReach(p, q) || !this.attend(sid, "tacle", now, G.tacle.cd)) continue;
      P.perd("tacle", sid, [Math.sin(p.ry), Math.cos(p.ry)]); vj.sol = now + G.tacle.chute; vj.abri = now + REGLES.ABRI; R.stun(v, G.tacle.chute, true); break;
    }
    if (!E.tenu) { this.ruade = null; if (this.tirage) this.finTirage(); return; }
    // tirage à deux
    if (this.tirage) {
      const s = this.tirage.s, p = R.state.players.get(s), q = R.state.players.get(E.tenu), j = P.fiche(s);
      if (!p || !q || this.occupe(j, now) || now - this.tirage.t > G.tire.max || Math.hypot(p.x - q.x, p.z - q.z) > G.tire.lache || Math.abs(p.y - q.y) > 1.4) this.finTirage();
      else { P.prise -= PR.tire * P.tardK(now) * ms / 1000; if (P.prise <= 0) { const de = E.tenu; this.finTirage(); return P.donne(s, { vol: de, g: "tire" }); } }
    } else P.prise += PR.regen * ms / 1000;
    P.prise = Math.min(PR.max, P.prise);
    // ruades : annoncées, puis le coup de rein
    const T = TRAITS[E.id] || {}, boost = now < this.boostFin, solo = P.J.size < 2;
    if (!this.ruade && now >= this.prochaine - RU.annonce) { this.ruade = { t: Math.max(now + RU.annonce, this.prochaine), d: Math.random() < .5 ? -1 : 1, ok: false }; P.dit("ruade", { s: E.tenu, d: this.ruade.d, in: this.ruade.t - now }); }
    const U = this.ruade;
    if (U && now >= U.t + RU.apres + Math.min(160, this.aller(E.tenu) / 2)) {
      this.ruade = null; P.prise -= (U.ok ? PR.ruadeParee : (boost ? PR.ruadeBoost : PR.ruade) * (T.f || 1)) * P.tardK(now);
      P.dit("ruadeFin", { s: E.tenu, d: U.d, ok: U.ok ? 1 : 0 }); this.prevoit(now, boost); if (P.prise <= 0) P.perd("ruade");
    }
    if (!solo) return;
  }
  /** Quand viendra la prochaine ruade. */
  prevoit(now, boost = false) {
    const T = TRAITS[this.P.E.id] || {}; let d = boost ? RU.boost : T.x === "rythme" ? 2400 : (RU.min + Math.random() * (RU.max - RU.min)) / (T.r || 1);
    if (this.P.seul()) d *= RU.solo; if (this.P.bacon) d *= .5; this.prochaine = now + Math.max(RU.annonce + 50, d);
  }
}
module.exports = { Gestes };
