// Playground : carte libre, sans objectif. Accès public ou privé (géré par le salon).
const street = require("../street");
const Metro = require("../../shared/metro");
require("../../shared/maths.js"); // Math.hypot sans allocation
// Inventaire de 5 emplacements, armes avec rareté et mods personnels, projectiles, étourdissements.
// Le serveur fait autorité sur les dégâts, avec compensation de latence (on rembobine les cibles).
const { Room } = require("colyseus");
const wire = require("../../shared/wire");
const { Schema, MapSchema, ArraySchema, defineTypes } = require("@colyseus/schema");
const accounts = require("../accounts");
const registry = require("../registry");
const maps = require("../maps");
const { secretSpot } = require("../../shared/secrets");
const FK = require("../../shared/forklift");
const progression = require("../progression");
const flair = require("../flair"); const noce = require("../peniche");
const S = require("../../shared/stats");
const C = require("../combat");
const SK = require("../../shared/skills");
const AMB = require("../ambient");
const COMMERCES = require("../shops");
const { Horde, Zombie, DchState } = require("../horde");
const MX = require("../../shared/modes");
const CHAT = require("../chat");
const { Heli, MUL: HELI_MUL } = require("../heli");
const { Heist } = require("../heist"); // mode Braquage
const SWEET = require("../sweet"); // arsenal « Ciel de sucre »
const HL = require("../../shared/heist");
const AC = require("../../shared/attrapeCochon"), { AttrapeCochon } = require("../cochon/partie"), { CochonEtat } = require("../cochon/etat"); // mode Attrape-cochon

class Item extends Schema {
  constructor() { super(); this.k = ""; this.r = 0; this.a = 0; this.n = 0; }
}
defineTypes(Item, { k: "string", r: "uint8", a: "uint16", n: "uint8" });

const GARDES = ["kills", "deaths", "dmgDealt", "dmgTaken", "bestStreak", "headshots", "shots", "hits", "healsUsed", "gg", "scrap", "score", "zk"]; // scores rendus au joueur qui revient dans la même partie
class PlayerState extends Schema {
  constructor() {
    super();
    this.id = ""; this.name = ""; this.skin = "default"; this.bag = "none"; this.coat = "none"; this.trail = "none";
    this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.pitch = 0; this.lean = 0; this.team = -1; this.spec = false;
    this.anim = "idle"; this.emote = ""; this.emoteSeq = 0; this.punchSeq = 0; this.skate = false;
    this.hp = 100; this.sh = 0; this.ar = 0; this.dead = false; this.ts = 0; this.jet = 0;
    this.inv = new ArraySchema(new Item(), new Item(), new Item(), new Item(), new Item());
    this.sl = -1; this.weapon = "fists"; this.wr = 0; this.wmods = "";
    this.healing = ""; this.down = false; this.stunned = false; this.burning = false; this.firing = false; this.glint = false;
    // tableau des scores
    this.kills = 0; this.deaths = 0; this.dmgDealt = 0; this.dmgTaken = 0; this.streak = 0; this.bestStreak = 0;
    this.headshots = 0; this.shots = 0; this.hits = 0; this.healsUsed = 0;
    this.loading = true; // encore sur l'écran de chargement : invisible et intouchable (PC lents)
    this.adr = 0; this.mhp = 100; // adrénaline (0 non, 1 normale, 2 super) ; PV max (compétences)
    this.scrap = 0; this.score = 0; this.zk = 0; this.roid = 0; // mode Décharge : ferraille, score, zombies tués, stéroïdes
    this.hostage = "";
    this.gg = 0; // Escalade d'armes : arme atteinte
  }
}
defineTypes(PlayerState, {
  id: "string", name: "string", skin: "string", bag: "string", coat: "string", trail: "string",
  x: "float32", y: "float32", z: "float32", ry: "float32", pitch: "float32", lean: "int8", team: "int8", spec: "boolean",
  anim: "string", emote: "string", emoteSeq: "uint16", punchSeq: "uint16",
  hostage: "string",
  hp: "uint8", sh: "uint8", ar: "uint8", dead: "boolean", ts: "uint32", jet: "uint16", skate: "boolean",
  inv: [Item], sl: "int8", weapon: "string", wr: "uint8", wmods: "string",
  healing: "string", down: "boolean", stunned: "boolean", burning: "boolean", firing: "boolean", glint: "boolean",
  kills: "uint16", deaths: "uint16", dmgDealt: "uint32", dmgTaken: "uint32", streak: "uint16", bestStreak: "uint16",
  headshots: "uint16", shots: "uint32", hits: "uint32", healsUsed: "uint16", loading: "boolean", adr: "uint8", mhp: "uint8",
  scrap: "uint32", score: "uint32", zk: "uint16", roid: "uint8", gg: "uint8",
});

/** Chariot élévateur : pose (validée), fourches, conducteur, conteneur porté. */
class Vehicle extends Schema { constructor() { super(); this.x = 0; this.z = 0; this.ry = 0; this.fork = 0; this.driver = ""; this.carry = false; } }
defineTypes(Vehicle, { x: "float32", z: "float32", ry: "float32", fork: "float32", driver: "string", carry: "boolean" });
/** Conteneur à soulever : posé (pose) ou porté (held : chariot). */
class Cargo extends Schema { constructor() { super(); this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.held = ""; } }
defineTypes(Cargo, { x: "float32", y: "float32", z: "float32", ry: "float32", held: "string" });

class Pickup extends Schema {
  constructor(kind, x, y, z, rar = 0, ammo = 0, n = 1) { super(); this.kind = kind; this.x = x; this.y = y; this.z = z; this.rar = rar; this.ammo = ammo; this.n = n; }
}
defineTypes(Pickup, { kind: "string", x: "float32", y: "float32", z: "float32", rar: "uint8", ammo: "uint16", n: "uint8" });

class Proj extends Schema {
  constructor(kind, x, y, z) { super(); this.kind = kind; this.x = x; this.y = y; this.z = z; this.vx = 0; this.vy = 0; this.vz = 0; }
}
defineTypes(Proj, { kind: "string", x: "float32", y: "float32", z: "float32", vx: "float32", vy: "float32", vz: "float32", own: "string" });

/** Objet posé au sol (tourelle, bouclier déployable, détecteur de mouvement). */
class Deploy extends Schema {
  constructor() { super(); this.kind = ""; this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.hp = 1; this.mhp = 1; this.owner = ""; this.ammo = 0; this.mammo = 0; this.team = -1; }
}
defineTypes(Deploy, { kind: "string", x: "float32", y: "float32", z: "float32", ry: "float32", hp: "uint16", mhp: "uint16", owner: "string", ammo: "uint16", mammo: "uint16", team: "int8" });

class PlaygroundState extends Schema {
  constructor() { super(); this.players = new MapSchema(); this.pickups = new MapSchema(); this.projs = new MapSchema(); this.npcs = new MapSchema(); this.zombies = new MapSchema(); this.deploys = new MapSchema(); this.dch = new DchState(); this.map = "conteneur"; this.variant = ""; this.mode = "playground"; this.phase = "live"; this.round = 0; this.scoreA = 0; this.scoreB = 0; this.toWin = 0; this.bounds = 0; this.phaseEnd = 0; this.loseInv = true; this.startPistol = true; this.wire = 1; }
}
/** Passant (PNJ) : marche sur les trottoirs, peut être tué, réapparaît. */
class Npc extends Schema { constructor() { super(); this.x = 0; this.y = 0; this.z = 0; this.ry = 0; this.hp = 100; this.dead = false; this.skin = "default"; this.anim = "walk"; this.w = ""; this.prop = ""; } }
defineTypes(Npc, { x: "float32", y: "float32", z: "float32", ry: "float32", hp: "uint8", dead: "boolean", skin: "string", anim: "string", w: "string", prop: "string" });
defineTypes(PlaygroundState, { mutator: "string", format: "string", players: { map: PlayerState }, pickups: { map: Pickup }, projs: { map: Proj }, npcs: { map: Npc }, zombies: { map: Zombie }, deploys: { map: Deploy }, vehicles: { map: Vehicle }, cargos: { map: Cargo }, lava: "float32", doors: "string", power: "string", cycle: "float32", dch: DchState, map: "string", variant: "string", mode: "string", phase: "string", round: "uint8", scoreA: "uint8", scoreB: "uint8", toWin: "uint8", bounds: "float32", phaseEnd: "float64", loseInv: "boolean", startPistol: "boolean", wire: "uint8", cochon: CochonEtat });
const NPC_SKINS = require("../../shared/passants.json"); // le client les prépare pendant le chargement

const ANIMS = new Set(["idle", "walk", "run", "sprint", "jump", "fall", "climb", "ladder", "aim", "emote", "crouch", "crouchwalk", "slide", "heal", "healcrouch", "prone", "pronemove"]);
const EMOTES = new Set((progression.PROG.emotes || []).map(e => e.id)); // toutes les emotes connues (celles à débloquer sont vérifiées par canEmote)
const BLAST_BARREL = { r: 7, dmg: 110 };
const PROP_RESTORE = 25000;
const WALL_RESTORE = 45000;
const POWER_BACK = 60000; // interrupteurs : le courant revient seul au bout d'une minute
// événements de carte (visuels et sonores, sans effet sur le jeu) : ce qui peut arriver sur chaque carte
const MAP_EVENTS = { airport: ["plane", "plane", "heli"], train: ["tunnel"], lune: ["meteors"], harbor: ["horn", "gulls"], nuclear: ["alarm", "heli"], plateforme: ["flare", "heli"],
  mall: ["pa", "pa", "heli"], farm: ["birds"], village: ["birds", "heli"], forest: ["birds"], cemetery: ["birds"], city: ["heli"], nightparking: ["heli"], postapo: ["heli", "birds"],
  war: ["heli", "birds"], construction: ["heli", "birds"], conteneur: ["heli", "gulls"] }; // murs cassables : remis en place plus tard que les caisses
const WALL_BREAK = { rocket: 1.25, zrocket: 1.5, c4: 1.8, barrel: 1.4 }; // rayon d'arrachage des murs cassables par explosif (les grenades n'y font rien)
const boxDist = (b, x, y, z) => Math.hypot(Math.max(b.min[0] - x, 0, x - b.max[0]), Math.max(b.min[1] - y, 0, y - b.max[1]), Math.max(b.min[2] - z, 0, z - b.max[2]));
const SPAWNABLE = Object.keys(S.W).filter(k => S.W[k].spawn > 0);
const TICK = 33;
const JETPACK_CD = 12000;
const GRENADES = new Set(["grenade", "smoke", "shock", "healnade", "meringue", "geyser", "nuee", "petards"]);
const PICKY = new Set(["duck", "dragee", "bulle"]); // traversent les alliés sans les toucher ni éclater sur eux
const HARMLESS = new Set(["healnade", "smoke", "meringue", "nuee", "leurre", "caramel"]); // n'abîment ni bouclier ni parapluie
const LOBBED = new Set(["grenade", "smoke", "shock", "molotov", "meat", "c4", "sticky", "healnade", "meringue", "geyser", "nuee", "petards", "caramel", "leurre"]); // lancers en cloche (+3 m/s vers le haut, comme l'aperçu de trajectoire)
let projSeq = 0, deploySeq = 0;

class PlaygroundRoom extends Room {
  maxClients = 16;

