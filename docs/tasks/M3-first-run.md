# M3 — Première descente

**Dépend de** : M2. **Couvre** : F2 (glisse), F3 (skieur), F5 (remontée), F10 (fluidité en jeu).

## But

Le jalon qui compte : on skie. Physique carve arcade, skieur animé, caméra qui suit, remontée au pic.

## Fichiers

Créer : `src/player/input.ts`, `src/player/skiPhysics.ts`, `src/player/skiPhysics.test.ts`, `src/player/skier.ts`, `src/player/camera.ts`.
Modifier : `src/main.ts`. `index.html` contient déjà `#hud` : ne pas le modifier.

## Contrat

`docs/architecture.md` : §2 (`SkiState`, `SkiInput`, `Ground`, `SkiEvent`, `stepSki`), §3 (boucle et touches `R`, `T`), §9 (algorithme et `SKI_TUNING`), §10 (skieur et caméra). À lire en entier avant de coder.

## Étapes

1. `skiPhysics.ts` et ses tests, avec un `Ground` factice (plan, pente uniforme) — sans rendu.
2. `input.ts` : clavier vers `SkiInput` et `actions` ; touches `A`/`D` et `←`/`→`, `W`, `Maj`, `Espace`, `R`, `T`.
3. `src/main.ts` : brancher la boucle du §3. État initial : `createSkiState(spawnPoint, downhillYaw)`, puis `graceTimer = 0.5`.
4. `skier.ts` : modèle en boîtes, poses, ombre.
5. `camera.ts` : suivi du §10.
6. Régler `SKI_TUNING` en jouant ; consigner chaque valeur modifiée dans `docs/PROGRESS.md`.

## Tests (vitest, `Ground` factice)

- Sur un plan, un skieur lancé à 10 m/s ralentit puis s'arrête ; il ne passe jamais sous le sol.
- Sur une pente à 25° : cap vers le bas, la vitesse augmente ; cap à travers, elle diminue ; un écart de 90° la ramène sous 3 m/s en moins de 1,5 s — la gravité laisse une petite glisse latérale, un arrêt complet n'est pas attendu en pente.
- Sur un plan, un écart de 90° arrête le skieur.
- `jump` produit `jump` puis `land`.
- `yaw` diminue avec `steer = 1` et augmente avec `steer = -1`.

## Critères d'acceptation

- [ ] `npm test` et `npm run typecheck` passent.
- [ ] En jeu : `D` tourne à droite vu de derrière ; le tuck va plus vite ; le travers freine ; le saut décolle et atterrit ; `W` fait avancer sur le plat.
- [ ] `R` place sur un pic, skis face à la descente ; `T` ramène au spawn.
- [ ] Le skieur reste posé sur la neige visible : il ne flotte pas et ne s'enfonce pas dans les pentes.
- [ ] 55 images/s au minimum en descente.
- [ ] `docs/PROGRESS.md` est à jour, réglages modifiés compris.

## Hors périmètre

Collisions avec les arbres et les rochers, chutes (M4) ; score et HUD (M5).
