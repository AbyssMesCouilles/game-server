// Copie signée du compte pendant une partie : la photo de profil (jusqu'à 60 Ko) n'est pas renvoyée toutes les 30 s,
// le joueur l'a déjà dans sa copie précédente. Il recolle les morceaux et retrouve la copie signée exacte.
"use strict";
function empreinte(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; }
/** Serveur : { a: avant la photo, b: après, p: son empreinte } ou null s'il n'y a pas de grosse photo. */
function coupe(data, photo) {
  if (!photo || photo.length < 2000) return null;
  const i = data.indexOf(photo); if (i < 0) return null;
  return { a: data.slice(0, i), b: data.slice(i + photo.length), p: empreinte(photo) };
}
/** Texte UTF-8 <-> base64 (navigateur et Node). */
function vers64(s) { const o = new TextEncoder().encode(s); let t = ""; for (let i = 0; i < o.length; i += 8192) t += String.fromCharCode.apply(null, o.subarray(i, i + 8192)); return btoa(t); }
function de64(d) { return new TextDecoder().decode(Uint8Array.from(atob(d), c => c.charCodeAt(0))); }
let photo = "", trace = 0;
/** Joueur (avant() rend la dernière copie gardée) : copie complète, ou null si la photo gardée n'est pas la bonne (il faut alors redemander la copie entière). */
function recolle(m, avant) {
  if (!m || m.d) return m;
  if (trace !== m.p) { try { photo = JSON.parse(de64(avant().d)).pfp || ""; } catch { photo = ""; } trace = empreinte(photo); }
  if (trace !== m.p) return null;
  const c = { d: vers64(m.a + photo + m.b), s: m.s }; if (m.h) c.h = m.h; return c;
}
module.exports = { empreinte, coupe, recolle };
