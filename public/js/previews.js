import { cacheGet, cachePut, cacheDel } from "./diskcache.js";

// Même image que celle du moteur, calculée une fois avant publication.
// Un correctif de gameplay ne change pas la clé d'une image inchangée.
const files = typeof __PREVIEWS__ === "undefined" ? {} : __PREVIEWS__;
const pending = new Map();
export function previewSource(id, ext) {
  const path = "/img/preview/" + id + "." + ext;
  return Object.hasOwn(files,path) ? path.slice(1) + "?asset=" + files[path] : "";
}
export function preview(id, ext) {
  const path = "/img/preview/" + id + "." + ext;
  const src = previewSource(id,ext);
  if (!src) return null;
  if (pending.has(path)) return pending.get(path);
  const key = "preview:" + files[path];
  const job = (async () => {
    let blob = await cacheGet("img", key).catch(() => null);
    const cached = blob instanceof Blob;
    if (!cached) {
      const res = await fetch(src);
      if (!res.ok) throw Error(path);
      blob = await res.blob();
    }
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.src = url;
    try { await image.decode(); }
    catch (e) {
      URL.revokeObjectURL(url);
      if (cached) cacheDel("img", key).catch(() => {});
      throw e;
    }
    if (!cached) cachePut("img", key, blob).catch(() => {});
    return url;
  })().catch(() => null);
  pending.set(path, job);
  return job;
}
