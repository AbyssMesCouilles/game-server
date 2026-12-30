// Commerces et habitants des cartes, côté serveur. Tout est validé ici : place du joueur, prix, délais, effets.
// Porte-monnaie de partie (jamais lié au compte). Messages : "wallet" { n, d, why }, "shopWait" { art, ms }, "shopEnd" { ok, txt },
// "shopGuide" { txt, x, y, z, ms } (repère à suivre), "shopGame" { v }, "shopQuiz" { q, r }, "shopAlarm" { nom, x, z }.
const SH = require("../shared/shops"), S = require("../shared/stats");
const ARMES = ["pistol", "revolver", "smg", "shotgun", "ar", "ak", "dmr", "sniper"].filter(k => { try { return !!S.def(k)?.mag; } catch { return false; } });
const hasard = (a, b) => Math.round(a + Math.random() * (b - a));

/** Habitants : n'existent que ceux qu'un joueur voit ou va voir dans la demi-seconde (vitres et portes traversées), puis les plus proches.
 *  Chaque case de 4 m retient une fois pour toutes, pour toutes les salles, qui s'y voit : plus aucun calcul ensuite.
 *  Une case neuve se calcule d'avance et par morceaux (TRANCHE habitants par tour de serveur), sur le chemin du joueur :
 *  le serveur tourne chez l'un des joueurs, jamais de blocage.
 *  Quatre arrivées au plus par quart de seconde : jamais de foule qui surgit d'un coup, ni d'image longue. */
