// Playground : carte libre, sans objectif. Accès public ou privé (géré par le salon).
// Inventaire de 5 emplacements, armes avec rareté et mods personnels, projectiles, étourdissements.
// Le serveur fait autorité sur les dégâts, avec compensation de latence (on rembobine les cibles).
const { Room } = require("colyseus");
const { Schema, MapSchema, ArraySchema, defineTypes } = require("@colyseus/schema");
const accounts = require("../accounts");
const registry = require("../registry");
const maps = require("../maps");
const progression = require("../progression");
const S = require("../../shared/stats");
const C = require("../combat");

class Item extends Schema {
  constructor() { super(); this.k = ""; this.r = 0; this.a = 0; this.n = 0; }
}
defineTypes(Item, { k: "string", r: "uint8", a: "uint16", n: "uint8" });

class PlayerState extends Schema {
  constructor() {
    super();
    this.id = ""; this.name = ""; this.skin = "default"; this.bag = "none"; this.coat = "none";
    this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.pitch = 0; this.lean = 0; this.team = -1; this.spec = false;
    this.anim = "idle"; this.emote = ""; this.emoteSeq = 0; this.punchSeq = 0;
    this.hp = 100; this.sh = 0; this.ar = 0; this.dead = false; this.ts = 0; this.jet = 0;
    this.inv = new ArraySchema(new Item(), new Item(), new Item(), new Item(), new Item());
    this.sl = -1; this.weapon = "fists"; this.wr = 0; this.wmods = "";
    this.healing = ""; this.down = false; this.stunned = false; this.burning = false; this.firing = false; this.glint = false;
    // tableau des scores
    this.kills = 0; this.deaths = 0; this.dmgDealt = 0; this.dmgTaken = 0; this.streak = 0; this.bestStreak = 0;
    this.headshots = 0; this.shots = 0; this.hits = 0; this.healsUsed = 0;
    this.loading = true; // encore sur l'écran de chargement : invisible et intouchable (PC lents)
  }
}
defineTypes(PlayerState, {
  id: "string", name: "string", skin: "string", bag: "string", coat: "string",
  x: "float32", y: "float32", z: "float32", ry: "float32", pitch: "float32", lean: "int8", team: "int8", spec: "boolean",
  anim: "string", emote: "string", emoteSeq: "uint16", punchSeq: "uint16",
  hp: "uint8", sh: "uint8", ar: "uint8", dead: "boolean", ts: "uint32", jet: "uint16",
  inv: [Item], sl: "int8", weapon: "string", wr: "uint8", wmods: "string",
  healing: "string", down: "boolean", stunned: "boolean", burning: "boolean", firing: "boolean", glint: "boolean",
  kills: "uint16", deaths: "uint16", dmgDealt: "uint32", dmgTaken: "uint32", streak: "uint16", bestStreak: "uint16",
  headshots: "uint16", shots: "uint32", hits: "uint32", healsUsed: "uint16", loading: "boolean",
});

class Pickup extends Schema {
  constructor(kind, x, y, z, rar = 0, ammo = 0, n = 1) { super(); this.kind = kind; this.x = x; this.y = y; this.z = z; this.rar = rar; this.ammo = ammo; this.n = n; }
}
defineTypes(Pickup, { kind: "string", x: "float32", y: "float32", z: "float32", rar: "uint8", ammo: "uint16", n: "uint8" });

class Proj extends Schema {
  constructor(kind, x, y, z) { super(); this.kind = kind; this.x = x; this.y = y; this.z = z; this.vx = 0; this.vy = 0; this.vz = 0; }
}
defineTypes(Proj, { kind: "string", x: "float32", y: "float32", z: "float32", vx: "float32", vy: "float32", vz: "float32" });

class PlaygroundState extends Schema {
  constructor() { super(); this.players = new MapSchema(); this.pickups = new MapSchema(); this.projs = new MapSchema(); this.npcs = new MapSchema(); this.map = "conteneur"; this.variant = ""; this.mode = "playground"; this.phase = "live"; this.round = 0; this.scoreA = 0; this.scoreB = 0; this.toWin = 0; this.bounds = 0; this.phaseEnd = 0; this.loseInv = true; this.startPistol = true; }
}
/** Passant (PNJ) : marche sur les trottoirs, peut être tué, réapparaît. */
class Npc extends Schema { constructor() { super(); this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.hp = 100; this.dead = false; this.skin = "default"; this.anim = "walk"; } }
defineTypes(Npc, { x: "float32", y: "float32", z: "float32", ry: "float32", hp: "uint8", dead: "boolean", skin: "string", anim: "string" });
defineTypes(PlaygroundState, { players: { map: PlayerState }, pickups: { map: Pickup }, projs: { map: Proj }, npcs: { map: Npc }, map: "string", variant: "string", mode: "string", phase: "string", round: "uint8", scoreA: "uint8", scoreB: "uint8", toWin: "uint8", bounds: "float32", phaseEnd: "float64", loseInv: "boolean", startPistol: "boolean" });
const NPC_SKINS = ["default", "recrue", "urban", "desert", "mecano", "cowboy", "soldat", "chef", "infirmier", "arctic", "clown", "pirate", "mannequin", "astronaute", "nounours"];

const ANIMS = new Set(["idle", "walk", "run", "sprint", "jump", "fall", "climb", "ladder", "aim", "emote", "crouch", "crouchwalk", "slide", "heal", "healcrouch", "prone", "pronemove"]);
const EMOTES = new Set(["wave", "dance", "salute", "clap", "shrug", "victory", "disco", "robot", "windmill", "pushups", "meditate", "guitar", "spin", "facepalm", "bow", "flex", "mdr", "takel", "pullups", "sit", "moonwalk", "dj", "chicken", "zombie", "boxe", "selfie", "shootingstars", "fukjerk"]);
const BLAST_BARREL = { r: 7, dmg: 110 };
const PROP_RESTORE = 25000;
const SPAWNABLE = Object.keys(S.W).filter(k => S.W[k].spawn > 0);
const TICK = 33;
const JETPACK_CD = 12000;
const GRENADES = new Set(["grenade", "smoke", "shock"]);
let projSeq = 0;

class PlaygroundRoom extends Room {
  maxClients = 16;

