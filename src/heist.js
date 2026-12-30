// Mode BRAQUAGE (serveur) : une équipe de 1 à 4 joueurs s'infiltre dans un lieu gardé et vide le butin dans ses sacs.
// Le serveur décide de tout : rondes, vision, bruits, assommage, étranglement, corps découverts, caméras, lasers, alarme.
// Règle d'or : un garde n'est jamais sûr de lui tout de suite. Une fois sûr, il sort son arme ; s'il tire, l'alarme sonne et c'est
// perdu. Tout ce qui l'arrête avant ce coup de feu sauve la partie.
const { matchMaker } = require("colyseus");
const H = require("../shared/heist");
const C = require("./combat");
const { Nav } = require("./heist-nav");
const registry = require("./registry");
const { clamp, BRUIT, PRISE, SERRURE, ANIM_ID } = H;
const { hitboxes } = require("../shared/aim");

const ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const pick = (l, r) => l[Math.floor(r() * l.length)];
const r2 = v => Math.round(v * 100) / 100;
const PAS = 1.28, CURIEUX = 1.9, INQUIET = 2.5, COURSE = 3.9, TOUR = 4.2;
const POSTES = new Set(["idle", "garde", "croise", "ennui"]); // au poste : il tourne lentement la tête et le buste
const DEBOUT = new Set(["assis", "clavier", "ecrans", "dort"]);

class Heist {
  constructor(room, o = {}) {
    this.room = room; this.M = room.M; this.D = room.M.data.heist; this.nav = Nav.of(room.M);
    this.infini = !!o.infini; this.level = 1; this.diff = this.infini ? H.diffOf(1) : clamp(Math.round(Number(o.diff) || 1), 1, 5);
    this.run = null; this.seed = (Math.random() * 2 ** 31) | 0; this.lieu = this.M.id.replace(/^heist-/, "");
    this.phase = "attente"; this.t0 = Date.now(); this.crew = new Map(); this.guards = []; this.bodies = []; this.grabs = new Map(); this.holds = new Map(); this.objSeq = 0;
    this.stats = { morts: 0, ko: 0, soupcons: 0, corps: 0, tirs: 0, valeur: 0 }; this.ended = false; this.votes = new Set(); this.offers = new Map(); this.picked = new Set(); this.trips = 0;
    this.camOff = 0; this.reserve = new Map(); this.tickN = 0; this.marks = new Map();
    this.setup();
    this.bind();
  }
  /** Tournée : la salle précédente donne l'étage, les vies, le score et les atouts (jamais le jeu). */
  carry(run) { this.run = run; this.infini = true; this.level = run.level; this.diff = H.diffOf(run.level); this.seed = run.seed * 131 + run.level * 7 + run.essai; this.setup(); }

