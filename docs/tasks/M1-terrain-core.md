# M1 — Terrain pur

**Dépend de** : M0. **Couvre** : F1 et F9 (le monde), socle de F4 et F5.

## But

Le monde entier répond par des fonctions pures — hauteur, sol, obstacles, pics — testées sous Node, sans `three`.

## Fichiers

Créer : `src/world/noise.ts`, `src/world/terrain.ts`, `src/world/noise.test.ts`, `src/world/terrain.test.ts`. Rien d'autre.

## Contrat

`docs/architecture.md` : §2 (contrats de `noise.ts` et `terrain.ts`) et §4 à §7 (règles et valeurs initiales de `TERRAIN_TUNING`). À lire avant de coder.

## Étapes

1. Bruit : valeur 2D calculée depuis `hash2` (mélange entier 32 bits de la seed, du salt et des coordonnées), interpolation quintique ; `fbm` (lacunarité 2, gain 0,5, normalisé) ; `ridged` (crêtes `1 − |n|` pondérées par octave).
2. `rawHeight`, `slope`, `isCliff`. `cornerHeight` et `isCliff` peuvent être mémoïsés dans une `Map` bornée à 65 536 entrées.
3. `groundHeight` et `groundNormal`.
4. Sapins, rochers, `objectsNear`.
5. `nearestPeak`, `spawnPoint`, `downhillYaw`.

## Tests (vitest)

- Bruit : même seed donne les mêmes valeurs ; seed différente, valeurs différentes ; sorties dans les bornes annoncées.
- Sol : `groundHeight(ix, iz)` égale `cornerHeight(ix, iz)` sur 200 coins ; hors falaise, deux points distants de 0,1 m diffèrent de moins de 0,5 m.
- Obstacles : `objectsNear` est déterministe, sans doublon, et ne renvoie rien au-dessus de la ligne d'arbres.
- Pic : `nearestPeak` est un maximum local (ses huit voisins à 0,5 m ne sont pas plus hauts) ; `spawnPoint` est au-dessus de la ligne d'arbres.
- Distribution sur 10 000 points : les cibles du tableau du §4.

## Critères d'acceptation

- [ ] `npm test` passe en moins de 2 s.
- [ ] `npm run typecheck` passe ; ni `three` ni DOM dans les deux modules.
- [ ] Les cibles de distribution sont atteintes, ou l'écart est expliqué dans `docs/PROGRESS.md` avec les valeurs essayées.
- [ ] `docs/PROGRESS.md` est à jour.
