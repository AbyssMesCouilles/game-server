// Écritures dans la page pendant la partie.
// Mesuré : une image qui change quelque chose dans la page coûte 0,1 à 0,2 ms de plus au navigateur (styles, mise en page, peinture),
// presque autant pour une écriture que pour dix. Donc : rien quand ce qu'on voit ne change pas, et tout ce qui bouge en continu
// (jauges, flèche de dégâts, viseur, marqueur) est écrit sur les mêmes images, 480 fois par seconde au plus : plus que l'écran (350).
const PAS = 1000 / 480; // ms
/** ouverte : cette image fait avancer ce qui bouge en continu. Les apparitions et les dernières valeurs n'attendent jamais.
 *  moy : durée moyenne d'une image. Sous 400 images par seconde, toutes sont ouvertes : rien à gagner, et rien ne doit manquer à l'écran.
 *  marge : pour ce qui a sa propre cadence, plus lente (viseur, étiquettes) : il part sur l'image ouverte la plus proche de son heure. */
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
/** Classe mise ou retirée seulement si elle change : add, remove et toggle réécrivent l'attribut même quand rien ne bouge. */
export function classe(el, nom, oui) {
  if (el.classList.contains(nom) !== oui) el.classList.toggle(nom, oui);
}
/** Texte écrit par un seul endroit du code. */
export function texte(el, t) {
  if (el._texte !== t) { el._texte = t; el.textContent = t; }
}
/** Longueur d'une jauge (en % de son cadre), arrondie au point d'écran. Le navigateur arrondit déjà son bord au point : l'image est la même,
 *  mais deux valeurs voisines deviennent égales. Pour une jauge à bord droit, collée au côté d'où elle part. Zéro et plein restent exacts. */
export function auPoint(el, pct, haut) {
  let c = el._cadre;
  if (!c || c.w !== innerWidth || c.h !== innerHeight || c.z !== devicePixelRatio) {
    // une lecture de la page par taille de fenêtre, pas par image
    const cadre = el.parentElement, q = cadre.getBoundingClientRect(), s = getComputedStyle(cadre), z = devicePixelRatio;
    const long = (haut ? q.height - 2 * parseFloat(s.borderTopWidth) : q.width - 2 * parseFloat(s.borderLeftWidth)) * z;
    if (!(long > 0)) return pct; // cachée : on mesurera quand elle se verra
    c = el._cadre = { w: innerWidth, h: innerHeight, z, long };
  }
  return Math.min(100, Math.round(pct / 100 * c.long) / c.long * 100);
}
