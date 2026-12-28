import { SKI_TUNING } from './skiTuning';
import { cross, dot, groundQuat, normalize } from './skiMath';
import type { Ground, SkiInput, SkiState } from './skiPhysics';
import type { Vec3 } from '../world/terrain';

const EPSILON = 1e-6;
const MIN_SPEED = 0.5;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function tangentForward(yaw: number, n: Vec3): Vec3 {
  const raw = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const along = dot(raw, n);
  return normalize({
    x: raw.x - n.x * along,
    y: raw.y - n.y * along,
    z: raw.z - n.z * along,
  });
}

// Force model : la gravité tire dans la pente, les skis freinent leur base,
// la carre ramène la vitesse latérale tant que la neige la porte ; au-delà
// elle glisse et dissipe l'énergie.
export function stepGrounded(
  s: SkiState,
  input: SkiInput,
  ground: Ground,
  dt: number,
): void {
  const t = SKI_TUNING;
  const n = ground.groundNormal(s.pos.x, s.pos.z);
  const vn = dot(s.vel, n);
  s.vel.x -= n.x * vn;
  s.vel.y -= n.y * vn;
  s.vel.z -= n.z * vn;

  let speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
  const steer = clamp(input.steer, -1, 1);
  const turnRate = t.turnRateBase / (1 + speed / t.turnSpeedFalloff);
  s.yaw -= steer * turnRate * dt;

  const forward = tangentForward(s.yaw, n);
  const right = cross(forward, n);
  const vF = dot(s.vel, forward);
  const vL = dot(s.vel, right);

  const gravity = { x: 0, y: -t.gravity, z: 0 };
  const gn = dot(gravity, n);
  const ax = gravity.x - n.x * gn;
  const ay = gravity.y - n.y * gn;
  const az = gravity.z - n.z * gn;

  const load = t.gravity * n.y;
  const slip = Math.min(1, Math.abs(vL) / Math.max(speed, MIN_SPEED));
  const blend = clamp(
    (slip - t.skidOnset) / (t.skidFull - t.skidOnset),
    0,
    1,
  );
  const muLateral = t.carveGrip + (t.skidFriction - t.carveGrip) * blend;
  const dvL = clamp(vL, -muLateral * load * dt, muLateral * load * dt);
  // Le chasse-neige freine plus fort que la pente : sur la noire (pente 0,95),
  // 1,4 garde une marge pour immobiliser le skieur même sans carre.
  const brake = input.down ? t.snowplowFriction : t.snowFriction;
  const dvF = Math.sign(vF) * Math.min(
    Math.abs(vF),
    brake * load * dt,
  );

  s.vel.x += ax * dt - right.x * dvL - forward.x * dvF;
  s.vel.y += ay * dt - right.y * dvL - forward.y * dvF;
  s.vel.z += az * dt - right.z * dvL - forward.z * dvF;

  speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
  if (speed > EPSILON) {
    const dragFactor = input.tuck ? t.tuckDrag : 1;
    const dvDrag = Math.min(
      speed,
      t.drag * speed * speed * dragFactor * dt,
    );
    const scale = (speed - dvDrag) / speed;
    s.vel.x *= scale;
    s.vel.y *= scale;
    s.vel.z *= scale;
  }
  if (input.push && !input.down && speed < t.pushMaxSpeed) {
    s.vel.x += forward.x * t.pushAccel * dt;
    s.vel.y += forward.y * t.pushAccel * dt;
    s.vel.z += forward.z * t.pushAccel * dt;
  }

  const prevX = s.pos.x;
  const prevZ = s.pos.z;
  s.pos.x += s.vel.x * dt;
  s.pos.y += s.vel.y * dt;
  s.pos.z += s.vel.z * dt;

  const h = ground.groundHeight(s.pos.x, s.pos.z);
  if (h - s.pos.y > t.stepUp) {
    s.pos.x = prevX;
    s.pos.z = prevZ;
    s.pos.y = ground.groundHeight(prevX, prevZ);
    s.vel = { x: 0, y: 0, z: 0 };
    s.quat = groundQuat(s.yaw, ground.groundNormal(prevX, prevZ));
    return;
  }

  const nextN = ground.groundNormal(s.pos.x, s.pos.z);
  const separation = dot(s.vel, nextN);
  // La surface se dérobe plus vite que les jambes ne peuvent la suivre :
  // décollage naturel sur un bombé. En deçà, la carre absorbe la bosse.
  if (separation > t.stickAccel * dt) {
    s.grounded = false;
    s.airTime = 0;
    s.angVel = { x: 0, y: 0, z: 0 };
    s.airSpin = 0;
    s.airFlip = 0;
    s.airFlipArmed = !input.push && !input.down;
    s.quat = groundQuat(s.yaw, n);
    return;
  }

  s.pos.y = h;
  s.vel.x -= nextN.x * separation;
  s.vel.y -= nextN.y * separation;
  s.vel.z -= nextN.z * separation;
  s.quat = groundQuat(s.yaw, nextN);
}
