import { groink } from "./cochons.js";
import { corpsRigide } from "./corpsRigide.js";
import { Metro } from "./metro.js";
import { LooseDecor } from "./looseProps.js";
import { socialLife } from "./attention.js";
import { windClock } from "./breeze.js";
import { esc } from "./html.js";
import { updateLava } from "./pc/temporary.js";
import { danceLabel } from "./pc/dance.js";
import { escalationLabel } from "./pc/escalade.js";
import { buildSunFlare } from "./sunflare.js";
import { Rotations } from "./rotations.js";
import { Street } from "./street.js";
// Partie Playground : joueur local (déplacements, sprint, endurance, accroupi, escalade, visée),
// joueurs distants synchronisés, coups, bidons explosifs, ragdoll, effets caméra et HUD.
import * as THREE from "three";
import { matieresParFormat } from "./streetscape.js";
import wire from "../../shared/wire.js";
import { Character, EMOTES, ACTS, WALK_ACTS, tailleTenues } from "./character.js";
import { syncBatches } from "./spriteBatch.js";
import { CrowdParts } from "./crowd.js";
import { ombresTemoins, warmVariants } from "./warmup.js";
import { v3Libere } from "./vague3/emotes.js";
import { Renifleurs } from "./idees/renifleur.js";
import { SKIN_BY_ID } from "./skins.js";
import PASSANTS from "../../shared/passants.json";
import { postfx } from "./postfx.js";
import { buildAmbient, makeFire, prepareTenus, rangeTenus } from "./ambient.js";
import { vueDirecte } from "./vueDirecte.js";
import { HabitantsLot } from "./habitantsLot.js";
import { addMotion, resetMotion, sampleMotion } from "./motion.js";
import { getWorld } from "./world.js";
import { Effects } from "./effects.js";
import { settings, invPrefs, keyLabel, gfx, gfxLevel, ultraOn } from "./settings.js";
import {installFixtures} from "./fixtures.js";
import { CombatDetail } from "./combatDetail.js";
import { ObjetsJetes } from "./objetsJetes.js";
import { POMPE, POMPES, dureePompe, garde } from "./rechargement.js";
import { audio } from "./audio.js";
import { ShopsUi } from "./shops.js";
import SH from "../../shared/shops.js";
import { Arsenal, MELEE_DUR } from "./arsenal.js";
import { sweetShotColor } from "./sweetFx.js";
import "./sweetMoves.js"; // gestes de la Saison 1 : complète Character
import { PickupField } from "./pickups.js";
import { itemIcon } from "./items.js";
import { rarColor, rarName } from "./weaponui.js";
import S from "../../shared/stats.js";
import SK from "../../shared/skills.js";
import { net } from "./net.js";
import { HordeView, KILL_ICON } from "./dch.js";
import { HeistView } from "./heist.js";
import { DeployView } from "./deploys.js";
import { CombatFx } from "./combatfx.js";
import { GameChat } from "./chat.js";
import { weaponCard } from "./weaponui.js";
import MX from "../../shared/modes.js";
import { buildCarAlarms } from "./caralarms.js";
import { MapEvents } from "./mapevents.js";
import { Journal } from "./journal.js";
import { buildSecret } from "./secret.js";
import { releveSol } from "./solVisible.js";
import { TagLayer, nameLines } from "./tags.js";
import { page, battement, auPoint } from "./ecrits.js";
import { buildFlying } from "./flying.js";
import { Peniche } from "./peniche.js";
import { Forklifts } from "./forklift.js";
const SP_R = new THREE.Vector3(), SP_D = new THREE.Vector3(), SP_O = new THREE.Vector3(), SP_Q = new THREE.Quaternion();

// Déplacements plus nerveux : accélération franche au sol, vrai contrôle en l'air
const RADIUS = 0.35, HEIGHT = 1.8, CROUCH_HEIGHT = 1.25, STEP = 0.4, GRAVITY = 22, JUMP_V = 7.4;
const SPEED = { jog: 5.9, sprint: 9.4, aim: 3.6, crouch: 2.8, prone: 1.7 };
const ACCEL = { ground: 28, air: 9, stunned: 1.5 }; // départs et arrêts plus vifs ; en l'air l'élan est conservé (voir simulate)
const VAULT_MAX = 1.3, CLIMB_MAX = 2.75, CLIMB_SPEED = 4.4, MANTLE_TIME = 0.68, LEDGE_REACH = 0.6;
const STAMINA = { max: 100, sprint: 17, climb: 14, vault: 5, regen: 24, delay: 0.8, recover: 25 };
// Le départ du soin utilise le même son chez son auteur et chez les joueurs proches.
function healSound(kind) {
  const H = S.def(kind)?.heal;
  if (!H) return;
  if (kind.startsWith("s1_")) return "throw";
  if (H.quick) return "inject";
  if (kind === "medspray") return "spray";
  return H.amount || H.mixed && kind !== "alcohol" ? "bandage" : "drink";
}
const HEALS = { bandage: { label: "🩹 Bandage… reste immobile" }, kit: { label: "➕ Kit de soin… reste immobile" },
  shield_small: { label: "🧪 Petite boisson bouclier… reste immobile" }, shield_big: { label: "🧪 Grande boisson bouclier… reste immobile" },
  vest: { label: "🦺 Tu enfiles le gilet… reste immobile" }, alcohol: { label: "🍾 Tu bois la gnôle… (tu peux bouger)" },
  apple: { label: "🍎 Pomme… (tu peux bouger)" }, coffee: { label: "☕ Café serré… (tu peux bouger)" },
  energybar: { label: "🍫 Barre énergétique… (tu peux bouger)" }, medspray: { label: "🧴 Spray médical… reste immobile" }, regenpatch: { label: "🩹 Patch régénérant… (tu peux bouger)" },
  adrenaline: { label: "" }, superadrenaline: { label: "" } };
const JET = { cd: 12, up: 14, fwd: 12, show: 1.1, thrustUp: 15, thrustFwd: 8 }; // impulsion + poussée continue pendant 1,1 s : ~40 m de portée, ~12 m de haut // jetpack : recharge (s), poussée verticale et vers l'avant, durée d'affichage
const SLIDE = { speed: 13.5, decay: 0.9, min: 9.6, max: 1.0, cooldown: 0.45 }; // min = un peu plus que le sprint : sortir d'une glissade ne ralentit jamais
const INTERP_MS = 110; // les autres joueurs sont affichés 110 ms dans le passé : mouvement fluide même avec un ping instable
const RAG_LINKS = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [0, 3], [0, 4], [2, 3], [2, 4],
  [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]];
const RAG_R = [0.15, 0.16, 0.12, 0.09, 0.09, 0.07, 0.07, 0.06, 0.06, 0.1, 0.1, 0.08, 0.08, 0.07, 0.07];
const SEND_INTERVAL = 0.05;
const killIcon = w => KILL_ICON[w] || (w === "headshot" ? "🎯" : w === "explosion" ? "💥" : w === "flamethrower" ? "🔥" : itemIcon(w) === "·" ? "☠" : itemIcon(w));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// place prise par un joueur (mesurée sur toutes les tenues, armes et postures) : 1,67 m et 2,67 m en visée, en frappant ou en lançant ; 0,37 m sous ses pieds en l'air
const geste = c => c.aiming || c.aimPitch > 0.2 || c.attackT >= 0 || c.throwT >= 0 || c.punchT >= 0, enAir = new Set(["jump", "fall", "climb", "ladder", "slide"]);


// Les impacts successifs utilisent exactement les mêmes images clés.
const hitFrames = { opacity: [1, 0], transform: ["scale(1.3)", "scale(1)"] };
/** Classe de l'invite : écrite seulement si elle change (réécrite à chaque image, elle réveille le style de la page). */
const promptClass = (p, c) => { if (p.className !== c) p.className = c; };

