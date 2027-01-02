// Troisième vague de cosmétiques (Saison 1) : cent objets, déclarés d'un coup, puis fabriqués lot par lot dans public/js/vague3/.
//   node --test --test-force-exit test/vague3.test.cjs              tout ce qui doit toujours être vrai ; les lots pas encore finis sont comptés « à faire »
//   LOT=sacs-a node --test --test-force-exit test/vague3.test.cjs   un seul lot, contrôle complet : vert quand le lot est fini
//   LOT=tout node --test --test-force-exit test/vague3.test.cjs     tous les lots, contrôle complet (à la fin de la vague)
// La référence est test/vague3.plan.json : chaque objet, son lot, son nom, sa rareté et sa façon de s'obtenir.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), os = require("node:os"), { pathToFileURL } = require("node:url");
delete process.env.DATABASE_URL; process.env.ACCOUNTS_FILE = path.join(__dirname, "nonexistent", "test-accounts.json");
const R = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(R, f), "utf8").replace(/\r\n/g, "\n"), pub = f => path.join(R, "public", f);
const PLAN = require("./vague3.plan.json"), SHOP = require("../shared/shop.json"), PASS = require("../shared/pass"), PROG = require("../shared/progression.json"), COL = require("../shared/collections");
const CO = require("../shared/cosmetics.js"), BASE = require("../shared/profile.json"), PROFIL = require("../public/js/vague3/profil.json"), shop = require("../src/shop");
const CLES = Object.keys(PLAN.lots), LOT = process.env.LOT || "";
if (LOT && LOT !== "tout" && !PLAN.lots[LOT]) throw Error(`LOT=${LOT} : lot inconnu. Lots : ${CLES.join(", ")}, ou « tout ».`);
/** Lot regardé par ce lancement, et lot dont on exige qu'il soit fini. */
const vu = lot => !LOT || LOT === "tout" || LOT === lot, exige = lot => LOT === "tout" || LOT === lot;
const OBJ = CLES.flatMap(lot => PLAN.lots[lot].objets.map(o => ({ ...o, lot, fichier: PLAN.lots[lot].fichier }))), key = x => x.type + ":" + x.id, de = t => OBJ.filter(o => o.type === t);
const S1 = PASS.byId(1), DAY = 86400000, RAR_COL = { easy: "#4fd18b", medium: "#46b6ff", hard: "#a26bff", epic: "#ffa040", super: "#ffe600" };
const REWARD = { skin: "skin ", bag: "sac ", coat: "revêtement ", banner: "bannière ", tag: "tag ", loading: "écran ", emote: "emote ", pose: "pose de salon ", killfx: "effet d’élimination ", trail: "traînée de jetpack " };

