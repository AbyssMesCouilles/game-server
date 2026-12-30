// Vague 3, lot « ecrans » : quatre écrans de chargement. Marche à suivre : RECETTE.md, § 10. Modèles : les scènes s1_ecran_… de loadscreens.js.
// Ce fichier n'importe RIEN : loadscreens.js lui passe ses décors (argument D).

/** D = { THREE, mesh, mat, glowM, gradientTex, glowSprite, shadowBlob, giant, clouds, balloon, biplane, lolly, sweets, cake, skyThrone, PINK, MINT, CREAM, GOLD, SKY }.
 *  Rend { s1_ecran_x: { sky, ground, fog, hemi, key, rim, soft: true, srgb: true, vig, props: () => […], chars: […], cam, fov, bloom } }.
 *  Garde la forme « deux espaces, identifiant: { ». Sans title ni sub, la vignette peut se faire au banc (RECETTE.md, § 10). */
export const ecrans = D => ({
});
