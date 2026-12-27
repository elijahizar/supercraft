# Architecture — Supercraft V1

Source de vérité technique. Les signatures du §2 sont des contrats : elles ne changent pas sans mise à jour de ce document.
Vocabulaire : `CONTEXT.md`. Justification des choix : `docs/adr/`.

## 1. Vue d'ensemble

```
seed ─► terrain.ts ─┬─► mesher.ts ──► chunks.ts ──► scène
       (pur)        │
                     └─► skiPhysics.ts ◄── input.ts ◄── clavier
                          (pur)    │ événements
                                   ├──► skier.ts, camera.ts
                                   ├──► trails.ts
                                   ├──► runScore.ts (pur) ──► hud.ts
                                   └──► audio.ts
```

- Calcul pur, testé sous Node, sans `three` ni DOM : `noise.ts`, `terrain.ts`, `skiPhysics.ts`, `runScore.ts`.
- Rendu et entrées : tout le reste. Un module pur n'importe jamais un module de rendu.
- Aucun voxel n'est stocké. Un chunk ne contient qu'une géométrie, détruite hors de vue (ADR-0002).

## 2. Contrats des modules purs

```ts
// src/world/noise.ts — aucune import
export type Noise2D = (x: number, z: number) => number;                 // déterministe, dans [-1, 1]
export function createNoise2D(seed: number, salt: number): Noise2D;
export function fbm(n: Noise2D, x: number, z: number, octaves: number): number;     // [-1, 1]
export function ridged(n: Noise2D, x: number, z: number, octaves: number): number;  // [0, 1], crêtes
export function hash2(seed: number, x: number, z: number): number;                  // [0, 1[ ; x, z entiers

// src/world/terrain.ts
export interface Vec3 { x: number; y: number; z: number }
export interface Collider {
  kind: 'tree' | 'rock'; x: number; z: number; y: number; radius: number; height: number;
}
// tree : cylindre vertical d'axe (x, z), de y à y + height.
// rock : cube de demi-arête radius, centré sur (x, z), de y − 0,4·radius à y + 1,6·radius.
export interface Terrain {
  rawHeight(x: number, z: number): number;        // champ brut, continu
  cornerHeight(ix: number, iz: number): number;   // hauteur d'un coin (ix, iz entiers) — §5
  groundHeight(x: number, z: number): number;     // LE sol, pour le rendu et la physique
  groundNormal(x: number, z: number): Vec3;       // unitaire, y > 0
  slope(x: number, z: number): number;            // |∇ champ brut| ; 1 = 45°
  isCliff(ix: number, iz: number): boolean;
  objectsNear(x: number, z: number, radius: number): Collider[];   // déterministe, sans doublon
  nearestPeak(x: number, z: number): Vec3;        // maximum local du champ brut le plus proche
  spawnPoint(): Vec3;
}
export function createTerrain(seed: number): Terrain;
export function downhillYaw(t: Terrain, x: number, z: number): number;   // cap de la plus forte descente
export const TERRAIN_TUNING: Readonly<{ /* noms au §4 */ }>;

// src/player/skiPhysics.ts
export interface SkiState {
  pos: Vec3; vel: Vec3;     // mètres, m/s
  yaw: number;              // cap des skis ; avant = (sin yaw, 0, cos yaw), droite = (−cos yaw, 0, sin yaw)
  grounded: boolean;
  crashTimer: number;       // > 0 ⇒ en chute
  airTime: number;          // durée du saut en cours
  graceTimer: number;       // obstacles ignorés tant que > 0
}
export interface SkiInput {
  steer: number;            // −1..1 ; D = +1
  push: boolean; tuck: boolean;
  jump: boolean;            // vrai sur un seul step
}
export interface Ground {   // satisfait par Terrain
  groundHeight(x: number, z: number): number;
  groundNormal(x: number, z: number): Vec3;
  objectsNear(x: number, z: number, radius: number): Collider[];
}
export type SkiEvent =
  | { type: 'jump' }
  | { type: 'land'; impact: number }                         // vitesse verticale d'impact, m/s
  | { type: 'crash'; cause: 'obstacle' | 'landing' }
  | { type: 'getup' };
export const SKI_TUNING: Readonly<{ /* noms au §9 */ }>;
export function createSkiState(pos: Vec3, yaw: number): SkiState;
export function stepSki(s: SkiState, input: SkiInput, ground: Ground, dt: number): SkiEvent[];

// src/player/runScore.ts
export interface RunScore { distance: number; maxSpeed: number; airTime: number; drop: number }   // m, m/s, s, m
export function createRunScore(startY: number): RunScore;
export function scoreStep(score: RunScore, prev: SkiState, next: SkiState, events: readonly SkiEvent[]): void;
export function runPoints(score: RunScore): number;   // arrondi(distance + 20·maxSpeed + 40·airTime)
```

