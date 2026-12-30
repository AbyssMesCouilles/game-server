// Braquage : règles partagées par le serveur et le jeu (vision des gardes, bruit, difficulté, atouts, butin).
// Tout ce qui se voit à l'écran (cônes, jauges, cercles de bruit) est calculé avec les mêmes formules que le serveur.
const LIEUX = require("./heist-lieux.json");
const BY_LIEU = new Map(LIEUX.map(l => [l.id, l]));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Part de a (difficulté 1) et s'approche de b sans jamais l'atteindre : l'infini reste jouable, mais toujours plus dur. */
const vers = (d, a, b, k = 0.22) => b + (a - b) * Math.exp(-(d - 1) * k);

// ---------- Difficultés d'un contrat ----------
const DIFFS = [
  { id: 1, nom: "Pro", desc: "Déjà tendu : gardes attentifs, balles comptées.", prime: 1 },
  { id: 2, nom: "Expert", desc: "Caméras, rondes plus serrées, réflexes plus vifs.", prime: 1.4 },
  { id: 3, nom: "Maître", desc: "Rayons laser, casques, gardes qui fouillent à deux.", prime: 1.9 },
  { id: 4, nom: "Fantôme", desc: "Tout le personnel est là et personne ne rêvasse.", prime: 2.6 },
  { id: 5, nom: "Légende", desc: "Une seconde d'hésitation et c'est fini.", prime: 3.5 },
];
/** Difficulté réelle d'un étage de la tournée infinie. */
const diffOf = level => 1 + (Math.max(1, level) - 1) * 0.42;

/** Réglages des gardes pour une difficulté (nombre à virgule, sans limite haute). */
function params(d) {
  return {
    d,
    vue: vers(d, 17, 27), // portée de la vue (m)
    angle: vers(d, 50, 63) * Math.PI / 180, // demi-angle du cône
    jauge: vers(d, 1, 2.15), // vitesse de remplissage de la jauge
    degaine: vers(d, 1.5, 0.74), // secondes entre « repéré » et son coup de feu
    temoin: vers(d, 1.85, 0.88, 0.16), // il voit un collègue tomber
    corps: vers(d, 2.4, 1.2, 0.16), // il est devant le corps d'un collègue
    approche: vers(d, 5, 1.2, 0.16), // secondes au plus pour aller voir ce qui traîne là-bas avant d'être sûr
    ouie: vers(d, 1, 1.45),
    force: vers(d, 0.28, 0.6), // étranglement : poussée vers la droite (par seconde)
    reserve: Math.round(vers(d, 20, 8)), // balles en plus du chargeur
    fouille: vers(d, 4.2, 8.5), // secondes passées à chercher sur place
    curieux: d < 2.6 ? 1 : d < 5 ? 2 : 3, // gardes qui se déplacent pour un même bruit
    casques: clamp((d - 2.4) * 0.12, 0, 0.45), // part de gardes casqués
    renforts: Math.min(10, Math.floor(Math.max(0, d - 3) * 1.2)), // rondes supplémentaires au hasard
    camera: vers(d, 1.9, 1.05), // secondes pour qu'une caméra soit sûre d'elle
    hasard: clamp(0.1 + d * 0.06, 0, 0.5), // rondes qui changent d'avis
  };
}

/** Taille de l'équipe : seul, personne ne couvre tes arrières, les gardes hésitent donc un peu plus et tu as plus de balles. */
function equipe(P, n) {
  const k = n <= 1 ? 1.3 : n === 2 ? 1.12 : n === 3 ? 1 : 0.94;
  for (const q of ["degaine", "temoin", "corps", "approche"]) P[q] *= k;
  if (n <= 1) P.reserve += 6;
  return P;
}

// ---------- Vision ----------
const EYE = 1.62;
const VISION = { suspect: 0.34, vient: 0.68, coller: 1.35, oubli: 0.55, baisse: 0.2 };
/** Hauteurs regardées sur un joueur : tête et buste, selon sa posture. */
const STANCE = { stand: { head: 1.62, chest: 1.1, k: 1 }, crouch: { head: 1.02, chest: 0.62, k: 0.6 }, prone: { head: 0.34, chest: 0.2, k: 0.34 } };
const stanceOf = anim => anim === "prone" || anim === "pronemove" ? "prone" : anim === "crouch" || anim === "crouchwalk" || anim === "slide" || anim === "healcrouch" ? "crouch" : "stand";
/** Secondes pour être repéré à cette distance, debout, bien en face, en pleine lumière. Jamais instantané, sauf collé au garde. */
const tempsVue = dist => dist < VISION.coller ? 0.14 : 0.6 + 0.3 * (dist - VISION.coller);
/** Vitesse de la jauge (par seconde). seen : part visible du corps (0 à 1) ; ang : écart au regard / demi-angle (0 au centre, 1 au bord). */
function vitesseJauge(P, dist, ang, seen, { anim = "idle", speed = 0, sombre = false, k = 1 } = {}) {
  if (seen <= 0) return 0;
  const S = STANCE[stanceOf(anim)];
  let v = P.jauge / tempsVue(dist) * S.k * seen * (1 - 0.55 * ang * ang) * k;
  if (speed > 7) v *= 1.4; else if (speed < 0.3) v *= 0.8;
  if (sombre) v *= 0.45;
  return dist < VISION.coller ? v : Math.min(v, 2.1);
}

