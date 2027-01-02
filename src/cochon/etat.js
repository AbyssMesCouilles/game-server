// Attrape-cochon : ce que tout le monde voit du cochon et des chronos.
const { Schema, MapSchema, defineTypes } = require("@colyseus/schema");

class CochonJoueur extends Schema { constructor() { super(); this.garde = 0; this.manches = 0; } }
defineTypes(CochonJoueur, { garde: "uint8", manches: "uint8" }); // garde : dixièmes de seconde, 0 à 150

class CochonEtat extends Schema {
  constructor() {
    super();
    this.id = ""; this.ts = 0; this.x = this.y = this.z = this.ry = 0; this.acte = 0; this.peur = 0;
    this.tenu = ""; this.prise = 0; this.tire = ""; this.boosts = 0; this.cible = 3; this.joueurs = new MapSchema();
  }
}
defineTypes(CochonEtat, {
  id: "string", ts: "uint32", x: "float32", y: "float32", z: "float32", ry: "float32", acte: "uint8", peur: "uint8",
  tenu: "string", prise: "uint8", tire: "string", boosts: "uint16", cible: "uint8", joueurs: { map: CochonJoueur },
});
module.exports = { CochonJoueur, CochonEtat };
