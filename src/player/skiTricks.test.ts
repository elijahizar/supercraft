import { describe, expect, it } from 'vitest';
import { createTerrain, downhillYaw } from '../world/terrain';
import {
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

function obstacleFreeTerrain(seed: number): { terrain: ReturnType<typeof createTerrain>; ground: Ground } {
  const terrain = createTerrain(seed);
  const ground: Ground = {
    groundHeight: (x, z) => terrain.groundHeight(x, z),
    groundNormal: (x, z) => terrain.groundNormal(x, z),
    objectsNear: () => [],
  };
  return { terrain, ground };
}

function speed(s: SkiState): number {
  return Math.hypot(s.vel.x, s.vel.y, s.vel.z);
}

function run(s: SkiState, ground: Ground, steps: number, controls = FLAT_INPUT): SkiEvent[] {
  const events: SkiEvent[] = [];
  for (let i = 0; i < steps; i++) {
    events.push(...stepSki(s, controls, ground, STEP));
  }
  return events;
}

function airJump(
  hold: (s: SkiState) => SkiInput,
  initialSpeedZ = 8,
): { s: SkiState; events: SkiEvent[] } {
  const ground = flatGround();
  const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
  s.vel.z = initialSpeedZ;
  const events: SkiEvent[] = [];
  events.push(...stepSki(s, input({ jump: true }), ground, STEP));
  for (let i = 0; i < 1200 && !s.grounded; i++) {
    events.push(...stepSki(s, hold(s), ground, STEP));
  }
  return { s, events };
}

describe('model de glisse', () => {
  it('carve : à vitesse modérée, le cap et la vitesse restent alignés', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 12;
    run(s, ground, 60, input({ steer: 1 }));
    const heading = Math.atan2(s.vel.x, s.vel.z);
    expect(s.yaw).toBeLessThan(0);
    expect(s.vel.x).toBeLessThan(0);
    expect(Math.cos(s.yaw - heading)).toBeGreaterThan(0.98);
    expect(speed(s)).toBeGreaterThan(8);
  });

  it('à haute vitesse, braquer fort décroche et freine plus que tout droit', () => {
    const ground = flatGround();
    const steer = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    const straight = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    steer.vel.z = 30;
    straight.vel.z = 30;
    run(steer, ground, 180, input({ steer: 1 }));
    run(straight, ground, 180);
    const heading = Math.atan2(steer.vel.x, steer.vel.z);
    expect(Math.abs(steer.yaw - heading)).toBeGreaterThan(0.25);
    expect(speed(steer)).toBeLessThan(speed(straight) - 1.5);
  });

  it('un bombe fait décoller sans saut', () => {
    const ground: Ground = {
      groundHeight: (_x, z) => -0.05 * z * z,
      groundNormal: (_x, z) => {
        const dz = 0.1 * z;
        const len = Math.hypot(1, dz);
        return { x: 0, y: 1 / len, z: dz / len };
      },
      objectsNear: () => [],
    };
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 15;
    run(s, ground, 5);
    expect(s.grounded).toBe(false);
    expect(s.airTime).toBeGreaterThan(0);
  });

  it('sans braquage, les décollages et atterrissages ne changent pas le cap', () => {
    const { terrain, ground } = obstacleFreeTerrain(1189);
    const spawn = terrain.spawnPoint();
    const yaw = downhillYaw(terrain, spawn.x, spawn.z);
    const s = createSkiState(spawn, yaw);
    s.vel.x = Math.sin(yaw) * 12;
    s.vel.z = Math.cos(yaw) * 12;
    const events: SkiEvent[] = [];
    for (let i = 0; i < 240; i++) {
      events.push(...stepSki(s, FLAT_INPUT, ground, STEP));
    }
    expect(events.some((e) => e.type === 'land')).toBe(true);
    expect(s.crashTimer).toBe(0);
    expect(s.yaw).toBeCloseTo(yaw, 10);
  });

  it('garder W en descente bosselée ne déclenche pas de rotation avant', () => {
    const { terrain, ground } = obstacleFreeTerrain(1189);
    const spawn = terrain.spawnPoint();
    const yaw = downhillYaw(terrain, spawn.x, spawn.z);
    const s = createSkiState(spawn, yaw);
    s.vel.x = Math.sin(yaw) * 8;
    s.vel.z = Math.cos(yaw) * 8;
    const events: SkiEvent[] = [];
    for (let i = 0; i < 360; i++) {
      events.push(...stepSki(s, input({ push: true }), ground, STEP));
    }
    expect(events.some((e) => e.type === 'land')).toBe(true);
    expect(events.some((e) => e.type === 'crash')).toBe(false);
    expect(events.every((e) => e.type !== 'land' || (e.flip === 0 && e.clean))).toBe(true);
  });
});

