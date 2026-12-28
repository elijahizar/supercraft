import * as THREE from 'three';
import { RENDER_TUNING } from '../render/tuning';
import type { TileName, TileUV } from '../render/textures';
import type { Collider, Terrain, Vec3 } from './terrain';

export type TileUVLookup = (name: TileName) => TileUV;

interface MeshData {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

const ROCK_NORMAL_Y = 0.55;
const SHADE_TOP = 1;
const SHADE_SIDE = 0.78;
const SHADE_BOTTOM = 0.55;
const TOP_MIN_NORMAL_Y = 0.7;
const BOTTOM_MAX_NORMAL_Y = -0.5;
const TRUNK_WIDTH = 0.5;
const TRUNK_HEIGHT = 3;
const FOLIAGE_BOTTOM = 1;
const FOLIAGE_WIDTHS = [2.4, 1.8, 1.2] as const;
const FOLIAGE_TOPS = [2.6, 3.8, 5] as const;
const ROCK_SINK = 0.4;
const OBJECTS_RADIUS_RATIO = 0.75;

function normalize(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z);
  return { x: x / len, y: y / len, z: z / len };
}

function faceShade(n: Vec3): number {
  if (n.y >= TOP_MIN_NORMAL_Y) return SHADE_TOP;
  if (n.y <= BOTTOM_MAX_NORMAL_Y) return SHADE_BOTTOM;
  return SHADE_SIDE;
}

function pushVertex(
  data: MeshData,
  x: number,
  y: number,
  z: number,
  n: Vec3,
  u: number,
  v: number,
): number {
  const index = data.positions.length / 3;
  const shade = faceShade(n);
  data.positions.push(x, y, z);
  data.normals.push(n.x, n.y, n.z);
  data.uvs.push(u, v);
  data.colors.push(shade, shade, shade);
  return index;
}

function addTriangle(
  data: MeshData,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  au: readonly [number, number],
  bu: readonly [number, number],
  cu: readonly [number, number],
  uv: TileUVLookup,
): void {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const acx = c.x - a.x;
  const acy = c.y - a.y;
  const acz = c.z - a.z;
  const n = normalize(
    aby * acz - abz * acy,
    abz * acx - abx * acz,
    abx * acy - aby * acx,
  );
  const rect = uv(n.y < ROCK_NORMAL_Y ? 'rock' : 'snow');
  const map = (t: readonly [number, number]): [number, number] => [
    rect.u0 + t[0] * (rect.u1 - rect.u0),
    rect.v0 + t[1] * (rect.v1 - rect.v0),
  ];
  const [u0, v0] = map(au);
  const [u1, v1] = map(bu);
  const [u2, v2] = map(cu);
  const base = pushVertex(data, a.x, a.y, a.z, n, u0, v0);
  pushVertex(data, b.x, b.y, b.z, n, u1, v1);
  pushVertex(data, c.x, c.y, c.z, n, u2, v2);
  data.indices.push(base, base + 1, base + 2);
}

