# Menu de modes et station à quatre pistes

Le monde ouvert infini répond à l'exploration libre, mais un joueur qui veut une descente cadrée a besoin de repères lisibles : un sommet, une arrivée et un niveau de difficulté choisi. Le menu de lancement propose donc cinq entrées — Monde ouvert ou l'une des quatre pistes d'une même station — et `Échap` permet d'en changer en jeu.

La station reste une fonction pure et déterministe, comme le monde ouvert (ADR-0002) : une montagne fixe (`resortSeed`) à un sommet et quatre couloirs dans les directions cardinales, de la verte large et douce à la noire raide, étroite et rocailleuse. Les deux terrains partagent le même constructeur de surface (`surface.ts`) pour le sol, les falaises et les obstacles ; seuls le champ brut et les règles d'obstacles changent. Choisir une entrée du menu remplace le terrain courant sans recharger la page : chunks, skieur, traces et caméra reçoivent le nouveau sol.

## Conséquences

- `pistes.ts` porte la table unique des quatre pistes (direction, pente, largeur, couleur) ; `resort.ts` en déduit le champ brut, les épaules et les obstacles.
- `worlds.ts` centralise les choix de mode, les départs et les remontées `R`/`T` ; `main.ts` ne garde que l'assemblage et la boucle.
- Le menu est un panneau DOM cliquable et pilotable au clavier, sans dépendance nouvelle ; il met la simulation en pause sans interrompre la scène rendue.
- Le HUD affiche le mode ou la piste courante avec sa pastille de couleur ; un maillage fusionné unique dessine les balises colorées des pistes en station.
- En station, `R` et `T` ramènent tous deux au départ de la piste courante pour éviter le sommet ponctuel où les quatre pentes se rencontrent.
- La station est lissée sans falaises arrondies : les pentes skiables restent régulières.
