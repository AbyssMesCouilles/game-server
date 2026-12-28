// Le lanceur et la page utilisent le même cache par origine. Seules les
// ressources publiques répertoriées par le build sont servies sans réseau.
importScripts("build/assets.js");
const C = "proto-assets-v1", pending = new Map();
const code = /^\/(?:build\/app\.js|css\/(?:style|minuit)\.css|index\.html)?$/;
const keyOf = path => location.origin + path + "?asset=" + self.ASSETS[path];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  await self.clients.claim();
  const cache = await caches.open(C);
  for (const req of await cache.keys()) {
    const u = new URL(req.url);
    if (u.origin === location.origin && u.searchParams.has("asset") && req.url !== keyOf(u.pathname)) await cache.delete(req);
  }
})()));

async function asset(path) {
  const key = keyOf(path);
  const cache = await caches.open(C).catch(() => null);
  const hit = await cache?.match(key).catch(() => null);
  if (hit) return hit;
  if (!pending.has(key)) {
    pending.set(key, (async () => {
      const response = await fetch(path, { cache: "no-cache" });
      if (response.status === 200 && cache) await cache.put(key, response.clone()).catch(() => {});
      return response;
    })().finally(() => pending.delete(key)));
  }
  return (await pending.get(key)).clone();
}

// Les pistes du jeu sont courtes. Réutiliser la piste entière pour les
// lectures partielles du lecteur audio, y compris après une mise à jour.
async function media(path, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m || (!m[1] && !m[2])) return fetch(path, { headers: { Range: range } });
  const r = await asset(path);
  if (r.status !== 200) return r;
  const blob = await r.blob(), size = blob.size;
  const start = m[1] ? +m[1] : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, +m[2]) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end + 1 - start),
    "Content-Type": blob.type, "Accept-Ranges": "bytes",
  } });
}

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url), path = url.pathname;
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (self.ASSETS[path]) {
    const range = req.headers.get("Range");
    e.respondWith(range ? media(path, range) : asset(path));
  } else if (code.test(path)) {
    // Le code et la page continuent à vérifier la version en ligne.
    const net = fetch(req);
    e.waitUntil(net.then(async r => { if (r.status === 200) { const copy = r.clone(); await (await caches.open(C)).put(req, copy); } }).catch(() => {}));
    e.respondWith(net.catch(async () => (await caches.match(req)) || Response.error()));
  }
});
