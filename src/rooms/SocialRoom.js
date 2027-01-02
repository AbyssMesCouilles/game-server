// Salon "social" : tout le monde connecté y est.
// Gère présence, amis, salons (groupes) publics / privés, invitations et ping.
const crypto = require("crypto");
const { Room } = require("colyseus");
const accounts = require("../accounts");
const registry = require("../registry");
const DCH = require("../../shared/decharge");
const HEIST = require("../../shared/heist");
const MX = require("../../shared/modes");
const AC = require("../../shared/attrapeCochon"), PIAULE = require("./PiauleRoom");
const CHAT = require("../chat");
const partyChatOk = CHAT.limiter();
const progression = require("../progression");

const audioOk = client => client.send("daily:ok");

class SocialRoom extends Room {
  maxClients = 2000;
  // tout le monde coupé en même temps : le salon reste ouvert, les groupes attendent leur retour (un champ de classe ne suffirait pas)
  constructor(...args) { super(...args); this.autoDispose = false; }

  onCreate() {
    this.online = new Map();   // accountId -> { client, status, roomId, partyId }
    this.parties = new Map();  // partyId -> { id, leader, members:Set, invited:Set, privacy, roomId }

    this.onMessage("ping", (client, t) => client.send("pong", t));

    // ---------- Amis ----------
    this.onMessage("friend:request", (client, handle) => {
      const me = client.userData.acc;
      const target = accounts.findByName(handle);
      if (!target) return client.send("toast", { type: "error", text: "Aucun joueur ne porte ce pseudo." });
      if (target.id === me.id) return client.send("toast", { type: "error", text: "Tu ne peux pas t'ajouter toi-même." });
      if (me.friends.has(target.id)) return client.send("toast", { type: "info", text: `${target.name} est déjà ton ami.` });
      if (me.incoming.has(target.id)) return this.acceptFriend(me, target);
      if (me.outgoing.has(target.id) && target.incoming.has(me.id)) return client.send("toast", { type: "info", text: `Demande déjà envoyée à ${target.name}.` }); // sans le prévenir à chaque clic
      me.outgoing.add(target.id); target.incoming.add(me.id); if (me.unfriended) delete me.unfriended[target.id]; if (target.unfriended) delete target.unfriended[me.id]; accounts.save(me, true); accounts.save(target, true);
      client.send("toast", { type: "ok", text: `Demande envoyée à ${target.name}` });
      this.notify(target.id, { type: "info", text: `${me.name} veut t'ajouter en ami.` });
      this.pushFriends(me.id); this.pushFriends(target.id);
    });
    this.onMessage("friend:accept", (client, id) => {
      const me = client.userData.acc, other = accounts.byId.get(id); if (!me.incoming.has(id)) return;
      if (other) return this.acceptFriend(me, other);
      // pas encore revenu depuis la mise à jour : l'amitié sera confirmée à sa prochaine connexion
      me.incoming.delete(id); me.friends.add(id); accounts.save(me, true); this.pushFriends(me.id);
    });
    this.onMessage("friend:decline", (client, id) => {
      const me = client.userData.acc, other = accounts.byId.get(id);
      if (typeof id !== "string" || (!me.incoming.has(id) && !me.outgoing.has(id))) return;
      accounts.unfriend(me, id);
      if (other) { other.outgoing.delete(me.id); other.incoming.delete(me.id); accounts.save(other, true); }
      accounts.save(me, true); this.pushFriends(me.id); this.pushFriends(id);
    });
    this.onMessage("friend:remove", (client, id) => {
      const me = client.userData.acc, other = accounts.byId.get(id);
      if (typeof id !== "string" || !me.friends.has(id)) return;
      accounts.unfriend(me, id); if (other) { other.friends.delete(me.id); accounts.save(other, true); }
      accounts.save(me, true); this.pushFriends(me.id); this.pushFriends(id);
    });

    // ---------- Compte : pseudo et skin ----------
    this.onMessage("rename", (client, name) => {
      const me = client.userData.acc, err = accounts.rename(me, name);
      if (err) return client.send("toast", { type: "error", text: err });
      this.sendMe(client, me); client.send("toast", { type: "ok", text: `Tu t'appelles maintenant ${me.name}.` });
      this.pushParty(this.parties.get(this.online.get(me.id)?.partyId)); this.pushToFriendsOf(me);
    });
    // tests en local uniquement : tout débloquer
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:unlock", client => {
      const me = client.userData.acc; progression.ensure(me);
      const S = require("../../shared/stats");
      for (const id in S.MODS) { const m = S.MODS[id]; for (const k of m.unlockBy ? Object.keys(m.unlockBy) : [null]) { const key = k ? `${id}@${k}` : id; if (!me.unlocked.mods.includes(key)) me.unlocked.mods.push(key); } }
      for (const q of progression.PROG.quests || []) progression.grant(me, q.reward);
      for (const r of [...require("../../shared/pass").REWARDS, ...require("../../shared/cochons").REWARDS]) progression.grant(me, r);
      me.coins = (me.coins || 0) + 5000; me.skills.pts += 50; me.skills.earned += 50; // tests locaux : pièces et points de compétence
      accounts.save(me); this.sendMe(client, me);
    });
    // tests locaux : niveau de Décharge atteint (et récompenses du niveau 5)
    if (!process.env.RENDER && process.env.NODE_ENV !== "production") this.onMessage("debug:dch", (client, n) => {
      const me = client.userData.acc; progression.ensure(me); me.decharge ||= { done: 0, best: {}, infWave: 0 };
      me.decharge.done = Math.max(0, Math.min(5, Number(n) || 0)); me.stats.zdone = me.decharge.done;
      if (me.decharge.done >= 5) for (const r of DCH.REWARDS) progression.grant(me, r);
      if (me.decharge.done >= 6) for (const r of DCH.NIGHTMARE_REWARDS) progression.grant(me, r);
      accounts.save(me); this.sendMe(client, me); this.pushParty(this.parties.get(this.online.get(me.id)?.partyId));
    });
    // Mods d'armes : un par emplacement, seulement s'il est débloqué et compatible
    this.onMessage("mod:equip", (client, m = {}) => {
      const me = client.userData.acc, err = progression.equipMod(me, String(m.weapon || ""), String(m.slot || ""), m.mod ? String(m.mod) : null);
      if (err) return client.send("toast", { type: "error", text: err });
      this.sendMe(client, me);
      for (const room of registry.rooms.values()) room.refreshAccount?.(me.id); // l'arme en main se met à jour en partie
    });
    // casier : emotes choisies pour la roue (8 au plus, seulement des emotes débloquées)
    // emote jouée dans le lobby : visible par les amis et le salon (anti-spam : 1 par seconde)
    this.onMessage("lobby:emote", (client, id) => {
      const me = client.userData?.acc; if (!me) return;
      if (!id && !client.userData.boucle) return; // "" : fin d'une emote en boucle, une seule fois par emote
      if (id && !progression.canEmote(me, String(id))) return;
      const now = Date.now(); if (id) { if (now - (me._lastEmote || 0) < 1000) return; me._lastEmote = now; } client.userData.boucle = !!id;
      const o = this.online.get(me.id), party = this.parties.get(o?.partyId), to = new Set([...me.friends, ...(party ? party.members : [])]);
      for (const fid of to) if (fid !== me.id) this.online.get(fid)?.client.send("lobby:emote", { id: me.id, emote: String(id || "") });
    });
    // « Arrêter l'emote » : coupe les emotes de tout le salon (moi compris), jamais celles d'un ami resté dans un autre salon
    this.onMessage("lobby:stop", client => {
      const me = client.userData?.acc, now = Date.now(); if (!me || now - (client.userData.stopAt || 0) < 500) return; client.userData.stopAt = now; client.userData.boucle = false;
      const salon = new Set(this.parties.get(this.online.get(me.id)?.partyId)?.members || []);
      for (const fid of new Set([...me.friends, ...salon])) if (fid !== me.id) this.online.get(fid)?.client.send(salon.has(fid) ? "lobby:stop" : "lobby:emote", salon.has(fid) ? { id: me.id, name: me.name } : { id: me.id, emote: "" });
    });
    // Préférence privée, indépendante des déblocages et de l'équipement.
    this.onMessage("locker:favorite", (client, key) => {
      if (typeof key !== "string" || !/^(?:skins|bags|coats|emotes|loadings|killfx|trails|poses|profile:[bt]):[\w-]{1,64}$/.test(key)) return;
      const me = client.userData.acc;
      const favorites = new Set(me.favorites || []);
      if (!favorites.delete(key)) {
        if (favorites.size >= 1024) return client.send("toast", { type: "error", text: "Limite de favoris atteinte." });
        favorites.add(key);
      }
      me.favorites = [...favorites];
      accounts.save(me);
      client.send("locker:favorites", me.favorites);
      client.send("backup", accounts.backupOf(me));
    });
    this.onMessage("emotes:set", (client, list) => {
      const me = client.userData.acc; progression.ensure(me);
      if (!Array.isArray(list)) return;
      // 8 cases dans l'ordre choisi (case vide = "") ; une emote ne peut être qu'une fois dans la roue
      const seen = new Set(); me.emoteSet = list.slice(0, 8).map(String).map(id => id && !seen.has(id) && progression.canEmote(me, id) && progression.PROG.emotes.some(e => e.id === id) ? (seen.add(id), id) : "");
      if (!me.emoteSet.some(Boolean)) me.emoteSet = null;
      accounts.save(me); this.sendMe(client, me);
    });
    // ---- Profil : bannière, tag, description (280 car.), photo (JPEG ≤ 40 Ko), musique en cours (Spotify) ----
    this.onMessage("me:get", client => this.sendMe(client, client.userData.acc)); // retour au salon : progression à jour sans relancer le jeu
    this.onMessage("profile:set", (client, m = {}) => {
      const me = client.userData.acc; progression.ensure(me); if (!m || typeof m !== "object") return;
      if (typeof m.banner === "string" && me.unlocked.banners.includes(m.banner)) me.banner = m.banner;
      if (typeof m.tag === "string" && (m.tag === "" || me.unlocked.tags.includes(m.tag))) me.tag = m.tag;
      if (typeof m.bio === "string") me.bio = m.bio.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, 280);
      if (typeof m.pfp === "string") { if (m.pfp === "") me.pfp = ""; else if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(m.pfp) && m.pfp.length < 60000) me.pfp = m.pfp; else return client.send("toast", { type: "error", text: "Image trop lourde ou invalide." }); }
      accounts.save(me); this.sendMe(client, me); this.pushToFriendsOf(me);
    });
    this.onMessage("profile:get", (client, id) => {
      const a = accounts.byId.get(String(id));
      if (!a) return client.userData.acc.cards?.[String(id)] && client.send("toast", { type: "info", text: "Son profil complet reviendra à sa prochaine connexion." });
      const o = this.online.get(a.id); client.send("profile", { ...progression.profileOf(a), online: !!o, status: o?.status || "offline", np: o?.np && Date.now() - o.np.at < (o.np.playing ? 120000 : 600000) ? { ...o.np, pos: o.np.pos + (o.np.playing ? Date.now() - o.np.at : 0) } : null }) // position actuelle calculée côté serveur;
    });
    this.onMessage("profile:np", (client, m) => { // titre en cours d'écoute (Spotify), gardé en mémoire seulement
      const o = this.online.get(client.userData.acc.id); if (!o) return;
      const before = this.listening(o);
      o.np = m && typeof m.title === "string" ? { playing: !!m.playing, pos: Math.max(0, Number(m.pos) || 0), dur: Math.max(0, Number(m.dur) || 0), title: m.title.slice(0, 120), artist: String(m.artist || "").slice(0, 120), album: String(m.album || "").slice(0, 120), ctx: m.ctx && typeof m.ctx === "object" && ["playlist", "album", "artist", "collection"].includes(m.ctx.type) ? { type: m.ctx.type, name: String(m.ctx.name || "").slice(0, 100), url: /^https:\/\/open\.spotify\.com\//.test(m.ctx.url || "") ? m.ctx.url : "" } : null, art: /^https:\/\/([a-z0-9-]+\.)*(scdn\.co|spotifycdn\.com)\//.test(m.art || "") || (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.art || "") && m.art.length < 20000) ? m.art : "", url: /^https:\/\/open\.spotify\.com\//.test(m.url || "") ? m.url : "", at: Date.now() } : null;
      const now = this.listening(o), me = client.userData.acc; // amis prévenus seulement si le morceau change (petit message, pas toute la liste)
      if (before?.t !== now?.t || before?.a !== now?.a) for (const fid of me.friends) this.online.get(fid)?.client.send("friend:np", { id: me.id, np: now });
    });
    this.onMessage("shop:get", client => { const me = client.userData.acc, SH = require("../shop"); progression.ensure(me); const { nextMidnight } = SH.parisDay(); client.send("shop", { achats: SH.achats(me), items: SH.rotation(), bundles: SH.bundles(), coins: me.coins || 0, next: nextMidnight, giftsLeft: SH.giftsLeft(me) }); });
    // lots : on ne paie que les objets qui manquent, avec la réduction du lot
    this.onMessage("shop:bundle", (client, id) => {
      const me = client.userData.acc; progression.ensure(me); const r = require("../shop").buyBundle(me, String(id));
      if (r.err) return client.send("toast", { type: "error", text: r.err });
      const news = progression.record(me, "buy", { n: r.n }); accounts.save(me); this.sendMe(client, me); if (news.length) client.send("unlock", { news });
      client.send("toast", { type: "ok", text: `Lot acheté : ${r.names.join(", ")}. Retrouve tout dans ton casier.` }); client.send("shop:bought", String(id));
    });
    // cadeaux : quels amis peuvent recevoir cet objet (ou ce lot) ?
    this.onMessage("shop:giftinfo", (client, id) => {
      const me = client.userData.acc, SH = require("../shop"); progression.ensure(me); id = String(id);
      const b = SH.bundles().find(x => x.id === id), it = b ? null : SH.rotation().find(x => x.id === id); if (!b && !it) return;
      const friends = [...me.friends].map(fid => accounts.byId.get(fid)).filter(Boolean).map(a => { progression.ensure(a); const P = b ? SH.bundlePrice(a, b) : null;
        return { id: a.id, name: a.name, online: this.online.has(a.id), owns: b ? !P.missing.length : SH.ownsItem(a, it), price: b ? P.price : it.price }; })
        .sort((x, y) => (x.owns - y.owns) || (y.online - x.online) || x.name.localeCompare(y.name));
      client.send("shop:giftinfo", { id, friends, left: SH.giftsLeft(me), coins: me.coins || 0 });
    });
    this.onMessage("shop:gift", (client, m) => {
      const me = client.userData.acc, SH = require("../shop"); progression.ensure(me); const to = accounts.byId.get(String(m?.to || ""));
      if (to) progression.ensure(to);
      const r = SH.gift(me, to, String(m?.id || "")); if (r.err) return client.send("toast", { type: "error", text: r.err });
      // ami absent : la date de son compte ne bouge pas, sinon ce qu'il gagne sur un autre serveur serait ignoré à son retour
      const fo = this.online.get(to.id), date = to.mtime, news = progression.record(me, "giftSent"), siennes = progression.record(to, "giftGot");
      accounts.save(me); accounts.save(to, true); if (!fo) to.mtime = date;
      this.sendMe(client, me); if (news.length) client.send("unlock", { news });
      client.send("toast", { type: "ok", text: `🎁 Cadeau envoyé à ${to.name} : ${r.what} (🪙 ${r.price}).` }); client.send("shop:gifted", { id: String(m.id), to: to.id });
      if (fo) { this.deliverGifts(fo.client, to); if (siennes.length) fo.client.send("unlock", { news: siennes }); }
    });
    // stand de tir du salon : meilleur score gardé avec le compte (valeurs vérifiées)
    this.onMessage("range:score", (client, m) => {
      const me = client.userData.acc, score = Math.floor(Number(m?.score)), hits = Math.floor(Number(m?.hits)), shots = Math.floor(Number(m?.shots));
      if (!(score >= 0 && score <= 25000 && hits >= 0 && hits <= 90 && shots >= hits && shots <= 400 && score <= hits * 600)) return;
      progression.ensure(me); const st = me.stats; st.rangeGames = (st.rangeGames || 0) + 1; st.rangeHits = (st.rangeHits || 0) + hits;
      if (score > (st.rangeBest || 0)) st.rangeBest = score;
      const news = progression.refresh(me); accounts.save(me); if (news.length) client.send("unlock", { news }); this.pushToFriendsOf(me);
    });
    // tchat du salon de groupe : visible par les membres du groupe
    this.onMessage("chat:party", (client, m) => {
      const me = client.userData.acc, o = this.online.get(me.id), party = this.parties.get(o?.partyId), text = CHAT.clean(m?.text);
      if (!party || !text) return;
      if (!partyChatOk(me.id)) return client.send("toast", { type: "error", text: "Doucement : attends un peu avant d'envoyer un autre message." });
      const msg = { id: me.id, name: me.name, text, at: Date.now() };
      for (const id of party.members) this.online.get(id)?.client.send("chat:party", msg);
    });
    // quêtes du jour : changer une quête (une fois par jour)
    this.onMessage("daily:reroll", (client, idx) => {
      const me = client.userData.acc, err = progression.rerollDaily(me, idx);
      if (err) return client.send("toast", { type: "error", text: err });
      this.sendMe(client, me); audioOk(client);
    });
    // passe de combat, niveau 50 : une emote super légendaire au choix
    this.onMessage("pass:pick", (client, id) => {
      const me = client.userData.acc; progression.ensure(me); id = String(id);
      if (!((me.emotePicks || 0) > 0)) return client.send("toast", { type: "error", text: "Atteins le niveau 50 du passe de combat pour choisir ton emote." });
      if (!require("../../shared/pass").PICK_EMOTES.includes(id)) return client.send("toast", { type: "error", text: "Cette emote ne fait pas partie du choix." });
      if (me.unlocked.emotes?.includes(id)) return client.send("toast", { type: "error", text: "Tu as déjà cette emote." });
      me.emotePicks--; progression.grant(me, { type: "emote", id }); accounts.save(me); this.sendMe(client, me);
      client.send("toast", { type: "ok", text: "Emote super légendaire débloquée ! Place-la dans ta roue d'emotes depuis le casier." });
    });
    // Atelier de la Décharge : améliorations permanentes achetées avec les éclats
    this.onMessage("dch:meta", (client, id) => {
      const me = client.userData.acc, err = progression.buyMeta(me, String(id));
      if (err) return client.send("toast", { type: "error", text: err });
      this.sendMe(client, me); client.send("dch:metaok", String(id));
    });
    this.onMessage("shop:buy", (client, id) => {
      const me = client.userData.acc; progression.ensure(me); const err = require("../shop").buy(me, String(id));
      if (err) return client.send("toast", { type: "error", text: err });
      const news = progression.record(me, "buy"); if (news.length) client.send("unlock", { news });
      accounts.save(me); this.sendMe(client, me); client.send("toast", { type: "ok", text: "Achat effectué ! Retrouve-le dans ton casier." }); client.send("shop:bought", id);
    });
    // revêtement par type d'arme (cat = catégorie d'arme, "all" = par défaut) ; stocké en "all:x;pistol:y"
    this.onMessage("coat:select", (client, o) => {
      const me = client.userData.acc; progression.ensure(me);
      const { cat, coat } = typeof o === "string" ? { cat: "all", coat: o } : o || {};
      if (typeof coat !== "string" || !me.unlocked.coats.includes(coat) || !/^[a-z0-9]{1,12}$/.test(String(cat))) return client.send("toast", { type: "error", text: "Ce revêtement n'est pas débloqué." });
      const map = Object.fromEntries(String(me.coat || "").split(";").filter(Boolean).map(x => x.includes(":") ? x.split(":") : ["all", x]));
      if (coat === "none" && cat !== "all") delete map[cat]; else map[cat] = coat;
      me.coat = Object.entries(map).map(([k, v]) => `${k}:${v}`).join(";"); accounts.save(me); this.sendMe(client, me);
    });
    // récompenses montrées au salon
    this.onMessage("recomp:vues", (client, cles) => {
      if (!Array.isArray(cles)) return; const me = client.userData.acc; progression.ensure(me);
      progression.vuesRecompenses(me, cles.slice(0, 80).map(String)); accounts.save(me); this.sendMe(client, me);
    });
    this.onMessage("bag:select", (client, bag) => {
      const me = client.userData.acc; progression.ensure(me);
      if (typeof bag !== "string" || !me.unlocked.bags.includes(bag)) return client.send("toast", { type: "error", text: "Ce sac n'est pas débloqué." });
      me.bag = bag; accounts.save(me); this.sendMe(client, me); this.pushParty(this.parties.get(this.online.get(me.id)?.partyId)); this.pushToFriendsOf(me);
    });
    // ---- Arbre de compétences ----
    this.onMessage("skill:up", (client, id) => {
      const me = client.userData.acc, err = progression.raiseSkill(me, String(id || ""));
      if (err) return client.send("toast", { type: "error", text: err });
      this.sendMe(client, me); for (const room of registry.rooms.values()) room.refreshAccount?.(me.id);
    });
    this.onMessage("skill:reset", client => {
      const me = client.userData.acc; progression.resetSkills(me); this.sendMe(client, me);
      for (const room of registry.rooms.values()) room.refreshAccount?.(me.id);
      client.send("toast", { type: "ok", text: "Compétences réinitialisées : tous tes points sont revenus." });
    });
    // ---- Écran de chargement équipé ----
    // effet d'élimination / traînée de jetpack équipés (« none » : celui de base)
    this.onMessage("cosmetic:select", (client, m) => {
      const me = client.userData.acc; progression.ensure(me); const type = m?.type, id = String(m?.id || "");
      const list = type === "killfx" ? "killfx" : type === "trail" ? "trails" : null; if (!list) return;
      if (id !== "none" && !me.unlocked[list].includes(id)) return client.send("toast", { type: "error", text: "Cet objet n'est pas débloqué." });
      if (type === "killfx") me.killfx = id; else me.trail = id; accounts.save(me); this.sendMe(client, me);
    });
    this.onMessage("pose:select", (client, id) => {
      const me = client.userData.acc; progression.ensure(me);
      if (typeof id !== "string" || (id !== "none" && !me.unlocked.poses?.includes(id))) return client.send("toast", { type: "error", text: "Cette pose n'est pas débloquée." });
      me.pose = id; accounts.save(me); this.sendMe(client, me); this.pushParty(this.parties.get(this.online.get(me.id)?.partyId)); this.pushToFriendsOf(me);
    });
    this.onMessage("loading:select", (client, id) => {
      const me = client.userData.acc; progression.ensure(me);
      if (typeof id !== "string" || !me.unlocked.loadings.includes(id)) return client.send("toast", { type: "error", text: "Cet écran de chargement n'est pas débloqué." });
      me.loading = id; accounts.save(me); this.sendMe(client, me);
    });
    this.onMessage("skin:select", (client, skin) => {
      const me = client.userData.acc;
      if (!accounts.selectSkin(me, skin)) return client.send("toast", { type: "error", text: "Ce skin n'est pas débloqué." });
      this.sendMe(client, me); this.pushParty(this.parties.get(this.online.get(me.id)?.partyId)); this.pushToFriendsOf(me); // les amis hors du groupe voient aussi ton perso au salon
    });

    // ---------- Présence ----------
    this.onMessage("status", (client, { status, roomId } = {}) => {
      const me = client.userData.acc, o = this.online.get(me.id);
      if (!o) return;
      o.status = status === "playground" ? "playground" : status==="minuit" && require("../../shared/minuit").OPEN ? "minuit" : status === "piaule" ? "piaule" : "lobby";
      o.roomId = o.status === "playground" ? String(roomId || "") : null;
      const party = this.parties.get(o.partyId);
      if (o.status !== "lobby") party?.ready?.delete(me.id);
      if (party && party.leader === me.id) { party.roomId = o.roomId; this.syncRoomAccess(party); }
      this.pushParty(party); this.pushToFriendsOf(me);
    });

    // ---------- Salons ----------
    this.onMessage("party:invite", (client, id) => {
      const me = client.userData.acc, o = this.online.get(me.id), party = this.parties.get(o?.partyId);
      const target = this.online.get(id);
      if (!party || !me.friends.has(id)) return;
      if (!target) return client.send("toast", { type: "error", text: "Ce joueur n'est pas en ligne." });
      if (party.members.has(id)) return client.send("toast", { type: "info", text: "Il est déjà dans ton salon." });
      party.invited.add(id);
      const room = party.roomId && registry.rooms.get(party.roomId); if (room) room.allow(id);
      target.client.send("partyInvite", { partyId: party.id, from: me.name, inGame: !!party.roomId });
      client.send("toast", { type: "ok", text: "Invitation envoyée." });
    });
    // demander à rejoindre le salon d'un ami : le chef de ce salon approuve ou refuse
    this.onMessage("party:request", (client, friendId) => {
      const me = client.userData.acc, fo = this.online.get(String(friendId));
      if (!me.friends.has(String(friendId)) || !fo) return client.send("toast", { type: "error", text: "Cet ami n'est pas en ligne." });
      const party = this.parties.get(fo.partyId); if (!party) return;
      if (party.members.has(me.id)) return client.send("toast", { type: "info", text: "Tu es déjà dans ce salon." });
      const leader = this.online.get(party.leader); if (!leader) return;
      party.requests ||= new Map(); const last = party.requests.get(me.id) || 0;
      if (Date.now() - last < 15000) return client.send("toast", { type: "info", text: "Demande déjà envoyée, patiente un peu." });
      party.requests.set(me.id, Date.now());
      leader.client.send("partyRequest", { partyId: party.id, id: me.id, name: me.name });
      client.send("toast", { type: "ok", text: "Demande envoyée au chef du salon." });
    });
    this.onMessage("party:approve", (client, m = {}) => {
      const me = client.userData.acc, o = this.online.get(me.id), party = this.parties.get(o?.partyId), id = String(m.id || "");
      if (!party || party.leader !== me.id || !party.requests?.has(id)) return;
      party.requests.delete(id); const target = this.online.get(id); if (!target) return;
      if (!m.ok) return target.client.send("toast", { type: "info", text: `${me.name} a refusé ta demande.` });
      party.invited.add(id); const room = party.roomId && registry.rooms.get(party.roomId); if (room) room.allow(id);
      target.client.send("partyApproved", { partyId: party.id, by: me.name, inGame: !!party.roomId });
    });
    this.onMessage("party:accept", (client, partyId) => {
      const me = client.userData.acc, party = this.parties.get(partyId);
      if (!party) return client.send("toast", { type: "error", text: "Ce salon n'existe plus." });
      if (!party.invited.has(me.id) && party.privacy !== "public") return client.send("toast", { type: "error", text: "Salon privé : il te faut une invitation." });
      this.joinParty(me, party);
    });
    this.onMessage("party:join", (client, partyId) => {
      const me = client.userData.acc, party = this.parties.get(partyId);
      if (!party) return client.send("toast", { type: "error", text: "Ce salon n'existe plus." });
      if (party.privacy !== "public" && !party.invited.has(me.id)) return client.send("toast", { type: "error", text: "Salon privé : il te faut une invitation." });
      this.joinParty(me, party);
    });
    this.onMessage("party:leave", (client) => {
      const me = client.userData.acc, o = this.online.get(me.id), party = this.parties.get(o?.partyId);
      if (!party || party.members.size <= 1) return;
      this.leaveParty(me.id); this.createParty(me.id); this.pushToFriendsOf(me);
    });
    this.onMessage("party:kick", (client, id) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id || id === me.id || !party.members.has(id)) return;
      this.leaveParty(id); this.createParty(id); this.pushToFriendsOf(accounts.byId.get(id));
      this.notify(id, { type: "info", text: "Tu as été retiré du salon." });
    });
    // ---- changement de serveur : le chef emmène son groupe (le serveur du chef compte pour tout le groupe) ----
    this.onMessage("backup:req", client => { const acc = client.userData?.acc; if (acc) client.send("backup", accounts.backupOf(acc)); }); // copie toute fraîche avant de partir
    this.onMessage("party:move", (client, m = {}) => {
      const me = client.userData?.acc, party = me && this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id || typeof m.server !== "string" || !/^wss?:\/\/\S{3,200}$/.test(m.server)) return;
      for (const id of party.members) if (id !== me.id) this.online.get(id)?.client.send("party:move", { server: m.server, key: String(m.key || "").slice(0, 40), leader: me.id, by: me.name });
    });
    this.onMessage("party:host", (client, key) => { // le chef, arrivé sur le nouveau serveur, ouvre son salon à ceux qui le suivent
      const me = client.userData?.acc, party = me && this.parties.get(this.online.get(me.id)?.partyId);
      if (party && party.leader === me.id && typeof key === "string") party.followKey = key.slice(0, 40);
    });
    this.onMessage("party:follow", (client, m = {}) => {
      const me = client.userData?.acc, lo = this.online.get(String(m.leader || "")), party = lo && this.parties.get(lo.partyId);
      const ok = !!(me && party && party.leader === m.leader && party.followKey && party.followKey === String(m.key || ""));
      if (ok) { party.invited.add(me.id); this.joinParty(me, party); }
      client.send("party:followed", { ok });
    });
    this.onMessage("party:privacy", (client, privacy) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id) return;
      party.privacy = privacy === "public" ? "public" : "private";
      this.syncRoomAccess(party); this.pushParty(party);
      for (const m of party.members) this.pushToFriendsOf(accounts.byId.get(m));
    });
    // ne pas participer : on reste dans le salon (hologramme blanc) et on regardera la partie en spectateur
    this.onMessage("party:spectate", (client, on) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId); if (!party) return;
      party.spec ||= new Set(); if (on) party.spec.add(me.id); else party.spec.delete(me.id);
      this.pushParty(party);
    });
    // ---- Décharge : le chef choisit le niveau (ou l'infini), tout le salon le voit ----
    this.onMessage("party:dsel", (client, o = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id) return;
      party.dsel = o && o.off ? null : o && o.inf ? { inf: true, extra: !!o.extra, city:!!o.city, ultimate:DCH.roster(o.ultimate,!!o.city) } : o && o.mut ? { mut: true } : { lvl: Math.max(1, Math.min(DCH.NLEVELS, Number(o.lvl) || 1)), extra: !!(o && o.extra) };
      this.pushParty(party);
    });
    // ---- Braquage : contrat (lieu × difficulté) ou tournée infinie ----
    const contrat = o => o?.inf ? { inf: true } : { lieu: HEIST.BY_LIEU.has(String(o?.lieu)) ? String(o.lieu) : HEIST.LIEUX[0].id, diff: Math.max(1, Math.min(5, Math.round(Number(o?.diff)) || 1)) };
    this.onMessage("party:hsel", (client, o = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId); if (!party || party.leader !== me.id) return;
      party.hsel = o?.off ? null : contrat(o); if (party.hsel) party.dsel = null; this.pushParty(party);
    });
    this.onMessage("heist:start", (client, o = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId); if (!party || party.leader !== me.id) return;
      const spec = party.spec || new Set(), n = [...party.members].filter(id => this.online.has(id) && !spec.has(id)).length; if (n > 4) return client.send("toast", { type: "error", text: "Braquage : 4 joueurs au maximum." });
      const c = contrat(o); client.send("heist:go", { ...c, lieu: c.lieu || HEIST.lieuOf(Math.floor(Math.random() * 0xffffff), 1), diff: c.diff || 1, spectators: [...spec].filter(id => party.members.has(id)) });
    });
    this.onMessage("dch:start", (client, o = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id) return;
      progression.ensure(me);
      const present = [...party.members].filter(id => this.online.has(id) && !(party.spec || new Set()).has(id)).map(id => accounts.byId.get(id)).filter(Boolean);
      if (present.length > 4) return client.send("toast", { type: "error", text: "Décharge : 4 joueurs au maximum." });
      const spectators = [...(party.spec || [])].filter(id => party.members.has(id));
      if (o.inf) {
        if(o.ultimate) {
          const ultimate=DCH.roster(o.ultimate,!!o.city);
          if(!ultimate || !DCH.ultimateUnlocked(me) || present.some(a=>!DCH.ultimateUnlocked(a))) return client.send("toast",{type:"error",text:"Chaque joueur doit finir Cauchemar et Extra 5. Sélectionne au moins un zombie."});
          return client.send("dch:go",{inf:true,ultimate,city:!!o.city,spectators});
        }
        if(o.city)return client.send("dch:go",{inf:true,city:true,spectators});
        if (o.extra && present.some(a => !DCH.extraDone(a, 3))) return client.send("toast", {type:"error",text:"Chaque joueur doit terminer le niveau 3 en Extra."});
        const locked = present.filter(a => !DCH.infUnlocked(a));
        if (locked.length) return client.send("toast", { type: "error", text: `Mode Infini impossible : ${locked.map(a => a.name).join(", ")} n'${locked.length > 1 ? "ont" : "a"} pas terminé le niveau ${DCH.INF_UNLOCK}.` });
        return client.send("dch:go", { inf: true, extra: !!o.extra, spectators });
      }
      if (o.mut) { // mutation de la semaine : le chef doit avoir terminé le niveau MUT_UNLOCK
        if (!DCH.mutUnlocked(me)) return client.send("toast", { type: "error", text: `Termine le niveau ${DCH.MUT_UNLOCK} de Décharge pour jouer la mutation de la semaine.` });
        return client.send("dch:go", { mut: true, spectators });
      }
      const lvl = Math.max(1, Math.min(DCH.NLEVELS, Number(o.lvl) || 1));
      if (o.extra) { // niveau Extra : le niveau doit être terminé
        if (!DCH.extraUnlocked(me, lvl)) return client.send("toast", { type: "error", text: `Termine le niveau ${lvl} pour débloquer sa version Extra.` });
        return client.send("dch:go", { lvl, extra: true, spectators });
      }
      if (lvl > DCH.levelOfAcc(me)) return client.send("toast", { type: "error", text: `Tu n'as pas encore débloqué le niveau ${lvl}.` });
      for (const a of present) if (a.id !== me.id && DCH.levelOfAcc(a) < lvl) this.notify(a.id, { type: "info", text: `⚠️ Tu es niveau ${DCH.levelOfAcc(a)} et tu vas lancer le niveau ${lvl} de Décharge (une victoire ne débloque que ton niveau suivant).` });
      client.send("dch:go", { lvl, spectators });
    });
    // vote avant une partie en mode (1v1, 2v2, 1v2) : carte (ou « aléatoire ») et, en 1v2, qui joue seul
    this.onMessage("vote:start", (client, o = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id || party.vote) return;
      const rule = MX.PLAYERS[o.mode]; if (!rule) return;
      if (o.mode === "lava" && !MX.lavaOpen()) return client.send("toast", { type: "error", text: "L'événement « Le sol est de la lave » est terminé." });
      if (o.mode === "cochon" && !AC.ouvert()) return client.send("toast", { type: "error", text: "Attrape-cochon est terminé." });
      const players = [...party.members].filter(id => !(party.spec || new Set()).has(id) && this.online.has(id));
      if (players.length < rule[0] || players.length > rule[1]) return client.send("toast", { type: "error", text: rule[0] === rule[1] ? `Il faut exactement ${rule[0]} joueurs (hors spectateurs) pour ce mode : vous êtes ${players.length}.` : `Ce mode se joue de ${rule[0]} à ${rule[1]} joueurs (hors spectateurs) : vous êtes ${players.length}.` });
      party.vote = { mode: o.mode, rounds: [3, 5, 7, 9].includes(+o.rounds) ? +o.rounds : 5, variant: ["snow", "night", "storm", "cycle"].includes(o.variant) ? o.variant : "", players, maps: {}, solo: {}, ends: Date.now() + 20000 };
      party.vote.timer = this.clock.setTimeout(() => this.resolveVote(party), 20000);
      this.pushVote(party);
    });
    this.onMessage("vote:cast", (client, o = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId), v = party?.vote;
      if (!v || !v.players.includes(me.id)) return;
      if (typeof o.map === "string") v.maps[me.id] = o.map;
      if (typeof o.solo === "string" && v.players.includes(o.solo)) v.solo[me.id] = o.solo;
      this.pushVote(party);
      if (v.players.every(id => v.maps[id] && (v.mode !== "1v2" || v.solo[id]))) this.resolveVote(party);
    });
    this.onMessage("vote:cancel", client => { const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId); if (party?.vote && party.leader === me.id) { party.vote.timer?.clear(); party.vote = null; this.pushVote(party); } });
    // « Prêt » : chaque membre clique JOUER ; quand tout le salon est prêt, le chef lance la partie automatiquement
    this.onMessage("party:ready", (client, on) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId); if (!party || party.roomId || party.vote) return;
      party.ready ||= new Set(); if (on) party.ready.add(me.id); else party.ready.delete(me.id);
      this.launchIfReady(party); this.pushParty(party);
    });
    if (require("../../shared/minuit").OPEN) this.onMessage("bis:invite",(client,roomId)=>{
      const me=client.userData.acc,party=this.parties.get(this.online.get(me.id)?.partyId);
      const r=require("./MinuitRoom").sessions.get(roomId);
      if(!party||!r||!r.joinable||r.crew.get(r.owner)?.acc!==me||Date.now()-(client.userData.bisInvitation||0)<5000)return;
      client.userData.bisInvitation=Date.now();
      for(const id of party.members){
        const o=this.online.get(id);
        if(id!==me.id&&o?.status==="lobby")o.client.send("bis:invite",{roomId,by:me.name});
      }
    });
    // La piaule : le propriétaire invite son groupe ; un pote du groupe peut aussi venir toquer tant qu'elle est ouverte
    const potes = (a, b) => { const p = this.parties.get(this.online.get(a)?.partyId); return !!p && p.members.has(a) && p.members.has(b); };
    this.onMessage("piaule:invite", client => {
      const me = client.userData.acc, r = PIAULE.parHote.get(me.id), party = this.parties.get(this.online.get(me.id)?.partyId), t = Date.now(); if (!party || !r || t - (client.userData.piauleInv || 0) < 5000) return; client.userData.piauleInv = t; let n = 0;
      for (const id of party.members) { const o = this.online.get(id); if (id === me.id || !["lobby", "piaule"].includes(o?.status)) continue; r.invites.add(id); n++; o.client.send("piaule:invite", { hote: me.id, by: me.name }); }
      client.send("toast", n ? { type: "ok", text: n > 1 ? `${n} potes invités.` : "Ton pote est invité." } : { type: "info", text: "Personne de ton groupe n'est libre. Invite d'abord des amis dans ton groupe." });
    });
    this.onMessage("piaule:liste", client => { const me = client.userData.acc, L = []; for (const [id, r] of PIAULE.parHote) if (id !== me.id && potes(me.id, id) && (!r.p.ferme || r.invites.has(me.id))) L.push({ id, nom: r.hote.name, n: r.gens.size }); client.send("piaule:liste", L.slice(0, 20)); });
    this.onMessage("piaule:entre", (client, id) => {
      const me = client.userData.acc, r = PIAULE.parHote.get(String(id)); if (!r || r.finie || !(r.invites.has(me.id) || !r.p.ferme && potes(me.id, r.hote.id))) return client.send("toast", { type: "info", text: "Cette piaule est fermée." });
      r.invites.add(me.id); client.send("piaule:ok", { roomId: r.roomId, nom: r.hote.name });
    });
    this.onMessage("party:start", (client, { roomId } = {}) => {
      const me = client.userData.acc, party = this.parties.get(this.online.get(me.id)?.partyId);
      if (!party || party.leader !== me.id || !registry.rooms.has(roomId)) return;
      party.roomId = roomId; this.syncRoomAccess(party);
      for (const m of party.members) {
        const o = this.online.get(m);
        if (m !== me.id && o && o.roomId !== roomId) o.client.send("party:goto", { roomId, by: me.name });
      }
      this.pushParty(party);
    });
    this.onMessage("parties:list", (client) => {
      const mine = this.online.get(client.userData.acc.id)?.partyId;
      const list = [...this.parties.values()].filter(p => p.privacy === "public" && p.id !== mine && p.members.size).slice(0, 30).map(p => {
        const leader = accounts.byId.get(p.leader);
        return { id: p.id, leader: leader?.name || "?", size: p.members.size, inGame: !!p.roomId };
      });
      client.send("parties", list);
    });
  }

  onAuth(_client, options) {
    return accounts.login(options.token, options.name, options.backup); // lève "Pseudo déjà pris" / "Pseudo invalide"
  }
  sendMe(client, acc) {
    progression.ensure(acc);
    // quêtes déjà remplies par les statistiques (ex. quêtes ajoutées par une mise à jour) : validées tout de suite
    const news = progression.refresh(acc);
    if (news.length) { accounts.save(acc); client.send("unlock", { news }); }
    client.send("me", { id: acc.id, token: acc.token, name: acc.name, favorites: acc.favorites || [], ...progression.publicData(acc), skins: acc.unlocked.skins, prog: progression.PROG });
    client.send("backup", accounts.backupOf(acc));
  }

  /** Cadeaux reçus pas encore vus : une notification chacun, puis marqués comme vus. */
  deliverGifts(client, acc) {
    const list = (acc.giftsIn || []).filter(g => !g.seen); if (!list.length) return;
    for (const g of list) { g.seen = true; client.send("gift", { from: g.from, what: g.what, names: g.names || [] }); }
    accounts.save(acc); this.sendMe(client, acc);
  }

  onJoin(client, _options, acc) {
    const prev = this.online.get(acc.id);
    if (prev) { this.retiens(acc.id); prev.client.leave(4001); this.leaveParty(acc.id); }
    const c = this.coupures?.get(acc.id), salon = c && Date.now() - c.t < 60000 && this.parties.get(c.id); this.coupures?.delete(acc.id);
    client.userData = { acc };
    this.online.set(acc.id, { client, status: "lobby", roomId: null, partyId: null });
    const linked = accounts.relink(acc);
    this.sendMe(client, acc);
    this.clock.setTimeout(() => { if (this.online.get(acc.id)?.client === client) this.deliverGifts(client, acc); }, 2500); // après l'écran d'accueil
    if (salon) { if (c.chef && !salon.vote) salon.leader = acc.id; this.joinParty(acc, salon, true); } else this.createParty(acc.id);
    this.pushFriends(acc.id);
    this.pushToFriendsOf(acc); for (const a of linked) if (a !== acc && !acc.friends.has(a.id)) this.pushFriends(a.id);
  }

  /** Coupure ou page rechargée : son salon (et son rôle de chef) l'attend une minute. */
  retiens(accId) {
    const party = this.parties.get(this.online.get(accId)?.partyId), autres = party ? this.attendus(party.id) : []; if (!party || (party.members.size < 2 && !autres.length)) return;
    (this.coupures ||= new Map()).set(accId, { id: party.id, chef: party.leader === accId && !autres.some(c => c.chef), t: Date.now() });
  }
  /** Membres coupés que ce salon attend encore. */
  attendus(partyId) { return [...(this.coupures?.values() || [])].filter(c => c.id === partyId && Date.now() - c.t < 60000); }

  onLeave(client, consented) {
    const acc = client.userData?.acc;
    if (acc && this.online.get(acc.id)?.client === client) {
      acc.seen = Date.now(); accounts.save(acc, true);
      if (!consented) this.retiens(acc.id);
      this.leaveParty(acc.id);
      this.online.delete(acc.id);
      this.pushToFriendsOf(acc);
    }
  }

  // ---------- Salons : logique ----------
  createParty(accId) {
    const party = { id: crypto.randomUUID().slice(0, 8), leader: accId, members: new Set([accId]), invited: new Set(), privacy: "private", roomId: null };
    this.parties.set(party.id, party);
    const o = this.online.get(accId); if (o) o.partyId = party.id;
    this.pushParty(party);
    return party;
  }

  joinParty(acc, party, retour = false) {
    const o = this.online.get(acc.id); if (!o || o.partyId === party.id) return;
    this.leaveParty(acc.id);
    if (!party.members.size) { party.leader = acc.id; party.roomId = null; } // tout le salon avait été coupé : le premier revenu le rouvre
    party.members.add(acc.id); party.invited.delete(acc.id); o.partyId = party.id;
    const room = party.roomId && registry.rooms.get(party.roomId);
    if (room) { room.allow(acc.id); if (!retour && o.roomId !== party.roomId) o.client.send("party:goto", { roomId: party.roomId, by: accounts.byId.get(party.leader)?.name }); }
    for (const m of party.members) if (m !== acc.id) this.notify(m, { type: "ok", text: `${acc.name} ${retour ? "est revenu dans" : "a rejoint"} le salon.` });
    this.pushParty(party); this.pushToFriendsOf(acc);
  }

  /** Tout le salon est prêt : le chef lance la partie. */
  launchIfReady(party) {
    if (!party.ready?.size || party.roomId || party.vote) return;
    const present = [...party.members].filter(id => this.online.has(id));
    if (present.length && present.every(id => party.ready.has(id))) { party.ready.clear(); this.online.get(party.leader)?.client.send("party:launch"); }
  }
  leaveParty(accId) {
    const o = this.online.get(accId), party = this.parties.get(o?.partyId);
    if (!party) return;
    if (party.vote) { // on vote à plusieurs : si un votant s'en va, la partie n'aurait plus tous ses joueurs
      o?.client.send("vote", null);
      if (party.vote.players.includes(accId)) { party.vote.timer?.clear(); party.vote = null; this.pushVote(party); for (const id of party.members) if (id !== accId) this.notify(id, { type: "info", text: "Vote annulé : un joueur a quitté le salon." }); }
    }
    party.members.delete(accId); party.ready?.delete(accId); party.spec?.delete(accId); if (o) o.partyId = null;
    if (!party.members.size) {
      // tout le monde coupé en même temps (même box) : le salon vide les attend, puis disparaît
      if (this.attendus(party.id).length) this.clock.setTimeout(() => { if (!party.members.size) this.parties.delete(party.id); }, 61000); else this.parties.delete(party.id);
      return;
    }
    if (party.leader === accId) {
      party.leader = [...party.members][0];
      const lo = this.online.get(party.leader); party.roomId = lo?.roomId || null;
    }
    this.launchIfReady(party); this.pushParty(party);
  }

  syncRoomAccess(party) {
    const room = party.roomId && registry.rooms.get(party.roomId);
    if (!room) return;
    room.setPublic(party.privacy === "public");
    for (const m of party.members) room.allow(m);
    for (const i of party.invited) room.allow(i);
  }

  pushVote(party) {
    const v = party.vote, msg = v ? { mode: v.mode, rounds: v.rounds, variant: v.variant, players: v.players.map(id => ({ id, name: accounts.byId.get(id)?.name || "?" })), maps: v.maps, solo: v.solo, ends: v.ends } : null;
    for (const m of party.members) this.online.get(m)?.client.send("vote", msg);
  }
  resolveVote(party) {
    const v = party.vote; if (!v) return; v.timer?.clear(); party.vote = null;
    const pickTop = obj => { const c = {}; for (const x of Object.values(obj)) c[x] = (c[x] || 0) + 1; const max = Math.max(0, ...Object.values(c)); const top = Object.keys(c).filter(k => c[k] === max); return top.length ? top[Math.floor(Math.random() * top.length)] : null; };
    const ids = v.mode === "lava" ? MX.LAVA.maps : v.mode === "cochon" ? AC.CARTES.map(c => c.id) : require("../maps").list().map(m => m.id);
    let map = pickTop(v.maps) || "random"; if (map === "random" || !ids.includes(map)) map = ids[Math.floor(Math.random() * ids.length)]; // « aléatoire » gagnant : une carte au hasard
    const teams = {}, P = [...v.players].sort(() => Math.random() - 0.5);
    if (v.mode === "1v2") { const solo = pickTop(v.solo) || P[0]; for (const id of P) teams[id] = id === solo ? 0 : 1; }
    else if (!MX.FFA.has(v.mode)) P.forEach((id, i) => { teams[id] = i % 2; });
    const msg = { mode: v.mode, rounds: v.rounds, variant: v.variant, map, teams, spectators: [...(party.spec || [])].filter(id => party.members.has(id)) };
    for (const m of party.members) this.online.get(m)?.client.send("vote:done", msg);
    this.pushVote(party);
  }
  pushParty(party) {
    if (!party) return;
    const members = [...party.members].map(id => {
      const a = accounts.byId.get(id), o = this.online.get(id);
      return { id, name: a?.name, skin: a?.skin || "default", bag: a?.bag || "none", pose: a?.pose || "none", status: o?.status || "offline", leader: id === party.leader, spec: !!party.spec?.has(id), ready: !!party.ready?.has(id), dlvl: DCH.levelOfAcc(a), xinf: DCH.extraDone(a,3), dinf: DCH.infUnlocked(a) };
    });
    if (party.ready) for (const id of party.ready) if (!party.members.has(id)) party.ready.delete(id); // membre parti : plus « prêt »
    const msg = { id: party.id, leader: party.leader, privacy: party.privacy, roomId: party.roomId, members, dsel: party.dsel || null, hsel: party.hsel || null };
    for (const m of party.members) this.online.get(m)?.client.send("party", msg);
  }

  // ---------- Amis : logique ----------
  acceptFriend(me, other) {
    accounts.befriend(me, other); accounts.save(me, true); accounts.save(other, true);
    this.notify(me.id, { type: "ok", text: `${other.name} est maintenant ton ami.` });
    this.notify(other.id, { type: "ok", text: `${me.name} a accepté ta demande d'ami.` });
    this.pushFriends(me.id); this.pushFriends(other.id);
  }

  notify(id, toast) { this.online.get(id)?.client.send("toast", toast); }

  /** Titre écouté en ce moment (Spotify), ou null. */
  listening(o) { const np = o?.np; return np?.playing && np.title && Date.now() - np.at < 120000 ? { t: np.title, a: np.artist } : null; }

  /** Fiche d'un ami pour me. Compte pas encore revenu depuis une mise à jour : dernière fiche connue, hors ligne (away). */
  describe(id, me) {
    const a = accounts.byId.get(id);
    if (!a) return { id, name: "Ami", skin: "default", bag: "none", tag: "", banner: "nuit", range: 0, dch: { done: 0, best: {}, infWave: 0 }, ...(me?.cards?.[id] || { noName: true }), pfp: "", online: false, away: true, status: "offline", roomId: null, partyId: null, partyPublic: false, partySize: 0 };
    const o = this.online.get(id), party = this.parties.get(o?.partyId);
    return { id, ...accounts.cardOf(a), pfp: a.pfp || "", online: !!o, np: this.listening(o), status: o?.status || "offline", roomId: o?.roomId || null,
             partyId: party?.id || null, partyPublic: party?.privacy === "public", partySize: party?.members.size || 0 };
  }

  pushFriends(id) {
    const o = this.online.get(id); const acc = accounts.byId.get(id);
    if (!o || !acc) return;
    const list = s => [...s].map(x => this.describe(x, acc));
    o.client.send("friends", { friends: list(acc.friends), incoming: list(acc.incoming), outgoing: list(acc.outgoing) });
    // copie du joueur à jour (amis et fiches), sans attendre la prochaine récompense : c'est elle qui survit aux mises à jour
    const links = [...acc.friends].sort().join() + "|" + [...acc.incoming].sort().join() + "|" + [...acc.outgoing].sort().join(), cards = accounts.refreshCards(acc);
    if (cards) accounts.save(acc, true);
    if ((cards || o.links !== links) && !o.backupT) o.backupT = this.clock.setTimeout(() => { o.backupT = null; if (this.online.get(id) === o) o.client.send("backup", accounts.backupOf(acc)); }, 1500);
    o.links = links;
  }

  pushToFriendsOf(acc) {
    if (!acc) return;
    for (const id of [...acc.friends, ...acc.incoming, ...acc.outgoing]) this.pushFriends(id);
  }
}

module.exports = { SocialRoom };
module.exports.SocialRoom.prototype.onUncaughtException = require("../garde-fou");
