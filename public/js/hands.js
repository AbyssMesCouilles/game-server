// Mains sculptées : une seule peau par main (paume, dos, pouce et doigts d'un seul tenant), pesée en douceur sur les phalanges.
//
// Mode d'emploi, pour n'importe quel corps posé sur le squelette du jeu (rig.js donne la pose de base) :
//   resetFit(bones);                               os à leur place d'origine (à faire avant tout nouveau corps)
//   fitHands(bones, { build: "normal", size: 1 }); phalanges et poignet aux bonnes proportions (sans lui : la main large du soldat)
//   const X = fingerNodes(bones), rest = restPose(X);        os + bouts de doigts sans os ; pose de base (mètres, repère de coupe)
//   const g = handShape(X, "Left", { color, size, build, glove, nails, soft: true });
//   → BufferGeometry indexée, repère de l'os du poignet (centimètres), doigts droits : position, normal, color, skinIndex,
//     skinWeight ; g.userData.bones : nom complet de chaque os (ordre des skinIndex) ; g.userData.inverses : Matrix4 « repère
//     du poignet → os » ; g.userData.wrist : ellipse du bord { y, z, x, rx, rz }, à recouvrir par la manche ou l'avant-bras.
//     g.userData.fore : points de la naissance des doigts que guard.js compte dans l'avant-bras (voir measure) ; fore: false : aucun.
//   Pour la poser sur un corps : g.applyMatrix4(rest.get("LeftHand")), puis boneInverse(os) = inverse de rest.get(os).
//   soft: true ajoute les demi-plis (« LeftHandIndex2~ ») qui gardent les poings bien pleins. Ils demandent SoftSkeleton :
//     const P = plan(g.userData.bones, X, rest);             P.index.get(nom) → numéro à écrire dans skinIndex
//     new SoftSkeleton(P.plain.map(n => X[n]), P.plain.map(n => rest.get(n).clone().invert()), P.joints)
//   Sans soft, tout marche avec un T.Skeleton ordinaire.
//   poseHand(X, "Left", "fist", 1) pose les doigts (formes de HAND_POSES, angles absolus : ils ne s'emmêlent jamais).
//   build : "fine", "normal", "strong", "glove" (gant), "paw" (patte). size : 0.9 à 1.1 en général.
//
// Repère de travail : u vers le pouce, v vers le bout des doigts, w vers le dos de la main.
import * as T from "three";
import { fingerNodes } from "./rig.js";

const NAMES = ["Index", "Middle", "Ring", "Pinky"], N = 12, TAU = Math.PI * 2;
// Main « normale », en centimètres depuis le pli du poignet : base de chaque doigt, longueur des phalanges.
const PLAN = {
  Index: [2.32, 9.05, .12, 4.15, 2.5, 2.3], Middle: [.2, 9.4, .34, 4.55, 2.85, 2.4], Ring: [-1.83, 8.85, .2, 4.2, 2.65, 2.35], Pinky: [-3.62, 7.85, -.22, 3.3, 1.95, 2.05],
  Thumb: [1.9, 2.1, -1.05], // puis trois segments : direction et longueur
};
const THUMB = [[.62, .66, -.42, 4.25], [.44, .82, -.36, 3.35], [.34, .89, -.30, 2.75]];
/** len, wid : longueur et largeur ; r : rayon des doigts ; knob : relief des jointures ; pad : rondeur des pulpes ; tip : finesse du bout ; thick : épaisseur de la paume. */
const BUILDS = {
  fine: { len: .93, wid: .83, r: .705, knob: .35, pad: .9, tip: .84, thick: .8, nail: 1.18 },
  normal: { len: 1, wid: .96, r: .86, knob: .8, pad: 1, tip: .95, thick: .97, nail: 1 },
  strong: { len: 1.03, wid: 1.1, r: 1.04, knob: 1.35, pad: 1.05, tip: 1, thick: 1.16, nail: .95 },
  glove: { len: 1.01, wid: 1.04, r: 1.02, knob: .55, pad: .95, tip: 1.08, thick: 1.08, nail: 0 },
  paw: { len: .9, wid: 1.12, r: 1.36, knob: 0, pad: 1.12, tip: 1.16, thick: 1.3, nail: 0, short: .56 },
};
const side2 = s => s === "Left" ? -1 : 1; // z de l'os = ±u
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k, arc = (x, e) => Math.sign(x) * Math.abs(x) ** e, bell = (x, s) => Math.exp(-x * x / (2 * s * s));

