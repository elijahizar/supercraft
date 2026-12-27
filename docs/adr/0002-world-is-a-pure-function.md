# Le monde est une fonction pure de la seed

Bien que le jeu soit « style Minecraft », aucune grille de voxels n'est conservée : la hauteur du terrain et la position de chaque arbre ou rocher sont recalculées à la demande à partir de la seed. La V1 n'autorise pas l'édition de blocs (ADR-0004), donc rien n'exige de stocker le monde ; une fonction pure est plus petite, déterministe, testable sous Node, et sert aussi bien à la physique qu'au rendu, y compris sur des zones jamais affichées.

## Conséquences

- Physique, traces, remontée au pic et score ignorent totalement l'état des chunks chargés.
- Un chunk ne contient qu'une géométrie, détruite quand il sort de la vue.
- Ajouter l'édition de blocs plus tard demandera une couche de modifications posée par-dessus la fonction, pas une réécriture.
