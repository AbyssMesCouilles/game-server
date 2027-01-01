// Cette fonction de three.js (onBeforeCompile, onBeforeRender) a-t-elle été remplacée sur cet objet précis ?
// Object.hasOwn répondait à la même question tant que three.js ne posait jamais ces champs lui-même. Il les pose
// maintenant à la naissance, pour que tous les objets aient la même forme (tools/three-patches.js, 23).
// On compare au prototype de L'OBJET, pas à Material ou Object3D : une classe qui redéfinit la fonction pour tous
// ses objets (Swaying, sugarAtelier.js) ne comptait pas avec hasOwn, et ne compte toujours pas.
export const redefini = (o, nom) => o[nom] !== Object.getPrototypeOf(o)[nom];
