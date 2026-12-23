// Le viseur et le serveur utilisent les mêmes volumes et les mêmes intersections.
function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (cc <= 0) return 0;
  if (disc < 0) return null; const t = -b - Math.sqrt(disc); return t >= 0 ? t : null;
}
function rayCylinder(o, d, x, z, r, y0, y1) {
  const ox = o[0] - x, oz = o[2] - z, a = d[0] * d[0] + d[2] * d[2];
  // Intersection du disque horizontal et de la tranche verticale. Cela couvre
  // aussi le départ dans le corps et les tirs qui passent par le haut ou le bas.
  const c = ox * ox + oz * oz - r * r;
  let enter = 0, exit = Infinity;
  if (a < 1e-9) {
    if (c > 0) return null;
  } else {
    const b = ox * d[0] + oz * d[2], disc = b * b - a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    enter = Math.max(0, (-b - root) / a);
    exit = (-b + root) / a;
    if (exit < enter) return null;
  }
  if (Math.abs(d[1]) < 1e-9) return o[1] >= y0 && o[1] <= y1 ? enter : null;
  const lo = (y0 - o[1]) / d[1], hi = (y1 - o[1]) / d[1];
  enter = Math.max(enter, Math.min(lo, hi));
  return enter <= Math.min(exit, Math.max(lo, hi)) ? enter : null;
}

function hitboxes(p) {
  const crouch = ["crouch", "crouchwalk", "healcrouch"].includes(p.anim), slide = p.anim === "slide";
  if (p.down) return { y0: p.y, y1: p.y + 0.42, head: [p.x, p.y + 0.3, p.z], r: 0.5 };
  if (p.anim === "prone" || p.anim === "pronemove") { const fx = Math.sin(p.ry || 0), fz = Math.cos(p.ry || 0); return { y0: p.y, y1: p.y + 0.4, head: [p.x + fx * 0.7, p.y + 0.32, p.z + fz * 0.7], cx: p.x, cz: p.z, r: 0.45 }; } // couché : très bas, tête devant
  const top = slide ? 0.8 : crouch ? 1.0 : 1.45, head = slide ? 0.9 : crouch ? 1.17 : 1.63;
  // peek : le haut du corps dépasse sur le côté (la tête plus que le torse)
  const L = Math.abs(p.lean || 0) > 1.01 ? p.lean / 10 : p.lean || 0, rx = -Math.cos(p.ry || 0), rz = Math.sin(p.ry || 0);
  return { y0: p.y + 0.05, y1: p.y + top, head: [p.x + rx * L * 0.45, p.y + head - Math.abs(L) * 0.08, p.z + rz * L * 0.45], cx: p.x + rx * L * 0.2, cz: p.z + rz * L * 0.2, r: 0.36 };
}

function rayBody(o, d, box) {
  const head = raySphere(o, d, box.head, box.hr || 0.22);
  const body = rayCylinder(o, d, box.cx ?? box.head[0], box.cz ?? box.head[2], box.r, box.y0, box.y1);
  return head == null ? body : body == null ? head : Math.min(head, body);
}

/** Volume touchable d'un zombie. k : échelle (mutation « Colosses »). */
function zombieBox(T, at, ry, low, k = 1) {
  const sc = T.h / 1.75 * k, x = at.x, z = at.z, y = at.y, fx = Math.sin(ry), fz = Math.cos(ry);
  if (T.fly) return { y0: y + 1.1, y1: y + 2.45, head: [x, y - 9, z], hr: 0.01, cx: x, cz: z, r: 0.8 }; // nuée de corbeaux : pas de tête
  if (T.id === "pig") return { y0: y + 0.12, y1: y + 0.85 * k, head: [x + fx * 0.78 * k, y + 0.58 * k, z + fz * 0.78 * k], hr: 0.27 * k, cx: x, cz: z, r: 0.48 * k };
  if (T.quad) return { y0: y + 0.12, y1: y + 0.72 * k, head: [x + fx * 0.55 * k, y + 0.64 * k, z + fz * 0.55 * k], hr: 0.17 * k, cx: x, cz: z, r: 0.36 * k };
  if (low) return { y0: y, y1: y + 0.45 * k, head: [x + fx * 0.75 * k, y + 0.35 * k, z + fz * 0.75 * k], hr: 0.22 * k, cx: x, cz: z, r: 0.42 * k };
  if (T.boss) return { y0: y + 0.1, y1: y + 2.95 * k, head: [x + fx * 0.3 * k, y + 3.22 * k, z + fz * 0.3 * k], hr: 0.46 * k, cx: x, cz: z, r: 0.95 * k };
  const lean = T.id === "sprinter" ? 0.3 : T.id === "bullie" || T.heavy ? 0.22 : T.id === "burrower" ? 0.32 : 0.14;
  return { y0: y + 0.05, y1: y + 1.42 * sc, head: [x + fx * lean * sc, y + 1.6 * sc, z + fz * lean * sc], hr: 0.21 * sc, cx: x, cz: z, r: Math.max(0.36, (T.r - 0.06) * k) };
}
module.exports = { hitboxes, rayBody, zombieBox, raySphere, rayCylinder };
