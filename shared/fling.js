// Gestes de l'inventaire : mesure du coup de souris et choix de l'endroit visé. Aucun accès à la page : testable seul.
const REACH = 0.105;     // secondes de "vol" imaginées après le lâcher : plus le geste est vif, plus l'objet va loin
const FLICK = 520;       // px/s : en dessous, on considère que l'objet est posé et non lancé
const TOSS = 1000;       // px/s : vitesse minimale pour jeter au sol depuis l'intérieur du panneau
const MARGIN = 36;       // px : au-delà du bord du panneau, l'objet est dehors

/** Vitesse de la souris (px/s) au moment du lâcher, par droite de régression sur les derniers 80 ms. */
class Tracker {
  constructor() { this.s = []; }
  push(t, x, y) { const s = this.s; if (s.length && t <= s[s.length - 1].t) { Object.assign(s[s.length - 1], { x, y }); return; } s.push({ t, x, y }); while (s.length > 2 && t - s[0].t > 80) s.shift(); }
  velocity(now) {
    const s = this.s, n = s.length; if (n < 2 || now - s[n - 1].t > 60) return { x: 0, y: 0 }; // main arrêtée avant de lâcher : pas un lancer
    let mt = 0, mx = 0, my = 0; for (const p of s) { mt += p.t; mx += p.x; my += p.y; } mt /= n; mx /= n; my /= n;
    let tt = 0, tx = 0, ty = 0; for (const p of s) { const d = p.t - mt; tt += d * d; tx += d * (p.x - mx); ty += d * (p.y - my); }
    return tt > 0.01 ? { x: tx / tt * 1000, y: ty / tt * 1000 } : { x: 0, y: 0 };
  }
}

const rectDist = (c, x, y) => Math.hypot(Math.max(c.x - x, 0, x - c.x - c.w), Math.max(c.y - y, 0, y - c.y - c.h));

/**
 * Où va l'objet si on lâche maintenant ?
 * p : { x, y, vx, vy } souris ; from : emplacement d'origine (-1 = objet acheté) ; cells : [{x,y,w,h}] ; panel : {l,t,r,b}
 * → { slot } | { drop: true, power: 0..1 } | { home: true }
 */
function aim(p, from, cells, panel, canDrop = true) {
  const { x, y, vx, vy } = p, speed = Math.hypot(vx, vy), px = x + vx * REACH, py = y + vy * REACH;
  const outside = (a, b, m) => a < panel.l - m || a > panel.r + m || b < panel.t - m || b > panel.b + m;
  const power = Math.max(0, Math.min(1, (speed - 600) / 2600)), side = speed > FLICK && Math.abs(vx) > 1.2 * Math.abs(vy); // coup vif sur le côté : on range, et déborder un peu du panneau ne jette rien
  const out = side ? x < panel.l - 150 || x > panel.r + 150 || outside(panel.l, y, MARGIN) : outside(x, y, MARGIN);
  // Dès que le pointeur atteint une autre case, elle prime sur la vitesse.
  // Un lancer peut encore partir de la case de départ ou de son bord.
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], prev = cells[i - 1];
    // Une fois une case franchie, un relâchement dans la gouttière ne relance pas le geste.
    if (prev && from !== i - 1 && from !== i && x > prev.x + prev.w && x < c.x &&
        y >= Math.max(prev.y, c.y) && y <= Math.min(prev.y + prev.h, c.y + c.h)) {
      return { slot: x - prev.x - prev.w < c.x - x ? i - 1 : i };
    }
    if (i !== from && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return { slot: i };
  }
  if (canDrop) {
    if (out && (speed < FLICK || (side ? out : outside(px, py, MARGIN)))) return { drop: true, power };
    if (speed > TOSS && Math.abs(vy) > 1.2 * Math.abs(vx) && outside(px, py, 0)) return { drop: true, power }; // coup sec vers le haut ou le bas
  }
  if (speed < FLICK) { // posé : la case sous la souris, sinon la plus proche
    let best = -1, bd = 48; cells.forEach((c, i) => { const d = rectDist(c, x, y); if (d < bd) { bd = d; best = i; } });
    return best < 0 || best === from ? { home: true } : { slot: best };
  }
  // lancé : la case la plus proche du trajet ET de son point d'arrivée, dans la direction du geste seulement
  // Pour un petit coup de souris, viser la voisine. Réserver les sauts
  // de plusieurs cases aux lancers franchement rapides depuis le départ.
  const first = cells[0], last = cells[cells.length - 1];
  if (!first) return { home: true };
  const reach = from < 0 || !side ? 1 : Math.min(1, Math.max(0, (Math.abs(vx) - 1500) / 1800));
  const ex = Math.max(first.x, Math.min(last.x + last.w, x + vx * REACH * reach));
  const ux = vx / speed, uy = vy / speed; let best = -1, bs = Infinity;
  cells.forEach((c, i) => {
    if (i === from) return;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, dx = cx - x, dy = cy - y, along = dx * ux + dy * uy;
    if (along <= 0 && rectDist(c, x, y) > 0) return; // derrière le geste
    const off = Math.abs(dx * uy - dy * ux), score = off + 0.8 * Math.hypot(rectDist(c, ex, cy), 0.25 * (ex - cx));
    if (off < Math.max(c.w, c.h) * 0.9 + Math.abs(along) * 0.35 && score < bs) { bs = score; best = i; }
  });
  return best < 0 ? { home: true } : { slot: best };
}

module.exports = { Tracker, aim, REACH, FLICK, TOSS };
