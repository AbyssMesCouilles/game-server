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
