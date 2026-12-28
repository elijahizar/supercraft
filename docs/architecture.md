# Architecture — Supercraft V1

Source de vérité technique. Les signatures du §2 sont des contrats : elles ne changent pas sans mise à jour de ce document.
Vocabulaire : `CONTEXT.md`. Justification des choix : `docs/adr/`.

## 1. Vue d'ensemble

```
seed ─► worlds.ts ─┬─► terrain.ts (monde ouvert) ─┐
       (pur)       └─► resort.ts (station) ──────┴─► mesher.ts ──► chunks.ts ──► scène
                        pistes.ts                     │
                                                      └─► skiPhysics.ts ◄── input.ts ◄── clavier
                                                           (pur)    │ événements
                                                                    ├──► skier.ts, camera.ts
                                                                    ├──► trails.ts
                                                                    ├──► runScore.ts (pur) ──► hud.ts
                                                                    ├──► stationRun.ts (pur) ──► hud.ts
                                                                    └──► audio.ts
```

- Calcul pur, testé sous Node, sans `three` ni DOM : `noise.ts`, `terrain.ts`, `surface.ts`, `resort.ts`, `pistes.ts`, `worlds.ts`, `skiPhysics.ts` (avec `skiMath.ts`, `skiGround.ts`, `skiAir.ts`, `skiCrash.ts`, `skiTuning.ts`), `runScore.ts`, `stationRun.ts`.
- Rendu, entrées et interface : tout le reste. Un module pur n'importe jamais un module de rendu ni le DOM.
- Deux modes : le **monde ouvert**, infini, fonction de la seed, et la **station**, montagne fixe à un sommet et quatre pistes balisées, sinueuses et chronométrées (ADR-0010, ADR-0011).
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

// src/world/pistes.ts
export type PisteId = 'green' | 'blue' | 'red' | 'black';
export interface Piste {
  id: PisteId; label: string; detail: string; color: number; cssColor: string;
  angle: number;          // cap de descente de la piste, rad
  slope: number;          // pente axiale, m de dénivelé par m horizontal
  halfWidth: number;      // demi-largeur du couloir, m
  curveAmplitude: number; // décalage latéral maximal du centre, m
  curveWaves: number;     // nombre de virages sur la longueur
  rollerAmplitude: number; rollerCount: number;  // bosses le long de la piste
}
export const PISTES: readonly Piste[];              // verte, bleue, rouge, noire
export const PISTE_START_OFFSET = 8;                // distance du sommet au départ, m
export const PISTE_FINISH_OFFSET = 4;               // ligne d'arrivée avant la base, m
export function pisteById(id: PisteId): Piste;
export function pisteLength(piste: Piste): number;
export function pisteFinishAlong(piste: Piste): number;  // abscisse de l'arrivée
export function pisteCurveOffset(piste: Piste, along: number): number;
export function pisteCoords(piste: Piste, x: number, z: number): { along: number; side: number };
export function pisteStart(terrain: { groundHeight(x: number, z: number): number }, piste: Piste): Vec3;
export function pistePoint(piste: Piste, along: number, side: number): { x: number; z: number };
export function pisteRoller(piste: Piste, along: number): number;
export function pisteAt(x: number, z: number, margin?: number): PisteHit | null;

// src/world/resort.ts
export function createResortTerrain(): Terrain;     // montagne fixe, sommet (0, 0)

// src/world/worlds.ts
export type WorldChoice = { mode: 'open' } | { mode: 'resort'; piste: PisteId };
export interface Worlds { seed: number; openTerrain: Terrain; openSpawn: Vec3; resortTerrain: Terrain }
export interface WorldStart {
  terrain: Terrain; piste: Piste | null; pos: Vec3; yaw: number; label: string; color: string;
}
export function createWorlds(seed: number): Worlds;
export function startFor(worlds: Worlds, choice: WorldChoice): WorldStart;
export function resetStart(worlds: Worlds, current: WorldStart, peak: boolean, from: Vec3): { pos: Vec3; yaw: number };

