// Partie Playground : joueur local (déplacements, sprint, endurance, escalade, visée),
// joueurs distants synchronisés, coups de poing, emotes et HUD.
import * as THREE from "three";
import { Character, EMOTES } from "./character.js";
import { buildPlayground } from "./world.js";
import { settings, keyLabel } from "./settings.js";
import { audio } from "./audio.js";

const RADIUS = 0.35, HEIGHT = 1.8, STEP = 0.4, GRAVITY = 22, JUMP_V = 7.2;
const SPEED = { jog: 5.2, sprint: 8.2, aim: 3.0 };
const CLIMB_SPEED = 6.5, MANTLE_TIME = 0.3, VAULT_MAX = 1.25;
const STAMINA = { max: 100, sprint: 17, climb: 22, regen: 24, delay: 0.8, recover: 25 };
const SEND_INTERVAL = 0.05;

let world = null; // la map est construite une seule fois

export class PlaygroundGame {
  constructor({ renderer, camera, room, mySessionId, onDeathText }) {
    this.renderer = renderer; this.camera = camera; this.room = room; this.sid = mySessionId;
    world ??= buildPlayground(renderer);
    this.world = world; this.scene = world.scene;
    this.inputEnabled = false;
    this.keys = new Set();
    this.mouse = { dx: 0, dy: 0 };
    this.remotes = new Map();
    this.onDeathText = onDeathText;

    // Joueur local
    this.me = new Character();
    this.scene.add(this.me.root);
    this.pos = new THREE.Vector3(0, 0, 0); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.15; this.facing = 0;
    this.onGround = true; this.groundMetal = false;
    this.stamina = STAMINA.max; this.staminaIdle = 0; this.exhausted = false;
    this.climbing = false; this.mantle = null; this.wall = null;
    this.hp = 100; this.dead = false; this.aiming = false;
    this.punchCd = 0; this.sendT = 0; this.stepDist = 0; this.climbSnd = 0; this.airTime = 0;
    this.camPivot = new THREE.Vector3(); this.camDist = 3.2; this.fov = settings.fov;
    this.wheel = { open: false, x: 0, y: 0, sel: -1 };
    this.ray = new THREE.Raycaster();
    this.anim = "idle";

    this.dom = {
      hp: document.getElementById("hpBar"), hpText: document.getElementById("hpText"), st: document.getElementById("stBar"),
      stWrap: document.querySelector(".stat-bar.st"), players: document.getElementById("hudPlayers"),
      cross: document.getElementById("crosshair"), hit: document.getElementById("hitmarker"), feed: document.getElementById("killfeed"),
      tags: document.getElementById("nametags"), death: document.getElementById("deathScreen"), deathText: document.getElementById("deathText"),
      wheel: document.getElementById("emoteWheel"), wheelCenter: document.getElementById("wheelCenter"), hints: document.getElementById("hints"),
      vignette: document.getElementById("vignette"),
    };
    this.buildWheel(); this.renderHints();
    this.bindInput();
    this.bindRoom();
  }

