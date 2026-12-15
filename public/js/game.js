// Partie Playground : joueur local (déplacements, sprint, endurance, accroupi, escalade, visée),
// joueurs distants synchronisés, coups, bidons explosifs, ragdoll, effets caméra et HUD.
import * as THREE from "three";
import { Character, EMOTES } from "./character.js";
import { buildPlayground, makeBandagePickup } from "./world.js";
import { Effects } from "./effects.js";
import { settings, keyLabel } from "./settings.js";
import { audio } from "./audio.js";

const RADIUS = 0.35, HEIGHT = 1.8, CROUCH_HEIGHT = 1.25, STEP = 0.4, GRAVITY = 22, JUMP_V = 7.2;
const SPEED = { jog: 5.2, sprint: 8.2, aim: 3.0, crouch: 2.3 };
const VAULT_MAX = 1.3, CLIMB_MAX = 2.75, CLIMB_SPEED = 4.4, MANTLE_TIME = 0.3, LEDGE_REACH = 0.6;
const STAMINA = { max: 100, sprint: 17, climb: 14, vault: 5, regen: 24, delay: 0.8, recover: 25 };
const PISTOL = { mag: 12, cooldown: 180, reload: 1.3, range: 120 };
const HEAL_TIME = 2.0, SLIDE = { speed: 11, decay: 1.7, min: 3.2, max: 1.1, cooldown: 0.7 };
const SLOTS = ["fists", "pistol", "bandage"];
const SEND_INTERVAL = 0.05, HIP = 0.95;
const WEAPON_ICON = { fists: "✊", explosion: "💥", pistol: "🔫", headshot: "🎯" };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let world = null; // la map est construite une seule fois

export class PlaygroundGame {
  constructor({ renderer, camera, room, mySessionId }) {
    this.renderer = renderer; this.camera = camera; this.room = room; this.sid = mySessionId;
    world ??= buildPlayground(renderer);
    this.world = world; this.scene = world.scene;
    for (const id of world.props.keys()) world.setProp(id, true);
    this.fx = new Effects(this.scene, world.flashLight);
    this.keysEnabled = false; this.lookEnabled = false;
    this.keys = new Set(); this.mouse = { dx: 0, dy: 0 };
    this.remotes = new Map(); this.ragdolls = new Map();

    // Joueur local
    this.me = new Character();
    this.scene.add(this.me.root);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.15; this.facing = 0;
    this.onGround = true; this.groundMat = "asphalt"; this.crouching = false;
    this.stamina = STAMINA.max; this.staminaIdle = 0; this.exhausted = false;
    this.climb = null; this.mantle = null; this.ledge = null; this.stun = 0;
    this.hp = 100; this.shownHp = 100; this.dead = false; this.aiming = false;
    this.punchCd = 0; this.punchReady = 0; this.sendT = 0; this.stepDist = 0; this.climbSnd = 0; this.airTime = 0; this.heartT = 0;
    this.camPivot = new THREE.Vector3(); this.camDist = 3.2; this.fov = settings.fov;
    this.trauma = 0; this.kick = { pitch: 0, roll: 0 }; this.dip = 0; this.bobPhase = 0; this.shakeT = 0;
    this.wheel = { open: false, x: 0, y: 0, sel: -1 };
    this.ray = new THREE.Raycaster();
    this.anim = "idle";
    // Inventaire : poings, pistolet (munitions infinies, chargeur de 12), bandages
    this.slot = "fists"; this.mag = PISTOL.mag; this.reloadT = 0; this.nextShot = 0; this.faceT = 0;
    this.heal = null; this.slide = null; this.slideCd = 0; this.pickups = new Map(); this.bandages = 2;
    this.v1 = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.v3 = new THREE.Vector3();

    const $ = id => document.getElementById(id);
    this.dom = {
      hp: $("hpBar"), hpLag: $("hpLag"), hpText: $("hpText"), hpRow: $("hpRow"), st: $("stBar"), stWrap: document.querySelector(".stat-bar.st"),
      players: $("hudPlayers"), cross: $("crosshair"), hit: $("hitmarker"), feed: $("killfeed"), tags: $("nametags"),
      death: $("deathScreen"), deathText: $("deathText"), wheel: $("emoteWheel"), wheelCenter: $("wheelCenter"),
      hints: $("hints"), vignette: $("vignette"), prompt: $("climbPrompt"), dmg: $("dmgPop"), canvas: renderer.domElement,
      hotbar: $("hotbar"), ammo: $("ammo"), healBar: $("healBar"), healFill: $("healFill"),
    };
    this.renderHotbar();
    this.buildWheel(); this.renderHints(); this.updateHpUi(true);
    this.bindInput();
    this.bindRoom();
  }

  // ---------------- Réseau ----------------
  bindRoom() {
    const room = this.room, players = room.state.players;
    room.onMessage("spawn", p => this.teleport(p));
    room.onMessage("props", m => m.destroyed.forEach(id => this.world.setProp(id, false)));
    room.onMessage("respawn", m => {
      if (m.sid === this.sid) {
        this.teleport(m); this.dead = false; this.hp = 100; this.stopRagdoll(this.me);
        this.dom.death.classList.add("hidden"); audio.play("spawn"); this.updateHpUi(true);
      } else {
        const r = this.remotes.get(m.sid); if (!r) return;
        this.stopRagdoll(r.char); r.target.set(m.x, m.y, m.z); r.char.root.position.copy(r.target);
      }
    });
    room.onMessage("correct", p => this.teleport(p));
    room.onMessage("hit", m => this.onHit(m));
    room.onMessage("kill", m => this.onKill(m));
    room.onMessage("explode", m => this.onExplode(m));
    room.onMessage("shot", m => this.onShot(m));
    room.onMessage("healed", m => {
      if (m.sid === this.sid) audio.play("healed");
      else { const r = this.remotes.get(m.sid); if (r) audio.play("healed", this.spatial(r.char.root.position)); }
    });
    room.onMessage("pickup", m => {
      const at = this.v1.set(m.x, 0.5, m.z);
      if (m.sid === this.sid) audio.play("pickup"); else audio.play("pickup", this.spatial(at));
    });
    room.state.pickups.onAdd((pk, id) => {
      const mesh = makeBandagePickup(); mesh.position.set(pk.x, 0.45, pk.z); mesh.userData.phase = Math.random() * 6;
      this.scene.add(mesh); this.pickups.set(id, mesh);
    });
    room.state.pickups.onRemove((_pk, id) => { const m = this.pickups.get(id); if (m) { this.fx.dust(m.position, 3, 0xffffff, 0.4); m.removeFromParent(); this.pickups.delete(id); } });
    room.onMessage("restore", m => m.ids.forEach(id => {
      this.world.setProp(id, true);
      const c = this.world.props.get(id)?.collider; if (c) this.fx.dust(this.center(c), 4, 0xbbbbbb);
    }));

    players.onAdd((p, sid) => {
      if (sid === this.sid) {
        p.onChange(() => {
          if (p.hp !== this.hp) { this.hp = p.hp; this.updateHpUi(); }
          if (p.bandages !== this.bandages) { this.bandages = p.bandages; this.renderHotbar(); }
          this.updatePlayerCount();
        });
        return;
      }
      const r = { state: p, char: new Character(p.skin), target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, emoteSeq: p.emoteSeq, punchSeq: p.punchSeq,
        stepDist: 0, last: new THREE.Vector3(p.x, p.y, p.z), prevAnim: p.anim };
      r.char.root.position.copy(r.target); this.scene.add(r.char.root);
      r.tag = document.createElement("div"); r.tag.className = "nametag";
      r.tag.innerHTML = `<div class="nt-name"></div><div class="nt-hp"><div></div></div>`; r.tag.querySelector(".nt-name").textContent = p.name;
      this.dom.tags.appendChild(r.tag);
      p.onChange(() => {
        r.target.set(p.x, p.y, p.z); r.ry = p.ry;
        if (p.emoteSeq !== r.emoteSeq) { r.emoteSeq = p.emoteSeq; if (p.emote) r.char.playEmote(p.emote); }
        if (p.punchSeq !== r.punchSeq) { r.punchSeq = p.punchSeq; r.char.punch(); audio.play("swing", this.spatial(r.char.root.position)); }
        if (p.anim !== "emote") {
          if ((r.prevAnim === "fall" || r.prevAnim === "jump") && !["fall", "jump", "climb"].includes(p.anim)) {
            r.char.land(0.5); audio.play("land", { ...this.spatial(r.char.root.position), mat: this.groundAt(r.target).mat, k: 0.5 });
          }
          r.char.setState(p.anim);
        }
        r.prevAnim = p.anim;
        r.char.setAimPitch(p.anim === "aim" ? p.pitch : p.pitch * 0.4);
        r.char.setAiming(p.anim === "aim" && p.weapon === "pistol");
        if (r.char.weapon !== p.weapon) r.char.setWeapon(p.weapon);
        r.char.setLean(p.anim === "sprint" ? 0.14 : 0, 0);
        r.tag.querySelector(".nt-hp > div").style.width = p.hp + "%";
      });
      this.remotes.set(sid, r); this.updatePlayerCount();
    });
    players.onRemove((_p, sid) => {
      const r = this.remotes.get(sid); if (!r) return;
      this.ragdolls.delete(r.char); r.char.dispose(); r.tag.remove(); this.remotes.delete(sid); this.updatePlayerCount();
    });
  }

