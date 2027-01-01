// Salon et parties séparés, menus préparés pendant l'écran de chargement.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const lit = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\r\n/g, "\n"), main = lit("public/js/main.js");
test("En partie, le salon caché ne fabrique et ne redessine rien", () => {
  assert.match(main, /function syncLobbyMembers\(\) \{\n  if \(!lobby \|\| state === "game"\) return;/);
  assert.match(main, /if \(state === "game" && !panelOpen\(\)\) return;/);
  assert.match(main, /setInterval\(\(\) => \{ if \(state === "lobby" && !\$\("tab-shop"\)/);
});
test("De retour au salon : portée de la caméra rendue, amis et cartes remis en ordre", () => {
  const enter = main.slice(main.indexOf("function enterLobby()"), main.indexOf("function enterLobby()") + 1800);
  assert.match(enter, /camera\.far = CAM_FAR/); assert.match(enter, /syncLobbyMembers\(\)/); assert.match(enter, /refreshFriends\(\)/); assert.match(main, /releaseWorld\(\); trimMaps\(\);/);
});
test("Répétition des menus : muette, invisible, bornée, et elle ne marque rien comme vu", () => {
  const f = main.slice(main.indexOf("async function rehearseMenus("), main.indexOf("const RAR_COL = {")), fin = f.slice(f.indexOf("} finally {"));
  assert.match(f, /ram < 4/); assert.match(f, /performance\.now\(\) < end/); assert.match(f, /audio\.quiet = true/);
  for (const x of [/audio\.quiet = false/, /classList\.remove\("rehearse"\)/, /inert = false/, /localStorage\.setItem\(k, old\[i\]\)/]) assert.match(fin, x);
  assert.match(lit("public/js/audio.js"), /if \(this\.quiet \|\| !this\.ctx/);
});
test("Pastilles des revêtements : gardées sur le disque, repeintes dès qu'un fichier de motifs change, jamais vides", () => {
  const items = lit("public/js/items.js"), build = lit("tools/build-client.js"), liste = build.slice(build.indexOf("const portrait = ["), build.indexOf("const art = ["));
  for (const f of ["public/js/items.js", "public/js/sugarAtelierMotifs.js", 'readdirSync(path.join(ROOT, "public/js/vague3"))']) assert.ok(liste.includes(f), f + " compte dans l'empreinte");
  assert.match(items, /disk\.art !== SWATCH_ART/); assert.match(items, /filter\(\(\[, css\]\) => css !== rien\)/); assert.match(items, /COAT_DEF\[id\] && typeof css === "string" && !coatCss\.has\(id\)/);
  assert.ok(main.indexOf("loadCoatSwatches();\n") < main.indexOf("await rehearseMenus("), "relues avant la répétition");
});
test("Répétition des menus : les arrivées animées sont menées à leur fin, jamais attendues", () => {
  const f = main.slice(main.indexOf("async function rehearseMenus("), main.indexOf("const RAR_COL = {"));
  assert.match(f, /getAnimations\(\{ subtree: true \}\)\) try \{ a\.finish\(\); \} catch \{\}/); assert.doesNotMatch(f, /setTimeout\(r, steps\[i\]\[2\]\)/);
});
