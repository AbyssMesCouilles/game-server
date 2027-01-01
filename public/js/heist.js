import { RoomSight } from "./sight.js";
// Mode BRAQUAGE (côté joueur) : gardes, jauges de vision, invites, butin et sac, crosse, étranglement, objets lancés, caméras, lasers, alarme.
// Le serveur (src/heist.js) décide de tout ; ici on affiche, on devine un peu pour que ce soit immédiat, et on envoie les gestes du joueur.
import * as THREE from "three";
import H from "../../shared/heist.js";
import { Character, useCast } from "./character.js";
import { initCast, releaseCast } from "./heistCast.js";
import { GardesLot } from "./gardesLot.js";
import { POSES, play, placeDuo, holdProp, POSE_PROPS } from "./heistPose.js";
import { PROPS, PROP_MAT, PROP_SEUL } from "./heistProps.js";
import { PropLot } from "./propLot.js";
import { HeistSound } from "./heistSound.js";
import { HeistPlan } from "./heistPlan.js";
import { HeistEnd } from "./heistEnd.js";
import { audio } from "./audio.js";
import { postfx } from "./postfx.js";
import { settings, keyLabel } from "./settings.js";
import { page, style, classe, texte } from "./ecrits.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const el = (cls, html = "", tag = "div") => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const RETARD = 170; // les gardes sont affichés avec ce retard (ms) ; le serveur en tient compte pour les tirs
const MOUV = new Set(["idle", "walk", "run"]);
const ARME = { pistol: "pistol", rifle: "ar", baton: "baton", none: "" };
const DIT = {
  vu: ["Hein ? Qui va là ?", "C'était quoi, ça ?", "J'ai vu quelque chose bouger…", "Il y a quelqu'un ?", "Je rêve ou… ?", "Oh ? Montre-toi !", "C'est encore toi, Marcel ?", "Les visites, c'est fini !", "Y a une ombre, là…"],
  bruit: ["T'as entendu ?", "Des pas ?", "C'est quoi ce bruit ?", "Quelqu'un marche là…", "Chut. J'écoute.", "Ça grince, ici ?", "Allô ? Y a quelqu'un ?"],
  objet: ["Ça venait de là-bas.", "Je vais voir.", "Qui a encore cassé un truc ?", "Pas encore ce chat…", "Bougez pas, je vérifie.", "Si c'est une blague…", "Encore pour ma pomme."],
  rien: ["Rien. Sûrement un rat.", "Faut que je dorme plus.", "Je me fais des films.", "Bon… on reprend.", "Foutue tuyauterie.", "Personne. Dommage, j'avais préparé une phrase.", "Je n'écrirai pas ça dans le rapport.", "Les vieux murs, ça travaille."],
  corps: ["Hé… ça va, toi ?", "Il dort ou quoi ?", "C'est qui, par terre ?", "Oh ! Relève-toi !", "Attends… qu'est-ce qu'il a ?"],
};
const CRI = {
  vu: ["Halte !", "Plus un geste !", "Intrus !", "Les mains en l'air !", "Toi, là ! Stop !"], corps: ["Il ne respire plus !", "On a un homme à terre !", "Alerte ! Un corps !"],
  temoin: ["Non ! Ils l'ont eu !", "Attaque ! Attaque !", "Lâche-le !"], touche: ["Aïe ! On me tire dessus !", "Je suis touché !"],
};
CRI.saisie = CRI.temoin;
export const CAUSES = { vu: "Un garde t'a repéré", corps: "Un corps a été découvert", temoin: "Un collègue a tout vu", saisie: "Un collègue a tout vu", touche: "Un garde blessé a donné l'alarme", degage: "Le garde s'est dégagé", camera: "Une caméra vous a filmés", laser: "Deux lasers franchis" };
const POSE_ACTION = { butin: "sac", serrure: "crochet", poste: "clavier", corps: "porter", badge: "sac", cacher: "porter" };
initCast(useCast);
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), UN = new THREE.Vector3(1, 1, 1), AXE = new THREE.Vector3(0, 1, 0);

/** Forme d'un objet (butin, objet à lancer) : première version trouvée dans heistProps.js, sinon une petite caisse. */
const formes = new Map();
export function forme(...noms) {
  const k = noms[0]; if (formes.has(k)) return formes.get(k); let p = null;
  for (const n of noms) if (PROPS[n]) { try { p = PROPS[n](); } catch (e) { console.warn("objet", n, e.message); } if (p) break; }
  if (!p) { const g = new THREE.BoxGeometry(0.3, 0.2, 0.2); g.translate(0, 0.1, 0); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.75), 3)); p = { geometry: g, taille: 0.3 }; }
  formes.set(k, p); return p;
}
const ALIAS = { liasse: ["liasses"], caisse: ["caisse"], palette: ["palette"], lingot: ["lingots"], tableau: ["tableau", "toile"], disque: ["disque", "disquedur"], dossier: ["dossier"], plan: ["plan", "dossier"], serveur: ["serveur", "disque"], passeport: ["passeport", "dossier"], puce: ["puce"], bobine: ["bobine"], violon: ["violon", "statuette"], relique: ["relique", "statuette"], carte: ["parchemin"], cristal: ["cristal", "diamant"], uranium: ["uranium", "fiole"], trophee: ["trophee", "statuette"], epice: ["epice", "fiole"], livre: ["livre", "dossier"], masque: ["masque", "statuette"], prototype: ["prototype", "disque"], vin: ["vin", "bouteille"], bouteille: ["bouteille"], verre: ["verre", "tasse"], assiette: ["assiette", "tasse"], cle: ["molette"], balle: ["balleGolf"], fruit: ["fruit", "pomme", "balle"], brique: ["brique"], reveil: ["reveil"], douille: ["douilles"] };
/** Petites pièces un peu agrandies : on doit les reconnaître à 5 m. */
const ECHELLE = { montre: 1.6, diamant: 1.3, disque: 1.5, fiole: 1.3, balle: 1.5, douille: 1.3, passeport: 1.2, puce: 1.2 };
export const formeDe = k => forme(...(ALIAS[k] || [k]), k);

export class HeistView {
  constructor(game) {
    Object.assign(this, { g: game, room: game.room, sid: game.sid, map: game.world.map, D: game.world.map.heist, scene: game.scene, phase: "attente", off: null, guards: [], see: new Map(), prises: new Map(), holds: new Map(), porte: new Map(), objs: new Map(), mes: [], locks: new Map(), badge: false, reserve: 0, vols: [], ondes: [], total: 0, crew: {}, tension: 0, camOff: 0, noise: 0, hudAt: 0, cible: null, tmpT: 0 });
    this.sight = new RoomSight(this.map, game.world.doors);
    this.frustum = new THREE.Frustum();
    this.bounds = new THREE.Sphere();
    this.root = new THREE.Group(); this.scene.add(this.root); this.son = new HeistSound(game);
    document.body.classList.add("heist"); this.ui(); this.poserDecor(); this.bind();
    this.plan = new HeistPlan(this); this.fin = null;
  }
  /** Plan ou écran de fin affiché : la souris reste libre, seul le menu Échap passe devant. */
  get ecran() { return !!this.plan?.actif || !!this.fin; }
  get now() { return performance.now(); }
  /** Heure du serveur (ms depuis la création du lieu). */
  temps() { return this.off == null ? 0 : performance.now() - this.off; }
  moi() { return this.crew[this.sid]; }
  a(id) { return !!this.moi()?.at?.includes(id); }

  // ---------- écran ----------
  ui() {
    const R = this.dom = el("h-hud"); R.innerHTML = `<canvas class="h-cv"></canvas><div class="h-vignette"></div><div class="h-top"><b class="h-lieu"></b><div class="h-but"><i></i><span class="h-n">0</span><em class="h-v">0 €</em></div><div class="h-temps"></div></div>
      <div class="h-equipe"></div><div class="h-invite hidden"><kbd></kbd><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/></svg><div><b></b><small></small></div></div>
      <div class="h-discret"><div class="h-d-oeil"><i></i><u></u></div><div class="h-d-bruit"><i></i><u></u></div></div><div class="h-sac"></div><div class="h-msg hidden"></div>
      <div class="h-prise hidden"><div class="h-p-titre">ÉTRANGLE-LE EN SILENCE</div><div class="h-p-barre"><i class="g">IL S'ENDORT</i><i class="d">IL T'ÉCHAPPE</i><u></u></div><div class="h-p-touche"><kbd></kbd><span>Martèle la touche&nbsp;!</span></div></div><div class="h-alarme hidden"><b>ALARME</b><span></span></div>`;
    document.getElementById("hud")?.appendChild(R) || document.body.appendChild(R); const q = s => R.querySelector(s);
    this.cv = q(".h-cv"); this.cx = this.cv.getContext("2d"); this.E = { lieu: q(".h-lieu"), n: q(".h-n"), v: q(".h-v"), t: q(".h-temps"), eq: q(".h-equipe"), inv: q(".h-invite"), invK: q(".h-invite kbd"), invB: q(".h-invite b"), invS: q(".h-invite small"), cer: q(".h-invite circle"), oeil: q(".h-d-oeil"), bruit: q(".h-d-bruit"), sac: q(".h-sac"), msg: q(".h-msg"), prise: q(".h-prise"), barre: q(".h-p-barre u"), touche: q(".h-p-touche"), pk: q(".h-p-touche kbd"), al: q(".h-alarme"), vig: q(".h-vignette") };
    this.E.lieu.textContent = this.map.name; this.taille = () => { const k = this.kx = Math.min(1.5, devicePixelRatio || 1); this.cv.width = innerWidth * k; this.cv.height = innerHeight * k; }; this.taille(); addEventListener("resize", this.taille);
  }
  dire(text, ms = 2600, cls = "") { const m = this.E.msg; m.className = "h-msg " + cls; m.innerHTML = text; void m.offsetWidth; m.classList.add("on"); clearTimeout(this.msgT); this.msgT = setTimeout(() => m.classList.remove("on"), ms); }

