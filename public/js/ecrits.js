// Écritures dans la page pendant la partie.
// Mesuré : une image qui change quelque chose dans la page coûte 0,1 à 0,2 ms de plus au navigateur (styles, mise en page, peinture),
// presque autant pour une écriture que pour dix. Donc : rien quand ce qu'on voit ne change pas, et tout ce qui bouge en continu
// (jauges, flèche de dégâts, viseur, marqueur) est écrit sur les mêmes images, 480 fois par seconde au plus : plus que l'écran (350).
const PAS = 1000 / 480; // ms
/** ouverte : cette image fait avancer ce qui bouge en continu. Les apparitions et les dernières valeurs n'attendent jamais.
 *  moy : durée moyenne d'une image. Sous 400 images par seconde, toutes sont ouvertes : rien à gagner, et rien ne doit manquer à l'écran.
 *  marge : pour ce qui a sa propre cadence, plus lente (étiquettes de la Décharge) : il part sur l'image ouverte la plus proche de son heure. */
export const page = { ouverte: true, due: 0, vue: 0, moy: 5, marge: 0 };
/** Une fois par image de la partie, avant toute écriture. Le retard est rattrapé : 480 par seconde, pas 400. */
export function battement(now) {
  page.moy += (Math.min(10, now - page.vue) - page.moy) * 0.05; page.vue = now;
  const toutes = page.moy > 2.5; page.marge = toutes ? 0 : PAS / 2;
  page.ouverte = toutes || now >= page.due;
  if (page.ouverte) page.due = Math.max(page.due + PAS, now);
}
/** Style écrit par un seul endroit du code : la dernière valeur est gardée sur l'élément. */
export function style(el, nom, v) {
  const vus = el._ecrits ||= {};
  if (vus[nom] !== v) { vus[nom] = v; el.style.setProperty(nom, v); }
}
/** Texte écrit par un seul endroit du code. */
export function texte(el, t) {
  if (el._texte !== t) { el._texte = t; el.textContent = t; }
}
/** Longueur d'une jauge (en % de son cadre), calée sur le point d'écran où le navigateur pose déjà son bord : l'image est la même,
 *  mais deux valeurs voisines deviennent égales. Pour une jauge à bord droit : elle part de la gauche, ou du bas (haut). De gauche à droite,
 *  le premier et le dernier demi-point restent exacts (cadre arrondi). Le calcul est celui du navigateur : longueur en soixante-quatrièmes de point, arrondie vers le bas, puis bord arrondi au point,
 *  avec un point au moins dès que la longueur dépasse un seizième. */
export function auPoint(el, pct, haut) {
  if (pct <= 0 || pct >= 100) return pct;
  let c = el._cadre;
  if (!c || c.w !== innerWidth || c.h !== innerHeight || c.z !== devicePixelRatio || (!c.long && performance.now() >= c.relire)) {
    // une lecture de la page par taille de fenêtre, pas par image ; cachée : quatre essais par seconde, et la valeur exacte en attendant
    const cadre = el.parentElement, q = cadre.getBoundingClientRect(), s = getComputedStyle(cadre), z = devicePixelRatio, a64 = v => Math.round(v * z * 64) / 64;
    const bord = a64(parseFloat(haut ? s.borderTopWidth : s.borderLeftWidth)), long = Math.max(0, a64(haut ? q.height : q.width) - 2 * bord);
    c = el._cadre = { w: innerWidth, h: innerHeight, z, long, pied: haut ? a64(q.bottom) - bord : a64(q.left) + bord, relire: performance.now() + 250 };
    // décalé d'une fraction de point (translateX(-50%) à 125 %) : le navigateur compte alors depuis le bord du cadre lui-même
    for (let e = cadre; e; e = e.parentElement) { const t = /([-\d.e]+), ([-\d.e]+)\)$/.exec(getComputedStyle(e).transform); if (t && (t[1] * z % 1 || t[2] * z % 1)) c.pied = 0; }
  }
  if (!c.long) return pct;
  const d = Math.floor(pct / 100 * c.long * 64 + 1e-4) / 64, p = c.pied;
  if (haut) return Math.max(0, Math.min(100, (p - Math.floor(p - d + 0.5)) / c.long * 100));
  const bord = Math.max(Math.floor(p + d + 0.5), Math.floor(p + 0.5) + 1) - p;
  return d <= 1 / 16 || bord <= 0 || bord >= c.long ? pct : bord / c.long * 100;
}
