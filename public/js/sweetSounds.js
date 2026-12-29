// Saison 1 « Ciel de sucre » : sons originaux, tous synthétisés. Chaque recette reçoit A (audio.js), dest (sortie déjà placée
// dans l'espace), r (hasard entre deux bornes) et o (options de audio.play). sweetSound rend false si le son n'est pas à nous.
const MAX = { quack: 5, drop: 6, pop: 6 }; // voix simultanées par famille
const crowd = {};
/** Limite le nombre de sons d'une même famille qui se chevauchent. */
function room(family, ms) {
  const now = performance.now(), L = (crowd[family] ||= []); while (L.length && L[0] < now) L.shift();
  if (L.length >= MAX[family]) return false; L.push(now + ms); return true;
}
const NOTES = [1047, 1175, 1319, 1568, 1760, 2093];
const note = () => NOTES[Math.floor(Math.random() * NOTES.length)];

/** Un « coin » : anche nasillarde (dent de scie hachée) dans deux résonances de bec qui s'ouvrent puis se ferment. */
function coin(A, dest, { delay = 0, f = 290, len = 0.19, vol = 1, bright = 1 } = {}) {
  const c = A.ctx, t = c.currentTime + delay, end = t + len, sum = c.createGain(), env = c.createGain();
  const o = c.createOscillator(), o2 = c.createOscillator(); o.type = "sawtooth"; o2.type = "square";
  for (const [x, k] of [[o, 1], [o2, 1.006]]) { x.frequency.setValueAtTime(f * 0.78 * k, t); x.frequency.linearRampToValueAtTime(f * 1.08 * k, t + len * 0.22); x.frequency.linearRampToValueAtTime(f * 0.94 * k, t + len * 0.6); x.frequency.exponentialRampToValueAtTime(f * 0.6 * k, end); }
  // râpe : le souffle bat une cinquantaine de fois par seconde
  const rasp = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); rasp.gain.value = 0.68; lfo.type = "triangle"; lfo.frequency.value = 46 + Math.random() * 16; lg.gain.value = 0.32; lfo.connect(lg).connect(rasp.gain);
  const q2 = c.createGain(); q2.gain.value = 0.35; o.connect(rasp); o2.connect(q2).connect(rasp);
  for (const [a, b, d, q, g] of [[430, 760, 560, 4, 1.0], [880, 1950 * bright, 1350, 6, 1.35], [2300, 2950 * bright, 2500, 8, 0.6]]) {
    const bp = c.createBiquadFilter(), v = c.createGain(); bp.type = "bandpass"; bp.Q.value = q; bp.frequency.setValueAtTime(a, t); bp.frequency.linearRampToValueAtTime(b, t + len * 0.3); bp.frequency.linearRampToValueAtTime(d, end); v.gain.value = g; rasp.connect(bp).connect(v).connect(sum);
  }
  env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1.5 * vol, t + 0.014); env.gain.setValueAtTime(1.5 * vol, t + len * 0.5); env.gain.exponentialRampToValueAtTime(0.0001, end + 0.03);
  sum.connect(env).connect(dest);
  for (const x of [o, o2, lfo]) { x.start(t); x.stop(end + 0.06); A.keep(x, end + 0.06); }
  A.noise({ dur: 0.022, vol: 0.3 * vol, type: "bandpass", f0: 1500, q: 2, a: 0.001, dest, delay }); // claquement du bec
}
const QUACKS = {
  launch: (A, d, r) => { const f = r(270, 330); coin(A, d, { f, len: 0.17, vol: 1 }); coin(A, d, { f: f * 0.92, len: 0.24, vol: 0.95, delay: 0.2 }); },
  bounce: (A, d, r) => { const f = r(370, 450); coin(A, d, { f, len: 0.12, vol: 1, bright: 1.12 }); if (Math.random() < 0.5) coin(A, d, { f: f * 1.12, len: 0.1, vol: 0.8, delay: 0.14, bright: 1.12 }); },
  end: (A, d, r) => { const f = r(380, 430); for (let i = 0; i < 3; i++) coin(A, d, { f: f * (1 - i * 0.13), len: 0.11 + i * 0.05, vol: 1.05 - i * 0.12, delay: i * 0.135 }); },
};
const FLY = [
  (A, d, r) => coin(A, d, { f: r(260, 300), len: 0.22, vol: 0.9 }),
  (A, d, r) => { const f = r(300, 350); coin(A, d, { f, len: 0.13, vol: 0.9 }); coin(A, d, { f, len: 0.16, vol: 0.85, delay: 0.17 }); },
  (A, d, r) => { const f = r(230, 260); coin(A, d, { f, len: 0.28, vol: 0.95, bright: 0.85 }); },
  (A, d, r) => { const f = r(330, 370); for (let i = 0; i < 4; i++) coin(A, d, { f: f * (1 - i * 0.07), len: 0.1, vol: 0.85 - i * 0.12, delay: i * 0.125 }); },
];

