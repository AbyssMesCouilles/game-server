// Vague 3, lot « poses » : huit poses de casier. Marche à suivre : RECETTE.md, § 5. Modèles : s1_trone … s1_zen dans lobbyAttitudes.js.
// Ce fichier n'importe RIEN : lobbyAttitudes.js et lobbyProps.js lui passent leurs mains, leurs bras et leurs aides (argument K).

/** Liste du casier : {id:"s1_x",name:"Nom",season:1,wave:3,shop:true} (ou quest:true). Garde cette forme exacte, sans espace. */
export const POSES=[
];

/** Attitudes : K = { hipL, hipR, pocL, pocR, backL, backR, crossR, crossL, chinR, elbowL, napeR, napeL, hairR, browR, heartR, heartL, kneeL, kneeR,
 *  DOWN_L, DOWN_R, AK_L, AK_R, FOLD_L, FOLD_R, UP_R, BACK_L, BACK_R, HIGH_R, HIGH_L, SIT, phoneR, cupR, stickR }. Rend { s1_x: { de, H, l, r, s, h, ft, ex, prop, g } }. */
export const attitudes=K=>({
});

/** Variantes pour les tenues à jupe : K = les mêmes, plus { ASSISE, PIEDS, COTE, EQUILIBRE, BALLON, visage }.
 *  Rend { longue: { s1_x: ["attitude de remplacement", { touches }] }, courte: { … } }. */
export const variantes=K=>({longue:{},courte:{}});

/** Objets : K = { T, mergeGeometries, paint, at, cyl, ball, torus, box, candy, line, ROSE, FRAISE, CREME, MENTHE, CIEL, OR, CHOCO, NUIT }.
 *  Rend { nom: { make: () => [[forme, couleur], …] } } (même forme que PROPS de lobbyProps.js). */
export const objets=K=>({
});