/** Place les os d'une main (ou des deux) aux proportions de la carrure. wrist : longueur de l'avant-bras jusqu'au pli du poignet (cm). */
export function fitHands(bones, { build = "normal", size = 1, wrist = 26.2, sides = ["Left", "Right"] } = {}) {
  const B = BUILDS[build] || BUILDS.normal, l = B.len * size, w = B.wid * size, short = B.short || 1, v = new T.Vector3();
  const X = fingerNodes(bones);
  for (const s of sides) {
    const Z = side2(s), hand = X[s + "Hand"]; if (!hand) continue;
    if (wrist) hand.position.set(0, wrist, 0);
    for (const f of NAMES) {
      const P = PLAN[f]; X[s + "Hand" + f + 1]?.position.set(P[2] * size * B.thick, P[1] * l, P[0] * w * Z);
      for (let j = 2; j <= 4; j++) X[s + "Hand" + f + j]?.position.set(0, P[1 + j] * l * short, 0);
    }
    X[s + "HandThumb1"]?.position.set(PLAN.Thumb[2] * size * B.thick, PLAN.Thumb[1] * l, PLAN.Thumb[0] * w * Z);
    THUMB.forEach((d, i) => { v.set(d[2], d[1], d[0] * Z).normalize().multiplyScalar(d[3] * l * (short < 1 && i ? .62 : 1)); X[s + "HandThumb" + (i + 2)]?.position.copy(v); });
  }
}

/** Lit la main telle qu'elle est posée sur les os : [u, v, w] de chaque base et longueurs. */
function measure(bones, s) {
  const X = fingerNodes(bones), Z = side2(s), J = {}, at = b => [b.position.z * Z, b.position.y, b.position.x], node = (f, j) => X[s + "Hand" + f + j];
  for (const f of NAMES) J[f] = { p: at(node(f, 1)), L: [2, 3, 4].map(j => node(f, j)?.position.length() || 2) };
  J.Thumb = { p: at(node("Thumb", 1)), d: [2, 3, 4].map(j => at(node("Thumb", j))) }; return J;
}

// ---------- Forme ----------
// Profils le long d'un doigt : [repère, demi-largeur, dos, dessous] ; le repère compte les articulations (1 : base, 2, 3, 4 : bout).
const FINGER = [[1.72, .985, .92, .99], [1.9, 1.02, .99, .93], [2, 1.045, 1.035, .885], [2.13, 1.01, .98, .93], [2.5, .95, .885, .975], [2.84, .945, .885, .88], [3, .955, .9, .83], [3.18, .95, .86, .92], [3.52, .94, .77, 1.0], [3.8, .80, .60, .86], [3.96, .47, .33, .5]];
const lerpRow = (rows, x) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < x) i++; const a = rows[i], b = rows[i + 1], k = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return a.map((v, j) => mix(v, b[j], k)); };
const shapes = new Map();

