// Le journal de la partie : pendant qu'on joue, on retient ce qui arrive aux joueurs ; de retour au salon, la presse se
// moque du plus malchanceux. Animation dessinée sur un canvas (journal qui tournoie, s'ouvre, zoom sur la tête du skin,
// cercle rouge, tampon), sonorisée par le moteur du jeu et enregistrée au passage : la vidéo se télécharge telle quelle.
// Tout se passe sur le PC du joueur : rien n'est envoyé au serveur.
import S from "../../shared/stats.js";
import { audio } from "./audio.js";

const MELEE = new Set(Object.keys(S.W).filter(k => S.def(k)?.cat === "melee"));
const pick = l => l[Math.floor(Math.random() * l.length)];

// ---------------------------------------------------------------- ce qui s'est passé
export class Journal {
  constructor(game) { this.g = game; this.p = new Map(); this.t0 = performance.now(); }
  who(sid, name) {
    let r = this.p.get(sid);
    if (!r) this.p.set(sid, r = { name: name || "?", skin: null, by: new Map(), pan: 0, melee: 0, fall: 0, self: 0, lava: 0, zombie: 0, head: 0, short: 0, last: 0, stats: {} });
    if (name) r.name = name; return r;
  }
  /** Dernier état connu de tout le monde : un joueur parti avant la fin garde sa page. */
  snap() {
    this.g.room.state.players.forEach((p, sid) => { if (p.spec) return; const r = this.who(sid, p.name); r.skin = p.skin || r.skin;
      r.stats = { kills: p.kills, deaths: p.deaths, shots: p.shots, hits: p.hits, taken: p.dmgTaken, streak: p.bestStreak }; });
  }
  /** Message « kill » du serveur. */
  kill(m) {
    if (m.weapon === "respawn") return;
    this.snap(); const r = this.who(m.victimSid, m.victim), now = performance.now();
    if (r.last && now - r.last < 9000) r.short = Math.min(r.short || 99, Math.max(1, Math.round((now - r.last) / 1000 - 3))); // 3 s d'attente avant de réapparaître
    r.last = now;
    if (m.self) { r.self++; return; }
    if (m.weapon === "void") { r.fall++; r.where = m.killer; return; }
    if (m.weapon === "lava") { r.lava++; return; }
    if (![...this.p.values()].some(q => q.name === m.killer)) { r.zombie++; return; }
    r.by.set(m.killer, (r.by.get(m.killer) || 0) + 1);
    if (m.weapon === "pan") { r.pan++; r.panBy = m.killer; } else if (MELEE.has(m.weapon)) { r.melee++; r.meleeBy = m.killer; r.meleeW = S.def(m.weapon).name; }
    if (m.weapon === "headshot") r.head++;
  }
  /** Édition du jour : un article par joueur, du plus honteux au moins honteux. null s'il ne s'est rien passé. */
  edition() {
    this.snap();
    const list = [...this.p.values()].map(r => ({ name: r.name, skin: r.skin, ...story(r) })).sort((a, b) => b.score - a.score);
    if (!list.some(s => s.score > 0)) return null;
    return { stories: list, map: this.g.world?.map?.name || "", mins: Math.max(1, Math.round((performance.now() - this.t0) / 60000)), date: new Date() };
  }
}
/** Le fait le plus gênant d'un joueur, raconté. Phrases sans « il » ni « elle ». */
function story(r) {
  const N = r.name, s = r.stats, L = [], add = (score, title, sub, body, stamp) => L.push({ score, title, sub, body, stamp }), fois = n => n > 1 ? `${n} fois` : "une fois";
  const [nem, n] = [...r.by].sort((a, b) => b[1] - a[1])[0] || ["", 0];
  if (r.pan) add(70 + r.pan * 12, `${N} finit à la poêle`, `Une recette signée ${r.panBy}, servie ${fois(r.pan)}`, `Les faits sont accablants. Face à une simple poêle à frire, ${N} n'a rien pu faire. Les enquêteurs parlent d'une cuisson « à point ».`, "SAIGNANT");
  if (r.self) add(62 + r.self * 12, `${N} se fait exploser sans aucune aide`, `Accident répété ${fois(r.self)}`, `Aucun adversaire n'a été nécessaire. Selon nos experts, l'explosif était du bon côté, mais ${N} du mauvais. Les voisins se disent « à peine surpris ».`, "BRAVO");
  if (r.fall) add(58 + r.fall * 12, `Gravité ${r.fall}, ${N} 0`, `${r.where === "La mer" ? "Un plongeon" : "Une chute"} que personne n'avait demandé`, `Le sol était pourtant bien visible. ${N} a préféré le vide. La gravité, contactée par notre rédaction, se dit « prête pour la revanche ».`, "PLOUF");
  if (r.lava) add(50, `${N} prend un bain de lave`, "La température était pourtant annoncée", `« Je pensais que ça passait. » Voilà les derniers mots attribués à ${N}, dont les chaussures n'ont toujours pas été retrouvées.`, "BIEN CUIT");
  if (r.melee) add(45 + r.melee * 8, `${N} perd un duel contre un objet`, `${r.meleeW} : 1, armes à feu : 0`, `Avec une arme chargée en main, ${N} a trouvé le moyen de perdre au corps à corps contre ${r.meleeBy}. Les images sont trop gênantes pour être publiées.`, "HUMILIANT");
  if (n >= 3) add(40 + n * 7, `${nem} hante les nuits de ${N}`, `${n} éliminations, zéro leçon retenue`, `C'est devenu une habitude. ${N} croise ${nem}, ${N} tombe, ${N} recommence. Un numéro vert a été ouvert pour les témoins de ce drame.`, "ENCORE ?!");
  if (r.zombie >= 2) add(38 + r.zombie * 5, `Les zombies recommandent ${N}`, `Un repas servi ${fois(r.zombie)}`, `« Tendre, et surtout très facile à attraper. » Les morts-vivants ne tarissent pas d'éloges sur ${N}, note maximale au guide.`, "CROUSTILLANT");
  if (r.short && r.short <= 5) add(54, `${N} : une vie de ${r.short} seconde${r.short > 1 ? "s" : ""}`, "À peine le temps de dire bonjour", `Réapparition, un pas, fin de l'histoire. ${N} détient désormais un record que personne ne cherche à battre.`, "DÉJÀ ?");
  const acc = s.shots >= 20 ? Math.round(s.hits / s.shots * 100) : null;
  if (acc != null && acc < 22) add(48 + (22 - acc) * 1.5, `${acc} % de précision : les murs portent plainte contre ${N}`, `${s.shots} balles tirées, ${s.hits} utiles`, `Le décor a énormément souffert. Un lampadaire témoigne : « ${N} me visait, j'en suis sûr. » Les adversaires, eux, vont très bien.`, "À CÔTÉ");
  if (r.head >= 3) add(36 + r.head * 4, `${N} arrête les balles avec la tête`, `${r.head} tirs en pleine tête encaissés`, `La technique est audacieuse, mais discutable. Notre conseil santé du jour : se baisser. Ou bouger. Ou faire autre chose.`, "AÏE");
  if (s.deaths >= 3 && !s.kills) add(56 + s.deaths * 2, `${N} n'a gêné personne aujourd'hui`, `${s.deaths} morts, 0 élimination`, `Une présence discrète, presque décorative. Plusieurs joueurs affirment ne pas avoir remarqué ${N} de toute la partie.`, "FANTÔME");
  if (s.deaths >= 5 && s.deaths > s.kills * 2) add(34 + s.deaths, `${N} collectionne les défaites`, `${s.deaths} morts pour ${s.kills} élimination${s.kills > 1 ? "s" : ""}`, `La collection est presque complète. ${N} promet de « tout donner » la prochaine fois, ce qui inquiète déjà son équipe.`, "OUPS");
  if (s.deaths > 0) add(12 + Math.min(10, s.deaths), `${N} mord la poussière`, `${nem ? `Et ${nem} en rigole encore` : "Des témoins racontent"}`, `Tout allait bien, puis plus du tout. ${N} assure que « ça a lagué ». Notre rédaction a vérifié : non.`, "MENTEUR");
  if (s.kills >= 5 && !s.deaths) add(10, `${N} se prend pour une star`, `${s.kills} éliminations et une tête qui gonfle`, `Aucune mort à signaler, et ${N} le répète toutes les trente secondes. Le vestiaire n'en peut plus.`, "MELON");
  add(0, `${N} a joué`, "Personne n'a rien remarqué", `Aucun exploit, aucun drame. Notre envoyé spécial s'est endormi à la deuxième minute et présente ses excuses.`, "BOF");
  return L.sort((a, b) => b.score - a.score)[0];
}

