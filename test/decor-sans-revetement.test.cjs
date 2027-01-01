const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
test("Les objets pris au décor ne reçoivent jamais le revêtement du joueur", () => {
  const perso = fs.readFileSync(path.join(__dirname, "../public/js/character.js"), "utf8"), fixes = fs.readFileSync(path.join(__dirname, "../shared/fixtures.js"), "utf8");
  const liste = perso.match(/const DECOR = new Set\(\[([^\]]+)\]\)/); assert.ok(liste);
  const decor = liste[1].split(",").map(x => x.trim().replace(/"/g, ""));
  for (const k of fixes.match(/for\(const k of \[([^\]]+)\]\)/)[1].split(",").map(x => x.replace(/"/g, "").trim())) assert.ok(decor.includes(k), k);
  assert.match(perso, /DECOR\.has\(this\.weapon\)\) this\.coat = null/);
});
