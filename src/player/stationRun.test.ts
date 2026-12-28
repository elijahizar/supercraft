import { describe, expect, it } from 'vitest';
import { pisteById, pisteFinishAlong, pistePoint, type PisteId } from '../world/pistes';
import {
  createStationRun,
  formatTime,
  stationProgress,
  stepStationRun,
} from './stationRun';

const STEP = 1 / 120;

function at(pisteId: PisteId, along: number, side = 0): { x: number; y: number; z: number } {
  const piste = pisteById(pisteId);
  const point = pistePoint(piste, along, side);
  return { x: point.x, y: 0, z: point.z };
}

function reachFinish(run: ReturnType<typeof createStationRun>, steps: number): boolean {
  const piste = run.piste;
  const finish = pisteFinishAlong(piste);
  let prev = at(piste.id, 0);
  for (let i = 0; i < steps; i++) {
    const current = at(piste.id, finish + 1);
    if (stepStationRun(run, prev, current, STEP)) return true;
    prev = current;
  }
  return false;
}

describe('descente chronométrée', () => {
  it('démarre à zéro et accumule le temps', () => {
    const run = createStationRun(pisteById('green'));
    expect(run.elapsed).toBe(0);
    expect(run.finished).toBe(false);
    const start = at('green', 10);
    stepStationRun(run, start, start, STEP);
    stepStationRun(run, start, start, STEP);
    expect(run.elapsed).toBeCloseTo(STEP * 2);
    expect(run.finished).toBe(false);
  });

  it('enregistre l’arrivée une seule fois au franchissement de la ligne', () => {
    const run = createStationRun(pisteById('green'));
    expect(reachFinish(run, 1)).toBe(true);
    expect(run.finished).toBe(true);
    expect(run.finishTime).toBeCloseTo(STEP);
    expect(run.newBest).toBe(true);
    expect(run.best).toBeCloseTo(STEP);
    const frozen = run.elapsed;
    const finish = pisteFinishAlong(run.piste);
    expect(
      stepStationRun(run, at('green', finish - 1), at('green', finish + 1), STEP),
    ).toBe(false);
    expect(run.elapsed).toBe(frozen);
    expect(run.finishTime).toBeCloseTo(STEP);
  });

  it('refuse une arrivée hors du couloir de la piste', () => {
    const piste = pisteById('black');
    const run = createStationRun(piste);
    const finish = pisteFinishAlong(piste);
    const prev = at('black', finish - 1, 0);
    const outside = at('black', finish + 1, piste.halfWidth + 2);
    expect(stepStationRun(run, prev, outside, STEP)).toBe(false);
    expect(run.finished).toBe(false);
    const inside = at('black', finish + 1, 0);
    expect(stepStationRun(run, prev, inside, STEP)).toBe(true);
  });

  it('compare le temps au meilleur précédent', () => {
    const slow = createStationRun(pisteById('blue'), 0.001);
    expect(reachFinish(slow, 1)).toBe(true);
    expect(slow.newBest).toBe(false);
    expect(slow.best).toBe(0.001);
    expect(slow.finishTime).toBeCloseTo(STEP);

    const fast = createStationRun(pisteById('blue'), 10);
    expect(reachFinish(fast, 1)).toBe(true);
    expect(fast.newBest).toBe(true);
    expect(fast.best).toBeCloseTo(STEP);
  });

  it('mesure la progression le long de la piste courbe', () => {
    const run = createStationRun(pisteById('black'));
    const finish = pisteFinishAlong(run.piste);
    expect(stationProgress(run, at('black', 0))).toBe(0);
    expect(stationProgress(run, at('black', finish / 2, 2))).toBeCloseTo(0.5, 2);
    expect(stationProgress(run, at('black', finish + 20))).toBe(1);
  });

  it('formate le temps en minutes, secondes et centièmes', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(23.456)).toBe('0:23.45');
    expect(formatTime(83.456)).toBe('1:23.45');
  });
});