function addQuad(
  data: MeshData,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  tile: TileName,
  uv: TileUVLookup,
): void {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const acx = c.x - a.x;
  const acy = c.y - a.y;
  const acz = c.z - a.z;
  const n = normalize(
    aby * acz - abz * acy,
    abz * acx - abx * acz,
    abx * acy - aby * acx,
  );
  const rect = uv(tile);
  const base = pushVertex(data, a.x, a.y, a.z, n, rect.u0, rect.v0);
  pushVertex(data, b.x, b.y, b.z, n, rect.u1, rect.v0);
  pushVertex(data, c.x, c.y, c.z, n, rect.u1, rect.v1);
  pushVertex(data, d.x, d.y, d.z, n, rect.u0, rect.v1);
  data.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function addBox(
  data: MeshData,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  side: TileName,
  top: TileName,
  uv: TileUVLookup,
): void {
  addQuad(data, { x: x0, y: y1, z: z0 }, { x: x0, y: y1, z: z1 }, { x: x1, y: y1, z: z1 }, { x: x1, y: y1, z: z0 }, top, uv);
  addQuad(data, { x: x0, y: y0, z: z1 }, { x: x1, y: y0, z: z1 }, { x: x1, y: y1, z: z1 }, { x: x0, y: y1, z: z1 }, side, uv);
  addQuad(data, { x: x1, y: y0, z: z0 }, { x: x0, y: y0, z: z0 }, { x: x0, y: y1, z: z0 }, { x: x1, y: y1, z: z0 }, side, uv);
  addQuad(data, { x: x1, y: y0, z: z1 }, { x: x1, y: y0, z: z0 }, { x: x1, y: y1, z: z0 }, { x: x1, y: y1, z: z1 }, side, uv);
  addQuad(data, { x: x0, y: y0, z: z0 }, { x: x0, y: y0, z: z1 }, { x: x0, y: y1, z: z1 }, { x: x0, y: y1, z: z0 }, side, uv);
}

function addTree(data: MeshData, c: Collider, uv: TileUVLookup): void {
  const half = TRUNK_WIDTH / 2;
  addBox(data, c.x - half, c.y, c.z - half, c.x + half, c.y + TRUNK_HEIGHT, c.z + half, 'bark', 'bark', uv);
  let bottom = c.y + FOLIAGE_BOTTOM;
  for (let i = 0; i < FOLIAGE_WIDTHS.length; i++) {
    const top = c.y + FOLIAGE_TOPS[i];
    const w = FOLIAGE_WIDTHS[i] / 2;
    addBox(data, c.x - w, bottom, c.z - w, c.x + w, top, c.z + w, 'pine', 'pineSnow', uv);
    bottom = top;
  }
}

function addRock(data: MeshData, c: Collider, uv: TileUVLookup): void {
  const r = c.radius;
  addBox(
    data,
    c.x - r,
    c.y - ROCK_SINK * r,
    c.z - r,
    c.x + r,
    c.y + (2 - ROCK_SINK) * r,
    c.z + r,
    'rock',
    'rock',
    uv,
  );
}

export function buildChunkGeometry(
  terrain: Terrain,
  cx: number,
  cz: number,
  uv: TileUVLookup,
): THREE.BufferGeometry {
  const size = RENDER_TUNING.chunkSize;
  const x0 = cx * size;
  const z0 = cz * size;
  const data: MeshData = { positions: [], normals: [], uvs: [], colors: [], indices: [] };

  for (let iz = z0; iz < z0 + size; iz++) {
    for (let ix = x0; ix < x0 + size; ix++) {
      const h00 = terrain.cornerHeight(ix, iz);
      const h10 = terrain.cornerHeight(ix + 1, iz);
      const h01 = terrain.cornerHeight(ix, iz + 1);
      const h11 = terrain.cornerHeight(ix + 1, iz + 1);
      const p00 = { x: ix, y: h00, z: iz };
      const p10 = { x: ix + 1, y: h10, z: iz };
      const p01 = { x: ix, y: h01, z: iz + 1 };
      const p11 = { x: ix + 1, y: h11, z: iz + 1 };
      addTriangle(data, p00, p01, p10, [0, 0], [0, 1], [1, 0], uv);
      addTriangle(data, p10, p01, p11, [1, 0], [0, 1], [1, 1], uv);
    }
  }

  const objects = terrain.objectsNear(x0 + size / 2, z0 + size / 2, size * OBJECTS_RADIUS_RATIO);
  for (const c of objects) {
    const ix = Math.floor(c.x);
    const iz = Math.floor(c.z);
    if (ix < x0 || ix >= x0 + size || iz < z0 || iz >= z0 + size) continue;
    if (c.kind === 'tree') addTree(data, c, uv);
    else addRock(data, c, uv);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  geometry.setIndex(data.indices);
  geometry.computeBoundingSphere();
  return geometry;
}
