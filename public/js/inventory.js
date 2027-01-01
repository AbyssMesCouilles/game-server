// Écran d'inventaire (Tab) : les objets sont de vraies tuiles qu'on attrape, déplace et LANCE à la souris.
// La tuile suit la main sans retard et penche avec la vitesse ; au lâcher, la vitesse et la direction du geste
// décident de l'emplacement visé (surligné en direct), ou jettent l'objet au sol. Tout bouge par ressorts, sans
// jamais reconstruire la page : seulement des "transform", et aucune boucle ne tourne quand rien ne bouge.
import S from "../../shared/stats.js";
import fling from "../../shared/fling.js";
import { settings, keyLabel } from "./settings.js";
import { audio } from "./audio.js";
import { itemIcon } from "./items.js";
import { weaponCard, rarColor, rarName } from "./weaponui.js";

const K = 380, DAMP = 2 * Math.sqrt(K) * 0.74; // ressort vif, avec un tout petit rebond
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fmt = n => Number(n).toLocaleString("fr-FR");
const el = (cls, html = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; return d; };

export class InventoryUI {
  constructor(g) { this.g = g; this.replace = null; this.scrapN = 50; }
  get still() { return settings.uiAnim === false || matchMedia("(prefers-reduced-motion: reduce)").matches; }

  mount() {
    this.unmount(); const D = this.g.dom, root = this.root = D.inventory, sl = this.slots = D.invSlots;
    this.ab = new AbortController(); const on = (t, ev, f, o = {}) => t.addEventListener(ev, f, { ...o, signal: this.ab.signal });
    sl.innerHTML = ""; this.cells = []; this.at = [];
    for (let i = 0; i < 5; i++) { const c = el("inv-cell", `<kbd></kbd><span>Libre</span>`); sl.appendChild(c); this.cells.push(c); }
    for (let i = 0; i < 5; i++) this.at.push(this.tile(i));
    this.newCell = root.querySelector("#invNew"); this.scrapBox = root.querySelector("#invScrap"); this.scrapBox.innerHTML = ""; this.detKey = "";
    on(sl, "pointerdown", e => this.down(e)); on(this.newCell, "pointerdown", e => this.down(e));
    on(window, "pointermove", e => this.move(e)); on(window, "pointerup", e => this.up(e)); on(window, "pointercancel", () => this.cancel()); on(window, "blur", () => this.cancel());
    on(window, "resize", () => { this.measure(); for (const t of this.all()) if (t !== this.drag?.t) this.snap(t); });
    on(sl, "pointerover", e => { const it = e.target.closest(".inv-item"); this.hover = it ? it._t : null; }); on(sl, "pointerleave", () => { this.hover = null; });
    on(D.invDetail, "click", e => this.action(e.target.closest("[data-inv]")?.dataset.inv));
    on(this.scrapBox, "click", e => this.scrapClick(e)); on(this.scrapBox, "input", e => this.setScrap(+e.target.value, e.target));
    on(this.scrapBox, "wheel", e => { e.preventDefault(); this.setScrap(this.scrapN - Math.sign(e.deltaY) * (e.shiftKey ? 50 : 10)); }, { passive: false });
    this.measure(); for (const t of this.at) this.snap(t); this.render();
  }
  unmount() { if (this.drag) this.clearDrag(); this.ab?.abort(); this.ab = null; cancelAnimationFrame(this.raf); this.raf = 0; this.drag = null; this.hover = null; this.endReplace(true); this.root?.classList.remove("dragging", "drop-out"); }
  tile(slot) {
    const n = el("inv-item"), card = el("inv-slot"); n.appendChild(card); this.slots.appendChild(n);
    const t = { n, card, slot, x: 0, y: 0, vx: 0, vy: 0, rot: 0, sc: 1, key: null, goneUntil: 0, out: 0 }; n._t = t; return t;
  }
  all() { return this.incoming ? [...this.at, this.incoming] : this.at; }

