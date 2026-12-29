// Braquage : rondes, vision, silence, étranglement, bruit, butin, victoire et défaite.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const { salle } = require("./heist-salle.cjs"), H = require("../shared/heist"), { Nav } = require("../src/heist-nav");
const lieux = fs.readdirSync(path.join(__dirname, "../public/data/maps")).filter(f => /^heist-.*\.json$/.test(f)).map(f => f.slice(6, -5));
const poser = (p, g, dist, dos = false, haut = "idle") => { const a = g.ry + (dos ? Math.PI : 0); p.x = g.x + Math.sin(a) * dist; p.z = g.z + Math.cos(a) * dist; p.y = g.y; p.anim = haut; p.ry = Math.atan2(g.x - p.x, g.z - p.z); };
const seul = (S, i) => { for (const g of S.h.guards) if (g.i !== i) { g.x += 500; g.out = "x"; } return S.h.guards[i]; };
const loin = p => { p.x = 900; p.z = 900; };

for (const id of lieux) test("Rondes de « " + id + " » : personne ne reste coincé ni ne traverse les murs", () => {
  const S = salle(id, { diff: 5 }); try {
    S.h.god = true; S.go(); loin(S.joueur.p); const nav = Nav.of(S.M), vu = S.h.guards.map(() => new Set()), hors = new Set();
    S.avance(240, () => { for (const g of S.h.guards) { vu[g.i].add(g.k); if (S.h.tickN % 30 === 0) { const a = nav.nearest(g.x, g.y, g.z, 1); if (a < 0 || Math.hypot(nav.X(a) - g.x, nav.Z(a) - g.z) > 0.6) hors.add(g.def.id); } } });
    const lents = S.h.guards.filter(g => g.route && vu[g.i].size < Math.min(3, g.route.length)).map(g => g.def.id + " " + g.look);
    assert.deepEqual([...hors], [], "gardes hors du sol"); assert.deepEqual(lents, [], "rondes bloquées"); assert.equal(S.h.phase, "live"); assert.equal(S.h.guards.filter(g => g.st !== "ronde").length, 0, "personne n'est méfiant sans raison");
  } finally { S.fin(); }
});
test("Vision : jamais repéré d'un coup, plus vite de près, sauf collé au garde", () => {
  const temps = {}; for (const d of [1, 3, 6, 10]) { const S = salle("banque"); try { S.go(); S.h.frozen = true; const g = seul(S, S.h.guards.findIndex(q => q.def.poste && q.look === "police" && q.y > 0 && q.y < 1)); g.anim = "garde"; poser(S.joueur.p, g, d); const t0 = S.t; S.h.libre = () => true; S.avance(12, () => S.h.guards[g.i].st !== "alerte"); temps[d] = (S.t - t0) / 1000; } finally { S.fin(); } }
  assert.ok(temps[1] < 0.6, "collé : " + temps[1]); assert.ok(temps[3] > 0.8 && temps[3] < 2, "3 m : " + temps[3]); assert.ok(temps[6] > temps[3] && temps[10] > temps[6], JSON.stringify(temps)); assert.ok(temps[10] > 2.6, "10 m : " + temps[10]);
});
test("Repéré : le garde dégaine puis tire, alarme et défaite ; tué avant, rien ne se passe", () => {
  for (const tue of [false, true]) { const S = salle("banque"); try { S.go(); S.h.frozen = true; const g = seul(S, 1); S.h.libre = () => true; g.anim = "garde"; poser(S.joueur.p, g, 3); S.avance(6, () => g.st !== "alerte"); assert.equal(g.st, "alerte"); if (tue) S.h.damage("j0", String(g.i), 50, "pistol_sil", null, true); loin(S.joueur.p); S.avance(8); assert.equal(S.h.phase, tue ? "live" : "perdu"); assert.equal(S.recu("h:alarme").length, tue ? 0 : 1); if (tue) assert.equal(S.h.stats.morts, 1); } finally { S.fin(); } }
});
test("Une balle dans la tête ou trois dans le corps", () => { const S = salle("banque"); try { S.go(); S.h.frozen = true; const g = seul(S, 2); loin(S.joueur.p); S.h.damage("j0", "2", 20, "pistol_sil", null, false); S.h.damage("j0", "2", 20, "pistol_sil", null, false); assert.equal(g.out, ""); S.h.damage("j0", "2", 20, "pistol_sil", null, false); assert.equal(g.out, "corps"); } finally { S.fin(); } });
test("Un collègue voit tomber : il faut le faire taire avant qu'il tire", () => {
  for (const vite of [true, false]) { const S = salle("banque"); try { S.go(); S.h.frozen = true; S.h.libre = () => true; loin(S.joueur.p); const g = S.h.guards.find(q => q.duo), o = g.duo; for (const q of S.h.guards) if (q !== g && q !== o) q.out = "x"; o.anim = g.anim = "discute"; o.ry = Math.atan2(g.x - o.x, g.z - o.z); S.h.damage("j0", String(g.i), 90, "pistol_sil", null, true); assert.equal(o.st, "alerte"); S.avance(0.7); if (vite) S.h.damage("j0", String(o.i), 90, "pistol_sil", null, true); S.avance(6); assert.equal(S.h.phase, vite ? "live" : "perdu"); } finally { S.fin(); } }
});
test("Étranglement : réussi en martelant la touche, mortel sinon ; refusé de face", () => {
  for (const cps of [9, 0]) { const S = salle("banque"); try { S.go(); S.h.frozen = true; const g = seul(S, 1); S.h.libre = () => true; g.anim = "garde"; poser(S.joueur.p, g, 1, false); S.h.god = true; S.joueur.dit("h:grab"); assert.equal(S.h.grabs.size, 0, "de face"); poser(S.joueur.p, g, 1, true); S.joueur.dit("h:grab"); assert.equal(S.h.grabs.size, 1); let n = 0; const t0 = S.t; S.avance(9, t => { while (cps && n < (t - t0) / 1000 * cps) { n++; S.joueur.dit("h:spam", 1); } return S.h.grabs.size > 0; }); if (cps) { assert.equal(g.out, "etrangle"); assert.equal(S.h.phase, "live"); } else { assert.ok(S.joueur.p.dead); assert.equal(S.h.phase, "alarme"); } } finally { S.fin(); } }
});
test("La barre se gagne avec 5 appuis par seconde au niveau 1 et résiste au plus dur", () => { const besoin = d => { const P = H.params(d); return P.force * 1.12 / H.PRISE.pousse; }; assert.ok(besoin(1) < 4.5, besoin(1)); assert.ok(besoin(5) < 9.5, besoin(5)); assert.ok(besoin(40) < 11, besoin(40)); });
test("Un objet lancé attire un garde, puis il retourne à sa place", () => { const S = salle("banque"); try { S.go(); loin(S.joueur.p); const g = seul(S, 1); const p = S.joueur.p; S.h.noise(g.x + 5, g.y, g.z, 15, "objet", S.t); assert.equal(g.st, "suspect"); S.avance(3); assert.equal(g.st, "cherche"); S.avance(60); assert.equal(g.st, "ronde"); assert.ok(p); } finally { S.fin(); } });
test("Un corps découvert donne l'alarme, un corps caché non", () => { for (const cache of [false, true]) { const S = salle("banque"); try { S.go(); S.h.frozen = true; loin(S.joueur.p); S.h.libre = () => true; const [a, b] = S.h.guards; for (const q of S.h.guards) if (q !== a && q !== b) q.out = "x"; b.x = a.x + 300; S.h.damage("j0", "0", 90, "pistol_sil", null, true); a.body.hidden = cache; b.x = a.x; b.z = a.z + 6; b.y = a.y; b.ry = Math.PI; b.anim = "garde"; S.avance(18); assert.equal(S.h.phase, cache ? "live" : "perdu"); } finally { S.fin(); } } });
test("Tout le butin dans le sac : victoire, étoiles, prime et record", () => { const S = salle("banque", { joueurs: 2 }); try { S.go(); S.h.god = true; S.h.frozen = true; for (const g of S.h.guards) g.out = "x"; for (const [i, l] of S.h.loot.entries()) { if (!l.on) continue; const j = S.J[i % 2]; j.p.x = l.def.p[0]; j.p.y = l.def.p[1] - 0.8; j.p.z = l.def.p[2]; j.dit("h:hold", { k: "butin", i }); S.avance(l.t + 0.2); assert.equal(l.by, j.sid, "butin " + i); } assert.equal(S.h.phase, "gagne"); const f = S.recu("h:fini")[0][1]; assert.ok(f.win && f.st >= 2 && f.prime.total > 1e5); assert.equal(S.joueur.acc.stats.heistWins, 1); assert.ok(S.joueur.acc.heist.stars >= 2); } finally { S.fin(); } });
test("Tournée : le lieu change, la difficulté monte sans fin, 3 vies", () => { assert.ok(H.diffOf(10) > H.diffOf(2)); for (const k of ["jauge", "force", "vue"]) assert.ok(H.params(30)[k] > H.params(3)[k]); assert.ok(H.params(200).degaine > 0.7); const n = H.LIEUX.length, l = Array.from({ length: n }, (_, i) => H.lieuOf(5, i + 1)); assert.equal(new Set(l).size, n); });