## 3. Boucle de jeu — `src/main.ts`

Pas de physique fixe `STEP = 1/120 s`, accumulateur borné à 8 steps par image, temps d'image plafonné à 0,1 s.

```
pour chaque image :
  input.poll()
  accumulateur += min(dt, 0,1)
  tant que accumulateur ≥ STEP et steps < 8 :
    événements ← stepSki(état, input.read(), terrain, STEP)     // jump n'est vrai que pour le premier step
    scoreStep(score, étatPrécédent, état, événements)
    skier, audio, hud réagissent aux événements
    accumulateur −= STEP
  skier.update(état, dt) ; camera.update(état, dt) ; trails.update(état) ; snowfall.update(caméra, dt)
  chunks.update(état.pos)                                        // budgeté, §8
  hud.update(état, score)                                        // à 10 Hz
  rendre
```

- `src/player/input.ts` : `createInput()` renvoie `{ read(): SkiInput ; actions: Action[] }` avec `Action = 'peak' | 'spawn' | 'help' | 'mute'`. `read()` consomme le saut ; `actions` est vidé à chaque image.
- `R` et `T` remplacent l'état par `createSkiState(pic | spawn, downhillYaw(...))`, ferment la descente en cours (nouveau score) et posent `graceTimer = 0,5`.
- `H` bascule l'aide, `M` la sourdine, `F3` les statistiques.

## 4. Terrain — `rawHeight`

Unité : 1 bloc = 1 m. Altitude 0 = fond de vallée. Forme de départ, à régler en M1 puis devant le rendu en M2 :

```
m = (fbm(n₁, x / 260, z / 260, 4) + 1) / 2     // 0..1, grands massifs
r = ridged(n₂, x / 110, z / 110, 4)            // 0..1, crêtes et couloirs
h = 10 + 110·m^1,6 + 45·r·m + 3·fbm(n₃, x / 18, z / 18, 3)
```

| Réglage de `TERRAIN_TUNING` | Valeur initiale |
|---|---|
| `baseHeight`, `massifAmplitude`, `massifScale`, `massifExponent` | `10`, `110`, `260`, `1.6` |
| `ridgeAmplitude`, `ridgeScale`, `detailAmplitude`, `detailScale` | `45`, `110`, `3`, `18` |
| `cliffGradient` (seuil de falaise) | `1.2` |
| `treeLine`, `treeDensityLow`, `treeDensityHigh`, `treeMaxSlope` | `70`, `0.07`, `0.012`, `0.8` |
| `rockDensity` | `0.004` |

Cibles, vérifiées par le test de distribution de M1 sur 10 000 points :

| Grandeur | Cible |
|---|---|
| Altitude | de `10` m à environ `165` m |
| Pente médiane | entre 12° et 30° |
| Falaises (`slope > cliffGradient`) | moins de 6 % du terrain |
| Densité de sapins au-dessous de 20 m d'altitude | entre 3 % et 12 % des cellules |

## 5. Sol et falaises

