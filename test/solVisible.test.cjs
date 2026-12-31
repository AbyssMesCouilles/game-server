// Objets d'emote posés au sol : ils se posent sur le sol qu'on voit (public/js/solVisible.js).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), V = require("../shared/vie.js");
const src = fs.readFileSync(path.join(__dirname, "../public/js/solVisible.js"), "utf8"), charge = import("data:text/javascript;charset=utf-8," + encodeURIComponent(src));
const carte = id => require("../shared/fixtures")(require("../shared/panes")(V.deplie(JSON.parse(fs.readFileSync(path.join(__dirname, "../public/data/maps", id + ".json"), "utf8")))));
const boite = (x0, z0, x1, z1, bas, haut, plus) => ({ min: [x0, bas, z0], max: [x1, haut, z1], look: "paint", ...plus });
const pres = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} au lieu de ${b}`);
/** Un personnage debout en x, y, z, tourné de a. */
const perso = (scene, x, y, z, a = 0) => ({ root: { parent: scene, position: { x, y, z }, rotation: { y: a } } });

test("hauteur du sol visible : piste, bord, étage, boîte solide", async () => {
  const { releveSol, solVisible, solSous, relief } = await charge;
  const map = { boxes: [boite(20, 0, 30, 10, 0, .02), boite(20, 20, 30, 30, 3, 3.2), boite(60, 0, 70, 10, 0, .7), boite(100, 0, 101.4, .7, .08, 1.2)],
    decor: [boite(0, 0, 10, 40, 0, .015), boite(4.9, 0, 5.1, 40, .015, .032), boite(21, 21, 29, 29, 3.2, 3.216), boite(40, 0, 50, 10, 0, .1), boite(40, 20, 50, 30, 0, .02, { look: "glowPool" }), boite(61, 1, 69, 9, .7, .72), { type: "cyl", x: 80, z: 5, r: 2, y0: 0, y1: .03, look: "paint" }, boite(90, 0, 90.2, .2, 0, .06),
      boite(100, 0, 101.46, .76, 0, .08), boite(110, 0, 110.09, 30, 0, .017), boite(120, 0, 120.37, 2, 0, .041), boite(130, 0, 130.8, 1.75, 0, .12), boite(140, 0, 140.03, 9, 0, .06)] };
  const scene = { userData: { sol: releveSol(map) } }, tapis = (...p) => relief(perso(scene, ...p), -.43, .43, -1.25, 1.45, 8, 20);
  const plat = (R, h) => { assert.equal(R.bosse, false); pres(R.h, h); pres(R.dessus(.2, .3), h); };
  plat(tapis(2, 0, 20), .015); plat(tapis(15, 0, 20), 0); pres(tapis(4.5, 0, 20).h, .032);
  // à cheval sur le bord : la toile est haute sur la piste et redescend sur le sol nu, dans le bon sens
  const R = tapis(10, 0, 20, Math.PI / 2); assert.equal(R.bosse, true); pres(R.dessus(0, -1), .015); pres(R.dessus(0, 1), 0); pres(R.pres(0, -1), .015); pres(R.pres(0, 1), 0); plat(tapis(11.6, 0, 20, Math.PI / 2), 0);
  pres(solSous(perso(scene, 10, 0, 20, Math.PI / 2), .6, -.52), .015); pres(solSous(perso(scene, 10, 0, 20, Math.PI / 2), .6, .78), 0);
  // debout sur la boîte solide : rien ; à l'étage : la moquette de l'étage, pas celle du dessous
  plat(tapis(25, .02, 5), 0); plat(tapis(25, 3.2, 25), .016); plat(tapis(25, 0, 25), 0); plat(tapis(65, .7, 5), .02);
  // au-delà de 8 cm : seulement un vrai sol où on a les pieds dedans, jamais une butte étroite
  plat(tapis(45, 0, 5), .1); plat(tapis(39, 0, 5, Math.PI / 2), 0); plat(tapis(130.4, 0, .9), 0);
  // une lumière au sol ne cache rien, un petit plot, une plinthe et le socle d'un meuble ne soulèvent rien, un disque est rond
  plat(tapis(45, 0, 25), 0); plat(tapis(90, 0, 0), 0); plat(tapis(140, 0, 4), 0); plat(tapis(99.8, 0, .4), 0); pres(solVisible(scene, 81.5, 0, 6.5), 0); pres(solVisible(scene, 81.5, 0, 6.5, .2), .03);
  // une bande longue compte, même étroite
  pres(tapis(110, 0, 15, 1).h, .017); pres(tapis(120, 0, 1, 1).h, .041);
  // sans carte (salon, casier, aperçus) : 0
  assert.equal(solVisible({ userData: {} }, 2, 0, 20, 1), 0); plat(relief(perso(null, 2, 0, 20), -1, 1, -1, 1, 9, 9), 0); assert.equal(solSous(perso(null, 2, 0, 20), 0, 0), 0);
});

test("la toile passe au-dessus de tout ce qui dépasse, un objet raide ne pend jamais à plus de 2,5 cm", async () => {
  const { releveSol, solSous, relief, pied } = await charge, scene = { userData: { sol: releveSol({ boxes: [], decor: [boite(0, 0, 10, 10, 0, .06), boite(4, 9.9, 4.37, 14, 0, .04)] }) } };
  for (let i = 0; i < 60; i++) {
    const c = perso(scene, 4 + 1.3 * Math.sin(i * 7), 0, 10 + .9 * Math.cos(i * 5), i), R = relief(c, -.43, .43, -1.25, 1.45, 8, 20);
    for (let k = 0; k < 40; k++) { const x = .43 * Math.sin(k * 3.7), z = .1 + 1.35 * Math.sin(k * 1.9 + 1); assert.ok(R.dessus(x, z) >= solSous(c, x, z, 0) - 1e-6); }
    const h = pied(c, .6, .78, .1); if (h) for (let k = 0; k < 8; k++) assert.ok(h - solSous(c, .6 + .1 * Math.cos(k * .7854), .78 + .1 * Math.sin(k * .7854), 0) < .0251);
  }
});

test("vraies cartes : la piste d'Aéropostale dépasse, la chaussée de la Ville et le sol du Mall non", async () => {
  const { releveSol, solVisible, relief } = await charge, sol = id => ({ userData: { sol: releveSol(carte(id)) } }), ville = sol("city"), boites = sol("conteneur"), tapis = (s, x, z, a) => relief(perso(s, x, 0, z, a), -1.35, 1.35, -1.35, 1.6, 12, 12);
  pres(solVisible(sol("aeropostale"), 17.5, 0, -12.5, .3), .015); pres(solVisible(sol("harbor"), 52.3, 0, 41.5, .3), .05);
  pres(solVisible(ville, 6.3, 0, 2.1, 1), 0); pres(solVisible(sol("mall"), 1.1, .02, -9.6, 1), 0);
  // une borne de soins, un baril : leur socle n'est pas du sol
  pres(tapis(boites, 22.6, 26.5, .51).h, 0); pres(tapis(boites, 24.6, 25.6, 3.29).h, 0); pres(tapis(ville, 72, 64, 4.11).h, 0);
  // les bandes de la Fête foraine et les filets du Casino passent sous la toile
  assert.ok(tapis(sol("funfair"), -4.6, 4.6, .87).h > .04); assert.ok(tapis(sol("casino"), -20.7, 31.8, 4.55).h > .016);
});
