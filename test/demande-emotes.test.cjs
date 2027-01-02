// Heartbreaker, Gambling!!!, MOSH et SS : super légendaires à gagner, son présent, boucles propres, gestes sans à-coup.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
const R = path.join(__dirname, ".."), prog = require("../src/progression"), shop = require("../src/shop"), PASS = require("../shared/pass"), IDS = { heartbreaker: "Heartbreaker", gambling: "Gambling!!!", mosh: "MOSH", ss: "SS" };
const load = () => import(pathToFileURL(path.join(R, "public/js/demandeEmotes.js")).href);

test("les quatre emotes se gagnent (boutique de la semaine ou choix du passe), avec leur nom exact et leur son", async () => {
  const D = await load(), acc = { unlocked: {} }; prog.ensure(acc);
  for (const [id, name] of Object.entries(IDS)) {
    assert.equal(prog.PROG.emotes.find(e => e.id === id)?.name, name); assert.equal(D.DEMANDE_EMOTES.find(e => e.id === id)?.label, name); assert.equal(D.DEMANDE_EMOTES.find(e => e.id === id).rar, "super");
    assert(!acc.unlocked.emotes.includes(id) && !prog.canEmote(acc, id), id + " ne doit pas être offerte"); assert.equal(shop.BY_ID.get(id).price, 2500); assert(PASS.PICK_EMOTES.includes(id)); assert(D.DEMANDE_EMOTES.find(e => e.id === id).quest);
    const f = path.join(R, "public", D.DEMANDE_SONS[id].url); assert(fs.existsSync(f)); assert(fs.statSync(f).size < 600 * 1024, id + " reste léger");
    assert(D.demandePose[id] && D.demandeEffects[id] && D.DEMANDE_FACES[id]);
  }
});
test("poses : valeurs finies, aucun saut du corps ni des pieds, même au bouclage", async () => {
  const D = await load(), V = (x, y, z) => new (require("three").Vector3)(x, y, z);
  for (const id of Object.keys(IDS)) for (const lobby of [false, true]) {
    const s = D.DEMANDE_SONS[id]; let last = null, worst = 0, when = 0, what = 0;
    for (let t = .5; t < s.b + 2; t += 1 / 120) {
      const P = D.demandePose[id](t, V, 1, 0, 0, { isLobbyModel: lobby }), m = P.move || [0, 0], y = P.spin || 0;
      const now = [m[0], m[1], Math.cos(y) * .3, Math.sin(y) * .3, P.bob || 0, P.drop || 0, P.pitch || 0, P.roll || 0, ...P.feet.R, ...P.feet.L, P.head[0] * .3, P.head[1] * .3];
      assert(now.every(Number.isFinite), id + " à " + t); for (const h of Object.values(P.hands)) assert([...h.p, ...h.f, ...h.n, h.k].every(Number.isFinite), id + " main à " + t);
      if (last) now.forEach((v, i) => { const d = Math.abs(v - last[i]); if (d > worst) { worst = d; when = t; what = i; } }); last = now;
    }
    assert(worst < .13, `${id} : saut (valeur ${what}) de ${worst.toFixed(3)} à ${when.toFixed(2)} s`);
  }
});
test("offertes par erreur : reprises une seule fois, jamais une fois achetées", () => {
  const a = { unlocked: { emotes: ["wave", "mosh", "ss", "92i"] }, emoteSet: ["mosh", "wave", "", "", "", "", "", ""] }; prog.ensure(a);
  assert(!a.unlocked.emotes.includes("mosh") && !a.unlocked.emotes.includes("ss") && a.unlocked.emotes.includes("92i")); assert.deepEqual(a.emoteSet.slice(0, 2), ["", "wave"]);
  a.unlocked.emotes.push("mosh"); const b = structuredClone(a); prog.ensure(b); assert(prog.canEmote(b, "mosh"));
  const semaine = j => shop.rotation(Date.UTC(2027, 0, j, 12)).filter(i => i.weekly).map(i => i.id); assert.deepEqual(semaine(2), ["watchawatcha", "ohreally", "pinkdiamond"]); assert(semaine(8).includes("heartbreaker")); assert.deepEqual(semaine(15), ["gambling", "mosh", "ss"]);
});
