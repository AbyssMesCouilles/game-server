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

  /** Joue un effet. opts.vol (0-1) et opts.pan (-1..1) pour les sons 3D. */
  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const vol = opts.vol ?? 1; if (vol < 0.01) return;
    const dest = this.out(vol, opts.pan || 0), r = (a, b) => a + Math.random() * (b - a);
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
      case "step": {
        const metal = opts.metal;
        this.noise({ dur: r(0.06, 0.09), vol: metal ? 0.16 : 0.22, type: "lowpass", f0: r(500, 800), f1: 200, dest });
        this.tone({ f0: r(85, 110), f1: 50, dur: 0.07, vol: 0.18, dest });
        if (metal) { this.tone({ type: "triangle", f0: r(170, 240), dur: 0.18, vol: 0.05, dest }); this.noise({ dur: 0.12, vol: 0.06, type: "bandpass", f0: r(1800, 2600), q: 8, dest }); }
        break;
      }
      case "jump": this.noise({ dur: 0.18, vol: 0.12, type: "bandpass", f0: 400, f1: 1200, q: 1, a: 0.02, dest }); break;
      case "land":
        this.tone({ f0: 90, f1: 40, dur: 0.15, vol: 0.35, dest });
        this.noise({ dur: 0.12, vol: 0.25, type: "lowpass", f0: 900, f1: 200, dest });
        if (opts.metal) this.tone({ type: "triangle", f0: 150, dur: 0.4, vol: 0.08, dest }); break;
      case "climb":
        this.noise({ dur: 0.1, vol: 0.12, type: "bandpass", f0: r(700, 1100), q: 3, dest });
        if (opts.metal) this.tone({ type: "triangle", f0: r(260, 340), dur: 0.15, vol: 0.05, dest }); break;
      case "mantle":
        this.noise({ dur: 0.25, vol: 0.18, type: "bandpass", f0: 300, f1: 1400, q: 1, a: 0.03, dest });
        this.tone({ f0: 80, f1: 45, dur: 0.12, vol: 0.2, dest, delay: 0.2 }); break;
      case "swing": this.noise({ dur: 0.16, vol: 0.2, type: "bandpass", f0: 350, f1: 1700, q: 1.8, a: 0.04, dest }); break;
      case "hit":
        this.tone({ f0: 140, f1: 45, dur: 0.14, vol: 0.45, dest });
        this.noise({ dur: 0.06, vol: 0.35, type: "lowpass", f0: 2500, f1: 400, dest }); break;
      case "hitmarker": this.tone({ type: "triangle", f0: 2600, dur: 0.05, vol: 0.12, dest }); break;
      case "hurt":
        this.tone({ f0: 120, f1: 50, dur: 0.2, vol: 0.4, dest });
        this.noise({ dur: 0.25, vol: 0.15, type: "lowpass", f0: 600, f1: 120, dest }); break;
      case "kill":
        this.tone({ type: "triangle", f0: 660, dur: 0.12, vol: 0.12, dest });
        this.tone({ type: "triangle", f0: 990, dur: 0.25, vol: 0.12, dest, delay: 0.1 }); break;
      case "death":
        this.tone({ type: "sawtooth", f0: 220, f1: 40, dur: 1.0, vol: 0.12, a: 0.01, dest });
        this.noise({ dur: 0.9, vol: 0.18, type: "lowpass", f0: 1200, f1: 80, dest }); break;
      case "emote": this.tone({ f0: 660, f1: 990, dur: 0.15, vol: 0.12, dest }); this.tone({ f0: 1320, dur: 0.3, vol: 0.06, dest, delay: 0.08 }); break;
      case "wheel": this.tone({ type: "triangle", f0: 1500, dur: 0.03, vol: 0.06, dest }); break;
      case "spawn": this.noise({ dur: 0.7, vol: 0.12, type: "bandpass", f0: 2400, f1: 300, q: 2, a: 0.05, dest }); this.tone({ f0: 330, f1: 660, dur: 0.4, vol: 0.08, dest }); break;
    }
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
