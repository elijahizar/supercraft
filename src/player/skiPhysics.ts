import type { Collider, Vec3 } from '../world/terrain';

export interface SkiState {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  grounded: boolean;
  crashTimer: number;
  airTime: number;
  graceTimer: number;
}

export interface SkiInput {
  steer: number;
  push: boolean;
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
  | { type: 'land'; impact: number }
  | { type: 'crash'; cause: 'obstacle' | 'landing' }
  | { type: 'getup' };

export const SKI_TUNING = {
  gravity: 12,
  grip: 16,
  drift: 2.5,
  friction: 0.7,
  drag: 0.02,
  tuckDrag: 0.2,
  airDrag: 0.1,
  airSteer: 0.3,
  turnRateBase: 3.2,
  turnSpeedFalloff: 12,
  pushAccel: 4,
  pushMaxSpeed: 6,
  jumpSpeed: 6.5,
  stepUp: 0.5,
  snap: 0.3,
  skierRadius: 0.4,
  crashSpeed: 8,
  crashAngle: 60,
  crashFallSpeed: 16,
  crashDuration: 1.5,
} as const;

const MIN_GRIP_SPEED = 0.3;
const OBJECTS_RADIUS = 3;
const CRASH_IMPACT_SCALE = 0.05;
const MAX_CRASH_DURATION = 4;
const ROCK_BOTTOM = 0.4;
const ROCK_TOP = 1.6;
const DEG_TO_RAD = Math.PI / 180;
const EPSILON = 1e-6;

const wrapAngle = (angle: number): number =>
  (((angle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

export function createSkiState(pos: Vec3, yaw: number): SkiState {
  return {
    pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, yaw,
    grounded: true, crashTimer: 0, airTime: 0, graceTimer: 0,
  };
}

function startCrash(
  s: SkiState, cause: 'obstacle' | 'landing', duration: number, ground: Ground, events: SkiEvent[],
): void {
  s.crashTimer = Math.min(MAX_CRASH_DURATION, duration);
  s.vel = { x: 0, y: 0, z: 0 };
  s.pos.y = ground.groundHeight(s.pos.x, s.pos.z);
  s.grounded = true; s.airTime = 0;
  events.push({ type: 'crash', cause });
}

function rockNormal(s: SkiState, c: Collider, r: number): { x: number; z: number } | null {
  const half = c.radius + r;
  const dx = s.pos.x - c.x;
  const dz = s.pos.z - c.z;
  if (Math.abs(dx) >= half || Math.abs(dz) >= half) return null;
  const sx = dx < 0 ? -1 : 1, sz = dz < 0 ? -1 : 1;
  if (half - Math.abs(dx) <= half - Math.abs(dz)) {
    s.pos.x = c.x + sx * half;
    return { x: sx, z: 0 };
  }
  s.pos.z = c.z + sz * half;
  return { x: 0, z: sz };
}

function collideObstacles(s: SkiState, ground: Ground, events: SkiEvent[]): void {
  const t = SKI_TUNING;
  if (s.crashTimer > 0 || s.graceTimer > 0) return;
  for (const c of ground.objectsNear(s.pos.x, s.pos.z, OBJECTS_RADIUS)) {
    const bottom = c.kind === 'tree' ? c.y : c.y - ROCK_BOTTOM * c.radius;
    const top = c.kind === 'tree' ? c.y + c.height : c.y + ROCK_TOP * c.radius;
    if (s.pos.y > top || s.pos.y + t.skierRadius < bottom) continue;
    let nx: number; let nz: number;
    if (c.kind === 'rock') {
      const hit = rockNormal(s, c, t.skierRadius);
      if (!hit) continue;
      nx = hit.x; nz = hit.z;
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
    if (Math.hypot(s.vel.x, s.vel.y, s.vel.z) > t.crashSpeed) {
      startCrash(s, 'obstacle', t.crashDuration, ground, events);
      return;
    }
    const into = s.vel.x * nx + s.vel.z * nz;
    if (into < 0) { s.vel.x -= nx * into; s.vel.z -= nz * into; }
  }
}

function land(s: SkiState, ground: Ground, events: SkiEvent[]): void {
  const t = SKI_TUNING;
  const impact = Math.max(0, -s.vel.y);
  events.push({ type: 'land', impact });
  s.pos.y = ground.groundHeight(s.pos.x, s.pos.z);
  const n = ground.groundNormal(s.pos.x, s.pos.z);
  const vh = Math.hypot(s.vel.x, s.vel.z);
  const driftAngle = vh > EPSILON
    ? Math.abs(wrapAngle(s.yaw - Math.atan2(s.vel.x, s.vel.z))) : 0;
  const vn = s.vel.x * n.x + s.vel.y * n.y + s.vel.z * n.z;
  s.vel.x -= n.x * vn; s.vel.y -= n.y * vn; s.vel.z -= n.z * vn;
  s.grounded = true; s.airTime = 0;
  if (driftAngle > t.crashAngle * DEG_TO_RAD || impact > t.crashFallSpeed) {
    const extra = Math.max(0, impact - t.crashFallSpeed) * CRASH_IMPACT_SCALE;
    startCrash(s, 'landing', t.crashDuration + extra, ground, events);
  }
}

export function stepSki(s: SkiState, input: SkiInput, ground: Ground, dt: number): SkiEvent[] {
  const t = SKI_TUNING;
  const events: SkiEvent[] = [];
  if (s.crashTimer > 0) {
    s.crashTimer -= dt;
    s.vel = { x: 0, y: 0, z: 0 };
    s.pos.y = ground.groundHeight(s.pos.x, s.pos.z);
    s.grounded = true;
    if (s.crashTimer <= 0) { s.crashTimer = 0; events.push({ type: 'getup' }); }
    return events;
  }
  s.graceTimer = Math.max(0, s.graceTimer - dt);

  const speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
  let turnRate = t.turnRateBase / (1 + speed / t.turnSpeedFalloff);
  if (!s.grounded) turnRate *= t.airSteer;
  const steer = Math.max(-1, Math.min(1, input.steer));
  s.yaw -= steer * turnRate * dt;
  const fwdX = Math.sin(s.yaw), fwdZ = Math.cos(s.yaw);

  let ax = 0;
  let ay = 0;
  let az = 0;
  let jumped = false;
  if (s.grounded) {
    const n = ground.groundNormal(s.pos.x, s.pos.z);
    ax += t.gravity * n.x * n.y;
    ay += -t.gravity * (1 - n.y * n.y);
    az += t.gravity * n.z * n.y;

    const vH = Math.hypot(s.vel.x, s.vel.z);
    if (vH > MIN_GRIP_SPEED) {
      const heading = Math.atan2(s.vel.x, s.vel.z);
      const delta = wrapAngle(s.yaw - heading);
      const cosTheta = Math.cos(delta);
      const maxTurn = t.grip * Math.abs(Math.sin(delta) * cosTheta) * dt;
      const turn = Math.sign(delta) * Math.min(Math.abs(delta), maxTurn);
      const newHeading = heading + turn;
      const newSpeed = vH * Math.max(0, 1 - t.drift * (1 - cosTheta) * dt);
      s.vel.x = Math.sin(newHeading) * newSpeed;
      s.vel.z = Math.cos(newHeading) * newSpeed;
    }

    const sp = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
    if (sp > 0) {
      const k = t.friction + t.drag * sp * (input.tuck ? t.tuckDrag : 1);
      const scale = sp <= k * dt ? 0 : (sp - k * dt) / sp;
      s.vel.x *= scale; s.vel.y *= scale; s.vel.z *= scale;
    }

    if (input.push && Math.hypot(s.vel.x, s.vel.z) < t.pushMaxSpeed) {
      ax += fwdX * t.pushAccel;
      az += fwdZ * t.pushAccel;
    }
    if (input.jump) {
      s.vel.y += t.jumpSpeed;
      s.grounded = false;
      jumped = true;
      events.push({ type: 'jump' });
    }
    const vn = s.vel.x * n.x + s.vel.y * n.y + s.vel.z * n.z;
    if (vn < 0) {
      s.vel.x -= n.x * vn;
      s.vel.y -= n.y * vn;
      s.vel.z -= n.z * vn;
    }
  } else {
    ay -= t.gravity;
    const sp = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
    if (sp > 0) {
      const k = t.drag * sp * t.airDrag;
      const scale = sp <= k * dt ? 0 : (sp - k * dt) / sp;
      s.vel.x *= scale; s.vel.y *= scale; s.vel.z *= scale;
    }
  }

  s.vel.x += ax * dt; s.vel.y += ay * dt; s.vel.z += az * dt;
  const prevX = s.pos.x, prevZ = s.pos.z;
  s.pos.x += s.vel.x * dt;
  s.pos.y += s.vel.y * dt;
  s.pos.z += s.vel.z * dt;

  const h = ground.groundHeight(s.pos.x, s.pos.z);
  const climb = h - s.pos.y;
  if (climb > 0) {
    if (s.grounded && climb <= t.stepUp) {
      s.pos.y = h; s.airTime = 0;
    } else if (climb > t.stepUp) {
      s.pos.x = prevX; s.pos.z = prevZ;
      s.vel.x = 0; s.vel.z = 0;
      if (s.grounded) s.pos.y = ground.groundHeight(prevX, prevZ);
    } else {
      land(s, ground, events);
    }
  } else if (s.grounded && !jumped && climb >= -t.snap && s.vel.y <= 0) {
    s.pos.y = h; s.airTime = 0;
  } else {
    s.grounded = false; s.airTime += dt;
  }

  if (s.crashTimer <= 0) collideObstacles(s, ground, events);
  return events;
}
