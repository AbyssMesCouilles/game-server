// Sons de combat rendus d'avance : chaque arme sait où lire son tir, aucun tirage ne se répète de près, le rechargement garde ses heures.
const test = require("node:test");
const assert = require("node:assert/strict");
global.location = new URL("http://localhost");
global.window = { addEventListener() {} };
global.document = { hidden: false, addEventListener() {} };
global.localStorage = { getItem() {}, setItem() {} };
const { weapons } = require("../shared/weapons.json");

test("Chaque recette préparée a sa propre table, et chaque arme à feu a la sienne", async () => {
  const { RECETTES, cleDe } = await import("../public/js/sonsRendus.js");
  const cles = RECETTES.map(([nom, o]) => cleDe(nom, o)), tables = new Set(cles);
  assert(!cles.includes(null)); assert.equal(tables.size, cles.length);
  // sons qui dépendent de la force du tir, ou limités en nombre : en direct
  const direct = new Set(["charge", "s1_arcenciel", "quack", "flame", "s1_chocolat", "bow", "zombifier", "throw"]);
  for (const w of Object.values(weapons)) if (!direct.has(w.snd) && ["hitscan", "projectile", "pulse", "ricochet"].includes(w.arch)) for (const far of [false, true]) for (const s of [false, true])
    assert(tables.has(cleDe("gunshot", { w: w.snd, far, s, k: 0 })), `${w.id} : tir sans table`);
  for (const w of direct) assert.equal(cleDe("gunshot", { w }), null, w);
  assert.equal(cleDe("gunshot", { w: "sniper_heavy", s: true, far: true }), "muet:sniper:loin");
  assert.equal(cleDe("gunshot", { w: "s1_perles", s: true }), "s1_perles"); // une arme sucrée ignore le silencieux
  assert.equal(cleDe("impact", { mat: "cloth" }), null); assert.equal(cleDe("impact", { mat: "glass" }), "impact");
  assert.equal(cleDe("step", { mat: "wood", run: true }), "pas:wood:course"); assert.equal(cleDe("step", { mat: "wood", crouch: true }), null);
  assert.equal(cleDe("explosion", {}), null);
});

test("Une rafale ne rejoue jamais un des trois derniers tirages et les utilise tous", async () => {
  const { SonsRendus } = await import("../public/js/sonsRendus.js");
  const r = new SonsRendus({}), L = [0, 1, 2, 3, 4, 5, 6, 7], suite = Array.from({ length: 4000 }, () => r.tire(L)), nb = Array(8).fill(0);
  suite.forEach((v, i) => { nb[v]++; for (let k = 1; k <= 3 && i - k >= 0; k++) assert.notEqual(v, suite[i - k]); });
  assert.deepEqual([...L].sort(), [0, 1, 2, 3, 4, 5, 6, 7]); for (const n of nb) assert(n > 350 && n < 650, String(nb));
});

test("Le rechargement se monte geste par geste, dans l'ordre et à l'heure prévue", async () => {
  const { audio } = await import("../public/js/audio.js");
  const E = Object.create(audio), pose = [], file = [];
  Object.assign(E, { rendus: null, quiet: false, ctx: { state: "running", currentTime: 10 }, out: () => ({}), later: fn => file.push(fn) });
  E.tone = o => pose.push(["t", o.at ?? o.delay]); E.noise = o => pose.push(["n", o.at ?? o.delay]);
  E.play("reload", { mode: "mag", dur: 2 });
  assert.equal(pose.length, 2, "un seul geste pendant l'appel");
  while (file.length) { E.ctx.currentTime += 0.004; file.shift()(); }
  assert.deepEqual([...new Set(pose.map(p => +(p[1] - 10).toFixed(4)))], [0.2, 0.4, 1.2, 1.24, 1.68, 1.8]);
  // machine figée : les gestes en retard partent tous ensemble, sans attendre une image de plus
  pose.length = 0; E.play("reload", { mode: "mag", dur: 2 }); E.ctx.currentTime += 1.19; file.shift()(); assert.equal(new Set(pose.map(p => p[1])).size, 4);
  // cartouches posées une par une par le joueur : rien à programmer
  pose.length = file.length = 0; E.play("reload", { mode: "shell", dur: 2 }); assert.equal(pose.length + file.length, 0);
});

