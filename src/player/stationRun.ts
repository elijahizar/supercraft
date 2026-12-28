import { pisteCoords, pisteFinishAlong, type Piste } from '../world/pistes';
import type { Vec3 } from '../world/terrain';

export interface StationRun {
  piste: Piste;
  elapsed: number;
  finished: boolean;
  finishTime: number | null;
  best: number | null;
  newBest: boolean;
}

export function createStationRun(
  piste: Piste,
  best: number | null = null,
): StationRun {
  return {
    piste,
    elapsed: 0,
    finished: false,
    finishTime: null,
    best,
    newBest: false,
  };
}

export function stationProgress(run: StationRun, pos: Vec3): number {
  const { along } = pisteCoords(run.piste, pos.x, pos.z);
  return Math.max(0, Math.min(1, along / pisteFinishAlong(run.piste)));
}

// Le chrono tourne à chaque pas ; la ligne d'arrivée se franchit entre la
// position précédente et la suivante pour ne pas rater un passage rapide.
export function stepStationRun(
  run: StationRun,
  prev: Vec3,
  pos: Vec3,
  dt: number,
): boolean {
  if (run.finished) return false;
  run.elapsed += dt;
  const finish = pisteFinishAlong(run.piste);
  const before = pisteCoords(run.piste, prev.x, prev.z);
  const after = pisteCoords(run.piste, pos.x, pos.z);
  if (before.along >= finish || after.along < finish) return false;
  if (Math.abs(after.side) > run.piste.halfWidth) return false;
  run.finished = true;
  run.finishTime = run.elapsed;
  run.newBest = run.best === null || run.elapsed < run.best;
  if (run.newBest) run.best = run.elapsed;
  return true;
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const hundredths = Math.floor((rest - whole) * 100);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
