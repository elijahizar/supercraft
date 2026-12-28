import type { Vec3 } from '../world/terrain';

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

const HALF = 0.5;

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vecScale(a: Vec3, k: number): Vec3 {
  return { x: a.x * k, y: a.y * k, z: a.z * k };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a.x, a.y, a.z);
  if (length < 1e-9) return { x: 0, y: 1, z: 0 };
  return { x: a.x / length, y: a.y / length, z: a.z / length };
}

export function quatIdentity(): Quat {
  return { x: 0, y: 0, z: 0, w: 1 };
}

export function quatFromYaw(yaw: number): Quat {
  const half = yaw * HALF;
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
}

export function quatNormalize(q: Quat): Quat {
  const length = Math.hypot(q.x, q.y, q.z, q.w);
  if (length < 1e-9) return quatIdentity();
  return { x: q.x / length, y: q.y / length, z: q.z / length, w: q.w / length };
}

export function quatMultiply(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export function quatRotate(q: Quat, v: Vec3): Vec3 {
  const ux = q.x;
  const uy = q.y;
  const uz = q.z;
  const uw = q.w;
  const tx = 2 * (uy * v.z - uz * v.y);
  const ty = 2 * (uz * v.x - ux * v.z);
  const tz = 2 * (ux * v.y - uy * v.x);
  return {
    x: v.x + uw * tx + (uy * tz - uz * ty),
    y: v.y + uw * ty + (uz * tx - ux * tz),
    z: v.z + uw * tz + (ux * ty - uy * tx),
  };
}

export function quatIntegrate(q: Quat, omega: Vec3, dt: number): Quat {
  const spin: Quat = { x: omega.x, y: omega.y, z: omega.z, w: 0 };
  const dq = quatMultiply(spin, q);
  return quatNormalize({
    x: q.x + dq.x * HALF * dt,
    y: q.y + dq.y * HALF * dt,
    z: q.z + dq.z * HALF * dt,
    w: q.w + dq.w * HALF * dt,
  });
}

function quatFromBasis(x: Vec3, y: Vec3, z: Vec3): Quat {
  const m00 = x.x;
  const m01 = y.x;
  const m02 = z.x;
  const m10 = x.y;
  const m11 = y.y;
  const m12 = z.y;
  const m20 = x.z;
  const m21 = y.z;
  const m22 = z.z;
  const trace = m00 + m11 + m22;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    return quatNormalize({
      x: (m21 - m12) / s,
      y: (m02 - m20) / s,
      z: (m10 - m01) / s,
      w: 0.25 * s,
    });
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    return quatNormalize({
      x: 0.25 * s,
      y: (m01 + m10) / s,
      z: (m02 + m20) / s,
      w: (m21 - m12) / s,
    });
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    return quatNormalize({
      x: (m01 + m10) / s,
      y: 0.25 * s,
      z: (m12 + m21) / s,
      w: (m02 - m20) / s,
    });
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return quatNormalize({
    x: (m02 + m20) / s,
    y: (m12 + m21) / s,
    z: 0.25 * s,
    w: (m10 - m01) / s,
  });
}

// Le cap est projeté sur le plan du sol : les skis restent dans la pente.
export function groundQuat(yaw: number, normal: Vec3): Quat {
  const n = normalize(normal);
  const raw: Vec3 = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const along = dot(raw, n);
  const forward = normalize({
    x: raw.x - n.x * along,
    y: raw.y - n.y * along,
    z: raw.z - n.z * along,
  });
  const left = cross(n, forward);
  return quatFromBasis(left, n, forward);
}

export function horizontalYaw(q: Quat): number {
  const forward = quatRotate(q, { x: 0, y: 0, z: 1 });
  return Math.atan2(forward.x, forward.z);
}