function sculptHand(J, B, scale, glove) {
  const pos = [], faces = [], inf = [], shade = [], free = [];
  const put = (u, v, w, W, sh = 1, f = 0) => { pos.push(u, v, w); inf.push(W); shade.push(sh); free.push(f); return pos.length / 3 - 1; };
  const quad = (a, b, c, d) => faces.push(a, b, c, a, c, d);
  const R = B.r * scale, rad = { Index: R, Middle: R * 1.03, Ring: R * .97, Pinky: R * .84 };
  const T3 = B.thick * scale, v0 = J.Middle.p[1] - 9.4 * B.len * scale; // pli du poignet
  const web = f => J[f].p[1] + J[f].L[0] * (B.short ? .62 : .43);
  // influences : [os, poids]…
  const bend = (k, A, C) => k <= 0 ? [[A, 1]] : k >= 1 ? [[C, 1]] : [[A, 1 - k], [C, k]];
  const along = (f, v, under) => { // passage d'une phalange à l'autre, un peu plus loin sous le doigt que dessus
    const { p, L } = J[f], r = rad[f], a = p[1], b = a + L[0], c = b + L[1], n = "Hand" + f;
    if (v < (a + b) / 2 + r * .3) { const m = a + under * L[0] * .3; return bend(ss(m - r * .85, m + r * .95, v), "Hand", n + 1); }
    if (v < (b + c) / 2) return bend(ss(b - r * .62, b + r * .62, v), n + 1, n + 2);
    return bend(ss(c - r * .5, c + r * .5, v), n + 2, n + 3);
  };
  const blend = (...lists) => { const m = new Map(); for (const [k, l] of lists) for (const [b, w] of l) m.set(b, (m.get(b) || 0) + w * k); return [...m]; };

  // --- anneau commun à la naissance des quatre doigts : 36 colonnes, dessus puis dessous
  const col = []; // [type, doigt, angle]
  col.push(["W", 0]); for (let i = 0; i < 4; i++) { col.push(["T", i]); for (const a of [-30, 0, 30]) col.push(["t", i, a]); } col.push(["T", 4], ["W", 4], ["B", 4]);
  for (let i = 3; i >= 0; i--) { for (const a of [150, 180, 210]) col.push(["t", i, a]); col.push(["B", i]); }
  const M = col.length, ringAt = (f, x, deg, out = 1) => { // point d'un doigt : repère x, angle depuis le dos vers l'auriculaire
    const { p, L } = J[f], r = rad[f], [, h, d, q] = lerpRow(FINGER, x), a = deg * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a), k = Math.floor(Math.min(3.999, x)), fr = Math.min(1, x - k);
    const v = p[1] + (k > 1 ? L[0] : 0) + (k > 2 ? L[1] : 0) + fr * L[k - 1], tip = ss(3.15, 4, x), knob = 1 + .1 * B.knob * (bell(x - 2, .11) + .5 * bell(x - 3, .1)) * Math.max(0, cs);
    const wide = h * mix(1, B.tip, ss(2.6, 3.6, x)), up = d * knob, dn = q * mix(1, B.pad, bell(x - 3.5, .35));
    return [p[0] - arc(sn, .94) * wide * r * out, v, p[2] + (cs > 0 ? up : dn) * arc(cs, .92) * r * out - tip * r * .13];
  };
  const root = col.map(([t, i, a]) => {
    const f = NAMES[Math.min(3, i)], g = NAMES[Math.max(0, i - 1)];
    if (t === "t") { const p = ringAt(f, 1.72, a); p[1] = web(f) + (a > 90 ? .12 : -.25) * R; return p; }
    const deg = t === "T" ? 60 : t === "W" ? 90 : 120, P = ringAt(f, 1.72, -deg), Q = ringAt(g, 1.72, deg), one = i === 0 ? P : i === 4 ? Q : null;
    const p = one || [(P[0] + Q[0]) / 2, 0, (P[2] + Q[2]) / 2];
    p[1] = (i === 0 ? web("Index") : i === 4 ? web("Pinky") : (web(f) + web(g)) / 2) + (t === "T" ? -.62 : t === "W" ? (one ? -.1 : .1) : .14) * R; if (!one && t === "T") p[2] -= .16 * R; return p;
  });
  // --- paume : douze anneaux, du bord de la manche aux doigts
  const S = [-.42, -.235, -.075, .055, .165, .28, .4, .52, .635, .74, .83, .915], uI = J.Index.p[0], uP = J.Pinky.p[0], W = B.wid * scale;
  const thumbU = J.Thumb.p[0], thumbV = J.Thumb.p[1];
  const outline = s => { // bords : côté pouce, côté auriculaire (épaisseurs : dos, creux)
    const k = lerpRow([[-.42, 2.3, -2.3, 1.9, 1.85], [-.235, 2.36, -2.36, 1.8, 1.75], [-.075, 2.5, -2.52, 1.66, 1.62], [.055, 2.72, -2.85, 1.6, 1.72], [.165, 2.95, -3.35, 1.62, 1.95], [.28, 3.02, -3.8, 1.64, 1.98], [.4, 2.98, -4.1, 1.62, 1.8], [.52, 2.98, -4.3, 1.58, 1.58], [.635, 3.08, -4.42, 1.52, 1.42], [.74, 3.2, -4.48, 1.44, 1.36], [.83, 3.28, -4.48, 1.32, 1.34], [1, 3.3, -4.42, 1.1, 1.2]], s);
    return [mix(k[1] * W, uI + rad.Index * 1.06, ss(.6, 1, s)), mix(k[2] * W, uP - rad.Pinky * 1.06, ss(.6, 1, s)), k[3] * T3, k[4] * T3];
  };
  const webU = [...NAMES].map(f => [J[f].p[0], web(f)]).reverse();
  const webV = u => { let i = 0; while (i < 2 && webU[i + 1][0] < u) i++; const a = webU[i], b = webU[i + 1]; return mix(a[1], b[1], Math.max(-.35, Math.min(1.2, (u - a[0]) / (b[0] - a[0])))); };
  const hollow = (u, v, low) => { // reliefs : jointures sur le dos, éminences et coussinets dessous
    let h = 0;
    if (!low) {
      for (const f of NAMES) h += B.knob * .24 * scale * bell((u - J[f].p[0]) / rad[f], .62) * bell(v - J[f].p[1] - .1 * scale, .62 * scale);
      for (let i = 0; i < 3; i++) h -= B.knob * .1 * scale * bell((u - (J[NAMES[i]].p[0] + J[NAMES[i + 1]].p[0]) / 2) / R, .5) * ss(v0 + 5.5 * scale, J.Middle.p[1], v);
    } else {
      h += .74 * T3 * bell(u - thumbU * .82, 1.12 * W) * bell(v - thumbV - 1.6 * scale, 1.95 * scale); // éminence du pouce
      h += .42 * T3 * bell(u + 2.75 * W, .95 * W) * bell(v - v0 - 3.1 * scale, 2.1 * scale);             // talon de la main
      h -= .36 * T3 * bell(u + .35 * W, 1.05 * W) * bell(v - v0 - 5.4 * scale, 1.7 * scale);             // creux
      for (const f of NAMES) h += .2 * T3 * bell((u - J[f].p[0]) / rad[f], .8) * bell(v - J[f].p[1] - .55 * scale, .8 * scale);
    }
    return h;
  };
  const rings = S.map((s, r) => col.map((c, j) => {
    const a = j / M * TAU, cs = Math.cos(a), sn = Math.sin(a), [hi, lo, dz, pz] = outline(s), uc = (hi + lo) / 2, au = (hi - lo) / 2;
    let u = uc + au * Math.sign(cs) * Math.abs(cs) ** mix(.96, .72, ss(0, .5, s)), low = sn < 0;
    const g = ss(.7, 1.02, s), P = root[j]; u = mix(u, P[0], g);
    const top = webV(u), v = s <= 0 ? v0 + s * 9.4 * B.len * scale : v0 + s * (top - v0) + (P[1] - webV(P[0])) * g;
    const body = Math.abs(sn) ** mix(.96, .62, ss(0, .45, s)), arch = .3 * scale * (1 - ((u - .1) / (4.4 * W)) ** 2) * ss(.1, .8, s);
    let w = Math.sign(sn) * body * (low ? pz : dz) + arch * (low ? .75 : 1) + (Math.sign(sn) * hollow(u, v, low)) * body ** .5;
    w = mix(w, P[2], g);
    // poids : avant-bras → main, puis base des doigts
    const k = ss(v0 - 1.9 * scale, v0 + 1.1 * scale, v); let I = k < 1 ? bend(k, "ForeArm", "Hand") : [["Hand", 1]];
    if (s > .6) { let near = NAMES[0]; for (const f of NAMES) if (Math.abs(J[f].p[0] - u) < Math.abs(J[near].p[0] - u)) near = f; I = along(near, v, low ? 1 : 0); if (c[0] !== "t") I = blend([.62, I], [.38, [["Hand", 1]]]); }
    // coussinet du pouce : suit son métacarpe
    const tk = .72 * bell(u - thumbU * 1.12, 1.25 * W) * bell(v - thumbV - 2.1 * scale, 1.75 * scale) * (low ? 1 : .55); if (tk > .04) I = blend([1 - tk, I], [tk, [["HandThumb1", 1]]]);
    return put(u, v, w, I, 1, r > 1 ? 1 : 0);
  }));
  const last = col.map(([t, i, a], j) => {
    const P = root[j], f = NAMES[Math.min(3, i)], g = NAMES[Math.max(0, i - 1)], low = t === "B" || a > 90, z = low ? 1 : 0;
    const I = t === "t" ? along(f, P[1], z) : i === 0 || i === 4 ? along(i ? g : f, P[1], .5) : blend([.34, along(f, P[1], .5)], [.34, along(g, P[1], .5)], [.32, [["Hand", 1]]]);
    return put(...P, I, t === "t" ? 1 : .93, .6);
  });
  rings.push(last);
  const mid = [null, 1, 2, 3].map(i => i && put(...(() => { const f = NAMES[i], g = NAMES[i - 1], P = ringAt(f, 1.72, -90), Q = ringAt(g, 1.72, 90); return [(P[0] + Q[0]) / 2, (web(f) + web(g)) / 2 + .12 * R, (P[2] + Q[2]) / 2]; })(), blend([.35, along(NAMES[i], web(NAMES[i]), .5)], [.35, along(NAMES[i - 1], web(NAMES[i - 1]), .5)], [.3, [["Hand", 1]]]), .84, .8));
  // trou du pouce : trois mailles sur trois, côté pouce
  const H0 = 3, H1 = 6, c0 = M - 2, inHole = (r, j) => r >= H0 && r < H1 && (j >= c0 || j < 1);
  for (let r = 0; r < rings.length - 1; r++) for (let j = 0; j < M; j++) if (!inHole(r, j)) { const k = (j + 1) % M; quad(rings[r][j], rings[r + 1][j], rings[r + 1][k], rings[r][k]); }
  const idx = (t, i) => last[col.findIndex(c => c[0] === t && c[1] === i)], small = (i, a) => last[col.findIndex(c => c[0] === "t" && c[1] === i && c[2] === a)];
  const tube = (first, list, tipAt) => { // anneaux de douze points, puis bout arrondi
    let prev = first;
    for (const ring of list) { for (let k = 0; k < N; k++) quad(prev[k], ring[k], ring[(k + 1) % N], prev[(k + 1) % N]); prev = ring; }
    for (let k = 0; k < N; k++) faces.push(prev[k], tipAt, prev[(k + 1) % N]);
  };
  // --- doigts
  const nails = [];
  NAMES.forEach((f, i) => {
    const L = i === 0 ? idx("W", 0) : mid[i], Rr = i === 3 ? idx("W", 4) : mid[i + 1];
    const first = [small(i, 0), small(i, 30), idx("T", i + 1), Rr, idx("B", i + 1), small(i, 150), small(i, 180), small(i, 210), idx("B", i), L, idx("T", i), small(i, -30)];
    const xs = FINGER.map(r => r[0]), list = xs.map((x, q) => Array.from({ length: N }, (_, k) => {
      const deg = k * 30, P = ringAt(f, x, deg), under = (1 - Math.cos(deg * Math.PI / 180)) / 2, crease = 1 - .1 * under * (bell(x - 2.02, .05) + bell(x - 3.02, .05));
      return put(...P, along(f, P[1], under), crease, q === 0 ? .35 : 0);
    }));
    const { p, L: l } = J[f], end = p[1] + l[0] + l[1] + l[2]; tube(first, list, put(p[0], end, p[2] - rad[f] * .2, [["Hand" + f + 3, 1]], 1));
    if (B.nail && !glove) nails.push({ f, at: (x, deg) => ringAt(f, x, deg, 1.035), o: "Hand" + f + 3 });
  });
  // --- pouce : ses trois segments, dans leur propre repère
  const th = J.Thumb, P0 = new T.Vector3(...th.p), D = th.d.map(d => new T.Vector3(...d)), P1 = P0.clone().add(D[0]), P2 = P1.clone().add(D[1]);
  const len = D.map(d => d.length()), dir = D.map(d => d.clone().normalize()), back = new T.Vector3(.72, -.2, .66), rt = R * 1.16, tmp = new T.Vector3();
  const THUMBS = [[1.66, 1.2, 1.16, 1.2], [1.84, 1.1, 1.08, 1.08], [2, 1.09, 1.1, 1.0], [2.2, 1.0, .98, .98], [2.55, .95, .9, 1.0], [2.86, .99, .95, .92], [3, 1.03, .97, .87], [3.16, 1.04, .92, .95], [3.5, 1.05, .8, 1.04], [3.8, .88, .6, .88], [3.96, .52, .33, .5]];
  const thumbAt = (x, deg, out = 1) => {
    const [, h, d, q] = lerpRow(THUMBS, x), k = Math.min(3, Math.floor(x)), fr = x - k, base = k === 1 ? P0 : k === 2 ? P1 : P2, a = deg * Math.PI / 180, sn = Math.sin(a), cs = Math.cos(a);
    const ax = dir[k - 1].clone().lerp(dir[Math.min(2, Math.max(0, k - 1 + (fr > .5 ? 1 : -1)))], Math.abs(fr - .5) * (k === 1 && fr < .5 || k === 3 && fr > .5 ? 0 : 1) * .98).normalize();
    const up = back.clone().addScaledVector(ax, -back.dot(ax)).normalize(), lat = tmp.crossVectors(up, ax), tip = ss(3.15, 4, x), knob = 1 + .09 * B.knob * bell(x - 3, .12) * Math.max(0, cs);
    const P = base.clone().addScaledVector(dir[k - 1], fr * len[k - 1]).addScaledVector(lat, sn * h * mix(1, B.tip, ss(3, 3.6, x)) * rt * out);
    return P.addScaledVector(up, (cs > 0 ? d * knob : q * mix(1, B.pad, bell(x - 3.5, .35))) * cs * rt * out - tip * rt * .1);
  };
  const thumbW = (x) => x < 2.5 ? bend(ss(1.78, 2.2, x), "HandThumb1", "HandThumb2") : bend(ss(2.83, 3.16, x), "HandThumb2", "HandThumb3");
  const list = THUMBS.map(([x], q) => Array.from({ length: N }, (_, k) => { const p = thumbAt(x, k * 30), under = (1 - Math.cos(k * Math.PI / 6)) / 2; return put(p.x, p.y, p.z, thumbW(x), 1 - .1 * under * bell(x - 3.02, .05), [1, .7, .25][q] || 0); }));
  const edge = []; for (let j = c0; j < c0 + 3; j++) edge.push(rings[H0][j % M]); for (let r = H0; r < H1; r++) edge.push(rings[r][(c0 + 3) % M]); for (let j = c0 + 3; j > c0; j--) edge.push(rings[H1][j % M]); for (let r = H1; r > H0; r--) edge.push(rings[r][c0]);
  let best = null; // meilleur alignement bord du trou → premier anneau
  for (const flip of [1, -1]) for (let o = 0; o < N; o++) { let d = 0; for (let k = 0; k < N; k++) { const a = edge[k] * 3, b = list[0][((o + flip * k) % N + N) % N] * 3; d += Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]); } if (!best || d < best.d) best = { d, o, flip }; }
  const first = []; for (let k = 0; k < N; k++) first[((best.o + best.flip * k) % N + N) % N] = edge[k];
  tube(first, list, (() => { const p = P2.clone().addScaledVector(dir[2], len[2]).addScaledVector(back, -.12 * rt); return put(p.x, p.y, p.z, [["HandThumb3", 1]]); })());
  if (B.nail && !glove) nails.push({ f: "Thumb", at: (x, deg) => { const p = thumbAt(x, deg, 1.035); return [p.x, p.y, p.z]; }, o: "HandThumb3" });

  // --- lissage : naissance des doigts, base du pouce, paume (les phalanges gardent leur dessin)
  const n = pos.length / 3, nb = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < faces.length; i += 3) for (let k = 0; k < 3; k++) { const a = faces[i + k], b = faces[i + (k + 1) % 3]; nb[a].add(b); nb[b].add(a); }
  const root0 = new Set([...edge, ...list[0], ...list[1]]); for (const i of [...root0]) for (const j of nb[i]) if (free[j]) root0.add(j); // autour du pouce : fondu plus large
  for (let pass = 0; pass < 26; pass++) {
    const wide = pass < 16, k = wide ? .5 : pass % 2 ? -.33 : .36, old = pos.slice();
    for (let i = 0; i < n; i++) { const f = free[i]; if (!f || !nb[i].size || wide && !root0.has(i)) continue; let x = 0, y = 0, z = 0; for (const j of nb[i]) { x += old[j * 3]; y += old[j * 3 + 1]; z += old[j * 3 + 2]; } const c = nb[i].size, m = k * f; pos[i * 3] += (x / c - old[i * 3]) * m; pos[i * 3 + 1] += (y / c - old[i * 3 + 1]) * m; pos[i * 3 + 2] += (z / c - old[i * 3 + 2]) * m; }
  }
  // --- ongles : petites plaques bombées, posées juste au-dessus du doigt
  const plate = [];
  for (const { at, o, f } of nails) {
    const X = [3.42, 3.56, 3.74, 3.9 + (B.nail > 1.1 ? .06 : 0)], A = [-46, -24, 0, 24, 46], g = X.map((x, r) => A.map(a => { const shrink = r === 0 ? .86 : r === 3 ? .74 : 1, p = at(x, a * shrink * (f === "Thumb" ? 1.05 : 1)); return put(p[0], p[1], p[2] + 0, [[o, 1]], 1, 0); }));
    for (const r of g) plate.push(...r);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) quad(g[r][k], g[r + 1][k], g[r + 1][k + 1], g[r][k + 1]);
  }
  const rim = S[0], [hi, lo, dz, pz] = outline(rim);
  return { pos, faces, inf, shade, plate: new Set(plate), rim: { v: v0 + rim * 9.4 * B.len * scale, u: (hi + lo) / 2, a: (hi - lo) / 2, d: dz, p: pz }, v0, J, tips: [...NAMES, "Thumb"], R };
}

