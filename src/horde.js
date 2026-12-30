// Mode DÉCHARGE (serveur) : la horde de zombies, les vagues, l'établi, les rambardes, la viande, le C4 et les stéroïdes.
// Le serveur fait autorité : il déplace les zombies, résout leurs attaques, gère les membres arrachés et décide de la mort
// (le jeu reçoit la façon dont le zombie est mort pour jouer la bonne animation : tête qui explose, corps soufflé…).
const { Schema, MapSchema, defineTypes } = require("@colyseus/schema");
const D = require("../shared/decharge");
const { zombieBox } = require("../shared/aim");
const S = require("../shared/stats");
const progression = require("./progression");

// états affichés (st) — même table dans le jeu (public/js/zombies.js)
const ST = { RISE: 0, WALK: 1, RUN: 2, ATTACK: 3, EAT: 4, BREAK: 5, DRAW: 6, WINDUP: 7, CHARGE: 8, STUN: 9, KNOCK: 10, ROAR: 11, STOMP: 12, IDLE: 13, DEAD: 14, THROW: 15, BURROW: 16, FLY: 17, PERCH:18, POUNCE:19, LAND:20 };
// effets affichés (fx, bits) : 1 brûle · 2 doré · 4 en feu en permanence (Zombie en feu) · 8 enragé (cri du Hurleur)
const FX = { BURN: 1, GOLD: 2, AURA: 4, HASTE: 8 };
// petits zombies que le Géant peut attraper et lancer par-dessus les rambardes
const THROWABLE = new Set(["walker", "starved", "sprinter", "dog", "brood", "burner", "bloater", "screamer", "spitter"]);
// membres perdus (lb) : jambe gauche, jambe droite, bras gauche, bras droit
const LB = { ll: 1, lr: 2, al: 4, ar: 8 };
const ZONE = { hd: 0, tr: 1, al: 2, ar: 3, ll: 4, lr: 5 };
const ZMUL = { hd: 1, tr: 1, al: 0.75, ar: 0.75, ll: 0.8, lr: 0.8 };
const BLADES = new Set(["knife", "machete", "axe", "katana", "chainsaw"]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

class Zombie extends Schema {
  constructor() { super(); this.x = 0; this.z = 0; this.y = 0; this.ry = 0; this.t = 0; this.hp = 0; this.mhp = 0; this.lb = 0; this.st = 0; this.as = 0; this.fx = 0; this.xy = 0; this.face = 0; }
}
defineTypes(Zombie, { x: "float32", z: "float32", y: "float32", ry: "float32", t: "uint8", hp: "uint16", mhp: "uint16", lb: "uint8", st: "uint8", as: "uint8", fx: "uint8", xy: "uint32", face: "int8" });
class Bar extends Schema { constructor() { super(); this.hp = 0; this.mhp = 0; this.fire = false; this.wire=false; } }
defineTypes(Bar, { hp: "uint16", mhp: "uint16", fire: "boolean", wire:"boolean" });
class Meat extends Schema { constructor() { super(); this.x = 0; this.y = 0; this.z = 0; this.hp = 100; this.pk = ""; this.kind="meat"; } }
defineTypes(Meat, { x: "float32", y: "float32", z: "float32", hp: "uint8", pk: "string", kind: "string" });
class DchState extends Schema {
  constructor() { super(); this.lvl = 0; this.wave = 0; this.phase = ""; this.until = 0; this.left = 0; this.total = 0; this.bench = 1; this.arena = 0; this.bars = new MapSchema(); this.meats = new MapSchema(); this.boss = ""; this.ot = ""; this.ox = 0; this.oz = 0; this.or = 0; this.op = 0; this.ou = 0; this.stamp = 0; this.xt = false; this.mut = ""; this.wk = 0; }
}
// ot/ox/oz/or/op/ou : objectif bonus en cours (type, position, rayon, avancée 0-100, fin) · xt : niveau Extra · mut : mutation de la semaine
defineTypes(DchState, { lvl: "uint8", wave: "uint16", phase: "string", until: "float64", left: "uint16", total: "uint16", bench: "uint8", arena: "uint8", bars: { map: Bar }, meats: { map: Meat }, boss: "string", ot: "string", ox: "float32", oz: "float32", or: "float32", op: "uint8", ou: "float64", stamp: "uint32", xt: "boolean", mut: "string", wk: "uint16" });

class Horde {
  constructor(room, o = {}) {
    this.room = room; this.S = room.state.dch;
    this.district=o.city ? new (require("./apocalypse").District)(this,ST) : null;
    this.inf = !!this.district || o.dinf === true || o.dlvl === 0 || o.dlvl === "inf";
    this.lvl = this.inf ? 0 : clamp(Math.round(Number(o.dlvl) || 1), 1, D.NLEVELS);
    this.ultimate=this.inf ? D.roster(o.ultimate,!!this.district) : null; this.extra = !this.ultimate && !!o.dextra; this.mutation = null; this.wk = 0;
    this.traps = new Map(); this.trapId = 0;
    // mutation de la semaine : choisie par le serveur (jamais par le jeu), sur les vagues du niveau MUT_LEVEL
    if (o.dmut && !this.inf) { this.wk = progression.weekNow().wk; this.mutation = D.mutationOf(this.wk); this.lvl = D.MUT_LEVEL; this.extra = false; }
    this.S.lvl = this.lvl; this.S.phase = "prep"; this.S.until = 0; this.S.bench = this.district ? 2 : this.mutation?.bench || 1; this.S.arena = 0;
    this.S.xt = this.extra; this.S.mut = this.ultimate ? "ultimate" : this.district ? "city" : this.mutation?.id || ""; this.S.wk = this.wk;
    for (let g = 0; g < 3; g++) this.S.bars.set(String(g), new Bar());
    this.zs = new Map(); this.seq = 0; this.queue = []; this.nextSpawn = 0; this.mul = D.waveMul(this.lvl, 1);
    this.combat = new Map(); this.lures = new Map(); this.lureSeq = 0; this.c4 = new Map(); this.roids = new Map(); this.burns = new Map();
    this.bests = new Map(); this.bested = new Set(); this.rewind = new Map(); this.started = false; this.ended = false;
    this.perks = new Map(); this.offers = new Map(); this.rerolled = new Set(); this.meta = new Map(); // atouts, améliorations permanentes
    this.acids = []; this.turretSeq = 0; this.regenAt = 0;
  }
  get R() { return D.ARENA.radii[this.S.arena] || D.ARENA.radii[0]; }
  key() { return this.district ? (this.ultimate?"ultimateCity":"city") : this.ultimate ? "ultimate" : D.keyOf({ lvl: this.lvl, extra: this.extra, mut: !!this.mutation, wk: this.wk }); }
  benchMax() { return D.benchMax(this.lvl); }
  maxAlive() { return this.district ? 42 : this.lvl ? (this.lvl >= 6 || this.extra ? 26 : D.MAX_ALIVE.levels) : D.MAX_ALIVE.inf; }
  buffs(sid) {
    let b=this.combat.get(sid);
    if(!b){b={chain:0,until:0,nextArc:0,saved:-1};this.combat.set(sid,b)}
    return b;
  }
  perk(sid, id) { return (this.perks.get(sid) || {})[id] || 0; }
  metaOf(sid, id) { return (this.meta.get(sid) || {})[id] || 0; }
  /** PV max en plus : améliorations permanentes (Peau épaisse) + atout Vigueur. */
  bonusHp(sid) { return 5 * this.metaOf(sid, "hp") + 15 * this.perk(sid, "vigor"); }
  /** Ferraille gagnée : atout Ferrailleur, amélioration Fouilleur, mutation Disette. */
  scrapMul(sid) { return (1 + 0.25 * this.perk(sid, "scrap") + 0.06 * this.metaOf(sid, "loot")) * (this.mutation?.scrap || 1); }
  giveScrap(sid, p, n) { p.scrap += Math.round(n * this.scrapMul(sid)); }
  players() { const out = []; this.room.state.players.forEach((p, sid) => { if (!p.spec && !p.loading) out.push([sid, p]); }); return out; }
  alivePlayers() { return this.players().filter(([, p]) => !p.dead); }
  aliveCount() { let n = 0; for (const Z of this.zs.values()) if (!Z.dead) n++; return n; }
  nameOf(sid) { if (typeof sid !== "string" || !sid.startsWith("z:")) return null; const Z = this.zs.get(sid.slice(2)); return Z ? Z.T.name : this.deadNames?.get(sid.slice(2)) || null; }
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
      this.started = true; this.S.until = Date.now() + (this.district?75000:D.TIMING.prep);
      if (this.mutation && !D.mutUnlocked(acc)) { this.mutation = null; this.S.mut = ""; this.wk = 0; this.S.wk = 0; this.S.bench = 1; this.lvl = D.levelOfAcc(acc); this.S.lvl = this.lvl; }
      else if (this.inf && !this.district && !D.infUnlocked(acc)) { this.inf = false; this.lvl = D.levelOfAcc(acc); this.S.lvl = this.lvl; }
      else if (!this.inf && !this.mutation && this.lvl > D.levelOfAcc(acc)) { this.lvl = D.levelOfAcc(acc); this.S.lvl = this.lvl; }
      if (this.extra && !(this.inf ? D.extraDone(acc,3) : D.extraUnlocked(acc, this.lvl))) { this.extra = false; this.S.xt = false; }
      this.mul = D.waveMul(this.lvl, 1);
    }
    // améliorations permanentes (Atelier) de ce joueur
    const meta = {}; for (const m of D.META) meta[m.id] = D.metaRank(acc, m.id); this.meta.set(sid, meta);
    p.scrap = 60 * meta.scrap + (this.district?160:0);
    this.perks.set(sid, this.perks.get(sid) || {});
    if (this.ultimate && !D.ultimateUnlocked(acc)) { p.spec=true; p.dead=true; client.send("notice",{text:"Termine Cauchemar et Extra 5.",color:"#ff8a3d"}); }
    if (this.inf && this.extra && !D.extraDone(acc,3)) { p.spec=true; p.dead=true; client.send("notice",{text:"Termine le niveau 3 en Extra.",color:"#ff8a3d"}); }
    if (this.inf && !this.district && !D.infUnlocked(acc)) { p.spec = true; p.dead = true; client.send("notice", { text: "🔒 Termine le niveau 3 de Décharge pour jouer en Infini", color: "#ff8a3d" }); }
    if (this.S.phase === "won" || this.S.phase === "lost") { p.spec = true; p.dead = true; }
    this.bests.set(sid, acc?.decharge?.best?.[this.key()] || 0);
    const s = this.spawnPoint(); p.x = s[0]; p.y = 0; p.z = s[2];
    this.syncPlayer(client, acc);
  }
  /** Record, atouts, prix et offre en cours d'un joueur : à l'arrivée et après une reconnexion. */
  syncPlayer(client, acc) {
    const sid = client.sessionId;
    client.send("dch:me", { best: this.bests.get(sid) || 0, wave: acc?.decharge?.[this.district ? this.key()+"Wave" : this.ultimate ? "ultimateWave" : this.extra ? "xinfWave" : "infWave"] || 0, lvl: this.lvl, perks: this.perks.get(sid) || {}, barK: 1 - 0.15 * this.metaOf(sid, "bar") });
    const offer = this.offers.get(sid); if (offer) client.send("dch:perks", offer);
  }
  onLeave(sid) {
    this.roids.delete(sid); this.bests.delete(sid); this.offers.delete(sid);
    for (const [id, c] of this.c4) if (c.sid === sid) { this.room.removeProj(id); this.c4.delete(id); }
    for (const [id, d] of this.room.state.deploys) if (d.owner === sid && d.kind === "turret") this.room.state.deploys.delete(id); // sa tourelle part avec lui
  }
  /** Mort d'un joueur : pas de réapparition avant la fin de la vague. Tout le monde à terre = partie perdue. */
  onPlayerDeath(sid) {
    // l’écran doit l’apprendre aussi : sinon le joueur revenu à la vague suivante ne pouvait sortir aucune arme
    if (this.roids.delete(sid)) this.room.clientOf(sid)?.send("dch:roid", { ms: 0 }); const p = this.room.state.players.get(sid); if (p) p.roid = 0;
    this.room.clientOf(sid)?.send("dch:down", {});
    this.checkDefeat();
  }
  checkDefeat() {
    if (this.ended || !this.started) return;
    const list = this.players(); if (!list.length) return;
    if (!list.every(([, p]) => p.dead)) return;
    // Un équipier encore debout recharge sa page : on lui laisse le temps de revenir avant de déclarer la défaite.
    const now = Date.now(); let attendu = false;
    this.room.state.players.forEach((p, sid) => { if (p.loading && !p.dead && !p.spec && now < (this.revenus?.get(sid) || 0)) attendu = true; });
    if (!attendu) this.finish(false);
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
    // Seul (ou tous ensemble) pendant une coupure : la horde attend le retour au lieu de dévorer un joueur absent.
    if (this.room.clients?.length === 0) { S.until += now - (this.vide || now); this.vide = now; return; }
    this.vide = 0;
    this.district?.step(now);
    if ((S.phase === "prep" || S.phase === "pause") && now >= S.until) this.startWave(S.wave + 1, now);
    else if (S.phase === "wave") { this.spawnTick(now); if (!this.queue.length && !this.district?.jobs.length && !this.aliveCount() && !this.pending) this.waveCleared(now); }
    if (!this.district && S.phase === "pause") { if (this.objAt && now >= this.objAt) { this.objAt = 0; this.startObjective(now); } if (this.obj) this.stepObjective(dt, now); }
    this.stepZombies(dt, now);
    this.stepLures(dt, now);
    this.stepBurns(dt, now);
    this.stepAcids(dt, now);
    this.stepBarFire(dt, now);
    this.stepTurrets(now);
    for (const [sid, t] of this.roids) if (now >= t) { this.roids.delete(sid); const p = this.room.state.players.get(sid); if (p) p.roid = 0; this.room.clientOf(sid)?.send("dch:roid", { ms: 0 }); }
    if (now >= this.regenAt) { // atout Régénération : 1 PV toutes les 2 s (par rang)
      this.regenAt = now + 2000;
      for (const [sid, p] of this.alivePlayers()) { const r = this.perk(sid, "regen"); if (r && p.hp < p.mhp) p.hp = Math.min(p.mhp, p.hp + r); }
    }
    if ((this.tickN = (this.tickN || 0) + 1) % 15 === 0) this.checkDefeat();
  }
  startWave(n, now) {
    // mode niveaux : 5 vagues seulement (avant : une pause après la dernière — objectif bonus — lançait une 6e vague
    // inexistante et la boucle de la partie plantait à chaque tick)
    if (this.lvl && n > D.WAVES) return this.finish(true);
    const S = this.S, M = this.mutation; S.wave = n; S.phase = "wave"; this.mul = D.waveMul(this.lvl, n);
    const comp = this.ultimate ? D.customWave(this.ultimate,n) : this.district ? require("../shared/apocalypse").wave(n) : { ...D.waveOf(this.lvl, n, this.extra || !!(M && M.extra)) }, np = Math.max(1, this.players().length), more = 1 + 0.35 * (np - 1), list = [];
    if (!this.ultimate && n>=3 && (this.lvl>=3 || this.inf) && comp.pig) { comp.pig--; comp.rider=1; }
    if (M && M.count) for (const k of Object.keys(comp)) if (k !== "boss") comp[k] = Math.max(k === "walker" ? 1 : 0, Math.round(comp[k] * M.count));
    if (M && M.swap) for (const [from, [to, f]] of Object.entries(M.swap)) { const k2 = Math.round((comp[from] || 0) * f); comp[from] = (comp[from] || 0) - k2; comp[to] = (comp[to] || 0) + k2; }
    for (const [k, c] of Object.entries(comp)) if (k !== "boss" && D.ZI[k] != null) {
      // Les PV du chef augmentent déjà avec la taille du groupe.
      const count=this.district && D.ZT[D.ZI[k]].boss ? c : Math.round(c*more);
      for (let i=0;i<count;i++)list.push(k);
    }
    // les zombies de base d'abord, les spéciaux mélangés ensuite (petit hasard)
    const order = { walker: 0, starved: 1, brood: 1, dog: 1.5, pig: 2, sprinter: 2, crows: 2, burrower: 2, burner: 2, bloater: 2.5, archer: 3, spitter: 3, armored: 3, screamer: 3, bullie: 4, giant: 4.5, mother: 4.5 };
    list.sort((a, b) => (order[a] ?? 2) + Math.random() * 2.6 - (order[b] ?? 2) - Math.random() * 2.6);
    // chiens en meute : regroupés par trois (ils sortent ensemble de la même brèche)
    const dogs = list.filter(k => k === "dog"); if (dogs.length) { const rest = list.filter(k => k !== "dog"); for (let i = 0; i < dogs.length; i += 3) rest.splice(Math.floor(Math.random() * (rest.length + 1)), 0, ...dogs.slice(i, i + 3)); list.length = 0; list.push(...rest); }
    for (let b = 0; b < (comp.boss || 0); b++) list.splice(Math.floor(list.length * (0.72 + 0.1 * b)), 0, "boss"); // le Démonteur arrive vers la fin
    if (this.obj) this.endObjective(false, null, now);
    this.queue = list; this.district?.begin(n,now); S.total = list.length; S.left = list.length; this.nextSpawn = now + 400;
    this.reviveAll();
    for (const [sid] of this.offers) this.pickPerk(sid, null); // atout pas choisi pendant la pause : tiré au hasard
    for (const [sid, p] of this.alivePlayers()) { p.hp=Math.min(p.mhp,p.hp+12*this.perk(sid,"ration")); p.scrap+=40*this.perk(sid,"reserve"); const r = this.perk(sid, "shield"); if (r) p.sh = Math.min(100, p.sh + 30 * r); } // atout Bouclier de vague
    this.room.broadcast("dch:wave", { n, boss: (comp.boss || 0) > 0 || (!!this.district && list.some(k=>D.ZT[D.ZI[k]].boss)), total: list.length, last: !!this.lvl && n === D.WAVES });
  }
  spawnTick(now) {
    if (!this.queue.length || now < this.nextSpawn) return;
    if (this.aliveCount()+(this.district?.reserved()||0) >= this.maxAlive()) return;
    const kind = this.queue.shift(), gate = Math.floor(Math.random() * 3);
    this.spawn(kind, now, { gate });
    if (kind === "dog") for (let i = 0; i < 2 && this.queue[0] === "dog"; i++) this.spawn(this.queue.shift(), now, { gate }); // la meute sort ensemble
    const w = this.S.wave, gap = this.district ? Math.max(240,670-18*w) : this.lvl ? Math.max(320, 1150 - 70 * w - 90 * Math.min(5, this.lvl)) : Math.max(230, 1050 - 32 * w);
    this.nextSpawn = now + gap * (0.6 + Math.random() * 0.8);
  }
  extraBreakMs() {
    return this.players().reduce((ms,[sid])=>ms+3000*Math.min(3,this.perk(sid,"breakTime")),0);
  }
  waveCleared(now) {
    const S = this.S, n = S.wave;
    for (const [sid, p] of this.players()) {
      this.giveScrap(sid, p, D.waveScrap(this.lvl, n)); p.score += D.waveScore(this.lvl, n);
      const acc = this.room.accs.get(sid);
      this.room.notifyNews(this.room.clientOf(sid), progression.record(acc, "zwave", { xp: D.waveXp(this.lvl, n), wave: n, inf: !this.lvl }));
      this.checkBest(sid, p);
    }
    if (this.lvl && n >= D.WAVES) return this.finish(true);
    this.district?.reset(); S.phase = "pause"; S.until = now + (this.district ? 55000 : this.lvl ? D.TIMING.pause : D.TIMING.pauseInf) + this.extraBreakMs(); this.objAt = now + 3200; // objectif bonus juste après la bannière
    this.reviveAll(); // les joueurs à terre reviennent pour la pause (ils peuvent passer à l'établi)
    this.room.broadcast("dch:clear", { n, scrap: D.waveScrap(this.lvl, n), score: D.waveScore(this.lvl, n) });
    this.offerPerks();
  }
  /** Fin de partie : victoire (niveau terminé) ou défaite (tout le monde à terre — fin normale du mode infini). */
  finish(won) {
    if (this.ended) return; this.ended = true;
    if (this.obj) { this.obj = null; this.S.ot = ""; }
    const S = this.S; S.phase = won ? "won" : "lost"; S.until = Date.now() + D.TIMING.end; this.queue = [];
    this.offers.clear();
    const waves = won ? S.wave : Math.max(0, S.wave - 1), out = [], mut = this.mutation;
    const tous = []; this.room.state.players.forEach((p, sid) => { if (!p.spec && (!p.loading || p.score > 0)) tous.push([sid, p]); }); // page en train de se recharger : ses points comptent aussi
    for (const [sid, p] of tous) {
      if (won) p.score += D.levelScore(Math.min(5, this.lvl)) * (this.lvl >= 6 ? 1.6 : 1) * (this.extra ? 1.25 : 1);
      p.score = Math.round(p.score);
      const acc = this.room.accs.get(sid), res = progression.dchFinish(acc, { city:!!this.district, ultimate:!!this.ultimate, lvl: this.lvl, won, score: p.score, waves, kills: p.zk, extra: this.extra, mut: mut ? mut.id : "", wk: this.wk });
      this.room.notifyNews(this.room.clientOf(sid), res.news);
      out.push({ sid, name: p.name, score: p.score, zk: p.zk, newBest: res.newBest, prev: res.prev, first: res.first, again: res.again, xp: res.xp, rewards: res.rewards, next: res.next, unlockedInf: res.unlockedInf, waveBest: res.waveBest, shards: res.shards, extraUnlocked: res.extraUnlocked });
    }
    this.bilan = { won, city:!!this.district, ultimate:!!this.ultimate, lvl: this.lvl, wave: S.wave, waves, players: out, extra: this.extra, mut: mut ? mut.id : "" };
    this.room.broadcast("dch:end", this.bilan);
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
    const base=D.ZT[D.ZI[kind]], power=this.ultimate?.[kind];
    const T = power ? {...base, hp:base.hp*(.8+power*.12), dmg:Math.round(base.dmg*(.7+power*.08)), speed:base.speed*(.9+power*.025)} : base, id = String(++this.seq), s = new Zombie(), R = this.R, M = this.mutation;
    const g = o.gate ?? Math.floor(Math.random() * 3), a = D.ARENA.gates[g], dist = R + (T.boss || T.heavy ? 12 : o.near ? 4 : 7) + Math.random() * (o.near ? 5 : 13), lat = (Math.random() - 0.5) * 6;
    let x = Math.cos(a) * dist - Math.sin(a) * lat, z = Math.sin(a) * dist + Math.cos(a) * lat;
    if(this.district && !o.at){
      const lane=Math.floor(Math.random()*4),d=27+Math.random()*24;
      [x,z]=require("../shared/apocalypse").vanRoute(lane,1,d,1);
      if(kind==="twin"){
        const sibling=[...this.zs.values()].find(q=>q.k==="twin"&&!q.dead&&!q.brother);
        if(sibling){x=sibling.x+.8;z=sibling.z}
      }
    }
    if (o.at) { x = o.at[0]; z = o.at[1]; } // rejeton : sort du ventre de la Mère
    const np = Math.max(1, this.players().length);
    const hp = clamp(Math.round(T.hp * this.mul.hp * (M?.hp || 1) * (T.boss || T.heavy ? 1 + 0.5 * (np - 1) : 1)), 1, 65000);
    // apparition : de sous terre (la plupart), déjà sous terre (Fouisseur), en vol (corbeaux), ou d'un bond (rejetons)
    const st0 = T.burrow ? ST.BURROW : T.fly || o.at ? ST.WALK : ST.RISE, y0 = T.burrow ? -1.25 : T.fly || o.at ? 0 : -1.7;
    Object.assign(s, { x: +x.toFixed(2), z: +z.toFixed(2), y: y0, ry: +Math.atan2(-x, -z).toFixed(2), t: D.ZI[kind], hp, mhp: hp, st: st0 });
    this.room.state.zombies.set(id, s);
    const rise = T.boss || T.heavy ? 2400 : 1300 + Math.random() * 600;
    const Z = { id, s, T, k: kind, x, z, y: y0, ry: s.ry, hp, mhp: hp, gate: g, side: this.district?"in":o.side || "out", st: st0, riseAt: now, riseUntil: st0 === ST.RISE ? now + rise : now, lost: 0, crawl: false,
      spd: T.speed * this.mul.speed * (M?.speed || 1) * (0.9 + Math.random() * 0.2), dmgMul: 1, nextAtk: now + 600, tgt: { x, y: y0, z, dead: false, hb: null }, hist: [], wob: Math.random() * 6,
      nextSpecial: now + 2500 + Math.random() * 3500 };
    if (T.burrow) { Z.under = true; Z.underUntil = now + 16000; }
    if (T.limbs) { const k = T.limbs === 2 ? 2 : 1; Z.limbMax = { al: hp * 0.3 * k, ar: hp * 0.3 * k, ll: hp * 0.36 * k, lr: hp * 0.36 * k }; Z.limb = { ...Z.limbMax }; }
    if (this.district && !T.boss) Z.spd*=1.24;
    if (T.fire) s.fx = FX.AURA;
    if (T.boss) { this.S.boss = id; this.room.broadcast("dch:boss", { id, name: T.name }); }
    else if (T.heavy && !o.at) this.room.broadcast("dch:big", { id, t: kind });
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
    if (this.district) return [tx,tz];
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
    if (this.balloon || Z.T.meat || Z.k==="clever" || Z.k==="bullie" || Z.k==="sprinter" || Z.k==="archer") {
      let best = null, bd = 22;
      for (const L of this.lures.values()) {
        if (L.hp <= 0 || (L.kind==="balloon" ? Z.T.boss || Z.T.heavy : !Z.T.meat && Z.k!=="clever" && Z.k!=="bullie" && Z.k!=="sprinter" && Z.k!=="archer" ? true : !Z.T.meat && Z.k!=="clever" && L.kind!=="meatDeluxe" && L.kind!=="meatBomb")) continue; // le ballon-leurre attire tout le monde, sauf les colosses
        const lIn = Math.hypot(L.x, L.z) < this.R; if (!this.district && !lIn && Z.side === "in") continue;
        if (this.district && !this.district.sameFloor(Z,L,1.15)) continue;
        const d = Math.hypot(L.x - Z.x, L.z - Z.z); if (d < bd) { bd = d; best = L; }
      }
      if (best) { Z.tg = { kind: "meat", L: best }; return; }
    }
    let best = null, bd = Infinity;
    const ob = Z.obj && !Z.gold ? this.obj : null; // escorte d'un objectif bonus : elle garde l'objectif, sans chasser
    for (const [sid, p] of this.room.state.players) {
      if (p.dead || p.spec || p.loading || (Z.obj && this.atSafeBench(p))) continue;
      if (ob && Math.hypot(p.x - ob.x, p.z - ob.z) > ob.r + 7) continue;
      const d = Math.hypot(p.x - Z.x, p.z - Z.z) + (this.district ? this.district.floorCost(Z,p) : 0) - (Z.tg && Z.tg.sid === sid ? 1.5 : 0); if (d < bd) { bd = d; best = sid; } }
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
      if(this.district?.before(Z,dt,now))continue;
      if (Z.st === ST.RISE) {
        Z.y = -1.7 + clamp((now - Z.riseAt) / (Z.riseUntil - Z.riseAt), 0, 1) * 1.7;
        if (now >= Z.riseUntil) { Z.y = 0; if (T.boss) { this.setSt(Z, ST.ROAR); Z.roarUntil = now + 1900; this.room.broadcast("dch:roar", { id: Z.id }); } else this.setSt(Z, ST.WALK); }
        continue;
      }
      if (Z.st === ST.ROAR) { if (now < Z.roarUntil) { continue; } this.setSt(Z, ST.WALK); }
      if (Z.held) { // dans la main d'un Géant
        const G = this.zs.get(Z.held);
        if (!G || G.dead || !G.throwing) { Z.held = null; if(this.district)this.district.settle(Z,G||Z);else Z.y=0; }
        else { Z.x = G.x + Math.sin(G.ry) * 0.7; Z.z = G.z + Math.cos(G.ry) * 0.7; Z.y = G.y + (G.tunnel ? 1.15 : 1.9); Z.ry = G.ry + Math.PI; this.setSt(Z, ST.KNOCK); continue; }
      }
      if (Z.fly) { this.stepFly(Z, now); continue; }            // lancé par un Géant : en l'air
      if (Z.under) { this.stepUnder(Z, dt, now); continue; }    // Fouisseur : creuse sous le mur
      if (Z.bub) { // pris dans une bulle : il flotte et gigote, sans avancer ni frapper
        if (now >= Z.bub.until) this.popBubble(Z);
        else { const k = Math.min(1, (now - Z.bub.at) / 350); Z.y = Z.bub.y + 1.05 * k * (2 - k) + Math.sin(now / 260 + Z.wob) * 0.05 * k; this.setSt(Z, ST.STUN); }
        continue;
      }
      if (Z.drop != null) { // la bulle a crevé : il retombe
        Z.y = Math.max(Z.drop, Z.y - 7 * dt); this.setSt(Z, ST.STUN);
        if (Z.y <= Z.drop) { Z.drop = null; Z.stunUntil = Math.max(Z.stunUntil || 0, now + 250); }
        continue;
      }
      if (Z.fuse) { if (now >= Z.fuse) this.explodeBloater(Z, Z.lastBy || null); continue; } // Kamikaze : la mèche est allumée
      if (Z.throwing) { const p = P.get(Z.throwing.sid); if (p) this.face(Z, p.x, p.z, dt, 6); if (now >= Z.throwing.at) this.releaseThrow(Z, now); continue; }
      if (Z.kb) { // projeté (coup de poing aux stéroïdes, explosion) : glisse, puis se relève
        const k = Math.max(0, 1 - dt * 3.2); Z.x += Z.kb.vx * dt; Z.z += Z.kb.vz * dt; Z.kb.vx *= k; Z.kb.vz *= k;
        if (now >= Z.kb.until) { Z.kb = null; this.setSt(Z, ST.WALK); } else this.setSt(Z, ST.KNOCK);
        this.constrain(Z); continue;
      }
      if (this.traps.size && !Z.T.fly && (this.district || Z.y < 0.6) && this.triggerTrap(Z, now)) continue;
      if (Z.stunUntil > now) { this.setSt(Z, ST.STUN); continue; }
      if (Z.atk) { // coup en cours : on finit le geste
        const p = Z.atk.sid ? P.get(Z.atk.sid) : null; if (p) this.face(Z, p.x, p.z, dt, 10);
        if (now >= Z.atk.at) this.resolveAttack(Z, now); continue;
      }
      if (Z.gold) { this.stepGold(Z, dt, now); if (!Z.dead) { this.constrain(Z); } continue; }
      if (Z.charge) { this.stepCharge(Z, dt, now); this.constrain(Z); continue; }
      if (Z.draw) { // archer : bandage de l'arc, puis tir
        const p = P.get(Z.draw.sid); if (p) this.face(Z, p.x, p.z, dt, 8);
        if (now >= Z.draw.until) { if (T.spit) this.spitAcid(Z, Z.draw.sid, now); else this.shootArrow(Z, Z.draw.sid, now); Z.draw = null; this.setSt(Z, ST.IDLE); }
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
      else if (tg && tg.kind === "p") { p = P.get(tg.sid); if (!p || p.dead || p.spec || p.loading || (Z.obj && this.atSafeBench(p))) { Z.tg = null; Z.retarget = 0; this.setSt(Z, ST.IDLE); continue; } tx = p.x; tz = p.z; }
      else { this.setSt(Z, ST.IDLE); continue; }
      const dist = Math.hypot(tx - Z.x, tz - Z.z), armless = (Z.lost & (LB.al | LB.ar)) === (LB.al | LB.ar), haste = Z.hasteUntil > now;
      if(this.district?.think(Z,p,tg,tx,tz,dist,dt,now))continue;
      // ---- viande : on mange ----
      if (tg.kind === "meat" && dist < 0.95 && (!this.district || this.district.sameFloor(Z,tg.L,1.15))) { this.face(Z, tx, tz, dt, 6); this.setSt(Z, ST.EAT); if(tg.L.kind==="meatBomb" && !tg.L.fuse)tg.L.fuse=now+1450; tg.L.hp -= (T.eat || 7) * (Z.crawl ? 0.7 : 1) * dt; continue; }
      // ---- corbeaux : volent droit sur leur proie, par-dessus le mur et les rambardes ----
      if (T.fly) {
        if (p && dist < T.reach + 0.25 && (!this.district || this.district.sameFloor(Z,p,2.6))) { this.face(Z, tx, tz, dt, 8); if (now >= Z.nextAtk) this.startAttack(Z, tg.sid, now, false); else this.setSt(Z, ST.FLY); continue; }
        const w = Math.sin(now / 420 + Z.wob) * 0.9;
        this.move(Z, tx + w, tz - w * 0.6, Z.spd * (haste ? 1.3 : 1), dt); this.setSt(Z, ST.FLY);
        if(this.district)this.constrain(Z);else{Z.x = clamp(Z.x, -44, 44); Z.z = clamp(Z.z, -44, 44)} continue;
      }
      // ---- Kamikaze : allume la mèche au contact ----
      if (T.boom && p && dist < 1.85 && Math.abs(p.y - Z.y) < 1.8 && (!this.district || this.district.sameFloor(Z,p))) { this.lightFuse(Z, now); continue; }
      // ---- Hurleur : garde ses distances et hurle (la horde autour de lui s'enrage) ----
      if (T.scream && p && !armless) {
        if (now >= Z.nextSpecial && dist < 17) { this.setSt(Z, ST.ROAR); Z.roarUntil = now + 1500; Z.nextSpecial = now + 8500 + Math.random() * 3500; this.screamAt(Z, now); continue; }
        if (dist < 8.5 && dist > 2.6 && (Z.side === "in") === (Math.hypot(tx, tz) < R)) { this.face(Z, tx, tz, dt, 5); this.setSt(Z, ST.IDLE); this.constrain(Z); continue; }
      }
      // ---- Géant : attrape un petit zombie et le lance par-dessus le mur ----
      if (T.thrower && p && now >= Z.nextSpecial && !armless && this.tryThrow(Z, p, tg.sid, now)) continue;
      // ---- archer / cracheur : se poste et tire par-dessus le mur ----
      if ((T.ranged || T.spit) && !(Z.lost & (LB.al | LB.ar)) && p) {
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
      if (p && dist < reach && Math.abs(p.y - Z.y) < 1.7 && (!this.district || this.district.sameFloor(Z,p))) {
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
        else if (T.boom) this.lightFuse(Z, now); // le kamikaze se fait sauter contre la rambarde
        else if (!T.ranged && !T.spit) { this.setSt(Z, ST.BREAK); this.hitBar(Z.gate, (T.barDps || 14) * (Z.crawl ? 0.5 : 1) * (haste ? 1.4 : 1) * dt, Z); if (T.fire) this.igniteBar(Z.gate, now); }
        continue;
      }
      let v = Z.spd;
      if (Z.crawl) v = Z.k === "sprinter" ? 1.4 : 0.8;
      else if (Z.lost & (LB.ll | LB.lr)) v *= Z.k === "sprinter" ? 0.4 : 0.55; // une jambe en moins : il boite
      else if ((Z.k === "walker" || Z.k === "starved" || Z.k === "burner") && p && dist < 4) v *= 1.55; // petite ruée au contact
      if (Z.slowUntil > now) v *= 0.35;
      if (Z.burnUntil > now) v *= 1.15;
      if (haste) v *= 1.45;
      this.move(Z, goal[0], goal[1], v, dt);
      const legs = !Z.crawl && !(Z.lost & (LB.ll | LB.lr));
      this.setSt(Z, (Z.k === "sprinter" || T.quad || Z.k === "brood") && legs ? ST.RUN : (T.boss || haste) && dist < 9 && legs ? ST.RUN : ST.WALK);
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
    if(this.district)return this.district.constrain(Z);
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
    const list = []; for (const Z of this.zs.values()) if (!Z.dead && Z.st !== ST.RISE && !Z.T.fly && !Z.under && !Z.fly && !Z.held && !Z.attach && !Z.entry && !Z.jump && !Z.bub && Z.drop == null) list.push(Z);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, min = a.T.r + b.T.r - 0.15, d2 = dx * dx + dz * dz;
      if (a.dead || b.dead || Math.abs(a.y-b.y)>1.65 || d2 >= min * min || d2 < 1e-6) continue;
      if (a.T.boss !== b.T.boss) { const victim = a.T.boss ? b : a, boss = a.T.boss ? a : b; if (boss.st === ST.RUN || boss.st === ST.WALK) { this.kill(victim, "z:" + boss.id, "zcrush", "tr", { x: (victim.x - boss.x) * 3, y: 1, z: (victim.z - boss.z) * 3 }, { crush: true }, victim.hp); continue; } }
      const d = Math.sqrt(d2), push = (min - d) * 0.5, nx = dx / d, nz = dz / d;
      const wa = a.T.boss ? 0 : b.T.boss ? 1 : 0.5, wb = 1 - wa;
      if(this.district){a.pushed=!!wa||a.pushed;b.pushed=!!wb||b.pushed}
      a.x -= nx * push * 2 * wa; a.z -= nz * push * 2 * wa; b.x += nx * push * 2 * wb; b.z += nz * push * 2 * wb;
    }
    // Une poussée de la horde ne doit pas laisser un acteur dans une façade,
    // hors du toit ou dans la mauvaise galerie avant le prochain calcul.
    if (this.district) for (const Z of list) if (Z.pushed && !Z.dead) { Z.pushed=false; this.district.constrain(Z); }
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
    const fx = (Z.burnUntil > now ? FX.BURN : 0) | (Z.gold ? FX.GOLD : 0) | (Z.T.fire ? FX.AURA : 0) | (Z.hasteUntil > now ? FX.HASTE : 0); if (s.fx !== fx) s.fx = fx;
    this.updateTgt(Z);
    const h = Z.hist, pt = h.length >= 12 ? h.shift() : {}; pt.t = now; pt.low = !!Z.crawl || Z.st === ST.KNOCK; pt.x = Z.x; pt.z = Z.z; pt.y = Z.y; pt.ry = Z.ry; h.push(pt);
  }
  /** Cible vue par les armes (projectiles, explosions, corps-à-corps). */
  updateTgt(Z) { const t = Z.tgt; t.x = Z.x; t.y = Z.y; t.z = Z.z; t.dead = !!Z.dead; t.hb = this.hitbox(Z, Z); }
  hitbox(Z, at) {
    return zombieBox(Z.T, at, at.ry ?? Z.ry, at.low ?? (Z.crawl || Z.st === ST.KNOCK), this.mutation?.scale || 1);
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
    for (const Z of this.zs.values()) if (!Z.dead && !Z.under) { const p = this.posAt(Z, at); this.rewind.set("z:" + Z.id, p); out.push({ sid: "z:" + Z.id, hb: this.hitbox(Z, p) }); }
  }
  forTargets(fn) { for (const Z of this.zs.values()) if (!Z.dead && !Z.under) fn(Z.tgt, "z:" + Z.id); }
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
    const T = Z.T, stomp = T.boss && (Z.atkN = (Z.atkN || 0) + 1) % 3 === 0, haste = Z.hasteUntil > now ? 0.75 : 1;
    const kind = stomp ? "stomp" : T.quad || Z.k === "brood" || armless || Z.crawl ? "bite" : T.fly ? "peck" : T.boss || T.heavy ? "smash" : Z.k === "bullie" ? "punch" : "claw";
    Z.atk = { sid, at: now + (stomp ? 850 : T.wind * (Z.crawl ? 1.25 : 1) * haste), kind };
    if (kind !== "stomp" && kind !== "peck") this.room.clientOf(sid)?.send("pcue", { id: Z.id, ms: Math.round(Z.atk.at - now) });
    Z.nextAtk = now + T.cd * (Z.crawl ? 1.3 : 1) * haste * (this.mutation?.cd || 1); Z.s.as = (Z.s.as + 1) % 256;
    this.setSt(Z, stomp ? ST.STOMP : ST.ATTACK);
  }
  /** Dégâts infligés par la horde à un joueur (atout Peau dure). by : un autre attaquant que le zombie (flaque d'acide…). */
  hurt(Z, sid, amount, weapon, impulse, by, quiet) {
    const r = this.perk(sid, "tough"); if (r) amount = Math.max(1, Math.round(amount * (1 - 0.12 * r)));
    const p=this.room.state.players.get(sid), pk=this.perks.get(sid);
    if(pk && p && !p.dead) {
      if(pk.hide && ["zcharge","zboom","zstomp"].includes(weapon)) amount=Math.max(1,Math.round(amount*(1-.25*pk.hide)));
      if(pk.last && amount>=p.hp+(p.sh||0) && this.buffs(sid).saved!==this.S.wave){
        this.buffs(sid).saved=this.S.wave;
        p.hp=Math.max(p.hp,2);amount=p.hp-1+(p.sh||0);
      }
      if(pk.thorns && Z && !Z.dead && Math.hypot(p.x-Z.x,p.y-Z.y,p.z-Z.z)<2.5)
        this.damage(sid,Z.id,24*pk.thorns,"thorns",null,false,{zone:"tr"});
    }
    this.room.damage(by || (Z ? "z:" + Z.id : "z:0"), sid, amount, weapon, impulse, false, quiet);
  }
  resolveAttack(Z, now) {
    const A = Z.atk, T = Z.T; Z.atk = null; this.setSt(Z, ST.IDLE);
    const mul = this.mul.dmg * (A.kind === "bite" ? 0.6 : 1) * ((Z.lost & (LB.al | LB.ar)) && A.kind !== "bite" ? 0.7 : 1);
    if (A.kind === "stomp") {
      this.room.broadcast("dch:stomp", { id: Z.id, x: +Z.x.toFixed(2), z: +Z.z.toFixed(2) });
      for (const [sid, p] of this.alivePlayers()) {
        const dx = p.x - Z.x, dz = p.z - Z.z, d = Math.hypot(dx, dz); if (d > 4.8 || Math.abs(p.y - Z.y)>1.4) continue;
        const k = 1 - d / 4.8; this.hurt(Z, sid, Math.round(38 * mul * (0.5 + 0.5 * k)), "zstomp", { x: dx / (d || 1) * 9, y: 5, z: dz / (d || 1) * 9 });
        this.room.stun(sid, 800, true);
      }
      return;
    }
    const p = this.room.state.players.get(A.sid); if (!p || p.dead || (Z.obj && this.atSafeBench(p))) return;
    const d = Math.hypot(p.x - Z.x, p.z - Z.z), reach = (Z.crawl ? 0.95 : T.reach) + 0.75;
    if (d > reach || Math.abs(p.y - Z.y) > (T.fly ? 2.6 : 1.8) || (this.district && !this.district.sameFloor(Z,p,T.fly ? 2.6 : 1.8))) return; // esquivé
    if ((this.room.parries?.get(A.sid) || 0) > now && A.kind !== "peck") { // paré au bon moment : bloqué, le zombie est sonné
      const fx = Math.sin(p.ry), fz = Math.cos(p.ry), dx = Z.x - p.x, dz = Z.z - p.z, l = Math.hypot(dx, dz) || 1;
      if ((dx * fx + dz * fz) / l > 0.1) {
        this.room.parries.delete(A.sid); Z.stunUntil = now + (T.boss || T.heavy ? 900 : 1600);
        if (!T.boss && !T.heavy) Z.kb = { vx: dx / l * 4, vz: dz / l * 4, until: now + 380 };
        p.score += 25; this.checkBest(A.sid, p);
        this.room.broadcast("parried", { sid: A.sid, z: Z.id });
        this.room.notifyNews(this.room.clientOf(A.sid), progression.record(this.room.accs.get(A.sid), "parry", { z: 1 }));
        return;
      }
    }
    const push = T.boss ? 11 : T.heavy ? 8 : T.push || 0, nx = (p.x - Z.x) / (d || 1), nz = (p.z - Z.z) / (d || 1);
    const weapon = A.kind === "bite" ? "zbite" : A.kind === "peck" ? "zpeck" : T.boss || T.heavy ? "zsmash" : Z.k === "bullie" ? "zpunch" : T.fire ? "zfire" : "zclaw";
    this.hurt(Z, A.sid, Math.max(1, Math.round(T.dmg * mul)), weapon, push ? { x: nx * push, y: T.boss ? 6 : T.heavy ? 4 : 2.5, z: nz * push } : null);
    if (T.fire && !p.dead) { const b = this.room.burns.get(A.sid); this.room.burns.set(A.sid, { until: Math.max(b?.until || 0, now + 2600), by: "z:" + Z.id, dps: 7, acc: b?.acc || 0 }); } // il enflamme ce qu'il touche
  }
  stepCharge(Z, dt, now) {
    const C = Z.charge, P = this.room.state.players;
    if (C.phase === "rider") {
      if(now<C.until) return;
      const p=P.get(C.sid);
      if(p && !p.dead && Math.abs(p.y-Z.y)<1.6 && (!this.district||this.district.sameFloor(Z,p)) && Math.hypot(p.x-Z.x,p.z-Z.z)<2.35) this.hurt(Z,C.sid,Math.round(Z.T.dmg*this.mul.dmg*.7),"zcharge",{x:C.dx*6,y:2,z:C.dz*6});
      Z.charge=null; Z.slowUntil=now+800; this.setSt(Z,ST.IDLE); return;
    }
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
      if (Math.hypot(p.x - Z.x, p.z - Z.z) > 1.1 || Math.abs(p.y - Z.y) > 1.4 || (this.district && !this.district.sameFloor(Z,p))) continue;
      if(Z.k==="rider") {
        C.sid=sid; C.phase="rider"; C.until=now+380;
        this.hurt(Z,sid,Math.round(Z.T.dmg*this.mul.dmg),"zcharge",{x:C.dx*2,y:1,z:C.dz*2});
        this.setSt(Z,ST.WINDUP); return;
      }
      this.hurt(Z, sid, Math.round(Z.T.dmg * this.mul.dmg), "zcharge", { x: C.dx * 10, y: 4, z: C.dz * 10 }); end = true; break;
    }
    if (!this.district && Math.hypot(Z.x, Z.z) > this.R - 0.8 && Z.side === "in") end = true; // le mur arrête la charge
    if (end) { Z.charge = null; this.setSt(Z, ST.IDLE); Z.slowUntil = now + 800; }
  }
  startDraw(Z, sid, now) { Z.draw = { sid, until: now + (Z.T.spit ? 950 : 1000) }; Z.nextAtk = now + Z.T.cd * (0.85 + Math.random() * 0.3); Z.s.as = (Z.s.as + 1) % 256; this.setSt(Z, ST.DRAW); }
  /** Tir en cloche par-dessus le mur (vitesse fixe) : direction, ou null si la cible est hors de portée. */
  lob(Z, ox, oy, oz, tx, ty, tz, v, g, high) {
    const dx = tx - ox, dz = tz - oz, d = Math.hypot(dx, dz), hy = ty - oy, v2 = v * v, disc = v2 * v2 - g * (g * d * d + 2 * hy * v2);
    if (disc < 0 || d < 1) return null;
    const lo = Math.atan((v2 - Math.sqrt(disc)) / (g * d)), hi = Math.atan((v2 + Math.sqrt(disc)) / (g * d)), R = this.R;
    const clears = th => { // hauteur au passage du mur
      if (Z.side === "in") return true;
      const r0 = Math.hypot(ox, oz); if (r0 <= R) return true;
      for (let k = 0.05; k < 1; k += 0.05) { const x = ox + dx * k, z = oz + dz * k; if (Math.hypot(x, z) <= R + 0.3) { const s = d * k, y = oy + Math.tan(th) * s - g * s * s / (2 * v2 * Math.cos(th) ** 2); return y > D.ARENA.wallH + 0.5; } }
      return true;
    };
    const th = Z.tunnel || (!high && clears(lo)) ? lo : hi, c = Math.cos(th);
    return [dx / d * c, Math.sin(th), dz / d * c];
  }
  /** Flèche en cloche : passe par-dessus le mur (vitesse fixe, tir tendu si possible, sinon en cloche). */
  shootArrow(Z, sid, now) {
    const p = this.room.state.players.get(sid);
    if (!p || p.dead || Z.dead || (Z.lost & (LB.al | LB.ar)) || (this.district && !this.district.sameFloor(Z,p))) return;
    const ox = Z.x + Math.sin(Z.ry) * 0.4, oz = Z.z + Math.cos(Z.ry) * 0.4, oy = Z.y + 1.5;
    const h = this.room.history.get(sid);
    let vx = 0, vz = 0; if (h && h.length > 4) { const a = h[h.length - 5], b = h[h.length - 1], dtt = Math.max(0.05, (b.t - a.t) / 1000); vx = (b.x - a.x) / dtt; vz = (b.z - a.z) / dtt; }
    const v = 24, g = 9.8; let tx = p.x, tz = p.z; const ty = p.y + 1.05;
    const lead = 0.15 + Math.random() * 0.4; // anticipation imparfaite (avant : 70 %, toujours)
    for (let i = 0; i < 2; i++) { const t = Math.hypot(tx - ox, tz - oz) / (v * 0.8); tx = p.x + vx * t * lead; tz = p.z + vz * t * lead; }
    // dispersion : un archer pourri vise mal, et de plus en plus mal avec la distance (rate souvent de loin)
    { const d0 = Math.hypot(tx - ox, tz - oz), e = (0.5 + d0 * 0.065) * (Math.random() + Math.random() - 1), a = Math.random() * Math.PI * 2; tx += Math.cos(a) * e; tz += Math.sin(a) * e; }
    const dir = this.lob(Z, ox, oy, oz, tx, ty, tz, v, g); if (!dir) return;
    this.room.spawnProj("rarrow", [ox, oy, oz], dir, v, "z:" + Z.id, { st: { dmg: Math.round(Z.T.dmg * this.mul.dmg), proj: { kind: "rarrow", grav: g, radius: 0.08, life: 5 } } });
    this.room.broadcast("dch:shoot", { id: Z.id });
  }
  /** Cracheur : une boule d'acide en cloche, visée aux pieds (elle laisse une flaque qui ronge). */
  spitAcid(Z, sid, now) {
    const p = this.room.state.players.get(sid);
    if (!p || p.dead || Z.dead || (Z.lost & (LB.al | LB.ar)) || (this.district && !this.district.sameFloor(Z,p))) return;
    const ox = Z.x + Math.sin(Z.ry) * 0.35, oz = Z.z + Math.cos(Z.ry) * 0.35, oy = Z.y + 1.55, e = 0.6 + Math.hypot(p.x - ox, p.z - oz) * 0.05;
    const tx = p.x + (Math.random() - 0.5) * 2 * e, tz = p.z + (Math.random() - 0.5) * 2 * e;
    const dir = this.lob(Z, ox, oy, oz, tx, p.y + 0.2, tz, 15.5, 9.8, Math.random() < 0.45); if (!dir) return;
    this.room.spawnProj("acid", [ox, oy, oz], dir, 15.5, "z:" + Z.id, { st: { dmg: Math.round(Z.T.dmg * this.mul.dmg), proj: { kind: "acid", grav: 9.8, radius: 0.14, life: 5 } } });
    this.room.broadcast("dch:spit", { id: Z.id });
  }
  /** Flaque d'acide : ronge ceux qui marchent dedans pendant 6 s. */
  acidPool(x, z, by, y = 0) {
    if (this.ended) return;
    const r = 1.7, ms = 6000; this.acids.push({ x, y, z, r, until: Date.now() + ms, by, acc: new Map() }); if (this.acids.length > 14) this.acids.shift();
    this.room.broadcast("dch:acid", { x: +x.toFixed(2), y, z: +z.toFixed(2), r, ms });
  }
  stepAcids(dt, now) {
    for (let i = this.acids.length - 1; i >= 0; i--) {
      const A = this.acids[i]; if (now > A.until) { this.acids.splice(i, 1); continue; }
      for (const [sid, p] of this.alivePlayers()) {
        if (Math.abs(p.y-A.y) > 0.7 || (this.district && !this.district.sameFloor(p,A)) || Math.hypot(p.x - A.x, p.z - A.z) > A.r) continue;
        const a = (A.acc.get(sid) || 0) + 7 * dt * this.mul.dmg; if (a < 2) { A.acc.set(sid, a); continue; }
        const n = Math.floor(a); A.acc.set(sid, a - n); this.hurt(null, sid, n, "zacid", null, A.by, true);
      }
    }
  }
  // ---- Kamikaze ----
  lightFuse(Z, now) { if (Z.fuse || Z.dead) return; Z.fuse = now + 700; Z.atk = null; this.setSt(Z, ST.WINDUP); this.room.broadcast("dch:fuse", { id: Z.id }); }
  /** Explosion du kamikaze (mèche, ou abattu) : joueurs, rambardes et autres zombies alentour. by = celui qui l'a abattu. */
  explodeBloater(Z, by) {
    if (Z.exploded) return; Z.exploded = true; Z.fuse = 0;
    const x = Z.x, z = Z.z, r = Z.k==="suicide"?6.8:3.3, shot = !!by && !String(by).startsWith("z:");
    this.room.broadcast("dch:zboom", { x: +x.toFixed(2), z: +z.toFixed(2), y:Z.y+.6, r, k: "gas" });
    for (const [sid, p] of this.alivePlayers()) {
      const d = Math.hypot(p.x - x, p.z - z); if (d > r || Math.abs(p.y - Z.y) > 2.2 || (this.district && !this.district.sameFloor(Z,p,2.2))) continue;
      const k = 1 - d / r, l = d || 1;
      this.hurt(Z, sid, Math.max(4, Math.round(Z.T.dmg * this.mul.dmg * (shot ? 0.6 : 1) * (0.35 + 0.65 * k))), "zboom", { x: (p.x - x) / l * 9 * k, y: 4 + 4 * k, z: (p.z - z) / l * 9 * k });
    }
    if(Math.abs(Z.y)<2)for (let g = 0; g < 3; g++) { const gp = D.gatePos(g, this.R); if (this.barAlive(g) && Math.hypot(gp[0] - x, gp[1] - z) < r + 0.8) this.hitBar(g, 380, Z); }
    if(Z.k==="suicide" && this.district){
      this.district.send("crash",{x,z,y:Z.y+.6});
      require("../shared/apocalypse").sites.slice(0,3).forEach((a,i)=>{if(Math.abs(Z.y)<2 && Math.hypot(a.x-x,a.z-z)<r)this.district.wreck(i,170)});
    }
    this.room.blast = { x, y: Z.y+.8, z, r };
    for (const O of [...this.zs.values()]) {
      if (O === Z || O.dead || O.under || Math.abs(O.y-Z.y)>2.6 || (this.district && !this.district.sameFloor(Z,O,2.6))) continue;
      const d = Math.hypot(O.x - x, O.z - z); if (d > r) continue; const k = 1 - d / r, l = d || 1;
      this.room.ctx = "boom"; this.damage(shot ? by : null, O.id, Math.round(130 * (0.4 + 0.6 * k)), "zboom", { x: (O.x - x) / l * 8, y: 4, z: (O.z - z) / l * 8 }, false, { zone: "tr" }); this.room.ctx = null;
    }
    this.room.blast = null;
    if (!Z.dead) this.kill(Z, shot ? by : null, "zboom", "tr", null, { selfBoom: true });
  }
  /** Mutation « Instables » : petite explosion à la mort de chaque zombie (réactions en chaîne). */
  miniBlast(x, z, by, name) {
    if (this.ended) return;
    const r = 2.6; this.room.broadcast("dch:zboom", { x: +x.toFixed(2), z: +z.toFixed(2), r, k: "volatile" });
    for (const [sid, p] of this.alivePlayers()) { const d = Math.hypot(p.x - x, p.z - z); if (d > r || p.y > 2) continue; const l = d || 1; this.hurt(null, sid, Math.round(10 * (1 - d / r) + 4), "zboom", { x: (p.x - x) / l * 5, y: 3, z: (p.z - z) / l * 5 }, name); }
    this.room.blast = { x, y: 0.8, z, r };
    for (const O of [...this.zs.values()]) { if (O.dead || O.under) continue; const d = Math.hypot(O.x - x, O.z - z); if (d > r) continue; const l = d || 1; this.room.ctx = "boom"; this.damage(by, O.id, Math.round(45 * (1 - d / r) + 15), "zboom", { x: (O.x - x) / l * 6, y: 3, z: (O.z - z) / l * 6 }, false, { zone: "tr" }); this.room.ctx = null; }
    this.room.blast = null;
  }
  // ---- Hurleur ----
  screamAt(Z, now) {
    let n = 0;
    for (const O of this.zs.values()) { if (O.dead || O === Z || O.under) continue; if (Math.hypot(O.x - Z.x, O.z - Z.z) < 13 && (!this.district || this.district.sameFloor(Z,O))) { O.hasteUntil = now + 6500; n++; } }
    this.room.broadcast("dch:scream", { id: Z.id, n });
  }
  // ---- Géant : attrape un petit zombie, puis le lance vers un joueur ----
  tryThrow(G, p, sid, now) {
    G.nextSpecial = now + 1200;
    const dP = Math.hypot(p.x - G.x, p.z - G.z); if (dP < 4.5 || dP > 24 || (this.district && !this.district.sameFloor(G,p))) return false;
    let best = null, bd = 3.4;
    for (const Z of this.zs.values()) {
      if (Z === G || Z.dead || Z.fly || Z.under || Z.held || Z.fuse || Z.bub || Z.drop != null || (!THROWABLE.has(Z.k)&&!(this.district&&Z.T.city&&!Z.T.heavy)) || Z.st === ST.RISE || Z.atk || Z.obj) continue;
      if(this.district && (Z.entry || Z.jump || Z.attach || Z.escape || Z.sleepUntil>now || !this.district.sameFloor(G,Z)))continue;
      const d = Math.hypot(Z.x - G.x, Z.z - G.z); if (d < bd) { bd = d; best = Z; }
    }
    if (!best) return false;
    G.nextSpecial = now + 7500 + Math.random() * 3500;
    G.throwing = { zid: best.id, at: now + 650, sid, tx: p.x, tz: p.z };
    best.held = G.id; best.atk = null; best.charge = null; best.draw = null; best.kb = null;
    this.setSt(G, ST.THROW); G.s.as = (G.s.as + 1) % 256;
    this.room.broadcast("dch:grab", { g: G.id, z: best.id });
    return true;
  }
  releaseThrow(G, now) {
    const T = G.throwing; G.throwing = null; this.setSt(G, ST.IDLE);
    const Z = this.zs.get(T.zid); if (!Z || Z.dead) return;
    Z.held = null;
    const p = this.room.state.players.get(T.sid);
    const follow=p && !p.dead && (!this.district || this.district.sameFloor(G,p));
    const tx = (follow ? p.x : T.tx) + (Math.random() - 0.5) * 3, tz = (follow ? p.z : T.tz) + (Math.random() - 0.5) * 3;
    const d = Math.hypot(tx - Z.x, tz - Z.z), dur = clamp(d / 11, 0.55, 1.7) * 1000;
    const land={x:clamp(tx,-43,43),y:0,z:clamp(tz,-43,43)};
    if(this.district){
      Object.assign(land,{x:tx,z:tz,y:G.y,roof:G.roof,tunnel:G.tunnel,T:Z.T});
      this.district.constrain(land);
    }
    Z.fly = { x0: Z.x, z0: Z.z, y0: G.y+(G.tunnel?1.15:1.9), x1:land.x, z1:land.z, y1:land.y,
      t0: now, dur, peak: G.tunnel ? .58 : 2.4 + d * 0.16 };
    this.room.broadcast("dch:throw", { g: G.id, z: Z.id });
  }
  stepFly(Z, now) {
    const F = Z.fly, k = clamp((now - F.t0) / F.dur, 0, 1);
    Z.x = F.x0 + (F.x1 - F.x0) * k; Z.z = F.z0 + (F.z1 - F.z0) * k; Z.y = F.y0 * (1 - k) + (F.y1||0)*k + 4 * F.peak * k * (1 - k);
    Z.ry += 0.25; this.setSt(Z, ST.KNOCK);
    if (k < 1) return;
    Z.fly = null;
    if(this.district){this.district.settle(Z,Z);Z.side="in"}
    else {Z.y=0;Z.side = Math.hypot(Z.x, Z.z) < this.R - 0.3 ? "in" : "out"}
    Z.stunUntil = now + 650; if (F.soft) { this.constrain(Z); return; } // envolé par un geyser : il retombe sur le dos, sans blesser personne
    for (const [sid, p] of this.alivePlayers()) { const d = Math.hypot(p.x - Z.x, p.z - Z.z); if (d < 1.4 && (this.district ? this.district.sameFloor(Z,p,1.5) : p.y < 1.5)) { const l = d || 1; this.hurt(Z, sid, Math.round(14 * this.mul.dmg), "zthrown", { x: (p.x - Z.x) / l * 6, y: 3, z: (p.z - Z.z) / l * 6 }); } }
    this.room.broadcast("dch:land", { id: Z.id, y:Z.y, x: +Z.x.toFixed(2), z: +Z.z.toFixed(2) });
    this.constrain(Z);
    if (Z.T.boom) this.explodeBloater(Z, null); // un kamikaze lancé explose en retombant
  }
  // ---- Fouisseur ----
  stepUnder(Z, dt, now) {
    this.setSt(Z, ST.BURROW);
    if (now >= (Z.retarget || 0)) { Z.retarget = now + 500; this.pickTarget(Z, now); }
    const p = Z.tg && Z.tg.kind === "p" ? this.room.state.players.get(Z.tg.sid) : null;
    const tx = p ? p.x : 0, tz = p ? p.z : 0, d = Math.hypot(tx - Z.x, tz - Z.z);
    if ((p && d < 2.4) || now >= Z.underUntil || (!p && Math.hypot(Z.x, Z.z) < this.R - 3)) return this.emerge(Z, now);
    this.move(Z, tx, tz, 2.7 * (this.mutation?.speed || 1), dt);
    Z.x = clamp(Z.x, -43, 43); Z.z = clamp(Z.z, -43, 43);
  }
  emerge(Z, now) {
    Z.under = false; Z.side = Math.hypot(Z.x, Z.z) < this.R - 0.3 ? "in" : "out";
    Z.y = -1.7; Z.riseAt = now; Z.riseUntil = now + 700; Z.nextAtk = now + 900; this.setSt(Z, ST.RISE);
    this.room.broadcast("dch:emerge", { id: Z.id, x: +Z.x.toFixed(2), z: +Z.z.toFixed(2) });
  }

  // =====================================================================
  //  Rambardes (bordures en bois devant les brèches)
  // =====================================================================
  hitBar(g, n, Z) {
    const b = this.S.bars.get(String(g)); if (!b || b.hp <= 0) return;
    if(b.wire && Z && !Z.dead && n<100 && !(Z.nextWire>Date.now())){
      Z.nextWire=Date.now()+600;
      this.damage(b.builder,Z.id,Z.T.boss?75:Z.mhp+20,"wire",null,false,{zone:"tr"});
    }
    b.acc = (b.acc || 0) + n; if (b.acc < 1) return; const k = Math.floor(b.acc); b.acc -= k;
    if (b.hp <= k) this.breakBar(g, 0, Z); else b.hp-=k;
  }
  breakBar(g, _n, Z) {
    const b = this.S.bars.get(String(g)); if (!b) return; const had = b.hp > 0; b.hp = 0; b.acc = 0; b.fire = false; b.wire=false; b.builder=null;
    if (had) this.room.broadcast("dch:barbreak", { g, boss: !!(Z && Z.T.boss) });
  }
  /** Le Zombie en feu met le feu à la rambarde : elle brûle 6 s (même s'il meurt), une réparation l'éteint. */
  igniteBar(g, now) { const b = this.S.bars.get(String(g)); if (!b || b.hp <= 0) return; b.burnUntil = now + 6000; if (!b.fire) b.fire = true; }
  stepBarFire(dt, now) {
    for (const [k, b] of this.S.bars) { if (!b.fire) continue; if (now > b.burnUntil || b.hp <= 0) { b.fire = false; continue; } this.hitBar(+k, 22 * dt, null); }
  }
  /** Prix des rambardes : amélioration Charpentier (Atelier) et atout Charpentier. */
  barPrice(sid, base) { return Math.round(base * (1 - 0.15 * this.metaOf(sid, "bar")) * (1 - 0.3 * this.perk(sid, "bars"))); }

  // =====================================================================
  //  Dégâts subis par les zombies (membres, mort)
  // =====================================================================
  placeTrap(client) {
    const sid = client.sessionId, p = this.room.state.players.get(sid);
    if (!p || p.dead || p.spec || p.down || p.loading || !["prep","pause","wave"].includes(this.S.phase) || !this.room.ready(sid,"trap",500)) return;
    if (p.scrap < 25 || [...this.traps.values()].filter(t => t.sid === sid).length >= 3)
      return client.send("notice", { text: "Piège · 25 ferrailles · 3 actifs maximum", color: "#ffbf54" });
    const y=this.district ? this.room.groundBelow(p.x,p.y+.2,p.z) : 0;
    if (this.district ? Math.abs(p.y-y)>.6 : Math.hypot(p.x,p.z)>this.R) return;
    if ([...this.traps.values()].some(t => Math.abs(t.y-y)<.6 && Math.hypot(t.x-p.x,t.z-p.z)<1)) return;
    const t = { id: ++this.trapId, x:p.x, y, z:p.z, sid };
    p.scrap -= 25; this.traps.set(t.id,t); this.room.broadcast("trap",t);
  }
  triggerTrap(Z, now) {
    for (const [id,t] of this.traps) {
      if (Math.abs(Z.y-(t.y||0))>.6 || (Z.x-t.x)**2 + (Z.z-t.z)**2 > 0.58) continue;
      this.traps.delete(id); this.room.broadcast("trap",{id, snap:true});
      Z.atk = null; Z.stunUntil = now + (Z.T.boss ? 900 : 3100);
      this.setSt(Z, ST.STUN);
      this.damage(t.sid,Z.id,95,"trap",null,false,{zone:"tr"});
      return true;
    }
    return false;
  }
  /** Canon à bulles : le zombie flotte sur place. Chefs et colosses sont seulement ralentis ; pas de nouvelle bulle avant B.immune s. */
  trapInBubble(id, B) {
    const Z = this.zs.get(id), now = Date.now(); if (!Z || Z.dead) return false;
    if (Z.T.boss || Z.T.heavy) { if (now >= (Z.bubSafe || 0)) { Z.slowUntil = now + 1000; Z.bubSafe = now + B.immune * 1000; } return false; }
    if (Z.bub || Z.drop != null || now < (Z.bubSafe || 0) || Z.T.fly || Z.under || Z.held || Z.fly || Z.fuse || Z.kb || Z.throwing || Z.entry || Z.jump || Z.attach || Z.sleepUntil > now || Z.st === ST.RISE) return false;
    Z.atk = Z.charge = Z.draw = null; Z.bub = { at: now, until: now + B.zombie * 1000, y: Z.y, safe: B.immune * 1000 };
    this.setSt(Z, ST.STUN); this.room.broadcast("bubble", { t: "z:" + Z.id, ms: B.zombie * 1000 });
    return true;
  }
  popBubble(Z, by = "") {
    const b = Z.bub; if (!b) return; const now = Date.now();
    Z.bub = null; Z.drop = b.y; Z.bubSafe = now + b.safe; Z.slowUntil = now + 1500; // sucre collant : il repart au ralenti
    this.room.broadcast("bubblepop", { t: "z:" + Z.id, by: by || "" });
  }
  damage(by, id, amount, weapon, impulse, head, info) {
    const Z = this.zs.get(id); if (!Z || Z.dead || Z.under || !(amount > 0) || Z.st === ST.RISE && Z.y < -1.2) return;
    info = info || {};
    if (Z.bub && !info.burn) this.popBubble(Z, by);
    const now = Date.now(), ctx = this.room.ctx, A1 = this.room.adren.get(by), k = A1 ? A1.deal : 1;
    if (Z.T.fire && (weapon === "flamethrower" || weapon === "molotov" || info.burn)) return; // le Zombie en feu ne craint pas les flammes
    const M = this.mutation, pk = by && !String(by).startsWith("z:") ? this.perks.get(by) : null, D0 = S.def(weapon), melee = !!D0 && D0.arch === "melee" && ctx !== "thrown";
    // Blindé : casque et gilet encaissent les tirs de face (pas les explosions, ni les membres, ni le dos)
    let front = false;
    if (Z.T.armor && ctx !== "boom") { const P = this.room.state.players.get(by); if (P) { const dx = P.x - Z.x, dz = P.z - Z.z, l = Math.hypot(dx, dz) || 1; front = (dx * Math.sin(Z.ry) + dz * Math.cos(Z.ry)) / l > 0.25; } }
    // dégâts par zone (les plombs d'un fusil à pompe peuvent toucher plusieurs zones)
    const zones = info.zones || { [info.zone || (head ? "hd" : "tr")]: amount };
    let total = 0, main = "tr", mainD = -1, severed = 0, deflect = false;
    for (const [zn, d0] of Object.entries(zones)) {
      const zone = Z.T.limbs ? zn : zn === "hd" ? "hd" : "tr";
      let d = d0 * k * (ZMUL[zone] || 1);
      if (front && (zone === "tr" || zone === "hd")) { d *= 1-(1-(zone === "hd" ? 0.45 : Z.T.armor * (melee ? 2.2 : 1)))*(1-(info.ap||0)); deflect = true; }
      if (M && M.head && zone === "hd") d *= M.head; else if (M && M.body && zone !== "hd") d *= M.body;
      if (pk) { if (zone === "hd" && pk.head) d *= 1 + 0.25 * pk.head; if (melee && pk.brute) d *= 1 + 0.35 * pk.brute; if (ctx === "boom" && pk.boom) d *= 1 + 0.3 * pk.boom; if (pk.pierce) d *= 1 + 0.12 * pk.pierce; }
      total += d; if (d > mainD) { mainD = d; main = zone; }
      if (Z.limb && LB[zone] && !(Z.lost & LB[zone])) {
        Z.limb[zone] -= d;
        const big = d >= Z.limbMax[zone] * 0.75 || (ctx === "boom" && d >= Z.limbMax[zone] * 0.4 && Math.random() < 0.6);
        if (Z.limb[zone] <= 0 || big) severed |= LB[zone];
      }
    }
    if (ctx === "boom" && Z.limb && total >= Z.mhp * 0.3) for (const zn of ["al", "ar", "ll", "lr"]) if (!(Z.lost & LB[zn]) && Math.random() < 0.3) severed |= LB[zn]; // le souffle arrache des membres
    const crit = !!(pk && pk.crit && Math.random() < 0.15 * pk.crit); if (crit) total *= 2; // atout Coup critique
    if(pk?.execution && Z.hp<.3*Z.mhp) total*=1+.4*pk.execution;
    if(pk?.carnage && this.buffs(by).until>now) total*=1+.04*pk.carnage*this.buffs(by).chain;
    total = Math.max(1, Math.round(total));
    Z.hp = Math.max(0, Z.hp - total); Z.s.hp = Math.min(65535, Z.hp);
    if (by && !String(by).startsWith("z:")) Z.lastBy = by;
    const dir = this.dirOf(Z, by, impulse);
    if(Z.k==="faker" && !Z.faked && Z.hp<=Z.mhp*.45 && !head){
      Z.hp=Z.s.hp=Math.max(1,Z.hp); Z.faked=true; Z.sleepUntil=now+3000;Z.atk=null;
      if(Z.drop!=null){Z.y=Z.drop;Z.drop=null} // sa bulle vient de crever : il fait le mort au sol
      this.district?.send("fake",{id:Z.id});
    }
    const lethal = Z.hp <= 0;
    if (severed && !lethal) this.sever(Z, severed, by);
    if (!lethal) {
      // réactions : stupeur des gros coups, recul des explosions / coups puissants
      if (weapon === "shock") Z.stunUntil = now + 1800;
      else if (weapon === "pulse" && !Z.T.boss && !Z.T.heavy) Z.stunUntil = now + 1100;
      const ML = S.def(weapon)?.melee; if (ML && ctx !== "thrown" && (ML.stun || ML.down)) Z.stunUntil = now + (ML.stun || ML.down);
      if (total >= Z.mhp * 0.25 && !Z.T.boss) Z.slowUntil = now + 320;
      if (impulse && !Z.T.boss && !Z.T.heavy && Z.k !== "bullie" && !Z.fly && !Z.held && (ctx === "boom" || Math.hypot(impulse.x, impulse.z) > 5)) { Z.kb = { vx: impulse.x * 0.45, vz: impulse.z * 0.45, until: now + 700 }; Z.atk = null; Z.charge = null; Z.draw = null; }
    }
    this.room.broadcast("zh", [Z.id, ZONE[main] ?? 1, lethal ? 0 : severed, Math.round(dir[0] * 100), Math.round(dir[1] * 100), total, by || "", head ? 1 : 0, (deflect ? 1 : 0) | (crit ? 2 : 0)]);
    if (lethal) this.kill(Z, by, weapon, main, impulse, { ...info, dir }, total, severed);
    if(pk?.arc && D0?.mag && !info.burn && now>=this.buffs(by).nextArc){
      let near, best=36;
      for(const z of this.zs.values()){
        if(z===Z || z.dead || z.under || (this.district && !this.district.sameFloor(Z,z,2.5)))continue;
        const d=(z.x-Z.x)**2+(z.y-Z.y)**2+(z.z-Z.z)**2;
        if(d<best){best=d;near=z}
      }
      if(near){
        this.buffs(by).nextArc=now+600;
        this.room.broadcast("dch:arc",[Z.x,Z.y+1,Z.z,near.x,near.y+1,near.z]);
        this.damage(by,near.id,30*pk.arc,"electric",null,false,{zone:"tr"});
      }
    }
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
    if (Z.T.boom) return "blast"; // le kamikaze éclate
    if (Z.T.fly) return "scatter"; // la nuée se disperse, les corbeaux tombent
    if (Z.T.boss) return ctx === "boom" ? "bossblast" : "bossfall";
    if (Z.T.heavy) return ctx === "boom" && dmg >= Z.mhp * 0.25 ? "bossblast" : "bossfall";
    if (ctx === "roid") return "punch";
    if (ctx === "boom" || weapon === "explosion") { const B = this.room.blast; const d = B ? Math.hypot(Z.x - B.x, Z.z - B.z) : 99; return B && d < B.r * 0.55 ? "blast" : "launch"; }
    if (Z.T.fire || weapon === "flamethrower" || weapon === "molotov" || info.burn) return "burn";
    if (weapon === "shock") return "zap";
    if (weapon === "pulse") return "launch";
    if (Z.k === "pig" || Z.T.quad) return zone === "hd" && dmg >= 28 ? "headpop" : cat === "shotgun" && (info.dist ?? 99) < 7 ? "launch" : "collapse";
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
    if(this.perk(by,"carnage")){
      const b=this.buffs(by), t=Date.now(); b.chain=t<b.until?Math.min(5,b.chain+1):1;b.until=t+4000;
    }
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
    if(Z.loot && p && weapon!=="escape")p.scrap+=Z.loot;
    if (p) {
      const head = zone === "hd", scrap = Math.round(T.scrap * this.scrapMul(killer));
      p.score += Math.round(T.score * (head ? 1.5 : 1)); p.scrap += scrap; p.zk++;
      this.room.notifyNews(this.room.clientOf(killer), progression.record(this.room.accs.get(killer), "zkill", { type: T.id, head, boss: !!T.boss, xp: Math.round(T.xp * D.killXpMul(Math.min(5, this.lvl) + (this.lvl >= 6 ? 0.6 : 0) + (this.extra ? 0.4 : 0))), roid: this.room.ctx === "roid", c4: weapon === "c4", weapon }));
      this.room.clientOf(killer)?.send("dch:kill", { s: Math.round(T.score * (head ? 1.5 : 1)), c: scrap, t: T.id, head });
      const heal = 3 * this.perk(killer, "vamp") + (this.mutation?.lifesteal || 0); // Vol de vie, Vampires
      if (heal && !p.dead && p.hp < p.mhp) p.hp = Math.min(p.mhp, p.hp + heal);
      const loot = this.perk(killer, "loot"); if (loot && !Z.obj && Math.random() < 0.06 * loot) this.room.drop(Math.random() < 0.6 ? "bandage" : "grenade", Z.x, this.district ? this.room.groundBelow?.(Z.x, Z.y + .2, Z.z) ?? Z.y : 0, Z.z, null, 0, 0, 1); // Pilleur : là où il est mort, toit et catacombes compris
      this.checkBest(killer, p);
    }
    (this.deadNames ||= new Map()).set(Z.id, T.name); if (this.deadNames.size > 60) this.deadNames.delete(this.deadNames.keys().next().value);
    if (T.boom && !info.selfBoom) this.room.clock.setTimeout(() => this.explodeBloater(Z, killer || null), 90); // abattu : il éclate quand même
    if (this.mutation?.deathBlast && !T.boom) { const x = Z.x, z = Z.z; this.room.clock.setTimeout(() => this.miniBlast(x, z, killer || null, "z:" + Z.id), 140); }
    if (T.brood && (!this.ultimate || this.ultimate.brood)) { // la Mère : une portée de rejetons sort de son ventre
      const n = T.brood, side = Z.side, x = Z.x, z = Z.z; this.pending = (this.pending || 0) + 1;
      this.room.clock.setTimeout(() => {
        this.pending--; if (this.ended) return;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = 0.5 + Math.random() * 0.7; const B = this.spawn("brood", Date.now(), { at: [x + Math.cos(a) * r, z + Math.sin(a) * r], side }); if(this.district)this.district.settle(B,Z); B.stunUntil = Date.now() + 450 + i * 90; }
        this.S.left += n; this.S.total += n;
        this.room.broadcast("dch:brood", { x: +x.toFixed(2), z: +z.toFixed(2), n });
      }, 700);
    }
    // butin : viande du cochon (attire les zombies là où il est mort), arc de l'archer
    const floor=this.district && (Z.k==="pig" || T.ranged || this.c4.size)
      ? this.room.groundBelow?.(Z.x,Z.y+.2,Z.z) ?? Z.y : 0;
    if (Z.k === "pig") { const pk = this.room.drop("meat", Z.x, floor, Z.z, null, 0, 0, 1); this.room.dropInfo.delete(pk); this.addLure(Z.x, floor+.1, Z.z, 70, pk); }
    if (T.ranged && !(Z.lost & (LB.al | LB.ar))) { const pk = this.room.drop("zbow", Z.x + 0.4, floor, Z.z, null, 2, 1, 1); this.room.dropInfo.get(pk).t = Date.now() + 30000; }
    for (const [pid, c] of this.c4) if (c.zid === Z.id) { c.zid = null; const pr = this.room.projs.get(pid); if (pr) { pr.y = floor+.12; pr.synced = false; } } // le C4 retombe au sol
    this.burns.delete(Z.id);
    this.room.clock.setTimeout(() => { this.room.state.zombies.delete(Z.id); this.zs.delete(Z.id); this.rewind.delete("z:" + Z.id); }, 300);
  }

  // =====================================================================
  //  Feu, étourdissements
  // =====================================================================
  ignite(id, dps, ms, by) { const Z = this.zs.get(id); if (!Z || Z.dead || Z.T.fire) return; const b = this.burns.get(id); this.burns.set(id, { until: Math.max(b?.until || 0, Date.now() + ms), dps: Math.max(dps, 10), by, acc: b?.acc || 0 }); Z.burnUntil = Date.now() + ms; }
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
  addLure(x, y, z, hp = 100, pk = "", kind="meat", owner="") {
    const id = "m" + (++this.lureSeq), m = new Meat(); Object.assign(m, { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), hp: 100, pk, kind });
    this.lures.set(id, { id, x, z, y, hp, max: hp, pk, s: m, kind, owner });
    if (kind === "balloon") { this.balloon = (this.balloon || 0) + 1; for (const Z of this.zs.values()) if (Z.tg?.kind === "p" && Math.hypot(Z.x - x, Z.z - z) < 14) Z.retarget = 0; return id; } // l'ourson est déjà affiché par l'objet posé
    this.S.meats.set(id, m);
    this.room.broadcast("dch:meat", { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) }); return id;
  }
  stepLures(dt, now=Date.now()) {
    for (const [id, L] of this.lures) {
      if (L.pk && !this.room.state.pickups.has(L.pk)) L.hp = 0; // ramassée par un joueur
      const pct = clamp(Math.ceil(L.hp / L.max * 100), 0, 100); if (L.s.hp !== pct) L.s.hp = pct;
      if(L.fuse && now>=L.fuse)L.hp=0;
      if (L.hp > 0) continue;
      if(L.kind==="meatBomb"){
        this.room.broadcast("dch:zboom",{x:L.x,y:L.y,z:L.z,r:6,k:"volatile"});
        for(const z of this.zs.values()){
          const r=Math.hypot(z.x-L.x,z.y-L.y,z.z-L.z);
          if(!z.dead && r<6 && (!this.district || this.district.sameFloor(L,z,2.5)))this.damage(L.owner,z.id,Math.round(360*(1-r/7)),"meatBomb",null,false,{zone:"tr"});
        }
      }
      if (L.pk && this.room.state.pickups.has(L.pk)) { this.room.state.pickups.delete(L.pk); this.room.dropInfo.delete(L.pk); }
      this.lures.delete(id); if (L.kind === "balloon") { this.balloon = Math.max(0, (this.balloon || 1) - 1); continue; } this.S.meats.delete(id);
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
      if (Z.dead || Z.st === ST.RISE || Z.under) continue;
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
      if (Z.dead || Z.under || (Z.st === ST.RISE && Z.y < -0.9)) continue;
      const dx = Z.x - p.x, dz = Z.z - p.z, d = Math.hypot(dx, dz), reach = ML.range + (Z.T.boss ? 0.9 : Z.T.r * 0.6) + 0.25;
      if (d > reach || Math.abs(Z.y - p.y) > 1.7) continue;
      if (d > 0.35 && (dx * fx + dz * fz) / d < cosA) continue;
      if (this.district && this.room.canReach && !this.room.canReach(p, Z)) continue; // une façade entre les deux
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
      const f = ML.pull ? (d > 1.4 ? -ML.pull : 0) : push; // sucre d'orge : il ramène au lieu de repousser
      this.damage(sid, Z.id, Math.round(ML.dmg * k), kind, { x: dx / l * f, y: 1.6, z: dz / l * f }, zone === "hd", { zone });
      if (ML.flour) this.room.flour("z:" + Z.id, ML.flour);
    });
    if (list.length >= 3) { p.score += 10 * (list.length - 2); this.checkBest(sid, p); } // petit bonus de balayage
    return true;
  }

  // =====================================================================
  //  Objectifs bonus entre les vagues : tenir une zone, forcer une caisse, abattre le zombie doré
  // =====================================================================
  startObjective(now, force) {
    const St = this.S, np = this.alivePlayers().length; if (this.ended || !np || St.phase !== "pause" || this.obj) return;
    const kinds = Object.keys(D.OBJ).filter(k=>k!=="gold" || !this.ultimate || this.ultimate.sprinter); let t = D.OBJ[force] ? force : null;
    while (!t) { const k = kinds[Math.floor(Math.random() * kinds.length)]; if (k !== this.lastObj || Math.random() < 0.15) t = k; }
    this.lastObj = t;
    const O = D.OBJ[t], g = Math.floor(Math.random() * 3), R = this.R, a = D.ARENA.gates[g] + (Math.random() - 0.5) * 0.35, dist = t === "gold" ? R + 4 : R * (0.5 + Math.random() * 0.14);
    const until = Math.max(now + 9000, St.until - 1200), ob = { t, g, x: Math.cos(a) * dist, z: Math.sin(a) * dist, r: O.r, need: O.need, prog: 0, until, scrap: D.objScrap(t, St.wave) };
    this.obj = ob; Object.assign(St, { ot: t, ox: +ob.x.toFixed(2), oz: +ob.z.toFixed(2), or: O.r, op: 0, ou: until });
    // l'escorte : des zombies arrivent par la brèche la plus proche (plus nombreux à plusieurs et au fil des vagues)
    const n = Math.min(10, 2 + Math.floor(St.wave * 0.7) + (np - 1) * 2), mix = this.ultimate ? Object.keys(this.ultimate).filter(k=>!D.ZT[D.ZI[k]].boss) : St.wave >= 3 && this.lvl !== 1 ? ["walker", "sprinter", "walker", "starved"] : ["walker", "walker", "starved"];
    for (let i = 0; mix.length && i < n; i++) this.room.clock.setTimeout(() => { if (this.obj === ob && !this.ended) this.spawn(mix[i % mix.length], Date.now(), { gate: g, obj: true, near: true }); }, 500 + i * 700);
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
      if (ob.t === "gold") { for (const [sid, p] of list) { this.giveScrap(sid, p, sid === by ? ob.scrap : Math.round(ob.scrap * 0.4)); p.score += sid === by ? 500 : 150; this.checkBest(sid, p); } out.by = this.room.state.players.get(by)?.name || ""; }
      else for (const [sid, p] of list) { this.giveScrap(sid, p, ob.scrap); p.score += 250; this.checkBest(sid, p); }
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
  nearBench(p) { const b = D.benchPos(this.R); return !p.dead && Math.abs(p.y||0)<2 && Math.hypot(p.x - b[0], p.z - b[1]) < 3.2; }
  refuse(client, text) { client.send("dch:no", { text }); }
  canShop(client) {
    const p = this.room.state.players.get(client.sessionId);
    if (!p || p.spec || this.ended) return null;
    if (!this.nearBench(p)) { this.refuse(client, "Approche-toi de l'établi."); return null; }
    return p;
  }
  pay(client, p, cost) { if (p.scrap < cost) { this.refuse(client, `Pas assez de ferraille (${cost} 🔩 nécessaires).`); return false; } p.scrap -= cost; return true; }
  /** Lâche une partie de sa ferraille au sol, pour un coéquipier. */
  dropScrap(client, m) {
    const R = this.room, sid = client.sessionId, p = R.state.players.get(sid); if (!p || p.dead || p.spec || this.ended) return;
    const n = Number(Array.isArray(m) ? m[0] : m), far = Array.isArray(m) ? Number(m[1]) : 0, now = Date.now();
    if (!Number.isInteger(n) || n < 1 || n > 65000) return;
    if (n > p.scrap) return this.refuse(client, "Tu n'as pas autant de ferraille.");
    if (now - (this.giveAt?.get(sid) || 0) < 250) return;
    let piles = 0; for (const [id, di] of R.dropInfo) if (di.by === sid && R.state.pickups.get(id)?.kind === "scrap") piles++;
    if (piles >= 6) return this.refuse(client, "Tu as déjà 6 tas de ferraille au sol.");
    (this.giveAt ||= new Map()).set(sid, now); p.scrap -= n;
    const at = R.dropSpot(p, far); R.drop("scrap", at[0], at[1], at[2], sid, 0, n, 1);
  }
  takeScrap(sid, p, id, pk) {
    const R = this.room, by = R.dropInfo.get(id)?.by; if (p.spec || this.ended) return;
    R.state.pickups.delete(id); R.dropInfo.delete(id); p.scrap += pk.ammo;
    R.broadcast("pickup", { sid, kind: "scrap", rar: 0, n: pk.ammo, x: pk.x, y: pk.y, z: pk.z });
    if (by && by !== sid) R.clientOf(by)?.send("dch:given", { n: pk.ammo, to: p.name });
  }
  /** Personne n'a ramassé le tas : il revient à celui qui l'a posé. */
  refundScrap(id, by) {
    const pk = this.room.state.pickups.get(id), p = this.room.state.players.get(by); if (!pk || !p) return;
    p.scrap += pk.ammo; this.room.clientOf(by)?.send("dch:given", { n: pk.ammo, back: 1 });
  }
  buy(client, id, slot) {
    const p = this.canShop(client); if (!p) return;
    const surprise=id==="surprise";
    let it=surprise?{lvl:1,price:D.SURPRISE,kind:"smg"}:D.SHOP.find(x=>x.id===id);if(!it)return;
    if(it.city && !this.district)return this.refuse(client,"Cet outil nécessite les façades de la ville.");
    if(surprise || it.kind!=="turret") it={...it,price:D.shopPrice(it.price,this.perk(client.sessionId,"shop"))};
    const max = this.benchMax();
    if (it.lvl > max) return this.refuse(client, max >= 4 ? "Disponible seulement en mode Infini." : "Disponible en Cauchemar et en Infini.");
    if (it.lvl > this.S.bench) return this.refuse(client, `Établi niveau ${it.lvl} requis.`);
    const sid = client.sessionId, full = !this.fits(sid, p, it.kind, it.n || 1), swap = full && Number.isInteger(slot) && slot >= 0 && slot < 5;
    if (full && !swap) { // plein : le joueur choisit l'objet qu'il remplace (rien n'est payé avant)
      if (p.scrap < it.price) return void this.pay(client, p, it.price);
      return client.send("dch:full", { id });
    }
    if(surprise){
      const choices=D.SHOP.filter(x=>x.lvl<=this.S.bench && x.lvl<=max && S.def(x.kind)?.mag && !S.def(x.kind).melee);
      if(!choices.length)return;
      it={...choices[Math.floor(Math.random()*choices.length)],price:D.SURPRISE};
    }
    if (!this.pay(client, p, it.price)) return;
    if (swap) this.swapItem(sid, p, slot, it.kind, it.rar || 0, it.n || 1); else this.giveItem(sid, p, it.kind, it.rar || 0, it.n || 1);
    client.send("dch:bought", { id, kind: it.kind });
  }
  /** Y a-t-il de la place (pile existante ou emplacement libre) ? */
  fits(sid, p, kind, n) {
    const st = S.def(kind).stack || 1; let room = 0;
    for (let i = 0; i < 5; i++) { const it = p.inv[i]; if (!it.k) room += st; else if (st > 1 && it.k === kind) room += st - it.n; }
    return room >= Math.min(n, st);
  }
  /** Achat avec l'inventaire plein : l'objet choisi tombe au sol, le nouveau prend exactement sa place. */
  swapItem(sid, p, slot, kind, rar, n) {
    const R = this.room, st = S.def(kind).stack || 1, old = p.inv[slot];
    if (p.sl === slot) R.stopHeal(sid); if (R.reloads.get(sid)?.slot === slot) R.reloads.delete(sid); // l’arme rechargée dans une autre case continue
    if (old.k) R.drop(old.k, p.x, p.y, p.z, sid, old.r, old.a, old.n);
    R.clearSlot(p, slot);
    if (st > 1) for (let i = 0; i < 5 && n > 0; i++) { const it = p.inv[i]; if (it.k !== kind || it.n >= st) continue; const add = Math.min(st - it.n, n); it.n += add; n -= add; }
    if (n > 0) R.setSlot(p, slot, kind, rar, null, Math.min(st, n), sid);
    R.refreshWeapon(sid);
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
    const max = this.benchMax(), next = this.S.bench + 1;
    if (next > max) return this.refuse(client, this.lvl ? `Établi au maximum (niveau ${max} ici ; jusqu'au niveau 5 en Infini).` : "Établi au maximum.");
    if (!this.pay(client, p, D.BENCH.cost[next])) return;
    this.S.bench = next; this.room.broadcast("dch:bench", { lvl: next, by: p.name });
  }
  wire(client,g){
    const p=this.canShop(client), b=this.S.bars.get(String(g));
    if(!p || !b || !b.hp || b.wire || !this.pay(client,p,180))return;
    b.wire=true; b.builder=client.sessionId;
  }
  barricade(client, g) {
    const p = this.canShop(client); if (!p) return; g = Number(g); if (!(g >= 0 && g < 3)) return;
    if (this.S.bench < D.BAR.lvl) return this.refuse(client, `Rambardes : établi niveau ${D.BAR.lvl} requis.`);
    const b = this.S.bars.get(String(g));
    if (b.hp > 0) { if (b.hp >= b.mhp && !b.fire) return this.refuse(client, "Cette rambarde est intacte."); if (!this.pay(client, p, this.barPrice(client.sessionId, D.BAR.repair))) return; b.hp = b.mhp; b.fire = false; this.room.broadcast("dch:bar", { g, by: p.name, repair: 1 }); return; }
    const built = [0, 1, 2].filter(i => this.barAlive(i)).length;
    if (built >= D.BAR.max) return this.refuse(client, "2 rambardes au maximum : il faut toujours laisser une brèche ouverte.");
    const R = this.R; for (const Z of this.zs.values()) { if (Z.dead) continue; const C = this.corridor(Z.x, Z.z); if (C && C.g === g && Math.abs(C.along - R) < 1.6) return this.refuse(client, "Des zombies bloquent la brèche !"); }
    if (!this.pay(client, p, this.barPrice(client.sessionId, D.BAR.cost))) return;
    b.mhp = Math.round((D.BAR.hp + 150 * (this.S.bench - D.BAR.lvl)) * (1 + .4*this.perk(client.sessionId,"architect") + 0.25 * this.perk(client.sessionId, "bars"))); b.hp = b.mhp; b.fire = false;
    this.room.broadcast("dch:bar", { g, by: p.name });
    this.room.notifyNews(client, progression.record(this.room.accs.get(client.sessionId), "zbar", {}));
  }
  expand(client) {
    const p = this.canShop(client); if (!p) return;
    if (this.lvl) return this.refuse(client, "Agrandir le cercle : mode Infini seulement.");
    if(this.district)return;
    const E = D.EXPAND[this.S.arena]; if (!E) return this.refuse(client, "Le cercle est déjà au maximum.");
    if (this.S.bench < E.lvl) return this.refuse(client, `Établi niveau ${E.lvl} requis.`);
    if (!this.pay(client, p, E.cost)) return;
    this.S.arena++; const R = this.R;
    for (const Z of this.zs.values()) if (!Z.dead && Z.side === "out" && Math.hypot(Z.x, Z.z) < R + 1.5) { const k = (R + 2.5) / Math.max(0.1, Math.hypot(Z.x, Z.z)); Z.x *= k; Z.z *= k; }
    this.room.broadcast("dch:arena", { r: R, by: p.name });
  }

  // =====================================================================
  //  Atouts entre les vagues : 3 cartes au hasard (4 avec l'Œil du stratège), on en garde une
  // =====================================================================
  offerFor(sid) {
    const have = this.perks.get(sid) || {}, n = 3 + (this.metaOf(sid, "perk") ? 1 : 0), w = x => [5, 3, 2][x.rar] ?? 3;
    const pool = D.PERKS.filter(x => (have[x.id] || 0) < x.max), ids = [];
    while (ids.length < n && pool.length) {
      let t = Math.random() * pool.reduce((a, x) => a + w(x), 0), i = 0;
      for (; i < pool.length - 1; i++) if ((t -= w(pool[i])) < 0) break;
      ids.push(pool.splice(i, 1)[0].id);
    }
    if (!ids.length) { this.offers.delete(sid); return null; }
    const offer = { ids, wave: this.S.wave, reroll: !!this.metaOf(sid, "reroll") && !this.rerolled.has(sid) };
    this.offers.set(sid, offer); this.room.clientOf(sid)?.send("dch:perks", offer);
    return offer;
  }
  offerPerks() { if (this.ended) return; this.rerolled.clear(); for (const [sid] of this.players()) this.offerFor(sid); }
  rerollPerks(sid) { const o = this.offers.get(sid); if (!o || !o.reroll) return; this.rerolled.add(sid); this.offerFor(sid); }
  /** Choix d'un atout (id null ou inconnu : tiré parmi ceux proposés). */
  pickPerk(sid, id) {
    const offer = this.offers.get(sid); if (!offer) return;
    if (!offer.ids.includes(id)) id = offer.ids[Math.floor(Math.random() * offer.ids.length)];
    this.offers.delete(sid);
    const have = this.perks.get(sid) || {}; have[id] = (have[id] || 0) + 1; this.perks.set(sid, have);
    const p = this.room.state.players.get(sid), c = this.room.clientOf(sid);
    if (id === "vigor" && p) { this.room.applyMaxHp(sid, false); if (!p.dead) p.hp = Math.min(p.mhp, p.hp + 15); }
    c?.send("dch:perk", { id, perks: have });
    if (p) this.room.broadcast("dch:perkall", { name: p.name, id }, { except: c });
  }

  // =====================================================================
  //  Tourelles (objet acheté à l'établi, posé dans le cercle) : tirent seules sur la horde
  // =====================================================================
  turretAmmo(sid) { return Math.round(D.TURRET.ammo * (1 + 0.25 * this.metaOf(sid, "turret"))); }
  /** Pose d'une tourelle : renvoie un message d'erreur, ou null. */
  placeTurret(sid, x, z, ry, y = 0) {
    if (!this.district) y = 0;
    const R = this.R, list = [...this.room.state.deploys.values()].filter(d => d.kind === "turret");
    if (list.filter(d => d.owner === sid).length >= D.TURRET.perPlayer) return "Une tourelle par joueur : la tienne est déjà posée.";
    if (list.length >= D.TURRET.max) return `${D.TURRET.max} tourelles au maximum dans le cercle.`;
    if (!this.district && Math.hypot(x, z) > R - 0.9) return "Pose la tourelle dans le cercle, loin du mur.";
    const [bx, bz] = D.benchPos(R); if (Math.abs(y)<2 && Math.hypot(x - bx, z - bz) < 2) return "Trop près de l'établi.";
    if (list.some(d => Math.hypot(d.x - x, (d.y||0)-y, d.z - z) < 1.4)) return "Trop près d'une autre tourelle.";
    const ammo = this.turretAmmo(sid);
    return this.room.addDeploy("turret", sid, x, y, z, ry, { hp: 1, ammo, mammo: ammo });
  }
  stepTurrets(now) {
    if (this.S.phase === "won" || this.S.phase === "lost") return;
    const T = D.TURRET, R2 = T.range * T.range; (this.tur ||= new Map());
    for (const [id, d] of this.room.state.deploys) {
      if (d.kind !== "turret") continue;
      let st = this.tur.get(id); if (!st) this.tur.set(id, st = { next: 0, tgt: null });
      if (d.ammo <= 0 || now < st.next) continue;
      // cible : la même tant qu'elle est à portée, sinon le zombie visible le plus proche
      let Z = st.tgt && this.zs.get(st.tgt);
      if (!Z || Z.dead || Z.under || Z.st === ST.RISE || (this.district && !this.district.sameFloor(d,Z)) || (Z.x - d.x) ** 2 + (Z.z - d.z) ** 2 > R2) {
        Z = null; let bd = R2;
        for (const O of this.zs.values()) { if (O.dead || O.under || O.st === ST.RISE || O.held || (this.district && !this.district.sameFloor(d,O))) continue; const dd = (O.x - d.x) ** 2 + (O.z - d.z) ** 2; if (dd < bd) { bd = dd; Z = O; } }
        st.tgt = Z ? Z.id : null;
      }
      if (!Z) { st.next = now + 250; continue; }
      st.next = now + T.cd; d.ammo--;
      const dx = Z.x - d.x, dz = Z.z - d.z, l = Math.hypot(dx, dz) || 1; d.ry = +Math.atan2(dx, dz).toFixed(2);
      const head = Math.random() < 0.12;
      this.damage(d.owner, Z.id, Math.round(T.dmg * (head ? 1.8 : 1)), "turret", { x: dx / l * 0.8, y: 0.2, z: dz / l * 0.8 }, head, { zone: head ? "hd" : "tr" });
      this.room.broadcast("dch:tshot", { i: id, z: Z.id, h: head ? 1 : 0 });
      if (d.ammo === 0) this.room.clientOf(d.owner)?.send("notice", { text: "🔧 Ta tourelle est à court de munitions : recharge-la à l'établi.", color: "#ffb84a" });
    }
    if (this.tur.size > this.room.state.deploys.size + 4) for (const id of this.tur.keys()) if (!this.room.state.deploys.has(id)) this.tur.delete(id);
  }
  refillTurrets(client) {
    const p = this.canShop(client); if (!p) return;
    const mine = [...this.room.state.deploys.values()].filter(d => d.kind === "turret" && d.owner === client.sessionId);
    if (!mine.length) return this.refuse(client, "Tu n'as pas de tourelle posée.");
    const need = mine.filter(d => d.ammo < d.mammo); if (!need.length) return this.refuse(client, "Ta tourelle est déjà pleine.");
    if (!this.pay(client, p, D.TURRET.refill * need.length)) return;
    for (const d of need) d.ammo = d.mammo;
    client.send("dch:refilled", {});
  }
}

module.exports = { Horde, Zombie, DchState, ST, LB, ZONE };
