import { groink } from "./cochons.js";
import { esc } from "./html.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { fuse } from "./surface.js";
// Mode Décharge (jeu) : affichage de la horde (zombies, morts, morceaux), de l'arène, de la viande et des rambardes,
// HUD de la vague (score, ferraille, record, Démonteur), établi (achats, améliorations, rambardes), C4, écran de fin.
import * as THREE from "three";
import {DistrictView} from "./district.js";
import D from "../../shared/decharge.js";
import aim from "../../shared/aim.js";
import { HordeClock, sampleZombie, recordZombie, readZombie } from "./hordeMotion.js";
import S from "../../shared/stats.js";
import { HordeBatch } from "./hordeBatch.js";
import { HordeLot } from "./hordeLot.js";
import { HordeImpulse } from "./hordeImpulse.js";
import { gpu } from "./platform.js";
import { ZombieModel, CrowModel, poseHuman, posePig, Gore, Corpse, ST, LB, ZONES, hash, prewarmKits, guestKits } from "./zombies.js";
import { Arena } from "./arena.js";
import { audio } from "./audio.js";
import "./zaudio.js";
import { settings, keyLabel, ultraOn } from "./settings.js";
import { itemIcon } from "./items.js";
import { rarColor, rarName } from "./weaponui.js";
import { page } from "./ecrits.js";

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n || 0).toLocaleString("fr-FR");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KILL_ICON = { void: "🕳️", lava: "🌋", kick: "🦶", turret: "🔧", zclaw: "🧟", zbite: "🦷", zpunch: "👊", zsmash: "💢", zstomp: "💥", zcharge: "🐗", zarrow: "🏹", zcrush: "🦶", zpeck: "🐦", zboom: "💥", zthrown: "🗿", zacid: "🧪", zfire: "🔥" };
export { KILL_ICON };
const ATK_DUR = { claw: 0.75, punch: 0.95, bite: 0.6, smash: 1.1, stomp: 1.25, peck: 0.5 };
/** Plaque au-dessus de chaque zombie : icône et couleur du type. */
const byLabel = (a, b) => a.lPri - b.lPri || a.lDist - b.lDist;
const ZINFO = { walker: ["🧟", "#b8d48a"], starved: ["🍖", "#ffa14a"], sprinter: ["⚡", "#ff6a5a"], bullie: ["💪", "#ffc44a"], archer: ["🏹", "#7af0ff"], rider:["🐗","#fa6732"], pig: ["🐗", "#ff9ac0"], boss: ["💀", "#ff4a2a"],
  dog: ["🐕", "#d8a070"], giant: ["🗿", "#ffd23a"], burner: ["🔥", "#ff8a2a"], spitter: ["🤮", "#b8ff3a"], bloater: ["💣", "#d8ff4a"], armored: ["🛡️", "#9fe8ff"], screamer: ["📢", "#e8f4ff"], burrower: ["⛏️", "#ffb84a"], mother: ["👹", "#d07aff"], brood: ["🐛", "#fff04a"], crows: ["🐦", "#ff6a5a"] };
const BIG = new Set(["crusher","director","colossus","boss", "giant", "mother"]);
Object.assign(ZINFO,{
  mime:["🎭","#ffe8e0"],thief:["💰","#ffca64"],butcher:["🔪","#ff9070"],shield:["🛡️","#93c6f9"],
  suicide:["💥","#ff6336"],pitcher:["🧱","#ffb24f"],saboteur:["🔧","#ffe678"],parasite:["🦠","#bff479"],
  twin:["⛓️","#c7b0ff"],gourmet:["🍽️","#edbf89"],drummer:["🥁","#ff9774"],faker:["⚰️","#c4b8ce"],
  clever:["🧠","#9ae8ce"],crusher:["🚧","#ff952d"],director:["📣","#ff759d"],colossus:["💀","#ff5d4a"]
});

const HIT_BONES = { hd: "head", tr: "chest", al: "foreL", ar: "foreR", ll: "shinL", lr: "shinR" };
// La progression change la longueur de l'arc, jamais la topologie ni les
// normales. Conserver les mêmes buffers et le même nombre de segments.
function progressArc(geo, progress) {
  const { innerRadius, outerRadius, thetaSegments } = geo.parameters;
  const { position } = geo.attributes;
  const length = -Math.PI * 2 * Math.max(.002, progress / 100);
  for (let i = 0; i <= thetaSegments; i++) {
    const a = Math.PI / 2 + i / thetaSegments * length, x = Math.cos(a), y = Math.sin(a);
    position.setXY(i, innerRadius * x, innerRadius * y);
    position.setXY(i + thetaSegments + 1, outerRadius * x, outerRadius * y);
  }
  position.needsUpdate = true;
  geo.computeBoundingSphere();
}
const RAR_PERK = ["commun", "rare", "épique"];
export class HordeView {
  constructor(game) {
    this.g = game; this.room = game.room; this.scene = game.scene; this.fx = game.fx; this.S = this.room.state.dch;
    if(this.S.lvl>=6){
      const sun=game.world.sun;
      if(sun){this.savedSun=[sun.color.clone(),sun.intensity];sun.color.set(0xff5946);sun.intensity*=.65;}
      if(this.scene.fog){this.savedFog=this.scene.fog.color.clone();this.scene.fog.color.set(0x401924);}
    }
    this.zs = new Map(); this.corpses = []; this.meats = new Map(); this.labels = new Map();
    this.gore = new Gore(this.scene, this.fx);
    this.arena = new Arena(this.scene, gpu.api !== "WebGPU"); this.arena.city=game.world.map.id==="apocalypse"; this.arena.build(this.R(), this.S.bench || 1);
    if(this.arena.city)this.city=new DistrictView(this);
    if (game.world?.sun) game.world.sun.shadow.staticDirty = true; // ombres du décor fixe à refaire
    const kits=prewarmKits(this.S.mut==="ultimate" || !!this.S.xt || this.S.mut === "invasion", !!this.city);
    // Les squelettes et les matériaux de la horde doivent passer sur le GPU
    // pendant le chargement, avant la première vague. Conserver le programme.
    this.preview = new ZombieModel("walker", 0);
    this.preview.root.position.y = -60;
    this.scene.add(this.preview.root);
    // toute la horde en deux dessins ; sinon (WebGPU, carte sans multi_draw) un maillage par zombie
    // Apocalypse en Ultra performance : les zombies de la Décharge qui s'y mêlent ont leur place dans ce lot (ils sont dessinés un par un
    // sinon). Ailleurs, non : les calculs s'y font dans un autre ordre, et l'arrondi change quelques points isolés de l'image.
    const guests = this.city && ultraOn(settings) ? guestKits(this.S.mut === "ultimate") : [];
    this.lot = HordeLot.ok(game); this.batch = this.lot ? new HordeLot(game, [...new Set([...kits, this.preview.kit])], this.preview.kit, guests) : new HordeBatch(game, this.preview);
    if(!this.lot && this.city && this.batch.enabled) for(const kit of kits)this.batch.group(kit);
    // Un membre détaché partage le matériau du corps, mais utilise un
    // programme distinct, sans squelette. Le compiler avant le premier tir.
    const gib=Object.values(this.preview.kit.gibs)[0];
    if(gib)this.preview.root.add(new THREE.Mesh(gib.geo,this.preview.kit.mat));
    this.best = 0; this.c4 = 0; this.roidUntil = 0; this.bested = false; this.t = 0; this.screamT = 12; this.ended = false;
    this.perks = {}; this.offer = null; this.acids = []; this.turrets = new Map(); this.mut = D.MUT_BY_ID[this.S.mut] || null; this.zScale = this.mut?.scale || 1;
    // les distances d'origine sont notées avant : main.js s'en sert pour la distance d'affichage de toutes les parties sur ce décor
    if (this.mut?.fog && game.scene.fog) { const F = game.scene.fog; F.userData ??= {}; F.userData.far0 ??= F.far; F.userData.near0 ??= F.near; }
    if (this.mut?.fog && game.scene.fog) { this.fog0 = { near: game.scene.fog.near, far: game.scene.fog.far, color: game.scene.fog.color.getHex() }; game.scene.fog.near = 4; game.scene.fog.far = 30; game.scene.fog.color.setHex(0x8a9488); } // mutation « Brume »
    this.objMesh = null; this.objT = ""; this.objInfo = null; this.barPrev = [0, 0, 0]; this.barHitT = [0, 0, 0]; this.fxs = []; this.v3 = new THREE.Vector3();
    this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3();
    this.dom = { hud: $("dchHud"), score: $("dchScore"), boss: $("dchBoss"), prompt: $("dchPrompt"), bench: $("dchBench"), end: $("dchEnd"), pops: $("dchPops"), roid: $("dchRoid") };
    this.dom.hud.classList.remove("hidden"); this.dom.score.classList.remove("hidden");
    this.dom.edge = document.createElement("div"); this.dom.edge.className = "dch-edge hidden"; $("hud").appendChild(this.dom.edge);
    $("dchBenchClose").onclick = () => this.closeBench();
    this.onBench = e => this.benchClick(e);
    this.dom.bench.addEventListener("click", this.onBench);
    this.bind();
    audio.zMusic?.start(); audio.stopAmbience?.(); audio.zAmbience?.start();
    audio.zPrepare?.([...new Set(kits.map(k => k.type))], this.S.mut === "ultimate" || !!this.S.xt || this.S.mut === "invasion");
    if (window.__dbg) window.__dbg.zk = { ZombieModel, Corpse, poseHuman, posePig, view: this }; // outils de test (?debug)
  }
  /** Heure du serveur : les comptes à rebours restent justes même si l’horloge du PC est décalée. */
  now() { return Date.now() - (this.skew || 0); }
  rotationBench() { return D.benchPos(this.R()); }
  R() { return D.ARENA.radii[this.S.arena || 0] || 15; }
  me() { return this.room.state.players.get(this.g.sid); }

