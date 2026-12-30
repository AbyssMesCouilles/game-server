// Braquage, phase de repérage : un petit drone survole le lieu, le toit s'ouvre étage par étage, on voit les rondes, on choisit son
// entrée et son atout, puis toute l'équipe se déclare prête.
import * as THREE from "three";
import H from "../../shared/heist.js";
import { audio } from "./audio.js";
import { settings, keyLabel } from "./settings.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const LETTRES = "ABCDEFG", INTRO = 4.6;

export class HeistPlan {
  constructor(V) { this.V = V; this.g = V.g; this.actif = false; this.dom = null; }
  ouvrir(m) {
    const V = this.V, D = V.D; this.m = m; this.fin = V.now + m.left; this.actif = true; this.t = 0; this.pret = false; document.body.classList.add("h-plan");
    this.etages = D.etages.slice().sort((a, b) => a.y - b.y); this.toit = Math.max(...this.etages.map(e => e.y + e.h)) + 1.2; this.choix = this.etages.length; this.cut = this.toit + 40; this.e = V.moi()?.e ?? 0; this.at = V.moi()?.at?.[0] || null;
    const xs = D.zones.flatMap(z => [z.x0, z.x1]), zs = D.zones.flatMap(z => [z.z0, z.z1]); this.c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; const R = V.map.half; this.R = R; this.cam = { yaw: Math.PI * 0.18, pitch: 0.95, dist: R * 1.7, x: this.c[0], z: this.c[1] }; this.auto = true;
    const f = this.g.scene.fog; if (f) { this.fog = [f.near, f.far]; f.near = R * 5; f.far = R * 9; } this.far = this.g.camera.far; this.g.camera.far = Math.max(this.far, 600);
    addEventListener("keydown", this.kd, true); addEventListener("keyup", this.ku, true); this.ui(); this.equipe(); this.libre(true); V.son.drone(true);
  }
  /** Souris libre pour cliquer dans le plan, puis rendue au jeu. */
  libre(on) { const g = this.g; g.invOpen = on; if (on) { g.dropInput(); if (document.pointerLockElement) document.exitPointerLock(); } g.onInventory?.(on); }
  ui() {
    const V = this.V, D = V.D, m = this.m, L = H.BY_LIEU.get(m.lieu) || {}, dif = m.inf ? `Tournée · étage ${m.level}` : H.DIFFS[m.d - 1]?.nom || "", R = this.dom = document.createElement("div"); R.className = "h-planui"; const on = m.loot.filter(s => s).length, val = V.loot.reduce((a, l) => a + (l.on ? l.v : 0), 0);
    R.innerHTML = `<div class="hp-scan"></div><i class="hp-c a"></i><i class="hp-c b"></i><i class="hp-c c"></i><i class="hp-c d"></i><div class="hp-rec"><i></i> DRONE 02 <span></span></div>
      <section class="hp-g"><h1>${esc(V.map.name)}</h1><p class="hp-dif">${esc(dif)}${m.inf ? ` · ${"❤".repeat(Math.max(0, m.run?.vies || 0))}` : ""}</p><p>${esc(V.map.desc || "")}</p>
        <div class="hp-obj"><b>${on} butins</b><span>${H.argent(val)}</span></div><div class="hp-obj"><b>${m.guards.length} personnes</b><span>${m.cams.length} caméras · ${m.lasers.length} lasers</span></div>
        <h2>Ton entrée</h2><div class="hp-ent">${D.entrees.map((e, i) => `<button data-e="${i}"><kbd>${LETTRES[i]}</kbd><span><b>${esc(e.nom)}</b><small>${esc(e.desc || "")}</small></span><u></u></button>`).join("")}</div>
        <h2>À retenir</h2><p class="hp-k"><kbd>${keyLabel(settings.binds.interact)}</kbd> dans son dos : étrangler · <kbd>${keyLabel(settings.binds.attack)}</kbd> de près : crosse · <kbd>${keyLabel(settings.binds.throw)}</kbd> maintenu : viser et lancer un objet · <kbd>${keyLabel(settings.binds.zoom)}</kbd> marquer un garde</p><ul class="hp-notes">${(D.notes || []).map(n => `<li>${esc(n)}</li>`).join("")}</ul></section>
      <section class="hp-d"><h2>${m.inf ? "Tes atouts" : "Ton atout"}</h2><div class="hp-at"></div><h2>L'équipe</h2><div class="hp-eq"></div></section>
      <nav class="hp-et"><button data-f="${this.etages.length}">Toit</button>${this.etages.map((e, i) => [e, i]).reverse().map(([e, i]) => `<button data-f="${i}">${esc(e.nom || "Niveau " + i)}</button>`).join("")}</nav>
      <div class="hp-bas"><span class="hp-aide">Glisse pour tourner · molette pour zoomer · ZQSD pour te déplacer</span><button class="hp-pret">PRÊT</button><span class="hp-t"></span></div>`;
    document.body.appendChild(R); if (V.spec()) R.classList.add("spec"); const q = s => R.querySelector(s); this.E = { at: q(".hp-at"), eq: q(".hp-eq"), t: q(".hp-t"), pret: q(".hp-pret"), rec: q(".hp-rec span") };
    R.querySelectorAll("[data-e]").forEach(b => b.onclick = () => this.entree(+b.dataset.e)); R.querySelectorAll("[data-f]").forEach(b => b.onclick = () => this.etage(+b.dataset.f)); this.E.pret.onclick = () => { this.pret = !this.pret; audio.play(this.pret ? "play" : "back"); this.env({ r: this.pret }); };
    let drag = null; const bas = e => { if (e.target.closest("button,section,nav")) return; drag = [e.clientX, e.clientY, 0]; R.setPointerCapture(e.pointerId); };
    R.onpointerdown = bas; R.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag[0] = e.clientX; drag[1] = e.clientY; drag[2] += Math.abs(dx) + Math.abs(dy); if (e.buttons & 2 || e.shiftKey) this.glisse(-dx * 0.0016 * this.cam.dist, -dy * 0.0016 * this.cam.dist); else { this.cam.yaw -= dx * 0.005; this.cam.pitch = clamp(this.cam.pitch + dy * 0.004, 0.35, 1.52); } this.auto = false; };
    R.onpointerup = e => { if (drag && drag[2] < 6) this.clic(e.clientX, e.clientY); drag = null; }; R.onwheel = e => { e.preventDefault(); this.auto = false; this.cam.dist = clamp(this.cam.dist * (e.deltaY > 0 ? 1.1 : 0.9), 12, this.R * 2.4); }; R.oncontextmenu = e => e.preventDefault(); this.atouts(); this.marque();
  }
  env(o) { this.V.room.send("h:ready", o); }
  entree(i) { this.e = i; audio.play("click"); this.env({ e: i }); this.marque(); const p = this.V.D.entrees[i].p; this.vise = [p[0], p[2]]; }
  etage(i) { this.choix = i; this.auto = false; audio.play("click"); this.V.son.bip(0.6); this.marque(); }
  marque() { const R = this.dom; if (!R) return; R.querySelectorAll("[data-e]").forEach(b => b.classList.toggle("on", +b.dataset.e === this.e)); R.querySelectorAll("[data-f]").forEach(b => b.classList.toggle("on", +b.dataset.f === this.choix)); }
  clic(x, y) { const k = this.V.kx; let b = -1, d = 30; this.V.D.entrees.forEach((e, i) => { const p = this.V.proj(e.p[0], e.p[1] + 2.4, e.p[2]), q = Math.hypot(p.x / k - x, p.y / k - y); if (p.s && q < d) { d = q; b = i; } }); if (b >= 0) this.entree(b); }
  atouts() {
    const V = this.V, me = V.moi(), E = this.E; if (!E) return; if (this.m.inf) { const l = (me?.at || []).map(id => H.BY_ATOUT.get(id)).filter(Boolean); E.at.innerHTML = l.length ? l.map(a => `<div class="hp-a on"><i>${a.ico}</i><span><b>${esc(a.nom)}</b><small>${esc(a.desc)}</small></span></div>`).join("") : "<p>Rien pour l'instant : tu en choisis un après chaque étage réussi.</p>"; return; }
    const et = V.g.heistStars ?? 0; E.at.innerHTML = H.ATOUTS.filter(a => !a.tournee).map(a => { const ok = !a.min || et >= a.min; return `<button class="hp-a ${this.at === a.id ? "on" : ""}" data-a="${a.id}" ${ok ? "" : "disabled"}><i>${ok ? a.ico : "🔒"}</i><span><b>${esc(a.nom)}</b><small>${ok ? esc(a.desc) : `Encore ${a.min - et} étoile${a.min - et > 1 ? "s" : ""}`}</small></span></button>`; }).join("");
    E.at.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { this.at = this.at === b.dataset.a ? null : b.dataset.a; audio.play("click"); this.env({ at: this.at }); this.atouts(); });
  }
  equipe() {
    if (!this.dom) return; const V = this.V, c = V.crew, l = Object.entries(c), n = l.filter(([, q]) => q.r).length; this.E.eq.innerHTML = l.map(([s, q]) => `<div class="${q.r ? "ok" : ""}"><kbd>${LETTRES[q.e]}</kbd><b>${esc(V.nomDe(s))}</b><span>${q.r ? "Prêt" : "Repère les lieux"}</span></div>`).join(""); this.pret = !!V.moi()?.r; this.E.pret.classList.toggle("on", this.pret); this.E.pret.textContent = this.pret ? `EN ATTENTE ${n}/${l.length}` : "PRÊT";
    this.dom.querySelectorAll("[data-e]").forEach(b => { b.querySelector("u").textContent = l.filter(([s, q]) => q.e === +b.dataset.e).map(([s]) => V.nomDe(s)).join(", "); }); if (this.m.inf) this.atouts();
  }
  glisse(dx, dz) { const s = Math.sin(this.cam.yaw), c = Math.cos(this.cam.yaw); this.cam.x = clamp(this.cam.x + dx * c + dz * s, -this.R, this.R); this.cam.z = clamp(this.cam.z - dx * s + dz * c, -this.R, this.R); this.vise = null; }
  update(dt) {
    if (!this.actif || !this.E) return; this.t += dt; const g = this.g, k = this.g.keys, touche = (...l) => l.some(c => this.touches?.has(c)); const s = Math.max(0, (this.fin - this.V.now) / 1000); const reste = Math.ceil(s); if (reste !== this.resteVu) { this.resteVu = reste; this.E.t.textContent = "Départ dans " + reste + " s"; this.E.t.classList.toggle("vite", s < 11); } const alt = Math.round(this.cam.dist * Math.sin(this.cam.pitch)), bat = Math.max(7, 100 - Math.floor(this.t * 0.8)); if (alt !== this.altVue || bat !== this.batVue) { this.altVue = alt; this.batVue = bat; this.E.rec.textContent = `ALT ${alt} M · BAT ${bat} %`; }
    const D = { x: (touche("KeyD", "ArrowRight") ? 1 : 0) - (touche("KeyA", "ArrowLeft") ? 1 : 0), z: (touche("KeyS", "ArrowDown") ? 1 : 0) - (touche("KeyW", "ArrowUp") ? 1 : 0) }; if (D.x || D.z) { this.auto = false; this.glisse(D.x * dt * this.cam.dist * 0.7, D.z * dt * this.cam.dist * 0.7); }
    if (this.vise) { this.cam.x = lerp(this.cam.x, this.vise[0] * 0.55 + this.c[0] * 0.45, dt * 3); this.cam.z = lerp(this.cam.z, this.vise[1] * 0.55 + this.c[1] * 0.45, dt * 3); }
    if (this.auto) { this.cam.yaw += dt * 0.07; if (this.t > INTRO && this.t - dt <= INTRO) { this.choix = this.etages.length - 1; this.V.son.toit(); this.marque(); } }
    const but = this.choix >= this.etages.length ? this.toit : this.etages[this.choix].y + this.etages[this.choix].h - 0.12; if (this.cut > this.toit + 1) this.cut = this.toit; this.cut = lerp(this.cut, but, Math.min(1, dt * 3.2)); if (Math.abs(this.cut - but) < 0.01) this.cut = but;
  }
  camera() {
    const cam = this.g.camera, C = this.cam, k = ease(clamp(this.t / INTRO, 0, 1)), dist = C.dist * (2.1 - 1.1 * k), pitch = clamp(C.pitch + (1 - k) * 0.35, 0.3, 1.53), yaw = C.yaw - (1 - k) * 1.5, h = Math.sin(this.t * 0.9) * 0.25, y0 = this.choix < this.etages.length ? this.etages[this.choix].y : 2;
    this.ty = lerp(this.ty ?? y0, y0, 0.08); cam.position.set(C.x + Math.sin(yaw) * Math.cos(pitch) * dist, this.ty + Math.sin(pitch) * dist + h, C.z + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(C.x, this.ty, C.z); cam.rotateZ(Math.sin(this.t * 0.6) * 0.006); if (cam.fov !== 46) { cam.fov = 46; } cam.updateProjectionMatrix(); this.g.fov = 46; return true;
  }
  /** Plan de coupe : le plan proche de la projection est remplacé par l'horizontale « cut » (aucun shader à recompiler). */
  prepareRender() {
    const cam = this.g.camera; if (!this.actif || this.cut >= this.toit - 0.02 || cam.position.y < this.cut + 0.5) return; cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const P = this.pl ||= new THREE.Plane(), v = this.v4 ||= new THREE.Vector4(), q = this.q4 ||= new THREE.Vector4(), n = this.v3 ||= new THREE.Vector3(), o = this.o3 ||= new THREE.Vector3();
    P.setFromNormalAndCoplanarPoint(n.set(0, -1, 0), o.set(0, this.cut, 0)).applyMatrix4(cam.matrixWorldInverse); v.set(P.normal.x, P.normal.y, P.normal.z, P.constant); const e = cam.projectionMatrix.elements; q.x = (Math.sign(v.x) + e[8]) / e[0]; q.y = (Math.sign(v.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  /** Icônes par-dessus la vue : rondes, regards, butin, caméras, entrées. */
  dessine(c, k) {
    const V = this.V, al = clamp((this.t - INTRO * 0.6) / 1.2, 0, 1); if (al <= 0) return; const haut = this.choix >= this.etages.length ? this.toit + 9 : this.etages[this.choix].y + this.etages[this.choix].h, bas = this.choix >= this.etages.length ? -99 : this.etages[this.choix].y - 0.6, ici = y => y >= bas && y < haut, P = (x, y, z) => V.proj(x, y, z), t = V.temps(); c.lineCap = c.lineJoin = "round"; c.textAlign = "center"; c.textBaseline = "middle";
    for (const G of V.guards) { if (!G.rt || !ici(G.y)) continue; c.globalAlpha = 0.34 * al; c.strokeStyle = "#ff8f7a"; c.lineWidth = 1.6 * k; c.setLineDash([5 * k, 5 * k]); c.beginPath(); const L = V.D.gardes[G.i]?.legs; if (L && V.D.gardes[G.i].look === G.look) { const l = [G.rt[0], ...L.flat()]; l.forEach((q, i) => { const p = P(q[0], q[1] + 0.1, q[2]); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); } c.stroke(); c.setLineDash([]); }
    for (const G of V.guards) { if (!ici(G.y)) continue; const a = P(G.x, G.y + 0.1, G.z); if (!a.s) continue; const w = V.P.angle * 0.8, l = 5.2; c.globalAlpha = 0.26 * al; c.fillStyle = "#ff5a4a"; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 0; i <= 6; i++) { const r = G.ry + G.tete - w + 2 * w * i / 6, p = P(G.x + Math.sin(r) * l, G.y + 0.1, G.z + Math.cos(r) * l); c.lineTo(p.x, p.y); } c.fill(); c.globalAlpha = al; const h = P(G.x, G.y + 1.2, G.z); c.fillStyle = G.badge ? "#5ad1ff" : "#ff5a4a"; c.beginPath(); c.arc(h.x, h.y, (G.badge ? 6 : 4.2) * k, 0, 6.29); c.fill(); if (G.badge) { c.fillStyle = "#fff"; c.font = `800 ${11 * k}px Segoe UI`; c.fillText("BADGE", h.x, h.y - 13 * k); } }
    for (const q of V.cams) { if (!q.actif || !ici(q.c.p[1] - 1.4)) continue; const a = P(...q.c.p); if (!a.s) continue; const y = H.camYaw(q.c, t); c.globalAlpha = 0.2 * al; c.fillStyle = "#5ab4ff"; c.beginPath(); c.moveTo(a.x, a.y); for (let i = 0; i <= 4; i++) { const r = y - H.CAMERA.angle + 2 * H.CAMERA.angle * i / 4, p = P(q.c.p[0] + Math.sin(r) * 7, q.c.p[1] - 2.6, q.c.p[2] + Math.cos(r) * 7); c.lineTo(p.x, p.y); } c.fill(); c.globalAlpha = al; c.fillStyle = "#8fd0ff"; c.fillRect(a.x - 4 * k, a.y - 3 * k, 8 * k, 6 * k); }
    for (const l of V.loot) { if (!l.on || !ici(l.p[1])) continue; const p = P(l.p[0], l.p[1] + 0.3, l.p[2]); if (!p.s) continue; const r = (5 + Math.sin(this.t * 3 + l.i)) * k; c.globalAlpha = al; c.fillStyle = "#ffd86a"; c.strokeStyle = "#3a2a00"; c.lineWidth = 1.5 * k; c.beginPath(); c.moveTo(p.x, p.y - r * 1.4); c.lineTo(p.x + r, p.y); c.lineTo(p.x, p.y + r * 1.4); c.lineTo(p.x - r, p.y); c.closePath(); c.fill(); c.stroke(); }
    V.D.entrees.forEach((e, i) => { const p = P(e.p[0], e.p[1] + 2.4, e.p[2]), b = P(e.p[0], e.p[1], e.p[2]), on = i === this.e, r = (on ? 17 : 13) * k; if (!p.s) return; c.globalAlpha = al; c.strokeStyle = on ? "#5dffb0" : "#ffffffb0"; c.lineWidth = 2.5 * k; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(p.x, p.y + r); c.stroke(); c.fillStyle = on ? "#16c878" : "#1a2436ee"; c.beginPath(); c.arc(p.x, p.y, r, 0, 6.29); c.fill(); c.stroke(); c.fillStyle = "#fff"; c.font = `900 ${r * 1.1}px Rajdhani,Segoe UI`; c.fillText(LETTRES[i], p.x, p.y + k); });
    c.globalAlpha = 1;
  }
  fermer(muet) {
    if (!this.actif) return; this.actif = false; document.body.classList.remove("h-plan"); this.dom?.remove(); this.dom = this.E = null; removeEventListener("keydown", this.kd, true); removeEventListener("keyup", this.ku, true); const g = this.g, f = g.scene.fog; if (f && this.fog) [f.near, f.far] = this.fog; g.camera.far = this.far; g.camera.fov = g.fov = 75; g.camera.updateProjectionMatrix(); this.V.son.drone(false); if (!muet) audio.play("play"); this.libre(false); const p = g.room.state.players.get(g.sid); if (p) g.yaw = p.ry;
  }
  dispose() { if (this.actif) { this.V.mort = true; this.dom?.remove(); this.actif = false; removeEventListener("keydown", this.kd, true); removeEventListener("keyup", this.ku, true); } }
  touches = (() => { const s = new Set(); this.kd = e => { if (this.actif && !e.target.closest?.("input,textarea")) s.add(e.code); }; this.ku = e => s.delete(e.code); addEventListener("keydown", this.kd, true); addEventListener("keyup", this.ku, true); return s; })();
}
