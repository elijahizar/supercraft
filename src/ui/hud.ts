import type { RunScore } from '../player/runScore';
import { runPoints } from '../player/runScore';
import type { SkiState } from '../player/skiPhysics';

const UPDATE_INTERVAL_MS = 100;
const KMH_PER_MS = 3.6;
const BEST_KEY = 'supercraft.v1.best';
const DEFAULT_LOCATION_COLOR = '#cfe3f5';

const HELP_ITEMS: ReadonlyArray<readonly [string, string]> = [
  ['A / D · ← / →', 'diriger · en l’air, vriller'],
  ['W / S', 'pousser · en l’air, rotation avant / arrière (nouvel appui)'],
  ['Maj', 'tuck'],
  ['Espace', 'sauter'],
  ['R / T', 'remonter au pic / au départ'],
  ['Échap', 'menu des terrains / pistes'],
  ['H', 'replier l’aide'],
];

export interface Hud {
  update(state: SkiState, score: RunScore): void;
  toggleHelp(): void;
  finishRun(score: RunScore): void;
  setLocation(label: string, color?: string): void;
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

  const help = make('div', 'hud-help');
  for (const [keys, label] of HELP_ITEMS) {
    const item = make('span', 'hud-help-item');
    item.append(make('span', 'hud-key', keys), make('span', 'hud-desc', label));
    help.append(item);
  }

  root.replaceChildren(left, right, help);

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
    update(state, score) {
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
  };
}
