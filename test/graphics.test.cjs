const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

async function launcher() {
  const src = readFileSync(require.resolve("../public/js/platform.js"), "utf8");
  const mock = `
    const localStorage = { setItem(k, v) { this[k] = v; }, getItem(k) { return this[k]; }, removeItem(k) { delete this[k]; } };
    const window = { __TAURI__: { core: { async invoke(cmd, args) {
      if (cmd === "graphics_info") return JSON.stringify({ api: window.api || "auto" });
      if (cmd === "set_graphics") window.api = args.api;
    } } } };
    export { localStorage, window };
  `;
  return import("data:text/javascript;base64," + Buffer.from(mock + src).toString("base64"));
}

test("WebGPU reste un choix du jeu et ne demande jamais un pilote ANGLE inconnu au lanceur", async () => {
  const p = await launcher();
  await p.chooseGpu("webgpu");
  assert.equal(p.window.api, "auto");
  assert.equal((await p.loadGpuChoice()).api, "webgpu");
  await p.chooseGpu("vulkan");
  assert.equal((await p.loadGpuChoice()).api, "vulkan");
  await p.chooseGpu("auto");
  assert.equal((await p.loadGpuChoice()).api, "auto");
  p.localStorage.setItem("proto.webgpu", "essai");
  const after = await p.loadGpuChoice();
  assert.equal(after.api, "auto");
  assert.equal(after.fellBack, "webgpu");
  assert.equal((await p.loadGpuChoice()).fellBack, undefined);
});

test("Les profils Performance préservent les préférences et plafonnent la 3D seulement", async t => {
  global.window = {};
  t.after(() => { delete global.window; });
  const { valueFor, renderRatio, advanced, postActive, levelFor, aaOf, aaRatios, aaAdvice, AA } = await import("../public/js/settings.js");
  const v = { quality: "high", fxOn: true, gfx: { shadows: "ultra" } };
  assert.equal(valueFor(v, "textures"), 512);
  assert.equal(valueFor(v, "sky"), 256);
  assert.equal(valueFor(v, "fxScale"), .5);
  assert.equal(renderRatio(v, 2560, 1440, 2), 1);
  assert.ok(postActive(v));
  assert.equal(postActive({ ...v, fxAo: "off", fxShadows: "off", fxBloom: "off", fxRefl: "off", fxRays: false, fxFlare: false }), false);
  v.perfMode = true;
  assert.equal(advanced(v), false);
  assert.equal(valueFor(v, "shadows"), 0);
  assert.equal(valueFor(v, "textures"), 256);
  assert.equal(renderRatio(v, 2560, 1440, 1), .6);
  assert.equal(levelFor(v, "effects"), "low");
  assert.equal(aaOf(v).mode, "off");
  assert.equal(aaRatios(v, 2560, 1440, 1).out, .6);
  v.ultraPerf = true;
  assert.equal(levelFor(v, "textures"), "off");
  assert.equal(aaRatios({ ...v, aaPerf: "fsr" }, 1920, 1080, 1).out, 1);
  assert.ok(aaRatios({ ...v, aaPerf: "fsr" }, 1920, 1080, 1).scene * 1920 <= 960);
  assert.equal(levelFor({ ...v, gfx: { effects: "off" } }, "effects"), "off");
  for (const [w, h] of [[2560,1440],[3440,1440],[1080,1920],[1280,720]]) {
    const r = renderRatio(v, w, h, 2);
    assert.ok(r * w <= 960 && r * h <= 540);
  }
  v.perfMode = false;
  // anticrénelage : l'ancien interrupteur garde la même image, chaque méthode a une intensité valable et un conseil
  assert.deepEqual(aaOf(v), { mode: "msaa", level: "x4", samples: 4 });
  assert.equal(aaOf({ ...v, aa: false }).mode, "off");
  assert.equal(aaOf({ ...v, aaMode: "msaa", aaLevel: { msaa: "x9" } }).samples, 4);
  for (const m in AA) assert.ok(!AA[m].lv || AA[m].lv[aaOf({ ...v, aaMode: m }).level]);
  for (const q of ["low", "medium", "high", "ultra"]) assert.ok(AA[aaAdvice({ quality: q })[0]]);
  assert.equal(valueFor(v, "shadows"), 4096);
  assert.ok(postActive(v));
});

