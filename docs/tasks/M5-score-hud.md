# M5 — Score et HUD

**Dépend de** : M4. **Couvre** : F6 (score), F7 (HUD) ; achève F5.

## But

Chaque descente est scorée ; vitesse, altitude, dénivelé, score et record sont affichés ; l'aide est repliable.

## Fichiers

Créer : `src/player/runScore.ts`, `src/player/runScore.test.ts`, `src/ui/hud.ts`, `src/ui/hud.css`.
Modifier : `src/main.ts`. Ne pas modifier `index.html` : `#hud` existe déjà.

## Contrat

`docs/architecture.md` : §2 (contrat de `runScore.ts`), §3 (touches `R`, `T`, `H`), §11 (score), §14 (HUD).

## Étapes

1. `runScore.ts` et ses tests.
2. `hud.ts` : construction du DOM, mise à jour à 10 Hz, `H` pour l'aide.
3. `hud.css` : plein écran sans rien intercepter (`pointer-events: none`), texte blanc ombré, chasse fixe.
4. `src/main.ts` : `scoreStep` à chaque step de physique ; à chaque remontée, nouveau score et mise à jour du record.

## Tests (vitest)

- Distance cumulée, vitesse maximale, temps en l'air et dénivelé sont justes sur une séquence d'états et d'événements donnée.
- `runPoints` applique la formule ; un skieur immobile n'ajoute rien.

## Critères d'acceptation

- [ ] `npm test`, `npm run typecheck` et `npm run build` passent.
- [ ] En jeu : les cinq valeurs sont affichées et justes ; `R` ou `T` repart à zéro ; le record survit à un rechargement de la page.
- [ ] `H` masque et affiche l'aide ; le HUD ne gêne ni le clavier ni l'affichage.
- [ ] `docs/PROGRESS.md` est à jour.
