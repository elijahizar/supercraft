import { createNoise2D, fbm, hash2, ridged } from './noise';

export interface Vec3 { x: number; y: number; z: number }

export interface Collider {
  kind: 'tree' | 'rock';
  x: number;
  z: number;
  y: number;
  radius: number;
  height: number;
}

export interface Terrain {
  rawHeight(x: number, z: number): number;
  cornerHeight(ix: number, iz: number): number;
  groundHeight(x: number, z: number): number;
  groundNormal(x: number, z: number): Vec3;
  slope(x: number, z: number): number;
  isCliff(ix: number, iz: number): boolean;
  objectsNear(x: number, z: number, radius: number): Collider[];
  nearestPeak(x: number, z: number): Vec3;
  spawnPoint(): Vec3;
}

export const TERRAIN_TUNING = {
  baseHeight: 10,
  massifAmplitude: 140,
  massifScale: 260,
  massifExponent: 1.5,
  ridgeAmplitude: 45,
  ridgeScale: 110,
  detailAmplitude: 3,
  detailScale: 18,
  cliffGradient: 1.2,
  treeLine: 70,
  treeDensityLow: 0.07,
  treeDensityHigh: 0.012,
  treeMaxSlope: 0.8,
  rockDensity: 0.004,
} as const;

const CACHE_LIMIT = 65536;
const NORMAL_EPSILON = 0.25;
const TREE_DENSITY_LOW_ALTITUDE = 20;
const TREE_RADIUS = 0.6;
const TREE_HEIGHT = 5;
const ROCK_SLOPE_MIN = 0.2;
const ROCK_SLOPE_MAX = 1;
const ROCK_RADIUS_MIN = 0.5;
const ROCK_RADIUS_MAX = 1;
const PEAK_GRID_STEP = 16;
const PEAK_GRID_RADIUS = 256;
const PEAK_REFINE_STEPS = [16, 8, 4, 2, 1, 0.5] as const;
const NEIGHBOR_OFFSETS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

function memoGet<T>(cache: Map<string, T>, key: string, compute: () => T): T {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  const value = compute();
  cache.set(key, value);
  return value;
}

export function createTerrain(seed: number): Terrain {
  const t = TERRAIN_TUNING;
  const nMassif = createNoise2D(seed, 1);
  const nRidge = createNoise2D(seed, 2);
  const nDetail = createNoise2D(seed, 3);

  function rawHeight(x: number, z: number): number {
    const m = (fbm(nMassif, x / t.massifScale, z / t.massifScale, 4) + 1) / 2;
    const r = ridged(nRidge, x / t.ridgeScale, z / t.ridgeScale, 4);
    const detail = t.detailAmplitude * fbm(nDetail, x / t.detailScale, z / t.detailScale, 3);
    return t.baseHeight + t.massifAmplitude * Math.pow(m, t.massifExponent) + t.ridgeAmplitude * r * m + detail;
  }

  function slope(x: number, z: number): number {
    const dx = (rawHeight(x + 0.5, z) - rawHeight(x - 0.5, z)) / 1;
    const dz = (rawHeight(x, z + 0.5) - rawHeight(x, z - 0.5)) / 1;
    return Math.hypot(dx, dz);
  }

  const cliffCache = new Map<string, boolean>();
  function isCliff(ix: number, iz: number): boolean {
    return memoGet(cliffCache, `${ix},${iz}`, () => slope(ix, iz) > t.cliffGradient);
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

  function treeDensity(y: number): number {
    const span = t.treeLine - TREE_DENSITY_LOW_ALTITUDE;
    const ratio = Math.min(1, Math.max(0, (y - TREE_DENSITY_LOW_ALTITUDE) / span));
    return t.treeDensityLow + (t.treeDensityHigh - t.treeDensityLow) * ratio;
  }

  function cellColliders(ix: number, iz: number): Collider[] {
    const cx = ix + 0.5;
    const cz = iz + 0.5;
    const y = groundHeight(cx, cz);
    const s = slope(cx, cz);
    const out: Collider[] = [];
    if (y < t.treeLine && s < t.treeMaxSlope && hash2(seed, ix, iz) < treeDensity(y)) {
      out.push({
        kind: 'tree',
        x: cx,
        z: cz,
        y,
        radius: TREE_RADIUS,
        height: TREE_HEIGHT,
      });
    }
    if (s > ROCK_SLOPE_MIN && s < ROCK_SLOPE_MAX && hash2(seed + 1, ix, iz) < t.rockDensity) {
      const radius =
        ROCK_RADIUS_MIN +
        (ROCK_RADIUS_MAX - ROCK_RADIUS_MIN) * hash2(seed + 2, ix, iz);
      out.push({
        kind: 'rock',
        x: cx,
        z: cz,
        y,
        radius,
        height: radius * 2,
      });
    }
    return out;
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
        const key = `${ix},${iz}`;
        const colliders = memoGet(cellCache, key, () => cellColliders(ix, iz));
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

  function nearestPeak(x: number, z: number): Vec3 {
    let bestX = x;
    let bestZ = z;
    let bestH = rawHeight(x, z);
    const gridCount = Math.floor(PEAK_GRID_RADIUS / PEAK_GRID_STEP);
    const radiusSq = PEAK_GRID_RADIUS * PEAK_GRID_RADIUS;
    for (let j = -gridCount; j <= gridCount; j++) {
      for (let i = -gridCount; i <= gridCount; i++) {
        const px = x + i * PEAK_GRID_STEP;
        const pz = z + j * PEAK_GRID_STEP;
        const ox = px - x;
        const oz = pz - z;
        if (ox * ox + oz * oz > radiusSq) continue;
        const h = rawHeight(px, pz);
        if (h > bestH) {
          bestH = h;
          bestX = px;
          bestZ = pz;
        }
      }
    }
    for (const step of PEAK_REFINE_STEPS) {
      for (;;) {
        let nextX = bestX;
        let nextZ = bestZ;
        let nextH = bestH;
        for (const [ox, oz] of NEIGHBOR_OFFSETS) {
          const px = bestX + ox * step;
          const pz = bestZ + oz * step;
          const h = rawHeight(px, pz);
          if (h > nextH) {
            nextH = h;
            nextX = px;
            nextZ = pz;
          }
        }
        if (nextH <= bestH) break;
        bestX = nextX;
        bestZ = nextZ;
        bestH = nextH;
      }
    }
    return { x: bestX, y: groundHeight(bestX, bestZ), z: bestZ };
  }

  function spawnPoint(): Vec3 {
    return nearestPeak(0, 0);
  }

  return {
    rawHeight,
    cornerHeight,
    groundHeight,
    groundNormal,
    slope,
    isCliff,
    objectsNear,
    nearestPeak,
    spawnPoint,
  };
}

export function downhillYaw(t: Terrain, x: number, z: number): number {
  const dx = t.rawHeight(x + 0.5, z) - t.rawHeight(x - 0.5, z);
  const dz = t.rawHeight(x, z + 0.5) - t.rawHeight(x, z - 0.5);
  return Math.atan2(-dx, -dz);
}
