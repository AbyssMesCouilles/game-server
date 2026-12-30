// Arsenal « Ciel de sucre » (Saison 1), côté serveur : ralentis, flaques de caramel, coque de chocolat, geyser, ballons,
// drone, porte-bonheur, poulets qui courent… Ces méthodes sont ajoutées à PlaygroundRoom. Leur état est créé à la demande
// et vidé au changement de manche. Un seul message réseau, « sweet » : { k: effet, … } (voir public/js/sweetFx.js).
const C = require("./combat");
const S = require("../shared/stats");

const r2 = v => +v.toFixed(2), rnd = (a, b) => a + Math.random() * (b - a);
const HEAD_R = 0.22;

module.exports = {
  sweet(k, data = {}, opts) { this.broadcast("sweet", { k, ...data }, opts); },
  sweetTo(sid, k, data = {}) { this.clientOf(sid)?.send("sweet", { k, ...data }); },
  /** « by » peut-il gêner cette cible ? Jamais soi-même, un coéquipier, un joueur en chargement ou hors d'une manche. */
  foe(by, sid, t) {
    return sid !== by && !t.dead && !t.spec && !t.loading && !t.god && (sid.includes(":") || !this.allied(by, t)) && (this.state.mode === "playground" || this.state.phase === "live");
  },
  zombie(sid) { const Z = sid.startsWith("z:") ? this.horde?.zs?.get(sid.slice(2)) : null; return Z && !Z.dead ? Z : null; },
  headAt(t, y) { const hb = t.hb || C.hitboxes(t); return y > hb.head[1] - (hb.hr || HEAD_R); },

  // ---------------- Ralentis ----------------
  /** Ralentit une cible à k (0,5 = moitié moins vite). stack : un nouveau coup pendant l'effet l'aggrave, jusqu'à min. */
  slowDown(sid, k, ms, { stack = false, min = k } = {}) {
    const now = Date.now(), Z = this.zombie(sid);
    if (Z) { Z.slowUntil = Math.max(Z.slowUntil || 0, now + ms * (Z.T.boss || Z.T.heavy ? 0.4 : 1)); return; }
    const p = this.state.players.get(sid); if (!p || p.dead) return;
    const M = this.slows ||= new Map(), cur = M.get(sid), on = cur && cur.until > now;
    const v = on ? (stack ? Math.max(min, cur.v * k) : Math.min(k, cur.v)) : k, until = Math.max(on ? cur.until : 0, now + ms);
    M.set(sid, { v, until, sent: on && cur.v === v && cur.sent > now + 220 ? cur.sent : until });
    if (!(on && cur.v === v && cur.sent > now + 220)) this.sweetTo(sid, "slow", { v: r2(v), ms: Math.round(until - now) }); // pas un message par tour
  },

  // ---------------- Petites explosions de confiserie ----------------
  /** Dégâts et poussée dans un petit rayon, sans abîmer le décor. Les coéquipiers ne craignent rien, le lanceur prend la moitié. */
  puff(x, y, z, r, dmg, by, weapon, { force = 5, up = 3.5, skip = null, safe = false } = {}) {
    const ctx = this.ctx, blast = this.blast; this.blast = { x, y, z, r };
    this.forTargets((t, sid) => {
      if (sid === skip || t.dead || (sid === by && safe) || (!sid.includes(":") && sid !== by && this.allied(by, t))) return;
      const ty = t.y || 0, dx = t.x - x, dy = ty + 0.9 - y, dz = t.z - z, d = Math.max(0, Math.hypot(dx, dy, dz) - 0.35); if (d > r) return;
      if (d > 0.6 && C.blocked([x, y, z], [t.x, ty + 1, t.z], this.boxes, this.alive)) return;
      const k = Math.max(0.2, 1 - d / r), h = Math.hypot(dx, dz) || 1;
      this.ctx = "boom"; this.damage(by, sid, Math.max(1, Math.round(dmg * k * (sid === by ? 0.5 : 1))), weapon, { x: dx / h * force * k, y: up * k, z: dz / h * force * k }, false);
    });
    this.ctx = ctx; this.blast = blast;
    for (const [id, pr] of this.props) if (pr.type === "barrel" && pr.alive && Math.hypot(pr.x - x, pr.y + 0.5 - y, pr.z - z) < r * 0.6) this.explodeBarrel(id, by);
  },

  // ---------------- Fin des projectiles ----------------
  /** Fin d'un projectile sucré. Renvoie true s'il est traité ici. */
  sweetEnd(pr, hit) {
    const f = ENDS[pr.kind]; if (!f) return false;
    this.removeProj(pr.id); f(this, pr, hit, pr.st || {}, pr.st?.proj || {}); return true;
  },
  /** Pas propre à certains projectiles (pétards qui sautillent, poulet qui court). Renvoie true s'il a fini son tour. */
  sweetStep(pr, dt, now = Date.now()) {
    if (pr.run) { this.runChicken(pr, dt, now); return true; }
    if (pr.kind === "petards") {
      const K = pr.st?.proj?.pops; if (!K || pr.age < 0.45 && !pr.hits) return false;
      pr.left ??= K.n; if (now < (pr.nextPop || 0)) return false;
      pr.nextPop = now + K.every; pr.left--;
      this.sweet("petard", { x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) }); this.puff(pr.x, pr.y + 0.15, pr.z, K.r, K.dmg, pr.owner, "s1_petards", { force: 3, up: 2.4 });
      if (pr.left <= 0) { this.removeProj(pr.id); return true; }
      pr.vx += rnd(-2.6, 2.6); pr.vz += rnd(-2.6, 2.6); pr.vy = rnd(2.4, 4.2);
    }
    return false;
  },

  // ---------------- Lance-poulets : l'oiseau se pose et court partout ----------------
  startRun(pr) {
    const R = pr.st?.proj?.run; if (!R) return false;
    pr.run = { R, until: Date.now() + R.time * 1000, next: 0, a: Math.atan2(pr.vx, pr.vz), turn: 0 }; pr.life = pr.age + R.time + 1;
    this.broadcast("projfx", { k: "cluck", x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) }); return true;
  },
  runChicken(pr, dt, now) {
    const U = pr.run, R = U.R, s = this.state.projs.get(pr.id);
    if (now >= U.until) return this.projEnd(pr, null);
    let best = null, bd = 11; const look = (t, sid) => { if (!this.foe(pr.owner, sid, t)) return; const d = Math.hypot(t.x - pr.x, t.z - pr.z); if (d < bd && Math.abs((t.y || 0) - pr.y) < 1.6) { bd = d; best = { t, sid }; } };
    this.forTargets(look); const decoy = this.decoyNear(pr, 9); if (decoy) { best = { t: decoy, sid: "" }; bd = Math.hypot(decoy.x - pr.x, decoy.z - pr.z); }
    if (now >= U.turn) { U.turn = now + rnd(180, 520); U.a = best ? Math.atan2(best.t.x - pr.x, best.t.z - pr.z) + rnd(-0.7, 0.7) : U.a + rnd(-1.1, 1.1); } // il zigzague
    const v = R.speed * (bd < 0.9 ? 0.25 : 1), nx = pr.x + Math.sin(U.a) * v * dt, nz = pr.z + Math.cos(U.a) * v * dt, from = [pr.x, pr.y + 0.35, pr.z];
    const g = this.groundBelow(nx, pr.y + 0.45, nz);
    if (C.blocked(from, [nx + Math.sin(U.a) * 0.3, pr.y + 0.35, nz + Math.cos(U.a) * 0.3], this.boxes, this.alive)) { U.a += Math.PI * rnd(0.6, 1.4); U.turn = now + 300; } else { pr.x = nx; pr.z = nz; }
    pr.y += (g + 0.24 - pr.y) * Math.min(1, dt * (g < pr.y - 0.6 ? 6 : 14)); pr.vx = Math.sin(U.a) * v; pr.vz = Math.cos(U.a) * v; pr.vy = 0;
    if (best?.sid && bd < 0.95 && now >= U.next) { U.next = now + R.every; this.damage(pr.owner, best.sid, R.peck, "chicken", null, false); this.broadcast("projfx", { k: "peck", x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) }); }
    if (s) { s.x = r2(pr.x); s.y = r2(pr.y); s.z = r2(pr.z); s.vx = r2(pr.vx); s.vy = 0; s.vz = r2(pr.vz); }
  },

  // ---------------- Zones au sol : caramel, nuage rose ----------------
  addZone(type, x, y, z, o, by) {
    const L = this.zones ||= []; L.push({ type, x, y, z, by, ...o, until: Date.now() + o.time * 1000 }); if (L.length > 14) L.shift();
    this.sweet(type, { x: r2(x), y: r2(y), z: r2(z), r: o.r, t: o.time });
  },
  stepZones(now) {
    const L = this.zones; if (!L?.length) return;
    for (let i = L.length - 1; i >= 0; i--) if (now > L[i].until) L.splice(i, 1);
    for (const Q of L) this.forTargets((t, sid) => {
      if (t.dead || Math.hypot(t.x - Q.x, t.z - Q.z) > Q.r) return; const dy = (t.y || 0) - Q.y;
      if (Q.type === "goo") { if (dy > -0.6 && dy < 0.7 && this.foe(Q.by, sid, t)) this.slowDown(sid, Q.slow, 420); }
      else if (dy > -1 && dy < 3.4 && !sid.includes(":") && !t.spec && (sid === Q.by || this.allied(Q.by, t))) { // dans le nuage rose : élan pour soi et ses coéquipiers
        const M = this.rushes ||= new Map(); if ((M.get(sid) || 0) > now + 200) return; M.set(sid, now + 700); this.clientOf(sid)?.send("boost", { speed: Q.speed, time: 0.7, quiet: 1 });
      }
    });
  },

  // ---------------- Fontaine à chocolat : la cible s'enrobe, puis fige ----------------
  coat(by, sid, K) {
    const M = this.choco ||= new Map(), now = Date.now(), c = M.get(sid) || { v: 0, at: now, until: 0, safe: 0, sent: 0 }; if (now < c.safe) return;
    c.v = Math.max(0, c.v - (now - c.at) / 1000 * 0.35) + K.per; c.at = now; M.set(sid, c);
    if (c.v < 1) { this.slowDown(sid, 0.82, 300); if (c.v - c.sent > 0.2 || c.v < c.sent) { c.sent = c.v; this.sweet("coat", { t: sid, v: r2(c.v) }); } return; }
    const Z = this.zombie(sid), big = Z && (Z.T.boss || Z.T.heavy); let ms = K.hold;
    c.v = c.sent = 0; c.crack = K.crack;
    if (Z) { ms = big ? 0 : K.hold * 2.2; if (big) Z.slowUntil = now + 1800; else { Z.stunUntil = Math.max(Z.stunUntil || 0, now + ms); Z.atk = Z.charge = Z.draw = null; } } else if (!sid.startsWith("npc:")) { ms *= this.fxOf(sid)?.stunRes || 1; this.stun(sid, K.hold, false); if (!this.state.players.get(sid)?.stunned) { c.safe = now + 1000; return; } }
    c.until = now + ms; c.safe = now + ms + K.immune; if (ms) this.sweet("shell", { t: sid, ms: Math.round(ms) });
  },
  /** Un coup sur une cible figée : la coque casse. Renvoie le multiplicateur du coup. */
  crackShell(sid, weapon) {
    const c = this.choco?.get(sid); if (!c || c.until <= Date.now() || weapon === "s1_chocolat") return 1;
    c.until = 0; const st = this.stuns?.get(sid), Z = this.zombie(sid), p = this.state.players.get(sid); if (st) this.stuns.delete(sid); if (p && !p.down) p.stunned = false; if (Z) Z.stunUntil = 0;
    this.sweet("crack", { t: sid }); return c.crack || 1.5;
  },

  // ---------------- Fil de sucre : une balle, plusieurs cibles ----------------
  /** Traverse jusqu'à st.pierce corps (15 % de force en moins à chaque fois). Le décor, un bouclier ou un parapluie l'arrêtent. */
  pierceShot(sid, o, d, st, targets, ends, dmg, air) {
    const seen = new Set(), at = t => this.endOf(o, d, t); let k = 1;
    for (;;) {
      const hit = C.trace(o, d, st.range || 120, this.boxes, this.alive, targets, this.M.inHole, seen), dep = this.deployRay(o, d, hit.t, sid), um = this.umbrellaRay(o, d, dep ? dep.t : hit.t, sid);
      if (um) { this.hitUmbrella(um.sid, st.dmg * k); return ends.push(at({ t: um.t, kind: "world", mat: "cloth" })); }
      if (dep) { this.hitDeploy(dep.id, st.dmg * k, sid); return ends.push(at({ t: dep.t, kind: "world", mat: dep.kind === "shield" ? "shield" : "cloth" })); }
      const hl = air && this.heli.ray(sid, o, d, hit.t); if (hl) { this.airHit(air, hl, st, k); return ends.push(at({ t: hl.t, kind: "none" })); }
      this.loose?.hit(o,d,hit.t);
      const e = at(hit); if (hit.mat === "glass" && hit.id) (dmg.panes ||= new Map()).set(hit.id, { id: hit.id, ...e });
      this.applyBulletHit(sid, hit, d, st, dmg, k, o);
      if (hit.kind !== "player") return ends.push(e);
      seen.add(hit.sid); k *= 0.85; if (seen.size >= st.pierce) return ends.push(e);
      ends.push({ ...e, mid: 1 });
    }
  },
  /** Total déjà infligé à cette cible, avant et après un tir : la différence dit ce qui a vraiment porté. */
  dealtTo(p, tsid) { return tsid.startsWith("z:") ? -(this.horde?.zs.get(tsid.slice(2))?.hp || 0) : p.dmgDealt; },

  // ---------------- Double boba : même cible, dégâts qui montent ----------------
  comboMul(sid, tsid, K) {
    const M = this.combos ||= new Map(), now = Date.now(), c = M.get(sid), same = c && c.t === tsid && now - c.at < K.ms, n = same ? c.n + 1 : 0;
    M.set(sid, { t: tsid, n, at: now }); this.sweetTo(sid, "combo", { n: Math.min(n, Math.ceil(K.max / K.step)) }); return 1 + Math.min(K.max, K.step * n);
  },
  /** Rotative à réglisse : l'élan est tenu ici aussi, avec un peu de marge pour la latence. */
  spinReady(sid, st) {
    const M = this.spins ||= new Map(), now = Date.now(), h = M.get(sid) || { k: 0, at: 0 }, idle = now - h.at, k = idle > 260 ? Math.max(0, h.k - (idle - 260) / 900) : h.k, cd = S.spinCd(st, k + 0.06);
    if (!this.ready(sid, "fire", cd)) return false;
    h.k = Math.min(1, k + S.spinGain(st, cd) * 1.12); h.at = now; M.set(sid, h); return true;
  },
  /** Pompe à macarons : une part des dégâts infligés revient en vie. */
  leech(sid, p, dealt, K) { if (p.dead || !(dealt > 0)) return; const n = Math.min(K.max, Math.round(dealt * K.k), p.mhp - p.hp); if (n > 0) { p.hp += n; this.sweetTo(sid, "yum", { n }); } },
  /** Cible marquée (Fil de sucre) : visible à travers les murs pour le tireur et ses coéquipiers. */
  mark(by, tsid, ms) {
    const a = this.state.players.get(by), t = this.state.players.get(tsid); if (!a || !t || t.dead) return;
    for (const c of this.clients || []) { const q = this.state.players.get(c.sessionId); if (c.sessionId === by || (q && this.allied(by, q))) c.send("sweet", { k: "mark", t: tsid, ms }); }
  },

  // ---------------- Corps à corps ----------------
  /** Onde de choc de la Sucette-massue : autour de soi, un court instant après le coup. */
  quake(sid, p, Q, air) {
    if (p.dead || p.spec) return; const k = air ? Q.air : 1, x = p.x + Math.sin(p.ry) * 1.1, z = p.z + Math.cos(p.ry) * 1.1, y = this.groundBelow(x, p.y + 0.5, z);
    this.sweet("quake", { x: r2(x), y: r2(y), z: r2(z), r: Q.r, sid }); this.puff(x, y + 0.3, z, Q.r, Q.dmg * k, sid, "s1_sucette", { force: 4, up: Q.up, safe: true });
  },
  /** Hélice : tout ce qui vole autour de soi repart dans l'autre sens, à son compte. */
  swat(sid, p, r = 2.8) {
    let n = 0;
    for (const pr of this.projs.values()) {
      if (pr.stuck || pr.run || pr.owner === sid || ["c4", "meat", "boomerang", "harpoon"].includes(pr.kind)) continue;
      const dx = pr.x - p.x, dy = pr.y - (p.y + 1.1), dz = pr.z - p.z, d = Math.hypot(dx, dy, dz) || 1; if (d > r + pr.radius) continue;
      const v = Math.max(15, Math.hypot(pr.vx, pr.vy, pr.vz) * 1.1); pr.vx = dx / d * v; pr.vy = dy / d * v * 0.5 + 3; pr.vz = dz / d * v; pr.owner = sid; pr.age = Math.min(pr.age, 0.2); if (pr.kind === "rarrow") pr.kind = "zarrow"; n++;
      const s = this.state.projs.get(pr.id); if (s) { s.vx = r2(pr.vx); s.vy = r2(pr.vy); s.vz = r2(pr.vz); }
    }
    if (n) this.broadcast("projfx", { k: "deflect", x: r2(p.x), y: r2(p.y + 1.2), z: r2(p.z) });
  },
  /** Tourbillon de l'hélice : tous les adversaires autour, pas seulement devant. */
  whirl(sid, p, kind, ML) {
    const rw = this.rewindFor(sid), hits = [];
    this.forTargets((t, tsid) => {
      if (!this.foe(sid, tsid, t)) return; const tp = tsid.includes(":") ? t : this.posAt(tsid, rw), dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz);
      if (d <= ML.range && Math.abs((tp.y || 0) - p.y) < 1.5 && this.canReach(p, tp)) hits.push({ tsid, dx: dx / (d || 1), dz: dz / (d || 1), d });
    });
    hits.sort((a, b) => a.d - b.d);
    for (const h of hits.slice(0, 6)) this.damage(sid, h.tsid, Math.round(ML.dmg), kind, { x: h.dx * ML.push, y: 2.2, z: h.dz * ML.push }, false);
    for (const [id, pr] of this.props) if (pr.type === "barrel" && pr.alive && Math.abs(pr.y - p.y) < 1.4 && Math.hypot(pr.x - p.x, pr.z - p.z) < ML.range) this.explodeBarrel(id, sid);
  },
  /** Farine dans les yeux : écran blanc pour un joueur, un zombie rate son prochain coup. */
  flour(sid, ms) {
    const Z = this.zombie(sid), now = Date.now(); if (Z) { if (!Z.T.boss) { Z.atk = null; Z.nextAtk = now + 1300; } Z.slowUntil = Math.max(Z.slowUntil || 0, now + 900); }
    this.sweet("flour", { t: sid, ms });
  },

  // ---------------- Objets posés : mur de meringue, ourson gonflable, drone ----------------
  sweetBox(kind) { return kind === "meringue" ? [1.35, 1.9, 0.3] : kind === "decoy" ? [0.38, 1.65, 0.34] : kind === "drone" ? [0.3, 0.5, 0.3] : null; },
  decoyNear(pr, r) {
    let best = null, bd = r; for (const d of this.state.deploys.values()) { if (d.kind !== "decoy" || d.owner === pr.owner) continue; const l = Math.hypot(d.x - pr.x, d.y + 0.9 - pr.y, d.z - pr.z); if (l < bd) { bd = l; best = d; } }
    return best;
  },
  /** Objet sucré retiré (abîmé, périmé ou rangé) : le ballon éclate, l'appât disparaît avec lui. */
  sweetGone(id, d, broken) {
    if (d.kind === "decoy") { const L = this.horde?.lures?.get(d.lure); if (L) L.hp = 0; this.sweet("pop", { x: d.x, y: r2(d.y + 0.9), z: d.z }); if (broken) this.puff(d.x, d.y + 0.9, d.z, 2.2, 8, d.owner, "s1_leurre", { force: 5, up: 3 }); }
    else if (d.kind === "drone" || d.kind === "meringue") this.sweet("poof", { x: d.x, y: r2(d.y + (d.kind === "drone" ? 0.2 : 0.9)), z: d.z, s: d.kind === "drone" ? 0.7 : 1.5 });
  },
  stepDeploys(now, dt) {
    if (!this.state.deploys.size) return;
    for (const [id, d] of this.state.deploys) {
      if (d.kind === "drone") this.stepDrone(id, d, now, dt);
      else if (d.kind === "decoy") { const L = this.horde?.lures; if (d.lure && L && !L.has(d.lure)) this.removeDeploy(id, true); }
      else if (d.kind === "meringue" && this.horde) for (const Z of this.horde.zs.values()) { // la horde s'enfonce dedans et la dévore
        if (Z.dead || Math.abs(Z.y - d.y) > 1.4 || Math.hypot(Z.x - d.x, Z.z - d.z) > 1.5) continue; Z.slowUntil = Math.max(Z.slowUntil || 0, now + 200);
        d.eaten = (d.eaten || 0) + (Z.T.barDps || 14) * dt; if (d.eaten >= 6) { const n = Math.floor(d.eaten); d.eaten -= n; this.hitDeploy(id, n, "z:" + Z.id); if (d.hp <= 0) break; }
      }
    }
  },
  stepDrone(id, d, now, dt) {
    const o = this.state.players.get(d.owner), K = S.def("s1_drone").deploy; if (!o || o.dead || o.spec) return this.removeDeploy(id);
    const tx = o.x - Math.cos(o.ry) * 0.85 - Math.sin(o.ry) * 0.25, tz = o.z + Math.sin(o.ry) * 0.85 - Math.cos(o.ry) * 0.25, ty = o.y + 2.05, k = Math.min(1, dt * 4.5);
    d.x = r2(d.x + (tx - d.x) * k); d.y = r2(d.y + (ty - d.y) * k); d.z = r2(d.z + (tz - d.z) * k); if (now < (d.next || 0)) return;
    let best = null, bd = K.range; const from = [d.x, d.y + 0.2, d.z];
    this.forTargets((t, sid) => { if (sid.startsWith("npc:") || !this.foe(d.owner, sid, t)) return; const l = Math.hypot(t.x - d.x, (t.y || 0) + 1 - d.y, t.z - d.z); if (l < bd && !C.blocked(from, [t.x, (t.y || 0) + 1.1, t.z], this.boxes, this.alive)) { bd = l; best = { t, sid }; } });
    d.next = now + (best ? K.cd : 200); if (!best) return; d.ry = r2(Math.atan2(best.t.x - d.x, best.t.z - d.z));
    if (best.sid.startsWith("z:")) this.zinfo = { zone: "tr" }; this.damage(d.owner, best.sid, K.dmg, "s1_drone", null, false); this.zinfo = null;
    this.sweet("dzap", { i: id, x: r2(best.t.x), y: r2((best.t.y || 0) + 1.1), z: r2(best.t.z) });
  },

  // ---------------- Soins et boosts ----------------
  sweetHeal(sid, p, H, client) {
    const now = Date.now();
    if (H.cool) { (this.cooled ||= new Map()).set(sid, now + H.cool * 1000); this.burns.delete(sid); p.burning = false; client.send("sweet", { k: "cool", ms: H.cool * 1000 }); }
    if (H.zest) { (this.zests ||= new Map()).set(sid, { until: now + H.zest.time * 1000, reload: H.zest.reload }); client.send("sweet", { k: "zest", ms: H.zest.time * 1000, reload: H.zest.reload }); }
    if (H.lucky) { (this.luck ||= new Map()).set(sid, { until: now + H.lucky.time * 1000, hp: H.lucky.hp }); client.send("sweet", { k: "luck", ms: H.lucky.time * 1000 }); }
    if (H.share) { // la deuxième paille : coéquipier le plus proche, ou n'importe qui à côté en Playground
      let best = null, bd = this.state.mode === "playground" ? 3 : H.share; for (const [id, q] of this.state.players) { if (id === sid || q.dead || q.spec || q.loading || (this.state.mode !== "playground" && !this.allied(sid, q))) continue; const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d < bd) { bd = d; best = [id, q]; } }
      if (best) { const [id, q] = best, g = S.healGain({ amount: H.amount, shield: H.shield }, q.hp, q.sh, q.ar, q.mhp); q.hp += g.hp; q.sh += g.sh; this.sweet("share", { a: sid, b: id }); this.clientOf(id)?.send("healtick", {}); }
    }
  },
  zestOf(sid) { const z = this.zests?.get(sid); return z && z.until > Date.now() ? z.reload : 1; },
  fireproof(sid) { return (this.cooled?.get(sid) || 0) > Date.now(); },
  /** Coup mortel avec une dragée porte-bonheur : PV restants, ou 0 si elle n'est pas active. */
  spendLuck(sid) { const L = this.luck?.get(sid); if (!L) return 0; this.luck.delete(sid); if (L.until <= Date.now()) return 0; this.sweet("lucky", { t: sid }); return L.hp; },

  // ---------------- Horloge et ménage ----------------
  sweetTick(now, dt) {
    if ((this.sweetN = (this.sweetN || 0) + 1) % 4 === 0) this.stepZones(now);
    this.stepDeploys(now, dt);
  },
  /** Mort, nouvelle manche ou départ : plus aucun effet en cours sur ce joueur. Son écran les efface aussi (« clear »). */
  sweetForget(sid) { let n = 0; for (const m of [this.slows, this.choco, this.combos, this.spins, this.cooled, this.zests, this.luck, this.rushes, this.parries]) if (m?.delete(sid)) n++; if (n) this.sweetTo(sid, "clear"); },
  /** Changement de manche : plus de flaques ni de nuages, chez tout le monde. */
  sweetClear() { if (this.zones?.length) this.sweet("wipe"); this.zones = null; },
  /** Joueur qui arrive en cours de route : les zones encore actives, avec le temps qu'il leur reste. */
  sweetSync(client) { const now = Date.now(); for (const Q of this.zones || []) if (Q.until > now) client.send("sweet", { k: Q.type, x: r2(Q.x), y: r2(Q.y), z: r2(Q.z), r: Q.r, t: r2((Q.until - now) / 1000) }); },
};