  onHit(m) {
    const imp = m.impulse ? new THREE.Vector3(m.impulse.x, m.impulse.y, m.impulse.z) : null;
    if (m.target === this.sid) {
      audio.play("hurt"); this.flashDamage(m.amount); this.me.flash(); this.cancelHeal();
      this.addTrauma(m.weapon === "explosion" ? 0.8 : 0.45);
      this.kick.pitch += 0.06 + m.amount * 0.002; this.kick.roll += (Math.random() - 0.5) * 0.12;
      if (imp && !this.dead) { // propulsion selon ce qu'on subit
        this.vel.add(imp); if (imp.y > 0) { this.onGround = false; this.airTime = 0.2; }
        this.stun = m.weapon === "explosion" ? 0.6 : 0.25; this.climb = null; this.mantle = null; this.me.cancelEmote();
        const side = Math.sign(imp.x * Math.cos(this.facing) - imp.z * Math.sin(this.facing)) || 1;
        this.me.flinch(side);
      }
    } else {
      const r = this.remotes.get(m.target);
      const head = m.weapon === "headshot";
      if (m.attacker === this.sid) {
        audio.play(m.weapon === "pistol" || head ? "flesh" : "hit"); audio.play(head ? "headshot" : "hitmarker");
        const hm = this.dom.hit; hm.className = ""; void hm.offsetWidth; hm.className = head ? "show head" : "show"; this.addTrauma(0.1);
        if (r) this.damageNumber(r.char.root.position, m.amount, head);
      } else if (r) audio.play(m.weapon === "pistol" || head ? "flesh" : "hit", this.spatial(r.char.root.position));
      r?.char.flinch(Math.random() < 0.5 ? -1 : 1); r?.char.flash();
    }
  }

  onKill(m) {
    const el = document.createElement("div"); el.className = "kf";
    const icon = WEAPON_ICON[m.weapon] || "☠";
    if (m.self) { el.innerHTML = `<span></span><i>${icon}</i><span class="muted">s'est fait exploser</span>`; el.querySelector("span").textContent = m.victim; }
    else { el.innerHTML = `<b></b><i>${icon}</i><span></span>`; el.querySelector("b").textContent = m.killer; el.querySelector("span").textContent = m.victim; }
    this.dom.feed.prepend(el); setTimeout(() => el.remove(), 5000);

    // Propulsion : ce que la victime a subi + une petite propulsion de base
    const imp = new THREE.Vector3(m.impulse?.x || 0, m.impulse?.y || 0, m.impulse?.z || 0);
    if (Math.hypot(imp.x, imp.z) < 2) { const a = Math.random() * Math.PI * 2; imp.x += Math.cos(a) * 2; imp.z += Math.sin(a) * 2; }
    imp.y = Math.max(imp.y, 3.2);
    const me = this.room.state.players.get(this.sid);
    if (m.victimSid === this.sid) {
      this.dead = true; this.climb = this.mantle = null; this.crouching = false; this.closeWheel(false);
      audio.play("death");
      this.dom.deathText.textContent = m.self ? "Tu t'es fait exploser — réapparition dans 3 s" : `Éliminé par ${m.killer} — réapparition dans 3 s`;
      this.dom.death.classList.remove("hidden");
      this.startRagdoll(this.me, imp.add(this.vel.clone().multiplyScalar(0.5)));
      this.vel.set(0, 0, 0);
    } else {
      if (me && m.killer === me.name && !m.self) audio.play("kill");
      const r = this.remotes.get(m.victimSid);
      if (r) this.startRagdoll(r.char, imp);
    }
  }

  onExplode(m) {
    const at = new THREE.Vector3(m.x, m.y - 0.5, m.z);
    this.fx.explosion(at);
    const d = at.distanceTo(this.camera.position);
    const s = this.spatial(at); s.vol = Math.max(0.35, 1 - d / 60);
    audio.play("explosion", s); setTimeout(() => audio.play("debris", { ...s, vol: s.vol * 0.6 }), 350);
    this.addTrauma(clamp(1.1 - d / 22, 0, 1));
    const barrel = this.world.props.get(m.id);
    if (barrel) { this.world.setProp(m.id, false); this.fx.debris(this.center(barrel.collider), new THREE.Vector3(0.6, 0.9, 0.6), barrel.mat, at, 12); }
    for (const id of m.destroyed) {
      const p = this.world.props.get(id); if (!p) continue;
      const c = this.center(p.collider), size = p.collider.max.clone().sub(p.collider.min);
      this.world.setProp(id, false); this.fx.debris(c, size, p.mat, at, 9);
      audio.play("propBreak", this.spatial(c));
    }
    // les corps au sol proches sont soufflés aussi
    for (const rag of this.ragdolls.values()) {
      const dv = rag.c.clone().sub(at), dist = dv.length();
      if (dist < 7) { dv.y = Math.abs(dv.y) + 0.8; rag.v.addScaledVector(dv.normalize(), 14 * (1 - dist / 7)); rag.w.addScalar(6); }
    }
  }

