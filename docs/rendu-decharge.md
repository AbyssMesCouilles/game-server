# Décharge · coût du rendu et des échanges

## Une horde de 54 zombies

Brave invisible, 1 920 × 1 080, RTX 4080 SUPER, ANGLE Direct3D 11, qualité haute, ombres actives, serveur local. Caméra fixe, 54 zombies maintenus sur place. Dans la même salle, quatre passages de 3,3 s dans l’ordre individuel, groupé, groupé, individuel. Le 1 % bas est l’inverse de la durée moyenne du centième d’images le plus lent.

| Scène et rendu | Appels | FPS des deux passages | 1 % bas | 99e centile en ms |
|---|---:|---:|---:|---:|
| Marcheurs, individuel | 194 | 1 165 / 1 172 | 538 / 551 | 1,7 / 1,7 |
| Marcheurs, groupé | 144 | 1 426 / 1 529 | 543 / 631 | 1,6 / 1,4 |
| Horde mixte, individuel | 232 | 933 / 979 | 241 / 430 | 2,0 / 2,0 |
| Horde mixte, groupé | 189 | 1 135 / 1 062 | 505 / 437 | 1,8 / 2,0 |

Les appels correspondent à la vue de départ. Pour chaque composition, trois angles ont été comparés en RGBA à pose identique après deux rendus de stabilisation. Aucun écart sur ces six comparaisons. L’essai de regroupement des corps a été écarté à cause de différences de pixels. Seuls les groupes de trois lueurs rigides ou plus à partir de huit mètres utilisent des instances. Les corps sans effet particulier de ces groupes partagent un matériau.

Un passage avec la horde mixte a eu un 1 % bas particulièrement faible. Ces essais courts isolent le dessin. Ils ne permettent pas de prévoir le gain en combat ni le comportement du serveur.

## Un fil de rendu séparé

Même configuration, 54 marcheurs, deux salles. Un worker de mesure a obtenu un contexte WebGL 2 sur OffscreenCanvas. Envoi puis retour d’un tampon réutilisé, 30 échauffements puis 200 allers-retours séquentiels par série pendant que le jeu tourne. Le transfert cède le tampon dans les deux sens. La copie duplique le tampon à l’aller et le transfère au retour. Valeurs en millisecondes, médiane / 99e centile.

| Limite | Contenu | Octets | Préparation | Transfert | Copie |
|---|---|---:|---:|---:|---:|
| Aucune | Vide | 0 | — | 0,8 / 1,8 | 0,8 / 1,6 |
| Aucune | Horde | 128 088 | 0,003 / 0,007 | 0,8 / 1,9 | 0,9 / 2,0 |
| Aucune | Scène | 169 364 | 0,007 / 0,013 | 0,8 / 2,0 | 0,9 / 2,2 |
| 360 (358 mesurés) | Vide | 0 | — | 2,8 / 4,2 | 2,8 / 3,8 |
| 360 | Horde | 128 088 | 0,003 / 0,007 | 2,8 / 4,0 | 2,8 / 4,1 |
| 360 | Scène | 164 536 | 0,007 / 0,010 | 2,8 / 4,1 | 2,8 / 4,0 |

Chaque objet fournit une matrice monde et une visibilité, chaque squelette unique fournit ses matrices d’os. La scène compte respectivement 533 et 462 objets pour 58 squelettes. Préparation chronométrée par séries de 30 écritures dans un tableau de flottants réutilisé. Les créations, suppressions, particules, textures, matériaux et le dessin dans le worker restent à mesurer.

Le temps de retour inclut l’attente du fil principal occupé par le jeu. À 360 FPS, même le message vide revient au bout d’environ une image. Attendre une réponse à chaque image risque donc de coûter une image entière. Cette expérience ne mesure ni le trajet aller seul ni la latence des commandes à l’écran.

Pour un prototype, garder les ressources fixes côté rendu, envoyer seulement les changements dans des tampons transférables et conserver au plus une mise à jour en attente. Remplacer une mise à jour obsolète par la plus récente. Garder les entrées, le réseau, le son et l’interface sur le fil principal. Comparer la latence entre commande et affichage, les images perdues et le 1 % bas en combat avant toute activation.
