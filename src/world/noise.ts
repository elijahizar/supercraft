export type Noise2D = (x: number, z: number) => number;

function mix32(h: number, v: number): number {
  h = Math.imul(h ^ (v | 0), 0x27d4eb2d);
  h ^= h >>> 15;
  return h;
}

export function hash2(seed: number, x: number, z: number): number {
  let h = seed | 0;
  h = mix32(h, x | 0);
  h = mix32(h, z | 0);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function quintic(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function createNoise2D(seed: number, salt: number): Noise2D {
  const mixedSeed = (seed ^ Math.imul(salt | 0, 0x9e3779b1)) | 0;
  const lattice = (ix: number, iz: number): number =>
    hash2(mixedSeed, ix, iz) * 2 - 1;

  return (x: number, z: number): number => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const u = quintic(x - ix);
    const v = quintic(z - iz);
    const n00 = lattice(ix, iz);
    const n10 = lattice(ix + 1, iz);
    const n01 = lattice(ix, iz + 1);
    const n11 = lattice(ix + 1, iz + 1);
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
  };
}

function octaveCount(octaves: number): number {
  return Math.max(1, Math.floor(octaves));
}

export function fbm(n: Noise2D, x: number, z: number, octaves: number): number {
  let total = 0;
  let norm = 0;
  let amplitude = 1;
  let frequency = 1;
  for (let i = 0; i < octaveCount(octaves); i++) {
    total += amplitude * n(x * frequency, z * frequency);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / norm;
}

export function ridged(
  n: Noise2D,
  x: number,
  z: number,
  octaves: number,
): number {
  let total = 0;
  let norm = 0;
  let amplitude = 1;
  let frequency = 1;
  for (let i = 0; i < octaveCount(octaves); i++) {
    total += amplitude * (1 - Math.abs(n(x * frequency, z * frequency)));
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / norm;
}
