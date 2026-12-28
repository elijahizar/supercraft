# M9 — Menu de modes et station à quatre pistes

**Dépend de** : M8. **Couvre** : choix du monde ouvert ou d'une station, quatre pistes balisées sur une montagne.

## But

Pouvoir choisir au lancement entre le monde ouvert infini et une station à un sommet avec quatre pistes — verte, bleue, rouge et noire — de difficulté croissante, et changer de terrain en jeu avec `Échap`.

## Fichiers

Créer : `src/world/pistes.ts`, `src/world/resort.ts`, `src/world/worlds.ts`, `src/world/surface.ts`, `src/render/markers.ts`, `src/ui/menu.ts`, `src/ui/menu.css`, `src/world/resort.test.ts`, `docs/adr/0010-resort-mode-and-menu.md`.
Modifier : `src/world/terrain.ts`, `src/world/chunks.ts`, `src/player/input.ts`, `src/player/skier.ts`, `src/player/camera.ts`, `src/render/trails.ts`, `src/render/tuning.ts`, `src/ui/hud.ts`, `src/ui/hud.css`, `src/main.ts`, `docs/architecture.md`, `CONTEXT.md`, `docs/PROGRESS.md`.

## Contrat

`docs/architecture.md` : §1 modules purs, §2 contrats `pistes`/`resort`/`worlds`, §3 boucle et entrées, §4 terrain et station, §6 obstacles, §7 pics et spawn, §8 chunks, §10 skieur et caméra, §12 rendu, §14 HUD et menu.

## Critères d'acceptation

- [x] Menu au lancement avec 5 choix (Monde ouvert, verte, bleue, rouge, noire), clavier et clic souris ; `Échap` le rouvre en jeu et la simulation est en pause menu ouvert.
- [x] La station a un sommet unique et déterministe ; les quatre pistes descendent du sommet à la base, avec des pentes croissantes et des largeurs décroissantes.
- [x] Les couloirs vert, bleu et rouge sont dégagés ; la piste noire garde des rochers épars après la zone de départ.
- [x] Des balises colorées marquent les bords des quatre pistes et le HUD affiche le mode ou la piste avec sa pastille.
- [x] Choisir un mode remplace terrain, chunks, skieur, traces et caméra sans recharger ni erreur console ; `R`/`T` ramènent au bon départ selon le mode.
- [x] `npm run typecheck`, `npm test` et `npm run build` passent.
- [x] Aucune dépendance runtime ajoutée.
- [x] Vérification visuelle : menu de lancement et une piste de la station, sans erreur console.