// Briques communes
const thump = (A, dest, f, vol, dur = 0.16, delay = 0) => A.tone({ f0: f, f1: f * 0.35, dur, vol, a: 0.001, dest, delay });
const snap = (A, dest, vol, f = 3200, dur = 0.035, delay = 0) => A.noise({ dur, vol, type: "highpass", f0: f, a: 0.0006, dest, delay });
const wet = (A, dest, f0, f1, vol, dur = 0.12, delay = 0) => { A.tone({ f0, f1, dur, vol, a: 0.006, dest, delay }); A.noise({ dur: dur * 0.8, vol: vol * 0.5, type: "bandpass", f0: f0 * 3, f1: f1 * 3, q: 1.6, a: 0.004, dest, delay }); };
const bell = (A, dest, f, vol, dur = 0.35, delay = 0) => { A.tone({ type: "triangle", f0: f, dur, vol, a: 0.002, dest, delay }); A.tone({ f0: f * 2.76, dur: dur * 0.5, vol: vol * 0.35, a: 0.001, dest, delay }); };
const crunch = (A, dest, r, n, vol, f = 2600, step = 0.028, delay = 0) => { for (let i = 0; i < n; i++) A.noise({ dur: r(0.014, 0.032), vol: vol * r(0.6, 1), type: "bandpass", f0: r(f * 0.6, f * 1.5), q: 2.2, a: 0.001, dest, delay: delay + i * step * r(0.7, 1.3) }); };
const tail = (A, vol, dur = 0.7, f0 = 1400) => A.noise({ dur, vol, type: "lowpass", f0, f1: 160, dest: A.sfxReverb(), delay: 0.04 });
const whoosh = (A, dest, f0, f1, vol, dur, delay = 0) => A.noise({ dur, vol, type: "bandpass", f0, f1, q: 1.5, a: dur * 0.35, dest, delay });

