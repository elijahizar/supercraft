import * as THREE from 'three';

export type TileName = 'snow' | 'rock' | 'bark' | 'pine' | 'pineSnow';

export interface TileUV {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

const ATLAS_SIZE = 128;
const TILE_SIZE = 16;
const TILE_ORDER: readonly TileName[] = ['snow', 'rock', 'bark', 'pine', 'pineSnow'];

const BASE_COLORS: Record<TileName, readonly [number, number, number]> = {
  snow: [230, 239, 250],
  rock: [84, 92, 105],
  bark: [84, 56, 37],
  pine: [26, 73, 43],
  pineSnow: [174, 198, 218],
};

function pixelHash(seed: number, x: number, y: number): number {
  let h = (seed * 374761393 + x * 668265263 + y * 1440662683) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function channel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function fillPixel(
  ctx: CanvasRenderingContext2D,
  col: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  alpha = 1,
): void {
  ctx.fillStyle = `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${alpha})`;
  ctx.fillRect(col * TILE_SIZE + x, y, 1, 1);
}

function drawBase(ctx: CanvasRenderingContext2D, name: TileName, col: number, seed: number): void {
  const [r, g, b] = BASE_COLORS[name];
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const shade = 0.94 + 0.12 * pixelHash(seed, x, y);
      fillPixel(ctx, col, x, y, r * shade, g * shade, b * shade);
    }
  }
}

function drawMotif(ctx: CanvasRenderingContext2D, name: TileName, col: number, seed: number): void {
  if (name === 'rock') {
    for (let crack = 0; crack < 2; crack++) {
      let x = Math.floor(pixelHash(seed + 11 + crack, crack, 0) * TILE_SIZE);
      for (let y = 0; y < TILE_SIZE; y++) {
        const step = pixelHash(seed + 23 + crack, y, crack);
        if (step > 0.7) x += 1;
        else if (step < 0.3) x -= 1;
        x = Math.max(0, Math.min(TILE_SIZE - 1, x));
        fillPixel(ctx, col, x, y, 28, 32, 40, 0.38);
        if (step > 0.55) {
          const nx = Math.min(TILE_SIZE - 1, x + 1);
          fillPixel(ctx, col, nx, y, 28, 32, 40, 0.22);
        }
      }
    }
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        if (pixelHash(seed + 41, x, y) > 0.95) fillPixel(ctx, col, x, y, 132, 142, 156, 0.35);
      }
    }
    return;
  }

  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const h = pixelHash(seed + 7, x, y);
      if (name === 'snow') {
        if (h < 0.03) fillPixel(ctx, col, x, y, 255, 255, 255, 0.8);
        else if (h > 0.98) fillPixel(ctx, col, x, y, 174, 198, 226, 0.18);
      } else if (name === 'bark') {
        if (pixelHash(seed + 31, x, 0) < 0.42 && (y + x) % 7 !== 0) {
          fillPixel(ctx, col, x, y, 38, 24, 15, 0.4);
        } else if (h > 0.94) {
          fillPixel(ctx, col, x, y, 132, 94, 60, 0.35);
        }
      } else if (name === 'pine') {
        if ((x + y) % 4 === 0 && h < 0.65) fillPixel(ctx, col, x, y, 12, 40, 24, 0.42);
        else if (h > 0.95) fillPixel(ctx, col, x, y, 52, 102, 64, 0.35);
      } else if (name === 'pineSnow') {
        if (h < 0.12) fillPixel(ctx, col, x, y, 48, 82, 62, 0.42);
        else if (h > 0.88) fillPixel(ctx, col, x, y, 232, 244, 255, 0.65);
        else if (h > 0.74) fillPixel(ctx, col, x, y, 168, 196, 220, 0.25);
      }
    }
  }
}

export function createAtlasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexte 2D indisponible pour l’atlas');

  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  TILE_ORDER.forEach((name, col) => {
    const seed = 1009 * (col + 1);
    drawBase(ctx, name, col, seed);
    drawMotif(ctx, name, col, seed);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function tileUV(name: TileName): TileUV {
  const col = TILE_ORDER.indexOf(name);
  const x0 = col * TILE_SIZE;
  const inset = 0.5 / ATLAS_SIZE;
  const u0 = x0 / ATLAS_SIZE + inset;
  const u1 = (x0 + TILE_SIZE) / ATLAS_SIZE - inset;
  // Le canvas est orienté vers le bas, les UV vers le haut (flipY).
  const v0 = 1 - TILE_SIZE / ATLAS_SIZE + inset;
  const v1 = 1 - inset;
  return { u0, v0, u1, v1 };
}
