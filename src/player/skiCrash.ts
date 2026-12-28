import { dot, groundQuat } from './skiMath';
import { SKI_TUNING } from './skiTuning';
import type { Ground, SkiEvent, SkiState } from './skiPhysics';
import type { Collider } from '../world/terrain';

const CRASH_IMPACT_SCALE = 0.05;
const MAX_CRASH_DURATION = 4;
const OBJECTS_RADIUS = 3;
const ROCK_BOTTOM = 0.4;
const ROCK_TOP = 1.6;
const EPSILON = 1e-6;

function alignToGround(s: SkiState, ground: Ground): void {
  s.pos.y = ground.groundHeight(s.pos.x, s.pos.z);
  const n = ground.groundNormal(s.pos.x, s.pos.z);
  const vn = dot(s.vel, n);
  s.vel.x -= n.x * vn;
  s.vel.y -= n.y * vn;
  s.vel.z -= n.z * vn;
  s.grounded = true;
  s.airTime = 0;
  s.angVel = { x: 0, y: 0, z: 0 };
  s.airSpin = 0;
  s.airFlip = 0;
  s.quat = groundQuat(s.yaw, n);
}

export function startCrash(
  s: SkiState,
  cause: 'obstacle' | 'landing',
  duration: number,
  ground: Ground,
  events: SkiEvent[],
): void {
  s.crashTimer = Math.min(MAX_CRASH_DURATION, duration);
  alignToGround(s, ground);
  events.push({ type: 'crash', cause });
}

export function stepCrash(
  s: SkiState,
  ground: Ground,
  dt: number,
  events: SkiEvent[],
): void {
  const t = SKI_TUNING;
  s.crashTimer -= dt;
  const n = ground.groundNormal(s.pos.x, s.pos.z);
  const vn = dot(s.vel, n);
  s.vel.x -= n.x * vn;
  s.vel.y -= n.y * vn;
  s.vel.z -= n.z * vn;

  const load = t.gravity * n.y;
  const gravity = { x: 0, y: -t.gravity, z: 0 };
  const gn = dot(gravity, n);
  s.vel.x += (gravity.x - n.x * gn) * dt;
  s.vel.y += (gravity.y - n.y * gn) * dt;
  s.vel.z += (gravity.z - n.z * gn) * dt;

  const speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
  if (speed > EPSILON) {
    const decel = Math.min(speed, t.crashFriction * load * dt);
    const scale = (speed - decel) / speed;
    s.vel.x *= scale;
    s.vel.y *= scale;
    s.vel.z *= scale;
  }
  s.pos.x += s.vel.x * dt;
  s.pos.y += s.vel.y * dt;
  s.pos.z += s.vel.z * dt;
  alignToGround(s, ground);

  if (s.crashTimer <= 0) {
    s.crashTimer = 0;
    events.push({ type: 'getup' });
  }
}

function rockNormal(
  s: SkiState,
  c: Collider,
  r: number,
): { x: number; z: number } | null {
  const half = c.radius + r;
  const dx = s.pos.x - c.x;
  const dz = s.pos.z - c.z;
  if (Math.abs(dx) >= half || Math.abs(dz) >= half) return null;
  const sx = dx < 0 ? -1 : 1;
  const sz = dz < 0 ? -1 : 1;
  if (half - Math.abs(dx) <= half - Math.abs(dz)) {
    s.pos.x = c.x + sx * half;
    return { x: sx, z: 0 };
  }
  s.pos.z = c.z + sz * half;
  return { x: 0, z: sz };
}

export function collideObstacles(
  s: SkiState,
  ground: Ground,
  events: SkiEvent[],
): void {
  const t = SKI_TUNING;
  if (s.crashTimer > 0 || s.graceTimer > 0) return;
  for (const c of ground.objectsNear(s.pos.x, s.pos.z, OBJECTS_RADIUS)) {
    const bottom = c.kind === 'tree' ? c.y : c.y - ROCK_BOTTOM * c.radius;
    const top = c.kind === 'tree' ? c.y + c.height : c.y + ROCK_TOP * c.radius;
    if (s.pos.y > top || s.pos.y + t.skierRadius < bottom) continue;
    let nx: number;
    let nz: number;
    if (c.kind === 'rock') {
      const hit = rockNormal(s, c, t.skierRadius);
      if (!hit) continue;
      nx = hit.x;
      nz = hit.z;
    } else {
      const dx = s.pos.x - c.x;
      const dz = s.pos.z - c.z;
      const dist = Math.hypot(dx, dz);
      const minDist = c.radius + t.skierRadius;
      if (dist >= minDist) continue;
      nx = dist > EPSILON ? dx / dist : 1;
      nz = dist > EPSILON ? dz / dist : 0;
      s.pos.x = c.x + nx * minDist;
      s.pos.z = c.z + nz * minDist;
    }
    const into = s.vel.x * nx + s.vel.z * nz;
    if (into < 0) {
      s.vel.x -= nx * into;
      s.vel.z -= nz * into;
    }
    if (-into > t.crashSpeed) {
      startCrash(s, 'obstacle', t.crashDuration, ground, events);
      return;
    }
  }
}

export function landingCrashDuration(impact: number): number {
  const extra = Math.max(0, impact - SKI_TUNING.crashFallSpeed) * CRASH_IMPACT_SCALE;
  return SKI_TUNING.crashDuration + extra;
}