  // ---------------- Réseau ----------------
  bindRoom() {
    const room = this.room, players = room.state.players;
    room.onMessage("spawn", p => this.teleport(p));
    room.onMessage("respawn", p => { this.teleport(p); this.dead = false; this.hp = 100; this.me.setDead(false); this.dom.death.classList.add("hidden"); audio.play("spawn"); });
    room.onMessage("correct", p => this.teleport(p));
    room.onMessage("hit", m => {
      if (m.target === this.sid) { audio.play("hurt"); this.flashDamage(); }
      else if (m.attacker === this.sid) { audio.play("hit"); audio.play("hitmarker"); this.dom.hit.classList.remove("show"); void this.dom.hit.offsetWidth; this.dom.hit.classList.add("show"); }
      else { const r = this.remotes.get(m.target); if (r) audio.play("hit", this.spatial(r.char.root.position)); }
    });
    room.onMessage("kill", m => {
      const el = document.createElement("div"); el.className = "kf";
      el.innerHTML = `<b></b><i>✊</i><span></span>`; el.querySelector("b").textContent = m.killer; el.querySelector("span").textContent = m.victim;
      this.dom.feed.prepend(el); setTimeout(() => el.remove(), 5000);
      const me = players.get(this.sid);
      if (me && m.killer === me.name && m.victim !== me.name) audio.play("kill");
      if (me && m.victim === me.name) { audio.play("death"); this.dom.deathText.textContent = `Éliminé par ${m.killer} — réapparition dans 3 s`; }
    });

    players.onAdd((p, sid) => {
      if (sid === this.sid) {
        p.onChange(() => {
          this.hp = p.hp;
          if (p.dead && !this.dead) { this.dead = true; this.me.setDead(true); this.dom.death.classList.remove("hidden"); this.closeWheel(false); }
          this.updatePlayerCount();
        });
        return;
      }
      const r = { state: p, char: new Character(), target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, emoteSeq: p.emoteSeq, punchSeq: p.punchSeq, stepDist: 0, last: new THREE.Vector3(p.x, p.y, p.z) };
      r.char.root.position.copy(r.target); this.scene.add(r.char.root);
      r.tag = document.createElement("div"); r.tag.className = "nametag";
      r.tag.innerHTML = `<div class="nt-name"></div><div class="nt-hp"><div></div></div>`; r.tag.querySelector(".nt-name").textContent = p.name;
      this.dom.tags.appendChild(r.tag);
      p.onChange(() => {
        r.target.set(p.x, p.y, p.z); r.ry = p.ry;
        if (p.emoteSeq !== r.emoteSeq) { r.emoteSeq = p.emoteSeq; if (p.emote) r.char.playEmote(p.emote); }
        if (p.punchSeq !== r.punchSeq) { r.punchSeq = p.punchSeq; r.char.punch(); audio.play("swing", this.spatial(r.char.root.position)); }
        if (p.anim !== "emote" || !r.char.emoting) r.char.setState(p.anim === "emote" && !r.char.emoting ? "idle" : p.anim);
        r.char.setDead(p.dead);
        r.tag.querySelector(".nt-hp > div").style.width = p.hp + "%";
      });
      this.remotes.set(sid, r); this.updatePlayerCount();
    });
    players.onRemove((_p, sid) => {
      const r = this.remotes.get(sid); if (!r) return;
      r.char.dispose(); r.tag.remove(); this.remotes.delete(sid); this.updatePlayerCount();
    });
  }

  updatePlayerCount() {
    const n = this.room.state.players.size;
    this.dom.players.textContent = `${n} joueur${n > 1 ? "s" : ""}`;
  }

  teleport(p) { this.pos.set(p.x, p.y, p.z); this.vel.set(0, 0, 0); this.mantle = null; this.climbing = false; this.camPivot.set(p.x, p.y + 1.55, p.z); }

  spatial(at) {
    const d = at.distanceTo(this.camera.position);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const dir = at.clone().sub(this.camera.position).normalize();
    return { vol: Math.max(0, 1 - d / 35) ** 1.5, pan: dir.dot(right) * 0.8 };
  }

  // ---------------- Entrées ----------------
  bindInput() {
    const code = e => e.code, mcode = e => "Mouse" + e.button;
    this.handlers = {
      keydown: e => { if (e.repeat || !this.inputEnabled) return; this.press(code(e)); if (e.code === "Space" || e.code === "Tab") e.preventDefault(); },
      keyup: e => this.release(code(e)),
      mousedown: e => { if (this.inputEnabled) this.press(mcode(e)); },
      mouseup: e => this.release(mcode(e)),
      mousemove: e => { if (!this.inputEnabled) return; this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; },
      contextmenu: e => e.preventDefault(),
      blur: () => { this.keys.clear(); this.closeWheel(false); },
    };
    for (const [ev, fn] of Object.entries(this.handlers)) window.addEventListener(ev, fn);
  }
  bound(action, c) { return settings.binds[action] === c; }
  isDown(action) { return this.inputEnabled && this.keys.has(settings.binds[action]); }
  press(c) {
    this.keys.add(c);
    if (this.dead) return;
    if (this.bound("emote", c)) this.openWheel();
    if (this.bound("attack", c) && !this.wheel.open) this.tryPunch();
    if (this.bound("jump", c) && this.onGround && !this.mantle && !this.wheel.open) this.jump();
  }
  release(c) {
    this.keys.delete(c);
    if (this.bound("emote", c)) this.closeWheel(true);
  }
  setInputEnabled(on) {
    this.inputEnabled = on;
    if (!on) { this.keys.clear(); this.closeWheel(false); }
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
    if (!this.onGround || this.climbing || this.mantle) return;
    this.me.playEmote(id); this.room.send("emote", id); audio.play("emote");
  }

