// Mode Décharge (jeu) : affichage de la horde (zombies, morts, morceaux), de l'arène, de la viande et des rambardes,
// HUD de la vague (score, ferraille, record, Démonteur), établi (achats, améliorations, rambardes), C4, écran de fin.
import * as THREE from "three";
import D from "../../shared/decharge.js";
import S from "../../shared/stats.js";
import { ZombieModel, poseHuman, posePig, Gore, Corpse, ST, LB, ZONES, hash, prewarmKits } from "./zombies.js";
import { Arena } from "./arena.js";
import { audio } from "./audio.js";
import "./zaudio.js";
import { settings, keyLabel } from "./settings.js";
import { itemIcon } from "./items.js";
import { rarColor, rarName } from "./weaponui.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const fmt = n => Math.round(n || 0).toLocaleString("fr-FR");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KILL_ICON = { zclaw: "🧟", zbite: "🦷", zpunch: "👊", zsmash: "💢", zstomp: "💥", zcharge: "🐗", zarrow: "🏹", zcrush: "🦶" };
export { KILL_ICON };
const ATK_DUR = { claw: 0.75, punch: 0.95, bite: 0.6, smash: 1.1, stomp: 1.25 };

export class HordeView {
  constructor(game) {
    this.g = game; this.room = game.room; this.scene = game.scene; this.fx = game.fx; this.S = this.room.state.dch;
    this.zs = new Map(); this.corpses = []; this.meats = new Map(); this.labels = new Map();
    this.gore = new Gore(this.scene, this.fx); this.gore.lite = !!game.fx.lite;
    this.arena = new Arena(this.scene); this.arena.build(this.R(), this.S.bench || 1);
    prewarmKits();
    this.best = 0; this.c4 = 0; this.roidUntil = 0; this.bested = false; this.t = 0; this.screamT = 12; this.ended = false;
    this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3();
    this.dom = { hud: $("dchHud"), score: $("dchScore"), boss: $("dchBoss"), prompt: $("dchPrompt"), bench: $("dchBench"), end: $("dchEnd"), pops: $("dchPops"), roid: $("dchRoid") };
    this.dom.hud.classList.remove("hidden"); this.dom.score.classList.remove("hidden");
    $("dchBenchClose").onclick = () => this.closeBench();
    this.dom.bench.addEventListener("click", e => this.benchClick(e));
    this.bind();
    audio.zMusic?.start(); audio.stopAmbience?.(); audio.zAmbience?.start();
    if (window.__dbg) window.__dbg.zk = { ZombieModel, Corpse, poseHuman, posePig, view: this }; // outils de test (?debug)
  }
  R() { return D.ARENA.radii[this.S.arena || 0] || 15; }
  me() { return this.room.state.players.get(this.g.sid); }

