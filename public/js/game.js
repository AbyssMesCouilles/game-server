// Partie Playground : joueur local (déplacements, sprint, endurance, accroupi, escalade, visée),
// joueurs distants synchronisés, coups, bidons explosifs, ragdoll, effets caméra et HUD.
import * as THREE from "three";
import { Character, EMOTES, makeItem } from "./character.js";
import { buildPlayground } from "./world.js";
import { Effects } from "./effects.js";
import { settings, keyLabel } from "./settings.js";
import { audio } from "./audio.js";

const RADIUS = 0.35, HEIGHT = 1.8, CROUCH_HEIGHT = 1.25, STEP = 0.4, GRAVITY = 22, JUMP_V = 7.2;
const SPEED = { jog: 5.2, sprint: 8.2, aim: 3.0, crouch: 2.3 };
const VAULT_MAX = 1.3, CLIMB_MAX = 2.75, CLIMB_SPEED = 4.4, MANTLE_TIME = 0.3, LEDGE_REACH = 0.6;
const STAMINA = { max: 100, sprint: 17, climb: 14, vault: 5, regen: 24, delay: 0.8, recover: 25 };
// Armes : dispersion en radians (hanche / visée / mouvement / sprint / en l'air), recul, chargeur, rechargement
const GUNS = {
  pistol:  { name: "Pistolet", mag: 12, reload: 1.3, cd: 170, auto: false, pellets: 1, hip: 0.028, aim: 0.004, move: 0.02, sprint: 0.04, air: 0.05, kick: 0.04, bloom: 0.006, range: 120 },
  ar:      { name: "Fusil d'assaut", mag: 30, reload: 2.0, cd: 95, auto: true, pellets: 1, hip: 0.035, aim: 0.007, move: 0.03, sprint: 0.05, air: 0.06, kick: 0.022, bloom: 0.004, range: 150 },
  shotgun: { name: "Pompe", mag: 5, reload: 2.4, cd: 850, auto: false, pellets: 10, hip: 0.11, aim: 0.075, move: 0.02, sprint: 0.03, air: 0.04, kick: 0.09, bloom: 0, range: 45 },
};
const HEALS = { bandage: { time: 2.0, label: "🩹 Bandage… reste immobile" }, kit: { time: 8.0, label: "➕ Kit de soin… reste immobile" } };
const SLIDE = { speed: 11, decay: 1.7, min: 3.2, max: 1.1, cooldown: 0.7 };
const SLOTS = ["fists", "pistol", "primary", "bandage", "kit"];
const INTERP_MS = 110; // les autres joueurs sont affichés 110 ms dans le passé : mouvement fluide même avec un ping instable
const RAG_LINKS = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [0, 3], [0, 4], [2, 3], [2, 4],
  [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]];
