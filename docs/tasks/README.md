# Briefs de jalons

Chaque brief rend un agent autonome sur un jalon : but, fichiers, contrat à respecter, étapes, critères d'acceptation. Elle ne dépend que d'`AGENTS.md` et, si elle le dit, de sections ciblées de `docs/architecture.md`.

## Lancer un jalon

Ouvrir une nouvelle session et lui donner ce prompt, en adaptant le numéro :

> Lis `AGENTS.md`, puis `docs/PROGRESS.md`, puis exécute la brief `docs/tasks/M1-terrain-core.md`. Termine par la mise à jour de `docs/PROGRESS.md`.

## Ordre

```
M0 ─► M1 ─► M2 ─► M3 ─► M4 ─► M5 ─► M6 ─► M7 ─► M8 ─► M9 ─► M10
```

- Un jalon par session ; un seul agent à la fois sur `src/main.ts`.
- M3 a besoin du monde à l'écran : faire M2 d'abord.
- Les briefs indiquent leurs dépendances réelles, au cas où un jalon devrait être repris seul.

## Règles

- Une brief décrit le résultat attendu, pas le code : l'agent choisit l'implémentation dans le cadre d'`AGENTS.md`.
- Un critère d'acceptation non atteint reste décoché et rejoint « Points ouverts » de `docs/PROGRESS.md`. Rien ne se déclare fait à moitié.
- Un changement de contrat ou de décision passe par `docs/architecture.md` ou un ADR, jamais par une modification silencieuse d'une brief déjà exécutée.