describe('figures en l’air', () => {
  it('une vrille de 360° atterrit propre et compte une figure', () => {
    const { s, events } = airJump((state) =>
      input({ steer: Math.abs(state.airSpin) < 5.5 ? 1 : 0 }),
    );
    const land = events.find((e) => e.type === 'land');
    const trick = events.find((e) => e.type === 'trick');
    expect(land).toMatchObject({ clean: true });
    expect(trick).toMatchObject({ spin: 1, flip: 0 });
    expect(s.crashTimer).toBe(0);
  });

  it('une demi-vrille atterrit de travers et fait chuter', () => {
    const { events } = airJump((state) =>
      input({ steer: Math.abs(state.airSpin) < 2.4 ? 1 : 0 }),
    );
    const land = events.find((e) => e.type === 'land');
    expect(land).toMatchObject({ clean: false });
    expect(events.some((e) => e.type === 'crash' && e.cause === 'landing')).toBe(true);
    expect(events.some((e) => e.type === 'trick')).toBe(false);
  });

  it('une rotation avant de 360° atterrit propre et compte une figure', () => {
    const { s, events } = airJump((state) =>
      input({ push: Math.abs(state.airFlip) < 5.5 }),
    );
    const land = events.find((e) => e.type === 'land');
    const trick = events.find((e) => e.type === 'trick');
    expect(land).toMatchObject({ clean: true });
    expect(trick).toMatchObject({ spin: 0, flip: 1 });
    expect(s.crashTimer).toBe(0);
  });

  it('une rotation avant de 180° atterrit à l’envers et fait chuter', () => {
    const { events } = airJump((state) =>
      input({ push: Math.abs(state.airFlip) < 2.4 }),
    );
    const land = events.find((e) => e.type === 'land');
    expect(land).toMatchObject({ clean: false });
    expect(events.some((e) => e.type === 'crash' && e.cause === 'landing')).toBe(true);
  });

  it('W tenu pendant le saut ne lance pas de rotation avant', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0, z: 0 }, 0);
    s.vel.z = 8;
    const events: SkiEvent[] = [];
    events.push(...stepSki(s, input({ push: true, jump: true }), ground, STEP));
    for (let i = 0; i < 1200 && !s.grounded; i++) {
      events.push(...stepSki(s, input({ push: true }), ground, STEP));
    }
    expect(events.find((e) => e.type === 'land')).toMatchObject({ flip: 0, clean: true });
  });
});

describe('collisions et chute', () => {
  it('effleurer un arbre à vive allure ne fait pas chuter', () => {
    const tree = { kind: 'tree' as const, x: 0, z: 0, y: 0, radius: 0.6, height: 5 };
    const ground: Ground = {
      groundHeight: () => 0,
      groundNormal: () => ({ x: 0, y: 1, z: 0 }),
      objectsNear: () => [tree],
    };
    const s = createSkiState({ x: -3, y: 0, z: 0.99 }, Math.PI / 2);
    s.vel.x = 15;
    const events = run(s, ground, 120);
    expect(events.some((e) => e.type === 'crash')).toBe(false);
    expect(s.pos.z).toBeGreaterThanOrEqual(0.99);
    expect(s.vel.x).toBeGreaterThan(10);
  });

  it('pendant une chute, le skieur glisse et ralentit avant de se relever', () => {
    const ground = flatGround();
    const s = createSkiState({ x: 0, y: 0.5, z: 0 }, Math.PI / 2);
    s.grounded = false;
    s.vel.z = 5;
    const events: SkiEvent[] = [];
    for (let i = 0; i < 400 && s.crashTimer <= 0; i++) {
      events.push(...stepSki(s, FLAT_INPUT, ground, STEP));
    }
    expect(events.some((e) => e.type === 'crash' && e.cause === 'landing')).toBe(true);
    const startZ = s.pos.z;
    const startSpeed = speed(s);
    expect(startSpeed).toBeGreaterThan(1);
    stepSki(s, FLAT_INPUT, ground, STEP);
    expect(s.pos.z).toBeGreaterThan(startZ);
    expect(speed(s)).toBeLessThan(startSpeed);
  });
});