/** Ce que fait chaque projectile en arrivant : (salle, projectile, cible touchée ou null, statistiques, réglages). */
const ENDS = {
  sirop(R, pr, hit, st, P) {
    const at = { x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) }; R.sweet("splat", { ...at, t: hit ? hit.sid : "" }); if (!hit) return;
    const head = R.headAt(hit.t, pr.y); if (hit.sid.startsWith("z:")) R.zinfo = { zone: R.horde.zoneAt(hit.sid, [pr.x, pr.y, pr.z], head) };
    const ok = R.damage(pr.owner, hit.sid, Math.round((st.dmg || 24) * (head ? st.head || 1.5 : 1)), "s1_sirop", { x: pr.vx * 0.015, y: 0.3, z: pr.vz * 0.015 }, head); R.zinfo = null;
    if ((ok || hit.sid.startsWith("z:")) && P.slow) R.slowDown(hit.sid, P.slow.k, P.slow.ms, { stack: true, min: P.slow.min });
  },
  irisarrow(R, pr, hit, st, P) {
    R.broadcast("projfx", { k: hit ? "stab" : "thunk", x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) }); if (!hit) return;
    const head = R.headAt(hit.t, pr.y), k = pr.k ?? 1, base = (st.dmg || 73) * k; if (hit.sid.startsWith("z:")) R.zinfo = { zone: R.horde.zoneAt(hit.sid, [pr.x, pr.y, pr.z], head) };
    const from = hit.t, ok = R.damage(pr.owner, hit.sid, Math.round(base * (head ? st.head || 1.7 : 1)), "s1_arcenciel", { x: pr.vx * 0.05, y: 0.5, z: pr.vz * 0.05 }, head); R.zinfo = null;
    if (!P.chain || ok === undefined && !hit.sid.includes(":")) return; // paré, allié ou intouchable : la couleur ne saute pas
    const near = [], o = [from.x, (from.y || 0) + 1.1, from.z];
    R.forTargets((t, sid) => { if (sid === hit.sid || !R.foe(pr.owner, sid, t)) return; const q = [t.x, (t.y || 0) + 1.1, t.z], d = Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]); if (d < P.chain.r && !C.blocked(o, q, R.boxes, R.alive)) near.push({ sid, q, d }); });
    near.sort((a, b) => a.d - b.d); const L = near.slice(0, P.chain.n); if (!L.length) return;
    R.sweet("iris", { p: [o, ...L.map(n => n.q)].flat().map(r2) });
    for (const n of L) { if (n.sid.startsWith("z:")) R.zinfo = { zone: "tr" }; R.damage(pr.owner, n.sid, Math.round(base * P.chain.k), "s1_arcenciel", { x: (n.q[0] - o[0]) * 0.6, y: 1, z: (n.q[2] - o[2]) * 0.6 }, false); R.zinfo = null; }
  },
  montgolfiere(R, pr, hit, st, P) {
    const E = P.explode, B = P.bombs; R.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, "s1_montgolfiere", "montgolfiere");
    const p2 = { kind: "bonbombe", grav: 15, radius: 0.15, life: 3 }, y = pr.y + 0.35, a0 = Math.random() * 6.28;
    for (let i = 0; i < B.n; i++) { const a = a0 + i / B.n * Math.PI * 2 + rnd(-0.3, 0.3), v = rnd(2.4, 4.6), q = R.spawnProj("bonbombe", [pr.x + Math.sin(a) * 0.3, y, pr.z + Math.cos(a) * 0.3], [Math.sin(a), 0, Math.cos(a)], v, pr.owner, { st: { ...st, proj: p2, bombs: B } }); q.vy = rnd(3.2, 5.6); const s = R.state.projs.get(q.id); if (s) s.vy = r2(q.vy); }
  },
  bonbombe(R, pr, hit, st) { const B = st.bombs || { r: 2.3, dmg: 32 }; R.sweet("bonbon", { x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) }); R.puff(pr.x, pr.y + 0.1, pr.z, B.r, B.dmg, pr.owner, "s1_montgolfiere"); },
  caramel(R, pr, hit, st, P) { const x = hit ? hit.t.x : pr.x, z = hit ? hit.t.z : pr.z, y = R.groundBelow(x, pr.y + 0.2, z); if (y > -3.9) R.addZone("goo", x, y, z, P.puddle, pr.owner); },
  nuee(R, pr, hit, st, P) { const g = R.groundBelow(pr.x, pr.y + 0.2, pr.z); R.addZone("nuee", pr.x, pr.y - g < 4 ? g : pr.y, pr.z, P.cloud, pr.owner); }, // le nuage part du sol, même s'il éclate en l'air
  geyser(R, pr, hit, st, P) {
    const G = P.geyser, x = pr.x, y = pr.y, z = pr.z; R.sweet("geyser", { x: r2(x), y: r2(y), z: r2(z), r: G.r });
    R.forTargets((t, sid) => {
      if (t.dead) return; const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz), dy = (t.y || 0) - y; if (d > G.r || dy < -1.2 || dy > 2.4) return;
      if (d > 0.8 && C.blocked([x, y + 0.5, z], [t.x, (t.y || 0) + 1, t.z], R.boxes, R.alive)) return;
      const k = 1 - 0.35 * d / G.r, h = d || 1, imp = { x: dx / h * 3, y: G.up * k, z: dz / h * 3 }, Z = R.zombie(sid), now = Date.now();
      if (R.foe(pr.owner, sid, t)) { R.ctx = "boom"; R.damage(pr.owner, sid, Math.max(1, Math.round(G.dmg * k)), "s1_soda", imp, false); R.ctx = null; }
      else if (!sid.includes(":") && !t.spec && !t.loading) R.sweetTo(sid, "launch", { up: r2(imp.y), x: r2(imp.x * 0.5), z: r2(imp.z * 0.5) }); // soi-même et ses coéquipiers : l'ascenseur, sans dégâts
      if (Z && !Z.dead && !Z.T.boss && !Z.T.heavy && !Z.T.fly && !Z.held && !Z.fly && !Z.under && !Z.bub) { Z.atk = Z.charge = Z.draw = Z.kb = null; Z.fly = { x0: Z.x, z0: Z.z, y0: Z.y, x1: Z.x + dx / h * 1.6, z1: Z.z + dz / h * 1.6, y1: Z.y, t0: now, dur: 1150, peak: 4.2 * k, soft: true }; }
    });
  },
  meringue(R, pr, hit, st, P) {
    const y = R.groundBelow(pr.x, pr.y + 0.3, pr.z); if (y < -3.9) return;
    R.addDeploy("meringue", pr.owner, pr.x, y, pr.z, pr.yaw || 0, { hp: P.wall.hp, max: 3, life: P.wall.life });
  },
  leurre(R, pr, hit, st, P) {
    const y = R.groundBelow(pr.x, pr.y + 0.3, pr.z); if (y < -3.9) return R.sweet("pop", { x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) });
    R.addDeploy("decoy", pr.owner, pr.x, y, pr.z, (pr.yaw || 0) + Math.PI, { hp: P.decoy.hp, max: 2, life: P.decoy.life });
    if (R.horde) { const d = [...R.state.deploys.values()].at(-1); d.lure = R.horde.addLure(pr.x, y + 0.1, pr.z, 170, "", "balloon", pr.owner); }
  },
};
module.exports.SWEET_KINDS = new Set(Object.keys(ENDS));