- `slope(x, z)` : norme du gradient du champ brut, différences centrées sur 1 m.
- `isCliff(ix, iz)` : `slope(ix, iz) > cliffGradient` (`1.2` ≈ 50°). Les pentes skiables, jusqu'à 45°, ne sont jamais des falaises.
- `cornerHeight(ix, iz)` : `rawHeight`, arrondi à l'entier dans une falaise. La décision est prise **par coin**, donc identique pour les cellules voisines : aucun raccord entre chunks.
- `groundHeight(x, z)` : interpolation dans le triangle de la cellule délimité par la diagonale `(1,0)→(0,1)` — triangle `(00, 10, 01)` si `fx + fz ≤ 1`, sinon `(10, 11, 01)`. Le maillage (§8) emploie la même diagonale : le sol physique est la surface visible.
- `groundNormal` : différences centrées de `groundHeight` (ε = 0,25 m), normalisées ; stables d'un triangle à l'autre.

## 6. Décorations et obstacles

Évaluées par cellule entière `(ix, iz)`, au centre `(ix + 0,5, iz + 0,5)`, posées sur `y = groundHeight(centre)`.

| Objet | Condition | Forme | Collider |
|---|---|---|---|
| Sapin | `y < treeLine`, `slope < treeMaxSlope`, `hash2(seed, ix, iz) < densité(y)` | tronc de 0,5 × 3 m, trois étages de feuillage cubiques de 2,4 m à 1,2 m, chapeaux de neige | `kind: 'tree'`, `radius: 0.6`, `height: 5` |
| Rocher | `0.2 < slope < 1`, `hash2(seed + 1, ix, iz) < rockDensity` | cube d'arête 1 à 2 m, enfoncé de 20 % | `kind: 'rock'`, `radius: 0.5` à `1` |

- `densité(y)` décroît linéairement de `treeDensityLow` à `treeDensityHigh` entre 20 m d'altitude et la ligne d'arbres.
- `objectsNear(x, z, r)` parcourt les cellules du carré `[x − r − 1, x + r + 1]²` ; coût négligeable pour `r ≤ 3`.
- Aucun obstacle n'est jamais retiré du monde ; la grâce de 0,5 s après un spawn est la seule exception.

## 7. Pic le plus proche

1. Échantillonner `rawHeight` sur une grille de 16 m dans un rayon de 256 m autour de `(x, z)` ; garder le meilleur point.
2. Ascension : comparer aux huit voisins à 16, 8, 4, 2, 1 puis 0,5 m ; à chaque distance, avancer tant qu'un voisin est plus haut.
3. Renvoyer `{ x, y: groundHeight(x, z), z }`.

- `spawnPoint()` : `nearestPeak(0, 0)` — un pic, donc au-dessus de la ligne d'arbres.
- `downhillYaw(t, x, z)` : `atan2(−∂h/∂x, −∂h/∂z)`, gradients par différences centrées sur 1 m.

## 8. Maillage et streaming

**Un chunk = un `Mesh`** : une géométrie indexée, un matériau partagé (atlas, §12), `CHUNK = 16` cellules.

`buildChunkGeometry(terrain, cx, cz, uv)` :

1. **Neige** : pour chaque cellule, les deux triangles de la diagonale `(1,0)→(0,1)`, aux hauteurs des coins. Texture `snow` ; `rock` si la normale du triangle a `y < 0.55` (face de falaise).
2. **Sapins et rochers** des cellules du chunk, en boîtes (§6) : `bark` pour le tronc, `pine` pour les côtés du feuillage, `pineSnow` pour ses faces supérieures. Un arbre appartient au chunk de sa cellule, même si son feuillage déborde : jamais ni trou ni doublon.
3. Positions, normales et UV. Aucune ombre portée en V1.

`ChunkManager` (`src/world/chunks.ts`) :

- Clé `cx,cz`. Chargé si `max(|dx|, |dz|) ≤ viewRadius` (`7`, soit 225 chunks) ; déchargé au-delà de `viewRadius + 1` : `geometry.dispose()` et retrait de la scène.
- File triée par distance au skieur ; au plus `chunksPerFrame` (`2`) maillages par image, arrêt dès que `meshBudgetMs` (`6`) est dépassé.
- Rien d'autre n'est conservé : ni collision, ni hauteur. Le brouillard rend la bordure invisible.

