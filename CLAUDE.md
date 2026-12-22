# Relais Claude Code — Prototype

Le joueur a demandé de suspendre les essais et de te laisser la suite. Base jouable `09f5bf5` (PR #3). La branche `codex/cadence` contient ce relais et un module de mesure expérimental avec ses tests. Le jeu et son bundle sont restés à la version de référence. Vérifier les changements intervenus sur main avant de reprendre.

## 1. Décharge en priorité

Le joueur signale encore des téléportations et des dégâts invisibles ou en retard quand beaucoup de zombies et de tirs convergent au même endroit. Conserver les validations serveur et le retour exact de chaque impact. Ne jamais masquer les dégâts pour gagner des FPS.

Premier essai local sur la version de référence, quatre joueurs dont un client graphique, 56 zombies groupés, 54 tirs de fusil par joueur espacés de 122 ms. Pour la reproductibilité, la trajectoire est imposée et les PV augmentés. L'IA complète et les morts en chaîne restent à tester.

- 216 tirs et 216 impacts côté serveur. Le client a reçu 216 événements zh, dont 54 personnels et 54 appels à hitFeedback. Cela ne garantit ni la visibilité des chiffres ni leur délai. Pas de téléportation reproduite dans ce scénario précis.
- 319 FPS moyens, 87 en 1 % low. Temps d’image médian 3 ms, p99 6,2 ms, maximum 84,9 ms dont 82,8 ms dans update + render. Médiane de 278 appels de dessin, maximum 328. Côté serveur onFire a pris au maximum 2,14 ms et broadcastPatch 0,81 ms. La cause du pic reste inconnue.
- Refaire à froid et à chaud, puis avec IA normale, vagues, plusieurs armes rapides, fusils à pompe, explosions, morts simultanées et un client lent. Horodater le tir, sa validation, zh, zk, l'état reçu, l'apparition effective du chiffre et la prochaine image. Comparer le total des dégâts validés aux PV perdus et vérifier la lisibilité quand les chiffres se superposent.
- Suivre `src/rooms/PlaygroundRoom.js` (onFire, shotFx), `src/horde.js` (stepZombies, separate, sync, hitTargets, damage), `public/js/hordeMotion.js` (horloge et interpolation), `public/js/dch.js` (snapshot, onHit, onKill, update, updateLabels) et `public/js/game.js` (onShot, hitFeedback, damageNumber). Vérifier le cas où l'impact arrive avant l'ajout du zombie ou avec sa suppression.
- Pistes à mesurer séparément. Un impact génère du sang rouge dans onShot et de l’ichor dans onHit. Regrouper les particules de `public/js/zombies.js` (Gore.ichor) dans un tampon partagé, éviter les effets visuels en double, étaler les poses de squelettes et limiter les mises à jour DOM des barres de vie inchangées. Mesurer aussi les premières compilations GPU, le son et les allocations. Garder les positions, PV et tirs synchronisés.

## 2. Cadence et compteur

L’exemple du joueur est 2 000 FPS illimités, 300 en 1 % low puis une forte baisse quand il limite à 360. Un plafond ajoute de l'attente et modifie l'échantillon. À 360, chaque image vise 2,78 ms. Mesurer les intervalles réels, le coût CPU et l'attente séparément, sans lisser les pics.

Sur Conteneur en local avec Brave sans fenêtre, VSync désactivée, 1100 × 640, mode performance, échelle 65 %, deux passages de 5,4 s à 360 FPS ont donné 211 et 204 en 1 % low. Maximum 6,4 et 6,2 ms. 19 et 25 intervalles sous 65 % du budget. Ces valeurs portent sur la boucle du jeu, pas sur l’écran du joueur. Sur City en mouvement, un pic de 65,5 ms à reproduire.

- Dans `public/js/main.js`, le tampon de 8 192 images couvre seulement 4,096 s à 2 000 FPS. Il garde aussi des mesures du plafond précédent. Intégrer séparément FrameWindow de `public/js/frameTiming.js` avec push(now, frameMs), lowFps() et clear() au changement de plafond effectif, de partie, de visibilité ou de focus. Utiliser les temps bruts avant plafonnement du dt physique. Éviter de reconstruire les tampons WebGL pour un simple changement de limite. Vérifier que l'actualisation du compteur de 100 à 2 000 ms ne change pas la mesure.
- driveFrames peut rattraper trop brutalement une image en retard. nextDeadline est une piste testée en isolation. L'essai complet avec MessageChannel et minuterie a supprimé les images trop rapprochées mais donné seulement 170 en 1 % low à 360 et une charge CPU excessive. Il a été retiré. Ne pas réappliquer ce patch en bloc.
- Un essai avec Web Worker et minuterie de secours a donné de 233 à 350 en 1 % low. Résultats variables et attente active sur le worker. Comparer le coût total CPU, éviter toute boucle d’attente intensive. Tester les plafonds 60, 120, 144, 180, 240, 360 et illimité, changements en pleine partie, focus et retour du lobby. Valider aussi sur le vrai lanceur WebView2, avec et sans VSync.

## Reproduire et livrer

Sur le poste Codex, dans le dossier parent du dépôt, les fichiers locaux hors Git sont `../pace.cjs`, `../motion.cjs`, `../crowd.cjs`, `../crowdhost.cjs`, `../host.cjs`, `../pace0.log`, `../motionBefore.log`, `../crowd1.log` et `../cadence-experiment.patch`. Ils utilisent Brave, playwright-core et un serveur local avec comptes simulés. Depuis la racine, exécuter séparément `node ../pace.cjs conteneur`, `node ../motion.cjs city` et `node ../crowd.cjs decharge`. Laisser la variable BASELINE absente pour tester le bundle local. Les essais de variantes wsafe et noh dépendent des noms minifiés d'un build temporaire.

Lancer `node --test test/combat.test.cjs test/frameTiming.test.cjs` puis `npm.cmd run build` avant les essais graphiques. Les quatre tests de frameTiming sont passés en isolation. Le lanceur habituel consomme `public/build/app.js`. Une fois la correction validée, inclure le bundle, vérifier le déploiement Europe et Maison et distinguer résultats locaux et mesures en ligne. Aucun nouveau déploiement pour ce relais.