// ---------------------------------------------------------------- mise en page (canvas)
const W = 1280, H = 720, PW = 900, PH = 1100, INK = "#1d1a16", SERIF = "Georgia, 'Times New Roman', serif", BLACK = "Impact, 'Arial Black', sans-serif";
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
/** Texte coupé en lignes, réduit jusqu'à tenir dans la boîte. Renvoie la hauteur occupée. */
function fit(g, text, x, y, w, h, size, font, { align = "left", lead = 1.12, min = 14, justify = false } = {}) {
  let lines;
  for (; ; size -= 2) {
    g.font = font.replace("%", size); lines = [""];
    for (const word of text.split(" ")) { const t = lines.at(-1) ? lines.at(-1) + " " + word : word; if (g.measureText(t).width > w && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = t; }
    if (size <= min || (lines.length * size * lead <= h && lines.every(l => g.measureText(l).width <= w))) break;
  }
  g.textBaseline = "top"; g.textAlign = align; const x0 = align === "center" ? x + w / 2 : x;
  lines.forEach((l, i) => { const words = l.split(" "), yy = y + i * size * lead;
    if (justify && i < lines.length - 1 && words.length > 2) { const gap = (w - words.reduce((s, q) => s + g.measureText(q).width, 0)) / (words.length - 1); let xx = x; for (const q of words) { g.fillText(q, xx, yy); xx += g.measureText(q).width + gap; } }
    else g.fillText(l, x0, yy, w); });
  return lines.length * size * lead;
}
function sheet() {
  const [c, g] = mk(PW, PH); g.fillStyle = "#ece3cd"; g.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "90,70,40" : "255,250,235"},${Math.random() * 0.09})`; g.fillRect(Math.random() * PW, Math.random() * PH, 1 + Math.random() * 3, 1 + Math.random() * 2); }
  const e = g.createRadialGradient(PW / 2, PH / 2, PH * 0.35, PW / 2, PH / 2, PH * 0.75); e.addColorStop(0, "rgba(120,90,40,0)"); e.addColorStop(1, "rgba(120,90,40,.22)"); g.fillStyle = e; g.fillRect(0, 0, PW, PH);
  g.fillStyle = INK; g.strokeStyle = INK; return [c, g];
}
const rule = (g, y, h = 2, x = 40, w = PW - 80) => g.fillRect(x, y, w, h);
/** Photo de presse : la tête du skin sur fond tramé. */
function photo(g, head, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const bg = g.createLinearGradient(x, y, x, y + h); bg.addColorStop(0, "#cfc4a6"); bg.addColorStop(1, "#8d8468"); g.fillStyle = bg; g.fillRect(x, y, w, h);
  g.fillStyle = "rgba(40,34,24,.2)"; for (let a = 0; a < 24; a += 2) { g.beginPath(); g.moveTo(x + w / 2, y + h * 0.55); g.arc(x + w / 2, y + h * 0.55, w, a * Math.PI / 12, (a + 1) * Math.PI / 12); g.fill(); }
  const s = Math.max(w, h); if (head) { g.filter = "saturate(.72) contrast(1.12)"; g.drawImage(head, x + (w - s) / 2, y + h - s, s, s); g.filter = "none"; }
  else { g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${h * 0.6}px ${BLACK}`; g.fillText("?", x + w / 2, y + h / 2); }
  g.fillStyle = "rgba(20,16,10,.13)"; for (let j = 0; j < h; j += 5) for (let i = (j / 5 % 2) * 2.5; i < w; i += 5) g.fillRect(x + i, y + j, 1.6, 1.6);
  g.restore(); g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(x, y, w, h);
}
const ADS = [["À VENDRE", "Gilet pare-balles, très peu servi. 14 trous. Prix à débattre."], ["PERDU", "Dignité, égarée près du conteneur bleu. Forte récompense."], ["COURS DE VISÉE", "Débutants acceptés. Très débutants aussi. Priorité aux abonnés."], ["MÉTÉO", "Averses de roquettes en matinée, éclaircies l'après-midi."], ["HOROSCOPE", "Aujourd'hui, évitez les portes, les angles et surtout vos amis."], ["RECHERCHE", "Coéquipier qui réanime. Sérieux s'abstenir, on n'y croit plus."]];
function pages(ed, i, head) {
  const s = ed.stories[i], date = ed.date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const masthead = (g, y) => { g.textAlign = "center"; g.textBaseline = "top"; g.font = `bold 108px ${SERIF}`; g.fillText("Le Prototype", PW / 2, y, PW - 90); rule(g, y + 122, 5); rule(g, y + 131, 1.5); g.font = `italic 21px ${SERIF}`; g.textAlign = "left"; g.fillText(date, 44, y + 140); g.textAlign = "right"; g.fillText("Prix : ta fierté", PW - 44, y + 140); rule(g, y + 172, 1.5); };
  // une
  const [cover, a] = sheet(); masthead(a, 34); a.fillStyle = "#a3201a"; a.fillRect(40, 226, PW - 80, 150); a.fillStyle = "#fff6e2"; fit(a, pick(["ÉDITION SPÉCIALE", "SCANDALE !", "HONTE NATIONALE", "EXCLUSIF !"]), 60, 240, PW - 120, 124, 122, `%px ${BLACK}`, { align: "center" });
  a.fillStyle = INK; fit(a, "Ce qu'on n'aurait jamais dû voir", 50, 404, PW - 100, 170, 76, `bold %px ${SERIF}`, { align: "center" });
  a.fillStyle = "#26221b"; a.fillRect(150, 594, 600, 330); a.fillStyle = "#ece3cd"; a.font = `300px ${BLACK}`; a.textAlign = "center"; a.textBaseline = "middle"; a.fillText("?", PW / 2, 768);
  a.fillStyle = INK; fit(a, `${ed.map ? ed.map + " : r" : "R"}écit d'un désastre en ${ed.mins} minute${ed.mins > 1 ? "s" : ""}. Photo choc en page intérieure.`, 90, 950, PW - 180, 110, 36, `italic %px ${SERIF}`, { align: "center" });
  // page de droite : l'article
  const [right, b] = sheet(); b.font = `italic 20px ${SERIF}`; b.textBaseline = "top"; b.textAlign = "left"; b.fillText("Le Prototype", 44, 26); b.textAlign = "right"; b.fillText("Page 3 · Faits divers", PW - 44, 26); rule(b, 54, 3);
  const th = fit(b, s.title, 44, 72, PW - 88, 224, 84, `bold %px ${SERIF}`, { align: "center", lead: 1.05 }); fit(b, s.sub, 60, 84 + th, PW - 120, 60, 32, `italic %px ${SERIF}`, { align: "center" });
  photo(b, head, 170, 372, 560, 430); b.font = `italic 19px ${SERIF}`; b.textAlign = "center"; b.textBaseline = "top"; b.fillText(`${s.name}, juste avant de comprendre.`, PW / 2, 812, PW - 100); rule(b, 844, 1.5);
  fit(b, s.body, 60, 860, PW - 120, 200, 32, `%px ${SERIF}`, { lead: 1.26, justify: true });
  // page de gauche : les autres et les petites annonces
  const [left, c] = sheet(); c.font = `italic 20px ${SERIF}`; c.textBaseline = "top"; c.textAlign = "left"; c.fillText("Page 2 · En bref", 44, 26); c.textAlign = "right"; c.fillText(date, PW - 44, 26); rule(c, 54, 3);
  let y = 76; for (const o of ed.stories.filter(o => o !== s).slice(0, 3)) { const h = fit(c, o.title, 48, y, PW - 96, 96, 44, `bold %px ${SERIF}`); y += h + 6; y += fit(c, o.body, 48, y, PW - 96, 120, 26, `%px ${SERIF}`, { lead: 1.25, justify: true }) + 18; rule(c, y, 1.5); y += 20; }
  const ads = [...ADS].sort(() => Math.random() - 0.5); const h0 = 210; for (let k = 0; y + h0 < PH - 20 && k < ads.length; k++) { const x = 48 + (k % 2) * ((PW - 96) / 2 + 8), w = (PW - 96) / 2 - 8; c.lineWidth = 2; c.strokeRect(x, y, w, h0); c.fillStyle = INK; fit(c, ads[k][0], x + 14, y + 14, w - 28, 44, 38, `%px ${BLACK}`, { align: "center" }); fit(c, ads[k][1], x + 18, y + 72, w - 36, 126, 27, `%px ${SERIF}`, { align: "center", lead: 1.2 }); if (k % 2) y += h0 + 18; }
  return { cover, left, right, stamp: s.stamp, name: s.name };
}

