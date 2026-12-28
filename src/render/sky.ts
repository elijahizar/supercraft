import * as THREE from 'three';
import { RENDER_TUNING } from './tuning';

const SKY_COLOR = 0xcfe3f5;
const HEMISPHERE_SKY_COLOR = 0xdbeafe;
const HEMISPHERE_GROUND_COLOR = 0xffffff;
const SUN_COLOR = 0xfff4e0;
const SUN_INTENSITY = 1.6;
const SUN_DISTANCE = 100;

export function createSky(scene: THREE.Scene): void {
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.Fog(SKY_COLOR, RENDER_TUNING.fogNear, RENDER_TUNING.fogFar);

  const hemisphere = new THREE.HemisphereLight(
    HEMISPHERE_SKY_COLOR,
    HEMISPHERE_GROUND_COLOR,
  );
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  // Nord sur -Z et ouest sur -X : le soleil vient du nord-ouest et du haut.
  sun.position.set(-SUN_DISTANCE, SUN_DISTANCE * 2, -SUN_DISTANCE);
  scene.add(hemisphere, sun);
}
