// Profil joueur : bannière, tag (à côté du pseudo), description, photo, musique en cours (Spotify).
import { esc } from "./html.js";
import BASE from "../../shared/profile.json";
import V3 from "./vague3/profil.json";
// Vague 3 : les bannières et les tags du lot « profil » vivent dans vague3/profil.json (mêmes lignes que shared/profile.json).
export const PROFILE = { ...BASE, banners: [...BASE.banners, ...V3.banners], tags: [...BASE.tags, ...V3.tags] };
export const BANNERS = PROFILE.banners, TAGS = PROFILE.tags;
export const PRAR_COL = { easy: "#4fd18b", medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
export const PRAR_NAME = { easy: "Commun", medium: "Rare", hard: "Épique", epic: "Légendaire", super: "Super légendaire" };
export { esc };
/** Style CSS d'une bannière (dégradé ou image). */
export function bannerStyle(id) {
  const b = BANNERS.find(x => x.id === id) || BANNERS[0];
  if (b.img) return `background:url('${b.img}') ${b.pos || "center"} / cover no-repeat`;
  return b.anim ? `background:${b.css};background-size:${b.anim === "waves" ? "100% 100%" : "300% 300%"};animation:ban-${b.anim} ${b.anim === "shine" ? 5 : b.anim === "waves" ? 6 : 14}s linear infinite` : `background:${b.css}`;
}
/** Petite étiquette du tag (fond coloré + icône). */
export function tagHtml(id, small = false) {
  const t = TAGS.find(x => x.id === id); if (!t) return "";
  return `<span class="ptag ${small ? "small" : ""} ${t.rar === "super" ? "super" : ""}" style="background:${t.bg};color:${t.fg || "#fff"}"><i>${t.icon}</i>${esc(t.name)}</span>`;
}
/** Photo de profil (ou initiale sur fond coloré). */
export function pfpHtml(p, size = 44) {
  const col = `hsl(${[...String(p?.name || "?")].reduce((a, c) => a + c.charCodeAt(0), 0) % 360} 55% 45%)`;
  return p?.pfp ? `<img class="pfp" src="${p.pfp}" style="width:${size}px;height:${size}px" alt="">`
    : `<span class="pfp" style="width:${size}px;height:${size}px;background:${col};font-size:${Math.round(size * 0.45)}px">${esc((p?.name || "?")[0].toUpperCase())}</span>`;
}
/** Image choisie par le joueur → carré 128×128 JPEG (léger, accepté par le serveur). */
export function shrinkImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), s = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128); URL.revokeObjectURL(url);
      let q = 0.85, out = c.toDataURL("image/jpeg", q); while (out.length > 45000 && q > 0.3) { q -= 0.15; out = c.toDataURL("image/jpeg", q); } res(out); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Image illisible")); };
    img.src = url;
  });
}

