// Objets d'emote posés au sol : ils se posent sur le sol qu'on voit (public/js/solVisible.js).
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), V = require("../shared/vie.js");
const src = fs.readFileSync(path.join(__dirname, "../public/js/solVisible.js"), "utf8"), charge = import("data:text/javascript;charset=utf-8," + encodeURIComponent(src));
const carte = id => require("../shared/fixtures")(require("../shared/panes")(V.deplie(JSON.parse(fs.readFileSync(path.join(__dirname, "../public/data/maps", id + ".json"), "utf8")))));
const boite = (x0, z0, x1, z1, bas, haut, plus) => ({ min: [x0, bas, z0], max: [x1, haut, z1], look: "paint", ...plus });
const pres = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} au lieu de ${b}`);
const TAPIS = [-.71, .71, -1.32, 1.58];

test("hauteur du sol visible : piste, bord, étage, boîte solide", async () => {
  const { releveSol, solVisible, solSous } = await charge;
  const map = { boxes: [boite(20, 0, 30, 10, 0, .02), boite(20, 20, 30, 30, 3, 3.2), boite(60, 0, 70, 10, 0, .7)],
    decor: [boite(0, 0, 10, 40, 0, .015), boite(4.9, 0, 5.1, 40, .015, .032), boite(21, 21, 29, 29, 3.2, 3.216), boite(40, 0, 50, 10, 0, .1), boite(40, 20, 50, 30, 0, .02, { look: "glowPool" }), boite(61, 1, 69, 9, .7, .72), { type: "cyl", x: 80, z: 5, r: 2, y0: 0, y1: .03, look: "paint" }, boite(90, 0, 90.2, .2, 0, .06)] };
  const scene = { userData: { sol: releveSol(map) } }, perso = (x, y, z, a = 0) => ({ root: { parent: scene, position: { x, y, z }, rotation: { y: a } } }), tapis = (...p) => solSous(perso(...p), ...TAPIS);
  pres(tapis(2, 0, 20), .015); pres(tapis(4.5, 0, 20), .032);
  // à cheval sur le bord : la piste compte dès que le tapis la touche, dans le bon sens
  pres(tapis(11, 0, 20), 0); pres(tapis(11, 0, 20, -Math.PI / 2), .015); pres(tapis(11, 0, 20, Math.PI / 2), .015); pres(tapis(11.4, 0, 20, Math.PI / 2), 0);
  // debout sur la boîte solide : rien ; à l'étage : la moquette de l'étage, pas celle du dessous
  pres(tapis(25, .02, 5), 0); pres(tapis(25, 3.2, 25), .016); pres(tapis(25, 0, 25), 0); pres(tapis(65, .7, 5), .02);
  // au-delà de 8 cm : seulement si on a les pieds dedans
  pres(tapis(45, 0, 5), .1); pres(tapis(39, 0, 5, Math.PI / 2), 0);
  // une lumière au sol ne cache rien, un petit plot ne soulève rien, un disque est rond
  pres(tapis(45, 0, 25), 0); pres(tapis(90, 0, 0), 0); pres(solVisible(scene, 81.5, 0, 6.5), 0); pres(solVisible(scene, 81.5, 0, 6.5, .2), .03);
  // sans carte (salon, casier, aperçus) : 0
  assert.equal(solVisible({ userData: {} }, 2, 0, 20, 1), 0); assert.equal(solSous({ root: { parent: null, position: { x: 2, y: 0, z: 20 }, rotation: { y: 0 } } }, ...TAPIS), 0);
});

test("vraies cartes : la piste d'Aéropostale dépasse, la chaussée de la Ville et le sol du Mall non", async () => {
  const { releveSol, solVisible } = await charge, sol = id => ({ userData: { sol: releveSol(carte(id)) } });
  pres(solVisible(sol("aeropostale"), 17.5, 0, -12.5, .3), .015); pres(solVisible(sol("harbor"), 52.3, 0, 41.5, .3), .05);
  pres(solVisible(sol("city"), 6.3, 0, 2.1, 1), 0); pres(solVisible(sol("mall"), 1.1, .02, -9.6, 1), 0);
});
