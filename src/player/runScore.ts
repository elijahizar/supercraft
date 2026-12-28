import type { SkiEvent, SkiState } from './skiPhysics';

export interface RunScore {
  distance: number;
  maxSpeed: number;
  airTime: number;
  drop: number;
}

const SPEED_POINTS = 20;
const AIR_TIME_POINTS = 40;

interface RunOrigin {
  startY: number;
  lowestY: number;
}

const origins = new WeakMap<RunScore, RunOrigin>();

export function createRunScore(startY: number): RunScore {
  const score: RunScore = { distance: 0, maxSpeed: 0, airTime: 0, drop: 0 };
  origins.set(score, { startY, lowestY: startY });
  return score;
}

export function scoreStep(
  score: RunScore,
  prev: SkiState,
  next: SkiState,
  events: readonly SkiEvent[],
): void {
  if (prev.crashTimer <= 0 && next.crashTimer <= 0) {
    score.distance += Math.hypot(next.pos.x - prev.pos.x, next.pos.z - prev.pos.z);
  }

  const speed = Math.hypot(next.vel.x, next.vel.y, next.vel.z);
  if (speed > score.maxSpeed) score.maxSpeed = speed;

  for (const event of events) {
    if (event.type === 'land') score.airTime += prev.airTime;
  }

  const origin = origins.get(score);
  if (origin && next.pos.y < origin.lowestY) {
    origin.lowestY = next.pos.y;
    score.drop = origin.startY - origin.lowestY;
  }
}

export function runPoints(score: RunScore): number {
  return Math.round(
    score.distance + SPEED_POINTS * score.maxSpeed + AIR_TIME_POINTS * score.airTime,
  );
}
