import { DEBUG_MENU } from '../levels/debugMap';

const STYLE = `
.debug-menu { position: fixed; z-index: 10; max-height: calc(100vh - 8px); overflow: auto;
  box-sizing: border-box; padding: 6px; font: 13px monospace; color: #f4d873; background: #1b0f0b;
  border: 1px solid #b85f30; user-select: none; }
.debug-menu div { display: flex; align-items: center; gap: 4px; padding: 2px 0; }
.debug-menu span { width: 140px; }
.debug-menu button { padding: 3px 7px; font: inherit; color: #f8efb0; background: #4e2519;
  border: 1px solid #693827; cursor: pointer; }
.debug-menu button:hover { background: #b85f30; }
`;

interface Choices {
  /** Offers only the creatures, for the side view. */
  onlyCreatures?: boolean;
  onPlace: (kind: string) => void;
  /** The item under the pointer, if any. */
  removable?: { label: string; onRemove: () => void };
  onClear?: () => void;
}

/** The menu that a right click on a debug map opens. */
export class DebugMenu {
  private readonly style = document.createElement('style');
  private menu?: HTMLElement;

  constructor() {
    this.style.textContent = STYLE;
    document.head.append(this.style);
    // Listen before the menu and the game do.
    document.addEventListener('pointerdown', this.closeOutside, true);
    document.addEventListener('keydown', this.closeWithEscape, true);
  }

  destroy(): void {
    this.close();
    this.style.remove();
    document.removeEventListener('pointerdown', this.closeOutside, true);
    document.removeEventListener('keydown', this.closeWithEscape, true);
  }

  /** Opens the menu at a point in the window. */
  open(x: number, y: number, { onlyCreatures, onPlace, removable, onClear }: Choices): void {
    this.close();
    const menu = document.createElement('div');
    menu.className = 'debug-menu';
    const addRow = (title: string, options: { label: string; onChoose: () => void }[]) => {
      const row = document.createElement('div');
      const name = document.createElement('span');
      name.textContent = title;
      row.append(name);
      for (const { label, onChoose } of options) {
        const button = document.createElement('button');
        button.textContent = label;
        button.addEventListener('click', () => {
          this.close();
          onChoose();
        });
        row.append(button);
      }
      menu.append(row);
    };
    if (removable) {
      addRow('Remove', [{ label: removable.label, onChoose: removable.onRemove }]);
    }
    for (const { title, options } of DEBUG_MENU) {
      if (onlyCreatures && !options.some(({ type }) => 'creature' in type)) {
        continue;
      }
      addRow(
        title,
        options.map(({ label }) => ({ label, onChoose: () => onPlace(`${title}/${label}`) })),
      );
    }
    if (onClear) {
      addRow('Whole map', [{ label: 'remove everything', onChoose: onClear }]);
    }
    menu.addEventListener('contextmenu', (event) => event.preventDefault());
    document.body.append(menu);
    this.menu = menu;
    // Keep the whole menu in the window.
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - width - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - height - 4))}px`;
  }

  close(): void {
    this.menu?.remove();
    this.menu = undefined;
  }

  private closeOutside = (event: Event): void => {
    if (!this.menu?.contains(event.target as Node)) {
      this.close();
    }
  };

  private closeWithEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      this.close();
    }
  };
}
