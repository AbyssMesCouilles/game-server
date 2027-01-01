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
  assert.match(items, /disk\.art !== SWATCH_ART/); assert.match(items, /COAT_DEF\[id\] && typeof css === "string"/);
  assert.ok(main.indexOf("loadCoatSwatches();\n") < main.indexOf("await rehearseMenus("), "relues avant la répétition");
});
test("Pastilles : ni toile vide (128 ou 256 points), ni texte peint sans sa police ne partent sur le disque ; les relues y restent", async () => {
  const s = lit("public/js/items.js"), code = s.slice(s.indexOf("const coatCanvas = new Map();"), s.indexOf("const coatMaps = new Map();")).replaceAll("export ", "");
  const essai = async (taille, police, disque = null) => {
    const ecrits = [], attente = [], D = ["atelier", ["#fff"]], toile = (l, plein) => ({ width: l, height: l, toDataURL() { return `data:${this.width}:${plein ? "motif" : "vide"}`; } }), Rajdhani = { family: '"Rajdhani"', weight: "700" };
    const fonts = { *[Symbol.iterator]() { if (police !== "jamais déclarée") yield Rajdhani; }, check: () => police !== "en route" };
    const [css, relit] = new Function("__PORTRAITS__", "COAT_DEF", "atelierMotif", "cacheGet", "cachePut", "document", "window", "setTimeout", code + "\nreturn [coatSwatchCss, loadCoatSwatches];")(
      "empreinte", { bon: D, perdu: D, s1_fuselage: D, ancien: D }, id => toile(taille, id !== "perdu"), async () => disque, async (m, k, v) => { ecrits.push(v.list.map(x => x[0])); }, { createElement: () => toile(0, false), fonts }, { requestIdleCallback: g => attente.push(g) }, g => attente.push(g));
    await relit(); for (const id of ["bon", "perdu", "s1_fuselage"]) assert.ok(css(id)); while (attente.length) { attente.shift()(); await null; }
    assert.equal(ecrits.length, 1, "une seule écriture"); return ecrits[0];
  };
  for (const taille of [128, 256]) assert.deepEqual(await essai(taille, "là"), ["bon", "s1_fuselage"]);
  assert.deepEqual(await essai(256, "en route"), ["bon"]); assert.deepEqual(await essai(256, "jamais déclarée"), ["bon"]);
  assert.deepEqual(await essai(256, "là", { art: "empreinte", list: [["ancien", "url(x)"], ["inconnu", "url(y)"]] }), ["ancien", "bon", "s1_fuselage"]);
  assert.deepEqual(await essai(256, "là", { art: "autre", list: [["ancien", "url(x)"]] }), ["bon", "s1_fuselage"], "motifs changés : rien n'est repris");
});
test("Motifs de la vague 3 : tous peints d'avance, au salon ou derrière le chargement, jamais à la première arme vue", () => {
  const nettete = lit("public/js/sugarAtelierMotifs.js").match(/mat\.map\.anisotropy = (\d)/)[1]; assert.match(lit("public/js/items.js"), new RegExp(`"atelier"\\) map\\.anisotropy = ${nettete};`), "même netteté qu'une arme déjà posée : le réglage ne compte plus après l'envoi");
  const w = lit("public/js/warmup.js"), C = JSON.parse(lit("shared/coats.json")), vague = C.filter(c => c.wave).map(c => c.id), longs = JSON.parse(w.match(/MOTIFS_LONGS = (\[[^\]]+\])/)[1]);
  assert.ok(vague.length >= 30 && longs.every(id => vague.includes(id)));
  assert.match(w, /steps\.push\(images, \.\.\.COATS\.filter\(c => c\.wave && !MOTIFS_LONGS\.includes\(c\.id\)\)\.map\(c => \(\) => motif\(c\.id\)\)\);/); assert.match(w, /if \(c\.wave\) continue;/, "les autres passent par le gardien");
  assert.match(w, /const motif = id => \{ const t = coatMap\(id\); if \(t\) lourdes\.push\(t\);/);
});
test("Répétition des menus : les arrivées animées sont menées à leur fin, jamais attendues", () => {
  const f = main.slice(main.indexOf("async function rehearseMenus("), main.indexOf("const RAR_COL = {"));
  assert.match(f, /getAnimations\(\{ subtree: true \}\)\) try \{ a\.finish\(\); \} catch \{\}/); assert.doesNotMatch(f, /setTimeout\(r, steps\[i\]\[2\]\)/);
});
test("Répétition des menus : seules les images visibles sont attendues, toutes sont demandées, et l'attente reste bornée", async () => {
  const f = main.slice(main.indexOf("  const shown = list =>"), main.indexOf("  const steps = tabs.map(")), image = (o, d) => ({ src: "x", offsetParent: {}, loading: "lazy", complete: false, asked: 0, decode() { this.asked++; return d; }, ...o });
  class Oeil { constructor(f) { this.f = f; this.L = []; } observe(i) { if (!this.L.length) setTimeout(() => this.f(this.L.map(target => ({ target, isIntersecting: !!target.vue }))), 5); this.L.push(i); } disconnect() {} }
  const seen = new Function("IntersectionObserver", "frame", f + "return seen;")(Oeil, async () => {}), jamais = new Promise(() => {}), duree = async L => { const t = performance.now(); await seen({ querySelectorAll: () => L }); return performance.now() - t; };
  let prete = false; const visible = image({ vue: true }, new Promise(r => setTimeout(() => { prete = true; r(); }, 40))), plusBas = image({}, jamais), cassee = image({ loading: "eager", complete: true }, Promise.reject(new Error("image cassée")));
  const t = await duree([visible, plusBas, cassee]); assert.ok(prete, "l'image visible est décodée avant la suite"); assert.ok(t < 200, "l'image plus bas n'est pas attendue : " + t); assert.equal(plusBas.asked, 1);
  assert.ok(await duree([image({ vue: true }, jamais)]) >= 200, "une image visible qui n'arrive pas : attente bornée"); assert.ok(await duree([]) < 100);
});
test("Lancement : menus répétés pendant les shaders, mais ni image 3D avant eux, ni bouton Jouer sans eux", () => {
  const l = main.slice(main.indexOf("  const t0 = performance.now(), allReady = Promise.all("), main.indexOf('  show("splashBtn");\n')), f = main.slice(main.indexOf("async function rehearseMenus("), main.indexOf("const RAR_COL = {"));
  assert.match(l, /\]\)\.catch\(\(\) => \{\}\), atMost = .*shaders = atMost\(allReady, 3000\);/); assert.match(l, /await prepareMenu\(\); await Promise\.race\(\[shaders, keeperBuilt\]\); const waited = performance\.now\(\) - t0; await rehearseMenus\(.*0, shaders\); await shaders;\n/);
  assert.match(l, /if \(state === "splash" && !\(settings\.perfMode && settings\.ultraPerf\)\) \{ await atMost\(allReady, Math\.min\(3000 - waited, t0 \+ 3000 \+ rehearsalTime\(\) - performance\.now\(\)\)\); sendHeavy\(renderer\); await Promise\.all\(\[layoutPanels\(\), lobbyDrawn\(\)\]\); \}/, "shaders en retard, images longues et premières images du salon : avant le bouton");
  assert.match(f, /let end = shaders \? Infinity : limit\(\); shaders\?\.then\(\(\) => \{ end = limit\(\); \}\);/, "la limite ne court qu'une fois les shaders prêts");
  assert.match(l, /\n  \}\n  await shaders;\n  launchStep\(/, "attendus aussi sans compte ou après une erreur");
  assert.match(f, /if \(shaders\) shaders\.then\(draw\); else draw\(\);/); assert.equal(f.split("driveFrames()").length, 2);
});
test("Lancement : les images longues à peindre partent avant le bouton Jouer, une seule fois, jamais si leur gardien n'est pas prêt", () => {
  const w = lit("public/js/warmup.js"), f = w.slice(w.indexOf("export function sendHeavy("), w.indexOf("/** Une étape en retard par appel."));
  const essai = (keeper, arret, next) => { const env = { keeper, arret, next, envoyees: [] }, P = w.slice(w.indexOf("export function prepareRest("), w.indexOf("\n", w.indexOf("export function prepareRest("))); new Function("E", "globalThis", `let { keeper, arret, next } = E, coeur = 2; const lourdes = [], steps = [0, 0, () => lourdes.push("a", "b")]; ${f.replace("export ", "")} ${P.replace("export ", "")} sendHeavy({ initTexture: t => E.envoyees.push(t) }); sendHeavy({ initTexture: t => E.envoyees.push(t) }); E.next = next;`)(env, {}); return env; };
  assert.deepEqual(essai({}, false, 2), { keeper: {}, arret: false, next: 3, envoyees: ["a", "b"] }); assert.deepEqual(essai(null, false, 2).envoyees, []); assert.equal(essai({}, true, 2).next, 2); assert.equal(essai({}, false, 5).next, 5);
});
test("Lancement : avant le bouton, le salon est dessiné deux fois et la carte graphique a fini ; attente bornée, réglages de la scène rendus", async () => {
  const f = main.slice(main.indexOf("async function lobbyDrawn("), main.indexOf("/** Pendant l'écran de chargement : chaque menu"));
  const essai = async (framesOn, dessine, pret) => { const avant = () => {}, scene = { onAfterRender: avant }, t0 = performance.now(), J = { fences: 0, images: 0 };
    const gl = { TIMEOUT_EXPIRED: 1, SYNC_GPU_COMMANDS_COMPLETE: 2, flush() {}, fenceSync: () => ({ t: performance.now(), n: ++J.fences }), clientWaitSync: s => pret && performance.now() - s.t > 30 ? 0 : 1, deleteSync() { J.fences--; } };
    const boucle = dessine && setInterval(() => { J.images++; scene.onAfterRender(); }, 20);
    await new Function("framesOn", "lobby", "renderer", f + "return lobbyDrawn;")(framesOn, { scene }, { getContext: () => gl })(); clearInterval(boucle);
    assert.equal(scene.onAfterRender, avant); assert.equal(J.fences, 0); return { ms: performance.now() - t0, images: J.images }; };
  const bon = await essai(true, true, true); assert.ok(bon.images >= 2 && bon.ms >= 60, JSON.stringify(bon));
  for (const r of [await essai(true, false, true), await essai(true, true, false)]) assert.ok(r.ms >= 395 && r.ms < 900, "bornée à 0,4 s : " + r.ms);
  assert.ok((await essai(false, false, false)).ms < 200, "salon pas encore lancé : aucune attente");
});