// Tirs (option w de « gunshot »)
const SHOTS = {
  s1_sirop(A, d, r) { wet(A, d, r(230, 260), 95, 0.5, 0.1); A.noise({ dur: 0.07, vol: 0.35, type: "bandpass", f0: 900, f1: 380, q: 1.3, dest: d }); A.tone({ f0: 520, f1: 900, dur: 0.045, vol: 0.12, dest: d, delay: 0.06 }); },
  s1_perles(A, d, r) { const f = r(330, 390); snap(A, d, 0.2, 2600, 0.02); A.tone({ f0: f, f1: f * 2.1, dur: 0.05, vol: 0.34, a: 0.001, dest: d }); thump(A, d, 190, 0.32, 0.06); A.noise({ dur: 0.045, vol: 0.2, type: "bandpass", f0: 1400, q: 1.5, dest: d }); },
  s1_berlingot(A, d, r) { snap(A, d, 0.55, 2000, 0.04); A.noise({ dur: 0.1, vol: 0.5, type: "lowpass", f0: 4200, f1: 420, a: 0.001, dest: d }); thump(A, d, r(175, 195), 0.6, 0.11); A.tone({ type: "triangle", f0: note(), dur: 0.06, vol: 0.045, dest: d }); tail(A, 0.13, 0.4); },
  s1_macaron(A, d, r) { snap(A, d, 0.6, 1300, 0.05); A.noise({ dur: 0.26, vol: 0.85, type: "lowpass", f0: 3200, f1: 180, a: 0.001, dest: d }); thump(A, d, r(135, 150), 0.95, 0.24); crunch(A, d, r, 7, 0.3, 2300, 0.022, 0.05); tail(A, 0.28, 0.9); },
  s1_reglisse(A, d, r) { snap(A, d, 0.38, 2300, 0.022); A.noise({ dur: 0.06, vol: 0.42, type: "lowpass", f0: 2700, f1: 420, a: 0.001, dest: d }); thump(A, d, r(150, 170), 0.5, 0.07); A.tone({ type: "sawtooth", f0: r(88, 98), dur: 0.05, vol: 0.07, dest: d }); },
  s1_filsucre(A, d, r) { snap(A, d, 0.9, 1100, 0.07); A.noise({ dur: 0.34, vol: 0.75, type: "lowpass", f0: 3400, f1: 130, a: 0.001, dest: d }); thump(A, d, 150, 0.9, 0.3); bell(A, d, r(2050, 2150), 0.13, 0.7, 0.015); A.tone({ f0: 3400, f1: 1200, dur: 0.35, vol: 0.05, dest: d, delay: 0.02 }); tail(A, 0.42, 1.8); },
  s1_montgolfiere(A, d, r) { A.noise({ dur: 0.42, vol: 0.42, type: "bandpass", f0: 420, f1: 900, q: 0.8, a: 0.05, dest: d }); thump(A, d, r(120, 135), 0.85, 0.26); A.tone({ f0: 210, f1: 480, dur: 0.24, vol: 0.2, a: 0.03, dest: d, delay: 0.05 }); tail(A, 0.16, 0.7, 900); },
  s1_arcenciel(A, d, r, o) { const k = 0.45 + 0.55 * (o.k ?? 1); A.tone({ type: "triangle", f0: 210 * k + 60, f1: 78, dur: 0.17, vol: 0.4 * k, a: 0.001, dest: d }); whoosh(A, d, 900, 3600, 0.28 * k, 0.2); [784, 988, 1175, 1568].forEach((f, i) => bell(A, d, f, 0.075 * k, 0.3, 0.02 + i * 0.035)); },
};
// Coups de mêlée : élan, puis impact
const SWINGS = {
  s1_sucredorge(A, d, r) { whoosh(A, d, 260, 1300, 0.6, 0.26, 0.09); bell(A, d, r(1500, 1650), 0.05, 0.25, 0.2); whoosh(A, d, 1100, 300, 0.2, 0.2, 0.34); },
  s1_rouleau(A, d) { whoosh(A, d, 380, 1300, 0.5, 0.18, 0.06); for (let i = 0; i < 4; i++) A.tone({ type: "triangle", f0: 210 + i * 14, f1: 180, dur: 0.035, vol: 0.12, dest: d, delay: 0.2 + i * 0.04 }); },
  s1_sucette(A, d) { whoosh(A, d, 170, 1050, 0.95, 0.27); },
  s1_helice(A, d, r) { for (let i = 0; i < 7; i++) A.noise({ dur: 0.06, vol: 0.32 - Math.abs(i - 3) * 0.045, type: "bandpass", f0: r(380, 460) + i * 60, q: 1.2, a: 0.012, dest: d, delay: i * 0.058 }); A.tone({ type: "sawtooth", f0: 70, f1: 145, dur: 0.4, vol: 0.09, a: 0.05, dest: d }); },
};
const HITS = {
  s1_sucredorge(A, d, r) { thump(A, d, 190, 0.6, 0.12); crunch(A, d, r, 4, 0.35, 3400, 0.016); bell(A, d, r(1750, 1900), 0.12, 0.3); },
  s1_rouleau(A, d, r) { A.tone({ type: "triangle", f0: r(300, 330), f1: 150, dur: 0.09, vol: 0.6, a: 0.001, dest: d }); thump(A, d, 150, 0.6, 0.13); A.noise({ dur: 0.35, vol: 0.2, type: "highpass", f0: 3000, a: 0.03, dest: d, delay: 0.03 }); },
  s1_sucette(A, d, r) { thump(A, d, 120, 0.95, 0.22); crunch(A, d, r, 6, 0.4, 2700, 0.02); bell(A, d, 880, 0.12, 0.4); },
  s1_helice(A, d, r) { for (let i = 0; i < 3; i++) { A.noise({ dur: 0.03, vol: 0.45, type: "bandpass", f0: r(1200, 1700), q: 2, a: 0.001, dest: d, delay: i * 0.045 }); thump(A, d, 210 - i * 20, 0.35, 0.07, i * 0.045); } },
};
// Évènements (audio.play("s1_…"))
const FX = {
  s1_splat: (A, d, r) => { if (room("drop", 120)) { wet(A, d, r(300, 380), 120, 0.3, 0.09); A.noise({ dur: 0.08, vol: 0.22, type: "lowpass", f0: 1500, f1: 300, dest: d }); } },
  s1_bonbon: (A, d, r) => { if (!room("pop", 140)) return; snap(A, d, 0.35, 2600); thump(A, d, 240, 0.45, 0.1); crunch(A, d, r, 5, 0.25, 3600, 0.02, 0.02); bell(A, d, note(), 0.08, 0.22); },
  s1_petard: (A, d, r) => { if (!room("pop", 110)) return; snap(A, d, 0.7, 1700, 0.04); A.noise({ dur: 0.12, vol: 0.5, type: "lowpass", f0: 3800, f1: 260, a: 0.001, dest: d }); thump(A, d, r(180, 240), 0.55, 0.1); for (let i = 0; i < 5; i++) A.noise({ dur: 0.012, vol: 0.16, type: "highpass", f0: r(4200, 7000), a: 0.0006, dest: d, delay: 0.06 + i * r(0.02, 0.045) }); },
  s1_confetti: (A, d, r) => { A.tone({ f0: 300, f1: 1150, dur: 0.22, vol: 0.2, dest: d }); for (let i = 0; i < 6; i++) bell(A, d, NOTES[i % 6], 0.06, 0.3, 0.05 + i * 0.045 * r(0.8, 1.2)); },
  s1_shell: (A, d) => { A.noise({ dur: 0.3, vol: 0.3, type: "lowpass", f0: 1100, f1: 200, a: 0.02, dest: d }); for (let i = 0; i < 4; i++) A.tone({ type: "triangle", f0: 520 + i * 160, dur: 0.05, vol: 0.12, dest: d, delay: i * 0.045 }); thump(A, d, 130, 0.45, 0.15, 0.2); },
  s1_crack: (A, d, r) => { snap(A, d, 0.5, 1900, 0.03); crunch(A, d, r, 11, 0.42, 1900, 0.024); thump(A, d, 170, 0.35, 0.1); },
  s1_iris: (A, d) => [784, 988, 1175, 1480, 1760].forEach((f, i) => bell(A, d, f, 0.09, 0.32, i * 0.04)),
  s1_dzap: (A, d, r) => { if (!room("drop", 90)) return; A.tone({ f0: r(880, 980), f1: 420, dur: 0.08, vol: 0.16, dest: d }); A.noise({ dur: 0.04, vol: 0.12, type: "bandpass", f0: 2400, q: 2, dest: d }); },
  s1_drone: (A, d, r) => { if (!room("drop", 400)) return; const f = r(150, 160); A.shapedTone({ dur: 0.62, curve: [0, 0.05, 0.05, 0], type: "triangle", f0: f, f1: f * 1.04, dest: d }); A.shapedNoise({ dur: 0.62, curve: [0, 0.05, 0.05, 0], type: "bandpass", f0: 900, q: 1.4, am: 34, dest: d }); },
  s1_droneup: (A, d) => { A.tone({ type: "triangle", f0: 120, f1: 420, dur: 0.6, vol: 0.18, a: 0.05, dest: d }); A.noise({ dur: 0.6, vol: 0.16, type: "bandpass", f0: 400, f1: 1500, q: 1.2, a: 0.12, dest: d }); bell(A, d, 1319, 0.09, 0.25, 0.45); bell(A, d, 1760, 0.09, 0.3, 0.56); },
  s1_quake: (A, d, r) => { thump(A, d, 95, 1.1, 0.5); A.noise({ dur: 0.45, vol: 0.6, type: "lowpass", f0: 1300, f1: 90, a: 0.002, dest: d }); crunch(A, d, r, 8, 0.3, 1500, 0.03, 0.03); bell(A, d, 660, 0.14, 0.6, 0.01); tail(A, 0.25, 0.9, 700); },
  s1_flour: (A, d) => { A.noise({ dur: 0.5, vol: 0.34, type: "highpass", f0: 2200, a: 0.05, dest: d }); thump(A, d, 160, 0.25, 0.12); },
  s1_goo: (A, d) => { wet(A, d, 210, 70, 0.55, 0.28); for (let i = 0; i < 4; i++) wet(A, d, 260 - i * 30, 420 - i * 40, 0.16, 0.09, 0.16 + i * 0.11); },
  s1_step: (A, d, r) => wet(A, d, r(420, 520), r(180, 240), 0.13, 0.1),
  s1_nuee: (A, d) => { thump(A, d, 200, 0.4, 0.12); A.noise({ dur: 1.5, vol: 0.34, type: "bandpass", f0: 700, f1: 2200, q: 0.6, a: 0.25, dest: d }); [1319, 1568, 2093].forEach((f, i) => bell(A, d, f, 0.05, 0.5, 0.2 + i * 0.12)); },
  s1_geyser: (A, d, r) => { snap(A, d, 0.5, 1500, 0.05); A.noise({ dur: 1.1, vol: 0.75, type: "bandpass", f0: 600, f1: 3200, q: 0.5, a: 0.03, dest: d }); A.tone({ f0: 130, f1: 520, dur: 0.4, vol: 0.4, dest: d }); for (let i = 0; i < 9; i++) A.tone({ f0: r(700, 1500), f1: r(1600, 2600), dur: 0.05, vol: 0.05, dest: d, delay: 0.2 + i * 0.07 }); },
  s1_launch: (A, d) => { A.tone({ f0: 240, f1: 1250, dur: 0.42, vol: 0.22, dest: d }); whoosh(A, d, 500, 2600, 0.4, 0.5); },
  s1_pop: (A, d) => { snap(A, d, 0.95, 1100, 0.03); A.noise({ dur: 0.09, vol: 0.7, type: "bandpass", f0: 900, q: 0.8, a: 0.0008, dest: d }); A.tone({ f0: 900, f1: 320, dur: 0.28, vol: 0.14, dest: d, delay: 0.03 }); A.noise({ dur: 0.4, vol: 0.13, type: "bandpass", f0: 2600, f1: 900, q: 3, dest: d, delay: 0.05 }); },
  s1_squeak: (A, d, r) => { const f = r(620, 760); A.tone({ type: "triangle", f0: f, f1: f * 1.9, dur: 0.1, vol: 0.2, dest: d }); A.tone({ type: "triangle", f0: f * 1.8, f1: f * 0.9, dur: 0.14, vol: 0.18, dest: d, delay: 0.12 }); },
  s1_inflate: (A, d) => { A.noise({ dur: 0.55, vol: 0.32, type: "bandpass", f0: 500, f1: 1900, q: 1.1, a: 0.1, dest: d }); A.tone({ f0: 140, f1: 420, dur: 0.5, vol: 0.24, a: 0.05, dest: d }); thump(A, d, 210, 0.3, 0.12, 0.48); },
  s1_share: (A, d) => [988, 1319, 1568].forEach((f, i) => bell(A, d, f, 0.11, 0.4, i * 0.09)),
  s1_lucky: (A, d) => { bell(A, d, 523, 0.18, 0.9); [784, 1047, 1319, 1568, 2093].forEach((f, i) => bell(A, d, f, 0.12, 0.7, 0.06 + i * 0.07)); },
  s1_yum: (A, d) => { bell(A, d, 1175, 0.07, 0.18); bell(A, d, 1568, 0.07, 0.2, 0.06); },
  s1_combo: (A, d, r, o) => bell(A, d, 880 * 2 ** ((o.k || 0) * 10 / 12), 0.06, 0.12),
  s1_zest: (A, d) => { A.noise({ dur: 0.4, vol: 0.18, type: "highpass", f0: 4500, a: 0.01, dest: d }); [1568, 2093, 2637].forEach((f, i) => A.tone({ type: "square", f0: f, f1: f * 1.05, dur: 0.07, vol: 0.05, dest: d, delay: i * 0.055 })); },
  s1_cool: (A, d) => [2637, 2349, 1976, 2637].forEach((f, i) => bell(A, d, f, 0.05, 0.45, i * 0.07)),
  s1_luck: (A, d) => [1047, 1319, 1568, 2093].forEach((f, i) => bell(A, d, f, 0.09, 0.4, i * 0.08)),
  s1_mark: (A, d) => { bell(A, d, 1976, 0.08, 0.2); bell(A, d, 1976, 0.07, 0.2, 0.11); },
  s1_deflect: (A, d, r) => { A.tone({ type: "triangle", f0: r(1300, 1500), f1: 900, dur: 0.12, vol: 0.3, a: 0.001, dest: d }); thump(A, d, 260, 0.45, 0.1); whoosh(A, d, 700, 2200, 0.3, 0.2, 0.03); },
  s1_peck: (A, d, r) => { A.tone({ type: "triangle", f0: r(900, 1100), f1: 500, dur: 0.03, vol: 0.25, dest: d }); snap(A, d, 0.2, 2500, 0.015); },
  // bouchées et gorgées
  s1_crunch: (A, d, r) => crunch(A, d, r, 8, 0.85, 2200, 0.03),
  s1_munch: (A, d, r) => { A.noise({ dur: 0.12, vol: 0.5, type: "lowpass", f0: 900, f1: 300, a: 0.02, dest: d }); crunch(A, d, r, 3, 0.35, 1300, 0.05, 0.05); },
  s1_lick: (A, d, r) => { wet(A, d, r(330, 420), r(560, 700), 0.13, 0.12); bell(A, d, 2349, 0.018, 0.15, 0.06); },
  s1_slurp: (A, d, r) => { A.noise({ dur: 0.42, vol: 0.5, type: "bandpass", f0: r(900, 1200), f1: r(2300, 2900), q: 2.6, a: 0.08, dest: d }); for (let i = 0; i < 4; i++) A.tone({ f0: r(260, 420), f1: r(500, 720), dur: 0.05, vol: 0.12, dest: d, delay: 0.06 + i * 0.085 }); },
  s1_candy: (A, d, r) => { A.noise({ dur: 0.16, vol: 0.12, type: "highpass", f0: 3800, dest: d }); A.tone({ type: "triangle", f0: r(1500, 1900), dur: 0.03, vol: 0.12, dest: d, delay: 0.12 }); A.tone({ type: "triangle", f0: r(1300, 1600), dur: 0.03, vol: 0.09, dest: d, delay: 0.24 }); },
};
/** Joue un son de la saison. Rend true si audio.play n'a plus rien à faire. */
export function sweetSound(A, name, o, r) {
  const w = o.w; let f = null, duck = null;
  if (name === "quack") duck = o.v || "fly";
  else if (name === "gunshot") { if (w === "quack") duck = "launch"; else f = SHOTS[w]; }
  else if (name === "swing") f = SWINGS[w];
  else if (name === "meleeHit") f = HITS[w];
  else f = FX[name];
  if (duck) {
    if (!room("quack", 420)) return true;
    const d = A.out(Math.min(1.25, (o.vol ?? 1) * 1.15), o.pan || 0, o.rel);
    if (duck === "launch") { thump(A, d, 230, 0.4, 0.1); A.noise({ dur: 0.09, vol: 0.28, type: "lowpass", f0: 1100, dest: d }); }
    (QUACKS[duck] || FLY[Math.floor(Math.random() * FLY.length)])(A, d, r); return true;
  }
  if (!f) return false;
  f(A, A.out(o.vol ?? 1, o.pan || 0, o.rel), r, o); return true;
}
/** Boucle de la fontaine à chocolat : filet épais qui glougloute. env : sortie de la boucle ; rend les sources à arrêter. */
export function chocoLoop(A, env) {
  const c = A.ctx, t = c.currentTime, out = [];
  const src = (type, f0, q, vol, lf, depth) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(), l = c.createOscillator(), g = c.createGain(); s.buffer = A.noiseBuf; s.loop = true; f.type = type; f.frequency.value = f0; f.Q.value = q; v.gain.value = vol; l.frequency.value = lf; g.gain.value = depth; l.connect(g).connect(f.frequency); s.connect(f).connect(v).connect(env); s.start(t, Math.random()); l.start(t); out.push(s, l); };
  src("bandpass", 420, 5, 0.9, 7.3, 190); src("bandpass", 900, 7, 0.4, 11.7, 420); src("lowpass", 300, 1, 0.4, 3.1, 80); return out;
}
