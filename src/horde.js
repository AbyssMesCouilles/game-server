// Mode DÉCHARGE (serveur) : la horde de zombies, les vagues, l'établi, les rambardes, la viande, le C4 et les stéroïdes.
// Le serveur fait autorité : il déplace les zombies, résout leurs attaques, gère les membres arrachés et décide de la mort
// (le jeu reçoit la façon dont le zombie est mort pour jouer la bonne animation : tête qui explose, corps soufflé…).
const { Schema, MapSchema, defineTypes } = require("@colyseus/schema");
const D = require("../shared/decharge");
const { zombieBox } = require("../shared/aim");
const S = require("../shared/stats");
const progression = require("./progression");

// états affichés (st) — même table dans le jeu (public/js/zombies.js)
const ST = { RISE: 0, WALK: 1, RUN: 2, ATTACK: 3, EAT: 4, BREAK: 5, DRAW: 6, WINDUP: 7, CHARGE: 8, STUN: 9, KNOCK: 10, ROAR: 11, STOMP: 12, IDLE: 13, DEAD: 14 };
// membres perdus (lb) : jambe gauche, jambe droite, bras gauche, bras droit
const LB = { ll: 1, lr: 2, al: 4, ar: 8 };
const ZONE = { hd: 0, tr: 1, al: 2, ar: 3, ll: 4, lr: 5 };
const ZMUL = { hd: 1, tr: 1, al: 0.75, ar: 0.75, ll: 0.8, lr: 0.8 };
const BLADES = new Set(["knife", "machete", "axe", "katana"]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

class Zombie extends Schema {
  constructor() { super(); this.x = 0; this.z = 0; this.y = 0; this.ry = 0; this.t = 0; this.hp = 0; this.mhp = 0; this.lb = 0; this.st = 0; this.as = 0; this.fx = 0; this.xy = 0; this.face = 0; }
}
defineTypes(Zombie, { x: "float32", z: "float32", y: "float32", ry: "float32", t: "uint8", hp: "uint16", mhp: "uint16", lb: "uint8", st: "uint8", as: "uint8", fx: "uint8", xy: "uint32", face: "int8" });
class Bar extends Schema { constructor() { super(); this.hp = 0; this.mhp = 0; } }
defineTypes(Bar, { hp: "uint16", mhp: "uint16" });
class Meat extends Schema { constructor() { super(); this.x = 0; this.y = 0; this.z = 0; this.hp = 100; this.pk = ""; } }
defineTypes(Meat, { x: "float32", y: "float32", z: "float32", hp: "uint8", pk: "string" });
class DchState extends Schema {
  constructor() { super(); this.lvl = 0; this.wave = 0; this.phase = ""; this.until = 0; this.left = 0; this.total = 0; this.bench = 1; this.arena = 0; this.bars = new MapSchema(); this.meats = new MapSchema(); this.boss = ""; this.ot = ""; this.ox = 0; this.oz = 0; this.or = 0; this.op = 0; this.ou = 0; this.stamp = 0; }
}
// ot/ox/oz/or/op/ou : objectif bonus en cours (type, position, rayon, avancée 0-100, fin)
defineTypes(DchState, { lvl: "uint8", wave: "uint16", phase: "string", until: "float64", left: "uint16", total: "uint16", bench: "uint8", arena: "uint8", bars: { map: Bar }, meats: { map: Meat }, boss: "string", ot: "string", ox: "float32", oz: "float32", or: "float32", op: "uint8", ou: "float64", stamp: "uint32" });

class Horde {
  constructor(room, o = {}) {
    this.room = room; this.S = room.state.dch;
    this.inf = o.dinf === true || o.dlvl === 0 || o.dlvl === "inf";
    this.lvl = this.inf ? 0 : clamp(Math.round(Number(o.dlvl) || 1), 1, 5);
    this.S.lvl = this.lvl; this.S.phase = "prep"; this.S.until = 0; this.S.bench = 1; this.S.arena = 0;
    for (let g = 0; g < 3; g++) this.S.bars.set(String(g), new Bar());
    this.zs = new Map(); this.seq = 0; this.queue = []; this.nextSpawn = 0; this.mul = D.waveMul(this.lvl, 1);
    this.lures = new Map(); this.lureSeq = 0; this.c4 = new Map(); this.roids = new Map(); this.burns = new Map();
    this.bests = new Map(); this.bested = new Set(); this.rewind = new Map(); this.started = false; this.ended = false;
  }
  get R() { return D.ARENA.radii[this.S.arena] || D.ARENA.radii[0]; }
  key() { return this.lvl ? String(this.lvl) : "inf"; }
  players() { const out = []; this.room.state.players.forEach((p, sid) => { if (!p.spec && !p.loading) out.push([sid, p]); }); return out; }
  alivePlayers() { return this.players().filter(([, p]) => !p.dead); }
  aliveCount() { let n = 0; for (const Z of this.zs.values()) if (!Z.dead) n++; return n; }
  nameOf(sid) { const Z = typeof sid === "string" && sid.startsWith("z:") ? this.zs.get(sid.slice(2)) : null; return Z ? Z.T.name : null; }
  isRoid(sid) { return (this.roids.get(sid) || 0) > Date.now(); }
  barAlive(g) { const b = this.S.bars.get(String(g)); return !!b && b.hp > 0; }

  // =====================================================================
  //  Joueurs
  // =====================================================================
  spawnPoint() { const a = Math.random() * Math.PI * 2, r = Math.random() * 3; return [Math.cos(a) * r, 0, Math.sin(a) * r - 1]; }
  onJoin(client, acc, p) {
    const sid = client.sessionId;
    p.team = 0; p.scrap = 0; p.score = 0; p.zk = 0;
    // le premier joueur (le chef) : le niveau demandé doit être débloqué sur son compte (sinon on lance le sien)
    if (!this.started) {
      this.started = true; this.S.until = Date.now() + D.TIMING.prep;
      if (this.inf && !D.infUnlocked(acc)) { this.inf = false; this.lvl = D.levelOfAcc(acc); this.S.lvl = this.lvl; }
      else if (!this.inf && this.lvl > D.levelOfAcc(acc)) { this.lvl = D.levelOfAcc(acc); this.S.lvl = this.lvl; }
    }
    if (this.inf && !D.infUnlocked(acc)) { p.spec = true; p.dead = true; client.send("notice", { text: "🔒 Termine le niveau 3 de Décharge pour jouer en Infini", color: "#ff8a3d" }); }
    if (this.S.phase === "won" || this.S.phase === "lost") { p.spec = true; p.dead = true; }
    const best = acc?.decharge?.best?.[this.key()] || 0; this.bests.set(sid, best);
    client.send("dch:me", { best, wave: acc?.decharge?.infWave || 0, lvl: this.lvl });
    const s = this.spawnPoint(); p.x = s[0]; p.y = 0; p.z = s[2];
  }
  onLeave(sid) { this.roids.delete(sid); this.bests.delete(sid); for (const [id, c] of this.c4) if (c.sid === sid) { this.room.removeProj(id); this.c4.delete(id); } }
  /** Mort d'un joueur : pas de réapparition avant la fin de la vague. Tout le monde à terre = partie perdue. */
  onPlayerDeath(sid) {
    this.roids.delete(sid); const p = this.room.state.players.get(sid); if (p) p.roid = 0;
    this.room.clientOf(sid)?.send("dch:down", {});
    this.checkDefeat();
  }
  checkDefeat() {
    if (this.ended || !this.started) return;
    const list = this.players(); if (!list.length) return;
    if (list.every(([, p]) => p.dead)) this.finish(false);
  }
  revive(sid, p) {
    const s = this.spawnPoint();
    Object.assign(p, { x: s[0], y: 0, z: s[2], sh: 0, dead: false, down: false, stunned: false, burning: false, anim: "idle" });
    this.room.applyMaxHp(sid, true);
    for (const it of p.inv) if (it.k && S.def(it.k).mag) it.a = this.room.magOf(sid, it.k, it.r);
    this.room.refreshWeapon(sid); this.room.history.delete(sid); this.room.bursts.delete(sid);
    this.room.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
  }
  reviveAll() { for (const [sid, p] of this.players()) if (p.dead) this.revive(sid, p); }

  // =====================================================================
  //  Vagues
  // =====================================================================
  step(dt, now) {
    const S = this.S;
    dt = this.lastStep ? Math.min(0.1, Math.max(0.001, (now - this.lastStep) / 1000)) : dt; this.lastStep = now; // temps réel écoulé (les ticks ne tombent pas toujours pile)
    if (!this.started) return;
    if (!this.room.state.players.size) return; // plus personne : tout s'arrête
    if ((S.phase === "prep" || S.phase === "pause") && now >= S.until) this.startWave(S.wave + 1, now);
    else if (S.phase === "wave") { this.spawnTick(now); if (!this.queue.length && !this.aliveCount()) this.waveCleared(now); }
    if (S.phase === "pause") { if (this.objAt && now >= this.objAt) { this.objAt = 0; this.startObjective(now); } if (this.obj) this.stepObjective(dt, now); }
    this.stepZombies(dt, now);
    this.stepLures(dt, now);
    this.stepBurns(dt, now);
    for (const [sid, t] of this.roids) if (now >= t) { this.roids.delete(sid); const p = this.room.state.players.get(sid); if (p) p.roid = 0; this.room.clientOf(sid)?.send("dch:roid", { ms: 0 }); }
    if ((this.tickN = (this.tickN || 0) + 1) % 15 === 0) this.checkDefeat();
  }
  startWave(n, now) {
    // mode niveaux : 5 vagues seulement (avant : une pause après la dernière — objectif bonus — lançait une 6e vague
    // inexistante et la boucle de la partie plantait à chaque tick)
    if (this.lvl && n > D.WAVES) return this.finish(true);
    const S = this.S; S.wave = n; S.phase = "wave"; this.mul = D.waveMul(this.lvl, n);
    const comp = D.waveOf(this.lvl, n), np = Math.max(1, this.players().length), more = 1 + 0.35 * (np - 1), list = [];
    for (const [k, c] of Object.entries(comp)) if (k !== "boss") for (let i = 0; i < Math.round(c * more); i++) list.push(k);
    // les zombies de base d'abord, les spéciaux mélangés ensuite (petit hasard)
    const order = { walker: 0, starved: 1, pig: 2, sprinter: 2, archer: 3, bullie: 4 };
    list.sort((a, b) => order[a] + Math.random() * 2.6 - order[b] - Math.random() * 2.6);
    for (let b = 0; b < (comp.boss || 0); b++) list.splice(Math.floor(list.length * (0.72 + 0.1 * b)), 0, "boss"); // le Démonteur arrive vers la fin
    if (this.obj) this.endObjective(false, null, now);
    this.queue = list; S.total = list.length; S.left = list.length; this.nextSpawn = now + 400;
    this.reviveAll();
    this.room.broadcast("dch:wave", { n, boss: (comp.boss || 0) > 0, total: list.length, last: !!this.lvl && n === D.WAVES });
  }
  spawnTick(now) {
    if (!this.queue.length || now < this.nextSpawn) return;
    if (this.aliveCount() >= (this.lvl ? D.MAX_ALIVE.levels : D.MAX_ALIVE.inf)) return;
    this.spawn(this.queue.shift(), now);
    const w = this.S.wave, gap = this.lvl ? Math.max(320, 1150 - 70 * w - 90 * this.lvl) : Math.max(230, 1050 - 32 * w);
    this.nextSpawn = now + gap * (0.6 + Math.random() * 0.8);
  }
  waveCleared(now) {
    const S = this.S, n = S.wave;
    for (const [sid, p] of this.players()) {
      p.scrap += D.waveScrap(this.lvl, n); p.score += D.waveScore(this.lvl, n);
      const acc = this.room.accs.get(sid);
      this.room.notifyNews(this.room.clientOf(sid), progression.record(acc, "zwave", { xp: D.waveXp(this.lvl, n), wave: n, inf: !this.lvl }));
      this.checkBest(sid, p);
    }
    if (this.lvl && n >= D.WAVES) return this.finish(true);
    S.phase = "pause"; S.until = now + (this.lvl ? D.TIMING.pause : D.TIMING.pauseInf); this.objAt = now + 3200; // objectif bonus juste après la bannière
    this.reviveAll(); // les joueurs à terre reviennent pour la pause (ils peuvent passer à l'établi)
    this.room.broadcast("dch:clear", { n, scrap: D.waveScrap(this.lvl, n), score: D.waveScore(this.lvl, n) });
  }
  /** Fin de partie : victoire (niveau terminé) ou défaite (tout le monde à terre — fin normale du mode infini). */
  finish(won) {
    if (this.ended) return; this.ended = true;
    if (this.obj) { this.obj = null; this.S.ot = ""; }
    const S = this.S; S.phase = won ? "won" : "lost"; S.until = Date.now() + D.TIMING.end; this.queue = [];
    const waves = won ? S.wave : Math.max(0, S.wave - 1), out = [];
    for (const [sid, p] of this.players()) {
      if (won) p.score += D.levelScore(this.lvl);
      const acc = this.room.accs.get(sid), res = progression.dchFinish(acc, { lvl: this.lvl, won, score: p.score, waves, kills: p.zk });
      this.room.notifyNews(this.room.clientOf(sid), res.news);
      out.push({ sid, name: p.name, score: p.score, zk: p.zk, newBest: res.newBest, prev: res.prev, first: res.first, xp: res.xp, rewards: res.rewards, next: res.next, unlockedInf: res.unlockedInf, waveBest: res.waveBest });
    }
    this.room.broadcast("dch:end", { won, lvl: this.lvl, wave: S.wave, waves, players: out });
  }
  /** « Meilleur score ! » dès que le joueur dépasse son record pendant la partie. */
  checkBest(sid, p) {
    const best = this.bests.get(sid) || 0;
    if (best > 0 && p.score > best && !this.bested.has(sid)) { this.bested.add(sid); this.room.clientOf(sid)?.send("dch:best", { prev: best }); this.room.broadcast("dch:bestall", { name: p.name }, { except: this.room.clientOf(sid) }); }
  }

  // =====================================================================
  //  Zombies : apparition et déplacement
  // =====================================================================
  spawn(kind, now, o = {}) {
    const T = D.ZT[D.ZI[kind]], id = String(++this.seq), s = new Zombie(), R = this.R;
    const g = o.gate ?? Math.floor(Math.random() * 3), a = D.ARENA.gates[g], dist = R + (T.boss ? 12 : o.near ? 4 : 7) + Math.random() * (o.near ? 5 : 13), lat = (Math.random() - 0.5) * 6;
    const x = Math.cos(a) * dist - Math.sin(a) * lat, z = Math.sin(a) * dist + Math.cos(a) * lat;
    const np = Math.max(1, this.players().length);
    const hp = clamp(Math.round(T.hp * this.mul.hp * (T.boss ? 1 + 0.5 * (np - 1) : 1)), 1, 65000);
    Object.assign(s, { x: +x.toFixed(2), z: +z.toFixed(2), y: -1.7, ry: +Math.atan2(-x, -z).toFixed(2), t: D.ZI[kind], hp, mhp: hp, st: ST.RISE });
    this.room.state.zombies.set(id, s);
    const rise = T.boss ? 2600 : 1300 + Math.random() * 600;
    const Z = { id, s, T, k: kind, x, z, y: -1.7, ry: s.ry, hp, mhp: hp, gate: g, side: "out", st: ST.RISE, riseAt: now, riseUntil: now + rise, lost: 0, crawl: false,
      spd: T.speed * this.mul.speed * (0.9 + Math.random() * 0.2), dmgMul: 1, nextAtk: now + 600, tgt: { x, y: -1.7, z, dead: false, hb: null }, hist: [], wob: Math.random() * 6 };
    if (T.limbs) { const k = T.limbs === 2 ? 2 : 1; Z.limbMax = { al: hp * 0.3 * k, ar: hp * 0.3 * k, ll: hp * 0.36 * k, lr: hp * 0.36 * k }; Z.limb = { ...Z.limbMax }; }
    if (T.boss) { this.S.boss = id; this.room.broadcast("dch:boss", { id, name: T.name }); }
    if (o.obj) Z.obj = true;
    if (o.gold) { Z.gold = true; Z.obj = true; Z.ga = a; Z.gdir = Math.random() < 0.5 ? 1 : -1; Z.escapeAt = o.escapeAt; s.fx = 2; }
    this.zs.set(id, Z); this.updateTgt(Z);
    return Z;
  }
  /** Le zombie est-il dans le couloir d'une brèche ? (g = la brèche, lat/along = position dans son axe) */
  corridor(x, z) {
    for (let g = 0; g < 3; g++) {
      const a = D.ARENA.gates[g], ax = Math.cos(a), az = Math.sin(a), along = x * ax + z * az, lat = -x * az + z * ax;
      if (along > 0 && Math.abs(lat) < D.ARENA.gateW / 2 - 0.2) return { g, along, lat, ax, az };
    }
    return null;
  }
  /** Point à atteindre pour aller vers (tx, tz) : par la brèche du zombie si la cible est dans le cercle et lui dehors. */
  navigate(Z, tx, tz) {
    const R = this.R, tIn = Math.hypot(tx, tz) < R - 0.2;
    if (Z.side === "in") return tIn ? [tx, tz] : null; // dedans : la viande dehors est ignorée
    if (!tIn) { // dehors → dehors : on contourne le mur
      const rz = Math.hypot(Z.x, Z.z), a0 = Math.atan2(Z.z, Z.x), a1 = Math.atan2(tz, tx), d = angDiff(a1, a0);
      if (Math.abs(d) > 0.5 && rz < R + 6) { const a = a0 + Math.sign(d) * 0.45; return [Math.cos(a) * Math.max(rz, R + 2.6), Math.sin(a) * Math.max(rz, R + 2.6)]; }
      return [tx, tz];
    }
    const a = D.ARENA.gates[Z.gate], ax = Math.cos(a), az = Math.sin(a), along = Z.x * ax + Z.z * az, lat = -Z.x * az + Z.z * ax;
    if (Math.abs(lat) < D.ARENA.gateW / 2 - 0.35 && along < R + 2.8) { // dans le couloir de sa brèche
      if (this.barAlive(Z.gate) && along > R + 0.5) { Z.atBar = along < R + 1.35; return [ax * (R + 1.05) - az * lat, az * (R + 1.05) + ax * lat]; }
      Z.atBar = false;
      return [ax * (R - 3) - az * lat * 0.5, az * (R - 3) + ax * lat * 0.5];
    }
    Z.atBar = false;
    const rz = Math.hypot(Z.x, Z.z);
    if (rz < R + 2.4) { const a0 = Math.atan2(Z.z, Z.x), d = angDiff(a, a0), step = Math.sign(d) * Math.min(Math.abs(d), 0.5); return [Math.cos(a0 + step) * (R + 2.9), Math.sin(a0 + step) * (R + 2.9)]; }
    return [ax * (R + 2.2), az * (R + 2.2)];
  }
  atSafeBench(p) {
    if (this.S.phase !== "pause") return false;
    const [x, z] = this.bench;
    return (p.x - x) ** 2 + (p.z - z) ** 2 <= 3.5 ** 2;
  }
  pickTarget(Z, now) {
    if (Z.T.meat) { // seuls les zombies de base (et l'Affamé) vont sur la viande
      let best = null, bd = 22;
      for (const L of this.lures.values()) {
        if (L.hp <= 0) continue;
        const lIn = Math.hypot(L.x, L.z) < this.R; if (!lIn && Z.side === "in") continue;
        const d = Math.hypot(L.x - Z.x, L.z - Z.z); if (d < bd) { bd = d; best = L; }
      }
      if (best) { Z.tg = { kind: "meat", L: best }; return; }
    }
    let best = null, bd = Infinity;
    const ob = Z.obj && !Z.gold ? this.obj : null; // escorte d'un objectif bonus : elle garde l'objectif, sans chasser
    for (const [sid, p] of this.room.state.players) {
      if (p.dead || p.spec || p.loading || (Z.obj && this.atSafeBench(p))) continue;
      if (ob && Math.hypot(p.x - ob.x, p.z - ob.z) > ob.r + 7) continue;
      const d = Math.hypot(p.x - Z.x, p.z - Z.z) - (Z.tg && Z.tg.sid === sid ? 1.5 : 0); if (d < bd) { bd = d; best = sid; } }
    Z.tg = best ? { kind: "p", sid: best } : null;
  }
  setSt(Z, st) { Z.st = st; if (Z.s.st !== st) Z.s.st = st; }
  stepZombies(dt, now) {
    const R = this.R, P = this.room.state.players;
    if (this.S.phase === "pause" && this.benchRadius !== R) {
      this.bench = D.benchPos(R); this.benchRadius = R;
    }
    for (const Z of this.zs.values()) {
      if (Z.dead) continue;
      const T = Z.T;
      if (Z.st === ST.RISE) {
        Z.y = -1.7 + clamp((now - Z.riseAt) / (Z.riseUntil - Z.riseAt), 0, 1) * 1.7;
        if (now >= Z.riseUntil) { Z.y = 0; if (T.boss) { this.setSt(Z, ST.ROAR); Z.roarUntil = now + 1900; this.room.broadcast("dch:roar", { id: Z.id }); } else this.setSt(Z, ST.WALK); }
        continue;
      }
      if (Z.st === ST.ROAR) { if (now < Z.roarUntil) { continue; } this.setSt(Z, ST.WALK); }
      if (Z.kb) { // projeté (coup de poing aux stéroïdes, explosion) : glisse, puis se relève
        const k = Math.max(0, 1 - dt * 3.2); Z.x += Z.kb.vx * dt; Z.z += Z.kb.vz * dt; Z.kb.vx *= k; Z.kb.vz *= k;
        if (now >= Z.kb.until) { Z.kb = null; this.setSt(Z, ST.WALK); } else this.setSt(Z, ST.KNOCK);
        this.constrain(Z); continue;
      }
      if (Z.stunUntil > now) { this.setSt(Z, ST.STUN); continue; }
      if (Z.atk) { // coup en cours : on finit le geste
        const p = Z.atk.sid ? P.get(Z.atk.sid) : null; if (p) this.face(Z, p.x, p.z, dt, 10);
        if (now >= Z.atk.at) this.resolveAttack(Z, now); continue;
      }
      if (Z.gold) { this.stepGold(Z, dt, now); if (!Z.dead) { this.constrain(Z); } continue; }
      if (Z.charge) { this.stepCharge(Z, dt, now); this.constrain(Z); continue; }
      if (Z.draw) { // archer : bandage de l'arc, puis tir
        const p = P.get(Z.draw.sid); if (p) this.face(Z, p.x, p.z, dt, 8);
        if (now >= Z.draw.until) { this.shootArrow(Z, Z.draw.sid, now); Z.draw = null; this.setSt(Z, ST.IDLE); }
        continue;
      }
      if (Z.leave) { // escorte d'un objectif terminé : elle s'en va (sans attaquer) puis disparaît
        if (now >= Z.leaveAt || Math.hypot(Z.leave[0] - Z.x, Z.leave[1] - Z.z) < 1) { this.despawn(Z); continue; }
        this.move(Z, Z.leave[0], Z.leave[1], Z.spd, dt); this.setSt(Z, ST.WALK); this.constrain(Z); continue;
      }
      if (now >= (Z.retarget || 0)) { Z.retarget = now + 300 + Math.random() * 250; this.pickTarget(Z, now); }
      if (!Z.tg && Z.obj && !Z.gold && this.obj) { // poste de garde autour de l'objectif
        const ob = this.obj; Z.post ??= Math.random() * Math.PI * 2;
        const gx = ob.x + Math.cos(Z.post) * (ob.r + 1.5), gz = ob.z + Math.sin(Z.post) * (ob.r + 1.5);
        if (Math.hypot(gx - Z.x, gz - Z.z) > 0.8) { this.move(Z, gx, gz, Z.spd, dt); this.setSt(Z, ST.WALK); } else this.setSt(Z, ST.IDLE);
        this.constrain(Z); continue;
      }
      const tg = Z.tg; let tx, tz, p = null;
      if (tg && tg.kind === "meat") { if (tg.L.hp <= 0 || !this.lures.has(tg.L.id)) { Z.tg = null; continue; } tx = tg.L.x; tz = tg.L.z; }
      else if (tg && tg.kind === "p") { p = P.get(tg.sid); if (!p || p.dead || (Z.obj && this.atSafeBench(p))) { Z.tg = null; Z.retarget = 0; this.setSt(Z, ST.IDLE); continue; } tx = p.x; tz = p.z; }
      else { this.setSt(Z, ST.IDLE); continue; }
      const dist = Math.hypot(tx - Z.x, tz - Z.z), armless = (Z.lost & (LB.al | LB.ar)) === (LB.al | LB.ar);
      // ---- viande : on mange ----
      if (tg.kind === "meat" && dist < 0.95) { this.face(Z, tx, tz, dt, 6); this.setSt(Z, ST.EAT); tg.L.hp -= (T.eat || 7) * (Z.crawl ? 0.7 : 1) * dt; continue; }
      // ---- archer : se poste et tire par-dessus le mur ----
      if (T.ranged && !(Z.lost & (LB.al | LB.ar)) && p) {
        Z.enterAt ??= now + 32000;
        const inside = Z.side === "in", aimable = dist > 5 && dist < (inside ? 15 : 34);
        if (!inside && now < Z.enterAt) {
          if (!Z.station) { const a = D.ARENA.gates[Z.gate] + (Math.random() - 0.5) * 0.7, r = R + 5 + Math.random() * 4; Z.station = [Math.cos(a) * r, Math.sin(a) * r]; }
          if (Math.hypot(Z.station[0] - Z.x, Z.station[1] - Z.z) > 0.6) { this.move(Z, Z.station[0], Z.station[1], Z.spd, dt); this.setSt(Z, ST.WALK); }
          else { this.face(Z, tx, tz, dt, 5); this.setSt(Z, ST.IDLE); if (aimable && now >= Z.nextAtk) this.startDraw(Z, tg.sid, now); }
          this.constrain(Z); continue;
        }
        if (aimable && now >= Z.nextAtk && Math.random() < 0.02) { this.startDraw(Z, tg.sid, now); continue; }
      }
      // ---- cochon : charge ----
      if (T.charge && p && Z.side === "in" && now >= Z.nextAtk && dist < 9 && dist > 2.2 && !(Z.lost & (LB.ll | LB.lr))) {
        Z.charge = { phase: "windup", until: now + 650, dx: (tx - Z.x) / dist, dz: (tz - Z.z) / dist, sid: tg.sid }; Z.nextAtk = now + T.cd; this.setSt(Z, ST.WINDUP); continue;
      }
      // ---- attaque au corps-à-corps ----
      const reach = (Z.crawl ? 0.95 : T.reach) + 0.35;
      if (p && dist < reach && Math.abs(p.y - Z.y) < 1.7) {
        this.face(Z, tx, tz, dt, 10);
        if (now >= Z.nextAtk) this.startAttack(Z, tg.sid, now, armless);
        else this.setSt(Z, ST.IDLE);
        continue;
      }
      // ---- déplacement ----
      const goal = this.navigate(Z, tx, tz);
      if (!goal) { Z.tg = null; Z.retarget = 0; continue; }
      if (Z.atBar && this.barAlive(Z.gate)) { // rambarde : il faut la casser
        this.face(Z, goal[0] + Math.cos(D.ARENA.gates[Z.gate]) * -3, goal[1] + Math.sin(D.ARENA.gates[Z.gate]) * -3, dt, 6);
        if (T.boss) this.breakBar(Z.gate, 99999, Z);
        else if (!T.ranged) { this.setSt(Z, ST.BREAK); this.hitBar(Z.gate, (T.barDps || 14) * (Z.crawl ? 0.5 : 1) * dt, Z); }
        continue;
      }
      let v = Z.spd;
      if (Z.crawl) v = Z.k === "sprinter" ? 1.4 : 0.8;
      else if (Z.lost & (LB.ll | LB.lr)) v *= Z.k === "sprinter" ? 0.4 : 0.55; // une jambe en moins : il boite
      else if ((Z.k === "walker" || Z.k === "starved") && p && dist < 4) v *= 1.55; // petite ruée au contact
      if (Z.slowUntil > now) v *= 0.35;
      if (Z.burnUntil > now) v *= 1.15;
      this.move(Z, goal[0], goal[1], v, dt);
      this.setSt(Z, Z.k === "sprinter" && !Z.crawl && !(Z.lost & (LB.ll | LB.lr)) ? ST.RUN : T.boss && dist < 9 ? ST.RUN : ST.WALK);
      this.constrain(Z);
    }
    this.separate(dt);
    // Un seul instantané après la résolution des contacts, y compris pour le tir.
    if (this.zs.size) {
      this.S.stamp = now >>> 0;
      const compact = this.room.clients.every(c => c.compact);
      for (const Z of this.zs.values()) if (!Z.dead) this.sync(Z, now, compact);
    }
  }
  face(Z, tx, tz, dt, k) { const want = Math.atan2(tx - Z.x, tz - Z.z); Z.ry += angDiff(want, Z.ry) * Math.min(1, dt * k); }
  move(Z, tx, tz, v, dt) {
    const dx = tx - Z.x, dz = tz - Z.z, d = Math.hypot(dx, dz); if (d < 0.05) return;
    let mx = dx / d, mz = dz / d;
    if (Z.k === "sprinter" && !Z.crawl) { const w = Math.sin(Date.now() / 260 + Z.wob) * 0.35; const ox = mx, oz = mz; mx = ox - oz * w; mz = oz + ox * w; const l = Math.hypot(mx, mz); mx /= l; mz /= l; } // zigzag
    const step = Math.min(d, v * dt); Z.x += mx * step; Z.z += mz * step;
    this.face(Z, Z.x + mx, Z.z + mz, dt, Z.T.boss ? 4 : 8);
  }
  /** Le mur du cercle : on ne le traverse que par une brèche ouverte. */
  constrain(Z) {
    const R = this.R, r = Math.hypot(Z.x, Z.z), rr = Z.T.r * 0.6 + 0.2, C = this.corridor(Z.x, Z.z), open = C && !this.barAlive(C.g);
    if (Z.side === "out") {
      if (open && r < R - 0.4) Z.side = "in";
      else if (r < R + rr && !(open || (C && r > R + 0.45))) { const k = (R + rr) / Math.max(r, 0.01); Z.x *= k; Z.z *= k; }
      else if (C && !open && r < R + 0.5) { const k = (R + 0.5) / Math.max(r, 0.01); Z.x *= k; Z.z *= k; } // rambarde
    } else {
      if (r > R - rr && !open) { const k = (R - rr) / r; Z.x *= k; Z.z *= k; }
      if (r > R + 1) Z.side = "out";
    }
    const H = 44; Z.x = clamp(Z.x, -H, H); Z.z = clamp(Z.z, -H, H);
  }
  /** Les zombies ne se superposent pas ; le Démonteur écrase ceux qui sont sur son passage. */
  separate(dt) {
    const list = []; for (const Z of this.zs.values()) if (!Z.dead && Z.st !== ST.RISE) list.push(Z);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, min = a.T.r + b.T.r - 0.15, d2 = dx * dx + dz * dz;
      if (a.dead || b.dead || d2 >= min * min || d2 < 1e-6) continue;
      if (a.T.boss !== b.T.boss) { const victim = a.T.boss ? b : a, boss = a.T.boss ? a : b; if (boss.st === ST.RUN || boss.st === ST.WALK) { this.kill(victim, "z:" + boss.id, "zcrush", "tr", { x: (victim.x - boss.x) * 3, y: 1, z: (victim.z - boss.z) * 3 }, { crush: true }, victim.hp); continue; } }
      const d = Math.sqrt(d2), push = (min - d) * 0.5, nx = dx / d, nz = dz / d;
      const wa = a.T.boss ? 0 : b.T.boss ? 1 : 0.5, wb = 1 - wa;
      a.x -= nx * push * 2 * wa; a.z -= nz * push * 2 * wa; b.x += nx * push * 2 * wb; b.z += nz * push * 2 * wb;
    }
  }
  sync(Z, now, compact) {
    const s = Z.s, x = Math.round(Z.x * 100), z = Math.round(Z.z * 100);
    const ry = Math.atan2(Math.sin(Z.ry), Math.cos(Z.ry));
    // ±44 m dans l'arène. Deux coordonnées au centimètre dans un uint32.
    if (compact) {
      s.xy = (x + 8192) * 16384 + z + 8192;
      s.face = Math.round(ry * 127 / Math.PI);
    } else {
      s.xy = 0; s.x = x / 100; s.z = z / 100;
      if (Math.abs(s.ry - ry) > 0.015) s.ry = Math.round(ry * 100) / 100;
    }
    s.y = Math.round(Z.y * 100) / 100;
    const fx = (Z.burnUntil > now ? 1 : 0) | (Z.gold ? 2 : 0); if (s.fx !== fx) s.fx = fx;
    this.updateTgt(Z);
    const h = Z.hist, pt = h.length >= 12 ? h.shift() : {}; pt.t = now; pt.low = !!Z.crawl || Z.st === ST.KNOCK; pt.x = Z.x; pt.z = Z.z; pt.y = Z.y; pt.ry = Z.ry; h.push(pt);
  }
  /** Cible vue par les armes (projectiles, explosions, corps-à-corps). */
  updateTgt(Z) { const t = Z.tgt; t.x = Z.x; t.y = Z.y; t.z = Z.z; t.dead = !!Z.dead; t.hb = this.hitbox(Z, Z); }
  hitbox(Z, at) {
    return zombieBox(Z.T, at, at.ry ?? Z.ry, at.low ?? (Z.crawl || Z.st === ST.KNOCK));
  }
  /** Position d'un zombie à l'instant t (ce que voyait le tireur). */
  posAt(Z, t) {
    const h = Z.hist; if (!h.length) return Z;
    for (let i = h.length - 1; i >= 0; i--) { const a = h[i]; if (t < a.t) continue; const b = h[i + 1]; if (!b) return a; const k = (t - a.t) / Math.max(1, b.t - a.t); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, ry: a.ry + angDiff(b.ry, a.ry) * k, low: a.low }; }
    return h[0];
  }
  /** Cibles des tirs (rembobinées comme les passants). */
  hitTargets(sid, out, stamp) {
    const now = Date.now(), rtt = this.room.rtt.get(sid) ?? 80;
    // L'horloge transmise est celle du serveur (modulo 2^32). Rejet des dates
    // futures et plafond indépendant du ping annoncé par le tireur.
    const age = (now - stamp) >>> 0;
    const at = now - (Number.isInteger(stamp) && age <= Math.min(280, rtt + 180) ? age : Math.min(280, rtt + 100));
    for (const Z of this.zs.values()) if (!Z.dead) { const p = this.posAt(Z, at); this.rewind.set("z:" + Z.id, p); out.push({ sid: "z:" + Z.id, hb: this.hitbox(Z, p) }); }
  }
  forTargets(fn) { for (const Z of this.zs.values()) if (!Z.dead) fn(Z.tgt, "z:" + Z.id); }
  /** Zone touchée par une balle : tête, torse, bras ou jambe (côté gauche/droite du zombie). */
  zoneAt(sid, pt, head) {
    if (head) return "hd";
    const Z = this.zs.get(String(sid).slice(2)); if (!Z || !Z.T.limbs) return "tr";
    const at = this.rewind.get(sid) || Z, sc = Z.T.h / 1.75, ry = at.ry ?? Z.ry;
    const lat = (pt[0] - at.x) * -Math.cos(ry) + (pt[2] - at.z) * Math.sin(ry), y = (pt[1] - (at.y || 0)) / sc;
    if (Z.crawl) return Math.abs(lat) > 0.18 ? (lat > 0 ? "ar" : "al") : "tr";
    let zone = y < 0.86 ? (lat > 0 ? "lr" : "ll") : Math.abs(lat) > 0.19 * sc && y < 1.48 ? (lat > 0 ? "ar" : "al") : "tr";
    if (LB[zone] && Z.lost & LB[zone]) zone = "tr";
    return zone;
  }

  // =====================================================================
  //  Attaques des zombies
  // =====================================================================
  startAttack(Z, sid, now, armless) {
    const T = Z.T, stomp = T.boss && (Z.atkN = (Z.atkN || 0) + 1) % 3 === 0;
    Z.atk = { sid, at: now + (stomp ? 850 : T.wind * (Z.crawl ? 1.25 : 1)), kind: stomp ? "stomp" : armless || Z.crawl ? "bite" : T.boss ? "smash" : Z.k === "bullie" ? "punch" : "claw" };
    Z.nextAtk = now + T.cd * (Z.crawl ? 1.3 : 1); Z.s.as = (Z.s.as + 1) % 256;
    this.setSt(Z, stomp ? ST.STOMP : ST.ATTACK);
  }
  resolveAttack(Z, now) {
    const A = Z.atk, T = Z.T; Z.atk = null; this.setSt(Z, ST.IDLE);
    const mul = this.mul.dmg * (A.kind === "bite" ? 0.6 : 1) * ((Z.lost & (LB.al | LB.ar)) && A.kind !== "bite" ? 0.7 : 1);
    if (A.kind === "stomp") {
      this.room.broadcast("dch:stomp", { id: Z.id, x: +Z.x.toFixed(2), z: +Z.z.toFixed(2) });
      for (const [sid, p] of this.alivePlayers()) {
        const dx = p.x - Z.x, dz = p.z - Z.z, d = Math.hypot(dx, dz); if (d > 4.8 || p.y > Z.y + 1.4) continue;
        const k = 1 - d / 4.8; this.room.damage("z:" + Z.id, sid, Math.round(38 * mul * (0.5 + 0.5 * k)), "zstomp", { x: dx / (d || 1) * 9, y: 5, z: dz / (d || 1) * 9 }, false);
        this.room.stun(sid, 800, true);
      }
      return;
    }
    const p = this.room.state.players.get(A.sid); if (!p || p.dead || (Z.obj && this.atSafeBench(p))) return;
    const d = Math.hypot(p.x - Z.x, p.z - Z.z), reach = (Z.crawl ? 0.95 : T.reach) + 0.75;
    if (d > reach || Math.abs(p.y - Z.y) > 1.8) return; // esquivé
    const push = T.boss ? 11 : T.push || 0, nx = (p.x - Z.x) / (d || 1), nz = (p.z - Z.z) / (d || 1);
    this.room.damage("z:" + Z.id, A.sid, Math.max(1, Math.round(T.dmg * mul)), A.kind === "bite" ? "zbite" : T.boss ? "zsmash" : Z.k === "bullie" ? "zpunch" : "zclaw", push ? { x: nx * push, y: T.boss ? 6 : 2.5, z: nz * push } : null, false);
  }
  stepCharge(Z, dt, now) {
    const C = Z.charge, P = this.room.state.players;
    if (C.phase === "windup") {
      const p = P.get(C.sid); if (p && now < C.until - 150) { const d = Math.hypot(p.x - Z.x, p.z - Z.z) || 1; C.dx = (p.x - Z.x) / d; C.dz = (p.z - Z.z) / d; }
      this.face(Z, Z.x + C.dx, Z.z + C.dz, dt, 12);
      if (now >= C.until) { C.phase = "run"; C.until = now + 1300; this.setSt(Z, ST.CHARGE); }
      return;
    }
    const v = Z.T.charge * this.mul.speed * (Z.lost & (LB.ll | LB.lr) ? 0.5 : 1);
    Z.x += C.dx * v * dt; Z.z += C.dz * v * dt; this.face(Z, Z.x + C.dx, Z.z + C.dz, dt, 12);
    let end = now >= C.until;
    for (const [sid, p] of this.alivePlayers()) {
      if (Math.hypot(p.x - Z.x, p.z - Z.z) > 1.1 || Math.abs(p.y - Z.y) > 1.4) continue;
      this.room.damage("z:" + Z.id, sid, Math.round(Z.T.dmg * this.mul.dmg), "zcharge", { x: C.dx * 10, y: 4, z: C.dz * 10 }, false); end = true; break;
    }
    if (Math.hypot(Z.x, Z.z) > this.R - 0.8 && Z.side === "in") end = true; // le mur arrête la charge
    if (end) { Z.charge = null; this.setSt(Z, ST.IDLE); Z.slowUntil = now + 800; }
  }
  startDraw(Z, sid, now) { Z.draw = { sid, until: now + 1000 }; Z.nextAtk = now + Z.T.cd * (0.85 + Math.random() * 0.3); Z.s.as = (Z.s.as + 1) % 256; this.setSt(Z, ST.DRAW); }
  /** Flèche en cloche : passe par-dessus le mur (vitesse fixe, tir tendu si possible, sinon en cloche). */
  shootArrow(Z, sid, now) {
    const p = this.room.state.players.get(sid);
    if (!p || p.dead || Z.dead || (Z.lost & (LB.al | LB.ar))) return;
    const ox = Z.x + Math.sin(Z.ry) * 0.4, oz = Z.z + Math.cos(Z.ry) * 0.4, oy = Z.y + 1.5;
    const h = this.room.history.get(sid);
    let vx = 0, vz = 0; if (h && h.length > 4) { const a = h[h.length - 5], b = h[h.length - 1], dtt = Math.max(0.05, (b.t - a.t) / 1000); vx = (b.x - a.x) / dtt; vz = (b.z - a.z) / dtt; }
    const v = 24, g = 9.8; let tx = p.x, tz = p.z; const ty = p.y + 1.05;
    const lead = 0.15 + Math.random() * 0.4; // anticipation imparfaite (avant : 70 %, toujours)
    for (let i = 0; i < 2; i++) { const t = Math.hypot(tx - ox, tz - oz) / (v * 0.8); tx = p.x + vx * t * lead; tz = p.z + vz * t * lead; }
    // dispersion : un archer pourri vise mal, et de plus en plus mal avec la distance (rate souvent de loin)
    { const d0 = Math.hypot(tx - ox, tz - oz), e = (0.5 + d0 * 0.065) * (Math.random() + Math.random() - 1), a = Math.random() * Math.PI * 2; tx += Math.cos(a) * e; tz += Math.sin(a) * e; }
    const dx = tx - ox, dz = tz - oz, d = Math.hypot(dx, dz), hy = ty - oy, v2 = v * v, disc = v2 * v2 - g * (g * d * d + 2 * hy * v2);
    if (disc < 0 || d < 1) return;
    const lo = Math.atan((v2 - Math.sqrt(disc)) / (g * d)), hi = Math.atan((v2 + Math.sqrt(disc)) / (g * d)), R = this.R;
    const clears = th => { // hauteur au passage du mur
      if (Z.side === "in") return true;
      const r0 = Math.hypot(ox, oz); if (r0 <= R) return true;
      for (let k = 0.05; k < 1; k += 0.05) { const x = ox + dx * k, z = oz + dz * k; if (Math.hypot(x, z) <= R + 0.3) { const s = d * k, y = oy + Math.tan(th) * s - g * s * s / (2 * v2 * Math.cos(th) ** 2); return y > D.ARENA.wallH + 0.5; } }
      return true;
    };
    const th = clears(lo) ? lo : hi, c = Math.cos(th);
    const dir = [dx / d * c, Math.sin(th), dz / d * c];
    this.room.spawnProj("rarrow", [ox, oy, oz], dir, v, "z:" + Z.id, { st: { dmg: Math.round(Z.T.dmg * this.mul.dmg), proj: { kind: "rarrow", grav: g, radius: 0.08, life: 5 } } });
    this.room.broadcast("dch:shoot", { id: Z.id });
  }

  // =====================================================================
  //  Rambardes (bordures en bois devant les brèches)
  // =====================================================================
  hitBar(g, n, Z) {
    const b = this.S.bars.get(String(g)); if (!b || b.hp <= 0) return;
    b.acc = (b.acc || 0) + n; if (b.acc < 1) return; const k = Math.floor(b.acc); b.acc -= k;
    b.hp = Math.max(0, b.hp - k);
    if (b.hp <= 0) this.breakBar(g, 0, Z);
  }
  breakBar(g, _n, Z) {
    const b = this.S.bars.get(String(g)); if (!b) return; const had = b.hp > 0; b.hp = 0; b.acc = 0;
    if (had) this.room.broadcast("dch:barbreak", { g, boss: !!(Z && Z.T.boss) });
  }

  // =====================================================================
  //  Dégâts subis par les zombies (membres, mort)
  // =====================================================================
  damage(by, id, amount, weapon, impulse, head, info) {
    const Z = this.zs.get(id); if (!Z || Z.dead || !(amount > 0) || Z.st === ST.RISE && Z.y < -1.2) return;
    info = info || {};
    const now = Date.now(), ctx = this.room.ctx, A1 = this.room.adren.get(by), k = A1 ? A1.deal : 1;
    // dégâts par zone (les plombs d'un fusil à pompe peuvent toucher plusieurs zones)
    const zones = info.zones || { [info.zone || (head ? "hd" : "tr")]: amount };
    let total = 0, main = "tr", mainD = -1, severed = 0;
    for (const [zn, d0] of Object.entries(zones)) {
      const zone = Z.T.limbs ? zn : zn === "hd" ? "hd" : "tr", d = d0 * k * (ZMUL[zone] || 1);
      total += d; if (d > mainD) { mainD = d; main = zone; }
      if (Z.limb && LB[zone] && !(Z.lost & LB[zone])) {
        Z.limb[zone] -= d;
        const big = d >= Z.limbMax[zone] * 0.75 || (ctx === "boom" && d >= Z.limbMax[zone] * 0.4 && Math.random() < 0.6);
        if (Z.limb[zone] <= 0 || big) severed |= LB[zone];
      }
    }
    if (ctx === "boom" && Z.limb && total >= Z.mhp * 0.3) for (const zn of ["al", "ar", "ll", "lr"]) if (!(Z.lost & LB[zn]) && Math.random() < 0.3) severed |= LB[zn]; // le souffle arrache des membres
    total = Math.max(1, Math.round(total));
    Z.hp = Math.max(0, Z.hp - total); Z.s.hp = Math.min(65535, Z.hp);
    if (by && !String(by).startsWith("z:")) Z.lastBy = by;
    const dir = this.dirOf(Z, by, impulse);
    const lethal = Z.hp <= 0;
    if (severed && !lethal) this.sever(Z, severed, by);
    if (!lethal) {
      // réactions : stupeur des gros coups, recul des explosions / coups puissants
      if (weapon === "shock") Z.stunUntil = now + 1800;
      const ML = S.def(weapon)?.melee; if (ML && ctx !== "thrown" && (ML.stun || ML.down)) Z.stunUntil = now + (ML.stun || ML.down);
      if (total >= Z.mhp * 0.25 && !Z.T.boss) Z.slowUntil = now + 320;
      if (impulse && !Z.T.boss && Z.k !== "bullie" && (ctx === "boom" || Math.hypot(impulse.x, impulse.z) > 5)) { Z.kb = { vx: impulse.x * 0.45, vz: impulse.z * 0.45, until: now + 700 }; Z.atk = null; Z.charge = null; Z.draw = null; }
    }
    this.room.broadcast("zh", [Z.id, ZONE[main] ?? 1, lethal ? 0 : severed, Math.round(dir[0] * 100), Math.round(dir[1] * 100), total, by || "", head ? 1 : 0]);
    if (lethal) this.kill(Z, by, weapon, main, impulse, { ...info, dir }, total, severed);
  }
  dirOf(Z, by, impulse) {
    if (impulse && Math.hypot(impulse.x, impulse.z) > 0.2) { const l = Math.hypot(impulse.x, impulse.z); return [impulse.x / l, impulse.z / l]; }
    const p = this.room.state.players.get(by); if (p) { const dx = Z.x - p.x, dz = Z.z - p.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
    return [Math.sin(Z.ry + Math.PI), Math.cos(Z.ry + Math.PI)];
  }
  sever(Z, mask, by) {
    const was = Z.lost; Z.lost |= mask; Z.s.lb = Z.lost;
    if ((Z.lost & (LB.ll | LB.lr)) === (LB.ll | LB.lr) && !Z.crawl) { Z.crawl = true; Z.atk = null; Z.charge = null; }
    const n = [LB.ll, LB.lr, LB.al, LB.ar].filter(b => (mask & b) && !(was & b)).length;
    const p = this.room.state.players.get(by);
    if (p && n) { p.score += 5 * n; this.room.notifyNews(this.room.clientOf(by), progression.record(this.room.accs.get(by), "zlimb", { n })); this.checkBest(by, p); }
  }
  /** Façon de mourir (jouée par le jeu) selon l'arme, la zone touchée et la puissance du coup. */
  deathType(Z, weapon, zone, info, dmg) {
    const ctx = this.room.ctx, D0 = S.def(weapon), cat = D0 ? D0.cat : "";
    if (info.crush) return "crush";
    if (Z.T.boss) return ctx === "boom" ? "bossblast" : "bossfall";
    if (ctx === "roid") return "punch";
    if (ctx === "boom" || weapon === "explosion") { const B = this.room.blast; const d = B ? Math.hypot(Z.x - B.x, Z.z - B.z) : 99; return B && d < B.r * 0.55 ? "blast" : "launch"; }
    if (weapon === "flamethrower" || weapon === "molotov" || info.burn) return "burn";
    if (weapon === "shock") return "zap";
    if (Z.k === "pig") return zone === "hd" && dmg >= 28 ? "headpop" : cat === "shotgun" && (info.dist ?? 99) < 7 ? "launch" : "collapse";
    if (D0 && D0.arch === "melee" && ctx !== "thrown") {
      if (BLADES.has(weapon)) return zone === "hd" ? "behead" : (weapon === "katana" || weapon === "axe") && zone === "tr" ? "halve" : zone === "ll" || zone === "lr" ? "legoff" : "cut";
      return zone === "hd" ? "headsmash" : "knock";
    }
    if (ctx === "thrown" && D0 && BLADES.has(weapon)) return zone === "hd" ? "behead" : "collapse";
    if (cat === "shotgun") return zone === "hd" ? "headflip" : (info.dist ?? 99) < 7 ? "burst" : "launch";
    if (cat === "lmg" && zone !== "hd") return "shred";
    if (zone === "hd") return dmg >= 28 ? "headpop" : "headshot";
    if (zone === "ll" || zone === "lr") return "legoff";
    if (zone === "al" || zone === "ar") return "armoff";
    if (dmg >= 60) return "launch";
    return Z.crawl ? "flat" : "collapse";
  }
  kill(Z, by, weapon, zone, impulse, info = {}, dmg = 0, severed = 0) {
    if (Z.dead) return; Z.dead = true; Z.hp = 0; Z.s.hp = 0; Z.atk = null; Z.charge = null; Z.draw = null;
    const S2 = this.S, T = Z.T, how = this.deathType(Z, weapon, zone, info, dmg), dir = info.dir || this.dirOf(Z, by, impulse);
    const force = how === "blast" ? 13 : how === "punch" ? 17 : how === "headflip" ? 9 : how === "launch" ? 8 : how === "burst" ? 7 : how === "knock" ? 7 : how === "crush" ? 4 : 3;
    this.setSt(Z, ST.DEAD); Z.s.lb = Z.lost | severed;
    this.room.broadcast("zk", { i: Z.id, h: how, x: +Z.x.toFixed(2), z: +Z.z.toFixed(2), ry: +Z.ry.toFixed(2), dx: +dir[0].toFixed(2), dz: +dir[1].toFixed(2), f: force, zn: ZONE[zone] ?? 1, lb: Z.lost | severed, w: weapon, by: by || "", bx: this.room.blast ? +this.room.blast.x.toFixed(1) : null, bz: this.room.blast ? +this.room.blast.z.toFixed(1) : null });
    if (!Z.obj) S2.left = Math.max(0, S2.left - 1);
    if (Z.gold && this.obj && this.obj.t === "gold") this.endObjective(true, by && !String(by).startsWith("z:") ? by : Z.lastBy, Date.now());
    if (S2.boss === Z.id) { S2.boss = ""; this.room.broadcast("dch:bossdown", { id: Z.id, by: this.room.state.players.get(by)?.name || "" }); }
    // récompenses du tueur (le dernier joueur à l'avoir touché si c'est le feu ou un écrasement)
    const killer = by && !String(by).startsWith("z:") ? by : Z.lastBy;
    const p = killer && this.room.state.players.get(killer);
    if (p) {
      const head = zone === "hd";
      p.score += Math.round(T.score * (head ? 1.5 : 1)); p.scrap += T.scrap; p.zk++;
      this.room.notifyNews(this.room.clientOf(killer), progression.record(this.room.accs.get(killer), "zkill", { type: T.id, head, boss: !!T.boss, xp: Math.round(T.xp * D.killXpMul(this.lvl)), roid: this.room.ctx === "roid", c4: weapon === "c4", weapon }));
      this.room.clientOf(killer)?.send("dch:kill", { s: Math.round(T.score * (head ? 1.5 : 1)), c: T.scrap, t: T.id, head });
      this.checkBest(killer, p);
    }
    // butin : viande du cochon (attire les zombies là où il est mort), arc de l'archer
    if (Z.k === "pig") { const pk = this.room.drop("meat", Z.x, 0, Z.z, null, 0, 0, 1); this.room.dropInfo.delete(pk); this.addLure(Z.x, 0.1, Z.z, 70, pk); }
    if (T.ranged && !(Z.lost & (LB.al | LB.ar))) { const pk = this.room.drop("zbow", Z.x + 0.4, 0, Z.z, null, 2, 1, 1); this.room.dropInfo.get(pk).t = Date.now() + 30000; }
    for (const [pid, c] of this.c4) if (c.zid === Z.id) { c.zid = null; const pr = this.room.projs.get(pid); if (pr) { pr.y = 0.12; pr.synced = false; } } // le C4 retombe au sol
    this.burns.delete(Z.id);
    this.room.clock.setTimeout(() => { this.room.state.zombies.delete(Z.id); this.zs.delete(Z.id); this.rewind.delete("z:" + Z.id); }, 300);
  }

  // =====================================================================
  //  Feu, étourdissements
  // =====================================================================
  ignite(id, dps, ms, by) { const Z = this.zs.get(id); if (!Z || Z.dead) return; const b = this.burns.get(id); this.burns.set(id, { until: Math.max(b?.until || 0, Date.now() + ms), dps: Math.max(dps, 10), by, acc: b?.acc || 0 }); Z.burnUntil = Date.now() + ms; }
  stepBurns(dt, now) {
    for (const [id, b] of this.burns) {
      const Z = this.zs.get(id); if (!Z || Z.dead || now > b.until) { this.burns.delete(id); continue; }
      b.acc += b.dps * dt; if (b.acc < 4) continue; const n = Math.floor(b.acc); b.acc -= n;
      this.damage(b.by, id, n, "flamethrower", null, false, { burn: true, zone: "tr" });
    }
  }

  // =====================================================================
  //  Viande (appât)
  // =====================================================================
  addLure(x, y, z, hp = 100, pk = "") {
    const id = "m" + (++this.lureSeq), m = new Meat(); Object.assign(m, { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), hp: 100, pk });
    this.S.meats.set(id, m); this.lures.set(id, { id, x, z, y, hp, max: hp, pk, s: m });
    this.room.broadcast("dch:meat", { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
  }
  stepLures() {
    for (const [id, L] of this.lures) {
      if (L.pk && !this.room.state.pickups.has(L.pk)) L.hp = 0; // ramassée par un joueur
      const pct = clamp(Math.ceil(L.hp / L.max * 100), 0, 100); if (L.s.hp !== pct) L.s.hp = pct;
      if (L.hp > 0) continue;
      if (L.pk && this.room.state.pickups.has(L.pk)) { this.room.state.pickups.delete(L.pk); this.room.dropInfo.delete(L.pk); }
      this.lures.delete(id); this.S.meats.delete(id);
      this.room.broadcast("dch:eaten", { x: +L.x.toFixed(2), z: +L.z.toFixed(2) });
    }
  }

  // =====================================================================
  //  C4 (collé où il touche, même sur un zombie) — explose à la demande
  // =====================================================================
  c4Count(sid) { let n = 0; for (const c of this.c4.values()) if (c.sid === sid) n++; return n; }
  c4Thrown(pr) { this.c4.set(pr.id, { sid: pr.owner, zid: null }); this.room.clientOf(pr.owner)?.send("dch:c4", { n: this.c4Count(pr.owner) }); }
  c4Stick(pr, zsid) { const c = this.c4.get(pr.id); if (!c) return; const Z = zsid && this.zs.get(zsid.slice(2)); if (Z) { c.zid = Z.id; c.off = [pr.x - Z.x, pr.y - Z.y, pr.z - Z.z]; } }
  c4Follow(pr) { const c = this.c4.get(pr.id), Z = c && c.zid && this.zs.get(c.zid); if (!Z || Z.dead) return false; pr.x = Z.x + c.off[0]; pr.y = Z.y + c.off[1]; pr.z = Z.z + c.off[2]; return true; }
  detonate(sid) {
    const mine = [...this.c4].filter(([, c]) => c.sid === sid); if (!mine.length) return;
    mine.forEach(([id], i) => this.room.clock.setTimeout(() => {
      const pr = this.room.projs.get(id); this.c4.delete(id); if (!pr) return;
      this.room.removeProj(id);
      const E = (pr.st && pr.st.proj && pr.st.proj.explode) || { r: 5.5, dmg: 260 };
      this.room.explodeAt(pr.x, pr.y + 0.1, pr.z, E.r, E.dmg, sid, "c4", "c4");
    }, i * 90));
    this.room.clientOf(sid)?.send("dch:c4", { n: 0, boom: mine.length });
  }

  // =====================================================================
  //  Stéroïdes : coups de poing monstrueux pendant 15 s
  // =====================================================================
  roid(sid, sec) {
    const p = this.room.state.players.get(sid); if (!p) return;
    this.roids.set(sid, Date.now() + sec * 1000); p.roid = 1; p.sl = -1; this.room.reloads.delete(sid); this.room.refreshWeapon(sid);
    const c = this.room.clientOf(sid); c?.send("dch:roid", { ms: sec * 1000 }); c?.send("boost", { speed: 1.15, time: sec, quiet: 1 });
    this.room.broadcast("dch:roidfx", { sid });
  }
  roidPunch(sid, p) {
    const fx = Math.sin(p.ry), fz = Math.cos(p.ry), hits = [];
    for (const Z of this.zs.values()) {
      if (Z.dead || Z.st === ST.RISE) continue;
      const dx = Z.x - p.x, dz = Z.z - p.z, d = Math.hypot(dx, dz) - Z.T.r * 0.6; if (d > 2.9 || Math.abs(Z.y - p.y) > 1.6) continue;
      if (d > 0.4 && (dx * fx + dz * fz) / Math.hypot(dx, dz) < Math.cos(0.85)) continue;
      hits.push({ Z, d });
    }
    hits.sort((a, b) => a.d - b.d);
    this.room.broadcast("dch:punch", { sid, n: hits.length, x: +(p.x + fx * 1.2).toFixed(2), y: +(p.y + 1.2).toFixed(2), z: +(p.z + fz * 1.2).toFixed(2) });
    for (const { Z } of hits.slice(0, 5)) {
      const dx = Z.x - p.x, dz = Z.z - p.z, l = Math.hypot(dx, dz) || 1;
      this.room.ctx = "roid"; this.damage(sid, Z.id, 170, "fists", { x: dx / l * 16, y: 7, z: dz / l * 16 }, false, { zone: "tr" }); this.room.ctx = null;
    }
  }

  // =====================================================================
  //  Corps-à-corps : les armes longues balaient (plusieurs zombies, gros dégâts, recul) — le prix du contact
  // =====================================================================
  meleeSweep(sid, p, kind, ML) {
    const M = D.MELEE[kind]; if (!M || !M.n) return false;
    const fx = Math.sin(p.ry), fz = Math.cos(p.ry), cosA = Math.cos(M.arc), hits = [];
    for (const Z of this.zs.values()) {
      if (Z.dead || (Z.st === ST.RISE && Z.y < -0.9)) continue;
      const dx = Z.x - p.x, dz = Z.z - p.z, d = Math.hypot(dx, dz), reach = ML.range + (Z.T.boss ? 0.9 : Z.T.r * 0.6) + 0.25;
      if (d > reach || Math.abs(Z.y - p.y) > 1.7) continue;
      if (d > 0.35 && (dx * fx + dz * fz) / d < cosA) continue;
      hits.push({ Z, d, dx, dz });
    }
    if (!hits.length) return false;
    hits.sort((a, b) => a.d - b.d);
    const list = hits.slice(0, M.n), head = p.pitch > 0.16;
    this.room.broadcast("dch:sweep", { sid, n: list.length, w: kind });
    list.forEach(({ Z, d, dx, dz }, i) => {
      if (Z.dead) return;
      const top = i === 0, k = M.k * (top ? 1 : M.side) * (Z.T.boss ? 0.55 : 1) * (head && top ? 1.35 : 1), l = d || 1, push = (ML.push || 2) * (top ? 1 : 0.8) + M.push;
      const zone = head && top ? "hd" : p.pitch < -0.32 ? (Math.random() < 0.5 ? "ll" : "lr") : Math.random() < 0.25 ? (Math.random() < 0.5 ? "al" : "ar") : "tr";
      this.damage(sid, Z.id, Math.round(ML.dmg * k), kind, { x: dx / l * push, y: 1.6, z: dz / l * push }, zone === "hd", { zone });
    });
    if (list.length >= 3) { p.score += 10 * (list.length - 2); this.checkBest(sid, p); } // petit bonus de balayage
    return true;
  }

  // =====================================================================
  //  Objectifs bonus entre les vagues : tenir une zone, forcer une caisse, abattre le zombie doré
  // =====================================================================
  startObjective(now, force) {
    const St = this.S, np = this.alivePlayers().length; if (this.ended || !np || St.phase !== "pause" || this.obj) return;
    const kinds = Object.keys(D.OBJ); let t = D.OBJ[force] ? force : null;
    while (!t) { const k = kinds[Math.floor(Math.random() * kinds.length)]; if (k !== this.lastObj || Math.random() < 0.15) t = k; }
    this.lastObj = t;
    const O = D.OBJ[t], g = Math.floor(Math.random() * 3), R = this.R, a = D.ARENA.gates[g] + (Math.random() - 0.5) * 0.35, dist = t === "gold" ? R + 4 : R * (0.5 + Math.random() * 0.14);
    const until = Math.max(now + 9000, St.until - 1200), ob = { t, g, x: Math.cos(a) * dist, z: Math.sin(a) * dist, r: O.r, need: O.need, prog: 0, until, scrap: D.objScrap(t, St.wave) };
    this.obj = ob; Object.assign(St, { ot: t, ox: +ob.x.toFixed(2), oz: +ob.z.toFixed(2), or: O.r, op: 0, ou: until });
    // l'escorte : des zombies arrivent par la brèche la plus proche (plus nombreux à plusieurs et au fil des vagues)
    const n = Math.min(10, 2 + Math.floor(St.wave * 0.7) + (np - 1) * 2), mix = St.wave >= 3 && this.lvl !== 1 ? ["walker", "sprinter", "walker", "starved"] : ["walker", "walker", "starved"];
    for (let i = 0; i < n; i++) this.room.clock.setTimeout(() => { if (this.obj === ob && !this.ended) this.spawn(mix[i % mix.length], Date.now(), { gate: g, obj: true, near: true }); }, 500 + i * 700);
    if (t === "gold") { const Z = this.spawn("sprinter", now, { gate: g, gold: true, escapeAt: until, near: true }), hp = Math.round(240 * this.mul.hp); Z.hp = Z.mhp = hp; Z.s.hp = Z.s.mhp = hp; ob.zid = Z.id; }
    this.room.broadcast("dch:obj", { t, x: +ob.x.toFixed(2), z: +ob.z.toFixed(2), r: O.r, ms: until - now, scrap: ob.scrap, g });
  }
  stepObjective(dt, now) {
    const ob = this.obj; if (!ob) return;
    if (now >= ob.until) return this.endObjective(false, null, now);
    if (ob.t === "gold") return;
    let n = 0; for (const [, p] of this.alivePlayers()) if (Math.hypot(p.x - ob.x, p.z - ob.z) < ob.r && p.y < 2.5) n++;
    if (n) ob.prog += dt * 1000 * (1 + 0.35 * (n - 1));
    const pct = clamp(Math.floor(ob.prog / ob.need * 100), 0, 100); if (this.S.op !== pct) this.S.op = pct;
    if (ob.prog >= ob.need) this.endObjective(true, null, now);
  }
  endObjective(ok, by, now) {
    const ob = this.obj; if (!ob) return; this.obj = null;
    Object.assign(this.S, { ot: "", op: 0, ou: 0 });
    // l'escorte encore debout repart par sa brèche (avant : elle fonçait ensuite sur les joueurs, jusqu'à l'établi)
    for (const Z of this.zs.values()) if (Z.obj && !Z.gold && !Z.dead) { Z.leave = D.gatePos(Z.gate ?? ob.g, this.R, 4); Z.leaveAt = now + 15000; Z.tg = null; }
    const out = { t: ob.t, ok, scrap: 0, by: "", items: [] };
    if (ok) {
      const list = this.players();
      if (ob.t === "gold") { for (const [sid, p] of list) { p.scrap += sid === by ? ob.scrap : Math.round(ob.scrap * 0.4); p.score += sid === by ? 500 : 150; this.checkBest(sid, p); } out.by = this.room.state.players.get(by)?.name || ""; }
      else for (const [sid, p] of list) { p.scrap += ob.scrap; p.score += 250; this.checkBest(sid, p); }
      out.scrap = ob.scrap;
      if (ob.t === "crate") { // butin au sol, autour de la caisse
        for (let i = 0; i < (list.length >= 2 ? 2 : 1); i++) {
          const [kind, rar, cnt] = D.CRATE_LOOT[Math.floor(Math.random() * D.CRATE_LOOT.length)], a = Math.random() * 6.28;
          this.room.drop(kind, ob.x + Math.cos(a) * 0.8, 0, ob.z + Math.sin(a) * 0.8, null, rar, S.def(kind).mag || 0, cnt); out.items.push(kind);
        }
      }
    } else if (ob.t === "gold" && ob.zid) { const Z = this.zs.get(ob.zid); if (Z && !Z.dead) this.despawn(Z); }
    // L'escorte ne survit pas à l'objectif et ne compte jamais comme une
    // nouvelle vague. Les spawns différés vérifient déjà l'identité de ob.
    for (const z of this.zs.values()) if (z.obj && !z.dead) this.despawn(z);
    this.room.broadcast("dch:objend", out);
  }
  /** Zombie doré : court autour du cercle (dehors), ne se bat pas, puis s'enfuit s'il n'est pas abattu à temps. */
  stepGold(Z, dt, now) {
    if (now >= Z.escapeAt) { this.despawn(Z); return; }
    const R = this.R + 3.6, v = 4.4 * this.mul.speed;
    if (Math.random() < dt * 0.22) Z.gdir *= -1; // change de sens de temps en temps
    Z.ga += Z.gdir * dt * v / R;
    this.move(Z, Math.cos(Z.ga) * R, Math.sin(Z.ga) * R, v * 1.2, dt); this.setSt(Z, ST.RUN);
  }
  /** Disparition sans mort (le zombie doré qui s'enfuit). */
  despawn(Z) {
    if (Z.dead) return; Z.dead = true; Z.hp = 0;
    this.room.broadcast("dch:flee", { id: Z.id, x: +Z.x.toFixed(2), z: +Z.z.toFixed(2) });
    this.room.state.zombies.delete(Z.id); this.zs.delete(Z.id); this.burns.delete(Z.id); this.rewind.delete("z:" + Z.id);
  }

  // =====================================================================
  //  Établi : achats, amélioration, rambardes, agrandissement
  // =====================================================================
  nearBench(p) { const b = D.benchPos(this.R); return !p.dead && Math.hypot(p.x - b[0], p.z - b[1]) < 3.2; }
  refuse(client, text) { client.send("dch:no", { text }); }
  canShop(client) {
    const p = this.room.state.players.get(client.sessionId);
    if (!p || p.spec || this.ended) return null;
    if (!this.nearBench(p)) { this.refuse(client, "Approche-toi de l'établi."); return null; }
    return p;
  }
  pay(client, p, cost) { if (p.scrap < cost) { this.refuse(client, `Pas assez de ferraille (${cost} 🔩 nécessaires).`); return false; } p.scrap -= cost; return true; }
  buy(client, id) {
    const p = this.canShop(client); if (!p) return;
    const it = D.SHOP.find(x => x.id === id); if (!it) return;
    const max = this.lvl ? D.BENCH.max : D.BENCH.maxInf;
    if (it.lvl > max) return this.refuse(client, "Disponible seulement en mode Infini.");
    if (it.lvl > this.S.bench) return this.refuse(client, `Établi niveau ${it.lvl} requis.`);
    if (!this.fits(client.sessionId, p, it.kind, it.n || 1)) return this.refuse(client, "Inventaire plein : lâche (G) ou utilise un objet avant d'en acheter un autre.");
    if (!this.pay(client, p, it.price)) return;
    this.giveItem(client.sessionId, p, it.kind, it.rar || 0, it.n || 1);
    client.send("dch:bought", { id, kind: it.kind });
  }
  /** Y a-t-il de la place (pile existante ou emplacement libre) ? */
  fits(sid, p, kind, n) {
    const st = S.def(kind).stack || 1; let room = 0;
    for (let i = 0; i < 5; i++) { const it = p.inv[i]; if (!it.k) room += st; else if (st > 1 && it.k === kind) room += st - it.n; }
    return room >= Math.min(n, st);
  }
  giveItem(sid, p, kind, rar, n) {
    const Dk = S.def(kind), stack = Dk.stack || 1, R = this.room;
    while (n > 0) {
      const pl = R.placeFor(p, sid, kind);
      if (pl && pl.stack) { const it = p.inv[pl.i], add = Math.min(stack - it.n, n); it.n += add; n -= add; continue; }
      let slot = pl ? pl.i : (p.sl >= 0 ? p.sl : 0);
      if (!pl) { const old = p.inv[slot]; if (old.k) R.drop(old.k, p.x, p.y, p.z, sid, old.r, old.a, old.n); R.clearSlot(p, slot); }
      R.setSlot(p, slot, kind, rar, null, Math.min(stack, n), sid); n -= Math.min(stack, n);
      if (!(stack > 1) || p.sl < 0) p.sl = this.isRoid(sid) ? -1 : slot;
    }
    R.refreshWeapon(sid);
  }
  upgrade(client) {
    const p = this.canShop(client); if (!p) return;
    const max = this.lvl ? D.BENCH.max : D.BENCH.maxInf, next = this.S.bench + 1;
    if (next > max) return this.refuse(client, this.lvl ? "Établi au maximum (niveau 3 ; jusqu'au niveau 5 en Infini)." : "Établi au maximum.");
    if (!this.pay(client, p, D.BENCH.cost[next])) return;
    this.S.bench = next; this.room.broadcast("dch:bench", { lvl: next, by: p.name });
  }
  barricade(client, g) {
    const p = this.canShop(client); if (!p) return; g = Number(g); if (!(g >= 0 && g < 3)) return;
    if (this.S.bench < D.BAR.lvl) return this.refuse(client, `Rambardes : établi niveau ${D.BAR.lvl} requis.`);
    const b = this.S.bars.get(String(g));
    if (b.hp > 0) { if (b.hp >= b.mhp) return this.refuse(client, "Cette rambarde est intacte."); if (!this.pay(client, p, D.BAR.repair)) return; b.hp = b.mhp; this.room.broadcast("dch:bar", { g, by: p.name, repair: 1 }); return; }
    const built = [0, 1, 2].filter(i => this.barAlive(i)).length;
    if (built >= D.BAR.max) return this.refuse(client, "2 rambardes au maximum : il faut toujours laisser une brèche ouverte.");
    const R = this.R; for (const Z of this.zs.values()) { if (Z.dead) continue; const C = this.corridor(Z.x, Z.z); if (C && C.g === g && Math.abs(C.along - R) < 1.6) return this.refuse(client, "Des zombies bloquent la brèche !"); }
    if (!this.pay(client, p, D.BAR.cost)) return;
    b.mhp = D.BAR.hp + 150 * (this.S.bench - D.BAR.lvl); b.hp = b.mhp;
    this.room.broadcast("dch:bar", { g, by: p.name });
    this.room.notifyNews(client, progression.record(this.room.accs.get(client.sessionId), "zbar", {}));
  }
  expand(client) {
    const p = this.canShop(client); if (!p) return;
    if (this.lvl) return this.refuse(client, "Agrandir le cercle : mode Infini seulement.");
    const E = D.EXPAND[this.S.arena]; if (!E) return this.refuse(client, "Le cercle est déjà au maximum.");
    if (this.S.bench < E.lvl) return this.refuse(client, `Établi niveau ${E.lvl} requis.`);
    if (!this.pay(client, p, E.cost)) return;
    this.S.arena++; const R = this.R;
    for (const Z of this.zs.values()) if (!Z.dead && Z.side === "out" && Math.hypot(Z.x, Z.z) < R + 1.5) { const k = (R + 2.5) / Math.max(0.1, Math.hypot(Z.x, Z.z)); Z.x *= k; Z.z *= k; }
    this.room.broadcast("dch:arena", { r: R, by: p.name });
  }
}

module.exports = { Horde, Zombie, DchState, ST, LB, ZONE };
