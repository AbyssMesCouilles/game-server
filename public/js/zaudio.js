// Sons du mode Décharge (générés, aucun fichier) : grognements par type de zombie, membres arrachés, têtes qui éclatent,
// roquette « démoniaque » du Zombifier, stéroïdes, établi… + musique d'horreur qui s'intensifie avec la vague (battements de cœur,
// cordes en trémolo, percussions métalliques de casse, cuivres du Démonteur) et ambiance (vent, cris lointains, corbeaux).
import { audio } from "./audio.js";

// A : le moteur sonore, ou l'atelier hors ligne pendant qu'il fabrique un son d'avance (voir « Sons préparés »)
let A = audio;
const r = (a, b) => a + Math.random() * (b - a);
const P = Object.getPrototypeOf(A);

/** Distorsion douce (voix des gros zombies). */
function shaper(ctx, k = 30) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / n * 2 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } const s = ctx.createWaveShaper(); s.curve = c; return s; }
/** Grognement : dent de scie à travers des formants, vibrato irrégulier, un peu de souffle. */
function growl(dest, { f0 = 90, f1 = 70, len = 1.1, vowel = "o", vol = 0.5, rough = 0.5, delay = 0 } = {}) {
  const ctx = A.ctx, t = ctx.currentTime + 0.02 + delay, F = { a: [700, 1150], o: [450, 800], u: [320, 700], e: [480, 1800], i: [300, 2300] }[vowel];
  const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = r(5, 11); lg.gain.value = f0 * 0.08 * (0.5 + rough); lfo.connect(lg).connect(o.frequency);
  const ws = shaper(ctx, 8 + rough * 40), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.08); g.gain.setTargetAtTime(0.0001, t + len * 0.75, len * 0.12);
  const out = ctx.createGain(); out.gain.value = 1;
  for (const f of F) { const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * r(0.9, 1.1); bp.Q.value = 6; ws.connect(bp).connect(out); }
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; ws.connect(lp).connect(out);
  o.connect(ws); out.connect(g).connect(dest);
  o.start(t); lfo.start(t); o.stop(t + len + 0.3); lfo.stop(t + len + 0.3);
  A.noise({ dur: len * 0.8, vol: vol * 0.25 * rough, type: "bandpass", f0: F[1], q: 1.2, a: 0.05, dest, delay: delay + 0.03 }); // souffle rauque
}
/** Cloche métallique (percussion de casse). */
function clank(dest, t, f = 180, vol = 0.12, dur = 0.6) {
  const ctx = A.ctx;
  for (const [k, v] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = f * k; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / k ** 0.3); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.1); }
}
function thump(dest, t, f = 70, vol = 0.4, dur = 0.35) { const ctx = A.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05); }

const VOICE = { // grognements selon le type
  walker: () => ({ f0: r(75, 115), f1: r(55, 80), len: r(0.9, 1.7), vowel: Math.random() < 0.5 ? "o" : "u", rough: 0.5 }),
  starved: () => ({ f0: r(120, 160), f1: r(90, 120), len: r(0.6, 1.1), vowel: "e", rough: 0.9 }),
  sprinter: () => ({ f0: r(180, 260), f1: r(140, 200), len: r(0.4, 0.8), vowel: "a", rough: 0.8 }),
  bullie: () => ({ f0: r(48, 62), f1: r(38, 48), len: r(1.0, 1.6), vowel: "o", rough: 0.7, vol: 0.7 }),
  boss: () => ({ f0: r(32, 40), f1: r(26, 32), len: r(1.4, 2.2), vowel: "o", rough: 1, vol: 0.9 }),
  archer: () => ({ f0: r(95, 130), f1: r(70, 95), len: r(0.7, 1.2), vowel: "u", rough: 0.9 }),
  // zombies des niveaux Extra
  dog: () => ({ f0: r(150, 210), f1: r(110, 150), len: r(0.35, 0.7), vowel: "e", rough: 1, vol: 0.45 }),
  giant: () => ({ f0: r(34, 44), f1: r(26, 34), len: r(1.5, 2.3), vowel: "o", rough: 1, vol: 0.85 }),
  burner: () => ({ f0: r(120, 160), f1: r(80, 110), len: r(0.8, 1.3), vowel: "a", rough: 1 }),
  spitter: () => ({ f0: r(80, 105), f1: r(60, 80), len: r(0.9, 1.4), vowel: "u", rough: 0.95 }),
  bloater: () => ({ f0: r(60, 80), f1: r(45, 60), len: r(1.0, 1.6), vowel: "o", rough: 0.6, vol: 0.55 }),
  armored: () => ({ f0: r(70, 95), f1: r(55, 70), len: r(0.9, 1.4), vowel: "u", rough: 0.4, vol: 0.4 }),
  screamer: () => ({ f0: r(220, 300), f1: r(160, 220), len: r(0.6, 1.0), vowel: "i", rough: 0.9 }),
  burrower: () => ({ f0: r(95, 125), f1: r(70, 90), len: r(0.7, 1.1), vowel: "e", rough: 0.85 }),
  mother: () => ({ f0: r(50, 62), f1: r(38, 48), len: r(1.3, 2.0), vowel: "a", rough: 0.8, vol: 0.8 }),
  brood: () => ({ f0: r(320, 420), f1: r(260, 330), len: r(0.25, 0.45), vowel: "i", rough: 1, vol: 0.35 }),
};

/** Effet ponctuel. opts : vol, pan (spatialisation du jeu), type (zombie). */
P.zsfx = function (name, opts = {}) {
  if (!this.ctx || this.ctx.state !== "running") return;
  const vol = opts.vol ?? 1; if (vol < 0.02) return;
  if (playReady(this, name, opts, vol)) return;
  compose.call(this, name, opts, this.out(vol, opts.pan || 0), this.sfxReverb());
};