const CASE = 4, VUE = 56, PRES = 28, TRANCHE = 24, COINS = [[0.1, 0.1], [0.9, 0.9], [0.1, 0.9], [0.9, 0.1]], vues = new WeakMap();
class Habitants {
  constructor(room, defs, max = 28) {
    this.room = room; this.max = max; this.next = 0; this.debut = true; this.l = defs.map((def, i) => ({ def, i, id: null, retour: 0, d: 1e9 }));
    this.avant = new Map(); this.defs = defs; this.file = []; this.sues = new Map(); this.cases = vues.get(defs) || new Map(); vues.set(defs, this.cases);
  }
  /** Rien d'opaque entre l'œil (x, y, z) et le visage de l'habitant. */
  voit(x, y, z, at) {
    const d = [at[0] - x, at[2] + 1.35 - y, at[1] - z], L = Math.hypot(d[0], d[1], d[2]), o = [x, y, z]; if (L < 1.5) return true;
    d[0] /= L; d[1] /= L; d[2] /= L;
    for (const b of this.room.M.boxes.alongRay(o, d, L)) {
      if (b.pass || b.clair || b.door) continue; let t0 = 0, t1 = L - 0.5;
      for (let i = 0; i < 3 && t0 <= t1; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < b.min[i] || o[i] > b.max[i]) t1 = -1; continue; }
        const p = (b.min[i] - o[i]) / d[i], q = (b.max[i] - o[i]) / d[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
      }
      if (t0 <= t1) return false;
    }
    return true;
  }
  /** Case de ce point (vide tant qu'elle n'est pas calculée). */
  case(x, y, z) {
    const a = Math.floor(x / CASE), c = Math.floor(z / CASE), k = a + "," + Math.floor(y / 1.5) + "," + c; let v = this.cases.get(k);
    if (!v) this.cases.set(k, v = { s: new Set(), i: 0, a, y, c }); return v;
  }
  /** Avance la file, dans l'ordre des demandes. */
  calcule(reste) {
    const D = this.defs;
    for (let v; reste > 0 && (v = this.file[0]); this.file.shift()) for (; v.i < D.length; v.i++) {
      if (reste <= 0) return; const at = D[v.i].at; if (Math.hypot(at[0] - (v.a + 0.5) * CASE, at[1] - (v.c + 0.5) * CASE) >= VUE) continue;
      reste--; if (COINS.some(p => this.voit((v.a + p[0]) * CASE, v.y, (v.c + p[1]) * CASE, at))) v.s.add(v.i);
    }
  }
  step(now) {
    if (this.file.length) this.calcule(TRANCHE);
    if (now < this.next) return; this.next = now + 250; const R = this.room, J = [], vus = new Set(), ici = [], loin = [];
    R.state.players.forEach((p, sid) => {
      if (p.spec) return; J.push(p); const o = this.avant.get(sid), y = p.y + 1.62; let dx = o ? (p.x - o[0]) * 2.4 : 0, dz = o ? (p.z - o[1]) * 2.4 : 0; const L = Math.hypot(dx, dz); if (L > 7) { dx *= 7 / L; dz *= 7 / L; }
      this.avant.set(sid, [p.x, p.z]); const la = [this.case(p.x, y, p.z), this.case(p.x + dx, y, p.z + dz)]; ici.push([sid, la]); loin.push([p.x + dx * 1.7, y, p.z + dz * 1.7], [p.x + dx * 2.4, y, p.z + dz * 2.4]);
    });
    const finie = v => v.i >= this.defs.length; this.file = [...new Set([...this.file, ...ici.flatMap(q => q[1]), ...loin.map(q => this.case(...q))])].filter(v => !finie(v)).slice(-200); // dans l'ordre du chemin
    if (this.debut && J.length) this.calcule(Infinity);
    for (const [sid, la] of ici) {
      if (la.every(finie)) this.sues.set(sid, la); // une case pas finie : les dernières finies de ce joueur complètent
      for (const v of la) for (const i of v.s) vus.add(i); for (const v of this.sues.get(sid) || []) for (const i of v.s) vus.add(i);
    }
    for (const h of this.l) {
      h.d = 1e9; for (const p of J) h.d = Math.min(h.d, Math.hypot(p.x - h.def.at[0], p.z - h.def.at[1]) + Math.abs(p.y - h.def.at[2]) * 2.5);
      h.k = (vus.has(h.i) ? h.d / VUE * 0.25 : h.d / PRES) * (h.id ? 0.78 : 1);
    }
    this.l.sort((a, b) => a.k - b.k); let n = 0, neufs = this.debut && J.length ? 99 : 4; if (J.length) this.debut = false; const max = this.max + 4 * Math.max(0, J.length - 1);
    for (const h of this.l) {
      const o = h.id && R.npcs.get(h.id); if (h.id && (!o || o.s.dead)) { h.id = null; h.retour = now + 40000; continue; }
      const veut = h.k < (h.id ? 0.92 : 1) && n < max; if (veut) n++;
      if (veut && !h.id && now >= h.retour && neufs-- > 0) { R.spawnActor(h.def); h.id = "a" + R.npcSeq; const n = R.npcs.get(h.id); if (n) n.habitant = true; }
      else if (!veut && h.id && now >= o.panic && !o.holder && !o.trail) { // jamais un otage dans les bras d’un joueur, ni sur le chemin du retour
        R.npcs.delete(h.id); R.state.npcs.delete(h.id); h.id = null; }
    }
  }
  /** Le vendeur d'un commerce prend peur (braquage). */
  peur(shop, ms) { for (const h of this.l) { const o = h.id && h.def.shop === shop && this.room.npcs.get(h.id); if (o) o.panic = Math.max(o.panic, Date.now() + ms); } }
}

