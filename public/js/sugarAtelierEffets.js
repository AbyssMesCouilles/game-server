// Ciel de sucre, deuxième vague : effets d'élimination et traînées de jetpack.
// Chaque dessin est peint une seule fois, à la première utilisation, puis partagé par toutes les particules
// (un appel de dessin par image). Rien n'est préparé au démarrage.
import * as THREE from "three";
import { solVisible } from "./solVisible.js";
const { sin, cos, PI, min, max, abs, random } = Math, TAU = PI * 2, N = THREE.NormalBlending, A = THREE.AdditiveBlending;
const rnd = (a, b) => a + random() * (b - a), pick = L => L[random() * L.length | 0];
const ease = x => (x = min(1, max(0, x)), x * x * (3 - 2 * x));
const pop = x => (x = min(1, max(0, x)), 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);

// ---------- Dessins (128 points, repère centré, rayon utile 58) ----------
const round = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
const ball = (g, x, y, r, a, b, c) => { const d = g.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r); d.addColorStop(0, a); d.addColorStop(.55, b); d.addColorStop(1, c); round(g, x, y, r, d); };
const shine = (g, x, y, w, h, r = -.6, a = .75) => { g.beginPath(); g.ellipse(x, y, w, h, r, 0, TAU); g.fillStyle = `rgba(255,255,255,${a})`; g.fill(); };
const starPath = (g, r, k = .5, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * PI / n - PI / 2, q = i % 2 ? r * k : r; g.lineTo(cos(a) * q, sin(a) * q); } g.closePath(); };
const heartPath = (g, s) => { g.beginPath(); g.moveTo(0, s * .85); g.bezierCurveTo(-s * 1.35, -s * .05, -s * .75, -s * 1.05, 0, -s * .38); g.bezierCurveTo(s * .75, -s * 1.05, s * 1.35, -s * .05, 0, s * .85); g.closePath(); };
const DRAW = {
  ballon(g) { // blanc : il prend la teinte donnée à la particule
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(9, 36, -9, 46, 2, 60); g.stroke();
    const d = g.createRadialGradient(-12, -32, 3, 0, -18, 44); d.addColorStop(0, "#fff"); d.addColorStop(.5, "#ececec"); d.addColorStop(1, "#a9a4b4");
    g.fillStyle = d; g.beginPath(); g.moveTo(0, 21); g.bezierCurveTo(-46, -8, -36, -60, 0, -60); g.bezierCurveTo(36, -60, 46, -8, 0, 21); g.fill();
    g.beginPath(); g.moveTo(-6, 28); g.lineTo(0, 18); g.lineTo(6, 28); g.fill(); shine(g, -14, -40, 6, 12, .45, .95);
  },
  perle(g) { ball(g, 0, 0, 52, "#9a6652", "#4a2620", "#1f0d0c"); shine(g, -17, -22, 13, 8, -.6, .85); shine(g, 18, 24, 12, 4, -.7, .22); },
  nuage(g) {
    for (const [x, y, r] of [[-28, 10, 25], [27, 12, 24], [0, 14, 28], [-13, -13, 27], [16, -9, 25]]) ball(g, x, y, r, "rgba(255,255,255,1)", "rgba(255,255,255,.93)", "rgba(226,214,236,.5)");
    for (const [x, y, r] of [[-22, 6, 18], [18, 6, 19], [-6, -12, 18]]) ball(g, x, y, r, "rgba(255,255,255,.9)", "rgba(255,255,255,.5)", "rgba(255,255,255,0)");
  },
  macaron(g) { // blanc cassé : la teinte vient de la particule, la crème reste claire
    const shell = (y, s) => { const d = g.createLinearGradient(0, y - 30, 0, y + 30); d.addColorStop(0, s > 0 ? "#fff" : "#cfc6cc"); d.addColorStop(1, s > 0 ? "#d8cdd4" : "#a99ea8"); g.fillStyle = d; g.beginPath(); g.ellipse(0, y, 52, 31, 0, s > 0 ? PI : 0, s > 0 ? TAU : PI); g.fill(); };
    shell(-10, 1); shell(12, -1); for (let x = -48; x <= 48; x += 8) { round(g, x, -9, 6, "#f3e9ee"); round(g, x, 12, 6, "#cdc2ca"); }
    g.fillStyle = "#fffaf0"; g.fillRect(-46, -7, 92, 16); shine(g, -20, -28, 15, 5, -.25, .9);
  },
  avion(g) {
    g.lineJoin = "round"; const tri = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
    tri("#ffffff", 0, -58, -50, 40, -9, 26); tri("#d9ecf6", 0, -58, 50, 40, 9, 26); tri("#8fb6cc", 0, -58, -9, 26, 0, 52); tri("#6f9ab4", 0, -58, 9, 26, 0, 52);
    tri("#ff8cc0", -50, 40, -40, 20, -22, 31); tri("#ff8cc0", 50, 40, 40, 20, 22, 31);
  },
  eclipse(g) {
    let d = g.createRadialGradient(0, 0, 28, 0, 0, 62); d.addColorStop(0, "rgba(255,240,190,1)"); d.addColorStop(.22, "rgba(255,190,90,.85)"); d.addColorStop(.6, "rgba(210,90,190,.28)"); d.addColorStop(1, "rgba(150,60,200,0)"); round(g, 0, 0, 62, d);
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, L = i % 2 ? 57 : 48; g.fillStyle = "rgba(255,226,150,.5)"; g.beginPath(); g.moveTo(cos(a - .06) * 32, sin(a - .06) * 32); g.lineTo(cos(a) * L, sin(a) * L); g.lineTo(cos(a + .06) * 32, sin(a + .06) * 32); g.fill(); }
    d = g.createRadialGradient(-8, -8, 4, 0, 0, 33); d.addColorStop(0, "#3a1f52"); d.addColorStop(1, "#130720"); round(g, 0, 0, 33, d);
  },
  score(g) {
    g.font = "900 46px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 13; g.strokeStyle = "#5a1a6a"; g.strokeText("+100", 0, 0);
    const d = g.createLinearGradient(0, -20, 0, 20); d.addColorStop(0, "#fffbd0"); d.addColorStop(.5, "#ffd23a"); d.addColorStop(1, "#ff8a3a"); g.fillStyle = d; g.fillText("+100", 0, 0);
  },
  pixcoeur(g) { ["0110110", "1231111", "1311111", "1111111", "0111110", "0011100", "0001000"].forEach((l, y) => [...l].forEach((v, x) => { if (v !== "0") { g.fillStyle = v === "1" ? (y > 3 ? "#e02f74" : "#ff5a96") : "#ffe3ee"; g.fillRect(x * 16 - 56, y * 16 - 54, 16.5, 16.5); } })); },
  etoile(g) { g.lineJoin = "round"; starPath(g, 50); const d = g.createRadialGradient(-10, -14, 4, 0, 0, 54); d.addColorStop(0, "#fff8cf"); d.addColorStop(.55, "#ffd45a"); d.addColorStop(1, "#f09a2e"); g.fillStyle = d; g.strokeStyle = "#ffe9a0"; g.lineWidth = 9; g.stroke(); g.fill(); shine(g, -10, -18, 9, 5, -.5, .8); },
  bulle(g) {
    const d = g.createRadialGradient(0, 0, 30, 0, 0, 56); d.addColorStop(0, "rgba(255,255,255,.05)"); d.addColorStop(.72, "rgba(190,240,255,.34)"); d.addColorStop(.9, "rgba(255,170,228,.95)"); d.addColorStop(1, "rgba(255,255,255,.95)"); round(g, 0, 0, 55, d);
    shine(g, -22, -26, 15, 8, -.7, .95); round(g, 24, 27, 5, "rgba(255,255,255,.8)");
  },
  goutte(g) { const d = g.createLinearGradient(0, -56, 0, 50); d.addColorStop(0, "#ffffff"); d.addColorStop(1, "#b9b9c4"); g.fillStyle = d; g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(12, -22, 36, -6, 36, 18); g.arc(0, 18, 36, 0, PI); g.bezierCurveTo(-36, -6, -12, -22, 0, -56); g.fill(); shine(g, -13, 14, 6, 14, .25, .95); },
  coeur(g) { heartPath(g, 52); const d = g.createRadialGradient(-16, -20, 4, 0, 0, 62); d.addColorStop(0, "#ffd9ea"); d.addColorStop(.45, "#ff74ac"); d.addColorStop(1, "#d92e78"); g.fillStyle = d; g.fill(); shine(g, -22, -20, 10, 6, -.7, .85); },
  bonbon(g) { // papillote blanche teintée, avec sa spirale
    g.fillStyle = "#e6dfe8"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(26 * s, 0); g.lineTo(60 * s, -24); g.lineTo(52 * s, 0); g.lineTo(60 * s, 24); g.closePath(); g.fill(); }
    ball(g, 0, 0, 34, "#fff", "#f2ecf2", "#b7aab8"); g.lineWidth = 7; g.strokeStyle = "rgba(255,255,255,.95)"; g.beginPath(); for (let a = 0; a < 9; a += .25) g.lineTo(cos(a) * a * 3.2, sin(a) * a * 3.2); g.stroke(); shine(g, -13, -17, 9, 5);
  },
};
const cache = new Map();
/** Image d'un dessin (peinte à la première demande). */
export function sugarTexture(id) {
  let t = cache.get(id); if (t) return t;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.translate(64, 64); DRAW[id](g);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(id, t); return t;
}

