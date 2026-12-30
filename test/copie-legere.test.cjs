// Copie du compte pendant une partie : sans la photo, recollée à l'identique chez le joueur, muette si rien n'a changé.
const os = require("os"), path = require("path"), fs = require("fs");
const DOSSIER = fs.mkdtempSync(path.join(os.tmpdir(), "copie-")), FICHIER = path.join(DOSSIER, "comptes.json"); // dossier neuf : Windows réutilise les numéros de processus
 process.env.ACCOUNTS_FILE = FICHIER; delete process.env.DATABASE_URL;
const test = require("node:test"), assert = require("node:assert/strict");
const accounts = require("../src/accounts"), { coupe, recolle } = require("../shared/copie");
test.after(() => fs.rmSync(DOSSIER, { recursive: true, force: true }));
const photo = c => "data:image/jpeg;base64," + c.repeat(40000), lis = b => Buffer.from(b.d, "base64").toString("utf8");

test("la copie recollée garde une signature valable et toutes les données", async () => {
  const acc = await accounts.login(null, "Zoé"); acc.pfp = photo("Ab"); acc.bio = "été 🍬"; acc.coins = 5;
  const entiere = accounts.backupOf(acc); acc.coins = 77;
  const m = accounts.backupSuite(acc, {}, true); assert.ok(!m.d && JSON.stringify(m).length < 12000, "photo encore envoyée");
  const c = recolle(m, () => entiere), a = JSON.parse(lis(c));
  assert.equal(accounts.signedFrom(lis(c), c.s, c.h), true); assert.equal(a.coins, 77); assert.equal(a.bio, "été 🍬"); assert.equal(a.pfp, acc.pfp);
});
test("autre photo chez le joueur : rien n'est gardé, il redemande tout, puis la nouvelle photo est prise", async () => {
  const acc = await accounts.login(null, "Max"); acc.pfp = photo("Cd"); const vieille = accounts.backupOf(acc);
  acc.pfp = photo("Ef"); const m = accounts.backupSuite(acc, {}, true);
  assert.equal(recolle(m, () => vieille), null); assert.equal(recolle(m, () => null), null);
  const neuve = accounts.backupOf(acc), c = recolle(m, () => neuve); assert.equal(accounts.signedFrom(lis(c), c.s, c.h), true);
});
test("rien de neuf : rien d'envoyé ; ancien jeu ou petite photo : copie entière", async () => {
  const acc = await accounts.login(null, "Léa"), suivi = {}; acc.pfp = photo("Gh");
  assert.ok(accounts.backupSuite(acc, suivi, false).d); assert.equal(accounts.backupSuite(acc, suivi, false), null);
  acc.coins = (acc.coins || 0) + 1; assert.ok(accounts.backupSuite(acc, suivi, true).p);
  acc.pfp = ""; const b = accounts.backupSuite(acc, suivi, true); assert.ok(b.d); assert.equal(recolle(b, () => null), b); assert.equal(coupe("{}", ""), null);
});