const RAG_R = [0.15, 0.16, 0.12, 0.09, 0.09, 0.07, 0.07, 0.06, 0.06, 0.1, 0.1, 0.08, 0.08, 0.07, 0.07];
const PICKUP_GLOW = { bandage: 0x4fd18b, kit: 0xff5252, ar: 0x46b6ff, shotgun: 0xffa040 };
const SEND_INTERVAL = 0.05, HIP = 0.95;
const WEAPON_ICON = { fists: "✊", explosion: "💥", pistol: "🔫", ar: "🔫", shotgun: "💥", headshot: "🎯" };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let world = null; // la map est construite une seule fois
const GUN_SVG = {
  pistol: `<svg viewBox="0 0 40 24"><path d="M4 6h30v6H16l-2 9H8l2-9H4z" fill="currentColor"/></svg>`,
  ar: `<svg viewBox="0 0 60 24"><path d="M2 8h10l2-2h30v3h12v3H44v2h-6l-1 8h-5l1-8H22l-3 7h-5l2-7H2z" fill="currentColor"/></svg>`,
  shotgun: `<svg viewBox="0 0 60 24"><path d="M2 9h14l3-2h39v3H40v3h-8v-2H20l-4 10h-6l3-9H2z" fill="currentColor"/></svg>`,
};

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
    this.slot = "pistol"; this.mags = { pistol: 12, ar: 30, shotgun: 5 }; this.primary = ""; this.reloadT = 0; this.nextShot = 0; this.faceT = 0; this.bloom = 0;
    this.heal = null; this.slide = null; this.slideCd = 0; this.pickups = new Map(); this.bandages = 2; this.kits = 0;
    this.sprintOn = false; this.crouchOn = false; this.spread = 0; this.frustum = new THREE.Frustum(); this.projM = new THREE.Matrix4(); this.frame = 0;
    this.me.setWeapon("pistol");
    this.v1 = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.v3 = new THREE.Vector3();

    const $ = id => document.getElementById(id);
    this.dom = {
      hp: $("hpBar"), hpLag: $("hpLag"), hpText: $("hpText"), hpRow: $("hpRow"), st: $("stBar"), stWrap: document.querySelector(".stat-bar.st"),
      players: $("hudPlayers"), cross: $("crosshair"), hit: $("hitmarker"), feed: $("killfeed"), tags: $("nametags"),
      death: $("deathScreen"), deathText: $("deathText"), wheel: $("emoteWheel"), wheelCenter: $("wheelCenter"),
      hints: $("hints"), vignette: $("vignette"), prompt: $("climbPrompt"), dmg: $("dmgPop"), canvas: renderer.domElement,
      hotbar: $("hotbar"), ammo: $("ammo"), healBar: $("healBar"), healFill: $("healFill"), healLabel: $("healLabel"),
      chLines: [...document.querySelectorAll("#crosshair .ch-line")], score: $("scoreboard"), scoreBody: $("scoreBody"),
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
        this.reloadT = 0; this.me.setReload(-1); this.mags.pistol = GUNS.pistol.mag;
        this.slot = "fists"; this.selectSlot("pistol", true); // l'arme du mort ne reste pas en main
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
      const at = this.v1.set(m.x, m.y + 0.5, m.z);
      if (m.sid === this.sid) { audio.play(GUNS[m.kind] ? "equip" : "pickup"); audio.play("pickup"); this.notice(`${{ bandage: "Bandage", kit: "Kit de soin", ar: "Fusil d'assaut", shotgun: "Pompe" }[m.kind]} ramassé`); }
      else audio.play("pickup", this.spatial(at));
    });
    room.state.pickups.onAdd((pk, id) => {
      const mesh = this.makePickup(pk.kind); mesh.position.set(pk.x, pk.y + 0.45, pk.z); mesh.userData.phase = Math.random() * 6; mesh.userData.y = pk.y;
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
          if (p.bandages !== this.bandages || p.kits !== this.kits) { this.bandages = p.bandages; this.kits = p.kits; this.renderHotbar(); }
          if (p.primary !== this.primary) {
            const had = this.primary; this.primary = p.primary;
            if (p.primary) { this.mags[p.primary] = GUNS[p.primary].mag; if (!had && !this.dead) this.selectSlot("primary", true); else if (this.slot === "primary") this.me.setWeapon(p.primary); }
            else if (this.slot === "primary") this.selectSlot("pistol", true);
            this.renderHotbar();
          }
          if (!p.healing && this.heal && performance.now() - this.heal.start > 400) this.cancelHeal(true);
          this.updatePlayerCount();
        });
        return;
      }
      const r = { state: p, char: new Character(p.skin), target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, emoteSeq: p.emoteSeq, punchSeq: p.punchSeq,
        stepDist: 0, last: new THREE.Vector3(p.x, p.y, p.z), prevAnim: p.anim, snaps: [{ t: performance.now(), x: p.x, y: p.y, z: p.z, ry: p.ry }] };
      r.char.root.position.copy(r.target); this.scene.add(r.char.root);
      r.tag = document.createElement("div"); r.tag.className = "nametag";
      r.tag.innerHTML = `<div class="nt-name"></div><div class="nt-hp"><div></div></div>`; r.tag.querySelector(".nt-name").textContent = p.name;
      this.dom.tags.appendChild(r.tag);
      p.onChange(() => {
        // Horloge de l'envoyeur : un joueur avec une connexion qui "hoquette" ou peu de FPS reste fluide chez les autres
        const recv = performance.now(), last = r.snaps[r.snaps.length - 1];
        if (p.ts && p.ts !== r.lastTs) {
          const o = recv - p.ts; r.offset = r.offset == null ? o : Math.min(o, r.offset + 1.5); r.lastTs = p.ts;
          const t = p.ts + r.offset;
          if (!last || t > last.t) { r.snaps.push({ t, x: p.x, y: p.y, z: p.z, ry: p.ry }); if (r.snaps.length > 40) r.snaps.shift(); }
        } else if (!p.ts && (!last || last.x !== p.x || last.z !== p.z || last.y !== p.y)) { r.snaps.push({ t: recv, x: p.x, y: p.y, z: p.z, ry: p.ry }); if (r.snaps.length > 40) r.snaps.shift(); }
        r.target.set(p.x, p.y, p.z); r.ry = p.ry;
        if (r.char.healing !== p.healing) r.char.setHealing(p.healing);
        if (p.emoteSeq !== r.emoteSeq) {
          r.emoteSeq = p.emoteSeq;
          if (p.emote) { r.char.playEmote(p.emote); r.danceStop?.(); r.danceStop = EMOTES.find(e => e.id === p.emote)?.music ? audio.dance(p.emote, { ...this.spatial(r.char.root.position), vol: this.spatial(r.char.root.position).vol * 0.8 }) : null; }
        }
        if (p.punchSeq !== r.punchSeq) { r.punchSeq = p.punchSeq; r.char.punch(); audio.play("swing", this.spatial(r.char.root.position)); }
        if (p.anim !== "emote") {
          if ((r.prevAnim === "fall" || r.prevAnim === "jump") && !["fall", "jump", "climb"].includes(p.anim)) {
            r.char.land(0.5); audio.play("land", { ...this.spatial(r.char.root.position), mat: this.groundAt(r.target).mat, k: 0.5 });
          }
          r.char.setState(p.anim === "healcrouch" ? "crouch" : p.anim === "heal" ? "idle" : p.anim);
        }
        r.prevAnim = p.anim;
        r.char.setAimPitch(p.anim === "aim" ? p.pitch : p.pitch * 0.4);
        r.char.setAiming(p.anim === "aim" && !!GUNS[p.weapon]);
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
      const soft = this.aiming && m.weapon !== "explosion" ? 0.2 : 1; // en visée : effets très atténués pour pouvoir riposter
      this.addTrauma((m.weapon === "explosion" ? 0.8 : 0.45) * soft);
      this.kick.pitch += (0.06 + m.amount * 0.002) * soft; this.kick.roll += (Math.random() - 0.5) * 0.12 * soft;
      if (imp && !this.dead) { // propulsion selon ce qu'on subit
        this.vel.addScaledVector(imp, this.aiming ? 0.5 : 1); if (imp.y > 0) { this.onGround = false; this.airTime = 0.2; }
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
    if (m.streak >= 3 && !m.self) { const st = document.createElement("span"); st.className = "kf-streak"; st.textContent = ` 🔥${m.streak}`; el.appendChild(st); }
    this.dom.feed.prepend(el); setTimeout(() => el.remove(), 5000);

    // Propulsion : ce que la victime a subi + une petite propulsion de base
    const imp = new THREE.Vector3(m.impulse?.x || 0, m.impulse?.y || 0, m.impulse?.z || 0);
    if (Math.hypot(imp.x, imp.z) < 2) { const a = Math.random() * Math.PI * 2; imp.x += Math.cos(a) * 2; imp.z += Math.sin(a) * 2; }
    imp.y = Math.max(imp.y, 3.2);
    const me = this.room.state.players.get(this.sid);
    if (m.victimSid === this.sid) {
      this.dead = true; this.climb = this.mantle = null; this.crouching = false; this.closeWheel(false); this.cancelHeal(true);
      audio.play("death");
      this.dom.deathText.textContent = m.self ? "Tu t'es fait exploser — réapparition dans 3 s" : `Éliminé par ${m.killer} — réapparition dans 3 s`;
      this.dom.death.classList.remove("hidden");
      this.startRagdoll(this.me, imp.add(this.vel.clone().multiplyScalar(0.5)));
      this.vel.set(0, 0, 0);
    } else {
      if (me && m.killer === me.name && !m.self) { audio.play("kill"); this.killNotice(m.victim, m.weapon === "headshot", m.streak); }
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
      const dv = rag.P[0].clone().sub(at), dist = dv.length();
      if (dist < 7) { dv.y = Math.abs(dv.y) + 0.8; this.pushRagdoll(rag, dv.normalize().multiplyScalar(14 * (1 - dist / 7))); }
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

  /** Tir reçu du serveur : traînées, son et impacts (le tireur a déjà vu ses propres traînées). */
  onShot(m) {
    const o = this.v3.set(m.o.x, m.o.y, m.o.z).clone();
    if (m.sid !== this.sid) {
      const r = this.remotes.get(m.sid), from = r && r.char.held ? r.char.muzzleWorld(new THREE.Vector3()) : o;
      r?.char.recoil();
      for (const e of m.ends) this.fx.shot(from, new THREE.Vector3(e.x, e.y, e.z));
      const d = o.distanceTo(this.camera.position), s = this.spatial(o); s.vol = Math.max(0.2, 1 - d / 90);
      audio.play("gunshot", { ...s, far: d > 30, w: m.w });
    }
    let impacts = 0;
    for (const e of m.ends) {
      const at = new THREE.Vector3(e.x, e.y, e.z);
      if (e.h === "w" || e.h === "b") { this.fx.impact(at, e.m); if (impacts++ < 3) audio.play("impact", { ...this.spatial(at), mat: e.m }); }
      else if (e.h === "p") this.fx.blood(at, m.w === "shotgun" ? 6 : 12);
    }
  }

  /** "Vous avez éliminé X" au-dessus de l'inventaire. */
  killNotice(name, head, streak) {
    const el = document.getElementById("killNotice");
    el.innerHTML = `<span class="kn-label">VOUS AVEZ ÉLIMINÉ</span> <b></b>${head ? ' <span class="kn-head">TÊTE</span>' : ""}${streak >= 2 ? ` <span class="kn-streak">🔥 ${streak}</span>` : ""}`;
    el.querySelector("b").textContent = name;
    el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  }

  /** Petit message au centre (objet ramassé…). */
  notice(text) {
    const el = document.createElement("div"); el.className = "notice"; el.textContent = text;
    this.dom.tags.appendChild(el); setTimeout(() => el.remove(), 1600);
  }

  /** Objet au sol : modèle de l'objet + anneau lumineux de la couleur de sa rareté. */
  makePickup(kind) {
    const g = new THREE.Group(), it = makeItem(kind);
    it.scale.setScalar(GUNS[kind] ? 1.6 : 2.2); it.visible = true; g.add(it);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 32), new THREE.MeshBasicMaterial({ color: PICKUP_GLOW[kind] || 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -0.42; g.add(ring);
    g.traverse(o => { o.castShadow = false; }); // pas d'ombre pour les objets au sol (moins d'appels de dessin)
    return g;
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
      wheel: e => {
        if (!this.lookEnabled || this.wheel.open || this.dead) return;
        let i = SLOTS.indexOf(this.slot);
        for (let k = 0; k < SLOTS.length; k++) { i = (i + (e.deltaY > 0 ? 1 : -1) + SLOTS.length) % SLOTS.length; if (SLOTS[i] !== "primary" || this.primary) break; }
        this.selectSlot(SLOTS[i]);
      },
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
    if (this.bound("scoreboard", c)) { this.renderScore(); this.dom.score.classList.remove("hidden"); }
    if (this.bound("attack", c) && !this.wheel.open) this.useSlot();
    SLOTS.forEach((sl, i) => { if (this.bound("slot" + (i + 1), c)) this.selectSlot(sl); });
    if (this.bound("reload", c)) this.startReload();
    if (this.bound("interact", c) && this.swapTarget) { this.room.send("swap", this.swapTarget); audio.play("equip"); }
    if (this.bound("heal", c)) this.startHeal(this.bandages ? "bandage" : "kit");
    if (this.bound("sprint", c) && settings.sprintMode === "toggle") this.sprintOn = !this.sprintOn;
    if (this.bound("crouch", c)) {
      if (this.anim === "sprint" && this.onGround && this.slideCd <= 0) { this.startSlide(); this.sprintOn = false; }
      else { if (settings.crouchMode === "toggle") this.crouchOn = !this.crouchOn; audio.play("crouch", { vol: 0.7 }); }
    }
    if (this.bound("jump", c) && !this.mantle && !this.climb && !this.wheel.open) {
      // au sol : on saute toujours. En l'air, contre un rebord : 2e appui = escalade
      if (this.onGround) { this.slide = null; this.crouching = false; this.crouchOn = false; this.jump(); }
      else if (this.ledge) this.startClimb(this.ledge);
    }
  }
  release(c) {
    this.keys.delete(c);
    if (this.bound("scoreboard", c)) this.dom.score.classList.add("hidden");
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
    this.danceStop?.(); this.danceStop = EMOTES.find(e => e.id === id)?.music ? audio.dance(id) : null;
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
  slotItem(slot) { return slot === "primary" ? this.primary : slot; }
  get gun() { const w = this.slotItem(this.slot); return GUNS[w] ? w : null; }
  selectSlot(slot, silent) {
    if ((slot === this.slot && !silent) || this.dead) return;
    if (slot === "primary" && !this.primary) { if (!silent) audio.play("error"); return; }
    this.slot = slot; this.reloadT = 0; this.me.setReload(-1); this.cancelHeal(); this.bloom = 0;
    this.me.setWeapon(this.slotItem(slot)); this.room.send("weapon", slot); if (!silent) audio.play("equip");
    this.renderHotbar();
  }
  useSlot() {
    if (this.gun) this.fire(false);
    else if (this.slot === "bandage" || this.slot === "kit") this.startHeal(this.slot);
    else this.tryPunch();
  }
  renderHotbar() {
    const b = settings.binds, P = this.primary;
    const ico = { fists: "✊", pistol: GUN_SVG.pistol, ar: GUN_SVG.ar, shotgun: GUN_SVG.shotgun, bandage: "🩹", kit: "➕" };
    const slots = [["fists", "Poings", ""], ["pistol", "Pistolet", `${this.mags.pistol}`], ["primary", P ? GUNS[P].name : "Arme principale", P ? `${this.mags[P]}` : "vide"],
      ["bandage", "Bandage", `×${this.bandages}`], ["kit", "Kit de soin", `×${this.kits}`]];
    this.dom.hotbar.innerHTML = slots.map(([id, name, extra], i) => {
      const item = this.slotItem(id), empty = (id === "primary" && !P) || (id === "bandage" && !this.bandages) || (id === "kit" && !this.kits);
      return `<div class="hb-slot ${this.slot === id ? "on" : ""} ${empty ? "empty" : ""}"><kbd>${keyLabel(b["slot" + (i + 1)])}</kbd><div class="hb-ico">${ico[item] || "·"}</div><div class="hb-name">${name}</div><div class="hb-extra">${extra}</div></div>`;
    }).join("");
    const g = this.gun;
    this.dom.ammo.classList.toggle("hidden", !g);
    if (g) this.dom.ammo.innerHTML = `<div class="ammo-name">${GUNS[g].name}</div>` + (this.reloadT > 0
      ? `<div class="ammo-reload">RECHARGEMENT<div class="ammo-bar"><div id="reloadFill"></div></div></div>`
      : `<div class="ammo-count ${this.mags[g] <= Math.ceil(GUNS[g].mag * 0.25) ? "low" : ""}"><b>${this.mags[g]}</b><span>/ ∞</span></div>`);
  }

  // ---------------- Armes à feu ----------------
  startReload() {
    const g = this.gun;
    if (!g || this.reloadT > 0 || this.mags[g] >= GUNS[g].mag || this.heal) return;
    this.reloadT = GUNS[g].reload; this.reloadEnd = performance.now() + GUNS[g].reload * 1000; audio.play("reload", { w: g }); this.renderHotbar();
  }
  /** Dispersion actuelle (radians) : c'est elle que montre le viseur. */
  currentSpread() {
    const G = GUNS[this.gun]; if (!G) return 0;
    let s = this.aiming ? G.aim : G.hip;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.5) s += G.move * Math.min(1, hs / 5);
    if (this.anim === "sprint") s += G.sprint;
    if (!this.onGround) s += G.air;
    if (this.crouching && !this.slide) s *= 0.75;
    return s + this.bloom;
  }
  fire(auto) {
    const w = this.gun, G = GUNS[w], now = performance.now();
    if (!w || this.reloadT > 0 || now < this.nextShot || this.climb || this.mantle || this.heal) return;
    if (this.mags[w] <= 0) { if (!auto) audio.play("dryfire"); this.startReload(); return; }
    this.mags[w]--; this.nextShot = now + G.cd; this.faceT = 0.6;
    this.facing = this.yaw; this.me.root.rotation.y = this.yaw; this.me.cancelEmote();
    const cam = this.camera, base = cam.getWorldDirection(new THREE.Vector3()), spread = this.currentSpread();
    const u = new THREE.Vector3().crossVectors(base, Math.abs(base.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(base, u);
    const start = cam.position.clone().addScaledVector(base, this.camDist);
    this.me.root.updateMatrixWorld(true);
    const muzzle = this.me.muzzleWorld(new THREE.Vector3());
    if (muzzle.distanceTo(this.pos) > 2.2) muzzle.set(this.pos.x, this.pos.y + 1.35, this.pos.z);
    const dirs = [];
    for (let i = 0; i < G.pellets; i++) {
      const a = Math.random() * Math.PI * 2, rr = spread * Math.sqrt(Math.random());
      const dir = base.clone().addScaledVector(u, Math.cos(a) * rr).addScaledVector(v, Math.sin(a) * rr).normalize();
      let dist = G.range;
      this.ray.set(start, dir); this.ray.far = G.range;
      const hit = this.ray.intersectObjects(this.world.solids, false)[0]; if (hit) dist = hit.distance;
      for (const r of this.remotes.values()) {
        if (r.state.dead) continue;
        const t = rayVsBody(start, dir, r.char.root.position, r.state.anim); if (t != null && t < dist) dist = t;
      }
      if (dir.y < 0) { const tg = -start.y / dir.y, gx = start.x + dir.x * tg, gz = start.z + dir.z * tg; if (tg > 0 && tg < dist && start.y > -0.5 && !this.world.inHole(gx, gz)) dist = tg; }
      const target = start.clone().addScaledVector(dir, dist);
      const d = target.clone().sub(muzzle).normalize();
      dirs.push({ x: +d.x.toFixed(4), y: +d.y.toFixed(4), z: +d.z.toFixed(4) });
      this.fx.shot(muzzle, target);
    }
    this.room.send("shoot", { w, o: { x: +muzzle.x.toFixed(3), y: +muzzle.y.toFixed(3), z: +muzzle.z.toFixed(3) }, d: dirs });
    audio.play("gunshot", { w });
    const k = this.aiming ? 0.6 : 1;
    this.me.recoil(); this.kick.pitch += G.kick * k; this.kick.roll += (Math.random() - 0.5) * G.kick * 0.5; this.addTrauma(w === "shotgun" ? 0.35 : 0.1 * k);
    this.bloom = Math.min(0.05, this.bloom + G.bloom);
    this.dom.cross.classList.remove("fire"); void this.dom.cross.offsetWidth; this.dom.cross.classList.add("fire");
    if (this.mags[w] === 0) setTimeout(() => this.startReload(), 250);
    this.renderHotbar();
  }

  // ---------------- Soins : bandage (2 s) / kit (8 s), immobile, possible accroupi ----------------
  startHeal(kind) {
    if (this.heal || this.dead || !this.onGround || this.climb || this.mantle || this.slide) return;
    if (!(kind === "bandage" ? this.bandages : this.kits)) { audio.play("error"); return; }
    if (this.hp >= 100) { audio.play("back"); this.notice("Vie déjà pleine"); return; }
    if (Math.hypot(this.vel.x, this.vel.z) > 0.6) return;
    this.heal = { kind, start: performance.now() }; this.room.send("heal:start", kind); audio.play("bandage");
    this.me.cancelEmote(); this.me.setHealing(kind); this.reloadT = 0; this.me.setReload(-1);
    this.dom.healLabel.textContent = HEALS[kind].label; this.dom.healBar.classList.remove("hidden"); this.dom.healFill.style.width = "0%";
  }
  cancelHeal(fromServer) {
    if (!this.heal) return;
    this.heal = null; if (!fromServer) this.room.send("heal:cancel"); this.me.setHealing(""); this.dom.healBar.classList.add("hidden");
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
  /** Sol "par défaut" : y = 0, sauf au-dessus d'une ouverture ou sous terre (alors seulement le décor). */
  baseGround(x, y, z) { return y < -0.5 || this.world.inHole(x, z) ? -1e9 : 0; }
  groundAt(p, maxY = p.y + STEP + 0.01) {
    let y = this.baseGround(p.x, p.y, p.z), mat = "asphalt";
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

  // ---------------- Ragdoll : 15 articulations simulées (Verlet), aucune raideur, ça rebondit ----------------
  startRagdoll(char, impulse) {
    const P = char.ragdollPoints(), h = 1 / 120;
    const dir = new THREE.Vector3(impulse.x, 0, impulse.z); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize();
    const spinAxis = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), spin = 3 + impulse.length() * 0.5;
    const prev = P.map((p) => {
      const v = impulse.clone().add(spinAxis.clone().cross(p.clone().sub(P[0])).multiplyScalar(spin)); // culbute
      v.x += (Math.random() - 0.5) * 1.5; v.z += (Math.random() - 0.5) * 1.5;
      return p.clone().addScaledVector(v, -h);
    });
    const rest = RAG_LINKS.map(([a, b]) => P[a].distanceTo(P[b]));
    char.startRagdoll();
    this.ragdolls.set(char, { P, prev, rest, acc: 0, t: 0, lastHit: -1, lastSound: -1 });
    audio.play("whoosh", this.spatial(P[0]));
  }
  stopRagdoll(char) { if (this.ragdolls.delete(char)) char.stopRagdoll(); }
  /** Pousse un ragdoll (explosion proche). */
  pushRagdoll(rag, dv) { const h = 1 / 120; for (const q of rag.prev) q.addScaledVector(dv, -h); }

  stepRagdolls(dt) {
    const h = 1 / 120, G = GRAVITY * h * h, tmp = this.v1, n = this.v2;
    for (const [char, rag] of this.ragdolls) {
      rag.t += dt; rag.acc = Math.min(rag.acc + dt, 0.05);
      const P = rag.P, Q = rag.prev;
      // décor proche seulement (accélère beaucoup les collisions)
      const c = P[0], near = this.colliders().filter(b => !b.disabled && c.x > b.min.x - 3 && c.x < b.max.x + 3 && c.z > b.min.z - 3 && c.z < b.max.z + 3 && c.y > b.min.y - 3 && c.y < b.max.y + 3);
      while (rag.acc >= h) {
        rag.acc -= h;
        for (let i = 0; i < P.length; i++) { // intégration de Verlet
          const p = P[i], q = Q[i];
          const vx = (p.x - q.x) * 0.998, vy = (p.y - q.y) * 0.998, vz = (p.z - q.z) * 0.998;
          q.copy(p); p.x += vx; p.y += vy - G; p.z += vz;
        }
        for (let it = 0; it < 6; it++) for (let k = 0; k < RAG_LINKS.length; k++) { // os = simples distances
          const [a, b] = RAG_LINKS[k], pa = P[a], pb = P[b];
          tmp.subVectors(pb, pa); const len = tmp.length() || 1e-6, diff = (len - rag.rest[k]) / len * 0.5;
          pa.addScaledVector(tmp, diff); pb.addScaledVector(tmp, -diff);
        }
        for (let i = 0; i < P.length; i++) { // collisions + rebonds
          const p = P[i], R = RAG_R[i];
          if (p.y - R < 0 && p.y > -1 && !this.world.inHole(p.x, p.z)) this.ragHit(char, rag, i, n.set(0, 1, 0), R, null);
          for (const b of near) {
            const px = clamp(p.x, b.min.x, b.max.x), py = clamp(p.y, b.min.y, b.max.y), pz = clamp(p.z, b.min.z, b.max.z);
            tmp.set(p.x - px, p.y - py, p.z - pz); const d = tmp.length();
            if (d >= R) continue;
            if (d > 1e-6) n.copy(tmp).divideScalar(d); else n.set(0, 1, 0);
            p.set(px, py, pz).addScaledVector(n, R);
            this.ragHit(char, rag, i, n, null, b);
          }
        }
      }
      char.applyRagdoll(P);
    }
  }
  /** Contact d'une articulation : rebond, frottement, sons et impact exagéré sur les conteneurs. */
  ragHit(char, rag, i, n, planeY, box) {
    const p = rag.P[i], q = rag.prev[i], h = 1 / 120;
    if (planeY !== null) p.y = planeY;
    const vx = p.x - q.x, vy = p.y - q.y, vz = p.z - q.z, vn = vx * n.x + vy * n.y + vz * n.z;
    if (vn >= 0) return;
    const e = 0.5, f = 0.8, tx = vx - vn * n.x, ty = vy - vn * n.y, tz = vz - vn * n.z;
    const nx = tx * f - vn * e * n.x, ny = ty * f - vn * e * n.y, nz = tz * f - vn * e * n.z;
    q.set(p.x - nx, p.y - ny, p.z - nz);
    const speed = -vn / h, mat = box?.mat || "asphalt";
    if (speed < 3 || rag.t - rag.lastSound < 0.09) return;
    rag.lastSound = rag.t;
    const s = this.spatial(p);
    if (speed > 9 && mat === "metal" && rag.t - rag.lastHit > 0.3) {
      rag.lastHit = rag.t; // "il prend cher"
      audio.play("bigImpact", { ...s, vol: Math.max(s.vol, 0.4) });
      this.fx.dust(p.clone(), 12, 0x8a8174); this.fx.sparks(p.clone().setY(p.y - 0.5), 20, 0xffd090, 8);
      if (!box?.inst) this.fx.wobble(box?.mesh, 0.1);
      const d = p.distanceTo(this.camera.position); this.addTrauma(clamp(0.9 - d / 25, 0, 0.9));
      if (char === this.me) { this.kick.roll += 0.2; this.addTrauma(0.5); }
    } else if (i <= 2 || speed > 6) audio.play("body", { ...s, mat, k: clamp(speed / 12, 0, 1) });
  }

  // ---------------- Boucle ----------------
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.punchCd = Math.max(0, this.punchCd - dt);
    if (this.wheel.open) this.updateWheel();
    else if (this.lookEnabled) {
      const sens = 0.0006 + settings.sensitivity / 100 * 0.004, k = this.aiming ? (settings.aimSensitivity ?? 60) / 100 : 1;
      this.yaw -= this.mouse.dx * sens * k; this.pitch -= this.mouse.dy * sens * k;
      this.pitch = clamp(this.pitch, -1.25, 1.1);
    }
    this.mouse.dx = this.mouse.dy = 0;

    this.frame++;
    if (!this.dead) this.simulate(dt);
    else this.ledge = null;
    if (!this.dead && this.keysEnabled && GUNS[this.gun]?.auto && this.keys.has(settings.binds.attack) && !this.wheel.open) this.fire(true);
    if (!this.ragdolls.has(this.me)) this.me.root.position.copy(this.pos);
    this.me.update(dt, Math.hypot(this.vel.x, this.vel.z));
    this.updateRemotes(dt);
    this.stepRagdolls(dt);
    this.fx.update(dt);
    // la musique de danse s'arrête dès que l'emote s'arrête
    if (this.danceStop && !this.me.emoting) { this.danceStop(); this.danceStop = null; }
    for (const r of this.remotes.values()) if (r.danceStop && !r.char.emoting) { r.danceStop(); r.danceStop = null; }
    const tt = performance.now() / 1000;
    for (const m of this.pickups.values()) { m.rotation.y = tt * 1.5 + m.userData.phase; m.position.y = m.userData.y + 0.45 + Math.sin(tt * 2.5 + m.userData.phase) * 0.08; }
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
    const crouchKey = settings.crouchMode === "toggle" ? this.crouchOn : this.isDown("crouch");
    const wantCrouch = (crouchKey || this.slide) && this.onGround && !this.climb && !this.mantle;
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
    if (settings.sprintMode === "toggle" && (!moving || iz <= 0 || this.aiming)) this.sprintOn = false;
    const sprintKey = settings.sprintMode === "toggle" ? this.sprintOn : this.isDown("sprint");
    const canSprint = sprintKey && moving && iz > 0 && !this.aiming && !this.crouching && !this.exhausted && this.stamina > 0 && !this.heal;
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
        const t = (performance.now() - this.heal.start) / 1000, T = HEALS[this.heal.kind].time;
        this.dom.healFill.style.width = Math.min(100, t / T * 100) + "%";
        if (Math.floor(t / 1.9) !== Math.floor((t - dt) / 1.9) && t < T - 0.5) audio.play("bandage", { vol: 0.5 });
        if (t >= T) { this.room.send("heal:finish"); this.heal = null; this.me.setHealing(""); this.dom.healBar.classList.add("hidden"); }
      }
    }
    if (this.reloadT > 0) {
      const g = this.gun, now = performance.now();
      if (!g) { this.reloadT = 0; this.me.setReload(-1); }
      else if (now >= this.reloadEnd) { this.reloadT = 0; this.mags[g] = GUNS[g].mag; this.me.setReload(-1); this.renderHotbar(); }
      else { const k = 1 - (this.reloadEnd - now) / (GUNS[g].reload * 1000); this.me.setReload(k); const f = document.getElementById("reloadFill"); if (f) f.style.width = (k * 100).toFixed(0) + "%"; }
    }
    this.bloom = Math.max(0, this.bloom - dt * 0.12);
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
    this.me.setAiming((this.aiming || this.faceT > 0) && !!this.gun);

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
    else if (this.heal) anim = this.crouching ? "healcrouch" : "heal";
    else if (this.crouching) anim = hs > 0.4 ? "crouchwalk" : "crouch";
    else if (hs > 0.4) anim = this.aiming ? "aim" : sprinting ? "sprint" : hs < 3.5 ? "walk" : "run";
    else if (this.aiming) anim = "aim";
    this.anim = anim;
    if (anim !== "emote") this.me.setState(anim === "healcrouch" ? "crouch" : anim === "heal" ? "idle" : anim);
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
    let groundY = this.baseGround(p.x, prevY, p.z), mat = "asphalt";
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
    const now = performance.now(), renderT = now - INTERP_MS;
    this.projM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.projM);
    const sphere = this.sphere ??= new THREE.Sphere(new THREE.Vector3(), 1.4);
    for (const r of this.remotes.values()) {
      const root = r.char.root, ragging = this.ragdolls.has(r.char);
      if (!ragging) {
        // interpolation entre deux positions reçues (affichées 110 ms dans le passé) ; extrapolation courte si un paquet manque
        const S = r.snaps; let a = S[0], b = S[S.length - 1];
        for (let i = S.length - 1; i > 0; i--) if (S[i - 1].t <= renderT) { a = S[i - 1]; b = S[i]; break; }
        let k = b.t > a.t ? (renderT - a.t) / (b.t - a.t) : 1; k = clamp(k, 0, 1.6);
        const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
        if (root.position.distanceToSquared(this.v1.set(x, y, z)) > 64) root.position.set(x, y, z);
        else root.position.lerp(this.v1, Math.min(1, dt * 25));
        let d = b.ry - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * Math.min(1, dt * 15);
      }
      const moved = Math.hypot(root.position.x - r.last.x, root.position.z - r.last.z);
      r.last.copy(root.position);
      // hors de l'écran : on ne calcule pas le squelette (gros gain de FPS)
      sphere.center.set(root.position.x, root.position.y + 1, root.position.z);
      const visible = ragging || this.frustum.intersectsSphere(sphere);
      root.visible = visible;
      if (visible || this.frame % 15 === 0) r.char.update(dt, moved / Math.max(dt, 1e-3));
      const a = r.state.anim;
      if (!r.state.dead && ["walk", "run", "sprint", "aim", "crouchwalk"].includes(a)) {
        r.stepDist += moved;
        const stride = a === "sprint" ? 2.4 : a === "crouchwalk" ? 1.1 : 1.9;
        if (r.stepDist > stride) {
          r.stepDist = 0; const s = this.spatial(root.position);
          if (s.vol > 0.02) audio.play("step", { ...s, vol: s.vol * 0.75, mat: this.groundAt(root.position).mat, run: a === "sprint" || a === "run", crouch: a === "crouchwalk" });
        }
      }
      // étiquette de nom
      const head = this.v2.copy(root.position); head.y += a === "crouch" || a === "crouchwalk" || a === "healcrouch" ? 1.6 : 2.05;
      const dist = head.distanceTo(this.camera.position);
      head.project(this.camera);
      const show = visible && head.z < 1 && dist < 45 && !r.state.dead;
      if (r.tagShown !== show) { r.tag.style.display = show ? "" : "none"; r.tagShown = show; }
      if (show) {
        r.tag.style.transform = `translate(${((head.x * 0.5 + 0.5) * innerWidth).toFixed(0)}px, ${((-head.y * 0.5 + 0.5) * innerHeight).toFixed(0)}px) translate(-50%, -100%)`;
        r.tag.style.opacity = Math.max(0.35, 1 - dist / 45).toFixed(2);
      }
    }
  }

  updateCamera(dt) {
    const cam = this.camera, rag = this.ragdolls.get(this.me);
    const sprinting = this.anim === "sprint", hs = Math.hypot(this.vel.x, this.vel.z);
    const targetDist = rag ? 4.2 : this.aiming ? 1.5 : this.crouching ? 2.8 : 3.3, shoulder = rag ? 0 : this.aiming ? 0.62 : 0.55;
    const targetFov = this.aiming ? settings.fov * (this.gun === "shotgun" ? 0.75 : this.gun ? 0.55 : 0.62) : settings.fov + (sprinting ? 8 : this.slide ? 12 : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 10);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }

    // Pivot : la tête, ou le corps en ragdoll
    const headY = this.slide ? 0.85 : this.crouching ? 1.08 : 1.55;
    const tgt = rag ? rag.P[0].clone().add(new THREE.Vector3(0, 0.5, 0)) : new THREE.Vector3(this.pos.x, this.pos.y + headY, this.pos.z);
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
    const sh = this.trauma * this.trauma * (settings.cameraShake / 100) * (this.aiming ? 0.3 : 1), t = this.shakeT;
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
    if (this.pos.y > -0.5 && cam.position.y < 0.2 && !this.world.inHole(cam.position.x, cam.position.z)) cam.position.y = 0.2;
    cam.rotation.set(pitch, yaw + Math.PI, this.kick.roll + shRoll + bobRoll, "YXZ");

    // ombres qui suivent le joueur
    const sun = this.world.sun; sun.target.position.set(pv.x, 0, pv.z);
    sun.position.copy(sun.target.position).add(this.world.sunOffset);
  }

  updateHud(dt) {
    this.dom.st.style.width = this.stamina + "%";
    this.dom.stWrap.classList.toggle("exhausted", this.exhausted);
    this.dom.cross.classList.toggle("aim", this.aiming && !this.gun);
    // Viseur = dispersion réelle des balles (s'écarte en courant, en sautant, en tirant…)
    const g = this.gun;
    this.dom.cross.classList.toggle("gun", !!g); this.dom.cross.classList.toggle("shotgun", g === "shotgun");
    if (g) {
      const spread = this.currentSpread(), fovR = THREE.MathUtils.degToRad(this.camera.fov) / 2;
      const gap = Math.max(3, Math.tan(spread) / Math.tan(fovR) * innerHeight / 2);
      if (Math.abs(gap - (this.lastGap || 0)) > 0.3) { this.lastGap = gap; this.dom.cross.style.setProperty("--gap", gap.toFixed(1) + "px"); }
    }
    // Invite d'escalade
    const L = this.ledge, p = this.dom.prompt;
    if (L && !this.climb && !this.mantle && !this.dead) {
      p.classList.remove("hidden"); p.classList.toggle("tired", !L.ok);
      const label = L.vault ? "Enjamber" : L.h <= VAULT_MAX ? "Monter" : "Escalader";
      const html = `<kbd>${keyLabel(settings.binds.jump)}</kbd> ${label}`;
      if (p.innerHTML !== html) p.innerHTML = html;
    } else p.classList.add("hidden");
    // Objet au sol qu'on ne peut pas prendre : on dit pourquoi (au lieu d'avoir l'impression d'un bug)
    if (this.frame % 10 === 0) {
      let why = "";
      for (const pk of this.room.state.pickups.values()) {
        if (Math.hypot(pk.x - this.pos.x, pk.z - this.pos.z) > 1.6 || Math.abs(pk.y - this.pos.y) > 1.6) continue;
        if (pk.kind === "bandage" && this.bandages >= 5) why = "Bandages au maximum (5)";
        else if (pk.kind === "kit" && this.kits >= 2) why = "Kits de soin au maximum (2)";
        else if (GUNS[pk.kind] && this.primary === pk.kind) why = `Tu as déjà ${pk.kind === "ar" ? "un fusil d'assaut" : "un pompe"}`;
        if (why) break;
      }
      // arme au sol alors qu'on en a déjà une : on demande avant de remplacer (pas d'échange accidentel en plein combat)
      this.swapTarget = null;
      if (this.primary && !this.dead) for (const [id, pk] of this.room.state.pickups) {
        if (!GUNS[pk.kind] || pk.kind === this.primary || Math.hypot(pk.x - this.pos.x, pk.z - this.pos.z) > 1.6 || Math.abs(pk.y - this.pos.y) > 1.0) continue;
        this.swapTarget = id; why = `<kbd>${keyLabel(settings.binds.interact)}</kbd> Remplacer ${GUNS[this.primary].name} par ${GUNS[pk.kind].name} ?`; break;
      }
      const pw = this.dom.pickupWhy ??= document.getElementById("pickupWhy");
      if (pw.innerHTML !== why) { pw.innerHTML = why; pw.classList.toggle("hidden", !why); pw.classList.toggle("swap", !!this.swapTarget); }
    }
    // Peu de vie : battements de cœur + image désaturée
    const low = !this.dead && this.hp <= 35;
    if (low) { this.heartT -= dt; if (this.heartT <= 0) { this.heartT = 0.55 + this.hp / 60; audio.play("heartbeat", { vol: 0.8 }); } }
    const sat = this.dead ? 0.25 : low ? 0.45 + this.hp / 70 : 1;
    const filter = sat < 0.99 ? `saturate(${sat.toFixed(2)})` : "";
    if (this.dom.canvas.style.filter !== filter) this.dom.canvas.style.filter = filter;
  }

  /** Tableau des scores (touche Tab maintenue). */
  renderScore() {
    const rows = [...this.room.state.players.entries()].map(([sid, p]) => ({ sid, p })).sort((a, b) => b.p.kills - a.p.kills || a.p.deaths - b.p.deaths);
    const esc = t => String(t).replace(/[<>&]/g, "");
    this.dom.scoreBody.innerHTML = rows.map(({ sid, p }, i) => {
      const kd = (p.kills / Math.max(1, p.deaths)).toFixed(2), acc = p.shots ? Math.round(p.hits / p.shots * 100) + "%" : "—";
      return `<tr class="${sid === this.sid ? "me" : ""} ${p.dead ? "dead" : ""}"><td>${i + 1}</td><td class="sn">${esc(p.name)}</td><td><b>${p.kills}</b></td><td>${p.deaths}</td><td>${kd}</td>
        <td>${p.dmgDealt}</td><td>${p.dmgTaken}</td><td>${p.bestStreak}${p.streak >= 2 ? ` <span class="muted">(${p.streak})</span>` : ""}</td><td>${p.headshots}</td><td>${acc}</td><td>${p.healsUsed}</td></tr>`;
    }).join("");
    clearTimeout(this.scoreTimer);
    if (!this.dom.score.classList.contains("hidden") || this.keys.has(settings.binds.scoreboard)) this.scoreTimer = setTimeout(() => this.renderScore(), 500);
  }

  renderHints() {
    const b = settings.binds, row = (txt, ...codes) => `<div>${codes.map(c => `<kbd>${keyLabel(c)}</kbd>`).join("")}<span>${txt}</span></div>`;
    this.dom.hints.innerHTML = `<div class="hints-title">COMMANDES</div>` +
      row("Se déplacer", b.forward, b.left, b.back, b.right) + row("Sprint", b.sprint) + row("Sauter (en l'air contre un rebord : escalader)", b.jump) +
      row("S'accroupir (en sprint : glissade)", b.crouch) + row("Viser", b.aim) + row("Frapper / tirer / utiliser", b.attack) +
      row("Inventaire", b.slot1, b.slot2, b.slot3, b.slot4, b.slot5) + row("Recharger", b.reload) + row("Se soigner (direct)", b.heal) + row("Tableau des scores", b.scoreboard) + row("Emotes", b.emote) + row("Plein écran", "F11");
  }

  sendState(force) {
    this.sendT = 0;
    if (this.dead && !force) return;
    this.room.send("state", { ts: Math.floor(performance.now()) >>> 0, x: +this.pos.x.toFixed(3), y: +this.pos.y.toFixed(3), z: +this.pos.z.toFixed(3), ry: +this.me.root.rotation.y.toFixed(3), pitch: +this.pitch.toFixed(2), anim: this.anim });
  }

  render() { this.renderer.render(this.scene, this.camera); }

  dispose() {
    for (const [ev, fn] of Object.entries(this.handlers)) window.removeEventListener(ev, fn);
    this.danceStop?.(); for (const r of this.remotes.values()) { r.danceStop?.(); r.char.dispose(); r.tag.remove(); }
    this.remotes.clear(); this.ragdolls.clear(); this.me.dispose(); this.fx.clear();
    for (const m of this.pickups.values()) m.removeFromParent(); this.pickups.clear();
    this.dom.healBar.classList.add("hidden");
    this.dom.feed.innerHTML = ""; this.dom.death.classList.add("hidden"); this.dom.prompt.classList.add("hidden");
    this.dom.canvas.style.filter = ""; this.dom.vignette.style.opacity = "0";
    this.dom.healBar.classList.add("hidden"); this.dom.score.classList.add("hidden"); clearTimeout(this.scoreTimer);
    for (const m of this.pickups.values()) m.removeFromParent(); this.pickups.clear();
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
