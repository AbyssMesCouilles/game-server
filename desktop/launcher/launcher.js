"use strict";
// Interface du launcher. Tout ce qui agit sur le PC passe par les commandes Rust (window.__TAURI__) ; la page ne fait
// que montrer l'état et envoyer les choix. L'habillage vient du flux de saison, jamais d'ici.
const T = window.__TAURI__, call = (name, args) => T.core.invoke(name, args), win = T.window.getCurrentWindow();
const $ = id => document.getElementById(id), root = document.documentElement, body = document.body;
/** Élément : h("p", { class: "x", onclick }, "texte", enfant…). Le texte reste du texte, jamais du HTML. */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e[k] = v; else if (k in e && typeof v === "boolean") e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
const TRACES = {
  reduire: "M5 12h14", agrandir: "M6 6h12v12H6z", restaurer: "M5 9h10v10H5zM9 9V5h10v10h-4", fermer: "M6 6l12 12M18 6L6 18",
  pause: "M8 5v14M16 5v14", dossier: "M3 6h6l2 3h10v10H3z", outil: "M14 7a4 4 0 0 0 5 5l-8 8-4-4 8-8zM5 5l5 5", corbeille: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  copie: "M8 8h12v12H8zM4 16V4h12", cadenas: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", journal: "M6 3h9l4 4v14H6zM9 12h7M9 16h7", coche: "M5 12l5 5 9-10",
};
function dessin(nom) {
  const lampe = nuit() && NUIT.icone(nom); if (lampe) return lampe;
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", TRACES[nom]); s.append(p);
  return s;
}
/** Icônes des pages, de jour : bonbon plein au trait prune. Celles de nuit sont dans nuit.js, dessinées à part. */
const JOUR = {
  accueil: '<path class="p" d="M4 11v7.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V11"/><path d="M2.500 12 12 3.800l9.500 8.200M9.500 20v-5a2.500 2.500 0 0 1 5 0v5"/>',
  notes: '<path class="p" d="m12 3 2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100L3.200 9.400l6.200-.7z"/>',
  modes: '<circle class="p" cx="12" cy="12" r="5.800"/><path d="M7.300 8.600 3 6.200v5.400l3.300 1M16.700 15.400l4.300 2.400v-5.400l-3.300-1M9.200 14.800q1.300-5 5.600-5.600"/>',
  jeu: '<path class="p" d="M4 13.500V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4.500"/><path d="M12 3.500v11M7.500 10.300l4.500 4.400 4.500-4.400"/>',
  reglages: '<path d="M3.500 7.500h6M16.500 7.500h4M3.500 16.500h4M14.500 16.500h6"/><circle class="p" cx="13" cy="7.500" r="3"/><circle class="p" cx="11" cy="16.500" r="3"/>',
};
function onglet(page) {
  if (nuit()) return NUIT.icone(page === "jeu" ? "installation" : page);
  const m = document.createElement("template"); m.innerHTML = `<svg class="ic-jour" viewBox="0 0 24 24" aria-hidden="true">${JOUR[page]}</svg>`; return m.content.firstChild;
}
const bouton = (texte, onclick, { icone, genre = "", ...plus } = {}) => h("button", { class: "btn " + genre, onclick, ...plus }, icone && dessin(icone), texte);

