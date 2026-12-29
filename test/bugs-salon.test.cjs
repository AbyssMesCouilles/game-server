// Salon : « prêt », spectateurs et départs. Test sans réseau, sur les vraies méthodes de SocialRoom.
process.env.ACCOUNTS_FILE = require("path").join(require("os").tmpdir(), `salon-${process.pid}.json`);
const test = require("node:test"), assert = require("node:assert/strict");
const { SocialRoom } = require("../src/rooms/SocialRoom");
function salon(ids) {
  const r = Object.create(SocialRoom.prototype), sent = [];
  r.parties = new Map(); r.pushParty = r.pushVote = r.notify = r.syncRoomAccess = r.pushToFriendsOf = () => {};
  r.online = new Map(ids.map(id => [id, { partyId: "p", status: "lobby", client: { send: k => sent.push(id + ":" + k) } }]));
  const party = { id: "p", leader: ids[0], members: new Set(ids), invited: new Set(), ready: new Set(), spec: new Set(), roomId: null };
  r.parties.set("p", party); return { r, party, sent };
}
test("salon : le dernier joueur « pas prêt » s'en va, la partie se lance", () => {
  const { r, party, sent } = salon(["a", "b", "c"]); party.ready.add("a").add("b");
  r.leaveParty("c"); assert.deepEqual(sent, ["a:party:launch"]); assert.equal(party.ready.size, 0);
});
test("salon : personne de prêt, un départ ne lance rien", () => {
  const { r, sent } = salon(["a", "b", "c"]); r.leaveParty("c"); assert.deepEqual(sent, []);
});
test("salon : celui qui part n'est plus prêt ni spectateur s'il revient", () => {
  const { r, party } = salon(["a", "b", "c"]); party.ready.add("c"); party.spec.add("c");
  r.leaveParty("c"); assert.equal(party.ready.has("c") || party.spec.has("c"), false);
});
