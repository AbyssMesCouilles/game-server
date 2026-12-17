// Cache du jeu (service worker) : images, sons, modèle 3D, polices et cartes servis depuis le disque, sans aller-retour réseau.
// Le code du jeu (app.js, page, style) passe toujours par le serveur d'abord : jamais d'ancienne version après une mise à jour
// (le cache ne sert qu'en secours si le réseau ne répond pas).
const C = "proto-assets-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); await self.clients.claim(); })()));
const ASSET = /\/(img|audio)\/|\.(glb|woff2?|png|jpe?g|webp|ogg|mp3)(\?|$)|fonts\.(googleapis|gstatic)\.com/;
const CODE = /\/(build\/app\.js|css\/style\.css|index\.html)?$|\/data\/maps\/[^/]+\.json$/;
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET" || req.headers.has("range")) return; // lecture audio en morceaux : laissée au navigateur
  const url = new URL(req.url);
  if (url.origin === location.origin && /^\/(stats|config|version|maps|health|dev)\b/.test(url.pathname)) return; // données vivantes : réseau
  if (ASSET.test(req.url)) { // cache d'abord, mis à jour en arrière-plan
    e.respondWith((async () => { const cache = await caches.open(C), hit = await cache.match(req);
      const net = fetch(req).then(r => { if ((r.status === 200 || r.type === "opaque")) cache.put(req, r.clone()).catch(() => {}); return r; }).catch(() => hit || Response.error());
      return hit || net; })());
    return;
  }
  if (url.origin === location.origin && CODE.test(url.pathname)) { // réseau d'abord (304 très rapide), cache en secours
    e.respondWith((async () => { const cache = await caches.open(C);
      try { const r = await fetch(req); if (r.status === 200) cache.put(req, r.clone()).catch(() => {}); return r; } catch { return (await cache.match(req)) || Response.error(); } })());
  }
});
