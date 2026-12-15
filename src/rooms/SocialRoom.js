// Salon "social" : tout le monde connecté y est. Gère présence, amis et invitations.
const { Room } = require("colyseus");
const accounts = require("../accounts");

class SocialRoom extends Room {
  maxClients = 2000;

  onCreate() {
    this.online = new Map(); // accountId -> { client, status, roomId }

    this.onMessage("friend:request", (client, handle) => {
      const me = client.userData.acc;
      const target = accounts.findByHandle(handle);
      if (!target) return client.send("toast", { type: "error", text: "Joueur introuvable. Format : Pseudo#1234" });
      if (target.id === me.id) return client.send("toast", { type: "error", text: "Tu ne peux pas t'ajouter toi-même." });
      if (me.friends.has(target.id)) return client.send("toast", { type: "info", text: `${target.name} est déjà ton ami.` });
      if (me.incoming.has(target.id)) return this.accept(me, target);
      me.outgoing.add(target.id); target.incoming.add(me.id); accounts.save();
      client.send("toast", { type: "ok", text: `Demande envoyée à ${target.name}#${target.tag}` });
      this.notify(target.id, { type: "info", text: `${me.name} veut t'ajouter en ami.`, sound: "notify" });
      this.pushFriends(me.id); this.pushFriends(target.id);
    });

    this.onMessage("friend:accept", (client, id) => {
      const me = client.userData.acc, other = accounts.byId.get(id);
      if (other && me.incoming.has(id)) this.accept(me, other);
    });

    this.onMessage("friend:decline", (client, id) => {
      const me = client.userData.acc, other = accounts.byId.get(id);
      me.incoming.delete(id); me.outgoing.delete(id);
      if (other) { other.outgoing.delete(me.id); other.incoming.delete(me.id); }
      accounts.save(); this.pushFriends(me.id); this.pushFriends(id);
    });

    this.onMessage("friend:remove", (client, id) => {
      const me = client.userData.acc, other = accounts.byId.get(id);
      me.friends.delete(id); if (other) other.friends.delete(me.id);
      accounts.save(); this.pushFriends(me.id); this.pushFriends(id);
    });

    this.onMessage("status", (client, { status, roomId } = {}) => {
      const me = client.userData.acc, o = this.online.get(me.id);
      if (!o) return;
      o.status = status === "playground" ? "playground" : "lobby";
      o.roomId = o.status === "playground" ? String(roomId || "") : null;
      this.pushToFriendsOf(me);
    });

    this.onMessage("invite", (client, id) => {
      const me = client.userData.acc, o = this.online.get(me.id);
      if (!me.friends.has(id) || !o?.roomId) return;
      if (!this.online.has(id)) return client.send("toast", { type: "error", text: "Ce joueur n'est pas en ligne." });
      this.online.get(id).client.send("invite", { from: me.name, roomId: o.roomId });
      client.send("toast", { type: "ok", text: "Invitation envoyée." });
    });
  }

  onAuth(_client, options) {
    const acc = accounts.login(options.token, options.name);
    if (!acc) throw new Error("Pseudo invalide (3 à 16 caractères, lettres/chiffres/_/-).");
    return acc;
  }

  onJoin(client, _options, acc) {
    const prev = this.online.get(acc.id);
    if (prev) prev.client.leave(4001); // même compte ouvert ailleurs
    client.userData = { acc };
    this.online.set(acc.id, { client, status: "lobby", roomId: null });
    client.send("me", { id: acc.id, token: acc.token, name: acc.name, tag: acc.tag, skin: acc.skin });
    this.pushFriends(acc.id);
    this.pushToFriendsOf(acc);
  }

  onLeave(client) {
    const acc = client.userData?.acc;
    if (acc && this.online.get(acc.id)?.client === client) {
      this.online.delete(acc.id);
      this.pushToFriendsOf(acc);
    }
  }

  accept(me, other) {
    me.incoming.delete(other.id); me.outgoing.delete(other.id);
    other.incoming.delete(me.id); other.outgoing.delete(me.id);
    me.friends.add(other.id); other.friends.add(me.id); accounts.save();
    this.notify(me.id, { type: "ok", text: `${other.name} est maintenant ton ami.`, sound: "notify" });
    this.notify(other.id, { type: "ok", text: `${me.name} a accepté ta demande d'ami.`, sound: "notify" });
    this.pushFriends(me.id); this.pushFriends(other.id);
  }

  notify(id, toast) { this.online.get(id)?.client.send("toast", toast); }

  describe(id) {
    const a = accounts.byId.get(id); if (!a) return null;
    const o = this.online.get(id);
    return { id, name: a.name, tag: a.tag, online: !!o, status: o?.status || "offline", roomId: o?.roomId || null };
  }

  pushFriends(id) {
    const o = this.online.get(id); const acc = accounts.byId.get(id);
    if (!o || !acc) return;
    const list = s => [...s].map(x => this.describe(x)).filter(Boolean);
    o.client.send("friends", { friends: list(acc.friends), incoming: list(acc.incoming), outgoing: list(acc.outgoing) });
  }

  pushToFriendsOf(acc) {
    for (const id of [...acc.friends, ...acc.incoming, ...acc.outgoing]) this.pushFriends(id);
  }
}

module.exports = { SocialRoom };
