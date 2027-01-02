// La piaule : on y marche, on s'assoit, on danse, on décore. Chargée à l'ouverture seulement ; tout est rendu à la sortie.
import * as THREE from "three";
import P from "../../../shared/piaule.js";
import { Character } from "../character.js";
import { play } from "../heistPose.js";
import { balanceGroin } from "../cochons.js";
import { audio } from "../audio.js";
import { Piece } from "./piece.js";
import { Son } from "./son.js";
import { Lecteur } from "./lecteur.js";
import { Edition } from "./edition.js";
import { ferme as fermeBase } from "./musiques.js";
import { CSS } from "./style.js";
const V = new THREE.Vector3(), W = new THREE.Vector3(), R = new THREE.Ray(), R2 = new THREE.Ray(), N2 = new THREE.Vector2(), B3 = new THREE.Box3(), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])), borne = (v, a, b) => Math.max(a, Math.min(b, v)), tour = a => Math.atan2(Math.sin(a), Math.cos(a));
const el = (c, h = "", t = "div") => { const e = document.createElement(t); e.className = c; e.innerHTML = h; return e; };
/** Hanches assises à 45 cm du sol : hauteur à laquelle poser les pieds pour que le corps touche le coussin. */
const FESSES = .43;

export class Piaule {
  /** o : { salle, renderer, camera, touches (réglages), nomTouche, sensi, sacs, groupe(), fin(raison), roue(f), paye(n), nouveautes(m), copie(b), lance(cb) } */
  constructor(o, b) {
    Object.assign(this, { salle: o.salle, renderer: o.renderer, camera: o.camera, o, chef: b.chef, deco: [...(b.deco || [])], pieces: b.coins, avant: b.avant, ferme: !b.invites, sacs: o.sacs || [], L: o.nomTouche, T: new Set(), gens: new Map(), sx: innerWidth / 2, sy: innerHeight / 2, lacet: Math.PI, tangage: .25, dist: 2.7, deco3: false });
    this.hote = b.hote; this.paye = o.paye; this.st = el("", CSS, "style"); document.head.append(this.st); this.dom = el(""); this.dom.id = "piaule"; document.body.append(this.dom);
    this.haut(); this.noms = el("pl-noms"); this.ditE = el("pl-dit"); this.aideE = el("pl-aide"); this.dom.append(this.noms, this.ditE, this.aideE);
    this.piece = new Piece(this.renderer); this.piece.batit(b.t, b.m, b.s, b.p, b.a); for (const [k, ...q] of b.o) this.piece.pose(k, q); for (const g of b.gens) this.entre(g, g.sid === b.moi);
    this.son = new Son(this.salle, this.chef, t => this.dit(t)); this.lecteur = new Lecteur(this); this.son.recoit(b.mus); if (this.chef) this.edition = new Edition(this); this.ecoute(); this.entrees(); this.bulle(); this.t = 0;
  }
  // ---------- Messages ----------
  ecoute() {
    const s = this.salle, sur = (k, f) => s.onMessage(k, m => { if (!this.fini) try { f(m); } catch (e) { console.error("piaule", k, e); } });
    sur("pos", ([sid, x, y, z, a, e]) => { const g = this.gens.get(sid); if (g && !g.moi) g.but = [x, y, z, a, e]; }); sur("entre", g => { this.entre(g); this.dit(`${g.nom} entre.`); audio.play("notify"); }); sur("sort", sid => this.sort(sid)); sur("emote", ([sid, id]) => { const g = this.gens.get(sid); if (g) g.c.playEmote(id); });
    sur("pose", ({ k, o, n }) => { if (this.chef) { if (n) this.edition.confirme({ k, n }); return; } this.piece.objets.has(k) ? this.piece.bouge(k, o) : this.piece.pose(k, o); }); sur("ote", L => { for (const k of L) this.piece.ote(k); this.leve(true); });
    sur("peint", h => { const t = this.piece; t.batit(t.taille.id, h.m, h.s, h.p); }); sur("amb", a => { this.piece.regleAmb(a); this.edition?.onglet === "piece" && this.edition.dessine(); });
    sur("tout", b => { this.avant = b.avant; if (this.edition) this.edition.fait.length = this.edition.defait.length = 0; for (const k of [...this.piece.objets.keys()]) this.piece.ote(k); this.piece.batit(b.t, b.m, b.s, b.p, b.a); for (const [k, ...q] of b.o) this.piece.pose(k, q); this.leve(true); this.cadreDeco(); this.edition?.dessine(); });
    sur("apres", m => this.lecteur.apres(m)); sur("backup", b => this.o.copie(b)); sur("unlock", m => this.o.nouveautes(m)); sur("fin", r => this.part(r)); s.onLeave(c => { if (!this.fini) this.part(c === 1000 ? "" : "Connexion perdue."); });
  }
  entre(g, moi = false) {
    this.sort(g.sid); const c = new Character(g.skin); c.blinks = true; c.setBag(g.bag); this.piece.scene.add(c.root); const [x, y, z, a, e] = g.pos, q = { ...g, moi, c, x, y, z, a, e: 0, but: [x, y, z, a, e], v: 0 }; c.root.position.set(x, y, z); c.root.rotation.y = a; this.gens.set(g.sid, q); q.ombre = this.rondOmbre(); if (moi) { this.moi = q; this.lacet = a; } else { q.nomE = el(""); q.nomE.textContent = g.nom; this.noms.append(q.nomE); } this.sansOmbre(c); if (this.edition?.onglet === "piece") this.edition.dessine();
  }
  /** Les ombres de la pièce sont figées : celle des gens est un simple rond doux sous leurs pieds. */
  rondOmbre() { if (!this.omT) { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, "rgba(0,0,0,.5)"); d.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = d; g.fillRect(0, 0, 64, 64); this.omT = new THREE.CanvasTexture(c); this.omM = new THREE.MeshBasicMaterial({ map: this.omT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); this.omG = new THREE.PlaneGeometry(.95, .95).rotateX(-Math.PI / 2); } const m = new THREE.Mesh(this.omG, this.omM); m.renderOrder = 1; this.piece.scene.add(m); return m; }
  sansOmbre(c) { c.root.traverse(o => { if (o.castShadow) o.castShadow = false; }); }
  sort(sid) { const g = this.gens.get(sid); if (!g) return; this.gens.delete(sid); g.ombre.removeFromParent(); g.nomE?.remove(); g.c.root.removeFromParent(); g.c.dispose(); if (this.edition?.onglet === "piece") this.edition.dessine(); }
  // ---------- Écran ----------
  haut() {
    const h = this.hautE = el("pl-haut", `<h1>${this.chef ? "Ta piaule" : "Chez " + esc(this.hote)}</h1>${this.chef ? `<button class="pl-b" data-a="deco">Décorer <kbd>F</kbd></button><button class="pl-b" data-a="invite">Inviter mes potes</button>` : ""}<button class="pl-b" data-a="roue">Emotes <kbd>${esc(this.L(this.o.touches.emote))}</kbd></button><button class="pl-b" data-a="sortir">Sortir</button>`); this.dom.append(h);
    h.onclick = e => { const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return; e.target.closest("button").blur(); audio.play("click"); ({ deco: () => this.decore(), invite: () => this.o.invite(), sortir: () => this.part(""), roue: () => this.roue() })[a](); }; if (this.chef) { this.piecesE = el("pl-pieces"); this.dom.append(this.piecesE); }
  }
  dit(t, ms = 2600) { if (!t || this.fini) return; this.ditE.textContent = t; this.ditE.classList.add("on"); clearTimeout(this.dt); this.dt = setTimeout(() => this.ditE.classList.remove("on"), ms); }
  demande(titre, texte, bouton, f) { const d = el("pl-mod", `<form><h3>${esc(titre)}</h3><div>${esc(texte)}</div><div class="r"><button type="button" class="pl-b" data-non>Annuler</button><button class="pl-b fort">${esc(bouton)}</button></div></form>`); this.dom.append(d); const q = () => { d.remove(); this.mod = null; }; this.mod = q; d.onclick = e => { if (e.target === d || e.target.closest("[data-non]")) { e.preventDefault(); q(); } }; d.firstChild.onsubmit = e => { e.preventDefault(); q(); f(); }; d.querySelector(".fort").focus(); }
  get fenetre() { return !!(this.mod || this.lecteur?.mod || this.lecteur?.ouvert || this.roueOuverte); }
  /** Une fenêtre s'ouvre ou se ferme : souris libre, aides à jour. */
  libre() { if (this.fenetre && document.pointerLockElement) document.exitPointerLock(); this.bulle(); }
  bulle() { if (!this.aideE || this.fini) return; const k = (t, x) => `<kbd>${esc(t)}</kbd> ${x}`, B = this.o.touches; let h = ""; if (this.fenetre) h = ""; else if (this.deco3) h = this.edition?.aide() || ""; else if (!this.verrou) h = "Clique dans la pièce pour te déplacer"; else if (this.assis) h = k(this.L(B.interact), "se lever"); else if (this.pres) h = k(this.L(B.interact), this.pres.couche ? "s'allonger" : "s'asseoir"); if (h !== this.ah) { this.ah = h; this.aideE.innerHTML = h; this.aideE.hidden = !h; } if (this.piecesE) this.piecesE.textContent = `${this.pieces} pièces`; }
  roue() { if (this.fenetre) return; this.roueOuverte = true; this.libre(); this.o.roue(id => { this.roueOuverte = false; if (id) { this.leve(); this.moi.c.playEmote(id); this.salle.send("emote", id); this.prendSouris(); } this.bulle(); }); }
  decore(on = !this.deco3) { if (!this.chef || on === this.deco3) return; this.deco3 = on; this.hautE.querySelector('[data-a="deco"]').classList.toggle("on", on); this.leve(); if (on) { if (document.pointerLockElement) document.exitPointerLock(); this.cadreDeco(); } this.edition.montre(on); this.gens.forEach(g => { if (g.nomE) g.nomE.hidden = on; }); this.T.clear(); this.bulle(); audio.play(on ? "open" : "close"); if (!on) { this.piece.masque(null); this.prendSouris(); } }
  cadreDeco() { const { w, d } = this.piece.taille; this.cible = new THREE.Vector3(0, .4, 0); this.dl = this.dl ?? .62; this.dt2 = this.dt2 ?? .82; this.dd = Math.max(w, d) * 1.25 + 2.6; }
  // ---------- Souris et clavier ----------
  prendSouris() { if (this.deco3 || this.fenetre || this.fini) return; try { const p = this.renderer.domElement.requestPointerLock(); p?.catch?.(() => {}); } catch { /* refusé */ } }
  rayon() { N2.set(this.sx / innerWidth * 2 - 1, 1 - this.sy / innerHeight * 2); R.origin.setFromMatrixPosition(this.camera.matrixWorld); R.direction.set(N2.x, N2.y, .5).unproject(this.camera).sub(R.origin).normalize(); return R; }
  entrees() {
    const a = this.stop = new AbortController(), on = (c, k, f, o) => c.addEventListener(k, f, { signal: a.signal, ...o }), cv = this.renderer.domElement;
    on(document, "pointerlockchange", () => { this.verrou = document.pointerLockElement === cv; if (!this.verrou) this.T.clear(); this.bulle(); });
    on(addEventListener ? window : document, "mousemove", e => { this.sx = e.clientX; this.sy = e.clientY; if (this.verrou) { const s = this.o.sensi(); this.lacet -= e.movementX * s; this.tangage = borne(this.tangage + e.movementY * s, -1.2, 1.35); } else if (this.deco3 && this.droit) { this.dl -= e.movementX * .006; this.dt2 = borne(this.dt2 + e.movementY * .005, .12, 1.5); } else if (this.deco3 && e.target === cv) { if (this.vide && Math.hypot(this.sx - this.vide[0], this.sy - this.vide[1]) > 5) this.tourneVue = true; if (this.tourneVue) { this.dl -= e.movementX * .006; this.dt2 = borne(this.dt2 + e.movementY * .005, .12, 1.5); } else this.edition.glisse(e.buttons & 1); } });
    on(cv, "mousedown", e => { if (this.fenetre) return; if (!this.deco3) { if (!this.verrou && e.button === 0) this.prendSouris(); return; } document.activeElement?.blur?.(); if (e.button === 2) { this.droit = true; this.dr = [e.clientX, e.clientY]; } else if (e.button === 0) { this.vide = this.edition.bas() ? null : [e.clientX, e.clientY]; } });
    on(window, "mouseup", e => { if (e.button === 2) { if (this.droit && this.dr && Math.hypot(e.clientX - this.dr[0], e.clientY - this.dr[1]) < 5 && this.deco3) this.edition.echappe(); this.droit = false; return; } const t = this.tourneVue; this.vide = null; this.tourneVue = false; this.edition && (this.edition.tir = null); if (t) return; if (this.deco3 && e.button === 0 && e.target === cv && !this.fenetre) this.edition.haut(); }); on(cv, "contextmenu", e => e.preventDefault()); on(window, "blur", () => { this.T.clear(); this.droit = false; });
    on(window, "wheel", e => { if (this.fenetre || e.target !== cv && !this.verrou) return; const s = Math.sign(e.deltaY || e.deltaX); if (!s) return; e.preventDefault(); if (this.deco3) { if (!this.edition.molette(s, e.shiftKey)) this.dd = borne(this.dd * (1 + s * .1), 2, 34); } else this.dist = borne(this.dist + s * .45, 0, 5); }, { passive: false });
    on(window, "keydown", e => this.touche(e), { capture: true }); on(window, "keyup", e => this.T.delete(e.code), { capture: true });
    // un fichier lâché n'importe où ne doit pas remplacer la page ; chez soi, il va dans la musique
    on(window, "dragover", e => { e.preventDefault(); if (this.chef && !this.lecteur.ouvert && e.dataTransfer?.types?.includes("Files")) this.lecteur.montre(true); }); on(window, "drop", e => e.preventDefault());
  }
  touche(e) {
    const c = e.code, B = this.o.touches, champ = e.target.closest?.("input[type=text],textarea"); if (champ) { if (c === "Escape") { champ.blur(); this.mod?.(); this.lecteur.mod?.(); e.stopPropagation(); } return; } if (this.roueOuverte) return; const pris = () => { e.preventDefault(); e.stopPropagation(); };
    if (c === "Escape") { pris(); if (this.mod) return this.mod(); if (this.lecteur.mod) return this.lecteur.mod(); if (this.lecteur.ouvert) return this.lecteur.montre(false); if (this.deco3) { if (!this.edition.touche(c)) this.decore(false); this.bulle(); } return; } if (this.mod || this.lecteur.mod) return;
    if (!e.repeat && !e.ctrlKey) { if ((e.key || "").toLowerCase() === "m" && this.chef) { pris(); return this.lecteur.montre(); } if (this.lecteur.ouvert) return; if (c === "KeyF" && this.chef) { pris(); return this.decore(); } if (c === B.emote && !this.deco3) { pris(); return this.roue(); } } if (this.lecteur.ouvert) return;
    if (this.deco3 && this.edition.touche(c, e.ctrlKey || e.metaKey)) { pris(); return this.bulle(); } if (e.ctrlKey && !this.verrou) return; if (["Space", "Tab", "AltLeft", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(c)) e.preventDefault(); this.T.add(c);
    if (!this.deco3 && !e.repeat) { if (c === B.sprint) this.court = !this.court; if (c === B.interact) { pris(); this.assis ? this.leve() : this.pres && this.assoit(this.pres); } else if (c === B.jump && !this.assis && this.sol) { this.vy = 4.3; this.sol = false; } }
  }
  // ---------- S'asseoir ----------
  cherche() {
    const m = this.moi; let best = null, bd = 1.35; V.set(m.x, m.y, m.z); for (const q of this.piece.objets.values()) if (q.m) for (const s of q.m.assises) { W.set(s[0], s[1], s[2]).applyMatrix4(q.mat); const d = Math.hypot(W.x - m.x, W.z - m.z); if (d < bd && Math.abs(W.y - m.y) < 1.3 && ![...this.gens.values()].some(g => !g.moi && g.e > 2 && Math.hypot(g.x - W.x, g.z - W.z) < .35)) { bd = d; best = { x: W.x, y: W.y, z: W.z, a: tour(q.o[4] * Math.PI / 180 + s[3]), couche: !!s[4], k: q.k }; } } if (!!best !== !!this.pres || best?.couche !== this.pres?.couche) { this.pres = best; this.bulle(); } else this.pres = best;
  }
  assoit(s) { const m = this.moi; this.assis = s; m.c.cancelEmote(); this.avant = [m.x, m.y, m.z]; m.x = s.x; m.z = s.z; m.a = s.a; m.y = s.y - (s.couche ? .11 : FESSES); m.e = s.couche ? 4 : 3; this.lacet = s.couche ? this.lacet : s.a + .5; this.pose(m); audio.play("equip", { vol: .4 }); this.bulle(); }
  leve(force) { if (!this.assis) return; if (force && this.piece.objets.has(this.assis.k)) return; const m = this.moi; [m.x, m.y, m.z] = this.avant; m.e = 0; this.assis = null; this.pose(m); this.bulle(); }
  /** Attitude d'un personnage selon son état : 0 debout, 1 marche, 2 court, 3 assis, 4 couché, 5 en l'air. */
  pose(g) { if (g.ep === g.e) return; const av = g.ep; g.ep = g.e; if (av === 3 || av === 4) g.c.cancelEmote(); if (g.e === 3) play(g.c, "assis", { dur: Infinity }); else if (g.e === 4) g.c.playEmote("sleep"); else g.c.setState(["idle", "walk", "run", , , "jump"][g.e] || "idle"); }
  // ---------- Chaque image ----------
  marche(dt) {
    const m = this.moi, T = this.T, B = this.o.touches; if (this.assis || this.deco3 || !this.verrou) { if (!this.assis && m.e < 3) m.e = 0; } let x = 0, z = 0; if (!this.deco3 && this.verrou) { x = (T.has(B.right) || T.has("ArrowRight") ? 1 : 0) - (T.has(B.left) || T.has("ArrowLeft") ? 1 : 0); z = (T.has(B.forward) || T.has("ArrowUp") ? 1 : 0) - (T.has(B.back) || T.has("ArrowDown") ? 1 : 0); } if (this.assis) { if (x || z || T.has(B.jump)) this.leve(); else { this.gare(m); return; } }
    const l = Math.hypot(x, z), v = l ? ((this.o.bascule() ? this.court : T.has(B.sprint)) ? 3.9 : 2.1) : 0; if (!l) this.court = false; m.v += (v - m.v) * Math.min(1, dt * 12); if (l) { const a = this.lacet + Math.atan2(-x, z); m.a += tour(a - m.a) * Math.min(1, dt * 12); m.dir = a; } if (m.v > .05) { m.x += Math.sin(m.dir) * m.v * dt; m.z += Math.cos(m.dir) * m.v * dt; }
    V.set(m.x, m.y, m.z); const sol = this.piece.cogne(V); m.x = V.x; m.z = V.z; if (!this.sol || this.vy > 0) { this.vy = (this.vy || 0) - 12.5 * dt; m.y += this.vy * dt; if (m.y <= sol && this.vy <= 0) { m.y = sol; this.vy = 0; this.sol = true; } } else if (sol < m.y - .05) { if (m.y - sol > .45) this.sol = false; else m.y += (sol - m.y) * Math.min(1, dt * 14); } else m.y += (sol - m.y) * Math.min(1, dt * 16); const haut = this.piece.taille.h - 1.85; if (m.y > haut) { m.y = haut; this.vy = Math.min(0, this.vy); }
    m.e = !this.sol ? 5 : m.v > 2.9 ? 2 : m.v > .25 ? 1 : 0; if (m.c.overlay && m.e === 0) m.e = 0; this.gare(m);
  }
  gare(m) { this.pose(m); m.c.root.position.set(m.x, m.y, m.z); m.c.root.rotation.y = m.a; const t = performance.now(), s = [m.x, m.y, m.z, tour(m.a), m.e].map((v, i) => i < 4 ? +v.toFixed(3) : v), k = s.join(); if (k !== this.ds && t - (this.dp || 0) > 66) { this.ds = k; this.dp = t; this.salle.send("pos", s); } }
  oeil(dt) {
    const c = this.camera, { w, d, h } = this.piece.taille; if (this.deco3) { const T = this.T, B = this.o.touches, x = (T.has(B.right) ? 1 : 0) - (T.has(B.left) ? 1 : 0), z = (T.has(B.forward) ? 1 : 0) - (T.has(B.back) ? 1 : 0), v = dt * this.dd * .55, s = Math.sin(this.dl), q = Math.cos(this.dl); this.cible.x = borne(this.cible.x + (x * q - z * s) * v, -w / 2, w / 2); this.cible.z = borne(this.cible.z + (-x * s - z * q) * v, -d / 2, d / 2); const p = Math.cos(this.dt2) * this.dd; c.position.set(this.cible.x + s * p, this.cible.y + Math.sin(this.dt2) * this.dd, this.cible.z + q * p); c.lookAt(this.cible); const k = innerWidth > 1000 ? 205 : 0; if (this.vo !== k + "|" + innerWidth + "|" + innerHeight) { this.vo = k + "|" + innerWidth + "|" + innerHeight; c.setViewOffset(innerWidth, innerHeight, -k, 0, innerWidth, innerHeight); } this.moi.c.root.visible = true; c.updateMatrixWorld(); this.piece.masque(c.position); return; }
    if (this.vo) { this.vo = null; c.clearViewOffset(); } const m = this.moi, th = m.y + (this.assis ? this.assis.couche ? 1 : 1.12 : 1.6), D = this.dist; V.set(m.x, this.ty = this.ty === undefined ? th : this.ty + (th - this.ty) * Math.min(1, dt * 12), m.z); const ct = Math.cos(this.tangage), fx = Math.sin(this.lacet) * ct, fy = -Math.sin(this.tangage), fz = Math.cos(this.lacet) * ct; const pov = D < .5; m.c.root.visible = !pov; m.ombre.visible = !pov;
    if (pov) { c.position.set(V.x + Math.sin(m.a) * .06, V.y + .04, V.z + Math.cos(m.a) * .06); } else { V.x += -fz / (ct || 1) * .28; V.z += fx / (ct || 1) * .28; let t = D; R2.origin.copy(V); R2.direction.set(-fx, -fy, -fz); for (const [o, k, lo, hi] of [[V.x, -fx, -w / 2 + .12, w / 2 - .12], [V.y, -fy, .12, h - .12], [V.z, -fz, -d / 2 + .12, d / 2 - .12]]) if (Math.abs(k) > 1e-4) t = Math.min(t, Math.max(.3, ((k > 0 ? hi : lo) - o) / k)); for (const q of this.piece.objets.values()) { if (q.cache || q.groupe || q.m.o.pose === "T") continue; R.copy(R2).applyMatrix4(q.inv); B3.copy(q.boite).expandByScalar(.16); if (B3.containsPoint(R.origin)) continue; if (R.intersectBox(B3, W)) { const e = W.applyMatrix4(q.mat).distanceTo(V) - .12; if (e < t) t = Math.max(.35, e); } } this.dc = this.dc === undefined || t < this.dc ? t : this.dc + (t - this.dc) * Math.min(1, dt * 6); c.position.copy(V).addScaledVector(R2.direction, this.dc); c.position.x = borne(c.position.x, -w / 2 + .12, w / 2 - .12); c.position.z = borne(c.position.z, -d / 2 + .12, d / 2 - .12); c.position.y = borne(c.position.y, .12, h - .12); }
    W.set(c.position.x + fx, c.position.y + fy, c.position.z + fz); c.lookAt(W); c.updateMatrixWorld();
  }
  avance(dt) {
    if (this.fini) return; this.t += dt; dt = Math.min(dt, .05); this.marche(dt); if (!this.deco3 && !this.assis && (this.tc = (this.tc || 0) - dt) <= 0) { this.tc = .15; this.cherche(); }
    for (const g of this.gens.values()) { if (!g.moi) { const b = g.but, k = Math.min(1, dt * 11), ox = g.x, oz = g.z; if (Math.hypot(b[0] - g.x, b[2] - g.z) > 2.5 || b[4] > 2 && b[4] < 5 !== (g.e > 2 && g.e < 5)) { g.x = b[0]; g.y = b[1]; g.z = b[2]; g.a = b[3]; } else { g.x += (b[0] - g.x) * k; g.y += (b[1] - g.y) * k; g.z += (b[2] - g.z) * k; g.a += tour(b[3] - g.a) * k; } g.v = Math.hypot(g.x - ox, g.z - oz) / (dt || 1); g.e = b[4]; this.pose(g); g.c.root.position.set(g.x, g.y, g.z); g.c.root.rotation.y = g.a; } g.c.update(dt, g.v); if (g.c.bag?.userData.cochon) { g.c.root.updateMatrixWorld(); balanceGroin(g.c.root, g.c.bag, false); } g.ombre.position.set(g.x, (g.e > 2 && g.e < 5 ? 0 : g.y) + .012, g.z); }
    if ((this.to = (this.to || 0) - dt) <= 0) { this.to = 1; for (const g of this.gens.values()) this.sansOmbre(g.c); } this.oeil(dt); const p = this.piece; if (p.lampesSales || (this.tl = (this.tl || 0) - dt) <= 0) { p.lampesSales = false; this.tl = .4; p.allume(this.deco3 ? this.cible : this.moi.c.root.position); } p.anime(this.t, dt, this.son.basses()); if (p.ombre) { p.ombre = false; p.sol.shadow.needsUpdate = true; } this.lecteur.tic(); this.edition?.tic();
    if (!this.deco3) for (const g of this.gens.values()) if (g.nomE) { V.set(g.x, g.y + (g.e === 4 ? .9 : g.e === 3 ? 1.6 : 2.02), g.z).project(this.camera); const v = V.z < 1 && Math.abs(V.x) < 1.1; g.nomE.style.display = v ? "" : "none"; if (v) g.nomE.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; }
  }
  // ---------- Sortie ----------
  part(raison) { if (this.fini || this.partant) return; this.partant = true; this.o.fin(raison); }
  dispose() {
    if (this.fini) return; this.fini = true; this.stop.abort(); clearTimeout(this.dt); if (document.pointerLockElement) document.exitPointerLock(); this.camera.clearViewOffset(); this.lecteur.dispose(); this.son.dispose(); this.edition?.dispose(); for (const s of [...this.gens.keys()]) this.sort(s); this.omT?.dispose(); this.omM?.dispose(); this.omG?.dispose(); this.piece.dispose(); this.dom.remove(); this.st.remove(); fermeBase(); this.salle.removeAllListeners?.(); this.salle.leave(true).catch?.(() => {});
  }
}
/** Ouvre la salle (la sienne, ou celle d'un pote), attend son contenu puis fabrique la pièce. */
export async function ouvre(o) {
  const salle = o.id ? await o.client.joinById(o.id, { token: o.jeton }) : await o.client.create("piaule", { token: o.jeton }); const f = {}; for (const k of ["send", "sendBytes"]) { f[k] = salle[k].bind(salle); salle[k] = (...a) => { if (salle.connection?.isOpen !== false) f[k](...a); }; }
  const tot = [], b = await new Promise((ok, non) => { const t = setTimeout(() => non(new Error("La piaule ne répond pas.")), 12000); salle.onMessage("bonjour", b => { clearTimeout(t); ok(b); }); salle.onMessage("*", (k, m) => { if (tot.length < 200) tot.push([k, m]); }); salle.onLeave(() => non(new Error("La piaule s'est fermée."))); });
  const v = new Piaule({ ...o, salle }, b); tot.forEach(([k, m]) => { if (k !== "*") salle.dispatchMessage?.(k, m); }); tot.length = 0; return v;
}
