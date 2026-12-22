// Le viseur et le serveur utilisent les mêmes volumes et les mêmes intersections.
function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (disc < 0) return null; const t = -b - Math.sqrt(disc); return t >= 0 ? t : null;
}
function rayCylinder(o, d, x, z, r, y0, y1) {
  const ox = o[0] - x, oz = o[2] - z, a = d[0] * d[0] + d[2] * d[2];
  if (a < 1e-9) return null;
  const b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - r * r, disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a; if (t < 0) return null;
  const y = o[1] + d[1] * t; return y >= y0 && y <= y1 ? t : null;
}
/** Corps et tête selon la posture (accroupi, glissade, à terre = beaucoup plus bas et donc plus dur à viser). */

function zombieBox(T, at, ry, low) {
  const sc = T.h / 1.75, x = at.x, z = at.z, y = at.y, fx = Math.sin(ry), fz = Math.cos(ry);
  if (T.id === "pig") return { y0: y + 0.12, y1: y + 0.85, head: [x + fx * 0.78, y + 0.58, z + fz * 0.78], hr: 0.27, cx: x, cz: z, r: 0.48 };
  if (low) return { y0: y, y1: y + 0.45, head: [x + fx * 0.75, y + 0.35, z + fz * 0.75], hr: 0.22, cx: x, cz: z, r: 0.42 };
  if (T.boss) return { y0: y + 0.1, y1: y + 2.95, head: [x + fx * 0.3, y + 3.22, z + fz * 0.3], hr: 0.46, cx: x, cz: z, r: 0.95 };
  const lean = T.id === "sprinter" ? 0.3 : T.id === "bullie" ? 0.22 : 0.14;
  return { y0: y + 0.05, y1: y + 1.42 * sc, head: [x + fx * lean * sc, y + 1.6 * sc, z + fz * lean * sc], hr: 0.21 * sc, cx: x, cz: z, r: Math.max(0.36, T.r - 0.06) };
}
module.exports = { zombieBox, raySphere, rayCylinder };
