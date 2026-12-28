import * as THREE from 'three';
import type { Vec3 } from '../world/terrain';
import { RENDER_TUNING } from './tuning';

const SNOW_VOLUME_WIDTH = 40;
const SNOW_VOLUME_HEIGHT = 24;
const SNOW_VOLUME_DEPTH = 40;
const SNOW_FALL_MIN = 1.2;
const SNOW_FALL_MAX = 2.5;
const SNOW_SWAY_SPEED = 1.7;
const SNOW_SWAY_METERS = 0.35;
const SNOW_SIZE = 0.12;
const SNOW_OPACITY = 0.8;
const SNOW_TEXTURE_SIZE = 32;
const SNOW_COLOR = 0xffffff;

export interface Snowfall {
  points: THREE.Points;
  update(cameraPosition: Vec3, dt: number): void;
}

function createDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SNOW_TEXTURE_SIZE;
  canvas.height = SNOW_TEXTURE_SIZE;
  const context = canvas.getContext('2d');
  if (context) {
    const radius = SNOW_TEXTURE_SIZE / 2;
    const gradient = context.createRadialGradient(
      radius,
      radius,
      0,
      radius,
      radius,
      radius,
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.45, 'rgba(255, 255, 255, 0.75)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, SNOW_TEXTURE_SIZE, SNOW_TEXTURE_SIZE);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function wrap(value: number, min: number, size: number): number {
  return ((((value - min) % size) + size) % size) + min;
}

export function createSnowfall(): Snowfall {
  const count = RENDER_TUNING.snowCount;
  const positions = new Float32Array(count * 3);
  const fallSpeeds = new Float32Array(count);
  const swayPhases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * SNOW_VOLUME_WIDTH;
    positions[i * 3 + 1] = (Math.random() - 0.5) * SNOW_VOLUME_HEIGHT;
    positions[i * 3 + 2] = (Math.random() - 0.5) * SNOW_VOLUME_DEPTH;
    fallSpeeds[i] =
      SNOW_FALL_MIN + Math.random() * (SNOW_FALL_MAX - SNOW_FALL_MIN);
    swayPhases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', positionAttribute);

  const material = new THREE.PointsMaterial({
    color: SNOW_COLOR,
    map: createDiscTexture(),
    size: SNOW_SIZE,
    sizeAttenuation: true,
    transparent: true,
    opacity: SNOW_OPACITY,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;

  let time = 0;
  const halfWidth = SNOW_VOLUME_WIDTH / 2;
  const halfHeight = SNOW_VOLUME_HEIGHT / 2;
  const halfDepth = SNOW_VOLUME_DEPTH / 2;

  const update = (cameraPosition: Vec3, dt: number): void => {
    time += dt;
    const minX = cameraPosition.x - halfWidth;
    const minY = cameraPosition.y - halfHeight;
    const minZ = cameraPosition.z - halfDepth;
    for (let i = 0; i < count; i++) {
      const offset = i * 3;
      const phase = swayPhases[i];
      const swayX = Math.sin(time * SNOW_SWAY_SPEED + phase) * SNOW_SWAY_METERS;
      const swayZ =
        Math.cos(time * SNOW_SWAY_SPEED * 0.7 + phase * 1.3) * SNOW_SWAY_METERS;
      const x = positions[offset] + swayX * dt;
      const y = positions[offset + 1] - fallSpeeds[i] * dt;
      const z = positions[offset + 2] + swayZ * dt;
      positions[offset] = wrap(x, minX, SNOW_VOLUME_WIDTH);
      positions[offset + 1] = wrap(y, minY, SNOW_VOLUME_HEIGHT);
      positions[offset + 2] = wrap(z, minZ, SNOW_VOLUME_DEPTH);
    }
    positionAttribute.needsUpdate = true;
  };

  return { points, update };
}
