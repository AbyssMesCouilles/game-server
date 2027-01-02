// Flux du launcher PC : tout ce qui change avec la saison arrive d'ici (nom, dates, couleurs, visuels, icône, nouveautés,
// notes de version, modes). Le launcher garde la dernière réponse sur son disque et reste habillé sans connexion.
// Une saison = un dossier public/img/launcher/s<numéro>/ avec saison.json et ses images : rien d'autre à changer, ni ici
// ni dans le .exe. Aucune donnée de compte ne passe par ce fichier.
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"), zlib = require("node:zlib");
const PASS = require("../shared/pass"), MX = require("../shared/modes"), AC = require("../shared/attrapeCochon");
const PUB = path.join(__dirname, "../public"), ART = "/img/launcher/";
const sha = data => crypto.createHash("sha256").update(data).digest("hex");
const TYPES = new Set([".webp", ".jpg", ".png", ".ico"]);

// ---------- Images : adresse, empreinte et taille, vérifiées par le launcher ----------
const known = new Map();
/** Description vérifiable d'un fichier public, ou null s'il n'existe pas. Relue seulement quand le fichier change. */
function asset(url) {
  if (typeof url !== "string" || !/^\/img\/[\w@./-]+$/.test(url) || url.includes("..") || !TYPES.has(path.extname(url))) return null;
  const file = path.join(PUB, url);
  let st; try { st = fs.statSync(file); } catch { return null; }
  const hit = known.get(url);
  if (hit && hit.mtime === st.mtimeMs && hit.desc.size === st.size) return hit.desc;
  const desc = { url, sha: sha(fs.readFileSync(file)), size: st.size };
  known.set(url, { mtime: st.mtimeMs, desc });
  return desc;
}
const read = file => { try { return JSON.parse(fs.readFileSync(path.join(PUB, file), "utf8")); } catch { return null; } };

// ---------- Saison ----------
/** Habillage d'une saison. Sans dossier dédié : l'affiche du jeu et les couleurs neutres du launcher. */
function season(now) {
  const s = PASS.seasonAt(now), dir = ART + "s" + s.id + "/", look = read(dir + "saison.json") || {};
  const poster = asset(dir + "affiche.webp") || asset(`/img/season${s.id}.jpg`);
  const pile = list => (list || []).map(({ src, ...how }) => ({ image: asset(dir + src), ...how })).filter(l => l.image), layers = pile(look.layers), n = look.night;
  return {
    look,
    dir,
    data: {
      id: s.id, name: s.name, title: s.title, start: s.start, end: s.end, levels: s.levels, max: s.max,
      tagline: look.tagline || "", theme: look.theme || null,
      icon: asset(dir + "icone.ico") || asset(ART + "icone.ico"),
      art: { poster, focus: look.focus || [0.5, 0.4], layers, particles: look.particles || null },
      // Mode nuit : son propre décor, ses couleurs et son icône. null = le launcher garde l'habillage de jour.
      night: n ? { tagline: n.tagline || look.tagline || "", theme: n.theme || null, icon: asset(dir + "nuit/icone.ico"),
        art: { poster: asset(dir + "nuit/affiche.webp") || poster, focus: n.focus || look.focus || [0.5, 0.4], layers: pile(n.layers), particles: n.particles || null } } : null,
    },
  };
}

// ---------- Notes de version ----------
let notesAt = 0, notes = null;
/** shared/patchnotes.json, de la version en cours à la plus ancienne. */
function patchnotes() {
  const file = path.join(__dirname, "../shared/patchnotes.json"), at = fs.statSync(file).mtimeMs;
  if (at !== notesAt) {
    const { history = [], ...now } = JSON.parse(fs.readFileSync(file, "utf8"));
    notes = [now, ...history].map(({ version, title, date, sections }) => ({ version, title, date, sections }));
    notesAt = at;
  }
  return notes;
}

// ---------- Modes : la même liste que le jeu (public/index.html), jamais recopiée à la main ----------
const PACK = { decharge: "decharge", escalade: "escalade", reverse: "escalade", dance: "dance", lava: "temporary", heist: "heist", minuit: "minuit", cochon: "cochon" };
const PHOTO = { playground: "city", "1v1": "conteneur", "2v2": "harbor", "1v2": "nuclear", escalade: "tokyo", reverse: "construction", dance: "funfair", lava: "lune", decharge: "decharge", minuit: "heist-musee", heist: "heist-casino", cochon: "cochon-petitdej" };
const plain = s => s.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/^[^\p{L}\p{N}]+/u, "").trim();
let pageAt = 0, cards = [];
function modes(now, poster, dir) {
  const file = path.join(PUB, "index.html"), at = fs.statSync(file).mtimeMs;
  if (at !== pageAt) {
    const html = fs.readFileSync(file, "utf8"), one = /<button class="mode-big[^"]*" data-mode="([\w-]+)"[^>]*><b>(.*?)<\/b><span>(.*?)<\/span><i>(.*?)<\/i>/g;
    cards = [...html.matchAll(one)].map(([, id, name, text, info]) => ({ id, name: plain(name), text: plain(text), info: plain(info) }));
    pageAt = at;
  }
  return cards.filter(m => (m.id !== "lava" || MX.lavaOpen(now)) && (m.id !== "cochon" || AC.ouvert(now))).map(({ id, name, text, info }) => {
    // Le mode verrouillé n'annonce rien de plus que le jeu.
    if (id === "morne") return { id, name, text: "", players: "", tag: "Bientôt disponible", locked: true, pack: null, image: null };
    const parts = info.split(" · "), players = parts.find(p => /joueur|^tous$/i.test(p)) || "";
    return {
      id, name, text, players, tag: parts.filter(p => p !== players).join(" · "), locked: false, pack: PACK[id] || "base",
      image: asset(`${ART}modes/${id}.webp`) || asset(`/img/maps/${PHOTO[id] || ""}.jpg`) || poster,
      night: asset(`${dir}nuit/${id}.webp`) || asset(`/img/maps/${PHOTO[id] || ""}@night.jpg`),
    };
  });
}