test("Chaque contexte hors ligne va jusqu'au bout, même recommencé pour une recette longue", async () => {
  // un contexte préparé puis laissé sans rendu n'est jamais rendu à la mémoire : 30 Mo de plus à chaque partie
  const { SonsRendus } = await import("../public/js/sonsRendus.js"); let faits = 0, rendus = 0; const noeud = () => ({ connect() {} });
  global.OfflineAudioContext = class { constructor(v, n) { this.n = n; this.destination = {}; faits++; } createChannelMerger() { return noeud(); } createGain() { return noeud(); }
    async startRendering() { rendus++; const d = new Float32Array(this.n).fill(0.1); return { getChannelData: () => d }; } };
  for (const fins of [[0.2], [3], [0.2, 0.2, 1.6]]) { // courte, longue dès le premier tirage, longue au troisième
    let i = 0; const moteur = { ctx: { sampleRate: 1000, createBuffer: (_v, n) => ({ length: n, copyToChannel() {} }) }, play() { this.keep(null, fins[Math.min(i++, fins.length - 1)]); } };
    const t = await new SonsRendus(moteur).rends("gunshot", { w: "ar" }); assert.equal(t.corps.length, 8);
  }
  assert.equal(faits, 5); assert.equal(rendus, faits);
});

test("Chaque effet d'élimination de la troisième vague a son propre son, monté dans l'ordre et borné ; les autres gardent le leur", async () => {
  const { audio, SONS_KFX } = await import("../public/js/audio.js"), { EFFETS } = await import("../public/js/vague3/effets.js");
  assert.deepEqual(Object.keys(SONS_KFX).sort(), Object.keys(EFFETS).sort());
  const E = Object.create(audio), poses = [], file = [], joues = [];
  Object.assign(E, { rendus: null, quiet: false, ctx: { state: "running", currentTime: 10 }, out: () => ({}), later: fn => file.push(fn) });
  // chaque brique note son heure de départ, sa fin et son niveau ; une courbe doit être finie et se terminer à zéro
  const brique = o => { const t = o.at ?? E.ctx.currentTime + (o.delay || 0); poses.push(t); assert(t >= E.ctx.currentTime && t + o.dur < 12.7, `départ ${t}, durée ${o.dur}`); assert(o.vol === undefined || o.vol > 0 && o.vol <= 0.6);
    for (const c of [o.curve, o.fcurve]) if (c) assert(c.every(Number.isFinite)); if (o.curve) assert(Math.abs(o.curve.at(-1)) < 1e-6 && Math.max(...o.curve) < 0.6); };
  E.tone = E.noise = E.shapedTone = E.shapedNoise = brique;
  for (const id in SONS_KFX) { poses.length = 0; E.ctx.currentTime = 10; E.killfx(id, { vol: 1 }); assert(poses.length >= 1 && poses.length <= 6, id + " : trop de sons pendant l'appel");
    while (file.length) { E.ctx.currentTime += 0.004; file.shift()(); } assert(poses.length >= 5, id); for (let i = 1; i < poses.length; i++) assert(poses[i] >= poses[i - 1] - 1e-6, id + " : gestes dans le désordre"); }
  const F = Object.create(audio); F.play = (nom, o) => joues.push([nom, o.fx, o.vol]); for (const id of ["foudre", "pieces", "etoiles"]) F.killfx(id, { vol: 0.8 });
  assert.deepEqual(joues, [["thunder", "foudre", 0.8], ["coins", "pieces", 0.8], ["kfx", "etoiles", 0.8]]);
});

test("Étoile de plus : la montée finit pile sur la note de l'allumage, quel que soit le tirage ; Largage : le colis posé n'a pas de grave", async () => {
  const { SONS_KFX } = await import("../public/js/audio.js"), sons = [], note = o => sons.push(o), A = { ctx: { currentTime: 0 }, tone: note, noise: note, shapedTone: note, shapedNoise: note };
  for (const tirage of [0, 0.5, 1]) {
    sons.length = 0; for (const [t, geste] of SONS_KFX.s1_etoiledeplus(A, null, (a, b) => a + (b - a) * tirage)) geste(t);
    const fin = sons.find(o => o.fcurve).fcurve.at(-1), ecart = Math.min(...sons.filter(o => o.at === 0.85).map(o => Math.abs(1200 * Math.log2(fin / o.f0)))); assert(ecart < 1, `${ecart} centièmes d'écart`);
  }
  sons.length = 0; for (const [t, geste] of SONS_KFX.s1_largage(A, null, (a, b) => (a + b) / 2)) if (t >= 2) geste(t);
  assert.equal(sons.length, 4); for (const o of sons) assert(Math.min(o.f0, o.f1 || o.f0) > 200 && o.type !== "lowpass", "un colis, pas un joueur qui atterrit");
});
