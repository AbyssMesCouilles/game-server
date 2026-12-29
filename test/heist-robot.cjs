// Robot joueur du Braquage, sans navigateur : il avance accroupi, évite les cônes, attend, tire quand sa cible est seule, range les corps.
// Sert à mesurer si un lieu est faisable et en combien de temps : node test/heist-robot.cjs <lieu> <difficulté> <parties> [JSON de réglages]
const { salle } = require("./heist-salle.cjs"), H = require("../shared/heist"), { Nav } = require("../src/heist-nav");
const hyp = Math.hypot, angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function partie(lieu, diff, graine, { regle = null, limite = 1500, adresse = 1, trace = false } = {}) {
  const S = salle(lieu, { diff }), h = S.h, P = S.joueur.p, sid = S.joueur.sid, nav = Nav.of(S.M), D = h.D, rnd = H.mulberry(graine * 7717 + diff);
  h.seed = graine * 1013 + 7; const vrai = H.params; h.setup(); if (regle) regle(h);
  h.sync({ sessionId: sid, send() {} }); S.joueur.dit("h:ready", { e: graine % D.entrees.length, at: null, r: 1 });
  const PR = h.P, cell = nav.c, F = 3, note = (...a) => { if (trace) console.log(((S.t - h.start) / 1000).toFixed(1), ...a); };
  const G = new Float32Array(nav.n), from = new Int32Array(nav.n), vu = new Int32Array(nav.n), clos = new Int32Array(nav.n), T = new Float32Array(nav.n); let stamp = 0;
  const R = { tirs: 0, balles: 12, reserve: PR.reserve, attente: 0 }, evite = new Map();
  let chemin = null, pas = 0, but = null, plan = 0, pose = "crouch", occupe = 0, apres = null, tir = null, bloque = 0, porte = null, fuite = 0, patience = 0;
  const portes = S.room.doorList, portesDe = new Map();
  for (const d of portes) { const r = d.w / 2 + 0.2; for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) { const a = nav.at(Math.round((d.x + nav.h) / cell) + u, Math.round((d.z + nav.h) / cell) + v, d.y || 0, 0.6); if (a >= 0 && hyp(nav.X(a) - d.x, nav.Z(a) - d.z) < r) portesDe.set(a, d); } }

  /** Où sera ce garde dans t secondes ? [x, y, z, regard, certitude] */
  const futur = (g, t) => {
    if (!g.path || g.wait > S.t) return [g.x, g.y, g.z, g.ry + g.tete, t < 3 ? 1 : 0.7];
    let x = g.x, y = g.y, z = g.z, l = t * (g.st === "cherche" ? 1.9 : 1.28), ry = g.ry;
    for (let k = g.pi; k < g.path.length && l > 0; k++) { const q = g.path[k], d = hyp(q[0] - x, q[2] - z); if (d < 0.05) continue; ry = Math.atan2(q[0] - x, q[2] - z); const s = Math.min(l, d); x += (q[0] - x) * s / d; z += (q[2] - z) * s / d; y = q[1]; l -= s; }
    return [x, y, z, ry, t < 4 ? 1 : t < 9 ? 0.5 : 0.22];
  };
  /** Vitesse de la jauge du garde g pour un joueur en (x, y, z) dans t secondes. */
  const regard = (g, x, y, z, t, st = "crouchwalk") => {
    if (g.out || g.st === "saisi" || Math.abs(g.y - y) > 3) return 0; const f = futur(g, t), d = hyp(x - f[0], z - f[2]), busy = H.DISTRAIT.has(g.anim), far = PR.vue * (busy ? 0.55 : 1); if (d > far) return 0;
    const marge = g.path ? 1.15 : 1.35, a = angle(Math.atan2(x - f[0], z - f[2]), f[3]) / (PR.angle * (busy ? 0.62 : 1) * marge); if (a > 1 && d > 1.6) return 0;
    const s = H.STANCE[H.stanceOf(st)], E = [f[0], f[1] + H.EYE, f[2]]; if (!h.libre(E, [x, y + s.head, z]) && !h.libre(E, [x, y + s.chest, z])) return 0;
    return H.vitesseJauge(PR, Math.max(d, 1.4), Math.min(1, a), 0.9, { anim: st, speed: 2.8, sombre: !g.lampe && h.sombre(x, y, z) }) * f[4];
  };
  const oeil = (q, x, y, z, t) => { if (!q.on || S.t < q.off || S.t < h.camOff) return 0; const c = q.c, d = hyp(x - c.p[0], z - c.p[2]); return d < 13 && y < c.p[1] && angle(Math.atan2(x - c.p[0], z - c.p[2]), H.camYaw(c, S.t - h.t0 + t * 1000)) < 0.5 && h.libre(c.p, [x, y + 0.62, z]) ? 0.6 : 0; };
  const danger = (x, y, z, t, st) => { let m = 0; for (const g of h.guards) { const r = regard(g, x, y, z, t, st); if (r > m) m = r; } for (const q of h.cams) m = Math.max(m, oeil(q, x, y, z, t)); return m; };

  /** Chemin prudent vers un point : les cases que des gardes regardent coûtent cher. */
  const chercher = (but, { fin = null, max = 60000, prudent = 9 } = {}) => {
    const s = nav.nearest(P.x, P.y, P.z, 2), e = but ? nav.nearest(but[0], but[1], but[2], 2.4) : -1; if (s < 0 || (but && e < 0)) return null; const st = ++stamp, tas = [], memo = new Map(), v = c => porte ? 1.62 : 2.8;
    const push = (a, f) => { let k = tas.length; tas.push([f, a]); while (k) { const p = (k - 1) >> 1; if (tas[p][0] <= f) break; tas[k] = tas[p]; k = p; } tas[k] = [f, a]; };
    const pop = () => { const top = tas[0], l = tas.pop(); if (tas.length) { let k = 0; for (;;) { let q = 2 * k + 1; if (q >= tas.length) break; if (q + 1 < tas.length && tas[q + 1][0] < tas[q][0]) q++; if (tas[q][0] >= l[0]) break; tas[k] = tas[q]; k = q; } tas[k] = l; } return top[1]; };
    const cout = a => { const key = ((nav.J[a] / F) | 0) * 4096 + ((nav.I[a] / F) | 0) + Math.round(nav.Y[a] / 2) * 1e8; let c = memo.get(key); if (c == null) { c = Math.min(2.2, danger(nav.X(a), nav.Y[a], nav.Z(a), T[a])) * prudent; memo.set(key, c); } return c; };
    const est = a => (e < 0 ? 0 : hyp(nav.X(a) - nav.X(e), nav.Z(a) - nav.Z(e))); G[s] = 0; T[s] = 0; from[s] = -1; vu[s] = st; push(s, est(s)); let n = 0, ok = -1;
    while (tas.length) { const a = pop(); if (clos[a] === st) continue; clos[a] = st; if (a === e || (fin && fin(a, G[a]))) { ok = a; break; } if (++n > max) break;
      for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) if (u || w) { const b = nav.at(nav.I[a] + u, nav.J[a] + w, nav.Y[a]); if (b < 0 || clos[b] === st || (u && w && (nav.at(nav.I[a] + u, nav.J[a], nav.Y[a]) < 0 || nav.at(nav.I[a], nav.J[a] + w, nav.Y[a]) < 0))) continue;
        const l = (u && w ? 1.414 : 1) * cell, t = T[a] + l / v(), L = portesDe.get(b), K = L && h.locks.get(L.id); let x = 0; if (K && !K.open) { if (porte || (K.type === "carte" && !h.badge)) continue; x = K.type === "carte" ? 2 : 6; }
        if (vu[b] !== st) T[b] = t; const g = G[a] + l * (1 + nav.wall[b] * 0.03 + cout(b)) + Math.abs(nav.Y[a] - nav.Y[b]) * 0.5 + x; if (vu[b] === st && G[b] <= g) continue; vu[b] = st; G[b] = g; T[b] = t; from[b] = a; push(b, g + est(b)); } }
    if (ok < 0) return null; const l = []; for (let a = ok; a >= 0; a = from[a]) l.push(a); l.reverse(); return { l, cout: G[ok], fin: ok };
  };
  const t0 = x => S.t - 3600 < x;
  const seul = g => h.guards.filter(o => { if (o === g || o.out || o.st === "alerte" || o.st === "saisi") return false; const k = h.cone(o, g.x, g.z, g.y, 1.2); return k && (h.libre(h.eye(o), [g.x, g.y + 1.3, g.z]) || h.libre(h.eye(o), [g.x, g.y + 0.5, g.z])); });
  /** Son corps restera-t-il inaperçu, le temps de le ranger ? */
  const calme = g => { for (const t of [1.5, 4, 7]) for (const o of h.guards) if (o !== g && !o.out && regard(o, g.x, g.y, g.z, t, "crouch") > 0) return false; return hyp(g.x - P.x, g.z - P.z) < 13 || passage(g.x, g.y, g.z) <= 1; };
  const visible = g => Math.abs(g.y - P.y) < 5 && h.libre([P.x, P.y + (pose === "crouch" ? 1.05 : 1.6), P.z], [g.x, g.y + 1.6, g.z]);
  const arriver = () => { chemin = null; plan = 0; };
  /** Tir « humain » : il faut le temps de viser, et on rate parfois. */
  const viser = (g, vite, suite) => { const d = hyp(g.x - P.x, g.z - P.z); tir = { g, vite, nb: vite ? 9 : seul(g).length, t: S.t + ((suite ? 0.3 : vite ? 0.52 : 0.75) + d * (suite ? 0.006 : 0.014) + rnd() * 0.16) * 1000, d }; };
  const tirer = () => {
    const g = tir.g, permis = tir.vite || seul(g).length <= tir.nb; tir = null; if (g.out) return; if (!permis && (g.g.get(sid) || 0) < 0.8) { evite.set("c" + g.i, S.t + 900); return; } if (!visible(g)) return; if (R.balles <= 0) { if (R.reserve <= 0) return; const n = Math.min(12, R.reserve); R.reserve -= n; R.balles = n; occupe = S.t + 1300; return; }
    R.balles--; R.tirs++; const d = hyp(g.x - P.x, g.z - P.z), r = rnd(), tete = (0.97 - d * 0.013 - (g.path ? 0.07 : 0)) * adresse; h.shot(sid, P, r > tete + (1 - tete) * 0.7 ? [{ h: "w", x: g.x, y: g.y + 1, z: g.z }] : []);
    if (r < tete) h.damage(sid, String(g.i), 40, "pistol_sil", null, true); else if (r < tete + (1 - tete) * 0.7) h.damage(sid, String(g.i), 20, "pistol_sil", null, false);
    note("tir", g.def.id, d.toFixed(1), g.out || "raté"); if (!g.out) viser(g, true, true); else { plan = 0; if (!R.balles && R.reserve) { const n = Math.min(12, R.reserve); R.reserve -= n; R.balles = n; occupe = S.t + 1300; } }
  };
  const tenir = (k, i, ensuite) => { S.joueur.dit("h:hold", { k, i }); if (h.holds.has(sid)) { occupe = h.holds.get(sid).end + 70; apres = ensuite; return true; } return false; };
  /** Combien de rondes passent en vue de ce point ? (pour ranger un corps) */
  const passage = (x, y, z) => { let n = 0; for (const g of h.guards) { if (g.out || Math.abs(g.home[1] - y) > 2.5) continue; const pts = g.route ? (g.legs || []).flat().concat(g.route) : [g.home]; for (const q of pts) if (hyp(q[0] - x, q[2] - z) < 11 && h.libre([q[0], q[1] + 1.6, q[2]], [x, y + 0.35, z])) { n++; break; } } return n; };

  S.avance(limite, t => {
    if (h.phase !== "live") return false;
    let pire = 0, voyeur = null; for (const g of h.guards) { const v = g.out ? 0 : g.g.get(sid) || 0; if (v > pire) { pire = v; voyeur = g; } }
    const al = h.guards.find(g => (g.st === "alerte" || g.trouve) && !g.out && visible(g) && hyp(g.x - P.x, g.z - P.z) < 30); // le plus urgent : celui qui dégaine
    if (al && (!tir || tir.g !== al) && !h.grabs.has(sid)) { occupe = 0; apres = null; if (porte) { S.joueur.dit("h:body", { ry: P.ry }); porte = null; } h.stopHold(sid); viser(al, true); tir.t += 180; }
    // un garde a trouvé un corps hors de ma vue : j'accours
    const loinA = !tir && !al && !h.grabs.has(sid) && h.guards.filter(g => !g.out && (g.trouve || g.st === "alerte") && hyp(g.x - P.x, g.z - P.z) < 20 && Math.abs(g.y - P.y) < 5)[0];
    if (loinA && t > (loinA.course || 0)) { loinA.course = t + 600; if (porte) { S.joueur.dit("h:body", { ry: P.ry }); porte = null; } h.stopHold(sid); occupe = 0; apres = null; const c = chercher([loinA.x, loinA.y, loinA.z], { prudent: 1 }); if (c) { chemin = c.l; pas = 1; plan = t + 900; fuite = t + 900; but = null; } }
    if (tir) { P.anim = pose === "crouch" ? "crouch" : "idle"; P.ry = Math.atan2(tir.g.x - P.x, tir.g.z - P.z); if (t >= tir.t) tirer(); return; }
    const camera = h.cams.find(q => q.on && ((q.g.get(sid) || 0) > 0.55 || q.tir) && h.libre([P.x, P.y + 1.05, P.z], q.c.p)); // elle me tient : je la casse
    if (camera && R.balles > 0 && !porte && !h.grabs.has(sid) && t > (camera.vise || 0)) { camera.vise = t + 650; h.stopHold(sid); apres = null; R.balles--; R.tirs++; h.shot(sid, P, []); if (rnd() < 0.8) h.breakCam(camera.i, sid); occupe = t + 500; return; }
    if (t < occupe) { P.anim = "crouch"; if (pire > 0.45 && h.holds.has(sid) && !(R.balles && voyeur && visible(voyeur) && !seul(voyeur).length)) { h.stopHold(sid); occupe = 0; apres = null; fuite = t + 1; plan = 0; } else if (pire > 0.3 && voyeur && visible(voyeur) && R.balles && !seul(voyeur).length && !h.grabs.has(sid)) { h.stopHold(sid); occupe = 0; apres = null; viser(voyeur); } return; }
    if (apres) { const f = apres; apres = null; f(); arriver(); }
    // un garde proche et isolé : on le neutralise
    if (h.tickN % 6 === 0 && !porte) { let cible = null, bd = 1e9; for (const g of h.guards) { if (g.out || Math.abs(g.y - P.y) > 3.5 || (evite.get(g.i) || 0) > t) continue; const d = hyp(g.x - P.x, g.z - P.z); if (d > 19 || d >= bd || !visible(g)) continue; const T0 = seul(g); if (T0.length > 1 || (T0.length === 1 && (!visible(T0[0]) || seul(T0[0]).length > 1 || hyp(T0[0].x - P.x, T0[0].z - P.z) > 14 || PR.temoin < 1.7))) continue; if (!(evite.get("c" + g.i) > t) && !calme(g)) evite.set("c" + g.i, t + 900); if (evite.get("c" + g.i) > t && (g.g.get(sid) || 0) < 0.5) continue; bd = d; cible = g; }
      if (cible) { if (bd < 2 && cible.st !== "alerte") { P.ry = Math.atan2(cible.x - P.x, cible.z - P.z); S.joueur.dit("h:hit", { ry: P.ry }); note("crosse", cible.def.id); occupe = t + 700; return; } if (R.balles + R.reserve > 3 || pire > 0.3) { viser(cible); return; } } }
    if (h.tickN % 15 === 0) for (const q of h.cams) if (q.on && R.balles > 0 && (R.balles + R.reserve > 9 || (q.g.get(sid) || 0) > 0.2) && hyp(q.c.p[0] - P.x, q.c.p[2] - P.z) < 15 && oeil(q, P.x, P.y, P.z, 0.8) && t > (q.vise || 0)) { q.vise = t + 1200; R.balles = Math.max(0, R.balles - 1); R.tirs++; h.shot(sid, P, []); if (rnd() < 0.85) h.breakCam(q.i, sid); occupe = t + 700; return; }
    // on se met à l'abri si on nous remarque
    if (pire > 0.22 && t > fuite) { fuite = t + 900; const a = chercher(null, { fin: (c, g) => g > 0.3 && danger(nav.X(c), nav.Y[c], nav.Z(c), 1) === 0 && danger(nav.X(c), nav.Y[c], nav.Z(c), 3) < 0.15, max: 2500, prudent: 5 }); if (a) { chemin = a.l; pas = 1; plan = t + 1100; bloque = 0; } }
    if (!chemin || t > plan) {
      plan = t + 1500; const l = [];
      if (porte) { if (!porte.but) { let best = null; for (const c of [...(D.cachettes || []).map((q, i) => ({ p: q.p, i })), ...Array.from({ length: 14 }, () => ({ p: nav.random(rnd, P.y, [P.x, P.y, P.z], 9) }))]) { if (!c.p || Math.abs(c.p[1] - P.y) > 1.5 || (c.i != null && (h.caches[c.i] || 0) >= 3)) continue; const d = hyp(c.p[0] - P.x, c.p[2] - P.z); if (d > 15) continue; const s = d * 0.35 + (c.i != null ? 0 : passage(...c.p) * 2.2); if (!best || s < best.s) best = { ...c, s }; } porte.but = best || { p: [P.x, P.y, P.z] }; } l.push({ k: "cacher", p: porte.but.p, i: porte.but.i }); }
      else {
        for (const b of h.bodies) if (!b.hidden && !b.range && hyp(b.x - P.x, b.z - P.z) < 12 && Math.abs(b.y - P.y) < 2) { if (passage(b.x, b.y, b.z) > 0) l.push({ k: "corps", p: [b.x, b.y, b.z], i: b.g.i, b, k0: 0.35 }); else b.range = true; }
        if (!h.badge && [...h.locks.values()].some(q => q.type === "carte" && !q.open)) for (const g of h.guards) if (g.carte && g.out && !g.hidden) l.push({ k: "badge", p: [g.body.x, g.body.y, g.body.z], i: g.i, k0: 0.5 });
        for (const q of h.loot) if (q.on && !q.by && !((evite.get("b" + q.i) || 0) > t)) l.push({ k: "butin", p: q.def.p, i: q.i });
      }
      l.forEach(q => { q.d = (hyp(q.p[0] - P.x, q.p[2] - P.z) + Math.abs(q.p[1] - P.y) * 4) * (q.k0 || 1) * (but && but.k === q.k && but.i === q.i ? 0.6 : 1); }); l.sort((a, b) => a.d - b.d);
      let best = null; for (const q of l.slice(0, 3)) { const c = chercher(q.p); if (c && (!best || c.cout * (q.k0 || 1) < best.c)) best = { q, l: c.l, c: c.cout * (q.k0 || 1) }; }
      if (!best && !porte && !h.badge) { const g = h.guards.filter(x => x.carte && !x.out)[0]; if (g) { const c = chercher([g.x, g.y, g.z]); if (c) best = { q: { k: "garde", p: [g.x, g.y, g.z], i: g.i }, l: c.l, c: c.cout }; } }
      if (!best) { for (const q of l.slice(0, 3)) if (q.k === "butin") evite.set("b" + q.i, t + 20000); if (++R.attente > 60) return false; return; } but = best.q; chemin = best.l; pas = 1;
    }
    // arrivé ?
    const db = but ? hyp(but.p[0] - P.x, but.p[2] - P.z) : 9;
    if (but && t > fuite - 500 && db < (but.k === "cacher" && but.i == null ? 0.7 : 1.75) && Math.abs(but.p[1] - P.y) < 2) {
      if (but.k === "cacher") { const b = porte.b; const fin = () => { b.range = true; porte = null; }; if (but.i != null) { if (!tenir("cacher", but.i, fin)) { S.joueur.dit("h:body", { ry: P.ry }); fin(); } } else { S.joueur.dit("h:body", { ry: P.ry }); fin(); occupe = t + 500; } plan = 0; return; }
      if (but.k === "corps") { const q = but; if (!tenir("corps", q.i, () => { if (h.crew.get(sid).porte) porte = { b: q.b }; })) q.b.range = true; plan = 0; return; }
      if (but.k !== "garde") { const q = but; if (danger(P.x, P.y, P.z, 0.5, "crouch") < 0.3 || ++patience > 160) { patience = 0; if (!tenir(q.k, q.i, () => note(q.k, q.i))) evite.set("b" + q.i, t + 15000); plan = 0; } return; }
    }
    if (!chemin || pas >= chemin.length) { P.anim = "crouch"; return; }
    // avancer, si la suite n'est pas regardée
    const loin = chemin[Math.min(chemin.length - 1, pas + 5)], x1 = nav.X(loin), z1 = nav.Z(loin), y1 = nav.Y[loin];
    if (t > fuite && h.tickN % 5 === 0) { const ici = danger(P.x, P.y, P.z, 0.7), la = danger(x1, y1, z1, 0.8); bloque = la > 0.25 && la > ici && patience < 260 ? t + 350 : 0; if (bloque) patience += 5; else patience = Math.max(0, patience - 2); }
    if (t < bloque) { P.anim = "crouch"; return; }
    const D0 = portes.find(d => S.room.alive(d.id) && Math.abs((d.y || 0) - P.y) < 1 && hyp(d.x - P.x, d.z - P.z) < 1.2 && chemin.slice(pas, pas + 6).some(a => portesDe.get(a) === d));
    if (D0) { const K = h.locks.get(D0.id); if (K && !K.open) { if (!tenir("serrure", D0.id, () => {})) { arriver(); occupe = t + 400; } return; } if (h.door({ sessionId: sid, send() {} }, D0.id)) S.room.toggleDoor(D0.id, sid, false); occupe = t + 300; return; }
    const pres = h.guards.some(g => !g.out && hyp(g.x - P.x, g.z - P.z) + Math.abs(g.y - P.y) * 1.6 < 8.6 * PR.ouie), laser = h.lasers.find(q => t >= q.off && t >= h.camOff && H.laserOn(q.l, t - h.t0 + 350) && (() => { const { a, b } = q.l, ux = b[0] - a[0], uz = b[2] - a[2], L = ux * ux + uz * uz || 1, k = Math.max(0, Math.min(1, ((x1 - a[0]) * ux + (z1 - a[2]) * uz) / L)), k2 = Math.max(0, Math.min(1, ((P.x - a[0]) * ux + (P.z - a[2]) * uz) / L)); return Math.abs(a[1] - P.y) < 2.4 && (hyp(a[0] + ux * k - x1, a[2] + uz * k - z1) < 0.9 || hyp(a[0] + ux * k2 - P.x, a[2] + uz * k2 - P.z) < 0.75); })());
    let v = 2.8; P.anim = "crouchwalk"; pose = "crouch";
    if (laser) { const y = laser.l.a[1] - P.y; if (y > 0.46) { P.anim = y < 1.09 ? "pronemove" : "crouchwalk"; v = y < 1.09 ? 1.7 : 2.8; } else if (laser.l.on) { P.anim = "crouch"; R.attente++; return; } else laser.off = t + 4000; } else if (!porte && (loinA || (!pres && pire === 0))) { P.anim = "walk"; v = 5.9; pose = "stand"; }
    if (porte) v *= 0.58;
    let s = v * 0.033; while (s > 0 && pas < chemin.length) { const a = chemin[pas], dx = nav.X(a) - P.x, dz = nav.Z(a) - P.z, d = hyp(dx, dz); if (d < 0.02) { pas++; P.y = nav.Y[a]; continue; } const k = Math.min(1, s / d); P.x += dx * k; P.z += dz * k; P.y += (nav.Y[a] - P.y) * k; P.ry = Math.atan2(dx, dz); s -= d * k; }
  });
  const av = S.msgs.filter(m => m[0] === "h:e" && m[1].k === "alerte").pop()?.[1], ga = av && h.guards[av.i], fin = h.phase !== "gagne" && av ? { c: av.c, g: ga.def.id + (ga.path ? "~" : ""), d: +hyp(ga.x - P.x, ga.z - P.z).toFixed(0), dy: +(ga.y - P.y).toFixed(0), etat: porte ? "porte" : tir ? "tir" : t0(occupe) ? "occupé" : "marche" } : null;
  const f = h.phase === "live" ? "temps" : h.phase === "gagne" ? "gagné" : h.cause?.c || "?", out = { f, t: Math.round((S.t - h.start) / 1000), n: h.guards.length, hors: h.guards.filter(g => g.out).length, tirs: R.tirs, reste: R.balles + R.reserve, corps: h.stats.corps, soup: h.stats.soupcons, butin: h.loot.filter(q => q.by).length + "/" + h.loot.filter(q => q.on).length, fin };
  S.fin(); return out;
}
module.exports = { partie };
if (require.main === module) {
  const [, , lieu, diff = 1, n = 6, o = "{}"] = process.argv, opt = JSON.parse(o), l = []; if (opt.P) { const P = opt.P; opt.regle = h => Object.assign(h.P, P); }
  for (let k = 0; k < +n; k++) { const r = partie(lieu, +diff, k + 1, opt); l.push(r); if (opt.detail) console.log(JSON.stringify(r)); }
  const g = l.filter(r => r.f === "gagné"), c = {}; for (const r of l) c[r.f] = (c[r.f] || 0) + 1; const moy = k => (l.reduce((a, r) => a + r[k], 0) / l.length).toFixed(1);
  console.log(lieu.padEnd(11), "d" + diff, (g.length + "/" + l.length).padEnd(6), "temps gagné", g.length ? Math.round(g.reduce((a, r) => a + r.t, 0) / g.length) : "-", "| gardes", moy("n"), "hors", moy("hors"), "tirs", moy("tirs"), "corps vus", moy("corps"), "soupçons", moy("soup"), JSON.stringify(c), l.filter(r => r.f !== "gagné").slice(0, 3).map(r => r.butin + "@" + r.t).join(" "));
}
