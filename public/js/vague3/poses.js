// Vague 3, lot « poses » : huit poses de casier. Marche à suivre : RECETTE.md, § 5. Modèles : s1_trone … s1_zen dans lobbyAttitudes.js.
// Ce fichier n'importe RIEN : lobbyAttitudes.js et lobbyProps.js lui passent leurs mains, leurs bras et leurs aides (argument K).
// Contrôle du lot : LOT=poses node --test --test-force-exit test/vague3.test.cjs (vert quand le lot est fini).

// ===== GABARIT (posé par le socle) ===================================================================================
// Forme d'attente : chaque pose reprend telle quelle une attitude debout déjà livrée.
// Remplace chaque ligne marquée par ton objet (la forme exacte est rappelée au-dessus de chaque table), puis SUPPRIME ce bloc :
// le test de ton lot reste rouge tant que le mot « provisoire » est écrit quelque part dans ce fichier.
const provisoire=de=>({de});
// ===== fin du gabarit ================================================================================================

/** Liste du casier : {id:"s1_x",name:"Nom",season:1,wave:3,shop:true} (ou quest:true). Lignes DÉFINITIVES, posées par le socle : n'y touche pas. */
export const POSES=[
  {id:"s1_critique",name:"Critique de mode",season:1,wave:3,shop:true},
  {id:"s1_mesures",name:"Entre deux mesures",season:1,wave:3,shop:true},
  {id:"s1_sousvoile",name:"Sous voile",season:1,wave:3,quest:true},
  {id:"s1_mailles",name:"Maille après maille",season:1,wave:3,shop:true},
  {id:"s1_bolide",name:"Bolide en carton",season:1,wave:3,quest:true},
  {id:"s1_echelle",name:"La dernière de la rangée",season:1,wave:3,shop:true},
  {id:"s1_attente",name:"Vous êtes prêts ?",season:1,wave:3,shop:true},
  {id:"s1_retourne",name:"Parapluie retourné",season:1,wave:3,quest:true},
];

/** Attitudes : K = { hipL, hipR, pocL, pocR, backL, backR, crossR, crossL, chinR, elbowL, napeR, napeL, hairR, browR, heartR, heartL, kneeL, kneeR,
 *  DOWN_L, DOWN_R, AK_L, AK_R, FOLD_L, FOLD_R, UP_R, BACK_L, BACK_R, HIGH_R, HIGH_L, SIT, phoneR, cupR, stickR }. Rend { s1_x:{de,H,l,r,s,h,ft,ex,prop,g} }.
 *  Garde la forme « deux espaces, s1_x:{ » (sans espace après les deux-points). */
export const attitudes=K=>({
  s1_critique:provisoire("croise"),
  s1_mesures:provisoire("poches"),
  s1_sousvoile:provisoire("magazine"),
  s1_mailles:provisoire("mannequin"),
  s1_bolide:provisoire("timide"),
  s1_echelle:provisoire("rythme"),
  s1_attente:provisoire("videur"),
  s1_retourne:provisoire("naturel"),
});

/** Variantes pour les tenues à jupe : K = les mêmes, plus { ASSISE, PIEDS, COTE, EQUILIBRE, BALLON, visage }.
 *  Rend { longue: { s1_x: ["attitude de remplacement", { touches }] }, courte: { … } }. */
export const variantes=K=>({longue:{},courte:{}});

/** Objets : K = { T, mergeGeometries, paint, at, cyl, ball, torus, box, candy, line, ROSE, FRAISE, CREME, MENTHE, CIEL, OR, CHOCO, NUIT }.
 *  Rend { nom: { make: () => [[forme, couleur], …] } } (même forme que PROPS de lobbyProps.js). Préfixe tes noms par « v3_ ». */
export const objets=K=>({
});
