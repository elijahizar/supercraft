import { createNoise2D, fbm, ridged } from './noise';
import { createSurfaceTerrain } from './surface';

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
  resortSeed: 2025,
  resortSummitHeight: 150,
  resortBaseHeight: 14,
  resortDetailAmplitude: 2.4,
  resortDetailScale: 26,
  resortDetailPisteFactor: 0.2,
  resortPisteBlend: 5,
  resortPisteClearance: 1.5,
  resortShoulder: 6,
  resortBlackRockDensity: 0.008,
  resortBlackRockStart: 24,
} as const;

const PEAK_GRID_STEP = 16;
const PEAK_GRID_RADIUS = 256;
const PEAK_REFINE_STEPS = [16, 8, 4, 2, 1, 0.5] as const;
const NEIGHBOR_OFFSETS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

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

  function nearestPeak(
    x: number,
    z: number,
    groundHeight: (x: number, z: number) => number,
  ): Vec3 {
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

  return createSurfaceTerrain({
    seed,
    tuning: t,
    rawHeight,
    nearestPeak,
    spawnPoint: (_groundHeight, peak) => peak(0, 0),
  });
}

export function downhillYaw(t: Terrain, x: number, z: number): number {
  const dx = t.rawHeight(x + 0.5, z) - t.rawHeight(x - 0.5, z);
  const dz = t.rawHeight(x, z + 0.5) - t.rawHeight(x, z - 0.5);
  return Math.atan2(-dx, -dz);
}