// ---------------- sons préparés ----------------
// Un grognement demande une quinzaine de nœuds audio : plusieurs coups dans la même image coûtaient 1 à 4 ms.
// Pendant le chargement, chaque son fréquent est donc fabriqué hors ligne en plusieurs variantes, avec la même recette.
// En jeu, un seul tampon est lu. Tant qu'un son n'est pas prêt, il est fabriqué en direct, comme avant.
const VARIETY = { groan: 5, zattack: 4, chomp: 4, rise: 4, flesh: 6, sever: 4, headPop: 4, gibBlast: 4, slice: 4, zdie: 5, burnScream: 2, crush: 3, bodyFall: 5, zapDie: 2, ting: 6, tshot: 6, heavyStep: 1,
  bossStep: 5, bossFall: 2, roar: 2, stomp: 2, pigSnort: 2, pigCharge: 2, pigBite: 3, bow: 3, bowDraw: 2, eaten: 2, barBreak: 3, punchWhiff: 3, sweep: 2, megaPunch: 3, shriek: 2, demonRocket: 2, demonBoom: 2 };
const VARIETY_EXTRA = { bark: 5, zscream: 2, spit: 3, splat: 3, fuse: 2, zboom: 3, dig: 3, emerge: 3, grab: 2, throw: 2, land: 2, brood: 2, crowCaw: 4, giantStep: 4 };
const ready = new Map(); let batch = 0;
const voiceOf = (name, type) => name !== "groan" && name !== "zattack" ? "" : name === "groan" && type === "pig" ? "pig" : VOICE[type] ? type : "walker";
const keyOf = (name, opts) => (name === "megaHit" ? "megaPunch" : name) + voiceOf(name, opts.type) + (name === "sweep" ? Math.min(6, opts.n || 1) : name === "crowCaw" ? opts.n || 2 : "");

function playReady(au, name, opts, vol) {
  const e = ready.get(keyOf(name, opts)); if (!e?.list.length) return false;
  const n = e.list.length; let i = Math.floor(Math.random() * n); if (i === e.last && n > 1) i = (i + 1) % n; // jamais deux fois le même de suite
  e.last = i; const buf = e.list[i], ctx = au.ctx, s = ctx.createBufferSource(); s.buffer = buf;
  const dest = au.out(vol, opts.pan || 0);
  if (buf.numberOfChannels === 1) s.connect(dest);
  else { const sp = ctx.createChannelSplitter(2); s.connect(sp); sp.connect(dest, 0); sp.connect(au.sfxReverb(), 1); } // seconde piste : ce qui part vers l'écho
  s.start(); au.keep(s, ctx.currentTime + buf.duration); return true;
}
/** Fabrique une variante hors ligne : première piste le son, seconde piste son envoi vers l'écho (seulement s'il en a un).
 *  La fin est coupée sous le plus petit pas d'un son 16 bits : inaudible. */
async function bake(name, opts) {
  const rate = audio.ctx.sampleRate, ctx = new OfflineAudioContext(2, Math.ceil(rate * 3.4), rate), merge = ctx.createChannelMerger(2), dry = ctx.createGain(), wet = ctx.createGain();
  dry.connect(merge, 0, 0); wet.connect(merge, 0, 1); merge.connect(ctx.destination);
  const shop = Object.create(audio, { ctx: { value: ctx }, keep: { value: () => {} }, out: { value: () => dry }, sfxReverb: { value: () => wet } });
  A = shop; try { compose.call(shop, name, opts, dry, wet); } finally { A = audio; }
  const full = await ctx.startRendering(), tail = d => { let i = d.length; while (i > 0 && Math.abs(d[i - 1]) < 3e-5) i--; return i; };
  const d = full.getChannelData(0), w = full.getChannelData(1), nw = tail(w), n = Math.max(tail(d), nw, 1);
  const buf = new AudioBuffer({ numberOfChannels: nw ? 2 : 1, length: n, sampleRate: rate });
  buf.copyToChannel(d.subarray(0, n), 0); if (nw) buf.copyToChannel(w.subarray(0, n), 1);
  return buf;
}
/** Prépare les sons du mode, un par un, pendant le chargement. voices : types de zombies de la partie. */
P.zPrepare = async function (voices, extra) {
  if (!this.ctx || !this.noiseBuf || typeof OfflineAudioContext === "undefined") return;
  this.sfxReverb(); // l'écho se calcule ici, pas au premier coup
  const id = ++batch, jobs = [], add = (name, n, opts = {}) => jobs.push({ name, n, opts });
  for (const [name, n] of Object.entries(extra ? { ...VARIETY, ...VARIETY_EXTRA } : VARIETY)) {
    if (name === "groan" || name === "zattack") for (const type of new Set(voices.map(v => voiceOf(name, v)))) add(name, type === "walker" ? n + 4 : ["boss", "giant", "mother"].includes(type) ? 3 : n, { type });
    else if (name === "sweep") for (let k = 1; k < 7; k++) add(name, n, { n: k });
    else if (name === "crowCaw") for (const k of [2, 4]) add(name, n, { n: k });
    else add(name, n);
  }
  try {
    for (let v = 0; v < 12; v++) for (const j of jobs) { // une variante de chaque pendant le chargement ; les autres au compte-gouttes, la partie a commencé
      if (v >= j.n) continue;
      if (v) { await new Promise(done => setTimeout(done, 30)); if (id !== batch) return; }
      const buf = await bake(j.name, j.opts); if (id !== batch) return;
      const k = keyOf(j.name, j.opts); if (!ready.has(k)) ready.set(k, { list: [], last: -1 });
      ready.get(k).list.push(buf);
    }
  } catch (e) { console.warn("Sons préparés indisponibles", e); }
};
P.zForget = function () { batch++; ready.clear(); };