// ---------- Lecture des lots : le texte sans ses commentaires (ils citent des exemples), découpé table par table ----------
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const code = f => read(f).split("\n").filter(l => !/^\s*(\/\/|\/\*\*| \*)/.test(l)).join("\n");
const TABLES = {};
function tables(f) {
  if (TABLES[f]) return TABLES[f];
  const s = code(f), cuts = [...s.matchAll(/^export const (\w+)\s*=/gm)], out = { tout: s };
  cuts.forEach((m, i) => { out[m[1]] = s.slice(m.index, cuts[i + 1]?.index ?? s.length); });
  return TABLES[f] = out;
}
/** La table connaît cette clé, sous n'importe quelle forme (gabarit ou vrai objet). */
const cle = (t, id) => new RegExp(`(^|[\\s{,])${id}\\s*[:(]`, "m").test(t || "");
const vraie = (t, forme) => (t || "").includes(forme);
/** Image WebP : taille en points et poids en Ko (null si le fichier manque ou n'est pas du WebP). */
function webp(f) {
  if (!fs.existsSync(f)) return null; const b = fs.readFileSync(f); if (b.length < 30 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return { faux: true };
  const k = b.toString("ascii", 12, 16), n = k === "VP8L" ? b.readUInt32LE(21) : 0;
  const [w, h] = k === "VP8 " ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : k === "VP8L" ? [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1] : [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  return { w, h, ko: b.length / 1024 };
}
/** Vignette attendue : [fichier, largeur, hauteur, poids maximal en Ko]. Revêtements, effets, traînées et tags n'en ont pas. */
const VIGNETTE = { skin: o => [`img/preview/${o.id}.png`, 240, 320, 16], emote: o => [`img/preview/emote-${o.id}.webp`, 192, 192, 10], bag: o => [`img/preview/bag-${o.id}.webp`, 172, 172, 9],
  pose: o => [`img/preview/pose-${o.id}.webp`, 144, 192, 8], loading: o => [`img/preview/${o.id}.jpg`, 1920, 1080, 300], banner: o => o.genre === "img" ? [`img/banners/${o.id}.webp`, 888, 314, 24] : null };
function vignette(o) {
  const v = VIGNETTE[o.type]?.(o); if (!v) return null; const [f, w, h, max] = v, i = webp(pub(f));
  return !i ? `${o.id} : image absente (public/${f})` : i.faux ? `${o.id} : public/${f} n'est pas du WebP` : i.w !== w || i.h !== h ? `${o.id} : public/${f} fait ${i.w} × ${i.h} au lieu de ${w} × ${h}`
    : i.ko > max ? `${o.id} : public/${f} pèse ${i.ko.toFixed(1)} Ko (au plus ${max})` : null;
}

// ---------- Les listes du jeu, telles que le jeu les lit ----------
const pick = (l, type) => l.filter(x => x.wave === 3).map(x => ({ ...x, type }));
const CASIER = ["tenuesA.js", "tenuesB.js", "tenuesC.js", "tenuesD.js", "tenuesE.js"].flatMap(f => [...(tables("public/js/vague3/" + f).CASIER || "").matchAll(/\["(\w+)", "([^"]+)", "(medium|hard|epic|super)", (true|false)\]/g)].map(m => ({ id: m[1], name: m[2], rar: m[3], season: 1, wave: 3, shop: m[4] === "true" })));
const POSES = [...(tables("public/js/vague3/poses.js").POSES || "").matchAll(/\{id:"(\w+)",name:"([^"]+)",season:1,wave:3,(shop|quest):true\}/g)].map(m => ({ id: m[1], name: m[2], season: 1, wave: 3, shop: m[3] === "shop" }));
const EMOTES = ["emotesA.js", "emotesB.js", "emotesC.js"].flatMap(f => [...(tables("public/js/vague3/" + f).EMOTES || "").matchAll(/\{ id: "(\w+)", label: "([^"]+)", icon: "([^"]+)", dur: ([\d.]+), music: true([^}]*)\}/g)].map(m => ({ id: m[1], name: m[2], icon: m[3], dur: +m[4], shop: /\bshop: true\b/.test(m[5]) })));
const LISTES = { bag: require("../shared/backpacks.json"), coat: require("../shared/coats.json"), loading: require("../shared/loadings.json"), banner: [...BASE.banners, ...PROFIL.banners], tag: [...BASE.tags, ...PROFIL.tags], killfx: CO.KILLFX, trail: CO.TRAILS, emote: PROG.emotes };
const VAGUE = [...Object.entries(LISTES).flatMap(([type, l]) => pick(l, type)), ...pick(CASIER, "skin"), ...pick(POSES, "pose")];
const vendus = SHOP.items.filter(i => i.wave === 3), quetes = PROG.quests.filter(q => q.wave === 3), lots = SHOP.bundles.filter(b => b.wave === 3);

// ---------- Le jeu lui-même, chargé une fois (tenues, sacs, motifs, effets, poses, écrans, emotes) ----------
let M, T;
test.before(async () => {
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === "getImageData" || k === "createImageData") ? (a, b, w, h) => ({ data: new Uint8ClampedArray(4 * (w || a) * (h || b)) }) : /Gradient|Pattern/.test(String(k)) ? () => ({ addColorStop() {}, setTransform() {} }) : () => ({ width: 10 }), set: (o, k, v) => (o[k] = v, true) });
  globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, addEventListener() {} }), createElementNS: () => ({ style: {}, addEventListener() {} }) };
  const js = f => JSON.stringify(path.join(R, "public/js", f)), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "vague3-")), "m.mjs");
  await require("esbuild").build({ stdin: { contents: `export * as THREE from "three"; export { SKINS, buildModel } from ${js("skins.js")}; export { LOBBY_IDLES, lobbyPose } from ${js("lobbyPose.js")}; export * as AT from ${js("lobbyAttitudes.js")};
    export { propConnu } from ${js("lobbyProps.js")}; export * as E from ${js("vague3/emotes.js")}; export { atelierMotif } from ${js("sugarAtelierMotifs.js")}; export { V3_MATIERES } from ${js("vague3/motifs.js")};
    export { isAtelierPack, atelierPack, ATELIER_BAG_ICONS } from ${js("sugarAtelierSacs.js")}; import ${js("vague3/particules.js")}; export { sugarKill, sugarJet, SUGAR_TRAILS, sugarTexture } from ${js("sugarAtelierEffets.js")};
    export { ecrans } from ${js("vague3/ecrans.js")};`, resolveDir: R }, bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], outfile: out, logLevel: "error", define: { __PREVIEWS__: "{}" } });
  M = await import(pathToFileURL(out).href); T = M.THREE;
});
const fini = (o, why) => { if (typeof o === "number") assert(Number.isFinite(o), why); else if (o && typeof o === "object") for (const k in o) if (typeof o[k] !== "function") fini(o[k], why + "." + k); };

