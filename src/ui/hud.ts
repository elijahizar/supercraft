import type { RunScore } from '../player/runScore';
import { runPoints } from '../player/runScore';
import type { SkiState } from '../player/skiPhysics';
import {
  formatTime,
  stationProgress,
  type StationRun,
} from '../player/stationRun';
import type { PisteId } from '../world/pistes';

const UPDATE_INTERVAL_MS = 100;
const KMH_PER_MS = 3.6;
const BEST_KEY = 'supercraft.v1.best';
const PISTE_KEY_PREFIX = 'supercraft.v1.piste.';
const DEFAULT_LOCATION_COLOR = '#cfe3f5';

const HELP_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['A / D · ← / →', 'diriger · en l’air, vriller'],
  ['W / S', 'pousser · S freine au sol, rotation arrière en l’air (nouvel appui)'],
  ['Maj', 'tuck'],
  ['Espace', 'sauter'],
  ['R / T', 'remonter au pic / au départ'],
  ['Échap', 'menu des terrains / pistes'],
  ['H', 'replier l’aide'],
];

export interface Hud {
  update(state: SkiState, score: RunScore, station?: StationRun | null): void;
  toggleHelp(): void;
  finishRun(score: RunScore): void;
  setLocation(label: string, color?: string): void;
  bestTime(pisteId: PisteId): number | null;
  recordPisteTime(pisteId: PisteId, seconds: number): void;
}

function make(tag: 'div' | 'span', className: string, text?: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function setText(el: HTMLElement, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

function statRow(label: string, unit: string): { row: HTMLElement; value: HTMLElement } {
  const row = make('div', 'hud-row');
  const value = make('span', 'hud-value', '0');
  row.append(make('span', 'hud-label', label), value);
  if (unit) row.append(make('span', 'hud-unit', unit));
  return { row, value };
}

function loadBest(): number {
  try {
    const value = Number.parseInt(localStorage.getItem(BEST_KEY) ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(value: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be unavailable (private mode); the record stays in memory.
  }
}

function loadPisteBest(pisteId: PisteId): number | null {
  try {
    const value = Number.parseFloat(
      localStorage.getItem(PISTE_KEY_PREFIX + pisteId) ?? '',
    );
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function savePisteBest(pisteId: PisteId, seconds: number): void {
  try {
    localStorage.setItem(PISTE_KEY_PREFIX + pisteId, String(seconds));
  } catch {
    // Storage can be unavailable (private mode); the best time stays in memory.
  }
}

export function createHud(): Hud {
  const root = document.getElementById('hud');
  if (!root) throw new Error('Conteneur #hud introuvable');

  const left = make('div', 'hud-panel hud-left');
  const location = make('div', 'hud-location');
  const locationDot = make('span', 'hud-location-dot');
  const locationLabel = make('span', 'hud-location-label', 'Monde ouvert');
  location.append(locationDot, locationLabel);
  const speedLine = make('div', 'hud-speed');
  const speedValue = make('span', 'hud-number', '0');
  speedLine.append(speedValue, make('span', 'hud-unit', 'km/h'));
  const altitude = statRow('Altitude', 'm');
  const drop = statRow('Dénivelé', 'm');
  left.append(location, speedLine, altitude.row, drop.row);

  const right = make('div', 'hud-panel hud-right');
  const points = statRow('Score', '');
  const best = statRow('Record', '');
  right.append(points.row, best.row);

  const stationPanel = make('div', 'hud-station');
  const timeRow = statRow('Temps', '');
  const bestTimeRow = statRow('Meilleur', '');
  const progressRow = statRow('Progression', '%');
  stationPanel.append(timeRow.row, bestTimeRow.row, progressRow.row);
  stationPanel.hidden = true;
  left.append(stationPanel);

  const help = make('div', 'hud-help');
  for (const [keys, label] of HELP_ITEMS) {
    const item = make('span', 'hud-help-item');
    item.append(make('span', 'hud-key', keys), make('span', 'hud-desc', label));
    help.append(item);
  }

  const result = make('div', 'hud-result');
  const resultTitle = make('div', 'hud-result-title');
  const resultSub = make('div', 'hud-result-sub');
  result.append(resultTitle, resultSub);
  result.hidden = true;

  root.replaceChildren(left, right, help, result);

  let bestPoints = loadBest();
  best.value.textContent = String(bestPoints);

  const considerBest = (candidate: number): void => {
    if (candidate <= bestPoints) return;
    bestPoints = candidate;
    setText(best.value, String(bestPoints));
    saveBest(bestPoints);
  };

  let lastUpdate = Number.NEGATIVE_INFINITY;

  return {
    update(state, score, station = null) {
      const now = performance.now();
      if (now - lastUpdate < UPDATE_INTERVAL_MS) return;
      lastUpdate = now;

      const currentPoints = runPoints(score);
      const speed = Math.hypot(state.vel.x, state.vel.y, state.vel.z) * KMH_PER_MS;
      setText(speedValue, String(Math.round(speed)));
      setText(altitude.value, String(Math.round(state.pos.y)));
      setText(drop.value, String(Math.round(score.drop)));
      setText(points.value, String(currentPoints));
      considerBest(currentPoints);

      const inStation = station !== null;
      if (stationPanel.hidden === inStation) stationPanel.hidden = !inStation;
      const finished = station !== null && station.finished && station.finishTime !== null;
      if (station) {
        const shown = finished && station.finishTime !== null
          ? station.finishTime
          : station.elapsed;
        setText(timeRow.value, formatTime(shown));
        setText(bestTimeRow.value, station.best === null ? '—' : formatTime(station.best));
        setText(
          progressRow.value,
          String(Math.round(stationProgress(station, state.pos) * 100)),
        );
        if (finished && station.finishTime !== null) {
          setText(resultTitle, `Piste terminée — ${formatTime(station.finishTime)}`);
          setText(
            resultSub,
            station.newBest ? 'Nouveau record ! · R / T pour refaire' : 'R / T pour refaire',
          );
        }
      }
      if (result.hidden === finished) result.hidden = !finished;
    },
    toggleHelp() {
      help.hidden = !help.hidden;
    },
    finishRun(score) {
      considerBest(runPoints(score));
    },
    setLocation(label, color = DEFAULT_LOCATION_COLOR) {
      setText(locationLabel, label);
      locationDot.style.background = color;
    },
    bestTime(pisteId) {
      return loadPisteBest(pisteId);
    },
    recordPisteTime(pisteId, seconds) {
      const current = loadPisteBest(pisteId);
      if (current === null || seconds < current) savePisteBest(pisteId, seconds);
    },
  };
}