// src/player/skiPhysics.ts
export interface Quat { x: number; y: number; z: number; w: number }
export interface SkiState {
  pos: Vec3; vel: Vec3;     // mètres, m/s
  yaw: number;              // cap des skis au sol ; avant = (sin yaw, 0, cos yaw), droite = (−cos yaw, 0, sin yaw)
  quat: Quat;               // orientation complète des skis ; au sol alignée au sol et à yaw
  angVel: Vec3;             // vitesse angulaire en l'air, rad/s, repère monde
  grounded: boolean;
  crashTimer: number;       // > 0 ⇒ en chute
  airTime: number;          // durée du saut en cours
  graceTimer: number;       // obstacles ignorés tant que > 0
  airSpin: number;          // rotation cumulée autour de l'axe des skis, rad
  airFlip: number;          // rotation cumulée autour de l'axe latéral, rad
  airFlipArmed: boolean;    // W/S doit être neuf en l'air (relâché puis réappuyé)
}
export interface SkiInput {
  steer: number;            // −1..1 ; D = +1 ; au sol braquage, en l'air vrille
  push: boolean;            // W ; au sol poussée, en l'air rotation avant
  down: boolean;            // S ; au sol frein chasse-neige, en l'air rotation arrière
  tuck: boolean;
  jump: boolean;            // vrai sur un seul step
}
export interface Ground {   // satisfait par Terrain
  groundHeight(x: number, z: number): number;
  groundNormal(x: number, z: number): Vec3;
  objectsNear(x: number, z: number, radius: number): Collider[];
}
export type SkiEvent =
  | { type: 'jump' }
  | { type: 'land'; impact: number; spin: number; flip: number; clean: boolean } // impact normal m/s ; spin/flip rad signés
  | { type: 'trick'; spin: number; flip: number }            // tours complets signés, atterrissage propre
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

// src/player/stationRun.ts
export interface StationRun {
  piste: Piste; elapsed: number; finished: boolean;
  finishTime: number | null; best: number | null; newBest: boolean;
}
export function createStationRun(piste: Piste, best?: number | null): StationRun;
export function stepStationRun(run: StationRun, prev: Vec3, pos: Vec3, dt: number): boolean;  // true au franchissement
export function stationProgress(run: StationRun, pos: Vec3): number;   // 0..1
export function formatTime(seconds: number): string;                    // m:ss.cc
```

## 3. Boucle de jeu — `src/main.ts`

Menus et modes — `src/ui/menu.ts` affiche au lancement cinq choix : **Monde ouvert** ou l'une des quatre pistes de la station. La simulation est en pause menu ouvert ; `Échap` rouvre le menu en jeu sans interrompre la descente. Choisir un mode remplace le terrain courant (`ChunkManager.setTerrain`, `skier.setGround`, `trails.setTerrain`, `camera.setGround/reset`) et ouvre une nouvelle descente. `input.clear()` vide touches et actions à chaque changement de pause ou de terrain.

Pas de physique fixe `STEP = 1/120 s`, accumulateur borné à 8 steps par image, temps d'image plafonné à 0,1 s.

```
pour chaque image :
  si menu ouvert : input.clear(), pas de simulation, rendu seul
  input.poll()
  accumulateur += min(dt, 0,1)
  tant que accumulateur ≥ STEP et steps < 8 :
    événements ← stepSki(état, input.read(), terrain, STEP)     // jump n'est vrai que pour le premier step
    scoreStep(score, étatPrécédent, état, événements)
    si station : arrivée ← stepStationRun(station, étatPrécédent.pos, état.pos, STEP)
                 si arrivée : hud.recordPisteTime(piste.id, station.elapsed)
    skier, audio, hud réagissent aux événements
    accumulateur −= STEP
  skier.update(état, dt) ; camera.update(état, dt) ; trails.update(état) ; snowfall.update(caméra, dt)
  chunks.update(état.pos)                                        // budgeté, §8
  hud.update(état, score, station)                               // à 10 Hz
  rendre
