// Cache disque du jeu (IndexedDB du navigateur / de l'appli PC) : ce qui coûte à préparer est gardé d'une session à l'autre,
// même après avoir éteint le PC. Complète le cache de shaders du navigateur.
// - textures procédurales (sols, murs, caisses…) : redessinées une seule fois, puis relues
// - décor construit de chaque carte (géométries fusionnées) : plus besoin de le reconstruire
const DB = "proto-cache", VER = 2;
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise(res => {
    try {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; for (const s of ["tex", "world", "img"]) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
      r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
    } catch { res(null); }
  });
  return dbp;
}
const tx = async (store, mode, fn) => { const d = await db(); if (!d) return null; return new Promise(res => { try { const t = d.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => res(r?.result ?? null); t.onerror = t.onabort = () => res(null); } catch { res(null); } }); };
export const cacheGet = (store, key) => tx(store, "readonly", s => s.get(key));
export const cachePut = (store, key, val) => tx(store, "readwrite", s => s.put(val, key));
export const cacheDel = (store, key) => tx(store, "readwrite", s => s.delete(key));
/** Toutes les entrées d'un magasin (clé → valeur). */
export async function cacheAll(store) {
  const d = await db(); if (!d) return new Map();
  return new Promise(res => { const out = new Map(); try { const t = d.transaction(store, "readonly"), c = t.objectStore(store).openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { out.set(cur.key, cur.value); cur.continue(); } }; t.oncomplete = () => res(out); t.onerror = () => res(out); } catch { res(out); } });
}
/** Petit hachage rapide (FNV-1a) d'un texte : sert de version des données d'une carte. */
export function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
/** Seulement les clés (sans charger les données). */
export const cacheKeys = store => tx(store, "readonly", s => s.getAllKeys()).then(k => k || []);
