// Attitudes du salon : chaque tenue de saison a la sienne, les yeux restent ouverts, et une jupe ou une robe ne s'ouvre jamais.
const test = require("node:test"), assert = require("node:assert/strict"), path = require("path");
const dir = path.join(__dirname, "..", "public", "js").replace(/\\/g, "/");
let A, F;
test.before(async () => {
  const out = await require("esbuild").build({ stdin: { contents: `export * from "${dir}/lobbyAttitudes.js"; export { EXPR } from "${dir}/faces.js";`, resolveDir: path.join(__dirname, "..") }, bundle: true, format: "cjs", write: false, platform: "node", logLevel: "error", loader: { ".json": "json" } });
  const m = { exports: {} }; new Function("module", "exports", "require", out.outputFiles[0].text)(m, m.exports, require); A = m.exports; F = A.EXPR;
});
const COURTES = ["koi", "opaline", "alveole", "paloma", "facette", "bergamote", "yumi", "sakura", "perline", "cirrus", "praline", "medusine", "nuagine", "rainette"].map(s => "s1_" + s);
const LONGUES = ["s1_comtesse", "s1_dolores"];

test("les 24 tenues du défilé ont une attitude choisie, les yeux ouverts", () => {
  for (const s of "opaline kaolin griotte ambroise rosalie bergamote kumo eglantin comtesse vesper paloma isidore cassis albatre dolores jules alveole seraphin paon facette ramure koi sprint ozone".split(" ")) {
    assert.ok(A.SKIN_ATTITUDES["s1_" + s], s);
    const ex = A.attitudeFor("s1_" + s).ex; if (ex) assert.ok(Math.max(...F[ex].eye) > .5, s + " " + ex);
  }
});
test("jupe courte ou robe ouverte : toujours debout, aucun genou levé, l'objet reste", () => {
  for (const s of COURTES) for (const id of [...Object.keys(A.ATTITUDES), s]) {
    const a = A.attitudeFor(id, s), b = a.base, d = A.attitudeFor(id);
    assert.ok(b[22] > -.1, `${s} ${id} : assise`);
    if (id !== "s1_selfie" && !a.air) assert.ok(b[13] < .25 && b[16] < .25, `${s} ${id} : genou levé`);
    for (const p of d.props) assert.ok(a.props.includes(p), `${s} ${id} : objet ${p}`);
  }
});
test("robe longue : les pieds restent sous l'étoffe", () => {
  for (const s of LONGUES) { assert.ok(A.robeLongue(s)); for (const id of [...Object.keys(A.ATTITUDES), s]) { const a = A.attitudeFor(id, s); if (!a.air) assert.ok(a.base[13] < .25 && a.base[16] < .25 && !a.kick, `${s} ${id}`); } }
});
test("les autres tenues gardent leurs attitudes d'origine", () => {
  assert.ok(A.attitudeFor("s1_trone", "s1_ambroise").base[22] < -.4);
  assert.equal(A.attitudeFor("pouf", "default"), A.attitudeFor("pouf"));
});
