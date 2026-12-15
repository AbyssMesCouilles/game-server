// Moteur audio : effets sonores et musique générés en direct (Web Audio), aucun fichier.
// Les sons pourront être remplacés plus tard par de vrais fichiers .ogg/.mp3.
import { settings, onSettingsChange } from "./settings.js";

class AudioEngine {
  ctx = null;
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    this.master.connect(this.comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.music);
    // Réverb simple pour la musique (convolution sur bruit décroissant)
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this.impulse(2.4, 2.5);
    const wet = ctx.createGain(); wet.gain.value = 0.35; this.reverb.connect(wet).connect(this.musicBus);
    // Bruit blanc réutilisable
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.applyVolumes();
    onSettingsChange(() => this.applyVolumes());
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = x => Math.pow(x / 100, 1.6);
    this.master.gain.setTargetAtTime(v(settings.volMaster), t, 0.05);
    this.sfx.gain.setTargetAtTime(v(settings.volSfx), t, 0.05);
    this.music.gain.setTargetAtTime(v(settings.volMusic) * 0.8, t, 0.05);
  }

  impulse(sec, decay) {
    const ctx = this.ctx, len = ctx.sampleRate * sec, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return buf;
  }

  // ---------- briques de base ----------
  env(gainNode, t, a, peak, dur) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(peak, t + a); g.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  out(vol = 1, pan = 0) {
    const g = this.ctx.createGain(); g.gain.value = vol;
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(this.sfx); }
    else g.connect(this.sfx);
    return g;
  }
  tone({ type = "sine", f0, f1 = f0, dur = 0.1, vol = 0.2, a = 0.005, dest, delay = 0 }) {
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, vol, dur); o.connect(g).connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  noise({ dur = 0.1, vol = 0.2, type = "lowpass", f0 = 1000, f1 = f0, q = 1, a = 0.003, dest, delay = 0 }) {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, vol, dur); s.connect(f).connect(g).connect(dest || this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  /** Joue un effet. opts.vol (0-1), opts.pan (-1..1), opts.mat (asphalt|metal|wood|concrete), opts.k (intensité 0-1). */
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const vol = opts.vol ?? 1; if (vol < 0.01) return;
    const dest = this.out(vol, opts.pan || 0), r = (a, b) => a + Math.random() * (b - a);
    const mat = opts.mat || "asphalt", k = Math.max(0, Math.min(1, opts.k ?? 0.5));
    switch (name) {
      case "hover": this.tone({ f0: 2200, dur: 0.035, vol: 0.035, dest }); break;
      case "click":
        this.tone({ type: "triangle", f0: 1100, f1: 700, dur: 0.07, vol: 0.18, dest });
        this.noise({ dur: 0.02, vol: 0.08, type: "highpass", f0: 4000, dest }); break;
      case "back": this.tone({ type: "triangle", f0: 700, f1: 420, dur: 0.08, vol: 0.15, dest }); break;
      case "error":
        this.tone({ type: "square", f0: 220, dur: 0.09, vol: 0.06, dest });
        this.tone({ type: "square", f0: 175, dur: 0.14, vol: 0.06, dest, delay: 0.1 }); break;
      case "notify":
        this.tone({ f0: 880, dur: 0.5, vol: 0.12, dest }); this.tone({ f0: 1318, dur: 0.6, vol: 0.1, dest, delay: 0.09 }); break;
      case "open": this.noise({ dur: 0.22, vol: 0.12, type: "bandpass", f0: 500, f1: 2600, q: 2, a: 0.05, dest }); break;
      case "close": this.noise({ dur: 0.2, vol: 0.1, type: "bandpass", f0: 2400, f1: 500, q: 2, a: 0.04, dest }); break;
      case "play":
        this.tone({ type: "sawtooth", f0: 110, f1: 220, dur: 0.5, vol: 0.08, a: 0.02, dest });
        this.noise({ dur: 0.6, vol: 0.15, type: "bandpass", f0: 300, f1: 3000, q: 1.5, a: 0.2, dest }); break;

      // ---- Pas : marche / course / accroupi, selon la surface ----
      case "step": { // pas : talon sourd + frottement doux, sans "clic" aigu
        const g = (opts.run ? 1.1 : 0.7) * (opts.crouch ? 0.45 : 1);
        this.footstep(mat, g, dest);
        break;
      }
      case "jump":
        this.surface(mat, 0.9, dest, false);
        this.noise({ dur: 0.2, vol: 0.1, type: "bandpass", f0: 400, f1: 1300, q: 1, a: 0.03, dest });   // vêtements
        this.tone({ f0: 210, f1: 150, dur: 0.12, vol: 0.04, dest, delay: 0.02 });                       // souffle
        break;
      case "land":
        this.surface(mat, 0.8 + k * 1.6, dest, true);
        this.noise({ dur: 0.15, vol: 0.08 * (0.5 + k), type: "bandpass", f0: 700, q: 0.8, a: 0.01, dest });   // vêtements
        if (k > 0.6) this.tone({ f0: 140, f1: 90, dur: 0.18, vol: 0.06, dest, delay: 0.05 });                 // "hmpf"
        break;
      case "crouch": this.noise({ dur: 0.22, vol: 0.06, type: "bandpass", f0: r(900, 1400), q: 1.2, a: 0.04, dest }); break;
      case "grab": // main qui attrape un rebord
        this.noise({ dur: 0.04, vol: 0.2, type: "highpass", f0: 1500, dest });
        this.surface(mat, 0.7, dest, false); break;
      case "climb":
        this.noise({ dur: 0.12, vol: 0.1, type: "bandpass", f0: r(700, 1100), q: 3, dest });
        if (mat === "metal") this.tone({ type: "triangle", f0: r(260, 340), dur: 0.18, vol: 0.05, dest }); break;
      case "mantle":
        this.noise({ dur: 0.25, vol: 0.16, type: "bandpass", f0: 300, f1: 1400, q: 1, a: 0.03, dest });
        this.tone({ f0: 180, f1: 120, dur: 0.15, vol: 0.05, dest, delay: 0.05 });
        this.surface(mat, 1.0, dest, false, 0.22); break;

      // ---- Combat ----
      case "swing": {
        const f = r(320, 420);
        this.noise({ dur: 0.17, vol: 0.22, type: "bandpass", f0: f, f1: f * 4.5, q: 1.8, a: 0.04, dest });
        this.tone({ f0: 190, f1: 140, dur: 0.08, vol: 0.04, dest }); break;
      }
      case "hit": // coup qui touche un corps
        this.tone({ f0: r(130, 160), f1: 45, dur: 0.16, vol: 0.5, dest });
        this.noise({ dur: 0.05, vol: 0.4, type: "bandpass", f0: r(1200, 1800), q: 1.2, dest });
        this.noise({ dur: 0.12, vol: 0.25, type: "lowpass", f0: 900, f1: 200, dest, delay: 0.01 }); break;
      case "hitMetal": // coup de poing sur un bidon
        for (const f of [320, 517, 811]) this.tone({ type: "triangle", f0: f * r(0.97, 1.03), dur: 0.5, vol: 0.06, dest });
        this.noise({ dur: 0.05, vol: 0.3, type: "highpass", f0: 2000, dest }); break;
      case "hitmarker": this.tone({ type: "triangle", f0: 2600, dur: 0.05, vol: 0.12, dest }); break;
      case "hurt":
        this.tone({ f0: 120, f1: 50, dur: 0.22, vol: 0.45, dest });
        this.noise({ dur: 0.25, vol: 0.18, type: "lowpass", f0: 700, f1: 120, dest });
        this.tone({ type: "sawtooth", f0: 260, f1: 180, dur: 0.18, vol: 0.03, dest, delay: 0.03 }); break;
      case "heartbeat":
        this.tone({ f0: 60, f1: 40, dur: 0.14, vol: 0.5, dest }); this.tone({ f0: 55, f1: 38, dur: 0.16, vol: 0.38, dest, delay: 0.22 }); break;
      case "kill":
        this.tone({ type: "triangle", f0: 660, dur: 0.12, vol: 0.12, dest });
        this.tone({ type: "triangle", f0: 990, dur: 0.25, vol: 0.12, dest, delay: 0.1 }); break;
      case "death":
        this.tone({ type: "sawtooth", f0: 220, f1: 40, dur: 1.0, vol: 0.1, a: 0.01, dest });
        this.noise({ dur: 0.9, vol: 0.16, type: "lowpass", f0: 1200, f1: 80, dest }); break;

      // ---- Corps propulsé (ragdoll) ----
      case "body": // le corps tape une surface
        this.surface(mat, 0.6 + k * 1.4, dest, true);
        this.tone({ f0: 95, f1: 45, dur: 0.18, vol: 0.25 * (0.4 + k), dest }); break;
      case "bigImpact": { // impact exagéré sur un conteneur : "il prend cher"
        const rv = this.sfxReverb();
        this.tone({ f0: 70, f1: 30, dur: 0.6, vol: 0.9, dest });
        for (const f of [88, 141, 209, 317, 466]) this.tone({ type: "triangle", f0: f * r(0.97, 1.03), dur: r(1.0, 1.8), vol: 0.09, dest: rv, a: 0.003 });
        this.noise({ dur: 0.25, vol: 0.6, type: "lowpass", f0: 3000, f1: 200, dest });
        this.noise({ dur: 0.4, vol: 0.25, type: "bandpass", f0: 2200, q: 6, dest: rv, delay: 0.02 });
        break;
      }
      case "whoosh": this.noise({ dur: 0.45, vol: 0.2, type: "bandpass", f0: 250, f1: 1800, q: 1.5, a: 0.1, dest }); break;

      // ---- Explosion ----
      case "explosion": {
        const rv = this.sfxReverb();
        this.tone({ f0: 55, f1: 22, dur: 1.6, vol: 1.0, dest, a: 0.002 });                     // sub
        this.noise({ dur: 2.6, vol: 0.9, type: "lowpass", f0: 2400, f1: 60, a: 0.002, dest });  // souffle
        this.noise({ dur: 2.0, vol: 0.5, type: "lowpass", f0: 1500, f1: 80, dest: rv });
        this.noise({ dur: 0.08, vol: 0.8, type: "highpass", f0: 1500, dest });                  // claquement
        for (let i = 0; i < 14; i++) this.noise({ dur: r(0.02, 0.06), vol: r(0.05, 0.15), type: "bandpass", f0: r(1500, 5000), q: 2, dest, delay: r(0.1, 1.2) }); // crépitements
        break;
      }
      case "debris":
        for (let i = 0; i < 6; i++) {
          const m = Math.random() < 0.5 ? "wood" : "concrete";
          this.surface(m, r(0.3, 0.7), dest, false, r(0.4, 1.6));
        }
        break;
      case "propBreak": // caisse / barrière qui éclate
        this.noise({ dur: 0.3, vol: 0.4, type: "bandpass", f0: r(500, 900), q: 1.5, dest });
        for (let i = 0; i < 4; i++) this.noise({ dur: 0.04, vol: 0.2, type: "bandpass", f0: r(800, 2000), q: 4, dest, delay: r(0, 0.15) });
        break;

      // ---- Coups de poing selon la surface touchée ----
      case "punchSurface":
        if (mat === "metal") { this.tone({ f0: r(80, 100), f1: 50, dur: 0.35, vol: 0.4, dest }); this.tone({ type: "triangle", f0: r(180, 260), dur: 0.5, vol: 0.06, dest }); this.noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: 1500, q: 2, dest }); }
        else if (mat === "wood") { this.tone({ f0: r(150, 190), f1: 90, dur: 0.12, vol: 0.4, dest }); this.noise({ dur: 0.08, vol: 0.3, type: "bandpass", f0: r(600, 900), q: 3, dest }); }
        else if (mat === "concrete") { this.tone({ f0: 110, f1: 50, dur: 0.1, vol: 0.4, dest }); this.noise({ dur: 0.06, vol: 0.35, type: "lowpass", f0: 1800, f1: 400, dest }); this.noise({ dur: 0.15, vol: 0.06, type: "highpass", f0: 3000, dest, delay: 0.03 }); }
        else if (mat === "barrel") { for (const f of [320, 517, 811]) this.tone({ type: "triangle", f0: f * r(0.97, 1.03), dur: 0.5, vol: 0.06, dest }); this.tone({ f0: 90, f1: 60, dur: 0.3, vol: 0.3, dest }); }
        break;

      // ---- Pistolet ----
      case "gunshot": {
        const rv = this.sfxReverb(), far = opts.far ? 0.5 : 1;
        if (opts.w === "shotgun") { // pompe : énorme détonation grave
          this.noise({ dur: 0.12, vol: 1.0 * far, type: "highpass", f0: 600, a: 0.001, dest });
          this.noise({ dur: 0.45, vol: 0.9, type: "lowpass", f0: 2500, f1: 150, a: 0.001, dest });
          this.tone({ f0: 110, f1: 35, dur: 0.35, vol: 0.9, dest, a: 0.001 });
          this.noise({ dur: 1.4, vol: 0.35, type: "lowpass", f0: 1200, f1: 150, dest: rv });
          if (!opts.far) { this.noise({ dur: 0.06, vol: 0.25, type: "bandpass", f0: 1400, q: 4, dest, delay: 0.45 }); this.noise({ dur: 0.06, vol: 0.25, type: "bandpass", f0: 1100, q: 4, dest, delay: 0.6 }); } // pompe
          break;
        }
        if (opts.w === "ar") { // fusil : claquement sec et court
          this.noise({ dur: 0.07, vol: 0.75 * far, type: "highpass", f0: 1200, a: 0.001, dest });
          this.noise({ dur: 0.16, vol: 0.55, type: "lowpass", f0: 4000, f1: 400, a: 0.001, dest });
          this.tone({ f0: 180, f1: 60, dur: 0.12, vol: 0.55, dest, a: 0.001 });
          this.noise({ dur: 0.5, vol: 0.15, type: "lowpass", f0: 1800, f1: 250, dest: rv });
          break;
        }
        this.noise({ dur: 0.09, vol: 0.9 * far, type: "highpass", f0: 900, a: 0.001, dest });
        this.noise({ dur: 0.25, vol: 0.7, type: "lowpass", f0: 3500, f1: 300, a: 0.001, dest });
        this.tone({ f0: 160, f1: 45, dur: 0.18, vol: 0.7, dest, a: 0.001 });
        this.noise({ dur: 0.9, vol: 0.25, type: "lowpass", f0: 1500, f1: 200, dest: rv });
        if (!opts.far) this.tone({ type: "triangle", f0: r(3800, 4400), dur: 0.08, vol: 0.03, dest, delay: 0.35 }); // douille
        break;
      }
      case "dryfire": this.noise({ dur: 0.03, vol: 0.2, type: "bandpass", f0: 2500, q: 4, dest }); break;
      case "reload":
        if (opts.w === "shotgun") { for (let i = 0; i < 5; i++) { this.noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: 1500, q: 5, dest, delay: 0.3 + i * 0.38 }); this.tone({ type: "triangle", f0: 700, dur: 0.05, vol: 0.05, dest, delay: 0.32 + i * 0.38 }); } break; }
        if (opts.w === "ar") { this.noise({ dur: 0.06, vol: 0.25, type: "bandpass", f0: 1600, q: 4, dest }); this.noise({ dur: 0.08, vol: 0.3, type: "bandpass", f0: 1100, q: 4, dest, delay: 0.9 }); this.noise({ dur: 0.06, vol: 0.35, type: "bandpass", f0: 2400, q: 6, dest, delay: 1.6 }); break; }
        this.noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: 1800, q: 5, dest });
        this.noise({ dur: 0.06, vol: 0.25, type: "bandpass", f0: 1200, q: 5, dest, delay: 0.55 });
        this.tone({ type: "triangle", f0: 900, dur: 0.05, vol: 0.06, dest, delay: 0.55 });
        this.noise({ dur: 0.05, vol: 0.3, type: "bandpass", f0: 2200, q: 6, dest, delay: 1.05 }); break;
      case "equip": this.noise({ dur: 0.08, vol: 0.15, type: "bandpass", f0: 1600, q: 3, dest }); this.tone({ type: "triangle", f0: 700, dur: 0.05, vol: 0.05, dest, delay: 0.06 }); break;
      case "impact": // balle qui touche le décor
        if (mat === "metal") { this.tone({ type: "triangle", f0: r(1800, 2600), f1: r(900, 1400), dur: 0.25, vol: 0.12, dest }); this.noise({ dur: 0.04, vol: 0.3, type: "highpass", f0: 2500, dest }); }
        else if (mat === "wood") this.noise({ dur: 0.07, vol: 0.35, type: "bandpass", f0: r(700, 1000), q: 3, dest });
        else this.noise({ dur: 0.06, vol: 0.35, type: "bandpass", f0: r(1500, 2500), q: 1.5, dest });
        break;
      case "flesh":
        this.tone({ f0: r(120, 150), f1: 60, dur: 0.1, vol: 0.5, dest });
        this.noise({ dur: 0.06, vol: 0.35, type: "bandpass", f0: 900, q: 1.5, dest }); break;
      case "headshot":
        this.tone({ type: "triangle", f0: 1900, dur: 0.12, vol: 0.15, dest }); this.tone({ type: "triangle", f0: 2850, dur: 0.2, vol: 0.1, dest, delay: 0.05 }); break;

      // ---- Soin / objets / glissade ----
      case "bandage": for (let i = 0; i < 6; i++) this.noise({ dur: 0.18, vol: 0.08, type: "bandpass", f0: r(1500, 3000), q: 1.5, a: 0.06, dest, delay: i * 0.3 }); break;
      case "healed": this.tone({ f0: 520, f1: 780, dur: 0.3, vol: 0.12, dest }); this.tone({ f0: 1040, dur: 0.4, vol: 0.06, dest, delay: 0.12 }); break;
      case "pickup": this.tone({ type: "triangle", f0: 880, dur: 0.1, vol: 0.1, dest }); this.tone({ type: "triangle", f0: 1320, dur: 0.18, vol: 0.08, dest, delay: 0.08 }); break;
      case "slide":
        this.noise({ dur: 0.75, vol: 0.28, type: "bandpass", f0: mat === "metal" ? 1400 : 700, f1: 300, q: 1.2, a: 0.03, dest });
        this.noise({ dur: 0.3, vol: 0.12, type: "bandpass", f0: 500, f1: 1500, q: 1, a: 0.02, dest }); break;

      case "emote": this.tone({ f0: 660, f1: 990, dur: 0.15, vol: 0.12, dest }); this.tone({ f0: 1320, dur: 0.3, vol: 0.06, dest, delay: 0.08 }); break;
      case "wheel": this.tone({ type: "triangle", f0: 1500, dur: 0.03, vol: 0.06, dest }); break;
      case "spawn": this.noise({ dur: 0.7, vol: 0.12, type: "bandpass", f0: 2400, f1: 300, q: 2, a: 0.05, dest }); this.tone({ f0: 330, f1: 660, dur: 0.4, vol: 0.08, dest }); break;
    }
  }

  /** Son d'un contact avec une surface : g = force (0.3 léger … 2.5 violent), land = impact lourd. */
  surface(mat, g, dest, land, delay = 0) {
    const r = (a, b) => a + Math.random() * (b - a), d = delay;
    switch (mat) {
      case "metal": // conteneur : creux et résonnant
        this.tone({ f0: r(70, 90), f1: 45, dur: land ? 0.5 : 0.22, vol: 0.22 * g, dest, delay: d });
        this.tone({ type: "triangle", f0: r(160, 240), dur: land ? 0.6 : 0.25, vol: 0.05 * g, dest, delay: d });
        this.noise({ dur: 0.08, vol: 0.12 * g, type: "bandpass", f0: r(1800, 2800), q: 6, dest, delay: d });
        break;
      case "wood":
        this.tone({ f0: r(120, 150), f1: 80, dur: 0.1, vol: 0.2 * g, dest, delay: d });
        this.noise({ dur: 0.07, vol: 0.18 * g, type: "bandpass", f0: r(500, 900), q: 4, dest, delay: d });
        if (land) this.noise({ dur: 0.18, vol: 0.06 * g, type: "bandpass", f0: r(300, 500), q: 8, dest, delay: d + 0.04 }); // grincement
        break;
      case "concrete":
        this.tone({ f0: r(90, 110), f1: 50, dur: 0.08, vol: 0.2 * g, dest, delay: d });
        this.noise({ dur: 0.06, vol: 0.2 * g, type: "lowpass", f0: r(1200, 1600), f1: 300, dest, delay: d });
        break;
      default: // asphalte : sourd + gravillons
        this.tone({ f0: r(85, 105), f1: 48, dur: land ? 0.16 : 0.07, vol: 0.2 * g, dest, delay: d });
        this.noise({ dur: r(0.06, 0.09), vol: 0.2 * g, type: "lowpass", f0: r(600, 900), f1: 200, dest, delay: d });
        this.noise({ dur: 0.04, vol: 0.05 * g, type: "highpass", f0: r(3000, 5000), dest, delay: d + 0.01 });
    }
  }

  /** Musique de danse (emotes Disco / Robot) : boucle de 8 s. Retourne une fonction pour l'arrêter. */
  dance(style, opts = {}) {
    if (!this.ctx || this.ctx.state !== "running") return () => {};
    const dest = this.out(opts.vol ?? 0.9, opts.pan || 0), b = 60 / (style === "robot" ? 110 : 120), mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const bass = style === "robot" ? [33, 33, 36, 31] : [40, 40, 43, 45], lead = style === "robot" ? [69, 72, 76, 72] : [64, 67, 71, 74];
    for (let i = 0; i * b / 2 < 7.9; i++) {
      const t = i * b / 2, bar = Math.floor(i / 8) % 4;
      if (i % 2 === 0) this.tone({ f0: 150, f1: 45, dur: 0.18, vol: 0.45, dest, delay: t });                                   // grosse caisse
      else this.noise({ dur: 0.04, vol: 0.08, type: "highpass", f0: 7000, dest, delay: t });                                       // charleston
      if (i % 4 === 2) this.noise({ dur: 0.14, vol: 0.2, type: "bandpass", f0: style === "robot" ? 2500 : 1600, q: 1, dest, delay: t }); // clap
      this.tone({ type: style === "robot" ? "square" : "sawtooth", f0: mtof(bass[bar] + (i % 2 ? 12 : 0)), dur: b / 2.2, vol: 0.07, dest, delay: t }); // basse
      if (i % 2 === 0) this.tone({ type: style === "robot" ? "square" : "triangle", f0: mtof(lead[(i / 2) % 4] + (bar % 2 ? 5 : 0)), dur: b / 2, vol: 0.035, dest, delay: t }); // mélodie
    }
    return () => { try { dest.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); } catch {} };
  }

  /** Pas réaliste : un "pas" sourd (talon) puis la pointe, filtrés selon la surface. */
  footstep(mat, g, dest) {
    const r = (a, b) => a + Math.random() * (b - a);
    const lp = { metal: 900, wood: 1100, concrete: 1300, asphalt: 1000 }[mat] || 1000;
    // talon
    this.tone({ f0: r(70, 90), f1: 45, dur: 0.09, vol: 0.16 * g, dest });
    this.noise({ dur: 0.07, vol: 0.14 * g, type: "lowpass", f0: lp, f1: lp * 0.4, a: 0.006, dest });
    // pointe du pied, juste après
    this.noise({ dur: 0.06, vol: 0.07 * g, type: "lowpass", f0: lp * 0.8, f1: lp * 0.3, a: 0.008, dest, delay: r(0.06, 0.09) });
    if (mat === "metal") this.tone({ f0: r(110, 140), dur: 0.22, vol: 0.05 * g, dest });          // résonance creuse du conteneur
    if (mat === "wood") this.tone({ f0: r(170, 210), f1: 140, dur: 0.08, vol: 0.06 * g, dest });
  }

  sfxReverb() {
    if (!this.rv) { this.rv = this.ctx.createConvolver(); this.rv.buffer = this.impulse(2.8, 2.2); const g = this.ctx.createGain(); g.gain.value = 0.6; this.rv.connect(g).connect(this.sfx); }
    return this.rv;
  }

  // ---------- Musique du lobby (synthwave calme, générée) ----------
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(1, t, 0.8);
    if (this.timer) return;
    this.bpm = 92; this.step = 0; this.nextTime = this.ctx.currentTime + 0.1;
    this.musicDry = this.ctx.createGain(); this.musicDry.connect(this.musicBus);
    this.delay = this.ctx.createDelay(1); this.delay.delayTime.value = 60 / this.bpm * 0.75;
    const fb = this.ctx.createGain(); fb.gain.value = 0.35; const dl = this.ctx.createBiquadFilter(); dl.type = "lowpass"; dl.frequency.value = 2500;
    this.delay.connect(dl).connect(fb).connect(this.delay); dl.connect(this.musicBus);
    this.timer = setInterval(() => this.schedule(), 25);
  }
  stopMusic() {
    if (!this.ctx || !this.musicOn) return;
    this.musicOn = false;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setTargetAtTime(0, t, 0.6);
    setTimeout(() => { if (!this.musicOn) { clearInterval(this.timer); this.timer = null; } }, 4000);
  }
  schedule() {
    const spb = 60 / this.bpm / 4; // double-croche
    while (this.nextTime < this.ctx.currentTime + 0.15) { this.playStep(this.step, this.nextTime, spb); this.step++; this.nextTime += spb; }
  }
  playStep(step, t, spb) {
    const ctx = this.ctx, bar = Math.floor(step / 16) % 4, s = step % 16;
    // Am - F - C - G
    const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]];
    const ch = chords[bar], mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const voice = (type, freq, start, dur, vol, cutoff, dest = this.musicDry, attack = 0.01) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = type; o.frequency.value = freq; f.type = "lowpass"; f.frequency.value = cutoff;
      g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(vol, start + attack); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(f).connect(g); g.connect(dest); g.connect(this.reverb); o.start(start); o.stop(start + dur + 0.1);
    };
    if (s === 0) for (const n of ch) for (const det of [-7, 7]) { // nappe
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.value = mtof(n); o.detune.value = det; f.type = "lowpass"; f.frequency.value = 900;
      const dur = spb * 16;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018, t + 0.8); g.gain.setValueAtTime(0.018, t + dur - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
      o.connect(f).connect(g); g.connect(this.musicDry); g.connect(this.reverb); o.start(t); o.stop(t + dur + 0.5);
    }
    if (s % 4 === 0 || s === 14) voice("triangle", mtof(ch[0] - 24), t, spb * 3, 0.16, 400); // basse
    if (s % 2 === 0) { // arpège
      const seq = [0, 1, 2, 3, 2, 1, 3, 2], n = ch[seq[(s / 2) % 8]] + 12;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = mtof(n);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 1.8);
      o.connect(g); g.connect(this.musicDry); g.connect(this.delay); o.start(t); o.stop(t + spb * 2);
    }
    if (s === 0 || s === 8 || s === 10) { // kick doux
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
      g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(this.musicDry); o.start(t); o.stop(t + 0.35);
    }
    if (s === 4 || s === 12) this.noise({ dur: 0.18, vol: 0.05, type: "bandpass", f0: 1800, q: 0.8, dest: this.musicDry, delay: t - ctx.currentTime }); // snare
    if (s % 2 === 1) this.noise({ dur: 0.04, vol: s % 4 === 3 ? 0.025 : 0.015, type: "highpass", f0: 7000, dest: this.musicDry, delay: t - ctx.currentTime }); // hats
  }

  // ---------- Ambiance en jeu (vent léger) ----------
  startAmbience() {
    if (!this.ctx || this.amb) return;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = "lowpass"; f.frequency.value = 380; g.gain.value = 0;
    lfo.frequency.value = 0.08; lg.gain.value = 120; lfo.connect(lg).connect(f.frequency);
    s.connect(f).connect(g).connect(this.sfx); s.start(); lfo.start();
    g.gain.setTargetAtTime(0.06, this.ctx.currentTime, 1.5);
    this.amb = { s, g, lfo };
  }
  stopAmbience() {
    if (!this.amb) return;
    const { s, g, lfo } = this.amb; this.amb = null;
    g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    setTimeout(() => { s.stop(); lfo.stop(); }, 2000);
  }
}

export const audio = new AudioEngine();
