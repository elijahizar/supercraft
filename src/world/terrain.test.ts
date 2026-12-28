import { describe, expect, it } from 'vitest';
import {
  TERRAIN_TUNING,
  createTerrain,
  downhillYaw,
  type Terrain,
} from './terrain';

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('sol', () => {
  it('groundHeight equals cornerHeight on integer coordinates', () => {
    const terrain = createTerrain(1337);
    const r = rng(101);
    for (let i = 0; i < 200; i++) {
      const ix = Math.floor((r() - 0.5) * 4000);
      const iz = Math.floor((r() - 0.5) * 4000);
      expect(terrain.groundHeight(ix, iz)).toBe(terrain.cornerHeight(ix, iz));
    }
  });

  it('is continuous away from cliffs', () => {
    const terrain = createTerrain(1337);
    const r = rng(202);
    let tested = 0;
    for (let i = 0; i < 20000 && tested < 500; i++) {
      const x = (r() - 0.5) * 4000;
      const z = (r() - 0.5) * 4000;
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      const cliffCorner =
        terrain.isCliff(ix, iz) ||
        terrain.isCliff(ix + 1, iz) ||
        terrain.isCliff(ix, iz + 1) ||
        terrain.isCliff(ix + 1, iz + 1);
      if (cliffCorner) continue;
      tested++;
      const a = terrain.groundHeight(x, z);
      const b = terrain.groundHeight(x + 0.1, z);
      expect(Math.abs(a - b)).toBeLessThan(0.5);
    }
    expect(tested).toBeGreaterThan(100);
  });

  it('groundNormal is a unit vector pointing up', () => {
    const terrain = createTerrain(42);
    const r = rng(303);
    for (let i = 0; i < 100; i++) {
      const x = (r() - 0.5) * 2000;
      const z = (r() - 0.5) * 2000;
      const n = terrain.groundNormal(x, z);
      expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 6);
      expect(n.y).toBeGreaterThan(0);
    }
  });
});

describe('obstacles', () => {
  it('objectsNear is deterministic and has no duplicates', () => {
    const terrain = createTerrain(1337);
    const r = rng(404);
    let found = 0;
    for (let i = 0; i < 80; i++) {
      const x = (r() - 0.5) * 4000;
      const z = (r() - 0.5) * 4000;
      const a = terrain.objectsNear(x, z, 3);
      const b = terrain.objectsNear(x, z, 3);
      expect(b).toEqual(a);
      const keys = a.map((c) => `${c.kind}:${c.x}:${c.z}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const c of a) {
        if (c.kind === 'tree') {
          expect(c.y).toBeLessThan(TERRAIN_TUNING.treeLine);
          expect(c.radius).toBe(0.6);
          expect(c.height).toBe(5);
        } else {
          expect(c.radius).toBeGreaterThanOrEqual(0.5);
          expect(c.radius).toBeLessThanOrEqual(1);
        }
      }
      found += a.length;
    }
    expect(found).toBeGreaterThan(0);
  });

  it('no tree stands above the tree line', () => {
    const terrain = createTerrain(42);
    const r = rng(505);
    let trees = 0;
    for (let i = 0; i < 100; i++) {
      const x = (r() - 0.5) * 4000;
      const z = (r() - 0.5) * 4000;
      for (const c of terrain.objectsNear(x, z, 3)) {
        if (c.kind !== 'tree') continue;
        trees++;
        expect(c.y).toBeLessThan(TERRAIN_TUNING.treeLine);
      }
    }
    expect(trees).toBeGreaterThan(0);
  });
});

describe('pics', () => {
  it('nearestPeak returns a local maximum of the raw field', () => {
    const terrain = createTerrain(1337);
    const queries = [[0, 0], [123.4, -567.8], [-800.2, 301.7]];
    for (const [x, z] of queries) {
      const p = terrain.nearestPeak(x, z);
      const h = terrain.rawHeight(p.x, p.z);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0) continue;
          expect(terrain.rawHeight(p.x + dx * 0.5, p.z + dz * 0.5)).toBeLessThanOrEqual(h);
        }
      }
      expect(p.y).toBe(terrain.groundHeight(p.x, p.z));
    }
  });

  it('spawnPoint is above the tree line and deterministic', () => {
    const terrain = createTerrain(1337);
    const spawn = terrain.spawnPoint();
    expect(spawn.y).toBeGreaterThan(TERRAIN_TUNING.treeLine);
    expect(terrain.spawnPoint()).toEqual(spawn);
  });

  it('downhillYaw follows the steepest descent', () => {
    const terrain = createTerrain(42);
    const x = 17.3;
    const z = -24.6;
    const yaw = downhillYaw(terrain, x, z);
    const gradientX = terrain.rawHeight(x + 0.5, z) - terrain.rawHeight(x - 0.5, z);
    const gradientZ = terrain.rawHeight(x, z + 0.5) - terrain.rawHeight(x, z - 0.5);
    const forwardDotGradient = Math.sin(yaw) * gradientX + Math.cos(yaw) * gradientZ;
    expect(forwardDotGradient).toBeLessThanOrEqual(0);
    expect(forwardDotGradient).toBeCloseTo(-Math.hypot(gradientX, gradientZ), 6);
  });
});

function sampleDistribution(terrain: Terrain, count: number) {
  const r = rng(12345);
  const span = 10000;
  const slopes: number[] = [];
  let minHeight = Infinity;
  let maxHeight = -Infinity;
  let cliffs = 0;
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * span;
    const z = (r() - 0.5) * span;
    const h = terrain.rawHeight(x, z);
    minHeight = Math.min(minHeight, h);
    maxHeight = Math.max(maxHeight, h);
    const s = terrain.slope(x, z);
    slopes.push(s);
    if (s > TERRAIN_TUNING.cliffGradient) cliffs++;
  }
  slopes.sort((a, b) => a - b);
  const medianSlope = slopes[Math.floor(count / 2)];
  return {
    minHeight,
    maxHeight,
    medianSlopeDeg: (Math.atan(medianSlope) * 180) / Math.PI,
    cliffRatio: cliffs / count,
  };
}

describe('distribution', () => {
  it('10 000 points match the target table', () => {
    const terrain = createTerrain(1);
    const d = sampleDistribution(terrain, 10000);
    expect(d.minHeight).toBeGreaterThan(7);
    expect(d.minHeight).toBeLessThan(15);
    expect(d.maxHeight).toBeGreaterThan(120);
    expect(d.maxHeight).toBeLessThan(170);
    expect(d.medianSlopeDeg).toBeGreaterThanOrEqual(12);
    expect(d.medianSlopeDeg).toBeLessThanOrEqual(30);
    expect(d.cliffRatio).toBeLessThan(0.06);
  });

  it('tree density below 20 m is within 3 % to 12 % of cells', () => {
    const terrain = createTerrain(1);
    const r = rng(6789);
    let below20 = 0;
    let trees = 0;
    for (let i = 0; i < 400000 && below20 < 400; i++) {
      const x = (r() - 0.5) * 20000;
      const z = (r() - 0.5) * 20000;
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      const cx = ix + 0.5;
      const cz = iz + 0.5;
      if (terrain.rawHeight(cx, cz) > 23) continue;
      if (terrain.groundHeight(cx, cz) >= 20) continue;
      below20++;
      if (terrain.objectsNear(cx, cz, 0.01).some((c) => c.kind === 'tree')) {
        trees++;
      }
    }
    expect(below20).toBeGreaterThan(300);
    const density = trees / below20;
    expect(density).toBeGreaterThanOrEqual(0.03);
    expect(density).toBeLessThanOrEqual(0.12);
  });
});
