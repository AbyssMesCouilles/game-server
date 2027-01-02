// Armes du joueur local : inventaire de 5 emplacements, tir de chaque type d'arme (balles, plombs, ricochets,
// charge, projectiles, lance-flammes), rechargement (chargeur ou cartouche par cartouche), corps-à-corps, lancers,
// soins, viseur, objets au sol et projectiles. Ces méthodes sont ajoutées à PlaygroundGame.
import * as THREE from "three";
import DCH from "../../shared/decharge.js";
import { makeGhost, setGhostOk, disposeObject } from "./deploys.js";
import { itemLines } from "./tags.js";
import aim from "../../shared/aim.js";
import wire from "../../shared/wire.js";
import S from "../../shared/stats.js";
import { settings, keyLabel } from "./settings.js";
import { page } from "./ecrits.js";
import { audio } from "./audio.js";
import { net } from "./net.js";
import { makeItem, itemIcon } from "./items.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { fuse } from "./surface.js";
import { sweetProj, THROW_ITEM } from "./sweetArsenal.js";
import { POMPE, POMPES, dureePompe } from "./rechargement.js";
import { SweetFx, sweetShotColor, zestReload } from "./sweetFx.js";
import { InventoryUI } from "./inventory.js";
import { weaponCard, rarColor, rarName, shortName } from "./weaponui.js";
// armes semi-automatiques qui tirent en continu quand on maintient le clic (pas les armes à pompe, à verrou, à levier ni les lanceurs)
const HOLD_SEMI = new Set(["pistol", "pistol_sil", "deagle", "dmr", "semisniper", "carbine", "derringer", "sawedoff", "doublebarrel", "s1_sirop", "charge"].filter(k => k !== "charge"));

