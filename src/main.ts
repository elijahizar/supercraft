import * as THREE from 'three';
import { createAudio } from './audio/audio';
import { createFollowCamera } from './player/camera';
import { createInput, type Action } from './player/input';
import { createRunScore, scoreStep } from './player/runScore';
import { createSkier } from './player/skier';
import {
  createSkiState,
  stepSki,
  type SkiInput,
  type SkiState,
} from './player/skiPhysics';
import { createSky } from './render/sky';
import { createSnowfall } from './render/snowfall';
import { createAtlasTexture } from './render/textures';
import { createTrails } from './render/trails';
import { RENDER_TUNING } from './render/tuning';
import { createHud } from './ui/hud';
import './ui/hud.css';
import { ChunkManager } from './world/chunks';
import {
  TERRAIN_TUNING,
  createTerrain,
  downhillYaw,
  type Terrain,
  type Vec3,
} from './world/terrain';

const FIXED_STEP = 1 / 120;
const MAX_STEPS_PER_FRAME = 8;
const MAX_FRAME_TIME = 0.1;
const CAMERA_FOV = 70;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 300;
const MAX_SEED = 0x100000000;
const GRACE_TIME = 0.5;
const STATS_KEY = 'F3';
const STATS_INTERVAL_MS = 250;
const SPAWN_SEARCH_STEP = 256;
const SPAWN_SEARCH_RINGS = 8;
const SPAWN_SEARCH_DIRECTIONS = 8;

function readSeed(): number {
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (raw !== null) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Math.floor(Math.random() * MAX_SEED);
}

function resolveSpawn(terrain: Terrain): Vec3 {
  const base = terrain.spawnPoint();
  if (base.y > TERRAIN_TUNING.treeLine) return base;
  for (let ring = 1; ring <= SPAWN_SEARCH_RINGS; ring++) {
    const radius = ring * SPAWN_SEARCH_STEP;
    let best: Vec3 | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < SPAWN_SEARCH_DIRECTIONS; i++) {
      const angle = (i * Math.PI * 2) / SPAWN_SEARCH_DIRECTIONS;
      const peak = terrain.nearestPeak(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
      );
      if (peak.y <= TERRAIN_TUNING.treeLine) continue;
      const dist = Math.hypot(peak.x, peak.z);
      if (dist < bestDist) {
        best = peak;
        bestDist = dist;
      }
    }
    if (best) return best;
  }
  return base;
}

const container = document.getElementById('app');
if (!container) {
  throw new Error('Conteneur #app introuvable');
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER_TUNING.pixelRatioCap));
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
const terrain = createTerrain(seed);
const spawn = resolveSpawn(terrain);
console.log(`Seed : ${seed}`);

const terrainMaterial = new THREE.MeshLambertMaterial({
  map: createAtlasTexture(),
  vertexColors: true,
});
const chunks = new ChunkManager(scene, terrain, terrainMaterial);

const skier = createSkier(terrain);
scene.add(skier.group);

const snowfall = createSnowfall();
scene.add(snowfall.points);
const trails = createTrails(terrain);
scene.add(trails.group);
const audio = createAudio();
let muted = false;

const input = createInput();
const followCamera = createFollowCamera(camera, terrain);
const hud = createHud();
const stats = document.createElement('div');
stats.className = 'hud-panel';
stats.style.cssText = 'display:none;left:50%;top:1rem;transform:translateX(-50%);align-items:center';
document.getElementById('hud')?.appendChild(stats);
let lastInput: SkiInput = {
  steer: 0, push: false, down: false, tuck: false, jump: false,
};
let state = createSkiState(spawn, downhillYaw(terrain, spawn.x, spawn.z));
state.graceTimer = GRACE_TIME;
let score = createRunScore(state.pos.y);
skier.update(state, lastInput, 0);
followCamera.update(state, 0);
snowfall.update(camera.position, 0);
trails.update(state);

window.addEventListener('keydown', (event) => {
  audio.unlock();
  if (event.code !== STATS_KEY) return;
  event.preventDefault();
  stats.style.display = stats.style.display === 'none' ? 'flex' : 'none';
});

function applyAction(action: Action): void {
  if (action === 'help') {
    hud.toggleHelp();
    return;
  }
  if (action === 'mute') {
    muted = !muted;
    audio.setMuted(muted);
    return;
  }
  let target: Vec3 | null = null;
  if (action === 'peak') {
    target = terrain.nearestPeak(state.pos.x, state.pos.z);
  } else if (action === 'spawn') {
    target = spawn;
  }
  if (!target) return;
  hud.finishRun(score);
  state = createSkiState(target, downhillYaw(terrain, target.x, target.z));
  state.graceTimer = GRACE_TIME;
  score = createRunScore(state.pos.y);
}

window.addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER_TUNING.pixelRatioCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

let accumulator = 0;
let lastTime = performance.now();
let statsFrames = 0;
let statsStart = performance.now();

function frame(now: number): void {
  const elapsed = Math.min((now - lastTime) / 1000, MAX_FRAME_TIME);
  lastTime = now;
  input.poll();
  accumulator = Math.min(
    accumulator + elapsed,
    FIXED_STEP * MAX_STEPS_PER_FRAME,
  );

  let steps = 0;
  while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
    const skiInput = input.read();
    lastInput = skiInput;
    const prev: SkiState = {
      ...state,
      pos: { ...state.pos },
      vel: { ...state.vel },
      quat: { ...state.quat },
      angVel: { ...state.angVel },
    };
    const events = stepSki(state, skiInput, terrain, FIXED_STEP);
    scoreStep(score, prev, state, events);
    for (const event of events) {
      if (event.type === 'crash') audio.crash();
    }
    accumulator -= FIXED_STEP;
    steps += 1;
  }

  for (const action of input.actions) applyAction(action);
  input.actions.length = 0;

  skier.update(state, lastInput, elapsed);
  followCamera.update(state, elapsed);
  trails.update(state);
  snowfall.update(camera.position, elapsed);
  audio.update(state, elapsed);
  chunks.update(state.pos);
  hud.update(state, score);

  renderer.render(scene, camera);

  statsFrames += 1;
  const statsElapsed = now - statsStart;
  if (statsElapsed >= STATS_INTERVAL_MS) {
    if (stats.style.display !== 'none') {
      const fps = Math.round((statsFrames * 1000) / statsElapsed);
      let chunkCount = 0;
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh && object.material === terrainMaterial) chunkCount += 1;
      });
      const info = renderer.info.render;
      stats.textContent =
        `${fps} i/s · ${info.calls} appels · ${info.triangles} triangles · ${chunkCount} chunks`;
    }
    statsFrames = 0;
    statsStart = now;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
