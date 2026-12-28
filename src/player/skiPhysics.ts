import type { Collider, Vec3 } from '../world/terrain';
import type { Quat } from './skiMath';
import { quatFromYaw } from './skiMath';
import { collideObstacles, stepCrash } from './skiCrash';
import { stepAir, startJump } from './skiAir';
import { stepGrounded } from './skiGround';

export type { Quat } from './skiMath';
export { SKI_TUNING } from './skiTuning';

export interface SkiState {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  quat: Quat;
  angVel: Vec3;
  grounded: boolean;
  crashTimer: number;
  airTime: number;
  graceTimer: number;
  airSpin: number;
  airFlip: number;
  airFlipArmed: boolean;
}

export interface SkiInput {
  steer: number;
  push: boolean;
  down: boolean;
  tuck: boolean;
  jump: boolean;
}

export interface Ground {
  groundHeight(x: number, z: number): number;
  groundNormal(x: number, z: number): Vec3;
  objectsNear(x: number, z: number, radius: number): Collider[];
}

export type SkiEvent =
  | { type: 'jump' }
  | {
      type: 'land';
      impact: number;
      spin: number;
      flip: number;
      clean: boolean;
    }
  | { type: 'trick'; spin: number; flip: number }
  | { type: 'crash'; cause: 'obstacle' | 'landing' }
  | { type: 'getup' };

export function createSkiState(pos: Vec3, yaw: number): SkiState {
  return {
    pos: { ...pos },
    vel: { x: 0, y: 0, z: 0 },
    yaw,
    quat: quatFromYaw(yaw),
    angVel: { x: 0, y: 0, z: 0 },
    grounded: true,
    crashTimer: 0,
    airTime: 0,
    graceTimer: 0,
    airSpin: 0,
    airFlip: 0,
    airFlipArmed: true,
  };
}

export function stepSki(
  s: SkiState,
  input: SkiInput,
  ground: Ground,
  dt: number,
): SkiEvent[] {
  const events: SkiEvent[] = [];
  if (s.crashTimer > 0) {
    stepCrash(s, ground, dt, events);
    return events;
  }
  s.graceTimer = Math.max(0, s.graceTimer - dt);

  if (s.grounded) {
    if (input.jump) startJump(s, input, ground, events);
    else stepGrounded(s, input, ground, dt);
  } else {
    stepAir(s, input, ground, dt, events);
  }

  if (s.crashTimer <= 0) collideObstacles(s, ground, events);
  return events;
}
