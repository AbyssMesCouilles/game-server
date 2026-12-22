// Durées des fichiers sources. La chorégraphie et le son partagent la même horloge.
// Drop de Watcha Watcha : attaque du premier 808, mesurée dans le fichier à 5 ms près (avant : 5,030 s → le boom et
// l'enceinte partaient ~0,5 s avant la musique)
export const DROP = 5.555;
export const specialTracks = [
  { id: "watchawatcha", label: "Watcha Watcha", icon: "🔊", dur: 31.393 },
  { id: "ohreally", label: "Oh Really?", icon: "🪩", dur: 26.773 },
  { id: "pinkdiamond", label: "Pink Diamond", icon: "💎", dur: 24.869 },
  { id: "coconus", label: "Coconus", icon: "🥥", dur: 15.302 },
  { id: "92i", label: "92i", icon: "💸", dur: 8.29 },
].map(e => ({ ...e, music: true, quest: true, shop: true, weekly: true, rar: "super" }));
