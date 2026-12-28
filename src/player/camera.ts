import type * as THREE from 'three';
import type { Ground, SkiState } from './skiPhysics';

const FOLLOW_DISTANCE = 6;
const FOLLOW_HEIGHT = 2.2;
const LOOK_HEIGHT = 1.2;
const LOOK_AHEAD_SECONDS = 0.1;
const YAW_TAU = 0.18;
const POSITION_TAU = 0.08;
const GROUND_CLEARANCE = 0.6;

export interface FollowCamera {
  update(state: SkiState, dt: number): void;
  setGround(ground?: Pick<Ground, 'groundHeight'>): void;
  reset(): void;
}

function wrapAngle(angle: number): number {
  let a = (angle + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

export function createFollowCamera(
  camera: THREE.PerspectiveCamera,
  ground?: Pick<Ground, 'groundHeight'>,
): FollowCamera {
  let currentGround = ground;
  let yaw = 0;
  let initialized = false;

  camera.up.set(0, 1, 0);

  const update = (state: SkiState, dt: number): void => {
    if (!initialized) {
      yaw = state.yaw;
    }
    const yawFactor = initialized ? 1 - Math.exp(-dt / YAW_TAU) : 1;
    yaw += wrapAngle(state.yaw - yaw) * yawFactor;

    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const targetX = state.pos.x - sin * FOLLOW_DISTANCE;
    const targetY = state.pos.y + FOLLOW_HEIGHT;
    const targetZ = state.pos.z - cos * FOLLOW_DISTANCE;
    if (!initialized) {
      camera.position.set(targetX, targetY, targetZ);
    } else {
      const factor = 1 - Math.exp(-dt / POSITION_TAU);
      camera.position.x += (targetX - camera.position.x) * factor;
      camera.position.y += (targetY - camera.position.y) * factor;
      camera.position.z += (targetZ - camera.position.z) * factor;
    }
    if (currentGround) {
      const minY =
        currentGround.groundHeight(camera.position.x, camera.position.z) +
        GROUND_CLEARANCE;
      if (camera.position.y < minY) camera.position.y = minY;
    }
    const lookX = state.pos.x + state.vel.x * LOOK_AHEAD_SECONDS;
    const lookY = state.pos.y + LOOK_HEIGHT;
    const lookZ = state.pos.z + state.vel.z * LOOK_AHEAD_SECONDS;
    camera.lookAt(lookX, lookY, lookZ);
    initialized = true;
  };

  return {
    update,
    setGround(next) {
      currentGround = next;
    },
    reset() {
      yaw = 0;
      initialized = false;
    },
  };
}
