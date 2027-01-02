import { groinkGroink } from "./sonsCochons.js";
import { sonEffet } from "./sonsEffetsCochons.js";
import { sonAttrape } from "./sonsAttrapeCochon.js";
import { joueDegaine, joueLacher, VOIX } from "./degaine.js";
import { SonsRendus } from "./sonsRendus.js";
import { ATELIER_EMOTES, atelierMusic } from "./sugarAtelierEmotes.js";
import { SPECTACLE_EMOTES, spectacleMusic } from "./sugarSpectacle.js";
import { V3_EMOTES, v3Music } from "./vague3/emotes.js";
import { DEMANDE_SONS } from "./demandeEmotes.js";
import { sweetSound, chocoLoop } from "./sweetSounds.js";
import { specialTracks, DROP } from "./specialTracks.js";
import { settings, onSettingsChange } from "./settings.js";
// emotes avec un vrai morceau (dans public/audio/emotes)
const FILE_EMOTES = {
  ...DEMANDE_SONS,
  ...Object.fromEntries(specialTracks.map(({ id, dur }) => [id, { url: "audio/emotes/" + id + ".webm", dur, sync: true }])),
  shootingstars: { url: "audio/emotes/shootingstars.mp3", loop: true, dur: 14.3 }, fukjerk: { url: "audio/emotes/fukjerk.mp3", dur: 22.8 },
  ifyouknow: { url: "audio/emotes/ifyouknow.webm", dur: 15.6 }, x2x4x8: { url: "audio/emotes/x2x4x8.webm", dur: 8.9 },
  longwayhome: { url: "audio/emotes/longwayhome.webm", dur: 22 }, check: { url: "audio/emotes/check.webm", dur: 30.4 } };

/** Attaques de la basse (50 valeurs/s) : impulsion à chaque coup (remontée brusque des graves), qui retombe en ~0,1 s.
 *  Le headbang de l'emote suit ces vrais coups (le morceau est syncopé : un tempo fixe tomberait à côté). */
function bassHits(env) {
  const hit = new Float32Array(env.length); let h = 0, wait = 0;
  for (let k = 0; k < env.length; k++) {
    const rise = env[k] - Math.max(env[k - 1] || 0, env[k - 2] || 0); h *= 0.84; wait--;
    if (rise > 0.08 && wait <= 0) { h = Math.max(h, Math.min(1, 0.3 + rise * 3)); wait = 9; } // au plus un coup toutes les 0,18 s
    hit[k] = h;
  }
  return hit;
}
function bassEnvelope(buf) {
  const data = buf.getChannelData(0), env = new Float32Array(Math.ceil(buf.duration * 50));
  const step = Math.max(1, Math.round(buf.sampleRate / 6000)), frames = buf.sampleRate / 50;
  let low = 0;
  for (let i = 0; i < data.length; i += step) {
    low += 0.1 * (data[i] - low);
    const k = Math.floor(i / frames);
    env[k] = Math.max(env[k], Math.min(1, Math.abs(low) * 1.6));
  }
  return env;
}

// ---------- Saison 1, troisième vague : un son par effet d'élimination ----------
/** Courbe de n valeurs : f reçoit l'avancement de 0 à 1. Calculées une fois pour toutes, relues à chaque son. */
const courbe = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const bosse = (t, t0, a, chute) => t < t0 ? 0 : t < t0 + a ? (t - t0) / a : Math.exp(-(t - t0 - a) / chute);
// Étoile de plus : la hauteur du son suit celle de la lueur (même courbe que l'image) et finit pile sur la note de l'allumage (1 763 Hz), sans trembler.
const MONTE_F = courbe(48, k => 440.75 * 2 ** (2 * (1 - (1 - k) ** 3)) * (1 + 0.012 * Math.sin(k * 34) * Math.min(1, (1 - k) * 2.5))), MONTE_V = courbe(48, k => 0.052 * Math.min(1, k * 6) * (0.45 + 0.55 * k) * Math.min(1, (1 - k) * 9));
// Largage : six voiles s'ouvrent l'une après l'autre, puis le vent les balance.
const VOILES = courbe(180, k => { let v = 0; for (let i = 0; i < 6; i++) v += [1, 0.62, 0.8, 0.5, 0.66, 0.44][i] * bosse(k * 0.6, 0.02 + i * 0.055, 0.007, 0.024); return 0.55 * v * Math.min(1, (1 - k) * 8); });
const VENT = courbe(48, k => 0.085 * Math.sin(Math.PI * k) ** 0.8 * (0.72 + 0.28 * Math.sin(k * 4.6 + 0.4)));
// Ba-dam tss : les deux cymbales vibrent en s'écartant, comme à l'écran.
const CYMBALE = courbe(260, k => { const t = k * 1.35; return 0.125 * (0.72 * Math.exp(-t * 7) + 0.42 * Math.exp(-t * 2.7)) * (1 + 0.32 * Math.exp(-t * 1.6) * Math.sin(t * 74)) * Math.min(1, t / 0.004) * Math.min(1, (1 - k) * 6); });
// Pfuiiit : le ballon siffle de plus en plus bas, dérape à chaque boucle, puis bafouille quand l'air manque.
const PFUIT = 1.29, FUITE_F = courbe(80, k => { const t = k * PFUIT; return 1500 * 2 ** (-1.75 * k ** 1.3) * (1 - 0.45 * Math.exp(-t * 38)) * (1 + 0.2 * Math.sin(t * 11.5) + 0.035 * Math.sin(t * 38)); });
const FUITE_V = courbe(320, k => { const t = k * PFUIT, creux = 0.22 + 0.7 * k ** 1.6, vibre = 0.5 + 0.5 * Math.cos(2 * Math.PI * (58 * t - 16.5 * t * t)); return Math.min(1, t / 0.012) * (1 - 0.45 * k) * (1 - creux * vibre) * Math.min(1, (1 - k) * 16); });
const SIFFLE = FUITE_V.map(v => v * 0.065), SOUFFLE = FUITE_V.map(v => v * 0.125);
// Dix sur dix : une petite salle applaudit, une centaine de claques tirées au hasard.
const BRAVO = (() => { const c = new Float32Array(560), D = 1.25, n = c.length; for (let i = 0; i < 95; i++) { const u = Math.random(), v = 0.4 + 0.6 * Math.random(); for (let j = Math.floor(u * (n - 12)), m = 0; m < 12; m++) c[j + m] += v * Math.exp(-m / 3.2); }
  return c.map((v, i) => { const k = i / (n - 1); return i && i < n - 1 ? 0.085 * Math.min(1.7, 0.2 + v) * Math.min(1, k * D / 0.22) * Math.min(1, (1 - k) * 1.9) ** 1.5 : 0; }); })();

/** Chaque son : ses gestes, [heure depuis le départ de l'effet (s), recette]. Les heures sont celles de vague3/effets.js.
 *  Un temps fort chargé est coupé en plusieurs gestes de même heure : montés séparément, entendus ensemble. */
export const SONS_KFX = {
  // le cachet claque (0,085), l'enveloppe se décolle (0,32), puis six coups d'aile en papier de plus en plus hauts et légers
  s1_retour: (A, d, r) => [
    [0.085, at => { A.tone({ f0: 185, f1: 58, dur: 0.17, vol: 0.4, a: 0.001, dest: d, at }); A.noise({ dur: 0.055, vol: 0.46, type: "bandpass", f0: r(880, 1020), q: 1.6, a: 0.0008, dest: d, at }); A.noise({ dur: 0.025, vol: 0.16, type: "highpass", f0: 2800, a: 0.0006, dest: d, at }); }],
    [0.31, at => A.noise({ dur: 0.2, vol: 0.17, type: "bandpass", f0: 1900, f1: 5200, q: 0.9, a: 0.07, dest: d, at })],
    ...[0, 1, 2, 3, 4, 5].map(i => [0.535 + i * 0.2856, at => {
      A.noise({ dur: 0.14, vol: 0.5 * (1 - i * 0.12), type: "bandpass", f0: 620 + i * 110, f1: 1250 + i * 190, q: 1.1, a: 0.045, dest: d, at });
      A.tone({ f0: 392 * 1.122 ** i, f1: 560 * 1.122 ** i, dur: 0.12, vol: 0.07 * (1 - i * 0.12), a: 0.04, dest: d, at });
    }]),
  ],
  // les points convergent, la lueur monte (0,28 à 0,84), l'étoile s'allume (0,85) et scintille deux fois (1,38 et 1,87)
  s1_etoiledeplus: (A, d, r) => { const h = r(0.985, 1.015); return [
    [0, at => A.noise({ dur: 0.29, vol: 0.038, type: "bandpass", f0: 900, f1: 4300, q: 1.4, a: 0.23, dest: d, at })],
    [0.28, at => A.shapedTone({ dur: 0.56, curve: MONTE_V, type: "triangle", fcurve: MONTE_F.map(v => v * h), dest: d, delay: at - A.ctx.currentTime })],
    ...[[[587, 0.046, 0.8], [1175, 0.044, 1.25]], [[1763, 0.03, 1], [2960, 0.015, 0.6]]].map(notes => [0.85, at => notes.forEach(([f, vol, dur]) => A.tone({ f0: f * h, dur, vol, a: 0.004, dest: d, at }))]),
    [0.85, at => A.noise({ dur: 0.35, vol: 0.021, type: "highpass", f0: 6500, a: 0.004, dest: d, at })],
    ...[[1.38, 3520], [1.87, 4435]].map(([t, f]) => [t, at => { A.tone({ f0: f * h, dur: 0.34, vol: 0.024, a: 0.006, dest: d, at }); A.tone({ f0: f * h * 1.498, dur: 0.18, vol: 0.011, a: 0.004, dest: d, at }); }]),
  ]; },
  // une gerbe d'air (0), six voiles qui s'ouvrent (dès 0,43), le vent, puis le colis touche le sol (2,02) et rebondit.
  // du carton, creux et sec, sans grave : il ne doit jamais passer pour un joueur qui atterrit
  s1_largage: (A, d, r) => [
    [0, at => { A.tone({ f0: 125, f1: 46, dur: 0.24, vol: 0.42, a: 0.002, dest: d, at }); A.noise({ dur: 0.38, vol: 0.4, type: "lowpass", f0: 1000, f1: 170, a: 0.008, dest: d, at }); }],
    [0.41, at => A.shapedNoise({ dur: 0.6, curve: VOILES, type: "bandpass", f0: r(560, 640), f1: 900, q: 0.8, dest: d, delay: at - A.ctx.currentTime })],
    [0.7, at => A.shapedNoise({ dur: 1.35, curve: VENT, type: "bandpass", f0: 820, f1: 380, q: 1.3, dest: d, delay: at - A.ctx.currentTime })],
    [2.02, at => { A.tone({ type: "triangle", f0: 330, f1: 225, dur: 0.07, vol: 0.1, a: 0.001, dest: d, at }); A.noise({ dur: 0.1, vol: 0.6, type: "bandpass", f0: r(1045, 1155), q: 0.9, a: 0.001, dest: d, at }); }],
    [2.15, at => { A.tone({ type: "triangle", f0: 380, f1: 280, dur: 0.045, vol: 0.04, a: 0.001, dest: d, at }); A.noise({ dur: 0.3, vol: 0.13, type: "bandpass", f0: 1500, f1: 480, q: 0.8, a: 0.012, dest: d, at }); }],
  ],
  // ba (0,07) : caisse claire ; dam (0,22) : plus grave et plus rond ; tss (0,40) : les cymbales
  s1_badamtss: (A, d, r) => { const h = r(0.97, 1.03); return [
    [0.07, at => { A.tone({ type: "triangle", f0: 245 * h, f1: 172 * h, dur: 0.1, vol: 0.27, a: 0.001, dest: d, at }); A.noise({ dur: 0.12, vol: 0.2, type: "bandpass", f0: 2100, q: 0.6, a: 0.0008, dest: d, at }); }],
    [0.22, at => { A.tone({ type: "triangle", f0: 172 * h, f1: 92 * h, dur: 0.22, vol: 0.4, a: 0.001, dest: d, at }); A.noise({ dur: 0.08, vol: 0.2, type: "bandpass", f0: 1150, q: 0.7, a: 0.0008, dest: d, at }); }],
    [0.4, at => { A.noise({ dur: 0.05, vol: 0.16, type: "bandpass", f0: 3400, q: 0.8, a: 0.0006, dest: d, at }); [3187, 4463].forEach(f => A.tone({ type: "square", f0: f * h, dur: 0.55, vol: 0.0075, a: 0.001, dest: d, at })); }],
    [0.4, at => A.shapedNoise({ dur: 1.35, curve: CYMBALE, type: "highpass", f0: 5400, q: 0.7, dest: d, delay: at - A.ctx.currentTime })],
  ]; },
  // le ballon se gonfle (0 à 0,26), file en sifflant (jusqu'à 1,55), se vide d'un « pt », puis retombe tout mou (2,53)
  s1_pfuit: (A, d, r) => { const h = r(0.93, 1.07), f = FUITE_F.map(v => v * h); return [
    [0, at => { A.noise({ dur: 0.25, vol: 0.1, type: "bandpass", f0: 420, f1: 1500, q: 1.2, a: 0.16, dest: d, at }); A.tone({ type: "triangle", f0: 210 * h, f1: 430 * h, dur: 0.24, vol: 0.05, a: 0.15, dest: d, at }); }],
    [0.26, at => A.shapedTone({ dur: PFUIT, curve: SIFFLE, type: "triangle", fcurve: f, dest: d, delay: at - A.ctx.currentTime })],
    [0.26, at => A.shapedNoise({ dur: PFUIT, curve: SOUFFLE, type: "bandpass", fcurve: f, q: 2.2, dest: d, delay: at - A.ctx.currentTime })],
    [1.55, at => A.tone({ f0: 290 * h, f1: 120 * h, dur: 0.06, vol: 0.13, a: 0.002, dest: d, at })],
    [2.52, at => A.noise({ dur: 0.09, vol: 0.2, type: "lowpass", f0: 620, f1: 240, a: 0.004, dest: d, at })],
  ]; },
  // trois pancartes se dressent (0,20, 0,35, 0,50) : deux fois la même note, la troisième plus haute ; la salle applaudit, tout redescend
  s1_dixsurdix: (A, d, r) => [
    ...[[0.2, 740, 0.052, 0.3], [0.35, 740, 0.052, 0.3], [0.5, 1109, 0.071, 0.9]].flatMap(([t, f, vol, dur]) => [[t, at => {
      A.noise({ dur: 0.035, vol: 0.183, type: "bandpass", f0: 1500, q: 2, a: 0.0008, dest: d, at }); A.tone({ type: "triangle", f0: 330, f1: 210, dur: 0.05, vol: 0.087, a: 0.001, dest: d, at });
    }], [t, at => {
      A.tone({ f0: f, dur, vol, a: 0.002, dest: d, at }); A.tone({ f0: f * 2.99, dur: dur * 0.4, vol: vol * 0.3, a: 0.001, dest: d, at });
    }]]),
    [0.56, at => A.shapedNoise({ dur: 1.25, curve: BRAVO, type: "bandpass", f0: r(1500, 1750), q: 0.7, dest: d, delay: at - A.ctx.currentTime })],
    [1.76, at => A.noise({ dur: 0.34, vol: 0.039, type: "bandpass", f0: 1300, f1: 330, q: 1.3, a: 0.09, dest: d, at })],
  ],
};

