# Supercraft

Jeu de ski free ride en monde enneigé voxel : monde ouvert infini ou station à quatre pistes. Ce document fixe le vocabulaire partagé par le jeu, le code et les documents.

## Language

### Monde

**Seed** : entier qui détermine l'intégralité du monde.
_Avoid_ : graine, world id

**Terrain** : surface et décorations du monde en tout point, calculées à partir de la seed.
_Avoid_ : map, niveau, biome (il n'y en a qu'un)

**Champ brut** : hauteur continue du relief avant tout arrondi, issue du bruit.
_Avoid_ : raw noise, heightmap

**Sol** : surface sur laquelle glisse le skieur et que dessine le rendu — la même pour les deux.
_Avoid_ : collision mesh, ground mesh

**Coin** : point du monde à coordonnées entières où le champ est évalué.
**Cellule** : carré d'un mètre entre quatre coins.
**Bloc** : mètre cube, unité visuelle des falaises, des arbres et des rochers.
_Avoid_ : voxel (rien n'est stocké)

**Chunk** : carré de 16 × 16 cellules ; unité de chargement du rendu, sans rôle dans le jeu.
_Avoid_ : région, tile

**Pente** : inclinaison du sol en un point.
_Avoid_ : slope (en français), degré

**Monde ouvert** : mode de jeu infini dont le terrain est calculé à partir de la seed.
_Avoid_ : free ride, open world

**Station** : montagne fixe à un sommet et quatre pistes balisées, indépendante de la seed du monde ouvert.
_Avoid_ : resort, montagne, map de station

**Piste** : couloir balisé et sinueux de la station descendant du sommet ; verte, bleue, rouge ou noire, de pente croissante, de largeur et de courbes décroissantes, avec des bosses.
_Avoid_ : run, trail, chemin, niveau

**Bosse** : ondulation du sol le long d'une piste, d'amplitude croissante avec la difficulté ; elle peut faire décoller en vitesse.
_Avoid_ : roller (en français), bump

**Arrivée** : ligne sous l'arche à damier, avant la base de la piste ; la franchir dans le couloir arrête le chrono.
_Avoid_ : finish line, ligne d'arrivée

**Menu** : écran de choix du monde ouvert ou d'une piste, affiché au lancement et rouvert avec `Échap`.

**Falaise** : zone dont la pente dépasse le seuil de falaise ; le rendu y dessine des marches de blocs.
**Ligne d'arbres** : altitude au-dessus de laquelle aucun arbre ne pousse.
**Sommet** : point haut unique de la **Station**, en `(0, 0)` ; départ des quatre **Pistes**.
**Pic** : maximum local du champ brut ; destination de la touche `R` dans le **Monde ouvert**.
**Spawn** : point de départ de la partie, sur un pic.
**Obstacle** : arbre ou rocher ; un impact à vitesse provoque une chute.

### Skieur

**Cap** : direction pointée par les skis au sol (`yaw`) ; en l'air, cap de référence de la caméra.
_Avoid_ : heading, direction

**Orientation** : pose complète des skis (`quat`) ; au sol elle suit le cap et la pente, en l'air elle porte les figures.

**Carve** : glisse dans l'axe du cap.
**Dérive** : écart entre le cap et le vecteur vitesse ; elle freine.
_Avoid_ : drift, skid

**Accroche** : capacité de la neige à ramener la vitesse sur le cap.
_Avoid_ : grip, friction (l'accroche n'est pas un frottement)

**Tuck** : position repliée qui réduit la traînée.
**Poussée** : avance sur le plat avec la touche `W`.
**Frein** : chasse-neige au sol avec `S`/`↓` ; il arrête le skieur même en pente et empêche la poussée.
**Saut** : sortie du sol volontaire.
**Vrille** : rotation en l'air autour de l'axe des skis (`A`/`D`).
_Avoid_ : spin
**Rotation** : rotation en l'air autour de l'axe latéral (`W`/`S`).
_Avoid_ : flip
**Figure** : atterrissage propre après une vrille ou une rotation complète ; événement `trick`.
**Chute** : état temporaire où le skieur est au sol après un impact ; il glisse, ralentit puis se relève sur place.
_Avoid_ : mort, dégâts (il n'y en a pas)

### Partie

**Descente** : période entre deux remontées (`R`, `T`) ou depuis le spawn ; unité du score.
**Score de descente** : points d'une descente, calculés depuis la distance, la vitesse max et le temps en l'air.
**Record** : meilleure descente, conservée dans le navigateur.
_Avoid_ : meilleur score, high score

**Chrono** : temps écoulé depuis le départ d'une piste jusqu'à son arrivée.
**Meilleur temps** : plus court chrono réussi sur une piste, conservé par piste dans le navigateur.

**Trace** : marque laissée dans la neige par un ski.

## Relationships

- Une **Seed** détermine entièrement le **Terrain** du **Monde ouvert** ; la **Station** est fixe.
- Un **Chunk** couvre 16 × 16 **Cellules** ; une cellule s'appuie sur quatre **Coins**.
- Le **Sol** suit le **champ brut**, sauf dans les **falaises** où il suit des marches de **blocs**.
- Une **Station** a un **Sommet** et quatre **Pistes** ; chaque **Piste** commence près du sommet et descend jusqu'à la base.
- Une **Descente** commence au **Spawn**, sur un **Pic** ou au départ d'une **Piste** ; une **Chute** l'interrompt sans la terminer ; une **Piste** se termine à son **Arrivée** chronométrée.
- Un **Obstacle** ou un atterrissage trop de travers provoque une **Chute**.

## Example dialogue

> **Dev** : « Quand le skieur arrive au bas d'une vallée, il est bloqué ? »
> **Jeu** : « Non. Il remonte avec `R`, qui le place sur le **pic** le plus proche. Une nouvelle **descente** commence et l'ancienne reste scorée. »
> **Dev** : « Et s'il traverse une **falaise** ? »
> **Jeu** : « Le **sol** y devient des marches de **blocs** : il décolle d'une marche et retombe. Selon l'impact, il **chute** ou repart. »

## Flagged ambiguities

- « pente » désigne l'inclinaison du sol, pas une piste.
- « bloc » est une unité visuelle d'un mètre cube ; le jeu ne stocke aucun voxel.
- « chute » désigne l'état du skieur après un impact, jamais le dénivelé parcouru.
- « terrain » est le monde calculé ; le rendu n'en est qu'une représentation par chunks.
- « record » a remplacé « meilleur score », employé au début du projet.