/** Main complète. opts : color, size, build ("fine" | "normal" | "strong" | "glove" | "paw"), glove (true ou couleur), nails (couleur du vernis, false : sans), soft. */
export function handShape(bones, side, opts = {}) {
  const { size = 1, build = "normal", glove = false, soft = false } = opts, name = glove && build === "normal" ? "glove" : build, B = BUILDS[name] || BUILDS.normal;
  const J = measure(bones, side), key = [name, size, !!glove, ...Object.values(J).flatMap(j => [...j.p, ...(j.L || j.d.flat())]).map(x => x.toFixed(2))].join("|");
  let S = shapes.get(key); if (!S) shapes.set(key, S = sculptHand(J, B, size, !!glove));
  const Z = side2(side), n = S.pos.length / 3, P = new Float32Array(n * 3), C = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const skin = new T.Color(typeof glove === "string" ? glove : opts.color || "#e8c2a4"), nail = new T.Color(opts.nails || skin), names = [], fore = [], id = b => { const k = side + b; let i = names.indexOf(k); if (i < 0) { i = names.length; names.push(k); } return i; };
  if (!opts.nails) nail.lerp(new T.Color("#fff1ee"), .42); const noNail = opts.nails === false, warm = new T.Color(skin.r, skin.g * .8, skin.b * .78);
  const c = new T.Color(), real = b => bones[side + b] ? b : /3$/.test(b) ? b.slice(0, -1) + 2 : b; // phalange sans os : celle d'avant
  for (let i = 0; i < n; i++) {
    const u = S.pos[i * 3], v = S.pos[i * 3 + 1], w = S.pos[i * 3 + 2]; P[i * 3] = w; P[i * 3 + 1] = v; P[i * 3 + 2] = u * Z;
    if (S.plate.has(i) && !noNail) c.copy(nail); else { c.copy(skin); if (!glove && name !== "paw") { const t = S.inf[i][S.inf[i].length - 1][0]; c.lerp(warm, /3$/.test(t) && !S.plate.has(i) ? .34 : .06); } c.multiplyScalar(S.shade[i]); }
    c.toArray(C, i * 3);
    let L = S.inf[i].map(([b, k]) => [real(b), k]);
    if (soft && L.length === 2) { // demi-pli entre deux os qui se suivent
      if (L[1][0] === "Hand" && L[0][0] !== "ForeArm") { // paume d'abord : le demi-pli est celui du doigt, jamais celui du poignet
        const h = L[1][1] / (L[0][1] + L[1][1]); if (opts.fore !== false && h > .25 && h < .75) fore.push(i); L.reverse();
      }
      const [[a, ka], [b, kb]] = L, up = kb / (ka + kb); if (a !== b) L = up < .5 ? [[a, 1 - 2 * up], [b + "~", 2 * up]] : [[b + "~", 2 - 2 * up], [b, 2 * up - 1]];
      if (a === "ForeArm") L = L.map(([x, k]) => [x === "ForeArm" ? "ForeArm^1" : x, k]);
    } else if (soft && L.length === 1 && L[0][0] === "ForeArm") L = [["ForeArm^1", 1]];
    const m = new Map(); for (const [b, k] of L) m.set(b, (m.get(b) || 0) + k); L = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4); let sum = 0; for (const x of L) sum += x[1];
    L.forEach(([b, k], j) => { SI[i * 4 + j] = id(b); SW[i * 4 + j] = k / sum; });
  }
  const g = new T.BufferGeometry(), tri = new Uint16Array(S.faces.length); // faces tournées vers l'extérieur des deux côtés
  for (let i = 0; i < tri.length; i += 3) { tri[i] = S.faces[i]; tri[i + 1] = S.faces[i + (Z < 0 ? 1 : 2)]; tri[i + 2] = S.faces[i + (Z < 0 ? 2 : 1)]; }
  g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); g.setAttribute("skinIndex", new T.BufferAttribute(SI, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(SW, 4));
  g.setIndex(new T.BufferAttribute(tri, 1)); g.computeVertexNormals();
  const at = b => { // place de l'os dans le repère du poignet (doigts droits : simples translations)
    const o = new T.Vector3(); let x = bones[b]; if (b === side + "ForeArm") return o.copy(bones[side + "Hand"].position).negate(); while (x && x !== bones[side + "Hand"]) { o.add(x.position); x = x.parent; } return o;
  };
  g.userData = { bones: names, inverses: names.map(b => { const p = at(b.replace(/[~^].*$/, "")); return new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z); }), wrist: { y: S.rim.v, z: S.rim.u * Z, x: (S.rim.d - S.rim.p) / 2, rx: (S.rim.d + S.rim.p) / 2, rz: S.rim.a, crease: S.v0 }, radius: S.R, fore };
  return g;
}