// ---------- Bruit (rayon en mètres, en terrain dégagé ; un mur l'étouffe) ----------
const BRUIT = { marche: 3.2, course: 7.5, sprint: 11.5, accroupi: 0.7, chute: 6, porte: 2.6, defonce: 19, tir: 8.5, impact: 5, crosse: 3.4, lutte: 3.4, corps: 4.2, butin: 2.2, crochet: 2, camera: 8, laser: 30, mur: 0.52 };

// ---------- Objets à lancer ----------
const OBJETS = {
  bouteille: { nom: "Bouteille d'alcool", r: 15, casse: true, son: "verre", masse: 1 },
  vin: { nom: "Bouteille de vin", r: 15, casse: true, son: "verre", masse: 1 },
  verre: { nom: "Verre", r: 11, casse: true, son: "verre", masse: 0.7 },
  tasse: { nom: "Tasse", r: 11, casse: true, son: "porcelaine", masse: 0.8 },
  assiette: { nom: "Assiette", r: 14, casse: true, son: "porcelaine", masse: 0.8 },
  vase: { nom: "Vase", r: 18, casse: true, son: "porcelaine", masse: 1.6 },
  canette: { nom: "Canette", r: 12, son: "metal", masse: 0.5 },
  casserole: { nom: "Casserole", r: 19, son: "metal", masse: 1.5 },
  brique: { nom: "Brique", r: 14, son: "pierre", masse: 1.6 },
  cle: { nom: "Clé à molette", r: 15, son: "metal", masse: 1.2 },
  balle: { nom: "Balle de golf", r: 10, son: "bois", masse: 0.4 },
  livre: { nom: "Gros livre", r: 9, son: "bois", masse: 1 },
  reveil: { nom: "Réveil", r: 21, son: "reveil", dure: 5, masse: 0.7 },
  douille: { nom: "Poignée de douilles", r: 8, son: "metal", masse: 0.3 },
  fruit: { nom: "Pomme", r: 7, son: "bois", masse: 0.5 },
};
const LANCER = { v: 13.5, haut: 2.6, grav: 15, max: 3 };
/** Trajectoire d'un objet lancé : même calcul pour l'arc affiché et pour le point de chute. hit(a, b) renvoie { t, n } ou null. */
function trajectoire(o, d, power, hit, step = 0.03) {
  const pts = [[o[0], o[1], o[2]]], v = [d[0] * LANCER.v * power, d[1] * LANCER.v * power + LANCER.haut, d[2] * LANCER.v * power], p = [o[0], o[1], o[2]];
  let t = 0, bounce = 0;
  for (let i = 0; i < 160; i++) {
    const a = [p[0], p[1], p[2]]; v[1] -= LANCER.grav * step;
    const b = [p[0] + v[0] * step, p[1] + v[1] * step, p[2] + v[2] * step], h = hit(a, b);
    t += step;
    if (h) {
      const q = [a[0] + (b[0] - a[0]) * h.t, a[1] + (b[1] - a[1]) * h.t, a[2] + (b[2] - a[2]) * h.t], n = h.n || [0, 1, 0];
      pts.push(q);
      if (n[1] > 0.6 || bounce++ > 3) return { pts, t, end: q };
      const k = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
      for (let c = 0; c < 3; c++) { v[c] = (v[c] - 1.5 * k * n[c]) * 0.45; p[c] = q[c] + n[c] * 0.04; }
      continue;
    }
    p[0] = b[0]; p[1] = b[1]; p[2] = b[2]; pts.push([p[0], p[1], p[2]]);
    if (p[1] < -30) break;
  }
  return { pts, t, end: pts[pts.length - 1] };
}

