# Avancement — Supercraft

À lire au début de chaque session, à mettre à jour à la fin de chaque jalon. Court, factuel, à jour : c'est le seul état d'avancement du projet.

## Jalons

| Jalon | Brief | État | Notes |
|---|---|---|---|
| M0 | [Scaffold](tasks/M0-scaffold.md) | fait | `test` = `vitest run --passWithNoTests` (aucun test en M0) |
| M1 | [Terrain pur](tasks/M1-terrain-core.md) | à faire | |
| M2 | [Rendu du monde](tasks/M2-terrain-rendering.md) | à faire | |
| M3 | [Première descente](tasks/M3-first-run.md) | à faire | Première version jouable |
| M4 | [Obstacles et chutes](tasks/M4-obstacles-crashes.md) | à faire | |
| M5 | [Score et HUD](tasks/M5-score-hud.md) | à faire | |
| M6 | [Ambiance](tasks/M6-atmosphere.md) | à faire | |
| M7 | [Finitions et recette](tasks/M7-polish-release.md) | à faire | |

États : à faire · en cours · fait. « En cours » s'accompagne du fichier en rédaction.

## Prochain jalon

M1 — Terrain pur.

## Réglages modifiés

Une ligne par valeur changée dans les tables de `docs/architecture.md` : réglage, ancienne et nouvelle valeur, raison.

- Aucun pour l'instant.

## Points ouverts

- Rendu des falaises (coins arrondis) à valider à l'œil en M2 ; le repli est décrit dans la brief.
- Ressenti de la glisse à régler en M3, puis en M7.
- Constantes de rendu locales (`main.ts`, `sky.ts`) à regrouper dans `RENDER_TUNING` lors de l'introduction de `src/render/tuning.ts`.

## Reprendre

1. Lire `AGENTS.md`.
2. Ouvrir la brief du prochain jalon et l'exécuter.
3. Mettre à jour ce fichier, puis passer au jalon suivant.