export const MELEE_DUR = { knife: 0.3, bat: 0.66, baton: 0.42, pan: 0.55, axe: 0.7, machete: 0.45, katana: 0.38, sledge: 0.95, guitar: 0.62, shovel: 0.55 };
const GRAV = { sirop: 6, irisarrow: 6, montgolfiere: 3.2, bonbombe: 15, meringue: 15.3, caramel: 15.3, geyser: 15.3, nuee: 15.3, petards: 16, leurre: 13, duck:2, dragee: 12, bulle: 0,acid: 9.8, sticky: 15.3, healnade: 15.3, harpoon: 3, boomerang: 0, rocket:  0,  chicken:  0,  sausage:  14,  pillow:  5,  thrown_knife:  7.6,  thrown_pan:  8.5,  grenade:  15.3,  arrow:  4,  thrown_axe:  8.5,  thrown_machete:  7.6,  smoke:  15.3,  shock:  15.3,  flare:  6,  snowball:  12,  pebble:  9,  thrown_shovel:  8.5,  molotov:  15.3, meat: 15.3, c4: 12, zarrow: 5, rarrow: 9.8, zrocket: 0}; // = gravité des projectiles du serveur (weapons.json)
const esc = t => String(t).replace(/[<>&"]/g, "");
const tmpV = new THREE.Vector3(), tmpU = new THREE.Vector3(), tmpW = new THREE.Vector3();

export const Arsenal = {
  ...SweetFx,
  initArsenal() {
    this.inv = Array.from({ length: 5 }, () => ({ k: "", r: 0, a: 0, n: 0 }));
    this.ammo = [0, 0, 0, 0, 0]; this.ammoLock = [0, 0, 0, 0, 0];
    this.sl = -1; this.selLock = 0;
    this.kind = "fists"; this.st = S.stats("fists"); this.heldKey = "";
    this.reload = null; this.pumpT = -1; this.pumpVide = false; this.nextShot = 0; this.meleeReady = 0; this.throwReady = 0;
    this.charge = null; this.bloom = 0; this.swayT = 0; this.extraZoom = false; this.patternRot = 0;
    this.downT = 0; this.stunT = 0; this.flaming = false; this.flameFx = 0;
    this.projMeshes = new Map(); this.pickLabels = new Map(); this.pickShown = []; this.pickTarget = null; this.glints = new Map();
    this.invOpen = false; this.invSel = 0;
    this.bub = null; this.bubbles = new Map(); this.bubblePool = [makeBubble()]; // Canon à bulles : la première est compilée au chargement
    this.bubblePool[0].position.y = -60; this.scene.add(this.bubblePool[0]);
  },

  // ---------------- Inventaire (le serveur fait autorité, munitions prédites localement) ----------------
  myMods(kind) { const me = net.me; return kind && kind !== "fists" ? S.activeMods(kind, me?.mods, me?.unlocked?.mods) : []; },
  rttLock() { return (this.rtt || 120) + 250; },
  syncInventory() {
    const p = this.room.state.players.get(this.sid); if (!p || !p.inv) return;
    const now = performance.now(); let changed = false;
    // une seule copie par image : chaque p.inv[i] d'un ArraySchema recopie toutes ses clés (Array.from)
    const list = p.inv.toArray();
    for (let i = 0; i < 5; i++) {
      const s = list[i], c = this.inv[i]; if (!s) continue;
      if (s.k !== c.k || s.r !== c.r) {
        c.k = s.k; c.r = s.r; c.n = s.n; c.a = s.a; this.ammo[i] = s.a; this.ammoLock[i] = 0;
        if (this.reload?.slot === i) this.cancelReload();
        changed = true;
      } else {
        if (s.n !== c.n) { c.n = s.n; changed = true; }
        c.a = s.a;
      }
      if (now > this.ammoLock[i] && this.ammo[i] !== c.a && this.reload?.slot !== i) { this.ammo[i] = c.a; changed = true; }
    }
    if (now > this.selLock && p.sl !== this.sl) { this.sl = p.sl; changed = true; }
    if (changed) { this.refreshWeapon(); this.renderHotbar(); this.renderInventory(); }
  },
  refreshWeapon() {
    const it = this.sl >= 0 ? this.inv[this.sl] : null, kind = it && it.k ? it.k : "fists", rar = it && it.k ? it.r : 0;
    const mods = this.myMods(kind), key = `${kind}|${rar}|${mods.join(",")}|${JSON.stringify(net.me?.skills?.levels || {})}`;
    if (key === this.heldKey) {
      if (this.st.uses) {
        this.me.held?.userData.wear?.(this.ammo[this.sl]);
        this.renderAmmo();
      }
      return;
    }
    const prev = this.kind;
    this.heldKey = key; this.kind = kind; this.st = S.stats(kind, rar, mods, this.skx);
    this.me.setWeapon(kind, mods, this.room.state.players.get(this.sid)?.coat || null);
    if(kind==="breadstick") this.me.held?.userData.wear?.(this.ammo[this.sl]);
    if (prev !== kind) {
      if (prev) this.me.degaine(); // geste de 0,2 s : fini avant que l'arme puisse tirer
      this.cancelReload(); this.cancelCharge(); this.stopFlame(); this.bloom = 0; this.extraZoom = false; this.pumpT = -1; this.inBurst = false;
      this.me.setReloadState(null); // pompe en train d’être réarmée : la pose ne reste pas collée à l’arme suivante
      this.nextShot = Math.max(this.nextShot, performance.now() + 200); // temps de sortie de l'arme
      // arme vide en main : rechargement automatique dès qu'elle est sortie
      const sl = this.sl;
      if (sl >= 0 && this.st?.mag && this.ammo[sl] <= 0) setTimeout(() => { if (this.sl === sl && !this.dead && this.ammo[sl] <= 0 && !this.reload) this.startReload(); }, 220);
    }
    this.renderAmmo();
  },
  selectSlot(i, silent) {
    if (this.dead) return;
    if (i >= 0 && this.horde?.isRoid()) { if (!silent) { this.notice("💪 Sous stéroïdes : seulement les poings !", "#ff5a3a"); audio.play("error"); } return; }
    if (i === this.sl) i = -1;                          // réappuyer sur l'emplacement actif = poings
    if (i >= 0 && !this.inv[i].k) i = -1;
    if (i === this.sl) return;
    this.sl = i; this.selLock = performance.now() + 600;
    this.room.send("inv:sel", i); this.cancelHeal();
    this.refreshWeapon(); this.renderHotbar();
    if (!silent) audio.play("equip", { vol: 1.3, arme: this.kind });
  },
  cycleSlot(dir) {
    const order = [-1, 0, 1, 2, 3, 4].filter(i => i < 0 || this.inv[i].k);
    if (this.horde?.isRoid()) return this.selectSlot(order.find(i => i >= 0) ?? -1); // la molette obéit aux mêmes règles que les touches
    let k = order.indexOf(this.sl); if (k < 0) k = 0;
    const next = order[(k + dir + order.length) % order.length];
    if (next !== this.sl) { this.sl = next; this.selLock = performance.now() + 600; this.room.send("inv:sel", next); this.cancelHeal(); this.refreshWeapon(); this.renderHotbar(); audio.play("equip", { vol: 1.1, arme: this.kind }); }
  },
  /** Escalade, couteaux seuls, braquage : le serveur refuse de lâcher un objet. */
  noDrop() {
    const st = this.room.state; if (st.mode !== "escalade" && st.mode !== "heist" && st.mutator !== "knife") return false;
    audio.play("error"); this.notice("Impossible de lâcher un objet dans ce mode"); return true;
  },
  dropActive() {
    if (this.sl < 0 || !this.inv[this.sl].k || this.dead || this.noDrop()) return;
    this.room.send("inv:drop", this.sl); this.cancelReload(); audio.play("drop", { arme: this.kind });
  },
  /** Même logique que le serveur : pile existante, emplacement préféré, puis libre non réservé. */
  placeFor(kind) {
    const D = S.def(kind); if (!D) return null;
    if ((D.stack || 1) > 1) for (let i = 0; i < 5; i++) if (this.inv[i].k === kind && this.inv[i].n < D.stack) return { i, stack: true };
    const prefs = settings.slotPrefs || {}, pref = Number.isInteger(prefs[D.cat]) ? prefs[D.cat] : -1;
    if (pref >= 0 && !this.inv[pref].k) return { i: pref };
    const reserved = new Set(Object.entries(prefs).filter(([c, s]) => c !== D.cat && Number.isInteger(s) && s >= 0).map(([, s]) => s));
    for (let i = 0; i < 5; i++) if (!this.inv[i].k && !reserved.has(i)) return { i };
    for (let i = 0; i < 5; i++) if (!this.inv[i].k) return { i }; // comme le serveur : un emplacement libre avant de remplacer
    return null;
  },

  renderHotbar() {
    const b = settings.binds;
    // Le tir change le compteur, pas les icônes ni les touches.
    const key = this.sl + "|" + this.inv.map((it, i) => [it.k, it.r, b["slot" + (i + 1)]].join(":")).join("|");
    if (key === this.hotbarKey) {
      for (let i = 0; i < 5; i++) {
        const it = this.inv[i], D = it.k && S.def(it.k);
        const extra = !D ? "" : (D.stack || 1) > 1 ? "×" + it.n : D.mag ? String(this.ammo[i]) : "";
        if (this.hotbarExtras[i].textContent !== extra) this.hotbarExtras[i].textContent = extra;
      }
      this.renderAmmo();
      return;
    }
    this.hotbarKey = key;
    let html = "";
    for (let i = 0; i < 5; i++) {
      const it = this.inv[i], D = it.k ? S.def(it.k) : null;
      const extra = !D ? "" : (D.stack || 1) > 1 ? `×${it.n}` : D.mag ? `${this.ammo[i]}` : "";
      html += `<div class="hb-slot ${this.sl === i ? "on" : ""} ${D ? "" : "empty"}" style="--rar:${D ? rarColor(it.r) : "transparent"}"><kbd>${keyLabel(b["slot" + (i + 1)])}</kbd>` +
        `<div class="hb-ico">${D ? itemIcon(it.k) : ""}</div><div class="hb-name">${D ? shortName(it.k) : "vide"}</div><div class="hb-extra">${extra}</div></div>`;
    }
    html += `<div class="hb-fists ${this.sl < 0 ? "on" : ""}" title="Poings (réappuie sur l'emplacement actif)">✊</div>`;
    this.dom.hotbar.innerHTML = html;
    this.hotbarExtras = this.dom.hotbar.querySelectorAll(".hb-extra");
    this.renderAmmo();
  },
  renderAmmo() {
    const it = this.sl >= 0 ? this.inv[this.sl] : null, D = it && it.k ? S.def(it.k) : null, el = this.dom.ammo;
    if (!D) { el.classList.add("hidden"); return; }
    const st = this.st, col = rarColor(it.r);
    const ammoKey = [it.k, it.r, st.mag, st.mods.join(","), D.stack].join("|");
    const capacity = st.mag || D.uses;
    if (this.ammoKey === ammoKey && capacity) {
      el.classList.remove("hidden");
      const a = this.ammo[this.sl], count = el.querySelector(".ammo-count");
      count.classList.toggle("low", a <= Math.ceil(capacity * 0.25));
      if (count.firstChild.textContent !== String(a)) count.firstChild.textContent = a;
      return;
    }
    this.ammoKey = ammoKey;
    let count = "";
    if (capacity) { const a = this.ammo[this.sl]; count = `<div class="ammo-count ${a <= Math.ceil(capacity * 0.25) ? "low" : ""}"><b>${a}</b><span>/ ${capacity}</span></div>`; }
    else if ((D.stack || 1) > 1) count = `<div class="ammo-count"><b>${it.n}</b><span>/ ${D.stack}</span></div>`;
    const html = `<div class="ammo-name" style="color:${col}">${D.name}</div><div class="ammo-rar"><span style="color:${col}">${rarName(it.r)}</span>${st.mods.length ? " · " + st.mods.map(m => S.MODS[m].name).join(", ") : ""}</div>${count}`;
    el.classList.remove("hidden");
    if (D.mag || el._html !== html) { el._html = html; el.innerHTML = html; }
  },

  // ---------------- Écran d'inventaire (Tab) ----------------
  toggleInventory() { if (this.invOpen) this.closeInventory(); else this.openInventory(); },
  openInventory() {
    if (this.dead || this.invOpen) return;
    this.invOpen = true; this.invSel = this.sl >= 0 ? this.sl : this.inv.findIndex(i => i.k);
    // Conserver les touches physiques, jamais une copie à restaurer après le relâchement.
    for(const code of this.keys)if(!this.movementKey(code))this.keys.delete(code);
    this.extraZoom=false;this.cancelCharge();this.stopFlame();this.dom.score.classList.add("hidden");
    if (this.invSel < 0) this.invSel = 0;
    this.dom.inventory.classList.remove("hidden"); audio.play("open", { vol: 0.5 });
    (this.invUI ||= new InventoryUI(this)).mount();
    if (document.pointerLockElement) document.exitPointerLock();
    this.onInventory?.(true);
  },
  closeInventory() {
    if (this.horde?.ended) return; // écran de fin de Décharge : il reste affiché
    if (this.invUI?.replace) { this.invUI.endReplace(); if (!this.dead) return; } // choix de l'objet à remplacer : on revient à l'établi
    if (this.horde?.benchOpen) { this.horde.closeBench(); this.keys.clear(); this.sprintOn = false; return; }
    if (!this.invOpen) return;
    this.invOpen = false; this.dom.inventory.classList.add("hidden"); audio.play("close", { vol: 0.5 });
    this.invUI?.unmount();
    this.onInventory?.(false);
  },
  renderInventory() { this.invUI?.render(); },
  /** Établi, inventaire plein : l'inventaire s'ouvre par-dessus pour choisir l'objet remplacé. */
  startReplace(it) {
    if (this.dead || !this.horde?.benchOpen) return; const ui = this.invUI ||= new InventoryUI(this); if (ui.replace) return;
    this.dom.inventory.classList.remove("hidden"); audio.play("open", { vol: 0.5 }); ui.mount(); ui.startReplace(it);
  },
  endReplace() { this.invUI?.unmount(); this.dom.inventory.classList.add("hidden"); },
  /** Échange local immédiat (le serveur confirme), munitions comprises. */
  swapLocal(a, c) {
    const A = this.inv[a], B = this.inv[c];
    [A.k, B.k] = [B.k, A.k]; [A.r, B.r] = [B.r, A.r]; [A.a, B.a] = [B.a, A.a]; [A.n, B.n] = [B.n, A.n];
    [this.ammo[a], this.ammo[c]] = [this.ammo[c], this.ammo[a]];
    const now = performance.now(); this.ammoLock[a] = this.ammoLock[c] = now + this.rttLock();
    if (this.sl === a) this.sl = c; else if (this.sl === c) this.sl = a;
    this.selLock = now + 600; if (this.reload && (this.reload.slot === a || this.reload.slot === c)) this.cancelReload(); // ranger autre chose ne coupe pas le rechargement
    this.refreshWeapon();
  },

  // ---------------- Actions de la touche d'attaque ----------------
  attackPress() {
    if (this.isSpectating?.()) { if (this.freeCam) this.freeCam = null; else this.specIdx = (this.specIdx || 0) + 1; audio.play("click"); return; } // spectateur : clic = joueur suivant (ou quitter la caméra libre)
    if (this.dead || this.wheel.open || this.invOpen) return;
    if (this.bub) return this.popMyBubble();
    if (this.slide) { this.cancelSlide(); return; } // clic pendant une glissade = l'annuler (il faut recliquer pour tirer)
    switch (this.st.arch) {
      case "melee": return this.aiming && this.canThrow() ? this.throwItem() : this.melee(); // viser puis tirer = lancer
      case "throw": return this.throwItem();
      case "heal": return this.startHeal(this.kind);
      case "flame": return;                    // tir continu, géré dans updateArsenal
      case "charge": case "bow": return this.startCharge();
      case "rotation": return this.rotations.use();
      case "deploy": return this.deployItem();
      default: return this.fireGun(false);
    }
  },
  // ---------------- Objets à poser (tourelle…) : fantôme devant soi, clic pour poser ----------------
  deployTarget() {
    const yaw = this.yaw, x = this.pos.x + Math.sin(yaw) * 2.1, z = this.pos.z + Math.cos(yaw) * 2.1;
    let ok = !this.dead && this.onGround !== false;
    if (this.horde) { const R = this.horde.R(); if (!this.horde.city && Math.hypot(x, z) > R - 0.9) ok = false; const [bx, bz] = DCH.benchPos(R); if (Math.abs(this.pos.y)<2 && Math.hypot(x - bx, z - bz) < 2) ok = false; }
    return { x, y: this.pos.y, z, ry: yaw, ok };
  },
  /** Laser de visée : faisceau rouge et point d'impact, le sien et celui des autres joueurs. */
  updateLasers() {
    const list = this.lasers ||= new Map(), used = this.lasersUsed ||= new Set(); used.clear();
    const beam = (key, from, dir, max) => {
      let L = list.get(key);
      if (!L) {
        const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6), 3));
        const line = new THREE.Line(geo, LASER_MAT()); line.frustumCulled = false; const dot = new THREE.Sprite(LASER_DOT()); dot.scale.setScalar(0.09);
        this.scene.add(line, dot); L = { line, dot }; list.set(key, L);
      }
      const d = this.traceAim(from, dir, max), P = L.line.geometry.attributes.position;
      P.setXYZ(0, from.x, from.y, from.z); P.setXYZ(1, from.x + dir.x * d, from.y + dir.y * d, from.z + dir.z * d); P.needsUpdate = true;
      L.dot.position.set(from.x + dir.x * (d - 0.03), from.y + dir.y * (d - 0.03), from.z + dir.z * (d - 0.03)); L.dot.visible = d < max - 0.1;
      L.line.visible = true; used.add(key);
    };
    if (this.st?.laser && !this.dead && this.sl >= 0 && !this.heal && !this.reload) { const { base, start } = this.aimBasis(); const m = this.muzzle(); const target = start.clone().addScaledVector(base, this.traceAim(start, base, 80)); beam("me", m, target.sub(m).normalize(), 80); }
    for (const [sid, r] of this.remotes) {
      const p = r.state; if (!p || p.dead || !p.wmods || !p.wmods.includes("laser") || !r.char.root.visible) continue;
      const cp = Math.cos(p.pitch), dir = tmpW.set(Math.sin(p.ry) * cp, Math.sin(p.pitch), Math.cos(p.ry) * cp).clone();
      beam(sid, r.char.muzzleWorld(new THREE.Vector3()), dir, 60);
    }
    for (const [k, L] of list) if (!used.has(k)) { if (L.line.visible) { L.line.visible = false; L.dot.visible = false; } if (k !== "me" && !this.remotes.has(k)) { L.line.removeFromParent(); L.dot.removeFromParent(); L.line.geometry.dispose(); list.delete(k); } }
  },
  updateDeployGhost() {
    const show = !this.dead && this.st?.arch === "deploy" && this.st.deploy?.kind !== "drone" && this.st.deploy?.kind !== "renifleur" && !this.invOpen && !this.wheel.open;
    if (!show) { if (this.ghost) this.ghost.visible = false; return; }
    const kind = this.st.deploy?.kind || "turret";
    if (!this.ghost || this.ghost.userData.kind !== kind) { if (this.ghost) disposeObject(this.ghost); this.ghost = makeGhost(kind); this.scene.add(this.ghost); }
    const t = this.deployTarget(); this.ghost.visible = true; this.ghost.position.set(t.x, t.y, t.z); this.ghost.rotation.y = t.ry; setGhostOk(this.ghost, t.ok);
  },
  deployItem() {
    if (this.st.deploy?.kind === "renifleur") return this.renifleurs?.appelle(); // tenu en laisse, jamais posé
    if (this.st.deploy?.kind === "drone") { // il décolle de la main : rien à viser
      if (!this.canAct()) return; this.me.throwAnim();
      this.room.send("deploy", { x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2), ry: +this.yaw.toFixed(2) }); return;
    }
    const t = this.deployTarget();
    if (!t.ok) { audio.play("error"); this.notice?.(this.horde ? "Pose-la dans le cercle, loin du mur et de l'établi." : "Impossible de poser ici.", "#ff6a5a"); return; }
    this.room.send("deploy", { x: +t.x.toFixed(2), z: +t.z.toFixed(2), ry: +t.ry.toFixed(2) });
  },
  attackRelease() { if (this.charge) this.releaseCharge(); },
  quickHeal() {
    if (this.heal) return;
    // la vie d'abord (le plus adapté), puis le bouclier
    const shieldOrder = [...((this.sh || 0) < 50 ? ["shield_small", "s1_granite", "shield_big"] : ["s1_granite", "shield_big", "shield_small"]), "vest"];
    const full = this.hp >= (this.mhp || 100);
    const order = full ? [...shieldOrder, "s1_bubbletea", "s1_gaufre", "alcohol", "medspray"] // vie pleine : d'abord les boissons bouclier
      : [...(this.hp <= 40 ? ["kit", "s1_gaufre", "s1_bubbletea", "medspray", "alcohol", "s1_guimauve", "regenpatch", "bandage", "s1_sorbet", "energybar", "apple", "soda"] : ["bandage", "s1_sorbet", "energybar", "regenpatch", "s1_guimauve", "s1_gaufre", "alcohol", "medspray", "s1_bubbletea", "apple", "kit", "soda"]), ...shieldOrder];
    for (const k of order) {
      const i = this.inv.findIndex(it => it.k === k && it.n > 0);
      if (i >= 0 && S.healUseful(S.def(k).heal, this.hp, this.sh || 0, this.ar || 0, this.mhp || 100)) { if (this.sl !== i) this.selectSlot(i, true); return this.startHeal(k); }
    }
    if (full && (this.sh || 0) >= 100) { audio.play("back"); this.notice("Vie et bouclier au maximum"); return; }
    audio.play("error"); this.notice(this.inv.some(it => it.n > 0 && S.def(it.k)?.cat === "heal") ? "Aucun de tes soins n’est utile maintenant" : "Aucun soin dans l'inventaire");
  },

  // ---------------- Visée : point visé à travers le viseur ----------------
  aimBasis() {
    const cam = this.camera, base = cam.getWorldDirection(new THREE.Vector3());
    const u = new THREE.Vector3().crossVectors(base, Math.abs(base.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(base, u);
    const start = cam.position.clone().addScaledVector(base, this.scoped ? 0.2 : this.camDist);
    return { base, u, v, start };
  },
  /** Distance jusqu'au premier obstacle (décor, joueur, sol) le long d'un rayon. */
  traceAim(start, dir, range) {
    let dist = range;
    const hit = this.world.raycast(start, dir, range); if (hit != null) dist = hit;
    const o = start.toArray(), d = dir.toArray();
    if (!this.horde) for (const r of this.remotes.values()) {
      if (r.state.dead || r.state.loading) continue; // un joueur qui charge est invisible et intouchable
      const t = rayVsBody(o, d, r.char.root, r.state); if (t != null && t < dist) dist = t;
    }
    for (const npc of this.npcs?.values() || []) { if (npc.state.dead) continue; const t = rayVsBody(o, d, npc.char.root, npc.state); if (t != null && t < dist) dist = t; }
    if (this.horde) { const t = this.horde.rayHit(o, d, dist); if (t != null) dist = t; } // zombies
    if (this.heist) dist = this.heist.viser(o, d, dist, rayVsBody); // gardes
    if (this.deploys?.items.size) { const t = this.deploys.ray(o, d, dist); if (t != null) dist = t; } // boucliers et détecteurs posés
    if (dir.y < 0) { const tg = -start.y / dir.y, gx = start.x + dir.x * tg, gz = start.z + dir.z * tg; if (tg > 0 && tg < dist && start.y > -0.5 && !this.world.inHole(gx, gz)) dist = tg; }
    return dist;
  },
  muzzle() {
    this.me.root.updateMatrixWorld(true);
    const m = this.me.muzzleWorld(new THREE.Vector3());
    if (m.distanceTo(tmpV.set(this.pos.x, this.pos.y + 1.2, this.pos.z)) > 2.3) m.set(this.pos.x, this.pos.y + 1.35, this.pos.z);
    return m;
  },
  currentSpread() {
    const st = this.st; if (!st || !st.spread || !st.mag) return 0;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    let s = S.spreadFor(st, { aiming: this.aiming, moving: hs > 0.5 ? Math.min(1, hs / 5) : 0, sprint: this.anim === "sprint", air: !this.onGround, crouch: (this.crouching && !this.slide) || this.prone, prone: this.prone, bloom: this.bloom });
    if (this.downT > 0) s += 0.09;           // à terre : beaucoup moins précis
    return s;
  },
  faceAim(t = 0.6) { this.facing = this.yaw; this.me.root.rotation.y = this.yaw; this.faceT = Math.max(this.faceT, t); this.me.cancelEmote(); },
  canAct() { return !this.dead && !this.bub && !this.climb && !this.mantle && !this.heal && this.stunT <= 0; },

  // ---------------- Armes à feu ----------------
  fireGun(auto, chargeK = 0) {
    const st = this.st, i = this.sl, now = performance.now();
    if (i < 0 || !st.mag || !this.canAct() || now < this.nextShot) return;
    if (this.reload) {
      if (this.reload.mode === "shell" && this.ammo[i] > 0) this.cancelReload(true); // tirer interrompt : les cartouches déjà mises restent
      else return;
    }
    if (this.ammo[i] <= 0) { if (!auto) audio.play("dryfire", { arme: this.kind }); this.startReload(); return; }
    this.ammo[i]--; this.ammoLock[i] = now + this.rttLock(); this.nextShot = now + (st.spin ? this.sweetWind(st, now) : st.cd);
    this.faceAim();
    const { base, u, v, start } = this.aimBasis(), spread = this.currentSpread(), muzzle = this.muzzle();
    const pulse = st.arch === "pulse", proj = pulse || st.arch === "projectile" || st.arch === "bow", n = proj ? 1 : st.pellets || 1, range = st.range || 150, dirs = [];
    // Les balles partent de la ligne de visée, même si le canon animé a
    // déjà dépassé la cible. Ne pas déporter l'origine à travers une cloison.
    const origin = proj ? muzzle.clone() : start;
    {
      const head = new THREE.Vector3(this.pos.x, this.pos.y + (this.prone ? 0.45 : this.crouching ? 1.1 : 1.55), this.pos.z);
      const offset = origin.clone().sub(head), len = offset.length();
      if (len > 1.4 || (len > 0.001 && this.world.raycast(head, offset.normalize(), len) != null)) origin.copy(head);
    }
    this.patternRot += 1.3;
    for (let k = 0; k < n; k++) {
      let a, rr;
      if (n > 1) { a = k * 2.39996 + this.patternRot; rr = spread * Math.sqrt(k / (n - 1)) * (0.8 + Math.random() * 0.4); } // motif régulier : moins de hasard
      else { a = Math.random() * Math.PI * 2; rr = spread * Math.sqrt(Math.random()); }
      const dir = base.clone().addScaledVector(u, Math.cos(a) * rr).addScaledVector(v, Math.sin(a) * rr).normalize();
      const dist = this.traceAim(start, dir, proj ? 300 : range), target = start.clone().addScaledVector(dir, dist);
      const d = proj ? target.clone().sub(origin).normalize() : dir;
      dirs.push({ x: +d.x.toFixed(4), y: +d.y.toFixed(4), z: +d.z.toFixed(4) });
      if (st.arch === "hitscan" || st.arch === "charge") this.fx.shot(muzzle, target, { pellet: n > 1, follow: k > 0, silent: st.silent, color: st.kind==="dragon"?0xff5c10:st.arch === "charge" ? 0x9fe8ff : sweetShotColor(st.kind) || null, width: st.arch === "charge" ? chargeK : 0 });
    }
    if (pulse) this.pulseKick(base, muzzle, dirs[0], st.pulse, start);
    else if (proj || st.arch === "ricochet") this.fx.shot(muzzle, muzzle.clone().addScaledVector(base, 0.3), { silent: st.silent, noTrail: true, color: SWEET[st.kind] || sweetShotColor(st.kind) });
    const vt = this.horde ? null : this.viewTimes();
    this.room.send("fire", this.room.state.wire === 1 ? wire.fire(origin, dirs, chargeK, vt, this.horde?.viewStamp || 0) : { o: { x: origin.x, y: origin.y, z: origin.z }, d: dirs, c: chargeK, vt });
    audio.play("gunshot", { w: st.snd, s: st.silent, k: chargeK, arme: this.kind });
    // recul : vertical, latéral, dispersion qui s'accumule
    const ka = (this.aiming ? 0.65 : 1) * (this.crouching ? 0.85 : 1) * (st.bipod && this.crouching ? 0.55 : 1);
    this.kick.pitch += st.kickUp * ka * (st.arch === "charge" ? 0.5 + chargeK : 1);
    this.kick.yaw += (Math.random() - 0.5) * 2 * st.kickSide * ka;
    this.kick.roll += (Math.random() - 0.5) * st.kickUp * 0.4;
    this.me.recoil();
    this.addTrauma(st.cat === "shotgun" ? 0.3 : st.cat === "sniper" ? (st.kind === "sniper_heavy" ? 0.55 : 0.3) : SWEET[st.kind] || st.arch === "bow" || st.kind === "s1_sirop" ? 0.1 : proj ? 0.25 : 0.08 * ka);
    this.bloom = Math.min(0.06, this.bloom + (st.bloom || 0));
    this.pulse(this.dom.cross.querySelector(".ch-ring"), [{ opacity: 1, transform: "scale(1.8)" }, { transform: "scale(1)" }], 150);
    if (POMPES.has(st.kind)) { this.pumpT = 0; this.pumpVide = true; }      // pompe : on réarme après chaque tir
    // fusil rafale : 3 balles par appui, puis une pause
    if (st.burst) { if (!this.inBurst) { this.inBurst = true; this.burstLeft = st.burst - 1; } else this.burstLeft--; if (this.burstLeft <= 0 || this.ammo[i] === 0) { this.inBurst = false; this.nextShot = now + st.burstCd; } }
    if (this.ammo[i] === 0) setTimeout(() => { if (this.sl === i && !this.dead && this.ammo[i] === 0) this.startReload(); }, 280);
    this.renderHotbar();
  },

  /** Canon à impulsion : l'onde, et sa réaction sur le tireur. Tiré vers le sol tout proche, il fait décoller ; sinon il fait reculer. */
  pulseKick(base, muzzle, d, P, start) {
    const dir = new THREE.Vector3(d.x, d.y, d.z), hit = this.world.raycast(muzzle, dir, P.range), ground = dir.y < 0 ? (muzzle.y - this.groundAt({ x: this.pos.x, y: this.pos.y + 0.3, z: this.pos.z }, this.pos.y + 0.3).y) / -dir.y : Infinity;
    const dist = Math.max(0.4, Math.min(P.range, hit ?? P.range, ground)); this.fx.pulse(muzzle, dir, dist);
    const down = -base.y;
    if (down > 0.3 && dist < 4.5) {
      this.vel.y = Math.max(this.vel.y, 0) + P.self * Math.min(1, 0.35 + down * 0.75); this.vel.x -= base.x * P.self * 0.75; this.vel.z -= base.z * P.self * 0.75;
      this.onGround = false; this.airTime = 0.2; this.stun = Math.max(this.stun || 0, 0.3); this.climb = this.mantle = null;
    } else { this.vel.x -= base.x * 3.2; this.vel.z -= base.z * 3.2; }
    this.addTrauma(0.25);
  },

  // Pistolet à charge : maintenir pour charger, relâcher pour tirer
  startCharge() {
    const i = this.sl, now = performance.now();
    if (i < 0 || !this.canAct() || now < this.nextShot || this.reload) return;
    if (this.ammo[i] <= 0) { audio.play("dryfire", { arme: this.kind }); this.startReload(); return; }
    this.charge = { start: now }; this.room.send("charge");
    this.chargeSnd = audio.loop("charge", { dur: this.st.chargeTime });
  },
  releaseCharge() {
    const c = this.charge; this.cancelCharge(); if (!c) return;
    this.fireGun(false, Math.min(1, (performance.now() - c.start) / (this.st.chargeTime * 1000)));
  },
  cancelCharge() { this.charge = null; this.chargeSnd?.stop(); this.chargeSnd = null; },

  /** Rotative à réglisse : délai jusqu’au prochain tir, plus court à mesure que le rouleau s’emballe. */
  sweetWind(st, now) { const cd = S.spinCd(st, this.spinK || 0); this.spinK = Math.min(1, (this.spinK || 0) + S.spinGain(st, cd)); this.spinAt = now; return cd; },

  // Lance-flammes : souffles continus
  flameTick() {
    const i = this.sl, st = this.st, now = performance.now();
    if (i < 0 || !this.canAct() || this.reload) return this.stopFlame();
    if (this.ammo[i] <= 0) { this.stopFlame(); this.startReload(); return; }
    this.flaming = true; this.flameSnd ??= audio.loop(st.flame.look === "choco" ? "choco" : "flame");
    this.faceAim(0.3);
    if (now < this.nextShot) return;
    this.nextShot = now + st.cd;
    this.ammo[i]--; this.ammoLock[i] = now + this.rttLock();
    const { base, start } = this.aimBasis(), muzzle = this.muzzle();
    const target = start.clone().addScaledVector(base, this.traceAim(start, base, st.flame.range + 4));
    const d = target.sub(muzzle).normalize();
    this.room.send("flame", { o: { x: +muzzle.x.toFixed(3), y: +muzzle.y.toFixed(3), z: +muzzle.z.toFixed(3) }, d: { x: +d.x.toFixed(4), y: +d.y.toFixed(4), z: +d.z.toFixed(4) } });
    this.renderHotbar();
  },
  sweetFlame(from, dir, range) { this.fx.flame(from, dir, range); },
  stopFlame() { if (this.flameSnd) { this.flameSnd.stop(); this.flameSnd = null; } this.flaming = false; },

  // ---------------- Rechargement ----------------
  reloadAnimMode(st) { return st.reloadMode === "shell" ? "shell" : st.reloadAnim || (st.reloadMode === "single" ? "single" : "mag"); },
  startReload() {
    const st = this.st, i = this.sl;
    if (i < 0 || !st.mag || !st.reloadMode || this.reload || this.heal || this.dead || this.stunT > 0 || (this.heist && this.heist.reserve <= 0)) return;
    if (this.ammo[i] >= st.mag) return;
    this.cancelCharge();
    const now = performance.now(), mode = this.reloadAnimMode(st), zest = zestReload(this), dur = st.reload * zest, shellMs = (st.shellTime || 0.5) * 1000 * zest, shells = st.reloadMode === "shell" ? st.mag - this.ammo[i] : 0;
    this.reload = { slot: i, kind: this.kind, mode: st.reloadMode, anim: mode, start: now, end: now + dur * 1000, shellMs,
      next: now + shellMs, mag: st.mag, shells };
    this.room.send("reload");
    audio.play("reload", { w: st.snd, mode, dur, local: true, arme: this.kind });
    this.pumpT = -1; this.renderHotbar();
  },
  cancelReload(byShot) {
    const r = this.reload; if (!r) return;
    this.reload = null; this.me.setReloadState(null);
    if (r.mode === "shell" && byShot) { /* les cartouches déjà insérées restent dans l'arme */ }
    this.dom.reload.classList.add("hidden");
  },
  updateReload(dt, now) {
    const r = this.reload;
    if (!r) {
      if (this.pumpT >= 0) { // pompe après un tir
        const avant = this.pumpT, D = dureePompe(this.st?.cd); this.pumpT += dt; const k = this.pumpT / D, passe = a => avant < a * D && this.pumpT >= a * D;
        if (k >= 1) { this.pumpT = -1; this.me.setReloadState(null); }
        else {
          if (passe(POMPE.tire)) audio.play("pumpBack", { dur: (POMPE.recule - POMPE.tire) * D });
          if (passe(POMPE.pousse)) audio.play("pumpFwd", { dur: (POMPE.avance - POMPE.pousse) * D });
          if (passe(POMPE.recule)) this.kick.roll += 0.006; if (passe(POMPE.avance)) this.kick.pitch -= 0.004;
          const pose = this.pumpPose ||= { mode: "pump", phase: 0 }; pose.k = k; pose.vide = this.pumpVide; this.me.setReloadState(pose);
        }
      }
      this.dom.reload.classList.toggle("hidden", !this.charge);
      if (this.charge) this.paintRing(Math.min(1, (now - this.charge.start) / (this.st.chargeTime * 1000)), "CHARGE", "charge");
      return;
    }
    if (this.sl !== r.slot || this.inv[r.slot].k !== r.kind || this.dead) return this.cancelReload();
    let k;
    if (r.mode === "shell") {
      while (now >= r.next && this.ammo[r.slot] < r.mag) {
        this.ammo[r.slot]++; r.next += r.shellMs; this.ammoLock[r.slot] = now + this.rttLock(); audio.play("shellIn"); this.renderHotbar();
      }
      if (this.ammo[r.slot] >= r.mag) { this.reload = null; this.me.setReloadState(null); this.pumpT = 0; this.pumpVide = false; this.dom.reload.classList.add("hidden"); return; }
      const ph = 1 - (r.next - now) / r.shellMs;
      const pose = r.pose ||= { mode: "shell", k: 0.5 }; pose.phase = Math.max(0, Math.min(1, ph)); this.me.setReloadState(pose);
      k = (this.ammo[r.slot] + ph) / r.mag;
      pose.have = this.ammo[r.slot]; pose.mag = r.mag;
      this.paintRing(k, "RECHARGEMENT", "shell", pose);
    } else {
      k = Math.min(1, (now - r.start) / (r.end - r.start));
      if (now >= r.end) {
        this.ammo[r.slot] = r.mag; this.ammoLock[r.slot] = now + this.rttLock();
        this.reload = null; this.me.setReloadState(null); this.dom.reload.classList.add("hidden"); this.renderHotbar(); return;
      }
      const pose = r.pose ||= { mode: r.anim, phase: 0 }; pose.k = k; this.me.setReloadState(pose);
      this.paintRing(k, "RECHARGEMENT", "");
    }
  },
  /** Anneau de progression près du viseur (rechargement, charge). */
  paintRing(k, text, cls, shells) {
    // écrit seulement si ça se voit (l'arc avance d'un quart de pixel) : chaque écriture fait repeindre l'interface, 0,1 ms par image
    const el = this.dom.reload, name = cls ? "reload-ring " + cls : "reload-ring", arc = 119.4 * (1 - Math.max(0, Math.min(1, k)));
    const neuf = el.className !== name; if (neuf) el.className = name; // l'anneau apparaît : son arc part avec lui
    const bout = k <= 0 || k >= 1; if (!(Math.abs(arc - this.arcDu) < 0.27) || (bout && arc !== this.arcDu)) this.arcDu = arc; // à montrer ; arcVu : écrit
    if (this.arcDu !== this.arcVu && (page.ouverte || neuf || bout)) { this.arcVu = this.arcDu; this.dom.reloadArc.style.strokeDashoffset = this.arcVu.toFixed(1); }
    if (this.dom.reloadText.textContent !== text) this.dom.reloadText.textContent = text;
    const pips = shells ? shells.have + "/" + shells.mag : "";
    if (this.dom.reloadPips._cle !== pips) { this.dom.reloadPips._cle = pips; this.dom.reloadPips.innerHTML = shells ? Array.from({ length: shells.mag }, (_, i) => `<i class="${i < shells.have ? "on" : ""}"></i>`).join("") : ""; }
  },

  // ---------------- Corps-à-corps ----------------
  breadCrumbs(char) {
    this.fx.dust(char.muzzleWorld(tmpU), 5, 0xe6ae62, .75);
  },
  extinguisherFx(char, spatial) {
    const at = char.muzzleWorld(tmpU);
    const dir = char === this.me ? this.camera.getWorldDirection(tmpW)
      : char.held?.getWorldDirection(tmpW) || tmpW.set(0,0,1);
    this.fx.dust(at, 3, 0xf3faff, .42);
    this.fx.dust(at.addScaledVector(dir,.42), 4, 0xe4f4ff, .95);
    this.fx.dust(at.addScaledVector(dir,.58), 6, 0xf3faff, 1.7);
    const now = performance.now();
    if (now >= (char.nextHiss || 0)) {
      char.nextHiss = now + 660;
      audio.play("jetpack", {...spatial, vol:(spatial?.vol ?? 1) * .45});
    }
  },
  melee() {
    const now = performance.now(), ML = this.st.melee;
    if (!ML || now < this.meleeReady || !this.canAct()) return;
    if (this.st.uses) {
      if (this.sl < 0 || this.ammo[this.sl] <= 0) return;
      this.ammo[this.sl]--;
      this.ammoLock[this.sl] = now + this.rttLock();
      this.renderAmmo();
      if (this.kind === "breadstick") {
        this.breadCrumbs(this.me);
        this.me.held?.userData.wear?.(this.ammo[this.sl]);
      }
    }
    this.meleeReady = now + ML.cd; this.punchCd = Math.min(0.45, ML.cd / 1000);
    this.faceAim(0.4);
    if (this.kind === "extinguisher") {
      const dir = this.camera.getWorldDirection(tmpW);
      this.vel.addScaledVector(dir, -4.7);
      this.vel.y = Math.min(10, this.vel.y + 2.1);
      const h = Math.hypot(this.vel.x,this.vel.z);
      if(h>15){this.vel.x*=15/h; this.vel.z*=15/h;}
      if(this.vel.y>0)this.onGround=false;
      this.extinguisherFx(this.me);
      this.sendState(true);
      this.room.send("melee");
      return;
    }
    if (this.kind === "fists") this.me.punch(); else this.me.attack(ML.anim, ML.dur || MELEE_DUR[this.kind] || 0.4);
    if (ML.lift && !this.onGround && !this.lifted && !this.climb && !this.onLadder) { this.lifted = true; this.vel.y = Math.max(this.vel.y, ML.lift); this.airTime = 0; this.fx.dust(this.pos, 4, 0xffffff, 0.6); } // hélice : un coup de pouce par saut
    if (ML.saw) { audio.play("saw"); if (now - (this.sawLast || 0) > 900) audio.play("sawStart", { vol: 0.5 }); this.sawLast = now; this.addTrauma(0.025); } else audio.play("swing", { w: this.st.snd || this.kind, arme: this.kind });
    // ce qu'on frappe devant soi (mur, conteneur, caisse, bidon) : son selon la matière
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), reach = Math.min(1.1, ML.range * 0.45), px = this.pos.x + fx * reach, pz = this.pos.z + fz * reach, py = this.pos.y + 1.2;
    const box = this.colliders(px, pz, 2).find(b => !b.disabled && px > b.min.x - 0.3 && px < b.max.x + 0.3 && pz > b.min.z - 0.3 && pz < b.max.z + 0.3 && py > b.min.y && py < b.max.y + 0.3);
    if (box) {
      const isBarrel = [...this.world.props.values()].some(p => p.type === "barrel" && p.collider === box);
      setTimeout(() => {
        audio.play(this.kind === "pan" ? "panHit" : "punchSurface", { mat: isBarrel ? "barrel" : box.mat, vol: this.kind === "pan" ? 0.6 : 1 });
        this.fx.dust(this.v3.set(px, py, pz), 2, box.mat === "wood" ? 0x8a6a43 : 0xa09a90, 0.3); this.addTrauma(0.15);
      }, this.kind === "fists" ? 110 : (ML.dur || MELEE_DUR[this.kind] || 0.4) * 450);
    }
    this.kick.pitch -= 0.015; this.kick.roll += 0.01 * (this.me.punchSide || 1);
    this.sendState(true);
    if (ML.dash && !this.onLadder && !this.prone) { // katana : ruée vers l'avant, tous ceux sur le trajet sont touchés (le serveur vérifie)
      const dir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.dash = { t: 0, dur: 0.17, dir, dist: ML.dash }; this.slide = null; this.crouching = false; this.cancelHeal?.();
      audio.play("dash"); this.addTrauma(0.12); this.room.send("melee", { d: [+dir.x.toFixed(3), +dir.z.toFixed(3)] }); return;
    }
    this.room.send("melee");
  },

  // ---------------- Lancers : grenade, couteau, poêle ----------------
  canThrow() { const D = S.def(this.kind), st = this.room.state; if ((st.mode === "escalade" || st.mutator === "knife") && D?.arch !== "throw") return false; // l'arme lancée serait perdue
    return !!D && (D.arch === "throw" || !!D.throwable); },
  /** Vitesse de départ d'un objet lancé. Grenade : lob (+3 m/s vers le haut). Couteau / poêle : la gravité est
   *  compensée pour arriver pile au viseur (jusqu'à 25 m). Le serveur refait le même calcul de trajectoire. */
  throwVelocity() {
    const D = S.def(this.kind), grenade = D.arch === "throw";
    const speed = grenade ? this.st.proj.speed : this.st.throwable.speed, grav = (grenade ? this.st.proj.grav : D.throwable.grav) * (this.gravK ?? 1);
    const { base, start } = this.aimBasis(), hand = this.muzzle(), dist = this.traceAim(start, base, 60);
    const d0 = start.clone().addScaledVector(base, dist).sub(hand), flat = Math.min(25, d0.length()); d0.normalize();
    // direction envoyée au serveur, et vitesse qu'il appliquera (identique à la prévisualisation)
    const dir = grenade ? d0 : d0.clone().multiplyScalar(speed).add(new THREE.Vector3(0, 0.5 * grav * (flat / speed), 0)).normalize();
    const v = dir.clone().multiplyScalar(speed); if (grenade) v.y += 3;
    return { hand, dir, v, grav };
  },
  throwItem() {
    if (!this.canThrow()) return;
    const now = performance.now();
    if (now < this.throwReady || !this.canAct() || this.reload) return;
    this.throwReady = now + 700;
    const { hand, dir: d } = this.throwVelocity();
    this.faceAim(0.5); this.me.throwAnim();
    audio.play(this.kind === "grenade" ? "pin" : "throw");
    this.room.send("throw", { o: { x: +hand.x.toFixed(3), y: +hand.y.toFixed(3), z: +hand.z.toFixed(3) }, d: { x: +d.x.toFixed(4), y: +d.y.toFixed(4), z: +d.z.toFixed(4) }, power: 1 });
  },
  /** Trajectoire prévue (en visée avec un objet à lancer). */
  /** Trajectoire prévue en visée : objet lancé (arc + bulle au point d'impact) ou balle à ricochets (rebonds). */
  updateArc() {
    const throwing = this.aiming && !this.dead && this.canThrow(), rico = this.aiming && !this.dead && this.st.arch === "ricochet";
    if (!throwing && !rico) { if (this.arc) this.arc.visible = this.arcDot.visible = false; return; }
    if (!this.arc) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(64 * 3), 3));
      this.arc = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.22, gapSize: 0.12, transparent: true, opacity: 0.8, depthWrite: false }));
      this.arc.frustumCulled = false; this.arc.renderOrder = 3; this.scene.add(this.arc);
      this.arcDot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.45, depthWrite: false }));
      this.arcDot.renderOrder = 3; this.scene.add(this.arcDot);
    }
    const pos = this.arc.geometry.attributes.position, hitInfo = {};
    let n = 0, end = null;
    if (throwing) { // arc : pas fins, collision par rayon entre deux points
      const { hand, v, grav } = this.throwVelocity(), vel = v.clone(), p = hand.clone(), dir = new THREE.Vector3();
      pos.setXYZ(n++, p.x, p.y, p.z);
      for (let k = 0; k < 63; k++) {
        const h = 0.03, prev = p.clone(); vel.y -= grav * h; p.addScaledVector(vel, h);
        dir.subVectors(p, prev); const len = dir.length(); dir.divideScalar(len || 1);
        const t = this.world.raycast(prev, dir, len), gy = this.groundAt(p, p.y + 0.05).y;
        if (t != null) p.copy(prev).addScaledVector(dir, t);
        else if (p.y < gy) p.y = gy;
        pos.setXYZ(n++, p.x, p.y, p.z);
        if (t != null || p.y <= gy + 1e-3 || this.remoteHit(p)) { end = p; break; }
      }
      this.arc.material.color.set(0xffffff);
    } else { // ricochets : rebonds sur les murs, comme le serveur
      const { base, start } = this.aimBasis(), m = this.muzzle();
      const target = start.clone().addScaledVector(base, this.traceAim(start, base, this.st.range || 90));
      let o = m.clone(), d = target.sub(m).normalize(), left = this.st.range || 90;
      pos.setXYZ(n++, o.x, o.y, o.z);
      for (let b = 0; b <= (this.st.bounces || 3) && left > 0.5 && n < 64; b++) {
        const t = this.world.raycast(o, d, left, hitInfo), gt = d.y < 0 && o.y > -0.5 ? -o.y / d.y : Infinity;
        let dist = t ?? left, nrm = t != null ? hitInfo.n : null;
        if (gt < dist && !this.world.inHole(o.x + d.x * gt, o.z + d.z * gt)) { dist = gt; nrm = { x: 0, y: 1, z: 0 }; }
        o = o.clone().addScaledVector(d, dist); pos.setXYZ(n++, o.x, o.y, o.z); left -= dist; end = o;
        if (!nrm) break;
        const dot = d.x * nrm.x + d.y * nrm.y + d.z * nrm.z; d = new THREE.Vector3(d.x - 2 * dot * nrm.x, d.y - 2 * dot * nrm.y, d.z - 2 * dot * nrm.z);
        o.x += nrm.x * 0.02; o.y += nrm.y * 0.02; o.z += nrm.z * 0.02;
      }
      this.arc.material.color.set(0x9ff0ff);
    }
    this.arc.geometry.setDrawRange(0, n); pos.needsUpdate = true; this.arc.computeLineDistances(); this.arc.visible = true;
    this.arcDot.visible = !!end; if (end) { this.arcDot.position.copy(end); this.arcDot.scale.setScalar(0.9 + 0.15 * Math.sin(performance.now() / 150)); }
  },
  remoteHit(p) { for (const r of this.remotes.values()) { const q = r.char.root.position; if (!r.state.dead && !r.state.loading && Math.hypot(p.x - q.x, p.z - q.z) < 0.4 && p.y > q.y && p.y < q.y + 1.8) return true; } return false; },

  // ---------------- Étourdissement / mise à terre ----------------
  onStun(m) {
    if (m.down) { this.downT = Math.max(this.downT, m.ms / 1000); this.addTrauma(0.7); this.dip -= 0.3; this.kick.roll += 0.25; audio.play("bonk"); }
    else { this.stunT = Math.max(this.stunT, m.ms / 1000); this.addTrauma(0.4); audio.play("zap"); this.dom.vignette.classList.remove("stun"); void this.dom.vignette.offsetWidth; this.dom.vignette.classList.add("stun"); }
    this.cancelHeal?.(true); this.cancelReload(); this.cancelCharge(); this.stopFlame(); this.inBurst = false; this.slide = null; this.climb = null; this.mantle = null; this.me.cancelEmote();
  },

  // ---------------- Canon à bulles : cible enfermée, elle flotte sur place ----------------
  onBubble(m) {
    const mine = m.t === this.sid, now = performance.now(), at = this.bubbleAt(m.t, tmpV);
    if (mine) {
      this.bub = { y: this.pos.y, free: now + m.free, until: now + m.ms + 400 };
      this.cancelReload(); this.cancelCharge(); this.stopFlame(); this.cancelHeal(true); if (this.skating) this.setSkating(false);
      this.slide = this.climb = this.mantle = this.dash = this.onLadder = this.cover = this.coverCand = null; this.prone = this.crouching = this.crouchOn = false; this.me.cancelEmote();
      this.notice(`🫧 Dans une bulle ! ${keyLabel(settings.binds.attack)} ou ${keyLabel(settings.binds.jump)} pour la crever`, "#ff9ed8"); this.addTrauma(0.2);
    }
    if (!at) return;
    this.dropBubble(m.t);
    const mesh = this.bubblePool.pop() || makeBubble(); mesh.visible = true; mesh.position.copy(at); this.scene.add(mesh);
    this.bubbles.set(m.t, { mesh, t: 0, until: now + m.ms + 600 });
    audio.play("bubbleWrap", mine ? {} : this.spatial(at));
  },
  onBubblePop(m) {
    if (m.t === this.sid) this.bub = null;
    const b = this.bubbles.get(m.t), at = b ? b.mesh.position : this.bubbleAt(m.t, tmpV); if (!at) return;
    this.fx.bubblePop(at, 1); audio.play("bubblePop", m.t === this.sid ? {} : this.spatial(at)); this.dropBubble(m.t);
  },
  /** Centre d'une cible (soi, joueur ou zombie), ou null si elle n'est plus là. */
  bubbleAt(t, out) {
    if (t === this.sid) return this.dead ? null : out.copy(this.pos).setY(this.pos.y + 0.95);
    if (t.startsWith("z:")) { const o = this.horde?.zs.get(t.slice(2)); return o && o.s.hp > 0 ? out.copy(o.m.root.position).setY(o.m.root.position.y + o.T.h * 0.5) : null; }
    const r = this.remotes.get(t); return r && !r.state.dead ? out.copy(r.char.root.position).setY(r.char.root.position.y + 0.95) : null;
  },
  dropBubble(t) { const b = this.bubbles.get(t); if (!b) return; this.bubbles.delete(t); b.mesh.visible = false; this.bubblePool.push(b.mesh); },
  /** Tirer ou sauter crève sa propre bulle (le serveur impose un court délai). */
  popMyBubble() {
    if (performance.now() >= this.bub.free) this.room.send("bubble:pop"); else audio.play("bubbleWrap", { vol: 0.35 });
  },
  updateBubbles(dt) {
    if (this.bub && (this.dead || performance.now() > this.bub.until)) this.bub = null;
    if (this.bubblePool[0]?.visible) this.bubblePool[0].visible = false; // celle du préchauffage
    for (const [t, b] of this.bubbles) {
      const at = performance.now() < b.until ? this.bubbleAt(t, tmpV) : null; if (!at) { this.dropBubble(t); continue; }
      b.t += dt; b.mesh.position.copy(at);
      const k = Math.min(1, b.t / 0.22), pop = k * (1 + 0.25 * Math.sin(k * Math.PI)), w = Math.sin(b.t * 7) * 0.035;
      b.mesh.scale.set(1.12 * pop * (1 + w), 1.18 * pop * (1 - w), 1.12 * pop * (1 + w)); b.mesh.rotation.y = b.t * 0.7;
    }
  },

  // ---------------- Boucle ----------------
  updateArsenal(dt) {
    this.syncInventory();
    this.updateBubbles(dt);
    const now = performance.now();
    this.bloom = Math.max(0, this.bloom - dt * 0.12);
    this.stunT = Math.max(0, this.stunT - dt); this.downT = Math.max(0, this.downT - dt);
    const down = this.downT > 0 && !this.dead;
    if (this.me.isDown !== down) this.me.setDown(down);
    if (!this.dead) {
      const atk = this.keysEnabled && this.keys.has(settings.binds.attack) && !this.wheel.open && !this.invOpen && !this.driving; // au volant : on ne tire pas
      if (this.inBurst) { if (this.sl < 0 || !this.st.burst || this.reload) this.inBurst = false; else this.fireGun(true); }
      if (atk && this.st.arch === "flame") this.flameTick();
      else if (atk && (this.st.melee?.saw || this.kind==="extinguisher")) { if (now >= (this.meleeReady || 0)) this.melee(); }
      else {
        this.stopFlame();
        if (atk && this.st.auto && this.st.mag) this.fireGun(true);
        // maintenir le clic : le fusil rafale enchaîne les rafales, les armes semi-automatiques tirent en continu (un peu moins vite qu'en cliquant)
        else if (atk && this.st.mag && !this.inBurst && (this.st.burst || HOLD_SEMI.has(this.kind)) && now >= this.nextShot + (this.st.burst ? 0 : this.st.cd * 0.3)) this.fireGun(true);
      }
    } else { this.stopFlame(); this.cancelCharge(); this.inBurst = false; } // mort en pleine rafale : elle ne finit pas toute seule à la réapparition
    if (this.flaming) { this.flameFx -= dt; if (this.flameFx <= 0) { this.flameFx = 0.035; this[this.st.flame.look === "choco" ? "sweetPour" : "sweetFlame"](this.muzzle(), this.camera.getWorldDirection(tmpW), this.st.flame.range); } }
    this.updateReload(dt, now);
    this.updateArc();
    this.updateDeployGhost();
    this.updateLasers();
    const flying = this.kind === "boomerang" && !(this.inv?.[this.sl]?.a > 0); // boomerang en l'air : la main est vide
    if (!!this.me.hideHeld !== flying) { this.me.hideHeld = flying; this.me.refreshHeld(); }
    this.updatePickupUi();
    this.updateProjectiles(dt);
    this.updateSweet(dt);
  },

  // ---------------- Objets au sol ----------------
  /** Étiquettes des objets proches (nom + rareté) et invite de ramassage pour le plus proche. */
  /** À chaque image : les étiquettes déjà choisies suivent leur objet (écriture seulement si elles bougent à l'écran).
   *  La liste des objets proches et la carte de ramassage, elles, sont recalculées ~15 fois par seconde : avant, toutes
   *  les 4 images (750 fois par seconde à 3 000 FPS, avec la carte HTML de l'arme reconstruite à chaque fois). */
  updatePickupUi() {
    const now = performance.now();
    if (now >= (this.pickScanAt || 0)) { this.pickScanAt = now + 66; this.scanPickups(); }
    for (const L of this.pickShown) {
      const mesh = this.pickups.get(L.id), el = L.el; if (!mesh) continue;
      const p = tmpV.copy(mesh.position); p.y += 0.55; p.project(this.camera);
      const off = p.z > 1; el.show(!off); if (off) continue;
      const x = Math.round((p.x * 0.5 + 0.5) * innerWidth), y = Math.round((-p.y * 0.5 + 0.5) * innerHeight);
      el.place(x, y, L.op);
    }
  },
  scanPickups() {
    const pickups = this.room.state.pickups, near = [];
    pickups.forEach((pk, id) => {
      const d = Math.hypot(pk.x - this.pos.x, pk.z - this.pos.z), dy = Math.abs(pk.y - this.pos.y);
      if (d < 9 && dy < 3) near.push({ id, pk, d, dy });
    });
    if(this.room.state.mode!=="escalade" && this.room.state.mutator!=="knife"){
      for(const [id,pk] of this.furniture.props){
        const d=Math.hypot(pk.x-this.pos.x,pk.z-this.pos.z),dy=Math.abs(pk.y-this.pos.y);
        if(d>=1.9 || dy>=1)continue;
        const eye=tmpU.copy(this.pos);eye.y+=1.38;
        const dir=tmpW.set(pk.x,pk.y+1.33,pk.z).sub(eye), dist=dir.length();
        const hit=dist<.01 ? null : this.world.raycast(eye,dir.normalize(),dist);
        if(hit==null || hit>=dist-.05)near.push({id,pk,d,dy,fixed:true});
      }
    }
    near.sort((a, b) => a.d - b.d);
    const shown = new Set(), keep = this.pickShown || [], list = [];
    for (const { id, pk, d } of near.slice(0, 6)) {
      if (this.dead) break;
      if (!this.pickups.get(id)) continue;
      let el = this.pickLabels.get(id);
      const amount = pk.kind === "scrap" ? pk.ammo : pk.n; // pile entamée par quelqu’un : le nombre affiché suit
      if (!el || el.amount !== amount) {
        const D = S.def(pk.kind); el ||= this.tagLayer.add(); el.amount = amount; el.text(pk.kind === "scrap" ? itemLines(`${pk.ammo} boulons`, 1, "#ffc46a", "Ferraille") : itemLines(D ? D.name : pk.kind, pk.n, rarColor(pk.rar), rarName(pk.rar)));
        this.pickLabels.set(id, el);
      }
      const L = keep.find(L => L.id === id) || { id, el, op: 1 }; L.op = Math.max(0.35, 1 - d / 9); list.push(L);
      shown.add(id);
    }
    this.pickShown = list;
    for (const [id, el] of this.pickLabels) if (!shown.has(id)) { el.remove(); this.pickLabels.delete(id); }
    // invite pour le plus proche à portée
    const best = !this.dead && near.find(n => n.d < 1.9 && n.dy < 1.0);
    this.pickTarget = best ? best.id : null;
    let html = "";
    if (best && best.pk.kind === "scrap") html = `<div class="pc-act"><kbd>${keyLabel(settings.binds.interact)}</kbd> Ramasser <b style="color:#ffc46a">${best.pk.ammo} 🔩</b></div>`;
    else if (best) {
      const pk = best.pk, D = S.def(pk.kind), pl = this.placeFor(pk.kind), b = settings.binds;
      const same = !D.heal && D.cat !== "throw" && this.inv.some(it => it.k === pk.kind);
      let act;
      if(pl && best.fixed)act=`<kbd>${keyLabel(b.interact)}</kbd> ${pk.kind==="extinguisher"?"Décrocher":pk.kind==="chair"?"Replier et prendre":"Prendre"} · ${esc(D.name)}`;
      else if (pl && !same && settings.autoPick !== false) act = `<span class="muted">Ramassage automatique</span>`;
      else if (pl) act = `<kbd>${keyLabel(b.interact)}</kbd> Ramasser`;
      else {
        const prefs = settings.slotPrefs || {}, pref = prefs[D.cat];
        const slot = this.sl >= 0 ? this.sl : Number.isInteger(pref) && pref >= 0 ? pref : 0, old = this.inv[slot];
        act = `<kbd>${keyLabel(b.interact)}</kbd> Remplacer ${old.k ? `<b style="color:${rarColor(old.r)}">${esc(S.def(old.k).name)}</b>` : "l'emplacement"} par <b style="color:${rarColor(pk.rar)}">${esc(D.name)}</b>`;
      }
      html = weaponCard(pk.kind, pk.rar, this.myMods(pk.kind), { compact: true }) + `<div class="pc-act">${act}</div>`;
    }
    const el = this.dom.pickCard;
    if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; el.classList.toggle("hidden", !html); }
  },
  interact() {
    if (this.rotations.tryRide()) return;
    if (this.peniche?.pres() && !this.pickTarget) { this.room.send("dj"); return; }
    if(this.nearBar && !this.dead){this.room.send("bar");return;}
    if (this.horde?.interact()) return; // établi (mode Décharge)
    if (!this.dead && (this.shops?.ouvert || !this.pickTarget && !this.nearDoor) && this.shops?.interact()) return; // comptoir d'un commerce
    if (this.pickTarget && !this.dead) { this.room.send("pickup", this.pickTarget); audio.play("equip"); return; }
    if (!this.dead && !this.driving) { const fk = this.forks?.near(this.pos); if (fk) { this.room.send("fkEnter", fk); return; } } // chariot élévateur
    if (this.nearLift && !this.dead && this.nearLift.ph === "open") { this.room.send("lift", this.nearLift.L.id); return; } // appeler / envoyer l'ascenseur
    if (this.nearPanel && !this.dead) { this.room.send("power", this.nearPanel.P.id); return; } // tableau électrique : couper / rétablir le courant
    if (this.nearDoor && !this.dead) this.room.send("door", this.nearDoor.d.id); // ouvrir / fermer la porte la plus proche
  },

  // ---------------- Projectiles (roquettes, grenades, poulets, saucisses, coussins, armes lancées) ----------------
  bindProjectiles() {
    this.bindSweet();
    const projs = this.room.state.projs;
    projs.onAdd((pr, id) => {
      const mesh = makeProjMesh(pr.kind, id); mesh.position.set(pr.x, pr.y, pr.z); this.scene.add(mesh);
      const gravity = pr.kind.startsWith("thrown_") ? S.def(pr.kind.slice(7))?.throwable?.grav : GRAV[pr.kind];
      const o = { mesh, kind: pr.kind, grav:gravity ?? 9, srv: new THREE.Vector3(pr.x, pr.y, pr.z), v: new THREE.Vector3(pr.vx, pr.vy, pr.vz), t: 0, trail: 0, snd: pr.kind==="duck" ? .55 : 0, own: pr.own || "" };
      pr.onChange(() => { o.srv.set(pr.x, pr.y, pr.z); o.v.set(pr.vx, pr.vy, pr.vz); if (pr.kind === "c4" && Math.abs(pr.vx) + Math.abs(pr.vy) + Math.abs(pr.vz) < 1e-3) o.stuck = true; });
      this.projMeshes.set(id, o);
      const s = this.spatial(o.srv);
      if (pr.kind === "chicken") audio.play("cluck", s);
      if (pr.kind === "leurre") audio.play("s1_squeak", s);
      if (pr.kind === "rocket") audio.play("rocketLaunch", s);
      if (pr.kind === "harpoon") audio.play("harpoon", s);
    });
    projs.onRemove((_pr, id) => {
      const o = this.projMeshes.get(id); if (!o) return;
      o.mesh.removeFromParent(); o.mesh.traverse(m => { if (m.isMesh && m.userData.own) { m.geometry.dispose(); } });
      if (o.ropeLine) { o.ropeLine.removeFromParent(); o.ropeLine.geometry.dispose(); }
      this.projMeshes.delete(id);
    });
  },
  /** Corde du harpon : du canon du tireur jusqu'au harpon. */
  rope(o) {
    const shooter = o.own === this.sid ? null : this.remotes.get(o.own); if (o.own !== this.sid && !shooter) return;
    const from = o.own === this.sid ? this.muzzle() : shooter.char.muzzleWorld(new THREE.Vector3());
    if (!o.ropeLine) { o.ropeLine = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6), 3)), ROPE_MAT()); o.ropeLine.frustumCulled = false; this.scene.add(o.ropeLine); }
    const P = o.ropeLine.geometry.attributes.position; P.setXYZ(0, from.x, from.y, from.z); P.setXYZ(1, o.mesh.position.x, o.mesh.position.y, o.mesh.position.z); P.needsUpdate = true;
  },
  updateProjectiles(dt) {
    for (const o of this.projMeshes.values()) {
      o.t += dt;
      if (o.kind === "c4" && o.stuck) { o.mesh.position.lerp(o.srv, Math.min(1, dt * 18)); continue; } // C4 collé : il ne tombe plus
      o.v.y -= o.grav * (this.gravK ?? 1) * dt; o.srv.addScaledVector(o.v, dt);
      const m = o.mesh;
      if (m.position.distanceToSquared(o.srv) > 16) m.position.copy(o.srv); else m.position.lerp(o.srv, Math.min(1, dt * 18));
      if (o.kind === "rocket" || o.kind === "sausage" || o.kind==="duck" || o.kind === "chicken" || o.kind === "arrow" || o.kind === "zarrow" || o.kind === "rarrow" || o.kind === "zrocket") { if (o.v.lengthSq() > 0.01) m.lookAt(tmpU.copy(m.position).add(o.v)); }
      if (this.sweetProjTick(o, dt)) continue;
      if (o.kind === "meat") { m.rotation.x += dt * 7; m.rotation.z += dt * 4; }
      else if (o.kind === "c4") { if (!o.stuck) { m.rotation.x += dt * 6; } if (m.userData.led) { const on = (performance.now() / 400 | 0) % 2 === 0; m.userData.led.visible = on; } }
      else if (o.kind === "grenade") { m.rotation.x += dt * 9; m.rotation.z += dt * 5; }
      else if (o.kind === "dragee") { m.rotation.x += dt * 13; m.rotation.z += dt * 7; o.trail -= dt; if (o.trail <= 0) { o.trail = 0.06; this.fx.sugar(m.position, m.userData.tint); } }
      else if (o.kind === "bulle") { const w = Math.sin(o.t * 11) * 0.07, s = 0.42 * Math.min(1, 0.35 + o.t * 5); m.scale.set(s * (1 + w), s * (1 - w), s * (1 + w)); m.rotation.y += dt * 1.5; }
      else if (o.kind.startsWith("thrown_")) { if (o.v.lengthSq() > 0.01) m.lookAt(tmpU.copy(m.position).add(o.v)); m.rotateX(o.t * (o.kind==="thrown_crt"?8:22)); }
      else if (o.kind === "pillow") { m.rotation.y += dt * 2; m.rotation.z = Math.sin(o.t * 6) * 0.2; }
      if ((o.kind === "chicken" || o.kind==="duck") && m.userData.wings) {
        const a = Math.sin(o.t * 28) * 0.9;
        m.userData.wings[0].rotation.z = a; m.userData.wings[1].rotation.z = -a;
        o.snd -= dt;
        if (o.snd <= 0) {
          o.snd = 0.7 + Math.random();
          const sp=this.spatial(m.position);
          audio.play(o.kind==="duck"?"quack":"cluck", { ...sp, vol: o.kind === "duck" ? sp.vol : sp.vol*.6 });
        }
      }
      if (o.kind === "rocket") { o.trail -= dt; if (o.trail <= 0) { o.trail = 0.025; this.fx.trail(m.position); } }
      if (o.kind === "zrocket") { o.trail -= dt; if (o.trail <= 0) { o.trail = 0.03; this.fx.trail(m.position); this.fx.sparks(m.position.clone().setY(m.position.y - 0.5), 2, 0x7aff3a, 1.5); } }
      if (o.kind === "boomerang") { m.rotation.y += dt * 22; o.snd -= dt; if (o.snd <= 0) { o.snd = 0.5; audio.play("boomerang", this.spatial(m.position)); } }
      if (o.kind === "sticky" || o.kind === "healnade") { m.rotation.x += dt * 8; m.rotation.z += dt * 5; if (m.userData.led) m.userData.led.visible = (performance.now() / 180 | 0) % 2 === 0; }
      if (o.kind === "harpoon" && o.own) { if (o.v.lengthSq() > 0.01) m.lookAt(tmpU.copy(m.position).add(o.v)); this.rope(o); }
      if (o.kind === "acid") { m.rotation.x += dt * 5; m.rotation.y += dt * 3; o.trail -= dt; if (o.trail <= 0) { o.trail = 0.04; this.fx.sparks(m.position, 1, 0x9aff3a, 0.6); } } // gouttes d'acide
    }
  },

  // ---------------- Effets des autres joueurs : flammes, lueur de lunette ----------------
  updateRemoteWeapons(dt) {
    for (const [sid, r] of this.remotes) {
      const p = r.state;
      if (!p.dead && p.firing && S.def(p.weapon)?.arch === "flame") {
        const choco = p.weapon === "s1_chocolat";
        r.flameFx = (r.flameFx || 0) - dt;
        if (r.flameFx <= 0) {
          r.flameFx = 0.05; const m = r.char.muzzleWorld(new THREE.Vector3()), cp = Math.cos(p.pitch);
          this[choco ? "sweetPour" : "sweetFlame"](m, tmpW.set(Math.sin(p.ry) * cp, Math.sin(p.pitch), Math.cos(p.ry) * cp), 8);
        }
        if (!r.flameSnd) r.flameSnd = audio.loop(choco ? "choco" : "flame", this.spatial(r.char.root.position));
        else r.flameSnd.set(this.spatial(r.char.root.position));
      } else if (r.flameSnd) { r.flameSnd.stop(); r.flameSnd = null; }
      if (p.burning && !p.dead) { r.burnFx = (r.burnFx || 0) - dt; if (r.burnFx <= 0) { r.burnFx = 0.08; this.fx.fireOn(r.char.root.position, p.down ? 0.4 : 1.0); } }
      // lueur de la lunette : visible quand le sniper te vise (sauf cache-flamme)
      let g = this.glints.get(sid);
      const want = p.glint && !p.dead && r.char.root.visible;
      if (want) {
        if (!g) { g = this.fx.glintSprite(); this.glints.set(sid, g); }
        const m = r.char.muzzleWorld(new THREE.Vector3()), cp = Math.cos(p.pitch);
        const aim = tmpW.set(Math.sin(p.ry) * cp, Math.sin(p.pitch), Math.cos(p.ry) * cp), to = tmpU.copy(this.camera.position).sub(m);
        const dist = to.length(), dot = aim.dot(to.normalize());
        const k = Math.max(0, (dot - 0.9) / 0.1);
        m.addScaledVector(aim, -0.35);
        g.position.copy(m); g.scale.setScalar(Math.max(0.25, dist * 0.022) * (0.6 + k)); g.material.opacity = 0.15 + 0.85 * k; g.visible = k > 0.02;
        g.material.rotation += dt * 0.6;
      } else if (g) g.visible = false;
    }
  },

  disposeArsenal() {
    this.disposeSweet();
    this.stopFlame(); this.cancelCharge();
    for (const o of this.projMeshes.values()) { o.mesh.removeFromParent(); o.ropeLine?.removeFromParent(); } this.projMeshes.clear();
    for (const L of this.lasers?.values() || []) { L.line.removeFromParent(); L.dot.removeFromParent(); L.line.geometry.dispose(); } this.lasers?.clear();
    for (const el of this.pickLabels.values()) el.remove(); this.pickLabels.clear(); this.pickShown = [];
    for (const g of this.glints.values()) g.removeFromParent(); this.glints.clear();
    for (const r of this.remotes.values()) { r.flameSnd?.stop(); r.flameSnd = null; }
    for (const b of this.bubbles.values()) b.mesh.removeFromParent(); this.bubbles.clear(); for (const m of this.bubblePool) m.removeFromParent(); this.bubblePool.length = 0; this.bub = null;
    this.arc?.removeFromParent(); this.arcDot?.removeFromParent(); this.arc = this.arcDot = null;
    this.dom.pickCard.classList.add("hidden"); this.dom.pickCard.dataset.html = "";
    this.dom.reload.classList.add("hidden"); this.dom.scope.classList.add("hidden");
    this.closeInventory(); this.invUI?.unmount(); // même si l’écran de fin l’a gardé ouvert : ses écouteurs partent avec la partie
  },
};

