# M2 — Rendu du monde

**Dépend de** : M1. **Couvre** : F1 (monde sans raccords, brouillard), F10 (fluidité du monde affiché).

## But

Le monde existe à l'écran : neige lissée, falaises cubiques, sapins et rochers en blocs, chargés autour de la caméra.

## Fichiers

Créer : `src/render/textures.ts`, `src/render/tuning.ts` (`RENDER_TUNING`), `src/world/mesher.ts`, `src/world/chunks.ts`.
Modifier : `src/main.ts`, `src/render/sky.ts`, `src/world/terrain.ts` (réglages uniquement).

## Contrat

`docs/architecture.md` : §8 (maillage et streaming), §12 (« Atlas », « Ciel », « Réglages »), §15 (budget).

## Étapes

1. Atlas pixel art et `tileUV`.
2. `buildChunkGeometry` : triangles de neige, roche sur les faces raides, sapins en boîtes avec chapeaux de neige, rochers.
3. `ChunkManager` : file triée par distance, deux chunks et 6 ms au plus par image, déchargement avec `dispose`.
4. `src/main.ts` : caméra provisoire fixe, 40 m au-dessus du spawn et le regardant ; mise à jour des chunks autour d'elle.
5. `src/render/sky.ts` : brouillard linéaire calé sur la distance de vue.
6. Compteur d'images/s affiché dans la console, une ligne par seconde. M7 le remplacera par un affichage `F3`.

## Critères d'acceptation

- [ ] Aucun raccord ni trou entre chunks ; une capture d'écran au spawn le confirme.
- [ ] Les sapins et les rochers sont des cubes, les pentes skiables sont lisses, les zones très raides se lisent comme des marches de blocs.
- [ ] Le bord des chunks est invisible grâce au brouillard.
- [ ] Chargement complet au spawn en moins de 3 s ; 55 images/s au moins, caméra immobile.
- [ ] `npm run typecheck`, `npm test` et `npm run build` passent.
- [ ] `docs/PROGRESS.md` est à jour.

## Point de vigilance

Si le rendu des falaises déçoit, ne pas cumuler les essais : noter dans « Points ouverts » de `docs/PROGRESS.md` la piste suivante — coins non arrondis et texture `rock` sur les faces raides — et laisser la décision à l'utilisateur.
