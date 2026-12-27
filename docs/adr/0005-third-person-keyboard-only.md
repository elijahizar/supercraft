# Troisième personne, clavier seul

La caméra suit le skieur par derrière et la souris ne sert à rien : `A` et `D` tournent les skis. On voit ainsi les appuis, les skis et le terrain qui arrive, comme dans les jeux de ski, sans capture de pointeur ni réglage préalable. Cela s'écarte de Minecraft, où l'on regarde à la souris : piloter la direction d'un ski à la souris serait trop nerveux, et la première personne cacherait les virages.

## Conséquences

- La physique pilote un cap (`yaw`) et non une caméra.
- Un modèle de skieur visible est requis (ADR-0008).
