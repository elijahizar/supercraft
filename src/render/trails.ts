import * as THREE from 'three';
import type { Ground, SkiState } from '../player/skiPhysics';
import { RENDER_TUNING } from './tuning';

const TRAIL_COLOR = 0xc9d5e6;
const TRAIL_OPACITY = 0.7;
const TRAIL_WIDTH = 0.1;
const SKI_OFFSET = 0.18;
const GROUND_OFFSET = 0.03;
const TELEPORT_DISTANCE = 8;
const SKI_SIDES = [-1, 1] as const;

interface TrailSample {
  lx: number;
  ly: number;
  lz: number;
  rx: number;
  ry: number;
  rz: number;
  connected: boolean;
}

interface Ribbon {
  samples: TrailSample[];
  head: number;
  count: number;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  indices: Uint16Array;
  positionAttribute: THREE.BufferAttribute;
  indexAttribute: THREE.BufferAttribute;
}

export interface Trails {
  group: THREE.Group;
  update(state: SkiState): void;
  setTerrain(terrain: Pick<Ground, 'groundHeight'>): void;
  clear(): void;
}

function createRibbon(): Ribbon {
  const length = RENDER_TUNING.trailLength;
  const samples: TrailSample[] = Array.from({ length }, () => ({
    lx: 0,
    ly: 0,
    lz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    connected: false,
  }));
  const positions = new Float32Array(length * 2 * 3);
  const indices = new Uint16Array((length - 1) * 6);
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  const indexAttribute = new THREE.BufferAttribute(indices, 1);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  indexAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positionAttribute);
  geometry.setIndex(indexAttribute);
  geometry.setDrawRange(0, 0);
  return {
    samples,
    head: 0,
    count: 0,
    geometry,
    positions,
    indices,
    positionAttribute,
    indexAttribute,
  };
}

function rebuildRibbon(ribbon: Ribbon): void {
  const length = RENDER_TUNING.trailLength;
  const positions = ribbon.positions;
  const indices = ribbon.indices;
  const start = (ribbon.head - ribbon.count + length) % length;
  let indexCount = 0;
  for (let i = 0; i < ribbon.count; i++) {
    const sample = ribbon.samples[(start + i) % length];
    const vertex = i * 6;
    positions[vertex] = sample.lx;
    positions[vertex + 1] = sample.ly;
    positions[vertex + 2] = sample.lz;
    positions[vertex + 3] = sample.rx;
    positions[vertex + 4] = sample.ry;
    positions[vertex + 5] = sample.rz;
    if (i > 0 && sample.connected) {
      const previousLeft = (i - 1) * 2;
      const previousRight = previousLeft + 1;
      const currentLeft = i * 2;
      const currentRight = currentLeft + 1;
      indices[indexCount++] = previousLeft;
      indices[indexCount++] = previousRight;
      indices[indexCount++] = currentLeft;
      indices[indexCount++] = previousRight;
      indices[indexCount++] = currentRight;
      indices[indexCount++] = currentLeft;
    }
  }
  ribbon.positionAttribute.needsUpdate = true;
  ribbon.indexAttribute.needsUpdate = true;
  ribbon.geometry.setDrawRange(0, indexCount);
}

function pushSample(ribbon: Ribbon, sample: TrailSample, connected: boolean): void {
  const length = RENDER_TUNING.trailLength;
  const target = ribbon.samples[ribbon.head];
  target.lx = sample.lx;
  target.ly = sample.ly;
  target.lz = sample.lz;
  target.rx = sample.rx;
  target.ry = sample.ry;
  target.rz = sample.rz;
  target.connected = connected;
  ribbon.head = (ribbon.head + 1) % length;
  if (ribbon.count < length) ribbon.count += 1;
  rebuildRibbon(ribbon);
}

export function createTrails(terrain: Pick<Ground, 'groundHeight'>): Trails {
  let currentTerrain = terrain;
  const material = new THREE.MeshBasicMaterial({
    color: TRAIL_COLOR,
    transparent: true,
    opacity: TRAIL_OPACITY,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
  });
  const group = new THREE.Group();
  const ribbons = SKI_SIDES.map(() => {
    const ribbon = createRibbon();
    const mesh = new THREE.Mesh(ribbon.geometry, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return ribbon;
  });

  const spacing = RENDER_TUNING.trailSpacing;
  let hasPrevious = false;
  let strokeActive = false;
  let distanceSinceSample = 0;
  const previous = { x: 0, z: 0 };

  const emit = (x: number, z: number, yaw: number, connected: boolean): void => {
    const rightX = -Math.cos(yaw);
    const rightZ = Math.sin(yaw);
    const halfWidth = TRAIL_WIDTH / 2;
    for (let i = 0; i < ribbons.length; i++) {
      const side = SKI_SIDES[i] * SKI_OFFSET;
      const centerX = x + rightX * side;
      const centerZ = z + rightZ * side;
      const groundY = currentTerrain.groundHeight(centerX, centerZ) + GROUND_OFFSET;
      pushSample(
        ribbons[i],
        {
          lx: centerX - rightX * halfWidth,
          ly: groundY,
          lz: centerZ - rightZ * halfWidth,
          rx: centerX + rightX * halfWidth,
          ry: groundY,
          rz: centerZ + rightZ * halfWidth,
          connected: false,
        },
        connected,
      );
    }
  };

  const update = (state: SkiState): void => {
    const grounded = state.grounded && state.crashTimer <= 0;
    if (grounded) {
      if (!strokeActive || !hasPrevious) {
        strokeActive = true;
        distanceSinceSample = 0;
        emit(state.pos.x, state.pos.z, state.yaw, false);
      } else {
        const dx = state.pos.x - previous.x;
        const dz = state.pos.z - previous.z;
        const segment = Math.hypot(dx, dz);
        if (segment > TELEPORT_DISTANCE) {
          strokeActive = true;
          distanceSinceSample = 0;
          emit(state.pos.x, state.pos.z, state.yaw, false);
        } else if (segment > 0) {
          let remaining = segment;
          let offset = spacing - distanceSinceSample;
          while (offset <= remaining) {
            const t = (segment - remaining + offset) / segment;
            emit(
              previous.x + dx * t,
              previous.z + dz * t,
              state.yaw,
              true,
            );
            remaining -= offset;
            offset = spacing;
          }
          distanceSinceSample = (distanceSinceSample + segment) % spacing;
        }
      }
    } else {
      strokeActive = false;
      distanceSinceSample = 0;
    }
    previous.x = state.pos.x;
    previous.z = state.pos.z;
    hasPrevious = true;
  };

  return {
    group,
    update,
    setTerrain(next) {
      currentTerrain = next;
    },
    clear() {
      for (const ribbon of ribbons) {
        ribbon.head = 0;
        ribbon.count = 0;
        rebuildRibbon(ribbon);
      }
      strokeActive = false;
      distanceSinceSample = 0;
      hasPrevious = false;
    },
  };
}