// ---------------------------------------------------------------- animation
export const DURATION = 10.5;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), span = (t, a, b) => cl((t - a) / (b - a)), io = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3;
// caméra : [instant, x, y, zoom] dans le repère du journal (pli central en 0, 0)
const CAM = [[0, 450, 0, 0.62], [2.2, 450, 0, 0.62], [3.3, 0, 0, 0.62], [3.9, 0, 0, 0.62], [4.7, 450, 32, 1.42], [6.3, 450, 40, 1.5], [7.0, 450, -345, 1.36], [8.3, 450, -330, 1.4], [9.1, 0, 0, 0.62], [DURATION, 0, 10, 0.64]];
function camera(t) { let i = 0; while (i < CAM.length - 2 && t >= CAM[i + 1][0]) i++; const a = CAM[i], b = CAM[i + 1], k = io(span(t, a[0], b[0])); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * k); }
function draw(g, P, t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  const bg = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 800); bg.addColorStop(0, "#5a3b22"); bg.addColorStop(1, "#160c06"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); g.rotate(t * 0.12); g.fillStyle = "rgba(255,200,120,.05)"; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -110); g.lineTo(900, 110); g.fill(); } g.restore();
  const [cx, cy, z] = camera(t), spin = out(span(t, 0.1, 1.2)), hit = t > 1.2 ? 1 - span(t, 1.2, 1.55) : 0, slam = t > 7.75 ? 1 - span(t, 7.75, 8.1) : 0, q = (hit * 9 + slam * 14);
  g.save(); g.translate(W / 2 + Math.sin(t * 91) * q, H / 2 + Math.cos(t * 77) * q); g.scale(z, z); g.rotate((-0.02 + 0.006 * Math.sin(t * 0.9)) * (t < 3.3 ? 1 : 0.5)); g.translate(-cx, -cy);
  if (spin < 1) { g.translate(450, 0); g.rotate((1 - spin) * -Math.PI * 6); g.scale(Math.max(0.01, spin), Math.max(0.01, spin)); g.translate(-450, 0); }
  const page = (img, x) => { g.drawImage(img, x, -PH / 2); const f = g.createLinearGradient(x === 0 ? 0 : x + PW, 0, x === 0 ? 90 : x + PW - 90, 0); f.addColorStop(0, "rgba(40,25,10,.42)"); f.addColorStop(1, "rgba(40,25,10,0)"); g.fillStyle = f; g.fillRect(x, -PH / 2, PW, PH); };
  const th = io(span(t, 2.2, 3.3)) * Math.PI;
  g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 40; g.shadowOffsetY = 18; g.fillStyle = "#d8cdb2"; g.fillRect(th > Math.PI / 2 ? PW * Math.cos(th) : 0, -PH / 2, PW * (1 + Math.max(0, -Math.cos(th))), PH); g.restore();
  if (th > 0) page(P.right, 0);
  if (th >= Math.PI) page(P.left, -PW);
  else { // la page tourne : bandes verticales avec perspective
    const co = Math.cos(th), si = Math.sin(th), img = co >= 0 ? P.cover : P.left, n = th > 0 ? 60 : 1, w = PW / n;
    for (let i = 0; i < n; i++) { const u0 = i * w, u1 = u0 + w, bend = Math.sin(i / n * Math.PI) * si * 0.12, p = 1 / (1 - (u0 + w / 2) * si / 3400), x0 = u0 * (co + bend) * (1 + (p - 1) * 0.4), x1 = u1 * (co + bend) * (1 + (p - 1) * 0.4), sx = co >= 0 ? u0 : PW - u1;
      if (Math.abs(x1 - x0) < 0.05) continue; g.drawImage(img, sx, 0, w, PH, Math.min(x0, x1) - 0.4, -PH / 2 * p, Math.abs(x1 - x0) + 0.8, PH * p);
      if (si > 0.01) { g.fillStyle = `rgba(30,18,6,${0.34 * si * (co >= 0 ? 1 - i / n * 0.6 : 0.4 + i / n * 0.6)})`; g.fillRect(Math.min(x0, x1) - 0.4, -PH / 2 * p, Math.abs(x1 - x0) + 0.8, PH * p); } }
  }
  // feutre rouge autour de la tête, puis la flèche
  const ring = out(span(t, 4.9, 5.4)), arrow = out(span(t, 5.45, 5.75)); g.strokeStyle = "#d3180f"; g.lineCap = "round"; g.lineJoin = "round";
  if (ring > 0) { g.lineWidth = 11; g.beginPath(); for (let i = 0; i <= 70 * ring; i++) { const a = -2.2 + i / 70 * (Math.PI * 2 + 0.5), r = 1 + i / 70 * 0.07; g.lineTo(450 + Math.cos(a) * 185 * r, 34 + Math.sin(a) * 198 * r); } g.stroke(); }
  if (arrow > 0) { g.lineWidth = 10; g.beginPath(); g.moveTo(80, -70); g.quadraticCurveTo(110, 10, 80 + 165 * arrow, -70 + 95 * arrow); g.stroke(); if (arrow === 1) { g.beginPath(); g.moveTo(205, 2); g.lineTo(245, 25); g.lineTo(208, 56); g.stroke(); }
    g.save(); g.translate(76, -106); g.rotate(-0.1); g.fillStyle = "#d3180f"; g.font = `bold 50px "Comic Sans MS", "Segoe Print", cursive`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("CETTE TÊTE", 60, 0, 205); g.restore(); }
  if (t > 7.6) { const k = span(t, 7.6, 7.75), s = 1 + (1 - k) * 2.4; g.save(); g.translate(610, -235); g.rotate(-0.2); g.scale(s, s); g.globalAlpha = k * 0.9; g.font = `96px ${BLACK}`; g.textAlign = "center"; g.textBaseline = "middle"; const w = Math.min(470, g.measureText(P.stamp).width); g.fillStyle = "rgba(255,240,220,.72)"; g.fillRect(-w / 2 - 26, -66, w + 52, 132); g.strokeStyle = g.fillStyle = "#c3150d"; g.lineWidth = 9; g.strokeRect(-w / 2 - 26, -66, w + 52, 132); g.fillText(P.stamp, 0, 6, 470); g.restore(); }
  g.restore();
  const flash = t > 4.72 ? Math.exp(-(t - 4.72) * 6) : 0; if (flash > 0.01) { g.fillStyle = `rgba(255,255,255,${flash * 0.95})`; g.fillRect(0, 0, W, H); }
  const v = g.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 800); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const end = span(t, 9.0, 9.4); if (end > 0) { g.globalAlpha = end; g.fillStyle = "rgba(12,8,4,.82)"; g.fillRect(0, H - 74, W, 74); g.fillStyle = "#ffcf70"; g.font = `bold 34px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`Le Prototype · toute l'actualité de ${P.name}, hélas`, W / 2, H - 36, W - 80); g.globalAlpha = 1; }
}
/** Bande-son, programmée d'un coup vers « dest ». */
function score(dest) {
  const a = audio, N = o => a.noise({ dest, ...o }), T = o => a.tone({ dest, ...o });
  for (let i = 0; i < 6; i++) N({ dur: 0.2, vol: 0.12 + i * 0.03, type: "bandpass", f0: 500 + i * 120, f1: 1500, q: 1.2, a: 0.08, delay: i * 0.18 }); // tournoiement
  T({ f0: 110, f1: 42, dur: 0.4, vol: 0.7, delay: 1.2 }); N({ dur: 0.18, vol: 0.4, type: "lowpass", f0: 1400, f1: 200, delay: 1.2 });
  [[392, 0], [392, 0.14], [392, 0.28], [523, 0.42]].forEach(([f, d]) => { for (const m of [1, 1.26]) T({ type: "sawtooth", f0: f * m, dur: d === 0.42 ? 0.7 : 0.12, vol: 0.055, a: 0.01, delay: 1.35 + d }); }); // fanfare
  for (let i = 0; i < 14; i++) N({ dur: 0.09, vol: 0.1 + 0.12 * Math.sin(i / 14 * Math.PI), type: "highpass", f0: 1800 + Math.random() * 1800, a: 0.02, delay: 2.2 + i * 0.075 }); // papier
  T({ f0: 90, f1: 55, dur: 0.2, vol: 0.3, delay: 3.25 }); N({ dur: 0.7, vol: 0.12, type: "bandpass", f0: 400, f1: 1800, q: 1, a: 0.35, delay: 3.95 });
  N({ dur: 0.05, vol: 0.5, type: "highpass", f0: 2500, delay: 4.72 }); T({ f0: 2600, f1: 7800, dur: 0.9, vol: 0.02, a: 0.05, delay: 4.8 }); // appareil photo
  for (const [d, l] of [[4.9, 0.5], [5.45, 0.25]]) N({ dur: l, vol: 0.16, type: "bandpass", f0: 2300, f1: 3100, q: 3, a: 0.03, delay: d }); // feutre
  [[311, 0, 0.32], [294, 0.36, 0.32], [277, 0.72, 0.32], [261, 1.08, 0.95]].forEach(([f, d, l]) => { T({ type: "sawtooth", f0: f, f1: l > 0.5 ? f * 0.9 : f * 0.985, dur: l, vol: 0.1, a: 0.03, delay: 5.9 + d }); T({ type: "triangle", f0: f / 2, f1: l > 0.5 ? f * 0.45 : f * 0.49, dur: l, vol: 0.12, a: 0.03, delay: 5.9 + d }); }); // trombone triste
  T({ f0: 150, f1: 40, dur: 0.35, vol: 0.9, delay: 7.75 }); N({ dur: 0.12, vol: 0.6, type: "lowpass", f0: 2200, f1: 300, delay: 7.75 }); // tampon
  for (let i = 0; i < 26; i++) { const d = 8.2 + Math.random() * 1.5, f = 260 + Math.random() * 260; T({ type: "triangle", f0: f, f1: f * 0.8, dur: 0.09, vol: 0.035, a: 0.01, delay: d }); N({ dur: 0.08, vol: 0.03, type: "bandpass", f0: f * 4, q: 2, a: 0.01, delay: d }); } // rires
  T({ f0: 523, f1: 523, dur: 0.6, vol: 0.06, type: "triangle", delay: 9.6 }); T({ f0: 659, dur: 0.6, vol: 0.05, type: "triangle", delay: 9.6 });
}
const TYPES = ["video/mp4;codecs=avc1.4D0028,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,opus", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
export const videoType = () => typeof MediaRecorder === "undefined" ? "" : TYPES.find(t => MediaRecorder.isTypeSupported(t)) || "";

/** Fenêtre du journal. headOf(skin) → Promise<canvas>. */
export function openJournal(ed, headOf) {
  document.getElementById("journalModal")?.remove();
  const el = document.createElement("div"); el.id = "journalModal"; el.className = "screen modal-bg";
  el.innerHTML = `<div class="jr-card"><div class="jr-top"><div><small>LE JOURNAL DE LA PARTIE</small><b id="jrName"></b></div><button class="icon-btn" data-j="close" title="Fermer">✕</button></div>
    <div class="jr-view"><canvas width="${W}" height="${H}"></canvas><div class="jr-load">Impression en cours…</div></div>
    <div class="jr-bar"><button class="btn small ghost" data-j="prev" title="Joueur précédent">◀</button><button class="btn small ghost" data-j="again">Rejouer</button><button class="btn small ghost" data-j="next" title="Joueur suivant">▶</button><span class="jr-gap"></span><button class="btn small primary" data-j="save" disabled></button></div></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s), cv = $("canvas"), g = cv.getContext("2d", { alpha: false }), save = $('[data-j="save"]'), cache = new Map();
  let i = 0, run = 0, stop = () => {}, closed = false;
  const label = (text, on) => { save.textContent = text; save.disabled = !on; };
  async function play() {
    stop(); const id = ++run, s = ed.stories[i]; $("#jrName").textContent = s.name; for (const b of ["prev", "next"]) $(`[data-j="${b}"]`).classList.toggle("hidden", ed.stories.length < 2);
    let C = cache.get(i);
    if (!C) { $(".jr-load").classList.remove("hidden"); label("Préparation…", false); const head = await Promise.resolve(headOf(s.skin)).catch(() => null); if (closed || id !== run) return; cache.set(i, C = { P: pages(ed, i, head), blob: null }); }
    $(".jr-load").classList.add("hidden");
    const ctx = audio.ctx?.state === "running" ? audio.ctx : null, bus = ctx?.createGain(), type = C.blob ? "" : videoType(); let rec = null, dest = null, track = null, raf = 0, dead = false;
    if (bus) bus.connect(audio.sfxVol);
    draw(g, C.P, 0);
    if (type) try {
      const st = cv.captureStream(30); track = st.getVideoTracks()[0]; if (bus) { dest = ctx.createMediaStreamDestination(); bus.connect(dest); st.addTrack(dest.stream.getAudioTracks()[0]); }
      rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 4.8e6, audioBitsPerSecond: 160000 }); const bits = []; rec.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
      rec.onstop = () => { track.stop(); if (dead || !bits.length) return; C.blob = new Blob(bits, { type: type.split(";")[0] }); if (id === run && !closed) label("Télécharger la vidéo", true); };
      rec.start(500);
    } catch (e) { console.warn("journal : vidéo impossible", e); rec = null; }
    if (C.blob) label("Télécharger la vidéo", true); else label(rec ? "Enregistrement… 0 %" : "Vidéo indisponible ici", false);
    if (bus) score(bus);
    const t0 = performance.now(), hide = () => { if (document.hidden && !dead && !C.blob) { stop(); el._redo = true; } else if (!document.hidden && el._redo) { el._redo = false; play(); } }; // fenêtre cachée : l'image se fige, on recommencera
    document.addEventListener("visibilitychange", hide);
    const quiet = () => { if (bus) try { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(() => bus.disconnect(), 250); } catch {} };
    stop = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); quiet(); if (rec?.state === "recording") rec.stop(); if (!document.hidden || closed) document.removeEventListener("visibilitychange", hide); };
    const step = () => { if (dead) return; const t = (performance.now() - t0) / 1000; draw(g, C.P, Math.min(t, DURATION)); if (rec && !C.blob) label(`Enregistrement… ${Math.min(99, Math.floor(t / DURATION * 100))} %`, false);
      if (t < DURATION + 0.25) raf = requestAnimationFrame(step); else { document.removeEventListener("visibilitychange", hide); if (rec?.state === "recording") { label("Finition…", false); rec.stop(); } stop = quiet; } };
    raf = requestAnimationFrame(step);
  }
  const close = () => { closed = true; stop(); removeEventListener("keydown", key, true); el.remove(); audio.play("close"); };
  const key = e => { if (e.code === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
  addEventListener("keydown", key, true);
  el.addEventListener("click", e => {
    const j = e.target === el ? "close" : e.target.closest("[data-j]")?.dataset.j; if (!j) return;
    if (j === "close") return close();
    if (j === "save") { const b = cache.get(i)?.blob; if (!b) return; const a = document.createElement("a"), url = URL.createObjectURL(b); a.href = url;
      a.download = `journal-${ed.stories[i].name.normalize("NFD").replace(/[^\w-]+/g, "") || "partie"}-${ed.date.toLocaleDateString("sv-SE")}.${b.type.includes("mp4") ? "mp4" : "webm"}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); audio.play("click"); label("Vidéo enregistrée ✓", true); return; }
    if (j === "prev") i = (i + ed.stories.length - 1) % ed.stories.length; if (j === "next") i = (i + 1) % ed.stories.length;
    play();
  });
  play(); return { close };
}