```

- `src/player/input.ts` : `createInput()` renvoie `{ read(): SkiInput ; actions: Action[] ; clear() }` avec `Action = 'peak' | 'spawn' | 'help' | 'mute'`. `read()` consomme le saut ; `actions` est vidé à chaque image ; `clear()` vide touches, saut en attente et actions (pause, changement de terrain, `blur`). `S`/`↓` alimentent `down` : au sol, frein chasse-neige ; en l'air, rotation arrière. `A`/`D` et `W` gardent leur rôle au sol et pilotent vrille et rotation en l'air.
- `R` et `T` remplacent l'état par `createSkiState(...)`, ferment la descente en cours (nouveau score) et posent `graceTimer = 0,5`. Dans le monde ouvert, `R` va au pic le plus proche et `T` au spawn ; à la station, les deux ramènent au départ de la piste courante (`pisteStart`), cap de la piste, et créent un nouveau `StationRun` (chrono remis à zéro, meilleur temps conservé).
- `H` bascule l'aide, `M` la sourdine, `F3` les statistiques (`src/ui/stats.ts`). `Échap` est réservé au menu (`R`/`T`/`H`/`M` ignorés menu ouvert) ; dans le menu, flèches haut/bas et `Entrée` ou chiffres `1`–`5` et clic souris.

## 4. Terrain — `rawHeight`

Unité : 1 bloc = 1 m. Altitude 0 = fond de vallée. Forme de départ, à régler en M1 puis devant le rendu en M2 :

```
m = (fbm(n₁, x / 260, z / 260, 4) + 1) / 2     // 0..1, grands massifs
r = ridged(n₂, x / 110, z / 110, 4)            // 0..1, crêtes et couloirs
h = 10 + 140·m^1,5 + 45·r·m + 3·fbm(n₃, x / 18, z / 18, 3)
```

| Réglage de `TERRAIN_TUNING` | Valeur initiale |
|---|---|
| `baseHeight`, `massifAmplitude`, `massifScale`, `massifExponent` | `10`, `140`, `260`, `1.5` |
| `ridgeAmplitude`, `ridgeScale`, `detailAmplitude`, `detailScale` | `45`, `110`, `3`, `18` |
| `cliffGradient` (seuil de falaise) | `1.2` |
| `treeLine`, `treeDensityLow`, `treeDensityHigh`, `treeMaxSlope` | `70`, `0.07`, `0.012`, `0.8` |
| `rockDensity` | `0.004` |

### Station — `src/world/resort.ts`

La station est une fonction pure fixe (`resortSeed`), indépendante de la seed du monde ouvert : un sommet unique en `(0, 0)` à `resortSummitHeight`, une base à `resortBaseHeight`, et quatre pistes sinueuses dans les directions cardinales, chacune de pente, de largeur, de courbure et de bosses propres. Le champ brut est un cône lissé par secteur, avec des épaules entre les pistes, un bruit de détail atténué dans les couloirs et des bosses le long des pistes :

```
theta = atan2(x, z) ; pente(theta) = interpolation lissée entre les pentes des 4 pistes
cône = resortSummitHeight − pente(theta) · r ; montagne = clamp((cône − resortBaseHeight) / drop, 0, 1)
épaule = resortShoulder · sin²(2·theta) · 4 · montagne · (1 − montagne)   // crêtes entre pistes
détail = resortDetailAmplitude · fbm(...) · fondu_sommet · (1 − influence_piste · (1 − resortDetailPisteFactor))
centre_piste(along) = curveAmplitude · sin(2π · curveWaves · t) · sin(π · t), t = along / longueur
bosse_piste(along) = rollerAmplitude · sin(2π · rollerCount · t) · sin(π · t)
rawHeight = max(resortBaseHeight − resortDetailAmplitude, cône) + épaule + détail + moyenne_pesée(bosse_piste)
```

`influence_piste` vaut `1` dans un couloir courbe (distance latérale à `centre_piste`) et décroît sur `resortPisteBlend` mètres. Les couloirs et les balises suivent `pistePoint`/`pisteCoords` ; la ligne d'arrivée se situe à `PISTE_FINISH_OFFSET` mètres avant la base. La station est lissée sans falaises (`cliffGradient` infini localement) pour garder les pentes skiables.

| Réglage de `TERRAIN_TUNING` | Valeur |
|---|---|
| `resortSummitHeight`, `resortBaseHeight` | `150`, `14` |
| `resortSeed`, `resortDetailAmplitude`, `resortDetailScale`, `resortDetailPisteFactor` | `2025`, `2.4`, `26`, `0.2` |
| `resortPisteBlend`, `resortPisteClearance`, `resortShoulder` | `5`, `1.5`, `6` |
| `resortBlackRockStart`, `resortBlackRockDensity` | `24`, `0.008` |

| Piste (`PISTES`) | Cap `angle` | Pente `slope` | Demi-largeur `halfWidth` | `curveAmplitude` | `curveWaves` | `rollerAmplitude` | `rollerCount` |
|---|---|---|---|---|---|---|---|
| verte | `0` (+z) | `0.30` | `20` | `18` | `1` | `0.35` | `4` |
| bleue | `π/2` (+x) | `0.48` | `15` | `14` | `2` | `0.7` | `5` |
| rouge | `π` (−z) | `0.72` | `11` | `9` | `2` | `1` | `6` |
| noire | `−π/2` (−x) | `0.95` | `7` | `5.5` | `3` | `1.2` | `5` |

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
- À la station, aucun obstacle n'est placé dans un couloir de piste ni dans sa marge `resortPisteClearance` ; la piste noire reçoit en plus des rochers épars (`resortBlackRockDensity`) au-delà de `resortBlackRockStart` mètres, hors zone de départ. Les autres cellules gardent sapins et rochers du monde ouvert.
- Aucun obstacle n'est jamais retiré du monde ; la grâce de 0,5 s après un spawn est la seule exception.

## 7. Pic le plus proche

1. Échantillonner `rawHeight` sur une grille de 16 m dans un rayon de 256 m autour de `(x, z)` ; garder le meilleur point.
2. Ascension : comparer aux huit voisins à 16, 8, 4, 2, 1 puis 0,5 m ; à chaque distance, avancer tant qu'un voisin est plus haut.
3. Renvoyer `{ x, y: groundHeight(x, z), z }`.

- Dans le monde ouvert, `spawnPoint()` : `nearestPeak(0, 0)` — un pic, donc au-dessus de la ligne d'arbres. Une station renvoie toujours son sommet `(0, 0)` pour `spawnPoint` et `nearestPeak` ; le départ de chaque piste se place à `PISTE_START_OFFSET` m sur son axe, cap `piste.angle`.
- `downhillYaw(t, x, z)` : `atan2(−∂h/∂x, −∂h/∂z)`, gradients par différences centrées sur 1 m.

## 8. Maillage et streaming

**Un chunk = un `Mesh`** : une géométrie indexée, un matériau partagé (atlas, §12), `CHUNK = 16` cellules.

`buildChunkGeometry(terrain, cx, cz, uv)` :

1. **Neige** : pour chaque cellule, les deux triangles de la diagonale `(1,0)→(0,1)`, aux hauteurs des coins. Texture `snow` ; `rock` si la normale du triangle a `y < 0.55` (face de falaise).
2. **Sapins et rochers** des cellules du chunk, en boîtes (§6) : `bark` pour le tronc, `pine` pour les côtés du feuillage, `pineSnow` pour ses faces supérieures. Un arbre appartient au chunk de sa cellule, même si son feuillage déborde : jamais ni trou ni doublon.
3. Positions, normales et UV. Aucune ombre portée en V1.

`ChunkManager` (`src/world/chunks.ts`) :

- Clé `cx,cz`. Chargé si `max(|dx|, |dz|) ≤ viewRadius` (`6`, soit 169 chunks au repos) ; déchargé au-delà de `viewRadius + 1` : `geometry.dispose()` et retrait de la scène.
- `setTerrain(terrain)` vide et libère les chunks au changement de mode.
- File triée par distance au skieur ; au plus `chunksPerFrame` (`2`) maillages par image, arrêt dès que `meshBudgetMs` (`6`) est dépassé.
- Rien d'autre n'est conservé : ni collision, ni hauteur. Le brouillard rend la bordure invisible.

## 9. Physique de ski — `stepSki`

Modules purs : `skiPhysics.ts` (état, événements, orchestration), `skiGround.ts` (contact et forces au sol), `skiAir.ts` (orientation en l'air, atterrissage), `skiCrash.ts` (chutes, obstacles), `skiMath.ts` (quaternions, repère du sol), `skiTuning.ts` (`SKI_TUNING`).

Sens de rotation : au sol, avec avant = `(sin yaw, 0, cos yaw)`, **`D` diminue `yaw`**. En l'air, `D` fait tourner la vrille vers la droite autour de l'axe haut du corps ; `W`/`S` animent la rotation avant/arrière autour de l'axe latéral.

```
si crashTimer > 0 : stepCrash ; retour
graceTimer = max(0, graceTimer − dt)

