import { describe, expect, it } from 'vitest';
import { createNoise2D, fbm, hash2, ridged } from './noise';

describe('noise', () => {
  it('hash2 is deterministic and stays in [0, 1[', () => {
    for (let i = 0; i < 1000; i++) {
      const x = i * 37 - 500;
      const z = i * -91 + 200;
      const a = hash2(1337, x, z);
      const b = hash2(1337, x, z);
      expect(a).toBe(b);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
    }
    expect(hash2(1, 0, 0)).not.toBe(hash2(2, 0, 0));
  });

  it('same seed gives same values', () => {
    const a = createNoise2D(42, 1);
    const b = createNoise2D(42, 1);
    for (const [x, z] of [[0, 0], [1.5, -2.25], [123.4, 567.8], [-10.3, 4.7]]) {
      expect(a(x, z)).toBe(b(x, z));
    }
  });

  it('different seeds and salts give different values', () => {
    const a = createNoise2D(42, 1);
    const b = createNoise2D(43, 1);
    const c = createNoise2D(42, 2);
    const samples = [[0.3, 0.7], [12.5, -4.25], [-33.1, 81.9]] as const;
    let seedDiff = 0;
    let saltDiff = 0;
    for (const [x, z] of samples) {
      seedDiff += Math.abs(a(x, z) - b(x, z));
      saltDiff += Math.abs(a(x, z) - c(x, z));
    }
    expect(seedDiff).toBeGreaterThan(1e-6);
    expect(saltDiff).toBeGreaterThan(1e-6);
  });

  it('outputs stay within their announced bounds', () => {
    const n = createNoise2D(7, 3);
    for (let i = 0; i < 1000; i++) {
      const x = (i * 17.31) % 100 - 50;
      const z = (i * -23.17) % 100 + 50;
      const value = n(x, z);
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(1);
      const f = fbm(n, x, z, 4);
      expect(f).toBeGreaterThanOrEqual(-1);
      expect(f).toBeLessThanOrEqual(1);
      const r = ridged(n, x, z, 4);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
    }
  });
});