// ============================== Ce qui doit toujours être vrai, pour toute la vague ==============================
test("cent objets : les quantités du plan, chacun dans la liste de son type, avec son nom et sa rareté", () => {
  const n = t => VAGUE.filter(x => x.type === t).length;
  assert.deepEqual([n("bag"), n("coat"), n("banner"), n("tag"), n("loading"), n("emote"), n("pose"), n("killfx"), n("trail"), n("skin")], [12, 12, 10, 10, 4, 12, 8, 6, 6, 20]);
  assert.equal(OBJ.length, 100); assert.deepEqual(VAGUE.map(key).sort(), OBJ.map(key).sort());
  for (const o of OBJ) {
    const x = VAGUE.find(x => key(x) === key(o)); assert.equal(x.name, o.name, o.id); assert.equal(x.season, 1, o.id); assert.equal(!!x.shop, !!o.shop, "étiquette boutique : " + o.id);
    if (o.type === "bag") assert.equal(x.rar, RAR_COL[o.rar], o.id); else if (o.type !== "emote" && o.type !== "pose") assert.equal(x.rar, o.rar, o.id);
    if (o.type === "emote") { assert.equal(x.quest, true, "sans « quest », l'emote serait offerte à tous : " + o.id); const e = EMOTES.find(e => e.id === o.id); assert(e, "ligne de la liste EMOTES : " + o.id); assert.equal(e.name, o.name); assert.equal(e.shop, !!o.shop, o.id); assert(e.dur >= 7 && e.dur <= 10, o.id + " dure " + e.dur + " s"); }
    if (o.type === "killfx" || o.type === "trail") { assert(x.icon && x.desc, o.id); assert.equal(x.price, o.price, o.id); }
    if (o.type === "tag") { assert(x.icon && x.bg && x.fg, o.id); assert([...x.name].length <= 16, "nom de tag trop long : " + x.name); }
    if (o.type === "banner") assert(x.css || x.img, o.id);
    const c = COL.collection(o.type, o.id); assert.equal(c.label, "Saison 1", o.id); assert.equal(c.name, o.collection, "collection de " + o.id);
  }
});
test("identifiants et noms : uniques dans tout le jeu", () => {
  const poses = [...M.LOBBY_IDLES, { id: "none", name: "Naturelle" }], tout = { ...LISTES, skin: M.SKINS, pose: poses }, ids = new Map();
  for (const [type, l] of Object.entries(tout)) {
    for (const x of l) (ids.get(x.id) || ids.set(x.id, []).get(x.id)).push(type);
  }
  for (const o of OBJ) {
    assert.match(o.id, /^s1_[a-z0-9_]+$/); assert.deepEqual(ids.get(o.id), [o.type], `l'identifiant ${o.id} sert à plusieurs types (la boutique achète par identifiant seul)`);
    assert.equal(tout[o.type].filter(x => x.name === o.name).length, 1, "nom déjà pris : " + o.name);
    assert.equal(OBJ.filter(x => x.name === o.name).length, 1, "nom en double dans la vague : " + o.name);
    assert.equal([...SHOP.items, ...SHOP.weekly].filter(x => x.id === o.id).length, +!!o.shop, "article de boutique : " + o.id);
  }
  for (const q of quetes) assert.equal(PROG.quests.filter(x => x.id === q.id).length, 1, q.id);
  for (const b of lots) assert.equal(SHOP.bundles.filter(x => x.id === b.id || x.name === b.name).length, 1, b.id);
});
test("chaque objet s'obtient d'une seule façon : boutique ou quête, avec sa phrase", () => {
  const S = new Map(vendus.map(i => [key(i), i])), Q = new Map(quetes.map(q => [key(q.reward), q])), STATS = read("src/progression.js");
  assert.equal(S.size, vendus.length); assert.equal(Q.size, quetes.length); assert.equal(S.size + Q.size, 100);
  for (const o of OBJ) {
    const i = S.get(key(o)), q = Q.get(key(o)); assert.equal(+!!i + +!!q, 1, key(o)); assert.equal(!!i, !!o.shop, key(o));
    if (i) { assert.equal(i.name, o.name); assert.equal(i.price, o.price); assert.equal(i.rar, o.rar); assert.equal(i.season, 1); assert.equal(i.desc, o.desc, "phrase de boutique : " + o.id); }
    else { assert.equal(q.id, o.quest); assert.equal(q.reward.name, REWARD[o.type] + o.name); assert.equal(q.reward.desc, o.desc, "phrase : " + o.id); assert(q.n > 0 && q.name && q.desc && q.season === 1); assert(STATS.includes(q.stat.split(".")[0]), q.id + " : statistique inconnue " + q.stat); }
  }
  assert.equal(lots.length, 6);
  for (const b of lots) { assert(b.items.length >= 4 && b.off === 0.3 && b.season === 1, b.id); for (const k of b.items) assert(S.has(k), `${b.id} contient ${k}, qui n'est pas vendu`); }
  // le passe de combat ne donne aucun objet de la vague
  const passe = new Set(PASS.SEASONS.flatMap(s => s.rewards.map(r => r.type + ":" + r.id))); for (const o of OBJ) assert(!passe.has(key(o)), key(o));
});
test("boutique : la vague a ses emplacements, défile en entier de sa sortie à la fin de la saison, jamais en dehors", () => {
  const W3 = shop.WAVE3_START, vus = new Set(), vusLots = new Set(), fois = new Map();
  assert(W3 > S1.start && W3 < S1.end, "date de sortie de la vague");
  for (const now of [S1.start, W3 - 1, S1.end, S1.end + DAY]) { assert(!shop.rotation(now).some(i => i.wave === 3), "article hors période"); assert(!shop.bundles(now).some(b => b.wave === 3), "lot hors période"); }
  for (let now = W3; now < S1.end; now += DAY) {
    const L = shop.rotation(now), mine = L.filter(i => i.wave === 3); assert.equal(new Set(L.map(i => i.id)).size, L.length, "doublon en vitrine");
    assert.equal(mine.length, 11); assert.equal(mine.filter(i => i.type === "skin").length, 2); assert.deepEqual(L.slice(0, 11), mine, "la vague 3 ouvre la vitrine");
    for (const i of mine) { vus.add(key(i)); fois.set(key(i), (fois.get(key(i)) || 0) + 1); assert(i.ends > now && i.ends <= S1.end, i.id); assert.equal(i.debut, now < W3 + 14 * DAY, "étiquette « Nouveau » : " + i.id); assert.equal(new Date(i.ends).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }), "00:00:00"); }
    const B = shop.bundles(now).filter(b => b.wave === 3); assert.equal(B.length, 1); vusLots.add(B[0].id); assert(B[0].items.length >= 4 && B[0].ends > now && B[0].ends <= S1.end && B[0].limited);
  }
  assert.deepEqual([...vus].sort(), vendus.map(key).sort(), "articles jamais passés en vitrine"); assert.equal(vusLots.size, lots.length);
  for (const [k, n] of fois) assert(n >= 2, k + " ne passe qu'une fois en vitrine");
  // le jour de la sortie : la tenue vedette, son lot, et un achat qui marche
  const prog = require("../src/progression"), a = { unlocked: {}, coins: 100000 }; prog.ensure(a);
  const jour = shop.rotation(W3).filter(i => i.wave === 3), lot = shop.bundles(W3).find(b => b.wave === 3);
  assert.equal(shop.buy(a, jour[0].id, W3), null); assert(a.unlocked.skins.includes(jour[0].id)); assert.equal(a.coins, 100000 - jour[0].price);
  const P = shop.bundlePrice(a, lot); assert.equal(P.missing.length, lot.items.length - 1, "le lot du jour contient la tenue vedette, déjà achetée");
  assert.equal(P.price, Math.round(P.full * 0.7 / 10) * 10); assert.equal(shop.buyBundle(a, lot.id, W3).n, P.missing.length); assert.equal(a.coins, 100000 - jour[0].price - P.price);
});
test("le serveur donne chaque objet de la vague, et n'en offre aucun d'office", () => {
  const prog = require("../src/progression"), acc = { unlocked: {} }, liste = { skin: "skins", emote: "emotes", bag: "bags", coat: "coats", banner: "banners", tag: "tags", loading: "loadings", killfx: "killfx", trail: "trails", pose: "poses" }; prog.ensure(acc);
  for (const o of OBJ) { assert(!acc.unlocked[liste[o.type]].includes(o.id), "offert d'office : " + o.id); prog.grant(acc, { type: o.type, id: o.id }); assert(acc.unlocked[liste[o.type]].includes(o.id), key(o)); }
});
test("le jeu est branché sur les lots de la vague", () => {
  const src = f => read("public/js/" + f);
  for (const [f, mots] of Object.entries({ "character.js": ["...V3_EMOTES", "...v3Effects", "v3Pose[id]"], "audio.js": ["v3Music[style](K"], "faces.js": ["...V3_FACES"], "skins.js": ["V3_MODELS", "...V3_SKINS", `import "./vague3/sacs.js"`], "sugarBodies.js": ["V3_COUPES"],
    "items.js": ["Object.assign(COAT_DEF, V3_MATIERES)"], "effects.js": [`import "./vague3/particules.js"`], "loadscreens.js": ["v3Ecrans("], "lobbyPose.js": ["...V3_POSES"], "lobbyAttitudes.js": ["v3Attitudes(", "v3Variantes("], "lobbyProps.js": ["v3Objets("], "profile.js": ["./vague3/profil.json"] }))
    for (const w of mots) assert(src(f).includes(w), `${f} : ${w}`);
  assert(read("tools/build-client.js").includes("public/js/vague3"), "empreinte des portraits");
});
test("chaque objet a sa place dans le fichier de son lot, et rien d'autre n'y est déclaré", () => {
  const MANQUE = [];
  for (const lot of CLES.filter(vu)) {
    const f = PLAN.lots[lot].fichier, objets = PLAN.lots[lot].objets, il = (ok, quoi) => { if (!ok) MANQUE.push(`${lot} : ${quoi}`); };
    if (lot === "profil") { il(PROFIL.banners.length === 10 && PROFIL.tags.length === 10, "dix bannières et dix tags"); continue; }
    const t = tables(f), connus = new Set(objets.map(o => o.id));
    for (const m of t.tout.matchAll(/^  (s1_\w+)\s*[:(]/gm)) il(connus.has(m[1]), `${m[1]} n'est pas un objet de ce lot`);
    for (const o of objets) {
      const need = { skin: ["FICHES", "COUPES", "ATTITUDES"], emote: ["POSES", "FACES", "EFFETS", "MUSIQUES"], bag: ["SACS", "ICONES"], coat: ["MOTIFS", "MATIERES"], pose: ["attitudes"], killfx: ["EFFETS"], trail: ["TRAINEES"], loading: ["ecrans"] }[o.type];
      for (const n of need) il(cle(t[n], o.id), `${o.id} absent de ${n}`);
      if (o.type === "skin") il(vraie(t.CASIER, `["${o.id}", "${o.name}", "${o.rar}", ${!!o.shop}]`), `ligne du casier de ${o.id} modifiée`);
      if (o.type === "pose") il(vraie(t.POSES, `{id:"${o.id}",name:"${o.name}",season:1,wave:3,${o.shop ? "shop" : "quest"}:true}`), `ligne de la liste de ${o.id} modifiée`);
      if (o.type === "emote") il(vraie(t.EMOTES, `{ id: "${o.id}", label: "${o.name}", icon: "`), `ligne de la liste de ${o.id} modifiée`);
    }
  }
  assert.deepEqual(MANQUE, []);
});
test("les lots se chargent dans le jeu : tenues, sacs, motifs, poses, effets, traînées, écrans", () => {
  const P = new T.Vector3(0, 1.1, 0);
  /** Moteur d'effets réduit à ce que les lots utilisent : mêmes règles de temps que effects.js. */
  const moteur = () => ({ tex: { glow: {}, smoke: {}, dot: {}, scorch: {}, fire: {}, star: {} }, sparkBuf: { emit() {} }, items: [], lite: false, bare: false, sprite: () => ({ position: new T.Vector3(), scale: new T.Vector3(1, 1, 1), material: { rotation: 0, opacity: 1, color: new T.Color() }, visible: true }),
    add(it) { this.items.push(it); }, flash() {}, dust() {}, ring() {}, shock() {}, spark() {}, smoke() {},
    run(s) { for (let t = 0; t < s; t += 1 / 60) for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; it.t += 1 / 60; if (it.t < 0) continue; const k = Math.min(1, it.t / it.life); it.upd?.(it, k, 1 / 60); if (it.obj?.position) fini(it.obj.position.toArray(), "position"); if (it.t >= it.life) { it.done?.(it); this.items.splice(i, 1); } } } });
  for (const o of OBJ.filter(o => vu(o.lot))) {
    if (o.type === "skin") { const s = M.SKINS.find(s => s.id === o.id); assert(s && s.wave === 3 && s.model === o.id && s.season === 1, o.id); assert.equal(!!s.shop, !!o.shop); assert.equal(!!s.quest, !o.shop); assert.equal(s.rar, RAR_COL[o.rar]); assert.equal(s.cols.length, 3);
      const a = M.AT.SKIN_ATTITUDES[o.id]; assert(a && M.AT.ATTITUDES[a[0]], "attitude du salon de " + o.id); assert(!a[0].startsWith("s1_"), o.id + " : une tenue ne prend pas l'attitude d'une pose de casier"); }
    if (o.type === "bag") { assert(M.isAtelierPack(o.id), o.id); assert(M.ATELIER_BAG_ICONS[o.id], "icône de " + o.id); const g = M.atelierPack(o.id); let n = 0; g.traverse(m => { if (m.isMesh) { n += m.geometry.attributes.position.count; fini([...m.geometry.attributes.position.array.slice(0, 300)], o.id); } }); assert(n > 20, o.id + " : sac vide"); }
    if (o.type === "coat") { M.atelierMotif(o.id); const m = M.V3_MATIERES[o.id]; assert(Array.isArray(m) && m[0] === "atelier" && Array.isArray(m[1]) && m[2] >= 0 && m[2] <= 1 && m[3] >= 0 && m[3] <= 1, "matière de " + o.id); }
    if (o.type === "pose") { assert(M.LOBBY_IDLES.some(p => p.id === o.id && p.wave === 3), o.id); assert(M.AT.ATTITUDES[o.id], "attitude " + o.id); for (const tenue of ["s1_nobi", "s1_comtesse", "s1_yumi"]) { const a = M.AT.attitudeFor(o.id, tenue); for (const p of a.props) assert(M.propConnu(p), `${o.id} : objet « ${p} » inconnu`); }
      const ch = { lobbyIdle: o.id }; for (let i = 0; i < 300; i++) { const p = M.lobbyPose(ch, 1 / 60); for (const x of [...p.arms.L, ...p.arms.R].flatMap(v => [v.x, v.y, v.z]).concat(p.spine, p.head)) assert(Number.isFinite(x), o.id); } }
    if (o.type === "killfx") { const fx = moteur(); assert(M.sugarKill(fx, o.id, P.clone()), o.id); assert(fx.items.length > 0, o.id + " : aucun élément"); fx.run(4.5); assert.equal(fx.items.length, 0, o.id + " : il reste des éléments après 4,5 s"); const l = moteur(); l.lite = true; M.sugarKill(l, o.id, P.clone()); l.run(1); }
    if (o.type === "trail") { const fx = moteur(), t = M.SUGAR_TRAILS[o.id]; assert(t && t.flame?.length === 2 && t.cols?.length && t.size?.length === 2, o.id); assert(t.rate > 0 && t.rate <= 1 && t.life > 0 && t.life <= 1.6, o.id + " : rate ≤ 1 et life ≤ 1,6 s"); if (t.tex !== "smoke") M.sugarTexture(t.tex); for (let i = 0; i < 120; i++) assert(M.sugarJet(fx, o.id, P.clone())); fx.run(2.5); assert.equal(fx.items.length, 0, o.id); }
  }
  if (vu("ecrans")) {
    const D = new Proxy({ THREE: T }, { get: (d, k) => k in d ? d[k] : /^[A-Z]+$/.test(String(k)) ? 0xffffff : () => ({}) }), S = M.ecrans(D);
    for (const o of de("loading")) { const s = S[o.id]; assert(s, o.id); assert(Array.isArray(s.sky) && Array.isArray(s.cam) && Array.isArray(s.chars) && s.chars.length >= 1 && s.chars.length <= 5 && typeof s.props === "function" && s.fov > 0, "scène incomplète : " + o.id); assert(!s.title && !s.sub, o.id + " : écran sans titre ni sous-titre (la vignette doit être exacte)"); }
    assert.deepEqual(Object.keys(S).sort(), de("loading").map(o => o.id).sort());
  }
});