/** Où se pose ce qui retombe : le sol qu'on voit (pistes et dalles peintes) à l'endroit de la chute. P : milieu du corps, v : vitesse de départ, g : pesanteur. */
export const solChute = (fx, P, vx, vy, vz, g) => { const t = (vy + Math.sqrt(vy * vy + 2.16 * g)) / g; return P.y - 1.08 + solVisible(fx.scene, P.x + vx * t, P.y - 1.1, P.z + vz * t); };
/** Une particule : vitesse, pesanteur, frottement, rebond au sol, rotation, taille selon l'âge. */
function bit(fx, id, P, o) {
  const s = fx.sprite(fx.tex[id] || sugarTexture(id), o.col ?? 0xffffff, o.add ? A : N, 0), v = o.v, z = o.size, g = o.g || 0, drag = o.drag || 0, spin = o.spin || 0, op = o.op ?? 1, sway = o.sway || 0, ph = rnd(0, TAU), late = o.late ?? .7, bal = o.balance || 0;
  let rot = o.rot || 0, h = 0, hx = NaN, hz = 0; const pieds = P.y - 1.1; s.position.set(P.x + (o.x || 0), P.y + (o.y || 0), P.z + (o.z || 0)); s.scale.setScalar(.0001);
  fx.add({ t: -(o.wait || 0), life: o.life, obj: s, upd: (it, k, dt) => {
    if (it.t < 0) return; v.y -= g * dt; if (drag) v.multiplyScalar(max(0, 1 - drag * dt)); s.position.addScaledVector(v, dt);
    if (sway) s.position.x += sin(it.t * 2.6 + ph) * sway * dt;
    // tout près du sol : hauteur du sol peint sous elle, relue seulement quand elle avance
    if (o.floor !== undefined && s.position.y < o.floor + z / 2 + .12 && !(abs(s.position.x - hx) + abs(s.position.z - hz) < .03)) { hx = s.position.x; hz = s.position.z; h = solVisible(fx.scene, hx, pieds, hz); }
    if (o.floor !== undefined && s.position.y < o.floor + h + z / 2) { s.position.y = o.floor + h + z / 2; if (v.y < 0) { v.y *= -.48; v.x *= .72; v.z *= .72; } }
    rot += spin * dt; s.material.rotation = bal ? rot + bal * sin(it.t * 6 + ph) : rot; const e = pop(it.t / (o.grow || .16)) * (1 + (o.swell || 0) * k); s.scale.set(z * e * (o.flip ? .25 + .75 * abs(cos(it.t * o.flip + ph)) : 1), z * e, 1);
    s.material.opacity = op * (k > late ? (1 - k) / (1 - late) : 1); } });
  return s;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const out = (speed, up) => { const a = rnd(0, TAU), q = speed * rnd(.45, 1); return V(cos(a) * q, up, sin(a) * q); };
const c1 = new THREE.Color(), PASTEL = [0xff8cc0, 0x6fded6, 0xffd36a, 0xb79cff, 0xff9d7a, 0x9be8a8];
const dust = (fx, P, n, col, speed, up, g = 6, life = 1) => { c1.set(col); for (let i = 0; i < n; i++) { const vx = rnd(-speed, speed), vy = rnd(up * .3, up), vz = rnd(-speed, speed); fx.sparkBuf.emit(P.x, P.y, P.z, vx, vy, vz, c1, 1, life, g, solChute(fx, P, vx, vy, vz, g), 1); } };

/** Effets d'élimination. P : milieu du corps ; n : nombre de particules selon le réglage du joueur. */
const SUGAR_KFX = {
  s1_ballons(fx, P, n) {
    for (let i = 0; i < n(11); i++) { const life = rnd(1.9, 2.8), a = i * 2.4, col = PASTEL[i % 6], v = V(cos(a) * .75, rnd(1.5, 2.5), sin(a) * .75);
      const s = bit(fx, "ballon", P, { col, v, size: rnd(.5, .68), life, late: .97, wait: i * .035, drag: .35, sway: .5, grow: .35, y: -.4 });
      const at = s.position; fx.add({ t: 0, life: life + i * .035 - .05, obj: new THREE.Object3D(), done: () => dust(fx, at, 7, col, 2, 1.6, 5, .5), upd() {} }); }
    fx.flash(P, 0xffc4dc, 34, .25);
  },
  s1_perles(fx, P, n) {
    for (let i = 0; i < n(26); i++) bit(fx, "perle", P, { v: out(3.6, rnd(2.5, 5.2)), size: rnd(.13, .2), g: 13, floor: P.y - 1.08, life: rnd(1.7, 2.5), late: .85, grow: .08 });
    for (let i = 0; i < n(20); i++) { const v = out(2.9, rnd(3, 5)); bit(fx, "goutte", P, { col: pick([0xf3d3b0, 0xe6b98c, 0xffe9d2]), v, size: rnd(.16, .3), g: 11, floor: P.y - 1.06, life: rnd(.7, 1), y: -.3, grow: .06 }); }
    fx.dust(P.clone().setY(P.y - .8), 4, 0xf0cfa8, .8);
  },
  s1_barbapapa(fx, P, n) { // deux fils de sucre s'enroulent, gonflent, puis se dissipent
    const m = n(30); for (let i = 0; i < m; i++) { const k = i / m, a0 = k * TAU * 2.2 + (i % 2) * PI, s = fx.sprite(sugarTexture("nuage"), i % 2 ? 0xffa6d0 : 0x9fe6ee, N, 0), r = .18 + .52 * sin(PI * min(1, k * 1.05)), z = rnd(.42, .62) * (1 - k * .35);
      fx.add({ t: -k * .4, life: 1.65, obj: s, upd: (it, q) => { if (it.t < 0) { s.material.opacity = 0; return; } const a = a0 + it.t * 4.6, R = r * (1 + q * q * 1.6); s.position.set(P.x + cos(a) * R, P.y - .95 + k * 2.3 + q * .5, P.z + sin(a) * R); s.scale.setScalar(z * pop(it.t / .25) * (1 + q * .7)); s.material.rotation = a * .3; s.material.opacity = .92 * (1 - ease((q - .5) * 2)); } }); }
    dust(fx, P, n(16), 0xffc4e6, 2.2, 3, 2, 1.1);
  },
  s1_piecemontee(fx, P, n) {
    for (let i = 0; i < n(14); i++) bit(fx, "macaron", P, { col: pick([0xff9cc8, 0x9fe3c0, 0xffdb8a, 0xc6aaff, 0xffb08a]), v: out(3.1, rnd(3.4, 5.8)), size: rnd(.27, .38), g: 11, floor: P.y - 1.08, spin: rnd(-9, 9), life: rnd(1.8, 2.4), late: .84 });
    for (let i = 0; i < n(16); i++) bit(fx, "dot", P, { col: pick([0xffe3ee, 0xfff3d8, 0xdff6e6]), v: out(3.8, rnd(2, 5)), size: rnd(.04, .08), g: 12, floor: P.y - 1.08, life: 1.3 });
    fx.flash(P, 0xffd0a8, 30, .2);
  },
  s1_escadrille(fx, P, n) { // cinq avions de papier montent en spirale, chacun avec son fil de fumée
    const cols = [0xff9ccb, 0x8fe6e6, 0xffe08a, 0xc3b0ff, 0xffffff]; for (let i = 0; i < 5; i++) { const s = fx.sprite(sugarTexture("avion"), 0xffffff, N, 1), a0 = i / 5 * TAU; let puff = 0;
      fx.add({ t: -i * .05, life: 1.9, obj: s, upd: (it, k, dt) => { if (it.t < 0) { s.material.opacity = 0; return; } const a = a0 + it.t * 5.2, R = .35 + 1.25 * k, y = P.y - .8 + 4.1 * k * k + .5 * k; s.position.set(P.x + cos(a) * R, y, P.z + sin(a) * R); s.scale.setScalar(.42 * pop(it.t / .2)); s.material.rotation = .55 * sin(a); s.material.opacity = k > .85 ? (1 - k) / .15 : 1;
        puff -= dt; if (puff <= 0 && k < .9) { puff = fx.lite ? .09 : .045; bit(fx, "smoke", s.position, { col: cols[i], v: V(0, -.15, 0), size: .17, swell: 1.3, life: .75, late: .15, op: .75, grow: .05, y: -.12 }); } } }); }
    fx.flash(P, 0xcdefff, 30, .25);
  },
  s1_eclipse(fx, P, n) {
    const s = fx.sprite(sugarTexture("eclipse"), 0xffffff, N, 1), h = fx.sprite(fx.tex.glow, 0xc06aff, A, 0);
    fx.add({ t: 0, life: 1.75, obj: h, upd: (it, k) => { h.position.set(P.x, P.y + .35 + ease(k * 2) * .7, P.z); h.scale.setScalar(k < .8 ? 2.7 * ease(it.t / .3) : 5.5 * (1 - (k - .8) * 4)); h.material.opacity = k < .8 ? .5 : (1 - k) * 4; } });
    fx.add({ t: 0, life: 1.6, obj: s, upd: (it, k) => { s.position.set(P.x, P.y + .35 + ease(k * 2) * .7, P.z); s.scale.setScalar(k < .82 ? 1.55 * pop(it.t / .4) * (1 + .04 * sin(it.t * 14)) : 1.55 * (1 - (k - .82) / .18)); s.material.rotation = it.t * .5; s.material.opacity = 1; } });
    const m = n(26); for (let i = 0; i < m; i++) { const q = fx.sprite(fx.tex.dot, i % 3 ? 0xffa62e : 0x9a3cff, N, 0), a0 = i / m * TAU, z = rnd(.06, .12), tilt = rnd(-.5, .5);
      fx.add({ t: 0, life: 1.45, obj: q, upd: (it, k) => { const R = 2 * (1 - ease(k)) + .05, a = a0 + k * 5; q.position.set(P.x + cos(a) * R, P.y + .35 + ease(k * 2) * .7 + sin(a) * R * tilt, P.z + sin(a) * R); q.scale.setScalar(z); q.material.opacity = min(1, k * 5); } }); }
    fx.add({ t: 0, life: 1.45, obj: new THREE.Object3D(), upd() {}, done: () => { const Q = P.clone().setY(P.y + 1); fx.flash(Q, 0xffc070, 60, .3); dust(fx, Q, n(24), 0xffd27a, 3.6, 3, 3, .9); } });
  },
  s1_arcade(fx, P, n) {
    bit(fx, "score", P, { v: V(0, 1.5, 0), drag: 1.1, size: 1.15, life: 1.7, y: .5, grow: .28 });
    for (let i = 0; i < n(9); i++) bit(fx, i % 3 ? "pixcoeur" : "etoile", P, { v: out(2.5, rnd(2.6, 4.6)), g: 7, floor: P.y - 1.08, size: rnd(.2, .3), life: rnd(1.3, 1.9), wait: i * .03 });
    for (const c of [0xff5a96, 0x5af0e6, 0xffd23a]) dust(fx, P, n(12), c, 2.8, 4.2, 7, 1); fx.flash(P, 0xff7ac0, 40, .25);
  },
  s1_geyser(fx, P, n) { // une colonne d'eau du lagon, une gerbe de gouttes et des bulles qui s'attardent
    for (let i = 0; i < n(26); i++) bit(fx, "goutte", P, { col: pick([0x5fe0e0, 0x9af2ec, 0xd8fffb, 0x3cc6d8]), v: V(rnd(-1, 1), rnd(5, 8.6), rnd(-1, 1)), g: 12, floor: P.y - 1.08, size: rnd(.22, .42), life: rnd(.9, 1.35), wait: rnd(0, .3), y: -.95 });
    for (let i = 0; i < n(9); i++) bit(fx, "smoke", P, { col: 0xc8fff8, v: V(rnd(-.5, .5), rnd(2, 4.4), rnd(-.5, .5)), size: .5, swell: 1.2, life: .9, late: .2, op: .6, wait: i * .03, y: -.9 });
    for (let i = 0; i < n(12); i++) bit(fx, "bulle", P, { v: V(rnd(-.8, .8), rnd(.7, 1.8), rnd(-.8, .8)), sway: .5, size: rnd(.12, .3), life: rnd(1.6, 2.6), late: .93, wait: rnd(.2, .5), drag: .3 });
    fx.flash(P, 0x6af0ea, 34, .3);
  },
};
/** Joue un effet de la saison ; renvoie faux si l'effet n'est pas d'ici. */
export function sugarKill(fx, kind, P) { const f = SUGAR_KFX[kind]; if (!f) return false; f(fx, P, m => fx.lite ? Math.ceil(m / 2) : m); return true; }

/** Traînées de jetpack : flame = teintes de la flamme, puis le dessin semé derrière le joueur. */
export const SUGAR_TRAILS = {
  s1_nuages: { flame: [0xffc4e0, 0xffffff], tex: "nuage", cols: [0xffffff, 0xffc0dc, 0xbdeef0], size: [.28, .46], swell: 1.1, life: 1.15, down: 1.1, rate: .75, op: .9, late: .35 },
  s1_bonbons: { flame: [0xff8cc0, 0xffd36a], tex: "bonbon", cols: PASTEL, size: [.19, .27], life: 1.1, down: 1.5, g: 7, spin: 8, rate: .5, wide: 1.5 },
  s1_bulles: { flame: [0x9af2ec, 0xffc4ec], tex: "bulle", cols: [0xffffff], size: [.1, .27], life: 1.6, down: .5, g: -.7, sway: .9, rate: .7, wide: 1.1, late: .92 },
  s1_erable: { flame: [0xffa43c, 0xffd98a], tex: "goutte", cols: [0xff9a2e, 0xffb84a, 0xffd27a], size: [.13, .24], life: .85, down: 2.4, g: 9, rate: .9, wide: .6 },
  s1_fumigenes: { flame: [0xffffff, 0xffe9b0], tex: "smoke", cols: [0xff7ab4, 0x4fd8d6], helix: .26, size: [.3, .3], swell: 1.6, life: 1.3, down: .5, rate: 1, op: .85, late: .2 },
  s1_coeurs: { flame: [0xff5a96, 0xffb0d0], tex: "coeur", cols: [0xffffff], size: [.13, .25], life: 1.2, down: .9, sway: .8, rate: .6, wide: 1 },
  s1_tapioca: { flame: [0xe8b98c, 0xfff0dc], tex: "perle", cols: [0xffffff], size: [.08, .14], life: .95, down: 2, g: 8, rate: .85, wide: .9, mist: 0xf3dcc2 },
  s1_couronne: { flame: [0xffb84a, 0xa04aff], tex: "etoile", cols: [0xffffff, 0xd9a8ff], size: [.1, .2], life: 1, down: 1.1, spin: 5, rate: .6, wide: 1, mist: 0x5a2a86 },
};
let turn = 0, avant = -9; const depuis = new THREE.Vector3(), tour = new THREE.Vector3();
export function sugarJet(fx, trail, P, envoi, moi) {
  const T = SUGAR_TRAILS[trail]; if (!T) return false;
  for (let i = 0; i < (fx.bare ? 1 : 2); i++) bit(fx, i ? "fire" : "dot", P, { col: T.flame[i % 2], add: i === 1, v: V(rnd(-.4, .4), rnd(-7, -5), rnd(-.4, .4)), size: i ? .2 : .36, swell: i ? 0 : -.6, life: i ? .1 : .22, late: .1, grow: .01, op: i ? .3 : .5 });
  const suivi = T.pas > 0 && envoi !== undefined; if (fx.bare || (suivi ? envoi % T.pas !== 0 : random() > T.rate * (fx.lite ? .5 : 1))) return true;
  const M = moi && envoi !== undefined && T.moi || T, w = T.wide || .3, one = (col, x = 0, z = 0, Q = P, age = 0) => bit(fx, T.tex, Q, { wait: -age, col, x, z, y: -.25, v: V(rnd(-w, w), -(T.down + (moi ? T.chute || 0 : 0)) * (suivi && T.helix ? 1 : rnd(.7, 1.2)), rnd(-w, w)), g: T.g, sway: T.sway, spin: T.spin && rnd(-T.spin, T.spin), rot: T.spin ? rnd(0, TAU) : 0, size: rnd(...M.size), swell: T.swell, life: M.life * (suivi && T.helix ? 1 : rnd(.85, 1.1)), balance: T.balance, late: T.late, op: T.op, drag: T.g ? 0 : .8, grow: .1 });
  if (T.helix) { const d = depuis.distanceTo(P), m = M !== T && avant === envoi - 1 && d < 2 ? min(3, Math.ceil(d / .22)) || 1 : 1; for (let i = 1; i <= m; i++) { const a = envoi === undefined ? turn += .42 : (envoi - 1 + i / m) * .42, x = cos(a) * M.helix, z = sin(a) * M.helix, age = (1 - i / m) / (fx.lite ? 30 : 60); tour.lerpVectors(depuis, P, i / m).y -= age * (T.down + (T.chute || 0)); const Q = i < m ? tour : P; one(T.cols[0], x, z, Q, age); one(T.cols[1], -x, -z, Q, age); } if (M !== T) { depuis.copy(P); avant = envoi; } } else one(suivi ? T.cols[envoi / T.pas % T.cols.length] : pick(T.cols));
  if (T.mist && random() < .4) bit(fx, "smoke", P, { col: T.mist, y: -.35, v: V(0, -.6, 0), size: .4, swell: 1.4, life: .9, late: .15, op: .5 });
  return true;
}

// Vague 3 : effets et traînées des lots (vague3/effets.js, vague3/trainees.js), avec les mêmes particules.
export { rnd, pick, ease, pop, round, ball, shine, starPath, heartPath, bit, V, out, dust, PASTEL, A, N };
/** Ajoute des dessins { nom(g) { … } }, des effets { id(fx, P, n) { … } } et des traînées { id: { flame, tex, … } }. */
export function ajouteEffets({ dessins = {}, effets = {}, trainees = {} }) { Object.assign(DRAW, dessins); Object.assign(SUGAR_KFX, effets); Object.assign(SUGAR_TRAILS, trainees); }
