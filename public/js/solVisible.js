// De combien le sol qu'on VOIT dépasse le sol sur lequel on marche. Pistes, routes, dalles et marquages sont souvent un à six
// centimètres au-dessus du vrai sol et les pieds passent dedans : un objet plat posé à la hauteur des pieds serait caché dessous.
// La liste des surfaces plates est faite une seule fois par carte (game.js) et rangée dans la scène de la carte : elle part avec elle.
// Au salon, au casier et dans les aperçus, la scène n'en a pas : la réponse est toujours 0.
const { abs, min, max, cos, sin, floor, hypot } = Math;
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

/** Où tombe le point du monde (x, z) dans le repère d'une forme. */
const dansX = (s, x, z) => (x - s.x) * s.ux + (z - s.z) * s.uz, dansZ = (s, x, z) => (z - s.z) * s.ux - (x - s.x) * s.uz;
const dedans = (s, x, z) => s.r ? hypot(x - s.x, z - s.z) <= s.r : abs(dansX(s, x, z)) <= s.hx && abs(dansZ(s, x, z)) <= s.hz;
/** Part de la surface s couverte par un volume v (rectangles, tournés ou non : à quelques centimètres près, cela suffit). */
const couvre = (s, v) => {
  const a = abs(s.ux * v.ux + s.uz * v.uz), b = abs(s.ux * v.uz - s.uz * v.ux), f = a > .99 || b > .99 || v.r ? 1 : .8, hx = f * (v.hx * a + v.hz * b) + v.r * .89, hz = f * (v.hx * b + v.hz * a) + v.r * .89, x = dansX(s, v.x, v.z), z = dansZ(s, v.x, v.z), k = s.r ? .89 * s.r : 0, sx = s.hx + k, sz = s.hz + k;
  return max(0, min(sx, x + hx) - max(-sx, x - hx)) * max(0, min(sz, z + hz) - max(-sz, z - hz));
};

/** Liste des surfaces plates d'une carte dépliée, rangée par cases de quatre mètres. */
export function releveSol(map) {
  const murs = new Map(), petits = new Map(), poses = new Map(), grille = new Map(), L = [], V = [], bon = [], flaques = [];
  // trop étroit : un câble, une plinthe ; trop court : un petit objet
  const garde = s => { s.court = 2 * (min(s.hx, s.hz) + s.r); s.long = 2 * (max(s.hx, s.hz) + s.r); if (s.court >= .08 && s.long >= .15) L.push(s); };
  const volume = (s, y0) => { s.y0 = y0; if (s.y - y0 > .08) V.push(s); return s; };
  const boite = (d, tour) => volume(forme((d.min[0] + d.max[0]) / 2, (d.min[2] + d.max[2]) / 2, (d.max[0] - d.min[0]) / 2, (d.max[2] - d.min[2]) / 2, tour, 0, d.max[1]), d.min[1]);
  for (const b of map.boxes || []) { const s = boite(b, 0); if (b.brk) continue; if (!b.pass) range(murs, s); if (b.look === "glowPool") flaques.push(s); if (!b.hidden && !CLAIR.has(b.look)) garde(s); }
  for (const d of map.decor || []) {
    // la flaque de lumière que world.js pose la nuit sous chaque lampadaire
    if (d.look === "light" && d.min && d.max?.[1] > 2.5 && map.mode !== "heist") flaques.push(forme((d.min[0] + d.max[0]) / 2, (d.min[2] + d.max[2]) / 2, 4.5, 4.5, 0, 0, .04));
    if (d.rotX || d.rotZ) continue; let s = null;
    if (d.type === "img") { if (d.flat) s = forme(d.x, d.z, d.w / 2, d.h / 2, d.ry || 0, 0, d.y); }
    else if (d.type === "cyl") { if (!d.axis) s = volume(forme(d.x, d.z, 0, 0, 0, d.r2 ?? d.r, d.y1), d.y0); }
    else if (!d.type && d.min) s = boite(d, d.rotY || 0);
    if (s && !CLAIR.has(d.look)) garde(s);
    if (s && d.look === "glowPool") flaques.push(s);
  }
  L.sort((a, b) => a.y - b.y);
  for (const s of L) {
    let bas = s.y > 0 && s.y <= PORTEE ? 0 : null;
    cases(s, k => { const M = murs.get(k); if (M) for (const b of M) if (b.y < s.y - MARGE && b.y >= s.y - PORTEE && (bas === null || b.y > bas) && touche(s, b)) bas = b.y; });
    if (bas === null) continue;
    // e : hauteur au-dessus du sol solide ; m : épaisseur au-dessus de ce qui est dessiné juste dessous
    const e = s.y - bas; let m = !s.r && s.court >= .6 && s.y - s.y0 <= .0205 ? s.y - s.y0 : e;
    for (const q of poses.get(cle(floor(s.x / CASE), floor(s.z / CASE))) || []) if (q.y >= bas && s.y - q.y > MARGE && s.y - q.y < m && dedans(q, s.x, s.z)) m = s.y - q.y;
    // épais et court, c'est un socle ou un plot, pas du sol. Une bande longue compte, même large de neuf centimètres ; un dessin mince aussi
    s.large = s.court >= 3; const mince = m <= .0205 || s.court >= .9 && m <= .035;
    if (!mince && s.long < (s.r ? 1.6 : 1.2) || e > PLAFOND && !s.large) continue;
    if (m > .0205 && !s.large) { s.pris = 0; range(petits, s); }
    bon.push(s); range(poses, s);
  }
  // le socle d'un meuble n'est pas du sol : un volume plus haut couvre l'essentiel de sa place et n'en laisse voir qu'un liseré
  if (petits.size) for (const v of V) cases(v, k => { const P = petits.get(k); if (P) for (const s of P) if (v !== s && s.vu !== v && v.y > s.y + .08 && v.y0 <= s.y + .06 && v.y0 >= s.y - .15) { s.vu = v; s.pris += couvre(s, v); } });
  let n = 0;
  for (const s of bon) {
    s.vu = null; if (s.pris) { const a = 2 * s.hx + 1.78 * s.r, b = 2 * s.hz + 1.78 * s.r; if (s.pris > .5 * a * b && (a * b - s.pris) / (2 * (a + b)) < .12) continue; }
    range(grille, s); n++;
  }
  return { grille, n, flaques };
}