const nb = (v, d = 0) => v.toLocaleString("fr-FR", { maximumFractionDigits: d });
const poids = o => o >= 1099511627776 ? nb(o / 1099511627776, 1) + " To" : o >= 1073741824 ? nb(o / 1073741824, 1) + " Go" : o >= 1048576 ? nb(o / 1048576, o < 10485760 ? 1 : 0) + " Mo" : nb(Math.ceil(o / 1024)) + " Ko";
const duree = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}` : s >= 60 ? `${Math.floor(s / 60)} min` : `${Math.max(1, Math.round(s))} s`;
const pluriel = (n, un, des = un + "s") => `${nb(n)} ${n > 1 ? des : un}`;

// ---------- Erreurs : une phrase claire et quoi faire ----------
const RESEAU = new Set(["offline", "timeout", "cut", "secure", "server"]);
const ERREURS = {
  offline: "Le serveur ne répond pas. Vérifie ta connexion Internet.", timeout: "Le serveur met trop de temps à répondre. Réessaie dans un instant.",
  cut: "La connexion a été coupée. Ce qui est déjà téléchargé est gardé.", secure: "Connexion sécurisée refusée. Vérifie la date et l’heure de Windows, puis ton antivirus.",
  server: "Le serveur a envoyé une réponse inattendue. Réessaie dans quelques minutes.", missing: "Ce fichier n’est plus sur le serveur. Recherche les mises à jour.",
  range: "La reprise a échoué. Relance le téléchargement.", corrupt: "Un fichier est arrivé abîmé. Relance : seul ce fichier sera repris.",
  source: "Un ancien fichier du jeu est illisible. Lance une réparation.", space: "Il n’y a plus assez de place sur ce disque. Libère de l’espace ou choisis-en un autre.",
  denied: "Windows refuse l’accès à ce dossier. Choisis-en un autre.", locked: "Un fichier est utilisé par un autre programme. Ferme le jeu, puis réessaie.",
  drive: "Le disque du jeu n’est pas branché.", disk: "Le disque a renvoyé une erreur. Vérifie-le ou choisis-en un autre.",
  open: "PROTOTYPE est déjà ouvert.", running: "Ferme d’abord PROTOTYPE.", busy: "Une opération est déjà en cours.",
  index: "La liste des fichiers installés est illisible. Lance une réparation.", "missing-game": "Le jeu n’est pas installé.",
  update: "Une mise à jour du jeu vient de sortir.", damaged: "Des fichiers du jeu sont abîmés.", replace: "Le launcher n’a pas pu se remplacer. Ferme-le, puis rouvre-le.",
  shortcut: "Windows a refusé de créer le raccourci.", webview: "Le moteur d’affichage n’a pas démarré. Remets le moteur graphique sur Automatique, dans les réglages.",
  crash: "Le jeu s’est fermé de façon inattendue.",
};
const faute = e => e && typeof e === "object" && e.code ? e : { code: "unknown", text: String(e?.message || e || "") };
const dire = e => ERREURS[e.code] || "Quelque chose n’a pas marché." + (e.text ? ` (${e.text})` : "");
function bulle(texte) { const b = h("p", { class: "bulle" }, texte); $("bulles").append(b); setTimeout(() => b.remove(), 4200); }
const essaie = async (job, ok) => { try { const r = await job(); if (ok) bulle(typeof ok === "function" ? ok(r) : ok); return r; } catch (e) { bulle(dire(faute(e))); } };
/** Question dans une boîte : rend la valeur du bouton choisi, null avec Échap. */
function demande(titre, texte, choix) {
  const d = $("boite"); if (d.open) d.close();
  return new Promise(ok => {
    d.returnValue = "";
    d.replaceChildren(h("h2", { id: "boiteTitre" }, titre), h("p", null, texte), h("div", { class: "boutons" }, choix.map(([v, t, genre]) => bouton(t, () => d.close(v), { genre }))));
    d.setAttribute("aria-labelledby", "boiteTitre"); d.onclose = () => ok(d.returnValue || null); d.showModal();
  });
}

// ---------- État ----------
const E = { version: "", prefs: {}, links: {}, engine: {}, game: { phase: "idle", seconds: 0, last: null }, lib: null, serveur: null, op: null, faute: null, coupe: 0, pause: false, pret: false };
let flux = null, page = "accueil", choix = null, dossier = "", disques = [], partieDepuis = 0;
const paquets = () => E.lib?.catalog?.packs || E.lib?.known?.packs || {};
const poses = () => E.lib?.installed.packs || {};
const installe = () => !!poses().base;
const dispo = id => paquets()[id] || poses()[id] || E.lib?.installed.pending[id];
const nom = id => id === "launcher" ? "Launcher" : flux?.packs?.[id]?.name || id;
const vieux = () => Object.keys(poses()).filter(id => paquets()[id] && paquets()[id].sha !== poses()[id].sha);
const attente = () => Object.keys(E.lib?.installed.pending || {});
// Modes sortis du jeu de base le 2 janvier 2027 : qui les avait les garde à la mise à jour, puis peut les retirer comme les autres.
const SORTIS = ["heist", "minuit", "cochon", "piaule"], dejaVus = () => { try { return new Set(JSON.parse(localStorage.sortis || "[]")); } catch { return new Set(); } };
const nouveaux = () => { if (!installe()) return []; const vus = dejaVus(); return SORTIS.filter(id => paquets()[id] && !dispoIci(id) && !vus.has(id)); }, dispoIci = id => poses()[id] || E.lib?.installed.pending[id];
const retiens = () => { try { localStorage.sortis = JSON.stringify([...new Set([...dejaVus(), ...SORTIS.filter(id => paquets()[id])])]); } catch {} };
const aGarder = () => [...new Set([...Object.keys(poses()), ...attente(), ...nouveaux()])];
const plusRecent = (a, b) => { const x = String(a).split("."), y = String(b).split("."); for (let i = 0; i < 3; i++) if (+x[i] !== +y[i]) return +x[i] > +y[i]; return false; };
const majLauncher = () => { const l = E.lib?.catalog?.launcher; return l?.version && plusRecent(l.version, E.version) ? l : null; };
const horsLigne = () => E.coupe > 0;
const total = ids => ids.reduce((n, id) => n + (dispo(id)?.size || 0), 0);

// ---------- Saison ----------
const image = a => a ? (a.local || `http://saison.localhost/${a.sha}.${a.url.split(".").pop()}`) : "";
// Jour ou nuit : le choix du joueur, sinon celui de Windows. Une saison sans habit de nuit garde le sien.
const sombre = matchMedia("(prefers-color-scheme: dark)");
const veutNuit = () => E.prefs.theme === "nuit" || E.prefs.theme !== "jour" && sombre.matches;
const nuit = () => !!flux?.season.night && veutNuit();
const saisonVue = () => { const s = flux.season; return nuit() ? { ...s, ...s.night, icon: s.night.icon || s.icon } : s; };
const TEINTES = ["ink", "soft", "panel", "panel2", "line", "accent", "accentDark", "accentInk", "accent2", "title", "stroke", "glow", "sky"];
let habit = "", bouge = [];
/** Habille tout le launcher. prets : calques déjà décodés, pour une bascule sans attente. */
function habille(f, prets) {
  if (!f) return;
  flux = f;
  const n = nuit(), s = saisonVue(), art = s.art || {}, t = s.theme || {}, cle = JSON.stringify([s.id, art, t, n]);
  if (cle !== habit) {
    habit = cle; root.dataset.mode = t.mode || "sombre"; root.toggleAttribute("data-nuit", n);
    for (const k of TEINTES) t[k] ? root.style.setProperty("--" + k, t[k]) : root.style.removeProperty("--" + k);
    root.style.setProperty("--fx", (art.focus?.[0] ?? .5) * 100 + "%"); root.style.setProperty("--fy", (art.focus?.[1] ?? .4) * 100 + "%");
    const a = $("affiche"), src = art.poster ? image(art.poster) : ""; if (src && a.getAttribute("src") !== src) a.src = src; a.hidden = !src;
    if (s.icon) { const i = new Image(); i.onload = () => { $("marque").src = i.src; }; i.src = image(s.icon); }
    // Retenu pour peindre la bonne ambiance dès l'ouverture suivante, avant même la réponse du launcher.
    try { localStorage.habit = JSON.stringify({ nuit: n, theme: E.prefs.theme || "auto", mode: root.dataset.mode, css: root.style.cssText, affiche: src }); } catch {}
    decor(); calques(art.layers || [], prets); poussiere(art.particles);
  }
  const titre = $("titre"); $("saison").textContent = s.name; titre.textContent = titre.dataset.t = s.title; $("phrase").textContent = s.tagline || ""; $("phrase").hidden = !s.tagline;
  $("annonce").textContent = f.notice || ""; $("annonce").hidden = !f.notice;
  compte(); carrousel(); notes(); modes(); if (page === "jeu") pageJeu();
  $("nouveau").hidden = !f.notes?.length || E.prefs.seen === f.notes[0].version;
}
/** Ce qui est dessiné une fois et change entre le jour et la nuit : onglets, boutons de fenêtre, phare du serveur, bascule. */
function decor() {
  for (const b of document.querySelectorAll("nav button")) { b.querySelector("svg")?.remove(); b.prepend(onglet(b.dataset.page)); }
  for (const id of ["reduire", "fermer"]) $(id).replaceChildren(dessin(id));
  forme(); phare(); cleActions = "";
  const b = $("bascule"), n = nuit(); b.hidden = !flux?.season.night; b.setAttribute("aria-checked", String(n)); b.title = n ? "Passer en mode jour" : "Passer en mode nuit";
}
function phare() { const b = $("serveur"), e = b.dataset.etat; b.firstElementChild.replaceChildren(...(nuit() ? [NUIT.icone(e === "attente" ? "lent" : e)] : [])); }

