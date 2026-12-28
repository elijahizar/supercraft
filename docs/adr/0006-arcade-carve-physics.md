# Physique de ski « carve arcade »

Remplacé par l'ADR-0009 (physique à forces et figures aériennes).

La glisse repose sur un modèle simple et réglable : la gravité tire le long de la pente, la vitesse se ramène progressivement sur l'axe des skis (accroche), et l'écart entre le cap et la vitesse (dérive) freine. On freine donc en se mettant travers, sans bouton de frein. Une simulation à deux skis avec prise de carre serait plus crédible, mais longue à régler et frustrante par défaut.

## Conséquences

- Environ vingt constantes, rassemblées dans `SKI_TUNING` ; le réglage du ressenti est le principal travail de M3 puis de M7.
- Les tests vérifient des comportements (accélération en descente, freinage en travers, signe du virage) et non des valeurs.
