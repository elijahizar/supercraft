import * as THREE from 'three';
import { createAudio } from './audio/audio';
import { createFollowCamera } from './player/camera';
import { createInput, type Action } from './player/input';
import { createRunScore, scoreStep } from './player/runScore';
import { createSkier } from './player/skier';
import { createSkiState, stepSki, type SkiInput, type SkiState } from './player/skiPhysics';
import { createPisteMarkers } from './render/markers';
import { createSky } from './render/sky';
import { createSnowfall } from './render/snowfall';
import { createAtlasTexture } from './render/textures';
import { createTrails } from './render/trails';
import { RENDER_TUNING } from './render/tuning';
import { createHud } from './ui/hud';
import { createMenu } from './ui/menu';
import './ui/hud.css';
import { ChunkManager } from './world/chunks';
import {
  createWorlds,
  resetStart,
  startFor,
  type WorldChoice,
  type WorldStart,
} from './world/worlds';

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
const worlds = createWorlds(seed);
let current: WorldStart = startFor(worlds, { mode: 'open' });
console.log(`Seed : ${seed}`);

const terrainMaterial = new THREE.MeshLambertMaterial({
  map: createAtlasTexture(),
  vertexColors: true,
});
const chunks = new ChunkManager(scene, current.terrain, terrainMaterial);
const skier = createSkier(current.terrain);
scene.add(skier.group);
const snowfall = createSnowfall();
scene.add(snowfall.points);
const trails = createTrails(current.terrain);
scene.add(trails.group);
const audio = createAudio();
let muted = false;

const input = createInput();
const followCamera = createFollowCamera(camera, current.terrain);
const hud = createHud();
hud.setLocation(current.label, current.color);
const stats = document.createElement('div');
stats.className = 'hud-panel';
stats.style.cssText = 'display:none;left:50%;top:1rem;transform:translateX(-50%);align-items:center';
document.getElementById('hud')?.appendChild(stats);

let markers: THREE.Group | null = null;
function setMarkers(visible: boolean): void {
  if (visible && !markers) {
    markers = createPisteMarkers(worlds.resortTerrain);
    scene.add(markers);
  }
  if (markers) markers.visible = visible;
}

let lastInput: SkiInput = {
  steer: 0, push: false, down: false, tuck: false, jump: false,
};
let state = createSkiState(current.pos, current.yaw);
state.graceTimer = GRACE_TIME;
let score = createRunScore(state.pos.y);
skier.update(state, lastInput, 0);
followCamera.update(state, 0);
snowfall.update(camera.position, 0);
trails.update(state);

function applyChoice(choice: WorldChoice): void {
  hud.finishRun(score);
  const start = startFor(worlds, choice);
  current = start;
  chunks.setTerrain(start.terrain);
  skier.setGround(start.terrain);
  trails.setTerrain(start.terrain);
  trails.clear();
  followCamera.setGround(start.terrain);
  followCamera.reset();
  setMarkers(start.piste !== null);
  state = createSkiState(start.pos, start.yaw);
  state.graceTimer = GRACE_TIME;
  score = createRunScore(state.pos.y);
  lastInput = { steer: 0, push: false, down: false, tuck: false, jump: false };
  input.clear();
  hud.setLocation(start.label, start.color);
  skier.update(state, lastInput, 0);
  followCamera.update(state, 0);
  trails.update(state);
  chunks.update(state.pos);
}

const menu = createMenu({ seed, onSelect: applyChoice });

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
  hud.finishRun(score);
  const next = resetStart(worlds, current, action === 'peak', state.pos);
  state = createSkiState(next.pos, next.yaw);
  state.graceTimer = GRACE_TIME;
  score = createRunScore(state.pos.y);
  trails.clear();
  followCamera.reset();
  followCamera.update(state, 0);
  skier.update(state, lastInput, 0);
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
let paused = false;

function frame(now: number): void {
  const elapsed = Math.min((now - lastTime) / 1000, MAX_FRAME_TIME);
  lastTime = now;
  const menuOpen = menu.isOpen();
  if (menuOpen !== paused) {
    paused = menuOpen;
    input.clear();
    accumulator = 0;
  }
  if (!menuOpen) {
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
      const events = stepSki(state, skiInput, current.terrain, FIXED_STEP);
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
    audio.update(state, elapsed);
  } else {
    input.clear();
  }
  snowfall.update(camera.position, elapsed);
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

menu.open();
requestAnimationFrame(frame);