// ============================== Emotes : même exigence que test/emotes-saison.test.cjs ==============================
/** Squelette simplifié, à l'échelle de la tenue voulue : assez pour que les décors trouvent mains, tête et pieds. */
function doll(k) {
  const root = new T.Group(), bones = {}, scene = new T.Group(); scene.add(root);
  const at = { Hips: [0, .95, 0], Neck: [0, 1.5, 0], Head: [0, 1.58, .02], RightArm: [-.17, 1.42, 0], RightForeArm: [-.3, 1.2, .1], RightHand: [-.25, 1.2, .35], RightHandMiddle1: [-.25, 1.25, .42], LeftArm: [.17, 1.42, 0], LeftForeArm: [.3, 1.2, .1], LeftHand: [.25, 1.2, .35], LeftHandMiddle1: [.25, 1.25, .42], RightLeg: [-.1, .5, .03], RightFoot: [-.12, .12, 0], RightToeBase: [-.13, .03, .14], LeftLeg: [.1, .5, .03], LeftFoot: [.12, .12, 0], LeftToeBase: [.13, .03, .14] };
  for (const n in at) { const b = bones[n] = new T.Object3D(); b.position.set(...at[n]).multiplyScalar(k); root.add(b); }
  return { root, bones, scene, overlay: null, handFrame(s, p, q) { p.copy(bones[s + "HandMiddle1"].position); q.identity(); } };
}
const mesEmotes = () => M.E.V3_EMOTES.filter(e => vu(OBJ.find(o => o.id === e.id)?.lot));
test("emotes : douze, chacune avec sa pose, son visage, ses accessoires et sa musique", () => {
  const mes = M.E.V3_EMOTES.filter(e => e.wave === 3); // « C'était tirez » (idées du joueur) passe par la même porte : voir idees.test.cjs
  assert.deepEqual(mes.map(e => e.id).sort(), de("emote").map(o => o.id).sort());
  for (const e of mes) { for (const L of [M.E.v3Pose, M.E.V3_FACES, M.E.v3Effects, M.E.v3Music]) assert(L[e.id], e.id); assert(e.quest && e.season === 1 && e.wave === 3 && e.music && e.icon, e.id); const o = OBJ.find(o => o.id === e.id); assert.equal(e.label, o.name); assert.equal(e.shop, !!o.shop); }
});
test("emotes : chacune se joue en entier sur six gabarits, de un à cinq joueurs, sans valeur invalide ni objet oublié", () => {
  const V = (x, y, z) => new T.Vector3(x, y, z).normalize();
  for (const e of mesEmotes()) for (const [i, k] of [.86, .93, 1, 1.04, 1.1, 1.18].entries()) {
    const n = [1, 2, 1, 5, 1, 3][i], list = Array.from({ length: n }, () => doll(k)); list.forEach((c, j) => { if (!j) return; list[0].scene.add(c.root); const a = j / n * Math.PI * 2; c.root.position.set(Math.sin(a) * 1.6, 0, 1.6 * Math.cos(a) + 1.6); c.root.rotation.y = Math.PI + a; });
    for (const c of list) { c.overlay = { id: e.id, t: 0 }; c.fx = M.E.v3Effects[e.id](c); }
    for (let t = 0; t <= e.dur + .02; t += 1 / 30) for (const c of list) {
      const T0 = c.overlay.t = Math.min(e.dur, c === list[0] ? t : c.overlay.t + 1 / 30), w = Math.min(1, T0 / .3, Math.max(0, e.dur - T0) / .35), pose = M.E.v3Pose[e.id](T0, V, w, 0, 0, c); fini(pose, e.id + " " + T0.toFixed(2));
      assert(pose.arms?.R?.length === 2 && pose.arms.L?.length === 2, e.id + " : la pose donne les deux bras");
      for (const s in pose.hands) { const h = pose.hands[s]; assert(Math.hypot(...h.f) > .05 && Math.hypot(...h.n) > .05, `${e.id} main ${s} à ${T0.toFixed(2)} s`); }
      const face = M.E.V3_FACES[e.id], nom = typeof face === "function" ? face(T0) : face; assert(typeof nom === "string" && nom, e.id + " : visage");
      c.scene.updateMatrixWorld(true); c.fx.update(T0, 1 / 30); c.fx.rig?.(T0);
      c.root.traverse(o => { if (o.name) return; for (const a of o.isInstancedMesh ? [o.instanceMatrix.array] : [o.position.toArray(), o.scale.toArray(), o.quaternion.toArray()]) for (const v of a) if (!Number.isFinite(v)) assert.fail(`${e.id} : valeur invalide à ${T0.toFixed(2)} s`); });
    }
    for (const c of list) { c.fx.dispose(); let left = 0; c.root.traverse(o => { if (o.isMesh) left++; }); assert.equal(left, 0, e.id + " : objet oublié après l'emote"); }
  }
});
// ---------- Objets posés au sol : une piste de six centimètres, dont le bord passe sous le personnage, et une flaque de lumière à quatre centimètres ----------
const solVisible = import("data:text/javascript;charset=utf-8," + encodeURIComponent(read("public/js/solVisible.js")));
const PISTE = { boxes: [], decor: [{ min: [0, 0, -9], max: [9, .06, 9], look: "paint" }] }, FLAQUE = { min: [-9, .03, -9], max: [9, .04, 9], look: "glowPool" };
/** Joue une emote à cheval sur la piste et appelle voir(c, t) à chaque image. place(c, t) peut déplacer le personnage. */
function surPiste(e, sol, voir, { a = .4, place, avec } = {}) {
  const V = (x, y, z) => new T.Vector3(x, y, z).normalize(), L = [], pas = 1 / 30, entre = avec ? 1.5 : 0;
  const lance = c => { if (avec && L.length) { L[0].scene.add(c.root); c.root.position.set(avec[0], 0, avec[1]); c.root.rotation.y = a; } else c.root.rotation.y = a; c.scene.userData.sol = sol; place?.(c, 0); c.overlay = { id: e.id, t: 0 }; c.fx = M.E.v3Effects[e.id](c); L.push(c); };
  lance(doll(1)); for (let i = 0; i * pas <= e.dur; i++) { const t = i * pas; if (avec && L.length < 2 && t >= entre) lance(doll(1)); L.forEach((c, j) => {
    const mien = t - (j ? entre : 0); if (!avec || j) place?.(c, mien); if (i) c.overlay.t = Math.min(e.dur, c.overlay.t + pas); M.E.v3Pose[e.id](c.overlay.t, V, 1, 0, 0, c); L[0].scene.updateMatrixWorld(true); c.fx.update(c.overlay.t, pas); c.fx.rig?.(c.overlay.t); L[0].scene.updateMatrixWorld(true); if (!avec || j) voir(c, mien); }); }
  for (const c of L) c.fx.dispose();
}
const pieces = (o, f) => { const m = new T.Matrix4(); if (!o.isInstancedMesh) return f(o.matrixWorld, 0); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); f(m.premultiply(o.matrixWorld), i); } };
const visible = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
test("sol peint : à cheval sur un bord, chaque objet touche le sol sous lui, la toile, les ondes et la voile épousent la marche", async () => {
  const { releveSol, solVisible: haut } = await solVisible, sol = releveSol({ boxes: [], decor: [...PISTE.decor, FLAQUE] }), p = new T.Vector3(); let marche = 0;
  for (const e of mesEmotes()) for (const a of [.4, 2, 3.5]) {
    const vu = { potelets: 0, toile: [9, 0], ondes: 0, voile: [9, 9], bottes: [9, 9], abri: 0 };
    surPiste(e, sol, (c, t) => {
      const S = c.scene, h = (q, r = 0) => haut(S, q.x, 0, q.z, r);
      c.root.traverse(o => { if (!o.isMesh) return; const G = o.geometry, P = G.attributes.position;
        for (const k of ["position", "normal", "uv"]) { const L = G.attributes[k]?.array; if (L) for (let i = 0; i < L.length; i += 5) if (!Number.isFinite(L[i])) assert.fail(`${e.id} : forme invalide à ${t.toFixed(2)} s`); }
        if (o.isInstancedMesh) for (const v of o.instanceMatrix.array) if (!Number.isFinite(v)) assert.fail(`${e.id} : valeur invalide à ${t.toFixed(2)} s`);
        if (!visible(o)) return;
        if (e.id === "s1_tapisrose" && t > 2 && t < 6) {
          if (o.isInstancedMesh && o.count === 4) pieces(o, m => { p.setFromMatrixPosition(m); if (Math.abs(p.x) < .13) return; vu.potelets++; assert(Math.abs(p.y - h(p)) < .001, `potelet à ${p.y.toFixed(3)} m sur un sol à ${h(p)}`); });
          if (G.userData.jusqua && o.material.colorWrite) for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (G.attributes.normal.getY(i) < .1) continue; assert(p.y > h(p) + .01, "la piste traverse la toile"); vu.toile[0] = Math.min(vu.toile[0], p.y); vu.toile[1] = Math.max(vu.toile[1], p.y); }
          if (G.userData.jusqua && !o.material.colorWrite) { vu.abri++;
            // repassée pour la flaque : même place à l'écran, au-dessus de la flaque
            const cam = new T.PerspectiveCamera(60, 1.6, .1, 100), q = new T.Vector3(), w = new T.Vector3(); cam.position.set(1.5, 1.6, 2.6); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); o.onBeforeRender(null, S, cam);
            for (let i = 0; i < P.count; i += 7) { q.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); w.fromBufferAttribute(P, i).applyMatrix4(o.parent.matrixWorld); if (G.attributes.normal.getY(i) > .1) assert(q.y > .045, "la flaque passe encore sur la toile"); q.project(cam); w.project(cam); assert(Math.hypot(q.x - w.x, q.y - w.y) < 1e-5 && q.z < w.z, "la toile repassée a bougé"); } }
        }
        if (e.id === "s1_pads" && G.type === "RingGeometry" && o.count === 1 && t < 5) { const m = new T.Matrix4(); o.getMatrixAt(0, m); m.premultiply(o.matrixWorld); for (let i = 0; i < P.count; i += 3) { p.fromBufferAttribute(P, i).applyMatrix4(m); vu.ondes++; assert(p.y > h(p) + .005 && p.y < .085, "onde à " + p.y.toFixed(3)); } }
        if (e.id === "s1_atterrissage" && t > 6.6 && t < 7 && G.morphAttributes.position) for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); if (Math.abs(p.x) < .3) continue; const k = p.x > 0 ? 1 : 0; vu.voile[k] = Math.min(vu.voile[k], p.y); }
        if (e.id === "s1_soleil123" && o.isInstancedMesh && o.count === 4 && t > .8 && t < 6) pieces(o, m => { const k = m.elements, r = .56 * Math.hypot(k[4], k[5], k[6]); p.setFromMatrixPosition(m); if (r < .01 || Math.abs(p.x) < .2) return; const i = p.x > 0 ? 1 : 0; vu.bottes[i] = Math.min(vu.bottes[i], p.y - r - h(p)); });
      });
    }, { a });
    if (e.id === "s1_tapisrose") assert(vu.potelets > 100 && vu.abri > 50 && vu.toile[0] < .02 && vu.toile[1] > .07 && vu.toile[1] < .08, "toile pas drapée : " + JSON.stringify(vu));
    if (e.id === "s1_pads") assert(vu.ondes > 500, "les ondes n'épousent pas la marche");
    if (e.id === "s1_atterrissage") assert(vu.voile[0] < .03 && vu.voile[1] > .06 && vu.voile[1] < .09, "voile en l'air ou enfoncée : " + vu.voile);
    if (e.id === "s1_soleil123") for (const [i, v] of vu.bottes.entries()) if (v < 9) { marche |= 1 << i; assert(v > -.012 && v < .025, "bottes du nuage : " + vu.bottes); }
  }
  if (mesEmotes().some(e => e.id === "s1_soleil123")) assert.equal(marche, 3, "le nuage marche sur la piste et à côté");
  if (vu(OBJ.find(o => o.id === "s1_retour").lot)) {
    const L = [], moteur = { scene: { userData: { sol } }, tex: new Proxy({}, { get: (o, nom) => ({ nom }) }), sparkBuf: { emit() {} }, sprite: tex => ({ nom: tex.nom, position: new T.Vector3(), scale: new T.Vector3(1, 1, 1), material: { rotation: 0, opacity: 1, color: new T.Color() }, visible: true }), add(it) { L.push(it); }, flash() {}, dust() {}, ring() {}, shock() {}, spark() {}, smoke() {} };
    M.sugarKill(moteur, "s1_retour", new T.Vector3(0, 1.1, 0)); let n = 0;
    for (const it of L) if (it.obj?.nom === "fx_timbre") { for (it.t = .01; it.t < it.life; it.t += 1 / 60) it.upd(it, it.t / it.life, 1 / 60); const q = it.obj.position; if (Math.abs(q.x) > .2) { n++; assert(Math.abs(q.y - .1 - haut(moteur.scene, q.x, 0, q.z)) < .005, `timbre à ${q.y.toFixed(3)} m en x ${q.x.toFixed(2)}`); } } assert(n > 3, "timbres");
  }
});
test("sol peint : un ami vu en train de finir sa course, tout est ensuite posé comme s'il avait toujours été là", async () => {
  const { releveSol } = await solVisible, sol = releveSol(PISTE);
  /** Place de tout ce qui se voit, à quelques instants. */
  const releve = (e, options) => { const R = new Map(); surPiste(e, sol, (c, t) => { if (t < .45 || Math.round(t * 30) % 10) return; const L = []; c.root.traverse(o => { if (o.isMesh && visible(o) && !Object.values(c.bones).includes(o)) { pieces(o, m => L.push(...m.elements)); if (o.geometry.userData.jusqua) L.push(...o.geometry.attributes.position.array); } }); R.set(t.toFixed(2), L); }, options); return R; };
  for (const e of mesEmotes()) for (const x of [-.7, -.1, .6, 1.2]) for (const avec of e.id === "s1_pads" ? [null, [1.6, 1]] : [null]) {
    const fin = [avec ? avec[0] + x - 1.6 : x, avec ? avec[1] : 0], but = releve(e, { place: c => c.root.position.set(fin[0], 0, fin[1]), avec });
    // il arrive de soixante centimètres plus loin et s'arrête au bout de deux dixièmes de seconde
    for (const cote of [-1, 1]) { const vuGlisser = releve(e, { place: (c, t) => c.root.position.set(fin[0] + cote * .6 * Math.max(0, 1 - t / .2), 0, fin[1]), avec });
      for (const [t, L] of but) { const K = vuGlisser.get(t); assert.equal(K.length, L.length, `${e.id} à ${t} s`); for (let i = 0; i < L.length; i++) if (Math.abs(K[i] - L[i]) > .002) assert.fail(`${e.id}, arrêté en x ${fin[0]} : un objet garde la hauteur lue pendant la glissade (${K[i].toFixed(3)} au lieu de ${L[i].toFixed(3)} à ${t} s)`); } }
  }
});
test("emotes : aucune main ni aucun bassin ne saute d'une image à l'autre", () => {
  const V = (x, y, z) => new T.Vector3(x, y, z).normalize();
  for (const e of mesEmotes()) { let was = null; for (let t = .4; t < e.dur - .4; t += 1 / 60) { const p = M.E.v3Pose[e.id](t, V, 1, 0, 0, null), now = [p.hands?.R, p.hands?.L].filter(h => h && h.k > .5).map(h => h.p).concat([[0, (p.bob || 0) - (p.drop || 0), 0]]); if (was?.length === now.length) now.forEach((q, i) => assert(Math.hypot(...q.map((v, j) => v - was[i][j])) < (i === now.length - 1 ? .16 : .3), `${e.id} à ${t.toFixed(2)} s`)); was = now; } }
});
test("emotes : les musiques ne jouent que des notes valides, tiennent dans la durée et se rejoignent en cours de route", () => {
  for (const e of mesEmotes()) for (const from of [0, 2.4]) {
    let n = 0; const K = new Proxy({}, { ownKeys: () => ["kick", "snare", "clap", "hat", "bass", "chord", "pluck", "lead", "keys", "glide", "souffle"], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (o, k) => (d, ...a) => { n++; assert(d >= 0 && d < e.dur, `${e.id} ${String(k)} ${d}`); fini(a, e.id); if (["bass", "pluck", "lead", "glide"].includes(k)) assert(a[0] > 20 && a[0] < 112, `${e.id} note ${a[0]}`); } });
    M.E.v3Music[e.id](K, from); if (from) assert(n > 0, e.id + " : plus aucun son après 2,4 s"); else assert(n > 15 && n < 420, `${e.id} : ${n} sons (entre 16 et 419)`);
  }
});

