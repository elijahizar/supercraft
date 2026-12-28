# Physique de ski à forces et figures aériennes

Remplace l'ADR-0006. Le modèle « carve arcade » tournait le cap librement puis ramenait la vitesse dans l'axe par une accroche scalaire : pas de carre, pas de rayon de virage, pas d'orientation du corps, donc pas de figures possibles. La gravité projetée et le collage au sol suffisaient à la V1 mais rendaient les décollages de bombé artificiels et les traversées peu lisibles.

La glisse repose désormais sur des forces dans le plan tangent du sol : gravité, frottement de semelle, et une force latérale de carre plafonnée par la neige. Sous le plafond, la vitesse suit le cap et le virage est un carve ; au-delà, les skis dérapent et dissipent l'énergie, ce qui produit traverse, freinage et chute de carre sans règle dédiée. Le contact ne colle plus au sol : le skieur décolle quand la surface tombe plus vite que la chute libre et atterrit quand il la rencontre. Les collisions d'obstacles utilisent la vitesse normale d'impact, et une chute glisse en ralentissant au lieu de s'arrêter net.

Les figures ajoutent une orientation complète (`quat`) et une vitesse angulaire en l'air : `A`/`D` font la vrille, `W`/`S` la rotation avant/arrière. L'atterrissage compare l'orientation des skis au sol et au déplacement ; une figure complète et propre émet `trick`.

## Conséquences

- Aucun moteur physique externe : aucun ne modélise ski-neige, le monde reste une fonction pure et la règle « une seule dépendance runtime » tient.
- La physique se répartit en modules purs : `skiGround.ts`, `skiAir.ts`, `skiCrash.ts`, `skiMath.ts`, `skiTuning.ts`, orchestrés par `skiPhysics.ts`.
- `SKI_TUNING` change de nature : coefficients de friction et vitesses angulaires remplacent `grip`, `drift`, `snap`, `crashAngle`.
- Les tests vérifient des comportements (carve aligné, dérapage qui freine, décollage sur bombé, 360° propre, 180° en chute, effleurement sans chute) et non des constantes.
- Le score n'intègre pas encore les figures : `trick` est prêt pour un jalon de score/HUD.
