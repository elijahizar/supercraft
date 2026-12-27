# M0 — Scaffold

**Dépend de** : rien. **Couvre** : F9 (seed dans l'URL).

## But

Un projet qui démarre : boucle de jeu, ciel de neige, vérifications en place, dépôt git.

## Fichiers

Créer : `package.json`, `tsconfig.json`, `index.html`, `.gitignore`, `src/main.ts`, `src/render/sky.ts`. Rien d'autre.

## Contenu

- Dépendance : `three`. Développement : `vite`, `typescript`, `vitest`, `@types/three`. Pas de `vite.config.ts` tant qu'aucun réglage n'est nécessaire.
- Scripts : `dev` (`vite`), `build` (`tsc --noEmit && vite build`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `preview` (`vite preview`).
- `tsconfig.json` : `strict`, `noUnusedLocals`, `noUnusedParameters`, `target` ES2022, `moduleResolution` `bundler`, `lib` DOM, `types: ["vite/client"]`, `include: ["src"]`.
- `index.html` : `lang="fr"`, conteneur plein écran du canvas, `<div id="hud">` vide au-dessus, titre « Supercraft ».
- `src/main.ts` : renderer WebGL (`pixelRatio` plafonné à 2), scène, caméra perspective (fov 70), redimensionnement. Seed lue dans l'URL (`?seed=`), sinon aléatoire, affichée dans la console. Boucle : accumulateur à pas fixe de 1/120 s, fonction `step` vide, 8 steps au plus par image, rendu à chaque image.
- `src/render/sky.ts` : `createSky(scene)`, comme décrit en §12 « Ciel » de `docs/architecture.md`.
- Git : `git init` si le dossier n'est pas encore un dépôt, `.gitignore` (`node_modules/`, `dist/`), premier commit « M0 — scaffold ».

## Critères d'acceptation

- [x] Après `npm install`, `npm run dev` affiche un ciel uni, sans erreur dans la console, et la seed y est affichée.
- [x] Avec `?seed=12`, deux chargements affichent la même seed.
- [x] `npm run typecheck`, `npm test` (aucun test, aucune erreur) et `npm run build` passent.
- [x] `node_modules/` et `dist/` sont ignorés par git.
- [x] `docs/PROGRESS.md` est à jour.
