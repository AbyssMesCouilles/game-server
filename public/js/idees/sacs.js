// « Tes idées » : le pigeon locataire, le Cochon Couvée et le Cochon Boule à Neige. Repère des sacs : milieu du dos, -z vers l'extérieur.
import * as T from "three";
import { ajouteSacs, atelierPack, harness, gloss, STEEL } from "../sugarAtelierSacs.js";
import { TAU, PI, sin, cos, rnd, clamp, smooth, ball, rbox, box, cyl, ring, lathe, limb, tube, model, fade } from "../sugarAtelier.js";
import { fabriqueCochon, nouvelEtat, groinMou } from "../cochons.js";

const FER = { c: "#2b2f38", r: .4, m: .5 }, BETON = { c: "#cdc8be", r: .9 }, GRIS = { c: "#8f99ab", r: .7 }, GORGE = { c: fade("y", -.03, .04, "#6c4f8c", "#3f8a78"), r: .3, m: .3 }, NOIR = "#16161c";
const tangage = (t, m, a, v, f = 0) => m.makeRotationX(a * sin(t * v + f));

export const SACS = {
  i_pigeon(k) { // un balcon loué dans le dos ; le locataire marche de long en large
    harness(k, "#3a4352");
    k.add(rbox(.44, .035, .25, .008), BETON, 0, -.15, -.17).add(rbox(.46, .016, .27, .006), { c: "#aaa598", r: .9 }, 0, -.172, -.17);
    for (const s of [-1, 1]) k.add(limb([s * .17, -.18, -.06], [s * .17, -.3, -.045], .009, .007, 1, 8), FER).add(limb([s * .17, -.18, -.24], [s * .17, -.29, -.05], .008, .007, 1, 8), FER);
    for (let i = 0; i < 12; i++) k.add(cyl(.0045, .0045, .17, 8), FER, -.205 + i * .0373, -.05, -.285); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.add(cyl(.0045, .0045, .17, 8), FER, s * .21, -.05, -.245 + i * .042);
    k.add(rbox(.436, .014, .018, .005), FER, 0, .037, -.285); for (const s of [-1, 1]) k.add(rbox(.018, .014, .23, .005), FER, s * .21, .037, -.175);
    // la porte-fenêtre contre le dos, rideau tiré, lumière dedans
    k.add(rbox(.2, .3, .02, .006), { c: "#f2ece0", r: .6 }, -.06, .01, -.055).add(box(.165, .26, .006), { c: "#ffd990", e: "#ffb84a", k: .35, r: .5 }, -.06, .012, -.067).add(box(.01, .26, .01), "#f2ece0", -.06, .012, -.07).add(box(.05, .25, .006), "#c8405a", -.115, .015, -.071);
    // le pigeon : pattes fixes dans sa pièce, corps qui se dandine, tête qui pique à chaque pas
    const marche = t => { const u = t * .09 % 1, a = u < .5 ? u * 2 : 2 - u * 2; return { x: -.13 + .26 * smooth(.06, .94, a), s: u < .5 ? 1 : -1, v: a > .07 && a < .93 ? 1 : 0 }; };
    k.part(0, .046, -.285, (t, m) => { const q = marche(t); m.makeRotationY(q.s > 0 ? 0 : PI); m.setPosition(q.x, Math.abs(sin(t * 9)) * .004 * q.v, 0); }, q => {
      q.add(ball(.048, 18, 12), GRIS, -.012, .062, 0, 0, 0, .25, [1.45, .95, .9]).add(ball(.036, 14, 10), { c: "#6f788a", r: .7 }, -.03, .068, .012, 0, .1, .2, [1.7, .7, .9]).add(ball(.036, 14, 10), { c: "#6f788a", r: .7 }, -.03, .068, -.012, 0, -.1, .2, [1.7, .7, .9])
        .add(box(.075, .009, .04), { c: "#565e6e", r: .7 }, -.098, .052, 0, 0, 0, .22).add(ball(.032, 14, 10), GORGE, .038, .088, 0, 0, 0, .5, [1, 1.25, 1]); for (const s of [-1, 1]) q.add(limb([-.004, .03, s * .017], [.004, 0, s * .019], .0045, .004, 1, 6), "#e2685a").add(box(.026, .004, .016), "#e2685a", .008, .002, s * .019);
    });
    k.part(0, .046, -.285, (t, m) => { const q = marche(t), p = q.v ? .014 * (sin(t * 9) > 0 ? 1 : -1) * Math.abs(sin(t * 9)) ** .3 : 0, r = q.v ? 0 : .7 * sin(t * 1.9); m.makeRotationY((q.s > 0 ? 0 : PI) + r); m.setPosition(q.x + q.s * (.044 + p), .118, 0); }, q => {
      q.add(ball(.027, 16, 12), { c: "#4e6a78", r: .5, m: .15 }, 0, .01, 0, 0, 0, 0, [1.1, 1, 1]).add(cyl(.001, .007, .026, 8), "#2e2a30", .038, .006, 0, 0, 0, -PI / 2 - .15).add(ball(.006, 8, 6), "#f4f0ea", .026, .014, 0); for (const s of [-1, 1]) q.add(ball(.0075, 10, 8), "#ff8a1e", .012, .016, s * .0215).add(ball(.004, 8, 6), NOIR, .0135, .0165, s * .027);
    });
  },
  i_pigeon_fleurs(k) { for (const s of [-1, 1]) { k.add(rbox(.15, .05, .055, .008), { c: "#b45a34", r: .85 }, s * .115, -.005, -.325).add(box(.14, .006, .045), "#3a2418", s * .115, .021, -.325); for (let i = 0; i < 9; i++) { const x = s * .115 - .06 + i * .015, h = .03 + rnd(i + s) * .03; k.add(ball(.014, 8, 6), i % 2 ? "#3f8f46" : "#57a852", x, .026 + h * .4, -.325 + (rnd(i * 3) - .5) * .04).add(ball(.0115, 8, 6), ["#f0304c", "#ff6a86", "#ffffff"][i % 3], x, .03 + h, -.33 + (rnd(i * 5 + s) - .5) * .045); } } },
  i_pigeon_boite(k) { // paillasson et boîte aux lettres à son nom
    k.add(rbox(.11, .012, .065, .004), { c: "#a8763e", r: 1 }, .08, -.127, -.12).add(rbox(.095, .003, .05, .001), { c: "#7c5226", r: 1 }, .08, -.1205, -.12);
    k.add(rbox(.1, .085, .05, .01), gloss("#2f6fc8"), .14, .1, -.07).add(rbox(.104, .016, .056, .006), gloss("#f4c430"), .14, .145, -.07).add(box(.06, .007, .004), NOIR, .14, .122, -.097);
    k.print(new T.PlaneGeometry(.082, .03), { w: 164, h: 60, draw(g, w, h) { g.fillStyle = "#fff8e6"; g.fillRect(0, 0, w, h); g.fillStyle = "#222"; g.font = "800 34px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("M. ROUCOU", w / 2, h / 2 + 2, w - 12); } }, .14, .09, -.0965, 0, PI);
  },
  i_nid(k) { // le nid : brindilles emmêlées, un œuf fêlé d'où sort déjà un groin
    const P = ["#c79a52", "#e2bd70", "#a9793a", "#d8ac5e", "#8f6430"];
    k.add(lathe([[0, -.03], [.14, -.03], [.19, 0], [.215, .05], [.2, .062], [.17, .03], [.1, .012], [0, .01]], 30), { c: "#a97c3e", r: 1 }, 0, 0, 0, 0, 0, 0, [1, 1, .84]);
    for (let i = 0; i < 150; i++) { const a = rnd(i) * TAU, e = .19 + rnd(i * 3) * .035, y = -.02 + rnd(i * 7) * .085, d = .3 + rnd(i * 5) * .5, f = q => [cos(q) * e, 0, sin(q) * e * .84], p = f(a), r = f(a + d); k.add(limb([p[0], y, p[2]], [r[0] * 1.05, y + (rnd(i * 11) - .4) * .05, r[2] * 1.05], .0042, .003, 1, 5), { c: P[i % 5], r: 1 }); }
  },
  i_oeuf(k) { k.add(lathe(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * PI; return [sin(a) * .062 * (1 - .12 * cos(a)), -cos(a) * .08]; }), 24), { c: (p, o) => o.set(rnd(Math.round(p.x * 260) * 7 + Math.round(p.y * 230) * 13) > .86 ? "#d9b98e" : "#fbf1de"), r: .5 }, 0, .08, 0);
    const fente = []; for (let i = 0; i < 9; i++) { const a = -.95 + i * .24; fente.push([sin(a) * .0655, .085 + (i % 2 ? .012 : -.008), -cos(a) * .0655]); } k.add(tube(fente, .0028, 30, 5), "#4a3324");
    k.add(cyl(.0235, .026, .022, 20), { c: "#f2a0b2", r: .55 }, 0, .088, -.066, PI / 2); for (const s of [-1, 1]) k.add(ball(.0062, 10, 8), "#7c2b3d", s * .0095, .088, -.0765, 0, 0, 0, [1, 1.5, .5]); },
  i_globe(k) { // socle, village sous la neige, oreilles : tout ce qui ne bouge pas
    harness(k, "#7a3140");
    k.add(lathe([[0, -.25], [.15, -.25], [.155, -.235], [.14, -.2], [.135, -.19], [.15, -.175], [.15, -.165], [0, -.165]], 36), { c: "#9a3a4c", r: .35 }, 0, 0, -.22).add(ring(.143, .008, 36), { c: "#f2c14a", r: .3, m: .6 }, 0, -.185, -.22, PI / 2);
    for (const s of [-1, 1]) for (const z of [-.14, -.3]) k.add(cyl(.02, .025, .05, 12), "#f0a5b4", s * .085, -.27, z);
    k.add(ball(.15, 26, 16), { c: "#f4f8ff", r: .9 }, 0, -.155, -.22, 0, 0, 0, [1, .36, 1]);
    [[-.075, .01, .05, .06, "#e8657e"], [.01, .055, .045, .05, "#f2bf58"], [.08, .005, .05, .07, "#6fb2d6"], [-.02, -.055, .04, .045, "#b98ad6"]].forEach(([x, z, l, h, c], i) => { const y = -.115; k.add(box(l, h, l * .9), { c, r: .7 }, x, y + h / 2, -.22 + z).add(cyl(.001, l * .82, l * .62, 4), { c: "#fbfdff", r: .8 }, x, y + h + l * .3, -.22 + z, 0, PI / 4); for (const s of [-1, 1]) k.add(box(l * .2, h * .24, .002), i === 2 && s > 0 ? { c: "#26304a" } : { c: "#ffe28c", e: "#ffc24a", k: .8 }, x + s * l * .22, y + h * .55, -.22 + z - l * .46); });
    for (const [x, z] of [[-.11, -.05], [.105, .07], [.045, -.075]]) for (let i = 0; i < 3; i++) k.add(cyl(.001, .02 - i * .005, .028, 10), i % 2 ? "#3a8f5a" : "#2e7a4c", x, -.1 + i * .018, -.22 + z);
    for (const s of [-1, 1]) k.add(cyl(.002, .042, .085, 4), { c: "#f0a0b2", r: .6 }, s * .105, .165, -.2, .1, PI / 4, -s * .5).add(ball(.0155, 14, 10), gloss(NOIR), s * .062, .055, -.385).add(ball(.005, 8, 6), { c: "#ffffff", e: "#ffffff", k: .4 }, s * .062 - .005, .061, -.399);
    k.glass(ball(.172, 40, 28), { c: "#d4e8ff", o: .36, r: .03, e: "#bcd8ff", k: .12, order: 3 }, 0, -.005, -.22);
  },
  i_raleur(k) { k.add(rbox(.02, .03, .016, .005), "#d8433a", 0, .02, 0).add(ball(.0115, 12, 8), "#f2c6a0", 0, .046, 0).add(cyl(.002, .0125, .018, 10), "#2f6fc8", 0, .058, 0).add(ball(.004, 8, 6), "#ffffff", 0, .068, 0).add(limb([.01, .03, -.004], [.026, .046, -.01], .0036, .0032, 1, 6), "#d8433a").add(cyl(.0018, .0018, .05, 6), "#8a5a30", .027, .046, -.011).add(box(.016, .015, .003), STEEL, .027, .075, -.011); },
};
ajouteSacs(SACS, { i_pigeon: "🐦", i_couvee: "🥚", i_boule: "❄️" });

const MUR = -.22, CX = 0, CY = -.005, R = .16, NEIGE = 64;
const flocon = new T.IcosahedronGeometry(.0042, 0), blanc = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .25, roughness: .9 }); flocon.userData.shared = blanc.userData.shared = true;
let nez = null;
/** Gros groin rose du globe : tourné d'un bloc, avec les mêmes déformations molles que les vrais cochons. */
function groin() {
  if (nez) return nez; const P = [[0, .03], [.052, .028], [.062, .018], [.064, 0], [.066, -.045], [.063, -.054], [.05, -.0575], [.03, -.056], [0, -.055]].map(([r, y]) => new T.Vector2(r, -y)), g = new T.LatheGeometry(P, 40).rotateX(-PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color("#ee9fb0"), b = new T.Color("#6f2034"), q = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = z < -.04 ? Math.min(Math.hypot((x - .021) / .0125, y / .018), Math.hypot((x + .021) / .0125, y / .018)) : 9; q.copy(a).lerp(b, 1 - smooth(.85, 1.15, t)).multiplyScalar(1 - .1 * smooth(0, .03, z)); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute("color", new T.BufferAttribute(c, 3)); g.computeVertexNormals(); g.translate(0, -.015, -.385);
  const M = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), mou = new T.Mesh(g.clone(), M), fixe = new T.Mesh(g, M); groinMou(mou); mou.name = "nez"; fixe.name = "repos"; for (const m of [mou, fixe]) m.geometry.userData.shared = true; M.userData.shared = true; return nez = { mou, fixe };
}
function boule() {
  const g = atelierPack("i_globe"), E = nouvelEtat("i_boule"), N = groin(), m = N.mou.clone(), f = N.fixe.clone(); m.morphTargetInfluences = [0, 0, 0]; m.visible = false; m.castShadow = f.castShadow = true; g.add(m, f); E.nez = m; E.repos = f; g.userData.at = "back"; g.userData.cochon = E;
  const L = new T.InstancedMesh(flocon, blanc, NEIGE), p = new Float32Array(NEIGE * 3), v = new Float32Array(NEIGE * 3), M4 = new T.Matrix4(), rale = atelierPack("i_raleur"); L.frustumCulled = false; rale.visible = false; rale.position.set(.035, -.12, MUR - .1); g.add(L, rale); E.details.push(L);
  const sol = (x, z) => -.155 + .054 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / .0225)), ecris = () => { for (let i = 0; i < NEIGE; i++) L.setMatrixAt(i, M4.setPosition(CX + p[i * 3], p[i * 3 + 1], MUR + p[i * 3 + 2])); L.instanceMatrix.needsUpdate = true; };
  for (let i = 0; i < NEIGE; i++) { const a = rnd(i) * TAU, r = Math.sqrt(rnd(i + 90)) * .135; p[i * 3] = cos(a) * r; p[i * 3 + 2] = sin(a) * r; p[i * 3 + 1] = sol(p[i * 3], p[i * 3 + 2]); } ecris();
  let vif = 0, colere = -99;
  /** F : force ressentie dans le repère du sac. Les flocons s'envolent quand ça secoue, puis retombent doucement. */
  E.suite = (F, dt, t) => {
    const s = Math.hypot(F.x, F.y, F.z); if (s > 7) vif = Math.min(3.5, vif + s * dt * .55); if (vif > 3.2 && t - colere > 14) colere = t; // trop secoué : un habitant sort râler
    const k = t - colere; rale.visible = k < 3; if (k < 3) { const h = clamp(k * 5) * clamp((3 - k) * 5); rale.position.y = -.17 + .05 * h; rale.rotation.z = .3 * sin(t * 17) * h; }
    if (vif <= 0) return; vif -= dt * .55; dt = Math.min(dt, .033); const fin = Math.exp(-2.1 * dt);
    for (let i = 0; i < NEIGE; i++) { const j = i * 3, e = .5 + rnd(i) * .7; v[j] = (v[j] - F.x * .055 * e * dt + .11 * sin(t * 2.3 + i * 1.7) * dt * Math.min(1, vif)) * fin; v[j + 1] = (v[j + 1] + (Math.min(7, Math.abs(F.y) + s * .35) * .1 * e - .075) * dt) * fin; v[j + 2] = (v[j + 2] - F.z * .055 * e * dt + .11 * cos(t * 2 + i * 2.3) * dt * Math.min(1, vif)) * fin;
      let x = p[j] + v[j] * dt, y = p[j + 1] + v[j + 1] * dt, z = p[j + 2] + v[j + 2] * dt; const b = y - CY, d = Math.hypot(x, b, z); if (d > R) { const q = R / d; x *= q; y = CY + b * q; z *= q; v[j] *= .5; v[j + 1] *= .3; v[j + 2] *= .5; } const h = sol(x, z); if (y < h) { y = h; v[j] = v[j + 1] = v[j + 2] = 0; } p[j] = x; p[j + 1] = y; p[j + 2] = z; }
    ecris();
  };
  g.userData.fini = () => L.dispose(); return g;
}
function couvee() {
  const g = fabriqueCochon("cochon_trauma"), nid = atelierPack("i_nid"), oeuf = atelierPack("i_oeuf"); nid.position.set(.022, -.232, -.2); oeuf.position.set(.165, -.235, -.33); g.add(nid, oeuf);
  g.userData.cochon.suite = (F, dt, t) => { const k = t % 6.5, a = k < 1.1 ? sin(k * 26) * sin(k / 1.1 * PI) * .16 : 0; oeuf.rotation.z = a - F.x * .008; oeuf.rotation.x = -a * .4; }; // il bouge là-dedans
  return g;
}
function pigeon() { // il emménage petit à petit pendant la partie ; au salon, tout est déjà déballé
  const g = atelierPack("i_pigeon"), L = [[35, atelierPack("i_pigeon_fleurs")], [80, atelierPack("i_pigeon_boite")]], t0 = performance.now(); g.userData.at = "back"; for (const [, o] of L) { o.visible = false; g.add(o); }
  g.userData.suit = c => { const t = c.isLobbyModel ? 1e9 : (performance.now() - t0) / 1000; for (const [s, o] of L) o.visible = t > s; }; return g;
}
export const SACS_IDEES = { i_pigeon: pigeon, i_couvee: couvee, i_boule: boule };
