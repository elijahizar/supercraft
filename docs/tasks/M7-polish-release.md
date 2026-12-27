# M7 — Finitions et recette

**Dépend de** : M6. **Couvre** : F10 (budget de performance) et la recette finale de `docs/v1-spec.md`.

## But

Régler le ressenti, mesurer la performance, passer la recette de la V1 et livrer une version de production jouable.

## Fichiers

Modifier : `src/player/skiPhysics.ts` (`SKI_TUNING`), `src/world/terrain.ts` (`TERRAIN_TUNING`), `src/render/tuning.ts`, `src/world/mesher.ts`, `src/main.ts`, `README.md`, `docs/PROGRESS.md`. Ne rien créer.

## Contrat

`docs/v1-spec.md` : « Recette finale » et colonne « Critère d'acceptation ». `docs/architecture.md` : §15 (budget).

## Étapes

1. Ressenti : une longue descente de chaque type — pente large, couloir, vallée — puis ajuster `SKI_TUNING` et consigner chaque valeur.
2. Ombrage simple, sans ombres portées : teinter les sommets selon la face (dessus clair, côtés moyens, dessous sombre) avec `vertexColors`.
3. `F3` : images/s, appels de dessin et triangles (`renderer.info`), nombre de chunks. Ce remplace le compteur console de M2.
4. Mesurer le budget du §15. Si un plafond est dépassé, baisser `viewRadius` avant toute optimisation complexe.
5. Après `npm run build`, jouer cinq minutes sur `npm run preview`.
6. Passer la recette finale, relire `README.md`, clôturer `docs/PROGRESS.md`.

## Critères d'acceptation

- [ ] Chaque case de la recette finale de `docs/v1-spec.md` est cochée, ou son écart figure dans « Points ouverts ».
- [ ] Le budget du §15 est mesuré ; les valeurs sont consignées dans `docs/PROGRESS.md`.
- [ ] Aucune erreur dans la console pendant cinq minutes.
- [ ] `npm run typecheck`, `npm test` et `npm run build` passent.
- [ ] `README.md` correspond au jeu : lancement et commandes.