  onCreate(options = {}) {
    this.setState(new PlaygroundState());
    // 33 ms : mesuré, avec 50 ms un quart des positions envoyées (20/s) étaient écrasées avant d'être transmises
    this.setPatchRate(Number(process.env.PATCH_MS) || 33);
    this.M = maps.get(options.map);
    this.state.map = this.M.id;
    this.state.variant = ["snow", "night", "storm"].includes(options.variant) ? options.variant : "";
    // modes compétitifs : équipes fixées par le salon, manches, Desert Eagle de départ, zone réduite en 1v1
    const MODES = { "1v1": 2, "2v2": 4, "1v2": 3 };
    if (MODES[options.mode]) {
      this.state.mode = options.mode; this.state.phase = "waiting";
      const rounds = [3, 5, 7, 9].includes(+options.rounds) ? +options.rounds : 5; this.state.toWin = Math.ceil(rounds / 2);
      this.teams = new Map(Object.entries(options.teams || {}).map(([id, t]) => [id, t ? 1 : 0]));
      this.specIds = new Set(Array.isArray(options.spectators) ? options.spectators : []);
      this.expected = MODES[options.mode];
      if (options.mode === "1v1") this.state.bounds = Math.max(22, Math.round(this.M.half * 0.55));
      this.state.startPistol = false;
    }
    this.state.loseInv = options.loseInv !== false;
    this.state.startPistol = options.startPistol !== false;
    const enabled = Array.isArray(options.weapons) ? options.weapons.filter(k => SPAWNABLE.includes(k)) : SPAWNABLE;
    this.enabled = enabled.length ? enabled : ["bandage"];
    this.isPublic = options.privacy === "public";
    this.allowed = new Set(); this.owner = null;
    this.setPrivate(true);
    this.accs = new Map(); this.prefs = new Map(); this.last = new Map(); this.reloads = new Map(); this.healStart = new Map();
    this.history = new Map(); this.rtt = new Map(); this.dropInfo = new Map(); this.stuns = new Map(); this.burns = new Map(); this.charges = new Map();
    this.projs = new Map();
    registry.rooms.set(this.roomId, this);

    this.props = new Map();
    for (const c of this.M.data.crates || []) this.props.set(c.id, { type: "crate", x: c.x, y: c.lvl * 1.1, z: c.z, h: 1.1, alive: true, lvl: c.lvl });
    for (const b of this.M.data.barriers || []) this.props.set(b.id, { type: "barrier", x: b.x, y: 0, z: b.z, h: 0.9, alive: true, lvl: 0 });
    for (const g of this.M.data.barrels || []) this.props.set(g.id, { type: "barrel", x: g.x, y: 0, z: g.z, h: 0.95, alive: true, lvl: 0 });
    this.alive = id => this.props.get(id)?.alive !== false;
    for (let i = 0; i < this.M.pickupCount; i++) this.spawnPickup();
    this.npcs = new Map(); this.npcSeq = 0;
    if ((this.M.data.npcRoutes || []).length) for (let i = 0; i < 12; i++) this.spawnNpc();

    // mesure de charge : durée des ticks et retard de la boucle (visible dans /stats)
    this.perf = { n: 0, sum: 0, max: 0, lagMax: 0, last: Date.now() };
    this.setSimulationInterval(() => {
      const t0 = performance.now(), now = Date.now(), lag = now - this.perf.last - TICK; this.perf.last = now;
      this.tick();
      const ms = performance.now() - t0, P = this.perf; P.n++; P.sum += ms; P.max = Math.max(P.max, ms); P.lagMax = Math.max(P.lagMax, lag);
    }, TICK);
    // avancement des quêtes en direct (quête épinglée, menu Quêtes) : statistiques renvoyées dès qu'elles changent (2 fois par seconde au plus)
    this.clock.setInterval(() => { for (const c of this.clients) { const acc = this.accs.get(c.sessionId); if (!acc) continue;
      const sig = JSON.stringify(acc.stats || {}).length + "|" + JSON.stringify(acc.stats || {}).slice(-64) + "|" + (acc.coins || 0) + "|" + (acc.quests || []).length;
      if (c.userData?.progSig === sig) continue; (c.userData ||= {}).progSig = sig;
      c.send("prog", { stats: acc.stats, coins: acc.coins || 0, quests: acc.quests, contracts: require("../shop").contractView(acc) }); } }, 500);
    // copie de sauvegarde régulière chez chaque joueur (statistiques, quêtes, déblocages)
    this.clock.setInterval(() => { for (const c of this.clients) { const acc = this.accs.get(c.sessionId); if (acc) c.send("backup", accounts.backupOf(acc)); } }, 30000);

    this.onMessage("ping", (client, t) => client.send("pong", t));
    this.onMessage("rtt", (client, m) => {
      const v = Number(typeof m === "object" && m ? m.ping : m); if (v >= 0 && v < 2000) this.rtt.set(client.sessionId, v);
      const w = Number(m && m.view); if (w >= 60 && w <= 400) (this.view ??= new Map()).set(client.sessionId, w);
    });
    this.onMessage("state", (client, m) => this.onState(client, Array.isArray(m) ? { ts: m[0], x: m[1], y: m[2], z: m[3], ry: m[4], pitch: m[5], anim: m[6], lean: m[7] } : m || {}));
    this.onMessage("emote", (client, name) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead || !EMOTES.has(name) || !progression.canEmote(this.accs.get(client.sessionId), name)) return;
      p.emote = name; p.emoteSeq = (p.emoteSeq + 1) % 65535;
      this.notifyNews(client, progression.record(this.accs.get(client.sessionId), "emote"));
    });
    // ---- inventaire ----
    this.onMessage("inv:sel", (client, slot) => this.select(client.sessionId, Number(slot)));
    this.onMessage("inv:move", (client, m = []) => this.moveItem(client.sessionId, Number(m[0]), Number(m[1])));
    this.onMessage("inv:drop", (client, slot) => this.dropSlot(client.sessionId, Number(slot)));
    this.onMessage("inv:prefs", (client, prefs) => { if (prefs && typeof prefs === "object") this.prefs.set(client.sessionId, prefs); });
    this.onMessage("pickup", (client, id) => this.manualPickup(client, String(id)));
    // ---- tests en local uniquement (jamais sur le serveur en ligne) ----
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:give", (client, m = {}) => {
      const p = this.state.players.get(client.sessionId), i = Math.max(0, Math.min(4, Number(m.slot) || 0));
      if (!p || !S.def(m.kind)) return;
      this.setSlot(p, i, m.kind, Math.max(0, Math.min(S.R.length - 1, m.rar | 0)), null, m.n || 1, client.sessionId); p.sl = i; this.refreshWeapon(client.sessionId);
    });
    // ---- armes ----
    this.onMessage("reload", client => this.startReload(client.sessionId));
    this.onMessage("charge", client => this.charges.set(client.sessionId, Date.now()));
    this.onMessage("fire", (client, m) => { if (!this.state.players.get(client.sessionId)?.loading) this.onFire(client, m || {}); });
    // fin de l'écran de chargement : le joueur devient visible et touchable
    this.onMessage("loaded", client => { const p = this.state.players.get(client.sessionId); if (p) p.loading = false; });
    this.onMessage("flame", (client, m) => this.onFlame(client, m || {}));
    this.onMessage("melee", client => this.onMelee(client));
    this.onMessage("throw", (client, m) => this.onThrow(client, m || {}));
    // ---- soins (objet de l'emplacement actif) ----
    this.onMessage("heal:start", client => {
      const sid = client.sessionId, p = this.state.players.get(sid), it = p && p.inv[p.sl];
      if (!p || p.dead || !it || !S.def(it.k)?.heal || it.n <= 0 || !S.healUseful(S.def(it.k).heal, p.hp, p.sh, p.ar)) return;
      p.healing = it.k; this.healStart.set(sid, { t: Date.now(), x: p.x, z: p.z, slot: p.sl, kind: it.k });
    });
    this.onMessage("heal:cancel", client => this.stopHeal(client.sessionId));
    // réapparaître à la demande (menu Échap) : compte comme une mort sans tueur
    this.onMessage("respawn:me", client => {
      const p = this.state.players.get(client.sessionId); if (!p || p.dead || p.spec) return;
      if (this.state.mode !== "playground" && this.state.phase !== "live") return;
      const now = Date.now(); if (now - (this.lastSelfRespawn?.get(client.sessionId) || 0) < 5000) return;
      (this.lastSelfRespawn ??= new Map()).set(client.sessionId, now);
      p.sh = 0; p.ar = 0; this.damage(client.sessionId, client.sessionId, 9999, "respawn", null, false);
    });
    // jetpack (touche dédiée) : 12 s de recharge, vérifiée ici ; les autres le voient grâce à jet (compteur)
    this.onMessage("jetpack", client => {
      const p = this.state.players.get(client.sessionId); if (!p || p.dead || p.down || p.stunned) return;
      const now = Date.now(), last = (this.jets ??= new Map()).get(client.sessionId) || 0;
      if (now - last < JETPACK_CD - 300) return client.send("jetpack:no", JETPACK_CD - (now - last));
      this.jets.set(client.sessionId, now); this.stopHeal(client.sessionId);
      p.jet = (p.jet + 1) % 65535; this.notifyNews(client, progression.record(this.accs.get(client.sessionId), "jetpack"));
      this.history.get(client.sessionId)?.push({ t: now, x: p.x, y: p.y, z: p.z, anim: "fall", down: false }); // grand saut autorisé
    });
    this.onMessage("heal:finish", client => {
      const sid = client.sessionId, p = this.state.players.get(sid), h = this.healStart.get(sid);
      if (!p || !p.healing || !h || p.dead) return;
      const H = S.def(h.kind).heal, it = p.inv[h.slot];
      if (Date.now() - h.t < H.time * 1000 - 200 || (!H.mobile && Math.hypot(p.x - h.x, p.z - h.z) > 0.5) || it.k !== h.kind) return this.stopHeal(sid);
      const g = S.healGain(H, p.hp, p.sh, p.ar); p.hp += g.hp; p.sh += g.sh; p.ar += g.ar || 0;
      if (H.boost) client.send("boost", H.boost);
      it.n--; if (it.n <= 0) this.clearSlot(p, h.slot);
      p.healsUsed++; this.stopHeal(sid); this.refreshWeapon(sid);
      this.broadcast("healed", { sid, kind: h.kind });
      this.notifyNews(client, progression.record(this.accs.get(sid), "heal", { kind: h.kind, shield: g.sh }));
    });
  }

  // =====================================================================
  //  Inventaire
  // =====================================================================
  statsFor(sid, kind, rar) {
    const acc = this.accs.get(sid);
    return S.stats(kind, rar, acc ? S.activeMods(kind, acc.mods, acc.unlocked && acc.unlocked.mods) : []);
  }
  magOf(sid, kind, rar) { const s = this.statsFor(sid, kind, rar); return s && s.mag ? s.mag : 0; }
  clearSlot(p, i) { const it = p.inv[i]; it.k = ""; it.r = 0; it.a = 0; it.n = 0; }
  setSlot(p, i, kind, rar, ammo, n, sid) {
    const it = p.inv[i]; it.k = kind; it.r = rar; it.n = n || 1;
    const mag = this.magOf(sid, kind, rar); it.a = ammo == null ? mag : Math.min(ammo, mag || ammo);
  }
  /** Où ranger un objet : pile existante, emplacement préféré (réglages, quitte à déplacer l'objet qui l'occupe),
   *  puis un emplacement libre non réservé, puis n'importe quel emplacement libre. null = inventaire plein. */
  placeFor(p, sid, kind) {
    const D = S.def(kind), stack = D.stack || 1;
    if (stack > 1) for (let i = 0; i < 5; i++) if (p.inv[i].k === kind && p.inv[i].n < stack) return { i, stack: true };
    const prefs = this.prefs.get(sid) || {}, pref = Number.isInteger(+prefs[D.cat]) && prefs[D.cat] !== null ? +prefs[D.cat] : -1;
    const reserved = new Set(Object.entries(prefs).filter(([c, s]) => c !== D.cat && Number.isInteger(+s) && +s >= 0).map(([, s]) => +s));
    const freeSlot = (avoid) => { for (let i = 0; i < 5; i++) if (!p.inv[i].k && i !== avoid && !reserved.has(i)) return i; for (let i = 0; i < 5; i++) if (!p.inv[i].k && i !== avoid) return i; return -1; };
    if (pref >= 0 && pref < 5) {
      if (!p.inv[pref].k) return { i: pref };
      const occ = S.def(p.inv[pref].k);
      if (occ && occ.cat !== D.cat) { const f = freeSlot(pref); if (f >= 0) { this.moveItem(sid, pref, f); return { i: pref }; } } // l'intrus va ailleurs
    }
    const f = freeSlot(-1);
    return f >= 0 ? { i: f } : null;
  }
  giveStartKit(p, sid) {
    for (let i = 0; i < 5; i++) this.clearSlot(p, i);
    p.sl = -1;
    if (this.state.mode !== "playground") { if (!p.spec) { this.setSlot(p, 0, "deagle", 0, null, 1, sid); p.sl = 0; } }
    else if (this.state.startPistol) { this.setSlot(p, 0, "pistol", 0, null, 1, sid); p.sl = 0; }
    this.refreshWeapon(sid);
  }
  refreshWeapon(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const it = p.sl >= 0 ? p.inv[p.sl] : null;
    if (!it || !it.k) { p.weapon = "fists"; p.wr = 0; p.wmods = ""; return; }
    const acc = this.accs.get(sid);
    p.weapon = it.k; p.wr = it.r;
    p.wmods = acc ? S.activeMods(it.k, acc.mods, acc.unlocked && acc.unlocked.mods).join(",") : "";
  }
  select(sid, slot) {
    const p = this.state.players.get(sid); if (!p || p.dead) return;
    if (!(slot >= -1 && slot < 5)) return;
    p.sl = slot; this.reloads.delete(sid); this.charges.delete(sid); this.stopHeal(sid); this.refreshWeapon(sid);
  }
  moveItem(sid, a, b) {
    const p = this.state.players.get(sid); if (!p || !(a >= 0 && a < 5 && b >= 0 && b < 5) || a === b) return;
    const A = p.inv[a], B = p.inv[b], t = { k: A.k, r: A.r, a: A.a, n: A.n };
    A.k = B.k; A.r = B.r; A.a = B.a; A.n = B.n; B.k = t.k; B.r = t.r; B.a = t.a; B.n = t.n;
    if (p.sl === a) p.sl = b; else if (p.sl === b) p.sl = a;
    this.reloads.delete(sid); this.refreshWeapon(sid);
  }
  dropSlot(sid, slot) {
    const p = this.state.players.get(sid); if (!p || p.dead || !(slot >= 0 && slot < 5) || !p.inv[slot].k) return;
    const it = p.inv[slot], fx = Math.sin(p.ry), fz = Math.cos(p.ry);
    this.drop(it.k, p.x + fx * 0.9, p.y, p.z + fz * 0.9, sid, it.r, it.a, it.n);
    this.clearSlot(p, slot); if (p.sl === slot) this.reloads.delete(sid);
    this.refreshWeapon(sid);
  }

  // =====================================================================
  //  Objets au sol
  // =====================================================================
  spawnPickup() {
    const pool = this.enabled.map(k => ({ k, w: S.W[k].spawn })).filter(x => x.w > 0);
    let t = Math.random() * pool.reduce((a, x) => a + x.w, 0), kind = pool[0].k;
    for (const x of pool) { if ((t -= x.w) < 0) { kind = x.k; break; } }
    const used = new Set([...this.state.pickups.values()].map(p => `${p.x},${p.z}`));
    const free = this.M.spots.filter(s => !used.has(`${s[0]},${s[2]}`));
    const s = free[Math.floor(Math.random() * free.length)]; if (!s) return;
    const D = S.def(kind), rar = S.rollRarity(kind);
    const n = (D.stack || 1) > 1 ? Math.min(D.stack, 1 + Math.floor(Math.random() * (D.cat === "heal" ? 3 : 2))) : 1;
    this.state.pickups.set("p" + Math.random().toString(36).slice(2, 9), new Pickup(kind, s[0], s[1], s[2], rar, D.mag ? 65535 : 0, n));
  }
  drop(kind, x, y, z, bySid, rar = 0, ammo = 0, n = 1) {
    const id = "d" + Math.random().toString(36).slice(2, 9);
    this.state.pickups.set(id, new Pickup(kind, x, y, z, rar, ammo, n || 1));
    this.dropInfo.set(id, { by: bySid, t: Date.now() });
    return id;
  }
  takePickup(sid, id, pk, slot, stack) {
    const p = this.state.players.get(sid);
    if (stack) { const it = p.inv[slot], room = (S.def(pk.kind).stack || 1) - it.n, take = Math.min(room, pk.n); it.n += take; pk.n -= take; if (pk.n > 0) return; }
    else this.setSlot(p, slot, pk.kind, pk.rar, pk.ammo === 65535 ? null : pk.ammo, pk.n, sid);
    this.state.pickups.delete(id); this.dropInfo.delete(id);
    if (id.startsWith("p")) this.clock.setTimeout(() => this.spawnPickup(), 11000 + Math.random() * 7000);
    if (p.sl < 0 || !p.inv[p.sl].k) p.sl = slot;
    this.refreshWeapon(sid);
    this.broadcast("pickup", { sid, kind: pk.kind, rar: pk.rar, x: pk.x, y: pk.y, z: pk.z });
  }
  /** Ramassage automatique : soins et grenades s'empilent ; une arme seulement si on n'a pas déjà la même et qu'il reste une place. */
  autoPickup(sid, p) {
    const now = Date.now();
    for (const [id, pk] of [...this.state.pickups.entries()]) {
      if (!this.state.pickups.has(id)) continue;
      if (Math.hypot(pk.x - p.x, pk.z - p.z) > 1.3 || Math.abs(pk.y - p.y) > 1.0) continue;
      const di = this.dropInfo.get(id); if (di && di.by === sid && now - di.t < 2500) continue;
      const D = S.def(pk.kind); if (!D) continue;
      const pl = this.placeFor(p, sid, pk.kind); if (!pl) continue;
      if (!pl.stack && !D.heal && D.cat !== "throw" && [...p.inv].some(it => it.k === pk.kind)) continue;
      this.takePickup(sid, id, pk, pl.i, pl.stack);
      break;
    }
  }
  /** Ramassage avec la touche Interagir : si l'inventaire est plein, l'objet remplace celui de l'emplacement actif. */
  manualPickup(client, id) {
    const sid = client.sessionId, p = this.state.players.get(sid), pk = this.state.pickups.get(id);
    if (!p || p.dead || !pk) return;
    if (Math.hypot(pk.x - p.x, pk.z - p.z) > 1.9 || Math.abs(pk.y - p.y) > 1.0) return;
    const pl = this.placeFor(p, sid, pk.kind);
    if (pl) return this.takePickup(sid, id, pk, pl.i, pl.stack);
    const prefs = this.prefs.get(sid) || {}, pref = prefs[S.def(pk.kind).cat];
    const slot = p.sl >= 0 ? p.sl : Number.isInteger(pref) && pref >= 0 ? pref : 0;
    const old = p.inv[slot];
    if (old.k) this.drop(old.k, pk.x, pk.y, pk.z, sid, old.r, old.a, old.n);
    this.clearSlot(p, slot); p.sl = slot; this.reloads.delete(sid);
    this.takePickup(sid, id, pk, slot, false);
  }

  // =====================================================================
  //  Déplacements, présence
  // =====================================================================
  onState(client, m) {
    const sid = client.sessionId, p = this.state.players.get(sid);
    if (!p || p.dead || p.spec) return;
    if (this.state.phase === "countdown") { p.ry = Number(m.ry) || p.ry; return; } // compte à rebours : on ne bouge pas
    const x = Number(m.x), y = Number(m.y), z = Number(m.z);
    if (![x, y, z].every(Number.isFinite)) return;
    if (Math.hypot(x - p.x, z - p.z) > 20) return client.send("correct", { x: p.x, y: p.y, z: p.z });
    if ((p.stunned || p.down) && Math.hypot(x - p.x, z - p.z) > 1.5) return client.send("correct", { x: p.x, y: p.y, z: p.z }); // étourdi / à terre : ne peut pas se déplacer
    const H = this.state.bounds || this.M.half;
    p.x = Math.max(-H, Math.min(H, x)); p.y = Math.max(-6, Math.min(40, y)); p.z = Math.max(-H, Math.min(H, z));
    p.ry = Number(m.ry) || 0; p.lean = Math.max(-10, Math.min(10, Math.round((Number(m.lean) || 0) * 10))); p.pitch = Math.max(-1.6, Math.min(1.6, Number(m.pitch) || 0));
    if (ANIMS.has(m.anim) && m.anim !== p.anim) {
      const acc = this.accs.get(sid);
      if (m.anim === "slide") this.notifyNews(client, progression.record(acc, "slide"));
      if (m.anim === "climb" || m.anim === "ladder") this.notifyNews(client, progression.record(acc, "climb"));
      p.anim = m.anim;
    }
    const ts = Number(m.ts); if (Number.isFinite(ts)) p.ts = ts >>> 0;
    // lueur de lunette : sniper en visée, sauf cache-flamme
    if (p.anim === "aim" && S.def(p.weapon)?.cat === "sniper") p.glint = !this.statsFor(sid, p.weapon, p.wr).noGlint; else p.glint = false;
    let h = this.history.get(sid); if (!h) this.history.set(sid, h = []);
    h.push({ t: Date.now(), ts: p.ts, x: p.x, y: p.y, z: p.z, anim: p.anim, down: p.down, lean: p.lean / 10, ry: p.ry }); if (h.length > 40) h.shift();
    const hs = this.healStart.get(sid);
    if (p.healing && hs && !S.def(hs.kind)?.heal?.mobile && Math.hypot(p.x - hs.x, p.z - hs.z) > 0.5) this.stopHeal(sid);
    this.autoPickup(sid, p);
  }

  // demi-ping + délai d'interpolation, plafonné : un très mauvais ping n'avantage pas ses tirs au détriment des autres
  rewindFor(sid) { return Math.min(280, (this.rtt.get(sid) || 80) / 2 + (this.view?.get(sid) || 110)); }
  posAt(sid, ago) {
    const p = this.state.players.get(sid), h = this.history.get(sid);
    if (!h || !h.length) return p;
    const t = Date.now() - ago;
    for (let i = h.length - 1; i > 0; i--) {
      if (h[i - 1].t <= t) {
        const a = h[i - 1], b = h[i], k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 1;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, anim: b.anim, down: p.down, lean: b.lean, ry: b.ry };
      }
    }
    return h[0];
  }
  /** Joueurs et passants vivants : fn(état, identifiant) ; les passants ont l'identifiant "npc:<id>". */
  forTargets(fn) {
    this.state.players.forEach((t, sid) => fn(t, sid));
    for (const [id, n] of this.npcs) fn(n.s, "npc:" + id);
  }
  // ---- Passants ----
  spawnNpc() {
    const routes = this.M.data.npcRoutes || []; if (!routes.length) return;
    const route = routes[Math.floor(Math.random() * routes.length)], i = Math.floor(Math.random() * route.length), p = route[i];
    const id = "n" + (++this.npcSeq), s = new Npc();
    Object.assign(s, { x: p[0], y: p[2] || 0, z: p[1], skin: NPC_SKINS[Math.floor(Math.random() * NPC_SKINS.length)] });
    this.state.npcs.set(id, s);
    const n = { s, route, next: (i + 1) % route.length, speed: 1.2 + Math.random() * 0.5, panic: 0, vx: 0, vz: 0 };
    this.npcs.set(id, n); this.placeHome(n);
  }
  /** Pluie : certains passants restent à l'abri chez eux et grelottent ; nuit : certains dorment dans leur lit. */
  placeHome(n) {
    const v = this.state.variant, D = this.M.data, used = this.usedHomes ||= new Set();
    const list = v === "storm" ? D.shelters : v === "night" ? D.beds : null; if (!list?.length || Math.random() > (v === "storm" ? 0.55 : 0.45)) return;
    const free = list.map((p, i) => i).filter(i => !used.has(v + i)); if (!free.length) return;
    const k = free[Math.floor(Math.random() * free.length)], p = list[k]; used.add(v + k); n.home = v + k;
    const s = n.s; s.x = p[0] + (v === "storm" ? (Math.random() - 0.5) * 0.8 : 0); s.z = p[1]; s.y = p[2];
    if (v === "night") { s.ry = p[3] ? Math.PI / 2 : 0; s.anim = "sleep"; n.mode = "sleep"; } else { s.ry = Math.random() * Math.PI * 2; s.anim = "shiver"; n.mode = "shiver"; }
  }
  stepNpcs(dt, now) {
    for (const [id, n] of this.npcs) {
      const s = n.s; if (s.dead) continue;
      if (n.mode) { if (n.mode === "sleep" && now < n.panic) { n.mode = "shiver"; s.anim = "shiver"; } n.vx = n.vz = 0; continue; } // à l'abri / au lit : ne bouge pas (réveillé par un tir : se recroqueville)
      const run = now < n.panic, p = n.route[n.next], dx = p[0] - s.x, dz = p[1] - s.z, d = Math.hypot(dx, dz), v = run ? 4.4 : n.speed;
      if (d < 0.3) { n.next = (n.next + 1) % n.route.length; continue; }
      const k = Math.min(d, v * dt) / d; n.vx = dx * k / dt; n.vz = dz * k / dt;
      s.x = +(s.x + dx * k).toFixed(2); s.z = +(s.z + dz * k).toFixed(2); s.y = p[2] || 0; s.ry = +Math.atan2(dx, dz).toFixed(2);
      const a = run ? "run" : "walk"; if (s.anim !== a) s.anim = a;
    }
  }
  damageNpc(attackerSid, id, amount, weapon, impulse, head) {
    const n = this.npcs.get(id); if (!n || n.s.dead || amount <= 0) return;
    n.s.hp = Math.max(0, n.s.hp - amount); n.panic = Date.now() + 6000;
    if (Math.random() < 0.5) n.next = (n.next + n.route.length - 1) % n.route.length; // fait demi-tour en courant
    this.broadcast("hit", { target: "npc:" + id, attacker: attackerSid, amount, weapon: head ? "headshot" : weapon, impulse });
    if (n.s.hp > 0) return;
    n.s.dead = true; n.s.anim = "dead";
    const a = this.state.players.get(attackerSid);
    this.broadcast("npcKill", { id, by: a ? a.name : "", impulse, weapon });
    this.clock.setTimeout(() => { if (n.home) this.usedHomes?.delete(n.home); this.state.npcs.delete(id); this.npcs.delete(id); }, 9000);   // le corps disparaît
    this.clock.setTimeout(() => this.spawnNpc(), 15000);                                          // un autre passant arrive
  }
  /** Position du joueur à l'instant ts de SON horloge (celui que le tireur voyait), si c'est récent ; sinon null. */
  posAtTs(sid, ts) {
    const p = this.state.players.get(sid), h = this.history.get(sid);
    if (!h || h.length < 2 || !Number.isFinite(ts)) return null;
    const dts = (a, b) => ((a - b + 2 ** 31) >>> 0) - 2 ** 31; // écart signé, horloge 32 bits
    for (let i = h.length - 1; i > 0; i--) {
      const a = h[i - 1], b = h[i]; if (a.ts == null || b.ts == null) return null;
      if (dts(ts, a.ts) >= 0) {
        if (Date.now() - a.t > 450) return null; // trop vieux : pas de rembobinage illimité
        const span = dts(b.ts, a.ts), k = span > 0 ? Math.min(1, dts(ts, a.ts) / span) : 1;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, anim: b.anim, down: p.down, lean: b.lean, ry: b.ry };
      }
    }
    return null;
  }
  targetsFor(sid, vt) {
    const out = [], rw = this.rewindFor(sid), seen = new Map();
    if (Array.isArray(vt)) for (const e of vt.slice(0, 32)) if (Array.isArray(e) && typeof e[0] === "string") seen.set(e[0], Number(e[1]) >>> 0);
    this.state.players.forEach((t, tsid) => { if (tsid !== sid && !t.dead && !t.loading) out.push({ sid: tsid, hb: C.hitboxes((seen.has(tsid) && this.posAtTs(tsid, seen.get(tsid))) || this.posAt(tsid, rw)) }); });
    for (const [id, n] of this.npcs) if (!n.s.dead) out.push({ sid: "npc:" + id, hb: C.hitboxes({ x: n.s.x - n.vx * rw / 1000, y: n.s.y, z: n.s.z - n.vz * rw / 1000, anim: n.mode === "sleep" ? "prone" : n.mode === "shiver" ? "crouch" : "walk", ry: n.s.ry + (n.mode === "sleep" ? Math.PI : 0) }) });
    return out;
  }

  // =====================================================================
  //  Armes
  // =====================================================================
  activeItem(sid) {
    const p = this.state.players.get(sid);
    if (!p || p.dead || p.stunned) return null;
    const it = p.sl >= 0 ? p.inv[p.sl] : null;
    return it && it.k ? { p, it, D: S.def(it.k), st: this.statsFor(sid, it.k, it.r) } : null;
  }
  ready(sid, key, cd) { const now = Date.now(), l = this.last.get(sid + key) || 0; if (now - l < cd * 0.85) return false; this.last.set(sid + key, now); return true; }
  validOrigin(p, o) { return o.every(Number.isFinite) && Math.hypot(o[0] - p.x, o[1] - (p.y + 1.2), o[2] - p.z) < 2.6; }
  vec(v) { return [Number(v && v.x), Number(v && v.y), Number(v && v.z)]; }
  norm(d) { const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }

  startReload(sid) {
    const a = this.activeItem(sid); if (!a || !a.st.mag || a.st.reloadMode === undefined) return;
    if (a.it.a >= a.st.mag || this.reloads.has(sid)) return;
    const now = Date.now(), st = a.st, comp = Math.min(150, (this.rtt.get(sid) || 80) / 2);
    const r = { slot: a.p.sl, kind: a.it.k, mode: st.reloadMode, start: now, end: now + st.reload * 1000 - comp, shellMs: (st.shellTime || 0.5) * 1000, next: now + (st.shellTime || 0.5) * 1000 - comp, mag: st.mag };
    this.reloads.set(sid, r);
    const shells = st.reloadMode === "shell" ? st.mag - a.it.a : 0;
    const mode = st.reloadMode === "shell" ? "shell" : st.reloadAnim || (st.reloadMode === "single" ? "single" : "mag");
    this.broadcast("reload", { sid, w: a.it.k, mode, dur: st.reloadMode === "shell" ? shells * st.shellTime + 0.35 : st.reload, shells, shellTime: st.shellTime || 0 }, { except: this.clientOf(sid) });
  }
  clientOf(sid) { return this.clients.find(c => c.sessionId === sid); }

  onFire(client, m) {
    const sid = client.sessionId, a = this.activeItem(sid); if (!a) return;
    const { p, it, st } = a;
    if (!["hitscan", "ricochet", "projectile", "charge"].includes(st.arch)) return;
    const rl = this.reloads.get(sid);
    if (rl && rl.mode !== "shell" && Date.now() >= rl.end - 220) { it.a = rl.mag; this.reloads.delete(sid); }
    if (it.a <= 0 || !this.ready(sid, "fire", st.cd)) return;
    const o = this.vec(m.o); if (!this.validOrigin(p, o)) return;
    const r = this.reloads.get(sid); if (r) this.reloads.delete(sid); // tirer interrompt le rechargement (les cartouches déjà mises restent)
    this.stopHeal(sid);
    it.a--; p.shots++;
    const acc = this.accs.get(sid);
    if (st.mods.length) this.notifyNews(client, progression.record(acc, "mods", { mods: st.mods }));
    if (st.arch === "projectile") {
      const d = this.norm(this.vec(Array.isArray(m.d) ? m.d[0] : m.d));
      this.spawnProj(st.proj.kind, o, d, st.proj.speed, sid, { st, rar: it.r });
      this.broadcast("shot", { sid, w: it.k, s: st.silent ? 1 : 0, o: { x: o[0], y: o[1], z: o[2] }, ends: [] });
      return;
    }
    let dmgMul = 1;
    if (st.arch === "charge") { const t0 = this.charges.get(sid) || Date.now(); const k = Math.min(Math.max(0, Number(m.c) || 0), (Date.now() - t0) / (st.chargeTime * 1000) + 0.1, 1); dmgMul = (st.dmg + (st.dmgMax - st.dmg) * k) / st.dmg; this.charges.delete(sid); }
    const dirs = (Array.isArray(m.d) ? m.d : [m.d]).slice(0, st.pellets || 1).map(v => this.norm(this.vec(v))).filter(d => d.every(Number.isFinite));
    if (!dirs.length) return;
    const d0 = dirs[0]; if (dirs.some(d => d[0] * d0[0] + d[1] * d0[1] + d[2] * d0[2] < 0.94)) return;
    const targets = this.targetsFor(sid, m.vt), ends = [], dmg = new Map();
    for (const d of dirs) {
      if (st.arch === "ricochet") { this.ricochet(sid, o, d, st, targets, ends, dmg); continue; }
      const hit = C.trace(o, d, st.range || 120, this.M.boxes, this.alive, targets, this.M.inHole);
      ends.push(this.endOf(o, d, hit));
      this.applyBulletHit(sid, hit, d, st, dmg, dmgMul);
    }
    this.broadcast("shot", { sid, w: it.k, s: st.silent ? 1 : 0, o: { x: +o[0].toFixed(2), y: +o[1].toFixed(2), z: +o[2].toFixed(2) }, ends });
    this.flushDamage(sid, dmg, st);
  }
  endOf(o, d, hit) { return { x: +(o[0] + d[0] * hit.t).toFixed(2), y: +(o[1] + d[1] * hit.t).toFixed(2), z: +(o[2] + d[2] * hit.t).toFixed(2), h: hit.kind[0], m: hit.mat, hd: hit.head ? 1 : 0 }; }
  applyBulletHit(sid, hit, d, st, dmg, mul = 1) {
    if (hit.kind === "barrel") return this.explodeBarrel(hit.id, sid);
    if (hit.kind !== "player") return;
    let v = st.dmg * mul * (hit.head ? st.head || 2 : 1);
    if (st.near && hit.t > st.near) v *= Math.pow(st.near / hit.t, 1.5);
    if (st.far && hit.t > st.far[0]) v *= st.far[1];
    const cur = dmg.get(hit.sid) || { v: 0, head: false, d };
    cur.v += v; cur.head ||= hit.head; dmg.set(hit.sid, cur);
  }
  flushDamage(sid, dmg, st) {
    const p = this.state.players.get(sid);
    for (const [tsid, { v, head, d }] of dmg) {
      p.hits++; if (head && !tsid.startsWith("npc:")) { p.headshots++; progression.record(this.accs.get(sid), "headshot"); }
      const t = this.state.players.get(tsid), lethal = t && t.hp <= Math.round(v);
      const push = st.cat === "shotgun" ? (lethal ? 24 : 2) : lethal ? 6 : 0;
      this.damage(sid, tsid, Math.round(v), st.kind, push ? { x: d[0] * push, y: st.cat === "shotgun" && lethal ? 8 : 0.5, z: d[2] * push } : null, head);
    }
  }
  /** Balles qui rebondissent sur le décor et traversent les joueurs (plusieurs cibles possibles). */
  ricochet(sid, o, d, st, targets, ends, dmg) {
    let pos = o.slice(), dir = d.slice(), left = st.range || 90, bounces = st.bounces || 3;
    const hitSet = new Set(), path = [];
    for (let seg = 0; seg <= bounces + 4 && left > 0.5; seg++) {
      const hit = C.trace(pos, dir, left, this.M.boxes, this.alive, targets, this.M.inHole, hitSet);
      const end = [pos[0] + dir[0] * hit.t, pos[1] + dir[1] * hit.t, pos[2] + dir[2] * hit.t];
      path.push({ x: +end[0].toFixed(2), y: +end[1].toFixed(2), z: +end[2].toFixed(2), h: hit.kind[0], m: hit.mat, hd: hit.head ? 1 : 0 });
      left -= hit.t;
      if (hit.kind === "player") { hitSet.add(hit.sid); this.applyBulletHit(sid, hit, dir, st, dmg); pos = [end[0] + dir[0] * 0.05, end[1] + dir[1] * 0.05, end[2] + dir[2] * 0.05]; continue; }
      if (hit.kind === "barrel") { this.explodeBarrel(hit.id, sid); break; }
      if (hit.kind !== "world" || bounces-- <= 0) break;
      const n = hit.normal || [0, 1, 0], dot = dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2];
      dir = [dir[0] - 2 * dot * n[0], dir[1] - 2 * dot * n[1], dir[2] - 2 * dot * n[2]];
      pos = [end[0] + n[0] * 0.02, end[1] + n[1] * 0.02, end[2] + n[2] * 0.02];
    }
    ends.push(...path.map((e, i) => (i < path.length - 1 ? { ...e, mid: 1 } : e)));
  }

  /** Lance-flammes : chaque "souffle" brûle les ennemis dans le cône, sans traverser les murs. */
  onFlame(client, m) {
    const sid = client.sessionId, a = this.activeItem(sid); if (!a || a.st.arch !== "flame") return;
    const { p, it, st } = a;
    const rl = this.reloads.get(sid);
    if (rl && Date.now() >= rl.end - 220) { it.a = rl.mag; this.reloads.delete(sid); }
    if (it.a <= 0 || !this.ready(sid, "flame", st.cd)) return;
    const o = this.vec(m.o), d = this.norm(this.vec(m.d)); if (!this.validOrigin(p, o)) return;
    this.reloads.delete(sid); it.a--;
    p.firing = true; this.firingUntil = this.firingUntil || new Map(); this.firingUntil.set(sid, Date.now() + 220);
    const F = st.flame;
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead) return;
      const c = [t.x, t.y + 1.0, t.z], v = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], dist = Math.hypot(...v);
      if (dist > F.range || dist < 0.01) return;
      if ((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / dist < Math.cos(F.cone)) return;
      if (C.blocked(o, c, this.M.boxes, this.alive)) return;
      this.damage(sid, tsid, Math.max(1, Math.round(st.dmg)), "flamethrower", null, false);
      this.burns.set(tsid, { until: Date.now() + F.burn * 1000, by: sid, dps: F.burnDps, acc: 0 });
    });
    for (const [id, pr] of this.props) {
      if (pr.type !== "barrel" || !pr.alive) continue;
      const v = [pr.x - o[0], pr.y + 0.5 - o[1], pr.z - o[2]], dist = Math.hypot(...v);
      if (dist < 4 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / dist > Math.cos(F.cone)) this.explodeBarrel(id, sid);
    }
  }

  /** Corps-à-corps : poings, couteau, batte, matraque (étourdit), poêle (met à terre). */
  onMelee(client) {
    const sid = client.sessionId, p = this.state.players.get(sid);
    if (!p || p.dead || p.stunned) return;
    const it = p.sl >= 0 ? p.inv[p.sl] : null, kind = it && it.k && S.def(it.k).arch === "melee" ? it.k : "fists";
    const st = this.statsFor(sid, kind, it && it.k === kind ? it.r : 0), ML = st.melee;
    if (!this.ready(sid, "melee", ML.cd)) return;
    p.punchSeq = (p.punchSeq + 1) % 65535;
    this.stopHeal(sid);
    this.broadcast("melee", { sid, w: kind }, { except: client });
    const fx = Math.sin(p.ry), fz = Math.cos(p.ry), rw = this.rewindFor(sid), cosCone = Math.cos(ML.cone + 0.35);
    let best = null, bestD = Infinity;
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead) return;
      const tp = tsid.startsWith("npc:") ? t : this.posAt(tsid, rw);
      if (Math.abs(tp.y - p.y) > 1.5) return;
      const dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz);
      if (d <= ML.range && d > 0.01 && (dx * fx + dz * fz) / d >= cosCone && d < bestD) { best = { sid: tsid, dx, dz, d }; bestD = d; }
    });
    for (const [id, pr] of this.props) {
      if (pr.type !== "barrel" || !pr.alive || Math.abs(pr.y - p.y) > 1.4) continue;
      const dx = pr.x - p.x, dz = pr.z - p.z, d = Math.hypot(dx, dz) - 0.3;
      if (d <= ML.range - 0.2 && d < bestD && (dx * fx + dz * fz) / (d + 0.3) >= cosCone) { best = { barrel: id }; bestD = d; }
    }
    if (best && best.barrel) return this.explodeBarrel(best.barrel, sid);
    if (!best) return;
    const k = 1 / best.d, push = ML.push || (kind === "fists" ? 4 : 2);
    this.damage(sid, best.sid, Math.round(ML.dmg), kind, { x: best.dx * k * push, y: ML.push ? 1.5 : 1.2, z: best.dz * k * push }, false);
    if (ML.stun) this.stun(best.sid, ML.stun, false);
    if (ML.down) this.stun(best.sid, ML.down, true);
  }

  /** Lancer : grenade, couteau, poêle. L'objet quitte l'inventaire (la grenade se dépile). */
  onThrow(client, m) {
    const sid = client.sessionId, a = this.activeItem(sid); if (!a) return;
    const { p, it, D, st } = a;
    const isGrenade = D.arch === "throw";
    if (!isGrenade && !D.throwable) return;
    if (!this.ready(sid, "throw", 600)) return;
    const o = this.vec(m.o), d = this.norm(this.vec(m.d)); if (!this.validOrigin(p, o)) return;
    const speed = isGrenade ? st.proj.speed * Math.max(0.45, Math.min(1, Number(m.power) || 1)) : D.throwable.speed;
    const kind = isGrenade ? st.proj.kind || "grenade" : D.arch === "melee" ? "thrown_" + it.k : "grenade";
    this.spawnProj(kind, o, d, speed, sid, { st, rar: it.r, item: it.k });
    if (isGrenade) { it.n--; if (it.n <= 0) this.clearSlot(p, p.sl); } else this.clearSlot(p, p.sl);
    this.refreshWeapon(sid);
    this.broadcast("throwfx", { sid, w: D.arch === "throw" ? "grenade" : it.k || kind }, { except: client });
  }

  // =====================================================================
  //  Projectiles (simulés par le serveur, affichés par tous)
  // =====================================================================
  spawnProj(kind, o, d, speed, owner, extra = {}) {
    const st = extra.st, P = (st && st.proj) || {};
    const id = "j" + (++projSeq);
    const thrown = kind.startsWith("thrown_");
    const pr = {
      id, kind, x: o[0], y: o[1], z: o[2], vx: d[0] * speed, vy: d[1] * speed + (GRENADES.has(kind) ? 3 : 0), vz: d[2] * speed,
      owner, age: 0, life: thrown ? 6 : P.life || P.fuse || 5, grav: thrown ? (st.throwable ? st.throwable.grav : 9) : P.grav || 0,
      radius: thrown ? 0.15 : P.radius || 0.15, bounce: P.bounce || 0, bounces: P.bounces || 0, homing: P.homing || 0, speed, fuse: P.fuse || 0,
      st, rar: extra.rar || 0, item: extra.item || "",
    };
    this.projs.set(id, pr);
    const s = new Proj(kind, pr.x, pr.y, pr.z); s.vx = pr.vx; s.vy = pr.vy; s.vz = pr.vz;
    this.state.projs.set(id, s);
  }
  removeProj(id) { this.projs.delete(id); this.state.projs.delete(id); }

  tick() {
    const now = Date.now(), dt = TICK / 1000;
    // rechargements
    for (const [sid, r] of this.reloads) {
      const p = this.state.players.get(sid); if (!p || p.dead || p.sl !== r.slot) { this.reloads.delete(sid); continue; }
      const it = p.inv[r.slot]; if (!it.k || it.k !== r.kind) { this.reloads.delete(sid); continue; }
      if (r.mode === "shell") { while (now >= r.next && it.a < r.mag) { it.a++; r.next += r.shellMs; } if (it.a >= r.mag) this.reloads.delete(sid); }
      else if (now >= r.end) { it.a = r.mag; this.reloads.delete(sid); }
    }
    // étourdissements, brûlures, lance-flammes
    for (const [sid, st] of this.stuns) {
      if (now < st.until) continue;
      const p = this.state.players.get(sid); if (p) { p.stunned = false; p.down = false; }
      this.stuns.delete(sid);
    }
    for (const [sid, b] of this.burns) {
      const p = this.state.players.get(sid);
      if (!p || p.dead || now > b.until) { if (p) p.burning = false; this.burns.delete(sid); continue; }
      p.burning = true; b.acc += b.dps * dt;
      if (b.acc >= 2) { const n = Math.floor(b.acc); b.acc -= n; this.damage(b.by, sid, n, "flamethrower", null, false, true); }
    }
    if (this.firingUntil) for (const [sid, t] of this.firingUntil) if (now > t) { const p = this.state.players.get(sid); if (p) p.firing = false; this.firingUntil.delete(sid); }
    // projectiles
    for (const pr of [...this.projs.values()]) this.stepProj(pr, dt);
    this.stepNpcs(dt, now);
    // armes lâchées : disparaissent après 60 s
    for (const [id, di] of this.dropInfo) if (now - di.t > 60000) { this.state.pickups.delete(id); this.dropInfo.delete(id); }
  }

  stepProj(pr, dt) {
    pr.age += dt;
    if (pr.age > pr.life) return this.projEnd(pr, null);
    if (pr.homing) { // poulets : poursuivent l'ennemi le plus proche
      let best = null, bd = 30;
      this.state.players.forEach((t, sid) => { if (sid === pr.owner || t.dead) return; const d = Math.hypot(t.x - pr.x, t.y + 0.9 - pr.y, t.z - pr.z); if (d < bd) { bd = d; best = t; } });
      if (best) {
        const want = this.norm([best.x - pr.x, best.y + 0.9 - pr.y, best.z - pr.z]), cur = this.norm([pr.vx, pr.vy, pr.vz]), k = Math.min(1, pr.homing * dt);
        const nd = this.norm([cur[0] + (want[0] - cur[0]) * k, cur[1] + (want[1] - cur[1]) * k, cur[2] + (want[2] - cur[2]) * k]);
        pr.vx = nd[0] * pr.speed; pr.vy = nd[1] * pr.speed; pr.vz = nd[2] * pr.speed;
      }
    }
    pr.vy -= pr.grav * dt;
    const steps = Math.max(1, Math.ceil(Math.hypot(pr.vx, pr.vy, pr.vz) * dt / 0.3));
    for (let s = 0; s < steps; s++) {
      const h = dt / steps;
      pr.x += pr.vx * h; pr.y += pr.vy * h; pr.z += pr.vz * h;
      // joueurs
      let hitP = null;
      this.forTargets((t, sid) => { if (hitP || t.dead || (sid === pr.owner && pr.age < 0.4)) return; if (C.distToBody(pr.x, pr.y, pr.z, t) < pr.radius + 0.05) hitP = { t, sid }; });
      if (hitP) return this.projEnd(pr, hitP);
      // décor + sol
      let n = null;
      const rr = pr.radius + 0.01;
      for (const b of this.M.boxes.near(pr.x - rr, pr.z - rr, pr.x + rr, pr.z + rr)) { if (b.id && !this.alive(b.id)) continue; const c = C.sphereBox(pr.x, pr.y, pr.z, pr.radius, b); if (c) { n = c.n; pr.x += n[0] * c.pen; pr.y += n[1] * c.pen; pr.z += n[2] * c.pen; break; } }
      if (!n && pr.y < pr.radius && pr.y > -1 && !this.M.inHole(pr.x, pr.z)) { n = [0, 1, 0]; pr.y = pr.radius; }
      if (n) {
        if (pr.kind === "chicken" && (pr.hits = (pr.hits || 0) + 1) >= 2) return this.projEnd(pr, null);
        if (GRENADES.has(pr.kind) || (pr.kind === "sausage" && pr.bounces > 0) || pr.kind === "chicken") {
          const dot = pr.vx * n[0] + pr.vy * n[1] + pr.vz * n[2], e = pr.kind === "chicken" ? 1 : pr.bounce || 0.4;
          pr.vx -= (1 + e) * dot * n[0]; pr.vy -= (1 + e) * dot * n[1]; pr.vz -= (1 + e) * dot * n[2];
          if (pr.kind !== "chicken") { pr.vx *= 0.8; pr.vz *= 0.8; }
          if (pr.kind === "sausage") { pr.bounces--; this.broadcast("projfx", { k: "boing", x: pr.x, y: pr.y, z: pr.z }); }
          else if (GRENADES.has(pr.kind) && Math.abs(dot) > 2) this.broadcast("projfx", { k: "clink", x: pr.x, y: pr.y, z: pr.z });
        } else return this.projEnd(pr, null);
      }
    }
    const s = this.state.projs.get(pr.id);
    if (s) { s.x = +pr.x.toFixed(2); s.y = +pr.y.toFixed(2); s.z = +pr.z.toFixed(2); s.vx = +pr.vx.toFixed(2); s.vy = +pr.vy.toFixed(2); s.vz = +pr.vz.toFixed(2); }
  }

  /** Fin d'un projectile : explosion, impact, ou retombée de l'arme lancée au sol. */
  projEnd(pr, hit) {
    this.removeProj(pr.id);
    const st = pr.st || {}, P = st.proj || {};
    if (pr.kind === "smoke") return this.broadcast("smoke", { x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2), t: P.smoke || 14 });
    if (pr.kind === "shock") { const E = P.explode; return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, "shock", "shock", null, E.force); }
    if (pr.kind === "flare") { const E = P.explode || { r: 2.5, dmg: 40 }; return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, "flaregun", "flare"); }
    if (pr.kind === "molotov") { // cocktail : flaques de feu, brûle ceux qui sont dedans
      const F = P.fire || { r: 3.5, dps: 14, time: 5 }, x = pr.x, y = pr.y, z = pr.z, until = Date.now() + F.time * 1000;
      this.broadcast("fire", { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: F.r, t: F.time });
      const burnZone = () => {
        if (Date.now() > until) return;
        this.forTargets((t, sid) => { if (t.dead || Math.hypot(t.x - x, t.z - z) > F.r || Math.abs(t.y - y) > 2.5) return; if (sid.startsWith("npc:")) return this.damage(pr.owner, sid, Math.round(F.dps / 2), "molotov", null, false);
          const b = this.burns.get(sid); this.burns.set(sid, { until: Math.max(b?.until || 0, Date.now() + 1500), by: pr.owner, dps: F.dps, acc: b?.acc || 0 }); });
        this.clock.setTimeout(burnZone, 500);
      };
      return burnZone();
    }
    if (pr.kind === "snowball" || pr.kind === "pebble") {
      this.broadcast("projfx", { k: pr.kind === "snowball" ? "poof" : "clink", x: pr.x, y: pr.y, z: pr.z });
      if (hit) { this.damage(pr.owner, hit.sid, Math.round(st.dmg || 20), pr.kind === "snowball" ? "snowball" : "slingshot", { x: pr.vx * 0.1, y: 0.8, z: pr.vz * 0.1 }, false); if (P.stun) this.stun(hit.sid, P.stun, false); }
      return;
    }
    if (pr.kind === "rocket" || pr.kind === "grenade" || pr.kind === "chicken") {
      const E = P.explode || { r: 3, dmg: 40 };
      return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, pr.kind === "rocket" ? "rpg" : pr.kind, pr.kind);
    }
    if (pr.kind === "arrow") { // carreau d'arbalète : gros dégâts, se plante dans le décor
      this.broadcast("projfx", { k: hit ? "stab" : "thunk", x: pr.x, y: pr.y, z: pr.z });
      if (hit) this.damage(pr.owner, hit.sid, Math.round(st.dmg || 90), "crossbow", { x: pr.vx * 0.08, y: 0.6, z: pr.vz * 0.08 }, false);
      return;
    }
    if (pr.kind === "sausage") {
      this.broadcast("projfx", { k: "boing", x: pr.x, y: pr.y, z: pr.z });
      if (hit) { this.damage(pr.owner, hit.sid, Math.round(st.dmg || 12), "sausage", { x: pr.vx * 0.15, y: 1, z: pr.vz * 0.15 }, false); this.stun(hit.sid, P.stun || 900, false); }
      return;
    }
    if (pr.kind === "pillow") {
      this.broadcast("projfx", { k: "poof", x: pr.x, y: pr.y, z: pr.z });
      if (hit) { this.damage(pr.owner, hit.sid, Math.round(st.dmg || 35), "pillow", { x: pr.vx * 0.12, y: 0.5, z: pr.vz * 0.12 }, false); this.stun(hit.sid, P.down || 1400, true); }
      return;
    }
    if (pr.kind.startsWith("thrown_")) {
      const T = st.throwable || {};
      if (hit) {
        this.broadcast("projfx", { k: pr.item === "pan" ? "bonk" : "stab", x: pr.x, y: pr.y, z: pr.z });
        this.damage(pr.owner, hit.sid, Math.round(T.dmg || 40), pr.item, { x: pr.vx * 0.1, y: 1, z: pr.vz * 0.1 }, false);
        if (T.down) this.stun(hit.sid, T.down, true);
      } else this.broadcast("projfx", { k: "clang", x: pr.x, y: pr.y, z: pr.z });
      const x = hit ? hit.t.x : pr.x, z = hit ? hit.t.z : pr.z;
      this.drop(pr.item, x, hit ? hit.t.y : this.groundBelow(x, pr.y, z), z, null, pr.rar, 0, 1);
    }
  }

  /** Hauteur du sol sous un point (décor compris). */
  groundBelow(x, y, z) {
    let g = y < -0.5 || this.M.inHole(x, z) ? -4 : 0;
    for (const b of this.M.boxes.near(x, z, x, z)) {
      if (b.id && !this.alive(b.id)) continue;
      if (x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && b.max[1] <= y + 0.3 && b.max[1] > g) g = b.max[1];
    }
    return g;
  }

  // =====================================================================
  //  Explosions, dégâts, états
  // =====================================================================
  explodeBarrel(id, bySid) {
    const b = this.props.get(id);
    if (!b || !b.alive) return;
    b.alive = false;
    this.notifyNews(this.clientOf(bySid), progression.record(this.accs.get(bySid), "barrel"));
    this.explodeAt(b.x, b.y + 0.5, b.z, BLAST_BARREL.r, BLAST_BARREL.dmg, bySid, "explosion", "barrel", id);
  }
  explodeAt(cx, cy, cz, radius, maxDmg, bySid, weapon, kind, barrelId, forceMul = 1) {
    const destroyed = [], chain = [];
    const propR = Math.min(5, radius * 0.75);
    for (const [pid, pr] of this.props) {
      if (!pr.alive) continue;
      const d = Math.hypot(pr.x - cx, pr.y + pr.h / 2 - cy, pr.z - cz);
      if (d > propR) continue;
      if (pr.type === "barrel") chain.push(pid); else { pr.alive = false; destroyed.push(pid); }
    }
    for (const [pid, pr] of this.props) {
      if (pr.alive && pr.lvl > 0 && destroyed.some(d => { const o = this.props.get(d); return Math.hypot(o.x - pr.x, o.z - pr.z) < 1.2; })) { pr.alive = false; destroyed.push(pid); }
    }
    this.broadcast("explode", { id: barrelId, kind, r: radius, x: cx, y: cy, z: cz, destroyed });
    this.forTargets((t, sid) => {
      if (t.dead) return;
      const dx = t.x - cx, dy = t.y + 0.9 - cy, dz = t.z - cz, d = Math.hypot(dx, dy, dz);
      if (d > radius) return;
      if (C.blocked([cx, cy, cz], [t.x, t.y + 1, t.z], this.M.boxes, this.alive) && d > 1.5) return; // un mur protège du souffle
      const k = 1 - d / radius, h = Math.hypot(dx, dz) || 1, force = (6 + 16 * k) * forceMul;
      this.damage(bySid, sid, Math.max(1, Math.round(maxDmg * Math.pow(k, 1.2))), weapon, { x: dx / h * force, y: (5 + 9 * k) * forceMul, z: dz / h * force }, false);
    });
    for (const c of chain) this.clock.setTimeout(() => this.explodeBarrel(c, bySid), 180);
    if (destroyed.length || barrelId) this.clock.setTimeout(() => {
      const ids = [barrelId, ...destroyed].filter(i => i && !this.props.get(i).alive);
      ids.forEach(i => { this.props.get(i).alive = true; });
      this.broadcast("restore", { ids });
    }, PROP_RESTORE);
  }

  /** down : mis à terre (ne bouge plus, vise mal, peut tirer). Sinon étourdi (ne peut rien faire, très bref). */
  stun(sid, ms, down) {
    const p = this.state.players.get(sid); if (!p || p.dead) return;
    const cur = this.stuns.get(sid) || { until: 0 };
    cur.until = Math.max(cur.until, Date.now() + ms); this.stuns.set(sid, cur);
    if (down) p.down = true; else { p.stunned = true; this.reloads.delete(sid); }
    this.stopHeal(sid);
    this.clientOf(sid)?.send("stun", { ms, down: !!down });
  }

  /** Point d'entrée unique pour les dégâts. */
  damage(attackerSid, targetSid, amount, weapon, impulse, head, quiet) {
    if (typeof targetSid === "string" && targetSid.startsWith("npc:")) return this.damageNpc(attackerSid, targetSid.slice(4), amount, weapon, impulse, head);
    const a = this.state.players.get(attackerSid), t = this.state.players.get(targetSid);
    if (!t || t.dead || t.spec || t.loading || amount <= 0) return; // en chargement : intouchable
    if (this.state.mode !== "playground" && a && a !== t && a.team === t.team && t.team >= 0) return; // pas de tir allié
    if (this.state.mode !== "playground" && this.state.phase !== "live" && weapon !== "respawn") return;
    // le bouclier encaisse d'abord ; puis le gilet réduit les dégâts restants et s'use jusqu'à casser
    const absorbed = Math.min(t.sh, amount); let rest = amount - absorbed, armorHit = 0, broke = false;
    if (t.ar > 0 && rest > 0 && weapon !== "respawn") { armorHit = Math.min(t.ar, rest); const cut = Math.round(armorHit * S.ARMOR_CUT); rest -= cut; t.ar -= armorHit; broke = t.ar <= 0; }
    const real = absorbed + Math.min(t.hp, rest);
    t.sh -= absorbed; t.hp -= real - absorbed; t.dmgTaken += real;
    if (broke) this.broadcast("vestBreak", { sid: targetSid });
    if (a && a !== t) { a.dmgDealt += real; progression.record(this.accs.get(attackerSid), "damage", { amount: real }); }
    if (t.healing) this.stopHeal(targetSid);
    if (!quiet || t.hp <= 0) this.broadcast("hit", { target: targetSid, attacker: attackerSid, amount, weapon: head ? "headshot" : weapon, impulse, sh: absorbed || undefined });
    else this.clientOf(targetSid)?.send("hit", { target: targetSid, attacker: attackerSid, amount, weapon, impulse: null, burn: 1, sh: absorbed || undefined });
    if (t.hp > 0) return;
    t.dead = true; t.deaths++; t.streak = 0; t.down = false; t.stunned = false; t.burning = false;
    for (const it of t.inv) if (it.k && S.def(it.k).mag) it.a = this.magOf(targetSid, it.k, it.r); // armes rechargées
    this.stuns.delete(targetSid); this.burns.delete(targetSid); this.reloads.delete(targetSid); this.stopHeal(targetSid);
    progression.record(this.accs.get(targetSid), "death");
    if (a && attackerSid !== targetSid) {
      a.kills++; a.streak++; a.bestStreak = Math.max(a.bestStreak, a.streak);
      this.notifyNews(this.clientOf(attackerSid), progression.record(this.accs.get(attackerSid), "kill", { weapon, head, streak: a.streak, rar: a.wr, skin: a.skin }));
    }
    // inventaire perdu à la mort (option du Playground) : tout tombe au sol autour du corps
    if (this.state.loseInv) {
      let i = 0;
      for (let s = 0; s < 5; s++) {
        const it = t.inv[s]; if (!it.k) continue;
        const ang = (i++ / 5) * Math.PI * 2;
        this.drop(it.k, t.x + Math.cos(ang) * 0.8, t.y, t.z + Math.sin(ang) * 0.8, null, it.r, S.def(it.k).mag ? this.magOf(targetSid, it.k, it.r) : it.a, it.n);
        this.clearSlot(t, s);
      }
      t.sl = -1; this.refreshWeapon(targetSid);
    }
    this.broadcast("kill", { killer: a ? a.name : "?", victim: t.name, victimSid: targetSid, self: attackerSid === targetSid, weapon: head ? "headshot" : weapon, impulse, streak: a ? a.streak : 0 });
    if (this.state.mode !== "playground") { this.checkRoundEnd(); return; } // pas de réapparition pendant une manche
    this.clock.setTimeout(() => this.respawn(targetSid), 3500);
  }

  // =====================================================================
  //  Modes compétitifs : manches
  // =====================================================================
  fighters() { return [...this.state.players.entries()].filter(([, p]) => !p.spec && p.team >= 0); }
  maybeStartMatch() {
    if (this.state.phase !== "waiting") return;
    const n = this.fighters().length;
    if (n >= this.expected) this.startRound();
    else if (!this.waitTimer) this.waitTimer = this.clock.setTimeout(() => { this.waitTimer = null; if (this.state.phase === "waiting" && new Set(this.fighters().map(([, p]) => p.team)).size >= 2) this.startRound(); }, 25000); // on n'attend pas indéfiniment un joueur
  }
  /** Bases des équipes : les deux points d'apparition les plus éloignés (dans la zone réduite en 1v1). */
  teamBases() {
    const B = this.state.bounds, pts = this.M.spawns.filter(s => !B || (Math.abs(s[0]) < B - 2 && Math.abs(s[2]) < B - 2));
    const list = pts.length >= 2 ? pts : this.M.spots.filter(s => s[1] < 0.5 && (!B || (Math.abs(s[0]) < B - 2 && Math.abs(s[2]) < B - 2)));
    let best = [list[0], list[1] || list[0]], bd = -1;
    for (const a of list) for (const b of list) { const d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d > bd) { bd = d; best = [a, b]; } }
    return { bases: best, list };
  }
  startRound() {
    const { bases, list } = this.teamBases(), used = new Set();
    this.state.round++; this.state.phase = "countdown"; this.state.phaseEnd = Date.now() + 3500;
    for (const [sid, p] of this.fighters()) {
      const base = bases[p.team] || bases[0];
      const near = list.filter(s => !used.has(s)).sort((a, b) => Math.hypot(a[0] - base[0], a[2] - base[2]) - Math.hypot(b[0] - base[0], b[2] - base[2]))[0] || base;
      used.add(near);
      Object.assign(p, { x: near[0], y: near[1], z: near[2], hp: 100, sh: 0, ar: 0, dead: false, down: false, stunned: false, burning: false, anim: "idle" });
      this.stuns.delete(sid); this.burns.delete(sid); this.reloads.delete(sid); this.stopHeal(sid); this.history.delete(sid);
      this.giveStartKit(p, sid);
      this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
    }
    this.broadcast("round", { round: this.state.round, scoreA: this.state.scoreA, scoreB: this.state.scoreB });
    this.clock.setTimeout(() => { if (this.state.phase === "countdown") { this.state.phase = "live"; this.checkRoundEnd(); } }, 3500);
  }
  checkRoundEnd() {
    if (this.state.phase !== "live") return;
    const alive = [0, 0]; for (const [, p] of this.fighters()) if (!p.dead) alive[p.team]++;
    const teamsPresent = new Set(this.fighters().map(([, p]) => p.team));
    if (alive[0] > 0 && alive[1] > 0 && teamsPresent.size >= 2) return;
    const winner = alive[0] > 0 ? 0 : alive[1] > 0 ? 1 : (teamsPresent.has(0) && !teamsPresent.has(1) ? 0 : 1);
    if (winner === 0) this.state.scoreA++; else this.state.scoreB++;
    const over = this.state.scoreA >= this.state.toWin || this.state.scoreB >= this.state.toWin || teamsPresent.size < 2;
    this.state.phase = over ? "end" : "roundEnd"; this.state.phaseEnd = Date.now() + (over ? 10000 : 4000);
    this.broadcast(over ? "match" : "roundWon", { winner, scoreA: this.state.scoreA, scoreB: this.state.scoreB });
    if (!over) this.clock.setTimeout(() => this.startRound(), 4000);
  }

  /** Réapparition : parmi les points libres, on choisit l'un des plus éloignés des autres joueurs. */
  chooseSpawn(sid) {
    const others = [...this.state.players.entries()].filter(([s, p]) => s !== sid && !p.dead);
    const scored = this.M.spawns.map(s => ({ s, d: others.length ? Math.min(...others.map(([, p]) => Math.hypot(p.x - s[0], p.z - s[2]))) : Math.random() * 100 }));
    scored.sort((a, b) => b.d - a.d);
    const top = scored.slice(0, Math.min(4, scored.length));
    return top[Math.floor(Math.random() * top.length)].s;
  }
  respawn(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const s = this.chooseSpawn(sid);
    p.x = s[0]; p.y = s[1]; p.z = s[2]; p.hp = 100; p.sh = 0; p.ar = 0; p.dead = false; p.anim = "idle";
    if (this.state.loseInv || ![...p.inv].some(it => it.k)) this.giveStartKit(p, sid);
    else { // inventaire conservé : munitions rechargées
      for (const it of p.inv) if (it.k && S.def(it.k).mag) it.a = this.magOf(sid, it.k, it.r);
      this.refreshWeapon(sid);
    }
    this.history.delete(sid);
    this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
  }

  stopHeal(sid) { const p = this.state.players.get(sid); if (p) p.healing = ""; this.healStart.delete(sid); }
  notifyNews(client, news) {
    if (!client || !news || !news.length) return;
    const acc = this.accs.get(client.sessionId);
    client.send("unlock", { news, prog: acc ? progression.publicData(acc) : null });
    if (acc) client.send("backup", accounts.backupOf(acc));
  }
  /** Mods changés depuis le menu : l'arme en main est recalculée. */
  refreshAccount(accId) {
    for (const [sid, acc] of this.accs) if (acc.id === accId) {
      this.refreshWeapon(sid);
      this.clientOf(sid)?.send("unlock", { news: [], prog: progression.publicData(acc) });
    }
  }

  // ---- accès (appelé par le salon social) ----
  allow(accId) { this.allowed.add(accId); }
  setPublic(on) { this.isPublic = !!on; }

  onAuth(_client, options) {
    const acc = accounts.byToken.get(options.token);
    if (!acc) throw new Error("Session invalide, reconnecte-toi.");
    if (!this.owner) { this.owner = acc.id; this.allowed.add(acc.id); }
    else if (!this.isPublic && !this.allowed.has(acc.id)) throw new Error("Partie privée : il te faut une invitation.");
    return acc;
  }

  onJoin(client, options, acc) {
    for (const [sid, p] of this.state.players) {
      if (p.id === acc.id) { this.clientOf(sid)?.leave(4001); this.state.players.delete(sid); }
    }
    progression.ensure(acc);
    this.accs.set(client.sessionId, acc);
    if (options && options.prefs && typeof options.prefs === "object") this.prefs.set(client.sessionId, options.prefs);
    const p = new PlayerState();
    Object.assign(p, { id: acc.id, name: acc.name, skin: acc.skin, bag: acc.bag || "none", coat: acc.coat || "none" });
    this.state.players.set(client.sessionId, p);
    if (this.state.mode !== "playground") {
      const t = this.teams.get(acc.id);
      if (this.specIds.has(acc.id) || t === undefined || this.state.phase === "live" || this.state.phase === "end") { p.spec = true; p.dead = true; p.team = t ?? -1; } // spectateur
      else p.team = t;
    }
    const s = this.chooseSpawn(client.sessionId); p.x = s[0]; p.y = s[1]; p.z = s[2];
    this.giveStartKit(p, client.sessionId);
    if (this.state.mode !== "playground") this.maybeStartMatch();
    client.send("spawn", { x: p.x, y: p.y, z: p.z });
    client.send("props", { destroyed: [...this.props].filter(([, pr]) => !pr.alive).map(([id]) => id) });
    this.notifyNews(client, progression.record(acc, "game", { map: this.M.id }));
  }

  async onLeave(client, consented) {
    if (!consented) {
      try { await this.allowReconnection(client, 20); return; } catch {}
    }
    const sid = client.sessionId;
    this.state.players.delete(sid);
    if (this.state.mode !== "playground") this.checkRoundEnd();
    for (const k of this.last.keys()) if (k.startsWith(sid)) this.last.delete(k); // délais de tir / mêlée du joueur parti
    for (const m of [this.accs, this.prefs, this.reloads, this.history, this.rtt, this.stuns, this.burns, this.charges, this.healStart, this.view, this.jets, this.lastSelfRespawn, this.firingUntil]) m?.delete(sid);
  }

  onDispose() { registry.rooms.delete(this.roomId); }
}

module.exports = { PlaygroundRoom };