// ---------- Nouveautés mises en avant ----------
/** Les nouveautés choisies pour la saison (saison.json), précédées de la première rubrique des notes si elle est nouvelle. */
function slides({ look, dir, data }, list) {
  const chosen = (look.slides || []).map(({ image, ...s }) => ({ ...s, image: asset(image?.startsWith("/") ? image : dir + image) || data.art.poster, night: asset(dir + look.night?.slides?.[s.section]) }));
  const first = list[0]?.sections?.[0];
  // Jamais l'affiche du fond en double : l'image de la rubrique, sinon celle prévue par la saison (« news »).
  const vue = r => { const own = asset(r.image); return { image: own || asset(look.news) || data.art.poster, night: own ? null : asset(dir + look.night?.news) || data.night?.art.poster || null }; };
  if (first && !chosen.some(s => s.section === first.title))
    chosen.unshift({ kicker: list[0].version, title: first.title, text: first.intro || first.items?.[0] || "", section: first.title, ...vue(first) });
  return chosen.slice(0, 6);
}

const PACKS = {
  base: ["Jeu de base", "Salon, casier, Playground, duels et leurs cartes"],
  heist: ["Braquage", "Infiltration, contrats, tournée infinie et leurs 22 lieux"],
  minuit: ["Minuit Bis", "Le casse du musée avec les échos de tes passages"],
  cochon: ["Attrape-cochon", "Les cinq arènes de l’événement"],
  piaule: ["La piaule", "Ta pièce à décorer et sa musique partagée"],
  decharge: ["Décharge", "Survie, Apocalypse et défis personnalisés"],
  escalade: ["Escalade d’armes", "Avec l’Escalade inversée"],
  dance: ["Valse des armes", "Une nouvelle arme toutes les 30 secondes"],
  temporary: ["Modes temporaires", "Le sol est de la lave"],
  effects: ["Effets avancés", "Effets graphiques à activer dans les paramètres du jeu"],
};

/** Tout le flux, à une date donnée. */
function build(now = Date.now()) {
  const s = season(now), list = patchnotes();
  return {
    format: 1,
    game: { version: list[0].version, title: list[0].title, date: list[0].date },
    season: s.data, slides: slides(s, list), modes: modes(now, s.data.art.poster, s.dir),
    packs: Object.fromEntries(Object.entries(PACKS).map(([id, [name, text]]) => [id, { name, text }])),
    notes: list, notice: String(process.env.LAUNCHER_NOTICE || "").slice(0, 240),
  };
}

/** Routes du launcher. rooms : liste des salles en cours (Colyseus), pour compter les joueurs en ligne. */
function mount(app, { rooms = async () => [] } = {}) {
  let cache = null, count = null;
  const feed = () => {
    if (!cache || cache.until < Date.now()) {
      const text = JSON.stringify(build());
      if (cache?.text === text) cache.until = Date.now() + 60e3;
      else cache = { text, gz: zlib.gzipSync(text), etag: `"${sha(text).slice(0, 24)}"`, until: Date.now() + 60e3 };
    }
    return cache;
  };
  app.get("/launcher/feed.json", (req, res) => {
    let f; try { f = feed(); } catch (e) { console.error("launcher :", e.message); return res.sendStatus(503); }
    res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache", ETag: f.etag, Vary: "Accept-Encoding" });
    if (req.headers["if-none-match"] === f.etag) return res.status(304).end();
    res.type("json");
    if (req.acceptsEncodings("gzip")) return res.set("Content-Encoding", "gzip").end(f.gz);
    res.end(f.text);
  });
  // Joueurs en ligne : une seule lecture des salles toutes les trois secondes, quel que soit le nombre de launchers ouverts.
  app.get("/launcher/status.json", async (_req, res) => {
    res.set({ "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
    if (!count || count.until < Date.now()) count = { until: Date.now() + 3000, job: Promise.resolve().then(rooms).catch(() => null) };
    const list = await count.job;
    if (!Array.isArray(list)) return res.json({ ok: true, version: patchnotes()[0].version, online: null, playing: null });
    const sum = test => list.reduce((n, r) => n + (test(r.name) ? r.clients || 0 : 0), 0);
    res.json({ ok: true, version: patchnotes()[0].version, online: sum(n => n === "social"), playing: sum(n => n !== "social") });
  });
}
module.exports = { build, mount, asset };