class AudioEngine {
  ctx = null;
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    this.master.connect(this.comp).connect(ctx.destination);
    this.sfxVol = ctx.createGain(); this.sfxVol.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.sfxVol); // bus de la partie en cours : jeté d'un bloc en la quittant (cutScene)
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

  /** Coupe / rétablit tout le son (fenêtre inactive, fermeture). */
  mute(on) { this.muted = !!on; this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = x => Math.pow(x / 100, 1.6);
    this.master.gain.setTargetAtTime(this.muted ? 0 : v(settings.volMaster), t, this.muted ? 0.02 : 0.05);
    this.sfxVol.gain.setTargetAtTime(v(settings.volSfx), t, 0.05);
    this.music.gain.setTargetAtTime(v(settings.volMusic) * 0.8, t, 0.05);
  }

  // ---------- sons liés à la partie ----------
  live = []; timers = new Set(); held = null; rendus = null;
  /** Sous l'écran de chargement : rend d'avance les sons de combat (d'abord ceux de « armes ») et monte l'écho du lieu, long à calculer. */
  prepareCombat(armes) { if (!this.ctx || this.rendus) return; this.sfxReverb(); (this.rendus = new SonsRendus(this)).prepare(armes); }
  /** Retient une source assez longue pour survivre à la partie (elle ne s'arrête d'elle-même qu'à `end`). */
  keep(src, end) {
    const now = this.ctx.currentTime; this.held?.push(src); if (end - now < 0.35) return;
    if (this.live.length > 160) this.live = this.live.filter(l => l.end > now);
    this.live.push({ src, end });
  }
  /** setTimeout d'un son de partie : annulé si on la quitte avant. Renvoie de quoi l'annuler. */
  later(fn, ms) { const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms); this.timers.add(id); return () => { clearTimeout(id); this.timers.delete(id); }; }
  /** Effet long que l'on pourra couper en route : { stop(fondu), move(place), done }. opts.delay : départ différé (s).
   *  opts.place { pan, rel, k (volume dû à la distance), dull (étouffé, 0-1) } : son accroché à un point du monde, que move() déplace ensuite. */
  hold(name, opts = {}) {
    let out = null, srcs = [], over = false, cancel = null, place = opts.place, pos = null;
    const go = () => { if (over || !this.ctx || this.ctx.state !== "running") return;
      const bus = this.sfx, before = this.held; out = this.ctx.createGain(); this.base = bus; if (place) pos = this.placer(bus, place); out.connect(pos ? pos.input : bus); this.sfx = out; this.held = srcs; this.placed = !!pos;
      try { this.play(name, opts); } finally { this.sfx = bus; this.held = before; this.base = null; this.placed = false; } };
    if (opts.delay) cancel = this.later(go, opts.delay * 1000); else go();
    return { get done() { return over; }, move: p => { place = p; if (!over) pos?.set(p); },
      stop: (fade = 0.15) => { if (over) return; over = true; cancel?.(); if (out) this.fadeOut(out, srcs, fade); srcs = []; } };
  }
  /** Sortie d'un son placé dans le monde : volume de la distance, aigus mangés par l'air et par le dos, direction. */
  placer(bus, first) {
    const ctx = this.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter(), hr = settings.hrtf && ctx.createPanner, p = hr ? ctx.createPanner() : ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    f.type = "lowpass"; f.Q.value = 0.3; g.connect(f); if (hr) { p.panningModel = "HRTF"; p.distanceModel = "linear"; p.maxDistance = 10000; p.rolloffFactor = 0; }
    (p ? f.connect(p) : f).connect(bus);
    if (this.space > 0.2 && settings.acoustics !== false) { const s = ctx.createGain(); s.gain.value = (this.space - 0.2) * 0.35; f.connect(s).connect(this.roomSend()); }
    const to = (param, v, now) => { if (now) param.value = v; else param.setTargetAtTime(v, ctx.currentTime, 0.05); };
    const set = (o, now) => {
      to(g.gain, o.k, now); to(f.frequency, 20000 * Math.pow(0.05, Math.min(1, o.dull || 0)), now); if (!p) return;
      if (!hr) return to(p.pan, Math.max(-1, Math.min(1, o.pan || 0)), now);
      const r = o.rel || [0, 0, -1], l = Math.hypot(...r) || 1; if (p.positionX) { to(p.positionX, r[0] / l, now); to(p.positionY, r[1] / l, now); to(p.positionZ, r[2] / l, now); } else p.setPosition(r[0] / l, r[1] / l, r[2] / l);
    };
    set(first, true); return { input: g, set: o => set(o, false) };
  }
  fadeOut(bus, srcs, fade) {
    const t = this.ctx.currentTime, g = bus.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
    for (const s of srcs) try { s.stop(t + fade + 0.02); } catch {} // y compris celles programmées pour plus tard
    setTimeout(() => bus.disconnect(), fade * 1000 + 250);
  }
  /** Fin de la partie : tout ce qui sonne encore s'éteint en 150 ms (hélicoptère, sirène, alarmes, échos, ambiance, voix),
   *  et ce qui était programmé ne partira pas. Le salon repart sur un bus neuf ; la musique n'est pas concernée. */
  cutScene(fade = 0.15) {
    for (const id of this.timers) clearTimeout(id); this.timers.clear();
    try { window.speechSynthesis?.cancel(); } catch {}
    if (!this.ctx) return;
    if (this.amb) { this.live.push({ src: this.amb.s }, { src: this.amb.lfo }); this.amb = null; }
    this.fadeOut(this.sfx, this.live.map(l => l.src), fade); this.live = [];
    this.rendus?.libere(); this.rendus = null;
    this.rv = this.rvRoom = this.rvOpenG = this.rvRoomG = null; // la réverbération garde sa traîne : on en refait une au prochain besoin
    this.sfx = this.ctx.createGain(); this.sfx.connect(this.sfxVol);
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
  out(vol = 1, pan = 0, rel = null) {
    const g = this.ctx.createGain(); g.gain.value = vol;
    if (rel && settings.hrtf && this.ctx.createPanner) { // son 3D au casque : direction réelle (devant, derrière, dessus), le volume reste celui de la distance
      const p = this.ctx.createPanner(), l = Math.hypot(rel[0], rel[1], rel[2]) || 1;
      p.panningModel = "HRTF"; p.distanceModel = "linear"; p.refDistance = 1; p.maxDistance = 10000; p.rolloffFactor = 0;
      if (p.positionX) { p.positionX.value = rel[0] / l; p.positionY.value = rel[1] / l; p.positionZ.value = rel[2] / l; } else p.setPosition(rel[0] / l, rel[1] / l, rel[2] / l);
      g.connect(p).connect(this.sfx);
    } else if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(this.sfx); }
    else g.connect(this.sfx);
    if (this.space > 0.2 && settings.acoustics !== false && !this.placed) { const s = this.ctx.createGain(); s.gain.value = (this.space - 0.2) * 0.35; g.connect(s).connect(this.roomSend()); } // lieu fermé : tout résonne un peu
    return g;
  }
  /** Lieu actuel : 0 = en plein air (écho lointain), 1 = pièce fermée (résonance courte et forte). Lissé par la partie. */
  setSpace(k) {
    if (!this.ctx) return; this.space = settings.acoustics === false ? 0 : Math.max(0, Math.min(1, k));
    if (this.rvOpenG) { const t = this.ctx.currentTime; this.rvOpenG.gain.setTargetAtTime(0.6 * (1 - this.space * 0.75), t, 0.3); this.rvRoomG.gain.setTargetAtTime(this.space * 0.9, t, 0.3); }
  }
  /** Départ vers la résonance « pièce » seule (sons de proximité à l'intérieur). */
  roomSend() { this.sfxReverb(); return this.rvRoom; }
  tone({ type = "sine", f0, f1 = f0, dur = 0.1, vol = 0.2, a = 0.005, dest, delay = 0, at = 0 }) {
    const t = at || this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, vol, dur); o.connect(g).connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05); this.keep(o, t + dur);
  }
  /** Son dont le volume suit une courbe (passage d'un avion, grondement, sirène) : un seul nœud, sans à-coups. */
  shapedTone({ dur, curve, type = "sine", f0 = 440, f1 = f0, fcurve = null, dest, delay = 0 }) {
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type;
    if (fcurve) o.frequency.setValueCurveAtTime(fcurve, t, dur); else { o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); }
    g.gain.value = 0; g.gain.setValueCurveAtTime(curve, t, dur); o.connect(g).connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05); this.keep(o, t + dur);
  }
  shapedNoise({ dur, curve, type = "lowpass", f0 = 600, f1 = f0, fcurve = null, q = 1, dest, delay = 0, am = 0 }) {
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    if (fcurve) f.frequency.setValueCurveAtTime(fcurve, t, dur); else { f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); }
    g.gain.value = 0; g.gain.setValueCurveAtTime(curve, t, dur);
    let out = g;
    if (am) { // volume haché am fois par seconde (rotor d'hélicoptère)
      const m = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); m.gain.value = 0.5; lg.gain.value = 0.5; lfo.frequency.value = am;
      lfo.connect(lg).connect(m.gain); g.connect(m); out = m; lfo.start(t); lfo.stop(t + dur + 0.05); this.keep(lfo, t + dur);
    }
    s.connect(f).connect(g); out.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05); this.keep(s, t + dur);
  }
  noise({ dur = 0.1, vol = 0.2, type = "lowpass", f0 = 1000, f1 = f0, q = 1, a = 0.003, dest, delay = 0, at = 0 }) {
    const t = at || this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, vol, dur); s.connect(f).connect(g).connect(dest || this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.05); this.keep(s, t + dur);
  }

  /** Monte un son long geste par geste, un par image, pour ne jamais en ralentir une : [heure, recette], dans l'ordre. L'heure est celle
   *  du départ du son, donc rien ne change à l'oreille. Un geste est monté un quart de seconde avant d'être entendu : une image figée ne l'avale pas. */
  etale(gestes, i = 0) {
    for (const debut = i; i < gestes.length && (i === debut || document.hidden || gestes[i][0] - this.ctx.currentTime < 0.25); i++) gestes[i][1](gestes[i][0]);
    if (i < gestes.length) this.later(() => this.etale(gestes, i), 4);
  }

  /** Son d'un effet d'élimination, calé sur son image : le sien s'il en a un, sinon le petit scintillement commun. */
  killfx(id, opts = {}) { opts.fx = id; this.play(id === "foudre" ? "thunder" : id === "pieces" ? "coins" : "kfx", opts); }

  /** Joue un effet. opts.vol (0-1), opts.pan (-1..1), opts.mat (asphalt|metal|wood|concrete), opts.k (intensité 0-1). */
  play(name, opts = {}) {
    if (this.quiet || !this.ctx || this.ctx.state !== "running") return;
    const vol = opts.vol ?? 1; if (vol < 0.01) return;
    if (this.rendus?.joue(name, opts)) return;
    const r = (a, b) => a + Math.random() * (b - a);
    if (sweetSound(this, name, opts, r)) return; // Saison 1 : armes sucrées et coin-coin
    const dest = this.out(vol, opts.pan || 0, opts.rel);
    const mat = opts.mat || "asphalt", k = Math.max(0, Math.min(1, opts.k ?? 0.5));
    // couches communes : douilles qui tintent au sol après un tir, écho de la détonation sur le décor
    if (name === "gunshot" && !opts.s && opts.w !== "silenced" && !["rpg", "flame", "quack", "chicken", "sausage", "pillow", "charge", "crossbow", "pulse", "dragee", "bulle"].includes(opts.w)) {
      const rv = this.sfxReverb(), near = !opts.far;
      this.noise({ dur: 0.35, vol: (near ? 0.12 : 0.18), type: "lowpass", f0: 1100, f1: 200, dest: rv, delay: 0.09 }); // écho
      // claquement supersonique très bref + "corps" médium de la détonation (ce qui manquait pour que ça claque), léger écart de hauteur à chaque tir
      const hv = { sniper: 1.4, sniper_heavy: 1.6, shotgun: 1.3, tacshotgun: 1.2, revolver: 1.2, ak: 1.1, lmg: 1.15, smg: 0.75 }[opts.w] || 1, pv = r(0.92, 1.08);
      if (near) {
        this.noise({ dur: 0.012, vol: 0.55 * hv, type: "highpass", f0: 5000, a: 0.0005, dest });
        this.noise({ dur: 0.06 * hv, vol: 0.38 * hv, type: "bandpass", f0: 900 * pv / Math.sqrt(hv), q: 1.2, a: 0.0008, dest });
        this.tone({ type: "triangle", f0: 75 * pv, f1: 38, dur: 0.12 * hv, vol: 0.35 * hv, dest, a: 0.001 });
      } else { // de loin : détonation étouffée qui roule
        this.noise({ dur: 0.5 * hv, vol: 0.22 * hv, type: "lowpass", f0: 700, f1: 120, a: 0.004, dest, delay: 0.02 });
        this.tone({ f0: 60 * pv, f1: 30, dur: 0.35 * hv, vol: 0.25 * hv, dest, a: 0.004 });
      }
      this.noise({ dur: 0.6 * hv, vol: 0.06 * hv, type: "lowpass", f0: 600, f1: 140, dest: rv, delay: r(0.18, 0.3) }); // second écho plus lointain
      if (near && Math.random() < 0.85) { const d0 = r(0.32, 0.5); for (let i = 0; i < 3; i++) this.tone({ type: "triangle", f0: r(3800, 5200) / (1 + i * 0.2), dur: 0.05, vol: 0.035 / (1 + i), dest, delay: d0 + i * r(0.06, 0.11) }); }
    }
    if (name === "step" && opts.run && Math.random() < 0.7) this.noise({ dur: 0.1, vol: 0.035, type: "bandpass", f0: r(1800, 2600), q: 0.7, a: 0.02, dest, delay: 0.02 }); // vêtements qui frottent en courant
    if (name === "land" && k > 0.5) this.noise({ dur: 0.25, vol: 0.08 * k, type: "lowpass", f0: 300, f1: 80, dest, delay: 0.01 }); // impact sourd du corps
    switch (name) {
      case "effort": // souffle et grognement en se hissant (deux "formants" de voix sur un souffle)
        this.noise({ dur: 0.45, vol: 0.16, type: "bandpass", f0: 650, f1: 480, q: 4, a: 0.05, dest });
        this.noise({ dur: 0.45, vol: 0.08, type: "bandpass", f0: 1150, f1: 900, q: 5, a: 0.05, dest });
        this.tone({ type: "sawtooth", f0: r(105, 125), f1: 90, dur: 0.38, vol: 0.035, dest, a: 0.04 });
        this.noise({ dur: 0.6, vol: 0.05, type: "highpass", f0: 2500, a: 0.2, dest, delay: 0.35 }); break; // expiration
      case "cloth": this.noise({ dur: 0.12, vol: 0.05 * (opts.vol ?? 1), type: "bandpass", f0: r(1800, 2600), q: 0.7, a: 0.02, dest }); break;
      case "hover": this.tone({ f0: 2200, dur: 0.035, vol: 0.035, dest }); break;
      case "click":
        this.tone({ type: "triangle", f0: 1100, f1: 700, dur: 0.07, vol: 0.18, dest });
        this.noise({ dur: 0.02, vol: 0.08, type: "highpass", f0: 4000, dest }); break;
      case "back": this.tone({ type: "triangle", f0: 700, f1: 420, dur: 0.08, vol: 0.15, dest }); break;
      case "error":
        this.tone({ type: "square", f0: 220, dur: 0.09, vol: 0.06, dest });
        this.tone({ type: "square", f0: 175, dur: 0.14, vol: 0.06, dest, delay: 0.1 }); break;
      case "doorOpen": // poignée, gond qui grince un peu
        this.noise({ dur: 0.05, vol: 0.12, type: "bandpass", f0: 2400, q: 3, dest }); this.tone({ type: "sawtooth", f0: r(380, 460), f1: r(520, 640), dur: 0.35, vol: 0.018, a: 0.05, dest, delay: 0.05 });
        this.noise({ dur: 0.25, vol: 0.05, type: "lowpass", f0: 600, a: 0.04, dest, delay: 0.05 }); break;
      case "doorClose": // porte qui claque doucement
        this.tone({ f0: 120, f1: 70, dur: 0.18, vol: 0.3, dest, delay: 0.25 }); this.noise({ dur: 0.12, vol: 0.18, type: "lowpass", f0: 900, f1: 300, dest, delay: 0.25 }); this.noise({ dur: 0.04, vol: 0.1, type: "bandpass", f0: 2600, q: 3, dest, delay: 0.33 }); break;
      case "liftDing": [1318.5, 1046.5].forEach((f, i) => this.tone({ f0: f, dur: 0.7, vol: 0.08, a: 0.004, dest, delay: i * 0.24 })); break; // carillon d'arrivée
      case "liftGate": // porte coulissante (galets, léger souffle)
        this.noise({ dur: 0.55, vol: 0.06, type: "bandpass", f0: 900, f1: 1500, q: 2, a: 0.06, dest }); this.tone({ type: "sawtooth", f0: 150, f1: 120, dur: 0.5, vol: 0.01, a: 0.05, dest }); break;
      case "liftMove": { const d = Math.min(9, Math.max(0.6, opts.dur || 3)); // moteur qui ronronne pendant le trajet
        this.tone({ type: "sawtooth", f0: 52, f1: 56, dur: d, vol: 0.02, a: 0.35, dest }); this.noise({ dur: d, vol: 0.04, type: "lowpass", f0: 240, a: 0.35, dest }); break; }
      // ---- événements de carte ----
      case "jetFly": { // avion de ligne : grondement qui enfle à son passage, sifflement des réacteurs qui baisse en s'éloignant
        const d = opts.dur || 10, pk = opts.peak ?? d / 2, n = Math.ceil(d * 30), cur = new Float32Array(n), fc = new Float32Array(n), w = new Float32Array(n), wf = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d, x = (tt - pk) / 1.7, e = 1 / (1 + x * x), x2 = (tt - pk) / 1.1; cur[i] = 0.34 * Math.min(1, tt, d - tt); fc[i] = 230 + 1500 * e; w[i] = 0.016 / (1 + x2 * x2); wf[i] = tt < pk ? 2700 : 2700 - 700 * Math.min(1, (tt - pk) / 1.5); }
        this.shapedNoise({ dur: d, curve: cur, fcurve: fc, q: 0.7, dest }); this.shapedTone({ dur: d, curve: w, type: "sawtooth", fcurve: wf, dest }); break; }
      case "heliFly": { // hélicoptère : « wop-wop » du rotor, turbine (le volume suit la distance réelle, voir placer)
        const d = opts.dur || 16, n = Math.ceil(d * 30), cur = new Float32Array(n), w = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d; cur[i] = .26 * Math.min(1,tt/2,(d-tt)/2) * (.85+.15*Math.cos(tt*3)); w[i]=cur[i]*.055; }
        this.shapedNoise({ dur: d, curve: cur, f0: 255, q: 0.62, dest, am: 6.7 }); this.shapedTone({ dur: d, curve: w, type: "triangle", f0: 135, f1: 88, dest }); break; }
      case "heliFall": { // rotor de queue arraché : battements qui déraillent, turbine qui s'étrangle, alarme du cockpit
        const d = opts.dur || 5, n = Math.ceil(d * 30), w = new Float32Array(n), wf = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d, k = tt / d; w[i] = 0.05 * Math.min(1, tt / 0.1) * (1 - 0.3 * k); wf[i] = 720 - 430 * k + 130 * Math.sin(tt * (9 + 7 * k)); }
        this.shapedTone({ dur: d, curve: w, type: "sawtooth", fcurve: wf, dest }); this.shapedNoise({ dur: d, curve: w.map(v => v * 5), type: "bandpass", f0: 900, f1: 300, q: 1.2, dest });
        for (let t0 = 0; t0 < d - 0.1;) { this.noise({ dur: 0.12, vol: 0.55, type: "lowpass", f0: r(330, 560), a: 0.008, dest, delay: t0 }); if (Math.random() < 0.3) this.noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: r(1200, 2600), q: 3, dest, delay: t0 }); t0 += 0.11 + 0.1 * (t0 / d) + r(0, 0.05); }
        for (let i = 0; i < d * 2 - 1; i++) this.tone({ type: "square", f0: i % 2 ? 980 : 760, dur: 0.2, vol: 0.022, dest, delay: 0.3 + i * 0.5 }); break; }
      case "nuke": { // champignon au loin : coup sec, souffle qui passe, vitres qui tremblent, long grondement
        const rv = this.sfxReverb(), d = 11, n = d * 30, cur = new Float32Array(n), low = new Float32Array(n), wind = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d, e = Math.min(1, tt / 0.05) * Math.min(1, (d - tt) / 1.5); cur[i] = 0.95 * e * (0.25 + 0.75 * Math.exp(-tt / 1.6)) * (0.8 + 0.2 * Math.sin(tt * 11) * Math.sin(tt * 4.3)); low[i] = 0.75 * e * Math.exp(-tt / 3.2); wind[i] = 0.34 * Math.exp(-(((tt - 0.75) / 0.55) ** 2)); }
        this.noise({ dur: 0.14, vol: 0.9, type: "lowpass", f0: 3200, f1: 300, a: 0.001, dest }); this.tone({ f0: 62, f1: 19, dur: 2.4, vol: 1, a: 0.003, dest });
        this.shapedNoise({ dur: d, curve: cur, f0: 520, f1: 70, q: 0.6, dest }); this.shapedTone({ dur: d, curve: low, f0: 38, f1: 22, dest });
        this.shapedNoise({ dur: d, curve: wind, type: "bandpass", f0: 700, f1: 260, q: 0.7, dest }); this.noise({ dur: 2.6, vol: 0.5, type: "lowpass", f0: 700, f1: 60, dest: rv, delay: 0.15 });
        for (let i = 0; i < 22; i++) this.tone({ type: "triangle", f0: r(2300, 5200), dur: r(0.05, 0.16), vol: r(0.01, 0.03), a: 0.001, dest, delay: 0.25 + r(0, 1) ** 1.6 * 1.9 }); break; } // vitres
      case "birds": for (let i = 0; i < 16; i++) this.tone({ f0: r(2600, 3400), f1: r(3600, 4600), dur: r(0.05, 0.12), vol: 0.05, dest, delay: r(0, 5) }); break;
      case "gulls": for (let i = 0; i < 8; i++) { const d0 = r(0, 5); this.tone({ type: "triangle", f0: r(1100, 1400), f1: r(700, 850), dur: 0.35, vol: 0.06, a: 0.03, dest, delay: d0 }); this.tone({ type: "triangle", f0: r(1300, 1500), f1: r(900, 1000), dur: 0.22, vol: 0.05, a: 0.02, dest, delay: d0 + 0.4 }); } break;
      case "meteor": this.noise({ dur: 1.1, vol: 0.12, type: "bandpass", f0: 2400, f1: 300, q: 1.5, a: 0.15, dest }); break;
      case "meteorHit": this.tone({ f0: 70, f1: 28, dur: 1.1, vol: 0.35, a: 0.01, dest }); this.noise({ dur: 1.4, vol: 0.25, type: "lowpass", f0: 600, f1: 90, a: 0.01, dest }); break;
      case "whistle": for (const f of [523, 659]) this.tone({ type: "sawtooth", f0: f, f1: f * 0.985, dur: 1.5, vol: 0.03, a: 0.08, dest }); this.noise({ dur: 1.5, vol: 0.05, type: "bandpass", f0: 1800, q: 2, a: 0.08, dest }); break;
      case "tunnel": { // grondement dans le tunnel (de l'entrée de la bouche à la sortie)
        const t0 = opts.t0 ?? 0, t1 = opts.t1 ?? 5, d = t1 + 1.6, n = Math.ceil(d * 30), cur = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d; cur[i] = 0.6 * Math.max(0, Math.min(1, (tt - t0 + 0.6) / 1.2, (t1 + 1.4 - tt) / 1.2)); }
        this.shapedNoise({ dur: d, curve: cur, f0: 170, q: 0.8, dest }); break; }
      case "siren": { // sirène d'alerte qui monte et redescend
        const d = 12, n = d * 40, fc = new Float32Array(n), cur = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d; fc[i] = 380 + 520 * Math.sin(Math.PI * ((tt % 4) / 4)); cur[i] = 0.05 * Math.max(0, Math.min(1, tt / 0.8, (d - tt) / 1.2)); }
        this.shapedTone({ dur: d, curve: cur, type: "sawtooth", fcurve: fc, dest }); this.shapedTone({ dur: d, curve: cur.map(v => v * 0.5), type: "square", fcurve: fc.map(f => f * 1.5), dest }); break; }
      case "flareRoar": { const d = 8, n = d * 30, cur = new Float32Array(n);
        for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d; cur[i] = 0.5 * (tt < 1.2 ? tt / 1.2 : tt < 6 ? 1 : Math.max(0, 1 - (tt - 6) / 2)) * (0.85 + 0.15 * Math.sin(tt * 23)); }
        this.shapedNoise({ dur: d, curve: cur, f0: 380, q: 0.6, dest }); break; }
      case "rigHorn": for (let i = 0; i < 3; i++) this.tone({ type: "square", f0: i % 2 ? 330 : 247, dur: 0.6, vol: 0.035, a: 0.04, dest, delay: i * 0.75 }); break;
      case "horn": { // corne de brume du cargo : grave, tenue
        const d = 3.6, n = Math.ceil(d * 30), cur = new Float32Array(n); for (let i = 0; i < n; i++) { const tt = i / (n - 1) * d; cur[i] = Math.max(0, Math.min(1, tt / 0.25, (d - tt) / 0.45)); }
        this.shapedTone({ dur: d, curve: cur.map(v => v * 0.12), type: "sawtooth", f0: 92, dest }); this.shapedTone({ dur: d, curve: cur.map(v => v * 0.06), type: "sawtooth", f0: 138, dest }); this.shapedNoise({ dur: d, curve: cur.map(v => v * 0.05), f0: 220, dest }); break; }
      case "fkEngine": this.noise({ dur: 0.36, vol: 0.12, type: "lowpass", f0: 140, a: 0.05, dest }); this.tone({ type: "sawtooth", f0: 46, dur: 0.32, vol: 0.02, a: 0.05, dest }); break; // moteur diesel
      case "fkBeep": this.tone({ type: "square", f0: 1180, dur: 0.28, vol: 0.05, dest }); break; // recul
      case "fkHydraulic": this.noise({ dur: 0.34, vol: 0.08, type: "bandpass", f0: 650, q: 3, a: 0.05, dest }); this.tone({ type: "sawtooth", f0: 95, dur: 0.3, vol: 0.015, dest }); break; // vérin
      case "fkBump": this.tone({ f0: 90, f1: 50, dur: 0.25, vol: 0.3, dest }); this.noise({ dur: 0.2, vol: 0.22, type: "lowpass", f0: 900, dest }); break;
      case "fkLift": case "fkDrop": this.tone({ f0: name === "fkLift" ? 80 : 60, f1: 45, dur: 0.4, vol: 0.32, dest }); this.noise({ dur: 0.3, vol: 0.18, type: "lowpass", f0: 700, dest }); this.noise({ dur: 0.06, vol: 0.15, type: "bandpass", f0: 2400, q: 3, dest, delay: 0.05 }); break; // tôle qui claque
      case "fkStart": this.tone({ type: "sawtooth", f0: 30, f1: 52, dur: 0.6, vol: 0.05, a: 0.1, dest }); this.noise({ dur: 0.6, vol: 0.1, type: "lowpass", f0: 200, a: 0.1, dest }); break; // démarrage
      case "skatePop": this.noise({ dur: 0.05, vol: 0.3, type: "bandpass", f0: 1900, q: 2, dest }); this.tone({ f0: 210, f1: 120, dur: 0.08, vol: 0.18, dest }); break; // claquement du plateau
      case "skateLand": this.noise({ dur: 0.09, vol: 0.32, type: "lowpass", f0: 1400, dest }); this.tone({ f0: 140, f1: 80, dur: 0.12, vol: 0.2, dest }); break;
      case "skateOff": this.noise({ dur: 0.06, vol: 0.18, type: "bandpass", f0: 1200, q: 1.5, dest }); break;
      case "skateRoll": this.noise({ dur: 0.32, vol: 0.09, type: "lowpass", f0: mat === "asphalt" ? 520 : 900, a: 0.06, dest }); if (Math.random() < 0.18) this.noise({ dur: 0.03, vol: 0.06, type: "bandpass", f0: 2200, q: 2, dest, delay: Math.random() * 0.2 }); break; // roues (joints du sol)
      case "secretFound": [1047, 1319, 1568, 2093].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 0.5, vol: 0.08, dest, delay: i * 0.09 })); this.noise({ dur: 0.9, vol: 0.05, type: "highpass", f0: 6000, a: 0.05, dest, delay: 0.3 }); break; // trouvaille
      case "chime": [[659, 0], [523, 0.42], [392, 0.84]].forEach(([f, d0]) => { this.tone({ f0: f, dur: 1.6, vol: 0.09, a: 0.005, dest, delay: d0 }); this.tone({ f0: f * 2, dur: 0.9, vol: 0.025, dest, delay: d0 }); }); break;
      case "nuclearRaid": {
        for(let j=0;j<3;j++)for(const f of [263,352])this.tone({type:"sawtooth",f0:f*.64,f1:f,dur:1.13,a:.28,vol:.028,delay:j*1.18,dest});
        this.noise({type:"lowpass",f0:130,dur:3.4,a:.42,vol:.17,dest});break;
      }
      case "drumRoll": for(let i=0;i<4;i++)this.tone({type:"sine",f0:124,f1:42,dur:.28,vol:.42,delay:i*.21,dest});break;
      case "claw":
        for(let i=0;i<4;i++){this.noise({type:"bandpass",f0:2460,f1:780,dur:.19,vol:.17,delay:i*.34,dest});this.tone({type:"triangle",f0:813,f1:362,dur:.14,vol:.108,delay:i*.34,dest})}
        break;
      case "pane":{
        this.noise({type:"highpass",f0:3600,dur:opts.broken?.29:.08,vol:.22,dest});
        for(let i=0;i<(opts.broken?7:2);i++)this.tone({f0:2400+Math.random()*3500,dur:.08,delay:i*.024,vol:.054,dest});
        break;
      }
      case "panicVoice":case "mumble":{
        const scream=name==="panicVoice", pitch=(scream?298:107)*(1+Math.random()*.44);
        for(let j=0;j<(scream?2:6);j++){
          const f=pitch*(scream?j?1.52:1:.9+Math.random()*.45), delay=j*(scream?.165:.155);
          for(let k=1;k<=5;k++)this.tone({type:"sine",f0:k*f,f1:k*(scream?(j?.81:1.52)*pitch:f*.86),
            dur:scream?(j?.51:.2):.105+Math.random()*.09,delay,a:.024,vol:(scream?.105:.042)/Math.sqrt(k),dest});
          this.noise({type:"bandpass",f0:scream?960:520,f1:820,dur:scream?.28:.115,delay,vol:scream?.066:.022,dest});
        }
        break;
      }
      case "convoy": {
        this.tone({type:"triangle",f0:43,f1:146,vol:.2,dur:3.5,a:1.7,dest});
        this.noise({type:"lowpass",f0:170,f1:610,dur:3.5,a:1.8,vol:.22,dest});
        for(let j=0;j<2;j++)this.tone({type:"sawtooth",f0:214,f1:165,dur:.61,vol:.035,delay:1.6+j*.65,dest});break;
      }
      case "carAlarm": {
        for(let i=0;i<6;i++) this.tone({type:"triangle",f0:i%2?460:575,f1:i%2?390:510,dur:.24,vol:.042-i*.004,a:.025,dest,delay:Math.floor(i/2)*1.15+(i%2)*.32});
        break; }
      case "switch": this.noise({ dur: 0.04, vol: 0.25, type: "bandpass", f0: 1800, q: 2, dest }); this.tone({ f0: 160, f1: 90, dur: 0.09, vol: 0.2, dest }); break; // levier qui claque
      case "powerOff": // le courant tombe : bourdonnement qui meurt, petit claquement
        this.tone({ type: "sawtooth", f0: 120, f1: 30, dur: 0.9, vol: 0.05, a: 0.01, dest }); this.tone({ f0: 60, f1: 25, dur: 1.1, vol: 0.12, dest }); this.noise({ dur: 0.18, vol: 0.08, type: "highpass", f0: 3000, dest, delay: 0.02 }); break;
      case "powerOn": // néons qui grésillent, puis le bourdonnement revient
        [0, 0.1, 0.24, 0.42].forEach(d => this.noise({ dur: 0.03, vol: 0.12, type: "bandpass", f0: 2400, q: 3, dest, delay: d })); this.tone({ type: "sawtooth", f0: 30, f1: 100, dur: 0.6, vol: 0.04, a: 0.05, dest }); this.tone({ f0: 100, dur: 1.2, vol: 0.03, a: 0.3, dest, delay: 0.5 }); break;
      case "kfx": // effet d'élimination : son propre, monté geste par geste, ou petit scintillement
        // sept microsecondes de plus : un bruit qui part pile sur un échantillon laisse parfois passer un clic, son volume n'étant pas encore posé
        if (SONS_KFX[opts.fx]) { const t0 = this.ctx.currentTime + 7e-6; this.etale(SONS_KFX[opts.fx](this, dest, r).map(([t, geste]) => [t0 + t, geste])); break; }
        [1568, 2093, 2637].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 0.18, vol: 0.06, dest, delay: i * 0.05 })); this.noise({ dur: 0.25, vol: 0.05, type: "highpass", f0: 6000, dest }); break;
      case "coins": for (let i = 0; i < 6; i++) this.tone({ type: "triangle", f0: r(2600, 3600), f1: r(2000, 2400), dur: 0.08, vol: 0.05, dest, delay: i * r(0.06, 0.11) }); break;
      case "thunder": { // coup de tonnerre : craquement sec puis grondement
        const rv = this.sfxReverb(); this.noise({ dur: 0.08, vol: 0.5, type: "highpass", f0: 2500, a: 0.001, dest });
        this.noise({ dur: 1.6, vol: 0.45, type: "lowpass", f0: 900, f1: 80, a: 0.02, dest, delay: 0.05 }); this.noise({ dur: 2.2, vol: 0.2, type: "lowpass", f0: 400, f1: 60, a: 0.2, dest: rv, delay: 0.15 }); break;
      }
      case "jingleWin": { // victoire : montée de cuivres en majeur, accord final qui sonne
        if (settings.jingles === false) break;
        const rv = this.sfxReverb(), N = [[0, 523], [0.12, 659], [0.24, 784], [0.42, 1047]];
        for (const [d, f] of N) { this.tone({ type: "sawtooth", f0: f, dur: 0.22, vol: 0.05, a: 0.01, dest, delay: d }); this.tone({ type: "triangle", f0: f, dur: 0.3, vol: 0.09, dest: rv, delay: d }); }
        for (const f of [523, 659, 784, 1047]) { this.tone({ type: "sawtooth", f0: f, dur: 1.4, vol: 0.035, a: 0.03, dest, delay: 0.62 }); this.tone({ type: "triangle", f0: f / 2, dur: 1.5, vol: 0.06, a: 0.03, dest, delay: 0.62 }); }
        this.noise({ dur: 0.9, vol: 0.06, type: "highpass", f0: 6000, a: 0.01, dest, delay: 0.62 }); // cymbale
        this.tone({ f0: 65, f1: 55, dur: 0.5, vol: 0.4, dest, delay: 0.62 }); break;
      }
      case "jingleLose": { // défaite : trois notes qui descendent en mineur, tenue grave
        if (settings.jingles === false) break;
        const rv = this.sfxReverb();
        for (const [d, f] of [[0, 392], [0.28, 311], [0.56, 262]]) { this.tone({ type: "triangle", f0: f, dur: 0.42, vol: 0.1, a: 0.02, dest, delay: d }); this.tone({ type: "sine", f0: f, dur: 0.5, vol: 0.06, dest: rv, delay: d }); }
        for (const f of [131, 156, 196]) this.tone({ type: "sawtooth", f0: f, dur: 1.6, vol: 0.03, a: 0.08, dest, delay: 0.84 });
        this.tone({ f0: 65, f1: 49, dur: 1.4, vol: 0.25, a: 0.05, dest, delay: 0.84 }); break;
      }
      case "announce": // sous l'annonceur : coup sourd et souffle (le « boum » des grandes annonces)
        this.tone({ f0: 80, f1: 40, dur: 0.5, vol: 0.4, dest }); this.noise({ dur: 0.5, vol: 0.12, type: "lowpass", f0: 2400, f1: 200, a: 0.01, dest }); break;
      case "rumble": { // grondement sourd (la lave remonte)
        const rv = this.sfxReverb();
        this.tone({ f0: 46, f1: 34, dur: 2.6, vol: 0.5, a: 0.5, dest }); this.tone({ type: "triangle", f0: 69, f1: 52, dur: 2.2, vol: 0.12, a: 0.4, dest: rv });
        this.noise({ dur: 2.4, vol: 0.35, type: "lowpass", f0: 260, f1: 90, a: 0.6, dest }); this.noise({ dur: 1.6, vol: 0.08, type: "bandpass", f0: 900, f1: 300, q: 1.2, a: 0.3, dest: rv, delay: 0.3 });
        break;
      }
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
      // ---- nouvelles armes et objets ----
      case "saw": this.tone({ type: "sawtooth", f0: r(92, 104), f1: r(104, 118), dur: 0.15, vol: 0.12, dest }); this.tone({ type: "square", f0: r(190, 215), dur: 0.14, vol: 0.035, dest }); this.noise({ dur: 0.15, vol: 0.08, type: "bandpass", f0: r(1400, 1900), q: 1.4, dest }); break;
      case "sawStart": for (let i = 0; i < 5; i++) this.noise({ dur: 0.05, vol: 0.12, type: "bandpass", f0: 700, q: 2, dest, delay: i * 0.07 }); this.tone({ type: "sawtooth", f0: 60, f1: 105, dur: 0.5, vol: 0.12, dest, delay: 0.3 }); break;
      case "boomerang": this.noise({ dur: 0.55, vol: 0.14, type: "bandpass", f0: 650, f1: 1150, q: 2.5, dest }); this.noise({ dur: 0.55, vol: 0.06, type: "bandpass", f0: 1800, f1: 2400, q: 3, dest, delay: 0.03 }); break;
      case "catch": this.noise({ dur: 0.06, vol: 0.32, type: "lowpass", f0: 1800, dest }); this.tone({ f0: 300, f1: 170, dur: 0.07, vol: 0.12, dest }); break;
      case "harpoon": this.tone({ type: "triangle", f0: 170, f1: 85, dur: 0.22, vol: 0.32, dest }); for (let i = 0; i < 7; i++) this.tone({ type: "triangle", f0: r(1800, 2700), dur: 0.03, vol: 0.045, dest, delay: 0.05 + i * 0.045 }); break;
      case "harpoonHit": this.noise({ dur: 0.12, vol: 0.4, type: "lowpass", f0: 1300, f1: 300, dest }); this.tone({ type: "triangle", f0: 110, f1: 60, dur: 0.25, vol: 0.25, dest, delay: 0.05 }); break;
      case "sticky": this.noise({ dur: 0.16, vol: 0.32, type: "lowpass", f0: 950, f1: 260, dest }); this.tone({ type: "square", f0: 1450, dur: 0.05, vol: 0.06, dest, delay: 0.18 }); this.tone({ type: "square", f0: 1450, dur: 0.05, vol: 0.06, dest, delay: 0.6 }); this.tone({ type: "square", f0: 1700, dur: 0.05, vol: 0.07, dest, delay: 1.0 }); this.tone({ type: "square", f0: 2000, dur: 0.05, vol: 0.08, dest, delay: 1.35 }); this.tone({ type: "square", f0: 2400, dur: 0.05, vol: 0.09, dest, delay: 1.65 }); break;
      case "healCloud": this.noise({ dur: 1.4, vol: 0.15, type: "highpass", f0: 3000, a: 0.08, dest }); for (let i = 0; i < 4; i++) this.tone({ type: "sine", f0: [660, 880, 990, 1320][i], dur: 0.5, vol: 0.06, dest, delay: 0.2 + i * 0.12 }); break;
      case "healTick": this.tone({ type: "sine", f0: r(1200, 1500), f1: r(1600, 1900), dur: 0.12, vol: 0.05, dest }); break;
      case "fizz": this.noise({ dur: 0.08, vol: 0.3, type: "highpass", f0: 4000, dest }); this.noise({ dur: 1.1, vol: 0.07, type: "highpass", f0: 5200, a: 0.05, dest, delay: 0.06 }); break;
      case "sensorPing": this.tone({ type: "sine", f0: 1850, f1: 1500, dur: 0.12, vol: 0.12, dest }); this.tone({ type: "sine", f0: 2450, dur: 0.08, vol: 0.08, dest, delay: 0.14 }); break;
      case "shieldUp": this.tone({ type: "sawtooth", f0: 80, f1: 165, dur: 0.6, vol: 0.06, dest }); this.tone({ type: "sine", f0: 420, f1: 940, dur: 0.5, vol: 0.08, dest }); this.noise({ dur: 0.5, vol: 0.06, type: "highpass", f0: 3500, a: 0.2, dest }); break;
      case "shieldBreak": this.noise({ dur: 0.5, vol: 0.35, type: "highpass", f0: 2500, dest }); for (let i = 0; i < 7; i++) this.tone({ type: "triangle", f0: r(1900, 4200), dur: 0.08, vol: 0.06, dest, delay: r(0, 0.35) }); this.tone({ type: "sine", f0: 600, f1: 90, dur: 0.5, vol: 0.12, dest }); break;
      case "umbrella": this.noise({ dur: 0.18, vol: 0.24, type: "lowpass", f0: 750, f1: 250, dest }); break;
      case "swing": {
        const w = opts.w || "fists";
        const hs = ({ katana: 0.8, machete: 0.88, axe: 0.72, sledge: 0.7, guitar: 0.9, umbrella: 1.2, breadstick: 1.15, shovel: 0.85, chair: 0.8, crt: 0.65, extinguisher: 0.75 }[opts.arme] || 1) * r(0.92, 1.09); // hauteur selon le poids de l'arme
        if (w === "knife") { this.noise({ dur: 0.12 / hs, vol: 0.2, type: "bandpass", f0: 2200 * hs, f1: 5200 * hs, q: 2.5, a: 0.02, dest }); break; }
        if (w === "bat") { this.noise({ dur: 0.32, vol: 0.34, type: "bandpass", f0: 260 * hs, f1: 1100 * hs, q: 1.4, a: 0.08, dest, delay: 0.12 }); break; }
        if (w === "pan") { this.noise({ dur: 0.22, vol: 0.26, type: "bandpass", f0: 500 * hs, f1: 1600 * hs, q: 1.5, a: 0.05, dest, delay: 0.1 }); break; }
        if (w === "baton") { this.noise({ dur: 0.2, vol: 0.22, type: "bandpass", f0: 500, f1: 2000, q: 1.6, a: 0.04, dest }); this.tone({ type: "sawtooth", f0: 120, f1: 110, dur: 0.25, vol: 0.05, dest }); break; }
        const f = r(320, 420);
        this.noise({ dur: 0.17, vol: 0.22, type: "bandpass", f0: f, f1: f * 4.5, q: 1.8, a: 0.04, dest });
        this.tone({ f0: 190, f1: 140, dur: 0.08, vol: 0.04, dest }); break;
      }
      case "meleeHit": { // coup d'arme de mêlée qui touche
        const w = opts.w;
        if (w === "pan") return this.play("panHit", opts);
        if (w === "baton") return this.play("zap", opts);
        if (w === "knife") { this.noise({ dur: 0.06, vol: 0.4, type: "bandpass", f0: 3200, q: 2, dest }); this.tone({ f0: 160, f1: 60, dur: 0.12, vol: 0.4, dest }); this.noise({ dur: 0.1, vol: 0.2, type: "lowpass", f0: 900, f1: 200, dest, delay: 0.02 }); break; }
        if (w === "bat") { this.tone({ f0: 130, f1: 55, dur: 0.2, vol: 0.85, dest }); this.noise({ dur: 0.14, vol: 0.55, type: "lowpass", f0: 1600, f1: 250, dest }); this.noise({ dur: 0.04, vol: 0.4, type: "bandpass", f0: 900, q: 3, dest }); break; }
        return this.play("hit", opts);
      }
      case "panHit": { // poêle : BONG métallique bien satisfaisant
        const rv = this.sfxReverb(), f = r(380, 430);
        this.tone({ f0: 140, f1: 70, dur: 0.12, vol: 0.6, dest });
        this.noise({ dur: 0.03, vol: 0.45, type: "highpass", f0: 2500, dest });
        for (const [m, v, d] of [[1, 0.24, 1.3], [2.76, 0.12, 0.9], [5.4, 0.07, 0.6], [8.93, 0.04, 0.4]]) {
          this.tone({ type: "sine", f0: f * m, f1: f * m * 0.995, dur: d, vol: v, a: 0.002, dest });
          this.tone({ type: "sine", f0: f * m * 1.004, dur: d * 0.8, vol: v * 0.4, a: 0.002, dest: rv });
        }
        break;
      }
      case "zap": // décharge électrique
        this.tone({ type: "sawtooth", f0: 95, f1: 60, dur: 0.28, vol: 0.22, dest });
        this.tone({ type: "square", f0: 1500, f1: 900, dur: 0.12, vol: 0.05, dest });
        for (let i = 0; i < 7; i++) this.noise({ dur: 0.02, vol: r(0.1, 0.25), type: "highpass", f0: 4000, dest, delay: r(0, 0.25) });
        break;
      case "bonk": this.tone({ f0: 320, f1: 140, dur: 0.18, vol: 0.35, dest }); this.tone({ type: "triangle", f0: 640, f1: 300, dur: 0.12, vol: 0.08, dest }); break;
      case "throw": this.noise({ dur: 0.25, vol: 0.22, type: "bandpass", f0: 400, f1: 1700, q: 1.6, a: 0.05, dest }); break;
      case "pin": this.noise({ dur: 0.03, vol: 0.25, type: "bandpass", f0: 2600, q: 5, dest }); this.tone({ type: "triangle", f0: 3300, dur: 0.18, vol: 0.05, dest, delay: 0.02 }); this.play("throw", { ...opts, vol: (opts.vol ?? 1) * 0.8 }); break;
      case "clink": this.tone({ type: "triangle", f0: r(2200, 2700), f1: 1900, dur: 0.09, vol: 0.12, dest }); this.noise({ dur: 0.02, vol: 0.15, type: "highpass", f0: 3000, dest }); break;
      case "clang": this.tone({ type: "triangle", f0: r(900, 1200), f1: 700, dur: 0.3, vol: 0.12, dest }); this.noise({ dur: 0.04, vol: 0.25, type: "highpass", f0: 2500, dest }); break;
      case "boing":
        this.tone({ f0: 190, f1: 560, dur: 0.16, vol: 0.28, dest }); this.tone({ f0: 560, f1: 260, dur: 0.22, vol: 0.18, dest, delay: 0.12 });
        this.tone({ type: "triangle", f0: 380, f1: 900, dur: 0.1, vol: 0.05, dest }); break;
      case "candy": { const n = 1319 * (1 + 0.19 * Math.round(k * 3)); this.tone({ type: "triangle", f0: n, f1: n * 0.98, dur: 0.12, vol: 0.13, dest }); this.tone({ f0: 300, f1: 170, dur: 0.05, vol: 0.2, dest }); break; } // dragée qui rebondit, de plus en plus aigu
      case "candyBurst": // éclat de sucre : coup sourd, croquant, trois notes
        this.tone({ f0: 210, f1: 55, dur: 0.2, vol: 0.6, dest, a: 0.001 }); this.noise({ dur: 0.16, vol: 0.45, type: "lowpass", f0: 3200, f1: 300, a: 0.001, dest }); this.noise({ dur: 0.09, vol: 0.2, type: "highpass", f0: 4200, dest, delay: 0.01 });
        [1568, 2093, 2637].forEach((f, i) => this.tone({ type: "triangle", f0: f * r(0.98, 1.02), dur: 0.14, vol: 0.05, dest, delay: 0.02 + i * 0.035 })); break;
      case "bubbleWrap": this.tone({ f0: 240, f1: 620, dur: 0.24, vol: 0.3, dest, a: 0.02 }); this.tone({ f0: 470, f1: 1150, dur: 0.18, vol: 0.1, dest, delay: 0.08 }); this.noise({ dur: 0.22, vol: 0.09, type: "bandpass", f0: 900, f1: 2200, q: 2, a: 0.04, dest }); break;
      case "bubblePop": this.tone({ f0: 1250, f1: 260, dur: 0.055, vol: 0.4, dest, a: 0.001 }); this.noise({ dur: 0.045, vol: 0.35, type: "highpass", f0: 2600, a: 0.001, dest }); this.noise({ dur: 0.16, vol: 0.07, type: "bandpass", f0: 3400, q: 2, dest, delay: 0.03 }); break;
      case "poof": this.noise({ dur: 0.35, vol: 0.5, type: "lowpass", f0: 900, f1: 150, a: 0.01, dest }); this.tone({ f0: 80, f1: 40, dur: 0.22, vol: 0.4, dest }); break;
      case "cluck":
        this.tone({ type: "triangle", f0: r(560, 640), f1: 430, dur: 0.07, vol: 0.14, dest }); this.tone({ type: "triangle", f0: r(650, 720), f1: 380, dur: 0.1, vol: 0.14, dest, delay: 0.1 });
        this.noise({ dur: 0.05, vol: 0.06, type: "bandpass", f0: 1800, q: 3, dest, delay: 0.1 }); break;
      case "rocketLaunch":
        this.noise({ dur: 0.7, vol: 0.7, type: "bandpass", f0: 300, f1: 2000, q: 1.2, a: 0.01, dest }); this.tone({ f0: 80, f1: 38, dur: 0.35, vol: 0.7, dest });
        this.noise({ dur: 1.2, vol: 0.2, type: "lowpass", f0: 1200, f1: 200, dest: this.sfxReverb() }); break;
      case "drop": if (opts.arme) joueLacher(this, opts.arme, dest); else { const h = r(0.9, 1.12); this.noise({ dur: 0.08, vol: 0.25, type: "lowpass", f0: 900 * h, dest }); this.tone({ f0: 140 * h, f1: 80 * h, dur: 0.08, vol: 0.2, dest }); } break;
      case "burn": for (let i = 0; i < 4; i++) this.noise({ dur: 0.03, vol: r(0.05, 0.12), type: "highpass", f0: r(2500, 5000), dest, delay: r(0, 0.3) }); break;
      case "twang": this.tone({ type: "triangle", f0: r(1900, 2500), f1: r(600, 800), dur: 0.22, vol: 0.1, dest }); break;
      case "unlock":
        [0, 4, 7, 12].forEach((n, i) => this.tone({ type: "triangle", f0: 523 * 2 ** (n / 12), dur: 0.3, vol: 0.12, dest, delay: i * 0.09 }));
        this.tone({ f0: 1046, dur: 0.6, vol: 0.06, dest, delay: 0.36 }); break;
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
      case "groink": groinkGroink(this, dest, opts.cochon); break;
      case "cochonJeu": sonAttrape(this, dest, opts); break;
      case "cochonFx": sonEffet(this, dest, opts, groinkGroink); break;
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
        const rv = this.sfxReverb(), big = opts.big ? 1.4 : opts.small ? 0.6 : 1;
        if (opts.big) { this.tone({ f0: 40, f1: 18, dur: 2.6, vol: 1.0, dest, a: 0.004 }); this.noise({ dur: 3.5, vol: 0.5, type: "lowpass", f0: 600, f1: 40, dest: rv, delay: 0.1 }); }
        this.tone({ f0: 55, f1: 22, dur: 1.6 * big, vol: 1.0, dest, a: 0.002 });                     // sub
        this.noise({ dur: 2.6, vol: 0.9, type: "lowpass", f0: 2400, f1: 60, a: 0.002, dest });  // souffle
        this.noise({ dur: 2.0, vol: 0.5, type: "lowpass", f0: 1500, f1: 80, dest: rv });
        this.noise({ dur: 0.08, vol: 0.8, type: "highpass", f0: 1500, dest });                  // claquement
        this.noise({ dur: 0.02, vol: 0.9, type: "highpass", f0: 4500, a: 0.0005, dest });       // onde de choc (attaque très sèche)
        this.noise({ dur: 0.5 * big, vol: 0.6, type: "bandpass", f0: 420, f1: 120, q: 0.9, a: 0.002, dest }); // corps médium
        this.tone({ type: "triangle", f0: 32, f1: 20, dur: 2.2 * big, vol: 0.5, dest, a: 0.05, delay: 0.05 }); // grondement qui roule
        for (let i = 0; i < 3; i++) this.noise({ dur: 0.9, vol: 0.18 / (i + 1), type: "lowpass", f0: 900, f1: 100, dest: rv, delay: 0.35 + i * r(0.35, 0.6) }); // échos sur le décor
        for (let i = 0; i < 8; i++) this.noise({ dur: r(0.03, 0.08), vol: r(0.04, 0.1), type: "bandpass", f0: r(700, 2200), q: 3, dest, delay: r(0.8, 2.2) }); // débris qui retombent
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
        const rv = this.sfxReverb(), far = opts.far ? 0.5 : 1, w = opts.w || "pistol";
        if (opts.s || w === "silenced") { // silencieux : "pfft" sourd + bruit mécanique, porte peu
          const heavy = w === "sniper" || w === "sniper_heavy" ? 1.6 : w === "ar" || w === "ak" || w === "dmr" ? 1.25 : 1, pv = r(0.93, 1.07);
          this.noise({ dur: 0.05 * heavy, vol: 0.4 * heavy, type: "bandpass", f0: 1100 * pv, f1: 500, q: 1.4, a: 0.0008, dest }); // "thup" du gaz piégé
          this.noise({ dur: 0.09, vol: 0.18, type: "lowpass", f0: 2600, f1: 300, a: 0.002, dest, delay: 0.004 }); // souffle d'air
          this.tone({ f0: 95 * pv, f1: 50, dur: 0.06, vol: 0.2 * heavy, dest, a: 0.001 });
          if (!opts.far) { // mécanique : culasse qui recule et revient (clac-clic métallique), bien audible quand le tir est étouffé
            this.noise({ dur: 0.018, vol: 0.16, type: "bandpass", f0: r(2600, 3200), q: 5, dest, delay: 0.012 });
            this.tone({ type: "triangle", f0: r(1700, 2100), f1: 1200, dur: 0.025, vol: 0.06, dest, delay: 0.012 });
            this.noise({ dur: 0.02, vol: 0.13, type: "bandpass", f0: r(3400, 4200), q: 6, dest, delay: r(0.045, 0.06) });
          }
          this.noise({ dur: 0.25 * heavy, vol: 0.05 * heavy, type: "lowpass", f0: 800, f1: 200, dest: rv });
          break;
        }
        if (w === "shotgun" || w === "tacshotgun") { // pompe : énorme détonation grave
          const t = w === "tacshotgun" ? 0.8 : 1;
          this.noise({ dur: 0.12 * t, vol: 1.0 * far, type: "highpass", f0: 600, a: 0.001, dest });
          this.noise({ dur: 0.45 * t, vol: 0.9 * t, type: "lowpass", f0: 2500, f1: 150, a: 0.001, dest });
          this.tone({ f0: 110 / t, f1: 35, dur: 0.35 * t, vol: 0.9, dest, a: 0.001 });
          this.noise({ dur: 1.4 * t, vol: 0.35, type: "lowpass", f0: 1200, f1: 150, dest: rv });
          break;
        }
        if (w === "sniper" || w === "sniper_heavy") { // claquement énorme + écho qui roule au loin
          const h = w === "sniper_heavy" ? 1.35 : 1;
          this.noise({ dur: 0.1, vol: 1.0 * far * h, type: "highpass", f0: 800, a: 0.001, dest });
          this.noise({ dur: 0.4 * h, vol: 0.9, type: "lowpass", f0: 3000, f1: 120, a: 0.001, dest });
          this.tone({ f0: 140 / h, f1: 28, dur: 0.35 * h, vol: 1.0, dest, a: 0.001 });
          if (h > 1) this.tone({ f0: 50, f1: 22, dur: 0.9, vol: 0.9, dest, a: 0.002 });
          this.noise({ dur: 2.2 * h, vol: 0.45 * h, type: "lowpass", f0: 1400, f1: 90, dest: rv });
          this.noise({ dur: 0.5, vol: 0.18 * h, type: "lowpass", f0: 900, f1: 120, dest, delay: 0.32 });
          if (h > 1) this.noise({ dur: 0.7, vol: 0.12, type: "lowpass", f0: 700, f1: 90, dest, delay: 0.75 });
          break;
        }
        if (w === "rpg") return this.play("rocketLaunch", opts);
        if (w === "chicken") { this.noise({ dur: 0.08, vol: 0.4, type: "lowpass", f0: 1500, dest }); this.tone({ f0: 160, f1: 70, dur: 0.1, vol: 0.4, dest }); return this.play("cluck", opts); }
        if (w === "dragee") { // Lance-dragées : « poc » de bouchon et petite clochette de sucre
          this.tone({ f0: r(380, 430), f1: 150, dur: 0.09, vol: 0.5, dest, a: 0.001 }); this.noise({ dur: 0.05, vol: 0.28 * far, type: "bandpass", f0: 1500, q: 1.4, dest });
          const n = [1047, 1175, 1319, 1568][Math.floor(Math.random() * 4)]; this.tone({ type: "triangle", f0: n, dur: 0.16, vol: 0.07, dest, delay: 0.02 }); break;
        }
        if (w === "bulle") { // Canon à bulles : souffle mouillé, « bloup » qui monte
          this.noise({ dur: 0.2, vol: 0.22, type: "bandpass", f0: 700, f1: 1500, q: 1.2, a: 0.02, dest }); this.tone({ f0: 170, f1: 520, dur: 0.17, vol: 0.42, dest, a: 0.01 }); this.tone({ f0: 330, f1: 900, dur: 0.1, vol: 0.13, dest, delay: 0.13 }); break;
        }
        if (w === "sausage") { this.tone({ f0: 320, f1: 110, dur: 0.12, vol: 0.4, dest }); this.noise({ dur: 0.08, vol: 0.35, type: "lowpass", f0: 1200, f1: 300, dest }); break; }
        if (w === "pillow") { this.noise({ dur: 0.25, vol: 0.55, type: "lowpass", f0: 700, f1: 120, a: 0.004, dest }); this.tone({ f0: 90, f1: 45, dur: 0.2, vol: 0.5, dest }); break; }
        if (w === "pulse") { // canon à impulsion : aspiration très brève, coup grave qui descend, souffle qui file
          this.tone({ type: "triangle", f0: 260, f1: 900, dur: 0.05, vol: 0.18, dest });
          this.tone({ f0: 210, f1: 32, dur: 0.42, vol: 1.0, dest, a: 0.002, delay: 0.03 });
          this.tone({ type: "sawtooth", f0: 520, f1: 60, dur: 0.24, vol: 0.12, dest, delay: 0.03 });
          this.noise({ dur: 0.5, vol: 0.7 * far, type: "lowpass", f0: 2600, f1: 140, a: 0.004, dest, delay: 0.03 });
          this.noise({ dur: 1.1, vol: 0.2, type: "lowpass", f0: 900, f1: 90, dest: rv, delay: 0.05 });
          break;
        }
        if (w === "charge") { // pistolet à charge : décharge électrique, plus forte une fois chargé
          const c = 0.5 + (opts.k || 0) * 0.7;
          this.tone({ type: "sawtooth", f0: 1900, f1: 160, dur: 0.22, vol: 0.18 * c, dest });
          this.noise({ dur: 0.12, vol: 0.6 * c * far, type: "highpass", f0: 1100, a: 0.001, dest });
          this.tone({ f0: 150, f1: 40, dur: 0.2, vol: 0.6 * c, dest, a: 0.001 });
          this.noise({ dur: 0.6, vol: 0.18 * c, type: "lowpass", f0: 1600, f1: 200, dest: rv });
          break;
        }
        if (w === "ricochet") { this.noise({ dur: 0.07, vol: 0.7 * far, type: "highpass", f0: 1300, a: 0.001, dest }); this.tone({ f0: 170, f1: 60, dur: 0.12, vol: 0.5, dest, a: 0.001 }); this.tone({ type: "triangle", f0: 2400, f1: 900, dur: 0.18, vol: 0.06, dest, delay: 0.02 }); break; }
        if (w === "smg") { // rafale légère et sèche
          this.noise({ dur: 0.05, vol: 0.65 * far, type: "highpass", f0: 1400, a: 0.001, dest });
          this.noise({ dur: 0.12, vol: 0.45, type: "lowpass", f0: 4200, f1: 500, a: 0.001, dest });
          this.tone({ f0: 220, f1: 80, dur: 0.08, vol: 0.45, dest, a: 0.001 });
          this.noise({ dur: 0.35, vol: 0.12, type: "lowpass", f0: 1800, f1: 300, dest: rv });
          break;
        }
        if (w === "ak" || w === "lmg") { // plus grave et plus lourd que le fusil d'assaut
          const h = w === "lmg" ? 1.1 : 1;
          this.noise({ dur: 0.08, vol: 0.85 * far, type: "highpass", f0: 900, a: 0.001, dest });
          this.noise({ dur: 0.2 * h, vol: 0.65, type: "lowpass", f0: 3200, f1: 300, a: 0.001, dest });
          this.tone({ f0: 150 / h, f1: 45, dur: 0.16 * h, vol: 0.7, dest, a: 0.001 });
          this.noise({ dur: 0.7, vol: 0.2, type: "lowpass", f0: 1500, f1: 200, dest: rv });
          break;
        }
        if (w === "revolver") {
          this.noise({ dur: 0.1, vol: 1.0 * far, type: "highpass", f0: 800, a: 0.001, dest });
          this.noise({ dur: 0.32, vol: 0.8, type: "lowpass", f0: 3200, f1: 200, a: 0.001, dest });
          this.tone({ f0: 125, f1: 36, dur: 0.3, vol: 0.85, dest, a: 0.001 });
          this.noise({ dur: 1.3, vol: 0.32, type: "lowpass", f0: 1400, f1: 150, dest: rv });
          break;
        }
        if (w === "ar") { // fusil : claquement sec et court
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
      case "dryfire": { const h = Math.sqrt(VOIX[opts.arme] || 1) * r(0.93, 1.07); this.noise({ dur: 0.03, vol: 0.2, type: "bandpass", f0: 2500 * h, q: 4, dest }); this.tone({ type: "triangle", f0: 1300 * h, dur: 0.03, vol: 0.04, dest, delay: r(0.004, 0.012) }); break; }
      case "reload": { // chaque geste est monté dans sa propre image, à l'heure exacte fixée ici (voir etale)
        const D = opts.dur || 1.5, m = opts.mode || "mag", t0 = this.ctx.currentTime, gestes = [], pose = (delay, fn) => gestes.push([t0 + delay, fn]);
        const h = Math.sqrt(VOIX[opts.arme] || 1) * r(0.96, 1.04); // chaque arme a son timbre, et deux rechargements ne sonnent jamais pareil
        const click = (f, v, at) => { f *= h * r(0.97, 1.03); this.noise({ dur: 0.04, vol: v, type: "bandpass", f0: f, q: 5, dest, at }); this.tone({ type: "triangle", f0: f * 0.55, dur: 0.04, vol: v * 0.2, dest, at }); };
        const slide = (f0, f1, v, at, d = 0.12) => this.noise({ dur: d, vol: v, type: "bandpass", f0: f0 * h, f1: f1 * h, q: 3, a: 0.02, dest, at });
        const thunk = (v, at) => { this.tone({ f0: 170 * h, f1: 85 * h, dur: 0.08, vol: v, dest, at }); this.noise({ dur: 0.05, vol: v * 0.6, type: "bandpass", f0: 1100 * h, q: 3, dest, at }); };
        if (m === "shell") { // distant : chaque cartouche puis la pompe
          for (let i = 0; i < (opts.shells || 0); i++) { pose((i + 1) * (opts.shellTime || 0.5) - 0.06, t => click(1500, 0.2, t)); pose((i + 1) * (opts.shellTime || 0.5) - 0.04, at => this.tone({ type: "triangle", f0: 700, dur: 0.05, vol: 0.05, dest, at })); }
          if (opts.shells) { pose(opts.shells * opts.shellTime + 0.12, t => slide(1300, 900, 0.22, t, 0.07)); pose(opts.shells * opts.shellTime + 0.26, t => slide(900, 1400, 0.22, t, 0.07)); }
        } else if (m === "cylinder") { // barillet : ouvrir, éjecter les douilles, 6 cartouches, refermer
          pose(D * 0.08, t => click(1700, 0.25, t));
          for (let i = 0; i < 6; i++) pose(D * 0.2 + i * 0.025, at => this.tone({ type: "triangle", f0: r(3000, 4200), dur: 0.06, vol: 0.05, dest, at }));
          for (let i = 0; i < 6; i++) pose(D * (0.38 + i * 0.065), t => click(r(1200, 1500), 0.12, t));
          pose(D * 0.88, t => click(2300, 0.32, t));
        } else if (m === "single") { // culasse : lever, tirer, insérer, pousser, verrouiller
          pose(D * 0.08, t => click(1500, 0.25, t)); pose(D * 0.15, t => slide(900, 1500, 0.22, t)); pose(D * 0.45, t => click(1100, 0.2, t)); pose(D * 0.47, t => thunk(0.15, t));
          pose(D * 0.74, t => slide(1500, 900, 0.22, t)); pose(D * 0.86, t => click(2100, 0.3, t));
        } else if (m === "rocket") { // tube qui glisse puis se verrouille
          pose(D * 0.35, at => this.tone({ f0: 100, f1: 60, dur: 0.2, vol: 0.35, dest, at })); pose(D * 0.42, t => slide(500, 900, 0.22, t, 0.3));
          pose(D * 0.8, t => click(1800, 0.3, t)); pose(D * 0.82, t => thunk(0.25, t));
        } else if (opts.w === "flame") {
          pose(D * 0.3, at => this.noise({ dur: 0.5, vol: 0.2, type: "highpass", f0: 3000, a: 0.05, dest, at })); pose(D * 0.7, t => thunk(0.3, t)); pose(D * 0.85, t => click(1600, 0.25, t));
        } else { // chargeur : déverrouillage, sortie, insertion, armement
          pose(D * 0.1, t => click(1800, 0.22, t)); pose(D * 0.2, t => slide(700, 1300, 0.16, t)); pose(D * 0.6, t => thunk(0.3, t)); pose(D * 0.62, t => click(1300, 0.22, t));
          pose(D * 0.84, t => slide(1600, 2400, 0.25, t, 0.06)); pose(D * 0.9, t => click(2400, 0.32, t));
        }
        this.etale(gestes); break;
      }
      case "shellIn": { const h = r(0.92, 1.1); this.noise({ dur: 0.05, vol: 0.22, type: "bandpass", f0: 1500 * h, q: 5, dest }); this.tone({ type: "triangle", f0: 700 * h, dur: 0.05, vol: 0.05, dest, delay: r(0.015, 0.028) }); break; }
      case "pumpBack": { // pompe tirée : glissement du métal sur le tube, puis la butée
        const h = r(0.95, 1.05), d = opts.dur || 0.15; this.noise({ dur: d, vol: 0.2, type: "bandpass", f0: 850 * h, f1: 1900 * h, q: 2.2, a: 0.012, dest }); this.noise({ dur: d * 0.9, vol: 0.06, type: "highpass", f0: 4200, a: 0.02, dest });
        this.noise({ dur: 0.035, vol: 0.42, type: "bandpass", f0: 1650 * h, q: 2.6, dest, delay: d * 0.94 }); this.noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: 3300 * h, q: 5, dest, delay: d * 0.97 }); this.tone({ f0: 190 * h, f1: 88 * h, dur: 0.07, vol: 0.2, dest, delay: d * 0.94 }); this.tone({ type: "triangle", f0: 1180 * h, f1: 930 * h, dur: 0.05, vol: 0.05, dest, delay: d * 0.95 }); break;
      }
      case "pumpFwd": { // pompe repoussée : la cartouche monte, puis la culasse verrouille
        const h = r(0.95, 1.05), d = opts.dur || 0.14; this.noise({ dur: d, vol: 0.19, type: "bandpass", f0: 1800 * h, f1: 900 * h, q: 2.2, a: 0.01, dest }); this.noise({ dur: 0.02, vol: 0.13, type: "bandpass", f0: 2500 * h, q: 5, dest, delay: d * 0.4 });
        this.noise({ dur: 0.04, vol: 0.5, type: "bandpass", f0: 1350 * h, q: 2.2, dest, delay: d * 0.94 }); this.noise({ dur: 0.045, vol: 0.26, type: "bandpass", f0: 2700 * h, q: 5, dest, delay: d * 0.99 }); this.tone({ f0: 215 * h, f1: 84 * h, dur: 0.085, vol: 0.27, dest, delay: d * 0.94 }); this.tone({ type: "triangle", f0: 1420 * h, f1: 1050 * h, dur: 0.045, vol: 0.05, dest, delay: d * 0.98 }); break;
      }
      case "pump": this.noise({ dur: 0.07, vol: 0.26, type: "bandpass", f0: 1300, f1: 900, q: 3, dest }); this.noise({ dur: 0.07, vol: 0.26, type: "bandpass", f0: 900, f1: 1500, q: 3, dest, delay: 0.14 }); this.tone({ f0: 160, f1: 90, dur: 0.06, vol: 0.12, dest, delay: 0.15 }); break;
      case "equip": joueDegaine(this, opts.arme || "fists", dest); break;
      case "impact": // balle qui touche le décor
        if (mat === "cloth") break; // parapluie : son « umbrella »
        if (mat === "metal") { this.tone({ type: "triangle", f0: r(1800, 2600), f1: r(900, 1400), dur: 0.25, vol: 0.12, dest }); this.noise({ dur: 0.04, vol: 0.3, type: "highpass", f0: 2500, dest }); }
        else if (mat === "wood") this.noise({ dur: 0.07, vol: 0.35, type: "bandpass", f0: r(700, 1000), q: 3, dest });
        else this.noise({ dur: 0.06, vol: 0.35, type: "bandpass", f0: r(1500, 2500), q: 1.5, dest });
        break;
      case "objetSol": { // chargeur, bouteille vide ou bouchon qui touche le sol
        const h = r(0.9, 1.12);
        if (mat === "verre") { this.tone({ type: "triangle", f0: 2300 * h, f1: 2050 * h, dur: 0.13, vol: 0.1, dest }); this.tone({ type: "sine", f0: 3650 * h, dur: 0.09, vol: 0.05, dest }); this.noise({ dur: 0.03, vol: 0.12, type: "bandpass", f0: 3000 * h, q: 2, dest }); }
        else if (mat === "liege") this.noise({ dur: 0.025, vol: 0.09, type: "bandpass", f0: 1100 * h, q: 3, dest });
        else if (mat === "cartouche") { this.noise({ dur: 0.03, vol: 0.13, type: "bandpass", f0: 1250 * h, q: 2.5, dest }); this.tone({ type: "triangle", f0: 2150 * h, f1: 1900 * h, dur: 0.06, vol: 0.045, dest, delay: 0.004 }); this.tone({ type: "sine", f0: 640 * h, f1: 520 * h, dur: 0.045, vol: 0.05, dest }); }
        else if (mat === "plastique") { this.noise({ dur: 0.045, vol: 0.17, type: "bandpass", f0: 900 * h, q: 2, dest }); this.tone({ type: "triangle", f0: 420 * h, f1: 300 * h, dur: 0.05, vol: 0.05, dest }); }
        else { this.noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: 1700 * h, q: 2.5, dest }); this.tone({ type: "triangle", f0: 980 * h, f1: 760 * h, dur: 0.08, vol: 0.07, dest }); this.tone({ f0: 190 * h, f1: 110 * h, dur: 0.05, vol: 0.08, dest }); }
        break;
      }
      case "flesh":
        this.tone({ f0: r(120, 150), f1: 60, dur: 0.1, vol: 0.5, dest });
        this.noise({ dur: 0.06, vol: 0.35, type: "bandpass", f0: 900, q: 1.5, dest }); break;
      case "headshot":
        this.tone({ type: "triangle", f0: 1900, dur: 0.12, vol: 0.15, dest }); this.tone({ type: "triangle", f0: 2850, dur: 0.2, vol: 0.1, dest, delay: 0.05 }); break;

      // ---- Soin / objets / glissade ----
      case "bandage": for (let i = 0; i < 6; i++) this.noise({ dur: 0.18, vol: 0.08, type: "bandpass", f0: r(1500, 3000), q: 1.5, a: 0.06, dest, delay: i * 0.3 }); break;
      case "drink": for (let i = 0; i < 4; i++) { this.tone({ f0: r(180, 260), f1: r(90, 140), dur: 0.12, vol: 0.12, type: "sine", dest, delay: i * 0.28 }); this.noise({ dur: 0.1, vol: 0.05, type: "lowpass", f0: 900, dest, delay: i * 0.28 + 0.05 }); } break;
      case "jetpack": this.noise({ dur: 0.9, vol: 0.35, type: "lowpass", f0: 700, f1: 260, a: 0.02, dest }); this.tone({ f0: 90, f1: 45, dur: 0.6, vol: 0.18, type: "sawtooth", dest }); this.noise({ dur: 0.25, vol: 0.2, type: "highpass", f0: 2500, dest }); break;
      case "smoke": this.noise({ dur: 2.2, vol: 0.18, type: "bandpass", f0: 1800, f1: 900, q: 0.8, a: 0.05, dest }); break;
      case "shieldHit": this.tone({ f0: 1400, f1: 900, dur: 0.12, vol: 0.12, type: "triangle", dest }); this.noise({ dur: 0.08, vol: 0.06, type: "highpass", f0: 4000, dest }); break;
      case "healed": this.tone({ f0: 520, f1: 780, dur: 0.3, vol: 0.12, dest }); this.tone({ f0: 1040, dur: 0.4, vol: 0.06, dest, delay: 0.12 }); break;
      case "inject": // clic du stylo injecteur, piqûre et souffle coupé
        this.noise({ dur: 0.02, vol: 0.35, type: "bandpass", f0: 3200, q: 4, dest }); this.tone({ type: "triangle", f0: 2400, f1: 1600, dur: 0.04, vol: 0.12, dest });
        this.noise({ dur: 0.12, vol: 0.12, type: "highpass", f0: 5000, dest, delay: 0.05 }); this.noise({ dur: 0.35, vol: 0.12, type: "bandpass", f0: 700, f1: 400, q: 3, a: 0.02, dest, delay: 0.12 }); break;
      case "adrenaline": // battement de cœur qui s'emballe + montée
        for (let i = 0; i < 5; i++) { const d = i * (0.34 - i * 0.04); this.tone({ f0: 62, f1: 40, dur: 0.12, vol: 0.5, dest, delay: d }); this.tone({ f0: 55, f1: 38, dur: 0.1, vol: 0.35, dest, delay: d + 0.13 }); }
        this.tone({ type: "sawtooth", f0: 140, f1: 520, dur: 1.1, vol: 0.05, dest, a: 0.3 }); this.noise({ dur: 1.0, vol: 0.06, type: "bandpass", f0: 600, f1: 3000, q: 1, a: 0.4, dest }); break;
      case "dash": // lame qui fend l'air + appel du pied
        this.noise({ dur: 0.22, vol: 0.32, type: "bandpass", f0: 900, f1: 4200, q: 1.6, a: 0.01, dest }); this.noise({ dur: 0.16, vol: 0.18, type: "highpass", f0: 5000, dest, delay: 0.04 });
        this.tone({ type: "triangle", f0: 3400, f1: 2200, dur: 0.25, vol: 0.05, dest, delay: 0.05 }); this.noise({ dur: 0.08, vol: 0.2, type: "lowpass", f0: 600, dest }); break;
      case "spray": for (let i = 0; i < 3; i++) this.noise({ dur: 0.35, vol: 0.1, type: "highpass", f0: 3500, a: 0.03, dest, delay: 0.3 + i * 0.5 }); break;
      case "levelup": // passe de combat : montée de niveau
        [523, 659, 784, 1047].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 0.35, vol: 0.12, dest, delay: i * 0.09 })); this.tone({ f0: 1568, dur: 0.6, vol: 0.06, dest, delay: 0.36 }); break;
      case "xp": this.tone({ type: "triangle", f0: 1250, f1: 1650, dur: 0.07, vol: 0.05, dest }); break;
      case "pickup": this.tone({ type: "triangle", f0: 880, dur: 0.1, vol: 0.1, dest }); this.tone({ type: "triangle", f0: 1320, dur: 0.18, vol: 0.08, dest, delay: 0.08 }); break;
      case "slide": // frottement de la semelle et des vêtements, graviers projetés
        this.noise({ dur: 0.95, vol: 0.3, type: "bandpass", f0: mat === "metal" ? 1400 : mat === "grass" ? 1100 : 700, f1: 280, q: 1.2, a: 0.03, dest });
        this.noise({ dur: 0.35, vol: 0.12, type: "bandpass", f0: 500, f1: 1500, q: 1, a: 0.02, dest });
        this.noise({ dur: 0.8, vol: 0.06, type: "bandpass", f0: 2400, q: 0.8, a: 0.05, dest });
        if (mat !== "metal") for (let i = 0; i < 6; i++) this.tone({ type: "triangle", f0: r(1800, 3500), dur: 0.025, vol: 0.02, dest, delay: r(0.05, 0.7) }); break;

      case "emote": this.tone({ f0: 660, f1: 990, dur: 0.15, vol: 0.12, dest }); this.tone({ f0: 1320, dur: 0.3, vol: 0.06, dest, delay: 0.08 }); break;
      case "wheel": this.tone({ type: "triangle", f0: 1500, dur: 0.03, vol: 0.06, dest }); break;
      case "spawn": this.noise({ dur: 0.7, vol: 0.12, type: "bandpass", f0: 2400, f1: 300, q: 2, a: 0.05, dest }); this.tone({ f0: 330, f1: 660, dur: 0.4, vol: 0.08, dest }); break;
    }
  }

  /** Son d'un contact avec une surface : g = force (0.3 léger … 2.5 violent), land = impact lourd. */
  /** Son continu (lance-flammes, charge). Renvoie { set({vol, pan, k}), stop() }. */
  loop(name, opts = {}) {
    const ctx = this.ctx, none = { set() {}, stop() {} };
    if (!ctx || ctx.state !== "running") return none;
    const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, t = ctx.currentTime;
    g.gain.value = Math.max(0.0001, opts.vol ?? 1); if (p) { p.pan.value = opts.pan || 0; g.connect(p).connect(this.sfx); } else g.connect(this.sfx);
    const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 0.08); env.connect(g);
    const srcs = []; let setK = () => {};
    if (name === "flame") {
      const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 850; f.Q.value = 0.8;
      const v = ctx.createGain(); v.gain.value = 0.55; s.connect(f).connect(v).connect(env); s.start(t, Math.random() * 1.5); srcs.push(s);
      const s2 = ctx.createBufferSource(); s2.buffer = this.noiseBuf; s2.loop = true;
      const f2 = ctx.createBiquadFilter(); f2.type = "bandpass"; f2.frequency.value = 2600; f2.Q.value = 2;
      const v2 = ctx.createGain(); v2.gain.value = 0.08; s2.connect(f2).connect(v2).connect(env); s2.start(t, Math.random() * 1.5); srcs.push(s2);
    } else if (name === "charge") {
      const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 220;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1400;
      const v = ctx.createGain(); v.gain.value = 0.05; o.connect(f).connect(v).connect(env); o.start(t); srcs.push(o);
      const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = 440; const v2 = ctx.createGain(); v2.gain.value = 0.04; o2.connect(v2).connect(env); o2.start(t); srcs.push(o2);
      setK = k => { o.frequency.setTargetAtTime(220 + 700 * k, ctx.currentTime, 0.05); o2.frequency.setTargetAtTime(440 + 1400 * k, ctx.currentTime, 0.05); };
      const t0 = performance.now(), dur = (opts.dur || 1.2) * 1000, tick = setInterval(() => setK(Math.min(1, (performance.now() - t0) / dur)), 50);
      srcs.push({ stop: () => clearInterval(tick) });
    }
    if (name === "choco") srcs.push(...chocoLoop(this, env));
    for (const s of srcs) this.keep(s, Infinity);
    let stopped = false;
    return {
      set: o => { if (stopped) return; const now = ctx.currentTime; if (o.vol != null) g.gain.setTargetAtTime(Math.max(0.0001, o.vol), now, 0.06); if (o.pan != null && p) p.pan.setTargetAtTime(Math.max(-1, Math.min(1, o.pan)), now, 0.06); if (o.k != null) setK(o.k); },
      stop: () => { if (stopped) return; stopped = true; const now = ctx.currentTime; env.gain.setTargetAtTime(0.0001, now, 0.05); for (const s of srcs) try { s.stop(now + 0.3); } catch {} this.live = this.live.filter(l => !srcs.includes(l.src)); },
    };
  }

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
  // ---------- Musique des emotes : vrais morceaux (batterie, basse filtrée, accords, guitare saturée, réverb, compression) ----------
  musicKit(dest) {
    const ctx = this.ctx, mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const bus = ctx.createGain(), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    bus.connect(comp).connect(dest);
    const rvSend = ctx.createGain(), wet = dest.wet = ctx.createGain(); rvSend.gain.value = 0.22; wet.gain.value = dest.wetK ?? 1; rvSend.connect(wet).connect(this.sfxReverb()); // l'écho baisse avec la distance, comme le morceau
    const dly = ctx.createDelay(1); const fb = ctx.createGain(); fb.gain.value = 0.32; const dlyOut = ctx.createGain(); dlyOut.gain.value = 0.25;
    dly.connect(fb).connect(dly); dly.connect(dlyOut).connect(bus);
    const T = d => ctx.currentTime + 0.05 + d, nodes = [];
    const envG = (t, a, peak, d, rel = 0.05) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0.0001, t + d, rel); return g; };
    const osc = (type, f, t, d, detune = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune; o.start(t); o.stop(t + d + 0.6); nodes.push(o); return o; };
    const noiseSrc = (t, d) => { const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(t, Math.random()); s.stop(t + d + 0.3); nodes.push(s); return s; };
    const dist = (() => { const sh = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = Math.tanh(x * 6) * 0.9; } sh.curve = c; sh.oversample = "2x"; return sh; })();
    const K = {
      kick(d, v = 1) { const t = T(d), o = osc("sine", 160, t, 0.4); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); const g = envG(t, 0.002, 0.95 * v, 0.18, 0.08); o.connect(g).connect(bus);
        const c = noiseSrc(t, 0.02), f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 2500; const gc = envG(t, 0.001, 0.25 * v, 0.008, 0.01); c.connect(f).connect(gc).connect(bus); },
      snare(d, v = 1) { const t = T(d), n = noiseSrc(t, 0.25), f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.7; const g = envG(t, 0.001, 0.5 * v, 0.06, 0.06); n.connect(f).connect(g); g.connect(bus); g.connect(rvSend);
        const o = osc("triangle", 200, t, 0.15); o.frequency.exponentialRampToValueAtTime(150, t + 0.1); o.connect(envG(t, 0.001, 0.35 * v, 0.05, 0.04)).connect(bus); },
      clap(d, v = 1) { const t = T(d), f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1400; f.Q.value = 1.2; f.connect(bus); f.connect(rvSend);
        for (const o of [0, 0.011, 0.022]) { const n = noiseSrc(t + o, 0.15); n.connect(envG(t + o, 0.001, 0.45 * v, o === 0.022 ? 0.08 : 0.008, 0.04)).connect(f); } },
      hat(d, open = false, v = 1) { const t = T(d), n = noiseSrc(t, 0.3), f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7500; n.connect(f).connect(envG(t, 0.001, (open ? 0.16 : 0.12) * v, open ? 0.16 : 0.025, open ? 0.08 : 0.02)).connect(bus); },
      bass(d, m, len, type = "sawtooth", cut = 900, v = 1) { const t = T(d), o = osc(type, mtof(m), t, len), s = osc("sine", mtof(m - 12), t, len), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 6;
        f.frequency.setValueAtTime(cut * 2.5, t); f.frequency.exponentialRampToValueAtTime(cut * 0.4, t + len * 0.8); const g = envG(t, 0.005, 0.32 * v, len * 0.85, 0.04); o.connect(f).connect(g).connect(bus); s.connect(envG(t, 0.005, 0.25 * v, len * 0.85, 0.04)).connect(bus); },
      chord(d, notes, len, v = 1, bright = 2400) { const t = T(d), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = bright; f.Q.value = 0.8; const g = envG(t, 0.01, 0.07 * v, len, 0.12); f.connect(g); g.connect(bus); g.connect(rvSend);
        for (const m of notes) for (const dt of [-9, 9]) osc("sawtooth", mtof(m), t, len + 0.4, dt).connect(f); },
      pluck(d, m, len, v = 1, type = "square") { const t = T(d), o = osc(type, mtof(m), t, len), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(600, t + 0.25);
        const g = envG(t, 0.004, 0.11 * v, len, 0.06); o.connect(f).connect(g); g.connect(bus); g.connect(dly); },
      lead(d, m, len, v = 1) { const t = T(d), o = osc("sawtooth", mtof(m), t, len, 6), o2 = osc("square", mtof(m), t, len, -6), lfo = osc("sine", 5.5, t, len), lg = ctx.createGain(); lg.gain.value = 9; lfo.connect(lg).connect(o.detune);
        const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 3200; const g = envG(t, 0.02, 0.08 * v, len, 0.1); o.connect(f); o2.connect(f); f.connect(g); g.connect(bus); g.connect(dly); g.connect(rvSend); },
      keys(d, notes, len, v = 1) { // piano électrique : sinus + harmonique douce, trémolo, attaque légère
        const t = T(d), g = envG(t, 0.012, 0.06 * v, len, 0.3), trem = osc("sine", 4.2, t, len + 0.5), tg = ctx.createGain(); tg.gain.value = 0.25; const mod = ctx.createGain(); mod.gain.value = 1; trem.connect(tg).connect(mod.gain);
        const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1800; f.connect(mod).connect(g); g.connect(bus); g.connect(rvSend);
        for (const m of notes) { osc("sine", mtof(m), t, len + 0.4).connect(f); const h = osc("triangle", mtof(m) * 2, t, len * 0.5); const hg = ctx.createGain(); hg.gain.value = 0.25; h.connect(hg).connect(f); } },
      /** Note qui glisse d'une hauteur à l'autre (sifflet à coulisse, sirène). */
      glide(d, m0, m1, len, v = 1, type = "sine") { const t = T(d), o = osc(type, mtof(m0), t, len); o.frequency.exponentialRampToValueAtTime(mtof(m1), t + len); const g = envG(t, 0.015, (type === "sawtooth" ? 0.07 : 0.16) * v, len * 0.92, 0.05); o.connect(g); g.connect(bus); g.connect(rvSend); },
      /** Souffle filtré : élan, jet de mousse, glace raclée. */
      souffle(d, len, f0, f1, v = 1) { const t = T(d), n = noiseSrc(t, len), f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); const g = envG(t, Math.min(0.06, len * 0.3), 0.3 * v, len * 0.85, 0.05); n.connect(f).connect(g).connect(bus); },
      vinyl(len) { const t = T(0), n = noiseSrc(t, len), f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 3000; f.Q.value = 0.4; const g = ctx.createGain(); g.gain.value = 0.012; n.connect(f).connect(g).connect(bus);
        for (let i = 0; i < len * 4; i++) { const tt = T(Math.random() * len), c = noiseSrc(tt, 0.01), cg = envG(tt, 0.001, 0.05, 0.004, 0.004); c.connect(cg).connect(bus); } },
      guitar(d, root, len, mute = false, v = 1) { const t = T(d), pre = ctx.createGain(); pre.gain.value = 0.6; const sh = dist, cab = ctx.createBiquadFilter(); cab.type = "lowpass"; cab.frequency.value = mute ? 1400 : 3200; const cab2 = ctx.createBiquadFilter(); cab2.type = "peaking"; cab2.frequency.value = 900; cab2.gain.value = 4;
        const g = envG(t, 0.003, (mute ? 0.12 : 0.16) * v, mute ? 0.09 : len, mute ? 0.03 : 0.1);
        for (const iv of [0, 7, 12]) for (const dt of [-7, 7]) osc("sawtooth", mtof(root + iv), t, len, dt).connect(pre);
        const ws = ctx.createWaveShaper(); ws.curve = sh.curve; pre.connect(ws).connect(cab).connect(cab2).connect(g); g.connect(bus); g.connect(rvSend); },
    };
    dly.delayTime.value = 0.3;
    // couper aussi dest : les voix et les scratchs déjà programmés y sont branchés directement
    return { K, bus, stop: () => { try { wet.gain.setTargetAtTime(0, ctx.currentTime, 0.12); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12); dest.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => { try { dest.disconnect(); } catch {} }, 700); setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch {} }), 600); } catch {} } };
  }
  /** Voix synthétique (formants) : rire, « youhou »… f0 = hauteur, formants = timbre de la voyelle. */
  voice(d, f0, f1, len, vowel = "a", v = 1, dest) {
    const ctx = this.ctx, t = ctx.currentTime + 0.05 + d, F = { a: [800, 1200], o: [500, 900], u: [350, 800], i: [300, 2300], e: [450, 1900] }[vowel];
    const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.02); g.gain.setTargetAtTime(0.0001, t + len * 0.8, 0.04);
    for (const [fq, q, gg] of [[F[0], 8, 1], [F[1], 10, 0.5]]) { const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = fq; f.Q.value = q; const fg = ctx.createGain(); fg.gain.value = gg; o.connect(f).connect(fg).connect(g); }
    const br = this.ctx.createBufferSource(); br.buffer = this.noiseBuf; const bf = ctx.createBiquadFilter(); bf.type = "bandpass"; bf.frequency.value = F[1]; const bg = ctx.createGain(); bg.gain.value = 0.15; br.connect(bf).connect(bg).connect(g); br.start(t); br.stop(t + len + 0.1);
    g.connect(dest); o.start(t); o.stop(t + len + 0.2);
  }
  /** Précharge le fichier d'une emote (évite le silence au premier lancement). */
  preloadEmote(style) {
    const F = FILE_EMOTES[style]; if (!F || !this.ctx) return;
    this.fileBufs ||= {}; this.fileLoads ||= {};
    return this.fileLoads[style] ||= fetch(F.url).then(r => {
      if (!r.ok) throw Error(r.status);
      return r.arrayBuffer();
    }).then(a => this.ctx.decodeAudioData(a)).then(b => {
      // seules les 3 dernières musiques restent décodées (8 à 11 Mo chacune) : les autres se redécodent à la demande
      const old = Object.keys(this.fileBufs).filter(k => k !== style);
      while (old.length > 2) { const k = old.shift(); delete this.fileBufs[k]; delete this.fileLoads[k]; }
      return (this.fileBufs[style] = b);
    })
      .catch(() => { delete this.fileLoads[style]; return null; });
  }
  dancing = 0; // emotes sonores en cours : la musique du salon ne revient qu'après la dernière
  /** Renvoie de quoi l'arrêter. opts.place { k, pan, rel } : danse accrochée à un joueur, suivie ensuite avec .place(). */
  dance(style, opts = {}) {
    if (!this.ctx || this.ctx.state !== "running") return () => {};
    // la musique du menu se coupe pendant une emote sonore, puis revient
    this.dancing++; const mb = this.musicBus.gain; mb.cancelScheduledValues(this.ctx.currentTime); mb.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    const restore = () => { if (--this.dancing <= 0 && this.musicOn && settings.lobbyMusic !== false) { mb.cancelScheduledValues(this.ctx.currentTime); mb.setTargetAtTime(1, this.ctx.currentTime + 0.3, 0.6); } };
    const at = opts.place && this.placer(this.sfx, opts.place), dest = at ? at.input : this.out(opts.vol ?? 0.9, opts.pan || 0); opts = { ...opts, dest };
    dest.wetK = Math.min(1, (opts.place?.k ?? opts.vol ?? 0.9) / 0.9);
    const st = FILE_EMOTES[style] ? this.danceFile(style, opts) : this.danceInner(style, opts);
    let done = false; const end = () => { if (done) return; done = true; clearTimeout(timer); st(); restore(); };
    const file = FILE_EMOTES[style];
    const timer = setTimeout(end, ((file?.loop ? 600 : file?.dur || opts.dur || (ATELIER_EMOTES.find(e => e.id === style) || SPECTACLE_EMOTES.find(e => e.id === style) || V3_EMOTES.find(e => e.id === style))?.dur || 9) + (file?.sync && opts.overlay ? 4 : 0)) * 1000);
    end.place = p => { if (done || !at) return; at.set(p); dest.wet?.gain.setTargetAtTime(Math.min(1, p.k / 0.9), this.ctx.currentTime, 0.05); };
    return end;
  }
  /** Emotes avec un vrai fichier audio (boucle possible). */
  danceFile(style, opts = {}) {
    const F = FILE_EMOTES[style], dest = opts.dest;
    let src = null, stopped = false;
    const pose = F.sync && opts.overlay;
    // Jouer l'intro entière en local. Pour un autre joueur, rejoindre la danse en cours.
    if (pose && !opts.remote && !this.fileBufs?.[style]) {
      const deadline = performance.now() + 4000;
      pose.clock = () => performance.now() < deadline ? 0 : null;
    }
    const go = buf => {
      if (stopped) return;
      if (!buf) { if (pose) pose.clock = null; return; }
      // Conserver la phase du geste même si le premier chargement du morceau a pris du temps.
      const offset = pose?.t || 0, ctx = this.ctx, start = ctx.currentTime;
      // boucle : a et b sont les bornes exactes dans le morceau (l'intro ne passe qu'une fois)
      const from = F.b && offset > F.b ? F.a + (offset - F.a) % (F.b - F.a) : offset;
      if (from >= buf.duration) return;
      src = ctx.createBufferSource(); src.buffer = buf; src.loop = !!F.loop; if (F.b) { src.loopStart = F.a; src.loopEnd = F.b; } src.connect(dest);
      src.start(start, from);
      if (pose) {
        const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
        pose.clock = () => ctx.state === "running" ? Math.max(offset, ctx.currentTime - start + offset - latency) : null;
      }
      if (style === "watchawatcha") {
        if (offset < DROP) this.tone({ dest, delay: DROP - offset, f0: 105, f1: 36, dur: 0.52, a: 0.008, vol: 0.36 });
        // Lecture des graves dans le tampon décodé, un seul calcul par piste et aucun micro.
        if (pose) { pose.bass = this.watchaBass ||= bassEnvelope(buf); pose.hits = this.watchaHits ||= bassHits(pose.bass); }
      }
    };
    if (this.fileBufs?.[style]) go(this.fileBufs[style]); else this.preloadEmote(style).then(go);
    return () => { stopped = true; const t = this.ctx.currentTime; dest.gain.setTargetAtTime(0, t, 0.08); setTimeout(() => { try { src?.stop(); } catch {} dest.disconnect(); }, 400); };
  }
  danceInner(style, opts = {}) {
    const { dest } = opts, { K, stop } = this.musicKit(dest), LEN = 7.9;
    if (v3Music[style]) { v3Music[style](K, opts.overlay?.t); return stop; } // Ciel de sucre, vague 3 (vague3/emotes.js)
    if (spectacleMusic[style]) { spectacleMusic[style](K, opts.overlay?.t); return stop; } // Ciel de sucre, troisième vague
    if (atelierMusic[style]) { atelierMusic[style](K); return stop; } // Ciel de sucre, deuxième vague
    if (style === "victory") { // « Youhouuu ! » + petite fanfare
      this.voice(0.05, 320, 520, 0.28, "u", 0.9, dest); this.voice(0.36, 560, 380, 0.55, "u", 0.9, dest);
      const b = 0.16; [[67, 0], [72, 1], [76, 2], [79, 3], [76, 5], [79, 6]].forEach(([m, i]) => K.lead(0.2 + i * b, m, i === 6 ? 0.6 : b * 0.9, 0.9)); K.kick(0.2); K.clap(0.2 + 4 * b); K.kick(0.2 + 6 * b);
      return stop;
    }
    if (style === "mdr") { // rire moqueur : « ha ha ha » qui part dans les aigus puis s'essouffle
      let t = 0; for (let i = 0; i < 11; i++) { const f = 210 + (i < 6 ? i * 18 : (11 - i) * 14); this.voice(t, f * 1.08, f * 0.92, 0.12, i % 4 === 3 ? "e" : "a", 0.8, dest); t += 0.17 + (i > 7 ? 0.05 : 0); }
      this.voice(t + 0.1, 240, 150, 0.5, "o", 0.6, dest); this.noise({ dur: 0.4, vol: 0.06, type: "highpass", f0: 1800, dest, delay: t + 0.6 }); // soupir
      return stop;
    }
    if (style === "takel") { // musique de cirque (originale) : tuba oum-pa-pa + mélodie de kazoo
      const b = 60 / 150, mel = [72, 71, 72, 69, 67, 69, 67, 64, 65, 67, 69, 71, 72, 74, 72, 67];
      for (let i = 0; i * b / 2 < 3.9; i++) { const t = i * b / 2;
        if (i % 2 === 0) K.bass(t, [48, 43][Math.floor(i / 8) % 2] - (i % 4 === 2 ? 5 : 0), b * 0.4, "square", 600, 0.9); else K.pluck(t, 60 + (Math.floor(i / 8) % 2 ? -5 : 0), b * 0.3, 0.6, "triangle");
        K.lead(t, mel[i % mel.length], b * 0.45, 0.8); if (i % 4 === 0) K.hat(t, true, 0.5); }
      return stop;
    }
    if (style === "moonwalk") { // mini jingle disco : basse funky, charleston, accord stab, « hee-hee »
      const b = 60 / 116;
      for (let i = 0; i * b / 4 < 3.9; i++) { const t = i * b / 4, step = i % 16; if (step % 4 === 0) K.kick(t, 0.8); if (step % 2 === 1) K.hat(t, step % 4 === 3, 0.7); if (step === 4 || step === 12) K.clap(t, 0.7);
        if ([0, 3, 6, 10, 13].includes(step)) K.bass(t, [40, 40, 43, 45, 47][[0, 3, 6, 10, 13].indexOf(step)], b / 4 * 1.5, "sawtooth", 1200, 0.9); if (step === 0) K.chord(t, [64, 67, 71, 74], b, 0.9, 3500); }
      this.voice(1.1, 900, 1300, 0.22, "i", 0.6, dest);
      return stop;
    }
    if (style === "guitar") { // rock : batterie, power chords saturés, palm-mute, solo sur le refrain
      const b = 60 / 140, riff = [40, 40, 43, 40, 45, 43, 38, 40];
      for (let i = 0; i * b / 2 < LEN; i++) { const t = i * b / 2, bar = Math.floor(i / 8), n = riff[Math.floor(i / 4) % riff.length];
        if (i % 4 === 0) K.kick(t); if (i % 8 === 4) K.snare(t); if (i % 8 === 7 && bar % 2) K.kick(t, 0.7); K.hat(t, i % 4 === 2, 0.8);
        if (i % 4 === 0) K.guitar(t, n, b * 1.9); else K.guitar(t, n, b / 2.2, true, 0.8);
        if (i % 2 === 0) K.bass(t, n - 12, b * 0.9, "sawtooth", 500);
        if (bar >= 4 && i % 2 === 0) K.lead(t, [64, 67, 69, 71, 74, 71, 69, 67][(i / 2) % 8] + 12, b * 0.9, 0.7); }
      return stop;
    }
    if (style === "dj") { // house avec scratchs
      const b = 60 / 124;
      for (let i = 0; i * b / 4 < LEN; i++) { const t = i * b / 4, step = i % 16, ch = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]][Math.floor(i / 16) % 4];
        if (step % 4 === 0) K.kick(t); if (step === 4 || step === 12) K.clap(t, 0.8); if (step % 4 === 2) K.hat(t, true, 0.8);
        if (step % 4 === 2) K.bass(t, ch[0] - 24, b * 0.4, "sawtooth", 900); if (step === 2 || step === 10) K.chord(t, ch.map(n => n + 12), b * 0.3, 1.2, 4000);
        if (step === 14 && i > 16) for (let k = 0; k < 3; k++) this.noise({ dur: 0.07, vol: 0.12, type: "bandpass", f0: 900 + k * 500, f1: 300, q: 3, dest, delay: t + k * 0.06 }); }
      return stop;
    }
    if (style === "dance") { // chill lo-fi, doux et bas : batterie feutrée, accords de piano électrique, basse ronde, craquement de vinyle
      const b = 60 / 84, prog = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [55, 59, 62, 65, 69], [52, 55, 59, 62, 67]];
      dest.gain.value *= 0.55;
      K.vinyl?.(LEN);
      for (let i = 0; i * b / 4 < LEN; i++) { const t = i * b / 4, step = i % 16, bar = Math.floor(i / 16) % 4, ch = prog[bar], sw = step % 2 ? b * 0.06 : 0;
        if (step === 0 || step === 10) K.kick(t, 0.55); if (step === 4 || step === 12) K.snare(t, 0.35); if (step % 2 === 0) K.hat(t + sw, false, 0.35);
        if (step === 0) K.keys(t, ch, b * 3.8); if (step === 8 && bar % 2) K.keys(t, ch.slice(1), b * 1.6, 0.6);
        if (step === 0 || step === 7 || step === 10) K.bass(t, ch[0] - 24 + (step === 7 ? 7 : 0), b * 0.8, "triangle", 500, 0.8);
        if (step % 4 === 2 && Math.floor(i / 16) >= 1 && (step + bar) % 3 === 0) K.pluck(t, ch[(step + bar) % 5] + 12, b / 2, 0.5, "sine"); }
      return stop;
    }
    if (style === "robot") { // électro-funk : 808, basse arpégée, accords filtrés, mélodie de synthé avec écho
      const b = 60 / 108, prog = [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]];
      for (let i = 0; i * b / 4 < LEN; i++) { const t = i * b / 4, step = i % 16, bar = Math.floor(i / 16) % 4, ch = prog[bar];
        if ([0, 6, 10].includes(step)) K.kick(t); if (step === 4 || step === 12) K.clap(t); if (step % 2 === 0) K.hat(t, step === 14, 0.7);
        if ([0, 3, 6, 8, 11, 14].includes(step)) K.bass(t, ch[0] - 12 + (step === 11 ? 12 : 0), b / 4 * 1.8, "square", 700);
        if (step === 0) K.chord(t, ch.map(n => n + 12), b * 3.6, 0.8, 1800);
        if ([2, 5, 9, 13].includes(step) && bar % 2 === 1) K.pluck(t, ch[(step >> 2) % 4] + 24, b / 4, 0.9, "square"); }
      return stop;
    }
    // disco / danse : nu-disco 118 BPM, grosse caisse à chaque temps, charleston ouvert à contretemps, basse en octaves, cordes, refrain chanté au synthé
    const b = 60 / 118, prog = [[57, 60, 64, 67], [50, 57, 60, 65], [55, 59, 62, 67], [48, 55, 59, 64]], hook = [76, 74, 72, 74, 76, 79, 76, 74];
    for (let i = 0; i * b / 4 < LEN; i++) { const t = i * b / 4, step = i % 16, bar = Math.floor(i / 16) % 4, ch = prog[bar];
      if (step % 4 === 0) K.kick(t); if (step === 4 || step === 12) K.clap(t, 0.9); K.hat(t, step % 4 === 2, step % 4 === 2 ? 1 : 0.5);
      if (step % 2 === 0) K.bass(t, ch[0] - 24 + (step % 4 === 2 ? 12 : 0), b / 2 * 0.9, "sawtooth", 1100);
      if (step === 0 || step === 10) K.chord(t, ch, step ? b * 1.2 : b * 2.2, 1, 3000);
      if (step % 4 === 0 && Math.floor(i / 16) >= 2) K.lead(t, hook[(step / 4 + bar * 4) % 8], b * 0.85, 0.8); }
    return stop;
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

  /** Réverbération des effets : un départ qui alimente l'écho lointain (dehors) et la résonance de pièce (dedans), dosés selon le lieu. */
  sfxReverb() {
    if (!this.rv) {
      const ctx = this.ctx, bus = this.base || this.sfx; this.rv = ctx.createGain(); // départ commun (jamais branché sur la sortie passagère d'un seul son)
      this.rvOpen = ctx.createConvolver(); this.rvOpen.buffer = this.irOpen ||= this.impulse(2.8, 2.2); this.rvOpenG = ctx.createGain(); this.rvOpenG.gain.value = 0.6;
      this.rvRoom = ctx.createConvolver(); this.rvRoom.buffer = this.irRoom ||= this.impulse(0.9, 3.2); this.rvRoomG = ctx.createGain(); this.rvRoomG.gain.value = 0;
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 180; // la pièce ne gonfle pas les graves
      this.rv.connect(this.rvOpen).connect(this.rvOpenG).connect(bus); this.rv.connect(this.rvRoom); this.rvRoom.connect(hp).connect(this.rvRoomG).connect(bus);
      this.setSpace(this.space || 0);
    }
    return this.rv;
  }
  /** Annonceur : grande voix (synthèse vocale du système, en français) — désactivable dans les paramètres. */
  announce(text, { rate = 1.02, pitch = 0.8 } = {}) {
    if (settings.announcer === false || !window.speechSynthesis || this.muted) return;
    try {
      const S = window.speechSynthesis, voices = S.getVoices(), fr = voices.filter(v => /^fr/i.test(v.lang));
      const v = fr.find(x => /paul|henri|thomas|claude|male|homme/i.test(x.name)) || fr[0]; if (!v && voices.length) return; // pas de voix française : seulement l'annonce à l'écran
      const u = new SpeechSynthesisUtterance(text); u.lang = "fr-FR"; if (v) u.voice = v; u.rate = rate; u.pitch = pitch;
      u.volume = Math.min(1, Math.pow(settings.volMaster / 100, 1.2) * Math.pow(settings.volSfx / 100, 0.8) * 1.1);
      if (S.speaking) S.cancel(); S.speak(u);
    } catch {}
  }

  // ---------- Musique de lancement (écran de connexion) : composition originale, générée en direct ----------
  // Ré mineur, 96 BPM. Intro : nappe qui monte, souffle qui grimpe, gros coup sourd. Puis arpèges, basse, batterie et un
  // thème héroïque ; boucle de 8 mesures. S'efface quand la musique du salon prend le relais.
  startLaunch() {
    if (!this.ctx || this.launchOn || settings.lobbyMusic === false) return;
    this.launchOn = true; const ctx = this.ctx, t = ctx.currentTime;
    this.launchBus = ctx.createGain(); this.launchBus.gain.value = 0.0001; this.launchBus.connect(this.music);
    this.launchBus.gain.setTargetAtTime(1.35, t, 0.4);
    this.lDly = ctx.createDelay(1); this.lDly.delayTime.value = 60 / 96 * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.32; const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3000;
    this.lDly.connect(lp).connect(fb).connect(this.lDly); lp.connect(this.launchBus);
    if (!this.noiseBuf) { const b = this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    this.lStep = 0; this.lNext = t + 0.15;
    this.lTimer = setInterval(() => { const spb = 60 / 96 / 4; while (this.lNext < this.ctx.currentTime + 0.2) { this.launchStep(this.lStep, this.lNext, spb); this.lStep++; this.lNext += spb; } }, 25);
  }
  stopLaunch(fade = 1.6) {
    if (!this.launchOn) return; this.launchOn = false;
    const bus = this.launchBus, t = this.ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(0.0001, t, fade / 4);
    clearInterval(this.lTimer); setTimeout(() => bus.disconnect(), fade * 1000 + 600);
  }
  launchStep(step, t, spb) {
    const ctx = this.ctx, bus = this.launchBus, mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    // 4 mesures d'intro, puis 8 mesures en boucle
    const barAbs = Math.floor(step / 16), intro = barAbs < 4, bar = intro ? barAbs : 4 + (barAbs - 4) % 8, s = step % 16;
    const prog = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]]; // Rém, Si♭, Fa, Do
    const ch = prog[Math.floor(bar / 2) % 4];
    const env = (g, start, a, peak, dur) => { g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(peak, start + a); g.gain.exponentialRampToValueAtTime(0.0001, start + dur); };
    const osc = (type, f, start, dur, peak, cutoff, a = 0.005, dest = bus, send = 0) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = cutoff;
      env(g, start, a, peak, dur); o.connect(fl).connect(g); g.connect(dest); if (send) { const sg = ctx.createGain(); sg.gain.value = send; g.connect(sg).connect(this.reverb); }
      o.start(start); o.stop(start + dur + 0.05); return o;
    };
    const noise = (start, dur, peak, type, freq, q = 1) => { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, start, 0.003, peak, dur); n.connect(f).connect(g).connect(bus); n.start(start); n.stop(start + dur + 0.05); return f; };
    const kick = (start, peak = 0.9) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, start); o.frequency.exponentialRampToValueAtTime(42, start + 0.13); env(g, start, 0.003, peak, 0.38); o.connect(g).connect(bus); o.start(start); o.stop(start + 0.45); };
    // nappe : 2 mesures par accord, 3 voix désaccordées, filtre qui s'ouvre pendant l'intro
    if (s === 0 && bar % 2 === 0) for (const n of ch) for (const det of [-9, 0, 9]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), dur = spb * 32; o.type = "sawtooth"; o.frequency.value = mtof(n); o.detune.value = det;
      f.type = "lowpass"; f.frequency.setValueAtTime(intro ? 300 + barAbs * 250 : 1300, t); f.frequency.linearRampToValueAtTime(intro ? 600 + barAbs * 300 : 1700, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + 1.2); g.gain.setValueAtTime(0.03, t + dur - 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      o.connect(f).connect(g); g.connect(bus); const sg = ctx.createGain(); sg.gain.value = 0.5; g.connect(sg).connect(this.reverb); o.start(t); o.stop(t + dur + 0.7);
    }
    if (intro) {
      if (step === 0) { kick(t, 1); osc("sine", 41, t, 2.6, 0.5, 200, 0.01); noise(t, 1.4, 0.12, "lowpass", 500); } // coup sourd du départ
      if (barAbs === 0 && s === 0) { const f = noise(t, spb * 64, 0.05, "bandpass", 300, 2); f.frequency.exponentialRampToValueAtTime(5000, t + spb * 63); } // souffle qui monte
      if (barAbs === 3 && s >= 8 && s % 2 === 0) noise(t, 0.05, 0.05 + s * 0.006, "highpass", 6000); // roulement avant l'entrée
      return;
    }
    if (bar === 4 && s === 0) { kick(t, 1); osc("sine", 41, t, 1.8, 0.45, 200, 0.01); } // entrée
    // basse : croches, sur la fondamentale
    if (s % 2 === 0) osc("sawtooth", mtof(ch[0] - 24), t, spb * 1.6, s % 4 === 0 ? 0.16 : 0.1, 420);
    // arpèges : doubles croches qui montent sur l'accord (deux octaves), avec écho
    { const seq = [0, 1, 2, 3, 4, 5, 4, 3], tones = [ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12, ch[2] + 12], n = tones[seq[s % 8]] + 12;
      osc("square", mtof(n), t, spb * 0.9, 0.028, 2600, 0.004, bus); const g = ctx.createGain(); g.gain.value = 0.5; }
    if (s % 4 === 0) { osc("square", mtof(ch[[0, 1, 2, 1][(s / 4) | 0]] + 24), t, spb * 0.8, 0.012, 3200, 0.004, this.lDly); }
    // batterie : grosse caisse sur les temps, caisse claire sur 2 et 4 (à partir de la 3e mesure), charleston
    if (s % 4 === 0) kick(t, 0.75);
    if ((s === 4 || s === 12) && bar >= 6) { noise(t, 0.2, 0.16, "bandpass", 1900, 0.8); osc("triangle", 190, t, 0.12, 0.08, 1200); }
    if (s % 2 === 1) noise(t, 0.035, 0.035, "highpass", 7500);
    // thème héroïque sur les 4 dernières mesures de la boucle
    if (bar >= 8) {
      const theme = { 8: [[0, 69, 6], [6, 67, 2], [8, 65, 4], [12, 64, 4]], 9: [[0, 62, 8], [8, 65, 4], [12, 69, 4]], 10: [[0, 72, 6], [6, 70, 2], [8, 69, 4], [12, 65, 4]], 11: [[0, 67, 12], [12, 69, 4]] }[bar] || [];
      for (const [at, n, len] of theme) if (s === at) { const o = osc("sawtooth", mtof(n), t, spb * len * 0.95, 0.05, 2400, 0.03, bus, 0.4); const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 6; lfo.connect(lg).connect(o.detune); lfo.start(t + 0.15); lfo.stop(t + spb * len); }
    }
  }

  // Un lecteur de salon en streaming, même après de nombreux changements de piste.
  startMusic() {
    this.stopLaunch();
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.setLobbyMusic(settings.lobbyMusic !== false);
  }
  playLobbyTrack(choice = settings.lobbyTrack) {
    if (!this.ctx || !this.musicOn || settings.lobbyMusic === false) return;
    const track = choice === "original" ? "original" : "candy";
    if (!this.lobbyEl) {
      const el = new Audio();
      el.loop = true;
      el.crossOrigin = "anonymous";
      try { this.ctx.createMediaElementSource(el).connect(this.musicBus); }
      catch { this.startProcedural(); return; }
      this.lobbyEl = el;
      el.addEventListener("error", () => {
        if (!el.error || !this.musicOn || settings.lobbyMusic === false) return;
        if (this.lobbyTrack !== "original") this.playLobbyTrack("original");
        else this.startProcedural();
      });
      for (const event of ["playing", "pause", "waiting", "error"]) el.addEventListener(event, () => {
        this.onLobbyPlayback?.(this.lobbyTrack, !el.paused && el.readyState >= 3);
      });
    }
    const el = this.lobbyEl;
    if (this.lobbyTrack !== track || el.error) {
      this.stopProcedural();
      this.lobbyTrack = track;
      el.src = track === "original" ? "audio/lobby.ogg" : "audio/candy-crash.ogg";
    }
    if (el.paused) el.play().catch(() => {});
  }
  stopProcedural() {
    if (!this.timer) return;
    clearInterval(this.timer); this.timer = null;
    this.musicDry?.disconnect(); this.delay?.disconnect();
  }
  /** Musique générée (secours si le fichier ne se charge pas). */
  startProcedural() {
    if (this.timer || !this.musicOn) return;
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
    setTimeout(() => { if (!this.musicOn) { this.stopProcedural(); this.lobbyEl?.pause(); } }, 4000);
  }
  /** Bouton du lobby : couper / remettre la musique. */
  setLobbyMusic(on) {
    if (!this.ctx) return;
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(on && this.musicOn && !this.dancing ? 1 : 0, this.ctx.currentTime, .07);
    if (on) this.playLobbyTrack();
    else { this.lobbyEl?.pause(); this.stopProcedural(); }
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
