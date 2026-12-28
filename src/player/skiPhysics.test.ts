import { describe, expect, it } from 'vitest';
import {
  SKI_TUNING,
  createSkiState,
  stepSki,
  type Ground,
  type SkiEvent,
  type SkiInput,
  type SkiState,
} from './skiPhysics';

const STEP = 1 / 120;
const FLAT_INPUT: SkiInput = {
  steer: 0, push: false, down: false, tuck: false, jump: false,
};

function input(partial: Partial<SkiInput> = {}): SkiInput {
  return { ...FLAT_INPUT, ...partial };
}

function flatGround(): Ground {
  return {
    groundHeight: () => 0,
    groundNormal: () => ({ x: 0, y: 1, z: 0 }),
    objectsNear: () => [],
  };
}

function slopeGround(degrees: number): Ground {
  const slope = Math.tan((degrees * Math.PI) / 180);
  const angle = (degrees * Math.PI) / 180;
  return {
    groundHeight: (_x, z) => -slope * z,
    groundNormal: () => ({ x: 0, y: Math.cos(angle), z: Math.sin(angle) }),
    objectsNear: () => [],
  };
}

const TREE = { kind: 'tree' as const, x: 0, z: 2, y: 0, radius: 0.6, height: 5 };

function treeGround(): Ground {
  return {
    groundHeight: () => 0,
    groundNormal: () => ({ x: 0, y: 1, z: 0 }),
    objectsNear: (x, z, r) =>
      Math.hypot(x - TREE.x, z - TREE.z) <= r + TREE.radius ? [TREE] : [],
  };
}

function speed(s: SkiState): number {
  return Math.hypot(s.vel.x, s.vel.y, s.vel.z);
}

function run(
  s: SkiState,
  ground: Ground,
  steps: number,
  controls: SkiInput = FLAT_INPUT,
): void {
  for (let i = 0; i < steps; i++) stepSki(s, controls, ground, STEP);
}

function drop(yaw: number, height = 0.5): { s: SkiState; events: SkiEvent[] } {
  const s = createSkiState({ x: 0, y: height, z: 0 }, yaw);
  s.grounded = false;
  s.vel.z = 5;
  const events: SkiEvent[] = [];
  for (let i = 0; i < 4000 && !s.grounded; i++) {
    events.push(...stepSki(s, FLAT_INPUT, flatGround(), STEP));
  }
  return { s, events };
}

describe('glisse', () => {
  it('sur un plan, un skieur lancé à 10 m/s ralentit puis s’arrête', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 10;
    let slowed = false;
    for (let i = 0; i < 3600; i++) {
      stepSki(s, FLAT_INPUT, ground, STEP);
      if (speed(s) < 9) slowed = true;
      expect(s.pos.y).toBeGreaterThanOrEqual(ground.groundHeight(s.pos.x, s.pos.z) - 1e-9);
    }
    expect(slowed).toBe(true);
    expect(speed(s)).toBeLessThan(0.01);
  });

  it('sur une pente à 25°, cap vers le bas, la vitesse augmente', () => {
    const ground = slopeGround(25);
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 5;
    const before = speed(s);
    run(s, ground, 240);
    expect(speed(s)).toBeGreaterThan(before);
  });

  it('sur une pente à 25°, cap à travers, la vitesse diminue', () => {
    const ground = slopeGround(25);
    const s = createSkiState({ x: 0, y: 0, z: 0 }, Math.PI / 2);
    s.vel.x = 5;
    const before = speed(s);
    run(s, ground, 240);
    expect(speed(s)).toBeLessThan(before);
  });

  it('sur une pente à 25°, un écart de 90° passe sous 3 m/s en moins de 1,5 s', () => {
    const ground = slopeGround(25);
    const s = createSkiState({ x: 0, y: 0, z: 0 }, Math.PI / 2);
    s.vel.z = 10;
    run(s, ground, Math.round(1.5 / STEP));
    expect(speed(s)).toBeLessThan(3);
  });

  it('sur un plan, un écart de 90° arrête le skieur', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, Math.PI / 2);
    s.vel.z = 10;
    run(s, ground, 1200);
    expect(speed(s)).toBeLessThan(0.01);
  });
});

