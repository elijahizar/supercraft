# M8 — Physique v2 : forces, atterrissages et figures

**Dépend de** : M7. **Couvre** : refonte de la glisse (F2), atterrissages (F4), base des figures.

## But

Une glisse crédible et tolérante au clavier : carve et dérapage émergent des forces, décollages naturels sur les bombés, atterrissages jugés sur l'orientation réelle des skis, et figures aériennes possibles.

## Fichiers

Créer : `src/player/skiTuning.ts`, `skiMath.ts`, `skiGround.ts`, `skiAir.ts`, `skiCrash.ts`, `skiTricks.test.ts`, `docs/adr/0009-force-based-ski-and-air-tricks.md`.
Modifier : `src/player/skiPhysics.ts`, `skiPhysics.test.ts`, `input.ts`, `skier.ts`, `runScore.test.ts`, `main.ts`, `ui/hud.ts`, `docs/architecture.md`, `CONTEXT.md`, `docs/PROGRESS.md`.

## Contrat

`docs/architecture.md` : §1 modules purs, §2 contrats `skiPhysics`, §3 entrées, §9 physique, §10 skieur.

## Critères d'acceptation

- [x] `npm run typecheck`, `npm test` et `npm run build` passent (47 tests).
- [x] Carve aligné à vitesse modérée ; à haute vitesse, braquer fort dérape et freine davantage que tout droit.
- [x] Un bombé fait décoller sans saut ; l'atterrissage dépend de l'inclinaison, du cap et de l'impact normal.
- [x] Une vrille ou une rotation de 360° atterrit propre et émet `trick` ; 180° provoque une chute.
- [x] Un effleurement rapide d'un arbre ne fait pas chuter ; une chute glisse et ralentit avant `getup`.
- [x] Sans braquage, les décollages et atterrissages sur terrain bosselé conservent le cap.
- [x] Garder `W` (poussée) en descente ne déclenche pas de rotation avant au décollage ; il faut un nouvel appui en l'air.
- [x] En jeu : glisse, saut, vrille/rotation et chute visibles sans erreur console.
- [x] Aucune dépendance runtime ajoutée.
