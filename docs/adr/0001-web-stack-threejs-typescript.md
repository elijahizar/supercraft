# Stack : navigateur, Three.js, TypeScript

Supercraft est une application web construite avec Three.js, TypeScript strict et Vite, plutôt qu'avec un moteur à installer (Godot, Unity) ou un langage compilé (Rust, Bevy). L'objectif de la V1 est d'être jouable vite et partageable sans installation ; le terrain et la physique étant écrits sur mesure (ADR-0002, ADR-0006), un moteur de jeu n'apporterait que du temps de configuration.

## Options écartées

- Godot 4 : terrain voxel à écrire soi-même, installation obligatoire.
- Rust avec Bevy : performances supérieures, cycle de développement bien plus lent.

## Conséquences

- Tout le rendu passe par `three` ; toute autre dépendance runtime demande une décision consignée ici.
- La performance repose sur un maillage par chunks économique (`docs/architecture.md` §8), sans moteur physique ni rendu lourd.
