# Freinage au sol, pistes sinueuses et arrivée chronométrée

Les pistes droites de la station n'offraient ni courbe, ni rythme, ni objectif, et `S`/`↓` n'agissait qu'en l'air : impossible de ralentir volontairement au sol. Trois décisions corrigent cela sans nouvelle dépendance.

1. **Freinage** : au sol, `S`/`↓` devient un chasse-neige qui remplace `snowFriction` par `snowplowFriction` (`1.4`), coefficient supérieur à la pente de la noire (`0.95`) pour immobiliser le skieur sur toutes les pistes. La poussée `W` est ignorée frein tenu. En l'air, `S`/`↓` conserve la rotation arrière ; `airFlipArmed` évite toujours les flips involontaires.
2. **Tracés** : chaque piste reçoit un décalage latéral sinusoïdal amorti aux deux extrémités (`curveAmplitude`, `curveWaves`) et des bosses (`rollerAmplitude`, `rollerCount`) dont la pente locale reste inférieure à la pente de la piste. Le couloir, le détail atténué, les obstacles, les balises et les rochers de la noire suivent la courbe via `pisteCoords`.
3. **Objectif** : une arche à damier marque une ligne d'arrivée à `PISTE_FINISH_OFFSET` mètres avant la base. Un module pur `stationRun.ts` chronomètre la descente, détecte le franchissement entre deux positions successives à l'intérieur du couloir et compare au meilleur temps par piste, persisté dans le navigateur. Le HUD affiche temps, meilleur temps, progression et un bandeau de résultat.

## Conséquences

- La table `PISTES` porte les paramètres de courbe et de bosses, réglés par difficulté croissante.
- `pisteAt` et `pistePoint` deviennent courbes ; `pisteCurveOffset`, `pisteCoords`, `pisteFinishAlong` et `pisteRoller` sont les helpers partagés.
- Le chrono ne bloque jamais le jeu : après l'arrivée, le skieur continue de glisser et le temps reste figé.
- Le panneau `F3` quitte `main.ts` pour `src/ui/stats.ts` afin de garder le fichier d'assemblage sous 250 lignes.