au sol (sauf saut) :
  n = groundNormal ; vel projeté sur le plan tangent ; vitesse = |vel|
  turnRate = turnRateBase / (1 + vitesse / turnSpeedFalloff)
  yaw −= steer · turnRate · dt
  avant = cap projeté sur le plan tangent ; droite = avant × n
  vF = vel · avant ; vL = vel · droite
  acc = gravité projetée sur le plan tangent
  charge = gravity · n.y
  dérive = min(1, |vL| / max(vitesse, 0.5))
  mélange = clamp((dérive − skidOnset) / (skidFull − skidOnset), 0, 1)
  μlat = mélange(carveGrip, skidFriction, mélange)
  ΔvL = clamp(vL, ±μlat · charge · dt)       // la carre ramène la vitesse vers le cap
  μfrein = down ? snowplowFriction : snowFriction
  ΔvF = signe(vF) · min(|vF|, μfrein · charge · dt)
  vel += acc · dt − droite · ΔvL − avant · ΔvF
  traînée : |vel| réduite de drag · |vel|² · (tuck ? tuckDrag : 1) · dt
  poussée : si push, !down et vitesse < pushMaxSpeed, + avant · pushAccel · dt
  pos += vel · dt
  si h − pos.y > stepUp : mur, retour au point précédent, vel = 0
  séparation = vel · groundNormal(pos)
  si séparation > stickAccel · dt : décollage naturel (bombé)   // la carre ne suit pas la courbure
  sinon pos.y = h ; vel −= nextN · séparation ; quat = base sol(yaw, nextN)

