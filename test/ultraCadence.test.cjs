const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");

// La ligne du jeu qui décide si la foule et la carte avancent dans cette image (public/js/game.js, update).
const source = fs.readFileSync(path.join(__dirname, "../public/js/game.js"), "utf8"), ligne = source.match(/^ *const pas = \(this\.pasFoule.*$/m)?.[0];
const image = new Function("dt", ligne + " return { pas, lent };");

test("Ultra performance : la foule avance 480 fois par seconde au plus, sans perdre une seconde", () => {
  const jeu = { slowAnims: true, warmSteps: 0 }; let temps = 0, foule = 0, n = 0;
  for (let i = 0; i < 20000; i++) { const dt = 1 / (2500 + 1500 * Math.sin(i)), r = image.call(jeu, dt); temps += dt; assert.equal(jeu.foule, !r.lent); if (!r.lent) { assert.ok(r.pas >= 1 / 480 && r.pas < 1 / 480 + dt); foule += r.pas; n++; } }
  assert.ok(Math.abs(temps - foule) < 1 / 480 + 1e-9, "le temps est entier"); assert.ok(n / temps <= 480 && n / temps > 350, "plus souvent que l'écran ne se rafraîchit : " + n / temps);
});

test("Ultra performance : réglages changés ou habitant qui entre, l'image suivante fait tout ; dans le train, le paysage avance à chaque image", () => {
  const jeu = { slowAnims: true, warmSteps: 0 }; assert.equal(image.call(jeu, 3e-4).lent, true);
  jeu.pleine = true; assert.deepEqual(image.call(jeu, 3e-4), { pas: 6e-4, lent: false }); assert.equal(image.call(jeu, 3e-4).lent, true, "une seule fois");
  for (const [morceau, nom] of [[/setGraphics\(\) \{[\s\S]{0,900}?this\.pleine = true;/, "réglages"], [/npcs\.onAdd\([\s\S]{0,1600}?this\.pleine = true;/, "habitant"]]) assert.match(source, morceau, nom);
  const train = { slowAnims: true, warmSteps: 0, world: { map: { theme: { scroll: { speed: 26 } } } } }; for (let i = 0; i < 20; i++) assert.deepEqual(image.call(train, 3e-4), { pas: 3e-4, lent: false });
});

test("Ailleurs, et quand il le faut, rien n'est sauté : chaque image reçoit exactement sa durée", () => {
  for (const jeu of [{ slowAnims: false, warmSteps: 0 }, { slowAnims: true, warmSteps: 3 }, { slowAnims: true, warmSteps: 0, npcTenu: true }]) for (let i = 1; i < 500; i++) { const dt = i * 1e-5; assert.deepEqual(image.call(jeu, dt), { pas: dt, lent: false }); }
  // sous 480 images par seconde, l'Ultra ne saute rien non plus
  const jeu = { slowAnims: true, warmSteps: 0 }; for (let i = 0; i < 50; i++) assert.deepEqual(image.call(jeu, 1 / 300), { pas: 1 / 300, lent: false });
  // de retour dans un autre mode, le temps mis de côté est rendu une fois
  image.call(jeu, 1e-3); jeu.slowAnims = false; assert.deepEqual(image.call(jeu, 1e-3), { pas: 2e-3, lent: false }); assert.deepEqual(image.call(jeu, 1e-3), { pas: 1e-3, lent: false });
});
