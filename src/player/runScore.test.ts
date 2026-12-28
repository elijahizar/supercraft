import { describe, expect, it } from 'vitest';
import { createRunScore, runPoints, scoreStep } from './runScore';
import { createSkiState, type SkiEvent, type SkiState } from './skiPhysics';

function state(
  pos: { x: number; y: number; z: number },
  vel: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 },
  partial: Partial<SkiState> = {},
): SkiState {
  const s = createSkiState(pos, 0);
  s.vel = { ...vel };
  return { ...s, ...partial };
}

const LAND: SkiEvent = { type: 'land', impact: 5, spin: 0, flip: 0, clean: true };
const CRASH: SkiEvent = { type: 'crash', cause: 'obstacle' };

describe('runScore', () => {
  it('cumule la distance horizontale hors chute', () => {
    const score = createRunScore(100);
    const a = state({ x: 0, y: 100, z: 0 });
    const b = state({ x: 3, y: 99, z: 4 });
    const c = state({ x: 13, y: 98, z: 4 });

    scoreStep(score, a, b, []);
    scoreStep(score, b, c, []);

    expect(score.distance).toBeCloseTo(15);
  });

  it('ignore la distance parcourue pendant une chute', () => {
    const score = createRunScore(100);
    const a = state({ x: 0, y: 100, z: 0 });
    const crashing = state({ x: 10, y: 100, z: 0 }, undefined, { crashTimer: 1 });
    const after = state({ x: 20, y: 100, z: 0 }, undefined, { crashTimer: 0.5 });

    scoreStep(score, a, crashing, [CRASH]);
    scoreStep(score, crashing, after, []);

    expect(score.distance).toBe(0);
  });

  it('retient la vitesse maximale de la séquence', () => {
    const score = createRunScore(100);
    const a = state({ x: 0, y: 100, z: 0 });
    const fast = state({ x: 1, y: 100, z: 0 }, { x: 6, y: 0, z: 8 });
    const slow = state({ x: 2, y: 100, z: 0 }, { x: 2, y: 0, z: 0 });

    scoreStep(score, a, fast, []);
    scoreStep(score, fast, slow, []);

    expect(score.maxSpeed).toBeCloseTo(10);
  });

  it('ajoute le temps en l’air à chaque événement land', () => {
    const score = createRunScore(100);
    const prev = state({ x: 0, y: 100, z: 0 }, undefined, { airTime: 1.25 });
    const next = state({ x: 1, y: 100, z: 0 });

    scoreStep(score, prev, next, []);
    expect(score.airTime).toBe(0);
    scoreStep(score, prev, next, [LAND]);
    expect(score.airTime).toBeCloseTo(1.25);

    const prev2 = state({ x: 1, y: 100, z: 0 }, undefined, { airTime: 0.5 });
    scoreStep(score, prev2, next, [LAND]);
    expect(score.airTime).toBeCloseTo(1.75);
  });

  it('calcule le dénivelé depuis l’altitude de départ et la plus basse atteinte', () => {
    const score = createRunScore(120);
    const start = state({ x: 0, y: 120, z: 0 });
    const higher = state({ x: 0, y: 125, z: 0 });
    const lower = state({ x: 0, y: 104, z: 0 });
    const higherAgain = state({ x: 0, y: 110, z: 0 });

    scoreStep(score, start, higher, []);
    expect(score.drop).toBe(0);
    scoreStep(score, higher, lower, []);
    expect(score.drop).toBeCloseTo(16);
    scoreStep(score, lower, higherAgain, []);
    expect(score.drop).toBeCloseTo(16);
  });

  it('applique la formule de points', () => {
    const score = createRunScore(80);
    score.distance = 7.6;
    score.maxSpeed = 2.4;
    score.airTime = 0.36;

    expect(runPoints(score)).toBe(Math.round(7.6 + 20 * 2.4 + 40 * 0.36));
    expect(runPoints(score)).toBe(70);
  });

  it('un skieur immobile n’ajoute aucun point', () => {
    const score = createRunScore(77);
    const still = state({ x: 0, y: 77, z: 0 });

    scoreStep(score, still, still, []);

    expect(score).toEqual({ distance: 0, maxSpeed: 0, airTime: 0, drop: 0 });
    expect(runPoints(score)).toBe(0);
  });
});
