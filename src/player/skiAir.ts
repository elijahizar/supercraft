import {
  dot,
  groundQuat,
  quatIntegrate,
  quatRotate,
} from './skiMath';
import { SKI_TUNING } from './skiTuning';
import { landingCrashDuration, startCrash } from './skiCrash';
import type { Ground, SkiEvent, SkiInput, SkiState } from './skiPhysics';
import type { Quat } from './skiMath';

const EPSILON = 1e-6;
const DEG_TO_RAD = Math.PI / 180;
const FULL_TURN = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function startJump(
  s: SkiState,
  input: SkiInput,
  ground: Ground,
  events: SkiEvent[],
): void {
  const t = SKI_TUNING;
  const n = ground.groundNormal(s.pos.x, s.pos.z);
  s.pos.y = ground.groundHeight(s.pos.x, s.pos.z);
  s.vel.x += n.x * t.jumpSpeed;
  s.vel.y += n.y * t.jumpSpeed;
  s.vel.z += n.z * t.jumpSpeed;
  s.quat = groundQuat(s.yaw, n);
  s.grounded = false;
  s.airTime = 0;
  s.angVel = { x: 0, y: 0, z: 0 };
  s.airSpin = 0;
  s.airFlip = 0;
  // Une touche déjà tenue au sol (W pour pousser) ne doit pas lancer de
  // rotation au décollage : il faut un nouvel appui en l'air.
  s.airFlipArmed = !input.push && !input.down;
  events.push({ type: 'jump' });
}

function land(s: SkiState, ground: Ground, events: SkiEvent[]): void {
  const t = SKI_TUNING;
  const n = ground.groundNormal(s.pos.x, s.pos.z);
  const h = ground.groundHeight(s.pos.x, s.pos.z);
  s.pos.y = h;

  const impact = Math.max(0, -dot(s.vel, n));
  const spin = s.airSpin;
  const flip = s.airFlip;
  const up = quatRotate(s.quat, { x: 0, y: 1, z: 0 });
  const forward = quatRotate(s.quat, { x: 0, y: 0, z: 1 });
  const horizontalSpeed = Math.hypot(s.vel.x, s.vel.z);
  let headingDot = 1;
  if (horizontalSpeed > EPSILON) {
    const forwardLength = Math.hypot(forward.x, forward.z);
    headingDot = forwardLength > EPSILON
      ? (forward.x * s.vel.x + forward.z * s.vel.z) /
        (forwardLength * horizontalSpeed)
      : 0;
  }
  const clean =
    dot(up, n) >= Math.cos(t.landingTilt * DEG_TO_RAD) &&
    headingDot >= Math.cos(t.landingAngle * DEG_TO_RAD) &&
    impact <= t.crashFallSpeed;
  events.push({ type: 'land', impact, spin, flip, clean });

  const vn = dot(s.vel, n);
  s.vel.x -= n.x * vn;
  s.vel.y -= n.y * vn;
  s.vel.z -= n.z * vn;

  if (!clean) {
    startCrash(s, 'landing', landingCrashDuration(impact), ground, events);
    return;
  }

  const spinTurns = Math.max(
    0,
    Math.floor((Math.abs(spin) + t.trickTolerance) / FULL_TURN),
  );
  const flipTurns = Math.max(
    0,
    Math.floor((Math.abs(flip) + t.trickTolerance) / FULL_TURN),
  );
  // Le cap ne dépend que de la vrille accumulée : recalculer le cap depuis
  // l'orientation inclinée ferait dériver la trajectoire à chaque atterrissage.
  s.yaw += spin;
  s.quat = groundQuat(s.yaw, n);
  s.grounded = true;
  s.airTime = 0;
  s.angVel = { x: 0, y: 0, z: 0 };
  s.airSpin = 0;
  s.airFlip = 0;
  if (spinTurns > 0 || flipTurns > 0) {
    events.push({ type: 'trick', spin: spinTurns, flip: flipTurns });
  }
}

function orient(s: SkiState, input: SkiInput, dt: number): void {
  const t = SKI_TUNING;
  const q: Quat = s.quat;
  const up = quatRotate(q, { x: 0, y: 1, z: 0 });
  const left = quatRotate(q, { x: 1, y: 0, z: 0 });
  const forward = quatRotate(q, { x: 0, y: 0, z: 1 });
  let wSpin = dot(s.angVel, up);
  let wFlip = dot(s.angVel, left);
  let wRoll = dot(s.angVel, forward);

  if (!input.push && !input.down) s.airFlipArmed = true;
  const steer = clamp(input.steer, -1, 1);
  const flipInput = s.airFlipArmed
    ? (input.push ? 1 : 0) - (input.down ? 1 : 0)
    : 0;
  const blend = 1 - Math.exp(-t.angResponse * dt);
  wSpin += (-steer * t.spinRate - wSpin) * blend;
  wFlip += (flipInput * t.flipRate - wFlip) * blend;
  wRoll *= 1 - blend;

  s.airSpin += wSpin * dt;
  s.airFlip += wFlip * dt;
  s.angVel = {
    x: up.x * wSpin + left.x * wFlip + forward.x * wRoll,
    y: up.y * wSpin + left.y * wFlip + forward.y * wRoll,
    z: up.z * wSpin + left.z * wFlip + forward.z * wRoll,
  };
  s.quat = quatIntegrate(q, s.angVel, dt);
}

export function stepAir(
  s: SkiState,
  input: SkiInput,
  ground: Ground,
  dt: number,
  events: SkiEvent[],
): void {
  const t = SKI_TUNING;
  s.airTime += dt;
  orient(s, input, dt);

  s.vel.y -= t.gravity * dt;
  const speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
  if (speed > EPSILON) {
    const dvDrag = Math.min(
      speed,
      t.drag * speed * speed * t.airDrag * dt,
    );
    const scale = (speed - dvDrag) / speed;
    s.vel.x *= scale;
    s.vel.y *= scale;
    s.vel.z *= scale;
  }
  s.pos.x += s.vel.x * dt;
  s.pos.y += s.vel.y * dt;
  s.pos.z += s.vel.z * dt;

  const h = ground.groundHeight(s.pos.x, s.pos.z);
  if (s.pos.y <= h) land(s, ground, events);
}