// ---------- Spotify (optionnel) : connexion PKCE dans le navigateur, puis « en écoute » envoyé au serveur ----------
const SP_KEY = "proto.spotify";
let spClient = "", spTimer = null, spState = "off", spErr = "";
/** État lisible de la connexion Spotify (affiché dans le profil). */
export const spotifyStatus = () => ({ state: spState, err: spErr });
export async function initSpotify(onNowPlaying) {
  try { spClient = (await (await fetch("/config")).json()).spotify || ""; } catch { spClient = ""; }
  if (!spClient) return false;
  const q = new URLSearchParams(location.search), code = q.get("code");
  if (code && sessionStorage.getItem("sp_verifier")) { // retour de la page de connexion Spotify
    try {
      const r = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: spClient, grant_type: "authorization_code", code, redirect_uri: location.origin + "/", code_verifier: sessionStorage.getItem("sp_verifier") }) });
      const t = await r.json(); if (!t.access_token) { spState = "error"; spErr = t.error_description || t.error || "connexion refusée"; } if (t.access_token) localStorage.setItem(SP_KEY, JSON.stringify({ at: t.access_token, rt: t.refresh_token, exp: Date.now() + t.expires_in * 1000 }));
    } catch {}
    sessionStorage.removeItem("sp_verifier"); q.delete("code"); q.delete("state"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
  }
  if (spotifyLinked()) poll(onNowPlaying);
  return true;
}
export const spotifyAvailable = () => !!spClient;
export const spotifyLinked = () => { try { return !!JSON.parse(localStorage.getItem(SP_KEY) || "null"); } catch { return false; } };
export async function linkSpotify() {
  const rnd = crypto.getRandomValues(new Uint8Array(48)), verifier = btoa(String.fromCharCode(...rnd)).replace(/[^A-Za-z0-9]/g, "").slice(0, 64);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const challenge = btoa(String.fromCharCode(...hash)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  sessionStorage.setItem("sp_verifier", verifier);
  location.href = "https://accounts.spotify.com/authorize?" + new URLSearchParams({ client_id: spClient, response_type: "code", redirect_uri: location.origin + "/", code_challenge_method: "S256", code_challenge: challenge, scope: "user-read-currently-playing" });
}
export function unlinkSpotify(onNowPlaying) { localStorage.removeItem(SP_KEY); spState = "off"; spLast = ""; clearInterval(spTimer); clearTimeout(spEndTimer); onNowPlaying(null); }
async function token() {
  let t; try { t = JSON.parse(localStorage.getItem(SP_KEY) || "null"); } catch {} if (!t) return null;
  if (Date.now() < t.exp - 60000) return t.at;
  try {
    const r = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: spClient, grant_type: "refresh_token", refresh_token: t.rt }) });
    const n = await r.json(); if (!n.access_token) { localStorage.removeItem(SP_KEY); return null; }
    t = { at: n.access_token, rt: n.refresh_token || t.rt, exp: Date.now() + n.expires_in * 1000 }; localStorage.setItem(SP_KEY, JSON.stringify(t)); return t.at;
  } catch { return null; }
}
// Toutes les 1,8 s (9 s si l'onglet est caché), + une vérification juste à la fin du morceau ; 429 = on ralentit.
let spEndTimer = null, spLast = "", spBackoff = 0;
function poll(cb) {
  // renvoyé si le morceau change, pause/lecture, saut dans le morceau (écart > 2 s avec la position prévue), ou toutes les 30 s
  let lastSent = null;
  const send = np => {
    const k = np ? np.title + "|" + np.artist + "|" + (np.art || "").length + "|" + (np.ctx?.name || "") + "|" + np.playing : "", now = Date.now();
    const expected = lastSent?.np ? lastSent.np.pos + (lastSent.np.playing ? now - lastSent.t : 0) : 0;
    const jumped = np && lastSent?.np && Math.abs(np.pos - expected) > 2000;
    if (k !== spLast || jumped || (np && now - (lastSent?.t || 0) > 30000)) { spLast = k; lastSent = { np, t: now }; cb(np); }
  };
  const tick = async () => {
    if (Date.now() < spBackoff) return;
    const at = await token(); if (!at) { spState = "error"; spErr = "session expirée, reconnecte Spotify"; return send(null); }
    try { const r = await fetch("https://api.spotify.com/v1/me/player/currently-playing", { headers: { Authorization: "Bearer " + at } });
      if (r.status === 429) { spBackoff = Date.now() + (Number(r.headers.get("Retry-After")) || 5) * 1000; return; }
      if (r.status === 204) { spState = "idle"; spErr = ""; return send(null); }
      if (r.status === 401 || r.status === 403) { spState = "error"; spErr = r.status === 403 ? "compte non autorisé : ajoute ton email Spotify dans User Management de l'app" : "session expirée, reconnecte Spotify"; return send(null); }
      if (r.status !== 200) { spState = "error"; spErr = "Spotify ne répond pas (" + r.status + ")"; return send(null); } const d = await r.json(), it = d?.item;
      spState = it ? "ok" : "idle"; spErr = "";
      clearTimeout(spEndTimer); if (d.is_playing && it?.duration_ms && d.progress_ms != null) spEndTimer = setTimeout(tick, Math.max(500, it.duration_ms - d.progress_ms + 400)); // morceau suivant : vu tout de suite
      if (!it) return send(null);
      const np = { playing: !!d.is_playing, pos: d.progress_ms || 0, dur: it.duration_ms || 0, title: it.name, artist: (it.artists || []).map(a => a.name).join(", "), album: it.album?.name || "", art: it.album?.images?.[it.album.images.length - 1]?.url || "", url: it.external_urls?.spotify || "", local: !!it.is_local };
      if (!np.art) np.art = localCover(np) || await findCover(np, at) || await playlistCover(d.context, at); // fichier local : la pochette perso, sinon le même titre sur Spotify, sinon la cover de la playlist jouée // fichier local : pochette mise par le joueur, sinon celle du même titre sur Spotify
      np.ctx = await contextInfo(d.context, it, at); // d'où joue la musique : playlist, album, artiste
      send(np);
    } catch {}
  };
  clearInterval(spTimer); clearTimeout(spEndTimer); tick();
  let n = 0; spTimer = setInterval(() => { n++; if (!document.hidden || n % 5 === 0) tick(); }, 1800);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
}


