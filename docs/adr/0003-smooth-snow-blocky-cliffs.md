# Neige lissée, falaises cubiques

Le terrain est dessiné comme une surface continue — la hauteur exacte du bruit à chaque coin de mètre — et non comme des cubes pleins, car skier sur des marches d'un mètre rendrait la glisse saccadée. L'esthétique voxel est conservée par les blocs d'un mètre des arbres, des rochers et des falaises : là où la pente dépasse le seuil de falaise, les coins sont arrondis au mètre, ce qui produit des marches. Une seule fonction, `groundHeight`, définit le sol pour le rendu et pour la physique : le skieur est donc exactement sur la surface visible.

## Options écartées

- Cubes pleins partout : effet escalier sous les skis.
- Blocs de 0,5 m : huit fois plus de géométrie pour un escalier plus fin, pas une pente.

## Conséquences

- Le seuil de falaise reste au-dessus de 45°, faute de quoi les pentes skiables deviendraient des marches.
- Le sol est discontinu dans les falaises : le skieur y décolle des marches au lieu de glisser.
