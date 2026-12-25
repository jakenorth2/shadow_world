import type { Action } from './gamepadKeys';

/** A tap this close to the middle of the pad has no direction, compared to half the size of the pad. */
const PAD_MIDDLE = 0.12;
/** In the view from above, a touch this close to a diagonal goes both ways. 1 is exactly diagonal. */
const DIAGONAL = 0.58;

/**
 * The areas are invisible, and their sizes are a share of the window. They stay close to the sides,
 * where the thumbs are, and leave the middle free. Held sideways, the areas lie over the game. Held
 * upright, the areas fit below the game.
 */
const STYLE = `
.touch { position: fixed; inset: 0; z-index: 5; pointer-events: none; }
.touch[hidden] { display: none; }
.touch > div { position: absolute; pointer-events: auto; touch-action: none; user-select: none;
  -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
.touch .pad { left: 0; bottom: 0; width: 28%; height: 50%; }
.touch .view { left: 0; bottom: 54%; width: 14%; height: 26%; }
.touch .character { right: 0; bottom: 54%; width: 14%; height: 26%; }
.touch .shock { right: 0; bottom: 80%; width: 14%; height: 20%; }
.touch .buttons { right: 0; bottom: 0; width: 28%; height: 50%; }
@media (orientation: portrait) {
  .touch .pad { width: 38%; height: 21%; }
  .touch .view, .touch .character { bottom: 23%; width: 25%; height: 8%; }
  .touch .shock { right: 30%; bottom: 23%; width: 40%; height: 8%; }
  .touch .buttons { width: 38%; height: 21%; }
}
`;

type View = 'side' | 'topDown';

interface Touch {
  /** The actions of this finger at the moment. */
  actions: Action[];
  /** The button that this finger pressed first. */
  first?: Action;
}

/** Invisible areas to touch on a phone or a tablet: a pad on the left, and the buttons B and A on the right. */
export class TouchControls {
  /** Whether the device is used with the fingers. */
  readonly isAvailable = window.matchMedia('(pointer: coarse)').matches;
  private readonly root = document.createElement('div');
  private readonly style = document.createElement('style');
  private readonly pad = document.createElement('div');
  private readonly touches = new Map<number, Touch>();
  /** Taps since the last frame, which can already be over. */
  private readonly taps = new Set<Action>();
  private view: View = 'side';

  constructor() {
    if (!this.isAvailable) {
      return;
    }
    this.style.textContent = STYLE;
    this.root.className = 'touch';
    this.pad.className = 'pad';
    this.follow(this.pad, (event) => this.padActions(event));

    const viewButton = document.createElement('div');
    viewButton.className = 'view';
    this.follow(viewButton, () => ['changeView']);

    const characterButton = document.createElement('div');
    characterButton.className = 'character';
    this.follow(characterButton, () => ['changeCharacter']);

    const shockButton = document.createElement('div');
    shockButton.className = 'shock';
    this.follow(shockButton, () => ['shock']);

    // As on the NES controller, B is on the left and A is on the right.
    const buttons = document.createElement('div');
    buttons.className = 'buttons';
    this.follow(buttons, (event, { first }) => {
      const { left, width } = buttons.getBoundingClientRect();
      const under: Action = event.clientX < left + width / 2 ? 'sprint' : 'jump';
      // A finger that slides to the other button keeps the first one, to run and jump with one thumb.
      return first && first !== under ? [first, under] : [under];
    });

    this.root.append(this.pad, viewButton, characterButton, shockButton, buttons);
    document.head.append(this.style);
    document.body.append(this.root);
    window.addEventListener('blur', this.releaseAll);
    this.setView('side');
  }

  destroy(): void {
    window.removeEventListener('blur', this.releaseAll);
    this.root.remove();
    this.style.remove();
  }

  /** Splits the pad into left and right for the side view, or into four sides for the view from above. */
  setView(view: View): void {
    this.view = view;
    // A finger that stays on the pad has to move or tap again.
    for (const touch of this.touches.values()) {
      touch.actions = touch.actions.filter((action) => !this.isDirection(action));
    }
  }

  setVisible(isVisible: boolean): void {
    if (this.root.hidden === isVisible) {
      this.root.hidden = !isVisible;
      this.releaseAll();
    }
  }

  /** The actions of this frame. The value tells whether a new tap started the action, or a slide. */
  read(): Map<Action, boolean> {
    const actions = new Map<Action, boolean>();
    for (const touch of this.touches.values()) {
      for (const action of touch.actions) {
        actions.set(action, false);
      }
    }
    for (const action of this.taps) {
      actions.set(action, true);
    }
    this.taps.clear();
    return actions;
  }

  /** Watches every finger that starts on an area, also after the finger has left the area. */
  private follow(
    area: HTMLElement,
    findActions: (event: PointerEvent, touch: Touch) => Action[],
  ): void {
    area.addEventListener('pointerdown', (event) => {
      area.setPointerCapture(event.pointerId);
      const touch: Touch = { actions: [] };
      touch.actions = findActions(event, touch);
      [touch.first] = touch.actions;
      touch.actions.forEach((action) => this.taps.add(action));
      this.touches.set(event.pointerId, touch);
    });
    area.addEventListener('pointermove', (event) => {
      const touch = this.touches.get(event.pointerId);
      if (!touch) {
        return;
      }
      const actions = findActions(event, touch);
      // Sliding onto a button presses the button. Sliding over the pad is not a tap, because two
      // taps start a dash.
      actions
        .filter((action) => !touch.actions.includes(action) && !this.isDirection(action))
        .forEach((action) => this.taps.add(action));
      touch.actions = actions;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      area.addEventListener(type, (event) => {
        this.touches.delete(event.pointerId);
      });
    }
    // Keeps the browser from zooming, scrolling and selecting.
    area.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
    area.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** The directions at a point on the pad. Beside the pad, the nearest side counts. */
  private padActions({ clientX, clientY }: PointerEvent): Action[] {
    const { left, top, width, height } = this.pad.getBoundingClientRect();
    const x = (2 * (clientX - left)) / width - 1;
    const y = (2 * (clientY - top)) / height - 1;
    if (this.view === 'side') {
      return [x < 0 ? 'left' : 'right'];
    }
    if (Math.hypot(x, y) < PAD_MIDDLE) {
      return [];
    }
    const actions: Action[] = [];
    if (Math.abs(x) > Math.abs(y) * DIAGONAL) {
      actions.push(x < 0 ? 'left' : 'right');
    }
    if (Math.abs(y) > Math.abs(x) * DIAGONAL) {
      actions.push(y < 0 ? 'up' : 'down');
    }
    return actions;
  }

  private isDirection(action: Action): boolean {
    return action === 'up' || action === 'down' || action === 'left' || action === 'right';
  }

  private releaseAll = (): void => {
    this.touches.clear();
    this.taps.clear();
  };
}
