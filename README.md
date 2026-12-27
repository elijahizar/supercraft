# Supercraft

Jeu de ski free ride dans un monde voxel infini enneigé, jouable dans le navigateur.
Troisième personne, clavier seul, esthétique « Minecraft » : neige lissée pour glisser, blocs pour les falaises, les sapins et les rochers.

## Lancer

```sh
npm install
npm run dev
```

Ouvrir l'adresse affichée (par défaut `http://localhost:5173`). Ajouter `?seed=12` à l'URL pour retrouver le même monde.

## Commandes de jeu

| Touche | Effet |
|---|---|
| `A` / `D` ou `←` / `→` | Tourner ; se mettre travers pour freiner |
| `W` | Pousser sur le plat |
| `Maj` | Tuck : moins de traînée, plus de vitesse |
| `Espace` | Sauter |
| `R` | Remonter au pic le plus proche |
| `T` | Revenir au point de départ |
| `H` | Afficher ou masquer l'aide |
| `M` | Couper ou rétablir le son |
| `F3` | Statistiques de performance |

## Vérifier

```sh
npm run typecheck   # types
npm test            # tests des modules purs
npm run build       # version de production, dans dist/
```

## Documentation

| Document | Rôle | Quand le lire |
|---|---|---|
| [`AGENTS.md`](AGENTS.md) | Règles de travail, lecture minimale, définition de « terminé » | Agents, à chaque session |
| [`CONTEXT.md`](CONTEXT.md) | Vocabulaire du domaine | Quand un terme prête à confusion |
| [`docs/v1-spec.md`](docs/v1-spec.md) | Ce que fait la V1 et sa recette | Pour connaître le périmètre |
| [`docs/architecture.md`](docs/architecture.md) | Comment c'est construit : contrats, algorithmes, réglages | Section par section, à la demande |
| [`docs/adr/`](docs/adr/) | Pourquoi les décisions structurantes ont été prises | Avant de revoir un choix |
| [`docs/tasks/`](docs/tasks/README.md) | Briefs des jalons M0 à M7 et mode d'emploi | Pour lancer un jalon |
| [`docs/PROGRESS.md`](docs/PROGRESS.md) | État d'avancement, prochain jalon, points ouverts | À chaque reprise |

L'état d'avancement et le prochain jalon sont dans [`docs/PROGRESS.md`](docs/PROGRESS.md).