/** Recettes : dest reçoit le son, rv l'envoi vers l'écho. */
function compose(name, opts, dest, rv) {
  const t0 = this.ctx.currentTime;
  switch (name) {
    case "groan": { if (opts.type === "pig") { this.noise({ dur: 0.35, vol: 0.25, type: "bandpass", f0: 420, f1: 300, q: 3, dest }); growl(dest, { f0: 140, f1: 110, len: 0.3, vowel: "u", vol: 0.3, rough: 1 }); break; } const v = (VOICE[opts.type] || VOICE.walker)(); growl(dest, { ...v, vol: (v.vol || 0.45) * 0.8 }); break; }
    case "zattack": { const v = (VOICE[opts.type] || VOICE.walker)(); growl(dest, { ...v, f0: v.f0 * 1.5, f1: v.f0, len: 0.45, vol: 0.6 }); this.noise({ dur: 0.18, vol: 0.18, type: "bandpass", f0: 1400, f1: 500, q: 1, dest, delay: 0.25 }); break; } // feulement + griffes qui fendent l'air
    case "chomp": for (let i = 0; i < 4; i++) { this.noise({ dur: 0.09, vol: 0.22, type: "lowpass", f0: 900, f1: 300, dest, delay: i * r(0.14, 0.22) }); this.tone({ f0: r(140, 200), f1: 90, dur: 0.06, vol: 0.06, dest, delay: i * 0.18 }); } growl(dest, { f0: 90, f1: 80, len: 0.7, vowel: "u", vol: 0.25, rough: 0.6 }); break;
    case "rise": this.noise({ dur: 1.1, vol: 0.3, type: "lowpass", f0: 600, f1: 150, a: 0.1, dest }); for (let i = 0; i < 5; i++) this.noise({ dur: 0.05, vol: 0.12, type: "bandpass", f0: r(800, 1800), q: 2, dest, delay: r(0, 0.9) }); growl(dest, { f0: 60, f1: 95, len: 1.2, vowel: "o", vol: 0.35, delay: 0.3 }); break;
    case "shriek": growl(dest, { f0: 420, f1: 680, len: 0.7, vowel: "i", vol: 0.55, rough: 1 }); this.noise({ dur: 0.6, vol: 0.2, type: "bandpass", f0: 2600, q: 3, dest }); break;
    case "flesh": this.noise({ dur: 0.08, vol: 0.35, type: "lowpass", f0: 1100, f1: 250, dest }); this.tone({ f0: 160, f1: 70, dur: 0.07, vol: 0.12, dest }); break;
    case "sever": this.noise({ dur: 0.22, vol: 0.5, type: "lowpass", f0: 1500, f1: 200, dest }); this.tone({ type: "square", f0: 900, f1: 300, dur: 0.04, vol: 0.08, dest, delay: 0.02 }); this.noise({ dur: 0.35, vol: 0.2, type: "bandpass", f0: 500, q: 2, dest, delay: 0.08 }); break; // craquement + chair
    case "headPop": this.noise({ dur: 0.25, vol: 0.7, type: "lowpass", f0: 2200, f1: 200, dest }); this.tone({ f0: 220, f1: 50, dur: 0.18, vol: 0.35, dest }); this.noise({ dur: 0.6, vol: 0.2, type: "bandpass", f0: 700, q: 1.4, dest: rv, delay: 0.05 }); break;
    case "gibBlast": this.noise({ dur: 0.4, vol: 0.6, type: "lowpass", f0: 1600, f1: 150, dest }); for (let i = 0; i < 6; i++) this.noise({ dur: 0.07, vol: 0.18, type: "lowpass", f0: r(500, 1000), dest, delay: r(0.25, 1.1) }); break; // et les morceaux qui retombent
    case "slice": this.noise({ dur: 0.16, vol: 0.4, type: "highpass", f0: 3000, f1: 6000, dest }); this.noise({ dur: 0.2, vol: 0.35, type: "lowpass", f0: 1200, f1: 250, dest, delay: 0.06 }); break;
    case "zdie": { const v = VOICE.walker(); growl(dest, { ...v, f0: v.f0 * 1.2, f1: v.f0 * 0.5, len: 0.8, vol: 0.4 }); break; }
    case "burnScream": growl(dest, { f0: 260, f1: 120, len: 1.4, vowel: "a", vol: 0.5, rough: 1 }); this.noise({ dur: 1.4, vol: 0.2, type: "bandpass", f0: 900, q: 0.8, dest }); break;
    case "crush": this.noise({ dur: 0.3, vol: 0.6, type: "lowpass", f0: 900, f1: 120, dest }); this.tone({ f0: 90, f1: 40, dur: 0.25, vol: 0.4, dest }); break;
    case "megaHit": case "megaPunch": this.tone({ f0: 120, f1: 35, dur: 0.4, vol: 0.8, dest }); this.noise({ dur: 0.25, vol: 0.6, type: "lowpass", f0: 2500, f1: 200, dest }); this.noise({ dur: 0.9, vol: 0.18, type: "lowpass", f0: 600, dest: rv }); break;
    // ---- zombies des niveaux Extra ----
    case "bark": for (let i = 0; i < 2; i++) { growl(dest, { f0: r(260, 330), f1: r(160, 200), len: 0.14, vowel: "a", vol: 0.55, rough: 1, delay: i * r(0.16, 0.24) }); this.noise({ dur: 0.08, vol: 0.2, type: "bandpass", f0: 1200, q: 1.5, dest, delay: i * 0.2 }); } break;
    case "zscream": growl(dest, { f0: 520, f1: 900, len: 1.3, vowel: "i", vol: 0.8, rough: 1 }); growl(dest, { f0: 380, f1: 700, len: 1.2, vowel: "e", vol: 0.45, rough: 1, delay: 0.05 }); this.noise({ dur: 1.3, vol: 0.28, type: "bandpass", f0: 3200, q: 2, dest }); this.noise({ dur: 1.6, vol: 0.2, type: "bandpass", f0: 1800, q: 1, dest: rv, delay: 0.1 }); break;
    case "spit": this.noise({ dur: 0.5, vol: 0.25, type: "bandpass", f0: 300, f1: 900, q: 2, a: 0.25, dest }); this.noise({ dur: 0.14, vol: 0.45, type: "lowpass", f0: 1800, f1: 400, dest, delay: 0.45 }); growl(dest, { f0: 90, f1: 140, len: 0.5, vowel: "u", vol: 0.3, rough: 1 }); break;
    case "splat": this.noise({ dur: 0.3, vol: 0.4, type: "lowpass", f0: 1100, f1: 200, dest }); this.noise({ dur: 0.9, vol: 0.12, type: "highpass", f0: 2500, a: 0.1, dest, delay: 0.1 }); break; // et ça grésille
    case "fuse": this.noise({ dur: 0.7, vol: 0.3, type: "highpass", f0: 3500, f1: 6000, a: 0.05, dest }); growl(dest, { f0: 70, f1: 180, len: 0.7, vowel: "o", vol: 0.45, rough: 0.7 }); break;
    case "zboom": this.tone({ f0: 95, f1: 30, dur: 0.6, vol: 0.85, dest }); this.noise({ dur: 0.5, vol: 0.7, type: "lowpass", f0: 1800, f1: 120, dest }); this.noise({ dur: 1.2, vol: 0.25, type: "lowpass", f0: 700, dest: rv }); for (let i = 0; i < 5; i++) this.noise({ dur: 0.06, vol: 0.15, type: "lowpass", f0: r(500, 900), dest, delay: r(0.3, 1) }); break;
    case "dig": this.noise({ dur: 0.5, vol: 0.18, type: "lowpass", f0: 260, f1: 140, a: 0.1, dest }); for (let i = 0; i < 3; i++) this.noise({ dur: 0.05, vol: 0.08, type: "bandpass", f0: r(500, 1100), q: 2, dest, delay: r(0, 0.4) }); break;
    case "emerge": this.noise({ dur: 0.6, vol: 0.5, type: "lowpass", f0: 900, f1: 150, dest }); this.tone({ f0: 80, f1: 40, dur: 0.3, vol: 0.4, dest }); growl(dest, { f0: 130, f1: 90, len: 0.6, vowel: "a", vol: 0.5, rough: 1, delay: 0.1 }); break;
    case "grab": growl(dest, { f0: 48, f1: 36, len: 0.7, vowel: "o", vol: 0.7, rough: 1 }); this.noise({ dur: 0.15, vol: 0.3, type: "lowpass", f0: 800, dest }); break;
    case "throw": this.noise({ dur: 0.35, vol: 0.35, type: "bandpass", f0: 500, f1: 1400, q: 1.2, dest }); growl(dest, { f0: 44, f1: 60, len: 0.5, vowel: "a", vol: 0.6, rough: 1 }); break;
    case "land": this.noise({ dur: 0.25, vol: 0.5, type: "lowpass", f0: 700, f1: 120, dest }); this.tone({ f0: 90, f1: 40, dur: 0.2, vol: 0.4, dest }); break;
    case "brood": this.noise({ dur: 0.5, vol: 0.5, type: "lowpass", f0: 900, f1: 150, dest }); for (let i = 0; i < 6; i++) growl(dest, { f0: r(380, 520), f1: r(300, 400), len: 0.18, vowel: "i", vol: 0.18, rough: 1, delay: 0.2 + i * r(0.05, 0.12) }); break;
    case "ting": this.tone({ type: "triangle", f0: r(1800, 2600), f1: r(1200, 1600), dur: 0.12, vol: 0.18, dest }); this.tone({ f0: r(3400, 4200), dur: 0.06, vol: 0.06, dest }); break; // balle sur le blindage
    case "tshot": this.noise({ dur: 0.07, vol: 0.32, type: "bandpass", f0: 2200, f1: 900, q: 0.9, dest }); this.tone({ type: "square", f0: 180, f1: 70, dur: 0.05, vol: 0.12, dest }); break;
    case "tdeploy": for (let i = 0; i < 3; i++) clank(dest, t0 + i * 0.14, r(260, 380), 0.08, 0.3); this.tone({ type: "triangle", f0: 300, f1: 900, dur: 0.35, vol: 0.12, dest, delay: 0.42 }); break;
    case "tempty": this.tone({ type: "square", f0: 900, dur: 0.05, vol: 0.06, dest }); this.tone({ type: "square", f0: 600, dur: 0.05, vol: 0.06, dest, delay: 0.08 }); break;
    case "perk": this.tone({ type: "triangle", f0: 520, f1: 1040, dur: 0.22, vol: 0.2, dest }); this.tone({ type: "sine", f0: 1320, dur: 0.35, vol: 0.12, dest, delay: 0.12 }); this.noise({ dur: 0.4, vol: 0.08, type: "highpass", f0: 5000, dest: rv, delay: 0.1 }); break;
    case "crowCaw": for (let i = 0; i < (opts.n || 2); i++) growl(dest, { f0: r(620, 820), f1: r(420, 560), len: r(0.18, 0.3), vowel: "a", vol: 0.32, rough: 1, delay: i * r(0.12, 0.3) }); break;
    case "giantStep": this.tone({ f0: 52, f1: 26, dur: 0.4, vol: 0.45, dest }); this.noise({ dur: 0.22, vol: 0.2, type: "lowpass", f0: 260, dest }); break;
    case "punchWhiff": this.noise({ dur: 0.18, vol: 0.25, type: "bandpass", f0: 900, f1: 400, q: 1.2, dest }); break;
    case "zapDie": for (let i = 0; i < 8; i++) this.tone({ type: "square", f0: r(300, 1400), dur: 0.04, vol: 0.06, dest, delay: i * 0.08 }); break;
    case "bodyFall": this.noise({ dur: 0.18, vol: 0.35, type: "lowpass", f0: 500, f1: 120, dest }); this.tone({ f0: 70, f1: 40, dur: 0.15, vol: 0.2, dest }); break;
    case "bossFall": this.tone({ f0: 55, f1: 22, dur: 1.2, vol: 0.9, dest }); this.noise({ dur: 1.4, vol: 0.5, type: "lowpass", f0: 400, f1: 60, dest }); for (let i = 0; i < 8; i++) clank(dest, t0 + r(0.1, 1.2), r(120, 420), 0.06, 0.5); break;
    case "bossStep": this.tone({ f0: 60, f1: 28, dur: 0.45, vol: 0.55, dest }); this.noise({ dur: 0.25, vol: 0.25, type: "lowpass", f0: 300, dest }); if (Math.random() < 0.4) clank(dest, t0 + 0.02, r(200, 300), 0.04, 0.3); break;
    case "heavyStep": this.tone({ f0: 80, f1: 40, dur: 0.22, vol: 0.3, dest }); break;
    case "roar": growl(dest, { f0: 70, f1: 34, len: 2.2, vowel: "a", vol: 0.95, rough: 1 }); growl(dest, { f0: 46, f1: 30, len: 2.4, vowel: "o", vol: 0.7, rough: 1 }); this.noise({ dur: 2, vol: 0.3, type: "lowpass", f0: 500, dest: rv }); break;
    case "stomp": this.tone({ f0: 70, f1: 25, dur: 0.7, vol: 1, dest }); this.noise({ dur: 0.6, vol: 0.5, type: "lowpass", f0: 700, f1: 80, dest }); this.noise({ dur: 1.4, vol: 0.25, type: "lowpass", f0: 300, dest: rv }); break;
    case "bow": this.tone({ type: "triangle", f0: 220, f1: 120, dur: 0.18, vol: 0.25, dest }); this.noise({ dur: 0.3, vol: 0.12, type: "bandpass", f0: 3000, f1: 1200, q: 2, dest, delay: 0.02 }); break;
    case "bowDraw": this.noise({ dur: 0.9, vol: 0.08, type: "bandpass", f0: 500, f1: 900, q: 6, a: 0.3, dest }); break;
    case "pigSnort": for (let i = 0; i < 3; i++) this.noise({ dur: 0.12, vol: 0.3, type: "bandpass", f0: 350, q: 2.5, dest, delay: i * 0.16 }); break;
    case "pigCharge": growl(dest, { f0: 520, f1: 880, len: 0.6, vowel: "i", vol: 0.5, rough: 1 }); break; // couinement
    case "pigBite": this.noise({ dur: 0.12, vol: 0.3, type: "lowpass", f0: 1200, dest }); growl(dest, { f0: 300, f1: 200, len: 0.3, vowel: "e", vol: 0.3 }); break;
    case "meat": this.noise({ dur: 0.18, vol: 0.4, type: "lowpass", f0: 700, f1: 200, dest }); this.tone({ f0: 180, f1: 90, dur: 0.1, vol: 0.12, dest }); break; // splotch
    case "eaten": this.noise({ dur: 0.25, vol: 0.2, type: "lowpass", f0: 500, dest }); break;
    case "build": for (let i = 0; i < 6; i++) { this.tone({ type: "triangle", f0: r(160, 240), f1: 110, dur: 0.08, vol: 0.18, dest, delay: i * 0.12 }); this.noise({ dur: 0.05, vol: 0.18, type: "bandpass", f0: 1200, q: 2, dest, delay: i * 0.12 }); } break; // coups de marteau
    case "barBreak": for (let i = 0; i < 5; i++) { this.noise({ dur: 0.2, vol: 0.35, type: "bandpass", f0: r(500, 1100), q: 1.5, dest, delay: i * 0.05 }); this.tone({ type: "triangle", f0: r(120, 200), f1: 60, dur: 0.15, vol: 0.15, dest, delay: i * 0.05 }); } break;
    case "buy": this.tone({ type: "triangle", f0: 880, dur: 0.06, vol: 0.12, dest }); this.tone({ type: "triangle", f0: 1320, dur: 0.12, vol: 0.12, dest, delay: 0.06 }); clank(dest, t0 + 0.02, 600, 0.05, 0.4); break; // ka-ching de ferraille
    case "upgrade": [523, 659, 784, 1046].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 0.18, vol: 0.12, dest, delay: i * 0.08 })); this.noise({ dur: 0.4, vol: 0.12, type: "highpass", f0: 4000, dest, delay: 0.1 }); break;
    case "benchOpen": { // loquet qui saute, puis rideau de fer qui remonte (cliquetis du ressort) et cogne en butée
      this.tone({ type: "square", f0: 1900, f1: 2600, dur: 0.03, vol: 0.05, dest }); this.noise({ dur: 0.035, vol: 0.14, type: "highpass", f0: 3200, dest });
      for (let i = 0; i < 10; i++) { const d = 0.06 + i * 0.03; this.noise({ dur: 0.028, vol: 0.11, type: "bandpass", f0: 1500 + i * 170, q: 3, dest, delay: d }); clank(dest, t0 + d, 480 + i * 45, 0.016, 0.12); }
      this.noise({ dur: 0.34, vol: 0.13, type: "bandpass", f0: 800, f1: 2400, q: 0.8, dest, delay: 0.05 });
      clank(dest, t0 + 0.4, 230, 0.09, 0.7); thump(dest, t0 + 0.4, 120, 0.16, 0.18); clank(rv, t0 + 0.4, 230, 0.03, 1.2); break; }
    case "benchClose": { // rideau qui redescend en roulant, claque en bas, puis le loquet se ferme
      this.noise({ dur: 0.3, vol: 0.16, type: "bandpass", f0: 2300, f1: 700, q: 0.8, dest });
      for (let i = 0; i < 9; i++) this.noise({ dur: 0.026, vol: 0.1, type: "bandpass", f0: 2700 - i * 190, q: 3, dest, delay: i * 0.03 });
      thump(dest, t0 + 0.29, 85, 0.42, 0.3); clank(dest, t0 + 0.29, 150, 0.13, 0.9); clank(dest, t0 + 0.3, 410, 0.05, 0.4); clank(rv, t0 + 0.29, 150, 0.05, 1.5);
      this.tone({ type: "square", f0: 2500, f1: 1700, dur: 0.03, vol: 0.05, dest, delay: 0.47 }); this.noise({ dur: 0.04, vol: 0.13, type: "highpass", f0: 3000, dest, delay: 0.47 }); clank(dest, t0 + 0.47, 900, 0.03, 0.2); break; }
    case "sweep": { // grand coup qui fend l'air, puis les impacts (plus il y a de zombies, plus ça cogne)
      const n = Math.min(6, opts.n || 1); this.noise({ dur: 0.22, vol: 0.32, type: "bandpass", f0: 500, f1: 2600, q: 1.1, dest });
      for (let i = 0; i < n; i++) { this.noise({ dur: 0.12, vol: 0.42, type: "lowpass", f0: 1500, f1: 200, dest, delay: 0.07 + i * 0.035 }); thump(dest, t0 + 0.07 + i * 0.035, 80, 0.32, 0.2); }
      if (n >= 3) { clank(rv, t0 + 0.09, 120, 0.06, 1.2); this.tone({ f0: 60, f1: 30, dur: 0.4, vol: 0.4, dest, delay: 0.08 }); } break; }
    case "objStart": [0, 0.3, 0.6].forEach(d => { this.tone({ type: "square", f0: 740, dur: 0.13, vol: 0.05, dest, delay: d }); this.tone({ type: "square", f0: 554, dur: 0.13, vol: 0.05, dest, delay: d + 0.14 }); }); clank(rv, t0, 220, 0.08, 1.6); thump(dest, t0, 60, 0.4, 0.6); break; // sirène
    case "objTick": this.tone({ type: "triangle", f0: 1250, dur: 0.05, vol: 0.06, dest }); this.tone({ type: "triangle", f0: 1870, dur: 0.05, vol: 0.04, dest, delay: 0.05 }); break;
    case "objWin": [523, 659, 784, 1046].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 0.26, vol: 0.12, dest, delay: i * 0.07 })); for (let i = 0; i < 7; i++) clank(dest, t0 + 0.3 + i * 0.05, r(900, 1600), 0.025, 0.3); break; // pluie de ferraille
    case "objFail": this.tone({ type: "sawtooth", f0: 220, f1: 110, dur: 0.6, vol: 0.1, dest }); this.tone({ type: "sawtooth", f0: 233, f1: 116, dur: 0.6, vol: 0.07, dest }); break;
    case "crateOpen": this.tone({ type: "sawtooth", f0: 90, f1: 170, dur: 0.45, vol: 0.05, dest }); for (let i = 0; i < 4; i++) this.noise({ dur: 0.08, vol: 0.35, type: "bandpass", f0: r(600, 1200), q: 1.5, dest, delay: 0.42 + i * 0.04 }); clank(dest, t0 + 0.46, 300, 0.08, 0.6); break; // pied-de-biche, le bois cède
    case "goldFlee": [1568, 1318, 1046, 784].forEach((f, i) => this.tone({ type: "sine", f0: f, dur: 0.25, vol: 0.06, dest, delay: i * 0.06 })); break;
    case "detonator": this.tone({ type: "square", f0: 1800, dur: 0.06, vol: 0.08, dest }); this.tone({ type: "square", f0: 2400, dur: 0.08, vol: 0.08, dest, delay: 0.07 }); break;
    case "c4beep": this.tone({ type: "square", f0: 2200, dur: 0.05, vol: 0.06, dest }); break;
    case "roid": growl(dest, { f0: 110, f1: 70, len: 0.9, vowel: "a", vol: 0.5, rough: 0.6 }); this.tone({ f0: 60, f1: 40, dur: 0.6, vol: 0.4, dest }); thump(dest, t0 + 0.05, 55, 0.4); thump(dest, t0 + 0.35, 55, 0.4); break; // rugissement + cœur qui cogne
    case "demonRocket": { // départ du Zombifier : hurlement démoniaque qui s'éloigne
      growl(dest, { f0: 320, f1: 140, len: 1.6, vowel: "a", vol: 0.55, rough: 1 }); growl(dest, { f0: 90, f1: 45, len: 1.8, vowel: "o", vol: 0.6, rough: 1 });
      this.noise({ dur: 1.4, vol: 0.4, type: "bandpass", f0: 900, f1: 300, q: 0.7, dest }); this.tone({ type: "sawtooth", f0: 55, f1: 30, dur: 1.2, vol: 0.18, dest }); break; }
    case "demonBoom": this.tone({ f0: 50, f1: 20, dur: 1.4, vol: 0.9, dest }); growl(dest, { f0: 60, f1: 25, len: 1.6, vowel: "o", vol: 0.6, rough: 1, delay: 0.05 }); this.noise({ dur: 2.2, vol: 0.4, type: "lowpass", f0: 900, f1: 60, dest: rv }); break;
    case "waveStart": thump(dest, t0, 45, 0.9, 1.2); clank(rv, t0, 110, 0.2, 2.5); this.noise({ dur: 1.2, vol: 0.18, type: "lowpass", f0: 300, f1: 1800, a: 0.9, dest: rv }); growl(dest, { f0: 55, f1: 40, len: 2, vowel: "o", vol: 0.35, rough: 0.8, delay: 0.3 }); break;
    case "waveClear": [[220, 277, 330], [247, 311, 370]].forEach((ch, i) => ch.forEach(f => this.tone({ type: "triangle", f0: f, dur: 1.4, vol: 0.06, a: 0.1, dest: rv, delay: i * 0.5 }))); clank(dest, t0, 440, 0.06, 1.5); break;
    case "bossWarn": for (let i = 0; i < 3; i++) { thump(dest, t0 + i * 0.6, 40, 0.9, 0.9); clank(rv, t0 + i * 0.6, 90, 0.12, 2); } this.tone({ type: "sawtooth", f0: 73, dur: 2.4, vol: 0.12, a: 0.5, dest: rv }); break;
    case "bossDown": [196, 247, 294, 392].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 1.6, vol: 0.09, dest: rv, delay: i * 0.12 })); thump(dest, t0, 50, 0.6, 1); break;
    case "best": [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ type: "triangle", f0: f, dur: 0.3, vol: 0.13, dest, delay: i * 0.09 })); this.noise({ dur: 0.8, vol: 0.12, type: "highpass", f0: 5000, dest: rv, delay: 0.4 }); break;
    case "victory": [[262, 330, 392], [294, 370, 440], [330, 415, 494], [392, 494, 587]].forEach((ch, i) => ch.forEach(f => this.tone({ type: "triangle", f0: f, dur: 0.9, vol: 0.07, dest: rv, delay: i * 0.35 }))); thump(dest, t0, 60, 0.6); break;
    case "defeat": thump(dest, t0, 40, 0.9, 2); [110, 131, 156].forEach(f => this.tone({ type: "sawtooth", f0: f, f1: f * 0.94, dur: 3, vol: 0.05, a: 0.4, dest: rv })); growl(dest, { f0: 70, f1: 40, len: 2.5, vowel: "o", vol: 0.4, delay: 0.4 }); break;
    case "farScream": growl(rv, { f0: r(300, 500), f1: r(200, 300), len: r(1, 1.8), vowel: Math.random() < 0.5 ? "a" : "i", vol: 0.16, rough: 0.6 }); break;
    case "crow": for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) { this.noise({ dur: 0.22, vol: 0.12, type: "bandpass", f0: r(900, 1300), q: 4, dest: rv, delay: i * 0.32 }); this.tone({ type: "sawtooth", f0: r(500, 700), f1: 380, dur: 0.2, vol: 0.025, dest: rv, delay: i * 0.32 }); } break;
    case "creak": this.tone({ type: "sawtooth", f0: r(70, 110), f1: r(140, 220), dur: r(0.8, 1.5), vol: 0.04, a: 0.2, dest: rv }); clank(rv, t0 + 0.9, r(80, 160), 0.05, 1.5); break;
  }
};