saut : startJump ajoute n · jumpSpeed, pos.y = sol, quat = base sol, grounded = faux, [jump]
en l'air : stepAir
  airTime += dt
  axes corps = quat · (haut, gauche, avant)
  cible vrille = −steer · spinRate
  si ni W ni S : airFlipArmed = vrai
  cible rotation = (airFlipArmed ? (W ? 1 : 0) − (S ? 1 : 0) : 0) · flipRate
  vitesses autour des axes lissées vers les cibles (1 − exp(−angResponse · dt)) ; roulis amorti
  airSpin += wSpin · dt ; airFlip += wFlip · dt ; quat intégré depuis angVel
  vel.y −= gravity · dt ; traînée × airDrag ; pos += vel · dt
  si pos.y ≤ groundHeight : atterrissage

atterrissage :
  impact = max(0, −vel · n)
  propre = haut · n ≥ cos(landingTilt) ∧ alignement cap/vitesse ≥ cos(landingAngle) ∧ impact ≤ crashFallSpeed
  [land impact, spin, flip, clean]
  vel projeté sur le plan tangent
  si propre : yaw += airSpin ; quat = base sol(yaw, n) ; reset airSpin/airFlip ;
              si tours complets (tolérance trickTolerance) : [trick spin, flip]
  sinon : [crash landing], durée = crashDuration + max(0, impact − crashFallSpeed) · 0,05, plafonnée à 4 s
