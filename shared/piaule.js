// La piaule : règles partagées. Tailles, revêtements, couleurs, limites, et la vérification de tout ce qu'un joueur envoie.
const CAT = require("./piauleCatalogue"), COCHONS = require("./cochons");
/** 24 teintes pour tout : murs, sols, plafonds et meubles. */
const TEINTES = ["ffffff", "e9e3d6", "c9b79c", "8b6a4a", "4a3425", "9aa3ab", "4b535c", "1f2227", "f7c6d0", "e8799a", "d0385a", "8e1f35", "ffb38a", "f07c3e", "ffd862", "d9a02c", "c9e08a", "6fae4f", "2f6b45", "9fe0d6", "2f9c9c", "8cc4f0", "3470c4", "7a5cc0"];
// Revêtements : un motif acheté se décline dans les 24 teintes. ou : m mur, s sol, p plafond
const R = (id, nom, prix, ou) => ({ id, nom, prix, ou });
const REVETEMENTS = [
  R("uni", "Peinture unie", 0, "msp"), R("duo", "Deux tons", 20, "m"), R("rayv", "Rayures droites", 25, "mp"), R("rayl", "Rayures larges", 25, "m"), R("rayh", "Rayures couchées", 25, "m"), R("lambris", "Lambris", 45, "mp"), R("moulures", "Moulures", 60, "m"), R("brique", "Briques", 50, "m"), R("briqueblanche", "Briques peintes", 50, "m"), R("pierre", "Pierres", 60, "ms"), R("metro", "Carrelage métro", 45, "m"), R("carreau", "Petits carreaux", 40, "ms"), R("beton", "Béton ciré", 35, "msp"), R("platre", "Enduit à la main", 30, "mp"), R("pois", "Pois", 30, "mp"), R("losange", "Losanges", 35, "ms"), R("chevronmur", "Chevrons", 35, "m"), R("ecailles", "Écailles", 45, "m"), R("fleurs", "Fleurs", 50, "m"), R("jungle", "Jungle", 65, "m"), R("damas", "Arabesques", 70, "m"), R("etoiles", "Étoiles", 40, "mp"), R("nuages", "Nuages", 45, "mp"), R("carte", "Carte du monde", 90, "m"), R("terrazzo", "Terrazzo", 45, "ms"), R("marbre", "Marbre", 80, "ms"), R("rondins", "Rondins", 60, "m"), R("toile", "Toile tissée", 30, "m"), R("art", "Art déco", 75, "m"), R("cochons", "Cochons partout", 60, "mp"), R("groins", "Groins", 60, "m"), R("graff", "Graffitis", 80, "m"), R("galaxie", "Galaxie", 90, "mp"), R("pixel", "Pixels", 45, "ms"), R("matelasse", "Matelassé", 90, "m"), R("acoustique", "Mousse de studio", 60, "mp"),
  R("parquet", "Parquet", 0, "s"), R("parquetlarge", "Parquet large", 40, "sp"), R("pointhongrie", "Parquet en chevrons", 70, "s"), R("mosaiquebois", "Parquet mosaïque", 60, "s"), R("moquette", "Moquette", 20, "s"), R("moquettebouclee", "Moquette épaisse", 45, "s"), R("carrelage", "Grand carrelage", 35, "s"), R("damier", "Damier", 45, "s"), R("hexagones", "Hexagones", 50, "ms"), R("ciment", "Carreaux de ciment", 70, "s"), R("tatami", "Tatami", 55, "s"), R("gazon", "Gazon", 45, "s"), R("sable", "Sable", 40, "s"), R("galets", "Galets", 50, "s"), R("metal", "Tôle striée", 50, "sm"), R("dalles", "Dalles de pierre", 50, "s"), R("liege", "Liège", 30, "sm"), R("lave", "Le sol est de la lave", 120, "s"), R("eau", "Eau claire", 110, "s"), R("disco", "Piste de danse", 160, "s"), R("parking", "Bitume", 25, "s"), R("caissons", "Caissons", 60, "p"), R("poutres", "Poutres", 65, "p"), R("dallesplafond", "Dalles de bureau", 15, "p"), R("ciel", "Ciel ouvert", 90, "p"), R("nuitetoilee", "Nuit étoilée", 90, "p")];
const REV = new Map(REVETEMENTS.map(r => [r.id, r]));
/** Tailles : largeur, profondeur, hauteur en mètres. */
const TAILLES = [{ id: 0, nom: "Chambre", w: 5, d: 5, h: 2.7, prix: 0 }, { id: 1, nom: "Studio", w: 7, d: 6, h: 2.7, prix: 250 }, { id: 2, nom: "Salon", w: 9, d: 7, h: 2.8, prix: 600 }, { id: 3, nom: "Appart", w: 12, d: 9, h: 3, prix: 1200 }, { id: 4, nom: "Loft", w: 15, d: 11, h: 3.4, prix: 2000 }, { id: 5, nom: "Hangar", w: 20, d: 14, h: 4.2, prix: 3200 }];
const AMBIANCES = ["jour", "doux", "soir", "nuit"];
const LIMITES = { objets: 400, lampes: 6, gens: 8, morceau: 12 * 1024 * 1024, bout: 48 * 1024, duree: 1200 };
const MUSIQUES = [{ sha: "jeu:sirop", titre: "Candy Crash!", artiste: "Le salon", url: "/audio/candy-crash.ogg" }, { sha: "jeu:salon", titre: "Original", artiste: "Le salon", url: "/audio/lobby.ogg" }, { sha: "jeu:nuit", titre: "Nuit sur le toit", artiste: "La piaule" }, { sha: "jeu:sieste", titre: "Sieste de cochon", artiste: "La piaule" }, { sha: "jeu:arcade", titre: "Salle d'arcade", artiste: "La piaule" }];
/** Décors tout faits : la pièce entière posée d'un coup, à la taille de la tienne. o(w, d, h) en centimètres. */
const DECORS = { autoroute: { nom: "L'aire d'autoroute, 3 h 12", m: ["duo", 5], s: ["carrelage", 5], p: ["uni", 1], a: 3, o: (w, d, h) => { const X = w / 2, Z = d / 2, L = [
  ["au8", 0, 145, -Z, 0], ["au9", 0, h - 25, -Z, 0], ["au1", -X + 50, 0, -Z + 42, 0], ["au2", X - 72, 0, -Z + 42, 0], ["au3", 0, 0, 20, 0], ["au7", -35, 77, 12, 20], ["au4", -X + 55, 0, Z - 75, 60], ["au5", X - 38, 0, 10, 0], ["au6", X - 45, 0, Z - 60, 15], ["au10", -X, 165, 10, 90], ["au11", 0, h, 10, 0]];
  if (w >= 700) L.push(["au3", X - 120, 0, Z - 130, 90], ["au11", X - 130, h, -40, 0], ["au11", -X + 130, h, -40, 0]); return L.map(o => [...o.map(Math.round.bind(null)).map((v, i) => i ? v : o[0]), 10, 100]); } } };