// ---------- essais ajoutés après la recette en vraie partie ----------
const devant = (p, q, d = 1) => { Object.assign(p, { x: q[0] + d, y: q[1] - 0.4, z: q[2] }); };
const vide = h => { for (const g of h.guards) { g.x += 500 + g.i * 60; g.home[0] += 500; } h.frozen = true; return h; };

test("Casque : la première balle dans la tête le fait sauter, la deuxième tue", () => {
  const S = salle("banque", { diff: 3 }).go(), g = S.h.guards[0]; S.h.frozen = true; g.casque = true;
  S.h.damage("j0", "0", 40, "pistol_sil", null, true); assert.equal(g.out, ""); assert.equal(g.casque, false); assert.equal(g.st, "alerte");
  S.h.damage("j0", "0", 40, "pistol_sil", null, true); assert.equal(g.out, "tete"); S.fin();
});
test("Serrure, badge et console : refus clair, puis ça marche ; bouger interrompt", () => {
  const S = salle("banque", { diff: 3 }).go(), h = vide(S.h), j = S.joueur, L = [...h.locks.values()], c = L.find(l => l.type === "carte"), k = L.find(l => l.type !== "carte");
  devant(j.p, [k.x, k.y + 0.4, k.z]); j.dit("h:hold", { k: "serrure", i: k.id }); S.avance(1); j.p.x += 1; S.avance(0.2); assert.equal(h.holds.size, 0, "bouger interrompt");
  j.p.x -= 1; j.dit("h:hold", { k: "serrure", i: k.id }); S.avance(6); assert.ok(k.open); assert.equal(S.room.props.get(k.id).alive, false, "la porte s'ouvre");
  devant(j.p, [c.x, c.y + 0.4, c.z]); j.dit("h:hold", { k: "serrure", i: c.id }); assert.equal(h.holds.size, 0); assert.ok(S.recu("h:no").length);
  h.badge = true; j.dit("h:hold", { k: "serrure", i: c.id }); S.avance(1); assert.ok(c.open);
  devant(j.p, S.M.data.heist.postes[0].p, 0.8); j.dit("h:hold", { k: "poste", i: 0 }); S.avance(4); assert.ok(h.camOff > S.t); S.fin();
});
test("Cachette : trois corps au plus, et vide de nouveau à la partie suivante", () => {
  const ranger = S => { const h = vide(S.h), j = S.joueur, q = S.M.data.heist.cachettes[0].p; let n = 0; for (let i = 0; i < 4; i++) { const g = h.guards[i]; g.st = "ronde"; h.down(g, "crosse", "j0", S.t); devant(j.p, q, 0.6); g.body.x = j.p.x; g.body.y = j.p.y; g.body.z = j.p.z; j.dit("h:hold", { k: "corps", i }); S.avance(0.9); j.dit("h:hold", { k: "cacher", i: 0 }); S.avance(1.4); if (g.hidden) n++; } return n; };
  for (let k = 0; k < 2; k++) { const S = salle("banque").go(); assert.equal(ranger(S), 3); S.fin(); }
});
test("Le regard compte pour saisir, pas l'orientation du corps", () => {
  const S = salle("banque").go(), h = vide(S.h), j = S.joueur, g = h.guards[0]; Object.assign(j.p, { x: 0, y: 0, z: -40, ry: Math.PI }); Object.assign(g, { x: 0, y: 0, z: -38.8, ry: 0 });
  h.libre = () => true; j.dit("h:grab", { ry: 0 }); assert.equal(h.grabs.size, 1); S.fin();
});
test("Connexion coupée : la prise attend, les gardes ne voient plus le joueur, le corps porté tombe", () => {
  const S = salle("banque", { joueurs: 2 }).go(), h = vide(S.h), j = S.joueur, g = h.guards[0]; h.libre = () => true; Object.assign(j.p, { x: 0, y: 0, z: -40, ry: 0 }); Object.assign(g, { x: 0, y: 0, z: -38.8, ry: 0 });
  j.dit("h:grab", { ry: 0 }); h.onDrop("j0"); const v = h.grabs.get("j0").v; S.avance(8); assert.equal(h.phase, "live"); assert.equal(h.grabs.get("j0").v, v);
  const recus = []; h.sync({ sessionId: "j0", send: (k, m) => recus.push([k, m]) }); assert.ok(recus.some(m => m[0] === "h:prise")); assert.equal(h.crew.get("j0").absent, false);
  h.onDrop("j0"); h.onLeave("j0"); assert.equal(g.out, "etrangle", "parti en pleine prise : l'équipe n'est pas punie"); assert.equal(h.phase, "live"); S.fin();
});
test("Un corps vu par un garde aussitôt réduit au silence peut être découvert par un autre", () => {
  const S = salle("banque").go(), h = vide(S.h), [a, b, c] = h.guards; h.down(a, "crosse", "j0", S.t); a.body.vu = true; h.alert(b, "corps", S.t, "", 3, [0, 0, 0]); h.down(b, "tete", "j0", S.t);
  assert.equal(a.body.vu, false); assert.equal(c.out, ""); S.fin();
});
test("Atouts : brouilleur une seule fois, poches (trois objets et un réveil), repérage", () => {
  const S = salle("banque", { diff: 3 }); S.h.crew.get("j0").at = ["brouilleur", "poches", "repere"]; S.h.unlocked = () => true; S.h.run = { atouts: {}, vies: 3, score: 0, level: 1, seed: 1 }; S.go(); const h = S.h, c = h.crew.get("j0"), j = S.joueur;
  assert.deepEqual(c.objs, ["reveil"]); assert.ok(h.guards.every(g => g.mark > S.t)); const q = h.cams[0]; j.p.x = q.c.p[0]; j.p.z = q.c.p[2]; j.dit("h:jam", {}); const t = q.off; assert.ok(t > S.t); S.avance(1); j.dit("h:jam", {}); assert.equal(q.off, t); S.fin();
});
test("Arrivée après la fin et spectateur : l'écran de fin est envoyé", () => {
  const S = salle("banque").go(), h = S.h; h.stats.valeur = 1000; h.end(true); const recus = []; h.sync({ sessionId: "visiteur", send: (k, m) => recus.push([k, m]) }); const f = recus.find(m => m[0] === "h:fini"); assert.ok(f && f[1].spec && f[1].win); S.fin();
});
test("Corps aperçu de loin : le garde vient voir d'abord ; tué ou corps rangé à temps, rien ne se passe", () => {
  for (const cas of ["rien", "tue", "range"]) {
    const S = salle("banque").go(), h = vide(S.h), [a, b, c] = h.guards; h.libre = () => true; for (const g of h.guards) if (g !== a && g !== b && g !== c) g.out = "x"; const p = S.M.data.heist.entrees[0].p;
    Object.assign(a, { x: p[0], y: p[1], z: p[2] }); h.down(a, "crosse", "j0", S.t); Object.assign(b, { x: p[0], y: p[1], z: p[2] - 9, ry: 0, anim: "garde" }); S.joueur.p.x += 400;
    S.avance(1.6); assert.ok(b.trouve, "il l'a remarqué"); assert.equal(b.st === "alerte", false, "pas encore sûr"); assert.equal(h.stats.corps, 0);
    if (cas === "tue") { h.down(b, "tete", "j0", S.t); assert.equal(a.body.vu, false); } if (cas === "range") { a.body.hidden = a.hidden = true; }
    S.avance(14); assert.equal(h.phase, cas === "rien" ? "perdu" : "live", cas); if (cas === "range") assert.equal(b.trouve, null); S.fin();
  }
});
test("Taille de l'équipe : seul, les gardes laissent un peu plus de temps qu'à quatre", () => {
  const T = [1, 2, 3, 4].map(n => H.equipe(H.params(1), n)); for (let k = 1; k < 4; k++) assert.ok(T[k].degaine < T[k - 1].degaine && T[k].temoin < T[k - 1].temoin); assert.ok(T[0].reserve > T[3].reserve);
});