```

**Freinage** — au sol, `S`/`↓` remplace `snowFriction` par `snowplowFriction` (`1.4`), supérieur à la pente de la noire (`0.95`) : le skieur s'arrête et y reste, sans poussée possible. En l'air, `S`/`↓` garde la rotation arrière et `airFlipArmed` empêche une touche maintenue au décollage de lancer un flip.

**Figures aériennes** — `A`/`D` vrillent ; `W`/`S` ne pivotent que sur un appui neuf en l'air : une touche tenue au décollage (souvent `W` pour pousser) est ignorée jusqu'à son relâchement, ce qui évite les rotations involontaires sur les bosses.

**Chutes** — `stepCrash` : `crashTimer -= dt`, skieur aligné au sol, vitesse projetée sur la pente, gravité tangentielle, `crashFriction · charge` opposée à la vitesse ; il glisse et ralentit jusqu'au `[getup]`. La vitesse n'est plus annulée d'un coup.

**Obstacles** — `collideObstacles`, hors grâce : arbre cylindre, rocher cube. La composante de vitesse dirigée vers l'obstacle est annulée ; au-delà de `crashSpeed` en **vitesse normale d'impact**, `[crash obstacle]`, sinon le skieur est repoussé sans chute. Un effleurement rapide ne fait donc pas chuter.

Valeurs de `SKI_TUNING` — le code devient la source de vérité.

| Constante | Valeur | Effet |
|---|---|---|
| `gravity` | `9.81` | gravité, m/s² |
| `snowFriction` | `0.12` | coefficient de frottement de la semelle, m/s² par m/s² de charge |
| `snowplowFriction` | `1.4` | coefficient de freinage chasse-neige (`S`/`↓` au sol) |
| `carveGrip` | `2.2` | coefficient d'accroche latérale maximal de la carre |
| `skidFriction` | `0.95` | coefficient latéral quand les skis glissent en travers |
| `skidOnset` | `0.18` | sin(dérive) où la carre commence à décrocher |
| `skidFull` | `0.5` | sin(dérive) où les skis glissent pleinement |
| `drag` | `0.0045` | traînée quadratique, par mètre |
| `tuckDrag` | `0.5` | facteur de traînée en tuck |
| `airDrag` | `0.35` | facteur de traînée en l'air |
| `turnRateBase` | `3.4` | rotation du cap à vitesse nulle, rad/s |
| `turnSpeedFalloff` | `12` | vitesse, en m/s, qui réduit la rotation de moitié |
| `spinRate` | `7.5` | vitesse de vrille en l'air, rad/s |
| `flipRate` | `6.5` | vitesse de rotation avant/arrière en l'air, rad/s |
| `angResponse` | `10` | réponse des vitesses angulaires en l'air, s⁻¹ |
| `pushAccel` | `4.5` | poussée sur le plat, m/s² |
| `pushMaxSpeed` | `6` | vitesse limite de poussée, m/s |
| `jumpSpeed` | `6.5` | impulsion du saut le long de la normale, m/s |
| `stepUp` | `0.5` | marche franchissable au sol, m |
| `stickAccel` | `18` | accélération normale au-delà de laquelle la carre décolle sur un bombé, m/s² |
| `landingAngle` | `35°` | écart maximal entre cap et vitesse à l'atterrissage |
| `landingTilt` | `40°` | inclinaison maximale des skis par rapport au sol à l'atterrissage |
| `trickTolerance` | `0.3` | tolérance angulaire pour compter un tour complet, rad |
| `skierRadius` | `0.4` | rayon du skieur pour les collisions, m |
| `crashSpeed` | `8` | vitesse normale d'impact minimale contre un obstacle, m/s |
| `crashFallSpeed` | `16` | vitesse normale d'impact provoquant une chute, m/s |
| `crashDuration` | `1.5` | durée d'une chute, s |
| `crashFriction` | `0.9` | coefficient de frottement pendant la glissade de chute |

## 10. Skieur et caméra

**`src/player/skier.ts`** — `createSkier(ground)` renvoie `{ group, update(état, input, dt), setGround(ground) }`.

- Hiérarchie : `group` (posé par l'état, quaternion = `state.quat`, qui porte aussi vrilles et rotations) → `body` (inclinaisons) → torse, tête, deux bras avec bâtons, deux jambes, deux skis de 1,7 m × 0,12 m. Couleurs dans `SKIER_COLORS` : combinaison rouge, pantalon bleu foncé, skis jaunes.
- Poses procédurales, lissées vers leur cible (τ ≈ 0,08 s) : tuck (buste baissé, genoux pliés), appui (roulis proportionnel à `steer · vitesse`), poussée (balancement des bras), saut (genoux relevés), chute (couché sur le flanc), relèvement (retour à la pose debout). L'orientation complète du groupe vient de `state.quat`.
- Ombre : disque sombre translucide posé sur `groundHeight` sous le skieur, de plus en plus transparent avec la hauteur.
- Pendant `graceTimer > 0`, le skieur clignote.

**`src/player/camera.ts`** — `createFollowCamera(camera, ground)` renvoie `{ update(état, dt), setGround(ground), reset() }`. `reset()` recale la caméra sur le skieur au changement de terrain ou de départ.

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

**Ciel** — `src/render/sky.ts` : `createSky(scene)` : fond et brouillard `#cfe3f5`, brouillard linéaire de 57 à 100 m, `HemisphereLight` (ciel `#dbeafe`, sol `#ffffff`), `DirectionalLight` chaude (`#fff4e0`, intensité 1,6) venue du nord-ouest et du haut.

**Neige qui tombe** — `src/render/snowfall.ts` : `createSnowfall()` renvoie `{ points, update(positionCaméra, vitesseCaméra, dt) }`. 1 200 points dans un volume de 40 × 24 × 40 m autour de la caméra, replacés de l'autre côté quand ils en sortent ; chute de 1,2 à 2,5 m/s et léger balancement ; `PointsMaterial` avec un disque flou, taille 0,12 m, opacité 0,8.

