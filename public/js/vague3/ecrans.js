// Vague 3, lot « ecrans » : quatre écrans de chargement. Marche à suivre : RECETTE.md, § 10. Modèles : les scènes s1_ecran_… de loadscreens.js.
// Ce fichier n'importe RIEN : loadscreens.js lui passe ses décors (argument D).
// Contrôle du lot : LOT=ecrans node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : un ciel en dégradé, un ballon, un nuage et une tenue déjà livrée.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
const provisoire = (D, haut, bas, tenue) => ({ sky: [[0, haut], [1, bas]], ground: 0xffe0ea, fog: [0xffe4ea, 18, 78], hemi: [0xf4fbff, 0xffa8c8, 1.7], key: [0xfff0cf, 2.8, [6, 9, 7]], rim: [0xff9fc6, 2.2, [-7, 4, -5]], soft: true, srgb: true, vig: .22,
  props: () => [D.balloon(3.2, 4, -12, 1.9, [D.PINK, D.CREAM, D.MINT], .5), D.clouds([[0, -1, -8, 10, 2.2, 5]])], chars: [{ skin: tenue, x: 0, z: .5, ry: .1 }], cam: [[.1, .95, 6], [.1, 1.75, -1]], fov: 42, bloom: true });
// ===== fin du gabarit ================================================================================================

/** D = { THREE, mesh, mat, glowM, gradientTex, glowSprite, shadowBlob, giant, clouds, balloon, biplane, lolly, sweets, cake, skyThrone, PINK, MINT, CREAM, GOLD, SKY }.
 *  Rend { s1_ecran_x: { sky, ground, fog, hemi, key, rim, soft: true, srgb: true, vig, props: () => […], chars: […], cam, fov, bloom } }.
 *  Garde la forme « deux espaces, s1_ecran_x: { ». Sans title ni sub (c'est le choix du plan) : la vignette se fait au banc (RECETTE.md, § 10). */
export const ecrans = D => ({
  s1_ecran_defile: provisoire(D, "#2f8fd0", "#ffc4d8", "s1_alizee"),
  s1_ecran_orchestre: provisoire(D, "#5a3a8a", "#ffb37a", "s1_jules"),
  s1_ecran_releve: provisoire(D, "#141a44", "#5a3f8f", "s1_nobi"),
  s1_ecran_bande: provisoire(D, "#3fb8c8", "#fff0c8", "s1_yumi"),
});
