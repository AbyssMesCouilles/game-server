// Vie des cartes : personnages qui font quelque chose de logique selon l'endroit (fermier, file d'attente à l'aéroport,
// clients du centre commercial, survivants autour d'un feu…). Ce sont des passants du serveur : tout le monde voit la même
// chose, on peut les toucher (ils se recroquevillent ou fuient) et ils reviennent après un moment.
// Chaque acteur : { skin, at: [x, z, y?], ry, act } (immobile) ou { skin, route: [[x, z, y?, pause?, act?, ry?], …], act? (en marchant), speed }
// ou une file qui avance en bloc : { line: { path, n, gap, step, wait, acts: { [index du point]: act } }, skins }.
// Le Conteneur reste volontairement sans vie.

const P = Math.PI;
const ACTORS = {
  farm: [
    { skin: "fermier", at: [-26.6, -9.2], ry: -P / 2, act: "pitchfork" },
    { skin: "fermier", at: [25, -27.4], ry: P, act: "feed" },
    { skin: "mecano", at: [0.2, -12.1], ry: 0, act: "fix" },
    { skin: "explorateur", route: [[-15.5, -12], [-9, -16, 0, 4, "carry"], [-2, -19], [8, -24], [20, -29, 0, 5, "feed", P], [8, -22], [-6, -14]], act: "carry", speed: 1.1 },
  ],
  airport: [
    // file d'attente → portique de sécurité (fouille) → tapis à bagages → sortie par la porte est → retour par l'extérieur
    { line: { n: 7, gap: 1.15, step: 2.4, wait: 4.5, path: [[-33, 25.4], [-33, 27.4], [-38, 27.4], [-38, 29.0], [-33.4, 29.0], [-33, 31.3, 0, 0, "searched"], [-33, 33.6], [-27, 35.8], [-24.6, 35.6, 0, 0, "wait"],
      [-18, 36.4], [-15.4, 34], [-12, 34], [-11.5, 21], [-30, 21], [-33, 23.2]] }, skins: ["default", "vacancier", "gentleman", "pilote", "streameur", "infirmier", "cowboy"] },
    { skin: "soldat", at: [-34.2, 31.3], ry: P / 2, act: "search" },
    { skin: "gentleman", at: [-36, 42.6], ry: P, act: "desk" }, { skin: "infirmier", at: [-28, 42.6], ry: P, act: "desk" },
    { skin: "pilote", at: [-21.2, 28.2], ry: 0.4, act: "phone" }, { skin: "vacancier", at: [-19.5, 37.2], ry: P, act: "wait" },
    { skin: "pompier", at: [21, -6], ry: -2.2, act: "marshal" },
  ],
  mall: [
    { skin: "vacancier", route: [[-30, -14.5], [-22.8, -16.4, 0, 6, "shop", P], [-6, -14], [4.6, -16.4, 0, 5, "shop", P], [22, -14.5], [32, -6], [32, 6], [23, 16.4, 0, 6, "shop", 0], [5, 14.5], [-13.6, 16.4, 0, 5, "shop", 0], [-31, 14], [-32, 2]], speed: 1.15 },
    { skin: "lapin", route: [[30, 14.5], [13.4, 16.4, 0, 7, "shop", 0], [-4, 14.5], [-23, 16.4, 0, 5, "shop", 0], [-32, 6], [-30, -14.5], [-13.6, -16.4, 0, 6, "shop", P], [13.4, -16.4, 0, 4, "shop", P], [31, -12]], speed: 1.05 },
    { skin: "gentleman", route: [[-4, -14.5], [-32.2, -16.4, 0, 6, "shop", P], [-33, 0], [-26, 14.5], [-32.2, 16.4, 0, 5, "shop", 0], [0, 14.5], [32.2, 16.4, 0, 6, "shop", 0], [32, -14], [22.8, -16.4, 0, 5, "shop", P]], speed: 1.0 },
    { skin: "romantique", route: [[20, 14.5], [4.6, 16.4, 0, 5, "shop", 0], [-20, 14.5], [-31, -5], [-4.6, -16.4, 0, 6, "shop", P], [31, -14.5], [33, 8]], speed: 1.1 },
    { skin: "soldat", route: [[-35, 0], [-26, -12], [0, -13], [26, -12], [35, 0], [26, 12], [0, 13], [-26, 12]], speed: 1.0 },
    { skin: "mecano", at: [8.5, -12.8], ry: 0.3, act: "sweep" },
    { skin: "streameur", at: [-2.4, 3.6, 0.72], ry: 2.6, act: "sit" }, { skin: "default", at: [3.6, -1.2, 0.72], ry: -1.5, act: "phone" },
    { skin: "chef", at: [-29, 1.9], ry: P, act: "talk" }, { skin: "infirmier", at: [-29, -1.9], ry: 0, act: "talk" },
  ],
  village: [
    { skin: "fermier", at: [-17.6, 4.2], ry: 2.2, act: "talk" }, { skin: "cowboy", at: [-15.6, 2.6], ry: -0.9, act: "talk" },
    { skin: "chef", at: [-1, 26.8], ry: 0.5, act: "sweep" }, { skin: "explorateur", at: [11, 29], ry: -1.2, act: "feed" },
    { skin: "default", route: [[-19, -10], [-19, 12], [19, 12, 0, 4, "phone"], [21, -2], [31, -12], [-17, -14]], speed: 1.1 },
  ],
  forest: [
    { skin: "explorateur", at: [5.2, 3.1], ry: -2.0, act: "warm", prop: "campfire" }, { skin: "vacancier", at: [3.4, 5.1], ry: 2.6, act: "warm" },
    { skin: "commando", route: [[-9, 12], [-6, 39], [-25, 40], [-44, -11], [-38, -28], [-4, -33], [20, -17]], speed: 1.2 },
  ],
  cemetery: [
    { skin: "gentleman", at: [-1, 27.4], ry: P, act: "mourn" }, { skin: "romantique", at: [0.6, 27.6], ry: P, act: "mourn" },
    { skin: "mecano", at: [-31, -29], ry: 0.6, act: "dig" }, { skin: "pirate", route: [[3, 3], [1, 20], [27, 33], [40, 4], [31, -27]], speed: 0.8 },
  ],
  harbor: [
    { skin: "mecano", route: [[-8, -4.5], [-3, -3, 0, 3, "carry"], [24, 4], [26, 6, 0, 3, "carry"], [2, 0]], act: "carry", speed: 1.0 },
    { skin: "plongeur", route: [[-41, 1], [-31, 22, 0, 4, "phone"], [-6, -1], [-30, -36, 0, 3]], speed: 1.1 },
    { skin: "pompier", at: [-2.6, -30.5], ry: 0.4, act: "marshal" }, { skin: "fermier", at: [27, -36.5], ry: -2.4, act: "weld" },
  ],
  construction: [
    { skin: "artificier", at: [-22.6, -9], ry: 1.2, act: "hammer" }, { skin: "mecano", at: [19.6, -2.2], ry: -0.8, act: "weld" },
    { skin: "artificier", at: [-16.5, 14.4], ry: 0.4, act: "dig" }, { skin: "default", at: [30.2, -0.2], ry: -1.6, act: "phone" },
    { skin: "artificier", route: [[1, -29], [-16, -39, 0, 3, "carry"], [-22, -12], [-1, 1], [19, -4, 0, 3, "carry"], [38, -19]], act: "carry", speed: 1.0 },
  ],
  nuclear: [
    { skin: "toxique", route: [[-33, 12], [-26, 16, 0, 5, "weld"], [-12, -36], [5, 52], [37, 28, 0, 4, "phone"], [50, 12], [52, -8]], speed: 0.9 },
    { skin: "toxique", at: [-11, -35.6], ry: 0.8, act: "weld" }, { skin: "acier", at: [38.6, 29.4], ry: -2.4, act: "phone" },
  ],
  war: [
    { skin: "soldat", at: [-4, -11.6], ry: 0.4, act: "guard", w: "ar" }, { skin: "commando", at: [12.2, 13.6], ry: -2.6, act: "guard", w: "ak" },
    { skin: "soldat", route: [[-28, -43], [2, -43], [32, -43], [36, -15], [42, 21], [32, 45], [2, 45], [-28, 45], [-41, -5]], speed: 1.15, w: "ar" },
    { skin: "infirmier", at: [37.2, -24.6], ry: 2.6, act: "fix" },
  ],
  postapo: [
    { skin: "zombie", at: [-12.6, 16.4], ry: 1.9, act: "warm", prop: "barrel" }, { skin: "pyro", at: [-10.6, 17.6], ry: -2.6, act: "warm" }, { skin: "desert", at: [-10.4, 15], ry: -0.6, act: "warm" },
    { skin: "mecano", at: [24, 25.6], ry: -0.5, act: "dig" }, { skin: "toxique", route: [[-35, -35], [-16, -36], [4, -43], [25, -34], [43, -34], [23, 22], [-14, 38]], speed: 0.9 },
  ],
  nightparking: [
    { skin: "soldat", route: [[-8, 5], [-10, 20], [14, 29], [34, 20], [40, 2], [22, -11], [8, -20], [-32, -2]], act: "flashlight", speed: 0.9 },
    { skin: "gentleman", at: [9.2, -42], ry: 0.3, act: "phone" },
  ],
  city: [
    { skin: "streameur", at: [-35.2, 2.4], ry: 1.4, act: "guitar" }, { skin: "chef", at: [38.8, 2.2], ry: -1.6, act: "desk" },
  ],
};

/** Pose de chaque action côté client (voir character.js) ; les passants « accroupis » ont une boîte de tir plus basse. */
const CROUCHED = new Set(["dig", "fix", "weld", "feed"]);
/** Écarte un point du décor (caisses, murs) : spirale jusqu'à trouver de la place. */
function freeSpot(M, x, z, y = 0) {
  const ok = (px, pz) => !M.boxes.near(px - 0.45, pz - 0.45, px + 0.45, pz + 0.45).some(b => !b.pass && px > b.min[0] - 0.35 && px < b.max[0] + 0.35 && pz > b.min[2] - 0.35 && pz < b.max[2] + 0.35 && b.max[1] > y + 0.15 && b.min[1] < y + 1.6);
  if (ok(x, z)) return [x, z];
  for (let r = 0.5; r < 4; r += 0.5) for (let a = 0; a < 12; a++) { const px = x + Math.cos(a / 12 * P * 2) * r, pz = z + Math.sin(a / 12 * P * 2) * r; if (ok(px, pz)) return [+px.toFixed(2), +pz.toFixed(2)]; }
  return [x, z];
}
module.exports = { ACTORS, CROUCHED, freeSpot };
