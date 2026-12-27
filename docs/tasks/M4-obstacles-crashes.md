# M4 — Obstacles et chutes

**Dépend de** : M3. **Couvre** : F4 (chutes) ; les arbres deviennent solides pour F1.

## But

Les sapins et les rochers sont solides ; un impact ou un mauvais atterrissage couche le skieur, qui se relève sur place.

## Fichiers

Modifier : `src/player/skiPhysics.ts`, `src/player/skiPhysics.test.ts`, `src/player/skier.ts`, `src/main.ts`. Ne rien créer d'autre.

## Contrat

`docs/architecture.md` : §9 (bloc « obstacles » et paragraphe « Chutes »), §10 (poses de chute et de relèvement, clignotement).

## Étapes

1. `stepSki` : collisions avec le cylindre d'un arbre et le cube d'un rocher, grâce de spawn, événements `crash` et `getup`.
2. Chutes à l'atterrissage : dérive supérieure à `crashAngle` ou impact vertical supérieur à `crashFallSpeed` ; durée prolongée par l'impact.
3. `skier.ts` : pose de chute, retour à la pose debout au relèvement, clignotement pendant la grâce.
4. `src/main.ts` : vérifier que `R` et `T` posent bien `graceTimer`.

## Tests (vitest, `Ground` factice contenant un arbre)

- À 10 m/s, traverser un arbre produit `crash` (cause `obstacle`) ; le skieur reste immobile pendant `crashDuration`, puis reçoit `getup`.
- À 3 m/s, il est repoussé sans chute.
- Pendant la grâce, aucune collision.
- Atterrir avec 90° de dérive produit `crash` (cause `landing`) ; avec 20°, rien.

## Critères d'acceptation

- [ ] `npm test` et `npm run typecheck` passent.
- [ ] En jeu : percuter un sapin à vitesse couche le skieur, qui se relève sur place environ 1,5 s plus tard ; à faible vitesse, le tronc le bloque.
- [ ] Une grande chute de falaise prolonge la chute ; jamais de game over ni de blocage définitif.
- [ ] `docs/PROGRESS.md` est à jour.