/** Une surface compte-t-elle pour un personnage dont les pieds sont en x, z, à la hauteur y ? Au-delà de 8 cm, seulement un vrai sol de plus de trois mètres
 *  de large où il a les pieds dedans : à côté, c'est un rebord ; plus étroit, c'est une butte ; plus haut, c'est un meuble. */
const compte = (s, y, pieds) => { const d = s.y - y; return d > MARGE && d <= PORTEE && (d <= PLAFOND || s.large && touche(pieds, s)); };
/** La plus haute surface sous la forme p, au-dessus des pieds. */
function haut(sol, p, x, z, y) {
  let h = 0; const pieds = forme(x, z, 0, 0, 0, .2);
  cases(p, k => { for (const s of sol.grille.get(k) || []) if (s.y - y > h && touche(p, s) && compte(s, y, pieds)) h = s.y - y; });
  return h;
}
/** Hauteur (en mètres) du sol visible au-dessus de y, sous un disque de rayon r centré en x, z. */
export const solVisible = (scene, x, y, z, r = 0) => { const sol = scene?.userData.sol; return sol ? haut(sol, forme(x, z, 0, 0, 0, r), x, z, y) : 0; };
/** Un rectangle du repère d'un personnage (+Z devant lui, +X à sa gauche), posé dans le monde. */
const pose = (o, a, x0, x1, z0, z1, r = 0) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; return forme(o.x + x * cos(a) + z * sin(a), o.z - x * sin(a) + z * cos(a), (x1 - x0) / 2, (z1 - z0) / 2, a, r); };
/** Hauteur du sol visible au-dessus des pieds d'un personnage, sous un petit disque de son repère, ou sous un rectangle de demi-côtés dx et dz. */
export function solSous(c, x, z, r = .05, dx = 0, dz = 0) {
  const { position: o, rotation, parent } = c.root, sol = parent?.userData.sol; return sol ? haut(sol, pose(o, rotation.y, x - dx, x + dx, z - dz, z + dz, r), o.x, o.z, o.y) : 0;
}
/** Hauteur de la plus haute flaque de lumière au-dessus d'un rectangle du repère d'un personnage, si l'une d'elles passe sous dessus ; sinon 0. */
export function flaque(c, x0, x1, z0, z1, dessus) {
  const { position: o, rotation, parent } = c.root, sol = parent?.userData.sol; if (!sol) return 0; const p = pose(o, rotation.y, x0, x1, z0, z1); let bas = 9, h = 0;
  for (const s of sol.flaques) { const y = s.y - o.y; if (y > 0 && y <= PORTEE && touche(p, s)) { bas = min(bas, y); h = max(h, y); } } return bas < dessus ? h : 0;
}
/** Un objet raide à cheval sur un bord : le côté le plus haut s'enfonce un peu plutôt que de laisser l'autre pendre à plus de 2,5 cm du sol nu. */
export const cale = (haut, bas) => min(haut, bas + .025);
/** Hauteur d'un objet raide dont le pied est un disque de rayon r. */
export function pied(c, x, z, r) { const h = solSous(c, x, z, r); let bas = h; if (h) for (let i = 0; i < 8; i++) bas = min(bas, solSous(c, x + r * cos(i * .7854), z + r * sin(i * .7854), 0)); return cale(h, bas); }