/** Un calque à la taille exacte de la fenêtre : le grand dessin est décodé puis oublié, la carte graphique ne garde que l'utile. */
const mesure = () => Math.min(2560, Math.ceil(Math.max(innerWidth * 1.05, innerHeight * 1.05 * 16 / 9) * Math.min(devicePixelRatio, 2)));
let largeur = 0;
const prepare = (list, W = mesure()) => Promise.all(list.map(async l => {
  const im = new Image(); im.src = image(l.image); await im.decode();
  const w = Math.min(W, im.naturalWidth), bmp = await createImageBitmap(im, { resizeWidth: w, resizeHeight: Math.round(w * im.naturalHeight / im.naturalWidth), resizeQuality: "high" });
  const c = h("canvas", { width: bmp.width, height: bmp.height }); c.getContext("bitmaprenderer").transferFromImageBitmap(bmp); im.src = "";
  return { e: c, depth: l.depth || 0, float: l.float || 0, drift: l.drift || 0, time: l.time || 12 };
}));
let vague = 0;
async function calques(list, prets) {
  const box = $("calques"), a = $("affiche"), moi = ++vague;
  if (!list.length || calme()) { box.classList.remove("pret"); box.replaceChildren(); bouge = []; a.classList.remove("couverte"); return; }
  let mine = prets;
  // l'affiche reste dessous tant que les calques ne sont pas tous là
  if (!mine) { try { mine = await prepare(list); } catch { mine = null; } if (moi !== vague) return; }
  if (!mine) { box.classList.remove("pret"); box.replaceChildren(); bouge = []; a.classList.remove("couverte"); return; }
  box.replaceChildren(...mine.map(m => m.e)); bouge = mine; largeur = mesure(); place(); box.classList.add("pret"); reveille();
  setTimeout(() => { if (moi === vague && bouge.length) a.classList.add("couverte"); }, 700);
}
/** Passe du jour à la nuit : tout est décodé d'abord, puis la nouvelle ambiance s'ouvre en cercle depuis le bouton. */
let bascules = 0;
async function accorde(anime) {
  if (!flux) return;
  const moi = ++bascules, s = saisonVue(), b = $("bascule").getBoundingClientRect(), doux = anime && !calme() && !document.hidden && document.startViewTransition;
  let prets; if (!calme()) { try { prets = await prepare(s.art?.layers || []); } catch {} }
  if (doux && s.art?.poster) { const i = new Image(); i.src = image(s.art.poster); await i.decode().catch(() => {}); }
  if (moi !== bascules) return;
  const change = () => { root.classList.add("bascule-en-cours"); habille(flux, prets); if (page === "reglages") pageReglages(); rend(); };
  const fin = () => { if (moi === bascules) root.classList.remove("bascule-en-cours"); };
  if (!doux) { change(); return void setTimeout(fin, 50); }
  const vt = document.startViewTransition(change), x = b.x + b.width / 2, y = b.y + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 720, easing: "cubic-bezier(.45,.05,.25,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  vt.finished.then(fin, fin);
}
const choisis = async theme => { E.prefs = { ...E.prefs, theme }; const p = pref({ theme }); await accorde(true); await p; };
$("bascule").onclick = () => { const n = !nuit(); $("bascule").setAttribute("aria-checked", String(n)); choisis(n ? "nuit" : "jour"); };
sombre.addEventListener("change", () => { if (!["jour", "nuit"].includes(E.prefs.theme)) accorde(true); });

// ---------- Mouvement ----------
// Une seule horloge pour tout ce qui bouge (calques, parallaxe, particules) : 24 images par seconde, 60 quand la souris
// déplace le décor, et zéro dès que personne ne regarde : autre page, fenêtre cachée ou au second plan, partie en cours, une minute sans geste.
const calme = () => E.prefs.motion === "reduced" || E.prefs.motion !== "full" && matchMedia("(prefers-reduced-motion: reduce)").matches;
let geste = performance.now(), somme = 0;
const endormi = () => document.hidden || !document.hasFocus() || E.game.phase !== "idle" || performance.now() - geste > 60000;
let visee = [0, 0], ici = [0, 0], temps = 0, avant = 0, tic = 0, grains = null, ciel = null;
const vivant = () => page === "accueil" && !endormi() && !!(bouge.length || grains || ciel);
const suit = () => bouge.length && Math.abs(visee[0] - ici[0]) + Math.abs(visee[1] - ici[1]) > .004;
function place() {
  for (const m of bouge) {
    const o = Math.sin(temps * Math.PI / m.time), x = -ici[0] * m.depth + m.drift * o * innerWidth / 100, y = -ici[1] * m.depth * .45 + m.float * o * innerHeight / 200;
    if (m.x !== (m.x = x.toFixed(2)) | m.y !== (m.y = y.toFixed(2))) m.e.style.transform = `translate3d(${m.x}px,${m.y}px,0)`;
  }
}
function bat(now) {
  tic = 0; if (!vivant()) return void body.classList.add("pause");
  const dt = Math.min(.1, Math.max(0, now - avant) / 1000), k = 1 - Math.exp(-dt * 4.4); avant = now; temps += dt; somme += dt;
  ici[0] += (visee[0] - ici[0]) * k; ici[1] += (visee[1] - ici[1]) * k; place();
  if (somme > .038) { ciel ? ciel.dessine(now) : grains && dragees(somme); somme = 0; }
  prochaine();
}
const prochaine = () => { tic = setTimeout(() => { tic = requestAnimationFrame(bat); }, suit() ? 10 : 34); };
const reveille = () => { body.classList.toggle("pause", endormi()); if (!tic && vivant()) { avant = performance.now(); prochaine(); } if (!tour && flux && !endormi() && page === "accueil") tourne(); compteur(); };
function bouger(e) { geste = performance.now(); if (e?.type === "pointermove" && bouge.length) visee = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; if (!tic) reveille(); }
for (const n of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(n, bouger, { passive: true });
for (const n of ["focus", "blur"]) addEventListener(n, bouger);
document.addEventListener("visibilitychange", bouger);
// Dragées qui descendent, braises qui montent ; la nuit, les lucioles et les étoiles filantes de nuit.js.
function poussiere(p) {
  grains = ciel = null; const c = $("particules"); c.width = c.height = 1;
  if (!p || calme()) return;
  if (p.kind === "lucioles") { ciel = NUIT.ciel(c, p); return reveille(); }
  const monte = p.kind === "braises", r = Math.random;
  grains = { monte, list: Array.from({ length: Math.min(60, p.count || 24) }, () => ({ x: r(), y: r(), t: monte ? 1 + r() * 1.8 : 3 + r() * 5, v: (monte ? -.035 : .018) * (.6 + r()), a: r() * 7, w: r() * 1.4 - .7, c: p.colors[r() * p.colors.length | 0] })) };
  reveille();
}
function dragees(dt) {
  const c = $("particules"), k = Math.min(1, devicePixelRatio), W = Math.round(innerWidth * k), H = Math.round(innerHeight * k), g = c.getContext("2d");
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  g.clearRect(0, 0, W, H);
  for (const p of grains.list) {
    p.y += p.v * dt; p.a += p.w * dt; p.x += Math.sin(p.a) * .006 * dt; if (p.y > 1.03) p.y = -.03; if (p.y < -.03) p.y = 1.03;
    g.fillStyle = p.c; g.globalAlpha = grains.monte ? .35 + .5 * Math.abs(Math.sin(p.a * 2)) : .9; g.beginPath(); g.ellipse(p.x * W, p.y * H, p.t * k, p.t * k * (grains.monte ? 1 : .62), p.a, 0, 7); g.fill();
  }
}
function mouvement() { root.classList.toggle("calme", calme()); root.classList.toggle("anime", E.prefs.motion === "full"); if (flux) { const a = saisonVue().art || {}; calques(a.layers || []); poussiere(a.particles); } }

function compte() {
  const s = flux?.season, c = $("compte"); if (!s?.end) return void (c.hidden = true);
  const reste = s.end - Date.now(), m0 = Math.floor(reste / 6e4); c.hidden = false; if (c.dataset.m === String(m0)) return; c.dataset.m = m0;
  if (reste <= 0) return void c.replaceChildren("La saison est terminée. La suite arrive.");
  const j = Math.floor(reste / 864e5), hh = Math.floor(reste % 864e5 / 36e5), m = Math.floor(reste % 36e5 / 6e4), bloc = (v, t) => h("span", { class: "jour" }, h("b", null, v), t);
  c.replaceChildren(h("span", null, "Fin de saison dans"), ...(j ? [bloc(j, j > 1 ? "jours" : "jour"), bloc(hh, "h")] : [bloc(hh, "h"), bloc(m, "min")]));
}

// ---------- À la une ----------
let diapo = 0, tour = 0;
function carrousel() {
  const list = flux.slides || [], u = $("une"); u.hidden = !list.length; if (!list.length) return;
  diapo %= list.length; const s = list[diapo];
  const carte = h("button", { class: "carte", onclick: () => ouvreNote(s.section) },
    h("span", { class: "vue" }, (s.night || s.image) && h("img", { src: image(nuit() && s.night || s.image), alt: "", decoding: "async" })), h("span", { class: "mots" }, h("small", null, s.kicker || ""), h("h2", null, s.title), h("p", null, s.text || "")));
  const puces = h("div", { class: "puces" }, list.length > 1 ? list.map((d, i) => h("button", { "aria-label": `${i + 1} sur ${list.length} : ${d.title}`, "aria-current": i === diapo && "true", onclick: () => { diapo = i; carrousel(); $("une").querySelectorAll(".puces button")[i].focus(); } }, h("i"))) : []);
  u.replaceChildren(carte, puces); tourne();
}
function tourne(ms = 8000) { clearTimeout(tour); tour = (flux.slides || []).length > 1 && !calme() && !endormi() && page === "accueil" ? setTimeout(suivante, ms) : 0; }
function suivante() { tour = 0; if (endormi() || page !== "accueil") return; if ($("une").matches(":hover, :focus-within")) return tourne(3000); diapo++; carrousel(); }

// ---------- Nouveautés ----------
let lue = 0;
function notes() {
  const list = flux.notes || []; lue = Math.min(lue, Math.max(0, list.length - 1));
  $("versions").replaceChildren(...list.map((n, i) => h("button", { role: "tab", "aria-selected": String(i === lue), tabindex: i === lue ? "0" : "-1", onclick: () => { lue = i; notes(); $("note").scrollTop = 0; } }, h("b", null, n.version), h("span", null, n.date || ""))));
  const n = list[lue]; if (!n) return void $("note").replaceChildren(h("p", null, "Les notes de version s’afficheront à la prochaine connexion."));
  $("note").replaceChildren(h("h2", null, n.title), h("p", { class: "date" }, `Version ${n.version} · ${n.date || ""}`), ...(n.sections || []).flatMap(s => [
    h("h3", { "data-section": s.title }, s.icon && h("span", { "aria-hidden": "true" }, s.icon), s.title), s.intro && h("p", { class: "intro" }, s.intro), s.items?.length && h("ul", null, s.items.map(t => h("li", null, t)))]).filter(Boolean));
}
function ouvreNote(section) {
  const i = (flux.notes || []).findIndex(n => n.sections?.some(s => s.title === section)); lue = Math.max(0, i); notes(); va("notes");
  const t = [...$("note").querySelectorAll("h3")].find(e => e.dataset.section === section); t ? t.scrollIntoView() : ($("note").scrollTop = 0);
}
$("versions").onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); lue = Math.max(0, Math.min(flux.notes.length - 1, lue + d)); notes(); $("versions").children[lue].focus(); };