  /** Chiffre de dégâts qui flotte au-dessus de la cible (jaune si tir à la tête). */
  damageNumber(at, amount, head) {
    const p = this.v2.copy(at); p.y += 2.1; p.project(this.camera);
    if (p.z > 1) return;
    const el = document.createElement("div"); el.className = "dmgnum" + (head ? " head" : "") + (amount >= 40 ? " big" : "");
    el.textContent = amount; el.style.left = `${(p.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 30}px`; el.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
    this.dom.tags.appendChild(el); setTimeout(() => el.remove(), 900);
  }

  /** Tir reçu du serveur : traînée, son et impact (pour tout le monde, y compris le tireur). */
  onShot(m) {
    const o = new THREE.Vector3(m.o.x, m.o.y, m.o.z), e = new THREE.Vector3(m.e.x, m.e.y, m.e.z);
    if (m.sid !== this.sid) {
      const r = this.remotes.get(m.sid);
      if (r) { r.char.recoil(); this.fx.shot(r.char.pistol.visible ? r.char.muzzleWorld(this.v3) : o, e); }
      const d = o.distanceTo(this.camera.position), s = this.spatial(o); s.vol = Math.max(0.2, 1 - d / 80);
      audio.play("gunshot", { ...s, far: d > 30 });
    }
    if (m.hit === "world" || m.hit === "barrel") { this.fx.impact(e, m.mat); audio.play("impact", { ...this.spatial(e), mat: m.mat }); }
    else if (m.hit === "player") this.fx.blood(e);
  }

  updatePlayerCount() {
    const n = this.room.state.players.size;
    this.dom.players.textContent = `${n} joueur${n > 1 ? "s" : ""}`;
  }

  teleport(p) { this.pos.set(p.x, p.y, p.z); this.vel.set(0, 0, 0); this.mantle = null; this.climb = null; this.camPivot.set(p.x, p.y + 1.55, p.z); }

  spatial(at) {
    const d = at.distanceTo(this.camera.position);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const dir = at.clone().sub(this.camera.position).normalize();
    return { vol: Math.max(0, 1 - d / 35) ** 1.5, pan: dir.dot(right) * 0.8 };
  }
  center(c) { return c.min.clone().add(c.max).multiplyScalar(0.5); }

  // ---------------- Entrées ----------------
  bindInput() {
    const mcode = e => "Mouse" + e.button;
    this.handlers = {
      keydown: e => {
        if (e.repeat || !this.keysEnabled) return;
        this.press(e.code);
        if (["Space", "Tab", "ControlLeft", "ControlRight", "AltLeft"].includes(e.code)) e.preventDefault();
      },
      keyup: e => this.release(e.code),
      mousedown: e => { if (this.lookEnabled) this.press(mcode(e)); },
      mouseup: e => this.release(mcode(e)),
      mousemove: e => { if (!this.lookEnabled) return; this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; },
      contextmenu: e => e.preventDefault(),
      wheel: e => { if (!this.lookEnabled || this.wheel.open || this.dead) return; const i = SLOTS.indexOf(this.slot); this.selectSlot(SLOTS[(i + (e.deltaY > 0 ? 1 : -1) + SLOTS.length) % SLOTS.length]); },
      blur: () => { this.keys.clear(); this.closeWheel(false); },
    };
    for (const [ev, fn] of Object.entries(this.handlers)) window.addEventListener(ev, fn);
  }
  bound(action, c) { return settings.binds[action] === c; }
  isDown(action) { return this.keysEnabled && this.keys.has(settings.binds[action]); }
  press(c) {
    this.keys.add(c);
    if (this.dead) return;
    if (this.bound("emote", c)) this.openWheel();
    if (this.bound("attack", c) && !this.wheel.open) this.useSlot();
    if (this.bound("slot1", c)) this.selectSlot("fists");
    if (this.bound("slot2", c)) this.selectSlot("pistol");
    if (this.bound("slot3", c)) this.selectSlot("bandage");
    if (this.bound("reload", c)) this.startReload();
    if (this.bound("heal", c)) this.startHeal();
    if (this.bound("crouch", c)) { if (this.anim === "sprint" && this.onGround && this.slideCd <= 0) this.startSlide(); else audio.play("crouch", { vol: 0.7 }); }
    if (this.bound("jump", c) && !this.mantle && !this.climb && !this.wheel.open) {
      // au sol : on saute toujours. En l'air, contre un rebord : 2e appui = escalade
      if (this.onGround) { this.slide = null; this.crouching = false; this.jump(); }
      else if (this.ledge) this.startClimb(this.ledge);
    }
  }
  release(c) {
    this.keys.delete(c);
    if (this.bound("emote", c)) this.closeWheel(true);
  }
  /** keys : clavier actif (fenêtre au premier plan, pas de menu) ; look : souris capturée. */
  setInput(keys, look) {
    this.keysEnabled = keys; this.lookEnabled = look;
    if (!keys) { this.keys.clear(); this.closeWheel(false); }
  }

  // ---------------- Roue d'emotes ----------------
  buildWheel() {
    const wheel = this.dom.wheel.querySelector(".wheel");
    wheel.querySelectorAll(".wheel-slot").forEach(e => e.remove());
    EMOTES.forEach((em, i) => {
      const a = (i / EMOTES.length) * Math.PI * 2 - Math.PI / 2, el = document.createElement("div");
      el.className = "wheel-slot"; el.style.left = `${50 + Math.cos(a) * 34}%`; el.style.top = `${50 + Math.sin(a) * 34}%`;
      el.innerHTML = `<div class="ico">${em.icon}</div><div class="lbl">${em.label}</div>`;
      wheel.appendChild(el);
    });
    this.wheelSlots = [...wheel.querySelectorAll(".wheel-slot")];
  }
  openWheel() { if (this.wheel.open) return; this.wheel = { open: true, x: 0, y: 0, sel: -1 }; this.dom.wheel.classList.remove("hidden"); audio.play("open", { vol: 0.5 }); this.paintWheel(); }
  closeWheel(play) {
    if (!this.wheel.open) return;
    const sel = this.wheel.sel; this.wheel.open = false; this.dom.wheel.classList.add("hidden");
    if (play && sel >= 0 && !this.dead) this.startEmote(EMOTES[sel].id);
  }
  updateWheel() {
    const w = this.wheel; w.x += this.mouse.dx; w.y += this.mouse.dy;
    const len = Math.hypot(w.x, w.y); if (len > 120) { w.x *= 120 / len; w.y *= 120 / len; }
    let sel = -1;
    if (len > 30) { let a = Math.atan2(w.y, w.x) + Math.PI / 2; a = (a + Math.PI * 2) % (Math.PI * 2); sel = Math.round(a / (Math.PI * 2 / EMOTES.length)) % EMOTES.length; }
    if (sel !== w.sel) { w.sel = sel; if (sel >= 0) audio.play("wheel"); this.paintWheel(); }
  }
  paintWheel() {
    this.wheelSlots.forEach((el, i) => el.classList.toggle("sel", i === this.wheel.sel));
    this.dom.wheelCenter.textContent = this.wheel.sel >= 0 ? EMOTES[this.wheel.sel].label.toUpperCase() : "EMOTES";
  }
  startEmote(id) {
    if (!this.onGround || this.climb || this.mantle) return;
    this.crouching = false;
    this.me.playEmote(id); this.anim = "emote"; this.sendState(true); this.room.send("emote", id); audio.play("emote");
  }

