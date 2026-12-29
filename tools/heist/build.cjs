// Construit les lieux du Braquage : node tools/heist/build.cjs [id …] (sans nom : tous).
// Pour chaque lieu : carte JSON, relevé des sols, trajets des rondes, puis contrôles (tout doit être atteignable à pied).
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", ".."), LIEUX = path.join(__dirname, "lieux"), OUT = path.join(ROOT, "public", "data", "maps"), LISTE = path.join(ROOT, "shared", "heist-lieux.json");
const log = console.log; console.log = () => {}; const maps = require("../../src/maps"); console.log = log;
const { releve, Nav } = require("../../src/heist-nav"), H = require("../../shared/heist");
const only = process.argv.slice(2).filter(a => !a.startsWith("-")), check = process.argv.includes("--controle");
const old = JSON.parse(fs.readFileSync(LISTE, "utf8")), liste = new Map(old.map(l => [l.id, l])); let bad = 0;

function build(file) {
  const t0 = Date.now(), L = require(path.join(LIEUX, file)), m = L.m, h = m.heist, o = L.o, err = [], M = maps.build(m.id, m), seeds = h.entrees.map(e => e.p);
  h.nav = releve(M, seeds); const nav = new Nav(h.nav), E = h.entrees[0].p;
  const at = (p, r, quoi) => { const a = nav.nearest(p[0], p[1], p[2], r); if (a < 0 || Math.hypot(nav.X(a) - p[0], nav.Z(a) - p[2]) > r || Math.abs(nav.Y[a] - p[1]) > 2.1) { err.push(`${quoi} (${p.slice(0, 3).join(", ")}) : aucun sol praticable à moins de ${r} m`); return null; } return [nav.X(a), nav.Y[a], nav.Z(a)]; };
  h.entrees.forEach(e => { if (at(e.p, 0.5, "Entrée « " + e.nom + " »") && !nav.path(...e.p.slice(0, 3), ...E.slice(0, 3), 4e5)) err.push(`Entrée « ${e.nom} » coupée des autres`); });
  h.butin.forEach((b, i) => { if (!H.BUTIN[b.k]) return err.push("Butin inconnu : " + b.k); const q = at(b.p, 1.7, `Butin ${i} ${b.k}`); if (q && !nav.path(...E.slice(0, 3), ...q, 4e5)) err.push(`Butin ${i} ${b.k} inaccessible (${b.p})`); });
  h.objets.forEach((b, i) => { if (!H.OBJETS[b.k]) return err.push("Objet inconnu : " + b.k); at(b.p, 1.6, `Objet ${i} ${b.k}`); });
  h.postes.forEach((b, i) => at(b.p, 1.5, "Console " + i)); h.cachettes.forEach((b, i) => at(b.p, 1.5, "Cachette " + i));
  let pas = 0; const ids = new Set();
  for (const g of h.gardes) {
    if (ids.has(g.id)) err.push("Deux gardes " + g.id); ids.add(g.id); const nom = `Garde ${g.id} (${g.look})`;
    if (g.poste) at(g.poste, 0.45, nom);
    if (g.route) { const n = g.route.length, k = g.boucle === false ? n - 1 : n; g.legs = []; for (const q of g.route) at(q, 0.5, nom); for (let i = 0; i < k; i++) { const a = g.route[i], b = g.route[(i + 1) % n], leg = nav.path(a[0], a[1], a[2], b[0], b[1], b[2], 4e5); if (!leg) err.push(`${nom} : pas de chemin de (${a.slice(0, 3)}) à (${b.slice(0, 3)})`); g.legs.push(leg || []); let p = a; for (const q of leg || []) { pas += Math.hypot(q[0] - p[0], q[2] - p[2]); p = q; } } }
    if (g.duo && !h.gardes.some(q => q.id === g.duo)) err.push(nom + " : collègue " + g.duo + " absent"); for (const e of h.entrees) { const p = g.poste || g.route[0]; if (Math.hypot(p[0] - e.p[0], p[2] - e.p[2]) < 7 && Math.abs(p[1] - e.p[1]) < 2) err.push(nom + " trop près de l'entrée « " + e.nom + " »"); }
  }
  for (const d of m.doors) { const n = nav.nearest(d.x, d.y, d.z, 0.6); if (n < 0) err.push(`Porte ${d.id} (${d.x}, ${d.y}, ${d.z}) bouchée`); }
  if (m.holes.length) for (const [x0, z0, x1, z1] of m.holes) for (let x = x0 + 0.4; x < x1; x += 0.8) for (let z = z0 + 0.4; z < z1; z += 0.8) if (!m.boxes.some(b => b.max[1] > -0.6 && b.max[1] < 0.4 && b.min[0] <= x && b.max[0] >= x && b.min[2] <= z && b.max[2] >= z) && !(h.vides || []).some(v => x > v[0] && x < v[2] && z > v[1] && z < v[3])) { err.push(`Trou dans le sol en (${x.toFixed(1)}, ${z.toFixed(1)})`); x = 1e9; break; }
  const P = [1, 2, 3, 4, 5], nb = P.map(d => h.gardes.filter(g => (g.d || 1) <= d).length + H.params(d).renforts), val = P.map(d => h.butin.filter(b => (b.d || 1) <= d).reduce((a, b) => a + (b.v || H.BUTIN[b.k].v), 0)), bu = P.map(d => h.butin.filter(b => (b.d || 1) <= d).length);
  const texte = JSON.stringify(m); if (!check && !err.length) fs.writeFileSync(path.join(OUT, m.id + ".json"), texte);
  if (!err.length) liste.set(o.id, { id: o.id, nom: o.nom, desc: o.desc, rang: o.rang || 2, theme: o.genre || "", cible: h.cible, gardes: nb, butin: bu, valeur: val, entrees: h.entrees.length, etages: L.floors.length, notes: h.notes });
  log(`${err.length ? "✗" : "✓"} ${o.id.padEnd(14)} ${m.boxes.length} boîtes, ${m.decor.length} détails, ${m.doors.length} portes, ${nb[0]}-${nb[4]} gardes, ${bu[0]}-${bu[4]} butins, ${nav.n} cases, ${Math.round(texte.length / 1024)} Ko, ${Date.now() - t0} ms`); for (const e of err.slice(0, 25)) log("   - " + e); if (err.length) bad++;
}
const files = fs.readdirSync(LIEUX).filter(f => f.endsWith(".cjs") && (!only.length || only.includes(f.replace(/^\d+-/, "").replace(".cjs", ""))));
for (const f of files) { try { build(f); } catch (e) { bad++; log("✗ " + f + " : " + e.message.split("\n")[0] + "\n" + (e.stack || "").split("\n").slice(1, 4).join("\n")); } }
if (!check) fs.writeFileSync(LISTE, "[\n" + [...liste.values()].sort((a, b) => a.rang - b.rang || (a.id < b.id ? -1 : 1)).map(l => JSON.stringify(l)).join(",\n") + "\n]\n");
process.exit(bad ? 1 : 0);