// ---------- Modes ----------
function modes() {
  $("modes").replaceChildren(...(flux.modes || []).map(m => {
    const manque = m.pack && installe() && !poses()[m.pack], vue = h("div", { class: "vue" }, m.tag && h("em", null, m.tag), m.locked && dessin("cadenas"));
    const photo = nuit() && m.night || m.image; if (photo) vue.prepend(h("img", { src: image(photo), alt: "", loading: "lazy", decoding: "async" }));
    return h("article", { class: "feuille mode" + (m.locked ? " ferme" : "") }, vue, h("div", { class: "corps" }, h("h3", null, m.name), m.text && h("p", null, m.text),
      h("div", { class: "pied" }, h("span", null, m.players), manque && bouton("Installer", () => { choix = new Set([...Object.keys(poses()), m.pack]); va("jeu"); }))));
  }));
}

// ---------- Installation ----------
const souhait = () => {
  if (!E.lib || !choix) return null;
  const a = Object.keys({ ...poses(), ...E.lib.installed.pending }), ids = [...choix], bouge = installe() && dossier.toLowerCase() !== E.lib.parent.toLowerCase(), plus = ids.filter(id => !a.includes(id)), moins = a.filter(id => !choix.has(id));
  return { ids, bouge, plus, moins, change: installe() && !!(bouge || plus.length || moins.length) };
};
function recale() { if (!E.lib) return; const a = Object.keys({ ...poses(), ...E.lib.installed.pending }); choix = new Set(a.length ? a : E.prefs.picks?.length ? E.prefs.picks : Object.keys(paquets()).filter(id => id !== "effects")); choix.add("base"); dossier = E.lib.parent; }
const disqueDe = p => p.slice(0, 3).toUpperCase();
// Disque conseillé : le plus rapide qui a la place (débit mesuré si le test a été fait, sinon type de disque).
let testDisque = false;
const rapidite = d => d.speed ? 1e6 + d.speed : d.removable ? 1 : d.device?.bus === "NVMe" ? 5 : d.device?.media === "SSD" ? 4 : d.device?.media === "HDD" ? 2 : 3;
const conseille = place => disques.filter(d => !d.removable && d.free >= place).sort((a, b) => rapidite(b) - rapidite(a) || b.free - a.free)[0];
const sorte = d => [d.device?.media === "Unspecified" ? "" : d.device?.media, d.device?.bus].filter((x, i, l) => x && l.indexOf(x) === i).join(" · ") || (d.removable ? "Amovible" : "Disque local");
function pageJeu() {
  const p = $("p-jeu"), haut = p.scrollTop; if (!E.lib) return void p.replaceChildren(h("p", { class: "feuille bloc" }, "Lecture de l’installation…"));
  const pris = !!E.op || E.game.phase !== "idle" || E.lib.running, w = souhait(), ids = [...new Set(["base", ...Object.keys(flux?.packs || {}), ...Object.keys(paquets()), ...Object.keys(poses())])].filter(dispo), besoin = total(w.ids.filter(id => w.bouge || !poses()[id])), ou = disques.find(d => d.root === disqueDe(dossier)), mieux = conseille(Math.max(besoin, 2 * total([...choix])));
  const module = id => { const la = poses()[id], casse = E.lib.damaged.includes(id); return h("label", { class: "rang" }, h("div", null, h("b", null, nom(id)), h("small", { class: casse && "alerte" }, casse ? "Fichier abîmé, à réparer" : flux?.packs?.[id]?.text || "")), h("span", { class: "poids" }, poids(dispo(id).size)),
    h("input", { type: "checkbox", role: "switch", class: "inter", checked: choix.has(id), disabled: id === "base" || pris, "aria-label": nom(id) + (la ? ", installé" : ""), onchange: e => { e.target.checked ? choix.add(id) : choix.delete(id); pageJeu(); rend(); p.querySelector(`[data-id="${id}"]`)?.focus(); }, "data-id": id })); };
  const place = d => h("button", { class: "disque", role: "radio", "aria-checked": String(d.root === disqueDe(dossier)), disabled: pris, onclick: () => { dossier = d.root === disqueDe(E.lib.parent) ? E.lib.parent : d.root === disqueDe(E.lib.default) ? E.lib.default : d.root + "Jeux"; pageJeu(); rend(); } },
    h("b", null, `${d.label || "Disque"} (${d.root.slice(0, 2)})`, d === mieux && h("em", null, "Recommandé")), h("span", null, `${poids(d.free)} libres`),
    h("small", null, sorte(d) + (d.speed ? ` · ${d.speed.toLocaleString("fr-FR")} Mo/s` : "")), h("span", { class: "place" }, (() => { const i = h("i"); i.style.width = Math.round((1 - d.free / d.total) * 100) + "%"; return i; })()));
  p.replaceChildren(h("div", { class: "colonnes" },
    h("div", null, h("div", { class: "feuille bloc" }, h("h2", null, "Contenu du jeu"), ...ids.map(module)),
      installe() && h("div", { class: "feuille bloc" }, h("h2", null, "Entretien"), h("p", { class: "aide" }, `Le jeu occupe ${poids(E.lib.used)}. Ton compte et ta progression sont en ligne : rien ne se perd ici.`), h("div", { class: "boutons" },
        bouton("Vérifier les fichiers", verifie, { icone: "coche", disabled: pris }), bouton("Ouvrir le dossier", () => essaie(() => call("open_place", { place: "game" })), { icone: "dossier" }), bouton("Désinstaller", desinstalle, { icone: "corbeille", genre: "danger", disabled: pris })))),
    h("div", { class: "feuille bloc" }, h("h2", null, "Emplacement"), h("p", { class: "aide" }, installe() ? "Choisis un autre disque pour déplacer le jeu." : "Choisis où installer le jeu."),
      h("div", { role: "radiogroup", "aria-label": "Disque" }, disques.filter(d => !d.removable || d.root === disqueDe(dossier)).map(place)), h("span", { class: "chemin" }, dossier),
      ou && besoin > ou.free && h("p", { class: "aide alerte" }, `Il manque ${poids(besoin - ou.free)} sur ce disque.`),
      mieux && h("p", { class: "aide" }, (mieux.speed ? "Recommandé selon la vitesse mesurée et la place libre." : "Recommandé selon le type de disque et la place libre.")),
      h("div", { class: "boutons" }, bouton(testDisque ? "Test en cours…" : "Tester la vitesse", async () => { testDisque = true; pageJeu(); const d = await essaie(() => call("drive_list", { measure: true })); testDisque = false; if (d) disques = d; if (page === "jeu") pageJeu(); }, { disabled: pris || testDisque }), bouton("Autre dossier…", async () => { const d = await essaie(() => call("choose_folder")); if (d) { dossier = d; pageJeu(); rend(); } }, { icone: "dossier", disabled: pris })))));
  p.scrollTop = haut;
}
const ouvreJeu = async () => { pageJeu(); const d = await essaie(() => call("drive_list", { measure: false })); if (d) { for (const x of d) x.speed ||= disques.find(y => y.root === x.root)?.speed; disques = d; if (page === "jeu") pageJeu(); } };
async function verifie() { if (await opere("verify")) { if (E.lib.damaged.length) bulle(`${pluriel(E.lib.damaged.length, "module")} à réparer.`); else bulle("Tous les fichiers sont en bon état."); } }
async function desinstalle() {
  if (await demande("Désinstaller PROTOTYPE ?", `${poids(E.lib.used)} seront libérés. Ton compte et ta progression restent en ligne.`, [["", "Annuler"], ["oui", "Désinstaller", "fort"]]) !== "oui") return;
  if (await opere("remove")) { recale(); pageJeu(); rend(); bulle("Le jeu est désinstallé."); }
}