  // ---------------- Actions ----------------
  jump() { this.vel.y = JUMP_V; this.onGround = false; audio.play("jump"); this.me.setState("jump"); }
  tryPunch() {
    if (performance.now() < (this.punchReady || 0) || this.climbing || this.mantle) return;
    this.punchCd = 0.45; this.punchReady = performance.now() + 450; this.facing = this.yaw; this.me.root.rotation.y = this.yaw;
    if (this.me.emoting) this.me.setState("idle");
    this.me.punch(); audio.play("swing");
    this.sendState(true); this.room.send("punch");
  }
  flashDamage() { const v = this.dom.vignette; v.style.transition = "none"; v.style.opacity = "1"; requestAnimationFrame(() => { v.style.transition = "opacity .6s"; v.style.opacity = "0"; }); }

  // ---------------- Boucle ----------------
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.punchCd = Math.max(0, this.punchCd - dt);
    if (this.wheel.open) this.updateWheel();
    else if (this.inputEnabled) {
      const sens = 0.0006 + settings.sensitivity / 100 * 0.004, k = this.aiming ? 0.55 : 1;
      this.yaw -= this.mouse.dx * sens * k; this.pitch -= this.mouse.dy * sens * k;
      this.pitch = Math.max(-1.25, Math.min(1.1, this.pitch));
    }
    this.mouse.dx = this.mouse.dy = 0;