// ============================== Lot par lot : modèle fini et vignette livrée ==============================
/** Ce qui manque encore à un lot pour être fini (liste vide = fini). */
function reste(lot) {
  const { fichier: f, objets } = PLAN.lots[lot], R = [], il = (ok, quoi) => { if (!ok) R.push(quoi); };
  if (lot === "profil") {
    for (const o of objets) { const x = (o.type === "banner" ? PROFIL.banners : PROFIL.tags).find(x => x.id === o.id);
      il(!x.provisoire, `${o.id} : encore marqué « provisoire » dans ${f}`);
      if (o.type === "tag") il(x.icon && x.bg && x.fg, o.id + " : icon, bg, fg");
      else if (o.genre === "img") { il(x.img === `img/banners/${o.id}.webp` && !x.css, `${o.id} : "img":"img/banners/${o.id}.webp" (et plus de css)`); il(x.pos, o.id + " : pos"); const v = vignette(o); if (v) R.push(v); }
      else il(x.css && !x.img, o.id + " : bannière en dégradés (css)"); }
    return R;
  }
  const t = tables(f);
  il(!/provisoire/i.test(read(f)), `le bloc GABARIT est encore dans ${f} (le mot « provisoire » y est écrit)`);
  for (const o of objets) {
    const id = o.id, v = vignette(o); if (v) R.push(v);
    if (o.type === "skin") { il(new RegExp(id + ": fiche\\(").test(t.FICHES), `${id} : fiche (forme « ${id}: fiche( »)`); il(new RegExp(id + ": \\{ morph").test(t.COUPES), `${id} : coupe (forme « ${id}: { morph »)`); il(!new RegExp(id + ": \\[\"\\w+\", \\{ lk: \\.3\\d\\d \\}\\]").test(t.ATTITUDES), `${id} : attitude du salon à choisir (la ligne d'attente n'a pas changé)`); }
    if (o.type === "emote") { il(vraie(t.POSES, `  ${id}(t, V, w`), `${id} : pose (forme « ${id}(t, V, w »)`); il(vraie(t.EFFETS, `  ${id}(c) {`), `${id} : accessoires (forme « ${id}(c) { »)`); il(vraie(t.MUSIQUES, `  ${id}(K) {`), `${id} : musique (forme « ${id}(K) { »)`); }
    if (o.type === "bag") il(vraie(t.SACS, `  ${id}(k) {`), `${id} : modèle (forme « ${id}(k) { »)`);
    if (o.type === "coat") { il(vraie(t.MOTIFS, `  ${id}(g`), `${id} : peinture (forme « ${id}(g »)`); il(vraie(t.MATIERES, `${id}: ["atelier"`), `${id} : matière (forme « ${id}: ["atelier" »)`); if (o.vivant) il(vraie(t.VIVANTS, `  ${id}: {`), `${id} : motif vivant d'après le plan (table VIVANTS)`); }
    if (o.type === "pose") il(vraie(t.attitudes, `  ${id}:{`), `${id} : attitude (forme « ${id}:{ »)`);
    if (o.type === "killfx") il(vraie(t.EFFETS, `  ${id}(fx, P, n) {`), `${id} : effet (forme « ${id}(fx, P, n) { »)`);
    if (o.type === "trail") { const tex = (t.TRAINEES || "").match(new RegExp(`^  ${esc(id)}: \\{.*?tex: "(\\w+)"`, "m"))?.[1]; il(tex, `${id} : réglages (forme « ${id}: { … tex: "tr_…" } » sur une ligne)`); if (tex) il(tex === "smoke" || tex.startsWith("tr_") && vraie(t.DESSINS, `  ${tex}(g) {`), `${id} : dessin « ${tex} » absent de DESSINS (nom en tr_)`); }
    if (o.type === "loading") il(vraie(t.ecrans, `  ${id}: {`), `${id} : scène (forme « ${id}: { »)`);
  }
  return R;
}
for (const lot of CLES) test(`lot ${lot} : modèles finis et vignettes livrées`, { skip: !vu(lot) && "autre lot", todo: !exige(lot) && "en cours de fabrication" }, () => { assert.deepEqual(reste(lot), [], `reste à faire dans le lot ${lot}`); });