// ---------------- Modèles des projectiles ----------------
const PM = {};
function pm(color, opts = {}) { const k = color + JSON.stringify(opts); return PM[k] ??= new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts }); }
// Saison 1 : couleur de l'éclair de bouche, dragées et bulles (géométries et matières communes à toutes)
const SWEET = { s1_dragees: 0xff8ccb, s1_bulles: 0x9ff0ff };
const CANDY = [0xff86c2, 0x55d6d9, 0xa9efc4, 0xffd27a, 0xfff2f7];
let candyGeo, bubbleGeo, bubbleMat;
/** Bulle de rayon 1 : film rose et turquoise presque transparent, deux reflets blancs, un seul appel de dessin. */
function makeBubble() {
  if (!bubbleGeo) {
    bubbleMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.08, metalness: 0.1, emissive: 0x2a3c46, emissiveIntensity: 0.4 }); bubbleMat.userData.shared = true;
    // film presque invisible de face, irisé et plus dense sur le bord (les reflets blancs gardent leur force)
    bubbleMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", `if (diffuseColor.a < 0.6) { float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0); diffuseColor.a = 0.09 + 0.62 * rim; outgoingLight += vColor.rgb * (0.12 + 0.55 * rim); }
#include <opaque_fragment>`); };
    const paint = (g, fn) => { const P = g.attributes.position, c = new Float32Array(P.count * 4), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) c.set(fn(v.fromBufferAttribute(P, i)), i * 4); return g.setAttribute("color", new THREE.BufferAttribute(c, 4)); };
    const A = new THREE.Color(0xff74c6), B = new THREE.Color(0x4fdcec), T = new THREE.Color();
    const film = paint(new THREE.SphereGeometry(1, 36, 22), v => { const k = 0.5 + 0.5 * Math.sin(v.y * 3.4 + v.x * 2.1 + v.z * 1.3); T.lerpColors(A, B, k); return [T.r, T.g, T.b, 0.24 + 0.08 * k]; });
    const shine = (w, h, yaw, pitch) => paint(new THREE.SphereGeometry(1, 10, 6).scale(w, h, 0.03).translate(0, 0, 0.985).rotateX(pitch).rotateY(yaw), () => [1, 1, 1, 0.8]);
    const parts = [film]; for (let i = 0; i < 3; i++) parts.push(shine(0.2, 0.09, i * 2.1, -0.75), shine(0.07, 0.05, i * 2.1 + 0.36, -0.5));
    bubbleGeo = mergeGeometries(parts); parts.forEach(g => g.dispose());
  }
  const m = new THREE.Mesh(bubbleGeo, bubbleMat); m.renderOrder = 4; return m;
}
let duckTemplate;
function makeProjMesh(kind, id = "") {
  if (kind === "bulle") { const m = makeBubble(); m.scale.setScalar(0.15); return m; }
  if (kind === "dragee") {
    candyGeo ||= new THREE.SphereGeometry(0.17, 14, 10).scale(0.8, 0.68, 1.12);
    const tint = CANDY[(parseInt(id.slice(1), 10) || 0) % CANDY.length], m = new THREE.Mesh(candyGeo, pm(tint, { roughness: 0.16, emissive: tint, emissiveIntensity: 0.18 }));
    m.castShadow = true; m.userData.tint = tint; return m;
  }
  const sweet = sweetProj(kind, id); if (sweet) return sweet;
  if (THROW_ITEM[kind]) { const it = makeItem(THROW_ITEM[kind]); it.scale.setScalar(1.35); return it; } // le même objet que dans la main, un peu plus gros
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.own = true; g.add(m); return m; };
  switch (kind) {
    case "rocket": {
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 10).rotateX(Math.PI / 2), pm(0x56603a));
      add(new THREE.ConeGeometry(0.055, 0.18, 10).rotateX(Math.PI / 2), pm(0x2b2f22), 0, 0, 0.34);
      for (let i = 0; i < 4; i++) { const f = add(new THREE.BoxGeometry(0.012, 0.13, 0.12), pm(0x3a3f2c), 0, 0, -0.22); f.rotation.z = i * Math.PI / 2; f.position.set(Math.cos(i * Math.PI / 2) * 0.07, Math.sin(i * Math.PI / 2) * 0.07, -0.22); }
      add(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc060 }), 0, 0, -0.3);
      break;
    }
    case "grenade": {
      add(new THREE.SphereGeometry(0.075, 12, 10).scale(1, 1.2, 1), pm(0x3d4a2c, { roughness: 0.8 }));
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), pm(0x777777, { metalness: 0.7 }), 0, 0.1, 0);
      break;
    }
    case "duck": {
      if(duckTemplate){
        const copy=duckTemplate.clone();
        copy.userData.wings=copy.children.filter(m=>m.name==="wing");
        return copy;
      }
      const yellow=pm(0xffcf1e);
      add(new THREE.SphereGeometry(.2,12,9).scale(1,.82,1.32),yellow);
      add(new THREE.SphereGeometry(.143,12,10),yellow,0,.17,.145);
      add(new THREE.BoxGeometry(.16,.045,.13),pm(0xff6710),0,.14,.3);
      const wings=[];
      for(const s of [-1,1]){
        add(new THREE.SphereGeometry(.023,6,5),pm(0x191620),s*.087,.2,.249);
        wings.push(add(new THREE.SphereGeometry(.115,8,6).scale(.9,.44,1.24),pm(0xffa100),s*.19,.02,-.02))
      }
      fuse(g,wings);
      for(const wing of wings)wing.name="wing";
      for(const part of g.children){part.castShadow=true;part.userData.own=false;}
      duckTemplate=g.clone();
      g.userData.wings=wings;break;
    }
    case "chicken": {
      add(new THREE.SphereGeometry(0.22, 12, 10).scale(0.85, 0.9, 1.15), pm(0xf6f2e8));
      add(new THREE.SphereGeometry(0.11, 10, 8), pm(0xf6f2e8), 0, 0.16, 0.2);
      add(new THREE.ConeGeometry(0.035, 0.09, 6).rotateX(Math.PI / 2), pm(0xf2a020), 0, 0.15, 0.33);
      add(new THREE.BoxGeometry(0.03, 0.07, 0.09), pm(0xd8262b), 0, 0.28, 0.2);
      const w1 = add(new THREE.BoxGeometry(0.22, 0.03, 0.16), pm(0xeae4d6), 0.2, 0.04, 0), w2 = add(new THREE.BoxGeometry(0.22, 0.03, 0.16), pm(0xeae4d6), -0.2, 0.04, 0);
      w1.geometry.translate(0.1, 0, 0); w2.geometry.translate(-0.1, 0, 0); w1.position.x = 0.15; w2.position.x = -0.15;
      g.userData.wings = [w1, w2];
      break;
    }
    case "flare": add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); add(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); break;
    case "snowball": add(new THREE.SphereGeometry(0.13, 10, 8), pm(0xf4f8ff, { roughness: 0.9 })); break;
    case "pebble": add(new THREE.IcosahedronGeometry(0.05, 0), pm(0x8a847a)); break;
    case "molotov": add(new THREE.CylinderGeometry(0.035, 0.04, 0.18, 8), pm(0x6a8a3a, { transparent: true, opacity: 0.8 })); add(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffa030 }), 0, 0.12, 0); break;
    case "smoke": add(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), pm(0x8a9096, { metalness: 0.5 })); add(new THREE.CylinderGeometry(0.047, 0.047, 0.03, 10), pm(0x2a7a3a), 0, 0.05, 0); break;
    case "shock": add(new THREE.SphereGeometry(0.07, 12, 10), pm(0x2a6cff, { emissive: 0x2a6cff, emissiveIntensity: 0.8 })); add(new THREE.TorusGeometry(0.075, 0.01, 6, 16), pm(0xdddddd, { metalness: 0.8 })); break;
    case "sausage": add(new THREE.CapsuleGeometry(0.07, 0.3, 4, 10).rotateX(Math.PI / 2), pm(0xa8452c, { roughness: 0.45 })); break;
    case "arrow": add(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 6).rotateX(Math.PI / 2), pm(0x6b4426)); add(new THREE.ConeGeometry(0.02, 0.07, 6).rotateX(Math.PI / 2), pm(0x9aa3ab, { metalness: 0.8 }), 0, 0, 0.28); break;
    case "pillow": add(new THREE.SphereGeometry(0.5, 16, 10).scale(1, 0.35, 0.72), pm(0xdfe8f5, { roughness: 0.95 })); break;
    case "meat": { add(new THREE.SphereGeometry(0.13, 10, 8).scale(1.3, 0.7, 1), pm(0x9a2a2a, { roughness: 0.5 })); add(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6).rotateZ(Math.PI / 2), pm(0xe8e0c8)); break; }
    case "c4": { add(new THREE.BoxGeometry(0.2, 0.07, 0.13), pm(0xc8b890, { roughness: 0.8 })); add(new THREE.BoxGeometry(0.21, 0.02, 0.03), pm(0x2a2a2a), 0, 0.04, 0); const led = add(new THREE.SphereGeometry(0.018, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0.06, 0.05, 0.03); g.userData.led = led; break; }
    case "zarrow": case "rarrow": { add(new THREE.CylinderGeometry(0.009, 0.009, 0.62, 5).rotateX(Math.PI / 2), pm(kind === "zarrow" ? 0xd8d0b8 : 0x4a3a2a)); add(new THREE.ConeGeometry(0.022, 0.08, 5).rotateX(Math.PI / 2), pm(0x3a4a2a), 0, 0, 0.34); for (let i = 0; i < 3; i++) { const f = add(new THREE.BoxGeometry(0.004, 0.05, 0.1), pm(0x2a3a1a), 0, 0, -0.27); f.rotation.z = i * 2.09; } break; }
    case "boomerang": { const a = add(new THREE.BoxGeometry(0.06, 0.016, 0.34), pm(0x8a5a2a)); a.position.x = -0.08; a.rotation.y = -0.65; const b = add(new THREE.BoxGeometry(0.06, 0.016, 0.34), pm(0x8a5a2a)); b.position.x = 0.08; b.rotation.y = 0.65; add(new THREE.BoxGeometry(0.06, 0.018, 0.04), pm(0xc8282c), 0, 0, -0.08); break; }
    case "harpoon": { add(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 6).rotateX(Math.PI / 2), pm(0x9aa3ab, { metalness: 0.8 })); add(new THREE.ConeGeometry(0.03, 0.12, 6).rotateX(Math.PI / 2), pm(0x7a8088, { metalness: 0.9 }), 0, 0, 0.4); for (const s of [-1, 1]) { const f = add(new THREE.BoxGeometry(0.006, 0.05, 0.06), pm(0x7a8088), s * 0.02, 0, 0.3); f.rotation.y = s * 0.5; } break; }
    case "sticky": { add(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshStandardMaterial({ color: 0x5aff6a, roughness: 0.25, emissive: 0x1a8a2a, emissiveIntensity: 0.9 })); add(new THREE.TorusGeometry(0.076, 0.012, 6, 16).rotateX(Math.PI / 2), pm(0x6b7078, { metalness: 0.85 })); g.userData.led = add(new THREE.SphereGeometry(0.02, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff2a2a }), 0, 0.08, 0); break; }
    case "healnade": { add(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12), pm(0xf2f2ee)); add(new THREE.CylinderGeometry(0.047, 0.047, 0.045, 12), pm(0x3ad87a)); g.userData.led = add(new THREE.SphereGeometry(0.018, 6, 5), new THREE.MeshBasicMaterial({ color: 0x5aff8a }), 0, 0.1, 0); break; }
    case "acid": { // boule d'acide d'un cracheur : glaire verte lumineuse
      add(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshBasicMaterial({ color: 0x9aff3a }));
      add(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x6aff2a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      break;
    }
    case "zrocket": { // le Zombifier tire un crâne hurlant
      add(new THREE.SphereGeometry(0.13, 10, 8).scale(1, 1, 1.15), pm(0xd8cfb4, { roughness: 0.6 }));
      add(new THREE.BoxGeometry(0.15, 0.06, 0.1), pm(0xd8cfb4), 0, -0.1, 0.05);
      for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: 0x7aff3a }), sx * 0.05, 0.02, 0.11);
      add(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x5aff2a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
      for (let i = 0; i < 3; i++) { const h = add(new THREE.ConeGeometry(0.03, 0.16, 5).rotateX(-Math.PI / 2), pm(0x2a2418), (i - 1) * 0.07, 0.1, -0.05); h.rotation.z = (i - 1) * 0.4; }
      break;
    }
    default: { // couteau / poêle lancés : le vrai modèle
      const it = makeItem(kind.replace("thrown_", "")); it.visible = true;
      if(kind==="thrown_crt")it.position.set(0,-.03,-.21);
      g.add(it);
    }
  }
  g.traverse(o => { o.castShadow = kind !== "pillow"; });
  return g;
}

const SHARED_MAT = {};
const LASER_MAT = () => SHARED_MAT.laser ||= new THREE.LineBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.55, depthWrite: false });
const ROPE_MAT = () => SHARED_MAT.rope ||= new THREE.LineBasicMaterial({ color: 0xc8b48a });
const LASER_DOT = () => SHARED_MAT.dot ||= (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,90,80,1)"); gr.addColorStop(0.35, "rgba(255,30,20,0.8)"); gr.addColorStop(1, "rgba(255,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); return new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true }); })();
/** Rayon contre le corps d'un joueur (cylindre + tête), comme sur le serveur. Retourne la distance ou null. */
function rayVsBody(o, d, root, state) {
  const p = root.position;
  return aim.rayBody(o, d, aim.hitboxes({ x: p.x, y: p.y, z: p.z, ry: root.rotation.y, anim: state.anim, down: state.down, lean: state.lean }));
}
