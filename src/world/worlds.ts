import { pisteById, pisteStart, type Piste, type PisteId } from './pistes';
import { createResortTerrain } from './resort';
import {
  TERRAIN_TUNING,
  createTerrain,
  downhillYaw,
  type Terrain,
  type Vec3,
} from './terrain';

const SPAWN_SEARCH_STEP = 256;
const SPAWN_SEARCH_RINGS = 8;
const SPAWN_SEARCH_DIRECTIONS = 8;
const OPEN_LOCATION_COLOR = '#cfe3f5';

export type WorldChoice =
  | { mode: 'open' }
  | { mode: 'resort'; piste: PisteId };

export interface Worlds {
  seed: number;
  openTerrain: Terrain;
  openSpawn: Vec3;
  resortTerrain: Terrain;
}

export interface WorldStart {
  terrain: Terrain;
  piste: Piste | null;
  pos: Vec3;
  yaw: number;
  label: string;
  color: string;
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
      const peak = terrain.nearestPeak(Math.cos(angle) * radius, Math.sin(angle) * radius);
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

export function createWorlds(seed: number): Worlds {
  const openTerrain = createTerrain(seed);
  return {
    seed,
    openTerrain,
    openSpawn: resolveSpawn(openTerrain),
    resortTerrain: createResortTerrain(),
  };
}

export function startFor(worlds: Worlds, choice: WorldChoice): WorldStart {
  if (choice.mode === 'open') {
    const terrain = worlds.openTerrain;
    const pos = worlds.openSpawn;
    return {
      terrain,
      piste: null,
      pos,
      yaw: downhillYaw(terrain, pos.x, pos.z),
      label: 'Monde ouvert',
      color: OPEN_LOCATION_COLOR,
    };
  }
  const piste = pisteById(choice.piste);
  const terrain = worlds.resortTerrain;
  return {
    terrain,
    piste,
    pos: pisteStart(terrain, piste),
    yaw: piste.angle,
    label: piste.label,
    color: piste.cssColor,
  };
}

export function resetStart(
  worlds: Worlds,
  current: WorldStart,
  peak: boolean,
  from: Vec3,
): { pos: Vec3; yaw: number } {
  if (current.piste) {
    const pos = pisteStart(worlds.resortTerrain, current.piste);
    return { pos, yaw: current.piste.angle };
  }
  const terrain = worlds.openTerrain;
  const pos = peak ? terrain.nearestPeak(from.x, from.z) : worlds.openSpawn;
  return { pos, yaw: downhillYaw(terrain, pos.x, pos.z) };
}