// ---------- Formes des doigts ----------
// Pour chaque doigt : [pli de la base, pli du milieu, pli du bout, écart vers le pouce] en radians ; pouce : trois directions (u, v, w) et le côté de l'ongle.
const D = (...a) => a, REST_T = THUMB.map(d => D(d[0], d[1], d[2])), REST_B = D(.72, -.2, .66);
const P = (i, m, r, p, t, b) => ({ Index: i, Middle: m, Ring: r, Pinky: p, Thumb: t || REST_T, back: b || REST_B });
export const HAND_POSES = {
  flat: P([.02, .03, .02, .05], [0, .02, .02, .01], [.02, .03, .02, -.05], [.03, .05, .03, -.13], [D(.6, .74, -.3), D(.42, .88, -.2), D(.34, .92, -.16)]),
  rest: P([.2, .36, .2, .06], [.3, .46, .26, .01], [.38, .52, .3, -.05], [.44, .5, .3, -.13], [D(.55, .72, -.42), D(.32, .84, -.42), D(.18, .88, -.4)], D(.86, -.2, .3)),
  loose: P([.55, .8, .45, .04], [.68, .92, .5, 0], [.76, .95, .5, -.04], [.8, .9, .5, -.1], [D(.42, .72, -.55), D(.12, .84, -.52), D(-.1, .88, -.44)], D(.9, -.1, .05)),
  fist: P([1.46, 1.82, 1.2, .02], [1.5, 1.84, 1.22, 0], [1.52, 1.82, 1.2, -.03], [1.54, 1.74, 1.1, -.08], [D(.5, .57, -.65), D(-.42, .74, -.53), D(-.96, .26, -.08)], D(.5, -.2, -.84)),
  point: P([.02, .05, .03, .02], [1.5, 1.84, 1.22, 0], [1.52, 1.82, 1.2, -.03], [1.54, 1.74, 1.1, -.08], [D(.44, .56, -.7), D(-.55, .68, -.48), D(-.95, .3, -.06)], D(.45, -.25, -.86)),
  vee: P([.04, .05, .03, .2], [.03, .04, .03, -.2], [1.5, 1.8, 1.2, .02], [1.52, 1.72, 1.1, -.02], [D(.36, .56, -.74), D(-.66, .62, -.42), D(-.95, .28, .06)], D(.42, -.25, -.87)),
  horn: P([.02, .04, .03, .1], [1.5, 1.84, 1.22, 0], [1.52, 1.82, 1.2, -.03], [.04, .06, .04, -.2], [D(.44, .56, -.7), D(-.55, .68, -.48), D(-.95, .3, -.06)], D(.45, -.25, -.86)),
  trio: P([.02, .03, .02, .16], [.02, .03, .02, -.08], [1.48, 1.76, 1.1, -.01], [1.5, 1.68, 1.05, -.06], [D(.86, .5, .02), D(.94, .32, .08), D(.95, .26, .12)], D(-.1, .1, 1)),
  ell: P([.02, .03, .02, .04], [1.44, 1.72, 1.0, 0], [1.48, 1.72, 1.0, -.03], [1.5, 1.62, .95, -.08], [D(.86, .5, .02), D(.94, .32, .08), D(.95, .26, .12)], D(-.1, .1, 1)),
  ok: P([.95, 1.02, .42, .0], [.32, .3, .16, -.02], [.2, .24, .14, -.08], [.12, .2, .12, -.2], [D(.42, .66, -.62), D(.1, .72, -.68), D(-.02, .84, -.54)], D(.9, -.12, -.2)),
  thumb: P([1.42, 1.72, 1.0, .02], [1.46, 1.74, 1.0, 0], [1.48, 1.72, 1.0, -.03], [1.5, 1.62, .95, -.08], [D(.86, .42, .28), D(.96, .14, .24), D(.97, 0, .22)], D(.1, -.98, .1)),
  hold: P([.78, .86, .48, .06], [.88, .94, .52, .01], [.94, .96, .52, -.04], [.98, .9, .5, -.1], [D(.42, .62, -.66), D(-.02, .72, -.7), D(-.3, .8, -.52)], D(.85, -.1, -.35)),
  grip: P([.5, .5, .28, .05], [1.3, 1.26, .7, 0], [1.34, 1.26, .7, -.02], [1.36, 1.2, .7, -.06], [D(.5, .66, -.56), D(.02, .84, -.54), D(-.24, .88, -.4)], D(.86, -.08, -.3)),
  trigger: P([.62, .78, .38, .03], [1.3, 1.26, .7, 0], [1.34, 1.26, .7, -.02], [1.36, 1.2, .7, -.06], [D(.5, .66, -.56), D(.02, .84, -.54), D(-.24, .88, -.4)], D(.86, -.08, -.3)),
  fore: P([.98, .98, .5, .08], [1.06, 1.06, .56, .02], [1.06, 1.06, .56, -.04], [1.02, 1.0, .5, -.12], [D(.66, .56, -.5), D(.4, .78, -.48), D(.24, .86, -.44)], D(.8, -.2, .2)),
  handle: P([1.26, 1.3, .8, .02], [1.32, 1.34, .82, 0], [1.34, 1.34, .82, -.02], [1.34, 1.28, .8, -.06], [D(.42, .62, -.66), D(-.2, .74, -.64), D(-.62, .68, -.38)], D(.7, -.1, -.6)),
  cup: P([.68, .72, .36, .1], [.78, .8, .42, .03], [.82, .82, .44, -.05], [.84, .8, .42, -.14], [D(.6, .62, -.5), D(.26, .8, -.54), D(.06, .86, -.5)], D(.88, -.1, 0)),
  phone: P([.24, .72, .52, .1], [.3, .86, .6, .02], [.36, .9, .6, -.05], [.42, .86, .6, -.14], [D(.62, .62, -.48), D(.24, .84, -.48), D(.0, .92, -.38)], D(.85, -.1, -.1)),
  bar: P([1.0, 1.3, .8, .02], [1.05, 1.34, .82, 0], [1.08, 1.34, .82, -.02], [1.1, 1.3, .8, -.06], [D(.42, .52, -.74), D(-.1, .5, -.86), D(-.45, .3, -.84)], D(.8, .3, -.5)),
  heart: P([.5, .95, .55, .06], [.98, 1.2, .7, 0], [1.2, 1.36, .8, -.03], [1.3, 1.36, .8, -.06], [D(.8, .52, -.3), D(.7, .7, -.12), D(.62, .78, -.02)], D(.3, -.2, .9)),
  claw: P([.1, .95, .7, .2], [.12, 1.0, .74, .05], [.14, 1.0, .74, -.1], [.16, .95, .7, -.26], [D(.74, .5, -.42), D(.52, .72, -.46), D(.2, .8, -.56)], D(.7, -.2, .3)),
};
HAND_POSES.neutral = HAND_POSES.rest;

