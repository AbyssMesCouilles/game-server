// Progression, boutique, cadeaux et groupes : bugs trouvés pendant la nuit du 30 décembre 2026.
const path = require("path"), os = require("os");
process.env.ACCOUNTS_FILE = path.join(os.tmpdir(), `nuit2-progression-${process.pid}.json`);
const test = require("node:test"), assert = require("node:assert/strict");
const accounts = require("../src/accounts"), progression = require("../src/progression"), shop = require("../src/shop");
const { SocialRoom } = require("../src/rooms/SocialRoom");
const DAY = 86400000;
test.after(() => { require("fs").rmSync(process.env.ACCOUNTS_FILE, { force: true }); setTimeout(() => process.exit(process.exitCode || 0), 300); }); // le salon garde ses minuteries

test("boutique : un objet reste en vente jusqu'à la date annoncée, sans doublon", () => {
  const t0 = Date.UTC(2026, 11, 30, 12);
  for (let d = 0; d < 60; d++) {
    const now = t0 + d * DAY, today = shop.rotation(now), next = shop.rotation(now + DAY);
    assert.equal(new Set(today.map(x => x.id)).size, today.length);
    for (const it of today) if (it.ends > now + DAY) assert.ok(next.some(x => x.id === it.id && x.type === it.type), `${it.id} parti trop tôt (jour ${d})`);
  }
  const ids = shop.rotation(t0).map(x => x.id); shop.rotation(t0 + 9 * DAY); assert.deepEqual(shop.rotation(t0).map(x => x.id), ids);
});

test("quêtes du jour : le premier évènement après minuit compte", () => {
  const acc = { id: "minuit", token: "x", friends: new Set(), incoming: new Set(), outgoing: new Set() };
  progression.ensure(acc); progression.record(acc, "kill", { weapon: "ar" });
  const avant = structuredClone(acc.stats), S = require("../shared/stats"), DAILY = require("../src/daily"), shopDay = shop.parisDay().day;
  // toutes les quêtes possibles sur les éliminations, comme si le jour venait de changer
  const q = [...DAILY.BY_ID.values()].find(x => S.getStat(avant, x.stat) > 0); assert.ok(q);
  const vraies = DAILY.questsOf; DAILY.questsOf = () => [q];
  try { acc.daily.day = shopDay - 1; progression.record(acc, "kill", { weapon: "ar" }); } finally { DAILY.questsOf = vraies; }
  assert.ok(S.getStat(acc.stats, q.stat) > S.getStat(avant, q.stat)); assert.equal(acc.daily.base[q.id], S.getStat(avant, q.stat));
});

function salon(comptes) {
  const r = Object.create(SocialRoom.prototype), recus = new Map(comptes.map(a => [a.id, []])), actions = new Map(), attente = [];
  r.onMessage = (k, f) => actions.set(k, f); r.clock = { setTimeout: f => { attente.push(f); return { clear() {} }; } }; r.onCreate();
  const client = a => ({ userData: { acc: a }, send: (k, d) => recus.get(a.id).push([k, d]), leave() {} });
  const entre = a => { const c = client(a); r.onJoin(c, {}, a); return c; };
  return { r, actions, recus, attente, entre };
}

test("cadeau à un ami absent : ni le cadeau ni ce qu'il a gagné ailleurs ne se perdent", async () => {
  const a = await accounts.login(null, "Offreur"), b = await accounts.login(null, "Absent"); accounts.befriend(a, b); progression.ensure(a); progression.ensure(b);
  const { actions, entre } = salon([a, b]), ca = entre(a);
  b.mtime = Date.now() - 60000; const date = b.mtime;
  // pendant ce temps, l'ami joue sur un autre serveur : sa copie est plus récente que son compte d'ici
  const ailleurs = { ...b, friends: [a.id], incoming: [], outgoing: [], coins: 777, stats: { ...b.stats, kills: 42 }, savedAt: Date.now() - 10000 };
  const d = JSON.stringify(ailleurs), copie = { d: Buffer.from(d).toString("base64"), s: require("crypto").createHmac("sha256", process.env.SAVE_SECRET || process.env.RENDER_SERVICE_ID || "proto-dev-secret").update(d).digest("base64url") };
  const it = shop.rotation().find(x => !shop.ownsItem(b, x)); a.coins = 100000;
  actions.get("shop:gift")(ca, { id: it.id, to: b.id });
  assert.ok(shop.ownsItem(b, it)); assert.equal(b.mtime, date);
  const revenu = await accounts.login(b.token, "Absent", copie);
  assert.equal(revenu, b); assert.equal(b.stats.kills, 42); assert.ok(b.coins > 0);
  assert.ok(shop.ownsItem(b, it), "cadeau gardé"); assert.equal(b.giftsIn.length, 1); assert.equal(b.giftsIn[0].seen, false);
});

test("groupe : tout le monde coupé en même temps, le groupe se reforme avec son chef", async () => {
  const L = []; for (const n of ["ChefA", "MembreB", "MembreC"]) L.push(await accounts.login(null, n));
  const { r, entre, attente } = salon(L), clients = L.map(entre), party = r.parties.get(r.online.get(L[0].id).partyId);
  const vrai = new SocialRoom(); clearTimeout(vrai._autoDisposeTimeout); assert.equal(vrai.autoDispose, false); vrai.clock.clear();
  for (const x of L.slice(1)) r.joinParty(x, party);
  for (const i of [0, 1, 2]) r.onLeave(clients[i], false);
  assert.equal(party.members.size, 0);
  for (const i of [1, 2, 0]) entre(L[i]);
  assert.equal(party.members.size, 3); assert.equal(party.leader, L[0].id); assert.equal(r.parties.size, 1);
  // départ voulu de tous : rien ne reste
  for (const x of L) r.onLeave(r.online.get(x.id).client, true);
  attente.forEach(f => f()); assert.equal(r.parties.size, 0);
});