// ---------- Butin : nom, secondes pour le mettre dans le sac, valeur ----------
const BUTIN = {
  liasse: { nom: "Liasses de billets", t: 2.2, v: 24000 }, caisse: { nom: "Fond de caisse", t: 2.6, v: 6500 }, palette: { nom: "Palette de billets", t: 7.5, v: 180000 },
  lingot: { nom: "Lingots d'or", t: 4.6, v: 95000 }, bijoux: { nom: "Parure de bijoux", t: 3, v: 52000 }, montre: { nom: "Montres de luxe", t: 2.4, v: 31000 },
  diamant: { nom: "Diamant", t: 5.5, v: 260000 }, couronne: { nom: "Couronne", t: 6.5, v: 340000 }, tableau: { nom: "Toile de maître", t: 6, v: 210000 },
  statuette: { nom: "Statuette ancienne", t: 4, v: 88000 }, vase: { nom: "Vase de collection", t: 4.5, v: 74000 }, masque: { nom: "Masque antique", t: 4.5, v: 120000 },
  dossier: { nom: "Dossier secret", t: 3.2, v: 66000 }, disque: { nom: "Disque dur chiffré", t: 5, v: 105000 }, prototype: { nom: "Prototype", t: 7, v: 290000 },
  fiole: { nom: "Fioles expérimentales", t: 3.6, v: 82000 }, puce: { nom: "Jetons et plaques", t: 2.8, v: 28000 }, passeport: { nom: "Passeports vierges", t: 2.6, v: 36000 },
  bobine: { nom: "Bobine originale", t: 4, v: 58000 }, violon: { nom: "Violon ancien", t: 5, v: 150000 }, vin: { nom: "Grand cru", t: 3, v: 44000 },
  relique: { nom: "Relique", t: 5, v: 135000 }, plan: { nom: "Plans confidentiels", t: 3.4, v: 71000 }, carte: { nom: "Carte au trésor", t: 3.6, v: 90000 },
  cristal: { nom: "Cristal lunaire", t: 5.2, v: 240000 }, uranium: { nom: "Barre d'uranium", t: 7, v: 320000 }, trophee: { nom: "Trophée en or", t: 4.2, v: 86000 },
  serveur: { nom: "Module de serveur", t: 4.8, v: 97000 }, epice: { nom: "Safran rare", t: 2.8, v: 39000 }, livre: { nom: "Manuscrit enluminé", t: 4.4, v: 125000 },
};

// ---------- Serrures ----------
const SERRURE = { crochet: 5.5, poste: 3.5, corps: 0.7, carte: 1.1, cacher: 1.2 };

// ---------- Étranglement ----------
const PRISE = { dist: 1.75, dos: -0.2, pousse: 0.092, max: 15, crosse: 1.95, cone: 0.95, grip: 0.36 };

// ---------- Atouts : un au départ d'un contrat, un de plus à chaque étage de la tournée ----------
const ATOUTS = [
  { id: "feutre", nom: "Semelles de feutre", ico: "🥿", desc: "Tes pas portent deux fois moins loin." },
  { id: "doigts", nom: "Doigts agiles", ico: "🖐️", desc: "Butin et serrures : un tiers plus vite." },
  { id: "chargeur", nom: "Chargeur bien garni", ico: "🔋", desc: "10 balles de réserve en plus." },
  { id: "sombre", nom: "Tenue sombre", ico: "🥷", desc: "Les gardes te remarquent 25 % moins vite." },
  { id: "poigne", nom: "Poigne de fer", ico: "✊", desc: "Étrangler demande beaucoup moins d'efforts." },
  { id: "poches", nom: "Poches profondes", ico: "🎒", desc: "Trois objets à lancer au lieu d'un, et un réveil en cadeau." },
  { id: "oreille", nom: "Oreille fine", ico: "👂", desc: "Tu devines les gardes à travers les murs, à 13 m." },
  { id: "sangfroid", nom: "Sang-froid", ico: "🧊", desc: "Repéré ? Le garde met une demi-seconde de plus à tirer.", min: 2 },
  { id: "epaules", nom: "Épaules solides", ico: "💪", desc: "Porter un corps ne te ralentit plus.", min: 2 },
  { id: "brouilleur", nom: "Brouilleur", ico: "📡", desc: "Une fois par lieu : caméras et lasers coupés 20 s autour de toi.", min: 4 },
  { id: "repere", nom: "Repérage", ico: "🔭", desc: "Tous les gardes restent marqués pendant les 25 premières secondes.", min: 4 },
  { id: "sac", nom: "Double fond", ico: "💼", desc: "Tout ce que tu mets dans le sac vaut 30 % de plus.", min: 6 },
  { id: "chance", nom: "Seconde chance", ico: "🍀", desc: "Tournée : une vie de plus pour l'équipe.", tournee: true },
];
const BY_ATOUT = new Map(ATOUTS.map(a => [a.id, a]));

