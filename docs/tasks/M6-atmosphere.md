# M6 — Ambiance

**Dépend de** : M5. **Couvre** : F8.

## But

Neige qui tombe, traces de skis, vent et carre : le monde devient vivant.

## Fichiers

Créer : `src/render/snowfall.ts`, `src/render/trails.ts`, `src/audio/audio.ts`.
Modifier : `src/render/tuning.ts`, `src/player/input.ts` (touche `M`), `src/main.ts`.

## Contrat

`docs/architecture.md` : §12 (« Neige qui tombe », « Traces », « Réglages »), §13 (audio).

## Étapes

1. `snowfall.ts`.
2. `trails.ts`.
3. `audio.ts`.
4. `src/main.ts` : brancher les trois ; `unlock()` au premier `keydown`, `M` pour la sourdine, `crash()` à chaque événement `crash`.

## Critères d'acceptation

- [ ] La neige tombe autour de la caméra, sans à-coup quand on se déplace vite.
- [ ] Deux traces continues suivent les skis ; elles sont rompues pendant les sauts et les chutes, sans scintillement avec la neige.
- [ ] Avant toute touche, silence. Après : le vent monte avec la vitesse, la carre s'entend au sol et se tait en l'air ; `M` coupe tout.
- [ ] Aucune erreur dans la console ; 55 images/s au minimum.
- [ ] `npm run typecheck`, `npm test` et `npm run build` passent.
- [ ] `docs/PROGRESS.md` est à jour.