  // ---------------- mesures (une seule lecture de mise en page, à l'ouverture et à la prise) ----------------
  measure() {
    const cell = c => ({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight });
    this.homes = this.cells.map(cell); const s = this.slots.getBoundingClientRect(), r = this.root.getBoundingClientRect();
    this.ox = s.left; this.oy = s.top; this.panel = { l: r.left - s.left, t: r.top - s.top, r: r.right - s.left, b: r.bottom - s.top };
    if (this.replace) { const c = this.newCell.getBoundingClientRect(); this.newHome = { x: c.left - s.left, y: c.top - s.top, w: this.homes[0].w, h: this.homes[0].h }; }
    for (const t of this.all()) { const h = this.home(t); t.n.style.width = h.w + "px"; t.n.style.height = h.h + "px"; }
  }
  home(t) { return t.slot < 0 ? this.newHome : this.homes[t.slot]; }
  snap(t) { const h = this.home(t); t.x = h.x; t.y = h.y; t.vx = t.vy = t.rot = 0; t.sc = 1; this.paint(t); }
  paint(t) { t.n.style.transform = `translate3d(${t.x.toFixed(2)}px,${t.y.toFixed(2)}px,0) rotate(${t.rot.toFixed(2)}deg) scale(${t.sc.toFixed(3)})`; }

  // ---------------- contenu ----------------
  html(it, i) {
    if(it.id==="surprise")return '<div class="inv-ico">?</div><b>Arme surprise</b>';
    const g = this.g, D = S.def(it.k), extra = (D.stack || 1) > 1 ? `×${it.n}` : D.mag ? `${i < 0 ? S.stats(it.k, it.r, g.myMods(it.k), g.skx).mag : g.ammo[i]} / ${S.stats(it.k, it.r, g.myMods(it.k), g.skx).mag}` : "";
    return `<div class="inv-ico">${itemIcon(it.k)}</div><div class="inv-name">${D.name}</div><div class="inv-rar">${rarName(it.r)}</div><div class="inv-extra">${extra}</div>`;
  }
  render() {
    if (!this.ab) return; const g = this.g, now = performance.now(), b = settings.binds;
    for (let i = 0; i < 5; i++) {
      const t = this.at[i], it = g.inv[i], D = it.k ? S.def(it.k) : null, k = this.cells[i].firstChild, lab = keyLabel(b["slot" + (i + 1)]); if (k.textContent !== lab) k.textContent = lab;
      if (t.out) continue;
      const id = D ? `${it.k}|${it.r}` : ""; if (t.goneUntil && (id !== t.goneId || now > t.goneUntil)) t.goneUntil = 0; // le serveur a confirmé (ou refusé) le lâcher
      const show = !!D && !t.goneUntil, html = show ? this.html(it, i) : ""; if (show && t.key !== html) { t.card.innerHTML = html; t.card.style.setProperty("--rar", rarColor(it.r)); if (t.id !== id && t.key != null) this.pop(t); t.key = html; }
      if (!show) t.key = ""; t.id = id;
      t.n.classList.toggle("off", !show); t.card.classList.toggle("sel", i === g.invSel && !this.replace); t.card.classList.toggle("held", i === g.sl);
      this.cells[i].classList.toggle("sel", i === g.invSel && !show && !this.replace);
    }
    this.renderDetail(); this.renderScrap();
  }
  pop(t) { if (this.still || t === this.drag?.t) return; t.sc = 1.14; this.kick(); }
  renderDetail() {
    const g = this.g, R = this.replace, it = R || g.inv[g.invSel], b = settings.binds, gone = !R && this.at[g.invSel]?.goneUntil;
    const html = R?.id==="surprise"?`<b>Arme surprise</b><p>Choisis la case à remplacer. Son contenu tombera au sol.</p><button class="btn small ghost" data-inv="cancel">Annuler</button>` : it && it.k && !gone
      ? weaponCard(it.k, it.r, g.myMods(it.k), {skills:g.skx}) + (R ? `<div class="inv-actions"><button class="btn small ghost" data-inv="cancel">ANNULER L'ACHAT</button></div>`
        : `<div class="inv-actions"><button class="btn small" data-inv="hold">${g.sl === g.invSel ? "EN MAIN" : "PRENDRE EN MAIN"}</button><button class="btn small ghost" data-inv="drop">LÂCHER <kbd>${keyLabel(b.drop)}</kbd></button></div>`)
      : `<div class="muted inv-empty">Emplacement libre.<br>Ramasse un objet au sol pour le remplir.</div>`;
    if (html !== this.detKey) { this.detKey = html; g.dom.invDetail.innerHTML = html; }
  }
  action(a) {
    const g = this.g; if (!a) return;
    if (a === "cancel") return this.endReplace();
    if (a === "hold" && g.sl !== g.invSel) { g.selectSlot(g.invSel); this.render(); }
    if (a === "drop") this.toss(this.at[g.invSel], 0, 900, 0);
  }