/** Place demandée autour du joueur par les emotes à grand décor : gauche et droite, puis derrière et devant (en mètres). */
const EMOTE_ROOM = { gambling: [-1.05, 1.15, -0.4, 1.45], mosh: [-1.35, 1.35, -0.85, 0.85] };
export class PlaygroundGame {
  constructor({ renderer, camera, room, mySessionId, cochon = null }) {
    this.renderer = renderer; this.camera = camera; this.room = room; this.sid = mySessionId;
    this.viewWidth = innerWidth; this.viewHeight = innerHeight;
    const world = getWorld(renderer); performance.mark("g:world");
    this.world = world; this.scene = world.scene; this.gravK = room.state.mutator === 'moon' ? 0.42 : room.state.mutator === 'heavy' ? 1.65 : world.map?.theme?.gravity ?? 1; // faible gravité (Lune)
    // surfaces peintes au-dessus du vrai sol : les objets d'emote s'y posent. Ce n'est que de l'image : une carte mal formée ne doit pas empêcher la partie de s'ouvrir
    try { this.scene.userData.sol ||= releveSol(world.map); } catch (e) { console.warn("sol visible non relevé :", e); }
    for (const id of world.props.keys()) world.setProp(id, true);
    this.fx = new Effects(this.scene, world.flashLight);
    this.detail=new CombatDetail(this); this.jetes=new ObjetsJetes(this); this.furniture=installFixtures(this);
    // alarmes de voitures (une balle dans la carrosserie, une explosion proche) : voir caralarms.js
    this.alarms = buildCarAlarms(this.scene, world.map, at => this.soundAt("carAlarm", at, { ref: 13, len: 8 }));
    this.secret = buildSecret(this.scene, world.map); // statuette dorée cachée (secret de la carte)
    this.flying = null; // papiers, canettes, feuilles (voir setGraphics)
    // chariot élévateur (Port, Conteneur) : voir forklift.js
    this.forks = (world.map.vehicles || []).length ? new Forklifts({ scene: this.scene, world, map: world.map, room, sid: this.sid, sound: (n, at, o = {}) => audio.play(n, { ...this.spatial(at), ...o }) }) : null;
    // événements de carte (avion, tunnel, météores…) : voir mapevents.js
    this.events = new MapEvents({ scene: this.scene, world, map: world.map, listener: () => this.camera.position, notice: (t, c) => this.notice(t, c),
      sound: (name, at, o = {}) => at ? this.soundAt(name, at, o) : audio.hold(name, o),
      compile: o => { if (this.renderer.compileAsync) postfx.compileAsync(this.renderer, o, this.camera, this.scene); }, flash: k => { this.renderer.toneMappingExposure = 1 + k; }, shake: k => { this.trauma = Math.max(this.trauma, k); },
      // hélicoptère touché : étincelles pour tous, marqueur et chiffre pour le tireur ; abattu : annonce à tous
      hit: (at, m) => { this.fx.sparks(at, m.c ? 16 : 9, m.c ? 0xffd070 : 0xffb050, 6); audio.play("impact", { ...this.spatial(at), mat: "metal", vol: m.by === this.sid ? 0.55 : this.spatial(at).vol });
        if (m.by === this.sid) { this.hitFeedback(!!m.c, m.a, at); audio.play(m.c ? "headshot" : "hitmarker"); } },
      downed: name => { this.notice(`🚁 ${name} a abattu l'hélicoptère !`, "#ffd45a"); audio.play("unlock", { vol: 0.5 });
        const el = document.createElement("div"); el.className = "kf"; el.innerHTML = "<b></b><i>🚁</i><span>Hélicoptère</span>"; el.querySelector("b").textContent = name; this.dom.feed.prepend(el); setTimeout(() => el.remove(), 5000); } });
    this.journal = new Journal(this); // ce qui arrive à chacun, pour la une de fin de partie
    this.field = new PickupField(this.scene);
    this.keysEnabled = false; this.lookEnabled = false; this.warmSteps = 8; // tour de préparation (voir la caméra)
    this.keys = new Set(); this.mouse = { dx: 0, dy: 0 };
    this.remotes = new Map(); this.ragdolls = new Map();

    // Joueur local
    this.me = new Character(); this.me.faceNear = true; this.me.cacheRig(); corpsRigide(this.me);
    this.scene.add(this.me.root);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.15; this.facing = 0;
    this.onGround = true; this.groundMat = "asphalt"; this.crouching = false;
    this.stamina = STAMINA.max; this.staminaIdle = 0; this.exhausted = false;
    this.climb = null; this.mantle = null; this.ledge = null; this.stun = 0;
    this.mhp = 100; this.adren = null; this.regenUntil = 0; this.dash = null; this.skx = SK.skillFx(net.me?.skills?.levels);
    this.hp = 100; this.shownHp = 100; this.dead = false; this.aiming = false; this.sh = 0; this.ar = 0; this.jetReady = 0; this.boostT = 0; this.boostK = 1; this.jetT = 0;
    this.punchCd = 0; this.punchReady = 0; this.sendT = 0; this.stepDist = 0; this.climbSnd = 0; this.airTime = 0; this.heartT = 0;
    this.camPivot = new THREE.Vector3(); this.camDist = 3.2; this.fov = settings.fov;
    this.trauma = 0; this.kick = { pitch: 0, roll: 0, yaw: 0 }; this.dip = 0; this.bobPhase = 0; this.shakeT = 0;
    this.wheel = { open: false, x: 0, y: 0, sel: -1 };
    this.anim = "idle";
    this.faceT = 0; this.heal = null; this.slide = null; this.slideCd = 0; this.pickups = new Map();
    this.sprintOn = false; this.crouchOn = false; this.frustum = new THREE.Frustum(); this.projM = new THREE.Matrix4(); this.frame = 0;
    this.initArsenal();
    this.ambient = null; this.setGraphics();
    this.v1 = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.v3 = new THREE.Vector3();

    const $ = id => document.getElementById(id);
    this.tagLayer = new TagLayer(renderer, $("nametags")); // pseudos et noms des objets au sol
    this.dom = {
      hp: $("hpBar"), hpLag: $("hpLag"), hpText: $("hpText"), hpRow: $("hpRow"), sh: $("shBar"), shText: $("shText"), shRow: $("shRow"), ar: $("arBar"), arText: $("arText"), arRow: $("arRow"), jetCd: $("jetCd"), jetTxt: $("jetTxt"), jetFill: document.querySelector("#jetCd .jet-fill"), jetKey: $("jetKey"), st: $("stBar"), stWrap: document.querySelector(".stat-bar.st"),
      players: $("hudPlayers"), cross: $("crosshair"), hit: $("hitmarker"), feed: $("killfeed"), tags: $("nametags"),
      death: $("deathScreen"), deathText: $("deathText"), wheel: $("emoteWheel"), wheelCenter: $("wheelCenter"),
      hints: $("hints"), vignette: $("vignette"), prompt: $("climbPrompt"), dmg: $("dmgPop"), canvas: renderer.domElement,
      hotbar: $("hotbar"), ammo: $("ammo"), healBar: $("healBar"), healFill: $("healFill"), healLabel: $("healLabel"),
      chLines: [...document.querySelectorAll("#crosshair .ch-line")], score: $("scoreboard"), scoreBody: $("scoreBody"),
      adrT: $("adrTimer"), regenT: $("regenTimer"),
      reload: $("reloadRing"), reloadArc: $("reloadArc"), reloadText: $("reloadText"), reloadPips: $("reloadPips"), scope: $("scope"),
      pickCard: $("pickCard"), modeHud: $("modeHud"), mhA: $("mhA"), mhB: $("mhB"), mhMid: $("mhMid"), banner: $("modeBanner"), specHud: $("specHud"), inventory: $("inventory"), invSlots: $("invSlots"), invDetail: $("invDetail"), burn: $("burnFx"),
    };
    this.room.send("inv:prefs", invPrefs());
    this.renderHotbar();
    this.buildWheel(); this.renderHints(); this.updateHpUi(true); this.updateShieldUi(); this.updateArmorUi();
    this.bindInput();
    this.bindRoom();
    this.bindProjectiles();
    if (room.state.mode === "decharge") this.horde = new HordeView(this); // mode zombies
    if (room.state.mode === "heist") this.heist = new HeistView(this); // braquage
    if (cochon) this.cochon = new cochon.CochonVue(this); // Attrape-cochon : code chargé par main.js seulement pour ce mode
    this.renifleurs = new Renifleurs(this); // cochons tenus en laisse
    this.deploys = new DeployView(this, ultraOn(settings)); // objets posés au sol (tourelles…)
    this.cfx = new CombatFx(this); // direction des dégâts, indicateurs de son, parade, largages
    this.chat = new GameChat(this, { onOpen: () => { this.dropInput(); this.onChat?.(true); }, onClose: sent => this.onChat?.(false, sent) });
    performance.mark("g:bind"); this.prewarm(); performance.mark("g:prewarm");
  }
  /** Évite les saccades : compile tous les shaders et envoie toutes les textures au chargement
   *  (sinon c'est fait la première fois qu'un objet ou un effet apparaît à l'écran → pics de plusieurs ms). */
  prewarm() {
    try {
      // Texture légère réutilisée pour les dégâts, étirée à la taille du HUD.
      const vignette = this.dom.vignette;
      if (!vignette.style.getPropertyValue("--hurt")) {
        const cv = document.createElement("canvas"); cv.width = cv.height = 192;
        const ctx = cv.getContext("2d"), grad = ctx.createRadialGradient(96, 96, 68, 96, 96, 136);
        grad.addColorStop(0, "rgba(170,0,0,0)"); grad.addColorStop(1, "rgba(170,0,0,.55)");
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 192, 192);
        vignette.style.setProperty("--hurt", "url(" + cv.toDataURL() + ")");
      }
      // Préparer les calques du premier impact derrière l'écran de chargement.
      for (const el of [this.dom.hit, this.dom.vignette, this.dom.dmg]) {
        el._pulse?.cancel();
        el._pulse = el.animate({ opacity: [0.005, 0.005] }, 150);
      }
      if (audio.ctx) audio.sfxReverb(); // préparer la réverbération avant le premier tir
      const at = new THREE.Vector3(0, -50, 0), far = at.clone().add(new THREE.Vector3(0, 0, 3));
      this.fx.explosion(at, "rocket", -50); this.fx.shot(at, far); this.fx.shot(at, far, { silent: true }); this.fx.flame(at, new THREE.Vector3(0, 0, 1), 5);
      this.fx.trail(at); this.fx.feathers(at, 2); this.fx.blood(at, 2); this.fx.path([at, far]); this.fx.fireOn(at); this.fx.dust(at, 1); this.fx.glintSprite().removeFromParent();
      // un passant qui disparaît est remplacé 15 s plus tard par une tenue tirée au sort : celles que la carte n'a pas encore
      const M = this.world.map, la = new Set([...this.npcPool?.keys() || [], ...[...this.npcs?.values() || []].map(o => o.skin)]);
      this.passants = M.npcRoutes?.length && !["heist", "decharge"].includes(this.room.state.mode) ? PASSANTS.filter(s => !la.has(s)).sort((a, b) => !!SKIN_BY_ID[b]?.model - !!SKIN_BY_ID[a]?.model) : [];
      this.habitants?.prepare(this.passants.filter(s => SKIN_BY_ID[s]?.pat).length);
      matieresParFormat(this.scene);
      // les ombres du réglage choisi, avant de compiler : en mode Performance tout était préparé avec ombres, puis refait sans en pleine partie
      if (this.world.sun) this.world.sun.castShadow = gfx("shadows") > 0;
      this.scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) for (const k of ["map", "emissiveMap", "bumpMap", "normalMap"]) if (m[k]) this.renderer.initTexture(m[k]); });
      this.fx.updateTrails(0);
      // L'atlas et le programme des chiffres sont dans une scène HUD
      // distincte. Les dessiner hors champ pendant le tour de chargement.
      if(this.tagLayer.numbers && this.renderer.compileAsync){
        const t=this.tagLayer;
        this.renderer.compileAsync(t.scene,t.cam).catch(()=>{});
      }
      this.fx.drops.update(0); this.fx.sparkBuf.update(0);
      // Présenter aussi les lots dynamiques au pilote sous l'écran de
      // chargement. La compilation seule n'alloue pas les tampons de tir.
      // compilation parallèle (plusieurs cœurs du pilote) : la partie ne dessine rien tant qu'elle n'est pas finie
      // (main.js attend this.compiling) ; avant, la première image attendait chaque shader l'un après l'autre (~1,3 s figée)
      if (this.renderer.compileAsync) { const done = () => { this.compiling = null; }; this.compiling = postfx.compileAsync(this.renderer, this.scene, this.camera).then(done, done); }
      else { this.renderer.compile(this.scene, this.camera); this.render(); }
      warmVariants(this.renderer, this.scene, this.camera); // déjà fait au salon en général ; sinon compilé en parallèle
      if (this.renderer.isWebGLRenderer) ombresTemoins(this.scene, true);
    } catch (e) { console.warn("préchauffage", e); }
    finally { this.fx.clear(true); }
  }

  /** Tour de préparation fini (main.js) : la carte est rendue telle quelle. */
  prepared() { this.warmSteps = 0; ombresTemoins(this.scene, false); this.field?.ready(); }
  /** Dans le temps qui reste derrière l'écran de chargement, une chose par appel : tenues des amis (ils peuvent arriver en cours de
   *  partie), passants à venir. Leur première fabrication figeait l'image 5 à 100 ms. Faux : tout est prêt. */
  prepareNext(friends) {
    const L = this.toPrepare ??= [...friends.slice(0, 8).map(f => () => { const c = new Character(f.skin); if (f.bag) c.setBag(f.bag); c.dispose(); }),
      ...(this.passants || []).map(s => () => { const c = new Character(s); this.rangeNpc(c, s); this.habitants?.ajoute(c); })];
    const f = L.shift(); if (!f) return false;
    try { f(); } catch (e) { console.warn("préparation", e); } return true;
  }

  // ---------------- Réseau ----------------
  bindRoom() {
    const room = this.room, players = room.state.players;
    this.netBefore = Object.fromEntries(Object.entries(room.onMessageHandlers?.events || {}).map(([k, l]) => [k, l.slice()]));
    this.rotations = new Rotations(this);
    this.looseDecor = new LooseDecor(this);
    if (this.world.map.id==="metro") this.metro = new Metro(this);
    room.onMessage("spawn", p => this.teleport(p));
    const applyProps = m => m.destroyed.forEach(id => this.world.setProp(id, false));
    if (room.initialProps) applyProps(room.initialProps);
    room.onMessage("props", applyProps);
    room.onMessage("respawn", m => {
      if (m.sid === this.sid) {
        this.teleport(m); this.dead = false; this.hp = this.mhp; this.stopRagdoll(this.me); this.boostT = 0; this.dash = null; this.regenUntil = this.jumpUntil = 0;
        this.cover = this.coverCand = null; this.bub = null; // plus adossé à l'ancien mur
        // on réapparaît toujours debout (avant : accroupi si on était mort accroupi)
        this.crouching = false; this.crouchOn = false; this.prone = false; this.slide = null; this.onLadder = null; this.anim = "idle"; this.me.setState?.("idle");
        this.cancelReload(); this.downT = this.stunT = 0; this.kick.pitch = this.kick.roll = this.kick.yaw = 0; this.trauma = 0; this.dip = 0; this.selLock = 0; this.heldKey = "";
        this.dom.death.classList.add("hidden"); audio.play("spawn"); this.updateHpUi(true);
      } else {
        const r = this.remotes.get(m.sid); if (!r) return;
        this.stopRagdoll(r.char); r.target.set(m.x, m.y, m.z); r.char.root.position.copy(r.target);
        resetMotion(r, m, performance.now());
      }
    });
    room.onMessage("correct", p => this.teleport(p));
    room.onMessage("boost", b => { if (b.quiet && this.boostT > b.time && this.boostK >= b.speed) return; this.boostT = b.time; this.boostK = b.speed; if (!b.quiet) this.notice(`☕ Vitesse +${Math.round((b.speed - 1) * 100)} % pendant ${b.time} s`, "#ffd45a"); });
    room.onMessage("adren", m => this.onAdren(m));
    room.onMessage("jumpboost", m => { this.jumpK = m.k; this.jumpUntil = performance.now() + m.ms; this.notice(`🥤 Sauts plus hauts pendant ${Math.round(m.ms / 1000)} s`, "#7ad8ff"); audio.play("fizz"); });
    room.onMessage("healcloud", m => { const at = new THREE.Vector3(m.x, m.y, m.z); this.fx.healCloud(at, m.r, m.t); audio.play("healCloud", this.spatial(at)); });
    room.onMessage("healtick", () => { audio.play("healTick", { vol: 0.45 }); this.healGlowT = 0.4; });
    room.onMessage("sensor", m => { this.deploys?.ping(m.id); const until = performance.now() + 1300; for (const sid of m.s || []) { const r = this.remotes.get(sid); if (r) r.spotUntil = until; } });
    room.onMessage("umbrella", m => { // impact sur la toile (m.k : solidité restante) ; m.b : elle s'est retournée, pour b ms
      const r = m.sid === this.sid ? null : this.remotes.get(m.sid);
      if (!r && m.sid !== this.sid) return;
      const ch = r ? r.char : this.me, pos = ch.root.position;
      audio.play("umbrella", this.spatial(pos)); ch.umHit = 1;
      if (m.b) { ch.umBroken = performance.now() + m.b; ch.umOpen = false; audio.play("cloth", { ...this.spatial(pos), vol: 3 }); if (!r) this.notice("☂️ Parapluie retourné : prêt dans " + Math.round(m.b / 1000) + " s", "#ffb35c"); }
      else if (!r && m.k < 0.35) this.notice("☂️ Il ne tiendra plus longtemps", "#ffb35c");
    });
    room.onMessage("deployhit", m => this.deploys?.hit(m.id));
    room.onMessage("deploybreak", m => this.deploys?.broken(m));
    room.onMessage("regen", m => { this.regenUntil = performance.now() + m.ms; this.notice(`💚 Régénération : +${m.n ?? 5} PV/s`, "#4fd18b"); });
    room.onMessage("notice", m => { this.notice(m.text, m.color); audio.play("unlock", { vol: 0.5 }); });
    room.onMessage("xp", m => this.onXp?.(m));
    room.onMessage("dash", m => this.onDash(m));
    room.onMessage("smoke", m => { this.fx.smoke(new THREE.Vector3(m.x, m.y, m.z), m.t); audio.play("smoke", this.spatial(new THREE.Vector3(m.x, m.y, m.z))); });
    room.onMessage("round", m => { this.banner(`MANCHE ${m.round}`, `${m.scoreA} – ${m.scoreB} · prêt…`, 3200); audio.play("notify"); this.killerSid = null; this.specIdx = 0; this.fx.clear(true); /* le serveur a éteint feux, fumées et nuages de soin */
      const tw = this.room.state.toWin, last = m.scoreA === tw - 1 && m.scoreB === tw - 1; audio.announce(last ? "Manche décisive !" : `Manche ${m.round}.`); });
    room.onMessage("roundWon", m => { const mine = this.myTeam() === m.winner; this.banner(mine ? "MANCHE GAGNÉE" : "MANCHE PERDUE", `${m.scoreA} – ${m.scoreB}`, 3500); audio.play(mine ? "unlock" : "back"); });
    room.onMessage("match", m => { const mine = this.myTeam() === m.winner, spec = this.room.state.players.get(this.sid)?.spec;
      audio.play(spec || mine ? "jingleWin" : "jingleLose"); if (!spec) audio.announce(mine ? "Victoire !" : "Défaite.");
      this.showEndCard({ kicker: `${{ "1v1": "1 VS 1", "2v2": "2 VS 2", "1v2": "1 VS 2" }[this.room.state.mode] || ""}`, title: spec ? (m.winner === 0 ? "VICTOIRE DES BLEUS" : "VICTOIRE DES ROUGES") : mine ? "VICTOIRE" : "DÉFAITE", won: spec || mine, sub: `<span class="ec-a">${m.scoreA}</span> – <span class="ec-b">${m.scoreB}</span>`, secs: 9 }); });
    room.onMessage("fire", m => { const at = new THREE.Vector3(m.x, m.y, m.z); this.fx.firePatch(at, m.r, m.t); audio.play("burn", this.spatial(at)); audio.play("propBreak", this.spatial(at)); });
    room.onMessage("vestBreak", m => {
      const r = m.sid === this.sid ? null : this.remotes.get(m.sid), pos = r ? r.char.root.position : this.pos;
      audio.play("propBreak", m.sid === this.sid ? {} : this.spatial(pos)); this.fx.sparks(pos.clone().setY(pos.y + 1.2), 18, 0xcfd6dc, 5);
      if (m.sid === this.sid) this.notice("🦺 Ton gilet pare-balles est cassé !", "#ff8a3d");
    });
    room.onMessage("jetpack:no", ms => { this.jetReady = performance.now() + ms; });
    room.onMessage("hit", m => { this.onHit(m); if (m.target === this.sid && !m.burn) this.cfx?.hurt(m); });
    room.onMessage("kill", m => this.onKill(m));
    room.onMessage("explode", m => { this.onExplode(m); this.cfx?.sound(new THREE.Vector3(m.x, m.y, m.z), "boom"); });
    room.onMessage("shot", m => { const s = wire.readShot(m); this.onShot(s); if (s && s.sid !== this.sid && s.o && !s.s) this.cfx?.sound(new THREE.Vector3(s.o.x, s.o.y, s.o.z), "shot"); });
    room.onMessage("pcue", m => this.cfx?.parryCue(m));
    room.onMessage("chat", m => this.chat?.add(m));
    room.onMessage("inspectfx", m => this.remotes.get(m.sid)?.char.inspect?.(m.mag));
    // portes : état complet (arrivée, retardataires) puis bruitages à chaque changement
    const applyDoors = (s, instant) => { const list = this.world.map.doors || []; for (let i = 0; i < list.length; i++) this.world.setDoor?.(list[i].id, s?.[i] === "1", instant); };
    applyDoors(room.state.doors, true); room.state.listen?.("doors", v => applyDoors(v, false));
    // interrupteurs : courant de chaque zone (« 1 » : courant, « 0 » : coupé)
    const applyPower = (s, instant) => { (this.world.map.power || []).forEach((P, i) => this.world.power?.set(P.id, s?.[i] !== "0", instant)); };
    applyPower(room.state.power, true); room.state.listen?.("power", v => applyPower(v, false));
    // variante « Jour et nuit » : phase du jour donnée par le serveur
    if (this.world.cycle) { this.world.cycle.setPhase(room.state.cycle); room.state.listen?.("cycle", v => this.world.cycle?.setPhase(v)); }
    // orage : le tonnerre arrive avec le retard du son (340 m/s), plus faible au loin
    if (this.world.hooks) this.world.hooks.strike = at => {
      const d = at ? at.distanceTo(this.camera.position) : 220 + Math.random() * 200, s = at ? this.spatial(at) : { vol: 1, pan: 0 };
      audio.later(() => audio.play("thunder", { ...s, vol: Math.max(0.2, Math.min(1, 1.25 - d / 260)) * (settings.thunder ?? 1) }), Math.min(3500, d / 0.34));
    };
    room.onMessage("powerfx", m => {
      this.world.power?.set(m.id, !!m.on, false);
      const Z = this.world.power?.zones.get(m.id); if (!Z) return;
      const sw = Z.P.sw, s = this.spatial(new THREE.Vector3(sw.x, sw.y, sw.z));
      audio.play("switch", s); audio.play(m.on ? "powerOn" : "powerOff", { ...s, vol: Math.max(s.vol, 0.35) });
      this.notice(m.on ? `💡 Le courant est revenu : ${Z.P.name}` : m.by ? `⚡ ${m.by} a coupé le courant : ${Z.P.name}` : `⚡ Coupure de courant : ${Z.P.name}`, m.on ? "#9be7a0" : "#ffd84a");
    });
    room.onMessage("doorfx", m => {
      const D = this.world.doors?.get(m.id); if (!D) return; this.world.setDoor(m.id, !!m.open, false, !!m.kick); // (l'état synchronisé fait de même)
      const at = new THREE.Vector3(D.d.x, 1.1, D.d.z); audio.play(m.kick ? "bigImpact" : m.open ? "doorOpen" : "doorClose", this.spatial(at));
      if (m.kick) { this.fx.dust(at.clone().setY(0.4), 6, 0x8a7a66, 1); if (Math.hypot(this.pos.x - D.d.x, this.pos.z - D.d.z) < 6) this.addTrauma(0.15); }
    });
    room.onMessage("matchRules", m => { if(m.power!=null)applyPower(m.power,true); this.nearNames=m.names; this.swapDue=performance.now()+m.swap; });
    room.onMessage("lift", m => this.onLiftMsg(m));
    room.onMessage("fkFix", m => { const V = this.forks?.v.get(m.id); if (V) Object.assign(V.pose, { x: m.x, z: m.z, ry: m.ry, fork: m.f }); }); // position refusée : recalée
    room.onMessage("fkfx", m => { const C = this.forks?.c.get(m.id); if (C) audio.play(m.k === "lift" ? "fkLift" : "fkDrop", this.spatial(new THREE.Vector3(C.pose.x, 1, C.pose.z))); });
    room.onMessage("mapevent", m => { if (settings.mapEvents !== false) this.events?.start(m.k, m.s, m); });
    room.onMessage("heli", m => this.events?.heli(m));
    room.onMessage("secret", m => { // statuette dorée : déjà trouvée (à l'arrivée) ou trouvée à l'instant
      if (m.init) { this.secret?.setFound(m.found); return; }
      this.secret?.setFound(true); this.secret?.burst(); audio.play("secretFound");
      this.notice(`🗿 Statuette dorée trouvée ! (${m.n}/${m.total} cartes)`, "#ffd34a");
    });
    room.onMessage("lifts", list => { for (const m of list || []) this.onLiftMsg(m, true); });
    room.onMessage("parried", m => this.cfx?.parried(m));
    room.onMessage("parryfx", m => this.remotes.get(m.sid)?.char.parryPose?.());
    room.onMessage("kickfx", m => { const r = this.remotes.get(m.sid); if (!r) return; r.char.kick?.(); audio.play("swing", { ...this.spatial(r.char.root.position), w: "bat" }); });
    room.onMessage("airdrop", m => this.cfx?.airdrop(m));
    room.onMessage("gg", m => this.onGG(m));
    room.onMessage("ballot",m=>{
      this.ballot=m;
      if(m.retry)this.voted=false;
      this.paintRematch();
    });
    room.onMessage("encore",m=>{
      if(!this.voted && !m.retour && !this.room.state.players.get(this.sid)?.spec)return;
      clearTimeout(this.endT);clearInterval(this.horde?.endTimer);
      this.onEncore?.(m.id);
    });
    room.onMessage("ffa", m => this.onFfaEnd(m));
    room.onMessage("lava", m => {
      if (m.surge) { this.banner("🌋 LA LAVE MONTE ENCORE", "Plus aucun abri ne tiendra : grimpe le plus haut possible !", 4200, "start"); audio.play("rumble"); this.addTrauma(0.25); audio.announce("La lave monte encore !"); }
      else if (m.hold) this.notice(`🌋 La lave se stabilise… pour ${Math.round(m.hold / 1000)} s seulement`, "#ffb84a");
      else { this.banner("🌋 LE SOL EST DE LA LAVE", `La lave commence à monter dans ${Math.round(m.in / 1000)} s : trouve de la hauteur !`, 4200); audio.play("notify"); }
    });
    room.onMessage("healed", m => {
      if (m.sid === this.sid) audio.play("healed");
      else { const r = this.remotes.get(m.sid); if (r) audio.play("healed", this.spatial(r.char.root.position)); }
    });
    room.onMessage("pickup", m => {
      const at = this.v1.set(m.x, m.y + 0.5, m.z), D = S.def(m.kind);
      if (m.kind === "scrap") { if (m.sid === this.sid) { audio.play("pickup"); this.notice(`+${m.n} 🔩 ramassés`, "#ffc46a"); } else audio.play("pickup", this.spatial(at)); }
      else if (m.sid === this.sid) { if (D?.mag || D?.melee) audio.play("equip", { arme: m.kind }); audio.play("pickup", { vol: D?.mag || D?.melee ? 0.6 : 1 }); if (D) this.notice(`${D.name} ${D.mag || D.melee ? `(${rarName(m.rar)}) ` : ""}ramassé`, rarColor(m.rar)); }
      else audio.play("pickup", this.spatial(at));
    });
    room.state.pickups.onAdd((pk, id) => {
      this.pickups.set(id, this.field.add(id, pk.kind, pk.rar, pk.x, pk.y, pk.z));
    });
    room.state.pickups.onRemove((_pk, id) => {
      const m = this.pickups.get(id); if (m) { this.fx.dust(m.position, 3, 0xffffff, 0.4); this.field.remove(id); this.pickups.delete(id); }
      const l = this.pickLabels.get(id); if (l) { l.remove(); this.pickLabels.delete(id); }
    });
    room.onMessage("stun", m => this.onStun(m));
    room.onMessage("bubble", m => this.onBubble(m));
    room.onMessage("bubblepop", m => this.onBubblePop(m));
    room.onMessage("reload", m => {
      const r = this.remotes.get(m.sid); if (!r) return;
      if (!m.w || r.char.weapon === m.w) r.char.playReload(m.mode, m.dur, m.shells, m.shellTime);
      const s = this.spatial(r.char.root.position);
      if (s.vol > 0.03) audio.play("reload", { ...s, vol: s.vol * 0.8, w: S.def(m.w)?.snd, arme: m.w, mode: m.mode, dur: m.dur, shells: m.shells, shellTime: m.shellTime });
    });
    room.onMessage("melee", m => {
      const r = this.remotes.get(m.sid); if (!r) return;
      if (m.w === "extinguisher") return this.extinguisherFx(r.char, this.spatial(r.char.root.position));
      if (m.w === "breadstick") this.breadCrumbs(r.char);
      const ML = S.def(m.w)?.melee;
      if (m.w === "fists" || !ML) r.char.punch(); else r.char.attack(ML.anim, ML.dur || MELEE_DUR[m.w] || 0.4);
      audio.play("swing", { ...this.spatial(r.char.root.position), w: S.def(m.w)?.snd || m.w, arme: m.w });
    });
    room.onMessage("throwfx", m => { const r = this.remotes.get(m.sid); if (r) { r.char.throwAnim(); audio.play(m.w === "grenade" ? "pin" : "throw", this.spatial(r.char.root.position)); } });
    room.onMessage("projfx", m => {
      const at = new THREE.Vector3(m.x, m.y, m.z), sp = this.spatial(at);
      if (this.sweetProjFx(m, at, sp)) return;
      if (m.k === "candy") { audio.play("candy", { ...sp, k: m.n / 3 }); this.fx.sugar(at, 0xffffff, 3); }
      else if (m.k === "bubble") { audio.play("bubblePop", { ...sp, vol: sp.vol * 0.7 }); this.fx.bubblePop(at, 0.42); }
      else if (m.k === "boing") { audio.play("boing", sp); this.fx.dust(at, 2, 0xc9a27a, 0.3); }
      else if (m.k === "poof") { audio.play("poof", sp); this.fx.poof(at); }
      else if (m.k === "clink") audio.play("clink", sp);
      else if (m.k === "clang") audio.play("clang", sp);
      else if (m.k === "bonk") audio.play("panHit", sp);
      else if (m.k === "crt") { audio.play("impact", { ...sp, mat: "glass" }); this.fx.dust(at, 9, 0x87969c, 1.2); this.fx.sparks(at, 8, 0xffd581, 2.8); }
      else if (m.k === "stab") audio.play("meleeHit", { ...sp, w: "knife" });
      else if (m.k === "thunk") { audio.play("impact", { ...sp, mat: "wood" }); this.fx.dust(at, 2, 0x8a6a43, 0.3); }
      else if (m.k === "stick") audio.zsfx?.("c4beep", sp);
      else if (m.k === "sticky") { audio.play("sticky", sp); this.fx.dust(at, 3, 0x5aff6a, 0.3); }
      else if (m.k === "harpoon") { audio.play("harpoonHit", sp); this.addTrauma(m.t === this.sid ? 0.4 : 0); }
      else if (m.k === "boomturn") { this.fx.dust(at, 2, 0xc9a27a, 0.3); }
      else if (m.k === "catch") audio.play("catch", m.sid === this.sid ? {} : sp);
      else if (m.k === "splat") { audio.zsfx?.("splat", sp); this.fx.sparks(at, 10, 0x9aff3a, 3); this.fx.dust(at, 3, 0x6a8a2a, 0.6); }
    });
    room.onMessage("unlock", list => this.onUnlock?.(list));
    room.onMessage("prog", p => this.onProg?.(p));
    // ---- passants (ville) ----
    this.crowd = new CrowdParts(this); // chapeaux, sacs… de tous les personnages en un seul dessin
    this.npcs = new Map(); this.listeNpcs = null;
    if (this.world.map.id === "peniche") this.peniche = new Peniche(this); // le bateau qui penche, le gâteau et le DJ
    if(this.world.map.bar && room.state.mode==="playground"){
      const b=this.bartender=new Character("louis");
      b.root.position.set(0,0,-.9);this.scene.add(b.root); b.blinks=true;
      room.onMessage("serveDrink",m=>{ b.root.rotation.y=Math.atan2(m.x,2); b.setHealing(m.kind); this.serveUntil=performance.now()+1100; audio.play("equip",this.spatial(b.root.position)); });
    }
    this.shops?.dispose(); this.shops = this.world.map.shops?.length && SH.actif(room.state) ? new ShopsUi(this) : null;
    this.street = new Street(this);
    // personnages des habitants : fabriqués pendant le chargement (une tenue neuve coûte jusqu'à 70 ms), puis réutilisés sans rien recréer
    this.npcPool = new Map(); for (const s of new Set((this.world.map.habitants || []).map(h => h.skin))) this.rangeNpc(new Character(s), s);
    // tous les habitants en deux dessins (habitantsLot.js) ; mettre null ici rend l'ancien dessin, un par un
    this.habitants = HabitantsLot.ok(this) ? new HabitantsLot(this, [...this.npcPool.values()].flat(), tailleTenues) : null;
    prepareTenus(this.scene, [...new Set((this.world.map.habitants || []).map(h => h.prop))]);
    room.state.npcs.onAdd((n, id) => {
      const o = { state: n, skin: n.skin, char: this.npcPool.get(n.skin)?.pop() || new Character(n.skin), target: new THREE.Vector3(n.x, n.y, n.z), ry: n.ry,
        // ce que updateNpcs, street.js et vueDirecte.js y posent ensuite : mêmes champs, même ordre pour tous (voir le constructeur de Character)
        pas: NaN, acc: NaN, speed: NaN, lastYaw: NaN, horsT: NaN, holdT: NaN, rotationFixe: null,
        act: undefined, walkAct: undefined, pose: undefined, prop: undefined, tenu: undefined, holder: undefined, hors: undefined,
        loin: undefined, murs: undefined, couvert: undefined, neuve: undefined, idx: undefined };
      o.char.cacheRig(); corpsRigide(o.char);
      o.char.root.position.copy(o.target); o.char.root.rotation.y = n.ry; this.scene.add(o.char.root); this.pleine = true;
      if (n.w) o.char.setWeapon(n.w);
      if (n.prop) { o.prop = makeFire(n.prop, this.scene); o.prop.root.position.set(n.x + Math.sin(n.ry) * 0.95, n.y, n.z + Math.cos(n.ry) * 0.95); this.scene.add(o.prop.root); o.prop.root.rotation.y = n.ry; } // feu devant les survivants / campeurs
      // passants à l'abri (grelottent), au lit (dorment), personnages des cartes (fermier, file d'attente…) : pose en boucle
      const LOOP = new Set([...ACTS, "shiver", "sleep", "sit", "guitar"]);
      const pose = () => {
        if (n.anim === "dead") { o.act = null; return; }
        if (WALK_ACTS.has(n.anim)) { o.act = n.anim; o.walkAct = true; o.char.setState("walk"); if (o.char.overlay?.id !== n.anim) o.char.playEmote(n.anim, true); }
        else if (LOOP.has(n.anim)) { o.act = n.anim; o.walkAct = false; if (o.char.overlay?.id !== n.anim) o.char.playEmote(n.anim); }
        else { o.act = null; if (o.char.overlay) o.char.cancelEmote(); o.char.setState(n.anim); }
      };
      let anim = n.anim;
      n.onChange(() => {
        o.target.set(n.x, n.y, n.z); o.ry = n.ry;
        if (anim !== n.anim) { anim = n.anim; pose(); }
      });
      pose(); o.pose = pose;
      this.npcs.set(id, o); this.listeNpcs = null;
    });
    room.state.npcs.onRemove((_n, id) => {
      const o = this.npcs.get(id); if (!o) return;
      const mort = this.ragdolls.delete(o.char) || o.state.dead; this.npcs.delete(id); this.listeNpcs = null;
      if (mort) { this.fx.dust(o.char.root.position, 6, 0x9c8f7a, 0.8); o.char.dispose(); } else this.rangeNpc(o.char, o.skin);
      if (o.prop) { o.prop.dispose?.(); o.prop.root.removeFromParent(); o.prop.root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); }
    });
    room.onMessage("npcKill", m => {
      const o = this.npcs.get(m.id); if (!o) return;
      const imp = new THREE.Vector3(m.impulse?.x || 0, Math.max(3, m.impulse?.y || 0), m.impulse?.z || 0);
      this.startRagdoll(o.char, imp);
      const me = this.room.state.players.get(this.sid);
      if (me && m.by === me.name) this.notice("Passant éliminé");
    });
    room.onMessage("pane",m=>this.detail.pane(m));
    room.onMessage("restore", m => m.ids.forEach(id => {
      this.detail.clear(id);this.world.setProp(id, true);
      const c = this.world.props.get(id)?.collider; if (c) this.fx.dust(this.center(c), 4, 0xbbbbbb);
    }));

    players.onAdd((p, sid) => {
      if (sid === this.sid) {
        // Le message spawn peut précéder la fin du chargement, ou une reconnexion.
        this.teleport(p); this.dead = !!p.dead; this.mhp = p.mhp || 100; this.hp = p.hp; this.updateHpUi(true);
        if (p.skin && this.me.skin !== p.skin) this.me.setSkin(p.skin); // notre propre skin (avant : toujours celui par défaut)
        this.me.setBag(p.bag);
        p.onChange(() => {
          if (p.skin && this.me.skin !== p.skin) this.me.setSkin(p.skin);
          if (p.mhp && p.mhp !== this.mhp) { this.mhp = p.mhp; this.updateHpUi(true); }
          if (p.hp !== this.hp) { if (p.hp < this.hp && p.hp > 0) this.me.setMood?.(this.hp-p.hp>=40?"scared":this.hp-p.hp>=16?"pain":"effort",.64); this.hp = p.hp; this.updateHpUi(); }
          if (!!p.adr !== !!this.me.adrenOn) this.me.setAdren(p.adr);
          if (!!p.roid !== !!this.me.roidOn) this.me.setRoid?.(p.roid);
          if (p.sh !== this.sh) { const hit = p.sh < (this.sh || 0); this.sh = p.sh; this.updateShieldUi(hit); }
          if (p.ar !== this.ar) { this.ar = p.ar; this.updateArmorUi(); this.me.setVest(p.ar > 0, p.ar > 0); }
          if (p.burning !== this.burning) { this.burning = p.burning; this.dom.burn.classList.toggle("on", p.burning); if (p.burning) audio.play("burn"); }
          if (!p.down && this.downT > 0.15) this.downT = 0.15;
          if (!p.stunned && this.stunT > 0.15) this.stunT = 0.15;
          if (!p.healing && this.heal && performance.now() - this.heal.start > 400) this.cancelHeal(true);
          this.updatePlayerCount();
        });
        return;
      }
      const r = { state: p, char: new Character(p.skin), target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, emoteSeq: p.anim === "emote" ? -1 : p.emoteSeq, punchSeq: p.punchSeq,
        stepDist: 0, last: new THREE.Vector3(p.x, p.y, p.z), prevAnim: p.anim };
      r.char.root.position.copy(r.target); r.char.cacheRig(); corpsRigide(r.char); this.scene.add(r.char.root); r.char.setVest(p.ar > 0, p.ar > 0); r.char.setBag(p.bag); r.jetSeq = p.jet;
      r.tag = this.tagLayer.add(); r.tagSpot = false;
      const paintTag = r.paintTag = () => {
        const mine = this.myTeam();
        r.tag.text(nameLines(p.name, p.team < 0 ? "" : p.team === mine ? "ally" : mine >= 0 ? "enemy" : "", r.tagSpot));
        r.tag.setBars(Math.max(0, Math.min(1, p.hp / (p.mhp || 100))), Math.max(0, Math.min(1, p.sh / 100)), !!p.adr);
      };
      paintTag();
      resetMotion(r, p, performance.now());
      if (p.healing) r.char.setHealing(p.healing);
      p.onChange(() => {
        addMotion(r, p, performance.now());
        r.target.set(p.x, p.y, p.z); r.ry = p.ry;
        if (r.char.healing !== p.healing) {
          r.char.setHealing(p.healing);
          const cue = p.healing && !p.dead && healSound(p.healing);
          if (cue) audio.play(cue, this.spatial(this.v1.set(p.x, p.y + 1.3, p.z)));
        }
        if ((p.ar > 0) !== !!r.char.vestConfirmed) r.char.setVest(p.ar > 0, p.ar > 0);
        if (p.bag !== r.char.bagId) r.char.setBag(p.bag);
        r.isSpec = !!p.spec;
        r.char.setPeek((p.lean || 0) / 10);
        if (!!p.skate !== !!r.skating) { r.skating = !!p.skate; r.char.setSkate(r.skating); } // skate des autres joueurs
        if (p.jet !== r.jetSeq) { if (r.jetSeq != null) { r.jetT = JET.show; r.char.showJetpack(JET.show); audio.play("jetpack", this.spatial(r.char.root.position)); } r.jetSeq = p.jet; }
        if (p.emoteSeq !== r.emoteSeq) {
          r.emoteSeq = p.emoteSeq;
          if (p.emote) { r.char.playEmote(p.emote); r.danceStop?.(); r.danceStop = EMOTES.find(e => e.id === p.emote)?.music ? audio.dance(p.emote, { place: this.dancePlace(r), overlay: r.char.overlay, remote: true }) : null; }
        }
        if (p.anim === "jump" || p.anim === "fall") r.airPeak = Math.max(r.airPeak ?? p.y,p.y);
        if (p.anim !== "emote") {
          if (r.prevAnim === "emote" && r.char.emoting) r.char.cancelEmote(); // coupée chez lui (tir, soin…) : sans ça, danse, moto et musique continuaient chez les autres
          if ((r.prevAnim === "fall" || r.prevAnim === "jump") && !["fall", "jump", "climb", "ladder"].includes(p.anim)) {
            r.char.land(Math.min(1,.4+Math.max(0,(r.airPeak??p.y)-p.y)*.096)); audio.play("land", { ...this.spatial(r.char.root.position), mat: this.groundAt(r.target).mat, k: 0.5 });
          }
          r.char.setState(p.anim === "healcrouch" ? "crouch" : p.anim === "heal" ? "idle" : p.anim);
        }
        if (p.anim !== "jump" && p.anim !== "fall") r.airPeak = null;
        r.prevAnim = p.anim;
        r.char.setAimPitch(p.anim === "aim" ? p.pitch : p.pitch * 0.4);
        r.char.setAiming(p.anim === "aim" && !!S.def(p.weapon)?.mag); r.char.umOpen = p.weapon === "umbrella" && (p.anim === "aim" || p.anim === "fall") && !(r.char.umBroken > performance.now());
        if (r.char.weapon !== p.weapon || r.wmods !== p.wmods || r.char.coatSpec !== (p.coat || null)) { const avant = r.char.weapon, connu = r.wmods !== undefined; r.wmods = p.wmods; r.char.setWeapon(p.weapon, p.wmods ? p.wmods.split(",") : [], p.coat || null); if (connu && avant !== p.weapon && !this.warmSteps) { r.char.degaine(); if (r.char.root.visible && r.char.root.position.distanceToSquared(this.pos) < 100) audio.play("equip", { ...this.spatial(r.char.root.position, 10), arme: p.weapon }); } }
        if (p.weapon === "breadstick" && p.sl >= 0) r.char.held?.userData.wear?.(p.inv[p.sl]?.a);
        if (r.char.isDown !== p.down) r.char.setDown(p.down);
        if (r.char.stunned !== p.stunned) { r.char.setStunned(p.stunned); if (p.stunned) this.fx.zap(this.v1.copy(r.char.root.position).setY(r.char.root.position.y + 1.2)); }
        r.char.setLean(p.anim === "sprint" ? 0.14 : p.anim === "run" ? 0.06 : 0, 0);
        if (r.hp !== p.hp || r.mhp !== p.mhp) {
          r.hp = p.hp; r.mhp = p.mhp;
          if (p.hp < (r.faceHp ?? p.hp) && p.hp > 0) r.char.setMood?.(r.faceHp-p.hp>=40?"scared":r.faceHp-p.hp>=16?"pain":"effort",.64); r.faceHp = p.hp; // grimace quand il est touché
        }
        if (!!p.adr !== !!r.char.adrenOn) { r.char.setAdren(p.adr); }
        if (!!p.roid !== !!r.char.roidOn) r.char.setRoid?.(p.roid);
        if (r.tagHp !== p.hp || r.tagMhp !== p.mhp || r.tagSh !== p.sh || r.tagAdr !== p.adr || r.tagTeam !== p.team || r.tagMine !== this.myTeam() || r.tagName !== p.name) {
          r.tagHp = p.hp; r.tagMhp = p.mhp; r.tagSh = p.sh; r.tagAdr = p.adr; r.tagTeam = p.team; r.tagMine = this.myTeam(); r.tagName = p.name; paintTag();
        }
      });
      this.remotes.set(sid, r); this.updatePlayerCount(); if (this.frame > 30) this.vaEtVient(p.name, true); // pas ceux qui étaient déjà là
    });
    players.onRemove((_p, sid) => {
      const r = this.remotes.get(sid); if (!r) return; this.vaEtVient(r.state.name, false);
      this.ragdolls.delete(r.char); r.char.dispose(); r.tag.remove(); r.flameSnd?.stop(); r.danceStop?.(); r.danceStop = null; this.glints.get(sid)?.removeFromParent(); this.glints.delete(sid);
      this.remotes.delete(sid); this.updatePlayerCount();
    });
  }

  /** « Untel a rejoint la partie » / « a quitté la partie », dans le fil des éliminations. */
  vaEtVient(nom, arrive) {
    if (!nom) return; const el = document.createElement("div"); el.className = "kf va"; el.innerHTML = `<b></b><span>${arrive ? "a rejoint la partie" : "a quitté la partie"}</span>`; el.querySelector("b").textContent = nom; el.style.borderColor = arrive ? "#4fd18b" : "#ff8a7a";
    this.dom.feed.prepend(el); setTimeout(() => el.remove(), 6000); audio.play("notify", { vol: .35 });
  }
  /** Adrénaline : vie en jaune, minuterie près de la barre de vie ; k = 0 → l'effet s'arrête. */
  onAdren(m) {
    const d = this.dom;
    if (!m.k) {
      if (this.adren && !this.dead) this.notice("L'adrénaline retombe…", "#c8b860");
      this.adren = null; d.hpRow.classList.remove("adren", "super"); d.adrT?.classList.add("hidden"); document.body.classList.remove("adren-on"); return;
    }
    const first = !this.adren; this.adren = { k: m.k, until: performance.now() + m.ms };
    d.hpRow.classList.add("adren"); d.hpRow.classList.toggle("super", m.k >= 2); d.adrT?.classList.remove("hidden"); d.adrT?.classList.toggle("super", m.k >= 2); document.body.classList.add("adren-on");
    if (first) {
      this.notice(m.k >= 2 ? "💉 SUPER ADRÉNALINE ! Dégâts subis ÷ 2, infligés × 1,2, impossible de tomber sous 1 PV" : "💉 ADRÉNALINE ! Dégâts subis ÷ 2, infligés × 1,2", "#ffe14a");
      audio.play("adrenaline"); this.addTrauma(0.3); this.fx.inject(this.pos.clone().setY(this.pos.y + 1.1), m.k >= 2);
    }
  }
  /** Ruée du katana (soi ou un autre joueur) : ruban lumineux le long du trajet. */
  onDash(m) {
    const from = new THREE.Vector3(m.x, m.y + 1.05, m.z), dir = new THREE.Vector3(m.dx, 0, m.dz);
    this.fx.slash(from, dir, Math.max(1.4, m.len + 0.9));
    if (m.sid !== this.sid) audio.play("dash", this.spatial(from)); else if (m.n > 0) this.addTrauma(0.25);
  }
  // Relancer un effet sans forcer le navigateur à recalculer toute la page
  // (offsetWidth) entre deux messages d'une rafale.
  pulse(el, frames, duration, easing = "ease") {
    if (!el) return;
    if (settings.uiAnim === false) {
      if (el !== this.dom.hit && el !== this.dom.dmg && el !== this.dom.vignette) return;
      frames = { opacity: [1, 0] };
    }
    if (frames === hitFrames && el._pulse && el._hitAnim === el._pulse) {
      el._pulse.currentTime = 0;
      if (el._pulse.playState !== "running") el._pulse.play();
      return;
    }
    el._pulse?.cancel();
    el._pulse = el.animate(frames, { duration, easing });
    if (frames === hitFrames) el._hitAnim = el._pulse;
  }
  pulseBar(el, duration) {
    this.pulse(el, [
      { transform: "translateX(0)" },
      { transform: "translateX(-6px)", offset: 0.2 },
      { transform: "translateX(5px)", offset: 0.4 },
      { transform: "translateX(-3px)", offset: 0.6 },
      { transform: "none" }
    ], duration);
  }

  onHit(m) {
    const imp = m.impulse ? new THREE.Vector3(m.impulse.x, m.impulse.y, m.impulse.z) : null;
    const melee = S.def(m.weapon)?.arch === "melee" && m.weapon !== "fists";
    if (m.burn) { if (m.target === this.sid) { this.flashDamage(m.amount, true); audio.play("burn", { vol: 0.6 }); } return; }
    if (m.target === this.sid) {
      audio.play(m.sh && m.sh >= m.amount ? "shieldHit" : "hurt"); this.flashDamage(m.amount); this.me.flash(); if (!this.heal?.mobile) this.cancelHeal();
      if (melee) audio.play("meleeHit", { w: m.weapon });
      const boom = m.weapon === "explosion" || m.weapon === "rpg" || m.weapon === "grenade" || m.weapon === "chicken" || m.weapon === "ducks";
      const soft = this.aiming && !boom ? 0.2 : 1; // en visée : effets très atténués pour pouvoir riposter
      this.addTrauma((boom ? 0.8 : 0.45) * soft);
      this.kick.pitch = Math.min(0.25, this.kick.pitch + (0.06 + Math.min(m.amount, 40) * 0.002) * soft); this.kick.roll += (Math.random() - 0.5) * 0.12 * soft;
      if (imp && !this.dead) { // propulsion selon ce qu'on subit
        this.vel.addScaledVector(imp, this.aiming ? 0.5 : 1); if (imp.y > 0) { this.onGround = false; this.airTime = 0.2; }
        this.stun = boom ? 0.6 : 0.25; this.climb = null; this.mantle = null; this.me.cancelEmote();
        const side = Math.sign(imp.x * Math.cos(this.facing) - imp.z * Math.sin(this.facing)) || 1;
        this.me.flinch(side);
      }
    } else {
      const r = this.remotes.get(m.target) || (typeof m.target === "string" && m.target.startsWith("npc:") ? this.npcs.get(m.target.slice(4)) : null);
      if(r && String(m.target).startsWith("npc:") && !(r.yellUntil>performance.now())){
        r.yellUntil=performance.now()+1200; r.char.setMood("scared",.88);
        audio.play("panicVoice",this.spatial(r.char.root.position));
      }
      const head = m.weapon === "headshot";
      if (melee) audio.play("meleeHit", { ...(r ? this.spatial(r.char.root.position) : {}), w: m.weapon, vol: m.attacker === this.sid ? 1 : undefined });
      if (m.attacker === this.sid) {
        if (m.sh) audio.play("shieldHit");
        if (!melee) audio.play(S.def(m.weapon)?.mag || head ? "flesh" : "hit"); audio.play(head ? "headshot" : "hitmarker");
        const hm = this.dom.hit; hm.classList.toggle("head", head);
        this.pulse(hm, hitFrames, 250);
        this.addTrauma(0.1);
        if (r) this.damageNumber(r.char.root.position, m.amount, head);
      } else if (r && !melee) audio.play(S.def(m.weapon)?.mag || head ? "flesh" : "hit", this.spatial(r.char.root.position));
      r?.char.flinch(Math.random() < 0.5 ? -1 : 1); r?.char.flash();
    }
  }

  onKill(m) {
    this.journal.kill(m);
    const el = document.createElement("div"); el.className = "kf";
    const icon = killIcon(m.weapon);
    if (m.self) { el.innerHTML = `<span></span><i>${m.weapon === "respawn" ? "↻" : icon}</i><span class="muted">${m.weapon === "respawn" ? "a réapparu" : "s'est fait exploser"}</span>`; el.querySelector("span").textContent = m.victim; }
    else { el.innerHTML = `<b></b><i>${icon}</i><span></span>`; el.querySelector("b").textContent = m.killer; el.querySelector("span").textContent = m.victim; }
    if (m.streak >= 3 && !m.self) { const st = document.createElement("span"); st.className = "kf-streak"; st.textContent = ` 🔥${m.streak}`; el.appendChild(st); }
    this.dom.feed.prepend(el); setTimeout(() => el.remove(), 5000);

    // Propulsion : ce que la victime a subi + une petite propulsion de base
    const imp = new THREE.Vector3(m.impulse?.x || 0, m.impulse?.y || 0, m.impulse?.z || 0);
    if (Math.hypot(imp.x, imp.z) < 2) { const a = Math.random() * Math.PI * 2; imp.x += Math.cos(a) * 2; imp.z += Math.sin(a) * 2; }
    imp.y = Math.max(imp.y, 3.2);
    if (imp.length() > 13) imp.setLength(13); // armes énormes (Nan Midas) : pas de corps qui part en vrille (ni la caméra)
    const me = this.room.state.players.get(this.sid);
    // le tueur esquisse un sourire en coin
    if (!m.self && m.killer) { if (me && m.killer === me.name) this.me.setMood?.("smirk", 1.6); else for (const r of this.remotes.values()) if (r.state?.name === m.killer) { r.char.setMood?.("smirk", 1.6); break; } }
    if (m.victimSid === this.sid) {
      this.dead = true; this.climb = this.mantle = null; this.crouching = false; this.closeWheel(false); this.cancelHeal(true);
      this.regenUntil = this.jumpUntil = 0; clearInterval(this.mapTimer); document.getElementById("worldMap")?.classList.add("hidden");
      audio.play("death");
      this.killerSid = [...this.room.state.players.entries()].find(([, p]) => p.name === m.killer)?.[0] || null;
      const md = this.room.state.mode;
      if (md === "escalade") this.dom.deathText.textContent = m.self ? "Tu t'es éliminé tout seul — réapparition dans 2 s" : `Éliminé par ${m.killer} — réapparition dans 2 s`;
      else if (md === "lava") this.dom.deathText.textContent = m.weapon === "lava" ? "Tu as fondu dans la lave — tu regardes les survivants (clic : changer de joueur)" : `Éliminé par ${m.killer} — tu regardes les survivants (clic : changer de joueur)`;
      else if (md !== "playground") { this.dom.deathText.textContent = `Éliminé par ${m.killer} — tu le regardes jusqu'à la fin de la manche (clic : changer de joueur)`; } else
      this.dom.deathText.textContent = m.weapon === "respawn" ? "Réapparition…" : m.self ? "Tu t'es fait exploser — réapparition dans 3 s" : `Éliminé par ${m.killer} — réapparition dans 3 s`;
      if (m.weapon === "void") this.dom.deathText.textContent = this.dom.deathText.textContent.replace(/^Éliminé par [^—]+/, m.killer === "La mer" ? "Tu es tombé à la mer " : m.killer === "Le canal" ? "Tu es tombé dans le canal " : "Tu es tombé du train ");
      this.dom.death.classList.remove("hidden");
      this.startRagdoll(this.me, imp.add(this.vel.clone().multiplyScalar(0.5)));
      this.vel.set(0, 0, 0);
    } else {
      if (me && m.killer === me.name && !m.self) { audio.play("kill"); setTimeout(() => groink(this.me, { vol: .85 }), 160); this.killNotice(m.victim, m.weapon === "headshot", m.streak); this.announceKill(m); }
      else if (!m.self) for (const [sid, r] of this.remotes) if (r.char.bag?.userData.cochon && this.room.state.players.get(sid)?.name === m.killer) { groink(r.char, this.spatial(r.char.root.position)); break; } // le cochon d'un autre
      if (m.kfx) { // effet d'élimination du tueur, là où l'adversaire tombe
        const vr = m.victimSid === this.sid ? null : this.remotes.get(m.victimSid), at = (vr ? vr.char.root.position : this.pos).clone(); at.y += 1.1;
        this.fx.killEffect(m.kfx, at); audio.killfx(m.kfx, this.spatial(at));
      }
      // premier sang : première élimination d'un joueur par un autre, en match (manches, escalade, lave)
      const md = this.room.state.mode;
      if (!this.firstBlood && md !== "playground" && md !== "decharge" && m.killer && !m.self && m.weapon !== "respawn" && m.killer !== "La lave" && this.room.state.players.has(m.victimSid)) {
        this.firstBlood = true; const mine = me && m.killer === me.name; this.announce("PREMIER SANG", mine ? "c'est toi !" : m.killer, { voice: mine ? "Premier sang !" : null, cls: "fb" });
      }
      const r = this.remotes.get(m.victimSid);
      if (r) this.startRagdoll(r.char, imp);
    }
  }

  onExplode(m) {
    const at = new THREE.Vector3(m.x, m.y - 0.5, m.z), gy = this.groundAt({ x: m.x, y: m.y + 0.3, z: m.z }, m.y + 0.3).y;
    if (settings.carAlarms !== false) this.alarms?.blast(at, m.kind === "rocket" || m.kind === "c4" || m.kind === "barrel" ? 8 : 5); // alarmes de voitures
    this.flying?.blast(at); // papiers et feuilles soufflés
    this.fx.explosion(at, m.kind, gy > -1e8 ? gy : at.y);
    const d = at.distanceTo(this.camera.position);
    const s = this.spatial(at); s.vol = Math.max(0.35, 1 - d / (m.kind === "rocket" ? 90 : 60));
    if (m.kind === "montgolfiere") audio.play("s1_confetti", s);
    if (m.kind === "dragee") { audio.play("candyBurst", s); this.addTrauma(clamp(0.4 - d / 14, 0, 0.3)); }
    else if (m.kind === "chicken") { audio.play("explosion", { ...s, small: true }); audio.play("cluck", s); }
    else { audio.play("explosion", { ...s, big: m.kind === "rocket" || m.kind === "c4", small: m.kind === "grenade", demon: m.kind === "zrocket" }); audio.later(() => audio.play("debris", { ...s, vol: s.vol * 0.6 }), 350); }
    if (m.kind !== "dragee") this.detail.blast(at);
    const heavy = m.kind === "rocket" || m.kind === "zrocket" || m.kind === "c4";
    if (m.kind !== "dragee") this.addTrauma(clamp((heavy ? 1.4 : 1.1) - d / (heavy ? 30 : 22), 0, 1));
    const barrel = this.world.props.get(m.id);
    if (barrel) { this.world.setProp(m.id, false); this.fx.debris(this.center(barrel.collider), new THREE.Vector3(0.6, 0.9, 0.6), barrel.mat, at, 12); }
    const nWalls = m.destroyed.filter(id => this.world.props.get(id)?.type === "wall").length; let snd = 0;
    for (const id of m.destroyed) {
      const p = this.world.props.get(id); if (!p) continue;
      const c = this.center(p.collider), size = p.collider.max.clone().sub(p.collider.min), wall = p.type === "wall";
      // mur cassable : éclats au sol de son étage, poussière ; au plus ~40 éclats par explosion
      this.detail.clear(id);this.world.setProp(id, false); this.fx.debris(c, size, p.mat, at, 9, wall ? Math.max(4, Math.min(12, Math.floor(40 / nWalls))) : 10, wall ? p.collider.min.y : 0);
      if (wall) this.fx.dust(c, 5, p.dust, 1.4);
      if (snd++ < 3) audio.play("propBreak", this.spatial(c));
    }
    // les corps au sol proches sont soufflés aussi
    for (const rag of this.ragdolls.values()) {
      const dv = rag.P[0].clone().sub(at), dist = dv.length();
      if (dist < 7) { dv.y = Math.abs(dv.y) + 0.8; this.pushRagdoll(rag, dv.normalize().multiplyScalar(14 * (1 - dist / 7))); }
    }
  }

  /** Ascenseur : le serveur annonce la fermeture des portes, le départ ou l'arrivée (instant : à l'arrivée dans la partie). */
  onLiftMsg(m, instant = false) {
    const LS = this.world.lifts?.get(m.id); if (!LS) return;
    const was = LS.ph, before = LS.y, riding = !this.dead && LS.on(this.pos);
    LS.set(m, instant); if (riding && LS.y !== before) this.pos.y += LS.y - before; // la cabine se recale : on reste dessus
    if (instant) return;
    const L = LS.L, at = new THREE.Vector3(L.x, (m.ph === "move" ? LS.y : L.stops[m.at]) + 1.2, L.z), s = this.spatial(at);
    if (m.ph === "close" || m.ph === "open") audio.play("liftGate", s);
    if (m.ph === "open") audio.play("liftDing", s);
    if (m.ph === "move" && was !== "move") audio.play("liftMove", { ...s, dur: Math.abs(L.stops[m.to] - LS.y) / L.speed });
  }

  /** Chiffre de dégâts qui flotte au-dessus de la cible (jaune si tir à la tête). */
  damageNumber(at, amount, head, zombie = false) {
    const p = at ? this.v2.copy(at) : this.v2.set(0, 0, 0);
    if (at) { p.y += zombie ? 0.4 : 2.1; p.project(this.camera); }
    if (zombie && (!at || p.z > 1 || p.z < -1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.85)) p.set(0.06, 0.1, 0);
    if (p.z > 1) return;
    const px = (p.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 30, py = (-p.y * 0.5 + 0.5) * innerHeight;
    if (this.tagLayer.numbers && Number.isInteger(amount) && amount >= 0) { this.tagLayer.numbers.add(amount, head ? 2 : amount >= 40 ? 1 : 0, px, py); return; }
    const pool = this.damagePool ||= []; // textes, et moteur WebGPU
    const el = pool.pop() || document.createElement("div"); el.className = "dmgnum" + (head ? " head" : "") + (amount >= 40 ? " big" : "");
    el.textContent = amount; el.style.left = `${px}px`; el.style.top = `${py}px`;
    this.dom.tags.appendChild(el); setTimeout(() => { el.remove(); if (pool.length < 64) pool.push(el); }, settings.uiAnim === false ? 350 : 900);
  }

  /** Tir reçu du serveur : traînées, son et impacts (le tireur a déjà vu ses propres traînées). */
  onShot(m) {
    const o = this.v3.set(m.o.x, m.o.y, m.o.z).clone(), D = S.def(m.w) || {};
    if(D.mag && D.arch==="hitscan" && !garde(m.w))this.detail.eject(o);
    const ricochet = D.arch === "ricochet";
    if (m.sid !== this.sid) {
      const r = this.remotes.get(m.sid), from = r && r.char.held ? r.char.muzzleWorld(new THREE.Vector3()) : o;
      if (D.arch === "pulse") { const e = m.ends[0]; if (e) { const dir = this.v3.set(e.x, e.y, e.z).clone().sub(from), l = dir.length() || 1; this.fx.pulse(from, dir.divideScalar(l), l); } }
      else if (!ricochet) for (let i = 0; i < m.ends.length; i++) {
        const e = m.ends[i];
        this.fx.shot(from, this.v3.set(e.x, e.y, e.z), { weapon: m.w, shooter: r?.char, pellet: m.ends.length > 1, follow: i > 0, silent: !!m.s, color: m.w === "dragon" ? 0xff5c10 : D.arch === "charge" ? 0x9fe8ff : sweetShotColor(m.w) || null });
      }
      else this.fx.shot(from, null, { weapon: m.w, shooter: r?.char, silent: !!m.s, noTrail: true });
      r?.char.recoil();
      // un silencieux porte beaucoup moins loin ; le sniper lourd s'entend de très loin
      const d = o.distanceTo(this.camera.position), reach = (m.s ? 35 : 90) * Math.max(0.6, D.loud || 1), s = this.spatial(o);
      s.vol = Math.max(m.s ? 0.05 : 0.2, 1 - d / reach) * Math.min(1.3, 0.7 + (D.loud || 1) * 0.3);
      audio.play("gunshot", { ...s, far: d > 30, w: D.snd || m.w, s: !!m.s, arme: m.w });
      if (POMPES.has(m.w) && r && r.char.weapon === m.w) { // il réarme : mêmes temps que chez lui
        const T = dureePompe(D.cd); r.char.playReload("pump", T, 0, 0, true);
        for (const [son, a, b] of [["pumpBack", POMPE.tire, POMPE.recule], ["pumpFwd", POMPE.pousse, POMPE.avance]]) audio.later(() => { const c = r.char; if (c.weapon === m.w && c.remoteReload?.mode === "pump" && !c.ragdoll) audio.play(son, { ...this.spatial(c.root.position), dur: (b - a) * T }); }, a * T * 1000);
      }
    }
    if (ricochet) { // trajet complet avec les rebonds
      const pts = [m.sid === this.sid ? o : (this.remotes.get(m.sid)?.char.muzzleWorld(new THREE.Vector3()) || o)];
      for (const e of m.ends) { pts.push(new THREE.Vector3(e.x, e.y, e.z)); if (e.h === "w" && e.mid) audio.play("twang", this.spatial(pts[pts.length - 1])); }
      this.fx.path(pts);
    }
    let impacts = 0;
    for (const e of m.ends) {
      const at = new THREE.Vector3(e.x, e.y, e.z);
      if (e.h === "w" || e.h === "b") { this.fx.impact(at, e.m); if(e.m!=="glass" && impacts<3)this.detail.mark(at,e.m); if (impacts++ < 3) audio.play("impact", { ...this.spatial(at), mat: e.m }); if (e.h === "w" && settings.carAlarms !== false) this.alarms?.hit(at); if (e.h === "w") this.flying?.hit(at); }
      else if (e.h === "p" && !this.horde && !this.heist) this.fx.blood(at, (D.pellets || 1) > 1 ? 6 : 12);
    }
  }

  /** "Vous avez éliminé X" au-dessus de l'inventaire. */
  killNotice(name, head, streak) {
    const el = document.getElementById("killNotice");
    el.innerHTML = `<span class="kn-label">VOUS AVEZ ÉLIMINÉ</span> <b></b>${head ? ' <span class="kn-head">TÊTE</span>' : ""}${streak >= 2 ? ` <span class="kn-streak">🔥 ${streak}</span>` : ""}`;
    el.querySelector("b").textContent = name;
    el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
    // l'animation repartirait au prochain affichage du HUD (nouvelle partie) : on retire la classe une fois finie
    clearTimeout(this.killNoticeT); this.killNoticeT = setTimeout(() => el.classList.remove("show"), 2700);
  }

  /** Petit message au centre (objet ramassé…). */
  notice(text, color) {
    const el = document.createElement("div"); el.className = "notice"; el.textContent = text; if (color) el.style.color = color;
    this.dom.tags.appendChild(el); setTimeout(() => el.remove(), 1600);
  }

  updatePlayerCount() {
    const n = this.room.state.players.size;
    if (this.lastPlayerCount === n) return;
    this.lastPlayerCount = n;
    this.dom.players.textContent = `${n} joueur${n > 1 ? "s" : ""}`;
  }

  teleport(p) { this.rotations?.release(false); this.pos.set(p.x, p.y, p.z); this.vel.set(0, 0, 0); this.mantle = null; this.climb = null; this.camPivot.set(p.x, p.y + 1.55, p.z); }

  faitPerso(tenue) { return new Character(tenue); }
  spatial(at) {
    const d = at.distanceTo(this.camera.position);
    const right = SP_R.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const dir = SP_D.copy(at).sub(this.camera.position).normalize();
    const out = { vol: Math.max(0, 1 - d / 35) ** 1.5, pan: dir.dot(right) * 0.8 };
    if (settings.hrtf) { const v = SP_D.copy(at).sub(this.camera.position).applyQuaternion(SP_Q.copy(this.camera.quaternion).invert()); out.rel = [v.x, v.y, v.z]; } // repère de l'écoute (casque)
    return out;
  }
  dancePlace(r) { const s = this.spatial(r.char.root.position); return { k: s.vol * 0.8, pan: s.pan, rel: s.rel }; }
  /** Son long accroché à un point du monde (vecteur vivant, ou fonction qui le donne) : direction et volume suivent l'objet et la tête à chaque image.
   *  o.ref : distance (m) où il a perdu la moitié de son volume ; o.len : durée (s) pendant laquelle le suivre. */
  soundAt(name, at, o = {}) {
    const ref = o.ref || 60, where = () => {
      const p = typeof at === "function" ? at() : at, d = p.distanceTo(this.camera.position), s = this.spatial(p), front = SP_D.copy(p).sub(this.camera.position).normalize().dot(SP_R.set(0, 0, -1).applyQuaternion(this.camera.quaternion));
      return { pan: s.pan * 1.2 * Math.min(1, d / 6), rel: s.rel, k: 1 / (1 + (d / ref) ** 2), dull: Math.min(0.6, d / 700) + (settings.hrtf ? 0 : 0.22 * Math.max(0, -front)) };
    };
    const h = audio.hold(name, { ...o, place: where() }); (this.follow ||= new Set()).add({ h, where, end: performance.now() + ((o.delay || 0) + (o.len || o.dur || 15)) * 1000 });
    return h;
  }
  followSounds() { const now = performance.now(); for (const f of this.follow || []) if (f.h.done || now > f.end) this.follow.delete(f); else f.h.move(f.where()); }
  /** Acoustique : à quel point le lieu est fermé (plafond au-dessus, murs autour), mesuré toutes les 0,35 s par quelques rayons. */
  updateAcoustics(dt) {
    if (settings.acoustics === false) { if (this.spaceK) { this.spaceK = 0; audio.setSpace(0); } return; }
    this.acT = (this.acT || 0) - dt; if (this.acT > 0) return; this.acT = 0.35;
    const o = SP_O.copy(this.camera.position), W = this.world; let up = 0, walls = 0;
    if (W.raycast(o, SP_D.set(0, 1, 0), 14) != null) up = 1; // raycast : distance du premier obstacle, ou null
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; if (W.raycast(o, SP_D.set(Math.cos(a), 0, Math.sin(a)), 12) != null) walls++; }
    const k = up * 0.55 + (walls / 6) * 0.45; this.spaceK = (this.spaceK || 0) + (k - (this.spaceK || 0)) * 0.35; audio.setSpace(this.spaceK);
  }
  /** Annonceur : grande annonce au centre (et voix si activée). */
  announce(text, sub = "", { voice = text, cls = "" } = {}) {
    if (settings.announcer === false) return;
    const el = this.dom.announce ||= document.getElementById("announce"); if (!el) return;
    el.className = "announce " + cls; el.innerHTML = `<b>${text}</b>${sub ? `<small>${sub}</small>` : ""}`; void el.offsetWidth; el.classList.add("show");
    clearTimeout(this.annT); this.annT = setTimeout(() => el.classList.remove("show"), 2200);
    audio.play("announce", { vol: 0.5 }); if (voice) audio.announce(voice);
  }
  /** Mes éliminations : multiples (4 s entre deux), séries de 5 et 10. */
  announceKill(m) {
    const now = performance.now(); this.multi = now - (this.multiT || 0) < 4000 ? (this.multi || 1) + 1 : 1; this.multiT = now;
    const N = { 2: "DOUBLE ÉLIMINATION", 3: "TRIPLE ÉLIMINATION", 4: "QUADRUPLE ÉLIMINATION" }[this.multi] || (this.multi >= 5 ? "CARNAGE" : "");
    if (N) return this.announce(N, "", { voice: { "DOUBLE ÉLIMINATION": "Double élimination !", "TRIPLE ÉLIMINATION": "Triple élimination !", "QUADRUPLE ÉLIMINATION": "Quadruple élimination !" }[N] || "Carnage !", cls: "multi" });
    if (m.streak === 5) this.announce("INARRÊTABLE", "série de 5 éliminations", { voice: "Inarrêtable !", cls: "streak" });
    else if (m.streak === 10) this.announce("LÉGENDAIRE", "série de 10 éliminations", { voice: "Légendaire !", cls: "streak" });
  }
  center(c) { return c.min.clone().add(c.max).multiplyScalar(0.5); }

  // ---------------- Entrées ----------------
  bindInput() {
    const mcode = e => "Mouse" + e.button;
    this.handlers = {
      keydown: e => {
        if (e.repeat || e.defaultPrevented) return;
        if(this.rematchButton && e.code==="KeyV" && !this.chat?.isOpen){e.preventDefault();this.voteAgain();return;}
        if(this.horde?.benchKeyDown(e)){e.preventDefault();return;}
        // l'inventaire se ferme aussi quand la souris n'est pas capturée ; ses raccourcis passent avant le reste
        if (this.invOpen && !this.horde?.benchOpen && !this.horde?.ended && !this.chat?.isOpen && this.dom.inventory && !this.dom.inventory.classList.contains("hidden") && this.invUI?.key(e)) { e.preventDefault(); return; }
        if (this.invOpen && !this.heist?.ecran && (e.code === settings.binds.inventory || e.code === "Escape")) { e.preventDefault(); this.closeInventory(); return; }
        if (!this.keysEnabled || this.chat?.isOpen) return;
        if(this.invOpen){
          if(!this.horde?.benchOpen && !this.horde?.ended && !this.dom.inventory.classList.contains("hidden") && this.movementKey(e.code)){
            e.preventDefault();this.keys.add(e.code);
            if(this.bound("sprint",e.code)&&settings.sprintMode==="toggle")this.sprintOn=!this.sprintOn;
          }
          return;
        }
        if ((e.code === "Enter" || e.code === "NumpadEnter") && this.chat && settings.chat !== false) { e.preventDefault(); this.dropInput(); this.chat.open(e.shiftKey); return; }
        this.press(e.code);
        if (["Space", "Tab", "ControlLeft", "ControlRight", "AltLeft"].includes(e.code)) e.preventDefault();
      },
      keyup: e => this.release(e.code),
      // déjà traité (clic à côté de l'inventaire ou du menu pour les fermer) : il ne doit pas tirer
      mousedown: e => { if (this.lookEnabled && !e.defaultPrevented) this.press(mcode(e)); },
      mouseup: e => this.release(mcode(e)),
      // la première image après la capture de la souris peut annoncer un bond énorme : la caméra ne le suit pas
      mousemove: e => { if (!this.lookEnabled || (performance.now() - (this.lookAt || 0) < 150 && Math.abs(e.movementX) + Math.abs(e.movementY) > 400)) return; this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; },
      contextmenu: e => e.preventDefault(),
      wheel: e => {
        if (!this.lookEnabled || this.wheel.open || this.dead || this.invOpen || this.heist) return;
        this.cycleSlot(e.deltaY > 0 ? 1 : -1);
      },
      blur: () => this.dropInput(),
    };
    for (const [ev, fn] of Object.entries(this.handlers)) window.addEventListener(ev, fn);
  }
  bound(action, c) { return settings.binds[action] === c; }
  movementKey(code){
    const b=settings.binds;
    return code===b.forward||code===b.back||code===b.left||code===b.right||code===b.sprint;
  }
  /** Inspection de l'arme en main : animation, caméra de trois quarts, fiche de l'arme. */
  inspectWeapon() {
    const now = performance.now(); if (this.dead || this.aiming || this.reload || this.heal || this.invOpen || now < (this.inspectReady || 0)) return;
    const it = this.room.state.players.get(this.sid)?.inv?.[this.sl], kind = this.me.weapon;
    if (!kind || kind === "fists") return this.notice("Prends une arme en main pour l'inspecter.", "#9fb0c8");
    this.inspectReady = now + 900; this.inspecting = true; this.inspectT = 0; document.body.classList.add("inspecting"); this.me.inspect?.(); audio.play("cloth"); audio.play("equip", { vol: 0.5 });
    const el = this.dom.inspect ||= document.getElementById("inspectCard");
    if (el) { el.innerHTML = weaponCard(kind, it?.r || 0, this.myMods?.(kind) || [], {skills:this.skx}) + `<div class="ic-hint">${keyLabel(settings.binds.inspect)} : inspecter · bouger ou viser : arrêter</div>`; el.classList.remove("hidden", "out"); }
    this.room.send("inspect");
  }
  stopInspect() { if (!this.inspecting) return; this.inspecting = false; document.body.classList.remove("inspecting"); if (this.me.inspectT >= 0) this.me.inspectT = -1; this.dom.inspect?.classList.add("out"); clearTimeout(this.inspHide); this.inspHide = setTimeout(() => this.dom.inspect?.classList.add("hidden"), 250); }
  /** Coup de pied : repousse et étourdit ce qui est juste devant (le serveur choisit la cible). */
  kickAction() {
    const now = performance.now(); if (now < (this.kickReady || 0) || !this.canAct?.() || this.prone) return;
    this.kickReady = now + 1050; this.me.kick?.(); this.faceAim?.(0.4); audio.play("swing", { w: "bat", vol: 0.8 }); this.addTrauma(0.05);
    this.sendState?.(true); this.room.send("kick");
  }
  isDown(action) { return this.keysEnabled && this.keys.has(settings.binds[action]); }
  press(c) {
    this.keys.add(c);
    if (this.driving) { if (this.bound("interact", c)) this.room.send("fkExit"); return; } // au volant : seul E (descendre) ; les autres touches pilotent le chariot
    if (this.isSpectating?.()) { // spectateur : caméra libre et mode commentateur
      if (this.bound("freecam", c)) { this.toggleFreeCam(); return; }
      if (this.bound("caster", c)) { this.toggleCaster(); return; }
      if (this.bound("attack", c)) { this.attackPress(); return; } // clic : joueur suivant (ou quitter la caméra libre)
    }
    if (this.heist?.key(c)) return;
    if (this.cochon?.key(c)) return;
    if (this.dead) return;
    if (this.bub && !this.invOpen && ["attack", "jump", "interact", "heal", "jetpack", "skate", "prone", "crouch", "cover", "parry", "kick", "throw", "emote", "inspect"].some(a => this.bound(a, c))) { // dans une bulle : tirer ou sauter la crève, le reste attend
      if (this.bound("attack", c) || this.bound("jump", c)) this.popMyBubble(); return;
    }
    if (this.bound("inventory", c)) { this.toggleInventory(); return; }
    if (this.horde?.benchOpen && this.bound("interact", c)) { this.horde.closeBench(); return; }
    if (this.invOpen) return;
    if (this.shops?.key(c)) return;
    if(this.horde?.city?.key(c))return;
    if (this.street.key(c)) return;
    if (this.bound("detonate", c)) this.horde?.detonate();
    if (this.bound("emote", c)) this.openWheel();
    if (this.bound("scoreboard", c)) { this.renderScore(); this.dom.score.classList.remove("hidden"); }
    if (this.bound("attack", c) && !this.wheel.open) this.attackPress();
    for (let i = 0; i < 5; i++) if (this.bound("slot" + (i + 1), c)) this.selectSlot(i);
    if (this.bound("reload", c)) this.startReload();
    if (this.bound("interact", c)) {
      const l = this.ladderCandidate();
      if (l && !this.nearLift && !this.pickTarget && !this.nearDoor && !this.nearPanel) { this.grabLadder(l); return; }
      this.interact();
    }
    if (this.bound("heal", c)) this.quickHeal();
    if (this.horde && c === "KeyP" && !this.horde.benchOpen) this.room.send("dch:trap");
    if (this.bound("jetpack", c)) this.useJetpack();
    if (this.bound("skate", c) && !this.driving) this.setSkating(!this.skating);
    if (this.bound("worldMap", c)) this.toggleMap();
    if (this.bound("prone", c)) this.toggleProne();
    if (this.bound("parry", c) && this.cfx?.tryParry()) { /* invite réflexe : la touche sert à parer */ }
    else if (this.bound("cover", c)) this.toggleCover();
    if (this.bound("kick", c)) this.kickAction();
    if (this.bound("inspect", c)) this.inspectWeapon();
    else if (this.inspecting && (this.bound("attack", c) || this.bound("aim", c) || this.bound("reload", c) || this.bound("sprint", c) || /^slot\d/.test(Object.keys(settings.binds).find(a => settings.binds[a] === c) || ""))) this.stopInspect();
    if (this.bound("drop", c)) this.dropActive();
    if (this.bound("throw", c)) this.throwItem();
    if (this.bound("zoom", c) && this.aiming && this.st.extraZoom) { this.extraZoom = !this.extraZoom; audio.play("click", { vol: 0.5 }); }
    if (this.bound("sprint", c) && settings.sprintMode === "toggle") this.sprintOn = !this.sprintOn;
    if (this.bound("crouch", c) && this.downT <= 0 && this.stunT <= 0) {
      if (this.slide) { this.cancelSlide(); return; }
      if (this.anim === "sprint" && this.onGround && this.slideCd <= 0) { this.startSlide(); this.sprintOn = false; }
      else { if (settings.crouchMode === "toggle") this.crouchOn = !this.crouchOn; audio.play("crouch", { vol: 0.7 }); }
    }
    if (this.prone && (this.bound("jump", c) || this.bound("crouch", c))) { this.toggleProne(); return; }
    if (this.bound("jump", c) && !this.mantle && !this.climb && !this.wheel.open && this.downT <= 0 && this.stunT <= 0) {
      if (this.rotations.release(true)) return;
      // au sol : on saute toujours. En l'air, contre un rebord : 2e appui = escalade
      if (this.onLadder) { this.leaveLadder(true); }
      else if (this.onGround && this.ledge?.vault) this.startClimb(this.ledge);
      else if (this.onGround) { this.slide = null; this.crouching = false; this.crouchOn = false; this.jump(); }
      else if (this.ledge) this.startClimb(this.ledge);
    }
  }
  release(c) {
    this.keys.delete(c); this.heist?.up(c); this.cochon?.up(c);
    if (this.bound("attack", c)) this.attackRelease();
    if (this.bound("aim", c)) this.extraZoom = false;
    if (this.bound("scoreboard", c)) this.dom.score.classList.add("hidden");
    if (this.bound("emote", c)) this.closeWheel(true);
  }
  /** keys : clavier actif (fenêtre au premier plan, pas de menu) ; look : souris capturée. */
  setInput(keys, look) {
    if (look && !this.lookEnabled) { this.lookAt = performance.now(); this.mouse.dx = this.mouse.dy = 0; }
    // souris libérée bouton enfoncé : son relâchement peut se perdre hors de la fenêtre
    if (!look && this.lookEnabled) { for (const c of this.keys) if (c.startsWith("Mouse")) this.keys.delete(c); this.cancelCharge(); this.extraZoom = false; }
    this.keysEnabled = keys; this.lookEnabled = look;
    if (!keys) this.dropInput();
  }
  /** Tout relâcher (Alt+Tab, menu, tchat, établi) : aucune touche ne reste enfoncée, aucun tir ne part au retour. */
  dropInput() {
    this.keys.clear(); this.sprintOn = false; this.extraZoom = false; this.mouse.dx = this.mouse.dy = 0;
    this.cancelCharge(); this.stopFlame(); this.closeWheel(false); this.dom.score.classList.add("hidden");
  }

  // ---------------- Roue d'emotes ----------------
  buildWheel() {
    const wheel = this.dom.wheel.querySelector(".wheel");
    wheel.querySelectorAll(".wheel-slot").forEach(e => e.remove());
    // emotes de base + celles débloquées par les quêtes ; au-delà de 8 : deux anneaux
    const u = net.me?.unlocked?.emotes || [], set = net.me?.emoteSet;
    const list = this.wheelList = set?.some(Boolean) ? Array.from({ length: 8 }, (_, i) => EMOTES.find(e => e.id === set[i]) || null) : EMOTES.filter(e => !e.quest || u.includes(e.id)), two = list.length > 8;
    wheel.classList.toggle("big", two);
    list.forEach((em, i) => {
      const ring = two && i >= 8 ? 1 : 0, n = ring ? list.length - 8 : Math.min(8, list.length), k = ring ? i - 8 : i;
      const a = (k / n) * Math.PI * 2 - Math.PI / 2 + (ring ? Math.PI / n : 0), rad = two ? (ring ? 41 : 23) : 34, el = document.createElement("div");
      el.className = "wheel-slot"; el.style.left = `${50 + Math.cos(a) * rad}%`; el.style.top = `${50 + Math.sin(a) * rad}%`;
      el.innerHTML = em ? `<div class="ico">${em.icon}</div><div class="lbl">${em.label}</div>` : ""; if (!em) el.classList.add("empty");
      wheel.appendChild(el);
    });
    this.wheelSlots = [...wheel.querySelectorAll(".wheel-slot")];
  }
  openWheel() { if (this.wheel.open) return; this.wheel = { open: true, x: 0, y: 0, sel: -1 }; this.dom.wheel.classList.remove("hidden"); audio.play("open", { vol: 0.5 }); this.paintWheel(); }
  closeWheel(play) {
    if (!this.wheel.open) return;
    const sel = this.wheel.sel; this.wheel.open = false; this.dom.wheel.classList.add("hidden");
    if (play && sel >= 0 && !this.dead && this.wheelList[sel]) this.startEmote(this.wheelList[sel].id);
  }
  updateWheel() {
    const w = this.wheel, list = this.wheelList, two = list.length > 8; w.x += this.mouse.dx; w.y += this.mouse.dy;
    const max = two ? 150 : 120, len = Math.hypot(w.x, w.y); if (len > max) { w.x *= max / len; w.y *= max / len; }
    let sel = -1;
    if (len > 30) {
      let a = Math.atan2(w.y, w.x) + Math.PI / 2; a = (a + Math.PI * 2) % (Math.PI * 2);
      if (!two) sel = Math.round(a / (Math.PI * 2 / list.length)) % list.length;
      else if (len < 95) sel = Math.round(a / (Math.PI / 4)) % 8;                 // anneau intérieur
      else { const n = list.length - 8; sel = 8 + ((Math.round((a - Math.PI / n) / (Math.PI * 2 / n)) % n) + n) % n; } // anneau extérieur
    }
    if (sel !== w.sel) { w.sel = sel; if (sel >= 0) audio.play("wheel"); this.paintWheel(); }
  }
  paintWheel() {
    this.wheelSlots.forEach((el, i) => el.classList.toggle("sel", i === this.wheel.sel));
    this.dom.wheelCenter.textContent = this.wheel.sel >= 0 ? this.wheelList[this.wheel.sel].label.toUpperCase() : "EMOTES";
  }
  /** Emotes à grand décor : trouve une direction où le décor tient, d'abord face à la caméra, puis en biais, puis en reculant un peu. Renvoie faux si rien n'est libre. */
  turnToRoom(x0, x1, z0, z1) {
    const { x, y, z } = this.pos, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), near = this.colliders(x, z, 4).filter(c => c && !c.disabled && c.max.y > y + 0.35 && c.min.y < y + 1.95);
    for (const back of [0, 0.5, 0.9, 1.3]) for (const k of [0, 1, -1]) {
      const ox = x - sy * back, oz = z - cy * back, a = this.yaw + k * Math.PI / 4, s = Math.sin(a), c = Math.cos(a); let free = true;
      for (let i = 0; i <= 8 && free; i++) for (let j = 0; j <= 6 && free; j++) {
        const u = x0 + (x1 - x0) * i / 8, v = z0 + (z1 - z0) * j / 6, px = ox + u * c + v * s, pz = oz - u * s + v * c;
        free = !near.some(b => px > b.min.x && px < b.max.x && pz > b.min.z && pz < b.max.z);
      }
      if (free) free = [[0, 0], [0, z1 * 0.7], [x0 * 0.6, 0], [x1 * 0.6, 0]].every(([u, v]) => Math.abs(this.groundAt({ x: ox + u * c + v * s, y, z: oz - u * s + v * c }).y - y) < 0.35);
      if (!free) continue;
      this.pos.x = ox; this.pos.z = oz; this.facing = this.me.root.rotation.y = a; return true;
    }
    return false;
  }
  startEmote(id) {
    if (!this.onGround || this.climb || this.mantle) return;
    if (EMOTE_ROOM[id] && !this.turnToRoom(...EMOTE_ROOM[id])) { audio.play("error"); this.notice("Pas assez de place ici : éloigne-toi des murs", "#ffd34a"); return; }
    this.crouching = false;
    this.me.playEmote(id); this.anim = "emote"; this.sendState(true); this.room.send("emote", id); audio.play("emote");
    this.danceStop?.(); this.danceStop = EMOTES.find(e => e.id === id)?.music ? audio.dance(id, { overlay: this.me.overlay }) : null;
  }

  // ---------------- Actions ----------------
  /** Chariot élévateur : on prend le volant (le serveur nous a donné la place). */
  startDriving() {
    this.driving = true; this.aiming = false; this.setSkating(false); this.cancelHeal?.(); this.keys.delete(settings.binds.attack);
    if (!this.fkTipShown) { this.fkTipShown = true; const k = a => keyLabel(settings.binds[a]); this.notice(`🚜 ${k("forward")}/${k("back")} avancer, ${k("left")}/${k("right")} tourner, ${k("jump")}/${k("crouch")} fourches, ${k("interact")} descendre`, "#ffd34a"); }
    audio.play("fkStart");
  }
  /** On descend du chariot : à côté de la place du conducteur (côté libre). */
  stopDriving() {
    this.driving = false; this.anim = "idle"; this.me.setState("idle");
    const P = this.fkLast; if (P) { const side = [Math.cos(P.ry), -Math.sin(P.ry)], back = [-Math.sin(P.ry), -Math.cos(P.ry)];
      for (const [dx, dz] of [[side[0] * 1.6, side[1] * 1.6], [-side[0] * 1.6, -side[1] * 1.6], [back[0] * 2.4, back[1] * 2.4]]) { const x = P.x + dx, z = P.z + dz; if (!this.colliders(x, z, 1).some(c => !c.disabled && x > c.min.x - 0.4 && x < c.max.x + 0.4 && z > c.min.z - 0.4 && z < c.max.z + 0.4 && c.max.y > 0.2 && c.min.y < 1.8)) { this.pos.set(x, 0.02, z); break; } } }
    this.vel.set(0, 0, 0); this.sendState(true);
  }
  /** Skate : monter (au sol, debout) ou descendre. */
  setSkating(on) {
    on = !!on && !this.dead && this.onGround && !this.prone && !this.onLadder && !this.climb && !this.mantle && !this.cover && !this.dash;
    if (on === !!this.skating) return;
    this.skating = on; this.me.setSkate(on); this.room.send("skate", on ? 1 : 0); audio.play(on ? "skatePop" : "skateOff");
    if (on && !this.skateTipShown) { this.skateTipShown = true; this.notice(`🛹 Skate : sautez pour une figure (petit élan à la réception) · ${keyLabel(settings.binds.skate)} pour descendre`, "#9fd0ff"); }
  }
  jump() { if (this.skating) { this.skTrick = true; this.me.skateTrick(); audio.play("skatePop"); }
    this.vel.y = JUMP_V * this.skx.jump * (performance.now() < (this.jumpUntil || 0) ? this.jumpK || 1 : 1); this.onGround = false; audio.play("jump", { mat: this.groundMat }); this.me.setState("jump"); this.dip -= 0.04; }
  // ---------------- Soins : bandage (2 s) / kit (8 s), immobile, possible accroupi ----------------
  startHeal(kind) {
    if (this.heal || this.dead || this.bub || this.climb || this.mantle || this.slide || this.stunT > 0) return;
    if (!this.onGround && !S.def(kind)?.heal?.mobile) return; // la gnôle (soin mobile) se boit même en l'air
    if (!this.inv.some(it => it.k === kind && it.n > 0)) { audio.play("error"); return; }
    const H = S.def(kind).heal;
    if (!S.healUseful(H, this.hp, this.sh || 0, this.ar || 0, this.mhp)) { audio.play("back"); this.notice(H.armor ? "Gilet déjà neuf" : H.shield && !H.amount && !H.mixed ? "Bouclier déjà plein" : "Vie déjà pleine"); return; }
    if (!H.mobile && Math.hypot(this.vel.x, this.vel.z) > 0.6) return;
    this.heal = { kind, start: performance.now(), mobile: !!H.mobile, quick: !!H.quick, T: H.time * (H.quick ? 1 : this.skx.healSpeed) }; this.room.send("heal:start", kind);
    audio.play(healSound(kind));
    this.me.cancelEmote(); this.me.setHealing(kind, this.heal.T); if (!H.quick) this.cancelReload();
    if (H.quick) return; // adrénaline : un coup de seringue, sans barre de progression
    this.dom.healLabel.textContent = HEALS[kind]?.label || H.label || S.def(kind).name; this.dom.healBar.classList.remove("hidden"); this.dom.healFill.style.width = "0%"; this.healVu = 0;
  }
  /** Barre de soin (en %) : écrite quand son bord avance d'un point d'écran. */
  paintHeal(pct) {
    if (!page.ouverte) return;
    const v = auPoint(this.dom.healFill, pct);
    if (v !== this.healVu) { this.healVu = v; this.dom.healFill.style.width = v + "%"; }
  }
  cancelHeal(fromServer) {
    if (!this.heal) return;
    this.heal = null; if (!fromServer) this.room.send("heal:cancel"); this.me.setHealing("", 0, false); this.dom.healBar.classList.add("hidden");
  }

  // ---------------- Glissade ----------------
  /** Annule la glissade : on se relève en gardant un peu d'élan ; le tir reste bloqué 0,35 s (pas d'abus glisser-tirer). */
  cancelSlide() {
    if (!this.slide) return; this.slide = null; this.slideExit = 0.4 * this.skx.exitTime; this.slideHold = true; this.crouchOn = false;
    this.nextShot = Math.max(this.nextShot || 0, performance.now() + 350); this.meleeReady = Math.max(this.meleeReady || 0, performance.now() + 350); audio.play("crouch", { vol: 0.6 });
  }
  startSlide() {
    const dir = new THREE.Vector3(this.vel.x, 0, this.vel.z); if (dir.lengthSq() < 1) return; dir.normalize();
    this.slide = { t: 0, dir }; this.slideCd = SLIDE.cooldown * this.skx.slideCd; this.crouching = true; this.cancelHeal();
    this.vel.x = dir.x * SLIDE.speed * this.skx.slide; this.vel.z = dir.z * SLIDE.speed * this.skx.slide;
    audio.play("slide", { mat: this.groundMat }); this.addTrauma(0.15); this.dip -= 0.05;
  }

  // ---------------- Escalade ----------------
  /** Boîtes de collision autour d'un point (grille spatiale : quelques dizaines au lieu de milliers). */
  colliders(x = this.pos.x, z = this.pos.z, r = 6) {
    const pool = this.qPool ||= Array.from({ length: 8 }, () => []), out = pool[this.qi = ((this.qi || 0) + 1) % 8];
    const src = this.world.query(x - r, z - r, x + r, z + r); out.length = src.length; for (let i = 0; i < src.length; i++) out[i] = src[i];
    this.rotations?.colliders(x, z, r, out);
    return out;
  }
  columnTop(b, x, z) { // sommet de la pile d'objets (ex. conteneurs empilés)
    let top = b.max.y, changed = true;
    while (changed) {
      changed = false;
      for (const o of this.colliders(x, z, 2)) {
        if (o.disabled || o.min.y > top + 0.05 || o.max.y <= top + 0.01) continue;
        if (x < o.min.x || x > o.max.x || z < o.min.z || z > o.max.z) continue;
        top = o.max.y; changed = true;
      }
    }
    return top;
  }
  supportAt(x, z, top) {
    return this.colliders(x, z, 2).some(o => !o.disabled && Math.abs(o.max.y - top) < 0.06 && x > o.min.x + 0.05 && x < o.max.x - 0.05 && z > o.min.z + 0.05 && z < o.max.z - 0.05);
  }
  blockedAt(x, y, z, h = HEIGHT) {
    const r = RADIUS * 0.9;
    return this.colliders(x, z, 2).some(o => {
      if (o.disabled || o.foam || o.min.y >= y + h || o.max.y <= y + 0.05) return false;
      const cx = clamp(x, o.min.x, o.max.x), cz = clamp(z, o.min.z, o.max.z);
      return (x - cx) ** 2 + (z - cz) ** 2 < r * r;
    });
  }
  /** Sol "par défaut" : y = 0, sauf au-dessus d'une ouverture ou sous terre (alors seulement le décor). */
  baseGround(x, y, z) { return y < -0.5 || this.world.inHole(x, z) ? -1e9 : 0; }
  groundAt(p, maxY = p.y + STEP + 0.01) {
    let y = this.baseGround(p.x, p.y, p.z), mat = this.world.groundMat;
    for (const o of this.colliders(p.x, p.z, 2)) {
      if (o.disabled || o.max.y > maxY || o.max.y <= y) continue;
      const cx = clamp(p.x, o.min.x, o.max.x), cz = clamp(p.z, o.min.z, o.max.z);
      if ((p.x - cx) ** 2 + (p.z - cz) ** 2 < (RADIUS * 0.9) ** 2) { y = o.max.y; mat = o.mat; }
    }
    return { y, mat };
  }

  /** Cherche un rebord atteignable devant le joueur (pour l'invite "Escalader"). */
  findLedge(dir) {
    const p = this.pos, feet = p.y;
    let best = null;
    for (const b of this.colliders()) {
      if (b.disabled || !b.climbable || b.max.y <= feet + STEP + 0.02 || b.min.y > feet + STEP + 0.05) continue;
      const cx = clamp(p.x, b.min.x, b.max.x), cz = clamp(p.z, b.min.z, b.max.z);
      const dx = p.x - cx, dz = p.z - cz, dist = Math.hypot(dx, dz);
      if (dist < 1e-4 || dist - RADIUS > LEDGE_REACH) continue;
      const nx = dx / dist, nz = dz / dist;
      if (-(dir.x * nx + dir.z * nz) < 0.55) continue;
      const top = this.columnTop(b, cx - nx * 0.2, cz - nz * 0.2), h = top - feet;
      if (h > CLIMB_MAX || h <= STEP) continue;            // trop haut : pas d'escalade
      let to = null, vault = false;
      const lx = cx - nx * (RADIUS + 0.3), lz = cz - nz * (RADIUS + 0.3);
      const depth = Math.abs(nx) > Math.abs(nz) ? b.max.x - b.min.x : b.max.z - b.min.z;
      const thin = depth < 1.0 && h <= VAULT_MAX && top === b.max.y;
      if (!thin && this.supportAt(lx, lz, top)) to = new THREE.Vector3(lx, top, lz);
      else if (h <= VAULT_MAX) {                            // objet fin : on l'enjambe
        const ox = cx - nx * (depth + RADIUS + 0.2), oz = cz - nz * (depth + RADIUS + 0.2);
        to = new THREE.Vector3(ox, this.groundAt({ x: ox, y: feet, z: oz }, feet + 0.5).y, oz); vault = true;
      } else continue;
      if (this.blockedAt(to.x, to.y, to.z)) continue;      // pas la place de se tenir debout en haut
      if (!best || dist < best.dist) best = { b, n: { x: nx, z: nz }, contact: { x: cx, z: cz }, top, h, to, vault, dist, mat: b.mat };
    }
    if (best) { best.cost = best.h <= VAULT_MAX ? STAMINA.vault * this.skx.vaultCost : STAMINA.climb * this.skx.climbCost; best.ok = true; }
    return best;
  }

  /** Échelle devant soi (pieds au niveau du bas de l'échelle, on avance vers elle). */
  findLadder(wish) {
    for (const L of this.world.ladders || []) {
      const dx = this.pos.x - L.x, dz = this.pos.z - L.z;
      if (Math.hypot(dx, dz) > 0.8 || this.pos.y < L.y0 - 0.3 || this.pos.y > L.y1 - 0.5) continue;
      if (wish.lengthSq() && -(wish.x * L.nx + wish.z * L.nz) < 0.3) continue;
      return L;
    }
    return null;
  }
  ladderCandidate() {
    if (this.dead || this.onLadder || this.climb || this.mantle || this.driving || this.ladderCd > 0 || this.stunT > 0) return null;
    let best = null, dist = 2.6 * 2.6;
    for (const l of this.world.ladders || []) {
      const dx = this.pos.x - l.x, dz = this.pos.z - l.z, d = dx*dx + dz*dz;
      if (d > dist || dx * l.nx + dz * l.nz < -0.1 || this.pos.y < l.y0 - 0.3 || this.pos.y > l.y1 - 0.36) continue;
      const dir = this.v2.set(l.x + l.nx * 0.42 - this.pos.x, 0, l.z + l.nz * 0.42 - this.pos.z);
      const len = dir.length();
      if (len > 0.2 && this.world.raycast(this.v1.copy(this.pos).setY(this.pos.y + 0.8), dir.normalize(), len)) continue;
      dist = d; best = l;
    }
    return best;
  }
  grabLadder(L) { this.setSkating(false); this.prone = false; this.vel.set(0,0,0); this.onLadder = L; this.crouching = false; this.slide = null; this.me.cancelEmote(); this.cancelHeal(); audio.play("grab", { mat: "metal" }); }
  leaveLadder(jumped) { const L = this.onLadder; this.onLadder = null; if (jumped && L) { this.vel.set(L.nx * 3, 2, L.nz * 3); this.onGround = false; } }
  startClimb(L) {
    this.climbSlow = this.exhausted || this.stamina < L.cost;  // sans endurance on escalade quand même, mais plus lentement
    this.drainStamina(L.cost);
    this.crouching = false; this.slide = null; this.me.cancelEmote(); this.cancelHeal();
    this.facing = Math.atan2(-L.n.x, -L.n.z); this.me.root.rotation.y = this.facing;
    audio.play("grab", { mat: L.mat });
    if (L.h <= VAULT_MAX) this.startMantle(L.to, L.vault, L.top);
    else { this.climb = { L, t: 0 }; this.vel.set(0, 0, 0); }
    this.ledge = null;
  }
  startMantle(to, vault = false, peak = 0) {
    this.mantle = { from: this.pos.clone(), to: to.clone(), t: 0, vault, peak, dur: vault ? 0.42 * this.skx.vaultTime : MANTLE_TIME * this.skx.mantleTime };
    this.climb = null; this.vel.set(0, 0, 0);
    audio.play("mantle", { mat: this.groundAt(to, to.y + 0.05).mat });
  }

  flashDamage(amount) {
    this.pulse(this.dom.vignette, { opacity: [Math.min(1, 0.5 + amount / 40), 0] }, 700);
    const pop = this.dom.dmg; pop.textContent = `-${amount}`;
    this.pulse(pop, { opacity: [1, 0], transform: ["scale(1.4)", "translateY(-40px)"] }, 900, "ease-out");
  }
  updateHpUi(reset) {
    const d = this.dom, hp = this.hp, w = Math.min(100, hp / (this.mhp || 100) * 100);
    d.hp.style.width = w + "%"; d.hpText.textContent = hp;
    if (reset || hp >= this.shownHp) { d.hpLag.style.transition = "none"; d.hpLag.style.width = w + "%"; }
    else {
      this.pulseBar(d.hp.parentElement, 400);
      this.pulse(d.hpText, [{ color: "#fff", transform: "scale(1.5)" }, { transform: "none" }], 500);
      clearTimeout(this.lagTimer);
      this.lagTimer = setTimeout(() => { d.hpLag.style.transition = "width .6s ease-in"; d.hpLag.style.width = Math.min(100, this.hp / (this.mhp || 100) * 100) + "%"; }, 450);
    }
    d.hpRow.classList.toggle("low", hp > 0 && hp <= 35);
    this.shownHp = hp;
  }
  updateArmorUi() {
    const d = this.dom, v = this.ar || 0;
    d.ar.style.width = v + "%"; d.arText.textContent = v; d.arRow.classList.toggle("hidden", v <= 0);
  }
  /** Cherche un mur ou un obstacle (voiture, caisse, muret) devant soi, assez haut pour cacher au moins la tête accroupie. */
  findCover() {
    if (!this.onGround || this.prone || this.slide || this.climb || this.mantle || this.onLadder || this.dead) return null;
    const out = {}, base = new THREE.Vector3(this.pos.x, this.pos.y, this.pos.z);
    // on cherche dans la direction du regard puis légèrement à gauche/droite (zone d'interaction large)
    let hit = null;
    for (const da of [0, 0.35, -0.35, 0.7, -0.7]) {
      const a = this.facing + da, f = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      for (const h of [1.1, 0.75]) {
        const d = this.world.raycast(base.clone().setY(this.pos.y + h), f, 1.5, out);
        if (d != null && out.n && Math.abs(out.n.y) < 0.5) { hit = { d, n: new THREE.Vector3(out.n.x, 0, out.n.z).normalize(), h, f }; break; }
      }
      if (hit) break;
    }
    if (!hit) return null;
    const n = hit.n, dir = n.clone().negate(), t = new THREE.Vector3(-n.z, 0, n.x);
    const dist = hit.d * Math.max(0.3, hit.f.dot(dir));
    const solid = (h, off) => this.world.raycast(base.clone().setY(this.pos.y + h).addScaledVector(t, off), dir, dist + 0.6) != null;
    if (!solid(0.75, 0)) return null;
    const low = !solid(1.35, 0); // obstacle bas (voiture, muret) : on s'y adosse accroupi et on se relève pour tirer
    const H = low ? 0.75 : 1.1;
    const edgeAt = side => { for (let o = 0.15; o <= 2.2; o += 0.15) if (!solid(H, side * o)) return o; return null; };
    const eR = edgeAt(1), eL = edgeAt(-1);
    if (!low && eR == null && eL == null) return null; // long mur sans angle : rien à viser
    return { n, t, low, eR, eL, edge: eR != null && (eL == null || eR <= eL) ? 1 : -1, dist, out: 0 };
  }
  updateCover(dt, moving, wish) {
    this.coverT = (this.coverT || 0) - dt;
    if (!this.cover && this.coverT <= 0) { this.coverT = 0.1; this.coverCand = this.heist ? null : this.findCover(); }
    if (!this.cover) return;
    const C = this.cover;
    if (!this.onGround || this.prone || this.dead || this.slide || this.onLadder) { this.endCover(); return; }
    if (moving && wish.dot(C.n) > 0.6 && C.out < 0.1) { this.endCover(); audio.play("cloth"); return; } // on s'éloigne du mur : on quitte la couverture
    // en longeant le mur, on choisit le côté de l'angle sans quitter la couverture
    if (moving) { const k = wish.dot(C.t); if (Math.abs(k) > 0.5) C.wantSide = Math.sign(k); }
    if (this.coverT <= 0 && C.out < 0.05) {
      this.coverT = 0.15;
      const f = this.findCoverFrom(C); if (!f) { this.endCover(); return; }
      Object.assign(C, { eR: f.eR, eL: f.eL, low: f.low, n: f.n, t: f.t });
    }
    if (C.out < 0.05) { // le côté ne change pas pendant qu'on est sorti
      if (C.wantSide && (C.wantSide > 0 ? C.eR : C.eL) != null) C.edge = C.wantSide;
      else if ((C.edge > 0 ? C.eR : C.eL) == null) C.edge = C.eR != null ? 1 : C.eL != null ? -1 : 0;
    }
    // en visée : le corps sort vraiment de la couverture (déplacement réel jusqu'après l'angle, puis retour au même endroit)
    const aimOut = this.aiming && !C.low && C.edge, want = aimOut ? 1 : 0;
    if (want && C.out < 0.02) C.e0 = (C.edge > 0 ? C.eR : C.eL) ?? 0;
    C.out += (want - C.out) * Math.min(1, dt * 11); if (!want && C.out < 0.01) C.out = 0;
    if (C.edge) { const target = C.out * ((C.e0 ?? 0) + 0.42), d = target - (C.applied || 0); if (Math.abs(d) > 1e-5) this.pos.addScaledVector(C.t, C.edge * d); C.applied = target; }
    const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw); C.side = Math.sign(C.t.x * C.edge * rx + C.t.z * C.edge * rz) || 1; // pencher du côté de l'angle
  }
  findCoverFrom(C) { const f = this.facing; this.facing = Math.atan2(-C.n.x, -C.n.z); const r = this.findCover(); this.facing = f; return r; }
  endCover() {
    this.cover = null;
  }
  toggleCover() {
    if (this.cover) { this.endCover(); audio.play("cloth"); return; }
    const c = this.findCover() || this.coverCand; if (!c) return;
    this.cover = c; this.sprintOn = false; audio.play("grab", { mat: "concrete" }); audio.play("cloth");
    this.pos.addScaledVector(c.n.clone().negate(), Math.max(0, c.dist - 0.42)); // dos collé au mur
  }
  /** Se coucher / se relever (impossible de se relever sous un obstacle bas). */
  toggleProne() {
    if (this.dead || this.mantle || this.climb || this.onLadder) return;
    if (this.prone) { if (this.blockedAt(this.pos.x, this.pos.y + 0.7, this.pos.z, HEIGHT - 0.7)) { audio.play("error"); return; } this.prone = false; audio.play("crouch", { vol: 0.8 }); return; }
    if (!this.onGround) return; this.slide = null; this.crouching = false; this.crouchOn = false; this.prone = true; this.cancelHeal(); audio.play("crouch"); audio.play("land", { mat: this.groundMat, k: 0.3 });
  }
  // ---------------- Carte du monde : dessin vu de dessus, ombré façon "semi-3D" (pas de rendu 3D) ----------------
  toggleMap() {
    const el = document.getElementById("worldMap"), open = el.classList.contains("hidden");
    el.classList.toggle("hidden", !open); audio.play(open ? "open" : "close", { vol: 0.5 });
    document.getElementById("wmKey").textContent = keyLabel(settings.binds.worldMap);
    if (open) { this.drawMapBase(); this.drawMapLive(); clearInterval(this.mapTimer); this.mapTimer = setInterval(() => { if (el.classList.contains("hidden")) clearInterval(this.mapTimer); else this.drawMapLive(); }, 100); }
  }
  drawMapBase() {
    const M = this.world.map, H = M.half + 1, S = 760, k = S / (H * 2), cv = document.createElement("canvas"); cv.width = cv.height = S; const g = cv.getContext("2d");
    const TH = M.theme || {}, ground = TH.snow ? "#e8eef4" : { grass: "#6a8a4a", dirt: "#9a8462", mud: "#7a6a52", tile: "#bab6ae", snow: "#e8eef4" }[TH.ground] || "#7c7f84";
    g.fillStyle = ground; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * S, Math.random() * S, 3, 3); } // grain
    const X = x => (x + H) * k, Z = z => (z + H) * k;
    const boxes = this.world.colliders.filter(c => !c.disabled && c.max.y - c.min.y > 0.12).sort((a, b) => a.max.y - b.max.y);
    const col = c => ({ metal: "#7a8692", wood: "#a0784a", concrete: "#a8a49c", glass: "#9ac8e0" }[c.mat] || "#9a968e");
    for (const c of boxes) { // ombre portée (vers le bas-droite, proportionnelle à la hauteur)
      const h = Math.min(12, c.max.y) * k * 0.35; g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(X(c.min.x) + h * 0.6, Z(c.min.z) + h, (c.max.x - c.min.x) * k, (c.max.z - c.min.z) * k); }
    for (const c of boxes) { // face avant (sombre) puis toit (clair), décalés selon la hauteur
      const h = Math.min(12, c.max.y) * k * 0.28, x = X(c.min.x), z = Z(c.min.z), w = (c.max.x - c.min.x) * k, d = (c.max.z - c.min.z) * k, base = col(c);
      g.fillStyle = shade(base, -0.35); g.fillRect(x, z + d - h, w, h);
      g.fillStyle = shade(base, Math.min(0.25, c.max.y * 0.02)); g.fillRect(x, z - h, w, d);
      g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1; g.strokeRect(x + 0.5, z - h + 0.5, w - 1, d - 1);
    }
    const B = this.room.state.bounds; if (B) { g.strokeStyle = "#46b6ff"; g.lineWidth = 4; g.strokeRect(X(-B), Z(-B), 2 * B * k, 2 * B * k); }
    g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = 6; g.strokeRect(0, 0, S, S);
    this.mapBase = cv; this.mapK = { H, k };
    document.getElementById("wmTitle").textContent = (M.name || M.id).toUpperCase();
    function shade(hex, a) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v + (a > 0 ? (255 - v) * a : v * a)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
  }
  drawMapLive() {
    const cv = document.getElementById("wmCanvas"), g = cv.getContext("2d"), { H, k } = this.mapK; g.drawImage(this.mapBase, 0, 0);
    const P = (x, z) => [(x + H) * k, (z + H) * k], mine = this.myTeam();
    for (const [sid, p] of this.room.state.players) { // coéquipiers seulement (en modes) ; personne d'autre en Playground
      if (sid === this.sid || p.dead || p.spec || mine < 0 || p.team !== mine) continue; const [x, z] = P(p.x, p.z); g.fillStyle = "#4fb6ff"; g.beginPath(); g.arc(x, z, 7, 0, 7); g.fill(); }
    const [x, z] = P(this.pos.x, this.pos.z), a = this.yaw; // toi : flèche orientée
    g.save(); g.translate(x, z); g.rotate(-a + Math.PI); g.fillStyle = "#ffd45a"; g.strokeStyle = "#000"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  // ---------------- Modes compétitifs ----------------
  myTeam() { return this.room.state.players.get(this.sid)?.team ?? -1; }
  isSpectating() { const st = this.room.state, me = st.players.get(this.sid); return st.mode !== "playground" && (me?.spec || (this.dead && this.deadT > 1.5 && st.mode !== "escalade")); } // escalade : on réapparaît en 2 s
  /** Joueur suivi par la caméra : celui qui t'a tué, sinon un coéquipier vivant, sinon n'importe qui ; clic pour changer. */
  spectateTarget() {
    if (!this.isSpectating()) return null;
    if (this.freeCam) { const el = this.dom.specHud, txt = `🎥 Caméra libre — ${keyLabel(settings.binds.freecam)} : suivre un joueur${this.caster ? "" : ` · ${keyLabel(settings.binds.caster)} : commentateur`}`; if (el && el._t !== txt) { el._t = txt; el.textContent = txt; } return null; }
    const live = [...this.remotes.entries()].filter(([sid]) => { const p = this.room.state.players.get(sid); return p && !p.dead && !p.spec; });
    if (!live.length) return null;
    const mine = this.myTeam(), sorted = live.sort(([a], [b]) => (a === this.killerSid ? -1 : b === this.killerSid ? 1 : 0) || ((this.room.state.players.get(a).team === mine ? 0 : 1) - (this.room.state.players.get(b).team === mine ? 0 : 1)));
    const [sid, r] = sorted[(this.specIdx || 0) % sorted.length];
    const p = this.room.state.players.get(sid), keysTip = ` · ${keyLabel(settings.binds.freecam)} : caméra libre · ${keyLabel(settings.binds.caster)} : commentateur`;
    const txt = (this.horde ? `👁 Tu regardes ${p.name} — tu reviens à la fin de la vague (clic : changer)` : MX.FFA.has(this.room.state.mode) ? `👁 Tu regardes ${p.name} — clic pour changer` : `👁 Tu regardes ${p.name} ${p.team === 0 ? "(bleus)" : "(rouges)"} — clic pour changer`) + (this.caster ? "" : keysTip);
    if (this.dom.specHud._t !== txt) { this.dom.specHud._t = txt; this.dom.specHud.textContent = txt; }
    return r;
  }
  banner(title, sub, ms, phase = "") { const el = this.dom.banner; el.dataset.phase = phase; el.innerHTML = `${title}<small>${sub || ""}</small>`; el.classList.remove("hidden"); clearTimeout(this.bannerT); this.bannerT = setTimeout(() => el.classList.add("hidden"), ms); }
  /** Escalade d'armes : arme suivante (moi), progression des autres, humiliation. */
  onGG(m) {
    const me = m.sid === this.sid, p = this.room.state.players.get(m.sid), name = p?.name || "?", W = S.def(m.kind || (this.room.state.format === "reverse" ? MX.reverse : MX.GG)[m.tier]);
    if (m.down) { if (me) { this.notice(`🍳 Humilié par ${m.by} : tu redescends à l'arme ${m.tier + 1}`, "#ff8a5a"); audio.play("back"); } else this.notice(`🍳 ${name} redescend à l'arme ${m.tier + 1}`, "#c8a08a"); return; }
    if (me) { this.banner(m.tier === MX.GG.length - 1 ? "DERNIÈRE ARME !" : `ARME ${m.tier + 1} / ${MX.GG.length}`, `${W?.name || m.kind}${m.tier === MX.GG.length - 1 ? " — une élimination à la poêle pour gagner" : ""}`, 1600, "start"); audio.play("levelup", { vol: 0.6 }); if (m.tier === MX.GG.length - 1) audio.announce("Dernière arme !"); }
    else if (m.tier >= MX.GG.length - 3) this.notice(`⚠️ ${name} est à l'arme ${m.tier + 1} / ${MX.GG.length} (${W?.name || ""})`, "#ffb84a");
  }
  /** Fin d'une partie chacun pour soi (Escalade, lave) : vainqueur, classement, retour au salon. */
  onFfaEnd(m) {
    if (m.mode === "cochon") return this.cochon?.finMatch(m);
    const me = m.sid === this.sid;
    const esc = s => String(s).replace(/[<>&"]/g, ""), dur = s => s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`, board = m.board || [], solo = m.mode === "lava" && board.length === 1;
    const title = solo ? `TU AS TENU ${dur(board[0].secs)}` : me ? (m.forfeit ? "VICTOIRE PAR FORFAIT" : "VICTOIRE !") : m.winner ? `${esc(m.winner)} GAGNE` : "TOUT LE MONDE A FONDU";
    audio.play(me || (solo && board[0]?.secs >= 120) ? "jingleWin" : "jingleLose"); if (me) { this.addTrauma(0.3); audio.announce("Victoire !"); }
    this.showEndCard({ kicker: m.mode === "escalade" ? (this.room.state.format === "dance" ? "VALSE DES ARMES" : this.room.state.format === "reverse" ? "ESCALADE INVERSÉE" : "ESCALADE D'ARMES") : "LE SOL EST DE LA LAVE", title, won: !!me && !m.forfeit, sub: m.forfeit ? "Les autres joueurs sont partis : pas de récompense." : "", order: board.map(r => r.name),
      extra: m.mode === "escalade" ? ["Arme", n => { const r = board.find(x => x.name === n); return r ? `${r.gg + 1} / ${MX.GG.length}` : "—"; }] : ["Tenu", n => { const r = board.find(x => x.name === n); return r ? (r.alive ? "survivant" : dur(r.secs)) : "—"; }], secs: 9 });
  }
  /** Écran de fin : titre, distinctions, tableau des joueurs (équipes en couleur), XP gagnée, retour au salon. */
  rematchBefore(target) {
    if(!target || this.room.state.players.get(this.sid)?.spec)return;
    this.rematchButton=document.createElement("button");
    this.rematchButton.className="btn rematch";
    this.rematchButton.onclick=()=>this.voteAgain();
    target.before(this.rematchButton);this.paintRematch();
  }
  paintRematch(){
    const m=this.ballot,btn=this.rematchButton;if(!btn)return;
    btn.textContent=(this.voted?"✓ REVANCHE":"[V] VOTER LA REVANCHE")+(m?"   "+m.n+" / "+m.total:"");
    btn.classList.toggle("primary",!!this.voted);
  }
  voteAgain(){
    if(!this.rematchButton?.isConnected)return;
    this.voted=true;this.paintRematch();this.room.send("rematch");
  }
  showEndCard({ kicker = "", title, won, sub = "", order = null, extra = null, secs = 9 }) {
    const st = this.room.state, el = this.dom.ffaEnd ||= document.body.appendChild(Object.assign(document.createElement("div"), { className: "ffa-end hidden" }));
    const teams = ["1v1", "2v2", "1v2"].includes(st.mode), meName = st.players.get(this.sid)?.name;
    const build = () => {
    let list = [...st.players.values()].filter(p => !p.spec);
    list.sort(order ? (a, b) => (order.indexOf(a.name) + 1 || 99) - (order.indexOf(b.name) + 1 || 99) : (a, b) => (teams ? a.team - b.team : 0) || b.kills - a.kills || b.dmgDealt - a.dmgDealt);
    const accOf = p => p.shots >= 5 ? Math.round(p.hits / p.shots * 100) : null;
    const best = (f, min) => { let b = null; for (const p of list) { const v = f(p); if (v != null && v >= min && (!b || v > b.v)) b = { p, v }; } return b; };
    const awards = list.length > 1 ? [["🏅", "MVP", best(p => p.kills * 100000 + p.dmgDealt, 1)], ["💥", "Puissance de feu", best(p => p.dmgDealt, 100)], ["🎯", "Œil de lynx", best(p => p.shots >= 10 ? p.hits / p.shots : null, 0.05)],
      ["🛡️", "Le mur", best(p => p.dmgTaken, 100)], ["💉", "Infirmier", best(p => p.healsUsed, 2)]].filter(a => a[2]) : [];
    const rows = list.map(p => `<tr class="${p.name === meName ? "me" : ""} ${teams ? (p.team === 0 ? "ta" : "tb") : ""}"><td>${esc(p.name)}</td>${extra ? `<td>${extra[1](p.name)}</td>` : ""}<td>${p.kills}</td><td>${p.deaths}</td><td>${p.dmgDealt}</td><td>${p.headshots}</td><td>${accOf(p) == null ? "—" : accOf(p) + " %"}</td><td>${p.bestStreak}</td></tr>`).join("");
    return { awards: awards.map(([i, n, b]) => `<div class="ec-aw"><span>${i}</span><small>${n}</small><b>${esc(b.p.name)}</b></div>`).join(""), rows };
    };
    const B = build(), pass = net.me?.pass, xp = Math.round(this.xpGained || 0);
    el.innerHTML = `<div class="end-card ${won ? "won" : "lost"}"><div class="ffa-kick">${kicker}${kicker ? " · " : ""}${esc((this.world?.map?.name || st.map || "").toUpperCase())}</div><h2>${title}</h2>${sub ? `<div class="ec-sub">${sub}</div>` : ""}
      <div class="ec-awards">${B.awards}</div>
      <table class="ec-tab"><thead><tr><th>Joueur</th>${extra ? `<th>${extra[0]}</th>` : ""}<th>Élim.</th><th>Morts</th><th>Dégâts</th><th>Têtes</th><th>Précision</th><th>Série</th></tr></thead><tbody>${B.rows}</tbody></table>
      ${xp > 0 || pass ? `<div class="ec-xp"><div><b>+${xp.toLocaleString("fr-FR")} XP</b><small>pendant cette partie</small></div>${pass && pass.need ? `<div class="ec-pass"><small>Passe de combat · niveau ${pass.lvl}</small><div class="ep-bar"><div style="width:${Math.round(pass.into / pass.need * 100)}%"></div></div></div>` : ""}</div>` : ""}
      <div class="muted ec-foot">Retour au salon dans <b class="ec-left">${secs}</b> s</div></div>`;
    el.classList.remove("hidden"); el._aw = B.awards; this.rematchBefore(el.querySelector(".ec-foot"));
    const refresh = () => { if (el.classList.contains("hidden")) return; const R = build(), aw = el.querySelector(".ec-awards"), tb = el.querySelector(".ec-tab tbody"); if (tb && tb.innerHTML !== R.rows) tb.innerHTML = R.rows; if (aw && el._aw !== R.awards) { el._aw = R.awards; aw.innerHTML = R.awards; } };
    clearTimeout(this.endRef); this.endRef = setTimeout(() => { refresh(); this.endRef = setTimeout(refresh, 700); }, 300);
    clearInterval(this.endTick); let left = secs; this.endTick = setInterval(() => { left--; const b = el.querySelector(".ec-left"); if (b) b.textContent = Math.max(0, left); if (left <= 0) clearInterval(this.endTick); }, 1000);
    clearTimeout(this.endT); this.endT = setTimeout(() => { el.classList.add("hidden"); this.onMatchEnd?.(); }, secs * 1000);
  }
  updateModeHud(dt = 1 / 60) {
    const st = this.room.state, comp = st.mode !== "playground", d = this.dom, dch = st.mode === "decharge";
    d.modeHud.classList.toggle("hidden", !comp || dch || st.mode === "heist" || !!this.cochon); if (!comp || st.mode === "heist") return;
    if (MX.FFA.has(st.mode)) { // chacun pour soi
      const me = st.players.get(this.sid); let txt;
      if (st.mode === "escalade") { let lead = null, n = 0; st.players.forEach(p => { if (p.spec) return; n++; if (!lead || p.gg > lead.gg) lead = p; }); const tie = lead && me && lead !== me && lead.gg === me.gg; txt = `${me ? me.gg + 1 : 1}|/${MX.GG.length}|${st.format === "dance" ? danceLabel(this.swapDue) : escalationLabel(st.format,me?.gg)} · ${S.def(me?.weapon || "fists")?.name || ""}${n < 2 ? " · en attente d'adversaires" : lead === me || tie ? " · TU MÈNES" : lead ? ` · meneur : ${lead.name} (${lead.gg + 1})` : ""}`; }
      else { let alive = 0; st.players.forEach(p => { if (!p.spec && !p.dead) alive++; }); txt = `🌋||${st.lava > (MX.LAVA.base?.[st.map] || 0) - 0.29 ? `LAVE ${Math.max(0, st.lava).toFixed(1).replace(".", ",")} m` : "LA LAVE VA MONTER"} · ${alive} survivant${alive > 1 ? "s" : ""}`; }
      if (d.modeHud._t !== txt) { d.modeHud._t = txt; d.modeHud.classList.add("ffa"); const [a, b, mid] = txt.split("|"); d.mhA.textContent = a; d.mhB.textContent = b; d.mhMid.textContent = mid; }
      this.deadT = this.dead ? (this.deadT || 0) + dt : 0;
      const spec = this.isSpectating(); d.specHud.classList.toggle("hidden", !spec);
      if (me?.spec) { this.me.root.visible = false; d.death.classList.add("hidden"); }
      return;
    }
    const mine = this.myTeam(), txt = `${st.scoreA}|${st.scoreB}|${st.round}|${st.phase}|${mine}`;
    if (!dch && d.modeHud._t !== txt) { d.modeHud._t = txt; d.modeHud.classList.remove("ffa"); d.mhA.textContent = st.scoreA; d.mhB.textContent = st.scoreB;
      d.mhMid.textContent = st.phase === "waiting" ? "EN ATTENTE DES JOUEURS" : `${{ "1v1": "1 VS 1", "2v2": "2 VS 2", "1v2": "1 VS 2" }[st.mode]} · MANCHE ${st.round} · ${st.toWin} POUR GAGNER${mine >= 0 ? ` · TU ES ${mine === 0 ? "BLEU" : "ROUGE"}` : " · SPECTATEUR"}`; }
    this.deadT = this.dead ? (this.deadT || 0) + dt : 0;
    const spec = this.isSpectating(); d.specHud.classList.toggle("hidden", !spec);
    const meSpec = this.room.state.players.get(this.sid)?.spec; if (meSpec) { this.me.root.visible = false; d.death.classList.add("hidden"); }
  }
  /** Limite de la zone réduite (1v1) : murs d'énergie semi-transparents. */
  ensureBarrier(B) {
    if (this.barrier) return;
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x46b6ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const [x, z, ry] of [[0, -B, 0], [0, B, 0], [-B, 0, Math.PI / 2], [B, 0, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(B * 2, 14), mat); m.position.set(x, 7, z); m.rotation.y = ry; g.add(m); }
    this.scene.add(g); this.barrier = g;
  }
  updateShieldUi(hit) {
    const d = this.dom, v = this.sh || 0;
    d.sh.style.width = v + "%"; d.shText.textContent = v; d.shRow.classList.toggle("empty", v <= 0);
    if (hit) this.pulseBar(d.sh.parentElement, 350);
  }
  // ---------------- Jetpack : touche dédiée, apparaît dans le dos, propulse fort, disparaît après 1 s ----------------
  useJetpack() {
    const now = performance.now();
    if (this.dead || this.bub || this.invOpen || this.downT > 0 || this.stunT > 0 || now < (this.jetReady || 0)) { if (now < (this.jetReady || 0)) audio.play("error"); return; }
    this.jetReady = now + JET.cd * this.skx.jetCd * 1000; this.room.send("jetpack");
    this.climb = this.mantle = null; this.slide = null; this.crouching = false; this.crouchOn = false; this.cancelHeal();
    if (this.onLadder) this.leaveLadder(false);
    const f = this.moveDirFlat ?? new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.jetDir = f.clone();
    this.vel.y = JET.up; this.vel.x = this.vel.x * 0.4 + f.x * JET.fwd; this.vel.z = this.vel.z * 0.4 + f.z * JET.fwd;
    this.onGround = false; this.airTime = 0.2; this.jetT = JET.show; this.me.showJetpack(JET.show);
    this.addTrauma(0.35); audio.play("jetpack");
  }
  updateJetHud() {
    const left = Math.max(0, ((this.jetReady || 0) - performance.now()) / 1000), d = this.dom;
    const k = left > 0 ? Math.ceil(left) : 0;
    if (k !== this.jetShown) { this.jetShown = k; d.jetTxt.textContent = k ? k + " s" : ""; d.jetCd.classList.toggle("ready", !k); d.jetKey.textContent = keyLabel(settings.binds.jetpack); }
    if (left && !page.ouverte) return;
    const h = left > 0 ? auPoint(d.jetFill, (1 - left / (JET.cd * this.skx.jetCd)) * 100, true) : 0;
    if (h !== this.jetVu) { this.jetVu = h; d.jetFill.style.height = h + "%"; }
  }
  addTrauma(t) { this.trauma = Math.min(1, this.trauma + t); }

  // ---------------- Ragdoll : 15 articulations simulées (Verlet), aucune raideur, ça rebondit ----------------
  startRagdoll(char, impulse) {
    const P = char.ragdollPoints(), h = 1 / 120;
    const dir = new THREE.Vector3(impulse.x, 0, impulse.z); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize();
    const spinAxis = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), spin = 3 + impulse.length() * 0.5;
    const prev = P.map((p) => {
      const v = impulse.clone().add(spinAxis.clone().cross(p.clone().sub(P[0])).multiplyScalar(spin)); // culbute
      v.x += (Math.random() - 0.5) * 1.5; v.z += (Math.random() - 0.5) * 1.5;
      return p.clone().addScaledVector(v, -h);
    });
    const rest = RAG_LINKS.map(([a, b]) => P[a].distanceTo(P[b]));
    char.startRagdoll();
    this.ragdolls.set(char, { P, prev, rest, acc: 0, t: 0, lastHit: -1, lastSound: -1 });
    audio.play("whoosh", this.spatial(P[0]));
  }
  stopRagdoll(char) { if (this.ragdolls.delete(char)) char.stopRagdoll(); }
  /** Pousse un ragdoll (explosion proche). */
  pushRagdoll(rag, dv) { const h = 1 / 120; for (const q of rag.prev) q.addScaledVector(dv, -h); }

  stepRagdolls(dt) {
    const h = 1 / 120, G = GRAVITY * (this.gravK ?? 1) * h * h, tmp = this.v1, n = this.v2;
    for (const [char, rag] of this.ragdolls) {
      rag.t += dt; rag.acc = Math.min(rag.acc + dt, 0.05);
      const P = rag.P, Q = rag.prev;
      // décor proche seulement (accélère beaucoup les collisions)
      const c = P[0], near = this.colliders(c.x, c.z, 5).filter(b => !b.disabled && c.x > b.min.x - 3 && c.x < b.max.x + 3 && c.z > b.min.z - 3 && c.z < b.max.z + 3 && c.y > b.min.y - 3 && c.y < b.max.y + 3);
      while (rag.acc >= h) {
        rag.acc -= h;
        for (let i = 0; i < P.length; i++) { // intégration de Verlet
          const p = P[i], q = Q[i];
          const vx = (p.x - q.x) * 0.998, vy = (p.y - q.y) * 0.998, vz = (p.z - q.z) * 0.998;
          q.copy(p); p.x += vx; p.y += vy - G; p.z += vz;
        }
        for (let it = 0, n = this.perf ? 3 : 6; it < n; it++) for (let k = 0; k < RAG_LINKS.length; k++) { // os = simples distances
          const [a, b] = RAG_LINKS[k], pa = P[a], pb = P[b];
          tmp.subVectors(pb, pa); const len = tmp.length() || 1e-6, diff = (len - rag.rest[k]) / len * 0.5;
          pa.addScaledVector(tmp, diff); pb.addScaledVector(tmp, -diff);
        }
        for (let i = 0; i < P.length; i++) { // collisions + rebonds
          const p = P[i], R = RAG_R[i];
          if (p.y - R < 0 && p.y > -1 && !this.world.inHole(p.x, p.z)) this.ragHit(char, rag, i, n.set(0, 1, 0), R, null);
          for (const b of near) {
            const px = clamp(p.x, b.min.x, b.max.x), py = clamp(p.y, b.min.y, b.max.y), pz = clamp(p.z, b.min.z, b.max.z);
            tmp.set(p.x - px, p.y - py, p.z - pz); const d = tmp.length();
            if (d >= R) continue;
            if (d > 1e-6) n.copy(tmp).divideScalar(d); else n.set(0, 1, 0);
            p.set(px, py, pz).addScaledVector(n, R);
            this.ragHit(char, rag, i, n, null, b);
          }
        }
      }
      char.applyRagdoll(P);
    }
  }
  /** Contact d'une articulation : rebond, frottement, sons et impact exagéré sur les conteneurs. */
  ragHit(char, rag, i, n, planeY, box) {
    const p = rag.P[i], q = rag.prev[i], h = 1 / 120;
    if (planeY !== null) p.y = planeY;
    const vx = p.x - q.x, vy = p.y - q.y, vz = p.z - q.z, vn = vx * n.x + vy * n.y + vz * n.z;
    if (vn >= 0) return;
    const e = 0.5, f = 0.8, tx = vx - vn * n.x, ty = vy - vn * n.y, tz = vz - vn * n.z;
    const nx = tx * f - vn * e * n.x, ny = ty * f - vn * e * n.y, nz = tz * f - vn * e * n.z;
    q.set(p.x - nx, p.y - ny, p.z - nz);
    const speed = -vn / h, mat = box?.mat || "asphalt";
    if (speed < 3 || rag.t - rag.lastSound < 0.09) return;
    rag.lastSound = rag.t;
    const s = this.spatial(p);
    if (speed > 9 && mat === "metal" && rag.t - rag.lastHit > 0.3) {
      rag.lastHit = rag.t; // "il prend cher"
      audio.play("bigImpact", { ...s, vol: Math.max(s.vol, 0.4) });
      this.fx.dust(p.clone(), 12, 0x8a8174); this.fx.sparks(p.clone().setY(p.y - 0.5), 20, 0xffd090, 8);
      if (!box?.inst) this.fx.wobble(box?.mesh, 0.1);
      const d = p.distanceTo(this.camera.position); this.addTrauma(clamp(0.9 - d / 25, 0, 0.9));
      if (char === this.me) { this.kick.roll += 0.2; this.addTrauma(0.5); }
    } else if (i <= 2 || speed > 6) audio.play("body", { ...s, mat, k: clamp(speed / 12, 0, 1) });
  }

  /** Réglages graphiques, au début et à chaque changement : tout s'applique dans la partie en cours. */
  setGraphics() {
    const tiny = ultraOn(settings), off = gfxLevel("effects") === "off";
    this.shadowRate = gfx("shadowRate"); this.perf = !gfx("anims"); this.slowAnims = tiny; // animations moins fluides : Ultra performance seulement
    this.fx.setLevel({ lite: !gfx("effects"), tiny, off }); if (this.horde) this.horde.gore.lite = this.fx.lite;
    this.field.setBare(tiny); this.pleine = true; // l'image qui suit refait tout (lumière du ciel, motifs et chapeaux des habitants)
    // papiers, canettes, feuilles qui s'envolent
    const fly = !this.world.lite && !tiny && !off;
    if (fly && !this.flying) this.flying = buildFlying(this.scene, this.world, this.world.map); else if (!fly && this.flying) { this.flying.dispose(); this.flying = null; }
    // reflet du soleil : cartes au ciel dégagé
    const flare = settings.sunFlare !== false && !settings.perfMode && !!this.scene.userData.fx?.rays;
    if (flare && !this.sunFlare) this.sunFlare = buildSunFlare(this.scene, this.world); else if (!flare && this.sunFlare) { this.sunFlare.dispose(); this.sunFlare = null; }
    this.horde?.batch.setTiny?.(tiny); // zombies de la Décharge en Apocalypse
    // animaux, gyrophares, front lointain
    if (!tiny && !this.ambient) this.ambient = buildAmbient(this.room.state.map, this.scene, this.room.state.bounds || 58, audio, this.renderer); else if (tiny && this.ambient) { this.ambient.dispose(); this.ambient = null; }
    this.deploys?.setTiny(tiny); // tourelles cousues
  }
  /** Textures des tenues à la nouvelle définition. Les habitants en réserve changent aussi : un remplaçant qui entrait plus tard avec
   *  l'ancienne taille faisait refaire la table des motifs à chaque image (9 images par seconde, jusqu'à la fin de la partie). */
  refreshSkins() {
    const reserve = [...this.npcPool?.values() || []].flat().filter(c => c.pattern);
    for (const c of [this.me, ...[...this.remotes.values()].map(r => r.char), ...[...this.npcs?.values() || []].map(o => o.char), ...reserve]) if (c.skin) c.setSkin(c.skin);
    this.habitants?.prepare(this.habitants.attendus); // tous les motifs partent maintenant : sinon 4 à 11 ms d'image figée à chaque nouveau venu
  }

  // ---------------- Boucle ----------------
  update(dt) {
    windClock();
    dt = Math.min(dt, 0.05); battement(performance.now());
    this.punchCd = Math.max(0, this.punchCd - dt);
    if (this.wheel.open) this.updateWheel();
    else if (this.lookEnabled) {
      const sens = 0.0006 + settings.sensitivity / 100 * 0.004, k = this.aiming ? (this.scoped ? (settings.scopeSensitivity ?? 45) : (settings.aimSensitivity ?? 60)) / 100 : 1; // lunette : réglage à part
      this.yaw -= this.mouse.dx * sens * k; this.pitch -= this.mouse.dy * sens * k;
      this.pitch = clamp(this.pitch, -1.25, 1.1);
    }
    this.mouse.dx = this.mouse.dy = 0;

    this.frame++;
    // Ultra performance : les habitants, la carte et ses événements avancent 480 fois par seconde au plus (l'écran en montre 350), le
    // temps est cumulé : rien ne ralentit. Le joueur, son arme, la caméra, le viseur et les amis restent calculés à chaque image, un
    // habitant tenu en otage aussi. lent : rien de tout cela dans cette image ; pas : temps écoulé depuis la dernière fois.
    // pleine : image à faire en entier (réglages qui viennent de changer, habitant qui vient d'entrer). Dans le train, le paysage défile à
    // 26 m/s tout près de la voie : il avance à chaque image, 480 pas par seconde s'y verraient.
    const pas = (this.pasFoule || 0) + dt, lent = !!this.slowAnims && !this.warmSteps && !this.npcTenu && !this.pleine && !this.world?.map?.theme?.scroll && pas < 1 / 480; this.pasFoule = lent ? pas : 0; this.foule = !lent; this.pleine = false;
    if (this.skating && this.dead) this.setSkating(false);
    this.metro?.step(dt);
    // ascenseurs : la cabine avance d'abord ; debout dessus, on est porté (pas de saccades à la montée ni de chute à la descente)
    if (this.world.lifts?.size) for (const LS of this.world.lifts.values()) {
      const dy = LS.step(dt); if (dy && !this.dead && LS.carries(this.pos)) { this.pos.y += dy; if (dy < 0) { this.onGround = true; this.vel.y = Math.min(this.vel.y, 0); } }
    }
    this.world.power?.step(dt); // zones sans courant : scintillement, obscurité
    // effets purement visuels : une erreur dans l'un d'eux le coupe (signalée une fois) sans jamais figer la partie
    if (!lent) for (const k of ["alarms", "events", "secret", "flying"]) { const o = this[k]; if (!o) continue;
      try { if (k === "flying") o.update(pas, this.pos, this.dead ? [] : (this.flyMovers ||= [{ p: this.pos, v: this.vel }])); else o.update(pas); }
      catch (e) { console.warn("effet coupé :", k, e); this[k] = null; try { o.dispose?.(); } catch {} } } // ses sons s'arrêtent avec lui
    this.followSounds();
    if (this.forks) { // chariot élévateur : le serveur dit qui conduit
      this.forks.sync(this.room.state); const mine = this.forks.mine();
      if (mine && !this.driving && !this.dead) this.startDriving(); else if (this.driving && (!mine || this.dead)) this.stopDriving();
    }
    if (this.driving) { const D = (a, b) => (this.isDown(a) ? 1 : 0) - (this.isDown(b) ? 1 : 0), seat = this.forks.drive(dt, { throttle: D("forward", "back"), steer: D("left", "right"), fork: D("jump", "crouch") });
      if (seat) { this.pos.set(seat.x, seat.y, seat.z); this.vel.set(0, 0, 0); this.onGround = true; this.anim = "crouch"; this.me.setState("crouch"); const V = this.forks.v.get(this.forks.mine()); if (V) this.fkLast = { ...V.pose }; } }
    else if (!this.dead) { this.me.hostage = !!this.street.mine(); if (!this.street.ride(dt)) this.simulate(dt); this.horde?.constrain(this.pos); }

    else this.ledge = null;
    this.street.update();
    this.forks?.update(dt);
    this.updateArsenal(dt);
    this.rotations.update(dt);
    if (this.looseDecor.live.size || this.looseDecor.pending.size) this.looseDecor.update(dt);
    socialLife(this,dt);
    if (!this.ragdolls.has(this.me)) this.me.root.position.copy(this.pos);
    if (this.driving) { const V = this.forks?.v.get(this.forks.mine()); if (V) this.me.root.rotation.y = V.pose.ry; } // assis face à l'avant du chariot
    if (this.room.state.mutator === "heads") this.me.bones?.Head?.scale.setScalar(1.75);
    // Ultra performance : squelette à 30 images/s (le temps est cumulé, rien ne ralentit ; le déplacement reste fluide)
    this.meAcc = (this.meAcc || 0) + dt;
    if (this.meAcc + dt / 2 >= (this.slowAnims ? 1 / 30 : 1 / 300) || this.ragdolls.has(this.me)) { this.me.update(this.meAcc, Math.hypot(this.vel.x, this.vel.z)); this.meAcc = 0; }
    this.updateRemotes(dt);
    if (!lent) this.updateNpcs(pas);
    this.horde?.update(dt); this.heist?.update(dt); this.cochon?.update(dt);
    this.deploys?.update(dt); this.renifleurs?.update(dt); this.peniche?.update(dt);
    this.cfx?.update(dt);
    this.shops?.update(dt);
    if (this.ambient) { const pl = this.ambPl ||= []; pl.length = 0; pl.push(this.pos); for (const r of this.remotes.values()) pl.push(r.char.root.position); this.ambient.update(dt, this.camera.position, pl); }
    this.updateRemoteWeapons(dt);
    if (this.healGlowT > 0) { this.healGlowT -= dt; const el = this.dom.healGlow ||= document.getElementById("hud")?.appendChild(Object.assign(document.createElement("div"), { className: "heal-glow" })); if (el) el.style.opacity = Math.max(0, this.healGlowT / 0.4).toFixed(2); }
    this.stepRagdolls(dt);
    this.fx.update(dt);this.detail.tick(dt);this.jetes.tick(dt);
    // la musique de danse s'arrête dès que l'emote s'arrête
    if (this.danceStop && !this.me.emoting) { this.danceStop(); this.danceStop = null; }
    for (const r of this.remotes.values()) if (r.danceStop) { if (!r.char.emoting) { r.danceStop(); r.danceStop = null; } else if ((this.frame & 3) === 0) r.danceStop.place?.(this.dancePlace(r)); } // les emotes en boucle durent : le volume suit la distance
    const tt = performance.now() / 1000;
    this.field.update(tt);
    this.updateCamera(dt);
    if (this.driving) this.forks?.camera(this.camera, this.yaw, this.pitch); // au volant : caméra derrière le chariot
    this.vueFraiche();
    this.updateHud(dt);
    if (this.boostT > 0) this.boostT -= dt;
    this.particleTimer = (this.particleTimer || 0) - dt;
    const emitParticles = this.particleTimer <= 0;
    if (emitParticles) this.jetEnvoi = (this.jetEnvoi || 0) + 1; if (emitParticles) this.particleTimer = (this.fx.lite ? 1 / 30 : 1 / 60) + Math.max(-dt / 2, this.particleTimer);
    if (this.jetT > 0) { this.jetT -= dt; if (emitParticles) this.fx.jetFlame(this.me.backWorld?.() || this.pos.clone().setY(this.pos.y + 1.2), this.room.state.players.get(this.sid)?.trail, this.jetEnvoi, true); }
    for (const r of this.remotes.values()) if (r.jetT > 0) { r.jetT -= dt; if (r.char.root.visible && emitParticles) this.fx.jetFlame(r.char.backWorld?.() || r.char.root.position.clone().setY(r.char.root.position.y + 1.2), r.state?.trail, this.jetEnvoi); }
    if (!this.mantle && this.me.mantleInfo) this.me.mantleInfo = null;
    const B = this.room.state.bounds; if (B) { this.pos.x = clamp(this.pos.x, -B + 0.4, B - 0.4); this.pos.z = clamp(this.pos.z, -B + 0.4, B - 0.4); this.ensureBarrier(B); }
    this.updateModeHud(dt); if (this.room.state.mode === "lava") updateLava.call(this,dt); this.updateAcoustics(dt); this.updateCaster(dt);
    this.updateJetHud();
    if(this.bartender){
      const b=this.bartender;
      if(b.healing && performance.now()>=this.serveUntil){b.setHealing(""); b.root.rotation.y=0;}
      if(this.pos.distanceToSquared(b.root.position)<900)b.update(dt);
    }
    if (!lent) this.world.update?.(pas, this.camera.position); // météo (pluie)
    // liquide versé dans la bouche (soi + joueurs visibles)
    if (emitParticles && this.me.pour) this.fx.pourStream(this.me.pour);
    for (const r of this.remotes.values()) if (emitParticles && r.char.pour && r.char.root.visible) this.fx.pourStream(r.char.pour);
    this.sendT += dt; if (this.sendT >= SEND_INTERVAL) this.sendState();
  }

  simulate(dt) {
    const f = (this.mvF ??= new THREE.Vector3()).set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = (this.mvR ??= new THREE.Vector3()).set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const ix = (this.isDown("right") ? 1 : 0) - (this.isDown("left") ? 1 : 0), iz = (this.isDown("forward") ? 1 : 0) - (this.isDown("back") ? 1 : 0);
    const wish = (this.mvWish ??= new THREE.Vector3()).copy(f).multiplyScalar(iz).add(r.multiplyScalar(ix)); if (wish.lengthSq() > 0) wish.normalize();
    this.moveDirFlat = wish.lengthSq() > 0 ? (this.mvFlat ??= new THREE.Vector3()).copy(wish) : null;
    const fige = !!this.heist?.still(), moving = wish.lengthSq() > 0 && !this.wheel.open && !fige;
    this.stun = Math.max(0, this.stun - dt);
    this.aiming = this.isDown("aim") && !this.climb && !this.mantle && !this.bub && this.stunT <= 0 && !this.invOpen;
    const held = this.stunT > 0 || this.downT > 0 || this.room.state.phase === "countdown" || fige; // étourdi / à terre / compte à rebours : immobile
    if (this.me.emoting && (moving || !this.onGround)) this.me.cancelEmote();
    // à couvert (adossé à un mur près d'un angle) : en visée, on se penche automatiquement vers l'angle
    this.updateCover(dt, moving, wish);
    const coverLean = this.cover && this.aiming && !this.cover.low && this.cover.edge ? this.cover.side * 0.6 : 0;
    // peek : se pencher sur le côté (pas en sprint, glissade, escalade ni en l'air)
    const leanWant = this.me.hostage ? .45 : coverLean || .45 * (Number(this.isDown("leanRight")) - Number(this.isDown("leanLeft"))), canLean = this.onGround && !this.slide && !this.climb && !this.mantle && !this.onLadder && !held;
    this.leanK = (this.leanK || 0) + ((canLean ? leanWant : 0) - (this.leanK || 0)) * Math.min(1, dt * 12);
    this.me.setPeek(this.leanK);

    if (this.bub) { // Canon à bulles : on monte d'un mètre et on flotte, en gardant le regard
      const k = Math.exp(-6 * dt), top = this.bub.y + 1.05 + Math.sin(performance.now() / 330) * 0.06;
      this.vel.x *= k; this.vel.z *= k; this.vel.y = clamp((top - this.pos.y) * 5, -3, 3.4); this.onGround = false; this.moveAndCollide(dt); this.onGround = false; this.airTime = 0.2;
      this.ledge = this.nearLadder = null; this.facing = this.yaw; const d = Math.atan2(Math.sin(this.yaw - this.me.root.rotation.y), Math.cos(this.yaw - this.me.root.rotation.y)); this.me.root.rotation.y += d * Math.min(1, dt * 8);
      this.me.setAiming(false); this.me.setAimPitch(this.pitch * 0.4); this.anim = "fall"; this.me.setState("fall"); this.regenStamina(dt); return;
    }

    // Accroupi (maintenir) : impossible de se relever sous un plafond
    this.slideCd = Math.max(0, this.slideCd - dt);
    if (this.slide) {
      this.slide.t += dt;
      const sp = Math.max(SLIDE.min, SLIDE.speed * this.skx.slide * Math.exp(-this.slide.t * SLIDE.decay));
      if (moving) this.slide.dir.lerp(wish, Math.min(1, dt * 3)).normalize(); // on peut orienter sa glissade
      this.vel.x = this.slide.dir.x * sp; this.vel.z = this.slide.dir.z * sp;
      if (this.slide.t > SLIDE.max * this.skx.slideTime || !this.onGround) {
        // fin de glissade : on se relève en gardant l'élan (sprint pendant 0,7 s), sans rester accroupi même si la touche est encore enfoncée
        this.slide = null; this.slideExit = 0.7 * this.skx.exitTime; this.slideHold = true; if (settings.crouchMode === "toggle") this.crouchOn = false;
      }
    }
    if (this.slideHold && !this.isDown("crouch")) this.slideHold = false;
    if (this.slideExit > 0) this.slideExit -= dt;
    const crouchKey = (settings.crouchMode === "toggle" ? this.crouchOn : this.isDown("crouch")) && !this.slideHold;
    const coverLow = this.cover?.low && !this.aiming; // derrière une voiture / un muret : accroupi, debout pour viser par-dessus
    const wantCrouch = (crouchKey || this.slide || coverLow) && this.onGround && !this.climb && !this.mantle && !held;
    if (wantCrouch) this.crouching = true;
    else if (this.crouching && !this.blockedAt(this.pos.x, this.pos.y + CROUCH_HEIGHT - 0.05, this.pos.z, HEIGHT - CROUCH_HEIGHT + 0.05)) this.crouching = false;

    // Se hisser / enjamber : mouvement scripté court
    if (this.mantle) {
      const m = this.mantle; m.t += dt; const k = Math.min(1, m.t / m.dur);
      if (m.vault) {
        this.pos.x = THREE.MathUtils.lerp(m.from.x, m.to.x, k); this.pos.z = THREE.MathUtils.lerp(m.from.z, m.to.z, k);
        this.pos.y = THREE.MathUtils.lerp(m.from.y, m.to.y, k) + Math.sin(k * Math.PI) * Math.max(0.2, m.peak - Math.max(m.from.y, m.to.y) + 0.2);
      } else { // on se hisse : traction difficile (petit à-coup), puis on pousse sur les bras, puis on passe une jambe
        const sm = x => x * x * (3 - 2 * x);
        const ky = k < 0.4 ? 0.42 * sm(k / 0.4) - Math.sin(k / 0.4 * Math.PI) * 0.03 : k < 0.72 ? 0.42 + 0.58 * sm((k - 0.4) / 0.32) : 1;
        const kx = k < 0.6 ? 0 : sm((k - 0.6) / 0.4);
        this.pos.set(THREE.MathUtils.lerp(m.from.x, m.to.x, kx), THREE.MathUtils.lerp(m.from.y, m.to.y, ky), THREE.MathUtils.lerp(m.from.z, m.to.z, kx));
      }
      // les mains se posent sur le rebord (le personnage s'en sert d'appui)
      const fw = this.v1.set(Math.sin(this.facing), 0, Math.cos(this.facing));
      this.me.mantleInfo = { edge: m.to.clone().addScaledVector(fw, m.vault ? -0.05 : -0.32), k, vault: m.vault };
      if (!m.grunt && k > 0.3 && !m.vault) { m.grunt = true; audio.play("effort"); }
      this.me.setState("climb"); this.anim = "climb"; this.regenStamina(dt);
      if (k >= 1) {
        this.pos.copy(m.to); this.mantle = null; this.me.mantleInfo = null; this.onGround = true; this.vel.set(0, 0, 0);
        this.groundMat = this.groundAt(this.pos).mat; audio.play("land", { mat: this.groundMat, k: 0.2 }); this.me.land(0.3);
      }
      return;
    }
    // Échelle : avancer = monter, reculer = descendre, Sauter = lâcher
    this.ladderCd = Math.max(0, (this.ladderCd || 0) - dt);
    if (!this.onLadder && this.nearLadder && iz > 0 && this.ladderCd <= 0) this.grabLadder(this.nearLadder);
    if (this.onLadder) {
      const L = this.onLadder; this.staminaIdle = 0;
      this.pos.x += ((L.x + L.nx * 0.42) - this.pos.x) * Math.min(1, dt * 12); this.pos.z += ((L.z + L.nz * 0.42) - this.pos.z) * Math.min(1, dt * 12);
      this.pos.y += iz * 3.2 * this.skx.climb * this.skx.ladder * dt; this.vel.set(0, 0, 0);
      this.facing = Math.atan2(-L.nx, -L.nz); this.me.root.rotation.y = this.facing;
      this.climbSnd -= dt * Math.abs(iz); if (this.climbSnd <= 0) { this.climbSnd = 0.28; audio.play("climb", { mat: "metal" }); }
      this.me.setState("ladder"); this.anim = "ladder"; this.me.ladderInfo = L;
      if (this.pos.y >= L.y1 - 0.35 && iz > 0) { // en haut : on se hisse sur le toit
        // on cherche un sol au sommet un peu plus loin si besoin (sinon on boucle sur l'animation d'arrivée)
        let tx, tz, top = -Infinity;
        for (const d of [0.7, 1.0, 1.4, 1.9]) { tx = L.x - L.nx * d; tz = L.z - L.nz * d; top = this.groundAt({ x: tx, y: L.y1 + 0.3, z: tz }, L.y1 + 0.4).y; if (top > L.y1 - 1.2) break; }
        if (!(top > L.y1 - 1.2)) top = L.y1;
        this.onLadder = null; this.ladderCd = 0.8; this.startMantle(new THREE.Vector3(tx, top, tz));
      } else if (this.pos.y <= L.y0 && iz < 0) this.leaveLadder(false);
      return;
    }
    // Escalade : on monte le long du mur jusqu'au rebord, puis on se hisse
    if (this.climb) {
      const L = this.climb.L; this.climb.t += dt;
      this.pos.x += ((L.contact.x + L.n.x * (RADIUS + 0.03)) - this.pos.x) * Math.min(1, dt * 12);
      this.pos.z += ((L.contact.z + L.n.z * (RADIUS + 0.03)) - this.pos.z) * Math.min(1, dt * 12);
      this.pos.y += CLIMB_SPEED * this.skx.climb * (this.climbSlow ? 0.55 : 1) * dt;
      this.climbSnd -= dt; if (this.climbSnd <= 0) { this.climbSnd = 0.18; audio.play("climb", { mat: L.mat }); }
      this.me.setState("climb"); this.anim = "climb"; this.staminaIdle = 0; this.me.climbInfo = { x: L.contact.x, z: L.contact.z, nx: L.n.x, nz: L.n.z, top: L.top };
      if (this.pos.y + 1.0 >= L.top || this.climb.t > 2) this.startMantle(L.to);
      return;
    }

    // Vitesse visée
    if (settings.sprintMode === "toggle" && (!moving || iz <= 0 || this.aiming)) this.sprintOn = false;
    const sprintKey = settings.sprintMode === "toggle" ? this.sprintOn : this.isDown("sprint");
    const canSprint = sprintKey && moving && iz > 0 && !this.prone && !this.cover && Math.abs(this.leanK || 0) < 0.3 && !this.aiming && !this.crouching && !this.exhausted && this.stamina > 0 && !this.heal && !held && !this.flaming && !this.me.hostage;
    if (this.skating && (this.prone || this.onLadder || this.climb || this.mantle || this.cover || this.dash)) this.setSkating(false); // on descend de la planche
    const skating = this.skating;
    const sprinting = canSprint && this.onGround && !skating; // en skate : pas d'endurance dépensée
    const wk = (this.st.move || 1) * (this.aiming ? this.st.adsMove || 1 : 1); // armes lourdes : un peu plus lentes
    const exitBoost = this.slideExit > 0 && moving && !this.aiming && !this.crouching;
    const X = this.skx, skMove = (this.me.hostage ? .53 : 1) * (this.room.state.mutator === "rush" ? 1.55 : 1) * X.moveSpeed * (X.berserk && this.hp <= 35 ? 1.02 : 1) * (this.aiming ? X.aimSpeed : 1);
    const target = skating ? (this.aiming ? 6.5 : sprintKey && iz > 0 ? 12.2 : 8.8) * wk * skMove // skate : rapide sur le plat (maj : pousser)
      : (this.cover ? 2.6 : this.prone ? SPEED.prone * X.crawl : this.crouching ? SPEED.crouch * X.crouchWalk : this.aiming ? SPEED.aim : canSprint || exitBoost ? SPEED.sprint : SPEED.jog) * wk * skMove * (1 - Math.abs(this.leanK || 0) * 0.4);
    const accel = this.stun > 0 || held ? ACCEL.stunned : this.onGround ? ACCEL.ground : ACCEL.air * X.airSteer;
    const healSlow = this.heal?.quick ? 1 : this.heal?.mobile ? Math.min(1, 0.55 * X.healMove) : 1, boost = (this.hp<.4*this.mhp?1+.15*(this.horde?.perks.adrenal||0):1) * (this.boostT > 0 ? this.boostK : 1) * (this.heist?.vitesse() ?? 1) * (this.cochon?.vitesse() ?? 1) * (this.dchSpeed || 1) * (this.slowK ?? 1);
    if (this.cover && moving) { if (this.cover.out > 0.3) wish.set(0, 0, 0); else { const tg = this.cover.t, k = wish.dot(tg); wish.copy(tg).multiplyScalar(k); } } // à couvert : on longe le mur
    const go = moving && (!this.heal || this.heal.mobile) && !held, tx = go ? wish.x * target * healSlow * boost : 0, tz = (go ? wish.z * target * healSlow * boost : 0) + (this.peniche && this.onGround ? this.peniche.glisse : 0);
    if (this.rotations.motion) { /* la rotation gère son propre élan */ }
    else if (this.dash) { // ruée du katana : on fonce droit devant, les murs arrêtent (collisions normales)
      const D = this.dash; D.t += dt; const k = D.t / D.dur;
      if (k >= 1) { this.dash = null; const v = Math.hypot(this.vel.x, this.vel.z), keep = Math.min(v, SPEED.jog); if (v > 0) { this.vel.x *= keep / v; this.vel.z *= keep / v; } }
      else { const sp = D.dist / D.dur; this.vel.x = D.dir.x * sp; this.vel.z = D.dir.z * sp; this.facing = Math.atan2(D.dir.x, D.dir.z); }
    } else if (!this.slide && (this.onGround || accel === ACCEL.stunned)) {
      const ga = skating && accel !== ACCEL.stunned ? (go ? 2.4 * X.skateStart : 0.45 * X.skateCoast) : accel; // skate : on prend de l'élan, puis on glisse
      this.vel.x += (tx - this.vel.x) * Math.min(1, ga * dt);
      this.vel.z += (tz - this.vel.z) * Math.min(1, ga * dt);
    } else if (!this.slide) {
      // en l'air : on garde l'élan (saut en sprint, jetpack, explosion) ; on peut accélérer ou dévier, jamais être freiné d'un coup
      const want = Math.hypot(tx, tz);
      if (want > 0.01) {
        const dx = tx / want, dz = tz / want, along = this.vel.x * dx + this.vel.z * dz, add = Math.min(Math.max(0, want - along), accel * want * dt);
        this.vel.x += dx * add; this.vel.z += dz * add;
        const sp = Math.hypot(this.vel.x, this.vel.z); if (sp > want && !(this.jetT > 0)) { const kd = Math.max(0, 1 - 0.35 * dt); this.vel.x *= kd; this.vel.z *= kd; } // au-delà de la vitesse de course : l'air freine doucement
        if (sp > want) { const k = 1 - Math.min(1, 2.2 * dt); const lx = this.vel.x - dx * along, lz = this.vel.z - dz * along; this.vel.x -= lx * (1 - k); this.vel.z -= lz * (1 - k); } // virage : on tourne l'élan vers la direction voulue
      } else { const k = Math.max(0, 1 - 0.6 * dt); this.vel.x *= k; this.vel.z *= k; } // sans touche : léger freinage de l'air
    }
    if (this.jetT > 0 && !this.onGround) { // poussée du jetpack (en plus de l'impulsion de départ)
      const f = this.moveDirFlat ?? this.jetDir;
      this.vel.y += JET.thrustUp * dt * Math.min(1, this.jetT / 0.4);
      if (f) { this.vel.x += f.x * JET.thrustFwd * X.jetTurn * dt; this.vel.z += f.z * JET.thrustFwd * X.jetTurn * dt; }
    }
    // Bandage : il faut rester immobile pendant 2 s
    if (this.heal) {
      if (!this.heal.mobile && (moving || !this.onGround || this.isDown("jump"))) this.cancelHeal();
      else {
        const t = (performance.now() - this.heal.start) / 1000, T = this.heal.T || S.def(this.heal.kind).heal.time;
        if (!this.heal.quick) this.paintHeal(Math.min(100, t / T * 100));
        if (!this.heal.quick && !this.me.sweetHeal?.[this.heal.kind] && t >= 1.9 && Math.floor(t / 1.9) !== Math.floor((t - dt) / 1.9) && t < T - 0.5) audio.play(this.heal.kind === "bandage" || this.heal.kind === "kit" ? "bandage" : "drink", { vol: 0.5 });
        if (t >= T) { this.room.send("heal:finish"); this.heal = null; this.me.setHealing("", 0, true); this.dom.healBar.classList.add("hidden"); }
      }
    }
    if (sprinting) this.drainStamina(STAMINA.sprint / this.skx.stamina * dt); else this.regenStamina(dt);

    // Physique
    const wasGround = this.onGround, fallV = this.vel.y;
    this.vel.y -= GRAVITY * this.gravK * dt;
    if (this.kind === "umbrella" && this.aiming && !this.onGround && this.vel.y < -2.3 && !(this.me.umBroken > performance.now())) this.vel.y = -2.3; // parapluie ouvert : vol plané
    this.rotations.step(dt, wish);
    this.cochon?.pas(dt);
    this.moveAndCollide(dt);
    if (!wasGround && this.onGround && !this.rotations.rebound(wish)) {
      if (this.skating && this.skTrick) { // réception de la figure : en roulant, un petit élan
        this.skTrick = false; audio.play("skateLand");
        if (this.airTime > 0.35 && Math.hypot(this.vel.x, this.vel.z) > 2) { this.boostT = 1.6 * X.skateTrick; this.boostK = 1.15; this.room.send("skatetrick"); this.damageNumber(null, "Kickflip !", false); }
      }
      const k = clamp((-fallV - 3) / 12, 0, 1);
      // atterrissage en maintenant accroupi : glissade directe, d'autant plus rapide que la chute est haute
      const crouchHeld = settings.crouchMode === "toggle" ? this.crouchOn : this.isDown("crouch");
      if (crouchHeld && fallV < -5 && !(this.downT > 0)) {
        if (Math.hypot(this.vel.x, this.vel.z) < 1) { const f = this.moveDirFlat ?? new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.vel.x = f.x * 2; this.vel.z = f.z * 2; }
        this.slideCd = 0; this.startSlide();
        if (this.slide) { const boost = SLIDE.speed + k * 5 * X.landSlide; this.vel.x = this.slide.dir.x * boost; this.vel.z = this.slide.dir.z * boost; this.slide.t = -0.15 * k; }
        audio.play("land", { mat: this.groundMat, k: k * 0.5 }); this.dip -= 0.05;
      } else if (fallV < -3) { audio.play("land", { mat: this.groundMat, k }); this.me.land(k); this.dip -= 0.05 + k * 0.25; this.addTrauma(k * 0.35); }
      this.stepDist = 0;
    }
    if (!this.onGround) this.airTime += dt; else this.airTime = 0;

    // Rebord devant ? (invite à l'écran)
    // Rebord : seulement en l'air et en avançant vers lui (on saute, puis 2e appui = escalade)
    this.ledge = null;
    if (moving && !this.crouching && this.stun <= 0 && !held && !this.onLadder) {
      const L = this.findLedge(wish);
      if (L && (!this.onGround || L.vault)) this.ledge = L; // au sol : seulement pour enjamber (fenêtres, barrières), en un appui
    }
    this.nearLadder = this.onGround && !held ? this.findLadder(wish) : null;

    // Orientation du perso
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.faceT = Math.max(0, this.faceT - dt);
    if (this.cover && !this.aiming) this.facing = Math.atan2(this.cover.n.x, this.cover.n.z); // dos au mur
    else if (this.aiming || this.punchCd > 0.2 || this.faceT > 0 || this.heal || this.me.hostage) this.facing = this.yaw;
    else if (moving && hs > 0.5 && this.stun <= 0 && !held) this.facing = Math.atan2(this.vel.x, this.vel.z);
    let d = this.facing - this.me.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    const turn = d * Math.min(1, dt * (this.aiming ? 30 : 14));
    this.me.root.rotation.y += turn;
    // dynamisme : on se penche en accélérant, on se redresse en freinant, on s'incline dans les virages et en pas chassés
    const acc = (hs - (this.prevHs ?? hs)) / Math.max(dt, 1e-3); this.prevHs = hs;
    this.accLean = (this.accLean || 0) + (clamp(acc * 0.022, -0.16, 0.2) * (this.onGround ? 1 : 0.3) - (this.accLean || 0)) * Math.min(1, dt * 7);
    const side = this.vel.x * Math.cos(this.me.root.rotation.y) - this.vel.z * Math.sin(this.me.root.rotation.y);
    this.me.setLean((sprinting ? 0.16 : hs > 3 ? 0.06 : 0) + this.accLean, clamp(-turn / Math.max(dt, 1e-3) * 0.03, -0.18, 0.18) * (hs / SPEED.sprint) + clamp(side * 0.018, -0.1, 0.1));
    this.me.setAimPitch(this.aiming || this.faceT > 0 ? this.pitch : this.pitch * 0.4);
    { let md = hs > 0.4 ? Math.atan2(this.vel.x, this.vel.z) - this.me.root.rotation.y : 0; md = Math.atan2(Math.sin(md), Math.cos(md)); this.me.setMoveDir(md); }
    this.me.setAiming((this.aiming || this.faceT > 0) && !!this.st.mag);
    this.me.umClear = true; this.me.umOpen = this.kind === "umbrella" && this.aiming && !this.crouching && !this.prone && !(this.me.umBroken > performance.now());

    // Pas
    if (this.skating && this.onGround && hs > 1) { this.rollT = (this.rollT || 0) - dt; if (this.rollT <= 0) { this.rollT = 0.2; audio.play("skateRoll", { vol: Math.min(0.55, hs / 16), mat: this.groundMat }); } } // roues
    else if (this.onGround && hs > 1) {
      this.stepDist += hs * dt;
      const stride = sprinting ? 2.4 : this.crouching ? 1.1 : this.aiming ? 1.3 : 1.9;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        if (!this.slide) audio.play("step", { mat: this.groundMat, run: sprinting || hs > 4.5, crouch: this.crouching, vol: this.aiming ? 0.6 : 1 });
      }
    }

    // État d'animation
    let anim = "idle";
    if (!this.onGround && this.airTime > 0.12) anim = this.vel.y > 0 ? "jump" : "fall";
    else if (this.me.emoting) anim = "emote";
    else if (this.slide) anim = "slide";
    else if (this.skating && this.onGround) anim = this.aiming ? "aim" : "idle"; // debout sur la planche
    else if (this.prone) anim = hs > 0.3 ? "pronemove" : "prone";
    else if (this.heal && !(this.heal.mobile && hs > 0.4)) anim = this.crouching ? "healcrouch" : "heal";
    else if (this.crouching) anim = hs > 0.4 ? "crouchwalk" : "crouch";
    else if (hs > 0.4) anim = this.aiming ? "aim" : sprinting ? "sprint" : hs < 3.5 ? "walk" : "run";
    else if (this.aiming) anim = "aim";
    this.anim = anim;
    if (anim !== "emote") this.me.setState(anim === "healcrouch" ? "crouch" : anim === "heal" ? "idle" : anim);
  }

  drainStamina(n) {
    this.stamina = Math.max(0, this.stamina - n*(1-.2*(this.horde?.perks.endure||0))); this.staminaIdle = 0;
    if (this.stamina <= 0) this.exhausted = true;
  }
  regenStamina(dt) {
    this.staminaIdle += dt;
    if (this.staminaIdle > STAMINA.delay * this.skx.stamDelay) this.stamina = Math.min(STAMINA.max, this.stamina + STAMINA.regen * this.skx.stamina * this.skx.stamRate * dt);
    if (this.exhausted && this.stamina >= STAMINA.recover * this.skx.recover) this.exhausted = false;
  }

  moveAndCollide(dt, substep = false) {
    if (!substep) {
      const stride = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.z)) * dt;
      if (stride > .49) {
        const n = Math.min(12, Math.ceil(stride / .34));
        for (let i = 0; i < n; ++i) this.moveAndCollide(dt / n, true);
        return;
      }
    }
    const p = this.pos, boxes = this.colliders(this.pos.x, this.pos.z, 3 + Math.hypot(this.vel.x, this.vel.z) * dt).slice(), height = this.prone ? 0.7 : this.crouching ? CROUCH_HEIGHT : HEIGHT;
    const prevY = p.y;
    // Horizontal (2 passes pour les coins)
    p.x += this.vel.x * dt; p.z += this.vel.z * dt;
    for (let iter = 0; iter < 2; iter++) for (const b of boxes) {
      // La mousse soutient les pieds, sans éjecter un joueur qui était en dessous à la pose.
      if (b.disabled || b.foam || b.max.y <= p.y + STEP || b.min.y >= p.y + height) continue;
      const cx = clamp(p.x, b.min.x, b.max.x), cz = clamp(p.z, b.min.z, b.max.z);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) continue;
      let nx, nz, pen;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = RADIUS - d; }
      else { // centre dans la boîte : sortie par le côté le plus proche
        const o = [[p.x - b.min.x, -1, 0], [b.max.x - p.x, 1, 0], [p.z - b.min.z, 0, -1], [b.max.z - p.z, 0, 1]].sort((a, c) => a[0] - c[0])[0];
        nx = o[1]; nz = o[2]; pen = o[0] + RADIUS;
      }
      p.x += nx * pen; p.z += nz * pen;
      const vn = this.vel.x * nx + this.vel.z * nz; if (vn < 0) { this.vel.x -= vn * nx; this.vel.z -= vn * nz; }
    }
    // Vertical
    p.y += this.vel.y * dt;
    let groundY = this.baseGround(p.x, prevY, p.z), mat = this.world.groundMat;
    for (const b of boxes) {
      if (b.disabled) continue;
      const cx = clamp(p.x, b.min.x, b.max.x), cz = clamp(p.z, b.min.z, b.max.z);
      if ((p.x - cx) ** 2 + (p.z - cz) ** 2 >= (RADIUS * 0.9) ** 2) continue;
      if (b.max.y <= prevY + STEP + 0.01 && b.max.y > groundY) { groundY = b.max.y; mat = b.mat; }
      else if (!b.foam && this.vel.y > 0 && b.min.y >= prevY + height - 0.05 && p.y + height > b.min.y) { p.y = b.min.y - height; this.vel.y = 0; }
    }
    if (p.y <= groundY || (this.onGround && this.vel.y <= 0 && p.y - groundY < STEP + 0.05)) { // descente d'escalier : on reste collé aux marches
      p.y = groundY; if (this.vel.y < 0) this.vel.y = 0; this.onGround = true; this.groundMat = mat;
    } else this.onGround = false;
  }

  /** [[sid, ts]] : pour chaque joueur, l'instant affiché chez nous. */
  viewTimes() { const out = []; for (const [sid, r] of this.remotes) if (r.viewTs != null) out.push([sid, r.viewTs]); return out.slice(0, 24); }
  // Le repli pour une cible sans horodatage ne dépend pas des autres connexions.
  viewDelay() { return INTERP_MS; }

  updateRemotes(dt) {
    if (!this.remotes.size && !this.npcs.size) return;
    const now = performance.now();
    this.projM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.projM);
    const sphere = this.sphere ??= new THREE.Sphere(new THREE.Vector3(), 1.4);
    for (const r of this.remotes.values()) {
      const root = r.char.root, ragging = this.ragdolls.has(r.char);
      if (!ragging) {
        const ry = sampleMotion(r, now, dt, this.v1);
        const gap = root.position.distanceTo(this.v1);
        // Rattrapage progressif après un trou réseau. Les réapparitions
        // remettent explicitement l'historique à zéro dès le message serveur.
        if (gap > 0.6) r.recovering = true;
        if (gap < 0.1) r.recovering = false;
        if (r.recovering) root.position.lerp(this.v1, Math.min(1, dt * 18, dt * 22 / gap));
        else root.position.copy(this.v1);
        let d = ry - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * Math.min(1, dt * 15);
      }
      const mdx = root.position.x - r.last.x, mdz = root.position.z - r.last.z, moved = Math.hypot(mdx, mdz);
      if (moved > 1e-3) { let md = Math.atan2(mdx, mdz) - root.rotation.y; r.char.setMoveDir(Math.atan2(Math.sin(md), Math.cos(md))); } else r.char.setMoveDir(0);
      r.last.copy(root.position);
      // hors de l'écran : on ne calcule pas le squelette (gros gain de FPS)
      sphere.center.set(root.position.x, root.position.y + 1, root.position.z);
      const visible = ragging || this.frustum.intersectsSphere(sphere);
      const d2 = root.position.distanceToSquared(this.camera.position);
      const still = root.visible && visible && !ragging && !moved && !r.char.emoting && !r.char.healing &&
        r.sameY === root.position.y && r.sameYaw === root.rotation.y && r.state.anim === "idle";
      r.sameY = root.position.y; r.sameYaw = root.rotation.y;
      root.reusePose = false;
      root.visible = visible; r.char.faceNear = visible && d2 < 196;
      // mode performance : les joueurs lointains sont animés une image sur deux (le temps est cumulé, rien ne ralentit)
      r.accDt = (r.accDt || 0) + dt; r.accMove = (r.accMove || 0) + moved;
      // joueurs lointains animés moins souvent (le temps est cumulé : rien ne ralentit) : 1 image sur 2 au-delà de 25 m, 1 sur 3 au-delà de 45 m
      const every = ragging ? 1 : d2 > 2025 ? 3 : d2 > 625 ? 2 : 1, far = every > 1;
      r.char.lod = d2 > 400; // à plus de 20 m : doigts figés (invisibles à cette distance)
      const scheduled = (this.frame + (r.idx ??= Math.floor(Math.random() * 15))) % every === 0;
      // Ultra performance : 30 images/s, 15 puis 10 au loin ; emotes : 12 dès qu'on s'écarte (8 m), 8 plus loin (20 m)
      const slow = this.slowAnims && !ragging ? 1 / (r.char.emoting ? d2 > 400 ? 8 : d2 > 64 ? 12 : 30 : 30 / every) : 0;
      // Les coordonnées réseau restent interpolées à chaque image. Mutualiser uniquement
      // les poses de repos au-delà de 480 Hz, jamais une action ni une transition.
      const idle = !ragging && !far && !moved && !r.char.emoting && !r.state.hostage &&
        r.state.anim === "idle" && !r.state.dead && r.wasIdle;
      r.wasIdle = !moved && r.state.anim === "idle" && !r.char.emoting;
      if (visible ? slow ? r.accDt + dt / 2 >= slow : far ? scheduled && r.accDt >= 1 / 72 : ragging || r.accDt + dt / 2 >= 1 / 240 : r.accDt >= 0.25) {
        if (this.room.state.mutator === "heads") r.char.bones?.Head?.scale.setScalar(1.75);
        r.char.hostage = !!r.state.hostage;
        r.char.update(r.accDt, r.accMove / Math.max(r.accDt, 1e-3)); r.accDt = 0; r.accMove = 0;
      } else if (still) root.reusePose = true;
      const a = r.state.anim;
      if (!r.state.dead && ["walk", "run", "sprint", "aim", "crouchwalk"].includes(a)) {
        r.stepDist += moved;
        const stride = a === "sprint" ? 2.4 : a === "crouchwalk" ? 1.1 : 1.9;
        if (r.stepDist > stride) {
          r.stepDist = 0; const s = this.spatial(root.position);
          if (s.vol > 0.02) audio.play("step", { ...s, vol: s.vol * 0.75, mat: this.groundAt(root.position).mat, run: a === "sprint" || a === "run", crouch: a === "crouchwalk" });
          if (a !== "crouchwalk" && a !== "pronemove") this.cfx?.sound(root.position, "step");
        }
      }
      // étiquette de nom
      const head = this.v2.copy(root.position); head.y += a === "crouch" || a === "crouchwalk" || a === "healcrouch" ? 1.6 : 2.05;
      const dist = head.distanceTo(this.camera.position);
      const smoked = this.fx.smokes?.length ? this.fx.hiddenBySmoke(this.camera.position, head) : false; // caché dans un fumigène : pas d'étiquette
      head.project(this.camera);
      if (r.state.anim === "ladder") { // autre joueur sur une échelle : on retrouve laquelle (mains et pieds sur ses barreaux)
        if (!r.char.ladderInfo || Math.hypot(r.char.ladderInfo.x - root.position.x, r.char.ladderInfo.z - root.position.z) > 1.2) {
          let best = null, bd = 1.5; for (const L of this.world.ladders || []) { const d = Math.hypot(L.x - root.position.x, L.z - root.position.z); if (d < bd) { bd = d; best = L; } } r.char.ladderInfo = best; }
      }
      if (r.isSpec || r.state.loading) { root.visible = false; } // spectateur ou joueur encore en chargement : invisible
      const prone = r.state.anim === "prone" || r.state.anim === "pronemove"; // couché : pseudo invisible à toute distance
      const spotted = (r.spotUntil || 0) > now && !r.state.dead && head.z < 1 && dist < 90; // repéré par un détecteur de mouvement : visible à travers les murs
      if (r.tagSpot !== spotted) { r.tagSpot = spotted; r.paintTag(); }
      const show = spotted || (this.caster && !r.isSpec && !r.state.dead && !r.state.loading && head.z < 1 && dist < 150) || (this.nearNames !== false && visible && !r.isSpec && !r.state.loading && !prone && head.z < 1 && dist < 45 && !r.state.dead && !smoked);
      r.tag.show(show);
      if (show) {
        const x = Math.round((head.x * .5 + .5) * this.viewWidth), y = Math.round((.5 - head.y * .5) * this.viewHeight);
        r.tag.place(x, y, Math.round(Math.max(0.35, 1 - dist / 45) * 10) / 10);
      }
    }
  }

  /** Passants : position lissée, animation seulement s'ils sont à l'écran (et une image sur deux au loin). */
  /** Habitant parti trop loin : son personnage attend le suivant de la même tenue (quatre en réserve par tenue). */
  rangeNpc(char, skin) {
    const l = this.npcPool?.get(skin) || []; if (!this.npcPool || l.length >= 4) return char.dispose();
    char.cancelEmote(); char.setWeapon(""); char.setState("idle"); char.root.removeFromParent(); char.root.visible = true; l.push(char); this.npcPool.set(skin, l);
  }
  /** Après la caméra : qui vient d'entrer dans le champ se voit dans CETTE image (le tri d'avant utilisait la caméra d'avant). */
  vueFraiche() {
    const s = this.sphere, cam = this.camera; if (!s || !this.remotes.size && !this.npcs.size) return; cam.updateMatrixWorld();
    this.projM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.projM);
    const entre = root => !root.visible && this.frustum.intersectsSphere((s.center.set(root.position.x, root.position.y + 1, root.position.z), s));
    for (const r of this.remotes.values()) if (!r.isSpec && !r.state.loading && entre(r.char.root)) { r.char.root.visible = true; r.char.root.reusePose = false; }
    // joueur entièrement couvert par un mur : pas dessiné à l'écran (son ombre, elle, reste dessinée)
    // (sauf sur le plan du Braquage : les toits et le haut des murs y sont coupés)
    const vue = this.vue ??= vueDirecte(this.world.colliders), coupe = this.heist?.plan.actif, tetes = this.room.state.mutator === "heads";
    for (const r of this.remotes.values()) { const c = r.char, root = c.root; root.derriere = root.visible && !coupe && !c.emoting && !c.healing && !c.ragdoll && vue.cacheSur(r, root.position, cam.position, geste(c) ? 1.7 : 1.5, tetes ? 3.4 : geste(c) ? 2.75 : 2.4, enAir.has(c.state) ? 0.4 : 0.06); }
    // Garder l'ordre de la Map, même quand une image saute le pas des habitants.
    for (const o of (this.listeNpcs ??= Array.from(this.npcs.values()))) if (o.hors && o.murs?.vu !== false && entre(o.char.root)) {
      this.foule = true; o.hors = false; o.char.root.visible = true; o.char.root.reusePose = false;
      o.char.lod = true; o.char.update(Math.min(o.acc, 0.15), o.speed || 0); o.acc = 0; o.neuve = true; o.prop?.update(0, o.act);
    }
  }
  updateNpcs(image) {
    const vue = this.vue ??= vueDirecte(this.world.colliders), cam = this.camera.position, zone = this.world.sun?.castShadow ? this.world.sun.shadow.camera.right + 3 : 0, maintenant = performance.now(); vue.oeil(cam, image);
    const sphere = this.sphere ??= new THREE.Sphere(new THREE.Vector3(), 1.4); this.npcTenu = false;
    for (const [id, o] of this.npcs) {
      // ni à l'écran ni visible derrière son mur : revu 480 fois par seconde (le contrôle des murs a un huitième de seconde d'avance)
      // (pas vaut NaN à la naissance : chacun commence à un instant différent)
      o.pas = (o.pas >= 0 ? o.pas : Math.random() / 480) + image; if (!o.char.root.visible && !o.tenu && o.pas < 1 / 480) continue;
      const dt = o.pas; o.pas = 0;
      const root = o.char.root, rag = this.ragdolls.has(o.char), held = !rag && !o.state.dead && this.street.hold(id, o, dt); // tenu par un joueur : collé à lui, sans retard
      o.tenu = held; if (held) this.npcTenu = true;
      if (!rag && !o.state.dead && !held) {
        const before = this.v1.copy(root.position);
        if (root.position.distanceToSquared(o.target) < 1e-9) root.position.copy(o.target);
        else root.position.lerp(o.target, Math.min(1, dt * 10));
        // Réécrire le même angle recalcule le quaternion. Vérifier les deux représentations
        // car une autre animation peut avoir modifié directement le quaternion entre deux pas.
        const r = root.rotation, q = root.quaternion, fixe = o.rotationFixe;
        if (!(fixe && r.y === o.ry && !Object.is(r.y, -0) && Object.is(r.y, fixe.y) && r.order === fixe.order &&
          Object.is(r.x, fixe.x) && Object.is(r.z, fixe.z) && Object.is(q.x, fixe.qx) &&
          Object.is(q.y, fixe.qy) && Object.is(q.z, fixe.qz) && Object.is(q.w, fixe.qw))) {
          let d = o.ry - r.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.y += Math.abs(d) < .00001 ? d : d * Math.min(1, dt * 8);
          if (r.y === o.ry) {
            const f = o.rotationFixe ??= {};
            f.x = r.x; f.y = r.y; f.z = r.z; f.order = r.order;
            f.qx = q.x; f.qy = q.y; f.qz = q.z; f.qw = q.w;
          }
        }
        o.speed = before.distanceTo(root.position) / Math.max(dt, 1e-3);
      }
      sphere.center.set(root.position.x, root.position.y + 1, root.position.z);
      const d2 = root.position.distanceToSquared(this.camera.position);
      const still = root.visible && !rag && !held && !o.speed && !o.act && o.lastYaw === root.rotation.y;
      o.lastYaw = root.rotation.y;
      root.reusePose = false;
      let vis = rag || this.frustum.intersectsSphere(sphere); o.hors = !vis && !held;
      // Ultra performance : les habitants sans arme ne se voient plus au-delà de 40 m (une quinzaine de pixels de haut)
      if (this.slowAnims && !rag && !held && !o.state.w && d2 > (o.loin ? 1600 : 1849)) { o.loin = true; vis = o.hors = false; } else o.loin = false;
      // caché par un mur : ni dessiné ni animé (jamais à moins de 9 m, ni là où son ombre au soleil se verrait)
      // hors du champ, contrôle trois fois par seconde : la réponse est déjà prête quand on se tourne
      if (!rag && !held && d2 > 81 && (vis || maintenant > (o.horsT || 0)) && (Math.abs(root.position.x - this.pos.x) > zone || Math.abs(root.position.z - this.pos.z) > zone || !o.speed && (o.couvert ??= vue.couvert(root.position, this.world)))) {
        if (!vis) o.horsT = maintenant + 300 + Math.random() * 60; if (!vue.voit(o, root.position, maintenant)) vis = false;
      }
      if (o.speed > 0.05) o.couvert = undefined;
      root.visible = vis; o.char.faceNear = vis && d2 < 196;
      o.acc = (o.acc || 0) + dt;
      const every = rag ? 1 : d2 > 1600 ? 3 : d2 > 400 ? 2 : 1;
      if (o.act && !held && !o.char.overlay && !o.state.dead) o.char.playEmote(o.act, o.walkAct); // les actions durent : on relance l'animation
      if (o.prop) { if (vis) o.prop.update(dt, o.act); else o.prop.cache?.(); }
      if (vis && (rag || (this.slowAnims ? o.acc + dt / 2 >= every / 30 : o.acc >= 1 / (every === 1 ? 120 : 60) && (this.frame + (o.idx ??= Math.floor(Math.random() * 3))) % every === 0))) { o.char.lod = true; o.char.update(Math.min(o.acc, 0.15), o.speed || 0); o.acc = 0; o.neuve = true; }
      else if (vis && still) root.reusePose = true;
      if (held && vis) this.street.grip(o);
    }
  }

  /** Caméra libre (spectateur) : part de la vue actuelle. */
  toggleFreeCam(on = !this.freeCam) {
    if (on) { this.freeCam = { pos: this.camera.position.clone() }; this.pitch = clamp(this.pitch, -1.25, 1.1); this.notice("🎥 Caméra libre : déplace-toi avec les touches de mouvement, Espace / Ctrl pour monter ou descendre, Maj pour aller vite", "#9fd0ff"); }
    else this.freeCam = null;
    audio.play("click"); this.paintSpecHint();
  }
  /** Mode commentateur : tableau de tous les joueurs, pseudos visibles partout, ATH personnel masqué. */
  toggleCaster(on = !this.caster) {
    this.caster = on; document.body.classList.toggle("caster", on); this.dom.caster ||= document.getElementById("casterHud");
    this.dom.caster?.classList.toggle("hidden", !on); this.casterT = 0; audio.play("click"); this.paintSpecHint();
  }
  paintSpecHint() { const el = this.dom.specHud; if (el) el._t = null; }
  updateFreeCam(dt) {
    const f = this.freeCam, cam = this.camera, k = this.keys, b = settings.binds, yaw = this.yaw, pitch = clamp(this.pitch, -1.5, 1.5), cp = Math.cos(pitch);
    const fwd = SP_D.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp), right = SP_R.set(-Math.cos(yaw), 0, Math.sin(yaw)), mv = SP_O.set(0, 0, 0);
    if (k.has(b.forward)) mv.add(fwd); if (k.has(b.back)) mv.sub(fwd); if (k.has(b.right)) mv.add(right); if (k.has(b.left)) mv.sub(right);
    if (k.has(b.jump)) mv.y += 1; if (k.has(b.crouch)) mv.y -= 1;
    if (mv.lengthSq() > 0) f.pos.addScaledVector(mv.normalize(), (k.has(b.sprint) ? 26 : 9) * dt);
    const H = (this.world.map?.half || 60) + 15; f.pos.x = clamp(f.pos.x, -H, H); f.pos.z = clamp(f.pos.z, -H, H); f.pos.y = clamp(f.pos.y, 0.4, 90);
    cam.position.copy(f.pos); cam.rotation.set(pitch, yaw + Math.PI, 0, "YXZ");
    if (Math.abs(cam.fov - settings.fov) > 0.01) { cam.fov = this.fov = settings.fov; cam.updateProjectionMatrix(); }
    const sun = this.world.sun, sx = Math.round(f.pos.x / 2) * 2, sz = Math.round(f.pos.z / 2) * 2;
    if (sx !== this.shadowX || sz !== this.shadowZ) { this.shadowX = sx; this.shadowZ = sz; sun.target.position.set(sx, 0, sz); sun.position.copy(sun.target.position).add(this.world.sunOffset); sun.shadow.staticDirty = true; this.renderer.shadowMap.needsUpdate = true; }
  }
  /** Tableau du mode commentateur : équipes (ou classement), vie, bouclier, arme, éliminations / morts. 4 fois par seconde. */
  updateCaster(dt) {
    if (!this.caster) return; if (!this.isSpectating()) { this.toggleCaster(false); return; }
    this.casterT -= dt; if (this.casterT > 0) return; this.casterT = 0.25;
    const st = this.room.state, teams = ["1v1", "2v2", "1v2"].includes(st.mode);
    const ps = [...st.players.values()].filter(p => !p.spec);
    const card = p => { const D = S.def(p.weapon), hp = Math.max(0, Math.round(p.hp / (p.mhp || 100) * 100));
      return `<div class="ch-p ${p.dead ? "dead" : ""}"><div class="ch-top"><b>${esc(p.name)}</b><span>${p.dead ? "💀" : `${p.kills} / ${p.deaths}`}</span></div><div class="ch-hp"><div style="width:${p.dead ? 0 : hp}%"></div>${p.sh > 0 ? `<i style="width:${Math.min(100, p.sh)}%"></i>` : ""}</div><small>${p.dead ? "éliminé" : esc(D?.name || "Poings")}${st.mode === "escalade" ? ` · arme ${p.gg + 1}/${MX.GG.length}` : ""}</small></div>`; };
    const html = teams ? `<div class="ch-team a"><div class="ch-score">${st.scoreA}</div>${ps.filter(p => p.team === 0).map(card).join("")}</div><div class="ch-mid">MANCHE ${st.round}<small>${st.toWin} pour gagner</small></div><div class="ch-team b"><div class="ch-score">${st.scoreB}</div>${ps.filter(p => p.team === 1).map(card).join("")}</div>`
      : `<div class="ch-list">${ps.sort((a, b) => (st.mode === "escalade" ? b.gg - a.gg : 0) || b.kills - a.kills).slice(0, 10).map(card).join("")}</div>`;
    const full = `<div class="ch-head">🎙️ MODE COMMENTATEUR <span>${keyLabel(settings.binds.freecam)} : caméra ${this.freeCam ? "qui suit un joueur" : "libre"} · clic : joueur suivant · ${keyLabel(settings.binds.caster)} : quitter</span></div><div class="ch-body">${html}</div>`;
    if (this.dom.caster && this.dom.caster._h !== full) { this.dom.caster._h = full; this.dom.caster.innerHTML = full; }
  }
  updateCamera(dt) {
    this.dtAvg = (this.dtAvg ?? dt) + (dt - (this.dtAvg ?? dt)) * 0.1;
    if (this.heist?.camera(dt)) return; // drone, garde qui donne l'alarme
    if (this.freeCam) { if (this.isSpectating()) return this.updateFreeCam(dt); this.freeCam = null; }
    const cam = this.camera, rag = this.ragdolls.get(this.me), st = this.st;
    const sprinting = this.anim === "sprint", hs = Math.hypot(this.vel.x, this.vel.z);
    // lunette (sniper, ×4, ×8) : vue subjective dans la lunette
    const scoped = this.scoped = !!(this.aiming && st.mag && (st.zoom || 1) <= 0.35 && !this.reload && !rag && !this.dead);
    const targetDist = rag ? 4.2 : scoped ? 0 : this.aiming ? 1.5 : this.crouching ? 2.8 : 3.3, shoulder = rag || scoped ? 0 : this.aiming ? 0.62 : 0.55;
    const zoom = st.arch === "melee" || st.arch === "heal" ? 0.62 : st.arch === "throw" ? 0.8 : (st.zoom || 0.6) / (this.extraZoom && st.extraZoom ? st.extraZoom : 1);
    const targetFov = this.aiming ? settings.fov * zoom : settings.fov + (this.jetT > 0 ? 14 : sprinting ? 8 : this.slide ? 12 : 0) + (this.cochon?.champ() ?? 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * (scoped ? 16 : 10));
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    if (this.me.root.visible === scoped && !this.room.state.players.get(this.sid)?.spec) this.me.root.visible = !scoped;
    const scopeState = scoped ? ((st.zoom || 1) <= .2 ? 2 : 1) : 0;
    if (this.scopeState !== scopeState) {
      this.scopeState=scopeState;
      this.dom.scope.classList.toggle("hidden", !scoped);
      this.dom.scope.classList.toggle("fine",scopeState===2);
    }


    // Pivot : la tête, ou le corps en ragdoll (à terre : au ras du sol)
    const headY = this.prone ? 0.45 : this.downT > 0 ? 0.5 : scoped ? (this.crouching ? 1.12 : 1.6) : this.slide ? 0.85 : this.crouching ? 1.08 : 1.55;
    const tgt = this.camTgt ??= new THREE.Vector3(); // vecteurs réutilisés (avant : recréés à chaque image)
    if (rag) tgt.copy(rag.P[0]).setY(rag.P[0].y + 0.5); else tgt.set(this.pos.x, this.pos.y + headY, this.pos.z);
    const sp = this.spectateTarget(); if (sp) tgt.copy(sp.char.root.position).setY(sp.char.root.position.y + 1.55); // spectateur : on suit un joueur
    const pv = this.camPivot, kxz = Math.min(1, dt * (rag ? 8 : 30));
    pv.x += (tgt.x - pv.x) * kxz; pv.z += (tgt.z - pv.z) * kxz;
    const dy = tgt.y - pv.y; pv.y += dy * Math.min(1, dt * (rag ? 8 : this.onGround && Math.abs(dy) < 0.6 ? 9 : 18)); // marches : la caméra monte et descend en douceur

    // Balancement de tête en marchant / courant
    let bobY = 0, bobX = 0, bobRoll = 0;
    if (this.onGround && hs > 1 && !rag) {
      this.bobPhase += dt * hs * 1.65;
      const amp = sprinting ? 1 : this.crouching ? 0.35 : 0.55;
      bobY = Math.abs(Math.sin(this.bobPhase)) * 0.045 * amp; bobX = Math.sin(this.bobPhase) * 0.03 * amp; bobRoll = Math.sin(this.bobPhase) * 0.012 * amp;
    }
    if (sprinting) this.trauma = Math.max(this.trauma, 0.12);
    // Ressorts : creux à l'atterrissage, recul des coups
    this.dip += (0 - this.dip) * Math.min(1, dt * 7);
    this.kick.pitch *= Math.pow(0.002, dt); this.kick.roll *= Math.pow(0.004, dt); this.kick.yaw *= Math.pow(0.003, dt);
    // balancement de l'arme en visée (snipers surtout ; plus fort à terre ou en bougeant, moins accroupi)
    let swP = 0, swY = 0;
    const swayAmp = (this.aiming ? st.sway || 0 : 0) + (this.downT > 0 ? 0.012 : 0);
    if (swayAmp) {
      this.swayT += dt;
      const amp = swayAmp * (this.crouching ? 0.55 : 1) * (hs > 0.5 ? 1.8 : 1), t = this.swayT;
      swP = amp * (Math.sin(t * 1.1) * 0.7 + Math.sin(t * 2.3 + 1) * 0.3); swY = amp * (Math.sin(t * 0.8 + 2) * 0.7 + Math.sin(t * 1.9) * 0.3);
    }
    // Secousses
    this.trauma = Math.max(0, this.trauma - dt * 1.1); this.shakeT += dt;
    const sh = this.trauma * this.trauma * (settings.cameraShake / 100) * (this.aiming ? 0.3 : 1), t = this.shakeT;
    const n = (a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.3) * 0.4;
    const shPitch = sh * 0.05 * n(37, 61), shYaw = sh * 0.05 * n(41, 53), shRoll = sh * 0.07 * n(29, 47);

    // premières images, sous l'écran de chargement : un tour complet en 8 images (tout ce qui entoure le joueur est
    // préparé par la carte graphique avant qu'il ne joue — avant : images de 90 à 110 ms en se retournant au début)
    const warm = this.warmSteps > 0 ? this.warmSteps-- * Math.PI / 4 : 0;
    if (this.inspecting) { this.inspectT += dt; const mv = Math.hypot(this.vel.x, this.vel.z) > 1.2; if (this.inspectT > 2.6 || mv || this.aiming || this.dead || this.reload) this.stopInspect(); }
    this.inspK = (this.inspK || 0) + ((this.inspecting ? 1 : 0) - (this.inspK || 0)) * Math.min(1, dt * 4);
    const pitch = clamp(this.pitch + this.kick.pitch + shPitch + swP - 0.12 * (this.inspK || 0), -1.5, 1.5), yaw = this.yaw + shYaw + this.kick.yaw + swY + warm + 1.75 * (this.inspK || 0);
    const cp = Math.cos(pitch);
    const dir = (this.camDir ??= new THREE.Vector3()).set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    const right = (this.camRight ??= new THREE.Vector3()).set(-Math.cos(yaw), 0, Math.sin(yaw));
    const origin = (this.camOrigin ??= new THREE.Vector3()).copy(pv).addScaledVector(right, shoulder + bobX + (this.leanK || 0) * 0.6); origin.y += bobY + this.dip - Math.abs(this.leanK || 0) * 0.08; // peek : la caméra suit la tête
    // Collision caméra
    let want = targetDist;
    const hit = this.world.raycast(origin, this.v3.copy(dir).negate(), targetDist + 0.3);
    if (hit != null) want = Math.max(0.3, hit - 0.3);
    this.camDist += (want - this.camDist) * Math.min(1, dt * (want < this.camDist ? 30 : 8));
    cam.position.copy(origin).addScaledVector(dir, -this.camDist);
    if (this.pos.y > -0.5 && cam.position.y < 0.2 && !this.world.inHole(cam.position.x, cam.position.z)) cam.position.y = 0.2;
    // En YXZ, la rotation locale Z laisse l'axe de visée intact. Elle est
    // appliquée après le calcul de la trajectoire et de la collision caméra.
    const pulse = this.horde?.cameraImpulse;
    const roll = pulse?.active ? pulse.sample(this.dead || rag || this.horde.benchOpen ? 0 : settings.cameraShake, this.aiming, scoped) : 0;
    cam.rotation.set(pitch, yaw + Math.PI, (this.peniche ? this.peniche.roulis : 0) + this.kick.roll + shRoll + roll + (scoped ? 0 : bobRoll) + (this.downT > 0 ? 0.35 : 0), "YXZ");

    // ombres qui suivent le joueur
    // la zone d'ombre avance par pas de 2 m (pas de scintillement) ; à haut FPS, l'ombre est recalculée une image sur deux
    const sun = this.world.sun, sx = Math.round(pv.x / 2) * 2, sz = Math.round(pv.z / 2) * 2;
    sun.target.position.set(sx, 0, sz); sun.position.copy(sun.target.position).add(this.world.sunOffset);
    const rs = this.renderer.shadowMap; rs.autoUpdate = false;
    if (!sun.castShadow) return;
    // Le niveau Haut garde la cadence adaptative historique (une image sur trois à haut FPS), plafonnée à 480 par seconde :
    // plus que l'écran n'en montre. Un déplacement ou une destruction invalide immédiatement les ombres, quel que soit le plafond.
    const moved = sx !== this.shadowX || sz !== this.shadowZ;
    this.shadowX = sx; this.shadowZ = sz;
    if (moved) sun.shadow.staticDirty = true;
    this.shadowSkip = (this.shadowSkip || 0) + 1;
    this.shadowTime = (this.shadowTime || 0) + dt;
    const rate = this.shadowRate;
    const due = rate > 0 ? this.shadowTime >= 1 / rate :
      rate < 0 || (this.shadowSkip >= (this.dtAvg < 1 / 150 ? 3 : this.dtAvg < 1 / 50 ? 2 : 1) && this.shadowTime >= 1 / 480);
    if (sun.shadow.staticDirty || due) {
      rs.needsUpdate = true; this.shadowSkip = 0;
      // le reste du temps est gardé : 480 ombres par seconde en moyenne, pas moins
      this.shadowTime = !due || rate < 0 ? 0 : this.shadowTime % (1 / (rate || 480));
    }
  }

  /** Coéquipiers (modes à équipes, Décharge) : portrait du skin, pseudo, PV, bouclier, état — dans un coin de l'écran. */
  updateMates(dt) {
    this.matesT = (this.matesT || 0) - dt; if (this.matesT > 0) return; this.matesT = 0.12;
    const el = this.dom.mates ||= document.getElementById("mates"); if (!el) return;
    const st = this.room.state, me = st.players.get(this.sid), mode = st.mode, seen = new Set(); this.mateEls ||= new Map();
    if (me && me.team >= 0 && mode !== "playground") st.players.forEach((p, sid) => {
      if (sid === this.sid || p.spec || p.team !== me.team) return;
      seen.add(sid); let c = this.mateEls.get(sid);
      if (!c) { c = document.createElement("div"); c.className = "mate"; c.innerHTML = `<div class="mate-pic"><img alt=""><b></b></div><div class="mate-info"><div class="mate-name"></div><div class="mate-hp"><div></div></div><div class="mate-sh"><div></div></div><div class="mate-st"></div></div>`; el.appendChild(c); this.mateEls.set(sid, c); }
      if (c.dataset.skin !== p.skin) { c.dataset.skin = p.skin; const im = c.querySelector("img"), skin = p.skin; im.classList.remove("ready"); this.portraitOf?.(skin)?.then?.(u => { if (u && c.dataset.skin === skin) { im.src = u; im.classList.add("ready"); } }); }
      const mhp = p.mhp || 100, hp = p.dead ? 0 : p.hp, k = Math.max(0, Math.min(1, hp / mhp)), sh = p.dead ? 0 : p.sh;
      const sig = [p.name, hp, mhp, sh, p.dead, p.down, p.loading].join("|"); if (c.dataset.sig === sig) return; c.dataset.sig = sig;
      c.querySelector(".mate-name").textContent = p.name;
      c.querySelector(".mate-hp > div").style.width = (k * 100).toFixed(0) + "%";
      c.querySelector(".mate-sh").style.display = sh ? "" : "none"; c.querySelector(".mate-sh > div").style.width = Math.min(100, sh) + "%";
      c.querySelector(".mate-st").textContent = p.loading ? "Chargement…" : p.dead ? (mode === "decharge" ? "À terre · revient après la vague" : "Éliminé") : p.down ? `À terre · ${hp} PV` : `${hp} PV${sh ? ` · ${sh} bouclier` : ""}`;
      c.querySelector(".mate-pic b").textContent = p.dead ? "💀" : "";
      c.classList.toggle("dead", !!p.dead); c.classList.toggle("low", !p.dead && k < 0.3); c.classList.toggle("down", !!p.down);
      const prev = +(c.dataset.hp ?? hp); if (hp < prev) { c.classList.add("hit"); clearTimeout(c._flash); c._flash = setTimeout(() => c.classList.remove("hit"), 350); } c.dataset.hp = hp; // flash quand il encaisse
    });
    for (const [sid, c] of this.mateEls) if (!seen.has(sid)) { c.remove(); this.mateEls.delete(sid); }
    const on = this.mateEls.size > 0; if (el.classList.contains("hidden") === on) el.classList.toggle("hidden", !on);
  }
  /** Écart du viseur : glisse vers sa nouvelle valeur en 40 ms, à vitesse constante, en repartant de l'écart affiché. C'est le mouvement de
   *  l'ancienne transition CSS ; relancée à chaque image, elle laissait des milliers d'animations mortes au navigateur (0,2 ms par image en
   *  bougeant ou en tirant). Les traits : 240 fois par seconde au plus, sur les images des jauges, et plus du tout quand l'écart ne bouge pas.
   *  direct : sans glisser (cercle du fusil à pompe, traits qui viennent d'apparaître, animations de l'interface coupées).
   *  neuve : la forme du viseur change sur cette image, l'écart part tout de suite avec elle. */
  moveCross(gap, direct, neuve) {
    const neuf = !(Math.abs(gap - this.lastGap) <= 0.3);
    if (!neuf && this.gapDu === this.gapTo && this.gapVu === this.gapDu) return;
    const now = performance.now(), k = (now - this.gapAt) / 40;
    let v = k < 1 ? this.gapFrom + (this.gapTo - this.gapFrom) * k : this.gapTo;
    if (neuf) { this.lastGap = gap; this.gapFrom = v; this.gapTo = Number(gap.toFixed(1)); this.gapAt = now; }
    if (direct) { v = this.gapTo; this.gapAt = -1e9; }
    // gapDu : l'écart à montrer, à sa cadence ; gapVu : celui qui est écrit, sur une image où les jauges le sont aussi
    if (v !== this.gapDu && (direct || !(now - this.gapEcrit < 1000 / 240))) { this.gapDu = v; this.gapEcrit = now; }
    if (this.gapDu === this.gapVu || (!page.ouverte && !neuve)) return;
    this.gapVu = this.gapDu; this.dom.cross.style.setProperty("--gap", this.gapVu.toFixed(2) + "px");
  }
  /** Barre d'endurance : glisse en 0,1 s avec la courbe « ease » de CSS, comme sa transition d'avant, mais n'écrit que si son bord avance
   *  d'un point d'écran, au lieu d'une mise en page à chaque image. En mouvement, calée au quart de pour cent. À l'arrêt, la valeur exacte. */
  moveStamina(to) {
    if (to === this.stTo && this.stVu === to) return;
    const now = performance.now(), k = (now - this.stAt) / 100, neuf = to !== this.stTo;
    let v = this.stTo;
    if (k < 1) {
      // cubic-bezier(.25, .1, .25, 1) : instant de la courbe où x vaut k, puis sa hauteur
      let t = k; for (let i = 0; i < 5; i++) t -= (((t - 0.75) * t + 0.75) * t - k) / ((3 * t - 1.5) * t + 0.75);
      v = this.stFrom + (this.stTo - this.stFrom) * ((-1.7 * t + 2.4) * t + 0.3) * t;
    }
    if (neuf) { this.stFrom = v ?? to; this.stTo = to; this.stAt = now; }
    if (settings.uiAnim === false || v === undefined) { v = to; this.stAt = -1e9; }
    if (!page.ouverte) return;
    if (v !== to) v = auPoint(this.dom.st, Math.round(v * 4) / 4);
    if (v !== this.stVu) { this.stVu = v; this.dom.st.style.width = v + "%"; }
  }
  updateHud(dt) {
    this.updateMates(dt);
    this.moveStamina(Math.round(this.stamina));
    if (this.exhausted !== this.wasExhausted) {
      this.wasExhausted = this.exhausted;
      this.dom.stWrap.classList.toggle("exhausted", this.exhausted);
    }
    const st = this.st, g = !!st.mag && st.arch !== "flame";
    const crossState=(this.aiming&&!g?1:0)|(g?2:0)|(st.pellets>1?4:0)|(this.scoped||this.invOpen?8:0);
    const neuve = crossState !== this.crossState;
    if (neuve) {
      this.crossState=crossState;
      const cl=this.dom.cross.classList;
      cl.toggle("aim",!!(crossState&1));cl.toggle("gun",g);
      cl.toggle("shotgun",!!(crossState&4));cl.toggle("off",!!(crossState&8));
    }
    // Viseur = dispersion réelle des balles (s'écarte en courant, en sautant, en tirant…)


    const traits = (crossState & 14) === 2; // les quatre traits sont affichés (ni cercle du fusil à pompe, ni lunette)
    if (g && !(crossState&8)) {
      const spread = this.currentSpread(), fovR = THREE.MathUtils.degToRad(this.camera.fov) / 2;
      const gap = Math.max(3, Math.tan(spread) / Math.tan(fovR) * innerHeight / 2);
      this.moveCross(gap, !traits || !this.traitsVus || settings.uiAnim === false, neuve);
    }
    this.traitsVus = traits;
    // Porte à portée de main (devant soi)
    this.nearDoor = null;
    if (this.world.doors?.size && !this.dead) { let bd = 2.3; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      for (const D of this.world.doors.values()) { const dx = D.d.x - this.pos.x, dz = D.d.z - this.pos.z, l = Math.hypot(dx, dz); if (l < bd && Math.abs(this.pos.y - (D.d.y || 0)) < 1.6 && (l < 0.9 || (dx * fx + dz * fz) / l > 0.35)) { bd = l; this.nearDoor = D; } } }
    // Ascenseur à portée (dans la cabine, ou devant une porte palière)
    this.nearLift = null; let liftHtml = null;
    if (this.world.lifts?.size && !this.dead) for (const LS of this.world.lifts.values()) if (LS.near(this.pos)) { this.nearLift = LS; break; }
    if (this.nearLift) {
      const LS = this.nearLift, S = LS.L.stops, inside = LS.inside(this.pos);
      if (LS.ph !== "open") liftHtml = "Ascenseur en route…";
      else if (inside) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> ${S.length === 2 ? (LS.at === 0 ? "Monter" : "Descendre") : LS.at === 0 ? "Monter tout en haut" : "Descendre au rez-de-chaussée"}`;
      else if (LS.at !== LS.stopNear(this.pos.y)) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> Appeler l'ascenseur`;
    }
    // Tableau électrique à portée (interrupteur)
    this.nearPanel = !this.dead && !liftHtml ? this.world.power?.near(this.pos, this.yaw) || null : null;
    if (this.nearPanel) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> ${this.nearPanel.on ? "Couper le courant" : "Rétablir le courant"} · ${this.nearPanel.P.name}`;
    // Invite d'escalade
    if (!liftHtml && !this.dead && this.forks) { // chariot élévateur : le prendre, ou rappel au volant
      if (this.driving) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> Descendre du chariot · <kbd>${keyLabel(settings.binds.jump)}</kbd>/<kbd>${keyLabel(settings.binds.crouch)}</kbd> Fourches`;
      else if (this.forks.near(this.pos)) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> Conduire le chariot élévateur`;
    }
    if (!liftHtml && !this.pickTarget && !this.nearDoor && !this.nearPanel && this.ladderCandidate()) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> S’accrocher à l’échelle`;
    if (!liftHtml && !this.pickTarget && !this.nearDoor) liftHtml = this.shops?.invite() || liftHtml;
    this.nearBar = this.bartender && !this.dead && !this.pickTarget && Math.abs(this.pos.x)<3.5 && this.pos.z>=0 && this.pos.z<=3.2 && this.pos.y<1.6 && this.room.state.mode==="playground";
    if (this.peniche?.pres() && !liftHtml && !this.pickTarget) liftHtml = `<kbd>${keyLabel(settings.binds.interact)}</kbd> Demander au DJ d'arrêter`;
    if(this.nearBar) liftHtml="<kbd>"+keyLabel(settings.binds.interact)+"</kbd> Commander une boisson · 20 s";
    const L = this.ledge, p = this.dom.prompt;
    if (liftHtml && !this.pickTarget && !this.mantle && !this.climb) { // ascenseur : avant l'invite « s'adosser » (parois de la cabine)
      promptClass(p, "climb-prompt");
      if (p._html !== liftHtml) { p._html = liftHtml; p.innerHTML = liftHtml; }
    } else if ((this.coverCand || this.cover) && !this.ledge && !this.nearLadder && !this.onLadder && !this.mantle && !this.dead && !this.prone) {
      promptClass(p, "climb-prompt");
      const html = this.cover ? (this.cover.low ? `<kbd>${keyLabel(settings.binds.aim)}</kbd> Se lever et viser` : `<kbd>${keyLabel(settings.binds.aim)}</kbd> Sortir et viser · <kbd>${keyLabel(settings.binds.left)}</kbd>/<kbd>${keyLabel(settings.binds.right)}</kbd> Changer de côté`) + ` · <kbd>${keyLabel(settings.binds.cover)}</kbd> Quitter` : `<kbd>${keyLabel(settings.binds.cover)}</kbd> ${this.coverCand.low ? "S'abriter (accroupi)" : "S'adosser (peek)"}`;
      if (p._html !== html) { p._html = html; p.innerHTML = html; }
    } else if ((this.nearLadder || this.onLadder) && !this.mantle && !this.dead) {
      promptClass(p, "climb-prompt");
      const html = this.onLadder ? `<kbd>${keyLabel(settings.binds.forward)}</kbd> Monter · <kbd>${keyLabel(settings.binds.back)}</kbd> Descendre · <kbd>${keyLabel(settings.binds.jump)}</kbd> Lâcher` : `<kbd>${keyLabel(settings.binds.forward)}</kbd> Monter à l'échelle`;
      if (p._html !== html) { p._html = html; p.innerHTML = html; }
    } else if (this.nearDoor && !this.heist && !this.pickTarget && !this.mantle && !this.climb) {
      promptClass(p, "climb-prompt");
      const html = `<kbd>${keyLabel(settings.binds.interact)}</kbd> ${this.nearDoor.col.disabled ? "Fermer la porte" : "Ouvrir la porte"} · <kbd>${keyLabel(settings.binds.kick)}</kbd> L'enfoncer`;
      if (p._html !== html) { p._html = html; p.innerHTML = html; }
    } else if (L && !this.climb && !this.mantle && !this.dead) {
      promptClass(p, L.ok ? "climb-prompt" : "climb-prompt tired");
      const label = L.vault ? "Enjamber" : L.h <= VAULT_MAX ? "Monter" : "Escalader";
      const html = `<kbd>${keyLabel(settings.binds.jump)}</kbd> ${label}`;
      if (p._html !== html) { p._html = html; p.innerHTML = html; }
    } else promptClass(p, "climb-prompt hidden");
    // adrénaline / patch régénérant : temps restant à côté de la vie
    if (this.adren && this.dom.adrT) { const s = Math.max(0, Math.ceil((this.adren.until - performance.now()) / 1000)); if (s !== this.adrShown) { this.adrShown = s; this.dom.adrT.textContent = `${this.adren.k >= 2 ? "⚡⚡" : "⚡"} ${s} s`; } }
    if (this.dom.regenT) { const s = Math.max(0, Math.ceil((this.regenUntil - performance.now()) / 1000)); if (s !== this.rgShown) { this.rgShown = s; this.dom.regenT.textContent = s ? `💚 ${s} s` : ""; this.dom.regenT.classList.toggle("hidden", !s); } }
    // Peu de vie : battements de cœur + image désaturée
    const low = !this.dead && this.hp <= 35;
    if (low && settings.heartbeat !== false) { this.heartT -= dt; if (this.heartT <= 0) { this.heartT = 0.55 + this.hp / 60; audio.play("heartbeat", { vol: 0.8 }); } }
    // image désaturée : dans la passe finale des effets avancés (gratuit). Avant : un filtre CSS saturate() sur le canvas,
    // que le navigateur réappliquait à tout l'écran à chaque image (et recalculait à chaque PV perdu) → saccades
    postfx.saturation = this.dead ? 0.25 : low ? Math.min(1, 0.45 + this.hp / 70) : 1;
  }

  /** Tableau des scores (touche Tab maintenue). */
  renderScore() {
    const rows = [...this.room.state.players.entries()].map(([sid, p]) => ({ sid, p })).sort((a, b) => b.p.kills - a.p.kills || a.p.deaths - b.p.deaths);
    const esc = t => String(t).replace(/[<>&]/g, "");
    this.dom.scoreBody.innerHTML = rows.map(({ sid, p }, i) => {
      const kd = (p.kills / Math.max(1, p.deaths)).toFixed(2), acc = p.shots ? Math.round(p.hits / p.shots * 100) + "%" : "—";
      return `<tr class="${sid === this.sid ? "me" : ""} ${p.dead ? "dead" : ""}"><td>${i + 1}</td><td class="sn">${esc(p.name)}</td><td><b>${p.kills}</b></td><td>${p.deaths}</td><td>${kd}</td>
        <td>${p.dmgDealt}</td><td>${p.dmgTaken}</td><td>${p.bestStreak}${p.streak >= 2 ? ` <span class="muted">(${p.streak})</span>` : ""}</td><td>${p.headshots}</td><td>${acc}</td><td>${p.healsUsed}</td></tr>`;
    }).join("");
    clearTimeout(this.scoreTimer);
    if (!this.dom.score.classList.contains("hidden") || this.keys.has(settings.binds.scoreboard)) this.scoreTimer = setTimeout(() => this.renderScore(), 500);
  }

  renderHints() {
    const b = settings.binds, row = (txt, ...codes) => `<div>${codes.map(c => `<kbd>${keyLabel(c)}</kbd>`).join("")}<span>${txt}</span></div>`;
    this.dom.hints.innerHTML = `<div class="hints-title">COMMANDES</div>` +
      (this.room.state.mode==="decharge" ? row("Piège à ours · 25 ferrailles (3 max)", "KeyP") : row("Saisir / relâcher un passant", settings.binds.hostage || "KeyL")) +
      (this.room.state.map==="city" ? row("Tyrolienne entre deux toits","KeyY") + (this.room.state.mode==="playground" ? row("Course au nord-ouest (−45, −45) · skate équipé ou jetpack","KeyJ") : "") : "") +
      row("Se déplacer", b.forward, b.left, b.back, b.right) + row("Sprint", b.sprint) + row("Sauter (en l'air contre un rebord : escalader)", b.jump) +
      row("S'accroupir (en sprint : glissade)", b.crouch) + row("Viser", b.aim) + row("Frapper / tirer / utiliser", b.attack) +
      row("Objets (réappuyer : poings)", b.slot1, b.slot2, b.slot3, b.slot4, b.slot5) + row("Inventaire détaillé", b.inventory) + row("Recharger", b.reload) +
      row("Ramasser / remplacer", b.interact) + row("Lâcher l'objet en main", b.drop) + row("Lancer (couteau, poêle, grenade)", b.throw) + row("Zoom ×1,5 (sniper, en visée)", b.zoom) +
      row("Se soigner (direct)", b.heal) + row("Tableau des scores", b.scoreboard) + row("Emotes", b.emote) + row("Plein écran", "F11");
  }

  sendState(force) {
    // on garde le reste du temps (avant : remis à 0 → seulement 10 à 16 envois/s selon les FPS au lieu de 20)
    this.sendT = force ? 0 : Math.min(Math.max(0, this.sendT - SEND_INTERVAL), SEND_INTERVAL);
    if (this.dead && !force) return;
    // Ne pas empiler des positions périmées sur une liaison saturée.
    if (!force && this.room.connection?.transport?.ws?.bufferedAmount > 8192) return;
    const m = { ts: Math.floor(performance.now()) >>> 0, x: +this.pos.x.toFixed(3), y: +this.pos.y.toFixed(3), z: +this.pos.z.toFixed(3), ry: +this.me.root.rotation.y.toFixed(3), pitch: +this.pitch.toFixed(2), anim: this.anim, lean: +(this.leanK || 0).toFixed(1) };
    // immobile : rien à envoyer (un paquet de "présence" toutes les 0,5 s suffit) — moins de trafic pour tout le monde
    const l = this.lastSent;
    const same = l && l.x === m.x && l.y === m.y && l.z === m.z && l.ry === m.ry && l.pitch === m.pitch && l.anim === m.anim && l.lean === m.lean;
    if (!force && same && l.same && m.ts - l.ts < 500) return; // (au moins deux paquets identiques envoyés : les autres savent qu'on est arrêté)
    m.same = !!same; this.lastSent = m; this.room.send("state", this.room.state.wire === 1 ? wire.state(m) : [m.ts, m.x, m.y, m.z, m.ry, m.pitch, m.anim, m.lean]); // tableau : ~2× plus léger que l'objet
  }

  batchCrowd() {
    const c = this.crowd; if (!c?.enabled) return; c.begin();
    for (const o of this.npcs.values()) c.add(o.char);
    for (const r of this.remotes.values()) c.add(r.char);
    c.end();
  }
  render() { this.world.plain?.suit(); this.sunFlare?.update(this.dtAvg || 0.016, this.camera); if (this.foule !== false || this.remotes.size) this.batchCrowd(); if (this.foule !== false) this.habitants?.prepareRender(); this.horde?.prepareRender(); this.heist?.prepareRender(); syncBatches(this.scene); if (this.heist?.plan.actif) this.renderer.render(this.scene, this.camera); else postfx.draw(this.renderer, this.scene, this.camera);
    // Même matrice que la scène rendue, y compris après le recul et les secousses.
    this.horde?.projectHud(); this.heist?.projectHud();
    if(this.warmSteps===4 && this.tagLayer.numbers){
      const n=this.tagLayer.numbers, sample=n.add(0,0,-4096,-4096);
      try{this.tagLayer.draw()}finally{n.items.delete(sample)}
    }else this.tagLayer.draw(); }

  /** Retour visuel d'un tir qui touche un zombie (marqueur + chiffre de dégâts). */
  hitFeedback(head, amount, at, noNumber = false) {
    const hm = this.dom.hit; hm.classList.toggle("head", !!head);
        this.pulse(hm, hitFrames, 250);
    this.addTrauma(0.06); if (!noNumber) this.damageNumber(at, amount, head, true);
  }
  dispose() {
    this.rotations?.dispose();
    this.looseDecor?.dispose();
    this.metro?.dispose();
    // les messages encore en route après le départ (tirs, explosions) ne doivent plus rien jouer : seuls ceux du salon restent
    if (this.room.onMessageHandlers) this.room.onMessageHandlers.events = { "*": [() => {}], ...this.netBefore };
    this.room.patch = this.room.setState = () => {}; // ni les derniers états : un zombie ajouté après le nettoyage resterait figé dans le décor
    audio.cutScene(); this.follow?.clear(); // plus aucun son de la partie au salon (hélicoptère, sirène, alarmes, échos… et ceux qui étaient programmés)
    clearTimeout(this.bannerT); clearTimeout(this.endT); clearTimeout(this.annT); clearTimeout(this.inspHide); document.getElementById("inspectCard")?.classList.add("hidden"); document.body.classList.remove("inspecting"); clearInterval(this.endTick); clearTimeout(this.endRef); document.body.classList.remove("caster"); document.getElementById("casterHud")?.classList.add("hidden"); audio.setSpace(0); document.getElementById("announce")?.classList.remove("show"); this.dom.banner.classList.add("hidden");
    this.street.dispose();
    this.crowd?.dispose(); this.habitants?.dispose(); this.habitants = null; this.heist?.dispose(); this.heist = null; this.cochon?.dispose(); this.cochon = null; for (const l of this.npcPool?.values() || []) for (const c of l) c.dispose(); this.npcPool = null; this.horde?.dispose(); this.horde = null; this.alarms?.dispose(); this.alarms = null; this.events?.dispose(); this.events = null; this.secret?.dispose(); this.secret = null; this.flying?.dispose(); this.flying = null; this.forks?.dispose(); this.forks = null;
    this.bartender?.dispose(); this.shops?.dispose(); this.shops = null;
    this.world.power?.reset(); // plus de zone sombre au salon
    this.peniche?.dispose(); this.peniche = null; this.renifleurs?.dispose(); this.renifleurs = null; this.deploys?.dispose(); this.deploys = null; this.cfx?.dispose(); this.cfx = null; this.chat?.dispose(); this.chat = null;
    if (this.lavaMesh) { this.lavaMesh.removeFromParent(); this.lavaMesh.geometry.dispose(); this.lavaMesh.material.map.dispose(); this.lavaMesh.material.dispose(); this.lavaMesh = null; } this.dom.ffaEnd?.remove(); this.dom.ffaEnd = null; if (this.ghost) { this.ghost.removeFromParent(); this.ghost = null; }
    for (const el of this.mateEls?.values() || []) { clearTimeout(el._flash); el.remove(); }
    this.renderer.shadowMap.autoUpdate = true; // le lobby recalcule ses ombres normalement
    for (const [ev, fn] of Object.entries(this.handlers)) window.removeEventListener(ev, fn);
    this.danceStop?.(); for (const r of this.remotes.values()) { r.danceStop?.(); r.char.dispose(); r.tag.remove(); } this.tagLayer.dispose();
    this.disposeArsenal();
    for (const o of this.npcs?.values() || []) { o.char.dispose(); if (o.prop) { o.prop.dispose?.(); o.prop.root.removeFromParent(); o.prop.root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); } } this.npcs?.clear(); rangeTenus(this.scene);
    this.ambient?.dispose(); this.ambient = null; this.sunFlare?.dispose(); this.sunFlare = null; this.scene.userData.fx?.roof?.dispose();
    this.remotes.clear(); this.ragdolls.clear(); this.me.dispose(); v3Libere(); this.detail.dispose();this.jetes.dispose();this.furniture.dispose(); this.fx.clear();
    for (const t of Object.values(this.fx.tex || {})) t.dispose?.(); this.fx.boxGeo?.dispose(); // textures des effets : recréées à chaque partie (fuite avant)
    this.field.dispose(); this.pickups.clear();
    if (this.world.hooks) this.world.hooks.strike = null; // le décor est gardé en réserve au salon : il ne doit pas retenir toute la partie finie
    this.dom.healBar.classList.add("hidden");
    for (const el of [this.dom.hit, this.dom.vignette, this.dom.dmg]) el._pulse?.cancel();
    this.dom.feed.innerHTML = ""; this.dom.death.classList.add("hidden"); promptClass(this.dom.prompt, "climb-prompt hidden");
    this.dom.canvas.style.filter = ""; this.dom.vignette.style.opacity = "0"; postfx.saturation = 1; // couleurs normales au salon
    this.dom.modeHud.classList.add("hidden"); this.dom.specHud.classList.add("hidden"); this.dom.burn.classList.remove("on");
    document.body.classList.remove("adren-on"); this.dom.hpRow.classList.remove("adren", "super"); this.dom.adrT?.classList.add("hidden"); this.dom.regenT?.classList.add("hidden");
    if (this.barrier) { this.barrier.removeFromParent(); this.barrier.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.barrier = null; } // le décor resservira
    this.dom.healBar.classList.add("hidden"); this.dom.score.classList.add("hidden"); clearTimeout(this.scoreTimer);
    
    clearTimeout(this.lagTimer); clearInterval(this.mapTimer); document.getElementById("worldMap")?.classList.add("hidden");
    this.closeWheel(false);
  }
}

Object.assign(PlaygroundGame.prototype, Arsenal);