// ---------- Réglages ----------
const pref = async change => { const p = await essaie(() => call("set_prefs", { change })); if (p) E.prefs = p; };
let cache = null, coeurs = null;
function pageReglages() {
  const P = E.prefs, cle = [];
  const rang = (t, s, e) => { const id = "r" + cle.push(t); e.setAttribute("aria-labelledby", id); return h(e.tagName === "BUTTON" ? "div" : "label", { class: "rang" }, h("div", null, h("b", { id }, t), s && h("small", null, s)), e); };
  const inter = (on, fait) => h("input", { type: "checkbox", role: "switch", class: "inter", checked: !!on, onchange: async e => { e.target.disabled = true; await fait(e.target.checked); pageReglages(); } });
  const liste = (v, opts, fait) => { const s = h("select", { onchange: e => fait(e.target.value) }, opts.map(([k, t]) => h("option", { value: String(k) }, t))); s.value = String(v); return s; };
  const lien = place => inter(E.links[place], async on => { const l = await essaie(() => call("set_link", { place, on })); if (l) E.links = l; });
  const moteur = (nomCmd, args, ok) => essaie(async () => { try { await call(nomCmd, args); ok(); } catch (e) { throw { code: "moteur", text: String(e?.text || e) }; } }, "Pris en compte au prochain lancement du jeu.");
  const debits = [[0, "Aucune limite"], [1024, "1 Mo/s"], [2048, "2 Mo/s"], [5120, "5 Mo/s"], [10240, "10 Mo/s"], [25600, "25 Mo/s"]]; if (!debits.some(d => d[0] === P.limit)) debits.push([P.limit, nb(P.limit / 1024, 1) + " Mo/s"]);
  const p = $("p-reglages"), haut = p.scrollTop, actif = p.contains(document.activeElement) && document.activeElement.getAttribute("aria-labelledby");
  p.replaceChildren(h("div", { class: "colonnes" },
    h("div", null,
      h("div", { class: "feuille bloc" }, h("h2", null, "Launcher"),
        flux?.season.night && rang("Ambiance", "Le jour en sucre ou la nuit aux lampions.", liste(["jour", "nuit"].includes(P.theme) ? P.theme : "auto", [["auto", "Comme Windows"], ["jour", "Jour"], ["nuit", "Nuit"]], choisis)),
        rang("Pendant une partie", "Ce que fait le launcher quand le jeu s’ouvre.", liste(P.onPlay, [["hide", "Se cacher puis revenir"], ["keep", "Rester ouvert"], ["quit", "Se fermer avec le jeu"]], onPlay => pref({ onPlay }))),
        rang("Mises à jour automatiques", "Le jeu et le launcher se mettent à jour sans rien demander.", inter(P.autoUpdate, autoUpdate => pref({ autoUpdate }))),
        rang("Garder près de l’horloge", "La croix range le launcher au lieu de le fermer.", inter(P.closeToTray, closeToTray => pref({ closeToTray }))),
        rang("Ouvrir avec Windows", "Il démarre discrètement, près de l’horloge.", lien("startup")),
        rang("Animations", null, liste(P.motion, [["auto", "Comme Windows"], ["full", "Toujours"], ["reduced", "Réduites"]], async motion => { await pref({ motion }); mouvement(); })),
        rang("Limite de téléchargement", null, liste(P.limit, debits, v => pref({ limit: +v })))),
      h("div", { class: "feuille bloc" }, h("h2", null, "Affichage du jeu"),
        rang("Synchronisation verticale", "Évite les images coupées, mais limite les images par seconde.", inter(E.engine.vsync, on => moteur("set_vsync", { on }, () => { E.engine.vsync = on; }))),
        rang("Moteur graphique", "Laisse Automatique si tout va bien.", liste(E.engine.api, [["auto", "Automatique"], ["d3d11", "Direct3D 11"], ["d3d11on12", "Direct3D 12"], ["vulkan", "Vulkan"], ["gl", "OpenGL"]], api => moteur("set_graphics", { api }, () => { E.engine.api = api; }))),
        coeurs?.choice && rang("Meilleurs cœurs du processeur", "Le jeu reste sur les cœurs qui lui vont le mieux. Pris en compte au prochain lancement du jeu.", inter(P.bestCores, bestCores => pref({ bestCores }))))),
    h("div", null,
      h("div", { class: "feuille bloc" }, h("h2", null, "Raccourcis"), rang("Sur le bureau", null, lien("desktop")), rang("Dans le menu Démarrer", null, lien("menu"))),
      h("div", { class: "feuille bloc" }, h("h2", null, "Aide"), h("p", { class: "aide" }, "Un problème ? Copie le diagnostic et colle-le dans ton message."), h("div", { class: "boutons" },
        bouton("Copier le diagnostic", () => essaie(async () => navigator.clipboard.writeText(await call("diagnostic")), "Diagnostic copié."), { icone: "copie", genre: "fort" }), bouton("Ouvrir les journaux", () => essaie(() => call("open_place", { place: "logs" })), { icone: "journal" }),
        bouton(cache ? `Vider le cache (${poids(cache)})` : "Vider le cache", async () => { const n = await essaie(() => call("clear_cache"), v => `${poids(v)} libérés.`); if (n != null) { await saison(); cache = await call("cache_size").catch(() => null); pageReglages(); } }, { icone: "corbeille", disabled: !!E.op }))),
      h("div", { class: "feuille bloc" }, h("h2", null, "À propos"), h("p", { class: "aide" }, `Launcher ${E.version}`), h("p", { class: "aide" }, installe() ? `Jeu ${E.lib.installed.version}` : "Jeu non installé"), P.played >= 60 && h("p", { class: "aide" }, `Temps de jeu sur ce PC : ${duree(P.played)}`),
        h("div", { class: "boutons" }, bouton("Rechercher les mises à jour", async () => { await controle(); if (!E.faute && !vieux().length && !majLauncher()) bulle("Tout est à jour."); }, { disabled: !!E.op }))))));
  p.scrollTop = haut; if (actif) p.querySelector(`[aria-labelledby="${actif}"]`)?.focus();
}
const ouvreReglages = async () => { pageReglages(); cache = await call("cache_size").catch(() => null); coeurs ??= await call("cpu_info").then(JSON.parse).catch(() => null); if (page === "reglages") pageReglages(); };