describe('commandes', () => {
  it('jump produit jump puis land', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    const events = stepSki(s, input({ jump: true }), ground, STEP);
    expect(events.some((e) => e.type === 'jump')).toBe(true);
    expect(s.grounded).toBe(false);
    let landed = false;
    for (let i = 0; i < 600 && !landed; i++) {
      const next = stepSki(s, FLAT_INPUT, ground, STEP);
      landed = next.some((e) => e.type === 'land');
      expect(s.pos.y).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(landed).toBe(true);
    expect(s.grounded).toBe(true);
  });

  it('yaw diminue avec steer = 1 et augmente avec steer = -1', () => {
    const ground = flatGround();
    const right = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    stepSki(right, input({ steer: 1 }), ground, STEP);
    expect(right.yaw).toBeLessThan(0);
    const left = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    stepSki(left, input({ steer: -1 }), ground, STEP);
    expect(left.yaw).toBeGreaterThan(0);
  });

  it('W pousse le skieur sur le plat', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    run(s, ground, 120, input({ push: true }));
    expect(s.vel.z).toBeGreaterThan(0);
    expect(s.vel.z).toBeLessThanOrEqual(SKI_TUNING.pushMaxSpeed + 1e-6);
  });
});

describe('obstacles et chutes', () => {
  it('à 10 m/s, percuter un arbre provoque une chute puis un relèvement', () => {
    const ground = treeGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 10;
    let cause: string | null = null;
    for (let i = 0; i < 600 && cause === null; i++) {
      for (const e of stepSki(s, FLAT_INPUT, ground, STEP)) {
        if (e.type === 'crash') cause = e.cause;
      }
    }
    expect(cause).toBe('obstacle');
    expect(speed(s)).toBe(0);
    const fixed = { ...s.pos };
    const wait = Math.ceil(SKI_TUNING.crashDuration / STEP);
    let getupAt = -1;
    for (let i = 0; i < wait + 3 && getupAt < 0; i++) {
      const events = stepSki(s, FLAT_INPUT, ground, STEP);
      if (events.some((e) => e.type === 'getup')) getupAt = i + 1;
      else {
        expect(s.pos).toEqual(fixed);
        expect(speed(s)).toBe(0);
      }
    }
    expect(getupAt).toBeGreaterThanOrEqual(wait);
    expect(getupAt).toBeLessThanOrEqual(wait + 1);
  });

  it('à 3 m/s, un arbre repousse le skieur sans chute', () => {
    const ground = treeGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 3;
    let crashed = false;
    for (let i = 0; i < 600; i++) {
      const events = stepSki(s, FLAT_INPUT, ground, STEP);
      crashed ||= events.some((e) => e.type === 'crash');
      expect(Math.hypot(s.pos.x - TREE.x, s.pos.z - TREE.z))
        .toBeGreaterThanOrEqual(TREE.radius + SKI_TUNING.skierRadius - 1e-6);
    }
    expect(crashed).toBe(false);
    expect(s.pos.z).toBeLessThan(TREE.z);
  });

  it('pendant la grâce, le skieur traverse un arbre sans collision', () => {
    const ground = treeGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 10;
    s.graceTimer = 0.5;
    let crashed = false;
    for (let i = 0; i < 50; i++) {
      crashed ||= stepSki(s, FLAT_INPUT, ground, STEP)
        .some((e) => e.type === 'crash');
    }
    expect(crashed).toBe(false);
    expect(s.pos.z).toBeGreaterThan(TREE.z + TREE.radius + SKI_TUNING.skierRadius);
  });

  it('atterrir avec 90° de dérive provoque une chute (landing)', () => {
    const { events } = drop(Math.PI / 2);
    expect(events.some((e) => e.type === 'crash' && e.cause === 'landing')).toBe(true);
  });

  it('atterrir avec 20° de dérive ne provoque pas de chute', () => {
    const { events } = drop((20 * Math.PI) / 180);
    expect(events.some((e) => e.type === 'land')).toBe(true);
    expect(events.some((e) => e.type === 'crash')).toBe(false);
  });

  it('une chute de falaise prolonge la chute, plafonnée à 4 s', () => {
    expect(drop(0, 30).s.crashTimer).toBeGreaterThan(SKI_TUNING.crashDuration);
    expect(drop(0, 400).s.crashTimer).toBeCloseTo(4);
  });
});
