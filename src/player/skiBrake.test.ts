import { describe, expect, it } from 'vitest';
import { createSkiState, stepSki, type Ground, type SkiInput } from './skiPhysics';

const STEP = 1 / 120;
const NEUTRAL: SkiInput = {
  steer: 0, push: false, down: false, tuck: false, jump: false,
};

function flatGround(): Ground {
  return {
    groundHeight: () => 0,
    groundNormal: () => ({ x: 0, y: 1, z: 0 }),
    objectsNear: () => [],
  };
}

function slopeGround(degrees: number): Ground {
  const radians = (degrees * Math.PI) / 180;
  const slope = Math.tan(radians);
  return {
    groundHeight: (_x, z) => -slope * z,
    groundNormal: () => ({ x: 0, y: Math.cos(radians), z: Math.sin(radians) }),
    objectsNear: () => [],
  };
}

function speed(s: ReturnType<typeof createSkiState>): number {
  return Math.hypot(s.vel.x, s.vel.y, s.vel.z);
}

function run(
  s: ReturnType<typeof createSkiState>,
  input: SkiInput,
  ground: Ground,
  seconds: number,
): void {
  const steps = Math.ceil(seconds / STEP);
  for (let i = 0; i < steps; i++) stepSki(s, input, ground, STEP);
}

describe('freinage au sol (S / ↓)', () => {
  it('immobilise le skieur sur le plat', () => {
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 12;
    run(s, { ...NEUTRAL, down: true }, flatGround(), 2);
    expect(s.pos.z).toBeLessThan(12);
    expect(s.pos.z).toBeGreaterThan(1);
    expect(speed(s)).toBeLessThan(0.05);
  });

  it('tient en arrêt sur une pente de 40° malgré la gravité', () => {
    const ground = slopeGround(40);
    const braked = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    braked.vel.z = 8;
    run(braked, { ...NEUTRAL, down: true }, ground, 3);
    expect(speed(braked)).toBeLessThan(0.3);
    expect(braked.pos.z).toBeLessThan(10);

    const free = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    free.vel.z = 8;
    run(free, NEUTRAL, ground, 3);
    expect(speed(free)).toBeGreaterThan(15);
  });

  it('le frein domine W et empêche de repartir', () => {
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    run(s, { ...NEUTRAL, push: true, down: true }, flatGround(), 1);
    expect(speed(s)).toBeLessThan(0.05);
  });

  it('en l’air, S garde la rotation arrière', () => {
    const s = createSkiState({ x: 0, y: 20, z: 0 }, 0);
    s.grounded = false;
    run(s, { ...NEUTRAL, down: true }, flatGround(), 0.6);
    expect(s.airFlip).toBeLessThan(-2);
    expect(s.grounded).toBe(false);
  });
});