/** Le relief du sol visible sous un rectangle du repère d'un personnage. Presque toujours, il est plat : `h` suffit et `bosse` est faux. À cheval sur un bord,
 *  `bosse` est vrai et le rectangle est découpé en nx par nz carreaux :
 *  coins donne la hauteur aux (nx + 1) par (nz + 1) coins, rangée après rangée ;
 *  dessus(x, z) passe toujours au-dessus de ce qui dépasse (un tissu, un cercle), pres(x, z) suit le sol au plus près (un pied, une goutte). */
export function relief(c, x0, x1, z0, z1, nx, nz) {
  const { position: o, rotation, parent } = c.root, sol = parent?.userData.sol, R = { h: 0, bosse: false, dessus: () => R.h, pres: () => R.h }; if (!sol) return R;
  const a = rotation.y, p = pose(o, a, x0, x1, z0, z1), pieds = forme(o.x, o.z, 0, 0, 0, .2), S = new Set();
  cases(p, k => { for (const s of sol.grille.get(k) || []) if (!S.has(s) && touche(p, s) && compte(s, o.y, pieds)) { S.add(s); R.h = max(R.h, s.y - o.y); } });
  if (!S.size) return R;
  // la plus haute couvre les quatre coins : c'est plat
  const coins = [[x0, z0], [x0, z1], [x1, z0], [x1, z1]].map(([x, z]) => pose(o, a, x, x, z, z));
  for (const s of S) if (s.y - o.y > R.h - 1e-6 && coins.every(q => dedans(s, q.x, q.z))) return R;
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, C = new Float32Array(nx * nz), N = new Float32Array((nx + 1) * (nz + 1)), T = [...S].sort((a, b) => b.y - a.y), q = pose(o, a, x0, x0 + dx, z0, z0 + dz), ca = cos(a), sa = sin(a), X = q.x, Z = q.z; let bas = 9;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    q.x = X + i * dx * ca + j * dz * sa; q.z = Z - i * dx * sa + j * dz * ca; let h = 0; for (const s of T) if (touche(q, s)) { h = s.y - o.y; break; }
    C[j * nx + i] = h; bas = min(bas, h); for (const k of [0, 1, nx + 1, nx + 2]) { const m = j * (nx + 1) + i + k; if (h > N[m]) N[m] = h; }
  }
  if (bas > R.h - 1e-6) return R;
  const lit = (A, n, m, u, v) => { u = min(n - 1, max(0, u)); v = min(m - 1, max(0, v)); const i = min(n - 2, floor(u)), j = min(m - 2, floor(v)), k = j * n + i; u -= i; v -= j; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + n] * (1 - u) + A[k + n + 1] * u) * v; };
  R.bosse = true; R.coins = N; R.dessus = (x, z) => lit(N, nx + 1, nz + 1, (x - x0) / dx, (z - z0) / dz); R.pres = (x, z) => lit(C, nx, nz, (x - x0) / dx - .5, (z - z0) / dz - .5); return R;
}
/** Pour un accessoire d'emote : lis() relève ses hauteurs à la première image (le lancement lui-même ne coûte rien de plus), puis une seconde fois à 0,3 s si le
 *  personnage a bougé (vu de loin, un ami finit alors de glisser jusqu'à sa place). Rien d'autre n'est relevé pendant l'emote. */
export function suitSol(c, lis) {
  const { position: o, rotation } = c.root; let n = 0, x = 0, y = 0, z = 0, a = 0;
  return t => {
    if (n === 2 || n && t <= .3) return; const bouge = !n || hypot(o.x - x, o.z - z) > .004 || abs(o.y - y) > .001 || abs(rotation.y - a) > .004;
    n++; x = o.x; y = o.y; z = o.z; a = rotation.y; if (bouge) lis();
  };
}