// les armes du mode : Zombifier (hurlement démoniaque) et arc de l'archer
const basePlay = P.play;
P.play = function (name, opts = {}) {
  if (name === "gunshot" && opts.w === "zombifier") { if (!this.ctx || this.ctx.state !== "running") return; this.zsfx("demonRocket", opts); this.tone({ f0: 90, f1: 40, dur: 0.3, vol: 0.4 * (opts.vol ?? 1), dest: this.out(opts.vol ?? 1, opts.pan || 0) }); return; }
  if (name === "gunshot" && opts.w === "bow") return this.zsfx("bow", opts);
  if (name === "explosion" && opts.demon) { basePlay.call(this, name, { ...opts, big: true }); return this.zsfx("demonBoom", opts); }
  return basePlay.call(this, name, opts);
};

// ---------------- musique d'horreur (intensité 0 → 1) ----------------
const music = {
  on: false, k: 0, want: 0, boss: false, step: 0,
  start() {
    if (!A.ctx || this.on) return; this.on = true; const ctx = A.ctx, t = ctx.currentTime;
    this.bus = ctx.createGain(); this.bus.gain.value = 0; this.bus.connect(A.music); this.bus.gain.setTargetAtTime(0.9, t, 2);
    this.rv = ctx.createConvolver(); this.rv.buffer = A.impulse(3.5, 2); const wet = ctx.createGain(); wet.gain.value = 0.45; this.rv.connect(wet).connect(this.bus);
    // bourdon grave (toujours là)
    this.drone = ctx.createGain(); this.drone.gain.value = 0.05; const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 280; this.drone.connect(lp).connect(this.bus); lp.connect(this.rv);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 140; lfo.connect(lg).connect(lp.frequency); lfo.start();
    this.srcs = [lfo];
    for (const [f, d] of [[55, -6], [55, 7], [82.4, 3], [58.3, 0]]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; o.connect(this.drone); o.start(); this.srcs.push(o); }
    // trémolo de cordes (monte avec l'intensité)
    this.strings = ctx.createGain(); this.strings.gain.value = 0; const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.7; this.strings.connect(bp).connect(this.bus); bp.connect(this.rv);
    const trem = ctx.createOscillator(), tg = ctx.createGain(), tremGain = ctx.createGain(); trem.frequency.value = 9; tg.gain.value = 0.45; tremGain.gain.value = 0.55; trem.connect(tg).connect(tremGain.gain); tremGain.connect(this.strings); trem.start(); this.srcs.push(trem);
    this.strNotes = [];
    for (const f of [220, 233.1, 329.6, 349.2]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.25; o.connect(g).connect(tremGain); o.start(); this.srcs.push(o); this.strNotes.push(o); }
    this.next = ctx.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 30);
  },
  setIntensity(k, boss = false) { this.want = Math.max(0, Math.min(1, k)); this.boss = boss; },
  hit() { if (!this.on) return; const t = A.ctx.currentTime + 0.02; thump(this.bus, t, 40, 0.8, 1.4); clank(this.rv, t, 98, 0.15, 3); },
  schedule() {
    const ctx = A.ctx; if (!ctx || !this.on) return;
    this.k += (this.want - this.k) * 0.02; const k = this.k, now = ctx.currentTime;
    this.strings.gain.setTargetAtTime(Math.max(0, k - 0.25) * 0.05, now, 0.5);
    this.drone.gain.setTargetAtTime(0.035 + 0.03 * k, now, 0.5);
    if (this.boss) this.strNotes.forEach((o, i) => o.frequency.setTargetAtTime([196, 207.7, 293.7, 311.1][i], now, 2)); else this.strNotes.forEach((o, i) => o.frequency.setTargetAtTime([220, 233.1, 329.6, 349.2][i], now, 2));
    const bpm = 64 + 56 * k + (this.boss ? 18 : 0), spb = 60 / bpm / 2; // croches
    while (this.next < now + 0.2) { this.play(this.step, this.next, spb, k); this.step++; this.next += spb; }
  },
  play(step, t, spb, k) {
    const s = step % 16, bar = Math.floor(step / 16);
    // cœur qui bat (lub-dub)
    if (s % 4 === 0) { thump(this.bus, t, 48, 0.18 + 0.32 * k, 0.3); thump(this.bus, t + spb * 0.45, 42, 0.1 + 0.2 * k, 0.25); }
    // percussions de casse (tambours + métal) quand ça chauffe
    if (k > 0.4) { if (s === 6 || s === 14 || (k > 0.7 && s === 10)) thump(this.bus, t, 95, 0.12 * k, 0.2); if (s % 8 === 3 || (this.boss && s % 4 === 3)) clank(this.bus, t, [146, 155, 174][bar % 3], 0.035 * k, 0.4); }
    if (k > 0.25 && s === 0 && bar % 2 === 0) { const f = [55, 51.9, 49, 51.9][bar % 4]; A.tone({ type: "triangle", f0: f * 2, dur: spb * 14, vol: 0.05 * k, a: 0.3, dest: this.rv }); }
    // cuivres du Démonteur
    if (this.boss && (s === 0 || s === 3) && bar % 2 === 0) for (const f of [98, 116.5, 146.8]) { const ctx = A.ctx, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = f; lp.type = "lowpass"; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(1400, t + 0.08); lp.frequency.exponentialRampToValueAtTime(400, t + 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(lp).connect(g).connect(this.bus); g.connect(this.rv); o.start(t); o.stop(t + 0.9); }
    // notes de piano désaccordé, au calme
    if (k < 0.35 && s === 8 && Math.random() < 0.45) { const f = [440, 466, 523, 554, 622][Math.floor(Math.random() * 5)]; A.tone({ type: "sine", f0: f, dur: 2.2, vol: 0.035, dest: this.rv, delay: t - A.ctx.currentTime }); A.tone({ type: "sine", f0: f * 2.01, dur: 1.2, vol: 0.012, dest: this.rv, delay: t - A.ctx.currentTime }); }
  },
  stop() {
    if (!this.on) return; this.on = false; clearInterval(this.timer); const t = A.ctx.currentTime; this.bus.gain.setTargetAtTime(0, t, 0.6);
    const srcs = this.srcs, bus = this.bus; setTimeout(() => { for (const s of srcs) try { s.stop(); } catch {} bus.disconnect(); }, 3000);
  },
};
const ambience = { // vent qui souffle sur la casse + crépitements de feux
  start() {
    if (!A.ctx || this.on) return; this.on = true; const ctx = A.ctx;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = A.noiseBuf; s.loop = true; f.type = "bandpass"; f.frequency.value = 500; f.Q.value = 0.6; g.gain.value = 0; lfo.frequency.value = 0.11; lg.gain.value = 260; lfo.connect(lg).connect(f.frequency);
    s.connect(f).connect(g).connect(A.sfx); s.start(); lfo.start(); g.gain.setTargetAtTime(0.07, ctx.currentTime, 2);
    this.n = { s, g, lfo }; this.tick = setInterval(() => { if (Math.random() < 0.5) A.noise({ dur: 0.02, vol: 0.02 + Math.random() * 0.03, type: "highpass", f0: 2500, dest: A.sfx }); }, 140);
  },
  stop() { if (!this.on) return; this.on = false; clearInterval(this.tick); const { s, g, lfo } = this.n; g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.4); setTimeout(() => { s.stop(); lfo.stop(); }, 1500); },
};
A.zMusic = music; A.zAmbience = ambience;