  // ---------------- réseau ----------------
  bind() {
    const room = this.room, zs = room.state.zombies;
    zs.onAdd((z, id) => this.add(z, id));
    zs.onRemove((_z, id) => { const o = this.zs.get(id); if (o) { this.zs.delete(id); o.m.dispose(); } });
    room.onMessage("zh", m => this.onHit(m));
    room.onMessage("zk", m => this.onKill(m));
    room.onMessage("dch:me", m => { this.best = m.best || 0; this.bestWave = m.wave || 0; });
    room.onMessage("dch:wave", m => {
      const last = m.last ? "DERNIÈRE VAGUE" : this.S.lvl ? `Vague ${m.n} sur ${D.WAVES}` : "Mode Infini";
      this.g.banner(`VAGUE ${m.n}`, `${last} · ${m.total} zombies${m.boss ? " · le Démonteur arrive…" : ""}`, 3600);
      audio.zsfx?.("waveStart"); audio.zMusic?.hit(); this.g.addTrauma(0.25);
    });
    room.onMessage("dch:clear", m => { this.g.banner(`VAGUE ${m.n} TERMINÉE`, `+${fmt(m.scrap)} 🔩 · +${fmt(m.score)} points · passe à l'établi`, 4200); audio.zsfx?.("waveClear"); });
    room.onMessage("dch:boss", m => { this.g.banner("LE DÉMONTEUR", "Il écrase tout sur son passage…", 3600); audio.zsfx?.("bossWarn"); });
    room.onMessage("dch:bossdown", m => { this.g.banner("DÉMONTEUR ABATTU", m.by ? `par ${m.by}` : "", 3200); audio.zsfx?.("bossDown"); });
    room.onMessage("dch:roar", m => { const o = this.zs.get(m.id); const at = o ? o.m.root.position : this.g.pos; audio.zsfx?.("roar", this.g.spatial(at)); this.g.addTrauma(0.5); });
    room.onMessage("dch:stomp", m => { const at = this.v.set(m.x, 0, m.z); this.fx.explosion(at.clone(), "shock", 0); this.fx.dust(at.clone().setY(0.3), 14, 0x6a5a48, 2.2); audio.zsfx?.("stomp", this.g.spatial(at)); const d = at.distanceTo(this.g.pos); this.g.addTrauma(clamp(1.2 - d / 12, 0, 1)); });
    room.onMessage("dch:shoot", m => { const o = this.zs.get(m.id); if (o) audio.zsfx?.("bow", this.g.spatial(o.m.root.position)); });
    room.onMessage("dch:punch", m => { const at = new THREE.Vector3(m.x, m.y, m.z); if (m.n) { this.fx.explosion(at.clone().setY(at.y - 1), "shock", 0); this.fx.dust(at, 8, 0x8a7a68, 1.2); } audio.zsfx?.(m.n ? "megaPunch" : "punchWhiff", this.g.spatial(at)); if (m.sid === this.g.sid && m.n) this.g.addTrauma(0.35); });
    room.onMessage("dch:roidfx", m => { const r = m.sid === this.g.sid ? null : this.g.remotes.get(m.sid); audio.zsfx?.("roid", r ? this.g.spatial(r.char.root.position) : {}); });
    room.onMessage("dch:roid", m => {
      this.roidUntil = m.ms ? performance.now() + m.ms : 0;
      if (m.ms) { this.g.notice("💪 STÉROÏDES ! Coups de poing monstrueux pendant 15 s — attention au corps-à-corps", "#ff5a3a"); this.g.addTrauma(0.3); this.g.selectSlot?.(-1, true); }
      else this.g.notice("Les stéroïdes ne font plus effet…", "#c8a08a");
    });
    room.onMessage("dch:meat", m => audio.zsfx?.("meat", this.g.spatial(this.v.set(m.x, m.y, m.z))));
    room.onMessage("dch:eaten", m => { audio.zsfx?.("eaten", this.g.spatial(this.v.set(m.x, 0.3, m.z))); this.fx.dust(this.v.clone(), 3, 0x5a3a2a, 0.5); });
    room.onMessage("dch:bar", m => { this.g.notice(`🪵 ${esc(m.by)} a ${m.repair ? "réparé" : "posé"} une rambarde (${D.ARENA.gateNames[m.g]})`, "#c8a060"); const gp = D.gatePos(m.g, this.R()); audio.zsfx?.("build", this.g.spatial(this.v.set(gp[0], 0.5, gp[1]))); });
    room.onMessage("dch:barbreak", m => {
      const gp = D.gatePos(m.g, this.R()), at = new THREE.Vector3(gp[0], 0.4, gp[1]);
      this.fx.debris(at, new THREE.Vector3(3, 0.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x6a4a2a }), at.clone().add(new THREE.Vector3(gp[0], 0, gp[1]).normalize()), 8);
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
    room.onMessage("dch:bought", m => { const Dk = S.def(m.kind); audio.zsfx?.("buy"); this.g.notice(`Acheté : ${Dk ? Dk.name : m.kind}`, "#4fff8a"); this.renderBench(true); });
    room.onMessage("dch:end", m => this.showEnd(m));
  }

  // ---------------- zombies ----------------
  add(z, id) {
    const T = D.ZT[z.t] || D.ZT[0], m = new ZombieModel(T.id, hash(id));
    m.root.position.set(z.x, z.y, z.z); m.root.rotation.y = z.ry; this.scene.add(m.root);
    const o = { id, s: z, m, T, target: new THREE.Vector3(z.x, z.y, z.z), A: { t: Math.random() * 10, phase: Math.random() * 6, speed: 0, st: z.st, k: 0, seed: (hash(id) % 1000) / 1000, atkT: -1, atkDur: 0.8, atkKind: "claw", flinch: 0, fx: 0, fz: 0 },
      lastAs: z.as, lastSt: z.st, stT: 0, groanT: 2 + Math.random() * 6, idx: hash(id) % 3, acc: 0, lb: 0, stepPh: 0 };
    if (z.lb) { m.setLost(z.lb); o.lb = z.lb; }
    if (z.st === ST.RISE) { this.fx.dust(m.root.position.clone().setY(0.1), 6, 0x4a3a2a, 1.2); audio.zsfx?.("rise", this.g.spatial(m.root.position)); }
    this.zs.set(id, o);
  }
  onHit(a) {
    const [id, zn, sev, dx, dz, amount, by, head] = a, o = this.zs.get(id); if (!o) return;
    const dir = this.v2.set(dx / 100, 0, dz / 100), zone = ZONES[zn] || "tr", m = o.m;
    const at = m.bonePos(m.kit.human ? { hd: "head", tr: "chest", al: "foreL", ar: "foreR", ll: "shinL", lr: "shinR" }[zone] : zone === "hd" ? "head" : "body", this.v.clone());
    this.gore.ichor(at, dir, head ? 10 : 6, 2.4);
    o.A.flinch = Math.min(1, 0.45 + amount / 60); o.A.fHead = !!head;
    const ry = m.root.rotation.y; o.A.fx = dir.x * Math.sin(ry) + dir.z * Math.cos(ry); o.A.fz = dir.x * Math.cos(ry) - dir.z * Math.sin(ry);
    if (sev) { // membre arraché : il vole, un moignon apparaît
      const newly = sev & ~o.lb; o.lb |= sev;
      for (const [bit, key] of [[LB.al, "armL"], [LB.ar, "armR"], [LB.ll, "legL"], [LB.lr, "legR"]]) if (newly & bit) this.gore.limb(m, key, dir, 3.2 + amount / 25);
      m.setLost(newly); audio.zsfx?.("sever", this.g.spatial(at));
    }
    if (by === this.g.sid) { this.g.hitFeedback?.(head, amount, at); audio.play(head ? "headshot" : "hitmarker"); audio.zsfx?.("flesh", { vol: 0.5 }); }
    else if (this.g.spatial(at).vol > 0.05) audio.zsfx?.("flesh", { ...this.g.spatial(at), vol: this.g.spatial(at).vol * 0.5 });
  }
  onKill(d) {
    const o = this.zs.get(d.i); if (!o) return;
    this.zs.delete(d.i);
    const m = o.m; m.root.position.set(d.x, m.root.position.y, d.z);
    if (d.how === undefined) d.how = d.h;
    const c = new Corpse(m, d.h, d, this.gore, this);
    this.corpses.push(c); if (this.corpses.length > 16) { const old = this.corpses.shift(); old.m.dispose(); }
    const sp = this.g.spatial(m.root.position);
    audio.zsfx?.({ blast: "gibBlast", bossblast: "gibBlast", headpop: "headPop", headflip: "headPop", headsmash: "headPop", behead: "slice", halve: "slice", cut: "slice", burst: "gibBlast", burn: "burnScream", crush: "crush", punch: "megaHit", zap: "zapDie" }[d.h] || "zdie", sp);
    if (o.T.boss) { this.g.addTrauma(0.7); }
    if (d.by === this.g.sid && ["headflip", "blast", "burst", "halve", "punch", "headpop"].includes(d.h)) { this.g.addTrauma(0.12); this.styleText(d.h); }
  }
  styleText(how) { const t = { headflip: "SALTO !", blast: "EN PIÈCES !", burst: "PULVÉRISÉ !", halve: "COUPÉ EN DEUX !", punch: "K.O. !", headpop: "BOUM, LA TÊTE !" }[how]; if (!t || Math.random() < 0.55) return; const el = document.createElement("div"); el.className = "dch-style"; el.textContent = t; this.dom.pops.appendChild(el); setTimeout(() => el.remove(), 1100); }
  killPop(m) {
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
  bossThud(at) { audio.zsfx?.("bossFall", this.g.spatial(at)); this.fx.dust(at.clone().setY(0.2), 16, 0x6a5a48, 2.6); this.fx.explosion(at.clone(), "shock", 0); this.g.addTrauma(clamp(1.3 - at.distanceTo(this.g.pos) / 20, 0, 1)); }
  fireOn(at, h) { if (Math.random() < 0.4) this.fx.fireOn(at, h); }
  sparks(at) { this.fx.sparks(at.clone().setY(at.y + 0.6), 6, 0x9fdcff, 4); }
  ash(at) { this.fx.dust(at.clone().setY(at.y + 0.6 + Math.random()), 1, 0x2a2622, 0.6); }

  /** Rayon contre les zombies (viseur : la traînée s'arrête sur eux). */
  rayHit(o, d, max) {
    let best = max;
    for (const z of this.zs.values()) {
      const p = z.m.root.position, T = z.T, crawl = (z.lb & 3) === 3, h = T.id === "pig" ? 0.9 : crawl ? 0.5 : T.h, r = T.id === "boss" ? 1 : T.r;
      const ox = o.x - p.x, oz = o.z - p.z, a = d.x * d.x + d.z * d.z; if (a < 1e-6) continue;
      const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, disc = b * b - a * c; if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / a; if (t < 0 || t > best) continue;
      const y = o.y + d.y * t; if (y >= p.y && y <= p.y + h) best = t;
    }
    return best < max ? best : null;
  }
  /** Le joueur ne traverse pas les zombies, et reste dans le cercle. */
  constrain(pos) {
    const R = this.R() - 0.55, r = Math.hypot(pos.x, pos.z); if (r > R) { pos.x *= R / r; pos.z *= R / r; }
    for (const z of this.zs.values()) {
      if (z.s.st === ST.RISE || z.s.st === ST.DEAD) continue;
      const p = z.m.root.position, min = (z.T.id === "boss" ? 1.0 : z.T.r * 0.75) + 0.3, dx = pos.x - p.x, dz = pos.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6 && Math.abs(pos.y - p.y) < 1.6) { const d = Math.sqrt(d2), k = (min - d) / d; pos.x += dx * k; pos.z += dz * k; }
    }
    const [bx, bz] = D.benchPos(this.R()), ry = Math.atan2(-bx, -bz), lx = (pos.x - bx) * Math.cos(ry) - (pos.z - bz) * Math.sin(ry), lz = (pos.x - bx) * Math.sin(ry) + (pos.z - bz) * Math.cos(ry);
    if (Math.abs(lx) < 1.35 && Math.abs(lz) < 0.65 && pos.y < 0.95) { const push = 0.65 - Math.abs(lz); const nz = Math.sign(lz) || 1; pos.x += Math.sin(ry) * nz * push; pos.z += Math.cos(ry) * nz * push; } // l'établi est solide
  }
  nearBench() { const [bx, bz] = D.benchPos(this.R()); return Math.hypot(this.g.pos.x - bx, this.g.pos.z - bz) < 2.8 && !this.g.dead; }
  /** Touche Interagir : ouvre l'établi si on est devant. */
  interact() { if (this.benchOpen) { this.closeBench(); return true; } if (!this.nearBench() || this.ended) return false; this.openBench(); return true; }
  detonate() { if (this.c4 > 0) { this.room.send("dch:det"); audio.zsfx?.("detonator"); } }
  isRoid() { return this.roidUntil > performance.now(); }

  // ---------------- image par image ----------------
  update(dt) {
    this.t += dt; const g = this.g, cam = g.camera.position, S2 = this.S;
    if (this.arena.R !== this.R()) this.arena.build(this.R(), S2.bench);
    this.arena.setBench(S2.bench || 1); this.arena.update(dt);
    for (let i = 0; i < 3; i++) { const b = S2.bars.get(String(i)); const k = b && b.mhp ? b.hp / b.mhp : 0; const ev = this.arena.setBar(i, k); if (ev === "built") { const gp = D.gatePos(i, this.R()); this.fx.dust(this.v.set(gp[0], 0.4, gp[1]).clone(), 6, 0x8a6a48, 1); } }
    // zombies
    const fr = g.frustum, sph = this.sph ||= new THREE.Sphere(new THREE.Vector3(), 2);
    for (const o of this.zs.values()) {
      const s = o.s, m = o.m, root = m.root, A = o.A;
      o.target.set(s.x, s.y, s.z);
      const before = this.v.copy(root.position);
      root.position.lerp(o.target, Math.min(1, dt * 11));
      let dr = s.ry - root.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); root.rotation.y += dr * Math.min(1, dt * 10);
      const sp = Math.hypot(root.position.x - before.x, root.position.z - before.z) / Math.max(dt, 1e-3); A.speed += (sp - A.speed) * Math.min(1, dt * 8);
      if (s.lb !== o.lb) { const newly = s.lb & ~o.lb; o.lb |= s.lb; m.setLost(newly); }
      if (s.st !== o.lastSt) { o.lastSt = s.st; o.stT = 0; if (s.st === ST.RUN && o.T.id === "sprinter") audio.zsfx?.("shriek", g.spatial(root.position)); if (s.st === ST.WINDUP) audio.zsfx?.("pigSnort", g.spatial(root.position)); if (s.st === ST.CHARGE) audio.zsfx?.("pigCharge", g.spatial(root.position)); }
      o.stT += dt;
      if (s.as !== o.lastAs) { // nouveau coup
        o.lastAs = s.as;
        if (s.st === ST.DRAW) { A.atkT = -1; audio.zsfx?.("bowDraw", g.spatial(root.position)); }
        else { const kind = s.st === ST.STOMP ? "stomp" : (o.lb & 12) === 12 || (o.lb & 3) === 3 ? "bite" : o.T.id === "boss" ? "smash" : o.T.id === "bullie" ? "punch" : "claw"; A.atkKind = kind; A.atkDur = ATK_DUR[kind]; A.atkT = 0; audio.zsfx?.(o.T.id === "pig" ? "pigBite" : "zattack", { ...g.spatial(root.position), type: o.T.id }); }
      }
      if (A.atkT >= 0) { A.atkT += dt; if (A.atkT > A.atkDur) A.atkT = -1; }
      A.flinch = Math.max(0, A.flinch - dt * 4);
      A.st = s.st; A.t += dt;
      A.k = s.st === ST.RISE ? clamp((s.y + 1.7) / 1.7, 0, 1) : s.st === ST.DRAW ? clamp(o.stT / 1.0, 0, 1) : s.st === ST.ROAR ? clamp(o.stT / 0.6, 0, 1) : 0;
      const cyc = o.T.id === "sprinter" ? 1.35 : o.T.id === "pig" ? (s.st === ST.CHARGE ? 1.6 : 2.2) : o.T.id === "boss" ? 0.62 : o.T.id === "bullie" ? 0.9 : 2.1;
      const prevPh = A.phase; A.phase += Math.max(A.speed, s.st === ST.CHARGE ? 8 : 0.25) * dt * cyc * ((o.lb & 3) === 3 ? 2.2 : 1);
      // pas lourds du Démonteur / du Bullie
      if ((o.T.id === "boss" || o.T.id === "bullie") && Math.floor(prevPh / Math.PI) !== Math.floor(A.phase / Math.PI) && A.speed > 0.5) { const spt = g.spatial(root.position); audio.zsfx?.(o.T.id === "boss" ? "bossStep" : "heavyStep", spt); if (o.T.id === "boss") g.addTrauma(clamp(0.22 - root.position.distanceTo(g.pos) / 90, 0, 0.2)); }
      // grognements
      o.groanT -= dt; if (o.groanT <= 0) { o.groanT = (o.T.id === "boss" ? 3 : 4) + Math.random() * 7; const sp2 = g.spatial(root.position); if (sp2.vol > 0.04) audio.zsfx?.(s.st === ST.EAT ? "chomp" : "groan", { ...sp2, type: o.T.id }); }
      if (s.fx & 1) { o.burnFx = (o.burnFx || 0) - dt; if (o.burnFx <= 0) { o.burnFx = 0.09; this.fx.fireOn(root.position, (o.lb & 3) === 3 ? 0.4 : o.T.h / 1.8); } }
      // animation (pas hors de l'écran ; moins souvent au loin)
      sph.center.set(root.position.x, root.position.y + 1, root.position.z); sph.radius = o.T.id === "boss" ? 3 : 1.6;
      const vis = fr.intersectsSphere(sph); root.visible = vis; o.acc += dt;
      const d2 = root.position.distanceToSquared(cam), every = d2 > 1600 ? 3 : d2 > 500 ? 2 : 1;
      if (vis && (g.frame + o.idx) % every === 0) { if (m.kit.human) poseHuman(m, A, o.acc); else posePig(m, A, o.acc); o.acc = 0; }
      m.mat.emissive.setRGB(A.flinch > 0.6 ? 0.25 : 0, A.flinch > 0.6 ? 0.04 : 0, 0);
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) if (!this.corpses[i].update(dt)) { this.corpses[i].m.dispose(); this.corpses.splice(i, 1); }
    this.gore.update(dt);
    this.updateMeats(dt);
    this.updateHud(dt);
    this.updateLabels();
    // musique : plus intense pendant les vagues, au maximum avec le Démonteur
    const live = S2.phase === "wave", boss = !!S2.boss, alive = this.zs.size;
    audio.zMusic?.setIntensity(S2.phase === "lost" ? 0 : boss ? 1 : live ? 0.45 + Math.min(0.45, alive / 40) : 0.15, boss);
    this.screamT -= dt; if (this.screamT <= 0) { this.screamT = 14 + Math.random() * 26; audio.zsfx?.(Math.random() < 0.55 ? "farScream" : Math.random() < 0.5 ? "crow" : "creak", { vol: 0.35, pan: Math.random() * 2 - 1 }); }
  }
  updateMeats(dt) {
    const seen = new Set();
    this.S.meats.forEach((mt, id) => {
      seen.add(id); let o = this.meats.get(id);
      if (!o) { o = { mesh: makeMeat(), lab: null }; o.mesh.position.set(mt.x, mt.y, mt.z); this.scene.add(o.mesh); this.meats.set(id, o); }
      const k = 0.45 + 0.55 * (mt.hp / 100); o.mesh.scale.setScalar(k); o.mesh.rotation.y += dt * 0.3; o.hp = mt.hp;
    });
    for (const [id, o] of this.meats) if (!seen.has(id)) { o.mesh.removeFromParent(); this.meats.delete(id); const l = this.labels.get("m" + id); if (l) { l.remove(); this.labels.delete("m" + id); } }
  }
  /** Barres de vie au-dessus de la viande et des rambardes, et du Démonteur. */
  updateLabels() {
    const cam = this.g.camera, show = new Set();
    const label = (key, pos, html, cls) => {
      const p = this.v.copy(pos).project(cam); if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) return;
      let el = this.labels.get(key); if (!el) { el = document.createElement("div"); el.className = "dch-bar3d " + cls; this.g.dom.tags.appendChild(el); this.labels.set(key, el); }
      if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
      el.style.transform = `translate(${((p.x * 0.5 + 0.5) * innerWidth).toFixed(0)}px, ${((-p.y * 0.5 + 0.5) * innerHeight).toFixed(0)}px) translate(-50%, -100%)`; show.add(key);
    };
    for (const [id, o] of this.meats) if (o.mesh.position.distanceTo(cam.position) < 40) label("m" + id, this.v2.copy(o.mesh.position).setY(o.mesh.position.y + 0.55), `<i>🍖</i><div class="b3"><div style="width:${o.hp}%"></div></div>`, "meat");
    for (let i = 0; i < 3; i++) { const b = this.S.bars.get(String(i)); if (!b || b.hp <= 0) continue; const gp = D.gatePos(i, this.R()); label("b" + i, this.v2.set(gp[0], 1.25, gp[1]), `<i>🪵</i><div class="b3"><div style="width:${Math.round(b.hp / b.mhp * 100)}%"></div></div><span>${fmt(b.hp)}</span>`, "bar"); }
    for (const [k, el] of this.labels) if (!show.has(k)) el.style.transform = "translate(-9999px,0)";
  }
  updateHud() {
    const S2 = this.S, me = this.me(), now = Date.now(), d = this.dom;
    const lvlName = S2.lvl ? `NIVEAU ${S2.lvl} — ${D.LEVELS[S2.lvl - 1].name.toUpperCase()}` : "MODE INFINI";
    let line = "", bar = 0;
    if (S2.phase === "prep") line = `Préparez-vous… première vague dans ${Math.max(0, Math.ceil((S2.until - now) / 1000))} s`;
    else if (S2.phase === "pause") line = `Pause · vague ${S2.wave + 1} dans ${Math.max(0, Math.ceil((S2.until - now) / 1000))} s · passe à l'établi (${keyLabel(settings.binds.interact)})`;
    else if (S2.phase === "wave") { line = `${S2.left} zombie${S2.left > 1 ? "s" : ""} restant${S2.left > 1 ? "s" : ""}`; bar = S2.total ? 1 - S2.left / S2.total : 0; }
    else if (S2.phase === "won") line = "Niveau terminé !"; else if (S2.phase === "lost") line = "La horde a gagné…";
    const wave = S2.lvl ? `VAGUE ${Math.max(1, S2.wave)} / ${D.WAVES}` : `VAGUE ${Math.max(1, S2.wave)}`;
    const html = `<div class="dh-lvl">${lvlName}</div><div class="dh-wave">${wave}</div><div class="dh-bar"><div style="width:${Math.round(bar * 100)}%"></div></div><div class="dh-line">${line}</div>`;
    if (d.hud.dataset.h !== html) { d.hud.dataset.h = html; d.hud.innerHTML = html; }
    const sc = me ? me.score : 0, scrap = me ? me.scrap : 0, rec = Math.max(this.best, this.bested ? sc : 0);
    const team = []; this.room.state.players.forEach((p, sid) => { if (!p.spec) team.push(`<div class="ds-mate ${p.dead ? "down" : ""}"><b>${esc(p.name)}</b><span>${fmt(p.score)}</span></div>`); });
    const sh = `<div class="ds-score"><span>SCORE</span><b>${fmt(sc)}</b></div><div class="ds-scrap">🔩 <b>${fmt(scrap)}</b> <span>ferraille</span></div><div class="ds-rec">Record : ${fmt(rec)}${this.bested ? " 🏆" : ""}</div>${team.length > 1 ? `<div class="ds-team">${team.join("")}</div>` : ""}`;
    if (d.score.dataset.h !== sh) { d.score.dataset.h = sh; d.score.innerHTML = sh; }
    // Démonteur
    const bz = S2.boss && this.room.state.zombies.get(S2.boss);
    d.boss.classList.toggle("hidden", !bz);
    if (bz) { const bh = `<b>LE DÉMONTEUR</b><div class="db-bar"><div style="width:${(bz.hp / bz.mhp * 100).toFixed(1)}%"></div></div>`; if (d.boss.dataset.h !== bh) { d.boss.dataset.h = bh; d.boss.innerHTML = bh; } }
    // invites : établi, C4
    let pr = "";
    if (this.c4 > 0) pr = `<kbd>${keyLabel(settings.binds.detonate || "KeyT")}</kbd> Faire exploser ${this.c4 > 1 ? `tes ${this.c4} C4` : "ton C4"}`;
    else if (this.nearBench() && !this.benchOpen && !this.ended) pr = `<kbd>${keyLabel(settings.binds.interact)}</kbd> Ouvrir l'établi`;
    if (d.prompt.dataset.h !== pr) { d.prompt.dataset.h = pr; d.prompt.innerHTML = pr; d.prompt.classList.toggle("hidden", !pr); d.prompt.classList.toggle("c4", this.c4 > 0); }
    const rl = this.roidUntil - performance.now();
    d.roid.classList.toggle("hidden", rl <= 0); if (rl > 0) d.roid.textContent = `💪 STÉROÏDES ${(rl / 1000).toFixed(1)} s`;
    if (this.benchOpen) this.renderBench();
  }

  // ---------------- établi ----------------
  openBench() { this.benchOpen = true; this.g.invOpen = true; this.benchTab ||= "weapons"; this.g.keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); this.dom.bench.classList.remove("hidden"); this.renderBench(true); audio.zsfx?.("benchOpen"); this.g.onInventory?.(true); }
  closeBench() { if (!this.benchOpen) return; this.benchOpen = false; this.g.invOpen = false; this.dom.bench.classList.add("hidden"); audio.play("close", { vol: 0.5 }); this.g.onInventory?.(false); }
  benchClick(e) {
    const t = e.target.closest("[data-tab],[data-buy],[data-up],[data-bar],[data-exp]"); if (!t) return;
    if (t.dataset.tab) { this.benchTab = t.dataset.tab; audio.play("click"); this.renderBench(true); return; }
    if (t.disabled) { audio.play("error"); return; }
    if (t.dataset.buy) this.room.send("dch:buy", t.dataset.buy);
    if (t.dataset.up) this.room.send("dch:up");
    if (t.dataset.bar) this.room.send("dch:bar", Number(t.dataset.bar));
    if (t.dataset.exp) this.room.send("dch:exp");
    audio.play("click");
  }
  renderBench(force) {
    const me = this.me(); if (!me) return; const S2 = this.S, lvl = S2.bench || 1, max = S2.lvl ? D.BENCH.max : D.BENCH.maxInf, scrap = me.scrap;
    const key = [this.benchTab, scrap, lvl, S2.arena, ...[0, 1, 2].map(i => S2.bars.get(String(i))?.hp || 0)].join("|"); if (!force && key === this.benchKey) return; this.benchKey = key;
    const tabs = [["weapons", "🔫 Armes"], ["items", "🩹 Soins & objets"], ["up", "🔧 Améliorations"], ["bars", "🪵 Rambardes"]];
    let body = "";
    if (this.benchTab === "weapons" || this.benchTab === "items") {
      const list = D.SHOP.filter(it => { const Dk = S.def(it.kind); const weap = Dk && !["heal", "throw"].includes(Dk.cat); return (this.benchTab === "weapons") === weap && it.lvl <= max; });
      body = `<div class="bn-grid">${list.map(it => {
        const Dk = S.def(it.kind), lock = it.lvl > lvl, poor = scrap < it.price, rc = Dk.mag || Dk.melee ? rarColor(it.rar || 0) : "#c8c0b0";
        return `<button class="bn-item ${lock ? "lock" : ""} ${poor && !lock ? "poor" : ""}" data-buy="${it.id}" ${lock ? "disabled" : ""} style="--rc:${rc}">
          <i>${itemIcon(it.kind)}</i><b>${esc(Dk.name)}${it.n > 1 ? ` ×${it.n}` : ""}</b><span>${Dk.mag || Dk.melee ? rarName(it.rar || 0) : Dk.cat === "heal" ? "Soin" : "Objet"}</span>
          <em>${lock ? `🔒 Établi niv. ${it.lvl}` : `🔩 ${fmt(it.price)}`}</em></button>`; }).join("")}</div>`;
    } else if (this.benchTab === "up") {
      const next = lvl + 1, cost = D.BENCH.cost[next], can = next <= max;
      const what = { 2: "Rambardes, fusils d'assaut, pompe tactique, sniper, katana, C4, stéroïdes…", 3: "Mitrailleuse, lance-flammes, sniper lourd, gilet, adrénaline… et le Zombifier !", 4: "Minigun, railgun, super adrénaline, agrandissement du cercle (Infini)", 5: "Zombifier super légendaire, Nan Midas, 2e agrandissement (Infini)" }[next] || "";
      body = `<div class="bn-up"><div class="bn-lvl">${[1, 2, 3, 4, 5].slice(0, max).map(i => `<span class="${i <= lvl ? "on" : ""}">${i}</span>`).join("")}</div>
        ${can ? `<p>Niveau ${next} : ${what}</p><button class="btn primary" data-up="1" ${scrap < cost ? "disabled" : ""}>AMÉLIORER L'ÉTABLI — 🔩 ${fmt(cost)}</button><p class="muted">Pour cette partie seulement. Améliorer l'établi permet seulement d'acheter de meilleurs objets.</p>` : `<p>Établi au maximum${S2.lvl ? " (niveau 3 dans les niveaux, jusqu'à 5 en Infini)" : ""}.</p>`}
        ${!S2.lvl ? `<hr><h4>⭕ Agrandir le cercle</h4>${D.EXPAND[S2.arena] ? `<p>Rayon ${D.ARENA.radii[S2.arena]} m → ${D.ARENA.radii[S2.arena + 1]} m (établi niveau ${D.EXPAND[S2.arena].lvl} requis)</p><button class="btn" data-exp="1" ${lvl < D.EXPAND[S2.arena].lvl || scrap < D.EXPAND[S2.arena].cost ? "disabled" : ""}>AGRANDIR — 🔩 ${fmt(D.EXPAND[S2.arena].cost)}</button>` : `<p>Le cercle est au maximum.</p>`}` : ""}</div>`;
    } else {
      const built = [0, 1, 2].filter(i => (S2.bars.get(String(i))?.hp || 0) > 0).length;
      body = lvl < D.BAR.lvl ? `<div class="bn-up"><p>🔒 Les rambardes se débloquent avec l'établi niveau ${D.BAR.lvl}.</p></div>` : `<div class="bn-bars"><svg viewBox="-60 -60 120 120" class="bn-map"><circle r="40" class="ring"/>${[0, 1, 2].map(i => { const a = D.ARENA.gates[i], b = S2.bars.get(String(i)), on = (b?.hp || 0) > 0; return `<g transform="translate(${(Math.cos(a) * 40).toFixed(1)},${(Math.sin(a) * 40).toFixed(1)})"><circle r="7" class="gate ${on ? "on" : ""}"/><text y="${Math.sin(a) < 0 ? -11 : 17}">${D.ARENA.gateNames[i]}</text></g>`; }).join("")}<rect x="-6" y="30" width="12" height="6" class="bench"/></svg>
        <div class="bn-gates">${[0, 1, 2].map(i => { const b = S2.bars.get(String(i)), hp = b?.hp || 0, on = hp > 0, full = on && hp >= b.mhp, blocked = !on && built >= D.BAR.max;
          return `<div class="bn-gate"><b>${D.ARENA.gateNames[i]}</b><span>${on ? `PV ${fmt(hp)} / ${fmt(b.mhp)}` : "Ouverte"}</span>${on ? `<button class="btn small" data-bar="${i}" ${full || scrap < D.BAR.repair ? "disabled" : ""}>${full ? "Intacte" : `Réparer — 🔩 ${D.BAR.repair}`}</button>` : `<button class="btn small" data-bar="${i}" ${blocked || scrap < D.BAR.cost ? "disabled" : ""}>${blocked ? "Laisse-la ouverte" : `Construire — 🔩 ${D.BAR.cost}`}</button>`}</div>`; }).join("")}
        <p class="muted">Bordure en rondins : les zombies doivent la casser avant de passer. 2 brèches au maximum, il en faut toujours une ouverte. Les archers tirent par-dessus, le Démonteur la pulvérise.</p></div></div>`;
    }
    this.dom.bench.querySelector(".bn-body").innerHTML = `<div class="bn-head"><div><div class="bn-title">ÉTABLI <span>niveau ${lvl}${lvl >= max ? " (max)" : ""}</span></div><div class="muted">Les achats et améliorations ne valent que pour cette partie.</div></div><div class="bn-scrap">🔩 ${fmt(scrap)}</div></div>
      <div class="seg small bn-tabs">${tabs.map(([k, n]) => `<button data-tab="${k}" class="${this.benchTab === k ? "on" : ""}">${n}</button>`).join("")}</div>${body}`;
  }

  // ---------------- fin de partie ----------------
  showEnd(m) {
    this.ended = true; this.closeBench(); const mine = m.players.find(p => p.sid === this.g.sid), d = this.dom.end;
    const title = m.won ? `NIVEAU ${m.lvl} TERMINÉ !` : m.lvl ? "LA HORDE VOUS A EUS" : `VAGUE ${m.waves} TERMINÉE${m.waves > 1 ? "S" : ""}`;
    const sub = m.won ? (m.lvl === 5 ? "Le roi de la ferraille est tombé. Les récompenses zombies sont à toi !" : "La décharge est (presque) calme.") : m.lvl ? `Vous êtes tombés à la vague ${m.wave} sur ${D.WAVES}.` : `Mode Infini · ${m.waves} vague${m.waves > 1 ? "s" : ""} survécue${m.waves > 1 ? "s" : ""}`;
    const rew = mine?.rewards?.length ? `<div class="de-rew"><b>🎁 Récompenses débloquées</b>${mine.rewards.map(r => `<span>${{ skin: "🧟 Skin", banner: "🏳️ Bannière", tag: "🏷️ Tag", emote: "💃 Emote", loading: "🖼️ Écran de chargement" }[r.type] || ""} ${esc(r.name)}</span>`).join("")}</div>` : "";
    d.innerHTML = `<div class="de-card ${m.won ? "won" : "lost"}"><div class="de-kicker">DÉCHARGE${m.lvl ? ` · NIVEAU ${m.lvl}` : " · INFINI"}</div><h2>${title}</h2><p class="muted">${sub}</p>
      ${mine ? `<div class="de-me"><div><span>Ton score</span><b>${fmt(mine.score)}</b>${mine.newBest ? `<em class="de-best">MEILLEUR SCORE !</em>` : `<small>Record : ${fmt(mine.prev)}</small>`}</div><div><span>Zombies</span><b>${fmt(mine.zk)}</b></div>${!m.lvl ? `<div><span>Vagues</span><b>${m.waves}</b>${mine.waveBest ? `<em class="de-best">RECORD !</em>` : ""}</div>` : ""}</div>` : ""}
      ${mine?.first ? `<div class="de-first">⭐ Première victoire : +${fmt(mine.xp)} XP${mine.next && mine.next > m.lvl ? ` · niveau ${mine.next} débloqué !` : ""}${mine.unlockedInf ? " · MODE INFINI débloqué !" : ""}</div>` : m.won && mine ? `<div class="de-first muted">Niveau déjà terminé : pas de bonus de première victoire${mine.next ? ` · ton niveau suivant : ${mine.next}` : ""}</div>` : ""}
      ${rew}<table class="de-tab"><tr><th>Joueur</th><th>Score</th><th>Zombies</th></tr>${[...m.players].sort((a, b) => b.score - a.score).map(p => `<tr class="${p.sid === this.g.sid ? "me" : ""}"><td>${esc(p.name)}${p.newBest ? " 🏆" : ""}</td><td>${fmt(p.score)}</td><td>${fmt(p.zk)}</td></tr>`).join("")}</table>
      <button class="btn primary" id="dchBack">RETOUR AU SALON</button><div class="muted de-auto" id="dchAuto"></div></div>`;
    d.classList.remove("hidden"); if (document.pointerLockElement) document.exitPointerLock(); this.g.invOpen = true; this.g.onInventory?.(true);
    audio.zsfx?.(m.won ? "victory" : "defeat"); audio.zMusic?.setIntensity(0);
    let left = 25; const tick = () => { const a = $("dchAuto"); if (a) a.textContent = `Retour automatique dans ${left} s`; if (left-- <= 0) back(); };
    const back = () => { clearInterval(this.endTimer); d.classList.add("hidden"); this.g.invOpen = false; this.g.onMatchEnd?.(); };
    $("dchBack").onclick = back; tick(); this.endTimer = setInterval(tick, 1000);
  }

  dispose() {
    clearInterval(this.endTimer);
    for (const o of this.zs.values()) o.m.dispose(); this.zs.clear();
    for (const c of this.corpses) c.m.dispose(); this.corpses.length = 0;
    for (const o of this.meats.values()) o.mesh.removeFromParent(); this.meats.clear();
    for (const el of this.labels.values()) el.remove(); this.labels.clear();
    this.gore.clear(); this.arena.dispose();
    for (const k of ["hud", "score", "boss", "prompt", "bench", "end", "roid"]) this.dom[k]?.classList.add("hidden");
    this.dom.pops.innerHTML = ""; audio.zMusic?.stop(); audio.zAmbience?.stop();
  }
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
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); meatProto = g;
  }
  return meatProto.clone();
}
export { makeMeat };
