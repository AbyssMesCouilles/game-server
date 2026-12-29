// Flux du launcher : saison, notes, images vérifiables, joueurs en ligne, et rien sur les comptes.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const crypto = require("node:crypto"), express = require("express");
const { build, mount, asset } = require("../src/launcher-feed"), PASS = require("../shared/pass"), NOTES = require("../shared/patchnotes.json");
const PUB = path.join(__dirname, "../public");

/** Toutes les images citées dans le flux : tout objet { url, sha, size }. */
function images(v, out = []) {
  if (Array.isArray(v)) v.forEach(x => images(x, out));
  else if (v && typeof v === "object") v.url && v.sha ? out.push(v) : Object.values(v).forEach(x => images(x, out));
  return out;
}
async function serve(options, work) {
  const app = express(); mount(app, options);
  const server = app.listen(0, "127.0.0.1"); await new Promise(r => server.once("listening", r));
  try { await work(`http://127.0.0.1:${server.address().port}`); } finally { server.closeAllConnections(); await new Promise(r => server.close(r)); }
}

test("chaque saison a son habillage, et chaque image porte la bonne empreinte", () => {
  for (const id of [0, 1]) {
    const s = PASS.SEASONS.find(x => x.id === id), feed = build(s.start + 3600e3);
    assert.equal(feed.format, 1);
    assert.deepEqual([feed.season.id, feed.season.name, feed.season.title, feed.season.end], [s.id, s.name, s.title, s.end]);
    assert.ok(feed.season.art.poster, "affiche de saison absente");
    const list = images(feed);
    assert.ok(list.length > 0 && list.length <= 80);
    for (const i of list) {
      const data = fs.readFileSync(path.join(PUB, i.url));
      assert.equal(i.size, data.length, i.url);
      assert.equal(i.sha, crypto.createHash("sha256").update(data).digest("hex"), i.url);
      assert.match(i.url, /^\/img\/[\w@./-]+\.(webp|jpg|png|ico)$/);
      assert.ok(i.size <= 12 * 1024 * 1024, `${i.url} trop lourde pour le launcher`);
    }
  }
});
test("les notes vont de la version en cours à la plus ancienne, et les modes viennent du jeu", () => {
  const feed = build();
  assert.equal(feed.game.version, NOTES.version);
  assert.deepEqual(feed.notes.map(n => n.version), [NOTES.version, ...(NOTES.history || []).map(n => n.version)]);
  assert.ok(feed.modes.length >= 8 && feed.modes.every(m => m.name && m.id));
  assert.ok(feed.modes.every(m => m.locked || m.pack in feed.packs), "mode sans module");
  const locked = feed.modes.filter(m => m.locked);
  assert.ok(locked.every(m => m.text === "" && m.tag === "Bientôt disponible"), "un mode verrouillé en dit trop");
  assert.ok(feed.slides.length > 0 && feed.slides.length <= 6 && feed.slides.every(s => s.title));
  assert.ok(!/[<>]/.test(JSON.stringify(feed.modes)), "balise restée dans un texte de mode");
});
test("une adresse d’image ne sort jamais du dossier public", () => {
  for (const url of ["/img/../../package.json", "/img/../js/main.js", "img/season0.jpg", "/img/absent.jpg", null, 4]) assert.equal(asset(url), null);
});
test("le flux se met en cache et compte les joueurs sans les nommer", async () => {
  let reads = 0;
  const rooms = async () => { reads++; return [{ name: "social", clients: 4, metadata: { pseudo: "Secret" } }, { name: "duel", clients: 2 }]; };
  await serve({ rooms }, async base => {
    const first = await fetch(base + "/launcher/feed.json"), etag = first.headers.get("etag");
    assert.equal(first.status, 200);
    assert.equal((await first.json()).season.id, PASS.seasonAt(Date.now()).id);
    assert.equal((await fetch(base + "/launcher/feed.json", { headers: { "If-None-Match": etag } })).status, 304);
    const replies = await Promise.all([1, 2, 3].map(() => fetch(base + "/launcher/status.json").then(r => r.json())));
    assert.deepEqual(replies[0], { ok: true, version: NOTES.version, online: 4, playing: 2 });
    assert.equal(reads, 1);
  });
});
test("sans la liste des salles, le serveur répond quand même", () =>
  serve({ rooms: async () => { throw new Error("indisponible"); } }, async base => {
    const s = await (await fetch(base + "/launcher/status.json")).json();
    assert.deepEqual([s.ok, s.online, s.playing], [true, null, null]);
  }));