// musique de l'emote « Réveil des morts » (récompense du niveau 5) : orgue grave, chœur d'outre-tombe, grondement
const baseDance = P.danceInner;
P.danceInner = function (style, opts = {}) {
  if (style !== "dch_rise") return baseDance.call(this, style, opts);
  const dest = this.out(opts.vol ?? 0.9, opts.pan || 0), ctx = this.ctx, t0 = ctx.currentTime + 0.05, nodes = [];
  const organ = (f, t, d, v = 0.05) => { for (const k of [1, 2, 3.01]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = k === 1 ? "sawtooth" : "sine"; o.frequency.value = f * k; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v / k, t + 0.3); g.gain.setTargetAtTime(0.0001, t + d - 0.4, 0.25); const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; o.connect(lp).connect(g).connect(dest); o.start(t); o.stop(t + d + 0.5); nodes.push(o); } };
  [[[55, 65.4, 82.4], 0, 1.3], [[51.9, 61.7, 77.8], 1.3, 1.3], [[49, 58.3, 73.4], 2.6, 2.1]].forEach(([ch, t, d]) => ch.forEach(f => organ(f * 2, t0 + t, d)));
  for (let i = 0; i < 3; i++) growl(dest, { f0: 110 - i * 10, f1: 90 - i * 8, len: 1.2, vowel: "o", vol: 0.18, rough: 0.3, delay: 0.2 + i * 1.3 }); // chœur
  thump(dest, t0 + 3.0, 40, 0.8, 1.4); growl(dest, { f0: 80, f1: 40, len: 1.4, vowel: "a", vol: 0.55, rough: 1, delay: 3.0 }); // rugissement final
  this.noise({ dur: 1.2, vol: 0.12, type: "lowpass", f0: 300, dest, delay: 0.05 }); // terre qui s'effrite
  // couper dest : le chœur et le rugissement déjà programmés y sont branchés directement
  return () => { try { dest.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => { for (const o of nodes) try { o.stop(); } catch {} try { dest.disconnect(); } catch {} }, 600); } catch {} };
};
export { music, ambience };
