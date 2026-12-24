// Le contexte WebGL reste disponible pour les vignettes, les cinématiques et le
// secours immédiat. Le canevas WebGPU n'intercepte jamais les entrées.
import { gpu } from "./platform.js";
import { gpuPace } from "./gpuPace.js";
import { darkBounds } from "./power.js";

let engine, base, report, blocked, trial, notice, smooth = false, turning = false;
let seen = new WeakSet();

export function hideWebGPU() {
  if (!engine || engine.canvas.hidden) return;
  engine.canvas.hidden = true;
  if (engine.lastSun) engine.lastSun.shadow.staticDirty = true;
  engine.gl.shadowMap.needsUpdate = true;
  gpu.api = base;
}

function stop(error) {
  if (blocked) return;
  blocked = true;
  hideWebGPU();
  const old = engine;
  engine = null;
  if (gpu.launcher?.api === "webgpu") {
    gpu.launcher.api = "auto";
    try { localStorage.removeItem("proto.webgpu"); } catch {}
  }
  console.warn("WebGPU indisponible", error?.stack || error?.message || error);
  if (old) { old.canvas.remove(); setTimeout(() => old.dispose(), 0); }
  report("WebGPU indisponible. Retour automatique à " + base + ".");
}

export async function startWebGPU(renderer, message) {
  if (gpu.api !== "WebGPU") base = gpu.api;
  report = message;
  try {
    if (!navigator.gpu) throw Error("WebGPU absent");
    const url = __WEBGPU_URL__;
    const mod = await import(url);
    if (gpu.launcher?.api !== "webgpu") return;
    localStorage.setItem("proto.webgpu", "essai");
    trial = true;
    const next = await mod.createEngine(renderer, darkBounds, stop, smooth);
    next.smooth = smooth;
    if (blocked) { next.dispose(); return; }
    next.gl = renderer;
    next.canvas.hidden = true;
    renderer.domElement.after(next.canvas);
    engine = next;
  } catch (e) { stop(e); }
}

/** Anticrénelage du moteur WebGPU (×4 ou rien) : fixé à sa création, donc un nouveau moteur prend le relais en direct. */
export function setWebGPUSmooth(on, renderer) {
  smooth = on;
  if (!engine || blocked || turning || engine.smooth === on) return;
  turning = true; hideWebGPU();
  const old = engine; engine = null; seen = new WeakSet();
  startWebGPU(renderer, report).finally(() => { old.canvas.remove(); old.dispose(); turning = false; if (engine && engine.smooth !== smooth) setWebGPUSmooth(smooth, renderer); });
}

export function drawWebGPU(renderer, scene, camera, fx) {
  if (!engine) return false;
  try {
    const c = fx.cfg;
    const incompatible = c && c.ssr !== "off" && scene.userData.fx?.wet;
    const reason = incompatible ? "reflets sur sol mouillé" : engine.unsupported(scene);
    if (reason) {
      hideWebGPU();
      if (trial && gpu.launcher.api === "webgpu") {
        localStorage.setItem("proto.webgpu", "actif");
        trial = false;
      }
      if (notice !== reason) {
        notice = reason;
        report("WebGL pour cette scène (" + reason + ").");
      }
      return false;
    }
    if (!seen.has(scene)) hideWebGPU();
    engine.lastSun = scene.userData.fx?.sun;
    engine.draw(renderer, scene, camera, fx);
    gpuPace.follow(engine.ready());
    if (!seen.has(scene)) {
      // Garder le rendu classique jusqu'à la première soumission terminée.
      const current = engine;
      if (current.waiting !== scene) {
        current.waiting = scene;
        current.ready().then(() => {
          if (engine !== current) return;
          seen.add(scene);
          if (current.waiting === scene) current.waiting = null;
          if (trial && gpu.launcher.api === "webgpu") {
            localStorage.setItem("proto.webgpu", "actif");
            trial = false;
          }
        }).catch(stop);
      }
      return false;
    }
    engine.canvas.hidden = false;
    gpu.api = "WebGPU";
    return true;
  } catch (e) { stop(e); return false; }
}
