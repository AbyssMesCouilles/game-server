// Animations de l'interface (CSS et element.animate) avancées par la boucle du jeu.
// VSync coupée, le navigateur recompose tout l'écran sans aucune limite tant qu'UNE animation tourne, même minuscule et
// même quand le jeu est plafonné. Mesuré en 1440p : le travail de la carte graphique est multiplié par 4 en partie
// (marqueur de touche) et par 7 au salon. Ici chaque animation est mise en pause et on règle son avancement juste avant
// de dessiner : même mouvement, une seule composition par image du jeu.
// Pendant un chargement (boucle à l'arrêt), le navigateur les reprend : elles restent fluides même si le jeu calcule.
const MIN_STEP = 6; // ms : au-delà de ~165 pas par seconde, on n'y gagne rien à l'œil
const live = new Map(); // animation → { t, end, rate }
let last = -1e9, on = false, timer = 0, scanAt = 0;
const P = globalThis.Animation?.prototype, play = P?.play, pause = P?.pause, cancel = P?.cancel, animate = globalThis.Element?.prototype.animate;

function adopt(a) {
  if (!on || live.has(a) || a.playState !== "running" || !(a.playbackRate > 0) || !a.effect) return;
  if (a.timeline !== document.timeline) return;
  const s = { t: a.currentTime ?? 0, end: a.effect.getComputedTiming().endTime, rate: a.playbackRate };
  live.set(a, s); pause.call(a); a.currentTime = s.t;
}
/** « animation-play-state » lu dans la feuille de style : le navigateur ne prévient pas quand il change. */
function cssPaused(a) {
  if (!a.animationName) return false;
  const st = getComputedStyle(a.effect.target, a.effect.pseudoElement || null), s = st.animationPlayState;
  if (s === "running") return false;
  if (!s.includes(",")) return s === "paused";
  const l = s.split(","), i = st.animationName.split(",").findIndex(n => n.trim() === a.animationName);
  return l[Math.max(0, i) % l.length].trim() === "paused";
}
/** Reprend les animations lancées sans évènement, et arrête celles que la feuille de style met en pause. */
function scan() {
  for (const a of document.getAnimations()) adopt(a);
  for (const [a, s] of live) s.hold = cssPaused(a);
}
function release() {
  on = false; clearInterval(timer); timer = 0;
  for (const a of live.keys()) if (a.playState === "paused") play.call(a);
  live.clear();
}
const dead = [];
export const animPace = {
  get size() { return live.size; },
  /** À chaque image du jeu, avant de dessiner. */
  tick(now, menu) {
    if (!animate) return;
    if (menu && on && now - scanAt > 500) { scanAt = now; scan(); }
    if (!on) { on = true; last = now; timer = setInterval(() => { if (performance.now() - last > 250) release(); }, 120); for (const a of document.getAnimations()) adopt(a); return; }
    const dt = now - last; if (dt < MIN_STEP) return;
    last = now;
    if (!live.size) return;
    // toutes les lectures d'abord : lire l'état après une écriture obligerait le navigateur à recalculer les styles à chaque fois
    for (const a of live.keys()) if (a.playState !== "paused") dead.push(a);
    for (const a of dead) live.delete(a);
    dead.length = 0;
    for (const [a, s] of live) {
      if (s.hold) continue;
      s.t += Math.min(dt, 100) * s.rate;
      if (s.t >= s.end) { live.delete(a); a.finish(); } else a.currentTime = s.t;
    }
  },
};
if (animate) {
  const started = e => { for (const a of e.target.getAnimations({ subtree: !!e.pseudoElement })) adopt(a); };
  document.addEventListener("animationstart", started, true);
  document.addEventListener("transitionrun", started, true);
  Element.prototype.animate = function (...x) { const a = animate.apply(this, x); adopt(a); return a; };
  P.play = function () {
    const s = live.get(this); if (s && this.playState === "paused") { s.t = this.currentTime ?? 0; return; }
    live.delete(this); play.call(this); adopt(this);
  };
  P.pause = function () { live.delete(this); pause.call(this); };
  P.cancel = function () { live.delete(this); cancel.call(this); };
}