  // ---------------- gestes ----------------
  down(e) {
    if (e.button !== 0 || this.drag) return; const n = e.target.closest(".inv-item"), t = n?._t;
    if (!t) { const i = this.cells.indexOf(e.target.closest(".inv-cell")); if (i >= 0 && !this.replace) { this.g.invSel = i; audio.play("click"); this.render(); } return; }
    e.preventDefault(); if (t.out) return; this.measure();
    const x = e.clientX - this.ox, y = e.clientY - this.oy, tr = new fling.Tracker(); tr.push(e.timeStamp, x, y);
    this.drag = { t, id: e.pointerId, x, y, sx: x, sy: y, gx: x - t.x, gy: y - t.y, tr, moved: false, tilt: 0 };
    if (this.replace && t.slot >= 0) this.drag.fixed = true; // achat : un clic sur un objet le désigne, on ne le déplace pas
    try { n.setPointerCapture(e.pointerId); } catch { /* pointeur simulé */ }
  }
  move(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    for (const c of e.getCoalescedEvents?.() || []) d.tr.push(c.timeStamp, c.clientX - this.ox, c.clientY - this.oy);
    d.x = e.clientX - this.ox; d.y = e.clientY - this.oy; d.tr.push(e.timeStamp, d.x, d.y);
    if (d.fixed) return;
    if (!d.moved && Math.hypot(d.x - d.sx, d.y - d.sy) > 5) { d.moved = true; d.t.n.classList.add("drag"); this.root.classList.add("dragging"); audio.play("click", { vol: 0.4 }); }
    if (d.moved) { d.t.x = d.x - d.gx; d.t.y = d.y - d.gy; this.paint(d.t); this.target(d.tr.velocity(e.timeStamp)); this.kick(); }
  }
  /** Cible du geste en cours, surlignée en direct. */
  target(v) {
    const d = this.drag, a = fling.aim({ x: d.x, y: d.y, vx: v.x, vy: v.y }, d.t.slot, this.homes, this.panel, d.t.slot >= 0);
    if (d.targetSlot === a.slot && d.drop === !!a.drop) return a;
    d.targetSlot = a.slot; d.drop = !!a.drop;
    this.cells.forEach((c, i) => c.classList.toggle("aim", a.slot === i)); this.at.forEach((t, i) => t.card.classList.toggle("aim", a.slot === i && t !== d.t)); this.root.classList.toggle("drop-out", !!a.drop);
    return a;
  }
  clearDrag() {
    const d = this.drag; this.drag = null; d.t.n.classList.remove("drag"); this.root.classList.remove("dragging", "drop-out"); for (const x of this.root.querySelectorAll(".aim")) x.classList.remove("aim");
    try { d.t.n.releasePointerCapture(d.id); } catch { /* déjà rendu */ }
  }
  cancel() { if (this.drag) { this.clearDrag(); this.kick(); } }
  up(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; const t = d.t, g = this.g;
    if (!d.moved) { this.clearDrag(); return this.click(t); }
    // Le dernier mouvement peut être regroupé avec le relâchement.
    d.x = e.clientX - this.ox; d.y = e.clientY - this.oy;
    const v = d.tr.velocity(e.timeStamp), a = this.target(v); this.clearDrag(); t.vx = clamp(v.x, -3500, 3500); t.vy = clamp(v.y, -3500, 3500);
    if (t.slot < 0) { if (a.slot >= 0) this.choose(a.slot); else this.kick(); return; }
    if (a.drop) return this.toss(t, t.vx, t.vy, a.power);
    if (a.slot >= 0) this.swap(t.slot, a.slot); else { g.invSel = t.slot; this.render(); } this.kick();
  }
  click(t) {
    const g = this.g, now = performance.now(); if (this.replace) { if (t.slot >= 0) this.choose(t.slot); return; }
    const twice = this.lastClick?.t === t && now - this.lastClick.at < 330; this.lastClick = twice ? null : { t, at: now };
    g.invSel = t.slot; if (twice && g.sl !== t.slot) g.selectSlot(t.slot); else audio.play("click"); this.render();
  }
  /** Échange : l'objet lancé garde son élan, l'autre file prendre sa place. */
  swap(a, c) {
    const g = this.g, A = this.at[a], B = this.at[c]; if (a === c || !g.inv[a].k || A.out || B.out) return;
    this.at[a] = B; this.at[c] = A; A.slot = c; B.slot = a; [A.goneUntil, B.goneUntil] = [0, 0];
    if (A.vx || A.vy) { B.vx -= A.vx * 0.12; B.vy -= A.vy * 0.12; }
    g.swapLocal(a, c); g.room.send("inv:move", [a, c]); g.invSel = c; audio.play("equip"); for (const t of [A, B]) t.key = t.key ? t.key + " " : t.key;
    this.still && [A, B].forEach(t => this.snap(t)); this.render(); g.renderHotbar(); this.kick();
  }
  /** Jette au sol : la tuile part dans la direction du geste ; un coup plus sec envoie l'objet plus loin devant soi. */
  toss(t, vx, vy, power) {
    const g = this.g, i = t?.slot, it = g.inv[i]; if (!it?.k || t.out || t.goneUntil || g.noDrop?.()) { this.kick(); return; }
    g.room.send("inv:drop", power > 0.05 ? [i, +(0.9 + 2.5 * power).toFixed(2)] : i); if (g.reload?.slot === i) g.cancelReload(); audio.play("drop", { arme: it.k }); g.notice(`${S.def(it.k)?.name || "Objet"} ${power > 0.35 ? "lancé devant toi" : "lâché"}`);
    this.flyOut(t, vx, vy); this.kick();
  }
  flyOut(t, vx, vy) { t.goneId = `${this.g.inv[t.slot].k}|${this.g.inv[t.slot].r}`; t.goneUntil = performance.now() + 1100; if (this.still) { this.render(); return; } t.out = 0.0001; t.vx = vx; t.vy = vy; t.n.classList.add("out"); setTimeout(() => this.ab && this.render(), 1150); }
  key(e) {
    if (e.target?.type === "number" || this.replace) return false; // La glissière conserve ses raccourcis.
    const b = settings.binds, t = this.hover && !this.hover.goneUntil ? this.hover : null;
    if (e.code === b.drop) { this.toss(t || this.at[this.g.invSel], 0, 900, 0); return true; }
    for (let i = 0; i < 5; i++) if (e.code === b["slot" + (i + 1)]) { if (t && t.slot !== i) this.swap(t.slot, i); else { this.g.selectSlot(i); this.g.invSel = i; this.render(); } return true; }
    return false;
  }

