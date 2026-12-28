# Avancement — Supercraft

À lire au début de chaque session, à mettre à jour à la fin de chaque jalon. Court, factuel, à jour : c'est le seul état d'avancement du projet.

## Jalons

| Jalon | Brief | État | Notes |
|---|---|---|---|
| M0 | [Scaffold](tasks/M0-scaffold.md) | fait | `test` = `vitest run --passWithNoTests` (aucun test en M0) |
| M1 | [Terrain pur](tasks/M1-terrain-core.md) | fait | `noise.ts` et `terrain.ts` sans `three` ni DOM ; 14 tests, ~0,8 s |
| M2 | [Rendu du monde](tasks/M2-terrain-rendering.md) | fait | Atlas 5 tuiles ; 225 chunks chargés en ~2,0 s, 60 i/s ; capture seed 1116 |
| M3 | [Première descente](tasks/M3-first-run.md) | fait | Physique pure (8 tests) ; skieur et caméra de suivi ; spawn seed 1189 replié au-dessus de la ligne d'arbres dans `main.ts` (67,7 → 77,4 m, `terrain.spawnPoint()` inchangé) ; brouillard 67/118 reconfirmé en caméra de suivi |
| M4 | [Obstacles et chutes](tasks/M4-obstacles-crashes.md) | fait | Collisions cylindre d'arbre / cube de rocher, grâce de spawn, chutes obstacle et atterrissage (durée prolongée par l'impact, plafond 4 s) ; 28 tests ; aucun réglage `SKI_TUNING` modifié ; `skier.ts` et `main.ts` déjà conformes (vérifiés) |
| M5 | [Score et HUD](tasks/M5-score-hud.md) | fait | `runScore.ts` pur (7 tests) ; HUD 5 valeurs à 10 Hz, aide repliable (`H`), record `supercraft.v1.best` persistant ; 35 tests ; aucun réglage modifié ; `resolveSpawn` et `graceTimer = 0,5` conservés |
| M6 | [Ambiance](tasks/M6-atmosphere.md) | fait | `snowfall.ts`, `trails.ts`, `audio.ts` ; neige 1 200 points autour de la caméra, deux rubans continus rompus en l'air/chute, vent/carre/chute WebAudio, `M` sourdine ; `RENDER_TUNING` et `input.ts` déjà conformes (non modifiés) ; 35 tests ; capture seed 1189 à 60 i/s, aucune erreur console |
| M7 | [Finitions et recette](tasks/M7-polish-release.md) | fait | Ombrage par face (`vertexColors` : dessus 1, côtés 0,78, dessous 0,55) ; `F3` affiche i/s, appels, triangles (`renderer.info`) et chunks, compteur console retiré ; `viewRadius` 7 → 6 et brouillard 57/100 (255 chunks chargés mesurés à 7 > 225) ; budget §15 mesuré sous plafonds ; 5 min sur `preview` sans erreur console ; `SKI_TUNING`/`TERRAIN_TUNING` inchangés après descentes pente large/couloir/vallée ; 35 tests ; recette finale validée, écarts audio/F10 en points ouverts |
| M8 | [Physique v2](tasks/M8-physics-v2.md) | fait | Modèle de forces (carre/dérapage, contact par test de chute libre, décollage sur bombé, chute qui glisse) ; orientation quaternion, vrilles `A`/`D`, rotations `W`/`S`, atterrissage sur alignement et impact, événements `land` enrichi et `trick` ; atterrissages sans dérive de cap (`yaw += airSpin`, `stickAccel` pour absorber les bosses) ; rotations `W`/`S` sur nouvel appui en l'air pour éviter les flips involontaires en descente ; 47 tests ; `skier.ts` suit `state.quat` ; capture seed 1189 sans erreur console ; aucun ajout de dépendance |
| M9 | [Menu et station](tasks/M9-resort-mode.md) | fait | Menu 5 choix (Monde ouvert + 4 pistes) clavier/souris, pause, `Échap` ; station fixe à un sommet et 4 couloirs (verte 0,30/20 m, bleue 0,48/15 m, rouge 0,72/11 m, noire 0,95/7 m), épaules et détail atténué dans les couloirs ; pistes V/B/R dégagées, rochers épars sur la noire, balises fusionnées et HUD pastille + nom ; `surface.ts` partagé par les deux terrains ; 52 tests ; capture piste rouge sans erreur console ; aucune dépendance ajoutée |
| M10 | [Frein, courbes et objectif](tasks/M10-brake-curves-objective.md) | fait | Frein chasse-neige `S`/`↓` au sol (`snowplowFriction` 1,4 > pente noire 0,95), poussée bloquée frein tenu, rotation arrière conservée en l'air ; pistes en S amortis avec bosses par difficulté, couloirs/obstacles/balises courbes et arche d'arrivée à damier ; `stationRun.ts` pur (chrono, franchissement dans le couloir, meilleur temps par piste persisté) et HUD temps/meilleur/progression/bandeau ; `stats.ts` extrait de `main.ts` ; 63 tests ; aucune dépendance ajoutée |