class Shops {
  constructor(room, liste) { this.room = room; this.l = liste; this.par = new Map(liste.map(s => [s.id, s])); this.j = new Map(); this.caisses = new Map(); }
  de(sid) { let w = this.j.get(sid); if (!w) this.j.set(sid, w = { n: SH.DEPART, cd: new Map(), att: null, colis: null, place: null, jeu: null, quiz: null, banni: 0 }); return w; }
  dit(sid, type, m) { this.room.clientOf(sid)?.send(type, m); }
  argent(sid, d, why) { const w = this.de(sid); w.n = Math.max(0, Math.min(SH.MAX, w.n + d)); this.dit(sid, "wallet", { n: w.n, d, why }); }
  /** k : une action est encore en cours, l'écran garde sa jauge ou son jeu. */
  fin(sid, ok, txt) { const w = this.j.get(sid); this.dit(sid, "shopEnd", w && (w.att || w.jeu || w.quiz) ? { ok, txt, k: 1 } : { ok, txt }); }
  /** Repère à suivre : l'adversaire repéré d'abord, sinon le colis en cours, sinon rien. */
  guide(sid) {
    const w = this.de(sid), now = Date.now(), o = w.indic && this.room.state.players.get(w.indic.id), c = w.colis;
    this.dit(sid, "shopGuide", o ? { txt: "Adversaire repéré", x: o.x, y: o.y, z: o.z, ms: w.indic.t - now } : c ? { txt: "Colis pour " + c.d.nom, x: c.d.x, y: c.d.y, z: c.d.z, ms: Math.max(0, c.t - now) } : null);
  }
  /** Attente interrompue : un braquage raté laisse la caisse pleine, on peut retenter bientôt. */
  coupe(w) { const a = w.att; w.att = null; if (a?.A.braquage) this.caisses.set(a.s.id, Date.now() + 15000); return a; }
  pres(p, s, r = SH.PORTEE) { return Math.hypot(p.x - s.x, p.z - s.z) <= r && Math.abs(p.y - s.y) < 1.4; }
  valide(p) { return p && !p.dead && !p.spec && !p.loading && !p.stunned && !p.down && SH.actif(this.room.state); }
  /** Écran (re)construit, à l'arrivée ou après une coupure : billets, attente et repère en cours. */
  ouvre(sid) {
    const w = this.de(sid), now = Date.now(); w.quiz = null;
    if (w.jeu) { w.jeu = null; w.n = Math.min(SH.MAX, w.n + 20); }
    this.dit(sid, "wallet", { n: w.n, d: 0 });
    if (w.att) this.dit(sid, "shopWait", { nom: w.att.A.nom, ms: Math.max(0, w.att.t - now) });
    if (w.colis || w.indic) this.guide(sid);
  }
  achat(sid, m) {
    const p = this.room.state.players.get(sid), w = this.de(sid), now = Date.now(); if (!this.valide(p) || !m || typeof m !== "object") return;
    if (m.stop !== undefined) return this.arret(sid, Number(m.stop));
    if (m.rep !== undefined) return this.reponse(sid, Number(m.rep));
    const s = this.par.get(String(m.id)), T = s && SH.TYPES[s.type], A = T?.articles.find(x => x.id === m.art); if (!A || !this.pres(p, s)) return;
    if (w.att || w.jeu) return this.fin(sid, false, "Termine d'abord ce que tu fais.");
    if (w.banni > now && !A.braquage) return this.fin(sid, false, "Personne ne te sert après un braquage.");
    const cle = A.braquage ? "caisse" : s.type + A.id, fin = (A.braquage ? this.caisses.get(s.id) : w.cd.get(cle)) || 0;
    if (A.braquage && [...this.j.values()].some(o => o.att?.A.braquage && o.att.s === s)) return this.fin(sid, false, "Quelqu'un braque déjà la caisse.");
    if (fin > now) return this.fin(sid, false, (A.braquage ? "La caisse est vide. " : "") + "Reviens dans " + Math.ceil((fin - now) / 1000) + " s.");
    if (w.n < A.prix) return this.fin(sid, false, "Il te manque " + (A.prix - w.n) + " $.");
    if (!this.utile(p, A)) return this.fin(sid, false, "Tu n'en as pas besoin.");
    if (A.colis && w.colis) return this.fin(sid, false, "Tu portes déjà un colis.");
    if (A.placement && w.place) return this.fin(sid, false, "Un placement est déjà en cours.");
    if (A.braquage) { this.caisses.set(s.id, now + A.cd * 1000); w.banni = now + 60000; this.room.vie?.peur(s.id, 14000); this.room.broadcast("shopAlarm", { nom: s.nom, x: s.x, z: s.z, qui: p.name || "" }); }
    if (A.wait) { w.att = { s, A, t: now + A.wait * 1000, x: p.x, z: p.z, hp: p.hp + p.sh }; return this.dit(sid, "shopWait", { nom: A.nom, ms: A.wait * 1000 }); }
    this.livre(sid, p, s, A);
  }
  utile(p, A) { return A.hp || A.sh || A.regen ? (A.hp || A.regen) && p.hp < (p.mhp || 100) || A.sh && p.sh < 100 || !!(A.boost || A.jump) : true; }
  livre(sid, p, s, A) {
    const w = this.de(sid), R = this.room, now = Date.now(); if (w.n < A.prix) return this.fin(sid, false, "Il te manque des billets.");
    if (A.taxi) { const l = this.l.filter(o => o.y < 0.6 && Math.hypot(o.x - p.x, o.z - p.z) > 35), d = l[Math.floor(Math.random() * l.length)]; if (!d) return this.fin(sid, false, "Aucun taxi libre."); R.releaseVehicle?.(sid); p.x = d.x; p.y = d.y + 0.05; p.z = d.z; this.dit(sid, "correct", { x: p.x, y: p.y, z: p.z }); A = { ...A, ok: "Arrivé : " + d.nom + "." }; }
    const loin = A.colis && this.l.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) > 25);
    if (loin && !loin.length) return this.fin(sid, false, "Aucune livraison pour l'instant.");
    if (A.prix) this.argent(sid, -A.prix, A.nom);
    if (A.cd && !A.braquage) w.cd.set(s.type + A.id, now + A.cd * 1000);
    // Le thé du karaoké est bu directement à la caisse, sans passer par l’inventaire.
    if (A.id === "the" && s.type === "karaoke") R.broadcast("sweet", { k: "tea", t: sid });
    if (A.hp) p.hp = Math.min(p.mhp || 100, p.hp + A.hp); if (A.sh) p.sh = Math.min(100, p.sh + A.sh);
    if (A.regen) { const [rate, sec] = A.regen; R.regens.set(sid, { until: now + sec * 1000, left: rate * sec, rate, acc: 0 }); this.dit(sid, "regen", { ms: sec * 1000, n: rate }); }
    if (A.boost) this.dit(sid, "boost", A.boost); if (A.jump) this.dit(sid, "jumpboost", { k: A.jump.k, ms: A.jump.time * 1000 });
    if (A.give) { const arme = A.give === "@arme", k = arme ? ARMES[Math.floor(Math.random() * ARMES.length)] : A.give, D = S.def(k); R.drop(k, p.x + 0.3, p.y + 0.3, p.z, null, arme ? 2 + (Math.random() < 0.25 ? 1 : 0) : 0, D?.mag || D?.uses || 0, 1); }
    if (A.gain) this.argent(sid, Array.isArray(A.gain) ? hasard(...A.gain) : A.gain, A.nom);
    if (A.braquage) this.argent(sid, Math.round(hasard(...A.braquage) * (SH.TYPES[s.type].caisse || 1)), "Caisse braquée");
    if (A.placement) w.place = { t: now + A.placement[1] * 1000, n: A.placement[0] };
    if (A.colis) { const l = this.l.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) > 25), d = l[Math.floor(Math.random() * l.length)]; if (d) { w.colis = { d, t: now + A.colis[1] * 1000, n: A.colis[0] }; this.dit(sid, "shopGuide", { txt: "Colis pour " + d.nom, x: d.x, y: d.y, z: d.z, ms: A.colis[1] * 1000 }); } }
    if (A.indic) { let b = null, bd = 1e9; R.state.players.forEach((o, id) => { const d = Math.hypot(o.x - p.x, o.z - p.z); if (id !== sid && !o.dead && !o.spec && !(p.team >= 0 && o.team === p.team) && d < bd) { bd = d; b = id; } }); if (!b) { this.argent(sid, A.prix, "Remboursé"); w.cd.delete(s.type + A.id); return this.fin(sid, false, "Personne sur les caméras."); } w.indic = { id: b, t: now + A.indic * 1000, n: 0 }; }
    if (A.jeu) { w.jeu = { t: now, v: 0.75 + Math.random() * 0.5 }; return this.dit(sid, "shopGame", { v: w.jeu.v }); }
    if (A.quiz) { const i = Math.floor(Math.random() * SH.QUIZ.length); w.quiz = { i, t: now + 15000 }; return this.dit(sid, "shopQuiz", { q: SH.QUIZ[i][0], r: SH.QUIZ[i][1] }); }
    this.fin(sid, true, A.ok || A.nom);
  }
  /** Arcade : le client dit quand il a arrêté la barre ; l'heure doit coller à celle du serveur (à la latence près). */
  arret(sid, t) {
    const w = this.de(sid), j = w.jeu; if (!j) return; w.jeu = null; const reel = (Date.now() - j.t) / 1000; if (t >= 0 && reel - t > 0.6) { this.argent(sid, 20, "Remboursé"); return this.fin(sid, false, "Connexion trop lente, partie remboursée."); }
    if (!(t >= 0) || t > reel + 0.05) return this.fin(sid, false, "Partie annulée.");
    const e = Math.abs(SH.barre(t, j.v) - 0.5); if (e <= SH.PARFAIT) this.argent(sid, 100, "Parfait !"); else if (e <= SH.ZONE) this.argent(sid, 50, "Gagné"); this.fin(sid, e <= SH.ZONE, e <= SH.PARFAIT ? "Centre parfait !" : e <= SH.ZONE ? "Gagné !" : "Raté !");
  }
  reponse(sid, r) { const w = this.de(sid), q = w.quiz; if (!q) return; w.quiz = null; if (r < 0) return; const ok = Date.now() < q.t && r === SH.QUIZ[q.i][2]; if (ok) this.argent(sid, 50, "Bonne réponse"); this.fin(sid, ok, ok ? "Bonne réponse !" : "Raté : " + SH.QUIZ[q.i][1][SH.QUIZ[q.i][2]] + "."); }
  elimination(sid) { this.argent(sid, SH.PAR_ELIM, "Élimination"); }
  mort(sid) { const w = this.j.get(sid); if (!w) return; const perdu = w.colis && w.place ? "Colis et placement perdus." : w.colis ? "Colis perdu." : w.place ? "Placement perdu." : w.att ? "Interrompu." : "", rep = w.colis || w.indic; this.coupe(w); w.att = w.colis = w.place = w.jeu = w.quiz = w.indic = null; if (rep) this.dit(sid, "shopGuide", null); if (perdu) this.fin(sid, false, perdu); }
  part(sid) { this.j.delete(sid); }
  step(now) {
    for (const [sid, w] of this.j) {
      const p = this.room.state.players.get(sid); if (!p) { this.coupe(w); this.j.delete(sid); continue; } if (p.dead) { this.mort(sid); continue; }
      const a = w.att; if (a) { if (Math.hypot(p.x - a.x, p.z - a.z) > 0.9 || p.hp + p.sh < a.hp - 0.5 || p.stunned || p.down) { this.coupe(w); this.fin(sid, false, a.A.braquage ? "Braquage raté." : "Interrompu."); } else if (now >= a.t) { w.att = null; this.livre(sid, p, a.s, a.A); } }
      if (w.jeu && now - w.jeu.t > 12000) { w.jeu = null; this.fin(sid, false, "Trop tard."); }
      if (w.quiz && now > w.quiz.t) { w.quiz = null; this.fin(sid, false, "Trop tard."); }
      const c = w.colis; if (c) { if (this.pres(p, c.d, 2.6)) { w.colis = null; this.guide(sid); this.argent(sid, c.n, "Colis livré"); this.fin(sid, true, "Colis livré !"); } else if (now > c.t) { w.colis = null; this.guide(sid); this.fin(sid, false, "Colis en retard, livraison annulée."); } }
      if (w.place && now >= w.place.t) { const n = w.place.n; w.place = null; this.argent(sid, n, "Placement"); }
      const i = w.indic; if (i) { const o = this.room.state.players.get(i.id); if (now > i.t || !o || o.dead) { w.indic = null; this.guide(sid); } else if (now > i.n) { i.n = now + 1000; this.dit(sid, "shopGuide", { txt: "Adversaire repéré", x: o.x, y: o.y, z: o.z, ms: i.t - now }); } }
    }
  }
}
/** Mise en route : habitants partout sauf vagues et braquage, commerces en partie libre avec objets. */
function installe(room) {
  const D = room.M.data; if (room.horde || room.heist) return;
  if (D.habitants?.length) room.vie = new Habitants(room, D.habitants);
  if (D.shops?.length && !room.noPickups && SH.actif(room.state)) { room.shops = new Shops(room, D.shops); room.onMessage("shop", (client, m) => { if (m === "ouvre") room.shops.ouvre(client.sessionId); else if (room.ready(client.sessionId, "shop", 150)) room.shops.achat(client.sessionId, m); }); }
}
module.exports = { Shops, Habitants, installe };