  // ---------------- réseau ----------------
  impulse(kind, at) {
    const g=this.g;
    if(g.dead || g.freeCam || this.benchOpen) return;
    this.cameraImpulse.start(kind,at,g.pos,g.yaw,settings.cameraShake);
  }
  bind() {
    this.cameraImpulse = new HordeImpulse();
    const room = this.room, zs = room.state.zombies;
    this.timeline = new HordeClock();
    this.snapshot = () => {
      if (!this.timeline.receive(this.S.stamp, performance.now())) return;
      const skew = ((Date.now() >>> 0) - this.S.stamp) | 0; if (this.skew === undefined || skew < this.skew) this.skew = skew; // écart entre l’horloge du PC et celle du serveur
      for (const o of this.zs.values()) recordZombie(o, this.timeline.tick);
    };
    zs.onAdd((z, id) => this.add(z, id));
    this.snapshot();
    room.onStateChange(this.snapshot);
    zs.onRemove((_z, id) => {
      this.zs.get(id)?.tag?.remove();
      const o = this.zs.get(id); if (o) { this.zs.delete(id); o.m.dispose(); } });
    this.traps = new Map();
    const teeth = [new THREE.TorusGeometry(.43,.048,5,18),new THREE.BoxGeometry(.84,.05,.04),new THREE.CylinderGeometry(.14,.14,.07,10).rotateX(Math.PI/2)];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      teeth.push(new THREE.ConeGeometry(.068,.17,4).rotateX(Math.PI/2).translate(.415*Math.cos(a),.415*Math.sin(a),.092));
    }
    this.trapGeo = mergeGeometries(teeth); teeth.forEach(t=>t.dispose());
    this.trapMat = new THREE.MeshStandardMaterial({color:0xff922b, metalness:.6});
    room.onMessage("trap", t => {
      const old = this.traps.get(t.id);
      if (t.snap) {
        if (old) { old.removeFromParent(); this.fx.sparks(old.position,12,0xffb844); audio.play("grab",{mat:"metal"}); }
        this.traps.delete(t.id); return;
      }
      if (old) return;
      const ring = new THREE.Mesh(this.trapGeo,this.trapMat);
      ring.rotation.x = -Math.PI/2; ring.position.set(t.x,(t.y||0)+.09,t.z);
      this.traps.set(t.id,ring); this.scene.add(ring);
    });
    room.onMessage("zh", m => this.onHit(m));
    room.onMessage("zk", m => this.onKill(m));
    const setBest = m => { this.best = m.best || 0; this.bestWave = m.wave || 0; if (m.perks) { this.perks = m.perks; this.g.dchSpeed = 1 + 0.08 * (m.perks.speed || 0); } if (m.barK) this.barK = m.barK; };
    if (room.dchMe) setBest(room.dchMe);
    room.onMessage("dch:me", setBest);
    room.onMessage("dch:wave", m => {
      this.g.notice("P · Piège à ours pour 25 ferrailles", "#ffc15c");
      const last = m.last ? "DERNIÈRE VAGUE" : this.S.lvl ? `Vague ${m.n} sur ${D.WAVES}` : this.S.mut==="ultimate" ? "Ultimate Décharge Run" : this.city ? "Apocalypse" : this.S.xt ? "Infini Extra" : "Mode Infini";
      this.countdown = 0;
      this.g.banner(`DÉBUT DE LA VAGUE ${m.n}`, `${last}${this.city?" · convoi en approche":""} · ${m.total} zombies${m.boss ? this.city?" · chef de horde":" · le Démonteur arrive…" : ""}`, 2700, "start");
      audio.zsfx?.("waveStart"); audio.zMusic?.hit(); this.g.addTrauma(0.25);
    });
    room.onMessage("dch:clear", m => { this.g.banner(`VAGUE ${m.n} TERMINÉE`, `+${fmt(m.scrap)} 🔩 · +${fmt(m.score)} points · Établi sécurisé`, 3100, "clear"); audio.zsfx?.("waveClear"); });
    room.onMessage("dch:boss", m => { this.g.banner((m.name||"Le Démonteur").toUpperCase(), this.city?"Chef de horde dans le quartier":"Il écrase tout sur son passage…", 3600); audio.zsfx?.("bossWarn"); });
    room.onMessage("dch:bossdown", m => { this.g.banner(this.city?"CHEF DE HORDE ABATTU":"DÉMONTEUR ABATTU", m.by ? `par ${m.by}` : "", 3200); audio.zsfx?.("bossDown"); });
    room.onMessage("dch:roar", m => {
      const at=this.zs.get(m.id)?.m.root.position;
      audio.zsfx?.("roar",this.g.spatial(at||this.g.pos));
      if(at)this.impulse("roar",at);
    });
    room.onMessage("dch:stomp", m => {
      const y=m.y??this.zs.get(m.id)?.m.root.position.y??0;
      const at=this.v.set(m.x,y,m.z);
      this.fx.explosion(at.clone(),"shock",y);
      this.fx.dust(at.clone().setY(y+.3),14,0x6a5a48,2.2);
      audio.zsfx?.("stomp",this.g.spatial(at));
      this.impulse("stomp",at);
    });
    room.onMessage("dch:shoot", m => { const o = this.zs.get(m.id); if (o) audio.zsfx?.("bow", this.g.spatial(o.m.root.position)); });
    room.onMessage("dch:punch", m => { const at = new THREE.Vector3(m.x, m.y, m.z); if (m.n) { this.fx.explosion(at.clone().setY(at.y - 1), "shock", 0); this.fx.dust(at, 8, 0x8a7a68, 1.2); } audio.zsfx?.(m.n ? "megaPunch" : "punchWhiff", this.g.spatial(at)); if (m.sid === this.g.sid && m.n) this.g.addTrauma(0.35); });
    room.onMessage("dch:roidfx", m => { const r = m.sid === this.g.sid ? null : this.g.remotes.get(m.sid); audio.zsfx?.("roid", r ? this.g.spatial(r.char.root.position) : {}); });
    room.onMessage("dch:roid", m => {
      this.roidUntil = m.ms ? performance.now() + m.ms : 0;
      if (m.ms) { this.g.notice("💪 STÉROÏDES ! Coups de poing monstrueux pendant 15 s — attention au corps-à-corps", "#ff5a3a"); this.g.addTrauma(0.3); this.g.selectSlot?.(-1, true); }
      else this.g.notice("Les stéroïdes ne font plus effet…", "#c8a08a");
    });
    room.onMessage("dch:arc", a=>{
      const from=new THREE.Vector3(...a.slice(0,3)),to=new THREE.Vector3(...a.slice(3));
      this.fx.shot(from,to,{follow:true,silent:true,color:0x67edff,width:1});this.fx.sparks(to,5,0x7adfff,2);
    });
    room.onMessage("dch:meat", m => audio.zsfx?.("meat", this.g.spatial(this.v.set(m.x, m.y, m.z))));
    room.onMessage("dch:eaten", m => { audio.zsfx?.("eaten", this.g.spatial(this.v.set(m.x, 0.3, m.z))); this.fx.dust(this.v.clone(), 3, 0x5a3a2a, 0.5); });
    room.onMessage("dch:bar", m => { this.g.notice(`🪵 ${esc(m.by)} a ${m.repair ? "réparé" : "posé"} une rambarde (${D.ARENA.gateNames[m.g]})`, "#c8a060"); const gp = D.gatePos(m.g, this.R()); audio.zsfx?.("build", this.g.spatial(this.v.set(gp[0], 0.5, gp[1]))); });
    room.onMessage("dch:barbreak", m => {
      const gp = D.gatePos(m.g, this.R()), at = new THREE.Vector3(gp[0], 0.4, gp[1]);
      this.fx.debris(at, new THREE.Vector3(3, 0.6, 0.5), this.railMat ||= new THREE.MeshStandardMaterial({ color: 0x6a4a2a }), at.clone().add(new THREE.Vector3(gp[0], 0, gp[1]).normalize()), 8);
      this.impulse("breach",at);
      audio.zsfx?.("barBreak", this.g.spatial(at)); this.g.notice(m.boss ? `💥 Le Démonteur a pulvérisé la rambarde ${D.ARENA.gateNames[m.g]} !` : `🪵 La rambarde ${D.ARENA.gateNames[m.g]} a cédé !`, "#ff8a3d");
    });
    room.onMessage("dch:bench", m => { this.g.notice(`🔧 ${esc(m.by)} a amélioré l'établi : niveau ${m.lvl} !`, "#4fff8a"); audio.zsfx?.("upgrade"); });
    room.onMessage("dch:arena", m => { this.g.notice(`⭕ ${esc(m.by)} a agrandi le cercle !`, "#4fd1ff"); audio.zsfx?.("upgrade"); });
    room.onMessage("dch:c4", m => { this.c4 = m.n || 0; if (m.boom) this.g.addTrauma(0.2); });
    room.onMessage("dch:best", m => this.bestScore(m.prev));
    room.onMessage("dch:bestall", m => this.g.notice(`🏆 ${esc(m.name)} bat son record !`, "#ffe14a"));
    room.onMessage("dch:kill", m => this.killPop(m));
    room.onMessage("dch:down", () => { this.g.dom.deathText.textContent = "À terre ! Tu reviens dès que la vague est terminée — tes coéquipiers doivent tenir."; });
    room.onMessage("dch:no", m => { this.g.notice(m.text, "#ff6a5a"); audio.play("error"); });
    room.onMessage("dch:full", m => { const it = m.id==="surprise"?{id:m.id}:D.SHOP.find(x => x.id === m.id); if (it) this.g.startReplace(it); });
    room.onMessage("dch:given", m => this.g.notice(m.back ? `Personne n'a pris tes ${m.n} 🔩 : ils te reviennent` : `${esc(m.to)} a ramassé tes ${m.n} 🔩`, "#ffc46a"));
    room.onMessage("dch:bought", m => { const Dk = S.def(m.kind); audio.zsfx?.("buy"); this.g.notice(`Acheté : ${Dk ? Dk.name : m.kind}`, "#4fff8a"); this.renderBench(true); });
    room.onMessage("dch:end", m => {this.showEnd(m); const gain=document.querySelector(".de-shards"); if(gain){audio.zsfx?.("perk"); gain.animate([{transform:"scale(.8)",opacity:0},{transform:"scale(1.08)"},{transform:"scale(1)",opacity:1}],550);} });
    room.onMessage("dch:sweep", m => this.sweepFx(m));
    room.onMessage("dch:obj", m => {
      this.objInfo = m; const O = D.OBJ[m.t]; if (!O) return;
      this.g.banner("OBJECTIF BONUS", `${O.icon} ${O.name} — ${O.desc} · ${Math.round(m.ms / 1000)} s · 🔩 +${fmt(m.scrap)}${m.t === "gold" ? " au tueur" : " chacun"} · des zombies arrivent par la brèche ${D.ARENA.gateNames[m.g]} !`, 4800);
      audio.zsfx?.("objStart");
    });
    room.onMessage("dch:objend", m => {
      const O = D.OBJ[m.t] || { icon: "", name: "" }, info = this.objInfo; this.objInfo = null;
      if (m.ok) {
        this.g.banner(`${O.icon} OBJECTIF RÉUSSI`, m.t === "gold" ? `${m.by ? esc(m.by) + " a abattu le zombie doré" : "Zombie doré abattu"} · 🔩 +${fmt(m.scrap)}` : `${O.name} · 🔩 +${fmt(m.scrap)} chacun${m.items?.length ? " · du butin est tombé de la caisse !" : ""}`, 3600);
        audio.zsfx?.("objWin");
        if (m.t === "crate" && info) { const at = new THREE.Vector3(info.x, 0.7, info.z); audio.zsfx?.("crateOpen", this.g.spatial(at)); this.fx.debris(at, new THREE.Vector3(1.1, 0.12, 0.8), this.crateMat ||= new THREE.MeshStandardMaterial({ color: 0x7a5a32 }), at.clone().setY(0), 7); this.fx.dust(at, 8, 0x8a7a5a, 1); }
      } else { this.g.notice(`${O.icon} Objectif raté : ${O.name}`, "#ff8a5a"); audio.zsfx?.("objFail"); }
    });
    room.onMessage("dch:big", m => { const T = D.ZT[D.ZI[m.t]]; if (T) { this.g.notice(`${ZINFO[m.t]?.[0] || "⚠️"} ${T.name} en approche !`, "#ffb84a"); audio.zsfx?.("bossWarn", { vol: 0.5 }); } });
    room.onMessage("dch:zboom", m => {
      const at = new THREE.Vector3(m.x, m.y??0.6, m.z); this.g.detail.blast(at);this.fx.explosion(at.clone(), m.k === "volatile" ? "grenade" : "gas", at.y-.6);
      if (m.k === "gas") this.fx.acidPatch?.(at.clone().setY((m.y??.6)-.57), m.r * 0.55, 2.5);
      audio.zsfx?.("zboom", this.g.spatial(at)); this.impulse("blast",at);
    });
    room.onMessage("dch:fuse", m => { const o = this.zs.get(m.id); if (o) { o.fuseT = performance.now(); audio.zsfx?.("fuse", this.g.spatial(o.m.root.position)); } });
    room.onMessage("dch:scream", m => {
      const o = this.zs.get(m.id); if (!o) return; const at = o.m.root.position;
      audio.zsfx?.("zscream", this.g.spatial(at)); this.fx.explosion(at.clone().setY(at.y+1.5), "shock", at.y); this.impulse("scream",at);
      if (m.n) this.g.notice(`📢 Le Hurleur enrage ${m.n} zombie${m.n > 1 ? "s" : ""} !`, "#ff6a5a");
    });
    room.onMessage("dch:grab", m => { const o = this.zs.get(m.g); if (o) audio.zsfx?.("grab", this.g.spatial(o.m.root.position)); });
    room.onMessage("dch:throw", m => { const o = this.zs.get(m.g); if (o) audio.zsfx?.("throw", this.g.spatial(o.m.root.position)); });
    room.onMessage("dch:land", m => { const at = new THREE.Vector3(m.x, (m.y??0)+0.2, m.z); this.fx.dust(at, 10, 0x6a5a48, 1.4); audio.zsfx?.("land", this.g.spatial(at)); this.impulse("land",at); });
    room.onMessage("dch:emerge", m => { const at = new THREE.Vector3(m.x, 0.15, m.z); this.fx.dust(at, 16, 0x5a4830, 1.8); this.fx.debris(at, new THREE.Vector3(0.6, 0.2, 0.6), this.dirtMat ||= new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 }), at.clone().setY(-0.5), 6); audio.zsfx?.("emerge", this.g.spatial(at)); this.impulse("emerge",at); });
    room.onMessage("dch:spit", m => { const o = this.zs.get(m.id); if (o) audio.zsfx?.("spit", this.g.spatial(o.m.root.position)); });
    room.onMessage("dch:acid", m => { this.fx.acidPatch?.(new THREE.Vector3(m.x, (m.y||0)+0.03, m.z), m.r, m.ms / 1000); this.acids.push({ x: m.x, z: m.z, r: m.r, until: performance.now() + m.ms }); });
    room.onMessage("dch:brood", m => { const at = new THREE.Vector3(m.x, 0.6, m.z); this.gore.burst(at, null, 10, 4, 0x5a2a4a); audio.zsfx?.("brood", this.g.spatial(at)); });
    room.onMessage("dch:perks", m => this.showPerks(m));
    room.onMessage("dch:perk", m => { this.perks = m.perks || this.perks; this.hidePerks(); const P = D.PERK_BY_ID[m.id]; if (P) { this.g.notice(`${P.icon} Atout : ${P.name} — ${P.desc}`, "#ffd84a"); audio.zsfx?.("perk"); } if (m.id === "speed") this.g.dchSpeed = 1 + 0.08 * (this.perks.speed || 0); });
    room.onMessage("dch:perkall", m => { const P = D.PERK_BY_ID[m.id]; if (P) this.g.notice(`${P.icon} ${esc(m.name)} prend l'atout ${P.name}`, "#c8b07a"); });
    room.onMessage("dch:tshot", m => this.turretShot(m));
    room.onMessage("dch:refilled", () => { this.g.notice("🔧 Tourelle rechargée !", "#4fff8a"); audio.zsfx?.("tdeploy"); this.renderBench(true); });
    room.onMessage("dch:flee", m => { const at = new THREE.Vector3(m.x, 1, m.z); this.fx.sparks(at, 24, 0xffd84a, 5); this.fx.dust(at.clone().setY(0.2), 6, 0xc8a84a, 1.2); audio.zsfx?.("goldFlee", this.g.spatial(at)); this.g.notice("✨ Le zombie doré s'est enfui…", "#ffd84a"); });
  }

  // ---------------- zombies ----------------
  add(z, id) {
    if (z.st === ST.DEAD || !z.hp) return;
    const T = D.ZT[z.t] || D.ZT[0], m = T.fly ? new CrowModel(hash(id)) : new ZombieModel(T.id, hash(id));
    const initial = readZombie(z, {});
    m.root.position.set(initial.x, initial.y, initial.z); m.root.rotation.y = initial.ry; this.scene.add(m.root);
    if (this.zScale !== 1) m.root.scale.setScalar(this.zScale);
    const o = { id, s: z, m, T, samples: [], target: m.root.position.clone(), A: { t: Math.random() * 10, phase: Math.random() * 6, speed: 0, st: z.st, k: 0, seed: (hash(id) % 1000) / 1000, atkT: -1, atkDur: 0.8, atkKind: "claw", flinch: 0, fx: 0, fz: 0 },
      lastAs: z.as, lastSt: z.st, stT: 0, groanT: 2 + Math.random() * 6, idx: hash(id) % 3, acc: (hash(id) % 13) / (13 * 144), lb: 0, stepPh: 0 };
    if (z.lb) { m.setLost(z.lb); o.lb = z.lb; }
    if (z.st === ST.RISE) { this.fx.dust(m.root.position.clone().setY(0.1), 6, 0x4a3a2a, 1.2); audio.zsfx?.("rise", this.g.spatial(m.root.position)); }
    if (T.fly) audio.zsfx?.("crowCaw", { ...this.g.spatial(m.root.position), n: 3 });
    if (T.id === "dog") audio.zsfx?.("bark", this.g.spatial(m.root.position));
    this.zs.set(id, o);
    if (this.timeline.tick != null) recordZombie(o, this.timeline.tick);
  }
  onHit(a) {
    const [id, zn, sev, dx, dz, amount, by, head, flags = 0] = a, o = this.zs.get(id);
    // Un tir létal peut arriver avant le premier état du zombie.
    if (by === this.g.sid) {
      if (o) o.hitT = performance.now(); // son étiquette reste affichée quelques secondes
      this.g.hitFeedback(head, amount, null, true); // marqueur ; le chiffre est géré ici (un par zombie)
      this.dmgPop(id, o, amount, head);
      audio.play(head ? "headshot" : "hitmarker");
    }
    if (!o) return;
    const dir = this.v2.set(dx / 100, 0, dz / 100), zone = ZONES[zn] || "tr", m = o.m;
    const at = m.bonePos(m.kit.human ? HIT_BONES[zone] : zone === "hd" ? "head" : "body", this.v);
    if (flags & 1) { this.fx.sparks(at.clone(), 5, 0xfff0c0, 4); audio.zsfx?.("ting", by === this.g.sid ? { vol: 0.7 } : this.g.spatial(at)); } // la balle ricoche sur le blindage
    else if (o.T.fly) this.fx.feathers?.(at.clone(), 4);
    else this.gore.ichor(at, dir, head ? 10 : 6, 2.4);
    if ((flags & 2) && by === this.g.sid) this.critPop();
    o.A.flinch = Math.min(1, 0.45 + amount / 60); o.A.fHead = !!head;
    const ry = m.root.rotation.y; o.A.fx = dir.x * Math.sin(ry) + dir.z * Math.cos(ry); o.A.fz = dir.x * Math.cos(ry) - dir.z * Math.sin(ry);
    if (sev) { // membre arraché : il vole, un moignon apparaît
      const newly = sev & ~o.lb; o.lb |= sev;
      for (const [bit, key] of [[LB.al, "armL"], [LB.ar, "armR"], [LB.ll, "legL"], [LB.lr, "legR"]]) if (newly & bit) this.gore.limb(m, key, dir, 3.2 + amount / 25);
      m.setLost(newly); audio.zsfx?.("sever", this.g.spatial(at));
    }
    if (by === this.g.sid) audio.zsfx?.("flesh", { vol: 0.5 });
    else {
      const spatial = this.g.spatial(at);
      if (spatial.vol > 0.05) { spatial.vol *= 0.5; audio.zsfx?.("flesh", spatial); }
    }
  }
  onKill(d) {
    const o = this.zs.get(d.i); if (!o) return;
    this.zs.delete(d.i);
    o.tag?.remove();
    const m = o.m; m.root.visible = true; if (m.eyes) { m.eyes.visible = true; m.mesh.material = m.mat; } // lancer la chute depuis la pose affichée
    if (d.how === undefined) d.how = d.h;
    if (o.T.fly) { m.scatter(this.gore, new THREE.Vector3(d.dx || 0, 0, d.dz || 0)); this.fx.feathers?.(m.bonePos("c", new THREE.Vector3()), 26); audio.zsfx?.("crowCaw", { ...this.g.spatial(m.root.position), n: 4 }); m.dispose(); return; }
    const c = new Corpse(m, d.h, d, this.gore, this);
    this.corpses.push(c); if (this.corpses.length > 16) { const old = this.corpses.shift(); old.m.dispose(); }
    const sp = this.g.spatial(m.root.position);
    audio.zsfx?.({ blast: "gibBlast", bossblast: "gibBlast", headpop: "headPop", headflip: "headPop", headsmash: "headPop", behead: "slice", halve: "slice", cut: "slice", burst: "gibBlast", burn: "burnScream", crush: "crush", punch: "megaHit", zap: "zapDie" }[d.h] || "zdie", sp);
    if (d.by === this.g.sid && ["headflip", "blast", "burst", "halve", "punch", "headpop"].includes(d.h)) this.styleText(d.h);
  }
  critPop() { const el = document.createElement("div"); el.className = "dch-style crit"; el.textContent = "CRITIQUE !"; this.dom.pops.appendChild(el); setTimeout(() => el.remove(), 900); }
  styleText(how) { const t = { headflip: "SALTO !", blast: "EN PIÈCES !", burst: "PULVÉRISÉ !", halve: "COUPÉ EN DEUX !", punch: "K.O. !", headpop: "BOUM, LA TÊTE !" }[how]; if (!t || Math.random() < 0.55) return; const el = document.createElement("div"); el.className = "dch-style"; el.textContent = t; this.dom.pops.appendChild(el); setTimeout(() => el.remove(), 1100); }
  killPop(m) {
    groink(this.g.me, { vol: .7 }, 6); // pas à chaque zombie : toutes les six secondes au plus
    const el = document.createElement("div"); el.className = "dch-pop" + (m.head ? " head" : "") + (m.t === "boss" ? " boss" : "");
    el.innerHTML = `+${fmt(m.s)}${m.c ? ` <span>🔩 +${m.c}</span>` : ""}`; this.dom.pops.appendChild(el); setTimeout(() => el.remove(), 1200);
    while (this.dom.pops.children.length > 6) this.dom.pops.firstChild.remove();
    audio.play("kill", { vol: 0.55 });
  }
  bestScore(prev) {
    if (this.bested) return; this.bested = true;
    const el = document.createElement("div"); el.className = "dch-best"; el.innerHTML = `<b>MEILLEUR SCORE !</b><span>Ancien record : ${fmt(prev)}</span>`; document.body.appendChild(el);
    setTimeout(() => el.classList.add("out"), 2600); setTimeout(() => el.remove(), 3200); audio.zsfx?.("best");
  }
  // effets demandés par les corps (Corpse)
  thud(at, how) { audio.zsfx?.("bodyFall", this.g.spatial(at)); this.fx.dust(at.clone().setY(0.15), 3, 0x6a5a48, 0.8); }
  bossThud(at) { audio.zsfx?.("bossFall", this.g.spatial(at)); this.fx.dust(at.clone().setY(0.2), 16, 0x6a5a48, 2.6); this.fx.explosion(at.clone(), "shock", 0); this.impulse("fall",at); }
  fireOn(at, h) { if (Math.random() < 0.4) this.fx.fireOn(at, h); }
  sparks(at) { this.fx.sparks(at.clone().setY(at.y + 0.6), 6, 0x9fdcff, 4); }
  ash(at) { this.fx.dust(at.clone().setY(at.y + 0.6 + Math.random()), 1, 0x2a2622, 0.6); }

  /** Rayon contre les zombies (viseur : la traînée s'arrête sur eux). */
  rayHit(origin, dir, max) {
    let best = max;
    for (const z of this.zs.values()) {
      const root = z.m.root;
      if (!this.city && root.position.y < -1.2) continue;
      // Les plombs d'une même cartouche voient exactement la même pose.
      if (z.boxFrame !== this.g.frame) {
        z.boxFrame = this.g.frame;
        z.box = aim.zombieBox(z.T, root.position, root.rotation.y, (z.lb & 3) === 3 || z.s.st === ST.KNOCK, this.zScale);
      }
      const t = aim.rayBody(origin, dir, z.box);
      if (t != null && t < best) best = t;
    }
    return best < max ? best : null;
  }
  /** Le joueur ne traverse pas les zombies, et reste dans le cercle. */
  constrain(pos) {
    const R = this.R() - 0.55, r = Math.hypot(pos.x, pos.z); if (!this.city && r > R) { pos.x *= R / r; pos.z *= R / r; }
    for (const z of this.zs.values()) {
      if (z.s.st === ST.RISE || z.s.st === ST.DEAD || z.s.st === ST.BURROW || z.T.fly) continue;
      const p = z.m.root.position, min = (BIG.has(z.T.id) ? 1.0 : z.T.r * 0.75) * this.zScale + 0.3, dx = pos.x - p.x, dz = pos.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6 && Math.abs(pos.y - p.y) < 1.6) { const d = Math.sqrt(d2), k = (min - d) / d; pos.x += dx * k; pos.z += dz * k; }
    }
    const [bx, bz] = D.benchPos(this.R()), ry = Math.atan2(-bx, -bz), lx = (pos.x - bx) * Math.cos(ry) - (pos.z - bz) * Math.sin(ry), lz = (pos.x - bx) * Math.sin(ry) + (pos.z - bz) * Math.cos(ry);
    if (Math.abs(lx) < 1.35 && Math.abs(lz) < 0.65 && pos.y > -.75 && pos.y < 0.95) { const push = 0.65 - Math.abs(lz); const nz = Math.sign(lz) || 1; pos.x += Math.sin(ry) * nz * push; pos.z += Math.cos(ry) * nz * push; } // l'établi est solide
  }
  nearBench() { const [bx, bz] = D.benchPos(this.R()); return Math.abs(this.g.pos.y)<2 && Math.hypot(this.g.pos.x - bx, this.g.pos.z - bz) < 2.8 && !this.g.dead; }
  /** Touche Interagir : ouvre l'établi si on est devant. */
  interact() { if(this.city && !this.g.dead && !this.benchOpen && this.city.interact())return true; if (this.benchOpen) { this.closeBench(); return true; } if (!this.nearBench() || this.ended) return false; this.openBench(); return true; }
  detonate() { if (this.c4 > 0) { this.room.send("dch:det"); audio.zsfx?.("detonator"); } }
  isRoid() { return this.roidUntil > performance.now(); }

  // ---------------- image par image ----------------
  update(dt) {
    if (this.fog0 && this.scene.fog) { this.scene.fog.near = 4; this.scene.fog.far = 30; } // « Brume » : la distance d'affichage ne l'efface pas
    if (this.preview.root.parent && this.g.frame > 2) this.preview.root.removeFromParent();
    this.t += dt; const g = this.g, cam = g.camera.position, S2 = this.S;
    if (this.arena.R !== this.R()) { this.arena.build(this.R(), S2.bench); if (this.g.world?.sun) this.g.world.sun.shadow.staticDirty = true; }
    this.city?.update(dt);
    this.arena.setBench(S2.bench || 1); this.arena.update(dt);
    for (let i = 0; i < 3; i++) { const b = S2.bars.get(String(i)); const k = b && b.mhp ? b.hp / b.mhp : 0; const ev = this.arena.setBar(i, k, !!b?.wire); if (ev === "built") { const gp = D.gatePos(i, this.R()); this.fx.dust(this.v.set(gp[0], 0.4, gp[1]).clone(), 6, 0x8a6a48, 1); } }
    // zombies
    // Temps réel écoulé (et non le pas de la simulation, plafonné à 50 ms) : quand le jeu rame (grosse vague, 15 FPS),
    // l'horloge de la horde ne prend plus de retard → plus de « recalage » d'un coup (zombies qui se téléportaient).
    const nowMs = performance.now(), rdt = Math.min(0.25, Math.max(0, (nowMs - (this.lastSample ?? nowMs)) / 1000)); this.lastSample = nowMs;
    const view = this.timeline.sample(nowMs, rdt); this.viewStamp = view >>> 0;
    const fr = g.frustum, sph = this.sph ||= new THREE.Sphere(new THREE.Vector3(), 2);
    for (const o of this.zs.values()) {
      const s = o.s, m = o.m, root = m.root, A = o.A;
      const before = this.v.copy(root.position);
      sampleZombie(o, view, rdt);
      const sp = Math.hypot(root.position.x - before.x, root.position.z - before.z) / Math.max(rdt, 1e-3); A.speed += (sp - A.speed) * Math.min(1, dt * 8);
      if (s.lb & ~o.lb) { const newly = s.lb & ~o.lb; o.lb |= s.lb; m.setLost(newly); }
      if (s.st !== o.lastSt) { o.lastSt = s.st; o.stT = 0; if (s.st === ST.RUN && o.T.id === "sprinter") audio.zsfx?.("shriek", g.spatial(root.position)); if (s.st === ST.WINDUP && o.T.id === "pig") audio.zsfx?.("pigSnort", g.spatial(root.position)); if (s.st === ST.CHARGE && o.T.id==="rider") audio.zsfx?.("shriek",g.spatial(root.position)); if (s.st === ST.CHARGE) audio.zsfx?.("pigCharge", g.spatial(root.position)); }
      if (s.st === ST.BURROW) { // Fouisseur sous terre : le modèle est caché, une traînée de terre avance
        root.visible = false; o.digT = (o.digT || 0) - dt;
        if (o.digT <= 0) { o.digT = 0.11; this.fx.dust(this.v3.set(root.position.x, 0.08, root.position.z).clone(), 2, 0x5a4830, 0.7); o.digS = (o.digS || 0) - 1; if (o.digS <= 0) { o.digS = 5; audio.zsfx?.("dig", g.spatial(root.position)); } }
        continue;
      }
      o.stT += dt;
      if (s.as !== o.lastAs) { // nouveau coup
        o.lastAs = s.as;
        if (s.st === ST.DRAW) { A.atkT = -1; audio.zsfx?.("bowDraw", g.spatial(root.position)); }
        else if (s.st === ST.THROW) A.atkT = -1;
        else { const T = o.T, kind = s.st === ST.STOMP ? "stomp" : T.fly ? "peck" : T.quad || T.id === "brood" || (o.lb & 12) === 12 || (o.lb & 3) === 3 ? "bite" : BIG.has(T.id) ? "smash" : T.id === "bullie" ? "punch" : "claw"; A.atkKind = kind; A.atkDur = ATK_DUR[kind]; A.atkT = 0; audio.zsfx?.(T.id === "pig" ? "pigBite" : T.fly ? "crowCaw" : T.id === "dog" ? "bark" : "zattack", { ...g.spatial(root.position), type: T.id }); }
      }
      if (A.atkT >= 0) { A.atkT += dt; if (A.atkT > A.atkDur) A.atkT = -1; }
      A.flinch = Math.max(0, A.flinch - dt * 4);
      A.st = s.st; A.t += dt; A.stateTime=o.stT;
      A.k = s.st === ST.RISE ? clamp((s.y + 1.7) / 1.7, 0, 1) : s.st === ST.DRAW ? clamp(o.stT / (o.T.spit ? 0.95 : 1.0), 0, 1) : s.st === ST.ROAR ? clamp(o.stT / 0.6, 0, 1) : s.st === ST.THROW ? clamp(o.stT / 0.65, 0, 1) : s.st === ST.WINDUP ? clamp(o.stT / 0.7, 0, 1) : 0;
      const id0 = o.T.id, cyc = id0 === "sprinter" ? 1.35 : id0 === "brood" ? 1.5 : id0 === "dog" ? 1.25 : id0 === "pig" ? (s.st === ST.CHARGE ? 1.6 : 2.2) : id0 === "boss" || id0 === "giant" ? 0.62 : id0 === "mother" ? 0.72 : id0 === "bullie" ? 0.9 : 2.1;
      const prevPh = A.phase; A.phase += Math.max(A.speed, s.st === ST.CHARGE ? 8 : 0.25) * dt * cyc * ((o.lb & 3) === 3 ? 2.2 : 1);
      // pas lourds du Démonteur / du Bullie
      if ((BIG.has(id0) || id0 === "bullie") && Math.floor(prevPh / Math.PI) !== Math.floor(A.phase / Math.PI) && A.speed > 0.5) { const spt = g.spatial(root.position); audio.zsfx?.(id0 === "boss" ? "bossStep" : BIG.has(id0) ? "giantStep" : "heavyStep", spt); }
      // grognements
      o.groanT -= dt; if (o.groanT <= 0) { o.groanT = (BIG.has(id0) ? 3 : 4) + Math.random() * 7; const sp2 = g.spatial(root.position); if (sp2.vol > 0.04) audio.zsfx?.(o.T.fly ? "crowCaw" : id0 === "dog" ? "bark" : s.st === ST.EAT ? "chomp" : "groan", { ...sp2, type: id0 }); }
      if (s.fx & 5) { o.burnFx = (o.burnFx || 0) - dt; if (o.burnFx <= 0) { o.burnFx = s.fx & 1 ? 0.09 : 0.16; if (root.visible) this.fx.fireOn(root.position, (o.lb & 3) === 3 ? 0.4 : o.T.h / 1.8); } } // en feu (brûlé, ou le Zombie en feu)
      // animation (pas hors de l'écran ; moins souvent au loin)
      sph.center.set(root.position.x, root.position.y + 1, root.position.z); sph.radius = o.T.id === "boss" ? 3 : 1.6;
      const vis = fr.intersectsSphere(sph); root.visible = vis; o.acc += dt;
      const d2 = root.position.distanceToSquared(cam), rate = d2 > 1600 ? 30 : d2 > 500 ? 45 : d2 > 100 ? 75 : 144;
      const pace = g.slowAnims ? Math.min(30, rate / 2) : rate; // Ultra performance : moitié moins d'images par seconde
      // Conserver le déphasage entre les zombies après une image longue.
      // o.acc garde le temps réellement écoulé depuis la dernière pose.
      const period = 1 / pace;
      if (vis && o.acc + (o.poseCarry || 0) + (g.slowAnims ? dt / 2 : 0) >= period) {
        const step = Math.min(o.acc, 0.1);
        m.kit.pose(m, A, step);
        const late = o.acc + (o.poseCarry || 0) - period;
        o.poseCarry = late >= period ? (o.idx / 3) * period : Math.max(0, late);
        o.acc = 0;
      }
      const gold = (s.fx & 2) !== 0; if (gold && !o.gold) { o.gold = true; m.mat.color.setRGB(1.55, 1.18, 0.34); m.mat.metalness = 0.75; m.mat.roughness = 0.28; }
      if (gold && vis) { o.goldT = (o.goldT || 0) - dt; if (o.goldT <= 0) { o.goldT = 0.12; this.fx.sparks(this.v3.set(root.position.x, root.position.y + 0.9 + Math.random() * 0.7, root.position.z), 2, 0xffd84a, 1.6); } }
      const aura = (s.fx & 4) !== 0, rage = (s.fx & 8) !== 0, fuse = s.st === ST.WINDUP && o.T.boom ? (Math.sin(this.t * 30) > 0 ? 0.55 : 0.15) : 0;
      const pulse = rage ? 0.12 + 0.08 * Math.sin(this.t * 9 + o.idx) : 0;
      const ember = aura ? 0.11 + 0.05 * Math.sin(this.t * 13 + o.idx * 2.1) + 0.03 * Math.sin(this.t * 31 + o.idx) : 0; // braises qui palpitent (les fissures, elles, brillent)
      m.mat.emissive.setRGB(A.flinch > 0.6 ? 0.25 : gold ? 0.3 : aura ? ember : fuse ? fuse * 0.6 : pulse, A.flinch > 0.6 ? 0.04 : gold ? 0.2 : aura ? ember * 0.3 : fuse, gold ? 0.02 : 0);
    }

    for (let i = this.corpses.length - 1; i >= 0; i--) if (!this.corpses[i].update(dt)) { this.corpses[i].m.dispose(); this.corpses.splice(i, 1); }
    this.gore.update(dt);
    this.updateMeats(dt);
    this.updateObjective(dt);
    this.updateFx(dt);
    if (this.t >= (this.nextHud || 0)) { this.nextHud = this.t + 1 / 15; this.updateHud(dt); }
    // musique : plus intense pendant les vagues, au maximum avec le Démonteur
    const live = S2.phase === "wave", boss = !!S2.boss, alive = this.zs.size;
    audio.zMusic?.setIntensity(S2.phase === "lost" ? 0 : boss ? 1 : live ? 0.45 + Math.min(0.45, alive / 40) : 0.15, boss);
    this.screamT -= dt; if (this.screamT <= 0) { this.screamT = 14 + Math.random() * 26; audio.zsfx?.(Math.random() < 0.55 ? "farScream" : Math.random() < 0.5 ? "crow" : "creak", { vol: 0.35, pan: Math.random() * 2 - 1 }); }
  }
  projectHud() {
    this.city?.hud.project();
    // 120 fois par seconde, sur une image où les jauges et les flèches sont écrites aussi
    if (page.ouverte && this.t >= (this.nextLabels || 0) - page.marge / 1000) { this.nextLabels = this.t + 1 / 120; this.updateLabels(); }
    this.updateDmg();
  }
  updateMeats(dt) {
    if (!this.S.meats.size && !this.meats.size) return;
    for (const [id, mt] of this.S.meats) {
      let o = this.meats.get(id);
      if (!o) { o = { mesh: makeMeat(), lab: null }; this.scene.add(o.mesh); this.meats.set(id, o); }
      o.mesh.position.set(mt.x,mt.y,mt.z); o.kind=mt.kind; const k = 0.45 + 0.55 * (mt.hp / 100); o.mesh.scale.setScalar(k); o.mesh.rotation.y += dt * 0.3; o.hp = mt.hp;
    }
    if (this.meats.size === this.S.meats.size) return;
    for (const [id, o] of this.meats) if (!this.S.meats.has(id)) { o.mesh.removeFromParent(); this.meats.delete(id); const l = this.labels.get("m" + id); if (l) { l.remove(); this.labels.delete("m" + id); } }
  }
  /** Étiquettes 3D : nom et PV de chaque zombie, viande, PV des rambardes, objectif bonus (+ flèche au bord de l'écran s'il est hors champ). */
  updateLabels() {
    const cam = this.g.camera, cp = cam.position, show = this.shownLabels ||= new Set(), now = performance.now();
    show.clear();
    const label = (key, pos, html, cls, op = 1) => {
      const p = this.v.copy(pos).project(cam); if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return false;
      let el = this.labels.get(key); if (!el) { el = document.createElement("div"); this.g.dom.tags.appendChild(el); this.labels.set(key, el); }
      if (el.dataset.c !== cls) { el.dataset.c = cls; el.className = "dch-bar3d " + cls; }
      if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; el._hp = undefined; }
      const x = Math.round((p.x * 0.5 + 0.5) * innerWidth), y = Math.round((-p.y * 0.5 + 0.5) * innerHeight);
      if (x !== el._x || y !== el._y || el.dataset.off === "1") { el._x = x; el._y = y; el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
      const o = op.toFixed(2); if (el.dataset.o !== o) { el.dataset.o = o; el.style.opacity = o; }
      show.add(key); return true;
    };
    // zombies : type + PV (les gros et le doré : PV en chiffres). Seulement les gros, le doré, ceux qu'on vient de toucher
    // et les plus proches (16 en tout au plus) : avant, toutes les étiquettes d'une horde (56) se superposaient en un
    // bloc illisible et coûtaient un recalcul de style à chaque image.
    const cand = this.labelCand ||= []; cand.length = 0;
    for (const o of this.zs.values()) {
      o.tag?.show(false);
      const s = o.s, root = o.m.root; if (!root.visible || (s.st === ST.RISE && s.y < -0.7)) continue;
      const boss = BIG.has(o.T.id), gold = (s.fx & 2) !== 0, max = boss || gold ? 70 : 32, d = root.position.distanceTo(cp); if (d > max) continue;
      o.lDist = d; o.lMax = max; o.lPri = boss || gold || o.T.id === "bullie" ? 0 : now - (o.hitT || 0) < 4000 ? 1 : 2; cand.push(o);
    }
    cand.sort(byLabel);
    for (let i = 0; i < cand.length && i < 16; i++) {
      const o = cand[i], s = o.s, root = o.m.root, d = o.lDist, max = o.lMax, boss = BIG.has(o.T.id), gold = (s.fx & 2) !== 0;
      const crawl = (o.lb & 3) === 3, h = (o.T.id === "pig" ? 1.3 : o.T.fly ? 2.75 : o.T.quad ? 1.05 : crawl ? 0.85 : o.T.h + (boss ? 0.5 : 0.32)) * this.zScale, [ic, col] = gold ? ["✨", "#ffd84a"] : ZINFO[o.T.id] || ZINFO.walker;
      const elite = boss || gold || o.T.id === "bullie";
      // Les barres arrondies animées en CSS forçaient une nouvelle surface
      // de composition à chaque impact. Même atlas que les pseudos, un lot.
      const v=this.v2.set(root.position.x, root.position.y + h, root.position.z).project(cam);
      if(v.z>1 || v.z< -1 || Math.abs(v.x)>1.05 || Math.abs(v.y)>1.05)continue;
      const t=o.tag ||= this.g.tagLayer.add();
      t.infected=elite?2:1;
      if(o.labelGold!==gold || (elite && (t.hp!==s.hp || t.maxHp!==s.mhp))){
        const line=[[{t:ic+" "+(gold?"Zombie doré":o.T.name),size:elite?13.5:12,weight:800,sp:.3,color:col}]];
        if(elite)line.push([{t:fmt(s.hp)+" / "+fmt(s.mhp),size:10.5,weight:700,color:"#e8d6cc"}]);
        t.text(line);o.labelGold=gold;t.hp=s.hp;t.maxHp=s.mhp;
      }
      const fraction=s.mhp?clamp(s.hp/s.mhp,0,1):0;
      if(t.target!==fraction){t.from=t.bars?.hp??fraction;t.target=fraction;t.since=now}
      const hp=now-t.since>=145?fraction:fraction+(t.from-fraction)*(1-(now-t.since)/145)**3;
      t.setBars(hp,0,gold);t.place((v.x*.5+.5)*innerWidth,(-v.y*.5+.5)*innerHeight,clamp(1.3-d/max,.4,1));t.show(true);
    }
    for (const [id, o] of this.meats) if (o.mesh.position.distanceTo(cp) < 40) label("m" + id, this.v2.copy(o.mesh.position).setY(o.mesh.position.y + 0.55), `<i>${o.kind==="meatBomb"?"💣":o.kind==="meatDeluxe"?"🥩":"🍖"}</i><div class="b3"><div style="width:${o.hp}%"></div></div>`, "meat");
    // rambardes : nom de la brèche, barre colorée (vert → rouge), PV, flash quand elle encaisse
    for (let i = 0; i < 3; i++) {
      const b = this.S.bars.get(String(i)); if (!b || b.hp <= 0) { this.barPrev[i] = 0; continue; }
      if (b.hp < this.barPrev[i]) this.barHitT[i] = now; this.barPrev[i] = b.hp;
      const gp = D.gatePos(i, this.R()), k = b.hp / Math.max(1, b.mhp), cls = "bar " + (k < 0.3 ? "crit" : k < 0.6 ? "warn" : "ok") + (now - this.barHitT[i] < 240 ? " hit" : "");
      label("b" + i, this.v2.set(gp[0], 1.6, gp[1]), `<div class="bl-n">🪵 Rambarde ${D.ARENA.gateNames[i]}</div><div class="b3"><div style="width:${Math.round(k * 100)}%"></div></div><span>${fmt(b.hp)} / ${fmt(b.mhp)} PV</span>`, cls);
    }
    // tourelles : propriétaire et munitions
    for (const [id, t] of this.g.deploys?.items || []) {
      if (t.kind !== "turret" || t.mesh.position.distanceTo(cp) > 34) continue;
      const d = t.d, k = d.mammo ? d.ammo / d.mammo : 0, who = this.room.state.players.get(d.owner)?.name || "";
      label("t" + id, this.v2.set(t.mesh.position.x, t.mesh.position.y+2.05, t.mesh.position.z), `<div class="tu-n">🔧 ${esc(who)}</div><div class="b3"><div style="width:${Math.round(k * 100)}%"></div></div><span>${d.ammo ? `${d.ammo} balles` : "VIDE"}</span>`, "turret" + (k <= 0.15 ? " low" : ""));
    }
    // objectif bonus
    const ot = this.S.ot;
    if (ot && ot !== "gold" && D.OBJ[ot]) {
      const O = D.OBJ[ot], secs = Math.max(0, Math.ceil((this.S.ou - this.now()) / 1000)), at = this.v3.set(this.S.ox, ot === "crate" ? 1.7 : 2.4, this.S.oz);
      const vis = label("obj", at, `<div class="ob-n">${O.icon} ${O.name.toUpperCase()}</div><div class="b3"><div style="width:${this.S.op}%"></div></div><span>${this.S.op} % · ${secs} s</span>`, "obj");
      this.edgeMark(vis ? null : at, O.icon);
    } else if (ot === "gold") { const z = this.goldZ(); this.edgeMark(z && !z.tag?.shown ? z.m.root.position : null, "✨"); }
    else this.edgeMark(null);
    for (const [k, el] of this.labels) if (!show.has(k) && el.dataset.off !== "1") { el.dataset.off = "1"; el.style.transform = "translate(-9999px,0)"; } else if (show.has(k) && el.dataset.off === "1") el.dataset.off = "";
    // Les étiquettes des morts sont retirées dès la réception de zk.
  }
  goldZ() { for (const o of this.zs.values()) if (o.s.fx & 2) return o; return null; }
  /** Chiffres de dégâts : un par zombie, qui s'additionne pendant une rafale et suit le zombie (même après sa mort, à
   *  sa dernière position). Avant : un chiffre par balle au point d'impact → sous un tir nourri, une pile illisible et
   *  un élément HTML créé puis détruit à chaque balle. Chaque dégât validé par le serveur reste affiché, additionné. */
  dmgPop(id, o, amount, head) {
    const now = performance.now(), M = this.dmgs ||= new Map();
    let D = M.get(id);
    if (!D || now - D.t > 600) {
      if (D) this.dmgFree(D);
      D = this.dmgPool?.pop() || (() => { const el = document.createElement("div"), inner = document.createElement("div"); el.className = "zdw"; el.appendChild(inner); return { el, inner }; })();
      D.total = 0; D.head = false; D.flip = false; D.ox = Math.round((Math.random() - 0.5) * 26); D.x = D.y = NaN; D.wx = undefined; D.o = null; D.num = null;
      M.set(id, D);
    }
    D.total += amount; D.t = now; D.head ||= !!head; if (o) D.o = o;
    const N = this.g.tagLayer.numbers;
    if (N) {
      const st = D.head ? 2 : D.total >= 40 ? 1 : 0; if (D.num) { D.num.text = String(D.total); D.num.style = st; D.num.t0 = now; N.items.add(D.num); } else D.num = N.add(D.total, st, -999, -999, true);
      this.updateDmg(); return;
    }
    D.inner.textContent = D.total;
    D.flip = !D.flip; D.inner.className = "dmgnum" + (D.head ? " head" : "") + (D.total >= 40 ? " big" : "") + (D.flip ? " re" : ""); // relance l'animation sans recalcul forcé
    if (!D.el.isConnected) this.g.dom.tags.appendChild(D.el);
    D.el.hidden = false; this.updateDmg();
  }
  updateDmg() {
    const M = this.dmgs; if (!M || !M.size) return;
    const now = performance.now(), cam = this.g.camera;
    for (const [id, D] of M) {
      if (now - D.t > 950) { M.delete(id); this.dmgFree(D); continue; }
      const o = D.o;
      if (o && this.zs.get(id) === o) { const r = o.m.root.position; D.wx = r.x; D.wy = r.y + ((o.lb & 3) === 3 ? 0.9 : o.T.h * 0.95 + 0.25); D.wz = r.z; }
      let x = 0.53 * innerWidth, y = 0.45 * innerHeight; // zombie inconnu ou hors de l'écran : près du viseur
      if (D.wx !== undefined) {
        const p = this.v.set(D.wx, D.wy, D.wz).project(cam);
        if (p.z < 1 && p.z > -1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.85) { x = (p.x * 0.5 + 0.5) * innerWidth + D.ox; y = (-p.y * 0.5 + 0.5) * innerHeight; }
      }
      x = Math.round(x); y = Math.round(y);
      if (D.num) { D.num.x = x; D.num.y = y; } else if (x !== D.x || y !== D.y) { D.x = x; D.y = y; D.el.style.transform = `translate(${x}px, ${y}px)`; }
    }
  }
  dmgFree(D) { if (D.num) { this.g.tagLayer.numbers?.items.delete(D.num); D.num = null; } D.el.hidden = true; D.o = null; const pool = this.dmgPool ||= []; if (pool.length < 32) pool.push(D); else D.el.remove(); }
  /** Flèche au bord de l'écran vers l'objectif quand il est hors champ. */
  edgeMark(pos, icon) {
    const el = this.dom.edge; if (!el) return;
    if (!pos) { if (!el.classList.contains("hidden")) el.classList.add("hidden"); return; }
    const v = this.v.copy(pos).applyMatrix4(this.g.camera.matrixWorldInverse); let x = v.x, y = v.y;
    if (v.z > 0) y = -Math.abs(y) - Math.abs(v.z); // derrière : en bas, du côté où il faut tourner
    const a = Math.atan2(y, x), W = innerWidth / 2 - 70, H = innerHeight / 2 - 70, k = Math.min(W / Math.max(1e-3, Math.abs(Math.cos(a))), H / Math.max(1e-3, Math.abs(Math.sin(a))));
    el.classList.remove("hidden"); if (el.dataset.i !== icon) { el.dataset.i = icon; el.innerHTML = `<i>${icon}</i><b></b>`; }
    el.style.transform = `translate(${(innerWidth / 2 + Math.cos(a) * k).toFixed(0)}px, ${(innerHeight / 2 - Math.sin(a) * k).toFixed(0)}px) translate(-50%, -50%)`;
    el.lastChild.style.transform = `rotate(${(-a).toFixed(3)}rad)`;
  }
  /** Zone / caisse de l'objectif (anneau au sol qui se remplit, colonne de lumière). */
  updateObjective(dt) {
    const S2 = this.S, t = S2.ot && S2.ot !== "gold" ? S2.ot : "";
    if (t !== this.objT) { this.objT = t; this.clearObj(); if (t) this.buildObj(t, S2.ox, S2.oz, S2.or || 2); }
    const O = this.objMesh; if (!O) return; const U = O.userData; U.t += dt;
    if (U.k !== S2.op) { U.k = S2.op; progressArc(U.fill.geometry, U.k); if (S2.op > 0 && S2.op < 100 && S2.op % 20 === 0) audio.zsfx?.("objTick", { vol: 0.6 }); }
    U.beam.material.opacity = 0.14 + 0.06 * Math.sin(U.t * 4); U.ring.material.opacity = 0.65 + 0.3 * Math.sin(U.t * 6);
    if (U.light) U.light.material.opacity = Math.sin(U.t * 10) > 0 ? 1 : 0.2;
  }
  buildObj(t, x, z, r) {
    const g = new THREE.Group(), col = t === "crate" ? 0x4fd1ff : 0xffc23a, mb = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }); g.position.set(x, 0.04, z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.14, r, 64), mb({ color: col, opacity: 0.8, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), mb({ color: col, opacity: 0.13 })); disc.rotation.x = -Math.PI / 2;
    const fill = new THREE.Mesh(new THREE.RingGeometry(r - 0.34, r - 0.1, 48, 1, 0, 0.002), mb({ color: 0x4fff8a, opacity: 0.9 })); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.01;
    const br = t === "crate" ? 0.4 : r * 0.95, beam = new THREE.Mesh(new THREE.CylinderGeometry(br, br, 10, 24, 1, true), mb({ color: col, opacity: 0.12, blending: THREE.AdditiveBlending })); beam.position.y = 5;
    g.add(disc, ring, fill, beam); g.userData = { t: 0, k: -1, r, fill, ring, beam };
    if (t === "crate") { const c = makeCrate(); g.add(c); g.userData.light = c.userData.light; }
    this.scene.add(g); this.objMesh = g;
  }
  clearObj() { const O = this.objMesh; if (!O) return; this.objMesh = null; O.removeFromParent(); O.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
  /** Balayage d'une arme longue : arc lumineux devant le joueur, « BALAYAGE ×3 », gros son. */
  sweepFx(m) {
    const me = m.sid === this.g.sid, r = me ? null : this.g.remotes.get(m.sid); if (!me && !r) return;
    const pos = me ? this.g.pos : r.char.root.position, yaw = me ? this.g.yaw : r.char.root.rotation.y, M = D.MELEE[m.w] || { arc: 1 }, R = (S.def(m.w)?.melee?.range || 2.2) + 0.4;
    const grp = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: m.n >= 3 ? 0xffd08a : 0xfff0d8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const arc = new THREE.Mesh(new THREE.RingGeometry(R * 0.4, R, 28, 1, -Math.PI / 2 - M.arc, M.arc * 2), mat); arc.rotation.x = -Math.PI / 2; grp.add(arc);
    grp.position.set(pos.x, pos.y + 1.05, pos.z); grp.rotation.y = yaw; this.scene.add(grp); this.fxs.push({ o: grp, t: 0, life: 0.24, mat });
    const sp = me ? { vol: 1 } : this.g.spatial(pos); audio.zsfx?.("sweep", { ...sp, n: m.n });
    if (me) { this.g.addTrauma(Math.min(0.35, 0.08 + 0.04 * m.n)); if (m.n >= 2) { const el = this.dom.sweep ||= Object.assign(document.createElement("div"), { className: "dch-sweep" }); if (!el.isConnected) $("hud").appendChild(el); el.textContent = `BALAYAGE ×${m.n}`; el.classList.remove("on"); void el.offsetWidth; el.classList.add("on"); } }
  }
  updateFx(dt) { for (let i = this.fxs.length - 1; i >= 0; i--) { const f = this.fxs[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { f.o.removeFromParent(); f.o.traverse(o => o.geometry?.dispose()); f.mat.dispose(); this.fxs.splice(i, 1); continue; } f.mat.opacity = 0.55 * (1 - k); f.o.scale.setScalar(0.85 + 0.3 * k); } }
  updateHud() {
    const S2 = this.S, me = this.me(), now = this.now(), d = this.dom;
    const paused = S2.phase === "pause" || S2.phase === "prep";
    const secs = paused ? Math.max(0, Math.ceil((S2.until - now) / 1000)) : 0;
    if (secs > 0 && secs <= 3 && secs !== this.countdown) {
      this.countdown = secs;
      this.g.banner(`VAGUE ${S2.wave + 1} DANS ${secs} S`, "Préparez vos armes", 1000, "count");
    }
    const L0 = D.LEVELS[S2.lvl - 1], lvlName = this.mut ? `MUTATION DE LA SEMAINE — ${this.mut.icon} ${this.mut.name.toUpperCase()}` : S2.lvl ? `${S2.lvl >= 6 ? "😱 CAUCHEMAR" : `NIVEAU ${S2.lvl} — ${L0.name.toUpperCase()}`}${S2.xt ? " · ☣️ EXTRA" : ""}` : S2.mut==="ultimate" ? (this.city?"ULTIMATE · VILLE":"ULTIMATE DÉCHARGE RUN") : this.city?"APOCALYPSE":"MODE INFINI";
    let line = "", bar = 0;
    if (S2.phase === "prep") line = `Première vague dans ${secs} s`;
    else if (S2.phase === "pause") line = `Vague ${S2.wave + 1} dans ${secs} s · Établi sécurisé (${keyLabel(settings.binds.interact)})`;
    else if (S2.phase === "wave") { line = `${S2.left} zombie${S2.left > 1 ? "s" : ""} restant${S2.left > 1 ? "s" : ""}`; bar = S2.total ? 1 - S2.left / S2.total : 0; }
    else if (S2.phase === "won") line = "Niveau terminé !"; else if (S2.phase === "lost") line = "La horde a gagné…";
    const wave = S2.phase === "pause" ? `FIN DE LA VAGUE ${S2.wave}` : S2.phase === "prep" ? "PRÉPARATION" : S2.lvl ? `VAGUE ${Math.max(1, S2.wave)} / ${D.WAVES}` : `VAGUE ${Math.max(1, S2.wave)}`;
    const bars = [0, 1, 2].map(i => { const b = S2.bars.get(String(i)); if (!b || b.hp <= 0) return ""; const k = b.hp / Math.max(1, b.mhp); return `<span class="${k < 0.3 ? "crit" : k < 0.6 ? "warn" : ""}">🪵 ${D.ARENA.gateNames[i]} <i><em style="width:${Math.round(k * 100)}%"></em></i> ${fmt(b.hp)}</span>`; }).join("");
    const ob = S2.ot ? D.OBJ[S2.ot] : null, osecs = ob ? Math.max(0, Math.ceil((S2.ou - now) / 1000)) : 0;
    const objLine = ob ? `<div class="dh-obj">${ob.icon} <b>BONUS · ${ob.name}</b> ${S2.ot === "gold" ? "" : `${S2.op} % · `}${osecs} s${this.objInfo ? ` · 🔩 +${fmt(this.objInfo.scrap)}` : ""}</div>` : "";
    const html = `<div class="dh-lvl">${lvlName}</div><div class="dh-wave">${wave}</div><div class="dh-bar"><div style="width:${Math.round(bar * 100)}%"></div></div><div class="dh-line">${line}</div>${bars ? `<div class="dh-bars">${bars}</div>` : ""}${objLine}`;
    if (d.hud.dataset.h !== html) { d.hud.dataset.h = html; d.hud.innerHTML = html; }
    const sc = me ? me.score : 0, scrap = me ? me.scrap : 0, rec = Math.max(this.best, this.bested ? sc : 0);
    const team = []; this.room.state.players.forEach((p, sid) => { if (!p.spec) team.push(`<div class="ds-mate ${p.dead ? "down" : ""}"><b>${esc(p.name)}</b><span>${fmt(p.score)}</span></div>`); });
    const pk = Object.entries(this.perks || {}).filter(([, n]) => n > 0), perks = pk.length ? `<div class="ds-perks">${pk.map(([id, n]) => { const P = D.PERK_BY_ID[id]; return P ? `<span title="${esc(P.name)} — ${esc(P.desc)}">${P.icon}${n > 1 ? `<b>${n}</b>` : ""}</span>` : ""; }).join("")}</div>` : "";
    const sh = `<div class="ds-score"><span>SCORE</span><b>${fmt(sc)}</b></div><div class="ds-scrap">🔩 <b>${fmt(scrap)}</b> <span>ferraille</span></div><div class="ds-rec">Record : ${fmt(rec)}${this.bested ? " 🏆" : ""}</div>${perks}${team.length > 1 ? `<div class="ds-team">${team.join("")}</div>` : ""}`;
    if (d.score.dataset.h !== sh) { d.score.dataset.h = sh; d.score.innerHTML = sh; }
    // Démonteur
    const bz = S2.boss && this.room.state.zombies.get(S2.boss);
    d.boss.classList.toggle("hidden", !bz);
    if (bz) { const bh = `<b>${esc((D.ZT[bz.t]?.name||"Le Démonteur").toUpperCase())}</b><div class="db-bar"><div style="width:${(bz.hp / bz.mhp * 100).toFixed(1)}%"></div></div>`; if (d.boss.dataset.h !== bh) { d.boss.dataset.h = bh; d.boss.innerHTML = bh; } }
    // invites : établi, C4
    let pr = "";
    if (this.c4 > 0) pr = `<kbd>${keyLabel(settings.binds.detonate || "KeyT")}</kbd> Faire exploser ${this.c4 > 1 ? `tes ${this.c4} C4` : "ton C4"}`;
    if (this.nearBench() && !this.benchOpen && !this.ended) pr += `${pr && " · "}<kbd>${keyLabel(settings.binds.interact)}</kbd> Ouvrir l'établi`;
    if (d.prompt.dataset.h !== pr) { d.prompt.dataset.h = pr; d.prompt.innerHTML = pr; d.prompt.classList.toggle("hidden", !pr); d.prompt.classList.toggle("c4", this.c4 > 0); }
    const rl = this.roidUntil - performance.now();
    d.roid.classList.toggle("hidden", rl <= 0); if (rl > 0) d.roid.textContent = `💪 STÉROÏDES ${(rl / 1000).toFixed(1)} s`;
    if (this.benchOpen) this.renderBench();
  }

  // ---------------- établi ----------------
  openBench() {
    this.benchOpen = true; this.g.invOpen = true; this.benchTab ||= "weapons"; this.g.dropInput(); if (document.pointerLockElement) document.exitPointerLock();
    const b = this.dom.bench; clearTimeout(this.benchT); b.classList.remove("hidden", "closing"); void b.offsetWidth; b.classList.add("opening"); this.benchT = setTimeout(() => b.classList.remove("opening"), 600);
    this.renderBench(true); audio.zsfx?.("benchOpen"); this.arena.setBenchOpen?.(true); this.g.onInventory?.(true);
  }
  closeBench(quiet) {
    if (!this.benchOpen) return; this.g.benchClosedAt=performance.now(); this.g.invUI?.endReplace(); this.benchOpen = false; this.g.invOpen = false;
    const b = this.dom.bench; clearTimeout(this.benchT); b.classList.remove("opening");
    b.classList.add("hidden"); b.classList.remove("closing");
    if (!quiet) audio.zsfx?.("benchClose"); this.arena.setBenchOpen?.(false); this.g.onInventory?.(false);
    if (this.perkWait && this.offer) setTimeout(() => { if (this.offer && !this.benchOpen) this.showPerks(this.offer); }, 480);
  }
  benchKeyDown(e) {
    if (!this.benchOpen || this.g.invUI?.replace || e.altKey || e.ctrlKey || e.metaKey) return false;
    const n = /^(?:Digit|Numpad)([1-8])$/.exec(e.code), b=this.dom.bench;
    if (n) b.querySelectorAll(".bn-tabs button")[+n[1]-1]?.click();
    else if (e.code==="KeyT" && this.benchTab==="def" && this.g.inv.some(s=>s?.k==="turret")) {
      const slot=this.g.inv.findIndex(s=>s?.k==="turret");
      this.closeBench(); if(this.g.sl!==slot)this.g.selectSlot(slot); if(this.g.deployTarget().ok)this.g.deployItem();
    } else {
      const action=b.querySelector('[data-hot="'+e.key.toUpperCase().replace(/[^A-Z]/g,"")+'"]');
      if (!action||e.key.length!==1) return false;
      action.click();
    }
    return true;
  }
  benchClick(e) {
    const t = e.target.closest("[data-tab],[data-buy],[data-up],[data-bar],[data-wire],[data-exp],[data-refill],[data-station]"); if (!t) return;
    if (t.dataset.tab) { this.benchTab = t.dataset.tab; audio.play("click"); this.renderBench(true); return; }
    if (t.disabled) { audio.play("error"); return; }
    if (t.dataset.station) this.room.send("city:upgrade",{i:+t.dataset.station,tier:+t.dataset.tier});
    if (t.dataset.buy) this.room.send("dch:buy", t.dataset.buy);
    if (t.dataset.up) this.room.send("dch:up");
    if(t.dataset.wire)this.room.send("dch:wire",Number(t.dataset.wire));
    if (t.dataset.bar) this.room.send("dch:bar", Number(t.dataset.bar));
    if (t.dataset.exp) this.room.send("dch:exp");
    if (t.dataset.refill) this.room.send("dch:refill");
    audio.play("click");
  }
  renderBench(force) {
    if (!this.benchOpen) return;
    const me = this.me(); if (!me) return; const S2 = this.S, lvl = S2.bench || 1, max = D.benchMax(S2.lvl), scrap = me.scrap;
    const tab = this.benchTab;
    let myTur, turrets = 0, carrying = false;
    let key = [tab, scrap, lvl, max, this.perks?.shop].join("|");
    if (tab === "def") {
      for (const t of this.g.deploys?.items.values() || []) {
        if (t.kind !== "turret") continue;
        turrets++;
        if (t.d.owner === this.g.sid) myTur = t;
      }
      carrying = this.g.inv.some(s => s?.k === "turret");
      key += "|" + [myTur?.d.ammo, myTur?.d.mammo, turrets, carrying].join("|");
    } else if (tab === "network") key += "|" + this.city?.revision;
    else if (tab === "up") key += "|" + S2.arena;
    else if (tab === "bars") {
      key += "|" + this.perks?.bars + "|" + this.barK;
      for (let i = 0; i < 3; i++) {
        const b = S2.bars.get(String(i));
        key += "|" + [b?.hp, b?.mhp, b?.fire, b?.wire].join("/");
      }
    }
    if (!force && key===this.benchKey) return;
    this.benchKey=key;
    const tabs = [["weapons", "🔫 Armes"], ["machine","🎲 Surprise"], ["items", "🩹 Soins & objets"], ["def", "🛡️ Défenses"], ["up", "🔧 Améliorations"], ["bars", "🪵 Rambardes"]];
    if(this.city)tabs.push(["network","⚡ Réseau"]);
    tabs.push(["rotation","🪂 Rotations"]);
    const barPrice = base => Math.round(base * (this.barK || 1) * (1 - 0.3 * (this.perks?.bars || 0)));
    let body = "";
    if(this.benchTab==="network" && this.city){
      body=this.city.network(scrap);
    }else if(this.benchTab==="machine"){
      body=`<div class="bn-up"><button class="bn-item mysteryGun" data-buy="surprise" ${scrap<D.shopPrice(D.SURPRISE,this.perks.shop)?"disabled":""}><strong>?</strong><b>Machine à surprises</b><span>Une arme aléatoire du niveau de ton établi ou inférieur</span><b>Tirer · ${D.shopPrice(D.SURPRISE,this.perks.shop)} 🔩</b></button></div>`;
    }else if (this.benchTab === "def") {
      const T = D.TURRET, it = D.SHOP.find(x => x.kind === "turret"), lock = lvl < T.lvl, all = turrets;
      body = `<div class="bn-up bn-def"><div class="bn-defcard"><i>${itemIcon("turret")}</i><div><h4>Tourelle automatique</h4><p>Pose-la où tu veux dans le cercle : elle tire seule sur les zombies à ${T.range} m. ${T.ammo} balles (plus avec le Mécanicien de l'Atelier). Une par joueur, ${T.max} dans le cercle.</p></div></div>
        ${myTur ? `<p>Ta tourelle : <b>${myTur.d.ammo} / ${myTur.d.mammo}</b> balles.</p><button class="btn primary" data-refill="1" ${myTur.d.ammo >= myTur.d.mammo || scrap < T.refill ? "disabled" : ""}>RECHARGER — 🔩 ${fmt(T.refill)}</button>`
          : lock ? `<p>🔒 Établi niveau ${T.lvl} requis.</p>` : `<button class="btn primary" data-buy="${it.id}" ${scrap < it.price || all >= T.max ? "disabled" : ""}>${all >= T.max ? "LE CERCLE EN A DÉJÀ ASSEZ" : `ACHETER — 🔩 ${fmt(it.price)}`}</button><p class="muted">Achetée, elle va dans ton inventaire : sélectionne-la, vise le sol et clique pour la poser.</p>`}</div>`;
    } else if (this.benchTab === "weapons" || this.benchTab === "items" || this.benchTab === "rotation") {
      const list = D.SHOP.filter(it => { const Dk = S.def(it.kind); if (!Dk || Dk.cat === "gadget" || (it.city && !this.city)) return false;
        const category = Dk.rotation ? "rotation" : ["heal", "throw"].includes(Dk.cat) ? "items" : "weapons";
        return this.benchTab === category && it.lvl <= max; }).map(it=>({...it,price:D.shopPrice(it.price,this.perks.shop)}));
      body = `<div class="bn-grid">${list.map(it => {
        const Dk = S.def(it.kind), lock = it.lvl > lvl, poor = scrap < it.price, rc = Dk.mag || Dk.melee || Dk.rotation ? rarColor(it.rar || 0) : "#c8c0b0";
        return `<button title="${esc(Dk.desc || Dk.name)}" class="bn-item ${lock ? "lock" : ""} ${poor && !lock ? "poor" : ""}" data-buy="${it.id}" ${lock ? "disabled" : ""} style="--rc:${rc}">
          <i>${itemIcon(it.kind)}</i><b>${esc(Dk.name)}${it.n > 1 ? ` ×${it.n}` : ""}</b><span>${Dk.mag || Dk.melee ? rarName(it.rar || 0) : Dk.rotation ? (Dk.rotation.range ? Dk.rotation.range+" m":"Mobilité") : Dk.cat === "heal" ? "Soin" : "Objet"}</span>
          <em>${lock ? `🔒 Établi niv. ${it.lvl}` : `🔩 ${fmt(it.price)}`}</em></button>`; }).join("")}</div>`;
    } else if (this.benchTab === "up") {
      const next = lvl + 1, cost = D.BENCH.cost[next], can = next <= max;
      const what = { 2: "Rambardes, tourelle, fusils d'assaut, pompe tactique, sniper, katana, C4, stéroïdes…", 3: "Mitrailleuse, lance-flammes, sniper lourd, gilet, adrénaline… et le Zombifier !", 4: S2.lvl ? "Minigun, railgun, super adrénaline (Cauchemar)" : "Minigun, railgun, super adrénaline, agrandissement du cercle (Infini)", 5: "Zombifier super légendaire, Nan Midas, 2e agrandissement (Infini)" }[next] || "";
      body = `<div class="bn-up"><div class="bn-lvl">${[1, 2, 3, 4, 5].slice(0, max).map(i => `<span class="${i <= lvl ? "on" : ""}">${i}</span>`).join("")}</div>
        ${can ? `<p>Niveau ${next} : ${this.city?what.split(", agrandissement")[0].split(", 2e agrandissement")[0]:what}</p><button class="btn primary" data-up="1" ${scrap < cost ? "disabled" : ""}>AMÉLIORER L'ÉTABLI — 🔩 ${fmt(cost)}</button><p class="muted">Pour cette partie seulement. Améliorer l'établi permet seulement d'acheter de meilleurs objets.</p>` : `<p>Établi au maximum${S2.lvl ? ` (niveau ${max} ici, jusqu'à 5 en Infini)` : ""}.</p>`}
        ${!this.city && !S2.lvl ? `<hr><h4>⭕ Agrandir le cercle</h4>${D.EXPAND[S2.arena] ? `<p>Rayon ${D.ARENA.radii[S2.arena]} m → ${D.ARENA.radii[S2.arena + 1]} m (établi niveau ${D.EXPAND[S2.arena].lvl} requis)</p><button class="btn" data-exp="1" ${lvl < D.EXPAND[S2.arena].lvl || scrap < D.EXPAND[S2.arena].cost ? "disabled" : ""}>AGRANDIR — 🔩 ${fmt(D.EXPAND[S2.arena].cost)}</button>` : `<p>Le cercle est au maximum.</p>`}` : ""}</div>`;
    } else {
      const built = [0, 1, 2].filter(i => (S2.bars.get(String(i))?.hp || 0) > 0).length;
      body = lvl < D.BAR.lvl ? `<div class="bn-up"><p>🔒 Les rambardes se débloquent avec l'établi niveau ${D.BAR.lvl}.</p></div>` : `<div class="bn-bars"><svg viewBox="-60 -60 120 120" class="bn-map"><circle r="40" class="ring"/>${[0, 1, 2].map(i => { const a = D.ARENA.gates[i], b = S2.bars.get(String(i)), on = (b?.hp || 0) > 0; return `<g transform="translate(${(Math.cos(a) * 40).toFixed(1)},${(Math.sin(a) * 40).toFixed(1)})"><circle r="7" class="gate ${on ? "on" : ""}"/><text y="${Math.sin(a) < 0 ? -11 : 17}">${D.ARENA.gateNames[i]}</text></g>`; }).join("")}<rect x="-6" y="30" width="12" height="6" class="bench"/></svg>
        <div class="bn-gates">${[0, 1, 2].map(i => { const b = S2.bars.get(String(i)), hp = b?.hp || 0, on = hp > 0, full = on && hp >= b.mhp, blocked = !on && built >= D.BAR.max;
          const burning = on && b.fire, rp = barPrice(D.BAR.repair), bp = barPrice(D.BAR.cost);
          return `<div class="bn-gate"><b>${D.ARENA.gateNames[i]}${burning ? " 🔥" : ""}</b><span>${on ? `PV ${fmt(hp)} / ${fmt(b.mhp)}` : "Ouverte"}</span>${on ? `<button class="btn small" data-bar="${i}" ${(full && !burning) || scrap < rp ? "disabled" : ""}>${full && !burning ? "Intacte" : `${burning ? "Éteindre et réparer" : "Réparer"} — 🔩 ${rp}`}</button>` : `<button class="btn small" data-bar="${i}" ${blocked || scrap < bp ? "disabled" : ""}>${blocked ? "Laisse-la ouverte" : `Construire — 🔩 ${bp}`}</button>`}${on?(b.wire?"<b>Barbelés ✓</b>":`<button class="btn small" data-wire="${i}" ${scrap<180?"disabled":""}>Barbelés · 180 🔩</button>`):""}</div>`; }).join("")}
        <p class="muted">Bordure en rondins : les zombies doivent la casser avant de passer. 2 brèches au maximum, il en faut toujours une ouverte. Les archers tirent par-dessus, le Démonteur la pulvérise.</p></div></div>`;
    }
    const html = `<div class="bn-head"><div><div class="bn-title">ÉTABLI <span>niveau ${lvl}${lvl >= max ? " (max)" : ""}</span></div><div class="muted">Les achats et améliorations ne valent que pour cette partie.</div></div><div class="bn-scrap">🔩 ${fmt(scrap)}</div></div>
      <div class="seg small bn-tabs">${tabs.map(([k, n],i) => `<button data-tab="${k}" class="${this.benchTab === k ? "on" : ""}"><kbd>${i+1}</kbd> ${n}</button>`).join("")}</div>${body}`;
    const panel=this.dom.bench.querySelector(".bn-body");
    const tpl=document.createElement("template"); tpl.innerHTML=html;
    tpl.content.querySelectorAll("button:not([data-tab])").forEach((btn,i)=>{
      const letter="AZERUIOPQSDFGHJKLMWXCVBNY"[i]; if(!letter)return;
      btn.dataset.hot=letter;
      const key=document.createElement("kbd"); key.textContent=letter; btn.prepend(key);
    });
    if(carrying)
      tpl.content.querySelector(".bn-def").insertAdjacentHTML("beforeend","<p><kbd>T</kbd> Poser la tourelle · si emplacement invalide, viser puis cliquer</p>");
    if(this.drawnTab!==this.benchTab || this.drawnLevel!==lvl || this.drawnTur!==!!myTur){
      panel.replaceChildren(tpl.content);this.drawnTab=this.benchTab;this.drawnLevel=lvl;this.drawnTur=!!myTur;
    } else syncBench(panel,tpl.content);
  }

  // ---------------- fin de partie ----------------
  showEnd(m) {
    this.ended = true; this.closeBench(true); const mine = m.players.find(p => p.sid === this.g.sid), d = this.dom.end;
    const MU = D.MUT_BY_ID[m.mut], nm = m.lvl >= 6, what = MU ? `MUTATION « ${MU.name.toUpperCase()} »` : nm ? "CAUCHEMAR" : `NIVEAU ${m.lvl}${m.extra ? " EXTRA" : ""}`;
    const title = m.won ? (MU ? `${what} VAINCUE !` : `${what} TERMINÉ !`) : m.lvl ? "LA HORDE VOUS A EUS" : `VAGUE ${m.waves} TERMINÉE${m.waves > 1 ? "S" : ""}`;
    const sub = m.won ? (MU ? "Reviens lundi : une nouvelle mutation, et de l'XP à regagner." : nm ? (m.extra ? "Extra Cauchemar. Personne n'aurait dû survivre à ça." : "Le Cauchemar est terminé. Tu es une légende de la décharge.") : m.lvl === 5 && !m.extra ? "Le roi de la ferraille est tombé. Les récompenses zombies sont à toi !" : m.extra ? "Même avec les zombies Extra, vous avez tenu." : "La décharge est (presque) calme.") : m.lvl ? `Vous êtes tombés à la vague ${m.wave} sur ${D.WAVES}.` : `Mode Infini${m.extra?" Extra":""} · ${m.waves} vague${m.waves > 1 ? "s" : ""} survécue${m.waves > 1 ? "s" : ""}`;
    const rew = mine?.rewards?.length ? `<div class="de-rew"><b>🎁 Récompenses débloquées</b>${mine.rewards.map(r => `<span>${{ skin: "🧟 Skin", banner: "🏳️ Bannière", tag: "🏷️ Tag", emote: "💃 Emote", loading: "🖼️ Écran de chargement" }[r.type] || ""} ${esc(r.name)}</span>`).join("")}</div>` : "";
    d.innerHTML = `<div class="de-card ${m.won ? "won" : "lost"}${m.extra || MU ? " special" : ""}"><div class="de-kicker">DÉCHARGE · ${m.lvl ? what : m.ultimate ? "ULTIMATE DÉCHARGE RUN" : m.city?"APOCALYPSE":"INFINI"}</div><h2>${title}</h2><p class="muted">${sub}</p>
      ${mine ? `<div class="de-me"><div><span>Ton score</span><b>${fmt(mine.score)}</b>${mine.newBest ? `<em class="de-best">MEILLEUR SCORE !</em>` : `<small>Record : ${fmt(mine.prev)}</small>`}</div><div><span>Zombies</span><b>${fmt(mine.zk)}</b></div>${!m.lvl ? `<div><span>Vagues</span><b>${m.waves}</b>${mine.waveBest ? `<em class="de-best">RECORD !</em>` : ""}</div>` : ""}</div>` : ""}
      ${mine?.first ? `<div class="de-first">⭐ ${MU ? "Mutation de la semaine gagnée" : m.extra ? "Première victoire en Extra" : "Première victoire"} : +${fmt(mine.xp)} XP${mine.next && mine.next > m.lvl ? ` · niveau ${mine.next} débloqué !` : ""}${mine.extraUnlocked && !m.extra ? ` · ☣️ niveau ${m.lvl} EXTRA débloqué !` : ""}${mine.unlockedInf ? " · MODE INFINI débloqué !" : ""}</div>` : m.won && mine ? `<div class="de-first muted">${MU ? "Déjà gagnée cette semaine : l'XP revient lundi avec la prochaine mutation." : m.extra ? "Extra déjà terminé : pas de nouveau bonus d'XP." : `Niveau déjà terminé : pas de bonus de première victoire${mine.next ? ` · ton niveau suivant : ${mine.next}` : ""}`}</div>` : ""}
      ${mine?.shards ? `<div class="de-shards">💠 +${fmt(mine.shards)} éclats pour l'Atelier (améliorations permanentes)</div>` : ""}
      ${rew}<table class="de-tab"><tr><th>Joueur</th><th>Score</th><th>Zombies</th></tr>${[...m.players].sort((a, b) => b.score - a.score).map(p => `<tr class="${p.sid === this.g.sid ? "me" : ""}"><td>${esc(p.name)}${p.newBest ? " 🏆" : ""}</td><td>${fmt(p.score)}</td><td>${fmt(p.zk)}</td></tr>`).join("")}</table>
      <button class="btn primary" id="dchBack">RETOUR AU SALON</button><div class="muted de-auto" id="dchAuto"></div></div>`;
    d.classList.remove("hidden"); if (document.pointerLockElement) document.exitPointerLock(); this.g.invOpen = true; this.g.onInventory?.(true); this.hidePerks(true);
    audio.zsfx?.(m.won ? "victory" : "defeat"); audio.zMusic?.setIntensity(0);
    let left = 25; const tick = () => { const a = $("dchAuto"); if (a) a.textContent = `Retour automatique dans ${left} s`; if (left-- <= 0) back(); };
    const back = () => { clearInterval(this.endTimer); d.classList.add("hidden"); this.g.invOpen = false; this.g.onMatchEnd?.(); };
    this.g.rematchBefore($("dchBack"));
    $("dchBack").onclick = back; tick(); this.endTimer = setInterval(tick, 1000);
  }

  // ---------------- atouts entre les vagues ----------------
  showPerks(m) {
    if (this.ended || !m?.ids?.length) return;
    this.offer = m;
    if (this.benchOpen) { this.perkWait = true; return; } // l'établi est ouvert : les cartes viendront à sa fermeture
    const el = this.dom.perks ||= Object.assign(document.createElement("div"), { className: "dch-perks hidden" });
    if (!el.isConnected) document.body.appendChild(el);
    el.innerHTML = `<div class="dp-box"><div class="dp-kick">FIN DE LA VAGUE ${m.wave} · CHOISIS UN ATOUT</div><div class="dp-cards">${m.ids.map((id, i) => { const P = D.PERK_BY_ID[id], n = (this.perks[id] || 0) + 1;
      return `<button class="dp-card r${P.rar}" data-perk="${id}"><kbd>${i + 1}</kbd><i>${P.icon}</i><b>${esc(P.name)}${P.max > 1 ? ` <em>${n}/${P.max}</em>` : ""}</b><span>${esc(P.desc)}</span><small>${RAR_PERK[P.rar] || ""}</small></button>`; }).join("")}</div>
      <div class="dp-foot">${m.reroll ? `<button class="btn small ghost" data-reroll="1">🔄 RELANCER</button>` : ""}<span class="muted">Sans choix, un atout est tiré au hasard au début de la vague.</span></div></div>`;
    el.classList.remove("hidden"); el.onclick = e => { const b = e.target.closest("[data-perk]"); if (b) return this.pickPerk(b.dataset.perk); if (e.target.closest("[data-reroll]")) { audio.play("click"); this.room.send("dch:reroll"); } };
    this.perkKeys ||= e => { if (!this.offer || this.dom.perks?.classList.contains("hidden")) return; if (e.target?.tagName === "INPUT" || e.target?.tagName === "TEXTAREA") return; // on écrit dans la discussion
      const touche = /^(?:Digit|Numpad)([1-9])$/.exec(e.code), i = (touche ? +touche[1] : +e.key) - 1; // la rangée du haut d’un clavier AZERTY donne « & é " »
      if (i >= 0 && i < this.offer.ids.length) { e.preventDefault(); e.stopPropagation(); this.pickPerk(this.offer.ids[i]); } };
    window.addEventListener("keydown", this.perkKeys, true);
    this.g.invOpen = true; this.g.dropInput?.(); if (document.pointerLockElement) document.exitPointerLock(); this.g.onInventory?.(true);
    audio.zsfx?.("perk", { vol: 0.6 });
  }
  pickPerk(id) { if (!this.offer) return; this.room.send("dch:perk", id); audio.play("equip"); this.hidePerks(); }
  hidePerks(quiet) {
    this.offer = null; this.perkWait = false; window.removeEventListener("keydown", this.perkKeys, true);
    const el = this.dom.perks; if (!el || el.classList.contains("hidden")) return; el.classList.add("hidden");
    if (!this.benchOpen && !this.ended) { this.g.invOpen = true; this.g.closeInventory(); } // cache aussi l'inventaire s'il était ouvert dessous
  }
  /** Tir d'une tourelle : traînée jusqu'au zombie visé. */
  turretShot(m) { const z = this.zs.get(m.z), at = z ? z.m.bonePos(z.m.kit.human ? (m.h ? "head" : "chest") : z.T.fly ? "c" : "body", new THREE.Vector3()) : null; this.g.deploys?.turretShot(m.i, at); }

  prepareRender() {
    try { this.batch.update(this.zs, this.g.camera.position, this.preview.root.parent ? [{ m: this.preview }] : this.corpses); }
    catch (e) { this.batch.enabled = false; this.batch.reset(); console.warn("Rendu individuel de secours", e); }
  }

  dispose() {
    this.hidePerks(true); this.dom.perks?.remove();
    if(this.savedSun){const sun=this.g.world.sun;sun.color.copy(this.savedSun[0]);sun.intensity=this.savedSun[1];}
    if(this.savedFog && this.scene.fog)this.scene.fog.color.copy(this.savedFog);
    if (this.fog0 && this.g.scene.fog) { this.g.scene.fog.near = this.fog0.near; this.g.scene.fog.far = this.fog0.far; this.g.scene.fog.color.setHex(this.fog0.color); }
    this.g.dchSpeed = 1;
    this.room.onStateChange.remove(this.snapshot);
    this.dom.bench.removeEventListener("click", this.onBench);
    $("dchBenchClose").onclick = null;
    for (const t of this.traps.values()) t.removeFromParent();
    this.trapGeo.dispose(); this.trapMat.dispose();
    this.railMat?.dispose(); this.crateMat?.dispose(); this.dirtMat?.dispose();
    this.batch.dispose(); this.preview.dispose();
    clearInterval(this.endTimer);
    for (const o of this.zs.values()) {o.tag?.remove();o.m.dispose()} this.zs.clear();
    for (const c of this.corpses) c.m.dispose(); this.corpses.length = 0;
    for (const o of this.meats.values()) o.mesh.removeFromParent(); this.meats.clear();
    for (const el of this.labels.values()) el.remove(); this.labels.clear();
    for (const D of this.dmgs?.values() || []) D.el.remove(); this.dmgs?.clear(); for (const D of this.dmgPool || []) D.el.remove(); this.dmgPool = [];
    this.city?.dispose(); this.gore.clear(); this.arena.dispose(); this.clearObj(); clearTimeout(this.benchT); this.dom.bench.classList.remove("opening", "closing");
    for (const f of this.fxs) { f.o.removeFromParent(); f.o.traverse(o => o.geometry?.dispose()); f.mat.dispose(); } this.fxs.length = 0; this.dom.edge?.remove(); this.dom.sweep?.remove();
    for (const k of ["hud", "score", "boss", "prompt", "bench", "end", "roid"]) this.dom[k]?.classList.add("hidden");
    this.dom.pops.innerHTML = ""; audio.zMusic?.stop(); audio.zAmbience?.stop(); audio.zForget?.();
  }
}

/** Caisse de ravitaillement militaire (objectif bonus) avec son gyrophare. */
function makeCrate() {
  const g = new THREE.Group(), mil = new THREE.MeshStandardMaterial({ color: 0x46522e, roughness: 0.8 }), metal = new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.75, roughness: 0.35 }), wood = new THREE.MeshStandardMaterial({ color: 0x7a5a32, roughness: 0.85 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.75), mil); box.position.y = 0.35; g.add(box);
  for (const x of [-0.42, 0.42]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.77), metal); band.position.set(x, 0.35, 0); g.add(band); }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 0.79), wood); lid.position.y = 0.74; g.add(lid);
  for (const x of [-0.25, 0.25]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI), metal); h.position.set(x, 0.79, 0); g.add(h); }
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x4fd1ff, transparent: true })); light.position.set(0.42, 0.86, 0.26); g.add(light);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData.light = light; g.rotation.y = Math.random() * 3; return g;
}

/** Bout de viande au sol (avec un os). */
let meatProto = null;
function makeMeat() {
  if (!meatProto) {
    const g = new THREE.Group(), flesh = new THREE.MeshStandardMaterial({ color: 0x9a2a2a, roughness: 0.55 }), fat = new THREE.MeshStandardMaterial({ color: 0xe8d0c0, roughness: 0.6 }), bone = new THREE.MeshStandardMaterial({ color: 0xe8e0c8, roughness: 0.5 });
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), flesh); m.scale.set(1.3, 0.7, 1); m.position.y = 0.1; g.add(m);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), fat); f.scale.set(1.2, 0.5, 0.9); f.position.set(0.04, 0.15, 0); g.add(f);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6), bone); b.rotation.z = Math.PI / 2; b.position.y = 0.1; g.add(b);
    for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), bone); k.position.set(sx * 0.19, 0.1, 0); g.add(k); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); fuse(g); meatProto = g;
  }
  return meatProto.clone();
}

// Conserver les boutons entre l'appui et le relâchement, même sous les coups.
function syncBench(dst,src) {
  if(dst.nodeType===3){if(dst.nodeValue!==src.nodeValue)dst.nodeValue=src.nodeValue;return;}
  if(src.nodeType===1){
    if(dst.isEqualNode(src))return;
    for(const a of [...dst.attributes]) if(!src.hasAttribute(a.name))dst.removeAttribute(a.name);
    for(const a of src.attributes)if(dst.getAttribute(a.name)!==a.value)dst.setAttribute(a.name,a.value);
  }
  for(let i=0;i<src.childNodes.length;i++){
    const a=dst.childNodes[i],b=src.childNodes[i];
    if(!a)dst.append(b.cloneNode(true));
    else if(a.nodeName!==b.nodeName)a.replaceWith(b.cloneNode(true));
    else syncBench(a,b);
  }
  while(dst.childNodes.length>src.childNodes.length)dst.lastChild.remove();
}
