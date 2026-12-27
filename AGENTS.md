# AGENTS.md — Supercraft

Jeu de ski free ride dans un monde voxel infini enneigé, dans le navigateur.
Stack : Three.js, TypeScript strict, Vite. Documentation en français ; code, identifiants et noms de fichiers en anglais.

## Que lire — rien de plus

1. Ce fichier, à chaque session.
2. `docs/PROGRESS.md` : état, prochain jalon, points ouverts.
3. La brief du jalon en cours, dans `docs/tasks/`.
4. Les sections de `docs/architecture.md` citées par la brief.

`CONTEXT.md` donne le vocabulaire ; `docs/adr/` ne se lit que pour revoir une décision.

## Commandes

`npm install` · `npm run dev` · `npm run typecheck` · `npm test` · `npm run build` · `npm run preview`

## Plan du code

- `src/world/` : bruit et terrain purs, maillage, chunks.
- `src/player/` : physique pure, score pur, skieur, caméra, entrées.
- `src/render/` : atlas de textures, ciel, neige, traces, réglages de rendu.
- `src/ui/` : HUD. `src/audio/` : son. `src/main.ts` : assemblage et boucle.

## Règles de code

- Une seule dépendance runtime : `three`. Tout ajout est une décision à consigner dans `docs/adr/`.
- Modules purs, sans `three` ni DOM : `noise.ts`, `terrain.ts`, `skiPhysics.ts`, `runScore.ts`. Vecteurs : objets `{ x, y, z }` (type `Vec3`).
- Le monde est une fonction pure de la seed : aucun voxel stocké. Physique, traces, remontée et score ne lisent que `Terrain`, jamais l'état des chunks chargés.
- Réglages regroupés et uniques : `TERRAIN_TUNING`, `SKI_TUNING`, `RENDER_TUNING`. Aucun nombre magique ailleurs.
- Un fichier, une responsabilité, 250 lignes au plus. Les commentaires expliquent le pourquoi, jamais le code.
- Les documents de `docs/` ne changent que pour un contrat modifié (`architecture.md`) ou une décision revue (`adr/`).

## Périmètre d'une session

- Fais ce que dit la brief, rien de plus. Un besoin repéré ailleurs va dans « Points ouverts » de `docs/PROGRESS.md`.
- Brief ambiguë ou en contradiction avec `docs/architecture.md` : arrête-toi et pose la question.

## Définition de « terminé »

1. `npm run typecheck`, `npm test` et `npm run build` passent.
2. Les critères d'acceptation de la brief sont cochés ; ceux qui ne le sont pas figurent dans « Points ouverts ».
3. `docs/PROGRESS.md` est à jour : état des jalons, réglages modifiés, points ouverts.

## Économie de contexte

- Cherche avec grep ou glob, puis lis la plage utile (`offset`, `limit`). Ne lis jamais `node_modules/` ni `dist/`.
- Retouche avec `edit` ; ne réécris ni ne relis un fichier qui vient d'être écrit.
- Ne recopie ni document ni code dans tes réponses : cite `chemin:ligne`.
- Réponse finale en trois listes courtes : fichiers créés ou modifiés ; vérifications exécutées et leur résultat ; points ouverts.
- Vérification visuelle : `npm run dev` en arrière-plan puis une seule capture d'écran par jalon, à la fin, avec le navigateur intégré — sauf demande contraire de la brief.