test("Les particules restent dans leur scène et survivent au changement de capacité", async () => {
  const { Scene, Texture } = await import("three");
  const { batchFor, syncBatches } = await import("../public/js/spriteBatch.js");
  const game = new Scene(), menu = new Scene(), texture = new Texture();
  const a = batchFor(game, texture), b = batchFor(menu, texture);
  let releases = 0;
  a.geo.addEventListener("dispose", () => releases++);
  for (let i = 0; i < 65; i++) a.add().position.set(i, 0, 4);
  b.add();
  syncBatches(game);
  assert.equal(releases, 1);
  assert.equal(a.geo.instanceCount, 65);
  assert.equal(a.pos.array[64 * 3], 64);
  assert.equal(b.geo.instanceCount, 0);
  const version = a.pos.version;
  syncBatches(menu);
  assert.equal(a.pos.version, version);
  assert.equal(b.geo.instanceCount, 1);
  a.dispose(); b.dispose(); texture.dispose();
});

test("Le chronométrage redevient continu dès que le GPU ralentit", async () => {
  const { gpuPace } = await import("../public/js/gpuPace.js");
  let count = 0;
  const pace = { ...gpuPace, busy: [], free: [], at: new Float64Array(16),
    n: 32, ms: .15, last: .15, calm: 500, ext: {},
    gl: { createQuery: () => ({}), beginQuery: () => count++, endQuery() {} } };
  const frame = t => { pace.begin(t); pace.end(); pace.busy.length = 0; };
  for (let i = 0; i < 8; i++) frame(10 + i * .3);
  assert.equal(count, 2);
  pace.last = 1;
  frame(12.5); frame(12.8);
  assert.equal(count, 4);
  pace.last = .15; pace.iv = 1;
  frame(13);
  assert.equal(count, 5);
});

const direct = async extra => {
  const { gpuPace } = await import("../public/js/gpuPace.js");
  const p = { ...gpuPace, direct: true, busy: [], free: [], at: new Float64Array(16), ext: {},
    gl: { createQuery: () => ({}), beginQuery() {}, endQuery() {}, getQueryParameter: () => false }, ...extra };
  p.tick(100, .25, 0); return p;
};

test("Le rendu direct ne mesure qu'une image sur vingt", async () => {
  let samples = 0; const p = await direct();
  p.gl.beginQuery = () => samples++;
  for (let i = 0; i < 80; i++) { p.begin(performance.now()); p.end(); p.busy.length = 0; }
  assert.equal(samples, 4);
});

test("La file de la carte espace les images, sans jamais s'entretenir elle-même", async () => {
  const p = await direct({ own: .3, ms: .25, avg: .3 });
  p.feedback(130, 125); assert.equal(p.pressure, 0); // délai normal
  p.feedback(150, 130); assert.equal(p.pressure, 0); // un retard isolé ne compte pas
  p.feedback(170, 150); assert.ok(p.pressure > 0);
  for (let t = 200; t < 9000; t += 20) p.feedback(t + 15, t);
  assert.ok(p.pressure <= .3 * 1.35 + 1e-9); // plafond relatif au travail réel
  for (let t = 9000; t < 30000; t += 20) p.feedback(t + 1, t);
  assert.equal(p.pressure, 0); // retour au plein régime
});

test("Des blocages répétés du pilote sont évités, un pic isolé est ignoré", async () => {
  const p = await direct({ cpu: .2, avg: .8 });
  p.stall(1000, 5); p.stall(1100, .2); assert.equal(p.pressure, 0);
  p.stall(1200, 5); p.stall(1300, 5); assert.ok(p.pressure > .7 && p.pressure <= 3);
});

test("Pas de pause de relance à 4 000 images/s", async () => {
  const p = await direct({ cpu: .02 });
  p.kick = false;
  for (let t = 1000; t < 21000; t += 5) { p.avg = .25; p.rhythm(t, 5); }
  assert.equal(p.kick, false);
});

test("Le rythme lent du navigateur est relancé une fois, puis de moins en moins souvent", async () => {
  const p = await direct({ cpu: .02, n: 100, ms: .2, lat: 1 }); let kicks = 0, at = [];
  for (let t = 1000; t < 21000; t += 5) { p.avg = .27; p.rhythm(t, 5); if (p.kick) { p.kick = false; kicks++; at.push(t); } }
  assert.ok(kicks >= 2 && kicks <= 6, String(kicks)); assert.ok(at.at(-1) - at.at(-2) > at[1] - at[0]);
  p.lat = 4; p.slow = 0; p.kickAt = 0; for (let t = 90000; t < 95000; t += 5) p.rhythm(t, 5);
  assert.equal(p.kick, false); // file normale (une dizaine d'images) : rythme rapide, jamais de pause
});

test("Une image attend seulement si la carte est vraiment bloquée ; un plafond coupe le mode direct", async () => {
  const p = await direct(); p.busy.push({}); p.at[p.head] = 200;
  assert.equal(p.ready(300), true); assert.equal(p.ready(360), false);
  p.pressure = 1; p.tick(361, 2, 360); assert.equal(p.sampling, false); assert.equal(p.pressure, 0);
  p.direct = false; p.tick(362, 1, 0); assert.equal(p.sampling, false);
});