// ---------- Navigation ----------
function va(id) {
  page = id; body.dataset.page = id;
  for (const s of document.querySelectorAll(".page")) s.hidden = s.id !== "p-" + id;
  for (const b of document.querySelectorAll("nav button")) b.dataset.page === id ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
  if (id === "jeu") ouvreJeu(); else if (id === "reglages") ouvreReglages();
  if (id === "notes" && flux?.notes?.length) { $("nouveau").hidden = true; if (E.prefs.seen !== flux.notes[0].version) pref({ seen: flux.notes[0].version }); }
  reveille(); rend();
}
for (const b of document.querySelectorAll("nav button")) b.onclick = () => va(b.dataset.page);

// ---------- Opérations ----------
const VERBE = { install: "Installation", update: "Mise à jour", repair: "Réparation", move: "Déplacement", verify: "Vérification", remove: "Désinstallation", prune: "Nettoyage", launcher: "Mise à jour du launcher" };
async function opere(action, { ids = [], parent = "", sens = action } = {}) {
  if (E.op) return false;
  E.op = { action, sens, p: null, vu: null, debit: 0, stop: false }; E.faute = null; if (action === "install") E.pause = false; rend(); if (page === "jeu") pageJeu();
  let ok = false;
  try { E.lib = await call("library", { action, ids, parent }); ok = true; E.coupe = ["install", "update_launcher"].includes(action) ? 0 : E.coupe; }
  catch (e) {
    const f = faute(e); if (f.code !== "cancelled") E.faute = f; else E.pause = action === "install"; if (RESEAU.has(f.code) && f.code !== "cut") E.coupe ||= 1;
    try { const l = await call("library", { action: "local", ids: [], parent: "" }); l.known ||= E.lib?.known; l.catalog = E.lib?.catalog; E.lib = l; } catch {}
  }
  E.op = null; if (ok && ["install", "prune"].includes(action)) { retiens(); recale(); }
  $("aFaire").hidden = !E.lib?.damaged.length; if (page === "jeu") pageJeu(); if (page === "modes" || ok) modes(); rend();
  return ok;
}
const pose = (sens, ids, parent = E.lib.parent) => opere("install", { ids, parent, sens }).then(ok => { if (ok) bulle(sens === "install" ? "PROTOTYPE est prêt." : sens === "move" ? "Le jeu a changé de place." : "C’est terminé, tout est prêt."); return ok; });
/** Demande au serveur ce qui a changé, puis met à jour tout seul si c'est permis. */
let controleEnCours = false;
async function controle(auto) {
  if (E.op || controleEnCours || E.game.phase !== "idle") return;
  controleEnCours = true; let reussi = false;
  try { E.lib = await call("library", { action: "check", ids: [], parent: "" }); E.coupe = 0; reussi = true; if (RESEAU.has(E.faute?.code)) E.faute = null; }
  catch (e) { const f = faute(e); if (RESEAU.has(f.code)) { E.coupe++; prochain = Date.now() + Math.min(60, 8 * 2 ** Math.min(3, E.coupe - 1)) * 1000; } else if (f.code !== "busy") E.faute = f; }
  controleEnCours = false; if (!installe() && !choix?.size || !E.op && page !== "jeu") recale(); if (page === "jeu") pageJeu(); $("aFaire").hidden = !E.lib?.damaged.length; modes(); rend();
  if (!reussi || !auto || !E.prefs.autoUpdate || E.pause || E.lib.running) return;
  const l = majLauncher(); if (l && E.prefs.tried !== l.sha) { await pref({ tried: l.sha }); if (await opere("update_launcher", { sens: "launcher" })) return; }
  if (installe() && (vieux().length || attente().length || nouveaux().length)) await pose("update", aGarder());
}
let prochain = 0;
async function lance() {
  E.faute = null; E.game = { ...E.game, phase: "loading" }; reveille(); rend();
  try { await call("play_installed"); }
  catch (e) {
    const f = faute(e); if (E.game.phase === "loading") E.game = { ...E.game, phase: "idle" }; reveille(); E.faute = f; rend();
    if (f.code === "update") { E.faute = null; await controle(false); if (vieux().length && await pose("update", aGarder())) lance(); }
    else if (RESEAU.has(f.code)) { E.faute = null; E.coupe = 1; prochain = Date.now() + 8000; rend(); }
    else if (["damaged", "index"].includes(f.code)) { await opere("verify"); E.faute = E.lib.damaged.length ? null : f; rend(); }
  }
}

