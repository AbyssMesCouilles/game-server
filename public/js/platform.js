// Différences entre la version web (navigateur) et la version PC (.exe Tauri).
export const SERVER_URL = "wss://game-server-jxzl.onrender.com";

const tauri = window.__TAURI__;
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

export async function isFullscreen() {
  try { return isDesktop ? await win()?.isFullscreen() : !!document.fullscreenElement; } catch { return false; }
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
