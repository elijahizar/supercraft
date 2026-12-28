import type { SkiInput } from './skiPhysics';

export type Action = 'peak' | 'spawn' | 'help' | 'mute';

export interface GameInput {
  actions: Action[];
  poll(): void;
  read(): SkiInput;
  clear(): void;
}

const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);
const TUCK_KEYS = new Set(['ShiftLeft', 'ShiftRight']);
const DOWN_KEYS = new Set(['KeyS', 'ArrowDown']);
const ACTION_KEYS: Record<string, Action> = {
  KeyR: 'peak',
  KeyT: 'spawn',
  KeyH: 'help',
  KeyM: 'mute',
};
const GAME_KEYS = new Set([
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
  ...TUCK_KEYS,
  ...DOWN_KEYS,
  'KeyW',
  'Space',
  ...Object.keys(ACTION_KEYS),
]);

export function createInput(): GameInput {
  const pressed = new Set<string>();
  let jumpQueued = false;
  const actions: Action[] = [];

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!GAME_KEYS.has(event.code)) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    pressed.add(event.code);
    if (event.repeat) return;
    if (event.code === 'Space') jumpQueued = true;
    const action = ACTION_KEYS[event.code];
    if (action) actions.push(action);
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    pressed.delete(event.code);
  };

  const clear = (): void => {
    pressed.clear();
    jumpQueued = false;
    actions.length = 0;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clear);

  return {
    actions,
    poll(): void {},
    clear,
    read(): SkiInput {
      let steer = 0;
      for (const key of RIGHT_KEYS) {
        if (pressed.has(key)) steer += 1;
      }
      for (const key of LEFT_KEYS) {
        if (pressed.has(key)) steer -= 1;
      }
      steer = Math.max(-1, Math.min(1, steer));
      let tuck = false;
      for (const key of TUCK_KEYS) {
        if (pressed.has(key)) tuck = true;
      }
      let down = false;
      for (const key of DOWN_KEYS) {
        if (pressed.has(key)) down = true;
      }
      const jump = jumpQueued;
      jumpQueued = false;
      return { steer, push: pressed.has('KeyW'), down, tuck, jump };
    },
  };
}
