import * as THREE from 'three';
import {
  PISTE_START_OFFSET,
  PISTES,
  pisteFinishAlong,
  pistePoint,
} from '../world/pistes';
import type { Terrain } from '../world/terrain';
import { RENDER_TUNING } from './tuning';

const MARKER_SIDE_OFFSET = 0.8;
const MARKER_SINK = 0.25;
const FLAG_Y_RATIO = 0.78;
const POST_DEPTH_RATIO = 1;

const BOX_FACES: readonly (readonly [number, number, number])[][] = [
  [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
  [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]],
  [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]],
  [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]],
  [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
];
const TRIANGLE_ORDER = [0, 1, 2, 0, 2, 3] as const;

function pushBox(
  positions: number[],
  colors: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  color: THREE.Color,
): void {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  for (const face of BOX_FACES) {
    for (const index of TRIANGLE_ORDER) {
      const corner = face[index];
      positions.push(cx + corner[0] * hx, cy + corner[1] * hy, cz + corner[2] * hz);
      colors.push(color.r, color.g, color.b);
    }
  }
}

export function createPisteMarkers(terrain: Terrain): THREE.Group {
  const positions: number[] = [];
  const colors: number[] = [];
  const r = RENDER_TUNING;
  const white = new THREE.Color(0xf4f6fa);
  for (const piste of PISTES) {
    const color = new THREE.Color(piste.color);
    const finish = pisteFinishAlong(piste);
    for (
      let along = PISTE_START_OFFSET;
      along < finish;
      along += r.pisteMarkerSpacing
    ) {
      for (const sign of [-1, 1]) {
        const point = pistePoint(
          piste,
          along,
          sign * (piste.halfWidth + MARKER_SIDE_OFFSET),
        );
        const y = terrain.groundHeight(point.x, point.z);
        const postHeight = r.pisteMarkerHeight + MARKER_SINK;
        pushBox(
          positions,
          colors,
          point.x,
          y - MARKER_SINK + postHeight / 2,
          point.z,
          r.pisteMarkerWidth,
          postHeight,
          r.pisteMarkerWidth * POST_DEPTH_RATIO,
          color,
        );
        pushBox(
          positions,
          colors,
          point.x,
          y + r.pisteMarkerHeight * FLAG_Y_RATIO,
          point.z,
          r.pisteFlagWidth,
          r.pisteFlagHeight,
          r.pisteMarkerWidth * POST_DEPTH_RATIO,
          color,
        );
      }
    }
    // Arche d'arrivée : deux montants et un bandeau à damier en travers.
    const edge = piste.halfWidth + MARKER_SIDE_OFFSET;
    const left = pistePoint(piste, finish, -edge);
    const right = pistePoint(piste, finish, edge);
    const groundL = terrain.groundHeight(left.x, left.z);
    const groundR = terrain.groundHeight(right.x, right.z);
    const top = Math.max(groundL, groundR) + r.pisteArchHeight;
    const alongX = Math.abs(right.x - left.x) >= Math.abs(right.z - left.z);
    for (const [point, ground] of [
      [left, groundL],
      [right, groundR],
    ] as const) {
      const height = top - ground + r.pisteArchThickness;
      pushBox(
        positions,
        colors,
        point.x,
        ground + height / 2 - r.pisteArchThickness / 2,
        point.z,
        r.pisteArchThickness,
        height,
        r.pisteArchThickness,
        color,
      );
    }
    const span = alongX ? Math.abs(right.x - left.x) : Math.abs(right.z - left.z);
    const midX = (left.x + right.x) / 2;
    const midZ = (left.z + right.z) / 2;
    const segment = span / r.pisteArchSegments;
    const start = alongX ? Math.min(left.x, right.x) : Math.min(left.z, right.z);
    for (let i = 0; i < r.pisteArchSegments; i++) {
      const offset = start + segment * (i + 0.5);
      pushBox(
        positions,
        colors,
        alongX ? offset : midX,
        top,
        alongX ? midZ : offset,
        alongX ? segment : r.pisteArchThickness,
        r.pisteFlagHeight,
        alongX ? r.pisteArchThickness : segment,
        i % 2 === 0 ? white : color,
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material));
  return group;
}
