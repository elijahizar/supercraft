import { createNoise2D, fbm, hash2 } from './noise';
import { PISTES, pisteAt, pisteCoords, pisteLength, pisteRoller } from './pistes';
import {
  createSurfaceTerrain,
  defaultCellObstacles,
  makeRock,
  type SurfaceTuning,
} from './surface';
import { TERRAIN_TUNING, type Collider, type Terrain, type Vec3 } from './terrain';

const QUADRANT = Math.PI / 2;
const TAU = Math.PI * 2;
const SUMMIT_FADE_DISTANCE = 8;
const BLACK_ROCK_SALT = 3;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function slopeAt(theta: number): number {
  let angle = theta % TAU;
  if (angle < 0) angle += TAU;
  const sector = Math.min(3, Math.floor(angle / QUADRANT));
  const t = angle / QUADRANT - sector;
  const from = PISTES[sector];
  const to = PISTES[(sector + 1) % PISTES.length];
  return from.slope + (to.slope - from.slope) * smoothstep(t);
}

function corridorSample(x: number, z: number): { influence: number; roller: number } {
  const blend = TERRAIN_TUNING.resortPisteBlend;
  let best = 0;
  let rollerSum = 0;
  let rollerWeight = 0;
  for (const piste of PISTES) {
    const { along, side } = pisteCoords(piste, x, z);
    const length = pisteLength(piste);
    if (along < -blend || along > length + blend) continue;
    const sideEdge = Math.abs(side) - piste.halfWidth;
    const alongEdge = Math.min(along, length - along);
    const sideFactor = sideEdge <= 0 ? 1 : 1 - sideEdge / blend;
    const alongFactor = alongEdge >= 0 ? 1 : 1 + alongEdge / blend;
    const weight = smoothstep(sideFactor) * smoothstep(alongFactor);
    if (weight > best) best = weight;
    if (weight > 0) {
      rollerSum += weight * pisteRoller(piste, along);
      rollerWeight += weight;
    }
  }
  return {
    influence: best,
    roller: rollerWeight > 0 ? (rollerSum / rollerWeight) * best : 0,
  };
}

function createObstacles(seed: number): (ix: number, iz: number, cx: number, cz: number, y: number, slope: number) => Collider[] {
  const t = TERRAIN_TUNING;
  return (ix, iz, cx, cz, y, slope) => {
    const hit = pisteAt(cx, cz, 0);
    if (hit) {
      if (
        hit.piste.id === 'black' &&
        hit.along > t.resortBlackRockStart &&
        hash2(seed + BLACK_ROCK_SALT, ix, iz) < t.resortBlackRockDensity
      ) {
        return [makeRock(seed, ix, iz, cx, y, cz)];
      }
      return [];
    }
    if (pisteAt(cx, cz, t.resortPisteClearance)) return [];
    return defaultCellObstacles(seed, t, ix, iz, cx, cz, y, slope);
  };
}

export function createResortTerrain(): Terrain {
  const t = TERRAIN_TUNING;
  const seed = t.resortSeed;
  const nDetail = createNoise2D(seed, 3);
  const drop = t.resortSummitHeight - t.resortBaseHeight;

  function rawHeight(x: number, z: number): number {
    const r = Math.hypot(x, z);
    if (r < 1e-6) return t.resortSummitHeight;
    const theta = Math.atan2(x, z);
    const cone = t.resortSummitHeight - slopeAt(theta) * r;
    const mountain = Math.max(0, Math.min(1, (cone - t.resortBaseHeight) / drop));
    const shoulderWave = Math.sin(2 * theta);
    const shoulder =
      t.resortShoulder * shoulderWave * shoulderWave * 4 * mountain * (1 - mountain);
    const corridor = corridorSample(x, z);
    const detailFactor =
      1 - corridor.influence * (1 - t.resortDetailPisteFactor);
    const detailFade = Math.min(1, r / SUMMIT_FADE_DISTANCE);
    const detail =
      t.resortDetailAmplitude *
      fbm(nDetail, x / t.resortDetailScale, z / t.resortDetailScale, 3) *
      detailFactor *
      detailFade;
    return (
      Math.max(t.resortBaseHeight - t.resortDetailAmplitude, cone) +
      shoulder +
      detail +
      corridor.roller
    );
  }

  const tuning: SurfaceTuning = {
    ...t,
    cliffGradient: Number.POSITIVE_INFINITY,
  };
  const summit = (groundHeight: (x: number, z: number) => number): Vec3 => ({
    x: 0,
    y: groundHeight(0, 0),
    z: 0,
  });
  const mountainPeak = (
    _x: number,
    _z: number,
    groundHeight: (x: number, z: number) => number,
  ): Vec3 => summit(groundHeight);

  return createSurfaceTerrain({
    seed,
    tuning,
    rawHeight,
    obstacles: createObstacles(seed),
    nearestPeak: mountainPeak,
    spawnPoint: (groundHeight) => summit(groundHeight),
  });
}