const qA = new T.Quaternion(), qB = new T.Quaternion(), mR = new T.Matrix4(), mW = new T.Matrix4(), a1 = new T.Vector3(), a2 = new T.Vector3(), a3 = new T.Vector3(), AX = new T.Vector3(1, 0, 0), AZ = new T.Vector3(0, 0, 1);
const frame = (d, b, Z, m) => { // base (axe du segment, côté de l'ongle), dans le repère de l'os du poignet
  a1.set(d[2], d[1], d[0] * Z).normalize(); a2.set(b[2], b[1], b[0] * Z); a2.addScaledVector(a1, -a2.dot(a1)).normalize(); a3.crossVectors(a1, a2); return m.makeBasis(a1, a2, a3);
};
const poses = new Map();
/** Angles d'une forme de main, en quaternions locaux des phalanges (calculés une fois). */
function solved(pose, side) {
  const key = side + (typeof pose === "string" ? pose : ""), hit = typeof pose === "string" && poses.get(key); if (hit) return hit;
  const H = typeof pose === "string" ? HAND_POSES[pose] || HAND_POSES.rest : pose, Z = side2(side), out = {};
  for (const f of NAMES) { const [a, b, c, s] = H[f]; out[f] = [new T.Quaternion().setFromAxisAngle(AZ, a).premultiply(qA.setFromAxisAngle(AX, s * Z)), new T.Quaternion().setFromAxisAngle(AZ, b), new T.Quaternion().setFromAxisAngle(AZ, c)]; }
  const w = H.Thumb.map((d, i) => { const back = H.back; frame(d, back, Z, mW); frame(REST_T[i], REST_B, Z, mR); return new T.Quaternion().setFromRotationMatrix(mW.multiply(mR.transpose())); });
  out.Thumb = [w[0], w[0].clone().invert().multiply(w[1]), w[1].clone().invert().multiply(w[2])];
  if (typeof pose === "string") poses.set(key, out); return out;
}
/** Pose une main : name (ou deux formes et un mélange), k : 1 = forme exacte, moins = mélange avec la position actuelle. */
export function poseHand(bones, side, name, k = 1, other = null, m = 0) {
  const A = solved(name, side), B = other && m > 0 ? solved(other, side) : null;
  for (const f of ["Index", "Middle", "Ring", "Pinky", "Thumb"]) for (let j = 0; j < 3; j++) {
    const b = bones[side + "Hand" + f + (j + 1)]; if (!b) continue; const q = qB.copy(A[f][j]); if (B) q.slerp(B[f][j], m);
    if (k >= 1) b.quaternion.copy(q); else b.quaternion.slerp(q, k);
  }
}
