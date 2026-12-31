// De combien le sol qu'on VOIT dépasse le sol sur lequel on marche. Pistes, routes, dalles et marquages sont souvent un à six
// centimètres au-dessus du vrai sol et les pieds passent dedans : un objet plat posé à la hauteur des pieds serait caché dessous.
// La liste des surfaces plates est faite une seule fois par carte (game.js) et rangée dans la scène de la carte : elle part avec elle.
// Au salon, au casier et dans les aperçus, la scène n'en a pas : la réponse est toujours 0.
const { abs, min, cos, sin, floor, hypot } = Math;
const CASE = 4, MARGE = .002, PORTEE = .12, PLAFOND = .08;
/** Ce qui laisse voir le sol au travers ne le cache pas. */
const CLAIR = new Set(["glowPool", "frost", "silkFall", "glass", "fence"]);
const cle = (i, j) => i * 4096 + j;
/** Les cases que couvre une forme. */
const cases = (s, f) => {
  const dx = abs(s.ux) * s.hx + abs(s.uz) * s.hz + s.r, dz = abs(s.uz) * s.hx + abs(s.ux) * s.hz + s.r;
  for (let i = floor((s.x - dx) / CASE); i <= floor((s.x + dx) / CASE); i++) for (let j = floor((s.z - dz) / CASE); j <= floor((s.z + dz) / CASE); j++) f(cle(i, j));
};
const range = (grille, s) => cases(s, k => { const L = grille.get(k); if (L) L.push(s); else grille.set(k, [s]); });
/** Deux formes à plat se touchent-elles ? Rectangle tourné (demi-côtés hx et hz, premier côté dans la direction ux, uz), bord arrondi de r ; un disque a des côtés nuls. */
const separe = (a, b, ax, az) => abs((b.x - a.x) * ax + (b.z - a.z) * az) >= a.r + b.r + a.hx * abs(a.ux * ax + a.uz * az) + a.hz * abs(a.ux * az - a.uz * ax) + b.hx * abs(b.ux * ax + b.uz * az) + b.hz * abs(b.ux * az - b.uz * ax);
const touche = (a, b) => {
  if (separe(a, b, a.ux, a.uz) || separe(a, b, -a.uz, a.ux) || separe(a, b, b.ux, b.uz) || separe(a, b, -b.uz, b.ux)) return false;
  if (!a.r && !b.r) return true; const x = b.x - a.x, z = b.z - a.z, l = hypot(x, z); return l < 1e-6 || !separe(a, b, x / l, z / l);
};
const forme = (x, z, hx, hz, tour = 0, r = 0, y = 0) => ({ x, z, hx, hz, ux: cos(tour), uz: -sin(tour), r, y });

/** Liste des surfaces plates d'une carte dépliée, rangée par cases de quatre mètres. */
export function releveSol(map) {
  const murs = new Map(), grille = new Map(), L = [];
  for (const b of map.boxes || []) {
    if (b.brk) continue; const s = forme((b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, (b.max[0] - b.min[0]) / 2, (b.max[2] - b.min[2]) / 2, 0, 0, b.max[1]);
    if (!b.pass) range(murs, s); if (!b.hidden && !CLAIR.has(b.look)) L.push(s);
  }
  for (const d of map.decor || []) {
    if (d.rotX || d.rotZ || CLAIR.has(d.look)) continue;
    if (d.type === "cyl") { if (!d.axis) L.push(forme(d.x, d.z, 0, 0, 0, d.r2 ?? d.r, d.y1)); }
    else if (d.type === "img") { if (d.flat) L.push(forme(d.x, d.z, d.w / 2, d.h / 2, d.ry || 0, 0, d.y)); }
    else if (!d.type && d.min) L.push(forme((d.min[0] + d.max[0]) / 2, (d.min[2] + d.max[2]) / 2, (d.max[0] - d.min[0]) / 2, (d.max[2] - d.min[2]) / 2, d.rotY || 0, 0, d.max[1]));
  }
  let n = 0;
  for (const s of L) {
    // assez large pour être du sol : les petits objets posés dessus (plots, câbles, pieds de meuble) ne soulèvent rien
    const l = 2 * (min(s.hx, s.hz) + s.r); if (l < .1) continue;
    let bas = s.y > 0 && s.y <= PORTEE ? 0 : null;
    cases(s, k => { for (const b of murs.get(k) || []) if (b.y < s.y - MARGE && b.y >= s.y - PORTEE && (bas === null || b.y > bas) && touche(s, b)) bas = b.y; });
    if (bas === null || s.y - bas > .035 && l < .5) continue;
    range(grille, s); n++;
  }
  return { grille, n };
}


/** La plus haute surface sous la forme p, au-dessus des pieds. Entre 8 et 12 cm, elle ne compte que si le personnage a les pieds dedans (tombes du
 *  Cimetière) : à côté, c'est un rebord, et il ne soulève pas l'objet. Plus haut, c'est un meuble. */
function haut(sol, p, x, z, y) {
  let h = 0; const pieds = forme(x, z, 0, 0, 0, .2);
  cases(p, k => { for (const s of sol.grille.get(k) || []) { const d = s.y - y; if (d > h && d > MARGE && d <= PORTEE && touche(p, s) && (d <= PLAFOND || touche(pieds, s))) h = d; } });
  return h;
}
/** Hauteur (en mètres) du sol visible au-dessus de y, sous un disque de rayon r centré en x, z. */
export const solVisible = (scene, x, y, z, r = 0) => { const sol = scene?.userData.sol; return sol ? haut(sol, forme(x, z, 0, 0, 0, r), x, z, y) : 0; };
/** La même chose pour un personnage, sous un rectangle de son repère (+Z devant lui, +X à sa gauche). */
export function solSous(c, x0, x1, z0, z1) {
  const { position: o, rotation, parent } = c.root, sol = parent?.userData.sol; if (!sol) return 0;
  const a = rotation.y, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  return haut(sol, forme(o.x + x * cos(a) + z * sin(a), o.z - x * sin(a) + z * cos(a), (x1 - x0) / 2, (z1 - z0) / 2, a), o.x, o.z, o.y);
}
/** Pour un accessoire d'emote : f(t) donne cette hauteur. Lue au départ, puis une seule fois à 0,3 s : vu de loin, un ami finit alors de glisser jusqu'à
 *  sa place. Rien d'autre n'est calculé pendant l'emote. */
export function solEmote(c, x0, x1, z0, z1) { let h = solSous(c, x0, x1, z0, z1), relu = false; return t => { if (!relu && t > .3) { relu = true; h = solSous(c, x0, x1, z0, z1); } return h; }; }