    if (!this.dead) this.simulate(dt); else { this.vel.set(0, 0, 0); }
    this.me.root.position.copy(this.pos);
    this.me.update(dt, Math.hypot(this.vel.x, this.vel.z));
    this.updateRemotes(dt);
    this.updateCamera(dt);
    this.updateHud();
    this.sendT += dt; if (this.sendT >= SEND_INTERVAL) this.sendState();
  }

  simulate(dt) {
    const f = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const ix = (this.isDown("right") ? 1 : 0) - (this.isDown("left") ? 1 : 0), iz = (this.isDown("forward") ? 1 : 0) - (this.isDown("back") ? 1 : 0);
    const wish = f.multiplyScalar(iz).add(r.multiplyScalar(ix)); if (wish.lengthSq() > 0) wish.normalize();
    const moving = wish.lengthSq() > 0 && !this.wheel.open;
    this.aiming = this.isDown("aim") && !this.climbing && !this.mantle;
    if (this.me.emoting && (moving || !this.onGround)) this.me.setState("idle");

    // Mantle (se hisser au sommet) : animation scriptée courte
    if (this.mantle) {
      const m = this.mantle; m.t += dt; const k = Math.min(1, m.t / MANTLE_TIME);
      const ky = 1 - (1 - Math.min(1, k * 1.6)) ** 2, kx = k < 0.45 ? 0 : (k - 0.45) / 0.55;
      this.pos.set(THREE.MathUtils.lerp(m.from.x, m.to.x, kx), THREE.MathUtils.lerp(m.from.y, m.to.y, ky), THREE.MathUtils.lerp(m.from.z, m.to.z, kx));
      this.me.setState("climb");
      if (k >= 1) { this.mantle = null; this.onGround = true; this.vel.set(0, 0, 0); audio.play("land", { vol: 0.5, metal: true }); }
      this.anim = "climb"; this.regenStamina(dt, false);
      return;
    }

    // Vitesse visée
    const canSprint = this.isDown("sprint") && moving && iz > 0 && !this.aiming && !this.exhausted && this.stamina > 0;
    const sprinting = canSprint && this.onGround;
    const target = this.aiming ? SPEED.aim : sprinting || (canSprint && !this.onGround) ? SPEED.sprint : SPEED.jog;
    const accel = this.onGround ? 14 : 3.5;
    const tx = moving ? wish.x * target : 0, tz = moving ? wish.z * target : 0;
    if (!this.climbing) {
      this.vel.x += (tx - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (tz - this.vel.z) * Math.min(1, accel * dt);
    }

    // Escalade : maintenir Saut contre un mur en avançant
    const w = this.wall?.box.climbable ? this.wall : null, pushing = w && moving && wish.dot(new THREE.Vector3(-w.n.x, 0, -w.n.z)) > 0.35;
    if (pushing && !this.climbing && w.box.max.y - this.pos.y <= VAULT_MAX && w.box.max.y - this.pos.y > STEP && (!this.onGround || this.isDown("jump"))) {
      this.startMantle(w); return;
    }
    if (pushing && this.isDown("jump") && !this.onGround && !this.exhausted && this.stamina > 0) {
      if (!this.climbing) { this.climbing = true; this.climbT = 0; }
    } else if (this.climbing && (!w || !this.isDown("jump") || this.exhausted || this.stamina <= 0)) {
      this.climbing = false;
    }
    if (this.climbing) {
      this.vel.set(-w.n.x * 1.5, CLIMB_SPEED, -w.n.z * 1.5);
      this.facing = Math.atan2(-w.n.x, -w.n.z);
      this.drainStamina(STAMINA.climb * dt);
      this.climbSnd -= dt; if (this.climbSnd <= 0) { this.climbSnd = 0.2; audio.play("climb", { metal: w.box.metal }); }
      if (this.pos.y + 1.0 >= w.box.max.y) { this.climbing = false; this.startMantle(w); return; }
    } else if (sprinting) this.drainStamina(STAMINA.sprint * dt);
    else this.regenStamina(dt, true);

    // Physique
    const wasGround = this.onGround, fallV = this.vel.y;
    if (!this.climbing) this.vel.y -= GRAVITY * dt;
    this.moveAndCollide(dt);
    if (!wasGround && this.onGround) {
      if (fallV < -5) audio.play("land", { vol: Math.min(1, -fallV / 14), metal: this.groundMetal });
      this.stepDist = 0;
    }
    if (!this.onGround) this.airTime += dt; else this.airTime = 0;

    // Orientation du perso
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.aiming || this.punchCd > 0.2) this.facing = this.yaw;
    else if (!this.climbing && moving && hs > 0.5) this.facing = Math.atan2(this.vel.x, this.vel.z);
    let d = this.facing - this.me.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.me.root.rotation.y += d * Math.min(1, dt * (this.aiming ? 30 : 14));

    // Pas
    if (this.onGround && hs > 1) {
      this.stepDist += hs * dt;
      const stride = sprinting ? 2.4 : this.aiming ? 1.3 : 1.9;
      if (this.stepDist > stride) { this.stepDist = 0; audio.play("step", { metal: this.groundMetal, vol: this.aiming ? 0.5 : 1 }); }
    }

    // État d'animation
    let anim = "idle";
    if (this.climbing) anim = "climb";
    else if (!this.onGround && this.airTime > 0.12) anim = this.vel.y > 0 ? "jump" : "fall";
    else if (this.me.emoting) anim = "emote";
    else if (hs > 0.4) anim = this.aiming ? "aim" : sprinting ? "sprint" : hs < 3.5 ? "walk" : "run";
    else if (this.aiming) anim = "aim";
    this.anim = anim;
    if (anim !== "emote") this.me.setState(anim);
  }

  startMantle(w) {
    const to = new THREE.Vector3(this.pos.x - w.n.x * (RADIUS + 0.4), w.box.max.y, this.pos.z - w.n.z * (RADIUS + 0.4));
    this.mantle = { from: this.pos.clone(), to, t: 0 }; this.climbing = false; this.vel.set(0, 0, 0);
    this.facing = Math.atan2(-w.n.x, -w.n.z); this.me.root.rotation.y = this.facing;
    audio.play("mantle");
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
    const p = this.pos, boxes = this.world.colliders;
    const prevY = p.y;
    // Horizontal
    p.x += this.vel.x * dt; p.z += this.vel.z * dt;
    this.wall = null;
    for (let iter = 0; iter < 2; iter++) for (const b of boxes) {
      if (b.max.y <= p.y + STEP || b.min.y >= p.y + HEIGHT) continue;
      const cx = Math.max(b.min.x, Math.min(p.x, b.max.x)), cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
      let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) {
        // proche d'un mur sans le toucher : on garde le contact pour l'escalade
        if (d2 < (RADIUS + 0.08) ** 2 && !this.wall) { const d = Math.sqrt(d2) || 1; this.wall = { n: { x: dx / d, z: dz / d }, box: b }; }
        continue;
      }
      let nx, nz, pen;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = RADIUS - d; }
      else { // centre dans la boîte : sortie par le côté le plus proche
        const opts = [[p.x - b.min.x, -1, 0], [b.max.x - p.x, 1, 0], [p.z - b.min.z, 0, -1], [b.max.z - p.z, 0, 1]].sort((a, c) => a[0] - c[0])[0];
        nx = opts[1]; nz = opts[2]; pen = opts[0] + RADIUS;
      }
      p.x += nx * pen; p.z += nz * pen;
      const vn = this.vel.x * nx + this.vel.z * nz; if (vn < 0 && !this.climbing) { this.vel.x -= vn * nx; this.vel.z -= vn * nz; }
      if (!this.wall || b.max.y > this.wall.box.max.y) this.wall = { n: { x: nx, z: nz }, box: b };
    }
    // Vertical
    p.y += this.vel.y * dt;
    let groundY = 0, metal = false;
    for (const b of boxes) {
      const cx = Math.max(b.min.x, Math.min(p.x, b.max.x)), cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
      if ((p.x - cx) ** 2 + (p.z - cz) ** 2 >= (RADIUS * 0.9) ** 2) continue;
      if (b.max.y <= prevY + STEP + 0.01 && b.max.y > groundY) { groundY = b.max.y; metal = b.metal; }
      else if (this.vel.y > 0 && b.min.y >= prevY + HEIGHT - 0.05 && p.y + HEIGHT > b.min.y) { p.y = b.min.y - HEIGHT; this.vel.y = 0; }
    }
    if (p.y <= groundY || (this.onGround && this.vel.y <= 0 && p.y - groundY < 0.25)) {
      p.y = groundY; if (this.vel.y < 0) this.vel.y = 0; this.onGround = true; this.groundMetal = metal;
    } else this.onGround = false;
  }

  updateRemotes(dt) {
    const k = 1 - Math.exp(-dt * 14);
    for (const r of this.remotes.values()) {
      const root = r.char.root;
      if (root.position.distanceToSquared(r.target) > 100) root.position.copy(r.target);
      else root.position.lerp(r.target, k);
      let d = r.ry - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * k;
      const moved = Math.hypot(root.position.x - r.last.x, root.position.z - r.last.z);
      r.last.copy(root.position);
      r.char.update(dt, moved / Math.max(dt, 1e-3));
      if (["walk", "run", "sprint", "aim"].includes(r.state.anim)) {
        r.stepDist += moved; if (r.stepDist > 2) { r.stepDist = 0; const s = this.spatial(root.position); s.vol *= 0.7; audio.play("step", s); }
      }
      // étiquette de nom
      const head = root.position.clone(); head.y += 2.05;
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
    const cam = this.camera;
    const targetDist = this.aiming ? 1.5 : 3.3, shoulder = this.aiming ? 0.62 : 0.55;
    const targetFov = this.aiming ? settings.fov * 0.62 : settings.fov + (this.anim === "sprint" ? 6 : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 12);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    const headY = this.dead ? 0.6 : 1.55;
    const pv = this.camPivot, tgt = new THREE.Vector3(this.pos.x, this.pos.y + headY, this.pos.z);
    pv.x = tgt.x; pv.z = tgt.z; pv.y += (tgt.y - pv.y) * Math.min(1, dt * 18);
    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const origin = pv.clone().addScaledVector(right, shoulder);
    // Collision caméra
    let want = targetDist;
    this.ray.set(origin, dir.clone().negate()); this.ray.far = targetDist + 0.3;
    const hit = this.ray.intersectObjects(this.world.solids, false)[0];
    if (hit) want = Math.max(0.3, hit.distance - 0.3);
    this.camDist += (want - this.camDist) * Math.min(1, dt * (want < this.camDist ? 30 : 8));
    cam.position.copy(origin).addScaledVector(dir, -this.camDist);
    if (cam.position.y < 0.2) cam.position.y = 0.2;
    cam.rotation.set(this.pitch, this.yaw + Math.PI, 0, "YXZ");
    // ombres qui suivent le joueur
    const sun = this.world.sun; sun.target.position.set(this.pos.x, 0, this.pos.z);
    sun.position.copy(sun.target.position).add(this.world.sunOffset);
  }

  updateHud() {
    this.dom.hp.style.width = this.hp + "%"; this.dom.hpText.textContent = this.hp;
    this.dom.st.style.width = this.stamina + "%";
    this.dom.stWrap.classList.toggle("exhausted", this.exhausted);
    this.dom.cross.classList.toggle("aim", this.aiming);
  }

  renderHints() {
    const b = settings.binds, row = (txt, ...codes) => `<div>${txt}${codes.map(c => `<kbd>${keyLabel(c)}</kbd>`).join("")}</div>`;
    this.dom.hints.innerHTML = row("Sprint", b.sprint) + row("Sauter · maintenir contre un mur pour escalader", b.jump) +
      row("Viser", b.aim) + row("Frapper", b.attack) + row("Emotes", b.emote) + row("Menu", "Escape");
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
    this.remotes.clear(); this.me.dispose(); this.dom.feed.innerHTML = ""; this.dom.death.classList.add("hidden");
    this.closeWheel(false);
  }
}