  onCreate(options = {}) {
    if (options.mode === "cochon") AC.prepareOptions(options); // date, arène sûre, aucun mutateur
    this.setState(new PlaygroundState());
    require("../rematch")(this,options);
    // 33 ms : mesuré, avec 50 ms un quart des positions envoyées (20/s) étaient écrasées avant d'être transmises
    this.setPatchRate(Number(process.env.PATCH_MS) || 33);
    this.M = options.mode === "heist" ? maps.get("heist-" + (HL.BY_LIEU.has(options.lieu) ? options.lieu : HL.LIEUX[0].id)) : maps.get(options.mode==="decharge" ? (options.city ? "apocalypse" : "decharge") : options.map==="apocalypse" ? "conteneur" : options.map);
    this.state.map = this.M.id;
    this.state.format = options.mode === "escalade" && ["reverse","dance"].includes(options.format) ? options.format : "";
    this.state.mutator = options.mode !== "decharge" && Object.hasOwn(MX.mutators, options.mutator) ? options.mutator : "";
    this.order = this.state.format === "reverse" ? MX.reverse : MX.GG;
    this.dance = this.state.format === "dance";
    this.nearNames = options.nearNames !== false;
    this.danceSlot = Math.floor(Math.random()*MX.dance.length);
    this.danceRar = Math.floor(Math.random()*5);
    if (this.dance && this.state.mutator === "knife") this.state.mutator = "";
    street.bind(this);
    this.knives = this.state.mutator === "knife";
    if (this.knives) this.noPickups = true;
    const th = this.M.data.theme || {}; // « Jour et nuit » : pas sur une carte au ciel figé (nuit, crépuscule, ciel de cendres…)
    this.state.variant = ["snow", "night", "storm", "cycle"].includes(options.variant) && !(th.noVariants || []).includes(options.variant) && !(options.variant === "cycle" && th.skyColor) ? options.variant : "";
    this.cycleStart = Date.now(); this.state.cycle = 0.1; // pas de neige sur la Lune…
    this.gravK = this.M.data.theme?.gravity ?? 1; this.killY = this.M.data.killY ?? null; // faible gravité (projectiles), chute mortelle (mer, train)
    // modes compétitifs : équipes fixées par le salon, manches, Desert Eagle de départ, zone réduite en 1v1
    const MODES = { "1v1": 2, "2v2": 4, "1v2": 3 };
    if (MODES[options.mode]) {
      this.state.mode = options.mode; this.state.phase = "waiting";
      const rounds = [3, 5, 7, 9].includes(+options.rounds) ? +options.rounds : 5; this.state.toWin = Math.ceil(rounds / 2);
      this.teams = new Map(Object.entries(options.teams || {}).map(([id, t]) => [id, t ? 1 : 0]));
      this.specIds = new Set(Array.isArray(options.spectators) ? options.spectators : []);
      this.expected = MODES[options.mode];
      if (options.mode === "1v1") { // la zone s’agrandit tant qu’elle n’a pas quatre places de départ (Casino : aucune à la taille normale)
        this.state.bounds = Math.max(22, Math.round(this.M.half * 0.55));
        while (this.state.bounds < this.M.half && this.teamBases().list.length < 4) this.state.bounds++;
      }
      this.state.startPistol = false;
    }
    this.state.loseInv = options.loseInv !== false;
    this.state.startPistol = options.startPistol !== false;
    if (MX.FFA.has(options.mode) && !(options.mode === "lava" && !MX.lavaOpen())) { // chacun pour soi : Escalade d'armes, sol de lave
      this.ffa = true; this.state.mode = options.mode; this.state.phase = "live"; this.teams = new Map(); this.expected = 0;
      this.specIds = new Set(Array.isArray(options.spectators) ? options.spectators : []);
      if (options.mode === "escalade") { this.state.loseInv = false; this.state.startPistol = false; this.noPickups = true; }
      if (options.mode === "cochon") this.noPickups = true;
      if (options.mode === "lava") { this.state.lava = MX.LAVA.start + (MX.LAVA.base?.[this.M.id] || 0); this.lavaStart = 0; this.lavaDead = new Map(); this.state.startPistol = true; this.state.loseInv = true; } // règles du Playground (objets au sol)
    }
    if (options.mode === "decharge") { // survie aux zombies : coopération, pas de tir allié, inventaire gardé
      this.state.mode = "decharge"; this.state.phase = "live"; this.state.loseInv = false; this.state.startPistol = true;
      this.horde = new Horde(this, options);
      this.specIds = new Set(Array.isArray(options.spectators) ? options.spectators.slice(0, 12) : []); // « ne pas participer » : ils regardent
      this.places = 4 + this.specIds.size; this.maxClients = this.places + 1; // une de plus : page rechargée pendant que l'ancienne place attend encore (onAuth garde la limite)
    }
    if (options.mode === "heist") { // braquage : infiltration en équipe, un seul pistolet silencieux, rien au sol
      this.state.mode = "heist"; this.state.phase = "live"; this.state.loseInv = false; this.state.startPistol = false; this.noPickups = true;
      this.specIds = new Set(Array.isArray(options.spectators) ? options.spectators.slice(0, 12) : []); this.places = 4 + this.specIds.size; this.maxClients = this.places + 1;
    }
    const enabled = Array.isArray(options.weapons) ? options.weapons.filter(k => SPAWNABLE.includes(k)) : SPAWNABLE;
    this.enabled = enabled.length ? enabled : ["bandage"];
    this.isPublic = options.privacy === "public";
    this.allowed = new Set(); this.owner = null;
    this.setPrivate(true);
    this.accs = new Map(); this.prefs = new Map(); this.last = new Map(); this.reloads = new Map(); this.healStart = new Map();
    this.adren = new Map(); this.regens = new Map(); this.lastHurt = new Map(); this.fxCache = new Map(); this.umb = new Map();
    this.bubbles = new Map(); this.bubbleSafe = new Map(); // Canon à bulles : joueurs enfermés, et ceux qui sont à l'abri d'une nouvelle bulle
    this.bursts = new Map(); // un seul mouvement en attente par connexion
    this.history = new Map(); this.rtt = new Map(); this.dropInfo = new Map(); this.stuns = new Map(); this.burns = new Map(); this.charges = new Map();
    this.projs = new Map();
    registry.rooms.set(this.roomId, this);

    this.props = new Map();
    // ascenseurs : plancher et toit de chaque cabine (boîtes propres à la salle : les balles s'y arrêtent), à la hauteur de la cabine
    this.boxes = this.M.boxes;
    this.lifts = (this.M.data.lifts || []).map(L => {
      const x0 = L.x - L.w / 2, x1 = L.x + L.w / 2, z0 = L.z - L.d / 2, z1 = L.z + L.d / 2;
      const l = { L, x0, x1, z0, z1, y: L.stops[0], at: 0, to: 0, ph: "open", t: 0, next: 0, fl: { min: [x0, 0, z0], max: [x1, 0, z1], mat: "metal" }, rf: { min: [x0, 0, z0], max: [x1, 0, z1], mat: "metal" } };
      this.setLiftBoxes(l); return l;
    });
    if (this.lifts.length) this.boxes = maps.withBoxes(this.M, this.lifts.flatMap(l => [l.fl, l.rf]));
    // chariot élévateur et conteneur à soulever (Port, Conteneur) : boîtes mobiles propres à la salle
    this.state.vehicles = new MapSchema(); this.state.cargos = new MapSchema(); this.dynBoxes = [];
    for (const d of this.M.data.vehicles || []) { const V = new Vehicle(); Object.assign(V, { x: d.x, z: d.z, ry: d.ry }); this.state.vehicles.set(d.id, V); for (let i = 0; i < 2; i++) this.dynBoxes.push({ min: [0, 0, 0], max: [0, 0, 0], mat: "metal" }); }
    for (const d of this.M.data.cargos || []) { const C = new Cargo(); Object.assign(C, { x: d.x, z: d.z, ry: d.ry }); this.state.cargos.set(d.id, C); for (let i = 0; i < 4; i++) this.dynBoxes.push({ min: [0, 0, 0], max: [0, 0, 0], mat: "metal" }); }
    if (this.M.id==="metro") {
      this.metro=[Metro.car(1,this.dynBoxes),Metro.car(-1,this.dynBoxes)];
      this.metroEpoch=Date.now();
      for(const car of this.metro)Metro.update(car,0);
      this.onMessage("metroTime",(client,ms)=>{
        if(Number.isFinite(ms) && this.ready(client.sessionId,"metroTime",5000))
          client.send("metroTime",{ms,t:Date.now()-this.metroEpoch});
      });
    }
    if (this.dynBoxes.length) { this.boxes = maps.withBoxes(this.M, this.lifts.flatMap(l => [l.fl, l.rf]), this.dynBoxes); this.placeDyn(); }
    for (const c of this.M.data.crates || []) this.props.set(c.id, { type: "crate", x: c.x, y: c.lvl * 1.1, z: c.z, h: 1.1, alive: true, lvl: c.lvl });
    for (const b of this.M.data.barriers || []) this.props.set(b.id, { type: "barrier", x: b.x, y: b.y || 0, z: b.z, h: 0.9, alive: true, lvl: 0 });
    for (const g of this.M.data.barrels || []) this.props.set(g.id, { type: "barrel", x: g.x, y: g.y || 0, z: g.z, h: 0.95, alive: true, lvl: 0 });
    // murs cassables (planches, cloisons) : panneaux reliés à leurs voisins ; un morceau qui ne tient plus à rien tombe aussi
    this.walls = [];
    for (const b of this.M.data.boxes || []) if (b.brk) { const w = { type: "wall", x: (b.min[0] + b.max[0]) / 2, y: b.min[1], z: (b.min[2] + b.max[2]) / 2, h: b.max[1] - b.min[1], alive: true, lvl: 0, box: b, nb: [], fixed: false }; this.props.set(b.id, w); if(b.mat!=="glass")this.walls.push(w); }
    this.linkWalls();
    // portes : « vivante » = fermée (elle bloque) ; la moitié commence ouverte
    this.doorList = this.M.data.doors || [];
    for (const d of this.doorList) this.props.set(d.id, { type: "door", x: d.x, y: d.y || 0, z: d.z, h: d.h, alive: Math.random() < 0.5, lvl: 0, door: d });
    this.state.doors = this.doorList.map(d => this.props.get(d.id).alive ? "0" : "1").join("");
    // interrupteurs : zones électriques de la carte (« 1 » : courant, « 0 » : coupé)
    this.powerZones = (this.M.data.power || []).map(P => ({ P, on: true, until: 0, next: 0 }));
    this.state.power = this.powerZones.map(() => "1").join("");
    if (options.mode === "heist") this.heist = new Heist(this, options);
    this.secretP = this.heist ? null : secretSpot(this.M.data); // statuette dorée cachée (voir shared/secrets.js)
    this.alive = id => this.props.get(id)?.alive !== false;
    this.furniture=new Map();
    for(const [i,{k,x,y,z}] of (this.M.data.fixtures||[]).entries())
      this.furniture.set("fixed-"+i,{kind:k,x,y,z,rar:0,n:1,ammo:S.def(k).uses||0});
    if (!this.horde && !this.noPickups) for (let i = 0, n = Math.round(this.M.pickupCount * this.lootSpots().length / Math.max(1, this.M.spots.length)); i < n; i++) this.spawnPickup();
    this.npcs = new Map(); this.npcSeq = 0;
    if ((this.M.data.npcRoutes || []).length && !this.horde) for (let i = 0, n = this.M.data.habitants?.length ? 7 : 12; i < n; i++) this.spawnNpc();
    this.lines = []; if (!this.horde) for (const a of AMB.ACTORS[this.M.id] || []) this.spawnActor(a); // vie de la carte (fermier, file d'attente, clients…)
    COMMERCES.installe(this); // habitants des bâtiments et commerces (porte-monnaie de la partie)

    // mesure de charge : durée des ticks et retard de la boucle (visible dans /stats)
    this.perf = { n: 0, sum: 0, max: 0, lagMax: 0, last: Date.now() };
    this.setSimulationInterval(() => {
      const t0 = performance.now(), now = Date.now(), lag = now - this.perf.last - TICK; this.perf.last = now;
      this.tick();
      const ms = performance.now() - t0, P = this.perf;
      // Si le serveur bloque, deux tirs peuvent être lus au même tour de boucle.
      if (Math.max(lag, ms) >= 45) this.catchupUntil = Date.now() + TICK;
      P.n++; P.sum += ms; P.max = Math.max(P.max, ms); P.lagMax = Math.max(P.lagMax, lag);
    }, TICK);
    // avancement des quêtes en direct (quête épinglée, menu Quêtes) : statistiques renvoyées dès qu'elles changent (2 fois par seconde au plus)
    this.clock.setInterval(() => { for (const c of this.clients) { const acc = this.accs.get(c.sessionId); if (!acc) continue;
      const sig = JSON.stringify(acc.stats || {}) + "|" + (acc.coins || 0) + "|" + (acc.quests || []).length;
      if (c.userData?.progSig === sig) continue; (c.userData ||= {}).progSig = sig;
      const fields = { stats: acc.stats, coins: acc.coins || 0, quests: acc.quests, contracts: require("../shop").contractView(acc), pass: progression.passView(acc), weekly: progression.weeklyView(acc), skills: progression.skillsView(acc) };
      const delta = this.progressDelta(c, fields);
      if (Object.keys(delta).length) c.send("prog", delta); }
      for (const c of this.clients) { const acc = this.accs.get(c.sessionId), pops = acc && progression.takeXpPops(acc); if (pops) c.send("xp", { pops, pass: progression.passView(acc), cochons: progression.cochonsView(acc) }); } }, 500);
    // chaque minute passée en partie rapporte de l'XP de passe de combat
    this.clock.setInterval(() => { for (const c of this.clients) { const p = this.state.players.get(c.sessionId), acc = this.accs.get(c.sessionId); if (acc && p && !p.loading && !p.spec) this.notifyNews(c, progression.record(acc, "minute")); } }, 60000);
    // copie de sauvegarde régulière chez chaque joueur (statistiques, quêtes, déblocages)
    this.clock.setInterval(() => { for (const c of this.clients) { const acc = this.accs.get(c.sessionId), b = acc && accounts.backupSuite(acc, (c.userData ||= {}).copie ||= {}, c.sansPhoto); if (b) c.send("backup", b); } }, 30000);
    this.onMessage("backup:full", client => { const acc = this.accs.get(client.sessionId), now = Date.now(); if (!acc || now - (client.copieT || 0) < 5000) return; client.copieT = now; client.send("backup", accounts.backupOf(acc)); }); // le joueur n'a pas la bonne photo

    this.onMessage("ping", (client, t) => client.send("pong", t));
    this.onMessage("rtt", (client, m) => {
      const v = Number(typeof m === "object" && m ? m.ping : m); if (v >= 0 && v < 2000) this.rtt.set(client.sessionId, v);
      const w = Number(m && m.view); if (w >= 60 && w <= 400) (this.view ??= new Map()).set(client.sessionId, w);
    });
    this.onMessage("state", (client, m) => {
      const sid = client.sessionId, now = performance.now();
      let burst = this.bursts.get(sid);
      if (!burst) this.bursts.set(sid, burst = { at: -Infinity, pending: null });
      // 20 Hz normalement. Quand TCP livre un paquet de positions ensemble,
      // traiter la première immédiatement puis seulement la plus récente.
      if (now - burst.at < 12) { burst.pending = m; return; }
      burst.pending = null;
      burst.at = now;
      this.applyMovement(client, m);
    });
    this.onMessage("emote", (client, name) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || p.dead || !EMOTES.has(name) || !progression.canEmote(this.accs.get(client.sessionId), name)) return;
      p.emote = name; p.emoteSeq = (p.emoteSeq + 1) % 65535;
      this.notifyNews(client, progression.record(this.accs.get(client.sessionId), "emote"));
    });
    // ---- inventaire ----
    this.onMessage("inv:sel", (client, slot) => this.select(client.sessionId, Number(slot)));
    this.onMessage("inv:move", (client, m = []) => this.moveItem(client.sessionId, Number(m[0]), Number(m[1])));
    this.onMessage("inv:drop", (client, m) => (Array.isArray(m) ? this.dropSlot(client.sessionId, Number(m[0]), Number(m[1])) : this.dropSlot(client.sessionId, Number(m))));
    this.onMessage("inv:prefs", (client, prefs) => { if (prefs && typeof prefs === "object") this.prefs.set(client.sessionId, prefs); });
    this.onMessage("pickup", (client, id) => this.manualPickup(client, String(id)));
    // ---- tests en local uniquement (jamais sur le serveur en ligne) ----
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:give", (client, m = {}) => {
      const p = this.state.players.get(client.sessionId), i = Math.max(0, Math.min(4, Number(m.slot) || 0));
      if (!p || !S.def(m.kind)) return;
      this.setSlot(p, i, m.kind, Math.max(0, Math.min(S.R.length - 1, m.rar | 0)), null, m.n || 1, client.sessionId); p.sl = i; this.refreshWeapon(client.sessionId);
    });
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:airdrop", () => { this.dropAt = Date.now(); this.airdrop = null; }); // tests en local
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:event", (client, m = {}) => { if (Object.values(MAP_EVENTS).flat().includes(m.k)) this.mapEvent(m.k, Number.isFinite(m.s) ? m.s >>> 0 : undefined); }); // tests en local
    // ---- Décharge : établi, rambardes, C4 ----
    this.onMessage("dch:trap", client => this.horde?.placeTrap(client));
    this.onMessage("dch:buy", (client, m) => (m && typeof m === "object" ? this.horde?.buy(client, String(m.id), Number(m.slot)) : this.horde?.buy(client, String(m))));
    this.onMessage("dch:give", (client, m) => this.horde?.dropScrap(client, m));
    this.onMessage("dch:up", client => this.horde?.upgrade(client));
    this.onMessage("dch:wire",(client,g)=>this.horde?.wire(client,g));
    this.onMessage("dch:bar", (client, g) => this.horde?.barricade(client, g));
    this.onMessage("dch:exp", client => this.horde?.expand(client));
    this.onMessage("dch:det", client => this.horde?.detonate(client.sessionId));
    this.onMessage("dch:perk", (client, id) => this.horde?.pickPerk(client.sessionId, String(id)));
    this.onMessage("dch:reroll", client => this.horde?.rerollPerks(client.sessionId));
    this.onMessage("dch:refill", client => this.horde?.refillTurrets(client));
    this.onMessage("deploy", (client, m) => { this.flushMovement(client); this.onDeploy(client, m || {}); });
    this.onMessage("kick", client => { this.flushMovement(client); this.onKick(client); });
    // parade : fenêtre de 360 ms ; un coup au corps à corps (joueur ou zombie) qui tombe dedans est bloqué
    this.onMessage("parry", client => { const sid = client.sessionId, p = this.state.players.get(sid); if (!p || p.dead || p.stunned || !this.ready(sid, "parry", 600)) return; (this.parries ||= new Map()).set(sid, Date.now() + 360); this.broadcast("parryfx", { sid }, { except: client }); });
    // ---- tests en local : invincible, ferraille, vague, zombie précis (jamais sur le serveur en ligne) ----
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:dch", (client, m = {}) => {
      const p = this.state.players.get(client.sessionId), H = this.horde; if (!p || !H) return;
      if (m.god != null) p.god = !!m.god;
      if (m.scrap) p.scrap += Number(m.scrap) || 0;
      if (m.bench) this.state.dch.bench = Math.max(1, Math.min(5, Number(m.bench) || 1));
      if (m.wave) { H.queue = []; for (const Z of H.zs.values()) if (!Z.dead) H.kill(Z, null, "debug", "tr"); H.startWave(Number(m.wave), Date.now()); }
      if (m.spawn) { const Z = H.spawn(String(m.spawn), Date.now()); if (Z && m.near) { const a = Math.random() * 6.28; Z.x = p.x + Math.cos(a) * 6; Z.z = p.z + Math.sin(a) * 6; Z.side = "in"; Z.riseUntil = Date.now() + 300; } }
      if (m.win) H.finish(true);
      if (m.hold) { H.queue = []; for (const Z of H.zs.values()) if (!Z.dead) H.kill(Z, null, "debug", "tr"); this.state.dch.phase = "pause"; this.state.dch.until = Date.now() + 3600e3; }
      if (m.obj) { if (this.state.dch.phase !== "pause") { this.state.dch.phase = "pause"; this.state.dch.until = Date.now() + 22000; } if (H.obj) H.endObjective(false, null, Date.now()); H.startObjective(Date.now(), String(m.obj)); }
    });
    // ---- armes ----
    this.onMessage("bubble:pop", client => { const b = this.bubbles.get(client.sessionId); if (b && Date.now() >= b.free - 60) this.popBubble(client.sessionId, client.sessionId); });
    this.onMessage("reload", client => this.startReload(client.sessionId));
    this.onMessage("charge", client => this.charges.set(client.sessionId, Date.now()));
    this.onMessage("fire", (client, m) => { this.flushMovement(client); const shot = wire.readFire(m); if (shot && !this.state.players.get(client.sessionId)?.loading) this.onFire(client, shot); });
    // fin de l'écran de chargement : le joueur devient visible et touchable
    // tchat écrit : à tous, ou à son équipe dans les modes à manches
    const chatOk = CHAT.limiter();
    this.onMessage("chat", (client, m) => {
      const p = this.state.players.get(client.sessionId), text = CHAT.clean(m?.text); if (!p || !text) return;
      if (!chatOk(client.sessionId)) return client.send("toast", { type: "error", text: "Doucement : attends un peu avant d'envoyer un autre message." });
      const team = !!m.team && ["1v1", "2v2", "1v2"].includes(this.state.mode) && p.team >= 0 && !p.spec;
      const msg = { sid: client.sessionId, name: p.name, text, team: team ? 1 : 0, t: p.team };
      if (team) { for (const c of this.clients) if (this.state.players.get(c.sessionId)?.team === p.team) c.send("chat", msg); } else this.broadcast("chat", msg);
    });
    // ascenseurs : E dans la cabine = l'envoyer (2 arrêts : l'autre ; plus : tout en haut depuis le bas, sinon en bas) ;
    // E devant une porte palière = l'appeler à cet étage
    this.onMessage("lift", (client, id) => {
      const p = this.state.players.get(client.sessionId), l = this.lifts.find(q => q.L.id === String(id)), now = Date.now();
      if (!p || p.dead || p.spec || !l || l.ph !== "open" || now < l.next) return;
      if (Math.hypot(Math.max(l.x0 - p.x, 0, p.x - l.x1), Math.max(l.z0 - p.z, 0, p.z - l.z1)) > 3) return;
      const S = l.L.stops, inside = p.x > l.x0 && p.x < l.x1 && p.z > l.z0 && p.z < l.z1 && Math.abs(p.y - l.y) < 1.2;
      let to;
      if (inside) to = S.length === 2 ? 1 - l.at : l.at === 0 ? S.length - 1 : 0;
      else { to = S.reduce((b, y, i) => (Math.abs(y - p.y) < Math.abs(S[b] - p.y) ? i : b), 0); if (Math.abs(S[to] - p.y) > 1.5) return; }
      if (to === l.at) return;
      l.to = to; l.ph = "close"; l.t = now + 700; l.next = now + 1200;
      this.broadcast("lift", this.liftMsg(l));
    });
    // chariot élévateur : monter (place libre, à portée), conduire (positions validées), descendre
    this.onMessage("fkEnter", (client, id) => {
      const p = this.state.players.get(client.sessionId), V = this.state.vehicles.get(String(id));
      if (!p || p.dead || p.spec || p.down || p.stunned || !V || V.driver || [...this.state.vehicles.values()].some(o => o.driver === client.sessionId)) return;
      const s = FK.seat(V); if (Math.hypot(p.x - s.x, p.z - s.z) > 3 || Math.abs(p.y) > 2) return;
      V.driver = client.sessionId; V.t = Date.now(); p.skate = false;
    });
    this.onMessage("fkExit", client => this.releaseVehicle(client.sessionId));
    this.onMessage("fk", (client, m) => {
      const id = String(m?.id), V = this.state.vehicles.get(id); if (!V || V.driver !== client.sessionId) return;
      const x = Number(m.x), z = Number(m.z), ry = Number(m.ry), f = Number(m.f); if (![x, z, ry, f].every(Number.isFinite)) return;
      const now = Date.now(), dt = Math.max(0.03, (now - (V.t || now)) / 1000), H = this.M.half - 0.5;
      if (Math.hypot(x - V.x, z - V.z) > 10 * dt + 0.6 || Math.abs(x) > H || Math.abs(z) > H) return client.send("fkFix", { id, x: V.x, z: V.z, ry: V.ry, f: V.fork }); // trop vite ou hors carte
      V.t = now; V.x = x; V.z = z; V.ry = ry; V.fork = Math.max(0, Math.min(FK.FORK.max, f));
      this.cargoLogic(V, id); this.placeDyn();
    });
    // interrupteurs : couper / rétablir le courant d'une zone au tableau électrique (à portée de main)
    this.onMessage("power", (client, id) => {
      const p = this.state.players.get(client.sessionId), i = this.powerZones.findIndex(z => z.P.id === String(id)), Z = this.powerZones[i];
      if (!p || p.dead || p.spec || !Z || Date.now() < Z.next) return;
      const { x, y, z } = Z.P.sw; if (Math.hypot(x - p.x, z - p.z) > 2.6 || Math.abs(p.y + 1.35 - y) > 2) return;
      this.setPower(i, !Z.on, client.sessionId);
    });
    // portes : ouvrir / fermer (à portée de main) ; on ne referme pas sur quelqu'un
    this.onMessage("door", (client, id) => {
      const p = this.state.players.get(client.sessionId), pr = this.props.get(String(id)); if (!p || p.dead || p.spec || !pr || pr.type !== "door") return;
      if (Math.hypot(pr.x - p.x, pr.z - p.z) > 2.6 || Math.abs(p.y - pr.y) > 2) return;
      if (this.heist && !this.heist.door(client, String(id))) return;
      this.toggleDoor(String(id), client.sessionId, false);
    });
    // inspection d'arme : les autres joueurs voient l'animation (au plus une fois par seconde)
    this.onMessage("inspect", (client,m) => {
      const p = this.state.players.get(client.sessionId), now = Date.now(); if (!p || p.dead || p.spec) return;
      if (now < (client.inspNext || 0)) return; client.inspNext = now + 1000;
      this.broadcast("inspectfx", { sid: client.sessionId, mag: m?.mag===true }, { except: client });
    });
    if (this.M.id === "peniche") this.onMessage("dj", c => noce.demande(this, c.sessionId));
    if(this.M.id==="plage") this.onMessage("bar",client=>{
      const sid=client.sessionId,p=this.state.players.get(sid);
      if(!p || p.loading || p.dead || p.spec || this.state.mode!=="playground" || this.noPickups || Math.abs(p.x)>3.5 || p.z<0 || p.z>3.2 || p.y>1.6 || !this.ready(sid,"bar",20000)) return;
      const kind=["soda","coffee","shield_small"][Math.floor(Math.random()*3)];
      this.broadcast("serveDrink",{x:p.x,kind});
      this.clock.setTimeout(()=>this.drop(kind,0,1.2,.15,null,0,0,1),1150);
    });
    this.cracks=new Map();
    const syncMap = client => {
      for(const [id,hit] of this.cracks)if(this.alive(id))client.send("pane",hit);
      this.horde?.district?.sync(client);
      const missing=(this.M.data.fixtures||[]).map((_,i)=>"fixed-"+i).filter(id=>!this.furniture.has(id));
      if(missing.length)client.send("furniture",missing);
      if(this.lifts.length) client.send("lifts",this.lifts.map(l=>this.liftMsg(l)));
      client.send("matchRules",{names:this.nearNames,swap:this.swapAt ? this.swapAt-Date.now() : 0,power:this.state.power});
    };
    this.onMessage("syncMap",client=>{if(this.ready(client.sessionId,"syncMap",1000))syncMap(client);});
    this.loose = this.M.data.loose?.length ? new (require("../looseProps"))(this) : null;
    this.rotations = new (require("../rotations"))(this);
    this.onMessage("loaded", (client, m) => {
      client.compact = m?.wire === 1; client.sansPhoto = m?.photo === 1; const p = this.state.players.get(client.sessionId); if (p) p.loading = false;
      // Après une reconnexion, le jeu a tout reconstruit : lui redonner les objets détruits, ses atouts et son offre en cours.
      client.send("props", { destroyed: [...this.props].filter(([, pr]) => !pr.alive).map(([id]) => id) });
      this.horde?.syncPlayer(client, this.accs.get(client.sessionId));
      // coupé pendant l'écran de fin : il revoit son bilan, et suit l'équipe si elle est déjà repartie
      if (this.horde?.bilan) client.send("dch:end", this.horde.bilan);
      if (this.suite && registry.rooms.has(this.suite)) client.send("encore", { id: this.suite, retour: 1 });
      if (this.horde) for (const trap of this.horde.traps.values()) client.send("trap",trap);
      if (this.state.mutator) client.send("notice", { text: MX.mutators[this.state.mutator], color: "#ffd460" });
      if (this.dance && !this.swapAt && !p?.spec) this.swapAt = Date.now() + 30000;
      syncMap(client);
      this.heist?.sync(client);
      this.cochon?.sync(client);
      this.rotations.sync(client);
      if (this.metro) client.send("metroTime",{t:Date.now()-this.metroEpoch});
      this.loose?.sync(client);
      this.sweetSync(client); // flaques et nuages encore actifs
      if (this.state.mode === "lava" && this.lavaStart > Date.now()) client.send("lava", { in: this.lavaStart - Date.now() }); // arrivé pendant le compte à rebours

      if (this.heli && !this.heli.over()) client.send("mapevent", this.heli.sync()); // arrivé pendant son passage ou sa chute
      if (this.secretP) client.send("secret", { init: 1, found: !!this.accs.get(client.sessionId)?.stats?.secrets?.[this.M.id] }); // statuette déjà trouvée ?
    });
    this.onMessage("flame", (client, m) => { this.flushMovement(client); this.onFlame(client, m || {}); });
    this.onMessage("melee", (client, m) => { this.flushMovement(client); this.onMelee(client, m || {}); });
    this.onMessage("throw", (client, m) => { this.flushMovement(client); this.onThrow(client, m || {}); });
    // ---- soins (objet de l'emplacement actif) ----
    this.onMessage("heal:start", client => {
      const sid = client.sessionId, p = this.state.players.get(sid), it = p && p.inv[p.sl];
      if (!p || p.dead || p.spec || p.loading || p.stunned || this.bubbles.has(sid) || !it || !S.def(it.k)?.heal || it.n <= 0 || !S.healUseful(S.def(it.k).heal, p.hp, p.sh, p.ar, p.mhp)) return;
      p.healing = it.k; this.healStart.set(sid, { t: Date.now(), x: p.x, z: p.z, slot: p.sl, kind: it.k });
    });
    this.onMessage("heal:cancel", client => this.stopHeal(client.sessionId));
    // réapparaître à la demande (menu Échap) : compte comme une mort sans tueur
    this.onMessage("respawn:me", client => {
      const p = this.state.players.get(client.sessionId); if (!p || p.dead || p.spec || this.horde || this.heist) return;
      if (this.state.mode !== "playground" && this.state.phase !== "live") return;
      const now = Date.now(); if (now - (this.lastSelfRespawn?.get(client.sessionId) || 0) < 5000) return;
      (this.lastSelfRespawn ??= new Map()).set(client.sessionId, now);
      p.sh = 0; p.ar = 0; this.damage(client.sessionId, client.sessionId, 9999, "respawn", null, false);
    });
    // skate : monter / descendre (les autres voient la planche) ; figure réussie : statistique (au plus une toutes les 0,7 s)
    this.onMessage("skate", (client, on) => { const p = this.state.players.get(client.sessionId); if (p && !this.heist && !p.dead && !p.spec) p.skate = !!on; });
    this.onMessage("skatetrick", client => { const p = this.state.players.get(client.sessionId), now = Date.now(); if (!p || p.dead || !p.skate || now < (client.skNext || 0)) return; client.skNext = now + 700; this.notifyNews(client, progression.record(this.accs.get(client.sessionId), "skateTrick")); });
    // jetpack (touche dédiée) : 12 s de recharge, vérifiée ici ; les autres le voient grâce à jet (compteur)
    this.onMessage("jetpack", client => {
      const p = this.state.players.get(client.sessionId); if (!p || p.dead || p.down || p.stunned || this.heist) return;
      if (this.bubbles.has(client.sessionId)) return client.send("jetpack:no", 0);
      const now = Date.now(), last = (this.jets ??= new Map()).get(client.sessionId) || 0, cd = JETPACK_CD * (this.fxOf(client.sessionId)?.jetCd || 1);
      if (now - last < cd - 300) return client.send("jetpack:no", cd - (now - last));
      this.jets.set(client.sessionId, now); this.stopHeal(client.sessionId);
      p.jet = (p.jet + 1) % 65535; this.notifyNews(client, progression.record(this.accs.get(client.sessionId), "jetpack"));
      this.history.get(client.sessionId)?.push({ t: now, x: p.x, y: p.y, z: p.z, anim: "fall", down: false }); // grand saut autorisé
    });
    this.onMessage("heal:finish", client => {
      const sid = client.sessionId, p = this.state.players.get(sid), h = this.healStart.get(sid);
      if (!p || !p.healing || !h || p.dead) return;
      const H = S.def(h.kind).heal, it = p.inv[h.slot], fx = this.fxOf(sid) || {};
      if (Date.now() - h.t < H.time * (fx.healSpeed || 1) * 1000 - 200 || (!H.mobile && Math.hypot(p.x - h.x, p.z - h.z) > 0.5) || it.k !== h.kind) return this.stopHeal(sid);
      const g = S.healGain(H, p.hp, p.sh, p.ar, p.mhp, fx); p.hp += g.hp; p.sh += g.sh; p.ar += g.ar || 0;
      const share=this.horde?.perk(sid,"share");
      if(g.hp && share)for(const ally of this.state.players.values())
        if(ally!==p && !ally.dead && Math.hypot(ally.x-p.x,ally.y-p.y,ally.z-p.z)<=9)
          ally.hp=Math.min(ally.mhp||100,ally.hp+Math.round(.35*share*g.hp));
      if (H.boost) client.send("boost", { ...H.boost, time:H.boost.time*(fx.drinkTime||1) });
      if (H.jump) client.send("jumpboost", { k: H.jump.k, ms: H.jump.time * (fx.sodaTime || 1) * 1000 });
      if (H.adren) { // adrénaline : dégâts subis ÷ 2, dégâts infligés × 1,2 ; la super empêche de descendre sous 1 PV
        const A = H.adren, now = Date.now(), cur = this.adren.get(sid), on = cur && cur.until > now, k = on ? Math.max(cur.k, A.k) : A.k;
        const until = Math.max(on ? cur.until : 0, now + A.time * (fx.adrenTime || 1) * 1000);
        this.adren.set(sid, { until, k, take: A.take, deal: A.deal, floor: k >= 2 }); p.adr = k;
        client.send("adren", { k, ms: until - now });
      }
      if (H.roid && this.horde) this.horde.roid(sid, H.roid);
      this.sweetHeal(sid, p, H, client); // sorbet, bonbon acidulé, thé à partager, porte-bonheur
      if (H.regen) { // un deuxième soin lent s’ajoute au premier, et le bonus de soin allonge la durée (il était perdu)
        const R = H.regen, cur = this.regens.get(sid), rate = Math.max(R.amount / R.time * (fx.slowHeal || 1), cur?.rate || 0), left = Math.round(R.amount * (fx.healPower || 1)) + (cur && cur.until > Date.now() ? cur.left : 0), ms = Math.ceil(left / rate * 1000) + 100;
        this.regens.set(sid, { until: Date.now() + ms, left, rate, acc: 0 }); client.send("regen", { ms, n: +rate.toFixed(1) });
      }
      it.n--; if (it.n <= 0) this.clearSlot(p, h.slot);
      p.healsUsed++; this.stopHeal(sid); this.refreshWeapon(sid);
      this.broadcast("healed", { sid, kind: h.kind });
      this.notifyNews(client, progression.record(this.accs.get(sid), "heal", { kind: h.kind, shield: g.sh }));
    });
    if (options.mode === "cochon") this.cochon = new AttrapeCochon(this); // en dernier : il remplace certains messages de la salle
  }

  // =====================================================================
  //  Inventaire
  // =====================================================================
  statsFor(sid, kind, rar) {
    const acc = this.accs.get(sid);
    return S.stats(kind, rar, acc ? S.activeMods(kind, acc.mods, acc.unlocked && acc.unlocked.mods) : [], this.fxOf(sid));
  }
  /** Effets de l'arbre de compétences du joueur (gardés en cache tant que ses rangs ne changent pas). */
  fxOf(sid) {
    const acc = this.accs.get(sid); if (!acc) return null;
    // refreshAccount invalide ce cache lors d'un achat ou d'une réinitialisation.
    if (!this.fxCache.has(sid)) this.fxCache.set(sid, SK.skillFx(acc.skills?.levels || {}));
    return this.fxCache.get(sid);
  }
  /** PV max selon les compétences (le joueur garde ses PV actuels, plafonnés). */
  applyMaxHp(sid, full) { const p = this.state.players.get(sid); if (!p) return; p.mhp = Math.min(200, 100 + (this.fxOf(sid)?.maxHp || 0) + (this.horde?.bonusHp(sid) || 0)); if (full) p.hp = p.mhp; else p.hp = Math.min(p.hp, p.mhp); }
  magOf(sid, kind, rar) { const s = this.statsFor(sid, kind, rar); return s && s.mag ? s.mag : 0; }
  clearSlot(p, i) { const it = p.inv[i]; it.k = ""; it.r = 0; it.a = 0; it.n = 0; }
  setSlot(p, i, kind, rar, ammo, n, sid) {
    const it = p.inv[i]; it.k = kind; it.r = rar; it.n = n || 1;
    const capacity = S.def(kind)?.uses || this.magOf(sid, kind, rar);
    it.a = ammo == null ? capacity : Math.min(ammo, capacity || ammo);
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
    if (this.heist) { if (!p.spec) this.heist.kit(p, sid); this.refreshWeapon(sid); return; }
    if (this.knives && !p.spec) { this.setSlot(p, 0, "knife", 0, null, 1, sid); p.sl = 0; }
    else if (this.dance && !p.spec) { this.setSlot(p, 0, MX.dance[this.danceSlot], this.danceRar, null, 1, sid); p.sl = 0; }
    else if (this.horde) { this.setSlot(p, 0, "pistol", 0, null, 1, sid); this.setSlot(p, 1, "bandage", 0, null, 2 + this.horde.metaOf(sid, "kit"), sid); p.sl = 0; }
    else if (this.state.mode === "escalade") { if (!p.spec) { this.setSlot(p, 0, this.order[Math.min(p.gg, this.order.length - 1)], this.ggRarity(p), null, 1, sid); p.sl = 0; } }
    else if (this.state.mode === "lava") { if (this.state.startPistol) { this.setSlot(p, 0, "pistol", 0, null, 1, sid); p.sl = 0; } }
    else if (this.state.mode !== "playground") { if (!p.spec) { this.setSlot(p, 0, "deagle", 0, null, 1, sid); p.sl = 0; } }
    else if (this.state.startPistol) { this.setSlot(p, 0, "pistol", 0, null, 1, sid); p.sl = 0; }
    const fx = this.fxOf(sid); // compétence « Trousse de départ »
    if (!this.knives && fx && fx.startKit && this.state.mode === "playground") {
      const give = (kind, n) => { const pl = this.placeFor(p, sid, kind); if (pl && !pl.stack) this.setSlot(p, pl.i, kind, 0, null, n, sid); };
      give("bandage", 1); if (fx.startKit >= 2) give("shield_small", 1);
    }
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
    if (this.horde?.isRoid(sid)) slot = -1; // stéroïdes : uniquement les poings
    p.sl = slot; this.reloads.delete(sid); this.charges.delete(sid); this.stopHeal(sid); this.refreshWeapon(sid);
  }
  moveItem(sid, a, b) {
    const p = this.state.players.get(sid); if (!p || !(a >= 0 && a < 5 && b >= 0 && b < 5) || a === b) return;
    const A = p.inv[a], B = p.inv[b], t = { k: A.k, r: A.r, a: A.a, n: A.n };
    A.k = B.k; A.r = B.r; A.a = B.a; A.n = B.n; B.k = t.k; B.r = t.r; B.a = t.a; B.n = t.n;
    if (p.sl === a) p.sl = b; else if (p.sl === b) p.sl = a;
    const moved = s => s === a || s === b, rl = this.reloads.get(sid), hs = this.healStart?.get(sid);
    if (rl && moved(rl.slot)) this.reloads.delete(sid); // seulement si c'est l'arme rechargée (ou le soin en cours) qui bouge
    if (hs && moved(hs.slot)) this.stopHeal(sid);
    this.refreshWeapon(sid);
  }
  /** Point de chute devant le joueur : d mètres (0,9 à 3,4), ramené à ses pieds si un mur ou un vide l'empêche. */
  dropSpot(p, d) {
    const near = [p.x + Math.sin(p.ry) * 0.9, p.y, p.z + Math.cos(p.ry) * 0.9]; if (!(d > 0.9)) return near;
    const r = Math.min(3.4, d), x = p.x + Math.sin(p.ry) * r, z = p.z + Math.cos(p.ry) * r, y = this.groundBelow(x, p.y + 0.6, z);
    if (!Number.isFinite(y) || Math.abs(y - p.y) > 1.3 || this.M.inHole(x, z) || C.blocked([p.x, p.y + 1, p.z], [x, p.y + 1, z], this.boxes, this.alive)) return near;
    return [x, y, z];
  }
  dropSlot(sid, slot, far) {
    if (this.knives || this.noPickups) return;
    const p = this.state.players.get(sid); if (!p || p.dead || !(slot >= 0 && slot < 5) || !p.inv[slot].k) return;
    const it = p.inv[slot], at = this.dropSpot(p, far);
    this.drop(it.k, at[0], at[1], at[2], sid, it.r, it.a, it.n);
    this.clearSlot(p, slot); if (p.sl === slot) { this.reloads.delete(sid); this.charges?.delete(sid); }
    if (this.healStart?.get(sid)?.slot === slot) this.stopHeal(sid);
    this.refreshWeapon(sid);
  }

  // =====================================================================
  //  Objets au sol
  // =====================================================================
  lavaSpots() {
    const floor=this.state.lava+.06;
    if(!this.lavaPlatforms) {
      const platforms=this.lavaPlatforms=[];
      for (const {min:a,max:b,id} of this.M.boxes) {
        const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,y=b[1];
        if(id || b[0]-a[0]<1.8 || b[2]-a[2]<1.8 || Math.max(Math.abs(x),Math.abs(z))>=this.M.half) continue;
        if(!this.M.boxes.near(x-.5,z-.5,x+.5,z+.5).some(c=>c.max[1]>y+.01 && c.min[1]<y+2 && c.min[0]<x+.5 && c.max[0]>x-.5 && c.min[2]<z+.5 && c.max[2]>z-.5)) platforms.push([x,y+.04,z]);
      }
    }
    return this.M.spots.concat(this.lavaPlatforms).filter(s=>s[1]>floor && s[1]<floor+4.5);
  }
  /** En 1v1, rien n’apparaît derrière la barrière : un objet ramassé reviendrait hors de portée et la zone se viderait. */
  lootSpots() {
    const B = this.state.bounds; if (!B) return this.M.spots;
    return this.zoneSpots ||= this.M.spots.filter(s => Math.max(Math.abs(s[0]), Math.abs(s[2])) < B - 0.8);
  }
  spawnPickup() {
    const pool = this.enabled.map(k => ({ k, w: S.W[k].spawn })).filter(x => x.w > 0);
    let t = Math.random() * pool.reduce((a, x) => a + x.w, 0), kind = pool[0].k;
    for (const x of pool) { if ((t -= x.w) < 0) { kind = x.k; break; } }
    const used = new Set([...this.state.pickups.values()].map(p => `${p.x},${p.z}`));
    const points = this.state.mode==="lava" ? this.lavaSpots() : this.lootSpots();
    const free = points.filter(s => !used.has(`${s[0]},${s[2]}`));
    const s = free[Math.floor(Math.random() * free.length)]; if (!s) return;
    const D = S.def(kind), rar = S.rollRarity(kind);
    const n = D.rotation ? D.stack : (D.stack || 1) > 1 ? Math.min(D.stack, 1 + Math.floor(Math.random() * (D.cat === "heal" ? 3 : 2))) : 1;
    this.state.pickups.set("p" + Math.random().toString(36).slice(2, 9), new Pickup(kind, s[0], s[1], s[2], rar, D.mag ? 65535 : 0, n));
  }
  drop(kind, x, y, z, bySid, rar = 0, ammo = 0, n = 1) {
    const l = this.lifts?.length && this.liftAt(x, z, 0.3);
    if (l) { // jamais dans une cabine (elle repartirait sans l'objet) : sur le palier de l'arrêt le plus proche
      const S = l.L.stops, f = l.L.face; y = S[S.reduce((b, sy, k) => (Math.abs(sy - y) < Math.abs(S[b] - y) ? k : b), 0)];
      if (f[0]) x = (f[0] < 0 ? l.x0 : l.x1) + f[0] * 0.9; else z = (f[1] < 0 ? l.z0 : l.z1) + f[1] * 0.9;
    }
    if (kind === "boomerang" && ammo < 1) ammo = 1; // lâché pendant qu'il vole : il serait inutilisable
    const id = "d" + Math.random().toString(36).slice(2, 9);
    this.state.pickups.set(id, new Pickup(kind, x, y, z, rar, ammo, n || 1));
    this.dropInfo.set(id, { by: bySid, t: Date.now() });
    return id;
  }
  takePickup(sid, id, pk, slot, stack) {
    const p = this.state.players.get(sid);
    if (stack) { const it = p.inv[slot], room = (S.def(pk.kind).stack || 1) - it.n, take = Math.min(room, pk.n); it.n += take; pk.n -= take; if (pk.n > 0) { this.broadcast("pickup", { sid, kind: pk.kind, rar: pk.rar, x: pk.x, y: pk.y, z: pk.z }); return; } }
    else this.setSlot(p, slot, pk.kind, pk.rar, pk.ammo === 65535 ? null : pk.ammo, pk.n, sid);
    if(this.furniture?.delete(id))this.broadcast("furniture",[id]);
    else {this.state.pickups.delete(id); this.dropInfo.delete(id);}
    if (id.startsWith("p")) this.clock.setTimeout(() => this.spawnPickup(), 11000 + Math.random() * 7000);
    if (this.horde?.isRoid?.(sid)) p.sl = -1; // stéroïdes : les poings restent en main
    else if (p.sl < 0 || !p.inv[p.sl].k) p.sl = slot;
    this.refreshWeapon(sid);
    this.broadcast("pickup", { sid, kind: pk.kind, rar: pk.rar, x: pk.x, y: pk.y, z: pk.z });
  }
  /** Ramassage automatique : soins et grenades s'empilent ; une arme seulement si on n'a pas déjà la même et qu'il reste une place. */
  autoPickup(sid, p) {
    if (this.noPickups) return;
    const now = Date.now(), radius2 = (1.3 * (this.fxOf(sid)?.pickup || 1)) ** 2;
    for (const [id, pk] of this.state.pickups) {
      const dx = pk.x - p.x, dz = pk.z - p.z;
      if (dx * dx + dz * dz > radius2 || Math.abs(pk.y - p.y) > 1.0) continue;
      const di = this.dropInfo.get(id); if (di && di.by === sid && now - di.t < 2500) continue;
      if (pk.kind === "scrap") { if (di?.by === sid) continue; this.horde?.takeScrap(sid, p, id, pk); break; } // son propre tas : seulement avec la touche
      if (this.prefs.get(sid)?.auto === false) continue; // ramassage automatique coupé par le joueur : seulement avec la touche
      const D = S.def(pk.kind); if (!D) continue;
      if (!D.heal && D.cat !== "throw" && [...p.inv].some(it => it.k === pk.kind && it.n >= (D.stack || 1))) continue; // déjà la même arme : rien ne bouge dans l'inventaire
      const pl = this.placeFor(p, sid, pk.kind); if (!pl) continue;
      this.takePickup(sid, id, pk, pl.i, pl.stack);
      break;
    }
  }
  /** Ramassage avec la touche Interagir : si l'inventaire est plein, l'objet remplace celui de l'emplacement actif. */
  manualPickup(client, id) {
    if (this.noPickups) return;
    const sid = client.sessionId, p = this.state.players.get(sid), pk = this.furniture?.get(id) || this.state.pickups.get(id);
    if (!p || p.dead || p.spec || p.loading || !pk) return;
    if (Math.hypot(pk.x - p.x, pk.z - p.z) > 1.9 * (this.fxOf(sid)?.pickup || 1) || Math.abs(pk.y - p.y) > 1.0) return;
    const fixed = this.furniture?.has(id);
    if(fixed && C.blocked([p.x,p.y+1.38,p.z],[pk.x,pk.y+1.33,pk.z],this.boxes,this.alive))return;
    if (pk.kind === "scrap") return this.horde?.takeScrap(sid, p, id, pk);
    const pl = this.placeFor(p, sid, pk.kind);
    if (pl) return this.takePickup(sid, id, pk, pl.i, pl.stack);
    const prefs = this.prefs.get(sid) || {}, pref = prefs[S.def(pk.kind).cat];
    const slot = p.sl >= 0 ? p.sl : Number.isInteger(pref) && pref >= 0 ? pref : 0;
    const old = p.inv[slot];
    // Le comptoir ou le meuble reste solide après l'échange.
    if (old.k) this.drop(old.k, fixed?p.x:pk.x, fixed?p.y:pk.y, fixed?p.z:pk.z, sid, old.r, old.a, old.n);
    this.clearSlot(p, slot); p.sl = slot; this.reloads.delete(sid); this.charges?.delete(sid);
    if (p.healing) this.stopHeal(sid); // le soin en cours vient d'être posé par terre
    this.takePickup(sid, id, pk, slot, false);
  }

  // =====================================================================
  //  Déplacements, présence
  // =====================================================================
  applyMovement(client, m) {
    this.onState(client, wire.readState(m));
  }
  flushMovement(client) {
    const b = this.bursts.get(client.sessionId);
    if (b?.pending) {
      const m = b.pending; b.pending = null;
      this.applyMovement(client, m);
    }
  }
  onBeforePatch() {
    for (const client of this.clients) {
      this.flushMovement(client);
      // Les deltas Colyseus sont ordonnés et indispensables. Si la file TCP
      // reste bloquée, seule cette connexion repartira sur un état complet.
      const ws = client.ref;
      if (ws?.bufferedAmount > 512 * 1024) {
        client.blockedSince ??= Date.now();
        if (Date.now() - client.blockedSince > 3000 && ws.readyState === 1) ws.terminate();
      } else client.blockedSince = null;
    }
  }

  shotFx(message) {
    // Les traînées tardives sont inutiles. Conserver les dégâts et l'état.
    const except = [];
    // Le tireur voit déjà le départ. Sur un impact de zombie, zh donne
    // l'impact et les dégâts. Conserver les rebonds et les impacts de décor.
    const predicted = this.horde && message.ends.length > 0 &&
      message.ends.every(e => e.h === "p") && S.def(message.w)?.arch !== "ricochet";
    let legacy = false;
    for (const c of this.clients) {
      if (c.ref?.bufferedAmount > 32 * 1024 || (predicted && c.compact && c.sessionId === message.sid)) except.push(c);
      else if (!c.compact) legacy = true;
    }
    this.broadcast("shot", legacy ? message : wire.shot(message), { except });
  }

  onState(client, m) {
    const sid = client.sessionId, p = this.state.players.get(sid);
    if (!p || p.dead || p.spec) return;
    if (this.state.phase === "countdown" || this.heist?.frozenPlayer(sid)) { p.ry = Number(m.ry) || p.ry; return; } // compte à rebours : on ne bouge pas
    const x = Number(m.x), y = Number(m.y), z = Number(m.z);
    if (![x, y, z].every(Number.isFinite)) return;
    if (Math.hypot(x - p.x, z - p.z) > 20) return client.send("correct", { x: p.x, y: p.y, z: p.z });
    const bub = this.bubbles?.get(sid);
    if (bub && Math.hypot(x - bub.x, z - bub.z) > 3.5) return client.send("correct", { x: p.x, y: p.y, z: p.z }); // enfermé : il flotte sur place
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
    if (this.secretP) this.checkSecret(client, sid, p);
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
    this.horde?.forTargets(fn);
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
  /** Personnage de la carte : action sur place, trajet avec pauses, ou personne dans une file qui avance en bloc. */
  spawnActor(def, line = null, idx = 0) {
    const id = "a" + (++this.npcSeq), s = new Npc();
    if (def.line) { // file : on crée le groupe, puis ses personnes
      if (!line) { const L = { def, pts: def.line.path, s: 0, phase: "wait", until: Date.now() + def.line.wait * 1000, moved: 0, people: [] };
        L.len = []; let acc = 0; for (let i = 0; i < L.pts.length; i++) { L.len.push(acc); const a = L.pts[i], b = L.pts[(i + 1) % L.pts.length]; acc += Math.hypot(b[0] - a[0], b[1] - a[1]); } L.total = acc;
        this.lines.push(L); for (let i = 0; i < def.line.n; i++) this.spawnActor(def, L, i); return; }
      Object.assign(s, { skin: def.skins[idx % def.skins.length], anim: "queue" });
      this.state.npcs.set(id, s); const n = { s, kind: "line", line, idx, def, panic: 0, vx: 0, vz: 0 }; this.npcs.set(id, n); line.people[idx] = id; this.placeInLine(n); return;
    }
    Object.assign(s, { skin: def.skin || "default", w: def.w || "", prop: def.prop || "" });
    if (def.at) {
      const [x, z] = def.fixe ? def.at : AMB.freeSpot(this.M, def.at[0], def.at[1], def.at[2] || 0);
      Object.assign(s, { x, z, y: def.at[2] || 0, ry: def.ry || 0, anim: def.act || "idle" });
      this.state.npcs.set(id, s); this.npcs.set(id, { s, kind: "act", act: def.act, def, panic: 0, vx: 0, vz: 0 });
    } else {
      const r = def.route, p = r[0];
      Object.assign(s, { x: p[0], z: p[1], y: p[2] || 0, anim: def.act || "walk" });
      this.state.npcs.set(id, s); this.npcs.set(id, { s, kind: "walker", route: r.map(q => [q[0], q[1], q[2] || 0, q[3] || 0, q[4] || "", q[5]]), next: 1 % r.length, speed: def.speed || 1.1, act: def.act || "", def, panic: 0, vx: 0, vz: 0, waitUntil: 0 });
    }
  }
  /** Point et direction à une distance donnée le long du trajet d'une file (bouclé). */
  linePoint(L, d) {
    d = ((d % L.total) + L.total) % L.total; let i = 0; while (i < L.pts.length - 1 && L.len[i + 1] <= d) i++;
    const a = L.pts[i], b = L.pts[(i + 1) % L.pts.length], seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (d - L.len[i]) / seg;
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(b[0] - a[0], b[1] - a[1]), i, k, seg };
  }
  placeInLine(n) {
    const L = n.line, gap = L.def.line.gap, p = this.linePoint(L, L.s - n.idx * gap), s = n.s;
    s.x = +p.x.toFixed(2); s.z = +p.z.toFixed(2); s.y = 0; s.ry = +p.ry.toFixed(2);
    if (Date.now() < n.panic) { s.anim = "cower"; return; }
    // arrêtée sur un point avec une action (fouille au portique, attente au tapis) : on fait l'action
    const at = L.pts.findIndex(q => q[4] && Math.hypot(q[0] - p.x, q[1] - p.z) < 0.55);
    s.anim = L.phase === "move" ? "walk" : at >= 0 ? L.pts[at][4] : "queue";
  }
  stepLines(now, dt) {
    for (const L of this.lines) {
      const D = L.def.line;
      if (L.phase === "wait" && now >= L.until) { L.phase = "move"; L.moved = 0; }
      if (L.phase === "move") { const v = 1.0 * dt; L.s += v; L.moved += v; if (L.moved >= D.step) { L.phase = "wait"; L.until = now + D.wait * 1000 * (0.8 + Math.random() * 0.4); } }
      for (const id of L.people) { const n = id && this.npcs.get(id); if (n && !n.s.dead && !n.trail && !n.holder) this.placeInLine(n); }
    }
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
    if (this.lines.length) this.stepLines(now, dt);
    for (const [id, n] of this.npcs) {
      const s = n.s; if (s.dead) continue;
      if (n.holder && street.carry(this,n,id)) continue;
      if (street.back(n,dt,now) || n.kind === "line") continue;
      if (n.kind === "act") { const a = now < n.panic ? "cower" : n.act; if (s.anim !== a) s.anim = a; n.vx = n.vz = 0; continue; }
      if (n.kind === "walker") { // trajet : pauses (vitrine, téléphone…), fuite en courant si on tire à côté
        const run = now < n.panic;
        if (!run && now < n.waitUntil) { n.vx = n.vz = 0; continue; }
        const p = n.route[n.next], dx = p[0] - s.x, dz = p[1] - s.z, d = Math.hypot(dx, dz), v = run ? 4.2 : n.speed;
        if (d < 0.3) {
          n.next = (n.next + (n.dir || 1) + n.route.length) % n.route.length;
          if (!run && p[3] > 0) { n.waitUntil = now + p[3] * 1000 * (0.8 + Math.random() * 0.5); s.anim = p[4] || (p[3] >= 2 && !n.act && Math.random() < .27 ? "phone" : "idle"); if (p[5] != null) s.ry = p[5]; n.vx = n.vz = 0; }
          continue;
        }
        const k = Math.min(d, v * dt) / d; n.vx = dx * k / dt; n.vz = dz * k / dt;
        s.x = +(s.x + dx * k).toFixed(2); s.z = +(s.z + dz * k).toFixed(2); s.y = p[2] || 0; s.ry = +Math.atan2(dx, dz).toFixed(2);
        const a = run ? "run" : n.act || "walk"; if (s.anim !== a) s.anim = a; continue;
      }
      if (n.mode) { if (n.mode === "sleep" && now < n.panic) { n.mode = "shiver"; s.anim = "shiver"; } n.vx = n.vz = 0; continue; } // à l'abri / au lit : ne bouge pas (réveillé par un tir : se recroqueville)
      const run = now < n.panic, p = n.route[n.next], dx = p[0] - s.x, dz = p[1] - s.z, d = Math.hypot(dx, dz), v = run ? 4.4 : n.speed;
      if (d < 0.3) { n.next = (n.next + (n.dir || 1) + n.route.length) % n.route.length; continue; }
      const k = Math.min(d, v * dt) / d; n.vx = dx * k / dt; n.vz = dz * k / dt;
      s.x = +(s.x + dx * k).toFixed(2); s.z = +(s.z + dz * k).toFixed(2); s.y = p[2] || 0; s.ry = +Math.atan2(dx, dz).toFixed(2);
      const a = run ? "run" : "walk"; if (s.anim !== a) s.anim = a;
    }
  }
  damageNpc(attackerSid, id, amount, weapon, impulse, head) {
    const n = this.npcs.get(id); if (!n || n.s.dead || amount <= 0) return;
    n.s.hp = Math.max(0, n.s.hp - amount); n.panic = Date.now() + 6000;
    // Une rafale ne doit pas faire sauter plusieurs étapes ni traverser un mur.
    if (n.route && !n.mode && Date.now() >= (n.turnAfter || 0)) {
      n.turnAfter = Date.now() + 1200;
      if (Math.random() < 0.5) {
        n.dir = -(n.dir || 1);
        n.next = (n.next + n.dir + n.route.length) % n.route.length;
      }
    }
    this.broadcast("hit", { target: "npc:" + id, attacker: attackerSid, amount, weapon: head ? "headshot" : weapon, impulse });
    if (n.s.hp > 0) return;
    if (n.holder) street.release(this,n);
    n.s.dead = true; n.s.anim = "dead";
    const a = this.state.players.get(attackerSid);
    if (a) this.notifyNews(this.clientOf(attackerSid), progression.record(this.accs.get(attackerSid), "npcKill"));
    this.broadcast("npcKill", { id, by: a ? a.name : "", impulse, weapon });
    this.clock.setTimeout(() => { if (n.home) this.usedHomes?.delete(n.home); this.state.npcs.delete(id); this.npcs.delete(id); }, 9000);   // le corps disparaît
    if (n.kind === "line") this.clock.setTimeout(() => this.spawnActor(n.def, n.line, n.idx), 20000);       // la personne revient dans la file
    else if (n.habitant) return; // les habitants reviennent d’eux-mêmes (src/shops.js) : sinon ils seraient deux au même endroit
    else if (n.def) this.clock.setTimeout(() => this.spawnActor(n.def), 20000);                            // le personnage de la carte revient
    else this.clock.setTimeout(() => this.spawnNpc(), 15000);                                          // un autre passant arrive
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
  // Une extrapolation à partir de la vitesse courante se trompe de côté
  // lorsque le PNJ fait demi-tour sous les tirs. Conserver 12 pas réels.
  rememberNpcs(now) {
    for (const n of this.npcs.values()) {
      if (n.s.dead || ((n.kind === "act" || n.mode) && !n.holder && !n.trail)) { if (n.history) n.history = null; continue; }
      const h = n.history ??= [];
      const point = h.length === 12 ? h.shift() : {};
      point.t = now; point.x = n.s.x; point.y = n.s.y; point.z = n.s.z; point.ry = n.s.ry;
      h.push(point);
    }
  }
  npcAt(n, time) {
    const h = n.history;
    if (!h?.length) return n.s;
    for (let i = h.length - 1; i >= 0; i--) {
      const a = h[i];
      if (time < a.t) continue;
      const b = h[i + 1];
      if (!b) return a;
      const k = (time - a.t) / Math.max(1, b.t - a.t);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, ry: a.ry };
    }
    return h[0];
  }
  targetsFor(sid, vt, zt) {
    if (this.horde) { const targets = []; this.horde.hitTargets(sid, targets, zt); return targets; }
    if (this.heist) { const targets = []; this.heist.hitTargets(sid, targets); return targets; }
    const out = [], rw = this.rewindFor(sid), seen = new Map();
    if (Array.isArray(vt)) for (const e of vt.slice(0, 32)) if (Array.isArray(e) && typeof e[0] === "string") seen.set(e[0], Number(e[1]) >>> 0);
    this.state.players.forEach((t, tsid) => { if (tsid !== sid && !t.dead && !t.loading) { const hb = C.hitboxes((seen.has(tsid) && this.posAtTs(tsid, seen.get(tsid))) || this.posAt(tsid, rw)); if (this.state.mutator === "heads") hb.hr = 0.385; out.push({ sid: tsid, hb }); } });
    // Aller-retour du tireur + lissage visuel des PNJ (~100 ms), plafonné.
    const at = Date.now() - Math.min(280, (this.rtt.get(sid) ?? 80) + 100);
    for (const [id, n] of this.npcs) if (!n.s.dead && n.holder !== sid) {
      const p = this.npcAt(n, at);
      const anim = n.holder || n.trail ? n.s.anim === "crouch" ? "crouch" : "walk" : n.mode === "sleep" ? "prone" : n.mode === "shiver" || n.s.anim === "cower" || AMB.CROUCHED.has(n.s.anim) || n.s.anim === "sit" ? "crouch" : "walk";
      out.push({ sid: "npc:" + id, hb: C.hitboxes({ x: p.x, y: p.y, z: p.z, anim, ry: p.ry + (n.mode === "sleep" && !n.trail ? Math.PI : 0) }) });
      if (n.holder) Object.assign(out[out.length-1].hb,{r:.58,y1:p.y+(n.s.anim==="crouch"?1.05:1.58),hr:.29});
    }
    return out;
  }

  // =====================================================================
  //  Armes
  // =====================================================================
  activeItem(sid) {
    const p = this.state.players.get(sid);
    if (!p || p.dead || p.stunned || this.bubbles?.has(sid) || this.state.phase === "countdown") return null;
    const it = p.sl >= 0 ? p.inv[p.sl] : null;
    return it && it.k ? { p, it, D: S.def(it.k), st: this.statsFor(sid, it.k, it.r) } : null;
  }
  ready(sid, key, cd) {
    const now = Date.now(), id = sid + key, last = this.last.get(id) || 0;
    // Une rafale régulière peut arriver avec 30 ms de retard puis 30 ms
    // d'avance. Absorber cet écart sans accélérer la cadence soutenue.
    if ((key === "fire" || key === "flame" || key === "melee") && cd <= 350) {
      const next = last + cd;
      if (now < next - Math.min(45, cd * 0.42)) return false;
      const stalled = now <= this.catchupUntil || now - this.perf?.last > TICK + 45;
      const credit = stalled ? cd : Math.min(30, cd * 0.20);
      this.last.set(id, last ? Math.max(next, now - credit) : now);
    } else {
      if (now - last < cd * 0.85) return false;
      this.last.set(id, now);
    }
    return true;
  }
  validOrigin(p, o) { return o.every(Number.isFinite) && Math.hypot(o[0] - p.x, o[1] - (p.y + 1.2), o[2] - p.z) < 2.6; }
  vec(v) { return [Number(v && v.x), Number(v && v.y), Number(v && v.z)]; }
  norm(d) { const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }

  startReload(sid) {
    const a = this.activeItem(sid); if (!a || !a.st.mag || a.st.reloadMode === undefined) return;
    if (a.it.a >= a.st.mag || this.reloads.has(sid) || (this.heist && !this.heist.canReload(sid))) return;
    const now = Date.now(), st = a.st, comp = Math.min(150, (this.rtt.get(sid) || 80) / 2), zest = this.zestOf(sid);
    if (zest !== 1) { st.reload *= zest; if (st.shellTime) st.shellTime *= zest; } // bonbon acidulé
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
    if (!["hitscan", "ricochet", "projectile", "charge", "pulse", "bow"].includes(st.arch) || (this.heist && !this.heist.canFire(sid))) return;
    const rl = this.reloads.get(sid);
    if (rl && rl.mode !== "shell" && Date.now() >= rl.end - 220) { it.a = this.heist ? this.heist.reloaded(sid, it, rl.mag) : rl.mag; this.reloads.delete(sid); }
    if (!this.vec(Array.isArray(m.d) ? m.d[0] : m.d).every(Number.isFinite)) return; // direction illisible : ni balle perdue, ni projectile fantôme
    if (it.a <= 0 || !(st.spin ? this.spinReady(sid, st) : this.ready(sid, "fire", st.cd))) return;
    const o = this.vec(m.o); if (!this.validOrigin(p, o)) return;
    const eye=[p.x,p.y+(p.anim?.startsWith("prone") ? .45 : (p.anim?.includes("crouch") || p.anim==="slide") ? 1.1 : 1.55),p.z], delta=o.map((v,i)=>v-eye[i]), len=Math.hypot(...delta);
    if(len>.001 && C.trace(eye,this.norm(delta),len,this.boxes,this.alive,[],this.M.inHole).t<len-.001) return;
    const r = this.reloads.get(sid); if (r) this.reloads.delete(sid); // tirer interrompt le rechargement (les cartouches déjà mises restent)
    this.stopHeal(sid);
    it.a--; p.shots++;
    if (!st.silent) for (const n of this.npcs.values()) if (!n.s.dead && Math.hypot(n.s.x - p.x, n.s.z - p.z) < 10) n.panic = Math.max(n.panic, Date.now() + 3500); // les passants proches prennent peur
    const acc = this.accs.get(sid);
    if (st.mods.length) this.notifyNews(client, progression.record(acc, "mods", { mods: st.mods }));
    if (st.arch === "projectile") {
      const d = this.norm(this.vec(Array.isArray(m.d) ? m.d[0] : m.d));
      this.spawnProj(st.proj.kind, o, d, st.proj.speed, sid, { st, rar: it.r });
      this.shotFx({ sid, w: it.k, s: st.silent ? 1 : 0, o: { x: o[0], y: o[1], z: o[2] }, ends: [] });
      return;
    }
    if (st.arch === "bow") { // arc : la force dépend du temps passé à le bander, vérifié ici
      const t0 = this.charges.get(sid) || Date.now(), c = Math.min(Math.max(0, Number(m.c) || 0), (Date.now() - t0) / (st.chargeTime * 1000) + 0.1, 1), P = st.proj;
      this.charges.delete(sid);
      this.spawnProj(P.kind, o, this.norm(this.vec(Array.isArray(m.d) ? m.d[0] : m.d)), P.slow0 + (P.speed - P.slow0) * c, sid, { st, rar: it.r, k: st.weak + (1 - st.weak) * c });
      this.shotFx({ sid, w: it.k, s: st.silent ? 1 : 0, o: { x: o[0], y: o[1], z: o[2] }, ends: [] });
      return;
    }
    if (st.arch === "pulse") return this.pulseShot(sid, o, this.norm(this.vec(Array.isArray(m.d) ? m.d[0] : m.d)), it, st);
    let dmgMul = 1;
    if (st.arch === "charge") { const t0 = this.charges.get(sid) || Date.now(); const k = Math.min(Math.max(0, Number(m.c) || 0), (Date.now() - t0) / (st.chargeTime * 1000) + 0.1, 1); dmgMul = (st.dmg + (st.dmgMax - st.dmg) * k) / st.dmg; this.charges.delete(sid); }
    const dirs = (Array.isArray(m.d) ? m.d : [m.d]).slice(0, st.pellets || 1).map(v => this.norm(this.vec(v))).filter(d => d.every(Number.isFinite));
    if (!dirs.length) return;
    const d0 = dirs[0]; if (dirs.some(d => d[0] * d0[0] + d[1] * d0[1] + d[2] * d0[2] < 0.94)) return;
    const targets = this.targetsFor(sid, m.vt, m.zt), ends = [], dmg = new Map(), air = this.heli?.flying() ? { v: 0, at: null, crit: false } : null;
    for (const d of dirs) {
      if (st.arch === "ricochet") { this.ricochet(sid, o, d, st, targets, ends, dmg); continue; }
      if (st.pierce) { this.pierceShot(sid, o, d, st, targets, ends, dmg, air); continue; }
      const hit = C.trace(o, d, st.range || 120, this.boxes, this.alive, targets, this.M.inHole);
      const dep = this.deployRay(o, d, hit.t, sid), um = this.umbrellaRay(o, d, dep ? dep.t : hit.t, sid);
      if (um) { ends.push(this.endOf(o, d, { t: um.t, kind: "world", mat: "cloth" })); this.hitUmbrella(um.sid, st.dmg * dmgMul); continue; } // parapluie ouvert : la balle s'arrête là
      if (dep) { ends.push(this.endOf(o, d, { t: dep.t, kind: "world", mat: dep.kind === "shield" ? "shield" : dep.kind === "sensor" ? "metal" : "cloth" })); this.hitDeploy(dep.id, st.dmg * dmgMul, sid); continue; }
      const hl = air && this.heli.ray(sid, o, d, hit.t); // hélicoptère de passage
      if (hl) { ends.push(this.endOf(o, d, { t: hl.t, kind: "none" })); this.airHit(air, hl, st, dmgMul); continue; }
      this.loose?.hit(o,d,hit.t);
      ends.push(this.endOf(o, d, hit));
      if(hit.mat==="glass" && hit.id)(dmg.panes ||= new Map()).set(hit.id,{id:hit.id,...ends[ends.length-1]});
      this.applyBulletHit(sid, hit, d, st, dmg, dmgMul, o);
    }
    this.shotFx({ sid, w: it.k, s: st.silent ? 1 : 0, o: { x: +o[0].toFixed(2), y: +o[1].toFixed(2), z: +o[2].toFixed(2) }, ends });
    // Tous les plombs d'une même détente s'arrêtent sur la vitre intacte.
    if(dmg.panes)for(const [id,hit] of dmg.panes){
      if(this.cracks.has(id)){
        this.cracks.delete(id);this.props.get(id).alive=false;hit.broken=true;
        this.restoreLater([id],35000);
      }else this.cracks.set(id,hit);
      this.broadcast("pane",hit);
    }
    this.flushDamage(sid, dmg, st);
    if (st.pop && it.a % st.pop.n === 0 && ends.length) { const e = ends[ends.length - 1]; this.sweet("bonbon", { x: e.x, y: e.y, z: e.z }); this.puff(e.x, e.y, e.z, st.pop.r, st.pop.dmg, sid, st.kind, { force: 3, up: 2, safe: true }); } // le berlingot de la série éclate
    this.heist?.shot(sid, p, ends);
    if (air?.v) this.heli?.hurt(sid, air.v, air.at, air.crit);
  }
  /** Canon à impulsion : onde de choc en cône. Elle repousse tout le monde, renvoie les projectiles en vol à l'ennemi
   *  (ils changent de propriétaire) et fait sauter les bidons proches. Murs, boucliers posés et parapluies l'arrêtent. */
  pulseShot(sid, o, d, it, st) {
    if (!d.every(Number.isFinite)) return;
    const P = st.pulse, p = this.state.players.get(sid);
    const inCone = (x, y, z, wide) => { // distance si le point est dans le cône (élargi de près par la taille de la cible), sinon -1
      const v = [x - o[0], y - o[1], z - o[2]], l = Math.hypot(...v); if (l > P.range) return -1; if (l < 0.6) return l;
      return Math.acos(Math.max(-1, Math.min(1, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l))) <= P.cone + Math.atan(wide / l) ? l : -1;
    };
    const hits = [];
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead) return;
      const cy = t.y + 1, l = inCone(t.x, cy, t.z, 0.6); if (l < 0) return;
      const v = [t.x - o[0], cy - o[1], t.z - o[2]], n = Math.hypot(...v) || 1, u = v.map(c => c / n);
      if (l > 0.6 && (C.blocked(o, [t.x, cy, t.z], this.boxes, this.alive) || this.isWall(this.deployRay(o, u, l)))) return;
      const um = this.umbrellaRay(o, u, l, sid); if (um) { this.hitUmbrella(um.sid, st.dmg); return; }
      hits.push({ t, tsid, k: 1 - 0.6 * l / P.range });
    });
    for (const { t, tsid, k } of hits) { // la poussée suit le tir, un peu écartée vers la cible
      const dx = t.x - p.x, dz = t.z - p.z, l = Math.hypot(dx, dz) || 1; let x = d[0] + dx / l * 0.6, z = d[2] + dz / l * 0.6; const h = Math.hypot(x, z) || 1; x /= h; z /= h;
      const f = P.push * k; if (!tsid.startsWith("npc:")) p.hits++;
      this.damage(sid, tsid, Math.max(1, Math.round(st.dmg * k)), "pulse", { x: x * f, y: 3.5 + 5 * k, z: z * f }, false);
    }
    let back = 0;
    for (const pr of this.projs.values()) {
      if (pr.stuck || pr.owner === sid || ["c4", "meat", "boomerang", "harpoon"].includes(pr.kind) || inCone(pr.x, pr.y, pr.z, 0.8) < 0) continue;
      const v = Math.max(16, Math.hypot(pr.vx, pr.vy, pr.vz) * 1.15);
      pr.vx = d[0] * v; pr.vy = d[1] * v; pr.vz = d[2] * v; pr.owner = sid; pr.age = Math.min(pr.age, 0.2); back++;
      if (pr.kind === "rarrow") pr.kind = "zarrow"; // flèche d'un archer pourri : elle touche maintenant les zombies
      const s = this.state.projs.get(pr.id); if (s) { s.vx = +pr.vx.toFixed(2); s.vy = +pr.vy.toFixed(2); s.vz = +pr.vz.toFixed(2); }
    }
    for (const [id, pr] of this.props) if (pr.type === "barrel" && pr.alive) { const l = inCone(pr.x, pr.y + 0.5, pr.z, 0.4); if (l >= 0 && l < 5 && !C.blocked(o, [pr.x, pr.y + 1.15, pr.z], this.boxes, this.alive)) this.explodeBarrel(id, sid); }
    const wall = C.trace(o, d, P.range, this.boxes, this.alive, [], this.M.inHole).t;
    this.shotFx({ sid, w: it.k, s: 0, o: { x: +o[0].toFixed(2), y: +o[1].toFixed(2), z: +o[2].toFixed(2) }, ends: [this.endOf(o, d, { t: Math.min(P.range, wall), kind: "none" })] });
    if (back) this.broadcast("projfx", { k: "deflect", x: +(o[0] + d[0] * 2).toFixed(2), y: +(o[1] + d[1] * 2).toFixed(2), z: +(o[2] + d[2] * 2).toFixed(2) });
  }
  /** Ajoute une balle (ou un plomb) reçue par l'hélicoptère au total du tir. */
  airHit(air, h, st, mul) {
    let v = st.dmg * mul * (h.crit ? HELI_MUL.crit : 1) * (st.cat === "sniper" ? HELI_MUL.sniper : 1);
    if (st.near && h.t > st.near) v *= Math.pow(st.near / h.t, 1.5);
    if (st.far && h.t > st.far[0]) v *= st.far[1];
    air.v += v; air.at ||= h.at; air.crit ||= h.crit;
  }
  endOf(o, d, hit) { return { x: +(o[0] + d[0] * hit.t).toFixed(2), y: +(o[1] + d[1] * hit.t).toFixed(2), z: +(o[2] + d[2] * hit.t).toFixed(2), h: hit.kind[0], m: hit.mat, hd: hit.head ? 1 : 0 }; }
  applyBulletHit(sid, hit, d, st, dmg, mul = 1, o = null) {
    if (hit.kind === "barrel") return this.explodeBarrel(hit.id, sid);
    if (hit.kind !== "player") return;
    let v = st.dmg * mul * (hit.head ? st.head || 2 : 1);
    if (st.near && hit.t > st.near) v *= Math.pow(st.near / hit.t, 1.5);
    if (st.far && hit.t > st.far[0]) v *= st.far[1];
    const cur = dmg.get(hit.sid) || { v: 0, head: false, d, dist: hit.t };
    cur.v += v; cur.head ||= hit.head; cur.dist = Math.min(cur.dist, hit.t); dmg.set(hit.sid, cur);
    if (o && this.horde && hit.sid.startsWith("z:")) { // zombie : quelle partie du corps ? (tête, torse, bras, jambe)
      const zone = this.horde.zoneAt(hit.sid, [o[0] + d[0] * hit.t, o[1] + d[1] * hit.t, o[2] + d[2] * hit.t], hit.head);
      (cur.zones ||= {})[zone] = (cur.zones[zone] || 0) + v;
    }
  }
  flushDamage(sid, dmg, st) {
    const p = this.state.players.get(sid);
    for (const [tsid, { v: v0, head, d }] of dmg) {
      const v = st.combo ? v0 * this.comboMul(sid, tsid, st.combo) : v0, before = st.leech ? this.dealtTo(p, tsid) : 0;
      p.hits++; if (head && this.state.players.has(tsid) && tsid !== sid) { p.headshots++; this.notifyNews(this.clientOf(sid), progression.record(this.accs.get(sid), "headshot")); }
      const t = this.state.players.get(tsid), lethal = t && t.hp <= Math.round(v);
      if(st.kind==="dragon"){
        if(tsid.startsWith("z:"))this.horde?.ignite(tsid.slice(2),23,2300,sid);
        else if(t && !t.dead && !t.spec && !t.loading && (this.state.mode==="playground" || t.team<0 || t.team!==p.team) && !this.horde) {
          const old=this.burns.get(tsid);
          if(!old || old.dps<=9) this.burns.set(tsid,{until:Date.now()+1600,by:sid,dps:9,acc:old?.acc||0,weapon:"dragon"});
        }
      }
      const push = st.kind==="elephant"?14:st.cat === "shotgun" ? (lethal ? 24 : 2) : lethal ? 6 : 0;
      if (tsid.startsWith("z:")) { this.zinfo = { zones: dmg.get(tsid).zones, dist: dmg.get(tsid).dist, ap:st.ap }; const sp = st.kind==="elephant"?11:st.cat === "shotgun" ? 3 : 0; this.damage(sid, tsid, Math.round(v), st.kind, sp ? { x: d[0] * sp, y: 0.5, z: d[2] * sp } : null, head); this.zinfo = null; if (st.leech) this.leech(sid, p, this.dealtTo(p, tsid) - before, st.leech); continue; }
      this.damage(sid, tsid, Math.round(v), st.kind, push ? { x: d[0] * push, y: st.cat === "shotgun" && lethal ? 8 : 0.5, z: d[2] * push } : null, head, false, st.ap);
      if (st.leech) this.leech(sid, p, this.dealtTo(p, tsid) - before, st.leech); // macarons : une part revient en vie
      if (st.mark) this.mark(sid, tsid, st.mark);
    }
  }
  /** Balles qui rebondissent sur le décor et traversent les joueurs (plusieurs cibles possibles). */
  ricochet(sid, o, d, st, targets, ends, dmg) {
    let pos = o.slice(), dir = d.slice(), left = st.range || 90, bounces = st.bounces || 3;
    const hitSet = new Set(), path = [];
    for (let seg = 0; seg <= bounces + 4 && left > 0.5; seg++) {
      const hit = C.trace(pos, dir, left, this.boxes, this.alive, targets, this.M.inHole, hitSet), um = this.umbrellaRay(pos, dir, hit.t, sid), hl = um ? null : this.heli?.ray(sid, pos, dir, hit.t);
      if (hl) { const air = { v: 0, at: null, crit: false }; this.airHit(air, hl, st, 1); path.push(this.endOf(pos, dir, { t: hl.t, kind: "none" })); this.heli.hurt(sid, air.v, air.at, air.crit); break; }
      if (um) { path.push({ x: +(pos[0] + dir[0] * um.t).toFixed(2), y: +(pos[1] + dir[1] * um.t).toFixed(2), z: +(pos[2] + dir[2] * um.t).toFixed(2), h: "w", m: "cloth", hd: 0 }); this.hitUmbrella(um.sid, st.dmg); break; }
      this.loose?.hit(pos,dir,hit.t);
      const end = [pos[0] + dir[0] * hit.t, pos[1] + dir[1] * hit.t, pos[2] + dir[2] * hit.t];
      path.push({ x: +end[0].toFixed(2), y: +end[1].toFixed(2), z: +end[2].toFixed(2), h: hit.kind[0], m: hit.mat, hd: hit.head ? 1 : 0 });
      left -= hit.t;
      if (hit.kind === "player") { hitSet.add(hit.sid); this.applyBulletHit(sid, hit, dir, st, dmg, 1, pos); pos = [end[0] + dir[0] * 0.05, end[1] + dir[1] * 0.05, end[2] + dir[2] * 0.05]; continue; }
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
    const o = this.vec(m.o), d = this.norm(this.vec(m.d)); if (!this.validOrigin(p, o) || !d.every(Number.isFinite)) return; // une direction illisible brûlait tout le monde autour
    this.reloads.delete(sid); it.a--;
    p.firing = true; this.firingUntil = this.firingUntil || new Map(); this.firingUntil.set(sid, Date.now() + 220);
    const F = st.flame;
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead) return;
      const c = [t.x, t.y + 1.0, t.z], v = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], dist = Math.hypot(...v);
      if (dist > F.range || dist < 0.01) return;
      if ((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / dist < Math.cos(F.cone)) return;
      if (C.blocked(o, c, this.boxes, this.alive)) return;
      if (this.isWall(this.deployRay(o, [v[0] / dist, v[1] / dist, v[2] / dist], dist))) return;
      const um = this.umbrellaRay(o, [v[0] / dist, v[1] / dist, v[2] / dist], dist, sid); if (um) return this.hitUmbrella(um.sid, st.dmg);
      this.damage(sid, tsid, Math.max(1, Math.round(st.dmg)), F.coat ? st.kind : "flamethrower", null, false);
      if (F.coat) { if (this.foe(sid, tsid, t)) this.coat(sid, tsid, F.coat); return; } // chocolat : il enrobe, il ne brûle pas
      if (!tsid.includes(":") && !this.foe(sid, tsid, t)) return; // un coéquipier ne prend pas feu
      if (tsid.startsWith("z:")) { this.horde?.ignite(tsid.slice(2), F.burnDps * 2, F.burn * 1000, sid); return; }
      this.burns.set(tsid, { until: Date.now() + F.burn * 1000, by: sid, dps: F.burnDps, acc: 0 });
    });
    for (const [id, pr] of this.props) {
      if (pr.type !== "barrel" || !pr.alive) continue;
      const v = [pr.x - o[0], pr.y + 0.5 - o[1], pr.z - o[2]], dist = Math.hypot(...v);
      if (dist < 4 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / dist > Math.cos(F.cone)) this.explodeBarrel(id, sid);
    }
  }

  /** Un bras passe-t-il entre deux corps ? Non si une cloison coupe à la fois la ligne des poitrines et celle des têtes (un muret, lui, se frappe par-dessus). */
  canReach(p, t) {
    const y = t.y || 0; for (const h of [1.1, 1.5]) if (!C.blocked([p.x, p.y + h, p.z], [t.x, y + h, t.z], this.boxes, this.alive)) return true;
    return false;
  }
  /** Corps-à-corps : poings, couteau, batte, matraque (étourdit), poêle (met à terre). */
  onMelee(client, m = {}) {
    const sid = client.sessionId, p = this.state.players.get(sid);
    if (!p || p.dead || p.stunned || p.loading || p.spec || this.bubbles?.has(sid) || this.state.phase === "countdown") return;
    if (this.heist) return; // braquage : la crosse a son propre message
    const it = p.sl >= 0 ? p.inv[p.sl] : null, kind = it && it.k && S.def(it.k).arch === "melee" ? it.k : "fists";
    const st = this.statsFor(sid, kind, it && it.k === kind ? it.r : 0), ML = st.melee;
    const roid = this.horde?.isRoid(sid);
    if (st.uses && it.a <= 0 && !roid) return;
    if (!this.ready(sid, "melee", roid ? 380 : ML.cd)) return;
    p.punchSeq = (p.punchSeq + 1) % 65535;
    this.stopHeal(sid);
    this.broadcast("melee", { sid, w: roid ? "fists" : kind }, { except: client });
    if (roid) return this.horde.roidPunch(sid, p);
    if (st.uses && --it.a <= 0) { this.clearSlot(p, p.sl); this.refreshWeapon(sid); }
    if (ML.dash > 0) return this.meleeDash(sid, p, kind, ML, m);
    if (ML.whirl) this.swat(sid, p); // hélice : renvoie les grenades
    if (ML.quake) { const air = p.anim === "jump" || p.anim === "fall"; this.clock.setTimeout(() => this.quake(sid, p, ML.quake, air), 240); } // l'onde part quand la sucette touche le sol
    if (this.horde && this.horde.meleeSweep(sid, p, kind, ML)) return; // Décharge : les armes longues balaient la horde
    if (ML.whirl) return this.whirl(sid, p, kind, ML);
    const fx = Math.sin(p.ry), fz = Math.cos(p.ry), rw = this.rewindFor(sid), cosCone = Math.cos(ML.cone + 0.35);
    let best = null, bestD = Infinity;
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead || (!tsid.includes(":") && this.allied(sid, t))) return;
      const tp = tsid.includes(":") ? t : this.posAt(tsid, rw);
      if (Math.abs(tp.y - p.y) > 1.5) return;
      const dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz);
      if (d <= ML.range && d > 0.01 && (dx * fx + dz * fz) / d >= cosCone && d < bestD && this.canReach(p, tp)) { best = { sid: tsid, dx, dz, d }; bestD = d; }
    });
    for (const [id, pr] of this.props) {
      if (pr.type !== "barrel" || !pr.alive || Math.abs(pr.y - p.y) > 1.4) continue;
      const dx = pr.x - p.x, dz = pr.z - p.z, d = Math.hypot(dx, dz) - 0.3;
      if (d <= ML.range - 0.2 && d < bestD && (dx * fx + dz * fz) / (d + 0.3) >= cosCone) { best = { barrel: id }; bestD = d; }
    }
    const to = best?.sid ? [best.dx / best.d, 0, best.dz / best.d] : [fx, 0, fz], wall = this.deployRay([p.x, p.y + 1.1, p.z], to, best ? best.d : ML.range, sid), mine = wall && this.state.deploys.get(wall.id);
    if (wall && mine.owner !== sid && !this.allied(sid, mine)) return this.hitDeploy(wall.id, ML.dmg, sid); // bouclier, meringue ou leurre devant soi : c'est lui qui prend le coup
    if (!best) this.loose?.melee(p,ML.range);
    if (best && best.barrel) return this.explodeBarrel(best.barrel, sid);
    if (!best) return;
    const k = 1 / best.d, push = ML.pull ? -ML.pull * Math.min(1, Math.max(0, best.d - 0.9) / 1.4) : ML.push || (kind === "fists" ? 4 : 2);
    if (best.sid.startsWith("z:")) this.zinfo = { zone: p.pitch > 0.16 ? "hd" : p.pitch < -0.32 ? (Math.random() < 0.5 ? "ll" : "lr") : Math.random() < 0.3 ? (Math.random() < 0.5 ? "al" : "ar") : "tr" };
    const hit = this.damage(sid, best.sid, Math.round(ML.dmg), kind, { x: best.dx * k * push, y: ML.push ? 1.5 : 1.2, z: best.dz * k * push }, false);
    this.zinfo = null;
    if (hit && ML.stun) this.stun(best.sid, ML.stun, false); // seulement si le coup a porté (ni allié, ni parade)
    if (hit && ML.down) this.stun(best.sid, ML.down, true);
    if (ML.flour && (hit || best.sid.startsWith("z:"))) this.flour(best.sid, ML.flour); // farine dans les yeux
  }

  /** Ruée (katana) : le joueur fonce vers l'avant ; tous ceux qui sont sur le trajet sont touchés (une fois chacun). */
  meleeDash(sid, p, kind, ML, m) {
    let dx = Number(m.d && m.d[0]), dz = Number(m.d && m.d[1]); const l = Math.hypot(dx, dz);
    if (!(l > 0.5 && l < 1.5)) { dx = Math.sin(p.ry); dz = Math.cos(p.ry); } else { dx /= l; dz /= l; }
    const o = [p.x, p.y + 1.0, p.z], wall = C.trace(o, [dx, 0, dz], ML.dash + 0.6, this.boxes, this.alive, [], this.M.inHole);
    const len = Math.max(0, Math.min(ML.dash, wall.t - 0.45)), reach = len + ML.range * 0.55, rw = this.rewindFor(sid), hits = [];
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead || (!tsid.includes(":") && this.allied(sid, t))) return;
      const tp = tsid.includes(":") ? t : this.posAt(tsid, rw);
      if (Math.abs(tp.y - p.y) > 1.6) return;
      const rx = tp.x - p.x, rz = tp.z - p.z, along = rx * dx + rz * dz, side = Math.abs(rx * dz - rz * dx);
      if (along < -0.5 || along > reach || side > 1.3 || !this.canReach(p, tp)) return;
      hits.push({ sid: tsid, along });
    });
    for (const [id, pr] of this.props) { // les bidons sur le trajet explosent
      if (pr.type !== "barrel" || !pr.alive || Math.abs(pr.y - p.y) > 1.4) continue;
      const rx = pr.x - p.x, rz = pr.z - p.z, along = rx * dx + rz * dz;
      if (along > -0.3 && along < reach && Math.abs(rx * dz - rz * dx) < 1.1) this.explodeBarrel(id, sid);
    }
    hits.sort((a, b) => a.along - b.along);
    const zk = this.horde ? 2 : 1; // Décharge : la ruée tranche la horde (dégâts ×2 sur les zombies)
    for (const h of hits.slice(0, 6)) this.damage(sid, h.sid, Math.round(ML.dmg * (h.sid.startsWith("z:") ? zk : 1)), kind, { x: dx * 5, y: 1.6, z: dz * 5 }, false);
    this.broadcast("dash", { sid, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), dx: +dx.toFixed(3), dz: +dz.toFixed(3), len: +len.toFixed(2), n: hits.length });
  }

  /** Lancer : grenade, couteau, poêle. L'objet quitte l'inventaire (la grenade se dépile). */
  onThrow(client, m) {
    const sid = client.sessionId, a = this.activeItem(sid); if (!a) return;
    const { p, it, D, st } = a;
    const isGrenade = D.arch === "throw";
    if (!isGrenade && !D.throwable) return;
    if (this.knives || (this.noPickups && !isGrenade)) return; // Escalade : l'arme lancée serait perdue
    const o = this.vec(m.o), d = this.norm(this.vec(m.d)); if (!this.validOrigin(p, o) || !d.every(Number.isFinite) || !this.ready(sid, "throw", 600)) return;
    const speed = isGrenade ? st.proj.speed * Math.max(0.45, Math.min(1, Number(m.power) || 1)) : st.throwable.speed;
    const kind = isGrenade ? st.proj.kind || "grenade" : D.arch === "melee" ? "thrown_" + it.k : "grenade";
    const pr = this.spawnProj(kind, o, d, speed, sid, { st, rar: it.r, item: it.k, yaw: p.ry });
    if (kind === "c4") this.horde?.c4Thrown(pr);
    if (kind === "meat") this.notifyNews(client, progression.record(this.accs.get(sid), "zmeat"));
    if (isGrenade) { it.n--; if (it.n <= 0) this.clearSlot(p, p.sl); } else this.clearSlot(p, p.sl);
    this.refreshWeapon(sid);
    this.broadcast("throwfx", { sid, w: D.arch === "throw" ? "grenade" : it.k || kind }, { except: client });
  }

  /** Coup de pied : repousse et étourdit ce qui est juste devant (joueur, zombie, passant), enfonce les portes. */
  onKick(client) {
    const sid = client.sessionId, p = this.state.players.get(sid);
    if (!p || p.dead || p.stunned || p.down || this.bubbles?.has(sid) || this.state.phase === "countdown" || this.heist || !this.ready(sid, "kick", 1050)) return;
    this.stopHeal(sid);
    const fx = Math.sin(p.ry), fz = Math.cos(p.ry), rw = this.rewindFor(sid), cosA = Math.cos(0.75); let best = null, bd = 1.9;
    this.forTargets((t, tsid) => {
      if (tsid === sid || t.dead || (!tsid.includes(":") && this.allied(sid, t))) return;
      const tp = tsid.includes(":") ? t : this.posAt(tsid, rw); if (Math.abs(tp.y - p.y) > 1.3) return;
      const dx = tp.x - p.x, dz = tp.z - p.z, l = Math.hypot(dx, dz), d = l - (tsid.startsWith("z:") ? 0.3 : 0);
      if (l > 0.01 && d < bd && (dx * fx + dz * fz) / l >= cosA && this.canReach(p, tp)) { bd = d; best = { sid: tsid, dx, dz }; }
    });
    this.broadcast("kickfx", { sid, hit: best ? 1 : 0 }, { except: client });
    if (!best) this.loose?.melee(p,1.9);
    if (this.kickProp?.(sid, p)) return; // porte enfoncée (cartes)
    if (!best) return;
    const z = best.sid.startsWith("z:"), l = Math.hypot(best.dx, best.dz) || 1, push = 9;
    if (z) this.zinfo = { zone: "tr" };
    const hit = this.damage(sid, best.sid, z ? 25 : 12, "kick", { x: best.dx / l * push, y: 2.4, z: best.dz / l * push }, false); this.zinfo = null;
    if (hit && !z && !best.sid.startsWith("npc:")) this.stun(best.sid, 450, false);
    this.notifyNews(client, progression.record(this.accs.get(sid), "kick", {}));
  }
  // =====================================================================
  //  Escalade d'armes : une arme par élimination, la poêle pour finir
  // =====================================================================
  ggKill(aSid, vSid, weapon) {
    const a = this.state.players.get(aSid), v = this.state.players.get(vSid);
    if (!this.dance && v && a && aSid !== vSid && MX.GG_HUMILIATE.has(weapon) && v.gg > 0) { v.gg--; this.broadcast("gg", { sid: vSid, tier: v.gg, down: 1, by: a.name }); } // humiliation
    if (!a || aSid === vSid || a.dead || this.state.phase !== "live") return;
    this.ggStarted = true;
    if (a.gg >= MX.GG.length - 1) return this.ggWin(aSid);
    a.gg++;
    if (this.dance || this.knives) return;
    this.clearSlot(a, 0); this.setSlot(a, 0, this.order[a.gg], this.ggRarity(a), null, 1, aSid); a.sl = 0; this.reloads.delete(aSid); this.charges.delete(aSid); this.refreshWeapon(aSid);
    this.broadcast("gg", { sid: aSid, tier: a.gg, kind: this.order[a.gg] });
  }
  ggWin(sid, forfeit = false) {
    const p = this.state.players.get(sid); this.state.phase = "end"; this.state.phaseEnd = Date.now() + 10000;
    const board = [...this.state.players.values()].filter(q => !q.spec).sort((x, y) => y.gg - x.gg || y.kills - x.kills).map(q => ({ name: q.name, gg: q.gg, kills: q.kills }));
    this.broadcast("ffa", { mode: "escalade", winner: p?.name || "", sid, board, forfeit: forfeit ? 1 : 0 });
    if (!forfeit) this.notifyNews(this.clientOf(sid), progression.record(this.accs.get(sid), "ffaWin", { mode: "escalade", flawless: p && p.deaths === 0 })); // pas d'XP sur un forfait
  }
  /** Escalade : si tous les autres sont partis, le dernier gagne par forfait (sans récompense). */
  ggForfeit() {
    if (this.state.phase !== "live") return;
    const f = [...this.state.players.entries()].filter(([, p]) => !p.spec);
    if (f.length === 1 && this.ggStarted) this.ggWin(f[0][0], true);
  }
  // =====================================================================
  //  Le sol est de la lave : la lave monte, le dernier debout gagne
  // =====================================================================
  stepLava(now, dt) {
    if (this.state.phase !== "live") return;
    const L = MX.LAVA;
    if (!this.lavaStart) { // départ quand tout le monde a chargé (au plus 15 s après le premier)
      const ps = [...this.state.players.values()].filter(p => !p.spec);
      if (!this.lavaFirst && ps.some(p => !p.loading)) this.lavaFirst = now;
      if (this.lavaFirst && (ps.every(p => !p.loading) || now - this.lavaFirst > 15000)) { this.lavaStart = now + L.grace; this.broadcast("lava", { in: L.grace }); }
      return;
    }
    if (now < this.lavaStart) return;
    const t = (now - this.lavaStart) / 1000, t1 = (L.max - L.start) / L.rise, t2 = t1 + L.hold / 1000;
    if (t >= t1 && !this.lavaHeld) { this.lavaHeld = true; this.broadcast("lava", { hold: L.hold }); }
    if (t >= t2 && !this.lavaSurge) { this.lavaSurge = true; this.broadcast("lava", { surge: 1 }); }
    const base = L.base?.[this.state.map] || 0;
    this.state.lava = base + (t < t1 ? L.start + t * L.rise : t < t2 ? L.max : Math.min(L.top, L.max + (t - t2) * L.surge));
    if(!this.nextLavaLoot || now>=this.nextLavaLoot){
      this.nextLavaLoot=now+2500;
      for(const [id,item] of this.state.pickups) if(id.startsWith("p") && item.y<=this.state.lava) this.state.pickups.delete(id);
      const count=Math.min(4,this.M.pickupCount-this.state.pickups.size);
      for(let i=0;i<count;i++) this.spawnPickup();
    }
    const acc = this.lavaAcc ||= new Map();
    for (const [sid, p] of this.state.players) {
      if (p.dead || p.spec || p.loading) continue;
      if (p.y < this.state.lava - 0.02) {
        const a = (acc.get(sid) || 0) + MX.LAVA.dps * dt; if (a >= 3) { const n = Math.floor(a); acc.set(sid, a - n); this.damage("lava", sid, n, "lava", null, false, true); } else acc.set(sid, a);
        if (!p.dead) p.burning = true;
      } else if (p.burning && !this.burns.has(sid)) p.burning = false;
    }
  }
  lavaCheck() {
    if (this.state.mode !== "lava" || this.state.phase !== "live") return;
    const fighters = [...this.state.players.entries()].filter(([, p]) => !p.spec), alive = fighters.filter(([, p]) => !p.dead);
    if (alive.length > (fighters.length >= 2 ? 1 : 0)) return;
    const w = alive[0], t0 = this.lavaStart || Date.now();
    this.state.phase = "end"; this.state.phaseEnd = Date.now() + 10000;
    const board = fighters.map(([sid, p]) => ({ name: p.name, secs: Math.max(0, Math.round(((this.lavaDead.get(sid) || Date.now()) - t0) / 1000)), alive: !p.dead })).sort((x, y) => y.alive - x.alive || y.secs - x.secs);
    this.broadcast("ffa", { mode: "lava", winner: w ? w[1].name : "", sid: w ? w[0] : "", board });
    if (w) this.notifyNews(this.clientOf(w[0]), progression.record(this.accs.get(w[0]), "ffaWin", { mode: "lava" }));
  }
  /** Ascenseurs : portes qui se ferment (0,7 s), trajet, arrivée (portes ouvertes). Sécurité : une cabine qui descend
   *  vers quelqu'un (sous son plancher, dans la cage) repart vers l'arrêt du dessus. */
  stepLifts(now, dt) {
    for (const l of this.lifts) {
      if (l.ph === "close" && now >= l.t) { l.ph = "move"; l.t0 = now; l.y0 = l.y; this.broadcast("lift", this.liftMsg(l)); }
      if (l.ph !== "move") continue;
      const S = l.L.stops; let ty = S[l.to];
      if (ty < l.y && this.underLift(l)) { const up = S.findIndex(y => y >= l.y - 0.01); l.to = up >= 0 ? up : S.length - 1; ty = S[l.to]; l.t0 = now; l.y0 = l.y; this.broadcast("lift", this.liftMsg(l)); }
      // position selon l'horloge (et non la cadence des tours, qui varie avec la charge du serveur)
      const dir = Math.sign(ty - l.y0), yy = l.y0 + dir * l.L.speed * (now - l.t0) / 1000;
      l.y = dir > 0 ? Math.min(ty, yy) : dir < 0 ? Math.max(ty, yy) : ty;
      if (l.y === ty) { l.at = l.to; l.ph = "open"; this.broadcast("lift", this.liftMsg(l)); }
      this.setLiftBoxes(l);
    }
  }
  liftMsg(l) { return { id: l.L.id, ph: l.ph, y: Math.round(l.y * 1000) / 1000, at: l.at, to: l.to }; }
  setLiftBoxes(l) { const y = l.y, h = l.L.h; l.fl.min[1] = y - 0.15; l.fl.max[1] = y; l.rf.min[1] = y + h + 0.1; l.rf.max[1] = y + h + 0.2; }
  underLift(l) {
    let hit = false;
    this.forTargets(t => { if (!hit && !t.dead && t.x > l.x0 + 0.05 && t.x < l.x1 - 0.05 && t.z > l.z0 + 0.05 && t.z < l.z1 - 0.05 && t.y < l.y - 0.3 && t.y > l.y - 2.3) hit = true; });
    return hit;
  }
  /** Courant d'une zone : coupé (pour une minute) ou rétabli. by : qui a actionné le tableau. */
  setPower(i, on, by = "") {
    const Z = this.powerZones[i], now = Date.now(); Z.on = on; Z.next = now + 1500; Z.until = on ? 0 : now + POWER_BACK;
    this.state.power = this.powerZones.map(z => (z.on ? "1" : "0")).join("");
    this.broadcast("powerfx", { id: Z.P.id, on: on ? 1 : 0, by: by ? this.state.players.get(by)?.name || "" : "" });
  }
  /** Chariot élévateur : fourches qui montent sous un conteneur = il est porté ; fourches au sol = il est reposé. */
  cargoLogic(V, vid) {
    if (!V.carry && V.fork > 0.25) {
      for (const [cid, C] of this.state.cargos) if (!C.held && C.y < 0.05 && FK.underCargo({ x: V.x, z: V.z, ry: V.ry, fork: 0 }, C)) { C.held = vid; V.carry = true; this.broadcast("fkfx", { k: "lift", id: cid }); break; }
    } else if (V.carry && V.fork < 0.04) {
      for (const [cid, C] of this.state.cargos) if (C.held === vid) { const p = FK.carryPose(V); C.x = p.x; C.z = p.z; C.ry = p.ry; C.y = 0; C.held = ""; this.broadcast("fkfx", { k: "drop", id: cid }); }
      V.carry = false;
    }
  }
  /** Boîtes mobiles (châssis, conteneur posé ou porté) à leur place. */
  placeDyn() {
    let i = 0; const put = b => { const d = this.dynBoxes[i++]; for (let k = 0; k < 3; k++) { d.min[k] = b.min[k]; d.max[k] = b.max[k]; } };
    for (const V of this.state.vehicles.values()) for (const b of FK.bodyBoxes(V)) put(b);
    for (const C of this.state.cargos.values()) { const V = C.held && this.state.vehicles.get(C.held); for (const b of FK.cargoBoxes(V ? FK.carryPose(V) : C)) put(b); }
  }
  releaseVehicle(sid) { for (const V of this.state.vehicles.values()) if (V.driver === sid) V.driver = ""; }
  /** Statuette dorée de la carte : trouvée en passant à moins d'un mètre (une fois par compte et par carte). */
  checkSecret(client, sid, p) {
    const s = this.secretP; if (p.dead || Math.abs(p.x - s[0]) > 1.1 || Math.abs(p.z - s[2]) > 1.1 || Math.abs(p.y - s[1]) > 1.4) return;
    const acc = this.accs.get(sid); if (!acc || acc.stats?.secrets?.[this.M.id]) return;
    this.notifyNews(client, progression.record(acc, "secret", { map: this.M.id }));
    client.send("secret", { found: true, n: acc.stats?.secretsFound || 1, total: require("../../shared/mapch").MAPS.filter(m => m.id !== "decharge").length });
  }
  /** Ascenseur dont la cabine couvre (x, z), marge m comprise. */
  liftAt(x, z, m = 0) { return this.lifts.find(l => x > l.x0 - m && x < l.x1 + m && z > l.z0 - m && z < l.z1 + m); }
  /** Ouvre ou ferme une porte (kick : enfoncée, toujours ouverte). Refuse de fermer sur un joueur ou un zombie. */
  toggleDoor(id, by, kick) {
    const pr = this.props.get(id), d = pr?.door; if (!d) return false;
    const now = Date.now(); if (now < (pr.next || 0)) return false;
    const opening = pr.alive; if (kick && !opening) return false;
    if (!opening) { // fermer : personne dans l'embrasure
      const hx = (d.ax === "x" ? d.w / 2 : 0.3) + 0.35, hz = (d.ax === "x" ? 0.3 : d.w / 2) + 0.35;
      let busy = false; this.forTargets((t, tsid) => { if (!busy && !t.dead && Math.abs(t.x - d.x) < hx && Math.abs(t.z - d.z) < hz && t.y < (d.y || 0) + d.h && t.y > (d.y || 0) - 1.5) busy = true; });
      if (busy) { this.clientOf(by)?.send("toast", { type: "info", text: "Quelqu'un bloque la porte." }); return false; }
    }
    pr.alive = !opening; pr.next = now + 350;
    const i = this.doorList.indexOf(d); if (i >= 0) { const s = this.state.doors; this.state.doors = s.slice(0, i) + (opening ? "1" : "0") + s.slice(i + 1); }
    this.broadcast("doorfx", { id, open: opening ? 1 : 0, kick: kick ? 1 : 0, by: by || "" });
    return true;
  }
  /** Coup de pied dans une porte fermée, juste devant : elle s'ouvre violemment. */
  kickProp(sid, p) {
    const fx = Math.sin(p.ry), fz = Math.cos(p.ry);
    for (const d of this.doorList) {
      const pr = this.props.get(d.id); if (!pr.alive || Math.abs(p.y - (d.y || 0)) > 1.5) continue;
      const dx = d.x - p.x, dz = d.z - p.z, l = Math.hypot(dx, dz); if (l > 1.9 || (dx * fx + dz * fz) / (l || 1) < 0.5) continue;
      return this.toggleDoor(d.id, sid, true);
    }
    return false;
  }
  /** Prime à l'hélicoptère (Playground) : une caisse dorée tombe une fois l'épave au sol, trois armes au sommet de leur rareté. */
  heliDown(name, fall) { if (this.state.mode === "playground" && !this.noPickups && !this.horde) this.bounty = { by: name, at: Date.now() + fall * 1000 + 2500 }; }
  /** Largage (Playground) : annoncé 21 s avant, la caisse tombe en parachute, deux armes rares et un soin. */
  stepAirdrop(now) {
    if (!this.state.players.size) { this.dropAt = 0; return; }
    if (!this.dropAt) { this.dropAt = now + 110000 + Math.random() * 60000; return; }
    const A = this.airdrop, B = !A && this.bounty && now >= this.bounty.at ? this.bounty : null;
    if (!A && (B || now >= this.dropAt)) {
      if (B) this.bounty = null;
      const spots = (this.M.spots || []).filter(s => (s[1] || 0) < 0.5 && this.groundBelow(s[0], 40, s[2]) < 0.5);
      const s = spots[Math.floor(Math.random() * spots.length)]; if (!s) { if (!B) this.dropAt = now + 60000; return; }
      const ms = B ? 14000 : 21000;
      this.airdrop = { x: s[0], z: s[2], land: now + ms, fell: false, by: B?.by };
      this.broadcast("airdrop", { phase: "soon", x: s[0], z: s[2], ms, by: B?.by });
      return;
    }
    if (A && !A.fell && now >= A.land - 6000) { A.fell = true; this.broadcast("airdrop", { phase: "fall", x: A.x, z: A.z, ms: 6000, by: A.by }); }
    if (A && now >= A.land) {
      const R = S.R.map(r => r.id), top = k => { const al = S.W[k].rarities || R.slice(0, 5); return Math.max(...al.map(id => R.indexOf(id))); };
      const REAL = new Set(["pistol", "smg", "ar", "lmg", "shotgun", "sniper", "launcher"]); // de vraies armes (pas de lance-boules de neige)
      const guns = SPAWNABLE.filter(k => S.def(k).mag && REAL.has(S.def(k).cat) && this.enabled.includes(k) && top(k) >= 3);
      const count = 1;
      for (let i = 0; i < count && guns.length; i++) { const k = guns[Math.floor(Math.random() * guns.length)], a = i * Math.PI * 2 / count + Math.random() * 0.8; this.drop(k, A.x + Math.cos(a) * 0.9, 0, A.z + Math.sin(a) * 0.9, null, Math.min(top(k), Math.random() < (A.by ? .18 : .08) ? 4 : Math.random()<.65 ? 3 : 2), 65535, 1); }
      const supplies = [Math.random()<.6 ? "kit":"bandage",Math.random()<.65 ? "vest":"shield_big"];
      if(A.by) supplies.push("shield_small");
      supplies.forEach((k,i)=>this.drop(k,A.x-.8+i*.8,0,A.z+1.1,null,0,0,1));
      this.broadcast("airdrop", { phase: "land", x: A.x, z: A.z, by: A.by });
      this.airdrop = null; this.dropAt = A.by ? Math.max(this.dropAt, now + 60000) : now + 150000 + Math.random() * 90000;
    }
  }
  /** Objet à poser (tourelle, bouclier déployable, détecteur de mouvement) : sur le sol, à moins de 3,5 m de soi. */
  onDeploy(client, m) {
    const sid = client.sessionId, a = this.activeItem(sid); if (!a || a.D.arch !== "deploy" || !a.D.deploy || a.D.deploy.kind === "renifleur") return;
    const { p, it, D: Dk } = a;
    if (p.dead || p.down || !this.ready(sid, "deploy", 700)) return;
    if (Dk.deploy.kind === "drone") { // il décolle de la main : aucune place à trouver au sol
      this.addDeploy("drone", sid, p.x, p.y + 1.7, p.z, p.ry, Dk.deploy);
      it.n--; if (it.n <= 0) this.clearSlot(p, p.sl);
      this.refreshWeapon(sid); this.stopHeal(sid); this.broadcast("deployed", { sid, kind: "drone", x: +p.x.toFixed(2), y: +(p.y + 1.7).toFixed(2), z: +p.z.toFixed(2) });
      this.notifyNews(client, progression.record(this.accs.get(sid), "deploy", { kind: "drone" })); return;
    }
    const x = Number(m.x), z = Number(m.z), ry = Number(m.ry) || 0, no = text => client.send("notice", { text, color: "#ff6a5a" });
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x - p.x, z - p.z) > 3.6) return no("Trop loin : rapproche-toi de l'endroit visé.");
    const y = this.groundBelow(x, p.y + 0.6, z); if (Math.abs(y - p.y) > 1.3 || this.M.inHole(x, z)) return no("Pose-le sur un sol plat.");
    if (this.liftAt(x, z, 0.6)) return no("Pas dans un ascenseur.");
    for (const b of this.boxes.near(x - 0.5, z - 0.5, x + 0.5, z + 0.5)) {
      if (b.pass || (b.id && !this.alive(b.id))) continue;
      if (x > b.min[0] - 0.35 && x < b.max[0] + 0.35 && z > b.min[2] - 0.35 && z < b.max[2] + 0.35 && b.max[1] > y + 0.15 && b.min[1] < y + 1.7) return no("Pas assez de place ici.");
    }
    const kind = Dk.deploy.kind;
    const err = kind === "turret" ? (this.horde ? this.horde.placeTurret(sid, x, z, ry, y) : "La tourelle ne sert qu'en Décharge.") : this.addDeploy(kind, sid, x, y, z, ry, Dk.deploy);
    if (err) return no(err);
    it.n--; if (it.n <= 0) this.clearSlot(p, p.sl);
    this.refreshWeapon(sid); this.stopHeal(sid);
    this.broadcast("deployed", { sid, kind, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
    this.notifyNews(client, progression.record(this.accs.get(sid), "deploy", { kind }));
  }
  /** Ajoute un objet posé (o.max : au plus N par joueur, le plus ancien disparaît ; o.life : durée en s). Renvoie une erreur ou null. */
  addDeploy(kind, owner, x, y, z, ry, o = {}) {
    const mine = [...this.state.deploys.entries()].filter(([, d]) => d.owner === owner && d.kind === kind);
    if (o.max && mine.length >= o.max) this.removeDeploy(mine[0][0]);
    const d = new Deploy(), hp = o.hp || 1;
    Object.assign(d, { kind, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), hp, mhp: hp, owner, ammo: o.ammo || 0, mammo: o.mammo || o.ammo || 0, team: this.state.players.get(owner)?.team ?? -1 });
    const id = "y" + (++deploySeq); this.state.deploys.set(id, d);
    if (o.life) this.clock.setTimeout(() => { if (this.state.deploys.get(id) === d) this.removeDeploy(id); }, o.life * 1000);
    return null;
  }
  // ---- boucliers, détecteurs : touchables par les tirs ----
  /** Boîte orientée d'un objet posé (demi-largeur, hauteur, demi-épaisseur). */
  deployBox(d) { return d.kind === "shield" ? [0.95, 1.75, 0.07] : d.kind === "sensor" ? [0.18, 0.5, 0.18] : this.sweetBox(d.kind); }
  /** Ce que touche un rayon est-il un vrai mur (bouclier posé, meringue) ? */
  isWall(hit) { return !!hit && (hit.kind === "shield" || hit.kind === "meringue"); }
  /** Drone et leurre laissent passer les tirs de leur camp. */
  ownToy(dp, by) { if (by == null || (dp.kind !== "drone" && dp.kind !== "decoy")) return false; if (dp.owner === by) return true; const o = this.state.players.get(dp.owner); return !!o && this.allied(by, o); }
  /** Rayon contre les boucliers et détecteurs : le plus proche avant maxT. */
  deployRay(o, d, maxT, by = null) {
    if (!this.state.deploys.size) return null; let best = null;
    for (const [id, dp] of this.state.deploys) {
      const B = this.deployBox(dp); if (!B || this.ownToy(dp, by)) continue;
      const c = Math.cos(-dp.ry), s = Math.sin(-dp.ry), ox = o[0] - dp.x, oz = o[2] - dp.z, lx = ox * c + oz * s, lz = -ox * s + oz * c, dx = d[0] * c + d[2] * s, dz = -d[0] * s + d[2] * c, ly = o[1] - dp.y;
      let t0 = 0, t1 = maxT;
      for (const [p, v, lo, hi] of [[lx, dx, -B[0], B[0]], [ly, d[1], 0, B[1]], [lz, dz, -B[2], B[2]]]) {
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { t0 = Infinity; break; } continue; }
        let a = (lo - p) / v, b = (hi - p) / v; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < maxT && (!best || t0 < best.t)) best = { id, t: t0, kind: dp.kind };
    }
    return best;
  }
  // ---- Parapluie déployé (viser avec le parapluie en main) : un grand disque devant le porteur arrête les balles, pour lui
  // comme pour ceux qui s'abritent derrière. Après trop de dégâts il se retourne quelques secondes. ----
  /** Disque du parapluie ouvert d'un joueur : centre, normale (vers l'avant) et rayon, ou null. */
  umbrellaOf(sid, p) {
    if (p.weapon !== "umbrella" || p.anim !== "aim" || p.dead || p.down || p.stunned) return null;
    if (this.umb.get(sid)?.broke > Date.now()) return null;
    const cp = Math.cos(p.pitch || 0), n = [Math.sin(p.ry) * cp, Math.sin(p.pitch || 0), Math.cos(p.ry) * cp];
    return { n, c: [p.x + n[0] * 0.95, p.y + 1.3 + n[1] * 0.95, p.z + n[2] * 0.95], r: S.def("umbrella").umbrella.r };
  }
  /** Premier parapluie ouvert touché de face par un tir avant maxT : { sid, t }, ou null. */
  umbrellaRay(o, d, maxT, except) {
    let best = null;
    this.state.players.forEach((p, sid) => {
      if (sid === except || p.weapon !== "umbrella") return; const U = this.umbrellaOf(sid, p); if (!U) return;
      const dn = d[0] * U.n[0] + d[1] * U.n[1] + d[2] * U.n[2]; if (dn > -0.05) return; // de dos ou de profil : il ne protège pas
      const t = ((U.c[0] - o[0]) * U.n[0] + (U.c[1] - o[1]) * U.n[1] + (U.c[2] - o[2]) * U.n[2]) / dn; if (!(t > 0 && t < (best ? best.t : maxT))) return;
      const x = o[0] + d[0] * t - U.c[0], y = o[1] + d[1] * t - U.c[1], z = o[2] + d[2] * t - U.c[2];
      if (x * x + y * y + z * z < U.r * U.r) best = { sid, t };
    });
    return best;
  }
  /** Projectile contre un parapluie ouvert : normale, ou null. */
  umbrellaAt(x, y, z, r, vx, vy, vz, except) {
    let out = null;
    this.state.players.forEach((p, sid) => {
      if (out || sid === except || p.weapon !== "umbrella") return; const U = this.umbrellaOf(sid, p); if (!U || vx * U.n[0] + vy * U.n[1] + vz * U.n[2] > 0) return;
      const dx = x - U.c[0], dy = y - U.c[1], dz = z - U.c[2], h = dx * U.n[0] + dy * U.n[1] + dz * U.n[2];
      if (Math.abs(h) < r + 0.22 && dx * dx + dy * dy + dz * dz - h * h < U.r * U.r) out = { sid, n: U.n };
    });
    return out;
  }
  hitUmbrella(sid, dmg) {
    const now = Date.now(), K = S.def("umbrella").umbrella, u = this.umb.get(sid) || { hp: K.hp, at: 0, broke: 0 };
    if (now - u.at > K.rest) u.hp = K.hp; // laissé tranquille : remis en état
    u.at = now; u.hp -= dmg; const broke = u.hp <= 0; if (broke) { u.broke = now + K.broken; u.hp = K.hp; }
    this.umb.set(sid, u); this.broadcast("umbrella", { sid, k: broke ? 0 : +(u.hp / K.hp).toFixed(2), ...(broke ? { b: K.broken } : {}) });
  }
  /** Projectile contre un objet posé : normale de contact (vers l'extérieur), ou null. */
  deployAt(x, y, z, r, by = null) {
    for (const [id, dp] of this.state.deploys) {
      const B = this.deployBox(dp); if (!B || this.ownToy(dp, by) || y < dp.y - r || y > dp.y + B[1] + r) continue;
      const c = Math.cos(-dp.ry), s = Math.sin(-dp.ry), ox = x - dp.x, oz = z - dp.z, lx = ox * c + oz * s, lz = -ox * s + oz * c;
      if (Math.abs(lx) > B[0] + r || Math.abs(lz) > B[2] + r) continue;
      const nz = lz >= 0 ? 1 : -1; return { id, n: [Math.sin(dp.ry) * nz, 0, Math.cos(dp.ry) * nz] };
    }
    return null;
  }
  hitDeploy(id, dmg, by) {
    const d = this.state.deploys.get(id); if (!d || d.kind === "turret") return;
    d.hp = Math.max(0, d.hp - Math.round(dmg)); this.broadcast("deployhit", { id });
    if (d.hp <= 0) this.removeDeploy(id, true);
  }
  /** Détecteurs de mouvement : les ennemis qui bougent à portée sont signalés au propriétaire et à son équipe. */
  stepSensors(now) {
    for (const [id, d] of this.state.deploys) {
      if (d.kind !== "sensor") continue;
      const R = (S.def("sensor").deploy || {}).range || 14, seen = [];
      this.state.players.forEach((p, sid) => {
        if (sid === d.owner || p.dead || p.spec || p.loading || (d.team >= 0 && p.team === d.team && this.state.mode !== "playground")) return;
        if (Math.hypot(p.x - d.x, p.z - d.z) > R || Math.abs(p.y - d.y) > 6) return;
        const h = this.history.get(sid); if (!h || h.length < 3) return; const a = h[h.length - 3], b = h[h.length - 1];
        if (Math.hypot(b.x - a.x, b.z - a.z) / Math.max(0.05, (b.t - a.t) / 1000) > 1.4 || p.anim === "sprint" || p.anim === "jump") seen.push(sid);
      });
      if (!seen.length) continue;
      const owner = this.state.players.get(d.owner);
      for (const c of this.clients) { const q = this.state.players.get(c.sessionId); if (c.sessionId === d.owner || (q && owner && this.state.mode !== "playground" && q.team === owner.team && q.team >= 0)) c.send("sensor", { id, s: seen }); }
    }
  }
  /** Grenade de soin : nuage vert, tous les joueurs dedans récupèrent de la vie peu à peu. */
  healCloud(x, y, z, H, by) {
    const until = Date.now() + H.time * 1000, era = this.era;
    this.broadcast("healcloud", { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: H.r, t: H.time });
    const tick = () => {
      if (Date.now() > until || era !== this.era) return;
      for (const [sid, p] of this.state.players) {
        if (p.dead || p.spec || p.loading || p.hp >= p.mhp || Math.hypot(p.x - x, p.z - z) > H.r || Math.abs(p.y - y) > 2.6) continue;
        p.hp = Math.min(p.mhp, p.hp + Math.round(H.hps / 2)); this.clientOf(sid)?.send("healtick", {});
        if (by && sid !== by) this.notifyNews(this.clientOf(by), progression.record(this.accs.get(by), "healOther", { n: Math.round(H.hps / 2) }));
      }
      this.clock.setTimeout(tick, 500);
    };
    tick();
  }
  /** Boomerang : aller en ligne droite, demi-tour (au bout de sa portée ou contre un mur), retour dans la main. */
  stepBoomerang(pr, dt) {
    const P = (pr.st && pr.st.proj) || {}, owner = this.state.players.get(pr.owner), s = this.state.projs.get(pr.id);
    pr.travel = pr.travel || 0; pr.hits ||= new Set();
    const prev = [pr.x, pr.y, pr.z];
    if (!pr.ret) {
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt; pr.travel += pr.speed * dt;
      if (pr.travel >= (P.range || 17) || this.groundBelow(pr.x, pr.y + 0.1, pr.z) > pr.y - 0.05 || C.blocked(prev, [pr.x, pr.y, pr.z], this.boxes, this.alive)) { pr.ret = true; pr.hits.clear(); this.broadcast("projfx", { k: "boomturn", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) }); }
    } else {
      if (!owner || owner.dead) return this.endBoomerang(pr, false);
      const tx = owner.x, ty = owner.y + 1.3, tz = owner.z, dx = tx - pr.x, dy = ty - pr.y, dz = tz - pr.z, d = Math.hypot(dx, dy, dz) || 1, v = pr.speed * 1.08;
      if (d < 0.9) return this.endBoomerang(pr, true);
      pr.vx = dx / d * v; pr.vy = dy / d * v; pr.vz = dz / d * v; pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
    }
    const mx = (prev[0] + pr.x) / 2, my = (prev[1] + pr.y) / 2, mz = (prev[2] + pr.z) / 2; // milieu du pas : pas de cible traversée à pleine vitesse
    this.forTargets((t, sid) => {
      if (sid === pr.owner || t.dead || pr.hits.has(sid)) return;
      if (Math.min(C.distToBody(pr.x, pr.y, pr.z, t), C.distToBody(mx, my, mz, t)) < pr.radius + 0.1) {
        pr.hits.add(sid); const st = pr.st || {}, hb = t.hb, head = !!hb && pr.y > hb.head[1] - (hb.hr || 0.22);
        if (sid.startsWith("z:")) this.zinfo = { zone: this.horde.zoneAt(sid, [pr.x, pr.y, pr.z], head) };
        this.damage(pr.owner, sid, Math.round((st.dmg || 40) * (head ? st.head || 1.5 : 1)), "boomerang", { x: pr.vx * 0.12, y: 1.2, z: pr.vz * 0.12 }, head); this.zinfo = null;
        this.broadcast("projfx", { k: "bonk", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) });
      }
    });
    if (s) { s.x = +pr.x.toFixed(2); s.y = +pr.y.toFixed(2); s.z = +pr.z.toFixed(2); s.vx = +pr.vx.toFixed(2); s.vy = +pr.vy.toFixed(2); s.vz = +pr.vz.toFixed(2); }
  }
  /** Fin du boomerang : rattrapé (ou perdu) — il revient toujours dans l'inventaire de son lanceur. */
  endBoomerang(pr, caught) {
    this.removeProj(pr.id);
    const p = this.state.players.get(pr.owner); if (!p) return;
    const it = [...p.inv].find(x => x.k === "boomerang" && x.a < 1); if (it) it.a = 1;
    if (caught) this.broadcast("projfx", { k: "catch", sid: pr.owner, x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) });
  }
  removeDeploy(id, broken) { const d = this.state.deploys.get(id); if (!d) return; this.state.deploys.delete(id); this.sweetGone(id, d, broken); if (broken) this.broadcast("deploybreak", { id, kind: d.kind, x: d.x, y: d.y, z: d.z }); }

  // =====================================================================
  //  Projectiles (simulés par le serveur, affichés par tous)
  // =====================================================================
  spawnProj(kind, o, d, speed, owner, extra = {}) {
    const st = extra.st, P = (st && st.proj) || {};
    const id = "j" + (++projSeq);
    const thrown = kind.startsWith("thrown_");
    const pr = {
      id, kind, x: o[0], y: o[1], z: o[2], vx: d[0] * speed, vy: d[1] * speed + (LOBBED.has(kind) ? 3 : 0), vz: d[2] * speed,
      owner, age: 0, life: thrown ? 6 : P.life || P.fuse || 5, grav: (thrown ? (st.throwable ? st.throwable.grav : 9) : P.grav || 0) * this.gravK,
      radius: thrown ? st.throwable?.radius || 0.15 : P.radius || 0.15, bounce: P.bounce || 0, bounces: P.bounces || 0, homing: P.homing || 0, speed, fuse: P.fuse || 0,
      st, rar: extra.rar || 0, item: extra.item || "", k: extra.k ?? 1, yaw: extra.yaw || 0,
    };
    this.projs.set(id, pr);
    const s = new Proj(kind, pr.x, pr.y, pr.z); s.vx = pr.vx; s.vy = pr.vy; s.vz = pr.vz; if (kind === "harpoon" || kind === "boomerang") s.own = String(owner || "");
    this.state.projs.set(id, s);
    return pr;
  }
  removeProj(id) { this.projs.delete(id); this.state.projs.delete(id); }

  /** Événement de carte : tout le monde reçoit la même graine ; l'hélicoptère, lui, peut être abattu (voir heli.js). */
  mapEvent(k, seed = (Math.random() * 2 ** 31) >>> 0) {
    if (k === "heli") this.heli = new Heli(this, seed);
    this.broadcast("mapevent", { k, s: seed });
  }

  tick() {
    const now = Date.now(), dt = TICK / 1000;
    if (this.metro) for(const car of this.metro) Metro.update(car,(now-this.metroEpoch)*.001);
    this.loose?.step(now);
    if (this.lifts.length) this.stepLifts(now, dt);
    for (const V of this.state.vehicles.values()) if (V.driver) { const p = this.state.players.get(V.driver); if (!p || p.dead || p.spec) V.driver = ""; } // conducteur parti ou mort : le chariot s'arrête
    for (let i = 0; i < this.powerZones.length; i++) if (!this.powerZones[i].on && now >= this.powerZones[i].until) this.setPower(i, true); // le courant revient
    const evs = MAP_EVENTS[this.M.id]; // événement de carte
    if (evs && this.state.players.size) { if (!this.evNext) this.evNext = now + 45000 + Math.random() * 45000; else if (now >= this.evNext) { this.evNext = now + 140000 + Math.random() * 80000; this.mapEvent(evs[Math.floor(Math.random() * evs.length)]); } }
    if (this.heli?.over(now)) this.heli = null;
    if (this.state.variant === "cycle" && now >= (this.cycleNext || 0)) { this.cycleNext = now + 1000; this.state.cycle = Math.round((((now - this.cycleStart) / 480000 + 0.1) % 1) * 10000) / 10000; } // jour et nuit : 8 min, la partie commence en matinée
    // rechargements
    for (const [sid, r] of this.reloads) {
      const p = this.state.players.get(sid); if (!p || p.dead || p.sl !== r.slot) { this.reloads.delete(sid); continue; }
      const it = p.inv[r.slot]; if (!it.k || it.k !== r.kind) { this.reloads.delete(sid); continue; }
      if (r.mode === "shell") { while (now >= r.next && it.a < r.mag) { it.a++; r.next += r.shellMs; } if (it.a >= r.mag) this.reloads.delete(sid); }
      else if (now >= r.end) { it.a = this.heist ? this.heist.reloaded(sid, it, r.mag) : r.mag; this.reloads.delete(sid); }
    }
    // étourdissements, brûlures, lance-flammes
    for (const [sid, st] of this.stuns) {
      if (now < st.until) continue;
      const p = this.state.players.get(sid); if (p) { p.stunned = false; p.down = false; }
      this.stuns.delete(sid);
    }
    for (const [sid, b] of this.bubbles) if (now >= b.until || this.state.players.get(sid)?.dead) this.popBubble(sid);
    for (const [sid, b] of this.burns) {
      const p = this.state.players.get(sid);
      if (!p || p.dead || now > b.until || this.fireproof(sid)) { if (p) p.burning = false; this.burns.delete(sid); continue; }
      p.burning = true; b.acc += b.dps * dt;
      if (b.acc >= 2) { const n = Math.floor(b.acc); b.acc -= n; this.damage(b.by, sid, n, b.weapon || "flamethrower", null, false, true); }
    }
    if (this.firingUntil) for (const [sid, t] of this.firingUntil) if (now > t) { const p = this.state.players.get(sid); if (p) p.firing = false; this.firingUntil.delete(sid); }
    // projectiles
    for (const pr of [...this.projs.values()]) this.stepProj(pr, dt);
    if (!this.heist) this.sweetTick(now, dt);
    this.stepNpcs(dt, now); this.vie?.step(now); this.shops?.step(now);
    if (this.runs.size) street.tick(this,now);
    this.rememberNpcs(now);
    this.horde?.step(dt, now);
    this.heist?.step(dt, now);
    this.cochon?.step(now);
    if (this.swapAt && now >= this.swapAt && this.state.phase === "live") {
      this.swapAt = now + 30000;
      this.danceSlot = (this.danceSlot + 1 + Math.floor(Math.random()*(MX.dance.length-1))) % MX.dance.length;
      this.danceRar = Math.floor(Math.random()*5);
      this.broadcast("matchRules", { names:this.nearNames, swap:30000 });
      for (const [sid, p] of this.state.players) if (!p.dead && !p.spec) {
        this.reloads.delete(sid); this.charges.delete(sid);
        this.giveStartKit(p, sid);
      }
      this.broadcast("notice", { text: "Valse · " + S.def(MX.dance[this.danceSlot]).name, color: "#ffce52" });
    }
    for (const [sid, A] of this.adren) if (now >= A.until) { this.adren.delete(sid); const p = this.state.players.get(sid); if (p) p.adr = 0; this.clientOf(sid)?.send("adren", { k: 0 }); }
    for (const [sid, R] of this.regens) {
      const p = this.state.players.get(sid); if (!p || p.dead || now > R.until || R.left <= 0) { this.regens.delete(sid); continue; }
      R.acc += R.rate * dt; const n = Math.min(Math.floor(R.acc), R.left, p.mhp - p.hp); if (R.acc >= 1) R.acc -= Math.floor(R.acc);
      if (n > 0) { p.hp += n; R.left -= n; }
    }
    if ((this.regenTick = (this.regenTick || 0) + 1) % 8 === 0) for (const [sid, p] of this.state.players) { // « Récupération » : hors combat, jusqu'à la moitié de la vie
      const fx = this.fxOf(sid); if (!fx || !fx.regen || p.dead || p.hp >= p.mhp / 2 * fx.regenLimit || now - (this.lastHurt.get(sid) || 0) < 6000 * fx.regenDelay) continue;
      p.rgAcc = (p.rgAcc || 0) + fx.regen * dt * 8; if (p.rgAcc >= 1) { const n = Math.floor(p.rgAcc); p.rgAcc -= n; p.hp = Math.min(Math.ceil(p.mhp / 2 * fx.regenLimit), p.hp + n); }
    }
    if ((this.sensorTick = (this.sensorTick || 0) + 1) % 12 === 0 && this.state.deploys.size) this.stepSensors(now);
    if (this.M.id === "peniche") noce.tour(this, dt, now); // le bateau penche, le gâteau roule
    if (this.sensorTick % 12 === 6) flair.tour(this, now); // cochons renifleurs tenus en laisse
    if (this.state.mode === "playground" && !this.noPickups && !this.horde && this.sensorTick % 6 === 0) this.stepAirdrop(now);
    if (this.state.mode === "lava") this.stepLava(now, dt);
    if (this.killY != null && this.sensorTick % 3 === 0) for (const [sid, p] of this.state.players) if (!p.dead && !p.spec && !p.loading && p.y < this.killY && !p.god) this.damage("void", sid, 9999, "void", null, false, true);
    // armes lâchées : disparaissent après 60 s
    for (const [id, di] of this.dropInfo) if (now - di.t > 60000) { if (this.state.pickups.get(id)?.kind === "scrap") this.horde?.refundScrap(id, di.by); this.state.pickups.delete(id); this.dropInfo.delete(id); }
  }

  stepProj(pr, dt) {
    pr.age += dt;
    if (pr.age > pr.life) return this.projEnd(pr, null);
    if (pr.kind === "boomerang") return this.stepBoomerang(pr, dt);
    if (this.sweetStep(pr, dt)) return;
    if (pr.stuck) { // C4 / grenade collante (au décor, sur un zombie ou un joueur) : vitesse nulle pour l'affichage, suit sa cible
      const s = this.state.projs.get(pr.id); let follow = false;
      if (pr.kind === "sticky") { const k = pr.stickSid, t = !k ? null : k.startsWith("z:") ? this.horde?.zs.get(k.slice(2)) : k.startsWith("npc:") ? this.npcs?.get(k.slice(4))?.s : this.state.players.get(k);
        if (t && !t.dead) { pr.x = t.x + pr.off[0]; pr.y = (t.y || 0) + pr.off[1]; pr.z = t.z + pr.off[2]; follow = true; } else if (k) { pr.stickSid = null; pr.stuck = pr.synced = false; return; } }
      else follow = this.horde?.c4Follow(pr);
      if (s) { if (s.vx || s.vy || s.vz) { s.vx = 0; s.vy = 0; s.vz = 0; } if (follow || !pr.synced) { s.x = +pr.x.toFixed(2); s.y = +pr.y.toFixed(2); s.z = +pr.z.toFixed(2); pr.synced = true; } }
      return;
    }
    if (pr.kind === "zrocket" && pr.age > 0.12 && this.horde) { // le Zombifier traque les zombies devant lui
      let best = null, bd = Infinity; const cur = this.norm([pr.vx, pr.vy, pr.vz]);
      this.horde.forTargets((t,id) => {
        const v=[t.x-pr.x,t.y+1-pr.y,t.z-pr.z], d=Math.hypot(...v);
        if(d<.01 || d>26) return;
        const dot=(v[0]*cur[0]+v[1]*cur[1]+v[2]*cur[2])/d, locked=id===pr.lock;
        const score=(1-dot)*80+d*.04-(locked?4:0);
        if(dot<(locked ? .90:.97) || score>=bd || C.trace([pr.x,pr.y,pr.z],this.norm(v),d,this.boxes,this.alive,[],this.M.inHole).t<d-.01) return;
        bd=score; best=t; pr.nextLock=id;
      });
      pr.lock=best ? pr.nextLock : null;
      if (best) { const want = this.norm([best.x - pr.x, best.y + 1 - pr.y, best.z - pr.z]), k = Math.min(1, 1.6 * dt); const nd = this.norm([cur[0] + (want[0] - cur[0]) * k, cur[1] + (want[1] - cur[1]) * k, cur[2] + (want[2] - cur[2]) * k]); pr.vx = nd[0] * pr.speed; pr.vy = nd[1] * pr.speed; pr.vz = nd[2] * pr.speed; }
    }
    if (pr.homing && pr.kind !== "zrocket") {
      let best = null, bd = 30;
      const shooter = this.state.players.get(pr.owner);
      const track = (t, sid) => {
        if (sid === pr.owner || t.dead || t.spec || t.loading) return;
        if (this.state.mode !== "playground" && t.team >= 0 && t.team === shooter?.team) return;
        const dx=t.x-pr.x, dy=t.y+.9-pr.y, dz=t.z-pr.z;
        if (pr.kind==="duck" && dx*pr.vx+dy*pr.vy+dz*pr.vz<=0) return;
        const d=Math.hypot(dx,dy,dz);
        if(d>=bd) return;
        if(pr.kind==="duck" && C.blocked([pr.x,pr.y,pr.z],[t.x,t.y+.9,t.z],this.boxes,this.alive))return;
        bd=d;best=t;
      };
      if(this.horde)this.horde.forTargets(track);
      else this.state.players.forEach(track);
      if (this.state.deploys?.size) best = this.decoyNear(pr, 16) || best; // un ballon-leurre les rend fous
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
      if (this.heli && this.heli.touch(pr)) return;
      // joueurs
      let hitP = null;
      const zOwned = typeof pr.owner === "string" && pr.owner.startsWith("z:"), passive = pr.kind === "meat" || pr.kind === "c4";
      this.forTargets((t, sid) => {
        if (hitP || t.dead || t.loading || (sid === pr.owner && pr.age < 0.4)) return;
        if (sid !== pr.owner && !sid.includes(":") && this.allied(pr.owner, t)) return; // il passe à côté d'un coéquipier : comme les balles, il ne le blesserait pas
        if (sid === pr.owner && (pr.kind === "dragee" || pr.kind === "bulle" || SWEET.SWEET_KINDS.has(pr.kind))) return; // jamais prise dans sa propre bulle
        if (PICKY.has(pr.kind) && (t.spec || t.loading || (this.horde && !sid.startsWith("z:")) ||
            (this.state.mode!=="playground" && t.team>=0 && t.team===this.state.players.get(pr.owner)?.team))) return;
        if (zOwned && sid.startsWith("z:")) return; // flèches des archers : seulement les joueurs
        if (passive && (pr.kind === "meat" || !sid.startsWith("z:"))) return; // la viande traverse tout ; le C4 se colle aux zombies
        if (C.distToBody(pr.x, pr.y, pr.z, t) < pr.radius + 0.05) hitP = { t, sid };
      });
      if (hitP && pr.kind === "c4") { pr.vx = pr.vy = pr.vz = 0; pr.stuck = true; this.horde?.c4Stick(pr, hitP.sid); this.broadcast("projfx", { k: "stick", x: pr.x, y: pr.y, z: pr.z }); return; }
      if (hitP && pr.kind === "sticky") { const t = hitP.t; pr.vx = pr.vy = pr.vz = 0; pr.stuck = true; pr.stickSid = hitP.sid; pr.off = [pr.x - t.x, pr.y - (t.y || 0), pr.z - t.z]; this.broadcast("projfx", { k: "sticky", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2), on: 1 }); return; }
      if (hitP && pr.kind === "petards") hitP = null; // ils sautillent entre les pieds
      if (hitP && pr.kind === "chicken" && pr.st?.proj?.run) { // il se cogne, puis se met à courir
        if (hitP.sid !== pr.owner) { if (hitP.sid.startsWith("z:")) this.zinfo = { zone: "tr" }; this.damage(pr.owner, hitP.sid, Math.round(pr.st.dmg), "chicken", { x: pr.vx * 0.2, y: 1, z: pr.vz * 0.2 }, false); this.zinfo = null; }
        return void this.startRun(pr);
      }
      if (hitP) return this.projEnd(pr, hitP);
      // décor + sol
      let n = null;
      const rr = pr.radius + 0.01;
      for (const b of this.boxes.near(pr.x - rr, pr.z - rr, pr.x + rr, pr.z + rr)) { if (b.id && !this.alive(b.id)) continue; const c = C.sphereBox(pr.x, pr.y, pr.z, pr.radius, b); if (c) { n = c.n; pr.x += n[0] * c.pen; pr.y += n[1] * c.pen; pr.z += n[2] * c.pen; break; } }
      if (!n && pr.y < pr.radius && pr.y > -1 && !this.M.inHole(pr.x, pr.z)) { n = [0, 1, 0]; pr.y = pr.radius; }
      if (!n && this.state.deploys.size) { const dp = this.deployAt(pr.x, pr.y, pr.z, pr.radius, pr.owner); if (dp) { n = dp.n; if (!HARMLESS.has(pr.kind)) this.hitDeploy(dp.id, (pr.st && pr.st.dmg) || 20, pr.owner); } } // bouclier déployé
      if (!n) { const um = this.umbrellaAt(pr.x, pr.y, pr.z, pr.radius, pr.vx, pr.vy, pr.vz, pr.owner); if (um) { n = um.n; if (!HARMLESS.has(pr.kind)) this.hitUmbrella(um.sid, (pr.st && pr.st.dmg) || 20); } } // parapluie ouvert
      if (n) {
        if (pr.kind === "c4") { pr.vx = pr.vy = pr.vz = 0; pr.stuck = true; this.broadcast("projfx", { k: "stick", x: pr.x, y: pr.y, z: pr.z }); break; }
        if (pr.kind === "sticky") { pr.vx = pr.vy = pr.vz = 0; pr.stuck = true; this.broadcast("projfx", { k: "sticky", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) }); break; }
        if (pr.kind === "meat") { // rebondit un peu, puis reste au sol : appât
          const dot = pr.vx * n[0] + pr.vy * n[1] + pr.vz * n[2]; pr.vx -= 1.2 * dot * n[0]; pr.vy -= 1.2 * dot * n[1]; pr.vz -= 1.2 * dot * n[2]; pr.vx *= 0.55; pr.vz *= 0.55;
          if (Math.hypot(pr.vx, pr.vy, pr.vz) < 1.6 || (pr.bnc = (pr.bnc || 0) + 1) > 4) return this.projEnd(pr, null);
          continue;
        }
        if (pr.kind === "dragee") { // chaque rebond la fait grossir ; après le dernier, elle éclate
          if ((pr.hits = (pr.hits || 0) + 1) > pr.bounces) return this.projEnd(pr, null);
          const dot = pr.vx * n[0] + pr.vy * n[1] + pr.vz * n[2], e = (1 + (pr.bounce || 0.72)) * dot;
          pr.vx -= e * n[0]; pr.vy -= e * n[1]; pr.vz -= e * n[2];
          this.broadcast("projfx", { k: "candy", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2), n: pr.hits });
          continue;
        }
        if (pr.kind === "chicken" && this.startRun(pr)) return;
        if (pr.kind === "chicken" && (pr.hits = (pr.hits || 0) + 1) >= 2) return this.projEnd(pr, null);
        if (pr.kind === "duck" && pr.bounces > 0) { // un rebond furieux, puis la suite explose
          pr.bounces--; const dot = pr.vx * n[0] + pr.vy * n[1] + pr.vz * n[2], e = (1 + (pr.bounce || 0.75)) * dot;
          pr.vx -= e * n[0]; pr.vy -= e * n[1]; pr.vz -= e * n[2]; this.broadcast("projfx", { k: "quack", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) }); continue;
        }
        if (pr.kind === "petards") pr.hits = (pr.hits || 0) + 1;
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
    if (pr.kind === "boomerang") return this.endBoomerang(pr, false);
    if (this.sweetEnd(pr, hit)) return;
    this.removeProj(pr.id);
    const st = pr.st || {}, P = st.proj || {};
    if (pr.kind === "smoke") return this.broadcast("smoke", { x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2), t: P.smoke || 14 });
    if (pr.kind === "dragee") { const E = P.explode || { r: 2.6, dmg: 46 }; return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg * (1 + 0.12 * Math.min(3, pr.hits || 0)), pr.owner, "s1_dragees", "dragee"); }
    if (pr.kind === "bulle") {
      if (!hit) return this.broadcast("projfx", { k: "bubble", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) });
      if (hit.sid.startsWith("z:")) this.zinfo = { zone: "tr" };
      this.damage(pr.owner, hit.sid, Math.round(st.dmg || 26), "s1_bulles", null, false); this.zinfo = null;
      if (!this.trapInBubble(pr.owner, hit.sid, P.bubble)) this.broadcast("projfx", { k: "bubble", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) });
      return;
    }
    if (pr.kind === "sticky") { const E = P.explode || { r: 4.4, dmg: 95 }; return this.explodeAt(pr.x, pr.y + 0.05, pr.z, E.r, E.dmg, pr.owner, "sticky", "grenade"); }
    if (pr.kind === "healnade") return this.healCloud(pr.x, pr.y, pr.z, P.heal || { r: 4.2, hps: 6, time: 10 }, pr.owner);
    if (pr.kind === "harpoon") { // harpon : touche, puis tire la cible vers le tireur
      this.broadcast("projfx", { k: hit ? "harpoon" : "thunk", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2), sid: pr.owner, t: hit ? hit.sid : "" });
      if (hit) {
        const own = this.state.players.get(pr.owner), t = hit.t, dx = own ? own.x - t.x : -pr.vx, dz = own ? own.z - t.z : -pr.vz, l = Math.hypot(dx, dz) || 1, pull = Math.min(P.pull || 13, l * 2.2);
        const hb = t.hb, head = !!hb && pr.y > hb.head[1] - (hb.hr || 0.22);
        if (hit.sid.startsWith("z:")) this.zinfo = { zone: this.horde.zoneAt(hit.sid, [pr.x, pr.y, pr.z], head) };
        this.damage(pr.owner, hit.sid, Math.round((st.dmg || 48) * (head ? st.head || 1.6 : 1)), "harpoon", { x: dx / l * pull, y: 3.2, z: dz / l * pull }, head); this.zinfo = null;
      }
      return;
    }
    if (pr.kind === "shock") { const E = P.explode; return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, "shock", "shock", null, E.force); }
    if (pr.kind === "flare") { const E = P.explode || { r: 2.5, dmg: 40 }; return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, "flaregun", "flare"); }
    if (pr.kind === "molotov") { // cocktail : flaques de feu, brûle ceux qui sont dedans
      const F = P.fire || { r: 3.5, dps: 14, time: 5 }, x = pr.x, y = pr.y, z = pr.z, until = Date.now() + F.time * 1000, era = this.era;
      this.broadcast("fire", { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: F.r, t: F.time });
      const burnZone = () => {
        if (Date.now() > until || era !== this.era) return;
        this.forTargets((t, sid) => { if (t.dead || Math.hypot(t.x - x, t.z - z) > F.r || Math.abs(t.y - y) > 2.5) return; if (!sid.includes(":") && sid !== pr.owner && !this.foe(pr.owner, sid, t)) return; if (sid.startsWith("npc:")) return this.damage(pr.owner, sid, Math.round(F.dps / 2), "molotov", null, false);
          if (sid.startsWith("z:")) { this.horde?.ignite(sid.slice(2), F.dps * 2, 2500, pr.owner); return; }
          const b = this.burns.get(sid); this.burns.set(sid, { until: Math.max(b?.until || 0, Date.now() + 1500), by: pr.owner, dps: F.dps, acc: b?.acc || 0, weapon: "molotov" }); });
        this.clock.setTimeout(burnZone, 500);
      };
      return burnZone();
    }
    if (pr.kind === "snowball" || pr.kind === "pebble") {
      this.broadcast("projfx", { k: pr.kind === "snowball" ? "poof" : "clink", x: pr.x, y: pr.y, z: pr.z });
      if (hit) { this.damage(pr.owner, hit.sid, Math.round(st.dmg || 20), pr.kind === "snowball" ? "snowball" : "slingshot", { x: pr.vx * 0.1, y: 0.8, z: pr.vz * 0.1 }, false) && P.stun && this.stun(hit.sid, P.stun, false); }
      return;
    }
    if (pr.kind === "meat") { if (this.horde) this.horde.addLure(pr.x, this.groundBelow(pr.x, pr.y + 0.2, pr.z) + 0.08, pr.z, pr.item==="meatDeluxe"?160:100, "",pr.item,pr.owner); return; }
    if (pr.kind === "c4") { this.horde?.c4.delete(pr.id); return; }
    if (pr.kind === "rarrow") { // flèche d'un archer pourri
      this.broadcast("projfx", { k: hit ? "stab" : "thunk", x: pr.x, y: pr.y, z: pr.z });
      if (hit && !hit.sid.startsWith("z:")) this.horde?.hurt(null, hit.sid, Math.round(st.dmg || 18), "zarrow", { x: pr.vx * 0.05, y: 0.4, z: pr.vz * 0.05 }, pr.owner);
      return;
    }
    if (pr.kind === "acid") { // boule d'acide d'un cracheur : éclabousse, puis une flaque ronge le sol
      this.broadcast("projfx", { k: "splat", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2) });
      if (hit && !hit.sid.startsWith("z:")) this.horde?.hurt(null, hit.sid, Math.round(st.dmg || 9), "zacid", { x: pr.vx * 0.04, y: 0.3, z: pr.vz * 0.04 }, pr.owner);
      this.horde?.acidPool(pr.x, pr.z, pr.owner, this.horde.district ? this.groundBelow(pr.x, pr.y + .2, pr.z) : 0);
      return;
    }
    if (pr.kind === "zarrow") { // arc récupéré sur un archer
      this.broadcast("projfx", { k: hit ? "stab" : "thunk", x: pr.x, y: pr.y, z: pr.z });
      if (hit) {
        const hb = hit.t.hb, head = !!hb && pr.y > hb.head[1] - (hb.hr || 0.22);
        if (hit.sid.startsWith("z:")) this.zinfo = { zone: this.horde.zoneAt(hit.sid, [pr.x, pr.y, pr.z], head) };
        this.damage(pr.owner, hit.sid, Math.round((st.dmg || 75) * (head ? st.head || 2 : 1)), "zbow", { x: pr.vx * 0.06, y: 0.5, z: pr.vz * 0.06 }, head); this.zinfo = null;
      }
      return;
    }
    if (pr.kind === "zrocket") { const E = P.explode || { r: 6.5, dmg: 240 }; return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, "zombifier", "zrocket"); }
    if (pr.kind === "duck" || pr.kind === "rocket" || pr.kind === "grenade" || pr.kind === "chicken") {
      const E = P.explode || { r: 3, dmg: 40 };
      if (pr.kind === "duck") this.broadcast("projfx", { k: "quack", x: +pr.x.toFixed(2), y: +pr.y.toFixed(2), z: +pr.z.toFixed(2), end: 1 }); // dernier coin-coin
      return this.explodeAt(pr.x, pr.y, pr.z, E.r, E.dmg, pr.owner, pr.kind === "rocket" ? "rpg" : pr.kind==="duck"?"ducks":pr.kind, pr.kind==="duck"?"grenade":pr.kind);
    }
    if (pr.kind === "arrow") { // carreau d'arbalète : gros dégâts, se plante dans le décor
      this.broadcast("projfx", { k: hit ? "stab" : "thunk", x: pr.x, y: pr.y, z: pr.z });
      if (hit) this.damage(pr.owner, hit.sid, Math.round(st.dmg || 90), "crossbow", { x: pr.vx * 0.08, y: 0.6, z: pr.vz * 0.08 }, false);
      return;
    }
    if (pr.kind === "sausage") {
      this.broadcast("projfx", { k: "boing", x: pr.x, y: pr.y, z: pr.z });
      if (hit && this.damage(pr.owner, hit.sid, Math.round(st.dmg || 12), "sausage", { x: pr.vx * 0.15, y: 1, z: pr.vz * 0.15 }, false)) { this.stun(hit.sid, P.stun || 900, false); }
      return;
    }
    if (pr.kind === "pillow") {
      this.broadcast("projfx", { k: "poof", x: pr.x, y: pr.y, z: pr.z });
      if (hit && this.damage(pr.owner, hit.sid, Math.round(st.dmg || 35), "pillow", { x: pr.vx * 0.12, y: 0.5, z: pr.vz * 0.12 }, false)) { this.stun(hit.sid, P.down || 1400, true); }
      return;
    }
    if (pr.kind.startsWith("thrown_")) {
      const T = st.throwable || {};
      const sound = pr.item === "crt" ? "crt" : !hit ? "clang" : pr.item === "pan" ? "bonk" : "stab";
      this.broadcast("projfx", { k:sound, x:pr.x, y:pr.y, z:pr.z });
      if (hit) {
        this.ctx = "thrown"; const landed = this.damage(pr.owner, hit.sid, Math.round(T.dmg || 40), pr.item, { x: pr.vx * 0.1, y: 1, z: pr.vz * 0.1 }, false); this.ctx = null;
        if (landed && T.down) this.stun(hit.sid, T.down, true);
      }
      if(pr.item==="crt")return;
      const x = hit ? hit.t.x : pr.x, z = hit ? hit.t.z : pr.z;
      this.drop(pr.item, x, hit ? hit.t.y : this.groundBelow(x, pr.y, z), z, null, pr.rar, 0, 1);
    }
  }

  /** Hauteur du sol sous un point (décor compris). */
  groundBelow(x, y, z) {
    // Les dalles des catacombes sont plus basses que la valeur de secours.
    let g = y < -0.5 || this.M.inHole(x, z) ? -Infinity : 0;
    for (const b of this.boxes.near(x, z, x, z)) {
      if (b.id && !this.alive(b.id)) continue;
      if (x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && b.max[1] <= y + 0.3 && b.max[1] > g) g = b.max[1];
    }
    return g === -Infinity ? -4 : g;
  }

  // =====================================================================
  //  Explosions, dégâts, états
  // =====================================================================
  explodeBarrel(id, bySid) {
    const b = this.props.get(id);
    if (!b || !b.alive) return;
    b.alive = false;
    this.notifyNews(this.clientOf(bySid), progression.record(this.accs.get(bySid), "barrel"));
    this.explodeAt(b.x, b.y + 0.5, b.z, BLAST_BARREL.r, BLAST_BARREL.dmg * (this.fxOf(bySid)?.boomDmg || 1), bySid, "explosion", "barrel", id);
  }
  explodeAt(cx, cy, cz, radius, maxDmg, bySid, weapon, kind, barrelId, forceMul = 1) {
    this.loose?.blast(cx,cy,cz,radius);
    const destroyed = [], chain = [], wallR = WALL_BREAK[kind] || 0;
    const propR = Math.min(5, radius * 0.75);
    let walls = 0;
    for (const [pid, pr] of this.props) {
      if (!pr.alive) continue;
      if (pr.type === "wall") { if (wallR && boxDist(pr.box, cx, cy, cz) < wallR) { pr.alive = false; destroyed.push(pid); walls++; } continue; }
      const d = Math.hypot(pr.x - cx, pr.y + pr.h / 2 - cy, pr.z - cz);
      if (d > propR) continue;
      if (pr.type === "door") { this.toggleDoor(pid, bySid, true); continue; } // porte fermée soufflée : grande ouverte (comme enfoncée)
      if (pr.type === "barrel") chain.push(pid); else { pr.alive = false; destroyed.push(pid); }
    }
    for (const [pid, pr] of this.props) {
      if (pr.alive && pr.lvl > 0 && destroyed.some(d => { const o = this.props.get(d); return Math.hypot(o.x - pr.x, o.z - pr.z) < 1.2; })) { pr.alive = false; destroyed.push(pid); }
    }
    if (walls) { walls += this.collapseWalls(destroyed); this.notifyNews(this.clientOf(bySid), progression.record(this.accs.get(bySid), "wall", { n: walls })); }
    this.broadcast("explode", { id: barrelId, kind, r: radius, x: cx, y: cy, z: cz, destroyed });
    this.heli?.blast(cx, cy, cz, radius, maxDmg, bySid);
    this.blast = { x: cx, y: cy, z: cz, r: radius };
    this.forTargets((t, sid) => {
      if (t.dead) return;
      const dx = t.x - cx, dy = t.y + 0.9 - cy, dz = t.z - cz, d = Math.hypot(dx, dy, dz);
      if (d > radius) return;
      if (C.blocked([cx, cy, cz], [t.x, t.y + 1, t.z], this.boxes, this.alive) && d > 1.5) return; // un mur protège du souffle
      const k = 1 - d / radius, h = Math.hypot(dx, dz) || 1, force = (6 + 16 * k) * forceMul;
      this.ctx = "boom"; this.damage(bySid, sid, Math.max(1, Math.round(maxDmg * Math.pow(k, 1.2))), weapon, { x: dx / h * force, y: (5 + 9 * k) * forceMul, z: dz / h * force }, false); this.ctx = null;
    });
    this.blast = null;
    for (const [id, d] of [...(this.state.deploys || [])]) { const B = this.deployBox(d); if (!B) continue; const l = Math.hypot(d.x - cx, d.y + B[1] / 2 - cy, d.z - cz); if (l < radius) this.hitDeploy(id, maxDmg * (1 - l / radius), bySid); } // boucliers et objets posés souffrent aussi du souffle
    for (const c of chain) this.clock.setTimeout(() => this.explodeBarrel(c, bySid), 180);
    const back = [barrelId, ...destroyed.filter(i => this.props.get(i).type !== "wall")].filter(Boolean);
    if (back.length) this.restoreLater(back, PROP_RESTORE);
    if (walls) this.restoreLater(destroyed.filter(i => this.props.get(i).type === "wall"), WALL_RESTORE);
  }
  /** Remet en place des objets détruits. Ceux qu'un joueur, un passant ou un zombie occupe attendent qu'il s'écarte (sinon il resterait coincé dedans). */
  restoreLater(ids, ms) {
    this.clock.setTimeout(() => {
      const ok = [], wait = [];
      for (const i of ids) { const pr = this.props.get(i); if (pr && !pr.alive) (this.propBusy(pr) ? wait : ok).push(i); }
      for (const i of ok) { this.cracks?.delete(i);this.props.get(i).alive = true; }
      if (ok.length) this.broadcast("restore", { ids: ok });
      if (wait.length) this.restoreLater(wait, 2000);
    }, ms);
  }
  propBusy(pr) {
    const b = pr.box, r = pr.type === "barrier" ? 2.1 : 1.1; let busy = false;
    this.forTargets(t => {
      if (busy || t.dead || t.y + 1.9 < pr.y || t.y > pr.y + pr.h) return;
      if (b ? t.x > b.min[0] - 0.45 && t.x < b.max[0] + 0.45 && t.z > b.min[2] - 0.45 && t.z < b.max[2] + 0.45 : Math.hypot(t.x - pr.x, t.z - pr.z) < r) busy = true;
    });
    return busy;
  }
  /** Appuis des murs cassables : un panneau posé au sol ou sur du décor fixe tient toujours ; sinon il tient tant qu'un
   *  voisin cassable (dessous ou à côté) est debout. Un appui par le haut ne compte pas. */
  linkWalls() {
    const near = (a, b) => a.min[0] <= b.max[0] + 0.03 && a.max[0] >= b.min[0] - 0.03 && a.min[1] <= b.max[1] + 0.03 && a.max[1] >= b.min[1] - 0.03 && a.min[2] <= b.max[2] + 0.03 && a.max[2] >= b.min[2] - 0.03;
    for (const w of this.walls) {
      const b = w.box; if (b.min[1] < 0.06) { w.fixed = true; continue; }
      for (const o of this.boxes.near(b.min[0] - 0.1, b.min[2] - 0.1, b.max[0] + 0.1, b.max[2] + 0.1)) {
        if (o.pass || o.min === b.min || !near(o, b) || o.min[1] >= b.max[1] - 0.03) continue;
        if (!o.id) { w.fixed = true; break; }
        const n = o.id[0] === "w" && this.props.get(o.id); if (n && n !== w && !w.nb.includes(n)) w.nb.push(n);
      }
    }
  }
  /** Les panneaux dont tous les appuis viennent de tomber tombent aussi (ajoutés à la liste). Rend le nombre tombé. */
  collapseWalls(destroyed) {
    let n = 0;
    for (let again = true; again;) {
      again = false;
      for (const w of this.walls) if (w.alive && !w.fixed && w.nb.length && w.nb.every(o => !o.alive)) { w.alive = false; destroyed.push(w.box.id); n++; again = true; }
    }
    return n;
  }

  /** down : mis à terre (ne bouge plus, vise mal, peut tirer). Sinon étourdi (ne peut rien faire, très bref). */
  stun(sid, ms, down) {
    const p = this.state.players.get(sid); if (!p || p.dead) return;
    if (this.bubbles?.has(sid) || (this.bubbleSafe?.get(sid)?.stun || 0) > Date.now()) return; // la bulle ne s'enchaîne pas avec un étourdissement
    const cur = this.stuns.get(sid) || { until: 0 };
    ms *= this.fxOf(sid)?.stunRes || 1; // compétence « Tête dure »
    cur.until = Math.max(cur.until, Date.now() + ms); this.stuns.set(sid, cur);
    if (down) p.down = true; else { p.stunned = true; this.reloads.delete(sid); } this.charges?.delete(sid); // une charge commencée avant ne compte plus
    this.stopHeal(sid);
    this.clientOf(sid)?.send("stun", { ms, down: !!down });
  }

  // ---- Canon à bulles : la cible flotte sur place un court instant. Un coup reçu crève la bulle (et y perd la moitié de sa force),
  // la cible la crève elle-même au bout de B.self s, puis elle est à l'abri de toute bulle pendant B.immune s. ----
  /** Même équipe (jamais de coup allié) ; en Playground, tout le monde est adversaire. */
  allied(bySid, t) { const a = this.state.players.get(bySid); return !!a && this.state.mode !== "playground" && t.team >= 0 && a.team === t.team; }
  /** Enferme un joueur ou un zombie. Renvoie true si la bulle s'est formée. */
  trapInBubble(by, sid, B) {
    if (!B || sid === by) return false;
    if (sid.startsWith("z:")) return !!this.horde?.trapInBubble(sid.slice(2), B);
    const t = this.state.players.get(sid), now = Date.now();
    if (!t || t.dead || t.spec || t.loading || t.god || this.allied(by, t) || this.bubbles.has(sid) || (this.bubbleSafe.get(sid)?.until || 0) > now) return false;
    if (this.state.mode !== "playground" && this.state.phase !== "live") return false;
    for (const V of this.state.vehicles?.values() || []) if (V.driver === sid) return false; // au volant d'un chariot : trop lourd
    const ms = B.time * 1000 * (this.fxOf(sid)?.stunRes || 1), free = Math.min(ms, B.self * 1000);
    this.bubbles.set(sid, { until: now + ms, free: now + free, immune: B.immune * 1000, x: t.x, z: t.z });
    this.stopHeal(sid); this.reloads.delete(sid); this.charges.delete(sid);
    this.broadcast("bubble", { t: sid, ms: Math.round(ms), free: Math.round(free) });
    return true;
  }
  /** La bulle éclate : la cible retombe, protégée quelque temps contre une nouvelle bulle. */
  popBubble(sid, by = "") {
    const b = this.bubbles.get(sid); if (!b) return;
    const now = Date.now(); this.bubbles.delete(sid); this.bubbleSafe.set(sid, { until: now + b.immune, stun: now + 1000 });
    this.broadcast("bubblepop", { t: sid, by });
  }

  /** Point d'entrée unique pour les dégâts. Renvoie true si un joueur a vraiment encaissé le coup (ni allié, ni parade, ni chargement). */
  damage(attackerSid, targetSid, amount, weapon, impulse, head, quiet, ap = 0) {
    if (this.heist) return typeof targetSid === "string" && targetSid.startsWith("h:") ? this.heist.damage(attackerSid, targetSid.slice(2), amount, weapon, impulse, head) : false; // braquage : seuls les gardes encaissent
    if (!quiet && this.choco?.size && typeof targetSid === "string" && targetSid.includes(":")) amount *= this.crackShell(targetSid, weapon);
    if (typeof targetSid === "string" && targetSid.startsWith("npc:")) return this.damageNpc(attackerSid, targetSid.slice(4), amount, weapon, impulse, head);
    if (typeof targetSid === "string" && targetSid.startsWith("z:")) return this.horde?.damage(attackerSid, targetSid.slice(2), amount, weapon, impulse, head, this.zinfo);
    const a = this.state.players.get(attackerSid), t = this.state.players.get(targetSid);
    if (!t || t.dead || t.spec || t.loading || amount <= 0 || t.god) return; // en chargement : intouchable (god : tests en local)
    if (a !== t && this.allied(attackerSid, t)) return; // pas de tir allié
    if (this.state.mode !== "playground" && this.state.phase !== "live" && weapon !== "respawn") return;
    const ft = this.fxOf(targetSid), fa = a && a !== t ? this.fxOf(attackerSid) : null, ctx = this.ctx, D = S.def(weapon);
    if (D && D.arch === "melee" && ctx !== "thrown" && a && a !== t && (this.parries?.get(targetSid) || 0) > Date.now()) {
      const dx = a.x - t.x, dz = a.z - t.z, l = Math.hypot(dx, dz) || 1;
      if ((dx * Math.sin(t.ry) + dz * Math.cos(t.ry)) / l > 0.2) { this.parries.delete(targetSid); this.stun(attackerSid, 1000, false); this.broadcast("parried", { sid: targetSid, by: attackerSid }); this.notifyNews(this.clientOf(targetSid), progression.record(this.accs.get(targetSid), "parry", {})); return; }
    }
    if (!quiet && this.choco?.size && weapon !== "respawn") amount = Math.round(amount * this.crackShell(targetSid, weapon)); // la coque de chocolat casse
    if (weapon !== "respawn") { // compétences et adrénaline des deux joueurs
      const melee = !!D && D.arch === "melee" && ctx !== "thrown", boom = ctx === "boom", burn = quiet && (weapon === "flamethrower" || weapon === "molotov" || weapon === "dragon");
      let k = 1;
      if (fa) {
        if (melee && fa.berserk && a.hp <= 35) k *= 1.04;
        if (melee && t.sh > 0) k *= fa.meleeShield;
        if (!melee && !boom && !burn && ctx !== "thrown" && a.anim === "aim") k *= fa.aimDmg;
        if (fa.streakDmg) k *= 1 + fa.streakDmg * Math.min(3, a.streak);
      }
      const A1 = a && a !== t ? this.adren.get(attackerSid) : null, A2 = this.adren.get(targetSid);
      if (A1) k *= A1.deal; if (A2) k *= A2.take;
      if (ft) { k *= ft.dmgRes; if (melee) k *= ft.meleeRes; if (boom) k *= ft.boomRes; if (burn) k *= ft.burnRes; }
      if (this.horde && a === t) k *= 0.5; // Décharge : ses propres explosions font moitié moins mal
      if (t.weapon === "umbrella" && !burn && !["hitscan", "ricochet", "charge"].includes(D?.arch) && this.umbrellaOf(targetSid, t)) { // parapluie ouvert : coups et explosions de face amortis (les balles, elles, s'arrêtent sur la toile)
        const src = a || (typeof attackerSid === "string" && attackerSid.startsWith("z:") ? this.horde?.zs.get(attackerSid.slice(2)) : null);
        if (src && src !== t) { const dx = src.x - t.x, dz = src.z - t.z, l = Math.hypot(dx, dz) || 1; if ((dx * Math.sin(t.ry) + dz * Math.cos(t.ry)) / l > 0.3) { k *= boom ? 0.5 : S.def("umbrella").umbrella.block; this.hitUmbrella(targetSid, amount * 0.6); } }
      }
      if (k !== 1) amount = Math.max(1, Math.round(amount * k));
    }
    // le bouclier encaisse d'abord ; puis le gilet réduit les dégâts restants et s'use jusqu'à casser
    const one = this.state.mutator === "hit" && a && a !== t;
    if (one) amount = t.hp + t.ar + t.sh;
    if (!quiet && weapon !== "respawn" && this.bubbles?.has(targetSid)) { if (!one) amount = Math.max(1, Math.round(amount / 2)); this.popBubble(targetSid, attackerSid); } // la bulle amortit le coup qui la crève
    const absorbed = Math.min(t.sh, amount); let rest = amount - absorbed, armorHit = 0, broke = false;
    if (t.ar > 0 && rest > 0 && weapon !== "respawn") {
      armorHit = Math.min(t.ar, rest);
      rest -= Math.round(armorHit * (1-ap) * (S.ARMOR_CUT + (ft?.armorCut || 0)));
      t.ar -= armorHit; broke = t.ar <= 0;
    }
    let hpLoss = Math.min(t.hp, rest), lucky = 0;
    if (!one && hpLoss >= t.hp && weapon !== "respawn" && weapon !== "void") { // (une chute hors de la carte reste mortelle, sinon on tombe sans fin) super adrénaline : impossible de descendre sous 1 PV
      if (this.adren.get(targetSid)?.floor) hpLoss = t.hp - 1;
      else if ((lucky = this.spendLuck(targetSid))) hpLoss = Math.max(0, t.hp - lucky); // dragée porte-bonheur
    }
    const real = absorbed + hpLoss;
    t.sh -= absorbed; t.hp = lucky || t.hp - hpLoss; t.dmgTaken += real;
    if (real > 0) this.lastHurt.set(targetSid, Date.now());
    if (broke) this.broadcast("vestBreak", { sid: targetSid });
    if (a && a !== t) a.dmgDealt += real;
    if (t.healing && !S.def(t.healing)?.heal?.mobile) this.stopHeal(targetSid);
    if (!quiet || t.hp <= 0) this.broadcast("hit", { target: targetSid, attacker: attackerSid, amount, weapon: head ? "headshot" : weapon, impulse, sh: absorbed || undefined });
    else this.clientOf(targetSid)?.send("hit", { target: targetSid, attacker: attackerSid, amount, weapon, impulse: null, burn: 1, sh: absorbed || undefined });
    if (a && a !== t && real > 0) this.notifyNews(this.clientOf(attackerSid), progression.record(this.accs.get(attackerSid), "damage", { amount: real }));
    if (t.hp > 0) return true;
    t.dead = true; t.deaths++; t.streak = 0; t.down = false; t.stunned = false; t.burning = false;
    if (this.adren.delete(targetSid)) this.clientOf(targetSid)?.send("adren", { k: 0 }); t.adr = 0; this.regens.delete(targetSid);
    for (const it of t.inv) if (it.k && S.def(it.k).mag) it.a = this.magOf(targetSid, it.k, it.r); // armes rechargées
    this.stuns.delete(targetSid); this.burns.delete(targetSid); this.reloads.delete(targetSid); this.charges?.delete(targetSid); this.stopHeal(targetSid); this.sweetForget(targetSid);
    progression.record(this.accs.get(targetSid), "death");
    if (a && attackerSid !== targetSid) {
      a.kills++; a.streak++; a.bestStreak = Math.max(a.bestStreak, a.streak); this.shops?.elimination(attackerSid);
      this.notifyNews(this.clientOf(attackerSid), progression.record(this.accs.get(attackerSid), "kill", { weapon, head, streak: a.streak, rar: a.wr, skin: a.skin, map: this.M.id }));
      if (fa && !a.dead) { // bonus d'élimination des compétences
        if (fa.meleeLifesteal && D && D.arch === "melee" && ctx !== "thrown") a.hp = Math.min(a.mhp, a.hp + fa.meleeLifesteal);
        if (fa.killShield) a.sh = Math.min(100, a.sh + fa.killShield);
        if (fa.headRefill && head) { const it = a.sl >= 0 ? a.inv[a.sl] : null; if (it && it.k && S.def(it.k).mag) { const mag = this.magOf(attackerSid, it.k, it.r); it.a = Math.min(mag, it.a + Math.ceil(mag * fa.headRefill)); } }
        if (fa.killSpeed) this.clientOf(attackerSid)?.send("boost", { speed: 1.05, time: 1.5, quiet: 1 });
      }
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
    this.broadcast("kill", { killer: a ? a.name : attackerSid === "lava" ? "La lave" : attackerSid === "void" ? this.M.data.killName || "La chute" : this.horde?.nameOf(attackerSid) || "?", victim: t.name, victimSid: targetSid, self: attackerSid === targetSid, weapon: head ? "headshot" : weapon, impulse, streak: a ? a.streak : 0,
      kfx: a && attackerSid !== targetSid && this.accs.get(attackerSid)?.killfx !== "none" ? this.accs.get(attackerSid)?.killfx || "" : "" }); // effet d'élimination du tueur
    if (this.horde) { this.horde.onPlayerDeath(targetSid); return; } // Décharge : retour à la vague suivante
    if (this.state.mode === "escalade") { this.ggKill(attackerSid, targetSid, weapon); if (this.state.phase === "live") this.clock.setTimeout(() => { if (this.state.phase === "live") this.respawn(targetSid); }, 2200); return; }
    if (this.state.mode === "lava") { this.lavaDead.set(targetSid, Date.now()); this.lavaCheck(); return; }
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
  /** Rien de la manche précédente ne déborde sur la suivante : grenades en vol, objets posés, armes tombées, véhicules occupés. */
  clearField() {
    for (const id of [...this.projs.keys()]) this.removeProj(id);
    for (const id of [...this.state.deploys.keys()]) this.state.deploys.delete(id);
    for (const id of [...this.dropInfo.keys()]) { this.state.pickups.delete(id); this.dropInfo.delete(id); }
    for (const V of this.state.vehicles?.values() || []) V.driver = "";
    this.sweetClear();
    this.era = (this.era || 0) + 1; // les zones au sol (feu, soin, caramel) de l'ancienne manche s'arrêtent
  }
  startRound() {
    this.rotations?.reset();
    this.loose?.reset();
    for (const p of this.state.players.values()) if (p.bench) { p.bench = false; p.spec = false; } // les joueurs revenus entrent en jeu
    if (!this.fighters().length) return; // tout le monde est parti pendant l'entre-deux
    this.clearField();
    const { bases, list } = this.teamBases(), used = new Set();
    this.state.round++; this.state.phase = "countdown"; this.state.phaseEnd = Date.now() + 3500;
    for (const [sid, p] of this.fighters()) {
      const base = bases[p.team] || bases[0];
      const near = list.filter(s => !used.has(s)).sort((a, b) => Math.hypot(a[0] - base[0], a[2] - base[2]) - Math.hypot(b[0] - base[0], b[2] - base[2]))[0] || base;
      used.add(near);
      Object.assign(p, { x: near[0], y: near[1], z: near[2], sh: 0, ar: 0, dead: false, down: false, stunned: false, burning: false, anim: "idle" }); this.applyMaxHp(sid, true);
      this.stuns.delete(sid); this.burns.delete(sid); this.reloads.delete(sid); this.stopHeal(sid); this.history.delete(sid); this.bursts.delete(sid); this.popBubble(sid); this.bubbleSafe.delete(sid);
      if (this.adren.delete(sid)) { p.adr = 0; this.clientOf(sid)?.send("adren", { k: 0 }); } this.charges?.delete(sid); this.sweetForget(sid); this.regens.delete(sid);
      this.giveStartKit(p, sid);
      this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
    }
    this.broadcast("round", { round: this.state.round, scoreA: this.state.scoreA, scoreB: this.state.scoreB });
    this.clock.setTimeout(() => { if (this.state.phase === "countdown") { this.state.phase = "live"; this.checkRoundEnd(); } }, 3500);
  }
  checkRoundEnd() {
    if (this.state.phase !== "live") return;
    const alive = [0, 0]; for (const [, p] of this.fighters()) if (!p.dead) alive[p.team]++;
    const teamsPresent = new Set([...this.state.players.values()].filter(p => p.team >= 0 && (!p.spec || p.bench)).map(p => p.team)); // un joueur revenu et qui attend la manche suivante compte comme présent
    if (alive[0] > 0 && alive[1] > 0 && teamsPresent.size >= 2) return;
    const winner = alive[0] > 0 ? 0 : alive[1] > 0 ? 1 : (teamsPresent.has(0) && !teamsPresent.has(1) ? 0 : 1);
    if (winner === 0) this.state.scoreA++; else this.state.scoreB++;
    for (const [sid, p] of this.fighters()) if (p.team === winner) this.notifyNews(this.clientOf(sid), progression.record(this.accs.get(sid), "round"));
    const over = this.state.scoreA >= this.state.toWin || this.state.scoreB >= this.state.toWin || teamsPresent.size < 2;
    if (over && teamsPresent.size >= 2) for (const [sid, p] of this.fighters()) if (p.team === winner) this.notifyNews(this.clientOf(sid), progression.record(this.accs.get(sid), "matchWin", { mode: this.state.mode })); // pas sur un forfait
    this.state.phase = over ? "end" : "roundEnd"; this.state.phaseEnd = Date.now() + (over ? 10000 : 4000);
    this.broadcast(over ? "match" : "roundWon", { winner, scoreA: this.state.scoreA, scoreB: this.state.scoreB });
    if (!over) this.clock.setTimeout(() => this.startRound(), 4000);
  }

  /** Réapparition : parmi les points libres, on choisit l'un des plus éloignés des autres joueurs. */
  ggRarity(p) {
    const tier = Math.min(4,Math.floor(p.gg*5/this.order.length));
    return this.order === MX.reverse ? 4-tier : tier;
  }
  chooseSpawn(sid) {
    const others = [...this.state.players.entries()].filter(([s, p]) => s !== sid && !p.dead);
    const B = this.state.bounds, libres = this.M.spawns.filter(s => (!B || Math.max(Math.abs(s[0]), Math.abs(s[2])) < B - 1) && !this.encombre(s));
    let points = libres.length ? libres : B && this.lootSpots().length ? this.lootSpots() : this.M.spawns;
    if (this.state.mode === "lava") {
      const safe = points.filter(s => s[1] > this.state.lava + .1);
      if(safe.length<4) safe.push(...this.lavaSpots());
      if(safe.length) points=safe;
    }
    const scored = points.map(s => ({ s, d: others.length ? Math.min(...others.map(([, p]) => Math.hypot(p.x - s[0], p.z - s[2]))) : Math.random() * 100 }));
    scored.sort((a, b) => b.d - a.d);
    const top = scored.slice(0, Math.min(4, scored.length));
    return top[Math.floor(Math.random() * top.length)].s;
  }
  /** Un chariot, un conteneur déplacé, un bouclier ou une meringue occupe-t-il ce point ? */
  encombre([x, y, z]) {
    return !!this.dynBoxes?.some(b => x > b.min[0] - 0.4 && x < b.max[0] + 0.4 && z > b.min[2] - 0.4 && z < b.max[2] + 0.4 && y + 1.75 > b.min[1] && y < b.max[1]) || !!this.deployAt(x, y + 0.9, z, 0.45);
  }
  respawn(sid) {
    const p = this.state.players.get(sid); if (!p) return;
    const s = this.chooseSpawn(sid);
    p.x = s[0]; p.y = s[1]; p.z = s[2]; p.sh = 0; p.ar = 0; p.dead = false; p.anim = "idle"; p.skate = false; this.applyMaxHp(sid, true);
    if (this.state.mode === "escalade" && !this.dance && !p.spec) {
      const rivals = [...this.state.players.values()].filter(q => q !== p && !q.spec);
      if (rivals.length && rivals.every(q => q.gg > p.gg) && rivals.some(q => q.gg >= p.gg + 2)) {
        p.sh = 20;
        this.clientOf(sid)?.send("notice", { text: "Rattrapage · +20 de bouclier", color: "#71ebff" });
      }
    }
    if (this.state.loseInv || ![...p.inv].some(it => it.k) || this.state.mode === "escalade") this.giveStartKit(p, sid);
    else { // inventaire conservé : munitions rechargées
      for (const it of p.inv) if (it.k && S.def(it.k).mag) it.a = this.magOf(sid, it.k, it.r);
      this.refreshWeapon(sid);
    }
    this.history.delete(sid); this.bursts.delete(sid);
    this.broadcast("respawn", { sid, x: p.x, y: p.y, z: p.z });
  }

  stopHeal(sid) { const p = this.state.players.get(sid); if (p) p.healing = ""; this.healStart.delete(sid); }
  // Les deux messages prog et unlock sont fusionnés par le client. Les champs
  // inchangés ne sont retransmis qu'à la reconnexion (nouvel objet client).
  progressDelta(client, fields) {
    const sent = client.progSent ||= {}, delta = {};
    for (const k in fields) {
      const encoded = JSON.stringify(fields[k]);
      if (sent[k] !== encoded) { sent[k] = encoded; delta[k] = fields[k]; }
    }
    return delta;
  }
  unlockData(client, acc) {
    const fields = progression.publicData(acc);
    // Les données de profil sont déjà synchronisées dans le salon social.
    delete fields.pfp; delete fields.bio;
    return this.progressDelta(client, fields);
  }
  notifyNews(client, news) {
    if (!client || !news || !news.length) return;
    // Tir à la tête, dégâts et élimination peuvent chacun débloquer une
    // récompense. Envoyer une seule sauvegarde, après les événements de combat.
    if (client.pendingNews) { client.pendingNews.push(...news); return; }
    client.pendingNews = [...news];
    setImmediate(() => {
      const pending = client.pendingNews;
      client.pendingNews = null;
      if (this.clientOf(client.sessionId) !== client) return;
      const acc = this.accs.get(client.sessionId);
      client.send("unlock", { news: pending, prog: acc ? this.unlockData(client, acc) : null });
      if (acc) client.send("backup", accounts.backupOf(acc));
    });
  }
  /** Mods changés depuis le menu : l'arme en main est recalculée. */
  refreshAccount(accId) {
    for (const [sid, acc] of this.accs) if (acc.id === accId) {
      this.fxCache.delete(sid); this.applyMaxHp(sid, false);
      this.refreshWeapon(sid);
      const client = this.clientOf(sid);
      if (client) client.send("unlock", { news: [], prog: this.unlockData(client, acc) });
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
    if (this.places && this.state.players.size >= this.places && ![...this.state.players.values()].some(p => p.id === acc.id)) throw new Error("Partie complète.");
    return acc;
  }

  onJoin(client, options, acc) {
    for (const [sid, p] of this.state.players) {
      if (p.id === acc.id) { if (this.horde) for (const d of this.state.deploys.values()) if (d.owner === sid && d.kind === "turret") d.owner = client.sessionId; // sa tourelle le suit
        this.garder(sid); this.clientOf(sid)?.leave(4001); this.state.players.delete(sid); this.retours?.get(sid)?.reject(false); }
    }
    progression.ensure(acc);
    this.accs.set(client.sessionId, acc);
    if (options && options.prefs && typeof options.prefs === "object") this.prefs.set(client.sessionId, options.prefs);
    const p = new PlayerState();
    Object.assign(p, { id: acc.id, name: acc.name, skin: acc.skin, bag: acc.bag || "none", coat: acc.coat || "none", trail: acc.trail || "none" });
    this.state.players.set(client.sessionId, p);
    if (this.ffa) { // chacun pour soi : spectateur choisi, ou partie de lave déjà commencée
      if (this.specIds.has(acc.id) || (this.state.mode === "lava" && (this.lavaStart && Date.now() > this.lavaStart || this.state.phase === "end"))) { p.spec = true; p.dead = true; }
    } else if (this.heist) { if (this.specIds.has(acc.id)) { p.spec = true; p.dead = true; } } else if (this.state.mode !== "playground" && !this.horde) {
      const t = this.teams.get(acc.id);
      const live = this.state.phase === "live" && this.state.round > 0;
      if (this.specIds.has(acc.id) || t === undefined || live || this.state.phase === "end") { p.spec = true; p.dead = true; p.team = t ?? -1; } // spectateur
      else p.team = t;
      if (live && t !== undefined && !this.specIds.has(acc.id)) { p.bench = true; client.send("notice", { text: "Manche en cours : tu entres à la suivante", color: "#9fd0ff" }); } // revenu en cours de match
    }
    const s = this.chooseSpawn(client.sessionId); p.x = s[0]; p.y = s[1]; p.z = s[2];
    const garde = p.spec ? null : this.partis?.get(acc.id); this.partis?.delete(acc.id);
    if (this.horde && garde?.perks) this.horde.perks.set(client.sessionId, garde.perks);
    if (this.horde && garde) (this.horde.revenus ||= new Map()).set(client.sessionId, Date.now() + 25000);
    if (this.horde && garde?.offre) { this.horde.offers.set(client.sessionId, garde.offre); if (this.state.dch.phase !== "pause") this.horde.pickPerk(client.sessionId, null); }
    if (this.horde) { this.horde.onJoin(client, acc, p); if (this.specIds?.has(acc.id)) { p.spec = true; p.dead = true; } }
    if (this.heist && !p.spec) this.heist.onJoin(client, acc, p);
    this.applyMaxHp(client.sessionId, true);
    if (garde && !p.spec) this.rendre(client.sessionId, p, garde);
    this.giveStartKit(p, client.sessionId);
    if (garde && !p.spec) this.rendreSac(client.sessionId, p, garde);
    if (this.state.mode !== "playground" && !this.horde && !this.ffa && !this.heist) this.maybeStartMatch();
    client.send("spawn", { x: p.x, y: p.y, z: p.z });
    client.send("props", { destroyed: [...this.props].filter(([, pr]) => !pr.alive).map(([id]) => id) });
    this.cochon?.arrive(client.sessionId, acc, p);
    this.notifyNews(client, progression.record(acc, "game", { map: this.M.id }));
  }

  /** Ce qu'un joueur retrouve s'il revient dans la même partie : page rechargée, coupure trop longue, autre onglet. */
  garder(sid) {
    const p = this.state.players.get(sid); if (!p || p.spec || this.heist) return;
    const g = { dead: p.dead, hp: p.hp, sh: p.sh, sl: p.sl, inv: [...p.inv].map(i => ({ k: i.k, r: i.r, a: i.a, n: i.n })), perks: this.horde?.perks.get(sid), offre: this.horde?.offers.get(sid), billets: this.shops?.j.get(sid) };
    for (const k of GARDES) g[k] = p[k];
    (this.partis ||= new Map()).set(p.id, g);
  }
  rendre(sid, p, g) {
    for (const k of GARDES) p[k] = g[k];
    if (this.shops && g.billets) this.shops.j.set(sid, Object.assign(g.billets, { att: null, jeu: null, quiz: null }));
  }
  /** En Décharge, le sac et l'état reviennent aussi : recharger la page ne ranime pas et ne vide pas les poches. */
  rendreSac(sid, p, g) {
    if (!this.horde) return;
    g.inv.forEach((i, n) => { if (i.k) this.setSlot(p, n, i.k, i.r, i.a, i.n || 1, sid); else if (p.inv[n].k) this.clearSlot(p, n); });
    p.sl = g.sl; this.refreshWeapon(sid);
    if (g.dead) { p.dead = true; p.hp = 0; } else { p.hp = Math.max(1, Math.min(p.mhp, g.hp)); p.sh = g.sh; }
  }

  async onLeave(client, consented) {
    street.drop(this, client.sessionId); this.releaseVehicle(client.sessionId);
    this.bursts.delete(client.sessionId);
    const sid = client.sessionId;
    // remplacé par un autre onglet : sa place est déjà prise, on ne la réserve pas
    if (!consented && this.state.players.has(sid)) {
      this.heist?.onDrop(sid); this.cochon?.coupe(sid);
      try { const attente = this.allowReconnection(client, 20); (this.retours ||= new Map()).set(sid, attente); await attente; this.retours.delete(sid); return; } catch { this.retours?.delete(sid); }
    }
    this.garder(sid);
    this.heist?.onLeave(sid);
    this.rotations?.clearPlayer(sid);
    this.umb.delete(sid); this.bubbles.delete(sid); this.bubbleSafe.delete(sid);
    this.state.players.delete(sid);
    this.cochon?.parti(sid);
    for (const [id, d] of this.state.deploys) if (d.owner === sid) this.removeDeploy(id);
    this.sweetForget(sid); this.recountRematch?.();
    if (this.horde) { this.horde.onLeave(sid); this.horde.checkDefeat(); }
    else if (this.state.mode === "lava") this.lavaCheck();
    else if (this.state.mode === "escalade") this.ggForfeit();
    else if (this.state.mode !== "playground" && !this.ffa && !this.heist) this.checkRoundEnd();
    for (const k of this.last.keys()) if (k.startsWith(sid)) this.last.delete(k); // délais de tir / mêlée du joueur parti
    for (const m of [this.accs, this.prefs, this.reloads, this.history, this.rtt, this.stuns, this.burns, this.charges, this.healStart, this.view, this.jets, this.lastSelfRespawn, this.firingUntil, this.adren, this.regens, this.lastHurt, this.fxCache]) m?.delete(sid);
  }

  onDispose() { registry.rooms.delete(this.roomId); }
}

const { SWEET_KINDS, ...sweet } = SWEET;
Object.assign(PlaygroundRoom.prototype, sweet, { onUncaughtException: require("../garde-fou") });
module.exports = { PlaygroundRoom };
