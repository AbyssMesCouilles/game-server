// Attrape-cochon, côté jeu : le cochon affiché, le portage, les gestes. Créé seulement quand on entre dans une partie de ce mode.
import * as THREE from "three";
import AC from "../../../shared/attrapeCochon.js";
import COCHONS from "../../../shared/cochons.js";
import { settings, keyLabel } from "../settings.js";
import { audio } from "../audio.js";
import { resetMotion, addMotion, sampleMotion } from "../motion.js";
import { Bete, prepareBete } from "./bete.js";
import { pose, finPose, avancePoses, oubliePoses } from "./poses.js";
import { Arene } from "./arene.js";
import { Hud } from "./hud.js";

const R = AC.REGLES, G = R.GESTES, A = AC.ACTE, V = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3(), F = new THREE.Vector3(), N = new THREE.Vector3(), O = new THREE.Vector3(), angle = (a, b) => { const d = (a - b) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
/** Avant la partie : on attend de savoir quel cochon court, et on charge le sien. */
export async function prepare(room) { for (let i = 0; i < 60 && !room.state.cochon?.id; i++) await new Promise(r => setTimeout(r, 50)); const id = room.state.cochon?.id || "cochon_pomme"; if (!await prepareBete(id)) await prepareBete("cochon_pomme"); }

export class CochonVue {
  constructor(g) {
    this.g = g; this.C = g.room.state.cochon; this.t0 = performance.now(); this.betes = new Map(); this.cd = {}; this.figeT = 0; this.boostT = 0; this.crispeT = 0; this.reprise = 0; this.libreA = 0; this.ruade = null; this.tard = 0; this.suite = ""; this.dureeCd = { prend: R.PREND.cd, plonge: G.plonge.cd, epaule: G.epaule.cd, tacle: 2000, bombe: G.bombe.cd };
    this.arene = new Arene(g, g.world.map.cochon, () => this.temps()); this.arene.joue = (s, at, k) => this.son(s, at, k); this.hud = new Hud(this); this.bete = this.faitBete(this.C.id); this.sac = null; this.portK = 0; this.ancien = ""; this.vit = new THREE.Vector3(); this.der = new THREE.Vector3();
    this.M = { state: this.C, char: { root: this.bete.root }, last: new THREE.Vector3() }; this.bete.root.position.set(this.C.x, this.C.y, this.C.z); resetMotion(this.M, this.C, performance.now()); g.skx = { ...g.skx, moveSpeed: 1, sprint: 1, jump: 1, slide: 1, slideCd: 1, climb: 1, accel: 1 };
    g.room.onMessage("c:ev", m => this.ev(m)); g.room.onMessage("c:sync", m => this.sync(m)); g.room.onMessage("c:manche", m => this.manche(m));
    g.room.onMessage("respawn", m => { if (m.sid === g.sid) { this.figeT = 0; this.boostT = 0; finPose(g.me); if (Number.isFinite(m.ry)) { g.yaw = m.ry; g.facing = m.ry; g.pitch = -.08; } } });
  }
  // ---------- petites lectures ----------
  get phase() { return this.g.room.state.phase; } get porteur() { return this.C.tenu; } get jePorte() { return !!this.C.tenu && this.C.tenu === this.g.sid; } get spectateur() { return !!this.g.room.state.players.get(this.g.sid)?.spec; }
  temps() { return performance.now() - this.t0; }
  char(sid) { return sid === this.g.sid ? this.g.me : this.g.remotes.get(sid)?.char; }
  nom(sid) { return this.g.room.state.players.get(sid)?.name || "?"; }
  nomCochon(id) { const n = COCHONS.sourceOf("bag", id)?.name || "Cochon"; return n[0].toUpperCase() + n.slice(1); }
  /** Chrono lissé entre deux envois. */
  garde(sid, now) { const j = this.C.joueurs.get(sid), L = this.gardes ||= new Map(); let o = L.get(sid); if (!o) L.set(sid, o = { v: 0, a: 0, t: now }); const b = (j?.garde || 0) * 100; if (b !== o.b) { o.b = b; o.t = now; } const tient = sid === this.C.tenu; return this.phase !== "live" ? b : Math.max(0, Math.min(R.GARDE, b + (tient ? 1 : -1) * Math.min(99, now - o.t) * (b || tient ? 1 : 0))); }
  son(s, at, k = .6, vol = 1) { const o = at ? this.g.spatial(at) : { vol: 1 }; audio.play("cochonJeu", { ...o, vol: o.vol * vol, s, k }); }
  attente(g, now) { const c = Math.max(this.cd[g] || 0, g === "plonge" ? this.cd.bombe || 0 : 0); return Math.max(0, Math.min(1, (c - now) / this.dureeCd[g])); }
  faitBete(id) { let b = this.betes.get(id); if (!b) { b = new Bete(this.g.scene, id); b.son = at => this.g.spatial(at); this.betes.set(id, b); } for (const [k, o] of this.betes) { o.root.visible = o === b; if (o !== b && k !== this.suite) { o.dispose(); this.betes.delete(k); } } return b; }
  async prevoit(id) { if (!id || this.betes.has(id)) return; this.suite = id; await prepareBete(id); if (this.mort || this.suite !== id || this.betes.has(id)) return; const b = new Bete(this.g.scene, id); b.son = at => this.g.spatial(at); b.root.visible = false; this.betes.set(id, b); this.g.renderer.compileAsync?.(b.root, this.g.camera, this.g.scene); }

  // ---------- messages ----------
  sync(m) { this.t0 = performance.now() - m.t; this.tard = m.tard; this.finPhase = performance.now() + m.in; if (m.phase === "countdown") this.annonce(m.id, m.manche, m.in); this.prevoit(m.suite); }
  annonce(id, n, ms) { const T = AC.TRAITS[id]; this.hud.carte(`MANCHE ${n}`, this.nomCochon(id), `${T?.nom} : ${T?.dit}`, Math.max(1200, ms - 300)); }
  manche(m) {
    this.t0 = performance.now() - m.t; this.finPhase = performance.now() + m.in; const g = this.g, me = m.sid === g.sid;
    if (m.phase === "countdown") { this.tard = 0; this.ruade = null; this.annonce(m.id, m.n, m.in); this.son("gong", null, .6, .6); }
    if (m.phase === "live") { g.banner("ATTRAPE-LE !", "", 1300); audio.play("notify"); this.son("gong", null, .6, .8); }
    if (m.phase === "fete") { this.ruade = null; this.boostT = 0; if (m.cause === "nul") g.banner("PERSONNE", "Le cochon gagne cette manche", 3600); else { g.banner(me ? "MANCHE GAGNÉE !" : `${this.net(m.gagnant)} GAGNE LA MANCHE`, m.cause === "temps" ? "au plus long câlin" : "quinze secondes de câlin", 4200); audio.play(me ? "jingleWin" : "unlock"); this.bete.cri("fier"); if (me) g.addTrauma(.25); } this.prevoit(m.suite); }
  }
  net(s) { return String(s).replace(/[<>&"]/g, "").toUpperCase(); }
  ev(m) {
    const g = this.g, c = m.s && m.s !== "cochon" ? this.char(m.s) : null, at = c?.root.position, moi = m.s === g.sid, now = performance.now(), B = this.bete; if (document.hidden && !["boost", "perd", "rate"].includes(m.k)) return;
    switch (m.k) {
      case "prend": case "vole": { this.ruade = null; this.boostT = 0; if (c) { finPose(c); this.son(m.k, at); g.fx.dust(W.copy(at).setY(at.y + .9), 4, 0xffd8e0, .5); } B.cri("surprise"); B.ecrV += 5;
        if (moi) { g.addTrauma(.2); g.slide = null; g.crouching = false; g.crouchOn = false; g.keys.delete(settings.binds.crouch); g.setSkating?.(false); g.me.cancelEmote?.(); this.hud.dire(m.k === "vole" ? `Tu l'as pris à ${this.nom(m.de)} !` : "Tu le tiens ! Garde-le 15 secondes"); } else if (m.de === g.sid) { this.hud.dire(`${this.nom(m.s)} te l'a arraché !`); g.addTrauma(.35); this.reprise = now + R.PORTEUR.repris; } else this.hud.dire(m.k === "vole" ? `${this.nom(m.s)} l'arrache à ${this.nom(m.de)}` : `${this.nom(m.s)} l'a attrapé`, 1600); break; }
      case "perd": { this.ruade = null; this.boostT = 0; this.libreA = now + R.EJECTE.libre; const p = { x: m.x, y: m.y, z: m.z, ry: B.root.rotation.y }; B.root.position.set(m.x, m.y, m.z); resetMotion(this.M, p, now); this.eject = { t: 0, x: m.x, y: m.y, z: m.z, v: m.v }; this.son("perd", B.root.position); B.cri("couine"); if (m.g === "tacle") this.son("coup", B.root.position);
        if (moi) { this.reprise = now + R.PORTEUR.repris; g.addTrauma(.3); this.hud.dire({ tacle: `${this.nom(m.par)} t'a fauché !`, epaule: `${this.nom(m.par)} te l'a fait lâcher !`, bombe: `${this.nom(m.par)} t'est tombé dessus !`, ruade: "Il s'est dégagé !" }[m.g] || "Il t'a échappé !"); } break; }
      case "geste": if (!c) break; if (m.g === "tire") { if (!m.on) finPose(c, "tire"); else pose(c, "tire", 6); break; } this.geste(c, m.g, at); break;
      case "rate": if (!c) break; if (moi) { this.figeT = Math.max(this.figeT, now + m.ms); if (m.g === "bombe") g.vel.y = Math.min(0, g.vel.y); } if (m.g === "plonge") { pose(c, "aplat", m.ms / 1000); this.son("aplat", at); g.fx.dust(at, 7, 0xe8ddd0, .8); } else if (m.g === "bombe") pose(c, "plante", m.ms / 1000); break;
      case "sonne": if (c) { this.son("coup", at); pose(c, "plante", m.ms / 1000); } if (moi) { this.figeT = now + m.ms; g.addTrauma(.3); } break;
      case "pousse": if (moi) { g.vel.x += m.x; g.vel.z += m.z; g.addTrauma(m.ok ? .1 : .28); if (m.ok) this.hud.dire("Bien tenu !", 900); else if (m.g === "plonge") this.hud.dire("Il te glisse des mains ! Encore un et tu le perds", 1500); } if (at) this.son(m.ok ? "pare" : m.g === "plonge" ? "glisse" : "epaule", at); B.ecrV += 6; B.cri(m.ok ? "contact" : "couine"); if (m.par === g.sid) this.hud.dire("Presque ! Sa prise est faible, recommence", 1500); break;
      case "choc": V.set(m.x, m.y + .1, m.z); this.son("choc", V); g.fx.dust(V, 14, 0xe8ddd0, 1.1); { const d = g.pos.distanceTo(V); if (d < 9) g.addTrauma(.45 * (1 - d / 9)); } break;
      case "ruade": this.ruade = { t0: now, t: now + m.in, d: m.d }; B.ruade(m.d, m.in / 1000); if (at) this.son("ruade", at); break;
      case "ruadeFin": this.ruade = null; B.ruadeFin(m.ok); if (at) this.son(m.ok ? "pare" : "coup", at); if (moi) { const v = m.ok ? R.RUADE.pousseParee : R.RUADE.pousse, y = g.facing ?? g.yaw; g.vel.x += Math.cos(y) * -m.d * v; g.vel.z -= Math.sin(y) * -m.d * v; g.addTrauma(m.ok ? .08 : .26); this.hud.dire(m.ok ? "Bien serré !" : "Il rue ! Serre juste avant le coup", 1100); } break;
      case "crispe": this.crispeT = now + m.ms; this.hud.dire("Trop tôt : tes mains se crispent", 800); this.son("serre", null, .5, .6); break;
      case "boost": this.arene.prend(m.i); if (moi) { this.boostT = now + R.BOOST.ms; g.addTrauma(.2); this.hud.dire("À FOND ! Il panique !", 1400); } B.cri("panique"); break;
      case "bacon": this.hud.dire(moi ? "Il a vu le bacon ! Éloigne-toi !" : "Il a vu le bacon !", 1700); B.cri("surprise"); break;
      case "tremplin": if (!moi) this.arene.saute(m.i); break;
      case "manie": if (m.x === "fumee") for (let i = 0; i < 4; i++) g.fx.dust(W.copy(B.root.position).add(V.set((i % 2 - .5) * .8, .4 + i * .15, (i >> 1) - .5)), 7, 0xe6e9ee, 1.7); break;
      case "surprise": B.cri("surprise"); break;
      case "poof": V.set(m.x, m.y + .3, m.z); g.fx.poof(V); B.root.position.copy(V); resetMotion(this.M, { x: m.x, y: m.y, z: m.z, ry: 0 }, now); this.eject = null; break;
      case "tard": this.tard = 1; this.hud.dire("Le cochon s'habitue : il se laisse porter plus vite", 3200); break;
    }
  }
  geste(c, g, at) { if (g === "plonge") { pose(c, "plonge", .75); this.son("plonge", at); } else if (g === "epaule") { pose(c, "epaule", .42); this.son("plonge", at, .5, .6); } else if (g === "bombe") { pose(c, "bombe", 1.7); this.son("chute", at); } }

  // ---------- touches ----------
  libre(now) { const g = this.g; return this.phase === "live" && !g.dead && g.downT <= 0 && now >= this.figeT && !g.mantle && !g.climb; }
  envoie(m) { this.g.sendState(true); this.g.room.send("c:g", m); }
  key(c) {
    const g = this.g, b = a => g.bound(a, c), now = performance.now(); if (this.spectateur) return false;
    if (b("crouch")) { if (this.jePorte || now < this.figeT) { g.keys.delete(c); return true; } if (g.anim === "sprint" && g.onGround && !g.slide && g.slideCd <= 0) this.cd.tacle = now + 1200; return false; }
    if (b("jump")) { if (now < this.figeT) return true; if (this.jePorte && !g.onGround && g.ledge && !g.ledge.vault) return true; return false; }
    if (b("attack")) { if (this.jePorte) this.serre(now); else if (this.libre(now)) { const q = this.vers(); if (q && !this.C.tenu && q.d < R.PREND.r && Math.abs(q.dy) < 1.3 && now >= (this.cd.prend || 0) && now > this.reprise) this.prend(now); else { const r = (this.cd.plonge || 0) - now; if (r > 0 && r < 220) { clearTimeout(this.tampon); this.tampon = setTimeout(() => { const t = performance.now(); if (!this.jePorte && this.libre(t)) this.plonge(t); }, r + 5); } else this.plonge(now); } } return true; } // clic : attrape s'il est à portée, plonge sinon ; un clic un peu trop tôt part dès que possible
    if (b("kick") || b("aim")) { if (!this.jePorte && this.libre(now)) this.epaule(now); return true; }
    if (b("interact")) { if (this.jePorte) this.serre(now); else if (this.libre(now)) this.prend(now); return true; }
    if (b("emote")) return this.jePorte || this.phase === "live";
    return ["jetpack", "skate", "prone", "cover", "parry", "throw", "inspect", "drop", "heal", "reload", "inventory", "zoom", "worldMap", "slot1", "slot2", "slot3", "slot4", "slot5"].some(b);
  }
  up(c) { if (this.tire && this.g.bound("interact", c)) { this.tire = false; this.g.room.send("c:g", { g: "tire", on: 0 }); finPose(this.g.me, "tire"); } }
  serre(now) { if (now < this.crispeT || now < (this.cd.serre || 0)) return; this.cd.serre = now + R.SERRE.cd; this.envoie({ g: "serre" }); this.son("serre", null, .5, .5); this.bete.ecrV -= 2; }
  /** Où est le cochon affiché par rapport à moi : distance en plan, hauteur, direction. */
  vers() { const p = this.C.tenu ? this.char(this.C.tenu)?.root.position : this.bete.root.position, g = this.g; if (!p) return null; const dx = p.x - g.pos.x, dz = p.z - g.pos.z; return { d: Math.hypot(dx, dz), dy: p.y - g.pos.y, ry: Math.atan2(dx, dz) }; }
  /** Direction du geste : la caméra, doucement attirée par le cochon s'il est dans l'axe. */
  cap(max) { const g = this.g, q = this.vers(); let y = g.yaw; if (q && q.d < max && Math.abs(q.dy) < 1.6) { const e = angle(q.ry, y); if (Math.abs(e) < .55) y += e * .85; } return y; }
  elan(D, y) { const g = this.g; g.slide = null; g.crouching = false; g.setSkating?.(false); g.me.cancelEmote?.(); g.dash = { t: 0, dur: D.dur / 1000, dist: D.dist, dir: new THREE.Vector3(Math.sin(y), 0, Math.cos(y)) }; g.facing = y; }
  plonge(now) {
    const g = this.g, sous = g.onGround ? 0 : g.pos.y - g.groundAt(g.pos, g.pos.y + .1).y;
    if (!g.onGround && sous > G.bombe.sol && now >= (this.cd.bombe || 0)) { this.cd.bombe = now + G.bombe.cd; this.bombe = { t: now, y: g.pos.y }; g.vel.set(0, G.bombe.vy, 0); g.dash = null; this.geste(g.me, "bombe", g.me.root.position); return this.envoie({ g: "bombe", ry: g.yaw }); }
    if (now < (this.cd.plonge || 0)) return; this.cd.plonge = now + G.plonge.cd; const y = this.cap(6); this.elan(G.plonge, y); if (g.onGround) { g.vel.y = G.plonge.haut; g.onGround = false; } this.geste(g.me, "plonge", g.me.root.position); g.addTrauma(.08); this.envoie({ g: "plonge", ry: y });
  }
  epaule(now) { if (now < (this.cd.epaule || 0)) return; this.cd.epaule = now + G.epaule.cd; const y = this.cap(4); this.elan(G.epaule, y); this.geste(this.g.me, "epaule", this.g.me.root.position); this.envoie({ g: "epaule", ry: y }); }
  prend(now) {
    const q = this.vers(); if (!q) return; if (this.C.tenu) { if (q.d < G.tire.r + .1 && now >= (this.cd.prend || 0)) { this.cd.prend = now + R.PREND.cd; this.tire = true; pose(this.g.me, "tire", 6); this.envoie({ g: "tire", on: 1, ry: q.ry }); this.son("serre", null, .5, .5); } return; }
    if (now < (this.cd.prend || 0) || now < this.reprise) return; this.cd.prend = now + R.PREND.cd; this.envoie({ g: "prend", ry: q.d < 2.4 ? this.cap(2.6) : this.g.yaw }); if (q.d > R.PREND.r) { this.g.me.punch?.(); this.son("plonge", null, .3, .35); }
  }
  invite() { const q = this.vers(); if (!q || this.jePorte || this.spectateur || Math.abs(q.dy) > 1.3) return ""; const k = `<kbd>${keyLabel(settings.binds[this.C.tenu ? "interact" : "attack"])}</kbd>`; return !this.C.tenu ? q.d < R.PREND.r + .1 && performance.now() > this.reprise ? k + "Attraper" : "" : q.d < G.tire.r + .1 && !this.tire ? k + "Maintiens pour tirer" : this.tire ? "TIRE !" : ""; }

  // ---------- physique du joueur local ----------
  vitesse() {
    const now = performance.now(); if (this.spectateur) return 1; if (now < this.figeT || this.phase === "countdown") return 0; if (this.phase !== "live") return 1;
    if (this.jePorte) return AC.allurePorteur({ id: this.C.id, boost: now < this.boostT, tire: !!this.C.tire, tard: !!this.tard, n: this.C.joueurs.size }); return this.C.tire === this.g.sid ? G.tire.k : 1;
  }
  champ() { const now = performance.now(), v = now < this.boostT && this.jePorte ? 11 : this.phase === "countdown" ? -11 * Math.min(1, Math.max(0, (this.finPhase - now - 500) / 1200)) : 0; return v; }
  pas(dt) {
    const g = this.g, now = performance.now(); if (this.spectateur || g.dead) return; if (this.phase === "countdown") return;
    if (now < this.figeT && g.onGround) { const k = Math.max(0, 1 - dt * 9); g.vel.x *= k; g.vel.z *= k; g.slide = null; }
    if (this.jePorte && g.slide) { g.slide = null; g.crouching = false; }
    if (this.jePorte && !g.onGround && now < this.boostT) { /* en boost, l'élan est gardé en l'air */ }
    if (this.bombe) { if (g.onGround || now - this.bombe.t > 1500) { const b = this.bombe; this.bombe = null; g.sendState(true); g.room.send("c:g", { g: "choc" }); this.figeT = Math.max(this.figeT, now + 260); if (b.y - g.pos.y < 1) finPose(g.me); } else { g.vel.x *= .9; g.vel.z *= .9; g.vel.y = Math.min(g.vel.y, G.bombe.vy); } }
    const i = this.arene.pas(dt); if (i >= 0) { this.bombe = null; g.sendState(true); g.room.send("c:t", { i }); }
  }

  // ---------- image ----------
  update(dt) {
    const g = this.g, C = this.C, now = performance.now(); if (C.id && C.id !== this.bete.id && (this.betes.has(C.id) || !this.attendu)) { if (this.betes.has(C.id)) { const p = this.bete.root.position.clone(); this.bete = this.faitBete(C.id); this.bete.root.position.copy(p); this.M.char.root = this.bete.root; } else { this.attendu = C.id; prepareBete(C.id).then(() => { this.attendu = ""; if (!this.mort && C.id !== this.bete.id) { this.bete = this.faitBete(C.id); this.M.char.root = this.bete.root; } }); } }
    const B = this.bete, r = B.root, tenu = C.tenu, h = tenu && this.char(tenu);
    if (tenu !== this.ancien) { if (!tenu && !this.eject) { resetMotion(this.M, { x: r.position.x, y: r.position.y, z: r.position.z, ry: r.rotation.y }, now); } if (tenu) { this.eject = null; this.der.copy(r.position); this.portK = 0; } this.ancien = tenu; if (this.tire && !tenu) this.up(settings.binds.interact); }
    B.peur(C.peur / 100); const fete = C.acte === A.fete && this.phase !== "live"; let v = 0, vy = 0;
    if (h) { // dans les bras du porteur affiché
      B.acte(A.tenu); this.portK = Math.min(1, this.portK + dt * 6); const ry = h.root.rotation.y, p = h.root.position; { const s = Math.sin(ry), c = Math.cos(ry); O.set(p.x + s * .38 - c * .13, p.y + 1.03, p.z + c * .38 + s * .13); } /* un peu vers la droite : on voit sa tête par-dessus l'épaule */ if (fete) { O.set(p.x + Math.sin(ry) * .1, p.y + 1.92 + Math.abs(Math.sin(now / 190)) * .07, p.z + Math.cos(ry) * .1); } const k = this.portK * this.portK * (3 - 2 * this.portK); r.position.lerpVectors(this.der, O, k); r.rotation.set(0, r.rotation.y + angle(ry - (fete ? 0 : .42), r.rotation.y) * Math.min(1, dt * 18 + (k >= 1 ? .5 : 0)), 0);
      const t = C.tire && this.char(C.tire); B.etire(t ? .5 + .5 * Math.sin(now / 70) * .4 + .2 : 0); if (t) r.position.lerp(W.copy(t.root.position).setY(O.y), .1 + Math.sin(now / 85) * .03);
      B.update(dt, 0, 0, g.camera.position.distanceTo(r.position) > 25); this.mains(h); if (t) this.mains(t);
    } else {
      const M = this.M; if (this.eject) { const e = this.eject; e.t += dt; const gr = 22 * (g.gravK || 1), t = e.t; V.set(e.x + e.v[0] * t, e.y + e.v[1] * t - gr * t * t / 2, e.z + e.v[2] * t); if (C.ts !== this.ts) addMotion(M, C, now); if (t > .15) { const ry = sampleMotion(M, now, dt, W); const k = Math.min(1, (t - .15) / .2); V.lerp(W, k); if (k >= 1) this.eject = null; } this.bouge(r, dt); v = Math.hypot(e.v[0], e.v[2]); vy = e.v[1] - gr * t; B.acte(A.lance); }
      else { if (C.ts !== this.ts && M.lastTs !== C.ts) addMotion(M, C, now); const ry = sampleMotion(M, now, dt, V); this.bouge(r, dt); v = Math.hypot(this.vit.x, this.vit.z); vy = this.vit.y; r.rotation.y += angle(ry, r.rotation.y) * Math.min(1, dt * 16); B.acte(C.acte); } this.ts = C.ts;
      B.etire(0); if (C.acte === A.derape) B.s = angle(Math.atan2(this.vit.x, this.vit.z), r.rotation.y) > 0 ? -1 : 1; B.update(dt, v, vy, g.camera.position.distanceTo(r.position) > 25); this.bruits(dt, v, C.acte);
    }
    avancePoses(dt); const now2 = now; if (this.tire && (C.tire !== g.sid) && now2 > (this.tireT || (this.tireT = now2 + 700))) { this.tire = false; finPose(g.me, "tire"); } if (!this.tire) this.tireT = 0;
    this.arene.boosts(C.boosts, this.jePorte); this.arene.update(dt); this.hud.update(now); // dernières secondes : un tic pour tout le monde
    if (tenu && this.phase === "live") { const s = Math.ceil((R.GARDE - this.garde(tenu, now)) / 1000); if (s <= 3 && s !== this.ticS) this.son("tic"); this.ticS = s; } else this.ticS = 9;
  }
  /** Position affichée et vitesse lissée. */
  bouge(r, dt) { if (dt > 0) { W.subVectors(V, r.position).divideScalar(dt); if (W.lengthSq() < 900) this.vit.lerp(W, Math.min(1, dt * 14)); } r.position.copy(V); }
  bruits(dt, v, acte) {
    const g = this.g, p = this.bete.root.position; if (acte === A.galope || acte === A.trotte) { this.sab = (this.sab || 0) + v * dt; if (this.sab > .55) { this.sab = 0; this.son("sabots", p, Math.min(1, v / 9)); if (v > 7) g.fx.dust(W.copy(p), 1, 0xe6dccb, .4); } }
    if (acte !== this.bruit) { if (acte === A.moulin) { this.son("moulin", p); } if (acte === A.derape) { this.son("derape", p); g.fx.dust(W.copy(p), 5, 0xe6dccb, .6); } this.bruit = acte; } if (acte === A.moulin && Math.random() < dt * 22) g.fx.dust(W.copy(p), 1, 0xe6dccb, .5);
  }
  /** Les deux mains sur ses flancs. */
  mains(c) { if (!c?.bones?.LeftHand || c.ragdoll || c.root.visible === false && c !== this.g.me) return; c.posee = true; c.root.updateMatrixWorld(true); for (const s of ["Left", "Right"]) { const moi = c === this.char(this.C.tenu); this.bete.prises(moi ? s : s === "Left" ? "Right" : "Left", P, F, N); if (!moi) F.set(P.x - c.root.position.x, 0, P.z - c.root.position.z).normalize(); c.handTo(s, P, F, N, null, 1); } }
  /** Flèche vers le cochon quand il est hors de l'écran ou loin. */
  fleche() {
    if (this.jePorte || this.phase !== "live") return null; const g = this.g, p = this.bete.root.position, w = innerWidth, h = innerHeight; V.copy(p).setY(p.y + .9); const d = g.camera.position.distanceTo(V); V.project(g.camera); const der = V.z > 1; let x = V.x, y = V.y; if (der) { x = -x; y = -y; } if (!der && Math.abs(x) < .86 && Math.abs(y) < .8) return null; const k = Math.max(Math.abs(x) / .84, Math.abs(y) / .72) || 1; x /= k; y /= k; return { x: (x + 1) / 2 * w, y: (1 - y) / 2 * h, a: Math.atan2(x * w, y * h), d };
  }
  finMatch(m) {
    const g = this.g, me = m.sid === g.sid, B = m.board || [], max = (k, min) => { let b = null; for (const j of B) if (j[k] >= min && (!b || j[k] > b[k])) b = j; return b; }, e = s => String(s).replace(/[<>&"]/g, "");
    const prix = B.length > 1 ? [["Câlin interminable", "tenu", 10, v => v + " s"], ["Pickpocket", "vols", 2, v => v + " vols"], ["Ventre à terre", "rates", 3, v => v + " plongeons dans le vide"], ["Rodéo", "ruades", 3, v => v + " ruades matées"], ["Permis de conduire", "boosts", 2, v => v + " boosts"]].map(([t, k, n, f]) => { const j = max(k, n); return j ? `<b>${t}</b> : ${e(j.name)} (${f(j[k])})` : ""; }).filter(Boolean).join(" · ") : "";
    audio.play(me ? "jingleWin" : "jingleLose"); if (me) audio.announce("Victoire !"); g.showEndCard({ kicker: "ATTRAPE-COCHON", title: m.forfeit ? "LES AUTRES ONT FUI" : me ? "ROI DU COCHON !" : `${e(m.winner).toUpperCase()} GAGNE`, won: me, sub: prix, order: B.map(j => j.name), extra: ["Manches", n => B.find(j => j.name === n)?.manches ?? "—"] });
  }
  dispose() { clearTimeout(this.tampon); this.mort = true; oubliePoses(); this.hud.dispose(); this.arene.dispose(); for (const b of this.betes.values()) b.dispose(); this.betes.clear(); }
}