États : à faire · en cours · fait. « En cours » s'accompagne du fichier en rédaction.

## Prochain jalon

Aucun — V1 livrée (M0 à M7 faits), physique v2 (M8), menu/station (M9) et frein/courbes/chrono (M10) en place.

## Réglages modifiés

Une ligne par valeur changée dans les tables de `docs/architecture.md` : réglage, ancienne et nouvelle valeur, raison.

- `TERRAIN_TUNING.massifAmplitude` : `110` → `140` — porter le haut du champ brut de ~136 m à ~164 m (cible §4 : ~165 m).
- `TERRAIN_TUNING.massifExponent` : `1.6` → `1.5` — accompagner l'amplitude en gardant une pente médiane de 23,9° et 1,3 % de falaises (seed 1, 10 000 points).
- `SKI_TUNING.friction` : `0.4` → `0.7` — freiner plus tôt sur le plat et en travers sans casser la glisse en pente.
- `SKI_TUNING.drag` : `0.006` → `0.02` — rendre le tuck perceptible et limiter les vitesses extrêmes en descente.
- `SKI_TUNING.tuckDrag` : `0.5` → `0.2` — donner un gain net au tuck par rapport à la glisse debout.
- `RENDER_TUNING.viewRadius` : `7` → `6` — plafond §15 : 255 chunks chargés mesurés en jeu à 7 (pour 225 attendus), 196 max à 6.
- `RENDER_TUNING.fogNear` : `67` → `57` — accompagner `viewRadius` 6 (chargement jusqu'à ~112 m) et garder la bordure dans le brouillard.
- `RENDER_TUNING.fogFar` : `118` → `100` — masquer les bords de chunks au-delà de 100 m.
- `SKI_TUNING.gravity` : `12` → `9.81` — gravité réelle du modèle à forces.
- `SKI_TUNING.friction` : `0.7` → retiré, remplacé par `snowFriction` `0.12` — frottement de semelle en coefficient de charge.
- `SKI_TUNING.grip` : `16` → retiré, remplacé par `carveGrip` `2.2` — accroche latérale maximale en coefficient de charge.
- `SKI_TUNING.drift` : `2.5` → retiré, remplacé par `skidFriction` `0.95`, `skidOnset` `0.18`, `skidFull` `0.5` — le dérapage vient de la saturation de la carre.
- `SKI_TUNING.drag` : `0.02` → `0.0045` — conserver une vitesse de pointe réaliste avec `gravity` 9,81.
- `SKI_TUNING.airDrag` : `0.1` → `0.35` — traînée en l'air proportionnée à la nouvelle traînée de base.
- `SKI_TUNING.airSteer` : `0.3` → retiré, remplacé par `spinRate` `7.5`, `flipRate` `6.5`, `angResponse` `10` — vitesses angulaires de vrille et rotation en l'air.
- `SKI_TUNING.turnRateBase` : `3.2` → `3.4` — permettre le décrochage en virage à haute vitesse tout en gardant des carves serrés.
- `SKI_TUNING.pushAccel` : `4` → `4.5` — retrouver une poussée franche face au nouveau frottement.
- `SKI_TUNING.snap` : `0.3` → retiré — le contact suit le test de chute libre et les décollages de bombé.
- `SKI_TUNING.crashAngle` : `60°` → retiré, remplacé par `landingAngle` `35°` et `landingTilt` `40°` — atterrissage jugé sur le cap et l'inclinaison réels.
- `SKI_TUNING.trickTolerance` : ajouté `0.3` — tolérance angulaire pour valider un tour complet.
- `SKI_TUNING.crashFriction` : ajouté `0.9` — glissade de chute qui ralentit au lieu de s'arrêter net.
- `SKI_TUNING.jumpSpeed` : `6.5` conservé, désormais impulsion le long de la normale du sol.
- `SKI_TUNING.stickAccel` : ajouté `18` — seuil de courbure où la carre décolle sur un bombé, sans micro-sauts sur les bosses.
- `TERRAIN_TUNING.resort*` : ajoutés `resortSeed` `2025`, `resortSummitHeight` `150`, `resortBaseHeight` `14`, `resortDetailAmplitude` `2.4`, `resortDetailScale` `26`, `resortDetailPisteFactor` `0.2`, `resortPisteBlend` `5`, `resortPisteClearance` `1.5`, `resortShoulder` `6`, `resortBlackRockStart` `24`, `resortBlackRockDensity` `0.008` — décrire la station à un sommet, ses quatre pistes et leurs obstacles.
- `RENDER_TUNING.pisteMarkerSpacing` `18`, `pisteMarkerHeight` `2.6`, `pisteMarkerWidth` `0.24`, `pisteFlagWidth` `0.95`, `pisteFlagHeight` `0.5` : ajoutés — balises colorées des pistes en station.
- `SKI_TUNING.snowplowFriction` : ajouté `1.4` — frein chasse-neige `S`/`↓` au sol, supérieur à la pente de la noire (`0.95`).
- `RENDER_TUNING.pisteArchHeight` `5.2`, `pisteArchThickness` `0.45`, `pisteArchSegments` `8` : ajoutés — arche d'arrivée à damier en station.
- `PISTES` : ajoutés `curveAmplitude`/`curveWaves` (`18/1`, `14/2`, `9/2`, `5.5/3`) et `rollerAmplitude`/`rollerCount` (`0.35/4`, `0.7/5`, `1/6`, `1.2/5`) — tracés sinueux et bosses par difficulté ; `PISTE_FINISH_OFFSET` `4` m.

## Budget §15 (M7)

| Ressource | Plafond | Mesuré |
|---|---|---|
| Chunks chargés | 225 | 169 au repos, 196 max en jeu sur 5 min (`F3`) |
| Triangles | 1,2 million | 59 318 max affichés (`renderer.info`), médiane ~51 000 |
| Appels de dessin | 250 | 92 max (`renderer.info`), médiane 82 |
| Maillage | 2 chunks et 6 ms par image | 2 chunks max/image, arrêt après 6 ms ; 2,8 ms/chunk en moyenne (médiane 2,6 ; p95 5,4 ; premier chunk à froid 17 ms) |
| Physique | 8 steps par image | plafond 8 dans `main.ts` ; 2 steps/image à 60 i/s |
| Images/s | 60 visées sur GPU intégré | 60 max observé sur 5 min, médiane 40 dans le navigateur intégré piloté (pointe 95 i/s à l'ouverture) ; cible GPU intégré non confirmée |

## Recette finale V1 (M7)

- [x] F1 Monde infini enneigé, style voxel : descentes multi-chunks sans bord, brouillard 57/100 masque le chargement.
- [x] F2 Glisse carve arcade : pente large, couloir et vallée testés ; vitesse augmente en descente, plat s'arrête, D tourne à droite, travers freine, Maj élève la pointe, Espace saute, W pousse.
- [x] F3 Skieur visible : tuck, inclinaison, saut et poussée présents et vus en jeu.
- [x] F4 Chutes : obstacles, atterrissage et falaise couverts par les tests et le jeu ; 1,5 s, plafond 4 s, aucun game over.
- [x] F5 Remontée : R et T testés en preview (score clôturé, nouveau départ, grâce 0,5 s).
- [x] F6 Score : score et record mis à jour, record `supercraft.v1.best` conservé après rechargement (1 521).
- [x] F7 HUD : vitesse, altitude, dénivelé, score, record ; H replie l'aide.
- [ ] F8 Ambiance : neige, traces, vent/carre et M sans erreur console ; équilibre à l'oreille non vérifié faute de retour audio → point ouvert.
- [x] F9 Reproductibilité : seed 1189 rejouée, même monde ; seed aléatoire sinon.
- [ ] F10 Fluidité : budget §15 respecté, aucun à-coup remarqué ; cible 60 i/s constante sur GPU intégré non confirmée ici → point ouvert.
- [x] Après `npm install` et `npm run build`, `npm run preview` donne une version de production jouable.
- [x] `npm run typecheck` et `npm test` passent (35 tests).
- [x] Le budget de `docs/architecture.md` §15 est mesuré et respecté.
- [x] Aucune erreur dans la console pendant cinq minutes de jeu sur `preview`.

## Points ouverts

- Rendu des falaises en vue plongeante : les marches arrondies restent peu lisibles et la plupart des faces de falaise (50–57°) gardent la texture `snow` (normale au-dessus de `0,55`). L'ombrage par face M7 ne règle pas ce point ; piste à trancher avec l'utilisateur : coins non arrondis et texture `rock` sur les faces raides.
- Caméra de suivi : lors d'une chute contre un sapin, la caméra peut se retrouver à l'intérieur du feuillage (hors périmètre M7).
- Audio : pas de retour sonore dans l'environnement de test ; équilibre à l'oreille (vent à 40 m/s, carre, salve de chute) à valider sur un poste sonore.
- Fluidité : cible 60 i/s constante sur GPU intégré non confirmée dans l'environnement de test (F3 : 20–60 i/s sur 5 min, médiane 40 ; budget §15 respecté).
- Figures : les événements `trick` sont émis mais pas encore comptés dans le score ni affichés au HUD ; le ressenti clavier (réactivité de vrille/rotation, tolérances d'atterrissage, seuils de dérapage) reste à valider joué à la main.
- Station : les couloirs ne sont pas teintés dans la neige (seuls fanions et pastille HUD identifient les pistes) ; le menu et le HUD de chrono sont vérifiés au navigateur mais sans test DOM automatisé ; équilibre des bosses, de la piste noire (densité de rochers `0.008`) et des temps cibles à valider joué à la main.
- Chrono : le meilleur temps par piste reste local au navigateur (`supercraft.v1.piste.<id>`), sans effacement ni classement en ligne.

## Reprendre

1. Lire `AGENTS.md`.
2. Ouvrir la brief du prochain jalon et l'exécuter.
3. Mettre à jour ce fichier, puis passer au jalon suivant.