// ---------- Tournée infinie ----------
const TOURNEE = { vies: 3, max: 5, bonusTous: 4 }; // une vie rendue tous les 4 étages réussis
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Lieu d'un étage : jamais deux fois le même avant d'avoir fait le tour, les plus durs arrivent plus tard. */
function lieuOf(seed, level) {
  const n = LIEUX.length, tour = Math.floor((level - 1) / n), rnd = mulberry(seed * 7919 + tour * 104729);
  const list = LIEUX.map(l => ({ id: l.id, k: rnd() * 2.6 + (tour ? 0 : l.rang || 1) })).sort((a, b) => a.k - b.k);
  return list[(level - 1) % n].id;
}

// ---------- Étoiles d'un contrat ----------
const stars = r => r.win ? 1 + (r.discret ? 1 : 0) + (r.temps <= r.cible ? 1 : 0) : 0;
/** Prime totale : le butin, plus des bonus de style. */
function prime(r, diff) {
  const D = DIFFS[clamp(Math.round(diff), 1, 5) - 1], k = Math.max(D.prime, 1 + (diff - 1) * 0.62);
  const bonus = []; let m = 1;
  if (r.fantome) { bonus.push(["Fantôme : personne n'a rien soupçonné", 0.6]); m += 0.6; }
  else if (r.discret) { bonus.push(["Aucun corps découvert, aucune alerte", 0.25]); m += 0.25; }
  if (r.morts === 0 && r.ko === 0) { bonus.push(["Mains propres : aucun garde touché", 0.5]); m += 0.5; }
  else if (r.morts === 0) { bonus.push(["Aucun mort", 0.2]); m += 0.2; }
  if (r.temps <= r.cible) { bonus.push(["Coup éclair", 0.25]); m += 0.25; }
  return { k, bonus, total: Math.round(r.valeur * k * m / 100) * 100 };
}
const PRIX = new Map(); // toLocaleString est lent, et la mise en valeur du butin demande les mêmes sommes à chaque image
const argent = n => { n = Math.round(n || 0); let t = PRIX.get(n); if (!t) { if (PRIX.size > 500) PRIX.clear(); PRIX.set(n, t = n.toLocaleString("fr-FR") + " €"); } return t; };

/** Animations envoyées en un nombre. Les gestes viennent de heistPose.js ou, à défaut, des poses des passants. */
const ANIMS = ["idle", "walk", "run", "aim", "discute", "telephone", "fume", "cafe", "montre", "lampe", "verifie", "assis", "clavier", "ecrans", "dort", "ennui", "etire", "inspecte", "balai", "sert",
  "suspect", "cherche", "degaine", "tire", "radio", "surpris", "etrangleV", "ko", "mort_tete", "mort_corps", "touche", "porte", "croise", "garde", "crie"];
const ANIM_ID = Object.fromEntries(ANIMS.map((a, i) => [a, i]));
/** Occupé à autre chose : il regarde moins loin et moins large. */
const DISTRAIT = new Set(["telephone", "clavier", "ecrans", "dort", "balai", "cafe", "inspecte", "sert", "montre"]);
const ETATS = ["ronde", "suspect", "cherche", "alerte", "saisi", "hors"];

/** Angle d'une caméra à l'instant t (ms) : balayage lent, avec une pause à chaque bout. */
function camYaw(c, t) {
  const T = (c.periode || 9) * 1000, u = ((t + (c.phase || 0) * T) % T) / T, k = u < 0.5 ? u * 2 : 2 - u * 2, s = clamp((k - 0.18) / 0.64, 0, 1);
  return c.ry + (c.arc ?? 0.8) * (s * s * (3 - 2 * s) * 2 - 1);
}
const CAMERA = { portee: 13, angle: 0.42, tir: 2300 };
const laserOn = (l, t) => !l.on || ((t / 1000 + (l.phase || 0)) % (l.on + (l.off || 0))) < l.on;

module.exports = { LIEUX, BY_LIEU, DIFFS, diffOf, params, equipe, EYE, VISION, STANCE, stanceOf, tempsVue, vitesseJauge, BRUIT, OBJETS, LANCER, trajectoire, BUTIN, SERRURE, PRISE,
  ATOUTS, BY_ATOUT, TOURNEE, lieuOf, mulberry, stars, prime, argent, ANIMS, ANIM_ID, DISTRAIT, ETATS, camYaw, CAMERA, laserOn, clamp };
