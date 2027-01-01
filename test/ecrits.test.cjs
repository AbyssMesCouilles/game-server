// node --test test/ecrits.test.cjs — écritures de l'interface en partie (public/js/ecrits.js)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const src = readFileSync(require.resolve("../public/js/ecrits.js"), "utf8");
const module_ = import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));

/** Faux élément dans un cadre : le strict nécessaire pour mesurer. */
function jauge(largeur, hauteur, bord, z, left = 0, bottom = hauteur) {
  let lectures = 0;
  Object.assign(globalThis, { innerWidth: 2560, innerHeight: 1440, devicePixelRatio: z, getComputedStyle: () => ({ borderTopWidth: bord + "px", borderLeftWidth: bord + "px" }) });
  const cadre = { getBoundingClientRect: () => { lectures++; return { width: largeur, height: hauteur, left, bottom }; } };
  return { el: { parentElement: cadre }, cadre, lectures: () => lectures };
}

/** Remet l'horloge comme au chargement du jeu. */
const neuve = page => Object.assign(page, { ouverte: true, due: 0, vue: 0, moy: 5, marge: 0 });

test("480 images par seconde ouvertes quand le jeu va plus vite, jamais plus de 3 ms entre deux", async () => {
  const { page, battement } = await module_;
  for (const fps of [620, 1000, 2500, 4700]) {
    neuve(page); let n = 0, der = 0, trou = 0;
    for (let i = 0; i < fps * 11; i++) { const t = 1000 + i * 1000 / fps; battement(t); if (i < fps) { der = t; continue; } if (page.ouverte) { n++; trou = Math.max(trou, t - der); der = t; } }
    assert.ok(Math.abs(n / 10 - 480) < 1, `${fps} images/s : ${n / 10} écritures`);
    assert.ok(trou < 1000 / 480 + 1000 / fps, `${fps} images/s : trou de ${trou} ms`);
  }
});

test("sous 400 images par seconde, aucune image n'est sautée, même à cadence irrégulière ; après un arrêt, pas de rafale", async () => {
  const { page, battement } = await module_;
  for (const fps of [60, 144, 240, 350, 385]) {
    neuve(page); let t = 1000, k = 7;
    for (let i = 0; i < fps * 5; i++) { k = k * 16807 % 2147483647; t += 1000 / fps * (0.8 + 0.4 * k / 2147483647); battement(t); assert.equal(page.ouverte, true, `${fps} images/s, image ${i}`); }
  }
  neuve(page); for (let i = 0; i < 1000; i++) battement(1000 + i * 0.4);
  let n = 0;
  for (let i = 0; i < 250; i++) { battement(9000 + i * 0.4); if (page.ouverte) n++; }
  assert.ok(n <= 50, `${n} images ouvertes en 100 ms`);
});

test("longueur arrondie au point : même bord que la valeur exacte, zéro et plein gardés", async () => {
  const { auPoint } = await module_;
  // la dernière valeur : où commence le cadre, en points d'écran, parfois entre deux points
  for (const [cadre, bord, z, haut, place] of [[260, 0, 1, false, 510], [260, 0, 1, false, 510.5], [260, 0, 1.25, false, 637.5], [58, 2, 1, true, 1418], [58, 1.6, 1.25, true, 872.5], [58, 2, 1.5, true, 1047], [58, 2, 1, true, 700.25], [280, 1, 2, false, 77.75]]) {
    const { el, lectures } = jauge(cadre, cadre, bord, z, place / z, place / z), long = (cadre - 2 * bord) * z, vues = new Set(), pied = haut ? place - bord * z : place + bord * z;
    for (let i = 0; i <= 10000; i++) {
      const v = auPoint(el, i / 100, haut); vues.add(v);
      // le navigateur garde des soixante-quatrièmes de point, arrondis vers le bas, puis cale le bord au point
      const cale = p => { const d = Math.floor(p * 64 + 1e-4) / 64; return haut ? Math.floor(pied - d + 0.5) : Math.max(Math.floor(pied + d + 0.5), d > 1 / 16 ? Math.floor(pied + 0.5) + 1 : 0); };
      assert.ok(v >= 0 && v <= 100);
      assert.equal(cale(v / 100 * long), cale(i / 1e4 * long), `${i / 100} % de ${long}, cadre à ${place}`);
    }
    assert.equal(auPoint(el, 0, haut), 0); assert.equal(auPoint(el, 100, haut), 100);
    assert.ok(vues.size <= long + 160, `${vues.size} valeurs pour ${long} points`); assert.equal(lectures(), 1);
  }
});

test("jauge cachée : valeur exacte, quatre mesures par seconde au plus, et une nouvelle quand elle se montre ou que la fenêtre change", async t => {
  const { auPoint } = await module_;
  let T = 1000; t.mock.method(performance, "now", () => T);
  const J = jauge(0, 0, 0, 1);
  for (let i = 0; i < 1000; i++) { assert.equal(auPoint(J.el, 33.3), 33.3); T++; }
  assert.equal(J.lectures(), 4);
  J.cadre.getBoundingClientRect = () => ({ width: 100, height: 10, left: 0, bottom: 10 });
  assert.equal(auPoint(J.el, 33.3), 33);
  J.cadre.getBoundingClientRect = () => ({ width: 200, height: 10, left: 0, bottom: 10 }); globalThis.innerWidth = 1920;
  assert.equal(auPoint(J.el, 33.3), 33.5);
});

test("un style n'est écrit que s'il change", async () => {
  const { style } = await module_;
  const faits = [], el = { style: { setProperty: (k, v) => faits.push(k + "=" + v) } };
  for (const v of ["0.10", "0.10", "0.20", "0.20", "0.10"]) style(el, "opacity", v);
  style(el, "--k", "0.10");
  assert.deepEqual(faits, ["opacity=0.10", "opacity=0.20", "opacity=0.10", "--k=0.10"]);
});