// ---------- Le gros bouton ----------
/** Ce que le launcher propose maintenant : { etat, mot, ligne, detail, clic, actions }. Une seule source pour tout le quai. */
function situation() {
  const L = E.lib, g = E.game, ferme = [["Réessayer", () => { E.faute = null; controle(false); }]];
  if (g.phase === "loading") return { etat: "occupe", mot: "Ouverture…", ligne: "Le jeu se prépare.", detail: "La fenêtre s’ouvre dans un instant." };
  if (g.phase === "running") return { etat: "enjeu", mot: "En jeu", ligne: "Bonne partie !", detail: `Depuis ${duree((Date.now() - partieDepuis) / 1000)}` };
  if (E.op) {
    const o = E.op, p = o.p, pct = p?.total ? Math.min(99, Math.floor(p.bytes / p.total * 100)) : 0, reste = p && o.debit > 2048 ? (p.netTotal - p.net) / o.debit : 0, arret = ["install", "verify", "update_launcher"].includes(o.action);
    const phase = !p || p.phase === "prepare" ? "Préparation…" : p.phase === "retry" ? "Connexion perdue, nouvel essai…" : p.phase === "verify" ? `Contrôle des fichiers · ${poids(p.bytes)} sur ${poids(p.total)}` : [`${poids(p.net)} sur ${poids(p.netTotal)}`, o.debit > 2048 && `${nb(o.debit / 1048576, 1)} Mo/s`, reste > 1 && `encore ${duree(reste)}`].filter(Boolean).join(" · ");
    return { etat: "occupe", mot: p?.total ? `${pct} %` : "Un instant…", ligne: VERBE[o.sens] + (p?.id && p.id !== "launcher" && flux?.packs?.[p.id] ? ` · ${nom(p.id)}` : ""), detail: phase, suivi: p?.total && p.phase !== "prepare" ? p.bytes / p.total : -1,
      actions: arret ? [[o.stop ? "Arrêt…" : o.action === "verify" ? "Arrêter" : "Pause", () => { o.stop = true; rend(); call("library_stop"); }, "pause", o.stop]] : [] };
  }
  if (!L || !E.pret) return { etat: "attente", mot: "Un instant…", ligne: "Recherche des mises à jour…", detail: "" };
  const f = E.faute, w = souhait(), mal = f && { mal: true, ligne: dire(f), detail: f.text && !["unknown", "crash"].includes(f.code) ? f.text : "" };
  if (L.running) return { etat: "coupe", mot: "Déjà ouvert", long: true, ligne: "PROTOTYPE est ouvert dans une autre fenêtre.", detail: "Ferme-le, puis réessaie.", clic: () => controle(false) };
  if (page === "jeu" && w?.change) {
    const retire = !w.plus.length && !w.bouge, ids = w.ids;
    return { etat: "pret", mot: w.bouge ? "Déplacer" : "Appliquer", ligne: [w.plus.length && `Ajouter : ${w.plus.map(nom).join(", ")}`, w.moins.length && `Retirer : ${w.moins.map(nom).join(", ")}`, w.bouge && `Nouveau dossier : ${dossier}`].filter(Boolean).join(" · "), detail: w.plus.length ? `${poids(total(w.plus))} à télécharger` : w.moins.length ? `${poids(total(w.moins))} libérés` : "Les fichiers seront copiés, puis l’ancien dossier vidé.", ...mal,
      clic: () => retire ? opere("prune", { ids }).then(ok => ok && bulle("Contenu retiré.")) : pose(w.bouge ? "move" : "update", ids, dossier), actions: [["Annuler", () => { recale(); pageJeu(); rend(); }]] };
  }
  if (!installe()) {
    if (!L.catalog && horsLigne()) return coupe("Il faut une connexion pour installer le jeu.");
    const ids = [...(choix || ["base"])], reprise = L.partial > 0, tout = total(ids);
    const va2 = () => page === "jeu" || reprise ? pose("install", ids, dossier) : va("jeu");
    return { etat: "pret", mot: reprise ? "Reprendre" : "Installer", ligne: reprise ? "Installation en pause" : page === "jeu" ? "Prêt à installer" : "PROTOTYPE n’est pas encore installé", detail: reprise ? `${poids(L.partial)} déjà téléchargés sur ${poids(tout)}` : `${poids(tout)} à télécharger`, ...mal, clic: va2 };
  }
  if (L.damaged.length) return { etat: "pret", mot: "Réparer", ligne: `À réparer : ${L.damaged.map(nom).join(", ")}`, detail: "Seuls les fichiers abîmés seront repris.", ...mal, clic: () => pose("repair", Object.keys(poses())) };
  if (!L.catalog && horsLigne() || horsLigne()) return coupe("Le jeu se joue en ligne : il faut attendre le retour du serveur.");
  const v = vieux(), a = [...attente(), ...nouveaux()], l = majLauncher();
  if (v.length || a.length) return { etat: "pret", mot: L.partial ? "Reprendre" : "Mettre à jour", long: true, ligne: L.partial ? "Mise à jour en pause" : `La version ${L.catalog?.version || flux?.game.version || ""} est disponible`, detail: L.partial ? `${poids(L.partial)} déjà téléchargés` : `Au plus ${poids(total([...v, ...a]))}, seuls les fichiers modifiés sont pris.`, ...mal, clic: () => pose("update", aGarder()) };
  const maj = l && [["Mettre à jour le launcher", () => opere("update_launcher", { sens: "launcher" })]];
  return { etat: "pret", mot: "JOUER", ligne: g.last?.fellBack ? "Le moteur graphique choisi n’a pas marché. Retour à Automatique." : "PROTOTYPE est à jour", detail: `Version ${L.installed.version}${E.serveur?.online > 0 ? ` · ${pluriel(E.serveur.online, "joueur")} en ligne` : ""}`, ...mal, clic: lance, actions: f ? [["Copier le diagnostic", () => essaie(async () => navigator.clipboard.writeText(await call("diagnostic")), "Diagnostic copié."), "copie"], ...(maj || [])] : maj || [] };
  function coupe(detail) { return { etat: "coupe", mot: "Hors ligne", ligne: "Le serveur ne répond pas", detail: controleEnCours ? "Nouvel essai…" : `${detail} Nouvel essai dans ${Math.max(1, Math.ceil((prochain - Date.now()) / 1000))} s.`, clic: ferme[0][1], actions: ferme }; }
}
let cleActions = "", seconde = 0;
/** Le compte à rebours ne tourne que s'il sert : temps de jeu affiché ou nouvel essai en attente. */
function compteur() {
  const utile = !document.hidden && (E.game.phase !== "idle" || horsLigne()); if (utile === !!seconde) return;
  if (!utile) { clearInterval(seconde); seconde = 0; return; }
  seconde = setInterval(() => { rend(); if (horsLigne() && !E.op && Date.now() > prochain) controle(true); }, 1000);
}
const texte = (e, t) => { if (e.textContent !== t) e.textContent = t; };
function rend() {
  const s = situation(), j = $("jouer"), b = $("suivi"), v = s.suivi;
  $("quai").dataset.etat = s.etat; texte(j.querySelector("b"), s.mot); j.classList.toggle("long", !!s.long || s.mot.length > 11); j.disabled = !s.clic; j.onclick = s.clic || null;
  texte($("ligne"), s.ligne); $("ligne").classList.toggle("mal", !!s.mal); texte($("detail"), s.detail || "");
  b.hidden = v === undefined; b.classList.toggle("vague", v < 0); if (v >= 0) { b.firstChild.style.transform = `scaleX(${v})`; b.setAttribute("aria-valuenow", Math.floor(v * 100)); } else { b.firstChild.style.transform = ""; b.removeAttribute("aria-valuenow"); }
  compteur();
  const a = s.actions || [], cle = JSON.stringify(a.map(x => [x[0], x[2], !!x[3]]));
  if (cle !== cleActions) { cleActions = cle; $("actions").replaceChildren(...a.map(([t, , icone, disabled], i) => bouton(t, () => situation().actions?.[i]?.[1](), { icone, disabled: !!disabled }))); }
}

