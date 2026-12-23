// Chariot élévateur : ajoute au Port et au Conteneur un chariot et un conteneur de 20 pieds à soulever (zones dégagées,
// vérifiées : aucune boîte, aucun conteneur ni objet posé). Idempotent. Les cartes publiées ne sont jamais régénérées.
// Usage : node tools/forklifts.js
"use strict";
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "public", "data", "maps");
const H = Math.PI / 2;
const PLACES = {
  harbor: { vehicles: [{ id: "f1", kind: "forklift", x: -5, z: 4, ry: H }], cargos: [{ id: "c1", x: 4, z: 4, ry: 0, color: "c0502a" }] },
  conteneur: { vehicles: [{ id: "f1", kind: "forklift", x: -14, z: 0, ry: H }], cargos: [{ id: "c1", x: -5, z: 0, ry: 0, color: "2f6b8a" }] },
};
for (const [id, P] of Object.entries(PLACES)) {
  const file = path.join(DIR, id + ".json"), raw = fs.readFileSync(file, "utf8"), M = JSON.parse(raw);
  if (M.vehicles) { console.log(id.padEnd(10), "déjà équipée"); continue; }
  M.vehicles = P.vehicles; M.cargos = P.cargos;
  fs.writeFileSync(file, JSON.stringify(M) + (raw.endsWith("\n") ? "\n" : ""));
  console.log(id.padEnd(10), "chariot élévateur et conteneur ajoutés");
}