  // ---------- décor propre au mode : butin, objets, caméras, lasers ----------
  poserDecor() {
    const D = this.D, par = new Map(), add = (o, k, p, ry) => { const f = formeDe(k); let G = par.get(k); if (!G) par.set(k, G = { f, l: [] }); G.l.push({ o, p, ry }); };
    this.loot = D.butin.map((b, i) => ({ i, k: b.k, p: b.p, ry: b.ry || 0, v: b.v || H.BUTIN[b.k].v, on: 0, s: 1 })); for (const l of this.loot) add(l, l.k, l.p, l.ry);
    this.lots = []; if (this.loot.length) { let n = 0; for (const G of par.values()) n += G.f.geometry.attributes.position.count * G.l.length; const m = new PropLot(n, PROP_MAT); m.receiveShadow = true; for (const l of this.loot) l.mesh = m; this.root.add(m); this.lots.push(m); }
    this.objLot = null; for (const l of this.loot) this.poserButin(l);
    const cams = D.cameras || [], corps = new THREE.BoxGeometry(0.16, 0.15, 0.34); corps.translate(0, 0, 0.12); const boite = new THREE.MeshLambertMaterial({ color: 0xe4e8ea }); this.camM = new THREE.InstancedMesh(corps, boite, Math.max(1, cams.length)); this.camM.frustumCulled = false; this.root.add(this.camM);
    const cone = new THREE.ConeGeometry(Math.tan(H.CAMERA.angle) * 7, 7, 20, 1, true); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, 3.5); this.coneMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); this.camC = new THREE.InstancedMesh(cone, this.coneMat, Math.max(1, cams.length)); this.camC.frustumCulled = false; this.root.add(this.camC); this.camC.setColorAt(0, new THREE.Color(1, 1, 1));
    this.cams = cams.map((c, i) => ({ c, i, on: false, see: 0, tir: 0 }));
    const L = D.lasers || [], fil = new THREE.CylinderGeometry(0.012, 0.012, 1, 6); fil.rotateX(Math.PI / 2); this.lasM = new THREE.InstancedMesh(fil, new THREE.MeshBasicMaterial({ color: 0xff2a35 }), Math.max(1, L.length)); this.lasM.frustumCulled = false; this.root.add(this.lasM);
    this.lasers = L.map((l, i) => ({ l, i, on: false, off: 0, a: new THREE.Vector3(...l.a), b: new THREE.Vector3(...l.b) })); for (let i = 0; i < Math.max(1, L.length); i++) this.lasM.setMatrixAt(i, ZERO); for (let i = 0; i < Math.max(1, cams.length); i++) { this.camM.setMatrixAt(i, ZERO); this.camC.setMatrixAt(i, ZERO); }
    const cq = new THREE.SphereGeometry(0.152, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56); cq.scale(1, 0.95, 1.12); this.casM = new THREE.InstancedMesh(cq, new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.45, metalness: 0.3 }), 64); this.casM.count = 0; this.casM.frustumCulled = false; this.root.add(this.casM);
    this.sac = new THREE.Mesh(forme("sac", "sacvide", "sac_vide").geometry, PROP_SEUL); this.sac.visible = false; this.root.add(this.sac);
    this.arc = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffe28a, dashSize: 0.2, gapSize: 0.1, transparent: true, opacity: 0.95, depthWrite: false })); this.arc.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(170 * 3), 3)); this.arc.frustumCulled = false; this.arc.visible = false; this.arc.renderOrder = 4; this.root.add(this.arc);
    this.rond = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); this.rond.rotation.x = -Math.PI / 2; this.rond.visible = false; this.rond.renderOrder = 4; this.root.add(this.rond);
    this.cible3 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.8, depthWrite: false })); this.cible3.visible = false; this.root.add(this.cible3);
  }
  poserButin(l) { const s = l.on === 1 ? l.s : 0; if (s <= 0) l.mesh.retirer(l.i); else l.mesh.poser(l.i, formeDe(l.k).geometry, M4.compose(V.set(...l.p), Q.setFromAxisAngle(AXE, l.ry), V2.setScalar(s * (ECHELLE[l.k] || 1)))); }
  /** Objets à lancer posés dans le lieu : seuls ceux qui changent sont réécrits. */
  poserObjets() {
    if (!this.objLot) { if (!this.objs.size) return; let n = 20000; for (const o of this.objs.values()) n += formeDe(o.k).geometry.attributes.position.count; this.objLot = new PropLot(n, PROP_MAT); this.root.add(this.objLot); }
    const m = this.objLot; for (const id of [...m.slots.keys()]) if (!this.objs.has(id)) m.retirer(id);
    for (const o of this.objs.values()) m.poser(o.id, formeDe(o.k).geometry, M4.compose(V.set(...o.p), Q.setFromAxisAngle(AXE, o.id * 1.7), V2.setScalar(ECHELLE[o.k] || 1)));
  }

  // ---------- messages du serveur ----------
  bind() {
    const on = (k, f) => this.room.onMessage(k, m => { if (this.mort) return; try { f(m); } catch (e) { console.error("braquage", k, e); } });
    // h:crew : relu un peu plus tard, les noms des nouveaux arrivent juste après
    on("h:init", m => this.init(m)); on("h:crew", c => { this.crew = c; const f = () => { if (this.mort) return; this.plan.equipe(); this.equipe(); }; f(); clearTimeout(this.eqT); this.eqT = setTimeout(f, 600); }); on("h:ammo", n => { this.reserve = n; }); on("h:objs", l => { this.mes = l; this.poches(); });
    on("h:s", s => this.etat(s)); on("h:see", l => { this.see.clear(); for (let i = 0; i < l.length; i += 2) this.see.set(l[i], l[i + 1] / 100); });
    on("h:go", m => this.go(m)); on("h:e", e => this.ev(e)); on("h:alarme", m => this.alarme(m)); on("h:no", t => { this.dire(esc(t), 2200, "non"); audio.play("error", { vol: 0.5 }); });
    on("h:obj", o => { if (o.length === 1) this.objs.delete(o[0]); else this.objs.set(o[0], { id: o[0], k: o[1], p: o.slice(2, 5) }); this.poserObjets(); }); on("h:pris", m => this.son.pris(m.k, this.lieuDe(m.s)));
    on("h:swing", m => { if (m.s !== this.sid) this.pose(this.charDe(m.s), "crosse"); }); on("h:grabno", () => audio.play("error", { vol: 0.4 }));
    on("h:prise", m => this.saisir(m)); on("h:force", ([s, v]) => { const P = this.prises.get(s); if (P) P.srv = v / 200; }); on("h:fin", m => this.lacher(m));
    on("h:hold", m => this.tenir(m)); on("h:lance", m => this.lancer(m)); on("h:marque", ([i, ms, s]) => { const G = this.guards[i]; if (G) { G.mark = this.now + ms; this.son.bip(1); if (s !== this.sid) this.dire(`${esc(this.nomDe(s))} a marqué un garde`, 1300, "petit"); } });
    on("h:fini", m => this.finir(m)); on("h:perkok", id => this.fin?.choisi(id)); on("h:votes", m => this.fin?.votes(m)); on("h:suite", m => { this.parti = true; this.g.onEncore?.(m.id); });
  }
  nomDe(s) { return this.room.state.players.get(s)?.name || "Un complice"; }
  charDe(s) { return s === this.sid ? this.g.me : this.g.remotes.get(s)?.char; }
  lieuDe(s) { return s === this.sid ? this.g.pos : this.g.remotes.get(s)?.char.root.position; }
  init(m) {
    this.m = m; this.dom.classList.toggle("spec", this.spec()); this.off = this.now - m.t; this.crew = m.crew; this.badge = !!m.badge; this.reserve = m.reserve; this.mes = m.objsMe || []; this.debut = this.now - m.since; this.d = m.d; this.P = H.params(m.d); this.fini = false;
    for (const G of this.guards) this.oter(G); this.guards = m.guards.map((q, i) => ({ i, look: q.l, seed: q.s, arme: q.w, casque: !!q.c, badge: !!q.k, lampe: !!q.f, rt: q.rt, out: q.out, cache: !!q.h, sam: [], mark: 0, cur: "", see: 0, tt: 0, vit: 0, x: q.p[0] / 100, y: q.p[1] / 50, z: q.p[2] / 100, ry: q.p[3] / 100, anim: H.ANIMS[q.p[4]] || "idle", st: q.p[5], acc: 0 }));
    m.loot.forEach((s, i) => { const l = this.loot[i]; l.on = s; l.s = 1; this.poserButin(l); }); this.objs.clear(); for (const o of m.objs) this.objs.set(o[0], { id: o[0], k: o[1], p: o.slice(2, 5) }); this.poserObjets();
    for (const c of this.cams) c.on = false; for (const [i, on] of m.cams) { this.cams[i].on = !!on; this.cams[i].actif = true; } this.camIdx = m.cams.map(q => q[0]); for (const l of this.lasers) l.on = false; for (const i of m.lasers) this.lasers[i].on = true; this.lasIdx = m.lasers;
    this.locks.clear(); for (const [id, type, open] of m.locks) this.locks.set(id, { id, type, open: !!open, d: this.map.doors.find(d => d.id === id) });
    this.total = m.loot.reduce((a, s, i) => a + (s === 2 ? this.loot[i].v : 0), 0); this.phase = m.phase; this.pleins = m.caches || []; this.camOff = this.now + (m.noir || 0); this.porte.clear(); for (const [s, i] of m.porte || []) { this.porte.set(s, i); this.guards[i].par = s; } this.compte(); this.equipe(); this.poches();
    if (m.phase === "plan") this.plan.ouvrir(m); else { this.plan.fermer(true); if (m.phase === "live") this.son.start(); }
  }
  go() { this.phase = "live"; this.debut = this.now; this.plan.fermer(); this.son.start(); for (const G of this.guards) if (this.crewA("repere")) G.mark = this.now + 25000; setTimeout(() => !this.mort && this.phase === "live" && this.dire(`<b>${esc(this.map.name)}</b>Vide les lieux sans te faire voir`, 3400, "titre"), 500); }
  crewA(id) { return Object.values(this.crew).some(c => c.at?.includes(id)); }
  etat(s) {
    const t = s[0], lat = this.now - t; if (this.off == null || lat < this.off) this.off = lat; else this.off += Math.min(0.4, (lat - this.off) * 0.01);
    for (let k = 1; k < s.length; k += 9) { const G = this.guards[s[k]]; if (!G) continue; const q = { t, x: s[k + 1] / 100, y: s[k + 2] / 50, z: s[k + 3] / 100, r: s[k + 4] / 100 }, l = G.sam; if (l.length && t - l[l.length - 1].t > 140) l.push({ ...l[l.length - 1], t: t - 66 }); l.push(q); if (l.length > 12) l.shift(); G.anim = H.ANIMS[s[k + 5]] || "idle"; G.st = s[k + 6]; G.see = s[k + 7] / 100; G.tt = s[k + 8] / 50; }
  }
  ev(e) {
    const G = e.i != null ? this.guards[e.i] : null, at = G && !["cam", "camok", "camcasse", "laser", "butin", "ouvert"].includes(e.k) ? V.set(G.x, G.y + 1.5, G.z).clone() : null, moi = e.s === this.sid;
    switch (e.k) {
      case "alerte": { const l = CRI[e.c] || CRI.vu; G.dit = { t: this.now, s: l[(G.seed + e.i) % l.length] }; } G.tir = this.now + e.ms; G.tirMs = e.ms; G.see = 1; this.son.alerte(at); this.g.addTrauma?.(0.12); this.dire(e.c === "vu" ? (moi ? "REPÉRÉ ! Fais-le taire !" : `${esc(this.nomDe(e.s))} est repéré !`) : e.c === "corps" ? "Il a trouvé un corps ! Fais-le taire !" : e.c === "touche" ? (moi ? "Il est touché, pas mort : achève-le !" : "Un garde blessé va tirer ! Vite !") : "Un garde a tout vu ! Vite !", Math.min(1600, e.ms), "danger"); break;
      case "tir": this.coup(G, e); break;
      case "cam": { const c = this.cams[this.camIdx[e.i]]; c.tir = this.now + e.ms; this.son.camera(new THREE.Vector3(...c.c.p)); this.dire(moi ? "Une caméra te filme ! Sors du champ !" : "Une caméra a repéré l'équipe !", e.ms, "danger"); break; }
      case "camok": this.cams[this.camIdx[e.i]].tir = 0; this.dire("Fausse alerte…", 1100, "petit"); break;
      case "camcasse": { const c = this.cams[this.camIdx[e.i]]; c.on = false; c.tir = 0; const p = new THREE.Vector3(...c.c.p); this.g.fx.sparks?.(p); this.son.casse(p, "verre"); break; }
      case "laser": this.son.laser(); this.dire(e.n > 1 ? "Deuxième laser !" : (moi ? "Tu as touché un laser" : "Un laser a été touché") + " : au prochain, c'est l'alarme.", 2600, "danger"); break;
      case "jam": for (const q of this.cams) if (Math.hypot(q.c.p[0] - e.x, q.c.p[2] - e.z) < 22) q.tir = 0; this.brouille = { x: e.x, z: e.z, t: this.now + e.ms }; this.son.noir(); this.dire("Brouilleur : caméras et lasers coupés autour de toi", 2200); break;
      case "noir": for (const q of this.cams) q.tir = 0; this.camOff = this.now + e.ms; this.son.noir(); this.dire(`Caméras et lasers coupés pendant ${Math.round(e.ms / 1000)} s`, 2600); break;
      case "casque": G.casque = false; this.son.casque(at); this.g.fx.sparks?.(at); if (moi) this.g.hitFeedback?.(false, 0, at, true); break;
      case "touche": this.g.fx.blood?.(at, 8); this.son.touche(at); if (moi) this.g.hitFeedback?.(false, 34, at, true); break;
      case "pare": this.dire("Casqué et sur ses gardes : vise le corps !", 1500, "non"); this.son.casque(at); break;
      case "hors": this.tomber(G, e); break;
      case "badge": this.dire("Ce garde portait un badge : fouille-le", 2600); break;
      case "badgepris": this.badge = true; for (const q of this.guards) q.badge = false; audio.play("levelup", { vol: 0.5 }); this.dire(moi ? "Badge récupéré : les portes à badge s'ouvrent" : `${esc(this.nomDe(e.s))} a trouvé le badge`, 2600); break;
      case "butin": { const l = this.loot[e.i]; l.on = 2; this.poserButin(l); this.total = e.total; this.compte(true); this.son.butin(this.lieuDe(e.s)); if (moi) this.dire(`${esc(H.BUTIN[l.k].nom)} <em>+${H.argent(e.v)}</em>`, 1500, "or"); else this.dire(`${esc(this.nomDe(e.s))} : ${esc(H.BUTIN[l.k].nom)}`, 1300, "petit"); if (e.reste === 1) setTimeout(() => !this.mort && this.phase === "live" && this.dire("Plus qu'un butin !", 2200, "or"), 1500); break; }
      case "ouvert": { const l = this.locks.get(e.i); if (l) l.open = true; if (l?.d) this.son.ouvre(new THREE.Vector3(l.d.x, (l.d.y || 0) + 1, l.d.z)); break; }
      case "porte": this.porte.set(e.s, e.i); G.par = e.s; this.g.stopRagdoll(G.char); this.creer(G); this.pose(G.char, "porte"); break;
      case "pose": this.porte.delete(e.s); G.par = ""; this.charDe(e.s)?.cancelEmote(); this.pose(G.char, "ko"); G.x = e.x; G.y = e.y; G.z = e.z; G.ry = e.r; if (G.char) this.placer(G); if (!e.muet) this.son.corps(at); break;
      case "cache": this.porte.delete(e.s); G.par = ""; this.pleins[e.c] = (this.pleins[e.c] || 0) + 1; this.charDe(e.s)?.cancelEmote(); G.cache = true; this.oter(G); this.son.placard(this.lieuDe(e.s)); if (moi) this.dire("Corps caché", 1300, "petit"); break;
      case "dit": G.dit = { t: this.now, s: (DIT[e.d] || DIT.vu)[e.n % (DIT[e.d] || DIT.vu).length] }; this.son.marmonne(at, G.seed, e.d); if (e.d === "corps") this.dire("Un garde a vu un corps : fais-le taire ou cache le corps !", 2600, "danger"); break;
    }
  }
  /** Un garde tombe : balle ou crosse, son corps suit les lois de la physique ; étranglé, il glisse au sol. */
  tomber(G, e) {
    G.out = e.h; G.mark = 0; G.tir = 0; G.see = 0; G.st = 5; this.see.delete(G.i); const at = V.set(e.x, e.y + (e.h === "tete" ? 1.6 : 1.2), e.z).clone(), moi = e.s === this.sid; G.x = e.x; G.y = e.y; G.z = e.z;
    this.creer(G); const c = G.char; if (c) { this.placer(G); c.cancelEmote(); c.setWeapon(""); const p = this.lieuDe(e.s) || at, dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1, f = e.h === "tete" ? 3.4 : e.h === "corps" ? 2.2 : e.h === "crosse" ? 1.9 : 0.5; this.g.startRagdoll(c, new THREE.Vector3(dx / l * f, e.h === "etrangle" ? 0 : 0.9, dz / l * f)); }
    if (e.h === "tete" || e.h === "corps") { this.g.fx.blood?.(at, 14); this.son.chute(at, e.h); } else this.son.chute(at, e.h); if (moi) { this.g.hitFeedback?.(e.h === "tete", 100, at, true); if (e.h !== "etrangle") this.dire(e.h === "crosse" ? "Assommé" : e.h === "tete" ? "En pleine tête" : "Neutralisé", 900, "petit"); }
  }
  coup(G, e) { this.son.tir(V.set(G.x, G.y + 1.4, G.z).clone(), e.a); if (e.a !== "none" && G.char) { this.arme(G, true); const p = G.char.muzzleWorld?.(new THREE.Vector3()) || V.set(G.x, G.y + 1.45, G.z).clone(); this.g.fx.muzzle?.(p); } }
  alarme(m) {
    this.phase = "alarme"; this.cause = m; this.E.msg.classList.remove("on"); this.relacherE(); this.visee = false; this.son.sirene(); this.g.addTrauma?.(0.6); this.E.al.classList.remove("hidden"); this.E.al.querySelector("span").textContent = (CAUSES[m.c] || "Repérés") + (m.z ? " · " + m.z : ""); this.E.vig.classList.add("rouge");
    const G = this.guards[m.g]; if (G && !G.out) { this.creer(G); this.cine = { G, t: 0, a: Math.random() < 0.5 ? 0.5 : -0.5 }; }
  }
  finir(m) { this.phase = m.win ? "gagne" : "perdu"; this.fini = true; this.cine = null; this.son.stop(m.win); this.E.al.classList.add("hidden"); this.E.vig.classList.remove("rouge"); this.fin = new HeistEnd(this, m); }

  // ---------- gardes ----------
  creer(G) {
    if (G.char) { G.char.root.reusePose = false; return; }
    if (G.cache) return;
    const c = G.char = new Character(`g:${G.look}:${G.seed}`);
    c.cacheRig(); this.scene.add(c.root); c.root.position.set(G.x, G.y, G.z); c.root.rotation.y = G.ry; if (G.arme === "rifle") this.arme(G, true);
    G.cur = ""; if (G.out) this.pose(c, "ko", 1);
  }
  oter(G) { const c = G.char; if (!c) return; G.char = null; G.obj = null; G.tenu = ""; this.g.ragdolls.delete(c); c.root.removeFromParent(); c.dispose(); }
  placer(G) { G.char.root.position.set(G.x, G.y, G.z); G.char.root.rotation.y = G.ry; }
  arme(G, on) { const k = on || G.arme === "rifle" ? ARME[G.arme] ?? "" : ""; if (G.tenu !== k) { G.tenu = k; G.char.setWeapon(k); } }
  pose(c, nom, k = 1, o = {}) { return !!c && !!POSES[nom] && play(c, nom, { k, ...o }); }
  animer(G) {
    if (G.cur === G.anim) return; const c = G.char, a = G.cur = G.anim; const arme = a === "degaine" || a === "tire" || a === "aim"; this.arme(G, arme);
    if (G.obj) { G.obj.removeFromParent(); G.obj = null; }
    if (MOUV.has(a)) { c.cancelEmote(); c.setState(a); return; }
    const D = this.D.gardes[G.i], role = a === "discute" && D?.duo && D.id > D.duo ? 1 : 0; if (!this.pose(c, a, 1, { role }) && !this.pose(c, a === "crie" ? "surpris" : "garde", 1)) { c.cancelEmote(); c.setState("idle"); }
    const q = POSE_PROPS[a]; if (q && PROPS[q[0]]) { G.obj = new THREE.Mesh(forme(q[0]).geometry, PROP_SEUL); c.root.add(G.obj); G.objNom = a; }
  }
  majGardes(dt) {
    const rt = this.temps() - RETARD;
    // Même hors champ, les positions réseau et les interactions restent à jour.
    let faits = 0;
    for (const G of this.guards) {
      if (G.cache) continue; if (!G.char) { if (faits++ < 2) this.creer(G); else continue; }
      const c = G.char, par = G.par && this.lieuDe(G.par);
      if (par) { const q = this.charDe(G.par); if (q) { placeDuo("porte", q, c); const p = c.root.position; G.x = p.x; G.y = p.y; G.z = p.z; if (!q.overlay && !this.g.ragdolls.has(q)) this.pose(q, "porter"); } }
      else if (!G.out && !G.pris) {
        const l = G.sam; while (l.length > 2 && l[1].t <= rt) l.shift(); const a = l[0], b = l[1], x0 = G.x, z0 = G.z;
        if (a) { if (b && rt > a.t) { const k = clamp((rt - a.t) / (b.t - a.t), 0, 1); G.x = lerp(a.x, b.x, k); G.y = lerp(a.y, b.y, k); G.z = lerp(a.z, b.z, k); G.ry = a.r + ang(b.r, a.r) * k; } else { G.x = a.x; G.y = a.y; G.z = a.z; G.ry = a.r; } }
        G.vit = lerp(G.vit, Math.hypot(G.x - x0, G.z - z0) / Math.max(dt, 1e-3), Math.min(1, dt * 8)); this.placer(G);
      }
      G.acc = Math.min(.25, G.acc + dt);
    }
  }
  // La caméra de cette image est définitive, y compris en spectateur et pendant l’alarme.
  /** Le lot des gardes sert dès que ses shaders sont prêts ; d'ici là (gLot nul), ils sont dessinés un par un : même image. */
  lotGardes(chars) {
    this.gLot = null; const { renderer, camera, world } = this.g; if (!GardesLot.ok(renderer)) return;
    const lot = new GardesLot(this.scene, chars), fini = () => { if (this.mort) lot.dispose(); else this.gLot = lot; };
    // le plan est dessiné sans les effets avancés : une variante de plus s'ils sont actifs
    const compile = o => Promise.all([postfx.compileAsync(renderer, o, camera, this.scene), this.plan.actif ? renderer.compileAsync(o, camera, this.scene) : null]);
    lot.prepare(renderer, camera, this.scene, compile, world.sun?.shadow.map).then(fini, fini);
  }
  dessinerGardes() {
    const camera = this.g.camera, cam = camera.position, plan = this.plan.actif;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    if (!plan) this.sight.update(cam);
    let casques = 0, dirty = false;
    for (const G of this.guards) {
      const c = G.char; if (!c || G.cache) continue;
      const root = c.root, rag = this.g.ragdolls.has(c);
      const x = G.x, y = G.y + 1, z = G.z;
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d2 = dx*dx + dy*dy + dz*dz;
      const libre = !G.out && !G.pris && !rag;
      const was = G.shown;
      this.bounds.center.set(x, y, z);
      // Marge pour les membres, les armes et les ombres en bord de champ.
      this.bounds.radius = libre ? 3.2 : 4;
      const show = rag || G.pris || G.par || this.cine?.G === G || d2 < 12 ||
        ((plan || d2 < 85*85) && this.frustum.intersectsSphere(this.bounds) &&
         (plan || !this.sight.hidden(x, y, z, libre ? 1.14 : 2, 1.28, libre ? 1.14 : 2)));
      root.visible = G.shown = !!show;
      if (!show) { root.reusePose = true; continue; }
      root.reusePose = false;
      const change = libre && G.anim !== G.cur;
      if (change) this.animer(G);
      const pas = !libre || change || !was ? 0 : d2 > 2025 ? .1 : d2 > 676 ? .05 : d2 > 196 ? 1/45 : 0;
      const pose = G.acc >= pas;
      if (pose) {
        c.guardLook = libre ? lerp(c.guardLook || 0, clamp(G.tt, -.85, .85), 1 - Math.exp(-13 * G.acc)) : 0;
        c.update(G.acc, libre ? G.vit : 0); G.acc = 0;
        if (G.obj) holdProp(c, G.objNom, G.obj);
      } else if (G.lastX === x && G.lastY === y && G.lastZ === z && G.lastRy === G.ry) {
        root.reusePose = true;
      }
      G.lastX = x; G.lastY = y; G.lastZ = z; G.lastRy = G.ry;
      if (G.casque && !G.out && casques < 64 && c.bones?.Head) {
        if (!root.reusePose || G.helmetIndex !== casques) {
          const h = c.bones.Head; h.updateWorldMatrix(true, false); h.matrixWorld.decompose(V, Q, V2);
          this.casM.setMatrixAt(casques, M4.compose(V.addScaledVector(V2.set(0, 1, 0).applyQuaternion(Q), .1), Q, UN));
          G.helmetIndex = casques; dirty = true;
        }
        casques++;
      }
    }
    this.casM.count = casques; this.casM.visible = casques > 0;
    if (dirty) this.casM.instanceMatrix.needsUpdate = true;
    if (this.gLot === undefined && this.guards.length && this.guards.every(G => G.cache || G.char)) this.lotGardes(this.guards.filter(G => G.char).map(G => G.char));
    this.gLot?.range(this.guards, camera);
  }
  majCameras() {
    const t = this.temps(), now = this.now, off = now < this.camOff; if (this.lots.length && this.g.frame % 2) return;
    for (const q of this.cams) { if (!q.actif) continue; const br = this.brouille && now < this.brouille.t && Math.hypot(q.c.p[0] - this.brouille.x, q.c.p[2] - this.brouille.z) < 22, vit = q.on && !off && !br, yaw = vit ? H.camYaw(q.c, t) : q.c.ry; q.yaw = yaw; Q.setFromEuler(this.eu ||= new THREE.Euler()); this.eu.set(q.on ? 0.42 : 1.1, yaw, 0, "YXZ"); Q.setFromEuler(this.eu); V.set(...q.c.p); this.camM.setMatrixAt(q.i, M4.compose(V, Q, UN)); this.camC.setMatrixAt(q.i, vit ? M4.compose(V, Q, UN) : ZERO); }
    this.camM.instanceMatrix.needsUpdate = this.camC.instanceMatrix.needsUpdate = true; const chaud = this.cams.some(q => q.tir > now); this.coneMat.opacity = chaud ? 0.12 + 0.1 * Math.sin(now / 60) : 0.075;
    for (const q of this.lasers) { const br = this.brouille && now < this.brouille.t && Math.hypot((q.a.x + q.b.x) / 2 - this.brouille.x, (q.a.z + q.b.z) / 2 - this.brouille.z) < 22, vit = q.on && !off && !br && H.laserOn(q.l, t); q.vit = vit; if (!vit) this.lasM.setMatrixAt(q.i, ZERO); else { V.copy(q.a).add(q.b).multiplyScalar(0.5); const L = V2.copy(q.b).sub(q.a).length(); Q.setFromUnitVectors(V3.set(0, 0, 1), V2.normalize()); this.lasM.setMatrixAt(q.i, M4.compose(V, Q, V3.set(1, 1, L))); } } this.lasM.instanceMatrix.needsUpdate = true;
  }

  // ---------- étranglement ----------
  saisir(m) {
    const G = this.guards[m.i]; this.creer(G); const P = { ...m, G, v: m.v, srv: m.v, t: 0, c: this.charDe(m.s) }; this.prises.set(m.s, P); G.pris = m.s; G.see = 0; G.ry = m.r; G.x = m.x + Math.sin(m.r) * 0.31; G.y = m.y; G.z = m.z + Math.cos(m.r) * 0.31; this.placer(G); this.arme(G, false);
    this.pose(G.char, "etrangleV", () => 1 - P.v, { dur: Infinity }); if (P.c) this.pose(P.c, "etrangle", () => 1 - P.v, { dur: Infinity }); this.son.saisie(V.set(G.x, G.y + 1.4, G.z).clone());
    if (m.s === this.sid) { this.prise = P; this.relacherE(true); this.g.pos.set(m.x, m.y, m.z); this.g.vel.set(0, 0, 0); this.g.yaw = m.r; this.tourner(m.r); this.E.pk.textContent = keyLabel(settings.binds.interact); this.E.prise.classList.remove("hidden"); }
  }
  lacher(m) {
    const P = this.prises.get(m.s); if (!P) return; this.prises.delete(m.s); const G = P.G; G.pris = ""; G.cur = ""; G.sam.length = 0; P.c?.cancelEmote(); if (m.ok === 1) this.pose(P.c, "relache"); else { this.pose(P.c, "perdu"); if (m.ok === 0) this.son.degage(V.set(G.x, G.y + 1.4, G.z).clone()); }
    if (m.s === this.sid) { this.prise = null; this.E.prise.classList.add("hidden"); if (m.ok === 1) this.dire("Étranglé en silence", 1100, "petit"); }
  }
  marteler() { const P = this.prise; if (!P) return; P.v = Math.max(0, P.v - P.p); P.n = (P.n || 0) + 1; this.room.send("h:spam", 1); this.son.effort(P.v); const t = this.E.touche; t.classList.remove("tape"); void t.offsetWidth; t.classList.add("tape"); }
  majPrises(dt) {
    for (const P of this.prises.values()) { P.t += dt; if (P.s === this.sid) { P.v += P.f * (1 + P.t * 0.055) * dt; P.v = clamp(lerp(P.v, P.srv, Math.min(1, dt * 2.4)), 0, 1); } else P.v = lerp(P.v, P.srv, Math.min(1, dt * 10)); if (P.c && P.G.char) { P.c.root.rotation.y = P.r; placeDuo("etrangle", P.c, P.G.char); const p = P.G.char.root.position; P.G.x = p.x; P.G.y = p.y; P.G.z = p.z; } }
    const P = this.prise; if (!P) return; if (!this.g.me.overlay) this.pose(this.g.me, "etrangle", () => 1 - P.v, { dur: Infinity }); this.g.pos.set(P.x, P.y, P.z); this.g.vel.set(0, 0, 0);
    if (page.ouverte || !P.vu) { P.vu = true; style(this.E.barre, "left", (P.v * 100).toFixed(1) + "%"); classe(this.E.prise, "peril", P.v > 0.72); classe(this.E.prise, "bien", P.v < 0.28); }
    this.son.lutte(P.v); this.g.trauma = Math.max(this.g.trauma, 0.12 + P.v * 0.22);
  }

  // ---------- actions maintenues ----------
  tenir(m) {
    const c = this.charDe(m.s), moi = m.s === this.sid;
    if (!m.ms) { const h = this.holds.get(m.s); this.holds.delete(m.s); if (h) { c?.cancelEmote(); if (h.k === "butin" && !m.done) { const l = this.loot[h.i]; if (l.on === 1) { l.s = 1; this.poserButin(l); } } } if (moi) { this.tenu = null; this.sac.visible = false; this.son.action(null); } return; }
    const h = { k: m.k, i: m.i, t: this.now, ms: m.ms }; this.holds.set(m.s, h); this.pose(c, POSE_ACTION[m.k] || "sac", 1, { dur: Infinity }); if (moi) { this.tenu = h; this.son.action(m.k); }
    if (m.k === "butin") { const p = this.lieuDe(m.s); if (p) { const r = c?.root.rotation.y || 0; this.sac.position.set(p.x + Math.sin(r) * 0.42 + Math.cos(r) * 0.3, p.y, p.z + Math.cos(r) * 0.42 - Math.sin(r) * 0.3); this.sac.rotation.y = r + 0.4; this.sac.visible = true; this.sacT = this.now; } }
  }
  relacherE(muet) { if (this.tenu || this.demande) { this.demande = null; if (!muet || this.tenu) this.room.send("h:stop"); } }
  majActions() {
    for (const [s, h] of this.holds) if (h.k === "butin") { const l = this.loot[h.i], k = clamp((this.now - h.t) / h.ms, 0, 1); l.s = Math.max(0.05, 1 - k * k); this.poserButin(l); }
    if (this.sac.visible) { const k = clamp((this.now - this.sacT) / 220, 0, 1); this.sac.scale.setScalar(0.2 + 0.8 * (1 - (1 - k) ** 3) * (1 + 0.03 * Math.sin(this.now / 90))); if (![...this.holds.values()].some(h => h.k === "butin")) this.sac.visible = false; }
  }

  // ---------- invites : ce que fait la touche E ici ----------
  chercher() {
    const g = this.g, p = g.pos, fx = Math.sin(g.yaw), fz = Math.cos(g.yaw); let best = null, bs = Infinity; if (g.dead || this.prise || this.phase !== "live" || g.onLadder || this.spec()) return null;
    const test = (x, y, z, r, bonus, o, face = 0.1) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > r || y - p.y > 2.4 || p.y - y > 1.2) return; const f = d > 0.35 ? (dx * fx + dz * fz) / d : 1; if (f < face) return; const s = d - f * 0.9 - bonus; if (s < bs) { bs = s; best = { ...o, at: [x, y, z], d }; } };
    const corps = this.porte.get(this.sid);
    if (corps != null) { (this.D.cachettes || []).forEach((c, i) => test(c.p[0], c.p[1] + 1.3, c.p[2], 1.8, 3, (this.pleins[i] || 0) >= 3 ? { k: "plein", i, nom: "Cachette pleine" } : { k: "cacher", i, nom: "Cacher le corps ici" }, -0.4)); return best || { k: "poser", nom: "Lâcher le corps", at: [p.x + fx * 0.7, p.y + 0.9, p.z + fz * 0.7], d: 0.7 }; }
    for (const G of this.guards) {
      if (G.cache || !G.char || Math.abs(G.y - p.y) > 1.2) continue;
      if (!G.out) { if (G.pris) continue; const dx = G.x - p.x, dz = G.z - p.z, d = Math.hypot(dx, dz); if (d > H.PRISE.crosse + 0.1) continue; const dos = d > 0.01 ? (dx * Math.sin(G.ry) + dz * Math.cos(G.ry)) / d : 1; if (d < H.PRISE.dist && dos > 0.22 && !(G.tir && G.tir - this.now < 300)) test(G.x, G.y + 1.35, G.z, H.PRISE.dist, 6, { k: "saisir", i: G.i, nom: "Saisir et étrangler", sous: `${keyLabel(settings.binds.attack)} : coup de crosse` }, 0.45); else test(G.x, G.y + 1.35, G.z, H.PRISE.crosse, 5, { k: "crosse", i: G.i, nom: "Coup de crosse", touche: "attack" }, 0.55); }
      else if (!G.par) { const q = this.g.ragdolls.get(G.char)?.P?.[0], x = q ? q.x : G.x, z = q ? q.z : G.z; if (G.badge && !this.badge) test(G.x, G.y + 0.4, G.z, 2, 4, { k: "badge", i: G.i, nom: "Prendre son badge" }, -0.2); test(q && Math.hypot(x - G.x, z - G.z) < 1.4 ? x : G.x, G.y + 0.4, q && Math.hypot(x - G.x, z - G.z) < 1.4 ? z : G.z, 1.9, -0.6, { k: "corps", i: G.i, nom: "Traîner le corps" }, 0); }
    }
    for (const l of this.loot) if (l.on === 1) test(l.p[0], l.p[1], l.p[2], 2.1, 1.6, { k: "butin", i: l.i, nom: H.BUTIN[l.k].nom, sous: H.argent(l.v) }, -0.1);
    for (const o of this.objs.values()) test(o.p[0], o.p[1], o.p[2], 1.9, 0.5, { k: "objet", i: o.id, nom: H.OBJETS[o.k].nom, sous: this.mes.length >= (this.a("poches") ? 3 : 1) ? "Échange avec celui que tu tiens" : `À lancer pour faire du bruit (${keyLabel(settings.binds.throw)})` });
    if (this.now > this.camOff && (this.lasers.some(q => q.on) || this.cams.some(q => q.on))) (this.D.postes || []).forEach((c, i) => test(c.p[0], c.p[1], c.p[2], 1.8, 1.4, { k: "poste", i, nom: "Couper caméras et lasers", sous: Math.round((c.ms || 45000) / 1000) + " secondes" }));
    const D = g.nearDoor; if (D) { const l = this.locks.get(D.d.id), y = (D.d.y || 0) + 1.15; if (l && !l.open) { const b = l.type === "carte"; test(D.d.x, y, D.d.z, 1.9, 0.9, { k: b && !this.badge ? "non" : "serrure", i: l.id, nom: b ? (this.badge ? "Passer le badge" : "Porte à badge") : "Crocheter la serrure", sous: b && !this.badge ? "Un garde en porte un" : "" }, -0.3); } else test(D.d.x, y, D.d.z, 1.9, 0, { k: "ouvrir", i: D.d.id, nom: D.col.disabled ? "Fermer la porte" : "Ouvrir la porte" }, -0.3); }
    return best;
  }
  spec() { return !!this.room.state.players.get(this.sid)?.spec; }
  agir() {
    const f = this.cible; if (!f) return; switch (f.k) {
      case "saisir": this.room.send("h:grab", { ry: this.g.yaw }); break; case "crosse": this.crosse(f); break;
      case "objet": this.room.send("h:take", f.i); this.pose(this.g.me, "ramasse"); break; case "poser": this.room.send("h:body", { ry: this.g.yaw }); break; case "ouvrir": this.room.send("door", f.i); break;
      case "plein": this.dire("Cachette pleine : trouves-en une autre", 1800, "non"); audio.play("error", { vol: 0.4 }); break;
      case "non": this.dire("Porte à badge : un garde en porte un", 1800, "non"); audio.play("error", { vol: 0.4 }); break;
      default: this.tourner(Math.atan2(f.at[0] - this.g.pos.x, f.at[2] - this.g.pos.z)); this.demande = f; this.room.send("h:hold", { k: f.k, i: f.i });
    }
  }
  /** Le personnage se tourne vers ce qu'il fait (sans bouger la caméra). */
  tourner(r) { this.g.facing = r; this.g.me.root.rotation.y = r; }
  crosse(f) { const g = this.g, now = this.now; if (now < (this.crosseAt || 0) || g.dead || this.porte.has(this.sid)) return; this.crosseAt = now + 780; if (g.reload) g.cancelReload?.(); this.relacherE(); const G = this.guards[f?.i]; if (G) g.yaw += clamp(ang(Math.atan2(G.x - g.pos.x, G.z - g.pos.z), g.yaw), -0.5, 0.5); this.tourner(g.yaw); this.pose(g.me, "crosse"); this.son.crosse(); this.room.send("h:hit", { ry: g.yaw }); }

  // ---------- clavier et souris (appelés par game.js) ----------
  /** Appui : true si le mode s'en est occupé. */
  key(c) {
    const g = this.g, B = k => g.bound(k, c); if (this.phase !== "live") return true; if (g.dead || this.spec()) return false;
    if (this.prise) { if (B("interact")) this.marteler(); return true; }
    if (B("interact")) { if (!this.tenu) { this.cible = this.chercher(); this.agir(); } return true; }
    if (this.visee && (B("aim") || B("attack"))) { if (B("attack")) this.jeter(); this.visee = false; return true; }
    if (B("throw")) { if (this.mes.length && !this.tenu && !this.porte.has(this.sid)) { this.visee = true; } else this.dire(this.porte.has(this.sid) ? "Tu as les mains prises" : "Rien à lancer : ramasse une bouteille, une tasse…", 1700, "non"); return true; }
    if (B("attack")) { if (this.porte.has(this.sid)) { this.dire("Tu as les mains prises", 1200, "non"); return true; } if (this.tenu) return true; if (!g.isDown("aim")) { const f = this.chercher(); if (f && (f.k === "saisir" || f.k === "crosse")) { this.crosse(f); return true; } } return false; }
    if (B("zoom")) { this.marquer(); return true; } if (B("detonate")) { if (this.a("brouilleur")) this.room.send("h:jam"); return true; }
    if (B("reload") && this.reserve <= 0 && g.ammo[g.sl] < (g.st.mag || 0)) { this.dire("Plus une balle en réserve", 1500, "non"); return true; }
    return ["heal", "jetpack", "skate", "kick", "drop", "cover", "slot1", "slot2", "slot3", "slot4", "slot5", "inventory"].some(B);
  }
  up(c) { if (this.g.bound("interact", c)) { if (this.demande || this.tenu) this.relacherE(); } if (this.g.bound("throw", c) && this.visee) { this.visee = false; if (this.phase === "live") this.jeter(); } }
  /** Immobile : pendant le plan, l'alarme, une saisie ou une action maintenue. */
  still() { return this.phase !== "live" || !!this.prise || !!this.tenu || this.now < (this.crosseAt || 0) - 420; }
  vitesse() { return this.porte.has(this.sid) ? (this.a("epaules") ? 0.92 : 0.58) : 1; }
  /** Distance jusqu'au premier garde debout sur ce rayon (la balle s'arrête sur lui à l'écran aussi). */
  viser(o, d, dist, rayon) { for (const G of this.guards) { if (G.out || !G.char || G.pris === this.sid) continue; const t = rayon(o, d, G.char.root, { anim: ["assis", "clavier", "ecrans", "dort"].includes(G.anim) ? "crouch" : "walk", ry: G.ry }); if (t != null && t < dist) dist = t; } return dist; }
  marquer() { const cam = this.g.camera, f = cam.getWorldDirection(V3); let b = null, bd = 0.972; for (const G of this.guards) { if (G.out || !G.char) continue; const dx = G.x - cam.position.x, dy = G.y + 1.2 - cam.position.y, dz = G.z - cam.position.z, d = Math.hypot(dx, dy, dz), k = (dx * f.x + dy * f.y + dz * f.z) / d; if (d < 75 && k > bd) { bd = k; b = G; } } if (b) this.room.send("h:mark", b.i); }

  // ---------- lancer : l'arc est toujours visible pendant la visée ----------
  depart() { const g = this.g, d = g.camera.getWorldDirection(new THREE.Vector3()), r = g.yaw; d.y = Math.min(0.92, d.y + 0.12); d.normalize(); return { o: [g.pos.x + Math.sin(r) * 0.35 - Math.cos(r) * 0.28, g.pos.y + (g.crouching ? 1.05 : 1.5), g.pos.z + Math.cos(r) * 0.35 + Math.sin(r) * 0.28], d: [d.x, d.y, d.z] }; }
  heurt = (a, b) => {
    const w = this.g.world, o = V.set(...a), d = V2.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length() || 1e-6; d.divideScalar(len); const out = this.sortie ||= {}, t = w.raycast(o, d, len + 0.03, out); let k = t == null ? Infinity : t / len, n = null;
    if (t != null) { const p = [a[0] + d.x * t, a[1] + d.y * t, a[2] + d.z * t], c = out.c, A = ["x", "y", "z"]; let e = 9; for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const q = Math.abs(p[i] - (s < 0 ? c.min : c.max)[A[i]]); if (q < e) { e = q; n = [0, 0, 0]; n[i] = s; } } }
    if (d.y < 0 && a[1] > 0 && b[1] <= 0 && !w.inHole(b[0], b[2])) { const q = a[1] / (a[1] - b[1]); if (q < k) { k = q; n = [0, 1, 0]; } } return k <= 1.05 ? { t: Math.min(1, k), n } : null;
  };
  jeter() { if (!this.mes.length) return; const { o, d } = this.depart(); this.room.send("h:throw", { o, d, p: 1 }); if (!this.pose(this.g.me, "lancer")) this.g.me.throwAnim(); audio.play("throw"); this.masquerArc(); }
  masquerArc() { this.arc.visible = this.rond.visible = this.cible3.visible = false; }
  majArc() {
    if (!this.visee || !this.mes.length || this.g.dead || this.prise) { if (this.arc.visible) this.masquerArc(); return; } const { o, d } = this.depart(), T = H.trajectoire(o, d, 1, this.heurt), P = this.arc.geometry.attributes.position, n = Math.min(170, T.pts.length); for (let i = 0; i < n; i++) P.setXYZ(i, ...T.pts[i]); P.needsUpdate = true; this.arc.geometry.setDrawRange(0, n); this.arc.computeLineDistances(); this.arc.visible = this.rond.visible = this.cible3.visible = true;
    const e = T.end, R = H.OBJETS[this.mes[this.mes.length - 1]].r; this.rond.position.set(e[0], e[1] + 0.06, e[2]); this.rond.scale.setScalar(R); this.cible3.position.set(...e); this.arcR = R; this.arcE = e;
  }
  lancer(m) { const T = H.trajectoire(m.o, m.d, m.p, this.heurt), me = new THREE.Mesh(formeDe(m.k).geometry, PROP_SEUL); this.root.add(me); this.vols.push({ m, me, pts: T.pts, t: 0, T: m.t, w: 6 + Math.random() * 6 }); if (m.s !== this.sid) { if (!this.pose(this.charDe(m.s), "lancer")) this.charDe(m.s)?.throwAnim(); } }
  majVols(dt) {
    for (const q of this.vols.slice()) { q.t += dt; const k = clamp(q.t / q.T, 0, 1), u = k * (q.pts.length - 1), i = Math.floor(u), a = q.pts[i], b = q.pts[Math.min(q.pts.length - 1, i + 1)], f = u - i; q.me.position.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)); q.me.rotation.set(q.t * q.w, q.t * 3, q.t * q.w * 0.6);
      if (k >= 1) { this.vols.splice(this.vols.indexOf(q), 1); q.me.removeFromParent(); const O = H.OBJETS[q.m.k], p = new THREE.Vector3(...q.m.e); this.son.casse(p, O.son, O.dure); if (O.casse) this.eclats(p, q.m.k); this.onde(p, O.r); if (O.dure) for (let s = 1; s < O.dure; s++) setTimeout(() => !this.mort && this.onde(p, O.r), s * 1000); } }
    for (const o of this.ondes.slice()) { o.t += dt; const k = o.t / 0.9; o.me.scale.setScalar(Math.max(0.01, o.r * (1 - (1 - k) ** 2))); o.me.material.opacity = 0.55 * (1 - k); if (k >= 1) { this.ondes.splice(this.ondes.indexOf(o), 1); o.me.removeFromParent(); o.me.material.dispose(); } }
    for (const e of (this.bris ||= []).slice()) { e.t += dt; e.v.y -= 9 * dt; e.me.position.addScaledVector(e.v, dt); if (e.me.position.y < e.y) { e.me.position.y = e.y; e.v.multiplyScalar(0.3); e.v.y = 0; } e.me.rotation.x += e.w * dt; e.me.scale.setScalar(clamp(1.6 - e.t, 0, 1)); if (e.t > 1.6) { this.bris.splice(this.bris.indexOf(e), 1); e.me.removeFromParent(); } }
  }
  onde(p, r) { const me = new THREE.Mesh(this.rond.geometry, this.rond.material.clone()); me.material.color.set(0xffffff); me.rotation.x = -Math.PI / 2; me.position.copy(p).y += 0.05; this.root.add(me); this.ondes.push({ me, r, t: 0 }); }
  eclats(p, k) { const G = this.gBris ||= new THREE.TetrahedronGeometry(0.045), M = this.mBris ||= { v: new THREE.MeshStandardMaterial({ color: 0x4f8a5c, roughness: 0.2, transparent: true, opacity: 0.8 }), b: new THREE.MeshLambertMaterial({ color: 0xf0ede4 }) }; for (let i = 0; i < 12; i++) { const me = new THREE.Mesh(G, /tasse|assiette|vase/.test(k) ? M.b : M.v), a = Math.random() * 6.28, s = 0.8 + Math.random() * 2; me.position.copy(p); this.root.add(me); (this.bris ||= []).push({ me, v: new THREE.Vector3(Math.cos(a) * s, 1 + Math.random() * 2, Math.sin(a) * s), w: 8 * Math.random(), t: Math.random() * 0.4, y: p.y + 0.02 }); } }

  // ---------- boucle ----------
  update(dt) {
    if (this.mort) return; this.majGardes(dt); this.majCameras(); this.majPrises(dt); this.majActions(); this.majVols(dt); this.majArc(); this.plan.update(dt); this.fin?.update?.(dt);
    if (!this.g.isDown("interact") && (this.tenu || this.demande) && this.lache !== (this.tenu || this.demande)) { this.lache = this.tenu || this.demande; this.relacherE(); } // menu ouvert ou fenêtre perdue : on arrête
    if (this.visee && !this.g.isDown("throw")) this.visee = false; const pire = Math.max(0, ...this.see.values()), al = this.guards.some(G => G.tir > this.now && !G.out); this.tension = lerp(this.tension, al ? 1 : pire * 0.8, Math.min(1, dt * (pire > this.tension ? 6 : 0.8))); this.son.update(dt, this.tension, this.phase === "live");
    if (this.phase === "live") { const f = this.chercher(); this.cible = this.tenu ? this.cible : f; if (this.cine) this.cine = null; } else this.cible = null; if (page.ouverte) style(this.E.vig, "opacity", this.phase === "alarme" ? "1" : (this.tension * 0.75).toFixed(2));
    if ((this.tmpT -= dt) <= 0) { this.tmpT = 0.1; this.jauges(); }
  }
  /** Témoins de discrétion : à quel point on se voit, à quel point on s'entend. */
  jauges() {
    const g = this.g, v = Math.hypot(g.vel.x, g.vel.z), st = H.stanceOf(g.anim), S = H.STANCE[st], sombre = this.D.zones.some(q => q.sombre && g.pos.x > q.x0 && g.pos.x < q.x1 && g.pos.z > q.z0 && g.pos.z < q.z1 && g.pos.y >= q.y0 - 0.5 && g.pos.y < q.y1), voir = S.k * (sombre ? 0.45 : 1) * (this.a("sombre") ? 0.75 : 1) * (v > 7 ? 1.4 : v < 0.3 ? 0.8 : 1);
    const B = H.BRUIT, r = (v < 0.6 || st === "prone" ? 0 : st === "crouch" ? B.accroupi : v > 7.2 ? B.sprint : v > 4 ? B.course : B.marche) * (this.a("feutre") ? 0.5 : 1); style(this.E.oeil, "--k", clamp(voir / 1.1, 0.04, 1).toFixed(2)); classe(this.E.oeil, "ombre", sombre); style(this.E.bruit, "--k", clamp(r / B.sprint, 0, 1).toFixed(2));
    if (this.phase === "live") texte(this.E.t, mmss((this.now - this.debut) / 1000) + " / " + mmss(this.D.cible)); const z = this.zone(); if (z !== this.zn) { this.zn = z; this.E.lieu.innerHTML = esc(this.map.name) + (z ? `<small>${esc(z)}</small>` : ""); }
    const am = document.getElementById("ammo"); if (am && am.dataset.reserve !== String(this.reserve)) am.dataset.reserve = this.reserve; this.poches(true);
  }
  zone() { const p = this.g.pos; let b = "", s = Infinity; for (const q of this.D.zones) if (q.nom && p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1 && p.y >= q.y0 - 0.6 && p.y < q.y1) { const a = (q.x1 - q.x0) * (q.z1 - q.z0); if (a < s) { s = a; b = q.nom; } } return b; }
  compte(vif) { const l = this.loot.filter(q => q.on), n = l.filter(q => q.on === 2).length; this.E.n.textContent = `${n} / ${l.length}`; this.E.v.textContent = H.argent(this.total); if (vif) { const b = this.E.n.parentElement; b.classList.remove("vif"); void b.offsetWidth; b.classList.add("vif"); } }
  equipe() { const l = Object.entries(this.crew).filter(([s]) => s !== this.sid); this.E.eq.innerHTML = l.map(([s]) => `<span data-s="${esc(s)}">${esc(this.nomDe(s))}</span>`).join(""); }
  poches(vite) { const h = this.mes.map(k => `<span>${esc(H.OBJETS[k].nom)}</span>`).join("") + (this.mes.length ? `<kbd>${keyLabel(settings.binds.throw)}</kbd>` : "") + (this.badge ? `<span class="h-bdg">Badge</span>` : "") + `<span class="res">${this.reserve} balles en réserve</span>`; if (this.pocheH !== h) { this.pocheH = h; this.E.sac.innerHTML = h; } }

  // ---------- caméra (appelée avant celle du jeu) ----------
  camera(dt) {
    if (this.plan.actif) return this.plan.camera(dt); const C = this.cine, cam = this.g.camera; if (!C || this.phase !== "alarme") return false; C.t += dt; const G = C.G, a = G.ry + C.a, k = Math.min(1, C.t / 2.6), d = 3 - k * 0.7; V.set(G.x + Math.sin(a) * d, G.y + 1.55, G.z + Math.cos(a) * d); V2.set(G.x, G.y + 1.35, G.z); V3.copy(V).sub(V2); const L = V3.length(); V3.divideScalar(L); const h = this.g.world.raycast(V2, V3, L); if (h != null) V.copy(V2).addScaledVector(V3, Math.max(0.6, h - 0.25)); cam.position.copy(V); cam.lookAt(V2); if (Math.abs(cam.fov - 50) > 0.1) { cam.fov = 50; cam.updateProjectionMatrix(); } this.g.fov = 50; return true;
  }

  // ---------- dessin par-dessus la scène ----------
  /** Projette un point du monde : { x, y, s } en pixels du canevas, s = devant la caméra. */
  proj(x, y, z) { V.set(x, y, z).applyMatrix4(this.vp); const w = this.cv.width, h = this.cv.height; return { x: (V.x * 0.5 + 0.5) * w, y: (-V.y * 0.5 + 0.5) * h, s: V.z < 1 && V.z > -1 }; }
  projectHud() {
    const now = this.now; if (now - this.hudAt < 15 || this.mort) return; this.hudAt = now; const c = this.cx, W = this.cv.width, K = this.cv.height, cam = this.g.camera, k = this.kx; (this.vp ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (this.sale) { c.clearRect(0, 0, W, K); this.sale = false; }
    if (this.plan.actif) { this.sale = true; this.invite(null); return this.plan.dessine(c, k); } if (this.phase !== "live") return this.invite(null); c.textAlign = "center"; c.textBaseline = "middle"; const P = this.g.pos, yaw = this.g.yaw, oreille = this.a("oreille");
    const bord = (dx, dz, v, col) => { const a = ang(Math.atan2(dx, dz), yaw), R = Math.min(W, K) * 0.21, x = W / 2, y = K / 2; c.save(); c.translate(x, y); c.rotate(-a); c.strokeStyle = col; c.lineWidth = (3 + 9 * v) * k; c.lineCap = "round"; c.globalAlpha = 0.35 + 0.65 * v; c.beginPath(); c.arc(0, 0, R, -Math.PI / 2 - 0.16 - 0.1 * v, -Math.PI / 2 + 0.16 + 0.1 * v); c.stroke(); c.restore(); this.sale = true; };
    const jauge = (x, y, v, col, glyphe, r = 13) => { c.globalAlpha = 1; c.lineWidth = 3 * k; c.fillStyle = "#0b101acc"; c.beginPath(); c.arc(x, y, r * k, 0, 6.29); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, (r - 1.5) * k, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(v, 0, 1)); c.fill(); c.strokeStyle = "#ffffffcc"; c.lineWidth = 1.6 * k; c.beginPath(); c.arc(x, y, r * k, 0, 6.29); c.stroke(); c.fillStyle = "#fff"; c.strokeStyle = "#000a"; c.lineWidth = 3 * k; c.font = `900 ${r * 1.35 * k}px Rajdhani,Segoe UI,sans-serif`; c.strokeText(glyphe, x, y + k); c.fillText(glyphe, x, y + k); };
    for (const G of this.guards) {
      if (G.out || G.cache) continue; const v = this.see.get(G.i) || 0, al = G.tir > now, vif = Math.max(v, G.st === 1 || G.st === 2 ? Math.max(0.2, G.see) : 0), dx = G.x - P.x, dz = G.z - P.z, d = Math.hypot(dx, dz), mark = G.mark > now, entend = oreille && d < 13 && Math.abs(G.y - P.y) < 3.2, arc = this.arc.visible && Math.hypot(G.x - this.arcE[0], G.z - this.arcE[2]) + Math.abs(G.y - this.arcE[1]) * 1.6 < this.arcR * this.P.ouie * 0.8; const parle = G.dit && now - G.dit.t < 2300 && d < 24;
      if (!vif && !al && !mark && !entend && !parle && !arc) continue; this.sale = true; const q = this.proj(G.x, G.y + 2.05, G.z), dedans = q.s && q.x > 20 && q.x < W - 20 && q.y > 20 && q.y < K - 20, col = al ? "#ff3b3b" : v > H.VISION.vient ? "#ff8a2a" : v > H.VISION.suspect ? "#ffd23a" : "#e8f0ff";
      if (dedans) { let y = q.y; if (al) { const r = clamp((G.tir - now) / G.tirMs, 0, 1); jauge(q.x, y, r, "#ff3b3b", "!", 16 + 2 * Math.sin(now / 50)); y -= 30 * k; } else if (vif) { jauge(q.x, y, Math.max(v, G.st === 1 || G.st === 2 ? 0.15 : 0), col, v > H.VISION.vient ? "!" : "?", 12 + v * 3); y -= 28 * k; }
        if (mark || entend) { c.globalAlpha = mark ? clamp((G.mark - now) / 1500, 0.25, 1) : 0.45; c.fillStyle = mark ? "#ff6a5a" : "#cfe0ff"; const y2 = vif || al ? y + 4 * k : y + 12 * k; c.beginPath(); c.moveTo(q.x, y2 + 7 * k); c.lineTo(q.x - 6 * k, y2 - 3 * k); c.lineTo(q.x + 6 * k, y2 - 3 * k); c.fill(); if (mark) { c.font = `700 ${11 * k}px Segoe UI,sans-serif`; c.fillText(Math.round(d) + " m", q.x, y2 - 11 * k); } if (G.casque && mark) c.fillText("casque", q.x, y2 - 24 * k); y -= 26 * k; }
        if (arc) { c.globalAlpha = 0.9; c.fillStyle = "#ffe28a"; c.font = `700 ${13 * k}px Segoe UI,sans-serif`; c.fillText("entendra", q.x, y); y -= 18 * k; }
        if (parle) { const t = (now - G.dit.t) / 2300; c.globalAlpha = Math.min(1, t * 9, (1 - t) * 5) * clamp(1.6 - d / 18, 0.3, 1); c.font = `600 ${14 * k}px Segoe UI,sans-serif`; const w = c.measureText(G.dit.s).width + 18 * k; c.fillStyle = "#0d1422e6"; c.beginPath(); c.roundRect(q.x - w / 2, y - 24 * k, w, 24 * k, 7 * k); c.fill(); c.fillStyle = "#f4f7ff"; c.fillText(G.dit.s, q.x, y - 11.5 * k); } }
      else if (v > 0.03 || al) bord(dx, dz, al ? 1 : v, col);
    }
    for (const q of this.cams) { const n = this.camIdx?.indexOf(q.i), v = this.see.get(-1 - n) || 0; if (!q.on || (!v && !(q.tir > now))) continue; this.sale = true; const s = this.proj(q.c.p[0], q.c.p[1] + 0.3, q.c.p[2]), al = q.tir > now; if (s.s && s.x > 0 && s.x < W && s.y > 0 && s.y < K) jauge(s.x, s.y, al ? (q.tir - now) / H.CAMERA.tir : v, al ? "#ff3b3b" : "#6ab8ff", "◉", 12); else bord(q.c.p[0] - P.x, q.c.p[2] - P.z, al ? 1 : v, al ? "#ff3b3b" : "#6ab8ff"); }
    for (const l of this.loot) if (l.on === 1) { const d = Math.hypot(l.p[0] - P.x, l.p[2] - P.z), dy = Math.abs(l.p[1] - P.y); if (d > 15 || dy > 3) continue; const s = this.proj(l.p[0], l.p[1] + 0.42, l.p[2]); if (!s.s) continue; this.sale = true; const r = (3.4 + Math.sin(now / 260 + l.i) * 0.7) * k; c.globalAlpha = clamp(1.25 - d / 14, 0.12, 0.95); c.fillStyle = "#ffd86a"; c.beginPath(); c.moveTo(s.x, s.y - r * 1.5); c.lineTo(s.x + r, s.y); c.lineTo(s.x, s.y + r * 1.5); c.lineTo(s.x - r, s.y); c.fill(); }
    c.globalAlpha = 1; this.invite(this.cible);
  }
  invite(f) {
    const E = this.E; if (!f) { if (this.invH !== "") { this.invH = ""; E.inv.classList.add("hidden"); } return; } const h = this.tenu, k = h ? clamp((this.now - h.t) / h.ms, 0, 1) : 0, html = f.k + f.i + f.nom + (f.sous || "") + !!h; if (this.invH !== html) { this.invH = html; E.inv.classList.remove("hidden"); E.inv.dataset.k = f.k; E.invK.textContent = keyLabel(settings.binds[f.touche || "interact"]); E.invB.textContent = f.nom; E.invS.textContent = h ? "Ne bouge plus…" : f.sous || (["butin", "serrure", "poste", "corps", "badge", "cacher"].includes(f.k) ? "Maintiens la touche" : ""); }
    E.cer.style.strokeDashoffset = (119.4 * (1 - k)).toFixed(1); const p = this.proj(f.at[0], f.at[1] + 0.12, f.at[2]), q = this.kx, x = p.s ? clamp(p.x / q, 150, innerWidth - 230) : innerWidth / 2, y = p.s ? clamp(p.y / q, 110, innerHeight - 170) : innerHeight * 0.6; E.inv.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
  }
  /** Juste avant le dessin de la scène : coupe du bâtiment pendant la vue drone. */
  prepareRender() { this.plan.prepareRender(); this.dessinerGardes(); }
  dispose() {
    this.mort = true; removeEventListener("resize", this.taille); clearTimeout(this.msgT); document.body.classList.remove("heist", "h-plan"); this.son.dispose(); this.plan.dispose(); this.fin?.dispose(); this.gLot?.dispose(this.guards); this.gLot = null; for (const G of this.guards) this.oter(G); this.dom.remove();
    setTimeout(releaseCast, 0); this.root.traverse(o => { if (o.isInstancedMesh || o instanceof PropLot) o.dispose(); if (o.material && o.material !== PROP_MAT && o.material !== PROP_SEUL) o.material.dispose?.(); }); this.root.removeFromParent(); const am = document.getElementById("ammo"); if (am) delete am.dataset.reserve;
  }
}