// ---------- Serveur ----------
async function serveur() {
  let s; try { s = await call("server_status"); } catch (e) { s = { ok: false, ...faute(e) }; }
  const revient = E.serveur && !E.serveur.ok && s.ok; E.serveur = s; const b = $("serveur");
  b.dataset.etat = !s.ok ? "coupe" : s.ping > 180 ? "lent" : "bon"; phare();
  b.lastElementChild.textContent = !s.ok ? "Serveur injoignable" : `${s.online > 0 ? pluriel(s.online, "joueur") + " en ligne · " : "En ligne · "}${nb(s.ping)} ms`;
  b.title = s.ok ? `Délai jusqu’au serveur : ${nb(s.ping)} ms${s.playing > 0 ? ` · ${nb(s.playing)} en partie` : ""}. Clique pour actualiser.` : dire(s) + " Clique pour réessayer.";
  if (revient && horsLigne()) controle(true); rend();
}
$("serveur").onclick = () => { $("serveur").dataset.etat = "attente"; serveur(); if (horsLigne()) controle(false); };
const saison = async () => { try { const f = await call("season_refresh"); habille(f); return true; } catch { return false; } };

// ---------- Fenêtre et clavier ----------
$("reduire").onclick = () => win.minimize(); $("agrandir").onclick = () => win.toggleMaximize(); $("fermer").onclick = () => win.close();
const forme = async () => { const m = await win.isMaximized().catch(() => false); $("agrandir").replaceChildren(dessin(m ? "restaurer" : "agrandir")); $("agrandir").setAttribute("aria-label", m ? "Restaurer" : "Agrandir"); };
let formeTard = 0; addEventListener("resize", () => { clearTimeout(formeTard); formeTard = setTimeout(() => { forme(); const l = mesure(); if (bouge.length && (l > largeur * 1.12 || l < largeur * .6)) calques(saisonVue().art?.layers || []); }, 350); });
addEventListener("contextmenu", e => e.preventDefault());
addEventListener("keydown", e => { if (e.key === "F5" || (e.ctrlKey && ["r", "p", "f", "g", "j", "u"].includes(e.key.toLowerCase()))) e.preventDefault(); const n = e.altKey && ["accueil", "notes", "modes", "jeu", "reglages"][+e.key - 1]; if (n) { e.preventDefault(); va(n); } });

// ---------- Événements du launcher ----------
T.event.listen("pc-progress", ({ payload: p }) => {
  const o = E.op; if (!o) return; const now = performance.now();
  if (o.vu && p.net >= o.vu.net) { const dt = (now - o.vu.at) / 1000; if (dt >= .5) { const d = (p.net - o.vu.net) / dt; o.debit = o.debit ? o.debit * .7 + d * .3 : d; o.vu = { at: now, net: p.net }; } } else { o.vu = { at: now, net: p.net }; }
  if (p.phase === "retry") o.debit = 0; o.p = p; rend();
});
T.event.listen("game", ({ payload: g }) => {
  const avantPhase = E.game.phase; E.game = g; if (g.phase === "running") partieDepuis = Date.now() - g.seconds * 1000;
  if (g.phase === "idle" && avantPhase !== "idle") { E.faute = g.last?.error || null; call("set_prefs", { change: {} }).then(p => { E.prefs = p; }, () => {}); controle(true); serveur(); }
  reveille(); if (page === "jeu") pageJeu(); rend();
});
T.event.listen("play", () => { if (E.game.phase === "idle" && !E.op && installe() && !vieux().length && !horsLigne()) lance(); });
T.event.listen("close-blocked", async () => {
  if (await demande("Une installation est en cours", "Si tu fermes maintenant, elle se met en pause. Elle reprendra au même endroit.", [["", "Continuer"], ["oui", "Mettre en pause et fermer", "fort"]]) !== "oui") return;
  if (E.op) E.op.stop = true; await call("library_stop"); for (let i = 0; E.op && i < 100; i++) await new Promise(r => setTimeout(r, 100)); call("quit_app");
});

// ---------- Démarrage ----------
(async () => {
  va("accueil"); forme();
  let b; try { b = await call("boot"); } catch (e) { E.faute = faute(e); }
  if (b) { Object.assign(E, { version: b.version, prefs: b.prefs, links: b.links, game: b.game, engine: b.engine }); if (b.game.phase === "running") partieDepuis = Date.now() - b.game.seconds * 1000; if (b.game.last?.error) E.faute = b.game.last.error; }
  root.classList.toggle("calme", calme()); root.classList.toggle("anime", E.prefs.motion === "full"); habille(b?.feed || await fetch("saison/flux.json").then(r => r.json()).catch(() => null)); if (!flux) decor(); reveille();
  try { E.lib = await call("library", { action: "local", ids: [], parent: "" }); recale(); } catch (e) { const f = faute(e); if (f.code !== "busy") E.faute = f; }
  rend(); serveur(); saison();
  if (!E.lib || E.game.phase === "idle") { const c = controle(!b?.play); c.finally?.(() => {}); await Promise.race([c, new Promise(r => setTimeout(r, 9000))]); }
  E.pret = true; rend(); if (b?.play && installe() && !vieux().length && !horsLigne() && !E.op) lance();
  setInterval(() => { if (!document.hidden) compte(); }, 60000);
  // le serveur est interrogé quatre fois moins souvent quand la fenêtre est au second plan
  let ronde = 0; setInterval(() => { if (document.hidden ? E.serveur && !E.serveur.ok : document.hasFocus() || ++ronde % 4 === 0) serveur(); }, 30000);
  setInterval(() => { if (E.game.phase === "idle") { saison(); controle(true); } }, 15 * 60000);
})();