  // ---------------- ressorts ----------------
  kick() { if (!this.raf && this.ab) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
  tick(now) {
    this.raf = 0; if (!this.ab) return; const dt = clamp((now - this.last) / 1000, 0.001, 0.05); this.last = now; let busy = false; const still = this.still;
    for (const t of this.all()) {
      const h = this.home(t);
      if (this.drag?.moved && t === this.drag.t) { // tenue : elle penche avec la main et se redresse quand on s'arrête
        const v = this.drag.tr.velocity(now), k = 1 - Math.exp(-dt * 16); t.rot += ((still ? 0 : clamp(v.x * 0.0085, -15, 15)) - t.rot) * k; t.sc += ((still ? 1 : 1.07) - t.sc) * k; this.target(v); this.paint(t); busy = true; continue;
      }
      if (t.out) {
        t.out += dt; t.vy += 2400 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += clamp(t.vx * 0.12, -260, 260) * dt; t.sc = Math.max(0.4, 1 - t.out * 1.6); t.n.style.opacity = clamp(1 - t.out / 0.34, 0, 1); this.paint(t);
        if (t.out > 0.34) { t.out = 0; t.n.classList.remove("out"); t.n.style.opacity = ""; this.snap(t); this.render(); } else busy = true; continue;
      }
      if (still) { if (t.x !== h.x || t.y !== h.y) this.snap(t); continue; }
      const n = Math.ceil(dt / 0.006), s = dt / n; for (let i = 0; i < n; i++) { t.vx += ((h.x - t.x) * K - t.vx * DAMP) * s; t.vy += ((h.y - t.y) * K - t.vy * DAMP) * s; t.x += t.vx * s; t.y += t.vy * s; }
      const k = 1 - Math.exp(-dt * 14); t.rot += (clamp(t.vx * 0.005, -12, 12) - t.rot) * k; t.sc += (1 - t.sc) * k;
      if (Math.abs(h.x - t.x) + Math.abs(h.y - t.y) < 0.15 && Math.abs(t.vx) + Math.abs(t.vy) < 4 && Math.abs(t.rot) < 0.05 && Math.abs(t.sc - 1) < 0.002) { if (t.rot || t.sc !== 1 || t.x !== h.x || t.y !== h.y) this.snap(t); } else { this.paint(t); busy = true; }
    }
    if (busy) this.raf = requestAnimationFrame(t => this.tick(t));
  }

  // ---------------- achat à l'établi avec l'inventaire plein ----------------
  startReplace(it) {
    this.replace = { id: it.id, k: it.kind, r: it.rar || 0, n: it.n || 1 }; this.root.classList.add("replacing");
    this.incoming = this.tile(-1); this.incoming.n.classList.add("new"); this.incoming.card.innerHTML = this.html(this.replace, -1); this.incoming.card.style.setProperty("--rar", rarColor(this.replace.r));
    this.measure(); for (const t of this.all()) this.snap(t); this.render(); this.pop(this.incoming);
  }
  choose(slot) {
    const R = this.replace, t = this.at[slot]; if (!R || R.sent) return; R.sent = true; this.g.room.send("dch:buy", { id: R.id, slot });
    audio.play("drop"); this.flyOut(t, 60, 500); this.incoming.slot = slot; this.kick(); setTimeout(() => { if (this.replace === R) this.endReplace(); }, this.still ? 60 : 380);
  }
  endReplace(quiet) {
    if (!this.replace) return; this.replace = null; if (this.drag?.t === this.incoming) this.clearDrag(); this.incoming?.n.remove(); this.incoming = null; this.root.classList.remove("replacing");
    if (!quiet) this.g.endReplace();
  }

  // ---------------- ferraille pour les potes (Décharge) ----------------
  get scrap() { return this.g.horde ? this.g.room.state.players.get(this.g.sid)?.scrap || 0 : -1; }
  setScrap(n, from) {
    const have = Math.max(0, this.scrap); this.scrapN = clamp(Math.round(n) || 0, Math.min(1, have), have); const B = this.scrapBox;
    for (const i of B.querySelectorAll("input")) if (i !== from || +i.value > have) i.value = this.scrapN;
    const btn = B.querySelector("[data-scrap=go]"); if (btn) { btn.textContent = `LÂCHER ${fmt(this.scrapN)} 🔩`; btn.disabled = !this.scrapN; } B.style.setProperty("--p", have ? this.scrapN / have : 0);
  }
  renderScrap() {
    const have = this.scrap, B = this.scrapBox, on = have >= 0 && !this.replace; B.classList.toggle("hidden", !on); if (!on) return;
    if (!B.firstChild) B.innerHTML = `<div class="is-head"><b>🔩 <span></span></b><small>Ferraille à lâcher au sol pour tes potes</small></div>
      <div class="is-row"><input type="range" min="0" step="1"><input type="number" min="0" step="1"><div class="is-quick">${[["10", "10"], ["50", "50"], ["100", "100"], ["half", "½"], ["all", "Tout"]].map(([k, t]) => `<button data-scrap="${k}">${t}</button>`).join("")}</div><button class="btn small" data-scrap="go"></button></div>`;
    if (B._have !== have || !B.querySelector("[data-scrap=go]").textContent) { B._have = have; B.querySelector("b span").textContent = fmt(have); for (const i of B.querySelectorAll("input")) i.max = have; this.setScrap(this.scrapN || Math.min(50, have)); }
  }
  scrapClick(e) {
    const k = e.target.closest("[data-scrap]")?.dataset.scrap, have = this.scrap; if (!k) return;
    if (k === "go") { if (this.scrapN > 0 && this.scrapN <= have) { this.g.room.send("dch:give", [this.scrapN, 1.7]); audio.play("drop"); this.g.notice(`${fmt(this.scrapN)} 🔩 au sol devant toi`, "#c8c0b0"); } return; }
    audio.play("click"); this.setScrap(k === "half" ? have / 2 : k === "all" ? have : +k);
  }
}
