import { PISTES } from '../world/pistes';
import type { WorldChoice } from '../world/worlds';
import './menu.css';

export interface MenuOptions {
  seed: number;
  onSelect(choice: WorldChoice): void;
}

export interface Menu {
  open(current?: WorldChoice): void;
  close(): void;
  isOpen(): boolean;
}

interface Item {
  element: HTMLButtonElement;
  choice: WorldChoice;
}

const OPEN_COLOR = 'linear-gradient(135deg, #ffffff, #8fb7dd)';

function sameChoice(a: WorldChoice | undefined, b: WorldChoice): boolean {
  if (!a || a.mode !== b.mode) return false;
  return a.mode === 'open' || (b.mode === 'resort' && a.piste === b.piste);
}

export function createMenu(options: MenuOptions): Menu {
  const root = document.createElement('div');
  root.className = 'menu';
  root.hidden = true;

  const panel = document.createElement('div');
  panel.className = 'menu-panel';

  const title = document.createElement('h1');
  title.className = 'menu-title';
  title.textContent = 'Supercraft';
  const subtitle = document.createElement('p');
  subtitle.className = 'menu-subtitle';
  subtitle.textContent = 'Choisis ton terrain';
  panel.append(title, subtitle);

  const list = document.createElement('div');
  list.className = 'menu-list';
  const items: Item[] = [];

  let selected = 0;
  let lastChoice: WorldChoice | undefined;

  const select = (index: number): void => {
    selected = (index + items.length) % items.length;
    items.forEach((item, i) => {
      item.element.classList.toggle('is-selected', i === selected);
    });
  };

  const close = (): void => {
    root.hidden = true;
  };

  const choose = (choice: WorldChoice): void => {
    lastChoice = choice;
    close();
    options.onSelect(choice);
  };

  const addItem = (
    label: string,
    detail: string,
    color: string,
    choice: WorldChoice,
  ): void => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu-item';
    const dot = document.createElement('span');
    dot.className = 'menu-dot';
    dot.style.background = color;
    const text = document.createElement('span');
    text.className = 'menu-item-text';
    const name = document.createElement('span');
    name.className = 'menu-item-label';
    name.textContent = label;
    const desc = document.createElement('span');
    desc.className = 'menu-item-detail';
    desc.textContent = detail;
    text.append(name, desc);
    const key = document.createElement('span');
    key.className = 'menu-key';
    key.textContent = String(items.length + 1);
    button.append(dot, text, key);
    const index = items.length;
    button.addEventListener('mouseenter', () => select(index));
    button.addEventListener('click', () => choose(items[index].choice));
    list.append(button);
    items.push({ element: button, choice });
  };

  addItem(
    'Monde ouvert',
    `Monde infini enneigé · seed ${options.seed}`,
    OPEN_COLOR,
    { mode: 'open' },
  );
  for (const piste of PISTES) {
    addItem(
      piste.label,
      piste.detail,
      piste.cssColor,
      { mode: 'resort', piste: piste.id },
    );
  }
  panel.append(list);

  const hint = document.createElement('p');
  hint.className = 'menu-hint';
  hint.textContent = '↑ ↓ choisir · Entrée valider · clic · Échap fermer';
  panel.append(hint);

  root.append(panel);
  document.body.append(root);

  const open = (current?: WorldChoice): void => {
    if (current) lastChoice = current;
    const match = items.findIndex((item) => sameChoice(lastChoice, item.choice));
    select(match >= 0 ? match : selected);
    root.hidden = false;
  };

  window.addEventListener('keydown', (event) => {
    if (root.hidden) {
      if (event.code === 'Escape') {
        event.preventDefault();
        open();
      }
      return;
    }
    if (event.code === 'ArrowUp') {
      event.preventDefault();
      select(selected - 1);
    } else if (event.code === 'ArrowDown') {
      event.preventDefault();
      select(selected + 1);
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      event.preventDefault();
      choose(items[selected].choice);
    } else if (event.code === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.code.startsWith('Digit')) {
      const index = Number.parseInt(event.code.slice(5), 10) - 1;
      if (index >= 0 && index < items.length) {
        event.preventDefault();
        choose(items[index].choice);
      }
    }
  });

  select(0);
  return {
    open,
    close,
    isOpen: () => !root.hidden,
  };
}
