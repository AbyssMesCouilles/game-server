// Braquage : tous les sons, synthétisés. Une nappe grave qui se tend quand on te regarde, un cœur qui accélère, des serrures, du verre,
// une sirène. Rien n'est joué si le moteur audio n'est pas prêt.
import { audio } from "./audio.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class HeistSound {
  constructor(g) { this.g = g; this.t = 0; this.coeur = 0; this.pas = 0; this.lutteT = 0; this.boucles = new Set(); }
  get c() { return audio.ctx?.state === "running" ? audio.ctx : null; }
  /** Sortie placée dans l'espace : null si trop loin pour être entendu. */
  ici(p, vol = 1, ref = 7) { if (!this.c) return null; if (!p) return audio.out(vol); const s = this.g.spatial?.(p, ref) || { vol: 1 }; if ((s.vol ?? 1) < 0.01) return null; return audio.out(vol * (s.vol ?? 1), s.pan || 0, s.rel || null); }
  ton(p, o, vol = 1, ref) { const d = this.ici(p, vol, ref); if (d) for (const q of [].concat(o)) audio.tone({ ...q, dest: d }); }
  souffle(p, o, vol = 1, ref) { const d = this.ici(p, vol, ref); if (d) for (const q of [].concat(o)) audio.noise({ ...q, dest: d }); }
  // ---------- ambiance ----------
  start() {
    const c = this.c; if (!c || this.nappe) return; const G = c.createGain(), f = c.createBiquadFilter(); G.gain.value = 0; f.type = "lowpass"; f.frequency.value = 160; f.Q.value = 3; const l = [];
    for (const [fr, ty, v] of [[41.2, "sawtooth", 0.5], [41.45, "sawtooth", 0.5], [61.7, "triangle", 0.4], [82.3, "sine", 0.35]]) { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.value = fr; g.gain.value = v; o.connect(g).connect(f); o.start(); l.push(o); }
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 45; lfo.connect(lg).connect(f.frequency); lfo.start(); l.push(lfo); f.connect(G).connect(audio.sfx); G.gain.setTargetAtTime(0.055, c.currentTime, 2.5); this.nappe = { G, f, l };
  }
  update(dt, tension, live) {
    const c = this.c; if (!c || !this.nappe || !live) return; this.t += dt; const N = this.nappe, k = tension; N.f.frequency.setTargetAtTime(150 + 900 * k * k, c.currentTime, 0.12); N.G.gain.setTargetAtTime(0.05 + 0.075 * k, c.currentTime, 0.2);
    if (k > 0.18) { this.coeur -= dt; if (this.coeur <= 0) { this.coeur = 0.95 - 0.5 * k; const v = 0.12 + 0.3 * k; audio.tone({ f0: 62, f1: 38, dur: 0.13, vol: v }); audio.tone({ f0: 55, f1: 34, dur: 0.15, vol: v * 0.7, delay: 0.17 }); } } else this.coeur = 0.2;
    this.pas -= dt; if (this.pas <= 0) { this.pas = 2.2 + Math.random() * 3.5; if (k < 0.3) audio.tone({ type: "triangle", f0: [164.8, 196, 246.9, 220][Math.floor(Math.random() * 4)], dur: 1.6, a: 0.3, vol: 0.018 }); }
  }
  stop(gagne) { const c = this.c, N = this.nappe; this.nappe = null; this.action(null); this.drone(false); this.sir?.(); this.sir = null; if (N) { N.G.gain.setTargetAtTime(0, c?.currentTime || 0, 0.3); setTimeout(() => N.l.forEach(o => { try { o.stop(); } catch {} }), 1600); } if (gagne == null || !c) return;
    if (gagne) [[261.6, 0], [329.6, 0.09], [392, 0.18], [523.3, 0.3], [659.3, 0.42], [784, 0.42], [1046.5, 0.56]].forEach(([f, d]) => { audio.tone({ type: "triangle", f0: f, dur: 0.55, vol: 0.12, delay: d }); audio.tone({ type: "square", f0: f / 2, dur: 0.3, vol: 0.03, delay: d }); }); else [[220, 0], [207.7, 0.22], [174.6, 0.46], [110, 0.75]].forEach(([f, d]) => { audio.tone({ type: "sawtooth", f0: f, f1: f * 0.96, dur: 0.6, vol: 0.09, delay: d }); audio.tone({ f0: f / 2, dur: 0.7, vol: 0.14, delay: d }); }); }
  etoile(i) { audio.tone({ type: "triangle", f0: [659, 784, 1047][i], dur: 0.5, vol: 0.16 }); audio.tone({ f0: [1318, 1568, 2093][i], dur: 0.7, vol: 0.06, delay: 0.03 }); audio.noise({ dur: 0.2, vol: 0.05, type: "highpass", f0: 5000 }); }
  // ---------- drone ----------
  drone(on) {
    const c = this.c; if (!on) { const D = this.dr; this.dr = null; if (D && c) { D.G.gain.setTargetAtTime(0, c.currentTime, 0.25); setTimeout(() => D.l.forEach(o => { try { o.stop(); } catch {} }), 1200); } return; } if (!c || this.dr) return;
    const G = c.createGain(), f = c.createBiquadFilter(), l = []; f.type = "bandpass"; f.frequency.value = 620; f.Q.value = 0.7; G.gain.value = 0; for (const r of [138, 141.5, 277, 284]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = r; o.connect(f); o.start(); l.push(o); } const w = c.createOscillator(), wg = c.createGain(); w.frequency.value = 0.5; wg.gain.value = 5; w.connect(wg); l.forEach(o => wg.connect(o.frequency)); w.start(); l.push(w); f.connect(G).connect(audio.sfx); G.gain.setTargetAtTime(0.03, c.currentTime, 0.8); this.dr = { G, l };
  }
  toit() { audio.noise({ dur: 0.9, vol: 0.12, type: "bandpass", f0: 300, f1: 900, q: 2 }); audio.tone({ f0: 90, f1: 150, dur: 0.8, vol: 0.1 }); }
  bip(v = 1) { audio.tone({ type: "square", f0: 1180, dur: 0.05, vol: 0.05 * v }); audio.tone({ type: "square", f0: 1580, dur: 0.06, vol: 0.05 * v, delay: 0.06 }); }
  // ---------- gardes ----------
  alerte(p) { this.ton(p, [{ type: "sawtooth", f0: 420, f1: 900, dur: 0.13, vol: 0.2 }, { type: "square", f0: 880, dur: 0.3, vol: 0.09, delay: 0.1 }], 1, 14); audio.tone({ type: "sawtooth", f0: 196, f1: 185, dur: 0.7, vol: 0.09 }); audio.tone({ type: "sawtooth", f0: 277, f1: 262, dur: 0.7, vol: 0.07 }); audio.tone({ f0: 58, dur: 0.6, vol: 0.28 }); }
  /** Voix marmonnée : quelques syllabes, hauteur propre à chaque garde. */
  marmonne(p, seed, k) { const d = this.ici(p, 0.8, 8); if (!d) return; const b = 92 + (seed * 37) % 80, n = k === "rien" ? 5 : 3 + seed % 3; let t = 0; for (let i = 0; i < n; i++) { const f = b * (1 + 0.16 * Math.sin(i * 2.1 + seed)) * (k !== "rien" && i === n - 1 ? 1.35 : 1), l = 0.09 + 0.05 * ((seed + i) % 3); audio.tone({ type: "sawtooth", f0: f, f1: f * 0.94, dur: l, vol: 0.05, a: 0.02, delay: t, dest: d }); audio.noise({ dur: l, vol: 0.02, type: "bandpass", f0: 700 + 400 * ((seed + i * 3) % 4), q: 5, delay: t, dest: d }); t += l + 0.03; } }
  tir(p, a) { if (a === "none") { this.ton(p, [{ type: "sawtooth", f0: 520, f1: 780, dur: 0.5, vol: 0.2 }, { type: "sawtooth", f0: 540, f1: 800, dur: 0.5, vol: 0.14 }], 1, 16); return; } audio.play("gunshot", { w: "pistol", ...(this.g.spatial?.(p, 26) || {}) }); }
  touche(p) { this.souffle(p, [{ dur: 0.08, vol: 0.28, type: "lowpass", f0: 900 }], 1); this.ton(p, { type: "sawtooth", f0: 190, f1: 130, dur: 0.22, vol: 0.1, a: 0.02 }); }
  chute(p, h) { if (h === "crosse") { this.souffle(p, [{ dur: 0.05, vol: 0.5, type: "bandpass", f0: 1500, q: 1.2 }]); this.ton(p, [{ f0: 210, f1: 80, dur: 0.12, vol: 0.4 }, { type: "sawtooth", f0: 150, f1: 95, dur: 0.24, vol: 0.09, delay: 0.05 }]); } this.souffle(p, [{ dur: 0.18, vol: 0.32, type: "lowpass", f0: 420, delay: 0.42 }]); this.ton(p, { f0: 82, f1: 45, dur: 0.2, vol: 0.35, delay: 0.42 }); }
  corps(p) { this.souffle(p, [{ dur: 0.22, vol: 0.26, type: "lowpass", f0: 380 }]); }
  casque(p) { this.ton(p, [{ type: "triangle", f0: 1900, f1: 1500, dur: 0.35, vol: 0.22 }, { type: "square", f0: 3300, dur: 0.08, vol: 0.08 }]); }
  // ---------- gestes du joueur ----------
  crosse() { audio.noise({ dur: 0.16, vol: 0.16, type: "bandpass", f0: 500, f1: 1500, q: 1.4 }); }
  saisie(p) { this.souffle(p, [{ dur: 0.14, vol: 0.3, type: "lowpass", f0: 1300 }]); this.ton(p, { type: "sawtooth", f0: 170, f1: 120, dur: 0.3, vol: 0.1, a: 0.03 }); }
  effort(v) { audio.noise({ dur: 0.07, vol: 0.12, type: "bandpass", f0: 500 + v * 500, q: 1.5 }); audio.tone({ f0: 120 - v * 30, f1: 70, dur: 0.08, vol: 0.16 }); }
  lutte(v) { const n = performance.now(); if (n < this.lutteT) return; this.lutteT = n + 420 - 200 * v; const f = 130 + Math.random() * 60; audio.tone({ type: "sawtooth", f0: f, f1: f * 0.7, dur: 0.16, vol: 0.035 + 0.05 * v, a: 0.03 }); audio.noise({ dur: 0.12, vol: 0.05, type: "bandpass", f0: 900, q: 3 }); if (v > 0.72) audio.tone({ type: "square", f0: 740, dur: 0.05, vol: 0.05 }); }
  degage(p) { this.ton(p, { type: "sawtooth", f0: 200, f1: 380, dur: 0.25, vol: 0.18 }); this.souffle(p, [{ dur: 0.2, vol: 0.3, type: "lowpass", f0: 1200 }]); }
  /** Bruit d'une action maintenue : k = butin, serrure… ou null pour arrêter. */
  action(k) { clearInterval(this.actT); this.actT = 0; if (!k) return; const f = { butin: () => { audio.noise({ dur: 0.12, vol: 0.09, type: "bandpass", f0: 1800 + Math.random() * 1400, q: 1.1 }); if (Math.random() < 0.4) audio.tone({ type: "triangle", f0: 1500 + Math.random() * 900, dur: 0.05, vol: 0.03 }); }, serrure: () => { audio.tone({ type: "square", f0: 2100 + Math.random() * 1300, dur: 0.018, vol: 0.06 }); if (Math.random() < 0.3) audio.tone({ type: "square", f0: 900, dur: 0.03, vol: 0.05, delay: 0.05 }); }, poste: () => audio.tone({ type: "square", f0: 1300 + Math.random() * 300, dur: 0.02, vol: 0.05 }) }[k] || (() => audio.noise({ dur: 0.14, vol: 0.07, type: "lowpass", f0: 700 })); f(); this.actT = setInterval(f, k === "serrure" ? 170 : k === "poste" ? 95 : 230); }
  pris(k, p) { this.ton(p, [{ type: "triangle", f0: 900, dur: 0.07, vol: 0.09 }, { type: "triangle", f0: 1250, dur: 0.09, vol: 0.08, delay: 0.05 }]); }
  butin(p) { this.ton(p, [784, 988, 1319].map((f, i) => ({ type: "triangle", f0: f, dur: 0.2, vol: 0.12, delay: i * 0.055 })), 1, 12); this.souffle(p, [{ dur: 0.16, vol: 0.1, type: "highpass", f0: 4500, delay: 0.05 }]); }
  ouvre(d) { const p = d ? { x: d.x, y: (d.y || 0) + 1, z: d.z } : null; this.ton(p, [{ type: "square", f0: 1700, dur: 0.03, vol: 0.14 }, { type: "square", f0: 520, dur: 0.07, vol: 0.14, delay: 0.07 }]); }
  placard(p) { this.souffle(p, [{ dur: 0.3, vol: 0.16, type: "bandpass", f0: 500, q: 2 }]); this.ton(p, { f0: 130, f1: 80, dur: 0.12, vol: 0.3, delay: 0.32 }); }
  casse(p, k, dure) {
    if (k === "verre") { this.souffle(p, [{ dur: 0.1, vol: 0.5, type: "highpass", f0: 3500 }, { dur: 0.35, vol: 0.2, type: "highpass", f0: 5500, delay: 0.05 }], 1, 18); this.ton(p, [2600, 3400, 4300, 5200].map((f, i) => ({ type: "triangle", f0: f * (0.95 + Math.random() * 0.1), dur: 0.22, vol: 0.07, delay: 0.02 + i * 0.045 })), 1, 18); }
    else if (k === "porcelaine") { this.souffle(p, [{ dur: 0.09, vol: 0.45, type: "bandpass", f0: 2400, q: 0.9 }], 1, 18); this.ton(p, [1500, 2100, 2900].map((f, i) => ({ type: "triangle", f0: f, dur: 0.14, vol: 0.1, delay: i * 0.05 })), 1, 18); }
    else if (k === "metal") this.ton(p, [0, 0.13, 0.24, 0.33].map((d, i) => ({ type: "triangle", f0: 1250 + i * 160, f1: 1150, dur: 0.3 - i * 0.05, vol: 0.2 - i * 0.045, delay: d })), 1, 18);
    else if (k === "reveil") { let n = 0; const f = () => { this.ton(p, [0, 0.09, 0.18, 0.27].map(d => ({ type: "square", f0: 2050, dur: 0.05, vol: 0.12, delay: d })), 1, 20); if (++n >= (dure || 5) * 1.6) clearInterval(i); }, i = setInterval(f, 600); this.boucles.add(i); f(); }
    else { this.souffle(p, [{ dur: 0.07, vol: 0.4, type: "lowpass", f0: 1400 }], 1, 16); this.ton(p, [{ f0: 240, f1: 120, dur: 0.1, vol: 0.3 }, { f0: 200, f1: 110, dur: 0.09, vol: 0.18, delay: 0.14 }], 1, 16); }
  }
  // ---------- sécurité ----------
  camera(p) { this.ton(p, [0, 0.16, 0.32].map(d => ({ type: "square", f0: 1450, dur: 0.08, vol: 0.13, delay: d })), 1, 16); audio.tone({ f0: 70, dur: 0.5, vol: 0.2 }); }
  laser() { audio.tone({ type: "sawtooth", f0: 1400, f1: 300, dur: 0.35, vol: 0.14 }); audio.tone({ type: "square", f0: 980, dur: 0.12, vol: 0.08, delay: 0.1 }); }
  noir() { audio.tone({ type: "sawtooth", f0: 420, f1: 60, dur: 0.6, vol: 0.12 }); audio.tone({ type: "square", f0: 1900, dur: 0.05, vol: 0.05, delay: 0.55 }); }
  sirene() { const c = this.c; this.stopNappe?.(); if (!c || this.sir) return; const o = c.createOscillator(), o2 = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), G = c.createGain(), f = c.createBiquadFilter(); o.type = "sawtooth"; o2.type = "square"; o.frequency.value = 640; o2.frequency.value = 642; l.frequency.value = 0.72; l.type = "triangle"; lg.gain.value = 190; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); f.type = "bandpass"; f.frequency.value = 1100; f.Q.value = 0.6; G.gain.value = 0; o.connect(f); o2.connect(f); f.connect(G).connect(audio.sfx); G.gain.setTargetAtTime(0.1, c.currentTime, 0.08); for (const x of [o, o2, l]) x.start(); this.sir = () => { G.gain.setTargetAtTime(0, c.currentTime, 0.35); setTimeout(() => { for (const x of [o, o2, l]) try { x.stop(); } catch {} }, 1800); }; }
  dispose() { this.stop(); clearInterval(this.actT); for (const i of this.boucles) clearInterval(i); }
}