## 9. Physique de ski — `stepSki`

Sens de rotation : avec avant = `(sin yaw, 0, cos yaw)`, **`D` diminue `yaw`** (`yaw -= steer · turnRate · dt`).

```
si crashTimer > 0 :
  crashTimer -= dt ; vel = 0 ; poser sur le sol ; [getup] quand le timer atteint 0 ; retour
graceTimer -= dt

cap        turnRate = turnRateBase / (1 + vitesse / turnSpeedFalloff) ; en l'air × airSteer
           yaw -= steer · turnRate · dt ; avant = (sin yaw, 0, cos yaw)

au sol     n = groundNormal ; acc = gravité projetée sur le plan du sol          // tire vers le bas de pente
           vH = vitesse horizontale
           si |vH| > 0,3 :                                                        // accroche et dérive
             θ = angle de vH vers l'axe des skis
             vH tourne vers l'axe des skis de min(|θ|, grip · |sin θ · cos θ| · dt)
             |vH| *= 1 − drift · (1 − cos θ) · dt                                 // le travers freine
           frottement et traînée, opposés à la vitesse, sans inverser son sens :
             friction + drag · |vel| · (tuck ? tuckDrag : 1)
           poussée : si push et |vH| < pushMaxSpeed, + avant · pushAccel
           saut   : si jump, vel.y += jumpSpeed ; grounded = faux ; [jump]
           coller : vel −= n · min(0, vel · n)                                    // rien ne pénètre le sol
en l'air   gravité seule ; traînée × airDrag

vel += acc · dt ;  pos += vel · dt

sol        h = groundHeight(pos) ; montée = h − pos.y
           si montée > 0 :
             au sol et montée ≤ stepUp              ⇒ pos.y = h                  // faible marche franchie
             montée > stepUp                        ⇒ annuler le déplacement horizontal   // mur
             arrivée d'en l'air                     ⇒ atterrir (voir Chutes) ; pos.y = h ;
                                                          vel projeté sur le plan du sol ; grounded = vrai
           sinon si au sol, sans saut, montée ≥ −snap et vel.y ≤ 0 ⇒ pos.y = h      // suit les creux
           sinon : grounded = faux ; airTime += dt

obstacles  pour c de objectsNear(pos.x, pos.z, 3), hors grâce et avec chevauchement vertical :
             distance horizontale < c.radius + skierRadius
               et vitesse > crashSpeed  ⇒ [crash obstacle]
               sinon                   ⇒ repousser hors de c et annuler la vitesse dirigée vers c
```

**Chutes** — `crashTimer = crashDuration`, `vel = 0`, posé au sol ; la vitesse reste nulle jusqu'au relèvement.

- Obstacle percuté à plus de `crashSpeed` ;
- ou atterrissage avec une dérive supérieure à `crashAngle`, ou une vitesse verticale d'impact supérieure à `crashFallSpeed`. La durée vaut alors `crashDuration + (impact − crashFallSpeed) · 0,05`, plafonnée à 4 s.

Valeurs initiales de `SKI_TUNING` — à régler en M3 puis en M7 ; le code devient ensuite la source de vérité.

