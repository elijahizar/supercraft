# Spécification — Supercraft V1

Version 1 : une descente infinie, jouable vite. Ce document dit **quoi** ; `docs/architecture.md` dit comment ; `docs/adr/` dit pourquoi.

## Intention

Skier sans but imposé dans un monde enneigé qui ne s'arrête jamais, avec une glisse agréable dès la première minute et l'envie de recommencer.

## Fonctionnalités et critères joueur

Chaque critère se vérifie en jouant. La colonne « Jalon » indique la brief qui livre la fonctionnalité.

| # | Fonctionnalité | Critère d'acceptation | Jalon |
|---|---|---|---|
| F1 | Monde infini enneigé, style voxel | On skie dans n'importe quelle direction sans rencontrer de bord ; aucun raccord visible entre chunks ; le brouillard masque le chargement | M2 |
| F2 | Glisse carve arcade | En descente la vitesse augmente ; sur le plat elle diminue jusqu'à l'arrêt. `D` tourne à droite vu de derrière. Se mettre travers freine nettement. `Maj` élève la vitesse de pointe. `Espace` fait décoller puis atterrir. `W` fait avancer sur le plat | M3 |
| F3 | Skieur visible | Tuck, inclinaison dans les virages, pose de saut et de poussée se voient en jeu | M3 |
| F4 | Chutes | Un impact contre un arbre ou un rocher au-delà de 8 m/s, ou un atterrissage très de travers, couche le skieur environ 1,5 s puis le relève sur place. Une grande chute de falaise prolonge la chute. Aucun game over | M4 |
| F5 | Remontée | `R` place le skieur sur le pic le plus proche, skis face à la descente ; `T` le ramène au point de départ | M3 |
| F6 | Score | À chaque remontée, le score de la descente est enregistré et le record survit au rechargement de la page | M5 |
| F7 | HUD | Vitesse (km/h), altitude (m), dénivelé (m), score de la descente, record ; aide repliable avec `H` | M5 |
| F8 | Ambiance | Neige qui tombe autour de la caméra ; traces derrière les skis ; vent et carre audibles après la première touche ; `M` coupe le son | M6 |
| F9 | Reproductibilité | La même `?seed=` donne le même monde ; une autre seed en donne un autre | M0, M1 |
| F10 | Fluidité | 60 images/s visées sur GPU intégré ; aucun à-coup perceptible en skiant | M2, M7 |

## Commandes

| Touche | Effet |
|---|---|
| `A` / `D` ou `←` / `→` | Tourner ; se mettre travers pour freiner |
| `W` | Pousser sur le plat |
| `Maj` | Tuck |
| `Espace` | Sauter |
| `R` | Remonter au pic le plus proche |
| `T` | Revenir au point de départ |
| `H` | Afficher ou masquer l'aide |
| `M` | Couper ou rétablir le son |
| `F3` | Statistiques de performance |

## Score de descente

`points = arrondi(distance en m + 20 × vitesse max en m/s + 40 × temps en l'air en s)`

La descente commence au spawn et à chaque remontée.

## Hors V1

Multi-joueurs, mobile et tactile, casser ou poser des blocs, remontées mécaniques, cycle jour/nuit, sauvegarde du monde, faune et personnages, lacs gelés, circuits et chronos.

## Recette finale (M7)

- [ ] Chaque critère de F1 à F10 est validé en jouant, ou son écart figure dans « Points ouverts » de `docs/PROGRESS.md`.
- [ ] Après `npm install` et `npm run build`, `npm run preview` donne une version de production jouable.
- [ ] `npm run typecheck` et `npm test` passent.
- [ ] Le budget de `docs/architecture.md` §15 est mesuré et respecté, ou l'écart est noté.
- [ ] Aucune erreur dans la console du navigateur pendant cinq minutes de jeu.