const REMISE = .7;
/** Ce qu'il manque au joueur pour un décor, et son prix (30 % de moins que pièce par pièce). */
function decorPour(acc, id, t) {
  const D = Object.hasOwn(DECORS, id) ? DECORS[id] : null, T = TAILLES[t]; if (!D || !T) return null; const o = D.o(T.w * 100, T.d * 100, Math.round(T.h * 100)), a = new Set(acc.unlocked?.deco || []);
  const manque = [...new Set([...o.map(q => q[0]), "r:" + D.m[0], "r:" + D.s[0], "r:" + D.p[0]])].filter(i => prixDe(i) > 0 && !a.has(i)); return { D, o, manque, prix: Math.round(manque.reduce((s, i) => s + prixDe(i), 0) * REMISE / 10) * 10 };
}
const neuve = () => ({ v: 1, t: 0, m: [["uni", 0], ["uni", 0], ["uni", 0], ["uni", 0]], s: ["uni", 0], p: ["uni", 0], o: [], a: 0 });

const ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
/** Le joueur a-t-il cet article ? Les cochons du passe se posent en statue dès qu'on les a gagnés (cs:cochon_…). */
function possede(acc, id) {
  if (typeof id !== "string") return false;
  if (id.startsWith("cs:")) return COCHONS.estCochon(id.slice(3)) && !!acc.unlocked?.bags?.includes(id.slice(3));
  const o = CAT.OBJETS.get(id); return !!o && (!o.prix || !!acc.unlocked?.deco?.includes(id));
}
const aRevetement = (acc, id) => { const r = REV.get(id); return !!r && (!r.prix || !!acc.unlocked?.deco?.includes("r:" + id)); };
const aTaille = (acc, t) => !!TAILLES[t] && (!TAILLES[t].prix || !!acc.unlocked?.deco?.includes("t:" + t));
/** Prix de n'importe quel article : objet, r:revêtement, t:taille. null s'il n'existe pas ou ne s'achète pas. */
function prixDe(id) { if (typeof id !== "string") return null; if (id.startsWith("r:")) return REV.get(id.slice(2))?.prix ?? null; if (id.startsWith("t:")) return TAILLES[+id.slice(2)]?.prix ?? null; return CAT.OBJETS.get(id)?.prix ?? null; }
/** Un objet posé : [id, x, y, z (cm), angle (degrés), teinte, taille (%)]. Rend une copie propre, ou null. */
function objet(o, T) {
  if (!Array.isArray(o) || o.length !== 7 || typeof o[0] !== "string" || !(CAT.OBJETS.has(o[0]) || o[0].startsWith("cs:") && COCHONS.estCochon(o[0].slice(3)))) return null;
  const [id, x, y, z, a, c, e] = o, W = Math.round(T.w * 50), D = Math.round(T.d * 50);
  return ent(x, -W, W) && ent(y, 0, Math.round(T.h * 100)) && ent(z, -D, D) && ent(a, 0, 359) && ent(c, 0, TEINTES.length - 1) && ent(e, 40, 250) ? [id, x, y, z, a, c, e] : null;
}
const revetement = (r, ou) => Array.isArray(r) && REV.get(r[0])?.ou.includes(ou) && ent(r[1], 0, TEINTES.length - 1) ? [r[0], r[1]] : null;
/** Piaule relue depuis un compte : tout ce qui est faux est remplacé ou retiré. */
function relit(p) {
  const n = neuve(); if (!p || typeof p !== "object") return n; if (TAILLES[p.t]) n.t = p.t; if (ent(p.a, 0, AMBIANCES.length - 1)) n.a = p.a; n.ferme = p.ferme ? 1 : 0;
  if (Array.isArray(p.m)) for (let i = 0; i < 4; i++) n.m[i] = revetement(p.m[i], "m") || n.m[i]; n.s = revetement(p.s, "s") || n.s; n.p = revetement(p.p, "p") || n.p;
  if (Array.isArray(p.o)) for (const o of p.o.slice(0, LIMITES.objets)) { const q = objet(o, TAILLES[n.t]); if (q) n.o.push(q); } return n;
}
module.exports = { DECORS, decorPour, ...CAT, TEINTES, REVETEMENTS, REV, TAILLES, AMBIANCES, LIMITES, MUSIQUES, neuve, relit, objet, revetement, possede, aRevetement, aTaille, prixDe };