  // ---------------- Actions ----------------
  jump() { this.vel.y = JUMP_V; this.onGround = false; audio.play("jump", { mat: this.groundMat }); this.me.setState("jump"); this.dip -= 0.04; }
  tryPunch() {
    if (performance.now() < this.punchReady || this.climb || this.mantle) return;
    this.punchCd = 0.45; this.punchReady = performance.now() + 420;
    this.facing = this.yaw; this.me.root.rotation.y = this.yaw;
    this.me.cancelEmote(); this.me.punch(); audio.play("swing");
    // ce qu'on frappe devant soi (mur, conteneur, caisse, bidon) : son selon la matière
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), px = this.pos.x + fx * 0.75, pz = this.pos.z + fz * 0.75, py = this.pos.y + 1.2;
    const box = this.colliders().find(b => !b.disabled && px > b.min.x - 0.3 && px < b.max.x + 0.3 && pz > b.min.z - 0.3 && pz < b.max.z + 0.3 && py > b.min.y && py < b.max.y + 0.3);
    if (box) {
      const isBarrel = [...this.world.props.values()].some(p => p.type === "barrel" && p.collider === box);
      setTimeout(() => { audio.play("punchSurface", { mat: isBarrel ? "barrel" : box.mat }); this.fx.dust(this.v3.set(px, py, pz), 2, box.mat === "wood" ? 0x8a6a43 : 0xa09a90, 0.3); this.addTrauma(0.15); }, 110);
    }
    this.kick.pitch -= 0.015; this.kick.roll += 0.01 * this.me.punchSide;
    this.sendState(true); this.room.send("punch");
  }

  // ---------------- Inventaire ----------------
  selectSlot(slot) {
    if (slot === this.slot || this.dead) return;
    this.slot = slot; this.reloadT = 0; this.cancelHeal();
    this.me.setWeapon(slot); this.room.send("weapon", slot); audio.play("equip");
    this.renderHotbar();
  }
  useSlot() {
    if (this.slot === "pistol") this.fire();
    else if (this.slot === "bandage") this.startHeal();
    else this.tryPunch();
  }
  renderHotbar() {
    const b = settings.binds;
    const slots = [["fists", "✊", "Poings", ""], ["pistol", "🔫", "Pistolet", `${this.mag}/∞`], ["bandage", "🩹", "Bandage", `×${this.bandages}`]];
    this.dom.hotbar.innerHTML = slots.map(([id, ico, name, extra], i) =>
      `<div class="hb-slot ${this.slot === id ? "on" : ""} ${id === "bandage" && !this.bandages ? "empty" : ""}"><kbd>${keyLabel(b["slot" + (i + 1)])}</kbd><div class="hb-ico">${ico}</div><div class="hb-name">${name}</div><div class="hb-extra">${extra}</div></div>`).join("");
    this.dom.ammo.classList.toggle("hidden", this.slot !== "pistol");
    this.dom.ammo.innerHTML = this.reloadT > 0 ? `<span class="muted">Rechargement…</span>` : `<b>${this.mag}</b><span class="muted"> / ∞</span>`;
  }

  // ---------------- Pistolet ----------------
  startReload() {
    if (this.slot !== "pistol" || this.reloadT > 0 || this.mag >= PISTOL.mag) return;
    this.reloadT = PISTOL.reload; this.reloadEnd = performance.now() + PISTOL.reload * 1000; audio.play("reload"); this.renderHotbar();
  }
  fire() {
    const now = performance.now();
    if (this.reloadT > 0 || now < this.nextShot || this.climb || this.mantle || this.heal) return;
    if (this.mag <= 0) { audio.play("dryfire"); this.startReload(); return; }
    this.mag--; this.nextShot = now + PISTOL.cooldown; this.faceT = 0.6;
    this.facing = this.yaw; this.me.root.rotation.y = this.yaw; this.me.cancelEmote();
    // Visée : rayon depuis la caméra (centre de l'écran), avec dispersion si on ne vise pas
    const cam = this.camera, dir = cam.getWorldDirection(this.v1);
    const moving = Math.hypot(this.vel.x, this.vel.z) > 1;
    const spread = this.aiming ? 0.004 : 0.03 + (moving ? 0.02 : 0) + (this.onGround ? 0 : 0.04);
    dir.x += (Math.random() - 0.5) * 2 * spread; dir.y += (Math.random() - 0.5) * 2 * spread; dir.z += (Math.random() - 0.5) * 2 * spread; dir.normalize();
    const start = this.v2.copy(cam.position).addScaledVector(dir, this.camDist);
    let dist = PISTOL.range;
    this.ray.set(start, dir); this.ray.far = PISTOL.range;
    const hit = this.ray.intersectObjects(this.world.solids, false)[0]; if (hit) dist = hit.distance;
    for (const r of this.remotes.values()) { // corps des autres joueurs (cylindre + tête)
      if (r.state.dead) continue;
      const t = rayVsBody(start, dir, r.char.root.position, r.state.anim);
      if (t != null && t < dist) dist = t;
    }
    if (dir.y < 0) { const tg = -start.y / dir.y; if (tg > 0 && tg < dist) dist = tg; }
    const target = start.clone().addScaledVector(dir, dist);
    this.me.setWeapon("pistol"); this.me.root.updateMatrixWorld(true);
    const muzzle = this.me.muzzleWorld(new THREE.Vector3());
    if (muzzle.distanceTo(this.pos) > 2.2) muzzle.set(this.pos.x, this.pos.y + 1.35, this.pos.z);
    const d = target.clone().sub(muzzle).normalize();
    this.room.send("shoot", { o: { x: +muzzle.x.toFixed(3), y: +muzzle.y.toFixed(3), z: +muzzle.z.toFixed(3) }, d: { x: +d.x.toFixed(4), y: +d.y.toFixed(4), z: +d.z.toFixed(4) } });
    this.fx.shot(muzzle, target); audio.play("gunshot");
    this.me.recoil(); this.kick.pitch += this.aiming ? 0.025 : 0.04; this.kick.roll += (Math.random() - 0.5) * 0.02; this.addTrauma(0.12);
    this.dom.cross.classList.remove("fire"); void this.dom.cross.offsetWidth; this.dom.cross.classList.add("fire");
    if (this.mag === 0) setTimeout(() => this.startReload(), 250);
    this.renderHotbar();
  }

  // ---------------- Bandage : 2 s immobile ----------------
  startHeal() {
    if (this.heal || this.dead || !this.onGround || this.climb || this.mantle || this.slide) return;
    if (!this.bandages) { audio.play("error"); return; }
    if (this.hp >= 100) { audio.play("back"); return; }
    if (Math.hypot(this.vel.x, this.vel.z) > 0.6) return;
    this.heal = { t: 0, start: performance.now() }; this.room.send("heal:start"); audio.play("bandage");
    this.me.cancelEmote(); this.dom.healBar.classList.remove("hidden"); this.dom.healFill.style.width = "0%";
  }
  cancelHeal() {
    if (!this.heal) return;
    this.heal = null; this.room.send("heal:cancel"); this.dom.healBar.classList.add("hidden");
  }

  // ---------------- Glissade ----------------
  startSlide() {
    const dir = new THREE.Vector3(this.vel.x, 0, this.vel.z); if (dir.lengthSq() < 1) return; dir.normalize();
    this.slide = { t: 0, dir }; this.slideCd = SLIDE.cooldown; this.crouching = true; this.cancelHeal();
    this.vel.x = dir.x * SLIDE.speed; this.vel.z = dir.z * SLIDE.speed;
    audio.play("slide", { mat: this.groundMat }); this.addTrauma(0.15); this.dip -= 0.05;
  }

  // ---------------- Escalade ----------------
  colliders() { return this.world.colliders; }
  columnTop(b, x, z) { // sommet de la pile d'objets (ex. conteneurs empilés)
    let top = b.max.y, changed = true;
    while (changed) {
      changed = false;
      for (const o of this.colliders()) {
        if (o.disabled || o.min.y > top + 0.05 || o.max.y <= top + 0.01) continue;
        if (x < o.min.x || x > o.max.x || z < o.min.z || z > o.max.z) continue;
        top = o.max.y; changed = true;
      }
    }
    return top;
  }
  supportAt(x, z, top) {
    return this.colliders().some(o => !o.disabled && Math.abs(o.max.y - top) < 0.06 && x > o.min.x + 0.05 && x < o.max.x - 0.05 && z > o.min.z + 0.05 && z < o.max.z - 0.05);
  }
  blockedAt(x, y, z, h = HEIGHT) {
    const r = RADIUS * 0.9;
    return this.colliders().some(o => {
      if (o.disabled || o.min.y >= y + h || o.max.y <= y + 0.05) return false;
      const cx = clamp(x, o.min.x, o.max.x), cz = clamp(z, o.min.z, o.max.z);
      return (x - cx) ** 2 + (z - cz) ** 2 < r * r;
    });
  }
  groundAt(p, maxY = p.y + STEP + 0.01) {
    let y = 0, mat = "asphalt";
    for (const o of this.colliders()) {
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
    if (best) { best.cost = best.h <= VAULT_MAX ? STAMINA.vault : STAMINA.climb; best.ok = true; }
    return best;
  }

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
    this.mantle = { from: this.pos.clone(), to: to.clone(), t: 0, vault, peak, dur: vault ? 0.42 : MANTLE_TIME };
    this.climb = null; this.vel.set(0, 0, 0);
    audio.play("mantle", { mat: this.groundAt(to, to.y + 0.05).mat });
  }

  flashDamage(amount) {
    const v = this.dom.vignette; v.style.transition = "none"; v.style.opacity = String(Math.min(1, 0.5 + amount / 40));
    requestAnimationFrame(() => { v.style.transition = "opacity .7s"; v.style.opacity = "0"; });
    const pop = this.dom.dmg; pop.textContent = `-${amount}`; pop.classList.remove("show"); void pop.offsetWidth; pop.classList.add("show");
  }
  updateHpUi(reset) {
    const d = this.dom, hp = this.hp;
    d.hp.style.width = hp + "%"; d.hpText.textContent = hp;
    if (reset || hp >= this.shownHp) { d.hpLag.style.transition = "none"; d.hpLag.style.width = hp + "%"; }
    else {
      d.hpRow.classList.remove("hurt"); void d.hpRow.offsetWidth; d.hpRow.classList.add("hurt");
      clearTimeout(this.lagTimer);
      this.lagTimer = setTimeout(() => { d.hpLag.style.transition = "width .6s ease-in"; d.hpLag.style.width = this.hp + "%"; }, 450);
    }
    d.hpRow.classList.toggle("low", hp > 0 && hp <= 35);
    this.shownHp = hp;
  }
  addTrauma(t) { this.trauma = Math.min(1, this.trauma + t); }

  // ---------------- Ragdoll ----------------
  startRagdoll(char, impulse) {
    const c = char.root.position.clone(); c.y += HIP;
    const dir = impulse.clone(); dir.y = 0;
    const axis = new THREE.Vector3(0, 1, 0).cross(dir.lengthSq() > 0.01 ? dir.normalize() : new THREE.Vector3(1, 0, 0));
    axis.applyAxisAngle(new THREE.Vector3(0, 1, 0), -char.root.rotation.y); // rotation exprimée dans l'espace du perso
    const w = axis.multiplyScalar(4 + impulse.length() * 0.6).add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3));
    char.startRagdoll();
    this.ragdolls.set(char, { c, v: impulse.clone(), q: new THREE.Quaternion(), w, t: 0, lastHit: -1, grounded: false });
    audio.play("whoosh", this.spatial(c));
  }
  stopRagdoll(char) { if (this.ragdolls.delete(char)) char.stopRagdoll(); }

  stepRagdolls(dt) {
    const qd = new THREE.Quaternion(), tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [char, rag] of this.ragdolls) {
      rag.t += dt;
      const sub = 3, h = dt / sub, groundR = 0.24;
      let grounded = false;
      for (let s = 0; s < sub; s++) {
        rag.v.y -= GRAVITY * h;
        rag.c.addScaledVector(rag.v, h);
        if (rag.c.y < groundR) { rag.c.y = groundR; if (rag.v.y < 0) this.ragImpact(char, rag, up.clone(), -rag.v.y, "asphalt", null); grounded = true; }
        for (const b of this.colliders()) {
          if (b.disabled) continue;
          const px = clamp(rag.c.x, b.min.x, b.max.x), py = clamp(rag.c.y, b.min.y, b.max.y), pz = clamp(rag.c.z, b.min.z, b.max.z);
          tmp.set(rag.c.x - px, rag.c.y - py, rag.c.z - pz);
          const d = tmp.length(), R = tmp.y > 0.5 * d ? groundR : 0.32;
          if (d >= R) continue;
          const n = d > 1e-5 ? tmp.divideScalar(d).clone() : up.clone();
          rag.c.set(px, py, pz).addScaledVector(n, R);
          const vn = rag.v.dot(n);
          if (vn < 0) this.ragImpact(char, rag, n, -vn, b.mat, b);
          if (n.y > 0.7) grounded = true;
        }
      }
      // rotation : culbute en l'air, se pose à plat au sol
      const sp = rag.w.length();
      if (sp > 1e-3) { qd.setFromAxisAngle(tmp.copy(rag.w).divideScalar(sp), sp * dt); rag.q.premultiply(qd); }
      const speed = rag.v.length();
      if (grounded) {
        rag.w.multiplyScalar(Math.pow(0.02, dt));
        if (speed < 3) {
          const bodyUp = up.clone().applyQuaternion(rag.q), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rag.q);
          const hz = new THREE.Vector3(bodyUp.x, 0, bodyUp.z); if (hz.lengthSq() < 1e-4) hz.set(0, 0, 1); hz.normalize();
          const z = new THREE.Vector3(0, fwd.y >= 0 ? 1 : -1, 0), x = new THREE.Vector3().crossVectors(hz, z);
          const target = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, hz, z));
          rag.q.slerp(target, Math.min(1, dt * 5));
        }
      } else rag.w.multiplyScalar(Math.pow(0.6, dt));
      char.setRagdollEnergy(clamp(speed / 7, 0.05, 1));
      char.root.position.set(rag.c.x, rag.c.y - HIP, rag.c.z);
      char.pivot.position.set(0, HIP, 0);
      char.pivot.quaternion.copy(rag.q);
    }
  }

  ragImpact(char, rag, n, speed, mat, box) {
    // rebond + frottement
    const e = speed > 9 && mat === "metal" ? 0.55 : 0.3;
    const vn = rag.v.dot(n); rag.v.addScaledVector(n, -(1 + e) * vn);
    const tang = rag.v.clone().addScaledVector(n, -rag.v.dot(n)); rag.v.addScaledVector(tang, -0.25);
    if (speed < 2.5 || rag.t - rag.lastHit < 0.12) return;
    rag.lastHit = rag.t;
    const at = rag.c.clone(), s = this.spatial(at);
    if (speed > 9 && box && mat === "metal") {
      // "il prend cher" : impact exagéré sur un conteneur
      audio.play("bigImpact", { ...s, vol: Math.max(s.vol, 0.4) });
      this.fx.dust(at.clone().addScaledVector(n, -0.3), 14, 0x8a8174);
      this.fx.sparks(at.clone().addScaledVector(n, -0.3).setY(at.y - 0.5), 25, 0xffd090, 8);
      this.fx.wobble(box.mesh, 0.06 + Math.min(0.15, speed * 0.008));
      rag.w.add(new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16));
      const d = at.distanceTo(this.camera.position); this.addTrauma(clamp(0.9 - d / 25, 0, 0.9));
      if (char === this.me) { this.kick.roll += 0.2; this.addTrauma(0.5); }
    } else audio.play("body", { ...s, mat, k: clamp(speed / 12, 0, 1) });
  }

  // ---------------- Boucle ----------------
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.punchCd = Math.max(0, this.punchCd - dt);
    if (this.wheel.open) this.updateWheel();
    else if (this.lookEnabled) {
      const sens = 0.0006 + settings.sensitivity / 100 * 0.004, k = this.aiming ? 0.55 : 1;
      this.yaw -= this.mouse.dx * sens * k; this.pitch -= this.mouse.dy * sens * k;
      this.pitch = clamp(this.pitch, -1.25, 1.1);
    }
    this.mouse.dx = this.mouse.dy = 0;

    if (!this.dead) this.simulate(dt);
    else this.ledge = null;
    if (!this.ragdolls.has(this.me)) this.me.root.position.copy(this.pos);
    this.me.update(dt, Math.hypot(this.vel.x, this.vel.z));
    this.updateRemotes(dt);
    this.stepRagdolls(dt);
    this.fx.update(dt);
    const tt = performance.now() / 1000;
    for (const m of this.pickups.values()) { m.rotation.y = tt * 1.5 + m.userData.phase; m.position.y = 0.45 + Math.sin(tt * 2.5 + m.userData.phase) * 0.08; }
    this.updateCamera(dt);
    this.updateHud(dt);
    this.sendT += dt; if (this.sendT >= SEND_INTERVAL) this.sendState();
  }

  simulate(dt) {
    const f = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const ix = (this.isDown("right") ? 1 : 0) - (this.isDown("left") ? 1 : 0), iz = (this.isDown("forward") ? 1 : 0) - (this.isDown("back") ? 1 : 0);
    const wish = f.clone().multiplyScalar(iz).add(r.multiplyScalar(ix)); if (wish.lengthSq() > 0) wish.normalize();
    const moving = wish.lengthSq() > 0 && !this.wheel.open;
    this.stun = Math.max(0, this.stun - dt);
    this.aiming = this.isDown("aim") && !this.climb && !this.mantle;
    if (this.me.emoting && (moving || !this.onGround)) this.me.cancelEmote();

    // Accroupi (maintenir) : impossible de se relever sous un plafond
    this.slideCd = Math.max(0, this.slideCd - dt);
    if (this.slide) {
      this.slide.t += dt;
      const sp = Math.max(SLIDE.min, SLIDE.speed * Math.exp(-this.slide.t * SLIDE.decay));
      if (moving) this.slide.dir.lerp(wish, Math.min(1, dt * 1.5)).normalize();
      this.vel.x = this.slide.dir.x * sp; this.vel.z = this.slide.dir.z * sp;
      if (this.slide.t > SLIDE.max || sp <= SLIDE.min || !this.onGround) this.slide = null;
    }
    const wantCrouch = (this.isDown("crouch") || this.slide) && this.onGround && !this.climb && !this.mantle;
    if (wantCrouch) this.crouching = true;
    else if (this.crouching && !this.blockedAt(this.pos.x, this.pos.y + CROUCH_HEIGHT - 0.05, this.pos.z, HEIGHT - CROUCH_HEIGHT + 0.05)) this.crouching = false;

    // Se hisser / enjamber : mouvement scripté court
    if (this.mantle) {
      const m = this.mantle; m.t += dt; const k = Math.min(1, m.t / m.dur);
      if (m.vault) {
        this.pos.x = THREE.MathUtils.lerp(m.from.x, m.to.x, k); this.pos.z = THREE.MathUtils.lerp(m.from.z, m.to.z, k);
        this.pos.y = THREE.MathUtils.lerp(m.from.y, m.to.y, k) + Math.sin(k * Math.PI) * Math.max(0.2, m.peak - Math.max(m.from.y, m.to.y) + 0.2);
      } else {
        const ky = 1 - (1 - Math.min(1, k * 1.7)) ** 2, kx = k < 0.45 ? 0 : (k - 0.45) / 0.55;
        this.pos.set(THREE.MathUtils.lerp(m.from.x, m.to.x, kx), THREE.MathUtils.lerp(m.from.y, m.to.y, ky), THREE.MathUtils.lerp(m.from.z, m.to.z, kx));
      }
      this.me.setState("climb"); this.anim = "climb"; this.regenStamina(dt);
      if (k >= 1) {
        this.pos.copy(m.to); this.mantle = null; this.onGround = true; this.vel.set(0, 0, 0);
        this.groundMat = this.groundAt(this.pos).mat; audio.play("land", { mat: this.groundMat, k: 0.2 }); this.me.land(0.3);
      }
      return;
    }
    // Escalade : on monte le long du mur jusqu'au rebord, puis on se hisse
    if (this.climb) {
      const L = this.climb.L; this.climb.t += dt;
      this.pos.x += ((L.contact.x + L.n.x * (RADIUS + 0.03)) - this.pos.x) * Math.min(1, dt * 12);
      this.pos.z += ((L.contact.z + L.n.z * (RADIUS + 0.03)) - this.pos.z) * Math.min(1, dt * 12);
      this.pos.y += CLIMB_SPEED * (this.climbSlow ? 0.55 : 1) * dt;
      this.climbSnd -= dt; if (this.climbSnd <= 0) { this.climbSnd = 0.18; audio.play("climb", { mat: L.mat }); }
      this.me.setState("climb"); this.anim = "climb"; this.staminaIdle = 0;
      if (this.pos.y + 1.0 >= L.top || this.climb.t > 2) this.startMantle(L.to);
      return;
    }

    // Vitesse visée
    const canSprint = this.isDown("sprint") && moving && iz > 0 && !this.aiming && !this.crouching && !this.exhausted && this.stamina > 0;
    const sprinting = canSprint && this.onGround;
    const target = this.crouching ? SPEED.crouch : this.aiming ? SPEED.aim : canSprint ? SPEED.sprint : SPEED.jog;
    const accel = this.stun > 0 ? 1.5 : this.onGround ? 14 : 3.5;
    const tx = moving && !this.heal ? wish.x * target : 0, tz = moving && !this.heal ? wish.z * target : 0;
    if (!this.slide) {
      this.vel.x += (tx - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (tz - this.vel.z) * Math.min(1, accel * dt);
    }
    // Bandage : il faut rester immobile pendant 2 s
    if (this.heal) {
      if (moving || !this.onGround || this.isDown("jump")) this.cancelHeal();
      else {
        this.heal.t = (performance.now() - this.heal.start) / 1000; this.dom.healFill.style.width = Math.min(100, this.heal.t / HEAL_TIME * 100) + "%";
        if (this.heal.t >= HEAL_TIME) { this.room.send("heal:finish"); this.heal = null; this.dom.healBar.classList.add("hidden"); }
      }
    }
    if (this.reloadT > 0 && performance.now() >= this.reloadEnd) { this.reloadT = 0; this.mag = PISTOL.mag; this.renderHotbar(); }
    if (sprinting) this.drainStamina(STAMINA.sprint * dt); else this.regenStamina(dt);

    // Physique
    const wasGround = this.onGround, fallV = this.vel.y;
    this.vel.y -= GRAVITY * dt;
    this.moveAndCollide(dt);
    if (!wasGround && this.onGround) {
      const k = clamp((-fallV - 3) / 12, 0, 1);
      if (fallV < -3) { audio.play("land", { mat: this.groundMat, k }); this.me.land(k); this.dip -= 0.05 + k * 0.25; this.addTrauma(k * 0.35); }
      this.stepDist = 0;
    }
    if (!this.onGround) this.airTime += dt; else this.airTime = 0;

    // Rebord devant ? (invite à l'écran)
    // Rebord : seulement en l'air et en avançant vers lui (on saute, puis 2e appui = escalade)
    this.ledge = !this.onGround && moving && !this.crouching && this.stun <= 0 ? this.findLedge(wish) : null;

    // Orientation du perso
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.faceT = Math.max(0, this.faceT - dt);
    if (this.aiming || this.punchCd > 0.2 || this.faceT > 0 || this.heal) this.facing = this.yaw;
    else if (moving && hs > 0.5 && this.stun <= 0) this.facing = Math.atan2(this.vel.x, this.vel.z);
    let d = this.facing - this.me.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    const turn = d * Math.min(1, dt * (this.aiming ? 30 : 14));
    this.me.root.rotation.y += turn;
    this.me.setLean(sprinting ? 0.16 : hs > 3 ? 0.06 : 0, clamp(-turn / Math.max(dt, 1e-3) * 0.03, -0.18, 0.18) * (hs / SPEED.sprint));
    this.me.setAimPitch(this.aiming || this.faceT > 0 ? this.pitch : this.pitch * 0.4);
    this.me.setAiming((this.aiming || this.faceT > 0) && this.slot === "pistol");

    // Pas
    if (this.onGround && hs > 1) {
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
    else if (this.heal) anim = "heal";
    else if (this.crouching) anim = hs > 0.4 ? "crouchwalk" : "crouch";
    else if (hs > 0.4) anim = this.aiming ? "aim" : sprinting ? "sprint" : hs < 3.5 ? "walk" : "run";
    else if (this.aiming) anim = "aim";
    this.anim = anim;
    if (anim !== "emote") this.me.setState(anim);
  }

  drainStamina(n) {
    this.stamina = Math.max(0, this.stamina - n); this.staminaIdle = 0;
    if (this.stamina <= 0) this.exhausted = true;
  }
  regenStamina(dt) {
    this.staminaIdle += dt;
    if (this.staminaIdle > STAMINA.delay) this.stamina = Math.min(STAMINA.max, this.stamina + STAMINA.regen * dt);
    if (this.exhausted && this.stamina >= STAMINA.recover) this.exhausted = false;
  }

  moveAndCollide(dt) {
    const p = this.pos, boxes = this.colliders(), height = this.crouching ? CROUCH_HEIGHT : HEIGHT;
    const prevY = p.y;
    // Horizontal (2 passes pour les coins)
    p.x += this.vel.x * dt; p.z += this.vel.z * dt;
    for (let iter = 0; iter < 2; iter++) for (const b of boxes) {
      if (b.disabled || b.max.y <= p.y + STEP || b.min.y >= p.y + height) continue;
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
    let groundY = 0, mat = "asphalt";
    for (const b of boxes) {
      if (b.disabled) continue;
      const cx = clamp(p.x, b.min.x, b.max.x), cz = clamp(p.z, b.min.z, b.max.z);
      if ((p.x - cx) ** 2 + (p.z - cz) ** 2 >= (RADIUS * 0.9) ** 2) continue;
      if (b.max.y <= prevY + STEP + 0.01 && b.max.y > groundY) { groundY = b.max.y; mat = b.mat; }
      else if (this.vel.y > 0 && b.min.y >= prevY + height - 0.05 && p.y + height > b.min.y) { p.y = b.min.y - height; this.vel.y = 0; }
    }
    if (p.y <= groundY || (this.onGround && this.vel.y <= 0 && p.y - groundY < 0.25)) {
      p.y = groundY; if (this.vel.y < 0) this.vel.y = 0; this.onGround = true; this.groundMat = mat;
    } else this.onGround = false;
  }

  updateRemotes(dt) {
    const k = 1 - Math.exp(-dt * 14);
    for (const r of this.remotes.values()) {
      const root = r.char.root;
      if (!this.ragdolls.has(r.char)) {
        if (root.position.distanceToSquared(r.target) > 100) root.position.copy(r.target);
        else root.position.lerp(r.target, k);
        let d = r.ry - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * k;
      }
      const moved = Math.hypot(root.position.x - r.last.x, root.position.z - r.last.z);
      r.last.copy(root.position);
      r.char.update(dt, moved / Math.max(dt, 1e-3));
      const a = r.state.anim;
      if (!r.state.dead && ["walk", "run", "sprint", "aim", "crouchwalk"].includes(a)) {
        r.stepDist += moved;
        const stride = a === "sprint" ? 2.4 : a === "crouchwalk" ? 1.1 : 1.9;
        if (r.stepDist > stride) {
          r.stepDist = 0; const s = this.spatial(root.position);
          audio.play("step", { ...s, vol: s.vol * 0.75, mat: this.groundAt(root.position).mat, run: a === "sprint" || a === "run", crouch: a === "crouchwalk" });
        }
      }
      // étiquette de nom
      const head = root.position.clone(); head.y += a === "crouch" || a === "crouchwalk" ? 1.6 : 2.05;
      const dist = head.distanceTo(this.camera.position);
      head.project(this.camera);
      const visible = head.z < 1 && dist < 45 && !r.state.dead;
      r.tag.style.display = visible ? "" : "none";
      if (visible) {
        r.tag.style.left = `${(head.x * 0.5 + 0.5) * innerWidth}px`; r.tag.style.top = `${(-head.y * 0.5 + 0.5) * innerHeight}px`;
        r.tag.style.opacity = String(Math.max(0.35, 1 - dist / 45));
      }
    }
  }

  updateCamera(dt) {
    const cam = this.camera, rag = this.ragdolls.get(this.me);
    const sprinting = this.anim === "sprint", hs = Math.hypot(this.vel.x, this.vel.z);
    const targetDist = rag ? 4.2 : this.aiming ? 1.5 : this.crouching ? 2.8 : 3.3, shoulder = rag ? 0 : this.aiming ? 0.62 : 0.55;
    const targetFov = this.aiming ? settings.fov * (this.slot === "pistol" ? 0.55 : 0.62) : settings.fov + (sprinting ? 8 : this.slide ? 12 : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 10);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }

    // Pivot : la tête, ou le corps en ragdoll
    const headY = this.slide ? 0.85 : this.crouching ? 1.08 : 1.55;
    const tgt = rag ? rag.c.clone().add(new THREE.Vector3(0, 0.4, 0)) : new THREE.Vector3(this.pos.x, this.pos.y + headY, this.pos.z);
    const pv = this.camPivot, kxz = Math.min(1, dt * (rag ? 8 : 30));
    pv.x += (tgt.x - pv.x) * kxz; pv.z += (tgt.z - pv.z) * kxz;
    pv.y += (tgt.y - pv.y) * Math.min(1, dt * (rag ? 8 : 18));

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
    this.kick.pitch *= Math.pow(0.002, dt); this.kick.roll *= Math.pow(0.004, dt);
    // Secousses
    this.trauma = Math.max(0, this.trauma - dt * 1.1); this.shakeT += dt;
    const sh = this.trauma * this.trauma * (settings.cameraShake / 100), t = this.shakeT;
    const n = (a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.3) * 0.4;
    const shPitch = sh * 0.05 * n(37, 61), shYaw = sh * 0.05 * n(41, 53), shRoll = sh * 0.07 * n(29, 47);

    const pitch = this.pitch + this.kick.pitch + shPitch, yaw = this.yaw + shYaw;
    const cp = Math.cos(pitch);
    const dir = new THREE.Vector3(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const origin = pv.clone().addScaledVector(right, shoulder + bobX); origin.y += bobY + this.dip;
    // Collision caméra
    let want = targetDist;
    this.ray.set(origin, dir.clone().negate()); this.ray.far = targetDist + 0.3;
    const hit = this.ray.intersectObjects(this.world.solids, false)[0];
    if (hit) want = Math.max(0.3, hit.distance - 0.3);
    this.camDist += (want - this.camDist) * Math.min(1, dt * (want < this.camDist ? 30 : 8));
    cam.position.copy(origin).addScaledVector(dir, -this.camDist);
    if (cam.position.y < 0.2) cam.position.y = 0.2;
    cam.rotation.set(pitch, yaw + Math.PI, this.kick.roll + shRoll + bobRoll, "YXZ");

    // ombres qui suivent le joueur
    const sun = this.world.sun; sun.target.position.set(pv.x, 0, pv.z);
    sun.position.copy(sun.target.position).add(this.world.sunOffset);
  }

  updateHud(dt) {
    this.dom.st.style.width = this.stamina + "%";
    this.dom.stWrap.classList.toggle("exhausted", this.exhausted);
    this.dom.cross.classList.toggle("aim", this.aiming);
    // Invite d'escalade
    const L = this.ledge, p = this.dom.prompt;
    if (L && !this.climb && !this.mantle && !this.dead) {
      p.classList.remove("hidden"); p.classList.toggle("tired", !L.ok);
      const label = L.vault ? "Enjamber" : L.h <= VAULT_MAX ? "Monter" : "Escalader";
      const html = `<kbd>${keyLabel(settings.binds.jump)}</kbd> ${label}`;
      if (p.innerHTML !== html) p.innerHTML = html;
    } else p.classList.add("hidden");
    // Peu de vie : battements de cœur + image désaturée
    const low = !this.dead && this.hp <= 35;
    if (low) { this.heartT -= dt; if (this.heartT <= 0) { this.heartT = 0.55 + this.hp / 60; audio.play("heartbeat", { vol: 0.8 }); } }
    const sat = this.dead ? 0.25 : low ? 0.45 + this.hp / 70 : 1;
    const filter = sat < 0.99 ? `saturate(${sat.toFixed(2)})` : "";
    if (this.dom.canvas.style.filter !== filter) this.dom.canvas.style.filter = filter;
  }

  renderHints() {
    const b = settings.binds, row = (txt, ...codes) => `<div>${codes.map(c => `<kbd>${keyLabel(c)}</kbd>`).join("")}<span>${txt}</span></div>`;
    this.dom.hints.innerHTML = `<div class="hints-title">COMMANDES</div>` +
      row("Se déplacer", b.forward, b.left, b.back, b.right) + row("Sprint", b.sprint) + row("Sauter (en l'air contre un rebord : escalader)", b.jump) +
      row("S'accroupir (en sprint : glissade)", b.crouch) + row("Viser", b.aim) + row("Frapper / tirer / utiliser", b.attack) +
      row("Inventaire", b.slot1, b.slot2, b.slot3) + row("Recharger", b.reload) + row("Bandage direct", b.heal) + row("Emotes", b.emote) + row("Plein écran", "F11");
  }

  sendState(force) {
    this.sendT = 0;
    if (this.dead && !force) return;
    this.room.send("state", { x: +this.pos.x.toFixed(3), y: +this.pos.y.toFixed(3), z: +this.pos.z.toFixed(3), ry: +this.me.root.rotation.y.toFixed(3), pitch: +this.pitch.toFixed(2), anim: this.anim });
  }

  render() { this.renderer.render(this.scene, this.camera); }

  dispose() {
    for (const [ev, fn] of Object.entries(this.handlers)) window.removeEventListener(ev, fn);
    for (const r of this.remotes.values()) { r.char.dispose(); r.tag.remove(); }
    this.remotes.clear(); this.ragdolls.clear(); this.me.dispose(); this.fx.clear();
    for (const m of this.pickups.values()) m.removeFromParent(); this.pickups.clear();
    this.dom.healBar.classList.add("hidden");
    this.dom.feed.innerHTML = ""; this.dom.death.classList.add("hidden"); this.dom.prompt.classList.add("hidden");
    this.dom.canvas.style.filter = ""; this.dom.vignette.style.opacity = "0";
    clearTimeout(this.lagTimer);
    this.closeWheel(false);
  }
}

/** Rayon contre le corps d'un joueur (cylindre + tête), comme sur le serveur. Retourne la distance ou null. */
function rayVsBody(o, d, p, anim) {
  const crouch = anim === "crouch" || anim === "crouchwalk", slide = anim === "slide";
  const top = slide ? 0.8 : crouch ? 1.0 : 1.45, headY = slide ? 0.9 : crouch ? 1.17 : 1.63;
  let best = null;
  const ox = o.x - p.x, oz = o.z - p.z, a = d.x * d.x + d.z * d.z;
  if (a > 1e-9) {
    const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - 0.36 * 0.36, disc = b * b - a * c;
    if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / a, y = o.y + d.y * t; if (t > 0 && y >= p.y && y <= p.y + top) best = t; }
  }
  const hx = o.x - p.x, hy = o.y - (p.y + headY), hz = o.z - p.z, hb = hx * d.x + hy * d.y + hz * d.z, hc = hx * hx + hy * hy + hz * hz - 0.22 * 0.22, hd = hb * hb - hc;
  if (hd >= 0) { const t = -hb - Math.sqrt(hd); if (t > 0 && (best == null || t < best)) best = t; }
  return best;
}