  // ---------- mise en place ----------
  setup() {
    const rnd = this.rnd = H.mulberry(this.seed), D = this.D, P = this.P = H.params(this.diff);
    if (this.infini && !this.run) this.run = { seed: this.seed & 0xffffff, level: 1, vies: H.TOURNEE.vies, score: 0, essai: 0, atouts: {}, faits: 0 };
    this.guards = []; this.bodies = []; this.caches = [];
    const plan = D.gardes.filter((g, i) => (g.d || 1) + (g.d > 1 && i % 2 ? 0.9 : g.d > 2 ? 0.5 : 0) <= this.diff + 0.001); // le personnel arrive petit à petit : la moitié de chaque vague attend la difficulté suivante
    for (const def of plan) this.addGuard(def);
    for (const g of this.guards) if (g.def.duo) g.duo = this.guards.find(o => o.def.id === g.def.duo) || null;
    for (let i = 0; i < P.renforts; i++) { // rondes supplémentaires, au hasard dans tout le lieu
      const near = pick(D.gardes, rnd), p = this.nav.random(rnd, null, D.entrees[0].p, 1e9), safe = p && D.entrees.every(e => Math.hypot(e.p[0] - p[0], e.p[2] - p[2]) > 14);
      if (safe) this.addGuard({ id: "r" + i, look: near.look, hasard: 26, poste: [...p, rnd() * 6.28] });
    }
    for (const g of this.guards) if (!g.def.sansCasque && g.arme !== "none" && rnd() < P.casques) g.casque = true;
    this.loot = D.butin.map((b, i) => ({ i, def: b, k: b.k, t: b.t || H.BUTIN[b.k].t, v: b.v || H.BUTIN[b.k].v, on: (b.d || 1) + (b.d > 1 && i % 2 ? 0.9 : 0) <= this.diff + 0.001, by: "" }));
    this.objs = D.objets.map((b, i) => ({ id: i, k: b.k, p: b.p.slice(), on: true })); this.objSeq = this.objs.length;
    this.cams = (D.cameras || []).filter(c => (c.d || 2) <= this.diff + 0.001).map((c, i) => ({ i, c, g: new Map(), see: 0, on: true, tir: 0, off: 0 }));
    this.lasers = (D.lasers || []).filter(l => (l.d || 3) <= this.diff + 0.001).map((l, i) => ({ i, l, off: 0, last: 0 }));
    this.locks = new Map(); for (const d of this.M.data.doors || []) if (d.lock && (d.lockD || 1) <= this.diff + 0.001) this.locks.set(d.id, { id: d.id, type: d.lock, x: d.x, y: d.y || 0, z: d.z, open: false });
    this.badge = false; this.guards.filter(g => g.def.carte).forEach(g => { g.carte = true; });
    this.zones = D.zones || [];
    for (const d of this.M.data.doors || []) { const pr = this.room.props?.get(d.id); if (pr) pr.alive = !d.ouverte; }
    if (this.room.state.doors != null && this.room.doorList) this.room.state.doors = this.room.doorList.map(d => (d.ouverte ? "1" : "0")).join("");
  }
  addGuard(def) {
    const rnd = this.rnd, L = def.look, route = def.route ? def.route.map(q => q.slice()) : null, s = route ? route[0] : def.poste;
    const g = { i: this.guards.length, def, look: L, seed: def.graine ?? Math.floor(rnd() * 900) + 1, x: s[0], y: s[1], z: s[2], ry: s[3] ?? rnd() * 6.28, tete: 0, anim: "idle", st: "ronde", g: new Map(), see: 0, cible: "", hp: 100,
      arme: def.arme ?? (this.D.armes?.[L] || "pistol"), out: "", path: null, wait: 0, k: 0, dir: 1, route, legs: def.legs || null, act: def.act || "", home: [s[0], s[1], s[2], s[3] ?? 0], phase: rnd() * 10, look2: null, until: 0, calm: 0, say: 0, hist: [], mark: 0, sent: "", gc: 0, holder: "", casque: !!def.casque, carte: !!def.carte, hidden: false, nerv: 0, lampe: !!def.lampe };
    this.guards.push(g); return g;
  }
  bind() {
    const R = this.room, on = (k, fn) => R.onMessage(k, (c, m) => { const p = R.state.players.get(c.sessionId); if (p && !p.spec) fn(c, m ?? {}, p); });
    on("h:ready", (c, m) => this.onReady(c, m));
    on("h:hit", (c, m, p) => { R.flushMovement(c); this.onHit(c, p, m); });
    on("h:grab", (c, m, p) => { R.flushMovement(c); this.onGrab(c, p, m); });
    on("h:spam", (c, n) => this.onSpam(c.sessionId, Number(n) || 1));
    on("h:hold", (c, m, p) => { R.flushMovement(c); this.onHold(c, p, m); });
    on("h:stop", c => this.stopHold(c.sessionId));
    on("h:take", (c, i, p) => this.onTake(c, p, Number(i)));
    on("h:throw", (c, m, p) => { R.flushMovement(c); this.onThrow(c, p, m); });
    on("h:body", (c, m, p) => { if (Number.isFinite(m.ry)) p.ry = m.ry; this.dropBody(c.sessionId, p); });
    on("h:mark", (c, i, p) => this.onMark(c, p, Number(i)));
    on("h:jam", (c, m, p) => this.onJam(c, p));
    on("h:perk", (c, id) => this.onPerk(c, String(id)));
    on("h:next", (c, m) => this.onNext(c, m));
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") on("debug:heist", (c, m) => { // tests en local uniquement
      if (m.win) { for (const l of this.loot) l.by = c.sessionId; this.stats.valeur = 1e5; this.end(true); }
      if (m.freeze != null) this.frozen = !!m.freeze; if (m.god != null) this.god = !!m.god; if (m.blind != null) this.blind = !!m.blind;
      if (m.guard != null) { const g = this.guards[m.guard], p = R.state.players.get(c.sessionId); if (g) { g.x = p.x + Math.sin(p.ry) * (m.dist || 2); g.z = p.z + Math.cos(p.ry) * (m.dist || 2); g.y = p.y; g.ry = m.face ? p.ry + Math.PI : p.ry; g.path = null; g.wait = Date.now() + 60000; } }
      if (m.tp) { const p = R.state.players.get(c.sessionId); Object.assign(p, { x: m.tp[0], y: m.tp[1], z: m.tp[2], ry: m.tp[3] || 0 }); c.send("spawn", { x: m.tp[0], y: m.tp[1], z: m.tp[2], ry: m.tp[3] || 0 }); }
      if (m.qui != null) { const p = R.state.players.get(c.sessionId), g = this.guards[m.qui], n = this.nearest(p, 2.05, 1.1); c.send("h:dbg", { p: [p.x, p.y, p.z, p.ry], g: [g.x, g.y, g.z, g.ry], st: g.st, n: n && [n.g.i, n.dos], libre: this.libre([p.x, p.y + 1.2, p.z], [g.x, g.y + 1.2, g.z]) }); }
      if (m.badge) { this.badge = true; this.ev("badgepris", { i: 0, s: c.sessionId }); }
      if (m.level && this.run) { this.run.level = m.level; } if (m.vies && this.run) this.run.vies = m.vies;
    });
  }
  tell(k, m, except) { this.room.broadcast(k, m, except ? { except } : undefined); }
  ev(k, m = {}) { this.tell("h:e", { k, ...m }); }
  to(sid, k, m) { this.room.clientOf(sid)?.send(k, m); }
  has(sid, id) { return !!this.crew.get(sid)?.at.includes(id); }

  // ---------- joueurs ----------
  onJoin(client, acc, p) {
    const garde = this.garder(acc.id), at = this.run ? (this.run.atouts[acc.id] || []).slice() : garde?.at || [];
    p.team = 0; const n = this.crew.size;
    this.crew.set(client.sessionId, { acc, ready: false, entree: n % this.D.entrees.length, objs: [], ...garde, at, porte: null });
    if (garde) for (const m of [this.offers, this.fini, this.reserve]) if (m?.has(garde.sid)) { m.set(client.sessionId, m.get(garde.sid)); m.delete(garde.sid); }
    if (garde && this.picked.delete(garde.sid)) this.picked.add(client.sessionId);
    const e = this.D.entrees[n % this.D.entrees.length].p; Object.assign(p, { x: e[0] + (n % 2) * 0.8 - 0.4, y: e[1], z: e[2] + (n > 1 ? 0.8 : 0), ry: e[3] || 0 });
  }
  /** Page rechargée ou coupure trop longue : son butin, son atout, ses objets, ses balles et son bilan l'attendent. */
  garder(id) {
    for (const [sid, c] of this.crew) if (c.acc.id === id) return { sid, at: c.at, entree: c.entree, objs: c.objs, butin: c.butin, n: c.n, ko: c.ko, jam: c.jam };
    const g = this.partis?.get(id); this.partis?.delete(id); return g;
  }
  kit(p, sid) { this.room.setSlot(p, 0, "pistol_sil", 0, null, 1, sid); p.sl = 0; if (!this.reserve.has(sid)) this.reserve.set(sid, this.P.reserve + (this.has(sid, "chargeur") ? 10 : 0)); this.to(sid, "h:ammo", this.reserve.get(sid)); }
  /** Connexion coupée : son corps est lâché, sa prise est figée, et les gardes ne le voient plus en attendant son retour. */
  onDrop(sid) { const c = this.crew.get(sid); if (!c) return; c.absent = true; this.stopHold(sid); this.dropBody(sid, this.room.state.players.get(sid)); }
  onLeave(sid) {
    const G = this.grabs.get(sid); if (G && this.phase === "live") { this.tell("h:fin", { s: sid, i: G.g.i, ok: 1 }); this.down(G.g, "etrangle", sid, Date.now()); } // parti en pleine prise : l'équipe n'est pas punie
    this.release(sid, true); this.stopHold(sid); const p = this.room.state.players.get(sid); this.dropBody(sid, p);
    const c = this.crew.get(sid); if (c && ![...this.crew].some(([s, o]) => s !== sid && o.acc.id === c.acc.id)) (this.partis ||= new Map()).set(c.acc.id, this.garder(c.acc.id));
    this.crew.delete(sid); this.votes.delete(sid);
    this.tell("h:crew", this.crewView()); if (this.phase === "plan") this.checkReady(); if (this.ended) { this.tell("h:votes", { n: this.votes.size, t: this.crew.size }); this.checkNext(); }
  }
  crewView() { const out = {}; for (const [sid, c] of this.crew) out[sid] = { r: c.ready ? 1 : 0, e: c.entree, at: c.at }; return out; }
  /** Tout ce qu'il faut pour (re)construire l'écran : à l'arrivée et après une reconnexion. */
  sync(client) {
    const now = Date.now(), sid = client.sessionId, moi = this.crew.get(sid); if (moi) moi.absent = false; if (this.phase === "attente") { this.phase = "plan"; this.planEnd = now + 90000; }
    client.send("h:init", { phase: this.phase, d: this.diff, lieu: this.lieu, level: this.level, inf: this.infini ? 1 : 0, run: this.run ? { vies: this.run.vies, score: this.run.score } : null, t: now - this.t0, left: this.planEnd ? this.planEnd - now : 0, crew: this.crewView(),
      guards: this.guards.map(g => ({ l: g.look, s: g.seed, w: g.arme, c: g.casque ? 1 : 0, k: g.carte ? 1 : 0, f: g.lampe ? 1 : 0, p: this.snap(g), out: g.out, h: g.hidden ? 1 : 0, rt: this.phase === "plan" ? g.route?.map(q => [q[0], q[1], q[2]]) || null : null })),
      loot: this.loot.map(l => (l.on ? l.by ? 2 : 1 : 0)), objs: this.objs.filter(o => o.on).map(o => [o.id, o.k, ...o.p.map(r2)]), cams: this.cams.map(c => [this.D.cameras.indexOf(c.c), c.on ? 1 : 0]), lasers: this.lasers.map(l => this.D.lasers.indexOf(l.l)),
      locks: [...this.locks.values()].map(l => [l.id, l.type, l.open ? 1 : 0]), badge: this.badge ? 1 : 0, reserve: this.reserve.get(client.sessionId) || 0, objsMe: this.crew.get(client.sessionId)?.objs || [], since: this.start ? now - this.start : 0,
      porte: [...this.crew].filter(([, c]) => c.porte).map(([s, c]) => [s, c.porte.g.i]), caches: this.caches, noir: Math.max(0, this.camOff - now) });
    for (const [s, G] of this.grabs) client.send("h:prise", this.prise(s, G)); if (this.phase === "alarme") client.send("h:alarme", this.cause);
    if (this.fini) client.send("h:fini", this.fini.get(sid) || { ...this.fini.get(""), spec: !moi });
    if (this.suite && registry.rooms.has(this.suite)) client.send("h:suite", { id: this.suite }); // l'équipe est déjà partie au braquage suivant
    this.tell("h:crew", this.crewView());
  }
  onReady(client, m) {
    const c = this.crew.get(client.sessionId); if (!c || this.phase !== "plan") return;
    if (Number.isInteger(m.e) && this.D.entrees[m.e]) c.entree = m.e;
    if (!this.run && (m.at === null || typeof m.at === "string")) { const A = m.at && H.BY_ATOUT.get(m.at); c.at = A && !A.tournee && this.unlocked(c.acc, A) ? [A.id] : []; }
    if (m.r != null) c.ready = !!m.r;
    this.tell("h:crew", this.crewView()); this.checkReady();
  }
  unlocked(acc, A) { return !A.min || (acc.heist?.stars || 0) >= A.min; }
  checkReady() { const l = [...this.crew.keys()].filter(sid => !this.room.state.players.get(sid)?.loading); if (l.length && l.length === this.crew.size && l.every(sid => this.crew.get(sid).ready)) this.go(); }
  go() {
    if (this.phase !== "plan") return; const now = Date.now(), taken = {};
    this.phase = "live"; this.start = now; this.nextSnap = 0; H.equipe(this.P, this.crew.size);
    for (const [sid, c] of this.crew) {
      const p = this.room.state.players.get(sid), E = this.D.entrees[c.entree], n = taken[c.entree] = (taken[c.entree] || 0) + 1, s = [[0, 0], [0.9, 0], [-0.9, 0], [0, -0.9]][(n - 1) % 4], ry = E.p[3] || 0;
      const x = E.p[0] + Math.cos(ry) * s[0] - Math.sin(ry) * s[1], z = E.p[2] - Math.sin(ry) * s[0] - Math.cos(ry) * s[1];
      Object.assign(p, { x, y: E.p[1], z, ry }); this.room.history.delete(sid); this.room.bursts.delete(sid);
      this.reserve.delete(sid); this.kit(p, sid); this.room.refreshWeapon(sid); if (c.at.includes("poches")) c.objs.push("reveil");
      this.to(sid, "h:objs", c.objs); this.to(sid, "spawn", { x, y: E.p[1], z, ry });
    }
    if ([...this.crew.values()].some(c => c.at.includes("repere"))) for (const g of this.guards) g.mark = now + 25000;
    this.tell("h:go", { t: now - this.t0, mark: this.guards.some(g => g.mark) ? 25000 : 0 });
  }

  // ---------- boucle ----------
  step(dt, now) {
    this.tickN++;
    if (this.phase === "plan" && now > this.planEnd) this.go();
    if (this.phase === "alarme" && now >= this.alarmEnd) return this.end(false);
    if (this.phase !== "live" && this.phase !== "plan") return;
    if (!this.frozen) for (const g of this.guards) if (!g.out) this.move(g, dt, now);
    if (this.phase === "live") {
      for (const g of this.guards) if (!g.out && g.st !== "saisi" && (this.tickN + g.i) % 3 === 0) this.watch(g, dt * 3, now);
      if (this.tickN % 3 === 0) { this.watchCams(dt * 3, now); this.checkLasers(now); this.footsteps(now); }
      this.stepGrabs(dt, now); this.stepHolds(now);
      for (const g of this.guards) if (g.st === "alerte" && !g.out && now >= g.fire) { this.fire(g, now); break; }
    }
    for (const g of this.guards) if (!g.out && this.tickN % 2 === 0) { if (g.hist.length > 14) g.hist.shift(); g.hist.push([now, g.x, g.y, g.z]); }
    if (this.tickN % 2 === 0) this.send(now);
  }
  snap(g) { return [Math.round(g.x * 100), Math.round(g.y * 50), Math.round(g.z * 100), Math.round((g.ry + g.tete * 0.0) * 100), ANIM_ID[g.anim] ?? 0, H.ETATS.indexOf(g.out ? "hors" : g.st), Math.round(g.see * 100), Math.round(g.tete * 50)]; }
  send(now) {
    const out = [now - this.t0];
    for (const g of this.guards) { const s = this.snap(g), k = s.join(); if (k === g.sent) continue; g.sent = k; out.push(g.i, ...s); }
    if (out.length > 1 || this.tickN % 30 === 0) this.tell("h:s", out);
    if (this.phase === "live" && this.tickN % 4 === 0) for (const [sid, c] of this.crew) { // qui me voit ?
      const l = []; for (const g of this.guards) { const v = g.g.get(sid); if (!g.out && v > 0.02) l.push(g.i, Math.round(v * 100)); } for (const q of this.cams) { const v = q.g.get(sid); if (v > 0.02) l.push(-1 - q.i, Math.round(v * 100)); }
      if (l.length || c.seen) { this.to(sid, "h:see", l); c.seen = l.length > 0; }
    }
  }

  // ---------- déplacements ----------
  move(g, dt, now) {
    if (g.st === "saisi") return;
    if (g.st === "alerte") { const t = this.point(g); if (t) this.face(g, Math.atan2(t[0] - g.x, t[2] - g.z), dt, 9); g.tete = 0; g.anim = now > g.fire - 900 || g.fire - g.det < 1100 ? "degaine" : "surpris"; return; }
    if (g.st === "suspect") {
      if (g.look2) this.face(g, Math.atan2(g.look2[0] - g.x, g.look2[2] - g.z), dt, 3.4); g.tete *= 0.9; g.anim = "suspect";
      if (now < g.until) return;
      if (g.vient) { g.vient = false; this.investigate(g, g.look2, now); return; }
      this.calm(g, now); return;
    }
    if (g.st === "cherche") {
      if (g.path) { g.anim = "walk"; if (this.follow(g, g.trouve ? INQUIET : CURIEUX, dt, now)) { g.path = null; g.until = now + this.P.fouille * 1000 * (0.8 + this.rnd() * 0.5); g.turn = 0; } else { g.tete = Math.sin(now / 420 + g.phase) * 0.5; return; } }
      g.anim = "cherche"; if (now > g.turn) { g.turn = now + 1100 + this.rnd() * 900; g.want = g.ry + (this.rnd() < 0.5 ? -1 : 1) * (0.7 + this.rnd() * 1.5); }
      this.face(g, g.want, dt, 2.6); g.tete = Math.sin(now / 500 + g.phase) * 0.35;
      if (now < g.until) return;
      if (g.tour > 0) { g.tour--; const p = this.nav.random(this.rnd, g.y, [g.x, g.y, g.z], 9); if (p) { this.goto(g, p); if (g.path) { g.until = 0; return; } } }
      this.say(g, "rien", now); this.calm(g, now); return;
    }
    // ronde : on rentre d'abord à sa place si on s'en est écarté
    if (g.retour) { g.anim = "walk"; g.tete = Math.sin(now / 900 + g.phase) * 0.28; if (!g.path || this.follow(g, PAS, dt, now)) { g.path = null; g.retour = false; if (!g.route && !g.def.hasard) g.face = g.home[3]; } return; }
    if (g.route) return this.patrol(g, dt, now);
    if (g.def.hasard) return this.wander(g, dt, now);
    const a = g.act || "garde"; g.anim = a; let yaw = g.home[3];
    if (g.duo && !g.duo.out && g.duo.st === "ronde" && !g.duo.retour) yaw = Math.atan2(g.duo.x - g.x, g.duo.z - g.z); else if (g.duo && (g.duo.out || g.duo.st !== "ronde") && a === "discute") { g.anim = "garde"; yaw += Math.sin(now / 2600 + g.phase) * 0.8; }
    if (POSTES.has(g.anim)) { const T = 9.5, u = ((now / 1000 + g.phase) % T) / T, k = Math.sin(u * Math.PI * 2); yaw += clamp(k * 1.5, -1, 1) * (g.def.balaye ?? 0.62); g.tete = clamp(Math.sin(u * Math.PI * 4 + 1) * 0.4, -0.3, 0.3); } else g.tete = Math.sin(now / 1500 + g.phase) * 0.12;
    this.face(g, yaw, dt, 1.5);
  }
  patrol(g, dt, now) {
    if (g.wait > now) { const q = g.route[g.k]; g.anim = q[4] || "garde"; const yaw = q[5] ?? g.ry; this.face(g, yaw + (H.DISTRAIT.has(g.anim) ? 0 : Math.sin(now / 900 + g.phase) * 0.55), dt, 2.2); g.tete = Math.sin(now / 700 + g.phase) * 0.3; return; }
    if (!g.path) {
      const n = g.route.length; let k = g.k + g.dir;
      if (g.def.boucle === false) { if (k >= n || k < 0) { g.dir = -g.dir; k = g.k + g.dir; } } else k = (k + n) % n;
      if (this.rnd() < this.P.hasard * 0.25 && n > 2) { g.dir = -g.dir; k = g.def.boucle === false ? clamp(g.k + g.dir, 0, n - 1) : (g.k + g.dir + n) % n; }
      const leg = g.legs && (g.dir > 0 ? g.legs[g.k] : g.legs[k]); g.to = k;
      if (leg && k !== g.k) { const pts = g.dir > 0 ? leg : leg.slice().reverse().slice(1).concat([g.route[k]]); g.path = pts.map(p => p.slice(0, 3)); g.pi = 0; } else this.goto(g, g.route[k]);
      if (!g.path) { g.k = k; g.wait = now + 1000; return; }
    }
    g.anim = g.def.marche || "walk"; g.tete = Math.sin(now / 800 + g.phase) * 0.36;
    if (this.follow(g, g.def.pas || PAS, dt, now)) { g.path = null; g.k = g.to; const q = g.route[g.k]; if (q[3]) g.wait = now + q[3] * 1000 * (0.75 + this.rnd() * 0.6); }
  }
  wander(g, dt, now) {
    if (g.wait > now) { g.anim = "garde"; this.face(g, g.want ?? g.ry, dt, 1.8); g.tete = Math.sin(now / 700 + g.phase) * 0.4; if (now > (g.turn || 0)) { g.turn = now + 1600; g.want = g.ry + (this.rnd() - 0.5) * 2.6; } return; }
    if (!g.path) { const p = this.nav.random(this.rnd, null, g.home, g.def.hasard); if (p) this.goto(g, p); if (!g.path) { g.wait = now + 1200; return; } }
    g.anim = "walk"; g.tete = Math.sin(now / 800 + g.phase) * 0.36; if (this.follow(g, PAS, dt, now)) { g.path = null; g.wait = now + 1500 + this.rnd() * 4000; }
  }
  goto(g, p) { const l = this.nav.path(g.x, g.y, g.z, p[0], p[1], p[2]); g.path = l && l.length ? l : null; g.pi = 0; }
  face(g, yaw, dt, w = TOUR) { const d = ang(yaw, g.ry); g.ry += clamp(d, -w * dt, w * dt); if (g.ry > Math.PI) g.ry -= 2 * Math.PI; else if (g.ry < -Math.PI) g.ry += 2 * Math.PI; return Math.abs(d); }
  /** Avance le long du chemin ; ouvre les portes devant lui et les referme derrière. true : arrivé. */
  follow(g, v, dt, now) {
    let left = v * dt;
    while (left > 1e-6) {
      const q = g.path[g.pi]; if (!q) return true;
      const dx = q[0] - g.x, dz = q[2] - g.z, d = Math.hypot(dx, dz);
      if (d < 0.06) { g.y = q[1]; g.pi++; if (g.pi >= g.path.length) return true; continue; }
      const off = this.face(g, Math.atan2(dx, dz), dt, v > 1.6 ? 6 : TOUR); if (off > 1.2) return false; // il se tourne avant de repartir
      if (this.doorAhead(g, dx / d, dz / d, now)) return false;
      const s = Math.min(left, d); g.x += dx / d * s; g.z += dz / d * s; g.y += (q[1] - g.y) * s / d; left -= s;
    }
    return false;
  }
  doorAhead(g, ux, uz, now) {
    for (const d of this.room.doorList) {
      if (Math.abs((d.y || 0) - g.y) > 1.2) continue; const dx = d.x - g.x, dz = d.z - g.z; if (dx * dx + dz * dz > 2.4) continue;
      const pr = this.room.props.get(d.id), along = dx * ux + dz * uz;
      if (pr.alive && along > 0 && along < 1.15 && Math.abs(dx * uz - dz * ux) < d.w * 0.6) { if (this.room.toggleDoor(d.id, "", false)) { g.porte = now + 260; (this.closing ||= new Map()).set(d.id, now + 2300); } return now < (g.porte || 0) || pr.alive; }
    }
    if (this.closing?.size) for (const [id, t] of this.closing) if (now > t) { this.closing.delete(id); const pr = this.room.props.get(id); if (pr && !pr.alive && !this.room.toggleDoor(id, "", false)) this.closing.set(id, now + 900); }
    return now < (g.porte || 0);
  }

  // ---------- vision ----------
  sombre(x, y, z) { for (const q of this.zones) if (q.sombre && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y >= q.y0 - 0.5 && y < q.y1) return true; return false; }
  /** Le regard passe-t-il ? (le verre et les grillages laissent voir) */
  libre(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d); if (len < 0.05) return true; d[0] /= len; d[1] /= len; d[2] /= len;
    for (const x of this.room.boxes.alongRay(a, d, len)) { if (x.pass || x.mat === "glass" || (x.id && !this.room.alive(x.id))) continue; const h = C.rayBox(a, d, x); if (h && h.t < len - 0.04) return false; }
    return true;
  }
  eye(g) { return [g.x + Math.sin(g.ry) * 0.12, g.y + (DEBOUT.has(g.anim) ? 1.24 : H.EYE), g.z + Math.cos(g.ry) * 0.12]; }
  /** Point visible dans le cône du garde ? Renvoie { d, a } (distance, écart au regard) ou null. */
  cone(g, x, z, y, wide = 1) {
    const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), busy = H.DISTRAIT.has(g.anim), P = this.P, far = P.vue * (busy ? 0.55 : 1) * wide;
    if (d > far || Math.abs(y - g.y) > 6) return null; if (g.anim === "dort") return d < 1.2 ? { d, a: 1 } : null;
    const a = Math.abs(ang(Math.atan2(dx, dz), g.ry + g.tete)) / (P.angle * (busy ? 0.62 : 1)); return a <= 1 ? { d, a } : d < 2.6 && a < 1.5 ? { d, a: 1, near: true } : null;
  }
  watch(g, dt, now) {
    const P = this.P, E = this.eye(g); let best = 0, who = "";
    for (const [sid, c] of this.crew) {
      const p = this.room.state.players.get(sid); let v = g.g.get(sid) || 0, rate = 0;
      if (p && !p.dead && !p.spec && !p.loading && !c.absent && !this.god && !this.blind) {
        const k = this.cone(g, p.x, p.z, p.y);
        if (k) {
          const S = H.STANCE[H.stanceOf(p.anim)], hd = this.libre(E, [p.x, p.y + S.head, p.z]), ch = this.libre(E, [p.x, p.y + S.chest, p.z]), seen = (hd ? 0.55 : 0) + (ch ? 0.45 : 0);
          if (seen) rate = H.vitesseJauge(P, k.d, Math.min(1, k.a), seen * (k.near ? 0.5 : 1), { anim: p.anim, speed: c.v || 0, sombre: !g.lampe && this.sombre(p.x, p.y, p.z), k: (c.at.includes("sombre") ? 0.75 : 1) * (now < g.nerv ? 1.25 : 1) * (c.porte ? 1.25 : 1) });
        }
      }
      if (rate > 0) { v = Math.min(1, v + rate * dt); g.vuAt = now; g.vu = [p.x, p.y, p.z]; }
      else if (now - (g.vuAt || 0) > H.VISION.oubli * 1000) v = Math.max(0, v - (g.st === "ronde" ? H.VISION.baisse * 1.4 : H.VISION.baisse * 0.6) * dt);
      if (v > 0) g.g.set(sid, v); else g.g.delete(sid);
      if (v > best) { best = v; who = sid; }
    }
    g.see = Math.max(best, g.st === "ronde" ? 0 : Math.min(best, 1), g.gc);
    // corps d'un collègue
    let body = null, k0 = 0;
    for (const b of this.bodies) if (!b.hidden && !b.vu) { const k = this.cone(g, b.x, b.z, b.y, 0.72); if (k && !k.near && this.libre(E, [b.x, b.y + 0.35, b.z]) && !(this.sombre(b.x, b.y, b.z) && !g.lampe && k.d > 5)) { body = b; k0 = k.d; break; } }
    if (body && g.st !== "alerte") { g.gc = Math.min(1, g.gc + dt / 0.85); g.see = Math.max(g.see, g.gc); if (g.gc >= 1 && !g.trouve) { g.trouve = { b: body, t: now + P.approche * 1000 }; body.vu = true; if (k0 > 3.2) { this.say(g, "corps", now, true); this.suspect(g, [body.x, body.y, body.z], now, 550, true); } } } else if (g.gc > 0) g.gc = Math.max(0, g.gc - dt * 0.5);
    if (g.st === "alerte") return;
    if (g.trouve) { // il s'approche du corps : tant qu'il n'est pas dessus, on peut encore le faire taire, ou faire disparaître le corps
      const T = g.trouve, b = T.b, d = Math.hypot(b.x - g.x, b.z - g.z); g.see = g.gc = 1;
      if (b.hidden || (b.holder && !this.libre(E, [b.x, b.y + 0.9, b.z]))) { g.trouve = null; g.gc = 0.4; b.vu = false; }
      else if (now >= T.t || d < 2.3) { this.stats.corps++; return this.alert(g, "corps", now, "", P.corps, [b.x, b.y, b.z]); }
    }
    if (best >= 1) return this.alert(g, "vu", now, who, P.degaine + (this.has(who, "sangfroid") ? 0.5 : 0));
    if (!g.trouve && g.vuAt === now && best > H.VISION.suspect) {
      if (g.st === "ronde") { this.suspect(g, g.vu, now, 1900, best > H.VISION.vient); this.say(g, "vu", now); }
      else if (g.st === "suspect") { g.look2 = g.vu; g.until = Math.max(g.until, now + 900); if (best > H.VISION.vient) g.vient = true; }
      else if (g.st === "cherche") { g.look2 = g.vu; if (best > H.VISION.vient && now > (g.re || 0)) { g.re = now + 900; this.goto(g, g.vu); } else if (!g.path) this.face(g, Math.atan2(g.vu[0] - g.x, g.vu[2] - g.z), dt, 5); }
    }
  }
  suspect(g, at, now, ms, come) { if (g.st === "ronde") this.stats.soupcons++; g.st = "suspect"; g.look2 = at.slice(); g.until = now + ms; g.vient = !!come; g.path = null; g.nerv = now + 30000; }
  investigate(g, at, now) { this.goto(g, at); g.st = "cherche"; g.tour = this.diff >= 2.2 ? (this.rnd() < 0.6 ? 1 : 2) : this.rnd() < 0.4 ? 1 : 0; g.until = 0; g.turn = 0; g.want = g.ry; if (!g.path) { g.until = now + 2500; } }
  calm(g, now) { g.st = "ronde"; g.look2 = null; g.path = null; g.nerv = now + 25000; for (const [k, v] of g.g) g.g.set(k, Math.min(v, 0.3)); const h = g.route ? g.route[g.k] : g.home; if (Math.hypot(h[0] - g.x, h[2] - g.z) > 0.5 || Math.abs(h[1] - g.y) > 0.5) { this.goto(g, h); g.retour = !!g.path; } }
  alert(g, cause, now, sid, secs, at = null) {
    if (g.out || g.st === "alerte" || this.phase !== "live") return;
    g.st = "alerte"; g.det = now; g.fire = now + secs * 1000; g.cible = sid; g.look2 = at; g.path = null; g.see = 1; g.cause = cause;
    this.ev("alerte", { i: g.i, ms: Math.round(secs * 1000), c: cause, s: sid || undefined }); this.noise(g.x, g.y, g.z, 7, "voix", now, g.i);
  }
  point(g) { const p = g.cible && this.room.state.players.get(g.cible); return p && !p.dead ? [p.x, p.y, p.z] : g.look2; }
  /** Il tire (ou sonne l'alarme) : tout le monde a entendu, c'est perdu. */
  fire(g, now) {
    g.anim = g.arme === "none" ? "crie" : "tire"; const p = g.cible && this.room.state.players.get(g.cible);
    this.ev("tir", { i: g.i, a: g.arme, s: g.cible || undefined }); this.alarm(g.cause === "vu" ? "vu" : g.cause, now, g, p);
  }
  alarm(cause, now, g = null, p = null) {
    if (this.phase !== "live") return; this.phase = "alarme"; this.alarmEnd = now + 3600; this.cause = { c: cause, g: g ? g.i : -1, z: g ? this.zoneOf(g.x, g.y, g.z) : "", p: p?.name || "" };
    for (const sid of [...this.grabs.keys()]) this.release(sid, true); for (const sid of this.holds.keys()) this.stopHold(sid);
    for (const o of this.guards) if (!o.out && o !== g) { o.anim = "run"; o.st = "alerte"; }
    this.tell("h:alarme", this.cause); this.send(now);
  }
  zoneOf(x, y, z) { let best = "", s = Infinity; for (const q of this.zones) if (q.nom && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && y >= q.y0 - 0.6 && y < q.y1) { const a = (q.x1 - q.x0) * (q.z1 - q.z0); if (a < s) { s = a; best = q.nom; } } return best; }

  // ---------- bruits ----------
  /** Un bruit : les plus proches viennent voir, les autres tournent la tête. kind « pas » : ne fait que rendre méfiant. */
  noise(x, y, z, r, kind, now, src = -1) {
    if (this.phase !== "live") return; const heard = [];
    for (const g of this.guards) {
      if (g.out || g.i === src || g.trouve || g.st === "alerte" || g.st === "saisi") continue; const dy = Math.abs(g.y - y), d = Math.hypot(g.x - x, g.z - z) + dy * 1.6; let R = r * this.P.ouie; if (g.anim === "dort") R *= 0.55;
      if (d > R) continue; const clear = this.libre(this.eye(g), [x, y + 0.6, z]); if (!clear && d > R * BRUIT.mur) continue;
      heard.push({ g, d, k: 1 - d / R });
    }
    heard.sort((a, b) => a.d - b.d);
    if (kind === "pas" || kind === "voix") { for (const { g, k } of heard) { if (g.st !== "ronde") continue; g.ouie = Math.min(1, (now - (g.ouieAt || 0) > 2500 ? 0 : g.ouie || 0) + 0.2 + 0.3 * k); g.ouieAt = now; if (g.ouie > 0.55) { g.ouie = 0; this.suspect(g, [x, y, z], now, 1700, kind === "pas" && k > 0.45); this.say(g, "bruit", now); } } return; }
    let n = 0; const max = kind === "objet" ? this.P.curieux : this.P.curieux + 1;
    for (const { g } of heard) { if (g.duo && heard.some(o => o.g === g.duo && o.g.i < g.i) && this.diff < 3) { this.suspect(g, [x, y, z], now, 2600, false); continue; }
      if (n < max) { n++; if (g.st === "cherche") { this.goto(g, [x, y, z]); g.until = 0; } else { this.suspect(g, [x, y, z], now, 650 + this.rnd() * 500, true); this.say(g, "objet", now); } } else if (g.st === "ronde") this.suspect(g, [x, y, z], now, 2400, false); }
  }
  footsteps(now) {
    for (const [sid, c] of this.crew) {
      const p = this.room.state.players.get(sid); if (!p || p.dead || p.spec || c.absent) continue; const dt = Math.max(0.05, (now - (c.pt || now - 100)) / 1000), v = c.px == null ? 0 : Math.hypot(p.x - c.px, p.z - c.pz) / dt;
      c.v = c.v == null ? v : c.v * 0.6 + v * 0.4; c.px = p.x; c.pz = p.z; c.pt = now;
      if (v < 0.6) continue; c.step = (c.step || 0) + v * dt; const st = H.stanceOf(p.anim), k = c.at.includes("feutre") ? 0.5 : 1;
      if (c.step < 1.9) continue; c.step = 0;
      const r = (st === "prone" ? 0 : st === "crouch" ? BRUIT.accroupi : v > 7.2 ? BRUIT.sprint : v > 4 ? BRUIT.course : BRUIT.marche) * k; if (r > 0.5) this.noise(p.x, p.y, p.z, r, "pas", now);
    }
  }

  // ---------- caméras et lasers ----------
  watchCams(dt, now) {
    if (!this.cams.length) return; const t = now - this.t0;
    for (const q of this.cams) {
      if (!q.on || now < q.off || now < this.camOff) { if (q.g.size) q.g.clear(); q.tir = 0; continue; }
      const c = q.c, yaw = H.camYaw(c, t); let best = 0, who = "";
      for (const [sid, m] of this.crew) { const p = this.room.state.players.get(sid); let v = q.g.get(sid) || 0, on = false;
        if (p && !p.dead && !p.spec && !m.absent && !this.god) { const S = H.STANCE[H.stanceOf(p.anim)], dx = p.x - c.p[0], dz = p.z - c.p[2], d = Math.hypot(dx, dz); on = d < H.CAMERA.portee && p.y < c.p[1] && Math.abs(ang(Math.atan2(dx, dz), yaw)) < H.CAMERA.angle && this.libre(c.p, [p.x, p.y + S.chest, p.z]); if (on) v = Math.min(1, v + dt / this.P.camera * (1.25 - 0.5 * d / H.CAMERA.portee) * S.k ** 0.5 * (m.at.includes("sombre") ? 0.75 : 1)); }
        if (!on) v = Math.max(0, v - dt * 0.5); if (v > 0) q.g.set(sid, v); else q.g.delete(sid); if (v > best) { best = v; who = sid; } }
      if (best >= 1 && !q.tir) { q.tir = now + H.CAMERA.tir; this.ev("cam", { i: q.i, ms: H.CAMERA.tir, s: who }); }
      if (q.tir && best < 0.35) { q.tir = 0; this.ev("camok", { i: q.i }); }
      if (q.tir && now >= q.tir) { q.tir = 0; const p = this.room.state.players.get(who); return this.alarm("camera", now, null, p); }
    }
  }
  breakCam(i, sid) { const q = this.cams[i]; if (!q?.on) return; q.on = false; q.tir = 0; q.g.clear(); this.ev("camcasse", { i, s: sid }); this.noise(q.c.p[0], q.c.p[1] - 2.4, q.c.p[2], BRUIT.camera, "objet", Date.now()); }
  checkLasers(now) {
    const t = now - this.t0;
    for (const q of this.lasers) {
      if (now < q.off || now < this.camOff || !H.laserOn(q.l, t)) continue; const { a, b } = q.l, ux = b[0] - a[0], uz = b[2] - a[2], uy = b[1] - a[1], L = ux * ux + uz * uz || 1;
      for (const [sid, c] of this.crew) { const p = this.room.state.players.get(sid); if (!p || p.dead || p.spec || c.absent || this.god) continue;
        const k = clamp(((p.x - a[0]) * ux + (p.z - a[2]) * uz) / L, 0, 1), dx = a[0] + ux * k - p.x, dz = a[2] + uz * k - p.z, y = a[1] + uy * k, st = H.stanceOf(p.anim), top = st === "prone" ? 0.42 : st === "crouch" ? 1.05 : 1.72;
        if (dx * dx + dz * dz > 0.085 || y < p.y + 0.04 || y > p.y + top || now < q.last) continue;
        q.last = now + 2500; this.trips++; this.ev("laser", { i: q.i, n: this.trips, s: sid }); if (this.trips > 1) return this.alarm("laser", now, null, p); this.noise(p.x, p.y, p.z, BRUIT.laser, "objet", now);
      } }
  }
  onJam(client, p) {
    const c = this.crew.get(client.sessionId), now = Date.now(); if (this.phase !== "live" || !c?.at.includes("brouilleur") || c.jam) return; c.jam = true;
    const near = (x, z) => Math.hypot(x - p.x, z - p.z) < 22; for (const q of this.cams) if (near(q.c.p[0], q.c.p[2])) q.off = now + 20000; for (const q of this.lasers) if (near((q.l.a[0] + q.l.b[0]) / 2, (q.l.a[2] + q.l.b[2]) / 2)) q.off = now + 20000;
    this.ev("jam", { s: client.sessionId, x: r2(p.x), z: r2(p.z), ms: 20000 });
  }

  // ---------- armes, crosse, étranglement ----------
  hitTargets(sid, out) {
    const at = Date.now() - Math.min(300, (this.room.rtt.get(sid) ?? 80) / 2 + 170);
    for (const g of this.guards) if (!g.out && g.holder !== sid) { let x = g.x, y = g.y, z = g.z; for (let k = g.hist.length - 1; k >= 0; k--) if (g.hist[k][0] <= at) { [, x, y, z] = g.hist[k]; break; } out.push({ sid: "h:" + g.i, hb: hitboxes({ x, y, z, anim: DEBOUT.has(g.anim) ? "crouch" : "walk", ry: g.ry }) }); }
    for (const q of this.cams) if (q.on) out.push({ sid: "h:c" + q.i, hb: { head: q.c.p, hr: 0.24, r: 0.01, y0: -99, y1: -98 } });
  }
  /** Balle silencieuse : une dans la tête, ou trois dans le corps. */
  damage(sid, id, amount, weapon, imp, head) {
    if (this.phase !== "live") return; if (id[0] === "c") return this.breakCam(Number(id.slice(1)), sid);
    const g = this.guards[Number(id)]; if (!g || g.out) return; const now = Date.now(), p = this.room.state.players.get(sid);
    if (head && g.casque) { g.casque = false; this.ev("casque", { i: g.i, s: sid }); if (g.st !== "alerte") this.alert(g, "touche", now, sid, 1.25); else g.fire = Math.max(g.fire, now + 500); return true; }
    g.hp -= head ? 100 : 34; if (g.hp <= 0) return this.down(g, head ? "tete" : "corps", sid, now, imp);
    this.ev("touche", { i: g.i, s: sid }); if (g.holder) this.release(g.holder, true); if (g.st !== "alerte") this.alert(g, "touche", now, sid, Math.max(0.8, this.P.degaine * 0.85)); else g.fire = Math.max(g.fire, Math.min(g.fire + 220, now + 900));
    if (p) p.dmgDealt += 34; return true;
  }
  /** Garde hors d'état de nuire. Ceux qui l'ont vu tomber dégainent. */
  down(g, how, sid, now, imp = null) {
    const c = this.crew.get(sid), p = this.room.state.players.get(sid); if (g.st === "alerte" || g.trouve) { g.trouve = null; for (const b of this.bodies) b.vu = false; } // il n'a prévenu personne : le corps peut être découvert par un autre
    g.out = how; g.st = "hors"; g.path = null; g.see = 0; g.g.clear(); g.anim = how === "tete" ? "mort_tete" : how === "corps" ? "mort_corps" : "ko"; if (g.holder) { if (how !== "etrangle") this.tell("h:fin", { s: g.holder, i: g.i, ok: -1 }); this.grabs.delete(g.holder); g.holder = ""; } // abattu par un équipier : les mains de l'autre sont libres
    if (how === "tete" || how === "corps" || how === "etrangle") this.stats.morts++; else this.stats.ko++; if (p) { p.kills++; if (how === "tete") p.headshots++; }
    if (c) { c.n = (c.n || 0) + 1; if (how === "crosse") c.ko = (c.ko || 0) + 1; }
    this.ev("hors", { i: g.i, h: how, s: sid, imp: imp ? [r2(imp.x), r2(imp.y), r2(imp.z)] : undefined, x: r2(g.x), y: r2(g.y), z: r2(g.z), r: r2(g.ry) });
    this.bodies.push(g.body = { g, x: g.x, y: g.y, z: g.z, hidden: false, vu: false }); this.witness(g, now, "temoin"); this.noise(g.x, g.y, g.z, BRUIT.corps, "pas", now);
    if (g.carte && !this.badge && how !== "tir") this.ev("badge", { i: g.i });
  }
  witness(v, now, cause) { for (const g of this.guards) { if (g === v || g.out || g.st === "alerte" || g.st === "saisi") continue; const k = this.cone(g, v.x, v.z, v.y, 1.1); if (!k || k.near) continue; const E = this.eye(g); if (!this.libre(E, [v.x, v.y + 1.3, v.z]) && !this.libre(E, [v.x, v.y + 0.5, v.z])) continue; if (v.body) v.body.vu = true; this.alert(g, cause, now, "", this.P.temoin, [v.x, v.y, v.z]); } }
  /** Garde le plus proche devant le joueur : { g, d, dos } (dos : à quel point on est derrière lui, -1 = plein dos). */
  nearest(p, range, cone) { let best = null, bd = range; const fx = Math.sin(p.ry), fz = Math.cos(p.ry); for (const g of this.guards) { if (g.out || g.st === "saisi" || Math.abs(g.y - p.y) > 1.1) continue; const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz); if (d > bd || (d > 0.3 && (dx * fx + dz * fz) / d < Math.cos(cone))) continue; if (!this.libre([p.x, p.y + 1.2, p.z], [g.x, g.y + 1.2, g.z])) continue; bd = d; best = { g, d, dos: d > 0.01 ? -(dx * Math.sin(g.ry) + dz * Math.cos(g.ry)) / d : 0 }; } return best; }
  onHit(client, p, m) {
    const sid = client.sessionId, now = Date.now(); if (this.phase !== "live" || p.dead || this.grabs.has(sid) || !this.room.ready(sid, "crosse", 760)) return; this.stopHold(sid); if (this.crew.get(sid)?.porte) return;
    if (Number.isFinite(m.ry)) p.ry = m.ry; const n = this.nearest(p, PRISE.crosse + 0.25, PRISE.cone); this.tell("h:swing", { s: sid, i: n ? n.g.i : -1 }, client); if (!n) return; const g = n.g;
    if (g.casque && n.dos > -0.25 && this.diff >= 3 && g.st === "alerte") { this.ev("pare", { i: g.i, s: sid }); g.fire = Math.max(g.fire, now + 350); return; } // casque, de face, déjà sur ses gardes : il encaisse
    this.down(g, "crosse", sid, now, { x: (g.x - p.x) * 2, y: 1, z: (g.z - p.z) * 2 }); this.noise(g.x, g.y, g.z, BRUIT.crosse, "pas", now);
  }
  onGrab(client, p, m) {
    const sid = client.sessionId, now = Date.now(); if (this.phase !== "live" || p.dead || this.grabs.has(sid) || this.crew.get(sid)?.porte || !this.room.ready(sid, "saisie", 500)) return;
    if (Number.isFinite(m.ry)) p.ry = m.ry; // le corps immobile ne suit pas la caméra : c'est le regard qui compte
    const n = this.nearest(p, PRISE.dist + 0.3, 1.1); if (!n || n.dos > PRISE.dos + 0.15 || n.g.st === "alerte" && n.g.fire - now < 250) return this.to(sid, "h:grabno", 0);
    const g = n.g; this.stopHold(sid); g.st = "saisi"; g.holder = sid; g.path = null; g.g.clear(); g.see = 0; g.anim = "etrangleV"; g.ry = p.ry = Math.atan2(g.x - p.x, g.z - p.z);
    const G = { g, v: 0.5, t: now, n: 0, w: 0, x: p.x, y: p.y, z: p.z, force: this.P.force * (g.casque ? 1.12 : 1) * (0.92 + this.rnd() * 0.16) }; this.grabs.set(sid, G); g.x = p.x + Math.sin(g.ry) * PRISE.grip; g.z = p.z + Math.cos(g.ry) * PRISE.grip; g.y = p.y;
    this.tell("h:prise", this.prise(sid, G)); this.witness(g, now, "saisie");
  }
  prise(sid, G) { return { s: sid, i: G.g.i, v: r2(G.v), r: r2(G.g.ry), x: r2(G.x), y: r2(G.y), z: r2(G.z), f: r2(G.force), p: PRISE.pousse * (this.has(sid, "poigne") ? 1.4 : 1) }; }
  onSpam(sid, n) { const G = this.grabs.get(sid); if (!G) return; G.n = Math.min(3, G.n + clamp(Math.floor(n), 1, 4)); }
  stepGrabs(dt, now) {
    for (const [sid, G] of this.grabs) {
      const p = this.room.state.players.get(sid); if (!p || p.dead) { this.release(sid, true); continue; }
      if (this.crew.get(sid)?.absent) { G.t += dt * 1000; continue; } // connexion coupée : la prise attend
      const t = (now - G.t) / 1000; G.budget = Math.min(2.5, (G.budget ?? 1) + dt * PRISE.max); // au plus 15 appuis comptés par seconde
      if (G.n && G.budget >= 1) { const k = Math.min(G.n, Math.floor(G.budget)); G.n -= k; G.budget -= k; G.v -= k * PRISE.pousse * (this.has(sid, "poigne") ? 1.4 : 1); }
      G.v += G.force * (1 + t * 0.055) * dt; p.x = G.x; p.y = G.y; p.z = G.z;
      if (this.tickN % 9 === 0) { this.noise(p.x, p.y, p.z, BRUIT.lutte, "pas", now); this.witness(G.g, now, "saisie"); }
      if (this.tickN % 2 === 0) this.tell("h:force", [sid, Math.round(clamp(G.v, 0, 1) * 200)]);
      if (G.v <= 0) { this.tell("h:fin", { s: sid, i: G.g.i, ok: 1 }); this.down(G.g, "etrangle", sid, now); }
      else if (G.v >= 1) { // il se dégage : une balle dans la tête, et tout le bâtiment l'a entendue
        const g = G.g; this.grabs.delete(sid); g.holder = ""; g.st = "alerte"; g.cible = sid; g.cause = "degage"; g.anim = "tire"; g.ry += Math.PI; g.x += Math.sin(g.ry) * -0.5; g.z += Math.cos(g.ry) * -0.5;
        this.tell("h:fin", { s: sid, i: g.i, ok: 0 }); this.ev("tir", { i: g.i, a: "pistol", s: sid }); this.killPlayer(sid, p, g); this.alarm("degage", now, g, p); return;
      }
    }
  }
  killPlayer(sid, p, g) { p.hp = 0; p.dead = true; p.deaths++; this.stopHold(sid); this.dropBody(sid, p); this.tell("kill", { killer: "Un garde", victim: p.name, victimSid: sid, weapon: "headshot", impulse: { x: Math.sin(g.ry) * 5, y: 3, z: Math.cos(g.ry) * 5 }, streak: 0 }); }
  release(sid, quiet) { const G = this.grabs.get(sid); if (!G) return; this.grabs.delete(sid); const g = G.g; g.holder = ""; if (!g.out && g.st === "saisi") { g.st = "ronde"; if (this.phase === "live") this.alert(g, "touche", Date.now(), sid, 1); } if (quiet) this.tell("h:fin", { s: sid, i: g.i, ok: -1 }); }
  frozenPlayer(sid) { return this.phase !== "live" || this.grabs.has(sid); }

  // ---------- actions maintenues : butin, serrures, console, corps, badge ----------
  onHold(client, p, m) {
    const sid = client.sessionId, c = this.crew.get(sid), now = Date.now(); if (this.phase !== "live" || p.dead || !c || this.grabs.has(sid)) return; const fast = c.at.includes("doigts") ? 0.67 : 1; let q = null, T = 0, i = m.i, r = 1.9;
    if (m.k === "butin") { const l = this.loot[i]; if (!l?.on || l.by || c.porte) return; if ([...this.holds.values()].some(h => h.k === "butin" && h.i === i)) return; q = l.def.p; T = l.t * fast; r = 2.2; }
    else if (m.k === "serrure") { const l = this.locks.get(i); if (!l || l.open || c.porte) return; if (l.type === "carte" && !this.badge) return this.to(sid, "h:no", "Il faut un badge : un garde en porte un."); q = [l.x, l.y, l.z]; T = l.type === "carte" ? 0.6 : SERRURE.crochet * fast; }
    else if (m.k === "poste") { const s = this.D.postes?.[i]; if (!s || now < this.camOff || c.porte || !(this.cams.length + this.lasers.length)) return; q = s.p; T = SERRURE.poste * fast; }
    else if (m.k === "corps" || m.k === "badge") { const g = this.guards[i]; if (!g?.out || g.hidden || g.body.holder) return; if (m.k === "badge" && (!g.carte || this.badge)) return; if (m.k === "corps" && (c.porte || [...this.holds.values()].some(h => h.k === "corps" && h.i === i))) return; q = [g.body.x, g.body.y, g.body.z]; T = m.k === "corps" ? SERRURE.corps : SERRURE.carte; r = 2.1; }
    else if (m.k === "cacher") { const s = this.D.cachettes?.[i]; if (!s || !c.porte) return; if ((this.caches[i] || 0) >= 3) return this.to(sid, "h:no", "Cachette pleine : trouves-en une autre."); q = s.p; T = SERRURE.cacher; }
    else return;
    if (Math.hypot(q[0] - p.x, q[2] - p.z) > r || Math.abs(q[1] - p.y) > 2.1) return; this.holds.set(sid, { k: m.k, i, t: now, end: now + T * 1000, x: p.x, z: p.z }); this.tell("h:hold", { s: sid, k: m.k, i, ms: Math.round(T * 1000) });
  }
  stopHold(sid) { if (this.holds.delete(sid)) this.tell("h:hold", { s: sid }); }
  stepHolds(now) {
    for (const [sid, h] of this.holds) {
      const p = this.room.state.players.get(sid), c = this.crew.get(sid); if (!p || p.dead || Math.hypot(p.x - h.x, p.z - h.z) > 0.55) { this.stopHold(sid); continue; }
      if (this.tickN % 24 === 0 && h.k !== "corps") this.noise(p.x, p.y, p.z, h.k === "serrure" ? BRUIT.crochet : BRUIT.butin, "pas", now);
      if (now < h.end) continue; this.holds.delete(sid); this.tell("h:hold", { s: sid, done: 1, k: h.k, i: h.i });
      if (h.k === "butin") { const l = this.loot[h.i]; l.by = sid; const v = Math.round(l.v * (c.at.includes("sac") ? 1.3 : 1)); this.stats.valeur += v; c.butin = (c.butin || 0) + v; this.ev("butin", { i: h.i, s: sid, v, reste: this.loot.filter(q => q.on && !q.by).length, total: this.stats.valeur }); if (this.loot.every(q => !q.on || q.by)) return this.end(true); }
      else if (h.k === "serrure") { const l = this.locks.get(h.i); l.open = true; this.ev("ouvert", { i: h.i, s: sid }); if (this.room.alive(h.i)) this.room.toggleDoor(h.i, sid, false); }
      else if (h.k === "poste") { this.camOff = now + (this.D.postes[h.i].ms || 45000); this.ev("noir", { s: sid, ms: this.camOff - now }); }
      else if (h.k === "badge") { this.badge = true; this.ev("badgepris", { i: h.i, s: sid }); }
      else if (h.k === "corps") { const b = this.guards[h.i].body; b.holder = sid; c.porte = b; this.ev("porte", { i: h.i, s: sid }); }
      else if (h.k === "cacher") { const b = c.porte; c.porte = null; b.holder = ""; b.hidden = b.g.hidden = true; this.caches[h.i] = (this.caches[h.i] || 0) + 1; this.ev("cache", { i: b.g.i, s: sid, c: h.i }); }
    }
    for (const [sid, c] of this.crew) if (c.porte) { const p = this.room.state.players.get(sid); if (p) { c.porte.x = p.x; c.porte.y = p.y; c.porte.z = p.z; } if (c.porte && !c.porte.g.hidden && this.tickN % 9 === 0) c.porte.vu = false; }
  }
  dropBody(sid, p) {
    const c = this.crew.get(sid), b = c?.porte; if (!b) return; c.porte = null; b.holder = "";
    if (p) { const x = p.x + Math.sin(p.ry) * 0.7, z = p.z + Math.cos(p.ry) * 0.7, y = this.room.groundBelow(x, p.y + 0.5, z), ok = Number.isFinite(y) && Math.abs(y - p.y) < 0.7 && this.libre([p.x, p.y + 0.8, p.z], [x, p.y + 0.8, z]); b.x = ok ? x : p.x; b.z = ok ? z : p.z; b.y = ok ? y : p.y; b.g.ry = p.ry; this.noise(b.x, b.y, b.z, 2, "pas", Date.now()); }
    b.g.x = b.x; b.g.y = b.y; b.g.z = b.z;
    this.ev("pose", { i: b.g.i, s: sid, x: r2(b.x), y: r2(b.y), z: r2(b.z), r: r2(b.g.ry) });
  }
  door(client, id) { // porte : fermée à clé, il faut la crocheter ou un badge
    const l = this.locks.get(id); if (this.phase !== "live") return false; const p = this.room.state.players.get(client.sessionId);
    if (l && !l.open) { client.send("h:no", l.type === "carte" ? this.badge ? "Maintiens la touche pour passer le badge." : "Porte à badge : un garde en porte un." : "Porte verrouillée : maintiens la touche pour la crocheter."); return false; }
    if (p) this.noise(p.x, p.y, p.z, BRUIT.porte * (this.has(client.sessionId, "feutre") ? 0.5 : 1), "pas", Date.now()); return true;
  }

  // ---------- objets à lancer ----------
  onTake(client, p, i) {
    const o = this.objs.find(q => q.id === i), c = this.crew.get(client.sessionId); if (this.phase !== "live" || !o?.on || p.dead || !c || Math.hypot(o.p[0] - p.x, o.p[2] - p.z) > 2.1 || Math.abs(o.p[1] - p.y) > 2.2) return;
    if (c.objs.length >= (c.at.includes("poches") ? 3 : 1)) { const old = c.objs.pop(), y = this.room.groundBelow(p.x, p.y + 0.5, p.z); this.addObj(old, [p.x, Number.isFinite(y) ? y : p.y, p.z]); }
    o.on = false; c.objs.push(o.k); this.tell("h:obj", [o.id]); this.to(client.sessionId, "h:objs", c.objs); this.tell("h:pris", { s: client.sessionId, k: o.k });
  }
  addObj(k, p) { const o = { id: this.objSeq++, k, p: p.map(r2), on: true }; this.objs.push(o); this.tell("h:obj", [o.id, k, ...o.p]); return o; }
  onThrow(client, p, m) {
    const sid = client.sessionId, c = this.crew.get(sid); if (this.phase !== "live" || p.dead || !c?.objs.length || c.porte || this.grabs.has(sid) || !this.room.ready(sid, "lancer", 500)) return;
    const o = [Number(m.o?.[0]), Number(m.o?.[1]), Number(m.o?.[2])], d = this.room.norm([Number(m.d?.[0]), Number(m.d?.[1]), Number(m.d?.[2])]), pw = clamp(Number(m.p) || 1, 0.35, 1); if (!o.every(Number.isFinite) || !d.every(Number.isFinite) || Math.hypot(o[0] - p.x, o[1] - p.y - 1.3, o[2] - p.z) > 2) return;
    const k = c.objs.pop(), O = H.OBJETS[k]; this.to(sid, "h:objs", c.objs); const R = this.room;
    const T = H.trajectoire(o, d, pw, (a, b) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...u) || 1e-6, h = C.trace(a, u.map(v => v / len), len + 0.03, R.boxes, R.alive, [], this.M.inHole); return h.kind === "none" ? null : { t: Math.min(1, h.t / len), n: h.normal }; });
    const e = T.end, id = "l" + this.objSeq++; this.tell("h:lance", { s: sid, k, id, o: o.map(r2), d: d.map(v => Math.round(v * 1e4) / 1e4), p: pw, e: e.map(r2), t: r2(T.t) });
    R.clock.setTimeout(() => { if (this.phase !== "live") return; const now = Date.now(); this.noise(e[0], e[1], e[2], O.r, "objet", now); if (O.dure) for (let s = 1; s < O.dure; s++) R.clock.setTimeout(() => this.noise(e[0], e[1], e[2], O.r, "objet", Date.now()), s * 1000); if (!O.casse) { const y = R.groundBelow(e[0], e[1] + 0.3, e[2]); this.addObj(k, [e[0], Number.isFinite(y) ? y : e[1], e[2]]); } }, T.t * 1000);
  }
  onMark(client, p, i) { const g = this.guards[i], now = Date.now(); if (this.phase !== "live" || !g || g.out || g.mark > now + 4000 || Math.hypot(g.x - p.x, g.z - p.z) > 75 || !this.libre([p.x, p.y + 1.55, p.z], [g.x, g.y + 1.3, g.z])) return; const ms = Math.round(clamp(20 - this.diff * 1.6, 8, 20) * 1000); g.mark = now + ms; this.tell("h:marque", [i, ms, client.sessionId]); }

  // ---------- munitions ----------
  canReload(sid) { return (this.reserve.get(sid) || 0) > 0 && !this.grabs.has(sid) && !this.crew.get(sid)?.porte; }
  reloaded(sid, it, mag) { const have = this.reserve.get(sid) || 0, n = Math.min(have, mag - it.a); this.reserve.set(sid, have - n); this.to(sid, "h:ammo", have - n); return it.a + n; }
  canFire(sid) { return this.phase === "live" && !this.grabs.has(sid) && !this.crew.get(sid)?.porte && !this.holds.has(sid); }
  shot(sid, p, ends) { const now = Date.now(); this.stats.tirs++; this.noise(p.x, p.y, p.z, BRUIT.tir, "pas", now); const e = ends?.[0]; if (e && e.h === "w") this.noise(e.x, Math.max(0, e.y - 0.5), e.z, BRUIT.impact, "objet", now); }

  // ---------- paroles ----------
  say(g, k, now, fort = false) { if (now < g.say && !fort) return; g.say = now + 4500; this.ev("dit", { i: g.i, d: k, n: Math.floor(this.rnd() * 100) }); }

  // ---------- fin ----------
  end(win) {
    if (this.ended) return; this.ended = true; this.phase = win ? "gagne" : "perdu"; const now = Date.now(), S = this.stats, progression = require("./progression");
    const res = { win, temps: Math.round((now - (this.start || now)) / 1000), cible: this.D.cible || 240, valeur: S.valeur, morts: S.morts, ko: S.ko, discret: S.corps === 0 && !this.guards.some(g => g.st === "alerte"), fantome: S.soupcons === 0, soupcons: S.soupcons };
    res.discret = win && S.corps === 0; res.fantome = win && S.soupcons === 0 && S.corps === 0; const st = H.stars(res), prime = win ? H.prime(res, this.diff) : null; const run = this.run; let gain = prime?.total || 0;
    if (run) { if (win) { run.score += gain; run.faits++; if (run.faits % H.TOURNEE.bonusTous === 0 && run.vies < H.TOURNEE.max) { run.vies++; res.vie = 1; } } else run.vies--; }
    const over = run && !win && run.vies <= 0, crew = [], fini = this.fini = new Map();
    for (const [sid, c] of this.crew) { const p = this.room.state.players.get(sid); crew.push({ n: p?.name || c.acc.name, s: sid, g: c.n || 0, ko: c.ko || 0, b: c.butin || 0 }); }
    for (const [sid, c] of this.crew) {
      const acc = c.acc, h = acc.heist ||= { stars: 0, lieux: {}, inf: { level: 0, score: 0 } }, client = this.room.clientOf(sid); let pb = false;
      if (win && !run) { const L = h.lieux[this.lieu] ||= {}, q = L[this.diff]; if (!q || st > q.s || (st === q.s && res.temps < q.t)) { pb = !!q; L[this.diff] = { s: Math.max(st, q?.s || 0), t: Math.min(res.temps, q?.t || 1e9) }; } h.stars = Object.values(h.lieux).reduce((a, l) => a + Object.values(l).reduce((b, v) => b + v.s, 0), 0); }
      if (run && win && (run.level > h.inf.level || (run.level === h.inf.level && run.score > h.inf.score))) { h.inf = { level: run.level, score: run.score }; pb = true; }
      const news = progression.record(acc, "heist", { win, stars: st, diff: this.diff, level: run ? run.level : 0, loot: c.butin || 0, prime: gain, ghost: res.fantome, clean: win && S.morts + S.ko === 0, ko: c.ko || 0, n: c.n || 0, lieu: this.lieu, best: h.inf.level }); this.room.notifyNews(client, news);
      const offers = run && win ? this.offer(c) : null; if (offers) this.offers.set(sid, offers);
      fini.set(sid, { ...res, st, prime, cause: win ? null : this.cause || { c: "vu", g: -1 }, crew, run: run ? { level: run.level, vies: Math.max(0, run.vies), score: run.score, over: !!over } : null, pb, offers, lieu: this.lieu, diff: this.diff, suite: run && !over ? H.lieuOf(run.seed, run.level + (win ? 1 : 0)) : null }); client?.send("h:fini", fini.get(sid));
    }
    const un = fini.values().next().value; if (un) fini.set("", { ...un, offers: null, pb: false }); for (const cl of this.room.clients || []) if (!this.crew.has(cl.sessionId)) cl.send("h:fini", { ...fini.get(""), spec: true });
    this.over = !!over; this.tell("h:s", [now - this.t0]);
  }
  offer(c) { const have = new Set(c.at), pool = H.ATOUTS.filter(a => !have.has(a.id) || a.id === "chance"), out = []; while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(this.rnd() * pool.length), 1)[0].id); return out; }
  onPerk(client, id) {
    const sid = client.sessionId, o = this.offers.get(sid), c = this.crew.get(sid); if (!o?.includes(id) || !this.run || !c || this.picked.has(sid)) return; this.picked.add(sid);
    if (id === "chance") this.run.vies = Math.min(H.TOURNEE.max, this.run.vies + 1); else (this.run.atouts[c.acc.id] ||= []).push(id); client.send("h:perkok", id); this.tell("h:votes", { n: this.votes.size, t: this.crew.size, vies: this.run.vies });
  }
  onNext(client, m) { if (!this.ended) return; const sid = client.sessionId; if (m?.stop) { this.votes.delete(sid); } else this.votes.add(sid); this.tell("h:votes", { n: this.votes.size, t: this.crew.size }); this.checkNext(); }
  async checkNext() {
    if (this.suite && !registry.rooms.has(this.suite)) { this.suite = ""; this.moving = false; } // salle suivante déjà refermée : on peut en rouvrir une
    if (!this.ended || this.moving || !this.crew.size || [...this.crew.keys()].some(sid => !this.votes.has(sid))) return; this.moving = true;
    let run = this.run && !this.over ? { ...this.run, atouts: JSON.parse(JSON.stringify(this.run.atouts)) } : null, lieu = this.lieu;
    if (this.run) { if (this.over) run = null; else if (this.phase === "gagne") { for (const [sid, o] of this.offers) if (!this.picked.has(sid)) { const c = this.crew.get(sid), id = o.find(x => x !== "chance"); if (c && id) (run.atouts[c.acc.id] ||= []).push(id); } run.level++; run.essai = 0; } else run.essai++; lieu = run ? H.lieuOf(run.seed, run.level) : H.lieuOf((Math.random() * 0xffffff) | 0, 1); }
    try { const id = await Heist.open({ lieu, diff: this.diff, infini: !!this.run, privacy: this.room.isPublic ? "public" : "private", spectators: [...(this.room.specIds || [])] }, run, this.room); this.suite = id; this.tell("h:suite", { id }); }
    catch (e) { this.moving = false; this.votes.clear(); this.tell("h:votes", { n: 0, t: this.crew.size, err: 1 }); console.warn("Braquage suivant indisponible :", e.message); }
  }
  /** Ouvre la salle du braquage suivant pour la même équipe. */
  static async open(o, run, from) {
    const next = await matchMaker.createRoom("playground", { mode: "heist", ...o }), room = registry.rooms.get(next.roomId); if (!room?.heist) throw new Error("salle absente");
    if (run) room.heist.carry(run); room.owner = from.owner; for (const acc of from.accs.values()) room.allow(acc.id); return next.roomId;
  }
}
module.exports = { Heist };
