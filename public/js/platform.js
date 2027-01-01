// Différences entre la version web (navigateur) et la version PC (.exe Tauri).
const SERVER_URL = "wss://game-server-jxzl.onrender.com";

const tauri = typeof window === "undefined" ? undefined : window.__TAURI__;
export const isDesktop = !!tauri;

/** Adresse du serveur : sur le web on parle au serveur qui a servi la page, sur PC au serveur en ligne. */
export function serverEndpoint() {
  const web = /^https?:$/.test(location.protocol) && !location.hostname.endsWith("tauri.localhost");
  return web ? location.origin.replace(/^http/, "ws") : SERVER_URL;
}

const win = () => tauri?.window?.getCurrentWindow?.();

export async function setFullscreen(on) {
  try {
    if (isDesktop) { await win()?.setFullscreen(on); return; }
    if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    if (!on && document.fullscreenElement) await document.exitFullscreen();
  } catch { /* le navigateur exige un clic pour passer en plein écran */ }
}

// ---------- Moteur graphique ----------
// WebGL est traduit par ANGLE vers l'API du système : sous Windows, Direct3D 11 par défaut. Le lanceur PC peut en
// imposer une autre (DirectX 12, Vulkan, OpenGL) au prochain lancement ; un essai qui n'affiche rien revient à l'auto.
// « auto » = choix de WebView2, toujours DirectX 11 : le libellé le dit tel quel (aucune adaptation au PC).
export const GPU_APIS = [["auto", "DirectX 11 (conseillé)"], ["d3d11on12", "DirectX 12"], ["vulkan", "Vulkan"], ["gl", "OpenGL"], ["webgpu", "WebGPU (expérimental)"]];
/** api : moteur réellement utilisé (lu dans le pilote) ; launcher : { api, fellBack } du lanceur (null = lanceur trop ancien). */
export const gpu = { api: "", launcher: null };
/** Nom lisible du moteur utilisé par un contexte WebGL. */
export function gpuApiOf(gl) {
  let r = ""; try { const d = gl.getExtension("WEBGL_debug_renderer_info"); r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ""; } catch {}
  return /Direct3D11on12/i.test(r) ? "DirectX 12" : /Direct3D ?11/i.test(r) ? "DirectX 11" : /Direct3D ?9/i.test(r) ? "DirectX 9" : /Vulkan/i.test(r) ? "Vulkan"
    : /Metal/i.test(r) ? "Metal" : /OpenGL/i.test(r) ? "OpenGL" : "WebGL 2";
}
const invoke = (cmd, args) => tauri?.core?.invoke?.(cmd, args) ?? Promise.reject(new Error("lanceur absent"));
/** Au démarrage (PC) : moteur choisi dans le lanceur ; un essai raté est signalé (fellBack = moteur abandonné). */
export async function loadGpuChoice() {
  if (!isDesktop) return null;
  try { gpu.launcher = JSON.parse(await invoke("graphics_info")); } catch { gpu.launcher = null; }
  if (gpu.launcher && gpu.launcher.api === "auto") {
    try {
      const choice = localStorage.getItem("proto.webgpu");
      if (choice === "actif") gpu.launcher.api = "webgpu";
      if (choice === "essai") { localStorage.removeItem("proto.webgpu"); gpu.launcher.fellBack = "webgpu"; }
    } catch {}
  }
  return gpu.launcher;
}
/** Le jeu s'affiche : le moteur à l'essai est gardé. */
export const confirmGpu = () => { if (gpu.launcher) invoke("graphics_ok").catch(() => {}); };
// WebGPU n'est pas un pilote ANGLE. Garder le moteur auto du lanceur comme
// secours, y compris avec les exécutables antérieurs à ce mode.
export async function chooseGpu(api) {
  await invoke("set_graphics", { api: api === "webgpu" ? "auto" : api });
  if (api === "webgpu") localStorage.setItem("proto.webgpu", "actif");
  else localStorage.removeItem("proto.webgpu");
}

/** Ferme le jeu. Sur PC : commande native (fermeture immédiate), sinon fermeture de la fenêtre. */
export async function quitApp() {
  if (isDesktop) {
    try { await tauri.core.invoke("quit_app"); return; } catch { /* ancien lanceur : pas encore de commande native */ }
    try { await win()?.destroy(); return; } catch {}
    try { await win()?.close(); return; } catch {}
  }
  window.close(); // sur le web, ne fonctionne que si l'onglet a été ouvert par un script
}
