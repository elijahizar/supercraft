import * as THREE from 'three';
import { createSky } from './render/sky';

const FIXED_STEP = 1 / 120;
const MAX_STEPS_PER_FRAME = 8;
const PIXEL_RATIO_CAP = 2;
const CAMERA_FOV = 70;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 300;
const MAX_SEED = 0x100000000;

function readSeed(): number {
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (raw !== null) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Math.floor(Math.random() * MAX_SEED);
}

const container = document.getElementById('app');
if (!container) {
  throw new Error('Conteneur #app introuvable');
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
createSky(scene);

const camera = new THREE.PerspectiveCamera(
  CAMERA_FOV,
  window.innerWidth / window.innerHeight,
  CAMERA_NEAR,
  CAMERA_FAR,
);

const seed = readSeed();
console.log(`Seed : ${seed}`);

window.addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// Physique et logique du jeu seront branchées dans les jalons suivants.
function step(_dt: number): void {}

let accumulator = 0;
let lastTime = performance.now();

function frame(now: number): void {
  const elapsed = Math.min(
    (now - lastTime) / 1000,
    FIXED_STEP * MAX_STEPS_PER_FRAME,
  );
  lastTime = now;
  accumulator += elapsed;

  let steps = 0;
  while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
    step(FIXED_STEP);
    accumulator -= FIXED_STEP;
    steps += 1;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
