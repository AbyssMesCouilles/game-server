// Le cochon libre : il repère, hésite, détale, feinte, bluffe, fatigue. Il suit le petit graphe de l'arène (aucune recherche de chemin en jeu).
const AC = require("../../shared/attrapeCochon"), P = require("../../shared/cochonPhysique"), C = require("../combat");
const { REGLES, ACTE, TRAITS } = AC, K = REGLES.COCHON;
const d2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const ecartAngle = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

class Cerveau {
  constructor(partie, D) {
    this.P = partie; this.D = D; const R = partie.R;
    this.monde = { boxes: R.boxes, alive: R.alive, inHole: R.M.inHole, half: R.M.half, g: K.G * (R.gravK || 1) };
    this.pts = D.graphe.points; this.sorties = this.pts.map(() => []);
    for (const a of D.graphe.aretes) {
      this.sorties[a.a].push({ b: a.b, par: a.par, i: a.i ?? -1, via: a.via || [] });
      if (a.r) this.sorties[a.b].push({ b: a.a, par: "marche", i: -1, via: [...(a.via || [])].reverse() });
    }
    this.c = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sol: true, mur: 0, mx: 0, mz: 0 };
    this.passes = []; this.reset();
  }
  get traits() { return TRAITS[this.P.E.id] || TRAITS.cochon_pomme; }
  reset() {
    this.etat = "fuit"; this.fin = 0; this.acte = ACTE.calme; this.souffle = 100; this.ici = -1; this.avant = -1; this.chemin = null; this.pret = {};
    this.libre = 0; this.vu = 0; this.alerte = false; this.coince = 0; this.tourVue = 0; this.vus = new Map(); this.pointe = 0; this.passes.length = 0; this.bond = 0;
  }
  pose(x, y, z, ry) { Object.assign(this.c, { x, y, z, vx: 0, vy: 0, vz: 0, sol: true, mur: 0 }); this.ry = ry; this.reset(); this.ici = this.proche(x, y, z); }
  /** Où était le cochon il y a « recul » ms (ce que voyait le joueur). */
  passe(recul) {
    const t = Date.now() - recul, L = this.passes;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].t <= t) { const a = L[i], b = L[i + 1]; if (!b) return a; const k = (t - a.t) / Math.max(1, b.t - a.t); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }; }
    return L[0] || this.c;
  }
  note(now) { const L = this.passes, c = this.c; L.push({ t: now, x: c.x, y: c.y, z: c.z }); if (L.length > 16) L.shift(); }
  proche(x, y, z, r = 1e9, niveau = 1e9) {
    let m = -1, md = r; for (let i = 0; i < this.pts.length; i++) { const p = this.pts[i]; if (Math.abs(p[1] - y) > niveau) continue; const d = d2(p[0], p[2], x, z) + Math.abs(p[1] - y) * 2; if (d < md) { md = d; m = i; } }
    return m;
  }
  joueurs() { const L = []; for (const [sid, p] of this.P.R.state.players) if (!p.spec && !p.loading) L.push({ sid, x: p.x, y: p.y, z: p.z, ry: p.ry }); return L; }
  tourne(but, dt, v = 10) { this.ry += ecartAngle(but, this.ry) * Math.min(1, v * dt); }
  vers(j, dt) { if (j) this.tourne(Math.atan2(j.x - this.c.x, j.z - this.c.z), dt, 12); }

  /** Compte à rebours : il renifle, regarde, hésite… double regard… et mouline sur place. */
  scene(ms, now, dt) {
    const c = this.c, L = this.joueurs(); let j = null, m = 1e9; for (const q of L) { const d = d2(q.x, q.z, c.x, c.z); if (d < m) { m = d; j = q; } }
    if (ms < 1400) this.acte = ACTE.calme;
    else if (ms < 1900) { this.acte = ACTE.regarde; this.vers(j, dt); }
    else if (ms < 2500) this.acte = ACTE.calme;
    else if (ms < 3200) { if (this.acte !== ACTE.double) { c.vy = 3; c.sol = false; } this.acte = ACTE.double; this.vers(j, dt); }
    else { this.acte = ACTE.moulin; if (j) this.tourne(Math.atan2(c.x - j.x, c.z - j.z), dt, 9); }
    c.vx = c.vz = 0; P.avance(c, dt, this.monde); this.note(now); this.libre = now; this.alerte = true;
  }
  /** Éjecté des bras (ou lancé par une bombe). */
  lance(x, y, z, v, now) {
    Object.assign(this.c, { x, y, z, vx: v[0], vy: v[1], vz: v[2], sol: false, mur: 0 }); this.etat = "lance"; this.fin = now + 350; this.acte = ACTE.lance; this.chemin = null; this.ici = -1;
    this.libre = now; this.alerte = true; this.vu = now; this.passes.length = 0; this.souffle = Math.max(this.souffle, 60); this.note(now);
  }
  sonne(now, ms) { this.etat = "sonne"; this.fin = now + ms; this.acte = ACTE.sonne; this.c.vx = this.c.vz = 0; this.chemin = null; this.ici = -1; }

  step(now, dt) {
    const c = this.c, T = this.traits, L = this.joueurs(), g = this.monde.g;
    let pres = null, dp = 1e9; for (const q of L) { q.d = d2(q.x, q.z, c.x, c.z) + Math.abs(q.y - c.y) * .8; if (q.d < dp) { dp = q.d; pres = q; } }
    // vue : un joueur par tour, l'ouïe pour tous
    if (L.length) { const q = L[this.tourVue++ % L.length]; if (q.d < K.ouie || q.d < K.vue * T.o && !C.blocked([c.x, c.y + .5, c.z], [q.x, q.y + 1.2, q.z], this.monde.boxes, this.monde.alive, true)) this.vus.set(q.sid, now); }
    const voit = pres && (dp < K.ouie || now - (this.vus.get(pres.sid) || 0) < 900); if (voit) this.vu = now;
    this.souffle = Math.min(K.souffle * T.s, this.souffle + K.regen * dt);
    this.P.peur(voit ? Math.max(.15, 1 - dp / 12) : 0, dt);

    if (this.etat === "lance") { if (c.sol && now > this.fin) { this.etat = "moulin"; this.fin = now + 200; c.vx = c.vz = 0; } }
    else if (this.etat === "vol") { const A = this.vol; if (!c.sol) { c.vx = A.vx; c.vz = A.vz; } if (c.sol && now > this.fin || now > this.volMax) { this.ici = A.b; this.etat = "fuit"; this.chemin = null; } }
    else if (this.etat === "sonne" || this.etat === "moulin" || this.etat === "souffle" || this.etat === "regarde" || this.etat === "coince") {
      c.vx = c.vz = 0;
      if (this.etat === "moulin" && pres) this.tourne(Math.atan2(c.x - pres.x, c.z - pres.z), dt, 9);
      if (this.etat === "regarde" || this.etat === "coince") this.vers(pres, dt);
      if (this.etat === "regarde" && dp < 5 && this.fin > now + 200) this.fin = now;
      if (this.etat === "souffle" && dp < 3) this.fin = now;
      if (now >= this.fin) {
        if (this.etat === "regarde") { this.etat = "moulin"; this.fin = now + (dp < 5 ? 200 : K.moulin); this.acte = ACTE.moulin; }
        else { const s = this.etat; this.etat = "fuit"; if (s === "coince" || s === "moulin") this.pointe = now + K.pointeMs; if (s === "coince") this.perce(L, now); }
      }
    } else if (this.etat === "coquille") { c.vx = c.vz = 0; if (now >= this.fin) { this.etat = "moulin"; this.fin = now + 200; this.acte = ACTE.moulin; } }
    else if (this.etat === "bluffe") this.bluffe(pres, now, dt);
    else if (this.etat === "feinte") { const F = this.feinte; if (now < F.t) { c.vx *= .8; c.vz *= .8; } else { c.vx = F.x * 6.5; c.vz = F.z * 6.5; } if (now > this.fin) this.etat = "fuit"; }
    else this.fuit(L, pres, dp, voit, now, dt);

    const ax = c.x, az = c.z, vx = c.vx, vz = c.vz; P.avance(c, dt, this.monde);
    if (c.mur > 5 && T.x === "rebond") { const n = vx * c.mx + vz * c.mz; c.vx = (vx - 2 * n * c.mx) * .7; c.vz = (vz - 2 * n * c.mz) * .7; }
    if (c.mur > 6 && T.x === "distrait" && this.etat === "fuit") this.sonne(now, K.sonne);
    // coincé hors du graphe ou tombé : on le replace loin des joueurs
    if (d2(ax, az, c.x, c.z) > .3 * dt || this.etat !== "fuit") this.bloque = now;
    if (c.y < -3 || now - (this.bloque || now) > 1500) { this.bloque = now; this.replace(L, now); }
    const v = Math.hypot(c.vx, c.vz);
    if (v > .6 && !["bluffe", "coquille"].includes(this.etat) && this.acte !== ACTE.derape) this.tourne(Math.atan2(c.vx, c.vz), dt);
    this.note(now);
  }

  fuit(L, pres, dp, voit, now, dt) {
    const c = this.c, T = this.traits, b = T.b;
    // manies
    if (T.x === "coquille" && dp < 2 && c.sol && !(this.pret.x > now)) { this.pret.x = now + 8000; this.etat = "coquille"; this.fin = now + 900; this.acte = ACTE.coquille; return this.P.dit("manie", { x: "coquille", ms: 900 }); }
    if (T.x === "fumee" && dp < 2.5 && !(this.pret.x > now)) { this.pret.x = now + 9000; this.pointe = now + K.pointeMs; this.P.dit("manie", { x: "fumee", ms: 1600 }); }
    if (T.x === "statue" && !this.chemin && dp > (this.fige ? 3 : 6) && c.sol) { c.vx = c.vz = 0; this.acte = ACTE.statue; this.bloque = now; if (!this.fige) { this.fige = true; this.P.dit("manie", { x: "statue", ms: 0 }); } return; } this.fige = false;
    // personne en vue : il trotte, puis il renifle
    if (now - this.vu > 3000) { if (this.alerte) { this.alerte = false; this.calmeA = now + 2500; } if (now > this.calmeA) { if (now > this.calmeA + 6000) this.calmeA = now + 2500; c.vx = c.vz = 0; this.acte = ACTE.calme; this.bloque = now; return; } }
    else if (!this.alerte) { this.alerte = true; if (dp > 5) { this.etat = "regarde"; this.fin = now + K.surprise; this.acte = ACTE.regarde; this.P.dit("surprise", {}); return; } }
    // un poursuivant dans le dos : feinte
    const v = Math.hypot(c.vx, c.vz);
    if (pres && dp < 3.2 && v > 4 && c.sol && !(this.pret.feinte > now)) {
      const ux = c.vx / v, uz = c.vz / v, dos = ((c.x - pres.x) * ux + (c.z - pres.z) * uz) / (d2(c.x, c.z, pres.x, pres.z) || 1);
      if (dos > .87) { this.pret.feinte = now + 3500 / b; const s = Math.random() < .5 ? 1 : -1; if (this.degage(c.x + uz * s * 2.2, c.z - ux * s * 2.2)) { this.etat = "feinte"; this.fin = now + 480; this.acte = ACTE.feinte; this.feinte = { t: now + 180, x: uz * s, z: -ux * s }; this.chemin = null; this.ici = -1; return; } }
    }
    // un joueur de face, pas trop près : bluff
    if (pres && dp > 4 && dp < 8 && c.sol && Math.abs(pres.y - c.y) < .6 && !(this.pret.bluffe > now)) { this.pret.bluffe = now + 9000; if (Math.random() < .25 * b) { this.etat = "bluffe"; this.fin = now + 1700; this.bl = { t: now, x: c.x, z: c.z }; this.acte = ACTE.bluffe; c.vx = c.vz = 0; this.chemin = null; this.ici = -1; return; } }
    // à bout de souffle
    if (this.souffle < 8 && dp > 3 && !(this.pret.souffle > now)) { this.pret.souffle = now + 10000; this.etat = "souffle"; this.fin = now + 800; this.acte = ACTE.souffle; return; }
    // pointe de vitesse
    if (dp < 4 && this.souffle >= K.pointeCout && now > this.pointe) { this.pointe = now + K.pointeMs; this.souffle -= K.pointeCout; }
    if (this.chemin && pres && now > (this.pret.avis || 0)) { // un joueur devant : il change d'avis
      const n = this.chemin.L[this.chemin.k], dx = n[0] - c.x, dz = n[2] - c.z, l = Math.hypot(dx, dz) || 1, q = (pres.x - c.x) * dx / l + (pres.z - c.z) * dz / l;
      if (q > 0 && q < 3.5 && Math.abs((pres.x - c.x) * dz / l - (pres.z - c.z) * dx / l) < 1.5 && Math.abs(pres.y - c.y) < 1.5) { this.pret.avis = now + 500; const i = this.proche(c.x, c.y, c.z, 8, .8); if (i >= 0) { this.avant = this.chemin.b; this.chemin = null; this.ici = i; } }
    }
    if (!this.chemin) {
      if (this.ici < 0) { const i = this.proche(c.x, c.y, c.z, 9, .7), k = i >= 0 ? i : this.proche(c.x, c.y, c.z); this.chemin = { L: [this.pts[k]], k: 0, b: k }; }
      else if (!this.choisit(L, pres, dp, now)) { this.etat = "coince"; this.fin = now + 600; this.acte = ACTE.coince; c.vx = c.vz = 0; return; }
      if (this.etat === "vol") return;
    }
    const Q = this.chemin, n = Q.L[Q.k]; let x = n[0], z = n[2]; const reste = d2(x, z, c.x, c.z);
    if (reste < (Q.k < Q.L.length - 1 ? .7 : .45) + v * .02) { if (++Q.k >= Q.L.length) { this.avant = this.ici; this.ici = Q.b; this.chemin = null; } return; }
    const las = (now - this.libre - (L.length > 1 ? K.las : K.lasSolo)) / (K.lasMax - K.las), fat = 1 - (1 - K.lasK) * Math.max(0, Math.min(1, las));
    let vit = (now < this.pointe ? K.pointe : this.alerte || voit ? K.galop : K.trot) * T.v * fat;
    if (T.x === "zigzag" && reste > 2) { const s = Math.sin(now / 900 * Math.PI * 2) * 1.1, l = reste; x += (n[2] - c.z) / l * s; z -= (n[0] - c.x) / l * s; }
    if (T.x === "bonds") { if (c.sol && now > this.bond) { c.vy = 3.8 * Math.sqrt(this.monde.g / 22); c.sol = false; this.bond = now + 420; } else if (c.sol) vit *= .5; }
    const e = P.versPoint(c, x, z, vit, K.acc, K.virage * T.a, dt);
    this.acte = e > .7 && v > 5 ? ACTE.derape : T.x === "bonds" && !c.sol ? ACTE.saute : vit > 5 ? ACTE.galope : ACTE.trotte;
  }
  /** Rien de solide à cet endroit, à hauteur de cochon ? */
  degage(x, z) { const c = this.c; for (const b of this.monde.boxes.near(x - .4, z - .4, x + .4, z + .4)) if (b.max[1] > c.y + .45 && b.min[1] < c.y + .6 && x > b.min[0] - .35 && x < b.max[0] + .35 && z > b.min[2] - .35 && z < b.max[2] + .35) return false; return Math.abs(this.P.R.groundBelow(x, c.y + .2, z) - c.y) < .5; }
  choisit(L, pres, dp, now) {
    const c = this.c, T = this.traits, B = this.D.bacon || [], t = this.P.temps(now); let m = null, ms = 0;
    for (const a of this.sorties[this.ici]) {
      if (a.par === "tremplin" && !P.actif(this.D.tremplins[a.i], t) || a.par === "courant" && !P.actif(this.D.courants[a.i], t)) continue;
      const p = this.pts[a.b], n = a.via[0] || p; let s = 14; const long = d2(p[0], p[2], c.x, c.z), ux = (n[0] - c.x) / (d2(n[0], n[2], c.x, c.z) || 1), uz = (n[2] - c.z) / (d2(n[0], n[2], c.x, c.z) || 1), l4 = Math.min(4, long);
      for (const q of L) { s = Math.min(s, d2(p[0], p[2], q.x, q.z) + Math.abs(p[1] - q.y) * 2); }
      for (const q of L) if (Math.abs(q.y - c.y) < 1.5 && AC.auSegment(q.x, q.z, c.x, c.z, c.x + ux * l4, c.z + uz * l4) < 2 && (a.par === "marche")) s -= 8;
      s -= .35 * Math.min(12, long); if (a.b === this.avant) s -= 1.5; if (this.sorties[a.b].length < 2) s -= 2.5;
      if (a.par !== "marche" && dp < 4) s += 1; for (const k of B) if (AC.auSegment(k.x, k.z, c.x, c.z, p[0], p[2]) < k.r && Math.abs(p[1] - k.y) < 1.2) s -= 20;
      s += Math.random() * 1.5 + 2; if (s > ms) { ms = s; m = a; }
    }
    if (!m) return false;
    const p = this.pts[m.b];
    if (m.par !== "marche") {
      const o = m.par === "tremplin" ? this.D.tremplins[m.i] : m.par === "courant" ? this.D.courants[m.i] : null;
      const v = P.envol(c, p, o, this.monde.g); if (!v) return false;
      this.vol = { vx: v[0], vz: v[2], b: m.b }; this.etat = "vol"; this.fin = now + 120; this.volMax = now + 4000; this.avant = this.ici; this.acte = ACTE.saute;
      if (m.par === "tremplin") this.P.dit("tremplin", { s: "cochon", i: m.i });
    } else { this.chemin = { L: [...m.via, p], k: 0, b: m.b }; if (T.x === "distrait" && Math.random() < .12) { const l = d2(p[0], p[2], c.x, c.z) || 1; this.chemin.L = [[c.x + (p[0] - c.x) / l * 30, p[1], c.z + (p[2] - c.z) / l * 30]]; } }
    return true;
  }
  /** Acculé : il fonce dans le plus grand trou entre les joueurs. C'est là qu'on l'attrape. */
  perce(L, now) {
    const c = this.c; let m = -1, ma = 0; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; if (!this.degage(c.x + Math.sin(a) * 1.5, c.z + Math.cos(a) * 1.5)) continue; let e = 9; for (const q of L) if (q.d < 7) e = Math.min(e, Math.abs(ecartAngle(Math.atan2(q.x - c.x, q.z - c.z), a)) * (q.d < 2 ? .6 : 1)); if (e > m) { m = e; ma = a; } }
    c.vx = Math.sin(ma) * 9; c.vz = Math.cos(ma) * 9; this.etat = "feinte"; this.fin = now + 420; this.feinte = { t: 0, x: Math.sin(ma) * 1.5, z: Math.cos(ma) * 1.5 }; this.acte = ACTE.galope; this.chemin = null; this.ici = -1;
  }
  bluffe(j, now, dt) {
    const c = this.c, B = this.bl, t = now - B.t; if (!j || now > this.fin) { this.etat = "moulin"; this.fin = now + 200; this.acte = ACTE.moulin; return; }
    const d = d2(j.x, j.z, c.x, c.z); this.vers(j, dt);
    if (t < 500) { c.vx = c.vz = 0; this.acte = ACTE.bluffe; }
    else if (!B.stop && d > 2.4 && d2(c.x, c.z, B.x, B.z) < 2.2) { c.vx = (j.x - c.x) / d * 7.5; c.vz = (j.z - c.z) / d * 7.5; this.acte = ACTE.galope; }
    else { if (!B.stop) { B.stop = now; } this.acte = ACTE.derape; c.vx *= .82; c.vz *= .82; if (now - B.stop > 260) { this.etat = "fuit"; this.pointe = now + K.pointeMs; this.acte = ACTE.galope; } }
  }
  replace(L, now) {
    let m = 0, md = -1; for (let i = 0; i < this.pts.length; i++) { const p = this.pts[i]; let d = 99; for (const q of L) d = Math.min(d, d2(p[0], p[2], q.x, q.z)); if (d > md) { md = d; m = i; } }
    const p = this.pts[m], lib = this.libre; this.pose(p[0], p[1], p[2], this.ry); this.libre = lib; this.alerte = true; this.vu = now; this.P.dit("poof", { x: p[0], y: p[1], z: p[2] });
  }
}
module.exports = { Cerveau };
