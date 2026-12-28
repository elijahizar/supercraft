# M10 — Freinage, pistes sinueuses et objectif chronométré

**Dépend de** : M9. **Couvre** : frein au sol, tracés courbes avec bosses, arrivée chronométrée.

## But

Pouvoir ralentir et s'arrêter avec `S`/`↓` au sol, skier des pistes vivantes en S avec des bosses, et terminer chaque piste de la station sous une arche d'arrivée avec un temps et un meilleur temps par piste.

## Fichiers

Créer : `src/player/stationRun.ts`, `src/player/stationRun.test.ts`, `src/player/skiBrake.test.ts`, `src/ui/stats.ts`, `docs/adr/0011-brake-curves-objective.md`.
Modifier : `src/player/skiGround.ts`, `src/player/skiTuning.ts`, `src/player/skier.ts`, `src/world/pistes.ts`, `src/world/resort.ts`, `src/world/resort.test.ts`, `src/render/markers.ts`, `src/render/tuning.ts`, `src/ui/hud.ts`, `src/ui/hud.css`, `src/main.ts`, `docs/architecture.md`, `CONTEXT.md`, `docs/PROGRESS.md`, `docs/tasks/README.md`.

## Contrat

`docs/architecture.md` : §1 modules purs, §2 contrats `pistes` et `stationRun`, §3 boucle, §4 station courbe et bosses, §9 freinage, §12 balises et arche, §14 HUD et chrono.

## Critères d'acceptation

- [x] `S`/`↓` au sol freine et immobilise le skieur, y compris sur la pente noire ; `W` ne repart pas frein tenu ; en l'air, `S`/`↓` garde la rotation arrière.
- [x] Les quatre pistes serpentent (S amortis, nuls au départ et à l'arrivée) et portent des bosses d'autant plus marquées que la piste est difficile.
- [x] Les balises, obstacles et rochers suivent le couloir courbe ; une arche d'arrivée à damier marque la fin de chaque piste.
- [x] Le chrono démarre au départ de la piste, s'arrête au franchissement de l'arrivée dans le couloir, affiche temps, meilleur temps et progression, et un bandeau de résultat.
- [x] Le meilleur temps est conservé par piste dans le navigateur ; `R`/`T` relance un chrono neuf.
- [x] `npm run typecheck`, `npm test` et `npm run build` passent.
- [x] Aucune dépendance runtime ajoutée.
- [x] Vérification visuelle : piste courbe avec bosses et arche, HUD chrono et résultat, sans erreur console.