| Constante | Valeur | Effet |
|---|---|---|
| `gravity` | `12` | gravité, m/s² |
| `grip` | `16` | rotation de la vitesse vers le cap, rad/s au maximum (dérive de 45°) ; nulle à 90°, où seul le freinage agit |
| `drift` | `2.5` | freinage par la dérive, par seconde (maximal à 90°) |
| `friction` | `0.4` | frottement de la neige, m/s² |
| `drag` | `0.006` | traînée quadratique, par mètre |
| `tuckDrag` | `0.5` | facteur de traînée en tuck |
| `airDrag` | `0.1` | facteur de traînée en l'air |
| `airSteer` | `0.3` | facteur de rotation en l'air |
| `turnRateBase` | `3.2` | rotation à vitesse nulle, rad/s |
| `turnSpeedFalloff` | `12` | vitesse, en m/s, qui réduit la rotation de moitié |
| `pushAccel` | `4` | poussée sur le plat, m/s² |
| `pushMaxSpeed` | `6` | vitesse limite de poussée, m/s |
| `jumpSpeed` | `6.5` | impulsion verticale du saut, m/s |
| `stepUp` | `0.5` | marche franchissable au sol, m |
| `snap` | `0.3` | distance de collage au sol, m |
| `skierRadius` | `0.4` | rayon du skieur pour les collisions, m |
| `crashSpeed` | `8` | vitesse minimale d'impact contre un obstacle, m/s |
| `crashAngle` | `60°` | dérive à l'atterrissage provoquant une chute |
| `crashFallSpeed` | `16` | vitesse verticale d'impact provoquant une chute, m/s |
| `crashDuration` | `1.5` | durée d'une chute, s |

## 10. Skieur et caméra

**`src/player/skier.ts`** — `createSkier()` renvoie `{ group, update(état, input, dt) }`.

- Hiérarchie : `group` (posé par l'état, `rotation.y = yaw`) → `body` (inclinaisons) → torse, tête, deux bras avec bâtons, deux jambes, deux skis de 1,7 m × 0,12 m. Couleurs dans `SKIER_COLORS` : combinaison rouge, pantalon bleu foncé, skis jaunes.
- Poses procédurales, lissées vers leur cible (τ ≈ 0,08 s) : tuck (buste baissé, genoux pliés), appui (roulis proportionnel à `steer · vitesse`), poussée (balancement des bras), saut (genoux relevés), chute (couché sur le flanc), relèvement (retour à la pose debout).
- Ombre : disque sombre translucide posé sur `groundHeight` sous le skieur, de plus en plus transparent avec la hauteur.
- Pendant `graceTimer > 0`, le skieur clignote.

**`src/player/camera.ts`** — `createFollowCamera(camera)` renvoie `{ update(état, dt) }`.

- Cap de caméra lissé vers `yaw` par le plus court chemin (τ = 0,18 s).
- Position visée : 6 m derrière le skieur dans l'axe de ce cap, 2,2 m plus haut que ses pieds, 1,2 m de plus pour le regard ; position lissée (τ = 0,08 s).
- Regarde un point 1,2 m au-dessus du skieur, avancé de 10 % de la vitesse.
- Jamais sous le sol : `y ≥ groundHeight(x, z) + 0,6`. Ni souris, ni capture de pointeur (ADR-0005).

## 11. Score

- Une **descente** s'ouvre au spawn et à chaque remontée ; `createRunScore(startY)` mémorise l'altitude de départ.
- `scoreStep` accumule la distance horizontale parcourue hors chute, la vitesse maximale, le temps en l'air (sur chaque événement `land`) et le dénivelé (`startY` moins l'altitude la plus basse).
- `runPoints` : `arrondi(distance + 20·maxSpeed + 40·airTime)`. Le record est conservé dans `localStorage`, clé `supercraft.v1.best`.

## 12. Rendu

**Atlas** — `src/render/textures.ts` : `createAtlasTexture()`, `tileUV(name)` et `TileName = 'snow' | 'rock' | 'bark' | 'pine' | 'pineSnow'`.

- Canvas de 128 × 128, tuiles de 16 × 16 px dessinées pixel par pixel : couleur de base, variation de luminosité de ± 6 % par pixel, motifs simples — traits verticaux pour l'écorce, pixels brillants pour la neige, fissures sombres pour la roche.
- `NearestFilter`, pas de mipmaps, espace sRGB. Un seul matériau `MeshLambertMaterial` pour tout le terrain.

**Ciel** — `src/render/sky.ts` : `createSky(scene)` : fond et brouillard `#cfe3f5`, brouillard linéaire de 67 à 118 m, `HemisphereLight` (ciel `#dbeafe`, sol `#ffffff`), `DirectionalLight` chaude (`#fff4e0`, intensité 1,6) venue du nord-ouest et du haut.

