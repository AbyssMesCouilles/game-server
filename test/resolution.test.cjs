const test = require("node:test"), assert = require("node:assert/strict");
globalThis.window ??= {}; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const set = () => import("../public/js/settings.js"), dyn = () => import("../public/js/dynres.js");

test("Résolution du jeu : la définition exacte, quelle que soit la qualité ou la fenêtre", async () => {
  const { renderRatio, aaRatios, RESOLUTIONS } = await set();
  for (const quality of ["low", "high", "ultra"]) for (const [lines] of RESOLUTIONS) for (const [w, h, dpr] of [[2560, 1440, 1], [1920, 1080, 1], [1707, 960, 1.5]]) {
    const r = renderRatio({ quality, resolution: lines }, w, h, dpr);
    assert.equal(Math.floor(h * r), lines);
    assert.ok(Math.abs(Math.floor(w * r) / lines - w / h) < 0.01);
  }
  assert.equal(renderRatio({ quality: "high", resolution: null }, 2560, 1440, 1), 1);
  const f = aaRatios({ quality: "high", aaMode: "fsr", resolution: 1080 }, 2560, 1440, 1);
  assert.equal(Math.round(f.out * 1440), 1080); assert.ok(f.scene < 1);
});

test("Résolution du jeu : les modes performance ne deviennent jamais plus lourds", async () => {
  const { renderRatio, RESOLUTIONS } = await set();
  for (const ultraPerf of [false, true]) for (const [resolution] of RESOLUTIONS) {
    const v = { quality: "high", perfMode: true, ultraPerf };
    assert.ok(renderRatio({ ...v, resolution }, 2560, 1440, 1) <= renderRatio(v, 2560, 1440, 1) + 1e-9);
  }
  assert.equal(Math.floor(1440 * renderRatio({ quality: "high", perfMode: true, resolution: 720 }, 2560, 1440, 1)), 720);
});

/** Joue des images dont la durée dépend de la définition ; renvoie l'instant de la première baisse et la définition finale. */
const play = (DynRes, level, frame, ms, cap = 0) => {
  const d = new DynRes(); let t = 0, first = null, changes = 0;
  while (t < ms) { const f = frame(d.scale); t += f; if (d.step(f, cap, level)) { changes++; first ??= t; } }
  return { first, changes, scale: d.scale };
};

test("Résolution dynamique : plus agressive = plus tôt, et à un nombre de FPS plus haut", async () => {
  const { DynRes, DYN } = await dyn(), levels = Object.keys(DYN), gpu = base => s => base * s * s;
  const firsts = levels.map(l => play(DynRes, l, gpu(30), 4000).first);
  for (let i = 1; i < firsts.length; i++) assert.ok(firsts[i] < firsts[i - 1], firsts.join());
  assert.equal(play(DynRes, "medium", gpu(14), 20000).scale, 1); // 71 images/s : moyenne ne touche à rien
  assert.ok(play(DynRes, "high", gpu(14), 3000).scale < 1);
  assert.equal(play(DynRes, "high", gpu(10), 20000).scale, 1); // 100 images/s
  assert.ok(play(DynRes, "ultra", gpu(10), 3000).scale < 1);
});

test("Résolution dynamique : rend la netteté si baisser ne sert à rien, et respecte le plafond", async () => {
  const { DynRes } = await dyn();
  const cpu = play(DynRes, "ultra", () => 16.7, 15000); // écran à 60 Hz ou processeur trop lent
  assert.equal(cpu.scale, 1); assert.ok(cpu.changes <= 2);
  assert.equal(play(DynRes, "ultra", () => 33.3, 20000, 30).changes, 0);
  const d = new DynRes(); for (let i = 0; i < 200; i++) d.step(25 * d.scale ** 2, 0, "medium"); assert.ok(d.scale < 1);
  for (let i = 0; i < 6000; i++) d.step(8, 0, "medium"); assert.equal(d.scale, 1); // la charge passée, tout remonte
});