**Traces** — `src/render/trails.ts` : `createTrails(terrain)` renvoie `{ group, update(état), setTerrain(terrain), clear() }`. `clear()` rompt les rubans au changement de terrain ou de départ.

- Un ruban par ski, large de 0,10 m, à ± 0,18 m de l'axe du skieur et orienté selon le cap ; posé sur `groundHeight + 0,03`.
- Un échantillon tous les 0,5 m parcourus au sol ; ruban rompu en l'air et pendant une chute.
- Mémoire circulaire de 400 échantillons par ski ; `MeshBasicMaterial` couleur `#c9d5e6`, opacité 0,7, `depthWrite` à faux, `polygonOffset` contre le z-fighting.

**Balisage des pistes** — `src/render/markers.ts` : `createPisteMarkers(terrain)` construit un seul maillage fusionné (`MeshLambertMaterial`, `vertexColors`), un appel de dessin, avec des poteaux et fanions colorés le long des deux bords courbes de chaque piste et une arche d'arrivée à damier à la ligne d'arrivée. Il est créé au premier passage en station et affiché uniquement en mode station.

**Réglages** — `src/render/tuning.ts` : `RENDER_TUNING` = `chunkSize` `16`, `viewRadius` `6`, `chunksPerFrame` `2`, `meshBudgetMs` `6`, `pixelRatioCap` `2`, `fogNear` `57`, `fogFar` `100`, `snowCount` `1200`, `trailLength` `400`, `trailSpacing` `0.5`, `pisteMarkerSpacing` `18`, `pisteMarkerHeight` `2.6`, `pisteMarkerWidth` `0.24`, `pisteFlagWidth` `0.95`, `pisteFlagHeight` `0.5`, `pisteArchHeight` `5.2`, `pisteArchThickness` `0.45`, `pisteArchSegments` `8`.

## 13. Audio — `src/audio/audio.ts`

`createAudio()` renvoie `{ unlock(), update(état, dt), crash(), setMuted(bool) }`. WebAudio pur, aucun fichier.

- Démarre au premier appui de touche (`unlock()` sur `keydown`) ; silence sinon.
- Vent : bruit blanc en boucle → passe-bas (300 Hz + 40 Hz par m/s) → gain proportionnel au carré de la vitesse, nul à l'arrêt et plein à 40 m/s.
- Carre : même bruit → passe-bande à 1 500 Hz → gain de `0,25 · min(vitesse / 30, 1)` au sol, nul en l'air ; transitions lissées sur 50 ms.
- Chute : salve de bruit de 0,3 s à gain décroissant.
- `M` bascule la sourdine : le gain maître passe à 0.

## 14. HUD et menu — `src/ui/hud.ts`, `src/ui/hud.css`, `src/ui/menu.ts`, `src/ui/menu.css`

DOM brut dans `#hud`, au-dessus du canvas, mis à jour à 10 Hz. La feuille de style est importée depuis `src/main.ts`.

- Haut gauche : pastille colorée et nom du mode ou de la piste (`hud.setLocation`), vitesse en km/h (grande), altitude en m, dénivelé de la descente en m ; en station, panneau `Temps`, `Meilleur` et `Progression` en %.
- Haut droite : score de la descente, record.
- Centre : bandeau de résultat à l'arrivée (`Piste terminée — m:ss.cc`, `Nouveau record !`).
- Bas : barre d'aide repliable avec `H`, listant les commandes, dont `Échap` (menu des terrains / pistes).
- Chasse fixe, texte blanc ombré, aucune image. `pointer-events: none` : le HUD n'intercepte rien.
- `hud.update(état, score, station)` anime chrono et résultat ; `hud.bestTime(id)` / `hud.recordPisteTime(id, s)` lisent et écrivent le meilleur temps par piste (`supercraft.v1.piste.<id>`). `src/ui/stats.ts` gère le panneau `F3` (i/s, appels, triangles, chunks).

Le menu (`createMenu({ seed, onSelect })`) est un panneau DOM au-dessus du jeu (`z-index`, clic souris) : Monde ouvert (avec la seed) et les quatre pistes avec leur couleur et leur description. Il est ouvert au lancement, et `Échap` le rouvre en jeu ; la simulation reste alors en pause.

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
