import { hash2 } from './noise';
import type { Collider, Terrain, Vec3 } from './terrain';

export interface SurfaceTuning {
  cliffGradient: number;
  treeLine: number;
  treeDensityLow: number;
  treeDensityHigh: number;
  treeMaxSlope: number;
  rockDensity: number;
}

export type CellObstacles = (
  ix: number,
  iz: number,
  cx: number,
  cz: number,
  y: number,
  slope: number,
) => Collider[];

const CACHE_LIMIT = 65536;
const NORMAL_EPSILON = 0.25;
const TREE_DENSITY_LOW_ALTITUDE = 20;
const TREE_RADIUS = 0.6;
const TREE_HEIGHT = 5;
const ROCK_RADIUS_MIN = 0.5;
const ROCK_RADIUS_MAX = 1;
const ROCK_SLOPE_MIN = 0.2;
const ROCK_SLOPE_MAX = 1;

function memoGet<T>(cache: Map<string, T>, key: string, compute: () => T): T {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  const value = compute();
  cache.set(key, value);
  return value;
}

function treeDensity(tuning: SurfaceTuning, y: number): number {
  const span = tuning.treeLine - TREE_DENSITY_LOW_ALTITUDE;
  const ratio = Math.min(1, Math.max(0, (y - TREE_DENSITY_LOW_ALTITUDE) / span));
  return tuning.treeDensityLow + (tuning.treeDensityHigh - tuning.treeDensityLow) * ratio;
}

export function makeRock(
  seed: number,
  ix: number,
  iz: number,
  x: number,
  y: number,
  z: number,
): Collider {
  const radius =
    ROCK_RADIUS_MIN +
    (ROCK_RADIUS_MAX - ROCK_RADIUS_MIN) * hash2(seed + 2, ix, iz);
  return { kind: 'rock', x, z, y, radius, height: radius * 2 };
}

export function defaultCellObstacles(
  seed: number,
  tuning: SurfaceTuning,
  ix: number,
  iz: number,
  cx: number,
  cz: number,
  y: number,
  slope: number,
): Collider[] {
  const out: Collider[] = [];
  if (
    y < tuning.treeLine &&
    slope < tuning.treeMaxSlope &&
    hash2(seed, ix, iz) < treeDensity(tuning, y)
  ) {
    out.push({
      kind: 'tree',
      x: cx,
      z: cz,
      y,
      radius: TREE_RADIUS,
      height: TREE_HEIGHT,
    });
  }
  if (
    slope > ROCK_SLOPE_MIN &&
    slope < ROCK_SLOPE_MAX &&
    hash2(seed + 1, ix, iz) < tuning.rockDensity
  ) {
    out.push(makeRock(seed, ix, iz, cx, y, cz));
  }
  return out;
}

export interface SurfaceOptions {
  seed: number;
  tuning: SurfaceTuning;
  rawHeight(x: number, z: number): number;
  obstacles?: CellObstacles;
  nearestPeak(x: number, z: number, groundHeight: (x: number, z: number) => number): Vec3;
  spawnPoint(
    groundHeight: (x: number, z: number) => number,
    nearestPeak: (x: number, z: number) => Vec3,
  ): Vec3;
}

export function createSurfaceTerrain(options: SurfaceOptions): Terrain {
  const { seed, tuning, rawHeight } = options;
  const buildObstacles: CellObstacles =
    options.obstacles ?? ((ix, iz, cx, cz, y, slope) =>
      defaultCellObstacles(seed, tuning, ix, iz, cx, cz, y, slope));

  function slope(x: number, z: number): number {
    const dx = (rawHeight(x + 0.5, z) - rawHeight(x - 0.5, z)) / 1;
    const dz = (rawHeight(x, z + 0.5) - rawHeight(x, z - 0.5)) / 1;
    return Math.hypot(dx, dz);
  }

  const cliffCache = new Map<string, boolean>();
  function isCliff(ix: number, iz: number): boolean {
    return memoGet(cliffCache, `${ix},${iz}`, () => slope(ix, iz) > tuning.cliffGradient);
  }

  const cornerCache = new Map<string, number>();
  function cornerHeight(ix: number, iz: number): number {
    return memoGet(cornerCache, `${ix},${iz}`, () => {
      const h = rawHeight(ix, iz);
      return isCliff(ix, iz) ? Math.round(h) : h;
    });
  }

  function groundHeight(x: number, z: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const h00 = cornerHeight(ix, iz);
    const h10 = cornerHeight(ix + 1, iz);
    const h01 = cornerHeight(ix, iz + 1);
    if (fx + fz <= 1) {
      return h00 + fx * (h10 - h00) + fz * (h01 - h00);
    }
    const h11 = cornerHeight(ix + 1, iz + 1);
    return h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
  }

  function groundNormal(x: number, z: number): Vec3 {
    const e = NORMAL_EPSILON;
    const dx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e);
    const dz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
    const len = Math.hypot(dx, 1, dz);
    return { x: -dx / len, y: 1 / len, z: -dz / len };
  }

  const cellCache = new Map<string, Collider[]>();
  function objectsNear(x: number, z: number, radius: number): Collider[] {
    const minX = Math.floor(x - radius - 1);
    const maxX = Math.floor(x + radius + 1);
    const minZ = Math.floor(z - radius - 1);
    const maxZ = Math.floor(z + radius + 1);
    const result: Collider[] = [];
    for (let iz = minZ; iz <= maxZ; iz++) {
      for (let ix = minX; ix <= maxX; ix++) {
        const colliders = memoGet(cellCache, `${ix},${iz}`, () => {
          const cx = ix + 0.5;
          const cz = iz + 0.5;
          const y = groundHeight(cx, cz);
          const s = slope(cx, cz);
          return buildObstacles(ix, iz, cx, cz, y, s);
        });
        for (const collider of colliders) {
          const reach = radius + collider.radius;
          const dx = collider.x - x;
          const dz = collider.z - z;
          if (dx * dx + dz * dz <= reach * reach) result.push(collider);
        }
      }
    }
    return result;
  }

  const nearestPeak = (x: number, z: number): Vec3 =>
    options.nearestPeak(x, z, groundHeight);

  return {
    rawHeight,
    cornerHeight,
    groundHeight,
    groundNormal,
    slope,
    isCliff,
    objectsNear,
    nearestPeak,
    spawnPoint: () => options.spawnPoint(groundHeight, nearestPeak),
  };
}