**Neige qui tombe** — `src/render/snowfall.ts` : `createSnowfall()` renvoie `{ points, update(positionCaméra, vitesseCaméra, dt) }`. 1 200 points dans un volume de 40 × 24 × 40 m autour de la caméra, replacés de l'autre côté quand ils en sortent ; chute de 1,2 à 2,5 m/s et léger balancement ; `PointsMaterial` avec un disque flou, taille 0,12 m, opacité 0,8.

**Traces** — `src/render/trails.ts` : `createTrails(terrain)` renvoie `{ update(état) }`.

- Un ruban par ski, large de 0,10 m, à ± 0,18 m de l'axe du skieur et orienté selon le cap ; posé sur `groundHeight + 0,03`.
- Un échantillon tous les 0,5 m parcourus au sol ; ruban rompu en l'air et pendant une chute.
- Mémoire circulaire de 400 échantillons par ski ; `MeshBasicMaterial` couleur `#c9d5e6`, opacité 0,7, `depthWrite` à faux, `polygonOffset` contre le z-fighting.

**Réglages** — `src/render/tuning.ts` : `RENDER_TUNING` = `chunkSize` `16`, `viewRadius` `7`, `chunksPerFrame` `2`, `meshBudgetMs` `6`, `pixelRatioCap` `2`, `fogNear` `67`, `fogFar` `118`, `snowCount` `1200`, `trailLength` `400`, `trailSpacing` `0.5`.

## 13. Audio — `src/audio/audio.ts`

`createAudio()` renvoie `{ unlock(), update(état, dt), crash(), setMuted(bool) }`. WebAudio pur, aucun fichier.

- Démarre au premier appui de touche (`unlock()` sur `keydown`) ; silence sinon.
- Vent : bruit blanc en boucle → passe-bas (300 Hz + 40 Hz par m/s) → gain proportionnel au carré de la vitesse, nul à l'arrêt et plein à 40 m/s.
- Carre : même bruit → passe-bande à 1 500 Hz → gain de `0,25 · min(vitesse / 30, 1)` au sol, nul en l'air ; transitions lissées sur 50 ms.
- Chute : salve de bruit de 0,3 s à gain décroissant.
- `M` bascule la sourdine : le gain maître passe à 0.

## 14. HUD — `src/ui/hud.ts`, `src/ui/hud.css`

DOM brut dans `#hud`, au-dessus du canvas, mis à jour à 10 Hz. La feuille de style est importée depuis `src/main.ts`.

- Haut gauche : vitesse en km/h (grande), altitude en m, dénivelé de la descente en m.
- Haut droite : score de la descente, record.
- Bas : barre d'aide repliable avec `H`, listant les commandes.
- Chasse fixe, texte blanc ombré, aucune image. `pointer-events: none` : le HUD n'intercepte rien.

## 15. Budget de performance

Cible : 60 images/s sur GPU intégré, en 1080p, `pixelRatio` inférieur ou égal à 2.

| Ressource | Plafond |
|---|---|
| Chunks chargés | 225 |
| Triangles | 1,2 million |
| Appels de dessin | 250 |
| Maillage | 2 chunks et 6 ms par image |
| Physique | 8 steps par image |

Mesure : compteur d'images/s et `renderer.info` (appels, triangles), affichés avec `F3`.

## 16. Absences volontaires

- Ni grille de voxels, ni sauvegarde du monde : le monde est la seed (ADR-0002).
- Ni bibliothèque physique, ni moteur de collision : le sol est une fonction, les obstacles des cylindres et des cubes.
- Ni web worker, ni LOD, ni octree : le budget du §15 suffit pour la V1 ; un worker de maillage est la première option s'il explose.
- Ni ombres portées, ni post-traitement, ni cycle jour/nuit.
- Ni état global : l'état de jeu est un objet `SkiState` possédé par `src/main.ts`.