// ---------- Pochettes des fichiers locaux (Spotify ne les envoie pas) ----------
const COV_KEY = "proto.localCovers", coverSearch = new Map();
const covKey = np => (np.title + "|" + np.artist).toLowerCase();
function localCover(np) { try { return JSON.parse(localStorage.getItem(COV_KEY) || "{}")[covKey(np)] || ""; } catch { return ""; } }
/** Pochette choisie par le joueur pour un morceau local (petite image gardée dans le navigateur). */
export async function setLocalCover(np, file) {
  const url = URL.createObjectURL(file), img = new Image(); await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; });
  const c = document.createElement("canvas"); c.width = c.height = 96; const s = Math.min(img.width, img.height);
  c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96); URL.revokeObjectURL(url);
  const d = c.toDataURL("image/jpeg", 0.8); let m = {}; try { m = JSON.parse(localStorage.getItem(COV_KEY) || "{}"); } catch {}
  m[covKey(np)] = d; const keys = Object.keys(m); while (keys.length > 60) delete m[keys.shift()]; // 60 pochettes au plus
  try { localStorage.setItem(COV_KEY, JSON.stringify(m)); } catch {} spLast = ""; return d;
}
/** Même titre trouvé dans le catalogue Spotify → sa pochette. */
async function findCover(np, at) {
  const k = covKey(np), c = coverSearch.get(k); if (c && (c.art || Date.now() - c.at < 600000)) return c.art;
  // les fichiers locaux ont souvent des titres « Artiste - Titre.mp3 », des [crochets] ou pas d'artiste : plusieurs essais
  const clean = t => String(t || "").replace(/\.(mp3|m4a|flac|wav|ogg)$/i, "").replace(/[\[(].*?[\])]/g, " ").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
  let title = clean(np.title), artist = clean((np.artist || "").split(",")[0]);
  const dash = title.match(/^(.+?)\s+[-–—]\s+(.+)$/); if (dash && !artist) { artist = dash[1]; title = dash[2]; }
  if (!artist) { coverSearch.set(k, { art: "", at: Date.now() }); return ""; } // sans artiste : on ne devine pas (risque de mauvaise cover)
  // on ne garde un résultat que si l'ARTISTE correspond (et le titre ou l'album), pour ne pas prendre la cover d'un autre
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const A = norm(artist), T = norm(title), AL = norm(clean(np.album));
  const sameArtist = list => (list || []).some(x => { const n = norm(x.name); return n && (n === A || n.includes(A) || A.includes(n)); });
  const close = (a, b) => a && b && (a === b || a.includes(b) || b.includes(a));
  let art = "";
  const pick = imgs => (imgs?.[1] || imgs?.[0])?.url || "";
  const tries = [["track", `track:"${title}" artist:"${artist}"`], ["track", `${title} ${artist}`], AL && ["album", `album:"${clean(np.album)}" artist:"${artist}"`]].filter(Boolean);
  for (const [type, q] of tries) {
    try { const r = await fetch("https://api.spotify.com/v1/search?" + new URLSearchParams({ q, type, limit: "10" }), { headers: { Authorization: "Bearer " + at } });
      if (!r.ok) continue; const j = await r.json();
      if (type === "track") { const t = (j.tracks?.items || []).find(x => sameArtist(x.artists) && (close(norm(x.name), T) || close(norm(x.album?.name), AL))); art = pick(t?.album?.images); }
      else { const al = (j.albums?.items || []).find(x => sameArtist(x.artists) && close(norm(x.name), AL)); art = pick(al?.images); }
      if (art) break;
    } catch {}
  }
  coverSearch.set(k, { art, at: Date.now() }); return art;
}


/** Infos de la playlist (nom, lien, cover), gardées en mémoire. */
const plCache = new Map();
async function playlistInfo(ctx, at) {
  if (ctx?.type !== "playlist" || !ctx.uri) return null;
  const id = ctx.uri.split(":").pop(); if (plCache.has(id)) return plCache.get(id);
  let info = null;
  try { const r = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(id)}?` + new URLSearchParams({ fields: "name,external_urls,images" }), { headers: { Authorization: "Bearer " + at } });
    if (r.ok) { const j = await r.json(), imgs = (j.images || []).slice().sort((a, b) => (a.width || 999) - (b.width || 999));
      info = { name: j.name || "", url: j.external_urls?.spotify || "", art: (imgs.find(i => (i.width || 300) >= 60) || imgs[0])?.url || "" }; } } catch {}
  plCache.set(id, info); return info;
}
async function playlistCover(ctx, at) { return (await playlistInfo(ctx, at))?.art || ""; }
async function contextInfo(ctx, it, at) {
  if (!ctx) return null;
  if (ctx.type === "playlist") { const p = await playlistInfo(ctx, at); return p?.name ? { type: "playlist", name: p.name, url: p.url } : null; }
  if (ctx.type === "album") return it.album?.name ? { type: "album", name: it.album.name, url: ctx.external_urls?.spotify || "" } : null;
  if (ctx.type === "artist") { const a = (it.artists || []).find(x => ctx.uri?.endsWith(x.id)) || it.artists?.[0]; return a ? { type: "artist", name: a.name, url: ctx.external_urls?.spotify || "" } : null; }
  if (ctx.type === "collection") return { type: "collection", name: "Titres likés", url: "" };
  return null;
}
